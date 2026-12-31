#!/usr/bin/env node
// tools/hitch.mjs — 끊김 재기: 정해진 길을 진짜 브라우저로 걸으며, 멈칫한 그림마다 까닭(파일 · 줄)을 적는다 (ARCHITECTURE 17.3절). 담당 tools.
//
//   node tools/hitch.mjs [길 …] [--root 폴더] [--size 1000x609] [--dpr 2] [--cpu 1] [--quality tablet|auto|low|mid|high|ultra] [--draw]
//                        [--trace] [--gate] [--json 파일] [--top 12] [--teams kor,fra] [--pitch grass] [--matches 6] [--net 10] [--runs 1]
//   --all 비슷한 필살기도 모두 (specials)
//   길을 주지 않으면 menu quick specials career 를 차례로. 하나에 1 ~ 3분.
//
// menu      첫 화면(누름 문 · 인트로 · 타이틀) → 메인 메뉴의 모든 줄 → 팀 고르기의 3D 방 → 경기장 → 경기 설정 → VS 까지 갔다가 돌아온다
// quick     메뉴 → 경기(골 · 다시 보기 · 하프타임 · 종료 · 결과) → 메뉴 → 다른 경기장에서 둘째 경기. --behind 면 전반의 골을 모두 상대가 넣는다: 하프타임과 결과에 코치의 한마디가 나오는 길
// specials  한 경기에서 두 팀의 필살기를 모두 한 번씩, 그다음 또 한 번씩: 처음과 둘째를 견준다 (소환물 · 컷인 · 격돌)
// career    도전 모드: 허브 → 상점의 세 탭 → 경기 앞 → 동네 경기 → 기록
// civic     떡케이크 리그: 허브 → 경기 앞 → 시민 운동장의 홈 경기 → 기록 → 다음 경기    lit  핫케이크 리그의 조명 켠 큰 경기장에서 같은 길
// cupcake   컵케이크 리그에서 같은 길 · cake 케이크 리그에서 같은 길 (그 리그가 열린 판에서만)    cup  열린 가장 높은 리그의 컵의 날: 허브 → 경기 앞 → 컵 경기 → 기록 → 다음 날
// drop      기기가 단계를 버티지 못해 둘째 경기가 낮은 단계로 시작한다: 모든 필살기를 그 단계에서 한 번씩 (처음 쓰는 셰이더 · 그림이 남았는가)
// six       경기 여섯을 잇는다: 메모리 · 질감 · 프로그램이 쌓이는가
// profile   보통으로 뛰는 25초: 그림 하나에 드는 ms 를 함수마다 (멈칫이 아니라 늘 드는 일)
// load      타이틀 · 메뉴 · 첫 경기 · 둘째 경기까지의 시간과 받은 MB (--net N 이면 N Mbit 로 묶는다)
//
// 재는 법. 페이지에 붙는 탐침이 rAF 사이의 시간과 WebGL · JSON · 소리 풀기 · 저장 · 2D 읽기를 이름과 부른 곳까지 적는다. 이 기계의 소프트웨어 렌더러는 진짜 그림 칩과
// 상관이 없으므로 보통은 그리기 명령(draw*)만 비워 두고 잰다: 남는 것은 주 스레드의 일 = 게임의 코드가 만든 멈칫이다 (--draw 면 그리기까지).
// 칩에서 멈추는 까닭(프로그램 짜기 · 질감 올리기 · 되읽기)은 ms 대신 수로 센다. --trace 는 개발자 도구와 같은 기록을 떠서 멈칫마다 쓰인 시간을 갈래와 함수로 나눈다.
// --quality tablet = 태블릿이 스스로 고르는 단계: 그림 칩의 이름과 코어 수를 태블릿의 것으로 알려 주고 'auto' 로 둔다 (자동 내리기도 산다).
//
// --gate 의 한도: LIMIT (아래). 넘으면 끝 코드 1.
// --cpu 3 --gate 는 둘째 한도 LIMIT_SLOW 로 잰다: 세 배 느린 기계에서, 벽시계가 아니라 주 스레드가 실제로 돈 시간(기록의 tdur)으로. 그림 하나에 든 일이 그 순간의 박자
//   (loop.pace.period, 박자가 없는 판은 화면의 간격)를 넘으면 그 그림은 늦는다. 다른 일이 도는 기계에서도 비슷한 값이 나온다.
//   그래도 한 번의 값은 되풀이되지 않는다 (같은 판을 두 번 재면 한도 가까이의 마디가 한 번은 붉고 한 번은 푸르다: 시험판 10.0 의 심사). 그러므로 --cpu 3 --gate 의 판정은
//   --runs 3 (같은 길을 세 번 걸어 마디마다 가운데 값) 으로 내리거나, 앞 판을 --root 로 같은 때에 재어 나란히 놓고 읽는다. 프로그램 · 큰 질감의 수는 세 번 가운데 가장 큰 것으로 본다

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CLIMBS } from './career/climb.mjs';
import { OPEN_TIER } from '../src/data/career/leagues.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const LIMIT_CPU = 3;             // 이만큼 느리게 하면 둘째 한도로 잰다
const args = process.argv.slice(2);
const flag = (k) => { const i = args.indexOf(k); if (i < 0) return false; args.splice(i, 1); return true; };
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args.splice(i, 2)[1]; };
if (flag('--help')) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1).filter((l, i, all) => all.slice(0, i + 1).every((x) => x.startsWith('//'))).map((s) => s.replace(/^\/\/ ?/, '')).join('\n')); process.exit(0); }
const ROOT = path.resolve(opt('--root', path.join(HERE, '..')));
const [W, HT] = opt('--size', '1000x609').split('x').map(Number);
const DPR = Number(opt('--dpr', 2));
const CPU = Number(opt('--cpu', 1));
const QUALITY = opt('--quality', 'tablet');
const TOP = Number(opt('--top', 12));
const TEAMS = opt('--teams', 'kor,fra').split(',');
const PITCH = opt('--pitch', 'grass');
const MATCHES = Number(opt('--matches', 6));
const NET = Number(opt('--net', 0));
const RUNS = Math.max(1, Number(opt('--runs', 1)) || 1);      // --gate: 같은 길을 몇 번 걸어 가운데 값으로 보는가
const JSON_OUT = opt('--json', '');
const BEHIND = flag('--behind');
const SLOW = CPU >= LIMIT_CPU;
const DRAW = flag('--draw'), TRACE = flag('--trace'), GATE = flag('--gate'), ALL = flag('--all'), VERBOSE = flag('--verbose');
const WALKS = ['menu', 'quick', 'specials', 'career', ...CLIMBS.map(([k]) => k), 'cup', 'drop', 'six', 'profile', 'load'];
const want = args.length ? args : ['menu', 'quick', 'specials', 'career'];
for (const a of want) if (!WALKS.includes(a)) { console.error('모르는 길: ' + a); process.exit(2); }

/**
 * 막이 걷힌 뒤(play 로 적힌 마디: 입장부터 종료까지)의 한도. 늦추지 않은 기계(--cpu 1)에서 잰다.
 * textures = texturePx 보다 넓은 그림을 올린 수 (256 x 256 까지는 세지 않는다). 전광판(BOARD)만 따로 센다: 골 · 하프타임처럼 알릴 것이 바뀔 때 한 번 다시 그려
 * 한 장을 올린다. 없앨 수 없는 일이라 수 대신 한 장의 ms 로 묶는다 (boardMs)
 */
export const LIMIT = Object.freeze({ programs: 0, textures: 0, boardMs: 8, longTasks: 0, longMs: 50, texturePx: 256 * 256 });
const BOARD = '512x288';
/**
 * --cpu 3 의 한도 (LIMIT 의 수에 더한다). late = 일이 박자를 넘긴 그림의 % (마디마다) · longTasks = longMs 를 넘긴 일의 수 · steps = 경기 중에 화질이 바뀐 수.
 * late 10: 루프는 늦은 그림이 12 % 를 넘으면 그 박자를 버티지 못한다고 본다 (core/loop.js MISS_SOME). longMs 60: 30 의 박자의 1.8배 = 끊김 기록이 '늦은 그림' 이라 부르는 길이.
 * 넘긴 일의 길이는 처음 두 그림(마디를 바꾸며 재는 도구의 몫)을 빼고 센다
 */
export const LIMIT_SLOW = Object.freeze({ cpu: LIMIT_CPU, late: 10, longMs: 60, longTasks: 0, steps: 0 });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ── 페이지 안의 탐침 ─────────────────────────────────────────────────────────

function probe({ draw, gpu, cores, texturePx, board, thread }) {
  const now = () => performance.now();
  const H = window.__hx = { sec: 'load', marks: [], ev: [], frames: [], tasks: [], loaf: [], sum: {}, bytes: 0 };
  H.section = (name, kind = 'wait') => { H.sec = name; H.marks.push({ name, kind, t: now() }); performance.mark('hx:' + name); };
  H.section('start', 'load');
  Error.stackTraceLimit = 40;
  /** 부른 곳: src/ 의 가장 안쪽 세 줄 */
  const where = () => {
    const out = [];
    for (const l of String(new Error().stack).split('\n').slice(2)) {
      const m = /(?:at )?(?:async )?([^ (]*)? ?\(?https?:\/\/[^/]+\/(.*?):(\d+):\d+\)?$/.exec(l.trim());
      if (m && !m[2].startsWith('vendor/') && m[2].endsWith('.js')) { out.push(m[2] + ':' + m[3] + (m[1] ? ' ' + m[1] : '')); if (out.length >= 4) break; }
    }
    return out;
  };
  const note = (k, ms, info, at) => H.ev.push({ t: now(), sec: H.sec, k, ms: Math.round(ms * 100) / 100, info, at });
  const add = (k, ms) => { const s = H.sum[H.sec] || (H.sum[H.sec] = {}); const o = s[k] || (s[k] = [0, 0]); o[0] += 1; o[1] += ms; };

  // ── WebGL ──
  const P = WebGL2RenderingContext.prototype;
  const shaderName = new WeakMap(), progShaders = new WeakMap();
  const wrap = (name, after, { always = false } = {}) => {
    const f = P[name]; if (!f) return;
    P[name] = { [name](...a) { const t = now(); const r = f.apply(this, a); const ms = now() - t; add(name, ms); if (after) after(a, ms, r); return r; } }[name];
  };
  const ss = P.shaderSource;
  // 이름 없는 셰이더는 자기 유니폼의 이름으로 알아본다
  const KNOWN = new Set('modelViewMatrix projectionMatrix modelMatrix viewMatrix normalMatrix cameraPosition isOrthographic toneMappingExposure diffuse opacity map mapTransform alphaMap alphaTest instanceMatrix color uv'.split(' '));
  P.shaderSource = function shaderSource(sh, src) {
    const m = /#define SHADER_NAME (.*)/.exec(src), t = /#define SHADER_TYPE (.*)/.exec(src);
    const own = [...src.matchAll(/^\s*uniform\s+(?:\w+\s+)?\w+\s+(\w+)/gm)].map((x) => x[1]).filter((n) => !KNOWN.has(n)).slice(0, 4).join(',');
    shaderName.set(sh, ((t && t[1]) || '') + ' ' + ((m && m[1]) || '') + (own ? ' {' + own + '}' : ''));
    return ss.call(this, sh, src);
  };
  const as = P.attachShader;
  P.attachShader = function attachShader(p, sh) { progShaders.set(p, shaderName.get(sh) || ''); return as.call(this, p, sh); };
  wrap('compileShader');
  wrap('linkProgram', (a, ms) => note('program', ms, (progShaders.get(a[0]) || '').trim(), where()));
  for (const n of ['getProgramParameter', 'getShaderParameter', 'getProgramInfoLog', 'getShaderInfoLog', 'getActiveUniform', 'getUniformLocation', 'getActiveAttrib', 'getError', 'finish', 'clientWaitSync', 'checkFramebufferStatus']) {
    wrap(n, (a, ms) => { if (ms > 2) note('gpuwait', ms, n, where()); });
  }
  const fb = P.checkFramebufferStatus;
  wrap('readPixels', (a, ms) => note('readback', ms, a[2] + 'x' + a[3], where()));
  const texSize = (a) => {
    const s = a[a.length - 1];
    if (s && typeof s === 'object' && !ArrayBuffer.isView(s)) return [s.naturalWidth || s.videoWidth || s.displayWidth || s.width || 0, s.naturalHeight || s.videoHeight || s.displayHeight || s.height || 0, s.currentSrc || (s.constructor && s.constructor.name) || ''];
    return null;
  };
  const upload = (name, dims) => wrap(name, (a, ms) => {
    const s = texSize(a) || dims(a);
    if (!s || !(s[0] > 0)) return;
    const data = a[a.length - 1];
    if (!data && data !== 0) return;                       // 자리만 잡는다 (렌더 타깃)
    if (typeof data === 'number') return;
    H.bytes += s[0] * s[1] * 4;
    const kind = s[0] + 'x' + s[1] === board ? 'board' : s[0] * s[1] > texturePx ? 'texture' : 'texsmall';
    if (Math.max(s[0], s[1]) >= 64 || ms > 1) note(kind, ms, s[0] + 'x' + s[1] + (s[2] ? ' ' + String(s[2]).replace(/^.*\/assets\//, '') : ''), where());
  });
  upload('texImage2D', (a) => [a[3], a[4], '']);
  upload('texSubImage2D', (a) => [a[4], a[5], '']);
  upload('texImage3D', (a) => [a[3], a[4], '']);
  upload('texSubImage3D', (a) => [a[5], a[6], '']);
  wrap('texStorage2D'); wrap('texStorage3D'); wrap('generateMipmap', (a, ms) => { if (ms > 2) note('mipmap', ms, '', where()); });
  wrap('bufferData', (a, ms) => { const d = a[1], n = d && d.byteLength ? d.byteLength : typeof d === 'number' ? d : 0; if (n > 65536) note('buffer', ms, Math.round(n / 1024) + ' KB', where()); });
  wrap('bufferSubData', (a, ms) => { if (ms > 2) note('buffer', ms, 'sub ' + Math.round(((a[2] && a[2].byteLength) || 0) / 1024) + ' KB', where()); });
  for (const n of ['renderbufferStorage', 'renderbufferStorageMultisample']) wrap(n, (a, ms) => note('target', ms, a.slice(-2).join('x'), where()));
  if (!draw) for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) P[n] = function drawSkipped() { H.draws = (H.draws || 0) + 1; };
  if (gpu) {
    const gp = P.getParameter;
    P.getParameter = function getParameter(k) { return k === 37446 ? gpu : gp.call(this, k); };
    if (cores) Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => cores, configurable: true });
  }

  // ── 그 밖 ──
  const jp = JSON.parse;
  JSON.parse = function parse(s, r) { const t = now(); const v = jp(s, r); const ms = now() - t; if (s && s.length > 20000) note('json', ms, Math.round(s.length / 1024) + ' KB', where()); return v; };
  const js = JSON.stringify;
  JSON.stringify = function stringify(...a) { const t = now(); const v = js.apply(JSON, a); const ms = now() - t; if (v && v.length > 20000) note('json', ms, 'write ' + Math.round(v.length / 1024) + ' KB', where()); return v; };
  const da = BaseAudioContext.prototype.decodeAudioData;
  BaseAudioContext.prototype.decodeAudioData = function decodeAudioData(b, ...x) { note('decode', 0, Math.round(((b && b.byteLength) || 0) / 1024) + ' KB', where()); return da.call(this, b, ...x); };
  const cb = BaseAudioContext.prototype.createBuffer;
  BaseAudioContext.prototype.createBuffer = function createBuffer(...a) { const t = now(); const r = cb.apply(this, a); const ms = now() - t; add('createBuffer', ms); if (ms > 1) note('audiobuf', ms, (a[1] / a[2]).toFixed(1) + ' s', where()); return r; };
  const gid = CanvasRenderingContext2D.prototype.getImageData;
  CanvasRenderingContext2D.prototype.getImageData = function getImageData(...a) { const t = now(); const r = gid.apply(this, a); note('read2d', now() - t, a[2] + 'x' + a[3], where()); return r; };
  const di = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function drawImage(...a) { const t = now(); const r = di.apply(this, a); const ms = now() - t; add('drawImage', ms); if (ms > 3) note('draw2d', ms, (a[0] && (a[0].currentSrc || a[0].width + 'x' + a[0].height) || '').toString().replace(/^.*\/assets\//, ''), where()); return r; };
  const si = Storage.prototype.setItem;
  Storage.prototype.setItem = function setItem(k, v) { const t = now(); si.call(this, k, v); const ms = now() - t; if (String(v).length > 4000 || ms > 1) note('save', ms, k + ' ' + Math.round(String(v).length / 1024) + ' KB', where()); };
  for (const [C, n] of [[Element.prototype, 'getBoundingClientRect']]) { const f = C[n]; C[n] = { [n](...a) { const t = now(); const r = f.apply(this, a); const ms = now() - t; add(n, ms); if (ms > 2) note('layout', ms, n, where()); return r; } }[n]; }
  for (const n of ['offsetWidth', 'offsetHeight', 'offsetTop', 'offsetLeft']) { const d = Object.getOwnPropertyDescriptor(HTMLElement.prototype, n); Object.defineProperty(HTMLElement.prototype, n, { configurable: true, get() { const t = now(); const v = d.get.call(this); const ms = now() - t; add(n, ms); if (ms > 2) note('layout', ms, n, where()); return v; } }); }
  for (const n of ['clientWidth', 'clientHeight', 'scrollWidth', 'scrollHeight']) { const d = Object.getOwnPropertyDescriptor(Element.prototype, n); Object.defineProperty(Element.prototype, n, { configurable: true, get() { const t = now(); const v = d.get.call(this); const ms = now() - t; add(n, ms); if (ms > 2) note('layout', ms, n, where()); return v; } }); }

  // ── 그림 사이의 시간 ──
  let last = 0, shown = -1;
  const tick = () => {
    const t = now();
    if (thread) {      // 앞 rAF 뒤에 그림이 하나 나왔으면 기록에 금을 긋는다: 금과 금 사이의 일이 그 그림의 것이다
      const l = window.__hk && window.__hk.ctx && window.__hk.ctx.loop;
      if (l && l.running && !l.paused && l.frameNo !== shown) { shown = l.frameNo; console.timeStamp('hxp:' + (l.pace && l.pace.period ? l.pace.period : 1000 / 60).toFixed(2) + ':' + H.sec); }
    }
    if (last) {
      const x = window.__hk && window.__hk.ctx, m = x && x.match, q = x && x.quality ? x.quality.name + (x.quality.renderScale && x.quality.renderScale !== 1 ? '@' + x.quality.renderScale : '') : '';
      if (q !== H.tier) { if (H.tier) note('tier', 0, H.tier + ' > ' + q, []); H.tier = q; }
      H.frames.push([Math.round(t * 10) / 10, Math.round((t - last) * 10) / 10, H.sec, m ? m.tick : -1, m ? m.phase : '']);
    }
    last = t;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) H.tasks.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true }); } catch { /* 없음 */ }
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) H.loaf.push({ t: e.startTime, d: e.duration, b: e.blockingDuration, r: e.renderStart, s: e.styleAndLayoutStart, x: e.scripts.map((s) => [s.invoker, (s.sourceURL || '').replace(/^https?:\/\/[^/]+\//, ''), s.sourceFunctionName, s.sourceCharPosition, Math.round(s.duration), Math.round(s.forcedStyleAndLayoutDuration)]) });
    }).observe({ type: 'long-animation-frame', buffered: true });
  } catch { /* 없음 */ }
}

// ── 개발자 도구의 기록 → 멈칫마다의 까닭 ─────────────────────────────────────

const CATS = ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'v8.execute', 'v8', 'blink.user_timing', 'disabled-by-default-v8.cpu_profiler', 'toplevel'];
const KIND = {
  MinorGC: '쓰레기 치우기', MajorGC: '쓰레기 치우기', 'V8.GCScavenger': '쓰레기 치우기', 'V8.GC_MC_BACKGROUND_MARKING': null,
  UpdateLayoutTree: '모양 계산', Layout: '자리 계산', PrePaint: '그리기 준비', Paint: '칠하기', Layerize: '층 나누기', Commit: '넘기기', ParseHTML: 'HTML 읽기', ParseAuthorStyleSheet: 'CSS 읽기',
  'v8.compile': '코드 짜기', 'v8.compileModule': '코드 짜기', 'V8.CompileCode': '코드 짜기', 'v8.produceCache': '코드 짜기', EvaluateScript: '코드 짜기', 'v8.evaluateModule': '모듈 시작', 'Decode Image': '그림 풀기', 'Decode LazyPixelRef': '그림 풀기', ImageDecodeTask: '그림 풀기',
};

async function traceStart(cdp, cats = CATS) { await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { recordMode: 'recordAsMuchAsPossible', includedCategories: cats, excludedCategories: ['*'] } }); }
async function traceStop(cdp) {
  const ev = [];
  const on = (m) => { for (const e of m.value) ev.push(e); };
  cdp.on('Tracing.dataCollected', on);
  const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
  await cdp.send('Tracing.end');
  await done;
  cdp.off('Tracing.dataCollected', on);
  return ev;
}

/** 기록 → 긴 일의 목록. 게임 화면의 주 스레드에서 한 번에 limit 를 넘긴 일만 */
export function readTrace(ev, limit = 50) {
  const names = ev.filter((e) => e.name === 'thread_name' && e.args.name === 'CrRendererMain');
  const marks = ev.filter((e) => e.cat && e.cat.includes('blink.user_timing') && e.name.startsWith('hx:')).sort((a, b) => a.ts - b.ts);
  const pid = marks.length ? marks[0].pid : names.length ? names[0].pid : 0;
  const main = names.find((e) => e.pid === pid);
  if (!main) return [];
  const mine = ev.filter((e) => e.pid === pid && e.tid === main.tid && e.ph === 'X' && e.dur > 0).sort((a, b) => a.ts - b.ts || b.dur - a.dur);
  // 표본: ProfileChunk (호출 나무는 조각마다 이어 온다)
  const nodes = new Map(), samples = [];
  const head = ev.find((e) => e.name === 'Profile' && e.pid === pid && e.tid === main.tid);
  if (head) {
    let t = head.args.data.startTime;
    const chunks = ev.filter((e) => e.name === 'ProfileChunk' && e.pid === pid && e.id === head.id).sort((a, b) => a.ts - b.ts);
    for (const c of chunks) {
      const d = c.args.data, cp = d.cpuProfile || {};
      for (const n of cp.nodes || []) nodes.set(n.id, n);
      const dt = d.timeDeltas || [];
      (cp.samples || []).forEach((s, i) => { t += dt[i] || 0; samples.push([t, s, dt[i] || 0]); });
    }
  }
  const label = (n) => {
    const f = n.callFrame, u = (f.url || '').replace(/^https?:\/\/[^/]+\//, '').replace(/\?.*$/, '');
    return { fn: f.functionName || '(이름 없음)', url: u, line: (f.lineNumber | 0) + 1 };
  };
  const secAt = (ts) => { let s = '-'; for (const m of marks) { if (m.ts > ts) break; s = m.name.slice(3); } return s; };
  const tasks = mine.filter((e) => (e.name === 'RunTask' || e.name === 'ThreadControllerImpl::RunTask') && e.dur / 1000 > limit);
  const seen = new Set(), out = [];
  for (const k of tasks) {
    const key = Math.round(k.ts / 100); if (seen.has(key)) continue; seen.add(key);
    const end = k.ts + k.dur;
    const kinds = {};
    // 겹친 일은 바깥 것만 센다
    let till = 0;
    for (const e of mine) {
      if (e.ts < k.ts || e.ts > end) continue;
      const kn = KIND[e.name]; if (!kn) continue;
      if (e.ts < till) continue;
      till = e.ts + e.dur;
      kinds[kn] = (kinds[kn] || 0) + e.dur / 1000;
    }
    const by = new Map(), leaf = new Map();
    for (const [t, id, dt] of samples) {
      if (t < k.ts || t > end) continue;
      let n = nodes.get(id), first = true, hit = null;
      while (n) {
        const l = label(n);
        if (first) { const s = l.fn + (l.url ? ' ' + l.url.split('/').pop() + ':' + l.line : ''); leaf.set(s, (leaf.get(s) || 0) + dt / 1000); first = false; }
        if (!hit && l.url.startsWith('src/')) { hit = l.url + ':' + l.line + ' ' + l.fn; break; }
        n = nodes.get(n.parent);
      }
      if (hit) by.set(hit, (by.get(hit) || 0) + dt / 1000);
    }
    if (!by.size && [...leaf].filter(([a]) => /^(\(program\)|\(idle\)|tick$|mark$)/.test(a)).reduce((n, x) => n + x[1], 0) > 0.8 * (k.dur / 1000)) continue;      // 기록을 켜고 끄는 멈칫은 게임의 것이 아니다
    const best = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([a, ms]) => [a, Math.round(ms)]);
    out.push({ sec: secAt(k.ts), t: (k.ts - (marks[0] ? marks[0].ts : 0)) / 1000, ms: Math.round(k.dur / 1000), kinds: Object.fromEntries(Object.entries(kinds).map(([a, b]) => [a, Math.round(b)]).filter((x) => x[1] >= 3)), src: best(by, 5), leaf: best(leaf, 4) });
  }
  return out;
}

/** 가벼운 기록 (--cpu 3): 일의 이름과 스레드 시간만 */
const CATS_WORK = ['devtools.timeline', 'disabled-by-default-devtools.timeline'];
/** 기록 → { 마디: [ { work, period, task } ] }: 보인 그림마다 주 스레드가 돈 ms · 그때의 박자 · 가장 긴 일. Commit(칩이 없는 이 기계가 캔버스를 읽는 값)은 뺀다 */
export function readWork(ev) {
  const marks = ev.filter((e) => e.name === 'TimeStamp' && e.args.data && /^hxp:/.test(e.args.data.message)).sort((a, b) => a.ts - b.ts), out = {};
  if (marks.length < 2) return out;
  const { pid, tid } = marks[0];
  const mine = ev.filter((e) => e.pid === pid && e.tid === tid && e.ph === 'X' && (e.name === 'RunTask' || e.name === 'Commit')).sort((a, b) => a.ts - b.ts);
  let i = 0;
  for (let k = 0; k + 1 < marks.length; k++) {
    const [, period, ...sec] = marks[k + 1].args.data.message.split(':'), o = { work: 0, period: Number(period), task: 0 };
    while (i < mine.length && mine[i].ts < marks[k].ts) i++;
    let task = 0;
    for (; i < mine.length && mine[i].ts < marks[k + 1].ts; i++) {
      const ms = (mine[i].tdur || 0) / 1000;
      if (mine[i].name === 'Commit') { o.work -= ms; task -= ms; } else { o.task = Math.max(o.task, task); task = ms; o.work += ms; }
    }
    o.task = Math.max(o.task, task);
    (out[sec.join(':')] ||= []).push(o);
  }
  return out;
}

// ── 몰이꾼 ───────────────────────────────────────────────────────────────────

const TABLET = { gpu: 'Tablet GPU 740', cores: 8 };
const GL = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info', '--js-flags=--expose-gc'];

let srv = null, browser = null;
const { chromium } = createRequire(import.meta.url)('playwright');

class Walk {
  constructor(name) { this.name = name; this.traces = []; this.bad = []; this.net = 0; this.work = {}; }

  async open(query = '') {
    const { startServer } = await import('./serve.mjs');
    srv ||= await startServer({ port: 0, root: ROOT, quiet: true });
    browser ||= await chromium.launch({ args: GL });
    this.c = await browser.newContext({ viewport: { width: W, height: HT }, deviceScaleFactor: DPR, hasTouch: true, isMobile: true });
    const tablet = QUALITY === 'tablet' || QUALITY === 'auto';
    await this.c.addInitScript(probe, { draw: DRAW, gpu: tablet ? TABLET.gpu : '', cores: tablet ? TABLET.cores : 0, texturePx: LIMIT.texturePx, board: BOARD, thread: SLOW });
    const p = this.p = await this.c.newPage();
    p.on('pageerror', (e) => this.bad.push(String(e).slice(0, 200)));
    p.on('console', (m) => { if (VERBOSE && m.type() !== 'debug') console.error('  [page]', m.text().slice(0, 200)); });
    this.cdp = await this.c.newCDPSession(p);
    await this.cdp.send('Network.enable');
    this.cdp.on('Network.loadingFinished', (e) => { this.net += e.encodedDataLength; });
    if (NET) await this.cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: (NET * 1e6) / 8, uploadThroughput: (NET * 1e6) / 8 });
    if (CPU > 1) await this.cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
    this.bcdp = await browser.newBrowserCDPSession();
    if (TRACE) await traceStart(this.bcdp); else if (SLOW) await traceStart(this.bcdp, CATS_WORK);
    const q = new URLSearchParams('textzoom=1.3' + (query ? '&' + query : ''));
    if (!tablet) q.set('quality', QUALITY);
    this.t0 = Date.now();
    await p.goto(srv.url + '?' + q, { waitUntil: 'commit' });
  }

  /** 마디를 연다. kind: load 처음 받기 · menu 메뉴 · wait 기다림(로딩) · play 경기 */
  async sec(name, kind) {
    if (TRACE && this.tracing) { this.traces.push(...readTrace(await traceStop(this.bcdp), LIMIT.longMs)); await traceStart(this.bcdp); }
    if (SLOW && !TRACE && this.tracing) { this.eat(await traceStop(this.bcdp)); await traceStart(this.bcdp, CATS_WORK); }
    this.tracing = true;
    if (VERBOSE) console.error(`  ${((Date.now() - this.t0) / 1000).toFixed(1).padStart(6)}s ${name}`);
    await this.p.evaluate(([n, k]) => window.__hx.section(n, k), [name, kind]);
  }
  eat(ev) { for (const [k, v] of Object.entries(readWork(ev))) (this.work[k] ||= []).push(...v); }
  cur() { return this.p.evaluate(() => { const u = window.__hk && window.__hk.ctx && window.__hk.ctx.ui; return u && u.cur ? u.cur.name : null; }); }
  async until(name, rest = 0, ms = 90000) {
    const list = Array.isArray(name) ? name : [name];
    // 시험판 11 의 소식 한 장(career_up)은 기다리는 화면 위에 뜬다: 단추 하나로 닫는다. 몇 장이 이어질 수 있다
    for (let i = 0; i < 9; i++) {
      await this.p.waitForFunction((l) => { const u = window.__hk && window.__hk.ctx && window.__hk.ctx.ui; return !!(u && u.cur && l.includes(u.cur.name)); }, [...list, 'career_up'], { timeout: ms }).catch(async () => { throw new Error(`${list.join('|')} 화면이 오지 않는다 (지금 ${await this.cur()})`); });
      if (rest) await wait(rest);
      if ((await this.cur()) !== 'career_up') return;
      await this.tap('ok', 400);
    }
  }
  /** 지금 화면의 칸을 손가락으로 누른다: 이름(key) 또는 값(value) 또는 보이는 글 */
  async tap(want2, rest = 500) {
    const at = await this.p.evaluate((x) => {
      const u = window.__hk.ctx.ui, c = u.cur; if (!c) return null;
      const box = (n) => { if (!n || !n.getBoundingClientRect) return null; const b = n.getBoundingClientRect(); return b.width ? [b.left + b.width / 2, b.top + b.height / 2] : null; };
      const it = c.items.find((i) => i.key === x || i.value === x);
      if (it) { const b = box(it.node || it.el); if (b) return b; }
      const n = [...c.el.querySelectorAll('button,[role=button],.k2-btn')].find((e) => e.textContent.replace(/\s+/g, ' ').includes(x) && e.getBoundingClientRect().width);
      return box(n);
    }, want2);
    if (!at) throw new Error(`누를 것이 없다: ${want2} (${await this.cur()}: ${await this.p.evaluate(() => ((window.__hk.ctx.ui.cur || {}).items || []).map((i) => i.key || i.value).join(' '))})`);
    await this.p.touchscreen.tap(at[0], at[1]);
    if (rest) await wait(rest);
  }
  async at(x, y, rest = 300) { await this.p.touchscreen.tap(x, y); await wait(rest); }
  ready() { return this.p.waitForFunction(() => document.documentElement.dataset.hk === 'ready', null, { timeout: 120000 }); }
  play(ms = 120000) { return this.p.waitForFunction(() => { const m = window.__hk && window.__hk.match; return !!m && m.phase === 'play' && window.__hk.ctx.loop && window.__hk.ctx.loop.running; }, null, { timeout: ms }); }
  phase(list, ms = 90000) { return this.p.waitForFunction((l) => { const m = window.__hk && window.__hk.match; return !m || l.includes(m.phase); }, list, { timeout: ms }); }
  sc(o) { return this.p.evaluate((x) => { try { return window.__hk.match.phase !== 'ended' && (window.__sc ? window.__sc(x) : window.__hk.ctx.match && window.__hk.scenario(x)); } catch (e) { return String(e); } }, o); }
  /** 메모리. 쓰레기 치우기를 억지로 시키므로 그 멈칫이 게임의 것으로 세이지 않게 따로 마디를 둔다 */
  async mem() { await this.sec('메모리 재기', 'wait'); const m = await this._mem(); await wait(300); await this.sec('그 뒤', 'menu'); return m; }
  _mem() { return this.p.evaluate(() => { if (window.gc) window.gc(); const s = window.__hk.ctx.stage.info(); return { heapMB: Math.round(performance.memory.usedJSHeapSize / 1e5) / 10, textures: s.textures, geometries: s.geometries, programs: s.programs, textureMB: s.textureMB, quality: window.__hk.ctx.quality.name }; }); }

  async close() {
    if (TRACE) this.traces.push(...readTrace(await traceStop(this.bcdp), LIMIT.longMs)); else if (SLOW) this.eat(await traceStop(this.bcdp));
    const r = await this.p.evaluate(() => { const H = window.__hx; return { marks: H.marks, ev: H.ev, frames: H.frames, tasks: H.tasks, loaf: H.loaf, sum: H.sum, errors: window.__hk ? window.__hk.errors.map((e) => e.msg) : [] }; });
    await this.c.close();
    return { ...r, walk: this.name, work: this.work, traces: this.traces, bad: [...this.bad, ...r.errors], net: this.net, mems: this.mems || [], times: this.times || {}, notes: this.notes || [] };
  }
}

/** 타이틀까지: 누름 문 → 인트로 → 타이틀 → 메뉴 */
async function toMenu(w) {
  await w.ready();
  await wait(1500);
  await w.sec('intro', 'menu');
  await w.at(W / 2, HT * 0.55, 200);
  await w.p.waitForFunction(() => { const s = document.querySelector('.ui-screen'); return s && ['title', 'menu'].includes(s.dataset.screen); }, null, { timeout: 60000 });
  await wait(2500);
  await w.sec('title', 'menu');
  for (let i = 0; i < 20 && (await w.cur()) !== 'menu'; i++) await w.at(W / 2, HT * 0.55, 900);
  await w.until('menu', 1500);
}

const RUN = {};

RUN.menu = async (w) => {
  await w.open();
  await toMenu(w);
  await w.sec('main-idle', 'menu'); await wait(3000);
  const rows = await w.p.evaluate(() => window.__hk.ctx.ui.cur.items.map((i) => i.key || i.value));
  w.notes = [rows.join(' ')];
  for (const [id, name] of [['help', 'help'], ['settings', 'settings'], ['cup', 'cup'], ['dream', 'dream'], ['practice', 'practice'], ['career', 'career_slots']]) {
    if (!rows.includes(id)) continue;
    await w.sec(id, 'menu');
    await w.tap(id, 1800);
    for (let i = 0; i < 4 && (await w.cur()) !== 'menu'; i++) { await w.p.keyboard.press('Escape'); await wait(1000); }
    await w.until('menu', 700);
  }
  await w.sec('teamselect', 'menu');
  await w.tap('quick', 0); await w.until('teamselect', 2500);
  for (const t of ['fra', 'jpn', 'egy', 'kor']) { await w.sec('팀 ' + t, 'menu'); await w.tap(t, 1800); }
  await w.sec('경기장', 'menu'); await choose(w, 'kor', 'teamselect'); await choose(w, 'fra', 'pitchselect');
  for (const g of ['beach', 'moon', 'volcano', 'grass']) await w.tap(g, 1000);
  await w.sec('경기 설정', 'menu'); await choose(w, 'grass', 'matchoptions');
  await w.sec('VS', 'menu'); await w.tap('next', 0); await w.until('vs', 2500);
};

/** 메뉴에서 경기가 도는 데까지 손가락으로 */
async function quickMatch(w, { home = TEAMS[0], away = TEAMS[1], pitch = PITCH, n = 1 } = {}) {
  await w.sec(n + ':고르기', 'menu');
  await w.tap('quick', 0); await w.until(['teamselect', 'vs'], 1200);
  if ((await w.cur()) === 'vs') {
    // 한 번 고른 뒤로는 대결 화면에서 시작한다 (POLISH_SPEC 7.1): 작은 단추로 팀 둘과 경기장만 바꾼다
    for (const [chip, id, screen] of [['team', home, 'teamselect'], ['foe', away, 'teamselect'], ['pitch', pitch, 'pitchselect']]) {
      await w.tap(chip, 0); await w.until(screen, 1200); await w.tap(id, 700); await w.tap('act', 0); await w.until('vs', chip === 'pitch' ? 200 : 1200);
    }
  } else {
    await choose(w, home, 'teamselect'); await choose(w, away, 'pitchselect'); await choose(w, pitch, 'matchoptions');
    await w.tap('next', 0); await w.until('vs', 200);       // 대결 화면은 잠시 뒤 스스로 넘어간다: 그 앞에 누른다
  }
  await start(w, n, 'go');
}
/** 칸을 고르고 '결정' 까지 눌러 다음 화면으로 */
async function choose(w, id, next) {
  const same = () => w.p.evaluate(() => window.__hk.ctx.ui.cur && window.__hk.ctx.ui.cur.el.dataset.n || '');
  await w.tap(id, 700);
  const before = await w.p.evaluate(() => { const u = window.__hk.ctx.ui; window.__was = u.cur; return u.cur && u.cur.name; });
  if (before !== next || next === 'teamselect') await w.tap('act', 0).catch(() => w.tap('next', 0));
  await w.p.waitForFunction((n) => { const u = window.__hk.ctx.ui; return u.cur && u.cur !== window.__was && u.cur.name === n; }, next, { timeout: 20000 });
  await wait(1200); void same;
}
/** 경기를 여는 단추 → 로딩 → 첫 그림 → 킥오프 */
async function start(w, n, key) {
  await w.sec(n + ':로딩', 'wait');
  if (key !== 'go' || (await w.cur()) === 'vs') await w.tap(key, 0).catch(async (e) => { if (key !== 'go' || await w.cur()) throw e; });   // 대결 화면이 먼저 스스로 넘어갔으면 누를 것이 없다
  const t = Date.now();
  await w.p.waitForFunction(() => { const h = window.__hk; return h.match && h.scene === 'match' && h.readyState === 'ready' && h.ctx.loop && h.match.tick > 1; }, null, { timeout: 120000 });
  (w.times ||= {})['match' + n] = Date.now() - t;
  await w.sec(n + ':입장', 'play');
  await w.play();
  await wait(700);
}
/** ms 동안 손가락으로 뛴다: 왼쪽 엄지는 스틱을 돌리고 오른쪽 엄지는 단추를 누른다 */
async function hands(w, ms, seed = 1) {
  let r = seed * 7919 % 2147483647; const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647;
  const send = (type, touchPoints) => w.cdp.send('Input.dispatchTouchEvent', { type, touchPoints }).catch(() => {});
  const pad = await w.p.evaluate(() => { const o = {}; for (const b of document.querySelectorAll('.tp-btn')) { const q = b.getBoundingClientRect(); if (q.width) o[b.dataset.key] = [q.left + q.width / 2, q.top + q.height / 2]; } return o; });
  const keys = Object.keys(pad), sx = W * 0.14, sy = HT * 0.74;
  const t0 = Date.now(); let stick = { x: sx, y: sy, id: 1 };
  await send('touchStart', [stick]);
  while (Date.now() - t0 < ms) {
    const a = rnd() * 6.28; stick = { x: sx + Math.cos(a) * 60, y: sy + Math.sin(a) * 45, id: 1 };
    await send('touchMove', [stick]); await wait(160);
    if (keys.length) { const k = pad[keys[Math.floor(rnd() * keys.length)]]; await send('touchStart', [stick, { x: k[0], y: k[1], id: 2 }]); await wait(90 + rnd() * 260); await send('touchEnd', [stick]); }
    await wait(120);
    if (!(await w.p.evaluate(() => !!window.__hk.match && window.__hk.match.phase === 'play').catch(() => false))) break;
  }
  await send('touchEnd', []);
}
/** 규칙이 하는 일을 시킨다 (__hk.scenario 와 달리 화면을 다시 맞추지 않는다: 그것도 멈칫이다) */
const order = (w, sc) => w.p.evaluate((x) => { const m = window.__hk.match; if (!m || m.phase === 'ended') return false; m.core.dbg.push(x); return true; }, sc);
const inPlay = (w, ms = 60000) => w.p.waitForFunction(() => { const m = window.__hk.match; return !m || (m.phase === 'play' && !m.cine && !(m.ball && m.ball.sp) && !(m.spx && m.spx.show)); }, null, { timeout: ms });

/** 한 경기의 여러 마디: 뛰기 · 골 · 하프타임 · 종료 · 결과 */
async function playMatch(w, n, { sec = 60, goals = 2, after = 'result' } = {}) {
  await w.sec(n + ':뛰기', 'play'); await hands(w, sec * 500, n);
  for (let i = 0; i < goals; i++) {
    await inPlay(w); await w.sec(`${n}:골${i + 1}`, 'play');
    await order(w, { type: 'goal', team: BEHIND ? 1 : i % 2 }); await w.phase(['goal']); await w.play();
    await wait(500);
  }
  // 첫 빠른 대전은 반이 60초다: 시계를 되돌려 두지 않으면 빠른 기계에서 하프타임이 저절로 먼저 오고, 아래의 '1초 남음' 이 후반을 끝내 버린다
  await w.sec(n + ':뛰기2', 'play'); await order(w, { type: 'clock', secondsLeft: sec }); await hands(w, sec * 500, n + 10);
  await inPlay(w); await w.sec(n + ':하프타임', 'play');
  await order(w, { type: 'clock', secondsLeft: 1 }); await w.phase(['halftime']); await w.play(); await wait(1500);
  await inPlay(w); await order(w, { type: 'goal', team: 0 }); await w.phase(['goal']); await w.play(); await inPlay(w);
  await w.sec(n + ':종료', 'play');
  await order(w, { type: 'clock', secondsLeft: 1 }); await w.phase(['fulltime', 'ended']);
  await w.p.waitForFunction(() => !window.__hk.ctx.match, null, { timeout: 60000 });
  await w.sec(n + ':결과', 'menu'); await w.until(after, 3500);
}

RUN.quick = async (w) => {
  w.mems = [];
  await w.open(); await toMenu(w); await quickMatch(w); await playMatch(w, 1); w.mems.push(await w.mem());
  await w.sec('메뉴로', 'menu'); await w.tap('menu', 0); await w.until('menu', 2500);
  await quickMatch(w, { home: TEAMS[2] || 'jpn', away: TEAMS[3] || 'eng', pitch: process.env.HX_PITCH2 || 'beach', n: 2 }); await playMatch(w, 2, { sec: 30, goals: 1 }); w.mems.push(await w.mem());
};

/** 두 팀의 필살기를 모두: 종류별로, rounds 번씩 */
async function allSpecials(w, rounds) {
  const list = await w.p.evaluate(() => {
    const h = window.__hk, m = h.match, by = {};
    for (const p of m.players) for (const [k, id] of Object.entries(p.d.sp)) if (id) (by[k] ||= []).push(id);
    return ['shot', 'dribble', 'defense', 'save', 'ultimate'].flatMap((k) => (by[k] || []).map((id) => { const s = h.ctx.data.getSpecial(id); return { k, id, s: s.summon || '', like: [k, s.archetype, s.element, s.summon || ''].join() }; }));
  });
  // 갈래 · 원소 · 소환물이 같은 것은 하나만 (--all 이면 모두)
  const seen = new Set(), pick = list.filter((x) => ALL || (!seen.has(x.like) && seen.add(x.like)));
  for (const round of rounds) for (const s of pick) {
    await inPlay(w); await wait(200);
    await w.sec(`${round}:${s.k}:${s.id}${s.s ? '@' + s.s : ''}`, 'play');
    await order(w, { type: 'clock', secondsLeft: 50 });
    await order(w, { type: 'special', id: s.id });
    await wait(900); await inPlay(w); await wait(300);
  }
}

RUN.specials = async (w) => {
  await w.open(); await toMenu(w); await quickMatch(w);
  await w.sec('1:뛰기', 'play'); await hands(w, 6000);
  await allSpecials(w, [1, 2]);
};

RUN.drop = async (w) => {
  await w.open(); await toMenu(w); await quickMatch(w);
  await w.sec('1:뛰기', 'play'); await hands(w, 4000); await inPlay(w);
  // 칩이 고른 30 도 버티지 못하는 기기를 흉내 낸다: 경기 중에는 아무것도 바뀌지 않고, 다음 경기가 한 걸음 줄인 그림으로 시작한다 (quality.js settle).
  // pending 이 있는 자동 화질은 시험판 7 까지의 계단이다
  await w.sec('계단 내리기', 'wait');
  await w.p.evaluate(async () => {
    const q = window.__hk.ctx.stage.auto; if (!q) return;
    if ('pending' in q) { for (let i = 0; i < 16; i++) { for (let k = 0; k < 200 && !q.pending; k++) q.sample(60); await new Promise((r) => setTimeout(r, 1300)); } return; }
    const f = { period: 1000 / 30, screen: 1000 / 60, slowest: true, work: 12, lag: 1, chip: 1 };
    for (let k = 0; k < 2400; k++) q.sample(60, f);
  });
  await order(w, { type: 'phase', phase: 'fulltime' });
  await w.p.waitForFunction(() => !window.__hk.ctx.match, null, { timeout: 60000 });
  await w.sec('1:결과', 'menu'); await w.until('result', 1500); await w.tap('menu', 0); await w.until('menu', 1200);
  await quickMatch(w, { home: TEAMS[2] || 'jpn', away: TEAMS[3] || 'eng', pitch: process.env.HX_PITCH2 || 'beach', n: 2 });
  w.notes = ['둘째 경기의 단계 ' + await w.p.evaluate(() => { const q = window.__hk.ctx.quality; return q.name + (q.step ? ' 걸음 ' + q.step : ''); })];
  await w.sec('2:뛰기', 'play'); await hands(w, 6000);
  await allSpecials(w, [2]);
  // 아직 한 번도 안 보인 물체 가운데, 보이는 순간 셰이더를 새로 짜야 하는 것
  await w.sec('남은 것', 'wait');
  const cold = await w.p.evaluate(() => {
    const st = window.__hk.ctx.stage, r = st.renderer, out = [];
    st.scene.traverse((o) => { if (!o.material || !(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; const n = r.info.programs.length; st.precompile(o); if (r.info.programs.length > n) out.push((o.name || o.parent && o.parent.name || o.type) + ' ' + (o.material.name || o.material.type || '')); });
    return out;
  });
  w.notes.push('처음 보일 때 셰이더를 짜야 하는 물체 ' + cold.length + (cold.length ? ': ' + cold.join(', ') : ''));
};

/** 도전 모드의 한 길. doc = 칸 1 에 넣을 저장, shop = 상점도 들르는가 */
async function careerWalk(w, doc, shop) {
  await w.open(); await toMenu(w);
  const put = await w.p.evaluate(async (d) => { const { store } = await (await import('/src/core/store_wire.js')).gameStore(window.__hk.ctx); await store.read('career.1'); const r = await store.writeSeason('career.1', d); await store.idle(); return r.ok; }, doc);
  if (!put) throw new Error('저장을 칸에 넣지 못했다');
  await w.sec('칸', 'menu'); await w.tap('career', 0); await w.until('career_slots', 1200);
  await w.sec('허브', 'menu'); await w.p.evaluate(() => { const c = window.__hk.ctx.ui.cur; const it = c.items[0]; const b = (it.node || it.el).getBoundingClientRect(); window.__pt = [b.left + b.width / 2, b.top + b.height / 2]; });
  await w.at(...await w.p.evaluate(() => window.__pt), 0); await w.until('career_hub', 2500);
  if (process.env.HX_PEEK) console.log(await w.p.evaluate(() => window.__hk.ctx.ui.cur.items.map((i) => i.key || i.value).join(' ')));
  if (shop) {
    // 상점의 세 탭: 꾸미기(처음 온 날의 모자를 받고, 자리마다 물건 하나씩 입혀 본다) · 기술(미리 보기) · 스타일
    const goods = (n) => w.p.evaluate((k) => window.__hk.ctx.ui.cur.items.map((i) => i.key).filter((x) => /^i\./.test(x || '')).slice(1, 1 + k), n);
    await w.sec('상점', 'menu'); await w.tap('shop', 0); await w.until('career_gear', 2500);
    await w.tap('act', 1500);
    for (const s of ['s.kt', 's.ar', 's.tt', 's.bt', 's.hd']) { await w.tap(s, 900); for (const g of await goods(2)) await w.tap(g, 900); }
    await w.sec('상점: 기술', 'menu'); await w.tap('tab1', 0); await w.until('career_abil', 2500);
    for (const g of await goods(3)) await w.tap(g, 1300);
    await w.sec('상점: 스타일', 'menu'); await w.tap('tab2', 0); await w.until('career_style', 2500);
    for (const g of await goods(4)) await w.tap(g, 1300);
    await w.p.keyboard.press('Escape'); await w.until('career_hub', 900);
  }
  await w.sec('경기 앞', 'menu'); await w.tap('go', 0); await w.until('career_prematch', 2500);
  await start(w, 1, 'go');
  await playMatch(w, 1, { sec: 40, goals: 2, after: 'career_post' });
  w.mems = [await w.mem()];
  await w.sec('다음 경기 앞', 'menu'); await w.tap('next', 0); await w.until('career_prematch', 2000);
  await start(w, 2, 'go'); await w.sec('2:뛰기', 'play'); await hands(w, 12000);
}
RUN.career = async (w) => {
  const docs = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/career/saves/t6.json'), 'utf8'));
  await careerWalk(w, docs[process.env.HX_SAVE] || Object.values(docs).find((d) => d.club && d.club.tier === 0 && d.season && d.season.round > 0) || Object.values(docs)[0], true);
};
for (const [walk, tier] of CLIMBS) RUN[walk] = async (w) => careerWalk(w, await (await import(pathToFileURL(path.join(ROOT, 'tools/career/climb.mjs')).href)).climb(tier), false);

/** 컵의 날: 리그를 규칙대로 뛰어 다음 컵의 날 앞에 선 저장으로 같은 길을 걷는다 */
RUN.cup = async (w) => {
  const g = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
  const [L, C, M, R, bot] = await Promise.all(['tools/career/climb.mjs', 'src/career/cup.js', 'src/career/match.js', 'src/career/rng.js', 'tools/career/bot.mjs'].map(g));
  let s = await L.climb(OPEN_TIER);
  for (let i = 0; i < 24 && (C.dayOf(s) || {}).kind === 'league'; i++) { const pre = M.preview(s), k = M.kickoff(s); s = M.applySummary(k.state, bot.playBot(k.intent, pre, 'normal', R.hashRng('cupday', i), { goal: OPEN_TIER }), k.intent.context.career).state; }
  if ((C.dayOf(s) || {}).kind !== 'cup') throw new Error('이 시즌에는 남은 컵의 날이 없다');
  await careerWalk(w, s, false);
};

/** 경기 여섯: 쌓이는 것이 있는가 */
RUN.six = async (w) => {
  const T = ['kor', 'fra', 'jpn', 'eng', 'ita', 'gre', 'egy', 'chn'], G = ['grass', 'beach', 'ice', 'volcano', 'palace', 'desert', 'moon', 'dirt'];
  w.mems = [];
  await w.open(); await toMenu(w);
  for (let i = 0; i < MATCHES; i++) {
    await quickMatch(w, { home: T[(i * 2) % 8], away: T[(i * 2 + 1) % 8], pitch: G[i % 8], n: i + 1 });
    await w.sec(`${i + 1}:뛰기`, 'play'); await hands(w, 9000, i + 1); await inPlay(w); await order(w, { type: 'goal', team: 0 }); await w.phase(['goal']); await w.play(); await inPlay(w);
    await order(w, { type: 'phase', phase: 'fulltime' });
    await w.p.waitForFunction(() => !window.__hk.ctx.match, null, { timeout: 60000 });
    await w.sec(`${i + 1}:결과`, 'menu'); await w.until('result', 1500);
    w.mems.push({ match: i + 1, ...await w.mem(), MB: Math.round(w.net / 104857.6) / 10 });
    await w.tap('menu', 0); await w.until('menu', 1200);
  }
};

/** 함수마다의 시간 (그림 하나에 몇 ms): 제 몫과 부른 것까지 */
function perFrame(prof, frames) {
  const node = new Map(prof.nodes.map((n) => [n.id, n])), up = new Map(), self = new Map();
  for (const n of prof.nodes) for (const c of n.children || []) up.set(c, n.id);
  prof.samples.forEach((id, i) => self.set(id, (self.get(id) || 0) + (prof.timeDeltas[i] || 0) / 1000));
  const name = (n) => { const f = n.callFrame, u = (f.url || '').replace(/^https?:\/\/[^/]+\//, ''); return (f.functionName || '(이름 없음)') + (u ? ' ' + u + ':' + (f.lineNumber + 1) : ''); };
  const own = new Map(), all = new Map();
  for (const [id, ms] of self) {
    own.set(name(node.get(id)), (own.get(name(node.get(id))) || 0) + ms);
    const seen = new Set();
    for (let k = id; k; k = up.get(k)) { const nm = name(node.get(k)); if (!seen.has(nm)) { seen.add(nm); all.set(nm, (all.get(nm) || 0) + ms); } }
  }
  const best = (m, k) => [...m].filter(([a]) => !/^\((idle|root)\)/.test(a)).sort((a, b) => b[1] - a[1]).slice(0, k).map(([a, ms]) => (ms / frames).toFixed(3).padStart(8) + '  ' + a);
  return { own: best(own, 45), all: best(all, 70) };
}

RUN.profile = async (w) => {
  await w.open(process.env.HX_QUERY || ''); await toMenu(w); await quickMatch(w);
  await w.sec('뛰기', 'play'); await hands(w, 4000);
  await w.cdp.send('Profiler.enable'); await w.cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await w.cdp.send('Profiler.start');
  await w.sec('재기', 'play'); await hands(w, 25000, 3);
  const { profile } = await w.cdp.send('Profiler.stop');
  const n = await w.p.evaluate(() => window.__hx.frames.filter((f) => f[2] === '재기').length);
  const r = perFrame(profile, n);
  await traceStart(w.bcdp); const f0 = await w.p.evaluate(() => window.__hx.frames.length);
  await hands(w, 6000, 5); const f1 = await w.p.evaluate(() => window.__hx.frames.length);
  const ev = await traceStop(w.bcdp), nat = new Map(), main = ev.find((e) => e.name === 'Profile'), tot = f1 - f0;
  // 그리는 쪽(브라우저 안)의 일: 바깥 것에서 안의 것을 뺀 제 몫
  const line = ev.filter((e) => e.ph === 'X' && e.pid === main.pid && e.tid === main.tid).sort((a, b) => a.ts - b.ts || b.dur - a.dur), st = [];
  for (const e of line) { while (st.length && st[st.length - 1][0] <= e.ts) st.pop(); if (st.length) nat.set(st[st.length - 1][1], (nat.get(st[st.length - 1][1]) || 0) - e.dur / 1000); nat.set(e.name, (nat.get(e.name) || 0) + e.dur / 1000); st.push([e.ts + e.dur, e.name]); }
  const natives = [...nat].sort((a, b) => b[1] - a[1]).slice(0, 26).map(([a, ms]) => (ms / tot).toFixed(3).padStart(8) + '  ' + a);
  w.notes = ['그림 ' + n, '브라우저의 일 (제 몫 ms / 그림)', ...natives, '제 몫 (ms / 그림)', ...r.own, '부른 것까지 (ms / 그림)', ...r.all];
  if (process.env.HX_PROF) fs.writeFileSync(process.env.HX_PROF, JSON.stringify(profile));
};

RUN.load = async (w) => {
  const T = (w.times = {});
  const at = () => Date.now() - w.t0;
  await w.open(); await w.ready(); T.title = at(); T.titleMB = Math.round(w.net / 104857.6) / 10;
  await wait(1200); await w.at(W / 2, HT * 0.55, 0); let t = Date.now();
  // 한 번 누르고 화면이 바뀌기를 기다린다: 바쁜 컴퓨터에서 늦게 뜬 메뉴의 단추까지 누르지 않게
  for (let i = 0; i < 60 && (await w.cur()) !== 'menu'; i++) {
    const was = await w.cur(); await w.at(W / 2, HT * 0.55, 0);
    for (let k = 0; k < 18 && (await w.cur()) === was; k++) await wait(50);
  }
  await w.until('menu'); T.menu = Date.now() - t; await wait(1500);
  await quickMatch(w); T.firstMB = Math.round(w.net / 104857.6) / 10;
  await wait(1500); await order(w, { type: 'phase', phase: 'fulltime' }); await w.p.waitForFunction(() => !window.__hk.ctx.match, null, { timeout: 60000 });
  await w.until('result', 1500); await w.tap('menu', 0); await w.until('menu', 1200);
  await quickMatch(w, { home: 'jpn', away: 'eng', pitch: 'beach', n: 2 }); T.secondMB = Math.round(w.net / 104857.6) / 10;
};

// ── 셈과 표 ──────────────────────────────────────────────────────────────────

function tally(r) {
  const secs = r.marks.map((m, i) => ({ ...m, end: r.marks[i + 1] ? r.marks[i + 1].t : Infinity }));
  return secs.map((s) => {
    const fr = r.frames.filter((f) => f[2] === s.name && f[0] >= s.t && f[0] <= s.end + 1), ev = r.ev.filter((e) => e.sec === s.name && e.t >= s.t && e.t <= s.end);
    const tk = r.tasks.filter((t) => t[0] >= s.t && t[0] < s.end);
    const d = fr.map((f) => f[1]);
    const c = (k) => ev.filter((e) => e.k === k).length;
    return { name: s.name, kind: s.kind, sec: Math.round((d.reduce((a, b) => a + b, 0)) / 100) / 10, frames: d.length, max: Math.round(Math.max(0, ...d)), o33: d.filter((x) => x > 33.5).length, o50: d.filter((x) => x > 50).length, o100: d.filter((x) => x > 100).length, long: tk.length, longMax: Math.round(Math.max(0, ...tk.map((t) => t[1]))), programs: c('program'), textures: c('texture'), boards: c('board'), boardMs: Math.round(Math.max(0, ...ev.filter((e) => e.k === 'board').map((e) => e.ms)) * 10) / 10, decode: c('decode'), readback: c('readback'), t: s.t, end: s.end, ...slowTally(s, r.work && r.work[s.name], r.ev) };
  });
}

/** 둘째 한도의 값: 마디 하나에서 보인 그림들 → 일의 가운데 · p95 · 박자를 넘긴 % · 긴 일 (마디를 바꾸며 기록을 켜고 끄는 처음 두 그림은 뺀다) */
function slowTally(s, list = [], ev = []) {
  const a = list.slice(2), w = a.map((x) => x.work).sort((x, y) => x - y), at = (q) => Math.round((w[Math.min(w.length - 1, Math.floor(q * w.length))] || 0) * 10) / 10;
  return { wMed: at(0.5), w95: at(0.95), beat: a.length ? Math.round(1000 / a[a.length - 1].period) : 0, pics: a.length, late: a.length ? Math.round(1000 * a.filter((x) => x.work > x.period).length / a.length) / 10 : 0,
    slowTasks: a.filter((x) => x.task > LIMIT_SLOW.longMs).length, slowMax: Math.round(Math.max(0, ...a.map((x) => x.task))), steps: ev.filter((e) => e.k === 'tier' && e.sec === s.name && e.t >= s.t && e.t <= s.end).length };
}

/** 한도를 넘긴 것의 이름: 짠 프로그램 · 올린 질감 · 긴 일과 그때 돌던 것 */
function why(r, s, k) {
  const at = (t) => `+${((t - s.t) / 1000).toFixed(2)}s`, inside = (t) => t >= s.t && t <= s.end, kind = { programs: 'program', textures: 'texture', boardMs: 'board', steps: 'tier' }[k];
  if (kind) return r.ev.filter((e) => e.k === kind && e.sec === s.name && inside(e.t)).slice(0, 6).map((e) => `${at(e.t)} ${Math.round(e.ms || 0)} ms [${e.info ?? ''}] ${(e.at || []).slice(0, 4).join(' < ')}`.slice(0, 360));
  if (k !== 'longTasks') return [];
  return r.tasks.filter((t) => inside(t[0])).slice(0, 6).map(([t, ms]) => `${at(t)} ${Math.round(ms)} ms  ` + (r.ev.filter((e) => e.t >= t - 1 && e.t <= t + ms + 1 && e.ms > 1).sort((x, y) => y.ms - x.ms).slice(0, 3).map((e) => `${e.k} ${Math.round(e.ms)} ms [${e.info ?? ''}]`)
    .concat(r.loaf.filter((x) => x.t < t + ms && x.t + x.d > t).flatMap((x) => x.x).sort((x, y) => y[4] - x[4]).slice(0, 3).map((x) => `script ${x[4]} ms ${x[0]} ${x[2]}`)).join(' | ') || '우리 코드가 아니다 (브라우저의 일)').slice(0, 360));
}

function table(rows, cols) {
  const w = cols.map(([, h]) => h.length);
  const cell = rows.map((r) => cols.map(([k], i) => { const s = String(r[k] ?? ''); w[i] = Math.max(w[i], s.length); return s; }));
  const line = (a) => a.map((s, i) => (i === 0 ? s.padEnd(w[i]) : s.padStart(w[i]))).join('  ');
  return [line(cols.map((c) => c[1])), ...cell.map(line)].join('\n');
}

function print(r) {
  const T = tally(r);
  console.log(`\n== ${r.walk} ==  ${W}x${HT} dpr ${DPR}, cpu x${CPU}, ${QUALITY}, ${DRAW ? '그리기 포함' : '그리기 뺌'}, 받은 ${(r.net / 1048576).toFixed(1)} MB`);
  console.log(table(T, [['name', '마디'], ['kind', '갈래'], ['sec', '초'], ['frames', '그림'], ['max', '가장 긴 ms'], ['o33', '>33'], ['o50', '>50'], ['o100', '>100'], ['long', '긴 일'], ['longMax', '긴 일 ms'], ['programs', '프로그램'], ['textures', '질감>256'], ['boards', '전광판'], ['readback', '되읽기'], ['decode', '소리 풀기']]));
  if (SLOW && r.work && !TRACE) {
    const P = T.filter((s) => s.kind === 'play');
    console.log('\n  주 스레드가 돈 시간 (보인 그림마다)');
    console.log(table(P, [['name', '마디'], ['pics', '그림'], ['beat', '박자'], ['wMed', '가운데 ms'], ['w95', 'p95'], ['late', '넘긴 %'], ['slowTasks', '>' + LIMIT_SLOW.longMs], ['slowMax', '가장 긴 일'], ['steps', '화질 바뀜']]));
  }
  // 멈칫한 그림마다: 그동안 적힌 일
  const lim = (k) => (k === 'menu' ? 100 : 50);
  const hits = [];
  for (const s of T) for (const f of r.frames) {
    if (f[2] !== s.name || f[0] < s.t || f[0] > s.end || f[1] <= lim(s.kind)) continue;
    const from = f[0] - f[1], ev = r.ev.filter((e) => e.t >= from - 0.5 && e.t <= f[0] + 0.5);
    const lo = r.loaf.filter((x) => x.t < f[0] && x.t + x.d > from);
    hits.push({ sec: s.name, kind: s.kind, t: f[0] - s.t, ms: f[1], tick: f[3], phase: f[4], ev, lo });
  }
  hits.sort((a, b) => b.ms - a.ms);
  for (const h of hits.slice(0, TOP)) {
    const by = {};
    for (const e of h.ev) { const o = by[e.k] || (by[e.k] = { n: 0, ms: 0, best: e }); o.n += 1; o.ms += e.ms; if (e.ms >= o.best.ms) o.best = e; }
    console.log(`\n  ${h.sec} +${(h.t / 1000).toFixed(2)}s  ${Math.round(h.ms)} ms${h.tick >= 0 ? '  틱 ' + h.tick + ' ' + h.phase : ''}`);
    for (const [k, o] of Object.entries(by).sort((a, b) => b[1].ms - a[1].ms).slice(0, 5)) console.log(`    ${k} x${o.n} ${o.ms.toFixed(1)} ms  [${o.best.info}] ${o.best.at.slice(0, 3).join(' < ')}`);
    for (const l of h.lo.slice(0, 2)) for (const x of l.x.sort((a, b) => b[4] - a[4]).slice(0, 3)) console.log(`    script ${x[4]} ms (강제 자리 계산 ${x[5]}) ${x[0]} ${x[1]} ${x[2]}`);
  }
  if (r.traces.length) {
    console.log('\n  기록에서 (주 스레드의 긴 일):');
    for (const x of r.traces.slice().sort((a, b) => b.ms - a.ms).slice(0, TOP)) {
      console.log(`  ${x.sec} ${x.ms} ms  ${Object.entries(x.kinds).map(([k, v]) => k + ' ' + v).join(' · ')}`);
      for (const [a, ms] of x.src.filter((y) => y[1] >= 3)) console.log(`      ${String(ms).padStart(4)} ms ${a}`);
      if (x.leaf.length) console.log('      끝 함수: ' + x.leaf.map(([a, ms]) => a + ' ' + ms).join(' | '));
    }
  }
  for (const e of r.ev.filter((x) => x.k === 'tier')) console.log(`  화질 ${e.info}  (${e.sec}, ${(e.t / 1000).toFixed(1)}s)`);
  for (const m of r.mems) console.log('  ' + JSON.stringify(m));
  if (Object.keys(r.times).length) console.log('  시간 ' + JSON.stringify(r.times));
  for (const n of r.notes) console.log('  ' + n);
  if (r.bad.length) console.log('  오류: ' + [...new Set(r.bad)].slice(0, 6).join(' | '));
  return T;
}

async function main() {
  const all = [];
  let red = 0;
  const walk = async (name) => {
    const w = new Walk(name);
    let err = null;
    try { await RUN[name](w); } catch (e) { err = String((e && e.message) || e).slice(0, 400); if (process.env.HX_SHOT) await w.p.screenshot({ path: process.env.HX_SHOT }).catch(() => {}); }
    const r = await w.close().catch((e) => ({ walk: name, marks: [], ev: [], frames: [], tasks: [], loaf: [], traces: [], bad: [String(e)], net: 0, mems: [], times: {}, notes: [] }));
    if (err) { r.bad.push(err); red += 1; }
    r.table = print(r);
    all.push(r);
    return r;
  };
  /** 여러 번 걸은 값에서 판정할 하나: 시간으로 잰 것은 가운데, 수로 센 것은 가장 큰 것 */
  const MID = new Set(['late', 'slowTasks', 'boardMs', 'longTasks']), judge = (k, v) => { const a = v.slice().sort((x, y) => x - y); return MID.has(k) ? a[a.length >> 1] : a[a.length - 1]; };
  for (const name of want) {
    const runs = [];
    for (let i = 0; i < RUNS; i++) { if (RUNS > 1) console.log(`\n── ${name} ${i + 1} / ${RUNS}`); runs.push(await walk(name)); }
    const r = runs[runs.length - 1];
    // 느리게 한 기계에서 벽시계의 긴 일과 전광판의 ms 는 뜻이 없다: 스레드 시간으로 잰 둘째 한도가 대신한다. 수(프로그램 · 큰 질감)의 한도는 어디서나 같다
    const rules = SLOW
      ? (s) => [['programs', s.programs, LIMIT.programs], ['textures', s.textures, LIMIT.textures], ['late', s.late, LIMIT_SLOW.late], ['slowTasks', s.slowTasks, LIMIT_SLOW.longTasks], ['steps', s.steps, LIMIT_SLOW.steps]]
      : (s) => [['programs', s.programs, LIMIT.programs], ['textures', s.textures, LIMIT.textures], ['boardMs', s.boardMs, LIMIT.boardMs], ['longTasks', s.long, LIMIT.longTasks]];
    if (GATE) for (const s of r.table.filter((x) => x.kind === 'play')) for (const [i, [k, , top]] of rules(s).entries()) {
      const got = runs.map((x) => x.table.find((y) => y.name === s.name)).filter(Boolean).map((y) => rules(y)[i][1]), v = judge(k, got);
      if (RUNS > 1 && Math.max(...got) > top) console.log(`      ${name} ${s.name}: ${k} ${got.join(' · ')} → ${v}`);
      if (v > top) { red += 1; console.log(`FAIL  ${name} ${s.name}: ${k} ${v} > ${top}`); for (const l of why(r, s, k)) console.log('        ' + l); }
    }
  }
  if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(all));
  if (browser) await browser.close();
  if (srv) await srv.close();
  if (GATE) console.log(red ? `FAIL  ${red}` : SLOW ? 'PASS  세 배 느린 기계의 한도 (박자를 넘긴 그림 · 긴 일 · 경기 중 화질 바뀜)' : 'PASS  경기 중의 프로그램 · 큰 질감 · 긴 일 0');
  process.exit(red ? 1 : 0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
