// Reproducible, public-only model/runtime assets. No credentials or trip data.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),out=path.join(root,'web/public/ai'),modules=path.join(root,'web/node_modules');
const revision='bdbb0a5e9c617c3c7ea9f3cbaf2be3ad871bcd7d';
const downloads=['config.json','tokenizer.json','tokenizer_config.json','special_tokens_map.json','onnx/model_quantized.onnx'].map(file=>({file:'models/travel-qa/'+file,url:`https://huggingface.co/Xenova/distilbert-base-cased-distilled-squad/resolve/${revision}/${file}`}));
downloads.push({file:'ocr/eng.traineddata',url:'https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/4.1.0/eng.traineddata'});
const manifestPath=path.join(__dirname,'local-ai-assets.json');
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
(async()=>{
 const expected=JSON.parse(fs.readFileSync(manifestPath,'utf8'));
 for(const asset of downloads){const target=path.join(out,asset.file);let bytes=fs.existsSync(target)?fs.readFileSync(target):null;
  if(!bytes||expected[asset.file]&&digest(bytes)!==expected[asset.file]){const response=await fetch(asset.url,{signal:AbortSignal.timeout(120000)});if(!response.ok)throw Error(`Model asset download failed: ${asset.file} (${response.status})`);bytes=Buffer.from(await response.arrayBuffer());}
  const sha=digest(bytes);if(!expected[asset.file]||sha!==expected[asset.file])throw Error('Model asset checksum mismatch: '+asset.file);
  fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,bytes);
 }
 function copy(from,to){const target=path.join(out,to);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(path.join(modules,from),target);}
 for(const file of ['ort-wasm-simd-threaded.asyncify.mjs','ort-wasm-simd-threaded.asyncify.wasm'])copy('onnxruntime-web/dist/'+file,'runtime/'+file);
 copy('tesseract.js/dist/worker.min.js','ocr/worker.min.js');
 for(const file of fs.readdirSync(path.join(modules,'tesseract.js-core')).filter(n=>n.endsWith('lstm.wasm.js')))copy('tesseract.js-core/'+file,'ocr/core/'+file);
 for(const [pkg,name] of [['@huggingface/transformers','transformers'],['onnxruntime-web','onnxruntime'],['tesseract.js','tesseract-js'],['tesseract.js-core','tesseract-core']]){const dir=path.join(modules,pkg),license=fs.readdirSync(dir).find(n=>/^LICENSE(?:\.|$)/i.test(n));if(license)copy(pkg+'/'+license,'licenses/'+name+'.txt');}
 fs.copyFileSync(path.join(out,'licenses/transformers.txt'),path.join(out,'licenses/distilbert-model-Apache-2.0.txt'));
 fs.copyFileSync(path.join(out,'licenses/tesseract-js.txt'),path.join(out,'licenses/english-ocr-Apache-2.0.txt'));
 // The npm Web runtime omits a licence file. Retain Microsoft's MIT licence
 // and full accompanying notices from its official redistributable package.
 for(const file of ['LICENSE.txt','ThirdPartyNotices.txt'])fs.copyFileSync(path.join(root,'web/licenses',file),path.join(out,'licenses','onnxruntime-'+file));
 console.log('Prepared pinned local QA model, English OCR and WASM runtimes.');
})().catch(e=>{console.error(e.message);process.exitCode=1;});
