import {test} from 'node:test';
import assert from 'node:assert/strict';
import {photoFor,photoAt,nearbyArticle,resolvePhoto} from '../src/destinationPhotography.ts';
import {skyAt,destinationZone} from '../src/destinationSky.ts';
const joburg={name:'Johannesburg',country:'South Africa',lat:-26.2041,lon:28.0473};
test('Johannesburg has genuine local day/night photos and a South African clock',()=>{
 const photo=photoFor(joburg);assert.ok(photo?.src.includes('johannesburg-day'));
 assert.ok(photoAt(photo,'night')?.src.includes('johannesburg-night'));
 assert.equal(photoAt(photo,'night')?.author,'South African Tourism');
 assert.equal(destinationZone(joburg),'Africa/Johannesburg');
 assert.equal(skyAt(joburg,new Date('2026-12-02T10:00:00Z')).time,'12:00');
 assert.equal(skyAt(joburg,new Date('2026-12-02T20:00:00Z')).phase,'night');
});
test('photo matching never substitutes another country or a distant namesake',()=>{
 assert.equal(photoFor({...joburg,country:'United States'}),undefined);
 assert.equal(nearbyArticle({lat:35.68,lon:139.69},joburg),false);
 assert.equal(nearbyArticle({lat:-26.2,lon:28.04},joburg),true);
 assert.equal(nearbyArticle({lat:0,lon:0},{...joburg,lat:null,lon:null}),false);
});
test('unknown locations without coordinates fail safely; curated photos need no network',async()=>{
 assert.equal(await resolvePhoto({name:'Unspecified',country:'Unknown',lat:null,lon:null}),undefined);
 assert.equal((await resolvePhoto(joburg))?.src,photoFor(joburg)?.src);
 assert.equal(photoAt(photoFor({name:'Giza',country:'Egypt',lat:30,lon:31}),'night')?.name,'Giza');
});
