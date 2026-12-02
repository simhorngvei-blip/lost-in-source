// Public, licensed editorial photography only. No trip or account data is sent.
const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'..');
const raw=fs.readFileSync(path.join(root,'web/public/intro/journey/assets/place-photos.js'),'utf8');
const original=JSON.parse(raw.slice(raw.indexOf('={')+1).trim().replace(/;$/,''));
const previous=JSON.parse(fs.readFileSync(path.join(root,'web/src/destination-photos.json'),'utf8'));
const photos=Object.fromEntries(Object.values(original).map(p=>[p.name.toLowerCase(),{...p,src:'/intro/journey/'+p.src}]));
Object.assign(photos,previous);
const plain=s=>String(s||'').replace(/<[^>]*>/g,'').replace(/&quot;/g,'"').replace(/&amp;/g,'&').trim();
async function run(){
 const sharp=require('sharp');
 fs.mkdirSync(path.join(root,'web/public/photos'),{recursive:true});
 for(const [name,file] of [['Tokyo','Skyscrapers_of_Shinjuku_2009_January.jpg'],['Giza','Pyramids_of_the_Giza_Necropolis.jpg']]){
  const url='https://commons.wikimedia.org/w/api.php?'+new URLSearchParams({action:'query',format:'json',formatversion:'2',prop:'imageinfo',titles:'File:'+file,iiprop:'url|extmetadata',iiurlwidth:'1600'});
  const r=await fetch(url);if(!r.ok)throw Error('Photo metadata failed');const data=await r.json();const p=data.query.pages[0].imageinfo[0],m=p.extmetadata;
  const license=plain(m.LicenseShortName?.value);if(!/^(CC BY|CC0|Public domain)/.test(license))throw Error('Unreviewed license '+license);
  const src=await fetch(p.thumburl||p.url);if(!src.ok)throw Error('Photo download '+src.status);
  await sharp(Buffer.from(await src.arrayBuffer())).resize({width:1600,withoutEnlargement:true}).webp({quality:83}).toFile(path.join(root,'web/public/photos',name.toLowerCase()+'.webp'));
  photos[name.toLowerCase()]={name,country:name==='Tokyo'?'Japan':'Egypt',src:'/photos/'+name.toLowerCase()+'.webp',author:plain(m.Artist?.value),license,licenseUrl:m.LicenseUrl?.value,source:p.descriptionurl,caption:name==='Tokyo'?'The skyline of Shinjuku, Tokyo':'The pyramids at Giza'};
  console.log(name+': '+license+' / '+photos[name.toLowerCase()].author);
 }
 fs.writeFileSync(path.join(root,'web/src/destination-photos.json'),JSON.stringify(photos,null,2)+'\n');
}
run().catch(e=>{console.error(e.message);process.exitCode=1;});
