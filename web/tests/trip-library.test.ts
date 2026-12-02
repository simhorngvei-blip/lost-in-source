import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TripLibraryState} from '../src/trip-library';

test('closed or revoked trip references disappear without a false connection error',()=>{
 const library=new TripLibraryState();library.index(['open','closed']);
 library.update('open',{id:'open',title:'Still travelling'});
 library.fail('closed',{code:'permission-denied',message:'Missing permissions'});
 assert.deepEqual(library.snapshot(),{trips:[{id:'open',title:'Still travelling'}],error:''});
 library.fail('open',{code:'firestore/permission-denied',message:'Revoked'});
 assert.deepEqual(library.snapshot(),{trips:[],error:''});
});
test('connection failures remain visible until that trip recovers or leaves the index',()=>{
 const library=new TripLibraryState();library.index(['a','b']);
 library.fail('a',{code:'unavailable',message:'Network unavailable'});
 library.update('b',{id:'b',title:'Other trip'});
 assert.equal(library.snapshot().error,'Network unavailable');
 library.update('a',{id:'a',title:'Recovered'});assert.equal(library.snapshot().error,'');
 library.fail('a',{code:'unavailable',message:'Network unavailable'});
 library.index(['b']);assert.deepEqual(library.snapshot(),{trips:[{id:'b',title:'Other trip'}],error:''});
 // A late callback from a detached listener must not revive a removed trip.
 library.update('a',{id:'a',title:'Stale'});assert.equal(library.snapshot().trips.length,1);
});
