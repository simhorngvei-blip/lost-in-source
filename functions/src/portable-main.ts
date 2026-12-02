import {initializeApp,cert} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {getAuth} from 'firebase-admin/auth';
import {getMessaging} from 'firebase-admin/messaging';
import {readFileSync} from 'node:fs';
import {createPortableApi} from './portable-api.js';
import {SupabaseObjectStore} from './supabase-store.js';
import {cleanup,retryNotifications,type PushTransport} from './operations.js';
import {finishAccountDeletion} from './accounts.js';

// Only code-defined stage names reach logs; SDK errors and configuration values
// can contain credentials, so never log the caught exception or its message.
let startupStage='environment';
async function main(){
 const env=process.env,required=(key:string)=>{startupStage=`config:${key}`;const value=env[key];if(!value)throw new Error('Missing configuration');return value;};
 if(['FUNCTIONS_EMULATOR','FIRESTORE_EMULATOR_HOST','FIREBASE_AUTH_EMULATOR_HOST','STORAGE_EMULATOR_HOST'].some(k=>env[k]))throw new Error('Emulator settings are forbidden on the online host');
 const projectId=required('FIREBASE_PROJECT_ID');startupStage='firebase_project';if(projectId.startsWith('demo-'))throw new Error('A real project is required');
 let rawCredentials:string;
 if(env.FIREBASE_ADMIN_CREDENTIALS_FILE){
  startupStage='firebase_credentials_file';rawCredentials=readFileSync(env.FIREBASE_ADMIN_CREDENTIALS_FILE,'utf8');
 }else rawCredentials=required('FIREBASE_ADMIN_CREDENTIALS');
 startupStage='firebase_credentials_json';const credentials=JSON.parse(rawCredentials);
 startupStage='firebase_credentials_project';if(credentials.project_id!==projectId)throw new Error('Firebase credential project mismatch');
 startupStage='firebase_credentials';initializeApp({projectId,credential:cert(credentials)});const db=getFirestore();
 const storageUrl=required('SUPABASE_URL'),storageKey=required('SUPABASE_SERVER_KEY'),storageBucket=required('SUPABASE_BUCKET');
 startupStage='supabase_configuration';const bucket=new SupabaseObjectStore(storageUrl,storageKey,storageBucket);
 startupStage='supabase_private_bucket';await bucket.verifyPrivateBucket();
 const push:PushTransport=async messages=>{const result=await getMessaging().sendEach(messages);return result.responses.map(r=>({success:r.success,invalidToken:['messaging/registration-token-not-registered','messaging/invalid-registration-token'].includes(r.error?.code??'')}));};
 let running=false,lastRun=0,lastCleanup=0;
 const maintain=async()=>{
  const now=Date.now();if(running||now-lastRun<30000)return;running=true;lastRun=now;
  try{if(now-lastCleanup>=300000){await cleanup(db,bucket);lastCleanup=now;}await retryNotifications(db,push);const queued=await db.collection('accountDeletions').where('status','==','queued').limit(10).get();for(const job of queued.docs)await finishAccountDeletion(db,bucket,job.id,uid=>getAuth().deleteUser(uid));}finally{running=false;}
 };
 startupStage='http_start';const port=Number(env.PORT??10000);if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid PORT');
 const api=createPortableApi({projectId,db,bucket,placesKey:env.PLACES_API_KEY,afterMutation:maintain});const server=api.listen(port,'0.0.0.0',()=>console.log('Lost In API listening'));
 const timer=setInterval(()=>{void maintain().catch(()=>console.warn('maintenance_failed'));},30000);timer.unref();
 const stop=()=>{clearInterval(timer);server.close(()=>process.exit(0));setTimeout(()=>process.exit(1),10000).unref();};process.once('SIGTERM',stop);process.once('SIGINT',stop);
}
void main().catch(()=>{console.error(JSON.stringify({event:'backend_startup_failed',stage:startupStage}));process.exitCode=1;});
