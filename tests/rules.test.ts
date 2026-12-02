import {after, before, beforeEach, test} from 'node:test';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment, assertFails, assertSucceeds, RulesTestEnvironment} from '@firebase/rules-unit-testing';
import {doc, getDoc, getDocs, collection, query, where, setDoc, serverTimestamp, updateDoc,Timestamp} from 'firebase/firestore';
import {ref, uploadBytes, getBytes} from 'firebase/storage';

let env: RulesTestEnvironment;
before(async () => {
  env = await initializeTestEnvironment({projectId:'demo-tripproof',
    firestore:{host:'127.0.0.1',port:8080,rules:readFileSync('firestore.rules','utf8')},
    storage:{host:'127.0.0.1',port:9199,rules:readFileSync('storage.rules','utf8')}});
});
after(async () => env?.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx => {
    const db=ctx.firestore();
    await Promise.all([
      setDoc(doc(db,'trips/trip-a'),{title:'Synthetic trip',ownerUid:'alice',confirmedPlanVersion:1}),
      setDoc(doc(db,'trips/trip-a/members/alice'),{active:true,role:'owner'}),
      setDoc(doc(db,'trips/trip-a/members/bob'),{active:true,role:'member'}),
      setDoc(doc(db,'trips/trip-a/members/removed'),{active:false,role:'member'}),
      setDoc(doc(db,'trips/trip-a/bills/bill-a'),{payerUid:'alice',version:1}),
      setDoc(doc(db,'trips/trip-a/bills/bill-a/repayments/proof-a'),{senderUid:'bob',payerUid:'alice',storagePath:'evidence/trip-a/bill-a/proof-a.pdf',status:'submitted'})
    ]);
  });
});

test('active member can read trip while outsider and removed member cannot',async()=>{
  await assertSucceeds(getDoc(doc(env.authenticatedContext('bob').firestore(),'trips/trip-a')));
  await assertFails(getDoc(doc(env.authenticatedContext('outsider').firestore(),'trips/trip-a')));
  await assertFails(getDoc(doc(env.authenticatedContext('removed').firestore(),'trips/trip-a')));
});
test('member can send own message but cannot forge authors or attach hidden document data',async()=>{
  const db=env.authenticatedContext('bob').firestore();
  await assertFails(setDoc(doc(db,'trips/trip-a/messages/ok'),{authorUid:'bob',text:'Museum tomorrow?',createdAt:serverTimestamp()}));
  await assertFails(setDoc(doc(db,'trips/trip-a/messages/forged'),{authorUid:'alice',text:'Forged',createdAt:serverTimestamp()}));
  await assertFails(setDoc(doc(db,'trips/trip-a/messages/secret'),{authorUid:'bob',text:'Hello',privateDocument:'CANARY',createdAt:serverTimestamp()}));
});
test('member cannot promote themself or overwrite confirmed plan',async()=>{
  const db=env.authenticatedContext('bob').firestore();
  await assertFails(updateDoc(doc(db,'trips/trip-a/members/bob'),{role:'owner'}));
  await assertFails(updateDoc(doc(db,'trips/trip-a'),{confirmedPlanVersion:99}));
});
test('readiness releases only coarse own status and never raw findings',async()=>{
  const db=env.authenticatedContext('bob').firestore();
  await assertFails(setDoc(doc(db,'trips/trip-a/readiness/bob'),{status:'ready',updatedAt:serverTimestamp()}));
  await assertFails(setDoc(doc(db,'trips/trip-a/readiness/alice'),{status:'ready',updatedAt:serverTimestamp()}));
  await assertFails(setDoc(doc(db,'trips/trip-a/readiness/bob'),{status:'ready',updatedAt:serverTimestamp(),passport:'CANARY'}));
});
test('repayment evidence metadata is sender and payer scoped',async()=>{
  await assertSucceeds(getDoc(doc(env.authenticatedContext('bob').firestore(),'trips/trip-a/bills/bill-a/repayments/proof-a')));
  await assertSucceeds(getDoc(doc(env.authenticatedContext('alice').firestore(),'trips/trip-a/bills/bill-a/repayments/proof-a')));
  await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),'trips/trip-a/members/chris'),{active:true,role:'member'}));
  await assertFails(getDoc(doc(env.authenticatedContext('chris').firestore(),'trips/trip-a/bills/bill-a/repayments/proof-a')));
});
test('repayment queries work for payer and own sender but cannot enumerate other travellers proofs',async()=>{
 const path='trips/trip-a/bills/bill-a/repayments',payer=env.authenticatedContext('alice').firestore(),sender=env.authenticatedContext('bob').firestore();
 await assertSucceeds(getDocs(query(collection(payer,path),where('payerUid','==','alice'))));
 await assertSucceeds(getDocs(query(collection(sender,path),where('senderUid','==','bob'))));
 await assertFails(getDocs(collection(sender,path)));
 await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),'trips/trip-a/members/chris'),{active:true,role:'member'}));
 await assertFails(getDocs(query(collection(env.authenticatedContext('chris').firestore(),path),where('senderUid','==','bob'))));
});
test('private vault has no cloud path even for its owner',async()=>{
  await assertFails(setDoc(doc(env.authenticatedContext('alice').firestore(),'users/alice/vault/passport'),{text:'CANARY'}));
  await assertFails(uploadBytes(ref(env.authenticatedContext('alice').storage(),'private/alice/passport.pdf'),new Uint8Array([1,2]),{contentType:'application/pdf'}));
});
test('selected photo upload is member scoped and rejects nonimage file',async()=>{
  const own=env.authenticatedContext('bob').storage();
  await assertFails(uploadBytes(ref(own,'photos/trip-a/bob/test.jpg'),new Uint8Array([1,2,3]),{contentType:'image/jpeg'}));
  await assertFails(uploadBytes(ref(own,'photos/trip-a/alice/forged.jpg'),new Uint8Array([1]),{contentType:'image/jpeg'}));
  await assertFails(uploadBytes(ref(own,'photos/trip-a/bob/bad.pdf'),new Uint8Array([1]),{contentType:'application/pdf'}));
  await assertFails(getBytes(ref(env.authenticatedContext('outsider').storage(),'photos/trip-a/bob/test.jpg')));
});

test('raw uploads are quarantined and can only be created for an own unexpired reservation',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>{
  await setDoc(doc(ctx.firestore(),'trips/trip-a/uploads/upload-a'),{uid:'bob',purpose:'photo',contentType:'image/jpeg',status:'pending',maxBytes:100,expiresAt:Timestamp.fromMillis(Date.now()+60000)});
 });
 const bob=env.authenticatedContext('bob').storage();
 await assertFails(uploadBytes(ref(bob,'incoming/trip-a/bob/upload-a'),new Uint8Array([1,2]),{contentType:'image/jpeg'}));
 await assertFails(getBytes(ref(bob,'incoming/trip-a/bob/upload-a')));
 await assertFails(uploadBytes(ref(bob,'incoming/trip-a/bob/no-ticket'),new Uint8Array([1]),{contentType:'image/jpeg'}));
 await assertFails(uploadBytes(ref(bob,'incoming/trip-a/alice/upload-a'),new Uint8Array([1]),{contentType:'image/jpeg'}));
});
test('direct photo publication is denied even with an image MIME label',async()=>{
 await assertFails(uploadBytes(ref(env.authenticatedContext('bob').storage(),'photos/trip-a/bob/unchecked.jpg'),new Uint8Array([1]),{contentType:'image/jpeg'}));
});
test('expired positions and closed-trip data are denied immediately',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>setDoc(doc(ctx.firestore(),'trips/trip-a/locations/alice'),{expiresAt:Timestamp.fromMillis(1)}));
 await assertFails(getDoc(doc(env.authenticatedContext('bob').firestore(),'trips/trip-a/locations/alice')));
 await env.withSecurityRulesDisabled(async ctx=>updateDoc(doc(ctx.firestore(),'trips/trip-a'),{closed:true}));
 await assertFails(getDoc(doc(env.authenticatedContext('bob').firestore(),'trips/trip-a')));
});
test('processed media is member scoped and evidence files are restricted to sender and payer',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>{
  const db=ctx.firestore(),storage=ctx.storage();await setDoc(doc(db,'trips/trip-a/photos/processed'),{status:'ready',authorUid:'bob'});await setDoc(doc(db,'trips/trip-a/uploads/evidence-a'),{status:'ready',uid:'bob',payerUid:'alice',purpose:'repayment',billId:'bill-a'});await setDoc(doc(db,'trips/trip-a/members/chris'),{active:true,role:'member'});
  await uploadBytes(ref(storage,'photos/trip-a/processed/image'),new Uint8Array([1]),{contentType:'image/jpeg'});await uploadBytes(ref(storage,'evidence/trip-a/bill-a/evidence-a/file'),new Uint8Array([1]),{contentType:'application/pdf'});
 });
 await assertSucceeds(getBytes(ref(env.authenticatedContext('bob').storage(),'photos/trip-a/processed/image')));await assertFails(getBytes(ref(env.authenticatedContext('outsider').storage(),'photos/trip-a/processed/image')));
 await assertSucceeds(getBytes(ref(env.authenticatedContext('alice').storage(),'evidence/trip-a/bill-a/evidence-a/file')));await assertSucceeds(getBytes(ref(env.authenticatedContext('bob').storage(),'evidence/trip-a/bill-a/evidence-a/file')));await assertFails(getBytes(ref(env.authenticatedContext('chris').storage(),'evidence/trip-a/bill-a/evidence-a/file')));
 await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),'trips/trip-a/photos/processed'),{status:'deleted'}));await assertFails(getBytes(ref(env.authenticatedContext('bob').storage(),'photos/trip-a/processed/image')));
});
