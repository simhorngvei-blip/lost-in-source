import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateReviewedDraft} from '../src/cloud-planning.ts';
test('temporary cloud demand failure uses one free model fallback with the same reviewed prompt',async()=>{
 const requests:{model:string;prompt:string}[]=[];const output=await generateReviewedDraft('Tokyo on 2026-12-10',async(model,prompt)=>{requests.push({model,prompt});if(requests.length===1)throw Error('[500 ] high demand');return '[]';});
 assert.equal(output,'[]');assert.deepEqual(requests.map(r=>r.model),['gemini-3.8-flash','gemini-3.5-flash-lite']);assert.equal(requests[0].prompt,requests[1].prompt);
});
test('authorization errors and private patterns cannot trigger a cloud fallback',async()=>{
 let calls=0;await assert.rejects(generateReviewedDraft('Tokyo tomorrow',async()=>{calls++;throw Error('[403 ] denied');}));assert.equal(calls,1);
 calls=0;await assert.rejects(generateReviewedDraft('My passport is A1234567',async()=>{calls++;return '[]';}));assert.equal(calls,0);
});
