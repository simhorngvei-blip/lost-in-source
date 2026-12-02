import {initializeApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {getStorage} from 'firebase-admin/storage';
import {getAuth} from 'firebase-admin/auth';
import {getMessaging} from 'firebase-admin/messaging';
import {onCall,HttpsError,type CallableRequest,type CallableOptions} from 'firebase-functions/v2/https';
import {onObjectFinalized} from 'firebase-functions/v2/storage';
import {onDocumentCreated} from 'firebase-functions/v2/firestore';
import {onSchedule} from 'firebase-functions/v2/scheduler';
import {defineSecret} from 'firebase-functions/params';
import * as trips from './trips.js';
import * as backend from './backend.js';
import * as media from './media.js';
import * as reads from './reads.js';
import * as operations from './operations.js';
import * as accounts from './accounts.js';
import {PlacesClient} from './places.js';
import {fail,fields,bool} from './shared.js';
initializeApp();
const emulator=process.env.FUNCTIONS_EMULATOR==='true';
const options:CallableOptions={region:'asia-southeast1',enforceAppCheck:!emulator,maxInstances:5,timeoutSeconds:120,memory:'512MiB'};
const placesKey=defineSecret('PLACES_API_KEY');
type Service=(db:ReturnType<typeof getFirestore>,uid:string,data:unknown)=>Promise<unknown>;
function make(service:Service,extra:CallableOptions={}){return onCall({...options,...extra},async(request:CallableRequest)=>{
 if(!request.auth)throw new HttpsError('unauthenticated','Sign in required');
 try{return await service(getFirestore(),request.auth.uid,request.data);}catch(error){if(error instanceof HttpsError)throw error;throw new HttpsError('internal','Request could not complete. Retry with the same operation ID.');}
});}
export const createTrip=make(trips.createTrip);
export const updateTripDetails=make(trips.updateTripDetails);
export const setMemberName=make(trips.setMemberName);
export const createInvitation=make(trips.createInvitation);
export const redeemInvitation=make(trips.redeemInvitation);
export const publishPlan=make(trips.publishPlan);
export const sendMessage=make(backend.sendMessage);
export const retractMessage=make(backend.retractMessage);
export const preparePlanningContext=make(backend.preparePlanningContext);
export const savePlanDraft=make(backend.savePlanDraft);
export const publishDraft=make(backend.publishDraft);
export const removeMember=make(backend.removeMember);
export const leaveTrip=make(backend.leaveTrip);
export const transferOwnership=make(backend.transferOwnership);
export const closeTrip=make(backend.closeTrip);
export const setReadiness=make(backend.setReadiness);
export const createBill=make(backend.createBill);
export const updateBill=make(backend.updateBill);
export const claimBillItems=make(backend.claimBillItems);
export const finaliseBill=make(backend.finaliseBill);
export const submitRepayment=make(backend.submitRepayment);
export const confirmRepayment=make(backend.confirmRepayment);
export const reserveUpload=make(media.reserveUpload);
export const ingestUpload=make((db,uid,data)=>media.ingestUpload(db,getStorage().bucket(),uid,data),{concurrency:1,maxInstances:3});
export const updatePhoto=make(media.updatePhoto);
export const deletePhoto=make(media.deletePhoto);
export const reactPhoto=make(media.reactPhoto);
export const getTripSnapshot=make(reads.getTripSnapshot);
export const getGroupLocations=make(reads.getGroupLocations);
export const listPhotos=make(reads.listPhotos);
export const startLocationSharing=make(backend.startLocationSharing);
export const updateLocation=make(backend.updateLocation);
export const stopLocationSharing=make(backend.stopLocationSharing);
export const registerDevice=make(operations.registerDevice);
export const unregisterDevice=make(operations.unregisterDevice);
export const publishAttractionEvent=make((db,uid,data)=>{const input=fields(data,['tripId','operationId','placeId','consent']);if(!bool(input.consent))fail('failed-precondition','Review location use for Google Places first');const {consent,...payload}=input;return backend.publishAttractionEvent(db,uid,payload,p=>new PlacesClient(placesKey.value()).details(p));},{secrets:[placesKey]});
export const nearbyAttractions=make(async(db,uid,data)=>{const input=fields(data,['tripId','consent']);if(!bool(input.consent))fail('failed-precondition','Review location use for Google Places first');return new PlacesClient(placesKey.value()).nearby(await backend.nearbyOrigin(db,uid,{tripId:input.tripId}));},{secrets:[placesKey]});
export const requestAccountDeletion=onCall(options,async request=>{
 if(!request.auth)fail('unauthenticated','Sign in required');return accounts.requestAccountDeletion(getFirestore(),request.auth.uid,request.data,Number(request.auth.token.auth_time));
});
const push:operations.PushTransport=async messages=>{
 // There is no FCM emulator: keep local deliveries pending instead of sending real notifications or inventing success.
 if(emulator)return messages.map(()=>({success:false}));
 const result=await getMessaging().sendEach(messages);return result.responses.map(r=>({success:r.success,invalidToken:r.error?.code==='messaging/registration-token-not-registered'||r.error?.code==='messaging/invalid-registration-token'}));
};
export const processSharedUpload=onObjectFinalized({region:'asia-southeast1',concurrency:1,maxInstances:3,memory:'512MiB',timeoutSeconds:120,retry:true},async event=>{if(event.data.name)await media.processUpload(getFirestore(),getStorage().bucket(event.data.bucket),event.data.name);});
export const notifyTrip=onDocumentCreated({document:'trips/{tripId}/events/{eventId}',region:'asia-southeast1',maxInstances:3,retry:true},async e=>{await operations.dispatchEvent(getFirestore(),e.params.tripId,e.params.eventId,push);});
export const deleteRequestedAccount=onDocumentCreated({document:'accountDeletions/{uid}',region:'asia-southeast1',maxInstances:2,retry:true},async e=>{await accounts.finishAccountDeletion(getFirestore(),getStorage().bucket(),e.params.uid,uid=>getAuth().deleteUser(uid));});
export const maintainTrips=onSchedule({schedule:'every 5 minutes',region:'asia-southeast1',maxInstances:1,timeoutSeconds:540},async()=>{
 const db=getFirestore();await operations.cleanup(db,getStorage().bucket());await operations.retryNotifications(db,push);const queued=await db.collection('accountDeletions').where('status','==','queued').limit(10).get();for(const job of queued.docs)await accounts.finishAccountDeletion(db,getStorage().bucket(),job.id,uid=>getAuth().deleteUser(uid));
});
