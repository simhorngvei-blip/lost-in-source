const fs=require('node:fs'),path=require('node:path');
const source=path.resolve('../../design/lost-in'),dest=path.resolve('web/public/intro');
fs.mkdirSync(path.join(dest,'journey'),{recursive:true});fs.mkdirSync(path.join(dest,'motion-polished'),{recursive:true});
for(const file of ['index.html','calendar.css','journey.css','cartoon-characters.js','illustrated-film.js','anime-film.js','cinema.js','destinations.js','destination-backgrounds.js','journey-controller.js'])fs.copyFileSync(path.join(source,'journey',file),path.join(dest,'journey',file));
const fontDest=path.resolve('web/public/fonts'),fontSource=path.resolve('../../design/tripproof/assets/fonts');
fs.mkdirSync(fontDest,{recursive:true});
for(const file of ['Manrope-Variable.ttf','OFL-Manrope.txt'])fs.copyFileSync(path.join(fontSource,file),path.join(fontDest,file));
const journeyCss=path.join(dest,'journey/journey.css');
fs.writeFileSync(journeyCss,fs.readFileSync(journeyCss,'utf8').replace('../../tripproof/assets/fonts/Manrope-Variable.ttf','../../fonts/Manrope-Variable.ttf'));
fs.cpSync(path.join(source,'journey/assets'),path.join(dest,'journey/assets'),{recursive:true});fs.copyFileSync(path.join(source,'motion-polished/land.js'),path.join(dest,'motion-polished/land.js'));
const bridge=`<!doctype html><meta charset="utf-8"><script>let trip;addEventListener('message',e=>{if(e.source!==parent)return;if(e.data?.type==='lost-in:workspace')trip=e.data.trip;if(e.data?.type==='lost-in:focus'&&trip)parent.postMessage({type:'lost-in:deliver-destination',destination:trip.destination},location.origin)});parent.postMessage({type:'lost-in:ready'},location.origin)</script>`;
fs.writeFileSync(path.join(dest,'journey/workspace.html'),bridge);
let controller=fs.readFileSync(path.join(dest,'journey/journey-controller.js'),'utf8');controller=controller.replace("key='lost-in-workspaces-v1'","key='lost-in-web-picker-history'");
controller+=`\naddEventListener('message',e=>{if(e.origin===location.origin&&e.data?.type==='lost-in:deliver-destination')parent.postMessage({type:'lost-in:destination',destination:e.data.destination},location.origin)});\ndocument.addEventListener('click',e=>{if(e.target.closest('#already-lost')){e.preventDefault();e.stopImmediatePropagation();parent.postMessage({type:'lost-in:open-trips'},location.origin);}},true);\n`;
fs.writeFileSync(path.join(dest,'journey/journey-controller.js'),controller);
const credits=path.join(source,'journey/PHOTO_CREDITS.md');if(fs.existsSync(credits))fs.copyFileSync(credits,path.resolve('web/public/PHOTO_CREDITS.md'));
console.log('Copied current opening and local destination assets; original design files preserved.');

const html=path.join(dest,'journey/index.html');fs.writeFileSync(html,fs.readFileSync(html,'utf8').replace('Cloud sync is not connected.','Sign in to see your shared trips.'));
