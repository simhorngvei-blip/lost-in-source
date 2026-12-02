import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {themeFor,type Place} from './domain';
import {skyAt} from './destinationSky';
import {DestinationPhoto} from './DestinationPhoto';
import {BackgroundGradientAnimation} from './BackgroundGradientAnimation';
import {useWallpaperMotion} from './useWallpaperMotion';
import './destination-scene.css';
export function DestinationScene({place,timezone,now:previewNow}:{place:Place;timezone?:string;now?:Date}){
 const scene=useRef<HTMLElement>(null);useWallpaperMotion(scene);
 const [now,setNow]=useState(()=>new Date()),[visible,setVisible]=useState(()=>!document.hidden);
 useEffect(()=>{let timer:ReturnType<typeof setInterval>|undefined;const sync=()=>{clearInterval(timer);setVisible(!document.hidden);if(!document.hidden){setNow(new Date());timer=setInterval(()=>setNow(new Date()),60000);}};sync();document.addEventListener('visibilitychange',sync);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',sync);};},[]);
 const instant=previewNow||now,sky=skyAt(place,instant,timezone),theme=themeFor(place,instant);
 const colors={'--destination-sky':theme.sky,'--destination-horizon':theme.horizon,'--petal':theme.petal,'--destination-accent':theme.accent} as CSSProperties;
 return <section ref={scene} className="destination-scene photographic-scene" style={colors} data-culture={theme.culture} data-season={theme.season} data-effect={theme.effect} data-phase={sky.phase} data-kind={theme.kind} data-motion={visible?'on':'off'} aria-hidden="true" data-local-time={sky.time||undefined}>
  <div className="destination-wallpaper"><DestinationPhoto place={place} phase={sky.phase} eager/></div>
  <div className="destination-light-wash"/>
  <BackgroundGradientAnimation/>
  {['petals','snow','leaves'].includes(theme.effect)&&<div className={`destination-particles particles-${theme.effect}`}>{Array.from({length:6},(_,i)=><i key={i} style={{'--i':i,'--x':`${(i*37+9)%100}%`,'--delay':`${-i*2.3}s`,'--duration':`${28+i%5*4}s`} as CSSProperties}/>)}</div>}
 </section>;
}
