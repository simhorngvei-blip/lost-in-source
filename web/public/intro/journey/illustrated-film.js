/* Original layered illustration and character animation for Lost In.
   Shot planning informed by DirectorSKILL; artwork is authored for this project. */
(() => {
  'use strict';
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>{x=clamp(x);return x*x*x*(x*(x*6-15)+10);};
  const mix=(a,b,t)=>a+(b-a)*t;
  const ink='#253e3a',cream='#f6e8c9',coral='#dc6845';
  let mapPath,grain;
  const path=(c,d,fill,stroke,width=1)=>{const p=new Path2D(d);if(fill){c.fillStyle=fill;c.fill(p);}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p);}};
  const ellipse=(c,x,y,rx,ry,fill,angle=0)=>{c.fillStyle=fill;c.beginPath();c.ellipse(x,y,rx,ry,angle,0,Math.PI*2);c.fill();};
  const line=(c,points,color,width=2)=>{c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();};
  const rect=(c,x,y,w,h,r,fill)=>{c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();};
  const text=(c,t,x,y,size=12,color=ink,font='Manrope')=>{c.fillStyle=color;c.font=`500 ${size}px ${font}`;c.fillText(t,x,y);};
  // Rounded material lighting: a broad key, soft midtone and shaded far edge.
  function material(c,color,x=-60,y=-210,w=120,h=300){
    const rgb=color.match(/\w\w/g).map(x=>parseInt(x,16));
    const tint=(amount)=>'#'+rgb.map(v=>Math.round(amount>0?v+(255-v)*amount:v*(1+amount)).toString(16).padStart(2,'0')).join('');
    const g=c.createLinearGradient(x,y,x+w,y+h*.12);g.addColorStop(0,tint(-.08));g.addColorStop(.28,tint(.25));g.addColorStop(.56,color);g.addColorStop(1,tint(-.32));return g;
  }
  function paper(c,x,y,w,h,opacity=.2){
    if(!grain){grain=document.createElement('canvas');grain.width=grain.height=256;const g=grain.getContext('2d');const pixels=g.createImageData(256,256);let seed=1701;for(let i=0;i<pixels.data.length;i+=4){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;const light=(seed>>>0)%2;pixels.data[i]=light?255:38;pixels.data[i+1]=light?250:49;pixels.data[i+2]=light?222:35;pixels.data[i+3]=(seed>>>0)%32;}g.putImageData(pixels,0,0);}
    c.save();c.globalAlpha=opacity*.32;c.fillStyle=c.createPattern(grain,'repeat');c.fillRect(x,y,w,h);c.restore();
  }
  function continents(c,x,y,w,h){
    if(!mapPath){mapPath=new Path2D();for(const ring of window.LOST_IN_LAND||[]){ring.forEach(([lon,lat],i)=>{const x=(lon+180)/360,y=(90-lat)/180;i?mapPath.lineTo(x,y):mapPath.moveTo(x,y);});mapPath.closePath();}}
    c.save();c.translate(x,y);c.scale(w,h);c.fillStyle='#688c72';c.fill(mapPath);c.restore();
  }
  function atlas(c,b){
    c.save();c.shadowColor='#122a3240';c.shadowBlur=35;c.shadowOffsetY=18;
    // Extruded frame: the recessed map sits in front of a visible side and base.
    path(c,`M${b.x-22} ${b.y-24} L${b.x+b.w+22} ${b.y-24} L${b.x+b.w+42} ${b.y-6} L${b.x+b.w+42} ${b.y+b.h+43} L${b.x-2} ${b.y+b.h+43} L${b.x-22} ${b.y+b.h+24} Z`,'#6c4d37');
    rect(c,b.x-22,b.y-24,b.w+44,b.h+48,5,'#aa6f46');c.shadowBlur=0;c.shadowOffsetY=0;
    line(c,[[b.x-20,b.y-22],[b.x+b.w+20,b.y-22]],'#f6d7a6',3);
    rect(c,b.x-13,b.y-15,b.w+26,b.h+30,3,'#edc791');
    rect(c,b.x,b.y,b.w,b.h,1,'#ecdcb7');
    c.save();c.beginPath();c.rect(b.x,b.y,b.w,b.h);c.clip();
    for(let i=1;i<12;i++)line(c,[[b.x+b.w*i/12,b.y],[b.x+b.w*i/12,b.y+b.h]],'#c4c19f',.7);
    for(let i=1;i<6;i++)line(c,[[b.x,b.y+b.h*i/6],[b.x+b.w,b.y+b.h*i/6]],'#c4c19f',.7);
    continents(c,b.x+10,b.y+18,b.w-20,b.h-36);
    paper(c,b.x,b.y,b.w,b.h,.7);c.restore();
    text(c,'THE WORLD IS STILL WIDE.',b.x+22,b.y+30,10,'#4e6555');
    // A compass rose is a fixed location anchor across the camera move.
    c.save();c.translate(b.x+b.w*.14,b.y+b.h*.75);
    c.strokeStyle='#859277';c.lineWidth=1;c.beginPath();c.arc(0,0,21,0,Math.PI*2);c.stroke();
    path(c,'M0 -28 L5 -4 L24 0 L5 4 L0 28 L-5 4 L-24 0 L-5 -4 Z','#8b977a');
    text(c,'N',-3,-32,8,'#65745f');c.restore();
    c.restore();
  }
  function leaf(c,x,y,length,angle,color){c.save();c.translate(x,y);c.rotate(angle);path(c,`M0 0 Q${length*.2} ${-length*.8} ${length} 0 Q${length*.2} ${length*.35} 0 0`,color);line(c,[[0,0],[length*.8,-2]],'#b6bd8b55',1);c.restore();}
  function plant(c,x,y,s=1){
    c.save();c.translate(x,y);c.scale(s,s);
    path(c,'M-30 0 L-23 65 Q0 78 23 65 L30 0 Z','#b76c48');ellipse(c,0,0,30,8,'#6c5038');
    for(let i=0;i<7;i++){const angle=-2.7+i*.37;const len=82+i%3*17;line(c,[[0,4],[Math.cos(angle)*len,Math.sin(angle)*len]],'#455f43',3);leaf(c,Math.cos(angle)*len*.6,Math.sin(angle)*len*.6,55,angle-.25,i%2?'#708355':'#48674e');}c.restore();
  }
  function postcard(c,x,y,angle,kind){
    c.save();c.translate(x,y);c.rotate(angle);rect(c,-4,-4,91,69,1,'#fff3d9');rect(c,0,0,83,49,0,kind?'#c98768':'#78999a');
    path(c,kind?'M0 49 L20 22 L34 35 L56 10 L83 49 Z':'M0 38 Q20 28 39 39 T83 33 L83 49 L0 49 Z',kind?'#765d59':'#426d6c');
    ellipse(c,64,13,7,7,'#f4d492');line(c,[[5,57],[50,57]],'#b4a78a',1);rect(c,25,-9,28,12,1,'#ddbd89aa');c.restore();
  }
  function room(c,g,p){
    const {w,h,b}=g;
    const paint=c.createLinearGradient(0,0,w,h);paint.addColorStop(0,'#f5e3bc');paint.addColorStop(.55,'#d8d2ad');paint.addColorStop(1,'#a3b6a2');
    c.fillStyle=paint;c.fillRect(-w,-h,w*3,h*3);
    const floor=c.createLinearGradient(0,h*.76,0,h*1.25);floor.addColorStop(0,'#a19f7e');floor.addColorStop(1,'#d4be91');c.fillStyle=floor;c.fillRect(-w,h*.78,w*3,h*2);
    // Planks converge at a vanishing point; the floor has spatial depth.
    for(let i=-12;i<20;i++)line(c,[[w*.62+(i-4)*25,h*.78],[w*.62+(i-4)*175,h*1.4]],'#6f77572c',1.4);
    for(let i=1;i<10;i++){const yy=h*.78+i*i*4;line(c,[[-w,yy],[w*2,yy]],'#6f77572c',1);}
    line(c,[[-w,h*.78],[w*2,h*.78]],'#77866a',7);line(c,[[-w,h*.78-5],[w*2,h*.78-5]],'#e1d5ae',3);
    const wx=g.mobile?-175:65,wy=g.mobile?320:220;
    c.save();c.shadowColor='#334b4050';c.shadowBlur=18;c.shadowOffsetX=14;c.shadowOffsetY=10;rect(c,wx-15,wy-15,250,365,110,'#87947d');c.restore();rect(c,wx-6,wy-9,232,351,104,'#f6e9c6');
    c.save();c.beginPath();c.roundRect(wx,wy,220,335,98);c.clip();
    const sky=c.createLinearGradient(0,wy,0,wy+335);sky.addColorStop(0,'#eab482');sky.addColorStop(1,'#f8e5b9');c.fillStyle=sky;c.fillRect(wx,wy,220,335);
    ellipse(c,wx+140,wy+120,49,49,'#f8ecc6');
    path(c,`M${wx} ${wy+335} L${wx} ${wy+240} Q${wx+60} ${wy+195} ${wx+105} ${wy+240} T${wx+220} ${wy+210} L${wx+220} ${wy+335} Z`,'#a1ae8f');
    line(c,[[wx+110,wy],[wx+110,wy+335]],'#e8d6ad',10);line(c,[[wx,wy+180],[wx+220,wy+180]],'#e8d6ad',9);c.restore();
    // The light direction remains camera-left in every shot.
    path(c,`M${wx+10} ${wy+180} L${wx+210} ${wy+180} L${w*.85} ${h*.89} L${w*.2} ${h*.89} Z`,'#fff0c526');
    atlas(c,b);
    if(!g.mobile){postcard(c,720,310,-.12,0);postcard(c,745,405,.08,1);plant(c,1450,730,1.1);}
    else {postcard(c,815,890,.08,1);plant(c,850,1140,1.1);}
    // Copper pendant and its cone of soft light.
    const lx=g.mobile?740:510,ly=g.mobile?190:90;
    line(c,[[lx,-100],[lx,ly]],'#655f4b',3);
    path(c,`M${lx-50} ${ly+55} Q${lx-46} ${ly} ${lx} ${ly} Q${lx+46} ${ly} ${lx+50} ${ly+55} Z`,'#ad6743');
    ellipse(c,lx,ly+55,50,9,'#f9d998');
    paper(c,-w,-h,w*3,h*3,.6);
  }
  // All joints share this pose, so the dart leaves the actual hand with no jump.
  function throwingPose(p){
    const wind=ease((p-.18)/.13),release=ease((p-.32)/.08),follow=ease((p-.40)/.11);
    const upper=mix(.55,-.75,wind)+release*.35+follow*.22;
    const lower=mix(-.65,-1.75,wind)+release*1.50+follow*.24;
    const elbow={x:34+Math.cos(upper)*48,y:-115+Math.sin(upper)*48};
    const hand={x:elbow.x+Math.cos(lower)*47,y:elbow.y+Math.sin(lower)*47};
    return {elbow,hand,upper,lower,lean:mix(-.035,.045,release)};
  }
  function character(c,x,y,style,p,index,thrower=false){
    if(window.LostInCartoonCharacters){
      const react=ease((p-.39-index*.012)/.1)*(1-ease((p-.62)/.15));
      return window.LostInCartoonCharacters.draw(c,x,y,style,p,index,thrower,throwingPose(p),react);
    }
    const breathe=Math.sin(p*28+index*1.8)*1.1;
    const react=ease((p-.39-index*.012)/.1)*(1-ease((p-.62)/.15));
    const pose=throwingPose(p);
    const lean=thrower?pose.lean:Math.sin(p*7+index)*.025-react*.025;
    // Each friend occupies a separate depth plane with their own contact shadow.
    c.save();c.translate(x,y+116);c.scale(1.7,.3);const shadow=c.createRadialGradient(0,0,1,0,0,48);shadow.addColorStop(0,'#243d3b44');shadow.addColorStop(1,'#243d3b00');ellipse(c,0,0,48,48,shadow);c.restore();
    c.save();c.translate(x,y+breathe);c.rotate(lean);
    style={...style,shirt:material(c,style.shirt),skin:material(c,style.skin,-30,-210,70,90),pants:material(c,style.pants,-50,0,100,130)};
    // Trouser legs and shoes; jointed silhouettes instead of stick limbs.
    path(c,'M-35 -51 Q-43 -5 -42 48 L-48 99 L-22 102 L-5 23 L5 -25 Z',style.pants);
    path(c,'M-5 -40 L35 -46 Q40 15 23 105 L-2 105 L2 34 L-12 -3 Z',style.pants);
    path(c,'M-49 94 Q-27 90 -18 103 L-12 115 Q-38 122 -63 113 L-63 106 Z',ink);
    path(c,'M-3 99 Q18 96 26 108 L42 115 Q22 125 -7 116 Z',ink);
    line(c,[[-61,114],[-20,117]],'#e2d4af',3);line(c,[[-6,117],[35,118]],'#e2d4af',3);
    // Softly asymmetric shirt with folded fabric and a coloured shadow plane.
    path(c,'M-21 -151 Q-58 -144 -63 -110 L-48 -67 L-40 -28 Q1 -15 42 -34 L44 -115 Q38 -148 15 -153 Z',style.shirt);
    path(c,'M-21 -148 Q-49 -139 -54 -114',null,'#fff2cf65',2.2);
    path(c,'M-46 -120 Q-37 -81 -40 -28 Q-9 -20 6 -25 Q-35 -49 -20 -104 Z',style.shade);
    line(c,[[-32,-78],[-25,-57],[-29,-40]],'#223e3b35',1.4);
    // Neck, collar and a profile with nose, ear, eyes, eyebrows and a smile.
    path(c,'M-13 -173 L-13 -145 Q-1 -132 16 -147 L13 -178 Z',style.skin);
    path(c,'M-21 -150 L-9 -141 L0 -130 L-17 -136 Z','#fff0d2b0');
    path(c,'M16 -151 L0 -130 L13 -135 L29 -145 Z','#fff0d2b0');
    if(style.longHair)path(c,'M-24 -209 Q-45 -190 -36 -143 Q-22 -130 -10 -151 L18 -162 L32 -203 Z',style.hair);
    c.save();c.translate(0,-182);c.rotate(-react*.10);
    path(c,'M-24 -23 Q-7 -40 17 -26 Q30 -18 27 -1 L37 9 L28 14 Q27 34 10 36 Q-10 35 -18 16 Q-32 11 -24 -23 Z',style.skin);
    path(c,'M-24 -23 Q-9 -45 16 -32 Q36 -30 30 -7 Q17 -14 10 -24 Q-6 -6 -23 -3 L-23 12 Q-38 -7 -24 -23 Z',style.hair);
    if(style.curls)for(let i=0;i<6;i++)ellipse(c,-25+i*10,-25-Math.sin(i*.6)*10,9,10,style.hair);
    ellipse(c,-21,6,7,10,style.skin);path(c,'M-23 3 Q-17 -1 -18 9',null,'#854f393f',1.5);
    const blink=Math.sin(p*19+index*4)>.995;
    line(c,[[13,-5],[21,-6]],ink,2);ellipse(c,19,2,1.8,blink?.5:2.8,ink);
    path(c,'M14 22 Q21 27 26 20',null,'#704738',1.7);
    ellipse(c,17,14,6,3,'#d97b6040');
    if(style.glasses){c.strokeStyle='#3a514b';c.lineWidth=1.6;c.beginPath();c.ellipse(18,3,9,10,0,0,Math.PI*2);c.stroke();line(c,[[-17,0],[9,0]],'#3a514b',1.6);}
    c.restore();
    // Left hand rests toward the table; wrist and fingers remain separate shapes.
    line(c,[[-40,-124],[-66,-80],[-34,-54]],style.shade,24);
    line(c,[[-59,-76],[-30,-54]],style.skin,14);ellipse(c,-26,-51,13,7,style.skin,.4);
    if(thrower){
      line(c,[[32,-121],[pose.elbow.x,pose.elbow.y]],style.shirt,26);
      line(c,[[pose.elbow.x,pose.elbow.y],[pose.hand.x,pose.hand.y]],style.skin,15);
      ellipse(c,pose.hand.x,pose.hand.y,11,7,style.skin,pose.lower);
      line(c,[[pose.hand.x+3,pose.hand.y-3],[pose.hand.x+9,pose.hand.y-4]],'#8d513849',1);
    }else{
      const hx=62+react*17,hy=-70-react*63;
      line(c,[[33,-122],[57,-98],[hx,hy]],style.shirt,23);
      ellipse(c,hx,hy,8,13,style.skin,-react*.6);
    }
    c.restore();
    const hand=pose.hand;
    return {x:x+hand.x*Math.cos(lean)-hand.y*Math.sin(lean),y:y+breathe+hand.x*Math.sin(lean)+hand.y*Math.cos(lean)};
  }
  const friends=[
    {shirt:'#527c78',shade:'#3a6460',skin:'#9f664b',hair:'#34372b',pants:'#384e4b',curls:true},
    {shirt:'#e9d5a5',shade:'#cfba90',skin:'#e2a47b',hair:'#624534',pants:'#738078',longHair:true},
    {shirt:'#6d8891',shade:'#526d79',skin:'#bf7a51',hair:'#323b34',pants:'#465f62',glasses:true},
    {shirt:'#df714e',shade:'#bd573c',skin:'#dba178',hair:'#514133',pants:'#3d5b57'}
  ];
  function table(c,g,p){
    const x=g.group.x-75,y=g.group.y-25;
    c.save();c.translate(x,y);
    path(c,'M-199 5 L-179 176 L-164 176 L-161 2 Z','#7b644a');path(c,'M155 5 L166 161 L181 161 L194 5 Z','#7b644a');
    c.save();c.shadowBlur=28;c.shadowOffsetY=28;c.shadowColor='#23372e44';ellipse(c,0,18,246,53,'#72513b');c.restore();
    ellipse(c,0,12,246,53,material(c,'#8c6749',-246,-40,492,100));ellipse(c,0,0,246,51,'#c89c68');ellipse(c,0,-5,240,47,material(c,'#dab584',-246,-40,492,100));
    c.save();c.translate(-55,-10);c.rotate(-.1);path(c,'M-103 -24 L-31 -29 L26 -19 L93 -27 L100 26 L31 32 L-30 21 L-96 30 Z','#f2e6c5');
    line(c,[[-31,-29],[-30,21]],'#ccbfa2',1);line(c,[[26,-19],[31,32]],'#ccbfa2',1);
    path(c,'M-82 3 Q-40 -20 -20 0 T65 0',null,'#729687',2);ellipse(c,65,0,4,4,coral);c.restore();
    c.save();c.translate(135,-4);c.rotate(.12);rect(c,-20,-21,51,33,2,'#315d66');rect(c,-16,-17,43,25,1,'#e8d9af');line(c,[[-8,-8],[19,-8]],'#7e998c',2);c.restore();
    for(const [xx,yy,col] of [[-176,-8,'#e7e2c7'],[69,-23,'#bc6846']]){ellipse(c,xx,yy+16,20,6,'#b18e6560');rect(c,xx-12,yy-7,24,23,6,col);ellipse(c,xx,yy-6,12,5,'#f2e4c2');ellipse(c,xx,yy-6,8,3,'#655140');c.strokeStyle=col;c.lineWidth=5;c.beginPath();c.arc(xx+14,yy+3,8,-1.4,1.4);c.stroke();}
    paper(c,-245,-45,490,95,.3);c.restore();
  }
  function luggage(c,g){
    c.save();c.translate(g.group.x+225,g.group.y+120);c.rotate(.06);
    path(c,'M0 -80 L67 -80 L81 -68 L81 23 L67 18 L0 18 Z','#1c414a');
    rect(c,0,-80,67,98,11,'#315d66');rect(c,6,-76,55,88,8,material(c,'#47737a',0,-80,70,100));
    for(let i=0;i<4;i++)line(c,[[13+i*12,-66],[13+i*12,4]],'#315d6688',2);
    line(c,[[20,-82],[20,-110],[47,-110],[47,-82]],'#5c6453',4);
    rect(c,23,-115,24,8,3,'#344d46');ellipse(c,12,21,7,7,ink);ellipse(c,55,21,7,7,ink);
    rect(c,35,-45,23,18,1,'#e3b871');c.restore();
  }
  function dart(c,x,y,a,scale=1,opacity=1){
    c.save();c.translate(x,y);c.rotate(a);c.scale(scale,scale);c.globalAlpha=opacity;
    line(c,[[-29,2],[13,2]],'#1a383544',5);
    path(c,'M-26 -3 L13 -2 L29 0 L13 2 L-26 3 Z','#e8d8b1');
    path(c,'M-25 -3 L-45 -16 L-38 -1 L-44 15 L-24 3 Z','#dc6845');
    path(c,'M-25 -2 L-45 -16 L-35 -13 L-17 -2 Z','#f2a67a');
    line(c,[[-21,-3],[-21,3]],'#4d6558',2);line(c,[[-17,-3],[-17,3]],'#4d6558',2);
    path(c,'M13 -2 L29 0 L13 2 Z','#56766d');c.restore();
  }
  function bezier(ps,t){const u=1-t;return {x:u*u*u*ps[0].x+3*u*u*t*ps[1].x+3*u*t*t*ps[2].x+t*t*t*ps[3].x,y:u*u*u*ps[0].y+3*u*u*t*ps[1].y+3*u*t*t*ps[2].y+t*t*t*ps[3].y};}
  function direction(ps,t){const a=bezier(ps,Math.max(0,t-.001)),b=bezier(ps,Math.min(1,t+.001));return Math.atan2(b.y-a.y,b.x-a.x);}
  function layout(W,H){const mobile=W/H<.95;return mobile?{mobile,w:1000,h:1500,b:{x:120,y:350,w:760,h:410},group:{x:430,y:1090}}:{mobile,w:1600,h:1000,b:{x:855,y:220,w:620,h:370},group:{x:390,y:690}};}
  function draw(c,W,H,p){
    const g=layout(W,H),b=g.b,group=g.group;
    const target={x:b.x+10+(139.69+180)/360*(b.w-20),y:b.y+18+(90-35.68)/180*(b.h-36)};
    const throwX=group.x+155,throwY=group.y-24;
    const pose=throwingPose(.4);const a=pose.lean;
    const origin={x:throwX+pose.hand.x*Math.cos(a)-pose.hand.y*Math.sin(a),y:throwY+Math.sin(.4*28+3*1.8)*1.1+pose.hand.x*Math.sin(a)+pose.hand.y*Math.cos(a)};
    const ps=[origin,{x:origin.x+140,y:origin.y-160},{x:target.x-130,y:target.y-40},target];
    const flight=clamp((p-.4)/.25),ft=1-(1-flight)**1.35,point=bezier(ps,ft);
    // Edited shots keep the action moving left-to-right on a consistent axis.
    // Establish the group; cut to a low three-quarter medium shot for anticipation;
    // match the release into a tracking shot, then ease into the map close-up.
    const push=ease((p-.18)/.22),follow=ease((p-.4)/.25),impact=ease((p-.65)/.12);
    let cx,cy,zoom,roll=0,shot;
    if(p<.18){
      const t=ease(p/.18);
      cx=mix(g.mobile?490:620,g.mobile?480:600,t);
      cy=mix(g.mobile?850:520,g.mobile?870:525,t);
      zoom=mix(g.mobile?1.04:1.10,g.mobile?1.10:1.18,t);
      shot='01 / The gathering';
    }else if(p<.4){
      cx=mix(throwX-(g.mobile?5:80),throwX+20,push);
      cy=mix(throwY-128,throwY-145,push);
      zoom=mix(g.mobile?3.90:2.45,g.mobile?4.25:2.75,push);
      roll=mix(-.025,-.012,push);
      shot='02 / The dare';
    }else{
      const track=ease((p-.4)/.25);
      cx=point.x+(g.mobile?20:90)*(1-track);
      cy=point.y-5;
      zoom=mix(g.mobile?3.65:3.05,g.mobile?4.15:3.5,track)+impact*.10;
      roll=-.012*(1-track);
      shot=p<.65?'03 / The leap':p<.77?'04 / Somewhere new':'05 / Let’s go';
    }
    const scale=Math.min(W/g.w,H/g.h)*zoom;
    c.fillStyle='#d9d1b2';c.fillRect(0,0,W,H);
    c.save();c.translate(W/2,H/2);c.rotate(roll);c.scale(scale,scale);c.translate(-cx,-cy);
    room(c,g,p);
    ellipse(c,group.x-35,group.y+143,290,31,'#52695424');
    character(c,group.x-225,group.y-9,friends[0],p,0);
    character(c,group.x-103,group.y-65,friends[1],p,1);
    character(c,group.x+18,group.y+12,friends[2],p,2);
    const hand=character(c,throwX,throwY,friends[3],p,3,true);
    // Foreground props slide slightly faster than the room during the dolly.
    c.save();c.translate(-push*9,impact*2);table(c,g,p);luggage(c,g);c.restore();
    if(p<.4)dart(c,hand.x+10,hand.y,throwingPose(p).lower*.42,.60);
    else if(p<.65){
      // A tapering wake gives direction without covering the artwork.
      for(let i=0;i<16;i++){const u=Math.max(0,ft-.10+i*.006);const t=bezier(ps,u),q=bezier(ps,Math.min(1,u+.006));line(c,[[t.x,t.y],[q.x,q.y]],`rgba(222,115,74,${i*.018})`,2);}
      const angle=direction(ps,ft);
      // The dart passes close to the lens and recedes onto the map.
      const depthScale=.60+Math.sin(flight*Math.PI)*.32;
      dart(c,point.x+10*(1-flight)-Math.cos(angle)*29*depthScale*flight,point.y-Math.sin(angle)*29*depthScale*flight,angle,depthScale);
    }else{
      const hit=clamp((p-.65)/.1),lift=ease((p-.77)/.13);
      const ring=clamp(hit*1.2);c.strokeStyle=`rgba(201,96,60,${(1-ring)*.65})`;c.lineWidth=1.8;c.beginPath();c.arc(target.x,target.y,7+ring*26,0,Math.PI*2);c.stroke();
      ellipse(c,target.x,target.y,4.5,4.5,coral);ellipse(c,target.x-1,target.y-1,1.5,1.5,cream);
      const angle=direction(ps,1)+Math.sin(hit*21)*Math.exp(-hit*7)*.10;
      dart(c,target.x-Math.cos(angle)*17.4,target.y-Math.sin(angle)*17.4,angle,.60,1-ease((p-.75)/.05));
      const labelAlpha=ease((p-.66)/.05)*(1-ease((p-.82)/.07));
      c.save();c.globalAlpha=labelAlpha;rect(c,target.x-38,target.y+18,77,25,3,'#263e36');text(c,'TOKYO',target.x-22,target.y+35,10,cream);c.restore();
      if(p>=.77&&p<.90){
        const planeX=target.x+lift*67,planeY=target.y-lift*53;
        c.save();c.globalAlpha=ease((p-.77)/.025);window.drawStylizedAirplane(c,planeX,planeY,-.65,.45+lift*.12);c.restore();
      }
    }
    c.restore();
    // Paper texture and warm falloff are stable, not flashing random film noise.
    const shade=c.createRadialGradient(W*.48,H*.47,Math.min(W,H)*.24,W*.5,H*.5,Math.max(W,H)*.72);shade.addColorStop(0,'rgba(34,43,29,0)');shade.addColorStop(1,'rgba(34,43,29,.22)');c.fillStyle=shade;c.fillRect(0,0,W,H);
    const lift=ease((Math.min(p,.9)-.77)/.13);
    const dx=target.x+lift*67-cx,dy=target.y-lift*53-cy;
    const originOut={x:(W/2+(dx*Math.cos(roll)-dy*Math.sin(roll))*scale)/W,y:(H/2+(dx*Math.sin(roll)+dy*Math.cos(roll))*scale)/H,size:(.45+lift*.12)*scale};
    return {origin:originOut,shot,copyOpacity:1-ease((p-.10)/.065),progress:p/.95};
  }
  window.LostInIllustratedFilm={draw,version:'3.0-cartoon',duration:9200,handoff:.90};
})();
