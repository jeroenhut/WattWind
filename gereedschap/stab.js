const F=w.flow,r=w.stage.r;const out=[];
const meet=()=>{const W=F.u.width,H=F.u.height,b=new Uint16Array(W*H*4);r.readRenderTargetPixels(F.u,0,0,W,H,b);const h=x=>{const s=x&32768?-1:1,e=(x>>10)&31,f=x&1023;return e==0?s*f*2**-24:e==31?(f?NaN:s*Infinity):s*(1+f/1024)*2**(e-15)};
 const N=F.N,TX=F.g.uTX.value;let mx=0,nan=0,up=0,nu=0,dn=0,nd=0;for(let k=0;k<N[2];k++)for(let j=0;j<N[1];j++)for(let i=0;i<N[0];i++){const x=(k%TX)*N[0]+i,y=((k/TX)|0)*N[1]+j,o=(y*W+x)*4,a=h(b[o]),c=h(b[o+1]),d=h(b[o+2]);const m=Math.hypot(a,c,d);if(!isFinite(m)){nan++;continue}if(m>mx)mx=m;if(i==N[0]-8){up+=a;nu++}if(i==(N[0]*.35|0)){dn+=a;nd++}}
 return [F.t,+mx.toFixed(2),nan,+(up/nu).toFixed(3),+(dn/nd).toFixed(3)]};
w.stage.teken=()=>{};for(let s=0;s<=STAPPEN;s++){w.stap(1/60);if(s%ELKE==0)out.push(meet())}return out;
