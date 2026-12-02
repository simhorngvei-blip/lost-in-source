import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {resolve,dirname,extname} from 'node:path';

test('local font URLs serve font bytes and include their redistribution notice',()=>{
 const root=resolve(import.meta.dirname,'../public');
 const cssFiles=(dir:string):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?cssFiles(resolve(dir,entry.name)):extname(entry.name)==='.css'?[resolve(dir,entry.name)]:[]);
 for(const file of cssFiles(root)){
  const css=readFileSync(file,'utf8');
  for(const face of css.matchAll(/@font-face\s*\{([^}]+)\}/g))for(const source of face[1].matchAll(/url\(['"]?([^'"\)]+)['"]?\)/g)){
   if(/^(https?:|data:)/.test(source[1]))continue;
   const font=resolve(dirname(file),source[1]);
   assert.ok(font.startsWith(root),'font must be packaged under public/');
   assert.ok(existsSync(font),`Missing font: ${source[1]}`);
   const magic=readFileSync(font).subarray(0,4).toString('hex');
   assert.ok(['00010000','4f54544f','774f4646','774f4632'].includes(magic),`Expected font bytes, not an HTML fallback: ${source[1]}`);
   assert.ok(existsSync(resolve(dirname(font),'OFL-Manrope.txt')),'Local Manrope must retain its OFL notice');
  }
 }
});
