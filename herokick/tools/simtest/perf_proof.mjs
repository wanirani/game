#!/usr/bin/env node
// tools/simtest/perf_proof.mjs — 끊김 기록의 약속들 (src/core/perfnote.js, ARCHITECTURE 17.6절). 담당 core.
//   node tools/simtest/perf_proof.mjs [cost] [record] [game] [onefile --file 한파일.html]        cost · record 는 브라우저 없이 몇 초, game 은 진짜 경기 하나 (40초쯤). --shot 폴더 = 설정 화면의 그림을 남긴다
// cost    그림 한 장에 드는 시간과 버리는 메모리
// record  늦은 그림마다 때 · 사이 · 갈래 · 앞의 일. 여섯 경기 · 8 KB 를 넘지 않는다
// game    경기가 끝난 뒤에만 'perf' 문서에 쓴다. 다른 문서는 한 자도 달라지지 않고, 저장 파일에도 들어가지 않는다. 설정에서 열리고 복사된다
import path from 'node:path';
import v8 from 'node:v8';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { createPerfNote, addRecord, perfText, LAP, KEEP_MATCHES, MAX_BYTES, LATE } from '../../src/core/perfnote.js';

const args = process.argv.slice(2), take = (k) => { const i = args.indexOf(k); return i < 0 ? '' : args.splice(i, 2)[1]; }, SHOT = take('--shot'), FILE = take('--file');
const ALL = ['cost', 'record', 'game', ...(FILE ? ['onefile'] : [])], want = args.length ? args : ALL;
let pass = 0, fail = 0;
const ok = (good, text, more = '') => { good ? pass++ : fail++; console.log(`${good ? 'PASS' : 'FAIL'}  ${text}${more === '' ? '' : '  ' + more}`); };
const bytes = (x) => new TextEncoder().encode(JSON.stringify(x)).length;
const beat = { rate: 60, changes: 0, screen: 1000 / 60 };
const pic = () => ({ gap: 16.7, work: 8, lag: 0.2, period: 1000 / 60, screen: 1000 / 60, chip: -1, spent: 8, pace: beat });

/** 가짜 그림 칩과 렌더러: 진짜 부름의 수만 흉내 낸다 */
const fakeGl = () => ({ SYNC_STATUS: 1, SIGNALED: 2, SYNC_GPU_COMMANDS_COMPLETE: 3, mark: {}, fenceSync() { return this.mark; }, deleteSync() {}, getSyncParameter() { return 2; } });
function run(note, n, make = null) {
  const f = pic(), evs = ['kick', 'touch', 'step', 'hit', 'pass'];
  for (let i = 0; i < n; i++) {
    f.gap = 16.7; f.work = 8; if (make) make(f, i, note);
    note.begin(f); note.lap(LAP.tick); if (i % 7 === 0) note.saw(evs[i % 5]); note.lap(LAP.chars); note.lap(LAP.render); note.lap(LAP.hud); note.lap(LAP.rest); note.quality(Q); note.lap(LAP.render);
    f.spent = f.work; note.end(f);
  }
}
const Q = { name: 'mid', step: '' };

function cost() {
  const note = createPerfNote({ gl: fakeGl(), renderer: { info: { memory: { textures: 40 }, programs: new Array(45) } } });
  run(note, 20000);
  let best = 1e9, waste = 1e9;
  for (let k = 0; k < 7; k++) {
    const h = v8.getHeapStatistics().used_heap_size, t = performance.now(); run(note, 6000); best = Math.min(best, (performance.now() - t) / 6000); const d = v8.getHeapStatistics().used_heap_size - h; if (d >= 0) waste = Math.min(waste, d / 6000);
  }
  ok(best < 0.02, '그림 한 장에 0.02 ms 아래 (느린 기기 4배로도 0.1 ms 아래)', (best * 1000).toFixed(2) + ' µs');
  ok(waste < 300, '그림 한 장에 버리는 것 300 바이트 아래', waste.toFixed(0) + ' 바이트');
}

function record() {
  let clock = 0; const note = createPerfNote({ gl: fakeGl(), renderer: { info: { memory: { textures: 40 }, programs: [] } }, now: () => clock });
  run(note, 7200, (f, i, n) => { clock += f.gap; if (i === 3000) { n.saw('special'); n.sawSpecial('x'); f.gap = 95; f.work = 70; clock += 78; } if (i === 5000) { f.gap = 40; } if (i === 6000) f.gap = 25; });
  const r = note.close({ mode: 'career', gpu: 'Tablet GPU 740' });
  ok(r && r.late === 2 && r.rows.length === 2, `박자의 ${LATE}배를 넘은 그림만 늦은 그림으로 적는다`, r && r.rows.join(' ; '));
  ok(r.rows[0].endsWith('first special kick') || /first|special/.test(r.rows[0]), '늦은 그림 앞 0.2초의 일이 같이 적힌다 (드문 것부터)', r.rows[0]);
  ok(r.worst === 95 && r.gaps.reduce((a, b) => a + b, 0) === r.n - 2 && r.mode === 'career', '사이의 분포와 경기의 값', JSON.stringify({ gaps: r.gaps, work: r.work, parts: r.parts }));
  const short = createPerfNote({ now: () => clock }); run(short, 300); ok(short.close() === null, '15초가 안 되는 경기는 적지 않는다');
  // 가장 나쁜 경기 열: 늦은 그림이 줄마다 가득
  let list = [];
  for (let k = 0; k < 10; k++) { const n = createPerfNote({ gl: fakeGl(), now: () => clock }); run(n, 3000, (f, i, q) => { clock += 40; if (i % 3 === 0) { q.saw('a_rather_long_event_name_' + (i % 50)); f.gap = 1234.5; f.work = 1111; } }); list = addRecord(list, n.close({ mode: 'practice', gpu: 'ANGLE (Vendor, Some Very Long Chip Name (TM) 12345, OpenGL ES 3.2 V@0 and more and more)' })); }
  ok(list.length <= KEEP_MATCHES && list.length >= 4 && bytes({ list }) <= MAX_BYTES, `가장 나쁜 경기 열 뒤에도 ${KEEP_MATCHES}경기 · 8 KB 안`, `${list.length}경기 ${bytes({ list })} 바이트`);
  ok(perfText(list).split('\n').length === list.length + 1 && !/20\d\d-\d\d/.test(perfText(list)), '복사할 글은 경기마다 한 줄, 날짜 없음', perfText(list).length + '자');
  ok(addRecord([null, 3, 'x'], r).length === 1, '깨진 목록은 버리고 새로 시작한다');
}

async function game() {
  const { chromium } = createRequire(import.meta.url)('playwright'), { startServer } = await import('../serve.mjs');
  const srv = await startServer({ port: 0, quiet: true }), br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] });
  const c = await br.newContext({ viewport: { width: 1000, height: 609 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }), p = await c.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  try {
    await p.goto(srv.url + '?textzoom=1.3&quality=mid&mute=1', { waitUntil: 'commit' });
    await p.waitForFunction(() => document.documentElement.dataset.hk === 'ready', null, { timeout: 90000 });
    const docs = () => p.evaluate(async () => { const { gameStore } = await import('/src/core/store_wire.js'); const { store } = await gameStore(window.__hk.ctx); const o = {}; for (const id of ['profile', 'career.1', 'league', 'perf']) { const r = await store.read(id); o[id] = r.ok && r.doc ? JSON.stringify(r.doc) : ''; } return o; });
    const before = await docs();
    await p.evaluate(async () => {
      const ctx = window.__hk.ctx, { matchIntentFromParams } = await import('/src/core/params.js');
      const it = matchIntentFromParams({ home: 'kor', away: 'fra', pitch: 'grass', seed: 11, human: 'none', device: 'touch', half: 600 }, ctx.settings, ctx.save); it.context.fromParams = false; ctx.scenes.go('match', it);
    });
    await p.waitForFunction(() => { const l = window.__hk.ctx.loop, m = window.__hk.ctx.match; return l && l.running && m && m.tick > 1100; }, null, { timeout: 180000 });
    const mid = await docs();
    ok(!mid.perf, '경기 중에는 쓰지 않는다');
    const cost2 = await p.evaluate(async () => {      // 이 브라우저에서, 진짜 렌더러로
      const { createPerfNote: make, LAP: L } = await import('/src/core/perfnote.js'), n = make({ renderer: window.__hk.ctx.stage.renderer }), f = { gap: 16.7, work: 8, lag: 0, period: 16.7, screen: 16.7, chip: -1, spent: 8, pace: window.__hk.ctx.loop.pace }, q = window.__hk.ctx.quality;
      const go = (k) => { const t = performance.now(); for (let i = 0; i < k; i++) { n.begin(f); for (let j = 0; j < 14; j++) n.lap(j % 5); n.saw('kick'); n.quality(q); n.end(f); } return (performance.now() - t) / k; };
      go(500); return Math.min(go(800), go(800), go(800));
    });
    ok(cost2 < 0.05, '브라우저 안에서 그림 한 장에 0.05 ms 아래 (울타리까지)', (cost2 * 1000).toFixed(1) + ' µs');
    await p.evaluate(() => { window.__hk.ctx.match.core.dbg.push({ type: 'phase', phase: 'fulltime' }); });
    await p.waitForFunction(() => !window.__hk.ctx.match, null, { timeout: 90000 });
    let after = null;
    for (let i = 0; i < 40 && !(after && after.perf); i++) { await new Promise((r) => setTimeout(r, 500)); after = await docs(); }
    const doc = after.perf ? JSON.parse(after.perf) : { list: [] }, r = doc.list[0];
    ok(!!r && r.sec >= 15 && r.n > 200, '경기가 끝난 뒤에 한 줄이 남는다', r ? JSON.stringify({ ...r, rows: r.rows.length }) : '없음');
    if (r) ok(r.gpu && r.dpr && r.size[0] === 1000 && r.fps.length === 3 && r.tier[0] === 'mid' && r.one === 0 && bytes(doc) < MAX_BYTES, '기기와 박자와 화질이 들어 있다', `${bytes(doc)} 바이트, ` + r.rows.slice(0, 3).join(' ; '));
    const strip = (s) => (s ? s.replace(/"(rev|at|savedAt|device)":[^,}]*/g, '') : '');
    ok(['career.1', 'league'].every((k) => after[k] === before[k]), '도전 모드의 문서는 한 자도 달라지지 않았다');
    ok(!strip(after.profile).includes('"perf"'), '프로필에는 들어가지 않는다');
    const { DOC_IDS } = await import('../../src/core/store_code.js');
    ok(!DOC_IDS.includes('perf'), '저장 파일에 담는 문서의 목록에 없다 (옛 판은 모르는 문서가 든 파일을 돌려보낸다)', DOC_IDS.join(' '));
    // 설정 → 화면 → 끊김 기록
    for (const [w, h] of [[1000, 609], [844, 390]]) {
      const p = await c.newPage(); p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));      // 첫 손가락에 전체 화면이 되므로 크기마다 새 쪽
      await p.setViewportSize({ width: w, height: h });
      await p.goto(srv.url + '?scene=uilab&screen=settings&textzoom=1.3&mute=1', { waitUntil: 'commit' });
      await p.locator('.k2-settings .k2-tab', { hasText: '화면' }).tap({ timeout: 60000 });
      const row = p.locator('.k2-settings .k2-set-go', { hasText: '끊김 기록' });
      await row.waitFor({ timeout: 20000 }); await p.waitForTimeout(500);
      if (SHOT) { await row.scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(SHOT, `set_${w}.png`) }); }
      await row.tap(); await p.waitForTimeout(300); if (!(await p.locator('.k2-about-page').count())) await row.tap();
      await p.locator('.k2-about-page .k2-hd').first().waitFor({ timeout: 20000 }); await p.waitForTimeout(500);
      if (SHOT) await p.screenshot({ path: path.join(SHOT, `perf_${w}.png`) });
      const said = await p.evaluate(() => [...document.querySelectorAll('.k2-about-page > *')].map((x) => x.textContent));
      ok(said.length >= 3 && said.every((s) => s && !/perf\.|undefined|NaN/.test(s)), `${w}x${h}: 쉬운 말로 나온다`, said.slice(1).join(' | '));
      await p.evaluate(() => { document.addEventListener('copy', () => { window.__copied = String(document.getSelection()) || (document.activeElement && document.activeElement.value) || 'x'; }, { once: true }); });
      await p.locator('.k2-act', { hasText: '기록 복사하기' }).tap(); await p.waitForTimeout(300);
      const cp = await p.evaluate(() => ({ text: window.__copied || '', label: document.querySelector('.k2-act') && document.querySelector('.k2-act').textContent }));
      ok(/HKPERF1/.test(cp.text) || /복사했습니다/.test(cp.label || ''), `${w}x${h}: 단추가 글로 복사한다`, cp.label);
      if (SHOT) await p.screenshot({ path: path.join(SHOT, `perf_${w}_b.png`) });
      // 복사가 막힌 곳: 글 상자가 보이고 까닭을 말로 알린다
      const hand = await p.evaluate(async () => { document.execCommand = () => false; Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('막힘')) }, configurable: true }); document.querySelector('.k2-act').click(); await new Promise((r) => setTimeout(r, 300)); const b = document.querySelector('.k2-about-page textarea'), q = b.getBoundingClientRect(); return { w: q.width, h: q.height, has: /HKPERF1/.test(b.value), said: document.querySelector('.k2-about-page p').textContent }; });
      ok(hand.w > 200 && hand.h > 60 && hand.has && /길게 눌러/.test(hand.said), `${w}x${h}: 복사가 막히면 글을 보여 준다`, hand.said);
      if (SHOT) await p.screenshot({ path: path.join(SHOT, `perf_${w}_hand.png`) });
      await p.locator('.k2-back').last().tap(); await p.waitForTimeout(700);
      ok(await p.locator('.k2-settings').count() > 0, `${w}x${h}: 뒤로 가면 설정이다`);
      await p.close();
    }
    ok(!errs.length, '오류 0', errs.join(' | '));
  } finally { await br.close(); await srv.close(); }
}

/** 한 파일 판 (--file 파일.html): 서버 없이 file:// 로 열어 경기 하나. 기록은 브라우저의 저장에 남고, 새로 열어도 설정에서 보인다 */
async function onefile() {
  const { chromium } = createRequire(import.meta.url)('playwright'), url = pathToFileURL(path.resolve(FILE)).href;
  const br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] }), errs = [];
  const c = await br.newContext({ viewport: { width: 1000, height: 609 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const open = async (q) => { const p = await c.newPage(); p.on('pageerror', (e) => errs.push(String(e).slice(0, 200))); await p.goto(url + q, { waitUntil: 'commit' }); return p; };
  const keep = (p) => p.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])));
  try {
    const p = await open('?scene=match&home=kor&away=fra&pitch=grass&seed=11&human=0&device=touch&quality=mid&mute=1&textzoom=1.3');
    await p.waitForFunction(() => { const h = window.__hk, m = h && h.ctx && h.ctx.match; return m && h.ctx.loop && h.ctx.loop.running && m.tick > 1100; }, null, { timeout: 200000 });
    const mid = await keep(p), perfKey = (o) => Object.keys(o).filter((k) => /perf/.test(k));
    ok(!perfKey(mid).length, '한 파일: 경기 중에는 쓰지 않는다');
    await p.evaluate(() => { window.__hk.ctx.match.core.dbg.push({ type: 'phase', phase: 'fulltime' }); });
    let end = {};
    for (let i = 0; i < 70 && !perfKey(end).length; i++) { await new Promise((r) => setTimeout(r, 500)); end = await keep(p); }
    const k = perfKey(end), body = k.map((x) => end[x]).join(''), same = Object.keys(mid).filter((x) => /career|league/.test(x)).every((x) => mid[x] === end[x]);
    ok(k.length > 0 && body.length < MAX_BYTES + 400, '한 파일: 경기가 끝나면 브라우저의 저장에 남는다', `${k.join(' ')} ${body.length}자`);
    ok(/"one":1/.test(body), '한 파일로 열었다는 것이 적힌다');
    ok(same, '한 파일: 도전 모드의 저장은 그대로다');
    await p.close();
    const q = await open('?scene=menu&screen=settings&textzoom=1.3&mute=1');
    await q.locator('.k2-settings .k2-tab', { hasText: '화면' }).tap({ timeout: 90000 });
    const row = q.locator('.k2-settings .k2-set-go', { hasText: '끊김 기록' }); await row.waitFor({ timeout: 20000 }); await q.waitForTimeout(500);
    await row.tap(); await q.waitForTimeout(300); if (!(await q.locator('.k2-about-page').count())) await row.tap();
    await q.locator('.k2-about-page .k2-hd').first().waitFor({ timeout: 20000 });
    ok(true, '한 파일: 새로 열어도 설정에서 보인다', await q.locator('.k2-about-page .k2-hd').first().textContent());
    ok(!errs.length, '한 파일: 오류 0', errs.join(' | '));
  } finally { await br.close(); }
}

const T = { cost, record, game, onefile };
for (const n of ALL) if (want.includes(n)) { console.log('── ' + n); try { await T[n](); } catch (e) { ok(false, n + ' 이 멈췄다', String(e && e.stack || e).split('\n').slice(0, 4).join(' ')); } }
console.log(`${fail ? 'FAIL' : 'PASS'}  ${pass} 통과, ${fail} 실패`);
process.exit(fail ? 1 : 0);
