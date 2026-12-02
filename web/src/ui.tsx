import { useEffect, useRef, useId, useContext, createContext, type ReactNode } from 'react';
import { X, ArrowUpRight, Plus } from 'lucide-react';
import { createPortal } from 'react-dom';
import { useState } from 'react';
export function ToastLayer({ children }: {
    children: ReactNode;
}) { const [host, setHost] = useState<HTMLElement | null>(null); useEffect(() => { const update = () => setHost(document.querySelector<HTMLElement>('dialog[open]:last-of-type')); const observer = new MutationObserver(update); observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] }); update(); return () => observer.disconnect(); }, []); return host ? createPortal(children, host) : children; }
export const ActionBusyContext=createContext(false);
export function Button({ children, kind = '', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & {
    kind?: string;
}) { const busy=useContext(ActionBusyContext);return <button {...props} disabled={props.disabled||busy} className={`button ${kind} ${props.className ?? ''}`}>{children}</button>; }
export function Empty({ title, children, action }: {
    title: string;
    children?: ReactNode;
    action?: ReactNode;
}) { return <div className="empty"><span className="empty-route" aria-hidden="true"><ArrowUpRight size={38} strokeWidth={1}/></span><h3>{title}</h3>{children && <p>{children}</p>}{action}</div>; }
export function Modal({ title, children, close, className = '' }: {
    title: string;
    children: ReactNode;
    close: () => void;
    className?: string;
}) { const headingId=useId(), ref = useRef<HTMLDialogElement>(null); useEffect(() => { const d = ref.current!; d.showModal(); const cancel = (e: Event) => { e.preventDefault(); close(); }; d.addEventListener('cancel', cancel); return () => { d.removeEventListener('cancel', cancel); d.close(); }; }, []); return <dialog ref={ref} className={`modal ${className}`} aria-labelledby={headingId}><header><h2 id={headingId}>{title}</h2><button className="icon-button" onClick={close} aria-label="Close dialog"><X /></button></header>{children}</dialog>; }
export function Field({ label, children, ...props }: React.InputHTMLAttributes<HTMLInputElement> & {
    label: string;
    children?: ReactNode;
}) { return <label className="field"><span>{label}</span>{children ?? <input {...props}/>}</label>; }
export function Avatar({ name, size = 34 }: {
    name: string;
    size?: number;
}) { const hue = [...name].reduce((s, c) => s + c.charCodeAt(0), 0) * 47 % 360; return <span className="avatar" title={name} style={{ width: size, height: size, background: `hsl(${hue} 25% 90%)`, color: `hsl(${hue} 25% 28%)` }}>{name.slice(0, 2).toUpperCase()}</span>; }
export function Section({ title, action, children, className = '' }: {
    title: string;
    action?: ReactNode;
    children: ReactNode;
    className?: string;
}) { return <section className={`panel ${className}`}><div className="section-head"><h2>{title}</h2>{action}</div>{children}</section>; }
export const Add = () => <Plus size={17}/>;
