// src/gfx/camera/shots.js — 연출 샷의 자세 (ARCHITECTURE 20.10 · 12.5절, BALANCE.camera). 담당 gfx-camera.
//# allFunctionsCalledOnLoad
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

/** 높이 뛰어올라 차는 기술: 공(s.ball, camera.js 가 틱마다 적는다)을 따라 올려다보며 조금 물러난다. 공 위로 0.9 m, 공 아래로 2.6 m 가 든다 */
function liftToBall(s, pos, look, fov) {
  const up = s.ball ? s.ball.y - s.C.y : 0, w = smooth01((up - 0.9) / 1.2);
  if (w === 0) return fov;
  const dx = pos.x - s.C.x, dz = pos.z - s.C.z, r = Math.hypot(dx, dz) || 1;
  pos.x += (dx / r) * 1.5 * w; pos.z += (dz / r) * 1.5 * w;
  const h = Math.max(1.5, Math.hypot(s.ball.x - pos.x, s.ball.z - pos.z)), y0 = s.C.y - pos.y;
  const eb = Math.atan2(y0 + up + 0.9, h), ef = Math.atan2(y0 + Math.max(0, up - 2.6), h), half = ((eb - ef) / 2) * 1.2;
  look.y += (pos.y + Math.tan((eb + ef) / 2) * Math.hypot(look.x - pos.x, look.z - pos.z) - look.y) * w;
  return fov + (Math.max(fov, Math.min(60, (2 * half) / DEG)) - fov) * w;
}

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
    return liftToBall(s, pos, look, 40);
  },
  /** 발밑 앞에서 올려다본다: 온몸이 화면 높이의 절반을 넘고 발도 잘리지 않는다 (2.6 m 앞 0.35 m 에서는 위 절반이 하늘이고 다리가 잘렸다) */
  low(k, s, pos, look) {
    pos.copy(s.C).addScaledVector(s.f, 3.3 - 0.3 * smooth01(k)).addScaledVector(s.l, 1.3);
    pos.y += 0.5;
    _a.copy(s.C); _a.y += 1.05;
    look.copy(_a).lerp(s.Pc, 0.4 * smooth01(k));
    return liftToBall(s, pos, look, 46);
  },
  /** 뒤 위에서 크게 내려다본다 (9 m 바로 위에서는 머리꼭지만 보였다) */
  top(k, s, pos, look) {
    rotY(s.f, 30 * DEG * smooth01(k), _b);
    pos.copy(s.C).addScaledVector(_b, -3.4);
    pos.y += 4.9;
    _a.copy(s.C); _a.y += 0.7;
    look.copy(_a).lerp(s.Pc, 0.5 * smooth01(k));
    return 44;
  },
  side(k, s, pos, look) {
    pos.copy(s.C).addScaledVector(s.l, 5.4).addScaledVector(s.f, (s.advance || 0) * smooth01(k));
    pos.y += 1.3;
    look.copy(s.C).add(s.Pc).multiplyScalar(0.5);
    return 36;
  },
  dolly(k, s, pos, look) {
    const t = smooth01(k);
    _a.copy(s.C).addScaledVector(s.f, -7); _a.y += 2.2;
    _b.copy(s.C).addScaledVector(s.f, -3); _b.y += 1.4;
    pos.copy(_a).lerp(_b, t).addScaledVector(s.l, 1.1 + 0.5 * t);                // 조금 옆으로 비켜 골문과 공의 길을 시전자가 가리지 않게
    look.copy(s.C).addScaledVector(s.f, 2); look.y += 1.2;
    return 50 + (42 - 50) * t;
  },
});

export const CAMERAS = Object.freeze(Object.keys(SHOTS));

/** 그 밖의 연출 샷 (12.5절): 첫 모습들 */
export const EXTRA_SHOTS = Object.freeze({
  /** 컷인 동안 시전자의 비스듬한 앞, 가슴 높이로 다가간다: 띠가 걷히는 순간 시전자가 화면 높이의 40% 로 서 있다 (예전 14 → 10 m 의 부감은 17%).
   *  중계와 같은 쪽(+z)에 서고, 가까운 터치라인에 붙어 있으면 반대쪽에 선다 */
  approach(k, s, pos, look) {
    const t = smooth01(k), side = s.C.z > 9.5 ? -1 : 1, d = 9.5 - 3.4 * t, h = (30 - 16 * t) * DEG;
    _a.set(s.f.x * 0.62, 0, s.f.z * 0.62 + side * 0.78);
    if (_a.lengthSq() < 0.04) _a.set(1, 0, 0);                  // 시전자가 바로 그쪽을 등질 때
    _a.normalize();
    look.copy(s.C).addScaledVector(s.f, 0.25); look.y += 1.0;
    pos.copy(s.C).addScaledVector(_a, Math.cos(h) * d); pos.y = s.C.y + 1.0 + Math.sin(h) * d;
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
    return s.fov || FLIGHT_CAM.fov;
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
  /** 궁극기의 소환 준비: 시전자의 비스듬한 앞 낮은 자리에서, 등 뒤에 솟는 소환물과 시전자를 한 화면에 (뒤에서 밀고 들어가면 소환물의 등만 보였다).
   *  s.C = 시전자, s.E = 소환물 자리 */
  summon(k, s, pos, look) {
    const t = smooth01(k), n = s.low ? 0.74 : 1;                                  // 낮은 소환물(대포)은 더 가까이, 덜 올려다본다
    pos.copy(s.C).addScaledVector(s.f, (6.4 - 0.9 * t) * n).addScaledVector(s.l, (3.4 - 1.2 * t) * (s.low ? 1.15 : 1));
    pos.y += 0.9 + 0.2 * t + (s.low ? 0.5 : 0);
    look.copy(s.C).lerp(s.E, 0.35); look.y = s.C.y + (s.low ? 1.25 : 1.95);
    return 48;
  },
  /** 세이브의 top: 경기장 쪽 앞 위에서 내려다본다. 골키퍼와 그가 세운 벽 · 피라미드가 통째로 들어오게, 골망과 소환물 밖에 선다 */
  saveTop(k, s, pos, look) {
    const t = smooth01(k);
    pos.copy(s.C).addScaledVector(s.f, 6.6 - 0.8 * t).addScaledVector(s.l, 1.6);
    pos.y += 5.2;
    look.copy(s.C); look.y += 1.5;
    return 46;
  },
  gkClash(k, s, pos, look) {
    if (!s.G) return EXTRA_SHOTS.clash(k, s, pos, look);
    const t = smooth01(k);
    const d = Math.hypot(s.G.x - s.C.x, s.G.z - s.C.z);
    _a.set((s.C.x + s.G.x) * 0.5, 0, (s.C.z + s.G.z) * 0.5);
    const w = s.big || 0;                                                        // 거대한 공은 골키퍼를 가린다 → 더 멀리, 더 높이, 골키퍼 쪽에서
    pos.copy(_a).addScaledVector(s.l, CAM.clash.sideDist + 0.45 * d - 0.8 * t + 3 * w).addScaledVector(s.f, -0.9 + 1.6 * w);
    pos.y = CAM.clash.height + 0.3 * t + 1.5 * w;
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
    const t = smooth01(k), w = s.path;      // way 라는 이름은 필살기를 따라가는 카메라의 것이다
    if (w) { pos.set(w[0] + (20.8 - w[0]) * t, w[1] + (10 - w[1]) * t, w[2] + (24 - w[2]) * t); look.set(w[3] + (13 - w[3]) * t, w[4] - w[4] * t, w[5] + (-2 - w[5]) * t); return w[6] + (44 - w[6]) * t; }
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

/** 큰 경기장의 여는 길 (TOP_SPEC 8.6): 처음의 자리 셋 · 보는 점 셋 · 화각. 끝 자리는 지금의 길과 같다 → 중계 카메라로 넘어가는 길이 그대로다.
 *  4 가까운 관중석 바로 위에서 시작해 일어서듯 오른다 · 5 맞은편 위층의 카드 응원을 먼저 보고 그라운드로 내려온다 */
export const INTRO_WAYS = Object.freeze({ 4: [-20.8, 7.5, 27, -13, 0.5, -9, 44], 5: [0, 17, 30, 0, 9, -26, 50] });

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
