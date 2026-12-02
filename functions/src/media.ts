import sharp from 'sharp';
import {PDFDocument,PDFDict,PDFArray,PDFName,PDFStream,type PDFObject} from 'pdf-lib';
import {Timestamp,type Firestore} from 'firebase-admin/firestore';
import type {ObjectStore as Bucket} from './object-store.js';
import {HttpsError} from 'firebase-functions/v2/https';
import {run,owner,id,text,integer,bool,expected,fail,hash,event,type Input} from './shared.js';

function album(input:Input){const day=text(input.day,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day)fail('invalid-argument','Invalid album day');return {day,activity:text(input.activity,80,true),caption:text(input.caption,500,true)};}
export const reserveUpload=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'reserveUpload',['purpose','contentType','day','activity','caption','billId'],async c=>{
 const purpose=c.input.purpose,contentType=c.input.contentType;if(!['photo','repayment'].includes(purpose)||!['image/jpeg','image/png','image/webp','application/pdf'].includes(contentType))fail('invalid-argument','Unsupported upload type');
 let extra:Input={};if(purpose==='photo'){if(contentType==='application/pdf'||c.input.billId!==undefined)fail('invalid-argument','Photos must be images');extra=album(c.input);}else{
  if(['day','activity','caption'].some(k=>c.input[k]!==undefined))fail('invalid-argument','Repayment evidence is not a group album item');const billId=id(c.input.billId),bill=await c.tx.get(c.trip.collection('bills').doc(billId));if(bill.get('status')!=='finalised'||!bill.get('shares')?.[uid]||bill.get('payerUid')===uid)fail('failed-precondition','Finalised unpaid share required');extra={billId,payerUid:bill.get('payerUid')};
 }
 const window=Math.floor(c.now/86400000),count=c.member.uploadWindow===window?(c.member.uploadCount??0):0;if(count>=50)fail('resource-exhausted','Daily upload limit reached');
 const uploadPath=`incoming/${c.trip.id}/${uid}/${c.key}`,expiresAt=c.now+600000;c.tx.update(c.trip.collection('members').doc(uid),{uploadWindow:window,uploadCount:count+1});
 c.tx.create(c.trip.collection('uploads').doc(c.key),{uid,purpose,contentType,...extra,uploadPath,status:'pending',maxBytes:purpose==='photo'?8*1024*1024:5*1024*1024,expiresAt:Timestamp.fromMillis(expiresAt),createdAt:Timestamp.fromMillis(c.now)});return {uploadId:c.key,uploadPath,expiresAt};
});

export async function ingestUpload(db:Firestore,bucket:Bucket,uid:string,data:unknown):Promise<Input>{
 if(!uid)fail('unauthenticated','Sign in required');id(uid);
 const input=fieldsForIngest(data,['tripId','uploadId','bytesBase64']),tripId=id(input.tripId),uploadId=id(input.uploadId),encoded=input.bytesBase64;
 if(typeof encoded!=='string'||encoded.length>Math.ceil(8*1024*1024/3)*4||!encoded.length||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded))fail('invalid-argument','Invalid file encoding');
 const bytes=Buffer.from(encoded,'base64');if(bytes.toString('base64')!==encoded)fail('invalid-argument','Invalid file encoding');
 const digest=hash(encoded),trip=db.doc(`trips/${tripId}`),ticket=trip.collection('uploads').doc(uploadId);
 const upload=await db.runTransaction(async tx=>{
  const [t,m,u,deletion]=await tx.getAll(trip,trip.collection('members').doc(uid),ticket,db.doc(`accountDeletions/${uid}`));
  if(deletion.exists||!t.exists||t.get('closed')||m.get('active')!==true||u.get('uid')!==uid)fail('permission-denied','Own active upload reservation required');
  if(u.get('sourceDigest')&&u.get('sourceDigest')!==digest)fail('failed-precondition','Upload retry bytes changed');
  if(u.get('status')==='ready')return u.data()!;
  if(!['pending','processing'].includes(u.get('status'))||u.get('expiresAt')?.toMillis()<=Date.now()||bytes.length>u.get('maxBytes'))fail('failed-precondition','Upload is unavailable or too large');
  tx.update(ticket,{sourceDigest:digest});return u.data()!;
 });
 if(upload.status==='ready')return {uploadId,status:'ready'};
 const file=bucket.file(upload.uploadPath);
 try{await file.save(bytes,{resumable:false,preconditionOpts:{ifGenerationMatch:0},metadata:{contentType:upload.contentType,cacheControl:'private,no-store',metadata:{sourceDigest:digest}}});}
 catch(error){if((error as {code?:number}).code!==412)throw error;const [meta]=await file.getMetadata();if(meta.metadata?.sourceDigest!==digest)fail('failed-precondition','Upload retry does not match');}
 return {uploadId,...await processUpload(db,bucket,upload.uploadPath)};
}
import {fields as fieldsForIngest} from './shared.js';

export async function sanitiseMedia(input:Buffer,contentType:string,purpose:string):Promise<{bytes:Buffer;contentType:string;width?:number;height?:number}>{
 if(contentType==='application/pdf'){
  if(purpose!=='repayment'||input.length>5*1024*1024||!input.subarray(0,5).equals(Buffer.from('%PDF-')))fail('invalid-argument','Invalid PDF');
  try{
   const pdf=await PDFDocument.load(input,{updateMetadata:false,throwOnInvalidObject:true});if(pdf.getPageCount()<1||pdf.getPageCount()>20||pdf.context.enumerateIndirectObjects().length>20000)fail('invalid-argument','PDF exceeds review limits');
   const forbidden=new Set(['JS','JavaScript','OpenAction','AA','Launch','EmbeddedFiles','EmbeddedFile','RichMedia','XFA','SubmitForm','ImportData','GoToR','URI']);let count=0;const seen=new Set<PDFObject>();
   const visit=(obj:PDFObject):void=>{if(seen.has(obj))return;seen.add(obj);if(++count>100000)fail('invalid-argument','PDF is too complex');if(obj instanceof PDFName&&forbidden.has(obj.decodeText()))fail('invalid-argument','Active PDF content is not accepted');if(obj instanceof PDFDict)for(const [k,v]of obj.entries()){visit(k);visit(v);}else if(obj instanceof PDFArray)for(const item of obj.asArray())visit(item);else if(obj instanceof PDFStream)visit(obj.dict);};
   for(const [,obj]of pdf.context.enumerateIndirectObjects())visit(obj);
   // Re-serialize a parsed, passive PDF. This is bounded structural inspection, not an antivirus claim.
   return {bytes:Buffer.from(await pdf.save()),contentType:'application/pdf'};
  }catch{fail('invalid-argument','Use a readable, unencrypted PDF without active attachments or actions');}
 }
 try{
  if(input.length>8*1024*1024)fail('invalid-argument','Image is too large');const image=sharp(input,{limitInputPixels:24000000,failOn:'warning'}),meta=await image.metadata();
  const expectedType:Record<string,string>={jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
  if(!meta.format||expectedType[meta.format]!==contentType||(meta.pages??1)>1)fail('invalid-argument','Invalid or animated image');
  const {data,info}=await image.autoOrient().resize({width:2048,height:2048,fit:'inside',withoutEnlargement:true}).flatten({background:'#ffffff'}).jpeg({quality:85}).toBuffer({resolveWithObject:true});
  return {bytes:data,contentType:'image/jpeg',width:info.width,height:info.height};
 }catch{fail('invalid-argument','Use a valid JPEG, PNG or WebP image');}
}

export async function processUpload(db:Firestore,bucket:Bucket,uploadPath:string):Promise<Input>{
 const parts=/^incoming\/([A-Za-z0-9_-]+)\/([A-Za-z0-9_-]+)\/([A-Za-z0-9_-]+)$/.exec(uploadPath);if(!parts)return {status:'ignored'};
 const [,tripId,uid,uploadId]=parts,trip=db.doc(`trips/${tripId}`),ticket=trip.collection('uploads').doc(uploadId),source=bucket.file(uploadPath);
 const claimed=await db.runTransaction(async tx=>{
  const [t,m,u]=await tx.getAll(trip,trip.collection('members').doc(uid),ticket);
  if(!u.exists||u.get('uploadPath')!==uploadPath)return {state:'invalid'};
  if(['ready','rejected','cancelled'].includes(u.get('status')))return {state:'finished',status:u.get('status')};
  if(!t.exists||t.get('closed')||m.get('active')!==true||u.get('expiresAt').toMillis()<=Date.now()){tx.update(ticket,{status:'rejected',reason:'Upload expired or access changed'});return {state:'invalid'};}
  if(u.get('leaseUntil')?.toMillis()>Date.now())return {state:'busy'};
  tx.update(ticket,{status:'processing',leaseUntil:Timestamp.fromMillis(Date.now()+300000)});return {state:'claimed',data:u.data()};
 });
 if(claimed.state==='busy')return {status:'processing'};
 if(claimed.state!=='claimed'){await source.delete({ignoreNotFound:true});return {status:claimed.status??'rejected'};}
 const upload=claimed.data!;let destination:string|undefined;
 try{
  const [metadata]=await source.getMetadata();if(Number(metadata.size)<=0||Number(metadata.size)>upload.maxBytes||metadata.contentType!==upload.contentType)fail('invalid-argument','File does not match its upload reservation');
  const [bytes]=await source.download();const result=await sanitiseMedia(bytes,upload.contentType,upload.purpose);
  destination=upload.purpose==='photo'?`photos/${tripId}/${uploadId}/image`:`evidence/${tripId}/${upload.billId}/${uploadId}/file`;
  const output=bucket.file(destination),generation=String(metadata.generation),digest=hash(result.bytes.toString('base64'));
  try{await output.save(result.bytes,{resumable:false,preconditionOpts:{ifGenerationMatch:0},metadata:{contentType:result.contentType,cacheControl:'private,no-store',contentDisposition:upload.purpose==='repayment'?`attachment; filename="transfer-proof.${result.contentType==='application/pdf'?'pdf':'jpg'}"`:'inline',metadata:{sourceGeneration:generation,sha256:digest}}});}
  catch(error){if((error as {code?:number}).code!==412)throw error;const [existing]=await output.getMetadata();if(existing.metadata?.sourceGeneration!==generation||existing.metadata?.sha256!==digest)fail('failed-precondition','Upload generation conflict');}
  const accepted=await db.runTransaction(async tx=>{
   const [t,m,u]=await tx.getAll(trip,trip.collection('members').doc(uid),ticket);if(t.get('closed')||m.get('active')!==true||u.get('status')!=='processing'){tx.update(ticket,{status:'rejected',reason:'Access changed'});return false;}
   tx.update(ticket,{status:'ready',path:destination!,processedAt:Timestamp.now(),leaseUntil:FieldDelete(),expiresAt:FieldDelete()});
   if(upload.purpose==='photo'){tx.create(trip.collection('photos').doc(uploadId),{authorUid:uid,day:upload.day,activity:upload.activity,caption:upload.caption,status:'ready',path:destination,version:1,reactionCount:0,width:result.width,height:result.height,createdAt:Timestamp.now()});tx.create(trip.collection('events').doc(uploadId),{kind:'photo',actorUid:uid,createdAt:Timestamp.now(),expiresAt:Timestamp.fromMillis(Date.now()+86400000),deliveryStatus:'pending',nextAttemptAt:Timestamp.now()});}
   return true;
  });
  if(!accepted)await output.delete({ignoreNotFound:true});await source.delete({ignoreNotFound:true});return {status:accepted?'ready':'rejected'};
 }catch(error){
  if(!(error instanceof HttpsError)){await ticket.update({leaseUntil:Timestamp.fromMillis(0)});throw error;}
  await ticket.update({status:'rejected',reason:'File could not be safely processed',leaseUntil:Timestamp.fromMillis(0)});if(destination)await bucket.file(destination).delete({ignoreNotFound:true});await source.delete({ignoreNotFound:true});return {status:'rejected'};
 }
}
// Imported separately so delete sentinels never enter user-controlled input.
import {FieldValue} from 'firebase-admin/firestore';
const FieldDelete=()=>FieldValue.delete();
export const updatePhoto=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'updatePhoto',['photoId','expectedVersion','day','activity','caption'],async c=>{
 const metadata=album(c.input),ref=c.trip.collection('photos').doc(id(c.input.photoId)),photo=await c.tx.get(ref);if(photo.get('authorUid')!==uid)fail('permission-denied','Only the author edits photo metadata');if(photo.get('status')!=='ready')fail('failed-precondition','Photo is not available');const version=expected(photo.get('version'),c.input.expectedVersion)+1;c.tx.update(ref,{...metadata,version});return {photoId:ref.id,version};
});
export const deletePhoto=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'deletePhoto',['photoId'],async c=>{
 const ref=c.trip.collection('photos').doc(id(c.input.photoId)),photo=await c.tx.get(ref);if(!photo.exists)fail('not-found','Photo not found');if(photo.get('authorUid')!==uid)owner(c);c.tx.update(ref,{status:'deleted',caption:'',deletedAt:Timestamp.fromMillis(c.now)});c.tx.set(c.trip.collection('fileDeletions').doc(ref.id),{path:photo.get('path'),createdAt:Timestamp.fromMillis(c.now)});return {photoId:ref.id,status:'deleted'};
});
export const reactPhoto=(db:Firestore,uid:string,data:unknown)=>run(db,uid,data,'reactPhoto',['photoId','liked'],async c=>{
 const ref=c.trip.collection('photos').doc(id(c.input.photoId)),reaction=ref.collection('reactions').doc(uid),[photo,prior]=await c.tx.getAll(ref,reaction);if(photo.get('status')!=='ready')fail('failed-precondition','Photo unavailable');const liked=bool(c.input.liked),count=integer(photo.get('reactionCount'),0,20)+(liked&&!prior.exists?1:!liked&&prior.exists?-1:0);if(liked)c.tx.set(reaction,{uid});else c.tx.delete(reaction);c.tx.update(ref,{reactionCount:count});return {photoId:ref.id,liked,reactionCount:count};
});
