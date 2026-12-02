/* Local worldwide catalogue search. No geocoding request. */
(() => {
  const countries=window.LOST_IN_COUNTRIES||{};
  const normalize=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const cities=(window.LOST_IN_CITIES||[]).map(r=>({id:r[0],name:r[1],country:countries[r[2]]||r[2],code:r[2],lat:r[3],lon:r[4],timezone:r[5],aliases:','+normalize(r[8])+',',key:normalize(r[1]+' '+r[7]+' '+r[8]+' '+(countries[r[2]]||''))}));
  const regions=Object.entries(countries).map(([code,name])=>({id:'country-'+code,name,country:'Country / territory',code,lat:null,lon:null,key:normalize(name)}));
  const bali={id:'island-bali',name:'Bali',country:'Indonesia',lat:-8.4095,lon:115.1889,timezone:'Asia/Makassar',key:'bali indonesia'};
  const featured=[['Tokyo','JP'],['Paris','FR'],['Bali'],['Kyoto','JP'],['Kuala Lumpur','MY'],['Rome','IT'],['Seoul','KR'],['Cape Town','ZA'],['New York City','US'],['Sydney','AU'],['Istanbul','TR'],['Marrakesh','MA']].map(([name,code])=>name==='Bali'?bali:cities.find(c=>c.name===name&&c.code===code)).filter(Boolean);
  const all=[bali,...regions,...cities];
  const publicPlace=p=>{const {key,aliases,...place}=p;return place;};
  function search(query){
    const q=normalize(query);if(!q)return featured.slice(0,6).map(publicPlace);
    const words=q.split(/\s+/),found=[];
    for(const p of all){if(words.every(w=>p.key.includes(w))){const n=normalize(p.name);found.push({p,score:n===q?0:p.aliases?.includes(','+q+',')?.25:n.startsWith(q)?1:2});}}
    return found.sort((a,b)=>a.score-b.score).slice(0,8).map(x=>publicPlace(x.p));
  }
  window.LostInPlaces={search,featured:featured.map(publicPlace),count:cities.length,countryCount:regions.length};
})();
