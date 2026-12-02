// Conservative preflight, in addition to explicit author consent and organiser review.
// This detects common patterns; it cannot prove that arbitrary free text is non-private.
export function reviewedPlanningText(text:string){
 if(typeof text!=='string'||!text.trim()||text.length>10000)throw Error('Review up to 10,000 characters of planning facts.');
 const sensitive=[/\b(passport|identity card|national id|document number|booking reference|reservation code|credit card|bank account)\b/i,/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,/\b\d{6}-\d{2}-\d{4}\b/,/\b(?:\d[ -]?){13,19}\b/,/data:[^;]+;base64,|%PDF-|file:\/\/|eyJ[A-Za-z0-9_-]{20,}/];
 if(sensitive.some(p=>p.test(text)))throw Error('Possible private details detected. Remove identity, booking, contact or payment details from the planning messages, then review them again.');
 return text.trim();
}
