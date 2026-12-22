// src/gfx/camera/shots.js — 연출 샷의 자세 (ARCHITECTURE 20.10 · 12.5절, BALANCE.camera). 담당 gfx-camera.
// 샷 하나 = (진행 k 0…1, 장면 값 s) → 카메라 자리 pos · 보는 점 look 에 쓰고 시야각(도)을 돌려준다. 모두 순수 함수.
// s = { C, f, l, Pc, advance, ... } — C 시전자 자리, f 목표 쪽 수평 단위 벡터, l 그 왼쪽, Pc 차는 점 (모두 Vector3).

import * as THREE from '../three.js';
import { BALANCE } from '../../data/index.js';
import { FLIGHT_CAM } from '../flightlook.js';

const CAM = BALANCE.camera;
const DEG = Math.PI / 180;

export function smooth01(k) { const t = Math.min(1, Math.max(0, k)); return t * t * (3 - 2 * t); }

/** 수평 벡터 v 를 y 축으로 a 라디안 돌린 것을 out 에 (왼쪽 = +a: f 를 l 쪽으로) */
function rotY(v, a, out) {
  const c = Math.cos(a), s = Math.sin(a);
  // l = (f.z, 0, −f.x) 이므로 f → l 쪽 회전은 (x, z) → (x c + z s, z c − x s)
  return out.set(v.x * c + v.z * s, 0, v.z * c - v.x * s);
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();

/** 거북선이 소환물 개체의 자리보다 뒤에 서는 거리 (m): 배를 그리는 쪽(fx/ship.js)과 찍는 쪽이 함께 읽는다 */
export const SHIP_BACK = 2.1;

/** 20.10절 표의 다섯 */
export const SHOTS = Object.freeze({
  orbit(k, s, pos, look) {
    const th = 120 * DEG * smooth01(k);
    rotY(_a.copy(s.f).negate(), th, _b);
    pos.copy(s.C).addScaledVector(_b, 4.5);
    pos.y += 1.6;
    _a.copy(s.C); _a.y += 1.2;
    const t = smooth01((k - 0.8) / 0.2);
    look.copy(_a).lerp(s.Pc, t);
    return 40;
  },
  low(k, s, pos, look) {
    pos.copy(s.C).addScaledVector(s.f, 2.6).addScaledVector(s.l, 0.8);
    pos.y += 0.35;
    _a.copy(s.C); _a.y += 1.6;
    look.copy(_a).lerp(s.Pc, smooth01(k));
    return 50;
  },
  top(k, s, pos, look) {
    rotY(s.f, 30 * DEG * smooth01(k), _b);
    pos.copy(s.C).addScaledVector(_b, -1.5);
    pos.y += 9;
    look.copy(s.C).lerp(s.Pc, smooth01(k));
    return 45;
  },
  side(k, s, pos, look) {
    pos.copy(s.C).addScaledVector(s.l, 6).addScaledVector(s.f, (s.advance || 0) * smooth01(k));
    pos.y += 1.3;
    look.copy(s.C).add(s.Pc).multiplyScalar(0.5);
    return 36;
  },
  dolly(k, s, pos, look) {
    const t = smooth01(k);
    _a.copy(s.C).addScaledVector(s.f, -7); _a.y += 2.2;
    _b.copy(s.C).addScaledVector(s.f, -3); _b.y += 1.4;
    pos.copy(_a).lerp(_b, t);
    look.copy(s.C).addScaledVector(s.f, 2); look.y += 1.2;
    return 50 + (42 - 50) * t;
  },
});

export const CAMERAS = Object.freeze(Object.keys(SHOTS));

/** 그 밖의 연출 샷 (12.5절): 첫 모습들 */
export const EXTRA_SHOTS = Object.freeze({
  /** 컷인 동안 시전자에게 다가감: 중계 시점에서 시전자 쪽으로 반쯤 */
  approach(k, s, pos, look) {
    const a = 40 * DEG;
    const d = 14 - 4 * smooth01(k);
    look.copy(s.C); look.y += 1.0;
    pos.set(s.C.x, s.C.y + Math.sin(a) * d, s.C.z + Math.cos(a) * d);
    return CAM.fovDeg;
  },
  /** 큰 배를 부르는 궁극기 (거북선 돌격): 소환과 발동 동작을 한 번에 잇는다. 이물 앞 옆에서 용머리와 지붕을 보다가, 배의 옆을 따라
   *  시전자 뒤쪽으로 돌아가 비행 카메라의 자리 가까이에서 끝난다. SHOTS.dolly 는 시전자 7 m 뒤, 곧 배 속에서 시작해 배가 판자로만 보였다.
   *  s.D = 배 가운데, s.n = 카메라가 서는 옆, s.pre = 앞 구간의 몫 */
  ship(k, s, pos, look) {
    const pre = s.pre, a = smooth01(Math.min(1, k / Math.max(0.05, pre))), t = smooth01((k - pre) / Math.max(0.05, 1 - pre));
    _a.copy(s.D).addScaledVector(s.f, 9.4 - 0.9 * a).addScaledVector(s.n, 6.2); _a.y = 2.5;
    _b.copy(s.D).addScaledVector(s.f, -4.6).addScaledVector(s.n, 8.4); _b.y = 4.6;
    const u = t * Math.PI / 2;                                             // 배를 가로지르지 않게 옆으로 부풀려 돈다
    pos.copy(_a).lerp(_b, t).addScaledVector(s.n, 2.6 * Math.sin(2 * u));
    _a.copy(s.D).addScaledVector(s.f, 1.3); _a.y = 1.5;
    _b.copy(s.C).addScaledVector(s.f, 1.2); _b.y = 1.4;
    look.copy(_a).lerp(_b, t);
    return 46 + 2 * t;
  },
  /** 비행 추적: 공 뒤 */
  chase(k, s, pos, look) {
    pos.copy(s.ball).addScaledVector(s.f, -CAM.special.chaseBehind);
    pos.y = Math.max(pos.y, 0) + CAM.special.chaseHeight;
    look.copy(s.ball).addScaledVector(s.f, 5);
    return CAM.special.chaseFovDeg;
  },
  /** 필살 슛의 비행 (PLAY3 2.7): 찬 점 뒤에 선 카메라 하나로 발사부터 격돌까지. 공을 따라 돌지 않는다 —
   *  s.pos · s.look 은 flightlook.js flightPose 가 한 번 정하고, 높이 뜬 공에만 보는 점을 s.lift 만큼 올린다 (camera.js _stepFlight) */
  flight(k, s, pos, look) {
    pos.copy(s.pos); look.copy(s.look);
    look.y += s.lift || 0;
    return FLIGHT_CAM.fov;
  },
  /** 격돌: 옆에서 기울여 */
  clash(k, s, pos, look) {
    pos.copy(s.C).addScaledVector(s.l, CAM.clash.sideDist).addScaledVector(s.f, -0.6);
    pos.y = CAM.clash.height + 0.3 * smooth01(k);
    look.copy(s.C); look.y = 1.1;
    return 42;
  },
  /** 골키퍼 격돌 (12.5 · 20.10절의 옆 샷): 공(C)과 골키퍼(G)를 한 화면에 — 둘 사이의 가운데를 옆에서 보고 천천히 다가간다.
   *  s.G 가 없으면 clash 와 같다. 기울임(dutch)은 camera.js 가 roll 로 얹는다 */
  /** 세이브의 low (격돌 앞머리): 골키퍼 앞 옆 낮은 자리에서 골키퍼의 온몸과 공을 한 화면에 담는다.
   *  SHOTS.low 는 시전자 2.6 m 앞 발목 높이에서 머리 위를 올려다봐서, 골키퍼에게 쓰면 화면 위 절반이 하늘이었다 —
   *  더 물러나 덜 올려다보고, 보는 점을 골키퍼 가슴과 공 사이에 둔다. s.C = 골키퍼, s.f = 경기장 쪽, s.ball = 격돌 점 */
  saveLow(k, s, pos, look) {
    const t = smooth01(k);
    pos.copy(s.C).addScaledVector(s.f, 3.9 - 0.5 * t).addScaledVector(s.l, 1.7);
    pos.y += 0.7;
    _a.copy(s.C); _a.y += 1.05;
    _b.copy(s.ball || s.Pc); _b.y = Math.min(2.2, Math.max(0.6, _b.y));
    look.copy(_a).lerp(_b, 0.4);
    return 46;
  },
  gkClash(k, s, pos, look) {
    if (!s.G) return EXTRA_SHOTS.clash(k, s, pos, look);
    const t = smooth01(k);
    const d = Math.hypot(s.G.x - s.C.x, s.G.z - s.C.z);
    _a.set((s.C.x + s.G.x) * 0.5, 0, (s.C.z + s.G.z) * 0.5);
    pos.copy(_a).addScaledVector(s.l, CAM.clash.sideDist + 0.45 * d - 0.8 * t).addScaledVector(s.f, -0.9);
    pos.y = CAM.clash.height + 0.3 * t;
    look.copy(_a); look.y = 1.1;
    return 42;
  },
  /** 다른 모듈이 놓는 카메라 (골의 정지 프레임 · 다시 보기 — gfx/replay.js): s = { pos, look, fov } 를 그대로 쓴다 */
  driven(k, s, pos, look) {
    pos.copy(s.pos); look.copy(s.look);
    return s.fov;
  },
  /** 넣은 선수 둘레를 돈다 */
  goalOrbit(k, s, pos, look) {
    const g = CAM.goal;
    const a = s.angle0 + Math.PI * 2 * g.orbitTurns * smooth01(k);
    pos.set(s.C.x + Math.sin(a) * g.orbitDist, g.orbitHeight + 0.6, s.C.z + Math.cos(a) * g.orbitDist);
    look.copy(s.C); look.y = 1.2;
    return 40;
  },
  /** 입장: 경기장을 끝에서 끝으로 훑는다 */
  intro(k, s, pos, look) {
    const t = smooth01(k);
    const x = -26 + 52 * t;
    pos.set(x * 0.8, 13 - 3 * t, 30 - 6 * t);
    look.set(x * 0.5, 0, -2);
    return 44;
  },
  /** 하프타임 · 경기 끝: 넓게 */
  wide(k, s, pos, look) {
    const a = 0.12 * Math.sin(k * Math.PI);
    pos.set(Math.sin(a) * 30, 34, 29);
    look.set(0, 0, -2);
    return 46;
  },
});

/** 디버그 시점 (?cam=, Alt+C). 공을 본다 */
export function debugPose(mode, ball, arg, pos, look, t) {
  const L = BALANCE.field.halfLength;
  switch (mode) {
    case 'top': pos.set(ball.x * 0.5, 62, ball.z * 0.5 + 0.01); look.set(ball.x * 0.5, 0, ball.z * 0.5); return 40;
    case 'side': pos.set(ball.x * 0.7, 2.2, 30); look.set(ball.x * 0.7, 1, 0); return 50;
    case 'goal0': pos.set(-L - 9, 6, 0); look.set(ball.x, 0.5, ball.z); return 55;
    case 'goal1': pos.set(L + 9, 6, 0); look.set(ball.x, 0.5, ball.z); return 55;
    case 'free': { const a = t * 0.12; pos.set(Math.sin(a) * 40, 22, Math.cos(a) * 40); look.set(0, 0, 0); return 45; }
    case 'fixed': {
      const v = Array.isArray(arg) && arg.length >= 6 ? arg : [0, 20, 26, 0, 0, 0];
      pos.set(v[0], v[1], v[2]); look.set(v[3], v[4], v[5]); return CAM.fovDeg;
    }
    default: return 0;
  }
}

/** 20.10절의 자르기: y ≥ 0.3 · |z| ≤ 30 · |x| ≤ 40 */
export function clampCamera(pos) {
  if (pos.y < 0.3) pos.y = 0.3;
  if (pos.z > 30) pos.z = 30; else if (pos.z < -30) pos.z = -30;
  if (pos.x > 40) pos.x = 40; else if (pos.x < -40) pos.x = -40;
  return pos;
}
