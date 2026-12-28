#!/usr/bin/env node
// tools/steady.mjs — 늘 드는 일 재기: 그림 하나에 주 스레드가 일한 시간(ms)을 갈래로 나눈다 (ARCHITECTURE 17.3절). 담당 tools.
//
//   node tools/steady.mjs [장면 …] [--root 폴더] [--root 다른폴더] [--pairs 3] [--cpu 1] [--quality mid] [--size 1000x609] [--dpr 2.45]
//                         [--every 1] [--n 600] [--teams kor,fra] [--pitch grass] [--special id] [--counts|--no-counts] [--gate] [--json 파일] [--detail] [--name 이름 …]
//
// 장면: play 영웅 경기에서 보통으로 뛰기 · special 소환물이 나오는 필살기 · goal 골 장면과 폭죽 · again 같은 화면에서 잇는 둘째 영웅 경기 · career 도전 모드의 동네 경기 · civic 떡케이크 리그의 시민 운동장 · lit 핫케이크 리그의 조명 켠 큰 경기장 · region 도전 모드의 지역 리그 경기 ·
//       cupcake 컵케이크 리그 · cake 케이크 리그의 홈 경기 (그 리그가 열린 판에서만) · cupfinal 열린 가장 높은 구장에서 하는 컵의 결승.
//       주지 않으면 play special goal career.
// --root 를 둘 주면 A B A B … 로 번갈아 --pairs 번 재고 견준다. 하나면 --pairs 번 (기본 1).
// --every 2 = 화면이 두 번 새로 그려질 때 한 번 그린다 (그림 하나에 두 틱). --cpu 3 = 세 배 느린 기계.
//
// 재는 법.
//   시간은 벽시계가 아니라 주 스레드가 실제로 돈 시간(thread time)이다. 개발자 도구의 기록(trace)에 남는 tts · tdur 를 쓰므로 다른 일이 도는 기계에서도 값이 흔들리지 않는다.
//   rAF 의 시각을 1/60 초씩 가는 가짜로 바꾸고 Math.random 에 씨앗을 준다. 손가락도 그림의 번호로 움직인다. 그래서 두 판은 같은 틱의 같은 장면을 그린다.
//   그리기 명령은 진짜로 보내되 꼭짓점을 하나로 줄인다: 주 스레드가 명령을 만드는 값은 그대로 남고, 소프트웨어 그림 칩만 쉰다.
//   수(그리기 · 삼각형 · 유니폼 · DOM 쓰기)는 시간을 재지 않는 따로 한 번에서 센다 (--no-counts 로 끈다). 버린 메모리는 쓰레기 치우기의 앞뒤 크기로 잰다.
// 갈래: tick 규칙과 컴퓨터의 생각 · events 사건 배달 · chars · stage(경기장의 sync 와 update) · render(행렬 · 고르기 · 그리기 명령) · fx · camera · hud · audio(그림마다의 몫) ·
//       replay(다시 보기 기록) · rest(그 밖의 rAF 안) · timers(소리 펌프 …) · style(모양 · 자리 · 칠하기 · 층 나누기) · gc(다른 갈래 안에서 돈 몫) · native(그 밖의 브라우저 일).
//       맨 위의 값(가운데 · p95 …)은 이 모두를 더한 것이다. commit 은 더하지 않는다: 그림 칩이 없는 이 기계에서 캔버스를 읽어 화면에 옮기는 값이라 화소 수를 따라가고, 태블릿에는 없다.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CLIMBS } from './career/climb.mjs';
import { OPEN_TIER } from '../src/data/career/leagues.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (k) => { const i = args.indexOf(k); if (i < 0) return false; args.splice(i, 1); return true; };
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args.splice(i, 2)[1]; };
const many = (k) => { const out = []; for (;;) { const v = opt(k, null); if (v === null) return out; out.push(v); } };
if (flag('--help')) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1).filter((l, i, all) => all.slice(0, i + 1).every((x) => x.startsWith('//'))).map((s) => s.replace(/^\/\/ ?/, '')).join('\n')); process.exit(0); }
const ROOTS = many('--root').map((r) => path.resolve(r));
if (!ROOTS.length) ROOTS.push(path.resolve(HERE, '..'));
const NAMES = many('--name');
const PAIRS = Number(opt('--pairs', ROOTS.length > 1 ? 3 : 1));
const CPU = Number(opt('--cpu', 1)), QUALITY = opt('--quality', 'mid'), EVERY = Number(opt('--every', 1)), N = Number(opt('--n', 600));
const [W, H] = opt('--size', '1000x609').split('x').map(Number), DPR = Number(opt('--dpr', 2.45));
const TEAMS = opt('--teams', 'kor,fra').split(','), PITCH = opt('--pitch', 'grass'), SPECIAL = opt('--special', '');
const JSON_OUT = opt('--json', ''), QUERY = opt('--query', '');
const GATE = flag('--gate'), DETAIL = flag('--detail'), VERBOSE = flag('--verbose'), NOCOUNT = flag('--no-counts'), ONLYCOUNT = flag('--counts');
const HERO = ['play', 'special', 'goal', 'again'], CLUBS = ['career', 'region', ...CLIMBS.map(([k]) => k), 'cupfinal'], SCENES = [...HERO, ...CLUBS];
const want = args.length ? args : SCENES.slice(0, 4);
for (const a of want) if (!SCENES.includes(a)) { console.error('모르는 장면: ' + a); process.exit(2); }

// ── 페이지 안 ────────────────────────────────────────────────────────────────

function inPage({ count, gpu, cores }) {
  const S = window.__st = { k: 0, on: false, need: 0, done: null, pics: 0, hands: false, count, sum: {}, tri: 0 };
  // 씨앗이 있는 난수
  let seed = 20261226;
  Math.random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  // 그림 칩의 이름과 코어 수: 태블릿의 것으로 (스스로 고르는 화질이 태블릿과 같게)
  const P = WebGL2RenderingContext.prototype, gp = P.getParameter;
  P.getParameter = function getParameter(k) { return k === 37446 ? gpu : gp.call(this, k); };
  Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => cores, configurable: true });
  // 그리기: 명령은 그대로, 꼭짓점은 하나
  const add = (k, n) => { if (S.on) S.sum[k] = (S.sum[k] || 0) + n; };
  const de = P.drawElements, da = P.drawArrays, dei = P.drawElementsInstanced, dai = P.drawArraysInstanced;
  if (count) {
    P.drawElements = function (m, n, t, o) { add('draws', 1); add('tris', m === 4 ? n / 3 : 0); de.call(this, m, 1, t, o); };
    P.drawArrays = function (m, f, n) { add('draws', 1); add('tris', m === 4 ? n / 3 : 0); da.call(this, m, f, 1); };
    P.drawElementsInstanced = function (m, n, t, o, c) { add('draws', 1); add('tris', m === 4 ? n / 3 * c : 0); dei.call(this, m, 1, t, o, 1); };
    P.drawArraysInstanced = function (m, f, n, c) { add('draws', 1); add('tris', m === 4 ? n / 3 * c : 0); dai.call(this, m, f, 1, 1); };
    for (const k of Object.getOwnPropertyNames(P)) if (/^uniform/.test(k) && typeof Object.getOwnPropertyDescriptor(P, k).value === 'function') { const f = P[k]; P[k] = function (...a) { add('uniforms', 1); return f.apply(this, a); }; }
    const w = (k, name, size) => { const f = P[k]; P[k] = function (...a) { add(name, 1); if (size) { const v = a[size]; if (v && v.byteLength) add('uploadKB', v.byteLength / 1024); } return f.apply(this, a); }; };
    w('useProgram', 'programs'); w('bindTexture', 'binds'); w('bindVertexArray', 'vaos'); w('bindFramebuffer', 'targets');
    w('bufferSubData', 'buffers', 2); w('bufferData', 'buffers', 1);
    for (const k of ['texSubImage2D', 'texImage2D']) { const f = P[k]; P[k] = function (...a) { add('textures', 1); const v = a[a.length - 1]; if (v && v.byteLength) add('uploadKB', v.byteLength / 1024); return f.apply(this, a); }; }
    addEventListener('DOMContentLoaded', () => {
      new MutationObserver((l) => { add('dom', l.length); }).observe(document.documentElement, { attributes: true, childList: true, characterData: true, subtree: true });
    });
  } else {
    P.drawElements = function (m, n, t, o) { de.call(this, m, 1, t, o); };
    P.drawArrays = function (m, f, n) { da.call(this, m, f, 1); };
    P.drawElementsInstanced = function (m, n, t, o, c) { dei.call(this, m, 1, t, o, 1); };
    P.drawArraysInstanced = function (m, f, n, c) { dai.call(this, m, f, 1, 1); };
  }
  // 가짜 시계의 rAF
  const real = window.requestAnimationFrame.bind(window), mark = count ? () => {} : (s) => console.timeStamp(s);
  const STEP = 16.67;
  let t0 = 0, at = -1;
  window.requestAnimationFrame = (fn) => real((t) => {
    if (t !== at) { at = t; S.k += 1; if (!t0) t0 = t; beat(); }
    fn(t0 + S.k * STEP);
  });
  S.wrap = (ctx) => {
    const sec = (o, k, name) => { const f = o && o[k]; if (typeof f !== 'function' || f.hx) return; const g = function (...a) { mark('hx>' + name); try { return f.apply(this, a); } finally { mark('hx<'); } }; g.hx = true; o[k] = g; };
    for (const [k, m] of [['stage', ctx.stage], ['chars', ctx.chars], ['fx', ctx.fx], ['camera', ctx.camera], ['hud', ctx.ui.hud], ['audio', ctx.audio]]) { sec(m, 'sync', k); sec(m, 'update', k); sec(m, 'onEvent', 'events'); }
    sec(ctx.stage, 'render', 'render'); sec(ctx.fx, 'replayTick', 'replay'); sec(ctx.fx, 'replayView', 'replay'); sec(ctx.input, 'sample', 'input');
  };
  // 손가락: 왼쪽 엄지는 스틱을 돌리고 오른쪽 엄지는 단추를 누른다. 그림의 번호로만 정한다
  let r = 7919; const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647;
  let pad = null, down = 0, stick = false, phase = 0;
  const fire = (el, type, id, x, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: id === 11, clientX: x, clientY: y, bubbles: true, cancelable: true, buttons: 1 }));
  function hands() {
    if (pad && !pad.stick.isConnected) pad = null;
    if (!pad) {
      const z = document.querySelectorAll('.tp-zone, [class*="tp-zone"]');
      pad = { stick: null, btns: null, b: [] }; for (const e of z) { if (e.querySelector('.tp-stick')) pad.stick = e; else if (e.querySelector('.tp-btn')) pad.btns = e; }
      if (!pad.stick || !pad.btns) { pad = null; return; }
      for (const b of pad.btns.querySelectorAll('.tp-btn')) { const q = b.getBoundingClientRect(); if (q.width && !/ult|pause/.test(b.dataset.key || '')) pad.b.push([q.left + q.width / 2, q.top + q.height / 2]); } }
    const k = S.h, sx = innerWidth * 0.14, sy = innerHeight * 0.74;
    if (!stick) { stick = true; fire(pad.stick, 'pointerdown', 11, sx, sy); }
    if (k % 10 === 0) { phase += (rnd() - 0.3) * 1.4; }
    if (k % 2 === 0) fire(pad.stick, 'pointermove', 11, sx + Math.cos(phase) * 60, sy + Math.sin(phase) * 45);
    if (down && --down === 1) { const b = pad.last; fire(pad.btns, 'pointerup', 12, b[0], b[1]); }
    else if (!down && k % 40 === 0 && pad.b.length) { const b = pad.last = pad.b[Math.floor(rnd() * pad.b.length)]; down = 6 + Math.floor(rnd() * 16); fire(pad.btns, 'pointerdown', 12, b[0], b[1]); }
  }
  let lastNo = 0;
  const HANDS_FROM = 60;
  function beat() {
    const h = window.__hk, l = h && h.ctx && h.ctx.loop, m = h && h.ctx && h.ctx.match;
    if (!l || !m || !l.running || l.paused) return;
    if (S.hands && m.tick >= HANDS_FROM) {
      if (!S.held) { S.held = true; seed = 77; r = 7919; phase = 0; down = 0; S.h = 0; }          // 두 판이 같은 틱에서 같은 손가락으로 시작한다
      S.h += 1; mark('hx>hands'); hands(); mark('hx<');
    }
    const quiet = m.phase === 'play' && !m.cine && !(m.ball && m.ball.sp) && !(m.spx && m.spx.show);
    if (S.plan && m.tick >= S.plan.tick && (!S.plan.quiet || quiet)) {
      if (!S.cal) { S.cal = true; mark('hx:cal'); for (let i = 0; i < 400; i++) mark('hx~'); mark('hx:lac'); return; }      // 재는 표 하나의 값 (readSteady 가 뺀다)
      const o = S.plan; S.plan = null; S.cal = false; S.sum = {}; S.need = o.n; S.pics = 0; S.from = m.tick; lastNo = l.frameNo; S.on = true;
      for (const x of o.order || []) m.core.dbg.push(x);
      mark('hx:go:' + o.name);
      return;
    }
    if (S.on) {
      if (l.frameNo !== lastNo) { S.pics += 1; lastNo = l.frameNo; }
      if (S.pics >= S.need) { S.on = false; mark('hx:end'); const f = S.done; S.done = null; if (f) f(); }
    }
  }
  /** 틱 tick 뒤의 (조용한) 때부터 n 그림을 재고 끝나면 알린다. order = 그 순간 규칙에 시킬 일 */
  S.run = (plan) => new Promise((go) => { S.done = () => go({ pics: S.pics, sum: S.sum, from: S.from }); S.plan = plan; });
}

// ── 기록 읽기 ────────────────────────────────────────────────────────────────

const CATS = ['devtools.timeline', 'disabled-by-default-devtools.timeline'];
const STYLE = new Set(['UpdateLayoutTree', 'Layout', 'PrePaint', 'Paint', 'Layerize', 'UpdateLayer', 'CompositeLayers', 'HitTest', 'IntersectionObserverController::computeIntersections', 'ParseHTML', 'ParseAuthorStyleSheet']);
export const PARTS = ['tick', 'events', 'chars', 'stage', 'render', 'fx', 'camera', 'hud', 'audio', 'replay', 'rest', 'timers', 'style', 'gc', 'native', 'commit'];

/** 기록 → { 장면: { pics: [ { all, tick, … } ], garbageKB } } */
export function readSteady(ev) {
  const go = ev.filter((e) => e.name === 'TimeStamp' && e.args.data && /^hx:/.test(e.args.data.message)).sort((a, b) => a.ts - b.ts);
  if (!go.length) return {};
  const { pid, tid } = go[0];
  const mine = ev.filter((e) => e.pid === pid && e.tid === tid && (e.ph === 'X' || e.ph === 'I') && Number.isFinite(e.tts)).sort((a, b) => a.ts - b.ts || (b.dur || 0) - (a.dur || 0));
  const out = {};
  let cost = 0;                                       // 재는 표 하나가 쓰는 주 스레드 시간 (µs): 그림마다 서른 번 남짓 찍으므로 따로 재어 뺀다
  for (let g = 0; g < go.length; g++) {
    if (go[g].args.data.message === 'hx:cal' && go[g + 1]) { cost = Math.max(0, (go[g + 1].tts - go[g].tts) / 401); continue; }
    const m = /^hx:go:(.*)$/.exec(go[g].args.data.message);
    if (!m || !go[g + 1]) continue;
    const from = go[g].ts, to = go[g + 1].ts;
    const pics = [];
    let pic = null, raf = null, stack = [], outer = null, garbage = 0, used = 0;
    const names = new Map(), open = [];                // 브라우저 일의 제 몫 (--detail)
    const put = (k, v) => { if (pic) pic[k] = (pic[k] || 0) + v; };
    for (const e of mine) {
      if (e.ts < from || e.ts > to) continue;
      const end = e.tts + (e.tdur || 0);
      if (e.ph === 'X') {
        while (open.length && open[open.length - 1].end <= e.ts) open.pop();
        const up = open[open.length - 1], ms = (e.tdur || 0) / 1000; if (up) names.set(up.name, (names.get(up.name) || 0) - ms);
        names.set(e.name, (names.get(e.name) || 0) + ms);
        if (DETAIL && pic) { const m2 = pic.names ||= {}; m2[e.name] = (m2[e.name] || 0) + ms; if (up) m2[up.name] = (m2[up.name] || 0) - ms; } open.push({ end: e.ts + e.dur, name: e.name });
      }
      if (e.name === 'RunTask') { outer = { end: e.ts + e.dur }; put('all', (e.tdur || 0) / 1000); (pic || {}).tasks?.push?.((e.tdur || 0) / 1000); continue; }
      if (e.name === 'FireAnimationFrame') { raf = { from: e.tts, end, tsEnd: e.ts + e.dur, at: e.tts, self: 0, seen: false }; stack = []; put('raf', (e.tdur || 0) / 1000); continue; }
      if (e.name === 'TimeStamp') {
        const s = e.args.data.message;
        if (!raf || e.ts > raf.tsEnd || !s.startsWith('hx')) continue;
        if (pic) { pic.marks = (pic.marks || 0) + 1; }
        if (s.startsWith('hx>')) {
          const k = s.slice(3);
          const top = stack[stack.length - 1];
          if (top) put(top.k, (e.tts - top.at - cost) / 1000);
          else if (k === 'stage' && !raf.seen) { raf.seen = true; put('tick', (e.tts - raf.at - cost) / 1000); }
          else put(raf.seen ? 'rest' : 'tick', (e.tts - raf.at - cost) / 1000);
          if (k === 'render') raf.drew = true;
          stack.push({ k, at: e.tts });
        } else if (s === 'hx<') {
          const top = stack.pop(); if (!top) continue;
          put(top.k, (e.tts - top.at - cost) / 1000);
          const up = stack[stack.length - 1];
          if (up) up.at = e.tts; else raf.at = e.tts;
          if (top.k === 'render' && !up) {             // 그림이 끝났다: 다음 그림이 시작된다
            const tail = Math.max(0, raf.end - e.tts) / 1000;
            put('rest', tail); raf.closed = true;
            const next = { tasks: [] };
            pics.push(next); raf.next = next; pic = next;
          }
        }
        continue;
      }
      if (e.name === 'MinorGC' || e.name === 'MajorGC') {
        put('gc', (e.tdur || 0) / 1000);
        const a = e.args || {}; if (a.usedHeapSizeBefore) { if (used) garbage += Math.max(0, a.usedHeapSizeBefore - used); used = a.usedHeapSizeAfter; }
        continue;
      }
      if (e.name === 'UpdateCounters') { const h = e.args.data && e.args.data.jsHeapSizeUsed; if (h) { if (used) garbage += Math.max(0, h - used); used = h; } continue; }
      if (e.name === 'Commit') { put('commit', (e.tdur || 0) / 1000); continue; }
      if (e.name === 'TimerFire') { put('timers', (e.tdur || 0) / 1000); continue; }
      if (STYLE.has(e.name) && e.ph === 'X' && !(raf && e.ts < raf.tsEnd)) { if (!outer || !outer.style || e.ts >= outer.style) { put('style', (e.tdur || 0) / 1000); if (outer) outer.style = e.ts + e.dur; } }
    }
    pics.shift(); pics.pop();
    for (const p of pics) { const own = (p.marks || 0) * cost / 1000; p.raf = Math.max(0, (p.raf || 0) - own); p.all = Math.max(0, (p.all || 0) - (p.commit || 0) - own); p.native = Math.max(0, p.all - (p.raf || 0) - (p.timers || 0) - (p.style || 0)); p.rest = (p.rest || 0) + (p.input || 0); }
    out[m[1]] = { pics, markUs: cost, garbageKB: garbage / 1024 / Math.max(1, pics.length), names: [...names].map(([k, v]) => [k, v / Math.max(1, pics.length)]).filter((x) => x[1] > 0.02).sort((a, b) => b[1] - a[1]).slice(0, 14) };
  }
  return out;
}

const quant = (a, q) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0; };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const median = (a) => quant(a, 0.5);

// ── 몰이꾼 ───────────────────────────────────────────────────────────────────

const { chromium } = createRequire(import.meta.url)('playwright');
let browser = null;
const servers = new Map();
async function serve(root) {
  if (!servers.has(root)) { const { startServer } = await import('./serve.mjs').catch(() => import(path.join(root, 'tools/serve.mjs'))); servers.set(root, await startServer({ port: 0, root, quiet: true })); }
  return servers.get(root);
}

async function measure(root, count) {
  const srv = await serve(root);
  browser ||= await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--js-flags=--expose-gc'] });
  const c = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR, hasTouch: true, isMobile: true });
  await c.addInitScript(inPage, { count, gpu: 'Tablet GPU 740', cores: 8 });
  const p = await c.newPage(), bad = [];
  p.on('pageerror', (e) => bad.push(String(e).slice(0, 200)));
  p.on('console', (m) => { if (m.type() === 'warning' && /\[hk:core\].*건너뜀:/.test(m.text())) bad.push(m.text().slice(0, 200)); });
  const cdp = await c.newCDPSession(p), bcdp = await browser.newBrowserCDPSession();
  const say = (s) => { if (VERBOSE) console.error('  ' + s); };
  const res = {};
  try {
    await p.goto(srv.url + '?textzoom=1.3&quality=' + QUALITY + (QUERY ? '&' + QUERY : ''), { waitUntil: 'commit' });
    await p.waitForFunction(() => document.documentElement.dataset.hk === 'ready', null, { timeout: 120000 });
    await p.evaluate(() => { try { window.__hk.ctx.audio.unlock(); } catch { /* 소리 없이 */ } });
    const save = want.some((x) => !HERO.includes(x)) ? JSON.parse(fs.readFileSync(path.join(root, 'tools/career/saves/t6.json'), 'utf8')) : null;
    if (want.includes('cupfinal')) save.cupfinal = await (await import(pathToFileURL(path.join(root, 'tools/career/climb.mjs')).href)).climb(OPEN_TIER);
    for (const [k, tier] of CLIMBS) if (want.includes(k)) save[k] = await (await import(pathToFileURL(path.join(root, 'tools/career/climb.mjs')).href)).climb(tier);
    /** 경기를 연다 (메뉴를 거치지 않는다) → 첫 킥오프 뒤 몇 초까지 */
    const open = async (kind) => {
      await p.evaluate(async ({ kind, teams, pitch, save, top }) => {
        const ctx = window.__hk.ctx; let it;
        if (kind !== 'hero') {
          const M = await import('/src/career/match.js'), T = await import('/src/career/state.js');
          it = M.kickoff(T.migrate(save[{ region: 'FW_season2', career: 'FW_round3' }[kind] || kind]).doc, { device: 'touch', intro: false }).intent;
          // 컵의 결승: 열린 가장 높은 리그의 구장이 가득 찬 날, 반반의 관중석, 우승컵과 금색의 띠, 골든골 (TOP_SPEC 5.3). 결승까지 뛰어 올라가지 않고 그 날의 맥락만 놓는다
          if (kind === 'cupfinal') { const v = it.context.venue; Object.assign(v, { tier: top, crowd: { 3: 2500, 4: 8000, 5: 30000 }[top], sky: 'lit', cup: 2, neutral: true }); it.context.career.cup = { id: 'kr_cup', stage: 2, final: true }; it.context.career.home = null; it.config.options.golden = true; }
        } else {
          const { matchIntentFromParams } = await import('/src/core/params.js');
          it = matchIntentFromParams({ home: teams[0], away: teams[1], pitch, seed: 11, human: '0', device: 'touch', half: 600, hazards: true }, ctx.settings, ctx.save);
          it.context.fromParams = false;
        }
        window.__went = ctx.scenes.go('match', it);
      }, { kind, teams: TEAMS, pitch: PITCH, save: kind === 'hero' ? null : save, top: OPEN_TIER });
      await p.waitForFunction(() => { const h = window.__hk; return h.ctx.loop && h.ctx.loop.running && h.ctx.match && h.ctx.match.tick >= 1; }, null, { timeout: 180000 });
      await p.evaluate((every) => { const c2 = window.__hk.ctx; const S = window.__st; S.wrap(c2); S.held = false; S.hands = true; if (c2.loop.lock) c2.loop.lock(every); else if (every === 2) c2.loop.setFps(30); }, EVERY);
    };
    const start = async () => { if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU }); await p.evaluate(() => window.gc && window.gc()); if (!count) await bcdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { recordMode: 'recordAsMuchAsPossible', traceBufferSizeInKb: 400000, includedCategories: CATS, excludedCategories: ['*'] } }); };
    const stop = async () => {
      if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      if (count) return;
      const ev = []; const on = (m) => { for (const e of m.value) if (e.ph === 'X' || e.ph === 'I') ev.push(e); };
      bcdp.on('Tracing.dataCollected', on);
      const done = new Promise((r) => bcdp.once('Tracing.tracingComplete', r));
      await bcdp.send('Tracing.end'); await done; bcdp.off('Tracing.dataCollected', on);
      const r = readSteady(ev);
      for (const [k, v] of Object.entries(r)) res[k] = v;
    };
    const TICK = 700;                    // 이 틱부터 잰다 (입장과 첫 공방 뒤)
    const reach = (t) => p.waitForFunction((x) => window.__hk.ctx.match.tick > x, t, { timeout: 180000, polling: 100 });
    const take = async (plan) => {
      say(plan.name); await start();
      const r = await p.evaluate((x) => window.__st.run(x), plan);
      await stop();
      if (count) { const o = res[plan.name] = {}; for (const [k, v] of Object.entries(r.sum)) o[k] = v / r.pics; Object.assign(o, await p.evaluate(() => { let vis = 0, all = 0, m = 0; const st = window.__hk.ctx.stage; st.scene.traverse((x) => { all += 1; if (x.matrixWorldAutoUpdate && x.matrixAutoUpdate) m += 1; }); st.scene.traverseVisible(() => { vis += 1; }); return { objects: all, visible: vis, moving: m, programsAll: st.renderer.info.programs.length }; })); }
      if (res[plan.name]) res[plan.name].from = r.from;
    };
    const over = async () => { await p.evaluate(() => { window.__st.hands = false; window.__hk.ctx.match.core.dbg.push({ type: 'phase', phase: 'fulltime' }); }); await p.waitForFunction(() => !window.__hk.ctx.match, null, { timeout: 120000 }); };
    if (want.some((x) => HERO.includes(x))) {
      say('영웅 경기'); await open('hero');
      let t = TICK; await reach(t - 240);
      if (want.includes('play')) { await take({ name: 'play', n: N, tick: t }); t += N * EVERY; }
      if (want.includes('special')) {
        const id = await p.evaluate((want2) => {
          const h = window.__hk, m = h.ctx.match, ids = m.players.flatMap((q) => ['shot', 'ultimate'].map((k) => q.d.sp[k])).filter(Boolean);
          return want2 || ids.find((x) => h.ctx.data.getSpecial(x).summon) || ids[0];
        }, SPECIAL);
        t += 90; await take({ name: 'special', n: Math.round(300 / EVERY), tick: t, quiet: true, order: [{ type: 'special', id }] }); if (res.special) res.special.id = id; t += 300;
      }
      if (want.includes('goal')) { t += 90; await take({ name: 'goal', n: Math.round(420 / EVERY), tick: t, quiet: true, order: [{ type: 'goal', team: 0 }] }); }
      if (want.includes('again')) { if (want.some((x) => HERO.indexOf(x) >= 0 && x !== 'again')) { await over(); say('둘째 영웅 경기'); await open('hero'); await reach(TICK - 240); } await take({ name: 'again', n: N, tick: TICK }); }
      if (want.some((x) => !HERO.includes(x))) await over();
    }
    const clubs = CLUBS.filter((x) => want.includes(x));
    for (const [i, kind] of clubs.entries()) { say({ career: '동네 경기', region: '지역 리그 경기', civic: '떡케이크 리그 경기', lit: '핫케이크 리그 경기', cupcake: '컵케이크 리그 경기', cake: '케이크 리그 경기', cupfinal: '컵 대회의 결승' }[kind]); await open(kind); await reach(TICK - 240); await take({ name: kind, n: N, tick: TICK }); if (i < clubs.length - 1) await over(); }
  } catch (err) { bad.push(String((err && err.message) || err).slice(0, 300)); }
  await c.close();
  res.bad = bad;
  return res;
}

// ── 표 ───────────────────────────────────────────────────────────────────────

/** 한 번 잰 것 → 갈래마다의 값 */
function digest(s) {
  if (!s || !s.pics || !s.pics.length) return null;
  const all = s.pics.map((p) => p.all), o = { n: s.pics.length, median: median(all), p95: quant(all, 0.95), p99: quant(all, 0.99), max: Math.max(...all), mean: mean(all), garbageKB: s.garbageKB, over: 100 * all.filter((x) => x > 16.67 * EVERY).length / all.length, worstTask: Math.max(0, ...s.pics.map((p) => Math.max(0, ...p.tasks))) };
  for (const k of PARTS) o[k] = mean(s.pics.map((p) => p[k] || 0));
  // 느린 그림(위 5 %)이 다른 그림보다 어디에 더 썼나 (--detail)
  const slow = s.pics.filter((p) => p.all >= o.p95), rest = s.pics.filter((p) => p.all < o.p95);
  o.slow = PARTS.filter((k) => k !== 'commit').map((k) => [k, mean(slow.map((p) => p[k] || 0)) - mean(rest.map((p) => p[k] || 0))]).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => k + ' +' + v.toFixed(2)).join(' | ');
  if (DETAIL) { const ks = new Set(s.pics.flatMap((p) => Object.keys(p.names || {}))); ks.delete('Commit');
    o.slowNames = [...ks].map((k) => [k, mean(slow.map((p) => (p.names || {})[k] || 0)) - mean(rest.map((p) => (p.names || {})[k] || 0))]).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k, v]) => k + ' +' + v.toFixed(2)).join(' | '); }
  return o;
}
const f2 = (x) => (typeof x === 'string' ? x : x === undefined || x === null || Number.isNaN(x) ? '' : Math.abs(x) >= 100 ? x.toFixed(0) : Math.abs(x) >= 10 ? x.toFixed(1) : x.toFixed(2));
function show(head, rows) {
  const w = head.map((h, i) => Math.max([...h].length, ...rows.map((r) => String(r[i]).length)));
  const line = (r) => r.map((x, i) => (i ? String(x).padStart(w[i]) : String(x).padEnd(w[i]))).join('  ');
  console.log([line(head), ...rows.map(line)].join('\n'));
}

/**
 * 한도 (--gate). 이 서버에서, --cpu 1 · mid · 그림마다 한 틱. 마지막 --root 를 본다.
 *   태블릿과 폰은 이 서버보다 2 - 4배 느리다. 두 배 느린 기기의 60, 세 배의 40, 네 배의 30 이 모두 같은 몫을 준다: 16.7 / 2 = 25 / 3 = 33.3 / 4 = 8.33 ms.
 *   p95 6.7 = 그 몫에서 다섯에 하나를 브라우저와 그림 칩에 남긴 것. median 5.3 = 거기서 다시 넷에 하나를 뜨거워진 기기에 남긴 것.
 *   시험판 7 은 네 장면에서 모두 p95 를 넘는다 (가운데 6.0 · 6.4 · 5.1 · 5.6, p95 10.6 · 9.5 · 7.8 · 8.1). 시험판 7.1 은 가운데 4.0 · 4.6 · 3.1 · 3.8, p95 6.3 · 6.3 · 5.0 · 5.9.
 * --cpu 3 이면 p99 만 본다: 33.3 = 가장 느린 박자 하나.
 * 수의 한도(COUNTS)는 시험판 7.1 의 값에 열에 하나쯤 얹은 것이다: 기계의 빠르기와 상관이 없으므로 다시 늘어나면 바로 드러난다. 화면을 줄여서 맞추는 값이 아니므로 삼각형은 보지 않는다.
 */
export const GATES = Object.freeze({ median: 5.3, p95: 6.7, slowP99: 33.3 });
export const COUNTS = Object.freeze({
  play: { draws: 45, uniforms: 170, dom: 2.3, garbageKB: 135 }, special: { draws: 56, uniforms: 200, dom: 4.1, garbageKB: 150 }, goal: { draws: 43, uniforms: 150, dom: 0.9, garbageKB: 72 },
  again: { draws: 45, uniforms: 165, dom: 1.8, garbageKB: 100 }, career: { draws: 46, uniforms: 165, dom: 2.5, garbageKB: 82 }, region: { draws: 45, uniforms: 155, dom: 2.1, garbageKB: 112 },
  // 떡케이크 · 핫케이크 리그 (2026-12-27 에 잰 값에 열에 하나). 글의 셈(dom)은 어느 장면이 걸리느냐로 1.7 ~ 2.8 사이를 오간다. 10.0 의 봇은 약속과 컵까지 뛰어 올라가서 다른 경기를 보게 되었고,
  // 그 경기에서 시험판 9 와 10.0 은 칸마다 글자까지 같은 값(civic 2.747, lit 2.633)을 쓴다 → 그 값에 열에 하나
  civic: { draws: 46, uniforms: 162, dom: 3.0, garbageKB: 95 }, lit: { draws: 46, uniforms: 168, dom: 2.9, garbageKB: 80 },
  // 컵케이크 · 케이크 리그와 컵의 결승(세 구장에서 잰 가장 큰 값: 그리기 40.8, 유니폼 122, DOM 2.4, 버린 KB 112)에 열에 하나. 그리기의 천장은 열에 하나가 아니라 시험판 8 의 41.9 다 (TOP_SPEC 8.8)
  cupcake: { draws: 41.9, uniforms: 135, dom: 2.6, garbageKB: 123 }, cake: { draws: 41.9, uniforms: 135, dom: 2.6, garbageKB: 123 }, cupfinal: { draws: 41.9, uniforms: 135, dom: 2.9, garbageKB: 123 },
});

/** 한도를 넘은 것들 → 글의 목록. m = 갈래의 가운데 값들, counts = 한 그림의 수 */
export function gate(scene, m, counts, { cpu = 1 } = {}) {
  const out = [], look = (k, v, top) => { if (!(v <= top)) out.push(`${scene}: ${k} ${f2(v)} > ${top}`); };
  if (cpu === 1) { look('median', m.median, GATES.median); look('p95', m.p95, GATES.p95); } else if (cpu >= 3) look('p99', m.p99, GATES.slowP99);
  const c = COUNTS[scene];
  if (c) { if (cpu === 1) look('garbageKB', m.garbageKB, c.garbageKB); if (counts) for (const k of ['draws', 'uniforms', 'dom']) look(k, counts[k] || 0, c[k]); }
  return out;
}

async function main() {
  const name = (i) => NAMES[i] || (ROOTS.length > 1 ? ['A', 'B', 'C', 'D'][i] : path.basename(path.dirname(ROOTS[i])));
  const runs = ROOTS.map(() => []), counts = ROOTS.map(() => null);
  if (!ONLYCOUNT) for (let n = 0; n < PAIRS; n++) for (let i = 0; i < ROOTS.length; i++) {
    const r = await measure(ROOTS[i], false); runs[i].push(r);
    if (r.bad.length) console.log(`  ${name(i)} ${n + 1}: 오류 ` + r.bad.join(' | '));
  }
  if (!NOCOUNT) for (let i = 0; i < ROOTS.length; i++) { counts[i] = await measure(ROOTS[i], true); if (counts[i].bad.length) console.log(`  ${name(i)} 세기: 오류 ` + counts[i].bad.join(' | ')); }
  const result = { roots: ROOTS, cpu: CPU, quality: QUALITY, size: [W, H, DPR], every: EVERY, scenes: {} };
  console.log(`\n== steady ==  ${W}x${H} dpr ${DPR}, cpu x${CPU}, ${QUALITY}, 그림마다 ${EVERY} 틱, ${PAIRS}번씩 · 주 스레드가 일한 ms (그림 하나)`);
  for (const sc of want) {
    const rows = [], keys = ['median', 'p95', 'p99', 'max', 'over', 'worstTask', ...PARTS, 'garbageKB'], per = [];
    for (let i = 0; i < ROOTS.length; i++) { const d = runs[i].map((r) => digest(r[sc])).filter(Boolean); const m = {}; for (const k of keys) m[k] = median(d.map((x) => x[k])); per.push({ m, d }); }
    result.scenes[sc] = ROOTS.map((_, i) => ({ name: name(i), ...per[i].m, runs: per[i].d, counts: counts[i] && counts[i][sc] }));
    console.log(`\n[${sc}]` + (runs[0][0] && runs[0][0][sc] && runs[0][0][sc].id ? ' ' + runs[0][0][sc].id : ''));
    if (!ONLYCOUNT) {
      const label = { median: '가운데', p95: 'p95', p99: 'p99', max: '가장 김', over: '한 박자를 넘긴 %', worstTask: '가장 긴 일', garbageKB: '버린 KB' };
      for (const k of keys) rows.push([label[k] || '  ' + k, ...per.map((x) => f2(x.m[k])), ...(ROOTS.length > 1 ? [per[0].m[k] ? Math.round(100 * per[1].m[k] / per[0].m[k]) + ' %' : ''] : []), ...(DETAIL ? per.map((x) => x.d.map((q) => f2(q[k])).join(' ')) : [])]);
      show(['ms', ...ROOTS.map((_, i) => name(i)), ...(ROOTS.length > 1 ? ['B/A'] : []), ...(DETAIL ? ROOTS.map((_, i) => name(i) + ' 마다') : [])], rows);
    }
    if (DETAIL) for (let i = 0; i < ROOTS.length; i++) console.log(`  ${name(i)} 느린 5 % 가 더 쓴 곳 (ms): ` + (per[i].d[0] && per[i].d[0].slow) + '\n      기록의 이름으로: ' + (per[i].d[0] && per[i].d[0].slowNames));
    if (DETAIL) for (let i = 0; i < ROOTS.length; i++) { const r = runs[i][0] && runs[i][0][sc]; if (r && r.names) console.log(`  ${name(i)} 기록의 이름마다 제 몫 (ms / 그림): ` + r.names.map(([k, v]) => k + ' ' + v.toFixed(2)).join(' | ')); }
    const cs = counts.map((c) => c && c[sc]).filter(Boolean);
    if (cs.length) { const ks = [...new Set(cs.flatMap((c) => Object.keys(c)))]; show(['수 / 그림', ...cs.map((_, i) => name(i)), ...(cs.length > 1 ? ['B/A'] : [])], ks.map((k) => ['  ' + k, ...cs.map((c) => f2(c[k])), ...(cs.length > 1 ? [cs[0][k] ? Math.round(100 * (cs[1][k] || 0) / cs[0][k]) + ' %' : ''] : [])])); }
  }
  if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(result));
  if (browser) await browser.close();
  for (const s of servers.values()) await s.close();
  let red = 0;
  if (GATE) {
    if (EVERY !== 1 || QUALITY !== 'mid' || ONLYCOUNT || (CPU !== 1 && CPU < 3)) { console.log('FAIL  --gate 는 --quality mid, --every 1, --cpu 1 또는 3 에서 잰다'); red += 1; }
    else for (const sc of want) { const last = result.scenes[sc][ROOTS.length - 1]; if (!last || !last.runs.length) { red += 1; console.log(`FAIL  ${sc}: 재지 못했다`); continue; } for (const t of gate(sc, last, last.counts, { cpu: CPU })) { red += 1; console.log('FAIL  ' + t); } }
    console.log(red ? `FAIL  ${red}` : 'PASS  늘 드는 일의 한도');
  }
  process.exit(red || runs.flat().some((r) => r.bad.length) ? 1 : 0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
