// src/gfx/camera.js — 카메라 감독 (ARCHITECTURE 12.5 · 20.10절, GDD 12). 담당 gfx-camera.
// 기본은 +Z 쪽 높은 곳의 중계 추적(camera/follow.js). 사건으로 연출 샷(camera/shots.js)으로 갈아타고, 끝나면 returnTicks 에 걸쳐 돌아온다.
// 연출 샷은 실제 시간(frame.dt)으로 흐른다. 흔들림(camera/shake.js)은 마지막에 얹는다. ctx.stage.camera 를 몬다.

import * as THREE from './three.js';
import { BALANCE } from '../data/index.js';
import { createFollow } from './camera/follow.js';
import { createShake } from './camera/shake.js';
import { SHOTS, CAMERAS, EXTRA_SHOTS, debugPose, clampCamera, smooth01 } from './camera/shots.js';

export { SHOTS, CAMERAS };

const CAM = BALANCE.camera;
export const MODES = Object.freeze(['broadcast', 'top', 'side', 'goal0', 'goal1', 'free', 'fixed']);
const TICK = 1 / 60;
const BLEND_IN = CAM.special.dollyTicks * TICK;
const BLEND_OUT = CAM.special.returnTicks * TICK;
const RELEASE_HOLD = 6 * TICK;
const LOOK_LEAD = 1.6;                  // 섞을 때 보는 점은 자리보다 이만큼 빨리
const APPROACH_HOLD = 0.3;              // 컷인이 끝나고 windup 사건이 올 때까지 (중계로 한 프레임 튀지 않게)
const GOAL_NET_SEC = (BALANCE.match && BALANCE.match.goal ? BALANCE.match.goal.netCamTicks : 40) * TICK;
const QUICK_CLASH = (BALANCE.special && BALANCE.special.clash && BALANCE.special.clash.quickTicks) || 20;

function lerpN(a, b, t) { return a + (b - a) * t; }

/** 수평 방향 (ax,az)→(bx,bz) 의 단위 벡터. 같으면 +X */
function dirXZ(ax, az, bx, bz, out) {
  const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
  return l > 1e-4 ? out.set(dx / l, 0, dz / l) : out.set(1, 0, 0);
}

export class CameraDirector {
  constructor(ctx) {
    this.ctx = ctx;
    this.camera = ctx.stage && ctx.stage.camera ? ctx.stage.camera : new THREE.PerspectiveCamera(CAM.fovDeg, 16 / 9, 0.3, 400);
    this.target = new THREE.Vector3();
    this.shot = 'broadcast';
    this.mode = 'broadcast';
    this.modeArg = null;
    this._preset = 0;
    this._follow = createFollow();
    this._shake = createShake();
    this._shakeOut = { x: 0, y: 0, roll: 0, amp: 0 };
    this._pose = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: CAM.fovDeg, roll: 0 };
    this._want = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: CAM.fovDeg, roll: 0 };
    this._from = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: CAM.fovDeg, roll: 0 };
    this._blend = { t: 1, dur: 0 };
    this._cur = null;                         // { name, fn, s, t, dur, hold, roll, check, by }
    this._queue = [];
    this._pulled = null;                      // { caster, left } — 돌파 · 수비의 당긴 중계
    this._dodge = null;                       // { t, inSec, hold, out }
    this._saveCam = new Map();                // gk id → 세이브의 camera
    this._match = null;
    this._time = 0;
    this._tmp = new THREE.Vector3();
    this._tmp2 = new THREE.Vector3();
    this._scr = { x: 0, y: 0 };
    this._offs = [];
    this._readSettings();
    this._wire();
    this._follow.snap(null, this._followOpts());
    this._writeCamera(this._follow.pos, this._follow.look, CAM.fovDeg, 0);
  }

  // ── 설정 · 디버그 ──────────────────────────────────────────────────────

  _readSettings() {
    const p = this.ctx.params || {};
    if (p.cam && MODES.includes(p.cam)) this.setMode(p.cam, p.camArg || null);
    const s = this.ctx.settings;
    if (s && s.camera) this.setPreset(s.camera);
  }

  _wire() {
    const bus = this.ctx.bus;
    if (!bus) return;
    this._offs.push(bus.on('settings', (ev) => { if (ev && ev.key === 'camera') this.setPreset(ev.value); }));
  }

  setPreset(name) { this._preset = (CAM.presets && CAM.presets[name]) || 0; }

  setMode(mode, arg) {
    this.mode = MODES.includes(mode) ? mode : 'broadcast';
    this.modeArg = arg || null;
    this._cur = null;
    this._queue.length = 0;
    this.shot = this.mode === 'broadcast' ? 'broadcast' : this.mode;
  }

  shake(amp, seconds, at) {
    const dist = at ? this._tmp.set(at.x || 0, at.y || 0, at.z || 0).distanceTo(this.target) : 0;
    this._shake.add(amp, seconds, dist);
  }

  // ── 샷 ────────────────────────────────────────────────────────────────

  _followOpts() {
    const st = this.ctx.stage;
    const aspect = st && st.size ? st.size.w / Math.max(1, st.size.h) : this.camera.aspect;
    const p = this._pulled;
    return { preset: this._preset, aspect, caster: p ? p.caster : -1, casterWeight: CAM.special.casterWeight, casterDistance: CAM.special.casterDistance };
  }

  _snapshot() {
    this._from.pos.copy(this._pose.pos);
    this._from.look.copy(this._pose.look);
    this._from.fov = this._pose.fov;
    this._from.roll = this._pose.roll;
  }

  /** 샷을 건다. fn(k, s, pos, look) → fov */
  _start(name, fn, s, dur, opts = {}) {
    this._snapshot();
    this._blend.t = 0;
    this._blend.dur = opts.blend ?? BLEND_IN;
    this._cur = { name, fn, s, t: 0, dur: Math.max(0.05, dur), hold: opts.hold ?? 0, roll: opts.roll || 0, check: !!opts.check, by: opts.by ?? -1, endless: !!opts.endless };
    this.shot = name;
  }

  _queueShot(name, fn, s, dur, opts) { this._queue.push({ name, fn, s, dur, opts }); }

  _return(blend = BLEND_OUT) {
    if (!this._cur && !this._queue.length) return;
    this._snapshot();
    this._cur = null;
    this._queue.length = 0;
    this._blend.t = blend > 0 ? 0 : 1;
    this._blend.dur = blend;
    this.shot = 'broadcast';
  }

  /** 지금 자세를 dur 동안 그대로 (release 의 6 프레임 멈춤) */
  _hold(dur) {
    const pos = this._pose.pos.clone(), look = this._pose.look.clone(), fov = this._pose.fov, roll = this._pose.roll;
    this._start('hold', (k, s, p, l) => { p.copy(pos); l.copy(look); return fov; }, null, dur, { blend: 0, roll });
  }

  _playerPos(match, id, out) {
    const p = match && match.players && match.players[id];
    return p ? out.set(p.x, p.y || 0, p.z) : out.set(match && match.ball ? match.ball.x : 0, 0, match && match.ball ? match.ball.z : 0);
  }

  /** 20.10절의 장면 값 */
  _scene(match, by, tx, tz, advance = 2) {
    const C = this._playerPos(match, by, new THREE.Vector3());
    const p = match.players && match.players[by];
    let goalX = p && match.teams && match.teams[p.team] ? match.teams[p.team].dir * BALANCE.field.halfLength : BALANCE.field.halfLength;
    if (!Number.isFinite(goalX)) goalX = BALANCE.field.halfLength;
    const f = dirXZ(C.x, C.z, Number.isFinite(tx) ? tx : goalX, Number.isFinite(tz) ? tz : 0, new THREE.Vector3());
    const l = new THREE.Vector3(f.z, 0, -f.x);
    const Pc = C.clone().addScaledVector(f, 0.6);
    Pc.y = 0.35;
    return { C, f, l, Pc, advance, ball: new THREE.Vector3() };
  }

  /** 실험실용: 샷을 직접 건다. opts = { by, seconds, tx, tz } */
  cut(shot, opts = {}) {
    const m = this._match || this.ctx.match;
    if (shot === 'broadcast') { this._return(); return true; }
    if (shot === 'perfectDodge') { this._startDodge(opts.seconds || 1.2); return true; }
    if (!m) return false;
    const by = opts.by ?? this._defaultActor(m);
    const s = this._scene(m, by, opts.tx, opts.tz);
    const dur = opts.seconds || 2;
    if (SHOTS[shot]) { this._start(shot, SHOTS[shot], s, dur, { by }); return true; }
    if (shot === 'chase') { this._startChase(m, by, dur); return true; }
    if (shot === 'goalOrbit') { s.angle0 = Math.atan2(this._pose.pos.x - s.C.x, this._pose.pos.z - s.C.z); }
    if (shot === 'goalNet') s.C.x = opts.side ?? (m.ball.x >= 0 ? 1 : -1);
    if (EXTRA_SHOTS[shot]) { this._start(shot, EXTRA_SHOTS[shot], s, dur, { by, roll: shot === 'clash' ? (CAM.clash.dutchDeg * Math.PI) / 180 : 0 }); return true; }
    return false;
  }

  _defaultActor(m) {
    for (const t of m.teams || []) if (t && t.ctrl >= 0) return t.ctrl;
    const b = m.ball;
    return b && b.owner >= 0 ? b.owner : 0;
  }

  _startChase(m, by, dur) {
    const s = this._scene(m, by);
    const b = m.ball;
    dirXZ(0, 0, b.vx || s.f.x, b.vz || s.f.z, s.f);
    this._start('chase', EXTRA_SHOTS.chase, s, dur, { blend: 0.15, check: true, by, endless: true });
  }

  _startDodge(hold) { this._dodge = { t: 0, inSec: CAM.perfectDodge.inTicks * TICK, hold, out: 0.3 }; }

  // ── 사건 ──────────────────────────────────────────────────────────────

  onEvent(ev, match) {
    this._match = match;
    if (this.mode !== 'broadcast') return;
    switch (ev.type) {
      case 'special': this._onSpecial(ev, match); break;
      case 'clash': this._onClash(ev, match); break;
      case 'goal': this._onGoal(ev, match); break;
      case 'perfectDodge': this._startDodge(Math.max(0.6, ((ev.ticks || 36) * TICK) / 0.3)); break;
      case 'phase': this._onPhase(ev, match); break;
      default: break;
    }
  }

  _onSpecial(ev, match) {
    const by = ev.by;
    if (ev.phase === 'cutin') {
      const s = this._scene(match, by);
      const cine = match.cine;
      const len = cine && cine.len ? (cine.len - (cine.t || 0)) * TICK : (ev.len || 60) * TICK;
      this._pulled = null;
      this._start('approach', EXTRA_SHOTS.approach, s, len, { blend: BLEND_IN, by, hold: APPROACH_HOLD });   // windup 이 이어 받을 때까지 잠깐 머문다
      return;
    }
    if (ev.phase === 'windup') {
      const realSec = ((ev.ticks || 30) / (ev.slow || 1)) * TICK;
      if (ev.kind === 'dribble' || ev.kind === 'defense') {
        this._pulled = { caster: by, left: realSec + 0.4 };
        this._return(BLEND_IN);
        return;
      }
      if (ev.kind === 'save') { this._saveCam.set(by, ev.camera || 'side'); return; }
      const s = this._scene(match, by, ev.tx, ev.tz);
      const name = SHOTS[ev.camera] ? ev.camera : 'dolly';
      const p = match.players && match.players[by];
      const ultPre = ev.ultimate ? (p && p.act && p.act.ultPre) || ev.ultPre || 0 : 0;
      if (ultPre > 0) {
        const ent = (match.ents || []).find((e) => e.owner === by && e.summon);
        const s0 = { ...s, C: ent ? new THREE.Vector3(ent.x, ent.y || 0, ent.z) : s.C.clone() };
        this._start('dolly', SHOTS.dolly, s0, realSec * ultPre, { by });
        this._queueShot(name, SHOTS[name], s, realSec * (1 - ultPre), { by, blend: BLEND_IN, hold: 1 });
      } else {
        this._start(name, SHOTS[name], s, realSec, { by, hold: 1 });
      }
      return;
    }
    if (ev.phase === 'release') {
      if (!this._cur || this._cur.by !== by) return;
      const sp = match.ball && match.ball.sp;
      const left = sp ? (sp.stage === 'launch' ? Infinity : (sp.dur || 0) - (sp.t || 0)) : 0;
      this._hold(RELEASE_HOLD);
      this._queue.length = 0;
      if (left >= CAM.special.chaseMinFlightTicks) this._queue.push({ name: 'chase', chase: true, by });
      return;
    }
    if (ev.phase === 'end') {
      if (this._pulled && this._pulled.caster === by) this._pulled = null;
      if (this._cur && this._cur.by === by && this._cur.name !== 'goalNet' && this._cur.name !== 'goalOrbit') this._return();
    }
  }

  _onClash(ev, match) {
    if (ev.stage === 'start') {
      const len = (ev.len || 60) * TICK;
      const gk = this._playerPos(match, ev.gk, new THREE.Vector3());
      const bx = match.ball ? match.ball.x : ev.x || 0, bz = match.ball ? match.ball.z : ev.z || 0;
      const at = new THREE.Vector3(ev.x ?? bx, 0, ev.z ?? bz);
      const f = dirXZ(at.x, at.z, gk.x, gk.z, new THREE.Vector3());       // 공이 오는 쪽이 −f
      const l = new THREE.Vector3(f.z, 0, -f.x);
      const side = { C: at, f, l, Pc: at, advance: 0, ball: new THREE.Vector3() };
      const roll = (CAM.clash.dutchDeg * Math.PI) / 180;
      const saveCam = this._saveCam.get(ev.gk);
      const quick = !ev.struggle && (ev.len || 0) <= QUICK_CLASH;
      if (saveCam && SHOTS[saveCam] && !quick) {
        const sv = { C: gk, f, l, Pc: at, advance: 0, ball: new THREE.Vector3() };
        this._start(saveCam, SHOTS[saveCam], sv, len * 0.4, { by: ev.gk });
        this._queueShot('clash', EXTRA_SHOTS.clash, side, len * 0.6, { by: ev.gk, roll, blend: 0.15, hold: 0.25 });
      } else {
        this._start('clash', EXTRA_SHOTS.clash, side, len, { by: ev.gk, roll, hold: 0.25 });
      }
      this._saveCam.delete(ev.gk);
      return;
    }
    if (ev.stage === 'result' && this._cur && (this._cur.name === 'clash' || SHOTS[this._cur.name])) {
      this._cur.dur = Math.min(this._cur.dur, this._cur.t + 0.35);
    }
  }

  _onGoal(ev, match) {
    this._pulled = null;
    const sc = this._playerPos(match, ev.scorer, new THREE.Vector3());
    const net = { C: new THREE.Vector3(ev.x >= 0 ? 1 : -1, 0, ev.z || 0), ball: new THREE.Vector3(ev.x || 0, ev.y || 0.5, ev.z || 0) };
    net.cornerZ = netCornerZ(match, net.C.x, ev.z || 0);
    this._start('goalNet', EXTRA_SHOTS.goalNet, net, GOAL_NET_SEC, { blend: 0.12 });
    const orbit = { C: sc, angle0: orbitStartAngle(match, sc, ev.scorer) };
    this._queueShot('goalOrbit', EXTRA_SHOTS.goalOrbit, orbit, CAM.goal.orbitTicks * TICK, { blend: 0.35 });
  }

  _onPhase(ev, match) {
    const len = match && match.phaseLen > 0 ? match.phaseLen * TICK : 4;
    if (ev.phase === 'intro') { this._start('intro', EXTRA_SHOTS.intro, {}, len, { blend: 0 }); return; }
    if (ev.phase === 'halftime' || ev.phase === 'fulltime') { this._start('wide', EXTRA_SHOTS.wide, {}, len, { blend: 0.6, endless: true }); return; }
    if (ev.phase === 'kickoff' || ev.phase === 'play') {
      if (this._cur && (this._cur.name === 'intro' || this._cur.name === 'wide' || this._cur.name === 'goalOrbit' || this._cur.name === 'goalNet')) this._return(0.6);
    }
  }

  // ── 생명 주기 ──────────────────────────────────────────────────────────

  async load() {}

  begin(match) {
    this._match = match;
    this._cur = null;
    this._queue.length = 0;
    this._pulled = null;
    this._dodge = null;
    this._saveCam.clear();
    this._shake.reset();
    this._blend.t = 1;
    this.shot = this.mode === 'broadcast' ? 'broadcast' : this.mode;
    this._follow.snap(match, this._followOpts());
    this._pose.pos.copy(this._follow.pos);
    this._pose.look.copy(this._follow.look);
  }

  resync(match) {
    this._match = match;
    this._cur = null;
    this._queue.length = 0;
    this._pulled = null;
    this._blend.t = 1;
    this.shot = this.mode === 'broadcast' ? 'broadcast' : this.mode;
    this._follow.snap(match, this._followOpts());
  }

  sync(match, alpha, frame) {
    this._match = match;
    const dt = frame && frame.dt >= 0 ? frame.dt : TICK;
    this._time += dt;
    this._follow.update(match, alpha, dt, this._followOpts());
    if (this._pulled) { this._pulled.left -= dt; if (this._pulled.left <= 0) this._pulled = null; }
    const want = this._want;
    if (this.mode !== 'broadcast') {
      const b = match && match.ball ? match.ball : { x: 0, y: 0, z: 0 };
      want.fov = debugPose(this.mode, b, this.modeArg, want.pos, want.look, this._time);
      want.roll = 0;
    } else {
      this._stepShot(match, alpha, dt);
    }
    this._applyBlend(dt);
    this._applyDodge(dt);
    const sh = this._shake.sample(dt, this._shakeOut);
    this._writeCamera(this._pose.pos, this._pose.look, this._pose.fov, this._pose.roll, sh);
    this.target.copy(this._pose.look);
  }

  _stepShot(match, alpha, dt) {
    const want = this._want;
    let cur = this._cur;
    if (cur) {
      cur.t += dt;
      if (cur.t >= cur.dur + cur.hold && !(cur.endless && !this._queue.length && cur.name !== 'chase')) cur = this._advance(match);
    }
    if (cur && cur.name === 'chase') {
      const b = match.ball;
      if (!b || !b.sp) { this._return(); cur = null; }
      else {
        cur.s.ball.set(lerpN(b.px ?? b.x, b.x, alpha), lerpN(b.py ?? b.y, b.y, alpha), lerpN(b.pz ?? b.z, b.z, alpha));
        if (Math.hypot(b.vx || 0, b.vz || 0) > 1) dirXZ(0, 0, b.vx, b.vz, cur.s.f);
      }
    }
    if (cur) {
      const k = Math.min(1, cur.t / cur.dur);
      want.fov = cur.fn(k, cur.s, want.pos, want.look);
      want.roll = cur.roll * smooth01(Math.min(1, cur.t / 0.2));
      clampCamera(want.pos);
      if (cur.check && this.ctx.stage && this.ctx.stage.worldToScreen && match.ball && !this.ctx.stage.worldToScreen(match.ball, this._scr)) {
        this._return(0.25);                                  // 공이 화면 밖으로 나가면 바로 중계로 (GDD 12.2)
      }
    }
    if (!this._cur) {
      want.pos.copy(this._follow.pos);
      want.look.copy(this._follow.look);
      want.fov = CAM.fovDeg;
      want.roll = 0;
    }
  }

  /** 지금 샷이 끝났다 → 줄의 다음 샷 또는 중계 */
  _advance(match) {
    const next = this._queue.shift();
    if (!next) { this._return(); return null; }
    if (next.chase) { this._startChase(match, next.by, 30); return this._cur; }
    this._start(next.name, next.fn, next.s, next.dur, next.opts || {});
    return this._cur;
  }

  _applyBlend(dt) {
    const p = this._pose, w = this._want, b = this._blend;
    if (b.t < 1) {
      b.t = b.dur > 0 ? Math.min(1, b.t + dt / b.dur) : 1;
      const s = smooth01(b.t);
      p.pos.copy(this._from.pos).lerp(w.pos, s);
      p.look.copy(this._from.look).lerp(w.look, smooth01(Math.min(1, b.t * LOOK_LEAD)));   // 보는 점이 먼저 와서 공을 화면에 둔다
      p.fov = lerpN(this._from.fov, w.fov, s);
      p.roll = lerpN(this._from.roll, w.roll, s);
    } else {
      p.pos.copy(w.pos);
      p.look.copy(w.look);
      p.fov = w.fov;
      p.roll = w.roll;
    }
  }

  _applyDodge(dt) {
    const d = this._dodge;
    if (!d) return;
    d.t += dt;
    const narrow = CAM.perfectDodge.fovDeg / CAM.fovDeg;
    let k;
    if (d.t < d.inSec) k = smooth01(d.t / d.inSec);
    else if (d.t < d.inSec + d.hold) k = 1;
    else if (d.t < d.inSec + d.hold + d.out) k = 1 - smooth01((d.t - d.inSec - d.hold) / d.out);
    else { this._dodge = null; return; }
    this._pose.fov *= lerpN(1, narrow, k);
  }

  _writeCamera(pos, look, fov, roll, sh) {
    const cam = this.camera;
    cam.position.copy(pos);
    cam.up.set(0, 1, 0);
    cam.lookAt(look);
    if (sh && sh.amp > 0) {
      cam.translateX(sh.x);
      cam.translateY(sh.y);
    }
    const r = roll + (sh ? sh.roll : 0);
    if (r) cam.rotateZ(r);
    if (Math.abs(cam.fov - fov) > 1e-4) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
  }

  update() {}

  end() {
    this._cur = null;
    this._queue.length = 0;
    this._pulled = null;
    this._dodge = null;
    this._shake.reset();
    this.shot = this.mode === 'broadcast' ? 'broadcast' : this.mode;
  }

  dispose() {
    for (const off of this._offs) off();
    this._offs = [];
  }

  setQuality() {}
  resize() {}
}

// ── 골 축하 궤도의 시작 각 ──
// 경기장 쪽(골문이 넣은 선수 뒤에 보이게)을 기본으로, 궤도가 도는 동안 넣은 선수를 가리거나 카메라 바로 앞을 막는
// 선수가 가장 적은 각을 고른다. 그냥 고정 각이면 골문 앞에 몰린 수비가 화면을 덮는 일이 잦았다.
const ORBIT_OFFSETS = [0, -0.5, 0.5, -1, 1, -1.5, 1.5];
const ORBIT_SAMPLES = 4;

/** 순수 함수: (경기, 넣은 선수 자리, 넣은 선수 번호) → 궤도 시작 각 (goalOrbit 의 angle0) */
function orbitStartAngle(match, sc, scorer) {
  const g = CAM.goal;
  const F = BALANCE.field;
  const base = Math.atan2(-sc.x, 4);
  let best = base, bestCost = Infinity;
  for (const off of ORBIT_OFFSETS) {
    const a0 = base + off;
    let cost = Math.abs(off) * 0.4;
    for (let i = 0; i <= ORBIT_SAMPLES; i++) {
      const a = a0 + Math.PI * 2 * g.orbitTurns * smooth01(i / ORBIT_SAMPLES);
      const cx = sc.x + Math.sin(a) * g.orbitDist, cz = sc.z + Math.cos(a) * g.orbitDist;
      const w = i === 0 ? 2 : 1;                         // 첫 그림이 가장 중요하다
      if (Math.abs(cx) > F.halfLength + 0.5 || Math.abs(cz) > F.halfWidth + 0.5) cost += w * 1.5;
      cost += w * blockers(match, scorer, cx, cz, sc.x, sc.z);
    }
    if (cost < bestCost) { bestCost = cost; best = a0; }
  }
  return best;
}

/** 카메라(cx, cz)에서 목표(tx, tz)까지의 선 위에 서거나 카메라에 너무 붙은 다른 선수 수 */
function blockers(match, scorer, cx, cz, tx, tz) {
  const dx = tx - cx, dz = tz - cz;
  const len2 = dx * dx + dz * dz || 1;
  let n = 0;
  for (const p of (match && match.players) || []) {
    if (!p || p.id === scorer || p.state === 'out') continue;
    const near = (p.x - cx) * (p.x - cx) + (p.z - cz) * (p.z - cz);
    if (near < 1.6 * 1.6) { n += 1; continue; }
    const t = ((p.x - cx) * dx + (p.z - cz) * dz) / len2;
    if (t <= 0 || t >= 0.92) continue;
    const hx = cx + dx * t - p.x, hz = cz + dz * t - p.z;
    if (hx * hx + hz * hz < 0.8 * 0.8) n += 1;
  }
  return n;
}

/** 골망 카메라의 구석(z): 공의 반대쪽을 기본으로, 골문 앞에 선(누운) 선수가 카메라에 너무 붙는 쪽은 피한다 */
function netCornerZ(match, side, ballZ) {
  const F = BALANCE.field;
  const off = (F.goal.halfWidth ?? 2.75) * 0.45;
  const pref = -(Math.sign(ballZ) || 1) * off;
  const camX = (Math.sign(side) || 1) * (F.halfLength + F.goal.depth - 0.35);
  const clearance = (z) => {
    let d = Infinity;
    for (const p of (match && match.players) || []) {
      if (!p || p.state === 'out') continue;
      d = Math.min(d, Math.hypot(p.x - camX, p.z - z));
    }
    return d;
  };
  const a = clearance(pref), b = clearance(-pref);
  return a >= 3.2 || a >= b ? pref : -pref;
}
