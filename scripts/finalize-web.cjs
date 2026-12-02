const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const dist=path.resolve(__dirname,'../web/dist'),assets=fs.readdirSync(path.join(dist,'assets')).filter(n=>!n.endsWith('.wasm')).map(n=>'/assets/'+n),hash=crypto.createHash('sha256').update(assets.join(',')).digest('hex').slice(0,12),sw=path.join(dist,'sw.js');
if(process.env.VITE_EMULATORS==='true')throw Error('Refusing to package an emulator build for Hosting.');
const firebase=JSON.parse(fs.readFileSync(path.join(dist,'firebase-config.json'),'utf8')),app=JSON.parse(fs.readFileSync(path.join(dist,'app-config.json'),'utf8'));
const expected=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../.firebaserc'),'utf8')).projects?.default;
let origin;try{origin=new URL(app.apiOrigin);}catch{throw Error('An HTTPS API origin is required.');}
if(!expected||firebase.projectId!==expected||expected.startsWith('demo-')||!firebase.appId||!firebase.apiKey||!app.siteKey||origin.protocol!=='https:'||origin.origin!==app.apiOrigin||origin.username||origin.password)throw Error('Production web configuration is missing or mismatched.');
fs.writeFileSync(sw,fs.readFileSync(sw,'utf8').replace('__BUILD_HASH__',hash).replace('/*BUILD_ASSETS*/[]',JSON.stringify(assets)));
console.log(`Prepared offline application shell (${assets.length} public assets).`);
