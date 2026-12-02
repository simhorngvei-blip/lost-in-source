import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../public/intro/journey/anime-film.js',import.meta.url),'utf8');
const sandbox={window:{} as any};vm.runInNewContext(source,sandbox);
test('map camera covers every viewport corner even at portrait and rolled angles',()=>{
 for(const bounds of [{left:0,top:0,right:1672,bottom:941},{left:224,top:142,right:1458,bottom:792}]){
 const world={w:1672,h:941,bounds};
 for(const [W,H] of [[1920,1080],[1440,900],[2560,1080],[390,844],[768,1024]]){
  for(let t=0;t<=1;t+=.05){
   const cam=sandbox.window.LostInAnimeFilm.fitMapCamera(W,H,world,{x:630+689*t,y:370+100*t,z:1.7-.15*t,roll:Math.sin(t*Math.PI)*.018});
   const scale=W/world.w*cam.z;
   for(const [x,y] of [[0,0],[W,0],[0,H],[W,H]]){
    const dx=(x-W/2)/scale,dy=(y-H/2)/scale;
    const px=cam.x+dx*Math.cos(cam.roll)+dy*Math.sin(cam.roll),py=cam.y-dx*Math.sin(cam.roll)+dy*Math.cos(cam.roll);
    assert.ok(px>=bounds.left-.0001&&px<=bounds.right+.0001&&py>=bounds.top-.0001&&py<=bounds.bottom+.0001,`${W}x${H}: ${px}, ${py}`);
   }
  }
 }
 }
});
test('the exterior frame is no longer loaded and sprite-sheet close-ups are removed',()=>{
 assert.ok(!source.includes("entry0:'entry-outside.webp'"));
 assert.ok(!source.includes('sprite(c,images.ari,'));
 assert.ok(source.includes("throw:'ari-throw-hd.png'"));
});
