// src/gfx/camera.js — 카메라 감독 (ARCHITECTURE 12.5 · 20.10절, GDD 12). 담당 gfx-camera.
// 기본은 추적 시점(camera/follow.js): 설정 cameraView 의 diagonal(대각, 기본) · broadcast(중계) · close(가까이) — BALANCE.camera.views.
// 경기 중에 시점을 바꾸면(bus 'settings' 의 cameraView) viewBlendSec 에 걸쳐 섞는다. ?camview= 는 개발 · 시험용 덮개.
// 사건으로 연출 샷(camera/shots.js)으로 갈아타고, 끝나면 returnTicks 에 걸쳐 지금 고른 추적 시점으로 돌아온다.
// 연출 샷은 실제 시간(frame.dt)으로 흐른다. 흔들림(camera/shake.js)은 마지막에 얹는다. ctx.stage.camera 를 몬다.

import * as THREE from './three.js';
import { BALANCE } from '../data/index.js';
import { createFollow, VIEW_IDS, viewId, DEFAULT_VIEW } from './camera/follow.js';
import { createShake } from './camera/shake.js';
import { SHOTS, CAMERAS, EXTRA_SHOTS, debugPose, clampCamera, smooth01 } from './camera/shots.js';
import { SpecialDirector, dirXZ } from './camera/director.js';

export { SHOTS, CAMERAS };
/** 고를 수 있는 추적 시점 id (설정 열쇠 cameraView 의 값) */
export const VIEWS = VIEW_IDS;

const CAM = BALANCE.camera;
export const MODES = Object.freeze(['broadcast', 'top', 'side', 'goal0', 'goal1', 'free', 'fixed']);
const TICK = 1 / 60;
const BLEND_IN = CAM.special.dollyTicks * TICK;
const BLEND_OUT = CAM.special.returnTicks * TICK;
const LOOK_LEAD = 1.6;                  // 섞을 때 보는 점은 자리보다 이만큼 빨리
// 섞기 첫 프레임에 보는 방향이 이보다 크게 돌아서면(cos) 섞지 않고 바로 끊는다. 자리 · 보는 점을 따로 lerp 하면 둘이 엇갈려
// 지나가며 카메라가 몇 프레임 하늘을 본다 — 예: 필살 슛의 low 샷(공을 마주 봄) → chase(공 뒤에서 앞을 봄).
// 연출 샷에서 공 쫓기(chase) · 중계로 떠날 때만 끊는다. 연출 샷으로 들어갈 때는 그대로 섞는다 (보는 점이 먼저 와서 공을
// 화면에 두는 섞기 — camlab 의 검사).
const REVERSE_CUT_COS = -0.3;
// 공 쫓기(chase)로 떠날 때는 90° 만 돌아서도 끊는다: low 샷(시전자 앞 2.6 m, 0.35 m 높이에서 올려다봄) → chase 가 94–100° 로
// 위 값에 걸리지 않아 섞였고, 섞는 동안 카메라가 시전자 몸 곁을 지나며 하늘만 보았다(great_wave 의 임팩트 + 7틱).
const CHASE_CUT_COS = 0;
const GOAL_NET_SEC = (BALANCE.match && BALANCE.match.goal ? BALANCE.match.goal.netCamTicks : 40) * TICK;

function lerpN(a, b, t) { return a + (b - a) * t; }

/** 두 자세의 보는 방향(look − pos)이 REVERSE_CUT_COS 보다 크게 돌아서는가 */
function reverses(a, b, cosLimit = REVERSE_CUT_COS) {
  const ax = a.look.x - a.pos.x, ay = a.look.y - a.pos.y, az = a.look.z - a.pos.z;
  const bx = b.look.x - b.pos.x, by = b.look.y - b.pos.y, bz = b.look.z - b.pos.z;
  const la = Math.hypot(ax, ay, az), lb = Math.hypot(bx, by, bz);
  if (la < 1e-6 || lb < 1e-6) return false;
  return (ax * bx + ay * by + az * bz) / (la * lb) < cosLimit;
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
    this.view = DEFAULT_VIEW;                 // 추적 시점 (BALANCE.camera.views 의 id)
    this._follow = createFollow(this.view);
    this._fopts = { preset: 0, aspect: 16 / 9, caster: -1, casterWeight: CAM.special.casterWeight, casterDistance: CAM.special.casterDistance };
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
    this._dir = new SpecialDirector(this);    // 필살기 · 격돌 샷 고르기 (camera/director.js)
    this._kick = null;                        // { deg, inSec, outSec, t } — 시야각 차기 (shock 임팩트)
    this._match = null;
    this._time = 0;
    this._tmp = new THREE.Vector3();
    this._tmp2 = new THREE.Vector3();
    this._scr = { x: 0, y: 0 };
    this._offs = [];
    this._readSettings();
    this._wire();
    this._follow.snap(null, this._followOpts());
    this._pose.fov = this._want.fov = this._from.fov = this._follow.fov;
    this._writeCamera(this._follow.pos, this._follow.look, this._follow.fov, 0);
  }

  // ── 설정 · 디버그 ──────────────────────────────────────────────────────

  _readSettings() {
    const p = this.ctx.params || {};
    if (p.cam && MODES.includes(p.cam)) this.setMode(p.cam, p.camArg || null);
    const s = this.ctx.settings;
    if (s && s.camera) this.setPreset(s.camera);
    // ?camview= (개발 · 시험) → 설정 cameraView → BALANCE.modes.options.cameraView
    this.setView(p.camview || (s && s.cameraView) || DEFAULT_VIEW, false);
  }

  _wire() {
    const bus = this.ctx.bus;
    if (!bus) return;
    this._offs.push(bus.on('settings', (ev) => {
      if (!ev) return;
      if (ev.key === 'camera') this.setPreset(ev.value);
      else if (ev.key === 'cameraView') this.setView(ev.value);
    }));
  }

  setPreset(name) { this._preset = (CAM.presets && CAM.presets[name]) || 0; }

  /** 추적 시점을 바꾼다 ('diagonal'|'broadcast'|'close', 모르면 기본). blend 가 참이면 viewBlendSec 에 걸쳐 섞는다 */
  setView(name, blend = true) {
    const id = viewId(name);
    if (id === this.view) return;
    this.view = id;
    this._follow.setView(id, blend ? (CAM.viewBlendSec ?? 0.5) : 0);
  }

  setMode(mode, arg) {
    this.mode = MODES.includes(mode) ? mode : 'broadcast';
    this.modeArg = arg || null;
    this._cur = null;
    this._queue.length = 0;
    this.shot = this.mode === 'broadcast' ? 'broadcast' : this.mode;
  }

  /** opts.freq = 떨림 주파수 배율 (crack 임팩트의 묵직한 흔들림은 0.5 — 20.9절) */
  shake(amp, seconds, at, opts) {
    const dist = at ? this._tmp.set(at.x || 0, at.y || 0, at.z || 0).distanceTo(this.target) : 0;
    this._shake.add(amp, seconds, dist, opts && opts.freq > 0 ? opts.freq : 1);
  }

  /** 시야각을 deg 만큼 inSec 에 넣고 outSec 에 되돌린다 (shock 임팩트 −4° · 0.1초 · 0.3초 — 20.9절). 실제 시간으로 흐른다 */
  fovKick(deg, inSec = 0.1, outSec = 0.3) {
    if (!Number.isFinite(deg) || !deg) return;
    this._kick = { deg, inSec: Math.max(1e-3, inSec), outSec: Math.max(1e-3, outSec), t: 0 };
  }

  // ── 샷 ────────────────────────────────────────────────────────────────

  /** 추적의 매개 (한 객체를 고쳐 쓴다 — 프레임마다 만들지 않는다) */
  _followOpts() {
    const st = this.ctx.stage;
    const o = this._fopts;
    o.aspect = st && st.size ? st.size.w / Math.max(1, st.size.h) : this.camera.aspect;
    o.preset = this._preset;
    o.caster = this._pulled ? this._pulled.caster : -1;
    return o;
  }

  _snapshot() {
    this._from.pos.copy(this._pose.pos);
    this._from.look.copy(this._pose.look);
    this._from.fov = this._pose.fov;
    this._from.roll = this._pose.roll;
    this._from.shot = this.shot;              // 떠나는 샷 (REVERSE_CUT_COS 는 연출 샷에서 떠날 때만)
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

  /** 20.10절의 장면 값 (camera/director.js) */
  _scene(match, by, tx, tz, launch) { return this._dir.scene(match, by, tx, tz, launch); }

  /** 실험실용: 샷을 직접 건다. opts = { by, seconds, tx, tz } */
  cut(shot, opts = {}) {
    const m = this._match || this.ctx.match;
    if (shot === 'broadcast') { this._return(); return true; }
    if (shot === 'perfectDodge') { this._startDodge(opts.seconds || 1.2); return true; }
    if (!m) return false;
    const by = opts.by ?? this._defaultActor(m);
    const s = this._scene(m, by, opts.tx, opts.tz, opts.launch);
    const dur = opts.seconds || 2;
    if (shot === 'gkClash' || shot === 'clash') {
      const gk = opts.gk ?? this._enemyKeeper(m, by);
      const b = m.ball || { x: 0, z: 0 };
      const cs = this._dir.clashScene(m, { gk, x: opts.x ?? b.x, z: opts.z ?? b.z });
      this._start(shot, EXTRA_SHOTS[shot], cs, dur, { by: gk, roll: (CAM.clash.dutchDeg * Math.PI) / 180 });
      return true;
    }
    if (SHOTS[shot]) { this._start(shot, SHOTS[shot], s, dur, { by }); return true; }
    if (shot === 'chase') { this._startChase(m, by, dur); return true; }
    if (shot === 'goalOrbit') { s.angle0 = Math.atan2(this._pose.pos.x - s.C.x, this._pose.pos.z - s.C.z); }
    if (shot === 'goalNet') s.C.x = opts.side ?? (m.ball.x >= 0 ? 1 : -1);
    if (EXTRA_SHOTS[shot]) { this._start(shot, EXTRA_SHOTS[shot], s, dur, { by, roll: shot === 'clash' ? (CAM.clash.dutchDeg * Math.PI) / 180 : 0 }); return true; }
    return false;
  }

  /** by 의 상대 팀 골키퍼 (없으면 0번 팀의 골키퍼) */
  _enemyKeeper(m, by) {
    const p = m.players && m.players[by];
    const team = p ? 1 - p.team : 1;
    const gk = (m.players || []).find((q) => q.team === team && q.role === 'GK');
    return gk ? gk.id : by;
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

  _onSpecial(ev, match) { this._dir.onSpecial(ev, match); }

  _onClash(ev, match) { this._dir.onClash(ev, match); }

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
    this._dir.reset();
    this._kick = null;
    this._shake.reset();
    this._blend.t = 1;
    this.shot = this.mode === 'broadcast' ? 'broadcast' : this.mode;
    this._follow.snap(match, this._followOpts());
    this._pose.pos.copy(this._follow.pos);
    this._pose.look.copy(this._follow.look);
    this._pose.fov = this._follow.fov;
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
    this._applyKick(dt);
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
      want.fov = this._follow.fov;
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
    if (b.t === 0 && b.dur > 0 && this._from.shot && this._from.shot !== 'broadcast' && (!this._cur || this._cur.name === 'chase') && reverses(this._from, w, this._cur ? CHASE_CUT_COS : REVERSE_CUT_COS)) b.t = 1;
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

  _applyKick(dt) {
    const k = this._kick;
    if (!k) return;
    k.t += dt;
    let e;
    if (k.t < k.inSec) e = smooth01(k.t / k.inSec);
    else if (k.t < k.inSec + k.outSec) e = 1 - smooth01((k.t - k.inSec) / k.outSec);
    else { this._kick = null; return; }
    this._pose.fov = Math.max(10, this._pose.fov + k.deg * e);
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
    this._kick = null;
    this._dir.reset();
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
