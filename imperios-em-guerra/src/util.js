export const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
export function RNG(s){let a=(s>>>0)||1;const r=()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296};r.int=n=>Math.floor(r()*n);r.pick=a=>a[Math.floor(r()*a.length)];r.estado=()=>a;return r}
export const hex=c=>'#'+c.map(v=>clamp(Math.round(v),0,255).toString(16).padStart(2,'0')).join('');
export const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
export function hsl(h,s,l){const f=n=>{const k=(n+h*12)%12;return 255*(l-s*Math.min(l,1-l)*Math.max(-1,Math.min(k-3,9-k,1)))};return[f(0),f(8),f(4)]}
export function ruido(seed){const p=new Float32Array(65536),r=RNG(seed);for(let i=0;i<65536;i++)p[i]=r();
 const v=(x,y)=>{const xi=Math.floor(x),yi=Math.floor(y);let u=x-xi,w=y-yi;u=u*u*(3-2*u);w=w*w*(3-2*w);const a=xi&255,b=(xi+1)&255,c=(yi&255)<<8,d=((yi+1)&255)<<8;return lerp(lerp(p[a|c],p[b|c],u),lerp(p[a|d],p[b|d],u),w)};
 v.fbm=(x,y,o=5)=>{let s=0,a=.5,t=0;for(let i=0;i<o;i++){s+=a*v(x,y);t+=a;x=x*2.03+17.1;y=y*2.03+9.7;a*=.5}return s/t};return v}
export function b64(u8){let s='';for(let i=0;i<u8.length;i+=32768)s+=String.fromCharCode.apply(null,u8.subarray(i,i+32768));return btoa(s)}
export function deb64(s){const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u}
// RLE de Uint16 -> Uint16Array [valor, repetições]
export function rle(a){const o=[];let v=a[0],n=0;for(let i=0;i<a.length;i++){if(a[i]===v&&n<65535)n++;else{o.push(v,n);v=a[i];n=1}}o.push(v,n);return Uint16Array.from(o)}
export function derle(r,out){let p=0;for(let i=0;i<r.length;i+=2){out.fill(r[i],p,p+r[i+1]);p+=r[i+1]}return out}
