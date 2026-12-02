/* Original vector character art for Lost In. No external character assets. */
(() => {
 'use strict';
 const ink='#26343e', skinShadow=['#92543f','#d08a6c','#af7054','#ca8363'];
 const shape=(c,d,fill,stroke=ink,width=1.7)=>{const p=new Path2D(d);if(fill){c.fillStyle=fill;c.fill(p);}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.lineJoin='round';c.stroke(p);}};
 const oval=(c,x,y,rx,ry,col,rot=0)=>{c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,rot,0,Math.PI*2);c.fill();};
 const stroke=(c,pts,col,width)=>{c.strokeStyle=col;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();};
 const limb=(c,pts,col,width)=>{stroke(c,pts,ink,width+3);stroke(c,pts,col,width);};
 function eye(c,x,y,s,iris,blink){
  c.save();c.translate(x,y);c.scale(s,s);
  if(blink){shape(c,'M-8 1 Q0 6 9 0',null,ink,2.2);c.restore();return;}
  shape(c,'M-9 0 Q-2 -8 7 -3 L10 0 Q4 10 -4 7 Z','#fff7e6',ink,1.2);
  oval(c,3,2,4.5,6,iris);oval(c,4,2,2.1,4.2,ink);oval(c,3,-1,1.6,2,'#fff');oval(c,5,5,.9,1,'#f3d09b');
  shape(c,'M-10 -1 Q-1 -9 8 -3 L11 -4',null,ink,2.4);
  c.restore();
 }
 function head(c,style,p,index,react){
  const hair=style.hair,shadow=skinShadow[index],blink=Math.sin(p*36+index*5)>.997;
  c.save();c.translate(0,-188);c.rotate(index===1?-.08-react*.06:-react*.055);c.scale(1.14,1.14);
  // Back hair silhouettes: cropped curls, tied hair, bob and a swept fringe.
  if(index===1){shape(c,'M-19 -31 Q-52 -40 -47 -3 Q-45 24 -63 38 Q-26 49 -21 12 Z',hair);shape(c,'M-40 -12 Q-42 16 -53 29',null,'#b37d55',2);}
  if(index===2)shape(c,'M-29 -27 Q0 -49 27 -24 L32 28 Q4 43 -32 24 Z',hair);
  shape(c,'M-22 -25 Q-8 -39 11 -31 Q30 -24 28 -7 L34 5 L28 10 L27 22 Q19 33 8 38 Q-6 34 -17 22 L-24 6 Z',style.skin);
  shape(c,'M-22 -24 Q-12 -33 -6 -29 L-10 13 Q-5 27 8 38 Q-9 33 -18 22 L-24 5 Z',shadow,null);
  shape(c,'M-23 -4 Q-34 -10 -31 4 Q-29 15 -20 13 L-17 5',style.skin);
  shape(c,'M-27 0 Q-21 -5 -23 7',null,shadow,1.6);
  // Asymmetric eyes and a small nose establish a three-quarter face.
  eye(c,-4,-1,.86,index===0?'#b99750':'#607f79',blink);
  eye(c,21,-2,.61,index===3?'#a27046':'#607f79',blink);
  shape(c,'M-13 -13 Q-6 -17 3 -12',null,hair,2.5);
  shape(c,'M16 -13 L24 -12',null,hair,2.2);
  shape(c,'M16 4 L18 12 L13 13',null,shadow,1.2);
  oval(c,-1,14,6,2.5,'#e7806b45');oval(c,25,11,3,2,'#e7806b35');
  if(index===0||react>.4){shape(c,'M5 22 Q13 26 22 20 Q20 32 10 29 Z','#6a4142',ink,1);shape(c,'M8 23 L20 22 L18 25 L10 26 Z','#fff3d7',null);}
  else {shape(c,'M8 24 Q15 27 22 21',null,'#724747',1.4);shape(c,'M12 30 L16 29',null,shadow,1);}
  // Designed hair locks, instead of a single cap shape.
  if(index===3){
   shape(c,'M-24 9 L-32 -8 L-29 -20 L-37 -24 L-22 -30 L-27 -39 L-9 -38 L-7 -47 L7 -40 L18 -44 L24 -34 Q39 -28 31 -12 L24 -4 L22 -24 L10 -12 L9 -28 L-3 -10 L-6 -24 L-20 -8 L-18 7 Z',hair);
   shape(c,'M-23 -29 Q-2 -40 19 -33 L9 -30 L1 -21 L2 -32 L-12 -19 Z','#7b5a48',null);
   shape(c,'M-27 -19 L-20 -25 M14 -35 L24 -30',null,'#b38a63',1.3);
  }else if(index===0){
   shape(c,'M-28 4 Q-39 -16 -28 -31 Q-19 -44 -1 -41 Q25 -43 31 -25 L27 -11 L16 -22 L6 -17 L-6 -24 L-18 -13 L-20 6 Z',hair);
   for(let k=0;k<7;k++){const x=-25+k*8,y=-29-Math.sin(k*.5)*8;shape(c,`M${x-6} ${y+5} Q${x-10} ${y-7} ${x} ${y-7} Q${x+10} ${y-6} ${x+7} ${y+3}`,hair,ink,1.5);}
   shape(c,'M-25 -26 Q-14 -34 -7 -31 M1 -32 Q12 -34 19 -26',null,'#787564',1.7);
  }else if(index===1){
   shape(c,'M-26 4 Q-40 -23 -20 -36 Q7 -48 29 -28 L28 -10 Q16 -11 4 -28 Q-4 -10 -20 -4 L-19 12 Z',hair);
   shape(c,'M-27 -17 Q-18 -32 -5 -33 M8 -32 Q19 -23 24 -19',null,'#b18558',2);
   shape(c,'M-28 -28 Q-9 -42 14 -34',null,'#edbb66',4);
   oval(c,-24,14,3,4,'#e4b55f');
  }else{
   shape(c,'M-28 20 Q-40 -10 -26 -30 Q-4 -48 20 -32 Q36 -26 29 -8 L22 -14 L16 -29 L12 -10 L4 -25 L-4 -10 L-12 -22 L-21 -4 L-20 24 Z',hair);
   shape(c,'M-27 -18 Q-20 -32 -9 -34 M17 -31 L24 -21',null,'#70858e',2);
  }
  if(style.glasses){shape(c,'M-14 -5 Q-3 -10 7 -4 L6 7 Q-2 13 -12 7 Z',null,'#b98f48',1.7);shape(c,'M15 -5 Q22 -9 28 -5 L28 5 Q21 10 16 5 Z',null,'#b98f48',1.7);stroke(c,[[7,-2],[15,-2]],'#b98f48',1.7);stroke(c,[[-14,-2],[-24,-5]],'#b98f48',1.5);}
  c.restore();
 }
 function character(c,x,y,style,p,index,thrower,pose,react){
  const breathe=Math.sin(p*28+index*1.8)*1.1;
  const lean=thrower?pose.lean:Math.sin(p*7+index)*.025-react*.025;
  oval(c,x,y+117,64,10,'#26343e20');c.save();c.translate(x,y+breathe);c.rotate(lean);
  shape(c,'M-35 -45 L-43 25 L-48 99 L-21 104 L-6 23 L2 -29 Z',style.pants);
  shape(c,'M-5 -37 L32 -43 L33 22 L24 104 L-2 104 L1 26 L-12 -1 Z',style.pants);
  shape(c,'M-31 -22 L-29 27 L-36 84 M13 -18 L20 24 L11 88',null,'#c5d3c352',2);
  shape(c,'M-48 97 L-23 98 L-17 108 L-7 111 L-8 119 L-59 118 L-61 111 Z','#f5e6c9');
  shape(c,'M-2 99 L24 100 L29 109 L42 113 L40 120 L-5 120 Z','#f5e6c9');
  stroke(c,[[-56,114],[-13,115]],style.shade,3);stroke(c,[[0,116],[35,116]],style.shade,3);
  for(let i=0;i<3;i++){stroke(c,[[-38+i*5,104],[-33+i*5,109]],ink,1);stroke(c,[[6+i*5,105],[10+i*5,111]],ink,1);}
  shape(c,'M-20 -150 Q-46 -150 -57 -129 L-58 -105 L-45 -87 L-40 -30 Q-1 -19 41 -32 L45 -117 Q39 -145 17 -152 Z',style.shirt);
  shape(c,'M-49 -124 L-37 -106 L-32 -42 L-7 -27 L-40 -30 L-45 -87 L-58 -106 Z',style.shade,null);
  shape(c,'M-12 -175 L-12 -145 Q0 -134 16 -148 L13 -176 Z',style.skin);
  shape(c,'M-12 -166 L13 -164 L13 -153 L-12 -147 Z',skinShadow[index],null);
  // Individual costumes, with seams that stay attached to the torso.
  if(index===3){
   shape(c,'M-17 -150 L-7 -140 L1 -128 L15 -142 L22 -150 L33 -140 L17 -120 L1 -125 L-20 -132 L-30 -143 Z',style.shade);
   shape(c,'M-13 -142 L1 -128 L14 -141',null,'#f9ca96',2);
   stroke(c,[[-7,-128],[-9,-100]],'#ffdfb1',2);stroke(c,[[10,-128],[13,-103]],'#ffdfb1',2);
   shape(c,'M-14 -65 L23 -65 L29 -42 L-20 -42 Z',style.shade,ink,1);
   shape(c,'M-35 -35 Q2 -26 39 -37',null,'#f7a176',3);
   shape(c,'M17 -112 L29 -112 L29 -98 L17 -98 Z','#f6d497',ink,1);
   shape(c,'M20 -101 L23 -108 L27 -101',null,style.shade,1);
  }else if(index===1){
   shape(c,'M-13 -144 L2 -116 L17 -145 L19 -31 L-6 -27 Z','#f8ead0');
   shape(c,'M-16 -145 L-5 -129 L-10 -116 L-4 -101 L-9 -30 M18 -146 L8 -128 L20 -112',null,style.shade,2);
   for(let k=0;k<3;k++)oval(c,-13,-93+k*24,2,2,'#8c704b');
   shape(c,'M-36 -65 L-20 -65 L-21 -49 L-35 -48',null,style.shade,1.5);
  }else if(index===0){
   shape(c,'M-17 -148 Q-1 -127 18 -149',null,'#c8d3a1',5);
   shape(c,'M-32 -108 L-15 -108 L-16 -90 L-31 -91 Z',style.shade,ink,1);
   shape(c,'M-37 -39 Q0 -31 38 -39',null,'#9abd9b',3);
  }else{
   shape(c,'M-14 -145 L0 -131 L15 -147 L15 -131 L2 -120 L-17 -133 Z','#ecdeb8');
   stroke(c,[[2,-120],[5,-30]],style.shade,2);
   shape(c,'M-27 -94 L-13 -94 L-13 -75 L-28 -76 Z',null,style.shade,1.4);
  }
  shape(c,'M-36 -79 L-27 -72 M23 -80 L33 -87 M-26 -49 L-18 -43',null,'#26343e50',1.4);
  head(c,style,p,index,react);
  limb(c,[[-43,-122],[-65,-79]],style.shirt,24);
  limb(c,[[-62,-76],[-31,-54]],style.skin,12);
  oval(c,-27,-51,12,7,style.skin,.3);stroke(c,[[-31,-52],[-19,-47]],skinShadow[index],1.2);
  if(thrower){
   limb(c,[[33,-121],[pose.elbow.x,pose.elbow.y]],style.shirt,25);
   limb(c,[[pose.elbow.x,pose.elbow.y],[pose.hand.x,pose.hand.y]],style.skin,13);
   c.save();c.translate(pose.hand.x,pose.hand.y);c.rotate(pose.lower);
   shape(c,'M-5 -6 Q4 -9 9 -5 L14 -5 Q17 -3 12 -1 L7 0 L14 2 Q17 5 12 5 L4 8 L-6 5 Z',style.skin,ink,1.2);
   stroke(c,[[3,1],[9,3]],skinShadow[index],1);c.restore();
   oval(c,pose.elbow.x,pose.elbow.y,9,7,style.shade);
  }else{
   const hx=62+react*17,hy=-70-react*63;
   limb(c,[[33,-122],[56,-98]],style.shirt,22);limb(c,[[56,-98],[hx,hy]],style.skin,12);
   shape(c,`M${hx-5} ${hy+6} Q${hx-12} ${hy-7} ${hx-5} ${hy-13} L${hx} ${hy-22} Q${hx+4} ${hy-24} ${hx+3} ${hy-13} Q${hx+13} ${hy-15} ${hx+10} ${hy-5} L${hx+5} ${hy+8} Z`,style.skin,ink,1.3);
  }
  c.restore();
  return {x:x+pose.hand.x*Math.cos(lean)-pose.hand.y*Math.sin(lean),y:y+breathe+pose.hand.x*Math.sin(lean)+pose.hand.y*Math.cos(lean)};
 }
 window.LostInCartoonCharacters={draw:character};
})();
