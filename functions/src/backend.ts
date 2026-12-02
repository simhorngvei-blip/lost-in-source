import {Timestamp,FieldValue,type Firestore} from 'firebase-admin/firestore';
import {run,owner,fields,text,id,integer,number,bool,hash,expected,event,fail,type Context,type Input} from './shared.js';
import {validatePlan,calculateShares} from './domain.js';

export const sendMessage=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'sendMessage',['text','allowCloud'],async c=>{
 const body=text(c.input.text,4000),allowCloud=bool(c.input.allowCloud);c.tx.create(c.trip.collection('messages').doc(c.key),{authorUid:uid,text:body,allowCloud,createdAt:Timestamp.fromMillis(c.now),deleted:false});event(c,'chat');return {messageId:c.key};
});
export const retractMessage=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'retractMessage',['messageId'],async c=>{
 const ref=c.trip.collection('messages').doc(id(c.input.messageId)),m=await c.tx.get(ref);if(m.get('authorUid')!==uid)fail('permission-denied','Only the author may retract a message');c.tx.update(ref,{text:'',allowCloud:false,deleted:true});return {messageId:ref.id};
});
export const preparePlanningContext=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'preparePlanningContext',['messageIds','consent'],async c=>{
 owner(c);if(bool(c.input.consent)!==true)fail('failed-precondition','Review cloud context first');
 if(!Array.isArray(c.input.messageIds)||!c.input.messageIds.length||c.input.messageIds.length>30)fail('invalid-argument','Select 1 to 30 messages');
 const ids=[...new Set<string>(c.input.messageIds.map(id))];const docs=await c.tx.getAll(...ids.map(i=>c.trip.collection('messages').doc(i)));
 const messages=docs.map(m=>{if(!m.exists||m.get('allowCloud')!==true||m.get('deleted')===true)fail('failed-precondition','A selected message is not approved for cloud planning');return {messageId:m.id,text:m.get('text') as string};});
 if(messages.reduce((n,m)=>n+m.text.length,0)>10000)fail('invalid-argument','Selected context is too long');
 c.tx.set(c.trip.collection('planningContexts').doc(c.key),{createdBy:uid,messageIds:ids,sourceHashes:messages.map(m=>hash(m.text)),expiresAt:Timestamp.fromMillis(c.now+600000),baseVersion:c.tripData.confirmedPlanVersion});
 return {contextId:c.key,messages,classification:'planning',expiresAt:c.now+600000};
},true);
export const savePlanDraft=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'savePlanDraft',['contextId','entries','expectedVersion'],async c=>{
 owner(c);expected(c.tripData.confirmedPlanVersion,c.input.expectedVersion);let entries;try{entries=validatePlan(c.input.entries);}catch{fail('invalid-argument','Invalid draft entries');}
 const source=await c.tx.get(c.trip.collection('planningContexts').doc(id(c.input.contextId)));
 if(source.get('createdBy')!==uid||source.get('expiresAt')?.toMillis()<=c.now||source.get('baseVersion')!==c.input.expectedVersion)fail('failed-precondition','Planning context expired; review again');
 const messages=await c.tx.getAll(...(source.get('messageIds') as string[]).map(i=>c.trip.collection('messages').doc(i)));
 if(messages.some((m,i)=>!m.exists||!m.get('allowCloud')||m.get('deleted')||hash(m.get('text'))!==source.get('sourceHashes')[i]))fail('failed-precondition','Message consent changed; review again');
 c.tx.create(c.trip.collection('drafts').doc(c.key),{createdBy:uid,baseVersion:c.input.expectedVersion,entries,status:'draft',createdAt:Timestamp.fromMillis(c.now)});return {draftId:c.key};
});
export const publishDraft=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'publishDraft',['draftId','expectedVersion'],async c=>{
 owner(c);const base=expected(c.tripData.confirmedPlanVersion,c.input.expectedVersion);const ref=c.trip.collection('drafts').doc(id(c.input.draftId)),draft=await c.tx.get(ref);
 if(!draft.exists||draft.get('status')!=='draft'||draft.get('baseVersion')!==base)fail('failed-precondition','Draft cannot be published');
 const version=base+1;c.tx.create(c.trip.collection('plans').doc(String(version)),{version,entries:draft.get('entries'),publishedBy:uid,publishedAt:Timestamp.fromMillis(c.now)});c.tx.update(c.trip,{confirmedPlanVersion:version});c.tx.update(ref,{status:'published',publishedVersion:version});event(c,'plan');return {version};
});
async function remove(c:Context,memberUid:string):Promise<Input>{
 if(memberUid===c.tripData.ownerUid)fail('failed-precondition','Transfer ownership or close the trip first');const target=c.trip.collection('members').doc(memberUid),m=await c.tx.get(target);if(!m.exists||!m.get('active'))fail('not-found','Active member not found');
 c.tx.update(target,{active:false,leftAt:Timestamp.fromMillis(c.now)});c.tx.update(c.trip,{memberCount:FieldValue.increment(-1)});c.tx.delete(c.trip.collection('locations').doc(memberUid));c.tx.delete(c.trip.collection('sessions').doc(memberUid));c.tx.delete(c.db.doc(`users/${memberUid}/trips/${c.trip.id}`));return {removedUid:memberUid};
}
export const removeMember=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'removeMember',['memberUid'],async c=>{owner(c);return remove(c,id(c.input.memberUid));});
export const leaveTrip=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'leaveTrip',[],c=>remove(c,uid));
export const transferOwnership=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'transferOwnership',['memberUid'],async c=>{
 owner(c);const target=c.trip.collection('members').doc(id(c.input.memberUid)),m=await c.tx.get(target);if(target.id===uid||m.get('active')!==true)fail('failed-precondition','Choose another active member');c.tx.update(target,{role:'owner'});c.tx.update(c.trip.collection('members').doc(uid),{role:'member'});c.tx.update(c.trip,{ownerUid:target.id});return {ownerUid:target.id};
});
export const closeTrip=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'closeTrip',['confirm'],async c=>{owner(c);if(c.input.confirm!==true)fail('failed-precondition','Confirm trip deletion');c.tx.update(c.trip,{closed:true,deleteAfter:Timestamp.fromMillis(c.now+86400000)});return {status:'closed',deleteAfter:c.now+86400000};});
export const setReadiness=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'setReadiness',['status'],async c=>{
 if(!['ready','needs-review','not-confirmed'].includes(c.input.status))fail('invalid-argument','Invalid readiness status');c.tx.set(c.trip.collection('readiness').doc(uid),{status:c.input.status,attestation:'self-reported',updatedAt:Timestamp.fromMillis(c.now)});return {status:c.input.status};
});

type Item={id:string;name:string;totalMinor:number;quantity:number};
function billData(input:Input):Input{
 const title=text(input.title),currency=text(input.currency,3);if(!/^[A-Z]{3}$/.test(currency))fail('invalid-argument','Use an ISO currency code');
 if(!Array.isArray(input.items)||!input.items.length||input.items.length>100)fail('invalid-argument','Bill needs 1 to 100 items');const ids=new Set();
 const items:Item[]=input.items.map((raw:unknown)=>{const i=fields(raw,['id','name','totalMinor','quantity']),key=id(i.id);if(ids.has(key))fail('invalid-argument','Duplicate bill item');ids.add(key);return {id:key,name:text(i.name),totalMinor:integer(i.totalMinor,0,1e9),quantity:integer(i.quantity,1,1000)};});
 const serviceMinor=integer(input.serviceMinor,0,1e9);if(items.reduce((a,i)=>a+i.totalMinor,serviceMinor)>1e9)fail('invalid-argument','Bill is too large');return {title,currency,items,serviceMinor};
}
export const createBill=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'createBill',['title','currency','items','serviceMinor'],async c=>{
 const bill=billData(c.input);c.tx.create(c.trip.collection('bills').doc(c.key),{...bill,payerUid:uid,status:'open',version:1,claims:{},createdAt:Timestamp.fromMillis(c.now)});return {billId:c.key,version:1};
});
export const updateBill=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'updateBill',['billId','expectedVersion','title','currency','items','serviceMinor'],async c=>{
 const data=billData(c.input),ref=c.trip.collection('bills').doc(id(c.input.billId)),bill=await c.tx.get(ref);if(bill.get('payerUid')!==uid)fail('permission-denied','Only the payer edits a bill');if(bill.get('status')!=='open')fail('failed-precondition','Bill is finalised');const version=expected(bill.get('version'),c.input.expectedVersion)+1;
 // Editing a reviewed receipt invalidates every claim, so nobody silently pays for changed items.
 c.tx.update(ref,{...data,claims:{},version});return {billId:ref.id,version};
});
export const claimBillItems=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'claimBillItems',['billId','expectedVersion','quantities'],async c=>{
 const ref=c.trip.collection('bills').doc(id(c.input.billId)),bill=await c.tx.get(ref);if(bill.get('status')!=='open')fail('failed-precondition','Bill is not open');const version=expected(bill.get('version'),c.input.expectedVersion)+1;
 const items=bill.get('items') as Item[],raw=fields(c.input.quantities,items.map(i=>i.id)),own:Record<string,number>={};for(const [key,value]of Object.entries(raw))own[key]=integer(value,0,1000);
 const claims={...bill.get('claims'),[uid]:own} as Record<string,Record<string,number>>;for(const i of items)if(Object.values(claims).reduce((n,v)=>n+(v[i.id]??0),0)>i.quantity)fail('failed-precondition','Item is already claimed');
 c.tx.update(ref,{claims,version});return {billId:ref.id,version,quantities:own};
});
export const finaliseBill=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'finaliseBill',['billId','expectedVersion'],async c=>{
 const ref=c.trip.collection('bills').doc(id(c.input.billId)),bill=await c.tx.get(ref);if(bill.get('payerUid')!==uid)fail('permission-denied','Only the payer finalises');if(bill.get('status')!=='open')fail('failed-precondition','Bill already finalised');const version=expected(bill.get('version'),c.input.expectedVersion)+1;
 const claims=bill.get('claims') as Record<string,Record<string,number>>,items=bill.get('items') as Item[];
 const split=items.map(i=>{const portions=Object.fromEntries(Object.entries(claims).filter(([,v])=>(v[i.id]??0)>0).map(([u,v])=>[u,v[i.id]]));if(Object.values(portions).reduce((n,v)=>n+v,0)!==i.quantity)fail('failed-precondition','Every item must be claimed');return {id:i.id,totalMinor:i.totalMinor,portions};});
 const shares=calculateShares(split,bill.get('serviceMinor'));c.tx.update(ref,{status:'finalised',shares,version,finalisedAt:Timestamp.fromMillis(c.now)});event(c,'bill');return {billId:ref.id,version,shares};
});
export const submitRepayment=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'submitRepayment',['billId','uploadId','amountMinor'],async c=>{
 const billRef=c.trip.collection('bills').doc(id(c.input.billId)),proofRef=billRef.collection('repayments').doc(uid),uploadRef=c.trip.collection('uploads').doc(id(c.input.uploadId));const [bill,prior,upload]=await c.tx.getAll(billRef,proofRef,uploadRef);
 const amount=integer(c.input.amountMinor,1,1e9);if(bill.get('status')!=='finalised'||bill.get('payerUid')===uid||bill.get('shares')?.[uid]!==amount)fail('failed-precondition','Repay your exact finalised share');
 if(prior.exists&&prior.get('status')!=='rejected')fail('already-exists','Repayment already submitted');
 if(upload.get('uid')!==uid||upload.get('purpose')!=='repayment'||upload.get('billId')!==billRef.id||upload.get('status')!=='ready'||upload.get('used')===true)fail('failed-precondition','Ready sender-owned evidence required');
 c.tx.set(proofRef,{senderUid:uid,payerUid:bill.get('payerUid'),amountMinor:amount,uploadId:uploadRef.id,storagePath:upload.get('path'),status:'submitted',submittedAt:Timestamp.fromMillis(c.now)});c.tx.update(uploadRef,{used:true});event(c,'repayment',bill.get('payerUid'));return {repaymentId:uid,status:'submitted'};
});
export const confirmRepayment=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'confirmRepayment',['billId','repaymentId','accept'],async c=>{
 const billRef=c.trip.collection('bills').doc(id(c.input.billId)),proof=billRef.collection('repayments').doc(id(c.input.repaymentId));const [bill,p]=await c.tx.getAll(billRef,proof);
 if(bill.get('payerUid')!==uid||p.get('payerUid')!==uid)fail('permission-denied','Only the payer confirms');if(p.get('status')!=='submitted')fail('failed-precondition','Evidence is not awaiting review');const status=bool(c.input.accept)?'received':'rejected';c.tx.update(proof,{status,reviewedAt:Timestamp.fromMillis(c.now)});event(c,'repayment',p.get('senderUid'));return {repaymentId:proof.id,status};
});

export const startLocationSharing=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'startLocationSharing',['durationSeconds'],async c=>{
 const duration=integer(c.input.durationSeconds,60,14400),expiresAt=c.now+duration*1000;c.tx.set(c.trip.collection('sessions').doc(uid),{sessionId:c.key,uid,expiresAt:Timestamp.fromMillis(expiresAt),startedAt:Timestamp.fromMillis(c.now)});c.tx.delete(c.trip.collection('locations').doc(uid));return {sessionId:c.key,expiresAt};
});
export const stopLocationSharing=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'stopLocationSharing',[],async c=>{c.tx.delete(c.trip.collection('locations').doc(uid));c.tx.delete(c.trip.collection('sessions').doc(uid));return {status:'stopped'};});
export const updateLocation=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'updateLocation',['sessionId','latitude','longitude','accuracy','observedAt'],async c=>{
 const ref=c.trip.collection('locations').doc(uid),[s,old]=await c.tx.getAll(c.trip.collection('sessions').doc(uid),ref);if(s.get('sessionId')!==id(c.input.sessionId)||s.get('expiresAt')?.toMillis()<=c.now)fail('failed-precondition','Sharing session expired');
 const latitude=number(c.input.latitude,-90,90),longitude=number(c.input.longitude,-180,180),accuracy=number(c.input.accuracy,0,100),observedAt=integer(c.input.observedAt,c.now-60000,c.now+15000);
 if(old.exists&&(c.now-old.get('updatedAt').toMillis()<5000||observedAt<=old.get('observedAt').toMillis()))fail('resource-exhausted','Wait before updating location');
 c.tx.set(ref,{uid,sessionId:s.get('sessionId'),latitude,longitude,accuracy,observedAt:Timestamp.fromMillis(observedAt),updatedAt:Timestamp.fromMillis(c.now),expiresAt:s.get('expiresAt')});return {expiresAt:s.get('expiresAt').toMillis()};
});
export function distance(a:{latitude:number;longitude:number},b:{latitude:number;longitude:number}):number{const r=Math.PI/180,x=(b.latitude-a.latitude)*r,y=(b.longitude-a.longitude)*r;return 6371000*2*Math.atan2(Math.sqrt(Math.sin(x/2)**2+Math.cos(a.latitude*r)*Math.cos(b.latitude*r)*Math.sin(y/2)**2),Math.sqrt(1-(Math.sin(x/2)**2+Math.cos(a.latitude*r)*Math.cos(b.latitude*r)*Math.sin(y/2)**2)));}
export type PlaceLookup=(placeId:string)=>Promise<{id:string;latitude:number;longitude:number}>;
export async function nearbyOrigin(db:Firestore,uid:string,data:unknown):Promise<{latitude:number;longitude:number}>{
 if(!uid)fail('unauthenticated','Sign in required');id(uid);const input=fields(data,['tripId']);const trip=db.doc(`trips/${id(input.tripId)}`);
 return db.runTransaction(async tx=>{
  const member=trip.collection('members').doc(uid),[t,m,s,p,deletion]=await tx.getAll(trip,member,trip.collection('sessions').doc(uid),trip.collection('locations').doc(uid),db.doc(`accountDeletions/${uid}`));const now=Date.now();
  if(deletion.exists||!t.exists||t.get('closed')||m.get('active')!==true)fail('permission-denied','Active trip member required');
  if(!s.exists||!p.exists||s.get('sessionId')!==p.get('sessionId')||s.get('expiresAt')?.toMillis()<=now||p.get('expiresAt')?.toMillis()<=now||p.get('observedAt')?.toMillis()<now-60000||p.get('accuracy')>50)fail('failed-precondition','A fresh accurate sharing position is required');
  if((m.get('lastPlacesLookupAt')?.toMillis()??0)>now-30000)fail('resource-exhausted','Wait before discovering again');const day=Math.floor(now/86400000),count=t.get('placesDay')===day?(t.get('placesCount')??0):0;if(count>=200)fail('resource-exhausted','Trip discovery limit reached for today');
  const latitude=number(p.get('latitude'),-90,90),longitude=number(p.get('longitude'),-180,180);tx.update(member,{lastPlacesLookupAt:Timestamp.fromMillis(now)});tx.update(trip,{placesDay:day,placesCount:count+1});return {latitude,longitude};
 });
}
export async function publishAttractionEvent(db:Firestore,uid:string,data:unknown,lookup:PlaceLookup){
 // Check membership before an external paid lookup; then recheck inside the committing transaction.
 const input=fields(data,['tripId','operationId','placeId']);const tripId=id(input.tripId),placeId=text(input.placeId,200);
 if(!uid||(await db.doc(`trips/${tripId}/members/${id(uid)}`).get()).get('active')!==true)fail('permission-denied','Active member required');
 const cached=await db.doc(`trips/${tripId}/operations/${hash(`${uid}:publishAttractionEvent:${id(input.operationId)}`).slice(0,40)}`).get();
 if(cached.exists)return run(db,uid,data,'publishAttractionEvent',['placeId'],async()=>fail('aborted','Retry the request'));
 await nearbyOrigin(db,uid,{tripId});
 const place=await lookup(placeId);number(place.latitude,-90,90);number(place.longitude,-180,180);if(place.id!==placeId)fail('invalid-argument','Place lookup mismatch');
 return run(db,uid,data,'publishAttractionEvent',['placeId'],async c=>{
  const eventId=hash(`${placeId}:${Math.floor(c.now/21600000)}`).slice(0,40),ref=c.trip.collection('events').doc(eventId),[loc,session,prior]=await c.tx.getAll(c.trip.collection('locations').doc(uid),c.trip.collection('sessions').doc(uid),ref);
  if(!loc.exists||!session.exists||loc.get('sessionId')!==session.get('sessionId')||session.get('expiresAt')?.toMillis()<=c.now||loc.get('expiresAt')?.toMillis()<=c.now||c.now-loc.get('observedAt').toMillis()>60000||loc.get('accuracy')>50||distance(loc.data() as any,place)>200)fail('failed-precondition','A fresh nearby location is required');
  if(!prior.exists)c.tx.create(ref,{kind:'attraction',actorUid:uid,placeId,createdAt:Timestamp.fromMillis(c.now),expiresAt:Timestamp.fromMillis(c.now+3600000),deliveryStatus:'pending',nextAttemptAt:Timestamp.fromMillis(c.now)});return {eventId,suppressed:prior.exists};
 });
}
