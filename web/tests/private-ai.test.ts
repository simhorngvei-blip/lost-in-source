import {test} from 'node:test';
import assert from 'node:assert/strict';
import {answerFromContext, receiptItems} from '../src/private-ai-core.ts';

test('private answers include a verbatim source and search beyond the first model window', async()=>{
 const context='Unrelated journey notes. '.repeat(180)+'\nAccommodation booking: Our hotel is called Jacaranda House. Check-in is at 15:00.';
 const seen:string[]=[];
 const result=await answerFromContext('What is our hotel called?',context,async(_q,part)=>{seen.push(part);return {answer:'Jacaranda House',score:0.94};});
 assert.match(result,/Jacaranda House/);assert.match(result,/Source:/);
 assert.ok(seen.some(s=>s.includes('Jacaranda House')));assert.ok(seen.every(s=>s.length<=1200));
});
test('private answers abstain when context is empty, unrelated, or output is unsupported',async()=>{
 let calls=0;
 const infer=async()=>{calls++;return {answer:'Invented Hotel',score:0.99};};
 assert.match(await answerFromContext('What hotel?', '',infer),/Choose a document|itinerary/i);assert.equal(calls,0);
 assert.match(await answerFromContext('What hotel?', 'Our hotel is Jacaranda House.',infer),/could not find/i);
 assert.match(await answerFromContext('What is my flight number?', 'Our hotel is Jacaranda House.',async()=>({answer:'Jacaranda House',score:0.99})),/could not find/i);
 assert.match(await answerFromContext('What hotel?', 'Our hotel is Jacaranda House.',async()=>({answer:'Jacaranda House',score:0.01})),/could not find/i);
});
test('tokenizer spacing around a time still returns the exact source text',async()=>{
 const result=await answerFromContext('What time is check-in?', 'Check-in is at 15:00.',async()=>({answer:'15 : 00',score:0.97}));
 assert.ok(result.startsWith('15:00\n'));assert.match(result,/Source: Check-in is at 15:00/);
});
test('receipt OCR parses reviewed line totals without treating totals, taxes or card numbers as items',()=>{
 const result=receiptItems('SYNTHETIC CAFE\nCoffee 12.50\n2 x Noodles 30.00\nSUBTOTAL 42.50\nService charge 4.25\nTax 2.55\nTOTAL MYR 49.30\nVISA 1234567890123456');
 assert.deepEqual(result,[{name:'Coffee',amount:'12.50',quantity:1},{name:'Noodles',amount:'30.00',quantity:2}]);
 assert.deepEqual(receiptItems('TOTAL 49.30\nUnreadable item\nRefund -4.00'),[]);
});
