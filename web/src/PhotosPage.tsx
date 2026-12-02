import {FileDrop} from './JourneyControls';
import { useEffect, useState } from 'react';
import { Camera, Heart, Download, Trash2, Pencil, Upload } from 'lucide-react';
import { call, mediaBytes, upload, auth } from './firebase';
import { useRows, useDoc, where, orderBy, limit } from './hooks';
import { today, type Row } from './domain';
import { Button, Empty, Field, Modal } from './ui';
export function ProtectedImage({ tripId, id, alt }: {
    tripId: string;
    id: string;
    alt: string;
}) { const [url, setUrl] = useState(''), [error, setError] = useState(''); useEffect(() => { let active = true, current = ''; mediaBytes(tripId, id).then(b => { current = URL.createObjectURL(b); if (active)
    setUrl(current);
else
    URL.revokeObjectURL(current); }).catch(() => { if (active)
    setError('Photo unavailable'); }); return () => { active = false; if (current)
    URL.revokeObjectURL(current); }; }, [tripId, id]); return url ? <img src={url} alt={alt} loading="lazy"/> : <span className="photo-loading">{error || 'Loading photo…'}</span>; }
export function PhotosPage({ tripId, owner, run }: {
    tripId: string;
    owner: boolean;
    run: (fn: () => Promise<void>) => void;
}) {
    const { rows: photos, error } = useRows(`trips/${tripId}/photos`, where('status', '==', 'ready'), orderBy('createdAt', 'desc'));
    const [show, setShow] = useState(false), [edit, setEdit] = useState<Row | null>(null), [day, setDay] = useState(''), [view,setView]=useState('');
    const filtered=photos.filter(p=>!day||p.day===day), viewed=photos.find(p=>p.id===view), viewIndex=filtered.findIndex(p=>p.id===view);
    const move=(direction:number)=>setView(filtered[(viewIndex+direction+filtered.length)%filtered.length]?.id||'');
    useEffect(()=>{if(!view)return;const keys=(e:KeyboardEvent)=>{if((e.target as HTMLElement).matches('input,textarea,select'))return;if(e.key==='ArrowLeft'){e.preventDefault();move(-1);}if(e.key==='ArrowRight'){e.preventDefault();move(1);}};document.addEventListener('keydown',keys);return()=>document.removeEventListener('keydown',keys);},[view,filtered.map(p=>p.id).join(',')]);
    const days = [...new Set(photos.map(p => p.day))].sort();
    const save = (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); const form = e.currentTarget, data = new FormData(form); run(async () => { const file = data.get('photo') as File; if (!file?.size)
        throw Error('Choose a photo.'); await upload(tripId, file, { purpose: 'photo', day: data.get('day'), activity: data.get('activity'), caption: data.get('caption') }); setShow(false); }); };
    const download = (p: Row) => run(async () => { const blob = await mediaBytes(tripId, p.id), url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = `lost-in-${p.day}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); });
    return <><div className="page-heading"><div><h1>The camera roll.</h1><p>A shared camera roll, with your people.</p></div><Button onClick={() => setShow(true)}><Camera size={17}/>Add photos</Button></div><div className="filter-bar"><label>Day <select value={day} onChange={e => setDay(e.target.value)}><option value="">Every day</option>{days.map(d => <option key={d}>{d}</option>)}</select></label><span>{filtered.length} {filtered.length === 1 ? 'moment' : 'moments'}</span></div>{error && <p role="alert">Photos could not load. Check your connection and membership.</p>}{!photos.length ? <Empty title="Make the first memory." action={<Button kind="secondary" onClick={() => setShow(true)}><Upload size={16}/>Upload a trip photo</Button>}>Photos you share here are visible to this trip’s members. Private documents and transfer proofs belong in their own spaces.</Empty> : <div className="photo-grid">{filtered.map(p => <article className="photo-card" key={p.id}><button className="photo-frame" aria-label={`Open photo: ${p.caption||p.activity||p.day}`} onClick={()=>setView(p.id)}><ProtectedImage tripId={tripId} id={p.id} alt={p.caption || `${p.activity || 'Trip photo'}, ${p.day}`}/></button><div className="photo-caption"><span className="fine">{p.day} {p.activity && `/ ${p.activity}`}</span><p>{p.caption || p.activity || 'A moment worth keeping.'}</p><div className="photo-actions"><Like tripId={tripId} photo={p} run={run}/><button className="icon-button" aria-label="Download photo" onClick={() => download(p)}><Download size={17}/></button>{p.authorUid === auth.currentUser?.uid && <button className="icon-button" aria-label="Edit photo details" onClick={() => setEdit(p)}><Pencil size={16}/></button>}{(owner || p.authorUid === auth.currentUser?.uid) && <button className="icon-button" aria-label="Delete photo" onClick={() => { if (confirm('Delete this photo from the trip?'))
        run(async () => { await call('deletePhoto', { tripId, photoId: p.id }); }); }}><Trash2 size={16}/></button>}</div></div></article>)}</div>}
 {viewed&&<Modal title={viewed.activity||'A moment worth keeping'} className="photo-viewer" close={()=>setView('')}><div className="photo-viewer-image"><ProtectedImage tripId={tripId} id={viewed.id} alt={viewed.caption||viewed.activity||'Trip photo'}/></div><p>{viewed.caption}</p><div className="viewer-toolbar"><span className="fine">{viewed.day} · {viewIndex+1} of {filtered.length}</span><div className="action-row"><Button kind="secondary small" onClick={()=>move(-1)} disabled={filtered.length<2}>Previous</Button><Button kind="secondary small" onClick={()=>move(1)} disabled={filtered.length<2}>Next</Button><button className="icon-button" aria-label="Download open photo" onClick={()=>download(viewed)}><Download size={18}/></button></div></div></Modal>}{show && <Modal title="Add a memory" close={() => setShow(false)}><form onSubmit={save}><FileDrop label="Add your point of view" name="photo" accept="image/jpeg,image/png,image/webp" required/><Field label="Day" type="date" name="day" defaultValue={today()} required/><Field label="Activity" name="activity" maxLength={80}/><Field label="Caption" name="caption" maxLength={500}/><p className="fine">Up to 8 MB. The server removes embedded image metadata before sharing.</p><Button type="submit"><Upload size={16}/>Share with the trip</Button></form></Modal>}
 {edit && <Modal title="Edit this memory" close={() => setEdit(null)}><form onSubmit={e => { e.preventDefault(); const d = new FormData(e.currentTarget); run(async () => { await call('updatePhoto', { tripId, photoId: edit.id, expectedVersion: edit.version, day: d.get('day'), activity: d.get('activity'), caption: d.get('caption') }); setEdit(null); }); }}><Field label="Day" name="day" type="date" defaultValue={edit.day} required/><Field label="Activity" name="activity" maxLength={80} defaultValue={edit.activity}/><Field label="Caption" name="caption" maxLength={500} defaultValue={edit.caption}/><Button>Save details</Button></form></Modal>}</>;
}
function Like({ tripId, photo, run }: {
    tripId: string;
    photo: Row;
    run: (f: () => Promise<void>) => void;
}) { const { value: reaction } = useDoc(`trips/${tripId}/photos/${photo.id}/reactions/${auth.currentUser!.uid}`); const liked = reaction !== null; return <button className={`text-button ${liked ? 'liked' : ''}`} aria-label={liked ? 'Unlike photo' : 'Like photo'} onClick={() => run(async () => { await call('reactPhoto', { tripId, photoId: photo.id, liked: !liked }); })}><Heart size={17} fill={liked ? 'currentColor' : 'none'}/>{photo.reactionCount || 0}</button>; }
export function RecentMoments({ tripId, open }: {
    tripId: string;
    open: () => void;
}) { const { rows: photos } = useRows(`trips/${tripId}/photos`, where('status', '==', 'ready'), orderBy('createdAt', 'desc'), limit(3)); if (!photos.length)
    return null; return <section className="recent-moments" aria-label="Recent trip photos"><header><h2>Already a story to tell.</h2><button className="text-button" onClick={open}>Open the shared camera roll</button></header><div>{photos.map(p => <button key={p.id} onClick={open}><ProtectedImage tripId={tripId} id={p.id} alt={p.caption || p.activity || 'Recent trip photo'}/><span>{p.caption || p.activity || p.day}</span></button>)}</div></section>; }
