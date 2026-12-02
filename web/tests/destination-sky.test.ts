import {test} from 'node:test';
import assert from 'node:assert/strict';
import {skyAt,destinationZone} from '../src/destinationSky.ts';
const tokyo={name:'Tokyo',country:'Japan',lat:35.68,lon:139.69};
test('Tokyo follows its destination clock and daylight, not the viewer zone',()=>{
 const noon=skyAt(tokyo,new Date('2026-12-01T03:00:00Z'),'America/New_York');
 assert.equal(noon.time,'12:00');assert.equal(noon.phase,'day');
 assert.equal(skyAt(tokyo,new Date('2026-12-01T15:00:00Z')).phase,'night');
 assert.equal(skyAt(tokyo,new Date('2026-12-01T21:15:00Z')).phase,'dawn');
 assert.equal(skyAt(tokyo,new Date('2026-12-01T07:45:00Z')).phase,'dusk');
});
test('civil clocks follow daylight saving and retain valid custom time zones',()=>{
 const ny={name:'New York',country:'USA',lat:40.71,lon:-74};
 assert.equal(skyAt(ny,new Date('2026-07-01T12:00:00Z')).time,'08:00');
 assert.equal(skyAt(ny,new Date('2026-12-01T12:00:00Z')).time,'07:00');
 assert.equal(destinationZone({name:'Custom',country:'',lat:null,lon:null},'Asia/Kathmandu'),'Asia/Kathmandu');
 assert.equal(destinationZone({name:'Custom',country:'',lat:null,lon:null},'invalid/zone'),undefined);
});
test('polar night, midnight sun, missing coordinates and the date line remain finite',()=>{
 const arctic={name:'North',country:'',lat:89,lon:20};
 assert.equal(skyAt(arctic,new Date('2026-12-21T12:00:00Z')).phase,'night');
 assert.equal(skyAt(arctic,new Date('2026-06-21T00:00:00Z')).phase,'day');
 assert.equal(skyAt({...arctic,lat:null}).available,false);
 const east=skyAt({...arctic,lat:0,lon:180},new Date('2026-03-20T00:00:00Z'));
 const west=skyAt({...arctic,lat:0,lon:-180},new Date('2026-03-20T00:00:00Z'));
 assert.equal(east.phase,west.phase);assert.ok(Number.isFinite(east.elevation));
});
