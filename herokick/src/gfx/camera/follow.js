// src/gfx/camera/follow.js — 추적 시점 (GDD 12.1 · ARCHITECTURE 12.5절). 담당 gfx-camera.
//# allFunctionsCalledOnLoad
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
import { damp, clamp, hyp2 } from '../../core/math.js';

const C = BALANCE.camera;
const SP = C.special;                    // 필살 돌파 · 수비 때 시전자에게 다가가는 빠르기 (pull…)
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
  for (let i = 0; i < t.length; i++) { const team = t[i]; if (team && team.ctrl >= 0 && team.human >= 0) return team.ctrl; }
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
  for (let teamI = 0, teamS = t; teamI < teamS.length; teamI++) { const team = teamS[teamI];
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
 * opts = { preset: m (frame 이 없는 시점), size: 'near'|'normal'|'far' (frame 시점), aspect, caster: id|-1, casterWeight, casterDistance, view: 시점 값(없으면 broadcast) }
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
  const ll = hyp2(lx, lz);
  if (ll > T.leadMax) { lx *= T.leadMax / ll; lz *= T.leadMax / ll; }
  tx += lx; tz += lz;
  const speed = hyp2(vx, vz);
  let dist = view.distance;
  if (p && hyp2(p.x - b.x, p.z - b.z) < C.zoom.nearWhenDist) dist = view.distanceNear;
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
    if (fit.ctrl && p && hyp2(px - bx, pz - bz) < (fit.ctrlRange || 16)) {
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
 * 보는 점을 옮겨 비켜 준다: 옆으로(점이 왼쪽으로 간다)와 앞으로(점이 위로 간다) 중 짧은 쪽. 셋 가운데 가장 많이 옮겨야 하는 것을 따른다. 고른 동료도 mate m 까지.
 */
function clearCorner(match, opts, view, sign, dist, out, bx, by, bz, p, px, py, pz, pitch = view.pitchDeg * DEG, zoom = 1) {
  const K = CORNER, S = _corner, asp = opts.aspect > 0 ? opts.aspect : WIDE_ASPECT;
  const yaw = sign * (view.yawDeg || 0) * DEG;
  S.cp = Math.cos(pitch); S.sp = Math.sin(pitch); S.cy = Math.cos(yaw); S.sy = Math.sin(yaw);
  const ty = Math.tan((view.fovDeg * DEG) / 2);
  S.nx = ((opts.corner.x - K.padX) * 2 - 1) * ty * asp;         // 오른쪽 · 아래가 +. 거리 1 m 에서의 폭 (m)
  S.ny = ((opts.corner.y - K.padY) * 2 - 1) * ty;
  S.x = out.x; S.z = out.z; S.dist = dist;
  S.side = 0; S.fwd = 0; S.big = 0; S.max = K.max * zoom;
  cornerPoint(S, bx, by, bz);
  if (p && hyp2(px - bx, pz - bz) < K.range) cornerPoint(S, px, py + K.bodyY, pz);
  const q = match.ball.pass, r = q && q.kind === 'cross' && q.to >= 0 ? match.players[q.to] : null;
  if (r && match.teams[r.team] && match.teams[r.team].human >= 0) {
    cornerPoint(S, r.x, K.bodyY, r.z);
    if (Number.isFinite(q.tx)) cornerPoint(S, q.tx, K.bodyY, q.tz);
  }
  if (out.iw > 0.3) cornerPoint(S, out.ix, K.bodyY, out.iz, K.mate * out.iw * zoom);      // 지금 고른 동료 · 패스를 받을 동료: mate m 까지만
  // 우리가 크로스 자리에서 공을 가졌으면 받을 자리(먼 쪽 골대 앞)도 미리: 떠난 뒤에 비켜서면 찬 순간에는 받을 선수가 단추 밑이다
  const o = match.ball.owner >= 0 ? match.players[match.ball.owner] : null, T = o ? match.teams[o.team] : null;
  if (T && T.human >= 0 && o.x * T.dir >= CROSS.minX && Math.abs(o.z) >= CROSS.minAbsZ) cornerPoint(S, T.dir * (GOAL_X - K.farX), K.bodyY, (o.z > 0 ? -1 : 1) * K.farZ);
  out.x += S.side * S.cy - S.fwd * S.sy;
  out.z += S.side * S.sy + S.fwd * S.cy;
}
const _corner = { cp: 0, sp: 0, cy: 0, sy: 0, nx: 0, ny: 0, x: 0, z: 0, dist: 0, side: 0, fwd: 0, big: 0, max: 0 };
function cornerPoint(S, x, y, z, max = S.max) {
  const dx = x - S.x, dz = z - S.z;
  const a = dx * S.cy + dz * S.sy, b = dx * S.sy * S.sp + y * S.cp - dz * S.cy * S.sp;    // 오른쪽 · 위 (fitDistance 와 같은 축)
  const D = dx * S.sy * S.cp - y * S.sp - dz * S.cy * S.cp + S.dist;                      // 카메라에서의 깊이
  if (D < 1) return;
  const side = a - S.nx * D, fwd = (-b - S.ny * D) / (S.sp + S.ny * S.cp);
  if (side <= 0 || fwd <= 0) return;                            // 단추 자리 밖
  const m = Math.min(side, fwd, max);
  if (m <= S.big) return;
  S.big = m;
  S.side = side <= fwd ? Math.min(max, side) : 0;
  S.fwd = side <= fwd ? 0 : Math.min(max, fwd);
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

// ── 담기 (view.frame): 정해 둔 거리 대신 '지금 보여야 할 것'이 들어오는 가장 가까운 거리 ─────────────────────────────
// 꼭 담는 점(공 · 공의 앞자리 · 조종 선수 · 가까운 골문)과 되도록 담는 점(받을 동료 · 가까운 동료)을 화면 축(오른쪽 a · 위 b · 앞 c)으로 옮겨
// 모두 화면 몫 soft 안에 드는 거리 d 와, 그 거리에서 보는 점을 옮길 만큼(옆 s · 앞 t)을 바로 푼다. 옮겨서 담을 수 있으면 물러나지 않는다.
const NP = 14;
const pa = new Float64Array(NP), pb = new Float64Array(NP), pc = new Float64Array(NP), pw = new Uint8Array(NP);      // pw 1 = 되도록 담는 점 (몫 wide)
const _fr = { sp: 0, cp: 0, sy: 0, cy: 0, x: 0, y: 0, z: 0, tx: [0, 0], tT: [0, 0], tB: [0, 0], n: 0, d: 0, s: 0, t: 0, mid: 0, up: 0.5, ahead: 0.5 };

function framePoint(R, x, y, z, w = 0) {
  if (R.n >= NP) return;
  const dx = x - R.x, dy = y - R.y, dz = z - R.z, i = R.n++;
  pa[i] = dx * R.cy + dz * R.sy;
  pb[i] = dx * R.sy * R.sp + dy * R.cp - dz * R.cy * R.sp;
  pc[i] = dx * R.sy * R.cp - dy * R.sp - dz * R.cy * R.cp;
  pw[i] = w;
}

/** 점 0…n−1 이 모두 드는 거리(floor 보다 짧지는 않게) → R.d, 그때 보는 점을 옮길 만큼 → R.s · R.t (0 에 가장 가까운 값) */
function solveFrame(R, floor) {
  const n = R.n, sp = R.sp, cp = R.cp;
  let d = floor, t = 0, s = 0;
  for (let i = 0; i < n; i++) {                                   // 위쪽에 걸리는 점 i 와 아래쪽에 걸리는 점 j 가 함께 드는 거리
    const T = R.tT[pw[i]], u = sp - T * cp, lo = (pb[i] - T * pc[i]) / u;
    for (let j = 0; j < n; j++) {
      const B = R.tB[pw[j]], w = sp + B * cp, q = (lo - (pb[j] + B * pc[j]) / w) / (T / u + B / w);
      if (q > d) d = q;
    }
  }
  for (let k = 0; k < 3; k++) {
    let lo = -1e9, hi = 1e9;
    for (let i = 0; i < n; i++) {
      const T = R.tT[pw[i]], B = R.tB[pw[i]], l = (pb[i] - T * (pc[i] + d)) / (sp - T * cp), h = (pb[i] + B * (pc[i] + d)) / (sp + B * cp);
      if (l > lo) lo = l;
      if (h < hi) hi = h;
    }
    t = lo > hi ? (lo + hi) / 2 : lerpN(clamp(0, lo, hi), lerpN(lo, hi, R.up), R.mid);
    let need = d, sl = -1e9, sh = 1e9;
    for (let i = 0; i < n; i++) {
      const X = R.tx[pw[i]], c = pc[i] - t * cp;
      if (pa[i] - X * (c + d) > sl) sl = pa[i] - X * (c + d);
      if (pa[i] + X * (c + d) < sh) sh = pa[i] + X * (c + d);
      for (let j = 0; j < n; j++) { const Y = R.tx[pw[j]], q = (pa[i] - X * c - pa[j] - Y * (pc[j] - t * cp)) / (X + Y); if (q > need) need = q; }
    }
    s = sl > sh ? (sl + sh) / 2 : lerpN(clamp(0, sl, sh), lerpN(sl, sh, R.ahead), R.mid);
    if (need <= d + 1e-6) break;
    d = need;
  }
  R.d = d; R.s = s; R.t = t;
}

/**
 * 화면비의 몫: frame 의 거리는 16:9 에서 잰 값이다. 보이는 폭 = 2 × 거리 × tan(시야각 / 2) × 화면비 이므로, 16:9 보다 네모난 화면은 거리를 화면비의 역수만큼 늘려
 * 같은 폭이 보이게 한다 (펼친 태블릿은 폭을 잃는 대신 위아래를 더 본다). 16:9 보다 긴 화면(전화)은 다가가지 않고 그만큼 더 넓게 본다. 순수 함수
 */
export function shapeZoom(aspect) { return aspect > 0 ? clamp(WIDE_ASPECT / aspect, 1, 1.7) : 1; }
/** 설정의 카메라 거리(near · normal · far)의 몫 */
function sizeZoom(F, size) { return (F.zoom && F.zoom[size]) || 1; }
/** 16:9 로 친 거리 → 내려다보는 각(라디안): 가까울 때 낮게(영웅이 크고 서 있게 · 관중석이 보이게), 멀 때 높게(경기장이 읽히게) */
function framePitch(view, d) { const F = view.frame; return lerpN(F.pitchNear, F.pitchFar, smooth01((d - F.pitchFrom) / (F.pitchTo - F.pitchFrom))) * DEG; }

const _mem0 = () => ({ far: 0, ix: 0, iz: 0, iw: 0, goal: 0, side: 1, by: -1, held: 0, lost: 0, duel: 0, fly: 0, ahead: 0, base: 0, s: 0, t: 0, ok: false });

function mounted(match, id) { const E = match.ents; if (E) for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.type === 'mount' && e.data && e.data.rider === id) return true; } return false; }
const EYE_X = 28.6;                                               // 눈의 |x| 끝 (끝 관중석의 앞줄은 27)
const FAR_CTRL = 11;                                              // 필살 슛 뒤에 조종 선수를 담는 거리를 늘리는 만큼 (m)
const BAND_TOP = 0.3;                                             // 띠 아래 끝 (화면 가운데에서 위로 잰 몫)
/**
 * view.frame 시점의 목표. out = { x, z, hx, ly, dist, guard, s, t }. mem 은 지난 프레임의 기억(받을 동료 자리 · 섞는 몫), dt 가 0 이면 바로 옮긴다.
 * now = 지금 화면의 거리 (내려다보는 각을 여기서 얻는다). opts.size = 설정의 카메라 거리 'near'|'normal'|'far', opts.aspect = 화면비
 */
export function frameAim(match, alpha, opts, view, out, mem, dt, now) {
  const T = C.target, F = view.frame, R = _fr;
  const b = match.ball;
  const bx = lerpN(b.px ?? b.x, b.x, alpha), bz = lerpN(b.pz ?? b.z, b.z, alpha), by = lerpN(b.py ?? (b.y || 0), b.y || 0, alpha);
  const setup = kickoffSetup(match), snap = !(dt > 0) || !mem.ok;
  const id = setup ? -1 : controlledId(match), p = id >= 0 ? match.players[id] : null;
  const sign = attackSign(match), yaw = sign * (view.yawDeg || 0) * DEG, shape = shapeZoom(opts.aspect), zoom = sizeZoom(F, opts.size) * shape;
  const near = F.near * zoom, far = F.far * zoom;
  let tx = setup ? 0 : bx, tz = setup ? 0 : bz, px = 0, pz = 0, py = 0;
  if (p) {
    px = lerpN(p.px ?? p.x, p.x, alpha); pz = lerpN(p.pz ?? p.z, p.z, alpha); py = p.y || 0;
    const fly = b.owner < 0 && b.pass && b.pass.to === id ? 1 : 0;       // 우리 패스가 나에게 오는 동안은 받을 자리를 먼저 본다
    mem.fly = snap ? fly : damp(mem.fly, fly, 0.08, dt);
    const w = lerpN(T.playerWeight, F.flyWeight, mem.fly);
    tx = lerpN(bx, px, w); tz = lerpN(bz, pz, w);
  }
  const vx = setup ? 0 : b.vx || 0, vz = setup ? 0 : b.vz || 0, vy = setup ? 0 : b.vy || 0, speed = hyp2(vx, vz);
  let lx = vx * F.lead, lz = vz * F.lead; const ll = hyp2(lx, lz);
  if (ll > F.leadMax) { lx *= F.leadMax / ll; lz *= F.leadMax / ll; }
  tx += lx; tz += lz;
  const caster = opts.caster ?? -1, cp = caster >= 0 ? match.players[caster] : null;
  if (cp) { const w = opts.casterWeight ?? C.special.casterWeight; tx = lerpN(tx, cp.x, w); tz = lerpN(tz, cp.z, w); }

  // ── 바탕 거리: 몸싸움 · 드리블 near, 공이 자유롭거나 멀면 mid, 빠른 공은 far 쪽 ──
  const gap = p ? hyp2(px - bx, pz - bz) : 9;
  let foe = 99;
  if (p) for (let i = 0, L = match.players; i < L.length; i++) { const q = L[i]; if (q.team !== p.team && !q.isGK) { const g = hyp2(q.x - px, q.z - pz); if (g < foe) foe = g; } }
  const duel = p && gap < F.duelBall && foe < F.duelFoe ? 1 : 0;
  mem.duel = snap ? duel : damp(mem.duel, duel, 0.3, dt);
  let want = lerpN(near, F.mid * zoom, smooth01((gap - 2.5) / 4));
  if (!p) want = F.mid * zoom;
  want = lerpN(want, near * F.duel, mem.duel);
  if (speed > F.fastFrom && b.owner < 0) want = Math.max(want, lerpN(want, far, smooth01((speed - F.fastFrom) / F.fastSpan)));
  if (cp) want = view.casterDistance * Math.sqrt(zoom);              // 필살 돌파 · 수비: 거리 설정과 화면 모양의 몫은 반(제곱근)만 — 어느 설정에서나 시전자가 평소보다 뚜렷이 크다
  if (setup) want = F.setup * zoom;
  mem.base = snap ? want : damp(mem.base, want, cp ? SP.pullHalf : 0.25, dt);

  // ── 점 모으기 ──
  const cx = view.clampX, cz = view.clampZ, wide = Math.max(cx.own, cx.attack);
  out.x = clamp(tx, sign > 0 ? -cx.own : sign < 0 ? -cx.attack : -wide, sign > 0 ? cx.attack : sign < 0 ? cx.own : wide);
  out.z = clamp(tz, -cz.far, cz.near);
  const L = view.lookLift, asp = opts.aspect > 0 ? opts.aspect : WIDE_ASPECT;
  out.hx = !setup && L && by > L.from ? by - L.from : 0;
  out.ly = F.lookY + liftY(view, out.hx);
  out.guard = !setup;
  const pitch = framePitch(view, (now > 0 ? now : mem.base) / shape) + liftPitch(view, out.hx);
  R.sp = Math.sin(pitch); R.cp = Math.cos(pitch); R.sy = Math.sin(yaw); R.cy = Math.cos(yaw);
  R.x = out.x; R.y = out.ly; R.z = out.z;
  const ty = Math.tan((view.fovDeg * DEG) / 2);
  // 필살 돌파 · 수비: 화면 위의 이름 띠(높이 10–33%) 밑에 시전자와 공을 둔다
  mem.band = snap ? (cp ? 1 : 0) : damp(mem.band || 0, cp ? 1 : 0, cp ? 0.03 : 0.12, dt);
  for (let k = 0; k < 2; k++) { const m = k ? F.wide : view.fit.soft; R.tx[k] = ty * asp * m.x; R.tT[k] = ty * lerpN(m.top, BAND_TOP, mem.band); R.tB[k] = ty * m.bottom; }
  R.n = 0; R.mid = F.centre; R.up = F.up;
  const own = b.owner >= 0 ? match.players[b.owner].team : b.pass && match.players[b.pass.from] ? match.players[b.pass.from].team : -1;
  mem.ahead = snap ? 0 : damp(mem.ahead, p && own === p.team ? sign : 0, 0.3, dt);
  R.ahead = 0.5 + F.ahead * mem.ahead;
  let d = mem.base, s = 0, t = 0, need = 0;
  if (!setup) {
    framePoint(R, bx, by, bz);
    const ls = view.fit.leadSec;
    if (ls > 0 && (speed > 1 || vy > 1)) framePoint(R, clamp(bx + vx * ls, -GOAL_X - 1.5, GOAL_X + 1.5), vy > 0 ? by + vy * ls : by, bz + vz * ls);      // 골망 너머까지 내다보지는 않는다
    // 조종 선수: 공에서 ctrlRange 안이면 꼭. 끝의 3 m 에서 공 쪽으로 옮겨 가며 놓는다 (경계에서 거리가 툭 바뀌지 않게)
    // 필살 슛의 결과를 보고 돌아온 뒤, 상대 골키퍼가 공을 쥐고 있는 동안은 더 멀리 있어도 담는다: 돌아온 첫 그림에 내 선수와 공이 함께 있게
    const far1 = match.spx && (match.spx.show || (mem.far > 0.5 && b.mode === 'held')) ? 1 : 0;
    mem.far = snap ? far1 : damp(mem.far, far1, 0.3, dt);
    if (p && !cp) { const k = 1 - smooth01((gap - view.fit.ctrlRange - FAR_CTRL * mem.far + 3) / 3); if (k > 0) framePoint(R, lerpN(bx, px, k), lerpN(by, py + CTRL_Y, k), lerpN(bz, pz, k)); }
    if (cp) { framePoint(R, cp.x, (cp.y || 0) + (mounted(match, caster) ? 2.9 : 1.8), cp.z); framePoint(R, cp.x, cp.y || 0, cp.z); }      // 머리부터 발까지
    if (cp && opts.tall) framePoint(R, opts.tall > 0 ? bx : cp.x, Math.abs(opts.tall), opts.tall > 0 ? bz : cp.z, 1);      // 키 큰 소환물의 꼭대기까지
    // 골문: 공이 골라인에서 fit.goal m 안이거나 그 골로 가는 슛이면 두 기둥과 가로대를 담는다
    const gx = Math.abs(bx) - (GOAL_X - view.fit.goal), shot = b.shot && Math.abs(vx) > 6 ? 1 : 0;
    const want1 = cp ? 0 : Math.max(smooth01(gx / 2.5), shot);          // 시전자에게 다가간 동안은 골문 때문에 물러나지 않는다
    // 어느 골문인가: 슛이면 찬 팀이 노리는 쪽(튕겨 나와도 그대로), 아니면 공이 있는 쪽. 반대편 골문을 담고 있었으면 얼른 놓고 바꾼다 — 놓지 않으면 공이 화면 끝에 걸린 채 상대 골문이 잘린다
    const side = shot ? (b.shot.team === 0 ? 1 : b.shot.team === 1 ? -1 : Math.sign(vx)) : Math.sign(bx) || 1;
    if (want1 > 0.02 && (snap || mem.goal < 0.02)) mem.side = side;
    const other = want1 > 0.02 && side !== mem.side;
    mem.goal = snap ? want1 : damp(mem.goal, other ? 0 : want1, other ? 0.05 : 0.16, dt);
    if (mem.goal > 0.02 && !cp) {
      const g = mem.goal, X = mem.side * GOAL_X;
      for (const k of GOAL_PTS) framePoint(R, lerpN(bx, X, g), lerpN(by, k[0], g), lerpN(bz, k[1], g), 1);
    }
    need = R.n;
    solveFrame(R, d);
    d = R.d; s = R.s; t = R.t;

    // 시전자에게 다가간 동안(cp)은 공과 시전자만 꼭 담고, 조종 선수는 조금만 물러나면 보이는 만큼만, 동료는 셈하지 않는다
    if (cp && p && p !== cp) { const v = optional(R, d, s, t, px, py + CTRL_Y, pz, want * SP.pullRoom, 1, bx, bz); d = v.d; s = v.s; t = v.t; }
    // 받을 동료: 우리가 공을 가졌으면 지금 고른 동료(hint.passTo), 패스가 떠 있으면 받을 동료와 떨어질 자리. 자리는 부드럽게 옮기되, 아직 거의 셈하지 않는 동안(0.3)은 새 동료의 자리로 바로
    let to = -1, long = false;
    const team = p ? match.teams[p.team] : null, pass = b.pass;
    if (cp) { to = -1; } else if (p && p.hasBall) { to = p.state === 'kick' && p.act && p.act.to >= 0 ? p.act.to : team.hint ? team.hint.passTo : -1; } else if (p && pass && pass.to >= 0 && b.owner < 0 && match.players[pass.to].team === p.team) { to = pass.to; long = true; }
    const q = to >= 0 && to !== id ? match.players[to] : null;
    if (q) {
      let qx = q.x + (q.vx || 0) * F.mateLead, qz = q.z + (q.vz || 0) * F.mateLead;
      if (long && Number.isFinite(pass.tx)) { qx = (qx + pass.tx) / 2; qz = (qz + pass.tz) / 2; }
      if (snap || mem.iw < 0.3) { mem.ix = qx; mem.iz = qz; } else { mem.ix = damp(mem.ix, qx, F.aimHalf, dt); mem.iz = damp(mem.iz, qz, F.aimHalf, dt); }
    }
    mem.iw = snap ? (q ? 1 : 0) : damp(mem.iw, q ? 1 : 0, 0.07, dt);
    if (mem.iw > 0.03 && !cp) { const v = optional(R, d, s, t, mem.ix, CTRL_Y, mem.iz, (long ? F.capLong : F.capPass * reach(F, hyp2(mem.ix - bx, mem.iz - bz))) * zoom, mem.iw, bx, bz); d = v.d; s = v.s; t = v.t; }
    // 가까운 동료: 조금만 물러나면 보이는 만큼만 (capMate)
    const has = p && p.hasBall ? id : -1;
    if (snap || has !== mem.by) { mem.by = has; mem.held = 0; } else mem.held += dt;
    const cap = has >= 0 ? lerpN(F.capMate, F.capHeld, smooth01((mem.held - F.heldFrom) / F.heldSpan)) : lerpN(F.capMate, F.capDef, smooth01((mem.lost - 0.15) / 0.4));
    mem.lost = p && own >= 0 && own !== p.team ? (snap ? 1 : mem.lost + dt) : 0;
    if (p && !cp) {
      let n = 0;                                                  // 가까운 동료부터 (먼 동료를 놓더라도 가까운 동료는 남는다)
      for (const o of match.players) if (o.team === p.team && !o.isGK && o.id !== id && o.id !== to) {
        const g = hyp2(o.x - px, o.z - pz); let i = n++;
        while (i > 0 && _mates[i - 1].g > g) { _mates[i].g = _mates[i - 1].g; _mates[i].o = _mates[i - 1].o; i--; }
        _mates[i].g = g; _mates[i].o = o;
      }
      for (let i = 0; i < n; i++) { const o = _mates[i].o, v = optional(R, d, s, t, o.x + (o.vx || 0) * F.mateLead, CTRL_Y, o.z + (o.vz || 0) * F.mateLead, cap * zoom * reach(F, _mates[i].g) * (has >= 0 ? lerpN(1, F.back, smooth01((-sign * (o.x - px) / Math.max(1, _mates[i].g) - 0.5) / 0.4)) : 1), 1, bx, bz); d = v.d; s = v.s; t = v.t; }
    }
  }
  // 공이 있는 깊이에서 보이는 폭의 아래 끝 (least, m): 몸싸움에서 다가가도 받을 동료가 화면에서 사라질 만큼은 다가가지 않는다
  if (!setup && !cp && F.least) d = Math.max(d, (F.least[opts.size] || F.least.normal) / (2 * ty * asp) - pc[0] + t * R.cp);
  // 눈이 끝 관중석 안으로 들어가면 그 관중석이 통째로 사라진다(stage/stands.js): 꼭 담는 점이 화면에 남는 만큼 안쪽을 본다
  if (!setup) {
    const over = clamp(out.x + s * R.cy + t * R.sy - R.sy * R.cp * d, -EYE_X, EYE_X) - (out.x + s * R.cy + t * R.sy - R.sy * R.cp * d);
    if (over !== 0) {
      let lo = -1e9, hi = 1e9;
      for (let i = 0; i < need; i++) { const w = R.tx[1] * (pc[i] - t * R.cp + d); if (pa[i] - w > lo) lo = pa[i] - w; if (pa[i] + w < hi) hi = pa[i] + w; }
      s = over > 0 ? Math.max(s, Math.min(s + over / R.cy, hi)) : Math.min(s, Math.max(s + over / R.cy, lo));
    }
  }
  const sh = cp ? 0.05 : F.shiftHalf;                                // 필살 돌파 · 수비로 넘어올 때는 연출 샷에서 섞이는 동안 자리를 잡는다
  mem.s = s = snap ? s : damp(mem.s, s, sh, dt);
  mem.t = t = snap ? t : damp(mem.t, t, sh, dt);
  mem.ok = true;
  out.s = s; out.t = t; out.ix = mem.ix; out.iz = mem.iz; out.iw = mem.iw;      // i… = 받을 동료의 자리와 섞는 몫 (clearCorner)
  out.x += s * R.cy + t * R.sy; out.z += s * R.sy - t * R.cy;
  out.dist = clamp(d, MIN_DIST, view.distanceMax * zoom);
  if (opts.corner && !setup && !cp) clearCorner(match, opts, view, sign, now > 0 ? now : out.dist, out, bx, by, bz, p, px, py, pz, pitch, zoom);
  return out;
}
const GOAL_PTS = [[0, -BALANCE.field.goal.halfWidth], [0, BALANCE.field.goal.halfWidth], [BALANCE.field.goal.height, -BALANCE.field.goal.halfWidth], [BALANCE.field.goal.height, BALANCE.field.goal.halfWidth]];
const _mates = Array.from({ length: 11 }, () => ({ g: 0, o: null }));
const _opt = { d: 0, s: 0, t: 0 };
/** 너무 먼 동료(거의 고르지 않는다)는 놓는다: 거리의 상한에 곱하는 몫 1 → 0.2. 놓은 동료는 화면 끝의 화살표(ui/hudhelp.js)가 가리킨다 */
function reach(F, g) { return 1 - 0.8 * smooth01((g - F.mateFar) / 4); }
/** 되도록 담는 점 하나: 담는 데 드는 거리가 cap 안이면 담고, cap 의 1.3 배까지 가며 놓는다 (경계에서 화면이 툭 바뀌지 않게) */
function optional(R, d, s, t, x, y, z, cap, w, bx, bz) {
  const n = R.n;
  framePoint(R, lerpN(bx, x, w), y, lerpN(bz, z, w), 1);
  solveFrame(R, d);
  const k = 1 - smooth01((R.d - Math.max(cap, d)) / (0.3 * cap));
  if (k < 1) R.n = n;                                             // 다 담지 못한 점은 다음 점의 셈에 넣지 않는다
  _opt.d = lerpN(d, Math.min(R.d, Math.max(cap, d)), k); _opt.s = lerpN(s, R.s, k); _opt.t = lerpN(t, R.t, k);
  return _opt;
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
  let view = viewOf(name), shape = 1;                   // shape = 지금 화면 모양의 배 (shapeZoom)
  const aim = { x: 0, z: 0, hx: 0, ly: 0, dist: view.distance, guard: true };
  const cur = { x: 0, z: 0, hx: 0, dist: view.distance, sign: 1, ready: false, jump: false };
  const mem = _mem0();                                  // 담기(view.frame)의 기억
  const zm = { v: 0, hold: 0, on: 0, back: 0 };         // 줌: 빠르기 · 당기기 전에 기다린 시간 · 움직이는 쪽 · 필살기에서 돌아가는 중(back)
  const mv = { x: 0, z: 0, ax: 0, az: 0, ok: false };   // 목표점의 빠르기 (따라가기의 늦음을 갚는다)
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
    const jumped = lastBall.ok && hyp2(bx - lastBall.x, bz - lastBall.z) > JUMP_M;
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
    shape = shapeZoom(opts && opts.aspect);
    const k = smooth01(bl.t), F = view.frame;
    eff.pitch = lerpN(bl.pitch, (F ? framePitch(view, cur.dist / shape) : view.pitchDeg * DEG) + liftPitch(view, cur.hx), k);
    eff.yaw = lerpN(bl.yaw, cur.sign * (view.yawDeg || 0) * DEG, k);
    eff.fov = lerpN(bl.fov, view.fovDeg, k);
    eff.ly = lerpN(bl.ly, (F ? F.lookY : 0) + liftY(view, cur.hx), k);
    let d = lerpN(bl.dist, cur.dist, k);
    const hard = view.fit && view.fit.hard;
    if (hard && aim.guard && match && match.ball) {
      const aspect = opts && opts.aspect > 0 ? opts.aspect : WIDE_ASPECT;
      const b = match.ball;
      const bx = lerpN(b.px ?? b.x, b.x, alpha), bz = lerpN(b.pz ?? b.z, b.z, alpha);
      const by = lerpN(b.py ?? (b.y || 0), b.y || 0, alpha);
      const need = Math.min((view.distanceMax || 60) * (F ? sizeZoom(F, opts && opts.size) * shapeZoom(aspect) : 1), fitDistance(cur.x, eff.ly, cur.z, bx, by, bz, eff.pitch, eff.yaw, eff.fov, aspect, hard));
      if (need > d) {
        // 기억하는 거리도 올린다 — 다음 프레임에 도로 당겨지지 않고 반감기로 천천히 돌아온다
        if (need > cur.dist) { cur.dist = need; zm.hold = 0; if (zm.v < 0) zm.v = 0; }
        d = need;
      }
    }
    eff.dist = d;
    viewPose(cur.x, eff.ly, cur.z, d, eff.pitch, eff.yaw, pos, look);
  }

  /** 담기 시점의 줌: 물러나기는 빨리, 당기기는 holdSec 를 기다렸다가 천천히. 목표가 band 안이면 가만히 있는다 (화면이 숨 쉬듯 흔들리지 않게) */
  function zoom(F, dt, pull) {
    const gap = aim.dist / cur.dist - 1;
    if (pull) zm.back = 1; else if (gap < F.bandOut) zm.back = 0;
    if (pull && gap < 0) {                                          // 필살 돌파 · 수비 (0.5초): 기다리지 않고 바로 다가간다
      zm.on = -1; zm.hold = F.holdSec;
      zm.v = damp(zm.v, Math.max(-SP.pullMax, (gap * Math.LN2) / SP.pullHalf), 0.03, dt);
      cur.dist = Math.max(MIN_DIST, cur.dist * (1 + zm.v * dt));
      return;
    }
    if (gap > F.bandOut) { zm.on = 1; zm.hold = 0; } else if (gap < -F.bandIn) { zm.hold += dt; if (zm.hold > F.holdSec) zm.on = -1; } else if (zm.on > 0 ? gap < 0.004 : gap > -0.01) { zm.on = 0; zm.hold = 0; }
    if (zm.on < 0 && gap > 0) zm.on = 0;
    let v = 0;
    if (zm.on > 0) v = Math.min(zm.back ? SP.pullOut : F.outMax, (gap * Math.LN2) / F.outHalf); else if (zm.on < 0) v = Math.max(-F.inMax, (gap * Math.LN2) / F.inHalf);
    zm.v = damp(zm.v, v, F.ease, dt);
    cur.dist = Math.max(MIN_DIST, cur.dist * (1 + zm.v * dt));
  }

  const api = {
    pos, look, aim, cur, eff,
    get fov() { return eff.fov; },
    /** 카메라 기준 스틱의 요 (FOOTBALL2 8.1, S 흐름): 지금 섞인 요 eff.yaw (라디안). 2인 대전(attackSign 0)이면 0 */
    stickYaw() { return eff.yaw; },
    get view() { return view; },
    /** 물러난 만큼 더 내려다보고 있는 각 (라디안, 가까이서 보는 각 + 2° 부터). 골 장면이 다가가며 이만큼 되돌린다 (goalseq.js) */
    get steep() { return view.frame ? Math.max(0, framePitch(view, cur.dist / shape) - (view.frame.pitchNear + 2) * DEG) : 0; },
    /** 시점이나 거리를 섞는 중인가 */
    get blending() { return cur.jump || bl.t < 1; },
    /** 시점을 바꾼다. blendSec 에 걸쳐 섞는다 (0 이면 바로) */
    setView(next, blendSec = 0) {
      const v = viewOf(next);
      if (v === view) return;
      startBlend(cur.ready ? blendSec : 0);
      view = v;
      // 다음 update 에서 새 시점의 목표 거리로 바로 옮기고 섞기가 그 사이를 잇는다 (반감기가 섞기 위에 겹쳐 늦어지지 않게)
      cur.jump = true;
    },
    /** 카메라 거리(opts.size)를 바꾼 뒤: 줌이 기다리고 따라가는 대신 blendSec 에 걸쳐 새 거리로 (0 이면 다음 update 에서 바로) */
    resize(blendSec = 0) {
      if (!cur.ready) return;
      startBlend(blendSec);
      cur.jump = true;
    },
    update(match, alpha, dt, opts) {
      const sign = attackSign(match), F = view.frame;
      // 순간 이동한 공은 따라가지 않고 끊는다 (자리 · 높이 · 거리를 목표로). 섞는 중인 시점 바꾸기는 그대로 둔다
      const jumped = ballJumped(match, alpha);
      if (jumped || !cur.ready || cur.jump) mem.ok = mv.ok = false;
      if (match && match.ball) { if (F) frameAim(match, alpha, opts, view, aim, mem, dt, mem.ok ? cur.dist : 0); else viewAim(match, alpha, opts, view, aim); }
      if (!cur.ready) cur.sign = sign;
      if (!cur.ready || jumped) { cur.x = aim.x; cur.z = aim.z; cur.hx = aim.hx; cur.dist = aim.dist; cur.ready = true; }
      if (sign !== cur.sign) { startBlend(C.viewBlendSec || 0.5); cur.sign = sign; }
      if (cur.jump) { cur.dist = aim.dist; cur.jump = false; zm.v = 0; }
      if (bl.t < 1) bl.t = bl.dur > 0 ? Math.min(1, bl.t + dt / bl.dur) : 1;
      let gx = aim.x, gz = aim.z;
      if (F) {
        // 부드럽게 따라가면 움직이는 목표에 늘 v × 0.26 초만큼 뒤진다 → 목표의 빠르기만큼 앞을 본다 (뛰는 쪽의 동료가 화면 끝으로 밀리지 않게)
        if (!mv.ok || !(dt > 0)) { mv.x = mv.z = 0; } else { mv.x = damp(mv.x, clamp((aim.x - mv.ax) / dt, -F.panMax, F.panMax), F.panHalf, dt); mv.z = damp(mv.z, clamp((aim.z - mv.az) / dt, -F.panMax, F.panMax), F.panHalf, dt); }
        mv.ax = aim.x; mv.az = aim.z; mv.ok = true;
        gx += mv.x * F.panLead; gz += mv.z * F.panLead;
      }
      const pull = F && opts && opts.caster >= 0, half = pull ? SP.pullPos : F ? F.posHalf : C.smoothing.posHalfLifeSec;
      cur.x = damp(cur.x, gx, half, dt);
      cur.z = damp(cur.z, gz, half, dt);
      cur.hx = damp(cur.hx, aim.hx, LIFT_HALF_LIFE, dt);
      if (F) zoom(F, dt, pull); else cur.dist = damp(cur.dist, aim.dist, C.smoothing.zoomHalfLifeSec, dt);
      pose(match, alpha, opts);
    },
    snap(match, opts) {
      mem.ok = mv.ok = false; zm.v = 0; zm.on = 0; zm.hold = 0; zm.back = 0;
      if (match && match.ball) { if (view.frame) for (let k = 0; k < 3; k++) { mem.ok = false; frameAim(match, 1, opts, view, aim, mem, 0, k ? aim.dist : 0); } else viewAim(match, 1, opts, view, aim); }
      cur.x = aim.x; cur.z = aim.z; cur.hx = aim.hx; cur.dist = aim.dist; cur.sign = attackSign(match); cur.ready = true; cur.jump = false;
      ballJumped(match, 1);
      bl.t = 1;
      pose(match, 1, opts);
    },
  };
  return api;
}
