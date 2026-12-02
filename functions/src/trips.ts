import {Timestamp,FieldValue,type Firestore} from 'firebase-admin/firestore';
import {randomBytes,randomUUID} from 'node:crypto';
import {run,fields,text,id,hash,owner,expected,event,fail,number,type Input} from './shared.js';
import {validatePlan} from './domain.js';

export const updateTripDetails=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'updateTripDetails',['title','timezone','destination','startDate','endDate'],async c=>{
 owner(c);const title=text(c.input.title),timezone=text(c.input.timezone,80);
 try{new Intl.DateTimeFormat('en',{timeZone:timezone});}catch{fail('invalid-argument','Invalid time zone');}
 const raw=fields(c.input.destination,['name','country','lat','lon']);const destination={name:text(raw.name),country:text(raw.country),lat:raw.lat===null?null:number(raw.lat,-90,90),lon:raw.lon===null?null:number(raw.lon,-180,180)};
 if((destination.lat===null)!==(destination.lon===null))fail('invalid-argument','Coordinates must be paired');
 const date=(v:unknown)=>{const s=text(v,10,true);if(s&&(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s))fail('invalid-argument','Invalid trip date');return s;};
 const startDate=date(c.input.startDate),endDate=date(c.input.endDate);if(endDate&&(!startDate||endDate<startDate))fail('invalid-argument','Check trip date order');
 c.tx.update(c.trip,{title,timezone,destination,startDate,endDate});return {title,timezone,destination,startDate,endDate};
});
export const setMemberName=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'setMemberName',['displayName'],async c=>{
 const displayName=text(c.input.displayName,80);c.tx.update(c.trip.collection('members').doc(uid),{displayName});return {displayName};
});

// Older preview clients omit operationId. New clients must retain one ID across a retry.
function request(data:unknown,allowed:string[]):Input{const input=fields(data,[...allowed,'operationId']);return {...input,operationId:input.operationId===undefined?randomUUID():id(input.operationId)};}
export async function createTrip(db:Firestore,uid:string,data:unknown):Promise<{tripId:string}>{
 if(!uid)fail('unauthenticated','Sign in required');id(uid);const input=request(data,['title','timezone']),title=text(input.title),timezone=text(input.timezone,80);
 try{new Intl.DateTimeFormat('en',{timeZone:timezone});}catch{fail('invalid-argument','Invalid time zone');}
 const key=hash(`${uid}:${input.operationId}`),receipt=db.doc(`creationRequests/${key}`),trip=db.doc(`trips/${key.slice(0,40)}`),digest=hash(JSON.stringify([title,timezone]));
 return db.runTransaction(async tx=>{
  const limit=db.doc(`users/${uid}/limits/trips`),[prior,counter,deletion]=await tx.getAll(receipt,limit,db.doc(`accountDeletions/${uid}`));if(deletion.exists)fail('permission-denied','Account is being deleted');if(prior.exists){if(prior.get('digest')!==digest)fail('failed-precondition','Request ID was used for another trip');const existing=await tx.get(trip);if(!existing.exists||existing.get('closed'))fail('failed-precondition','Trip is no longer active');return {tripId:trip.id};}
  const now=Date.now(),day=Math.floor(now/86400000),count=counter.get('day')===day?(counter.get('count')??0):0;if(count>=50)fail('resource-exhausted','Daily trip creation limit reached');
  tx.create(trip,{title,timezone,ownerUid:uid,closed:false,confirmedPlanVersion:0,memberCount:1,createdAt:Timestamp.fromMillis(now)});tx.create(trip.collection('members').doc(uid),{active:true,role:'owner',joinedAt:Timestamp.fromMillis(now)});tx.set(db.doc(`users/${uid}/trips/${trip.id}`),{tripId:trip.id,joinedAt:Timestamp.fromMillis(now)});tx.set(limit,{day,count:count+1});tx.create(receipt,{uid,digest,tripId:trip.id,expiresAt:Timestamp.fromMillis(now+7*86400000)});return {tripId:trip.id};
 });
}
export async function createInvitation(db:Firestore,uid:string,data:unknown):Promise<{code:string}>{
 const input=request(data,['tripId']);const result=await run(db,uid,input,'createInvitation',[],async c=>{
  owner(c);if((c.tripData.lastInvitationAt?.toMillis()??0)>c.now-60000)fail('resource-exhausted','Wait a minute before inviting again');
  const code=randomBytes(16).toString('base64url');c.tx.create(db.doc(`invitations/${hash(code)}`),{tripId:c.trip.id,createdBy:uid,expiresAt:Timestamp.fromMillis(c.now+86400000),usedBy:null});c.tx.update(c.trip,{lastInvitationAt:Timestamp.fromMillis(c.now)});return {code};
 });return {code:result.code};
}
export async function redeemInvitation(db:Firestore,uid:string,data:unknown):Promise<{tripId:string}>{
 if(!uid)fail('unauthenticated','Sign in required');id(uid);const input=request(data,['code']),code=text(input.code,22);if(!/^[A-Za-z0-9_-]{22}$/.test(code))fail('invalid-argument','Invalid invitation');
 const invite=db.doc(`invitations/${hash(code)}`),receipt=db.doc(`joinRequests/${hash(`${uid}:${input.operationId}`)}`);
 return db.runTransaction(async tx=>{
  const [invitation,prior,deletion]=await tx.getAll(invite,receipt,db.doc(`accountDeletions/${uid}`));if(deletion.exists)fail('permission-denied','Account is being deleted');if(!invitation.exists)fail('failed-precondition','Invitation expired');const trip=db.doc(`trips/${id(invitation.get('tripId'))}`),member=trip.collection('members').doc(uid);
  const [t,m,inviter]=await tx.getAll(trip,member,trip.collection('members').doc(id(invitation.get('createdBy'))));if(!t.exists||t.get('closed'))fail('failed-precondition','Trip is closed');
  if(prior.exists){if(prior.get('digest')!==hash(code)||m.get('active')!==true)fail('permission-denied','Membership or request changed');return {tripId:trip.id};}
  if(invitation.get('usedBy')!==null||invitation.get('expiresAt').toMillis()<=Date.now())fail('failed-precondition','Invitation expired or already used');
  if(inviter.get('active')!==true||inviter.get('role')!=='owner'||t.get('ownerUid')!==inviter.id)fail('permission-denied','Invitation is no longer valid');
  if(m.exists)fail('already-exists','Membership already exists; ask the organiser');if(t.get('memberCount')>=20)fail('resource-exhausted','Trip is full');
  tx.create(member,{active:true,role:'member',joinedAt:Timestamp.now()});tx.update(trip,{memberCount:FieldValue.increment(1)});tx.update(invite,{usedBy:uid});tx.set(db.doc(`users/${uid}/trips/${trip.id}`),{tripId:trip.id,joinedAt:Timestamp.now()});tx.create(receipt,{uid,digest:hash(code),expiresAt:Timestamp.fromMillis(Date.now()+7*86400000)});return {tripId:trip.id};
 });
}
export async function publishPlan(db:Firestore,uid:string,data:unknown):Promise<{version:number}>{
 const input=request(data,['tripId','entries','expectedVersion']);const result=await run(db,uid,input,'publishPlan',['entries','expectedVersion'],async c=>{
  owner(c);const version=expected(c.tripData.confirmedPlanVersion,c.input.expectedVersion)+1;let entries;try{entries=validatePlan(c.input.entries);}catch{fail('invalid-argument','Check plan fields, dates and times');}
  c.tx.create(c.trip.collection('plans').doc(String(version)),{version,entries,publishedBy:uid,publishedAt:Timestamp.fromMillis(c.now)});c.tx.update(c.trip,{confirmedPlanVersion:version});event(c,'plan');return {version};
 });return {version:result.version};
}
