import {FieldPath,type Firestore,type Query} from 'firebase-admin/firestore';
import {run,id,text,integer,fail} from './shared.js';

export const getTripSnapshot=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'getTripSnapshot',[],async c=>{
 const version=c.tripData.confirmedPlanVersion??0;const plan=version>0?await c.tx.get(c.trip.collection('plans').doc(String(version))):null;
 const members=await c.tx.get(c.trip.collection('members').where('active','==',true).limit(20));const messages=await c.tx.get(c.trip.collection('messages').orderBy('createdAt','desc').limit(100));const readiness=await c.tx.get(c.trip.collection('readiness').limit(20));
 const active=new Set(members.docs.map(m=>m.id));
 return {tripId:c.trip.id,title:c.tripData.title,timezone:c.tripData.timezone,version,entries:plan?.get('entries')??[],publishedAt:plan?.get('publishedAt')?.toMillis()??0,downloadedAt:c.now,members:members.docs.map(m=>({uid:m.id,role:m.get('role'),displayName:m.get('displayName')??''})),messages:messages.docs.reverse().map(m=>({messageId:m.id,authorUid:m.get('authorUid'),text:m.get('deleted')?'':m.get('text'),createdAt:m.get('createdAt')?.toMillis()??0,allowCloud:m.get('allowCloud')===true,deleted:m.get('deleted')===true})),readiness:readiness.docs.filter(r=>active.has(r.id)).map(r=>({uid:r.id,status:r.get('status'),attestation:'self-reported'}))};
},true);
export const getGroupLocations=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'getGroupLocations',[],async c=>{
 const members=await c.tx.get(c.trip.collection('members').where('active','==',true).limit(20));const positions=await c.tx.getAll(...members.docs.map(m=>c.trip.collection('locations').doc(m.id)));
 const locations=positions.filter(p=>p.exists&&p.get('expiresAt')?.toMillis()>c.now&&p.get('observedAt')?.toMillis()>c.now-60000).map(p=>({uid:p.id,latitude:p.get('latitude'),longitude:p.get('longitude'),accuracy:p.get('accuracy'),observedAt:p.get('observedAt').toMillis(),expiresAt:p.get('expiresAt').toMillis()}));return {locations,serverTime:c.now};
},true);
export const listPhotos=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'listPhotos',['day','activity','limit','cursor'],async c=>{
 const limit=c.input.limit===undefined?24:integer(c.input.limit,1,50);let query:Query=c.trip.collection('photos').where('status','==','ready');if(c.input.day!==undefined)query=query.where('day','==',text(c.input.day,10));if(c.input.activity!==undefined)query=query.where('activity','==',text(c.input.activity,80,true));query=query.orderBy('createdAt','desc').orderBy(FieldPath.documentId(),'desc');
 if(c.input.cursor!==undefined){const cursor=await c.tx.get(c.trip.collection('photos').doc(id(c.input.cursor)));if(!cursor.exists||!cursor.get('createdAt'))fail('failed-precondition','Album changed; refresh the first page');query=query.startAfter(cursor.get('createdAt'),cursor.id);}
 const result=await c.tx.get(query.limit(limit+1));const page=result.docs.slice(0,limit);return {photos:page.map(p=>({photoId:p.id,authorUid:p.get('authorUid'),day:p.get('day'),activity:p.get('activity'),caption:p.get('caption')??'',path:p.get('path'),createdAt:p.get('createdAt').toMillis(),reactionCount:p.get('reactionCount')??0,version:p.get('version')??1})),nextCursor:result.size>limit?page.at(-1)!.id:null};
},true);
