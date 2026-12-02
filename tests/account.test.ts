import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {initializeApp,deleteApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {getStorage} from 'firebase-admin/storage';
import {createTrip,createInvitation,redeemInvitation} from '../functions/src/trips.js';
const app=initializeApp({projectId:'demo-tripproof',storageBucket:'demo-tripproof.appspot.com'},'account-tests'),db=getFirestore(app),bucket=getStorage(app).bucket();let api:any;
before(async()=>{api=await import('../functions/src/accounts.js').catch(()=>({}));});after(()=>deleteApp(app));
test('account deletion requires recent authentication and ownership handoff before revoking memberships',async()=>{
 assert.equal(typeof api.requestAccountDeletion,'function','Account deletion operation is missing');const {tripId}=await createTrip(db,'owner-delete',{title:'Delete',timezone:'Asia/Kuala_Lumpur'});const {code}=await createInvitation(db,'owner-delete',{tripId});await redeemInvitation(db,'friend-delete',{code});await assert.rejects(api.requestAccountDeletion(db,'friend-delete',{confirm:true},1));await assert.rejects(api.requestAccountDeletion(db,'owner-delete',{confirm:true},Math.floor(Date.now()/1000)));await api.requestAccountDeletion(db,'friend-delete',{confirm:true},Math.floor(Date.now()/1000));assert.equal((await db.doc(`trips/${tripId}/members/friend-delete`).get()).get('active'),false);assert.equal((await db.doc('accountDeletions/friend-delete').get()).get('status'),'queued');
});
test('account cleanup removes own cloud files and tokens before deleting auth identity',async()=>{
 assert.equal(typeof api.finishAccountDeletion,'function','Account cleanup worker is missing');const uid='cleanup-user';await db.doc(`accountDeletions/${uid}`).set({status:'queued'});await db.doc(`users/${uid}/devices/demo`).set({token:'synthetic-device'});const {tripId}=await createTrip(db,'other-owner',{title:'Shared album',timezone:'Asia/Kuala_Lumpur'});const path=`photos/${tripId}/personal/image`;await bucket.file(path).save(Buffer.from('CANARY'));await db.doc(`trips/${tripId}/photos/personal`).set({authorUid:uid,status:'ready',path});const calls:string[]=[];await api.finishAccountDeletion(db,bucket,uid,async(id:string)=>{calls.push(id);});assert.deepEqual(calls,[uid]);assert.equal((await bucket.file(path).exists())[0],false);assert.equal((await db.doc(`users/${uid}/devices/demo`).get()).exists,false);assert.equal((await db.doc(`accountDeletions/${uid}`).get()).get('status'),'complete');
});
test('account cleanup removes the departing user reaction from another member photo',async()=>{
 assert.equal(typeof api.finishAccountDeletion,'function');const uid='reaction-delete';await db.doc(`accountDeletions/${uid}`).set({status:'queued'});const {tripId}=await createTrip(db,'reaction-owner',{title:'Reactions',timezone:'Asia/Kuala_Lumpur'});const photo=db.doc(`trips/${tripId}/photos/retained`);await photo.set({authorUid:'reaction-owner',status:'ready',reactionCount:1});await photo.collection('reactions').doc(uid).set({uid});await api.finishAccountDeletion(db,bucket,uid,async()=>{});assert.equal((await photo.get()).get('reactionCount'),0);assert.equal((await photo.collection('reactions').doc(uid).get()).exists,false);
});
