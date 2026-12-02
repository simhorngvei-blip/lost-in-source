import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {initializeApp,deleteApp} from 'firebase-admin/app';
import {getFirestore,Timestamp} from 'firebase-admin/firestore';
import {getStorage} from 'firebase-admin/storage';
import {createTrip} from '../functions/src/trips.js';
const app=initializeApp({projectId:'demo-tripproof',storageBucket:'demo-tripproof.appspot.com'},'operations-tests'),db=getFirestore(app),bucket=getStorage(app).bucket();
let api:Record<string,(...args:any[])=>Promise<any>>;before(async()=>{assert.ok(process.env.FIRESTORE_EMULATOR_HOST);api=await import('../functions/src/operations.js').catch(()=>({}));});after(()=>deleteApp(app));
function op(name:string){assert.equal(typeof api[name],'function',`${name} operation is missing`);return api[name];}
test('notification fan-out rechecks membership, targets private evidence only to payer, and omits content',async()=>{
 const fan=op('dispatchEvent');const {tripId}=await createTrip(db,'host',{title:'Notifications',timezone:'Asia/Kuala_Lumpur'});for(const [uid,active]of [['friend',true],['removed',false],['other',true]] as const)await db.doc(`trips/${tripId}/members/${uid}`).set({active,role:'member'});
 await db.doc('users/host/devices/device').set({token:'host-token'});await db.doc('users/friend/devices/device').set({token:'friend-token'});await db.doc('users/removed/devices/device').set({token:'removed-token'});await db.doc('users/other/devices/device').set({token:'other-token'});
 const eventId='repayment-event';await db.doc(`trips/${tripId}/events/${eventId}`).set({kind:'repayment',actorUid:'friend',targetUid:'host',createdAt:Timestamp.now(),expiresAt:Timestamp.fromMillis(Date.now()+60000),privateContent:'CANARY'});
 const calls:any[]=[];const transport=async(messages:any[])=>{calls.push(...messages);return messages.map(()=>({success:true}));};await fan(db,tripId,eventId,transport);await fan(db,tripId,eventId,transport);assert.equal(calls.length,1);assert.equal(calls[0].token,'host-token');assert.equal(JSON.stringify(calls).includes('CANARY'),false);assert.equal((await db.doc(`users/other/notifications/${tripId}_${eventId}`).get()).exists,false);
});
test('expired alerts are suppressed and removed members never receive a group push',async()=>{
 const fan=op('dispatchEvent'),{tripId}=await createTrip(db,'host2',{title:'Alerts',timezone:'Asia/Kuala_Lumpur'});await db.doc(`trips/${tripId}/members/removed`).set({active:false,role:'member'});await db.doc('users/removed/devices/device').set({token:'removed-token'});await db.doc(`trips/${tripId}/events/expired`).set({kind:'attraction',actorUid:'host2',expiresAt:Timestamp.fromMillis(1)});const calls:any[]=[];await fan(db,tripId,'expired',async(m:any[])=>{calls.push(...m);return []});assert.equal(calls.length,0);
});
test('cleanup deletes expired locations and quarantine files without exposing raw files',async()=>{
 const cleanup=op('cleanup'),{tripId}=await createTrip(db,'host3',{title:'Cleanup',timezone:'Asia/Kuala_Lumpur'});await db.doc(`trips/${tripId}/locations/host3`).set({expiresAt:Timestamp.fromMillis(1)});const uploadPath=`incoming/${tripId}/host3/expired`;await db.doc(`trips/${tripId}/uploads/expired`).set({status:'pending',uploadPath,expiresAt:Timestamp.fromMillis(1)});await bucket.file(uploadPath).save(Buffer.from('PRIVATE-CANARY'));await cleanup(db,bucket);assert.equal((await db.doc(`trips/${tripId}/locations/host3`).get()).exists,false);assert.equal((await bucket.file(uploadPath).exists())[0],false);
});
test('maintenance resumes an interrupted media worker after its processing lease expires',async()=>{
 const cleanup=op('cleanup'),{tripId}=await createTrip(db,'recover-owner',{title:'Worker recovery',timezone:'Asia/Kuala_Lumpur'});const sharp=(await import('sharp')).default,bytes=await sharp({create:{width:4,height:4,channels:3,background:'#123456'}}).jpeg().toBuffer(),path=`incoming/${tripId}/recover-owner/interrupted`;await db.doc(`trips/${tripId}/uploads/interrupted`).set({uid:'recover-owner',purpose:'photo',contentType:'image/jpeg',status:'processing',uploadPath:path,day:'2026-12-01',activity:'',caption:'',maxBytes:100000,leaseUntil:Timestamp.fromMillis(0),expiresAt:Timestamp.fromMillis(Date.now()+60000)});await bucket.file(path).save(bytes,{metadata:{contentType:'image/jpeg'}});await cleanup(db,bucket);assert.equal((await db.doc(`trips/${tripId}/uploads/interrupted`).get()).get('status'),'ready');
});
test('device registration caps installations and rejects caller-supplied recipient identities',async()=>{
 const register=op('registerDevice'),unregister=op('unregisterDevice');for(let i=0;i<5;i++)await register(db,'devices-user',{deviceId:`device_${i}`,token:`synthetic-push-token-${i}`});await assert.rejects(register(db,'devices-user',{deviceId:'device_6',token:'synthetic-push-token-extra'}));await assert.rejects(register(db,'devices-user',{deviceId:'device_0',token:'synthetic-push-token-0',uid:'other'}));await unregister(db,'devices-user',{deviceId:'device_0'});await register(db,'devices-user',{deviceId:'device_6',token:'synthetic-push-token-extra'});assert.equal((await db.collection('users/devices-user/devices').get()).size,5);
});
