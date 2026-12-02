import {useRef,useState} from 'react';
import {ArrowUpRight,ArrowRight,ArrowLeft,MapPin,Compass,Camera,MessagesSquare,ShieldCheck,Play} from 'lucide-react';
import {useJourneyMotion} from './useJourneyMotion';
import {DestinationPhoto} from './DestinationPhoto';
import {Button} from './ui';
import type {Place} from './domain';

const destinations:Place[]=[
 {name:'Kyoto',country:'Japan',lat:35.0116,lon:135.7681},
 {name:'Giza',country:'Egypt',lat:30.0131,lon:31.2089},
 {name:'Cape Town',country:'South Africa',lat:-33.9249,lon:18.4241}
];
export function Welcome({start,account,choose,signedIn}:{start:()=>void;account:()=>void;choose:(p:Place)=>void;signedIn:boolean}) {
 const root=useRef<HTMLDivElement>(null),[active,setActive]=useState(0);useJourneyMotion(root);
 const destination=destinations[active];
 return <div ref={root} className="welcome-page journey-edition">
  <header className="welcome-nav"><a className="journal-logo" href="/">Lost In<span aria-hidden="true">↗</span></a><nav aria-label="Main navigation"><a href="#together">Better together</a><button className="text-button" onClick={start}><Play size={15}/>Choose a destination</button><a href="#destinations">Find your somewhere</a></nav><button className="text-button" onClick={account}>{signedIn?'My trips':'Sign in'}<ArrowUpRight size={17}/></button></header>
  <main>
   <section className="welcome-hero">
    <div className="welcome-copy"><p className="eyebrow">For the trips that become stories.</p><h1>A little lost.<br/><em>A lot together.</em></h1><p>Get the trip out of the group chat.<br/>Bring your people, your plans and your memories into one happy place.</p><Button onClick={start}><Play size={18}/>Find your next adventure<ArrowUpRight size={19}/></Button><span className="journey-caption">Watch the destinations flip. Pick your next chapter.</span><button className="welcome-return" onClick={account}>Already part of a trip? Come on in <ArrowRight size={16}/></button></div>
    <div className="hero-deck" aria-label="Destination postcards" aria-roledescription="carousel" onKeyDown={e=>{if(e.key==='ArrowRight'){e.preventDefault();setActive((active+1)%destinations.length);}if(e.key==='ArrowLeft'){e.preventDefault();setActive((active+destinations.length-1)%destinations.length);}}}>
     <div className="deck-back deck-back-one" aria-hidden="true"/><div className="deck-back deck-back-two" aria-hidden="true"/>
     <div className="welcome-postcard" data-parallax key={destination.name}><DestinationPhoto place={destination} eager credit/><div className="postcard-title"><MapPin size={16}/><span>Somewhere in<br/><strong>{destination.name}, {destination.country}</strong></span></div><span className="postcard-note">Wish you were here.<br/>Bring everyone.</span></div>
     <div className="hero-deck-controls"><button className="icon-button" aria-label="Previous destination" onClick={()=>setActive((active+destinations.length-1)%destinations.length)}><ArrowLeft size={19}/></button><div className="deck-tabs" aria-label="Preview a destination">{destinations.map((p,i)=><button key={p.name} aria-pressed={active===i} onClick={()=>setActive(i)}>{p.name}</button>)}</div><button className="icon-button" aria-label="Next destination" onClick={()=>setActive((active+1)%destinations.length)}><ArrowRight size={19}/></button></div>
     <span className="sr-only" aria-live="polite">Showing {destination.name}, {destination.country}</span>
    </div>
   </section>
   <section className="together-strip" id="together" data-reveal><h2>Less organising.<br/><em>More being there.</em></h2><div data-reveal><MessagesSquare size={23}/><h3>One plan. All your people.</h3><p>Talk it through, turn the decisions into an itinerary, and keep everyone in the loop.</p></div><div data-reveal><Camera size={23}/><h3>Everyone’s point of view.</h3><p>A shared camera roll for the big views, the small detours and everything in between.</p></div><div data-reveal><ShieldCheck size={23}/><h3>Your essentials, close by.</h3><p>Keep documents privately on your device and save your itinerary for the way there.</p></div></section>
   <section className="welcome-destinations" id="destinations" data-reveal><header><div><p className="eyebrow">The world is still out there.</p><h2>Find your somewhere.</h2></div><button className="text-button" onClick={start}>Explore destinations<ArrowUpRight size={17}/></button></header><div className="destination-picks">{destinations.map((p,i)=><button data-parallax key={p.name} onClick={()=>choose(p)}><div className="pick-photo"><DestinationPhoto place={p}/><span>{['Slow mornings & old streets','Big skies & ancient wonders','Ocean air & mountain days'][i]}</span></div><div className="pick-caption"><span><strong>{p.name}</strong><small>{p.country}</small></span><ArrowUpRight size={24}/></div></button>)}</div></section>
  </main><footer className="welcome-footer"><a className="journal-logo" href="/">Lost In<span>↗</span></a><p>Good trips. Better together.</p><a href="/PHOTO_CREDITS.md">Photography credits</a><button className="text-button" onClick={start}><Compass size={17}/>Let’s go somewhere</button></footer>
 </div>;
}
