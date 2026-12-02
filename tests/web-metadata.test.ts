import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {initializeApp,deleteApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import * as trips from '../functions/src/trips.js';
const app=initializeApp({projectId:'demo-tripproof'},'web-metadata'),db=getFirestore(app);
after(()=>deleteApp(app));
const destination={name:'Tokyo',country:'Japan',lat:35.68,lon:139.69};
test('organiser can save shared destination and dates; members cannot override them',async()=>{
 assert.equal(typeof (trips as any).updateTripDetails,'function');
 const {tripId}=await trips.createTrip(db,'web-owner',{title:'Tokyo crew',timezone:'Asia/Tokyo'});
 await db.doc(`trips/${tripId}/members/web-friend`).set({active:true,role:'member'});
 const input={tripId,operationId:'web_details_001',title:'Tokyo crew',timezone:'Asia/Tokyo',destination,startDate:'2026-12-04',endDate:'2026-12-08'};
 await (trips as any).updateTripDetails(db,'web-owner',input);
 assert.deepEqual((await db.doc(`trips/${tripId}`).get()).get('destination'),destination);
 await assert.rejects((trips as any).updateTripDetails(db,'web-friend',{...input,operationId:'web_details_002'}));
 await assert.rejects((trips as any).updateTripDetails(db,'web-owner',{...input,operationId:'web_details_003',destination:{...destination,passport:'private'}}));
 await assert.rejects((trips as any).updateTripDetails(db,'web-owner',{...input,operationId:'web_details_004',endDate:'2026-12-01'}));
});
test('members can set only their own group display name',async()=>{
 assert.equal(typeof (trips as any).setMemberName,'function');
 const {tripId}=await trips.createTrip(db,'web-namer',{title:'Crew',timezone:'UTC'});
 await (trips as any).setMemberName(db,'web-namer',{tripId,operationId:'web_name_001',displayName:'Ari'});
 assert.equal((await db.doc(`trips/${tripId}/members/web-namer`).get()).get('displayName'),'Ari');
 await assert.rejects((trips as any).setMemberName(db,'web-namer',{tripId,operationId:'web_name_002',displayName:'Ari',uid:'someone-else'}));
});
