import {text,number,fail} from './shared.js';
export class PlacesClient{
 constructor(private readonly key:string,private readonly endpoint='https://places.googleapis.com'){}
 private async query(path:string,mask:string,body?:unknown):Promise<any>{
  if(!this.key)fail('failed-precondition','Places is not configured');let response:Response;
  try{response=await fetch(this.endpoint+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-Goog-Api-Key':this.key,'X-Goog-FieldMask':mask},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(5000)});}catch{fail('unavailable','Places is temporarily unavailable');}
  if(!response.ok)fail('unavailable','Places is temporarily unavailable');try{return await response.json();}catch{fail('unavailable','Places returned an invalid response');}
 }
 async nearby(origin:{latitude:number;longitude:number}){
  number(origin.latitude,-90,90);number(origin.longitude,-180,180);const result=await this.query('/v1/places:searchNearby','places.id,places.displayName,places.location,places.googleMapsUri,places.attributions',{includedTypes:['tourist_attraction','museum'],maxResultCount:20,rankPreference:'DISTANCE',locationRestriction:{circle:{center:origin,radius:1000}}});
  if(result.places!==undefined&&!Array.isArray(result.places))fail('unavailable','Invalid Places response');
  const places=(result.places??[]).slice(0,20).map((p:any)=>({id:text(p.id,200),name:text(p.displayName?.text??'',400,true),latitude:number(p.location?.latitude,-90,90),longitude:number(p.location?.longitude,-180,180),googleMapsUri:typeof p.googleMapsUri==='string'&&p.googleMapsUri.startsWith('https://')?p.googleMapsUri:'',attributions:(Array.isArray(p.attributions)?p.attributions:[]).slice(0,20).map((a:any)=>({provider:text(a.provider??'',200,true),providerUri:typeof a.providerUri==='string'&&a.providerUri.startsWith('https://')?a.providerUri:''}))}));
  return {places,provider:'Google Maps',storagePolicy:'display-only',fetchedAt:Date.now()};
 }
 async details(placeId:string){const result=await this.query(`/v1/places/${encodeURIComponent(text(placeId,200))}`,'id,location');if(result.id!==placeId)fail('unavailable','Place identity mismatch');return {id:placeId,latitude:number(result.location?.latitude,-90,90),longitude:number(result.location?.longitude,-180,180)};}
}
