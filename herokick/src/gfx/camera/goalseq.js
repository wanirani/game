// src/gfx/camera/goalseq.js — 골 장면의 카메라 (FEEL F-11 · F-12). 담당 feel-build 그림 줄기.
//# allFunctionsCalledOnLoad
// 골이 먼저, 그다음 넣은 선수. 화면은 한 번만 바뀐다:
//   goalWatch  공이 줄을 넘는 순간부터 netCamTicks. 플레이어가 보던 쪽 그대로 — 끊지도 돌아서지도 않는다 — 공 · 그물 · 골키퍼로 한 번에 다가가 선다
//   goalCeleb  넣은 선수의 정면. 그가 이미 화면 안이고 카메라가 갈 길이 짧으면 moveTicks 에 걸쳐 천천히 옮겨 가고, 아니면 겹쳐 넘긴다(gfx/dissolve.js) — 경기장을 가로질러 날지 않는다
// 경기 장면에서만 쓴다: CameraDirector.load 가 처음 받는다 (타이틀까지의 받기에 들지 않게). cam = CameraDirector.

import * as THREE from '../three.js';
import { BALANCE } from '../../data/index.js';
import { goalPlan, NET, CELEB } from '../goalplan.js';
import { clearSight } from '../stage/sight.js';

const TICK = 1 / (BALANCE.tickRate || 60);
const DEG = Math.PI / 180;
const GSEQ = BALANCE.feel.goalSeq || {};
const WATCH = GSEQ.watch || {};
const CHANGE = GSEQ.change || {};
const F = BALANCE.field;
const ZOOM = Math.min(0, (BALANCE.feel.classes && BALANCE.feel.classes.goal && BALANCE.feel.classes.goal.zoom || [0])[0]);      // 1부 내내 걸려 있는 줌 (도)
const _b = new THREE.Vector3();
const _v = { yaw: 0, pitch: 0 };
const TURNS = [0, 0.35, -0.3, 0.7, 1];             // clearView 가 견주는 각 (turnMaxDeg 의 몇 배, + 가 골문 앞쪽)
const SPOTS = [[0.4, 1, 0.5], [1.5, 0.9, 1.8], [1.7, 0, 3], [0.9, 0, 0.8]];     // 공이 갈 자리: 줄에서 m · 높이의 몫 · 무게
const EYE_OUT = [1.2, 0.55];                       // 골라인 뒤로 눈이 설 수 있는 거리 = [0] + 눈높이 × [1] (m). 끝 관중석은 1.5 + 0.57 × 눈높이부터 stands.js 가 통째로 감춘다 (여덟 구장이 같다)
const EDGE = 0.66, FOOT = -0.92, LEAN = 0.22;      // lean: 넣은 선수가 설 화면 자리(가운데에서 −1…1) · 발이 내려갈 수 있는 곳 · 돌리는 최대 (화면 반폭의 몫)
const _a = new THREE.Vector3();
const _c = new THREE.Vector3();
function lerpN(a, b, t) { return a + (b - a) * t; }
const clampN = (v, a, b) => (v < a ? a : v > b ? b : v);
function rotY(v, a, out) {
  const c = Math.cos(a), s = Math.sin(a);
  return out.set(v.x * c + v.z * s, 0, v.z * c - v.x * s);
}
/** 바로 떠나 부드럽게 선다 (넘어갔다 돌아오지 않는다) */
const easeOut = (u) => 1 - (1 - clampN(u, 0, 1)) ** (WATCH.ease ?? 2.4);

/** 골 연출의 샷 (k 0…1, s 장면 값, pos · look 에 쓴다 → 시야각) */
export const GOAL_FNS = Object.freeze({
  /** 골 보기: 떠난 자세(s.p0 · s.l0)에서 다가선 자세로 inTicks 에 한 번. 그 뒤로는 공을 아주 조금 따라가며 천천히 더 다가선다. s.ball 은 camera.js 가 매 프레임 고쳐 쓴다 */
  goalWatch(k, s, pos, look) {
    const t = k * NET, dt = Math.max(0, t - s.t) * TICK;
    s.t = t;
    // 보는 점: 그물 한가운데와 공 사이. 공이 빨라도 화면이 홱 돌지 않게 늦춰 따라간다
    const g = 1 - Math.exp(-dt / (WATCH.lagSec ?? 0.16));
    watchFocus(s.ball, s.side, _a);
    s.focus.lerp(_a, g);
    const e = easeOut(t / (WATCH.inTicks ?? 36));
    const d = s.dist * (1 - (WATCH.creep ?? 0.05) * k);
    const up = s.up * d;
    _a.set(s.focus.x + s.ux * up, s.focus.y + s.uy * up, s.focus.z + s.uz * up);
    _c.set(_a.x + s.lx * d, _a.y + s.ly * d, _a.z + s.lz * d);          // 가장자리의 넣은 선수 쪽으로 고개만 조금 (lean)
    look.copy(s.l0).lerp(_c, e);
    _a.addScaledVector(s.dir, -d);
    pos.copy(s.p0).lerp(_a, e);
    return s.fov;
  },
  /** 골 축하: 넣은 선수 정면. 아주 천천히 옆으로 돌며 조금 다가간다 */
  goalCeleb(k, s, pos, look) {
    const g = GSEQ;
    onScorer(s);
    const a = (g.celebArcDeg ?? 10) * DEG * (k - 0.35) * (s.arc || 1);      // arc −1: 동료들이 화면 오른쪽에 모인 골은 반대로 돈다 (stage/venuecam.js)
    rotY(s.f, a, _a);
    pos.copy(s.C).addScaledVector(_a, (g.celebDist ?? 4.6) * (1.05 - 0.08 * k));
    pos.y = g.celebHeight ?? 1.4;
    look.copy(s.C); look.y = g.celebLookY ?? 1.2;
    return g.celebFov ?? 35;
  },
});

/** 1부가 보는 점: 그물 한가운데 → 공 쪽으로 ballBias 만큼 */
function watchFocus(b, side, out) {
  const w = WATCH.ballBias ?? 0.5;
  return out.set(
    lerpN(side * (F.halfLength + 0.9), clampN(b.x, -F.halfLength - 2, F.halfLength + 2), w),
    lerpN(1.0, clampN(b.y, 0.2, 2), w),
    lerpN(0, clampN(b.z, -F.goal.halfWidth, F.goal.halfWidth), w),
  );
}

export function onGoal(cam, ev, match) {
  const p = cam._pose;
  const side = ev.x >= 0 ? 1 : -1;
  const b = match && match.ball ? match.ball : ev;
  const ball = new THREE.Vector3(b.x ?? ev.x, Math.max(0.2, b.y ?? 0.5), b.z ?? ev.z ?? 0);
  const w = watchScene(cam, p, side, ball, match);
  const until = (m) => !m || m.phase !== 'goal' || m.phaseTick >= NET;
  cam._start('goalWatch', GOAL_FNS.goalWatch, w, NET * TICK, { blend: 0, fovKeep: true, until });
  // 1부 카메라가 서는 자리 → 공을 가리는 사람 · 축하 카메라의 방향 (goalplan.js)
  const end = { x: w.focus.x - w.dir.x * w.dist, y: w.focus.y - w.dir.y * w.dist, z: w.focus.z - w.dir.z * w.dist };
  const h = Math.hypot(w.dir.x, w.dir.z) || 1;
  // 카메라가 갈 길: 짧고 그가 이미 화면 안에 있으면(눈이 갈 곳을 안다) 천천히 옮겨 가고, 아니면 겹쳐 넘긴다
  const aspect = cam.camera ? cam.camera.aspect : 16 / 9;
  const isFar = (P) => {
    if (CHANGE.by === 'dissolve' || CHANGE.by === 'move') return CHANGE.by === 'dissolve';
    const go = Math.hypot(P.x + Math.sin(P.yaw) * P.dist - end.x, P.z + Math.cos(P.yaw) * P.dist - end.z);
    return !(go <= (CHANGE.moveMax ?? 7) && inShot(w, ball, P, aspect));
  };
  const half = Math.tan(((GSEQ.celebFov ?? 35) * DEG) / 2) * aspect;
  const plan = match && match.players ? goalPlan(match, ev, { x: w.dir.x / h, z: w.dir.z / h }, end, { half, isFar }) : null;
  cam.goalPlan = plan;
  veil(cam, w, end, aspect, plan, match);
  if (!plan) return;
  plan.tick = match.goal ? match.goal.tick : -1;
  plan.seen = lean(w, seenAt(w, ball, plan, aspect), aspect);      // '골!!' 이 그를 비켜서게 (ui/hud.js _goalNudge)
  // 도전 모드의 구장: 사람과 관중석이 뒤에 오는 쪽에서 잡는다 (stage/venuecam.js). 영웅 경기의 경기장에는 goalCam 이 없다
  const arena = cam.ctx.stage && cam.ctx.stage.active;
  if (arena && arena.goalCam && arena.goalCam.shoot(cam, match, GOAL_FNS, plan)) return;
  const who = match.players[plan.star];
  const f = new THREE.Vector3(Math.sin(plan.yaw), 0, Math.cos(plan.yaw));
  const cs = { C: new THREE.Vector3(plan.x, 0, plan.z), who, f, l: new THREE.Vector3(f.z, 0, -f.x) };
  cam._queueShot('goalCeleb', GOAL_FNS.goalCeleb, cs, CELEB * TICK, plan.far ? { blend: 0, fovKeep: true, endless: true } : { blend: (CHANGE.moveTicks ?? 38) * TICK, lead: CHANGE.lookLead ?? 1.15, endless: true });
}

/**
 * 막 뒤에서 골의 순간을 여섯 번 해 본다 (scenes/match.js 의 lift). 자리 고르기와 앞을 막는 소품 찾기는 첫 골에서 처음 도는데, 브라우저가 그제야 코드를 짜느라 느린 기계에서 그림 두 장이 늦었다.
 * 아무것도 남기지 않는다: 샷은 껍데기 카메라에 걸고, 감춘 소품은 바로 되돌린다. 난수를 쓰지 않는다
 */
export function* rehearse(cam, match) {
  const arena = cam.ctx.stage && cam.ctx.stage.active;
  const stub = { _pose: cam._pose, _cur: null, _follow: cam._follow, _fovBase: cam._fovBase, camera: cam.camera, ctx: cam.ctx, goalPlan: null, _start() {}, _queueShot() {} };
  for (let i = 0; i < 6; i++) {
    const side = i & 1 ? -1 : 1, who = match.players.find((p, k) => !p.isGK && p.team === (i & 1) && k % 5 === 1 + (i >> 1));
    if (!who) continue;
    onGoal(stub, { type: 'goal', x: side * (F.halfLength + 0.5), y: 0.6, z: (i - 2.5) * 0.6, team: who.team, scorer: who.id, own: false }, match);
    if (arena && arena.veil) { arena.veil(null); arena.veil = null; }
    yield i;
  }
}

/** 이긴 경기의 끝 (gfx/endview.js): 골 없이 넣은 선수 토막만. match 는 골 단계인 척하는 껍데기다 → 자리 | null. 늘 겹쳐 넘긴다 */
export function onWin(cam, match) {
  const p = cam._pose, g = match.goal, aspect = cam.camera ? cam.camera.aspect : 16 / 9;
  const dx = p.look.x - p.pos.x, dz = p.look.z - p.pos.z, h = Math.hypot(dx, dz) || 1;
  const plan = goalPlan(match, g, { x: dx / h, z: dz / h }, null, { half: Math.tan(((GSEQ.celebFov ?? 35) * DEG) / 2) * aspect });
  cam.goalPlan = plan;
  if (!plan) return null;
  plan.tick = g.tick;
  const start = { ctx: cam.ctx, _queueShot: (name, fn, s, dur, opts) => cam._start(name, fn, s, dur, opts) }, arena = cam.ctx.stage && cam.ctx.stage.active;
  if (arena && arena.goalCam && arena.goalCam.shoot(start, match, GOAL_FNS, plan)) return plan;
  const f = new THREE.Vector3(Math.sin(plan.yaw), 0, Math.cos(plan.yaw));
  cam._start('goalCeleb', GOAL_FNS.goalCeleb, { C: new THREE.Vector3(plan.x, 0, plan.z), who: null, f, l: new THREE.Vector3(f.z, 0, -f.x) }, CELEB * TICK, { blend: 0, fovKeep: true, endless: true });
  return plan;
}

/** 골문과 카메라 사이의 소품을 1부 동안 감춘다. 겹쳐 넘기는 골은 넘어가는 틱에, 옮겨 가는 골은 다시 보기나 킥오프로 넘어갈 때 되돌린다 (되돌아오는 것이 보이지 않게) */
function veil(cam, w, end, aspect, plan, match) {
  const arena = cam.ctx.stage && cam.ctx.stage.active;
  if (!arena || !arena.placed || !match) return;
  if (arena.veil) { arena.veil(null); arena.veil = null; }
  const back = clearSight(arena, { from: w.p0, eye: _b.set(end.x, end.y, end.z), look: w.focus, fov: w.fov, aspect });
  if (!back) return;
  const until = plan && plan.far ? NET : NET + CELEB, goal = match.goal;
  arena.veil = (m) => {
    if (m && m.phase === 'goal' && m.goal === goal && m.phaseTick < until) return true;
    back();
    return false;
  };
  arena.veil.ids = back.ids;
}

/** 1부가 끝나는 자세(공은 그물 바닥에, 카메라는 다 다가선 자리)에서 넣은 선수의 가슴이 보일 곳: x · y 는 화면 가운데에서 −1…1, m 은 1 m 가 차지하는 화면 높이의 몫. 카메라 뒤면 null */
function seenAt(w, ball, plan, aspect) {
  const D = w.dist * (1 - (WATCH.creep ?? 0.05)), d = w.dir, h = Math.hypot(d.x, d.z) || 1;
  watchFocus(_b.set(w.side * (F.halfLength + 1.5), 0.2, ball.z), w.side, _a);
  const x = plan.x - (_a.x + w.ux * w.up * D - d.x * D), y = 1 - (_a.y + w.uy * w.up * D - d.y * D), z = plan.z - (_a.z + w.uz * w.up * D - d.z * D);
  const depth = x * d.x + y * d.y + z * d.z;
  if (depth < 1) return null;
  const t = Math.tan(((w.fov + ZOOM) * DEG) / 2) * depth;
  const side = (z * d.x - x * d.z) / h, up = y * h - ((x * d.x + z * d.z) / h) * d.y;
  return { x: side / (t * aspect), y: up / t, m: 1 / (2 * t) };
}

/** 넣은 선수가 화면 가장자리에 잘려 서면 그쪽으로 고개를 조금 돌린다. 눈의 자리는 그대로라 공을 가리는 것이 바뀌지 않는다 */
function lean(w, s, aspect) {
  if (!s || Math.abs(s.x) > 1.25 || s.y < -1.25) return s;            // 어차피 화면 밖이면 공을 가운데에 둔다
  const dx = Math.sign(s.x) * clampN(Math.abs(s.x) - EDGE, 0, LEAN), dy = -clampN(FOOT - (s.y - 2.2 * s.m), 0, LEAN);
  if (!dx && !dy) return s;
  const t = Math.tan(((w.fov + ZOOM) * DEG) / 2), h = Math.hypot(w.dir.x, w.dir.z) || 1, r = dx * t * aspect, u = dy * t;
  w.lx = (-w.dir.z / h) * r + w.ux * u; w.ly = w.uy * u; w.lz = (w.dir.x / h) * r + w.uz * u;
  return { x: s.x - dx, y: s.y - dy, m: s.m };
}

/** 그 자세에서 넣은 선수가 화면 안에 있는가 (가장자리 12% 는 뺀다) */
function inShot(w, ball, plan, aspect) {
  const s = seenAt(w, ball, plan, aspect);
  return !!s && Math.abs(s.x) < 0.88 && Math.abs(s.y) < 0.88;
}

/** 다가선 자세: 지금 보는 수평 방향을 지키고(공이 기둥에 가릴 때만 조금 돈다 — clearView), 공이 pxPerM 로 보일 거리에 선다. 물러나지는 않는다 */
function watchScene(cam, p, side, ball, match) {
  const dir = new THREE.Vector3().copy(p.look).sub(p.pos);
  if (dir.lengthSq() < 1e-6) dir.set(0.35, -0.6, -0.75);
  dir.normalize();
  let yaw = Math.atan2(dir.x, dir.z), pitch = Math.asin(clampN(-dir.y, -1, 1));
  if (!cam._cur && cam._follow) pitch -= cam._follow.steep;            // 추적 시점은 물러날수록 더 내려다본다: 다가가는 이 카메라는 가까이서 보던 각으로 (그물의 뒤 가로대가 공을 가리지 않게)
  if (WATCH.pitchDeg > 0) pitch = clampN(pitch, Math.min(pitch, WATCH.pitchDeg * DEG), WATCH.pitchDeg * DEG);
  const fov = Math.min(cam._fovBase, WATCH.fovMax ?? 44);
  const focus = watchFocus(ball, side, new THREE.Vector3());
  const want = 360 / ((WATCH.pxPerM ?? 62) * Math.tan((fov * DEG) / 2));
  const dist = clampN(want, 5, Math.max(5, p.pos.distanceTo(focus)));
  clearView(match, ball, side, dist, yaw, pitch, _v);
  yaw = _v.yaw; pitch = _v.pitch;
  const c = Math.cos(pitch);
  dir.set(Math.sin(yaw) * c, -Math.sin(pitch), Math.cos(yaw) * c);
  // 공을 화면 한가운데보다 drop 만큼 아래에 둔다: 위쪽은 '골!!' 의 자리다
  const flat = Math.max(0.2, Math.hypot(dir.x, dir.z));
  const up = (WATCH.drop ?? 0.06) * 2 * Math.tan((fov * DEG) / 2);
  return {
    p0: p.pos.clone(), l0: p.look.clone(), dir, dist, fov, side, focus, ball, t: 0,
    up, ux: (-dir.x * dir.y) / flat, uy: flat, uz: (-dir.z * dir.y) / flat, lx: 0, ly: 0, lz: 0,
  };
}

/**
 * 그물 속 공이 기둥 · 가로대 · 광고판 · 골키퍼에 가리지 않는 수평각과 내려다보는 각 → out.yaw · out.pitch. 보던 각에서 골문 앞쪽으로 turnMax 까지(반대쪽은 그 절반)만 견준다
 * 눈이 끝 관중석 안에 드는 각은 피한다.
 * — 다가서는 한 번의 움직임 안에서 살짝 도는 것이지 다른 쪽으로 넘어가지 않는다. 공이 갈 자리는 어림이다: 줄 바로 뒤 → 그물 → 떨어져 멎는 자리(대개 그물 밑, 센 공은 튀어나와 줄 가까이)
 */
function clearView(match, ball, side, dist, yaw, pitch, out) {
  out.yaw = yaw; out.pitch = pitch;
  const max = (WATCH.turnMaxDeg ?? 0) * DEG, b = match && match.ball;
  if (!(max > 0) || !b) return out;
  const L = F.halfLength, G = F.goal, want = side > 0 ? Math.PI / 2 : -Math.PI / 2;            // 골문을 정면으로 보는 방향
  const to = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)) >= 0 ? 1 : -1;
  const slope = Math.abs(b.vx) > 1 ? clampN((b.vz || 0) / Math.abs(b.vx), -1, 1) : 0;
  const w = G.halfWidth - 0.2, z0 = clampN(ball.z, -w, w), low = (WATCH.pitchLowDeg ?? 27) * DEG;      // 보던 각이 이보다 낮으면(격돌 뒤) 올려다 놓는 각이 된다
  let bc = Infinity;
  for (let n = 0; n < TURNS.length * 2; n++) {
    const u = TURNS[n >> 1], ph = n & 1 ? low : pitch, y = yaw + to * u * max, c = Math.cos(ph);
    let cost = Math.abs(u) * 0.8 + (n & 1 ? 0.5 : 0), ex = 0;
    for (let j = 0; j < SPOTS.length; j++) {
      const S = SPOTS[j], bx = side * (L + S[0]), by = Math.max(0.12, ball.y * S[1]), bz = clampN(z0 + slope * S[0], -w, w);
      watchFocus(_b.set(bx, by, bz), side, _a);
      const cx = _a.x - Math.sin(y) * c * dist, cy = _a.y + Math.sin(ph) * dist, cz = _a.z - Math.cos(y) * c * dist;
      ex = Math.max(ex, side * cx - L - EYE_OUT[0] - EYE_OUT[1] * cy);
      const dx = bx - cx, dy = by - cy, dz = bz - cz, k = (side * L - cx) / (dx || 1e-6);
      let hid = 0;
      if (k > 0 && k < 1) {                                           // 시선이 골라인의 면을 지난다: 기둥 · 가로대 · 광고판
        const zz = Math.abs(cz + dz * k), yy = cy + dy * k;
        if (yy < G.height + 0.2) hid = Math.max(hid, near(zz - G.halfWidth));
        if (zz < G.halfWidth + 0.1) hid = Math.max(hid, near(yy - G.height));
        if (zz > G.halfWidth && yy < 1.2) hid = 1.3;
      }
      const kz = ((cz > 0 ? 1 : -1) * G.halfWidth - cz) / (dz || 1e-6), xx = (cx + dx * kz) * side - L;
      if (kz > 0 && kz < 1 && xx > -0.1 && xx < G.depth + 0.1) hid = Math.max(hid, near(cy + dy * kz - G.height), near(xx - G.depth));      // 옆 그물의 위 · 뒤 기둥
      const kb = (side * (L + G.depth) - cx) / (dx || 1e-6);
      if (kb > 0 && kb < 1) {                                         // 골문 뒤에서 본다 (먹힌 골): 뒤 가운데 기둥 · 뒤 구석 기둥 · 뒤 가로대
        const zz = cz + dz * kb, yy = cy + dy * kb;
        if (yy < G.height + 0.2 && Math.abs(zz) < G.halfWidth + 0.4) hid = Math.max(hid, near(zz), near(Math.abs(zz) - G.halfWidth - 0.1), near(yy - G.height));
      }
      const D2 = dx * dx + dz * dz;
      for (const q of match.players) {
        if (q.state === 'out' || !q.isGK) continue;                   // 다른 사람은 옆으로 비킨다 (goalplan.js pickWalkers)
        const t = ((q.x - cx) * dx + (q.z - cz) * dz) / D2;
        if (t > 0.1 && t < 0.99 && Math.abs((q.x - cx) * dz - (q.z - cz) * dx) / Math.sqrt(D2) < 0.55 && cy + dy * t < 1.9) hid = Math.max(hid, 1);
      }
      cost += hid * S[2];
    }
    if (ex > 0) cost += 3 + ex * 8;                                   // 눈이 끝 관중석 안에 들면 그 관중석이 관중과 함께 통째로 사라진다
    if (cost < bc - 1e-6) { bc = cost; out.yaw = y; out.pitch = ph; }
  }
  return out;
}
/** 막대와 시선 사이 gap m → 가리는 몫 0…1 (0.4 m 넘게 떨어지면 0) */
const near = (gap) => clampN(1.3 - Math.abs(gap) / 0.32, 0, 1);

/** 넣은 선수가 골 뒤에도 몇 걸음 더 미끄러질 수 있다 → 축하 카메라는 지금의 그를 찍는다 */
function onScorer(s) { if (s.who) { s.C.x = s.who.x; s.C.z = s.who.z; } }
