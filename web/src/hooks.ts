import {useEffect,useState} from 'react';
import {onAuthStateChanged,type User} from 'firebase/auth';
import {collection,doc,onSnapshot,query,where,orderBy,limit,type QueryConstraint} from 'firebase/firestore';
import {auth,db} from './firebase';
import type {Row} from './domain';
import {TripLibraryState} from './trip-library';
export function useUser(){const [user,setUser]=useState<User|null|undefined>();useEffect(()=>onAuthStateChanged(auth,setUser),[]);return user;}
export function useRows(path:string|null,...constraints:QueryConstraint[]){const [rows,setRows]=useState<Row[]>([]),[error,setError]=useState('');const key=JSON.stringify(constraints);useEffect(()=>{setRows([]);setError('');if(!path)return;return onSnapshot(query(collection(db,path),...constraints),s=>setRows(s.docs.map(d=>({...d.data(),id:d.id}))),e=>{setRows([]);setError(e.message);});},[path,key]);return {rows,error};}
export function useDoc(path:string|null){const [value,setValue]=useState<Row|null>(null),[error,setError]=useState('');useEffect(()=>{setValue(null);setError('');if(!path)return;return onSnapshot(doc(db,path),s=>setValue(s.exists()?{...s.data(),id:s.id}:null),e=>{setValue(null);setError(e.message);});},[path]);return {value,error};}
export function useTrips(user:User|null|undefined){
 const [trips,setTrips]=useState<Row[]>([]),[error,setError]=useState('');
 useEffect(()=>{
  setTrips([]);setError('');if(!user)return;
  const listeners=new Map<string,()=>void>(),library=new TripLibraryState();
  const publish=()=>{const next=library.snapshot();setTrips(next.trips);setError(next.error);};
  const off=onSnapshot(collection(db,`users/${user.uid}/trips`),snapshot=>{
   const order=snapshot.docs.map(ref=>ref.id);library.index(order);
   for(const [id,stop] of listeners)if(!order.includes(id)){stop();listeners.delete(id);}
   for(const id of order)if(!listeners.has(id))listeners.set(id,onSnapshot(doc(db,`trips/${id}`),trip=>{
    library.update(id,trip.exists()?{...trip.data(),id}:null);publish();
   },e=>{library.fail(id,e);publish();}));
   publish();
  },e=>{for(const stop of listeners.values())stop();listeners.clear();library.index([]);setTrips([]);setError(e.message);});
  return()=>{off();for(const stop of listeners.values())stop();};
 },[user?.uid]);return {trips,error};
}
export {where,orderBy,limit};
