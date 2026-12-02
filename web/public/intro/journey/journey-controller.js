/* Friends → calendar → separate local trips. No account or cloud writes. */
(() => {
const $=s=>document.querySelector(s),cal=$('#lost-in-preview'),frame=$('#workspace-frame'),input=$('#li-destination'),results=$('#destination-results'),leaf=$('.li-leaf'),status=$('.li-status'),dialog=$('#saved-trips');
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),catalogue=LostInPlaces,places=catalogue.featured,key='lost-in-web-picker-history';
let trips=[],storageAvailable=true,activeTrip=null,current=places[0],selected=null,version=0,run=0,ready=false,navTarget=null,navRunning=false,choices=[],option=-1,locked=false;
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),announce=s=>$('#journey-announcement').textContent=s;
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
try{const saved=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(saved))trips=saved.filter(t=>t&&typeof t.id==='string'&&typeof t.destination?.name==='string'&&Array.isArray(t.stops)&&Array.isArray(t.notes));}catch(e){storageAvailable=false;}
function persist(){try{localStorage.setItem(key,JSON.stringify(trips));storageAvailable=true;}catch(e){storageAvailable=false;announce('Storage unavailable. This trip lasts for this session only.');}}
function count(){$('#saved-count').textContent=trips.length?`${trips.length} ${trips.length===1?'chapter':'chapters'} ${storageAvailable?'saved in this browser':'in this session'}`:'Your next chapter is waiting.';}
function stage(s){document.body.dataset.stage=s;cal.hidden=s!=='calendar';cal.inert=s!=='calendar';$('#workspace').hidden=s!=='workspace';$('#workspace').inert=s!=='workspace';}
function lock(v){locked=v;input.disabled=v;$('#already-lost').disabled=v;}
function show(p){
 current=p;cal.dataset.currentPlace=p.name;cal.dataset.destinationId=p.id;
 cal.querySelectorAll('.li-half span').forEach(el=>el.textContent=p.name);
 $('.li-flipper').style.fontSize=Math.max(17,Math.min(innerWidth<600?50:75,(Math.min(440,innerWidth-44)-24)/(Math.max(5,p.name.length)*.58)))+'px';
 LostInBackgrounds.show(p);
 $('.li-place').textContent=(p.country==='Country / territory'?p.name:p.country+' / '+p.name).toUpperCase();
}
async function delay(ms,id){let left=ms,last=performance.now();while(left>0&&id===run&&document.body.dataset.stage==='calendar'){await sleep(Math.min(40,left));const now=performance.now();if(!document.hidden)left-=now-last;last=now;}return id===run&&document.body.dataset.stage==='calendar';}
async function flip(p,interval,id){
 if(reduced.matches){show(p);return true;}
 const duration=interval*.65;cal.dataset.interval=interval;cal.style.setProperty('--li-flip-time',duration+'ms');leaf.classList.remove('li-turn');void leaf.offsetWidth;leaf.classList.add('li-turn');
 if(!await delay(duration/2,id))return false;show(p);if(!await delay(duration/2,id))return false;leaf.classList.remove('li-turn');return delay(interval-duration,id);
}
const next=()=>places[(places.findIndex(p=>p.id===current.id)+1)%places.length];
function sendTrip(t){activeTrip=t;frame.contentWindow.postMessage({type:'lost-in:workspace',trip:t,storageAvailable},'*');}
function focusTrip(){lock(false);frame.contentWindow.postMessage({type:'lost-in:focus'},'*');}
async function animate(id){
 while(id===run&&document.body.dataset.stage==='calendar'){
  if(!selected){cal.dataset.phase=reduced.matches?'idle':'looping';if(reduced.matches){await delay(150,id);continue;}if(!await flip(next(),340,id))return;continue;}
  const revision=version,p=selected;cal.dataset.phase='slowing';status.textContent='Taking you to '+p.name+'…';
  const intervals=reduced.matches?[]:[420,580,780,1050];
  for(let i=0;i<intervals.length;i++){
   if(revision!==version||id!==run)break;
   if(i===intervals.length-1){
    // Give a selected city's photo time to decode before its final flap turn.
    let waited=0;while(LostInBackgrounds.isPending(p.id)&&waited<4000&&revision===version){if(!await delay(80,id))return;waited+=80;}
    if(revision!==version)break;
   }
   if(!await flip(i===intervals.length-1?p:next(),intervals[i],id))return;
  }
  if(revision!==version)continue;if(id!==run)return;
  show(p);cal.dataset.phase='settled';status.textContent='Your '+p.name+' chapter starts here.';
  if(!await delay(reduced.matches?180:650,id))return;if(revision!==version)continue;
  while(!ready){if(!await delay(80,id))return;if(revision!==version)break;}if(revision!==version)continue;
  lock(true);closeResults();cal.dataset.phase='departing';
  const now=new Date().toISOString(),trip={id:crypto.randomUUID(),destination:p,createdAt:now,updatedAt:now,lastOpenedAt:now,screen:'Trip',stops:[],notes:[],expenses:[],photos:[]};
  trips.unshift(trip);persist();sendTrip(trip);count();
  playAirplaneSwirlTransition({onPeakSwap:()=>{run++;stage('workspace');announce('Lost In '+p.name+'. Your new workspace.');},onComplete:focusTrip});return;
 }
}
function closeResults(){results.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');option=-1;}
function search(){
 const query=input.value.trim();choices=catalogue.search(query);if(query)choices.push({id:'custom-'+query.toLowerCase(),name:query,country:'Your destination',lat:null,lon:null,custom:true});
 results.replaceChildren();choices.forEach((p,i)=>{const li=document.createElement('li');li.id='place-option-'+i;li.role='option';li.dataset.index=i;li.setAttribute('aria-selected','false');const name=document.createElement('strong');name.textContent=p.custom?'Use “'+p.name+'”':p.name;const meta=document.createElement('small');meta.textContent=p.custom?'Custom place · no map coordinates':p.country;li.append(name,meta);results.append(li);});
 results.hidden=false;input.setAttribute('aria-expanded','true');option=-1;
}
function choose(p){if(locked)return;selected=p;version++;LostInBackgrounds.prepare(p);input.value=p.name;closeResults();status.textContent='Taking you to '+p.name+'…';}
input.addEventListener('input',()=>{selected=null;version++;status.textContent='Somewhere worth getting lost.';search();});
input.addEventListener('focus',()=>{if(!locked)search();});
input.addEventListener('keydown',e=>{
 if(e.key==='Escape'){closeResults();return;}
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(results.hidden)search();option=(option+(e.key==='ArrowDown'?1:-1)+choices.length)%choices.length;results.querySelectorAll('[role=option]').forEach((el,i)=>el.setAttribute('aria-selected',String(i===option)));input.setAttribute('aria-activedescendant','place-option-'+option);results.children[option]?.scrollIntoView({block:'nearest'});}
 if(e.key==='Enter'&&!results.hidden){e.preventDefault();if(option>=0)choose(choices[option]);else if(input.value.trim())choose(choices[0]);}
});
results.addEventListener('pointerdown',e=>{const el=e.target.closest('[data-index]');if(el){e.preventDefault();choose(choices[Number(el.dataset.index)]);}});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.destination-search'))closeResults();});
$('.li-form').addEventListener('submit',e=>e.preventDefault());
function enterCalendar(){stage('calendar');selected=null;version++;input.value='';lock(false);leaf.classList.remove('li-turn');status.textContent='Somewhere worth getting lost.';show(places[0]);count();announce('Choose a destination, or dive back into a saved trip.');input.focus({preventScroll:true});closeResults();animate(++run);}
$('#already-lost').addEventListener('click',()=>{
 if(locked)return;run++;selected=null;version++;leaf.classList.remove('li-turn');cal.dataset.phase='library';closeResults();
 $('#saved-list').innerHTML=trips.length?trips.slice().sort((a,b)=>(b.lastOpenedAt||b.updatedAt).localeCompare(a.lastOpenedAt||a.updatedAt)).map(t=>`<button class="saved-trip" data-trip="${escape(t.id)}"><span class="saved-stamp" aria-hidden="true">↗</span><span><small>${escape(t.destination.country)}</small><strong>Lost In ${escape(t.destination.name)}</strong><em>${t.stops.length} ${t.stops.length===1?'plan':'plans'} · ${new Date(t.createdAt).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})} · ${escape(t.screen||'Trip')}</em></span><span class="dive-label">Dive back in ↑</span></button>`).join(''):'<div class="saved-empty"><span aria-hidden="true">↗</span><h3>No chapters here yet.</h3><p>Choose your first destination. It will be waiting here whenever you return.</p><button id="first-trip">Find somewhere new</button></div>';
 $('.saved-disclosure').textContent=storageAvailable?'Workspaces saved in this browser. Cloud sync is not connected.':'Storage unavailable. These trips last for this session only.';
 dialog.showModal();$('#close-saved').focus();
});
function closeLibrary(){if(locked)return;dialog.close();status.textContent='Somewhere worth getting lost.';$('#already-lost').focus();animate(++run);}
$('#close-saved').addEventListener('click',closeLibrary);dialog.addEventListener('cancel',e=>{e.preventDefault();closeLibrary();});
dialog.addEventListener('click',async e=>{
 if(e.target.closest('#first-trip')){closeLibrary();input.focus();return;}
 const card=e.target.closest('[data-trip]');if(!card||locked)return;const trip=trips.find(t=>t.id===card.dataset.trip);if(!trip)return;
 lock(true);$('#close-saved').disabled=true;card.classList.add('diving');dialog.dataset.phase='diving';
 if(!reduced.matches)await delay(420,run);while(!ready)await sleep(40);
 trip.lastOpenedAt=new Date().toISOString();persist();sendTrip(trip);
 dialog.close();delete dialog.dataset.phase;$('#close-saved').disabled=false;show(trip.destination);cal.dataset.phase='resuming';status.textContent='Diving back into '+trip.destination.name+'…';
 playAirplaneSwirlTransition({direction:'up',onPeakSwap:()=>{run++;stage('workspace');announce('Welcome back to '+trip.destination.name+'. Your progress is restored.');},onComplete:focusTrip});
});
function navigate(){if(navRunning||!navTarget)return;navRunning=true;let applied;playAirplaneSwirlTransition({onPeakSwap:()=>{applied=navTarget;frame.contentWindow.postMessage({type:'lost-in:navigate',screen:applied},'*');},onComplete:()=>{navRunning=false;if(navTarget!==applied)navigate();else navTarget=null;}});}
window.addEventListener('message',e=>{
 if(e.source!==frame.contentWindow)return;
 if(e.data?.type==='lost-in:ready'){ready=true;if(activeTrip)sendTrip(activeTrip);}
 if(e.data?.type==='lost-in:save'&&activeTrip&&e.data.trip?.id===activeTrip.id){const incoming=e.data.trip;if(!Array.isArray(incoming.stops)||!Array.isArray(incoming.notes))return;const index=trips.findIndex(t=>t.id===activeTrip.id);activeTrip={...activeTrip,stops:incoming.stops,notes:incoming.notes,screen:incoming.screen,updatedAt:new Date().toISOString()};trips[index]=activeTrip;persist();frame.contentWindow.postMessage({type:'lost-in:saved',storageAvailable},'*');}
 if(document.body.dataset.stage!=='workspace')return;
 if(e.data?.type==='lost-in:new-trip'&&!navRunning)enterCalendar();
 if(e.data?.type==='lost-in:replay'&&!navRunning)enterCalendar();
 if(e.data?.type==='lost-in:request-nav'&&['Trip','Photos','Chat','Map','Money','Plan','More','Documents','Assistant'].includes(e.data.screen)){navTarget=e.data.screen;navigate();}
});
reduced.addEventListener('change',()=>{version++;leaf.classList.remove('li-turn');});document.addEventListener('visibilitychange',()=>leaf.style.animationPlayState=document.hidden?'paused':'running');window.addEventListener('resize',()=>show(current));
frame.src='workspace.html';show(places[0]);enterCalendar();
})();

addEventListener('message',e=>{if(e.origin===location.origin&&e.data?.type==='lost-in:deliver-destination')parent.postMessage({type:'lost-in:destination',destination:e.data.destination},location.origin)});
document.addEventListener('click',e=>{if(e.target.closest('#already-lost')){e.preventDefault();e.stopImmediatePropagation();parent.postMessage({type:'lost-in:open-trips'},location.origin);}},true);
