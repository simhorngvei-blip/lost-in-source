import {test} from 'node:test';
import assert from 'node:assert/strict';
import {requireMember, validatePlan, calculateShares} from '../functions/src/domain.js';

test('inactive or missing membership never grants access',()=>{
  assert.throws(()=>requireMember(undefined),/member/i);
  assert.throws(()=>requireMember({active:false,role:'owner'}),/member/i);
  assert.doesNotThrow(()=>requireMember({active:true,role:'member'}));
});
test('only an active owner can confirm a plan',()=>{
  assert.throws(()=>requireMember({active:true,role:'member'},true),/owner/i);
  assert.doesNotThrow(()=>requireMember({active:true,role:'owner'},true));
});
test('plan schema rejects hidden private fields and invalid dates',()=>{
  const entry={title:'Museum',date:'2026-12-01',time:'09:30',place:'City centre',notes:'Meet outside'};
  assert.deepEqual(validatePlan([entry]),[entry]);
  assert.throws(()=>validatePlan([{...entry,passport:'CANARY'}]),/field/i);
  assert.throws(()=>validatePlan([{...entry,date:'2026-02-31'}]),/date/i);
  assert.throws(()=>validatePlan([{...entry,time:'29:72'}]),/time/i);
  assert.throws(()=>validatePlan([]),/plan/i);
});
test('server computes exact per-item shares and service allocation',()=>{
  assert.deepEqual(calculateShares([
    {id:'dish',totalMinor:1000,portions:{alice:1,bob:1}},
    {id:'dessert',totalMinor:601,portions:{alice:1}}
  ],160),{alice:1211,bob:550});
});
test('rounding is deterministic and unclaimed or duplicate items are denied',()=>{
  assert.deepEqual(calculateShares([{id:'cent',totalMinor:1,portions:{chris:1,bob:1,alice:1}}]),{alice:1,bob:0,chris:0});
  assert.throws(()=>calculateShares([{id:'none',totalMinor:100,portions:{}}]),/claim|portion/i);
  assert.throws(()=>calculateShares([{id:'a',totalMinor:1,portions:{alice:1}},{id:'a',totalMinor:1,portions:{alice:1}}]),/duplicate/i);
});
