import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer,type Server} from 'node:http';
let api:any,server:Server,origin:string,bucketPublic:boolean|undefined=false;
const objects=new Map<string,{bytes:Buffer;metadata:any;type:string;generation:string}>(),requests:string[]=[];
before(async()=>{
 api=await import('../functions/src/supabase-store.js').catch(()=>({}));
 server=createServer(async(req,res)=>{
  requests.push(req.url!);assert.equal(req.headers.apikey,'sb_secret_synthetic_fixture_key');
  const chunks:Buffer[]=[];for await(const b of req)chunks.push(Buffer.from(b));const bytes=Buffer.concat(chunks),route=req.url!.split('?')[0];res.setHeader('Content-Type','application/json');
  if(route==='/storage/v1/bucket/private'){res.end(JSON.stringify({id:'private',name:'private',public:bucketPublic}));return;}
  if(route==='/storage/v1/object/list/private'){
   const {prefix,limit}=JSON.parse(bytes.toString()),entries=new Map<string,any>();for(const [key,file]of objects){if(!key.startsWith(prefix+'/'))continue;const remainder=key.slice(prefix.length+1),name=remainder.split('/')[0];entries.set(name,{name,id:remainder.includes('/')?null:file.generation,metadata:remainder.includes('/')?null:{size:file.bytes.length}});}res.end(JSON.stringify([...entries.values()].sort((a,b)=>a.name.localeCompare(b.name)).slice(0,limit)));return;
  }
  const info=route.startsWith('/storage/v1/object/info/private/'),key=decodeURIComponent(route.replace(info?'/storage/v1/object/info/private/':'/storage/v1/object/private/',''));
  if(key==='photos/trip/denied/image'){res.statusCode=403;res.end(JSON.stringify({statusCode:'403',code:'InvalidJWT',message:'forbidden'}));return;}
  if(req.method==='POST'&&route.startsWith('/storage/v1/object/private/')){if(objects.has(key)){res.statusCode=409;res.end(JSON.stringify({statusCode:'409',code:'Duplicate',message:'exists'}));return;}assert.equal(req.headers['x-upsert'],'false');const metadata=JSON.parse(Buffer.from(String(req.headers['x-metadata']),'base64').toString());objects.set(key,{bytes,metadata,type:String(req.headers['content-type']),generation:'immutable-version'});res.end(JSON.stringify({Id:'immutable-id',Key:'private/'+key}));return;}
  const file=objects.get(key);if(info&&file){res.end(JSON.stringify({id:'immutable-id',version:file.generation,name:key,bucket_id:'private',size:file.bytes.length,content_type:file.type,metadata:file.metadata}));return;}
  if(req.method==='GET'&&file){res.setHeader('Content-Type',file.type);res.end(file.bytes);return;}
  if(req.method==='DELETE'&&route==='/storage/v1/object/private'){for(const p of JSON.parse(bytes.toString()).prefixes)objects.delete(p);res.end('[]');return;}
  res.statusCode=404;res.end(JSON.stringify({statusCode:'404',code:'NoSuchKey',message:'missing'}));
 });await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));origin=`http://127.0.0.1:${(server.address()as any).port}`;
});
after(()=>new Promise<void>(resolve=>server.close(()=>resolve())));
function store(){assert.equal(typeof api.SupabaseObjectStore,'function','Portable private storage adapter is missing');return new api.SupabaseObjectStore(origin,'sb_secret_synthetic_fixture_key','private',{allowLoopbackForTests:true});}
test('private storage preserves bytes and immutable processing metadata through the real Supabase SDK',async()=>{
 const storage=store(),file=storage.file('incoming/trip/person/upload');await file.save(Buffer.from('pixels'),{preconditionOpts:{ifGenerationMatch:0},metadata:{contentType:'image/jpeg',metadata:{sourceDigest:'digest'}}});
 const [m]=await file.getMetadata();assert.equal(m.size,6);assert.equal(m.contentType,'image/jpeg');assert.equal(m.metadata.sourceDigest,'digest');assert.ok(m.generation);assert.equal((await file.download())[0].toString(),'pixels');assert.equal((await file.exists())[0],true);
});
test('duplicate writes cannot replace private upload bytes and missing files can be deleted safely',async()=>{
 const file=store().file('photos/trip/picture/image');await file.save(Buffer.from('first'),{preconditionOpts:{ifGenerationMatch:0},metadata:{contentType:'image/jpeg'}});await assert.rejects(file.save(Buffer.from('replacement'),{preconditionOpts:{ifGenerationMatch:0},metadata:{contentType:'image/jpeg'}}),(e:any)=>e.code===412);assert.equal((await file.download())[0].toString(),'first');await file.delete({ignoreNotFound:true});await file.delete({ignoreNotFound:true});assert.equal((await file.exists())[0],false);
});
test('storage configuration rejects browser keys, insecure remote URLs and path escapes',()=>{
 const storage=store();for(const p of ['../secret','photos/../trip/image','photos//trip/image','photos/trip/image?x=1','anything/trip/image'])assert.throws(()=>storage.file(p));assert.throws(()=>new api.SupabaseObjectStore('http://example.com','sb_secret_synthetic_fixture_key','private'));assert.throws(()=>new api.SupabaseObjectStore('https://example.supabase.co','sb_publishable_example','private'));
});
test('storage requests never use public object URLs or mint signed URLs',()=>{store();assert.ok(requests.length>0);assert.equal(requests.some(p=>p.includes('/public/')||p.includes('/sign/')),false);});
test('startup rejects public buckets and missing privacy declarations',async()=>{
 const storage=store();bucketPublic=false;await storage.verifyPrivateBucket();bucketPublic=true;await assert.rejects(storage.verifyPrivateBucket());bucketPublic=undefined;await assert.rejects(storage.verifyPrivateBucket());bucketPublic=false;
});
test('prefix cleanup traverses folders without skipping pages or deleting a neighboring trip',async()=>{
 for(let i=0;i<205;i++)objects.set(`photos/batch/photo_${i}/image`,{bytes:Buffer.from('x'),metadata:{},type:'image/jpeg',generation:'v'});objects.set('photos/batch_other/photo/image',{bytes:Buffer.from('x'),metadata:{},type:'image/jpeg',generation:'v'});
 await store().deleteFiles({prefix:'photos/batch/',force:true});assert.equal([...objects.keys()].some(k=>k.startsWith('photos/batch/')),false);assert.equal(objects.has('photos/batch_other/photo/image'),true);await assert.rejects(store().deleteFiles({prefix:'photos/'}));
});
test('storage access failures cannot be mistaken for an absent file',async()=>{await assert.rejects(store().file('photos/trip/denied/image').exists());});
