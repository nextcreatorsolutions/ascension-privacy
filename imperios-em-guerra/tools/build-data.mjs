// Gera app/assets/data.json, copia mapas, bandeiras e fontes a partir dos pacotes npm.
import fs from 'fs';import path from 'path';import {createRequire} from 'module';
const require=createRequire(import.meta.url);
const wc=require('world-countries');const cities=require('all-the-cities');
const A='app/assets/';fs.mkdirSync(A+'flags',{recursive:true});fs.mkdirSync(A+'fonts',{recursive:true});
const CAP={London:'Londres',Paris:'Paris',Madrid:'Madrid',Lisbon:'Lisboa',Rome:'Roma',Berlin:'Berlim',Vienna:'Viena',Moscow:'Moscovo',Warsaw:'Varsóvia',Athens:'Atenas',Brussels:'Bruxelas',Prague:'Praga',Budapest:'Budapeste',Bucharest:'Bucareste',Belgrade:'Belgrado',Copenhagen:'Copenhaga',Stockholm:'Estocolmo',Helsinki:'Helsínquia',Dublin:'Dublin',Bern:'Berna',Amsterdam:'Amesterdão',Kyiv:'Kiev',Kiev:'Kiev',Ankara:'Ancara',Istanbul:'Istambul',Cairo:'Cairo',Beijing:'Pequim',Tokyo:'Tóquio',Seoul:'Seul',Jerusalem:'Jerusalém',Baghdad:'Bagdade',Tehran:'Teerão',Damascus:'Damasco',Beirut:'Beirute',Algiers:'Argel',Tripoli:'Trípoli',Tunis:'Tunes',Singapore:'Singapura',Bangkok:'Banguecoque',Hanoi:'Hanói',Riyadh:'Riade','New Delhi':'Nova Deli','Mexico City':'Cidade do México',Havana:'Havana','Guatemala City':'Cidade da Guatemala','Panama City':'Cidade do Panamá','Washington, D.C.':'Washington','Washington D.C.':'Washington','New York City':'Nova Iorque',Munich:'Munique',Milan:'Milão',Naples:'Nápoles',Turin:'Turim',Seville:'Sevilha',Barcelona:'Barcelona',Marseille:'Marselha',Lyon:'Lião',Hamburg:'Hamburgo',Geneva:'Genebra','Saint Petersburg':'São Petersburgo',Shanghai:'Xangai',Bombay:'Bombaim',Mumbai:'Bombaim',Delhi:'Deli','Cape Town':'Cidade do Cabo',Johannesburg:'Joanesburgo',Casablanca:'Casablanca',Luxembourg:'Luxemburgo',Ljubljana:'Liubliana',Bratislava:'Bratislava',Kabul:'Cabul',Islamabad:'Islamabade',Khartoum:'Cartum',Santiago:'Santiago',Bogotá:'Bogotá',Nicosia:'Nicósia',Tbilisi:'Tiblíssi',Yerevan:'Erevan',Tashkent:'Tasquente',Kuwait:'Kuwait',Sofia:'Sófia',Vilnius:'Vílnius',Zagreb:'Zagrebe',Alexandria:'Alexandria',Philadelphia:'Filadélfia','Los Angeles':'Los Angeles',Porto:'Porto','São Paulo':'São Paulo',Mecca:'Meca',Medina:'Medina',Venice:'Veneza',Florence:'Florença',Cologne:'Colónia',Frankfurt:'Frankfurt','Frankfurt am Main':'Frankfurt',Kinshasa:'Kinshasa',Mogadishu:'Mogadíscio',Djibouti:'Djibuti',Jakarta:'Jacarta',Manila:'Manila'};
const dn=new Intl.DisplayNames('pt-PT',{type:'region'});
const all=cities.map(c=>({n:c.name,cc:c.country,p:c.population,x:c.loc.coordinates[0],y:c.loc.coordinates[1]})).sort((a,b)=>b.p-a.p);
const countries={},norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z]/g,'');
let miss=[];
for(const c of wc){if(!c.ccn3)continue;
 const own=all.filter(k=>k.cc===c.cca2),cn=c.capital[0]||'';
 let k=own.find(k=>norm(k.n)===norm(cn))||own.find(k=>norm(k.n).startsWith(norm(cn).slice(0,6))&&cn)||null;
 if(!k&&own.length){miss.push(c.cca3+':'+cn);k=own[0]}
 countries[+c.ccn3]={a:c.cca3,i:c.cca2.toLowerCase(),n:dn.of(c.cca2)||c.translations.por?.common||c.name.common,
  cap:k?[CAP[k.n]||(own.length&&norm(k.n)!==norm(cn)&&cn?CAP[cn]||cn:k.n),+k.x.toFixed(2),+k.y.toFixed(2)]:[CAP[cn]||cn,c.latlng[1],c.latlng[0]],pop:own.reduce((s,k)=>s+k.p,0)};
 if(c.cca3==='KAZ')countries[+c.ccn3].cap=['Astana',71.45,51.17];
 const f=`node_modules/flag-icons/flags/4x3/${c.cca2.toLowerCase()}.svg`;if(fs.existsSync(f))fs.copyFileSync(f,A+`flags/${c.cca2.toLowerCase()}.svg`);
}
for(const f of ['xk','eu'])fs.copyFileSync(`node_modules/flag-icons/flags/4x3/${f}.svg`,A+`flags/${f}.svg`);
const big=[],cell={};for(const k of all){if(k.p<90000)break;const key=Math.round(k.x/1.1)+','+Math.round(k.y/1.1);if(cell[key])continue;cell[key]=1;big.push([CAP[k.n]||k.n,+k.x.toFixed(2),+k.y.toFixed(2),Math.round(k.p/1000)])}
fs.writeFileSync(A+'data.json',JSON.stringify({countries,cities:big}));
for(const [a,b] of [['earth-blue-marble.jpg','terra.jpg'],['earth-topology.png','relevo.png'],['earth-night.jpg','noite.jpg']])fs.copyFileSync('node_modules/three-globe/example/img/'+a,A+b);
for(const r of ['50m','10m'])fs.copyFileSync(`node_modules/world-atlas/countries-${r}.json`,A+`paises-${r}.json`);
const f1='node_modules/@fontsource-variable/inter/files/',f2='node_modules/@fontsource/cinzel/files/';
for(const s of ['latin','latin-ext'])fs.copyFileSync(f1+`inter-${s}-wght-normal.woff2`,A+`fonts/inter-${s}.woff2`);
for(const w of [500,700])fs.copyFileSync(f2+`cinzel-latin-${w}-normal.woff2`,A+`fonts/cinzel-${w}.woff2`);
console.log('cidades',big.length,'capitais aproximadas',miss.join(' '));
