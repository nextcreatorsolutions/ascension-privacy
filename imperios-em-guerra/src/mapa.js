import {feature} from 'topojson-client';
import {clamp,ruido,RNG,ss,lerp} from './util.js';
const R=Math.PI/180;
export const mil=lat=>1.25*Math.log(Math.tan(Math.PI/4+.4*lat*R));
export const AGUA=65535;
// Devolve {W,H,terra:Uint8,pais:Uint16(índice),paises:[código],alt,dev,proj,sdf...}. Sem dependências do DOM.
export function baseGrelha(b,area=640000,maxW=1240){
 const [l0,a0,l1,a1]=b,w=(l1-l0)*R,h=mil(a1)-mil(a0);let W=Math.min(maxW,Math.round(Math.sqrt(area*w/h))),H=Math.round(W*h/w);
 const k=W/w,yt=mil(a1);
 return{W,H,k,proj:(lon,lat)=>[(lon-l0)*R*k,(yt-mil(lat))*k],inv:(x,y)=>[l0+x/k/R,(Math.atan(Math.exp((yt-y/k)/1.25))-Math.PI/4)/.4/R]}}
function aneis(geo,cb){const g=geo.geometry;if(!g)return;const ps=g.type=='Polygon'?[g.coordinates]:g.type=='MultiPolygon'?g.coordinates:[];for(const p of ps)cb(p)}
export function projetar(poly,g,off){return poly.map(r=>{const o=new Float64Array(r.length*2);let vo=0;for(let i=0;i<r.length;i++){if(i){const d=r[i][0]-r[i-1][0];if(d>180)vo-=360;else if(d<-180)vo+=360}const q=g.proj(r[i][0]+off+vo,clamp(r[i][1],-85,85));o[i*2]=q[0];o[i*2+1]=q[1]}return o})}
export function preencher(rs,W,H,fn){let y0=1e9,y1=-1e9,x0=1e9,x1=-1e9;for(const r of rs)for(let i=0;i<r.length;i+=2){if(r[i+1]<y0)y0=r[i+1];if(r[i+1]>y1)y1=r[i+1];if(r[i]<x0)x0=r[i];if(r[i]>x1)x1=r[i]}
 if(x1<0||x0>W||y1<0||y0>H)return;const a=Math.max(0,Math.ceil(y0-.5)),b=Math.min(H-1,Math.floor(y1-.5));if(b<a)return;const L=Array.from({length:b-a+1},()=>[]);
 for(const r of rs)for(let i=0,n=r.length;i<n;i+=2){const j=(i+2)%n;let xa=r[i],ya=r[i+1],xb=r[j],yb=r[j+1];if(ya===yb)continue;if(ya>yb){let t=xa;xa=xb;xb=t;t=ya;ya=yb;yb=t}
  const s=Math.max(a,Math.ceil(ya-.5)),e=Math.min(b,Math.ceil(yb-.5)-1);for(let y=s;y<=e;y++)L[y-a].push(xa+(y+.5-ya)*(xb-xa)/(yb-ya))}
 for(let y=a;y<=b;y++){const l=L[y-a].sort((p,q)=>p-q);for(let i=0;i+1<l.length;i+=2){const s=Math.max(0,Math.ceil(l[i]-.5)),e=Math.min(W-1,Math.ceil(l[i+1]-.5)-1);for(let x=s;x<=e;x++)fn(y*W+x)}}}
export function mapaGeo(def,topo,dados){
 const g=baseGrelha(def.b),{W,H}=g,pais=new Uint16Array(W*H),codigos=[null],fs=feature(topo,topo.objects.countries).features,polys=[];
 for(const f of fs){let c=dados.countries[+f.id]?.a;const nm=f.properties.name;if(!c)c={Somaliland:'SOMALILAND',Kosovo:'XKX','N. Cyprus':'CYN','Siachen Glacier':'KAS'}[nm]||'IOT';if(c=='ATA')continue;codigos.push(c);const id=codigos.length-1;
  aneis(f,p=>{for(const off of [-360,0,360]){const q=projetar(p,g,off);let a=1e9,b=-1e9;for(let k=0;k<q[0].length;k+=2){if(q[0][k]<a)a=q[0][k];if(q[0][k]>b)b=q[0][k]}if(b<0||a>W)continue;polys.push(q);preencher(q,W,H,i=>{pais[i]=id})}})}
 const m={...g,def,pais,codigos,polys,geo:true};
 m.cidades=dados.cities.map(c=>{let lon=c[1];if(lon<def.b[0])lon+=360;const [x,y]=g.proj(lon,c[2]);return{n:c[0],x,y,p:c[3]}}).filter(c=>c.x>1&&c.y>1&&c.x<W-2&&c.y<H-2);
 return m}
export function mapaAleatorio(def){
 const W=1180,H=560,g={W,H,k:1,proj:(x,y)=>[x,y],inv:(x,y)=>[x,y]},seed=def.semente||1,n=ruido(seed),n2=ruido(seed+99),r=RNG(seed),q=clamp(def.terra??.42,.15,.8);
 const S=3,e=new Float32Array(W*H),tipo=def.tipo||'continentes',esc={continentes:.0062,arquipelago:.014,pangeia:.0052}[tipo];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const wx=x+n2.fbm(x*.02,y*.02,4)*46,wy=y+n2.fbm(x*.02+50,y*.02+9,4)*46;let v=n.fbm(wx*esc,wy*esc,7);const b=Math.min(x,W-x,(y)*1.3,(H-y)*1.3);v-=(1-ss(0,90,b))*.5;if(tipo=='pangeia')v-=Math.hypot((x-W/2)/W*1.5,(y-H/2)/H*1.3)*.32-.1;e[y*W+x]=v}
 const s=Float32Array.from(e).sort(),lim=s[Math.floor(s.length*(1-q))];const pais=new Uint16Array(W*H),alt=new Float32Array(W*H),mx=s[s.length-1]-lim;
 for(let i=0;i<W*H;i++){if(e[i]>lim){pais[i]=1;const x=i%W,y=i/W|0,rd=1-Math.abs(n.fbm(x*.013+7,y*.013+3,5)*2-1);alt[i]=clamp((e[i]-lim)/mx*.5+Math.pow(ss(.72,1,rd),1.4)*.75,0,1)}}
 return povoar({...g,def,pais,codigos:[null,'LIVRE'],alt,polys:null,geo:false},seed,n)}
export function mapaMascara(def){ // {W,H,m:Uint8} a partir de imagem importada
 const {W,H,m}=def.mascara,n=ruido(7),pais=new Uint16Array(W*H),alt=new Float32Array(W*H);for(let i=0;i<W*H;i++)if(m[i]){pais[i]=1;const rd=1-Math.abs(n.fbm((i%W)*.013+7,(i/W|0)*.013+3,5)*2-1);alt[i]=clamp(.05+Math.pow(ss(.74,1,rd),1.4)*.8,0,1)}
 return povoar({W,H,k:1,proj:(x,y)=>[x,y],inv:(x,y)=>[x,y],def,pais,codigos:[null,'LIVRE'],alt,polys:null,geo:false},7,n)}
const SA='Al Bar Cor Dra El Fer Gal Hal Is Kar Lor Mar Nor Or Pal Quer Ri Sal Tor Ul Val Ver Zan Bel Cas Mon Lis Ara Tur Vol'.split(' '),SB='ba da do go la ma na ra ri ta ve vi ze lo mi ne'.split(' '),SC='nia ria lia dor gard mar via burgo polis tan land rona vel cia tona ria mira nova'.split(' ');
export const nomeInv=r=>r.pick(SA)+(r()<.55?r.pick(SB):'')+r.pick(SC);
function povoar(m,seed,n){const r=RNG(seed+5),{W,H}=m;m.cidades=[];for(let t=0;t<9000&&m.cidades.length<170;t++){const x=r.int(W),y=r.int(H),i=y*W+x;if(!m.pais[i]||m.alt[i]>.4)continue;if(m.cidades.some(c=>Math.hypot(c.x-x,c.y-y)<17))continue;m.cidades.push({n:nomeInv(r),x:x+.5,y:y+.5,p:Math.round(90+Math.pow(r(),4)*9000)})}return m}
// Completa a grelha: terreno, desenvolvimento, células vizinhas de costa
export function completar(m,relevo){const {W,H}=m,N=W*H;
 for(let x=0;x<W;x++)m.pais[x]=m.pais[(H-1)*W+x]=0;for(let y=0;y<H;y++)m.pais[y*W]=m.pais[y*W+W-1]=0;
 if(m.geo){m.alt=new Float32Array(N);const {w,h,d}=relevo;for(let y=0;y<H;y++)for(let x=0;x<W;x++){let [lo,la]=m.inv(x+.5,y+.5);lo=((lo+180)%360+360)%360;const u=lo/360*w-.5,v=(90-la)/180*h-.5,a=Math.floor(u),b=clamp(Math.floor(v),0,h-2);let fu=u-a,fv=v-b;fu=fu*fu*(3-2*fu);fv=fv*fv*(3-2*fv);const p=(i,j)=>d[(b+j)*w+(((a+i)%w)+w)%w];
   m.alt[y*W+x]=lerp(lerp(p(0,0),p(1,0),fu),lerp(p(0,1),p(1,1),fu),fv)/255}
  const n=ruido(3);for(let i=0;i<N;i++){const x=i%W,y=i/W|0,a=m.alt[i];m.alt[i]=clamp(a+a*(n.fbm(x*.16,y*.16,3)-.5)*.5,0,1)}}
 const terra=[];m.dev=new Float32Array(N);for(let i=0;i<N;i++)if(m.pais[i]){terra.push(i);m.dev[i]=.22+.12*(1-m.alt[i])}m.celulas=Int32Array.from(terra);
 if(m.geo)for(const i of m.celulas){const la=Math.abs(m.inv(i%W,i/W|0)[1]);if(la>58)m.dev[i]*=lerp(1,.25,ss(58,72,la))}
 for(const c of m.cidades){const R=clamp(1.5+Math.log10(c.p)*1.6,3,9),f=clamp(Math.log10(c.p)-1.6,.3,3);const cx=c.x|0,cy=c.y|0;for(let y=Math.max(1,cy-9);y<Math.min(H-1,cy+10);y++)for(let x=Math.max(1,cx-9);x<Math.min(W-1,cx+10);x++){const i=y*W+x,d=Math.hypot(x-cx,y-cy);if(m.pais[i]&&d<R)m.dev[i]+=f*(1-d/R)}
  c.i=celTerra(m,c.x,c.y,6)}
 m.cidades=m.cidades.filter(c=>c.i>=0);
 // grelha grosseira para rotas
 const C=8,cw=Math.ceil(W/C),ch=Math.ceil(H/C);m.C=C;m.cw=cw;m.ch=ch;m.cTerra=new Float32Array(cw*ch);m.cAlt=new Float32Array(cw*ch);const ct=new Float32Array(cw*ch);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const c=(y>>3)*cw+(x>>3),i=y*W+x;ct[c]++;if(m.pais[i]){m.cTerra[c]++;m.cAlt[c]+=m.alt[i]}}for(let i=0;i<cw*ch;i++){m.cAlt[i]/=Math.max(1,m.cTerra[i]);m.cTerra[i]/=ct[i]}
 // terra mais próxima (para o traçado da costa em alta definição)
 m.perto=new Int32Array(N).fill(-1);let fr=[];for(const i of m.celulas){m.perto[i]=i;fr.push(i)}for(let k=0;k<5;k++){const nx=[];for(const i of fr){const x=i%W,y=i/W|0;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){const a=x+dx,b=y+dy;if(a<0||b<0||a>=W||b>=H)continue;const j=b*W+a;if(m.perto[j]<0){m.perto[j]=m.perto[i];nx.push(j)}}}fr=nx}
 m.mar=[];for(let j=0;j<N;j++)if(!m.pais[j]&&m.perto[j]>=0)m.mar.push(j);m.mar=Int32Array.from(m.mar);return m}
export function celTerra(m,x,y,R){x|=0;y|=0;let b=-1,bd=1e9;for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++){const a=x+dx,c=y+dy;if(a<1||c<1||a>=m.W-1||c>=m.H-1)continue;const i=c*m.W+a,d=dx*dx+dy*dy;if(m.pais[i]&&d<bd){bd=d;b=i}}return b}
// Atribui donos segundo o cenário -> {dono:Uint16, nacoes:[...]}
export function aplicarCenario(m,cen,dados){const {W,H}=m,dono=new Uint16Array(W*H).fill(AGUA),nac=[null];
 for(const i of m.celulas)dono[i]=0;const inf={};for(const k in dados.countries)inf[dados.countries[k].a]=dados.countries[k];inf.XKX={a:'XKX',i:'xk',n:'Kosovo',cap:['Pristina',21.17,42.67],pop:4e5};
 const porP={},ent=cen.ent.map(e=>{const o={nome:e.n,cor:e.cor,forca:e.p,cap:e.cap,band:e.band,chave:e.n};nac.push(o);const id=nac.length-1;for(const c of e.m)porP[c]=id;if(!o.cap&&inf[e.m[0]])o.cap=inf[e.m[0]].cap;return[e,id]});
 const res=c=>{if(porP[c]!==undefined)return porP[c];const d=cen.dep?.[c];if(d&&d!==c)return porP[c]=res(d);if(cen.resto!='paises'||!inf[c])return porP[c]=0;const q=inf[c];nac.push({nome:q.n,forca:cen.forca?.[c]??clamp(.4+Math.log10(1+q.pop/4e4)*.75,.7,3),cap:q.cap,band:q.i,chave:c});return porP[c]=nac.length-1};
 const mp=m.codigos.map(c=>c?res(c):0);for(const i of m.celulas)dono[i]=mp[m.pais[i]];
 const cod={};m.codigos.forEach((c,i)=>{if(c)cod[c]=i});
 for(const [e,id] of ent){if(e.x)for(const [c,x0,y0,x1,y1] of e.x){const p=cod[c];if(p===undefined)continue;const [ax,ay]=m.proj(x0,y1),[bx,by]=m.proj(x1,y0),nz=2.2;for(let y=Math.max(0,ay-4|0);y<Math.min(H,by+4);y++)for(let x=Math.max(0,ax-4|0);x<Math.min(W,bx+4);x++){const i=y*W+x;if(m.pais[i]!==p)continue;const wx=Math.sin(y*.31)*nz+Math.sin(y*.11+2)*nz,wy=Math.sin(x*.29)*nz+Math.sin(x*.13+1)*nz;if(x+wx>=ax&&x+wx<=bx&&y+wy>=ay&&y+wy<=by)dono[i]=id}}
  if(e.poly)preencher([Float64Array.from(e.poly.flatMap(q=>m.proj(q[0],q[1])))],W,H,i=>{const c=m.codigos[m.pais[i]];if(c=='USA'||c=='MEX')dono[i]=id})}
 return{dono,nac}}
// Divide a terra livre em n nações inventadas (mapas aleatórios/personalizados)
export function dividirNacoes(m,n,seed){const {W,H}=m,r=RNG(seed+77),dono=new Uint16Array(W*H).fill(AGUA),nac=[null],nz=ruido(seed+3);for(const i of m.celulas)dono[i]=0;
 const cs=m.cidades.slice().sort(()=>r()-.5),sem=[];const dmin=Math.sqrt(m.celulas.length/n)*.62;for(const c of cs){if(sem.length>=n)break;if(sem.every(s=>Math.hypot(s.x-c.x,s.y-c.y)>dmin))sem.push(c)}
 const Q=[];const vis=dono;const heap=[];const push=(p,i,id)=>{heap.push([p,i,id]);let k=heap.length-1;while(k){const q=(k-1)>>1;if(heap[q][0]<=heap[k][0])break;[heap[q],heap[k]]=[heap[k],heap[q]];k=q}},pop=()=>{const t=heap[0],l=heap.pop();if(heap.length){heap[0]=l;let k=0;for(;;){let a=2*k+1;if(a>=heap.length)break;if(a+1<heap.length&&heap[a+1][0]<heap[a][0])a++;if(heap[k][0]<=heap[a][0])break;[heap[a],heap[k]]=[heap[k],heap[a]];k=a}}return t};
 for(const c of sem){nac.push({nome:nomeInv(r),forca:1.5+r()*4,cap:null,capCel:c.i,capNome:c.n,band:null,chave:'A'+nac.length,vel:.7+r()*.7});push(0,c.i,nac.length-1)}
 const solta=()=>{while(heap.length){const [p,i,id]=pop();if(vis[i]!==0)continue;vis[i]=id;const x=i%W,y=i/W|0;for(const j of [i-1,i+1,i-W,i+W])if(vis[j]===0)push(p+(.4+nz.fbm((j%W)*.05,(j/W|0)*.05,3)*2+m.alt[j]*4)/nac[id].vel,j,id)}};solta();
 let k=0;for(const i of m.celulas)if(dono[i]===0){const x=i%W,y=i/W|0;let b=1,bd=1e9;for(let q=1;q<nac.length;q++){const c=nac[q].capCel,d=Math.hypot(c%W-x,(c/W|0)-y);if(d<bd){bd=d;b=q}}push(0,i,b);solta()}
 return{dono,nac}}
// Campo de distância à costa em alta resolução (Uint8, 128 = linha de costa)
export function campoCosta(m){const lim=m.geo?4096:2360;let e=lim/m.W;const max=7.5e6;if(m.W*e*m.H*e>max)e=Math.sqrt(max/(m.W*m.H));const w=Math.round(m.W*e),h=Math.round(m.H*e),b=new Uint8Array(w*h);
 if(m.polys){const s=w/m.W;for(const p of m.polys)preencher(p.map(r=>r.map(v=>v*s)),w,h,i=>{b[i]=1})}
 else{const f=new Float32Array(m.W*m.H);for(let i=0;i<f.length;i++)f[i]=m.pais[i]?1:0;const n=ruido(11);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const jx=(n.fbm(x*.09,y*.09,3)-.5)*2.4,jy=(n.fbm(x*.09+40,y*.09+9,3)-.5)*2.4;const u=clamp(x/e-.5+jx,0,m.W-2),v=clamp(y/e-.5+jy,0,m.H-2),a=u|0,c=v|0,fu=u-a,fv=v-c;b[y*w+x]=lerp(lerp(f[c*m.W+a],f[c*m.W+a+1],fu),lerp(f[(c+1)*m.W+a],f[(c+1)*m.W+a+1],fu),fv)>.5?1:0}}
 const dist=alvo=>{const g=new Float32Array(w*h),INF=1e6;for(let i=0;i<g.length;i++)g[i]=b[i]===alvo?0:INF;const D=1.4142;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;let v=g[i];if(!v)continue;if(x&&g[i-1]+1<v)v=g[i-1]+1;if(y){if(g[i-w]+1<v)v=g[i-w]+1;if(x&&g[i-w-1]+D<v)v=g[i-w-1]+D;if(x<w-1&&g[i-w+1]+D<v)v=g[i-w+1]+D}g[i]=v}
  for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--){const i=y*w+x;let v=g[i];if(!v)continue;if(x<w-1&&g[i+1]+1<v)v=g[i+1]+1;if(y<h-1){if(g[i+w]+1<v)v=g[i+w]+1;if(x<w-1&&g[i+w+1]+D<v)v=g[i+w+1]+D;if(x&&g[i+w-1]+D<v)v=g[i+w-1]+D}g[i]=v}return g};
 const dt=dist(1),da=dist(0),o=new Uint8Array(w*h),q=new Float32Array(w*h);for(let i=0;i<o.length;i++)q[i]=b[i]?da[i]-.5:.5-dt[i];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;let v=q[i];if(v>-6&&v<6&&x&&y&&x<w-1&&y<h-1)v=(q[i]*4+2*(q[i-1]+q[i+1]+q[i-w]+q[i+w])+q[i-w-1]+q[i-w+1]+q[i+w-1]+q[i+w+1])/16;o[i]=clamp(128+v*(v>0?5:2.6),0,255)}
 return{w,h,d:o,e}}
