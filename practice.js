/* ActionDrum 연습 화면 — 영상과 악보를 나란히 보며 따라 치기
   편집용 악보(doc)는 건드리지 않고, 그 자리에서 읽기 쉬운 악보를 만들어 보여 준다.
   index.html의 전역 함수(doc, YS, start, rhythmPlan …)를 함께 쓴다. */
'use strict';
const P={on:false,level:'easy',rate:1,loop:0,range:null,src:'vid',hide:new Set(),big:false,score:false,at:0,M:null,key:'',raf:0,pre:null,row:-1,touch:0,help:true};
const PKEY='drum-studio.prac',HANDS=new Set(['CR','HH','RD','T1','T2','SD','FT']),TOMS=new Set(['T1','T2','FT']),HATS=new Set(['HH','RD']);
try{const d=JSON.parse(localStorage.getItem(PKEY)||'{}');if(d.level==='full')P.level='full';P.big=!!d.big;if(d.help===false)P.help=false}catch(e){}
const pKeep=()=>{try{localStorage.setItem(PKEY,JSON.stringify({level:P.level,big:P.big,help:P.help}))}catch(e){}};

/* ---------- 1. 읽기 쉬운 악보 만들기 ---------- */
/* 12/8로 적힌 빠른 셔플은 가운데 셋잇단을 거의 안 치므로, 4/4 8분음표에 '스윙' 표시로 적는 편이 훨씬 읽기 쉽다 */
function isSwing(d){if(beatLen(d.sig)!==6||d.sig[0]%3)return false;let mid=0,last=0,all=0;for(const b of d.bars)for(const [q] of b){const r=q%6;if(r%2)return false;all++;if(r===2)mid++;if(r===4)last++}return all>0&&d.bpm>=72&&last>mid*2&&mid/all<.2}
const barKey=b=>b.filter(n=>n[1]!=='CR').map(n=>n[0]+n[1]).sort().join();
/* 두 손으로 칠 수 있는 만큼만: 한 번에 손 악기는 둘까지 */
function twoHands(b){const by={};for(const n of b)if(HANDS.has(n[1])&&n[2]!=='f')(by[n[0]]=by[n[0]]||[]).push(n);const drop=new Set();
  for(const q in by){let a=by[q];if(a.length>2){a.filter(n=>HATS.has(n[1])).forEach(n=>drop.add(n));a=a.filter(n=>!drop.has(n));a.slice(2).forEach(n=>drop.add(n))}}
  return b.filter(n=>!drop.has(n))}
/* 쉬운 악보: 실제로 친 자리만 남긴다(음을 옮기지 않으므로 영상과 어긋나지 않는다).
   8분음표보다 잘게 친 음·여리게 친 음을 빼고, 하이햇은 고르게 채운다 */
function easyBars(d,swing){const sp=spOf(d.sig),bl=beatLen(d.sig),comp=bl===6,beats=sp/bl,grid=q=>comp?(swing?q%6===0||q%6===4:q%2===0):q%2===0,off=q=>q%bl!==0,quick=(swing?d.bpm>190:!comp&&d.bpm>156);
  const out=d.bars.map(src=>{let b=[];const seen=new Set();for(const [q,id,a] of src){if(a==='g'||a==='f'||!grid(q)||(id==='CR'&&off(q)&&src.some(n=>n[0]===q&&HATS.has(n[1]))))continue;const k=q+id;if(!seen.has(k)){seen.add(k);b.push(a==='o'||a==='x'?[q,id,a]:[q,id])}}
    const hats=b.filter(n=>HATS.has(n[1])||n[1]==='CR'),lane=(b.find(n=>HATS.has(n[1]))||[])[1],fill=b.some(n=>TOMS.has(n[1]));
    if(lane&&!fill){const on=new Set(hats.map(n=>n[0])),G=[],B=[];for(let q=0;q<sp;q++)if(grid(q)){G.push(q);if(!off(q))B.push(q)}
      const nb=B.filter(q=>on.has(q)).length,no=G.filter(q=>off(q)&&on.has(q)).length,O=G.length-B.length;
      if(nb>=beats*.75){const want=!quick&&no>=O*.5?G:no<=O*.25||quick?B:null;if(want){b=b.filter(n=>!HATS.has(n[1])||want.includes(n[0]));for(const q of want)if(!on.has(q))b.push([q,lane])}}}
    return twoHands(b).sort((x,y)=>x[0]-y[0])});
  /* 자주 나오는 리듬보다 한 음 많은 마디는 그 리듬으로 줄인다. 치지 않은 킥·스네어를 만들지는 않는다 */
  const cnt=new Map();for(const b of out)if(b.length)cnt.set(barKey(b),(cnt.get(barKey(b))||0)+1);
  return out.map((b,i)=>{if(!b.length||b.some(n=>TOMS.has(n[1])))return b;const k=barKey(b),me=cnt.get(k);if(me>2)return b;const A=new Set(k.split(','));let best=null;
    for(const [kk,c] of cnt){if(c<4||kk===k)continue;const B=new Set(kk.split(','));let diff=0;for(const x of A)if(!B.has(x))diff++;for(const x of B)if(!A.has(x))diff+=/HH|RD/.test(x)?1:9;if(diff<=1&&(!best||c>best[1]))best=[kk,c]}
    if(!best)return b;const cr=b.filter(n=>n[1]==='CR');return [...best[0].split(',').map(x=>{const m=x.match(/^(\d+)(\w+)$/);return b.find(n=>n[0]===+m[1]&&n[1]===m[2])||[+m[1],m[2]]}).filter(n=>!(HATS.has(n[1])&&cr.some(c=>c[0]===n[0]))),...cr].sort((x,y)=>x[0]-y[0])})}
/* 되풀이되는 기본 리듬: 크래시는 하이햇 자리로 보고 센다 */
function grooves(M){const g=new Map();let n=0;M.bars.forEach((b,i)=>{if(!b.length)return;n++;if(b.some(x=>TOMS.has(x[1])))return;const lane=(b.find(x=>HATS.has(x[1]))||[])[1],c=lane?b.map(x=>x[1]==='CR'?[x[0],lane]:[x[0],x[1]]):b,k=c.map(x=>x[0]+x[1]).sort().join();const o=g.get(k)||{bars:c,at:[]};o.at.push(i);g.set(k,o)});
  const L=[...g.values()].filter(o=>o.at.length>=3&&o.bars.length>=4).sort((a,b)=>b.at.length-a.at.length).slice(0,3).filter((o,i)=>i===0||o.at.length>=n*.08);
  for(const o of L){o.run=[o.at[0],o.at[0]];for(const a of o.at){let e=a;while(e+1<a+4&&o.at.includes(e+1))e++;if(e-a===2)e--;const cr=r=>M.bars.slice(r[0],r[1]+1).some(b=>b.some(x=>x[1]==='CR'))&&!o.bars.some(x=>x[1]==='CR'),d=(e-a)-(o.run[1]-o.run[0]);if(d>0||(d===0&&cr(o.run)&&!cr([a,e])))o.run=[a,e]} // 버튼과 같은 1·2·4마디 단위
}
  return {L,n}}
function pModel(){const key=JSON.stringify([doc.sig,doc.bars,doc.bpm,P.level]);if(key===P.key&&P.M)return P.M;const swing=isSwing(doc),sp=spOf(doc.sig),bl=beatLen(doc.sig),M={sig:doc.sig,sp,bl,comp:bl===6,swing,vsig:swing?[doc.sig[0]/3,4]:doc.sig};
  M.easy=P.level==='easy';M.bars=M.easy?easyBars(doc,swing):doc.bars;M.vsp=spOf(M.vsig);M.vbl=beatLen(M.vsig);M.fine=M.bars.some(b=>b.some(([q])=>swing?false:q%2));M.g=grooves(M);P.key=key;return P.M=M}
/* 재생에 쓸 악보: 숨긴 악기는 소리도 뺀다 */
const pGroup=id=>TOMS.has(id)?'TT':HATS.has(id)?'HC':id;
const pPlayBars=()=>(P.M||pModel()).bars.map(b=>b.filter(n=>!P.hide.has(pGroup(n[1]))));
const playBars=()=>P.on?pPlayBars():doc.bars;

/* ---------- 2. 한 줄 악보 그리기 ---------- */
/* 원래 칸(0..sp) → 화면 칸. 스윙은 셋잇단의 1·3번째를 8분음표 두 개 자리에 적는다 */
const tripOf=(M,notes)=>new Set(M.swing?notes.filter(n=>[1,2,3].includes(n[0]%6)).map(n=>Math.floor(n[0]/6)):[]);
function vx(M,k,trip){if(!M.swing)return k;const i=Math.floor(k/6),f=(k/6-i);if(trip&&trip.has(i))return i*4+f*4;return i*4+(f<2/3?f*3:2+(f-2/3)*6)}
function pBar(M,notes,bx,st,bw,o={}){const pad=o.pad??12,sw=(bw-pad*2)/M.vsp,X=v=>bx+pad+(v+.5)*sw,at=new Map();let s='';
  const bmY=st-34,L=[],rg=(d,x)=>`<g data-r="${d}">${restG(d,x,st)}</g>`;const count=o.count!==false;
  /* 칸별 음 모으기 */
  const trip=tripOf(M,notes);
  for(const n of notes){const q=n[0];let v=q;if(M.swing){const i=Math.floor(q/6),r=q%6;v=trip.has(i)?i*4+[0,4/3,4/3,4/3,8/3,8/3][r]:i*4+(r>=4?2:0)}const e=at.get(v)||{v,q,n:[]};e.n.push(n);at.set(v,e)}
  if(count){const lab=(v,t,hit,sm)=>{s+=`<text x="${X(v)}" y="${st+76}" font-size="${sm?10.5:12.5}" text-anchor="middle" class="pcnt${hit?' h':''}">${t}</text>`};const has=v=>at.has(v)&&at.get(v).n.some(n=>!P.hide.has(pGroup(n[1])));
    if(M.comp&&!M.swing)for(let i=0;i<M.sp/2;i++)lab(i*2,i+1,has(i*2));else for(let i=0;i<M.vsp/M.vbl;i++){const a=i*M.vbl;lab(a,i+1,has(a));if(trip.has(i)){const tr=v=>[...at.values()].some(e=>Math.abs(e.v-v)<.01&&e.n.some(n=>!P.hide.has(pGroup(n[1]))));lab(a+4/3,'&amp;',tr(a+4/3),1);lab(a+8/3,'a',tr(a+8/3),1)}else if(M.vbl===4){lab(a+2,'&amp;',has(a+2),1);if(has(a+1))lab(a+1,'e',1,1);if(has(a+3))lab(a+3,'a',1,1)}}}
  if(!notes.length)return s+rg(16,bx+bw/2);
  /* 길이 정하기: 셋잇단 박은 따로 그리므로 그 박과 다음 박 머리에서 끊는다 */
  const on=new Set([...at.keys()].filter(v=>!trip.has(Math.floor(v/4+1e-6))||!M.swing)),fake=new Set();for(const i of trip){on.add(i*4);if((i+1)*4<M.vsp&&!at.has((i+1)*4)){on.add((i+1)*4);fake.add((i+1)*4)}}
  const rests=(p,e,L)=>{while(p<e){let d=1;for(const v of M.vbl===6?[6,4,2]:M.vsig[0]%2?[4,2]:[8,4,2])if(v<=e-p&&p%(v===8?8:v===6?6:v===4?(M.vbl===6?6:4):2)===0){d=v;break}L.push({p,d,rest:true});p+=d}};
  const items=[];for(const it of rhythmPlan([...on].sort((a,b)=>a-b),M.vsig)){const i=Math.floor(it.p/4);if(M.swing&&trip.has(i)&&it.p<i*4+4){if(it.p===i*4)for(let j=0;j<3;j++){const v=i*4+[0,4/3,8/3][j],e=[...at.values()].find(z=>Math.abs(z.v-v)<.01);items.push({p:v,d:2,rest:!e,e,trip:i})}continue}if(fake.has(it.p))rests(it.p,it.p+it.d,items);else items.push({...it,e:at.get(it.p)})}
  if(M.easy){const L2=[];for(const it of items){const m=it.rest||it.trip!==undefined?it.d:M.vbl===6?Math.min(it.d,6):M.vbl===4?Math.min(it.d,4-it.p%4):it.d;L2.push({...it,d:m});if(m<it.d)L2.push({p:it.p+m,d:it.d-m,rest:true})}
    items.length=0;for(let i=0;i<L2.length;i++){const it=L2[i];if(!it.rest||it.trip!==undefined){items.push(it);continue}let e=it.p+it.d;while(i+1<L2.length&&L2[i+1].rest&&L2[i+1].trip===undefined)e=L2[++i].p+L2[i].d;rests(it.p,e,items)}}
  const nt=[],dimOf=n=>P.hide.has(pGroup(n.id||n[1]));
  for(const it of items){const x=X(it.p);if(it.rest){s+=rg(it.d,x);continue}
    const its=it.e.n.map(([,id,a])=>({id,a,pos:a==='f'?9:IB[id].pos,xh:IB[id].head==='x'||a==='x'})).sort((a,b)=>b.pos-a.pos),hollow=it.d>=8,dot=[3,6,12,24].includes(it.d);let prev=null,sh=false,ys=[],h='';
    for(const n of its){const side=prev!==null&&prev-n.pos===1&&!sh;sh=side;prev=n.pos;const y=st+n.pos*6,hx=side?x+10:x,dim=P.hide.has(pGroup(n.id));ys.push(y);h+=`<g${dim?' opacity=".16"':''}>`;
      if(n.pos<=-2)h+=`<line x1="${hx-10}" x2="${hx+10}" y1="${st-12}" y2="${st-12}" stroke="var(--staff)"/>`;
      h+=n.xh&&hollow?`<path data-long d="M${hx-6.5} ${y}L${hx} ${y-6}L${hx+6.5} ${y}L${hx} ${y+6}Z" stroke="${FG}" stroke-width="1.8" stroke-linejoin="round" fill="var(--desk)"/>`:n.xh?`<path d="M${hx-5} ${y-5}L${hx+5} ${y+5}M${hx+5} ${y-5}L${hx-5} ${y+5}" stroke="${FG}" stroke-width="2.1" stroke-linecap="round"/>`
        :`<ellipse cx="${hx}" cy="${y}" rx="6.2" ry="4.6" transform="rotate(-22 ${hx} ${y})" ${hollow?`fill="var(--desk)" stroke="${FG}" stroke-width="1.9"`:`fill="${FG}"`}/>`;
      if(dot)h+=dotG(hx+12,y-(n.pos%2===0?6:0));
      if(n.a==='g')h+=`<path d="M${hx-8} ${y-6}Q${hx-12} ${y} ${hx-8} ${y+6}M${hx+8} ${y-6}Q${hx+12} ${y} ${hx+8} ${y+6}" stroke="${FG}" stroke-width="1.4" fill="none"/>`;h+='</g>'}
    const top=Math.min(...ys),low=Math.max(...ys),t={...it,dim:its.every(dimOf),x:x+5.6,low,top,mk:(it.e.n.some(n=>n[2]==='o')?'o':'')+(it.e.n.some(n=>n[2]==='a')?'>':'')};
    L.push(`<g class="pn" data-q="${it.e.q}">${h}</g>`);if(it.d<16)nt.push(t);else if(t.mk)[...t.mk].forEach((m,i)=>{s+=artG(m,x+i*10,top-14)})}
  /* 빔: 한 박(4/4는 8분음표만이면 두 박)씩 묶는다 */
  const gs=[];for(const t of nt){if(t.d>3){gs.push({k:-1,n:[t],solo:1});continue}const k=t.trip!==undefined?'t'+t.trip:Math.floor(t.p/M.vbl),g=gs[gs.length-1];if(g&&g.k===k&&!g.solo)g.n.push(t);else gs.push({k,n:[t]})}
  const pure=g=>!g.solo&&typeof g.k==='number'&&g.n.length===2&&g.n.every((t,i)=>t.d===2&&t.p%4===i*2);
  if(M.vbl===4&&M.vsig[0]%2===0)for(let i=0;i+1<gs.length;i++){const a=gs[i],b=gs[i+1];if(a.k%2===0&&b.k===a.k+1&&pure(a)&&pure(b)){a.n.push(...b.n);gs.splice(i+1,1)}}
  for(const g of gs){const one=g.n.length===1;for(const t of g.n){t.tip=one?Math.max(bmY,t.top-34):bmY;s+=`<line x1="${t.x}" x2="${t.x}" y1="${t.low-1}" y2="${t.tip}" stroke="${FG}" stroke-width="1.5"${t.dim?DIM:''}/>`;[...t.mk].forEach((m,i)=>{s+=artG(m,t.x-3+i*10,Math.min(t.tip-9,st-10))})}
    if(typeof g.k==='string'){const a=g.n[0].x-5,b=g.n[g.n.length-1].x,c=X(+g.k.slice(1)*4+4/3)+3;s+=`<text x="${g.n.length>1?(a+b)/2+3:c}" y="${bmY-5}" font-size="12" font-style="italic" font-weight="700" text-anchor="middle" fill="${FG}">3</text>`}
    if(one){const t=g.n[0];if(t.d<4)for(let f=0;f<(t.d===1?2:1);f++)s+=`<path d="M${t.x} ${t.tip+f*8}q1 7 6 11q3.5 4 1 10" stroke="${FG}" stroke-width="1.8" fill="none"${t.dim?DIM:''}/>`;continue}
    const dm=g.n.every(t=>t.dim)?DIM:'',a=g.n[0].x,b=g.n[g.n.length-1].x;s+=`<rect x="${a-.75}" y="${bmY}" width="${b-a+1.5}" height="4.6" fill="${FG}"${dm}/>`;
    for(let i=0;i<g.n.length;i++){if(g.n[i].d!==1)continue;let j=i;while(j+1<g.n.length&&g.n[j+1].d===1)j++;const y=bmY+7.5;let p=g.n[i].x,q=g.n[j].x;if(i===j){if(i>0){p=q-8}else q=p+8}s+=`<rect x="${p-.75}" y="${y}" width="${q-p+1.5}" height="4.2" fill="${FG}"${dm}/>`;i=j}}
  return s+L.join('')}
const DIM=' opacity=".16"',PG={top:54,h:142,left:54,right:10};
/* 가끔 나오는 탐·크래시는 줄마다 처음 나올 때 음표 위에 이름을 적는다 */
function pNames(M,b,bx,bw,pad,st,x0,named){let h='',end=x0;const sw=(bw-pad*2)/M.vsp;for(const [q,id] of [...M.bars[b]].sort((x,y)=>x[0]-y[0])){if(!(TOMS.has(id)||id==='CR')||named.has(id))continue;named.add(id);const t=IB[id].name,w=t.length*10.5,at=bx+pad+(vx(M,q,tripOf(M,M.bars[b]))+.5)*sw-w/2,x=Math.max(end,at);if(x+w>bx+bw+12||x-at>64){named.delete(id);continue}end=x+w+4;h+=`<text x="${x}" y="${st-39-P.ex}" class="pnm">${t}</text>`}return h}
function pRender(){if(!P.on||!doc)return;const M=pModel(),box=$('#pSheet'),tiny=innerHeight<=640&&innerWidth<innerHeight,scale=P.big?1.45:tiny?.78:1,W=Math.max(260,box.clientWidth)/scale,cols=M.vsp/(M.fine?1:2),slim=W<480,need=M.fine?19:M.comp&&!M.swing?(slim?22:19):slim?(tiny?24:14.5):20;PG.left=slim?46:54;PG.right=slim?4:10;
  const n=M.bars.length;let per=Math.max(1,Math.min(4,Math.floor((W-PG.left-PG.right)/((slim?18:24)+cols*need))));if(per===3)per=2;const pad=slim?9:12,bw=(W-PG.left-PG.right)/per,rows=Math.ceil(n/per),mk=doc.marks||{},tag=Object.keys(mk).length?22:0,out=[];P.trips=M.bars.map(b=>tripOf(M,b));P.ex=P.trips.some(t=>t.size)||M.bars.some(b=>b.some(n=>n[2]==='a'||n[2]==='o'))?15:0;PG.top=54+tag+P.ex;PG.h=142+tag+P.ex;let h=''; // 기호가 있으면 번호·이름 줄을 위로 띄운다

  P.per=per;P.bw=bw;P.pad=pad;P.scale=scale;P.hit=null;
  for(let r=0;r<rows;r++){h='';const y0=0,st=PG.top,k1=Math.min(n,(r+1)*per),x1=PG.left+(k1-r*per)*bw;
    for(let b=r*per;b<k1;b++)h+=`<rect class="pb" data-b="${b}" x="${PG.left+(b-r*per)*bw+1}" y="${y0+4}" width="${bw-2}" height="${PG.h-10}" rx="6"/>`;
    for(let l=0;l<5;l++)h+=`<line x1="${PG.left}" x2="${x1}" y1="${st+l*12}" y2="${st+l*12}" stroke="var(--staff)"/>`;
    h+=`<line x1="${PG.left}" x2="${PG.left}" y1="${st}" y2="${st+48}" stroke="var(--staff)" stroke-width="1.2"/>`;
    const named=new Set(),ids=new Set();for(let b=r*per;b<k1;b++)M.bars[b].forEach(x=>ids.add(x[1]));const lane=ids.has('HH')?'하이햇':ids.has('RD')?'라이드':'';
    for(const [t,y,g] of [[lane,st-2,'HC'],[ids.has('SD')?'스네어':'',st+22,'SD'],[ids.has('BD')?'킥':'',st+46,'BD']])if(t)h+=`<text x="${PG.left-7}" y="${y}" class="plab"${P.hide.has(g)?' opacity=".35"':''}>${t}</text>`;
    for(let b=r*per;b<k1;b++){const bx=PG.left+(b-r*per)*bw,ex=bx+bw;let lx=bx+6;
      if(mk[b]){let c=[...String(mk[b])];const mx=Math.max(1,Math.floor((bw-22)/13));if(c.length>mx)c=[...c.slice(0,Math.max(1,mx-1)),'…'];const t=esc(c.join('')),w=14+c.length*13;h+=`<title>${esc(String(mk[b]))}</title>`;h+=`<rect x="${bx+4}" y="${y0+4}" width="${w}" height="19" rx="3" fill="var(--fg)"/><text x="${bx+4+w/2}" y="${y0+18}" font-size="12" font-weight="700" fill="var(--desk)" text-anchor="middle">${t}</text>`}
      h+=`<text x="${lx}" y="${st-37-P.ex}" class="pno">${b+1}</text>${pNames(M,b,bx,bw,pad,st,lx+8*String(b+1).length+6,named)}<g class="pbar" data-b="${b}">${pBar(M,M.bars[b],bx,st,bw,{pad})}</g><line x1="${ex}" x2="${ex}" y1="${st}" y2="${st+48}" stroke="var(--staff)" stroke-width="1.2"/>`;if(b===n-1)h+=`<rect x="${ex-4}" y="${st}" width="4" height="48" fill="var(--staff)"/>`}
    out.push(`<svg width="${W*scale}" height="${PG.h*scale}" viewBox="0 0 ${W} ${PG.h}" role="img" aria-label="${r*per+1}–${k1}마디" style="contain-intrinsic-size:${W*scale}px ${PG.h*scale}px">${h}</svg>`)}
  box.innerHTML=out.join('')+'<i id="pHead1" style="opacity:0"></i>';
  P.bars=new Map([...box.querySelectorAll('.pb')].map(e=>[+e.dataset.b,e]));P.ons=new Map([...box.querySelectorAll('.pbar')].map(e=>[+e.dataset.b,[...e.querySelectorAll('.pn')].map(x=>[+x.dataset.q,x])]));P.row=-1;P.last=null;
  pTop(M);pLoopUi();pUi()}
/* 읽는 법 그림: 연습 악보와 같은 모양으로, 이 악보에 나오는 것만 */
function pLegend(M){const all=M.bars.flat(),has=f=>all.some(f),fig=(n,b)=>`<figure><svg viewBox="0 0 56 112" width="50" height="100" aria-hidden="true">${[0,1,2,3,4].map(l=>`<line x1="2" x2="54" y1="${42+l*12}" y2="${42+l*12}" stroke="var(--staff)"/>`).join('')}${b}</svg><figcaption>${n}</figcaption></figure>`,L=[],hid=P.hide;P.hide=new Set();
  const one=n=>pBar({sig:[1,4],sp:4,bl:4,vsig:[1,4],vsp:4,vbl:4,easy:true},n,17,42,84,{pad:0,count:false});
  for(const i of INST)if(has(n=>n[1]===i.id&&!n[2]||n[1]===i.id&&n[2]&&n[2]!=='f'&&n[2]!=='x'))L.push(fig(i.name,one([[1,i.id]].map(n=>[0,n[1]]))));
  if(has(n=>n[2]==='o'))L.push(fig('오픈 하이햇',one([[0,'HH','o']])));if(has(n=>n[2]==='f'))L.push(fig('페달 하이햇',one([[0,'HH','f']])));if(has(n=>n[2]==='x'))L.push(fig('사이드 스틱',one([[0,'SD','x']])));if(has(n=>n[2]==='g'))L.push(fig('여리게',one([[0,'SD','g']])));if(has(n=>n[2]==='a'))L.push(fig('세게',one([[0,'SD','a']])));
  const h=$('#pSheet').innerHTML;if(/data-r="2"/.test(h))L.push(fig('반 박 쉬기',restG(2,28,42)));if(/data-r="4"/.test(h))L.push(fig('한 박 쉬기',restG(4,28,42)));if(/data-r="8"/.test(h))L.push(fig('두 박 쉬기',restG(8,28,42)));if(/data-r="16"/.test(h))L.push(fig('한 마디 쉬기',restG(16,28,42)));if(/data-long/.test(h))L.push(fig('길게 울림',`<path d="M21.5 36L28 30L34.5 36L28 42Z" stroke="${FG}" stroke-width="1.8" fill="var(--desk)"/>`));P.hide=hid;
  $('#pEa').hidden=!M.fine;$('#pSw').hidden=!M.swing;return L.join('')}
/* 악보 위: 제목·빠르기·기본 리듬·읽는 법 */
function pTop(M){const nm=M.swing?M.vsig:doc.sig,bn=beatLen(doc.sig)===6&&!M.swing?'♩.':'♩',lg=pLegend(M),{L,n}=M.g,sum=L.reduce((a,o)=>a+o.at.length,0),pc=n?Math.round(sum/n*100):0;
  $('#pInfo').innerHTML=`<span><b>${bn} = ${Math.round(doc.bpm)}</b></span><span>${nm.join('/')}</span>${M.swing?'<span title="두 음 중 앞을 길게, 뒤를 짧게">스윙<i> ♫ (긴–짧은)</i></span>':''}<span id="pLoopT"></span>`;
  $('#pGroove').hidden=!L.length;
  if(L.length){$('#pGrooveT').textContent=pc>=50?`먼저 ${L.length===1?'이 리듬 하나':'이 리듬 '+L.length+'개'}만 익히세요`:'가장 자주 나오는 리듬부터 쳐 보세요';$('#pGrooveD').textContent=`${M.bars.length}마디 중 ${sum}마디가 이 리듬입니다`;
    $('#pGrooveL').innerHTML=L.map((o,i)=>{const w=300,ids=o.bars;return `<div class="pg"><svg viewBox="0 0 ${w} 132" role="img" aria-label="기본 리듬 ${i+1}">${[0,1,2,3,4].map(l=>`<line x1="4" x2="${w-4}" y1="${46+l*12}" y2="${46+l*12}" stroke="var(--staff)"/>`).join('')}${pBar(M,ids,4,46,w-8)}</svg><div class="row between"><span class="small">${o.at.length}번 나옴</span><button data-g="${i}">▶ 이 리듬 반복</button></div></div>`}).join('');
    $$('#pGrooveL [data-g]').forEach(b=>b.onclick=()=>{const o=L[+b.dataset.g];pSetRange(o.run);pGo(o.run[0])})}
  if($('#pLeg').dataset.h!==lg){$('#pLeg').dataset.h=lg;$('#pLeg').innerHTML=lg}}

/* ---------- 3. 재생 ---------- */
const pSynced=()=>!!(cur&&cur.src==='yt'&&cur.yt&&doc.sync&&doc.sync.at!==null&&doc.sync.at!==undefined);
const pVid=()=>P.src==='vid'&&pSynced()&&!YS.fail;
const pPlaying=()=>P.cnt?true:pVid()?YS.state===1||YS.state===3:playing&&mode==='all';
function pNow(){if(!doc)return null;const sp=spBar();
  if(P.cnt)return P.cnt.warm?P.at*sp-sp:Math.min(P.cnt.max,P.at*sp-sp+Math.max(0,(ac.currentTime-P.cnt.t0)/P.cnt.T)*sp);
  if(pVid()){if(!YS.ready)return null;let v=0;try{v=YS.state===1&&YS.map&&ac?YS.map.v0+(ac.currentTime-YS.map.a0)*YS.map.r:YS.p.getCurrentTime()}catch(e){return null}
    /* 옮긴 직후 유튜브는 잠깐 옛 시간을 알려 준다: 옮긴 자리에 올 때까지 기다린다 */
    if(P.sk){const d=(performance.now()-P.sk.t)/1000;if(d<1.5&&(v<P.sk.v-.3||v>P.sk.v+.35+d*P.rate))return undefined;if(!P.sk.ok){P.sk.ok=1;P.stale=Math.max((P.stale||0)*.7,Math.min(.5,d))}if(d>=.3)P.sk=null}return vToK(v)}
  if(!playing||mode!=='all'||!lastShown)return null;return roff*sp+lastShown.step+Math.min(.98,(ac.currentTime-lastShown.t)/lastShown.dur)}
/* b마디부터. 영상은 한 마디 앞에서 시작해 손을 올릴 시간을 준다. 영상 맨 앞이라 여유가 없으면 영상을 세워 둔 채 한 마디를 세고 시작한다 */
const pGap=()=>(.18+(P.stale||0)*1.1+Math.min(.4,ac&&ac.outputLatency||0))*P.rate; // 소리를 예약할 틈: 옮긴 뒤 옛 시간을 알려 주는 시간(재어 둔 값)과 출력 지연을 더한다
const pSk=v=>{P.own=performance.now();P.sk={v,t:performance.now()}};
function pCntOff(){P.wid=(P.wid||0)+1;if(P.cnt)clearTimeout(P.cnt.tm);P.cnt=null;if(P.cbus){P.cbus.forEach(b=>b.disconnect());P.cbus=null}if(P.unm){P.unm=false;try{YS.p.unMute()}catch(e){}}}
/* 재생을 부른 뒤 영상이 실제로 움직일 때까지 걸리는 시간을 소리 없이 두 번 재 본다(처음 한 번은 받아 오느라 느리다). 그만큼 앞당겨 불러 세던 박과 영상이 이어지게 한다 */
async function pWarm(at,done){const id=P.wid,off=()=>id!==P.wid,sl=t=>new Promise(r=>setTimeout(r,t));P.cnt={warm:1};P.from=1e9;try{if(!YS.p.isMuted()){YS.p.mute();P.unm=true}}catch(e){}
  let lat=.2;for(let n=0;n<2;n++){const t=performance.now();YS.p.playVideo();let ok=false;while(performance.now()-t<(n?2000:5000)){await sl(12);if(off())return;const c=YS.p.getCurrentTime();if(YS.state===1&&c>at+.03&&c<at+2){lat=Math.max(0,Math.min(1.5,(performance.now()-t)/1000-(c-at)/P.rate));ok=true;break}}
    YS.p.pauseVideo();for(let i=0;i<40&&YS.state===1;i++)await sl(10);if(off())return;YS.p.seekTo(at,true);await sl(260);if(off())return;if(!ok)break}
  P.plat=lat;P.pvid=cur.yt;if(P.unm){P.unm=false;YS.p.unMute()}P.cnt=null;done()}
function pCount(b,at,lead){if(P.pvid!==cur.yt)return pWarm(at,()=>pCount(b,at,lead));
  const sp=spBar(),bl=beatLen(doc.sig),T=lead/P.rate,room=(kToV(b*sp)-at)/P.rate,nb=sp/bl,wait=Math.max(.12,P.plat+room-T+.05),t0=ac.currentTime+wait,c=ac.createGain(),m=ac.createGain(),kc=clickBus,km=master;c.connect(clickBus);m.connect(master);clickBus=c;master=m;P.cbus=[c,m];
  /* 세는 한 마디와 첫 박까지는 영상과 상관없이 고르게 예약하고, 둘째 박부터 영상을 따른다 */
  try{for(let i=0;i<nb;i++)click(t0+i*T/nb,i?1:2);if(YS.click)click(t0+T,metro.accent?2:1);if(YS.score)(playBars()[b]||[]).forEach(n=>{if(n[0]<bl)hit(n[1],t0+T+n[0]*T/sp,n[2])})}finally{clickBus=kc;master=km}
  P.from=b*sp+bl;P.cnt={t0,T,max:vToK(at),tm:setTimeout(()=>{if(P.cnt){P.cnt.tm=0;P.own=performance.now();YS.p.playVideo()}},Math.max(0,(wait+T-room-P.plat)*1000))}}
function pGo(b,o={}){AC();pCntOff();const sp=spBar(),n=doc.bars.length;b=Math.max(0,Math.min(n-1,b));if(P.range)b=Math.max(P.range[0],Math.min(P.range[1],b));P.lead=o.lead!==false;P.end=false;P.at=b;P.hold=performance.now()+4000;P.touch=0;P.row=-1;pClear();P.last=null;
  if(pVid()){if(!YS.ready)return toast('영상을 불러오는 중입니다. 잠시 뒤 다시 눌러 주세요',true);if(playing)stop();pAB();const lead=o.lead===false?0:kToV((b+1)*sp)-kToV(b*sp);P.lead=lead?1:'q';P.from=(lead?b-1:b)*sp;const v0=Math.max(0,kToV(b*sp)-lead-pGap());pSk(v0);YS.p.setPlaybackRate(P.rate);YS.map=null;YS.next=null;ytCancel();if(lead&&kToV(b*sp)-lead-pGap()<0){if(YS.state===1||YS.state===3)YS.p.pauseVideo();if(YS.state!==5&&YS.state!==-1||v0>0)YS.p.seekTo(v0,true);pCount(b,v0,lead)}else{YS.p.seekTo(v0,true);YS.p.playVideo()}}
  else{ytPause();if(playing)stop();const from=P.range?P.range[0]:b,to=P.range?P.range[1]:n-1,all=P.range?b-from:0;
    start('all',{from,to,count:o.lead!==false,once:!P.range,at:all*sp,bpm:doc.bpm*P.rate,doc:{get sig(){return doc.sig},get bars(){return pPlayBars().slice(from,to+1)}}})}
  pUi()}
function pPause(){P.hold=performance.now()+900;pCntOff();if(pVid()){ytPause();if(YS.ready&&YS.state!==5&&YS.state!==-1)YS.p.pauseVideo()}else if(playing)stop();pUi()}
function pToggle(){pPlaying()?pPause():pGo(P.at||0)}
/* 영상 구간 반복은 편집기와 같은 A–B를 쓴다 */
function pAB(){if(P.range&&pVid()){const sp=spBar();YS.A=Math.max(0,kToV(P.range[0]*sp)-pGap());YS.B=kToV((P.range[1]+1)*sp)-.02}else if(P.on){YS.A=YS.B=null}}
/* b마디가 들어가는 n마디 구간. 곡 끝에서도 길이를 줄이지 않는다 */
const pRangeAt=(b,n)=>{const N=doc.bars.length,a=Math.max(0,Math.min(N-n,b));return [a,Math.min(N-1,a+n-1)]};
function pSetRange(r){P.range=r;P.loop=r?r[1]-r[0]+1:0;pAB();pLoopUi();pUi()}
function pLoop(n){const was=pPlaying();if(!n)pSetRange(null);else{pSetRange(pRangeAt(P.at,n));P.loop=n}if(was&&!pVid())pGo(P.at)}
function pRate(r){P.rate=r;if(P.cnt)return pGo(P.at);pAB();if(pVid()&&YS.ready)YS.p.setPlaybackRate(r);else if(playing&&mode==='all')pbpm=doc.bpm*r;pUi()}
function pLevel(l){P.level=l;pKeep();pRender()}
function pSrc(s){const was=pPlaying();pPause();P.src=s;pAB();pUi();if(was)pGo(P.at)}
function pLoopUi(){if(P.bars)for(const [b,e] of P.bars)e.classList.toggle('lp',!!P.range&&b>=P.range[0]&&b<=P.range[1])}
const pRateT=r=>r===1?'원래 속도':Math.round(r*100)+'%';
function pUi(){if(!P.on)return;const vid=pVid(),pl=pPlaying(),has=!!(cur&&cur.src==='yt'&&cur.yt);
  $('#playLabel').textContent=pl?'정지':'재생';$('#playIcon').innerHTML=pl?'<rect x="6" y="6" width="12" height="12" rx="1"/>':'<path d="M8 5v14l11-7z"/>';
  const press=(s,f)=>$$(s).forEach(b=>b.setAttribute('aria-pressed',f(b)));press('[data-prate]',b=>+b.dataset.prate===P.rate);press('[data-ploop]',b=>+b.dataset.ploop===P.loop);press('[data-plevel]',b=>b.dataset.plevel===P.level);press('[data-psize]',b=>(b.dataset.psize==='1')===P.big);press('[data-psrc]',b=>(b.dataset.psrc==='vid')===vid);
  $('#pScoreSnd').checked=P.score;$('#pMixBox').hidden=!vid;$('#pWarn').hidden=!(has&&(!pSynced()||YS.fail));$('#pWarnT').textContent=YS.fail?(YS.why||'영상을 열 수 없어')+' 드럼 소리로 연습합니다.':'영상과 악보의 박자가 아직 안 맞아서 드럼 소리로만 재생합니다.';$('#pWarnGo').hidden=!!YS.fail;$('#pWarnYt').hidden=!YS.fail;if(cur&&cur.yt)$('#pWarnYt').href='https://www.youtube.com/watch?v='+cur.yt;$('#pSrcBox').hidden=!pSynced()||!!YS.fail;
  if($('#pLoopT'))$('#pLoopT').textContent=P.range?(P.range[0]===P.range[1]?`${P.range[0]+1}마디`:`${P.range[0]+1}–${P.range[1]+1}마디`)+' 반복 중':P.M?P.M.bars.length+'마디':'';if($('#pLoopT'))$('#pLoopT').className=P.range?'lpt':'';
  $('#qRate').textContent=P.rate===1?'원래 속도':'속도 '+Math.round(P.rate*100)+'%';$('#qLoop').textContent=P.range?`${P.range[0]+1}–${P.range[1]+1} 반복`:'반복 안 함';$('#qLevel').textContent=P.level==='easy'?'쉬운 악보':'원곡 악보';
  $('#qRate').classList.toggle('act',P.rate!==1);$('#qLoop').classList.toggle('act',!!P.range);
  const M=P.M,ids=new Set(M?M.bars.flat().map(n=>pGroup(n[1])):[]),lane=M&&M.bars.flat().some(n=>n[1]==='RD')?(M.bars.flat().some(n=>n[1]==='HH')?'하이햇·라이드':'라이드'):'하이햇';
  const pl2=[['HC',lane],['SD','스네어'],['BD','킥'],['TT','탐'],['CR','크래시']].filter(([k])=>ids.has(k)),sg=JSON.stringify(pl2);if($('#pParts').dataset.k===sg)press('#pParts button',b=>!P.hide.has(b.dataset.part));else{$('#pParts').dataset.k=sg;$('#pParts').innerHTML=pl2.map(([k,t])=>`<button data-part="${k}" aria-pressed="${!P.hide.has(k)}">${t}</button>`).join('');
  $$('#pParts button').forEach(b=>b.onclick=()=>{const k=b.dataset.part;P.hide.has(k)?P.hide.delete(k):P.hide.add(k);if(P.hide.size>=$$('#pParts button').length)P.hide.clear();pRender()})}
  if(P.M)$('#tSig').textContent=sigStr(P.M.vsig);$('#tBpm').textContent=P.rate===1?Math.round(doc.bpm):Math.round(doc.bpm*P.rate);
  const nb=spBar()/beatLen(doc.sig);if($('#pBeats').childElementCount!==nb)$('#pBeats').innerHTML=Array.from({length:nb},(_,i)=>`<i>${i+1}</i>`).join('')}
/* 지금 칠 곳 표시 */
function pDraw(){P.raf=P.on?requestAnimationFrame(pDraw):0;if(!P.on||!P.bars||$('#viewEd').hidden)return;const M=P.M,k=pNow(),hd=$('#pHead1');if(!hd||k===undefined)return;
  const run=pPlaying(),n=M.bars.length;if(k===null){if(P.wasRun){P.wasRun=false;P.beat=null;P.uiRun=false;pUi();pClear();[...$('#pBeats').children].forEach(e=>e.classList.remove('on'));hd.style.opacity=0;$('#pReady').hidden=true;$('#pInfo').hidden=false;const e=P.bars.get(P.at);if(e){e.classList.add('on');P.last=P.at}$('#tPos').textContent=`${P.at+1}마디`}return}
  const beat=Math.floor((((k%M.sp)+M.sp)%M.sp)/M.bl);if(P.beat!==beat||P.wasRun!==run){P.beat=beat;P.wasRun=run;[...$('#pBeats').children].forEach((e,i)=>e.classList.toggle('on',run&&i===beat));if(run!==P.uiRun){P.uiRun=run;pUi()}}
  const cd=$('#pReady'),mark=(b,f=true)=>{if(P.last!==b){pClear();P.last=b;const e=P.bars.get(b);e&&e.classList.add('on')}const r=Math.floor(b/P.per);if(f&&r!==P.row){P.row=r;pFollow(r)}},ready=t=>{cd.textContent=t;cd.hidden=!t;$('#pInfo').hidden=!!t};let b=Math.floor((k+1e-6)/M.sp);
  if(run){P.pv=null;if(P.lead&&(b>=P.at||k<(P.at-1.6)*M.sp))P.lead=false;
    const near=P.range&&!P.lead&&k>P.range[0]*M.sp-M.bl*1.5&&k<(P.range[1]+1)*M.sp+M.bl*1.5;if(near)b=Math.max(P.range[0],Math.min(P.range[1],b));
    /* 준비하는 한 마디: 칠 마디를 미리 보여 주고 남은 박을 센다 */
    if(P.lead||(k<0&&!near)){if(!P.lead)P.at=0;const left=Math.ceil((P.at*M.sp-k)/M.bl-1e-6);ready(P.lead==='q'?'':left>0&&left<=M.sp/M.bl?`준비 ${left}`:'준비');$('#tPos').textContent=P.lead==='q'?`${P.at+1}마디`:'준비';mark(P.at);hd.style.opacity=0;return}
    P.at=Math.min(b,n-1)}
  else{ /* 멈춰 있을 때는 고른 마디를 지키고, 영상 막대를 움직였을 때만 따라간다 */
    if(pVid()){if(P.pv===null||P.pv===undefined||performance.now()<(P.hold||0))P.pv=k;else if(Math.abs(k-P.pv)>M.bl/2){P.pv=k;P.at=Math.max(0,Math.min(n-1,b));P.last=null;P.row=-1;pClear();$$('.pb.on').forEach(e=>e.classList.remove('on'));mark(P.at)}}
    ready('');mark(P.at,false);$('#tPos').textContent=`${P.at+1}마디`;if(b!==P.at){hd.style.opacity=0;return}}
  ready('');if(b>=n){pClear();P.last=null;hd.style.opacity=0;$('#tPos').textContent='끝';P.at=P.range?P.range[0]:0;return}
  const q=Math.max(0,Math.min(M.sp-.02,k-b*M.sp));if(run)$('#tPos').textContent=`${b+1}마디 ${beat+1}박`;
  mark(b);
  const x=PG.left+(b%P.per)*P.bw+P.pad+(vx(M,q,P.trips[b])+.5)*(P.bw-P.pad*2)/M.vsp,y=Math.floor(b/P.per)*PG.h+PG.top-40;P.x=x;hd.style.height=100*P.scale+'px';hd.style.transform=`translate(${x*P.scale-1.25}px,${y*P.scale}px)`;hd.style.opacity=run?.85:.35;
  let hit=null;for(const [z,e] of P.ons.get(b)||[])if(z<=q+.25&&q-z<Math.min(M.bl/2,2.2))hit=e;if(hit!==P.hit){P.hit&&P.hit.classList.remove('on');P.hit=hit;hit&&run&&hit.classList.add('on')}}
function pClear(){if(P.last!==null&&P.last!==undefined&&P.bars){const e=P.bars.get(P.last);e&&e.classList.remove('on')}if(P.hit){P.hit.classList.remove('on');P.hit=null}}
/* 지금 줄을 맨 위 가까이에 두어 다음 줄이 늘 보이게 한다. 손으로 넘기면 5초 동안 그대로 둔다 */
function pFollow(r){if(Date.now()-P.touch<5000)return;const sc=$('#pScore'),rh=PG.h*P.scale,head=$('.pbar1').offsetHeight,top=$('#pSheet').offsetTop+r*rh-head,room=sc.clientHeight-head-rh,to=Math.max(0,top+2);sc.scrollTo({top:to,behavior:Math.abs(to-sc.scrollTop)>rh*2.2||matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}

/* ---------- 4. 화면 켜고 끄기 ---------- */
function setPrac(on){on=!!on&&!!doc&&doc.bars.some(b=>b.length)&&!(aiBusy()&&AI.sid===cur.id);const ch=on!==P.on;
  if(ch){if(P.on){[YS.A,YS.B]=P.ab||[null,null];YS.click=P.ec;if(YS.ready)try{YS.p.setPlaybackRate(P.er&&P.eid===cur.id?P.er:1)}catch(e){}YS.score=$('#ytScore').checked}pCntOff();if(playing)stop();ytPause();loopStop();pSheetOpen(false);$('#tBpm').textContent=metro.bpm;$('#tSig').textContent=doc?sigStr(doc.sig):''}
  P.on=on;document.body.classList.toggle('prac',on);pNav();if(on){if(ch){P.src='vid';P.at=0;P.lead=false;P.pv=P.beat=P.wasRun=P.uiRun=null;P.hold=0;$('#tPos').textContent='처음';$('#pReady').hidden=true;$('#pInfo').hidden=false;$$('#pBeats .on').forEach(e=>e.classList.remove('on'));P.range=null;P.loop=0;P.rate=1;P.hide.clear();YS.score=P.score;P.ab=[YS.A,YS.B];YS.A=YS.B=null;P.ec=YS.click;YS.click=metro.on;P.sk=null;P.from=-1e9;P.eid=cur.id;P.er=1;if(YS.ready)try{P.er=YS.p.getPlaybackRate()||1;YS.p.setPlaybackRate(1)}catch(e){}$('#pScore').scrollTop=0}$('#pTitle').textContent=$('#songTitle').value||'제목 없음';P.last=null;pRender();if(!P.raf)P.raf=requestAnimationFrame(pDraw)}else if(ch)render()}
function pNav(){const ed=!$('#viewEd').hidden;$('#navPrac').setAttribute('aria-pressed',ed&&P.on);$('#navEd').setAttribute('aria-pressed',ed&&!P.on)}
function pSheetOpen(o){const was=$('#pCtl').classList.contains('open');$('#pCtl').classList.toggle('open',o);$('#pScrim').hidden=!o;$('#qMore').setAttribute('aria-expanded',o);const c=$('#pCtl');if(o){c.setAttribute('role','dialog');c.setAttribute('aria-modal','true');setTimeout(()=>$('#pCtlX').focus(),30)}else{c.removeAttribute('role');c.removeAttribute('aria-modal');if(was)$('#qMore').focus()}}
function pInit(){
  $$('[data-prate]').forEach(b=>b.onclick=()=>pRate(+b.dataset.prate));$$('[data-ploop]').forEach(b=>b.onclick=()=>pLoop(+b.dataset.ploop));$$('[data-plevel]').forEach(b=>b.onclick=()=>pLevel(b.dataset.plevel));
  $$('[data-psize]').forEach(b=>b.onclick=()=>{P.big=b.dataset.psize==='1';pKeep();pRender()});$$('[data-psrc]').forEach(b=>b.onclick=()=>pSrc(b.dataset.psrc));
  const cyc=(a,v)=>a[(a.indexOf(v)+1)%a.length];$('#qRate').onclick=()=>pRate(cyc([1,.75,.5],P.rate));$('#qLoop').onclick=()=>pLoop(cyc([0,2,4,1],P.loop));$('#qLevel').onclick=()=>pLevel(P.level==='easy'?'full':'easy');
  $('#qMore').onclick=()=>pSheetOpen(!$('#pCtl').classList.contains('open'));$('#pScrim').onclick=$('#pCtlX').onclick=()=>pSheetOpen(false);
  $('#pCtl').addEventListener('keydown',e=>{if(e.key!=='Tab'||!$('#pCtl').classList.contains('open'))return;const f=[...$('#pCtl').querySelectorAll('button,input')].filter(x=>x.offsetParent),a=f[0],z=f[f.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}});
  /* 마우스로 누른 버튼에는 초점을 남기지 않아 Space가 늘 재생이 되게 한다 */
  document.addEventListener('click',e=>{if(P.on&&e.detail>0){const b=e.target.closest('button,summary');if(b&&b===document.activeElement&&b.id!=='qMore')b.blur()}});
  $('#pScoreSnd').onchange=e=>{P.score=e.target.checked;if(P.on){AC();YS.score=P.score;YS.next=null;ytCancel()}};
  $('#pEdit').onclick=$('#pWarnGo').onclick=()=>{setPrac(false);scrollTo(0,0)};
  $('#pHelp').open=P.help;$('#pHelp').ontoggle=e=>{P.help=e.target.open;pKeep()};
  $('#pSheet').onclick=e=>{const b=e.target.closest('.pb,.pbar');if(!b)return;const i=+b.dataset.b;if(P.range&&(i<P.range[0]||i>P.range[1])){const l=P.loop;pSetRange(pRangeAt(i,l));P.loop=l}pGo(i)};
  $('#tFirst').onclick=()=>{const w=pPlaying();P.at=P.range?P.range[0]:0;if(w)pGo(P.at);else pSeek(P.at)};$('#tPrev').onclick=()=>pStep(-1);$('#tNext').onclick=()=>pStep(1);
  const sc=$('#pScore');['wheel','touchmove'].forEach(t=>sc.addEventListener(t,()=>P.touch=Date.now(),{passive:true}));
  const bars=()=>{if(!$('#transport').offsetHeight)return;const st=document.documentElement.style;st.setProperty('--th',$('#transport').offsetHeight+'px');st.setProperty('--pt',$('.topbar').offsetHeight+'px')},ro=new ResizeObserver(bars);ro.observe($('#transport'));ro.observe($('.topbar')); // 위아래 바의 실제 높이만큼만 비운다
  new ResizeObserver(()=>{if(!P.on)return;clearTimeout(P.rz);P.rz=setTimeout(()=>{const w=$('#pSheet').clientWidth;if(w!==P.w){P.w=w;pRender()}},60)}).observe($('#pSheet'));
  $('#navPrac').onclick=()=>{if(!cur){const f=library.find(x=>!x.deleted&&x.doc.bars.some(b=>b.length));return f?openScore(f,'prac'):toast('연습할 악보가 없습니다. 유튜브 링크로 악보를 먼저 만드세요',true)}if(curView!=='ed')show('ed');if(aiBusy()&&AI.sid===cur.id)return toast('악보를 만드는 중입니다');if(!doc.bars.some(b=>b.length))toast('음표가 없어 편집 화면을 열었습니다');setPrac(true)}}
/* 영상 막대를 직접 옮겼을 때: 세던 것을 그만두고 옮긴 자리로 */
function pMoved(){const c=!!P.cnt;pCntOff();P.lead=false;P.from=-1e9;P.sk=null;P.hold=0;P.pv=-1e9;P.touch=0;if(c)YS.p.playVideo()}
function pSeek(b){P.from=b*spBar();pCntOff();P.lead=false;P.hold=performance.now()+900;P.touch=0;P.row=-1;pClear();P.last=null;P.at=b;if(pVid()&&YS.ready){if(YS.state!==5&&YS.state!==-1){const v=Math.max(0,kToV(b*spBar())+.01);pSk(v);YS.map=null;YS.next=null;ytCancel();YS.p.seekTo(v,true)} // 아직 안 튼 영상은 옮기면 저절로 재생되므로 자리만 바꾼다
    const e=P.bars.get(b);e&&e.classList.add('on');P.last=b;P.row=Math.floor(b/P.per);pFollow(P.row)}{const e=P.bars.get(b);if(e)e.classList.add('on');P.last=b;P.row=Math.floor(b/P.per);pFollow(P.row);$('#tPos').textContent=`${b+1}마디`}}
function pStep(d){const b=Math.max(0,Math.min(doc.bars.length-1,P.at+d));if(P.range){const l=P.loop;pSetRange(pRangeAt(b,l));P.loop=l}pPlaying()?pGo(b,{lead:false}):pSeek(b)}
/* 유튜브 상태가 바뀔 때 index.html이 부른다 */
function pYt(s){if(!P.on)return;if(s===1&&P.cnt&&!P.cnt.warm&&!P.cnt.tm)P.cnt=null; // 영상이 실제로 움직이면 그때부터 영상 시간을 따른다
  if(s===1&&P.src==='drum'){P.src='vid';pAB()}pUi()}
function pYtRate(r){if(P.on&&pVid()){P.rate=r;pAB();pUi()}}
/* 키보드: Space 재생, ← → 마디 이동, 1·2·3 속도 */
function pKey(e){const k=e.key,f=document.activeElement;if(e.defaultPrevented||(f&&f.id==='vbar'&&/^Arrow/.test(k)))return;if(k===' '&&f&&f.closest('button,summary,a,[role=slider]'))return;if(k===' '){e.preventDefault();pToggle()}else if(k==='ArrowLeft'||k==='ArrowRight'){e.preventDefault();pStep(k==='ArrowLeft'?-1:1)}else if(k==='1'||k==='2'||k==='3')pRate([.5,.75,1][k-1]);else if(k==='l'||k==='L')$('#qLoop').click();else if(k==='Escape')pSheetOpen(false)}
