// 주법·마디 도구·표기 회귀 검사
const { chromium } = require('playwright'), mock = require('./mock-youtube.js');
const H = { U: 'http://127.0.0.1:8770/index.html', open: async () => { const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), c = await b.newContext({ viewport: { width: 1366, height: 900 }, serviceWorkers: 'block' }), p = await c.newPage(); p.on('pageerror', e => console.log('✘ 오류', e.message)); await c.route(/youtube|ytimg/, r => r.abort()); await c.addInitScript(mock); return { b, c, p }; },
  mk: async p => { await p.evaluate(() => { newScore('yt'); cur.yt = 'HwXhMBGnnSE'; ytLoad(cur.yt, true); }); await p.waitForTimeout(150); } };
const U = process.argv[2] || H.U;
let ok = 0, bad = 0; const T = (c, m) => { c ? ok++ : bad++; console.log((c ? '✔ ' : '✘ ') + m); };
const W = (p, t) => p.waitForTimeout(t);
(async () => {
  const { b, c, p } = await H.open(); await p.goto(U); await W(p, 300);
  await p.click('#navEd');
  const cell = (bar, s) => p.evaluate(([bar, s]) => { const r = document.querySelector(`.hit[data-k="${bar}-${s}"]`); r.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.getBoundingClientRect().x + 3, clientY: r.getBoundingClientRect().y + 30 })); }, [bar, s]);
  const bars = () => p.evaluate(() => doc.bars);
  // 주법 입력
  await p.evaluate(() => { newScore('blank'); }); await p.keyboard.press('2');
  T((await p.$$eval('#arts button', x => x.map(e => e.textContent).join())) === '보통,오픈,페달,고스트,악센트', '하이햇을 고르면 맞는 주법만 나옴');
  await p.click('#arts [data-art=o]'); await cell(0, 0); let B = await bars(); T(JSON.stringify(B[0]) === '[[0,"HH","o"]]', '오픈 하이햇 입력');
  await p.click('#arts [data-art=""]'); await cell(0, 0); B = await bars(); T(JSON.stringify(B[0]) === '[[0,"HH"]]', '다른 주법으로 다시 누르면 지우지 않고 주법만 바뀜');
  await cell(0, 0); B = await bars(); T(!B[0].length, '같은 주법으로 누르면 지워짐');
  await p.keyboard.press('6'); T(await p.evaluate(() => art === '') && (await p.$$eval('#arts button', x => x.map(e => e.textContent).join())) === '보통,사이드,고스트,악센트', '악기를 바꾸면 주법이 보통으로 돌아감');
  await p.keyboard.press('g'); await cell(0, 3); await p.keyboard.press('g'); await p.keyboard.press('a'); await cell(0, 4); B = await bars(); T(JSON.stringify(B[0]) === '[[3,"SD","g"],[4,"SD","a"]]', '단축키 G·A로 고스트·악센트');
  await p.keyboard.press('Control+z'); B = await bars(); T(B[0].length === 1, '되돌리기');
  // 표기
  const svg = (bars, extra) => p.evaluate(([bars, extra]) => { doc.bars = bars; Object.assign(doc, extra || {}); selBar = null; render(); return $('#score').innerHTML; }, [bars, extra]);
  let s = await svg([[[0, 'CR'], [0, 'BD']]]); T(/L-?\d[\d.]* [\d.]+L[\d.]+ [\d.]+L[\d.]+ [\d.]+Z"/.test(s) && !/r="6.6"/.test(s), '온음표 심벌은 빈 마름모, 동그라미 x는 쓰지 않음');
  const rests = x => p.evaluate(x => { const n = drawBar(x, 0, 100, 20, [4, 4], 344); return (n.match(/height="6" fill|Q-?[\d.]+ [\d.]+ -?[\d.]+ [\d.]+" stroke="var\(--fg\)" stroke-width="2.3"/g) || []).length; }, x);
  T(await rests([[4, 'SD'], [4, 'BD']]) === 2, '두 성부가 똑같이 쉬면 쉼표는 하나씩만(4분·2분)');
  const down = x => p.evaluate(x => isFill(x, [4, 4]), x);
  T(await down([[0, 'SD'], [1, 'SD'], [2, 'T1'], [4, 'T2'], [6, 'FT'], [8, 'BD']]) && !await down([[0, 'HH'], [4, 'HH'], [8, 'HH'], [12, 'HH'], [4, 'SD'], [0, 'BD']]), '필인은 한 성부, 비트는 두 성부');
  s = await svg([[[12, 'HH', 'o']], [[0, 'HH'], [4, 'HH']]]); T((s.match(/r="3.6"/g) || []).length === 1 && (s.match(/H[\d.]+M[\d.]+ [\d.-]+V/g) || []).length === 1, '오픈 뒤 처음 닫는 자리에만 + 표시(다음 마디까지)');
  await svg([[[0, 'HH', 'o'], [4, 'SD', 'g'], [0, 'BD']]]); T((await p.$$eval('#legendBox figcaption', x => x.map(e => e.textContent).join())) === '하이햇,오픈 하이햇,스네어,킥,고스트 (여리게)', '기호 설명은 쓴 것만');
  // 공유
  T(await p.evaluate(() => { let bad = 0; const R = n => Math.floor(Math.random() * n), A = Object.keys(ARTS); for (let k = 0; k < 200; k++) { const sig = [[4, 4], [12, 8], [3, 4]][R(3)], sp = spOf(sig), bars = Array.from({ length: 1 + R(k % 20 ? 20 : 300) }, () => { const m = new Map(); for (let i = 0; i < R(14); i++) { const id = INST[R(8)].id, q = R(sp), a = R(3) ? '' : A[R(5)]; m.set(q + id, a && artOK(id, a) ? [q, id, a] : [q, id]); } return [...m.values()]; }), marks = R(2) ? { 0: 'A' } : undefined, d = decScore('#' + encScore('곡', 100, { sig, bars, marks }, R(2) ? 'HwXhMBGnnSE' : '', 1)); const N = B => JSON.stringify(B.map(x => x.map(n => n.join()).sort())); if (N(d.doc.bars) !== N(bars) || (marks && d.doc.marks[0] !== 'A')) bad++; } return bad; }) === 0, '공유 링크에 주법이 실림 (200번)');
  const code = await p.evaluate(() => encScore('새 링크', 99, { sig: [4, 4], bars: [[[0, 'HH', 'o'], [4, 'SD', 'g']], []], marks: { 1: 'B' } }, 'HwXhMBGnnSE', 1.5));

  // 여러 마디
  await p.evaluate(() => { newScore('blank'); doc.bars = [[[0, 'BD']], [[0, 'HH'], [4, 'HH', 'o'], [4, 'SD']], [[0, 'HH'], [0, 'RD']], [], [[0, 'CR']], []]; doc.sync = { at: 1, times: [1, 3, 5, 7, 9, 11, 13] }; render(); });
  const num = async (n, o) => p.click(`.barnum[data-bar="${n}"]`, o);
  await num(1); await num(2, { modifiers: ['Shift'] }); T(await p.evaluate(() => rng().join()) === '1,2' && (await p.textContent('#bbName')) === '2–3마디', 'Shift로 범위 선택');
  await p.click('#bbCopy'); await num(4); T(await p.evaluate(() => rng().join()) === '4,4', '다시 누르면 한 마디 선택'); await p.click('#bbPaste'); B = await bars(); T(JSON.stringify(B[4]) === JSON.stringify(B[1]) && JSON.stringify(B[5]) === JSON.stringify(B[2]) && B.length === 6, '복사 → 붙여넣기');
  await num(5); await num(5); await num(5); await p.keyboard.press('Control+v'); T(await p.evaluate(() => doc.bars.length === 7 && YS.times.length === 8), '끝을 넘겨 붙이면 마디와 시간표가 함께 늘어남');
  await p.keyboard.press('Control+z'); T(await p.evaluate(() => doc.bars.length === 6 && YS.times.length === 7), '되돌리면 함께 복구');
  await p.evaluate(() => selClear()); await num(1); await p.click('#bbRange'); await num(2); T(await p.evaluate(() => rng().join()) === '1,2', "'여러 마디' 버튼으로 범위 선택(터치용)");
  await p.click('#bbSwap'); B = await bars(); T(JSON.stringify(B[1]) === '[[0,"RD"],[4,"RD"],[4,"SD"]]' && JSON.stringify(B[2]) === '[[0,"RD"]]', '하이햇→라이드: 겹친 음은 하나로, 오픈 표시는 뺌');
  await p.click('#barRepeat'); T(await p.evaluate(() => doc.bars.length === 12 && YS.times.length === 13 && sameBar(doc.bars[1], doc.bars[3]) && sameBar(doc.bars[2], doc.bars[8])), '범위 반복 ×3');
  await p.keyboard.press('Control+z'); await p.click('#bbDel'); await p.click('#cfYes'); T(await p.evaluate(() => doc.bars.length === 4 && YS.times.length === 5 && selBar === null && $('#barBar').hidden), '범위 삭제, 선택 해제');
  // 반복 듣기 (악보 소리)
  await p.evaluate(() => { doc.bars = [[[0, 'BD']], [[0, 'SD']], [[0, 'T1']], [[0, 'FT']]]; delete doc.sync; setBpm(240); window.__H = []; const h = hit; hit = (id, t, a) => { __H.push(id); h(id, t, a); }; render(); });
  await num(1); await num(2, { modifiers: ['Shift'] }); await p.click('#bbPlay'); await W(p, 4600); const seq = await p.evaluate(() => { const r = [...new Set(__H)].join(); return [r, __H.length, $('#bbPlay').textContent]; });
  T(seq[0] === 'SD,T1' && seq[1] >= 4 && seq[2].includes('멈춤'), `고른 2–3마디만 되풀이 (${seq[0]} ${seq[1]}번)`); await p.click('#bbPlay'); await W(p, 200); T(await p.evaluate(() => !playing && !looping), '멈춤');
  // 영상 반복 (가짜 유튜브)
  await H.mk(p); await W(p, 900); await p.evaluate(() => { doc.bars = [[], [], [], []]; doc.sync = { at: 2, times: [2, 4, 6, 8, 10] }; render(); }); await num(1); await p.click('#bbPlay'); await W(p, 5200);
  const v = await p.evaluate(() => [YS.A, YS.B, YS.p.getCurrentTime(), looping]); T(Math.abs(v[0] - 3.95) < .01 && Math.abs(v[1] - 5.98) < .01 && v[2] > 3.8 && v[2] < 6.2 && v[3], `영상 2마디(4~6초)만 반복 · 지금 ${v[2].toFixed(1)}초`);
  await p.keyboard.press('Escape'); await W(p, 300); T(await p.evaluate(() => YS.A === null && !looping && YS.state !== 1), 'Esc로 반복과 선택 해제');
  // 반복 중 선택이 바뀌거나 사라질 때
  await p.evaluate(() => { newScore('blank'); doc.bars = [[[0, 'BD']], [[0, 'SD']], [[0, 'T1']]]; render(); setBpm(240); commit(() => doc.bars.push([[0, 'FT']])); __H.length = 0; }); await num(0); await p.click('#bbPlay'); await W(p, 1300); await num(2); await p.evaluate(() => __H.length = 0); await W(p, 1500);
  T(await p.evaluate(() => looping && [...new Set(__H)].join() === 'T1'), '반복 중 다른 마디를 고르면 그 마디로 옮겨 감'); await num(2); await W(p, 200); T(await p.evaluate(() => !looping && !playing), '선택을 풀면 소리도 멈춤');
  await num(3); await p.click('#bbPlay'); await W(p, 300); await p.keyboard.press('Control+z'); await W(p, 300); T(await p.evaluate(() => !looping && !playing && doc.bars.length === 3), '반복 중이던 마디가 되돌리기로 사라지면 멈춤');
  await H.mk(p); await W(p, 700); await p.evaluate(() => { doc.bars = [[], [], [], []]; doc.sync = { at: 2, times: [2, 4, 6, 8, 10] }; render(); YS.A = 20; YS.B = 30; }); await num(1); await p.click('#bbPlay'); await W(p, 600); await p.evaluate(() => $('[data-nudge="50"]').click()); await W(p, 200); const nb = await p.evaluate(() => YS.A); await p.click('#bbPlay'); T(Math.abs(nb - 4) < .01 && await p.evaluate(() => YS.A === 20 && YS.B === 30), '반복 중 미세 조정이 구간에 반영되고, 멈추면 원래 A–B 복원');
  T(await p.evaluate(() => { const g = (x, s = [4, 4]) => isFill(x, s), e = (n, id) => Array.from({ length: 16 / n }, (_, i) => [i * n, id]); return !g([...e(4, 'CR'), [4, 'SD'], [7, 'SD'], [9, 'SD'], [12, 'SD'], [0, 'BD']]) && !g([...e(2, 'FT'), [4, 'SD'], [12, 'SD'], [0, 'BD']]) && g([[0, 'CR'], [4, 'SD'], [5, 'SD'], [6, 'T1'], [8, 'T2'], [10, 'FT'], [12, 'BD']]) && g([[0, 'SD'], [2, 'SD'], [4, 'T1'], [6, 'T2'], [8, 'FT'], [10, 'HH']], [6, 8]) && !g([[0, 'HH'], [6, 'HH'], [6, 'SD'], [8, 'SD'], [10, 'SD'], [0, 'BD']], [6, 8]); }), '필인 판정: 크래시·플로어탐 비트는 제외, 6/8 필인은 인정');
  T(await p.evaluate(() => { const g = x => isFill(x, [4, 4]); return !g([...[0, 3, 6, 8, 11, 14].map(q => [q, 'FT']), [4, 'SD'], [12, 'SD'], [0, 'BD']]) && g([[0, 'SD'], [1, 'SD'], [2, 'SD'], [4, 'T1'], [6, 'T2'], [8, 'FT'], [12, 'CR'], [14, 'CR'], [12, 'BD']]); }), '필인 예외: 불규칙 플로어탐 비트·끝 크래시 두 번');
  await H.mk(p); await W(p, 700); await p.evaluate(() => { doc.bars = [[], [], [], []]; doc.sync = { at: 2, times: [2, 4, 6, 8, 10] }; selBar = selEnd = null; render(); }); await num(0); await p.click('#bbPlay'); await W(p, 500);
  await p.evaluate(() => $('[data-nudge="50"]').click()); await W(p, 100); const a1 = await p.evaluate(() => YS.A); await p.evaluate(() => $('#tUndo') ? $('#tUndo').click() : document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }))); await W(p, 300); const a2 = await p.evaluate(() => [YS.A, kToV(0) - .05]);
  T(Math.abs(a2[0] - Math.max(0, a2[1])) < .001, `반복 중 싱크를 되돌리면 구간도 따라감 (${a1.toFixed(2)}→${a2[0].toFixed(2)})`);
  await p.evaluate(() => ytPause()); await W(p, 300); const st = await p.evaluate(() => YS.state); await num(2); await W(p, 400); T(st === 2 && await p.evaluate(() => YS.state !== 1 && looping && Math.abs(YS.A - (kToV(2 * spBar()) - .05)) < .01), '멈춰 둔 영상은 다른 마디를 골라도 저절로 재생되지 않음'); await p.evaluate(() => selClear());
  for (const w of [390, 430]) { await p.setViewportSize({ width: w, height: 844 }); const r = await p.evaluate(() => { newScore('blank'); doc.sig = [6, 8]; doc.bars = [[[0, 'HH']], [[2, 'HH']], []]; delete doc.sync; const f = () => { render(); return +document.querySelector('.hit').getAttribute('width'); }; const a = f(); doc.bars[0].push([1, 'HH']); return [a, f()]; }); T(r[0] === r[1] && r[0] >= 17, `${w}px 6/8: 첫 16분을 넣어도 칸 폭 그대로 (${r[0].toFixed(1)})`); }
  await p.setViewportSize({ width: 1366, height: 900 });
  // 소리
  const snd = (id, a, second) => p.evaluate(async ([id, a, second]) => { AC(); await loadKit(kit); await new Promise(r => setTimeout(r, 400)); const real = [ac, master, verbIn, noiseBuf], oc = new OfflineAudioContext(1, 66150, 44100); ac = oc; Object.defineProperty(oc, 'resume', { value() {} }); master = oc.createGain(); master.connect(oc.destination); verbIn = oc.createGain(); hatRing = null; try { hit(id, .05, a); if (second) hit('HH', .25); } finally { [ac, master, verbIn, noiseBuf] = real; hatRing = null; } const x = (await oc.startRendering()).getChannelData(0), e = (f, t) => { let v = 0; for (let i = Math.floor(f * 44100); i < t * 44100; i++) v += x[i] * x[i]; return Math.sqrt(v); }; return { all: e(0, 1.5), tail: e(.45, 1.2) }; }, [id, a, second]);
  const cl = await snd('HH', ''), op = await snd('HH', 'o'), ch = await snd('HH', 'o', true); T(op.tail > cl.tail * 5 && ch.tail < op.tail * .3, `오픈은 길게 울리고(${(op.tail / (cl.tail + 1e-9)).toFixed(0)}배), 다시 닫으면 멎음`);
  const n = await snd('SD', ''), g = await snd('SD', 'g'), a = await snd('SD', 'a'), sx = await snd('SD', 'x'); T(g.all < n.all * .45 && a.all > n.all * 1.2 && sx.all > .01 && Math.abs(sx.all - n.all) > .005, '고스트는 여리게, 악센트는 세게, 사이드 스틱은 다른 소리');
  for (const k of ['studio', 'room', 'jazz', 'vintage', 'lofi', 'orch', 'band']) { const r = await p.evaluate(async k => { await loadKit(k); for (let i = 0; i < 30 && !(kitBufs[k] && kitBufs[k].HO && kitBufs[k].SS); i++) await new Promise(r => setTimeout(r, 100)); return !!(kitBufs[k] && kitBufs[k].HO && kitBufs[k].SS); }, k); if (!r) T(false, k + ' 킷 주법 소리 없음'); } T(true, '킷 7종 모두 주법 소리 있음');
  await b.close(); console.log(`통과 ${ok} / 실패 ${bad}`);
})().catch(e => { console.log('✘ 중단', e.message.slice(0, 400)); console.log(`통과 ${ok} / 실패 ${bad + 1}`); process.exit(1); });
