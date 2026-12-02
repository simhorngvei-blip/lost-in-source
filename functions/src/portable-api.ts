import express from 'express';
import {getAuth} from 'firebase-admin/auth';
import {getApp} from 'firebase-admin/app';
import {getAppCheck} from 'firebase-admin/app-check';
import type {Firestore} from 'firebase-admin/firestore';
import {onCall,HttpsError,type Request as FirebaseRequest} from 'firebase-functions/v2/https';
import type {ObjectStore} from './object-store.js';
import * as trips from './trips.js';
import * as backend from './backend.js';
import * as media from './media.js';
import * as reads from './reads.js';
import * as operations from './operations.js';
import * as accounts from './accounts.js';
import {PlacesClient} from './places.js';
import {fields,bool,id,fail} from './shared.js';

export interface PortableApiOptions {
 projectId:string;db:Firestore;bucket:ObjectStore;emulator?:boolean;
 placesKey?:string;afterMutation?:()=>Promise<void>;
}
export function createPortableApi(options:PortableApiOptions){
 const {db,bucket,projectId}=options,emulator=options.emulator===true;
 if(getApp().options.projectId!==projectId)throw new Error('Firebase project mismatch');
 if(emulator&&(!projectId.startsWith('demo-')||!process.env.FIRESTORE_EMULATOR_HOST||!process.env.FIREBASE_AUTH_EMULATOR_HOST))throw new Error('Attestation bypass is restricted to local demo emulators');
 const app=express();app.disable('x-powered-by');
 // Media uses an Authorization header, so browsers need an explicit preflight.
 const webOrigins=new Set(['https://fir-hybrid-ai-bcbdd.web.app','https://fir-hybrid-ai-bcbdd.firebaseapp.com','http://localhost:5173','http://127.0.0.1:5173']);
 app.use('/media',(req,res,next)=>{const origin=req.headers.origin;if(origin&&webOrigins.has(origin)){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');res.setHeader('Access-Control-Allow-Headers','Authorization, X-Firebase-AppCheck');res.setHeader('Access-Control-Allow-Methods','GET, OPTIONS');}if(req.method==='OPTIONS'){res.sendStatus(origin&&webOrigins.has(origin)?204:403);return;}next();});
 const basic={...trips,...backend,...reads,...operations,...media};
 const names=['createTrip','createInvitation','redeemInvitation','publishPlan','sendMessage','retractMessage','preparePlanningContext','savePlanDraft','publishDraft','removeMember','leaveTrip','transferOwnership','closeTrip','setReadiness','createBill','updateBill','claimBillItems','finaliseBill','submitRepayment','confirmRepayment','reserveUpload','updatePhoto','deletePhoto','reactPhoto','getTripSnapshot','getGroupLocations','listPhotos','startLocationSharing','updateLocation','stopLocationSharing','registerDevice','unregisterDevice'] as const;
 const handlers:Record<string,(uid:string,data:unknown,authTime:number)=>Promise<unknown>>={};
 handlers.updateTripDetails=(uid,data)=>trips.updateTripDetails(db,uid,data);
 handlers.setMemberName=(uid,data)=>trips.setMemberName(db,uid,data);
 for(const name of names)handlers[name]=(uid,data)=>(basic[name]as any)(db,uid,data);
 handlers.ingestUpload=(uid,data)=>media.ingestUpload(db,bucket,uid,data);
 handlers.requestAccountDeletion=(uid,data,authTime)=>accounts.requestAccountDeletion(db,uid,data,authTime);
 handlers.nearbyAttractions=async(uid,data)=>{
  const input=fields(data,['tripId','consent']);if(!bool(input.consent))fail('failed-precondition','Review location use first');if(!options.placesKey)fail('unavailable','Attraction discovery is not configured for this deployment');
  return new PlacesClient(options.placesKey).nearby(await backend.nearbyOrigin(db,uid,{tripId:input.tripId}));
 };
 handlers.publishAttractionEvent=(uid,data)=>{
  const input=fields(data,['tripId','operationId','placeId','consent']);if(!bool(input.consent))fail('failed-precondition','Review location use first');if(!options.placesKey)fail('unavailable','Attraction discovery is not configured for this deployment');const {consent,...payload}=input;
  return backend.publishAttractionEvent(db,uid,payload,p=>new PlacesClient(options.placesKey!).details(p));
 };
 // Bound concurrent bodies before parsing uploads; never queue unlimited image
 // decoders into a small Free instance. All stored bytes remain remote.
 let active=0,uploading=false;
 app.use((req,res,next)=>{if(active>=8){res.status(429).json({error:{status:'RESOURCE_EXHAUSTED',message:'Retry later with the same operation ID'}});return;}active++;let finished=false;const done=()=>{if(!finished){finished=true;active--;}};res.once('finish',done);res.once('close',done);next();});
 app.get('/healthz',(_req,res)=>res.json({status:'ok'}));
 const readNames=new Set(['getTripSnapshot','getGroupLocations','listPhotos','nearbyAttractions']);
 for(const [name,service]of Object.entries(handlers)){
  app.options('/'+name,(req,res)=>{const origin=req.headers.origin;if(!origin||!webOrigins.has(origin)){res.sendStatus(403);return;}res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization, X-Firebase-AppCheck');res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');res.sendStatus(204);});
  const callable=onCall({enforceAppCheck:!emulator},async request=>{
   if(!request.auth)fail('unauthenticated','Sign in required');
   try{const result=await service(request.auth.uid,request.data,Number(request.auth.token.auth_time));if(options.afterMutation&&!readNames.has(name))setImmediate(()=>{void options.afterMutation!().catch(()=>console.warn('maintenance_failed'));});return result;}
   catch(error){if(error instanceof HttpsError)throw error;throw new HttpsError('internal','Request could not complete. Retry with the same operation ID.');}
  });
  app.post('/'+name,(req:express.Request,res:express.Response,next:express.NextFunction)=>{
   if(!/^Bearer \S+$/i.test(req.headers.authorization??'')){res.status(401).json({error:{status:'UNAUTHENTICATED',message:'Sign in required'}});return;}
   if(name==='ingestUpload'){if(uploading){res.status(429).json({error:{status:'RESOURCE_EXHAUSTED',message:'Another upload is processing. Retry shortly.'}});return;}uploading=true;let released=false;const release=()=>{if(!released){released=true;uploading=false;}};res.once('finish',release);res.once('close',release);}next();
  },express.json({limit:name==='ingestUpload'?'12mb':'128kb',verify:(req,_res,bytes)=>{(req as FirebaseRequest).rawBody=bytes;}}),(req,res)=>{void callable(req as FirebaseRequest,res);});
 }
 app.get('/media/:tripId/:uploadId',async(req,res)=>{
  try{
   const bearer=/^Bearer (\S+)$/i.exec(req.headers.authorization??'');if(!bearer)fail('unauthenticated','Sign in required');
   let uid:string;try{uid=(await getAuth().verifyIdToken(bearer[1],!emulator)).uid;if(!emulator)await getAppCheck().verifyToken(String(req.headers['x-firebase-appcheck']??''));}catch{fail('unauthenticated','Valid authentication and attestation required');}
   const tripId=id(req.params.tripId),uploadId=id(req.params.uploadId);
   const authorised=()=>db.runTransaction(async tx=>{
    const trip=db.doc(`trips/${tripId}`),ticket=trip.collection('uploads').doc(uploadId),[t,m,u,deletion]=await tx.getAll(trip,trip.collection('members').doc(uid),ticket,db.doc(`accountDeletions/${uid}`));
    if(!t.exists||t.get('closed')||m.get('active')!==true||deletion.exists)fail('permission-denied','Active trip membership required');
    if(u.get('status')!=='ready')fail('not-found','Processed file unavailable');let path:string;
    if(u.get('purpose')==='photo'){
     const photo=await tx.get(trip.collection('photos').doc(uploadId));path=`photos/${tripId}/${uploadId}/image`;if(photo.get('status')!=='ready'||photo.get('path')!==path||photo.get('authorUid')!==u.get('uid'))fail('not-found','Photo unavailable');
    }else if(u.get('purpose')==='repayment'){
     const billId=id(u.get('billId')),bill=await tx.get(trip.collection('bills').doc(billId));if(!bill.exists||bill.get('payerUid')!==u.get('payerUid')||![u.get('uid'),u.get('payerUid')].includes(uid))fail('permission-denied','Only sender and payer can read evidence');path=`evidence/${tripId}/${billId}/${uploadId}/file`;
    }else fail('not-found','Processed file unavailable');
    if(u.get('path')!==path)fail('not-found','Processed file unavailable');return {path,purpose:u.get('purpose'),pdf:u.get('contentType')==='application/pdf'};
   });
   const allowed=await authorised(),[bytes]=await bucket.file(allowed.path).download();const rechecked=await authorised();if(rechecked.path!==allowed.path||bytes.length>8*1024*1024)fail('not-found','Processed file unavailable');
   res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');res.type(allowed.pdf?'application/pdf':'image/jpeg');res.setHeader('Content-Disposition',allowed.purpose==='repayment'?`attachment; filename="transfer-proof.${allowed.pdf?'pdf':'jpg'}"`:'inline');res.send(bytes);
  }catch(error){const code=error instanceof HttpsError?error.code:'internal';res.setHeader('Cache-Control','no-store');res.status(({unauthenticated:401,'permission-denied':403,'not-found':404,'invalid-argument':400}as Record<string,number>)[code]??503).json({error:{status:code.toUpperCase().replaceAll('-','_'),message:'File unavailable'}});}
 });
 app.use((_req,res)=>{res.status(404).json({error:{status:'NOT_FOUND',message:'Endpoint not found'}});});
 app.use((error:any,_req:express.Request,res:express.Response,_next:express.NextFunction)=>{res.status(error.type==='entity.too.large'?413:400).json({error:{status:'INVALID_ARGUMENT',message:'Invalid request body'}});});
 return app;
}
