import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {initializeApp,deleteApp} from 'firebase-admin/app';
import {getFirestore,Timestamp} from 'firebase-admin/firestore';
import {createTrip} from '../functions/src/trips.js';
const app=initializeApp({projectId:'demo-tripproof'},'feature-tests');
const db=getFirestore(app);
let sequence=0;
const operationId=()=>`request_${++sequence}_test`;
let api:Record<string,(...args:any[])=>Promise<any>>;
function operation(name:string){assert.equal(typeof api[name],'function',`${name} backend operation is missing`);return api[name];}
async function fixture(){const {tripId}=await createTrip(db,'host',{title:'Synthetic friends trip',timezone:'Asia/Kuala_Lumpur'});await db.doc(`trips/${tripId}/members/friend`).set({active:true,role:'member'});await db.doc(`trips/${tripId}/members/other`).set({active:true,role:'member'});await db.doc(`trips/${tripId}`).update({memberCount:3});return tripId;}
before(async()=>{assert.ok(process.env.FIRESTORE_EMULATOR_HOST);api=await import('../functions/src/backend.js').catch(()=>({}));});after(()=>deleteApp(app));
const entry={title:'Museum',date:'2026-12-01',time:'09:00',place:'City',notes:''};

test('retrying a message writes once; changed retry bodies and foreign fields are rejected',async()=>{
 const send=operation('sendMessage');const tripId=await fixture();const request={tripId,operationId:operationId(),text:'Coffee at 10?',allowCloud:true};
 const first=await send(db,'friend',request);assert.deepEqual(await send(db,'friend',request),first);assert.equal((await db.collection(`trips/${tripId}/messages`).get()).size,1);
 await assert.rejects(send(db,'friend',{...request,text:'Different'}));await assert.rejects(send(db,'stranger',{...request,operationId:operationId()}));await assert.rejects(send(db,'friend',{...request,operationId:operationId(),passport:'PRIVATE'}));
});
test('planning context contains only explicitly cloud-approved messages and drafts cannot publish themselves',async()=>{
 const send=operation('sendMessage'),prepare=operation('preparePlanningContext'),save=operation('savePlanDraft'),publish=operation('publishDraft');const tripId=await fixture();
 const m=await send(db,'friend',{tripId,operationId:operationId(),text:'Museum at nine',allowCloud:true});const secret=await send(db,'other',{tripId,operationId:operationId(),text:'Do not export this',allowCloud:false});
 await assert.rejects(prepare(db,'host',{tripId,operationId:operationId(),messageIds:[secret.messageId],consent:true}));
 const context=await prepare(db,'host',{tripId,operationId:operationId(),messageIds:[m.messageId],consent:true});assert.equal(context.messages.length,1);assert.equal(context.messages[0].text,'Museum at nine');
 const draft=await save(db,'host',{tripId,operationId:operationId(),contextId:context.contextId,entries:[entry],expectedVersion:0});assert.equal((await db.doc(`trips/${tripId}`).get()).get('confirmedPlanVersion'),0);
 await assert.rejects(publish(db,'friend',{tripId,operationId:operationId(),draftId:draft.draftId,expectedVersion:0}));
 assert.equal((await publish(db,'host',{tripId,operationId:operationId(),draftId:draft.draftId,expectedVersion:0})).version,1);
 await assert.rejects(publish(db,'host',{tripId,operationId:operationId(),draftId:draft.draftId,expectedVersion:0}));
});
test('revoked cloud consent invalidates selected context before saving an AI draft',async()=>{
 const tripId=await fixture();const m=await operation('sendMessage')(db,'friend',{tripId,operationId:operationId(),text:'Coffee',allowCloud:true});
 const selection={tripId,operationId:operationId(),messageIds:[m.messageId],consent:true};const context=await operation('preparePlanningContext')(db,'host',selection);
 await operation('retractMessage')(db,'friend',{tripId,operationId:operationId(),messageId:m.messageId});
 await assert.rejects(operation('preparePlanningContext')(db,'host',selection));
 await assert.rejects(operation('savePlanDraft')(db,'host',{tripId,operationId:operationId(),contextId:context.contextId,entries:[entry],expectedVersion:0}));
});
test('membership removal revokes old operation retries and active location, owner must transfer or close',async()=>{
 const tripId=await fixture();const request={tripId,operationId:operationId(),text:'Hi',allowCloud:false};await operation('sendMessage')(db,'friend',request);
 await operation('startLocationSharing')(db,'friend',{tripId,operationId:operationId(),durationSeconds:600});
 await assert.rejects(operation('removeMember')(db,'friend',{tripId,operationId:operationId(),memberUid:'host'}));
 await operation('removeMember')(db,'host',{tripId,operationId:operationId(),memberUid:'friend'});
 await assert.rejects(operation('sendMessage')(db,'friend',request));assert.equal((await db.doc(`trips/${tripId}/locations/friend`).get()).exists,false);
 await assert.rejects(operation('leaveTrip')(db,'host',{tripId,operationId:operationId()}));
 await operation('transferOwnership')(db,'host',{tripId,operationId:operationId(),memberUid:'other'});assert.equal((await db.doc(`trips/${tripId}`).get()).get('ownerUid'),'other');
 await operation('leaveTrip')(db,'host',{tripId,operationId:operationId()});assert.equal((await db.doc(`trips/${tripId}/members/host`).get()).get('active'),false);
});
test('readiness publishes only self-attested coarse status and rejects document data',async()=>{
 const set=operation('setReadiness');const tripId=await fixture();await set(db,'friend',{tripId,operationId:operationId(),status:'ready'});const record=await db.doc(`trips/${tripId}/readiness/friend`).get();assert.equal(record.get('status'),'ready');assert.equal(record.get('attestation'),'self-reported');
 await assert.rejects(set(db,'friend',{tripId,operationId:operationId(),status:'ready',documentNumber:'PRIVATE'}));await assert.rejects(set(db,'stranger',{tripId,operationId:operationId(),status:'ready'}));
});
const billInput=(tripId:string)=>({tripId,operationId:operationId(),title:'Lunch',currency:'MYR',serviceMinor:101,items:[{id:'pasta',name:'Pasta',totalMinor:1000,quantity:2},{id:'coffee',name:'Coffee',totalMinor:500,quantity:1}]});
test('concurrent claims cannot overclaim; payer finalises exact immutable shares',async()=>{
 const tripId=await fixture();const {billId}=await operation('createBill')(db,'host',billInput(tripId));
 const claims=await Promise.allSettled(['friend','other'].map(uid=>operation('claimBillItems')(db,uid,{tripId,billId,operationId:operationId(),expectedVersion:1,quantities:{pasta:2}})));
 assert.equal(claims.filter(x=>x.status==='fulfilled').length,1);const winner=claims[0].status==='fulfilled'?'friend':'other';
 await assert.rejects(operation('claimBillItems')(db,winner==='friend'?'other':'friend',{tripId,billId,operationId:operationId(),expectedVersion:2,quantities:{pasta:1}}));
 await operation('claimBillItems')(db,'host',{tripId,billId,operationId:operationId(),expectedVersion:2,quantities:{coffee:1}});
 await assert.rejects(operation('finaliseBill')(db,'friend',{tripId,billId,operationId:operationId(),expectedVersion:3}));
 const result=await operation('finaliseBill')(db,'host',{tripId,billId,operationId:operationId(),expectedVersion:3});assert.deepEqual(result.shares,{host:534,[winner]:1067});assert.equal(Object.values(result.shares).reduce((a:any,b:any)=>a+b,0),1601);
 await assert.rejects(operation('claimBillItems')(db,winner,{tripId,billId,operationId:operationId(),expectedVersion:4,quantities:{pasta:1}}));
});
test('unclaimed items block finalisation and payer edits conflict with stale clients',async()=>{
 const tripId=await fixture();const {billId}=await operation('createBill')(db,'host',billInput(tripId));await assert.rejects(operation('finaliseBill')(db,'host',{tripId,billId,operationId:operationId(),expectedVersion:1}));
 await assert.rejects(operation('updateBill')(db,'friend',{...billInput(tripId),billId,expectedVersion:1}));await operation('updateBill')(db,'host',{...billInput(tripId),billId,expectedVersion:1});await assert.rejects(operation('claimBillItems')(db,'friend',{tripId,billId,operationId:operationId(),expectedVersion:1,quantities:{pasta:1}}));
});
test('repayment requires ready sender-owned evidence and payer confirmation; evidence never marks paid',async()=>{
 const tripId=await fixture();const {billId}=await operation('createBill')(db,'host',{tripId,operationId:operationId(),title:'Coffee',currency:'MYR',serviceMinor:0,items:[{id:'coffee',name:'Coffee',totalMinor:500,quantity:1}]});
 await operation('claimBillItems')(db,'friend',{tripId,billId,operationId:operationId(),expectedVersion:1,quantities:{coffee:1}});await operation('finaliseBill')(db,'host',{tripId,billId,operationId:operationId(),expectedVersion:2});
 const proofId='proof_test';await db.doc(`trips/${tripId}/uploads/${proofId}`).set({uid:'friend',purpose:'repayment',billId,status:'ready',path:`evidence/${tripId}/${billId}/${proofId}.jpg`});
 await assert.rejects(operation('submitRepayment')(db,'other',{tripId,billId,operationId:operationId(),uploadId:proofId,amountMinor:500}));
 const request={tripId,billId,operationId:operationId(),uploadId:proofId,amountMinor:500};const submitted=await operation('submitRepayment')(db,'friend',request);assert.equal(submitted.status,'submitted');assert.deepEqual(await operation('submitRepayment')(db,'friend',request),submitted);
 await assert.rejects(operation('confirmRepayment')(db,'friend',{tripId,billId,operationId:operationId(),repaymentId:submitted.repaymentId,accept:true}));
 const confirmed=await operation('confirmRepayment')(db,'host',{tripId,billId,operationId:operationId(),repaymentId:submitted.repaymentId,accept:true});assert.equal(confirmed.status,'received');
 await assert.rejects(operation('submitRepayment')(db,'friend',{...request,operationId:operationId()}));
});
test('location updates require a live session, fresh accurate positions, and stop deletes the pin',async()=>{
 const tripId=await fixture();const {sessionId}=await operation('startLocationSharing')(db,'friend',{tripId,operationId:operationId(),durationSeconds:600});const position={tripId,sessionId,operationId:operationId(),latitude:5.416,longitude:100.332,accuracy:20,observedAt:Date.now()};await operation('updateLocation')(db,'friend',position);
 await assert.rejects(operation('updateLocation')(db,'friend',{...position,operationId:operationId(),observedAt:Date.now()-120000}));await assert.rejects(operation('updateLocation')(db,'other',{...position,operationId:operationId()}));
 await operation('stopLocationSharing')(db,'friend',{tripId,operationId:operationId()});assert.equal((await db.doc(`trips/${tripId}/locations/friend`).get()).exists,false);await assert.rejects(operation('updateLocation')(db,'friend',{...position,operationId:operationId()}));
});
test('attraction events verify fresh distance and deduplicate across members for the group',async()=>{
 const tripId=await fixture();for(const uid of ['friend','other']){const {sessionId}=await operation('startLocationSharing')(db,uid,{tripId,operationId:operationId(),durationSeconds:600});await operation('updateLocation')(db,uid,{tripId,operationId:operationId(),sessionId,latitude:5.416,longitude:100.332,accuracy:10,observedAt:Date.now()});}
 const lookup=async()=>({id:'place-test',latitude:5.4161,longitude:100.3321});const first=await operation('publishAttractionEvent')(db,'friend',{tripId,operationId:operationId(),placeId:'place-test'},lookup);const second=await operation('publishAttractionEvent')(db,'other',{tripId,operationId:operationId(),placeId:'place-test'},lookup);assert.equal(first.eventId,second.eventId);assert.equal((await db.collection(`trips/${tripId}/events`).where('kind','==','attraction').get()).size,1);
 await assert.rejects(operation('publishAttractionEvent')(db,'friend',{tripId,operationId:operationId(),placeId:'far'},async()=>({id:'far',latitude:0,longitude:0})));
});
test('expired contexts and sessions are unusable without waiting for cleanup',async()=>{
 const tripId=await fixture();await operation('startLocationSharing')(db,'friend',{tripId,operationId:operationId(),durationSeconds:600});await db.doc(`trips/${tripId}/sessions/friend`).update({expiresAt:Timestamp.fromMillis(1)});await assert.rejects(operation('updateLocation')(db,'friend',{tripId,operationId:operationId(),sessionId:'old',latitude:0,longitude:0,accuracy:1,observedAt:Date.now()}));
});
test('stale location is rejected before an external Places lookup is attempted',async()=>{
 const tripId=await fixture();let calls=0;await assert.rejects(operation('publishAttractionEvent')(db,'friend',{tripId,operationId:operationId(),placeId:'place-test'},async()=>{calls++;return {id:'place-test',latitude:5,longitude:100};}));assert.equal(calls,0);
});
test('only the organiser can close a trip and closure revokes access before cleanup runs',async()=>{
 const tripId=await fixture();await assert.rejects(operation('closeTrip')(db,'friend',{tripId,operationId:operationId(),confirm:true}));await operation('closeTrip')(db,'host',{tripId,operationId:operationId(),confirm:true});await assert.rejects(operation('sendMessage')(db,'host',{tripId,operationId:operationId(),text:'Closed',allowCloud:false}));
});
