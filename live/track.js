// Звук -> положение рта, 25 раз в секунду. Всё считается на устройстве.
export function track(x, rate, M){
  const n16=Math.floor(x.length*16000/rate), y=new Float32Array(n16);
  for(let i=0;i<n16;i++){ const p=i*rate/16000, a=Math.floor(p), f=p-a; y[i]=x[a]*(1-f)+(x[a+1]??x[a])*f; }
  let s=0,c=0; for(const v of y) if(Math.abs(v)>.02){ s+=v*v; c++; }
  const N=Math.ceil(n16/640)+8, open=new Float32Array(N), wide=new Float32Array(N); if(c<800) return {open,wide,N};
  const g=.1/Math.sqrt(s/c); for(let i=0;i<n16;i++) y[i]*=g;
  const nf=M.nf, F=[], re=new Float64Array(nf), im=new Float64Array(nf);
  for(let i=0;i<N;i++){ const o=Math.floor((i+.5)*640)-nf/2;
    for(let k=0;k<nf;k++){ re[k]=(y[o+k]||0)*(.5-.5*Math.cos(2*Math.PI*k/(nf-1))); im[k]=0; }
    fft(re,im); F.push(M.fb.map((b,j)=>{ let e=0; for(let k=0;k<=nf/2;k++) if(b[k]) e+=b[k]*(re[k]*re[k]+im[k]*im[k]); return (Math.log(e+.01)-M.m[j])/M.s[j]; })); }
  const hid=M.b1.length, o=[], w=[], v=[];
  for(let i=0;i<N;i++){ const h=M.b1.slice(); let q=0;
    for(let k=-M.ctx;k<=M.ctx;k++) for(const f of F[Math.min(N-1,Math.max(0,i+k))]){ const r=M.w1[q++]; for(let j=0;j<hid;j++) h[j]+=f*r[j]; }
    let a=M.b2[0], b=M.b2[1]; for(let j=0;j<hid;j++){ const t=Math.tanh(h[j]); a+=t*M.w2[j][0]; b+=t*M.w2[j][1]; } o.push(a); w.push(b);
    let m=0; for(let k=i*640;k<(i+1)*640;k++) m=Math.max(m,Math.abs(y[k]||0)); v.push(m>.02?1:0); }
  const v3=v.map((_,i)=>Math.min(1,(v[i-1]||0)+v[i]+(v[i+1]||0))), O=G(o,.6), Wd=G(w,3), V=G(v3,.8);
  for(let i=0;i<N;i++){ open[i]=Math.min(.8,Math.max(0,O[i]*1.1-.02))*V[i]; wide[i]=Math.min(M.q[3],Math.max(M.q[0],Wd[i]*.012)); }
  return {open,wide,N};
}
function G(a,s){ const r=Math.floor(4*s+.5), k=[]; let t=0; for(let i=-r;i<=r;i++){ const v=Math.exp(-i*i/2/s/s); k.push(v); t+=v; }
  const n=a.length, at=i=>{ while(i<0||i>=n) i=i<0?-1-i:2*n-1-i; return a[i]; }; return a.map((_,i)=>k.reduce((p,v,j)=>p+v*at(i+j-r),0)/t); }
function fft(re,im){ const n=re.length; for(let i=1,j=0;i<n;i++){ let b=n>>1; for(;j&b;b>>=1) j^=b; j^=b; if(i<j){ [re[i],re[j]]=[re[j],re[i]]; [im[i],im[j]]=[im[j],im[i]]; } }
  for(let l=2;l<=n;l<<=1){ const a=-2*Math.PI/l; for(let i=0;i<n;i+=l) for(let k=0;k<l/2;k++){ const c=Math.cos(a*k), s=Math.sin(a*k), p=i+k, q=p+l/2, x=re[q]*c-im[q]*s, y=re[q]*s+im[q]*c; re[q]=re[p]-x; im[q]=im[p]-y; re[p]+=x; im[p]+=y; } } }
