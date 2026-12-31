// src/gfx/chars/procparty.js — 골 세리머니(st_)와 동료의 환호(mt_)의 절차 자세 (STYLE_SPEC 7장 · 부록 A). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// 경기 그림과 상점의 미리 보기에서만 쓴다: chars.js 가 motion.js 와 함께 늦게 읽고, 읽으면 procanim.js 의 표에 스스로 들어간다.

import * as THREE from '../three.js';
import { addClips, bench, POSES as S } from './procanim.js';
import { runLeft, STOP_AT, INTO } from './party.js';

const { P, addRot, smooth } = bench;
const D2R = Math.PI / 180;
/** 멈춘 자세가 굳어 보이지 않게: 숨(가슴 deg 도 · 골반 up)이 돌고 머리는 조금 늦게 따라온다. 무게를 옮기는 것은 자세의 dx 와 발자국(feet)이 한다 */
const alive = (dur, deg = 3.5, up = 0.014) => (t) => {
  const w = smooth(t / 0.6), a = Math.sin((2 * Math.PI * t) / dur) * w, b = Math.sin((2 * Math.PI * t) / dur - 0.7) * w;
  return { rot: { spine: [deg * 0.4 * a, 0, 0], spine2: [deg * 0.6 * a, 0, 0], head: [-deg * 0.6 * b, 0, 0], armL: [deg * 0.5 * b, 0, deg * 0.7 * b], armR: [deg * 0.5 * b, 0, -deg * 0.7 * b] }, dy: -up * (0.5 - 0.5 * a) * w };
};

// ── 손의 자리로 적는 팔 ── 진짜 일반 선수의 뼈 길이(m)로 두 뼈를 풀어 위팔 · 아래팔의 각을 얻는다. 몸마다 크기만 다르고 비는 같다
const BODY = { hips: [0, 1.05, 0], spine: [0, 1.167, 0], spine1: [0, 1.283, 0], spine2: [0, 1.403, 0], neck: [0, 1.483, 0], head: [0, 1.555, 0], arm: [0.196, 1.447, -0.043], up: 0.225, low: 0.246 };
const CHAIN = [['hips', null], ['spine', 'hips'], ['spine1', 'spine'], ['spine2', 'spine1'], ['neck', 'spine2'], ['head', 'neck']];
const _eul = new THREE.Euler();
const quat = (r) => new THREE.Quaternion().setFromEuler(_eul.set(r[0] * D2R, r[1] * D2R, r[2] * D2R, 'YXZ'));
const degs = (q) => { _eul.setFromQuaternion(q, 'YXZ'); return [_eul.x / D2R, _eul.y / D2R, _eul.z / D2R]; };
/**
 * P 와 같은 자세 + L · R = [손목 x, y, z, 팔꿈치가 향하는 쪽 [x, y, z], 손바닥이 보는 쪽 [x, y, z] | 없음]: 머리 뼈(턱 뒤, 입은 약 +0.03 · +0.10)에서 잰 m, 축은 머리의 축.
 * on: 'spine2' 이면 가슴에서 잰다. +x 는 그 선수의 왼쪽, +z 는 앞
 */
function H(spec) {
  const pose = P(spec), Q = {}, X = {}, on = spec.on || 'head', v = new THREE.Vector3();
  for (const [k, up] of CHAIN) {
    X[k] = new THREE.Vector3(...BODY[k]); Q[k] = quat(pose.rot[k] || [0, 0, 0]);
    if (up) { X[k].sub(v.set(...BODY[up])).applyQuaternion(Q[up]).add(X[up]); Q[k].premultiply(Q[up]); }
  }
  for (const [s, sg] of [['L', 1], ['R', -1]]) {
    const c = spec[s];
    if (!c) continue;
    const from = new THREE.Vector3(BODY.arm[0] * sg, BODY.arm[1], BODY.arm[2]).sub(v.set(...BODY.spine2)).applyQuaternion(Q.spine2).add(X.spine2);
    const d = new THREE.Vector3(c[0], c[1], c[2]).applyQuaternion(Q[on]).add(X[on]).sub(from), len = Math.min(d.length(), (BODY.up + BODY.low) * 0.985), n = d.normalize();
    const ca = (BODY.up ** 2 + len ** 2 - BODY.low ** 2) / (2 * BODY.up * len), pole = new THREE.Vector3(...(c[3] || [sg, -1, 0])).applyQuaternion(Q[on]);
    pole.addScaledVector(n, -pole.dot(n)).normalize();
    const u = n.clone().multiplyScalar(ca).addScaledVector(pole, Math.sqrt(Math.max(0, 1 - ca * ca))), f = n.clone().multiplyScalar(len).addScaledVector(u, -BODY.up).normalize();
    const y = u.clone().negate(), x = f.clone().cross(u).normalize(), up = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
    const bend = new THREE.Quaternion().setFromAxisAngle(v.set(1, 0, 0), -Math.acos(Math.max(-1, Math.min(1, u.dot(f)))));
    if (c[4]) {                                            // 아래팔을 제 축으로 돌려 손바닥의 쪽을 맞춘다
      const p = new THREE.Vector3(...c[4]).applyQuaternion(Q[on]).applyQuaternion(up.clone().multiply(bend).invert());
      bend.multiply(new THREE.Quaternion().setFromAxisAngle(v.set(0, 1, 0), Math.atan2(sg * p.z, -sg * p.x)));
    }
    pose.rot['arm' + s] = degs(up.clone().premultiply(Q.spine2.clone().invert())); pose.rot['forearm' + s] = degs(bend);
  }
  return pose;
}

// ── 골 세리머니(st_)와 동료의 환호(mt_) ── 팔을 곧게 내린 몸을 기준으로 적는다 (아래 absOf 가 쉬는 자세의 차를 바로잡는다)

const LEGS = { uplegL: [-6, 0, 7], legL: 12, uplegR: [4, 0, -7], legR: 6 };
const ST = {
  fistD: P({ dy: -0.14, chest: [22, 6, 0], head: [-10, 0, 0], armL: [16, 0, 20], forearmL: -50, armR: [28, 0, -20], forearmR: -70, uplegL: [-44, 0, 10], legL: 70, uplegR: [-40, 0, -10], legR: 68 }),
  // 넣은 선수의 주먹: 무릎을 높이 들었다가 구르며 당긴다. 왼발 한 번, 오른발 한 번, 마지막은 살짝 뛰었다가 두 발로
  fistK: P({ hips: [0, 14, 0], chest: [-4, 14, 0], head: [-8, -10, 0], armL: [14, 0, 30], forearmL: -64, armR: [-104, 0, -44], forearmR: [-44, 0, -6], uplegL: [-76, 0, 14], legL: 88, uplegR: [0, 0, -7], legR: 8 }),
  fistQ: P({ hips: [0, 8, 0], chest: [-4, 16, 0], head: [-8, -10, 0], armL: [18, 0, 32], forearmL: -60, armR: [-110, 0, -40], forearmR: [-46, 0, -6], uplegL: [0, 0, 7], legL: 8, uplegR: [-74, 0, -16], legR: 86 }),
  fistJ: P({ hips: [0, 12, 0], dy: 0.13, chest: [-8, 16, 0], head: [-10, -10, 0], armL: [24, 0, 36], forearmL: -56, armR: [-122, 0, -40], forearmR: [-46, 0, -6], uplegL: [-24, 0, 10], legL: 56, uplegR: [-10, 0, -12], legR: 62 }),
  fistP: P({ hips: [0, -14, 0], dy: -0.17, chest: [24, -16, -6], head: [-20, 12, 0], armL: [10, 0, 34], forearmL: -84, armR: [22, 0, -34], forearmR: [-126, 0, 10], uplegL: [-52, 12, 14], legL: 70, uplegR: [-42, 12, -16], legR: 72 }),
  fistE: H({ hips: [0, -10, 0], dy: -0.09, chest: [4, -10, -4], head: [-16, 8, 0], on: 'spine2', L: [0.25, -0.22, 0.16, [1, 0, -1]], R: [-0.25, -0.30, 0.12, [-0.5, 0.3, -1], [1, 0, 0]], uplegL: [-32, 10, 14], legL: 50, uplegR: [-14, 10, -14], legR: 38 }),
  fistU: H({ hips: [0, -4, 0], dy: -0.06, chest: [-3, -2, -2], head: [-14, 4, 0], on: 'spine2', L: [0.26, -0.20, 0.17, [1, 0, -1]], R: [-0.24, -0.12, 0.27, [-0.8, -0.6, -1], [1, 0, 0]], uplegL: [-26, 10, 14], legL: 40, uplegR: [-10, 10, -14], legR: 28 }),
  fist0: P({ hips: [0, 12, 0], dy: -0.01, chest: [2, 12, 0], head: [-6, -12, 0], armL: [-14, 0, 18], forearmL: -62, armR: [-76, 0, -52], forearmR: [-62, 0, -6], uplegL: [-38, 0, 6], legL: 60, uplegR: [-4, 0, -8], legR: 12 }),       // 한 발을 들고 주먹을 앞으로
  fist1: P({ hips: [0, -12, 0], dy: -0.11, chest: [17, -14, -6], head: [-12, 10, 0], armL: [6, 0, 20], forearmL: -80, armR: [16, 0, -26], forearmR: [-130, 0, 10], uplegL: [-38, 12, 8], legL: 60, uplegR: [-22, 12, -10], legR: 52 }),     // 발을 구르며 당긴다
  fist2: P({ hips: [0, -8, 0], dy: -0.06, chest: [6, -8, -4], head: [-18, 6, 0], armL: [4, 0, 22], forearmL: -70, armR: [8, 0, -30], forearmR: [-124, 0, 14], uplegL: [-26, 10, 8], legL: 42, uplegR: [-6, 10, -10], legR: 26 }),      // 고개를 들고 버틴다
  // 하늘 두 손가락: 오른손 먼저, 이어서 왼손. 하늘을 보며 두 번 더 찌르고 → 한 손을 가슴에 얹고 고개를 숙인다
  point0: H({ dy: -0.10, dx: -0.02, chest: [14, -6, 0], head: [10, 0, 0], on: 'spine2', L: [0.28, -0.26, 0.14, [1, 0, -1]], R: [-0.16, 0.02, 0.24, [-1, -0.8, 0], [1, 0, 0]] }),
  pointR: H({ hips: [0, -8, -2], dy: -0.03, dx: -0.05, chest: [-8, -8, 4], head: [-20, -8, 0], on: 'spine2', L: [0.24, -0.16, 0.20, [1, -0.6, -0.6]], R: [-0.17, 0.48, 0.09, [-1, 0, 0.5], [0.8, 0, 0.6]] }),
  pointB: H({ hips: [0, 2, 0], dy: 0.0, dx: 0.01, dz: 0.02, chest: [-14, 0, 0], head: [-26, 0, 0], on: 'spine2', L: [0.17, 0.47, 0.08, [1, 0, 0.5], [-0.8, 0, 0.6]], R: [-0.17, 0.48, 0.08, [-1, 0, 0.5], [0.8, 0, 0.6]] }),
  pointD: H({ hips: [0, 6, 2], dy: -0.06, dx: 0.045, chest: [-6, 6, 0], head: [-22, 6, 0], on: 'spine2', L: [0.20, 0.36, 0.17, [1, -0.2, 0.3], [-0.8, 0, 0.6]], R: [-0.22, 0.38, 0.15, [-1, -0.2, 0.3], [0.8, 0, 0.6]] }),
  pointE: H({ hips: [0, -4, -1], dy: -0.005, dx: -0.03, dz: 0.02, chest: [-15, -4, 0], head: [-28, -4, 0], on: 'spine2', L: [0.15, 0.48, 0.07, [1, 0, 0.5], [-0.8, 0, 0.6]], R: [-0.15, 0.49, 0.07, [-1, 0, 0.5], [0.8, 0, 0.6]] }),
  pointH: H({ hips: [2, 4, 1], dy: -0.055, dx: 0.03, chest: [12, 4, 0], head: [20, 2, 0], on: 'spine2', L: [0.28, -0.30, 0.10, [1, 0, -1]], R: [0.0, -0.02, 0.18, [-1, -0.7, 0], [0.2, 0, -1]] }),
  // 사진 한 장: 주머니에서 꺼내 눈앞으로 → 몸을 기울여 찰칵 → 내려 보고 → 반대쪽으로 한 걸음, 한 장 더
  photoGet: H({ dy: -0.07, dx: 0.02, chest: [16, 6, 0], head: [16, 0, 0], on: 'spine2', L: [0.10, -0.22, 0.27, [1, -0.6, -0.6], [-1, 0.3, 0]], R: [-0.10, -0.22, 0.27, [-1, -0.6, -0.6], [1, 0.3, 0]] }),
  photoA: H({ hips: [0, 3, 2], dy: -0.075, dx: 0.045, dz: 0.02, chest: [12, 2, 4], head: [2, 0, -7], L: [0.17, -0.035, 0.19, [0.5, -1, 0.2], [-1, 0, -0.3]], R: [-0.17, -0.03, 0.19, [-0.5, -1, 0.2], [1, 0, -0.3]] }),
  photoAc: H({ hips: [0, 3, 2], dy: -0.125, dx: 0.05, dz: 0.03, chest: [17, 2, 5], head: [4, 0, -10], L: [0.17, -0.035, 0.19, [0.5, -1, 0.2], [-1, 0, -0.3]], R: [-0.16, -0.07, 0.20, [-0.7, -1, 0.2], [1, 0, -0.3]] }),
  photoSee: H({ hips: [0, -6, -1], dy: -0.045, dx: -0.02, chest: [2, -6, -2], head: [8, -4, 4], on: 'spine2', L: [0.13, -0.09, 0.30, [0.6, -1, -0.3], [-1, 0, 0]], R: [-0.12, -0.09, 0.30, [-0.6, -1, -0.3], [1, 0, 0]] }),
  photoB: H({ hips: [0, -15, -2], dy: -0.085, dx: -0.06, dz: 0.02, chest: [12, -10, -4], head: [2, -5, 7], L: [0.17, -0.03, 0.19, [0.5, -1, 0.2], [-1, 0, -0.3]], R: [-0.17, -0.035, 0.19, [-0.5, -1, 0.2], [1, 0, -0.3]] }),
  photoBc: H({ hips: [0, -15, -2], dy: -0.135, dx: -0.065, dz: 0.03, chest: [17, -10, -5], head: [4, -5, 10], L: [0.17, -0.03, 0.19, [0.5, -1, 0.2], [-1, 0, -0.3]], R: [-0.16, -0.07, 0.20, [-0.7, -1, 0.2], [1, 0, -0.3]] }),
  babyL: P({ hips: [0, 8, 6], dy: -0.03, chest: [8, 14, 9], head: [16, 10, 6], armL: [-38, -10, 14], forearmL: [-70, -45, 0], armR: [-32, 10, -14], forearmR: [-58, 45, 0], uplegL: [-14, -8, 2], legL: 24, uplegR: [-4, -8, -16], legR: 10 }),
  babyR: P({ hips: [0, -8, -6], dy: -0.03, chest: [8, -14, -9], head: [16, -10, -6], armL: [-32, -10, 14], forearmL: [-58, -45, 0], armR: [-38, 10, -14], forearmR: [-70, 45, 0], uplegL: [-4, 8, 16], legL: 10, uplegR: [-14, 8, -2], legR: 24 }),
  // 반지에 입맞춤: 고개를 손 쪽으로 숙여 입을 맞추고 → 몸을 펴며 그 손을 높이 → 반대쪽 관중석으로 → 가슴을 두드린다
  ring0: H({ hips: [0, 4, 1], dy: -0.05, dx: 0.03, chest: [10, 6, 0], head: [16, -6, -4], L: [0.24, -0.50, 0.10, [1, 0, -1]], R: [-0.115, -0.055, 0.155, [-1, -0.9, 0.2], [0.2, -0.4, 1]] }),
  ring0k: H({ hips: [0, 4, 1], dy: -0.085, dx: 0.03, chest: [14, 6, 0], head: [22, -6, -4], L: [0.24, -0.50, 0.08, [1, 0, -1]], R: [-0.11, -0.05, 0.15, [-1, -0.9, 0.2], [0.2, -0.4, 1]] }),
  ring2: H({ hips: [0, 12, -2], dy: -0.035, dx: -0.05, dz: 0.02, chest: [-9, 14, -5], head: [-13, 10, -2], on: 'spine2', L: [0.32, -0.30, 0.02, [1, 0, -1]], R: [-0.44, 0.31, 0.20, [-1, -0.6, 0.2], [0.6, 0, 1]] }),
  ring3: H({ hips: [0, 2, 0], dy: -0.055, dx: -0.02, chest: [4, 4, 0], head: [-6, 0, 0], on: 'spine2', L: [0.30, -0.33, 0.05, [1, 0, -1]], R: [-0.05, -0.02, 0.17, [-1, -0.7, 0], [0.2, 0, -1]] }),
  ring3u: H({ hips: [0, 2, 0], dy: -0.035, dx: -0.02, chest: [-2, 4, 0], head: [-10, 0, 0], on: 'spine2', L: [0.30, -0.33, 0.05, [1, 0, -1]], R: [-0.07, 0.00, 0.27, [-1, -0.7, 0], [0.2, 0, -1]] }),
  ring1: H({ hips: [0, -8, 2], dy: 0.005, dx: 0.045, dz: 0.03, chest: [-12, -10, 5], head: [-18, -6, 2], on: 'spine2', L: [0.30, -0.34, 0.02, [1, 0, -1]], R: [-0.34, 0.42, 0.13, [-1, -0.4, 0.4], [0.6, 0, 1]] }),
  // 무릎 미끄럼: 두 걸음 달려와 (자리는 stylecele.js 의 path 가 옮긴다) 무릎을 던지고, 몸을 젖혀 미끄러진 뒤 두 주먹을 두 번 흔든다
  slideR1: P({ hips: [6, 0, 0], dy: 0.0, chest: [14, -14, 0], head: [-12, 10, 0], armL: [38, 0, 14], forearmL: -84, armR: [-44, 0, -12], forearmR: -92, uplegL: [-70, 0, 4], legL: 84, uplegR: [26, 0, -4], legR: 22 }),
  slideR2: P({ hips: [6, 0, 0], dy: 0.02, chest: [12, 14, 0], head: [-10, -10, 0], armL: [-44, 0, 12], forearmL: -92, armR: [38, 0, -14], forearmR: -84, uplegL: [24, 0, 4], legL: 30, uplegR: [-66, 0, -4], legR: 80 }),
  slide0: P({ hips: [-6, 0, 0], dy: -0.16, chest: [6, 0, 0], head: [-8, 0, 0], armL: [30, 0, 44], forearmL: -34, armR: [30, 0, -44], forearmR: -34, uplegL: [-52, 0, 8], legL: 96, uplegR: [-34, 0, -8], legR: 92 }),
  slideP: P({ hips: [-2, 4, 0], dy: -0.46, chest: [22, 6, 0], head: [-22, 6, 0], armL: [-6, 0, 44], forearmL: -112, armR: [-10, 0, -44], forearmR: -118, uplegL: [-20, 0, 14], legL: 112, uplegR: [-20, 0, -14], legR: 112 }),
  slideU: P({ hips: [-14, 0, 0], dy: -0.43, chest: [-14, 8, 0], head: [-16, 10, 0], armL: [-34, 0, 104], forearmL: -74, armR: [-34, 0, -100], forearmR: -80, uplegL: [-6, 0, 14], legL: 106, uplegR: [-6, 0, -14], legR: 106 }),
  slideE: P({ hips: [-16, -6, 2], dy: -0.44, chest: [-16, 18, 3], head: [-14, 26, 0], armL: [-14, 0, 126], forearmL: -30, armR: [6, 0, -70], forearmR: -60, uplegL: [-4, 0, 14], legL: 108, uplegR: [-4, 0, -14], legR: 108 }),
  slide1: P({ hips: [-14, 0, 0], dy: -0.44, chest: [-10, 0, 0], head: [-4, 0, 0], armL: [16, 0, 66], forearmL: -26, armR: [16, 0, -66], forearmR: -26, uplegL: [-10, 0, 12], legL: 106, uplegR: [-10, 0, -12], legR: 106 }),
  slide2: P({ hips: [-20, 0, 0], dy: -0.45, chest: [-18, 8, 0], head: [-14, 14, 0], armL: [-14, 0, 118], forearmL: -34, armR: [-14, 0, -112], forearmR: -42, uplegL: [-2, 0, 14], legL: 110, uplegR: [-2, 0, -14], legR: 110 }),
  // 팔짱: 무게는 왼발 위, 오른발은 앞으로 꼬아 발끝만 댄다 → 어깨까지 끄덕 → 저쪽을 보고 → 다리를 풀어 버티고 서서 한 번 더
  foldA: P({ hips: [0, 6, 3], dy: -0.035, dx: 0.105, chest: [-7, 4, -3], head: [-6, 0, -4], armL: [-34, -12, 22], forearmL: [-84, -56, 0], armR: [-28, 12, -22], forearmR: [-76, 56, 0] }),
  foldAn: P({ hips: [0, 6, 3], dy: -0.06, dx: 0.105, chest: [5, 4, -3], head: [15, 0, -4], armL: [-34, -12, 24], forearmL: [-84, -56, 0], armR: [-28, 12, -24], forearmR: [-76, 56, 0] }),
  foldB: P({ hips: [0, 8, 3], dy: -0.03, dx: 0.10, chest: [-9, 12, -2], head: [-8, 26, -2], armL: [-34, -12, 24], forearmL: [-84, -56, 0], armR: [-28, 12, -24], forearmR: [-76, 56, 0] }),
  foldC: P({ hips: [0, -10, -1], dy: -0.045, dx: -0.02, chest: [-10, -10, 1], head: [-9, -18, 2], armL: [-34, -12, 24], forearmL: [-84, -56, 0], armR: [-28, 12, -24], forearmR: [-76, 56, 0] }),
  foldCn: P({ hips: [0, -8, -1], dy: -0.075, dx: -0.02, chest: [4, -8, 1], head: [13, -10, 2], armL: [-34, -12, 24], forearmL: [-84, -56, 0], armR: [-28, 12, -24], forearmR: [-76, 56, 0] }),
  // 두 팔 활짝: 가슴으로 모았다가 크게 열기를 두 번, 그다음 이쪽 관중석에서 저쪽으로 천천히 돌아본다. 손은 어깨보다 조금 위, 손바닥은 하늘
  wideIn: H({ dy: -0.12, dz: -0.02, chest: [24, 0, 0], head: [8, 0, 0], on: 'spine2', L: [0.06, -0.04, 0.24, [1, -0.6, 0], [-0.4, 0, -1]], R: [-0.07, 0.03, 0.22, [-1, -0.6, 0], [0.4, 0, -1]] }),
  wideA: H({ dy: -0.02, dz: 0.03, dx: 0.02, chest: [-16, 6, 0], head: [-12, 0, 0], on: 'spine2', L: [0.61, 0.13, 0.06, [0.5, -1, -0.5], [0, 1, 0.3]], R: [-0.60, 0.17, 0.07, [-0.5, -1, -0.5], [0, 1, 0.3]] }),
  wideB: H({ dy: -0.09, dx: -0.01, chest: [4, -4, 0], head: [0, 0, 0], on: 'spine2', L: [0.40, -0.08, 0.20, [0.6, -1, -0.4], [-0.3, 1, 0.2]], R: [-0.42, -0.02, 0.18, [-0.6, -1, -0.4], [0.3, 1, 0.2]] }),
  wideC: H({ hips: [0, 10, 2], dy: -0.025, dz: 0.03, dx: 0.05, chest: [-17, 14, 3], head: [-14, 8, -3], on: 'spine2', L: [0.61, 0.19, 0.02, [0.5, -1, -0.5], [0, 1, 0.3]], R: [-0.62, 0.10, 0.08, [-0.5, -1, -0.5], [0, 1, 0.3]] }),
  wideD: H({ hips: [0, -10, -2], dy: -0.045, dz: 0.02, dx: -0.055, chest: [-13, -15, -3], head: [-15, -10, 3], on: 'spine2', L: [0.62, 0.10, 0.08, [0.5, -1, -0.5], [0, 1, 0.3]], R: [-0.61, 0.19, 0.02, [-0.5, -1, -0.5], [0, 1, 0.3]] }),
  wideE: H({ hips: [0, -2, 0], dy: -0.02, dz: 0.035, dx: 0.02, chest: [-19, -2, 0], head: [-18, 2, 0], on: 'spine2', L: [0.60, 0.21, 0.04, [0.5, -1, -0.5], [0, 1, 0.3]], R: [-0.59, 0.23, 0.04, [-0.5, -1, -0.5], [0, 1, 0.3]] }),
  spinT: P({ hips: [0, -90, 0], dy: 0.035, chest: [6, 0, 0], armL: [-10, 0, 30], forearmL: -40, armR: [-10, 0, -30], forearmR: -40, uplegL: [-14, 0, 7], legL: 34, uplegR: [-6, 0, -7], legR: 26 }),
  spinB: P({ hips: [0, 180, 0], dy: -0.2, chest: [22, 0, 0], armL: [36, 0, 24], forearmL: -20, armR: [36, 0, -24], forearmR: -20, uplegL: [-48, 0, 8], legL: 80, uplegR: [-48, 0, -8], legR: 80 }),
  spinC: P({ hips: [0, 100, 0], dy: 0.32, chest: [-6, 0, 0], head: [-8, 0, 0], armL: [-60, 0, 116], forearmL: -20, armR: [-60, 0, -116], forearmR: -20, uplegL: [-10, 0, 8], legL: 50, uplegR: [-4, 0, -8], legR: 60 }),
  spinD: P({ hips: [0, 14, 0], dy: 0.12, chest: [0, 0, 0], armL: [-20, 0, 90], forearmL: -14, armR: [-20, 0, -90], forearmR: -14, uplegL: [-14, 0, 18], legL: 24, uplegR: [-14, 0, -18], legR: 24 }),
  spinE: P({ dy: -0.13, chest: [14, 0, 0], head: [-8, 0, 0], armL: [20, 0, 44], forearmL: -18, armR: [20, 0, -44], forearmR: -18, uplegL: [-34, 0, 20], legL: 56, uplegR: [-34, 0, -20], legR: 56 }),
  spinF: P({ dy: -0.05, chest: [-14, 0, 0], head: [-10, 0, 0], armL: [22, 0, 36], forearmL: -24, armR: [22, 0, -36], forearmR: -24, uplegL: [-14, 0, 20], legL: 28, uplegR: [-14, 0, -20], legR: 28 }),
  spinG: P({ hips: [0, 6, 0], dy: -0.13, chest: [16, 8, 0], head: [-20, -4, 0], armL: [-6, 0, 40], forearmL: -92, armR: [-2, 0, -40], forearmR: -100, uplegL: [-40, 0, 20], legL: 62, uplegR: [-30, 0, -20], legR: 52 }),
  spinH: P({ hips: [0, -8, 0], dy: -0.04, chest: [-10, -10, 0], head: [-12, 0, 0], armL: [18, 0, 40], forearmL: -30, armR: [22, 0, -34], forearmR: -38, uplegL: [-10, 0, 20], legL: 22, uplegR: [-18, 0, -20], legR: 34 }),
  spinI: P({ hips: [0, -14, 0], dy: -0.12, chest: [14, -14, 0], head: [-20, 8, 0], armL: [-2, 0, 40], forearmL: -100, armR: [-8, 0, -40], forearmR: -90, uplegL: [-30, 0, 20], legL: 52, uplegR: [-40, 0, -20], legR: 62 }),
  spinJ: P({ hips: [0, 8, 0], dy: -0.045, chest: [-15, 14, 0], head: [-14, 16, 0], armL: [24, 0, 40], forearmL: -22, armR: [18, 0, -46], forearmR: -26, uplegL: [-18, 0, 20], legL: 34, uplegR: [-10, 0, -20], legR: 22 }),
  // 앉아서 숨 고르기: 앉은 채 숨을 크게 두 번 — 손바닥이 무릎에서 떠올랐다가 내려온다
  zenIn: P({ dy: -0.79, chest: [-7, 0, 0], head: [-7, 0, 0], armL: [-46, 24, 24], forearmL: [-46, -70, 0], armR: [-46, -24, -24], forearmR: [-46, 70, 0], uplegL: [-8, 131, -84], legL: 118, uplegR: [-5, -131, 84], legR: 112 }),
  zen: P({ dy: -0.79, chest: [9, 0, 0], head: [11, 0, 0], armL: [-25, 18, 20], forearmL: [-25, -78, 0], armR: [-25, -18, -20], forearmR: [-25, 78, 0], uplegL: [-8, 131, -84], legL: 118, uplegR: [-5, -131, 84], legR: 112 }),
  arms0: H({ dy: -0.08, chest: [8, 6, 0], head: [-10, 0, 0], uplegL: [-28, 0, 8], legL: 48, uplegR: [-22, 0, -8], legR: 40, L: [0.4, 0.16, 0.1, [1, -0.4, 0.2], [0, 0, 1]], R: [-0.38, 0.1, 0.12, [-1, -0.4, 0.2], [0, 0, 1]] }),
  arms1: H({ dy: 0.084, chest: [-6, 0, 0], head: [-14, 0, 0], uplegL: [-4, 0, 8], legL: 14, uplegR: [-2, 0, -8], legR: 22, L: [0.3, 0.4, 0.06, [1, -0.4, 0.2], [0, 0, 1]], R: [-0.36, 0.36, 0.08, [-1, -0.4, 0.2], [0, 0, 1]] }),
  arms2: H({ dy: -0.07, chest: [8, -6, 0], head: [-10, 0, 0], uplegL: [-20, 0, 8], legL: 38, uplegR: [-28, 0, -8], legR: 48, L: [0.4, 0.2, 0.1, [1, -0.4, 0.2], [0, 0, 1]], R: [-0.32, 0.34, 0.06, [-1, -0.4, 0.2], [0, 0, 1]] }),
  arms3: H({ dy: 0.072, chest: [-6, 0, 0], head: [-14, 0, 0], uplegL: [-2, 0, 8], legL: 20, uplegR: [-4, 0, -8], legR: 14, L: [0.34, 0.32, 0.06, [1, -0.4, 0.2], [0, 0, 1]], R: [-0.28, 0.4, 0.04, [-1, -0.4, 0.2], [0, 0, 1]] }),
  clapO: H({ dy: -0.05, chest: [-4, 4, 0], head: [-10, 0, 0], L: [0.36, 0.20, 0.10, [1, -0.4, 0.3], [-1, 0, 0.3]], R: [-0.34, 0.22, 0.10, [-1, -0.4, 0.3], [1, 0, 0.3]], uplegL: [-15, 0, 8], legL: 28, uplegR: [-30, 0, -8], legR: 58 }),
  // 박수 인사(ce_clap)의 끝: 한 손은 가슴에, 한 손은 높이 흔들고 → 고개 숙여 인사
  waveA: H({ hips: [0, -4, 2], dy: -0.03, dx: 0.04, chest: [-6, -4, 5], head: [-10, -4, 0], on: 'spine2', L: [0.02, -0.03, 0.18, [1, -0.7, 0], [-0.2, 0, -1]], R: [-0.40, 0.42, 0.10, [-1, -0.5, 0.2], [0.2, 0, 1]] }),
  waveB: H({ hips: [0, 4, -1], dy: -0.045, dx: -0.02, chest: [-6, 6, -4], head: [-10, 6, 2], on: 'spine2', L: [0.02, -0.03, 0.18, [1, -0.7, 0], [-0.2, 0, -1]], R: [-0.17, 0.46, 0.12, [-1, -0.5, 0.2], [0.2, 0, 1]] }),
  bow: H({ hips: [10, 0, 0], dy: -0.05, dz: -0.05, chest: [30, 0, 0], head: [16, 0, 0], on: 'spine2', L: [0.02, -0.04, 0.17, [1, -0.7, 0], [-0.2, 0, -1]], R: [-0.30, -0.28, 0.12, [-1, 0, -1], [1, 0, 0]] }),
  // 폴짝 만세(ce_hop): 뛸 때마다 높이와 다리가 다르다. 팔은 첫 뜀부터 위에
  hopC: H({ dy: -0.15, chest: [14, 8, 0], head: [-12, 0, 0], uplegL: [-42, 0, 9], legL: 74, uplegR: [-38, 0, -9], legR: 68, L: [0.4, 0.06, 0.16, [1, -0.4, 0.2], [0, 0, 1]], R: [-0.4, 0.1, 0.16, [-1, -0.4, 0.2], [0, 0, 1]] }),
  hop1: H({ hips: [0, 4, 0], dy: 0.17, chest: [-10, 4, 0], head: [-16, 0, 0], uplegL: [-6, 0, 9], legL: 28, uplegR: [-20, 0, -9], legR: 58, L: [0.28, 0.39, 0.06, [1, -0.4, 0.2], [0, 0, 1]], R: [-0.32, 0.38, 0.06, [-1, -0.4, 0.2], [0, 0, 1]] }),
  hopD: H({ dy: -0.12, chest: [12, -8, 0], head: [-12, 0, 0], uplegL: [-34, 0, 9], legL: 62, uplegR: [-40, 0, -9], legR: 70, L: [0.4, 0.14, 0.14, [1, -0.4, 0.2], [0, 0, 1]], R: [-0.42, 0.06, 0.16, [-1, -0.4, 0.2], [0, 0, 1]] }),
  hop2: H({ hips: [0, -8, 0], dy: 0.27, chest: [-13, -6, 0], head: [-18, 0, 0], uplegL: [2, 0, 10], legL: 78, uplegR: [-4, 0, -10], legR: 74, L: [0.32, 0.37, 0.05, [1, -0.4, 0.2], [0, 0, 1]], R: [-0.26, 0.40, 0.05, [-1, -0.4, 0.2], [0, 0, 1]] }),
  hop3: H({ hips: [0, 10, 0], dy: 0.12, chest: [-8, 10, 4], head: [-14, 0, 0], uplegL: [-26, 0, 9], legL: 62, uplegR: [-2, 0, -9], legR: 18, L: [0.38, 0.3, 0.08, [1, -0.4, 0.2], [0, 0, 1]], R: [-0.26, 0.42, 0.06, [-1, -0.4, 0.2], [0, 0, 1]] }),
  hop4: H({ hips: [-4, 0, 0], dy: 0.31, chest: [-16, 0, 0], head: [-18, 0, 0], uplegL: [-6, 0, 30], legL: 26, uplegR: [-6, 0, -30], legR: 26, L: [0.36, 0.36, 0.04, [1, -0.4, 0.2], [0, 0, 1]], R: [-0.36, 0.36, 0.04, [-1, -0.4, 0.2], [0, 0, 1]] }),
  // 일반 선수의 축하 둘: 크게 한 번 솟구치기(leap) · 앞으로 버티고 서서 외치기(yell)
  // 활 시늉: 등에서 화살을 뽑아 → 옆으로 겨누고 → 가슴 앞에서 당겼다가 → 놓는다. 당기는 손은 턱 아래라 얼굴이 언제나 보인다
  archN: H({ hips: [0, 8, 0], dy: -0.05, chest: [6, 10, 0], head: [-6, 0, 0], on: 'spine2', L: [0.30, -0.06, 0.24, [1, -0.8, 0], [-0.4, 0.6, 0.6]], R: [-0.24, 0.24, -0.02, [-1, 0.4, -0.2], [0.4, 0, -1]] }),
  archA: H({ hips: [0, -14, 0], dy: -0.08, dx: -0.03, chest: [0, -10, 0], head: [-2, 34, 0], on: 'spine2', L: [0.58, 0.12, 0.16, [0.4, -1, -0.2], [0, 0.5, 1]], R: [-0.02, 0.00, 0.26, [-1, -0.1, 0.1], [1, 0.1, 0.2]] }),
  archD: H({ hips: [0, -16, -1], dy: -0.10, dx: -0.055, chest: [-4, -14, 2], head: [-4, 40, 0], on: 'spine2', L: [0.60, 0.14, 0.14, [0.4, -1, -0.2], [0, 0.5, 1]], R: [-0.24, 0.02, 0.17, [-1, 0.1, -0.2], [1, 0.1, 0.2]] }),
  archR: H({ hips: [0, -12, 1], dy: -0.06, dx: -0.01, chest: [-8, -8, -2], head: [-8, 34, 0], on: 'spine2', L: [0.60, 0.17, 0.12, [0.4, -1, -0.2], [0, 0.5, 1]], R: [-0.46, 0.08, 0.04, [-0.8, -1, -0.2], [0.6, 0.4, 0.6]] }),
  yell0: P({ hips: [0, 8, 0], dy: -0.10, chest: [20, 10, 0], head: [-6, -8, 0], armL: [-24, 0, 26], forearmL: -84, armR: [-20, 0, -26], forearmR: -92, uplegL: [-44, 0, 12], legL: 66, uplegR: [-14, 0, -12], legR: 36 }),
  yell1: P({ hips: [0, -6, 0], dy: -0.055, chest: [-15, -4, 0], head: [-22, 2, 0], armL: [20, 0, 46], forearmL: -48, armR: [24, 0, -42], forearmR: -54, uplegL: [-26, 0, 16], legL: 36, uplegR: [0, 0, -18], legR: 22 }),
  yell2: P({ hips: [0, -10, 0], dy: -0.115, chest: [10, -8, 0], head: [-24, 6, 0], armL: [-2, 0, 40], forearmL: -100, armR: [2, 0, -38], forearmR: -108, uplegL: [-38, 0, 16], legL: 58, uplegR: [-12, 0, -18], legR: 42 }),
  yell3: P({ hips: [0, 16, 0], dy: -0.01, chest: [-10, 14, 0], head: [-14, -12, 0], armL: [16, 0, 36], forearmL: -66, armR: [-150, 0, -26], forearmR: -36, uplegL: [-8, 0, 12], legL: 16, uplegR: [-58, 0, -12], legR: 78 }),
  clapX: H({ dy: 0.01, chest: [-2, 0, 0], head: [-14, 0, 0], L: [0.055, 0.265, 0.13, [1, -0.1, 0.4], [-1, 0, 0]], R: [-0.055, 0.265, 0.13, [-1, -0.1, 0.4], [1, 0, 0]], uplegL: [-4, 0, 7], legL: 8, uplegR: [-4, 0, -7], legR: 8 }),
  clapO2: H({ dy: -0.05, chest: [-4, -4, 0], head: [-10, 0, 0], L: [0.34, 0.22, 0.10, [1, -0.4, 0.3], [-1, 0, 0.3]], R: [-0.36, 0.20, 0.10, [-1, -0.4, 0.3], [1, 0, 0.3]], uplegL: [-30, 0, 8], legL: 58, uplegR: [-15, 0, -8], legR: 28 }),
  // 안기: 오른팔은 상대의 어깨 위로, 왼팔은 겨드랑이 밑으로. 머리는 둘 다 제 왼쪽. a 는 등을 두 번 두드리고 b 는 꼭 안는다. 두 사람이 함께 좌우로 기운다 (한 사람의 왼쪽 = 다른 사람의 오른쪽)
  stopA: P({ hips: [-5, 0, 0], dy: -0.075, dz: 0.08, chest: [-7, 6, 0], head: [6, 0, 0], armL: [-26, 0, 24], forearmL: -62, armR: [14, 0, -24], forearmR: -70 }),
  stopB: P({ hips: [0, 0, 0], dy: -0.06, dz: 0.015, chest: [5, -4, 0], head: [-6, 0, 0], armL: [2, 0, 20], forearmL: -66, armR: [-8, 0, -20], forearmR: -62 }),
  openA: H({ dy: -0.055, chest: [4, 0, 0], head: [-6, 0, 0], on: 'spine2', L: [0.40, -0.04, 0.27, [1, -0.8, 0], [-0.6, 0.6, 0.4]], R: [-0.38, 0.03, 0.28, [-1, -0.8, 0], [0.6, 0.6, 0.4]] }),
  openB: H({ dy: -0.02, dx: 0.02, chest: [-6, 0, 0], head: [-10, 0, 0], on: 'spine2', L: [0.46, 0.03, 0.22, [1, -0.8, 0], [-0.6, 0.6, 0.4]], R: [-0.45, 0.10, 0.22, [-1, -0.8, 0], [0.6, 0.6, 0.4]] }),
  hug0: H({ dy: -0.08, dz: -0.02, chest: [10, 0, 0], head: [-10, 0, 0], on: 'spine2', L: [0.30, -0.02, 0.32, [1, -0.6, 0], [-1, 0, 0]], R: [-0.34, 0.20, 0.30, [-1, -0.3, 0], [1, 0, 0]] }),
  // 떨어지기: 팔부터 푼다 — 상대의 위팔을 잡고 얼굴을 본 뒤, 손을 바깥으로 내리며 물러난다
  part0: H({ dy: -0.06, dz: 0.02, chest: [9, 0, 0], head: [2, 0, -6], on: 'spine2', L: [0.23, -0.12, 0.29, [1, -0.6, -0.2], [-1, 0.1, 0]], R: [-0.20, 0.10, 0.30, [-1, 0.3, -0.2], [0.4, -1, -0.3]] }),
  part1: H({ dy: -0.075, dz: -0.02, chest: [2, 0, 0], head: [-4, 0, 0], on: 'spine2', L: [0.27, -0.05, 0.33, [1, -1, -0.2], [-1, 0, -0.3]], R: [-0.27, -0.03, 0.33, [-1, -1, -0.2], [1, 0, -0.3]] }),
  part2: H({ dy: -0.085, dz: -0.03, chest: [6, 0, 0], head: [-6, 0, 0], on: 'spine2', L: [0.38, -0.20, 0.20, [1, -0.4, -0.8], [-1, 0, 0.3]], R: [-0.38, -0.18, 0.20, [-1, -0.4, -0.8], [1, 0, 0.3]] }),
  part3: H({ dy: -0.03, dz: -0.03, chest: [1, 0, 0], head: [-6, 0, 0], on: 'spine2', L: [0.38, -0.20, 0.20, [1, -0.4, -0.8], [-1, 0, 0.3]], R: [-0.38, -0.18, 0.20, [-1, -0.4, -0.8], [1, 0, 0.3]] }),
  // 달리며: 팔은 앞이 아니라 옆으로 돌려 든다 (걸음의 팔 흔들기와 180° 가까이 벌어지면 두 자세를 섞을 때 도는 쪽이 뒤집혀 팔이 튄다)
  // (한 팔은 굽혀 높이 흔들고 한 팔은 달리기처럼 젓는다. 걸음 위에 얹으므로 옆으로 돌려 든 자세로 적는다)
  // 주먹을 머리 위로 뻗었다가(A) 귀 옆으로 당기고(B), 한 번은 그냥 달리듯 내려 젓는다(C). 팔을 옆으로 편 채 달리지 않는다
  runA: H({ chest: [4, 8, 0], head: [-12, 0, 0], on: 'spine2', L: [0.24, -0.12, 0.24, [0.6, -0.4, -1], [-1, 0, 0]], R: [-0.20, 0.43, 0.13, [-1, -0.2, 0.3], [0.3, 0, 1]] }),
  runB: H({ chest: [6, -8, 0], head: [-10, 0, 0], on: 'spine2', L: [0.26, -0.27, 0.04, [0.6, -0.2, -1], [-1, 0, 0]], R: [-0.25, 0.16, 0.25, [-0.8, -1, 0], [1, 0, 0.2]] }),
  runC: H({ chest: [8, 8, 0], head: [-10, 0, 0], on: 'spine2', L: [0.21, 0.00, 0.28, [0.6, -0.6, -0.6], [-1, 0, 0]], R: [-0.26, -0.25, 0.08, [-0.6, -0.1, -1], [1, 0, 0]] }),
  punch0: P({ hips: [0, 10, 0], dy: -0.18, chest: [18, 14, 0], head: [-8, 0, 0], armL: [-24, 0, 22], forearmL: -60, armR: [30, 0, -16], forearmR: -84, uplegL: [-44, 0, 7], legL: 76, uplegR: [-44, 0, -7], legR: 76 }),
  punch1: P({ hips: [0, -8, 0], dy: 0.3, chest: [-10, -14, 6], head: [-16, 6, 0], armL: [14, 0, 26], forearmL: -50, armR: [-170, 0, -8], forearmR: -11, uplegL: [-30, 0, 5], legL: 70, uplegR: [6, 0, -6], legR: 34 }),
  punch2: P({ hips: [0, 0, 0], dy: -0.12, chest: [14, 0, 0], head: [-10, 0, 0], armL: [6, 0, 26], forearmL: -50, armR: [-120, 0, -20], forearmR: -56, uplegL: [-32, 0, 9], legL: 56, uplegR: [-32, 0, -9], legR: 56 }),
  phoneL: H({ hips: [0, 12, 11], dy: -0.05, chest: [4, -12, -14], head: [2, 0, -13], armL: [10, 0, 22], forearmL: [-40, 0, 0], R: [-0.125, -0.045, 0.045, [-0.7, -1, 0.5], [1, 0, -0.1]], uplegL: [-24, -12, -3], legL: 42, uplegR: [-12, -12, -19], legR: 24 }),
  phoneR: H({ hips: [0, -12, -11], dy: -0.05, chest: [4, 12, 14], head: [2, 0, -19], armL: [-30, 0, 40], forearmL: [-60, 0, 0], R: [-0.125, -0.045, 0.05, [-0.7, -1, 0.5], [1, 0, -0.1]], uplegL: [-12, 12, 19], legL: 24, uplegR: [-24, 12, 3], legR: 42 }),
  // 뒷짐을 지고 걷는다: 고개를 들어 관중석을 천천히 둘러보고 한 번 끄덕인다
  strollA: H({ chest: [-8, 0, 0], head: [-8, -30, 0], on: 'spine2', L: [0.05, -0.32, -0.19, [1, 0, -0.6], [0, 0, -1]], R: [-0.05, -0.34, -0.20, [-1, 0, -0.6], [0, 0, -1]] }),
  strollN: H({ chest: [-2, -8, 1], head: [12, -46, 0], on: 'spine2', L: [0.05, -0.32, -0.19, [1, 0, -0.6], [0, 0, -1]], R: [-0.05, -0.34, -0.20, [-1, 0, -0.6], [0, 0, -1]] }),
  strollB: H({ chest: [-9, -8, 1], head: [-11, -46, 0], on: 'spine2', L: [0.05, -0.32, -0.19, [1, 0, -0.6], [0, 0, -1]], R: [-0.05, -0.34, -0.20, [-1, 0, -0.6], [0, 0, -1]] }),
  // 차 한 모금: 왼손은 받침, 오른손은 잔. 잔을 입으로 가져가 고개를 젖히며 기울이고 → 내려놓고 → 고개 숙여 인사
  tea0: H({ hips: [0, 4, 2], dy: -0.03, dx: 0.05, chest: [3, 2, 1], head: [10, -4, 0], on: 'spine2', L: [0.13, -0.24, 0.26, [1, -1, -0.5], [0, 1, 0]], R: [-0.10, -0.10, 0.27, [-1, -0.7, -0.3], [1, 0, 0.2]] }),
  teaUp: H({ hips: [0, 4, 2], dy: -0.02, dx: 0.05, chest: [-2, 2, 1], head: [-4, 0, -2], L: [0.13, -0.40, 0.26, [1, -1, -0.5], [0, 1, 0]], R: [-0.08, -0.06, 0.20, [-0.9, -1, 0.1], [1, 0, 0]] }),
  teaAh: H({ hips: [0, 0, 1], dy: -0.045, dx: 0.02, chest: [4, -4, 0], head: [-6, -10, 3], on: 'spine2', L: [0.13, -0.23, 0.27, [1, -1, -0.5], [0, 1, 0]], R: [-0.13, -0.07, 0.28, [-1, -0.7, -0.3], [1, 0, 0.2]] }),
  teaBow: H({ hips: [6, 0, 0], dy: -0.06, dx: -0.02, dz: -0.03, chest: [22, 0, 0], head: [14, 0, 0], on: 'spine2', L: [0.13, -0.22, 0.25, [1, -1, -0.5], [0, 1, 0]], R: [-0.10, -0.12, 0.26, [-1, -0.7, -0.3], [1, 0, 0.2]] }),
  tea1: H({ hips: [0, 4, 3], dy: -0.012, dx: 0.055, chest: [-13, 2, 2], head: [-19, 0, -2], L: [0.14, -0.40, 0.24, [1, -1, -0.5], [0, 1, 0]], R: [-0.085, -0.075, 0.18, [-0.9, -1, 0.1], [1, 0, 0]] }),
};

// 환호(mt_)는 바로 쓰지 않고 선수의 버릇(크기 셋 · 좌우)을 붙여 부른다 (아래 AMP)
/** 안은 자세들. 오른팔은 상대의 어깨 바깥을 감아 날개뼈에, 왼팔은 겨드랑이 밑 옆구리에 (오른팔을 목 높이로 뻗으면 상대의 얼굴을 가린다). …p = 등을 두드리려고 손을 뗀 때. up = 손을 더 높이(+) · 낮게(−): 상대의 키, out = 오른손을 목에서 바깥으로 */
const hugs = (up, out) => ({
  hugA: H({ hips: [0, 0, 2], dy: -0.03, dx: 0.03, dz: 0.03, chest: [8, -4, -7], head: [2, 6, -16], on: 'spine2', L: [0.215, -0.130 + up, 0.290, [1, -0.5, -0.3], [-1, 0.2, 0]], R: [-0.135 - out, -0.005 + up, 0.335, [-1, -0.5, -0.2], [0.6, -0.5, -0.6]] }),
  hugAp: H({ hips: [0, 0, 2], dy: -0.035, dx: 0.03, dz: 0.03, chest: [8, -4, -7], head: [3, 6, -17], on: 'spine2', L: [0.215, -0.130 + up, 0.290, [1, -0.5, -0.3], [-1, 0.2, 0]], R: [-0.215 - out, 0.050 + up, 0.255, [-1, -0.5, -0.2], [0.6, -0.5, -0.6]] }),
  hugB: H({ hips: [0, 0, -4], dy: -0.06, dx: -0.045, dz: 0.03, chest: [11, 4, 2], head: [6, 4, -13], on: 'spine2', L: [0.225, -0.150 + up, 0.280, [1, -0.5, -0.3], [-1, 0.2, 0]], R: [-0.140 - out, -0.010 + up, 0.330, [-1, -0.5, -0.2], [0.6, -0.5, -0.6]] }),
  hugBp: H({ hips: [0, 0, -4], dy: -0.06, dx: -0.045, dz: 0.03, chest: [11, 4, 2], head: [6, 4, -13], on: 'spine2', L: [0.225, -0.150 + up, 0.280, [1, -0.5, -0.3], [-1, 0.2, 0]], R: [-0.215 - out, 0.035 + up, 0.255, [-1, -0.5, -0.2], [0.6, -0.5, -0.6]] }),
  hugC: H({ hips: [0, 0, -3], dy: -0.03, dx: -0.03, dz: 0.03, chest: [8, 4, -2], head: [2, 4, -15], on: 'spine2', L: [0.215, -0.140 + up, 0.295, [1, -0.5, -0.3], [-1, 0.2, 0]], R: [-0.135 - out, -0.005 + up, 0.335, [-1, -0.5, -0.2], [0.6, -0.5, -0.6]] }),
  hugD: H({ hips: [0, 0, 3], dy: -0.06, dx: 0.045, dz: 0.03, chest: [12, -4, -8], head: [6, 6, -15], on: 'spine2', L: [0.215, -0.150 + up, 0.280, [1, -0.5, -0.3], [-1, 0.2, 0]], R: [-0.140 - out, -0.010 + up, 0.330, [-1, -0.5, -0.2], [0.6, -0.5, -0.6]] }),
  hugDp: H({ hips: [0, 0, 3], dy: -0.06, dx: 0.045, dz: 0.03, chest: [12, -4, -8], head: [6, 6, -15], on: 'spine2', L: [0.215, -0.150 + up, 0.280, [1, -0.5, -0.3], [-1, 0.2, 0]], R: [-0.215 - out, 0.035 + up, 0.255, [-1, -0.5, -0.2], [0.6, -0.5, -0.6]] }),
});
const STAND_FEET = { L: [[0, 0.17, -0.02]], R: [[0, -0.17, -0.02]] };
const DEFS = {
  // 골 세리머니와 환호 (stylecele.js · party.js). 환호는 바로 쓰지 않고 선수의 버릇(크기 셋 · 좌우)을 붙여 부른다 (아래 AMP)
  st_fist: { fist: true, dur: 2.4, hold: true, keys: [[0, S.ready], [0.14, ST.fistD], [0.34, ST.fistK], [0.50, ST.fistP], [0.60, ST.fistP], [0.82, ST.fistQ], [0.98, ST.fistP], [1.08, ST.fistP], [1.28, ST.fistJ], [1.46, ST.fistP], [1.58, ST.fistP], [1.76, ST.fistU], [1.90, ST.fistE], [2.06, ST.fistU], [2.20, ST.fistE], [2.4, ST.fistE]], extra: alive(1.1, 2) },
  st_point: { dur: 2.4, hold: true, keys: [[0, S.stand], [0.18, ST.point0], [0.42, ST.pointR], [0.50, ST.pointR], [0.76, ST.pointB], [0.92, ST.pointB], [1.08, ST.pointD], [1.26, ST.pointE], [1.40, ST.pointD], [1.56, ST.pointE], [1.72, ST.pointE], [2.06, ST.pointH], [2.4, ST.pointH]], extra: alive(1.2),
    feet: { L: [[0, 0.16, -0.02], [0.44, 0.16, -0.02], [0.70, 0.20, 0.10]], R: [[0, -0.16, -0.02], [0.20, -0.16, -0.02, 0, 0], [0.42, -0.16, -0.02, 0, 0], [0.70, -0.16, -0.02, 0, 16], [1.72, -0.16, -0.02, 0, 16], [2.02, -0.17, 0.02, 0, 0]] } },
  st_punch: { fist: true, dur: 1.3, loop: true, keys: [[0, ST.punch0], [0.12, ST.punch0], [0.36, ST.punch1], [0.5, ST.punch1], [0.72, ST.punch2], [1.0, ST.fist0], [1.3, ST.punch0]] },
  st_photo: { cam: [0], dur: 2.4, hold: true, keys: [[0, S.stand], [0.20, ST.photoGet], [0.46, ST.photoA], [0.78, ST.photoA], [0.87, ST.photoAc], [0.99, ST.photoA], [1.10, ST.photoA], [1.32, ST.photoSee], [1.60, ST.photoB], [1.84, ST.photoB], [1.93, ST.photoBc], [2.05, ST.photoB], [2.4, ST.photoB]], extra: alive(1.2, 1.6),
    feet: { L: [[0, 0.17, -0.02], [0.24, 0.17, -0.02], [0.46, 0.21, 0.12, 8], [1.12, 0.21, 0.12, 8, 0], [1.40, 0.19, -0.04, 4, 14]], R: [[0, -0.17, -0.02], [0.46, -0.17, -0.06, 0, 14], [1.10, -0.17, -0.06, 0, 14], [1.28, -0.17, -0.06, 0, 10], [1.54, -0.24, 0.13, -18]] } },
  st_baby: { dur: 1.0, loop: true, keys: [[0, ST.babyL], [0.5, ST.babyR], [1.0, ST.babyL]] },
  st_ring: { dur: 2.4, hold: true, keys: [[0, S.stand], [0.28, ST.ring0], [0.42, ST.ring0k], [0.60, ST.ring0k], [0.74, ST.ring0], [1.06, ST.ring1], [1.24, ST.ring1], [1.60, ST.ring2], [1.74, ST.ring2], [1.96, ST.ring3], [2.08, ST.ring3u], [2.20, ST.ring3], [2.4, ST.ring3]], extra: alive(1.2, 2.4),
    feet: { L: [[0, 0.16, -0.02], [1.24, 0.16, -0.02, 0, 0], [1.50, 0.16, -0.02, 0, 14], [1.80, 0.16, -0.02, 0, 0]], R: [[0, -0.16, -0.02], [0.28, -0.16, -0.02, 0, 12], [0.72, -0.16, -0.02, 0, 12], [1.00, -0.19, 0.14, -6]] } },
  st_phone: { dur: 0.8, loop: true, keys: [[0, ST.phoneL], [0.4, ST.phoneR], [0.8, ST.phoneL]], extra: (t) => ({ rot: {}, dy: -0.025 * Math.abs(Math.sin((2 * Math.PI * t) / 0.8)) }) },
  st_tea: { cup: [0], dur: 2.4, hold: true, keys: [[0, S.stand], [0.32, ST.tea0], [0.44, ST.tea0], [0.72, ST.teaUp], [0.92, ST.tea1], [1.22, ST.tea1], [1.42, ST.teaUp], [1.66, ST.teaAh], [1.80, ST.teaAh], [2.02, ST.teaBow], [2.14, ST.teaBow], [2.34, ST.teaAh], [2.4, ST.teaAh]], extra: alive(1.2, 1.8),
    feet: { L: [[0, 0.13, -0.03], [2.4, 0.13, -0.03]], R: [[0, -0.16, -0.02], [0.10, -0.16, -0.02], [0.34, -0.17, 0.12, -10, 24], [1.44, -0.17, 0.12, -10, 24], [1.70, -0.15, -0.02, 0, 0]] } },
  st_slide: { fist: true, dur: 2.4, hold: true, sit: true, keys: [[0, S.ready], [0.10, ST.slideR1], [0.27, ST.slideR2], [0.42, ST.slide0], [0.54, ST.slide1], [0.92, ST.slide2], [1.22, ST.slide2], [1.42, ST.slideP], [1.56, ST.slideU], [1.70, ST.slideP], [1.92, ST.slideE], [2.4, ST.slideE]], extra: alive(1.2, 3) },
  st_fold: { dur: 2.4, hold: true, keys: [[0, S.stand], [0.34, ST.foldA], [0.62, ST.foldA], [0.76, ST.foldAn], [0.92, ST.foldA], [1.02, ST.foldAn], [1.16, ST.foldA], [1.40, ST.foldB], [1.52, ST.foldB], [1.82, ST.foldC], [1.92, ST.foldC], [2.06, ST.foldCn], [2.22, ST.foldC], [2.4, ST.foldC]], extra: alive(1.2, 2),
    feet: { L: [[0, 0.16, -0.02], [0.12, 0.16, -0.02], [0.30, 0.13, -0.03]], R: [[0, -0.16, -0.02], [0.24, -0.16, -0.02], [0.52, 0.24, 0.13, 26, 46], [1.50, 0.24, 0.13, 26, 46], [1.80, -0.20, 0.03]] } },
  st_wide: { dur: 2.4, hold: true, keys: [[0, S.ready], [0.20, ST.wideIn], [0.44, ST.wideA], [0.68, ST.wideB], [0.92, ST.wideC], [1.14, ST.wideC], [1.66, ST.wideD], [1.86, ST.wideD], [2.3, ST.wideE], [2.4, ST.wideE]], extra: alive(1.2),
    feet: { L: [[0, 0.17, -0.02], [0.22, 0.17, -0.02], [0.44, 0.21, -0.06, 8]], R: [[0, -0.17, -0.02], [0.62, -0.17, -0.02, 0, 0], [0.88, -0.22, 0.16, -6]] } },
  st_spin: { fist: true, dur: 2.4, hold: true, keys: [[0, S.ready], [0.14, ST.spinT], [0.30, ST.spinB], [0.50, ST.spinC], [0.70, ST.spinD], [0.82, ST.spinE], [1.04, ST.spinF], [1.16, ST.spinF], [1.30, ST.spinG], [1.44, ST.spinH], [1.60, ST.spinI], [1.76, ST.spinF], [1.98, ST.spinJ], [2.4, ST.spinJ]], extra: alive(1.2, 2.6) },
  st_zen: { dur: 2.4, hold: true, sit: true, keys: [[0, S.ready], [0.26, S.crouch], [0.72, ST.zen], [1.28, ST.zenIn], [1.86, ST.zen], [2.4, ST.zenIn]] },
  st_stroll: { dur: 3.2, loop: true, upper: true, keys: [[0, ST.strollA], [0.9, ST.strollB], [1.3, ST.strollB], [1.48, ST.strollN], [1.70, ST.strollB], [2.3, ST.strollB], [3.2, ST.strollA]] },     // 산책의 윗몸 (다리는 걸음 섞임)
  st_hop: { dur: 1.9, loop: true, keys: [[0, ST.hopC], [0.21, ST.hop1], [0.42, ST.hopD], [0.66, ST.hop2], [0.90, ST.hopC], [1.08, ST.hop3], [1.26, ST.hopD], [1.54, ST.hop4], [1.84, ST.hopC], [1.9, ST.hopC]] },
  st_clap: { dur: 2.4, hold: true, keys: [[0, S.ready], [0.18, ST.clapO], [0.30, ST.clapX], [0.34, ST.clapX], [0.50, ST.clapO2], [0.62, ST.clapX], [0.66, ST.clapX], [0.82, ST.clapO], [0.94, ST.clapX], [0.98, ST.clapX], [1.14, ST.clapO2], [1.26, ST.clapX], [1.30, ST.clapX], [1.50, ST.waveA], [1.64, ST.waveB], [1.78, ST.waveA], [1.90, ST.waveB], [2.12, ST.bow], [2.24, ST.bow], [2.4, ST.waveB]], extra: alive(1.2, 1.4),
    feet: { L: [[0, 0.17, -0.02], [0.18, 0.17, -0.02, 0, 0], [0.32, 0.17, -0.02, 0, 16], [0.48, 0.17, -0.02, 0, 0], [0.52, 0.17, -0.02], [0.74, 0.30, 0.02], [0.82, 0.30, 0.02, 0, 0], [0.96, 0.30, 0.02, 0, 14], [1.14, 0.30, 0.02, 0, 0]], R: [[0, -0.17, -0.02], [0.50, -0.17, -0.02, 0, 0], [0.64, -0.17, -0.02, 0, 16], [0.78, -0.17, -0.02, 0, 0], [0.98, -0.05, 0.0], [1.14, -0.05, 0.0, 0, 0], [1.28, -0.05, 0.0, 0, 16], [1.44, -0.05, 0.0, 0, 0]] } },
  st_leap: { dur: 1.3, hold: true, keys: [[0, S.ready], [0.20, ST.hopC], [0.28, ST.hopC], [0.54, ST.hop4], [0.82, ST.hopD], [1.04, ST.hop1], [1.3, ST.arms0]] },
  st_archer: { dur: 2.4, hold: true, keys: [[0, S.ready], [0.26, ST.archN], [0.40, ST.archN], [0.66, ST.archA], [0.98, ST.archD], [1.28, ST.archD], [1.36, ST.archR], [1.70, ST.archR], [1.90, ST.archA], [2.10, ST.archD], [2.18, ST.archR], [2.4, ST.archR]], extra: alive(1.2, 1.8),
    feet: { L: [[0, 0.17, -0.02], [0.44, 0.17, -0.02], [0.66, 0.30, 0.06, 24]], R: [[0, -0.17, -0.02]] } },
  st_yell: { fist: true, dur: 1.9, hold: true, keys: [[0, S.ready], [0.18, ST.yell0], [0.42, ST.yell1], [0.60, ST.yell2], [0.76, ST.yell1], [0.92, ST.yell2], [1.10, ST.yell1], [1.28, ST.yell0], [1.50, ST.yell3], [1.70, ST.yell2], [1.9, ST.yell1]], extra: alive(1.0, 2) },
  mt_arms: { dur: 0.84, loop: true, keys: [[0, ST.arms0], [0.16, ST.arms1], [0.42, ST.arms2], [0.62, ST.arms3], [0.84, ST.arms0]] },
  mt_clap: { dur: 0.84, loop: true, keys: [[0, ST.clapO], [0.14, ST.clapX], [0.19, ST.clapX], [0.42, ST.clapO2], [0.56, ST.clapX], [0.61, ST.clapX], [0.84, ST.clapO]] },
  mt_stop: { dur: 0.5, hold: true, keys: [[0, ST.stopA], [0.09, ST.stopA], [0.24, ST.stopB], [0.5, S.ready]], slip: (t) => runLeft(5, STOP_AT - t * 60),
    feet: { R: [[0, -0.13, 0.02, 0, -14], [0.05, -0.13, 0.02, 0, 0]], L: [[0, 0.13, -0.42, 0, 34, 0.10], [0.06, 0.13, -0.22, 0, 24, 0.10], [0.17, 0.17, -0.06, 0, 0, 0]] } },     // 달려와 한 발을 앞에 디디며 멈춘다. 디딘 발은 남은 거리만큼 앞에 있다
  mt_open: { dur: 0.8, hold: true, keys: [[0, S.ready], [0.16, ST.openB], [0.42, ST.openA], [0.64, ST.openB], [0.8, ST.openA]], feet: STAND_FEET },     // 팔을 벌리고 기다린다
  mt_part: { dur: 0.6, hold: true, keys: [[0, ST.part0], [0.16, ST.part1], [0.30, ST.part3], [0.47, ST.part2], [0.6, ST.part3]], feet: STAND_FEET },     // 떨어지기: 팔을 먼저 풀고
  mt_fist: { fist: true, dur: 1.3, loop: true, mirror: true, keys: [[0, ST.fist0], [0.22, ST.fist1], [0.46, ST.fist2], [0.74, ST.fist0], [0.94, ST.fist1], [1.12, ST.fist2], [1.3, ST.fist0]] },
  mt_run: { fist: true, dur: 1.26, loop: true, upper: true, keys: [[0, ST.runB], [0.16, ST.runA], [0.26, ST.runA], [0.46, ST.runB], [0.62, ST.runA], [0.72, ST.runA], [1.00, ST.runC], [1.26, ST.runB]] },
};

// 환호의 크기 셋: 이름 뒤에 아무것도 없으면 보통, 2 = 팔을 높이 · 높이 뛴다, 3 = 팔을 낮게 · 낮게 뛴다. [위팔 앞뒤 도, 뛰는 높이의 배]
const AMP = { 2: [-9, 1.25], 3: [7, 0.8] };
/** 팔꿈치 · 머리는 몸보다 조금 늦게 따라온다 (초) */
const LAG = { forearmL: 0.05, forearmR: 0.05, head: 0.035 }, LAG_S = { spine1: 0.015, spine2: 0.03, forearmL: 0.035, forearmR: 0.035, head: 0.05 };
// 포옹: 첫째(mt_hug — 먼저 와서 상대의 어깨를 두 번 두드리고 함께 흔든다)와 둘째(mt_hugb — 달려온 채로 안기고, 기우는 쪽이 상대와 반대다).
// 상대가 비슷한 키 '' · 내가 크다 't' · 내가 작다 's'
for (const [v, up, out] of [['', 0.01, 0.09], ['t', -0.05, 0.095], ['s', 0.055, 0.135]]) {
  const G = hugs(up, out);
  DEFS['mt_hug' + v] = { dur: 1.6, hold: true, mirror: true, keys: [[0, ST.hug0], [0.18, G.hugA], [0.30, G.hugAp], [0.40, G.hugA], [0.50, G.hugAp], [0.62, G.hugD], [0.80, G.hugBp], [0.90, G.hugB], [1.00, G.hugBp], [1.10, G.hugB], [1.36, G.hugD], [1.6, G.hugB]], feet: STAND_FEET };
  DEFS['mt_hugb' + v] = { dur: 1.6, hold: true, mirror: true, keys: [[0, ST.hug0], [0.18, G.hugC], [0.38, G.hugB], [0.60, G.hugC], [0.74, G.hugDp], [0.84, G.hugD], [0.94, G.hugDp], [1.04, G.hugD], [1.32, G.hugB], [1.6, G.hugD]], slip: (t) => runLeft(5, INTO - t * 60),
    feet: { L: [[0, 0.17, -0.02]], R: [[0, -0.15, -0.40, 0, 20, 0.05], [0.13, -0.17, -0.02, 0, 0, 0]] } };
}
for (const n of ['mt_arms', 'mt_clap', 'mt_fist', 'mt_run', 'mt_part', 'mt_stop', 'mt_open']) { DEFS[n].mirror = true; if (DEFS[n].loop) DEFS[n].lag = LAG; }
for (const n of ['mt_arms', 'mt_clap', 'mt_fist']) for (const [a, [arm, up]] of Object.entries(AMP)) {
  const amp = ([t, p]) => { const q = addRot(addRot(p, 'armL', [arm, 0, 0]), 'armR', [arm, 0, 0]); if (q.dy > 0) q.dy *= up; return [t, q]; };
  DEFS[n + a] = { ...DEFS[n], keys: DEFS[n].keys.map(amp) };
}
for (const n of Object.keys(DEFS)) { DEFS[n].drag = true; if (/^st_/.test(n) && !DEFS[n].upper) DEFS[n].lag = LAG_S; }

// ───────────────────────── 굽는 도움 ─────────────────────────

/** 뼈 하나의 시각 t 의 회전 (따라오는 뼈는 늦은 시각을 넣는다). 도는 클립은 감고, 아니면 처음 자세 */
function keyed(keys, k, def, t) {
  const at = def.loop ? ((t % def.dur) + def.dur) % def.dur : Math.max(0, t);
  let j = 0;
  while (j < keys.length - 1 && keys[j + 1][0] <= at) j++;
  const a = keys[j], b = keys[Math.min(keys.length - 1, j + 1)], u = b === a || b[0] <= a[0] ? 0 : smooth((at - a[0]) / (b[0] - a[0]));
  return a[1].q[k].clone().slerp(b[1].q[k], u);
}

const ARM_CHAIN = { L: ['hips', 'spine', 'spine1', 'spine2', 'shoulderL', 'armL', 'forearmL'], R: ['hips', 'spine', 'spine1', 'spine2', 'shoulderR', 'armR', 'forearmR'] };
const DRAG = 2, DRAG_MAX = 0.36, DRAG_W = 0.6;                // 손이 아래팔을 따라오는 데 걸리는 칸(1/30초) · 손목이 꺾이는 최대(라디안, 약 21°) · 몫
/** 손은 아래팔보다 조금 늦게 따라온다: 두 칸 앞의 아래팔 방향 쪽으로 손목을 조금 남긴다. 팔이 멈추면 저절로 곧아진다 */
function dragHands(def, n, rot) {
  const q = new THREE.Quaternion(), I = new THREE.Quaternion();
  for (const s of ['L', 'R']) {
    const out = new Float32Array(n * 4), W = [];
    rot.set('hand' + s, out);
    for (let i = 0; i < n; i++) {
      const r = new THREE.Quaternion();
      for (const k of ARM_CHAIN[s]) { const t = rot.get(k); if (t) r.multiply(q.fromArray(t, i * 4)); }
      W.push(r);
    }
    for (let i = 0; i < n; i++) {
      const j = def.loop ? (((i - DRAG) % (n - 1)) + (n - 1)) % (n - 1) : Math.max(0, i - DRAG);
      const d = W[i].clone().invert().multiply(W[j]), a = 2 * Math.acos(Math.min(1, Math.abs(d.w)));
      out[i * 4 + 3] = 1;
      if (a > 1e-4) q.copy(I).slerp(d.w < 0 ? d.set(-d.x, -d.y, -d.z, -d.w) : d, Math.min(DRAG_W, DRAG_MAX / a)).toArray(out, i * 4);
    }
  }
}

// 진짜 몸은 팔을 옆으로 38° 벌리고 허벅지를 조금 벌린 채 쉰다. 위 자세 표는 팔을 곧게 내린 몸을 기준으로 적으므로 그대로 쓰면 팔이 늘 38° 더 벌어진다.
// 이름이 st_ · mt_ 로 시작하는 클립(세리머니 · 환호)만 쉬는 방향을 곧게 내린 쪽으로 옮기는 회전 C 로 바로잡는다: D' = C[부모]⁻¹ · D · C[k].
const ABS_PAIR = { armL: 'forearmL', armR: 'forearmR', forearmL: 'handL', forearmR: 'handR', uplegL: 'legL', uplegR: 'legR', legL: 'footL', legR: 'footR' };
const absC = new WeakMap();
function absOf(rig) {
  let C = absC.get(rig);
  if (C) return C;
  C = {};
  const down = new THREE.Vector3(0, -1, 0);
  for (const k of Object.keys(ABS_PAIR)) {
    const a = rig.bones[k], b = rig.bones[ABS_PAIR[k]];
    if (a && b) C[k] = new THREE.Quaternion().setFromUnitVectors(b.pos.clone().sub(a.pos).normalize(), down);
  }
  absC.set(rig, C);
  return C;
}

const LEG = { L: ['uplegL', 'legL', 'footL', 'toeL'], R: ['uplegR', 'legR', 'footR', 'toeR'] };
const KNEE_R = 0.055, ANKLE_R = 0.05, SEAT_R = 0.13;                          // 무릎 · 누운 발의 복사뼈 · 엉덩이가 땅에 닿을 때 뼈에서 땅까지 (엉덩이 높이에 대한 비)
/**
 * 세리머니 · 환호 클립의 발을 이 몸의 땅에 붙인다 (굽는 때 한 번). 뛰는 동안(dy > 0)이 아니면:
 *   높이   가장 낮은 발(바닥에 앉는 클립은 무릎 · 엉덩이까지)이 꼭 땅에 닿게 골반을 올리고 내린다 → 몸마다 다리 길이가 달라도 뜨거나 파묻히지 않는다
 *   발바닥 디딘 발은 정강이를 따라 기울지 않고 땅에 눕는다        자리 디딘 발이 미끄러지지 않게 골반이 그만큼 옮겨 간다 (무게가 디딘 발 위로 간다)
 * → { off: 골반에 더할 자리(m) n × 3, footL, footR: 발의 회전 n × 4 }
 */
function plant(rig, times, rotAt, root, def, flip) {
  if (def.feet) return walkOn(rig, times, rotAt, root, def, flip);
  const dyOf = (i) => root[i * 3 + 1];
  const n = times.length, off = new Float32Array(n * 3), H = rig.bones.hips, out = { off };
  const R = {}, P = {}, D = new THREE.Quaternion(), v = new THREE.Vector3(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  for (const k of ['hips', ...LEG.L, ...LEG.R]) { R[k] = new THREE.Quaternion(); P[k] = new THREE.Vector3(); }
  const ok = [...LEG.L, ...LEG.R].every((k) => rig.bones[k] || /^toe/.test(k));
  if (!ok) return null;
  const low = (k) => P[k].y - rig.bones[k].pos.y, walk = [], sit = !!def.sit;
  for (const s of ['L', 'R']) out['foot' + s] = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const dy = dyOf(i), air = smooth(dy / 0.03);
    R.hips.copy(rotAt('hips', i, D)); P.hips.set(H.pos.x, H.pos.y + dy * rig.hipY, H.pos.z);
    for (const s of ['L', 'R']) {
      let up = 'hips';
      for (const k of LEG[s]) {
        const B = rig.bones[k]; if (!B) continue;
        P[k].copy(v.copy(B.pos).sub(rig.bones[up].pos).applyQuaternion(R[up])).add(P[up]);
        R[k].copy(R[up]).multiply(rotAt(k, i, D)); up = k;
      }
    }
    const a = low('footL'), b = low('footR'), m = Math.min(a, b), w = [], c = 0.05 * rig.hipY;
    let floor = Infinity;
    ['L', 'R'].forEach((s, j) => {
      const F = 'foot' + s, T = 'toe' + s, on = sit ? 0 : (1 - smooth(((j ? b : a) - m) / c)) * (1 - air);
      w[j] = on;
      if (on > 0) { v.set(0, 0, 1).applyQuaternion(R['leg' + s]); R[F].slerp(q.setFromAxisAngle(UP, Math.atan2(v.x, v.z)), on); }
      if (rig.bones[T]) P[T].copy(v.copy(rig.bones[T].pos).sub(rig.bones[F].pos).applyQuaternion(R[F])).add(P[F]);
      q.copy(R['leg' + s]).invert().multiply(R[F]).toArray(out[F], i * 4);
      const tilt = sit ? smooth(v.set(0, 1, 0).applyQuaternion(R[F]).y) : 1;                  // 발이 누우면 복사뼈가 땅에 닿는다
      floor = Math.min(floor, P[F].y - ANKLE_R * rig.hipY + (ANKLE_R * rig.hipY - rig.bones[F].pos.y) * tilt, rig.bones[T] ? low(T) : Infinity, sit ? P['leg' + s].y - KNEE_R * rig.hipY : Infinity);
    });
    if (sit) floor = Math.min(floor, P.hips.y - SEAT_R * rig.hipY);
    off[i * 3 + 1] = floor < 0 ? -floor : -floor * (1 - air);
    walk.push([P.footL.x, P.footL.z, P.footR.x, P.footR.z, w[0], w[1]]);
  }
  if (!sit) {                                             // 디딘 발이 지난 칸에서 옮겨 간 만큼 골반을 되돌린다. 도는 클립은 끝이 처음과 이어지게 남은 차를 나눈다
    for (let i = 1; i < n; i++) {
      const p = walk[i - 1], c = walk[i], wl = Math.min(p[4], c[4]), wr = Math.min(p[5], c[5]), W = Math.max(1, wl + wr);
      off[i * 3] = off[i * 3 - 3] - ((c[0] - p[0]) * wl + (c[2] - p[2]) * wr) / W;
      off[i * 3 + 2] = off[i * 3 - 1] - ((c[1] - p[1]) * wl + (c[3] - p[3]) * wr) / W;
    }
    if (def.loop) for (const a of [0, 2]) { const d = off[(n - 1) * 3 + a]; for (let i = 0; i < n; i++) off[i * 3 + a] -= (d * i) / (n - 1); }
    for (let k = 0; k < 2; k++) for (const a of [0, 2]) {                                   // 디딘 발이 바뀔 때 몸이 툭 밀리지 않게 이웃 칸과 고른다 (1 · 2 · 1)
      const e = (i) => off[(def.loop ? (i + n - 1) % (n - 1) : Math.max(0, Math.min(n - 1, i))) * 3 + a], s = times.map((_, i) => (e(i - 1) + 2 * e(i) + e(i + 1)) / 4);
      for (let i = 0; i < n; i++) off[i * 3 + a] = s[i];
    }
  }
  return out;
}

/**
 * 발자국으로 적은 클립: def.feet = { L: [[초, x, z, 돌린 각, 뒤꿈치 각, 든 높이]…], R: […] } (자리 · 높이는 엉덩이 높이에 대한 비, +x 는 그 선수의 왼쪽).
 * 발은 적은 자리에 꼭 서 있고, 두 줄의 자리가 다르면 그 사이에 한 걸음 옮긴다. 골반이 어디로 가든 무릎은 두 뼈를 풀어 저절로 굽는다 → 무게가 이 다리에서 저 다리로 옮겨 가도 발이 미끄러지지 않는다.
 * 적은 자세의 허벅지 · 정강이는 쓰지 않는다. 다리가 닿지 않으면 골반을 내린다
 */
const STAND = { L: [0, 0.2, -0.02, 0, 0, 0], R: [0, -0.2, -0.02, 0, 0, 0] };
function footAt(list, t, out) {
  let j = 0;
  while (j < list.length - 1 && list[j + 1][0] <= t) j++;
  const a = list[j], b = list[Math.min(list.length - 1, j + 1)], w = b[0] > a[0] ? Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))) : 0, u = smooth(w);
  for (let k = 1; k < 6; k++) out[k] = (a[k] || 0) + ((b[k] || 0) - (a[k] || 0)) * u;
  const go = Math.hypot((b[1] || 0) - (a[1] || 0), (b[2] || 0) - (a[2] || 0)), arc = Math.sin(Math.PI * w);
  if (go > 0.004 && !(a[5] || b[5])) { out[5] += Math.min(0.11, 0.035 + 0.3 * go) * arc; out[4] += 26 * arc * (1 - w); }
  return out;
}
function walkOn(rig, times, rotAt, root, { feet, slip }, flip) {
  const n = times.length, HY = rig.hipY, B = rig.bones, off = new Float32Array(n * 3), out = { off }, V = () => new THREE.Vector3(), K = () => new THREE.Quaternion();
  if (![...LEG.L, ...LEG.R].every((k) => B[k])) return null;
  const Y = V().set(0, 1, 0), Xax = V().set(1, 0, 0), hip = V(), Rh = K(), v = V(), m = new THREE.Matrix4(), inv = K(), f = [];
  const axes = (dir, pole) => { const y = dir.clone().normalize().negate(), x = y.clone().cross(pole).normalize(); return K().setFromRotationMatrix(m.makeBasis(x, y, x.clone().cross(y))); };
  const S = ['L', 'R'].map((s) => {
    const thigh = B['leg' + s].pos.clone().sub(B['upleg' + s].pos), shin = B['foot' + s].pos.clone().sub(B['leg' + s].pos), Z = V().set(0, 0, 1), from = flip ? (s === 'L' ? 'R' : 'L') : s;
    for (const k of ['upleg', 'leg', 'foot', 'toe']) out[k + s] = new Float32Array(n * 4);
    return { s, l1: thigh.length(), l2: shin.length(), t0: axes(thigh, Z).invert(), s0: axes(shin, Z).invert(), sole: B['foot' + s].pos.clone().sub(B['toe' + s].pos), list: feet[from] || [STAND[from]], T: V(), A: V(), yaw: 0, heel: 0 };
  });
  for (let i = 0; i < n; i++) {
    rotAt('hips', i, Rh); hip.set(B.hips.pos.x + root[i * 3] * HY, B.hips.pos.y + root[i * 3 + 1] * HY, B.hips.pos.z + root[i * 3 + 2] * HY);
    let low = 0;
    const ahead = slip ? slip(times[i]) : 0;                                                   // 몸이 아직 와야 할 거리 m: 디딘 발은 그만큼 앞에 있다
    for (const q of S) {
      footAt(q.list, times[i], f);
      q.yaw = (flip ? -f[3] : f[3]) * D2R; q.heel = f[4] * D2R;
      const F = B['foot' + q.s].pos, T = B['toe' + q.s].pos;
      v.copy(q.sole).negate().applyAxisAngle(Y, q.yaw);                                    // 발목 → 발끝 (누운 발)
      q.T.set((flip ? -f[1] : f[1]) * HY + v.x, T.y + f[5] * HY, f[2] * HY + v.z + ahead).add(v.copy(q.sole).applyAxisAngle(Xax, q.heel).applyAxisAngle(Y, q.yaw));
      q.A.copy(B['upleg' + q.s].pos).sub(B.hips.pos).applyQuaternion(Rh).add(hip);
      const far = (q.l1 + q.l2) * 0.992, side = Math.hypot(q.T.x - q.A.x, q.T.z - q.A.z);
      low = Math.min(low, q.T.y + Math.sqrt(Math.max(0, far * far - side * side)) - q.A.y);
    }
    off[i * 3 + 1] = low;
    for (const q of S) {
      q.A.y += low;
      const d = q.T.clone().sub(q.A), len = Math.min(d.length(), (q.l1 + q.l2) * 0.995), nn = d.normalize(), ca = Math.max(-1, Math.min(1, (q.l1 ** 2 + len ** 2 - q.l2 ** 2) / (2 * q.l1 * len)));
      const toe = v.copy(q.sole).negate().setY(0).normalize().applyAxisAngle(Y, q.yaw).clone(), pole = V().set(0, 0, 1).applyQuaternion(Rh).multiplyScalar(0.8).add(toe);      // 무릎은 골반과 발끝 사이를 본다
      pole.addScaledVector(nn, -pole.dot(nn)).normalize();
      const u = nn.clone().multiplyScalar(ca).addScaledVector(pole, Math.sqrt(1 - ca * ca)), sh = nn.clone().multiplyScalar(len).addScaledVector(u, -q.l1).normalize();
      const U = axes(u, pole).multiply(q.t0), Lg = axes(sh, pole).multiply(q.s0), Ft = K().setFromAxisAngle(Y, q.yaw).multiply(K().setFromAxisAngle(Xax, q.heel));
      inv.copy(Rh).invert().multiply(U).toArray(out['upleg' + q.s], i * 4); inv.copy(U).invert().multiply(Lg).toArray(out['leg' + q.s], i * 4); inv.copy(Lg).invert().multiply(Ft).toArray(out['foot' + q.s], i * 4);
      inv.setFromAxisAngle(Xax, -q.heel).toArray(out['toe' + q.s], i * 4);
    }
  }
  return out;
}

/** 주먹(def.fist): 일반 선수의 손은 뼈가 하나라 늘 펴져 있다. 그 클립이 도는 동안만 손을 짧고 두껍게 줄여 쥔 주먹으로 보이게 한다. 다른 동작으로 섞이면 저절로 풀린다 */
const FIST = [1.2, 0.62, 1.2];                            // 손 뼈의 y 축이 손가락 쪽 (일반 선수 · 영웅 모두)
function dress(rig, def, tracks) {
  if (def.fist) for (const s of 'LR') {
    const h = rig.bones['hand' + s];
    if (h) tracks.push(new THREE.VectorKeyframeTrack(h.bone.name + '.scale', [0], FIST));
  }
  for (const k of ['cup', 'cam']) if (def[k] && rig[k]) tracks.push(new THREE.BooleanKeyframeTrack(rig[k].name + '.visible', def[k], def[k].map((_, i) => i === 0)));
}
/** 차 한 모금의 찻잔 · 사진 한 장의 사진기: 오른손에 작은 물건을 달아 두고 (안 보이게), 그 클립이 켜고 끈다. 몸마다 처음 한 번만 만든다 */
function hold(rig, def) {
  const h = rig.bones.handR, k = def.cup ? 'cup' : 'cam';
  if (rig[k] || !h) return;
  let c;
  if (def.cup) {
    const g = new THREE.LatheGeometry([[0, 0], [0.026, 0], [0.028, 0.008], [0.04, 0.03], [0.044, 0.062], [0.039, 0.062], [0.034, 0.03], [0, 0.012]].map((p) => new THREE.Vector2(p[0], p[1])), 10);
    c = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xf4f7ff, emissive: 0x2a3440 }));
    c.position.set(-0.012, -0.106, 0.023); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0.35, 0.94).normalize());      // 손바닥 안, 엄지 쪽이 위
  } else {
    c = new THREE.Mesh(cameraGeo(), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x15181f }));
    c.position.fromArray(CAM.p); c.quaternion.fromArray(CAM.q);
  }
  c.name = k; c.visible = false;
  h.bone.add(c); rig[k] = c;
}
/** 오른손 뼈에서 본 사진기의 자리와 방향: 두 손을 눈높이로 든 자세(photoA)에서 두 손 사이에 바로 선다 */
const CAM = { p: [-0.0002, -0.1758, -0.0173], q: [-0.7633, 0.5606, 0.1792, -0.2662] };
/** 사진기 하나 (m, z 앞): 몸통 · 은빛 띠 · 렌즈 · 렌즈 알 · 플래시 · 단추를 한 덩어리로 */
function cameraGeo() {
  const pos = [], nor = [], col = [], C = new THREE.Color();
  const put = (g, x, y, z, hex) => {
    const n = g.toNonIndexed(), P = n.attributes.position, N = n.attributes.normal; C.set(hex);
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i) + x, P.getY(i) + y, P.getZ(i) + z); nor.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(C.r, C.g, C.b); }
    g.dispose(); n.dispose();
  };
  const tube = (r, l) => new THREE.CylinderGeometry(r, r, l, 14).rotateX(Math.PI / 2);
  put(new THREE.BoxGeometry(0.17, 0.10, 0.055), 0, 0, 0, 0x23262e); put(new THREE.BoxGeometry(0.172, 0.026, 0.057), 0, 0.037, 0, 0xc9ced8);
  put(tube(0.041, 0.05), 0, -0.006, 0.05, 0x3a3f4a); put(tube(0.032, 0.006), 0, -0.006, 0.076, 0x7fb4ff);
  put(new THREE.BoxGeometry(0.05, 0.026, 0.035), 0, 0.062, 0, 0xc9ced8); put(new THREE.BoxGeometry(0.036, 0.016, 0.004), 0.058, 0.036, 0.03, 0xfff3c4); put(new THREE.BoxGeometry(0.02, 0.012, 0.02), -0.06, 0.055, 0, 0xe2483d);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

addClips(DEFS, { keyed, dragHands, absOf, plant, dress, hold });
export { hold };
