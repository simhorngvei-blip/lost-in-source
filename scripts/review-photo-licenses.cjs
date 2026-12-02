// Replace the three legacy, unattributed preview JPEGs with reviewed Commons
// photographs. Only public destination names go to Commons; no traveller data.
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const root=path.resolve(__dirname,'..'),dir=path.join(root,'web/public/intro/journey/assets');
const sources=[
 ['Tokyo','Skyscrapers_of_Shinjuku_2009_January.jpg'],
 ['Paris','Eiffel Tower, Paris.jpg'],
 ['Bali','Bali rice terraces.jpg']
];
async function main(){
 const evidence=[];
 for(let i=0;i<sources.length;i++){
  const [city,file]=sources[i];
  const query=new URLSearchParams({action:'query',format:'json',formatversion:'2',prop:'imageinfo',titles:'File:'+file,iiprop:'url|extmetadata',iiurlwidth:'1600'});
  const response=await fetch('https://commons.wikimedia.org/w/api.php?'+query,{signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Error('Commons metadata unavailable: '+response.status);
  const info=(await response.json()).query.pages[0].imageinfo[0],meta=info.extmetadata;
  const plain=s=>String(s||'').replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').trim();
  const license=plain(meta.LicenseShortName?.value);
  if(!/^CC BY(?:-SA)? (?:2\.0|3\.0|4\.0)$/.test(license))throw Error('Unreviewed licence: '+license);
  const image=await fetch(info.thumburl||info.url,{signal:AbortSignal.timeout(30000)});
  if(!image.ok)throw Error('Image download unavailable: '+image.status);
  await sharp(Buffer.from(await image.arrayBuffer())).resize({width:1600,withoutEnlargement:true}).jpeg({quality:85}).toFile(path.join(dir,`destination-${i}.jpg`));
  evidence.push({city,file,asset:`destination-${i}.jpg`,author:plain(meta.Artist?.value),license,licenseUrl:meta.LicenseUrl?.value,source:info.descriptionurl,adaptation:'Resized, JPEG compression and CSS crop'});
  console.log(city+': '+license);
 }
 fs.writeFileSync(path.join(dir,'legacy-photo-credits.json'),JSON.stringify(evidence,null,2)+'\n');
 const credits=path.join(root,'web/public/PHOTO_CREDITS.md');let text=fs.readFileSync(credits,'utf8');
 text=text.replace('The Tokyo, Paris and Bali JPEGs are unchanged assets from the existing user-approved destination-flip reference. Their original provenance is not recorded in that reference; confirm their redistribution rights before production publication.','The three legacy Tokyo, Paris and Bali photographs were replaced with licensed Commons copies on 1 December 2026. Original design references outside this application remain unchanged.');
 text+='\n## Replaced opening photographs\n\n'+evidence.map(e=>`- ${e.city}: ${e.author}, [${e.license}](${e.licenseUrl}), [source](${e.source}). ${e.adaptation}.`).join('\n')+'\n';fs.writeFileSync(credits,text);
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
