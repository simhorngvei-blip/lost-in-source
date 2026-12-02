import type {Place} from './domain';

/** Art direction, not bloom forecasts or live weather. Seasons use the destination. */
export function destinationPalette(place:Place,season:string) {
 const text=`${place.name} ${place.country}`.toLowerCase();
 const japan=/japan|tokyo|kyoto|osaka|sapporo|okinawa/.test(text);
 if(japan && season==='spring') return {culture:'japan',name:'Sakura & matcha',ground:'#f5eeed',paper:'#fffaf7',ink:'#383b34',muted:'#68635e',accent:'#92506b',soft:'#f1dfe5',scene:'#354b40',sky:'#e9d6dd',horizon:'#faf0e4',petal:'#c97895',effect:'petals'};
 if(japan && season==='autumn') return {culture:'japan',name:'Maple & cedar',ground:'#f3ebe0',paper:'#fffaf3',ink:'#403830',muted:'#716252',accent:'#95503a',soft:'#eddfca',scene:'#514534',sky:'#d8c7b6',horizon:'#f5dec0',petal:'#bd7041',effect:'leaves'};
 if(japan && season==='winter') return {culture:'japan',name:'Indigo & lantern light',ground:'#edf0f3',paper:'#fbfcff',ink:'#303e50',muted:'#616d7c',accent:'#48617f',soft:'#e1e8ef',scene:'#283c55',sky:'#bfcfdd',horizon:'#edf0ef',petal:'#e8f0f8',effect:/sapporo|hokkaido|nagano/.test(text)?'snow':'lights'};
 if(japan) return {culture:'japan',name:'Indigo & summer green',ground:'#edf1eb',paper:'#fcfdf6',ink:'#2e423e',muted:'#596d65',accent:'#38685c',soft:'#dce9df',scene:'#293f51',sky:'#b8d4d5',horizon:'#f0ebd1',petal:'#a7c5ac',effect:'breeze'};
 if(/egypt|giza|cairo|luxor/.test(text)) return {culture:'egypt',name:season==='summer'?'Sunbaked ochre & Nile blue':'Sandstone & Nile blue',ground:'#f4eadb',paper:'#fffbf3',ink:'#42392e',muted:'#746451',accent:'#336e78',soft:'#e9dcc5',scene:'#635342',sky:season==='summer'?'#d8b98f':'#b9d3d6',horizon:'#f3d6a7',petal:'#bd945d',effect:'sand'};
 if(/bali/.test(text)) return {culture:'bali',name:'Frangipani & ocean jade',ground:'#eaf0e8',paper:'#fcfdf5',ink:'#2d4039',muted:'#5b7064',accent:'#397262',soft:'#dce8d8',scene:'#315952',sky:'#a8d5d1',horizon:'#f4e9c6',petal:'#dcb66b',effect:'breeze'};
 if(/marrake|morocco/.test(text)) return {culture:'morocco',name:'Rose clay & garden green',ground:'#f3e7df',paper:'#fff9f2',ink:'#493c36',muted:'#766356',accent:'#91604b',soft:'#eddbcd',scene:'#5e5141',sky:'#cfb8ac',horizon:'#f4dfbd',petal:'#c18c6a',effect:'breeze'};
 if(/swiss|switzerland|zermatt|alps|norway|iceland|queenstown|nepal/.test(text)) return {culture:'alpine',name:season==='winter'?'Snowlight & pine':'Alpine meadows',ground:'#eaf0ee',paper:'#fbfdfb',ink:'#30433f',muted:'#5b716b',accent:'#3e7167',soft:'#dce8e1',scene:'#3c5555',sky:'#bfd3df',horizon:'#eff3e5',petal:'#eef5f7',effect:season==='winter'?'snow':'breeze'};
 if(/cape town/.test(text)) return {culture:'cape',name:'Fynbos & Atlantic blue',ground:'#edf0e7',paper:'#fffdf4',ink:'#35413b',muted:'#627166',accent:'#4d7067',soft:'#e0e7d6',scene:'#34515b',sky:'#bad3db',horizon:'#eddec3',petal:'#be8491',effect:'breeze'};
 if(/johannesburg|pretoria/.test(text)) return {culture:'highveld',name:season==='spring'?'Jacaranda & Highveld gold':'Highveld light & gold',ground:'#f4f1ed',paper:'#fffefa',ink:'#292e37',muted:'#646875',accent:season==='spring'?'#765595':'#80633a',soft:season==='spring'?'#eee5f5':'#f0e7d7',scene:'#28313e',sky:'#cbd9e3',horizon:'#efdbb8',petal:'#a68abc',effect:season==='spring'?'petals':'breeze'};
 return {culture:'local',sky:season==='autumn'?'#d1c4b1':season==='winter'?'#c4d3df':'#bfd9dc',horizon:season==='autumn'?'#f0ddbc':'#f4edda',petal:season==='autumn'?'#b77b43':'#d0e0d1'};
}
