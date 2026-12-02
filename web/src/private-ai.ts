let worker:Worker|undefined;
const pending=new Map<string,{resolve:(value:string)=>void;reject:(error:Error)=>void;status?:(text:string)=>void;timer:ReturnType<typeof setTimeout>}>();
function reset(){worker?.terminate();worker=undefined;for(const item of pending.values()){clearTimeout(item.timer);item.reject(Error('Local AI stopped. Try again with a shorter document or close other tabs.'));}pending.clear();}
function request(action:string,question='',context='',status?:(text:string)=>void):Promise<string>{
 if(!worker){worker=new Worker(new URL('./private-ai.worker.ts',import.meta.url),{type:'module'});worker.onerror=reset;worker.onmessage=event=>{const {id,progress,result,error}=event.data,item=pending.get(id);if(!item)return;if(progress){item.status?.(progress);return;}clearTimeout(item.timer);pending.delete(id);if(error)item.reject(Error(error));else item.resolve(result);};}
 const id=crypto.randomUUID();return new Promise((resolve,reject)=>{const timer=setTimeout(reset,300000);pending.set(id,{resolve,reject,status,timer});worker!.postMessage({id,action,question,context});});
}
export const preparePrivateAI=(status?:(text:string)=>void)=>request('prepare','','',status);
export const localAnswer=(question:string,context:string,status?:(text:string)=>void)=>request('answer',question,context,status);

export async function readImageLocally(file:File,status:(text:string)=>void=()=>{}){
 if(file.size>5*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPEG, PNG or WebP image under 5 MB.');
 status('Preparing local English text recognition...');
 const {createWorker}=await import('tesseract.js');
 let ocr:Awaited<ReturnType<typeof createWorker>>|undefined;
 try{
  ocr=await createWorker('eng',1,{workerPath:'/ai/ocr/worker.min.js',corePath:'/ai/ocr/core',langPath:'/ai/ocr',gzip:false,logger:p=>status(p.status==='recognizing text'?`Reading image locally: ${Math.round(p.progress*100)}%`:'Preparing local text recognition...')});
  const {data}=await ocr.recognize(file);
  if(!data.text.trim())throw Error('No readable text was found. Try a clearer image.');
  status('Text read locally. Review the extracted text for mistakes.');return data.text.slice(0,16000);
 }catch(e){status('Text recognition did not complete. Try a clearer image or enter the text manually.');throw e;}
 finally{await ocr?.terminate();}
}
