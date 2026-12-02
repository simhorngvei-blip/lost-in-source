// Only generic event identifiers enter notifications. Authenticated content is
// fetched by the app after the traveller opens it and access is checked again.
const validId = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);
const eventKinds = new Set(['chat','plan','photo','bill','repayment','attraction']);
// A bounded ID-only ledger survives worker restarts and notification dismissal.
// No message text, documents, coordinates or amounts are stored here.
function rememberNotice(tag) {
 return new Promise((resolve,reject) => {
  const request = indexedDB.open('lost-in-push-ledger-v1',1);
  request.onupgradeneeded = () => request.result.createObjectStore('state');
  request.onerror = () => reject(request.error);
  request.onsuccess = () => {
   const db=request.result,transaction=db.transaction('state','readwrite'),store=transaction.objectStore('state');
   const prior=store.get('delivered');let accepted=false;
   prior.onsuccess=()=>{const ids=Array.isArray(prior.result)?prior.result:[];if(ids.includes(tag))return;store.put([...ids,tag].slice(-512),'delivered');accepted=true;};
   transaction.oncomplete=()=>{db.close();resolve(accepted);};
   transaction.onerror=()=>{db.close();reject(transaction.error);};
  };
 });
}
self.addEventListener('push', event => {
 let data; try { data = event.data?.json()?.data; } catch { return; }
 if (!data || !validId(data.tripId) || !validId(data.eventId) || !eventKinds.has(data.kind)) return;
 const tag = `${data.tripId}:${data.eventId}`;
 event.waitUntil((async () => {
  if (!await rememberNotice(tag).catch(()=>false)) return;
  await self.registration.showNotification('Lost In · Trip update', {
   body: 'Open Lost In to review your trip update.', tag,
   data: {tripId:data.tripId}, renotify:false
  });
 })());
});
self.addEventListener('notificationclick', event => {
 event.notification.close();
 const tripId = event.notification.data?.tripId;
 if (!validId(tripId)) return;
 const url = new URL('/?trip='+encodeURIComponent(tripId), self.location.origin).href;
 event.waitUntil((async () => {
  const windows = await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const window = windows.find(client => client.url === url);
  if (window) await window.focus(); else await self.clients.openWindow(url);
 })());
});
