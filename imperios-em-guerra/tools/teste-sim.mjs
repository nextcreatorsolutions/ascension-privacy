import fs from 'fs';import * as M from '../src/mapa.js';import {Sim} from '../src/sim.js';import {CENARIOS,MAPAS} from '../src/epocas.js';
const dados=JSON.parse(fs.readFileSync('app/assets/data.json'));const [,,mi,ci,tk='3000',opt='{}']=process.argv;const def=MAPAS.find(m=>m.id==mi),cen=CENARIOS.find(c=>c.id==ci);
let t=Date.now();let m;if(def.aleatorio)m=M.mapaAleatorio({...def,semente:4});else m=M.mapaGeo(def,JSON.parse(fs.readFileSync(`app/assets/paises-${def.res}.json`)),dados);
M.completar(m,{w:2,h:2,d:new Uint8Array(4)});const ini=def.aleatorio?M.dividirNacoes(m,60,4):M.aplicarCenario(m,cen,dados);
const s=new Sim(m,{semente:5,ep:cen?.ep,ano:cen?.ano,...JSON.parse(opt)});s.iniciar(ini,cen);console.log(mi,ci,m.W,m.H,'terra',m.celulas.length,'nações',s.vivasN(),'ms',Date.now()-t);
const cont={};t=Date.now();for(let i=1;i<=+tk;i++){s.passo();for(const e of s.ev){const k=e.t=='log'?'L:'+e.tipo:e.t;cont[k]=(cont[k]||0)+1}s.ev.length=0;if(i%(tk/6|0)==0){const v=[...s.vivas()].sort((a,b)=>b.cel-a.cel);console.log(s.data,'vivas',v.length,'guerras',v.reduce((a,n)=>a+n.guerras,0)/2,'exs',s.exs.length,'|',v.slice(0,5).map(n=>`${n.nome} ${(n.cel/s.nLand*100).toFixed(1)}% e${n.estab|0} t${n.tropas|0}/${n.max|0}`).join('; '),(Date.now()-t)/i|0,'ms/t')}}
console.log(JSON.stringify(cont));const j=JSON.stringify(s.guardar());console.log('save MB',(j.length/1e6).toFixed(2));const q=new Sim(m);q.carregar(JSON.parse(j));q.passo();
for(const n of s.n)if(n&&!Number.isFinite(n.tropas+n.estab+n.cx))throw Error('NaN '+n.nome);
