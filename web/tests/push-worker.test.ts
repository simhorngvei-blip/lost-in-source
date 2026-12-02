import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {IDBFactory} from 'fake-indexeddb';

function worker(indexedDB=new IDBFactory()){
 const events:Record<string,Function>={},shown:any[]=[];let target='';
 const self={addEventListener:(kind:string,handler:Function)=>events[kind]=handler,registration:{showNotification:async(title:string,options:any)=>shown.push({title,...options}),getNotifications:async({tag}:any)=>shown.filter(n=>n.tag===tag)},clients:{matchAll:async()=>[],openWindow:async(url:string)=>{target=url;}},location:{origin:'https://lost-in.example'}};
 const source=readFileSync('public/push-worker.js','utf8');runInNewContext(source,{self,URL,indexedDB});
 return {events,shown,target:()=>target};
}
test('background push displays generic copy once per trip event and never includes source text',async()=>{
 const w=worker();assert.equal(typeof w.events.push,'function');let work:Promise<any>=Promise.resolve();
 const event={data:{json:()=>({data:{tripId:'trip-a',eventId:'event-a',kind:'repayment',body:'PRIVATE BANK DETAILS'}})},waitUntil:(p:Promise<any>)=>work=p};
 w.events.push(event);await work;w.events.push(event);await work;
 assert.equal(w.shown.length,1);assert.equal(w.shown[0].body,'Open Lost In to review your trip update.');assert.equal(w.shown[0].tag,'trip-a:event-a');assert.ok(!JSON.stringify(w.shown).includes('PRIVATE'));
});
test('a dismissed push stays deduplicated after the service worker restarts',async()=>{
 const database=new IDBFactory(),first=worker(database);let work:Promise<any>=Promise.resolve();
 const event={data:{json:()=>({data:{tripId:'trip-a',eventId:'event-a',kind:'chat'}})},waitUntil:(p:Promise<any>)=>work=p};
 first.events.push(event);await work;assert.equal(first.shown.length,1);
 const restarted=worker(database);restarted.events.push(event);await work;assert.equal(restarted.shown.length,0);
});
test('invalid push destinations are ignored and clicks can only open a same-origin trip',async()=>{
 const w=worker();let work:Promise<any>=Promise.resolve();
 w.events.push({data:{json:()=>({data:{tripId:'https://evil.example',eventId:'e',kind:'chat'}})},waitUntil:(p:any)=>work=p});await work;assert.equal(w.shown.length,0);
 w.events.notificationclick({notification:{data:{tripId:'trip-a'},close:()=>{}},waitUntil:(p:any)=>work=p});await work;
 assert.equal(w.target(),'https://lost-in.example/?trip=trip-a');
});
