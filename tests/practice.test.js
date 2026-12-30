// 연습 화면 검사. 사용법: node tests/practice.test.js [주소]  (기본 http://127.0.0.1:8770/index.html)
const {chromium}=require('playwright'),mock=require('./mock-youtube.js');const U=process.argv[2]||'http://127.0.0.1:8770/index.html';
let ok=0,bad=0;const T=(c,m)=>{c?ok++:bad++;console.log((c?'✔ ':'✘ ')+m)};
const A=[[0,'HH'],[2,'HH'],[4,'HH'],[6,'HH'],[8,'HH'],[10,'HH'],[12,'HH'],[14,'HH'],[0,'BD'],[8,'BD'],[4,'SD'],[12,'SD']];
(async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const c=await b.newContext({viewport:{width:1366,height:800},serviceWorkers:'block'});const p=await c.newPage(),W=t=>p.waitForTimeout(t);p.on('pageerror',e=>T(false,'오류 '+e.message));
 await p.route(/youtube|ytimg/,r=>r.abort());await p.addInitScript(mock);await p.goto(U);
 const open=(src,doc,how)=>p.evaluate(([src,doc,how])=>{const s={id:'t'+Date.now(),title:'시험곡',folder:'커버',deleted:null,src,yt:src==='yt'?'HwXhMBGnnSE':undefined,bpm:doc.bpm,upd:new Date(),sync:'ok',doc};library.unshift(s);openScore(s,how)},[src,doc,how]);
 const N=16,D=x=>({sig:[4,4],bpm:120,bars:Array.from({length:N},()=>A),sync:{at:2,times:Array.from({length:N+1},(_,i)=>2+i*2)},...x});
 await open('yt',D());await W(400);
 T(await p.evaluate(()=>P.on&&$('#navPrac').getAttribute('aria-pressed')==='true'),'유튜브 악보를 열면 연습 화면');
 T(await p.evaluate(()=>{const v=$('.video').getBoundingClientRect(),s=$('#pScore').getBoundingClientRect(),t=$('#transport').getBoundingClientRect();return v.top>=0&&v.bottom<=t.top&&s.top>=0&&s.bottom<=t.top+1&&v.right<=s.left}),'영상과 악보가 한 화면에 겹치지 않음');
 // 재생·위치
 T(await p.evaluate(()=>$('#pScore').scrollTop===0),'처음에는 기본 리듬 안내부터 보임');await p.setViewportSize({width:844,height:390});await W(300);await p.evaluate(()=>pGo(9));await W(700);T(await p.evaluate(()=>{const o=$('.pb.on').getBoundingClientRect();return +$('.pb.on').dataset.b===9&&o.top>=$('.pbar1').getBoundingClientRect().bottom-2&&o.bottom<=$('#transport').getBoundingClientRect().top+2}),'준비하는 동안 칠 마디가 화면에 보임');await p.evaluate(()=>{pPause();$('#pScore').scrollTop=0});await p.setViewportSize({width:1366,height:800});await W(300);
 await p.click('.pb[data-b="4"]',{position:{x:30,y:8}});await W(700);T(await p.evaluate(()=>{const v=YS.p.getCurrentTime();return v>8&&v<9.9&&!$('#pReady').hidden}),'마디를 누르면 한 마디 앞에서 시작하고 "준비"가 뜸');
 await W(2100);let r=await p.evaluate(()=>[Math.floor(vToK(YS.p.getCurrentTime())/16),P.at,$('.pb.on')&&+$('.pb.on').dataset.b,$('#pReady').hidden]);T(r[0]===r[1]&&r[1]===r[2]&&r[3],'지금 마디 표시가 영상과 같음 '+r);
 T(await p.evaluate(()=>{const k=pNow(),x=P.x,M=P.M,b=Math.floor(k/16);const e=PG.left+(b%P.per)*P.bw+P.pad+(k-b*16+.5)*(P.bw-P.pad*2)/16;return Math.abs(x-e)<6}),'세로선이 지금 박 위치에 있음');
 // 속도·반복
 await p.click('[data-prate="0.5"]');T(await p.evaluate(()=>YS.p.getPlaybackRate()===.5),'50% 속도');await p.click('[data-prate="1"]');
 await p.evaluate(()=>{pPause();pSeek(6)});await p.click('[data-ploop="2"]');await p.click('#tPlay');let mn=99,mx=0;for(let i=0;i<34;i++){await W(200);const v=await p.evaluate(()=>YS.p.getCurrentTime());if(i>12){mn=Math.min(mn,v);mx=Math.max(mx,v)}}T(mn>13.8&&mx<18.2&&mx-mn>3,`2마디 반복: ${mn.toFixed(1)}~${mx.toFixed(1)}초`);
 T(await p.evaluate(()=>$('#pLoopT').textContent==='7–8마디 반복 중'&&document.querySelectorAll('.pb.lp').length===2),'반복 구간 표시');await p.click('[data-ploop="0"]');T(await p.evaluate(()=>YS.A===null&&YS.B===null),'반복 끄기');
 // 기본 리듬
 await p.click('#pGrooveL [data-g="0"]');T(await p.evaluate(()=>P.range&&P.range[1]-P.range[0]===3),'기본 리듬 반복은 네 마디');await p.evaluate(()=>{pPause();pLoop(0)});
 // 드럼 소리로 듣기
 await p.evaluate(()=>{window.H=[];const h=hit;hit=(i,t,a)=>{H.push([i,t]);h(i,t,a)};window.C=[];const c=click;click=(t,k)=>{C.push(t);c(t,k)}});
 await p.click('[data-psrc="drum"]');await p.evaluate(()=>{P.at=3;P.loop=0;pLoop(1);H.length=C.length=0;pGo(3)});await W(5200);r=await p.evaluate(()=>[C.length,H.length?H[0][1]-C[0]:0,P.at,[...new Set(H.map(x=>x[0]))].sort().join(),YS.state]);T(Math.abs(r[1]-2)<.05&&r[2]===3&&r[3]==='BD,HH,SD'&&r[4]!==1,`드럼 소리: 한 마디 세고 시작, 고른 마디만 반복 ${r}`);
 await p.click('[data-part="HC"]');await p.evaluate(()=>H.length=0);await W(1500);T(await p.evaluate(()=>H.length>0&&!H.some(x=>x[0]==='HH')&&document.querySelectorAll('#pSheet .pn g[opacity]').length>0),'악기를 끄면 소리도 빠지고 흐리게 보임');await p.click('[data-part="HC"]');
 await p.click('[data-prate="0.5"]');await W(300);T(await p.evaluate(()=>pbpm===60),'드럼 소리도 느리게');await p.click('[data-prate="1"]');await p.click('#tPlay');T(await p.evaluate(()=>!playing),'정지');
 await p.evaluate(()=>{pLoop(0);pRate(1);pGo(15)});await W(4700);T(await p.evaluate(()=>!playing),'끝까지 치면 저절로 멈춤');
 // 편집 악보 보호
 const j=await p.evaluate(()=>JSON.stringify(doc.bars));for(const k of ['1','5','e','a','Delete','Control+z'])await p.keyboard.press(k);T(await p.evaluate(j=>JSON.stringify(doc.bars)===j&&undoS.length===0,j),'연습 화면의 키보드는 악보를 고치지 않음');
 await p.keyboard.press('1');await p.keyboard.press('ArrowRight');T(await p.evaluate(()=>P.rate===.5),'숫자키로 속도');
 await p.click('#pEdit');await W(200);T(await p.evaluate(()=>!P.on&&$('.paper').offsetParent&&YS.p.getPlaybackRate()===1&&$('#score svg')!==null),'악보 고치기 → 편집, 속도 원래대로');
 await p.evaluate(()=>commit(()=>doc.bars[0].push([2,'CR'])));await p.click('#navPrac');await W(200);T(await p.evaluate(()=>P.on&&pModel()&&doc.bars[0].length===13),'고친 뒤 다시 연습');
 // 쉬운 악보
 r=await p.evaluate(()=>{const g=(bars,sig,bpm)=>{const d={sig:sig||[4,4],bars,bpm:bpm||100};return easyBars(d,isSwing(d))};const s=x=>x.map(n=>n[0]+n[1]).sort().join();const G=[[0,'HH'],[2,'HH'],[4,'HH'],[6,'HH'],[8,'HH'],[12,'HH'],[14,'HH'],[0,'BD'],[7,'BD'],[9,'SD','g'],[4,'SD'],[12,'SD']];
  const a=g([G])[0],d12=(...q)=>q.map(x=>[x,'HH']);const sw={sig:[12,8],bpm:140,bars:[d12(0,4,6,10,12,16,18,22)]},slow={sig:[12,8],bpm:50,bars:[d12(0,2,4,6,8,10,12,14,16,18,20,22)]};
  return [a.some(n=>n[0]%2),a.filter(n=>n[1]==='HH').length,isSwing(sw),isSwing(slow),g([[[0,'CR'],[0,'HH'],[0,'SD'],[0,'T1'],[0,'BD']]])[0].length,s(G)!==s(a)]});
 T(!r[0]&&r[1]===8&&r[5],'쉬운 악보: 16분·고스트는 빼고 하이햇은 고르게');T(r[2]&&!r[3],'빠른 셔플만 스윙으로 적음');T(r[4]<=3,'한 번에 손은 두 개까지');
 // 그리기: 온갖 마디에서 음이 빠지지 않는지
 r=await p.evaluate(()=>{let miss=0,nan=0;const R=n=>Math.floor(Math.random()*n);for(let i=0;i<1500;i++){const sig=[[4,4],[3,4],[2,4],[5,4],[6,8],[12,8],[1,4]][R(7)],sp=spOf(sig),comp=beatLen(sig)===6,m=new Map();for(let j=0;j<R(14);j++){let q=R(sp);if(comp)q-=q%2;const id=INST[R(8)].id;m.set(q+id,[q,id])}const swing=comp&&R(2)===1,notes=twoHands([...m.values()]),M={sig,sp,bl:beatLen(sig),comp,swing,vsig:swing?[sig[0]/3,4]:sig};M.vsp=spOf(M.vsig);M.vbl=beatLen(M.vsig);const d=document.createElementNS('http://www.w3.org/2000/svg','svg');d.innerHTML=pBar(M,notes,0,60,300);const got=d.querySelectorAll('.pn').length,want=new Set(notes.map(n=>n[0])).size,heads=[...d.querySelectorAll('.pn>g')].length;if(got!==want||heads!==notes.length)miss++;if(/NaN|undefined/.test(d.innerHTML))nan++}return [miss,nan]});T(r[0]===0&&r[1]===0,'무작위 1500마디: 빠진 음·깨진 좌표 0 ('+r+')');
 // 심사에서 나온 것
 r=await p.evaluate(()=>{const g=bars=>{const d={sig:[4,4],bpm:100,bars};return easyBars(d,false)},G=[[0,'BD'],[8,'BD'],[4,'SD'],[12,'SD']],L=Array.from({length:6},()=>G);L.push([[0,'BD'],[4,'SD'],[12,'SD']],[[0,'BD'],[8,'BD'],[4,'SD']]);const o=g(L);let bad=0;const R=n=>Math.floor(Math.random()*n);for(let t=0;t<300;t++){const bars=Array.from({length:12},()=>{const m=new Map();for(let i=0;i<R(12);i++){const id=INST[R(8)].id,q=R(16);m.set(q+id,[q,id])}return R(3)?G:[...m.values()]});g(bars).forEach((b,i)=>b.forEach(n=>{if(!/HH|RD/.test(n[1])&&!bars[i].some(x=>x[0]===n[0]&&x[1]===n[1]))bad++}))}return [o[6].length,o[7].length,bad]});T(r+''==='3,3,0','쉬운 악보는 치지 않은 킥·스네어를 만들지 않음 '+r);
 await open('yt',D());await W(300);await p.evaluate(()=>{P.at=4;pLoop(2);pGo(4)});let seen=[];for(let i=0;i<60;i++){await W(200);seen.push(await p.evaluate(()=>[$('#pReady').hidden,P.at]))}T(seen.slice(0,8).some(x=>!x[0])&&seen.slice(12).every(x=>x[0]&&(x[1]===4||x[1]===5))&&seen.slice(12).some(x=>x[1]===5),'반복 두 바퀴째부터는 준비가 다시 뜨지 않음');
 await p.evaluate(()=>{pLoop(0);pGo(10,{lead:false})});await W(500);await p.evaluate(()=>{YS.p.seekTo(6.2,true)});await W(500);T(await p.evaluate(()=>P.at===2),'영상 막대로 뒤로 가면 현재 마디도 따라감');
 await p.evaluate(()=>{pGo(9)});await W(500);await p.evaluate(()=>pPause());await W(1200);const a1=await p.evaluate(()=>P.at);await p.evaluate(()=>{pToggle()});await W(400);await p.evaluate(()=>pPause());await W(1200);T(a1===9&&await p.evaluate(()=>P.at===9),'준비 중에 멈춰도 자리가 밀리지 않음');
 await p.evaluate(()=>{pLoop(4);pSeek(15)});await p.evaluate(()=>{for(let i=0;i<4;i++)pStep(1);for(let i=0;i<8;i++)pStep(-1)});T(await p.evaluate(()=>P.range[1]-P.range[0]===3),'끝에 다녀와도 4마디 반복 유지');
 await p.evaluate(()=>{pLoop(0);pSrc('drum');pGo(15,{lead:false})});await W(2150);await p.evaluate(()=>pGo(4,{lead:false}));await W(900);T(await p.evaluate(()=>playing&&P.at===4),'끝나는 순간 다른 마디를 눌러도 계속 재생');
 await p.evaluate(()=>pGo(15,{lead:false}));await W(2700);T(await p.evaluate(()=>!playing&&P.at===0),'끝나면 처음으로');
 await p.evaluate(()=>{pPause();YS.fail=true;pUi();pToggle()});await W(400);T(await p.evaluate(()=>playing&&!$('#pWarn').hidden&&/열 수 없어/.test($('#pWarnT').textContent)),'영상을 못 열면 드럼 소리로');await p.evaluate(()=>{pPause();YS.fail=false;pSrc('vid')});
 await p.evaluate(()=>{doc.sync.times=doc.sync.times.map(x=>x-1.7);doc.sync.at=.3;pGo(0)});await W(700);T(await p.evaluate(()=>!!P.cnt&&!$('#pReady').hidden),'영상 맨 앞이면 세워 두고 한 마디를 셈');await W(2300);T(await p.evaluate(()=>YS.state===1&&P.at===0&&$('#pReady').hidden),'센 뒤 시작');await p.evaluate(()=>pPause());
 await p.focus('[data-prate="0.75"]');await p.keyboard.press(' ');T(await p.evaluate(()=>P.rate===.75&&!pPlaying()),'초점 있는 버튼은 Space로 눌림');await p.evaluate(()=>{pRate(1);document.activeElement.blur()});
 await p.evaluate(()=>{$('#pScore').scrollTo(0,$('#pSheet').offsetTop-60)});await W(200);const box=await p.evaluate(()=>[...document.querySelectorAll('#pSheet .pno')].filter(e=>e.textContent==='3').map(e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})[0]);await p.mouse.click(...box);await W(150);T(await p.evaluate(()=>P.at===2&&pPlaying()),'마디 번호를 눌러도 재생');await p.evaluate(()=>pPause());
 // 박자 소리: 매 바퀴 1·2·3·4가 한 번씩
 const beats=()=>p.evaluate(()=>{const o=[];C.sort((a,b)=>a.t-b.t).forEach(c=>o.push(c.k===2?'1':'.'));return o.join('')});
 await p.evaluate(()=>{window.C=[];const c=click;click=(t,k)=>{const e={t,k};C.push(e);c(t,k)};const yc=ytCancel;ytCancel=()=>{const n=ac?ac.currentTime:0;C=C.filter(x=>x.t<=n||P.cnt);yc()}});
 for(const [rate,lp] of [[1,1],[.5,1],[1,2]]){await open('yt',D());await W(200);await p.evaluate(([r,l])=>{P.rate=r;P.at=5;pLoop(l);C.length=0;pGo(5)},[rate,lp]);await W(rate===1?9000:13000);await p.evaluate(()=>{const n=ac.currentTime;pPause();C=C.filter(x=>x.t<=n)});const s=await beats();T(/^(1\.\.\.)+(1\.{0,3})?$/.test(s)&&s.length>10,`${rate*100}% ${lp}마디 반복 박자 소리: ${s}`)}
 await open('yt',D());await W(200);await p.evaluate(()=>{pGo(4,{lead:false});C.length=0});await W(900);T(/^1/.test(await beats()),'바로 옮겨도 첫 박 소리가 남');await p.evaluate(()=>pPause());
 // 까다로운 플레이어
 const q0=await c.newPage();q0.on('pageerror',e=>T(false,'오류 '+e.message));await q0.route(/youtube|ytimg/,r=>r.abort());await q0.addInitScript(()=>{window.__HARD=1});await q0.addInitScript(mock);await q0.goto(U);const hv=f=>q0.evaluate(f),hw=t=>q0.waitForTimeout(t);
 await q0.evaluate(doc=>{const s={id:'h1',title:'h',folder:'커버',deleted:null,src:'yt',yt:'HwXhMBGnnSE',bpm:120,upd:new Date(),sync:'ok',doc};library.unshift(s);openScore(s)},{sig:[4,4],bpm:120,bars:Array.from({length:12},()=>A),sync:{at:.4,times:Array.from({length:13},(_,i)=>.4+i*2)}});await hw(300);
 await hv(()=>{pStep(1);pStep(1)});await hw(900);T(await hv(()=>YS.state!==1&&P.at===2),'아직 안 튼 영상에서 마디를 옮겨도 저절로 재생되지 않음');
 await hv(()=>{pSeek(0);pGo(0)});let off=0;for(let i=0;i<45;i++){await hw(80);off=Math.max(off,await hv(()=>{const k=pNow();return P.cnt||YS.state!==1||k===undefined?0:Math.abs(k-vToK(YS.p.getCurrentTime()))/16}))}T(off<.08&&await hv(()=>YS.state===1&&!P.cnt),'늦게 시작하는 영상도 세고 시작한 뒤 어긋나지 않음 '+off.toFixed(3));
 await hv(()=>{pPause()});await hw(400);await hv(()=>pGo(6));await hw(200);await hv(()=>pPause());await hw(1200);T(await hv(()=>YS.state!==1),'불러오는 중에 정지해도 멈춤');
 await hv(()=>{pGo(10)});await hw(1200);await hv(()=>{YS.p.seekTo(4.6,true);pMoved()});await hw(700);T(await hv(()=>P.at===2&&$('#pReady').hidden),'준비 중 막대로 옮기면 그 자리로');await q0.close();
 await open('yt',D({bars:[[[8,'HH'],[12,'SD'],[0,'CR'],[0,'BD']],...Array.from({length:15},()=>A)]}));await W(200);T(await p.evaluate(()=>{const e=$('.pnm');return e.textContent==='크래시'&&+e.getAttribute('x')<PG.left+60}),'이름은 그 음 위에');
 // 유튜브 없는 악보
 await open('blank',{sig:[4,4],bpm:200,bars:[A,A]},'prac');await W(200);T(await p.evaluate(()=>P.on&&$('#pSrcBox').hidden&&$('#ytPanel').hidden),'영상 없는 악보는 드럼 소리로 연습');await p.keyboard.press(' ');await W(600);T(await p.evaluate(()=>playing),'Space로 재생');await p.click('#navLib');T(await p.evaluate(()=>!playing&&!P.on&&!document.body.classList.contains('prac')),'나가면 멈춤');
 await open('blank',{sig:[4,4],bpm:100,bars:[[],[]]});T(await p.evaluate(()=>!P.on),'빈 악보는 편집 화면');
 T((await p.evaluate(()=>{show('lib');return [...document.querySelectorAll('#scoreList li')].slice(0,2).map(l=>[...l.querySelectorAll('.acts button')].map(b=>b.textContent.trim()).join())})).join('|')==='편집,|연습,편집,','목록에 연습·편집 버튼');
 // 맞춤 안 된 영상
 await open('yt',{sig:[4,4],bpm:100,bars:[A,A]});await W(200);T(await p.evaluate(()=>P.on&&!$('#pWarn').hidden&&$('#pSrcBox').hidden),'박자를 안 맞춘 영상은 알려 주고 드럼 소리로');
 // 모든 화면 크기
 for(const [w,h] of process.env.SZ?JSON.parse(process.env.SZ):[[320,568],[360,640],[390,844],[430,932],[568,320],[667,375],[844,390],[768,1024],[820,1180],[1024,768],[1180,820],[1280,720],[1920,1080],[2560,1440]]){await p.setViewportSize({width:w,height:h});await open('yt',D());await W(160);await p.evaluate(()=>pSeek(9));await W(500);
  const q=await p.evaluate(()=>{const R=e=>$(e).getBoundingClientRect(),v=R('.video'),s=R('#pScore'),t=R('#transport'),on=$('.pb.on'),o=on&&on.getBoundingClientRect(),hd=R('.pbar1');const small=[...document.querySelectorAll('.pquick button,.pctl button,.phead button,#transport button')].filter(e=>e.offsetParent&&getComputedStyle(e).visibility!=='hidden'&&e.getBoundingClientRect().height<(innerWidth>=900?34:38)).length;return {over:document.documentElement.scrollWidth>innerWidth+1||$('#pScore').scrollWidth>$('#pScore').clientWidth+1,clash:!(v.bottom<=s.top+1||v.right<=s.left+1),cut:s.bottom>t.top+1,see:!!o&&o.top>=hd.bottom-2&&o.bottom<=t.top+14,d:[o&&o.top,o&&o.bottom,hd.bottom,t.top,$('#pScore').scrollTop,P.per,P.at].map(x=>Math.round(x)),vw:Math.round(v.width),sh:Math.round(s.height),small}});
  T(!q.over&&!q.clash&&!q.cut&&q.see&&q.vw>=200&&!q.small,`${w}×${h} 영상 ${q.vw} 악보높이 ${q.sh}`+(q.over||q.clash||q.cut||!q.see||q.small?' '+JSON.stringify(q):''))}
 await b.close();console.log(`통과 ${ok} / 실패 ${bad}`);process.exit(bad?1:0)})().catch(e=>{console.log('✘ 중단',e.message.slice(0,500));process.exit(1)});
