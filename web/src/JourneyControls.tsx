import {useEffect,useId,useRef,useState,type ReactNode} from 'react';
import {Expand,Minimize,Upload} from 'lucide-react';

export function ThinkingIndicator(){return <div className="thinking-indicator" role="status"><span aria-hidden="true"><i/><i/><i/></span>Putting your group’s ideas into a draft…</div>;}

export function FileDrop({name,accept,label='Choose a file',required=false}:{name:string;accept:string;label?:string;required?:boolean}){
 const input=useRef<HTMLInputElement>(null),id=useId(),[drag,setDrag]=useState(false),[filename,setFilename]=useState('');
 return <div className="file-drop" data-dragging={drag} onDragOver={e=>{e.preventDefault();setDrag(true);}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setDrag(false);}} onDrop={e=>{e.preventDefault();setDrag(false);const file=e.dataTransfer.files[0];if(!file||!input.current)return;const transfer=new DataTransfer();transfer.items.add(file);input.current.files=transfer.files;setFilename(file.name);input.current.dispatchEvent(new Event('change',{bubbles:true}));}}>
  <Upload size={26} strokeWidth={1.4}/><label htmlFor={id}><strong>{label}</strong></label><small>Drop it here, or browse your files.</small><input ref={input} id={id} type="file" name={name} accept={accept} required={required} onChange={e=>setFilename(e.target.files?.[0]?.name||'')}/><small role="status">{filename||'Your file stays private until you submit.'}</small>
 </div>;
}

/** One map instance; the native dialog supplies focus containment and Escape. */
export function ExpandedMap({children,label}:{children:ReactNode;label:string}){
 const ref=useRef<HTMLDialogElement>(null),button=useRef<HTMLButtonElement>(null),[expanded,setExpanded]=useState(false);
 useEffect(()=>{const d=ref.current!;d.close();if(expanded){d.showModal();const before=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=before;};}d.show();},[expanded]);
 return <dialog ref={ref} className="map-stage" aria-label={label} onCancel={e=>{e.preventDefault();setExpanded(false);requestAnimationFrame(()=>button.current?.focus());}}><button ref={button} className="button secondary small map-expand" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?<Minimize size={16}/>:<Expand size={16}/>} {expanded?'Back to trip':'Expand map'}</button>{children}</dialog>;
}
