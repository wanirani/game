#!/usr/bin/env node
// tools/simtest/smooth_proof.mjs — 끊기지 않게 하는 약속들 (ARCHITECTURE 17.1 · 17.3절). ms 는 재지 않는다: 그것은 tools/hitch.mjs 의 일이다.
//   node tools/simtest/smooth_proof.mjs [auto] [warm] [curtain] [step] [saved]      auto · warm 은 브라우저 없이 몇 초, 나머지는 하나에 20초쯤
// auto     자동 화질: 경기 중에는 그림이 한 점도 달라지지 않는다. 손으로 만지는 기기(핸드폰 · 태블릿)는 경기 뒤에도 달라지지 않는다. 데스크톱만, 가장 느린 박자에서도 고르지 못했던 경기 뒤에 한 걸음, 까닭에 맞는 것 하나, 그리고 다시 돌아온다
// warm     로딩 중에 굴려 보는 몸풀기 경기(scenes/match.js)가 진짜 경기를 한 틱도 바꾸지 않는다
// curtain  로딩 화면이 걷히기 전에는 경기가 흐르지 않고, 걷힌 뒤 6초 동안 셰이더를 하나도 짜지 않는다. 로딩의 그림은 주 스레드가 멈춰도 움직인다
// step     내내 버거워도 태블릿의 그림은 경기 중에도 경기 뒤에도 그대로다. 데스크톱의 한 걸음은 줄였다 되돌려도 경기장 · 셰이더 · 표적을 새로 만들지 않는다
// saved    지난 실행이 남긴 것에서 시작한다. 옛 판이 화질을 내려 둔 저장은 온전한 mid 에서 시작한다
import { createRequire } from 'node:module';
import { startServer } from '../serve.mjs';
import * as sim from '../../src/sim/index.js';
import { loadData } from '../../src/data/index.js';
import { createAutoQuality, resolveQuality, detectTier, savedAuto, gpuHash, AUTO_RULE, STEPS, TIERS } from '../../src/gfx/quality.js';

const ALL = ['auto', 'warm', 'curtain', 'step', 'saved'], want = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
for (const a of want) if (!ALL.includes(a)) { console.error('모르는 시험: ' + a); process.exit(2); }
let pass = 0, fail = 0;
const ok = (good, text, more = '') => { good ? pass++ : fail++; console.log(`${good ? 'PASS' : 'FAIL'}  ${text}${more === '' ? '' : '  ' + more}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** 경기 하나를 흉내 낸다 (sec 초): gap(k) = 앞 그림과의 사이, f = 루프가 주는 것. → 경기 중에 바뀐 것이 있었나 */
const V = 1000 / 60, SLOW = { period: 2 * V, screen: V, slowest: true, work: 9, lag: 0, chip: -1 };
function play(a, gap, f = SLOW, sec = 120) {
  const was = a.tier + a.step; a.reset();
  let moved = false;
  for (let t = 0, k = 0; t < sec * 1000; k++) { const g = gap(k); t += g; a.sample(g, f); if (a.tier + a.step !== was) moved = true; }
  return moved;
}
const even = () => 2 * V, rough = (k) => (k % 3 === 0 ? 4 * V : 2 * V);      // 30 의 박자에서 고른 것 · 셋에 하나가 두 배 늦은 것

function auto() {
  const make = (o = {}) => createAutoQuality({ initial: 'mid', ...o });      // 걸음은 데스크톱의 것이다
  const chip = { ...SLOW, chip: 1 }, cpu = { ...SLOW, work: 31 };
  for (const [name, f] of [['칩이 버겁다', chip], ['처리기가 버겁다', cpu]]) {      // 소유자의 조건: 화질을 낮추지 말고
    const a = make({ touch: true, step: 'chip', falls: 1 }), was = a.step; let moved = false;
    for (let i = 0; i < 6; i++) { moved = play(a, rough, f, 120) || moved; if (a.settle() || a.step || a.tier !== 'mid') moved = true; }
    const q = resolveQuality('auto', null, { tier: a.tier, step: 'chip', touch: true, dpr: 2.45 });
    ok(!moved && !was && q.renderScale === 1 && !q.bloomOff && q.pixelRatio === 1.25, `손으로 만지는 기기: 30 도 고르지 못한 경기가 여섯 번 이어져도 그림은 온전한 mid 그대로다 (${name})`, `${a.tier} ${q.renderScale}`);
  }
  { const a = make(), moved = play(a, rough, chip, 300);
    ok(!moved, '30 도 고르지 못한 기기: 경기 중에는 아무것도 바뀌지 않는다', JSON.stringify(a.seen));
    ok(a.settle() === 'step' && a.step === 'chip' && a.tier === 'mid', '그 경기가 끝난 뒤에 한 걸음 (칩이 버거웠으면 해상도)', a.step);
    play(a, rough, chip, 300); ok(a.settle() === 'tier' && !a.step && a.tier === 'low', '데스크톱은 그래도 버거우면 그다음에 한 단계'); }
  { const a = make(); play(a, rough, cpu); a.settle(); const q = resolveQuality('auto', null, { tier: 'mid', step: a.step, dpr: 2 });
    ok(a.step === 'cpu' && q.renderScale === 1, '처리기가 버거운 기기: 해상도는 건드리지 않는다', `${a.step}, 해상도 ${q.renderScale}`); }
  // 잰 값 그대로 (늦은 그림의 일 / 사이, 밀림): 처리기가 버거운 기기는 울타리가 무엇이라 하든 해상도를 건드리지 않는다. 칩이 버거운 기기는 많이 밀려 보여도 칩이다
  for (const [name, share, lag, flag, want2] of [['처리기 x3', 0.44, 7.2, 1, 'cpu'], ['처리기 x3 의 가벼운 쪽', 0.32, 2, 1, 'cpu'], ['처리기 x5', 0.51, 20, 0, 'cpu'], ['칩', 0.04, 19, 0, 'chip'], ['칩, 울타리가 비었다고 할 때', 0.06, 27.8, -1, 'chip']]) {
    const a = make(); play(a, rough, { ...SLOW, work: share * 4 * V, lag, chip: flag }); a.settle();
    const q = resolveQuality('auto', null, { tier: a.tier, step: a.step, dpr: 2.45 });
    ok(a.step === want2 && (want2 === 'chip') === (q.renderScale < 1), `누구의 것인가: ${name}`, `${a.step} 해상도 ${q.renderScale}`);
  }
  { const a = make(); play(a, rough, { ...chip, slowest: false }); ok(a.settle() === '' && !a.step, '박자가 더 내려갈 곳이 있는 동안의 늦음은 세지 않는다'); }
  { const a = make(); play(a, even); ok(a.settle() === '' && !a.step, '30 이 고르게 나오는 기기: 그림은 온전하다'); }
  { const a = make(); play(a, (k) => (k % 90 < 4 ? 5 * V : 2 * V), chip); ok(a.settle() === '' && !a.step, '잠깐씩의 멈칫에는 줄이지 않는다'); }
  { const a = make(); play(a, (k) => (k < 200 ? rough(k) : even()), chip); ok(a.settle() === '' && !a.step, '처음 몇 초만 버거웠던 경기 뒤에는 줄이지 않는다'); }
  { // 돌아오기: 걸음 뒤에 고르게 간 경기 셋이면 온전한 그림을 다시. 또 버거우면 여섯, 열둘 …
    const a = make(), way = []; let turns = 0;
    for (let i = 0; i < 30; i++) { play(a, a.step ? even : rough, chip, 60); if (a.settle()) turns++; way.push(a.step ? '.' : 'O'); }
    ok(way.indexOf('O') === 3 && turns <= 7, '줄인 그림은 고른 경기 셋 뒤에 온전한 그림으로 돌아와 보고, 또 버거울 때마다 사이가 두 배로 길어진다', way.join('') + ` 바뀐 수 ${turns}`);
    const b = make({ step: 'chip', falls: 1 }); for (let i = 0; i < 3; i++) { play(b, even, SLOW, 60); b.settle(); }
    ok(!b.step, '가벼워진 기기는 온전한 그림으로 돌아온다'); }
  { const q0 = resolveQuality('auto', null, { tier: 'mid', dpr: 2.45 });
    for (const step of Object.keys(STEPS)) {
      const q = resolveQuality('auto', null, { tier: 'mid', dpr: 2.45, step }), diff = Object.keys(q0).filter((k) => JSON.stringify(q[k]) !== JSON.stringify(q0[k]) && k !== 'step');
      ok(diff.length === 1, `걸음 '${step}' 이 바꾸는 것은 하나다`, diff.join(' ')); }
    ok(['low', 'mid', 'high'].every((n) => { const q = resolveQuality(n, null, { tier: 'mid', step: 'chip', touch: true, dpr: 2.45 }); return q.name === n && !q.step && q.renderScale === 1 && !q.bloomOff; }), '손으로 고른 낮음 · 중간 · 높음에는 걸음이 없다'); }
  { const at = Date.now(), gpu = 'Tablet GPU 740', env = (saved, o = {}) => ({ touch: true, dpr: 2.45, cores: 8, memoryGB: 8, gpu, saved, ...o }), now = { rule: AUTO_RULE, gpu: gpuHash(gpu) };
    ok(detectTier(null, env({ v: 1, tier: 'low', ease: 3, gpu: gpuHash(gpu) })) === 'mid' && !savedAuto({ v: 1, tier: 'low', ease: 3, gpu: gpuHash(gpu) }, gpu, true), '옛 판이 낮음까지 내려 둔 태블릿도 온전한 mid 에서 시작한다');
    ok(detectTier(null, env(null, { cores: 4 })) === 'mid', '코어가 넷인 폰도 mid 에서 시작한다');
    const kept = (h, touch) => savedAuto({ ...now, step: 'chip', at: at - h * 3600e3, beat: { fps: 30 } }, gpu, touch, at);
    ok(kept(1, false).step === 'chip' && kept(1, false).beat && kept(13, false).step === '' && !kept(13, false).beat, '줄인 걸음과 느린 박자는 반나절이 지나면 잊는다');
    ok(kept(1, true).step === '' && kept(1, true).beat && !kept(13, true).beat, '손으로 만지는 기기는 저장에 걸음이 남아 있어도 온전한 그림에서 시작한다 (느린 박자는 기억한다)'); }
  { // 데스크톱: 걸음 다음에 한 단계, 그리고 돌아온다
    const a = createAutoQuality({ initial: 'high' }); play(a, rough, chip); a.settle(); const s1 = a.tier + a.step; play(a, rough, chip); a.settle(); const s2 = a.tier + a.step;
    const quick = { period: V, screen: V, slowest: false, work: 3, lag: 0, chip: 0 }; let n = 0; while (a.tier === 'mid' && n < 20) { play(a, () => V, quick, 30); a.settle(); n += 1; }
    ok(s1 === 'highchip' && s2 === 'mid' && a.tier === 'high', '데스크톱: 걸음 → 한 단계 아래 → 가벼운 경기 뒤에 돌아온다', `${s1} ${s2} ${n}경기 뒤 ${a.tier}`); }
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
const state = (p) => p.evaluate(() => { const c = window.__hk.ctx; window.__arena ||= c.stage.active; const po = c.stage.post; return { tier: c.quality.name, step: c.quality.step, scale: c.quality.renderScale, bloomOff: c.quality.bloomOff, links: window.__links, same: window.__arena === c.stage.active, tick: window.__hk.match.tick, w: c.dom.canvas.width, full: po.full && po.full.w, drawn: po.drawn && po.drawn.w, textures: c.stage.renderer.info.memory.textures }; });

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

/** 내내 버거운 경기: 60초의 늦은 그림을 넣는다 → 컷인이 뜬 동안 센 것(card) · 그 밖에 센 것(open) · 경기 중에 화질이 그대로였나(same) */
const tired = (p) => p.evaluate((V2) => {
    const st = window.__hk.ctx.stage, m = st.match, t = st._matchTime, f = { rawDt: 0, period: 2 * V2, screen: V2, slowest: true, work: 8, lag: 0, chip: 1 }, q = window.__hk.ctx.quality;
    const run = () => { for (let i = 0; i < 1500; i++) { f.rawDt = (i % 3 ? 2 : 4) * V2 / 1000; st._autoStep(f); } return { ...st.auto.seen }; };
    st._matchTime = 99; st.auto.reset(); st.match = Object.create(m, { cine: { value: { kind: 'cutin', len: 60 } } });
    const card = run(); st.match = m; const open = run(); st._matchTime = t;
    return { card, open, same: q === window.__hk.ctx.quality };
  }, 1000 / 60);

async function step() {
  { // 태블릿: 내내 버거운 경기가 끝나도 다음 경기의 그림은 같다
    const { c, p, errs } = await open('quality=auto');
    const a = await state(p);
    ok(a.tier === 'mid' && !a.step && a.scale === 1, '태블릿은 온전한 mid 에서 시작한다', a.tier);
    const seen = await tired(p); await p.evaluate(() => { const st = window.__hk.ctx.stage; window.__settled = st.auto.settle(); st._applyStep(); }); await wait(500);
    const b = await state(p);
    ok(seen.open.bad > 5 && (await p.evaluate(() => window.__settled)) === '' && !b.step && b.tier === 'mid' && b.scale === 1 && !b.bloomOff && b.drawn === a.full && b.w === a.w, '태블릿: 내내 버거웠던 경기 뒤에도 해상도와 빛 번짐이 그대로다', `${b.drawn} / ${b.full} px`);
    ok(!errs.length, '오류 0', errs.join(' | ')); await c.close();
  }
  const { c, p, errs } = await open('quality=auto', { touch: false, save: { v: 1, rule: AUTO_RULE, at: Date.now(), gpu: gpuHash(GPU), tier: 'mid' } });      // 데스크톱의 mid
  const a = await state(p);
  ok(a.tier === 'mid' && !a.step && a.scale === 1, '데스크톱은 지난 실행의 단계에서 시작한다', a.tier);
  // 내내 버거운 경기: 60초의 늦은 그림을 넣는다. 컷인이 뜬 동안의 것은 세지 않는다 (화면을 덮은 그림의 무게다)
  const seen = await tired(p);
  ok(seen.card.wins === 0, '컷인이 뜬 동안의 느린 그림은 세지 않는다');
  ok(seen.open.bad > 5 && seen.same, '내내 버거워도 경기 중에는 화질이 그대로다', JSON.stringify(seen.open));
  await wait(300);
  const go = (v) => p.evaluate((s) => { const st = window.__hk.ctx.stage; if (s) st.auto.settle(); else Object.defineProperty(st.auto, 'step', { value: '', configurable: true }); st._applyStep(); }, v);
  await go('settle'); await wait(500);      // 경기와 경기 사이에 불리는 문
  const b = await state(p);
  ok(b.step === 'chip' && b.tier === 'mid' && Math.abs(b.scale - 0.85) < 1e-6 && !b.bloomOff, '한 걸음: 그리는 부분만 0.85 배', `${b.drawn} / ${b.full} px`);
  ok(b.same && b.links === a.links && b.textures === a.textures && b.w === a.w && b.full === a.full && Math.abs(b.drawn - a.full * 0.85) <= 1, '경기장 · 셰이더 · 표적 · 화면의 크기를 새로 만들지 않았다', `셰이더 ${b.links - a.links}, 질감 ${b.textures - a.textures}`);
  if (process.env.SP_SHOT) await p.screenshot({ path: process.env.SP_SHOT });
  await go(''); await wait(500);
  const d = await state(p);
  ok(!d.step && d.scale === 1 && d.drawn === a.full && d.same && d.links === a.links, '되돌려도 새로 만드는 것이 없다', `셰이더 ${d.links - a.links}`);
  ok(!errs.length, '오류 0', errs.join(' | '));
  await c.close();
}

async function saved() {
  const now = { v: 1, rule: AUTO_RULE, at: Date.now(), gpu: gpuHash(GPU) };
  for (const [name, s, want2, q = 'auto', touch = true] of [
    ['옛 판이 낮음으로 내려 둔 기기', { v: 1, tier: 'low', ease: 3, fell: 'mid', falls: 2, good: 0, gpu: gpuHash(GPU) }, 'mid 1'],
    ['옛 판이 해상도를 0.6 까지 줄여 둔 기기', { v: 1, tier: 'mid', ease: 5, gpu: gpuHash(GPU) }, 'mid 1'],
    ['지난 경기 뒤에 한 걸음 줄여 둔 태블릿', { ...now, tier: 'mid', step: 'chip', falls: 1 }, 'mid 1'],
    ['지난 경기 뒤에 한 걸음 줄인 데스크톱', { ...now, tier: 'mid', step: 'chip', falls: 1 }, 'mid 0.85', 'auto', false],
    ['다른 기기의 저장', { ...now, tier: 'mid', step: 'chip', gpu: 1 }, 'mid 1'],
    ['손으로 고른 중간', { ...now, tier: 'mid', step: 'chip' }, 'mid 1', 'mid'],
    ['손으로 고른 낮음', { ...now, tier: 'mid' }, 'low 1', 'low'],
  ]) {
    const { c, p, errs } = await open('quality=' + q, { save: s, touch });
    const a = await state(p);
    ok(`${a.tier} ${a.scale}` === want2, name, `${a.tier} ${a.scale}`);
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

const T = { auto, warm, curtain, step, saved };
for (const n of ALL) if (want.includes(n)) { console.log('── ' + n); try { await T[n](); } catch (e) { ok(false, n + ' 이 멈췄다', String(e && e.stack || e).split('\n').slice(0, 3).join(' ')); } }
if (br) await br.close();
if (srv && srv.close) await srv.close();
console.log(`${fail ? 'FAIL' : 'PASS'}  ${pass} 통과, ${fail} 실패`);
process.exit(fail ? 1 : 0);
