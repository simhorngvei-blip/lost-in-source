import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,copyFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';

function fixture(origin='https://api.example.test'){
 const root=mkdtempSync(join(tmpdir(),'lost-in-package-'));mkdirSync(join(root,'scripts'));mkdirSync(join(root,'web/dist/assets'),{recursive:true});
 copyFileSync('scripts/finalize-web.cjs',join(root,'scripts/finalize-web.cjs'));
 writeFileSync(join(root,'.firebaserc'),JSON.stringify({projects:{default:'lost-in-package-test'}}));
 writeFileSync(join(root,'web/dist/firebase-config.json'),JSON.stringify({projectId:'lost-in-package-test',appId:'synthetic-app',apiKey:'public-test-config'}));
 writeFileSync(join(root,'web/dist/app-config.json'),JSON.stringify({apiOrigin:origin,siteKey:'public-test-site-key'}));
 writeFileSync(join(root,'web/dist/assets/app.js'),'/* public application code */');
 writeFileSync(join(root,'web/dist/sw.js'),"const CACHE='lost-in-web-__BUILD_HASH__';const ASSETS=/*BUILD_ASSETS*/[];");
 return {root,run:()=>spawnSync(process.execPath,[join(root,'scripts/finalize-web.cjs')],{encoding:'utf8',env:{...process.env,VITE_EMULATORS:''}}),close:()=>rmSync(root,{recursive:true,force:true})};
}
test('source release packages the configured Firebase project and public offline shell',()=>{
 const f=fixture();try{const result=f.run();assert.equal(result.status,0,result.stderr);const sw=readFileSync(join(f.root,'web/dist/sw.js'),'utf8');assert.ok(sw.includes('/assets/app.js'));assert.ok(!sw.includes('__BUILD_HASH__'));}finally{f.close();}
});
test('production packaging rejects an insecure API and mismatched Firebase project',()=>{
 const f=fixture('http://api.example.test');try{assert.notEqual(f.run().status,0);writeFileSync(join(f.root,'web/dist/app-config.json'),JSON.stringify({apiOrigin:'https://api.example.test',siteKey:'public-site-key'}));writeFileSync(join(f.root,'.firebaserc'),JSON.stringify({projects:{default:'different-project'}}));assert.notEqual(f.run().status,0);}finally{f.close();}
});
