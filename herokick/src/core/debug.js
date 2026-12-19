// src/core/debug.js — window.__hk · 디버그 덮개 · 오류 모으기 (ARCHITECTURE 16.3절).
// earlyDebug() 는 데이터보다 먼저 오류 듣기만 걸고, installDebug(ctx) 가 ctx.debug 와 __hk 의 나머지를 채운다.

const MAX_WARN = 500;
const MAX_ERR = 200;
const NO_MATCH = '__hk: no match';
const MATCH_API = ['step', 'stepUntil', 'ffwd', 'scenario', 'resume', 'hash', 'summary', 'restart'];
const CAM_CYCLE = ['broadcast', 'top', 'side', 'goal0', 'goal1', 'free'];
const QUALITY_CYCLE = ['low', 'mid', 'high', 'ultra', 'auto'];
const FRAME_RING = 120;

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const hasDom = () => typeof window !== 'undefined' && typeof document !== 'undefined';

function deferred() {
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve, done: false };
}

function shortText(v) {
  if (typeof v === 'string') return v;
  if (v instanceof Error) return v.message || String(v);
  if (v && typeof v === 'object' && typeof v.message === 'string' && typeof v.stack === 'string') return v.message;
  try { const s = JSON.stringify(v); return s === undefined ? String(v) : s.length > 300 ? s.slice(0, 297) + '...' : s; } catch { return String(v); }
}

/** console 인자 → { tag, msg, stack } — 첫 글자의 '[hk:<tag>]' 머리말이 tag 가 된다. */
export function entryFromArgs(args, fallbackTag) {
  let tag = fallbackTag;
  const parts = args.map(shortText);
  const m = parts.length && /^\[hk:([\w-]+)\]\s?/.exec(parts[0]);
  if (m) { tag = m[1]; parts[0] = parts[0].slice(m[0].length); }
  const errArg = args.find((a) => a instanceof Error || (a && typeof a === 'object' && typeof a.stack === 'string'));
  return { tag, msg: parts.join(' ').trim(), stack: errArg ? String(errArg.stack) : null };
}

function pushEntry(list, max, entry) {
  const last = list.find((e) => e.tag === entry.tag && e.msg === entry.msg);
  if (last) { last.count += 1; return last; }
  const e = { t: Math.round(now()), tag: entry.tag, msg: entry.msg, stack: entry.stack || null, count: 1 };
  list.push(e);
  if (list.length > max) list.splice(0, list.length - max);
  return e;
}

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
}

function round2(v) { return Math.round(v * 100) / 100; }

// ── 오류 듣기 (데이터보다 먼저) ───────────────────────────────────────────────

let hk = null;
let rawConsole = null;

function makeShell() {
  const readyD = deferred();
  const shell = {
    v: 1,
    ready: readyD.promise,
    readyState: 'loading',
    scene: null,
    params: null,
    ctx: null,
    stubs: [],
    warnings: [],
    errors: [],
    events: [],
    timings: { boot: Math.round(now()), data: null, assetsInit: null, firstScene: null, firstFrame: null },
  };
  Object.defineProperty(shell, '_readyD', { value: readyD, writable: true, enumerable: false });
  return shell;
}

/** 데이터보다 먼저 부를 수 있는 듣기 부분. 두 번 불러도 한 번만 건다. → __hk */
export function earlyDebug() {
  if (hk) return hk;
  hk = makeShell();
  if (!hasDom()) return hk;
  window.__hk = hk;
  rawConsole = { warn: console.warn.bind(console), error: console.error.bind(console) };
  console.warn = (...args) => { rawConsole.warn(...args); pushEntry(hk.warnings, MAX_WARN, entryFromArgs(args, 'console')); };
  console.error = (...args) => { rawConsole.error(...args); pushEntry(hk.errors, MAX_ERR, entryFromArgs(args, 'console')); };
  window.addEventListener('error', (ev) => {
    const err = ev.error;
    pushEntry(hk.errors, MAX_ERR, { tag: 'window', msg: (err && err.message) || ev.message || 'error', stack: err && err.stack ? String(err.stack) : null });
  });
  window.addEventListener('unhandledrejection', (ev) => {
    const r = ev.reason;
    pushEntry(hk.errors, MAX_ERR, { tag: 'window', msg: 'unhandledrejection: ' + shortText(r), stack: r && r.stack ? String(r.stack) : null });
  });
  document.addEventListener('securitypolicyviolation', (ev) => {
    pushEntry(hk.errors, MAX_ERR, { tag: 'csp', msg: ev.violatedDirective + ' ' + (ev.blockedURI || ''), stack: null });
  });
  return hk;
}

function setReadyState(state) {
  hk.readyState = state;
  if (hasDom()) document.documentElement.dataset.hk = state;
}

// ── installDebug ──────────────────────────────────────────────────────────────

/** main.js 가 boot 전에 한 번 (12.8절). window.__hk 와 ctx.debug 를 만들고 오류 듣기를 건다. */
export function installDebug(ctx) {
  earlyDebug();
  const state = {
    registered: new Map(),   // 이름 → 장면이 건 값 (장면이 바뀌면 풀린다)
    nextWaiters: [],
    frameMs: [],
    stepUs: [],
    perf: null,
    overlay: null,
    panels: new Map(),
    panelBox: null,
    watch: 0,
    shot: null,
    firstReady: false,
  };
  hk.ctx = ctx;
  hk.params = ctx.params;

  ctx.debug = makeDebugApi(ctx, state);
  defineGetters(ctx);
  defineMatchDefaults();
  hk.nextReady = () => new Promise((resolve) => state.nextWaiters.push(resolve));
  hk.info = () => buildInfo(ctx, state);
  hk.setQuality = (name) => setQuality(ctx, name);
  hk.loseContext = (ms = 500) => loseContext(ctx, ms);
  hk.perf = makePerf(ctx, state);
  hk.overlay = makeOverlay(ctx, state);
  hk.shot = makeShot(ctx, state);
  hk.capture = async () => capture(ctx);

  if (ctx.bus) ctx.bus.on('scene', (ev) => { if (ev.phase === 'enter') onSceneEnter(ctx, state, ev.id); });
  if (hasDom()) installKeys(ctx, state);
  if (ctx.params && (ctx.params.debug || ctx.params.perf)) hk.overlay.show();
  return ctx.debug;
}

function makeDebugApi(ctx, state) {
  return {
    warn(tag, msg, data) {
      const before = hk.warnings.find((e) => e.tag === tag && e.msg === msg);
      pushEntry(hk.warnings, MAX_WARN, { tag, msg, stack: null });
      if (!before && rawConsole) data === undefined ? rawConsole.warn('[hk:' + tag + '] ' + msg) : rawConsole.warn('[hk:' + tag + '] ' + msg, data);
    },
    error(tag, err) {
      const e = entryFromArgs([err], tag);
      pushEntry(hk.errors, MAX_ERR, { tag, msg: e.msg, stack: e.stack });
      if (rawConsole) rawConsole.error('[hk:' + tag + ']', err);
    },
    panel(id, spec) { return makePanel(ctx, state, id, spec); },
    register(name, value) { register(state, name, value); },
    markReady(what) { markReady(state, what); },
    /** 부팅 실패 · 장면 예외 · 루프 예외: errors + 오류 화면 + data-hk="error" (16.3절의 표 마지막 줄) */
    fatal(tag, err) { fatal(ctx, tag, err); },
    timing(name) { if (name in hk.timings) hk.timings[name] = Math.round(now()); },
    sampleFrame(ms) { state.frameMs.push(ms); if (state.frameMs.length > FRAME_RING) state.frameMs.shift(); if (state.perf) state.perf.frames.push(ms); },
    sampleTick(us, steps) {
      if (!steps) return;
      const per = us / steps;
      state.stepUs.push(per);
      if (state.stepUs.length > FRAME_RING) state.stepUs.shift();
      if (state.perf) { state.perf.tickMs += us / 1000; state.perf.steps += steps; state.perf.stepMaxUs = Math.max(state.perf.stepMaxUs, per); }
    },
    get perfOn() { return state.perf !== null; },
  };
}

function defineGetters(ctx) {
  for (const name of ['match', 'stage', 'chars', 'fx', 'camera', 'ui', 'audio', 'loop']) {
    Object.defineProperty(hk, name, { get: () => (ctx[name] === undefined ? null : ctx[name]), configurable: true, enumerable: true });
  }
}

function noMatch() { throw new Error(NO_MATCH); }

function defineMatchDefaults() {
  for (const name of MATCH_API) {
    Object.defineProperty(hk, name, { value: noMatch, writable: true, configurable: true, enumerable: true });
  }
  Object.defineProperty(hk, 'events', { value: [], writable: true, configurable: true, enumerable: true });
}

function register(state, name, value) {
  state.registered.set(name, value);
  const desc = typeof value === 'function'
    ? { get: value, configurable: true, enumerable: true }
    : { value, writable: true, configurable: true, enumerable: true };
  Object.defineProperty(hk, name, desc);
}

function unregisterAll(state) {
  for (const name of state.registered.keys()) {
    if (MATCH_API.includes(name)) Object.defineProperty(hk, name, { value: noMatch, writable: true, configurable: true, enumerable: true });
    else if (name === 'events') Object.defineProperty(hk, name, { value: [], writable: true, configurable: true, enumerable: true });
    else delete hk[name];
  }
  state.registered.clear();
}

function onSceneEnter(ctx, state, id) {
  unregisterAll(state);
  hk.scene = id;
  if (hk.timings.firstScene === null && id !== 'boot') hk.timings.firstScene = Math.round(now());
  if (hk._readyD.done) {
    hk._readyD = deferred();
    hk.ready = hk._readyD.promise;
  }
  const waiters = state.nextWaiters.splice(0);
  for (const w of waiters) w(hk.ready);
}

function markReady(state) {
  const d = hk._readyD;
  if (!d.done) { d.done = true; d.resolve(); }
  if (!state.firstReady) {
    state.firstReady = true;
    hk.timings.firstFrame = Math.round(now());
  }
  if (hk.readyState !== 'error') setReadyState('ready');
}

function fatal(ctx, tag, err) {
  const e = entryFromArgs([err], tag);
  pushEntry(hk.errors, MAX_ERR, { tag, msg: e.msg, stack: e.stack });
  if (rawConsole) rawConsole.error('[hk:' + tag + ']', err);
  setReadyState('error');
  showError(ctx, e.msg);
}

/** 오류 화면: ui 가 있으면 ctx.ui.error, 없으면 core 가 #hk-system 에 글자로. */
export function showError(ctx, message) {
  try {
    if (ctx.ui && typeof ctx.ui.error === 'function') { ctx.ui.error(message); return; }
  } catch { /* 아래로 */ }
  if (!hasDom()) return;
  const host = (ctx.dom && ctx.dom.system) || document.getElementById('hk-system');
  if (!host) return;
  let box = host.querySelector('.hk-error');
  if (!box) {
    box = document.createElement('div');
    box.className = 'hk-error';
    host.appendChild(box);
  }
  box.textContent = String(message);
}

// ── info · 품질 · 컨텍스트 · 찍기 ─────────────────────────────────────────────

const ZERO_RENDERER = { drawCalls: 0, triangles: 0, textures: 0, geometries: 0, programs: 0 };
const ZERO_FX = { particles: 0, emitters: 0, trails: 0, decals: 0 };

function safeCall(fn, fallback) {
  try { const v = fn(); return v === undefined || v === null ? fallback : v; } catch { return fallback; }
}

function buildInfo(ctx, state) {
  const renderer = safeCall(() => ctx.stage && ctx.stage.info && ctx.stage.info(), ZERO_RENDERER);
  const frames = state.frameMs.slice().sort((a, b) => a - b);
  const avgMs = frames.length ? frames.reduce((s, v) => s + v, 0) / frames.length : 0;
  const steps = state.stepUs.length ? state.stepUs.reduce((s, v) => s + v, 0) / state.stepUs.length : 0;
  const assets = safeCall(() => ctx.assets.stats(), { mode: 'unknown', requested: 0, missing: [], bytes: 0 });
  return {
    renderer,
    quality: ctx.quality === undefined ? null : ctx.quality,
    fx: safeCall(() => ctx.fx && ctx.fx.count && ctx.fx.count(), ZERO_FX),
    assets,
    memory: { textureMB: Number(renderer.textureMB) || 0, geometryMB: Number(renderer.geometryMB) || 0 },
    fps: { avg: avgMs > 0 ? round2(1000 / avgMs) : 0, p90: round2(percentile(frames, 0.9)) },
    steps: { avgUs: round2(steps) },
  };
}

function setQuality(ctx, name) {
  if (!QUALITY_CYCLE.includes(name)) throw new Error('__hk.setQuality: ' + name);
  ctx.settings.quality = name;                       // withOverrides 의 덮개 — 저장하지 않는다
  if (ctx.bus) ctx.bus.emit('settings', { key: 'quality', value: name, settings: ctx.settings, override: true });
  return name;
}

function loseContext(ctx, ms) {
  const gl = safeCall(() => ctx.stage && ctx.stage.renderer && ctx.stage.renderer.getContext(), null);
  const ext = gl && gl.getExtension && gl.getExtension('WEBGL_lose_context');
  if (!ext) {
    if (ctx.debug) ctx.debug.warn('core', 'loseContext: WebGL context not available');
    return false;
  }
  ext.loseContext();
  setTimeout(() => { try { ext.restoreContext(); } catch { /* 이미 돌아옴 */ } }, ms);
  return true;
}

function canvasEl(ctx) {
  return (ctx.dom && ctx.dom.canvas) || (hasDom() ? document.getElementById('hk-canvas') : null);
}

function renderNow(ctx) {
  safeCall(() => (ctx.loop ? ctx.loop.renderOnce() : ctx.stage && ctx.stage.render && ctx.stage.render({ now: now(), rawDt: 0, dt: 0, worldDt: 0, alpha: 1, steps: 0, paused: true })), null);
}

function capture(ctx) {
  const c = canvasEl(ctx);
  if (!c) return '';
  renderNow(ctx);
  try { return c.toDataURL('image/png'); } catch { return ''; }
}

/** 캔버스를 64 × 36 으로 줄여 채널마다 4비트로 센 서로 다른 색의 수와 밝기 평균 (0…1). */
export function canvasStats(source) {
  const w = 64, h = 36;
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const g = off.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  try { g.drawImage(source, 0, 0, w, h); } catch { return { colors: 0, mean: 0 }; }
  const px = g.getImageData(0, 0, w, h).data;
  const seen = new Set();
  let lum = 0;
  for (let i = 0; i < px.length; i += 4) {
    seen.add(((px[i] >> 4) << 8) | ((px[i + 1] >> 4) << 4) | (px[i + 2] >> 4));
    lum += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
  }
  return { colors: seen.size, mean: round2(lum / (w * h) / 255) };
}

function nextFrame() { return new Promise((r) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => r()) : setTimeout(r, 16))); }

function makeShot(ctx, state) {
  return {
    async prepare(opts = {}) {
      const hideHud = !!opts.hideHud;
      const settle = Number.isFinite(opts.settle) ? opts.settle : 2;
      const root = ctx.dom && ctx.dom.root;
      const loop = ctx.loop;
      state.shot = {
        overlay: hk.overlay.visible,
        pausedByShot: !!(loop && loop.running && !loop.paused),
        nohud: hideHud && root ? !root.classList.contains('hk-nohud') : false,
      };
      hk.overlay.hide();
      setPanelsVisible(state, false);
      if (state.shot.pausedByShot) loop.setPaused(true);
      if (state.shot.nohud) root.classList.add('hk-nohud');
      for (let i = 0; i < settle; i++) { await nextFrame(); renderNow(ctx); }
    },
    done() {
      const s = state.shot;
      state.shot = null;
      if (!s) return;
      if (s.nohud && ctx.dom && ctx.dom.root) ctx.dom.root.classList.remove('hk-nohud');
      if (s.pausedByShot && ctx.loop) ctx.loop.setPaused(false);
      if (s.overlay) hk.overlay.show();
    },
    stats() {
      const c = canvasEl(ctx);
      if (!c || !hasDom()) return { colors: 0, mean: 0 };
      renderNow(ctx);
      // 메뉴 화면의 2D 배경 그림(canvas[data-hk-backdrop], ui/backdrop.js)이 보이면 그것이 #hk-canvas 를 덮고 있다
      const bd = document.querySelector('canvas[data-hk-backdrop]');
      if (bd && bd.isConnected && bd.offsetWidth > 0 && bd.offsetHeight > 0) return canvasStats(bd);
      return canvasStats(c);
    },
  };
}

// ── 성능 기록 (17.3절) ────────────────────────────────────────────────────────

const PERF_MODULES = ['stage', 'chars', 'fx', 'camera', 'hud', 'audio'];

function moduleOf(ctx, key) { return key === 'hud' ? ctx.ui && ctx.ui.hud : ctx[key]; }

function wrapTimed(obj, method, sink) {
  if (!obj || typeof obj[method] !== 'function') return null;
  const own = Object.prototype.hasOwnProperty.call(obj, method);
  const orig = obj[method];
  obj[method] = function timed(...args) {
    const t0 = now();
    try { return orig.apply(this, args); } finally { sink.ms += now() - t0; sink.n += 1; }
  };
  return () => { if (own) obj[method] = orig; else delete obj[method]; };
}

function makePerf(ctx, state) {
  const api = {
    last: null,
    start() {
      if (state.perf) return;
      const p = { t0: now(), frames: [], steps: 0, tickMs: 0, stepMaxUs: 0, longTasks: 0, restore: [], sinks: {}, observer: null,
        heap0: performance && performance.memory ? performance.memory.usedJSHeapSize : null };
      for (const key of PERF_MODULES) {
        const mod = moduleOf(ctx, key);
        p.sinks[key] = { sync: { ms: 0, n: 0 }, update: { ms: 0, n: 0 } };
        for (const m of ['sync', 'update']) { const r = wrapTimed(mod, m, p.sinks[key][m]); if (r) p.restore.push(r); }
      }
      p.sinks.render = { ms: 0, n: 0 };
      const r = wrapTimed(ctx.stage, 'render', p.sinks.render);
      if (r) p.restore.push(r);
      try {
        if (typeof PerformanceObserver === 'function' && (PerformanceObserver.supportedEntryTypes || []).includes('longtask')) {
          p.observer = new PerformanceObserver((list) => { p.longTasks += list.getEntries().length; });
          p.observer.observe({ entryTypes: ['longtask'] });
        }
      } catch { p.observer = null; }
      state.perf = p;
    },
    stop() {
      const p = state.perf;
      if (!p) return api.last;
      state.perf = null;
      for (const r of p.restore) r();
      if (p.observer) p.observer.disconnect();
      api.last = perfReport(ctx, p);
      return api.last;
    },
  };
  return api;
}

function perfReport(ctx, p) {
  const frames = p.frames.slice().sort((a, b) => a - b);
  const n = frames.length || 1;
  const avg = frames.reduce((s, v) => s + v, 0) / n;
  const fpsOf = (ms) => (ms > 0 ? round2(1000 / ms) : 0);
  const modules = {};
  for (const key of PERF_MODULES) {
    const s = p.sinks[key];
    modules[key] = { sync: round2(s.sync.ms / n), update: round2(s.update.ms / n) };
  }
  modules.render = round2(p.sinks.render.ms / n);
  modules.tick = round2(p.tickMs / n);
  const heap1 = performance && performance.memory ? performance.memory.usedJSHeapSize : null;
  return {
    frames: frames.length,
    fps: { avg: fpsOf(avg), p50: fpsOf(percentile(frames, 0.5)), p90: fpsOf(percentile(frames, 0.9)), p99: fpsOf(percentile(frames, 0.99)) },
    frameMs: { avg: round2(avg), p90: round2(percentile(frames, 0.9)), max: round2(frames[frames.length - 1] || 0) },
    modules,
    steps: { count: p.steps, avgUs: p.steps ? round2((p.tickMs * 1000) / p.steps) : 0, maxUs: round2(p.stepMaxUs) },
    longTasks: p.longTasks,
    heapMB: p.heap0 !== null && heap1 !== null ? { start: round2(p.heap0 / 1048576), end: round2(heap1 / 1048576) } : null,
    quality: ctx.settings ? ctx.settings.quality : null,
    autoChanges: 0,
  };
}

// ── 덮개 · 조작판 ─────────────────────────────────────────────────────────────

function systemHost(ctx) {
  return (ctx.dom && ctx.dom.system) || (hasDom() ? document.getElementById('hk-system') : null);
}

function makeOverlay(ctx, state) {
  const api = {
    get visible() { return !!(state.overlay && state.overlay.visible); },
    show() {
      if (!hasDom()) return;
      if (!state.overlay) state.overlay = buildOverlay(ctx, state);
      if (!state.overlay) return;
      state.overlay.visible = true;
      state.overlay.box.hidden = false;
      setPanelsVisible(state, true);
      scheduleOverlay(ctx, state);
    },
    hide() {
      if (!state.overlay) return;
      state.overlay.visible = false;
      state.overlay.box.hidden = true;
      setPanelsVisible(state, false);
    },
    toggle() { if (api.visible) api.hide(); else api.show(); },
  };
  return api;
}

function buildOverlay(ctx) {
  const host = systemHost(ctx);
  if (!host) return null;
  const box = document.createElement('div');
  box.className = 'hk-debug';
  const graph = document.createElement('canvas');
  graph.className = 'hk-debug-graph';
  graph.width = FRAME_RING;
  graph.height = 32;
  const text = document.createElement('pre');
  text.className = 'hk-debug-text';
  const stack = document.createElement('pre');
  stack.className = 'hk-debug-stack';
  stack.hidden = true;
  box.append(graph, text, stack);
  host.appendChild(box);
  return { box, graph, text, stack, visible: false, raf: 0, lastText: 0 };
}

function scheduleOverlay(ctx, state) {
  const o = state.overlay;
  if (!o || o.raf) return;
  const tick = () => {
    o.raf = 0;
    if (!o.visible) return;
    const t = now();
    if (t - o.lastText > 250) { o.lastText = t; o.text.textContent = overlayText(ctx, state); }
    drawGraph(o.graph, state.frameMs);
    o.raf = requestAnimationFrame(tick);
  };
  o.raf = requestAnimationFrame(tick);
}

function drawGraph(canvas, frames) {
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < frames.length; i++) {
    const ms = frames[i];
    const h = Math.min(canvas.height, (ms / 33.3) * canvas.height);
    g.fillStyle = ms > 33.3 ? '#ff5050' : ms > 16.8 ? '#ffc040' : '#50e080';
    g.fillRect(i, canvas.height - h, 1, h);
  }
}

const fmt = (v, d = 2) => (typeof v === 'number' && Number.isFinite(v) ? v.toFixed(d) : String(v));

function overlayText(ctx, state) {
  const info = buildInfo(ctx, state);
  const r = info.renderer;
  const lines = [
    `fps ${fmt(info.fps.avg, 1)}  p90 ${fmt(info.fps.p90, 1)}ms  quality ${ctx.settings ? ctx.settings.quality : '-'}`,
    `draw ${r.drawCalls ?? 0}  tri ${r.triangles ?? 0}  tex ${r.textures ?? 0}  prog ${r.programs ?? 0}  mem ${fmt(info.memory.textureMB, 1)}/${fmt(info.memory.geometryMB, 1)}MB`,
    `fx ${JSON.stringify(info.fx)}`,
  ];
  const m = ctx.match;
  if (m) lines.push(...matchLines(m, state.watch));
  lines.push(`warn ${hk.warnings.length}  err ${hk.errors.length}  stubs [${hk.stubs.join(',')}]  scene ${hk.scene}`);
  return lines.join('\n');
}

function matchLines(m, watch) {
  const out = [];
  out.push(`tick ${m.tick}/${m.simTick}  ${m.phase} ${m.phaseTick}  P${m.period}  clock ${fmt((m.clock.limit - m.clock.ticks) / 60, 1)}s  ${m.score[0]}:${m.score[1]}`);
  out.push(`cine ${m.cine ? m.cine.kind + ' ' + m.cine.t + '/' + m.cine.len : '-'}  scale ${fmt(m.time.scale)} vis ${fmt(m.time.vis)} hs ${m.time.hitStop}  cineQ ${m.cineQ.length}`);
  const p = m.players[watch];
  if (p) {
    out.push(`#${p.id} ${p.heroId} ${p.state}${p.sub ? ':' + p.sub : ''} ${fmt(p.stateTick, 0)}/${fmt(p.stateLen, 0)}  ki ${fmt(p.ki)} poise ${fmt(p.poise, 0)} sta ${fmt(p.stamina, 0)} hs ${p.hitStop} ts ${fmt(p.ts)} inv ${p.inv}`);
    out.push(`act ${shortText(p.act)}`);
  }
  const b = m.ball;
  out.push(`ball ${b.mode} owner ${b.owner}  ${fmt(b.x, 1)},${fmt(b.y, 1)},${fmt(b.z, 1)}  v ${fmt(Math.hypot(b.vx, b.vy, b.vz), 1)}  sp ${b.sp ? b.sp.stage : '-'}`);
  return out;
}

function setPanelsVisible(state, visible) {
  if (state.panelBox) state.panelBox.hidden = !visible;
}

function makePanel(ctx, state, id, spec = {}) {
  const noop = { set() {}, remove() {} };
  if (!hasDom()) return noop;
  const host = systemHost(ctx);
  if (!host) return noop;
  if (!state.panelBox) {
    state.panelBox = document.createElement('div');
    state.panelBox.className = 'hk-debug-panels';
    state.panelBox.hidden = !(state.overlay && state.overlay.visible);
    host.appendChild(state.panelBox);
  }
  if (state.panels.has(id)) state.panels.get(id).remove();
  const box = document.createElement('div');
  box.className = 'hk-panel';
  const title = document.createElement('div');
  title.className = 'hk-panel-title';
  title.textContent = spec.title || id;
  box.appendChild(title);
  const rows = new Map();
  for (const row of spec.rows || []) {
    const r = makePanelRow(row);
    rows.set(row.id, r);
    box.appendChild(r.el);
  }
  state.panelBox.appendChild(box);
  const handle = {
    set(rowId, value) { const r = rows.get(rowId); if (r) r.set(value); },
    remove() { box.remove(); state.panels.delete(id); },
  };
  state.panels.set(id, handle);
  return handle;
}

function makePanelRow(row) {
  const el = document.createElement('label');
  el.className = 'hk-panel-row';
  const label = document.createElement('span');
  label.textContent = row.label || row.id;
  el.appendChild(label);
  const fire = (v) => { try { if (row.onChange) row.onChange(v); } catch (err) { console.error('[hk:core] panel ' + row.id + ':', err); } };
  let input;
  switch (row.kind) {
    case 'button':
      input = document.createElement('button');
      input.type = 'button';
      input.textContent = row.value || row.label || row.id;
      input.addEventListener('click', () => fire(true));
      return { el: appendTo(el, input), set(v) { input.textContent = String(v); } };
    case 'toggle':
      input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = !!row.value;
      input.addEventListener('change', () => fire(input.checked));
      return { el: appendTo(el, input), set(v) { input.checked = !!v; } };
    case 'slider':
      input = document.createElement('input');
      input.type = 'range';
      input.min = String(row.min ?? 0);
      input.max = String(row.max ?? 1);
      input.step = String(row.step ?? 'any');
      input.value = String(row.value ?? 0);
      input.addEventListener('input', () => fire(Number(input.value)));
      return { el: appendTo(el, input), set(v) { input.value = String(v); } };
    case 'select':
      input = document.createElement('select');
      for (const opt of row.options || []) {
        const o = document.createElement('option');
        o.value = String(opt);
        o.textContent = String(opt);
        input.appendChild(o);
      }
      input.value = String(row.value ?? '');
      input.addEventListener('change', () => fire(input.value));
      return { el: appendTo(el, input), set(v) { input.value = String(v); } };
    default: {
      const out = document.createElement('span');
      out.className = 'hk-panel-value';
      out.textContent = row.value === undefined ? '' : String(row.value);
      return { el: appendTo(el, out), set(v) { out.textContent = String(v); } };
    }
  }
}

function appendTo(parent, child) { parent.appendChild(child); return parent; }

// ── 키 ────────────────────────────────────────────────────────────────────────

function installKeys(ctx, state) {
  window.addEventListener('keydown', (ev) => {
    if (ev.code === 'Backquote' && !ev.altKey && !ev.ctrlKey && !ev.metaKey) { hk.overlay.toggle(); ev.preventDefault(); return; }
    if (!ev.altKey || !hk.overlay.visible) return;
    if (altKey(ctx, state, ev)) ev.preventDefault();
  });
  let taps = [];
  const downAt = new Map();   // touch identifier → 닿은 시각
  window.addEventListener('touchstart', (ev) => {
    const t = now();
    for (const c of ev.changedTouches) downAt.set(c.identifier, t);
    if (ev.touches.length !== 3) return;
    // 세 손가락이 함께(0.2초 안에) 닿을 때만 한 번 두드림으로 센다. 스틱 · 단추를 쥔 채 다른 단추를 연타하거나
    // 넷째 · 다섯째 손가락이 닿아도 덮개가 켜지지 않게 (경기 중 격돌 연타에서 켜지던 문제)
    for (const c of ev.touches) if (t - (downAt.has(c.identifier) ? downAt.get(c.identifier) : -1e9) > 200) return;
    taps = taps.filter((x) => t - x < 450);
    taps.push(t);
    if (taps.length >= 2) { taps = []; hk.overlay.toggle(); }
  }, { passive: true });
  const lift = (ev) => { for (const c of ev.changedTouches) downAt.delete(c.identifier); };
  window.addEventListener('touchend', lift, { passive: true });
  window.addEventListener('touchcancel', lift, { passive: true });
}

function attempt(fn) {
  try {
    const r = fn();
    if (r && typeof r.catch === 'function') r.catch((err) => console.warn('[hk:core] debug key:', err && err.message));
  } catch (err) {
    console.warn('[hk:core] debug key:', err && err.message);
  }
}

function altKey(ctx, state, ev) {
  const digit = /^Digit([1-5])$/.exec(ev.code);
  if (digit) { state.watch = Number(digit[1]) - 1 + (ev.shiftKey ? 5 : 0); return true; }
  const loop = ctx.loop;
  switch (ev.code) {
    case 'KeyP': if (loop) loop.setPaused(!loop.paused); return true;
    case 'Period': attempt(() => hk.step(1)); return true;
    case 'BracketLeft': if (loop) loop.setSpeed(Math.max(0.125, loop.speed / 2)); return true;
    case 'BracketRight': if (loop) loop.setSpeed(Math.min(8, loop.speed * 2)); return true;
    case 'KeyF': attempt(() => hk.ffwd(10)); return true;
    case 'KeyK': attempt(() => hk.scenario('ki:max')); return true;
    case 'KeyS': attempt(() => hk.scenario('special:' + watchedSpecial(ctx, state))); return true;
    case 'KeyG': attempt(() => hk.scenario('goal:0')); return true;
    case 'KeyC': cycleCamera(ctx); return true;
    case 'KeyQ': attempt(() => hk.setQuality(QUALITY_CYCLE[(QUALITY_CYCLE.indexOf(ctx.settings.quality) + 1) % QUALITY_CYCLE.length])); return true;
    case 'KeyM': toggleMute(ctx, state); return true;
    case 'KeyH': if (ctx.dom && ctx.dom.root) ctx.dom.root.classList.toggle('hk-nohud'); return true;
    case 'KeyR': attempt(() => hk.restart()); return true;
    case 'KeyL': showLastStack(state); return true;
    default: return false;
  }
}

function watchedSpecial(ctx, state) {
  const p = ctx.match && ctx.match.players[state.watch];
  if (!p) return '';
  const sp = p.d.sp;
  return sp.shot || sp.dribble || sp.defense || sp.save || sp.ultimate || '';
}

function cycleCamera(ctx) {
  const cam = ctx.camera;
  if (!cam || typeof cam.setMode !== 'function') return;
  const cur = CAM_CYCLE.indexOf(cam.mode || cam.shot || 'broadcast');
  attempt(() => cam.setMode(CAM_CYCLE[(cur + 1) % CAM_CYCLE.length]));
}

function toggleMute(ctx, state) {
  state.muted = !state.muted;
  attempt(() => ctx.audio && ctx.audio.setMuted(state.muted));
}

function showLastStack(state) {
  const o = state.overlay;
  if (!o) return;
  const last = hk.errors[hk.errors.length - 1];
  o.stack.hidden = !o.stack.hidden;
  o.stack.textContent = last ? `${last.tag}: ${last.msg}\n${last.stack || ''}` : '(no errors)';
}
