// Uses the existing Firebase CLI sign-in. Never prints authentication tokens.
const {Client}=require('firebase-tools/lib/apiv2');
const auth=require('firebase-tools/lib/auth');
const {requireAuth}=require('firebase-tools/lib/requireAuth');
const fs=require('node:fs');
const project='fir-hybrid-ai-bcbdd',appId='1:807828923436:web:8aa69473d10979a2a8dd89';
async function main(){
 const options={project,projectDir:process.cwd(),...auth.getProjectDefaultAccount(process.cwd())};await requireAuth(options);
 const call=async(origin,method,path,json)=>{const r=await new Client({urlPrefix:origin}).request({method,path,body:json,skipLog:{body:true,resBody:true}});return r.body;};
 const config=await call('https://firebase.googleapis.com','GET',`/v1beta1/projects/${project}/webApps/${appId}/config`);
 fs.writeFileSync('web/public/firebase-config.json',JSON.stringify(config));
 const authConfig=await call('https://identitytoolkit.googleapis.com','GET',`/admin/v2/projects/${project}/config`);
 console.log(JSON.stringify({webApp:appId,emailPasswordEnabled:authConfig.signIn?.email?.enabled,authorizedDomains:authConfig.authorizedDomains}));
 let key;
 try{
  if(process.argv.includes('--configure')){
   const service=await call('https://serviceusage.googleapis.com','GET',`/v1/projects/807828923436/services/recaptchaenterprise.googleapis.com`);
   if(service.state!=='ENABLED'){await call('https://serviceusage.googleapis.com','POST',`/v1/projects/807828923436/services/recaptchaenterprise.googleapis.com:enable`,{});console.log('Enabled reCAPTCHA API; billing remains disabled.');await new Promise(r=>setTimeout(r,4000));}
  }
  const keys=await call('https://recaptchaenterprise.googleapis.com','GET',`/v1/projects/${project}/keys`);
  key=keys.keys?.find(k=>k.displayName==='Lost In Web App Check');
  if(!key&&process.argv.includes('--configure'))key=await call('https://recaptchaenterprise.googleapis.com','POST',`/v1/projects/${project}/keys`,{displayName:'Lost In Web App Check',webSettings:{allowedDomains:[`${project}.web.app`,`${project}.firebaseapp.com`,'localhost','127.0.0.1'],integrationType:'SCORE',allowAllDomains:false}});
  if(key){const siteKey=key.name.split('/').pop();if(process.argv.includes('--configure'))await call('https://firebaseappcheck.googleapis.com','PATCH',`/v1/projects/807828923436/apps/${appId}/recaptchaEnterpriseConfig?updateMask=siteKey,tokenTtl`,{name:`projects/807828923436/apps/${appId}/recaptchaEnterpriseConfig`,siteKey,tokenTtl:'3600s'});fs.writeFileSync('web/public/app-config.json',JSON.stringify({apiOrigin:'https://lost-in-api.onrender.com',siteKey,model:'gemini-3.5-flash-lite'}));console.log('Web App Check configured with score-based provider.');}
  else console.log('No existing Lost In Web App Check key.');
 }catch(e){console.log(JSON.stringify({stage:'web-app-check',status:e.status??e.context?.response?.statusCode??null,message:String(e.message).slice(0,400)}));}
 if(process.argv.includes('--configure')&&!authConfig.signIn?.email?.enabled){await call('https://identitytoolkit.googleapis.com','PATCH',`/admin/v2/projects/${project}/config?updateMask=signIn.email.enabled,signIn.email.passwordRequired`,{signIn:{email:{enabled:true,passwordRequired:true}}});console.log('Email/password Auth enabled.');}
}
main().catch(e=>{console.error(JSON.stringify({stage:'web-project-setup',message:String(e.message).slice(0,400)}));process.exitCode=1;});
