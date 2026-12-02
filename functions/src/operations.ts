import {Timestamp,type Firestore} from 'firebase-admin/firestore';
import type {ObjectStore as Bucket} from './object-store.js';
import {fields,id,text,hash,fail,type Input} from './shared.js';
import {processUpload} from './media.js';
export type Push={token:string;data:Record<string,string>;android:{priority:'normal';collapseKey:string}};
export type PushResult={success:boolean;invalidToken?:boolean};
export type PushTransport=(messages:Push[])=>Promise<PushResult[]>;

export async function registerDevice(db:Firestore,uid:string,data:unknown):Promise<Input>{
 if(!uid)fail('unauthenticated','Sign in required');id(uid);const input=fields(data,['deviceId','token']),deviceId=id(input.deviceId),token=text(input.token,4096);if(token.length<20)fail('invalid-argument','Invalid push token');
 await db.runTransaction(async tx=>{const limit=db.doc(`users/${uid}/limits/devices`);const [deletion,guard]=await tx.getAll(db.doc(`accountDeletions/${uid}`),limit);if(deletion.exists)fail('permission-denied','Account is being deleted');const devices=await tx.get(db.collection(`users/${uid}/devices`).limit(6));if(devices.size>=5&&!devices.docs.some(d=>d.id===deviceId))fail('resource-exhausted','Remove an old device first');tx.set(db.doc(`users/${uid}/devices/${deviceId}`),{token,updatedAt:Timestamp.now()});tx.set(limit,{revision:(guard.get('revision')??0)+1});});return {deviceId};
}
export async function unregisterDevice(db:Firestore,uid:string,data:unknown):Promise<Input>{if(!uid)fail('unauthenticated','Sign in required');id(uid);const input=fields(data,['deviceId']);await db.doc(`users/${uid}/devices/${id(input.deviceId)}`).delete();return {status:'removed'};}

export async function dispatchEvent(db:Firestore,tripId:string,eventId:string,transport:PushTransport):Promise<Input>{
 const trip=db.doc(`trips/${id(tripId)}`),event=trip.collection('events').doc(id(eventId));const [t,e]=await db.getAll(trip,event);if(!t.exists||t.get('closed')||!e.exists||e.get('expiresAt')?.toMillis()<=Date.now())return {status:'suppressed'};
 const kind=e.get('kind');if(!['chat','plan','photo','bill','repayment','attraction'].includes(kind))return {status:'ignored'};
 const members=await trip.collection('members').where('active','==',true).limit(20).get();let pending=false;
 for(const member of members.docs){
  const uid=member.id;if(uid===e.get('actorUid')||(e.get('targetUid')&&e.get('targetUid')!==uid))continue;
  // No source text, coordinates, original file name or payment amount enters an alert.
  const notice=db.doc(`users/${uid}/notifications/${tripId}_${eventId}`);await notice.set({tripId,eventId,kind,createdAt:e.get('createdAt')??Timestamp.now(),expiresAt:e.get('expiresAt')});
  const devices=await db.collection(`users/${uid}/devices`).limit(5).get();
  for(const device of devices.docs){
   const delivery=event.collection('deliveries').doc(hash(`${uid}:${device.id}`));
   const token=await db.runTransaction(async tx=>{
    const [m,d,prior,currentEvent,currentTrip]=await tx.getAll(member.ref,device.ref,delivery,event,trip);const now=Date.now();
    if(m.get('active')!==true||currentTrip.get('closed')||currentEvent.get('expiresAt')?.toMillis()<=now||!d.exists||prior.get('status')==='delivered'||prior.get('status')==='abandoned')return null;
    if(prior.get('leaseUntil')?.toMillis()>now||prior.get('nextAttemptAt')?.toMillis()>now){pending=true;return null;}
    const attempts=(prior.get('attempts')??0)+1;if(attempts>5){tx.set(delivery,{status:'abandoned',attempts});return null;}
    tx.set(delivery,{uid,deviceId:device.id,status:'sending',attempts,leaseUntil:Timestamp.fromMillis(now+60000)});return d.get('token') as string;
   });
   if(!token)continue;
   // Recheck access immediately before the external send; generic data still needs client-side deduplication.
   if((await member.ref.get()).get('active')!==true){await delivery.set({status:'abandoned'},{merge:true});continue;}
   let result:PushResult;try{result=(await transport([{token,data:{eventId,tripId,kind},android:{priority:'normal',collapseKey:eventId}}]))[0]??{success:false};}catch{result={success:false};}
   if(result.success)await delivery.set({status:'delivered',deliveredAt:Timestamp.now()},{merge:true});
   else if(result.invalidToken){await db.runTransaction(async tx=>{const d=await tx.get(device.ref);if(d.get('token')===token)tx.delete(device.ref);tx.set(delivery,{status:'abandoned'},{merge:true});});}
   else{pending=true;await delivery.set({status:'retry',leaseUntil:Timestamp.fromMillis(0),nextAttemptAt:Timestamp.fromMillis(Date.now()+60000)},{merge:true});}
  }
 }
 await event.set({deliveryStatus:pending?'pending':'done',nextAttemptAt:Timestamp.fromMillis(Date.now()+60000)},{merge:true});return {status:pending?'retry':'done'};
}

export async function cleanup(db:Firestore,bucket:Bucket):Promise<Input>{
 const now=Timestamp.now();let deleted=0;
 for(const group of ['locations','sessions','operations','planningContexts','events','notifications']){
  const expired=await db.collectionGroup(group).where('expiresAt','<=',now).limit(100).get();for(const record of expired.docs){if(group==='events')await db.recursiveDelete(record.ref);else await record.ref.delete();deleted++;}
 }
 const uploads=await db.collectionGroup('uploads').where('expiresAt','<=',now).limit(100).get();
 for(const u of uploads.docs){if(u.get('status')==='ready')continue;const tripId=u.ref.parent.parent!.id,path=u.get('uploadPath');if(typeof path==='string'&&path.startsWith(`incoming/${tripId}/`))await bucket.file(path).delete({ignoreNotFound:true});await u.ref.delete();deleted++;}
 const interrupted=await db.collectionGroup('uploads').where('status','==','processing').where('leaseUntil','<=',now).limit(50).get();
 const pending=await db.collectionGroup('uploads').where('status','==','pending').limit(25).get();
 for(const upload of [...interrupted.docs,...pending.docs]){const tripId=upload.ref.parent.parent!.id,path=upload.get('uploadPath');if(typeof path==='string'&&path.startsWith(`incoming/${tripId}/`)&&(await bucket.file(path).exists())[0])await processUpload(db,bucket,path);}
 const removals=await db.collectionGroup('fileDeletions').limit(50).get();for(const item of removals.docs){const trip=item.ref.parent.parent!,path=item.get('path');if(typeof path==='string'&&path.startsWith(`photos/${trip.id}/`)){await bucket.file(path).delete({ignoreNotFound:true});await db.recursiveDelete(trip.collection('photos').doc(item.id));await trip.collection('uploads').doc(item.id).delete();}await item.ref.delete();deleted++;}
 for(const collection of ['invitations','creationRequests','joinRequests']){const expired=await db.collection(collection).where('expiresAt','<=',now).limit(100).get();for(const item of expired.docs){await item.ref.delete();deleted++;}}
 const closed=await db.collection('trips').where('closed','==',true).where('deleteAfter','<=',now).limit(5).get();for(const trip of closed.docs){const members=await trip.ref.collection('members').get();for(const m of members.docs)await db.doc(`users/${m.id}/trips/${trip.id}`).delete();for(const prefix of ['photos','evidence','incoming'])await bucket.deleteFiles({prefix:`${prefix}/${trip.id}/`,force:true});await db.recursiveDelete(trip.ref);deleted++;}
 return {deleted};
}

export async function retryNotifications(db:Firestore,transport:PushTransport):Promise<void>{
 const events=await db.collectionGroup('events').where('deliveryStatus','==','pending').where('nextAttemptAt','<=',Timestamp.now()).limit(50).get();
 for(const event of events.docs)await dispatchEvent(db,event.ref.parent.parent!.id,event.id,transport);
}
