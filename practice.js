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
function isSwing(d){if(beatLen(d.sig)!==6||d.sig[0]%3)return false;let mid=0,last=0,all=0;for(const b of d.bars)for(const [q] of b){const r=q%6;all++;if(r===2||r===1)mid++;if(r===4||r===5)last++}return all>0&&d.bpm>=72&&last>mid*2&&mid/all<.2}
const barKey=b=>b.filter(n=>n[1]!=='CR').map(n=>n[0]+n[1]).sort().join();
/* 두 손으로 칠 수 있는 만큼만: 한 번에 손 악기는 둘까지 */
function twoHands(b){const by={};for(const n of b)if(HANDS.has(n[1])&&n[2]!=='f')(by[n[0]]=by[n[0]]||[]).push(n);const drop=new Set();
  for(const q in by){let a=by[q];if(a.some(n=>n[1]==='CR'))a.filter(n=>HATS.has(n[1])).forEach(n=>drop.add(n));a=a.filter(n=>!drop.has(n));if(a.length>2){a.filter(n=>HATS.has(n[1])).forEach(n=>drop.add(n));a=a.filter(n=>!drop.has(n));a.slice(2).forEach(n=>drop.add(n))}}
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
  /* 자주 나오는 리듬과 딱 한 음만 다른 마디는 그 리듬으로 맞춘다 */
  const cnt=new Map();for(const b of out)if(b.length)cnt.set(barKey(b),(cnt.get(barKey(b))||0)+1);
  return out.map(b=>{if(!b.length||b.some(n=>TOMS.has(n[1])))return b;const k=barKey(b),me=cnt.get(k);if(me>2)return b;const A=new Set(k.split(','));let best=null;
    for(const [kk,c] of cnt){if(c<4||kk===k)continue;const B=new Set(kk.split(','));let diff=0;for(const x of A)if(!B.has(x))diff++;for(const x of B)if(!A.has(x))diff++;if(diff<=1&&(!best||c>best[1]))best=[kk,c]}
    if(!best)return b;const cr=b.filter(n=>n[1]==='CR');return [...best[0].split(',').map(x=>{const m=x.match(/^(\d+)(\w+)$/);return [+m[1],m[2]]}).filter(n=>!(HATS.has(n[1])&&cr.some(c=>c[0]===n[0]))),...cr].sort((x,y)=>x[0]-y[0])})}
/* 되풀이되는 기본 리듬: 크래시는 하이햇 자리로 보고 센다 */
function grooves(M){const g=new Map();let n=0;M.bars.forEach((b,i)=>{if(!b.length)return;n++;if(b.some(x=>TOMS.has(x[1])))return;const lane=(b.find(x=>HATS.has(x[1]))||[])[1],c=lane?b.map(x=>x[1]==='CR'?[x[0],lane]:[x[0],x[1]]):b,k=c.map(x=>x[0]+x[1]).sort().join();const o=g.get(k)||{bars:c,at:[]};o.at.push(i);g.set(k,o)});
  const L=[...g.values()].filter(o=>o.at.length>=3&&o.bars.length>=4).sort((a,b)=>b.at.length-a.at.length).slice(0,3).filter((o,i)=>i===0||o.at.length>=n*.08);
  for(const o of L){let best=[o.at[0],0];for(const a of o.at){let e=a,m=0;while(e<M.bars.length&&e<a+4&&M.bars[e].length&&!M.bars[e].some(x=>TOMS.has(x[1]))){if(o.at.includes(e))m++;e++}if(m>best[1])best=[a,m,e-1]}o.run=[best[0],best[2]??best[0]]}
  return {L,n}}
function pModel(){const key=JSON.stringify([doc.sig,doc.bars,doc.bpm,P.level]);if(key===P.key&&P.M)return P.M;const swing=isSwing(doc),sp=spOf(doc.sig),bl=beatLen(doc.sig),M={sig:doc.sig,sp,bl,comp:bl===6,swing,vsig:swing?[doc.sig[0]/3,4]:doc.sig};
  M.bars=P.level==='easy'?easyBars(doc,swing):doc.bars.map(twoHands);M.vsp=spOf(M.vsig);M.vbl=beatLen(M.vsig);M.fine=M.bars.some(b=>b.some(([q])=>swing?false:q%2));M.g=grooves(M);P.key=key;return P.M=M}
/* 재생에 쓸 악보: 숨긴 악기는 소리도 뺀다 */
const pGroup=id=>TOMS.has(id)?'TT':HATS.has(id)?'HC':id;
const pPlayBars=()=>pModel().bars.map(b=>b.filter(n=>!P.hide.has(pGroup(n[1]))));
const playBars=()=>P.on?pPlayBars():doc.bars;

/* ---------- 2. 한 줄 악보 그리기 ---------- */
/* 원래 칸(0..sp) → 화면 칸. 스윙은 셋잇단의 1·3번째를 8분음표 두 개 자리에 적는다 */
function vx(M,k){if(!M.swing)return k;const i=Math.floor(k/6),f=(k/6-i);return i*4+(f<2/3?f*3:2+(f-2/3)*6)}
function pBar(M,notes,bx,st,bw,o={}){const pad=o.pad??12,sw=(bw-pad*2)/M.vsp,X=v=>bx+pad+(v+.5)*sw,at=new Map();let s='';
  const bmY=st-34,L=[];const count=o.count!==false;
  /* 칸별 음 모으기 */
  const trip=new Set();if(M.swing)for(const [q] of notes)if([1,2,3].includes(q%6))trip.add(Math.floor(q/6));
  for(const n of notes){const q=n[0];let v=q;if(M.swing){const i=Math.floor(q/6),r=q%6;v=trip.has(i)?i*4+[0,4/3,4/3,4/3,8/3,8/3][r]:i*4+(r>=4?2:0)}const e=at.get(v)||{v,q,n:[]};e.n.push(n);at.set(v,e)}
  if(count){const lab=(v,t,hit,sm)=>{s+=`<text x="${X(v)}" y="${st+76}" font-size="${sm?10.5:12.5}" text-anchor="middle" class="pcnt${hit?' h':''}">${t}</text>`};const has=v=>at.has(v);
    if(M.comp&&!M.swing)for(let i=0;i<M.sp/2;i++)lab(i*2,i+1,has(i*2));else for(let i=0;i<M.vsp/M.vbl;i++){const a=i*M.vbl;lab(a,i+1,has(a));if(trip.has(i)){lab(a+4/3,'·',0);lab(a+8/3,'·',0)}else if(M.vbl===4){lab(a+2,'&amp;',has(a+2),1);if(has(a+1))lab(a+1,'e',1,1);if(has(a+3))lab(a+3,'a',1,1)}}}
  if(!notes.length)return s+restG(16,bx+bw/2,st);
  /* 길이 정하기: 셋잇단 박은 따로 그리므로 그 박과 다음 박 머리에서 끊는다 */
  const on=new Set([...at.keys()].filter(v=>!trip.has(Math.floor(v/4+1e-6))||!M.swing)),fake=new Set();for(const i of trip){on.add(i*4);if((i+1)*4<M.vsp&&!at.has((i+1)*4)){on.add((i+1)*4);fake.add((i+1)*4)}}
  const items=[];for(const it of rhythmPlan([...on].sort((a,b)=>a-b),M.vsig)){const i=Math.floor(it.p/4);if(M.swing&&trip.has(i)&&it.p<i*4+4){if(it.p===i*4)for(let j=0;j<3;j++){const v=i*4+[0,4/3,8/3][j],e=[...at.values()].find(z=>Math.abs(z.v-v)<.01);items.push({p:v,d:2,rest:!e,e,trip:i})}continue}items.push({...it,rest:it.rest||fake.has(it.p),e:at.get(it.p)})}
  const nt=[];
  for(const it of items){const x=X(it.p);if(it.rest){s+=restG(it.d,x,st);continue}
    const its=it.e.n.map(([,id,a])=>({id,a,pos:a==='f'?9:IB[id].pos,xh:IB[id].head==='x'||a==='x'})).sort((a,b)=>b.pos-a.pos),hollow=it.d>=8,dot=[3,6,12,24].includes(it.d);let prev=null,sh=false,ys=[],h='';
    for(const n of its){const side=prev!==null&&prev-n.pos===1&&!sh;sh=side;prev=n.pos;const y=st+n.pos*6,hx=side?x+10:x,dim=P.hide.has(pGroup(n.id));ys.push(y);h+=`<g${dim?' opacity=".16"':''}>`;
      if(n.pos<=-2)h+=`<line x1="${hx-10}" x2="${hx+10}" y1="${st-12}" y2="${st-12}" stroke="var(--staff)"/>`;
      h+=n.xh&&hollow?`<path d="M${hx-6.5} ${y}L${hx} ${y-6}L${hx+6.5} ${y}L${hx} ${y+6}Z" stroke="${FG}" stroke-width="1.8" stroke-linejoin="round" fill="var(--desk)"/>`:n.xh?`<path d="M${hx-5} ${y-5}L${hx+5} ${y+5}M${hx+5} ${y-5}L${hx-5} ${y+5}" stroke="${FG}" stroke-width="2.1" stroke-linecap="round"/>`
        :`<ellipse cx="${hx}" cy="${y}" rx="6.2" ry="4.6" transform="rotate(-22 ${hx} ${y})" ${hollow?`fill="var(--desk)" stroke="${FG}" stroke-width="1.9"`:`fill="${FG}"`}/>`;
      if(dot)h+=dotG(hx+12,y-(n.pos%2===0?6:0));
      if(n.a==='g')h+=`<path d="M${hx-8} ${y-6}Q${hx-12} ${y} ${hx-8} ${y+6}M${hx+8} ${y-6}Q${hx+12} ${y} ${hx+8} ${y+6}" stroke="${FG}" stroke-width="1.4" fill="none"/>`;h+='</g>'}
    const top=Math.min(...ys),low=Math.max(...ys),t={...it,x:x+5.6,low,top,mk:(it.e.n.some(n=>n[2]==='o')?'o':'')+(it.e.n.some(n=>n[2]==='a')?'>':'')};
    L.push(`<g class="pn" data-q="${it.e.q}">${h}</g>`);if(it.d<16)nt.push(t);else if(t.mk)[...t.mk].forEach((m,i)=>{s+=artG(m,x+i*10,top-14)})}
  /* 빔: 한 박(4/4는 8분음표만이면 두 박)씩 묶는다 */
  const gs=[];for(const t of nt){if(t.d>3){gs.push({k:-1,n:[t],solo:1});continue}const k=t.trip!==undefined?'t'+t.trip:Math.floor(t.p/M.vbl),g=gs[gs.length-1];if(g&&g.k===k&&!g.solo)g.n.push(t);else gs.push({k,n:[t]})}
  const pure=g=>!g.solo&&typeof g.k==='number'&&g.n.length===2&&g.n.every((t,i)=>t.d===2&&t.p%4===i*2);
  if(M.vbl===4&&M.vsig[0]%2===0)for(let i=0;i+1<gs.length;i++){const a=gs[i],b=gs[i+1];if(a.k%2===0&&b.k===a.k+1&&pure(a)&&pure(b)){a.n.push(...b.n);gs.splice(i+1,1)}}
  for(const g of gs){const one=g.n.length===1;for(const t of g.n){t.tip=one?Math.max(bmY,t.top-34):bmY;s+=`<line x1="${t.x}" x2="${t.x}" y1="${t.low-1}" y2="${t.tip}" stroke="${FG}" stroke-width="1.5"/>`;[...t.mk].forEach((m,i)=>{s+=artG(m,t.x-3+i*10,Math.min(t.tip-9,st-10))})}
    if(typeof g.k==='string'){const a=g.n[0].x-5,b=g.n[g.n.length-1].x,c=X(+g.k.slice(1)*4+4/3)+3;s+=`<text x="${g.n.length>1?(a+b)/2+3:c}" y="${bmY-5}" font-size="12" font-style="italic" font-weight="700" text-anchor="middle" fill="${FG}">3</text>`}
    if(one){const t=g.n[0];if(t.d<4)for(let f=0;f<(t.d===1?2:1);f++)s+=`<path d="M${t.x} ${t.tip+f*8}q1 7 6 11q3.5 4 1 10" stroke="${FG}" stroke-width="1.8" fill="none"/>`;continue}
    const a=g.n[0].x,b=g.n[g.n.length-1].x;s+=`<rect x="${a-.75}" y="${bmY}" width="${b-a+1.5}" height="4.6" fill="${FG}"/>`;
    for(let i=0;i<g.n.length;i++){if(g.n[i].d!==1)continue;let j=i;while(j+1<g.n.length&&g.n[j+1].d===1)j++;const y=bmY+7.5;let p=g.n[i].x,q=g.n[j].x;if(i===j){if(i>0){p=q-8}else q=p+8}s+=`<rect x="${p-.75}" y="${y}" width="${q-p+1.5}" height="4.2" fill="${FG}"/>`;i=j}}
  return s+L.join('')}
const PG={top:54,h:142,left:54,right:10};
function pRender(){if(!P.on||!doc)return;const M=pModel(),box=$('#pSheet'),scale=P.big?1.45:1,W=Math.max(260,box.clientWidth)/scale,cols=M.vsp/(M.fine?1:2),slim=W<480,need=M.fine?19:M.comp&&!M.swing?(slim?22:19):slim?14.5:20;PG.left=slim?46:54;PG.right=slim?4:10;
  const n=M.bars.length;let per=Math.max(1,Math.min(4,Math.floor((W-PG.left-PG.right)/((slim?18:24)+cols*need))));if(per===3)per=2;const pad=slim?9:12,bw=(W-PG.left-PG.right)/per,rows=Math.ceil(n/per),mk=doc.marks||{};let h='';
  P.per=per;P.bw=bw;P.pad=pad;P.scale=scale;
  for(let r=0;r<rows;r++){const y0=r*PG.h,st=y0+PG.top,k1=Math.min(n,(r+1)*per),x1=PG.left+(k1-r*per)*bw;
    for(let b=r*per;b<k1;b++)h+=`<rect class="pb" data-b="${b}" x="${PG.left+(b-r*per)*bw+1}" y="${y0+4}" width="${bw-2}" height="${PG.h-10}" rx="6"/>`;
    for(let l=0;l<5;l++)h+=`<line x1="${PG.left}" x2="${x1}" y1="${st+l*12}" y2="${st+l*12}" stroke="var(--staff)"/>`;
    h+=`<line x1="${PG.left}" x2="${PG.left}" y1="${st}" y2="${st+48}" stroke="var(--staff)" stroke-width="1.2"/>`;
    const ids=new Set();for(let b=r*per;b<k1;b++)M.bars[b].forEach(x=>ids.add(x[1]));const lane=ids.has('HH')?'하이햇':ids.has('RD')?'라이드':ids.has('CR')?'크래시':'';
    for(const [t,y,g] of [[lane,st-2,'HC'],[ids.has('SD')?'스네어':'',st+22,'SD'],[ids.has('BD')?'킥':'',st+46,'BD']])if(t)h+=`<text x="${PG.left-7}" y="${y}" class="plab"${P.hide.has(g)?' opacity=".35"':''}>${t}</text>`;
    for(let b=r*per;b<k1;b++){const bx=PG.left+(b-r*per)*bw,ex=bx+bw;let lx=bx+6;
      if(mk[b]){const t=esc(String(mk[b])),w=14+[...String(mk[b])].length*13;h+=`<rect x="${bx+4}" y="${y0+4}" width="${w}" height="19" rx="3" fill="var(--fg)"/><text x="${bx+4+w/2}" y="${y0+18}" font-size="12" font-weight="700" fill="var(--desk)" text-anchor="middle">${t}</text>`;lx+=w+4}
      h+=`<text x="${lx}" y="${y0+17}" class="pno">${b+1}</text><g class="pbar" data-b="${b}">${pBar(M,M.bars[b],bx,st,bw,{pad})}</g><line x1="${ex}" x2="${ex}" y1="${st}" y2="${st+48}" stroke="var(--staff)" stroke-width="1.2"/>`;if(b===n-1)h+=`<rect x="${ex-4}" y="${st}" width="4" height="48" fill="var(--staff)"/>`}}
  const H=rows*PG.h+6;box.innerHTML=`<svg width="${W*scale}" height="${H*scale}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc($('#songTitle').value)} 드럼 악보 ${n}마디">${h}<line id="pHead1" y1="0" y2="0" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round" opacity="0"/></svg>`;
  P.bars=new Map([...box.querySelectorAll('.pb')].map(e=>[+e.dataset.b,e]));P.ons=new Map([...box.querySelectorAll('.pbar')].map(e=>[+e.dataset.b,[...e.querySelectorAll('.pn')].map(x=>[+x.dataset.q,x])]));P.row=-1;P.last=null;
  pTop(M);pLoopUi();pUi()}
/* 악보 위: 제목·빠르기·기본 리듬·읽는 법 */
function pTop(M){const nm=M.swing?M.vsig:doc.sig,bn=beatLen(doc.sig)===6&&!M.swing?'♩.':'♩',lg=legendHTML({bars:M.bars,sig:doc.sig}),{L,n}=M.g,sum=L.reduce((a,o)=>a+o.at.length,0),pc=n?Math.round(sum/n*100):0;
  $('#pInfo').innerHTML=`<span><b>${bn} = ${Math.round(doc.bpm)}</b></span><span>${nm.join('/')}</span>${M.swing?'<span title="두 음 중 앞을 길게, 뒤를 짧게">스윙<i> ♫ (긴–짧은)</i></span>':''}<span id="pLoopT"></span>`;
  $('#pGroove').hidden=!L.length;
  if(L.length){$('#pGrooveT').textContent=`먼저 ${L.length===1?'이 리듬 하나':'이 리듬 '+L.length+'개'}만 익히세요`;$('#pGrooveD').textContent=`악보의 ${pc}%가 이 리듬입니다`;
    $('#pGrooveL').innerHTML=L.map((o,i)=>{const w=300,ids=o.bars;return `<div class="pg"><svg viewBox="0 0 ${w} 132" role="img" aria-label="기본 리듬 ${i+1}">${[0,1,2,3,4].map(l=>`<line x1="4" x2="${w-4}" y1="${46+l*12}" y2="${46+l*12}" stroke="var(--staff)"/>`).join('')}${pBar(M,ids,4,46,w-8)}</svg><div class="row between"><span class="small">${o.at.length}번 나옴</span><button data-g="${i}">▶ 이 리듬 반복</button></div></div>`}).join('');
    $$('#pGrooveL [data-g]').forEach(b=>b.onclick=()=>{const o=L[+b.dataset.g];pSetRange(o.run,true);pGo(o.run[0])})}
  if($('#pLeg').dataset.h!==lg){$('#pLeg').dataset.h=lg;$('#pLeg').innerHTML=lg}}

/* ---------- 3. 재생 ---------- */
const pSynced=()=>!!(cur&&cur.src==='yt'&&cur.yt&&doc.sync&&doc.sync.at!==null&&doc.sync.at!==undefined);
const pVid=()=>P.src==='vid'&&pSynced();
const pPlaying=()=>pVid()?YS.state===1||YS.state===3:playing&&mode==='all';
function pNow(){if(!doc)return null;const sp=spBar();
  if(pVid()){if(!YS.ready)return null;let v=0;try{v=YS.state===1&&YS.map&&ac?YS.map.v0+(ac.currentTime-YS.map.a0)*YS.map.r:YS.p.getCurrentTime()}catch(e){return null}return vToK(v)}
  if(!playing||mode!=='all'||!lastShown)return null;return roff*sp+lastShown.step+Math.min(.98,(ac.currentTime-lastShown.t)/lastShown.dur)}
/* b마디부터. 영상은 한 마디 앞에서 시작해 손을 올릴 시간을 준다 */
function pGo(b,o={}){AC();const sp=spBar(),n=doc.bars.length;b=Math.max(0,Math.min(n-1,b));P.at=b;P.hold=performance.now()+4000;P.touch=0;P.row=-1;pClear();P.last=null;if(P.range&&(b<P.range[0]||b>P.range[1]))pSetRange([b,Math.min(n-1,b+P.range[1]-P.range[0])]);
  if(pVid()){if(!YS.ready)return toast('영상을 불러오는 중입니다. 잠시 뒤 다시 눌러 주세요',true);if(playing)stop();pAB();const lead=o.lead===false?0:kToV((b+1)*sp)-kToV(b*sp);YS.p.setPlaybackRate(P.rate);YS.p.seekTo(Math.max(0,kToV(b*sp)-lead),true);YS.map=null;YS.next=null;ytCancel();YS.p.playVideo()}
  else{ytPause();if(playing)stop();const from=P.range?P.range[0]:b,to=P.range?P.range[1]:n-1,all=P.range?b-from:0;
    start('all',{from,to,count:o.lead!==false,once:!P.range,at:all*sp,bpm:doc.bpm*P.rate,doc:{get sig(){return doc.sig},get bars(){return pPlayBars().slice(from,to+1)}}})}
  pUi()}
function pPause(){P.hold=0;if(pVid())ytPause();else if(playing)stop();pUi()}
function pToggle(){if(pPlaying())return pPause();const k=pNow();if(pVid()&&k!==null&&YS.ready&&k>=0&&k<doc.bars.length*spBar()-1){const b=Math.floor(k/spBar());return pGo(P.range?Math.max(P.range[0],Math.min(P.range[1],b)):b)}pGo(P.at||0)}
/* 영상 구간 반복은 편집기와 같은 A–B를 쓴다 */
function pAB(){if(P.range&&pVid()){const sp=spBar();YS.A=Math.max(0,kToV(P.range[0]*sp)-.03);YS.B=kToV((P.range[1]+1)*sp)-.02}else if(P.on){YS.A=YS.B=null}}
function pSetRange(r,keep){P.range=r;if(!r)P.loop=0;else if(!keep)P.loop=r[1]-r[0]+1;else P.loop=r[1]-r[0]+1;pAB();pLoopUi();pUi()}
function pLoop(n){const was=pPlaying();if(!n)pSetRange(null);else{const N=doc.bars.length,a=Math.max(0,Math.min(N-n,P.at));pSetRange([a,Math.min(N-1,a+n-1)])}if(was&&!pVid())pGo(P.at)}
function pRate(r){P.rate=r;if(pVid()&&YS.ready)YS.p.setPlaybackRate(r);else if(playing&&mode==='all')pbpm=doc.bpm*r;pUi()}
function pLevel(l){P.level=l;pKeep();pRender()}
function pSrc(s){const was=pPlaying();pPause();P.src=s;pAB();pUi();if(was)pGo(P.at)}
function pLoopUi(){if(P.bars)for(const [b,e] of P.bars)e.classList.toggle('lp',!!P.range&&b>=P.range[0]&&b<=P.range[1])}
const pRateT=r=>r===1?'원래 속도':Math.round(r*100)+'%';
function pUi(){if(!P.on)return;const vid=pVid(),pl=pPlaying(),has=!!(cur&&cur.src==='yt'&&cur.yt);
  $('#playLabel').textContent=pl?'정지':'재생';$('#playIcon').innerHTML=pl?'<rect x="6" y="6" width="12" height="12" rx="1"/>':'<path d="M8 5v14l11-7z"/>';
  const press=(s,f)=>$$(s).forEach(b=>b.setAttribute('aria-pressed',f(b)));press('[data-prate]',b=>+b.dataset.prate===P.rate);press('[data-ploop]',b=>+b.dataset.ploop===P.loop);press('[data-plevel]',b=>b.dataset.plevel===P.level);press('[data-psize]',b=>(b.dataset.psize==='1')===P.big);press('[data-psrc]',b=>(b.dataset.psrc==='vid')===vid);
  $('#pSrcBox').hidden=!pSynced();$('#pWarn').hidden=!(has&&!pSynced());$('#pScoreSnd').checked=P.score;$('#pMixBox').hidden=!vid;
  if($('#pLoopT'))$('#pLoopT').textContent=P.range?(P.range[0]===P.range[1]?`${P.range[0]+1}마디`:`${P.range[0]+1}–${P.range[1]+1}마디`)+' 반복 중':P.M?P.M.bars.length+'마디':'';if($('#pLoopT'))$('#pLoopT').className=P.range?'lpt':'';
  $('#qRate').textContent=P.rate===1?'원래 속도':'속도 '+Math.round(P.rate*100)+'%';$('#qLoop').textContent=P.range?`${P.range[0]+1}–${P.range[1]+1} 반복`:'반복 안 함';$('#qLevel').textContent=P.level==='easy'?'쉬운 악보':'원곡 악보';
  $('#qRate').classList.toggle('act',P.rate!==1);$('#qLoop').classList.toggle('act',!!P.range);
  const M=P.M,ids=new Set(M?M.bars.flat().map(n=>pGroup(n[1])):[]),lane=M&&M.bars.flat().some(n=>n[1]==='RD')?(M.bars.flat().some(n=>n[1]==='HH')?'하이햇·라이드':'라이드'):'하이햇';
  $('#pParts').innerHTML=[['HC',lane],['SD','스네어'],['BD','킥'],['TT','탐'],['CR','크래시']].filter(([k])=>ids.has(k)).map(([k,t])=>`<button data-part="${k}" aria-pressed="${!P.hide.has(k)}">${t}</button>`).join('');
  $$('#pParts button').forEach(b=>b.onclick=()=>{const k=b.dataset.part;P.hide.has(k)?P.hide.delete(k):P.hide.add(k);if(P.hide.size>=$$('#pParts button').length)P.hide.clear();pRender()});
  if(P.M)$('#tSig').textContent=sigStr(P.M.vsig);$('#tBpm').textContent=P.rate===1?Math.round(doc.bpm):Math.round(doc.bpm*P.rate);
  const nb=spBar()/beatLen(doc.sig);if($('#pBeats').childElementCount!==nb)$('#pBeats').innerHTML=Array.from({length:nb},(_,i)=>`<i>${i+1}</i>`).join('')}
/* 지금 칠 곳 표시 */
function pDraw(){P.raf=P.on?requestAnimationFrame(pDraw):0;if(!P.on||!P.bars||$('#viewEd').hidden)return;const M=P.M,k=pNow(),hd=$('#pHead1');if(!hd)return;
  const run=pPlaying(),n=M.bars.length;if(k===null){if(P.last!==null){pClear();P.last=null;hd.setAttribute('opacity',0)}return}
  const beat=Math.floor((((k%M.sp)+M.sp)%M.sp)/M.bl);if(P.beat!==beat||P.wasRun!==run){P.beat=beat;P.wasRun=run;[...$('#pBeats').children].forEach((e,i)=>e.classList.toggle('on',run&&i===beat));if(run!==P.uiRun){P.uiRun=run;pUi()}}
  const cd=$('#pReady');if(k<0||(P.at*M.sp>k+.01&&run&&k>=(P.at-1)*M.sp-1)){const left=Math.ceil((P.at*M.sp-k)/M.bl);cd.hidden=!run||left<1||left>M.sp/M.bl;cd.textContent=`준비 ${left}`;if(k<0){$('#tPos').textContent=run?'곧 시작':'처음';return}}else cd.hidden=true;
  const b=Math.floor(k/M.sp);if(b>=n){pClear();hd.setAttribute('opacity',0);$('#tPos').textContent='끝';return}
  if(run?b>=P.at:performance.now()>(P.hold||0))P.at=b;if(run&&b>=P.at)P.hold=0;const q=k-b*M.sp;$('#tPos').textContent=`${b+1}마디 ${beat+1}박`;
  if(P.last!==b){pClear();P.last=b;const e=P.bars.get(b);e&&e.classList.add('on');const r=Math.floor(b/P.per);if(r!==P.row){P.row=r;pFollow(r)}}
  const x=PG.left+(b%P.per)*P.bw+P.pad+(vx(M,q)+.5)*(P.bw-P.pad*2)/M.vsp,y=Math.floor(b/P.per)*PG.h+PG.top;hd.setAttribute('x1',x);hd.setAttribute('x2',x);hd.setAttribute('y1',y-40);hd.setAttribute('y2',y+60);hd.setAttribute('opacity',run?.85:.35);
  let hit=null;for(const [z,e] of P.ons.get(b)||[])if(z<=q+.25&&q-z<Math.min(M.bl/2,2.2))hit=e;if(hit!==P.hit){P.hit&&P.hit.classList.remove('on');P.hit=hit;hit&&run&&hit.classList.add('on')}}
function pClear(){if(P.last!==null&&P.last!==undefined&&P.bars){const e=P.bars.get(P.last);e&&e.classList.remove('on')}if(P.hit){P.hit.classList.remove('on');P.hit=null}}
/* 지금 줄을 맨 위 가까이에 두어 다음 줄이 늘 보이게 한다. 손으로 넘기면 5초 동안 그대로 둔다 */
function pFollow(r){if(Date.now()-P.touch<5000)return;const sc=$('#pScore'),rh=PG.h*P.scale,head=$('.pbar1').offsetHeight,top=$('#pSheet').offsetTop+r*rh-head,room=sc.clientHeight-head-rh,to=Math.max(0,top-(room>rh*1.4?rh*.12:0));sc.scrollTo({top:to,behavior:Math.abs(to-sc.scrollTop)>rh*2.2||matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}

/* ---------- 4. 화면 켜고 끄기 ---------- */
function setPrac(on){on=!!on&&!!doc&&doc.bars.some(b=>b.length)&&!(aiBusy()&&AI.sid===cur.id);const ch=on!==P.on;
  if(ch){if(P.on){if(P.range)YS.A=YS.B=null;if(YS.ready&&P.rate!==1)try{YS.p.setPlaybackRate(1)}catch(e){}YS.score=$('#ytScore').checked}if(playing)stop();ytPause();loopStop();closeModal&&pSheetOpen(false)}
  P.on=on;document.body.classList.toggle('prac',on);pNav();if(on){if(ch){P.src='vid';P.at=0;P.range=null;P.loop=0;P.rate=1;P.hide.clear();YS.score=P.score;YS.A=YS.B=null;$('#pScore').scrollTop=0}$('#pTitle').textContent=$('#songTitle').value||'제목 없음';P.last=null;pRender();if(!P.raf)P.raf=requestAnimationFrame(pDraw)}else if(ch)render()}
function pNav(){const ed=!$('#viewEd').hidden;$('#navPrac').setAttribute('aria-pressed',ed&&P.on);$('#navEd').setAttribute('aria-pressed',ed&&!P.on)}
function pSheetOpen(o){$('#pCtl').classList.toggle('open',o);$('#pScrim').hidden=!o;$('#qMore').setAttribute('aria-expanded',o)}
function pInit(){
  $$('[data-prate]').forEach(b=>b.onclick=()=>pRate(+b.dataset.prate));$$('[data-ploop]').forEach(b=>b.onclick=()=>pLoop(+b.dataset.ploop));$$('[data-plevel]').forEach(b=>b.onclick=()=>pLevel(b.dataset.plevel));
  $$('[data-psize]').forEach(b=>b.onclick=()=>{P.big=b.dataset.psize==='1';pKeep();pRender()});$$('[data-psrc]').forEach(b=>b.onclick=()=>pSrc(b.dataset.psrc));
  const cyc=(a,v)=>a[(a.indexOf(v)+1)%a.length];$('#qRate').onclick=()=>pRate(cyc([1,.75,.5],P.rate));$('#qLoop').onclick=()=>pLoop(cyc([0,2,4,1],P.loop));$('#qLevel').onclick=()=>pLevel(P.level==='easy'?'full':'easy');
  $('#qMore').onclick=()=>pSheetOpen(!$('#pCtl').classList.contains('open'));$('#pScrim').onclick=$('#pCtlX').onclick=()=>pSheetOpen(false);
  $('#pScoreSnd').onchange=e=>{P.score=e.target.checked;if(P.on){AC();YS.score=P.score;YS.next=null;ytCancel()}};
  $('#pEdit').onclick=$('#pWarnGo').onclick=()=>{setPrac(false);scrollTo(0,0)};
  $('#pHelp').open=P.help;$('#pHelp').ontoggle=e=>{P.help=e.target.open;pKeep()};
  $('#pSheet').onclick=e=>{const b=e.target.closest('.pb,.pbar');if(!b)return;const i=+b.dataset.b;if(P.range&&(i<P.range[0]||i>P.range[1]))pSetRange([i,Math.min(doc.bars.length-1,i+P.loop-1)]);pGo(i)};
  $('#tFirst').onclick=()=>{const w=pPlaying();P.at=P.range?P.range[0]:0;if(w)pGo(P.at);else pSeek(P.at)};$('#tPrev').onclick=()=>pStep(-1);$('#tNext').onclick=()=>pStep(1);
  const sc=$('#pScore');['wheel','touchmove'].forEach(t=>sc.addEventListener(t,()=>P.touch=Date.now(),{passive:true}));
  const bars=()=>{if(!$('#transport').offsetHeight)return;const st=document.documentElement.style;st.setProperty('--th',$('#transport').offsetHeight+'px');st.setProperty('--pt',$('.topbar').offsetHeight+'px')},ro=new ResizeObserver(bars);ro.observe($('#transport'));ro.observe($('.topbar')); // 위아래 바의 실제 높이만큼만 비운다
  new ResizeObserver(()=>{if(!P.on)return;clearTimeout(P.rz);P.rz=setTimeout(()=>{const w=$('#pSheet').clientWidth;if(w!==P.w){P.w=w;pRender()}},60)}).observe($('#pSheet'));
  $('#navPrac').onclick=()=>{if(!cur){const f=library.find(x=>!x.deleted&&x.doc.bars.some(b=>b.length));return f?openScore(f,'prac'):toast('연습할 악보가 없습니다. 유튜브 링크로 악보를 먼저 만드세요',true)}if(curView!=='ed')show('ed');if(aiBusy()&&AI.sid===cur.id)return toast('악보를 만드는 중입니다');if(!doc.bars.some(b=>b.length))toast('음표가 없어 편집 화면을 열었습니다');setPrac(true)}}
function pSeek(b){P.touch=0;P.row=-1;pClear();P.last=null;P.at=b;if(pVid()&&YS.ready)YS.p.seekTo(Math.max(0,kToV(b*spBar())+.01),true);else{pClear();const e=P.bars.get(b);if(e)e.classList.add('on');P.last=b;pFollow(Math.floor(b/P.per));$('#tPos').textContent=`${b+1}마디`}}
function pStep(d){const b=Math.max(0,Math.min(doc.bars.length-1,P.at+d));if(P.range)pSetRange([b,Math.min(doc.bars.length-1,b+P.range[1]-P.range[0])]);pPlaying()?pGo(b,{lead:false}):pSeek(b)}
/* 키보드: Space 재생, ← → 마디 이동, 1·2·3 속도 */
function pKey(e){const k=e.key;if(k===' '){e.preventDefault();pToggle()}else if(k==='ArrowLeft'||k==='ArrowRight'){e.preventDefault();pStep(k==='ArrowLeft'?-1:1)}else if(k==='1'||k==='2'||k==='3')pRate([.5,.75,1][k-1]);else if(k==='l'||k==='L')$('#qLoop').click();else if(k==='Escape')pSheetOpen(false)}
