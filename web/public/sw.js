// Only public application resources are cached, never trip or authenticated data.
importScripts('/push-worker.js');
const CACHE='lost-in-web-__BUILD_HASH__';
const ASSETS=/*BUILD_ASSETS*/[];
const PUBLIC_CONFIG=['/firebase-config.json','/app-config.json'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(['/','/index.html',...PUBLIC_CONFIG,...ASSETS])).then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('lost-in-web-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||url.origin!==self.location.origin)return;
 if(event.request.mode==='navigate'){event.respondWith(fetch(event.request).catch(()=>caches.match('/index.html')));return;}
 // Models are downloaded only when requested by the user. Cache public weights
 // and runtimes for offline inference, never questions or extracted documents.
 if(url.pathname.startsWith('/ai/')){event.respondWith(caches.open('lost-in-ai-v1').then(async cache=>{const saved=await cache.match(event.request);if(saved)return saved;const response=await fetch(event.request);if(response.ok)await cache.put(event.request,response.clone());return response;}));return;}
 if(PUBLIC_CONFIG.includes(url.pathname)){event.respondWith(fetch(event.request).then(async r=>{if(r.ok){const cache=await caches.open(CACHE);await cache.put(event.request,r.clone());}return r;}).catch(()=>caches.match(event.request)));return;}
 if(ASSETS.includes(url.pathname))event.respondWith(caches.match(event.request).then(r=>r||fetch(event.request)));
});
