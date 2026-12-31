// src/gfx/chars/animator.js — 배우 하나의 애니메이터 (ARCHITECTURE 14.1–14.2 · 14.6절). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// 자세는 시뮬레이션 상태만으로 정한다: 프레임마다 resolveAnim → pick → 클립 시각 τ (일곱 방법) → action.time = τ, mixer.update(0).
// 바탕 층은 지금 · 직전 클립 둘의 가중치를 실제 시간으로 섞고, 덧입힘은 믹서 뒤에 절차 동작을 곱한다.

import * as THREE from '../three.js';
import { resolveAnim, createSpec, liftOf, copySpec } from './animmap.js';
import { procOf } from './procanim.js';
import { airInit } from './airmap.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** 14.6절 CLIP_FALLBACK — 새 묶음의 이름이 없을 때 대신 틀 옛 클립 */
export const CLIP_FALLBACK = Object.freeze({
  shot: 'atk3', pass: 'shot', chip: 'pass', volley: 'shot', overhead_kick: 'sp_overhead', dribble: 'run',
  backpedal: 'guard_walk', strafe_l: 'guard_walk', slide_tackle: 'roll', tackle_stand: 'pass', spin_move: 'atk3', header: 'jump',
  ready: 'idle_combat', gk_ready: 'idle_combat', punch1: 'atk1', punch2: 'atk2', punch3: 'launcher', kick_high: 'atk3', shoulder: 'thrust',
  gk_dive_r: 'roll', gk_catch_high: 'jump', gk_punch: 'cast_channel', gk_scoop: 'pickup', gk_throw: 'cast_quick', power_up: 'cast_big',
  roar: 'scream', charge_run: 'sprint', dash_strike: 'thrust', ride: 'idle_combat', whirl: 'atk3', sp_spin: 'atk3', sp_twister: 'atk3',
  sp_overhead: 'shot', sp_charge: 'shot', sp_heel: 'shot', sp_volley: 'volley', sp_flying: 'volley', sp_scissor: 'sp_volley', sp_header: 'roll',
  sp_skyfall: 'plunge', sp_stomp: 'ground_slam', sp_axe: 'heavy', sp_rapid: 'kick_high', celebrate_backflip: 'cheer', flex: 'cheer', victory: 'cheer',
  celebrate_slide: 'kneel_down', defeat_tantrum: 'kneel_down', taunt: 'roar', blown_away: 'launched', shocked: 'stun', stumble: 'stagger', burn_hop: 'backhop',
  knee: 'tackle_stand', elbow: 'thrust', hammer: 'heavy', kip_up: 'roll',
  // 축구의 차기 (묶음 kick2)
  k_pass: 'pass', k_pass_b: 'pass', k_in45: 'pass', k_in90: 'pass', k_out60: 'pass', k_heel: 'pass', k_place: 'pass', k_long: 'shot', k_cross: 'shot', k_clear: 'shot', k_drive: 'shot', k_drive_b: 'shot',
  k_power: 'shot', k_hook: 'shot', k_curl_in: 'shot', k_curl_out: 'shot', k_knuckle: 'shot', k_punt: 'shot', k_chip: 'chip',
  tired: 'idle', call_ball: 'wave',
  joy_run_wide: 'run', joy_run_up: 'run', joy_run_fist: 'run', joy_run_point: 'run', joy_stroll: 'walk',      // 'joy2' 묶음도 늦게 온다. 나머지는 절차 자세로 (procanim.js 의 PROC_OF_LIST)
  back: 'backpedal', cut: 'run_stop', hurdle: 'jump', trip: 'stumble', gk_parry: 'block_hit', gk_tip: 'gk_catch_high', gk_smother: 'gk_scoop', gk_scoop_run: 'gk_scoop', gk_long: 'gk_throw',
});
/** 대신 트는 줄보다 절차 자세가 나은 것 */
export const PROC_PREFER = Object.freeze({ punch1: 'jab', punch2: 'hook' });

const IDLE_CLIPS = new Set(['idle', 'ready', 'gk_ready', 'gk_set', 'idle_combat']);
const NOT_STANDING = new Set(['power_up', 'defeat_tantrum', 'blown_away', 'dash_strike', 'slide_tackle', 'slide_tackle_l']);
const UPPER_KEYS = new Set(['spine', 'spine1', 'spine2', 'neck', 'head', 'shoulderL', 'armL', 'forearmL', 'handL', 'shoulderR', 'armR', 'forearmR', 'handR']);
const DEFAULT_SPEC = createSpec(), SPEC_KEYS = Object.keys(DEFAULT_SPEC).filter((k) => k !== 'marks' && k !== 'seg');
const OVERLAY_NAMES = ['look_ball', 'header_nod', 'reach_ball', 'charge_lean', 'charge_ki', 'pant', 'head_down', 'strain'];

/**
 * 클립 이름 풀기 + 메타 · 시각 도우미. 배우 여럿이 나눠 쓴다 (lib · proc 은 Chars 가 하나씩 갖는다).
 * lib 이 null 이면 "클립 없음" 모드 (절차 자세만).
 */
export function createClipSource(lib, proc) {
  const picks = new Map(), yes = new Set();
  const avail = (n) => { try { return !!lib && lib.has(n) && lib.loaded(n); } catch { return false; } };
  function pick(name) {
    if (picks.has(name)) return picks.get(name);
    let out;
    if (name.startsWith('proc:')) out = name;
    else if (!lib) out = 'proc:' + procOf(name);
    else {
      let n = name, hops = 0;
      while (!avail(n)) {
        const m = /^(.*)_(l|r)$/.exec(n);
        if (m && avail(m[1])) { n = m[1]; break; }
        const fb0 = CLIP_FALLBACK[n] || (m && CLIP_FALLBACK[m[1]]);
        const fb = m && !CLIP_FALLBACK[n] && fb0 && avail(fb0 + '_' + m[2]) ? fb0 + '_' + m[2] : fb0;   // 거울 쪽(_l · _r)을 잃지 않게
        if (!fb || hops++ >= 3) { n = null; break; }
        n = fb;
      }
      if (!n) out = 'proc:' + procOf(name);
      else {
        const meta = lib.meta(n);
        out = meta && meta.fallback && meta.bad && PROC_PREFER[name] ? 'proc:' + PROC_PREFER[name] : n;
      }
    }
    if (!lib || !name || out === name || name.startsWith('proc:') || !lib.has(name) || lib.loaded(name)) picks.set(name, out);   // 아직 오는 중인 클립의 대신은 외우지 않는다 (늦게 받는 'party' 묶음)
    return out;
  }
  function meta(actual) { return actual.startsWith('proc:') ? proc.meta(actual.slice(5)) : lib.meta(actual); }
  function evTime(actual, ev) {
    const m = meta(actual);
    if (!m) return null;
    if (!actual.startsWith('proc:')) { const pt = lib.point(actual, ev); if (pt && pt.ev === ev) return pt.t; }
    const e = (m.ev || []).find((x) => x[1] === ev);
    return e ? e[0] : null;
  }
  /** 이벤트의 클립 시각. hit 은 hit → contact → release 순 (14.4절). 없으면 0.4 × D */
  function tOfActual(actual, ev) {
    const order = ev === 'hit' ? ['hit', 'contact', 'release'] : ev === 'contact' ? ['contact', 'hit'] : [ev];
    for (const e of order) { const t = evTime(actual, e); if (t != null) return t; }
    const m = meta(actual);
    return 0.4 * ((m && m.dur) || 1);
  }
  const src = {
    lib, proc, pick, meta, avail,
    has: (name) => yes.has(name) || (avail(name) && (yes.add(name), true)),      // 온 클립은 다시 없어지지 않는다 (그림마다 묻는 곳이 많다)
    dur: (name) => { const m = meta(pick(name)); return (m && m.dur) || 1; },
    speed: (name) => { const m = meta(pick(name)); return (m && m.speed) || 1; },
    tOf: (name, ev) => tOfActual(pick(name), ev),
    tOfActual,
  };
  return src;
}

/** 한 상태 동안의 적바림 (animmap.js 가 읽고 쓴다). 칸을 처음부터 다 두고 비울 때도 지우지 않는다: 칸을 붙였다 지우면 엔진이 이 물체를 느린 사전으로 바꾸고 만들어 둔 빠른 코드를 버린다 */
class Memo {
  constructor() { this.wipe(); }
  wipe() {
    this.air = undefined;      // airmap.js: 이 상태의 공중 동작을 골랐는가
    this.prevState = this.prevSub = this.cut = this.cutTo = this.cutAt = this.rdy = this.cutClip = this.cutOut = this.hop = this.stride = this.kickFoot = this.fall = this.bargeLeft = this.slideLeft = this.long = this.trip = undefined;
    this.hold0 = this.t0 = this.t1 = this.n = this.wind = this.w0 = this.gkClip = this.party = this.sLast = this.cLast = this.base = this.stage = this.stageAt = this.relAt = this.kick = this.turn = this.go = this.prime = this.primeFoot = this.fly = this.b0 = this.up0 = this.fell = undefined;
  }
}

/** 새 동작이 쓰는 우리 칸 둘 (motion.js · posemix.js) */
const UPPERS = new WeakMap();      // 클립 → 윗몸만 든 클립 (같은 뼈대의 배우들이 나눠 쓴다)
const born = (a) => { a._moF = -1; a.hkPlan = null; return a; };

/** 14.1절의 섞는 시간 규칙 */
function fadeFor(spec, prevSpec, prevName) {
  if (spec.fade >= 0) return spec.fade;
  if (spec.cat === 'hit') return 0.03;
  if (spec.cat === 'strike' || spec.cat === 'kick') return 0.04;
  if (prevName && NOT_STANDING.has(prevName)) return 0.2;
  if (IDLE_CLIPS.has(spec.clip)) return 0.2;
  if (spec.cat === 'loco' && prevSpec && prevSpec.cat === 'loco') return 0.15;
  return 0.12;
}

/**
 * 배우 하나의 애니메이터. actor = { model, rig, id }, src = createClipSource(...)
 */
export class Animator {
  constructor(actor, src, opts = {}) {
    this.actor = actor;
    this.src = src;
    this.warn = opts.warn || (() => {});
    this.mixer = new THREE.AnimationMixer(actor.model);
    this.actions = new Map();       // 실제 이름#칸 → AnimationAction
    this.cur = this._layer();
    this.prev = this._layer();
    this.fadeT = 0;
    this.fadeLen = 0;
    this.spec = createSpec();
    this.lastSpec = createSpec();
    this.view = {
      hero: actor.model, who: actor.heroId, lib: src.lib, ball: new THREE.Vector3(), prev: null, out: createSpec(), s: 0, memo: new Memo(), landTicks: -1,
      has: src.has, dur: src.dur, speed: src.speed, tOf: src.tOf, picked: src.pick, special: opts.special || (() => null), st: null, yaw0: NaN, pf: 0, pfAt: -9, windClip: null, gkClip: '', tripped: false, fly: '', flyYaw: 0, flyB: false, upT: 0, cr: 0, fT: 0, cele: undefined, brk: -1, brkClip: '',
    };
    this.stride = { a: 0, b: 0, tick: -1 };
    this.entry = { state: null, sub: null, tick: -1, lastStateTick: 0, stage: null };
    this.land = { grounded: true, ticks: -1, tick: -1 };
    this.ov = Object.fromEntries(OVERLAY_NAMES.map((n) => [n, 0]));
    this.upper = null;              // 가슴 받기의 윗몸 층 { action, t, len }
    this.cine = null;               // 연출 정지 중의 연기 { name, loop, speed, t, hold, at1 }
    this.clock = 0;
    this.tau = 0;
    this.hidden = false;
    this.locoDomW = null; this.layerW = 1;   // motion.js 가 적는다
    this.lift = 0;
    this.yawOffset = 0;
    this.phaseV = 0;
    this.align = { x: 0, y: 0, z: 0, yaw: 0, tilt: 0, ax: 0, az: 0, release: null, warned: false };   // chars.js 의 공에 발 맞추기 (평행 이동 · 뿌리 돌림 · 기울임)
    this._v = new THREE.Vector3();
    airInit(this.view);
    this.mo = null;                 // motion.js 의 동작 층 (경기 그림이 늦게 붙인다 — 붙으면 sync · tick 을 맡는다, 14.8절)
  }

  _layer() { return { name: null, action: null, tau: 0, mode: 'loop', spec: createSpec(), slot: 0, entryKey: '' }; }

  /** 실제 이름 → AnimationAction (칸 0 · 1: 같은 클립을 처음부터 다시 틀 때 섞을 수 있게) */
  _action(actual, slot = 0, spare = false) {
    const mix = this.mo && this.mo.mix, key = actual + '#' + (mix ? 0 : slot);      // 동작 층은 둘을 겹치지 않는다(관성 섞기): 다시 틀 때도 같은 것을 쓴다
    let a = this.actions.get(key);
    if (a) { if (a._cacheIndex < 0 && !spare) mix.rank(a, key); return a; }
    let clip = null;
    try {
      clip = actual.startsWith('proc:') ? this.src.proc.clip(actual.slice(5), this.actor.rig) : this.src.lib.clip(actual, this.actor.model);
    } catch (e) {
      this.warn('clip ' + actual + ' failed: ' + (e && e.message ? e.message : e));
      clip = this.src.proc.clip(procOf(actual), this.actor.rig);
    }
    if (!clip) return null;
    if (mix) { this.actions.set(key, a = mix.action(clip)); if (!spare) mix.rank(a, key); return a; }      // 동작 층이 붙은 배우: three 의 action 을 만들지 않는다 (lightact.js)
    if (slot === 1) clip = new THREE.AnimationClip(clip.name + '#b', clip.duration, clip.tracks);
    a = born(this.mixer.clipAction(clip));
    a.setLoop(THREE.LoopRepeat, Infinity);
    a.clampWhenFinished = false;
    a.paused = true;
    a.enabled = true;
    a.setEffectiveWeight(0);
    a.play();
    if (this.mo) this.mo.mix.light(a);
    this.actions.set(key, a);
    return a;
  }

  /** 윗몸만 든 클립 (가슴 받기용) */
  _upperAction(actual, spare = false) {
    const key = actual + '#upper', mix = this.mo && this.mo.mix;
    if (this.actions.has(key)) { const a = this.actions.get(key); if (a._cacheIndex < 0 && !spare) { this._action(actual, 0); mix.rank(a, key); } return a; }
    const base = this._action(actual, 0, spare);
    if (!base) return null;
    if (mix) {
      if (!this.upBones) this.upBones = new Set(Object.entries(this.actor.rig.bones).filter(([k]) => UPPER_KEYS.has(k)).map(([, b]) => b.bone.name));
      const a = mix.action(base.getClip(), this.upBones);
      this.actions.set(key, a); if (!spare) mix.rank(a, key);
      return a;
    }
    const rig = this.actor.rig;
    const src = base.getClip();
    let clip = UPPERS.get(src);
    if (!clip) {
      const names = new Set(Object.entries(rig.bones).filter(([k]) => UPPER_KEYS.has(k)).map(([, b]) => b.bone.name));
      UPPERS.set(src, clip = new THREE.AnimationClip(src.name + '#upper', src.duration, src.tracks.filter((t) => names.has(t.name.split('.')[0]))));
    }
    const a = born(this.mixer.clipAction(clip));
    a.setLoop(THREE.LoopRepeat, Infinity);
    a.paused = true;
    a.setEffectiveWeight(0);
    a.play();
    if (this.mo) this.mo.mix.light(a);
    this.actions.set(key, a);
    return a;
  }

  /** 상태에 새로 들어왔는가 (stateTick 이 되돌아간 것도) */
  _trackEntry(p) {
    const e = this.entry;
    const stage = p.act && p.act.stage;
    const changed = p.state !== e.state || p.sub !== e.sub || p.stateTick < e.lastStateTick - 1e-6;
    if (changed) {
      const memo = this.view.memo;
      memo.wipe();
      memo.prevState = e.state;
      memo.prevSub = e.sub;
      e.state = p.state; e.sub = p.sub; e.tick++;
    }
    e.stage = stage;
    e.lastStateTick = p.stateTick;
    return changed;
  }

  _trackStride(p, match) {
    const st = this.stride;
    if (match.tick !== st.tick) {
      st.a = st.tick < 0 || p.tp ? p.stride : st.b;
      st.b = p.stride;
      st.tick = match.tick;
    }
  }

  _trackLand(p, match) {
    const L = this.land;
    if (match.tick === L.tick) return;
    const dt = L.tick < 0 ? 0 : match.tick - L.tick;
    L.tick = match.tick;
    const g = p.grounded || p.y <= 0.02;
    const freeState = p.state === 'idle' || p.state === 'move';
    if (g && !L.grounded && freeState) L.ticks = 0;
    else if (L.ticks >= 0) { L.ticks += dt * (p.ts ?? 1); if (L.ticks >= 18 || !freeState) L.ticks = -1; }
    L.grounded = g;
  }

  /** 클립 시각 (14.2절) */
  _tau(layer, spec, actual, p, frame, alpha, sState) {
    const m = this.src.meta(actual);
    const D = (m && m.dur) || 1, r = (m && m.speed) || 1;
    const s = Number.isFinite(spec.s) ? spec.s : sState;
    const adt = frame.dt * (p ? p.ts ?? 1 : 1);
    switch (spec.mode) {
      case 'stride': {
        const st = this.stride;
        let d = st.b - st.a;
        if (d < -0.5) d += 1; else if (d > 0.5) d -= 1;
        const phi = ((st.a + d * alpha) % 1 + 1) % 1;
        const t0 = this.src.tOfActual(actual, 'footL');
        return ((t0 + phi * D) % D + D) % D;
      }
      case 'loop': return (((layer.tau + adt * r * spec.rate) % D) + D) % D;
      case 'free': { const t = layer.tau + frame.dt * r * spec.rate; return m && m.loop ? t % D : Math.min(D, t); }
      case 'hold': return spec.at < 0 ? D : Math.min(D, spec.at);
      case 'state': return Math.min(D, spec.tMax, (spec.at < 0 ? D : spec.at) + (s / 60) * r * spec.rate);
      case 'sync': {
        const tEv = this.src.tOfActual(actual, spec.ev || 'contact');
        if (s < spec.sEv) {
          const have = Math.max(1e-3, spec.sEv / 60), k = clamp(tEv / r / have, 0.5, spec.kMax);
          return Math.max(0, tEv - ((spec.sEv - s) / 60) * r * k);
        }
        const have = Math.max(1e-3, (spec.sEnd - spec.sEv) / 60), k = clamp((D - tEv) / r / have, 0.6, 2.0);
        return Math.min(D, tEv + ((s - spec.sEv) / 60) * r * k);
      }
      case 'seg': {
        const n = spec.nSeg;
        let t;
        if (s <= spec.marks[0]) t = spec.seg[0];
        else if (s >= spec.marks[n - 1]) t = spec.seg[n - 1];
        else {
          let i = 0;
          while (i < n - 2 && s > spec.marks[i + 1]) i++;
          const a = spec.marks[i], b = spec.marks[i + 1];
          t = spec.seg[i] + (spec.seg[i + 1] - spec.seg[i]) * (b > a ? (s - a) / (b - a) : 1);
        }
        return m && m.loop ? ((t % D) + D) % D : clamp(t, 0, D);
      }
      default: return 0;
    }
  }

  /** 바탕 층을 바꾼다 */
  _switch(actual, spec, fade, entryKey) {
    const sameClip = this.cur.name === actual;
    const p = this.prev;
    if (p.action && p.action !== this.cur.action) p.action.setEffectiveWeight(0);
    // 지금 층 → 직전 층
    const old = this.cur;
    this.cur = p;
    this.prev = old;
    const slot = sameClip ? 1 - old.slot : 0;
    this.cur.name = actual;
    this.cur.slot = slot;
    this.cur.action = this._action(actual, slot);
    this.cur.tau = spec.mode === 'loop' ? spec.phase0 : 0;
    this.cur.entryKey = entryKey;
    copySpec(this.cur.spec, spec);
    // 섞을 직전 층이 없으면 바로 (빈 무게는 기본 자세가 섞여 팔다리가 꺾인다)
    this.fadeLen = this.prev.action ? fade : 0;
    this.fadeT = 0;
    if (fade <= 0 && this.prev.action) { this.prev.action.setEffectiveWeight(0); this.prev.name = null; this.prev.action = null; }
  }

  /** 연출 정지 중의 연기를 건다 (Chars.playCine 과 (다)표의 반응). opts = { loop, speed, fade, holdAt, from, to } */
  setCine(name, opts = {}) {
    this.cine = { name, loop: !!opts.loop, speed: opts.speed ?? 1, fade: opts.fade ?? 0.1, t: opts.t0 ?? 0, t1: opts.t1 ?? null, hold: opts.hold ?? null, overlay: opts.overlay || null, ovW: opts.ovW ?? 0 };
  }
  clearCine() { this.cine = null; }

  /** 매 프레임 시각을 바깥에서 정하는 연기 (시간 정지의 걷기 등). 객체를 다시 만들지 않는다 */
  setCineHold(name, at, overlay = null, ovW = 0) {
    if (!this.cine) this.cine = { name, loop: false, speed: 1, fade: 0.12, t: 0, t1: null, hold: at, overlay, ovW };
    const c = this.cine;
    c.name = name; c.hold = at; c.overlay = overlay; c.ovW = ovW;
  }

  /** 새 경기: 섞임 · 기억을 비운다 (믹서와 구운 클립은 남긴다) */
  reset() {
    for (const a of this.actions.values()) a.setEffectiveWeight(0);
    this.cur = this._layer();
    this.prev = this._layer();
    this.fadeT = 0; this.fadeLen = 0;
    this.stride.tick = -1;
    this.entry.state = null; this.entry.sub = null; this.entry.tick = -1; this.entry.lastStateTick = 0; this.entry.stage = null;
    this.land.tick = -1; this.land.ticks = -1; this.land.grounded = true;
    this.view.memo.wipe(); this.view.air.clear();
    for (const n of OVERLAY_NAMES) this.ov[n] = 0;
    this.upper = null; this.cine = null; this.lift = 0; this.yawOffset = 0; this.hidden = false;
    if (this.actor.look) { this.actor.look.yaw = 0; this.actor.look.pitch = 0; }
    if (this.mo) this.mo.reset();
  }

  /** 가슴으로 받기: block_hit 의 0.03–0.38초를 윗몸에만 0.35초 */
  chestTrap() {
    const own = this.src.has('tr_chest'), actual = this.src.pick(own ? 'tr_chest' : 'block_hit');      // 달리며 가슴으로: 윗몸만 (airmap.js)
    const a = this._upperAction(actual);
    if (a) this.upper = { action: a, t: 0, len: own ? 0.4 : 0.35, t0: own ? 0.16 : 0.03 };
  }

  /**
   * 프레임마다. p = 선수, ballLocal = 배우 모델 공간의 공 자리, ballWorld = 세계의 공 자리,
   * resync = 섞지 않고 바로. → 이번 프레임의 spec (lift · yawOffset · hidden 을 읽는다)
   */
  sync(p, match, frame, alpha, ballLocal, ballWorld, resync = false) {
    this.view.st = this.actor.st || null;      // 입은 스타일 (chars.begin 이 경기마다 적는다). resolveAnim 은 배우를 모른다
    if (this.mo) return this.mo.sync(p, match, frame, alpha, ballLocal, ballWorld, resync);
    this.clock += frame.dt;
    this._trackStride(p, match);
    this._trackLand(p, match);
    const entered = this._trackEntry(p);
    const v = this.view;
    v.s = p.stateTick - (1 - alpha) * (p.ts ?? 1);
    if (v.s < 0) v.s = 0;
    v.landTicks = this.land.ticks;
    v.ball.copy(ballLocal);
    v.prev = this.lastSpec;

    let spec;
    if (this.cine) spec = this._cineSpec();
    else spec = resolveAnim(p, match, v);
    let actual = this.src.pick(spec.clip);

    const entryKey = spec.mode === 'sync' || spec.mode === 'state' || spec.mode === 'seg' ? this.entry.tick + ':' + spec.key : '';
    const needSwitch = actual !== this.cur.name || (entryKey && entryKey !== this.cur.entryKey && entered && this.cur.name === actual && spec.mode !== 'seg');
    if (needSwitch || !this.cur.action) {
      const fade = resync || p.tp ? 0 : this.cine ? this.cine.fade : fadeFor(spec, this.cur.spec, this.cur.name);
      this._switch(actual, spec, fade, entryKey);
    } else {
      copySpec(this.cur.spec, spec);
      this.cur.entryKey = entryKey || this.cur.entryKey;
    }
    if (!this.cur.action) { actual = 'proc:stand'; this._switch(actual, spec, 0, ''); }

    // 시각
    const cur = this.cur;
    cur.tau = this._tau(cur, cur.spec, cur.name, p, frame, alpha, v.s);
    if (this.cine) this.cine.t = cur.tau;
    this.tau = cur.tau;
    if (this.prev.action) {
      const pm = this.prev.spec.mode;
      if (pm === 'stride' || pm === 'loop') this.prev.tau = this._tau(this.prev, this.prev.spec, this.prev.name, p, frame, alpha, v.s);
    }

    // 섞기 (실제 시간)
    this.fadeT += frame.dt;
    const w = this.fadeLen > 0 ? clamp(this.fadeT / this.fadeLen, 0, 1) : 1;
    cur.action.time = cur.tau;
    cur.action.setEffectiveWeight(w);
    if (this.prev.action) {
      if (w >= 1) { this.prev.action.setEffectiveWeight(0); this.prev.action = null; this.prev.name = null; }
      else { this.prev.action.time = this.prev.tau; this.prev.action.setEffectiveWeight(1 - w); }
    }
    // 윗몸 층
    if (this.upper) {
      const u = this.upper;
      u.t += frame.dt * (p.ts ?? 1);
      const k = u.t / u.len;
      if (k >= 1) { u.action.setEffectiveWeight(0); this.upper = null; }
      else {
        const e = Math.min(1, k / 0.15, (1 - k) / 0.3) * 0.85;
        u.action.time = u.t0 + u.t;
        u.action.setEffectiveWeight(e / (1 - e));
      }
    }
    this.mixer.update(0);

    // 골반 높이 (14.2절): 시뮬레이션이 몸을 띄우는 동안은 클립의 뜀을 버리고 웅크림만
    const py = p.py + (p.y - p.py) * alpha;
    this._hipsRule(py);

    // 덧입힘
    this._overlays(cur.spec, p, frame, ballLocal, ballWorld);

    // 그림 전용 값
    const m = this.src.meta(cur.name);
    const tEv = cur.spec.ev ? this.src.tOfActual(cur.name, cur.spec.ev) : 0;
    this.lift = liftOf(cur.spec, cur.tau, m, tEv);
    this.yawOffset = cur.spec.yawOffset;
    this.hidden = cur.spec.hidden;
    copySpec(this.lastSpec, cur.spec);
    return cur.spec;
  }

  _cineSpec() {
    const c = this.cine, o = this.view.out;
    for (let i = 0; i < SPEC_KEYS.length; i++) { const k = SPEC_KEYS[i]; o[k] = DEFAULT_SPEC[k]; }
    o.clip = c.name; o.cat = 'special'; o.rate = c.speed;
    o.mode = c.hold != null ? 'hold' : 'free';
    o.at = c.hold != null ? c.hold : 0;
    o.overlay = c.overlay; o.ovW = c.ovW;
    return o;
  }

  _hipsRule(py) {
    const rig = this.actor.rig, H = rig && rig.hips;
    if (!H) return;
    const w = clamp(py / 0.25, 0, 1);
    if (w <= 0) return;
    const pos = H.bone.position;
    const model = this._v.copy(pos).applyMatrix4(H.M);
    const hClip = model.y, hRest = rig.hipY;
    const h = hClip + (Math.min(hClip, hRest) - hClip) * w;
    if (h !== hClip) pos.addScaledVector(H.up, h - hClip);
  }

  _overlays(spec, p, frame, ballLocal, ballWorld) {
    const proc = this.src.proc;
    const dt = frame.dt;
    const k = 1 - Math.exp(-12 * dt);
    for (const n of OVERLAY_NAMES) {
      let target = 0;
      if (spec.overlay === n) target = spec.ovW;
      else if (spec.ov2 === n) target = spec.ov2W;
      const instant = n === 'header_nod' || n === 'reach_ball';
      this.ov[n] = instant ? target : this.ov[n] + (target - this.ov[n]) * k;
      const wv = this.ov[n];
      if (wv < 0.01) continue;
      switch (n) {
        case 'look_ball': proc.overlay(n, this.actor, wv, { ball: ballLocal, dt }); break;
        case 'header_nod': proc.overlay(n, this.actor, wv, { d: this.view.s - spec.sEv }); break;
        case 'reach_ball': proc.overlay(n, this.actor, wv, { target: ballWorld }); break;
        default: proc.overlay(n, this.actor, wv, { t: this.clock }); break;
      }
    }
  }

  /** 경기 밖: 이름으로 직접 튼다 (Actor.play). opts = { loop, speed, fade, t } */
  play(name, opts = {}) {
    const actual = this.src.pick(name);
    const m = this.src.meta(actual);
    this.setCine(name, { loop: opts.loop ?? !!(m && m.loop), speed: opts.speed ?? 1, fade: opts.fade ?? 0.15, t0: opts.t ?? 0 });
    this.direct = true;
    return actual;
  }

  /** 경기 밖 프레임 (상태 없이 cine 만으로) */
  tick(dt) {
    if (this.mo) return this.mo.tick(dt);
    const frame = this._frame || (this._frame = { dt: 0 });
    frame.dt = dt;
    if (!this.cine) this.setCine('idle', { loop: true });
    const spec = this._cineSpec();
    const actual = this.src.pick(spec.clip);
    if (actual !== this.cur.name || !this.cur.action) this._switch(actual, spec, this.cine.fade, '');
    const cur = this.cur;
    if (this.cine.hold == null) {
      cur.tau = this.cine.t;
      const m = this.src.meta(actual), D = (m && m.dur) || 1, r = (m && m.speed) || 1;
      const t = this.cine.t + dt * r * this.cine.speed;
      this.cine.t = this.cine.loop ? t % D : Math.min(D, t);
      cur.tau = this.cine.t;
    } else cur.tau = this.cine.hold;
    this.tau = cur.tau;
    this.fadeT += dt;
    const w = this.fadeLen > 0 ? clamp(this.fadeT / this.fadeLen, 0, 1) : 1;
    cur.action.time = cur.tau;
    cur.action.setEffectiveWeight(w);
    if (this.prev.action) {
      if (w >= 1) { this.prev.action.setEffectiveWeight(0); this.prev.action = null; this.prev.name = null; }
      else this.prev.action.setEffectiveWeight(1 - w);
    }
    this.mixer.update(0);
  }

  /** 한 클립의 t 초 자세를 섞지 않고 바로 (Actor.pose · ViewerCheck) */
  pose(name, t) {
    if (this.mo) this.mo.invalidate();
    const actual = name.startsWith('proc:') ? name : this.src.pick(name);
    const a = this._action(actual, 0);
    if (!a) return null;
    for (const x of this.actions.values()) if (x !== a) x.setEffectiveWeight(0);
    this.prev.action = null; this.prev.name = null;
    this.cur.action = a; this.cur.name = actual; this.cur.slot = 0;
    this.fadeLen = 0; this.fadeT = 0;
    const m = this.src.meta(actual), D = (m && m.dur) || 1;
    a.time = clamp(t < 0 ? D : t, 0, D);
    a.setEffectiveWeight(1);
    if (this.mo) this.mo.mix.update([a]); else this.mixer.update(0);
    if (this.mo && this.mo.gd) this.mo.gd.run();
    this.tau = a.time;
    if (this.cine) this.cine = null;
    return actual;
  }

  dispose() {
    this.mixer.stopAllAction();
    for (const a of this.actions.values()) this.mixer.uncacheAction(a.getClip(), this.actor.model);
    this.actions.clear();
  }
}
