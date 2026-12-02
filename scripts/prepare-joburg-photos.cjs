// Reproducible, licensed destination assets. Only public place names are sent.
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const root=path.resolve(__dirname,'..'),catalogPath=path.join(root,'web/src/destination-photos.json');
const plain=s=>String(s||'').replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').trim();
async function main(){
 const catalog=JSON.parse(fs.readFileSync(catalogPath,'utf8')),photos=[];
 for(const [phase,file] of [['day','Johannesburg CBD.jpg'],['night','Cityscape, Johannesburg, Gauteng, South Africa.jpg']]){
  const query=new URLSearchParams({action:'query',format:'json',formatversion:'2',prop:'imageinfo',titles:'File:'+file,iiprop:'url|extmetadata',iiurlwidth:'1920'});
  const response=await fetch('https://commons.wikimedia.org/w/api.php?'+query,{signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Error('Metadata '+response.status);
  const info=(await response.json()).query.pages[0].imageinfo[0],meta=info.extmetadata,license=plain(meta.LicenseShortName?.value);
  if(!/^CC BY(?:-SA)? (?:2\.0|3\.0|4\.0)$/.test(license))throw Error('Unreviewed license '+license);
  const image=await fetch(info.thumburl||info.url,{signal:AbortSignal.timeout(30000)});if(!image.ok)throw Error('Photo '+image.status);
  const src='/photos/johannesburg-'+phase+'.webp';
  await sharp(Buffer.from(await image.arrayBuffer())).resize({width:1920,withoutEnlargement:true}).webp({quality:86}).toFile(path.join(root,'web/public',src));
  photos.push({name:'Johannesburg',country:'South Africa',src,caption:'Johannesburg skyline by '+(phase==='day'?'day':'night'),author:plain(meta.Artist.value),license,licenseUrl:meta.LicenseUrl.value,source:info.descriptionurl});
 }
 catalog.johannesburg={...photos[0],night:photos[1]};
 // Refresh attribution for the already replaced legacy files.
 const legacy=JSON.parse(fs.readFileSync(path.join(root,'web/public/intro/journey/assets/legacy-photo-credits.json'),'utf8'));
 for(const p of legacy){const key=p.city.toLowerCase();if(catalog[key]?.license==='Existing design reference')catalog[key]={...catalog[key],author:p.author,license:p.license,licenseUrl:p.licenseUrl,source:p.source};}
 fs.writeFileSync(catalogPath,JSON.stringify(catalog,null,2)+'\n');
 const credit='\n## Johannesburg day and night\n\n'+photos.map(p=>`- ${p.caption}: ${p.author}, [${p.license}](${p.licenseUrl}), [source](${p.source}). Resized, WebP compression and viewport crop; derivative retains the original licence.`).join('\n')+'\n';
 const creditPath=path.join(root,'web/public/PHOTO_CREDITS.md');const before=fs.readFileSync(creditPath,'utf8').split('\n## Johannesburg day and night')[0];fs.writeFileSync(creditPath,before+credit);console.log(photos.map(p=>({src:p.src,author:p.author,license:p.license})));
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
