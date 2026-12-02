import {initializeApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {getStorage} from 'firebase-admin/storage';
import {createPortableApi} from '../functions/src/portable-api.js';
if(process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:9099'||process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080')throw Error('Start the demo emulators first.');
const app=initializeApp({projectId:'demo-tripproof',storageBucket:'demo-tripproof.appspot.com'});
createPortableApi({projectId:'demo-tripproof',db:getFirestore(app),bucket:getStorage(app).bucket(),emulator:true}).listen(8787,'127.0.0.1',()=>console.log('Demo portable API ready on 8787'));
