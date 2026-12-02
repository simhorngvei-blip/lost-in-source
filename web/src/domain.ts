import {destinationPalette} from './destinationPalette';
import {destinationZone} from './destinationSky';
export type Place={name:string;country:string;lat:number|null;lon:number|null};
export type Entry={title:string;date:string;time:string;place:string;notes:string};
export type Row=Record<string,any>;
export const today=()=>new Date().toISOString().slice(0,10);
export const uid=()=>crypto.randomUUID();
export function money(minor:number,currency='MYR'){return new Intl.NumberFormat(undefined,{style:'currency',currency}).format(minor/100);}
export function minor(value:string){if(!/^\d+(?:\.\d{1,2})?$/.test(value.trim()))throw Error('Enter a non-negative amount with up to two decimal places.');const [whole,part='']=value.trim().split('.');const result=Number(whole)*100+Number(part.padEnd(2,'0'));if(!Number.isSafeInteger(result)||result>1e9)throw Error('Amount is too large.');return result;}
export function validateEntries(value:unknown):Entry[]{
 if(!Array.isArray(value)||!value.length||value.length>100)throw Error('The itinerary needs 1–100 activities.');
 return value.map(v=>{if(!v||typeof v!=='object'||Object.keys(v).some(k=>!['title','date','time','place','notes'].includes(k)))throw Error('Unexpected itinerary fields.');const e=v as Entry;
 if(typeof e.title!=='string'||!e.title.trim()||e.title.length>120||!/^\d{4}-\d{2}-\d{2}$/.test(e.date)||!Number.isFinite(Date.parse(e.date))||new Date(e.date).toISOString().slice(0,10)!==e.date||typeof e.time!=='string'||(e.time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time))||typeof e.place!=='string'||e.place.length>120||typeof e.notes!=='string'||e.notes.length>500)throw Error('Check activity names, dates and times.');return e;});
}
export function seasonAt(place:Place,date=new Date()){
 if(place.lat===null)return 'unknown';
 // Month at the destination's approximate local solar time. This is a seasonal
 // illustration, not weather or a legal/time-zone calculation.
 const lat=place.lat,zone=destinationZone(place),month=zone?Number(new Intl.DateTimeFormat('en',{timeZone:zone,month:'numeric'}).format(date))-1:new Date(date.getTime()+Math.round((place.lon??0)/15)*3600000).getUTCMonth();if(Math.abs(lat)<23.5)return 'tropical';
 const north=['winter','winter','spring','spring','spring','summer','summer','summer','autumn','autumn','autumn','winter'][month];
 if(lat>=0)return north;return ({winter:'summer',spring:'autumn',summer:'winter',autumn:'spring'} as Record<string,string>)[north];
}
const palettes={
 tokyo:{name:'City lights',ground:'#f0f1ef',paper:'#fffefa',ink:'#293b45',muted:'#647179',accent:'#47677a',soft:'#e5ebee',scene:'#293e4b',kind:'city'},
 desert:{name:'Sandstone & sky',ground:'#f5f0e5',paper:'#fffcf5',ink:'#3a3027',muted:'#776b5c',accent:'#91652b',soft:'#ebe0c5',scene:'#655144',kind:'pyramid'},
 coast:{name:'Salt air',ground:'#edf3ef',paper:'#fbfdf9',ink:'#263d38',muted:'#61766d',accent:'#2c7063',soft:'#dbe9df',scene:'#2b5b53',kind:'coast'},
 europe:{name:'Old streets, new stories',ground:'#f1eee7',paper:'#fffdf7',ink:'#3d4035',muted:'#6d7164',accent:'#626c42',soft:'#e7e9db',scene:'#454b39',kind:'town'},
 mountain:{name:'Alpine air',ground:'#edf1f2',paper:'#fafcfd',ink:'#293c46',muted:'#647782',accent:'#356b83',soft:'#dce7ec',scene:'#314c5a',kind:'mountain'}
};
export function themeFor(place:Place,date=new Date()){
 const text=(place.name+' '+place.country).toLowerCase(),season=seasonAt(place,date);
 const key=/tokyo|osaka|seoul|hong kong|singapore|shanghai|taipei|new york|dubai|abu dhabi|doha|kuala lumpur|london|bangkok/.test(text)?'tokyo':/egypt|cairo|giza|luxor/.test(text)?'desert':place.lat!==null&&Math.abs(place.lat)<24?'coast':/swiss|switzerland|iceland|norway|alps|queenstown|nepal/.test(text)?'mountain':'europe';
 const effect=key==='desert'?'sand':season==='winter'&&Math.abs(place.lat??0)>32?'snow':season==='spring'&&key==='tokyo'?'petals':season==='autumn'?'leaves':key==='tokyo'?'lights':'breeze';
 const local=destinationPalette(place,season);
 return {...palettes[key],key,season,effect,...local};
}
export function distance(a:{lat:number;lon:number},b:{lat:number;lon:number}){const rad=Math.PI/180,x=(b.lat-a.lat)*rad,y=(b.lon-a.lon)*rad,v=Math.sin(x/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(y/2)**2;return 6371000*2*Math.atan2(Math.sqrt(v),Math.sqrt(1-v));}
export const parseAI=(text:string)=>validateEntries(JSON.parse(text.trim().replace(/^```(?:json)?\s*/,'').replace(/\s*```$/,'')));
