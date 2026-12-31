// src/main.js — 시작점 (ARCHITECTURE 12.8 · 17.5 · 20.8절).
// 오류 듣기 → 주소 매개변수 → 데이터 → ctx → 에셋 목록 → __hk → boot(모듈 여섯) → 첫 장면.
// 모바일 · 시스템 일(탭 가림 · 세로 · 컨텍스트 잃음 · 소리 잠금 · 크기)도 여기서 건다 — 담당이 core 다.

import { earlyDebug, installDebug } from './core/debug.js';
import * as data from './data/index.js';
import { parseParams, withOverrides, matchIntentFromParams } from './core/params.js';
import { createBus } from './core/bus.js';
import { createSave } from './core/save.js';
import { createAssets } from './core/assets.js';
import { createInput } from './core/input.js';
import { createScenes } from './core/scenes.js';
import { installTextZoom } from './core/textzoom.js';
import { again } from './core/retry.js';

const RESIZE_DEBOUNCE_MS = 100;
const CONTEXT_TIMEOUT_MS = 5000;
const UNLOCK_EVENTS = ['pointerdown', 'pointerup', 'keydown', 'touchend'];      // 손가락의 pointerdown 은 브라우저가 사용자 동작으로 치지 않는다: 떼는 순간이 진짜다

const hk = earlyDebug();
const now = () => performance.now();

function findDom() {
  const $ = (id) => document.getElementById(id);
  return {
    root: $('hk-root'), canvas: $('hk-canvas'), fx2d: $('hk-fx2d'), hud: $('hk-hud'),
    cutin: $('hk-cutin'), touch: $('hk-touch'), screens: $('hk-screens'), system: $('hk-system'),
  };
}

function makeContext(params, dom) {
  const bus = createBus();
  const save = createSave({ bus });
  const ctx = {
    params,
    settings: withOverrides(save.settings, params, bus),
    bus, save,
    assets: createAssets({ empty: params.assets === false }),
    input: null, scenes: null, loop: null,
    data, dom, quality: null, debug: null,
    stage: null, chars: null, fx: null, camera: null, ui: null, audio: null,
    match: null,
  };
  ctx.input = createInput(ctx);
  ctx.scenes = createScenes(ctx);
  return ctx;
}

/** 생명 주기를 가진 여섯 (12.1절) */
function lifecycleModules(ctx) {
  return [ctx.stage, ctx.chars, ctx.fx, ctx.camera, ctx.ui && ctx.ui.hud, ctx.audio].filter(Boolean);
}

function isTouchDevice() {
  return (navigator.maxTouchPoints || 0) > 0 && window.matchMedia('(pointer: coarse)').matches;
}

function humanMatch(ctx) {
  return !!(ctx.match && ctx.match.cfg && Array.isArray(ctx.match.cfg.humans) && ctx.match.cfg.humans.length > 0);
}

// ── #hk-system 의 덮개 ───────────────────────────────────────────────────────

function showOverlay(ctx, id, textKey, button, noteKey) {
  const host = ctx.dom.system;
  if (!host) return null;
  let box = host.querySelector('.hk-overlay[data-overlay="' + id + '"]');
  if (!box) {
    box = document.createElement('div');
    box.className = 'hk-overlay';
    box.dataset.overlay = id;
    host.appendChild(box);
  }
  box.textContent = '';
  const text = document.createElement('div');
  text.className = 'hk-overlay-text';
  text.textContent = ctx.ui ? ctx.ui.t(textKey) : textKey;
  box.appendChild(text);
  if (noteKey) {
    const note = document.createElement('div');
    note.className = 'hk-overlay-note';
    note.textContent = ctx.ui ? ctx.ui.t(noteKey) : noteKey;
    box.appendChild(note);
  }
  if (button) {
    const btn = document.createElement('button');
    btn.className = 'hk-overlay-button';
    btn.type = 'button';
    btn.textContent = ctx.ui ? ctx.ui.t(button.textKey) : button.textKey;
    btn.addEventListener('click', button.onClick);
    box.appendChild(btn);
  }
  return box;
}

function hideOverlay(ctx, id) {
  const box = ctx.dom.system && ctx.dom.system.querySelector('.hk-overlay[data-overlay="' + id + '"]');
  if (box) box.remove();
}

// ── 시스템 일시정지 (17.5절): 이유가 하나라도 있으면 멈추고, 모두 풀리면 "돌아오면" 규칙 ──

function createSystemPause(ctx) {
  const reasons = new Set();
  let before = 'none';        // 첫 이유가 생길 때의 루프: 'none' 루프 없음 · 'running' · 'paused'

  function add(id, reason) {
    if (reasons.has(id)) return;
    reasons.add(id);
    if (reasons.size > 1) return;
    const loop = ctx.loop;
    before = !loop ? 'none' : loop.paused ? 'paused' : 'running';
    if (loop) loop.setPaused(true);
    ctx.bus.emit('pause', { paused: true, reason });
  }

  function remove(id, reason) {
    if (!reasons.delete(id) || reasons.size > 0) return;
    const loop = ctx.loop;
    if (before === 'running' && loop && humanMatch(ctx)) {
      ctx.bus.emit('menu:nav', { dir: 'pause', source: 'system' });   // 경기 장면이 일시정지 메뉴를 띄운다
      return;
    }
    if (before === 'running' && loop) loop.setPaused(false);
    if (before !== 'paused') ctx.bus.emit('pause', { paused: false, reason });
  }

  /** 시스템 이유가 떠 있는 동안 새 경기 루프가 섰다: 멈춘 채로 두고, 이유가 풀리면 "돌아오면" 규칙을 따른다 */
  function adoptLoop() {
    if (!reasons.size || !ctx.loop) return;
    before = 'running';
    ctx.loop.setPaused(true);
  }

  return { add, remove, adoptLoop, has: (id) => reasons.has(id) };
}

// ── 붙이는 일들 ──────────────────────────────────────────────────────────────

/** bus 'pause' 는 이유와 상관없이 소리를 재우고 깨우며, HUD · 컷인의 CSS 애니메이션을 세운다 (20.8절) */
function wirePauseEffects(ctx) {
  ctx.bus.on('pause', (ev) => {
    const paused = !!(ev && ev.paused);
    if (ctx.audio) { if (paused) ctx.audio.suspend(); else ctx.audio.resume(); }
    for (const el of [ctx.dom.hud, ctx.dom.cutin]) {
      if (!el) continue;
      el.style.animationPlayState = paused ? 'paused' : '';
      el.classList.toggle('hk-paused', paused);
    }
  });
}

function wireVisibility(ctx, sys, rearmUnlock) {
  const onHidden = () => sys.add('hidden', 'hidden');
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { onHidden(); return; }
    sys.remove('hidden', 'hidden');
    if (ctx.audio && ctx.audio.unlocked === false) rearmUnlock();
  });
  window.addEventListener('pagehide', onHidden);
  window.addEventListener('pageshow', () => { if (!document.hidden) sys.remove('hidden', 'hidden'); });
  window.addEventListener('blur', () => {
    if (humanMatch(ctx) && ctx.match.phase === 'play') sys.add('blur', 'hidden');
  });
  window.addEventListener('focus', () => sys.remove('blur', 'hidden'));
  // 틀(iframe) 안에서는 바깥을 만진 뒤 게임을 만져도 focus 가 돌아오지 않는다 (touch.js 가 기본 동작을 막는다): 만지면 깨어난다
  window.addEventListener('pointerdown', () => { if (sys.has('blur')) { window.focus(); sys.remove('blur', 'hidden'); } }, true);
}

function wireResize(ctx, sys, full) {
  let timer = 0;
  const askTurn = () => showOverlay(ctx, 'rotate', 'system.rotate', null, full.waiting ? 'system.rotate.tap' : 'system.rotate.lock');
  const apply = () => {
    timer = 0;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = window.devicePixelRatio || 1;
    const portrait = window.matchMedia('(orientation: portrait)').matches;
    document.documentElement.style.setProperty('--hk-scale', String(Math.round((h / 720) * 10000) / 10000));
    ctx.bus.emit('resize', { w, h, dpr, portrait });
    for (const m of lifecycleModules(ctx)) m.resize(w, h, dpr);
    if (isTouchDevice() && portrait) {
      askTurn();
      sys.add('portrait', 'portrait');
    } else {
      hideOverlay(ctx, 'rotate');
      sys.remove('portrait', 'portrait');
    }
  };
  const schedule = () => { if (timer) clearTimeout(timer); timer = setTimeout(apply, RESIZE_DEBOUNCE_MS); };
  window.addEventListener('resize', schedule);
  window.addEventListener('orientationchange', schedule);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', schedule);
  full.onDone = () => { if (sys.has('portrait')) askTurn(); };            // 거절됐으면 '한 번 눌러 보세요' 는 더 맞지 않는다
  apply();
}

/** 첫 사용자 동작에서 audio.unlock() (17.5절). → 다시 거는 함수 */
function wireAudioUnlock(ctx) {
  let armed = false;
  const onFirst = () => {                              // 정말 풀릴 때까지 걸어 둔다 (거절되거나 답이 없는 동작이 먼저 올 수 있다)
    let ok = false;
    try { ok = ctx.audio ? ctx.audio.unlock() : false; } catch (err) { console.warn('[hk:core] audio.unlock 실패', err); }
    Promise.resolve(ok).then((v) => { if (v && armed) { disarm(); ctx.bus.emit('audio:unlocked', {}); } });
  };
  function arm() {
    if (armed) return;
    armed = true;
    for (const t of UNLOCK_EVENTS) window.addEventListener(t, onFirst, true);
  }
  function disarm() {
    armed = false;
    for (const t of UNLOCK_EVENTS) window.removeEventListener(t, onFirst, true);
  }
  arm();
  return arm;
}

/**
 * 터치 기기의 첫 누름: 전체 화면 → 가로 고정 (17.5절). 손가락은 떼는 순간(pointerup)부터 사용자 동작이다: pointerdown 에 청하면 늘 거절된다.
 * 스스로는 한 번만 청한다. 거절되면(앱 안의 틀) 그대로 두고, 사람이 나가면 다시 부르지 않는다 — 이 기기에서는 다음에 열 때도 (저장 'fullscreen').
 * 다시 켜는 곳은 설정의 '전체 화면' 줄이다 (ctx.fullscreen). 사람이 뛰는 경기 중에는 청하지 않는다: 화면이 바뀌며 손가락이 끊긴다.
 * 답을 기다리는 곳이 없으므로 답이 오지 않아도 게임은 그대로다. → { waiting 아직 스스로 청할 수 있는가, onDone }
 */
function wireFullscreen(ctx) {
  const el = document.documentElement;
  const full = { waiting: false, onDone: null };
  if (!isTouchDevice() || !el.requestFullscreen || document.fullscreenEnabled === false) return full;
  const inside = () => !!document.fullscreenElement;
  const left = ctx.save.get('fullscreen', null);
  const ask = () => {
    let req;
    try { req = el.requestFullscreen({ navigationUI: 'hide' }); } catch (err) { req = Promise.reject(err); }
    return Promise.resolve(req).then(() => (screen.orientation && screen.orientation.lock ? screen.orientation.lock('landscape') : undefined)).catch(() => { /* 쓸 수 없는 곳이다: 알릴 일이 아니다 */ });
  };
  ctx.fullscreen = {
    get on() { return inside(); },
    set(v) {
      ctx.save.set('fullscreen', { left: !v });
      if (v && !inside()) ask(); else if (!v && inside()) Promise.resolve(document.exitFullscreen()).catch(() => {});
    },
  };
  // 화면을 끄거나 앱을 바꿔도 전체 화면이 풀린다: 게임을 보고 있는 채로 풀렸을 때만 사람이 나간 것이다
  document.addEventListener('fullscreenchange', () => {
    if (!inside()) setTimeout(() => { if (!document.hidden && !inside()) ctx.save.set('fullscreen', { left: true }); }, 600);
  });
  if (inside() || (left && left.left)) return full;
  full.waiting = true;
  const onUp = (ev) => {
    if (ev.pointerType !== 'touch' || !ev.isPrimary || (humanMatch(ctx) && ctx.match.phase !== 'end')) return;
    window.removeEventListener('pointerup', onUp, true);
    full.waiting = false;
    const done = () => { if (full.onDone) full.onDone(); full.onDone = null; };
    setTimeout(done, 1500);
    ask().then(done);
  };
  window.addEventListener('pointerup', onUp, true);
  return full;
}

function wireGestures(ctx) {
  document.addEventListener('gesturestart', (ev) => ev.preventDefault());
  if (ctx.dom.touch) ctx.dom.touch.addEventListener('contextmenu', (ev) => ev.preventDefault());
}

/** WebGL 컨텍스트를 잃음 → 멈춤 · 덮개, 5초 안에 못 되찾으면 오류 화면과 다시 불러오기 (17.5절) */
function wireContextLoss(ctx, sys) {
  const canvas = ctx.dom.canvas;
  if (!canvas) return;
  let timer = 0;
  canvas.addEventListener('webglcontextlost', (ev) => {
    ev.preventDefault();
    sys.add('context', 'context');
    ctx.bus.emit('context', { lost: true });
    showOverlay(ctx, 'context', 'system.contextLost');
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = 0;
      hideOverlay(ctx, 'context');
      showOverlay(ctx, 'context-failed', 'system.error', { textKey: 'system.reload', onClick: () => location.reload() });
      document.documentElement.dataset.hk = 'error';
    }, CONTEXT_TIMEOUT_MS);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    if (timer) { clearTimeout(timer); timer = 0; }
    hideOverlay(ctx, 'context');
    if (ctx.dom.system.querySelector('[data-overlay="context-failed"]')) { hideOverlay(ctx, 'context-failed'); document.documentElement.dataset.hk = hk.readyState; }      // 늦게 돌아왔다: 오류 표시도 걷는다
    ctx.bus.emit('context', { lost: false });
    if (ctx.match) for (const m of lifecycleModules(ctx)) m.resync(ctx.match);
    sys.remove('context', 'context');
  });
}

/** 경기 중의 뒤로 가기(폰 · 태블릿의 밀기와 단추): 사람이 뛰는 경기가 시작되면 방문 기록에 자리를 하나 끼워, 나가는 대신 일시정지 창을 연다. 경기가 끝나면 그 자리를 거둔다.
 *  방문 기록을 막은 틀에서는 아무 일도 하지 않는다 */
function wireBack(ctx) {
  let want = false, have = false, busy = 0;
  const sync = () => {
    if (busy || want === have) return;
    try {
      if (want) { history.pushState({ hk: 1 }, ''); have = true; return; }
      have = false;
      busy = setTimeout(() => { busy = 0; sync(); }, 1500);               // popstate 가 오지 않는 틀
      history.back();
    } catch { clearTimeout(busy); busy = 0; want = have = false; }
  };
  window.addEventListener('popstate', () => {
    if (busy) { clearTimeout(busy); busy = 0; sync(); return; }
    if (!have) return;
    have = false;
    sync();
    if (want && ctx.match) ctx.bus.emit('menu:nav', { dir: 'pause', source: 'back' });
  });
  ctx.bus.on('match', (ev) => { if (ev && ev.phase === 'begin') want = humanMatch(ctx); else if (ev && ev.phase === 'end') want = false; sync(); });
}

/**
 * 설치하는 앱(tools/android)의 뒤로 단추: 앱이 HK_HOST.back() 을 부른다. 웹에는 HK_HOST 가 없다.
 * 글을 쓰던 중이면 글쇠판부터, 경기 중이면 일시정지, 첫 메뉴에서는 끝낼지 묻고, 나머지는 화면의 '뒤로' 와 같다.
 * → 맡았는가. false(타이틀 · 오류 화면)면 앱이 두 번 눌러 끝내게 한다
 */
function wireHost(ctx) {
  const host = globalThis.HK_HOST, ui = ctx.ui;
  if (!host || !ui) return;
  const ask = async () => {
    const under = ui.cur, sk = await ui.k2();
    if (ui.cur !== under) return;
    const go = await sk.dialog(ui, { title: ui.t('system.quit'), back: false, under, cells: [{ label: ui.t('system.quit.no'), value: false, key: 'no' }, { label: ui.t('system.quit.yes'), value: true, key: 'yes' }] });
    if (go) host.quit();
  };
  host.back = () => {
    const at = document.activeElement, cur = ui.cur;
    if (document.documentElement.dataset.hk === 'error') return false;
    if (at && /^(INPUT|TEXTAREA)$/.test(at.tagName)) { at.blur(); return true; }
    if (ctx.dom.system.querySelector('.ti-demo')) { window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', isPrimary: true })); return true; }      // 시연은 아무 누름에나 끝난다
    if (cur && cur.name === 'title') return false;
    if (!cur && ctx.scenes.current === 'match' && ctx.loop && !ctx.loop.running && hk.errors.length) return false;      // 경기가 고장으로 섰다: 갇히지 않게
    if (cur && cur.name === 'menu' && !(ui.bl && ui.bl.busy)) { ask(); return true; }
    const taken = !!(cur || ui._load || (ui.bl && ui.bl.busy) || ctx.scenes.current === 'match');
    ctx.bus.emit('menu:nav', { dir: cur ? 'back' : 'pause', source: 'back' });
    return taken;
  };
}

function wireSystem(ctx) {
  const sys = createSystemPause(ctx);
  ctx.bus.on('match', (ev) => { if (ev && ev.phase === 'begin') sys.adoptLoop(); });
  wirePauseEffects(ctx);
  const rearmUnlock = wireAudioUnlock(ctx);
  wireVisibility(ctx, sys, rearmUnlock);
  wireResize(ctx, sys, wireFullscreen(ctx));
  wireGestures(ctx);
  wireBack(ctx);
  wireHost(ctx);
  wireContextLoss(ctx, sys);
}

// ── 시작 ─────────────────────────────────────────────────────────────────────

async function firstScene(ctx) {
  const params = ctx.params;
  const first = params.scene ?? (params.auto === 'match' ? 'match' : 'menu');
  const result = await ctx.scenes.go(first, params);
  if (first === 'match' && result && typeof result === 'object' && !params.mock) {
    // 주소로 연 경기가 끝나면 결과 화면을 거쳐 메뉴로 (16.1절)
    const intent = matchIntentFromParams(params, ctx.settings, ctx.save);
    await ctx.scenes.go('menu', { after: { summary: result, intent } });
  } else if (first === 'match' && result === null && !params.mock) {
    // 일시정지 메뉴의 "메뉴로"(12.8절 resolve(null)): 메뉴에서 연 경기와 같이 제목 화면으로. 전에는 멈춘 경기 화면에 갇혔다
    await ctx.scenes.go('menu', { noDemo: true });
  }
}

async function start() {
  const params = parseParams(location.search);
  hk.textZoom = installTextZoom(params.textzoom);
  let ctx = { params, dom: findDom(), bus: null, debug: null };
  try {
    await again(() => data.loadData());
    hk.timings.data = Math.round(now());
    ctx = makeContext(params, ctx.dom);
    await ctx.assets.init();
    hk.timings.assetsInit = Math.round(now());
    installDebug(ctx);
    ctx.input.attach();
    if (params.hud === false && ctx.dom.root) ctx.dom.root.classList.add('hk-nohud');
    await ctx.scenes.go('boot');
    if (params.mute) ctx.audio.setMuted(true);
    wireSystem(ctx);
    await firstScene(ctx);
  } catch (err) {
    if (!ctx.debug) installDebug(ctx);
    ctx.debug.fatal('core', err);
  }
}

start();
