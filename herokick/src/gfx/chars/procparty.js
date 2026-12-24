// src/gfx/chars/procparty.js — 골 세리머니(st_)와 동료의 환호(mt_)의 절차 자세 (STYLE_SPEC 7장 · 부록 A). 담당 gfx-chars.
// 경기 그림과 상점의 미리 보기에서만 쓴다: chars.js 가 motion.js 와 함께 늦게 읽고, 읽으면 procanim.js 의 표에 스스로 들어간다.

import * as THREE from '../three.js';
import { addClips, bench, POSES as S } from './procanim.js';

const { P, addRot, breathe, smooth } = bench;
/** 멈춘 자세가 굳어 보이지 않게: 숨 + 무게를 이 다리에서 저 다리로 천천히 옮긴다 (발은 제자리) */
const alive = (dur, deg = 1.6) => (t) => { const a = Math.sin((2 * Math.PI * t) / dur), b = deg * Math.sin((Math.PI * t) / dur); return { rot: { spine1: [1.6 * a, 0, -b], hips: [0, 0, b], uplegL: [0, 0, -b], uplegR: [0, 0, -b], head: [-0.8 * a, 0, 0] }, dy: 0 }; };

// ── 골 세리머니(st_)와 동료의 환호(mt_) ── 팔을 곧게 내린 몸을 기준으로 적는다 (아래 absOf 가 쉬는 자세의 차를 바로잡는다)

const LEGS = { uplegL: [-6, 0, 7], legL: 12, uplegR: [4, 0, -7], legR: 6 };
const ST = {
  fistD: P({ dy: -0.14, chest: [22, 6, 0], head: [-10, 0, 0], armL: [16, 0, 20], forearmL: -50, armR: [28, 0, -20], forearmR: -70, uplegL: [-44, 0, 10], legL: 70, uplegR: [-40, 0, -10], legR: 68 }),
  // 넣은 선수의 주먹: 무릎을 높이 들었다가 구르며 당긴다. 왼발 한 번, 오른발 한 번, 마지막은 살짝 뛰었다가 두 발로
  fistK: P({ hips: [0, 14, 0], chest: [-4, 14, 0], head: [-8, -10, 0], armL: [14, 0, 30], forearmL: -64, armR: [-104, 0, -44], forearmR: [-44, 0, -6], uplegL: [-76, 0, 14], legL: 88, uplegR: [0, 0, -7], legR: 8 }),
  fistQ: P({ hips: [0, 8, 0], chest: [-4, 16, 0], head: [-8, -10, 0], armL: [18, 0, 32], forearmL: -60, armR: [-110, 0, -40], forearmR: [-46, 0, -6], uplegL: [0, 0, 7], legL: 8, uplegR: [-74, 0, -16], legR: 86 }),
  fistJ: P({ hips: [0, 12, 0], dy: 0.13, chest: [-8, 16, 0], head: [-10, -10, 0], armL: [24, 0, 36], forearmL: -56, armR: [-122, 0, -40], forearmR: [-46, 0, -6], uplegL: [-24, 0, 10], legL: 56, uplegR: [-10, 0, -12], legR: 62 }),
  fistP: P({ hips: [0, -14, 0], dy: -0.17, chest: [24, -16, -6], head: [-20, 12, 0], armL: [10, 0, 34], forearmL: -84, armR: [22, 0, -34], forearmR: [-126, 0, 10], uplegL: [-52, 12, 14], legL: 70, uplegR: [-42, 12, -16], legR: 72 }),
  fistE: P({ hips: [0, -8, 0], dy: -0.08, chest: [2, -8, -4], head: [-20, 6, 0], armL: [8, 0, 34], forearmL: -72, armR: [6, 0, -36], forearmR: [-124, 0, 14], uplegL: [-28, 10, 14], legL: 44, uplegR: [-14, 10, -14], legR: 36 }),
  fist0: P({ hips: [0, 12, 0], dy: -0.01, chest: [2, 12, 0], head: [-6, -12, 0], armL: [-14, 0, 18], forearmL: -62, armR: [-76, 0, -52], forearmR: [-62, 0, -6], uplegL: [-38, 0, 6], legL: 60, uplegR: [-4, 0, -8], legR: 12 }),       // 한 발을 들고 주먹을 앞으로
  fist1: P({ hips: [0, -12, 0], dy: -0.11, chest: [17, -14, -6], head: [-12, 10, 0], armL: [6, 0, 20], forearmL: -80, armR: [16, 0, -26], forearmR: [-130, 0, 10], uplegL: [-38, 12, 8], legL: 60, uplegR: [-22, 12, -10], legR: 52 }),     // 발을 구르며 당긴다
  fist2: P({ hips: [0, -8, 0], dy: -0.06, chest: [6, -8, -4], head: [-18, 6, 0], armL: [4, 0, 22], forearmL: -70, armR: [8, 0, -30], forearmR: [-124, 0, 14], uplegL: [-26, 10, 8], legL: 42, uplegR: [-6, 10, -10], legR: 26 }),      // 고개를 들고 버틴다
  point0: P({ dy: -0.03, chest: [6, 0, 0], armL: [-80, 0, 20], forearmL: -60, armR: [-80, 0, -20], forearmR: -60, uplegL: [-10, 0, 6], legL: 20, uplegR: [-10, 0, -6], legR: 20 }),
  point1: P({ chest: [-12, 0, 0], head: [-26, 0, 0], armL: [-158, 0, 20], forearmL: -20, armR: [-166, 0, -14], forearmR: -13, ...LEGS }),
  photo: P({ hips: [0, -6, 2], chest: [4, -8, 4], head: [2, 4, -10], armL: [-54, 0, 33], forearmL: [-96, 0, -26], armR: [-98, 0, -40], forearmR: [-81, 0, 48], uplegL: [-14, 6, 7], legL: 26, uplegR: [2, 6, -11], legR: 8 }),
  photoClick: P({ hips: [0, -6, 2], dy: -0.04, chest: [12, -8, 4], head: [10, 4, -16], armL: [-54, 0, 33], forearmL: [-96, 0, -26], armR: [-98, 0, -40], forearmR: [-81, 0, 48], uplegL: [-24, 6, 7], legL: 44, uplegR: [-8, 6, -11], legR: 26 }),
  babyL: P({ hips: [0, 8, 6], dy: -0.03, chest: [8, 14, 9], head: [16, 10, 6], armL: [-38, -10, 14], forearmL: [-70, -45, 0], armR: [-32, 10, -14], forearmR: [-58, 45, 0], uplegL: [-14, -8, 2], legL: 24, uplegR: [-4, -8, -16], legR: 10 }),
  babyR: P({ hips: [0, -8, -6], dy: -0.03, chest: [8, -14, -9], head: [16, -10, -6], armL: [-32, -10, 14], forearmL: [-58, -45, 0], armR: [-38, 10, -14], forearmR: [-70, 45, 0], uplegL: [-4, 8, 16], legL: 10, uplegR: [-14, 8, -2], legR: 24 }),
  ring0: P({ chest: [4, 6, 0], head: [12, -8, 0], armL: [-6, 0, 12], forearmL: -30, armR: [-44, 0, -28], forearmR: [-127, 0, 10], ...LEGS }),
  ring1: P({ hips: [0, -6, 3], chest: [-8, -8, 4], head: [-16, 6, 0], armL: [8, 0, 16], forearmL: -34, armR: [-140, 0, -34], forearmR: -12, ...LEGS }),
  slide0: P({ dy: -0.2, dz: 0.08, chest: [16, 0, 0], head: [-10, 0, 0], armL: [24, 0, 30], forearmL: -30, armR: [24, 0, -30], forearmR: -30, uplegL: [-40, 0, 8], legL: 90, uplegR: [-20, 0, -8], legR: 80 }),
  slide1: P({ hips: [-10, 0, 0], dy: -0.43, dz: 0.4, chest: [-8, 0, 0], head: [-8, 0, 0], armL: [10, 0, 60], forearmL: -14, armR: [10, 0, -60], forearmR: -14, uplegL: [-6, 0, 12], legL: 104, uplegR: [-6, 0, -12], legR: 104 }),
  slide2: P({ hips: [-14, 0, 0], dy: -0.44, dz: 0.85, chest: [-16, 0, 0], head: [-14, 0, 0], armL: [-14, 0, 124], forearmL: -26, armR: [-14, 0, -118], forearmR: -34, uplegL: [-2, 0, 14], legL: 106, uplegR: [-2, 0, -14], legR: 106 }),
  fold: P({ hips: [0, 0, 3], chest: [-6, 0, 0], head: [-8, 0, 0], armL: [-34, -12, 22], forearmL: [-84, -56, 0], armR: [-28, 12, -22], forearmR: [-76, 56, 0], uplegL: [0, 0, 2], legL: 4, uplegR: [-10, 0, 14], legR: 18 }),
  foldNod: P({ hips: [0, 0, 3], chest: [-2, 0, 0], head: [12, 0, 0], armL: [-34, -12, 22], forearmL: [-84, -56, 0], armR: [-28, 12, -22], forearmR: [-76, 56, 0], uplegL: [0, 0, 2], legL: 4, uplegR: [-10, 0, 14], legR: 18 }),
  wide0: P({ dy: -0.04, chest: [8, 0, 0], head: [6, 0, 0], armL: [-20, 0, 30], forearmL: -40, armR: [-20, 0, -30], forearmR: -40, uplegL: [-12, 0, 10], legL: 22, uplegR: [-12, 0, -10], legR: 22 }),
  wide1: P({ chest: [-12, 0, 0], head: [-14, 0, 0], armL: [4, 0, 86], forearmL: -16, armR: [4, 0, -86], forearmR: -13, uplegL: [0, 0, 13], legL: 4, uplegR: [0, 0, -13], legR: 4 }),
  spinT: P({ hips: [0, -90, 0], dy: 0.035, chest: [6, 0, 0], armL: [-10, 0, 30], forearmL: -40, armR: [-10, 0, -30], forearmR: -40, uplegL: [-14, 0, 7], legL: 34, uplegR: [-6, 0, -7], legR: 26 }),
  spinB: P({ hips: [0, 180, 0], dy: -0.2, chest: [22, 0, 0], armL: [36, 0, 24], forearmL: -20, armR: [36, 0, -24], forearmR: -20, uplegL: [-48, 0, 8], legL: 80, uplegR: [-48, 0, -8], legR: 80 }),
  spinC: P({ hips: [0, 100, 0], dy: 0.32, chest: [-6, 0, 0], head: [-8, 0, 0], armL: [-60, 0, 116], forearmL: -20, armR: [-60, 0, -116], forearmR: -20, uplegL: [-10, 0, 8], legL: 50, uplegR: [-4, 0, -8], legR: 60 }),
  spinD: P({ hips: [0, 14, 0], dy: 0.12, chest: [0, 0, 0], armL: [-20, 0, 90], forearmL: -14, armR: [-20, 0, -90], forearmR: -14, uplegL: [-14, 0, 18], legL: 24, uplegR: [-14, 0, -18], legR: 24 }),
  spinE: P({ dy: -0.13, chest: [14, 0, 0], head: [-8, 0, 0], armL: [20, 0, 44], forearmL: -18, armR: [20, 0, -44], forearmR: -18, uplegL: [-34, 0, 20], legL: 56, uplegR: [-34, 0, -20], legR: 56 }),
  spinF: P({ dy: -0.05, chest: [-10, 0, 0], head: [-10, 0, 0], armL: [22, 0, 34], forearmL: -15, armR: [22, 0, -34], forearmR: -15, uplegL: [-6, 0, 20], legL: 12, uplegR: [-6, 0, -20], legR: 12 }),
  zen: P({ dy: -0.79, chest: [4, 0, 0], head: [4, 0, 0], armL: [-25, 0, 20], forearmL: [-25, 0, -4], armR: [-25, 0, -20], forearmR: [-25, 0, 4], uplegL: [-8, 131, -84], legL: 118, uplegR: [-5, -131, 84], legR: 112 }),
  arms0: P({ dy: -0.08, chest: [8, 6, 0], head: [-10, 0, 0], armL: [-24, 0, 104], forearmL: -62, armR: [-30, 0, -92], forearmR: -78, uplegL: [-28, 0, 8], legL: 48, uplegR: [-22, 0, -8], legR: 40 }),
  arms1: P({ dy: 0.084, chest: [-6, 0, 0], head: [-14, 0, 0], armL: [-20, 0, 140], forearmL: -30, armR: [-24, 0, -122], forearmR: -46, uplegL: [-4, 0, 8], legL: 14, uplegR: [-2, 0, -8], legR: 22 }),
  arms2: P({ dy: -0.07, chest: [8, -6, 0], head: [-10, 0, 0], armL: [-26, 0, 112], forearmL: -70, armR: [-22, 0, -132], forearmR: -44, uplegL: [-20, 0, 8], legL: 38, uplegR: [-28, 0, -8], legR: 48 }),
  arms3: P({ dy: 0.072, chest: [-6, 0, 0], head: [-14, 0, 0], armL: [-22, 0, 126], forearmL: -42, armR: [-18, 0, -138], forearmR: -28, uplegL: [-2, 0, 8], legL: 20, uplegR: [-4, 0, -8], legR: 14 }),
  clapO: P({ dy: -0.03, chest: [-4, 4, 0], head: [-10, 0, 0], armL: [-167, 0, 59], forearmL: [-7, 0, -32], armR: [-164, 0, -63], forearmR: [-10, 0, 32], uplegL: [-15, 0, 8], legL: 28, uplegR: [-30, 0, -8], legR: 58 }),
  clapX: P({ dy: 0.01, chest: [-2, 0, 0], head: [-14, 0, 0], armL: [-167, 0, 25], forearmL: [2, 0, -59], armR: [-167, 0, -25], forearmR: [2, 0, 59], uplegL: [-4, 0, 7], legL: 8, uplegR: [-4, 0, -7], legR: 8 }),
  clapO2: P({ dy: -0.03, chest: [-4, -4, 0], head: [-10, 0, 0], armL: [-164, 0, 65], forearmL: [-10, 0, -34], armR: [-167, 0, -57], forearmR: [-7, 0, 30], uplegL: [-30, 0, 8], legL: 58, uplegR: [-15, 0, -8], legR: 28 }),
  hug0: P({ dy: -0.1, chest: [12, 0, 0], head: [-10, 0, 0], armL: [-60, 0, 40], forearmL: -20, armR: [-84, 0, -36], forearmR: -16, uplegL: [-30, 0, 6], legL: 52, uplegR: [-10, 0, -6], legR: 40 }),
  hug1: P({ dy: 0.1, chest: [4, 0, 0], head: [-6, 0, 0], armL: [-70, 0, 38], forearmL: [-14, 0, -20], armR: [-108, 0, -34], forearmR: [6, 0, 24], uplegL: [-14, 0, 6], legL: 40, uplegR: [-4, 0, -6], legR: 60 }),
  hug2: P({ dy: -0.04, chest: [10, 0, 6], head: [0, 0, 16], armL: [-67, 0, 27], forearmL: [-35, 0, -44], armR: [-98, 0, -24], forearmR: [25, 0, 52], uplegL: [-16, 0, 6], legL: 26, uplegR: [4, 0, -8], legR: 12 }),
  hug3: P({ dy: -0.08, chest: [10, 0, 6], head: [4, 0, 16], armL: [-67, 0, 27], forearmL: [-35, 0, -44], armR: [-98, 0, -24], forearmR: [25, 0, 52], uplegL: [-26, 0, 6], legL: 46, uplegR: [-6, 0, -8], legR: 34 }),
  hug4: P({ dy: 0.055, chest: [6, 0, 6], head: [-6, 0, 16], armL: [-64, 0, 27], forearmL: [-35, 0, -44], armR: [-101, 0, -24], forearmR: [25, 0, 52], uplegL: [-10, 0, 6], legL: 30, uplegR: [6, 0, -8], legR: 26 }),
  // 달리며: 팔은 앞이 아니라 옆으로 돌려 든다 (걸음의 팔 흔들기와 180° 가까이 벌어지면 두 자세를 섞을 때 도는 쪽이 뒤집혀 팔이 튄다)
  runA: P({ chest: [6, 10, 0], head: [-10, 0, 0], armL: [-28, 0, 72], forearmL: -48, armR: [-28, 0, -128], forearmR: -32 }),
  runB: P({ chest: [6, -10, 0], head: [-10, 0, 0], armL: [-22, 0, 86], forearmL: -34, armR: [-36, 0, -140], forearmR: -50 }),
  punch0: P({ hips: [0, 10, 0], dy: -0.18, chest: [18, 14, 0], head: [-8, 0, 0], armL: [-24, 0, 22], forearmL: -60, armR: [30, 0, -16], forearmR: -84, uplegL: [-44, 0, 7], legL: 76, uplegR: [-44, 0, -7], legR: 76 }),
  punch1: P({ hips: [0, -8, 0], dy: 0.3, chest: [-10, -14, 6], head: [-16, 6, 0], armL: [14, 0, 26], forearmL: -50, armR: [-170, 0, -8], forearmR: -11, uplegL: [-30, 0, 5], legL: 70, uplegR: [6, 0, -6], legR: 34 }),
  punch2: P({ hips: [0, 0, 0], dy: -0.12, chest: [14, 0, 0], head: [-10, 0, 0], armL: [6, 0, 26], forearmL: -50, armR: [-120, 0, -20], forearmR: -56, uplegL: [-32, 0, 9], legL: 56, uplegR: [-32, 0, -9], legR: 56 }),
  phoneL: P({ hips: [0, 12, 11], dy: -0.05, chest: [4, -12, -14], head: [2, 0, -8], armL: [10, 0, 22], forearmL: [-40, 0, 0], armR: [-74, 0, -30], forearmR: [-134, 0, 14], uplegL: [-24, -12, -3], legL: 42, uplegR: [-12, -12, -19], legR: 24 }),
  phoneR: P({ hips: [0, -12, -11], dy: -0.05, chest: [4, 12, 14], head: [2, 0, -16], armL: [-30, 0, 40], forearmL: [-60, 0, 0], armR: [-70, 0, -36], forearmR: [-136, 0, 18], uplegL: [-12, 12, 19], legL: 24, uplegR: [-24, 12, 3], legR: 42 }),
  strollA: P({ chest: [-7, -8, 0], head: [-6, -30, 0], armL: [8, 0, 9], forearmL: -14, armR: [-5, 0, -9], forearmR: -18 }),
  strollB: P({ chest: [-7, -6, 0], head: [-9, -34, 0], armL: [-5, 0, 9], forearmL: -18, armR: [8, 0, -9], forearmR: -14 }),
  tea0: P({ hips: [0, 0, 2], chest: [2, 0, 0], head: [4, 0, 0], armL: [-28, 0, 16], forearmL: [-72, 0, -34], armR: [-34, 0, -34], forearmR: [-100, 0, 30], uplegL: [0, 0, 5], legL: 4, uplegR: [-8, 0, 2], legR: 14 }),
  tea1: P({ hips: [0, 0, 2], chest: [-10, 0, 0], head: [-22, 0, 0], armL: [-28, 0, 16], forearmL: [-72, 0, -34], armR: [-62, 0, -52], forearmR: [-122, 0, 46], uplegL: [0, 0, 5], legL: 4, uplegR: [-8, 0, 2], legR: 14 }),
};

// 환호(mt_)는 바로 쓰지 않고 선수의 버릇(크기 셋 · 좌우)을 붙여 부른다 (아래 AMP)
const DEFS = {
  // 골 세리머니와 환호 (stylecele.js · party.js). 환호는 바로 쓰지 않고 선수의 버릇(크기 셋 · 좌우)을 붙여 부른다 (아래 AMP)
  st_fist: { dur: 2.4, hold: true, keys: [[0, S.ready], [0.14, ST.fistD], [0.34, ST.fistK], [0.50, ST.fistP], [0.60, ST.fistP], [0.82, ST.fistQ], [0.98, ST.fistP], [1.08, ST.fistP], [1.28, ST.fistJ], [1.46, ST.fistP], [1.58, ST.fistP], [1.92, ST.fistE], [2.4, ST.fistE]], extra: alive(1.1) },
  st_point: { dur: 2.4, hold: true, keys: [[0, S.stand], [0.22, ST.point0], [0.5, ST.point1], [2.4, ST.point1]], extra: alive(1.2) },
  st_punch: { dur: 1.3, loop: true, keys: [[0, ST.punch0], [0.12, ST.punch0], [0.36, ST.punch1], [0.5, ST.punch1], [0.72, ST.punch2], [1.0, ST.fist0], [1.3, ST.punch0]] },
  st_photo: { dur: 2.4, hold: true, keys: [[0, S.stand], [0.3, ST.photo], [0.9, ST.photo], [1.0, ST.photoClick], [1.12, ST.photo], [1.7, ST.photo], [1.8, ST.photoClick], [1.92, ST.photo], [2.4, ST.photo]], extra: alive(1.2) },
  st_baby: { dur: 1.0, loop: true, keys: [[0, ST.babyL], [0.5, ST.babyR], [1.0, ST.babyL]] },
  st_ring: { dur: 2.4, hold: true, keys: [[0, S.stand], [0.3, ST.ring0], [0.95, ST.ring0], [1.3, ST.ring1], [2.4, ST.ring1]], extra: alive(1.2) },
  st_phone: { dur: 0.8, loop: true, keys: [[0, ST.phoneL], [0.4, ST.phoneR], [0.8, ST.phoneL]], extra: (t) => ({ rot: {}, dy: -0.025 * Math.abs(Math.sin((2 * Math.PI * t) / 0.8)) }) },
  st_tea: { dur: 2.4, hold: true, keys: [[0, S.stand], [0.35, ST.tea0], [0.75, ST.tea0], [1.05, ST.tea1], [1.45, ST.tea1], [1.7, ST.tea0], [2.4, ST.tea0]], extra: alive(1.2) },
  st_slide: { dur: 2.4, hold: true, sit: true, keys: [[0, S.ready], [0.16, ST.slide0], [0.34, ST.slide1], [0.75, ST.slide2], [2.4, ST.slide2]], extra: breathe(1.2) },
  st_fold: { dur: 2.4, hold: true, keys: [[0, S.stand], [0.3, ST.fold], [0.8, ST.foldNod], [1.0, ST.fold], [1.6, ST.fold], [1.78, ST.foldNod], [1.98, ST.fold], [2.4, ST.fold]], extra: alive(1.2) },
  st_wide: { dur: 2.4, hold: true, keys: [[0, S.stand], [0.35, ST.wide0], [0.7, ST.wide1], [2.4, ST.wide1]], extra: alive(1.2) },
  st_spin: { dur: 2.4, hold: true, keys: [[0, S.ready], [0.14, ST.spinT], [0.30, ST.spinB], [0.50, ST.spinC], [0.70, ST.spinD], [0.82, ST.spinE], [1.06, ST.spinF], [2.4, ST.spinF]], extra: alive(1.2) },
  st_zen: { dur: 2.4, hold: true, sit: true, keys: [[0, S.ready], [0.25, S.crouch], [0.65, ST.zen], [2.4, ST.zen]], extra: breathe(1.2) },
  st_stroll: { dur: 2.0, loop: true, upper: true, keys: [[0, ST.strollA], [1.0, ST.strollB], [2.0, ST.strollA]] },     // 산책의 윗몸: 팔을 늘어뜨리고 고개를 카메라 쪽으로 (다리는 걸음 섞임)
  mt_arms: { dur: 0.84, loop: true, keys: [[0, ST.arms0], [0.16, ST.arms1], [0.42, ST.arms2], [0.62, ST.arms3], [0.84, ST.arms0]] },
  mt_clap: { dur: 0.84, loop: true, keys: [[0, ST.clapO], [0.16, ST.clapX], [0.42, ST.clapO2], [0.58, ST.clapX], [0.84, ST.clapO]] },
  mt_hug: { dur: 1.6, hold: true, keys: [[0, ST.hug0], [0.24, ST.hug1], [0.46, ST.hug3], [0.66, ST.hug4], [0.86, ST.hug3], [1.06, ST.hug4], [1.26, ST.hug3], [1.6, ST.hug2]] },     // 안은 채 함께 두 번 뛴다
  mt_fist: { dur: 1.3, loop: true, mirror: true, keys: [[0, ST.fist0], [0.22, ST.fist1], [0.46, ST.fist2], [0.74, ST.fist0], [0.94, ST.fist1], [1.12, ST.fist2], [1.3, ST.fist0]] },
  mt_run: { dur: 1.0, loop: true, upper: true, keys: [[0, ST.runA], [0.5, ST.runB], [1.0, ST.runA]] },
};

// 환호의 크기 셋: 이름 뒤에 아무것도 없으면 보통, 2 = 팔을 높이 · 높이 뛴다, 3 = 팔을 낮게 · 낮게 뛴다. [위팔 앞뒤 도, 뛰는 높이의 배]
const AMP = { 2: [-9, 1.25], 3: [7, 0.8] };
/** 팔꿈치 · 머리는 몸보다 조금 늦게 따라온다 (초) */
const LAG = { forearmL: 0.05, forearmR: 0.05, head: 0.035 };
for (const n of ['mt_arms', 'mt_clap', 'mt_fist', 'mt_run', 'mt_hug']) { DEFS[n].mirror = true; if (DEFS[n].loop) DEFS[n].lag = LAG; }
for (const n of ['mt_arms', 'mt_clap', 'mt_fist']) for (const [a, [arm, up]] of Object.entries(AMP)) {
  const amp = ([t, p]) => { const q = addRot(addRot(p, 'armL', [arm, 0, 0]), 'armR', [arm, 0, 0]); if (q.dy > 0) q.dy *= up; return [t, q]; };
  DEFS[n + a] = { ...DEFS[n], keys: DEFS[n].keys.map(amp) };
}
for (const n of Object.keys(DEFS)) if (/^(st_|mt_)/.test(n)) DEFS[n].drag = true;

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
function plant(rig, times, rotAt, dyOf, def) {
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
  }
  return out;
}

addClips(DEFS, { keyed, dragHands, absOf, plant });
