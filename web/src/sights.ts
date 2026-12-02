export type Attraction={id:string;name:string;lat:number;lon:number;type:string;url:string;source:string};
export async function discoverPlaces(lat:number,lon:number,request:typeof fetch=fetch):Promise<Attraction[]>{
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw Error('Choose a valid map area.');
 try{
  const q=`[out:json][timeout:6];nwr(around:4000,${lat.toFixed(4)},${lon.toFixed(4)})[tourism~"attraction|museum|viewpoint|artwork"];out center 45;`;
  const r=await request('https://overpass.private.coffee/api/interpreter?data='+encodeURIComponent(q),{signal:AbortSignal.timeout(8000),referrerPolicy:'no-referrer'});if(!r.ok)throw Error('Unavailable');const data=await r.json();
  return data.elements.filter((e:any)=>e.tags?.name).slice(0,45).map((e:any)=>({id:`${e.type}/${e.id}`,name:String(e.tags.name).slice(0,300),lat:e.lat??e.center?.lat,lon:e.lon??e.center?.lon,type:e.tags.tourism,url:`https://www.openstreetmap.org/${e.type}/${e.id}`,source:'OpenStreetMap'})).filter(valid);
 }catch{
  // A public encyclopaedia fallback keeps discovery useful when Overpass is busy.
  // These are explicitly labelled nearby places, not verified tourist attractions.
  const q=new URLSearchParams({action:'query',list:'geosearch',gscoord:`${lat.toFixed(4)}|${lon.toFixed(4)}`,gsradius:'4000',gslimit:'40',format:'json',origin:'*'});
  const r=await request('https://en.wikipedia.org/w/api.php?'+q,{signal:AbortSignal.timeout(10000),referrerPolicy:'no-referrer'});if(!r.ok)throw Error('Nearby places are unavailable. Try again shortly.');const data=await r.json();
  if(!Array.isArray(data.query?.geosearch))throw Error('Nearby places are unavailable.');
  return data.query.geosearch.map((p:any)=>({id:`wikipedia-${p.pageid}`,name:String(p.title).slice(0,300),lat:p.lat,lon:p.lon,type:'Nearby place · Wikipedia',url:`https://en.wikipedia.org/?curid=${Number(p.pageid)}`,source:'Wikipedia'})).filter(valid);
 }
}
function valid(p:Attraction){return Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;}
