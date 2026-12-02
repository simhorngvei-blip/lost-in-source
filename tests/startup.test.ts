import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {generateKeyPairSync} from 'node:crypto';
import {mkdtempSync,writeFileSync,unlinkSync,rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const marker='synthetic-sensitive-value-must-not-be-logged';
function withSecretFile(contents:string,run:(path:string)=>void){
 const dir=mkdtempSync(join(tmpdir(),'lost-in-startup-')),path=join(dir,marker+'.json');
 try{writeFileSync(path,contents,{mode:0o600});run(path);}finally{unlinkSync(path);rmdirSync(dir);}
}
function syntheticCredentials(){
 const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048,privateKeyEncoding:{type:'pkcs8',format:'pem'},publicKeyEncoding:{type:'spki',format:'pem'}});
 return JSON.stringify({project_id:'startup-test-project',client_email:'synthetic@startup-test-project.iam.gserviceaccount.com',private_key:privateKey});
}
function failure(extra:Record<string,string>,stage:string){
 const env:NodeJS.ProcessEnv={PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,
  FIREBASE_PROJECT_ID:'startup-test-project',...extra};
 const result=spawnSync(process.execPath,['--import','tsx','functions/src/portable-main.ts'],{env,encoding:'utf8',timeout:15000});
 assert.equal(result.error,undefined);assert.equal(result.status,1);
 assert.match(result.stderr,new RegExp(`"stage":"${stage}"`));
 assert.ok(!result.stderr.includes(marker));assert.ok(!result.stderr.includes('BEGIN PRIVATE KEY'));
}
test('startup identifies missing server configuration without printing values',()=>{
 failure({SUPABASE_SERVER_KEY:marker},'config:FIREBASE_ADMIN_CREDENTIALS');
});
test('malformed credential JSON is diagnosed without echoing parser input',()=>{
 failure({FIREBASE_ADMIN_CREDENTIALS:marker},'firebase_credentials_json');
});
test('wrong-project credentials fail before network access without exposing JSON',()=>{
 failure({FIREBASE_ADMIN_CREDENTIALS:JSON.stringify({project_id:'wrong-project',private_key:marker})},'firebase_credentials_project');
});
test('storage configuration errors remain distinguishable from credential parsing',()=>{
 const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048,privateKeyEncoding:{type:'pkcs8',format:'pem'},publicKeyEncoding:{type:'spki',format:'pem'}});
 failure({FIREBASE_ADMIN_CREDENTIALS:JSON.stringify({project_id:'startup-test-project',client_email:'synthetic@startup-test-project.iam.gserviceaccount.com',private_key:privateKey}),SUPABASE_URL:'https://synthetic.supabase.co',SUPABASE_SERVER_KEY:marker,SUPABASE_BUCKET:'private'},'supabase_configuration');
});
test('explicit secret file supplies Firebase credentials before later storage validation',()=>{
 withSecretFile(syntheticCredentials(),path=>failure({FIREBASE_ADMIN_CREDENTIALS_FILE:path,FIREBASE_ADMIN_CREDENTIALS:marker},'config:SUPABASE_URL'));
});
test('malformed secret file fails without logging its contents or path',()=>{
 withSecretFile(marker,path=>failure({FIREBASE_ADMIN_CREDENTIALS_FILE:path},'firebase_credentials_json'));
});
test('missing explicit secret file fails closed without falling back to inline credentials',()=>{
 withSecretFile('{}',path=>failure({FIREBASE_ADMIN_CREDENTIALS_FILE:path+'.missing',FIREBASE_ADMIN_CREDENTIALS:syntheticCredentials()},'firebase_credentials_file'));
});
