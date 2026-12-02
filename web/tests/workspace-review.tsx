// Developer-only composition. Production Vite entry is index.html.
// Browser QA intercepts Firebase/hooks with explicit sample fixtures; never shipped.
import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {TripCard} from '../src/TripCard';
import {TripOverview} from '../src/TripOverview';
import {PhotosPage} from '../src/PhotosPage';
import {PlanPage,ChatPage} from '../src/PlanChat';
import {MapPage} from '../src/MapPage';
import {Essentials} from '../src/Essentials';
import {MoneyPage} from '../src/MoneyPage';
import {DestinationScene} from '../src/DestinationScene';
import {Button,Modal} from '../src/ui';
import {themeFor,type Place} from '../src/domain';
import '../src/style.css';
import '../src/journal.css';
import '../src/journey-design.css';
const members=[{id:'review',displayName:'Alex',role:'owner',active:true},{id:'review-2',displayName:'Mei',role:'member',active:true},{id:'review-3',displayName:'Sam',role:'member',active:true}];
const readiness=[{id:'review',status:'ready'}];
const entries=[{title:'Coffee and a slow start',date:'2026-04-15',time:'09:00',place:'Asakusa',notes:'Meet outside the station.'},{title:'A walk through the old streets',date:'2026-04-15',time:'11:30',place:'Asakusa',notes:'Leave some room for a detour.'},{title:'Dinner with everyone',date:'2026-04-15',time:'19:00',place:'Shinjuku',notes:'Pick a place together.'}];
const messages=[{id:'m1',authorUid:'review-2',text:'Shall we take the morning slowly and explore Asakusa?',allowCloud:true},{id:'m2',authorUid:'review',text:'Yes! Coffee first, then we can walk together.',allowCloud:true}];
function Review(){const [page,setPage]=useState('Overview'),[night,setNight]=useState(false),[invite,setInvite]=useState(false),[notice,setNotice]=useState('');const joburg=new URLSearchParams(location.search).get('place')==='johannesburg',place:Place=joburg?{name:'Johannesburg',country:'South Africa',lat:-26.2041,lon:28.0473}:{name:'Tokyo',country:'Japan',lat:35.68,lon:139.69},now=new Date(joburg?`2026-12-02T${night?'20':'10'}:00:00Z`:`2026-04-15T${night?'15':'03'}:00:00Z`),theme=themeFor(place,now),trip={id:'review-trip',title:'Lost In '+place.name,startDate:joburg?'2026-12-02':'2026-04-15',endDate:joburg?'2026-12-16':'2026-04-20'};
const run=(f:()=>Promise<void>)=>{void f().catch(e=>setNotice(e.message));};return <div className={`workspace theme-${theme.key} page-${page.toLowerCase()}`} style={Object.fromEntries(Object.entries(theme).filter(([k])=>['ground','paper','ink','muted','accent','soft','scene'].includes(k)).map(([k,v])=>['--'+k,v])) as React.CSSProperties}><DestinationScene place={place} now={now}/><aside className="sidebar"><a href="/" className="wordmark">Lost In<span>{place.name}</span></a><p className="fine">Local UI verification · sample trip</p><nav>{['Overview','Library','Itinerary','Photos','Chat','Map','Money','Essentials'].map(p=><button key={p} aria-current={page===p?'page':undefined} onClick={()=>setPage(p)}>{p}</button>)}</nav><div className="sidebar-bottom"><Button kind="secondary" onClick={()=>setNight(!night)}>{night?'Preview daytime':'Preview night'}</Button></div></aside><main className="workspace-main"><header className="workspace-top"><span>Sample trip / {page}</span><a href="/">Back to website</a></header><label className="review-mobile-nav">Review page <select value={page} onChange={e=>setPage(e.target.value)}>{['Overview','Library','Itinerary','Photos','Chat','Map','Money','Essentials'].map(p=><option key={p}>{p}</option>)}</select></label>{notice&&<p role="status">{notice}</p>}
{page==='Library'&&<div className="trip-library"><TripCard trip={trip} place={place} open={()=>setPage('Overview')}/></div>}
{page==='Overview'&&<TripOverview trip={trip} place={place} members={members} readiness={readiness} messages={messages} entries={entries} owner invite={()=>setInvite(true)} download={()=>setNotice('UI verification only: download action reached.')} go={setPage}/>}
{page==='Itinerary'&&<PlanPage tripId={trip.id} entries={entries} version={1} owner run={run} startDate={trip.startDate}/>}
{page==='Photos'&&<PhotosPage tripId={trip.id} owner run={run}/>}
{page==='Chat'&&<ChatPage tripId={trip.id} messages={messages} members={members} owner version={1} run={run}/>}
{page==='Map'&&<MapPage tripId={trip.id} place={place} members={members} run={run}/>}
{page==='Money'&&<MoneyPage tripId={trip.id} members={members} run={run}/>}
{page==='Essentials'&&<Essentials tripId={trip.id} members={members} readiness={readiness} entries={entries} run={run}/>}
<footer className="workspace-footer">Local fixtures for visual verification only. These are production components; this page is excluded from the production build.</footer></main>{invite&&<Modal title="One more for the adventure." close={()=>setInvite(false)}><p>Local dialog review. No invitation is created or sent.</p><Button onClick={()=>setInvite(false)}>Back to the trip</Button></Modal>}</div>}
createRoot(document.getElementById('root')!).render(<Review/>);
