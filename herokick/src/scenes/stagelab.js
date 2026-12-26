// src/scenes/stagelab.js — 경기장 실험실 (ARCHITECTURE 16.2절). 담당 gfx-stage.
//# allFunctionsCalledOnLoad
// 경기 없이 stage.setBackdrop(pitch) 로 경기장 하나를 세우고 카메라를 천천히 돌린다. 해저드의 붙박이 모습과 예고를 차례로 켠다.
// check() 는 경기장 8곳을 지금 품질 단계로 하나씩 세워 stage.info() 를 17.2절의 예산과 견준다.
// 조작판 글자는 만드는 사람용이라 한국어로 직접 쓴다 (16.2절의 예외).

import { createLoop } from '../core/loop.js';
import { PITCHES, PITCH_DEFAULT, BALANCE } from '../data/index.js';
import { BUDGET, STAGE_SHARE_HIGH } from '../gfx/quality.js';
import { debugPose } from '../gfx/camera/shots.js';
import { Vector3 } from '../gfx/three.js';

const TICK = 1 / 60;
const ORBIT_SEC = 72;                 // 한 바퀴
const ORBIT_RADIUS = 40;
const ORBIT_HEIGHT = 23;
const ORBIT_FOV = 45;
const LOOK = Object.freeze({ x: 0, y: 0, z: -2 });

/** check() 가 재는 시점들 — 가장 많이 보이는 쪽을 고른다 (중계 가운데 · 중계 끝 · 넓게) */
const CHECK_POSES = Object.freeze([
  { name: 'broadcast', pos: [0, 20.5, 16], look: [0, 0, 0], fov: BALANCE.camera.fovDeg },
  { name: 'broadcastEnd', pos: [15, 20.5, 16], look: [15, 0, 0], fov: BALANCE.camera.fovDeg },
  { name: 'wide', pos: [0, 34, 29], look: [0, 0, -2], fov: 46 },
]);

// ── 순수 함수 ───────────────────────────────────────────────────────────────

/** 실험실 시간 t(초)의 천천히 도는 카메라 → { pos:[x,y,z], look:[x,y,z], fov }. 0 초는 +Z 쪽(중계 쪽) */
export function orbitPose(t) {
  const a = (t / ORBIT_SEC) * Math.PI * 2;
  return {
    pos: [Math.sin(a) * ORBIT_RADIUS, ORBIT_HEIGHT, LOOK.z + Math.cos(a) * ORBIT_RADIUS],
    look: [LOOK.x, LOOK.y, LOOK.z],
    fov: ORBIT_FOV,
  };
}

function cycleAt(ticks, parts) {
  const total = parts.reduce((s, p) => s + p[1], 0);
  let k = ((ticks % total) + total) % total;
  const lap = Math.floor(ticks / total);
  for (const [stage, len] of parts) {
    if (k < len) return { stage, t: k, next: len - k, lap };
    k -= len;
  }
  return { stage: parts[0][0], t: 0, next: parts[0][1], lap };
}

/**
 * 실험실 시간 t(초)에 해저드 hz(pitches.js 의 한 칸)가 보일 붙박이 모양 → Hazard (4.6절의 모양).
 * 밀물 · 분출구 · 모래바람은 예고 → 벌어짐 → 끝을 차례로 되풀이한다. 늘 켜져 있는 것은 'active'.
 */
export function hazardLook(hz, idx, t) {
  const ticks = Math.max(0, Math.floor(t / TICK));
  const base = { type: hz.type, idx, stage: 'active', t: ticks, next: 0, x: 0, z: 0, r: 0, dx: 0, dz: 0, n: -1 };
  switch (hz.type) {
    case 'tide': {
      const c = cycleAt(ticks, [['idle', 60], ['warn', hz.warnTicks], ['active', hz.washTicks], ['after', hz.wetTicks]]);
      return { ...base, stage: c.stage, t: c.t, next: c.next, dx: hz.ballPush ? hz.ballPush.x : 0, dz: hz.ballPush ? hz.ballPush.z : 1 };
    }
    case 'vent': {
      const c = cycleAt(ticks, [['warn', hz.warnTicks], ['active', hz.eruptTicks], ['idle', 45]]);
      const n = c.lap % hz.vents.length;
      const v = hz.vents[n];
      return { ...base, stage: c.stage, t: c.t, next: c.next, n, x: v.x, z: v.z, r: hz.radius };
    }
    case 'gust': {
      const c = cycleAt(ticks, [['idle', 90], ['warn', hz.warnTicks], ['active', hz.blowTicks]]);
      const d = hz.directions[c.lap % hz.directions.length];
      return { ...base, stage: c.stage, t: c.t, next: c.next, dx: d[0], dz: d[1] };
    }
    case 'meteor': {
      // 운석 예고 원은 gfx-fx 의 몫 — 경기장에는 모습이 없다
      const c = cycleAt(ticks, [['idle', 120], ['warn', hz.warnTicks], ['active', 1]]);
      return { ...base, stage: c.stage, t: c.t, next: c.next, r: hz.radius };
    }
    default:
      return base;
  }
}

/** 석등이 맞는 번쩍임: 2 초마다 다음 석등. 이번 프레임(t0 → t1)에 맞을 차례면 { x, z } 아니면 null */
export function bumperHit(hz, t0, t1) {
  const every = 2;
  const a = Math.floor(t0 / every), b = Math.floor(t1 / every);
  if (b <= a || !hz.items || !hz.items.length) return null;
  return hz.items[b % hz.items.length];
}

/** stage.info() 와 예산 → LabCheck 항목들 */
export function budgetItems(pitchId, worst, budget) {
  const keys = [['drawCalls', 'drawCalls'], ['triangles', 'triangles'], ['textureMB', 'textureMB']];
  return keys.map(([k, b]) => ({
    name: pitchId + ':' + k,
    ok: worst[k] <= budget[b],
    value: worst[k],
    limit: budget[b],
    skipped: false,
    note: 'view ' + worst.view[k],
  }));
}

// ── 장면 ──────────────────────────────────────────────────────────────────

let session = null;

function createSession(ctx) {
  const stage = ctx.stage;
  const p = ctx.params || {};
  const pitches = PITCHES.map((x) => x.id);
  const s = {
    labT: 0, paused: false, night: p.item === 'night', current: null, pin: null,
    loop: null, offs: [], panel: null, done: false, resolve: null, checking: false, marks: null,
    lastT: 0,
  };
  const promise = new Promise((res) => { s.resolve = res; });

  function arena() { return stage.active; }

  function setCamera(pose) {
    const cam = stage.camera;
    cam.position.set(pose.pos[0], pose.pos[1], pose.pos[2]);
    cam.up.set(0, 1, 0);
    cam.lookAt(pose.look[0], pose.look[1], pose.look[2]);
    if (Math.abs(cam.fov - pose.fov) > 1e-4) {
      cam.fov = pose.fov;
      cam.updateProjectionMatrix();
      if (arena()) arena().setViewport(stage.size.h * stage.size.pr, cam.fov);
    }
    cam.updateMatrixWorld();
    const dir = ctx.camera && ctx.camera.target && ctx.camera.target.isVector3 ? ctx.camera.target : null;
    if (dir) dir.set(pose.look[0], 0, pose.look[2]);
  }

  /** ?cam= 이 있으면 그 디버그 시점, 아니면 천천히 도는 시점 (lab.pose 로 고정한 시점이 먼저) */
  function poseAt(t) {
    if (s.pin) return s.pin;
    const mode = p.cam;
    if (mode && mode !== 'broadcast') {
      const pos = new Vector3(), look = new Vector3();
      const fov = debugPose(mode, { x: 0, y: 0, z: 0 }, p.camArg || null, pos, look, t);
      if (fov) return { pos: [pos.x, pos.y, pos.z], look: [look.x, look.y, look.z], fov };
    }
    if (mode === 'broadcast') return CHECK_POSES[0];
    return orbitPose(t);
  }

  function applyHazards(t0, t1) {
    const a = arena();
    if (!a) return;
    a.pitch.hazards.forEach((hz, i) => {
      a.hazards.setFixed(i, hazardLook(hz, i, t1));
      if (hz.type === 'bumper') {
        const hit = bumperHit(hz, t0, t1);
        if (hit) a.onEvent({ type: 'hazard', kind: 'bumper', idx: i, stage: 'hit', x: hit.x, z: hit.z });
      }
    });
  }

  function clearHazards(a) {
    if (!a) return;
    a.pitch.hazards.forEach((_, i) => a.hazards.setFixed(i, null));
  }

  function drawNow(dt, frame) {
    const f = frame || { now: 0, rawDt: dt, dt, worldDt: dt, alpha: 1, steps: 0, paused: false };
    stage.sync(null, 1, f);
    stage.update(dt, f);
    if (s.marks) s.marks.update(f.worldDt, null);
    stage.render(f);
  }

  function frame(f) {
    if (s.done || s.checking) return;
    const t0 = s.labT;
    if (!s.paused) s.labT += f.dt;
    applyHazards(t0, s.labT);
    setCamera(poseAt(s.labT));
    drawNow(s.paused ? 0 : f.dt, f);
    if (f.rawDt > 0 && !f.paused && typeof ctx.debug.sampleFrame === 'function') ctx.debug.sampleFrame(f.rawDt * 1000);
    if (s.panel && Math.floor(s.labT * 2) !== Math.floor(s.lastT * 2)) updateInfo();
    s.lastT = s.labT;
  }

  function updateInfo() {
    if (!s.panel) return;
    const i = stage.info();
    const a = arena();
    const st = a ? a.stats : null;
    s.panel.set('info', `드로 ${i.drawCalls}, 삼각형 ${i.triangles}, 질감 ${i.textureMB}MB` + (st ? `, 대신한 소품 ${st.fallback}` : ''));
  }

  async function show(id, opts = {}) {
    const pitchId = pitches.includes(id) ? id : PITCH_DEFAULT;
    if (opts.night !== undefined) s.night = !!opts.night;
    clearHazards(arena());
    stage.setNight(s.night);
    const a = await stage.setBackdrop(pitchId);
    if (s.done) return;
    s.current = pitchId;
    lab.current = pitchId;
    if (a) {
      a.setViewport(stage.size.h * stage.size.pr, stage.camera.fov);
      if (a.stats.fallback > 0) ctx.debug.warn('stage', 'stagelab ' + pitchId + ': ' + a.stats.fallback + ' props drawn as fallback shapes', a.stats.fallbackIds);
    }
    applyHazards(s.labT, s.labT);
    setCamera(poseAt(s.labT));
    drawNow(0);
    if (s.panel) { s.panel.set('pitch', pitchId); s.panel.set('night', s.night); updateInfo(); }
  }

  /** 경기장 하나를 시점마다 그려 가장 큰 값을 모은다 */
  function measure() {
    const worst = { drawCalls: 0, triangles: 0, textureMB: 0, programs: 0, view: {} };
    for (const pose of CHECK_POSES) {
      setCamera(pose);
      drawNow(0);
      const i = stage.info();
      for (const k of ['drawCalls', 'triangles', 'textureMB', 'programs']) {
        if (i[k] >= worst[k]) { worst[k] = i[k]; worst.view[k] = pose.name; }
      }
    }
    return worst;
  }

  async function check() {
    const q = ctx.quality || { name: 'mid' };
    const budget = BUDGET[q.name] || BUDGET.mid;
    const back = { id: s.current, night: s.night };
    const items = [];
    s.checking = true;
    try {
      for (const id of pitches) {
        await show(id, { night: back.night });
        if (s.done) break;
        const a = arena();
        const worst = measure();
        items.push(...budgetItems(id, worst, budget));
        items.push({
          name: id + ':programs', ok: worst.programs <= budget.programs, value: worst.programs, limit: budget.programs,
          skipped: true, note: 'info only (16.2 checks draw calls, triangles, texture memory)',
        });
        if (q.name === 'high') {
          items.push({
            name: id + ':stageShare', ok: worst.drawCalls <= STAGE_SHARE_HIGH.drawCalls + 12 && worst.triangles <= STAGE_SHARE_HIGH.triangles,
            value: worst.drawCalls + ' dc / ' + worst.triangles + ' tris', limit: (STAGE_SHARE_HIGH.drawCalls + 12) + ' dc / ' + STAGE_SHARE_HIGH.triangles + ' tris',
            skipped: true, note: 'warning only: gfx-stage share of the 17.2 high budget (incl. post 12)',
          });
        }
        const st = a ? a.stats : { fallback: 0, fallbackIds: [] };
        items.push({
          name: id + ':fallbackProps', ok: st.fallback === 0, value: st.fallback, limit: 0,
          skipped: true, note: st.fallback ? 'warning only: ' + st.fallbackIds.join(' ') : 'warning only',
        });
      }
    } finally {
      s.checking = false;
    }
    if (!s.done && back.id) await show(back.id, { night: back.night });
    return { ok: items.every((it) => it.skipped || it.ok), items, quality: q.name };
  }

  function step(dir) {
    if (!s.paused) return;
    const t0 = s.labT;
    s.labT = Math.max(0, s.labT + dir * TICK);
    applyHazards(t0, s.labT);
    setCamera(poseAt(s.labT));
    drawNow(0);
  }

  function nextItem(dir) {
    const i = pitches.indexOf(s.current);
    const id = pitches[(i + dir + pitches.length) % pitches.length];
    show(id).catch((err) => ctx.debug.error('stage', err));
  }

  const lab = {
    id: 'stagelab',
    items() { return PITCHES.map((x) => ({ id: x.id, label: x.name })); },
    current: null,
    show,
    pause(on) { s.paused = !!on; if (s.panel) s.panel.set('pause', s.paused); },
    seek(seconds) {
      const t0 = s.labT;
      s.labT = Math.max(0, Number(seconds) || 0);
      applyHazards(t0, s.labT);
    },
    check,
    /** 관중 · 경기장 반응 실험: 가짜 사건을 경기장에 보낸다 (경기 없이). name: goal kickoff intro save clash ultimate gasp golden fulltime wave */
    cue(name, a = 0) {
      const ar = arena();
      if (!ar) return false;
      const L = BALANCE.field.halfLength, tick = Math.floor(s.labT * 60);
      const ev = (type, o) => ar.onEvent({ type, tick, simTick: tick, ...o }, null);
      switch (name) {
        case 'goal': ev('goal', { team: a | 0, scorer: -1, x: (a ? -1 : 1) * L, y: 1, z: 0, golden: false }); break;
        case 'kickoff': ev('whistle', { kind: 'kickoff' }); ev('kickoff', { team: 0, period: 1 }); break;
        case 'intro': ev('phase', { phase: 'intro', prev: 'intro', period: 1 }); break;
        case 'save': ev('shot', { team: 1 - (a | 0), onTarget: true }); break;
        case 'clash': ev('clash', { stage: 'start', x: 0, y: 1, z: 0 }); break;
        case 'ultimate': ev('special', { phase: 'cutin', team: a | 0, ultimate: true }); ev('special', { phase: 'release', team: a | 0, ultimate: true, x: 0, y: 1, z: 0 }); break;
        case 'gasp': ev('special', { phase: 'impact', x: a || 0, y: 0, z: 0 }); break;
        case 'golden': ev('golden', { stage: a | 0 }); break;
        case 'fulltime': ev('matchEnd', { winner: a | 0, score: [1, 0] }); break;
        case 'wave': if (ar.crowdMood) ar.crowdMood.startWave(); break;
        // stadium show (lights · sky · theme life): a = element id for cutin/impact
        case 'cutin': ev('special', { phase: 'cutin', team: 0, ultimate: false, element: a || 'fire', x: 0, y: 1, z: 0 }); break;
        case 'impact': ev('special', { phase: 'impact', team: 0, ultimate: true, element: a || 'fire', powerLeft: 1, x: 0, y: 0, z: 0 }); break;
        case 'end': ev('special', { phase: 'end', team: 0 }); break;
        case 'clashEnd': ev('clash', { stage: 'result', x: 0, y: 1, z: 0 }); break;
        case 'half': ev('whistle', { kind: 'half' }); break;
        case 'gust': ev('hazard', { kind: 'gust', stage: 'start', dx: 1, dz: 0.2 }); break;
        // pitch marks (fx/marks.js, normally owned by fx): fill every ring to its tier cap — Promise (stadium_check awaits it)
        case 'marks': return import('../gfx/fx/marks.js').then((M) => {
          if (!s.marks) { s.marks = M.createMarks(); stage.groups.fx.add(s.marks.mesh); stage._labMarks = s.marks; }
          s.marks.setCap(((ctx.quality && ctx.quality.maxDecals) || 32) * 2);
          s.marks.setPitch(PITCHES.find((x) => x.id === s.current) || null);
          s.marks.fill();
          s.marks.update(0, null);
          drawNow(0);
          return s.marks.alive;
        });
        default: return false;
      }
      return true;
    },
    /** 카메라를 한 자리에 고정한다 (pos [x,y,z], look [x,y,z], fov). null 이면 풀기 — stadium_check · 스크린샷용 */
    pose(pos, look, fov = 50) { s.pin = pos ? { pos: pos.slice(0, 3), look: (look || [0, 0, 0]).slice(0, 3), fov } : null; setCamera(poseAt(s.labT)); return !!s.pin; },
    /** 멈춘 채로 sec 초를 fps 로 흘려 그린다 (스크린샷용, 결정적) */
    advance(sec, fps = 30) {
      const dt = 1 / fps;
      for (let i = 0, n = Math.round(sec * fps); i < n; i++) {
        const t0 = s.labT;
        s.labT += dt;
        applyHazards(t0, s.labT);
        setCamera(poseAt(s.labT));
        drawNow(dt, { now: 0, rawDt: dt, dt, worldDt: dt, alpha: 1, steps: 1, paused: false });
      }
      return s.labT;
    },
    get night() { return s.night; },
    get time() { return s.labT; },
  };

  function onKey(e) {
    if (e.repeat && e.key !== ',' && e.key !== '.') return;
    switch (e.key) {
      case '[': nextItem(-1); break;
      case ']': nextItem(1); break;
      case ' ': lab.pause(!s.paused); e.preventDefault(); break;
      case ',': step(-1); break;
      case '.': step(1); break;
      case 'n': case 'N': show(s.current, { night: !s.night }).catch((err) => ctx.debug.error('stage', err)); break;
      case 'Escape': ctx.scenes.go('menu').catch((err) => ctx.debug.error('core', err)); break;
      default: break;
    }
  }

  function makePanel() {
    if (!ctx.debug || typeof ctx.debug.panel !== 'function') return null;
    return ctx.debug.panel('stagelab', {
      title: '경기장 실험실',
      rows: [
        { id: 'pitch', label: '경기장', kind: 'select', value: s.current, options: pitches.slice(), onChange: (v) => show(v) },
        { id: 'night', label: '밤 조명', kind: 'toggle', value: s.night, onChange: (v) => show(s.current, { night: !!v }) },
        { id: 'pause', label: '멈춤', kind: 'toggle', value: s.paused, onChange: (v) => lab.pause(!!v) },
        { id: 'check', label: '예산 검사', kind: 'button', onChange: () => check().then((r) => s.panel && s.panel.set('info', '검사 ' + (r.ok ? '통과' : '실패') + ' (' + r.quality + ')')) },
        { id: 'info', label: '정보', kind: 'text', value: '' },
      ],
    });
  }

  async function run() {
    const first = p.pitch && pitches.includes(p.pitch) ? p.pitch : PITCH_DEFAULT;
    await show(first, { night: s.night });
    if (s.done) return promise;
    ctx.debug.register('lab', lab);
    ctx.debug.register('stagelab', lab);
    s.panel = makePanel();
    window.addEventListener('keydown', onKey);
    s.offs.push(() => window.removeEventListener('keydown', onKey));
    s.loop = createLoop({ tick() {}, frame, onError(err) { ctx.debug.fatal ? ctx.debug.fatal('stage', err) : ctx.debug.error('stage', err); } });
    ctx.loop = s.loop;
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
    clearHazards(arena());
    if (s.marks) { stage.groups.fx.remove(s.marks.mesh); s.marks.dispose(); s.marks = null; stage._labMarks = null; }
    stage.setNight(false);
    stage.setBackdrop(null);
    s.resolve(null);
  }

  return { run, close };
}

export default {
  id: 'stagelab',
  async enter(ctx) {
    if (!ctx.stage || !ctx.stage.renderer) throw new Error('stagelab: needs the real Stage (gfx/stage.js)');
    const mine = createSession(ctx);
    session = mine;
    return mine.run();
  },
  async exit() {
    if (session) session.close();
    session = null;
  },
};
