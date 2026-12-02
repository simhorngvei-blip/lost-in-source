import {useEffect,type RefObject} from 'react';

/** Native scrolling stays native. Only offscreen decoration is animated. */
export function useJourneyMotion(ref:RefObject<HTMLElement|null>){
 useEffect(()=>{
  const root=ref.current;if(!root)return;
  const media=matchMedia('(prefers-reduced-motion: reduce)');let frame=0;
  const reveal=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('journey-revealed');reveal.unobserve(e.target);}}),{threshold:.12});
  root.querySelectorAll('[data-reveal]').forEach(el=>reveal.observe(el));
  const paint=()=>{frame=0;if(media.matches||document.hidden)return;root.querySelectorAll<HTMLElement>('[data-parallax]').forEach(el=>{const r=el.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)return;const p=Math.max(-1,Math.min(1,(innerHeight/2-r.top-r.height/2)/innerHeight));el.style.setProperty('--travel',`${p*28}px`);el.style.setProperty('--unfurl',`${p*-4}deg`);});};
  const scroll=()=>{if(!frame&&!media.matches&&!document.hidden)frame=requestAnimationFrame(paint);};
  const reset=()=>{cancelAnimationFrame(frame);frame=0;root.querySelectorAll<HTMLElement>('[data-parallax]').forEach(el=>{el.style.setProperty('--travel','0px');el.style.setProperty('--unfurl','0deg');});scroll();};
  addEventListener('scroll',scroll,{passive:true});addEventListener('resize',scroll);media.addEventListener('change',reset);document.addEventListener('visibilitychange',reset);paint();
  return()=>{cancelAnimationFrame(frame);reveal.disconnect();removeEventListener('scroll',scroll);removeEventListener('resize',scroll);media.removeEventListener('change',reset);document.removeEventListener('visibilitychange',reset);};
 },[ref]);
}
