import * as T from 'three';
import {texRuido} from './terreno.js';
const VS=`attribute vec3 iP,iV;attribute vec4 iA,iC,iB;uniform float uT;varying vec2 vU;varying vec4 vC;varying float vK,vTp,vSd;
void main(){float t=uT-iA.x;float k=t/iA.y;vU=position.xy;vC=iC;vK=k;vTp=iB.x;vSd=fract(iA.x*7.13+iP.x*.37+iP.z*.71);if(t<0.||k>1.||iA.y<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
 float dr=max(iB.z,.001);vec3 p=iP+iV*(1.-exp(-dr*t))/dr+vec3(0.,.5*iB.y*t*t,0.);float s=mix(iA.z,iA.w,iB.x>2.5&&iB.x<3.5?1.-pow(1.-k,2.5):1.-pow(1.-k,1.8));
 if(iB.x>2.5&&iB.x<3.5){vec4 q=viewMatrix*vec4(p+vec3(position.x,0.,position.y)*s,1.);gl_Position=projectionMatrix*q;return;}
 float a=iB.w+t*(vSd-.5)*1.2;vec2 c=position.xy;vec4 q=viewMatrix*vec4(p,1.);
 if(iB.x>1.5&&iB.x<2.5){vec3 v=(viewMatrix*vec4(iV*exp(-dr*t)+vec3(0.,iB.y*t,0.),0.)).xyz;vec2 d=normalize(v.xy+1e-5);float l=1.+min(6.,length(v)*.16);c=vec2(c.x*l,c.y*.55);c=vec2(c.x*d.x-c.y*d.y,c.x*d.y+c.y*d.x);}else c=mat2(cos(a),-sin(a),sin(a),cos(a))*c;
 q.xy+=c*s;gl_Position=projectionMatrix*q;}`;
const FS=`precision highp float;uniform sampler2D uR;uniform float uT;varying vec2 vU;varying vec4 vC;varying float vK,vTp,vSd;
void main(){float r=length(vU);if(r>1.)discard;float a=0.;vec3 c=vC.rgb;float n=texture2D(uR,vU*.16+vSd*9.+vec2(0.,-vK*.06)).r,n2=texture2D(uR,vU*.42+vSd*5.-vec2(0.,vK*.12)).g;
 if(vTp<.5){a=pow(1.-r,2.2)*(1.-vK);}                                    // brilho
 else if(vTp<1.5){float d=smoothstep(1.,.15,r+(n-.5)*1.1+(n2-.5)*.6);a=d*smoothstep(0.,.08,vK)*pow(1.-vK,1.3);float lu=.55+1.5*(n2-.4)+.9*(n-.5)+.5*(-vU.x*.5+vU.y*.75);c*=lu;} // fumo
 else if(vTp<2.5){a=smoothstep(1.,.1,r)*(1.-vK*vK);}                      // faísca
 else if(vTp<3.5){float an=smoothstep(.72,.93,r)*smoothstep(1.,.95,r);a=(an+.1*smoothstep(.4,1.,r))*pow(1.-vK,1.6)*(.6+.8*n);} // onda
 else{float d=smoothstep(1.,.05,r+(n-.5)*1.3+(n2-.5)*.8+vK*.35);float te=clamp(d*1.25-vK*1.05+(n2-.4)*.5,0.,1.);c=mix(vec3(.35,.03,.0),vec3(2.6,.72,.1),smoothstep(.0,.5,te));c=mix(c,vec3(4.2,3.1,1.5),smoothstep(.5,1.,te))*vC.rgb;a=d*(1.-smoothstep(.55,1.,vK));} // bola de fogo
 a*=vC.a;if(a<.004)discard;gl_FragColor=vec4(c,a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
class Sis{constructor(n,ad){this.n=n;this.i=0;const g=this.g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);this.a={};for(const [k,s] of [['iP',3],['iV',3],['iA',4],['iC',4],['iB',4]]){const b=new T.InstancedBufferAttribute(new Float32Array(n*s),s);b.setUsage(T.DynamicDrawUsage);g.setAttribute(k,b);this.a[k]=b}g.instanceCount=n;
  this.u={uT:{value:0},uR:{value:texRuido()}};this.m=new T.Mesh(g,new T.ShaderMaterial({uniforms:this.u,vertexShader:VS,fragmentShader:FS,transparent:true,depthWrite:false,side:T.DoubleSide,blending:ad?T.AdditiveBlending:T.NormalBlending}));this.m.frustumCulled=false;this.m.renderOrder=ad?6:5;this.suj=false}
 put(p,v,A,C,B){const i=this.i;this.i=(i+1)%this.n;this.a.iP.array.set(p,i*3);this.a.iV.array.set(v,i*3);this.a.iA.array.set(A,i*4);this.a.iC.array.set(C,i*4);this.a.iB.array.set(B,i*4);this.suj=true}
 sync(t){this.u.uT.value=t;if(this.suj){for(const k in this.a)this.a[k].needsUpdate=true;this.suj=false}}}
const R=Math.random,rn=(a,b)=>a+R()*(b-a);
export class Efeitos{
 constructor(cena,q){this.t=1;this.ad=new Sis(q?5000:2500,true);this.al=new Sis(q?4500:2200,false);cena.add(this.al.m,this.ad.m);this.luz=[];this.fila=[];this.abalo=0;this.clarao=0;this.d=q?1:.55}
 brilho(p,s,c,l,i=1){this.ad.put(p,[0,0,0],[this.t,l,s,s*1.3],[c[0]*i,c[1]*i,c[2]*i,1],[0,0,1,0])}
 fogo(p,v,l,s0,s1,i=1){this.al.put(p,v,[this.t,l,s0,s1],[i,i,i,1],[4,.4,1.6,R()*6.28])}
 fumo(p,v,l,s0,s1,c=[.12,.115,.11],a=.7,g=.25){this.al.put(p,v,[this.t,l,s0,s1],[...c,a],[1,g,1.1,R()*6.28])}
 faisca(p,v,l,s,c=[4,1.8,.5],g=-9){this.ad.put(p,v,[this.t,l,s,s*.3],[...c,1],[2,g,.7,0])}
 onda(p,l,s,c=[1,.8,.55],a=.8){this.ad.put(p,[0,0,0],[this.t,l,s*.08,s],[...c,a],[3,0,1,0])}
 poeira(p,v,l,s0,s1,a=.35){this.al.put(p,v,[this.t,l,s0,s1],[.42,.34,.24,a],[1,.1,1.4,R()*6.28])}
 acender(p,i,c,l){this.luz.push({p,i,c,l,t:this.t})}
 depois(s,f){this.fila.push([this.t+s,f])}
 explosao(p,s=1,o={}){const [x,y,z]=p,n=this.d;this.brilho([x,y+s*.5,z],s*3.4,[1,.62,.25],.22,3);this.acender([x,y+s,z],2.2*s,[1,.5,.18],.5);this.onda([x,y+.12,z],.5,s*4.2);
  for(let i=0;i<9*n;i++){const a=R()*6.28,v=rn(.6,2.6)*s;this.fogo([x+Math.cos(a)*.25*s,y+rn(.1,.5)*s,z+Math.sin(a)*.25*s],[Math.cos(a)*v,rn(.8,3)*s,Math.sin(a)*v],rn(.4,.9),s*.35,s*rn(.9,1.5))}
  for(let i=0;i<8*n;i++){const a=R()*6.28,v=rn(.4,1.6)*s;this.fumo([x,y+.4*s,z],[Math.cos(a)*v,rn(.8,2.4)*s,Math.sin(a)*v],rn(1.4,3),s*.5,s*rn(1.4,2.5),o.fumo||[.1,.095,.09],.62)}
  for(let i=0;i<16*n;i++){const a=R()*6.28,v=rn(3,9)*s**.6;this.faisca([x,y+.2,z],[Math.cos(a)*v,rn(2,8)*s**.6,Math.sin(a)*v],rn(.4,1.1),.07*s)}
  for(let i=0;i<7*n;i++){const a=R()*6.28,v=rn(1.5,4)*s;this.poeira([x,y+.15,z],[Math.cos(a)*v,.25,Math.sin(a)*v],rn(.8,1.8),s*.35,s*1.3,.4)}}
 agua(p,s=1){const [x,y,z]=p;for(let i=0;i<10*this.d;i++){const a=R()*6.28,v=rn(.2,.9)*s;this.al.put([x,y,z],[Math.cos(a)*v,rn(2,5)*s,Math.sin(a)*v],[this.t,rn(.6,1.2),s*.2,s*.8],[.75,.86,.92,.55],[1,-6,.6,R()*6])}this.onda([x,y+.05,z],.9,s*2.4,[.6,.8,.9],.5)}
 disparo(p,ang,s,ep,grande){const c=Math.cos(ang),q=Math.sin(ang),[x,y,z]=p;if(ep===0||ep===1){return this.flecha(p,[x+c*rn(6,10)*s,y,z+q*rn(6,10)*s],s)}
  const cor=ep===6?[.4,2.4,4]:[4,2,.7];this.brilho(p,s*(grande?1.6:.55),cor,.09,1.4);if(grande){this.acender(p,.7*s,[1,.6,.25],.14);for(let i=0;i<4;i++)this.fumo(p,[c*rn(1,4)*s,rn(.1,.7),q*rn(1,4)*s],rn(.6,1.5),.2*s,rn(.8,1.3)*s,ep===2?[.62,.6,.56]:[.3,.29,.28],.5)}else if(ep===2)this.fumo(p,[c*1.6*s,.35,q*1.6*s],rn(1,2.2),.15*s,.85*s,[.66,.64,.6],.5);
  const v=ep===6?46:34;this.ad.put(p,[c*v,rn(-.4,.5),q*v],[this.t,rn(.16,.34),.055*s*(grande?1.8:1),.05*s],[...cor,1],[2,0,.01,0])}
 flecha(a,b,s,fogo){const T=.75,n=1;for(let i=0;i<n;i++){const vx=(b[0]-a[0])/T,vz=(b[2]-a[2])/T,g=-16;this.al.put(a,[vx,-.5*g*T+(b[1]-a[1])/T,vz],[this.t,T,.05*s,.05*s],[.12,.08,.05,1],[2,g,.001,0]);if(fogo)this.ad.put(a,[vx,-.5*g*T,vz],[this.t,T,.12*s,.1*s],[3,1.2,.3,1],[0,g,.001,0])}}
 rasto(p,s,c=[.8,.8,.8],a=.35,l=1.2){this.al.put(p,[rn(-.1,.1),.05,rn(-.1,.1)],[this.t,l,.12*s,.55*s],[...c,a],[1,0,1,R()*6])}
 chama(p,s){this.fogo([p[0],p[1],p[2]],[rn(-.1,.1),rn(.7,1.3)*s,rn(-.1,.1)],rn(.4,.8),.18*s,.5*s);if(R()<.5)this.fumo([p[0],p[1]+.4*s,p[2]],[.25,rn(.8,1.4)*s,0],rn(1.8,3.4),.25*s,1.2*s,[.07,.065,.06],.55)}
 nuclear(p,s){const [x,y,z]=p,D=this.d;this.clarao=1;this.abalo=1.6;this.brilho([x,y+s*.5,z],s*5,[1,.9,.7],.9,7);this.acender([x,y+s,z],22*s,[1,.62,.3],5);this.onda([x,y+.3,z],1.6,s*4.2,[1.6,1.3,1],1);this.depois(.35,()=>this.onda([x,y+.3,z],2.4,s*5.4,[.9,.8,.7],.6));
  for(let i=0;i<60*D;i++){const a=R()*6.28,v=rn(1.6,3.4)*s;this.poeira([x,y+.3,z],[Math.cos(a)*v,rn(.05,.4),Math.sin(a)*v],rn(3,6),s*.25,s*.95,.55)}
  for(let k=0;k<26;k++)this.depois(k*.09,()=>{const h=k/26;for(let i=0;i<3*D;i++){const a=R()*6.28,r=s*.22*(1.3-h*.5);const q=[x+Math.cos(a)*r,y+h*s*1.7,z+Math.sin(a)*r];this.fogo(q,[Math.cos(a)*.2*s,rn(.25,.6)*s,Math.sin(a)*.2*s],rn(2.4,4.2),s*.2,s*.36);this.fumo(q,[Math.cos(a)*.1*s,rn(.15,.4)*s,Math.sin(a)*.1*s],rn(5,8),s*.17,s*.38,[.24,.19,.16],.7,.02)}});
  for(let k=0;k<16;k++)this.depois(.7+k*.12,()=>{for(let i=0;i<7*D;i++){const a=R()*6.28,b=rn(.2,.75)*s,h=y+s*(1.75+k*.045);const q=[x+Math.cos(a)*b,h+rn(-.1,.25)*s,z+Math.sin(a)*b];if(k<11)this.fogo(q,[Math.cos(a)*.42*s,rn(.02,.3)*s,Math.sin(a)*.42*s],rn(3,5.5),s*.26,s*.5,1.15);if(i<4)this.fumo(q,[Math.cos(a)*.55*s,rn(-.05,.3)*s,Math.sin(a)*.55*s],rn(5,9),s*.2,s*.5,k%2?[.34,.27,.22]:[.17,.14,.125],.85,.02)}})}
 meteoro(p,s,cb){const [x,y,z]=p,T=1.5;for(let k=0;k<50;k++)this.depois(k/50*T,()=>{const h=1-k/50,q=[x-h*s*5,y+h*s*7,z-h*s*2.5];this.fogo(q,[rn(-1,1),rn(-1,1),rn(-1,1)],rn(.5,1),s*.22,s*.4,1.2);this.brilho(q,s*.7,[1,.6,.3],.2,3);this.fumo(q,[0,.2,0],rn(2,4),s*.2,s*.6,[.12,.1,.09],.6)});this.depois(T,()=>{this.abalo=1.8;this.clarao=.7;for(let i=0;i<5;i++)this.explosao([x+rn(-1,1)*s*.4,y,z+rn(-1,1)*s*.4],s*.4);this.onda([x,y+.3,z],2,s*4,[1.5,1,.6],1);this.acender([x,y+2,z],14*s,[1,.5,.2],3);cb&&cb()})}
 orbital(p,s){const [x,y,z]=p;for(let k=0;k<26;k++)this.depois(k*.03,()=>{for(let i=0;i<14;i++)this.brilho([x+rn(-.06,.06)*s,y+i*s*1.1,z+rn(-.06,.06)*s],s*.75,[.35,.8,1],.16,1.6)});this.acender([x,y+2,z],8*s,[.4,.8,1],1);this.depois(.5,()=>this.explosao(p,s*.9))}
 festa(p){for(let k=0;k<40;k++)this.depois(k*.22,()=>{const q=[p[0]+rn(-30,30),p[1]+rn(14,26),p[2]+rn(-20,20)],c=[[4,1,.6],[1,3,1.4],[1,1.8,4],[4,3,.8],[3.4,1,3.4]][R()*5|0];this.brilho(q,4,c,.4,.6);for(let i=0;i<46;i++){const a=R()*6.28,b=Math.acos(rn(-1,1)),v=rn(6,9);this.faisca(q,[Math.sin(b)*Math.cos(a)*v,Math.cos(b)*v,Math.sin(b)*Math.sin(a)*v],rn(1,1.8),.2,c,-3.5)}})}
 passo(dt,u){this.t+=dt;const t=this.t;if(this.fila.length){const p=this.fila.filter(f=>f[0]<=t);if(p.length){this.fila=this.fila.filter(f=>f[0]>t);for(const f of p)f[1]()}}
  this.luz=this.luz.filter(l=>t-l.t<l.l);const ls=this.luz.slice(-8);for(let i=0;i<8;i++){const l=ls[i];if(l){const k=1-(t-l.t)/l.l;u.uLuz.value[i].set(l.p[0],l.p[1],l.p[2],l.i*k*k);u.uLuzC.value[i].set(...l.c)}else u.uLuz.value[i].w=0}
  this.abalo=Math.max(0,this.abalo-dt*.9);this.clarao=Math.max(0,this.clarao-dt*1.3);this.ad.sync(t);this.al.sync(t)}
}
