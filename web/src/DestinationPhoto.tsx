import {useEffect,useState} from 'react';
import type {Place} from './domain';
import {photoFor,photoAt,resolvePhoto,type Photo} from './destinationPhotography';
export {photoFor} from './destinationPhotography';
export function useDestinationPhoto(place:Place){
 const key=JSON.stringify([place.name,place.country,place.lat,place.lon]);
 const [resolved,setResolved]=useState<{key:string;photo?:Photo}>();
 useEffect(()=>{let current=true;void resolvePhoto(place).then(photo=>{if(current)setResolved({key,photo});});return()=>{current=false;};},[key]);
 return photoFor(place)||(resolved?.key===key?resolved.photo:undefined);
}
export function DestinationPhoto({place,credit=false,eager=false,phase='day'}:{place:Place;credit?:boolean;eager?:boolean;phase?:string}) {
 const resolved=useDestinationPhoto(place),photo=photoAt(resolved,phase),[failed,setFailed]=useState('');
 const available=photo&&failed!==photo.src;
 return <div className={`destination-photo ${available?'has-photo':'photo-unavailable'}`}>
  {available?<img key={photo.src} src={photo.src} alt={photo.caption} loading={eager?'eager':'lazy'} decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(photo.src)}/>:<span className="photo-unavailable-note">Destination photograph unavailable</span>}
  {credit&&available&&<a className="photo-credit" href={photo.source||'/PHOTO_CREDITS.md'} target="_blank" rel="noreferrer" title={`${photo.caption} · resized and cropped`}>{photo.author} · {photo.license}</a>}
 </div>;
}
export function tripDates(start?:string,end?:string) {
 const format=(s:string)=>new Date(s+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short'});
 return start?`${format(start)}${end&&end!==start?' – '+format(end):''} ${start.slice(0,4)}`:'Dates to be decided';
}
