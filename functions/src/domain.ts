export type Membership={active:boolean;role:string};
export type PlanEntry={title:string;date:string;time:string;place:string;notes:string};
export type BillItem={id:string;totalMinor:number;portions:Record<string,number>};
export function requireMember(member:Membership|undefined,owner=false):void {
  if (!member?.active) throw new Error('Active membership required');
  if (owner && member.role!=='owner') throw new Error('Trip owner required');
}
export function validatePlan(value:unknown):PlanEntry[] {
  if (!Array.isArray(value)||value.length===0||value.length>100) throw new Error('Plan must contain 1 to 100 entries');
  const keys=['title','date','time','place','notes'];
  return value.map(raw=>{
    if (!raw||typeof raw!=='object'||Object.keys(raw).some(k=>!keys.includes(k))) throw new Error('Unexpected plan field');
    for (const key of keys) if (typeof raw[key]!=='string') throw new Error('Invalid plan field');
    if (!raw.title.trim()||raw.title.length>120||raw.place.length>200||raw.notes.length>2000) throw new Error('Invalid plan field length');
    const date=new Date(raw.date+'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw.date)||!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==raw.date) throw new Error('Invalid date');
    if (raw.time!==''&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(raw.time)) throw new Error('Invalid time');
    return {title:raw.title,date:raw.date,time:raw.time,place:raw.place,notes:raw.notes};
  });
}
export function calculateShares(items:BillItem[],serviceMinor=0):Record<string,number> {
  const validMoney=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=1_000_000_000_000;
  if (!Array.isArray(items)||!items.length||items.length>200||!validMoney(serviceMinor)) throw new Error('Invalid bill');
  const totals=new Map<string,number>(); const ids=new Set<string>();
  function allocate(amount:number,weights:Map<string,number>):Map<string,number> {
    const denominator=[...weights.values()].reduce((a,b)=>a+BigInt(b),0n);
    if(denominator===0n){if(amount!==0)throw new Error('Unclaimed portions');return new Map([...weights.keys()].map(k=>[k,0]));}
    const parts=[...weights].map(([uid,weight])=>{
      const numerator=BigInt(amount)*BigInt(weight);
      return {uid,base:Number(numerator/denominator),remainder:numerator%denominator};
    });
    let left=amount-parts.reduce((a,p)=>a+p.base,0);
    parts.sort((a,b)=>a.remainder===b.remainder?(a.uid<b.uid?-1:a.uid>b.uid?1:0):(a.remainder>b.remainder?-1:1));
    for(const p of parts)if(left>0){p.base++;left--;}
    return new Map(parts.map(p=>[p.uid,p.base]));
  }
  for(const item of items){
    if(!item||typeof item.id!=='string'||!item.id||ids.has(item.id))throw new Error('Invalid or duplicate item');
    ids.add(item.id);
    if(!validMoney(item.totalMinor)||!item.portions||typeof item.portions!=='object')throw new Error('Invalid bill item');
    const portions=Object.entries(item.portions);
    if(!portions.length||portions.some(([uid,v])=>!uid||!Number.isSafeInteger(v)||v<=0||v>10000))throw new Error('Unclaimed or invalid portions');
    for(const [uid,amount]of allocate(item.totalMinor,new Map(portions)))totals.set(uid,(totals.get(uid)??0)+amount);
  }
  const subtotal=[...totals.values()].reduce((a,b)=>a+b,0);
  if(!validMoney(subtotal)||!validMoney(subtotal+serviceMinor))throw new Error('Bill total too large');
  const charges=allocate(serviceMinor,totals);
  return Object.fromEntries([...totals].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([uid,n])=>[uid,n+(charges.get(uid)??0)]));
}
