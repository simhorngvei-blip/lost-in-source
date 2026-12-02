import type {Place} from './domain';
import catalog from './destination-photos.json';
export type Photo={src:string;name:string;country?:string;author:string;license:string;licenseUrl?:string;source:string;caption:string;night?:Photo};
const photos=catalog as Record<string,Photo>;
const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function photoFor(place:Place):Photo|undefined {
 const key=normalize(place.name),photo=photos[key]||(key==='new york'?photos['new york city']:undefined);
 return photo?.country&&normalize(photo.country)===normalize(place.country)?photo:undefined;
}
export function photoAt(photo:Photo|undefined,phase:string){return phase==='night'&&photo?.night?photo.night:photo;}
export function nearbyArticle(point:{lat:number;lon:number}|undefined,place:Place){
 if(!point||!Number.isFinite(place.lat)||!Number.isFinite(place.lon))return false;
 const rad=Math.PI/180,h=Math.sin((point.lat-place.lat!)*rad/2)**2+Math.cos(point.lat*rad)*Math.cos(place.lat!*rad)*Math.sin((point.lon-place.lon!)*rad/2)**2;
 return 6371*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h))<25;
}
const requests=new Map<string,Promise<Photo|undefined>>();
const plain=(value:unknown)=>new DOMParser().parseFromString(String(value||''),'text/html').body.textContent?.trim()||'';
const safeURL=(value:string,hosts:string[])=>{try{const u=new URL(value);return u.protocol==='https:'&&hosts.includes(u.hostname);}catch{return false;}};
async function api(host:string,params:Record<string,string>){
 const response=await fetch(`https://${host}/w/api.php?`+new URLSearchParams({action:'query',format:'json',formatversion:'2',origin:'*',...params}),{signal:AbortSignal.timeout(6500),credentials:'omit',referrerPolicy:'no-referrer'});
 if(!response.ok)throw Error('Destination photography unavailable');return (await response.json()).query?.pages||[];
}
/** Only public place names and coordinates are sent. Never private trip data. */
export function resolvePhoto(place:Place):Promise<Photo|undefined>{
 const local=photoFor(place);if(local)return Promise.resolve(local);
 if(!Number.isFinite(place.lat)||!Number.isFinite(place.lon))return Promise.resolve(undefined);
 const key=JSON.stringify([place.name,place.country,place.lat,place.lon]);
 if(!requests.has(key))requests.set(key,(async()=>{
  const pages=await api('en.wikipedia.org',{prop:'pageimages|coordinates',titles:`${place.name}|${place.name}, ${place.country}`,redirects:'1',piprop:'name',pilicense:'free',coprimary:'primary'});
  for(const page of pages){
   if(!nearbyArticle(page.coordinates?.[0],place)||! /\.(jpe?g|webp|png)$/i.test(page.pageimage||'')||/montage|collage|map|flag|logo|coat.of.arms/i.test(page.pageimage))continue;
   const files=await api('commons.wikimedia.org',{prop:'imageinfo',titles:'File:'+page.pageimage,iiprop:'url|size|extmetadata',iiurlwidth:'1600'});
   const info=files[0]?.imageinfo?.[0],meta=info?.extmetadata,license=plain(meta?.LicenseShortName?.value);
   if(!info||! /^(CC BY(?:-SA)? (?:1\.0|2\.0|2\.5|3\.0|4\.0)|CC0(?: 1\.0)?|Public domain)$/i.test(license)||info.width<640||info.width/info.height<1.1)continue;
   const src=info.thumburl||info.url;if(!safeURL(src,['upload.wikimedia.org','thumb.wikimedia.org'])||!safeURL(info.descriptionurl,['commons.wikimedia.org']))continue;
   return {src,name:place.name,country:place.country,caption:page.title,author:plain(meta.Artist?.value)||'Wikimedia Commons',license,source:info.descriptionurl};
  }
  return undefined;
 })().catch(()=>{requests.delete(key);return undefined;}));
 return requests.get(key)!;
}
