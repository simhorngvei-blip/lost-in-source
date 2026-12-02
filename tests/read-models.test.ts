import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {initializeApp,deleteApp} from 'firebase-admin/app';
import {getFirestore,Timestamp} from 'firebase-admin/firestore';
import {createTrip,publishPlan} from '../functions/src/trips.js';
const app=initializeApp({projectId:'demo-tripproof'},'read-tests'),db=getFirestore(app);let api:any;
before(async()=>{api=await import('../functions/src/reads.js').catch(()=>({}));});after(()=>deleteApp(app));
const req=(tripId:string,operationId:string)=>({tripId,operationId});
test('trip download is a versioned bounded snapshot and outsiders cannot download it',async()=>{
 assert.equal(typeof api.getTripSnapshot,'function','Snapshot operation is missing');const {tripId}=await createTrip(db,'host',{title:'Snapshot',timezone:'Asia/Kuala_Lumpur'});await publishPlan(db,'host',{tripId,expectedVersion:0,entries:[{date:'2026-12-01',time:'09:00',title:'Museum',place:'',notes:''}]});const result=await api.getTripSnapshot(db,'host',req(tripId,'snapshot_001'));assert.equal(result.version,1);assert.equal(result.entries[0].title,'Museum');assert.equal(typeof result.downloadedAt,'number');await assert.rejects(api.getTripSnapshot(db,'outsider',req(tripId,'snapshot_002')));
});
test('group positions exclude stale or expired pins without exposing private session details',async()=>{
 assert.equal(typeof api.getGroupLocations,'function','Group locations operation is missing');const {tripId}=await createTrip(db,'host',{title:'Positions',timezone:'Asia/Kuala_Lumpur'});for(const uid of ['fresh','stale','expired']){await db.doc(`trips/${tripId}/members/${uid}`).set({active:true,role:'member'});await db.doc(`trips/${tripId}/locations/${uid}`).set({latitude:5,longitude:100,accuracy:5,sessionId:'PRIVATE-SESSION',updatedAt:Timestamp.now(),observedAt:Timestamp.fromMillis(uid==='stale'?1:Date.now()),expiresAt:Timestamp.fromMillis(uid==='expired'?1:Date.now()+60000)});}const result=await api.getGroupLocations(db,'host',req(tripId,'positions_001'));assert.deepEqual(result.locations.map((p:any)=>p.uid),['fresh']);assert.equal(JSON.stringify(result).includes('PRIVATE-SESSION'),false);
});
test('photo feed pagination returns only ready media and honours day filters',async()=>{
 assert.equal(typeof api.listPhotos,'function','Album pagination is missing');const {tripId}=await createTrip(db,'host',{title:'Album',timezone:'Asia/Kuala_Lumpur'});for(let i=0;i<3;i++)await db.doc(`trips/${tripId}/photos/photo${i}`).set({status:i===2?'deleted':'ready',authorUid:'host',day:'2026-12-01',activity:'walk',caption:'Demo',createdAt:Timestamp.fromMillis(100+i),path:'photos/synthetic',reactionCount:0});const first=await api.listPhotos(db,'host',{...req(tripId,'feed_request_001'),limit:1,day:'2026-12-01'});assert.equal(first.photos.length,1);assert.equal(first.photos[0].photoId,'photo1');const second=await api.listPhotos(db,'host',{...req(tripId,'feed_request_002'),limit:1,day:'2026-12-01',cursor:first.nextCursor});assert.equal(second.photos[0].photoId,'photo0');
});
test('a repeated location read cannot replay a stopped sharing session',async()=>{
 assert.equal(typeof api.getGroupLocations,'function');const {tripId}=await createTrip(db,'host',{title:'Revocation',timezone:'Asia/Kuala_Lumpur'});await db.doc(`trips/${tripId}/locations/host`).set({latitude:5,longitude:100,accuracy:5,observedAt:Timestamp.now(),expiresAt:Timestamp.fromMillis(Date.now()+60000)});const request=req(tripId,'fresh_positions_request');assert.equal((await api.getGroupLocations(db,'host',request)).locations.length,1);await db.doc(`trips/${tripId}/locations/host`).delete();assert.equal((await api.getGroupLocations(db,'host',request)).locations.length,0);
});
test('read receipts do not retain a history of shared coordinates or downloaded chat',async()=>{
 assert.equal(typeof api.getGroupLocations,'function');const {tripId}=await createTrip(db,'host',{title:'No history',timezone:'Asia/Kuala_Lumpur'});await db.doc(`trips/${tripId}/locations/host`).set({latitude:5.123456,longitude:100.123456,accuracy:5,observedAt:Timestamp.now(),expiresAt:Timestamp.fromMillis(Date.now()+60000)});await api.getGroupLocations(db,'host',req(tripId,'privacy_read_request'));const receipts=await db.collection(`trips/${tripId}/operations`).get();assert.equal(JSON.stringify(receipts.docs.map(d=>d.data())).includes('5.123456'),false);
});
