// src/gfx/camera/follow.js — 중계 추적 (GDD 12.1 · ARCHITECTURE 12.5절). 담당 gfx-camera.
// +Z 쪽 높은 곳에서 52° 로 내려다보는 Tecmo 식 중계 시점. 목표점 = 공 0.65 + 조종 선수 0.35 + 공 속도 × 0.25 초(최대 4 m),
// x ±15 · z ±7 로 자른다. 거리는 26 m (가까우면 21, 공이 빠르면 31, 높이 뜨면 더), 자리 반감기 0.18 초 · 거리 반감기 0.35 초.
// 프레임마다 새 객체를 만들지 않는다.

import * as THREE from '../three.js';
import { BALANCE } from '../../data/index.js';
import { damp, clamp } from '../../core/math.js';

const C = BALANCE.camera;
const WIDE_ASPECT = 16 / 9;

/** 화면비가 16:9 보다 좁으면 가로로 보이는 폭을 지키려고 거리를 늘린다 (최대 1.35 배). 순수 함수 */
export function aspectFactor(aspect) {
  if (!(aspect > 0) || aspect >= WIDE_ASPECT) return 1;
  return Math.min(1.35, WIDE_ASPECT / aspect);
}

function lerpN(a, b, t) { return a + (b - a) * t; }

/** 사람이 조종하는 선수 (팀 0 이 먼저, 없으면 팀 1, 없으면 −1) */
export function controlledId(match) {
  const t = match && match.teams;
  if (!t) return -1;
  for (const team of t) if (team && team.ctrl >= 0 && team.human >= 0) return team.ctrl;
  return -1;
}

/**
 * 목표점과 원하는 거리. out = { x, z, dist } 에 쓴다. 순수 함수 (match 를 읽기만)
 * opts = { preset: m, aspect, caster: id|-1, casterWeight, casterDistance }
 */
export function broadcastAim(match, alpha, opts, out) {
  const b = match.ball;
  const bx = lerpN(b.px ?? b.x, b.x, alpha), bz = lerpN(b.pz ?? b.z, b.z, alpha);
  const by = b.y || 0;
  const id = controlledId(match);
  const p = id >= 0 ? match.players[id] : null;
  let tx = bx, tz = bz;
  if (p) {
    const px = lerpN(p.px ?? p.x, p.x, alpha), pz = lerpN(p.pz ?? p.z, p.z, alpha);
    tx = bx * C.target.ballWeight + px * C.target.playerWeight;
    tz = bz * C.target.ballWeight + pz * C.target.playerWeight;
  }
  let lx = (b.vx || 0) * C.target.leadSec, lz = (b.vz || 0) * C.target.leadSec;
  const ll = Math.hypot(lx, lz);
  if (ll > C.target.leadMax) { lx *= C.target.leadMax / ll; lz *= C.target.leadMax / ll; }
  tx += lx; tz += lz;
  const speed = Math.hypot(b.vx || 0, b.vz || 0);
  let dist = C.distance;
  if (p && Math.hypot(p.x - b.x, p.z - b.z) < C.zoom.nearWhenDist) dist = C.distanceNear;
  if (speed > C.zoom.farWhenBallSpeed) dist = C.distanceFar;
  if (by > C.zoom.heightStart) dist += (by - C.zoom.heightStart) * C.zoom.perBallHeight;
  const caster = opts.caster ?? -1;
  if (caster >= 0 && match.players[caster]) {
    const cp = match.players[caster];
    const w = opts.casterWeight ?? C.special.casterWeight;
    tx = lerpN(tx, cp.x, w);
    tz = lerpN(tz, cp.z, w);
    dist = opts.casterDistance ?? C.special.casterDistance;
  }
  out.x = clamp(tx, -C.target.clampX, C.target.clampX);
  out.z = clamp(tz, -C.target.clampZ, C.target.clampZ);
  out.dist = (dist + (opts.preset || 0)) * aspectFactor(opts.aspect);
  return out;
}

/** 목표점 (x, 0, z) 와 거리 → 카메라 자리 (+Z 쪽, pitchDeg 로 내려다봄) */
export function broadcastPose(x, z, dist, pos, look) {
  const a = (C.pitchDeg * Math.PI) / 180;
  look.set(x, 0, z);
  pos.set(x, Math.sin(a) * dist, z + Math.cos(a) * dist);
}

/** 매끄러운 중계 추적. → { update(match, alpha, dt, opts), snap(match, opts), pos, look, aim } */
export function createFollow() {
  const aim = { x: 0, z: 0, dist: C.distance };
  const cur = { x: 0, z: 0, dist: C.distance, ready: false };
  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();
  return {
    pos, look, aim, cur,
    update(match, alpha, dt, opts) {
      if (match && match.ball) broadcastAim(match, alpha, opts, aim);
      if (!cur.ready) { cur.x = aim.x; cur.z = aim.z; cur.dist = aim.dist; cur.ready = true; }
      cur.x = damp(cur.x, aim.x, C.smoothing.posHalfLifeSec, dt);
      cur.z = damp(cur.z, aim.z, C.smoothing.posHalfLifeSec, dt);
      cur.dist = damp(cur.dist, aim.dist, C.smoothing.zoomHalfLifeSec, dt);
      broadcastPose(cur.x, cur.z, cur.dist, pos, look);
    },
    snap(match, opts) {
      if (match && match.ball) broadcastAim(match, 1, opts, aim);
      cur.x = aim.x; cur.z = aim.z; cur.dist = aim.dist; cur.ready = true;
      broadcastPose(cur.x, cur.z, cur.dist, pos, look);
    },
  };
}
