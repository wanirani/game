// src/gfx/camera/follow.js — 추적 시점 (GDD 12.1 · ARCHITECTURE 12.5절). 담당 gfx-camera.
// 시점 셋(BALANCE.camera.views): diagonal(대각, 기본) · broadcast(중계, +Z 높은 곳에서 52°) · close(가까이).
// 목표점 = 공 0.65 + 조종 선수 0.35 + 공 속도 × 0.25 초(최대 4 m) — 셋 모두 같고, 시점마다 자르는 범위 · 내려다보는 각 ·
// 돌린 각(yaw) · 시야각 · 거리만 다르다. 대각 · 가까이는 +Z 쪽에서 사람 팀이 공격하는 쪽의 반대로 돌아 서서(사람 팀이 +X 로
// 공격하면 카메라가 −X 쪽) 선수가 서 있는 모습으로 보이고 앞쪽 경기도 보인다.
// 공이 화면 밖으로 나가지 않게: 목표 거리를 공(과 그 0.3 초 뒤 자리, 조종 선수)이 들어오는 만큼 늘리고(soft), 지금 자세에서
// 공이 가장자리를 넘으려 하면 그 프레임에 바로 민다(hard). 높이 뜬 공은 보는 점을 들어 올리고 더 내려다본다(lookLift —
// 크레인처럼 올라가 하늘 대신 공 아래의 경기장을 보여 준다).
// 공이 골라인 가까이 오면 목표점을 그 골 쪽으로 당기고(goalPull) 그 골문 가운데도 soft 로 담는다(fit.goal). 킥오프 대형을 맞추는
// 동안은 센터 스폿을 보고, 순간 이동한 공(킥오프 정렬 · 공 떨어뜨리기)은 따라가지 않고 끊는다.
// 시점을 바꾸면 viewBlendSec 에 걸쳐 각 · 시야각 · 거리를 섞는다. 자리 반감기 0.18 초 · 거리 반감기 0.35 초.
// 프레임마다 새 객체를 만들지 않는다.

import * as THREE from '../three.js';
import { BALANCE } from '../../data/index.js';
import { damp, clamp } from '../../core/math.js';

const C = BALANCE.camera;
const GOAL_X = BALANCE.field.halfLength;  // 골라인 x = ±22
const GOAL_MID_Y = BALANCE.field.goal.height / 2;
const WIDE_ASPECT = 16 / 9;
const DEG = Math.PI / 180;
const LIFT_HALF_LIFE = 0.25;            // 보는 점 들어 올림의 반감기 (튀는 공마다 화면이 출렁이지 않게)
const CTRL_Y = 0.9;                     // 조종 선수는 몸통 가운데를 잰다
const MIN_DIST = 4;
const CROSS = BALANCE.pass.cross.zone; // 크로스를 올리는 자리
const CORNER = BALANCE.feel.touchCorner; // 터치 단추 자리에서 비켜 서기 (balance_feel.js)
// 공이 한 번의 update 에서 이보다 멀리 옮겨지면 순간 이동(킥오프 정렬의 placeBall · 공 떨어뜨리기)으로 보고 따라가지 않고 끊는다.
// 진짜 공은 한 프레임에 최대 maxSpeed 60 m/s × 5틱(loop 의 maxSteps) = 5 m 를 간다. 끊지 않으면 hard 가 그 프레임에 거리를
// 4–18 m 한꺼번에 늘렸다가(화면이 툭 물러남) 반감기로 다시 당겼다.
const JUMP_M = 6.5;

const FALLBACK_VIEW = Object.freeze({
  pitchDeg: C.pitchDeg, yawDeg: 0, fovDeg: C.fovDeg,
  distance: C.distance, distanceNear: C.distanceNear, distanceFar: C.distanceFar, casterDistance: C.special.casterDistance, distanceMax: 48,
  heightStart: C.zoom.heightStart, perBallHeight: C.zoom.perBallHeight,
  clampX: { own: C.target.clampX, attack: C.target.clampX }, clampZ: { near: C.target.clampZ, far: C.target.clampZ },
  lookLift: null, fit: { leadSec: 0, ctrl: false, soft: null, hard: null },
});
const VIEWS = C.views || { broadcast: FALLBACK_VIEW };

/** 고를 수 있는 시점 id (설정 화면 · camlab 의 순서) */
export const VIEW_IDS = Object.freeze((C.viewOrder || Object.keys(VIEWS)).filter((id) => VIEWS[id]));
const OPT_VIEW = BALANCE.modes && BALANCE.modes.options ? BALANCE.modes.options.cameraView : null;
/** 설정이 없을 때의 시점 */
export const DEFAULT_VIEW = VIEWS[OPT_VIEW] ? OPT_VIEW : VIEW_IDS[0];

/** 이름 → 있는 시점 id (모르면 기본) */
export function viewId(name) { return typeof name === 'string' && VIEWS[name] ? name : DEFAULT_VIEW; }
/** 이름 → 시점 값 */
export function viewOf(name) { return VIEWS[viewId(name)]; }

/** 화면비가 16:9 보다 좁으면 가로로 보이는 폭을 지키려고 거리를 늘린다 (최대 1.35 배). 순수 함수 */
export function aspectFactor(aspect) {
  if (!(aspect > 0) || aspect >= WIDE_ASPECT) return 1;
  return Math.min(1.35, WIDE_ASPECT / aspect);
}

function lerpN(a, b, t) { return a + (b - a) * t; }

/** 공이 lookLift.from 보다 높은 만큼(hx, m) → 보는 점을 들어 올릴 높이 (m) */
function liftY(view, hx) { const L = view.lookLift; return L && hx > 0 ? Math.min(L.max, hx * L.k) : 0; }
/** hx → 더 내려다볼 각 (라디안). 카메라가 크레인처럼 올라가 높은 공 아래의 경기장을 계속 보여 준다 */
function liftPitch(view, hx) { const L = view.lookLift; return L && hx > 0 && L.pitchPerM ? Math.min(L.pitchMax || 0, hx * L.pitchPerM) * DEG : 0; }
function smooth01(k) { const t = k < 0 ? 0 : k > 1 ? 1 : k; return t * t * (3 - 2 * t); }

/** 사람이 조종하는 선수 (팀 0 이 먼저, 없으면 팀 1, 없으면 −1) */
export function controlledId(match) {
  const t = match && match.teams;
  if (!t) return -1;
  for (const team of t) if (team && team.ctrl >= 0 && team.human >= 0) return team.ctrl;
  return -1;
}

/**
 * 카메라가 등지는 공격 방향: 사람 팀이 공격하는 쪽의 부호, 사람이 없으면 팀 0 의 것. +1 = +X 로 공격.
 * 두 팀 모두 사람(2인 대전)이면 0 — 어느 한쪽 편을 들지 않게 돌리지 않고(yaw 0) 자르는 범위도 양쪽을 같게 한다.
 */
export function attackSign(match) {
  const t = match && match.teams;
  if (!t) return 1;
  let sign = 0, humans = 0;
  for (const team of t) {
    if (!team || !(team.human >= 0)) continue;
    humans += 1;
    if (humans === 1) sign = team.dir < 0 ? -1 : 1;
  }
  if (humans > 1) return 0;
  if (humans === 1) return sign;
  return t[0] && t[0].dir < 0 ? -1 : 1;
}

/** 킥오프 대형을 맞추는 동안(phase kickoff)은 공 대신 센터 스폿을 본다 — 골 뒤에 공은 아직 그물 안에 있고, 정렬이 끝나는 틱에
 *  센터로 순간 이동한다. 그동안 그물 속 공을 보고 있다가 끊는 대신 선수들이 대형으로 돌아오는 모습을 보여 준다 */
function kickoffSetup(match) { return !!match && match.phase === 'kickoff'; }

/**
 * 목표점과 원하는 거리. out = { x, z, ly, dist } 에 쓴다. 순수 함수 (match 를 읽기만)
 * opts = { preset: m, aspect, caster: id|-1, casterWeight, casterDistance, view: 시점 값(없으면 broadcast) }
 */
export function broadcastAim(match, alpha, opts, out) {
  return viewAim(match, alpha, opts, opts.view || VIEWS.broadcast || FALLBACK_VIEW, out);
}

/** 시점 view 의 목표점 · 공의 높이 초과(hx) · 보는 점 높이 · 거리 (soft fit 까지). out = { x, z, hx, ly, dist }. 순수 함수 */
export function viewAim(match, alpha, opts, view, out) {
  const T = C.target;
  const b = match.ball;
  const bx = lerpN(b.px ?? b.x, b.x, alpha), bz = lerpN(b.pz ?? b.z, b.z, alpha);
  const by = lerpN(b.py ?? (b.y || 0), b.y || 0, alpha);
  const setup = kickoffSetup(match);
  const id = setup ? -1 : controlledId(match);
  const p = id >= 0 ? match.players[id] : null;
  let tx = setup ? 0 : bx, tz = setup ? 0 : bz, px = 0, pz = 0, py = 0;
  if (p) {
    px = lerpN(p.px ?? p.x, p.x, alpha); pz = lerpN(p.pz ?? p.z, p.z, alpha); py = p.y || 0;
    tx = bx * T.ballWeight + px * T.playerWeight;
    tz = bz * T.ballWeight + pz * T.playerWeight;
  }
  const vx = setup ? 0 : b.vx || 0, vz = setup ? 0 : b.vz || 0, vy = setup ? 0 : b.vy || 0;
  let lx = vx * T.leadSec, lz = vz * T.leadSec;
  const ll = Math.hypot(lx, lz);
  if (ll > T.leadMax) { lx *= T.leadMax / ll; lz *= T.leadMax / ll; }
  tx += lx; tz += lz;
  const speed = Math.hypot(vx, vz);
  let dist = view.distance;
  if (p && Math.hypot(p.x - b.x, p.z - b.z) < C.zoom.nearWhenDist) dist = view.distanceNear;
  if (speed > C.zoom.farWhenBallSpeed) dist = view.distanceFar;
  const hs = view.heightStart ?? C.zoom.heightStart;
  if (!setup && by > hs) dist += (by - hs) * (view.perBallHeight ?? C.zoom.perBallHeight);
  const caster = opts.caster ?? -1;
  if (caster >= 0 && match.players[caster]) {
    const cp = match.players[caster];
    const w = opts.casterWeight ?? C.special.casterWeight;
    tx = lerpN(tx, cp.x, w);
    tz = lerpN(tz, cp.z, w);
    dist = view.casterDistance ?? opts.casterDistance ?? C.special.casterDistance;
  }
  const s = attackSign(match);
  const cx = view.clampX, cz = view.clampZ;
  const wide = Math.max(cx.own, cx.attack);
  const xLo = s > 0 ? -cx.own : s < 0 ? -cx.attack : -wide, xHi = s > 0 ? cx.attack : s < 0 ? cx.own : wide;
  out.x = clamp(tx, xLo, xHi);
  out.z = clamp(tz, -cz.far, cz.near);
  // goalPull: 공이 골라인에서 range m 안으로 들어오면 (자른 뒤의) 목표점을 그 골 쪽으로 x 만큼, 가운데(z 0) 쪽으로 z 만큼 당긴다.
  // 비스듬히 · 가까이 보는 시점에서 먼 쪽 측면으로 공격할 때 골문이 화면 오른쪽 끝(터치 단추 밑)으로 밀려나지 않게
  const gp = view.goalPull;
  if (gp && !setup) {
    const ax = Math.abs(bx), edge = GOAL_X - gp.range;
    if (ax > edge) {
      const k = smooth01((ax - edge) / gp.range);
      out.x += ((bx > 0 ? GOAL_X : -GOAL_X) - out.x) * (gp.x || 0) * k;
      out.z -= out.z * (gp.z || 0) * k;
    }
  }
  if (opts.corner && !setup && caster < 0) clearCorner(match, opts, view, s, (dist + (opts.preset || 0)) * aspectFactor(opts.aspect), out, bx, by, bz, p, px, py, pz);
  const L = view.lookLift;
  out.hx = !setup && L && by > L.from ? by - L.from : 0;
  out.ly = liftY(view, out.hx);
  out.dist = (dist + (opts.preset || 0)) * aspectFactor(opts.aspect);
  out.guard = !setup;                   // false 면 공을 화면에 두는 fit(soft · hard)을 쓰지 않는다 (킥오프 정렬)
  const fit = view.fit;
  if (fit && fit.soft && out.guard) {
    const pitch = view.pitchDeg * DEG + liftPitch(view, out.hx), yaw = s * (view.yawDeg || 0) * DEG, fov = view.fovDeg;
    const aspect = opts.aspect > 0 ? opts.aspect : WIDE_ASPECT;
    let need = fitDistance(out.x, out.ly, out.z, bx, by, bz, pitch, yaw, fov, aspect, fit.soft);
    // 앞 자리는 올라가는 공의 높이도 앞서 잰다 (직선 — 중력만큼 조금 넉넉하다). 높은 로빙에서 soft 가 늦어 hard 가 공을 화면 위
    // 끝에 붙여 끌고 가지 않게
    if (fit.leadSec > 0 && (speed > 1 || vy > 1)) {
      const t = fit.leadSec, ly = vy > 0 ? by + vy * t : by;
      need = Math.max(need, fitDistance(out.x, out.ly, out.z, bx + vx * t, ly, bz + vz * t, pitch, yaw, fov, aspect, fit.soft));
    }
    // 조종 선수는 공 가까이(ctrlRange)에 있을 때만 — 멀리 걷어 낸 공을 쫓을 때 찬 선수까지 담으려고 끝까지 물러나지 않게
    if (fit.ctrl && p && Math.hypot(px - bx, pz - bz) < (fit.ctrlRange || 16)) {
      need = Math.max(need, fitDistance(out.x, out.ly, out.z, px, py + CTRL_Y, pz, pitch, yaw, fov, aspect, fit.soft));
    }
    // 공이 골라인에서 fit.goal m 안이면 그 골문 가운데도 담는다 — 조종 선수가 멀리 있어 목표점이 끌려가도 지키는 골 · 노리는 골이 보이게.
    // 경계에서 3 m 에 걸쳐 들어오게 해 공이 경계를 오가도 목표 거리가 툭툭 바뀌지 않는다
    const gx = Math.abs(bx) - (GOAL_X - (fit.goal || 0));
    if (fit.goal > 0 && gx > 0) {
      const g = fitDistance(out.x, out.ly, out.z, bx > 0 ? GOAL_X : -GOAL_X, GOAL_MID_Y, 0, pitch, yaw, fov, aspect, fit.soft);
      if (g > out.dist) need = Math.max(need, lerpN(out.dist, g, smooth01(gx / 3)));
    }
    if (need > out.dist) out.dist = need;
  }
  out.dist = clamp(out.dist, MIN_DIST, view.distanceMax || 60);
  return out;
}

/**
 * 터치 단추의 자리(opts.corner = { x, y }, 화면의 몫 0–1. 왼쪽 위가 0)에 공 · 조종 선수 · 크로스를 받을 우리 선수가 들어가면
 * 보는 점을 옮겨 비켜 준다: 옆으로(점이 왼쪽으로 간다)와 앞으로(점이 위로 간다) 중 짧은 쪽. 셋 가운데 가장 많이 옮겨야 하는 것을 따른다.
 */
function clearCorner(match, opts, view, sign, dist, out, bx, by, bz, p, px, py, pz) {
  const K = CORNER, S = _corner, asp = opts.aspect > 0 ? opts.aspect : WIDE_ASPECT;
  const pitch = view.pitchDeg * DEG, yaw = sign * (view.yawDeg || 0) * DEG;
  S.cp = Math.cos(pitch); S.sp = Math.sin(pitch); S.cy = Math.cos(yaw); S.sy = Math.sin(yaw);
  const ty = Math.tan((view.fovDeg * DEG) / 2);
  S.nx = ((opts.corner.x - K.padX) * 2 - 1) * ty * asp;         // 오른쪽 · 아래가 +. 거리 1 m 에서의 폭 (m)
  S.ny = ((opts.corner.y - K.padY) * 2 - 1) * ty;
  S.x = out.x; S.z = out.z; S.dist = dist;
  S.side = 0; S.fwd = 0; S.big = 0;
  cornerPoint(S, bx, by, bz);
  if (p && Math.hypot(px - bx, pz - bz) < K.range) cornerPoint(S, px, py + K.bodyY, pz);
  const q = match.ball.pass, r = q && q.kind === 'cross' && q.to >= 0 ? match.players[q.to] : null;
  if (r && match.teams[r.team] && match.teams[r.team].human >= 0) {
    cornerPoint(S, r.x, K.bodyY, r.z);
    if (Number.isFinite(q.tx)) cornerPoint(S, q.tx, K.bodyY, q.tz);
  }
  // 우리가 크로스 자리에서 공을 가졌으면 받을 자리(먼 쪽 골대 앞)도 미리: 떠난 뒤에 비켜서면 찬 순간에는 받을 선수가 단추 밑이다
  const o = match.ball.owner >= 0 ? match.players[match.ball.owner] : null, T = o ? match.teams[o.team] : null;
  if (T && T.human >= 0 && o.x * T.dir >= CROSS.minX && Math.abs(o.z) >= CROSS.minAbsZ) cornerPoint(S, T.dir * (GOAL_X - K.farX), K.bodyY, (o.z > 0 ? -1 : 1) * K.farZ);
  out.x += S.side * S.cy - S.fwd * S.sy;
  out.z += S.side * S.sy + S.fwd * S.cy;
}
const _corner = { cp: 0, sp: 0, cy: 0, sy: 0, nx: 0, ny: 0, x: 0, z: 0, dist: 0, side: 0, fwd: 0, big: 0 };
function cornerPoint(S, x, y, z) {
  const dx = x - S.x, dz = z - S.z;
  const a = dx * S.cy + dz * S.sy, b = dx * S.sy * S.sp + y * S.cp - dz * S.cy * S.sp;    // 오른쪽 · 위 (fitDistance 와 같은 축)
  const D = dx * S.sy * S.cp - y * S.sp - dz * S.cy * S.cp + S.dist;                      // 카메라에서의 깊이
  if (D < 1) return;
  const side = a - S.nx * D, fwd = (-b - S.ny * D) / (S.sp + S.ny * S.cp);
  if (side <= 0 || fwd <= 0) return;                            // 단추 자리 밖
  const m = Math.min(side, fwd);
  if (m <= S.big) return;
  S.big = m;
  S.side = side <= fwd ? Math.min(CORNER.max, side) : 0;
  S.fwd = side <= fwd ? 0 : Math.min(CORNER.max, fwd);
}

/**
 * 보는 점 L(lx, ly, lz) 에서 (내려다보는 각 pitch, 돌린 각 yaw — 라디안, 시야각 fovDeg, 화면비 aspect) 로 볼 때 점 B 가
 * 화면 가장자리의 몫 m = { x, top, bottom } 안에 들어오는 가장 짧은 거리. 순수 함수.
 * 카메라 = L + u·d (u = 보는 점 → 카메라). 오른쪽 r · 위 v 성분은 d 와 무관하고, 앞 성분만 d 만큼 늘어난다:
 *   |B−L|·r ≤ tanX·((B−L)·f + d),  (B−L)·v ≤ tanY·((B−L)·f + d)  →  d ≥ max(|a| / tanX, b / tanY) − c
 */
export function fitDistance(lx, ly, lz, bx, by, bz, pitch, yaw, fovDeg, aspect, m) {
  const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
  const dx = bx - lx, dy = by - ly, dz = bz - lz;
  const a = dx * cy + dz * sy;                                  // r = (cos ψ, 0, sin ψ)
  const b = dx * sy * sp + dy * cp - dz * cy * sp;              // v = (sin ψ sin θ, cos θ, −cos ψ sin θ)
  const c = dx * sy * cp - dy * sp - dz * cy * cp;              // f = (sin ψ cos θ, −sin θ, −cos ψ cos θ)
  const ty = Math.tan((fovDeg * DEG) / 2);
  const tX = ty * aspect * m.x;
  const tY = ty * (b >= 0 ? m.top : m.bottom);
  return Math.max(Math.abs(a) / tX, Math.abs(b) / tY) - c;
}

/** 보는 점 (x, ly, z) · 거리 · 각(라디안) → 카메라 자리. yaw = 0 이면 +Z 쪽 바로 앞 (예전 중계) */
export function viewPose(x, ly, z, dist, pitch, yaw, pos, look) {
  const h = Math.cos(pitch) * dist;
  look.set(x, ly, z);
  pos.set(x - Math.sin(yaw) * h, ly + Math.sin(pitch) * dist, z + Math.cos(yaw) * h);
}

/** 목표점 (x, 0, z) 와 거리 → 카메라 자리 (+Z 쪽, 중계의 pitchDeg 로 내려다봄) */
export function broadcastPose(x, z, dist, pos, look) {
  viewPose(x, 0, z, dist, ((VIEWS.broadcast || FALLBACK_VIEW).pitchDeg) * DEG, 0, pos, look);
}

/**
 * 매끄러운 추적. → { update(match, alpha, dt, opts), snap(match, opts), setView(name, blendSec), pos, look, fov, view, aim, cur }
 * opts 는 broadcastAim 과 같다 (view 는 setView 가 정하므로 무시한다).
 */
export function createFollow(name) {
  let view = viewOf(name);
  const aim = { x: 0, z: 0, hx: 0, ly: 0, dist: view.distance, guard: true };
  const cur = { x: 0, z: 0, hx: 0, dist: view.distance, sign: 1, ready: false, jump: false };
  const lastBall = { x: 0, z: 0, ok: false };          // 지난 update 의 공 자리 (순간 이동 알아채기)
  // 시점 섞기: from 의 각 · 시야각 · 거리 · 보는 점 높이에서 지금 시점의 것으로 smoothstep (t 1 이면 끝)
  const bl = { t: 1, dur: 0, pitch: view.pitchDeg * DEG, yaw: 0, fov: view.fovDeg, dist: view.distance, ly: 0 };
  const eff = { pitch: view.pitchDeg * DEG, yaw: 0, fov: view.fovDeg, dist: view.distance, ly: 0 };
  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();

  /** 공이 지난 update 뒤로 JUMP_M 보다 멀리 옮겨졌는가 (그리고 지금 자리를 기억한다) */
  function ballJumped(match, alpha) {
    const b = match && match.ball;
    if (!b) { lastBall.ok = false; return false; }
    const bx = lerpN(b.px ?? b.x, b.x, alpha), bz = lerpN(b.pz ?? b.z, b.z, alpha);
    const jumped = lastBall.ok && Math.hypot(bx - lastBall.x, bz - lastBall.z) > JUMP_M;
    lastBall.x = bx; lastBall.z = bz; lastBall.ok = true;
    return jumped;
  }

  function startBlend(dur) {
    bl.pitch = eff.pitch; bl.yaw = eff.yaw; bl.fov = eff.fov; bl.dist = eff.dist; bl.ly = eff.ly;
    bl.dur = dur > 0 ? dur : 0;
    bl.t = bl.dur > 0 ? 0 : 1;
  }

  /** 지금 시점 · 섞기로 eff 를 정하고, 공이 가장자리(fit.hard)를 넘으면 거리를 바로 늘려 자세를 쓴다 */
  function pose(match, alpha, opts) {
    const k = smooth01(bl.t);
    eff.pitch = lerpN(bl.pitch, view.pitchDeg * DEG + liftPitch(view, cur.hx), k);
    eff.yaw = lerpN(bl.yaw, cur.sign * (view.yawDeg || 0) * DEG, k);
    eff.fov = lerpN(bl.fov, view.fovDeg, k);
    eff.ly = lerpN(bl.ly, liftY(view, cur.hx), k);
    let d = lerpN(bl.dist, cur.dist, k);
    const hard = view.fit && view.fit.hard;
    if (hard && aim.guard && match && match.ball) {
      const aspect = opts && opts.aspect > 0 ? opts.aspect : WIDE_ASPECT;
      const b = match.ball;
      const bx = lerpN(b.px ?? b.x, b.x, alpha), bz = lerpN(b.pz ?? b.z, b.z, alpha);
      const by = lerpN(b.py ?? (b.y || 0), b.y || 0, alpha);
      const need = Math.min(view.distanceMax || 60, fitDistance(cur.x, eff.ly, cur.z, bx, by, bz, eff.pitch, eff.yaw, eff.fov, aspect, hard));
      if (need > d) {
        // 기억하는 거리도 올린다 — 다음 프레임에 도로 당겨지지 않고 반감기로 천천히 돌아온다
        if (need > cur.dist) cur.dist = need;
        d = need;
      }
    }
    eff.dist = d;
    viewPose(cur.x, eff.ly, cur.z, d, eff.pitch, eff.yaw, pos, look);
  }

  const api = {
    pos, look, aim, cur, eff,
    get fov() { return eff.fov; },
    /** 카메라 기준 스틱의 요 (FOOTBALL2 8.1, S 흐름): 지금 섞인 요 eff.yaw (라디안). 2인 대전(attackSign 0)이면 0 */
    stickYaw() { return eff.yaw; },
    get view() { return view; },
    /** 시점을 바꾼다. blendSec 에 걸쳐 섞는다 (0 이면 바로) */
    setView(next, blendSec = 0) {
      const v = viewOf(next);
      if (v === view) return;
      startBlend(cur.ready ? blendSec : 0);
      view = v;
      // 다음 update 에서 새 시점의 목표 거리로 바로 옮기고 섞기가 그 사이를 잇는다 (반감기가 섞기 위에 겹쳐 늦어지지 않게)
      cur.jump = true;
    },
    update(match, alpha, dt, opts) {
      if (match && match.ball) viewAim(match, alpha, opts, view, aim);
      const sign = attackSign(match);
      // 순간 이동한 공은 따라가지 않고 끊는다 (자리 · 높이 · 거리를 목표로). 섞는 중인 시점 바꾸기는 그대로 둔다
      const jumped = ballJumped(match, alpha);
      if (!cur.ready) cur.sign = sign;
      if (!cur.ready || jumped) { cur.x = aim.x; cur.z = aim.z; cur.hx = aim.hx; cur.dist = aim.dist; cur.ready = true; }
      if (sign !== cur.sign) { startBlend(C.viewBlendSec || 0.5); cur.sign = sign; }
      if (cur.jump) { cur.dist = aim.dist; cur.jump = false; }
      if (bl.t < 1) bl.t = bl.dur > 0 ? Math.min(1, bl.t + dt / bl.dur) : 1;
      cur.x = damp(cur.x, aim.x, C.smoothing.posHalfLifeSec, dt);
      cur.z = damp(cur.z, aim.z, C.smoothing.posHalfLifeSec, dt);
      cur.hx = damp(cur.hx, aim.hx, LIFT_HALF_LIFE, dt);
      cur.dist = damp(cur.dist, aim.dist, C.smoothing.zoomHalfLifeSec, dt);
      pose(match, alpha, opts);
    },
    snap(match, opts) {
      if (match && match.ball) viewAim(match, 1, opts, view, aim);
      cur.x = aim.x; cur.z = aim.z; cur.hx = aim.hx; cur.dist = aim.dist; cur.sign = attackSign(match); cur.ready = true; cur.jump = false;
      ballJumped(match, 1);
      bl.t = 1;
      pose(match, 1, opts);
    },
  };
  return api;
}
