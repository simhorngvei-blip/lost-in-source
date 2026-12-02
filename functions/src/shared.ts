import {createHash} from 'node:crypto';
import {Timestamp,type Firestore,type Transaction,type DocumentReference} from 'firebase-admin/firestore';
import {HttpsError} from 'firebase-functions/v2/https';

export type Input=Record<string,any>;
export function fail(code:ConstructorParameters<typeof HttpsError>[0],message:string):never{throw new HttpsError(code,message);}
export function fields(value:unknown,allowed:string[]):Input{
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!allowed.includes(k)))fail('invalid-argument','Unexpected fields');
 return value as Input;
}
export function text(value:unknown,max=120,empty=false):string{
 if(typeof value!=='string'||value.length>max||(!empty&&!value.trim()))fail('invalid-argument','Invalid text');return value.trim();
}
export function id(value:unknown):string{const s=text(value,128);if(!/^[A-Za-z0-9_-]+$/.test(s)||['__proto__','constructor','prototype'].includes(s))fail('invalid-argument','Invalid identifier');return s;}
export function integer(value:unknown,min:number,max:number):number{if(typeof value!=='number'||!Number.isSafeInteger(value)||value<min||value>max)fail('invalid-argument','Invalid integer');return value;}
export function number(value:unknown,min:number,max:number):number{if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max)fail('invalid-argument','Invalid number');return value;}
export function bool(value:unknown):boolean{if(typeof value!=='boolean')fail('invalid-argument','Explicit choice required');return value;}
export const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
function canonical(value:any):string{return JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v);}
export interface Context{db:Firestore;tx:Transaction;trip:DocumentReference;tripData:Input;member:Input;uid:string;input:Input;now:number;key:string;}
export async function run(db:Firestore,uid:string,data:unknown,name:string,allowed:string[],body:(c:Context)=>Promise<Input>,refresh=false):Promise<Input>{
 if(!uid)fail('unauthenticated','Sign in required');id(uid);
 const input=fields(data,['tripId','operationId',...allowed]);const trip=db.doc(`trips/${id(input.tripId)}`);const requestId=id(input.operationId);
 if(requestId.length<8)fail('invalid-argument','Use a unique operation ID');
 const key=hash(`${uid}:${name}:${requestId}`).slice(0,40),digest=hash(canonical(input));
 return db.runTransaction(async tx=>{
  const [t,m,prior,limit,deletion]=await tx.getAll(trip,trip.collection('members').doc(uid),trip.collection('operations').doc(key),trip.collection('limits').doc(uid),db.doc(`accountDeletions/${uid}`));
  if(deletion.exists||!t.exists||t.get('closed')===true||m.get('active')!==true)fail('permission-denied','Active trip membership required');
  if(prior.exists){if(prior.get('digest')!==digest)fail('failed-precondition','Operation ID was already used for another request');if(prior.get('expiresAt')?.toMillis()<=Date.now())fail('failed-precondition','Operation expired; start a new request');if(!refresh)return prior.get('result');}
  const now=Date.now(),window=Math.floor(now/60000),count=limit.get('window')===window?(limit.get('count')??0):0;
  if(count>=120)fail('resource-exhausted','Too many requests; retry later');
  const result=await body({db,tx,trip,tripData:t.data()!,member:m.data()!,uid,input,now,key});
  tx.set(trip.collection('limits').doc(uid),{window,count:count+1});
  // Read receipts retain a digest only; never turn read retries into a location/chat history.
  const expiry=Math.min(now+7*86400000,typeof result.expiresAt==='number'?result.expiresAt:Infinity,name==='createInvitation'?now+86400000:Infinity);
  tx.set(trip.collection('operations').doc(key),{uid,name,digest,result:refresh?{refreshed:true}:result,expiresAt:Timestamp.fromMillis(expiry)});
  return result;
 });
}
export function owner(c:Context):void{if(c.member.role!=='owner'||c.tripData.ownerUid!==c.uid)fail('permission-denied','Trip organiser required');}
export function expected(actual:unknown,value:unknown):number{const version=integer(value,0,1e9);if(actual!==version)fail('aborted','Data changed; refresh before retrying');return version;}
export function event(c:Context,kind:string,targetUid?:string):void{
 c.tx.create(c.trip.collection('events').doc(c.key),{kind,actorUid:c.uid,...(targetUid?{targetUid}:{}),createdAt:Timestamp.fromMillis(c.now),expiresAt:Timestamp.fromMillis(c.now+86400000),deliveryStatus:'pending',nextAttemptAt:Timestamp.fromMillis(c.now)});
}
