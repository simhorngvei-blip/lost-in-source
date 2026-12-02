import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reviewedPlanningText} from '../src/privacy.ts';
test('cloud preflight permits ordinary dates and places while blocking common private content',()=>{
 assert.equal(reviewedPlanningText('Tokyo, 10 December 2026, meet at 18:30.'),'Tokyo, 10 December 2026, meet at 18:30.');
 for(const text of ['My passport is A1234567','Contact a@example.test','ID 991231-01-1234','Pay 4111 1111 1111 1111','Booking reference: ABC123','data:image/png;base64,AAAA','%PDF-1.7'])assert.throws(()=>reviewedPlanningText(text),/private details/);
 assert.throws(()=>reviewedPlanningText('x'.repeat(10001)));
});
