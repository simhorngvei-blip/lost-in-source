import {ExpandedMap} from './JourneyControls';
import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, LocateFixed, Compass, Navigation } from 'lucide-react';
import { call } from './firebase';
import { distance, type Place, type Row } from './domain';
import { Button, Section } from './ui';
import { discoverPlaces, type Attraction } from './sights';
export function MapPage({ tripId, place, members, run }: {
    tripId: string;
    place: Place;
    members: Row[];
    run: (fn: () => Promise<void>) => void;
}) {
    const host = useRef<HTMLDivElement>(null), map = useRef<L.Map | null>(null), group = useRef<L.LayerGroup | null>(null), [pins, setPins] = useState<Row[]>([]), [places, setPlaces] = useState<Attraction[]>([]), [session, setSession] = useState<Row | null>(null), [message, setMessage] = useState(''), [notify, setNotify] = useState(false), notifyRef = useRef(false), placesRef = useRef<Attraction[]>([]);
    useEffect(() => { notifyRef.current = notify; }, [notify]);
    useEffect(() => { placesRef.current = places; }, [places]);
    useEffect(() => { if (!host.current)
        return; const m = L.map(host.current, { zoomControl: false }).setView([place.lat ?? 20, place.lon ?? 0], place.lat == null ? 2 : 12); L.control.zoom({ position: 'bottomright' }).addTo(m); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(m); map.current = m; group.current = L.layerGroup().addTo(m); const observer = new ResizeObserver(() => m.invalidateSize()); observer.observe(host.current); return () => { observer.disconnect(); m.remove(); map.current = null; }; }, [tripId, place.lat, place.lon]);
    useEffect(() => { let active = true; const refresh = async () => { try {
        const r = await call('getGroupLocations', { tripId });
        if (active)
            setPins(r.locations);
    }
    catch {
        if (active)
            setMessage('Group locations could not refresh. Try again when connected.');
    } }; void refresh(); const t = setInterval(() => { if (!document.hidden)
        void refresh(); }, 20000), expire = setInterval(() => setPins(p => p.filter(x => x.expiresAt > Date.now() && x.observedAt > Date.now() - 60000)), 5000); return () => { active = false; clearInterval(t); clearInterval(expire); }; }, [tripId]);
    useEffect(() => { const layer = group.current; if (!layer)
        return; layer.clearLayers(); for (const p of pins) {
        const name = members.find(m => m.id === p.uid)?.displayName || 'Trip member';
        const el = document.createElement('div');
        el.textContent = name.slice(0, 2).toUpperCase();
        el.className = 'person-pin';
        const label = document.createElement('span');
        label.textContent = `${name} · observed ${new Date(p.observedAt).toLocaleTimeString()}`;
        L.marker([p.latitude, p.longitude], { icon: L.divIcon({ html: el, className: 'pin-wrap', iconSize: [36, 36] }) }).bindPopup(label).addTo(layer);
    } for (const p of places) {
        const label = document.createElement('span');
        label.textContent = p.name;
        L.circleMarker([p.lat, p.lon], { radius: 6, color: getComputedStyle(host.current!).getPropertyValue('--accent').trim(), fillColor: getComputedStyle(host.current!).getPropertyValue('--soft').trim(), fillOpacity: 1, weight: 2 }).bindPopup(label).addTo(layer);
    } }, [pins, places, members]);
    useEffect(() => { if (!session)
        return; let stopped = false, last = 0; const watch = navigator.geolocation.watchPosition(pos => { if (stopped || Date.now() - last < 10000 || Date.now() >= session.expiresAt)
        return; if (pos.coords.accuracy > 100) {
        setMessage('Waiting for a more accurate location fix (under 100 m).');
        return;
    } last = Date.now(); void call('updateLocation', { tripId, sessionId: session.sessionId, latitude: pos.coords.latitude, longitude: pos.coords.longitude, accuracy: pos.coords.accuracy, observedAt: pos.timestamp }).then(async () => { if (stopped)
        return; setMessage('Location shared with your active trip members.'); const nearby = placesRef.current.find(p => distance({ lat: pos.coords.latitude, lon: pos.coords.longitude }, p) < 200); if (nearby && notifyRef.current) {
        const key = `lost-in-notice-${tripId}-${nearby.id}`, previous = Number(localStorage.getItem(key) || 0);
        if (Date.now() - previous > 6 * 3600000) {
            localStorage.setItem(key, String(Date.now()));
            await call('sendMessage', { tripId, text: `Nearby discovery: ${nearby.name} is within about 200 m of me. ${nearby.source}: ${nearby.url}`, allowCloud: false });
            setMessage(`Shared ${nearby.name} with the group.`);
        }
    } }).catch(() => setMessage('Location update failed. Sharing expires automatically.')); }, () => setMessage('Location access was denied or is unavailable. Allow it in browser settings to share.'), { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }); const timer = setInterval(() => { if (Date.now() >= session.expiresAt) {
        setSession(null);
        setMessage('Your sharing session has expired.');
    } }, 1000); return () => { stopped = true; navigator.geolocation.clearWatch(watch); clearInterval(timer); void call('stopLocationSharing', { tripId }).catch(() => { }); }; }, [session?.sessionId, tripId]);
    const start = () => run(async () => { if (!navigator.geolocation)
        throw Error('This browser does not support location sharing.'); const r = await call('startLocationSharing', { tripId, durationSeconds: 3600 }); setSession(r); });
    const find = () => run(async () => { try {
        const c = map.current?.getCenter();
        if (!c)
            return;
        setMessage('Finding mapped sights in this area…');
        const result = await discoverPlaces(c.lat, c.lng);
        setPlaces(result);
        setMessage(`${result.length} nearby places found (${result[0]?.source || 'community map'}). Coverage varies by area.`);
    }
    catch {
        setMessage('Attraction search could not complete. Try again shortly.');
        throw Error('The public attraction service is unavailable. You can still explore the map.');
    } });
    return <><div className="page-heading"><div><h1>Find your people.</h1><p>Your crew and the little discoveries around you.</p></div><Button onClick={find}><Compass size={17}/>Find sights in this area</Button></div><div className="map-layout"><ExpandedMap label={`Explore ${place.name}`}><div className="map-surface" ref={host} aria-label={`Map of ${place.name}`}/></ExpandedMap><aside><Section title="Together, out there"><p className="muted">Sharing is optional and expires after one hour. Your location is visible only to active trip members.</p><Button onClick={session ? () => run(async () => { await call('stopLocationSharing', { tripId }); setSession(null); setPins([]); }) : start} kind={session ? 'secondary' : ''}><LocateFixed size={17}/>{session ? 'Stop sharing' : 'Share my location'}</Button>{session && <p className="fine">Until {new Date(session.expiresAt).toLocaleTimeString()}</p>}<label className="check-row"><input type="checkbox" checked={notify} onChange={e => setNotify(e.target.checked)}/>Tell the group when I’m near a loaded sight</label><p role="status" className="fine">{message}</p>{pins.map(p => <div className="list-row" key={p.uid}><MapPin size={16}/><span>{members.find(m => m.id === p.uid)?.displayName || 'Trip member'}</span><small>Last minute</small></div>)}</Section><Section title="Worth a detour">{places.length ? places.map(p => <a className="sight-row" key={p.id} href={p.url} target="_blank" rel="noreferrer"><Navigation size={16}/><span>{p.name}<small>{p.type}</small></span></a>) : <p className="muted">Move the map, then find sights in that area. The map centre is sent to the public Private.coffee Overpass service, with Wikipedia as a fallback when you search.</p>}<p className="fine">Map data: OpenStreetMap contributors. Fallback place articles: Wikipedia. This is a community map, not an exhaustive guide.</p></Section></aside></div></>;
}
