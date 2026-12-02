const missing='I could not find a reliable answer in the selected text. Review the document or ask a more specific question.';
const stop=new Set('a an the is are was were be been my our your their it its of in on at to for from by with what which who when where how much many called does do can please tell me about'.split(' '));
export async function answerFromContext(question:string,context:string,infer:(question:string,context:string)=>Promise<{answer:string;score:number}>):Promise<string>{
 if(!question.trim())throw Error('Enter a question about your document or itinerary.');
 if(question.length>1000||context.length>22000)throw Error('Use a shorter question or document excerpt.');
 if(!context.trim())return 'Choose a document or add an itinerary before asking a question.';
 const terms=[...new Set(question.toLowerCase().match(/[a-z0-9]{3,}/g)||[])].filter(t=>!stop.has(t));
 const chunks:{text:string;relevance:number}[]=[];
 // Overlap keeps answers crossing a model window intact. Rank before inference so
 // long documents are not silently truncated to their first page.
 for(let start=0;start<context.length;start+=900){const text=context.slice(start,start+1200),lower=text.toLowerCase();chunks.push({text,relevance:terms.filter(t=>lower.includes(t)).length});}
 const candidates=chunks.filter(c=>c.relevance>0).sort((a,b)=>b.relevance-a.relevance).slice(0,3);
 let best:{answer:string;score:number;source:string}|undefined;
 for(const chunk of candidates){
  const result=await infer(question,chunk.text),decoded=result.answer.trim();
  let answer=decoded;
  if(decoded&&!chunk.text.includes(decoded)){
   // WordPiece decoding inserts spaces around punctuation (e.g. "15 : 00").
   // Locate its characters in the source and return the original source span.
   const positions:number[]=[];let compact='';
   for(let i=0;i<chunk.text.length;i++)if(!/\s/.test(chunk.text[i])){compact+=chunk.text[i];positions.push(i);}
   const needle=decoded.replace(/\s/g,''),start=compact.indexOf(needle);
   answer=needle&&start>=0?chunk.text.slice(positions[start],positions[start+needle.length-1]+1):'';
  }
  // This is extractive QA, never a generated claim: require an exact quotation.
  if(answer&&chunk.text.includes(answer)&&Number.isFinite(result.score)&&result.score>=0.15&&(!best||result.score>best.score))best={...result,answer,source:chunk.text};
 }
 if(!best)return missing;
 const position=best.source.indexOf(best.answer),source=best.source.slice(Math.max(0,position-100),Math.min(best.source.length,position+best.answer.length+180)).trim();
 return `${best.answer}\n\nSource: ${source}\n\nExtracted locally from your selected text. Check the source before relying on it.`;
}
export function receiptItems(text:string):{name:string;amount:string;quantity:number}[]{
 const items:{name:string;amount:string;quantity:number}[]=[];
 for(const raw of text.split(/\r?\n/)){
  const line=raw.trim();
  if(/\b(?:total|subtotal|tax|vat|gst|sst|service|charge|change|cash|visa|mastercard|card|paid|balance|discount|refund|tip|amount|tendered)\b/i.test(line))continue;
  const match=line.match(/^(.+?)\s+(?:(?:MYR|RM|USD|EUR|GBP|ZAR|R|\$)\s*)?(\d{1,6}[.,]\d{2})\s*$/i);
  if(!match||/[-\d]\s*$/.test(match[1]))continue;
  let name=match[1].trim(),quantity=1;
  const count=name.match(/^(\d{1,3})\s*[xX×]\s*(.+)$/);
  if(count){quantity=Number(count[1]);name=count[2].trim();}
  if(!/[A-Za-z]/.test(name)||quantity<1||quantity>1000)continue;
  items.push({name:name.slice(0,120),amount:match[2].replace(',','.'),quantity});
  if(items.length===100)break;
 }
 return items;
}
