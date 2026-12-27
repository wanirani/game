// src/gfx/chars/motion.js — 동작 층 (ARCHITECTURE 14.8절 · ANIM 13장). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// 경기 그림에서만 쓰므로 chars.js 의 ensureLib 이 늦게 읽는다 (첫 화면 크기에 들지 않는다).
//
// 옛 애니메이터의 두 층 섞기(지금 · 직전 클립의 무게)를 갈아 끼운다:
//   ① 바탕 층은 언제나 하나 — 클립 하나, 또는 걸음 섞임(서기 · 걷기 · 달리기 · 질주 · 드리블 · 옆걸음 · 뒷걸음을 땅 속도로 섞고
//      발 디딤에 맞춘 위상 하나로 돌린다).
//   ② 바탕 층이 바뀌면 관성 섞기(inertialization): 바뀌기 직전 보이던 자세와 새 자세의 차(뼈마다 회전 · 골반 자리 · 띄움 높이)를
//      5차 곡선으로 0 까지 줄인다. 섞는 중에 또 바뀌어도 보이던 자세에서 다시 잡으므로 한 프레임에 버리는 층이 없다.
//      같은 클립 안에서 자세가 한 프레임에 크게 뛰면(시각이 튐) 저절로 잡는다.
//   ③ 그 위에 이어지는 덧입힘: 머리 · 윗몸 바라보기(공 · 상대), 맞은 흔들림, 떠서 버둥, 발 디딤 두 뼈 IK(낮음 품질 끔).
//   ④ 뿌리: 보이는 방향 = 임계 감쇠 용수철(sim 방향의 회전 속도를 따라가 늦지 않는다; 동작 상태에서는 남은 차를 접촉 틱까지 0 으로),
//      가속 · 회전에 따른 몸 기울임, 돌 때 디딘 발을 축으로(보이는 뿌리를 잠깐 옮김), 가는 쪽으로 아래몸 비틀기.
//   ⑤ 걸음 클립마다 위상 0(왼발이 몸 밑을 지남)과 보폭을 그 클립의 발에서 한 번 잰다 (메타의 footL · travel 은 클립마다 뜻이 달랐다).
// 프레임마다 새 객체를 만들지 않는다. 표(MOTION)는 바꿔 볼 수 있게 한곳에 모은다.

import * as THREE from '../three.js';
import { CANON_KEYS } from './procanim.js';
import { PoseMixer } from './posemix.js';
import { resolveAnim, liftOf, copySpec } from './animmap.js';
import { FOOT, Football, faceYaw, keeperYaw } from './football.js';
import { styleMove } from './stylemove.js';
import { POSE_BONES, TRICKS } from './styleform.js';
import { RIDE, RIDE_LEAN, RIDE_POINT, rideGait, rideBody, rideAt, rideUp, rideDown, rideDip, ridePump } from '../ride.js';

const PI = Math.PI;
const D2R = PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smoothstep = (a, b, x) => { const u = clamp((x - a) / (b - a || 1), 0, 1); return u * u * (3 - 2 * u); };
// Math.hypot 대신 (프레임마다 수십 번 — 인자 묶음을 만들지 않게)
const hyp2 = (x, y) => Math.sqrt(x * x + y * y);
const hyp3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
const wrap = (a) => a - 2 * PI * Math.floor((a + PI) / (2 * PI));

/** 동작 층의 수치 표 (ANIM 13장). 시간은 초, 각은 rad (hunch 는 도) */
export const MOTION = Object.freeze({
  /**
   * 관성 섞기 시간 — 새 바탕 층마다. kick · strike 의 [최소, 최대, 접촉까지 남은 틱 × 배] 는 **상태 시계**(sim 의 stateTick)로 잰다:
   * 배 < 1 이라 섞임은 접촉 틱 앞에서 끝난다 — 접촉 프레임은 클립 그대로 (히트스톱 · 느린 선수 · 슬로에도). 최소는 접촉까지 남은 시간을 넘지 않는다
   */
  blend: Object.freeze({
    loco: 0.2,          // 동작 → 걸음 섞임
    idleSwap: 0.3,      // 걸음 섞임 안에서 서기 클립이 바뀜 (ready · idle · gk_ready)
    kick: Object.freeze([0.02, 0.11, 1]),   // 차는 다리 · 골반은 접촉 틱에 꼭 맞게 끝난다
    strike: Object.freeze([0.02, 0.1, 0.85]),
    trunkT: 0.11, standT: 0.1,   // 킥의 몸통 · 디딤발은 이만큼 (차는 다리와 골반만 접촉 틱에 정확히)
    armT: 0.1,          // 킥 · 타격(상태 시계 섞기)의 팔 · 손만은 이만큼 (다리 · 골반 · 몸통은 접촉 틱 앞에서 끝난다)
    hit: 0.08,
    gk: 0.1,
    air: 0.13,
    move: 0.1,          // 구르기 · 돌기
    special: 0.1,
    dismount: 0.2,      // 말에서 곧바로 다른 동작(맞음 · 넘어짐)으로: 띄운 높이는 이만큼에 걸쳐 떨어진다 (내리며 차는 동작은 접촉 틱까지)
    emote: 0.28,
    land: 0.1,
    lying: 0.28,        // 누운 자세에서 서는 쪽으로
    cine: Object.freeze([0.08, 0.3, 1.5]),   // 연출 연기: spec 의 fade × 배
    fade: Object.freeze([0.06, 0.4, 1.4]),   // animmap 이 fade 를 정한 줄
    guard: 0.12,        // 바뀌지 않았는데 자세가 한 프레임에 크게 뜀
    cut: 0.04,          // animmap 이 fade 0 을 준 줄
    def: 0.14,
  }),
  /** 관성 곡선의 첫 가속 a0 = −(8·v0·T + k·x0)/T². 0 = 가장 매끈, 20 = Bollo (빨리 떠나지만 첫 프레임 가속이 크다) */
  k: 8,
  guardRad: 0.7, guardRate: 42, guardPos: 0.25,
  loco: Object.freeze({
    // 앞 방향 사슬: [칸, 그 클립을 1배속으로 보는 땅 속도 m/s]. 사이는 선형으로 섞는다
    free: Object.freeze([[1, 1.4], [1, 1.7], [2, 3.4], [2, 5.0], [3, 7.9]]),   // 같은 칸 둘 = 그 사이는 그 클립만 (섞인 보폭은 발이 미끄러진다 — 섞는 구간을 짧게)
    ball: Object.freeze([[1, 1.4], [1, 1.7], [4, 3.0], [4, 4.6], [2, 6.0], [3, 8.4]]),
    move: Object.freeze([0.06, 0.5]),   // 이 속도 사이에서 서기 → 걷기 (좁게 — 서기 클립이 섞인 채 몸이 움직이면 발이 미끄러진다: 골키퍼 옆걸음)
    speedTau: 0.035, speedUpTau: 0.012, ballTau: 0.15, dirTau: 0.07,
    side: Object.freeze([20, 90, 135, 176]),  // 도: 앞만 · 옆 · 비스듬히 뒤 · 뒤
    fastFace: Object.freeze([5.4, 6.8]), // 공을 보며 움직이는 중(face)에는 이만큼 빨라야 앞 달리기로
    fast: Object.freeze([3.6, 5.2]),     // 이보다 빠르면 옆 · 뒷걸음 대신 앞 (sim 이 곧 몸을 돌린다)
    turnFwd: Object.freeze([5, 10]),     // sim 이 이만큼 빨리 도는 중이면(rad/s) 옆 · 뒷걸음 대신 앞 — 꺾을 때 다리가 옆걸음으로 깜박이지 않게
    turnStep: Object.freeze([4, 10]), turnStepW: 0.3, faceStepW: 0.7, turnR: 0.2, turnTau: 0.1,   // 제자리 돌기(고른 회전 속도 rad/s): 걸음 무게와 발 위상(돈 각 × 반지름)
    // 서기 ↔ 걸음 무게 · 걸음 사슬 속도는 2차(임계 감쇠 용수철, ω /s)로 고른다 — 1차로 고르면 sim 의 틱마다 꺾이는 가속(0.5 m/s/틱)이
    // 무게의 기울기를 틱마다 끊어 팔 · 골반이 튀었다. moveOmega = [출발, 멈춤] (멈출 때 디딘 발은 stance 가 잡는다), gaitOmega = 걷기 · 달리기 · 질주 몫
    moveOmega: Object.freeze([60, 24]), gaitOmega: 22,
    cut: 0.02,                           // 이보다 작은 칸 무게는 부드럽게 0 으로 (나머지를 다시 1 로) — 거의 0 인 칸을 믹서가 프레임마다 계산하지 않게
    // 걸음 클립마다 잰 가장 낮은 발 높이가 서기보다 높으면 골반을 그만큼 내린다 (질주 · 달리기 클립의 발이 땅에 닿지 않아 떠 보였다)
    // 거꾸로 서기보다 낮게 내려가는 순간(옆걸음 · 뒷걸음)은 그 위상에서만 dip 을 넘는 만큼 골반을 올린다 — 큰 몸의 발이 땅에 묻히지 않게
    ground: Object.freeze({ on: true, max: 0.09, dip: 0.004 }),
    // 아래몸 비틀기: 몸이 보는 쪽과 가는 쪽이 다르면 골반(다리)을 가는 쪽으로 최대 max rad 돌리고 가슴은 되돌린다 — 꺾을 때 다리가 옆으로 미끄러지지 않게.
    // 앞 반구(fwd 도 사이에서 사라짐)만 (뒤쪽은 비스듬한 뒷걸음 클립이 맡는다). 몸이 turn rad/s 사이로 빨리 돌 때는 같은 쪽으로 더 비틀지 않는다. 윗몸 · 시선은 sim 방향 그대로
    warp: Object.freeze({ max: 0.7, speed: Object.freeze([1.5, 3.0]), tau: 0.1, fwd: Object.freeze([60, 100]), turn: Object.freeze([5, 12]) }),
    cyc: Object.freeze([1.4, 1.42, 4.24, 4.39, 2.13, 1.6, 1.6, 1.2, 2.23, 2.23]), // 메타에 보폭이 없을 때 (m)
    hunch: Object.freeze([0, 0, 5, 28, 10, 0, 0, 0, 0, 0]),                 // 도: 칸마다 가슴을 세운다 (질주 · 드리블 클립이 너무 숙인다)
  }),
  /** 보이는 방향: ω 용수철 + sim 방향의 실제 회전 속도(보간한 방향의 프레임 미분 — 느린 선수 · 슬로에도 맞다)를 앞먹임. 남은 차가 0 을 지나치지 않게 (넘침 없음) */
  yaw: Object.freeze({ omega: 34, vmax: 24, maxErr: 1.6 }),
  lean: Object.freeze({ velTau: 0.05, accTau: 0.06, pitchK: 0.0055, pitch: Object.freeze([-0.16, 0.14]), rollK: 0.006, roll: 0.2, tau: 0.07, wTau: 0.1 }),
  look: Object.freeze({ omega: 12, yaw: 1.22, pitch: 0.5, behind: 1.9, split: Object.freeze([0.15, 0.3, 0.55]), wTau: 0.12 }),
  /** 발 IK (높음 · 최고 품질만, 거의 서 있을 때만): plant ↔ unplant 높이 사이는 그대로 (깜박임 없게) */
  ik: Object.freeze({ release: 0.25, tau: 0.12, lift: 0.05, maxV: 0.3, maxM: 0.12, plant: 0.11, unplant: 0.15, quality: Object.freeze(['high', 'ultra']) }),
  /**
   * 디딤발 잡기: 몸이 돌 때 뿌리 대신 디딘 발을 축으로, 그리고 몸(sim)이 거의 서 있을 때 자세가 바뀌며 디딘 발이 움직이는 몫(멈춤 · 출발 ·
   * 제자리 돌기의 섞임)을 보이는 뿌리를 반대로 옮겨 지운다. 어긋남은 최대 max m, tau 로 되돌리되 되돌리는 빠르기는 vmax m/s 까지
   * (그만큼만 발이 미끄러진다 — 몸이 거의 서 있을 때만; 달리는 중에는 tauRun 으로 그냥 되돌린다). 발이 떠 있으면 tauAir, 걸음이 아니면 tauOff.
   * 몸 속도 lockV 사이에서 잡기가, rotV 사이에서 발 축 돌기가 사라진다 (빨리 뛰며 도는 180° 되돌기에서 뿌리가 한계까지 밀리던 것).
   * 잡기로 쌓는 어긋남은 lockMax m 까지 (넘는 몫은 발이 미끄러진다 — 다음 출발 때 남은 어긋남이 발을 쓸던 것)
   * 멈추는 섞임 동안 다른 발(옮겨 가는 발)은 그 빠르기 × liftK 만큼(최대 liftMax m) 두 뼈 IK 로 들어 올린다 — 서기 자세로 한 걸음 딛는다
   */
  pivot: Object.freeze({ on: true, tau: 0.3, tauAir: 0.06, tauOff: 0.05, max: 0.4, plant: 0.12, lockV: Object.freeze([0.35, 0.9]), rotV: Object.freeze([1.0, 2.6]), tauRun: 0.15, lockMax: 0.3, vmax: 0.45, step: 0.25, liftK: 0.02, liftMax: 0.08, liftTau: 0.07 }),
  /**
   * 디딘 발 붙들기 (걸음 · 꺾기): 발끝이 땅에 닿아 있는 동안 그 발이 세계에서 움직인 몫을 다리의 두 뼈 IK 로 지운다 — 섞인 보폭 · 옆걸음 · 꺾는 발이 쓸리던 것.
   * toe = 땅에서 이만큼(m) 뜨면 놓기 시작해 다 놓는다, hold = 붙드는 세기, grab = 다 붙들 때까지의 초, max = 몸에 대해 어긋나도 되는 거리 m (가까울수록 덜 붙든다), tau = 발이 뜬 동안 되돌아오는 초, off = 걸음 · 꺾기가 아닐 때 차는 발 (다른 발은 tau)
   */
  stick: Object.freeze({ on: true, toe: Object.freeze([0.01, 0.11]), hold: 0.62, grab: 0.1, max: 0.22, tau: 0.11, off: 0.045 }),
  flinch: Object.freeze({ omega: 16, zeta: 0.45, light: 5, heavy: 8 }),
  /**
   * 스타일 상점의 슛 폼 · 드리블 (_style). into · out = 드리블 자세가 들고 나는 초, slow = 서 있는 자세 ↔ 달리는 자세 (m/s),
   * full = 힘 막대가 이만큼 차면 모으는 자세가 다 나온다, windOut = 슛 없이 풀렸을 때 사라지는 초, mir = 차는 발이 바뀔 때 좌우를 바꾸는 초,
   * feet = 속임 동작에서 골반이 돌 때 발이 따라가는 몫, head = 그때 머리가 앞을 지키는 몫, ball = 밟을 공이 있을 자리 [가까이, 멀리, 옆] m, sole = 발바닥에서 발목까지 · r = 공의 반지름 m
   */
  style: Object.freeze({ into: 0.15, out: 0.2, slow: Object.freeze([0.6, 1.5]), full: 0.45, windOut: 0.12, mir: 0.09, feet: 0.35, head: 0.75, ball: Object.freeze([0.25, 0.75, 0.3]), sole: 0.15, r: 0.11 }),
  upperTau: 0.07,
});

const LOCO = '#loco';
const LOCO_SLOTS = Object.freeze(['idle', 'walk', 'run', 'sprint', 'dribble', 'strafe_l', 'strafe_r', 'backpedal', 'back_l', 'back_r']);
const I_IDLE = 0, I_SL = 5, I_SR = 6, I_BACK = 7, I_BL = 8, I_BR = 9, N_LOCO = LOCO_SLOTS.length;
/** 칸마다 그 클립이 가는 쪽 (몸 기준 단위 벡터 x + 왼쪽 · z 앞) */
const S2 = Math.SQRT1_2, LOCO_DIR = Object.freeze([[0, 1], [0, 1], [0, 1], [0, 1], [0, 1], [1, 0], [-1, 0], [0, -1], [S2, -S2], [-S2, -S2]]);
/** 누운 자세로 끝나는 클립 (여기서 서는 쪽으로 갈 때 더 길게 섞는다) */
const LYING = new Set(['knockdown', 'launched', 'blown_away', 'gk_dive_l', 'gk_dive_r', 'sp_header', 'slide_tackle', 'slide_tackle_l', 'celebrate_slide', 'sit_down', 'sit_idle', 'kneel_down', 'defeat_tantrum']);
/** 이 상태에서는 보이는 방향의 차를 접촉(또는 시작) 틱까지 0 으로 — 슛 · 태클 방향이 그 프레임에 sim 그대로 */
const ACTION_YAW = new Set(['kick', 'aerial', 'strike', 'barge', 'slide', 'special', 'gkDive', 'dodge', 'spin']);
const LEAN_STATES = new Set(['idle', 'move', 'charge']);
const LOOK_W = Object.freeze({ idle: 1, move: 1, charge: 0.6, kick: 0.4, aerial: 0, strike: 0.7, barge: 0.5, slide: 0.3, dodge: 0, spin: 0.3, stagger: 0, launched: 0, down: 0, getup: 0.3, stun: 0.2, gkDive: 0, gkHold: 0.6, emote: 0.3, out: 0.2, special: 0 });
const ARM_KEYS = new Set(['shoulderL', 'armL', 'forearmL', 'handL', 'shoulderR', 'armR', 'forearmR', 'handR']);
const TRUNK_KEYS = new Set(['spine', 'spine1', 'spine2', 'neck', 'head']), LEG_KEYS = /^(upleg|leg|foot|toe)[LR]$/;
const OV_NAMES = ['header_nod', 'reach_ball', 'charge_lean', 'charge_ki', 'pant', 'head_down', 'strain'];

// ───────────────────────── 작은 도구 (프레임마다 쓰는 임시 객체는 모듈에 하나씩) ─────────────────────────

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();
const _e = new THREE.Euler(), _qFoot = new THREE.Quaternion();
const _f0 = new THREE.Vector3(), _f1 = new THREE.Vector3();   // 디딤발 잡기의 두 발 (_solve 가 _va … _vn 을 쓴다)
const _va = new THREE.Vector3(), _vb = new THREE.Vector3(), _vc = new THREE.Vector3(), _vd = new THREE.Vector3(), _vt = new THREE.Vector3(), _vn = new THREE.Vector3();
const SPR = [0, 0];
const OV_D = { d: 0 }, OV_T = { target: null }, OV_C = { t: 0 };   // 덧입힘 인자 (프레임마다 새 객체를 만들지 않는다 — procanim 은 그 자리에서만 읽는다)
const _m4 = new THREE.Matrix4();
const _rb = { y: 0, p: 0 }, _rp = { y: 0, z: 0 }, _rw = { lift: 1, w: 1, hop: 0 };   // 말 타기
/** 걸음 클립의 잰 위상 · 보폭 (클립 이름 → { t0, k }) · 재는 동안 쓰는 칸 */
const CALIB = new Map(), CAL_P = new Float64Array(48), CAL_R = new Float64Array(48), CAL_Y = new Float64Array(48), CAL_W = [], CAL_A = [];

/** 정규 회전(rad)을 뼈 k 에 덧입힌다: L ← P⁻¹ · R · P · L (procanim 의 applyCanon 과 같은 축) */
function canon(rig, k, rx, ry, rz) {
  const B = rig.bones[k];
  if (!B) return;
  _e.set(rx, ry, rz, 'YXZ');
  _q.setFromEuler(_e);
  _q2.copy(B.Pinv).multiply(_q).multiply(B.P);
  B.bone.quaternion.premultiply(_q2);
}
function chest(rig, rx, ry, rz) { canon(rig, 'spine', rx / 3, ry / 3, rz / 3); canon(rig, 'spine1', rx / 3, ry / 3, rz / 3); canon(rig, 'spine2', rx / 3, ry / 3, rz / 3); }

/** 임계 감쇠 용수철의 닫힌 꼴 한 걸음 (목표는 프레임 동안 그대로) → SPR = [x, v] */
function spring(x, v, target, omega, dt, noCross = false) {
  const e = x - target, f = Math.exp(-omega * dt);
  if (noCross && (e > 0 ? v < -omega * e : e < 0 && v > -omega * e)) v = -omega * e;   // 넘침 없음: 해가 목표를 지나지 않게 (0 · 1 에서 잘려 꺾이지 않게)
  SPR[0] = target + (e + (v + omega * e) * dt) * f;
  SPR[1] = (v - omega * (v + omega * e) * dt) * f;
  return SPR;
}

/** 관성 곡선 x(t) = A t⁵ + B t⁴ + C t³ + a0/2 t² + v0 t + x0 — x(T) = x'(T) = x''(T) = 0. cf = [x0, v0, a0/2, C, B, A] */
function quintic(cf, o, x0, v0, T, k) {
  const T2 = T * T, T3 = T2 * T;
  const a0 = (-8 * v0 * T - k * x0) / T2;
  cf[o] = x0; cf[o + 1] = v0; cf[o + 2] = a0 / 2;
  cf[o + 3] = -(3 * a0 * T2 + 12 * v0 * T + 20 * x0) / (2 * T3);
  cf[o + 4] = (3 * a0 * T2 + 16 * v0 * T + 30 * x0) / (2 * T3 * T);
  cf[o + 5] = -(a0 * T2 + 6 * v0 * T + 12 * x0) / (2 * T3 * T2);
}
function poly(cf, o, t) { return ((((cf[o + 5] * t + cf[o + 4]) * t + cf[o + 3]) * t + cf[o + 2]) * t + cf[o + 1]) * t + cf[o]; }

// 스타일 자세를 모으는 칸: 뼈마다 x · y · z (POSE_BONES 차례), SDY = 골반 높이. 한 프레임에 여러 자세를 더한 뒤 한 번만 얹는다
const N_POSE = POSE_BONES.length, I_CHEST = 1, I_HEAD = 2, I_LEG = 7, SA = new Float64Array(3 * N_POSE);
const _g0 = new THREE.Vector3(), _g1 = new THREE.Vector3(), _g2 = new THREE.Vector3(), _g3 = new THREE.Vector3();
let SDY = 0, SON = false;

/** 자세 ps 를 더한다: w = 윗몸, wh = 골반과 높이, wl = 다리의 무게. mir < 0 이면 거울상 (L ↔ R, y · z 뒤집기) */
function addPose(ps, w, wh, wl, mir) {
  if (!ps || (w === 0 && wh === 0 && wl === 0)) return;
  const K = ps.k, V = ps.v, m = mir < 0 ? -1 : 1;
  for (let j = 0; j < K.length; j++) {
    let i = K[j];
    const u = i === 0 ? wh : i >= I_LEG ? wl : w;
    if (m < 0 && i > I_HEAD) i += i & 1 ? 1 : -1;
    SA[3 * i] += V[3 * j] * u; SA[3 * i + 1] += V[3 * j + 1] * u * m; SA[3 * i + 2] += V[3 * j + 2] * u * m;
  }
  SDY += ps.dy * wh;
  SON = true;
}

/** 두 발이 뜨는 폼(sh_cannon): 닿은 뒤 u 틱의 높이. 2틱에 떠서 11틱에 꼭대기, 20틱에 내려선다 */
const hopOf = (row, u) => { const k = (u - 2) / 18; return k > 0 && k < 1 ? row.hop * 4 * k * (1 - k) : 0; };

/** 발목의 길 [속임 동작의 때 0…1, 바깥으로 m, 공에서 앞으로 m, 공 꼭대기에서 위로 m] */
const STEP_OVER = [[0.20, -0.13, -0.06, -0.02], [0.52, 0.0, -0.03, 0.15], [0.82, 0.30, -0.10, -0.10]];
const SOLE_PULL = [[0.20, 0, 0.02, 0.15], [0.36, 0, 0.02, 0.15], [0.80, 0.04, -0.30, 0.10]];
const SOLE_TURN = [[0.10, 0, 0, 0.15], [0.50, 0, 0, 0.15], [0.90, 0, 0, 0.14]];      // 급정지 턴: 공이 몸 밑을 지나는 동안 발바닥이 공을 따라간다

const QD = new Float64Array(4);
/** a · b⁻¹ (배열의 사원수) → QD (w ≥ 0) */
function qdiv(a, ia, b, ib) {
  const x1 = a[ia], y1 = a[ia + 1], z1 = a[ia + 2], w1 = a[ia + 3];
  const x2 = -b[ib], y2 = -b[ib + 1], z2 = -b[ib + 2], w2 = b[ib + 3];
  let x = w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2;
  let y = w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2;
  let z = w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2;
  let w = w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2;
  if (w < 0) { x = -x; y = -y; z = -z; w = -w; }
  QD[0] = x; QD[1] = y; QD[2] = z; QD[3] = w;
  return QD;
}

/** 걸음 섞임의 바탕 층을 가리키는 표지 (probe 가 action 의 정체로 전환을 센다) */
function locoRep(i) { return { isLoco: true, name: 'loco#' + i, getEffectiveWeight: () => 1 }; }

// ───────────────────────── 동작 층 ─────────────────────────

/** 애니메이터 하나에 붙는다 (animator.mo). opts = { quality } */
export class Motion {
  constructor(animator, opts = {}) {
    const A = (this.A = animator);
    this.actor = A.actor;
    this.src = A.src;
    const rig = (this.rig = A.actor.rig || null);
    const bones = [];
    const arms = [];                                 // 1 팔 · 손, 2 몸통 · 머리, 3 왼다리, 4 오른다리, 0 골반 (킥 · 타격의 섞임을 부위마다 다르게)
    if (rig) for (const k of CANON_KEYS) if (rig.bones[k]) { bones.push(rig.bones[k].bone); arms.push(ARM_KEYS.has(k) ? 1 : TRUNK_KEYS.has(k) ? 2 : LEG_KEYS.test(k) ? (k.endsWith('L') ? 3 : 4) : 0); }
    this.bones = bones;
    this.armM = Uint8Array.from(arms);
    const n = (this.n = bones.length);
    this.tq = new Float64Array(4 * n); this.pq = new Float64Array(4 * n); this.pq2 = new Float64Array(4 * n); this.lq = new Float64Array(4 * n);
    this.ax = new Float64Array(3 * n); this.cf = new Float64Array(6 * n); this.on = new Uint8Array(n);
    this.hb = rig && rig.hips ? rig.hips.bone : null;
    this.tp = new Float64Array(3); this.pp = new Float64Array(3); this.pp2 = new Float64Array(3); this.lp = new Float64Array(3);
    this.pax = new Float64Array(3); this.pcf = new Float64Array(6); this.pon = 0;
    this.lcf = new Float64Array(6); this.lon = 0; this.liftP = 0; this.liftP2 = 0;
    const M = rig && rig.hips ? rig.hips.M.elements : null;
    this.posScale = M ? hyp3(M[0], M[1], M[2]) || 1 : 1;
    this.iT = 0; this.it = 0; this.iOn = false; this.has = 0; this.pdt = 0; this.bT = new Float64Array(n); this.iTl = 0; this.iTL = 0; this.liftMin = 0; this.offT = 0; this.lDl = 0; this.riding = false; this.rideU = 0;
    this.qRide = new Float64Array(4 * n);
    this.ovW = new Float64Array(OV_NAMES.length);   // 덧입힘 무게 (OV_NAMES 차례)
    // 상태 시계 섞기 (킥 · 타격): 섞임 진행을 sim 의 stateTick 으로 — tcS = 이번 섞임이 상태 시계면 그 시작 s, 아니면 −1
    this.iClk = false; this.is0 = 0; this.isP = 0; this.tcS = -1; this.nGuard = 0;
    this.key = null; this.entryKey = ''; this.reps = [locoRep(0), locoRep(1)]; this.repI = 0;
    this.actA = []; this.actB = []; this.frameId = 0;
    this.mix = new PoseMixer(A.mixer);
    // 걸음 섞임
    this.sl = LOCO_SLOTS.map((name, i) => ({ name, actual: null, action: null, D: 1, cyc: MOTION.loco.cyc[i], t0: 0, r: 1, tau: 0, lo: 0 }));
    this.legM = 0; this.idleFt = null;
    this.W = new Float64Array(N_LOCO); this.CW = new Float64Array(N_LOCO);
    this.phi = 0; this.vS = 0; this.vG = 0; this.vGv = 0; this.mWv = 0; this.ballW = 0; this.dir = new Float64Array([1, 0, 0, 0, 0, 0]); this.dirT = new Float64Array([1, 0, 0, 0, 0, 0]);   // 앞 · 왼 · 오른 · 뒤 · 왼뒤 · 오른뒤
    this.lx = 0; this.lz = 0; this.posOk = false; this.idleName = null; this.moveW = 0; this.yawSpd = 0; this.wd = 0;
    this.emoteMv = false;
    this.fcOn = 0;                  // 공을 보며 움직이기: 0 아님 · 1 되돌아가는 중 · 2 보는 중
    this.fb = new Football();       // 어깨 몸싸움 · 몸 속임의 세기
    // 윗몸 층 (맞음 · 세리머니를 걸음 위에)
    this.up = { name: null, action: null, tau: 0, w: 0 };
    // 방향 · 기울임
    this.yawV = 0; this.yawVel = 0; this.yawT = 0; this.yawOk = false; this.yawState = null; this.yawTick = 0; this.yawE0 = 0; this.yawSEv = 0;
    this.svx = 0; this.svz = 0; this.sax = 0; this.saz = 0; this.pitch = 0; this.roll = 0; this.leanW = 0; this.qLean = new THREE.Quaternion();
    // 동작 상태에 들어올 때의 기울임 · 뿌리 어긋남 · 아래몸 비틀기 [pitch, roll, ox, oz, wd] — 접촉 틱까지 0 으로 (actF = 남은 몫 1…0, 동작 밖 −1)
    this.act0 = new Float64Array(5); this.actF = -1;
    this.gnd = 0;   // 걸음 클립의 골반 내림 (모델 단위)
    // 바라보기 · 흔들림 · 버둥
    this.lk = { yaw: 0, pitch: 0, vy: 0, vp: 0, w: 0 };
    this.rue = 0;                   // 고개를 떨군 채 남은 초 (패스를 가로채였을 때, chars.js)
    this.fl = { p: 0, vp: 0, r: 0, vr: 0 };
    this.st = null; this.ss = null; this.flailW = 0;
    // 발 IK
    this.ikOn = false; this.ikElig = false; this.ikDt = 0;
    this.ox = 0; this.oz = 0; this.pfx = 0; this.pfz = 0; this.pvOk = false; this.pvAir = false; this.pvElig = false;
    // 디딤발 잡기: 지난 프레임 디딘 발의 세계 자리 · 어느 발(−1 = 없음) · 이번 프레임 되돌림이 옮긴 몫 · 잡기 세기(몸 속도)
    this.lf = new Float64Array(2);   // 발마다 고른 들어 올림 (m)
    this.sk = new Float64Array(12); this.skW = new Float64Array(2); this.skOk = false; this.skG = this.skA = NaN;      // 디딘 발 붙들기: 발마다 [어긋남 x · z, 지난 프레임 바탕 발끝 x · z, 발목 x · z] (세계) / 땅을 디딘 발끝 · 발목의 높이
    this.fp = new Float64Array(4); this.flI = -1; this.odx = 0; this.odz = 0; this.lockW = 0; this.stopping = false; this.starting = false; this.stI = -1;
    this.feet = ['L', 'R'].map((s) => ({
      up: rig && rig.bones['upleg' + s] ? rig.bones['upleg' + s].bone : null,
      kn: rig && rig.bones['leg' + s] ? rig.bones['leg' + s].bone : null,
      ft: rig && rig.bones['foot' + s] ? rig.bones['foot' + s].bone : null,
      lock: new THREE.Vector3(), locked: false, w: 0,
      toe: rig && rig.bones['toe' + s] ? rig.bones['toe' + s].bone : null,
    }));
    // 스타일 상점 (_style): 입은 스타일의 줄 · 드리블 무게(0…1) · 모으는 자세의 무게와 좌우 · 걸음 박자 배수 · 공 밟기
    this.dU = this.wW = this.dgB = this.dgW = this.tlU = this.bsW = this.ffK = this.ffR = this.ffW = this.ffU = this.guW = this.tpW = this.ctW = this.ctE = this.ctT = this.rue = 0.5;      // 처음부터 소수의 칸으로: 0 으로 두면 첫 기술의 그림에서 모양이 바뀌어 이 부류의 지어 둔 코드가 모두 버려진다
    this.rue = 0;
    this.stRef = null; this.sRun = this.sIdle = this.sFeint = null;
    this.dU = 0; this.wW = 0; this.wM = 1; this.cad = 1; this.dgB = 0; this.dgW = 0; this.tlR = null; this.tlF = 1; this.tlU = 0; this.bw = new THREE.Vector3();
    this.bsW = 0; this.ffK = 0; this.ffR = 0; this.ffW = 0; this.ffU = 0; this.ffS = 1; this.ffT = false; this.ffO = false; this.guW = 0; this.guS = 1; this.tpW = 0;      // 공을 두고 선 몸의 흔들림 · 속임 동작의 발 · 막는 팔(무게, 쪽) · 잔걸음
    this.ctW = 0; this.ctE = 0; this.ctT = 0; this.ctName = null; this.ctA = null;       // 급하게 꺾는 층 (_cut): 무게 · 부드럽게 한 무게 · 클립 시각
    this._frame = { dt: 0 };
    this.dirty = true;
    this.setQuality(opts.quality);
  }

  setQuality(q) { this.ikOn = !!(q && MOTION.ik.quality.includes(q.name)) && this.feet.every((f) => f.up && f.kn && f.ft); }

  /** 새 경기 · 되감기: 섞임 · 용수철을 비운다 (믹서와 구운 클립은 남긴다) */
  reset() {
    this.dirty = true;
    this.yawOk = false; this.yawVel = 0; this.posOk = false; this.vS = 0; this.vG = 0; this.vGv = 0; this.mWv = 0; this.ballW = 0; this.phi = 0; this.moveW = 0; this.yawSpd = 0; this.wd = 0;
    this.dir.fill(0); this.dir[0] = 1; this.fcOn = 0; this.fb.reset();
    this.svx = this.svz = this.sax = this.saz = 0; this.pitch = this.roll = 0; this.leanW = 0; this.qLean.identity();
    const L = this.lk; L.yaw = L.pitch = L.vy = L.vp = L.w = 0;
    const F = this.fl; F.p = F.vp = F.r = F.vr = 0;
    this.st = null; this.ss = null; this.flailW = 0; this.emoteMv = false;
    this.up.name = null; this.up.action = null; this.up.w = 0;
    for (const f of this.feet) { f.locked = false; f.w = 0; }
    this.idleName = null;
    this.ox = this.oz = 0; this.pvOk = false; this.pvElig = false; this.flI = -1; this.odx = this.odz = 0; this.lockW = 0; this.stopping = false; this.starting = false;
    this.actF = -1; this.gnd = 0; this.iClk = false; this.tcS = -1; this.ovW.fill(0); this.lf.fill(0);
    this.stRef = null; this.sRun = this.sIdle = this.sFeint = null; this.rue = 0; this.dU = 0; this.wW = 0; this.wM = 1; this.cad = 1; this.dgB = this.dgW = 0; this.tlR = null; this.bsW = this.ffK = this.ffW = this.guW = this.tpW = 0; this.guS = 1;
    this.sk.fill(0); this.skW.fill(0); this.skOk = false;
    this.ctW = this.ctE = this.ctT = 0; this.ctName = null; this.ctA = null;
  }

  /** 바깥(Actor.pose 등)이 무게를 바꿨다: 다음 프레임에 모두 지우고 섞지 않고 시작 */
  invalidate() { this.dirty = true; }

  _clean() {
    for (const a of this.A.actions.values()) { a.setEffectiveWeight(0); a._moF = -1; }
    this.actA.length = 0; this.actB.length = 0;
    this.has = 0; this.iOn = false; this.key = null; this.entryKey = '';
    this.up.action = null; this.up.name = null; this.up.w = 0;
    this.dirty = false;
  }

  // ── 무게 장부: 이번 프레임에 쓴 action 만 무게를 갖는다 ──
  _beginWeights() { const t = this.actA; this.actA = this.actB; this.actB = t; this.actB.length = 0; }
  _w(a, w) {
    if (!a || !(w > 1e-4)) return;
    if (a._moF === this.frameId) a.setEffectiveWeight(a.getEffectiveWeight() + w);
    else { a._moF = this.frameId; a.setEffectiveWeight(w); this.actB.push(a); }
  }
  _endWeights() { const L = this.actA; for (let i = 0; i < L.length; i++) if (L[i]._moF !== this.frameId) L[i].setEffectiveWeight(0); }

  _nextRep() { this.repI ^= 1; return this.reps[this.repI]; }

  /** 새 바탕 층의 관성 섞기 시간 (MOTION.blend). kick · strike 는 상태 시계로 재도록 tcS 에 시작 s 를 적는다 */
  _blendFor(spec, s) {
    const B = MOTION.blend, A = this.A;
    this.tcS = -1;
    if (A.cine) return clamp((A.cine.fade ?? 0.1) * B.cine[2], B.cine[0], B.cine[1]);
    if (spec.fade >= 0) return spec.fade <= 0 ? B.cut : clamp(spec.fade * B.fade[2], B.fade[0], B.fade[1]);   // fade 0 도 끊지 않고 아주 짧게 (끊는 것은 순간이동 · 되감기뿐)
    if (this.key && this.key !== LOCO && LYING.has(this.key) && !LYING.has(A.src.pick(spec.clip))) return B.lying;
    if (spec.loco) return B.loco;
    switch (spec.cat) {
      case 'kick': case 'strike': {
        // 접촉까지 남은 상태 틱 × 배(< 1) — 섞임이 접촉 틱 앞에서 끝난다. 시간은 상태 시계 (_inert 가 stateTick 으로 진행)
        const r = B[spec.cat];
        let n = -1;
        if (spec.mode === 'sync') n = spec.sEv - s;
        else if (spec.mode === 'seg' && spec.nSeg > 1) n = spec.marks[1] - s;
        if (n < 0) return clamp(0.1 * r[2], r[0], r[1]);   // 접촉이 없는 줄 (또는 이미 지남): 보통 시간
        if (n < 1e-3) return B.cut;                         // 접촉 프레임에 들어옴: 거의 끊는다 (클립 그대로)
        this.tcS = s;
        return Math.min(n / 60, clamp((n / 60) * r[2], r[0], r[1]));
      }
      case 'hit': return B.hit;
      case 'gk': return B.gk;
      case 'air': return B.air;
      case 'move': return B.move;
      case 'special': return B.special;
      case 'emote': return B.emote;
      case 'idle': case 'loco': return spec.clip === 'land' ? B.land : B.loco;
      default: return B.def;
    }
  }

  /**
   * 경기 프레임 (Animator.sync 대신). → 이번 프레임의 spec (lift · hidden 은 animator 에 적는다)
   */
  sync(p, match, frame, alpha, ballLocal, ballWorld, resync = false) {
    const A = this.A, dt = frame.dt || 0, ts = p.ts ?? 1;
    this.frameId++;
    A.clock += dt;
    A._trackStride(p, match);
    A._trackLand(p, match);
    const entered = A._trackEntry(p);
    const v = A.view;
    v.s = p.stateTick - (1 - alpha) * ts;
    if (v.s < 0) v.s = 0;
    v.landTicks = A.land.ticks;
    v.ball.copy(ballLocal);
    v.prev = A.lastSpec;
    v.phi = this.phi; v.gaitW = this.key === LOCO ? this.moveW : 0;      // 차는 발 고르기 (animmap 의 kickFoot)
    const spec = A.cine ? A._cineSpec() : resolveAnim(p, match, v);
    if (spec.ride === 3) spec.s = Math.max(0, spec.rideS - RIDE.off + 2);      // 내려 딛는 몸짓(land)은 발이 땅에 닿을 때
    const tp = !!(resync || p.tp);
    if (this.dirty) this._clean();
    this._emoteMove(spec, p);
    // 골키퍼의 옆걸음 · 걸음: 다리는 걸음 섞임, 윗몸은 준비 자세 (서기 클립이 섞인 채 몸이 움직여 발이 미끄러지던 것). 서 있으면 같은 자세라 그대로
    if (!A.cine && spec.loco && spec.idleClip === 'gk_ready' && !spec.upper) { spec.upper = 'gk_ready'; spec.upperMode = 'loop'; spec.upperRate = 1; spec.upperW = 0.85 * smoothstep(0.02, 0.3, this.moveW); }   // 서 있으면 바탕(gk_ready)과 같아 층을 쓰지 않는다
    const loco = !A.cine && !!spec.loco;
    const L = A.cur;
    let T = -1;

    if (loco) {
      if (this.key !== LOCO) {
        T = this._blendFor(spec, v.s);
        this.key = LOCO; this.entryKey = '';
        L.action = this._nextRep(); L.slot = 0; L.entryKey = '';
      }
      const idle = spec.idleClip || 'idle';
      if (idle !== this.idleName) {
        if (this.idleName && T < 0 && this.W[I_IDLE] > 0.05) { T = MOTION.blend.idleSwap; L.action = this._nextRep(); }
        this._setIdle(idle);
      }
    } else {
      let actual = A.src.pick(spec.clip);
      const entryKey = spec.mode === 'sync' || spec.mode === 'state' || spec.mode === 'seg' ? A.entry.tick + ':' + spec.key : '';
      const same = actual === this.key;
      const restart = same && !!entryKey && entryKey !== this.entryKey && entered && spec.mode !== 'seg';
      if (!same || restart || !L.action || L.action.isLoco) {
        T = this._blendFor(spec, v.s);
        const slot = restart ? 1 - L.slot : 0;
        let act = A._action(actual, slot);
        if (!act) { actual = 'proc:stand'; act = A._action(actual, 0); }
        L.name = actual; L.slot = slot; L.action = act;
        L.tau = spec.mode === 'loop' ? spec.phase0 : 0;
        L.entryKey = entryKey;
        this.key = actual; this.entryKey = entryKey;
      } else if (entryKey) { this.entryKey = entryKey; L.entryKey = entryKey; }
    }
    copySpec(L.spec, spec);
    if (tp) T = 0;

    // 무게 · 시각
    this._beginWeights();
    if (loco) { this._loco(p, frame, alpha, tp); this._cut(spec, p, dt); }
    else {
      this.stopping = false; this.starting = false; this.ctW = 0;
      L.tau = A._tau(L, L.spec, L.name, p, frame, alpha, v.s);
      if (A.cine) A.cine.t = L.tau;
      if (L.action) { L.action.time = L.tau; this._w(L.action, 1); }
      A.locoDomW = null;
      this.posOk = false;
    }
    this._upper(spec, p, frame, v.s);
    this._chest(p, frame);
    this._endWeights();
    this.mix.update(this.actB);

    // 바탕 자세를 고치는 것 (관성 섞기 안에 든다)
    const py = p.py + (p.y - p.py) * alpha;
    A._hipsRule(py);
    if (loco) { this._hunch(); this._ground(py); } else this.gnd = 0;
    if (L.spec.yawOffset) this._yawHips(L.spec.yawOffset);
    if (L.spec.mod) this._mod(L.spec, v.s);
    if (v.st || this.stRef || p.hasBall || this.bsW > 0.01 || (p.act && p.act.ab)) this._style(L.spec, p, v.s, loco, dt * ts, ballWorld);
    this._overlays(L.spec, frame, ballWorld);
    let liftT = 0;
    const rode = this.riding;
    this.riding = !loco && L.spec.ride > 0 && !!this.hb;
    if (this.riding) liftT = this._ride(L.spec);
    else if (!loco) {
      const m = A.src.meta(L.name);
      const tEv = L.spec.ev ? A.src.tOfActual(L.name, L.spec.ev) : 0;
      liftT = liftOf(L.spec, L.tau, m, tEv);
    }
    if (T < 0) this.tcS = -1;
    // 킥 · 타격의 접촉 앞뒤에서는 "자세가 크게 뜀" 저절로 잡기를 하지 않는다 (빠른 발차기를 튐으로 보고 접촉 프레임을 섞던 것)
    const cat = L.spec.cat;
    this.noGuard = (cat === 'kick' || cat === 'strike') && L.spec.mode === 'sync' && v.s <= L.spec.sEv + 1;
    // 말에서 곧바로 다른 동작으로 내린다: 띄운 높이는 떨어지는 곡선으로, 차는 동작이면 접촉 틱에 꼭 땅에 닿게
    if (rode && !this.riding) this.offT = MOTION.blend.dismount;
    this.liftMin = this.riding || tp || this.offT <= 0 ? 0 : p.state === 'kick' || p.state === 'aerial' ? contactTick(p) / 60 : this.offT;
    if (this.offT > 0) this.offT -= dt;
    this._inert(T, dt, liftT, v.s);
    this._warp(loco, dt);

    // 이어지는 덧입힘 (sim 시간: 히트스톱에 멈춘다)
    const dts = dt * ts;
    this._state(p);
    if (this.rig) {
      this._football(p, match, loco && !A.cine, dts);
      this._look(p, match, L.spec, dts, ballLocal);
      this._flinch(dts);
      this._flail(p, L, dts);
    }
    this.ikElig = this.ikOn && loco && !A.cine && this.moveW < MOTION.ik.maxM && this.vS < MOTION.ik.maxV && py < 0.02;
    this.ikDt = dt;
    this.cutP = loco && !!spec.cut;       // 급히 꺾기: 디딘 바깥발을 축으로 돈다
    this.pvElig = loco && !A.cine && py < 0.03 && p.grounded !== false;
    const LV = MOTION.pivot.lockV;
    this.lockW = this.pvElig && !tp ? 1 - smoothstep(LV[0], LV[1], hyp2(p.vx || 0, p.vz || 0)) : 0;

    A.yawOffset = 0;
    A.hidden = L.spec.hidden;
    A.tau = L.tau;
    if (T >= 0) A.fadeLen = T;
    A.layerW = this.iOn ? Math.min(1, this.it / this.iT) : 1;
    A.prev.action = null; A.prev.name = null;
    copySpec(A.lastSpec, L.spec);
    return L.spec;
  }

  /** 경기 밖 프레임 (Actor.update): 이름으로 튼 연기만, 바뀌면 관성 섞기 */
  tick(dt) {
    const A = this.A, frame = this._frame;
    frame.dt = dt;
    this.frameId++;
    if (this.dirty) this._clean();
    if (!A.cine) A.setCine('idle', { loop: true });
    const spec = A._cineSpec();
    let actual = A.src.pick(spec.clip);
    const L = A.cur;
    let T = -1;
    if (actual !== this.key || !L.action || L.action.isLoco) {
      T = this.has ? clamp((A.cine.fade ?? 0.15) * MOTION.blend.cine[2], MOTION.blend.cine[0], MOTION.blend.cine[1]) : 0;
      let act = A._action(actual, 0);
      if (!act) { actual = 'proc:stand'; act = A._action(actual, 0); }
      L.name = actual; L.slot = 0; L.action = act; this.key = actual;
      copySpec(L.spec, spec);
    }
    if (A.cine.hold == null) {
      const m = A.src.meta(actual), D = (m && m.dur) || 1, r = (m && m.speed) || 1;
      const t = A.cine.t + dt * r * A.cine.speed;
      A.cine.t = A.cine.loop ? t % D : Math.min(D, t);
      L.tau = A.cine.t;
    } else L.tau = A.cine.hold;
    A.tau = L.tau;
    this._beginWeights();
    if (L.action) { L.action.time = L.tau; this._w(L.action, 1); }
    this._endWeights();
    this.mix.update(this.actB);
    this.tcS = -1; this.noGuard = false;
    this._inert(T, dt, 0, 0);
    if (T >= 0) A.fadeLen = T;
    A.layerW = this.iOn ? Math.min(1, this.it / this.iT) : 1;
  }

  // ───────────────────────── 걸음 섞임 ─────────────────────────

  /**
   * 막 뒤에서 (chars.ready): 걸음 클립을 배우에게 걸고 그 발을 잰다. 한 토막 = 클립 하나.
   * 경기에서 처음 걷는 순간에 하면 아홉 클립을 한 그림에 몰아서 잰다 (_calib 은 클립마다 자세 48 개를 읽는다). 키가 정해진 뒤(begin 뒤)에 부른다
   */
  * warm() {
    for (let i = 1; i < N_LOCO; i++) { this._slot(i, LOCO_SLOTS[i]); yield; }
    if (!this.sl[I_IDLE].action) this._setIdle(this.idleName || 'idle');
  }

  _slot(i, name) {
    const S = this.sl[i], src = this.src;
    if (S.name === name && S.action) return S;
    S.name = name;
    S.actual = src.pick(name);
    S.action = this.A._action(S.actual, 0);
    const m = src.meta(S.actual);
    S.D = (m && m.dur) || 1;
    S.r = (m && m.speed) || 1;
    const tr = m && m.travel ? hyp2(m.travel[0] || 0, m.travel[1] || 0) : 0;
    S.cyc = (tr > 0.3 ? tr : m && m.mps > 0.2 ? m.mps * S.D : MOTION.loco.cyc[i]) * (this.actor.root.scale.y || 1);
    S.t0 = src.tOfActual(S.actual, 'footL');
    if (S.action) this._calib(S, i);   // 서기 클립은 가장 낮은 발 높이만 (골반 내림의 기준)
    return S;
  }

  /**
   * 걸음 클립의 위상 0 과 보폭을 그 클립의 발에서 잰다 (클립마다 한 번 · 모든 선수가 함께 쓴다).
   * 위상 0 = 왼발이 디딘 채 몸 밑을 지나는 순간(진행 축의 평균 자리를 뒤로 지남) — 모든 걸음 클립이 같은 걸음 순간에 맞는다
   * (메타의 footL 사건은 클립마다 뜻이 달라 strafe_r 은 반 주기 어긋났다).
   * 보폭 = 그 순간 발이 뒤로 가는 빠르기 × 길이, 다리 길이에 대한 비로 두고 선수마다 다리 길이 × 키 배로 바꾼다.
   */
  _calib(S, i) {
    const F = this.feet[0], rig = this.rig, A = this.A;
    if (!rig || !F.up || !F.kn || !F.ft) return;
    const root = this.actor.root, sc = root.scale.y || 1;
    let c = CALIB.get(S.actual);
    if (!c) {
      const ux = LOCO_DIR[i][0], uz = LOCO_DIR[i][1];
      const N = 48, P = CAL_P, act = S.action, D = S.D;
      const saved = CAL_W; saved.length = 0;
      for (const a of A.actions.values()) { saved.push(a, a.getEffectiveWeight(), a.time); a.setEffectiveWeight(0); }
      act.setEffectiveWeight(1); CAL_A[0] = act;
      root.updateMatrixWorld(true);
      _m4.copy(root.matrixWorld).invert();
      let leg = 0, ylo = Infinity, mx0 = 0, mz0 = 0, mx1 = 0, mz1 = 0;
      const F1 = this.feet[1];
      for (let k = 0; k < N; k++) {
        act.time = (k / N) * D;
        this.mix.update(CAL_A);
        footPoint(F, _vc).applyMatrix4(_m4);
        P[k] = _vc.x * ux + _vc.z * uz;
        ylo = Math.min(ylo, _vc.y); CAL_Y[k] = _vc.y;
        mx0 += _vc.x; mz0 += _vc.z;
        if (F1.ft) { footPoint(F1, _vn).applyMatrix4(_m4); ylo = Math.min(ylo, _vn.y); CAL_Y[k] = Math.min(CAL_Y[k], _vn.y); mx1 += _vn.x; mz1 += _vn.z; CAL_R[k] = _vn.x * ux + _vn.z * uz; }
        if (k === 0) { F.up.getWorldPosition(_va); F.kn.getWorldPosition(_vb); F.ft.getWorldPosition(_vd); leg = (_va.distanceTo(_vb) + _vb.distanceTo(_vd)) / sc; }
      }
      for (let j = 0; j < saved.length; j += 3) { saved[j].setEffectiveWeight(saved[j + 1]); saved[j].time = saved[j + 2]; }
      saved.length = 0;
      let mean = 0, lo = Infinity, hi = -Infinity;
      for (let k = 0; k < N; k++) { mean += P[k]; lo = Math.min(lo, P[k]); hi = Math.max(hi, P[k]); }
      mean /= N;
      let t0 = -1, v = 0, nv = 0;
      for (let k = 0; k < N; k++) {
        const a = P[k] - mean, b = P[(k + 1) % N] - mean;
        if (a > 0 && b <= 0 && t0 < 0) t0 = ((k + a / (a - b)) / N) * D;
        const dv = P[k] - P[(k + 1) % N];
        if (dv > 0 && Math.abs(P[k] - mean) < 0.25 * (hi - lo)) { v += dv / (D / N); nv++; }
      }
      // lo = 한 주기에서 가장 낮은 발(두 발)의 높이 ÷ 다리 길이 — 걸음 클립이 서기보다 높으면 _ground 가 골반을 내린다
      const flo = leg > 0.2 && Number.isFinite(ylo) ? ylo / leg : 0;
      // 서기 클립: 두 발의 평균 자리 (뿌리 기준 x · z ÷ 다리 길이) — 멈출 때 디딘 발 고르기 (_idleDist)
      const ift = i === I_IDLE && leg > 0.2 ? [mx0 / N / leg, mz0 / N / leg, mx1 / N / leg, mz1 / N / leg] : null;
      c = i === I_IDLE ? { t0: S.t0, k: 0, lo: flo, ift } : { t0: t0 >= 0 ? t0 : S.t0, k: nv && leg > 0.2 ? ((v / nv) * D) / leg : 0, lo: flo };
      if (i !== I_IDLE && leg > 0.2) { c.yl = new Float32Array(N); for (let k = 0; k < N; k++) c.yl[k] = CAL_Y[k] / leg; }
      if (i !== I_IDLE && leg > 0.2) { c.zL = new Float32Array(N); c.zR = new Float32Array(N); for (let k = 0; k < N; k++) { c.zL[k] = P[k] / leg; c.zR[k] = CAL_R[k] / leg; } }
      CALIB.set(S.actual, c);
    }
    if (i !== I_IDLE) S.t0 = c.t0;
    S.lo = c.lo; S.cal = c; S.mPhi = -1; S.mFor = null;
    if (i === I_IDLE) this.idleFt = c.ift || null;
    if (!this.legM) { F.up.getWorldPosition(_va); F.kn.getWorldPosition(_vb); F.ft.getWorldPosition(_vd); this.legM = (_va.distanceTo(_vb) + _vb.distanceTo(_vd)) / sc; }
    if (c.k > 0) S.cyc = c.k * this.legM * sc;
  }

  /** 걷기 클립 S 에서 서기 자세의 두 발 앞뒤 자리와 가장 가까운 위상 (서기 클립마다 한 번 잰다). 없으면 −1 */
  _matchPhi(S) {
    const c = S.cal, I = this.idleFt;
    if (!c || !c.zL || !I) return -1;
    if (S.mFor === this.idleName && S.mPhi >= 0) return S.mPhi;
    let best = 0, bd = Infinity;
    const n = c.zL.length;
    for (let k = 0; k < n; k++) { const a = c.zL[k] - I[1], b = c.zR[k] - I[3], d = a * a + b * b; if (d < bd) { bd = d; best = k; } }
    S.mFor = this.idleName;
    S.mPhi = ((((best / n) * S.D - S.t0) / S.D) % 1 + 1) % 1;
    return S.mPhi;
  }

  _setIdle(name) {
    this.idleName = name;
    const S = this.sl[I_IDLE];
    S.name = null;
    this._slot(I_IDLE, name);
    S.tau = 0;
  }

  /** 앞 방향 사슬의 무게 (기준 속도 사이를 선형으로) → CW 에 더한다 */
  _chain(anchors, v, scale) {
    const CW = this.CW, n = anchors.length;
    if (v <= anchors[0][1]) { CW[anchors[0][0]] += scale; return; }
    for (let i = 0; i < n - 1; i++) {
      const a = anchors[i], b = anchors[i + 1];
      if (v <= b[1]) { const u0 = (v - a[1]) / (b[1] - a[1]), u = u0 * u0 * (3 - 2 * u0); CW[a[0]] += scale * (1 - u); CW[b[0]] += scale * u; return; }   // smoothstep — 무게가 기준 속도에서 꺾이지 않게
    }
    CW[anchors[n - 1][0]] += scale;
  }

  _loco(p, frame, alpha, tp) {
    const A = this.A, LC = MOTION.loco, dt = frame.dt || 0, ts = p.ts ?? 1;
    for (let i = 1; i < N_LOCO; i++) this._slot(i, LOCO_SLOTS[i]);
    if (!this.sl[I_IDLE].action) this._setIdle(this.idleName || 'idle');
    // 땅에서 실제로 움직인 거리 (보이는 뿌리)
    const x = tp ? p.x : p.px + (p.x - p.px) * alpha, z = tp ? p.z : p.pz + (p.z - p.pz) * alpha;
    let d = 0;
    if (this.posOk && !tp) { d = hyp2(x - this.lx, z - this.lz); if (d > 1) d = 0; }
    this.lx = x; this.lz = z; this.posOk = true;
    const vx = p.vx || 0, vz = p.vz || 0, vSim = hyp2(vx, vz);
    const ok = dt > 0;
    if (tp) this.vS = vSim; else if (ok) this.vS += (vSim - this.vS) * (1 - Math.exp(-dt / (vSim > this.vS ? LC.speedUpTau : LC.speedTau)));   // 출발은 첫 프레임부터 보이게
    if (tp) { this.vG = vSim; this.vGv = 0; } else if (ok) { spring(this.vG, this.vGv, vSim, LC.gaitOmega, dt, true); this.vG = SPR[0]; this.vGv = SPR[1]; }
    if (tp) this.ballW = p.hasBall ? 1 : 0; else if (ok) this.ballW += ((p.hasBall ? 1 : 0) - this.ballW) * (1 - Math.exp(-dt / LC.ballTau));
    const vS = this.vS;
    // 방향 (보이는 몸 방향 기준, + = 왼쪽)
    const DT = this.dirT, WP = LC.warp;
    let wT = 0;
    if (vSim > 0.25) {
      const th0 = wrap(Math.atan2(vx, vz) - this.yawV), a0 = Math.abs(th0) / D2R;
      wT = clamp(th0, -WP.max, WP.max) * (1 - smoothstep(WP.fwd[0], WP.fwd[1], a0)) * smoothstep(WP.speed[0], WP.speed[1], vSim);
    }
    if (tp) this.wd = wT;
    else if (ok) {
      let dw = (wT - this.wd) * (1 - Math.exp(-dt / WP.tau));
      if (dw * this.yawVel > 0) dw *= 1 - smoothstep(WP.turn[0], WP.turn[1], Math.abs(this.yawVel));   // 몸이 이미 그쪽으로 빨리 돈다: 골반이 한 프레임에 30° 넘게 돌던 것
      this.wd += dw;
    }
    if (vSim > 0.25) {
      const th = wrap(Math.atan2(vx, vz) - this.yawV - this.wd), a = Math.abs(th) / D2R;
      let side = 0, diag = 0, back = 0;
      if (a < LC.side[0]) side = 0;
      else if (a < LC.side[1]) side = smoothstep(LC.side[0], LC.side[1], a);
      else if (a < LC.side[2]) { diag = smoothstep(LC.side[1], LC.side[2], a); side = 1 - diag; }
      else { back = smoothstep(LC.side[2], LC.side[3], a); diag = 1 - back; }
      const simTurn = ts > 0 ? Math.abs(wrap(p.yaw - p.pyaw)) * 60 : 0, FF = this.fcOn ? LC.fastFace : LC.fast;
      const sup = Math.max(smoothstep(FF[0], FF[1], vS), this.fcOn ? 0 : smoothstep(LC.turnFwd[0], LC.turnFwd[1], simTurn));   // 공을 보며 움직일 때는 보이는 방향이 sim 과 따로 돈다
      side *= 1 - sup; diag *= 1 - sup; back *= 1 - sup;
      DT[0] = 1 - side - diag - back; DT[1] = th > 0 ? side : 0; DT[2] = th > 0 ? 0 : side; DT[3] = back; DT[4] = th > 0 ? diag : 0; DT[5] = th > 0 ? 0 : diag;
    }
    const kd = tp ? 1 : ok ? 1 - Math.exp(-dt / LC.dirTau) : 0, D4 = this.dir;
    for (let i = 0; i < 6; i++) D4[i] += (DT[i] - D4[i]) * kd;
    // 제자리 돌기: 한동안 빨리 돌 때만 걸음을 조금 섞고 돈 각만큼 발을 옮긴다 (sim 의 한 틱짜리 방향 고침에는 움직이지 않는다)
    const yr = Math.abs(this.yawVel);
    if (tp) this.yawSpd = 0; else if (ok) this.yawSpd += (yr - this.yawSpd) * (1 - Math.exp(-dt / LC.turnTau));
    const face = this.fcOn === 2 && this.fcTurn;       // 공 쪽으로 돌아서는 중: 발을 옮기며 돈다
    const turnW = Math.max(smoothstep(LC.turnStep[0], LC.turnStep[1], this.yawSpd), face ? 1 : 0) * (1 - smoothstep(0.8, 2.0, vS));
    const mT = Math.max(smoothstep(LC.move[0], LC.move[1], vS), (face ? LC.faceStepW : LC.turnStepW) * turnW);
    this.stopping = !tp && mT < this.moveW - 0.01 && this.moveW > 0.03;
    // 출발: 서기에서 걸음으로 섞이는 동안 (넓은 준비 자세의 뒷발이 걸음 자리로 옮겨 간다 — 끌지 않고 들어서 딛는다)
    this.starting = !tp && mT > this.moveW + 0.01 && this.moveW < 0.85 && vS < 2.5;
    if (tp) { this.moveW = mT; this.mWv = 0; }
    else if (ok) { spring(this.moveW, this.mWv, mT, LC.moveOmega[mT > this.moveW ? 0 : 1], dt, true); this.moveW = clamp(SPR[0], 0, 1); this.mWv = this.moveW === SPR[0] ? SPR[1] : 0; }
    // 서서 기다리는 동안 걸음 위상을 서기 자세의 발 배치에 맞춘다 (걷기 클립에서 두 발의 앞뒤 자리가 서기와 가장 가까운 순간) —
    // 넓게 벌린 준비 자세에서 출발할 때 앞발이 한 프레임에 뒤로 튀던 것. 걸음 무게가 거의 0 일 때라 보이지 않는다
    if (this.moveW < 0.02 && vSim < 0.05 && this.idleFt) { const mp = this._matchPhi(this.sl[1]); if (mp >= 0) this.phi = mp; }
    const m = this.moveW;
    // 무게
    const W = this.W, CW = this.CW;
    CW.fill(0);
    this._chain(LC.free, this.vG, 1 - this.ballW);
    this._chain(LC.ball, this.vG, this.ballW);
    W[I_IDLE] = 1 - m;
    for (let i = 1; i < 5; i++) W[i] = m * D4[0] * CW[i];
    W[I_SL] = m * D4[1]; W[I_SR] = m * D4[2]; W[I_BACK] = m * D4[3]; W[I_BL] = m * D4[4]; W[I_BR] = m * D4[5];
    { // 작은 무게 자르기: w < cut → 0, cut…2·cut 은 부드럽게 (값이 끊기지 않는다), 합은 그대로
      const c = LC.cut; let s0 = 0, s1 = 0;
      for (let i = 0; i < N_LOCO; i++) { const w = W[i]; s0 += w; const w2 = w < 2 * c ? w * smoothstep(c, 2 * c, w) : w; W[i] = w2; s1 += w2; }
      if (s1 > 1e-6 && s1 < s0) { const k = s0 / s1; for (let i = 0; i < N_LOCO; i++) W[i] *= k; }
    }
    // 위상: 움직인 거리 ÷ 섞인 보폭
    let cw = 0, cs = 0;
    for (let i = 1; i < N_LOCO; i++) { cw += W[i]; cs += W[i] * this.sl[i].cyc; }
    const c1 = this.sl[1].cyc, C = cw > 1e-4 ? cs / cw : c1;      // c1 을 먼저 읽는다: 처음 가는 갈래에서 읽으면 V8 이 이 큰 함수를 통째로 되돌린다 (아래 big · fcOn 도)
    const dRot = yr * dt * LC.turnR * turnW;
    this.phi = (((this.phi + ((d + dRot) * this.cad) / Math.max(0.3, C)) % 1) + 1) % 1;      // cad = 스타일의 걸음 박자 (폭은 _style 이 같은 비로 줄인다)
    // 시각 · 무게를 action 에
    let dom = 0;
    const I = this.sl[I_IDLE];
    I.tau = (((I.tau + dt * ts * I.r) % I.D) + I.D) % I.D;
    for (let i = 0; i < N_LOCO; i++) {
      const S = this.sl[i];
      if (i > 0) S.tau = (((S.t0 + this.phi * S.D) % S.D) + S.D) % S.D;
      if (W[i] > W[dom]) dom = i;
      if (W[i] > 1e-4 && S.action) {
        if (S.action._moF !== this.frameId) S.action.time = S.tau;
        this._w(S.action, W[i]);
      }
    }
    const L = A.cur, Sd = this.sl[dom];
    L.name = Sd.actual; L.tau = Sd.tau;
    A.locoDomW = W[dom];
  }

  /** 아래몸 비틀기 (MOTION.loco.warp): 골반을 wd 만큼 돌리고 가슴은 되돌린다. 걸음이 아니면 곧 0 으로 */
  _warp(loco, dt) {
    if (!loco && this.actF >= 0) this.wd = this.act0[4] * this.actF;   // 동작: 접촉 틱에 0
    else if (!loco && this.wd !== 0) { this.wd *= dt > 0 ? Math.exp(-dt / MOTION.loco.warp.tau) : 1; if (Math.abs(this.wd) < 1e-3) this.wd = 0; }
    const d = this.wd;
    if (!this.rig || Math.abs(d) < 1e-3) return;
    this._yawHips(d);
    chest(this.rig, 0, -d, 0);
  }

  /**
   * 땅 딛기 (MOTION.loco.ground): 걸음 클립마다 잰 가장 낮은 발이 서기 클립보다 높으면 그 차를 무게로 섞어 골반을 내린다 —
   * RunFast(질주) · 달리기 클립은 발이 땅 위 5–6 cm 에 떠 있었다. 바탕 자세의 일이라 관성 섞기 안에 든다
   */
  _ground(py) {
    const G = MOTION.loco.ground, H = this.rig && this.rig.hips;
    let d = 0, up = 0;
    if (G.on && H && this.legM > 0 && py < 0.02) {
      const W = this.W, lo0 = this.sl[I_IDLE].lo;
      for (let i = 1; i < N_LOCO; i++) if (W[i] > 1e-4) {
        const S = this.sl[i], y = S.cal && S.cal.yl;
        d += W[i] * Math.max(0, S.lo - lo0);
        if (y && S.D > 0) { const u = (S.tau / S.D) * y.length, k = Math.floor(u) % y.length, f = u - Math.floor(u); up += W[i] * Math.max(0, lo0 - G.dip - (y[k] * (1 - f) + y[(k + 1) % y.length] * f)); }
      }
      d = (Math.min(G.max, d * this.legM) - Math.min(G.max, up * this.legM)) * (1 - this.ctE);
    }
    this.gnd = d;
    if (Math.abs(d) < 1e-4) return;
    const pos = H.bone.position;
    _va.copy(pos).applyMatrix4(H.M);
    _va.y -= d;
    pos.copy(_va.applyMatrix4(H.Minv));
  }

  /** 질주 · 드리블 클립의 지나친 숙임을 세운다 (머리는 반만 되돌려 앞을 본다) */
  _hunch() {
    const W = this.W, H = MOTION.loco.hunch;
    let deg = 0;
    for (let i = 0; i < N_LOCO; i++) deg += W[i] * H[i];
    deg *= 1 - this.ctE;
    if (deg < 0.5) return;
    const r = deg * D2R;
    chest(this.rig, -r, 0, 0);
    canon(this.rig, 'head', r * 0.5, 0, 0);
  }

  /** 세리머니 중 몸이 움직이면 걸음 위에 윗몸만 */
  _emoteMove(spec, p) {
    if (this.A.cine || spec.cat !== 'emote') { this.emoteMv = false; return; }
    const sp = hyp2(p.vx || 0, p.vz || 0);
    if (!this.emoteMv && sp > 1.3) this.emoteMv = true;
    else if (this.emoteMv && sp < 0.7) this.emoteMv = false;
    if (!this.emoteMv) return;
    spec.upper = spec.clip; spec.upperMode = spec.mode; spec.upperAt = spec.at; spec.upperRate = spec.rate; spec.upperW = 0.85;
    spec.loco = 1; spec.idleClip = 'idle';
  }

  /** 윗몸 층 (spec.upper): 맞음(가벼움) · 세리머니를 걸음 위에. 무게는 이어서 들고 난다 */
  _upper(spec, p, frame, s) {
    const U = this.up, A = this.A, dt = frame.dt || 0;
    let target = 0;
    if (spec.upper && spec.loco && !A.cine) {
      const actual = A.src.pick(spec.upper);
      if (actual !== U.name) { U.name = actual; U.action = A._upperAction(actual); U.tau = spec.upperMode === 'loop' ? spec.upperAt || 0 : 0; }
      const m = A.src.meta(actual), D = (m && m.dur) || 1, r = (m && m.speed) || 1;
      if (actual === this.sl[I_IDLE].actual && spec.loco) U.tau = this.sl[I_IDLE].tau;   // 서기 클립을 윗몸에: 바탕의 서기와 같은 시각
      else if (spec.upperMode === 'loop') U.tau = (((U.tau + dt * (p.ts ?? 1) * r * (spec.upperRate || 1)) % D) + D) % D;
      else if (spec.upperMode === 'hold') U.tau = Math.min(D, spec.upperAt < 0 ? D : spec.upperAt);
      else U.tau = Math.min(D, spec.upperAt + (s / 60) * r * (spec.upperRate || 1));
      target = spec.upperW;                       // 바탕 줄이 늘 적는다 (골키퍼의 준비 자세 층은 서 있으면 0)
      if (spec.upperMode !== 'loop') target *= clamp((D - U.tau) / 0.15, 0, 1);
    }
    U.w += (target - U.w) * (dt > 0 ? 1 - Math.exp(-dt / MOTION.upperTau) : 0);
    if (U.w < 0.01 || !U.action) { if (target === 0) { U.w = 0; U.name = null; U.action = null; } return; }
    const e = Math.min(0.95, U.w);
    U.action.time = U.tau;
    this._w(U.action, e / (1 - e));
  }

  /** 가슴 받기 (Animator.chestTrap 이 건 윗몸 층) */
  _chest(p, frame) {
    const A = this.A, u = A.upper;
    if (!u) return;
    u.t += (frame.dt || 0) * (p.ts ?? 1);
    const k = u.t / u.len;
    if (k >= 1) { A.upper = null; return; }
    const e = Math.min(1, k / 0.15, (1 - k) / 0.3) * 0.85;
    u.action.time = u.t0 + u.t;
    this._w(u.action, e / (1 - e));
  }

  // ───────────────────────── 바탕 자세 고치기 ─────────────────────────

  /** 클립이 거꾸로 구워진 동작(오버헤드킥)의 방향을 뿌리 대신 골반에서 돌린다 — 관성 섞기가 나갈 때의 반 바퀴를 받는다 */
  _yawHips(yo) {
    const rig = this.rig, H = rig && rig.hips, B = rig && rig.bones.hips;
    if (!H || !B) return;
    _e.set(0, yo, 0, 'YXZ');
    _q.setFromEuler(_e);
    _q2.copy(B.Pinv).multiply(_q).multiply(B.P);
    H.bone.quaternion.premultiply(_q2);
    const pos = H.bone.position;
    _va.copy(pos).applyMatrix4(H.M);
    const c = Math.cos(yo), s = Math.sin(yo), x = _va.x, z = _va.z;
    _va.x = x * c + z * s; _va.z = -x * s + z * c;
    pos.copy(_va.applyMatrix4(H.Minv));
  }

  /** 슛 변형 (다음 팀이 sim 에 감아차기 · 무회전을 넣으면 spec.mod 로 온다). 접촉 틱 앞뒤로만 */
  _mod(spec, s) {
    const rig = this.rig;
    if (!rig || spec.mode !== 'sync') return;
    const sEv = spec.sEv, f = spec.modFoot || 1;
    if (spec.mod === 'curl') {
      // 감아차기: 골반을 차는 발 반대쪽으로 열고 가슴은 덜 돌리고, 차는 다리를 몸 안쪽으로 감는다
      const w = smoothstep(sEv - 9, sEv, s) * (1 - smoothstep(sEv + 4, sEv + 18, s));
      if (w < 0.01) return;
      canon(rig, 'hips', 0, 0.26 * f * w, 0);
      chest(rig, -0.1 * w, -0.17 * f * w, 0);
      canon(rig, f > 0 ? 'uplegR' : 'uplegL', 0, 0, 0.21 * f * w);
    } else if (spec.mod === 'knuckle') {
      // 무회전: 몸을 세우고, 접촉 뒤 따라가는 다리를 짧게 끊는다 (찌르듯)
      const pre = smoothstep(sEv - 8, sEv, s), post = smoothstep(sEv, sEv + 6, s) * (1 - smoothstep(sEv + 10, sEv + 24, s));
      const w = pre * (1 - smoothstep(sEv + 10, sEv + 24, s));
      if (w < 0.01 && post < 0.01) return;
      chest(rig, -0.14 * w, 0, 0);
      canon(rig, f > 0 ? 'uplegR' : 'uplegL', 0.55 * post, 0, 0);
      canon(rig, f > 0 ? 'legR' : 'legL', -0.35 * post, 0, 0);
    } else if (spec.mod === 'cross') {
      const w = smoothstep(sEv - 8, sEv, s) * (1 - smoothstep(sEv + 6, sEv + 20, s));
      if (w < 0.01) return;
      chest(rig, -0.12 * w, -0.12 * f * w, 0);
    }
  }

  /**
   * 스타일 상점의 슛 폼 · 드리블 (stylemove.js 의 줄). 바탕 자세의 일이라 관성 섞기 안에 든다: 다른 동작으로 바뀌면 보이던 자세에서 이어지고,
   * 킥으로 바뀌면 차는 다리와 골반은 접촉 틱에 클립 그대로다.
   * 슛: 모으는 동안 wind (힘 막대) → 닿을 때까지 사라지고 → hit (윗몸만) → 닿은 다음 틱부터 tail.
   * 드리블: 공을 몰 때 run + sway × 걸음, 서 있으면 idle, 속임 동작이면 feint (때와 방향은 football.js).
   * 골반이 돌거나 내려가도 발은 바탕 자세의 자리에 두 뼈 IK 로 남는다 — 디딘 발이 쓸리거나 땅에 묻히지 않는다.
   */
  _style(spec, p, s, loco, dt, ballWorld) {
    const st = this.A.view.st, X = MOTION.style, rig = this.rig, FT = this.feet;
    if (st !== this.stRef) {
      this.stRef = st; this.sRun = st ? styleMove(st.drib, 'drib.run') : null; this.sIdle = st ? styleMove(st.drib, 'drib.idle') : null; this.sFeint = st ? styleMove(st.drib, 'drib.feint') : null;
    }
    if (!rig) return;
    SA.fill(0); SDY = 0; SON = false;
    let cad = 1, stand = 0, turn = 0, keepL = loco || spec.cat === 'loco', keepR = keepL;

    // 도전 모드의 기술: 보내는 몸 → 빠지는 몸 → 걸음
    this.ffO = false;
    const tr = p.state === 'spin' && loco && p.act && p.act.ab ? TRICKS[p.act.ab] : null;
    // 드리블
    const step = spec.cat === 'loco' || loco;
    const on = !!this.sRun && p.hasBall && step && (p.state === 'idle' || p.state === 'move') && p.grounded !== false;
    if (!step) this.dU = 0; else this.dU = clamp(this.dU + (on ? dt / X.into : -dt / X.out), 0, 1);
    this.dgW = this.ffW = this.guW = this.tpW = 0; this.ffR = dt * 8;   // 발이 공으로 가고 오는 빠르기: 7~8틱
    if (this.ffK > 0) this.bw.copy(ballWorld);
    if (this.dU > 0 && this.sRun) {
      const F = this.fb, dw = smoothstep(0, 1, this.dU) * (1 - F.jw * smoothstep(0.2, 0.4, F.jw)), wi = 1 - smoothstep(X.slow[0], X.slow[1], this.vS), R = this.sRun, wr = dw * (1 - wi);
      if (R.guard) this.guS += (F.near - this.guS) * (dt > 0 ? 1 - Math.exp(-dt / 0.12) : 0);
      const gl = R.guard ? 0.5 + 0.5 * this.guS : 1;                   // 막는 쪽: 왼쪽 자세와 그 거울상을 섞는다
      addPose(R.run, wr * gl, wr * gl, 0, 1); if (gl < 1) addPose(R.run, wr * (1 - gl), wr * (1 - gl), 0, -1);      // 무릎은 내려간 골반이 굽힌다 (발은 제자리)
      const sw = -Math.sin(2 * PI * this.phi) * wr;                    // 위상 0 = 왼발이 몸 밑을 뒤로 지남 → 왼발이 앞에 닿을 때 +1
      addPose(R.sway, sw, sw, 0, 1);
      let wl = loco ? dw * wi : 0;
      if (this.sIdle.ball) {                                           // 공 밟기: 공이 발 앞에 있을 때만 다리를 든다
        const b = this.A.view.ball, there = on && loco && b.z > X.ball[0] && b.z < X.ball[1] && Math.abs(b.x) < X.ball[2] && b.y < 0.5 ? 1 : 0;
        this.dgB += (there - this.dgB) * (dt > 0 ? 1 - Math.exp(-dt / 0.09) : 0);
        wl *= this.dgB; this.dgW = wl; this.bw.copy(ballWorld);
      }
      addPose(this.sIdle, dw * wi * gl, dw * wi * gl, wl * gl, 1); if (gl < 1) addPose(this.sIdle, dw * wi * (1 - gl), dw * wi * (1 - gl), wl * (1 - gl), -1);
      if (R.guard && on) this.guW = dw * Math.abs(this.guS);
      if (R.tap && on && loco) this.tpW = dw * wi * R.tap;
      stand = wl;
      if (F.fw > 0.01) {
        const u = F.fu, two = R.act === 'over', h = two ? 0.5 : 0.45, a = (u < h ? Math.sin((PI * u) / h) : (two ? 0.9 : 0.6) * Math.sin((PI * (u - h)) / (1 - h))) * F.fw * dw, m = u < h ? F.fs : -F.fs, y0 = SA[1] + SA[3 * I_CHEST + 1], h0 = SA[1];
        addPose(this.sFeint, a, a, loco ? a : 0, m);
        SA[3 * I_HEAD + 1] -= X.head * (SA[1] + SA[3 * I_CHEST + 1] - y0);   // 몸이 크게 돌아도 얼굴은 가는 쪽
        turn = (SA[1] - h0) * X.feet;
        if (R.act && on && loco) { this.ffW = F.fw * dw; this.ffU = u; this.ffS = F.fs; this.ffT = false; this.bw.copy(ballWorld); }
      }
      if (R.act === 'sole' && on && F.cw > 0.01) {                     // 급정지 턴: 공을 밟아 끌며 골반을 열고 돈다
        const a = Math.sin(PI * F.cu) * F.cw * dw;
        addPose(this.sFeint, 0.7 * a, 0.7 * a, 0, F.cs);
        this.ffW = Math.max(this.ffW, F.cw * dw); this.ffU = F.cu; this.ffS = F.cs; this.ffT = true; this.bw.copy(ballWorld);
      }
      cad += (R.cad - 1) * wr;
    }
    if (tr) {
      const u = clamp(s / Math.max(1, p.stateLen || 18), 0, 1), a = tr.at, m = (p.act.side || 1) < 0 ? -1 : 1, g = smoothstep(a[1], a[2], u), f = smoothstep(0, a[0], u) * (1 - g), o = g * (1 - smoothstep(a[3], 1, u));
      addPose(tr.fake, f, f, 0.7 * f, m); addPose(tr.go, o, o, 0.85 * o, m);
      if (tr.over && u < 0.55) { this.ffW = 1; this.ffU = 0.5 * u / 0.55; this.ffS = m; this.ffT = false; this.ffO = true; this.ffR = 1; this.bw.copy(ballWorld); }
    }

    // 슛
    const part = spec.style ? spec.part : null, row = part ? styleMove(spec.style.shot, part) : null;
    if (part) this.wM += (spec.modFoot - this.wM) * (dt > 0 ? 1 - Math.exp(-dt / X.mir) : 0);
    if (part === 'shot.charge') {
      const t = row ? smoothstep(0, X.full, spec.ovW) : 0;
      if (s < 1.5 && this.wW === 0) this.wM = spec.modFoot;
      this.wW += (t - this.wW) * (dt > 0 ? 1 - Math.exp(-dt / 0.05) : 0);
    } else if (!part) this.wW = loco ? Math.max(0, this.wW - dt / X.windOut) : 0;
    if (this.wW > 0.002 && st) {
      const c = part === 'shot.charge' ? row : styleMove(st.shot, 'shot.charge');
      const w = part && part !== 'shot.charge' ? this.wW * (1 - smoothstep(0, spec.sEv, s)) : this.wW, wl = w * (1 - smoothstep(X.slow[0], X.slow[1], this.vS)), g = 0.5 + 0.5 * this.wM;
      if (c && w > 0.002) {
        addPose(c.wind, w * g, w * g, wl * g, 1); addPose(c.wind, w * (1 - g), w * (1 - g), wl * (1 - g), -1);
        if (c.wide) addPose(c.wide, 0, 0, w, 1);                       // 달리면서도 다리를 벌린다 (z 만: 발의 높이와 앞뒤는 그대로)
        if (loco) { cad += (c.cad - 1) * w; stand = Math.max(stand, wl); }
      }
    }
    if (row && row.tail) {
      const e = spec.sEv, f = spec.modFoot, k = row.k, hw = k * smoothstep(e - 3, e, s) * (1 - smoothstep(e + 1, e + 6, s)), tw = k * smoothstep(e + 1, e + 8, s) * (1 - smoothstep(e + 18 + row.keep, e + 30 + row.keep, s));
      const tr = smoothstep(e + 9, e + 15, s);                          // 다리가 돌아올 즈음 tail → rest
      addPose(row.hit, hw, 0, 0, f);
      if (tr < 1) addPose(row.tail, tw * (1 - tr), tw * (1 - tr), tw * (1 - tr), f);
      if (tr > 0) addPose(row.rest, tw * tr, 0, 0, f);
      if (row.hop) SDY += hopOf(row, s - e);
      if (s >= e) { this.wW = 0; this.tlR = row; this.tlF = f; this.tlU = s - e; }
      if (row.tail.dy <= 0.08 && !(row.hop && s > e + 2)) { if (f > 0) keepL = true; else keepR = true; }      // 디딘 발은 그 자리 (두 발이 뜨는 폼만 빼고)
    } else if (this.tlR) {
      // 차기 상태는 닿은 뒤 14틱에 끝난다: 남는 자세(rest)의 윗몸은 걸음 위에서 제 시간을 다 채운다 (다리 · 골반은 서 있을 때만)
      const R = this.tlR, w = loco && !part && !p.hasBall && (p.state === 'idle' || p.state === 'move') ? R.k * (1 - smoothstep(16 + R.keep, 30 + R.keep, (this.tlU += dt * 60))) : 0;
      if (w > 0) {
        const wl = w * smoothstep(14, 20, this.tlU) * (1 - smoothstep(X.slow[0], X.slow[1], this.vS)), hop = hopOf(R, this.tlU);
        addPose(R.rest, w, wl, wl, this.tlF); stand = Math.max(stand, wl);
        if (hop > 0) { SDY += hop; keepL = keepR = false; }              // 아직 떠 있다
      } else this.tlR = null;
    }
    // 공을 두고 서 있을 때: 무게를 이 발에서 저 발로 (골반 3 cm, 1.6초에 한 번). 스타일이 없어도 한다
    this.bsW += ((p.hasBall && loco && this.vS < 0.6 && p.state !== 'charge' ? 1 : 0) - this.bsW) * (dt > 0 ? 1 - Math.exp(-dt / 0.2) : 0);
    let sdx = 0;
    if (this.bsW > 0.01) {
      const k = this.bsW * Math.sin((2 * PI * this.A.clock) / 1.6), c = Math.cos((4 * PI * this.A.clock) / 1.6);
      sdx = 0.03 * k; SDY -= (0.016 + 0.012 * c) * this.bsW; SA[2] -= 0.05 * k; SA[3 * I_CHEST + 2] += 0.09 * k; SA[3 * I_CHEST] += 0.03 * c * this.bsW; SA[3 * I_HEAD + 2] -= 0.03 * k; SON = true;
    }
    const cw = loco ? this.cad : 1, wide = Math.abs(cw - 1) > 0.005;         // 이 프레임의 위상을 민 박자 (지난 프레임에 정한 것)
    this.cad = loco ? cad : 1;
    if (!SON && !wide) return;
    if (cw < 1) SDY -= 0.2 * (1 / cw - 1);                              // 큰 걸음은 몸이 조금 낮다 (다리가 닿게)

    // 얹기: 골반 · 윗몸 → 발을 제자리로 → 다리
    const hips = SA[0] !== 0 || SA[1] !== 0 || SA[2] !== 0 || SDY !== 0 || sdx !== 0, legs = SA[21] !== 0 || SA[22] !== 0 || SA[23] !== 0 || SA[24] !== 0 || SA[25] !== 0 || SA[26] !== 0 || SA[27] !== 0 || SA[30] !== 0;
    const fk = (hips || legs || wide) && FT[0].ft && FT[1].ft && FT[0].up && FT[1].up && FT[0].kn && FT[1].kn, sc = this.actor.root.scale.y || 1;
    let y0 = 0, a0 = 0, a1 = 0, t0 = 0, t1 = 0;                        // 바탕 자세의 낮은 발 · 발목 · 발끝 높이
    if (fk && (hips || wide)) {
      FT[0].ft.getWorldPosition(_g0); FT[1].ft.getWorldPosition(_g1);
      if (wide) {                                                     // 발의 앞뒤 폭 ÷ 박자 (몸의 자리 기준, 가는 쪽으로): 발이 뒤로 가는 빠르기가 그대로라 쓸리지 않고, 높이도 그대로다
        const v = hyp2(p.vx || 0, p.vz || 0), ux = v > 0.5 ? p.vx / v : Math.sin(this.yawV), uz = v > 0.5 ? p.vz / v : Math.cos(this.yawV);
        const R = this.actor.root.position; for (let j = 0; j < 2; j++) { const a = j ? _g1 : _g0, d = ((a.x - R.x) * ux + (a.z - R.z) * uz) * (1 - 1 / cw); a.x -= ux * d; a.z -= uz * d; }
      }
    }
    if (fk && loco && legs) {
      if (FT[0].toe && FT[1].toe) { t0 = FT[0].toe.getWorldPosition(_f0).y; t1 = FT[1].toe.getWorldPosition(_f1).y; }
      a0 = FT[0].ft.getWorldPosition(_g2).y; a1 = FT[1].ft.getWorldPosition(_g3).y; y0 = Math.min(a0 + t0, a1 + t1) / 2;
    }
    for (let i = 0; i < I_LEG; i++) {
      const x = SA[3 * i], y = SA[3 * i + 1], z = SA[3 * i + 2];
      if (x === 0 && y === 0 && z === 0) continue;
      if (i === I_CHEST) chest(rig, x, y, z); else canon(rig, POSE_BONES[i], x, y, z);
    }
    if ((hips || wide) && rig.hips) {
      if (SDY) rig.hips.bone.position.addScaledVector(rig.hips.up, SDY * rig.hipY);
      if (sdx) rig.hips.bone.position.addScaledVector(rig.hips.side, sdx);
      if (fk) {
        if (turn) { const P = this.actor.root.position, c = Math.cos(turn), n = Math.sin(turn); for (let j = 0; j < 2; j++) { const v = j ? _g1 : _g0, dx = v.x - P.x, dz = v.z - P.z; v.x = P.x + dx * c + dz * n; v.z = P.z - dx * n + dz * c; } }
        if (keepL) this._solve(FT[0].up, FT[0].kn, FT[0].ft, _g0);
        if (keepR) this._solve(FT[1].up, FT[1].kn, FT[1].ft, _g1);
      }
    }
    if (legs) {
      for (let i = I_LEG; i < N_POSE; i++) if (SA[3 * i] !== 0 || SA[3 * i + 1] !== 0 || SA[3 * i + 2] !== 0) canon(rig, POSE_BONES[i], SA[3 * i], SA[3 * i + 1], SA[3 * i + 2]);
      if (fk && loco) {
        if (stand > 0.01) for (let j = 0; j < 2; j++) {                 // 서 있는 자세: 두 발을 다 바탕 자세의 높이로 내려 딛는다 (발목이나 발끝, 먼저 닿는 쪽)
          const F = FT[j]; F.ft.getWorldPosition(_g2); if (F.toe) F.toe.getWorldPosition(_g3);
          const d = (F.toe ? Math.min(_g2.y - (j ? a1 : a0), _g3.y - (j ? t1 : t0)) : _g2.y - (j ? a1 : a0)) * Math.min(1, stand);
          if (Math.abs(d) > 0.002) { _g2.y -= d; this._solve(F.up, F.kn, F.ft, _g2); }
        } else {                                                       // 달리며 다리를 들 때: 낮은 발이 땅에 묻히면 몸을 올린다
          footPoint(FT[0], _f0); footPoint(FT[1], _f1);
          const d = clamp((y0 - Math.min(_f0.y, _f1.y)) / sc, 0, 0.25);
          if (d > 0) rig.hips.bone.position.addScaledVector(rig.hips.up, d);
        }
      }
    }
  }

  /**
   * 급하게 꺾기 (spec.cut, FOOT.cut): 걸음 섞임 위에 꺾는 클립을 무게로 얹는다 — 바탕 층이 바뀌지 않아 달리기 ↔ 꺾기가 깜박이지 않고, 끝나면 달리기로 녹아 나온다.
   * 층이 다 덮은 동안 걸음 위상을 밀어낸 바깥발에 맞춰 둔다 (녹아 나올 때 그 발이 뒤에서 땅을 찬다)
   */
  _cut(spec, p, dt) {
    const C = FOOT.cut, on = !!spec.cut;
    if (on) {
      if (spec.cut !== this.ctName) { if (this.ctName) this.ctW = 0; this.ctName = spec.cut; this.ctA = this.A._action(this.A.src.pick(spec.cut), 0); }
      this.ctT = spec.cutT;
    }
    if (!this.ctA) { this.ctE = 0; return; }
    if (dt > 0) this.ctW = on ? Math.min(1, this.ctW + dt / (p.cutback > 0 ? C.turn : C.into)) : Math.max(0, this.ctW - dt / C.out);
    const w = this.ctE = this.ctW * this.ctW * (3 - 2 * this.ctW);
    if (w <= 0) return;
    if (w > 0.97 && !p.hasBall) this.phi = this.ctName === 'cut_l' ? C.phase : (C.phase + 0.5) % 1;
    for (let i = 0; i < this.actB.length; i++) this.actB[i].setEffectiveWeight(this.actB[i].getEffectiveWeight() * (1 - w));
    this.ctA.time = this.ctT;
    this._w(this.ctA, w);
  }

  /** 디딘 발 붙들기 (MOTION.stick). _pvStore 다음: 뿌리 자리가 다 정해졌고 발 뼈의 세계 행렬이 막 고쳐졌다 — 행렬에서 자리를 바로 읽는다 */
  _stick() {
    const K = MOTION.stick, F = this.feet, S = this.sk, SW = this.skW, dt = this.ikDt;
    if (!K.on || !F[0].up || !F[1].up || !F[0].toe || !F[1].toe || !F[0].kn || !F[1].kn) return;
    const root = this.actor.root, sc = root.scale.y || 1, on = this.pvElig;
    if (!on && S[0] === 0 && S[1] === 0 && S[6] === 0 && S[7] === 0) { this.skOk = false; return; }
    const R = root.position;
    // 달리는 동안은 _pvStore 가 방금 발끝까지의 행렬을 고쳤고 그 뒤로 뿌리만 옆으로 움직였을 수 있다: 뼈 사슬을 다시 걷지 않고 그 차만 더한다
    let ex = 0, ez = 0;
    if (on && MOTION.pivot.on) { const m = root.matrixWorld.elements; ex = R.x - m[12]; ez = R.z - m[14]; }
    else { F[0].toe.updateWorldMatrix(true, false); F[1].toe.updateWorldMatrix(true, false); }
    if (on) for (let k = 0; k < 2; k++) {                                                                      // 이 몸의 발끝 · 발목이 땅일 때의 높이 (가장 낮았던 값, 천천히 잊는다)
      const lo = (Math.min((k ? F[0].ft : F[0].toe).matrixWorld.elements[13], (k ? F[1].ft : F[1].toe).matrixWorld.elements[13]) - R.y) / sc, g = k ? this.skA : this.skG, v = !(g < lo) ? lo : g + (lo - g) * Math.min(1, 0.4 * dt);
      if (k) this.skA = v; else this.skG = v;
    }
    const kick = on ? 0 : this.A.cur.spec.modFoot || 0;                                                        // 차는 발(+1 = 오른발)은 접촉 틱에 클립 그대로여야 한다: 빨리 놓는다
    for (let j = 0; j < 2; j++) {
      const i = 6 * j, t = F[j].toe.matrixWorld.elements, a = F[j].ft.matrixWorld.elements;
      let wt = on ? 1 - smoothstep(K.toe[0], K.toe[1], (t[13] - R.y) / sc - this.skG) : 0, wa = on ? 1 - smoothstep(K.toe[0], K.toe[1], (a[13] - R.y) / sc - this.skA) : 0;
      const w1 = Math.max(wt, wa) * (this.cutP ? 1 : K.hold), w = Math.min(w1, SW[j] + dt / K.grab); SW[j] = dt > 0 ? w : SW[j];     // 닿자마자 뚝 붙들지 않는다
      const tx = t[12] + ex, tz = t[14] + ez, ax = a[12] + ex, az = a[14] + ez;
      let ox = S[i], oz = S[i + 1];
      if (dt > 0) {
        if (w > 0 && this.skOk) {
          wt = (wt / (wt + wa)) * w; wa = w - wt;                                                                    // 뒤꿈치로 디디면 발목이, 차고 나가면 발끝이 붙어 있는 점이다
          const dx = (tx - S[i + 2]) * wt + (ax - S[i + 4]) * wa, dz = (tz - S[i + 3]) * wt + (az - S[i + 5]) * wa;
          if (dx * dx + dz * dz < 0.09 * sc * sc) {                                                            // (넘으면 순간 이동)
            const m = hyp2(ox, oz) / (K.max * sc), out = -(dx * ox + dz * oz) > 0 ? clamp(1 - m * m, 0, 1) : 1;  // 멀리 어긋날수록 덜 붙든다 (다리가 끝까지 펴지지 않게)
            ox -= dx * out; oz -= dz * out;
          }
        }
        const k = Math.exp((-dt * (1 - w)) / (on ? K.tau : kick === (j ? 1 : -1) ? K.off : K.tau));
        ox *= k; oz *= k;
        if (ox * ox + oz * oz < 1e-6) ox = oz = 0;
        S[i] = ox; S[i + 1] = oz;
      }
      S[i + 2] = tx; S[i + 3] = tz; S[i + 4] = ax; S[i + 5] = az;
      if (ox !== 0 || oz !== 0) shiftFoot(F[j], ox, oz);
    }
    this.skOk = on;
  }

  /** 공 밟기 (드리블 스타일의 서 있는 자세): 오른발을 공 위에. 품질과 상관없이 공을 가진 이 한 명만. post 의 끝 — 뿌리 자리를 다 놓은 뒤 */
  _onBall() {
    const w = this.dgW, f = this.feet[1], B = this.rig && this.rig.bones.footR;
    if (w < 0.02 || !f.up || !f.kn || !f.ft || !B) return;
    const root = this.actor.root, sc = root.scale.y || 1, sn = Math.sin(this.yawV), cs = Math.cos(this.yawV), b = this.bw;
    f.ft.getWorldPosition(_g0);
    const roll = 0.05 + 0.055 * Math.sin((2 * PI * this.A.clock) / 1.5);                   // 발바닥으로 앞뒤로 굴린다
    _g1.set(b.x - sn * roll * sc, b.y + MOTION.style.r * (2 * (this.actor.ballView ? this.actor.ballView.k : 1) - 1) + MOTION.style.sole * sc, b.z - cs * roll * sc);      // 그려진 공의 꼭대기 (공은 카메라에 맞춰 k 배로 그린다)
    _g0.lerp(_g1, w);
    this._solve(f.up, f.kn, f.ft, _g0);
    _qFoot.copy(f.ft.quaternion);
    this._flatFoot(B, 6 * D2R, -6 * D2R);
    f.ft.quaternion.slerp(_qFoot, 1 - w);
    // 디딘 왼발은 몸 바로 밑 조금 앞으로 (바탕의 선 자세는 왼발이 공 옆까지 나가 있어 뒤로 넘어지는 몸이 된다). 옮기는 동안 발을 든다
    const g = this.feet[0];
    if (!g.up || !g.kn || !g.ft) return;
    g.ft.getWorldPosition(_g0);
    const R = root.position, al = (_g0.x - R.x) * sn + (_g0.z - R.z) * cs, want = 0.1 * sc, k = (Math.min(al, want) - al) * w;
    _g0.x += sn * k; _g0.z += cs * k; _g0.y += 0.07 * Math.sin(PI * w) * sc;
    this._solve(g.up, g.kn, g.ft, _g0);
  }

  _overlays(spec, frame, ballWorld) {
    const A = this.A, proc = this.src.proc, dt = frame.dt || 0;
    const k = 1 - Math.exp(-12 * dt);
    const OW = this.ovW;                                  // 무게는 Float64Array 에 (A.ov 사전에 실수를 쓰면 프레임마다 수 상자를 만든다)
    for (let i = 0; i < OV_NAMES.length; i++) {
      const n = OV_NAMES[i];
      let target = 0;
      if (spec.overlay === n) target = spec.ovW;
      else if (spec.ov2 === n) target = spec.ov2W;
      const instant = n === 'header_nod' || n === 'reach_ball';
      const wv = OW[i] = instant ? target : OW[i] + (target - OW[i]) * k;
      if (wv < 0.01) continue;
      if (n === 'header_nod') { OV_D.d = A.view.s - spec.sEv; proc.overlay(n, this.actor, wv, OV_D); }
      else if (n === 'reach_ball') { OV_T.target = ballWorld; proc.overlay(n, this.actor, wv, OV_T); OV_T.target = null; }
      else { OV_C.t = A.clock; proc.overlay(n, this.actor, wv, OV_C); }
    }
    A.ov.look_ball = 0;
  }

  // ───────────────────────── 관성 섞기 ─────────────────────────

  /**
   * T > 0: 새 바탕 층 — 차를 잡는다. T = 0: 순간 이동(섞지 않음). T < 0: 바뀌지 않음 (자세가 뛰면 저절로 잡는다).
   * s = 상태 시계(틱). tcS ≥ 0 으로 잡은 섞임은 실제 시간 대신 (s − 시작) / 60 으로 진행한다 — 접촉 틱에 반드시 끝난다
   */
  _inert(T, dt, liftT, s) {
    const n = this.n, bones = this.bones, tq = this.tq, hb = this.hb;
    for (let i = 0; i < n; i++) { const q = bones[i].quaternion, o = 4 * i; tq[o] = q._x; tq[o + 1] = q._y; tq[o + 2] = q._z; tq[o + 3] = q._w; }
    if (hb) { this.tp[0] = hb.position.x; this.tp[1] = hb.position.y; this.tp[2] = hb.position.z; }
    if (T < 0 && this.has >= 1 && dt > 0 && !this.noGuard && !(this.iOn && this.iClk)) {
      const thr = Math.max(MOTION.guardRad, MOTION.guardRate * dt), cmin = Math.cos(thr / 2), lq = this.lq;
      let big = false;
      for (let i = 0; i < n && !big; i++) {
        const o = 4 * i;
        if (Math.abs(tq[o] * lq[o] + tq[o + 1] * lq[o + 1] + tq[o + 2] * lq[o + 2] + tq[o + 3] * lq[o + 3]) < cmin) big = true;
      }
      if (!big && hb && hyp3(this.tp[0] - this.lp[0], this.tp[1] - this.lp[1], this.tp[2] - this.lp[2]) * this.posScale > MOTION.guardPos) big = true;
      const gT = MOTION.blend.guard;
      T = big ? gT : T; this.nGuard += big ? 1 : 0;
    }
    if (T === 0) { this.iOn = false; this.has = 0; }
    else if (T > 0 && this.has >= 1) {
      this._capture(T, liftT);
      // 상태 시계: 바꾼 프레임이 이미 한 프레임 나아간 것으로 (실제 시간 쪽 it += dt 와 같게 — 첫 프레임부터 새 자세가 보인다)
      this.iClk = this.tcS >= 0; this.is0 = this.tcS - 60 * dt; this.isP = s;
    }
    let lift = liftT;
    if (this.iOn) {
      if (this.iClk && s >= this.isP - 1e-6) this.it = (s - this.is0) / 60;
      else { this.iClk = false; this.it += dt; }      // 상태가 다시 시작됨: 남은 몫은 실제 시간으로
      this.isP = s;
      if (this.it >= this.iT) this.iOn = false;
      else {
        const t = this.it, cf = this.cf, ax = this.ax, on = this.on;
        const bT = this.bT;
        for (let i = 0; i < n; i++) {
          if (!on[i] || t >= bT[i]) continue;
          const x = poly(cf, 6 * i, t);
          if (x > -1e-6 && x < 1e-6) continue;
          const h = 0.5 * x, s = Math.sin(h);
          _qa.set(ax[3 * i] * s, ax[3 * i + 1] * s, ax[3 * i + 2] * s, Math.cos(h));
          bones[i].quaternion.premultiply(_qa);
        }
        if (this.pon && hb && t < this.iTl) {
          const x = poly(this.pcf, 0, t);
          hb.position.x += this.pax[0] * x; hb.position.y += this.pax[1] * x; hb.position.z += this.pax[2] * x;
        }
        if (this.lon && t < this.iTL) lift += this.lon === 2 ? this.lDl * (1 - Math.pow(t / this.iTL, 1.35)) : poly(this.lcf, 0, t);
      }
    }
    // 이력: 보이는 바탕 자세 (덧입힘 앞)
    let t2 = this.pq2; this.pq2 = this.pq; this.pq = t2;
    const pq = this.pq;
    for (let i = 0; i < n; i++) { const q = bones[i].quaternion, o = 4 * i; pq[o] = q._x; pq[o + 1] = q._y; pq[o + 2] = q._z; pq[o + 3] = q._w; }
    t2 = this.pp2; this.pp2 = this.pp; this.pp = t2;
    if (hb) { this.pp[0] = hb.position.x; this.pp[1] = hb.position.y; this.pp[2] = hb.position.z; }
    t2 = this.lq; this.lq = this.tq; this.tq = t2;
    t2 = this.lp; this.lp = this.tp; this.tp = t2;
    this.liftP2 = this.liftP; this.liftP = lift;
    this.pdt = dt;
    this.has = Math.min(2, this.has + 1);
    this.A.lift = lift;
  }

  _capture(T, liftT) {
    const n = this.n, k = MOTION.k, pq = this.pq, pq2 = this.pq2, tq = this.tq, cf = this.cf, ax = this.ax, on = this.on, bT = this.bT, am = this.armM;
    // 상태 시계 섞기(킥 · 타격)에서 팔만 armT 까지 (접촉 순간의 팔은 몸을 받치지 않는다 — 달리던 팔이 2틱 만에 꺾여 α 가 튀던 것)
    const BL = MOTION.blend, Ta = this.tcS >= 0 ? Math.max(T, BL.armT) : T, L = this.A.cur.spec;
    // 킥: 몸통과 디딤발은 조금 길게 (차는 다리 · 골반만 접촉 틱에 정확히). 발이 정해지지 않은 동작(헤더)과 타격은 그대로
    const kf = this.tcS >= 0 && L.cat === 'kick' && this.A.view.memo.kickFoot ? L.modFoot : 0, Tb = kf ? Math.max(T, BL.trunkT) : T, Ts = kf ? Math.max(T, BL.standT) : T;
    const dtp = this.pdt, useV = this.has >= 2 && dtp > 1e-5;
    for (let i = 0; i < n; i++) {
      const o = 4 * i;
      const d = qdiv(pq, o, tq, o);
      const s = hyp3(d[0], d[1], d[2]);
      if (s < 1e-6) { on[i] = 0; continue; }
      const ang = 2 * Math.atan2(s, d[3]);
      const x = d[0] / s, y = d[1] / s, z = d[2] / s;
      let v0 = 0;
      if (useV) {
        const e = qdiv(pq, o, pq2, o);
        const s2 = hyp3(e[0], e[1], e[2]);
        if (s2 > 1e-9) v0 = ((2 * Math.atan2(s2, e[3])) / s2) * (e[0] * x + e[1] * y + e[2] * z) / dtp;
      }
      const c = am[i], Ti = c === 1 ? Ta : c === 2 ? Tb : (c === 3 && kf > 0) || (c === 4 && kf < 0) ? Ts : T;
      v0 = clamp(v0, (-4 * ang) / Ti, 12);
      ax[3 * i] = x; ax[3 * i + 1] = y; ax[3 * i + 2] = z;
      quintic(cf, 6 * i, ang, v0, Ti, k);
      bT[i] = Ti;
      on[i] = 1;
    }
    this.pon = 0;
    if (this.hb) {
      const dx = this.pp[0] - this.tp[0], dy = this.pp[1] - this.tp[1], dz = this.pp[2] - this.tp[2], mag = hyp3(dx, dy, dz);
      if (mag > 1e-6) {
        const x = dx / mag, y = dy / mag, z = dz / mag;
        let v0 = useV ? ((this.pp[0] - this.pp2[0]) * x + (this.pp[1] - this.pp2[1]) * y + (this.pp[2] - this.pp2[2]) * z) / dtp : 0;
        v0 = clamp(v0, (-4 * mag) / T, (4 * mag) / T + 2 / this.posScale);
        this.pax[0] = x; this.pax[1] = y; this.pax[2] = z;
        quintic(this.pcf, 0, mag, v0, T, k);
        this.pon = 1;
      }
    }
    this.lon = 0;
    const dl = this.liftP - liftT;
    if (Math.abs(dl) > 1e-4) {
      const v0 = useV ? clamp((this.liftP - this.liftP2) / dtp, -8, 8) : 0;
      quintic(this.lcf, 0, dl, v0, T, k);
      this.lon = this.liftMin ? 2 : 1; this.lDl = dl;
    }
    this.iTL = this.liftMin || T;
    this.iT = Math.max(Ta, Tb, Ts, this.lon ? this.iTL : 0); this.iTl = T; this.it = 0; this.iOn = true;
  }

  // ───────────────────────── 뿌리: 방향 · 기울임 ─────────────────────────

  /**
   * chars.js 가 뿌리를 놓기 전에 부른다. yawSim = 보간한 sim 방향 → 보이는 방향.
   * 자유 상태: 임계 감쇠 용수철이 sim 방향과 그 회전 속도를 함께 따라간다 (도는 중에도 늦지 않고, 틱 사이 · 갑자기 바뀐 방향만 부드럽게).
   * 동작 상태(ACTION_YAW): 들어올 때 남은 차를 접촉 · 시작 틱까지 0 으로 — 그 프레임의 방향은 sim 그대로.
   */
  yaw(p, yawSim, frame, tp, alpha = 1, match = null) {
    const dt = frame.dt || 0, ts = p.ts ?? 1;
    if (!this.yawOk || tp) {
      this.yawV = yawSim; this.yawVel = 0; this.yawT = yawSim; this.yawOk = true; this.yawState = p.state; this.yawTick = p.stateTick; this.yawE0 = 0;
      this.svx = p.vx || 0; this.svz = p.vz || 0; this.sax = this.saz = 0;
      this.ox = this.oz = 0; this.pvOk = false; this.flI = -1; this.odx = this.odz = 0; this.actF = -1; this.fcOn = 0; this.fcTurn = false;
      return yawSim;
    }
    const Y = MOTION.yaw, st = p.state, yaw0 = this.yawV, gy = keeperYaw(p, match), gk = gy === gy;
    if (gk) yawSim = gy;      // 골키퍼의 몸 날리기 · 안고 있기 · 던지기 (football.js, 그림 전용)
    // sim 방향의 실제 회전 속도 = 보간한 방향의 프레임 미분. sim 의 틱당 회전은 이미 ts 를 곱한 것이라 다시 곱하지 않는다
    // (느린 선수를 ts² 로 보던 것). sub 프레임 · 개발용 ?speed 슬로(실제 dt) 모두 같은 잣대
    const vt = dt > 0 ? clamp(wrap(yawSim - this.yawT) / dt, -Y.vmax, Y.vmax) : 0;
    const fT = ACTION_YAW.has(st) ? NaN : gk ? gy : faceYaw(p, match, this.fcOn === 2), fOn = fT === fT;
    this.fcOn = fOn ? 2 : this.fcOn === 2 ? 1 : this.fcOn;
    if (ACTION_YAW.has(st)) {
      this.fcOn = 0;
      if (st !== this.yawState || p.stateTick < this.yawTick - 1e-6) {
        this.yawE0 = clamp(wrap(this.yawV - yawSim), -Y.maxErr, Y.maxErr); this.yawSEv = contactTick(p);
        const a0 = this.act0; a0[0] = this.pitch; a0[1] = this.roll; a0[2] = this.ox; a0[3] = this.oz; a0[4] = this.wd;
      }
      const s = Math.max(0, p.stateTick - (1 - alpha) * ts);
      // 남은 몫: 들어올 때 1 → 접촉(시작) 틱에 0. 방향 차 · 기울임 · 뿌리 어긋남 · 아래몸 비틀기가 함께 0 이 된다 (접촉 프레임은 sim 그대로)
      const fk = this.yawSEv > 0 ? 1 - smoothstep(0, this.yawSEv, s) : 0;
      this.actF = fk;
      const nv = wrap(yawSim + this.yawE0 * fk);
      this.yawVel = dt > 0 ? wrap(nv - this.yawV) / dt : 0;
      this.yawV = nv;
    } else if (this.fcOn) {
      // 공을 보며 움직이기 (football.js, 그림 전용): 몸은 공 쪽, 다리는 옆 · 뒷걸음. sim 의 방향으로 돌아갈 때도 같은 용수철로 — 휙 돌지 않는다
      this.actF = -1;
      if (dt > 0) {
        const FC = FOOT.face, vm = fOn ? FC.vmax : FC.backMax;
        let e0 = wrap(this.yawV - (fOn ? fT : yawSim));
        if (fOn && !gk) {
          const ae = Math.abs(e0);
          if (this.fcTurn ? ae < FC.done : ae > FC.slack[hyp2(p.vx || 0, p.vz || 0) > 0.4 ? 1 : 0]) this.fcTurn = !this.fcTurn;
          if (!this.fcTurn) e0 = 0;
        } else this.fcTurn = false;
        spring(e0, this.yawVel, 0, fOn ? FC.omega : FC.backOmega, dt, true);
        const st1 = clamp(SPR[0] - e0, -vm * dt, vm * dt);
        this.yawV = wrap(this.yawV + st1); this.yawVel = st1 / dt;
        if (!fOn && Math.abs(e0 + st1) < 0.06) this.fcOn = 0;
      }
    } else if (dt > 0) {
      this.actF = -1;
      const r = wrap(yawSim - this.yawT) - vt * dt;   // 회전 속도로 설명되지 않는 몫 = 한 번에 바뀐 방향 (vmax 넘는 몫)
      const e0 = wrap(this.yawV - this.yawT) - r;
      const w = Y.omega, f = Math.exp(-w * dt);
      // 넘침 없음: 임계 감쇠 해 e(t) = (e0 + (u0 + ω·e0)·t)·e^(−ωt) 가 0 을 지나지 않게 상대 속도 u0 를 자른다
      // (sim 이 돌기를 멈춘 틱에 앞먹임이 끊기며 보이는 방향이 7° 넘쳤다가 돌아오던 것)
      let u0 = this.yawVel - vt;
      if (e0 > 0 ? u0 < -w * e0 : e0 < 0 && u0 > -w * e0) u0 = -w * e0;
      const e1 = clamp((e0 + (u0 + w * e0) * dt) * f, -Y.maxErr, Y.maxErr);
      const u1 = (u0 - w * (u0 + w * e0) * dt) * f;
      this.yawV = wrap(yawSim + e1);
      this.yawVel = vt + u1;
    }
    this.yawT = yawSim; this.yawState = st; this.yawTick = p.stateTick;
    this._lean(p, dt);
    this._pivot(p, dt, yaw0);
    return this.yawV;
  }

  /**
   * 돌 때 디딘 발을 축으로: 지난 프레임의 디딤발(방향 기준 자리)이 이번 방향으로 돌며 움직일 몫만큼 보이는 뿌리를 반대로 옮긴다.
   * 어긋남은 천천히(발이 떠 있으면 빨리 · 걸음이 아니면 곧) 0 으로 — 디딘 채 되돌릴 때는 vmax m/s 까지만 (그만큼만 발이 미끄러진다).
   * 동작 상태에서는 들어올 때의 어긋남을 접촉 틱까지 0 으로. odx · odz = 되돌림 · 한도가 이번 프레임 옮긴 몫 (디딤발 잡기가 빼고 잰다)
   */
  _pivot(p, dt, yaw0) {
    const PV = MOTION.pivot;
    this.odx = 0; this.odz = 0;
    if (!(dt > 0)) return;
    if (this.actF >= 0) {
      const nx = this.act0[2] * this.actF, nz = this.act0[3] * this.actF;
      this.odx = nx - this.ox; this.odz = nz - this.oz; this.ox = nx; this.oz = nz;
      return;
    }
    const rw = this.pvOk && PV.on ? this.cutP ? 1 : 1 - smoothstep(PV.rotV[0], PV.rotV[1], hyp2(p.vx || 0, p.vz || 0)) : 0;
    if (rw > 0) {
      const c0 = Math.cos(yaw0), s0 = Math.sin(yaw0), c1 = Math.cos(this.yawV), s1 = Math.sin(this.yawV), fx = this.pfx * rw, fz = this.pfz * rw;
      this.ox += fx * (c0 - c1) + fz * (s0 - s1);     // three.js Y 돌림: x' = x·c + z·s, z' = −x·s + z·c
      this.oz += fz * (c0 - c1) - fx * (s0 - s1);
    }
    const ox1 = this.ox, oz1 = this.oz, sc = this.actor.root.scale.y || 1;
    const planted = this.pvElig && !this.pvAir;
    const held = planted && this.lockW > 0.01;
    const tau = !this.pvElig ? PV.tauOff : this.pvAir ? PV.tauAir : held ? PV.tau : PV.tauRun;
    const k = 1 - Math.exp(-dt / tau);
    let dx = -ox1 * k, dz = -oz1 * k;
    if (held) { const m = hyp2(dx, dz), lim = PV.vmax * sc * dt; if (m > lim) { dx *= lim / m; dz *= lim / m; } }
    this.ox = ox1 + dx; this.oz = oz1 + dz;
    const m = hyp2(this.ox, this.oz), lim = PV.max * sc;
    if (m > lim) { this.ox *= lim / m; this.oz *= lim / m; }
    this.odx = this.ox - ox1; this.odz = this.oz - oz1;
  }

  /**
   * post 끝: 디딤발 잡기 + 이번 프레임의 디딤발(두 발 중 낮은 발)을 방향 기준 자리로 적어 둔다.
   * 같은 발이 두 프레임 디뎠고 몸(sim)이 거의 서 있으면(lockW), 그 발이 세계에서 움직인 몫(되돌림 odx · odz 는 빼고)을 보이는 뿌리로 지운다 —
   * 멈출 때 걸음 → 서기 섞임이 디딘 발을 9–11 m/s 로 쓸던 것. 한 프레임에 step m 넘게 움직이면(클립이 갑자기 바뀜) 잡지 않는다
   */
  _pvStore() {
    this.pvOk = false; this.pvAir = false;
    const F = this.feet, PV = MOTION.pivot;
    if (!this.pvElig || !PV.on || !F[0].ft || !F[1].ft) { this.flI = -1; this.lf[0] = this.lf[1] = 0; return; }
    const root = this.actor.root, sc = root.scale.y || 1, gy = root.position.y + PV.plant * sc, fp = this.fp;
    const rig = root.hkRig, once = rig && F[0].toe && F[1].toe && F[0].toe.parent === F[0].ft && F[1].toe.parent === F[1].ft;
    if (once) { rig.pair(F[0].toe.hkAt, F[1].toe.hkAt); footAt(F[0], _f0); footAt(F[1], _f1); }      // 발목은 발끝까지 가는 길에 있다: 사슬을 한 번만 걷는다
    else { footPoint(F[0], _f0); footPoint(F[1], _f1); }
    let fi = _f0.y <= _f1.y ? 0 : 1, lsw = -1, ltg = 0;
    if (this.flI >= 0 && this.lockW > 0.01) {
      const mL = hyp2(_f0.x - fp[0] - this.odx, _f0.z - fp[1] - this.odz), mR = hyp2(_f1.x - fp[2] - this.odx, _f1.z - fp[3] - this.odz);
      // 디딘 발: 멈추는 섞임이 시작될 때 한 번 고르고 끝까지 지킨다 (프레임마다 고르면 두 발이 번갈아 들렸다).
      // 딛고 있는 발 가운데 서기 자세의 제자리까지 덜 가야 하는 발 — 뿌리 어긋남이 작다. 섞임 밖에서는 덜 움직인 발
      if (!this.stopping) this.stI = -1;
      let si = this.stI;
      if (si < 0) {
        const p0 = _f0.y < gy, p1 = _f1.y < gy;
        if (this.stopping && p0 && p1 && this.idleFt) si = this._idleDist(_f0, 0, sc) <= this._idleDist(_f1, 1, sc) ? 0 : 1;
        else if (p0 !== p1) si = p0 ? 0 : 1;
        else si = mL <= mR ? 0 : 1;
        if (this.stopping && (p0 || p1)) this.stI = si;
      }
      const st = si === 0 ? _f0 : _f1;
      if (st.y < gy) {
        fi = si;
        const dx = (st.x - fp[2 * si] - this.odx) * this.lockW, dz = (st.z - fp[2 * si + 1] - this.odz) * this.lockW;
        if (hyp2(dx, dz) < PV.step * sc) {
          let nx = this.ox - dx, nz = this.oz - dz;
          const nm = hyp2(nx, nz), mx = Math.max(PV.lockMax * sc, hyp2(this.ox, this.oz));
          if (nm > mx) { nx *= mx / nm; nz *= mx / nm; }
          const ex = nx - this.ox, ez = nz - this.oz;
          root.position.x += ex; root.position.z += ez;
          _f0.x += ex; _f0.z += ez; _f1.x += ex; _f1.z += ez;
          this.ox = nx; this.oz = nz;
        }
        // 멈춤 · 출발 걸음: 옮겨 가는 발은 그 빠르기만큼 들어 올린다 (두 뼈 IK — 끌지 않고 딛는다). 들어 올림은 발마다 liftTau 로
        // 고른다 (프레임마다 쓸리는 빠르기를 그대로 쓰면 무릎이 떨려 걷기 · 서기의 α 가 두세 배로 튀었다)
        const ms = si === 0 ? mR : mL, dt = this.ikDt;
        if ((this.stopping || this.starting) && dt > 0) { lsw = 1 - si; ltg = Math.min(PV.liftMax, (ms / dt) * PV.liftK) * sc * this.lockW; }
      }
    }
    { // 고른 들어 올림을 쓴다 (목표가 없는 발은 빨리 내린다 — 잡기 밖으로 나가도 한 프레임에 떨어지지 않는다)
      const dt = this.ikDt, LF = this.lf;
      if (dt > 0) {
        const kl = 1 - Math.exp(-dt / PV.liftTau);
        for (let j = 0; j < 2; j++) {
          LF[j] += ((j === lsw ? ltg : 0) - LF[j]) * (j === lsw ? kl : Math.min(1, kl * 3));
          const f = F[j];
          if (LF[j] > 0.004 && f.up && f.kn) {
            root.updateMatrixWorld(true);
            f.ft.getWorldPosition(_vt);
            _vt.y += LF[j];
            this._solve(f.up, f.kn, f.ft, _vt);
            footPoint(f, j === 0 ? _f0 : _f1);
          }
        }
      }
    }
    fp[0] = _f0.x; fp[1] = _f0.z; fp[2] = _f1.x; fp[3] = _f1.z;
    const lo = fi === 0 ? _f0 : _f1;
    this.flI = fi;
    if (lo.y > gy) { this.pvAir = true; return; }
    const dx = lo.x - root.position.x, dz = lo.z - root.position.z, c = Math.cos(this.yawV), s = Math.sin(this.yawV);
    this.pfx = dx * c - dz * s; this.pfz = dx * s + dz * c;
    this.pvOk = true;
  }

  /** 발 f(세계)가 서기 자세의 그 발 자리(뿌리 · 방향 기준, 다리 길이 비로 잰 것)에서 떨어진 수평 거리 */
  _idleDist(f, k, sc) {
    const root = this.actor.root, c = Math.cos(this.yawV), s = Math.sin(this.yawV), L = this.legM * sc, I = this.idleFt;
    const dx = f.x - root.position.x, dz = f.z - root.position.z;
    return hyp2(dx * c - dz * s - I[2 * k] * L, dx * s + dz * c - I[2 * k + 1] * L);
  }

  _lean(p, dt) {
    if (!(dt > 0)) return;
    const LN = MOTION.lean;
    const kv = 1 - Math.exp(-dt / LN.velTau), ka = 1 - Math.exp(-dt / LN.accTau);
    const pvx = this.svx, pvz = this.svz;
    this.svx += ((p.vx || 0) - this.svx) * kv; this.svz += ((p.vz || 0) - this.svz) * kv;
    this.sax += ((this.svx - pvx) / dt - this.sax) * ka; this.saz += ((this.svz - pvz) / dt - this.saz) * ka;
    const fx = Math.sin(this.yawV), fz = Math.cos(this.yawV);
    const aF = this.sax * fx + this.saz * fz;
    const lat = hyp2(this.svx, this.svz) * this.yawVel;
    const wT = LEAN_STATES.has(p.state) && !this.A.cine ? 1 : 0;
    this.leanW += (wT - this.leanW) * (1 - Math.exp(-dt / LN.wTau));
    const pitchT = clamp(aF * LN.pitchK, LN.pitch[0], LN.pitch[1]) * this.leanW;
    const rollT = clamp(lat * LN.rollK, -LN.roll, LN.roll) * this.leanW;
    const kl = 1 - Math.exp(-dt / LN.tau);
    this.pitch += (pitchT - this.pitch) * kl;
    this.roll += (rollT - this.roll) * kl;
    if (this.actF >= 0) { this.pitch = this.act0[0] * this.actF; this.roll = this.act0[1] * this.actF; this.leanW = 0; }   // 동작: 접촉 틱에 0
    _e.set(this.pitch, 0, -this.roll, 'YXZ');
    this.qLean.setFromEuler(_e);
  }

  /** chars.js: 뿌리 방향을 놓은 뒤 몸 기울임을 곱한다 (발 밑을 축으로) */
  lean(root) {
    if (Math.abs(this.pitch) + Math.abs(this.roll) > 1e-5) root.quaternion.multiply(this.qLean);
    root.position.x += this.ox; root.position.z += this.oz;
  }

  // ───────────────────────── 이어지는 덧입힘 ─────────────────────────

  /** 상태에 들어온 순간: 맞은 흔들림 */
  _state(p) {
    if (p.state === this.st && p.sub === this.ss) return;
    const prev = this.st;
    this.st = p.state; this.ss = p.sub;
    if (prev === null) return;
    const FL = MOTION.flinch, a = p.act || {};
    let mag = 0;
    if (p.state === 'stagger') mag = p.sub === 'light' ? FL.light : FL.heavy;
    else if (p.state === 'launched') mag = FL.heavy;
    else if (p.state === 'down' && prev !== 'launched' && prev !== 'down') mag = FL.light;
    if (!mag) return;
    const from = a.from || 'front', F = this.fl;
    if (from === 'back') F.vp += mag;
    else if (from === 'left') F.vr += mag;
    else if (from === 'right') F.vr -= mag;
    else F.vp -= mag;
  }

  _flinch(dt) {
    const F = this.fl;
    if (Math.abs(F.p) + Math.abs(F.vp) + Math.abs(F.r) + Math.abs(F.vr) < 1e-4) { F.p = F.vp = F.r = F.vr = 0; return; }
    const FL = MOTION.flinch, w = FL.omega, z = FL.zeta;
    const steps = dt > 1 / 50 ? 2 : 1, h = dt / steps;
    for (let i = 0; i < steps; i++) {
      F.vp += (-w * w * F.p - 2 * z * w * F.vp) * h; F.p += F.vp * h;
      F.vr += (-w * w * F.r - 2 * z * w * F.vr) * h; F.r += F.vr * h;
    }
    chest(this.rig, F.p, 0, F.r);
    canon(this.rig, 'head', F.p * 0.6, 0, F.r * 0.5);
  }

  /** 떠 있는 동안 멈춘 자세에 팔다리 버둥 */
  _flail(p, L, dt) {
    const held = p.state === 'launched' && Number.isFinite(L.spec.tMax) && L.tau >= L.spec.tMax - 1e-3;
    this.flailW += ((held ? 1 : 0) - this.flailW) * (dt > 0 ? 1 - Math.exp(-dt / 0.12) : 0);
    const w = this.flailW;
    if (w < 0.01) return;
    const t = this.A.clock * 2 * PI, rig = this.rig;
    canon(rig, 'armL', 0, 0, Math.sin(t * 2.1) * 0.3 * w);
    canon(rig, 'armR', 0, 0, Math.cos(t * 2.3) * 0.3 * w);
    canon(rig, 'uplegL', Math.sin(t * 1.7 + 1) * 0.2 * w, 0, 0);
    canon(rig, 'uplegR', Math.sin(t * 1.9 + 2.4) * 0.2 * w, 0, 0);
    canon(rig, 'head', Math.sin(t * 1.3) * 0.1 * w, 0, 0);
  }

  /** 어깨 몸싸움 · 몸 속임 (football.js): 걸음 위에 몸통 · 팔만 덧입힌다 */
  _football(p, match, loco, dt) {
    const F = this.fb, rig = this.rig;
    if (!loco || !match) { if (F.jw > 0.01 || F.fw > 0.01) { const k = dt > 0 ? Math.exp(-dt / 0.06) : 1; F.jw *= k; F.fw *= k; } else { F.jw = F.fw = 0; return; } }
    else F.update(p, match, this.yawV, dt);
    if (F.jw > 0.01) {
      // 상대 쪽 어깨를 낮춰 기대고, 그쪽 팔꿈치를 옆으로 벌려 자리를 지킨다. 바깥 팔은 균형을 잡는다
      const w = F.jw, s = F.js, n = s > 0 ? 'L' : 'R', o = s > 0 ? 'R' : 'L';
      canon(rig, 'hips', 0, 0, -0.07 * s * w);
      chest(rig, 0.1 * w, -0.16 * s * w, -0.26 * s * w);
      canon(rig, 'head', 0, 0, 0.16 * s * w);
      canon(rig, 'arm' + n, -0.15 * w, 0, 0.5 * s * w);
      canon(rig, 'forearm' + n, -0.75 * w, 0, 0);
      canon(rig, 'arm' + o, 0, 0, -0.4 * s * w);
    }
    if (F.fw > 0.01 && !(this.sFeint && p.hasBall)) {      // 드리블 스타일이 있으면 그 속임 동작 (_style)
      // 한쪽으로 어깨를 떨궜다가(앞 절반) 반대로 빠져나간다(뒤 절반)
      const u = F.fu, a = (u < 0.45 ? Math.sin((PI * u) / 0.45) : -0.8 * Math.sin((PI * (u - 0.45)) / 0.55)) * F.fs * F.fw;
      canon(rig, 'hips', 0, 0.12 * a, -0.06 * a);
      chest(rig, 0.1 * Math.abs(a), 0.42 * a, -0.34 * a);
      canon(rig, 'head', 0, -0.2 * a, 0.18 * a);
      canon(rig, 'armL', 0, 0, 0.35 * Math.abs(a));
      canon(rig, 'armR', 0, 0, -0.35 * Math.abs(a));
    }
  }

  /** 머리 · 윗몸 바라보기 (공, 치는 중에는 그 상대). 덧입힘 · 한도 · 용수철 */
  _look(p, match, spec, dt, ballLocal) {
    const LK = MOTION.look, S = this.lk, A = this.A;
    let wT = A.cine ? 0 : LOOK_W[p.state] ?? 0;
    let tx = ballLocal.x, ty = ballLocal.y, tz = ballLocal.z;
    const a = p.act;
    if ((p.state === 'strike' || p.state === 'barge') && a && a.target >= 0 && match.players[a.target]) {
      const q = match.players[a.target], dx = q.x - p.x, dz = q.z - p.z, c = Math.cos(this.yawV), s = Math.sin(this.yawV);
      tx = dx * c - dz * s; tz = dx * s + dz * c; ty = 1.3;
    }
    const hd = hyp2(tx, tz);
    let yawT = 0, pitchT = 0;
    if (hd > 0.05) {
      const ang = Math.atan2(tx, tz);
      if (Math.abs(ang) < LK.behind) {
        yawT = clamp(ang, -LK.yaw, LK.yaw);
        pitchT = clamp(Math.atan2(1.55 - ty, Math.max(0.3, hd)), -LK.pitch, LK.pitch);
      }
    } else wT = 0;
    if (this.bsW > 0.01 && p.hasBall) {                                         // 공을 두고 서 있으면 1.9초마다 고개를 들어 앞을 본다
      const k = (A.clock % 1.9) / 1.9, up = this.bsW * smoothstep(0.5, 0.6, k) * (1 - smoothstep(0.88, 0.98, k));
      pitchT += (-0.06 - pitchT) * up; yawT *= 1 - up;
    }
    if (this.rue > 0) { this.rue -= dt; pitchT = 1; yawT = 0; wT = 1; }             // 패스를 가로채인 사람(ab_cut)은 고개를 떨군다 (SHOP_SPEC 4.7)
    S.w += (wT - S.w) * (dt > 0 ? 1 - Math.exp(-dt / LK.wTau) : 0);
    if (dt > 0) {
      spring(S.yaw, S.vy, yawT, LK.omega, dt); S.yaw = SPR[0]; S.vy = SPR[1];
      spring(S.pitch, S.vp, pitchT, LK.omega, dt); S.pitch = SPR[0]; S.vp = SPR[1];
    }
    const w = S.w;
    if (w < 0.01) return;
    const sp = LK.split, rig = this.rig;
    canon(rig, 'spine2', S.pitch * sp[0] * w, S.yaw * sp[0] * w, 0);
    canon(rig, 'neck', S.pitch * sp[1] * w, S.yaw * sp[1] * w, 0);
    canon(rig, 'head', S.pitch * sp[2] * w, S.yaw * sp[2] * w, 0);
  }

  /**
   * chars.js: 뿌리 자리 · 방향을 다 놓은 뒤 (낮음 품질이 아니면). 서 있거나 천천히 움직일 때 디딘 발을 세계에 고정하고
   * 두 뼈 IK 로 다리를 맞춘다. 발이 고정점에서 멀어지면 놓고(작은 들림) 다음 디딤에서 다시 잡는다.
   */
  post() {
    if (!this.stopping && !this.starting) this._ik();
    this._pvStore();
    this._stick();
    if (this.dgW > 0.02) this._onBall();
    if (this.ffW > 0.02 || this.ffK > 0.02) this._ballFoot(); else this.ffK = 0;
    if (this.tpW > 0.002) this._tap();
    if (this.guW > 0.02) this._guard();
  }

  /** 몸의 앞뒤 · 왼쪽으로 (x 왼쪽, z 앞, y 높이 m) 잰 자리를 세계로 */
  _spot(out, x, y, z) {
    const R = this.actor.root.position, sn = Math.sin(this.yawV), cs = Math.cos(this.yawV);
    return out.set(R.x + cs * x + sn * z, R.y + y, R.z - sn * x + cs * z);
  }

  /**
   * 속임 동작의 발 (post 의 끝). over: 안쪽에서 공 앞으로 → 공 위를 넘어 → 바깥에 내린다, 앞 절반은 한 발 · 뒤 절반은 다른 발. sole: 공을 밟고 몸 쪽으로 끈다.
   * 공은 건드리지 않는다: 발만 그려진 공의 꼭대기를 기준으로 지나간다
   */
  _ballFoot() {
    const X = MOTION.style, over = this.ffO || (this.sRun && this.sRun.act === 'over'), u = this.ffU, second = over && u >= 0.5, q = over ? 2 * u - (second ? 1 : 0) : u;
    const right = (second ? -this.ffS : this.ffS) > 0, f = this.feet[right ? 1 : 0], B = this.rig && this.rig.bones[right ? 'footR' : 'footL'];
    if (!f.up || !f.kn || !f.ft || !B) return;
    const R = this.actor.root.position, sc = this.actor.root.scale.y || 1, sn = Math.sin(this.yawV), cs = Math.cos(this.yawV), b = this.bw, dx = b.x - R.x, dz = b.z - R.z;
    const bx = dx * cs - dz * sn, bz = dx * sn + dz * cs, top = b.y - R.y + X.r * (2 * (this.actor.ballView ? this.actor.ballView.k : 1) - 1), o = right ? -1 : 1;
    const cut = this.ffT && !over, K = over ? STEP_OVER : cut ? SOLE_TURN : SOLE_PULL, goal = this.ffW * smoothstep(0, 0.22, q) * (1 - smoothstep(0.8, 1, q)) * (1 - smoothstep(0.95, 1.25, bz)) * (cut ? smoothstep(-0.42, -0.2, bz) * (1 - smoothstep(0.4, 0.6, Math.abs(bx))) : smoothstep(0.05, 0.25, bz));
    const w = this.ffK = over ? goal : this.ffK + clamp(goal - this.ffK, -this.ffR, this.ffR);
    if (w < 0.02) return;
    let j = 0; while (j < K.length - 2 && q > K[j + 1][0]) j++;
    const A = K[j], C = K[j + 1], e = smoothstep(A[0], C[0], q), mixK = (i) => A[i] + (C[i] - A[i]) * e;
    f.ft.getWorldPosition(_g0);
    this._spot(_g1, bx + o * mixK(1) * sc, Math.max(0.09 * sc, top + mixK(3) * sc), Math.min(0.68 * sc, bz + mixK(2) * sc));
    _g0.lerp(_g1, w);
    this._solve(f.up, f.kn, f.ft, _g0);
    _qFoot.copy(f.ft.quaternion);
    this._flatFoot(B, (over ? -8 : 6) * D2R, 0);
    f.ft.quaternion.slerp(_qFoot, 1 - w);
  }

  /** 서서 공을 지키는 잔걸음: 두 발을 번갈아 조금씩 든다 */
  _tap() {
    const a = Math.sin(2 * PI * 1.9 * this.A.clock);
    const f = this.feet[a > 0 ? 0 : 1];
    if (!f.up || !f.kn || !f.ft) return;
    f.ft.getWorldPosition(_g0); _g0.y += this.tpW * Math.abs(a) * (this.actor.root.scale.y || 1);
    this._solve(f.up, f.kn, f.ft, _g0);
  }

  /** 막는 팔: 손을 상대 쪽 옆구리에서 바깥으로, 가슴 높이에. 달리는 팔 흔들기가 얼굴 앞으로 가져가지 못하게 손의 자리를 직접 정한다 */
  _guard() {
    const s = this.guS > 0 ? 1 : -1, n = s > 0 ? 'L' : 'R', B = this.rig && this.rig.bones, up = B && B['arm' + n], kn = B && B['forearm' + n], ft = B && B['hand' + n];
    if (!up || !kn || !ft) return;
    const sc = this.actor.root.scale.y || 1;
    ft.bone.getWorldPosition(_g0); _qFoot.copy(ft.bone.quaternion);
    this._spot(_g1, s * 0.50 * sc, 1.20 * sc, 0.17 * sc);
    _g0.lerp(_g1, this.guW);
    this._solve(up.bone, kn.bone, ft.bone, _g0);
    ft.bone.quaternion.copy(_qFoot);
  }

  _ik() {
    if (!this.ikOn) return;
    const F = this.feet;
    if (!this.ikElig && F[0].w < 0.01 && F[1].w < 0.01) { F[0].locked = F[1].locked = false; return; }
    const IK = MOTION.ik, root = this.actor.root, dt = this.ikDt;
    root.updateMatrixWorld(true);
    const sc = root.scale.y || 1, gy = root.position.y;
    const k = dt > 0 ? 1 - Math.exp(-dt / IK.tau) : 0;
    for (let s = 0; s < 2; s++) {
      const f = F[s];
      f.ft.getWorldPosition(_vt);
      const planted = _vt.y < gy + (f.locked ? IK.unplant : IK.plant) * sc;   // 문턱 둘 (높이가 문턱 근처에서 떨면 잡았다 놓았다 하던 것)
      if (this.ikElig && planted) {
        if (!f.locked) { f.locked = true; f.lock.copy(_vt); }
        else if (hyp2(f.lock.x - _vt.x, f.lock.z - _vt.z) > IK.release * sc) f.locked = false;
      } else f.locked = false;
      f.w += ((f.locked ? 1 : 0) - f.w) * k;
      if (f.w < 0.01) { f.w = f.locked ? f.w : 0; continue; }
      _vt.lerp(f.lock, f.w);
      if (!f.locked) _vt.y += Math.sin(PI * f.w) * IK.lift * sc;
      this._solve(f.up, f.kn, f.ft, _vt);
    }
  }

  /**
   * 말 타기 (ride.js): 지금 클립의 자세 위에 안장에 앉은 자세를 무게만큼 얹고 → 뿌리를 띄울 높이 (m).
   * 엉덩이는 안장에, 발목은 배 옆에, 손은 고삐에 두 뼈 IK 로 붙으므로 키 · 뼈대가 다른 영웅도 같은 말에 맞게 앉는다.
   * 말의 위아래 · 끄덕임(rideBody)을 엉덩이가 그대로 따르고, 허리 · 가슴이 거꾸로 받아 머리는 거의 제자리에 남는다.
   */
  _ride(spec) {
    const rig = this.rig, root = this.actor.root, sc = root.scale.y || 1, bones = this.bones, n = this.n, k = spec.ride, s = spec.rideS, W = spec.rideW;
    let w = 1, lift = 1, hop = 0, u;
    if (k === 1) { rideUp(s, W, _rw); w = _rw.w; lift = _rw.lift; u = rideGait(s, W); }
    else if (k === 2) { u = rideGait(s, W); hop = -rideDip(s - W); }
    else { rideDown(s, _rw); w = _rw.w; lift = _rw.lift; hop = _rw.hop; u = this.rideU + (s / 60) * (RIDE.speed / RIDE.stride); }
    if (k !== 3) this.rideU = u;
    rideBody(u, 1, _rb);
    rideAt(_rb, RIDE.seat.y, RIDE.seat.z, _rp);
    const H = rig.bones.hips, q = this.qRide, seatZ = _rp.z, L = _rp.y + (RIDE.seat.hip - H.pos.y) * sc;
    if (w > 0.001) {
      const hb = this.hb, hx = hb.position.x, hy = hb.position.y, hz = hb.position.z;
      for (let i = 0; i < n; i++) { const b = bones[i].quaternion, o = 4 * i; q[o] = b.x; q[o + 1] = b.y; q[o + 2] = b.z; q[o + 3] = b.w; }
      for (const key of CANON_KEYS) { const B = rig.bones[key]; if (B) B.bone.quaternion.copy(B.Lrest); }
      hb.position.set(H.pos.x, H.pos.y, H.pos.z + seatZ / sc).applyMatrix4(rig.hips.Minv);
      const sway = 3.5 * Math.cos(2 * PI * (u - 0.22)), p = _rb.p / D2R;
      canon(rig, 'hips', (RIDE_LEAN.hips + p) * D2R, 0, 0);
      canon(rig, 'spine', (RIDE_LEAN.spine - 0.4 * p + 0.4 * sway) * D2R, 0, 0);
      canon(rig, 'spine1', (RIDE_LEAN.spine1 - 0.3 * p + 0.6 * sway) * D2R, 0, 0);
      canon(rig, 'spine2', (RIDE_LEAN.spine2 - 0.3 * p) * D2R, 0, 0);
      canon(rig, 'neck', (RIDE_LEAN.neck - 0.4 * sway) * D2R, 0, 0);
      canon(rig, 'head', (RIDE_LEAN.head - 0.6 * sway) * D2R, 0, 0);
      root.updateMatrixWorld(true);
      const pump = ridePump(u), S = RIDE.stirrup, R = RIDE.rein, K = RIDE.knee, E = RIDE.elbow, P = RIDE.point;
      for (let i = 0; i < 2; i++) {
        const side = i ? -1 : 1, e = i ? 'R' : 'L';
        rideAt(_rb, S.y, S.z, _rp);
        this._limb(rig.bones['upleg' + e], rig.bones['leg' + e], rig.bones['foot' + e], side * S.x, _rp.y - L, _rp.z, side * K.x, K.y, K.z, sc);
        this._flatFoot(rig.bones['foot' + e], -9 * D2R, side * 14 * D2R);
        if (i && RIDE_POINT.has(spec.rideId)) this._limb(rig.bones.armR, rig.bones.forearmR, rig.bones.handR, P.x, P.y + _rb.y - L, P.z + 0.3 * pump, side * E.x, E.y, E.z, sc);
        else { rideAt(_rb, R.y, R.z + pump, _rp); this._limb(rig.bones['arm' + e], rig.bones['forearm' + e], rig.bones['hand' + e], side * R.x, _rp.y - L, _rp.z, side * E.x, E.y, E.z, sc); }
      }
      if (w < 1) {
        for (let i = 0; i < n; i++) { const b = bones[i].quaternion, o = 4 * i; _qa.copy(b); b.set(q[o], q[o + 1], q[o + 2], q[o + 3]).slerp(_qa, w); }
        hb.position.set(hx + (hb.position.x - hx) * w, hy + (hb.position.y - hy) * w, hz + (hb.position.z - hz) * w);
      }
    }
    return lift * L + hop;
  }

  /** 쉬는 자세의 팔 · 다리 하나를 뿌리 기준 (x, y, z) m 로 뻗는다. 팔꿈치 · 무릎은 (kx, ky, kz) 쪽으로 굽는다 */
  _limb(A, B, C, x, y, z, kx, ky, kz, sc) {
    if (!A || !B || !C) return;
    const root = this.actor.root;
    A.bone.getWorldPosition(_va); B.bone.getWorldPosition(_vb); C.bone.getWorldPosition(_vc);
    const l1 = _va.distanceTo(_vb), l2 = _vb.distanceTo(_vc);
    if (l1 < 1e-4 || l2 < 1e-4) return;
    root.getWorldQuaternion(_qb);
    _vt.set(x / sc, y / sc, z / sc).applyMatrix4(root.matrixWorld).sub(_va);      // 어깨 · 엉덩이 → 목표
    const d = clamp(_vt.length(), Math.abs(l1 - l2) + 1e-3, 0.985 * (l1 + l2));
    _vt.normalize();
    _vn.set(kx, ky, kz).applyQuaternion(_qb); _vn.addScaledVector(_vt, -_vn.dot(_vt)).normalize();
    const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
    _vn.multiplyScalar(Math.sqrt(1 - c * c)).addScaledVector(_vt, c);              // 윗마디의 방향
    _q.setFromUnitVectors(_vb.sub(_va).normalize(), _vn);
    rotateWorld(A.bone, _q);
    A.bone.updateMatrixWorld(true);
    B.bone.getWorldPosition(_vb); C.bone.getWorldPosition(_vc);
    _vt.multiplyScalar(d).add(_va).sub(_vb).normalize();
    _q.setFromUnitVectors(_vc.sub(_vb).normalize(), _vt);
    rotateWorld(B.bone, _q);
    B.bone.updateMatrixWorld(true);
  }

  /** 발을 몸 앞쪽으로 평평하게 (rx = 발끝 들기, ry = 발끝 벌리기) */
  _flatFoot(F, rx, ry) {
    if (!F) return;
    this.actor.root.getWorldQuaternion(_qa);
    _e.set(rx, ry, 0, 'YXZ');
    _qb.setFromEuler(_e);
    _qa.multiply(_qb).multiply(F.W);
    F.bone.parent.getWorldQuaternion(_q2);
    F.bone.quaternion.copy(_q2.invert()).multiply(_qa);
  }

  /** 두 뼈 IK (세계): 무릎 각 → 엉덩이 돌림 → 발의 세계 회전은 그대로 */
  _solve(up, kn, ft, T) {
    ft.getWorldQuaternion(_qb);
    up.getWorldPosition(_va); kn.getWorldPosition(_vb); ft.getWorldPosition(_vc);
    const l1 = _va.distanceTo(_vb), l2 = _vb.distanceTo(_vc);
    if (l1 < 1e-4 || l2 < 1e-4) return;
    const d = clamp(_va.distanceTo(T), 1e-3, (l1 + l2) * 0.999);
    _vd.subVectors(_va, _vb).normalize();
    _vn.subVectors(_vc, _vb).normalize();
    const cur = Math.acos(clamp(_vd.dot(_vn), -1, 1));
    const want = Math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
    _vn.cross(_vd);
    if (_vn.lengthSq() > 1e-10 && Math.abs(cur - want) > 1e-4) {
      _vn.normalize();
      _q.setFromAxisAngle(_vn, cur - want);
      rotateWorld(kn, _q);
      kn.updateMatrixWorld(true);
      ft.getWorldPosition(_vc);
    }
    _vd.subVectors(_vc, _va).normalize();
    _vn.subVectors(T, _va).normalize();
    _q.setFromUnitVectors(_vd, _vn);
    rotateWorld(up, _q);
    up.updateMatrixWorld(true);
    kn.getWorldQuaternion(_qa);
    ft.quaternion.copy(_qa.invert().multiply(_qb));
  }
}

/** 세계 행렬의 회전 (고른 배율을 뺀다) */
function quatOf(m, out) {
  const e = m.elements, s = 1 / (Math.sqrt(e[0] * e[0] + e[1] * e[1] + e[2] * e[2]) || 1);
  _m4.set(e[0] * s, e[4] * s, e[8] * s, 0, e[1] * s, e[5] * s, e[9] * s, 0, e[2] * s, e[6] * s, e[10] * s, 0, 0, 0, 0, 1);
  return out.setFromRotationMatrix(_m4);
}

/** 발목을 세계에서 (dx, dz) 만큼 옮긴다: _solve 와 같은 두 뼈 IK 인데 막 고친 세계 행렬을 그대로 읽어 싸다 (행렬은 부른 쪽 다음의 root.updateMatrixWorld 가 고친다). 발의 세계 회전은 그대로 */
const _s0 = new THREE.Quaternion(), _s1 = new THREE.Quaternion(), _s2 = new THREE.Quaternion(), _s3 = new THREE.Quaternion();
function shiftFoot(F, dx, dz) {
  if (F.kn.parent !== F.up || F.ft.parent !== F.kn) return;
  _va.setFromMatrixPosition(F.up.matrixWorld); _vb.setFromMatrixPosition(F.kn.matrixWorld); _vc.setFromMatrixPosition(F.ft.matrixWorld);
  _vt.set(_vc.x + dx, _vc.y, _vc.z + dz);
  const l1 = _va.distanceTo(_vb), l2 = _vb.distanceTo(_vc);
  if (l1 < 1e-4 || l2 < 1e-4) return;
  // 무릎이 거의 펴지면 거리를 더 늘리지 않는다 (다 펴진 무릎은 조금만 옮겨도 각이 튄다)
  const L = l1 + l2, far = Math.max(_va.distanceTo(_vc), 0.955 * L), r = 0.022 * L;
  let d = _va.distanceTo(_vt);
  if (d > far) d = far + r * (1 - Math.exp((far - d) / r));
  d = clamp(d, 1e-3, L * 0.998);
  _vd.subVectors(_va, _vb).normalize(); _vn.subVectors(_vc, _vb).normalize();
  const cur = Math.acos(clamp(_vd.dot(_vn), -1, 1)), want = Math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
  _vn.cross(_vd);
  if (_vn.lengthSq() > 1e-10) _q.setFromAxisAngle(_vn.normalize(), cur - want); else _q.identity();
  _vc.sub(_vb).applyQuaternion(_q).add(_vb);
  _q2.setFromUnitVectors(_vd.subVectors(_vc, _va).normalize(), _vn.subVectors(_vt, _va).normalize());
  quatOf(F.up.parent.matrixWorld, _s0); quatOf(F.up.matrixWorld, _s1); quatOf(F.kn.matrixWorld, _s2); quatOf(F.ft.matrixWorld, _s3);
  // 로컬 = 부모⁻¹ · 세계. 새 세계: 허벅지 Q2·U, 정강이 Q2·Q1·K, 발 그대로
  _s1.premultiply(_q2);
  F.up.quaternion.copy(_s0.invert()).multiply(_s1);
  _s2.premultiply(_q).premultiply(_q2);
  F.kn.quaternion.copy(_s1.invert()).multiply(_s2);
  F.ft.quaternion.copy(_s2.invert()).multiply(_s3);
}

/** 발이 땅에 닿는 점 (발목과 발가락 뼈의 가운데) */
function footPoint(f, out) {
  f.ft.getWorldPosition(out);
  if (f.toe) { f.toe.getWorldPosition(_vt); out.add(_vt).multiplyScalar(0.5); }
  return out;
}

/** 같은 점을 막 셈한 행렬에서 */
function footAt(f, out) { const a = f.ft.matrixWorld.elements, b = f.toe.matrixWorld.elements; return out.set((a[12] + b[12]) * 0.5, (a[13] + b[13]) * 0.5, (a[14] + b[14]) * 0.5); }

/** 세계 회전 qw 를 뼈에 (부모 세계 회전 기준으로 바꿔 앞에 곱한다) */
function rotateWorld(bone, qw) {
  bone.parent.getWorldQuaternion(_qa);
  _q2.copy(_qa).invert().multiply(qw).multiply(_qa);
  bone.quaternion.premultiply(_q2);
}

/** 동작 상태의 접촉 · 시작 틱 (보이는 방향을 sim 에 맞출 때까지) */
function contactTick(p) {
  const a = p.act || {};
  switch (p.state) {
    case 'kick': case 'aerial': return a.contact ?? 3;
    case 'strike': case 'barge': case 'slide': return a.startup ?? 4;
    case 'special': return Math.max(1, Math.min(a.windup ?? 8, 20));
    case 'gkDive': return 4;
    default: return 3;
  }
}
