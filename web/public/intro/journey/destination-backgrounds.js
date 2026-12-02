/* Place photography: reviewed local loop, coordinate-checked images for other places.
   MediaWiki APIs: PageImages (free), Geosearch and Commons imageinfo/extmetadata.
   No random photo endpoint, map fallback, API key, or lookup on idle flips. */
(() => {
  'use strict';
  const local=window.LOST_IN_PHOTOS||{},requests=new Map(),ready=new Map(),images=new Map(),finished=new Set();
  const cacheKey='lost-in-destination-photos-v1',maxAge=30*86400000;
  let cache={},displayVersion=0,displayed=null;
  const scene=document.querySelector('#lost-in-preview'),host=scene.querySelector('.li-photos');
  const placeholder=document.querySelector('#photo-placeholder'),credit=document.querySelector('#photo-credit');
  const normalize=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const plain=s=>new DOMParser().parseFromString(String(s||''),'text/html').body.textContent.trim();
  const imageHost=url=>{try{const u=new URL(url);return u.protocol==='https:'&&['upload.wikimedia.org','thumb.wikimedia.org'].includes(u.hostname);}catch{return false;}};
  const sourceHost=url=>{try{const u=new URL(url);return u.protocol==='https:'&&u.hostname==='commons.wikimedia.org';}catch{return false;}};
  const allowedLicense=s=>/^(CC BY(?:-SA)? (?:1\.0|2\.0|2\.5|3\.0|4\.0)|CC0(?: 1\.0)?|Public domain|KOGL Type 1)$/i.test(s);
  const isPhoto=name=>/\.(jpe?g|webp|png)$/i.test(name)&&!/(?:montage|collage|locator|location.?map|\bmap\b|flag|logo|coat.of.arms|seal.of|diagram|chart|signature|satellite|aerial.*NASA)/i.test(name);
  try{const saved=JSON.parse(localStorage.getItem(cacheKey)||'{}');for(const [id,p] of Object.entries(saved)){if(p&&Date.now()-p.cachedAt<maxAge&&imageHost(p.src)&&sourceHost(p.source)&&allowedLicense(p.license))cache[id]=p;}}catch{}
  function remember(id,photo){cache[id]={...photo,cachedAt:Date.now()};const recent=Object.entries(cache).sort((a,b)=>b[1].cachedAt-a[1].cachedAt).slice(0,80);cache=Object.fromEntries(recent);try{localStorage.setItem(cacheKey,JSON.stringify(cache));}catch{}}
  async function api(domain,params){
    const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),6500);
    try{const response=await fetch('https://'+domain+'/w/api.php?'+new URLSearchParams({action:'query',format:'json',formatversion:'2',origin:'*',...params}),{signal:abort.signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!response.ok)throw Error('Photo service '+response.status);const data=await response.json();if(data.error)throw Error(data.error.code);return params.action==='wbgetclaims'?data:data.query?.pages||[];}finally{clearTimeout(timeout);}
  }
  function distance(a,b){const rad=Math.PI/180,dlat=(a.lat-b.lat)*rad,dlon=(a.lon-b.lon)*rad;const h=Math.sin(dlat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dlon/2)**2;return 6371*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h));}
  function coordinates(page){const p=page.coordinates?.[0];return p&&{lat:p.lat,lon:p.lon};}
  function matches(page,place){
    const point=coordinates(page);if(!point)return false;
    if(Number.isFinite(place.lat)&&Number.isFinite(place.lon))return distance(point,place)<25;
    // Countries/custom places need an exact geographic article, never a guessed result.
    return normalize(page.title)===normalize(place.name);
  }
  async function fromPage(page,place){
    if(!page.pageimage||!isPhoto(page.pageimage))return null;
    const files=await api('commons.wikimedia.org',{prop:'imageinfo',titles:'File:'+page.pageimage,iiprop:'url|size|extmetadata',iiurlwidth:1600,iiextmetadatafilter:'Artist|LicenseShortName|LicenseUrl|ImageDescription'});
    const info=files[0]?.imageinfo?.[0],meta=info?.extmetadata||{},license=plain(meta.LicenseShortName?.value);
    if(!info||!allowedLicense(license)||!sourceHost(info.descriptionurl)||!imageHost(info.thumburl||info.url)||info.width<640||info.height<240||info.width/info.height<1.1)return null;
    return {src:info.thumburl||info.url,source:info.descriptionurl,author:plain(meta.Artist?.value)||'Wikimedia Commons',license,licenseUrl:meta.LicenseUrl?.value||'',name:place.name,caption:page.title,position:'50% 50%',file:page.pageimage};
  }
  async function lookup(place){
    const named=await api('en.wikipedia.org',{prop:'pageimages|coordinates|pageprops',ppprop:'wikibase_item',titles:[place.name,place.country!=='Country / territory'&&place.country!=='Your destination'?place.name+', '+place.country:null].filter(Boolean).join('|'),redirects:'1',piprop:'name',pilicense:'free',coprimary:'primary'});
    const candidates=named.filter(p=>matches(p,place)&&isPhoto(p.pageimage||''));
    for(const page of candidates.slice(0,2)){const photo=await fromPage(page,place);if(photo)return photo;}
    const exact=named.find(p=>matches(p,place)&&p.pageprops?.wikibase_item);
    if(exact){
      if(place.country==='Country / territory'){
        const travel=await api('en.wikivoyage.org',{prop:'pageimages',titles:exact.title,redirects:'1',piprop:'name',pilicense:'free'});
        const page=travel.find(p=>normalize(p.title)===normalize(exact.title)&&isPhoto(p.pageimage||''));
        if(page){const photo=await fromPage(page,place);if(photo)return photo;}
      }
      // P948 is an authored travel banner of this exact geographic entity.
      const banner=await api('www.wikidata.org',{action:'wbgetclaims',entity:exact.pageprops.wikibase_item,property:'P948'});
      const file=banner.claims?.P948?.find(c=>c.rank!=='deprecated')?.mainsnak?.datavalue?.value;
      if(file){const photo=await fromPage({...exact,pageimage:file},place);if(photo)return photo;}
    }
    // Nearby landmarks are used only when the city article has a collage/no photo.
    if(Number.isFinite(place.lat)&&Number.isFinite(place.lon)){
      const nearby=await api('en.wikipedia.org',{generator:'geosearch',ggscoord:place.lat+'|'+place.lon,ggsradius:'10000',ggslimit:'16',prop:'pageimages|coordinates',piprop:'name',pilicense:'free',coprimary:'primary'});
      const local=nearby.filter(p=>isPhoto(p.pageimage||'')&&coordinates(p)&&distance(coordinates(p),place)<10).sort((a,b)=>distance(coordinates(a),place)-distance(coordinates(b),place));
      for(const page of local.slice(0,3)){const photo=await fromPage(page,place);if(photo)return photo;}
    }
    return null;
  }
  async function decode(photo,id){
    const image=new Image();image.alt='';image.decoding='async';image.referrerPolicy='no-referrer';image.dataset.photoId=id;image.dataset.place=photo.name;image.style.objectPosition=photo.position||'50% 50%';
    const loaded=new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Photo load timed out')),8000);image.onload=()=>{clearTimeout(timer);resolve();};image.onerror=()=>{clearTimeout(timer);reject(Error('Photo unavailable'));};});image.src=photo.src;await loaded;if(image.decode)await image.decode();
    images.set(id,image);ready.set(id,photo);return photo;
  }
  function prepare(place){
    if(requests.has(place.id))return requests.get(place.id);
    const promise=(async()=>{
      try{
        const photo=local[place.id]||cache[place.id]||await lookup(place);if(!photo)return null;
        const loaded=await decode(photo,place.id);if(!local[place.id])remember(place.id,photo);return loaded;
      }catch{return null;}
    })().finally(()=>finished.add(place.id));requests.set(place.id,promise);return promise;
  }
  function setCredit(photo){
    credit.replaceChildren();if(!photo)return;
    const link=document.createElement('a');link.href=sourceHost(photo.source)?photo.source:'PHOTO_CREDITS.md';link.target='_blank';link.rel='noopener';link.textContent=photo.author?'Photo: '+photo.author:'Photo reference';credit.append(link);
    if(photo.licenseUrl){const license=document.createElement('a');try{const url=new URL(photo.licenseUrl);if(['https:','http:'].includes(url.protocol))license.href=url.href;}catch{}license.target='_blank';license.rel='noopener';license.textContent=photo.license;credit.append(' · ',license);}
    credit.title=photo.caption+' · resized / viewport crop';
  }
  function apply(place,photo){
    host.querySelectorAll('img.li-active').forEach(el=>el.classList.remove('li-active'));
    if(photo){const image=images.get(place.id);if(!image.isConnected)host.append(image);image.classList.add('li-active');placeholder.hidden=true;scene.dataset.backgroundKind='photo';scene.dataset.backgroundPlace=place.id;setCredit(photo);}
    else {placeholder.hidden=false;scene.dataset.backgroundKind='unavailable';scene.dataset.backgroundPlace='';setCredit(null);credit.textContent='Destination photo unavailable';placeholder.querySelector('span').textContent=place.name;}
  }
  function show(place){
    displayed=place;const revision=++displayVersion;
    const available=ready.get(place.id);if(available){apply(place,available);return;}
    apply(place,null);scene.dataset.backgroundKind='loading';credit.textContent='Finding your destination view…';
    prepare(place).then(photo=>{if(revision!==displayVersion||displayed.id!==place.id)return;apply(place,photo);});
  }
  // Warm all twelve local loop photographs during the opening. No API requests.
  const warm=Promise.all(LostInPlaces.featured.map(prepare));
  window.LostInBackgrounds={prepare,show,warm,isReady:id=>ready.has(id),isPending:id=>requests.has(id)&&!finished.has(id)};
})();
