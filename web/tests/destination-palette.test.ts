import {test} from 'node:test';
import assert from 'node:assert/strict';
import {themeFor,seasonAt} from '../src/domain.ts';
const tokyo={name:'Tokyo',country:'Japan',lat:35.68,lon:139.69};
const date=(month:string)=>new Date(`2026-${month}-15T03:00:00Z`);
test('Japan has distinct seasonal palettes and spring blossoms extend to Kyoto',()=>{
 const colors=['04','07','10','12'].map(m=>themeFor(tokyo,date(m)).accent);
 assert.equal(new Set(colors).size,4);
 const kyoto=themeFor({...tokyo,name:'Kyoto'},date('04'));
 assert.equal(kyoto.effect,'petals');assert.equal(kyoto.kind,'town');assert.equal(kyoto.culture,'japan');
 assert.equal(themeFor(tokyo,date('12')).effect,'lights');
 assert.equal(themeFor({...tokyo,name:'Sapporo',lat:43.06},date('12')).effect,'snow');
});
test('seasons follow hemisphere and local month at the UTC boundary',()=>{
 assert.equal(seasonAt({...tokyo,name:'Cape Town',country:'South Africa',lat:-33.9,lon:18.4},date('12')),'summer');
 assert.equal(seasonAt(tokyo,new Date('2026-02-28T15:30:00Z')),'spring');
 const bali=themeFor({name:'Bali',country:'Indonesia',lat:-8.4,lon:115.2},date('12'));
 assert.equal(bali.season,'tropical');assert.equal(bali.effect,'breeze');
});
test('Egypt retains its own palette without a winter snow effect',()=>{
 const egypt=themeFor({name:'Giza',country:'Egypt',lat:30,lon:31},date('12'));
 assert.equal(egypt.kind,'pyramid');assert.equal(egypt.effect,'sand');assert.equal(egypt.accent,'#336e78');
});
test('unknown destinations use a neutral fallback without claiming a local culture',()=>{
 const unknown=themeFor({name:'Somewhere new',country:'',lat:null,lon:null});
 assert.equal(unknown.season,'unknown');assert.equal(unknown.culture,'local');
});
