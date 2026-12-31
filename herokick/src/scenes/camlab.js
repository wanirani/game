// src/scenes/camlab.js — 카메라 실험실 (ARCHITECTURE 16.2절). 담당 gfx-camera.
//# allFunctionsCalledOnLoad
// 샷 하나를 골라 회전목마(18.3절)의 해당 장면을 되풀이하며 그 샷을 camera.cut 으로 건다.
// 필살기 샷(orbit · low · top · side · dolly)은 그 필살기의 windup 에, chase 는 release 에, clash · gkClash 는 clash{start} 에,
// goalNet · goalOrbit 는 goal 에, perfectDodge 는 perfectDodge 사건에, intro · wide · broadcast 는 장면 첫 틱에 건다.
// check() : 샷 동안 공과 조종 선수가 화면 안에 있었는가(GDD 12.2) — stage.worldToScreen 으로 프레임마다.
// 추적 시점(diagonal · broadcast · close)은 조작판의 '시점' 고르기 · V 키 · lab.setView(id) 로 바꾼다 (섞기 viewBlendSec).
// 연출 샷이 끝나면 그때 고른 시점으로 돌아온다. check({ views: true }) 는 broadcast(추적) 항목을 시점마다 잰다(broadcast@<시점>).
// 조작판 글자는 만드는 사람용이라 한국어로 직접 쓴다 (16.2절의 예외).

import { createLoop } from '../core/loop.js';
import { loadSheets } from '../core/sheets.js';
import { VIEWS } from '../gfx/camera.js';

const TICK = 1 / 60;
const EVENT_RING = 600;
const CHECK_TICKS = 900;          // 샷 하나를 검사하며 기다리는 최대 틱
const CHECK_RENDER_EVERY = 10;
const CTRL_Y = 0.9;               // 조종 선수는 몸통 가운데를 잰다

export const SHOT_ITEMS = Object.freeze([
  'broadcast', 'orbit', 'low', 'top', 'side', 'dolly',
  'chase', 'clash', 'gkClash', 'goalNet', 'goalOrbit', 'perfectDodge', 'intro', 'wide',
]);
const SPECIAL_SHOTS = Object.freeze(['orbit', 'low', 'top', 'side', 'dolly', 'chase']);
const SAVE_SHOTS = Object.freeze(['clash', 'gkClash']);
const SCENE_OF = Object.freeze({ broadcast: 'move', goalNet: 'goal', goalOrbit: 'goal', perfectDodge: 'combat', intro: 'intro', wide: 'end' });
const START_CUT = Object.freeze({ broadcast: {}, intro: { seconds: 2 }, wide: { seconds: 3 } });
/**
 * GDD 12.2 "연출 시점에서도 공과 조종 선수는 화면 안" 을 샷마다 [공, 조종 선수] 로 어떻게 재는가. 'hard' = 검사, 'warn' = 경고만(skipped).
 * 계약과 다름: GDD 12.2 의 같은 표가 chase 는 "공 뒤에서 쫓는다", 격돌은 "골키퍼 옆 5 m" 로 정하는데 조종 선수는 늘 필드 선수다
 * (sim/input.js 의 switchControl 은 골키퍼를 고르지 않는다). 그래서 chase · clash · gkClash 의 조종 선수와, 공이 죽은 뒤의
 * 연출(goalNet · goalOrbit · intro · wide)은 경고로만 잰다. 공은 chase · clash · gkClash 에서도 반드시 화면 안이어야 한다.
 */
export const SHOT_RULE = Object.freeze({
  broadcast: ['hard', 'hard'], orbit: ['hard', 'hard'], low: ['hard', 'hard'], top: ['hard', 'hard'], side: ['hard', 'hard'], dolly: ['hard', 'hard'],
  perfectDodge: ['hard', 'hard'], chase: ['hard', 'warn'], clash: ['hard', 'warn'], gkClash: ['hard', 'warn'],
  goalNet: ['warn', 'warn'], goalOrbit: ['warn', 'warn'], intro: ['warn', 'warn'], wide: ['warn', 'warn'],
});

let session = null;

// ── 순수 함수 ───────────────────────────────────────────────────────────────

/** 이 사건이 item 샷을 걸 때인가 → camera.cut 의 opts 또는 null */
export function cueFor(item, ev, specialId) {
  if (SPECIAL_SHOTS.includes(item)) {
    if (ev.type !== 'special' || ev.id !== specialId) return null;
    if (item === 'chase') return ev.phase === 'release' ? { by: ev.by, seconds: 1.5 } : null;
    if (ev.phase !== 'windup') return null;
    return { by: ev.by, tx: ev.tx, tz: ev.tz, launch: ev.launch, seconds: Math.max(0.5, (ev.ticks || 30) * TICK + 0.25) };
  }
  if (SAVE_SHOTS.includes(item)) {
    if (ev.type !== 'clash' || ev.stage !== 'start') return null;
    return { by: ev.shooter, gk: ev.gk, x: ev.x, z: ev.z, seconds: Math.max(0.6, (ev.len || 40) * TICK) };
  }
  if (item === 'goalNet' || item === 'goalOrbit') {
    if (ev.type !== 'goal') return null;
    return { by: ev.scorer, side: ev.x >= 0 ? 1 : -1, seconds: item === 'goalNet' ? 0.7 : 2.5 };
  }
  if (item === 'perfectDodge') return ev.type === 'perfectDodge' ? { seconds: 1.2 } : null;
  return null;
}

/** 샷 통계 → LabCheck 항목 둘 (<샷>:ball, <샷>:ctrl) */
export function shotItems(name, st) {
  const rule = SHOT_RULE[name] || ['hard', 'hard'];
  const cut = st.frames > 0;
  const one = (what, off, how) => ({
    name: name + ':' + what,
    ok: cut && off === 0,
    value: cut ? off + ' / ' + st.frames + ' frames off screen' : 'not cut',
    limit: 0,
    skipped: how === 'warn',
    note: (how === 'warn' ? 'warning only (GDD 12.2 vs this shot\'s framing); ' : '') + 'cuts ' + st.cuts,
  });
  return [one('ball', st.offBall, rule[0]), one('ctrl', st.offCtrl, rule[1])];
}

function rosterSpecials(data) {
  const src = data.rosterSource && data.rosterSource();
  return src && src.roster && Array.isArray(src.roster.specials) ? src.roster.specials : [];
}

/** 샷에 맞는 필살기: 주소의 special(종류가 맞으면) → 그 샷을 choreo.camera 로 쓰는 첫 슛 → 첫 슛 / 첫 선방 */
export function specialFor(item, specials, wanted) {
  const want = wanted ? specials.find((sp) => sp.id === wanted) : null;
  if (SAVE_SHOTS.includes(item)) {
    if (want && want.kind === 'save') return want.id;
    const save = specials.find((sp) => sp.kind === 'save');
    return save ? save.id : null;
  }
  if (want && (want.kind === 'shot' || want.kind === 'ultimate')) return want.id;
  const same = specials.find((sp) => sp.kind === 'shot' && sp.choreo && sp.choreo.camera === item);
  if (same) return same.id;
  const shot = specials.find((sp) => sp.kind === 'shot');
  return shot ? shot.id : null;
}

function ctrlPlayer(m) {
  for (const t of m.teams || []) if (t && t.ctrl >= 0 && m.players[t.ctrl]) return m.players[t.ctrl];
  return null;
}

// ── 장면 ──────────────────────────────────────────────────────────────────

function createSession(ctx) {
  const p = ctx.params || {};
  const data = ctx.data;
  const stage = ctx.stage;
  const cam = ctx.camera;
  const frameOrder = [ctx.stage, ctx.chars, ctx.fx, ctx.camera, ctx.ui.hud, ctx.audio];
  const eventOrder = [ctx.camera, ctx.stage, ctx.chars, ctx.fx, ctx.ui.hud, ctx.audio];
  const specials = rosterSpecials(data);
  const ring = [];
  const scr = { x: 0, y: 0 };
  const probe = { x: 0, y: 0, z: 0 };
  const s = {
    item: null, specialId: null, car: null, mock: null, begun: false,
    win: null,                // { item, left } — perfectDodge · broadcast 처럼 shot 이름으로 못 재는 창
    stats: null, lastSceneT: -1,
    reloading: null, skipRender: false, showSeq: 0,
    loop: null, offs: [], panel: null, done: false, resolve: null, lastInfo: -1,
  };
  const promise = new Promise((res) => { s.resolve = res; });
  const newStats = () => ({ frames: 0, offBall: 0, offCtrl: 0, cuts: 0 });

  async function loadAll(info) { await Promise.all(frameOrder.map((m) => m.load(info))); }
  function beginAll(match) { ctx.match = match; for (const m of frameOrder) m.begin(match); s.begun = true; }
  function endAll() {
    if (!s.begun) return;
    s.begun = false;
    for (const m of frameOrder) m.end();
    ctx.match = null;
  }
  async function settle() { while (s.reloading) await s.reloading; }

  function cut(opts) {
    if (cam.mode !== 'broadcast') cam.setMode('broadcast');
    if (!cam.cut(s.item, opts || {})) return;
    s.stats.cuts += 1;
    if (s.item === 'perfectDodge' || s.item === 'broadcast') s.win = { item: s.item, left: s.item === 'broadcast' ? Infinity : (opts.seconds || 1.2) };
  }

  function deliver(evs, match) {
    for (let i = 0; i < evs.length; i++) {
      const ev = evs[i];
      ring.push(ev);
      for (const m of eventOrder) m.onEvent(ev, match);
      const cue = cueFor(s.item, ev, s.specialId);
      if (cue) cut(cue);
    }
    if (ring.length > EVENT_RING) ring.splice(0, ring.length - EVENT_RING);
  }

  function sceneStart() {
    s.win = null;
    if (START_CUT[s.item]) cut({ ...START_CUT[s.item] });
  }

  function reload(evs) {
    const car = s.car;
    s.reloading = (async () => {
      endAll();
      await loadAll(s.mock.mockInfo(car.match));
      if (s.done) return;
      beginAll(car.match);
      if (car.t === 0) sceneStart();
      deliver(evs, car.match);
    })().catch((err) => ctx.debug.error('camera', err)).finally(() => { s.reloading = null; });
  }

  function tick() {
    if (s.done || s.reloading || !s.car) return;
    const car = s.car;
    car.next();
    const m = car.match;
    if (car.changed) { reload(m.events.slice()); return; }
    if (car.t === 0) sceneStart();
    deliver(m.events, m);
  }

  /** 프레임마다: 지금 이 샷이 걸려 있으면 공 · 조종 선수가 화면 안인가 */
  function measure(m, dt) {
    const st = s.stats;
    let on = false;
    if (s.win) {
      on = s.item === 'broadcast' ? cam.shot === 'broadcast' : true;
      s.win.left -= dt;
      if (s.win.left <= 0) s.win = null;
    } else {
      on = cam.shot === s.item;
    }
    if (!on || !m.ball) return;
    st.frames += 1;
    if (!stage.worldToScreen(m.ball, scr)) st.offBall += 1;
    const c = ctrlPlayer(m);
    if (c) {
      probe.x = c.x; probe.y = (c.y || 0) + CTRL_Y; probe.z = c.z;
      if (!stage.worldToScreen(probe, scr)) st.offCtrl += 1;
    }
  }

  function frame(f) {
    if (s.done || s.reloading || !s.car) return;
    const m = s.car.match;
    f.worldDt = f.dt * m.time.vis;
    for (const mod of frameOrder) mod.sync(m, f.alpha, f);
    for (const mod of frameOrder) mod.update(f.dt, f);
    if (f.dt > 0) measure(m, f.dt);
    if (!s.skipRender) stage.render(f);
    if (f.rawDt > 0 && !f.paused && typeof ctx.debug.sampleFrame === 'function') ctx.debug.sampleFrame(f.rawDt * 1000);
    const k = Math.floor(f.now / 500);
    if (s.panel && k !== s.lastInfo) { s.lastInfo = k; updateInfo(); }
  }

  function updateInfo() {
    if (!s.panel || !s.stats) return;
    const st = s.stats;
    s.panel.set('info', `시점 ${cam.view}, 지금 샷 ${cam.shot}, 건 횟수 ${st.cuts}, 잰 프레임 ${st.frames}, 공 밖 ${st.offBall}, 조종 선수 밖 ${st.offCtrl}`);
  }

  /** 추적 시점을 바꾼다 (blend 가 참이면 섞는다) */
  function setView(id, blend = true) {
    if (!VIEWS.includes(id) || typeof cam.setView !== 'function') { ctx.debug.warn('camera', 'camlab: unknown view ' + id); return; }
    cam.setView(id, blend);
    if (s.panel) s.panel.set('view', cam.view);
    updateInfo();
  }

  function nextView(dir) {
    const i = VIEWS.indexOf(cam.view);
    setView(VIEWS[(i + dir + VIEWS.length) % VIEWS.length]);
  }

  async function show(id, opts = {}) {
    const item = SHOT_ITEMS.includes(id) ? id : null;
    if (!item) { ctx.debug.warn('camera', 'camlab: unknown shot ' + id); return; }
    const seq = ++s.showSeq;
    await settle();
    if (!s.mock) s.mock = await import('../dev/mockmatch.js');
    if (seq !== s.showSeq || s.done) return;
    const wanted = opts.special ?? p.special ?? null;
    const needsSpecial = SPECIAL_SHOTS.includes(item) || SAVE_SHOTS.includes(item);
    const sid = needsSpecial ? specialFor(item, specials, wanted) : null;
    let home;
    if (sid) { try { home = data.getHero(data.getSpecial(sid).hero).team; } catch { home = undefined; } }
    const pitch = p.pitch && data.listPitches().some((x) => x.id === p.pitch) ? p.pitch : undefined;
    const carOpts = { seed: p.seed ?? 1, home, pitch, loop: true };
    if (sid) carOpts.special = sid; else carOpts.scenes = [SCENE_OF[item]];
    endAll();
    s.car = null;
    s.item = item;
    s.specialId = sid;
    s.stats = newStats();
    s.win = null;
    const car = s.mock.createCarousel(carOpts);
    car.next();                                   // 첫 틱: 장면에 맞는 경기로 바뀌어 있을 수 있다
    await loadAll(s.mock.mockInfo(car.match));
    if (seq !== s.showSeq || s.done) return;
    s.car = car;
    beginAll(car.match);
    if (cam.mode !== 'broadcast') cam.setMode('broadcast');
    sceneStart();
    deliver(car.match.events, car.match);
    lab.current = item;
    if (s.panel) s.panel.set('item', item);
    if (s.loop) s.loop.renderOnce();
    updateInfo();
  }

  async function runFast(maxTicks, until) {
    const wasPaused = s.loop.paused;
    s.loop.setPaused(true);
    try {
      for (let i = 0; i < maxTicks && !s.done; i++) {
        if (until()) break;
        s.skipRender = i % CHECK_RENDER_EVERY !== 0;
        s.loop.stepOnce(1);
        if (s.reloading) await settle();
      }
    } finally {
      s.skipRender = false;
    }
    if (!s.done) s.loop.renderOnce();
    if (!wasPaused) s.loop.setPaused(false);
  }

  /** 샷 하나를 걸고 끝날 때까지 (또는 장면 한 바퀴) 잰다 */
  async function measureItem(item) {
    await show(item);
    if (s.done) return;
    let seenOn = false;
    await runFast(CHECK_TICKS, () => {
      const on = s.win ? true : cam.shot === item;
      if (on) seenOn = true;
      return seenOn && !on && s.stats.cuts > 0;
    });
  }

  /** opts.views: true(모든 시점) 또는 시점 id 배열 — broadcast(추적) 항목을 그 시점마다 다시 잰다 */
  async function check(opts = {}) {
    const back = s.item;
    const items = [];
    for (const item of SHOT_ITEMS) {
      await measureItem(item);
      if (s.done) break;
      items.push(...shotItems(item, s.stats));
    }
    const views = opts.views === true ? VIEWS : Array.isArray(opts.views) ? opts.views.filter((v) => VIEWS.includes(v)) : [];
    if (views.length && !s.done) {
      const was = cam.view;
      for (const v of views) {
        setView(v, false);
        await measureItem('broadcast');
        if (s.done) break;
        for (const it of shotItems('broadcast', s.stats)) items.push({ ...it, name: it.name.replace('broadcast', 'broadcast@' + v) });
      }
      if (!s.done) setView(was, false);
    }
    if (!s.done && back) await show(back);
    return { ok: items.every((it) => it.skipped || it.ok), items };
  }

  function nextItem(dir) {
    const i = SHOT_ITEMS.indexOf(s.item);
    const id = SHOT_ITEMS[(i + dir + SHOT_ITEMS.length) % SHOT_ITEMS.length];
    show(id).catch((err) => ctx.debug.error('camera', err));
  }

  function pause(on) {
    if (!s.loop) return;
    s.loop.setPaused(!!on);
    if (s.panel) s.panel.set('pause', !!on);
  }

  const lab = {
    id: 'camlab',
    items() { return SHOT_ITEMS.map((id) => ({ id, label: id + (SCENE_OF[id] ? ' (' + SCENE_OF[id] + ')' : '') })); },
    current: null,
    show,
    pause,
    async seek(seconds) {
      if (!s.car) return;
      await settle();
      const n = Math.max(0, Math.round((Number(seconds) || 0) / TICK));
      await show(s.item);
      await runFast(n, () => false);
    },
    check,
    setView,
    get view() { return cam.view; },
    views: VIEWS,
    get stats() { return s.stats ? { ...s.stats } : null; },
    get specialId() { return s.specialId; },
  };

  function onKey(e) {
    if (e.repeat && e.key !== ',' && e.key !== '.') return;
    switch (e.key) {
      case '[': nextItem(-1); break;
      case ']': nextItem(1); break;
      case 'v': case 'V': nextView(e.shiftKey ? -1 : 1); break;
      case ' ': pause(!s.loop.paused); e.preventDefault(); break;
      case '.': if (s.loop.paused) s.loop.stepOnce(1); break;
      case ',': if (s.loop.paused) s.loop.renderOnce(); break;   // 회전목마는 되감을 수 없어 지금 프레임을 다시 그린다
      case 'Escape': ctx.scenes.go('menu').catch((err) => ctx.debug.error('core', err)); break;
      default: break;
    }
  }

  function makePanel() {
    if (!ctx.debug || typeof ctx.debug.panel !== 'function') return null;
    return ctx.debug.panel('camlab', {
      title: '카메라 실험실',
      rows: [
        { id: 'item', label: '샷', kind: 'select', value: s.item, options: SHOT_ITEMS.slice(), onChange: (v) => show(v).catch((err) => ctx.debug.error('camera', err)) },
        { id: 'view', label: '시점 (V)', kind: 'select', value: cam.view, options: VIEWS.slice(), onChange: (v) => setView(v) },
        { id: 'pause', label: '멈춤', kind: 'toggle', value: false, onChange: (v) => pause(!!v) },
        { id: 'check', label: '검사', kind: 'button', onChange: () => check({ views: true }).then((r) => s.panel && s.panel.set('info', '검사 ' + (r.ok ? '통과' : '실패') + ', ' + r.items.filter((it) => !it.ok).map((it) => it.name).join(' '))) },
        { id: 'info', label: '정보', kind: 'text', value: '' },
      ],
    });
  }

  function registerApi() {
    const api = {
      async step(n = 1) {
        s.loop.setPaused(true);
        s.loop.stepOnce(n);
        await settle();
        const m = s.car ? s.car.match : null;
        return m ? { tick: m.tick, simTick: m.simTick, phase: m.phase } : { tick: 0, simTick: 0, phase: null };
      },
      async stepUntil(pred, maxTicks = 1800) {
        s.loop.setPaused(true);
        let used = -1;
        for (let i = 1; i <= maxTicks; i++) {
          s.loop.stepOnce(1);
          if (s.reloading) await settle();
          if (s.done) break;
          const m = s.car ? s.car.match : null;
          if (m && pred(m, m.events)) { used = i; break; }
        }
        return used;
      },
      resume() { s.loop.setPaused(false); },
    };
    for (const [name, fn] of Object.entries(api)) ctx.debug.register(name, () => fn);
    ctx.debug.register('events', ring);
  }

  async function run() {
    s.loop = createLoop({ tick, frame, onError(err) { if (ctx.debug.fatal) ctx.debug.fatal('camera', err); else ctx.debug.error('camera', err); } });
    ctx.loop = s.loop;
    const first = p.item && SHOT_ITEMS.includes(p.item) ? p.item : 'orbit';
    if (p.item && !SHOT_ITEMS.includes(p.item)) ctx.debug.warn('camera', 'camlab: unknown shot ' + p.item);
    await show(first);
    if (s.done) return promise;
    ctx.debug.register('lab', lab);
    ctx.debug.register('camlab', lab);
    registerApi();
    s.panel = makePanel();
    if (s.panel) s.panel.set('item', lab.current);
    window.addEventListener('keydown', onKey);
    s.offs.push(() => window.removeEventListener('keydown', onKey));
    s.loop.start();
    updateInfo();
    ctx.debug.markReady('lab');
    return promise;
  }

  function close() {
    if (s.done) return;
    s.done = true;
    if (s.loop) { s.loop.dispose(); if (ctx.loop === s.loop) ctx.loop = null; }
    for (const off of s.offs) off();
    s.offs = [];
    if (s.panel) { s.panel.remove(); s.panel = null; }
    endAll();
    s.resolve(null);
  }

  return { run, close };
}

export default {
  id: 'camlab',
  async enter(ctx) {
    if (!ctx.stage || !ctx.stage.renderer) throw new Error('camlab: needs the real Stage (gfx/stage.js)');
    await loadSheets('match');      // HUD · 컷인 · 화면 이펙트의 스타일시트는 타이틀에서 받지 않는다 (core/sheets.js)
    const mine = createSession(ctx);
    session = mine;
    return mine.run();
  },
  async exit() {
    if (session) session.close();
    session = null;
  },
};
