import { Welcome } from './Welcome';
import { TripOverview } from './TripOverview';
import { TripCard } from './TripCard';
import { DestinationPhoto, tripDates } from './DestinationPhoto';
import { OfflineTrip, cachedTrips } from './OfflineTrip';
import React, { useEffect, useState, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, signOut, updateProfile, reauthenticateWithCredential, EmailAuthProvider } from 'firebase/auth';
import { Compass, CalendarDays, Camera, MessagesSquare, Map, Wallet, ShieldCheck, Settings, ArrowUpRight, ArrowLeft, Plus, LogOut, Menu, X, Users, Copy, Check, Bell, CloudOff } from 'lucide-react';
import { auth, call } from './firebase';
import { useUser, useTrips, useDoc, useRows, orderBy, where } from './hooks';
import { today, themeFor, type Row, type Place, type Entry } from './domain';
import { Button, Field, Modal, Empty, Section, Avatar, ToastLayer, ActionBusyContext } from './ui';
import { Atmosphere, Landmark } from './Atmosphere';
import { DestinationScene } from './DestinationScene';
import { destinationZone } from './destinationSky';
import { PlanPage, ChatPage, Itinerary } from './PlanChat';
import { PhotosPage, RecentMoments } from './PhotosPage';
import { MoneyPage } from './MoneyPage';
import { Essentials } from './Essentials';
const MapPage = lazy(() => import('./MapPage').then(m => ({ default: m.MapPage })));
import { clearVault } from './storage';
import {NotificationSettings,disablePush} from './notifications';
import {AccountDeletion} from './AccountDeletion';
import './style.css';
import './journal.css';
type Run = (fn: () => Promise<void>) => void;
const fallback: Place = { name: 'Somewhere new', country: 'Your next chapter', lat: null, lon: null };
const nav = [['Overview', Compass], ['Itinerary', CalendarDays], ['Photos', Camera], ['Chat', MessagesSquare], ['Map', Map], ['Money', Wallet], ['Essentials', ShieldCheck], ['Settings', Settings]] as const;
function App() {
    const user = useUser(), { trips, error: tripsError } = useTrips(user), [phase, setPhase] = useState(new URLSearchParams(location.search).has('local') ? 'local' : new URLSearchParams(location.search).has('trip') ? 'workspace' : new URLSearchParams(location.search).has('invite') ? 'library' : 'home'), [destination, setDestination] = useState<Place | null>(null), [tripId, setTripId] = useState(new URLSearchParams(location.search).get('trip') || ''), [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState(''), [offline, setOffline] = useState(!navigator.onLine), [savedPlan, setSavedPlan] = useState<Row | null>(null);
    const run: Run = async (fn) => { if (busy)
        return; setBusy(true); setError(''); setNotice(''); try {
        await fn();
    }
    catch (e: any) {
        setError(friendlyError(e));
    }
    finally {
        setBusy(false);
    } };
    useEffect(() => { const update = () => setOffline(!navigator.onLine); addEventListener('online', update); addEventListener('offline', update); return () => { removeEventListener('online', update); removeEventListener('offline', update); }; }, []);
    useEffect(() => {
        const message = (e: MessageEvent) => {
            if (e.origin !== location.origin || e.source !== (document.querySelector('#opening') as HTMLIFrameElement)?.contentWindow)
                return;
            if (e.data?.type === 'lost-in:destination') {
                const d = e.data.destination;
                if (!d || typeof d.name !== 'string' || typeof d.country !== 'string' || d.name.length > 120 || d.country.length > 120)
                    return;
                setDestination({ name: d.name, country: d.country, lat: Number.isFinite(d.lat) ? d.lat : null, lon: Number.isFinite(d.lon) ? d.lon : null });
                setPhase('create');
            }
            if (e.data?.type === 'lost-in:open-trips')
                setPhase('library');
        };
        addEventListener('message', message);
        return () => removeEventListener('message', message);
    }, []);
    useEffect(() => { const url = new URL(location.href); if ((phase === 'workspace' || phase === 'local') && tripId) {
        url.searchParams.set('trip', tripId);
        if (phase === 'local')
            url.searchParams.set('local', '1');
        else
            url.searchParams.delete('local');
    }
    else if (phase !== 'create') {
        url.searchParams.delete('trip');
        url.searchParams.delete('view');
        url.searchParams.delete('local');
    } history.replaceState(null, '', url); }, [phase, tripId]);
    const open = (id: string) => { setTripId(id); setPhase('workspace'); };
    useEffect(()=>{if(phase!=='workspace')document.title=phase==='library'?'Your trips | Lost In':phase==='local'?'Saved travel folder | Lost In':'Lost In - Your next chapter';},[phase]);
    const leave = () => { setTripId(''); setPhase('library'); };
    const body = phase === 'home' ? <Welcome signedIn={!!user} start={() => setPhase('intro')} account={() => setPhase('library')} choose={p => { setDestination(p); setPhase('create'); }}/> : phase === 'intro' ? <div className="opening-wrap"><header className="journey-toolbar"><button className="text-button" onClick={() => setPhase('home')}><ArrowLeft size={17}/>Back to homepage</button><span>The journey begins with your people.</span><button className="text-button" onClick={() => setPhase('library')}>{user ? 'My trips' : 'Sign in'}<ArrowUpRight size={15}/></button></header><iframe id="opening" title="Choose your next adventure" src="/intro/journey/index.html"/></div> : user === undefined ? <div className="boot">Finding your chapter…</div> : !user ? <AuthPage run={run} back={() => setPhase('home')}/> : (phase === 'local' || (phase === 'workspace' && offline)) ? <OfflineTrip tripId={tripId} back={leave} run={run}/> : phase === 'workspace' ? <Workspace key={tripId} tripId={tripId} run={run} leave={leave} newTrip={() => { setDestination(null); setPhase('intro'); }} setNotice={setNotice}/> : <Library trips={trips} error={tripsError} userName={user.displayName || user.email?.split('@')[0] || 'Traveller'} open={open} newTrip={() => { setDestination(null); setPhase('intro'); }} run={run} openSaved={setSavedPlan} openLocal={id => { setTripId(id); setPhase('local'); }}/>;
    return <ActionBusyContext.Provider value={busy}>{body}{phase === 'create' && user && destination && <CreateTrip place={destination} run={run} close={() => setPhase('library')} created={open}/>}<ToastLayer><div className="global-messages" aria-live="polite">{offline && <div className="connection-note"><CloudOff size={16}/>You’re offline. Downloaded itineraries and this browser’s private documents remain available.</div>}{busy && <div className="busy" role="status"><i />Saving your chapter…</div>}{error && <div className="error-toast" role="alert"><span>{error}</span><button aria-label="Dismiss error" onClick={() => setError('')}><X size={16}/></button></div>}{notice && <div className="success-toast">{notice}<button aria-label="Dismiss notification" onClick={() => setNotice('')}><X size={16}/></button></div>}</div></ToastLayer>{savedPlan && <Modal title="Your saved itinerary" close={() => setSavedPlan(null)}><p className="fine">Version {savedPlan.version} · saved {new Date(savedPlan.downloadedAt).toLocaleString()}. This is the downloaded version.</p><Itinerary entries={savedPlan.entries}/></Modal>}</ActionBusyContext.Provider>;
}
function friendlyError(e: any) { const code = String(e?.code || ''); if (code.startsWith('AI/'))
    return 'Cloud planning could not complete. Please try again shortly. Your confirmed itinerary has not changed.'; if (code.includes('wrong-password') || code.includes('invalid-credential') || code.includes('user-not-found'))
    return 'Check your email and password, then try again.'; if (code.includes('email-already-in-use'))
    return 'That email already has an account. Sign in or reset your password.'; if (code.includes('too-many-requests'))
    return 'Too many attempts. Please wait a moment before trying again.'; if (code.includes('permission-denied'))
    return 'Your access changed or this action is reserved for the organiser. Refresh your trip.'; if (code.includes('app-check') || code.includes('unauthenticated'))
    return 'Website verification could not complete. Sign in again and allow the verification service in your browser.'; if (code.includes('aborted'))
    return 'The group changed this information. Review the latest version and try again.'; return String(e?.message || 'This action could not complete. Please check your connection and try again.').replace(/^Firebase: /, '').slice(0, 350); }
function AuthPage({ run, back }: {
    run: Run;
    back: () => void;
}) { const [mode, setMode] = useState('signin'), [sent, setSent] = useState(false); return <main className="auth-page"><button className="text-button auth-back" onClick={back}><ArrowLeft size={17}/>Back to the adventure</button><section className="auth-story"><a className="wordmark" href="/">Lost In<span>_____</span></a><h1>Good trips.<br />Better together.</h1><p>The plans, the people, and everything you’ll want to remember.</p><DestinationPhoto place={{ name: 'Kyoto', country: 'Japan', lat: 35, lon: 135 }} eager credit/></section><section className="auth-form"><p className="muted">Your next chapter</p><h2>{mode === 'register' ? 'Make yourself at home.' : mode === 'reset' ? 'A fresh start.' : 'Pick up where you left off.'}</h2><form onSubmit={e => { e.preventDefault(); const d = new FormData(e.currentTarget); run(async () => { const email = String(d.get('email')), password = String(d.get('password')); if (mode === 'reset') {
    await sendPasswordResetEmail(auth, email);
    setSent(true);
    return;
} if (mode === 'register') {
    const r = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(r.user, { displayName: String(d.get('name')).trim() });
}
else
    await signInWithEmailAndPassword(auth, email, password); }); }}>{mode === 'register' && <Field label="Your name" name="name" autoComplete="name" required maxLength={80}/>}<Field label="Email" name="email" type="email" autoComplete="email" required/>{mode !== 'reset' && <Field label="Password" name="password" type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={6} required/>}<Button type="submit">{mode === 'register' ? 'Create account' : mode === 'reset' ? 'Send reset email' : 'Sign in'}<ArrowUpRight size={16}/></Button>{sent && <p role="status">If this account exists, a reset email will arrive shortly.</p>}</form><div className="auth-links"><button className="text-button" onClick={() => { setMode(mode === 'register' ? 'signin' : 'register'); setSent(false); }}>{mode === 'register' ? 'Already one of the crew? Sign in' : 'New here? Create an account'}</button><button className="text-button" onClick={() => setMode(mode === 'reset' ? 'signin' : 'reset')}>{mode === 'reset' ? 'Back to sign in' : 'Forgot password?'}</button></div><p className="fine">Shared trip data is stored in Firebase. Photos and transfer proofs use protected storage. Private documents stay encrypted in this browser.</p></section></main>; }
function Library({ trips, error, userName, open, newTrip, run, openSaved, openLocal }: {
    trips: Row[];
    error: string;
    userName: string;
    open: (id: string) => void;
    newTrip: () => void;
    run: Run;
    openSaved: (r: Row) => void;
    openLocal: (id: string) => void;
}) { const [join, setJoin] = useState(new URLSearchParams(location.search).has('invite')), [code, setCode] = useState(new URLSearchParams(location.search).get('invite') || ''); const saved = Object.keys(localStorage).filter(k => k.startsWith(`lost-in-plan-${auth.currentUser!.uid}-`)).flatMap(k => { try {
    return [JSON.parse(localStorage.getItem(k)!)];
}
catch {
    return [];
} }); return <div className="library-page"><header><a className="wordmark" href="/">Lost In<span>_____</span></a><div className="action-row"><Avatar name={userName}/><span>{userName}</span><button className="icon-button" aria-label="Sign out" onClick={() => run(async () => { await disablePush(); await signOut(auth); })}><LogOut size={17}/></button><AccountDeletion run={run}/></div></header><main><div className="page-heading"><div><p className="muted">Your people. Your plans. Your place.</p><h1>Where to next, {userName.split(' ')[0]}?</h1><p>Every trip is a chapter worth keeping.</p></div><div className="action-row"><Button kind="secondary" onClick={() => setJoin(true)}>Join a trip</Button><Button onClick={newTrip}><Plus size={17}/>Start a chapter</Button></div></div>{error && <p role="alert">Your trips could not refresh. Check your connection.</p>}<div className="trip-library">{trips.length ? trips.filter(t => !t.closed).map(t => { const place = t.destination || { ...fallback, name: t.title.replace(/^Lost In /, '') }, theme = themeFor(place); return <TripCard key={t.id} trip={t} place={place} open={() => open(t.id)}/>; }) : <Empty title="Your next chapter is waiting." action={<Button onClick={newTrip}>Find somewhere new<ArrowUpRight size={16}/></Button>}>Choose a destination and invite your people. Your group’s plans will live here.</Empty>}</div>{cachedTrips().length > 0 && <Section title="Your device travel folders">{cachedTrips().map(t => <button className="saved-plan-row" key={t.tripId} onClick={() => openLocal(t.tripId)}><ShieldCheck size={18}/><span>{t.title}<small>Private documents, local AI and downloaded itinerary</small></span><ArrowUpRight size={18}/></button>)}</Section>}{saved.length > 0 && <Section title="Available offline">{saved.map(r => <button className="saved-plan-row" key={r.tripId} onClick={() => openSaved(r)}><CalendarDays size={18}/><span>{r.title || 'Downloaded itinerary'}<small>Saved {new Date(r.downloadedAt).toLocaleDateString()}</small></span><ArrowUpRight size={18}/></button>)}</Section>}</main>{join && <Modal title="Your people are waiting." close={() => setJoin(false)}><form onSubmit={e => { e.preventDefault(); run(async () => { const r = await call('redeemInvitation', { code: code.trim() }); await call('setMemberName', { tripId: r.tripId, displayName: auth.currentUser!.displayName || userName }); setJoin(false); history.replaceState(null, '', '/'); open(r.tripId); }); }}><Field label="Invitation code" value={code} onChange={e => setCode(e.target.value)} required/><p className="fine">Each code can be used once and expires after 24 hours.</p><Button>Join this trip</Button></form></Modal>}</div>; }
function CreateTrip({ place, run, close, created }: {
    place: Place;
    run: Run;
    close: () => void;
    created: (id: string) => void;
}) { return <Modal title={`Lost In ${place.name}`} close={close}><form onSubmit={e => { e.preventDefault(); const d = new FormData(e.currentTarget); run(async () => { const title = String(d.get('title')), timezone = String(d.get('timezone')); const r = await call('createTrip', { title, timezone }); await call('updateTripDetails', { tripId: r.tripId, title, timezone, destination: place, startDate: d.get('start'), endDate: d.get('end') }); await call('setMemberName', { tripId: r.tripId, displayName: auth.currentUser!.displayName || 'Traveller' }); created(r.tripId); }); }}><p>A fresh chapter in {place.country}. Set the dates now, or decide together later.</p><Field label="Trip name" name="title" defaultValue={`Lost In ${place.name}`} maxLength={120} required/><div className="form-pair"><Field label="First day" name="start" type="date"/><Field label="Last day" name="end" type="date"/></div><Field label="Time zone" name="timezone" defaultValue={destinationZone(place) || Intl.DateTimeFormat().resolvedOptions().timeZone} maxLength={80} required/><Button>Create the trip<ArrowUpRight size={16}/></Button></form></Modal>; }
function Workspace({ tripId, run, leave, newTrip, setNotice }: {
    tripId: string;
    run: Run;
    leave: () => void;
    newTrip: () => void;
    setNotice: (s: string) => void;
}) {
    const { value: trip, error } = useDoc(`trips/${tripId}`), { rows: members } = useRows(`trips/${tripId}/members`), { rows: messages } = useRows(`trips/${tripId}/messages`, orderBy('createdAt')), { rows: readiness } = useRows(`trips/${tripId}/readiness`), { value: plan } = useDoc(trip?.confirmedPlanVersion ? `trips/${tripId}/plans/${trip.confirmedPlanVersion}` : null), { rows: notifications } = useRows(`users/${auth.currentUser!.uid}/notifications`, where('tripId', '==', tripId));
    const [page, setPage] = useState(nav.some(([n]) => n === new URLSearchParams(location.search).get('view')) ? new URLSearchParams(location.search).get('view')! : 'Overview'), [menu, setMenu] = useState(false), [invitation, setInvitation] = useState(''), [inbox, setInbox] = useState(false), [clock, setClock] = useState(Date.now());
    useEffect(() => { const t = setInterval(() => setClock(Date.now()), 60000); return () => clearInterval(t); }, []);
    const member = members.find(m => m.id === auth.currentUser!.uid), owner = trip?.ownerUid === auth.currentUser!.uid, place: Place = trip?.destination || { ...fallback, name: trip?.title?.replace(/^Lost In /, '') || fallback.name }, theme = themeFor(place, new Date(clock)), entries: Entry[] = plan?.entries || [], version = trip?.confirmedPlanVersion || 0, active = members.filter(m => m.active);
    useEffect(() => { if (error || trip?.closed || member?.active === false) {
        setNotice('This trip is closed or your membership has ended.');
        leave();
    } }, [error, trip?.closed, member?.active]);
    useEffect(() => { const url = new URL(location.href); url.searchParams.set('trip', tripId); url.searchParams.set('view', page); history.replaceState(null, '', url); }, [tripId, page]);
    useEffect(() => { if (trip)
        localStorage.setItem(`lost-in-local-trip-${auth.currentUser!.uid}-${tripId}`, JSON.stringify({ tripId, title: trip.title, destination: trip.destination, timezone: trip.timezone })); }, [trip?.title, trip?.destination?.name, trip?.destination?.lat, trip?.destination?.lon, trip?.timezone]);
    useEffect(()=>{window.scrollTo({top:0});document.title=`${page} | Lost In ${place.name}`;},[page,place.name]);
    useEffect(()=>{if(!menu)return;const sidebar=document.getElementById('trip-sidebar')!;const nodes=Array.from(sidebar.querySelectorAll<HTMLElement>('button,input,a')).filter(e=>e.offsetParent!==null);nodes[0]?.focus();const close=(e:KeyboardEvent)=>{if(e.key==='Tab'){if(e.shiftKey&&document.activeElement===nodes[0]){e.preventDefault();nodes.at(-1)?.focus();}else if(!e.shiftKey&&document.activeElement===nodes.at(-1)){e.preventDefault();nodes[0]?.focus();}}if(e.key==='Escape'){setMenu(false);document.querySelector<HTMLButtonElement>('[aria-label="Open navigation"]')?.focus();}};document.addEventListener('keydown',close);return()=>document.removeEventListener('keydown',close);},[menu]);
    const invite = () => run(async () => { const r = await call('createInvitation', { tripId }); setInvitation(r.code); });
    const download = () => { localStorage.setItem(`lost-in-plan-${auth.currentUser!.uid}-${tripId}`, JSON.stringify({ tripId, title: trip!.title, version, entries, downloadedAt: Date.now() })); setNotice('Itinerary saved in this browser for offline access.'); };
    const style = { '--ground': theme.ground, '--paper': theme.paper, '--ink': theme.ink, '--muted': theme.muted, '--accent': theme.accent, '--soft': theme.soft, '--scene': theme.scene } as React.CSSProperties;
    if (!trip)
        return <main className="boot">Opening your trip…<Button kind="secondary" onClick={leave}>Back to my trips</Button></main>;
    return <div className={`workspace theme-${theme.key} page-${page.toLowerCase()}`} style={style}><a className="skip-link" href="#trip-content">Skip to trip content</a>{menu&&<button className="nav-scrim" aria-label="Close navigation overlay" onClick={()=>setMenu(false)}/>}<DestinationScene place={place} timezone={trip.timezone}/><div className="mobile-bar"><button className="icon-button" aria-label="Open navigation" aria-expanded={menu} aria-controls="trip-sidebar" onClick={() => setMenu(true)}><Menu /></button><strong>Lost In {place.name}</strong><button className="icon-button" aria-label="Notifications" onClick={() => setInbox(!inbox)}><Bell size={19}/></button></div><aside id="trip-sidebar" className={`sidebar ${menu ? 'open' : ''}`}><div className="sidebar-brand"><button className="wordmark" onClick={leave}>Lost In<span>{place.name}</span></button><button className="icon-button mobile-close" aria-label="Close navigation" onClick={() => setMenu(false)}><X /></button></div><button className="trip-switch" onClick={leave}><ArrowLeft size={15}/>All your chapters</button><p className="nav-caption">The trip</p><nav aria-label="Trip navigation">{nav.map(([label, Icon]) => <button key={label} aria-current={page === label ? 'page' : undefined} onClick={() => { setPage(label); setMenu(false); window.scrollTo({ top: 0 }); }}><Icon size={18} strokeWidth={1.6}/>{label}</button>)}</nav><div className="sidebar-bottom"><div className="season-card"><span>{place.country}</span><strong>{theme.name}</strong><small>{theme.season === 'unknown' ? 'Season unavailable' : theme.season === 'tropical' ? 'Tropical atmosphere' : `${theme.season[0].toUpperCase() + theme.season.slice(1)} atmosphere`}</small><small>Local-time light ? seasonal colours</small></div><button className="account-row" onClick={() => setPage('Settings')}><Avatar name={auth.currentUser!.displayName || 'You'}/><span>{auth.currentUser!.displayName || 'Your account'}<small>{member?.role === 'owner' ? 'Trip organiser' : 'Traveller'}</small></span><Settings size={16}/></button></div></aside><main id="trip-content" className="workspace-main" inert={menu}><header className="workspace-top"><div className="workspace-breadcrumb"><span>{trip.title}</span><span aria-hidden="true">/</span><strong>{page}</strong></div><div className="action-row"><div className="avatar-stack">{active.slice(0, 4).map(m => <Avatar key={m.id} name={m.displayName || m.id.slice(0, 2)}/>)}</div>{owner && <Button kind="secondary small" onClick={invite}><Users size={16}/>Invite a friend</Button>}<button className="icon-button desktop-inbox notification-trigger" aria-label="Open notifications" onClick={() => setInbox(!inbox)}><Bell size={18}/>{notifications.length>0&&<span className="notification-dot" aria-label={`${notifications.length} trip updates`}/>}</button></div></header>

 {page === 'Overview' && <TripOverview trip={trip} place={place} members={active} readiness={readiness} messages={messages} entries={entries} owner={owner} invite={invite} download={download} go={setPage}/>}
 {page === 'Itinerary' && <PlanPage tripId={tripId} entries={entries} version={version} owner={owner} run={run} startDate={trip.startDate}/>}
 {page === 'Photos' && <PhotosPage tripId={tripId} owner={owner} run={run}/>}
 {page === 'Chat' && <ChatPage tripId={tripId} messages={messages} members={active} owner={owner} version={version} run={run}/>}
 {page === 'Map' && <Suspense fallback={<p role="status">Opening your map…</p>}><MapPage tripId={tripId} place={place} members={active} run={run}/></Suspense>}
 {page === 'Money' && <MoneyPage tripId={tripId} members={active} run={run}/>}
 {page === 'Essentials' && <Essentials tripId={tripId} members={active} readiness={readiness} entries={entries} run={run}/>}
 {page === 'Settings' && <SettingsPage trip={trip} members={active} owner={owner} run={run} leave={leave} newTrip={newTrip}/>}
 <footer className="workspace-footer"><span>Made for getting a little lost, together.</span><a href="/PHOTO_CREDITS.md" target="_blank" rel="noreferrer">Image credits</a><a href="https://21st.dev/@designali-in/components/background-gradient-animation" target="_blank" rel="noreferrer">Ambient background / 21st.dev / designali-in</a></footer></main>{invitation && <Modal title="One more for the adventure." close={() => setInvitation('')}><p>Share this single-use invitation. It expires in 24 hours.</p><div className="invite-code">{invitation}</div><Button onClick={() => run(async () => { await navigator.clipboard.writeText(`${location.origin}/?invite=${encodeURIComponent(invitation)}`); setNotice('Invitation link copied.'); })}><Copy size={16}/>Copy invitation link</Button></Modal>}{inbox && <Modal title="Around the trip" close={() => setInbox(false)}>{notifications.filter(n => n.tripId === tripId).length ? notifications.filter(n => n.tripId === tripId).slice(-20).map(n => <div className="list-row" key={n.id}><Bell size={16}/><span>{{ chat: 'New group message', plan: 'The itinerary changed', photo: 'A new trip photo', bill: 'A bill needs attention', repayment: 'A transfer needs review', attraction: 'A nearby discovery' }[n.kind as string] || 'Trip update'}</span></div>) : <Empty title="You’re all caught up.">New trip updates will appear here.</Empty>}</Modal>}</div>;
}
function SettingsPage({ trip, members, owner, run, leave, newTrip }: {
    trip: Row;
    members: Row[];
    owner: boolean;
    run: Run;
    leave: () => void;
    newTrip: () => void;
}) { const [deleteAccount, setDeleteAccount] = useState(false); return <><div className="page-heading"><div><h1>Trip settings.</h1><p>The details, the people and your account.</p></div></div><div className="settings-grid"><NotificationSettings run={run}/><Section title="Your name in the crew"><form onSubmit={e => { e.preventDefault(); const name = String(new FormData(e.currentTarget).get('name')); run(async () => { await updateProfile(auth.currentUser!, { displayName: name }); await call('setMemberName', { tripId: trip.id, displayName: name }); }); }}><Field label="Display name" name="name" defaultValue={auth.currentUser!.displayName || ''} maxLength={80} required/><Button>Save name</Button></form><Button kind="secondary" onClick={() => run(async () => { await disablePush(); await signOut(auth); leave(); })}><LogOut size={16}/>Sign out</Button></Section>{owner && <Section title="Trip details"><form onSubmit={e => { e.preventDefault(); const d = new FormData(e.currentTarget); run(async () => { await call('updateTripDetails', { tripId: trip.id, title: d.get('title'), timezone: d.get('timezone'), destination: trip.destination || { ...fallback, name: trip.title }, startDate: d.get('start'), endDate: d.get('end') }); }); }}><Field label="Trip name" name="title" defaultValue={trip.title} required maxLength={120}/><div className="form-pair"><Field label="First day" type="date" name="start" defaultValue={trip.startDate}/><Field label="Last day" type="date" name="end" defaultValue={trip.endDate}/></div><Field label="Time zone" name="timezone" defaultValue={trip.timezone} required/><Button>Save trip details</Button></form></Section>}<Section title="The people in it">{members.map(m => <div className="crew-row" key={m.id}><Avatar name={m.displayName || m.id.slice(0, 2)}/><span>{m.displayName || `Traveller ${m.id.slice(0, 5)}`}</span>{owner && m.id !== auth.currentUser!.uid && <div className="action-row"><button className="text-button" onClick={() => { if (confirm(`Make ${m.displayName || 'this traveller'} the organiser?`))
    run(async () => { await call('transferOwnership', { tripId: trip.id, memberUid: m.id }); }); }}>Make organiser</button><button className="text-button danger" onClick={() => { if (confirm('Remove this member and revoke their trip access?'))
    run(async () => { await call('removeMember', { tripId: trip.id, memberUid: m.id }); }); }}>Remove</button></div>}</div>)}{!owner && <Button kind="secondary" onClick={() => { if (confirm('Leave this trip? Your shared access will end.'))
    run(async () => { await call('leaveTrip', { tripId: trip.id }); leave(); }); }}>Leave trip</Button>}</Section><Section title="Another chapter"><p>Choose a different destination to start a separate trip.</p><Button kind="secondary" onClick={newTrip}>Start a new trip<ArrowUpRight size={16}/></Button>{owner && <><hr /><h3>Close this trip</h3><p className="fine">Ends everyone’s access immediately. Cloud cleanup begins after 24 hours.</p><Button kind="danger" onClick={() => { if (confirm('Close this trip for everyone? This cannot be undone.'))
    run(async () => { await call('closeTrip', { tripId: trip.id, confirm: true }); leave(); }); }}>Close trip</Button></>}<hr /><button className="text-button danger" onClick={() => setDeleteAccount(true)}>Delete my account</button></Section></div>{deleteAccount && <Modal title="Delete your Lost In account?" close={() => setDeleteAccount(false)}><p>First transfer or close any trips you organise. Deletion revokes your cloud access and queues removal of your personal files and messages. Group accounting history may remain pseudonymous. Local copies on other people’s devices cannot be recalled.</p><form onSubmit={e => { e.preventDefault(); const password = String(new FormData(e.currentTarget).get('password')); run(async () => { await reauthenticateWithCredential(auth.currentUser!, EmailAuthProvider.credential(auth.currentUser!.email!, password)); await disablePush(); await call('requestAccountDeletion', { confirm: true }); await clearVault(auth.currentUser!.uid); for (const k of Object.keys(localStorage))
    if (k.includes(auth.currentUser!.uid))
        localStorage.removeItem(k); await signOut(auth); leave(); }); }}><Field label="Confirm your password" name="password" type="password" autoComplete="current-password" required/><Button kind="danger">Delete my account and local vault</Button></form></Modal>}</>; }
createRoot(document.getElementById('root')!).render(<App />);
if ('serviceWorker' in navigator && !import.meta.env.DEV)
    void navigator.serviceWorker.register('/sw.js');

import './journey-design.css';
