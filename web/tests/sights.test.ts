import {test} from 'node:test';
import assert from 'node:assert/strict';
import {discoverPlaces} from '../src/sights.ts';
test('discovery falls back to labelled encyclopaedia places when the map provider fails',async()=>{
 const urls:string[]=[];
 const request=async(url:any)=>{urls.push(String(url));return urls.length===1?new Response('',{status:429}):Response.json({query:{geosearch:[{pageid:123,title:'Test museum',lat:35,lon:139,privateField:'CANARY'}]}});};
 const places=await discoverPlaces(35,139,request as typeof fetch);assert.equal(places[0].source,'Wikipedia');assert.match(places[0].url,/curid=123/);assert.equal(JSON.stringify(places).includes('CANARY'),false);assert.match(urls[1],/gscoord=35/);
 await assert.rejects(discoverPlaces(100,139,request as typeof fetch));
});
