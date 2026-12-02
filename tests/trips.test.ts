import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {initializeApp,deleteApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {createTrip,createInvitation,redeemInvitation,publishPlan} from '../functions/src/trips.js';
const projectId='demo-tripproof';
const app=initializeApp({projectId},'trip-service-tests');
const db=getFirestore(app);
before(()=>{assert.ok(process.env.FIRESTORE_EMULATOR_HOST,'Tests require a Firestore emulator');});
after(()=>deleteApp(app));
const entry={date:'2026-12-01',time:'09:00',title:'Museum',place:'City',notes:''};
test('create and invitation retries do not create duplicate trips or fresh codes',async()=>{
 const request={title:'Retry-safe trip',timezone:'Asia/Kuala_Lumpur',operationId:'creation_request_001'};const first=await createTrip(db,'retry-owner',request);assert.deepEqual(await createTrip(db,'retry-owner',request),first);assert.equal((await db.doc(`users/retry-owner/trips/${first.tripId}`).get()).exists,true);
 const invite={tripId:first.tripId,operationId:'invitation_request_001'};const code=await createInvitation(db,'retry-owner',invite);assert.deepEqual(await createInvitation(db,'retry-owner',invite),code);
 await assert.rejects(createTrip(db,'retry-owner',{...request,title:'Different payload'}));
});
test('trip creation grants only the authenticated creator ownership and rejects private fields',async()=>{
  await assert.rejects(createTrip(db,'owner',{title:'Trip',timezone:'Asia/Kuala_Lumpur',passport:'PRIVATE'}));
  const {tripId}=await createTrip(db,'owner',{title:'Trip',timezone:'Asia/Kuala_Lumpur'});
  assert.equal((await db.doc(`trips/${tripId}/members/owner`).get()).get('role'),'owner');
  assert.equal((await db.doc(`trips/${tripId}`).get()).get('confirmedPlanVersion'),0);
});
test('only owner invites; random invitations are hashed, single-use, and activate membership',async()=>{
  const {tripId}=await createTrip(db,'host',{title:'Friends',timezone:'Asia/Kuala_Lumpur'});
  await assert.rejects(createInvitation(db,'outsider',{tripId}));
  const {code}=await createInvitation(db,'host',{tripId});
  assert.match(code,/^[A-Za-z0-9_-]{22}$/);
  assert.equal((await db.doc(`invitations/${code}`).get()).exists,false);
  await assert.rejects(createInvitation(db,'host',{tripId}));
  assert.deepEqual(await redeemInvitation(db,'friend',{code}),{tripId});
  assert.equal((await db.doc(`trips/${tripId}/members/friend`).get()).get('role'),'member');
  await assert.rejects(redeemInvitation(db,'another',{code}));
});
test('only active owner publishes, immutable versions reject stale parallel writes',async()=>{
  const {tripId}=await createTrip(db,'host2',{title:'Plans',timezone:'Asia/Kuala_Lumpur'});
  await db.doc(`trips/${tripId}/members/friend`).set({active:true,role:'member'});
  await assert.rejects(publishPlan(db,'friend',{tripId,expectedVersion:0,entries:[entry]}));
  const results=await Promise.allSettled([publishPlan(db,'host2',{tripId,expectedVersion:0,entries:[entry]}),publishPlan(db,'host2',{tripId,expectedVersion:0,entries:[{...entry,title:'Other'}]})]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  assert.equal((await db.doc(`trips/${tripId}`).get()).get('confirmedPlanVersion'),1);
  assert.equal((await db.collection(`trips/${tripId}/plans`).get()).size,1);
  await db.doc(`trips/${tripId}/members/host2`).update({active:false});
  await assert.rejects(publishPlan(db,'host2',{tripId,expectedVersion:1,entries:[entry]}));
});
