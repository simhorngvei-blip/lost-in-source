import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {initializeApp,deleteApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {getStorage} from 'firebase-admin/storage';
import {createTrip} from '../functions/src/trips.js';
const app=initializeApp({projectId:'demo-tripproof',storageBucket:'demo-tripproof.appspot.com'},'media-tests'),db=getFirestore(app),bucket=getStorage(app).bucket();
let api:Record<string,(...args:any[])=>Promise<any>>,n=0;const operationId=()=>`media_request_${++n}`;
before(async()=>{assert.ok(process.env.FIRESTORE_EMULATOR_HOST&&process.env.STORAGE_EMULATOR_HOST);api=await import('../functions/src/media.js').catch(()=>({}));});after(()=>deleteApp(app));
function operation(name:string){assert.equal(typeof api[name],'function',`${name} media operation is missing`);return api[name];}
async function fixture(){const {tripId}=await createTrip(db,'host',{title:'Media test',timezone:'Asia/Kuala_Lumpur'});await db.doc(`trips/${tripId}/members/friend`).set({active:true,role:'member'});return tripId;}
test('authenticated ingest owns the reservation and retries cannot replace its bytes',async()=>{
 const ingest=operation('ingestUpload'),tripId=await fixture();const sharp=(await import('sharp')).default;const bytes=await sharp({create:{width:4,height:4,channels:3,background:'#123456'}}).jpeg().toBuffer();const ticket=await operation('reserveUpload')(db,'friend',{tripId,operationId:operationId(),purpose:'photo',contentType:'image/jpeg',day:'2026-12-01',activity:'',caption:''});const request={tripId,uploadId:ticket.uploadId,bytesBase64:bytes.toString('base64')};await assert.rejects(ingest(db,bucket,'host',request));assert.equal((await ingest(db,bucket,'friend',request)).status,'ready');assert.equal((await ingest(db,bucket,'friend',request)).status,'ready');await assert.rejects(ingest(db,bucket,'friend',{...request,bytesBase64:Buffer.from('different').toString('base64')}));
});
test('photo pipeline strips metadata, publishes only processed pixels, and is retry-safe',async()=>{
 const reserve=operation('reserveUpload'),process=operation('processUpload');const tripId=await fixture();const ticket=await reserve(db,'friend',{tripId,operationId:operationId(),purpose:'photo',contentType:'image/jpeg',day:'2026-12-01',activity:'walk',caption:'Demo'});
 const sharp=(await import('sharp')).default;const source=await sharp({create:{width:8,height:8,channels:3,background:'#ef8133'}}).withExif({IFD0:{Artist:'PRIVATE-GPS-MARKER'}}).jpeg().toBuffer();await bucket.file(ticket.uploadPath).save(source,{metadata:{contentType:'image/jpeg'}});
 await process(db,bucket,ticket.uploadPath);await process(db,bucket,ticket.uploadPath);const photo=await db.doc(`trips/${tripId}/photos/${ticket.uploadId}`).get();assert.equal(photo.get('status'),'ready');const [output]=await bucket.file(photo.get('path')).download();const info=await sharp(output).metadata();assert.equal(info.exif,undefined);assert.equal(info.xmp,undefined);assert.equal(output.includes(Buffer.from('PRIVATE-GPS-MARKER')),false);assert.equal((await bucket.file(ticket.uploadPath).exists())[0],false);assert.equal((await db.collection(`trips/${tripId}/photos`).get()).size,1);
});
test('forged image bytes never become a shared photo',async()=>{
 const tripId=await fixture(),ticket=await operation('reserveUpload')(db,'friend',{tripId,operationId:operationId(),purpose:'photo',contentType:'image/jpeg',day:'2026-12-01',activity:'',caption:''});await bucket.file(ticket.uploadPath).save(Buffer.from('%PDF-not-an-image'),{metadata:{contentType:'image/jpeg'}});await operation('processUpload')(db,bucket,ticket.uploadPath);assert.equal((await db.doc(`trips/${tripId}/uploads/${ticket.uploadId}`).get()).get('status'),'rejected');assert.equal((await db.doc(`trips/${tripId}/photos/${ticket.uploadId}`).get()).exists,false);
});
test('album edits and deletion are author/organiser scoped, reactions cannot double-count',async()=>{
 const tripId=await fixture(),photoId='ready_photo';await db.doc(`trips/${tripId}/photos/${photoId}`).set({authorUid:'friend',status:'ready',version:1,reactionCount:0,path:`photos/${tripId}/${photoId}/image`});
 await assert.rejects(operation('updatePhoto')(db,'stranger',{tripId,operationId:operationId(),photoId,expectedVersion:1,day:'2026-12-01',activity:'walk',caption:''}));
 await operation('updatePhoto')(db,'friend',{tripId,operationId:operationId(),photoId,expectedVersion:1,day:'2026-12-01',activity:'walk',caption:'A walk'});
 await operation('reactPhoto')(db,'host',{tripId,operationId:operationId(),photoId,liked:true});await operation('reactPhoto')(db,'host',{tripId,operationId:operationId(),photoId,liked:true});assert.equal((await db.doc(`trips/${tripId}/photos/${photoId}`).get()).get('reactionCount'),1);
 await operation('deletePhoto')(db,'friend',{tripId,operationId:operationId(),photoId});assert.equal((await db.doc(`trips/${tripId}/photos/${photoId}`).get()).get('status'),'deleted');await assert.rejects(operation('reactPhoto')(db,'host',{tripId,operationId:operationId(),photoId,liked:true}));
});
test('repayment PDFs stay recipient-scoped and active PDFs are rejected',async()=>{
 const reserve=operation('reserveUpload'),process=operation('processUpload'),tripId=await fixture();const {PDFDocument,PDFName}=await import('pdf-lib');await db.doc(`trips/${tripId}/bills/bill`).set({payerUid:'host',status:'finalised',shares:{friend:100}});
 const pdf=await PDFDocument.create();pdf.addPage([100,100]);const ticket=await reserve(db,'friend',{tripId,operationId:operationId(),purpose:'repayment',billId:'bill',contentType:'application/pdf'});await bucket.file(ticket.uploadPath).save(Buffer.from(await pdf.save()),{metadata:{contentType:'application/pdf'}});await process(db,bucket,ticket.uploadPath);const ready=await db.doc(`trips/${tripId}/uploads/${ticket.uploadId}`).get();assert.equal(ready.get('status'),'ready');assert.equal(ready.get('payerUid'),'host');assert.match(ready.get('path'),/^evidence\//);
 const unsafe=await PDFDocument.create();unsafe.addPage([100,100]);unsafe.catalog.set(PDFName.of('OpenAction'),unsafe.context.obj({S:'JavaScript',JS:'app.alert(1)'}));const bad=await reserve(db,'friend',{tripId,operationId:operationId(),purpose:'repayment',billId:'bill',contentType:'application/pdf'});await bucket.file(bad.uploadPath).save(Buffer.from(await unsafe.save()),{metadata:{contentType:'application/pdf'}});await process(db,bucket,bad.uploadPath);assert.equal((await db.doc(`trips/${tripId}/uploads/${bad.uploadId}`).get()).get('status'),'rejected');
});
