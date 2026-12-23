// src/gfx/camera/goalseq.js — 골 연출의 카메라 (FEEL F-11 · F-12 ①–③). 담당 feel-build 그림 줄기.
// 정지 프레임(보던 방향 그대로 공과 골망으로 당겨 끊는다) → 골망 카메라 → 넣은 선수의 마무리 → 정면 축하.
// 경기 장면에서만 쓴다: CameraDirector.load 가 처음 받는다 (타이틀까지의 받기에 들지 않게). cam = CameraDirector, H = camera.js 의 도우미.

import * as THREE from '../three.js';
import { BALANCE } from '../../data/index.js';
import { EXTRA_SHOTS, smooth01 } from './shots.js';

const TICK = 1 / (BALANCE.tickRate || 60);
const CAM = BALANCE.camera;
const DEG = Math.PI / 180;
const MG = (BALANCE.match && BALANCE.match.goal) || {};
const GOAL_NET_TICKS = MG.netCamTicks ?? 40;
const GOAL_NET_SEC = GOAL_NET_TICKS * TICK;
const GOAL_FREEZE_SEC = (BALANCE.feel.classes.goal && typeof BALANCE.feel.classes.goal.hitStop === 'number' ? BALANCE.feel.classes.goal.hitStop : 0) * TICK;
const GSEQ = BALANCE.feel.goalSeq || {};
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
function lerpN(a, b, t) { return a + (b - a) * t; }
function rotY(v, a, out) {
  const c = Math.cos(a), s = Math.sin(a);
  return out.set(v.x * c + v.z * s, 0, v.z * c - v.x * s);
}

/** 골 연출의 샷 (k 0…1, s 장면 값, pos · look 에 쓴다 → 시야각) */
export const GOAL_FNS = Object.freeze({
  /** 골망 카메라 (GDD 12장 "골문 안에서 밖을 보는" · FEEL F-11): 그물 안 뒤쪽 구석, 크로스바 아래에서 들어오는 공을 따라 돈다 —
   *  골문 입구로 넘어오는 공(뒤로 넣은 선수) → 그물에 박혀 출렁이는 공. s.ball 은 camera.js 가 매 프레임 지금 공 자리로 고쳐 쓴다.
   *  그물 뒤(골문 밖)에 두면 뒤쪽 틀과 골라인에 선 선수가 화면을 가렸다. 그물 안에는 선수가 들어오지 않는다 (20.1절) */
  goalNet(k, s, pos, look) {
    const F = BALANCE.field, G = F.goal;
    const side = Math.sign(s.C.x) || 1;
    const gw = G.halfWidth ?? 2.75;
    const bz = Math.max(-gw, Math.min(gw, s.ball.z || 0));
    // 공의 반대쪽 구석이라 들어오는 공이 화면 안에 남는다. camera.js 가 선수가 붙은 쪽을 피해 cornerZ 를 정해 준다
    const corner = Number.isFinite(s.cornerZ) ? s.cornerZ : -(Math.sign(bz) || 1) * gw * 0.45;
    // 가슴 높이: 무릎 높이(0.8 m)에서는 높이 든 공을 올려다보다가 하늘만 찍혔다. 더 높이면 바닥만 내려다본다
    pos.set(side * (F.halfLength + G.depth - 0.3), GSEQ.netCamHeight ?? 0.8, corner);
    _a.set(side * (F.halfLength - 3.2), 1.0, bz * 0.6);                              // 골문 앞 (넣은 선수 쪽)
    // 공이 카메라 곁을 스쳐 지나가도 고개가 홱 돌지 않게: 공이 카메라에서 이만큼은 떨어져 있다고 보고 본다
    const dx = s.ball.x - pos.x, dz = s.ball.z - pos.z, d = Math.hypot(dx, dz);
    const kk = d < 1.1 ? 1.1 / Math.max(0.05, d) : 1;
    _b.set(pos.x + dx * kk, Math.max(0.25, Math.min(G.height, s.ball.y || 0.5)), pos.z + dz * kk);
    const L = GSEQ.netCamLook || [0.45, 0.85];
    look.copy(_a).lerp(_b, L[0] + (L[1] - L[0]) * smooth01(k * 2.5));
    look.y = Math.min(look.y, GSEQ.netCamLookMax ?? 9);
    return GSEQ.netCamFov ?? 52;
  },
  /** 넣은 선수의 마무리 (F-11 — 축하 앞 20f): 앞 옆 중간 거리에서 온몸을 잡고 다가간다. s = { C, f(앞), l(옆) } */
  goalFollow(k, s, pos, look) {
    const g = GSEQ;
    onScorer(s);
    const d0 = g.followDist ?? 6.2, d1 = (g.celebDist ?? 3.5) + 0.9;
    const d = d0 + (d1 - d0) * smooth01(k);
    pos.copy(s.C).addScaledVector(s.f, d).addScaledVector(s.l, 1.3);
    pos.y = (g.celebHeight ?? 1.4) + 0.2;
    look.copy(s.C); look.y = 1.15;
    return (g.celebFov ?? 35) + 4;
  },
  /** 골 축하 (F-12 ③): 넣은 선수 정면 가까이 — 거리 3.5 m · 높이 1.4 m · FOV 35°. 천천히 옆으로 돌며 다가간다 */
  goalCeleb(k, s, pos, look) {
    const g = GSEQ;
    onScorer(s);
    const d1 = g.celebDist ?? 3.5;
    const d = d1 + 0.9 * (1 - smooth01(k * 4));
    const a = (g.celebArcDeg ?? 14) * DEG * (k - 0.2);
    rotY(s.f, a, _a);
    pos.copy(s.C).addScaledVector(_a, d).addScaledVector(s.l, 1.3 * (1 - smooth01(k * 4)));
    pos.y = g.celebHeight ?? 1.4;
    look.copy(s.C); look.y = g.celebLookY ?? 1.2;
    return g.celebFov ?? 35;
  },
});

export function onGoal(cam, ev, match, H) {
  const sc = cam._playerPos(match, ev.scorer, new THREE.Vector3());
  const net = { C: new THREE.Vector3(ev.x >= 0 ? 1 : -1, 0, ev.z || 0), ball: new THREE.Vector3(ev.x || 0, ev.y || 0.5, ev.z || 0) };
  net.cornerZ = H.netCornerZ(match, net.C.x, ev.z || 0);
  const netUntil = (m) => !m || m.phase !== 'goal' || m.phaseTick >= GOAL_NET_TICKS;
  // 골의 정지(G10): 보던 방향 그대로 공과 골문으로 당겨 끊는다 — 섞지 않는다. 공이 그물로 들어가는 그림이 크게 선 채 줌 펀치가 들어간다.
  // 정지가 풀리면 골망 카메라로 끊는다 (F-11: 정지 프레임에 공 ≥ 8 px · 섞는 프레임 0)
  if (GOAL_FREEZE_SEC > 0 && !cam._cur) {
    const fr = goalFreezePose(cam, ev, match);
    cam._start('goalFreeze', EXTRA_SHOTS.driven, fr, GOAL_FREEZE_SEC + 1.5 * TICK, { blend: 0, until: (m) => !m || m.phase !== 'goal' || (m.time && m.time.hitStop <= 0 && m.phaseTick > 1) });
    cam._queueShot('goalNet', GOAL_FNS.goalNet, net, GOAL_NET_SEC, { blend: 0, until: netUntil });
  } else cam._start('goalNet', GOAL_FNS.goalNet, net, GOAL_NET_SEC, { blend: 0, until: netUntil });
  // 도전 모드의 구장: 사람과 관중석이 뒤에 오는 쪽에서 잡는다 (stage/venuecam.js). 영웅 경기의 경기장에는 goalCam 이 없다
  const arena = cam.ctx.stage && cam.ctx.stage.active;
  if (arena && arena.goalCam && arena.goalCam.shoot(cam, match, GOAL_FNS)) return;
  // 넣은 선수: 마무리 20f → 정면 축하 (F-12 ③). 자책골 · 넣은 선수 없음 = 옛 궤도
  const p = match && match.players ? match.players[ev.scorer] : null;
  if (!p || ev.own) {
    const orbit = { C: sc, angle0: H.orbitStartAngle(match, sc, ev.scorer) };
    cam._queueShot('goalOrbit', EXTRA_SHOTS.goalOrbit, orbit, CAM.goal.orbitTicks * TICK, { blend: 0 });
    return;
  }
  const front = frontAngle(match, sc, ev.scorer, p.yaw || 0, H);
  cam.celebYaw = front;                                // 축하 카메라가 서는 쪽 — 뛰어오는 동료의 자리(replay.js)가 읽는다
  const cs = { C: sc, who: p, f: new THREE.Vector3(Math.sin(front), 0, Math.cos(front)), l: new THREE.Vector3() };
  cs.l.set(cs.f.z, 0, -cs.f.x);
  const followTicks = GSEQ.followTicks ?? 20;
  cam._queueShot('goalFollow', GOAL_FNS.goalFollow, cs, followTicks * TICK, { blend: 0, until: (m) => !m || m.phase !== 'goal' || m.phaseTick >= GOAL_NET_TICKS + followTicks });
  const celebTicks = BALANCE.match && BALANCE.match.goal ? BALANCE.match.goal.celebrateTicks : 120;
  cam._queueShot('goalCeleb', GOAL_FNS.goalCeleb, cs, Math.max(20, celebTicks - followTicks) * TICK, { blend: 0.2, endless: true });
}

/** 골 정지 프레임의 자세: 지금 보는 방향을 그대로 두고, 공과 골망 사이를 보며 공이 freezePxPerM 로 보일 만큼 다가선다 (물러나지는 않는다) */
function goalFreezePose(cam, ev, match) {
  const F = BALANCE.field;
  const side = ev.x >= 0 ? 1 : -1;
  const p = cam._pose;
  const dir = cam._tmp.copy(p.look).sub(p.pos);
  if (dir.lengthSq() < 1e-6) dir.set(0, -0.6, -0.8);
  dir.normalize();
  const b = match && match.ball ? match.ball : ev;
  const w = GSEQ.freezeNetBias ?? 0.35;
  const focus = new THREE.Vector3(
    lerpN(b.x ?? ev.x, side * (F.halfLength + 1), w),
    lerpN(Math.max(0.2, b.y ?? 0.5), 1.2, w),
    lerpN(b.z ?? ev.z ?? 0, 0, w),
  );
  const fov = cam._fovBase;
  // 내려다보는 시점일수록 공의 '선 높이'가 눌려 보인다 (세로 0.22 m 가 화면에서 cos(내려다보는 각) 배) → 그만큼 더 다가선다
  const flat = Math.max(0.35, Math.hypot(dir.x, dir.z));
  const pxPerM = Math.max(GSEQ.freezePxPerM ?? 52, (GSEQ.freezeBallPx ?? 9.5) / (0.22 * flat));
  const want = 360 / (pxPerM * Math.tan((fov * Math.PI) / 360));
  // 거리는 공에서 잰다 (보는 점은 공과 골망 사이라 공이 조금 더 멀 수 있다)
  const ballDepth = ((b.x ?? ev.x) - focus.x) * dir.x + (Math.max(0.2, b.y ?? 0.5) - focus.y) * dir.y + ((b.z ?? ev.z ?? 0) - focus.z) * dir.z;
  const d = Math.min(want - Math.max(0, ballDepth), Math.max(4, p.pos.distanceTo(focus)));
  // 공을 화면 한가운데보다 조금 아래에 둔다: 한가운데 위쪽에는 골 배너와 넣은 선수 이름이 뜬다 (HUD) — 글자가 공을 덮지 않게.
  // 보는 방향은 그대로 두고 카메라와 보는 점을 화면 위쪽으로 같이 민다 (화면 높이의 freezeDrop 만큼)
  const dist = Math.max(4, d);
  const up = (GSEQ.freezeDrop ?? 0.09) * 2 * dist * Math.tan((fov * Math.PI) / 360);
  if (up > 0) focus.set(focus.x - (dir.x * dir.y / flat) * up, focus.y + flat * up, focus.z - (dir.z * dir.y / flat) * up);
  return { pos: focus.clone().addScaledVector(dir, -dist), look: focus, fov };
}

/** 넣은 선수가 골 뒤에도 몇 걸음 더 달린다 → 축하 카메라는 골이 난 자리가 아니라 지금의 그를 찍는다 */
function onScorer(s) { if (s.who) { s.C.x = s.who.x; s.C.z = s.who.z; } }

/** 순수 함수: 넣은 선수의 정면(yaw)을 기본으로, 축하 카메라 자리를 막는 선수가 가장 적은 각. 골문 안 · 경기장 밖으로는 서지 않는다 */
function frontAngle(match, sc, scorer, yaw, H) {
  const F = BALANCE.field;
  const d = GSEQ.celebDist ?? 3.5;
  let best = yaw, bestCost = Infinity;
  for (const off of H.offsets()) {
    const a = yaw + off;
    const cx = sc.x + Math.sin(a) * d, cz = sc.z + Math.cos(a) * d;
    let cost = Math.abs(off) * 0.5 + H.blockers(match, scorer, cx, cz, sc.x, sc.z) * 2;
    if (Math.abs(cx) > F.halfLength - 0.4 || Math.abs(cz) > F.halfWidth + 1.5) cost += 3;
    if (cost < bestCost) { bestCost = cost; best = a; }
  }
  return best;
}
