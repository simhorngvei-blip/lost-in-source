import {env,pipeline,type QuestionAnsweringPipeline} from '@huggingface/transformers';
import {answerFromContext} from './private-ai-core';
// All model requests are public static files on this origin. User text is used
// only inside this worker and never included in a URL or a network request.
env.allowRemoteModels=false;
env.allowLocalModels=true;
env.localModelPath='/ai/models/';
env.useBrowserCache=true;
env.backends.onnx.wasm!.numThreads=1;
env.backends.onnx.wasm!.wasmPaths={mjs:'/ai/runtime/ort-wasm-simd-threaded.asyncify.mjs',wasm:'/ai/runtime/ort-wasm-simd-threaded.asyncify.wasm'};
let model:Promise<QuestionAnsweringPipeline>|undefined;
self.onmessage=async(event:MessageEvent)=>{
 const {id,action,question,context}=event.data;
 try{
  if(!model)model=pipeline('question-answering','travel-qa',{device:'wasm',dtype:'q8',progress_callback:(p:any)=>{if(p.status==='progress')self.postMessage({id,progress:`Downloading local AI: ${Math.round(p.progress)}%`});}}).catch(e=>{model=undefined;throw e;});
  const answerer=await model;
  const result=action==='prepare'?'Local AI ready. English document questions work offline after this page is loaded.':await answerFromContext(question,context,async(q,c)=>{const result=await answerer(q,c);return Array.isArray(result)?result[0]:result;});
  self.postMessage({id,result});
 }catch{self.postMessage({id,error:'Local AI could not load. Check your connection and free browser storage, then try again. Your private text was not sent to cloud AI.'});}
};
