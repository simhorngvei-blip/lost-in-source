import {useEffect,useState} from 'react';
import {getMessaging,getToken,deleteToken,isSupported,onMessage} from 'firebase/messaging';
import {app,auth,call,settings,emulated} from './firebase';
import {Button,Section} from './ui';

const key=(uid:string)=>`lost-in-push-${uid}`;
const device=()=>{
 let id=localStorage.getItem('lost-in-browser-device');
 if(!id){id=crypto.randomUUID();localStorage.setItem('lost-in-browser-device',id);}
 return id;
};
export async function disablePush(){
 const uid=auth.currentUser?.uid;if(!uid||!localStorage.getItem(key(uid)))return;
 await call('unregisterDevice',{deviceId:device()});
 if(await isSupported())await deleteToken(getMessaging(app));
 localStorage.removeItem(key(uid));
}
export function NotificationSettings({run}:{run:(fn:()=>Promise<void>)=>void}){
 const uid=auth.currentUser!.uid,[enabled,setEnabled]=useState(localStorage.getItem(key(uid))==='on'),[message,setMessage]=useState('');
 useEffect(()=>{
  if(!enabled||emulated)return;
  let stop:(()=>void)|undefined,cancelled=false;
  void isSupported().then(async supported=>{
   if(!supported||cancelled)return;
   const registration=await navigator.serviceWorker.ready;
   const token=await getToken(getMessaging(app),{serviceWorkerRegistration:registration,...(settings.vapidKey?{vapidKey:settings.vapidKey}:{})});
   if(cancelled)return;await call('registerDevice',{deviceId:device(),token});
   if(cancelled)return;
   stop=onMessage(getMessaging(app),()=>setMessage('Your trip has a new update. Open the notifications bell to review it.'));
  }).catch(()=>{if(!cancelled)setMessage('Push could not reconnect. Your in-app inbox is still available.');});
  return()=>{cancelled=true;stop?.();};
 },[enabled,uid]);
 return <Section title="Trip notifications"><p>Optional alerts contain a generic trip update. Messages, locations, documents and payment details stay inside the app.</p><Button kind="secondary" onClick={()=>run(async()=>{
  if(enabled){await disablePush();setEnabled(false);setMessage('Push alerts turned off for this browser.');return;}
  if(emulated||!await isSupported())throw Error('Push is unavailable in this browser. Use the in-app inbox.');
  if(await Notification.requestPermission()!=='granted')throw Error('Notifications were not allowed. You can still use the in-app inbox.');
  const registration=await navigator.serviceWorker.ready;
  const token=await getToken(getMessaging(app),{serviceWorkerRegistration:registration,...(settings.vapidKey?{vapidKey:settings.vapidKey}:{})});
  await call('registerDevice',{deviceId:device(),token});localStorage.setItem(key(uid),'on');setEnabled(true);setMessage('Trip alerts enabled for this browser.');
 })}>{enabled?'Turn off push alerts':'Enable push alerts'}</Button><p className="fine" role="status">{message||'The in-app inbox works without push permission.'}</p></Section>;
}
