/* ActionDrum 자동 채보 엔진 — 소리 특징 → 작은 신경망 → 타격 → 박자 맞추기 → 악보
   웹 워커로도, 테스트용 Node 모듈로도 쓴다. 소리는 어디에도 보내거나 저장하지 않는다.
   신경망은 CC0(자유 이용) 드럼 샘플로 만든 합성 연주로 직접 학습했다. */
'use strict';
const DAI=(()=>{
const SR=44100,NF=2048,HOP=441,NB=72,FPS=SR/HOP,CLS=['BD','SD','HH','TT','CR','RD'],LAG=.0068;
/* ---- 1. 특징: 10ms마다 로그 간격 72대역의 크기 ---- */
const FB=(()=>{const lo=30,hi=16000,c=[],fb=[];for(let i=0;i<NB+2;i++)c.push(lo*Math.pow(hi/lo,i/(NB+1))*NF/SR);
  for(let i=1;i<=NB;i++){let a=c[i-1],m=c[i],b=c[i+1];if(b-a<2){a=m-1;b=m+1}const s=Math.max(1,Math.ceil(a)),e=Math.min(NF/2,Math.floor(b)),w=[];let t=0;
    for(let k=s;k<=e;k++){const v=Math.max(0,k<=m?(k-a)/(m-a):(b-k)/(b-m));w.push(v);t+=v}fb.push([s,Float32Array.from(w,x=>x/(t||1))])}return fb})();
const BHZ=Array.from({length:NB},(_,i)=>30*Math.pow(16000/30,(i+1)/(NB+1)));
const WIN=new Float32Array(NF),COS=new Float32Array(NF/2),SIN=new Float32Array(NF/2),REV=new Uint16Array(NF),re=new Float32Array(NF),im=new Float32Array(NF);
for(let i=0;i<NF;i++){WIN[i]=.5-.5*Math.cos(2*Math.PI*i/NF);let r=0,x=i;for(let b=0;b<11;b++){r=r<<1|x&1;x>>=1}REV[i]=r}
for(let i=0;i<NF/2;i++){COS[i]=Math.cos(2*Math.PI*i/NF);SIN[i]=Math.sin(2*Math.PI*i/NF)}
function bands(buf,off,out,o){
  for(let i=0;i<NF;i++){const j=REV[i];re[j]=(buf[off+i]||0)*WIN[i];im[j]=0}
  for(let s=2;s<=NF;s<<=1){const h=s>>1,st=NF/s;for(let i=0;i<NF;i+=s)for(let k=0,t=0;k<h;k++,t+=st){const a=i+k,b=a+h,c=COS[t],d=SIN[t],xr=re[b]*c+im[b]*d,xi=im[b]*c-re[b]*d;re[b]=re[a]-xr;im[b]=im[a]-xi;re[a]+=xr;im[a]+=xi}}
  for(let b=0;b<NB;b++){const s=FB[b][0],w=FB[b][1];let v=0;for(let k=0;k<w.length;k++){const x=re[s+k],y=im[s+k];v+=w[k]*Math.sqrt(x*x+y*y)}out[o+b]=v}}
/* 44.1kHz 모노 소리 전체 → 특징. 0초가 첫 프레임의 가운데가 되도록 앞을 반 창만큼 비운다 */
function featOf(x,prog){const T=Math.floor(x.length/HOP),F=new Float32Array(T*NB),p=new Float32Array(NF);
  for(let t=0;t<T;t++){const s=t*HOP-NF/2;for(let i=0;i<NF;i++){const j=s+i;p[i]=j>=0&&j<x.length?x[j]:0}bands(p,0,F,t*NB);if(prog&&!(t%2000))prog(t/T)}return F}
/* ---- 2. 신경망 (작은 합성곱망, 가중치 int16) ---- */
let NET=null;
function loadNet(ab){const dv=new DataView(ab),n=dv.getUint32(0,true),h=JSON.parse(new TextDecoder().decode(new Uint8Array(ab,4,n)));let o=4+n;o+=o%2;const w={};
  for(const t of h.tensors){const q=new Int16Array(ab,o,t.n),f=new Float32Array(t.n);for(let i=0;i<t.n;i++)f[i]=q[i]*t.s;w[t.k]=f;o+=t.n*2}NET={...h,w};return NET}
/* 시간축은 [시간][주파수][채널] 순서. k×k 합성곱을 '주변 값 모으기 → 내적'으로 계산 */
function conv2(x,T,F,Ci,Co,W,B,st){const Fo=Math.ceil(F/st),y=new Float32Array(T*Fo*Co),P=9*Ci,p=new Float32Array(P),R=F*Ci;
  for(let t=0;t<T;t++)for(let f=0;f<Fo;f++){let n=0;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const tt=t+i,ff=f*st+j;
      if(tt<0||tt>=T||ff<0||ff>=F){for(let c=0;c<Ci;c++)p[n++]=0}else{const b=tt*R+ff*Ci;for(let c=0;c<Ci;c++)p[n++]=x[b+c]}}
    const oo=(t*Fo+f)*Co;for(let c=0,w=0;c<Co;c++){let s=B[c];for(let k=0;k<P;k++)s+=p[k]*W[w++];y[oo+c]=s>0?s:0}}return y}
function forward(x,T){const {w,c,h,dil}=NET;let y=new Float32Array(T*NB);
  for(let t=0;t<T;t++)for(let b=0;b<NB;b++)y[t*NB+b]=x[t*NB+b]*w.ig[b]+w.ib[b];
  y=conv2(y,T,72,1,c,w.w1,w.b1,1);y=conv2(y,T,72,c,2*c,w.w2,w.b2,2);y=conv2(y,T,36,2*c,2*c,w.w3,w.b3,2);
  const D=18*2*c;let z=new Float32Array(T*h);
  for(let t=0;t<T;t++)for(let i=0,k=0;i<h;i++){let s=w.bf[i];const b=t*D;for(let j=0;j<D;j++)s+=y[b+j]*w.wf[k++];z[t*h+i]=s>0?s:0}
  for(let l=0;l<dil.length;l++){const d=dil[l],W=w['wt'+l],B=w['bt'+l],n=new Float32Array(T*h),p=new Float32Array(3*h);
    for(let t=0;t<T;t++){for(let i=0;i<3;i++){const tt=t+(i-1)*d;if(tt<0||tt>=T)p.fill(0,i*h,i*h+h);else p.set(z.subarray(tt*h,tt*h+h),i*h)}
      for(let i=0,k=0;i<h;i++){let s=B[i];for(let j=0;j<3*h;j++)s+=p[j]*W[k++];n[t*h+i]=z[t*h+i]+(s>0?s:0)}}z=n}
  const o=new Float32Array(T*6);for(let t=0;t<T;t++)for(let i=0,k=0;i<6;i++){let s=w.bo[i];for(let j=0;j<h;j++)s+=z[t*h+j]*w.wo[k++];o[t*6+i]=1/(1+Math.exp(-s))}return o}
/* 긴 곡은 토막으로 나누어 계산하고, 앞뒤로 겹쳐 이음매가 생기지 않게 한다. 크기 기준은 주변 평균 */
function activations(F,prog){const T=F.length/NB,P=new Float32Array(T*6),N=1000,PAD=80,m=new Float64Array(T+1);
  for(let t=0;t<T;t++){let s=0;for(let b=0;b<NB;b++)s+=F[t*NB+b];m[t+1]=m[t]+s/NB}
  const all=m[T]/T;
  for(let a=0;a<T;a+=N){const s=Math.max(0,a-PAD),e=Math.min(T,a+N+PAD),ws=Math.max(0,a-500),we=Math.min(T,a+N+500),g=Math.max((m[we]-m[ws])/(we-ws),all*.25)+1e-9,x=new Float32Array((e-s)*NB);
    for(let i=0;i<x.length;i++)x[i]=Math.log10(1+30*F[s*NB+i]/g);
    const o=forward(x,e-s);P.set(o.subarray((a-s)*6,(Math.min(T,a+N)-s)*6),a*6);if(prog)prog(Math.min(1,(a+N)/T))}return P}
/* ---- 3. 타격 고르기 ---- */
function picks(P,th,w=3){const T=P.length/6,ev=[];
  for(let c=0;c<6;c++){let last=-99;for(let t=0;t<T;t++){const v=P[t*6+c];if(v<th[c]||t-last<=w)continue;let ok=true;for(let i=Math.max(0,t-w);i<=Math.min(T-1,t+w);i++)if(P[i*6+c]>v){ok=false;break}
      if(ok){const a=t?P[(t-1)*6+c]:0,b=t<T-1?P[(t+1)*6+c]:0,d=a-2*v+b;ev.push({t:(t+(d<0?Math.max(-.5,Math.min(.5,.5*(a-b)/d)):0))/FPS+LAG,c:CLS[c],p:v,f:t});last=t}}}
  return ev.sort((a,b)=>a.t-b.t)}
/* ---- 4. 박자: 느린 흔들림을 허용하는 박 추적 + 마디 첫 박 고르기 ---- */
const DAI_CFG={pc:98,pw:.62,bk:1.5,tr:.85};
const WO={BD:1,SD:1,HH:.45,RD:.5,CR:.8,TT:.5};
function odf(ev,T){const o=new Float32Array(T+8);for(const e of ev){const c=(e.t-LAG)*FPS,w=WO[e.c]*Math.sqrt(e.p);for(let d=-5;d<=5;d++){const k=Math.round(c)+d;if(k>=0&&k<T)o[k]+=w*Math.exp(-((k-c)**2)/5)}}
  for(let i=0;i<T;i++)o[i]=Math.min(o[i],2.2);return o}
/* 박 길이 per(프레임)에서 벗어날수록 벌점을 주며 가장 그럴듯한 박 위치 열을 찾는다 (동적 계획법) */
function dp(o,T,per,tight){const S=new Float32Array(T),B=new Int32Array(T).fill(-1),lo=Math.round(per*.85),hi=Math.round(per*1.15),pen=new Float32Array(hi+1);
  for(let d=lo;d<=hi;d++)pen[d]=-tight*Math.log(d/per)**2;
  for(let t=0;t<T;t++){let b=0,bi=-1;for(let d=lo;d<=hi&&d<=t;d++){const v=S[t-d]+pen[d];if(v>b){b=v;bi=t-d}}S[t]=o[t]+b;B[t]=bi}
  let e=T-1;for(let t=Math.max(0,T-hi);t<T;t++)if(S[t]>S[e])e=t;const r=[];for(let t=e;t>=0;t=B[t])r.push(t);return {b:r.reverse(),s:S[e]}}
function tempoCands(o,T){const mean=o.reduce((a,x)=>a+x,0)/T,x=o.map(v=>v-mean),ac=new Float32Array(900);
  for(let L=20;L<900;L++){let s=0;for(let i=0;i+L<T;i++)s+=x[i]*x[i+L];ac[L]=s/(T-L)}
  const at=l=>{const i=Math.floor(l),f=l-i;return i+1<900?ac[i]*(1-f)+ac[i+1]*f:0},c=[];
  for(let L=27;L<=110;L+=.25){let s=0;for(const m of [1,2,4,8])if(m*L<898)s+=Math.max(at(m*L-.5),at(m*L),at(m*L+.5))/(m===8?2:1);c.push([L,s*Math.exp(-.5*(Math.log2(L/56)/.75)**2)])}
  c.sort((a,b)=>b[1]-a[1]);const r=[];for(const q of c){if(r.every(p=>Math.abs(p[0]/q[0]-1)>.05))r.push(q);if(r.length>=7)break}
  for(const [L,s] of r.slice(0,3))for(const m of [.5,2])if(L*m>=27&&L*m<=110&&r.every(p=>Math.abs(p[0]/(L*m)-1)>.05))r.push([L*m,s*.5]);return r}
function smooth(b){const n=b.length,r=new Float64Array(n);for(let i=0;i<n;i++){let a=Math.max(0,i-4),e=Math.min(n-1,i+4),m=0,sx=0,sy=0,xx=0,xy=0;for(let j=a;j<=e;j++){m++;sx+=j;sy+=b[j];xx+=j*j;xy+=j*b[j]}const d=m*xx-sx*sx,k=d?(m*xy-sx*sy)/d:0;r[i]=(sy-k*sx)/m+k*i}return r}
/* 타격 시각 → (박 번호 + 박 안의 위치) */
function locate(bt,t){const n=bt.length;let i=0,h=n-1;if(t<bt[0]){const d=bt[1]-bt[0];return (t-bt[0])/d}if(t>=bt[n-1]){const d=bt[n-1]-bt[n-2];return n-1+(t-bt[n-1])/d}
  while(h-i>1){const m=(i+h)>>1;if(bt[m]<=t)i=m;else h=m}return i+(t-bt[i])/(bt[i+1]-bt[i])}
function fitGrid(ev,bt,div){let s=0,w=0;const d=(bt[bt.length-1]-bt[0])/(bt.length-1);for(const e of ev){const x=locate(bt,e.t)*div,r=Math.abs(x-Math.round(x))/div*d,k=e.p*(e.c==='HH'||e.c==='RD'?.6:1);s+=k*Math.exp(-((r/.022)**2));w+=k}return s/(w||1)}
/* 박 안에서 타격이 어디에 몰리는지로 셋잇단(셔플·12/8)인지 본다 */
function isTriplet(ev,bt){let a=0,b=0;for(const e of ev){const x=locate(bt,e.t),f=x-Math.floor(x);if(f<.12||f>.88||Math.abs(f-.5)<.06)continue;const t=Math.min(Math.abs(f-1/3),Math.abs(f-2/3)),q=Math.min(Math.abs(f-.25),Math.abs(f-.75));if(t<q)a+=e.p;else b+=e.p}return a>1.6*b&&a>.12*ev.length*.6}
function meter(ev,bt,beats){const n=bt.length,K=new Float32Array(n),S=new Float32Array(n),C=new Float32Array(n);
  for(const e of ev){const x=locate(bt,e.t),i=Math.round(x);if(i<0||i>=n||Math.abs(x-i)>.13)continue;if(e.c==='BD')K[i]=Math.max(K[i],e.p);if(e.c==='SD')S[i]=Math.max(S[i],e.p);if(e.c==='CR')C[i]=Math.max(C[i],e.p)}
  const sc=new Array(beats).fill(0);for(let i=0;i<n;i++)for(let p=0;p<beats;p++){const r=(((i-p)%beats)+beats)%beats;
    if(r===0)sc[p]+=K[i]*1-S[i]*1+C[i]*2.2;else if(beats===4)sc[p]+=r===2?K[i]*.45-S[i]*.55:S[i]*.7-K[i]*.3;else sc[p]+=S[i]*.4-K[i]*.25}
  let p=0;for(let i=1;i<beats;i++)if(sc[i]>sc[p])p=i;const sum=K.reduce((a,x)=>a+x,0)+S.reduce((a,x)=>a+x,0)+1e-6;return {p,q:sc[p]/sum}}
/* opt.per: 사용자가 정한 박 길이(초), opt.beats: 마디의 박 수(기본 4) */
function track(ev,dur,opt={}){const T=Math.ceil(dur*FPS)+4;if(ev.length<8)return null;const o=odf(ev,T),beats=opt.beats||4;let best=null;
  const sna=ev.filter(e=>e.c==='SD'&&e.p>.45).map(e=>e.t),C=DAI_CFG;const cd=opt.per?[[opt.per*FPS,1]]:tempoCands(o,T),top=cd[0][1];
  for(const [per,ac] of cd){const r=dp(o,T,per,opt.per?60:45);if(r.b.length<4)continue;const bt=smooth(r.b).map(x=>x/FPS+LAG),P=(bt[bt.length-1]-bt[0])/(bt.length-1),bpm=60/P;
    const tri=isTriplet(ev,bt),g=Math.max(fitGrid(ev,bt,4),tri?fitGrid(ev,bt,3)*.98:0),m=meter(ev,bt,beats);let on=0;for(const t of r.b)on+=Math.min(1,o[t]);on/=r.b.length;
    /* 스네어는 보통 두 박마다(2·4박) 온다. 간격이 네 박이면 두 배로, 한 박이면 절반으로 잘못 읽었을 가능성이 크다 */
    let s2=0,sn=0;for(let i=1;i<sna.length;i++){const d=(sna[i]-sna[i-1])/P;if(d>.8&&d<9){sn++;if(Math.abs(d-2)<.2)s2++}}const back=sn>3?s2/sn:.3;
    const pr=Math.exp(-.5*(Math.log2(bpm/C.pc)/C.pw)**2),sc=g*g*(.35+on)*(.45+Math.max(0,m.q))*pr*Math.pow(Math.max(.05,ac/top),.35)*(1+C.bk*back)*(tri?C.tr:1);
    if(!best||sc>best.sc)best={sc,bt:[...bt],per:P,bpm,tri,p:m.p,g,on,q:m.q}}return best}
/* ---- 5. 악보로 옮기기 ---- */
/* 탐 높이: 타격 직후 새로 커진 60~420Hz 대역 가운데 가장 큰 곳 */
function tomLane(F,f){const T=F.length/NB;let b=0,m=-1;for(let i=0;i<NB;i++){const h=BHZ[i];if(h<60||h>420)continue;let a=0,p=0;for(let k=1;k<=5;k++)a+=F[Math.min(T-1,f+k)*NB+i];for(let k=3;k<=6;k++)p+=F[Math.max(0,f-k)*NB+i];const d=a/5-p/4;if(d>m){m=d;b=h}}return b>160?'T1':b>108?'T2':'FT'}
/* 드럼은 같은 리듬을 되풀이하므로, 비슷한 마디끼리 투표해 한 번만 튀어나온 음은 빼고 빠진 음은 채운다.
   값은 MDB Drums(평가 전용, 재즈 제외 18곡)를 반으로 나눠 한쪽에서 고르고 다른 쪽에서 확인했다 */
const CY={win:24,top:8,own:1.4,pow:6,min:.45,snap:.45,offH:.15,sdw:.22,crw:.3,tto:.2,sw:2.5,stdy:.2,fg:.2,fn:.7,th:{BD:.8,SD:.98,HC:.72,CR:1,TT:.95}},LN=['BD','SD','HC','CR','TT'],LW={BD:1,SD:1,HC:.45,CR:0,TT:.5};
function compose(cand,th,tr,opt={},F){const tri=opt.tri??tr.tri,beats=opt.beats||4,sig=opt.sig||(tri?[beats*3,8]:[beats,4]),div=tri?6:4,sp=beats*div,p=tr.p+(opt.shift||0)/div,bt=tr.bt,C=CY,cell=new Map();
  let lo=1e9,hi=-1e9;for(const e of cand){const x=locate(bt,e.t)-p,g=tri?2:1,s=Math.round(x*div/g)*g,k=e.p/th[CLS.indexOf(e.c)],c=e.c==='HH'||e.c==='RD'?'HC':e.c,o=cell.get(s+c)||{s,c,k:0,h:0,r:0,f:e.f};
    if(k>o.k){o.k=k;o.f=e.f}if(e.c==='HH')o.h=Math.max(o.h,k);if(e.c==='RD')o.r=Math.max(o.r,k);cell.set(s+c,o);if(k>=1){lo=Math.min(lo,s);hi=Math.max(hi,s)}}
  if(hi<lo)return null;const b0=Math.floor((lo+1)/sp),nb=Math.min(opt.max||999,Math.floor(hi/sp)-b0+1),V=Array.from({length:nb},()=>Object.fromEntries(LN.map(c=>[c,new Float32Array(sp)]))),fr=new Map();
  for(const o of cell.values()){let s=o.s-b0*sp;if(s===-1&&o.k>=1)s=0;const b=Math.floor(s/sp);if(s<0||b>=nb)continue;const q=s%sp,v=Math.min(1.4,o.k);if(v>V[b][o.c][q]){V[b][o.c][q]=v;if(o.c==='TT')fr.set(s,o.f)}}
  /* 비슷한 마디 찾기 → 그 마디들과의 가중 평균 */
  const norm=V.map(v=>{let s=0;for(const c in LW)for(const x of v[c])s+=LW[c]*x*x;return Math.sqrt(s)+1e-6}),sim=(a,b)=>{let s=0;for(const c in LW)if(LW[c]){const x=V[a][c],y=V[b][c];for(let i=0;i<sp;i++)s+=LW[c]*x[i]*y[i]}return s/norm[a]/norm[b]};
  const post=V.map((v,a)=>{const L=[];for(let b=Math.max(0,a-C.win);b<=Math.min(nb-1,a+C.win);b++)if(b!==a){const s=sim(a,b);if(s>C.min)L.push([s*(1-.004*Math.abs(a-b)),b])}
    const N=L.sort((x,y)=>y[0]-x[0]).slice(0,C.top).map(([s,b])=>[Math.pow(s,C.pow),b]),w=N.reduce((s,n)=>s+n[0],C.own);
    return Object.fromEntries(LN.map(c=>[c,v[c].map((x,i)=>N.reduce((s,n)=>s+n[0]*V[n[1]][c][i],C.own*x)/w)]))});
  /* 스네어가 주로 2·4박에 오는 곡이면 다른 자리의 스네어는 더 확실할 때만 적는다 */
  const back=i=>i%div===0&&(beats===3?i>0:(i/div)%2===1);let sb=0,sa=0;for(const v of post)v.SD.forEach((x,i)=>{if(x>=C.th.SD){sa++;if(back(i))sb++}});const steady=sa>0&&sb/sa>=C.stdy,ts=steady?C.th.SD:.85,busy=v=>v.HC.reduce((a,x)=>a+(x>.6?1:0),0)>=beats;
  const bars=V.map((v,b)=>{const u=post[b],r=[],tt=C.th.TT+(busy(u)?C.tto:0);for(let i=0;i<sp;i++){const odd=tri?i%6===2:i%2===1,cr=v.CR[i]+(i?-C.crw-(v.BD[i]<.6&&v.SD[i]<.6?.3:0):C.crw)>=C.th.CR&&v.CR[i]>.7;
      if(u.BD[i]>=C.th.BD)r.push([i,'BD']);if(u.SD[i]-(steady&&!back(i)?C.sdw:0)>=ts)r.push([i,'SD']);if(cr)r.push([i,'CR']);else if(u.HC[i]-(odd?C.offH:0)>=C.th.HC)r.push([i,'HC']);if(v.TT[i]>=tt)r.push([i,'TT'])}return r});
  /* 8분으로 고르게 치는 하이햇이면 작게 들린 빈칸도 채운다 */
  bars.forEach((b,i)=>{const G=[];for(let q=0;q<sp;q++)if(tri?q%6===0||q%6===4:q%2===0)G.push(q);const h=G.filter(q=>b.some(n=>n[0]===q&&(n[1]==='HC'||n[1]==='CR')));
    if(h.length>=G.length*C.fn&&h.length<G.length&&!b.some(n=>n[1]==='TT'))for(const q of G)if(!h.includes(q)&&post[i].HC[q]>=C.fg)b.push([q,'HC']);b.sort((x,y)=>x[0]-y[0]||LN.indexOf(x[1])-LN.indexOf(y[1]))});
  /* 자주 나오는 마디와 몇 음만 애매하게 다르면 그 모양을 따른다 */
  const own=n=>n[1]==='CR'||n[1]==='TT',key=b=>JSON.stringify(b.filter(n=>!own(n)));
  for(let it=0;it<2;it++){const cnt=new Map();for(const b of bars)cnt.set(key(b),(cnt.get(key(b))||0)+1);
    bars.forEach((b,i)=>{if(b.some(n=>n[1]==='TT'))return;const k=key(b),me=cnt.get(k)||0,A=new Set(JSON.parse(k).map(String));let best=null;
      for(let j=Math.max(0,i-C.win);j<=Math.min(nb-1,i+C.win);j++){const kj=key(bars[j]),cj=cnt.get(kj)||0;if(kj===k||cj<=me||cj<2)continue;const B=new Set(JSON.parse(kj).map(String));let cost=-.03*Math.min(6,cj-me);
        for(const x of A)if(!B.has(x)){const [q,c]=x.split(',');cost+=Math.max(0,post[i][c][q]-C.th[c]+.12)}for(const x of B)if(!A.has(x)){const [q,c]=x.split(',');cost+=Math.max(0,C.th[c]-post[i][c][q]+.02)}
        if(cost<C.snap&&(!best||cost<best[0]))best=[cost,kj]}
      if(best){const cr=b.filter(own);bars[i]=[...JSON.parse(best[1]).filter(n=>!(n[1]==='HC'&&cr.some(m=>m[0]===n[0]))),...cr]}})}
  /* 하이햇·라이드는 같은 손이므로 한 구간에 하나만. 바꿀 때마다 벌점을 주어 마디마다 오락가락하지 않게 한다 */
  const hr=V.map(()=>[0,0]);for(const o of cell.values())if(o.c==='HC'&&o.k>=.6){const b=Math.floor((o.s-b0*sp)/sp);if(b>=0&&b<nb){hr[b][0]+=Math.min(1.3,o.h);hr[b][1]+=Math.min(1.3,o.r)}}
  let a=0,z=0;const bk=hr.map(([h,r])=>{const n=h+r||1,g=2*Math.min(1,n/4)/n,A=Math.max(a,z-C.sw),Z=Math.max(z,a-C.sw),m=[a>=z-C.sw,z>=a-C.sw];a=A+h*g;z=Z+r*g;return m}),lane=Array(nb);let now=a>=z?0:1;for(let i=nb-1;i>=0;i--){lane[i]=opt.cy||(now?'RD':'HH');if(!bk[i][now])now=1-now}
  const cnt={},out=bars.map((b,i)=>b.map(([q,c])=>{const id=c==='HC'?lane[i]:c==='TT'?(F?tomLane(F,fr.get(i*sp+q)):'T2'):c;cnt[id]=(cnt[id]||0)+1;return [q,id]}).sort((x,y)=>x[0]-y[0]));
  let cut=0;while(cut<out.length-2&&out[cut].length<2)cut++;while(out.length>cut+1&&!out[out.length-1].length)out.pop(); // 연주 전 잡음 한 번뿐인 마디와 뒤의 빈 마디는 뺀다
  out.splice(0,cut);if(!out.some(b=>b.length))return null;
  const tAt=x=>{const i=Math.floor(x),l=bt.length;if(i<0)return bt[0]+x*(bt[1]-bt[0]);if(i>=l-1)return bt[l-1]+(x-l+1)*(bt[l-1]-bt[l-2]);return bt[i]+(x-i)*(bt[i+1]-bt[i])};
  return {sig,bars:out,cnt,times:Array.from({length:out.length+1},(_,b)=>+tAt((b+b0+cut)*beats+p).toFixed(3)),bpm:Math.round(tr.bpm*10)/10}}
/* 후보 타격 전체 → 악보. sens 1(적게)~3(많이), mul: 박 길이 두 배/절반 */
function make(cand,dur,opt={},F){const k=[1.35,1,.72][(opt.sens||2)-1],th=NET.th.map(x=>Math.min(.95,x*k)),strong=cand.filter(e=>e.p>=th[CLS.indexOf(e.c)]);
  if(strong.length<8)return {err:'드럼 소리를 거의 찾지 못했습니다'};const o={...opt,beats:opt.beats||4};const tr=track(strong,dur,o);if(!tr)return {err:'박자를 찾지 못했습니다'};
  const s=compose(cand,th,tr,o,F);return s?{...s,per:tr.per,tri:o.tri??tr.tri,conf:tr.g}:{err:'악보로 옮길 타격이 없습니다'}}
/* 후보 타격: 심벌은 약한 것까지 넓게 남겨 두고 악보로 옮길 때 고른다 */
const candidates=P=>picks(P,NET.th.map((x,i)=>x*(CLS[i]==='HH'||CLS[i]==='RD'?.15:.45)));
return {candidates,cy:CY,cfg:DAI_CFG,make,compose,tomLane,track,locate,odf,LAG,SR,NF,HOP,NB,FPS,CLS,BHZ,bands,featOf,loadNet,forward,activations,picks,get net(){return NET}}})();
if(typeof module!=='undefined')module.exports=DAI;
/* ---- 6. 웹 워커: 소리 조각을 받아 바로 특징으로 바꾸고, 원래 소리는 버린다 ---- */
if(typeof importScripts==='function'&&typeof document==='undefined'){
  let q=new Float32Array(1<<17),len=0,fr=[],cand=null,F=null,dur=0;
  const push=x=>{if(len+x.length>q.length){const n=new Float32Array((len+x.length)*2);n.set(q.subarray(0,len));q=n}q.set(x,len);len+=x.length;let o=0;
    while(len-o>=DAI.NF){const f=new Float32Array(DAI.NB);DAI.bands(q,o,f,0);fr.push(f);o+=DAI.HOP}if(o){q.copyWithin(0,o,len);len-=o}};
  const vt=(map,t)=>{if(!map||!map.length)return t;let a=map[0],lo=0,hi=map.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(map[m][0]<=t)lo=m;else hi=m-1}a=map[lo];return t+a[1]};
  const model=async u=>{if(DAI.net)return;try{const r=await fetch(u);if(!r.ok)throw 0;DAI.loadNet(await r.arrayBuffer())}catch(e){throw new Error('채보 모델을 받지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요')}};
  onmessage=async({data:m})=>{try{
    if(m.cmd==='start'){len=DAI.NF/2;q.fill(0,0,len);fr=[];cand=null;F=null}
    if(m.cmd==='pcm')push(m.x);
    if(m.cmd==='load'){await model(m.model);postMessage({t:'loaded'})}
    if(m.cmd==='finish'){await model(m.model);
      push(new Float32Array(DAI.NF));F=new Float32Array(fr.length*DAI.NB);fr.forEach((f,i)=>F.set(f,i*DAI.NB));fr=[];
      const P=DAI.activations(F,p=>postMessage({t:'prog',p}));cand=DAI.candidates(P);
      cand.forEach(e=>e.t=vt(m.map,e.t));cand.sort((a,b)=>a.t-b.t);dur=cand.length?cand[cand.length-1].t+1:0;postMessage({t:'ready',n:cand.length})}
    if(m.cmd==='compose')postMessage({t:'score',id:m.id,r:DAI.make(cand||[],dur,m.opt,F)});
  }catch(e){postMessage({t:'err',m:e.message||String(e)})}}}
