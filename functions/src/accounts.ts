import {Timestamp,type Firestore} from 'firebase-admin/firestore';
import type {ObjectStore as Bucket} from './object-store.js';
import {fields,id,integer,fail,type Input} from './shared.js';

export async function requestAccountDeletion(db:Firestore,uid:string,data:unknown,authTime:number):Promise<Input>{
 if(!uid)fail('unauthenticated','Sign in required');id(uid);const input=fields(data,['confirm']);if(input.confirm!==true)fail('failed-precondition','Confirm account deletion');integer(authTime,Math.floor(Date.now()/1000)-300,Math.floor(Date.now()/1000)+30);
 return db.runTransaction(async tx=>{
  const index=await tx.get(db.collection(`users/${uid}/trips`));const trips=index.empty?[]:await tx.getAll(...index.docs.map(i=>db.doc(`trips/${i.id}`)));
  if(trips.some(t=>t.exists&&!t.get('closed')&&t.get('ownerUid')===uid))fail('failed-precondition','Transfer ownership or close owned trips first');
  const members=trips.length?await tx.getAll(...trips.map(t=>t.ref.collection('members').doc(uid))):[];
  const existing=await tx.get(db.doc(`accountDeletions/${uid}`));if(existing.get('status')==='complete')return {status:'complete'};
  for(let i=0;i<trips.length;i++){if(members[i].get('active')===true){tx.update(members[i].ref,{active:false,leftAt:Timestamp.now()});tx.update(trips[i].ref,{memberCount:Math.max(0,(trips[i].get('memberCount')??1)-1)});}tx.delete(trips[i].ref.collection('locations').doc(uid));tx.delete(trips[i].ref.collection('sessions').doc(uid));tx.delete(trips[i].ref.collection('readiness').doc(uid));}
  tx.set(db.doc(`accountDeletions/${uid}`),{status:'queued',requestedAt:Timestamp.now()});return {status:'queued'};
 });
}
export async function finishAccountDeletion(db:Firestore,bucket:Bucket,uid:string,deleteAuthUser:(uid:string)=>Promise<void>):Promise<Input>{
 id(uid);const job=db.doc(`accountDeletions/${uid}`),snapshot=await job.get();if(!snapshot.exists||snapshot.get('status')==='complete')return {status:'complete'};
 // Collections are processed in bounded batches. A scheduled retry continues a large deletion.
 const photos=await db.collectionGroup('photos').where('authorUid','==',uid).limit(100).get();for(const photo of photos.docs){const path=photo.get('path'),trip=photo.ref.parent.parent!;await photo.ref.set({status:'deleted',caption:''},{merge:true});if(typeof path==='string'&&path.startsWith(`photos/${trip.id}/`))await bucket.file(path).delete({ignoreNotFound:true});await db.recursiveDelete(photo.ref);await trip.collection('uploads').doc(photo.id).delete();}
 const uploads=await db.collectionGroup('uploads').where('uid','==',uid).limit(100).get();for(const upload of uploads.docs){const trip=upload.ref.parent.parent!;for(const path of [upload.get('uploadPath'),upload.get('path')])if(typeof path==='string'&&['incoming','evidence','photos'].some(prefix=>path.startsWith(`${prefix}/${trip.id}/`)))await bucket.file(path).delete({ignoreNotFound:true});await upload.ref.delete();}
 const messages=await db.collectionGroup('messages').where('authorUid','==',uid).limit(100).get();for(const message of messages.docs)await message.ref.update({text:'',allowCloud:false,deleted:true,authorUid:'deleted-account'});
 const reactions=await db.collectionGroup('reactions').where('uid','==',uid).limit(100).get();for(const reaction of reactions.docs){await db.runTransaction(async tx=>{const photo=reaction.ref.parent.parent!,[p,r]=await tx.getAll(photo,reaction.ref);if(r.exists&&p.exists&&p.get('reactionCount')>0)tx.update(photo,{reactionCount:p.get('reactionCount')-1});tx.delete(reaction.ref);});}
 if(photos.size===100||uploads.size===100||messages.size===100||reactions.size===100)return {status:'queued'};
 await db.recursiveDelete(db.doc(`users/${uid}`));try{await deleteAuthUser(uid);}catch(error){if((error as {code?:string}).code!=='auth/user-not-found')throw error;}
 // Keep a minimal private tombstone to reject still-valid pre-deletion ID tokens.
 await job.set({status:'complete',completedAt:Timestamp.now()});return {status:'complete'};
}
