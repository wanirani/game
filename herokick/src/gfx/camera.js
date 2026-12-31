// src/gfx/camera.js — 카메라 감독 (ARCHITECTURE 12.5 · 20.10절, GDD 12). 담당 gfx-camera.
//# allFunctionsCalledOnLoad
// 기본은 추적 시점(camera/follow.js): 설정 cameraView 의 diagonal(대각, 기본) · broadcast(중계) · close(가까이) — BALANCE.camera.views.
// 경기 중에 시점을 바꾸면(bus 'settings' 의 cameraView) viewBlendSec 에 걸쳐 섞는다. ?camview= 는 개발 · 시험용 덮개.
// 사건으로 연출 샷(camera/shots.js)으로 갈아타고, 끝나면 returnTicks 에 걸쳐 지금 고른 추적 시점으로 돌아온다.
// 연출 샷은 실제 시간(frame.dt)으로 흐른다. 흔들림(camera/shake.js)은 마지막에 얹는다. ctx.stage.camera 를 몬다.

import * as THREE from './three.js';
import { BALANCE } from '../data/index.js';
import { createFollow, VIEW_IDS, viewId, DEFAULT_VIEW } from './camera/follow.js';
import { createShake, tierFalloff, SHAKE_REF_PX_PER_M } from './camera/shake.js';
import { SHOTS, CAMERAS, EXTRA_SHOTS, INTRO_WAYS, debugPose, clampCamera, smooth01 } from './camera/shots.js';
import { SpecialDirector, dirXZ } from './camera/director.js';
import { FLIGHT_CAM, PERFECT_PULL } from './flightlook.js';
import { again } from '../core/retry.js';
import { calmMode } from '../core/calm.js';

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
/** 공 쪽으로 돌아서는 샷: 떠나는 샷과 90° 넘게 돌아서면 섞지 않고 끊는다 */
const TURN_SHOTS = Object.freeze({ chase: true, flight: true });
const GOAL_SHOTS = Object.freeze({ goalWatch: true, goalNet: true, goalFollow: true, goalCeleb: true, goalOrbit: true, replay: true });
const SAVE_PULL = (BALANCE.feel.saveLook && BALANCE.feel.saveLook.pull) || { k: 0.2, ticks: 30 };
// ── 타격감의 카메라 값 (FEEL_SPEC F-07 · BALANCE.feel) ──
const FEEL = BALANCE.feel || {};
const ZOOM_CAP = FEEL.zoomCapDeg > 0 ? FEEL.zoomCapDeg : 6;                 // 겹친 줌 펀치의 상한 (°)
const ZOOM_MIN_SEC = (FEEL.zoomMinFrames > 0 ? FEEL.zoomMinFrames : 10) * TICK;   // 줌 펀치 하나의 가장 짧은 길이
const FOV_BLEND_MIN = ZOOM_MIN_SEC;                                          // 샷이 바뀔 때 시야각은 적어도 이만큼에 걸쳐 섞는다 (R7)
const FOV_REV = FEEL.fovReversals || { windowSec: 2, max: 2 };               // 이 시간 안의 FOV 방향 바뀜 상한 (격돌 제외)
const RESULT_SHAKE = 6;                                                      // 필살 슛의 결과를 보여 주는 동안 흔들림의 상한 (화면 px)
const FLY_SHAKE = { px: 16, ticks: 9, rest: 2 };                                // 비행: 찬 순간의 떨림은 ticks 틱 안에 rest px 로 가라앉는다 (떨리는 화면에서는 눈이 공을 놓친다)
const FOV_EPS = 0.01;                                                        // 이보다 작은 한 프레임 변화는 움직임으로 치지 않는다
const CLASH_SHOTS = Object.freeze({ gkClash: true, clash: true });              // 격돌 샷은 시야각 예산을 남김없이 쓴다 (그 순간이 주인)
const ZOOM_WAIT_CAP = 0.5;                                                   // 돌아올 예산을 기다리며 머무는 줌(격돌)의 가장 긴 머묾 (초)
const RECOIL_SCALE = 0.75;                                                   // 방향 바뀜 예산 때문에 뒤집어 거는 줌(넓히는 반동)의 세기
const KICK_IN = FEEL.kickInSec > 0 ? FEEL.kickInSec : 0.03;
const KICK_OUT = FEEL.kickReturnSec > 0 ? FEEL.kickReturnSec : 0.15;
const ZOOM_SLOTS = 3;
const FLIP_RING = 8;
const PULL_IN = 0.14;                                                        // 당김(pull)이 다 들어가는 몫 — 나머지 동안 돌아온다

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
    this._size = 'normal';
    this._refit = false;                      // 시점 · 거리를 방금 바꿨다: 멈춘 경기 뒤에서도 새 자리로 옮겨 보여 준다 (sync)
    this.view = DEFAULT_VIEW;                 // 추적 시점 (BALANCE.camera.views 의 id)
    this._follow = createFollow(this.view);
    this._fopts = { preset: 0, size: 'normal', aspect: 16 / 9, caster: -1, casterWeight: CAM.special.casterWeight, casterDistance: CAM.special.casterDistance };
    this._shake = createShake();
    this._shakeOut = { x: 0, y: 0, roll: 0, amp: 0, px: 0 };
    this._pose = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: CAM.fovDeg, roll: 0 };
    this._want = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: CAM.fovDeg, roll: 0 };
    this._from = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: CAM.fovDeg, roll: 0, shot: '' };
    this._blend = { t: 1, dur: 0, lead: LOOK_LEAD };
    this._cur = null;                         // { name, fn, s, t, dur, hold, roll, check, by }
    this._stickYaw = 0;                       // 카메라 기준 스틱의 요 — 마지막 따라가기 요 (FOOTBALL2 8.1, stickYaw)
    this._queue = [];
    this._pulled = null;                      // { caster, left } — 돌파 · 수비의 당긴 중계
    this._dodge = null;                       // { t, inSec, hold, out }
    this._pull = { on: false, x: 0, z: 0, k: 0, t: 0, dur: 0 };   // 보는 점을 한쪽으로 당김 (선방 — F-08)
    this._dir = new SpecialDirector(this);    // 필살기 · 격돌 샷 고르기 (camera/director.js)
    this._zooms = [];                         // 줌 펀치 칸 { on, deg, inSec, hold, outSec, t, out, wait } — 겹치면 큰 쪽 (F-07)
    for (let i = 0; i < ZOOM_SLOTS; i++) this._zooms.push({ on: false, deg: 0, from: 0, inSec: 0.05, hold: 0, outSec: 0.2, t: 0, out: -1, wait: false, ride: false });
    this._ck = { on: false, px: 0, sx: 0, sy: -1, t: 0, x: 0, y: 0 };   // 카메라 킥 (화면 px, 화면 방향)
    this._mPerPx = 1 / SHAKE_REF_PX_PER_M;    // 지금 보는 점에서 화면 1px(720p 기준)이 몇 m 인가
    this._goalSeq = null;                     // camera/goalseq.js (load 에서 받는다)
    this._wayMod = null;                      // camera/way.js — 필살 슛의 카메라 (load 에서 받는다)
    this._fovBase = CAM.fovDeg;               // 줌 펀치 · 회피 좁힘을 얹기 전의 시야각
    this._fb = { from: CAM.fovDeg, t: 1, dur: FOV_BLEND_MIN };   // 시야각만의 섞기 (자리가 끊겨도 10f 이상)
    this._fovPrev = CAM.fovDeg;
    this._fovDir = 0;                         // 마지막으로 움직인 방향 (−1 좁아짐 · +1 넓어짐)
    this._flips = new Float64Array(FLIP_RING).fill(-1e9);   // FOV 방향이 바뀐 시각들 (R7 예산)
    this._flipAt = 0;
    this._match = null;
    this._time = 0;
    this._goalOut = -9;                       // 골 장면이 끝난 시각
    this._fovCut = false;
    this._fovHeld = false;                    // 줌이 풀리는 동안 시야각이 비행을 기다리는 중 (_applyZoom)
    this.goalPlan = null;                     // 이번 골의 자리 (camera/goalseq.js → gfx/goalview.js)
    this._tmp = new THREE.Vector3();
    this._tmp2 = new THREE.Vector3();
    this._scr = { x: 0, y: 0 };
    this._offs = [];
    this._readSettings();
    this._wire();
    this._follow.snap(null, this._followOpts());
    this._pose.fov = this._want.fov = this._from.fov = this._fovBase = this._fovPrev = this._follow.fov;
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

  /** 카메라 거리 (설정 camera): 'near'|'normal'|'far'. 담기 시점은 frame.zoom · frame.least 의 이 이름을 읽고, frame 이 없는 시점은 presets(m)를 더한다 */
  setPreset(name) {
    const size = CAM.presets && name in CAM.presets ? name : 'normal', was = this._size;
    this._size = size;
    this._preset = (CAM.presets && CAM.presets[size]) || 0;
    if (size !== was) { this._follow.resize(CAM.viewBlendSec ?? 0.5); this._refit = true; }
  }

  /** 추적 시점을 바꾼다 ('diagonal'|'broadcast'|'close', 모르면 기본). blend 가 참이면 viewBlendSec 에 걸쳐 섞는다 */
  setView(name, blend = true) {
    const id = viewId(name);
    if (id === this.view) return;
    this.view = id;
    this._follow.setView(id, blend ? (CAM.viewBlendSec ?? 0.5) : 0);
    this._refit = blend;
  }

  setMode(mode, arg) {
    this.mode = MODES.includes(mode) ? mode : 'broadcast';
    this.modeArg = arg || null;
    this._cur = null;
    this._queue.length = 0;
    this.shot = this.mode === 'broadcast' ? 'broadcast' : this.mode;
  }

  /** 옛 흔들림 (진폭 m). 대각 시점의 px/m 로 화면 px 로 바꿔 건다 — 새 코드는 shakePx 를 쓴다.
   *  opts.freq = 떨림 주파수 배율 (crack 임팩트의 묵직한 흔들림은 0.5 — 20.9절), opts.tier = 거리 감쇠 등급 (기본 'B') */
  shake(amp, seconds, at, opts) {
    this.shakePx((amp || 0) * SHAKE_REF_PX_PER_M, seconds, at, opts);
  }

  /** 흔들림을 화면 px(720p 기준)로 건다 (F-07). 시점 · 거리 · 연출 샷과 상관없이 같은 px 로 보인다.
   *  at = 사건 자리 (등급별 거리 감쇠: 보는 점에서 멀수록 C 는 0 까지, B 는 절반까지, A · S 는 그대로). opts = { tier, freq } */
  shakePx(px, seconds, at, opts) {
    if (!(px > 0)) return;
    const dist = at ? this._tmp.set(at.x || 0, at.y || 0, at.z || 0).distanceTo(this.target) : 0;
    px *= tierFalloff((opts && opts.tier) || 'B', dist);
    const W = this.way;
    if (W && W.res >= 0 && px > RESULT_SHAKE) px = RESULT_SHAKE;      // 한 방은 만남에서 이미 났다: 결과는 또렷하게
    this._shake.add(px, seconds, opts && opts.freq > 0 ? opts.freq : 1);
  }

  /** 카메라 킥 (F-07): 맞은 방향 (dx, dz)(월드 수평)으로 화면 px 만큼 밀었다가 kickReturnSec 에 돌아온다. 겹치면 큰 쪽 */
  kick(px, dx = 0, dz = 0) {
    if (!(px > 0)) return;
    if (this.way && this.way.res >= 0 && px > RESULT_SHAKE) px = RESULT_SHAKE;
    const k = this._ck;
    if (k.on && px < k.px * kickEnv(k.t)) return;
    // 월드 방향을 화면 방향으로: 오른쪽 r = f × ŷ, 위 u = r × f
    const p = this._pose;
    let fx = p.look.x - p.pos.x, fy = p.look.y - p.pos.y, fz = p.look.z - p.pos.z;
    const fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl; fy /= fl; fz /= fl;
    let rx = -fz, rz = fx;
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl; rz /= rl;
    const ux = -rz * fy, uz = rx * fy;                       // u = r × f 의 x · z 성분 (r.y = 0)
    let sx = dx * rx + dz * rz, sy = dx * ux + dz * uz;
    const sl = Math.hypot(sx, sy);
    if (sl < 0.2) { sx = 0; sy = -1; } else { sx /= sl; sy /= sl; }   // 카메라 쪽으로 맞은 타격은 아래로 눌러 준다
    k.on = true; k.px = px; k.sx = sx; k.sy = sy; k.t = 0;
  }

  /** 줌 펀치 (F-07): 시야각을 deg 만큼 inSec 에 넣고 outSec 에 되돌린다. 실제 시간으로 흐른다.
   *  겹치면 큰 쪽, 상한 ±ZOOM_CAP. opts.cine = 연출 샷 중에도 건다(필살 발동 · 격돌 · 골), opts.hold = 다 들어간 채 머무는 시간(초 — 골의 정지 내내),
   *  opts.free = 예산과 상관없이 건다(격돌) — 대신 돌아올 예산이 생길 때까지 들어간 채 머문다 (가장 길게 ZOOM_WAIT_CAP).
   *  opts.ride = 타고 가는 줌(내 슛): hold 동안 머물다가 fovRelease() 가 불리면 바로 돌아온다. opts.add = 머무는 줌 위에 더 들어간다(골 — 합은 ZOOM_CAP 까지).
   *  FOV 방향 바뀜은 fovReversals.windowSec 안에 max 번까지 (R7): 예산이 모자라면 반대로(넓히는 반동) 걸고, 그것도 안 되면 걸지 않는다.
   *  → 걸었으면 true */
  fovKick(deg, inSec = 0.1, outSec = 0.3, opts) {
    if (!Number.isFinite(deg) || !deg) return false;
    if (this._cur && !(opts && opts.cine)) return false;
    inSec = Math.max(1e-3, inSec);
    outSec = Math.max(1e-3, outSec, ZOOM_MIN_SEC - inSec);
    let sign = deg < 0 ? -1 : 1;
    let mag = Math.min(ZOOM_CAP, Math.abs(deg));
    // 같은 쪽으로 들어가는 중인 펀치가 있으면 그것을 키운다 (방향이 바뀌지 않는다)
    const hold = opts && opts.hold > 0 ? opts.hold : 0;
    const free = !!(opts && opts.free);
    let recoil = false;
    if (opts && opts.add) {
      let held = 0;                                           // 같은 쪽으로 들어가 머무는 가장 깊은 줌
      for (const z of this._zooms) if (z.on && z.out < 0 && z.t >= z.inSec && (z.deg < 0 ? -1 : 1) === sign && Math.abs(z.deg) > held) held = Math.abs(z.deg);
      mag = Math.min(ZOOM_CAP, mag + held);
    }
    for (let zI = 0, zS = this._zooms; zI < zS.length; zI++) { const z = zS[zI];
      if (!z.on || z.t >= z.inSec) continue;
      if ((z.deg < 0 ? -1 : 1) === sign) {
        if (mag > Math.abs(z.deg)) { z.deg = sign * mag; z.outSec = Math.max(z.outSec, outSec); }
        if (hold > z.hold) z.hold = hold;
        if (free) z.wait = true;
        if (opts && opts.ride) z.ride = true;
        return true;
      }
    }
    // 같은 쪽으로 다 들어가 머무는 펀치가 있으면 그 자리에서 이어 간다: 놓았다가 다시 들어가는 흔들림이 없다.
    // 더 깊으면 지금 깊이에서 더 들어가고, 얕으면 깊이는 그대로 두고 머묾과 돌아오는 길만 새 펀치의 것으로 바꾼다
    for (let zI = 0, zS = this._zooms; zI < zS.length; zI++) { const z = zS[zI];
      if (!z.on || z.out >= 0 || z.t < z.inSec || (z.deg < 0 ? -1 : 1) !== sign) continue;
      if (mag > Math.abs(z.deg) + 1e-3 && (free || this._fovDir !== -sign || this._flipsUsed(inSec) < FOV_REV.max)) {
        z.from = z.deg; z.deg = sign * mag; z.t = 0; z.inSec = inSec;
      } else z.t = z.inSec;
      z.hold = hold; z.outSec = outSec; z.wait = z.wait || free; z.ride = !!(opts && opts.ride);
      return true;
    }
    if (!free) {
      const used = this._flipsUsed(inSec);
      // 시작이 지금 방향과 반대면 시작에서 한 번, 돌아올 때 한 번. 같은 쪽으로 들어가 머무는 펀치가 있으면 돌아오는 길은 그것과 함께다 (더 들지 않는다)
      const cost = (s) => (this._fovDir === -s ? 1 : 0) + (this._pending(s) ? 0 : 1);
      if (used + cost(sign) > FOV_REV.max) {
        if (used + cost(-sign) > FOV_REV.max) return false;
        sign = -sign;
        mag *= RECOIL_SCALE;
        recoil = true;                                        // 반동은 머물지 않는다 (넓힌 채 서 있으면 어색하다)
      }
    }
    let slot = this._zooms[0];
    for (let zI = 0, zS = this._zooms; zI < zS.length; zI++) { const z = zS[zI]; if (!z.on) { slot = z; break; } if (z.t > slot.t) slot = z; }
    slot.on = true; slot.deg = sign * mag; slot.from = 0; slot.inSec = inSec; slot.hold = recoil ? 0 : hold; slot.outSec = outSec; slot.t = 0; slot.out = -1; slot.wait = free;
    slot.ride = !recoil && !!(opts && opts.ride);
    return true;
  }

  /** 타고 가던 줌(내 슛의 줌)을 놓는다: 공의 결과가 났거나 슛이 끝났다 → 지금부터 돌아온다 */
  fovRelease() {
    for (const z of this._zooms) if (z.on && z.ride && z.out < 0) { z.hold = 0; z.ride = false; }
  }

  /** sign 쪽으로 들어가 아직 돌아오지 않은 줌 펀치가 있는가 */
  _pending(sign) {
    for (const z of this._zooms) if (z.on && z.out < 0 && (z.deg < 0 ? -1 : 1) === sign) return true;
    return false;
  }

  /** lead 초 뒤를 기준으로 예산 창 안에 든 FOV 방향 바뀜 수 + 아직 돌아오지 않은 줌 펀치(쪽마다 돌아올 때 한 번 바뀐다) */
  _flipsUsed(lead = 0) {
    const from = this._time + lead - FOV_REV.windowSec;
    let used = 0;
    for (let i = 0; i < FLIP_RING; i++) if (this._flips[i] > from) used += 1;
    return used + (this._pending(-1) ? 1 : 0) + (this._pending(1) ? 1 : 0);
  }

  // ── 샷 ────────────────────────────────────────────────────────────────

  /** 추적의 매개 (한 객체를 고쳐 쓴다 — 프레임마다 만들지 않는다) */
  _followOpts() {
    const st = this.ctx.stage;
    const o = this._fopts;
    o.aspect = st && st.size ? st.size.w / Math.max(1, st.size.h) : this.camera.aspect;
    o.preset = this._preset; o.size = this._size;
    o.caster = this._pulled ? this._pulled.caster : -1;
    o.tall = this._pulled ? this._pulled.tall || 0 : 0;
    const tp = this.ctx.ui && this.ctx.ui.touch;
    o.corner = tp && tp.visible && typeof tp.corner === 'function' ? tp.corner() : null;    // 터치 단추의 자리 (follow.js clearCorner)
    return o;
  }

  _snapshot() {
    this._from.pos.copy(this._pose.pos);
    this._from.look.copy(this._pose.look);
    this._from.fov = this._fovBase;
    this._fb.from = this._fovBase;            // 시야각은 자리와 따로, 10f 이상에 걸쳐 섞는다 (F-02 · R7)
    this._fb.t = 0;
    this._from.roll = this._pose.roll;
    this._from.shot = this.shot;              // 떠나는 샷 (REVERSE_CUT_COS 는 연출 샷에서 떠날 때만)
  }

  /** 샷을 건다. fn(k, s, pos, look) → fov */
  _start(name, fn, s, dur, opts = {}) {
    this._snapshot();
    this._blend.t = 0;
    this._blend.dur = opts.blend ?? BLEND_IN;
    this._fb.dur = Math.max(FOV_BLEND_MIN, this._blend.dur);
    if (opts.fovKeep) { this._fb.t = 1; this._fovCut = true; }        // 시야각도 함께 끊는다 (겹쳐 넘기는 그림 아래 — 섞으면 넘어가는 동안 확대가 보인다)
    this._blend.lead = opts.lead ?? LOOK_LEAD;
    this._cur = { name, fn, s, t: 0, dur: Math.max(0.05, dur), hold: opts.hold ?? 0, roll: opts.roll || 0, check: !!opts.check, by: opts.by ?? -1, endless: !!opts.endless, until: opts.until || null };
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
    this._blend.lead = LOOK_LEAD;
    this._fb.dur = Math.max(FOV_BLEND_MIN, blend);
    this.shot = 'broadcast';
  }

  /** 지금 자세를 dur 동안 그대로 (release 의 6 프레임 멈춤) */
  _hold(dur) {
    const pos = this._pose.pos.clone(), look = this._pose.look.clone(), fov = this._fovBase, roll = this._pose.roll;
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
    if (shot === 'flight') {
      const p = m.players[by], fs = p ? this._dir.flightScene(m, by, opts.x ?? p.x, opts.z ?? p.z) : null;
      if (fs) this._start('flight', EXTRA_SHOTS.flight, fs, dur, { by });
      return !!fs;
    }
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
      case 'flight': this._dir.onFlight(ev, match); break;
      case 'duel': this._dir.onDuel(ev, match); break;
      case 'kick': if (ev.cls === 'kick_perfect' && ev.kind === 'shot') this._perfectPull(ev, match); break;
      case 'goal': this._onGoal(ev, match); break;
      case 'perfectDodge': this._startDodge(Math.max(0.6, ((ev.ticks || 36) * TICK) / 0.3)); break;
      case 'phase': this._onPhase(ev, match); break;
      default: break;
    }
  }

  _onSpecial(ev, match) { this._dir.onSpecial(ev, match); }

  _onClash(ev, match) { this._dir.onClash(ev, match); }

  /** 골 장면 (보던 쪽에서 골 보기 → 넣은 선수)은 camera/goalseq.js — 경기 장면의 load 에서 받는다. 아직 없으면 넣은 선수 둘레를 돈다 */
  _onGoal(ev, match) {
    this._pulled = null;
    this._pull.on = false;
    if (this._goalSeq) { this._goalSeq.onGoal(this, ev, match); return; }
    const sc = this._playerPos(match, ev.scorer, new THREE.Vector3());
    this._start('goalOrbit', EXTRA_SHOTS.goalOrbit, { C: sc, angle0: orbitStartAngle(match, sc, ev.scorer) }, CAM.goal.orbitTicks * TICK, { blend: 0.5 });
    this.load();
  }

  /** 막 뒤에서 골 장면의 셈을 미리 해 본다: 첫 골의 순간이 가볍게 (camera/goalseq.js). 토막으로 나눠 돈다 */
  rehearse(match) { return this._goalSeq && this.mode === 'broadcast' && match && match.players && match.ball ? this._goalSeq.rehearse(this, match) : []; }

  /** 카메라 기준 스틱 (FOOTBALL2 8.1): 장치 스틱을 돌릴 요(라디안). 추적 시점의 요, 연출 샷 중에는 마지막 추적 요. scenes/match.js 가 읽는다 */
  stickYaw() { return this._stickYaw; }

  /** 다른 모듈(gfx/replay.js)이 카메라를 직접 놓는다: s = { pos, look, fov } 를 매 프레임 고쳐 쓴다. 끊어 들어간다 */
  drive(s, name = 'replay') {
    this._queue.length = 0;
    this._pulled = null;
    this._pull.on = false;
    this._start(name, EXTRA_SHOTS.driven, s, 1e6, { blend: 0, endless: true });
  }

  /** drive 를 놓는다 → 추적 시점 (blend 초, 0 = 끊기). match 를 주면 추적 카메라를 그 경기의 지금 자리로 바로 옮긴다 */
  undrive(blend = 0, match = null) {
    if (!this._cur || this._cur.fn !== EXTRA_SHOTS.driven) return;
    if (match) this._follow.snap(match, this._followOpts());
    this._return(blend);
    if (!(blend > 0)) this._blend.t = 1;
  }

  /** 보는 점을 (x, z) 쪽으로 k 만큼 당겼다가 ticks 틱에 돌아온다 (선방의 골키퍼 — F-08). 연출 샷 중에는 걸지 않는다 */
  pull(x, z, k = SAVE_PULL.k, ticks = SAVE_PULL.ticks) {
    if (this._cur || !(k > 0)) return;
    const q = this._pull;
    q.on = true; q.x = x; q.z = z; q.k = k; q.t = 0; q.dur = Math.max(4, ticks) * TICK;
  }

  /** 퍼펙트 슛 (PLAY3 2.6): 시점은 그대로 두고, 0.25초에 걸쳐 골문을 화면 폭의 8% 만큼 안으로 당긴다 */
  _perfectPull(ev, match) {
    const T = match && match.teams && match.teams[ev.team];
    if (!T) return;
    const P = PERFECT_PULL, gx = T.dir * BALANCE.field.halfLength, p = this._pose;
    const dist = Math.hypot(gx - p.look.x, p.look.z);
    if (dist < 1) return;
    const wide = 2 * p.pos.distanceTo(p.look) * Math.tan((p.fov * Math.PI) / 360) * this.camera.aspect;   // 보는 점의 거리에서 화면 폭 (m)
    this.pull(gx, 0, Math.min(0.6, (P.share * wide) / dist), (P.inSec / PULL_IN) / TICK);
  }

  /** 입장의 길: 도전 모드의 큰 경기장만 제 길이 있다. '번쩍임 줄이기' 를 켰으면 지금의 길 */
  _introWay() {
    const c = this.ctx.stage && this.ctx.stage.context, v = c && c.mode === 'career' ? c.venue : null;
    return (v && !calmMode(this.ctx) && INTRO_WAYS[v.tier]) || null;
  }

  _onPhase(ev, match) {
    const len = match && match.phaseLen > 0 ? match.phaseLen * TICK : 4;
    if (ev.phase === 'intro') { this._start('intro', EXTRA_SHOTS.intro, { path: this._introWay() }, len, { blend: 0 }); return; }
    if (ev.phase === 'halftime' || ev.phase === 'fulltime') {
      // 골 장면 바로 뒤(골든골 · 휘슬과 함께 들어간 골)는 겹쳐 넘기는 그림 아래에서 바로 선다 (gfx/replay.js). 섞으면 카메라가 골문과 사람을 뚫고 날아간다
      const cut = (this._cur && GOAL_SHOTS[this._cur.name]) || this._time - this._goalOut < 0.3;
      this._start('wide', EXTRA_SHOTS.wide, {}, len, { blend: cut ? 0 : 0.6, fovKeep: cut, endless: true });
      return;
    }
    if (ev.phase === 'kickoff' || ev.phase === 'play') {
      if (this._cur && (this._cur.name === 'intro' || this._cur.name === 'wide' || GOAL_SHOTS[this._cur.name])) {
        const cut = !!GOAL_SHOTS[this._cur.name];            // 골 장면에서는 끊어 돌아온다 (추적 카메라도 지금 자리로 바로) — 그 위에 겹쳐 넘기는 그림이 얹힌다
        if (cut) { this._goalOut = this._time; this._fovCut = true; }
        if (cut && match) this._follow.snap(match, this._followOpts());
        this._return(cut ? 0 : 0.6);
        if (cut) this._blend.t = 1;
      }
    }
  }

  // ── 생명 주기 ──────────────────────────────────────────────────────────

  async load() {
    // 골 연출의 카메라는 경기 장면에서 처음 받는다 (타이틀까지의 받기에 들지 않게)
    if (!this._goalSeq) { try { this._goalSeq = await again(() => import('./camera/goalseq.js')); } catch (e) { this._goalSeq = null; console.error('[camera] goalseq', e); } }
    if (!this._wayMod) { try { this._wayMod = await again(() => import('./camera/way.js')); } catch (e) { this._wayMod = null; console.error('[camera] way', e); } }
  }

  begin(match) {
    this._match = match;
    this._cur = null;
    this._queue.length = 0;
    this._pulled = null;
    this._dodge = null;
    this._pull.on = false;
    this._dir.reset();
    this._resetPunch();
    this._shake.reset();
    this._blend.t = 1;
    this.shot = this.mode === 'broadcast' ? 'broadcast' : this.mode;
    this._follow.snap(match, this._followOpts());
    this._pose.pos.copy(this._follow.pos);
    this._pose.look.copy(this._follow.look);
    this._pose.fov = this._fovBase = this._fovPrev = this._follow.fov;
    this._fb.t = 1;
  }

  /** 줌 펀치 · 카메라 킥 · FOV 방향 기록을 비운다 */
  _resetPunch() {
    for (const z of this._zooms) z.on = false;
    this._ck.on = false; this._ck.x = 0; this._ck.y = 0;
    this._fovDir = 0;
    this._flips.fill(-1e9);
  }

  resync(match) {
    this._match = match;
    this._cur = null;
    this._queue.length = 0;
    this._pulled = null;
    this._blend.t = 1;
    this.shot = this.mode === 'broadcast' ? 'broadcast' : this.mode;
    this._follow.snap(match, this._followOpts());
    // 도전 모드: 경기는 intro 단계로 태어나 phase 신호가 없다 → 구장을 훑는 입장 샷을 첫 틱에 여기서 튼다 (begin 다음에 늘 resync 가 온다)
    if (this.mode === 'broadcast' && match.phase === 'intro' && match.tick === 0 && match.cfg && match.cfg.options && match.cfg.options.mySlot !== undefined) this._onPhase({ phase: 'intro' }, match);
  }

  sync(match, alpha, frame) {
    this._match = match;
    const dt = frame && frame.dt >= 0 ? frame.dt : TICK;
    this._time += dt;
    // 일시정지 메뉴에서 시점이나 거리를 바꾸면 경기는 멈춘 채(dt 0) 카메라만 실제 시간으로 새 자리까지 간다
    this._follow.update(match, alpha, this._refit && frame && frame.paused ? frame.rawDt || 0 : dt, this._followOpts());
    if (this._refit && !this._follow.blending) this._refit = false;
    if (this._pulled) {
      const q = match && match.ball && match.ball.pass;
      this._pulled.left -= dt;
      if (this._pulled.left <= 0 || (q && q.from === this._pulled.caster)) this._pulled = null;      // 시전자가 패스했으면 바로 물러나 받을 동료를 보여 준다
    }
    const want = this._want;
    if (this.mode !== 'broadcast') {
      const b = match && match.ball ? match.ball : { x: 0, y: 0, z: 0 };
      want.fov = debugPose(this.mode, b, this.modeArg, want.pos, want.look, this._time);
      want.roll = 0;
    } else {
      this._stepShot(match, alpha, dt);
    }
    // 연출 샷(컷인 · 격돌 · 골 · 다시 보기)이 화면을 잡은 동안은 마지막 따라가기 요를 그대로 둔다 (스틱 방향이 휙 돌지 않게)
    if (this.mode === 'broadcast' && !this._cur) this._stickYaw = this._follow.stickYaw();
    this._applyBlend(dt);
    this._applyDodge(dt);
    this._applyZoom(dt);
    const W = this.way;
    if (W && W.ball) this._wayMod.glide(W, this._pose, W.ball, dt);
    // 보는 점에서 화면 1px(720p 기준)이 몇 m 인가 — 흔들림 · 킥을 화면 px 로 맞추는 잣대 (F-07)
    const p = this._pose;
    const mPerPx = (Math.max(1, p.pos.distanceTo(p.look)) * Math.tan((p.fov * Math.PI) / 360)) / 360;
    this._mPerPx = mPerPx;
    const sh = this._shake.sample(dt, this._shakeOut, mPerPx);
    if (W && W.age >= 0 && W.meet < 0 && W.res < 0) {
      const lim = Math.max(FLY_SHAKE.rest, FLY_SHAKE.px * (1 - W.age / FLY_SHAKE.ticks));
      if (sh.px > lim) { const q = lim / sh.px; sh.x *= q; sh.y *= q; sh.roll *= q; sh.amp *= q; sh.px = lim; }
    }
    this._stepKick(dt, mPerPx);
    this._writeCamera(p.pos, p.look, p.fov, p.roll, sh, this._ck);
    this._trackFov(p.fov);
    this.target.copy(p.look);
  }

  /** FOV 가 움직인 방향과 방향이 바뀐 시각을 적어 둔다 (줌 펀치의 예산 — fovKick) */
  _trackFov(fov) {
    const d = fov - this._fovPrev;
    this._fovPrev = fov;
    if (d < FOV_EPS && d > -FOV_EPS) return;
    const s = d > 0 ? 1 : -1;
    if (this._fovDir && s !== this._fovDir) { this._flips[this._flipAt] = this._time; this._flipAt = (this._flipAt + 1) % FLIP_RING; }
    this._fovDir = s;
  }

  _stepKick(dt, mPerPx) {
    const k = this._ck;
    if (!k.on) return;
    k.t += dt;
    const e = kickEnv(k.t);
    if (e <= 0) { k.on = false; k.x = 0; k.y = 0; return; }
    const m = k.px * mPerPx * e;
    k.x = k.sx * m; k.y = k.sy * m;
  }

  _stepShot(match, alpha, dt) {
    const want = this._want;
    let cur = this._cur;
    if (cur) {
      cur.t += dt;
      if (cur.until ? cur.until(match) : (cur.t >= cur.dur + cur.hold && !(cur.endless && !this._queue.length && cur.name !== 'chase'))) cur = this._advance(match);
    }
    if (cur && (cur.name === 'goalWatch' || cur.fn === SHOTS.low || cur.fn === SHOTS.orbit) && match && match.ball) {
      const b = match.ball;                                 // 골 보기는 그물로 들어가는 지금 공을, low · orbit 은 머리 위로 띄운 공을 따라간다
      cur.s.ball.set(lerpN(b.px ?? b.x, b.x, alpha), lerpN(b.py ?? b.y, b.y, alpha), lerpN(b.pz ?? b.z, b.z, alpha));
    }
    if (cur && cur.name === 'chase') {
      const b = match.ball;
      if (!b || !b.sp) { this._return(); cur = null; }
      else {
        cur.s.ball.set(lerpN(b.px ?? b.x, b.x, alpha), lerpN(b.py ?? b.y, b.y, alpha), lerpN(b.pz ?? b.z, b.z, alpha));
        if (Math.hypot(b.vx || 0, b.vz || 0) > 1) dirXZ(0, 0, b.vx, b.vz, cur.s.f);
      }
    }
    if (cur && cur.s && cur.s.way) cur = this._stepWay(cur, match, alpha, dt);
    else if (cur && cur.name === 'flight') cur = this._stepFlight(cur, match, alpha, dt);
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
      const q = this._pull;
      if (q.on) {
        // 선방: 보는 점과 자리를 함께 골키퍼 쪽으로 (각은 그대로) — 4f 에 들어가 남은 시간에 돌아온다
        q.t += dt;
        const u = q.t / q.dur;
        if (u >= 1) q.on = false;
        else {
          const e = u < PULL_IN ? smooth01(u / PULL_IN) : 1 - smooth01((u - PULL_IN) / (1 - PULL_IN));
          const ox = (q.x - want.look.x) * q.k * e, oz = (q.z - want.look.z) * q.k * e;
          want.look.x += ox; want.look.z += oz; want.pos.x += ox; want.pos.z += oz;
        }
      }
    } else if (this._pull.on) this._pull.on = false;
  }

  /** 필살 슛을 한 카메라로 보여 주는 중이면 그 장면 (age 발사 · meet 만남 · res 결과 뒤의 틱, −1 = 아직), 아니면 null */
  get way() { const c = this._cur; return c && c.s && c.s.way ? c.s : null; }

  /** 필살 슛의 카메라 하나 (camera/way.js): 결과를 다 보여 주거나(건너뛰거나) 공이 그냥 사라졌으면 경기 카메라로 돌아간다. 골은 골 장면이 이어받는다 */
  _stepWay(cur, match, alpha, dt) {
    const s = cur.s, b = match && match.ball, { WAY, stepWay } = this._wayMod;
    if (!b) return cur;
    const show = match.spx ? match.spx.show : null;          // 결과를 보여 주는 중인가 (sim 이 건너뛰면 바로 null 이 된다)
    if (show) s.shown = true;
    // 결과의 마지막 토막(resultBack)은 세계가 아직 느리다: 그동안 돌아와서, 제 속도로 흐를 때는 내 선수와 공이 벌써 제자리에 보인다
    const left = show ? show.until - match.simTick : 0;
    if (show && !match.cine && match.phase === 'play' && left <= BALANCE.special.flight.resultBack) { this._return(Math.max(0.2, left / 60)); return null; }
    if (!show && !match.cine && match.phase === 'play' && (s.shown || s.res > WAY.after)) { this._return(WAY.returnSec); return null; }
    if (s.age >= 0 && s.res < 0 && !b.sp && !match.clash) { s.gone += dt * 60; if (s.gone > WAY.lost) { this._return(WAY.returnSec); return null; } }
    s.aspect = this._fopts.aspect || 16 / 9;
    s.ball = s.ball || { x: 0, y: 0, z: 0 };
    // 그려진 공(chars 가 먼저 sync 한다)을 따른다: 만남의 판정 틱에 sim 의 공은 손 · 골문 쪽으로 한 번에 옮겨지지만 그림은 미끄러진다. sim 자리를 따르면 화면이 한 프레임에 돌아가 버린다
    const D = this.ctx.chars && this.ctx.chars.ball ? this.ctx.chars.ball.position : null, sm = D && !b.hidden && Math.abs(D.x - b.x) + Math.abs(D.y - b.y) + Math.abs(D.z - b.z) < 8;
    s.ball.x = sm ? D.x : lerpN(b.px ?? b.x, b.x, alpha); s.ball.y = sm ? D.y : lerpN(b.py ?? b.y, b.y, alpha); s.ball.z = sm ? D.z : lerpN(b.pz ?? b.z, b.z, alpha);
    s.run = !match.cine;                                      // 컷인이 걷혔다: 준비 동작이 보인다
    stepWay(s, s.ball, dt);
    return cur;
  }

  /** 고정 비행 카메라 (자동 점검의 샷 'flight' · 옛 자세): 자리는 그대로. 높이 뜬 공(드롭 · 사라짐)이 화면 위 15% 로 나가면 보는 점만 올린다.
   *  공이 막혀 죽으면 그 자리를 linger 틱 더 보여 주고 돌아온다 (격돌 · 골은 그 사건이 다음 샷을 건다) */
  _stepFlight(cur, match, alpha, dt) {
    const s = cur.s, b = match && match.ball;
    if (!b || !b.sp) {
      s.gone += dt * 60;
      if (s.gone > FLIGHT_CAM.linger) { this._return(); return null; }
      return cur;
    }
    if (!s.pos) return cur;
    const x = lerpN(b.px ?? b.x, b.x, alpha) - s.pos.x, y = lerpN(b.py ?? b.y, b.y, alpha) - s.pos.y, z = lerpN(b.pz ?? b.z, b.z, alpha) - s.pos.z;
    const lx = s.look.x - s.pos.x, lz = s.look.z - s.pos.z, L = Math.hypot(lx, lz) || 1;
    const fwd = (x * lx + z * lz) / L;                         // 보는 쪽으로의 거리
    let want = 0;
    if (fwd > 1) {
      // 보는 점을 h 만큼 올렸을 때 공의 화면 높이가 FLIGHT_CAM.top 이 되는 h: 카메라의 올려본 각 = 공의 각 − 여유 각
      const fov = s.fov || FLIGHT_CAM.fov, room = Math.atan(FLIGHT_CAM.top * Math.tan((fov * Math.PI) / 360));
      // 옆으로 크게 휘는 공: 화면 끝으로 가기 전에 화각을 그만큼 넓힌다 (한 번의 비행에서 다시 좁히지는 않는다)
      const asp = this._fopts.aspect || 1.6, wideT = Math.abs((x * lz - z * lx) / L) / fwd / (asp * FLIGHT_CAM.keepX), wideDeg = Math.min(FLIGHT_CAM.fovMax, (Math.atan(wideT) * 360) / Math.PI);
      if (s.fov && wideDeg > s.fov) s.fov += (wideDeg - s.fov) * (1 - Math.exp(-dt * 18));
      // 높이 뜬 공: 보는 점만 올리면 골문 아래가 화면 밖으로 나간다 → 둘이 함께 들 때까지 화각을 넓힌다
      if (s.fov && Math.atan2(y, fwd) - s.low > room + Math.atan(0.9 * Math.tan((fov * Math.PI) / 360))) s.fov = Math.min(FLIGHT_CAM.fovMax, s.fov + dt * 90);
      const need = Math.atan2(y, fwd) - room;
      const now = Math.atan2(s.look.y - s.pos.y, L);
      if (need > now) want = Math.tan(Math.min(0.9, need)) * L - (s.look.y - s.pos.y);
    }
    s.lift += (want - s.lift) * (1 - Math.exp((-dt * 60) / FLIGHT_CAM.liftEase * 3));
    return cur;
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
    if (b.t === 0 && b.dur > 0 && !(this._cur && this._cur.s && this._cur.s.way) && this._from.shot && this._from.shot !== 'broadcast' && (!this._cur || TURN_SHOTS[this._cur.name]) && reverses(this._from, w, this._cur ? CHASE_CUT_COS : REVERSE_CUT_COS)) b.t = 1;
    if (b.t < 1) {
      b.t = b.dur > 0 ? Math.min(1, b.t + dt / b.dur) : 1;
      const s = smooth01(b.t);
      p.pos.copy(this._from.pos).lerp(w.pos, s);
      p.look.copy(this._from.look).lerp(w.look, smooth01(Math.min(1, b.t * (b.lead ?? LOOK_LEAD))));   // 보는 점이 먼저 와서 공을 화면에 둔다
      p.roll = lerpN(this._from.roll, w.roll, s);
    } else {
      p.pos.copy(w.pos);
      p.look.copy(w.look);
      p.roll = w.roll;
    }
    // 시야각은 따로 섞는다: 자리가 끊겨(섞기 0 · 뒤집힘 끊기) 바로 넘어가도 FOV_BLEND_MIN(10f) 이상에 걸쳐 간다
    // 연출 샷이 이어지며 시야각이 넓혔다 좁혔다를 되풀이하지 않게: 방향을 바꿀 예산(fovReversals)이 없으면 지금 값에 머물고,
    // 예산이 풀리면 지금 값에서 다시 10f 이상에 걸쳐 간다 (R7).
    const fb = this._fb;
    const t2 = fb.t < 1 ? (fb.dur > 0 ? Math.min(1, fb.t + dt / fb.dur) : 1) : 1;
    const next = t2 < 1 ? lerpN(fb.from, w.fov, smooth01(t2)) : w.fov;
    const d = next - this._fovBase;
    // 연출 샷 중에는 한 번을 줌 펀치 몫으로 남긴다 (발동 · 격돌의 펀치가 샷 바꿈에 밀려 빠지지 않게)
    // 비행 카메라는 골문 전체가 들어오는 화각이라야 뜻이 있다 — 예산을 기다리지 않는다
    if (this._fovCut) {                                      // 겹쳐 넘기는 순간: 그림이 통째로 바뀌므로 움직임으로 세지 않는다
      this._fovCut = false;
      fb.t = 1; this._fovBase = this._fovPrev = p.fov = w.fov;
      return;
    }
    if ((d > FOV_EPS || d < -FOV_EPS) && !(this._cur && this._cur.name === 'flight') && this._fovDir && (d > 0 ? 1 : -1) !== this._fovDir && this._flipsUsed(0) + 1 > FOV_REV.max - (this._cur && !CLASH_SHOTS[this._cur.name] ? 1 : 0)) {
      fb.from = this._fovBase; fb.t = 0; fb.dur = Math.max(fb.dur, FOV_BLEND_MIN);
      p.fov = this._fovBase;
      return;
    }
    fb.t = t2;
    this._fovBase = next;
    p.fov = this._fovBase;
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

  /** 줌 펀치들을 한 프레임 굴려 시야각에 얹는다: 좁히는 쪽은 가장 깊은 것, 넓히는 쪽은 가장 큰 것 (1.3절: 겹치면 큰 쪽) */
  _applyZoom(dt) {
    let neg = 0, pos = 0;
    for (let zI = 0, zS = this._zooms; zI < zS.length; zI++) { const z = zS[zI];
      if (!z.on) continue;
      z.t += dt;
      let v;
      if (z.t < z.inSec) v = z.from + (z.deg - z.from) * smooth01(z.t / z.inSec);
      else {
        let e;
        if (z.out < 0) {
          // 다 들어갔다: hold 만큼 머물고, wait(격돌)이면 돌아올 예산이 생길 때까지 더 머문다
          const held = z.t - z.inSec;
          if (held >= z.hold && (!z.wait || held >= z.hold + ZOOM_WAIT_CAP || this._flipsUsed(0) <= FOV_REV.max)) z.out = z.t;
        }
        if (z.out < 0) e = 1;
        else if (z.t < z.out + z.outSec) e = 1 - smooth01((z.t - z.out) / z.outSec);
        else { z.on = false; continue; }
        v = z.deg * e;
      }
      if (v < neg) neg = v; else if (v > pos) pos = v;
    }
    const off = Math.max(-ZOOM_CAP, Math.min(ZOOM_CAP, neg + pos)), W = this.way;
    let fov = off ? Math.max(10, this._pose.fov + off) : this._pose.fov;
    // 필살 슛의 비행: 발사의 줌이 풀리는 동안 잠깐 넓어졌다가 비행이 다시 좁히지 않게, 비행의 시야각이 내려올 때까지 머문다 (R7)
    this._fovHeld = !!W && W.res < 0 && (off < 0 || (!off && this._fovHeld)) && this._fovDir < 0 && fov > this._fovPrev && W.fovW <= this._fovPrev;
    if (this._fovHeld) fov = this._fovPrev;
    this._pose.fov = fov;
  }

  _writeCamera(pos, look, fov, roll, sh, ck) {
    const cam = this.camera;
    cam.position.copy(pos);
    cam.up.set(0, 1, 0);
    cam.lookAt(look);
    const ox = (sh && sh.amp > 0 ? sh.x : 0) + (ck && ck.on ? ck.x : 0);
    const oy = (sh && sh.amp > 0 ? sh.y : 0) + (ck && ck.on ? ck.y : 0);
    if (ox || oy) {
      cam.translateX(ox);
      cam.translateY(oy);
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
    this._resetPunch();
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

/** 카메라 킥의 세기 곡선 (0…1): KICK_IN 에 들어가 KICK_OUT 에 돌아온다 */
function kickEnv(t) {
  if (t < KICK_IN) return t / KICK_IN;
  if (t < KICK_IN + KICK_OUT) return 1 - smooth01((t - KICK_IN) / KICK_OUT);
  return 0;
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
