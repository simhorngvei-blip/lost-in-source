import {generateReviewedDraft} from './cloud-planning';
import {initializeApp} from 'firebase/app';
import {getAuth,connectAuthEmulator} from 'firebase/auth';
import {initializeFirestore,connectFirestoreEmulator} from 'firebase/firestore';
import {initializeAppCheck,ReCaptchaEnterpriseProvider,getToken, type AppCheck} from 'firebase/app-check';
import {getFunctions,httpsCallable} from 'firebase/functions';
import {getAI,getGenerativeModel,GoogleAIBackend} from 'firebase/ai';
export const emulated=import.meta.env.VITE_EMULATORS==='true'&&['localhost','127.0.0.1'].includes(location.hostname);
const config=emulated?{apiKey:'demo-key',authDomain:'demo-tripproof.firebaseapp.com',projectId:'demo-tripproof',appId:'demo-web'}:await fetch('/firebase-config.json').then(r=>{if(!r.ok)throw Error('Website configuration could not load.');return r.json();});
export const settings=emulated?{apiOrigin:'http://127.0.0.1:8787',siteKey:'',model:'gemini-3.5-flash-lite'}:await fetch('/app-config.json').then(r=>r.ok?r.json():{apiOrigin:'https://lost-in-api.onrender.com',siteKey:'',model:'gemini-3.5-flash-lite'});
export const app=initializeApp(config),auth=getAuth(app),db=initializeFirestore(app,{});
export let attestation:AppCheck|undefined;
if(emulated){connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});connectFirestoreEmulator(db,'127.0.0.1',8080);}
else if(settings.siteKey){attestation=initializeAppCheck(app,{provider:new ReCaptchaEnterpriseProvider(settings.siteKey),isTokenAutoRefreshEnabled:true});}
const functions=getFunctions(app,settings.apiOrigin);
const noId=new Set(['ingestUpload','nearbyAttractions','registerDevice','unregisterDevice','requestAccountDeletion']);
export async function call<T=any>(name:string,data:Record<string,unknown>={},operationId=crypto.randomUUID()):Promise<T>{
 if(!auth.currentUser)throw Error('Sign in to continue.');
 if(!emulated&&!attestation)throw Error('Website verification is not configured. Please contact the organiser.');
 const body=noId.has(name)?data:{...data,operationId};
 const request=httpsCallable(functions,name,{timeout:120000});
 // One retry uses exactly the same operation ID and payload, and only for transport failures.
 try{return (await request(body)).data as T;}catch(e:any){if(['functions/unavailable','functions/deadline-exceeded'].includes(e.code)){await new Promise(r=>setTimeout(r,1500));return (await request(body)).data as T;}throw e;}
}
export async function mediaBytes(tripId:string,uploadId:string){
 if(!auth.currentUser)throw Error('Sign in to view this file.');
 const token=await auth.currentUser.getIdToken(),check=attestation?await getToken(attestation):undefined;
 const result=await fetch(`${settings.apiOrigin}/media/${encodeURIComponent(tripId)}/${encodeURIComponent(uploadId)}`,{headers:{Authorization:`Bearer ${token}`,...(check?{'X-Firebase-AppCheck':check.token}:{})},cache:'no-store'});
 if(!result.ok)throw Error('This file is unavailable or your access changed.');return result.blob();
}
export async function upload(tripId:string,file:File,fields:Record<string,unknown>){
 if(!['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type))throw Error('Choose a JPEG, PNG, WebP or PDF file.');
 if(file.size>(fields.purpose==='photo'?8:5)*1024*1024)throw Error('File exceeds the upload limit.');
 const reservation=await call('reserveUpload',{tripId,...fields,contentType:file.type});
 const bytesBase64=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=()=>reject(Error('Could not read this file.'));r.readAsDataURL(file);});
 const result=await call('ingestUpload',{tripId,uploadId:reservation.uploadId,bytesBase64});if(result.status!=='ready')throw Error('Upload is processing. Refresh the album shortly.');return reservation.uploadId as string;
}
const ai=getAI(app,{backend:new GoogleAIBackend()});
export async function cloudPlan(reviewedText:string){return generateReviewedDraft(reviewedText,async(name,prompt)=>{const model=getGenerativeModel(ai,{model:name,generationConfig:{responseMimeType:'application/json',maxOutputTokens:4096}});return (await model.generateContent(prompt,{timeout:45000})).response.text();},settings.model);}
