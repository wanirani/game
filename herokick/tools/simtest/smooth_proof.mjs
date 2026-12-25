#!/usr/bin/env node
// tools/simtest/smooth_proof.mjs — 끊기지 않게 하는 약속들 (ARCHITECTURE 17.1 · 17.3절). ms 는 재지 않는다: 그것은 tools/hitch.mjs 의 일이다.
//   node tools/simtest/smooth_proof.mjs [ladder] [warm] [curtain] [ease] [saved]      ladder · warm 은 브라우저 없이 몇 초, 나머지는 하나에 20초쯤
// ladder   자동 화질: 버거우면 5초 안에 한 계단, 경기 중에는 단계(low · mid …)가 바뀌지 않는다, 경기와 경기 사이에도 두 단계를 오가지 않는다
// warm     로딩 중에 굴려 보는 몸풀기 경기(scenes/match.js)가 진짜 경기를 한 틱도 바꾸지 않는다
// curtain  로딩 화면이 걷히기 전에는 경기가 흐르지 않고, 걷힌 뒤 6초 동안 셰이더를 하나도 짜지 않는다. 로딩의 그림은 주 스레드가 멈춰도 움직인다
// ease     경기 도중 계단을 끝까지 내렸다 올려도 경기장 · 셰이더를 새로 만들지 않는다
// saved    지난 실행이 남긴 단계 · 계단에서 시작한다. 뒤에 붙은 값이 없는 옛 저장도 그대로 열린다
import { createRequire } from 'node:module';
import { startServer } from '../serve.mjs';
import * as sim from '../../src/sim/index.js';
import { loadData } from '../../src/data/index.js';
import { createAutoQuality, easeOf, resolveQuality, gpuHash, TIERS } from '../../src/gfx/quality.js';

const ALL = ['ladder', 'warm', 'curtain', 'ease', 'saved'], want = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
for (const a of want) if (!ALL.includes(a)) { console.error('모르는 시험: ' + a); process.exit(2); }
let pass = 0, fail = 0;
const ok = (good, text, more = '') => { good ? pass++ : fail++; console.log(`${good ? 'PASS' : 'FAIL'}  ${text}${more === '' ? '' : '  ' + more}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** 경기 하나를 흉내 낸다: cost(단계, 계단) = 그 기기에서 프레임 하나의 ms. quiet 가 거짓이면 내내 필살기 중 */
function playMatch(a, clock, cost, sec, quiet = () => true) {
  const was = a.tier, seen = [];
  a.reset();
  let first = -1;
  const t0 = clock.t;
  while (clock.t - t0 < sec) {
    const ms = cost(a.tier, a.ease);
    clock.t += ms / 1000;
    if (clock.t - t0 > 1) a.sample(ms);
    const e = a.ease;
    if (a.pending) a.flush(quiet(clock.t - t0), false);
    if (a.ease !== e) { seen.push(a.ease); if (first < 0) first = clock.t - t0; }
    if (a.tier !== was) return { moved: true };
  }
  return { first, seen, moved: false };
}

function ladder() {
  const make = (o = {}) => { const clock = { t: 0 }; return { clock, a: createAutoQuality({ initial: 'mid', touch: true, now: () => clock.t, ...o }) }; };
  { const { a, clock } = make(), r = playMatch(a, clock, () => 40, 60);
    ok(r.first > 0 && r.first <= 5.1, '느린 기기: 첫 계단이 5초 안에 온다', r.first.toFixed(1) + '초');
    ok(!r.moved && a.tier === 'mid' && a.ease === easeOf('mid').length - 1, '느린 기기: 경기 중에는 계단만 끝까지 내려가고 단계는 그대로다', r.seen.join(' '));
    ok(a.settle() && a.tier === 'low' && a.ease === 0, '느린 기기: 다음 경기는 한 단계 아래에서 시작한다'); }
  { const { a, clock } = make(), r = playMatch(a, clock, () => 40, 30, () => false);
    ok(r.first > 0 && r.first <= 5.1, '필살기가 이어져도 첫 계단을 미루지 않는다', r.first.toFixed(1) + '초'); }
  { const { a, clock } = make(), r = playMatch(a, clock, (t, e) => 60 - 5 * e, 30);
    ok(r.seen[0] === 2 && r.seen.every((x, i) => !i || x > r.seen[i - 1]), '아주 느린 기기: 두 계단을 한 번에 내린다', r.seen.join(' ')); }
  { const { a, clock } = make(), r = playMatch(a, clock, () => 16.7, 120);
    ok(r.seen.length === 0 && !a.settle() && a.tier === 'mid', '60 fps 가 나오는 태블릿: 아무것도 바꾸지 않는다'); }
  { const { a, clock } = make({ initial: 'low' }), r = playMatch(a, clock, () => 33.3, 120);
    ok(r.seen.length === 0, '30 fps 로 묶인 화면은 느린 것으로 치지 않는다'); }
  { // 컷인처럼 잠깐만 느린 것(3초에 0.25초)에는 내리지 않는다
    const { a, clock } = make(); let n = 0;
    const r = playMatch(a, clock, () => (++n % 180 < 10 ? 50 : 16.7), 120);
    ok(r.seen.length === 0, '잠깐의 멈칫에는 화질을 내리지 않는다', r.seen.join(' ')); }
  { // 경계의 기기: mid 는 조금 버겁고(26 ms) low 는 가볍다(12 ms). 스무 경기를 이어도 단계가 오락가락하지 않는다
    const { a, clock } = make(); let turns = 0; const way = [];
    const cost = (tier, ease) => (tier === 'mid' ? 34 - 1.5 * ease : 12);
    for (let i = 0; i < 20; i++) { const r = playMatch(a, clock, cost, 150); if (r.moved) { ok(false, '경기 중에 단계가 바뀌었다'); return; } if (a.settle()) turns++; way.push(a.tier); }
    ok(turns <= 5, '경계의 기기: 스무 경기에 단계가 다섯 번 넘게 바뀌지 않고, 다시 해 보는 사이가 갈수록 길어진다', turns + '번 ' + way.map((x) => x[0]).join('')); }
  { const { a, clock } = make(); playMatch(a, clock, (t, e) => (e < 2 ? 30 : 17), 60);
    ok(a.ease === 2 && !a.settle() && a.tier === 'mid', '두 계단이면 되는 기기: 거기에 머문다', String(a.ease));
    const m = a.memory, b = createAutoQuality({ initial: m.tier, ease: m.ease, fell: m.fell, good: m.good, touch: true, now: () => clock.t });
    ok(b.ease === 2 && b.tier === 'mid', '그 계단을 다음 실행까지 기억한다', JSON.stringify(m)); }
  for (const t of TIERS) {
    const n = easeOf(t).length, q = easeOf(t).map((_, i) => resolveQuality('auto', null, { tier: t, ease: i, dpr: 2 }));
    ok(q.every((x, i) => x.ease === i && (!i || (x.renderScale <= q[i - 1].renderScale && x.particleScale <= q[i - 1].particleScale))), `${t}: 계단 ${n}개가 차례로 가벼워진다`);
    ok(['outline', 'shadows', 'shadowMapSize', 'textureMaxSize', 'crowdDensity', 'propDensity', 'anisotropy'].every((k) => q.every((x) => x[k] === q[0][k])), `${t}: 계단이 바뀌어도 새로 지어야 하는 값은 그대로다`);
  }
}

// ── 브라우저 ──
const GPU = 'Tablet GPU 740';
let br = null, srv = null;
async function open(query, { save = null, touch = true } = {}) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  srv ||= await startServer({ port: 0, quiet: true });
  br ||= await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] });
  const c = await br.newContext({ viewport: { width: 1000, height: 609 }, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
  await c.addInitScript(({ gpu, saved }) => {
    const P = WebGL2RenderingContext.prototype, g = P.getParameter, link = P.linkProgram;
    P.getParameter = function (k) { return k === 0x9246 ? gpu : g.call(this, k); };
    Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => 8, configurable: true });      // 태블릿처럼
    window.__links = 0; window.__log = [];
    P.linkProgram = function (p) { window.__links++; return link.call(this, p); };
    if (saved && !sessionStorage.seeded) { sessionStorage.seeded = 1; localStorage.setItem('herokick.autoTier', JSON.stringify(saved)); }
    const look = () => {
      const hk = window.__hk, m = hk && hk.match, load = document.querySelector('.k2-load');
      window.__log.push([performance.now(), !!load, m ? m.tick : -1, window.__links]);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, { gpu: GPU, saved: save });
  const p = await c.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto(`${srv.url}?dev=1&scene=match&home=kor&away=fra&pitch=grass&seed=5&textzoom=1.3&${query}`, { waitUntil: 'commit' });
  await p.waitForFunction(() => { const m = window.__hk && window.__hk.match, l = window.__hk && window.__hk.ctx && window.__hk.ctx.loop; return !!m && !!l && l.running && m.tick > 20 && !document.querySelector('.k2-load'); }, null, { timeout: 90000 });
  return { c, p, errs };
}
const state = (p) => p.evaluate(() => { const c = window.__hk.ctx; window.__arena ||= c.stage.active; return { tier: c.quality.name, ease: c.quality.ease, scale: c.quality.renderScale, flat: c.quality.flatShadows, bloomOff: c.quality.bloomOff, links: window.__links, same: window.__arena === c.stage.active, tick: window.__hk.match.tick, w: c.dom.canvas.width }; });

async function curtain() {
  const { c, p, errs } = await open('quality=mid');
  await wait(6000);
  const log = await p.evaluate(() => window.__log), up = log.filter((x) => x[1]), first = log.findIndex((x, i) => i > 0 && log[i - 1][1] && !x[1]);
  ok(up.length > 5 && first > 0, '로딩 화면이 떴다가 걷혔다');
  ok(up.every((x) => x[2] <= 0), '로딩 화면이 있는 동안 경기는 0 틱에 서 있다', 'tick ' + Math.max(...up.map((x) => x[2])));
  const late = log[log.length - 1][3] - log[first][3];
  ok(late === 0, '걷힌 뒤 6초 동안 짠 셰이더 0', String(late));
  ok(!errs.length, '오류 0', errs.join(' | '));
  await c.close();
  // 주 스레드를 1초 붙들어도 막대의 빛과 통로 그림이 움직이는가: 합성기가 돌리는 애니메이션인지 본다
  const c2 = await br.newContext({ viewport: { width: 1000, height: 609 }, hasTouch: true, isMobile: true }), p2 = await c2.newPage();
  await p2.goto(`${srv.url}?dev=1&scene=uilab&screen=loading&textzoom=1.3`, { waitUntil: 'commit' });
  const seen = await p2.waitForSelector('.k2-load-bar', { timeout: 30000 }).then(() => true, () => false);
  if (seen) {
    const kinds = await p2.evaluate(() => document.getAnimations().filter((a) => a.effect && a.effect.target && a.effect.target.closest('.k2-load')).map((a) => [a.animationName || 'web', a.effect.pseudoElement || a.effect.target.className, a.effect.getKeyframes().flatMap((k) => Object.keys(k)).filter((k) => !['offset', 'easing', 'composite', 'computedOffset'].includes(k))]));
    const good = new Set(['transform', 'translate', 'scale', 'rotate', 'opacity']);
    ok(kinds.length > 0 && kinds.every((k) => k[2].every((x) => good.has(x))), '로딩 화면의 움직임은 transform · opacity 뿐이다 (주 스레드가 바빠도 흐른다)', kinds.map((k) => k[0] + ':' + [...new Set(k[2])].join('+')).join(' '));
  } else ok(false, '로딩 화면을 uilab 에서 열 수 없다');
  await c2.close();
}

async function ease() {
  const { c, p, errs } = await open('quality=auto');
  const a = await state(p);
  ok(a.tier === 'mid', '태블릿은 mid 에서 시작한다', a.tier);
  // 컷인이 뜬 동안의 느린 그림은 3D 를 줄이는 까닭이 되지 않는다
  const card = await p.evaluate(() => {
    const st = window.__hk.ctx.stage, m = st.match, t = st._matchTime, f = { rawDt: 0.06 };
    st._matchTime = 99; st.auto.reset(); st.match = Object.create(m, { cine: { value: { kind: 'cutin', len: 60 } } });
    for (let i = 0; i < 300; i++) st._autoStep(f);
    const r = !!st.auto.pending; st.match = m; st._matchTime = t; return r;
  });
  ok(!card, '컷인이 뜬 동안의 느린 그림은 세지 않는다');
  const way = [];
  const step = (ms, frames) => p.evaluate(([v, n]) => { const q = window.__hk.ctx.stage.auto; for (let i = 0; i < n && !q.pending; i++) q.sample(v); }, [ms, frames]);
  // 느린 그림을 흉내 내어 계단을 하나씩: sample 은 쉬는 시간을 진짜 시계로 재므로 사이를 둔다
  for (let k = 0; k < 14 && (await state(p)).ease < 5; k++) { await step(60, 200); await wait(1250); way.push((await state(p)).ease); }
  const b = await state(p);
  ok(b.ease === 5 && b.tier === 'mid', '계단이 끝까지 내려가고 단계는 그대로다', way.join(' '));
  ok(b.flat && b.bloomOff && Math.abs(b.scale - 0.6) < 1e-6 && b.w < a.w, '빛 번짐을 끄고 그림자를 발밑 그늘로 바꾸고 해상도를 줄였다', `${a.w} -> ${b.w} px`);
  ok(b.same && b.links === a.links, '경기장도 셰이더도 새로 만들지 않았다', `셰이더 ${b.links - a.links}`);
  if (process.env.SP_SHOT) await p.screenshot({ path: process.env.SP_SHOT });
  // 올라가는 길은 다섯 창(10초)씩 걸리므로 계단 값만 0 으로 바꿔 같은 문을 지나게 한다
  await p.evaluate(() => { const s = window.__hk.ctx.stage; Object.defineProperty(s.auto, 'ease', { value: 0, configurable: true }); s._applyEase(); });
  await wait(600);
  const d = await state(p);
  ok(d.ease === 0 && !d.flat && !d.bloomOff && d.w === a.w && d.same && d.links === a.links, '다시 올려도 새로 만드는 것이 없다', `셰이더 ${d.links - a.links}`);
  ok(!errs.length, '오류 0', errs.join(' | '));
  await c.close();
}

async function saved() {
  for (const [name, s, want2] of [
    ['계단 3 에 머문 기기', { v: 1, tier: 'mid', ease: 3, fell: '', good: 0, gpu: gpuHash(GPU) }, { tier: 'mid', ease: 3 }],
    ['옛 저장 (단계만)', { v: 1, tier: 'low', gpu: gpuHash(GPU) }, { tier: 'low', ease: 0 }],
    ['다른 기기의 저장', { v: 1, tier: 'low', ease: 2, gpu: 1 }, { tier: 'mid', ease: 0 }],
  ]) {
    const { c, p, errs } = await open('quality=auto', { save: s });
    const a = await state(p);
    ok(a.tier === want2.tier && a.ease === want2.ease, name, `${a.tier} ${a.ease}`);
    ok(!errs.length, name + ': 오류 0', errs.join(' | '));
    await c.close();
  }
}

/** 몸풀기 경기를 앞에, 그리고 사이사이에 굴려도 진짜 경기의 해시는 같다 */
async function warm() {
  await loadData();
  for (const [home, away, pitch, seed] of [['kor', 'fra', 'grass', 5], ['jpn', 'eng', 'beach', 9]]) {
    const cfg = { home, away, pitch, seed, humans: [{ team: 0, device: 'touch' }], halfSeconds: 60 }, was = JSON.stringify(cfg);
    const run = (extra) => {
      const m = sim.createMatch(cfg), w = extra ? sim.createMatch(cfg) : null;
      if (w) for (let i = 0; i < 600; i++) sim.step(w, []);
      for (let i = 0; i < 2400; i++) { sim.step(m, []); if (w && i % 3 === 0) sim.step(w, []); }
      return sim.hashMatch(m);
    };
    const a = run(false), b = run(true);
    ok(a === b && JSON.stringify(cfg) === was, `${home} 대 ${away}: 몸풀기 경기 앞뒤로 진짜 경기 2,400틱의 해시가 같다`, `${a} ${b}`);
  }
}

const T = { ladder, warm, curtain, ease, saved };
for (const n of ALL) if (want.includes(n)) { console.log('── ' + n); try { await T[n](); } catch (e) { ok(false, n + ' 이 멈췄다', String(e && e.stack || e).split('\n').slice(0, 3).join(' ')); } }
if (br) await br.close();
if (srv && srv.close) await srv.close();
console.log(`${fail ? 'FAIL' : 'PASS'}  ${pass} 통과, ${fail} 실패`);
process.exit(fail ? 1 : 0);
