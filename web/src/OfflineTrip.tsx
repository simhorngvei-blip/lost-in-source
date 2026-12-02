import { useState } from 'react';
import { auth } from './firebase';
import { themeFor, type Place } from './domain';
import { Atmosphere, Landmark } from './Atmosphere';
import { DestinationScene } from './DestinationScene';
import { Button } from './ui';
import { Essentials } from './Essentials';
import { Itinerary } from './PlanChat';
export const cachedTrips = () => Object.keys(localStorage).filter(k => k.startsWith(`lost-in-local-trip-${auth.currentUser!.uid}-`)).flatMap(k => { try {
    return [JSON.parse(localStorage.getItem(k)!)];
}
catch {
    return [];
} });
export function OfflineTrip({ tripId, back, run }: {
    tripId: string;
    back: () => void;
    run: (f: () => Promise<void>) => void;
}) {
    const trip = cachedTrips().find(t => t.tripId === tripId), plan = JSON.parse(localStorage.getItem(`lost-in-plan-${auth.currentUser!.uid}-${tripId}`) || 'null'), [tab, setTab] = useState('Private folder');
    const place: Place = trip?.destination || { name: trip?.title || 'Your saved trip', country: 'On this device', lat: null, lon: null }, theme = themeFor(place), style = { '--ground': theme.ground, '--paper': theme.paper, '--ink': theme.ink, '--muted': theme.muted, '--accent': theme.accent, '--soft': theme.soft, '--scene': theme.scene } as React.CSSProperties;
    return <main className={`offline-trip theme-${theme.key}`} style={style}><DestinationScene place={place} timezone={trip?.timezone}/><header className="action-row"><Button kind="secondary" onClick={back}>All your chapters</Button><span className="badge">Saved on this device</span></header><div className="destination-hero"><div><span>{place.country}</span><h1>{trip?.title || 'Your private travel folder'}</h1><p>Keep the important things close.</p></div><Landmark place={place}/></div><nav className="tabs" aria-label="Saved trip sections">{['Private folder', 'Saved itinerary'].map(t => <button key={t} aria-current={tab === t ? 'page' : undefined} onClick={() => setTab(t)}>{t}</button>)}</nav>{tab === 'Private folder' ? <Essentials offlineOnly tripId={tripId} members={[]} readiness={[]} entries={plan?.entries || []} run={run}/> : plan ? <><p className="fine">Downloaded version {plan.version}, saved {new Date(plan.downloadedAt).toLocaleString()}. Connect and open the shared trip for updates.</p><Itinerary entries={plan.entries}/></> : <p>No itinerary was downloaded for this trip. Connect to the shared trip and choose Save offline.</p>}</main>;
}
