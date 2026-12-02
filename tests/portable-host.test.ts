import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {initializeApp,deleteApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {getStorage} from 'firebase-admin/storage';
import {initializeApp as clientApp,deleteApp as deleteClient} from 'firebase/app';
import {getAuth,connectAuthEmulator,createUserWithEmailAndPassword} from 'firebase/auth';
import {getFunctions,httpsCallable} from 'firebase/functions';
import type {Server} from 'node:http';
const clients:ReturnType<typeof clientApp>[]=[],servers:Server[]=[];
const app=initializeApp({projectId:'demo-tripproof',storageBucket:'demo-tripproof.appspot.com'}),db=getFirestore(app),bucket=getStorage(app).bucket();
let api:any,base:string;
before(async()=>{
 assert.ok(process.env.FIRESTORE_EMULATOR_HOST&&process.env.FIREBASE_AUTH_EMULATOR_HOST&&process.env.STORAGE_EMULATOR_HOST);
 api=await import('../functions/src/portable-api.js').catch(()=>({}));
});
after(async()=>{await Promise.all(servers.map(s=>new Promise<void>(resolve=>s.close(()=>resolve()))));await Promise.all(clients.map(deleteClient));await deleteApp(app);});
async function listen(emulator=true){assert.equal(typeof api.createPortableApi,'function','Portable callable host is missing');const web=api.createPortableApi({projectId:'demo-tripproof',db,bucket,emulator});const s=web.listen(0,'127.0.0.1');servers.push(s);await new Promise<void>(r=>s.once('listening',r));return `http://127.0.0.1:${s.address().port}`;}
async function user(name:string){const a=clientApp({projectId:'demo-tripproof',apiKey:'demo-key'},name+'-'+Date.now()+'-'+Math.random());clients.push(a);const auth=getAuth(a);connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});await createUserWithEmailAndPassword(auth,`${name}-${Date.now()}-${Math.random()}@example.test`,'Synthetic-pass-234');const functions=getFunctions(a,base);return {uid:auth.currentUser!.uid,auth,call:async(name:string,data:any)=>(await httpsCallable(functions,name)(data)).data as any};}
async function group(){const host=await user('host'),friend=await user('friend'),third=await user('third');const {tripId}=await host.call('createTrip',{title:'Online adapter test',timezone:'Asia/Kuala_Lumpur',operationId:'portable_create'});const invite=await host.call('createInvitation',{tripId,operationId:'portable_invite'});await friend.call('redeemInvitation',{code:invite.code,operationId:'portable_join'});await db.doc(`trips/${tripId}/members/${third.uid}`).set({active:true,role:'member'});return {host,friend,third,tripId};}
test('ordinary Node host serves callable SDK requests with real emulator Auth, membership and escalation checks',async()=>{
 base=await listen();assert.equal((await fetch(base+'/healthz')).status,200);const denied=await fetch(base+'/createTrip',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data:{}})});assert.equal(denied.status,401);
 const {host,friend,tripId}=await group();await friend.call('sendMessage',{tripId,operationId:'portable_message',text:'Meet tomorrow?',allowCloud:false});const snapshot=await host.call('getTripSnapshot',{tripId,operationId:'portable_read'});assert.equal(snapshot.messages[0].text,'Meet tomorrow?');await assert.rejects(friend.call('removeMember',{tripId,memberUid:host.uid,operationId:'portable_escalation'}));await assert.rejects(host.call('nearbyAttractions',{tripId,consent:true}));
});
test('ordinary Node host enforces App Check in production even with a valid Auth token',async()=>{
 const origin=await listen(false),u=await user('attestation');const r=await fetch(origin+'/createTrip',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+await u.auth.currentUser!.getIdToken()},body:JSON.stringify({data:{title:'blocked',timezone:'Asia/Kuala_Lumpur',operationId:'portable_appcheck'}})});assert.equal(r.status,401);assert.equal((await r.json()).error.status,'UNAUTHENTICATED');
});
test('browser preflight supports protected website calls and media without accepting unknown origins',async()=>{
 const origin=await listen();for(const path of ['/createTrip','/updateTripDetails','/media/example/example']){
  const accepted=await fetch(origin+path,{method:'OPTIONS',headers:{Origin:'https://fir-hybrid-ai-bcbdd.web.app','Access-Control-Request-Headers':'authorization,x-firebase-appcheck'}});assert.equal(accepted.status,204);assert.equal(accepted.headers.get('access-control-allow-origin'),'https://fir-hybrid-ai-bcbdd.web.app');
  const denied=await fetch(origin+path,{method:'OPTIONS',headers:{Origin:'https://unknown.example'}});assert.equal(denied.status,403);assert.equal(denied.headers.get('access-control-allow-origin'),null);
 }
});
test('processed photo bytes require current group membership and raw originals have no download route',async()=>{
 const {host,friend,tripId}=await group(),outsider=await user('outsider'),sharp=(await import('sharp')).default,bytes=await sharp({create:{width:4,height:4,channels:3,background:'#123456'}}).png().toBuffer();
 const ticket=await friend.call('reserveUpload',{tripId,operationId:'portable_photo',purpose:'photo',contentType:'image/png',day:'2026-12-01',activity:'',caption:'Fixture'});await friend.call('ingestUpload',{tripId,uploadId:ticket.uploadId,bytesBase64:bytes.toString('base64')});
 const download=async(u:any)=>fetch(`${base}/media/${tripId}/${ticket.uploadId}`,{headers:{Authorization:'Bearer '+await u.auth.currentUser!.getIdToken()}});
 const ok=await download(host);assert.equal(ok.status,200);assert.match(ok.headers.get('cache-control')!,/private.*no-store/);assert.equal(ok.headers.get('content-type'),'image/jpeg');assert.ok((await ok.arrayBuffer()).byteLength>0);assert.equal((await download(outsider)).status,403);assert.equal((await fetch(base+'/'+ticket.uploadPath)).status,404);
 await host.call('removeMember',{tripId,memberUid:friend.uid,operationId:'portable_revoke'});assert.equal((await download(friend)).status,403);
});
test('repayment downloads stay sender and payer scoped even when a third person belongs to the trip',async()=>{
 const {host,friend,third,tripId}=await group();const {billId}=await host.call('createBill',{tripId,operationId:'portable_bill',title:'Coffee',currency:'MYR',serviceMinor:0,items:[{id:'coffee',name:'Coffee',quantity:1,totalMinor:500}]});await friend.call('claimBillItems',{tripId,billId,operationId:'portable_claim',expectedVersion:1,quantities:{coffee:1}});await host.call('finaliseBill',{tripId,billId,operationId:'portable_finalise',expectedVersion:2});
 const ticket=await friend.call('reserveUpload',{tripId,billId,operationId:'portable_evidence',purpose:'repayment',contentType:'image/jpeg'}),sharp=(await import('sharp')).default,bytes=await sharp({create:{width:3,height:3,channels:3,background:'#111111'}}).jpeg().toBuffer();await friend.call('ingestUpload',{tripId,uploadId:ticket.uploadId,bytesBase64:bytes.toString('base64')});
 for(const [u,status]of [[host,200],[friend,200],[third,403]]as const){const r=await fetch(`${base}/media/${tripId}/${ticket.uploadId}`,{headers:{Authorization:'Bearer '+await u.auth.currentUser!.getIdToken()}});assert.equal(r.status,status);if(status===200)assert.match(r.headers.get('content-disposition')!,/^attachment/);}
});
test('emulator bypass cannot be enabled for a real Firebase project',()=>{assert.equal(typeof api.createPortableApi,'function');assert.throws(()=>api.createPortableApi({projectId:'fir-hybrid-ai-bcbdd',db,bucket,emulator:true}));});
test('a small online host rejects overlapping image uploads before buffering a second request',async()=>{
 const {friend,tripId}=await group(),sharp=(await import('sharp')).default,bytes=await sharp({create:{width:3,height:3,channels:3,background:'#111111'}}).jpeg().toBuffer(),ticket=await friend.call('reserveUpload',{tripId,operationId:'portable_concurrent',purpose:'photo',contentType:'image/jpeg',day:'2026-12-01',activity:'',caption:''});
 let started!:()=>void,release!:()=>void;const ready=new Promise<void>(r=>started=r),gate=new Promise<void>(r=>release=r);const slowBucket={file:(path:string)=>{const f=bucket.file(path);return {save:async(...args:any[])=>{if(path.startsWith('incoming/')){started();await gate;}return(f.save as any)(...args);},getMetadata:f.getMetadata.bind(f),download:f.download.bind(f),delete:f.delete.bind(f),exists:f.exists.bind(f)};},deleteFiles:bucket.deleteFiles.bind(bucket)};
 const web=api.createPortableApi({projectId:'demo-tripproof',db,bucket:slowBucket,emulator:true}),s=web.listen(0,'127.0.0.1');servers.push(s);await new Promise<void>(r=>s.once('listening',r));const origin=`http://127.0.0.1:${s.address().port}`,body=JSON.stringify({data:{tripId,uploadId:ticket.uploadId,bytesBase64:bytes.toString('base64')}}),headers={'Content-Type':'application/json',Authorization:'Bearer '+await friend.auth.currentUser!.getIdToken()};
 const first=fetch(origin+'/ingestUpload',{method:'POST',body,headers});await ready;try{assert.equal((await fetch(origin+'/ingestUpload',{method:'POST',body,headers})).status,429);}finally{release();}assert.equal((await first).status,200);assert.equal((await fetch(origin+'/ingestUpload',{method:'POST',body,headers})).status,200);
});
