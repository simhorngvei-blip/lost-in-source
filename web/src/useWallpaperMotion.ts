import {useEffect, type RefObject} from 'react';

/** Decorative motion only. Layout, focus and content visibility never depend on it. */
export function useWallpaperMotion(ref:RefObject<HTMLElement|null>) {
 useEffect(()=>{
  const scene=ref.current,root=scene?.parentElement;
  if(!scene||!root)return;
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  let frame=0;
  const paint=()=>{frame=0;scene.style.setProperty('--scroll-drift',`${media.matches?0:Math.min(28,scrollY*.035)}px`);};
  const scroll=()=>{if(!document.hidden&&!media.matches&&!frame)frame=requestAnimationFrame(paint);};
  const seen=new WeakSet<Element>();
  const observer=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting){if(!media.matches)entry.target.classList.add('wallpaper-enter');observer.unobserve(entry.target);}}},{threshold:.08});
  const scan=()=>{root.querySelectorAll('.page-heading,.panel,.chapter-grid,.workspace-footer,.photo-card,.recent-moments').forEach(el=>{if(seen.has(el))return;seen.add(el);if(el.getBoundingClientRect().top>=innerHeight)observer.observe(el);});root.querySelectorAll<HTMLElement>('.tabs,.day-picker').forEach(nav=>{const selected=nav.querySelector<HTMLElement>('[aria-current=page],[aria-pressed=true]');if(!selected)return;nav.style.setProperty('--tab-x',`${selected.offsetLeft}px`);nav.style.setProperty('--tab-width',`${selected.offsetWidth}px`);});};
  const mutation=new MutationObserver(scan);mutation.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-current','aria-pressed']});const resize=new ResizeObserver(scan);resize.observe(root);scan();
  const reset=()=>{cancelAnimationFrame(frame);frame=0;paint();if(media.matches)root.querySelectorAll('.wallpaper-enter').forEach(el=>el.classList.remove('wallpaper-enter'));};
  const visibility=()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0;}else reset();};
  addEventListener('scroll',scroll,{passive:true});media.addEventListener('change',reset);document.addEventListener('visibilitychange',visibility);paint();
  return()=>{cancelAnimationFrame(frame);removeEventListener('scroll',scroll);media.removeEventListener('change',reset);document.removeEventListener('visibilitychange',visibility);observer.disconnect();mutation.disconnect();resize.disconnect();};
 },[ref]);
}
