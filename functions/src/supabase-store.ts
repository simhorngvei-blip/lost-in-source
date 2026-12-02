import {createClient,type SupabaseClient} from '@supabase/supabase-js';
import type {ObjectStore,StoredObject,ObjectSaveOptions,ObjectMetadata} from './object-store.js';

function safePath(path:string,prefix=false){
 const value=prefix?path.replace(/\/$/,''):path;
 if(value.length>800||! /^(incoming|photos|evidence)\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)+$/.test(value))throw new Error('Invalid private object path');
 return value;
}
function storageError(error:any):Error&{code:number}{
 const duplicate=error?.code==='Duplicate'||error?.code==='ResourceAlreadyExists'||Number(error?.statusCode)===409;
 const missing=error?.code==='NoSuchKey'||(!error?.code&&Number(error?.statusCode)===404);
 return Object.assign(new Error('Private object storage request failed'),{code:duplicate?412:missing?404:503});
}
export class SupabaseObjectStore implements ObjectStore {
 private readonly client:SupabaseClient;
 constructor(url:string,key:string,private readonly bucket:string,options:{allowLoopbackForTests?:boolean}={}){
  const parsed=new URL(url),local=options.allowLoopbackForTests&&parsed.hostname==='127.0.0.1'&&parsed.protocol==='http:';
  if(!local&&(parsed.protocol!=='https:'||! /^[a-z0-9]+\.supabase\.co$/.test(parsed.hostname)))throw new Error('Use the project Supabase HTTPS URL');
  if(parsed.username||parsed.password||parsed.search||parsed.hash||!/^\/?$/.test(parsed.pathname)||! /^[a-z0-9][a-z0-9_-]{0,62}$/.test(bucket))throw new Error('Invalid storage configuration');
  let privileged=key.startsWith('sb_secret_');
  if(!privileged){try{privileged=JSON.parse(Buffer.from(key.split('.')[1],'base64url').toString()).role==='service_role';}catch{privileged=false;}}
  if(!privileged)throw new Error('A server-only Supabase secret is required');
  this.client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
 }
 async verifyPrivateBucket():Promise<void>{const {data,error}=await this.client.storage.getBucket(this.bucket);if(error)throw storageError(error);if(!data||data.public!==false)throw new Error('Storage bucket must be private');}
 file(path:string):StoredObject {
  path=safePath(path);const api=this.client.storage.from(this.bucket);
  const info=async():Promise<ObjectMetadata>=>{
   const {data,error}=await api.info(path);if(error)throw storageError(error);
   if(!data?.id||!data.version||!Number.isFinite(data.size)||typeof data.contentType!=='string')throw new Error('Invalid object metadata');
   return {size:data.size,contentType:data.contentType,generation:`${data.id}:${data.version}`,metadata:data.metadata??{}};
  };
  return {
   save:async(bytes:Buffer,options:ObjectSaveOptions={})=>{
    if(options.preconditionOpts?.ifGenerationMatch!==undefined&&options.preconditionOpts.ifGenerationMatch!==0)throw new Error('Only conditional create is supported');
    const {error}=await api.upload(path,bytes,{upsert:false,cacheControl:'0',contentType:options.metadata?.contentType??'application/octet-stream',metadata:options.metadata?.metadata??{}});if(error)throw storageError(error);
   },
   getMetadata:async()=>[await info()],
   exists:async()=>{try{await info();return [true];}catch(e){if((e as any).code===404)return [false];throw e;}},
   download:async()=>{const {data,error}=await api.download(path);if(error)throw storageError(error);return [Buffer.from(await data.arrayBuffer())];},
   delete:async(options={})=>{if(!options.ignoreNotFound)await info();const {error}=await api.remove([path]);if(error&&!(options.ignoreNotFound&&storageError(error).code===404))throw storageError(error);}
  };
 }
 async deleteFiles({prefix}:{prefix:string;force?:boolean}):Promise<void>{
  // Re-read page zero after deletion so offsets cannot skip objects. Folder
  // traversal is bounded per tick and can resume safely on the next tick.
  const base=prefix.replace(/\/$/,'');if(! /^(photos|incoming|evidence)\/[A-Za-z0-9_-]+$/.test(base))throw new Error('Invalid deletion prefix');
  const api=this.client.storage.from(this.bucket);let calls=0;
  const visit=async(folder:string,depth:number):Promise<void>=>{
   if(depth>6)throw new Error('Object folder depth exceeded');
   for(;;){if(++calls>1000)throw new Error('Storage cleanup batch exhausted');const {data,error}=await api.list(folder,{limit:100,offset:0,sortBy:{column:'name',order:'asc'}});if(error)throw storageError(error);if(!data.length)return;
    const files:string[]=[];for(const row of data){if(! /^[A-Za-z0-9_-]+$/.test(row.name))throw new Error('Invalid stored object name');const child=`${folder}/${row.name}`;if(row.id)files.push(child);else await visit(child,depth+1);}
    if(files.length){const {error:removeError}=await api.remove(files);if(removeError)throw storageError(removeError);}
   }
  };await visit(base,0);
 }
}
