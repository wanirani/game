// src/scenes/fxlab.js — 이펙트 실험실 (ARCHITECTURE 16.2절). 담당 gfx-fx.
// special=<id> : 진짜 경기(시뮬레이션)로 그 필살기를 되풀이한다. special{end} 뒤 90틱이 지나면 같은 시드로 경기를 다시 만들고
//                렌더 모듈의 end() → begin(새 match) 를 부른 뒤 다시 건다. 시뮬레이션이 아직 못 하면(debugScenario 가 false,
//                또는 300틱 안에 cutin 이 없음) 경고 한 줄을 남기고 회전목마(18.3절)로 대신한다.
// fx=<preset>  : stage.setBackdrop(pitch) 위에 그 이펙트를 1.5초마다 fx.spawn(preset, {x:0,y:0,z:0}, { element }) 한다.
// check()      : fx.count().particles ≤ ctx.quality.maxParticles, 되풀이 한 바퀴에 special 의 다섯 단계가 모두 났는가.
// 조작판 글자는 만드는 사람용이라 한국어로 직접 쓴다 (16.2절의 예외).

import { createLoop } from '../core/loop.js';
import { loadSheets } from '../core/sheets.js';
import { matchIntentFromParams } from '../core/params.js';

const TICK = 1 / 60;
const REPLAY_GAP = 90;          // special{end} 뒤 다시 걸 때까지 (16.2절)
const CUTIN_WAIT = 300;         // 이 안에 cutin 이 없으면 회전목마로 (16.2절)
const LOOP_MAX = 1500;          // cutin 은 났는데 end 가 끝내 안 나면 이만큼 뒤에 다시 건다
const CHECK_TICKS = 1800;       // check() 가 한 바퀴를 기다리는 최대 틱
const CHECK_RENDER_EVERY = 12;  // check() 가 빨리 돌릴 때 몇 틱마다 그릴지
const FX_EVERY = 1.5;           // fx= 의 되풀이 간격(초)
const FX_LIFE = 1.2;            // 이어지는 이펙트(aura · trail …)를 낼 때의 수명(초)
const EVENT_RING = 600;

export const PHASES = Object.freeze(['cutin', 'windup', 'release', 'impact', 'end']);
// 16.6절 specials suite: impact 는 "0번 이상" — 진짜 시뮬레이션에서는 날아가다 아무것도 맞지 않으면(골 · 세이브 · 돌파 · 수비) 없다.
// 회전목마는 언제나 내지만 한 바퀴의 통과 조건에는 넣지 않는다 (본 단계는 value 에 그대로 적는다).
const OPTIONAL_PHASES = Object.freeze(['impact']);

const ORBIT = Object.freeze({ radius: 9.5, height: 4.2, sec: 24, fov: 45, look: [0, 1, 0] });

let session = null;

// ── 순수 함수 ───────────────────────────────────────────────────────────────

/** fx= 의 천천히 도는 시점. t 초 → { pos, look, fov } */
export function fxOrbitPose(t) {
  const a = (t / ORBIT.sec) * Math.PI * 2;
  return {
    pos: [Math.sin(a) * ORBIT.radius, ORBIT.height, Math.cos(a) * ORBIT.radius],
    look: ORBIT.look.slice(),
    fov: ORBIT.fov,
  };
}

/** 한 바퀴에 본 단계들 → LabCheck 항목 */
export function phaseItem(loop, kind, pending) {
  const seen = loop ? loop.phases : pending;
  const missing = PHASES.filter((ph) => !OPTIONAL_PHASES.includes(ph) && !seen.includes(ph));
  return {
    name: 'specialPhases',
    ok: !!loop && missing.length === 0,
    value: seen.join(',') || '-',
    limit: PHASES.map((ph) => (OPTIONAL_PHASES.includes(ph) ? '(' + ph + ')' : ph)).join(','),
    skipped: false,
    note: (loop ? 'loop via ' + kind : 'no completed loop yet (' + kind + ')') + (missing.length ? '; missing ' + missing.join(',') : ''),
  };
}

/** 그 영웅의 첫 필살기 id (슛 → 돌파 → 수비 → 선방 → 궁극기) */
function heroFirstSpecial(data, heroId) {
  try {
    const sp = data.heroSpecials(heroId);
    const first = sp.shot || sp.dribble || sp.defense || sp.save || sp.ultimate;
    return first ? first.id : null;
  } catch {
    return null;
  }
}

function rosterSpecials(data) {
  const src = data.rosterSource && data.rosterSource();
  return src && src.roster && Array.isArray(src.roster.specials) ? src.roster.specials : [];
}

/** match.js 와 같은 모양의 LoadInfo (12.1절) */
function infoOf(match, data) {
  const specials = match.players.flatMap((p) => Object.values(p.d.sp).filter(Boolean).map((id) => data.getSpecial(id)));
  const unique = [...new Map(specials.map((s) => [s.id, s])).values()];
  return {
    home: match.cfg.home, away: match.cfg.away, pitch: data.getPitch(match.cfg.pitch),
    heroIds: match.players.map((p) => p.heroId), specials: unique,
    summons: [...new Set(unique.map((s) => s.summon).filter(Boolean))],
  };
}

async function loadSim(p) {
  if (p.stub && p.dev) {
    const parts = String(p.stub).split(',');
    const [core, fb] = await Promise.all([import('../sim/core.js'), import('../sim/fallback.js')]);
    const ai = parts.includes('ai') ? fb.FallbackAI : await import('../sim/ai/index.js');
    const specials = parts.includes('specials') ? fb.FallbackSpecials : await import('../sim/specials/index.js');
    return core.makeSim({ ai, specials });
  }
  return import('../sim/index.js');
}

// ── 장면 ──────────────────────────────────────────────────────────────────

function createSession(ctx) {
  const p = ctx.params || {};
  const data = ctx.data;
  const stage = ctx.stage;
  const frameOrder = [ctx.stage, ctx.chars, ctx.fx, ctx.camera, ctx.ui.hud, ctx.audio];
  const eventOrder = [ctx.camera, ctx.stage, ctx.chars, ctx.fx, ctx.ui.hud, ctx.audio];
  const specials = rosterSpecials(data);
  const specialIds = new Set(specials.map((sp) => sp.id));
  const presets = ctx.fx && typeof ctx.fx.presets === 'function' ? ctx.fx.presets() : [];
  const ring = [];
  const s = {
    mode: null,               // 'special' | 'fx' | null (바꾸는 중)
    item: null,
    driver: null,
    begun: false,
    backdrop: false,
    run: null,                // { t, seen:Set, cutin, endAt }
    loops: [],                // [{ phases, kind }]
    peak: 0,
    fxT: 0, nextSpawn: 0, element: p.element || 'fire',
    reloading: null, skipRender: false, showSeq: 0,
    loop: null, offs: [], panel: null, done: false, resolve: null, lastInfo: -1,
  };
  const promise = new Promise((res) => { s.resolve = res; });
  let simMod = null;

  const newRun = () => ({ t: 0, seen: new Set(), cutin: false, endAt: -1 });

  // ── 렌더 모듈 ──
  async function loadAll(info) { await Promise.all(frameOrder.map((m) => m.load(info))); }

  function beginAll(match) {
    ctx.match = match;
    for (const m of frameOrder) m.begin(match);
    s.begun = true;
  }

  function endAll() {
    if (!s.begun) return;
    s.begun = false;
    for (const m of frameOrder) m.end();
    ctx.match = null;
  }

  function resyncAll() { if (s.driver) for (const m of frameOrder) m.resync(s.driver.match); }

  function deliver(evs, match) {
    for (let i = 0; i < evs.length; i++) {
      ring.push(evs[i]);
      for (const m of eventOrder) m.onEvent(evs[i], match);
    }
    if (ring.length > EVENT_RING) ring.splice(0, ring.length - EVENT_RING);
  }

  /** 지금 항목의 special 사건으로 한 바퀴를 센다 */
  function watch(evs) {
    const run = s.run;
    if (!run) return;
    for (const e of evs) {
      if (e.type !== 'special' || e.id !== s.item) continue;
      run.seen.add(e.phase);
      if (e.phase === 'cutin') run.cutin = true;
      if (e.phase === 'end') {
        run.endAt = run.t;
        s.loops.push({ phases: PHASES.filter((ph) => run.seen.has(ph)), kind: s.driver.kind });
        if (s.loops.length > 20) s.loops.shift();
        run.seen = new Set();
      }
    }
  }

  async function settle() { while (s.reloading) await s.reloading; }

  // ── 몰이꾼: 진짜 시뮬레이션 · 회전목마 ──
  function simDriver(sim, config, slow) {
    let match = sim.createMatch(config);
    return {
      kind: 'sim',
      get match() { return match; },
      info() { return infoOf(match, data); },
      step() { if (slow) slow(match); sim.step(match, []); return false; },
      scenario(sc) { return !!sim.debugScenario(match, sc); },
      reset() { match = sim.createMatch(config); },
    };
  }

  function mockDriver(mock, opts) {
    const car = mock.createCarousel(opts);
    return {
      kind: 'mock',
      get match() { return car.match; },
      info() { return mock.mockInfo(car.match); },
      step() { car.next(); return car.changed; },
      scenario() { return false; },
      reset() { car.jump(car.scenes[0]); },
    };
  }

  async function switchTo(drv) {
    endAll();
    s.driver = drv;
    s.run = newRun();
    await loadAll(drv.info());
    if (s.done) return;
    beginAll(drv.match);
  }

  /** 시뮬레이션이 아직 그 필살기를 못 한다 → 회전목마의 그 필살기 장면 */
  async function useCarousel(id, reason) {
    ctx.debug.warn('fx', 'fxlab: the sim cannot play ' + id + ' yet (' + reason + '); using the carousel');
    const mock = await import('../dev/mockmatch.js');
    let home;
    try { home = data.getHero(data.getSpecial(id).hero).team; } catch { home = undefined; }
    const pitch = p.pitch && data.listPitches().some((x) => x.id === p.pitch) ? p.pitch : undefined;
    // 계약과 다름: 16.2절은 special:<kind>:<archetype> 장면(그 원형의 첫 필살기)으로 대신한다고 한다.
    // 회전목마는 special:<id> 장면도 알아서 그 필살기 자체(이름 · 색 · 소환수)를 그대로 보여 줄 수 있으므로 그쪽을 쓴다.
    const drv = mockDriver(mock, { seed: p.seed ?? 1, special: id, home, pitch });
    await switchTo(drv);
    if (!s.done) s.mode = 'special';
  }

  function fallback(reason) {
    if (s.reloading) return;
    s.mode = null;
    s.reloading = useCarousel(s.item, reason)
      .catch((err) => ctx.debug.error('fx', err))
      .finally(() => { s.reloading = null; });
  }

  /** 같은 시드로 createMatch 를 다시 하고 end() → begin(새 match) 뒤 다시 건다 (load 는 다시 하지 않는다) */
  function replay() {
    const d = s.driver;
    if (!d) return;
    endAll();
    d.reset();
    beginAll(d.match);
    s.run = newRun();
    if (d.kind === 'sim' && !d.scenario({ type: 'special', id: s.item })) { fallback('debugScenario returned false on replay'); return; }
    resyncAll();
  }

  function reloadAfterChange(evs) {
    const d = s.driver;
    s.reloading = (async () => {
      endAll();
      await loadAll(d.info());
      if (s.done) return;
      beginAll(d.match);
      deliver(evs, d.match);
      watch(evs);
    })().catch((err) => ctx.debug.error('fx', err)).finally(() => { s.reloading = null; });
  }

  // ── 틱 · 프레임 ──
  function tick() {
    if (s.done || s.reloading || s.mode !== 'special' || !s.driver) return;
    const d = s.driver;
    const changed = d.step();
    const m = d.match;
    if (changed) { reloadAfterChange(m.events.slice()); return; }
    deliver(m.events, m);
    watch(m.events);
    const run = s.run;
    run.t += 1;
    if (d.kind !== 'sim') return;
    if (!run.cutin && run.t >= CUTIN_WAIT) { fallback('no special{cutin} within ' + CUTIN_WAIT + ' ticks'); return; }
    if (run.endAt >= 0 && run.t - run.endAt >= REPLAY_GAP) { replay(); return; }
    if (run.t >= LOOP_MAX || m.phase === 'ended') replay();
  }

  function setCamera(pose) {
    const cam = stage.camera;
    cam.position.set(pose.pos[0], pose.pos[1], pose.pos[2]);
    cam.up.set(0, 1, 0);
    cam.lookAt(pose.look[0], pose.look[1], pose.look[2]);
    if (Math.abs(cam.fov - pose.fov) > 1e-4) {
      cam.fov = pose.fov;
      cam.updateProjectionMatrix();
      if (stage.active && typeof stage.active.setViewport === 'function') stage.active.setViewport(stage.size.h * stage.size.pr, cam.fov);
    }
    cam.updateMatrixWorld();
  }

  function spawnFx() {
    if (!s.item) return;
    const continuous = ['aura', 'smoke', 'trail', 'embers', 'stun_freeze', 'stun_shock', 'stun_burn', 'stun_dizzy'].includes(s.item);
    const opts = { element: s.element };
    if (continuous) opts.life = FX_LIFE;
    ctx.fx.spawn(s.item, { x: 0, y: 0, z: 0 }, opts);
  }

  function fxFrame(f) {
    const dt = f.dt;
    s.fxT += dt;
    let guard = 0;
    while (s.fxT >= s.nextSpawn && guard++ < 4) { spawnFx(); s.nextSpawn += FX_EVERY; }
    setCamera(fxOrbitPose(s.fxT));
    f.worldDt = dt;
    stage.sync(null, 1, f);
    stage.update(dt, f);
    ctx.fx.update(dt, f);
    if (!s.skipRender) stage.render(f);
  }

  function specialFrame(f) {
    const m = s.driver.match;
    f.worldDt = f.dt * m.time.vis;
    for (const mod of frameOrder) mod.sync(m, f.alpha, f);
    for (const mod of frameOrder) mod.update(f.dt, f);
    if (!s.skipRender) stage.render(f);
  }

  // stepUntil 의 한 틱 뒤: 그리지 않고 렌더 모듈의 상태만 실제 한 틱만큼 흘린다 (match.js 와 같은 까닭)
  const quiet = { now: 0, rawDt: TICK, dt: TICK, worldDt: 0, alpha: 1, steps: 1, paused: false, silent: true };
  function quietFrame() {
    if (s.mode !== 'special' || !s.driver || s.reloading) return;
    const m = s.driver.match;
    quiet.now += TICK * 1000;
    quiet.worldDt = quiet.dt * m.time.vis;
    for (const mod of frameOrder) mod.sync(m, 1, quiet);
    for (const mod of frameOrder) mod.update(quiet.dt, quiet);
  }

  function frame(f) {
    if (s.done || s.reloading) return;
    if (s.mode === 'special' && s.driver) specialFrame(f);
    else if (s.mode === 'fx') fxFrame(f);
    else return;
    const n = ctx.fx.count().particles;
    if (n > s.peak) s.peak = n;
    if (f.rawDt > 0 && !f.paused && typeof ctx.debug.sampleFrame === 'function') ctx.debug.sampleFrame(f.rawDt * 1000);
    const k = Math.floor(f.now / 500);
    if (s.panel && k !== s.lastInfo) { s.lastInfo = k; updateInfo(); }
  }

  function drawOnce() {
    if (s.loop) { s.loop.renderOnce(); return; }
    frame({ now: 0, rawDt: 0, dt: 0, worldDt: 0, alpha: 1, steps: 0, paused: true });
  }

  function updateInfo() {
    if (!s.panel) return;
    const c = ctx.fx.count();
    const max = ctx.quality ? ctx.quality.maxParticles : '?';
    const last = s.loops[s.loops.length - 1];
    const how = s.mode === 'fx' ? '이펙트만' : s.driver ? (s.driver.kind === 'sim' ? '시뮬레이션' : '회전목마') : '-';
    s.panel.set('info', `${how} · 바퀴 ${s.loops.length} · 단계 ${last ? last.phases.length : 0}/5 · 입자 ${c.particles}/${max} (최대 ${s.peak})`);
  }

  // ── 항목 띄우기 ──
  async function showSpecial(id, seq) {
    if (s.backdrop) { await stage.setBackdrop(null); s.backdrop = false; }
    if (seq !== s.showSeq || s.done) return;
    s.item = id;
    s.loops = [];
    if (!simMod) simMod = await loadSim(p);
    if (seq !== s.showSeq || s.done) return;
    const intent = matchIntentFromParams({ ...p, scene: 'fxlab', special: id, human: 'none' }, ctx.settings, ctx.save);
    // 개발용 (?…&_flightslow=1): 필살 슛의 느린 비행을 흉내 낸다 (PLAY3 2.7 — 실험실에서만, src/dev/flightslow.js)
    const wantSlow = typeof location !== 'undefined' && new URLSearchParams(location.search).get('_flightslow') === '1';
    const slow = wantSlow ? (await import('../dev/flightslow.js')).createFlightSlow() : null;
    if (seq !== s.showSeq || s.done) return;
    const drv = simDriver(simMod, intent.config, slow);
    if (!drv.scenario({ type: 'special', id })) { await useCarousel(id, 'debugScenario returned false'); return; }
    await switchTo(drv);
    if (seq !== s.showSeq || s.done) return;
    resyncAll();
    s.mode = 'special';
  }

  async function showFx(name, seq) {
    endAll();
    s.driver = null;
    s.run = null;
    s.item = name;
    s.loops = [];
    const pitch = p.pitch && data.listPitches().some((x) => x.id === p.pitch) ? p.pitch : data.listPitches()[0].id;
    await stage.setBackdrop(pitch);
    if (seq !== s.showSeq || s.done) return;
    s.backdrop = true;
    s.fxT = 0;
    s.nextSpawn = 0;
    s.mode = 'fx';
  }

  async function show(id, opts = {}) {
    const seq = ++s.showSeq;
    await settle();
    s.mode = null;
    s.peak = 0;
    if (opts.element) s.element = opts.element;
    if (specialIds.has(id)) await showSpecial(id, seq);
    else if (presets.includes(id)) await showFx(id, seq);
    else { ctx.debug.warn('fx', 'fxlab: unknown item ' + id); return; }
    if (seq !== s.showSeq || s.done) return;
    lab.current = id;
    if (s.panel) s.panel.set('item', id);
    drawOnce();
    updateInfo();
  }

  // ── 검사 ──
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

  async function check() {
    const q = ctx.quality || { name: 'mid', maxParticles: 1500 };
    const items = [];
    await settle();
    if (s.mode === 'special' || (s.item && specialIds.has(s.item))) {
      const before = s.loops.length;
      await runFast(CHECK_TICKS, () => s.loops.length > before);
      const loop = s.loops.length > before ? s.loops[s.loops.length - 1] : null;
      const pending = s.run ? PHASES.filter((ph) => s.run.seen.has(ph)) : [];
      items.push(phaseItem(loop, s.driver ? s.driver.kind : '-', pending));
    } else if (s.mode === 'fx') {
      await runFast(Math.round((FX_EVERY * 2) / TICK), () => false);
      items.push({ name: 'specialPhases', ok: true, value: '-', limit: '-', skipped: true, note: 'fx= item: no special to replay' });
    }
    items.push({
      name: 'particles', ok: s.peak <= q.maxParticles, value: s.peak, limit: q.maxParticles, skipped: false,
      note: 'peak fx.count().particles since show (' + q.name + ')',
    });
    return { ok: items.every((it) => it.skipped || it.ok), items, quality: q.name };
  }

  // ── Lab · 키 · 조작판 ──
  const itemIds = [...specials.map((sp) => sp.id), ...presets];

  function nextItem(dir) {
    const i = itemIds.indexOf(lab.current);
    const id = itemIds[(i + dir + itemIds.length) % itemIds.length];
    show(id).catch((err) => ctx.debug.error('fx', err));
  }

  function pause(on) {
    if (!s.loop) return;
    s.loop.setPaused(!!on);
    if (s.panel) s.panel.set('pause', !!on);
  }

  async function seek(seconds) {
    const n = Math.max(0, Math.round((Number(seconds) || 0) / TICK));
    await settle();
    if (s.mode === 'fx') {
      s.fxT = Math.max(0, Number(seconds) || 0);
      s.nextSpawn = Math.ceil(s.fxT / FX_EVERY) * FX_EVERY;
      drawOnce();
      return;
    }
    if (s.mode !== 'special') return;
    replay();
    const was = s.loop.paused;
    s.loop.setPaused(true);
    s.skipRender = true;
    try { for (let i = 0; i < n && !s.done; i++) { s.loop.stepOnce(1); if (s.reloading) await settle(); } } finally { s.skipRender = false; }
    if (!s.done) s.loop.renderOnce();
    if (!was) s.loop.setPaused(false);
  }

  const lab = {
    id: 'fxlab',
    items() {
      return [
        ...specials.map((sp) => ({ id: sp.id, label: sp.name + ' (' + sp.kind + ')' })),
        ...presets.map((name) => ({ id: name, label: 'fx: ' + name })),
      ];
    },
    current: null,
    show,
    pause,
    seek,
    check,
    get mode() { return s.mode; },
    get driver() { return s.driver ? s.driver.kind : null; },
    get loops() { return s.loops.map((l) => ({ phases: l.phases.slice(), kind: l.kind })); },
    replay() { if (s.mode === 'special') replay(); },
  };

  function onKey(e) {
    if (e.repeat && e.key !== ',' && e.key !== '.') return;
    switch (e.key) {
      case '[': nextItem(-1); break;
      case ']': nextItem(1); break;
      case ' ': pause(!s.loop.paused); e.preventDefault(); break;
      case '.': if (s.loop.paused) s.loop.stepOnce(1); break;
      case ',': if (s.loop.paused) s.loop.renderOnce(); break;   // 경기는 되감을 수 없어 지금 프레임을 다시 그린다
      case 'r': case 'R': lab.replay(); break;
      case 'Escape': ctx.scenes.go('menu').catch((err) => ctx.debug.error('core', err)); break;
      default: break;
    }
  }

  function makePanel() {
    if (!ctx.debug || typeof ctx.debug.panel !== 'function') return null;
    return ctx.debug.panel('fxlab', {
      title: '이펙트 실험실',
      rows: [
        { id: 'item', label: '항목', kind: 'select', value: lab.current, options: itemIds.slice(), onChange: (v) => show(v).catch((err) => ctx.debug.error('fx', err)) },
        { id: 'pause', label: '멈춤', kind: 'toggle', value: false, onChange: (v) => pause(!!v) },
        { id: 'replay', label: '처음부터', kind: 'button', onChange: () => lab.replay() },
        { id: 'check', label: '검사', kind: 'button', onChange: () => check().then((r) => s.panel && s.panel.set('info', '검사 ' + (r.ok ? '통과' : '실패') + ' · ' + r.items.map((it) => it.name + '=' + it.value).join(' · '))) },
        { id: 'info', label: '정보', kind: 'text', value: '' },
      ],
    });
  }

  // ── __hk 의 경기 API (16.3절과 같은 이름: shot.mjs 의 --until 이 쓴다) ──
  function registerApi() {
    const api = {
      async step(n = 1) {
        s.loop.setPaused(true);
        s.loop.stepOnce(n);
        await settle();
        const m = s.driver ? s.driver.match : null;
        return m ? { tick: m.tick, simTick: m.simTick, phase: m.phase } : { tick: 0, simTick: 0, phase: null };
      },
      async stepUntil(pred, maxTicks = 1800) {
        s.loop.setPaused(true);
        let used = -1;
        for (let i = 1; i <= maxTicks; i++) {
          if (s.mode === 'fx') { s.loop.stepOnce(1); continue; }
          tick();
          if (s.reloading) await settle();
          if (s.done) break;
          quietFrame();
          const m = s.driver ? s.driver.match : null;
          if (m && pred(m, m.events)) { used = i; break; }
        }
        if (!s.done) s.loop.stepOnce(0);
        return used;
      },
      resume() { s.loop.setPaused(false); },
    };
    for (const [name, fn] of Object.entries(api)) ctx.debug.register(name, () => fn);
    ctx.debug.register('events', ring);
  }

  function firstItem() {
    if (p.fx && presets.includes(p.fx)) return p.fx;
    if (p.fx) ctx.debug.warn('fx', 'fxlab: unknown fx preset ' + p.fx);
    if (p.special && specialIds.has(p.special)) return p.special;
    if (p.special) ctx.debug.warn('fx', 'fxlab: unknown special ' + p.special);
    const byHero = p.hero ? heroFirstSpecial(data, p.hero) : null;
    if (byHero) return byHero;
    return specials.length ? specials[0].id : presets[0];
  }

  async function run() {
    s.loop = createLoop({ tick, frame, onError(err) { if (ctx.debug.fatal) ctx.debug.fatal('fx', err); else ctx.debug.error('fx', err); } });
    ctx.loop = s.loop;
    await show(firstItem());
    if (s.done) return promise;
    ctx.debug.register('lab', lab);
    ctx.debug.register('fxlab', lab);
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
    if (s.backdrop) { stage.setBackdrop(null); s.backdrop = false; }
    s.resolve(null);
  }

  return { run, close };
}

export default {
  id: 'fxlab',
  async enter(ctx) {
    if (!ctx.stage || !ctx.stage.renderer) throw new Error('fxlab: needs the real Stage (gfx/stage.js)');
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
