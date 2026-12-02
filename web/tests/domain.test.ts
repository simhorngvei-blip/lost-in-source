import {test} from 'node:test';
import assert from 'node:assert/strict';
import {themeFor,seasonAt,minor,parseAI,distance} from '../src/domain.ts';
const tokyo={name:'Tokyo',country:'Japan',lat:35.68,lon:139.69};
test('destination palette and hemisphere determine seasonal illustration',()=>{
 assert.equal(themeFor(tokyo,new Date('2026-12-01')).effect,'lights');
 assert.equal(themeFor(tokyo,new Date('2026-11-30T18:00:00Z')).effect,'lights');
 assert.equal(themeFor(tokyo,new Date('2026-04-01')).effect,'petals');
 assert.equal(themeFor(tokyo,new Date('2026-07-01')).name,'Indigo & summer green');
 assert.equal(themeFor({name:'Giza',country:'Egypt',lat:29.98,lon:31.13},new Date('2026-12-01')).kind,'pyramid');
 assert.equal(themeFor({name:'Cairo',country:'Egypt',lat:30,lon:31},new Date('2026-12-01')).effect,'sand');
 assert.equal(seasonAt({name:'Queenstown',country:'New Zealand',lat:-45,lon:168},new Date('2026-07-01')),'winter');
 assert.equal(themeFor({name:'Singapore',country:'Singapore',lat:1.3,lon:103},new Date('2026-12-01')).season,'tropical');
 assert.equal(seasonAt({name:'Custom place',country:'Unknown',lat:null,lon:null}),'unknown');
});
test('currency input retains exact minor units and refuses precision loss',()=>{
 assert.equal(minor('12.01'),1201);assert.equal(minor('0.1'),10);assert.equal(minor('999.99'),99999);
 for(const bad of ['-1','1.001','1e5','NaN','9007199254740992'])assert.throws(()=>minor(bad));
});
test('AI output needs valid dates, times and bounded schema before publication',()=>{
 const entry={title:'Walk',date:'2026-12-01',time:'10:30',place:'Ueno',notes:''};
 assert.deepEqual(parseAI('```json\n'+JSON.stringify([entry])+'\n```'),[entry]);
 for(const patch of [{date:'2026-02-30'},{time:'24:10'},{passport:'secret'},{title:''}])assert.throws(()=>parseAI(JSON.stringify([{...entry,...patch}])));
});
test('nearby discovery uses metres rather than angular coordinate differences',()=>{
 assert.equal(distance({lat:0,lon:0},{lat:0,lon:0}),0);
 assert.ok(distance({lat:0,lon:0},{lat:0,lon:.001})>110&&distance({lat:0,lon:0},{lat:0,lon:.001})<112);
});
