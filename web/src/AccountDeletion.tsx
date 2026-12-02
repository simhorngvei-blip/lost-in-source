import {useState} from 'react';
import {EmailAuthProvider,reauthenticateWithCredential,signOut} from 'firebase/auth';
import {auth,call} from './firebase';
import {clearVault} from './storage';
import {disablePush} from './notifications';
import {Button,Field,Modal} from './ui';

export function AccountDeletion({run}:{run:(action:()=>Promise<void>)=>void}){
 const [open,setOpen]=useState(false);
 return <><button className="text-button danger" onClick={()=>setOpen(true)}>Delete my account</button>{open&&<Modal title="Delete your Lost In account?" close={()=>setOpen(false)}><p>Transfer or close any trips you organise first. Deletion revokes cloud access and queues removal of your personal files and messages. Group accounting history may remain pseudonymous. This browser’s private vault and downloaded plans will be removed.</p><form onSubmit={event=>{
  event.preventDefault();const password=String(new FormData(event.currentTarget).get('password'));
  run(async()=>{
   const user=auth.currentUser!;const uid=user.uid;
   await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email!,password));
   await disablePush();await call('requestAccountDeletion',{confirm:true});
   await clearVault(uid);
   for(const key of Object.keys(localStorage))if(key.includes(uid))localStorage.removeItem(key);
   await signOut(auth);setOpen(false);history.replaceState(null,'','/');
  });
 }}><Field label="Confirm your password" name="password" type="password" autoComplete="current-password" required/><Button kind="danger">Delete my account and local vault</Button></form></Modal>}</>;
}
