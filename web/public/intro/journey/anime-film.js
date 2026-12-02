/* Lost In: approved raster art, separately composited cels, and an authored camera. */
(() => {
 'use strict';
 const clamp=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t;
 const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
 const PRELUDE=7.1,ART_SECONDS=PRELUDE+9.3,DURATION=ART_SECONDS/.9*1000;
 const images={},files={entry1:'entry-threshold.webp',entry2:'entry-inside.webp',entry3:'entry-table.webp',discussion:'discussion-framed.webp',rest:'ari-rest-hd.png',windup:'ari-windup-hd.png',throw:'ari-throw-hd.png',follow:'ari-follow-hd.png',room:'room.webp',table:'table.webp',friends:'friends-poses.webp',map:'map.webp',rear:'ari-rear.webp'};
 let preparation,ready=false;
 function prepare(){
  if(!preparation)preparation=Promise.all(Object.entries(files).map(([key,file])=>new Promise(resolve=>{
   const im=new Image();let ended=false;
   const complete=ok=>{if(ended)return;ended=true;clearTimeout(timer);resolve(ok);};
   const timer=setTimeout(()=>complete(false),12000);
   im.onload=()=>{images[key]=im;im.decode().then(()=>complete(true),()=>complete(false));};im.onerror=()=>complete(false);im.src='assets/anime/'+file;
  }))).then(results=>(ready=results.every(Boolean)));
  return preparation;
 }
 function cover(c,im,x,y,w,h){const s=Math.max(w/im.width,h/im.height),sw=w/s,sh=h/s;c.drawImage(im,(im.width-sw)/2,(im.height-sh)/2,sw,sh,x,y,w,h);}
 const frameAt=t=>t<2.70?0:t<3.65?1:t<3.73?2:t<3.82?3:t<3.94?4:t<4.10?5:t<4.30?6:7;
 function sprite(c,im,cell,box,angle=0,breathe=0){
  c.save();c.translate(box.x+box.w*.5,box.y+box.h);c.rotate(angle);
  c.drawImage(im,...cell,-box.w*.5,-box.h-breathe,box.w,box.h+breathe);c.restore();
 }
 function geometry(W,H){
  const mobile=W/H<.95;
  if(!mobile)return {mobile,w:1672,h:941,ari:{x:590,y:105,w:760,h:760},friends:[{x:10,y:140,w:390,h:686},{x:335,y:190,w:390,h:710},{x:620,y:195,w:380,h:715}],floor:840};
  const h=1000*H/W,floor=h*.79;
  return {mobile,w:1000,h,floor,ari:{x:210,y:floor-820,w:820,h:820},friends:[{x:-100,y:floor-890,w:430,h:890},{x:135,y:floor-775,w:375,h:775},{x:440,y:floor-955,w:365,h:755}]};
 }
 // All four full-resolution cels share the same head/belt registration and box.
 function hand(g,frame){const b=g.ari;const grip=frame<4?[.349,.197]:[.85,.219];return {x:b.x+b.w*grip[0],y:b.y+b.h*grip[1]};}
 function fitMapCamera(W,H,world,cam){
  const a=cam.roll||0,co=Math.abs(Math.cos(a)),si=Math.abs(Math.sin(a));
  const bounds=world.bounds||{left:0,top:0,right:world.w,bottom:world.h};
  const z=Math.max(cam.z,(co+si*H/W)*world.w/(bounds.right-bounds.left),(si+co*H/W)*world.w/(bounds.bottom-bounds.top));
  const scale=W/world.w*z,halfX=(co*W+si*H)/2/scale,halfY=(si*W+co*H)/2/scale;
  return {...cam,z,x:Math.max(bounds.left+halfX,Math.min(bounds.right-halfX,cam.x)),y:Math.max(bounds.top+halfY,Math.min(bounds.bottom-halfY,cam.y))};
 }
 function camera(c,W,H,g,cam){const s=W/g.w*cam.z;c.translate(W/2,H/2);c.rotate(cam.roll||0);c.scale(s,s);c.translate(-cam.x,-cam.y);return s;}
 function screen(W,H,g,cam,p){const s=W/g.w*cam.z,dx=p.x-cam.x,dy=p.y-cam.y,a=cam.roll||0;return {x:(W/2+(dx*Math.cos(a)-dy*Math.sin(a))*s)/W,y:(H/2+(dx*Math.sin(a)+dy*Math.cos(a))*s)/H};}
 function dart(c,x,y,angle,size=1,alpha=1){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);c.globalAlpha*=alpha;
  const metal=c.createLinearGradient(0,-3,0,3);metal.addColorStop(0,'#fff3cf');metal.addColorStop(.5,'#cbbb94');metal.addColorStop(1,'#776343');
  c.fillStyle=metal;c.beginPath();c.moveTo(-34,-3);c.lineTo(22,-2);c.lineTo(48,0);c.lineTo(22,2);c.lineTo(-34,3);c.closePath();c.fill();
  c.fillStyle='#d96036';c.beginPath();c.moveTo(-30,-2);c.lineTo(-54,-15);c.lineTo(-67,-13);c.lineTo(-58,0);c.lineTo(-67,13);c.lineTo(-52,14);c.lineTo(-30,2);c.closePath();c.fill();
  c.strokeStyle='#f6b875';c.lineWidth=1;c.beginPath();c.moveTo(-64,-12);c.lineTo(-33,0);c.lineTo(-62,11);c.stroke();
  c.strokeStyle='#6e6047';c.lineWidth=2;for(let k=0;k<4;k++){c.beginPath();c.moveTo(-22+k*4,-3);c.lineTo(-22+k*4,3);c.stroke();}c.restore();
 }
 let roomCache;
 function room(c,g,t,frame){
  const rows=[0,1,2].map(i=>t>3.70+i*.09?1:0),key=`${g.w}:${g.h}:${rows.join('')}`;
  // Bake the scenery and rear cels once per pose, rather than resampling three
  // transparent atlases on every camera frame. Only one background is retained.
  if(roomCache?.key!==key){
   const layer=document.createElement('canvas');layer.width=g.w;layer.height=Math.ceil(g.h);const b=layer.getContext('2d');b.imageSmoothingQuality='high';
   if(g.mobile)cover(b,images.room,0,0,g.w,g.h);else b.drawImage(images.room,0,0,g.w,g.h);
   for(const i of [0,2,1]){const cellW=images.friends.width/3,cellH=images.friends.height/2;sprite(b,images.friends,[i*cellW+2,rows[i]*cellH+2,cellW-4,cellH-4],g.friends[i]);}
   roomCache={key,layer};
  }
  c.drawImage(roomCache.layer,0,0,g.w,g.h);
  // Keep the dart fixed to the measured hand while the preparation cels change.
  const breath=frame<2?Math.sin(t*2)*1.3:0;
  const pose=t<1.8?'rest':frame<4?'windup':frame<6?'throw':'follow',im=images[pose];
  sprite(c,im,[0,0,im.width,im.height],g.ari,0,breath);
  if(t>=1.8&&t<3.82){const p=hand(g,frame);dart(c,p.x+2,p.y-breath,-.04,.73);}
  if(t>=3.82&&t<4.45){const p=hand(g,4),f=clamp((t-3.82)/.63);dart(c,p.x+f*520,p.y-f*60,-.12,.73-f*.2);}
  // The same table artwork occludes the cutout bases, keeping them grounded.
  c.save();
  if(g.mobile){const tw=2400,th=tw*images.table.height/images.table.width;c.drawImage(images.table,-700,g.floor-th*.60-12,tw,th);}
  else{
   c.beginPath();c.moveTo(0,706);c.lineTo(275,695);c.lineTo(598,745);c.lineTo(598,834);c.lineTo(1672,855);c.lineTo(1672,941);c.lineTo(0,941);c.closePath();c.clip();c.drawImage(images.room,0,0,g.w,g.h);
  }
  c.restore();
 }
 function particles(c,W,H,t){
  c.save();c.fillStyle='#ffe4ab';for(let i=0;i<12;i++){const x=((i*197.31+t*(2+i%3))%(W+40))-20,y=((i*103.71-t*3)%(H+30)+H+30)%(H+30);c.globalAlpha=.08+.10*(.5+.5*Math.sin(t+i));c.beginPath();c.arc(x,y,.65+i%3*.28,0,Math.PI*2);c.fill();}c.restore();
 }
 // Three entrance keyframes: begin at the threshold, without the redundant exterior.
 // are authored together; never translate a cutout over a separately moving floor.
 function entrance(c,W,H,t){
  const mobile=W/H<.95,step=1+Math.min(2,Math.floor(t/.9)),im=images['entry'+step];
  c.fillStyle='#28332d';c.fillRect(0,0,W,H);
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  if(mobile){
   // Small top/bottom safe areas retain full shoes and all four faces, without stretching.
   const pad=Math.max(54,H*.071),height=H-pad*2,sw=im.height*W/height;
   const focus=[1130,1145,1150,1015][step]/1672*im.width;
   const sx=Math.max(0,Math.min(im.width-sw,focus-sw/2));
   c.drawImage(im,sx,0,sw,im.height,0,pad,W,height);
  }else cover(c,im,0,0,W,H);
  document.getElementById('intro-overlay').dataset.entryFrame=['outside','threshold','inside','table'][step];
  return {shot:'01 / Come on in',caption:'Every adventure starts with your people.',cel:'walk-'+step};
 }
 function discussion(c,W,H,t){
  const second=t>=4.8,row=second?1:0,local=second?(t-4.8)/2.3:(t-2.7)/2.1,k=ease(local);
  const im=images.discussion,sw=im.width,sh=im.height/2,mobile=W/H<.95;
  c.save();
  if(!mobile){
   // Reframe the two authored acting cels around faces and the map, without stretching.
   const zoom=mix(1,1.035,k),cropW=sw/zoom,cropH=Math.min(sh,cropW*H/W);
   const sx=(sw-cropW)*(second?.42:.55),sy=Math.min(sh-cropH,sh*.58-cropH*.5);
   c.drawImage(im,sx,row*sh+Math.max(0,sy),cropW,cropH,0,0,W,H);
  }else{
   // Two simultaneous conversational views keep all four faces readable in portrait.
   const panels=[{x:0,w:.53,y:0,h:H*.50},{x:.48,w:.52,y:H*.50+3,h:H*.50-3}];
   for(const panel of panels){
    const cropW=sw*panel.w/mix(1,1.025,k),cropH=cropW*panel.h/W;
    const sx=Math.min(sw-cropW,sw*panel.x),sy=Math.max(0,Math.min(sh-cropH,sh*.59-cropH*.5));
    c.drawImage(im,sx,row*sh+sy,cropW,cropH,0,panel.y,W,panel.h);
   }
   c.fillStyle='#2d3026';c.fillRect(0,H*.50,W,3);
  }
  c.restore();
  return {shot:second?'03 / Somewhere new':'02 / Where should we go?',caption:second?'Noah: “Somewhere none of us has been.”':'Maya: “So… where are we going?”',cel:'discussion-'+row};
 }
 function draw(c,W,H,p){
  if(!ready)return null;
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='low';
  const elapsed=Math.min(ART_SECONDS,p*DURATION/1000);
  if(elapsed<PRELUDE){
   c.fillStyle='#34382b';c.fillRect(0,0,W,H);
   const scene=elapsed<2.7?entrance(c,W,H,elapsed):discussion(c,W,H,elapsed);
   particles(c,W,H,elapsed);
   document.getElementById('intro-overlay').dataset.cel=scene.cel;
   return {...scene,origin:{x:.55,y:.45,size:1},copyOpacity:0,progress:elapsed/ART_SECONDS};
  }
  const t=elapsed-PRELUDE,g=geometry(W,H),hero=g.ari;
  let shot,origin={x:.55,y:.45,size:1},frame=frameAt(t),cam;
  c.fillStyle='#34382b';c.fillRect(0,0,W,H);c.save();
  if(t<4.45){
   if(t<1.8){const k=ease(t/1.8);cam={x:g.mobile?500:mix(825,850,k),y:g.mobile?g.floor-550:mix(476,470,k),z:g.mobile?mix(1,1.055,k):mix(1.13,1.18,k)};shot='01 / Your people';}
   else if(t<3.2){const k=ease((t-1.8)/1.4);cam={x:hero.x+hero.w*.57,y:hero.y+hero.h*.30,z:g.mobile?mix(1.65,1.78,k):mix(1.72,1.87,k),roll:mix(-.018,-.008,k)};shot='02 / One wild idea';}
   else if(t<3.65){const k=ease((t-3.2)/.45),a=hand(g,1);cam={x:a.x-30,y:a.y+55,z:g.mobile?1.9:1.8,roll:mix(-.008,0,k)};shot='03 / The anticipation';}
   else {const k=ease((t-3.65)/.80);cam={x:hero.x+hero.w*.68,y:hero.y+hero.h*.30,z:g.mobile?1.65:1.75,roll:mix(-.01,0,k)};shot='04 / Let it fly';}
   cam=fitMapCamera(W,H,g,cam);camera(c,W,H,g,cam);room(c,g,t,frame);
  }else if(t<5.2){
   const k=ease((t-4.45)/.75),world={w:1672,h:941},cam2=fitMapCamera(W,H,world,{x:g.mobile?mix(1210,1250,k):mix(930,1010,k),y:470,z:g.mobile?Math.max(4.1,H/W*1672/941):1.18});
   // A separately drawn rear view supplies the actual change of angle.
   c.save();camera(c,W,H,world,cam2);c.drawImage(images.map,0,0,1672,941);
   if(!g.mobile){const rearW=1150,rearH=rearW*941/1672;c.drawImage(images.rear,-100-k*35,941-rearH+16,rearW,rearH);dart(c,mix(1060,1270,k),mix(475,400,k),-.16,mix(.68,.45,k));}
   c.restore();
   if(g.mobile){const rw=W*1.5,rh=rw*941/1672;c.drawImage(images.rear,-W*.15-k*8,H-rh+15,rw,rh);dart(c,mix(W*.60,W*.91,k),mix(H*.66,H*.39,k),-.30,mix(.38,.26,k));}
   shot='05 / Over the shoulder';
  }else{
   const world={w:1672,h:941,bounds:{left:224,top:142,right:1458,bottom:792}},target={x:1319,y:370};
   const f=ease((t-5.2)/1.5),x=mix(630,target.x,f),y=mix(450,target.y,f)-Math.sin(f*Math.PI)*55;
   const settle=ease((t-6.7)/.85),lift=ease((t-7.75)/1.55);
   const mapCam=fitMapCamera(W,H,world,{x:t<6.7?x+65*(1-f):target.x-lift*30,y:g.mobile?470:(t<6.7?y:target.y+mix(12,60,lift)),z:g.mobile?Math.max(mix(4.05,4.0,lift),H/W*1672/941):mix(1.7,1.55,lift),roll:t<6.7?-.018*Math.sin(f*Math.PI):0});
   const scale=camera(c,W,H,world,mapCam);c.drawImage(images.map,0,0,1672,941);
   if(t<6.7){dart(c,x-48*.85,y,-.10,.85);shot='06 / A thousand possibilities';}
   else{
    c.save();c.globalAlpha=1-ease((t-7.72)/.3);dart(c,target.x-48*.58,target.y,Math.sin(settle*25)*Math.exp(-settle*8)*.06,.58);c.restore();
    c.fillStyle='#df6942';c.beginPath();c.arc(target.x,target.y,4,0,Math.PI*2);c.fill();
    const ring=clamp((t-6.7)/.8);c.strokeStyle=`rgba(241,154,89,${.6*(1-ring)})`;c.lineWidth=1.6;c.beginPath();c.arc(target.x,target.y,8+ring*30,0,Math.PI*2);c.stroke();
    if(t<7.75){shot='07 / Somewhere new';}
    else{
     const plane={x:target.x+lift*95,y:target.y-lift*70};const size=.24+lift*.70;
     window.drawStylizedAirplane?.(c,plane.x,plane.y,-.65,size);
     origin={...screen(W,H,world,mapCam,plane),size:size*scale};shot='08 / Your next chapter';
    }
   }
  }
  c.restore();particles(c,W,H,t);
  const vignette=c.createRadialGradient(W*.52,H*.45,Math.min(W,H)*.3,W*.5,H*.5,Math.max(W,H)*.8);vignette.addColorStop(0,'#1d241900');vignette.addColorStop(1,'#16251945');c.fillStyle=vignette;c.fillRect(0,0,W,H);
  document.getElementById('intro-overlay').dataset.cel=String(frame);
  const number=Number(shot.slice(0,2))+3;
  shot=String(number).padStart(2,'0')+shot.slice(2);
  const caption=t<3.2?'Ari: “Let’s leave it to chance.”':t<6.7?'A little courage. A whole world.':'Where will your story begin?';
  return {shot,caption,origin,copyOpacity:0,progress:elapsed/ART_SECONDS};
 }
 window.LostInAnimeFilm={prepare,draw,fitMapCamera,duration:DURATION,handoff:.9,version:'2.2-bounded-map-hd-cels',get ready(){return ready;}};
})();
