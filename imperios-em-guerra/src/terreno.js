import * as T from 'three';
import {MAXN} from './sim.js';
import {campoCosta} from './mapa.js';
import {ruido,clamp} from './util.js';
export const HS=6.5;
let RT=null;
function texRuido(){if(RT)return RT;const n=512,d=new Uint8Array(n*n*4),r=ruido(21);const per=(x,y,f,s)=>{let v=0,a=.5,t=0;for(let o=0;o<5;o++){const p=f<<o;const X=x/n*p,Y=y/n*p,xi=Math.floor(X),yi=Math.floor(Y);let u=X-xi,w=Y-yi;u=u*u*(3-2*u);w=w*w*(3-2*w);const q=(i,j)=>r(((i%p)+p)%p+s*37+o*13,((j%p)+p)%p+s*19);v+=a*((q(xi,yi)*(1-u)+q(xi+1,yi)*u)*(1-w)+(q(xi,yi+1)*(1-u)+q(xi+1,yi+1)*u)*w);t+=a;a*=.52}return v/t};
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4;const a=per(x,y,4,0),b=per(x,y,8,1);d[i]=a*255;d[i+1]=b*255;d[i+2]=(1-Math.abs(per(x,y,5,2)*2-1))*255;d[i+3]=per(x,y,24,3)*255}
 RT=new T.DataTexture(d,n,n);RT.wrapS=RT.wrapT=T.RepeatWrapping;RT.magFilter=T.LinearFilter;RT.minFilter=T.LinearMipmapLinearFilter;RT.generateMipmaps=true;RT.anisotropy=8;RT.needsUpdate=true;return RT}
export {texRuido};
const VS=`varying vec2 vP;varying vec3 vW;void main(){vP=position.xz;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FS=`precision highp float;precision highp sampler2D;
varying vec2 vP;varying vec3 vW;uniform sampler2D uDono,uPal,uCosta,uAlt,uTerra,uNoite,uRuido,uFron;uniform vec2 uTam;uniform float uT,uGeo,uModo,uCor,uEscC,uNoiteF,uHS;uniform vec4 uProj;uniform vec4 uSel;uniform vec3 uSol;uniform vec4 uLuz[8];uniform vec3 uLuzC[8];uniform vec3 uPinc;
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec4 cel(ivec2 p){return texelFetch(uDono,clamp(p,ivec2(0),ivec2(uTam)-1),0);}
float idd(vec4 c){return floor(c.r*255.+.5)+floor(c.g*255.+.5)*256.;}
vec2 geoUV(vec2 p){float lon=uProj.x+p.x*uProj.z;float la=(atan(exp((uProj.y-p.y*uProj.w)/1.25))-.78539816)/.4;return vec2(fract((lon+3.14159265)/6.2831853),.5+la/3.14159265);}
vec3 pal(float id){return texelFetch(uPal,ivec2(int(id),0),0).rgb;}
void main(){
 vec2 p=vP;vec2 uv=p/uTam;vec2 dx=dFdx(p),dy=dFdy(p);float px=max(length(dx),length(dy));
 float dist=length(cameraPosition-vW);
 // costa
 vec4 rz=texture2D(uRuido,p/46.);vec4 rf=texture2D(uRuido,p/9.);
 float s=texture2D(uCosta,uv).r*255.-128.;float cst=(s>0.?s/5.:s/2.6)*uEscC;cst+=(rf.g-.5)*.35*smoothstep(1.5,0.,abs(cst))*smoothstep(.25,.05,px);
 float terra=smoothstep(-.5,.5,cst/max(px,.02));
 // dono suavizado por B-spline quadrática (fronteiras lisas em qualquer zoom)
 vec2 q=p+(rz.rg-.5)*.9*smoothstep(.6,.1,px);vec2 c=floor(q),f=q-c-.5;vec2 w0=.5*(.5-f)*(.5-f),w1=.75-f*f,w2=.5*(.5+f)*(.5+f);
 float ids[9];float ws[9];float calor=0.,dano=0.,tw=0.;
 for(int j=0;j<3;j++)for(int i=0;i<3;i++){float w=(i==0?w0.x:i==1?w1.x:w2.x)*(j==0?w0.y:j==1?w1.y:w2.y);vec4 t=cel(ivec2(c)+ivec2(i-1,j-1));float d=idd(t);int k=j*3+i;ids[k]=d;ws[k]=d>65000.?0.:w;calor+=t.b*w;dano+=t.a*w;}
 float bi=0.,bw=-1.,sw=0.,si=0.;for(int a=0;a<9;a++){if(ws[a]<=0.)continue;float m=0.;for(int b=0;b<9;b++)if(ids[b]==ids[a])m+=ws[b];if(ids[a]==bi&&bw>=0.)continue;if(m>bw){sw=bw;si=bi;bw=m;bi=ids[a];}else if(m>sw){sw=m;si=ids[a];}}
 float bd=sw>0.?(bw-sw)*.62:9.; // distância aproximada à fronteira (células)
 float lon=smoothstep(.06,.75,texture2D(uFron,(p+(rz.rg-.5)*1.5)/uTam).r);
 // relevo
 vec2 e=vec2(max(.7,px),0.);float h0=texture2D(uAlt,uv).r;float hx=texture2D(uAlt,(p+e.xy)/uTam).r-texture2D(uAlt,(p-e.xy)/uTam).r,hy=texture2D(uAlt,(p+e.yx)/uTam).r-texture2D(uAlt,(p-e.yx)/uTam).r;
 float det=smoothstep(1.2,.12,px);vec2 rn=vec2(texture2D(uRuido,(p+vec2(.25,0.))/21.).b-texture2D(uRuido,(p-vec2(.25,0.))/21.).b,texture2D(uRuido,(p+vec2(0.,.25))/21.).b-texture2D(uRuido,(p-vec2(0.,.25))/21.).b);
 vec2 rn2=vec2(texture2D(uRuido,(p+vec2(.06,0.))/5.).b-texture2D(uRuido,(p-vec2(.06,0.))/5.).b,texture2D(uRuido,(p+vec2(0.,.06))/5.).b-texture2D(uRuido,(p-vec2(0.,.06))/5.).b);
 float mont=smoothstep(.06,.45,h0);vec2 gr=vec2(hx,hy)/(2.*e.x)*uHS*1.9+(rn*(1.2+7.*mont)+rn2*(.7+2.6*mont))*det;
 gr+=(vec2(texture2D(uRuido,p/2.3+vec2(.012,0.)).r-texture2D(uRuido,p/2.3-vec2(.012,0.)).r,texture2D(uRuido,p/2.3+vec2(0.,.012)).r-texture2D(uRuido,p/2.3-vec2(0.,.012)).r))*2.2*smoothstep(.16,.03,px);vec3 N=normalize(vec3(-gr.x,1.,-gr.y));float dif=dot(N,uSol);float luzT=clamp(.5+.78*dif/ max(uSol.y,.3)*.62,0.,1.6);
 // cor do terreno
 vec3 sat;if(uGeo>.5){vec2 g=geoUV(p+(rz.ga-.5)*1.2);sat=lin(textureLod(uTerra,g,max(0.,log2(px*4096./uTam.x+.001)*.8)).rgb);float lu=dot(sat,vec3(.3,.6,.1));float mar=smoothstep(.0,.06,sat.b-max(sat.r,sat.g*.9));sat=mix(sat,vec3(.09,.13,.05),mar);sat=mix(vec3(lu),sat,1.25)*2.1+.02;}
 else{float a=rz.r*.6+rf.r*.4;float lat=abs(uv.y-.5)*2.;sat=mix(vec3(.12,.2,.06),vec3(.34,.29,.15),smoothstep(.42,.6,a+(.35-lat)*.3));sat=mix(sat,vec3(.3,.28,.25),smoothstep(.28,.5,h0));sat=mix(sat,vec3(.8,.85,.9),max(smoothstep(.55,.72,h0+rf.g*.15),smoothstep(.8,.93,lat+a*.12)));}
 float fino=smoothstep(.16,.03,px);vec4 rx=texture2D(uRuido,p/2.3),ry=texture2D(uRuido,p/.8+.37);sat=mix(sat,sat*(.72+.56*rf.a),det);sat*=mix(1.,(.55+.9*rx.r)*(.72+.56*ry.g),fino*.85);sat=mix(sat,sat*vec3(.78,1.08,.62),fino*smoothstep(.5,.68,rf.r)*.6);sat=mix(sat,vec3(.33,.3,.27),mont*.35);sat=mix(sat,vec3(.86,.89,.94),smoothstep(.62,.85,h0+(rf.g-.5)*.25)*.85);
 vec3 np=lin(pal(bi));float perto=smoothstep(220.,40.,dist);float mis=bi<.5?0.:mix(.62,.27,perto)*uCor;mis=min(1.,mis+lon*mix(.3,.5,perto)*uCor);if(uModo>.5)mis*=.38;
 vec3 pol=np*(.75+.9*dot(sat,vec3(.33)));vec3 col=mix(sat*(bi<.5?.8:1.),pol*.94,mis);col=mix(col,np*1.05,lon*.3*uCor*step(.5,bi));col*=luzT;
 // guerra: cicatrizes e brasas
 float cz=dano*(.55+.9*rf.r);col=mix(col,vec3(.035,.03,.028)*(1.+rf.a),clamp(cz*.82,0.,.8));float br=calor*smoothstep(.56,.74,mix(rf.g,rx.g*.5+ry.r*.5,fino)+.05*sin(uT*3.+rz.r*20.));col=mix(col,col*.45,calor*.5*det);col+=vec3(1.4,.36,.05)*br*(.2+.3*det)+vec3(.9,.35,.1)*calor*.1*(1.-det);col+=vec3(1.3,.32,.04)*smoothstep(.75,.95,dano)*smoothstep(.68,.9,rf.b*rz.g*1.55+rf.g*.12)*(.6+.4*sin(uT*2.+p.x));
 // linhas de fronteira
 float lm=mix(.58,9.,smoothstep(.5,.8,px));float lw=min(max(.1,px*1.15),lm*.62);float bl=1.-smoothstep(lw*.7,min(lw*1.5,lm),bd);float gu=texelFetch(uPal,ivec2(int(bi),0),0).a;col=mix(col,vec3(.012,.012,.016),bl*.85);
 float inn=(1.-smoothstep(min(lw*1.2,lm*.6),min(lw*4.5,lm),bd))*(1.-bl)*step(.5,bi);col=mix(col,np*1.6+.04,inn*.5);
 float frente=bl*smoothstep(.12,.6,calor);col=mix(col,vec3(1.9,.62,.12),frente*(.65+.35*sin(uT*6.+p.x*.7+p.y)));
 // seleção
 if(uSel.x>.5&&bi==uSel.x){float pz=.5+.5*sin(uT*3.);col+=np*.1*pz;col=mix(col,vec3(1.6,1.35,.7),(1.-smoothstep(min(lw*1.2,lm*.6),min(lw*3.2,lm),bd))*(.55+.45*pz));}
 // areia na costa
 col=mix(col,vec3(.52,.44,.28)*luzT,smoothstep(.55,.0,cst)*.42*det);
 // mar
 float prof=smoothstep(0.,-17.,cst);vec3 fundo=mix(vec3(.022,.1,.145),vec3(.011,.042,.088),prof);if(uGeo>.5){vec3 b=lin(textureLod(uTerra,geoUV(p),1.).rgb);fundo*=.72+min(1.4,dot(b,vec3(1.))*7.);}else fundo*=.85+.5*rz.r;
 vec2 o1=texture2D(uRuido,p/34.+uT*vec2(.006,.004)).rg-.5,o2=texture2D(uRuido,p/13.-uT*vec2(.009,-.007)).rg-.5,o3=texture2D(uRuido,p/3.4+uT*vec2(.03,.02)).rg-.5;vec2 on=o1*.5+o2*.5*smoothstep(3.,.4,px)+o3*.35*det;
 vec3 Nm=normalize(vec3(on.x,3.2,on.y));vec3 V=normalize(cameraPosition-vW);vec3 Hh=normalize(V+uSol);float esp=pow(max(dot(Nm,Hh),0.),160.)*smoothstep(1.4,.15,px);vec3 mar=fundo*(.86+on.x*.9+on.y*.6)+vec3(1.,.9,.7)*esp*.1+vec3(.1,.17,.22)*pow(1.-max(dot(Nm,V),0.),3.)*.8;
 float fz=cst+rz.g*1.3;float esp1=smoothstep(.16,.0,abs(fract(fz*.42+uT*.11)-.5)-.02)*smoothstep(-3.2,-.3,cst)*(.1+.9*smoothstep(.35,.65,rf.r));mar+=vec3(.55,.68,.72)*esp1*.2*smoothstep(2.6,.3,px);mar+=vec3(.6,.72,.75)*smoothstep(-.85,-.05,cst)*(.35+.65*rf.g)*.42*smoothstep(1.6,.2,px);
 mar=mix(mar,vec3(.03,.13,.17),smoothstep(-2.5,0.,cst)*.35);
 vec3 cf=mix(mar,col,terra);cf=mix(cf,vec3(.01,.015,.02),(1.-smoothstep(px*.6,px*1.7,abs(cst)))*.55);
 // noite com luzes de cidades
 if(uNoiteF>.01){vec3 nt=cf*vec3(.12,.16,.3);if(uGeo>.5)nt+=lin(textureLod(uNoite,geoUV(p),0.).rgb)*vec3(1.6,1.15,.6)*2.*terra*(1.-dano);cf=mix(cf,nt,uNoiteF);}
 for(int i=0;i<8;i++){float d=length(vW-uLuz[i].xyz);cf+=(cf*3.+.05)*uLuzC[i]*uLuz[i].w/(1.+d*d*.09);}
 if(uPinc.z>0.){float d=abs(length(p-uPinc.xy)-uPinc.z);cf=mix(cf,vec3(1.5,1.3,.8),1.-smoothstep(px,px*2.4,d));}
 // nuvens suaves (sombra)
 float nv=smoothstep(.52,.75,texture2D(uRuido,p/420.+uT*vec2(.0011,.0004)).r*.7+texture2D(uRuido,p/130.+uT*vec2(.002,.0)).g*.3);cf*=1.-nv*.16;
 // moldura
 vec2 bo=min(p,uTam-p);float m=min(bo.x,bo.y);cf*=smoothstep(-2.,14.,m)*.75+.25;cf=mix(cf,vec3(.55,.4,.16),(1.-smoothstep(px*1.,px*2.2,abs(m-max(.4,px*2.)))));
 gl_FragColor=vec4(cf,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export class Terreno{
 constructor(m,img,gl){this.m=m;const {W,H}=m;this.grupo=new T.Group();
  // malha com relevo
  const nx=Math.ceil(W/2),ny=Math.ceil(H/2);this.nx=nx;this.ny=ny;const hv=this.hv=new Float32Array((nx+1)*(ny+1));for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){let s=0,k=0;const cx=i/nx*W,cy=j/ny*H;for(let b=-2;b<2;b++)for(let a=-2;a<2;a++){const x=(cx+a)|0,y=(cy+b)|0;if(x<0||y<0||x>=W||y>=H)continue;s+=m.pais[y*W+x]?m.alt[y*W+x]:0;k++}hv[j*(nx+1)+i]=s/Math.max(k,1)*HS}
  const g=new T.BufferGeometry(),pos=new Float32Array((nx+1)*(ny+1)*3),idx=new Uint32Array(nx*ny*6);let k=0;for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){pos[k++]=i/nx*W;pos[k++]=hv[j*(nx+1)+i];pos[k++]=j/ny*H}k=0;for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;idx.set([a,c,b,b,c,d],k);k+=6}g.setAttribute('position',new T.BufferAttribute(pos,3));g.setIndex(new T.BufferAttribute(idx,1));g.computeVertexNormals();
  this.dados=new Uint8Array(W*H*4);this.tex=new T.DataTexture(this.dados,W,H);this.tex.magFilter=this.tex.minFilter=T.NearestFilter;
  this.pal=new Uint8Array(MAXN*4);this.palT=new T.DataTexture(this.pal,MAXN,1);this.palT.magFilter=this.palT.minFilter=T.NearestFilter;
  const c=campoCosta(m);const ct=new T.DataTexture(c.d,c.w,c.h,T.RedFormat);ct.magFilter=T.LinearFilter;ct.minFilter=T.LinearFilter;ct.unpackAlignment=1;ct.needsUpdate=true;
  const hf=new Uint16Array(W*H);const bl=new Float32Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){let s=0,q=0;for(let b=-1;b<2;b++)for(let a=-1;a<2;a++){const X=x+a,Y=y+b;if(X<0||Y<0||X>=W||Y>=H)continue;s+=m.alt[Y*W+X];q++}bl[y*W+x]=s/q}for(let i=0;i<hf.length;i++)hf[i]=T.DataUtils.toHalfFloat(bl[i]);const at=new T.DataTexture(hf,W,H,T.RedFormat,T.HalfFloatType);at.magFilter=at.minFilter=T.LinearFilter;at.unpackAlignment=1;at.needsUpdate=true;
  const mk=(im,mip)=>{if(!im)return texRuido();const t=new T.Texture(im);t.wrapS=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=mip?T.LinearMipmapLinearFilter:T.LinearFilter;t.generateMipmaps=mip;t.anisotropy=4;t.needsUpdate=true;return t};
  const R=Math.PI/180;const b=m.def.b||[0,0,1,1];const yt=m.geo?1.25*Math.log(Math.tan(Math.PI/4+.4*b[3]*R)):0;
  this.fr=new Uint8Array(W*H);this.fa=new Uint8Array(W*H);this.fT=new T.DataTexture(this.fr,W,H,T.RedFormat);this.fT.magFilter=this.fT.minFilter=T.LinearFilter;this.fT.unpackAlignment=1;
  this.u={uFron:{value:this.fT},uDono:{value:this.tex},uPal:{value:this.palT},uCosta:{value:ct},uAlt:{value:at},uTerra:{value:mk(m.geo&&img.terra,true)},uNoite:{value:mk(m.geo&&img.noite,true)},uRuido:{value:texRuido()},uTam:{value:new T.Vector2(W,H)},uT:{value:0},uGeo:{value:m.geo?1:0},uModo:{value:0},uCor:{value:1},uEscC:{value:1/c.e},uNoiteF:{value:0},uHS:{value:HS},uProj:{value:new T.Vector4(b[0]*R,yt,1/m.k,1/m.k)},uSel:{value:new T.Vector4()},uSol:{value:new T.Vector3(-.5,.72,-.48).normalize()},uLuz:{value:Array.from({length:8},()=>new T.Vector4(0,-99,0,0))},uLuzC:{value:Array.from({length:8},()=>new T.Vector3())},uPinc:{value:new T.Vector3()}};
  this.malha=new T.Mesh(g,new T.ShaderMaterial({uniforms:this.u,vertexShader:VS,fragmentShader:FS}));this.malha.frustumCulled=false;this.grupo.add(this.malha);
  this.sombra=new T.Mesh(g,new T.ShadowMaterial({opacity:.42,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));this.sombra.receiveShadow=true;this.sombra.frustumCulled=false;this.sombra.renderOrder=1;this.grupo.add(this.sombra)}
 alt(x,y){const {nx,ny,hv,m}=this;const u=clamp(x/m.W*nx,0,nx-.001),v=clamp(y/m.H*ny,0,ny-.001),i=u|0,j=v|0,a=u-i,b=v-j,o=j*(nx+1)+i;return(hv[o]*(1-a)+hv[o+1]*a)*(1-b)+(hv[o+nx+1]*(1-a)+hv[o+nx+2]*a)*b}
 atualizar(dono,calor,dano){const d=this.dados,cel=this.m.celulas,mar=this.m.mar,pt=this.m.perto;if(!this.ini){d.fill(255);this.ini=true;for(let i=0;i<dono.length;i++)d[i*4+2]=d[i*4+3]=0}for(let k=0;k<cel.length;k++){const i=cel[k],o=dono[i],j=i*4;d[j]=o&255;d[j+1]=o>>8;d[j+2]=calor?calor[i]:0;d[j+3]=dano?dano[i]:0}for(let k=0;k<mar.length;k++){const i=mar[k],p=pt[i]*4,j=i*4;d[j]=d[p];d[j+1]=d[p+1];d[j+2]=d[p+2];d[j+3]=d[p+3]}this.tex.needsUpdate=true}
 fronteiras(dono){const {W,H}=this.m,a=this.fr,b=this.fa,R=3,K=2*R+1;a.fill(0);for(const i of this.m.celulas){const o=dono[i],r=dono[i+1],d=dono[i+W];if(r!==o&&r!==65535){a[i]=255;a[i+1]=255}if(d!==o&&d!==65535){a[i]=255;a[i+W]=255}}
  for(let p=0;p<2;p++){for(let y=0;y<H;y++){let s=0;const o=y*W;for(let x=0;x<K;x++)s+=a[o+x];for(let x=R;x<W-R-1;x++){b[o+x]=s/K;s+=a[o+x+R+1]-a[o+x-R]}}const c=new Uint32Array(W);for(let y=0;y<K;y++)for(let x=0;x<W;x++)c[x]+=b[y*W+x];for(let y=R;y<H-R-1;y++){const o=y*W;for(let x=0;x<W;x++){a[o+x]=c[x]/K;c[x]+=b[o+(R+1)*W+x]-b[o-R*W+x]}}}this.fT.needsUpdate=true}
 paleta(fn,n){for(let i=0;i<n;i++){const c=fn(i);this.pal[i*4]=c[0];this.pal[i*4+1]=c[1];this.pal[i*4+2]=c[2];this.pal[i*4+3]=255}this.palT.needsUpdate=true}
 libertar(){this.malha.geometry.dispose();this.malha.material.dispose();this.sombra.material.dispose();this.tex.dispose();this.fT.dispose();this.palT.dispose();this.u.uCosta.value.dispose();this.u.uAlt.value.dispose();for(const k of ['uTerra','uNoite'])if(this.u[k].value!==RT)this.u[k].value.dispose()}
}
