import {reviewedPlanningText} from './privacy';
export async function generateReviewedDraft(text:string,generate:(model:string,prompt:string)=>Promise<string>,primary='gemini-3.5-flash-lite'){
 const reviewed=reviewedPlanningText(text),prompt=`Create a DRAFT itinerary from the following reviewed planning facts. No bookings or opening hours may be invented. Return a JSON array of objects with only title, date (YYYY-MM-DD), time (HH:mm or empty), place, notes, all strings.\n${reviewed}`;
 const unavailable=(cause:unknown)=>new Error('Cloud planning could not complete. Try again shortly. Your confirmed itinerary has not changed.',{cause});
 try{return await generate(primary,prompt);}catch(e:any){
  // A single free-tier cloud fallback for transient provider demand failures.
  // This helper is never used by the on-device/private assistant.
  if(!/\[(?:429|5\d\d)(?:\s|\])|high demand|RESOURCE_EXHAUSTED|timeout/i.test(String(e?.message)))throw unavailable(e);
  try{return await generate(primary==='gemini-3.5-flash-lite'?'gemini-3.8-flash':'gemini-3.5-flash-lite',prompt);}catch(error){throw unavailable(error);}
 }
}
