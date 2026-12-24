// v2 fx — 효과 모음 (한 번 부르면 되는 프리셋). docs/v2/FX.md §6
// 약속: (x,y,z) = 효과가 나는 자리 — 타격은 맞은 점, 이동·마법은 쏘는 쪽의 발밑. (dx,dz) = 공격·바라보는 방향(단위 벡터).
//       pow = 세기 배율(기본 1). (tx,ty,tz) = 표적의 발밑 (마법). 단위 = 논리 px (영웅 키 ≈ 100).
// 프리셋은 소리 사건(fx.sfx 이름)과 손맛(fx.feel 호출)을 스스로 낸다. fx.feelOn = false 면 손맛은 내지 않는다.
// 명세(E·RB)는 모듈을 읽을 때 한 번 만들고, 실행 중에는 숫자만 넘긴다 → 프레임당 할당 0.
import { E, RB, Q, MESH, MODE } from './engine.js';
import { SPR, DECAL } from './sprites.js';
import { RG } from './worldrings.js';

const rnd = Math.random, PI = Math.PI;

// ───────────── 입자 명세 ─────────────
const S = {
  // 타격
  cutL: E({ sprite: SPR.STREAK, spread: 0, speed: 2, stretch: 2500, size: 14, grow: 1.25, life: 0.11, c0: [3, 3, 3, 1], c1: [1.2, 1.8, 3, 0], pri: 1, min: 1 }),   // 베인 선: 길이 = 두께 × 11 (늘이기로 만든다)
  cutH: E({ sprite: SPR.STREAK, spread: 0, speed: 2, stretch: 2700, size: 20, grow: 1.3, life: 0.14, c0: [3.4, 3.2, 3, 1], c1: [2.2, 1.2, 0.5, 0], pri: 1, min: 1 }),
  cutF: E({ sprite: SPR.STREAK, spread: 0, speed: 2, stretch: 2900, size: 27, grow: 1.3, life: 0.2, c0: [4, 3.8, 3.4, 1], c1: [3, 0.8, 0.3, 0], pri: 1, min: 1 }),
  // FX (2026-12-22): the same cuts IN FRONT of the body for the first two or three frames only (the effect clock runs at 0.3 in a hit-stop: 0.02 s = 4 ticks, the light halves by the third);
  // the long-lived line lies behind the body (back(), FX.md 17.8)
  cutLf: E({ sprite: SPR.STREAK, spread: 0, speed: 2, stretch: 2500, size: 14, grow: 1.05, life: 0.017, c0: [3, 3, 3, 1], c1: [1.2, 1.8, 3, 0], pri: 1, min: 1 }),
  cutHf: E({ sprite: SPR.STREAK, spread: 0, speed: 2, stretch: 2700, size: 20, grow: 1.05, life: 0.018, c0: [3.4, 3.2, 3, 1], c1: [2.2, 1.2, 0.5, 0], pri: 1, min: 1 }),
  cutFf: E({ sprite: SPR.STREAK, spread: 0, speed: 2, stretch: 2900, size: 27, grow: 1.05, life: 0.02, c0: [4, 3.8, 3.4, 1], c1: [3, 0.8, 0.3, 0], pri: 1, min: 1 }),
  flashL: E({ floor: 3, sprite: SPR.GLOW, size: 46, grow: 1.6, life: 0.08, c0: [1.5, 1.4, 1.3, 0.6], c1: [1.2, 0.8, 0.4, 0], pri: 1, min: 1 }),
  flashH: E({ floor: 3, sprite: SPR.GLOW, size: 66, grow: 1.6, life: 0.11, c0: [1.6, 1.4, 1.2, 0.7], c1: [1.6, 0.7, 0.25, 0], pri: 1, min: 1 }),
  flashF: E({ floor: 3, sprite: SPR.GLOW, size: 104, grow: 1.5, life: 0.16, c0: [1.7, 1.4, 1.1, 0.6], c1: [2, 0.5, 0.2, 0], pri: 1, min: 1 }),
  spark: E({ sprite: SPR.STREAK, stretch: 2.4, n: 9, spread: 0.7, speed: [260, 680], grav: 1100, drag: 1.4, life: [0.16, 0.36], size: [9, 15], grow: 0.5, c0: [3, 2.2, 1.1, 1], c1: [2, 0.5, 0.1, 0], cv: 0.3, floor: 2 }),
  star: E({ floor: 3, sprite: SPR.STAR, size: 72, grow: 1.5, life: 0.15, spin: [-3, 3], c0: [2.2, 2.2, 2.2, 0.9], c1: [1.8, 1.4, 0.7, 0], pri: 1, min: 1 }),
  starBig: E({ floor: 3, sprite: SPR.STAR, size: 124, grow: 1.5, life: 0.2, spin: [-2, 2], c0: [2.4, 2.3, 2, 0.9], c1: [2.4, 1.6, 0.5, 0], pri: 1, min: 1 }),
  starGuard: E({ floor: 3, sprite: SPR.STAR, size: 88, grow: 1.45, life: 0.16, spin: [-2, 2], c0: [1.7, 2.2, 2.5, 0.9], c1: [0.6, 1.2, 2.2, 0], pri: 1, min: 1 }),   // MEND2: a deflect is cold light on iron
  chip: E({ sprite: SPR.SHARD, add: 0, n: 8, spread: 1.0, speed: [140, 400], vy: [140, 340], grav: 1500, drag: 0.4, life: [0.55, 0.95], size: [7, 13], spin: [-14, 14], c0: [0.6, 0.6, 0.66, 1], c1: [0.42, 0.42, 0.48, 1], cv: 0.3, floor: 2 }),
  puff: E({ sprite: SPR.DUST, add: 0, n: 4, shape: 2, rad: 6, speed: [40, 120], vy: [10, 55], drag: 3, life: [0.35, 0.6], size: [28, 46], grow: 2, c0: [0.62, 0.6, 0.67, 0.4], c1: [0.5, 0.5, 0.57, 0], fadeIn: 0.1 }),
  pierce: E({ sprite: SPR.STREAK, stretch: 7, spread: 0, speed: 1200, drag: 7, life: 0.15, size: 28, c0: [3, 3, 3, 1], c1: [1.2, 2, 3, 0], pri: 1, min: 1 }),
  pierceSpark: E({ sprite: SPR.STREAK, stretch: 3, n: 7, spread: 0.22, speed: [400, 900], drag: 3, life: [0.12, 0.26], size: [8, 13], grow: 0.5, c0: [2.6, 2.8, 3, 1], c1: [0.8, 1.4, 2.6, 0] }),
  gold: E({ sprite: SPR.STREAK, stretch: 2.6, n: 16, shape: 1, speed: [300, 760], grav: 800, drag: 1.6, life: [0.2, 0.45], size: [10, 16], grow: 0.5, c0: [3.4, 2.6, 0.9, 1], c1: [2.4, 0.9, 0.1, 0], floor: 2 }),
  guard: E({ sprite: SPR.STREAK, stretch: 2.6, n: 12, spread: 1.15, speed: [380, 860], grav: 500, drag: 2.2, life: [0.14, 0.32], size: [9, 15], grow: 0.5, c0: [2, 3, 3.6, 1], c1: [0.3, 1, 2.6, 0], floor: 2 }),
  blood: E({ sprite: SPR.DROP, stretch: 1.4, add: 0, n: 6, spread: 0.55, speed: [180, 420], vy: [40, 160], grav: 1300, drag: 0.6, life: [0.4, 0.7], size: [8, 14], c0: [0.8, 0.05, 0.1, 1], c1: [0.4, 0, 0.04, 0.8], floor: 1 }),
  // 이동
  dashDust: E({ sprite: SPR.DUST, add: 0, n: 6, spread: 0.55, speed: [60, 170], vy: [10, 60], drag: 3.5, life: [0.3, 0.5], size: [30, 46], grow: 1.9, c0: [0.66, 0.64, 0.72, 0.38], c1: [0.5, 0.5, 0.58, 0], fadeIn: 0.1 }),
  speedLine: E({ sprite: SPR.STREAK, stretch: 5, n: 6, spread: 0.1, speed: [520, 860], drag: 5, life: [0.14, 0.24], size: [8, 12], c0: [1.4, 1.9, 2.6, 0.75], c1: [0.5, 0.9, 1.8, 0], jit: 30 }),
  landDust: E({ sprite: SPR.DUST, add: 0, n: 10, shape: 2, rad: 14, speed: [90, 210], vy: [15, 60], drag: 4, life: [0.35, 0.62], size: [32, 52], grow: 2.1, c0: [0.66, 0.64, 0.71, 0.42], c1: [0.5, 0.5, 0.57, 0], fadeIn: 0.08 }),
  pebble: E({ sprite: SPR.SHARD, add: 0, n: 4, shape: 2, rad: 10, speed: [60, 170], vy: [150, 280], grav: 1400, life: [0.4, 0.62], size: [4, 7], spin: [-12, 12], c0: [0.52, 0.52, 0.58, 1], c1: [0.4, 0.4, 0.45, 1], floor: 2 }),
  ironGrey: E({ sprite: SPR.STREAK, add: 0.35, stretch: 2, n: 6, spread: 0.7, speed: [180, 460], vy: [40, 190], grav: 1100, drag: 1.2, life: [0.24, 0.42], size: [10, 15], grow: 0.6, c0: [1.3, 1.34, 1.46, 1], c1: [0.36, 0.37, 0.42, 0], floor: 2, pri: 1, min: 6 }),   // PIECE 4
  ironSoot: E({ sprite: SPR.DUST, add: 0, n: 4, spread: 0.9, speed: [24, 80], drag: 3, life: [0.34, 0.55], size: [16, 28], grow: 1.8, c0: [0.24, 0.23, 0.24, 0.6], c1: [0.13, 0.12, 0.13, 0], fadeIn: 0.05, min: 2 }),
  stepDust: E({ sprite: SPR.DUST, add: 0, n: 3, shape: 2, rad: 4, speed: [20, 55], vy: [10, 34], drag: 3, life: [0.28, 0.45], size: [18, 28], grow: 1.9, c0: [0.7, 0.68, 0.75, 0.5], c1: [0.5, 0.5, 0.57, 0], fadeIn: 0.15, min: 1 }),
  jumpPuff: E({ sprite: SPR.DUST, add: 0, n: 6, shape: 2, rad: 8, speed: [50, 130], vy: [5, 30], drag: 4, life: [0.3, 0.48], size: [24, 36], grow: 1.9, c0: [0.7, 0.68, 0.75, 0.5], c1: [0.5, 0.5, 0.57, 0], fadeIn: 0.1 }),
  // 적
  bone: E({ sprite: SPR.BONE, add: 0, n: 14, shape: 1, speed: [140, 380], vy: [200, 400], grav: 1500, drag: 0.3, life: [0.75, 1.15], size: [13, 22], spin: [-14, 14], c0: [0.95, 0.9, 0.8, 1], c1: [0.72, 0.68, 0.6, 1], cv: 0.25, floor: 2, pri: 1 }),
  boneDust: E({ sprite: SPR.SMOKE, add: 0, n: 6, shape: 1, speed: [30, 100], vy: [20, 70], drag: 2.5, life: [0.5, 0.85], size: [44, 68], grow: 1.8, c0: [0.8, 0.78, 0.86, 0.42], c1: [0.6, 0.6, 0.7, 0], fadeIn: 0.08 }),
  ash: E({ sprite: SPR.FLAKE, add: 0, shape: 3, rad: 24, h: [0, 105], speed: [40, 120], drag: 0.8, grav: -60, life: [0.7, 1.25], size: [5, 10], spin: [-6, 6], c0: [0.2, 0.19, 0.22, 0.95], c1: [0.08, 0.08, 0.1, 0] }),
  ashEmber: E({ sprite: SPR.EMBER, shape: 3, rad: 24, h: [0, 105], speed: [50, 150], grav: -80, drag: 1, life: [0.5, 0.95], size: [5, 9], c0: [3, 1.3, 0.3, 1], c1: [1.8, 0.3, 0.05, 0] }),
  ashSmoke: E({ sprite: SPR.SMOKE, add: 0, shape: 3, rad: 18, h: [10, 90], speed: [25, 70], drag: 1, life: [0.8, 1.25], size: [42, 62], grow: 1.7, c0: [0.13, 0.11, 0.15, 0.42], c1: [0.2, 0.18, 0.24, 0], fadeIn: 0.15 }),
  hurt: E({ sprite: SPR.STREAK, stretch: 2, n: 4, spread: 0.8, speed: [200, 420], grav: 900, drag: 2, life: [0.12, 0.24], size: [7, 11], c0: [3, 2.8, 2.4, 1], c1: [1.6, 0.6, 0.2, 0] }),
  breath: E({ sprite: SPR.FLAME, spread: 0.3, speed: [300, 560], vy: [0, 40], drag: 1.6, life: [0.3, 0.5], size: [30, 46], grow: 2.2, c0: [1.7, 0.75, 0.18, 0.55], c1: [0.9, 0.12, 0.02, 0] }),
  // 줍기
  sparkleG: E({ sprite: SPR.STAR, n: 10, shape: 3, rad: 18, h: [0, 30], speed: [90, 220], drag: 2, life: [0.4, 0.75], size: [10, 19], spin: [-4, 4], c0: [3.2, 2.5, 0.8, 1], c1: [2.2, 1.2, 0.2, 0] }),
  sparkleH: E({ sprite: SPR.STAR, n: 10, shape: 3, rad: 18, h: [0, 30], speed: [90, 220], drag: 2, life: [0.4, 0.75], size: [10, 19], spin: [-4, 4], c0: [1, 3.2, 1.2, 1], c1: [0.2, 2, 0.5, 0] }),
  sparkleM: E({ sprite: SPR.STAR, n: 10, shape: 3, rad: 18, h: [0, 30], speed: [90, 220], drag: 2, life: [0.4, 0.75], size: [10, 19], spin: [-4, 4], c0: [1, 2, 3.6, 1], c1: [0.2, 0.7, 2.6, 0] }),
  // 불
  flame: E({ sprite: SPR.FLAME, shape: 1, speed: [10, 55], vy: [30, 95], drag: 1.5, grav: -120, life: [0.22, 0.42], size: [28, 42], grow: 0.35, spin: [-2, 2], c0: [1.7, 0.75, 0.18, 0.6], c1: [0.9, 0.12, 0.02, 0], jit: 5, rot: 0 }),
  flameBurst: E({ sprite: SPR.FLAME, n: 14, shape: 1, speed: [120, 400], vy: [40, 170], drag: 3.2, grav: -150, life: [0.35, 0.62], size: [46, 74], grow: 1.5, spin: [-2, 2], c0: [1.8, 0.8, 0.2, 0.62], c1: [0.9, 0.1, 0.02, 0] }),
  ember: E({ sprite: SPR.EMBER, n: 12, shape: 1, speed: [150, 440], vy: [100, 320], grav: 600, drag: 1.2, life: [0.5, 1.05], size: [5, 9], c0: [3.4, 1.7, 0.4, 1], c1: [1.8, 0.3, 0.05, 0], floor: 2 }),
  fireSmoke: E({ sprite: SPR.SMOKE, add: 0, n: 5, shape: 1, speed: [30, 95], vy: [60, 150], drag: 1.5, life: [0.7, 1.15], size: [52, 84], grow: 2, c0: [0.1, 0.08, 0.08, 0.5], c1: [0.2, 0.18, 0.18, 0], fadeIn: 0.15 }),
  flameCol: E({ sprite: SPR.FLAME, n: 20, shape: 3, rad: 40, h: [0, 70], speed: [380, 720], drag: 1.2, life: [0.35, 0.62], size: [52, 84], grow: 0.4, c0: [1.7, 0.75, 0.18, 0.5], c1: [0.9, 0.12, 0.02, 0], rot: 0 }),
  gatherFire: E({ sprite: SPR.EMBER, n: 10, shape: 4, rad: 74, life: [0.2, 0.3], size: [6, 10], c0: [3, 1.4, 0.3, 0], c1: [3.4, 2.2, 0.8, 1] }),
  rock: E({ sprite: SPR.SHARD, add: 0, n: 16, shape: 1, speed: [200, 520], vy: [220, 520], grav: 1500, drag: 0.3, life: [0.7, 1.2], size: [9, 18], spin: [-12, 12], c0: [0.4, 0.3, 0.26, 1], c1: [0.28, 0.24, 0.24, 1], floor: 2 }),
  // 얼음
  snow: E({ sprite: SPR.SNOW, shape: 1, speed: [20, 85], drag: 2, life: [0.3, 0.58], size: [8, 15], spin: [-3, 3], c0: [1.8, 2.7, 3.4, 0.9], c1: [0.6, 1.3, 2.6, 0] }),
  iceChip: E({ sprite: SPR.SHARD, add: 0.55, n: 12, shape: 1, speed: [160, 440], vy: [120, 320], grav: 1300, drag: 0.5, life: [0.5, 0.95], size: [8, 16], spin: [-12, 12], c0: [1.6, 2.3, 2.9, 1], c1: [0.8, 1.5, 2.4, 0.6], floor: 2 }),
  mist: E({ sprite: SPR.SMOKE, add: 0.3, n: 5, shape: 2, rad: 10, speed: [40, 130], drag: 2.5, life: [0.6, 1.05], size: [52, 84], grow: 1.8, c0: [0.7, 0.92, 1.15, 0.36], c1: [0.5, 0.8, 1.05, 0], fadeIn: 0.12 }),
  snowRing: E({ sprite: SPR.SNOW, n: 24, shape: 2, rad: 30, speed: [300, 540], vy: [20, 130], drag: 2.8, life: [0.45, 0.78], size: [10, 19], spin: [-4, 4], c0: [1.9, 2.8, 3.6, 1], c1: [0.6, 1.3, 2.6, 0] }),
  gatherIce: E({ sprite: SPR.SNOW, n: 10, shape: 4, rad: 74, life: [0.2, 0.3], size: [8, 13], c0: [1.4, 2.4, 3.2, 0], c1: [2.4, 3.2, 3.8, 1] }),
  // 번개
  zap: E({ sprite: SPR.STREAK, stretch: 2.6, n: 8, shape: 1, speed: [250, 680], drag: 4, life: [0.1, 0.23], size: [8, 13], c0: [2.6, 3, 3.8, 1], c1: [0.5, 0.6, 2.8, 0] }),
  zapGround: E({ sprite: SPR.STREAK, stretch: 2.2, n: 16, shape: 2, rad: 8, speed: [300, 640], vy: [60, 280], grav: 900, drag: 2, life: [0.2, 0.42], size: [8, 13], c0: [2.6, 3, 3.8, 1], c1: [0.5, 0.6, 2.8, 0], floor: 2 }),
  crackle: E({ sprite: SPR.STAR, shape: 3, rad: 74, h: [0, 30], speed: [0, 40], life: [0.07, 0.15], size: [12, 26], c0: [2.2, 2.6, 3.8, 1], c1: [0.8, 1, 3, 0] }),
  gatherZap: E({ sprite: SPR.CORE, n: 10, shape: 4, rad: 74, life: [0.16, 0.24], size: [6, 10], c0: [1.6, 2, 3.6, 0], c1: [3, 3.2, 4, 1] }),
  // 성
  mote: E({ sprite: SPR.CORE, shape: 3, rad: 58, h: [0, 40], speed: [130, 340], drag: 0.8, life: [0.6, 1.15], size: [6, 11], c0: [3.4, 2.7, 1.1, 1], c1: [2.2, 1.3, 0.3, 0] }),
  holyStar: E({ sprite: SPR.STAR, shape: 3, rad: 52, h: [20, 170], speed: [20, 85], life: [0.4, 0.85], size: [14, 28], spin: [-2, 2], c0: [2.2, 1.9, 1, 0.9], c1: [2.2, 1.5, 0.4, 0] }),
  waveMote: E({ sprite: SPR.CORE, n: 20, spread: 0.62, speed: [300, 560], vy: [20, 95], drag: 2.2, life: [0.4, 0.72], size: [6, 12], c0: [3.4, 2.7, 1.1, 1], c1: [2.2, 1.2, 0.3, 0] }),
  gatherHoly: E({ sprite: SPR.CORE, n: 10, shape: 4, rad: 74, life: [0.2, 0.3], size: [6, 10], c0: [3, 2.2, 0.8, 0], c1: [3.6, 3.2, 1.8, 1] }),
  // 피 · 그림자
  bloodTrail: E({ sprite: SPR.DROP, stretch: 1.2, add: 0, shape: 1, speed: [20, 85], grav: 700, life: [0.3, 0.52], size: [8, 13], c0: [0.8, 0.04, 0.09, 1], c1: [0.36, 0, 0.03, 0.7], floor: 1 }),
  bloodBurst: E({ sprite: SPR.DROP, stretch: 1.6, add: 0, n: 16, shape: 1, speed: [180, 480], vy: [80, 280], grav: 1300, drag: 0.6, life: [0.5, 0.9], size: [9, 17], c0: [0.9, 0.05, 0.1, 1], c1: [0.4, 0, 0.04, 0.8], floor: 1 }),
  bloodGlow: E({ sprite: SPR.GLOW, size: 110, grow: 1.4, life: 0.2, c0: [1.6, 0.12, 0.16, 0.7], c1: [1, 0, 0.05, 0], pri: 1, min: 1 }),
  darkMist: E({ sprite: SPR.SMOKE, add: 0, n: 6, shape: 1, speed: [40, 140], vy: [10, 75], drag: 2.4, life: [0.6, 1.05], size: [52, 84], grow: 1.8, c0: [0.13, 0.02, 0.11, 0.55], c1: [0.2, 0.03, 0.22, 0], fadeIn: 0.1 }),
  shadowSpark: E({ sprite: SPR.STREAK, stretch: 2.4, n: 10, spread: 0.85, speed: [250, 640], drag: 3, life: [0.15, 0.32], size: [8, 13], c0: [2.2, 0.8, 3.4, 1], c1: [0.8, 0.1, 2.2, 0] }),
  gatherBlood: E({ sprite: SPR.DROP, stretch: 1.5, n: 10, shape: 4, rad: 74, life: [0.22, 0.32], size: [7, 11], c0: [2, 0.1, 0.15, 0], c1: [3, 0.3, 0.3, 1] }),
  // 궁극기
  ultGather: E({ sprite: SPR.CORE, n: 44, shape: 4, rad: 330, life: [0.45, 0.62], size: [7, 14], c0: [3, 0.3, 0.3, 0], c1: [3.6, 1.6, 0.7, 1], pri: 1 }),
  emberRain: E({ sprite: SPR.EMBER, n: 60, shape: 3, rad: 430, h: [160, 520], speed: [-300, -130], drag: 0.4, life: [0.9, 1.6], size: [6, 12], c0: [3.4, 1.1, 0.3, 1], c1: [1.8, 0.2, 0.1, 0] }),
  ultSpark: E({ sprite: SPR.STREAK, stretch: 3, n: 40, shape: 2, rad: 20, speed: [500, 1100], vy: [40, 420], grav: 700, drag: 1.6, life: [0.3, 0.7], size: [10, 18], grow: 0.5, c0: [3.6, 2.4, 1.2, 1], c1: [2.6, 0.3, 0.2, 0], floor: 2 }),
};

// ───────────── 띠 명세 ─────────────
export const TRAIL = {
  blade: RB({ mode: 0, life: 0.17, col: [0.9, 1.3, 2, 0.95] }),          // 칼 궤적 (fx.ribbons.start(TRAIL.blade) → push(날 밑동, 날 끝) → end)
  bladeHeavy: RB({ mode: 0, life: 0.24, col: [2.2, 1.3, 0.6, 1] }),
  fire: RB({ mode: 1, life: 0.2, width: 30, col: [2.6, 1, 0.2, 0.9] }),
  ice: RB({ mode: 1, life: 0.18, width: 16, col: [1, 1.9, 2.8, 0.9] }),
  blood: RB({ mode: 1, life: 0.3, width: 24, col: [1.6, 0.06, 0.12, 0.9] }),
  meteor: RB({ mode: 1, life: 0.3, width: 70, col: [2.8, 1, 0.2, 0.9] }),
  bolt: RB({ mode: 2, life: 0.17, width: 15, col: [1.2, 1.5, 3.2, 1], segs: 10, jitter: 22, regen: 0.04 }),
  boltThin: RB({ mode: 2, life: 0.13, width: 8, col: [1.4, 1.2, 3, 0.8], segs: 8, jitter: 34, regen: 0.035 }),
  boltBig: RB({ mode: 2, life: 0.24, width: 34, col: [1.3, 1.5, 3.2, 1], segs: 14, jitter: 46, regen: 0.04 }),
  boltRed: RB({ mode: 2, life: 0.22, width: 16, col: [3, 0.5, 0.4, 1], segs: 9, jitter: 30, regen: 0.04 }),
};

// ───────────── 색 ─────────────
const C = {
  white: [1, 1, 1, 1], warm: [1, 0.72, 0.4], steel: [1.1, 1.5, 2.2, 1], steelDk: [0.3, 0.55, 1.2, 1], heavy: [2.4, 1.5, 0.7, 1], heavyDk: [1.4, 0.4, 0.1, 1],
  ringW: [1.6, 1.5, 1.4, 0.9], ringIron: [0.42, 0.44, 0.52, 0.6], ringHit: [1.5, 1.25, 0.95, 0.6], ringGold: [2.2, 1.6, 0.5, 0.9], ringCyan: [0.6, 1.6, 2.2, 0.9], ringTurn: [0.42, 1.0, 1.4, 0.55], ringRed: [2.2, 0.25, 0.2, 0.9], ringViolet: [1.2, 0.9, 2.6, 0.9], ringDust: [0.7, 0.7, 0.78, 0.45],
  scorch: [0.02, 0.015, 0.015, 0.75], bloodSplat: [0.22, 0.0, 0.02, 0.8], crackDk: [0.01, 0.01, 0.012, 0.85], dustDecal: [0.5, 0.48, 0.52, 0.22], shadow: [0, 0, 0, 0.5],
  fire: [1.6, 0.6, 0.12, 1], fireA: [3.2, 1.7, 0.45, 1], fireB: [1.7, 0.28, 0.03, 1], fireL: [1, 0.5, 0.18],
  ice: [0.5, 1.3, 1.9, 1], iceA: [1.8, 2.6, 3.2, 0.92], iceB: [0.25, 0.6, 0.95, 1], iceL: [0.4, 0.75, 1],
  zap: [1.0, 0.55, 2.3, 1], zapA: [2.6, 2.8, 3.6, 1], zapB: [0.5, 0.5, 2.4, 1], zapL: [0.6, 0.7, 1],
  holy: [1.8, 1.3, 0.45, 1], holyA: [3.4, 3, 1.9, 1], holyB: [2, 1.2, 0.3, 1], holyL: [1, 0.82, 0.45],
  blood: [1.7, 0.1, 0.14, 1], bloodA: [3, 0.4, 0.4, 1], bloodB: [0.9, 0, 0.05, 1], bloodL: [1, 0.12, 0.14],
  shadow2: [1.1, 0.3, 1.9, 1], shadowA: [2.4, 0.7, 3.2, 1], shadowB: [0.18, 0.02, 0.3, 1], shadowL: [0.6, 0.2, 1],
  rockA: [3, 1.2, 0.3, 1], rockB: [0.34, 0.2, 0.16, 1], bellA: [3.2, 2.6, 1.2, 0.9], bellB: [1.6, 0.9, 0.2, 0.9],
  fireG: [1.5, 0.6, 0.15, 0.85], bloodG: [1.4, 0.1, 0.14, 0.85],
  pickGlow: [[1.2, 0.9, 0.3, 0.6], [0.3, 1.1, 0.4, 0.6], [0.3, 0.7, 1.3, 0.6]], ringBig: [1.5, 1.4, 1.3, 0.42], ringBigRed: [2, 0.25, 0.2, 0.5], ringBigGold: [2, 1.5, 0.5, 0.5],
  danger: [2.2, 0.32, 0.14, 1], shieldA: [0.9, 1.7, 2.4, 0.5], shieldB: [0.15, 0.45, 1.2, 0.5],
  pickG: [2.2, 1.7, 0.5, 0.9], pickH: [0.6, 2.2, 0.8, 0.9], pickM: [0.6, 1.3, 2.4, 0.9],
};
const FAM = {
  fire: { tele: C.fire, rune: DECAL.HOLY, gather: S.gatherFire, light: C.fireL, name: 'fire' },
  ice: { tele: C.ice, rune: DECAL.HOLY, gather: S.gatherIce, light: C.iceL, name: 'ice' },
  zap: { tele: C.zap, rune: DECAL.HOLY, gather: S.gatherZap, light: C.zapL, name: 'lightning' },
  holy: { tele: C.holy, rune: DECAL.BELL, gather: S.gatherHoly, light: C.holyL, name: 'holy' },
  blood: { tele: C.blood, rune: DECAL.BLOOD, gather: S.gatherBlood, light: C.bloodL, name: 'blood' },
  shadow: { tele: C.shadow2, rune: DECAL.BLOOD, gather: S.gatherBlood, light: C.shadowL, name: 'shadow' },
};

// ───────────── 작은 도우미 ─────────────
const gRing = (fx, x, y, z, r, life, col) => fx.quads.ground(Q.RING, x, y, z, r, r, 0, life, col, 0.14, 1, 0, 0, 1, 0, 0, 0.02);
const bRing = (fx, x, y, z, r, life, col) => fx.quads.billboard(Q.RING, x, y, z, r, life, col, 0.22, 1, 0.01);
const scorch = (fx, x, y, z, r, life, col, ember) => fx.quads.ground(Q.SCORCH, x, y, z, r, r, rnd() * 6.28, life, col, 0.75, 1, 0, rnd() * 9, 0, 0, ember, 0.04);
const crack = (fx, x, y, z, r, life, col, add) => fx.quads.ground(Q.CRACK, x, y, z, r, r, rnd() * 6.28, life, col, 0.55, 1, 0, DECAL.CRACK, add, 0, 0, 0.03);
const rune = (fx, x, y, z, r, life, col, cell, spin) => fx.quads.ground(Q.RUNE, x, y, z, r, r, 0, life, col, 0.55, 1, 0, cell, 1, spin, 0, 0.1);
const teleCircle = (fx, x, y, z, r, fill, hold, col) => fx.quads.ground(Q.CIRCLE, x, y, z, r, r, 0, fill + hold, col, 1, 1, fill, 0, 1, 0, 0, 0.08);
const teleLine = (fx, x, y, z, tx, tz, halfW, fill, hold, col) => { const dx = tx - x, dz = tz - z, len = Math.hypot(dx, dz) || 1; return fx.quads.ground(Q.LINE, (x + tx) * 0.5, y, (z + tz) * 0.5, len * 0.5, halfW, Math.atan2(dz, dx), fill + hold, col, 1, 1, fill, 0, 1, 0, 0, 0.06); };
const teleSector = (fx, x, y, z, dx, dz, r, arc, fill, hold, col) => fx.quads.ground(Q.SECTOR, x, y, z, r, r, Math.atan2(dz, dx), fill + hold, col, 1, 1, fill, 0, 1, 0, arc, 0.06);
function feel(fx, stop, kick, trauma, dx, dz) { if (!fx.feelOn) return; const F = fx.feel; if (stop > 0) F.hitStop(stop); if (kick > 0) F.kick(dx, 0, dz, kick); if (trauma > 0) fx.trauma(trauma, dx, 0, dz); }
function castFx(fx, f, x, y, z, r, life) {
  rune(fx, x, y, z, r, life, f.tele, f.rune, 1.6);
  fx.particles.emit(f.gather, x, y + 62, z, 0, 1, 0, 1, y);
  fx.light(x, y + 60, z, 230, f.light, 0.9, life, 0.2, 0);
}
// 베기 메시의 기준틀: X = 앞, 법선을 앞 축 둘레로 roll 만큼 눕힌다 (roll 0 = 수평 베기, ±π/2 = 세로 베기 — 카메라를 본다)
function slash(fx, x, y, z, dx, dz, roll, size, life, colA, colB, start) {
  const s = Math.sin(roll), c = Math.cos(roll);
  return fx.meshes.spawn(MESH.CRESCENT, MODE.SLASH, x, y, z, dx, 0, dz, -dz * s, c, dx * s, size, size, size, life, colA, colB, 1, start);
}
// 날아가는 것 한 걸음: s.(x,y,z) 를 s.(tx,ty,tz) 로 speed 만큼. 닿으면 true. 손잡이 h0 띠 · h1 빛 덩이 · h2 빛 · h3 메시가 따라간다
function fly(fx, s, dt, speed) {
  const dx = s.tx - s.x, dy = s.ty - s.y, dz = s.tz - s.z, d = Math.hypot(dx, dy, dz), st = speed * dt;
  let hit = false;
  if (d <= st) { s.x = s.tx; s.y = s.ty; s.z = s.tz; hit = true; } else { const k = st / d; s.x += dx * k; s.y += dy * k; s.z += dz * k; }
  if (s.h0 >= 0) fx.ribbons.push(s.h0, s.x, s.y, s.z, 0, 0, 0);
  if (s.h1 >= 0) fx.quads.move(s.h1, s.x, s.y, s.z);
  if (s.h2 >= 0) fx.lights.move(s.h2, s.x, s.y, s.z);
  if (s.h3 >= 0) fx.meshes.move(s.h3, s.x, s.y, s.z);
  return hit;
}
function flyEnd(fx, s) { if (s.h0 >= 0) fx.ribbons.end(s.h0); if (s.h1 >= 0) fx.quads.kill(s.h1); if (s.h2 >= 0) fx.lights.kill(s.h2); if (s.h3 >= 0) fx.meshes.kill(s.h3); s.h0 = s.h1 = s.h2 = s.h3 = -1; }

// ───────────── 시퀀스 풀 (시전 → 날아감 → 터짐 같은 여러 박자 효과) ─────────────
class Seq { constructor() { this.on = false; this.kind = 0; this.src = 0; this.ph = 0; this.n = 0; this.t = 0.5; this.x = 0.5; this.y = 0.5; this.z = 0.5; this.tx = 0.5; this.ty = 0.5; this.tz = 0.5; this.dx = 0.5; this.dz = 0.5; this.pow = 0.5; this.a = 0.5; this.b = 0.5; this.gy = 0.5; this.h0 = -1; this.h1 = -1; this.h2 = -1; this.h3 = -1; this.i = 0; } }
const STEP = [];
export class Seqs {
  constructor(max) { this.max = max; this.cap = max; this.list = []; for (let i = 0; i < max; i++) this.list.push(new Seq()); this.live = 0; this.fr = new Float64Array(4); this.chain = new Float32Array(max * 12); this.src = 0; }   // src (FX3): the source tag of the preset that asks now - a sequence keeps it for its later beats (fx.source)
  get dt() { return this.fr[3]; }
  reset(cap) { this.cap = Math.min(this.max, cap); for (let i = 0; i < this.max; i++) this.list[i].on = false; this.live = 0; }
  get(kind, x, y, z, dx, dz, pow, tx, ty, tz) {
    for (let i = 0; i < this.cap; i++) { const s = this.list[i]; if (s.on) continue;
      s.on = true; s.kind = kind; s.src = this.src; s.ph = 0; s.n = 0; s.t = 0; s.x = x; s.y = y; s.z = z; s.gy = y; s.dx = dx; s.dz = dz; s.pow = pow; s.tx = tx; s.ty = ty; s.tz = tz; s.a = 0; s.b = 0; s.h0 = s.h1 = s.h2 = s.h3 = -1; s.i = i; return s; }
    return null;
  }
  update(fx) { let n = 0, cur = 0; const dt = this.dt; for (let i = 0; i < this.cap; i++) { const s = this.list[i]; if (!s.on) continue; if (s.src !== cur) { cur = s.src; fx.source(cur); } s.t += dt; if (STEP[s.kind](fx, s)) s.on = false; else n++; } if (cur !== 0) fx.source(0); this.live = n; }
}
const K = { BREATH: 15, FIREBOLT: 0, FIREPILLAR: 1, METEOR: 2, ICELANCE: 3, ICENOVA: 4, CHAIN: 5, STRIKE: 6, HOLYPILLAR: 7, HOLYWAVE: 8, BELL: 9, BLOODORB: 10, CLAWS: 11, ULT: 12, ASH: 13, COMBO: 14 };

// ═════════════ 타격 ═════════════
// 베인 선: 카메라 평면에서 ang 방향으로 누운 가는 빛줄기
function cut(fx, spec, x, y, z, ang) { const Cm = fx.cam, c = Math.cos(ang), s = Math.sin(ang); fx.particles.emit(spec, x, y, z, Cm.right[0] * c + Cm.up[0] * s, Cm.right[1] * c + Cm.up[1] * s, Cm.right[2] * c + Cm.up[2] * s, 1, 0); }
function sparkDir(fx, spec, x, y, z, dx, dz, up, k) { const l = 1 / Math.hypot(dx, up, dz); fx.particles.emit(spec, x, y, z, dx * l, up * l, dz * l, k, fx.groundY); }
// FX (2026-12-22, docs/v2/FX.md 17.8): A HIT'S LIGHT STANDS BEHIND WHO WAS STRUCK. The glow, the star and the ring of a blow lie BACK px further from the camera than the contact point: the body
// is drawn over them (depth test) and stands out against the light; the cut and the sparks stay in front, at the contact point. BH = [x, y, z] of that place (one buffer, nothing allocated).
// MEND2 (2026-12-23): the shift goes along the LINE OF SIGHT, down with it: on the picture ring, star and sparks have one middle, the place where the whip touches him. (Along the floor, 96 px
// away, the ring climbed the tilted picture and hung over his head.) What comes near the floor fades out before it (quads.soft, floor: 3 of a particle).
const BH = new Float32Array(3), BACK = 46;
function back(fx, x, y, z) { const F = fx.cam.fwd, d = y - fx.groundY - 12, b = F[1] < -0.01 && d + F[1] * BACK < 0 ? Math.max(0, -d / F[1]) : BACK; BH[0] = x + F[0] * b; BH[1] = y + F[1] * b; BH[2] = z + F[2] * b; }
// MEND2: ONE BLOW LEADS. Several bodies struck within one tick (a wide blow, a deflect in a group): only the strongest wears the star, the ring and the light; every other body gets its cut, a small glow
// and its sparks. LD = [when the leading blow fell, its rank], LH = its ring and its light (put out when a stronger one comes in the same tick; its pool on the floor goes by itself, index.js light()).
const LD = new Float64Array([-9, 0]), LH = new Int32Array([-1, -1]);
function lead(fx, rank) { const t = fx.fr[0], d = t - LD[0]; if (d >= 0 && d < 0.03) { if (rank <= LD[1]) return false; fx.quads.kill(LH[0]); fx.lights.kill(LH[1]); } LD[0] = t; LD[1] = rank; LH[0] = LH[1] = -1; return true; }
/** a shot that breaks (game/magic.js shotImpact) asks here for its ring: none beside a blow of the same moment, and a blow that falls after it in the same moment puts it out */
export function shotRing(fx, x, y, z, r, life, col, gy) { if (!lead(fx, 0.5)) return false; LH[0] = fx.quads.soft(bRing(fx, x, y, z, r, life, col), gy); return true; }
function hitRing(fx, r, life, col) { LH[0] = fx.quads.soft(bRing(fx, BH[0], BH[1], BH[2], r, life, col), fx.groundY); }
function hitSlashLight(fx, x, y, z, dx, dz, pow) {
  if (dull(fx, 'hit.slash.light', x, y, z, dx, dz)) return;
  const P = fx.particles, gy = fx.groundY, ang = (dx >= 0 ? 0.55 : PI - 0.55) + (rnd() - 0.5) * 0.7;
  back(fx, x, y, z); cut(fx, S.cutLf, x, y, z, ang); cut(fx, S.cutL, BH[0], BH[1], BH[2], ang); P.emit(S.flashL, BH[0], BH[1], BH[2], 0, 1, 0, 1, gy); sparkDir(fx, S.spark, x, y, z, dx, dz, 0.3, pow);
  if (lead(fx, 1)) LH[1] = fx.light(x, y, z, 160, C.warm, 0.7, 0.12, 0, 0);
  feel(fx, 0.05, 3, 0.10, dx, dz); fx.sfx('hit.slash.light', x, y, z, 1);
}
function hitSlashHeavy(fx, x, y, z, dx, dz, pow) {
  if (dull(fx, 'hit.slash.heavy', x, y, z, dx, dz)) return;
  const P = fx.particles, gy = fx.groundY, ang = (dx >= 0 ? 0.6 : PI - 0.6) + (rnd() - 0.5) * 0.4, first = lead(fx, 2);
  back(fx, x, y, z); cut(fx, S.cutHf, x, y, z, ang); cut(fx, S.cutH, BH[0], BH[1], BH[2], ang); if (first) cut(fx, S.cutL, BH[0], BH[1], BH[2], ang + 1.25); P.emit(first ? S.flashH : S.flashL, BH[0], BH[1], BH[2], 0, 1, 0, 1, gy);
  sparkDir(fx, S.spark, x, y, z, dx, dz, 0.35, 0.6 * pow); sparkDir(fx, S.spark, BH[0], BH[1], BH[2], dx, dz, 0.35, first ? pow : 0.5 * pow); sparkDir(fx, S.chip, BH[0], BH[1], BH[2], dx, dz, 0.2, 0.5 * pow);   // (most of the sparks fly behind the body, a few in front of it at the contact point)
  if (first) { hitRing(fx, 64, 0.2, C.ringHit); LH[1] = fx.light(x, y, z, 220, C.warm, 0.9, 0.15, 0, 0); }
  feel(fx, 0.10, 8, 0.24, dx, dz); fx.sfx('hit.slash.heavy', x, y, z, 1);
}
function hitBlunt(fx, x, y, z, dx, dz, pow) {
  if (dull(fx, 'hit.blunt', x, y, z, dx, dz)) return;
  const P = fx.particles, gy = fx.groundY, first = lead(fx, 3);
  back(fx, x, y, z); if (first) P.emit(S.star, BH[0], BH[1], BH[2], 0, 1, 0, 1, gy); P.emit(first && pow > 0.9 ? S.flashH : S.flashL, BH[0], BH[1], BH[2], 0, 1, 0, 1, gy);
  sparkDir(fx, S.chip, x, y, z, dx, dz, 0.5, 1.2 * pow); P.emit(S.puff, x, gy + 6, z, 0, 1, 0, pow, gy);
  if (first) { hitRing(fx, pow > 0.9 ? 76 : 52, 0.24, C.ringHit); if (pow > 0.9 && y - gy < 90) gRing(fx, x, gy, z, 110, 0.35, C.ringDust); LH[1] = fx.light(x, y, z, 220, C.warm, 0.9, 0.15, 0, 0); }
  feel(fx, 0.10, 8, 0.28, dx, dz); fx.sfx('hit.blunt', x, y, z, 1);
}
function hitPierce(fx, x, y, z, dx, dz, pow) {
  if (dull(fx, 'hit.pierce', x, y, z, dx, dz)) return;
  const P = fx.particles;
  P.emit(S.pierce, x - dx * 40, y, z - dz * 40, dx, 0, dz, 1, 0); P.emit(S.flashL, x, y, z, 0, 1, 0, 1, fx.groundY);
  sparkDir(fx, S.pierceSpark, x, y, z, dx, dz, 0.05, pow); sparkDir(fx, S.spark, x, y, z, -dx, -dz, 0.4, 0.35 * pow);
  if (lead(fx, 1)) { back(fx, x, y, z); hitRing(fx, 46, 0.16, C.ringCyan); LH[1] = fx.light(x, y, z, 160, C.iceL, 0.7, 0.12, 0, 0); }
  feel(fx, 0.06, 5, 0.12, dx, dz); fx.sfx('hit.pierce', x, y, z, 1);
}
function hitCrit(fx, x, y, z, dx, dz, pow) {
  if (dull(fx, 'hit.crit', x, y, z, dx, dz)) return;
  const P = fx.particles, gy = fx.groundY, a = dx >= 0 ? 0.6 : PI - 0.6, first = lead(fx, 4);
  back(fx, x, y, z); cut(fx, S.cutHf, x, y, z, a); cut(fx, S.cutH, BH[0], BH[1], BH[2], a); if (first) P.emit(S.starBig, BH[0], BH[1], BH[2], 0, 1, 0, 1, gy); P.emit(first ? S.flashH : S.flashL, BH[0], BH[1], BH[2], 0, 1, 0, 1, gy);
  P.emit(S.gold, x, y, z, 0, 1, 0, first ? pow : 0.5 * pow, gy);
  if (first) { hitRing(fx, 92, 0.26, C.ringGold); LH[1] = fx.light(x, y, z, 260, C.holyL, 1.0, 0.18, 0, 0); }
  feel(fx, 0.133, 8, 0.3, dx, dz); if (fx.feelOn) { fx.feel.zoomPunch(0.04); fx.feel.flash(1, 0.92, 0.7, 0.16, 9); }
  fx.sfx('hit.crit', x, y, z, 1);
}
function hitGuard(fx, x, y, z, dx, dz, pow) {
  const P = fx.particles, gy = fx.groundY, parry = pow > 1.2, first = lead(fx, parry ? 5 : 2);
  back(fx, x, y, z); if (first) P.emit(parry ? S.starGuard : S.star, BH[0], BH[1], BH[2], 0, 1, 0, 1, gy); sparkDir(fx, S.guard, x, y, z, -dx, -dz, 0.3, first ? pow : 0.5 * pow); if (parry && first) P.emit(S.gold, x, y, z, 0, 1, 0, 0.6, gy);   // MEND3: blue and gold splinters
  if (parry) { const F = fx.cam.fwd; BH[0] = x - F[0] * 95; BH[1] = y - F[1] * 95; BH[2] = z - F[2] * 95; }   // MEND3: the ring of a deflect stands before the things beside him (the frame of the well cut it off in a straight line)
  if (first) { hitRing(fx, parry ? 84 : 58, parry ? 0.24 : 0.18, parry ? C.ringTurn : C.ringCyan); LH[1] = fx.light(x, y, z, 210, C.iceL, 0.9, 0.14, 0, 0); }   // (a deflect was a star, two rings and a pool of light on top of everything else that burst in the same tick: one ring, the sparks, the stop and the sound carry it)
  feel(fx, 0.07, 4, 0.14, -dx, -dz);
  if (parry) { if (fx.feelOn) { fx.feel.slowMo(0.4, 0.14); fx.feel.zoomPunch(0.03); } fx.sfx('hit.parry', x, y, z, 1); } else fx.sfx('hit.guard', x, y, z, 1);
}
function hitFinisher(fx, x, y, z, dx, dz, pow) {
  if (dull(fx, 'hit.finisher', x, y, z, dx, dz)) return;
  const P = fx.particles, gy = fx.groundY, ang = dx >= 0 ? 0.5 : PI - 0.5; lead(fx, 6);
  back(fx, x, y, z); cut(fx, S.cutFf, x, y, z, ang); cut(fx, S.cutF, BH[0], BH[1], BH[2], ang); cut(fx, S.cutH, BH[0], BH[1], BH[2], ang + 1.3);
  P.emit(S.starBig, BH[0], BH[1], BH[2], 0, 1, 0, 1, gy); P.emit(S.flashF, BH[0], BH[1], BH[2], 0, 1, 0, 1, gy);
  sparkDir(fx, S.spark, x, y, z, dx, dz, 0.4, 0.8 * pow); sparkDir(fx, S.spark, BH[0], BH[1], BH[2], dx, dz, 0.4, 2 * pow); sparkDir(fx, S.chip, BH[0], BH[1], BH[2], dx, dz, 0.4, 1.2 * pow); P.emit(S.puff, x, gy + 6, z, 0, 1, 0, 1.5, gy);
  hitRing(fx, 130, 0.3, C.ringBig); gRing(fx, x, gy, z, 230, 0.5, C.ringBig);
  crack(fx, x, gy, z, 120, 5, C.crackDk, 0); scorch(fx, x, gy, z, 90, 5, C.scorch, 0.4);
  LH[1] = fx.light(x, y, z, 380, C.warm, 1.2, 0.35, 0, 0);
  if (fx.feelOn) { const F = fx.feel; F.hitStop(0.133, true); F.slowMo(0.25, 0.3); F.zoomPunch(0.08, 0.12); F.flash(1, 0.96, 0.9, 0.45, 8); F.vignette(0.9, 0.3, 0.1, 0.3, 3); F.kick(dx, 0, dz, 12); fx.trauma(0.5, dx, 0, dz); }
  fx.sfx('hit.finisher', x, y, z, 1); fx.sfx('feel.slowmo', x, y, z, 1);
}
// 무기 휘두르기 (초승달 메시). pow 의 부호 = 베는 쪽, 크기 = 배율
function swingLight(fx, x, y, z, dx, dz, pow) { slash(fx, x + dx * 18, y + 58, z + dz * 18, dx, dz, (pow < 0 ? -0.5 : 0.5), 92 * Math.abs(pow), 0.17, C.steel, C.steelDk, 0.82); fx.sfx('swing.light', x, y, z, 1); }
function swingHeavy(fx, x, y, z, dx, dz, pow) { slash(fx, x + dx * 22, y + 62, z + dz * 22, dx, dz, (pow < 0 ? -1.2 : 1.2), 128 * Math.abs(pow), 0.24, C.heavy, C.heavyDk, 0.78); fx.sfx('swing.heavy', x, y, z, 1); }

// PIECE 4: BLACK IRON answers a blow without giving anything: grey sparks thrown back at the striker, a puff of soot, no star, no light. fx.iron = 1 (game/forgefx.js, set by the rules' ironHit right before the common picture of the
// blow is asked for): that one picture is this. The sound is still asked for under the blow's own name (feel/fxbridge.js gives it the voice of iron)
function dull(fx, sound, x, y, z, dx, dz) {
  if (fx.iron !== 1) return false; fx.iron = 2; const P = fx.particles, gy = fx.groundY; back(fx, x, y, z);
  P.emit(S.ironGrey, x, y, z, -dx, 0.5, -dz, 1, gy); P.emit(S.ironSoot, x, y, z, -dx, 0.4, -dz, 1, gy); hitRing(fx, 26, 0.14, C.ringIron);
  feel(fx, 0.05, 3, 0.1, dx, dz); if (sound !== null) fx.sfx(sound, x, y, z, 1); return true;
}
function ironDullP(fx, x, y, z, dx, dz) { fx.iron = 1; dull(fx, null, x, y, z, dx, dz); fx.iron = 0; }

// ═════════════ 이동 ═════════════
function moveDash(fx, x, y, z, dx, dz) { sparkDir(fx, S.dashDust, x, y + 8, z, -dx, -dz, 0.25, 1); fx.particles.emit(S.speedLine, x, y + 52, z, -dx, 0, -dz, 1, y); gRing(fx, x, y, z, 54, 0.22, C.ringDust); fx.sfx('move.dash', x, y, z, 1); }
function moveLand(fx, x, y, z, dx, dz, pow) { const P = fx.particles; P.emit(S.landDust, x, y + 6, z, 0, 1, 0, pow, y); P.emit(S.pebble, x, y + 4, z, 0, 1, 0, pow, y); gRing(fx, x, y, z, 70 * pow, 0.3, C.ringDust); if (fx.feelOn && pow > 1.2) fx.trauma(0.06 * pow, 0, 1, 0); fx.sfx('move.land', x, y, z, Math.min(1, pow)); }
function moveStep(fx, x, y, z) { fx.particles.emit(S.stepDust, x, y + 4, z, 0, 1, 0, 1, y); fx.sfx('move.step', x, y, z, 1); }
function moveJump(fx, x, y, z) { fx.particles.emit(S.jumpPuff, x, y + 5, z, 0, 1, 0, 1, y); gRing(fx, x, y, z, 40, 0.2, C.ringDust); fx.sfx('move.jump', x, y, z, 1); }

// ═════════════ 적 ═════════════
function enemyHurt(fx, x, y, z, dx, dz, pow) { if (fx.iron === 2) { fx.iron = 0; fx.sfx('enemy.hurt', x, y, z, 1); return; }   // PIECE 4: black iron: no bright splinters after the grey ones
  sparkDir(fx, S.hurt, x, y, z, dx, dz, 0.3, pow); fx.sfx('enemy.hurt', x, y, z, 1); }
function deathBone(fx, x, y, z, dx, dz, pow) {
  const P = fx.particles;
  sparkDir(fx, S.bone, x, y + 55, z, dx, dz, 0.6, pow); back(fx, x, y + 55, z); P.emit(S.boneDust, BH[0], BH[1] - 10, BH[2], 0, 1, 0, 1, y); P.emit(S.flashL, BH[0], BH[1], BH[2], 0, 1, 0, 1, y);
  scorch(fx, x, y, z, 54, 4, C.dustDecal, 0);
  feel(fx, 0.05, 0, 0.14, dx, dz); fx.sfx('enemy.death.bone', x, y, z, 1);
}
function deathAsh(fx, x, y, z, dx, dz, pow) {
  const s = fx.seqs.get(K.ASH, x, y, z, dx, dz, pow, x, y, z); if (!s) return;
  scorch(fx, x, y, z, 50, 5, C.scorch, 0.9); fx.light(x, y + 50, z, 240, C.fireL, 0.7, 0.9, 0.3, 0);
  feel(fx, 0.05, 0, 0.1, dx, dz); fx.sfx('enemy.death.ash', x, y, z, 1);
}
STEP[K.ASH] = (fx, s) => { const dt = fx.seqs.dt;
  const P = fx.particles, k = s.t / 0.75;
  if (k < 1) { P.emit(S.ash, s.x, s.y, s.z, 0, 1, 0, 60 * dt * s.pow, s.y); P.emit(S.ashEmber, s.x, s.y, s.z, 0, 1, 0, 22 * dt * s.pow, s.y); P.emit(S.ashSmoke, s.x, s.y, s.z, 0, 1, 0, 9 * dt, s.y); }
  return s.t > 0.8;
};
function pickup(fx, x, y, z, dx, dz, pow) {
  const kind = pow >= 2.5 ? 2 : pow >= 1.5 ? 1 : 0, P = fx.particles;
  P.emit(kind === 2 ? S.sparkleM : kind === 1 ? S.sparkleH : S.sparkleG, x, y + 20, z, 0, 1, 0, 1, y);
  const col = kind === 2 ? C.pickM : kind === 1 ? C.pickH : C.pickG;
  gRing(fx, x, y, z, 60, 0.35, col); fx.quads.billboard(Q.GLOW, x, y + 40, z, 44, 0.22, C.pickGlow[kind], 0.5, 1.2, 0.02);
  fx.light(x, y + 40, z, 190, kind === 2 ? C.iceL : kind === 1 ? C.holyL : C.warm, 0.7, 0.3, 0, 0);
  fx.sfx(kind === 2 ? 'pickup.mana' : kind === 1 ? 'pickup.heal' : 'pickup.coin', x, y, z, 1);
}

// 보호막 (구 방패). 따라다니게 하려면 fx.last(메시 손잡이)를 받아 fx.meshes.move(h, x, y, z) 를 프레임마다 부른다
function buffShield(fx, x, y, z, dx, dz, pow) {
  fx.last = fx.meshes.spawn(MESH.SPHERE, MODE.SHIELD, x, y + 56, z, 1, 0, 0, 0, 1, 0, 54 * pow, 70 * pow, 54 * pow, 1.0, C.shieldA, C.shieldB, 1, 0);
  gRing(fx, x, y, z, 80, 0.35, C.ringCyan); fx.light(x, y + 56, z, 260, C.iceL, 0.8, 0.9, 0, 0); fx.sfx('buff.shield', x, y, z, 1);
}
// 적의 화염 숨결: 부채꼴 예고(위험색) → 원뿔 불길. (x,y,z) = 적의 발밑, (dx,dz) = 뿜는 방향
function enemyBreath(fx, x, y, z, dx, dz, pow) {
  const s = fx.seqs.get(K.BREATH, x, y, z, dx, dz, pow, x, y, z); if (!s) return;
  teleSector(fx, x, y, z, dx, dz, 270, 0.4, 0.55, 0.5, C.danger); fx.sfx('enemy.breath.cast', x, y, z, 1);
}
STEP[K.BREATH] = (fx, s) => { const dt = fx.seqs.dt;
  if (s.t < 0.55) return false;
  const x = s.x + s.dx * 22, y = s.y + 70, z = s.z + s.dz * 22;
  if (s.ph === 0) {
    s.ph = 1;
    fx.meshes.spawn(MESH.CONE, MODE.CONE, x, y, z, s.dz, 0, -s.dx, 0, 1, 0, 96, 60, 250, 0.6, C.fireA, C.fireB, 1, 0);
    fx.quads.ground(Q.SCORCH, s.x + s.dx * 150, s.y, s.z + s.dz * 150, 120, 60, Math.atan2(s.dz, s.dx), 5, C.scorch, 0.8, 1, 0, rnd() * 9, 0, 0, 1.2, 0.05);
    fx.light(s.x + s.dx * 130, y, s.z + s.dz * 130, 420, C.fireL, 1.4, 0.6, 0.3, 0);
    feel(fx, 0, 0, 0.16, s.dx, s.dz); fx.sfx('enemy.breath.fire', x, y, z, 1);
  }
  const l = 1 / Math.hypot(s.dx, 0.06, s.dz); fx.particles.emit(S.breath, x, y, z, s.dx * l, -0.06 * l, s.dz * l, 70 * dt, s.y);
  return s.t > 1.05;
};

// ═════════════ 마법 ═════════════
// ── 불 ──
function impactFire(fx, x, y, z, gy, big) {
  const P = fx.particles;
  P.emit(S.flashH, x, y, z, 0, 1, 0, 1, 0); P.emit(S.flameBurst, x, y, z, 0, 1, 0, big, gy); P.emit(S.ember, x, y, z, 0, 1, 0, big, gy); P.emit(S.fireSmoke, x, y + 20, z, 0, 1, 0, big, gy);
  bRing(fx, x, y, z, 90 * big, 0.25, C.fireA); gRing(fx, x, gy, z, 130 * big, 0.4, C.fireA); scorch(fx, x, gy, z, 60 * big, 6, C.scorch, 1);
  fx.light(x, y, z, 400 * big, C.fireL, 1.5, 0.35, 0.2, 0);
}
function fireBolt(fx, x, y, z, dx, dz, pow, tx, ty, tz) {
  const s = fx.seqs.get(K.FIREBOLT, x, y + 62, z, dx, dz, pow, tx, ty + 50, tz); if (!s) return; s.gy = ty;
  castFx(fx, FAM.fire, x, y, z, 46, 0.5); teleLine(fx, x, y, z, tx, tz, 9, 0.22, 0.35, C.fire); fx.sfx('magic.fire.cast', x, y, z, 1);
}
STEP[K.FIREBOLT] = (fx, s) => { const dt = fx.seqs.dt;
  if (s.ph === 0) { if (s.t < 0.22) return false; s.ph = 1; s.h0 = fx.ribbons.start(TRAIL.fire); s.h1 = fx.quads.billboard(Q.GLOW, s.x, s.y, s.z, 46, 4, C.fireG, 1, 1, 0.03); s.h2 = fx.light(s.x, s.y, s.z, 260, C.fireL, 1.1, 4, 0.25, 1); fx.sfx('magic.fire.fly', s.x, s.y, s.z, 1); }
  const hit = fly(fx, s, dt, 980);
  fx.particles.emit(S.flame, s.x, s.y, s.z, 0, 1, 0, 70 * dt, s.gy);
  if (!hit) return false;
  flyEnd(fx, s); impactFire(fx, s.x, s.y, s.z, s.gy, 1); feel(fx, 0.067, 5, 0.2, s.dx, s.dz); fx.sfx('magic.fire.hit', s.x, s.y, s.z, 1); return true;
};
function firePillar(fx, x, y, z, dx, dz, pow, tx, ty, tz) {
  const s = fx.seqs.get(K.FIREPILLAR, x, y, z, dx, dz, pow, tx, ty, tz); if (!s) return;
  castFx(fx, FAM.fire, x, y, z, 52, 0.7); teleCircle(fx, tx, ty, tz, 74, 0.7, 0.15, C.fire); fx.sfx('magic.fire.cast', x, y, z, 1);
}
STEP[K.FIREPILLAR] = (fx, s) => { const dt = fx.seqs.dt;
  const P = fx.particles;
  if (s.ph === 0) {
    if (s.t < 0.7) return false; s.ph = 1;
    fx.meshes.spawn(MESH.TUBE, MODE.BEAM, s.tx, s.ty, s.tz, 1, 0, 0, 0, 1, 0, 58, 340, 58, 0.8, C.fireA, C.fireB, 1, 0.95);
    fx.meshes.spawn(MESH.TUBE, MODE.BEAM, s.tx, s.ty, s.tz, 0, 0, 1, 0, 1, 0, 26, 420, 26, 0.6, C.holyA, C.fireA, 1, 0.9);
    P.emit(S.flameCol, s.tx, s.ty, s.tz, 0, 1, 0, 1, s.ty); P.emit(S.ember, s.tx, s.ty + 30, s.tz, 0, 1, 0, 1.5, s.ty);
    gRing(fx, s.tx, s.ty, s.tz, 170, 0.45, C.fireA); scorch(fx, s.tx, s.ty, s.tz, 84, 6, C.scorch, 1.4);
    fx.light(s.tx, s.ty + 120, s.tz, 560, C.fireL, 1.7, 0.85, 0.3, 0);
    feel(fx, 0.05, 0, 0.3, 0, 0); fx.sfx('magic.fire.pillar', s.tx, s.ty, s.tz, 1);
  }
  if (s.t < 1.15) P.emit(S.flameCol, s.tx, s.ty, s.tz, 0, 1, 0, 2.6 * dt, s.ty);
  return s.t > 1.2;
};
function meteor(fx, x, y, z, dx, dz, pow, tx, ty, tz) {
  const s = fx.seqs.get(K.METEOR, tx - 250, ty + 640, tz + 150, dx, dz, pow, tx, ty + 20, tz); if (!s) return; s.gy = ty;
  castFx(fx, FAM.fire, x, y, z, 60, 0.9); teleCircle(fx, tx, ty, tz, 124, 1.1, 0.1, C.fire);
  fx.quads.ground(Q.SHADOW, tx, ty, tz, 110, 110, 0, 1.15, C.shadow, 0.25, 1, 0, 0, 0, 0, 0, 0.3);
  fx.sfx('magic.meteor.cast', x, y, z, 1);
}
STEP[K.METEOR] = (fx, s) => { const dt = fx.seqs.dt;
  if (s.ph === 0) {
    if (s.t < 0.55) return false; s.ph = 1; s.a = Math.hypot(s.tx - s.x, s.ty - s.y, s.tz - s.z) / 0.55;
    s.h3 = fx.meshes.spawn(MESH.SPHERE, MODE.SOLID, s.x, s.y, s.z, 1, 0, 0, 0, 1, 0, 34, 30, 32, 3, C.rockA, C.rockB, 0, 0);
    s.h0 = fx.ribbons.start(TRAIL.meteor); s.h1 = fx.quads.billboard(Q.GLOW, s.x, s.y, s.z, 120, 3, C.fireG, 1, 1, 0.05); s.h2 = fx.light(s.x, s.y, s.z, 420, C.fireL, 1.3, 3, 0.3, 1);
    fx.sfx('magic.meteor.fall', s.x, s.y, s.z, 1);
  }
  const hit = fly(fx, s, dt, s.a);
  fx.particles.emit(S.flame, s.x, s.y, s.z, 0, 1, 0, 110 * dt, s.gy); fx.particles.emit(S.fireSmoke, s.x, s.y, s.z, 0, 1, 0, 4 * dt, s.gy);
  if (!hit) return false;
  flyEnd(fx, s); const P = fx.particles, gy = s.gy;
  impactFire(fx, s.x, gy + 30, s.z, gy, 1.7); P.emit(S.rock, s.x, gy + 10, s.z, 0, 1, 0, 1, gy); P.emit(S.flashF, s.x, gy + 40, s.z, 0, 1, 0, 1, 0);
  gRing(fx, s.x, gy, s.z, 330, 0.6, C.ringW); crack(fx, s.x, gy, s.z, 170, 7, C.crackDk, 0); crack(fx, s.x, gy, s.z, 150, 1.2, C.fireA, 1);
  if (fx.feelOn) { const F = fx.feel; F.hitStop(0.12); F.kick(0, -1, 0, 14); fx.trauma(0.6, 0, 1, 0); F.flash(1, 0.6, 0.25, 0.3, 7); F.zoomPunch(0.05); }
  fx.sfx('magic.meteor.impact', s.x, gy, s.z, 1); return true;
};
// ── 얼음 ──
function impactIce(fx, x, y, z, gy, big) {
  const P = fx.particles;
  P.emit(S.flashL, x, y, z, 0, 1, 0, 1, 0); P.emit(S.iceChip, x, y, z, 0, 1, 0, big, gy); P.emit(S.mist, x, gy + 10, z, 0, 1, 0, big, gy); P.emit(S.snow, x, y, z, 0, 1, 0, 8 * big, gy);
  bRing(fx, x, y, z, 70 * big, 0.22, C.ringCyan); gRing(fx, x, gy, z, 110 * big, 0.38, C.ringCyan);
  fx.quads.ground(Q.FROST, x, gy, z, 64 * big, 64 * big, rnd() * 6, 4.5, C.ice, 0.5, 1, 0, rnd() * 9, 1, 0, 0, 0.05);
  fx.meshes.spawn(MESH.SHARDS, MODE.SHARDS, x, gy, z, 1, 0, 0, 0, 1, 0, 50 * big, 78 * big, 50 * big, 1.1, C.iceA, C.iceB, 0, 0);
  fx.light(x, y, z, 340 * big, C.iceL, 1.3, 0.3, 0, 0);
}
function iceLance(fx, x, y, z, dx, dz, pow, tx, ty, tz) {
  const s = fx.seqs.get(K.ICELANCE, x, y + 62, z, dx, dz, pow, tx, ty + 50, tz); if (!s) return; s.gy = ty;
  castFx(fx, FAM.ice, x, y, z, 46, 0.45); teleLine(fx, x, y, z, tx, tz, 7, 0.18, 0.25, C.ice); fx.sfx('magic.ice.cast', x, y, z, 1);
}
STEP[K.ICELANCE] = (fx, s) => { const dt = fx.seqs.dt;
  if (s.ph === 0) {
    if (s.t < 0.18) return false; s.ph = 1;
    // 원뿔(꼭짓점이 앞): 국소 +z = −진행 방향
    const ax = s.tx - s.x, ay = s.ty - s.y, az = s.tz - s.z, l = Math.hypot(ax, ay, az) || 1, fxx = ax / l, fyy = ay / l, fzz = az / l;
    let ux = -fxx * fyy, uy = 1 - fyy * fyy, uz = -fzz * fyy; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    const xx = uy * -fzz - uz * -fyy, xy = uz * -fxx - ux * -fzz, xz = ux * -fyy - uy * -fxx;
    s.h3 = fx.meshes.spawn(MESH.CONE, MODE.SOLID, s.x, s.y, s.z, xx, xy, xz, ux, uy, uz, 9, 9, 74, 3, C.iceA, C.iceB, 0, 0);
    s.h0 = fx.ribbons.start(TRAIL.ice); s.h2 = fx.light(s.x, s.y, s.z, 220, C.iceL, 1, 3, 0, 1); fx.sfx('magic.ice.fly', s.x, s.y, s.z, 1);
  }
  const hit = fly(fx, s, dt, 1400);
  fx.particles.emit(S.snow, s.x, s.y, s.z, 0, 1, 0, 60 * dt, s.gy);
  if (!hit) return false;
  flyEnd(fx, s); impactIce(fx, s.x, s.y, s.z, s.gy, 1); feel(fx, 0.067, 5, 0.18, s.dx, s.dz); fx.sfx('magic.ice.hit', s.x, s.y, s.z, 1); return true;
};
function iceNova(fx, x, y, z, dx, dz, pow) {
  const s = fx.seqs.get(K.ICENOVA, x, y, z, dx, dz, pow, x, y, z); if (!s) return;
  castFx(fx, FAM.ice, x, y, z, 70, 0.6); teleCircle(fx, x, y, z, 196, 0.5, 0.1, C.ice); fx.sfx('magic.ice.nova.cast', x, y, z, 1);
}
STEP[K.ICENOVA] = (fx, s) => {
  if (s.t < 0.5) return false;
  const P = fx.particles, x = s.x, y = s.y, z = s.z, n = fx.tier === 'low' ? 3 : fx.tier === 'mid' ? 5 : 6;
  gRing(fx, x, y, z, 230, 0.5, C.ringCyan); gRing(fx, x, y, z, 150, 0.36, C.white);
  fx.quads.ground(Q.FROST, x, y, z, 196, 196, 0, 3.6, C.ice, 0.3, 1, 0, rnd() * 9, 1, 0, 0, 0.04);
  for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + 0.4; fx.meshes.spawn(MESH.SHARDS, MODE.SHARDS, x + Math.cos(a) * 128, y, z + Math.sin(a) * 128, Math.cos(a), 0, Math.sin(a), 0, 1, 0, 52, 96, 52, 1.2 + i * 0.03, C.iceA, C.iceB, 0, 0); }
  P.emit(S.snowRing, x, y + 24, z, 0, 1, 0, 1, y); P.emit(S.mist, x, y + 12, z, 0, 1, 0, 2, y); P.emit(S.iceChip, x, y + 30, z, 0, 1, 0, 1, y);
  fx.light(x, y + 60, z, 520, C.iceL, 1.5, 0.45, 0, 0);
  if (fx.feelOn) { fx.feel.hitStop(0.08); fx.trauma(0.3, 0, 1, 0); fx.feel.flash(0.6, 0.85, 1, 0.12, 8); }
  fx.sfx('magic.ice.nova.burst', x, y, z, 1); return true;
};
// ── 번개 ──
function zapLink(fx, ax, ay, az, bx, by, bz, gy) {
  fx.ribbons.bolt(TRAIL.bolt, ax, ay, az, bx, by, bz); if (fx.tier !== 'low') fx.ribbons.bolt(TRAIL.boltThin, ax, ay, az, bx, by, bz);
  fx.particles.emit(S.zap, bx, by, bz, 0, 1, 0, 1, gy); fx.particles.emit(S.flashL, bx, by, bz, 0, 1, 0, 1, 0);
  bRing(fx, bx, by, bz, 52, 0.18, C.ringViolet); fx.light(bx, by, bz, 320, C.zapL, 1.4, 0.2, 0.5, 0);
  if (fx.feelOn) { fx.feel.hitStop(0.04); fx.trauma(0.12, bx - ax, 0, bz - az); fx.feel.flash(0.7, 0.75, 1, 0.07, 10); }
  fx.sfx('magic.lightning.zap', bx, by, bz, 1);
}
/** 연쇄 번개: 표적은 fx.chain (x,y,z × 최대 4) · fx.chainN 에 미리 넣는다. 0 이면 표적 둘레에 시범용 점을 만든다 */
function chainLightning(fx, x, y, z, dx, dz, pow, tx, ty, tz) {
  const s = fx.seqs.get(K.CHAIN, x, y + 62, z, dx, dz, pow, tx, ty + 50, tz); if (!s) return; s.gy = ty;
  const Cc = fx.seqs.chain, o = s.i * 12; let n = fx.chainN;
  if (n > 0) { for (let i = 0; i < n * 3; i++) Cc[o + i] = fx.chain[i]; fx.chainN = 0; }
  else { n = 3; Cc[o] = tx; Cc[o + 1] = ty + 50; Cc[o + 2] = tz; Cc[o + 3] = tx + 120 * dx - 70 * dz; Cc[o + 4] = ty + 50; Cc[o + 5] = tz + 120 * dz + 90; Cc[o + 6] = tx + 230 * dx + 40 * dz; Cc[o + 7] = ty + 50; Cc[o + 8] = tz + 230 * dz - 70; }
  s.n = n; castFx(fx, FAM.zap, x, y, z, 46, 0.4); teleLine(fx, x, y, z, tx, tz, 6, 0.16, 0.1, C.zap); fx.sfx('magic.lightning.cast', x, y, z, 1);
}
STEP[K.CHAIN] = (fx, s) => {
  if (s.t < 0.18 + s.ph * 0.075) return false;
  const Cc = fx.seqs.chain, o = s.i * 12 + s.ph * 3;
  zapLink(fx, s.x, s.y, s.z, Cc[o], Cc[o + 1], Cc[o + 2], s.gy);
  s.x = Cc[o]; s.y = Cc[o + 1]; s.z = Cc[o + 2]; s.ph++;
  return s.ph >= s.n;
};
function thunderStrike(fx, x, y, z, dx, dz, pow, tx, ty, tz) {
  const s = fx.seqs.get(K.STRIKE, x, y, z, dx, dz, pow, tx, ty, tz); if (!s) return;
  castFx(fx, FAM.zap, x, y, z, 52, 0.6); teleCircle(fx, tx, ty, tz, 88, 0.6, 0.1, C.zap); fx.sfx('magic.thunder.charge', tx, ty, tz, 1);
}
STEP[K.STRIKE] = (fx, s) => { const dt = fx.seqs.dt;
  const P = fx.particles, x = s.tx, y = s.ty, z = s.tz;
  if (s.t < 0.6) { P.emit(S.crackle, x, y, z, 0, 1, 0, 26 * dt, y); return false; }
  fx.ribbons.bolt(TRAIL.boltBig, x + 60, y + 920, z - 40, x, y, z); fx.ribbons.bolt(TRAIL.bolt, x - 90, y + 900, z + 30, x, y, z); if (fx.tier === 'high') fx.ribbons.bolt(TRAIL.boltThin, x + 40, y + 420, z, x + 130, y + 20, z + 50);
  fx.meshes.spawn(MESH.TUBE, MODE.BEAM, x, y, z, 1, 0, 0, 0, 1, 0, 30, 900, 30, 0.24, C.zapA, C.zapB, 1, 0.2);
  P.emit(S.zapGround, x, y + 10, z, 0, 1, 0, 1, y); P.emit(S.flashF, x, y + 30, z, 0, 1, 0, 1, 0); P.emit(S.zap, x, y + 60, z, 0, 1, 0, 1.5, y);
  gRing(fx, x, y, z, 210, 0.4, C.ringViolet); gRing(fx, x, y, z, 120, 0.3, C.white); scorch(fx, x, y, z, 70, 6, C.scorch, 0.6); crack(fx, x, y, z, 90, 1, C.zapA, 1);
  fx.light(x, y + 80, z, 820, C.zapL, 2.2, 0.3, 0.6, 0);
  if (fx.feelOn) { const F = fx.feel; F.hitStop(0.10); F.kick(0, -1, 0, 10); fx.trauma(0.5, 0, 1, 0); F.flash(0.8, 0.85, 1, 0.35, 9); }
  fx.sfx('magic.thunder.strike', x, y, z, 1); return true;
};
// ── 성 ──
function holyPillar(fx, x, y, z, dx, dz, pow, tx, ty, tz) {
  const s = fx.seqs.get(K.HOLYPILLAR, x, y, z, dx, dz, pow, tx, ty, tz); if (!s) return;
  castFx(fx, FAM.holy, x, y, z, 52, 0.7); teleCircle(fx, tx, ty, tz, 84, 0.6, 0.1, C.holy); rune(fx, tx, ty, tz, 80, 1.6, C.holy, DECAL.HOLY, -1.2);
  fx.sfx('magic.holy.cast', x, y, z, 1);
}
STEP[K.HOLYPILLAR] = (fx, s) => { const dt = fx.seqs.dt;
  const P = fx.particles, x = s.tx, y = s.ty, z = s.tz;
  if (s.ph === 0) {
    if (s.t < 0.6) return false; s.ph = 1;
    fx.meshes.spawn(MESH.TUBE, MODE.BEAM, x, y, z, 1, 0, 0, 0, 1, 0, 64, 560, 64, 1.0, C.holyA, C.holyB, 1, 0.8);
    fx.meshes.spawn(MESH.TUBE, MODE.BEAM, x, y, z, 0, 0, 1, 0, 1, 0, 24, 640, 24, 0.85, C.white, C.holyA, 1, 0.6);
    gRing(fx, x, y, z, 190, 0.5, C.ringGold); gRing(fx, x, y, z, 110, 0.35, C.white);
    P.emit(S.holyStar, x, y, z, 0, 1, 0, 8, y); fx.light(x, y + 140, z, 620, C.holyL, 1.7, 1.0, 0, 0);
    if (fx.feelOn) { fx.trauma(0.2, 0, 1, 0); fx.feel.flash(1, 0.92, 0.7, 0.12, 6); }
    fx.sfx('magic.holy.pillar', x, y, z, 1);
  }
  if (s.t < 1.2) { P.emit(S.mote, x, y, z, 0, 1, 0, 46 * dt, y); P.emit(S.holyStar, x, y, z, 0, 1, 0, 8 * dt, y); }
  return s.t > 1.25;
};
function holyWave(fx, x, y, z, dx, dz, pow) {
  const s = fx.seqs.get(K.HOLYWAVE, x, y, z, dx, dz, pow, x, y, z); if (!s) return;
  castFx(fx, FAM.holy, x, y, z, 50, 0.5); teleSector(fx, x, y, z, dx, dz, 290, 0.62, 0.4, 0.1, C.holy); fx.sfx('magic.holy.cast', x, y, z, 1);
}
STEP[K.HOLYWAVE] = (fx, s) => {
  if (s.t < 0.4) return false;
  const x = s.x, y = s.y, z = s.z, dx = s.dx, dz = s.dz;
  slash(fx, x, y + 14, z, dx, dz, 0, 290, 0.5, C.holyA, C.holyB, 0.22); slash(fx, x, y + 40, z, dx, dz, 0.5, 250, 0.42, C.white, C.holyA, 0.22);
  sparkDir(fx, S.waveMote, x + dx * 40, y + 30, z + dz * 40, dx, dz, 0.12, 1);
  fx.quads.ground(Q.GLOW, x + dx * 150, y, z + dz * 150, 200, 200, 0, 0.5, C.holy, 0.4, 1.2, 0, 0, 1, 0, 0, 0.03);
  fx.light(x + dx * 140, y + 50, z + dz * 140, 460, C.holyL, 1.4, 0.45, 0, 0);
  feel(fx, 0.04, 4, 0.16, dx, dz); fx.sfx('magic.holy.wave', x, y, z, 1); return true;
};
function bellChime(fx, x, y, z, dx, dz, pow) {
  const s = fx.seqs.get(K.BELL, x, y, z, dx, dz, pow, x, y, z); if (!s) return;
  fx.meshes.spawn(MESH.BELL, MODE.BELL, x, y + 150, z, 1, 0, 0, 0, 1, 0, 78, 98, 78, 1.35, C.bellA, C.bellB, 1, 19);
  rune(fx, x, y, z, 120, 1.5, C.holy, DECAL.BELL, 0.9); fx.sfx('magic.bell.cast', x, y, z, 1);
}
STEP[K.BELL] = (fx, s) => { const dt = fx.seqs.dt;
  const x = s.x, y = s.y, z = s.z, P = fx.particles;
  if (s.ph < 3 && s.t >= 0.12 + s.ph * 0.32) {
    const i = s.ph++, R = 270 + i * 70;
    gRing(fx, x, y, z, R, 0.8, C.ringGold); if (i !== 1 || fx.tier !== 'low') bRing(fx, x, y + 190, z, 120 + i * 30, 0.5, C.ringGold);
    P.emit(S.holyStar, x, y + 100, z, 0, 1, 0, 6, y); P.emit(S.mote, x, y, z, 0, 1, 0, 10, y);
    fx.light(x, y + 180, z, 520 + i * 60, C.holyL, 1.2, 0.45, 0, 0);
    if (fx.feelOn) { if (s.pow >= 1) { fx.trauma(0.12, 0, 1, 0); fx.feel.zoomPunch(0.02); fx.feel.flash(1, 0.9, 0.6, 0.06, 8); if (i === 2) fx.feel.slowMo(0.6, 0.12); } else fx.trauma(0.12 * s.pow * s.pow, 0, 1, 0); }   // MAGIC: pow < 1 = a toll inside a quiet cut (no zoom, no flash, no slow motion; the shake scaled down)
    fx.sfx('magic.bell.toll', x, y + 190, z, (1 - i * 0.15) * Math.min(1, s.pow));
  }
  return s.t > 1.35;
};
// ── 피 · 그림자 ──
function bloodOrb(fx, x, y, z, dx, dz, pow, tx, ty, tz) {
  const s = fx.seqs.get(K.BLOODORB, x, y + 62, z, dx, dz, pow, tx, ty + 50, tz); if (!s) return; s.gy = ty;
  castFx(fx, FAM.blood, x, y, z, 52, 0.6); teleLine(fx, x, y, z, tx, tz, 11, 0.3, 0.5, C.blood); fx.sfx('magic.blood.cast', x, y, z, 1);
}
STEP[K.BLOODORB] = (fx, s) => { const dt = fx.seqs.dt;
  const P = fx.particles;
  if (s.ph === 0) { if (s.t < 0.3) return false; s.ph = 1; s.h0 = fx.ribbons.start(TRAIL.blood); s.h1 = fx.quads.billboard(Q.GLOW, s.x, s.y, s.z, 58, 5, C.bloodG, 1, 1, 0.05); s.h2 = fx.light(s.x, s.y, s.z, 240, C.bloodL, 1, 5, 0.2, 1); fx.sfx('magic.blood.fly', s.x, s.y, s.z, 1); }
  const hit = fly(fx, s, dt, 560);
  P.emit(S.bloodTrail, s.x, s.y, s.z, 0, 1, 0, 46 * dt, s.gy);
  if (!hit) return false;
  flyEnd(fx, s); const x = s.x, y = s.y, z = s.z, gy = s.gy;
  P.emit(S.bloodGlow, x, y, z, 0, 1, 0, 1, 0); P.emit(S.bloodBurst, x, y, z, 0, 1, 0, 1, gy); P.emit(S.darkMist, x, y, z, 0, 1, 0, 1, gy);
  bRing(fx, x, y, z, 84, 0.26, C.ringRed); gRing(fx, x, gy, z, 120, 0.4, C.ringRed); scorch(fx, x, gy, z, 70, 7, C.bloodSplat, 0);
  fx.light(x, y, z, 340, C.bloodL, 1.3, 0.35, 0, 0);
  feel(fx, 0.067, 5, 0.2, s.dx, s.dz); if (fx.feelOn) fx.feel.vignette(0.5, 0, 0.03, 0.22, 3.5);
  fx.sfx('magic.blood.hit', x, y, z, 1); return true;
};
function shadowClaws(fx, x, y, z, dx, dz, pow, tx, ty, tz) {
  const s = fx.seqs.get(K.CLAWS, x, y, z, dx, dz, pow, tx, ty, tz); if (!s) return;
  castFx(fx, FAM.shadow, x, y, z, 48, 0.45); teleLine(fx, tx - dx * 110, ty, tz - dz * 110, tx + dx * 110, tz + dz * 110, 62, 0.35, 0.1, C.shadow2);
  fx.sfx('magic.shadow.cast', x, y, z, 1);
}
STEP[K.CLAWS] = (fx, s) => {
  if (s.t < 0.35 + s.ph * 0.055) return false;
  const i = s.ph++, o = (i - 1) * 46, x = s.tx + s.dx * o, y = s.ty, z = s.tz + s.dz * o;
  slash(fx, x - s.dx * 30, y + 62, z - s.dz * 30, s.dx, s.dz, 1.25, 104, 0.26, C.shadowA, C.shadowB, 0.7);
  sparkDir(fx, S.shadowSpark, x, y + 60, z, s.dx, s.dz, 0.2, 0.6); if (i === 1) fx.particles.emit(S.darkMist, x, y + 50, z, 0, 1, 0, 1.2, y);
  fx.quads.ground(Q.SCORCH, x, y, z, 14, 60, Math.atan2(s.dz, s.dx), 4, C.scorch, 1, 1, 0, rnd() * 9, 0, 0, 0, 0.03);
  fx.light(x, y + 60, z, 260, C.shadowL, 1.2, 0.2, 0, 0);
  feel(fx, 0.05, 6, 0.14, s.dx, s.dz); fx.sfx('magic.shadow.claw', x, y, z, 1);
  return s.ph >= 3;
};
// ── 궁극기: 붉은 달의 종 (화면을 채우는 시범) ──
function ultBloodMoon(fx, x, y, z, dx, dz, pow) {
  const s = fx.seqs.get(K.ULT, x, y, z, dx, dz, pow, x, y, z); if (!s) return;
  rune(fx, x, y, z, 380, 3.3, C.blood, DECAL.BLOOD, 0.5); rune(fx, x, y, z, 210, 3.3, C.holy, DECAL.BELL, -0.8);
  fx.meshes.spawn(MESH.BELL, MODE.BELL, x, y + 200, z, 1, 0, 0, 0, 1, 0, 104, 128, 104, 3.1, C.bellA, C.bellB, 1, 11);
  fx.particles.emit(S.ultGather, x, y + 80, z, 0, 1, 0, 1, y);
  fx.light(x, y + 120, z, 700, C.bloodL, 1.2, 3.2, 0.2, 1);
  if (fx.feelOn) { const F = fx.feel; F.slowMo(0.35, 0.45); F.zoomPunch(0.06, 0.4); F.vignette(0.35, 0, 0.02, 0.6, 0.6); F.darken(0.4); }
  fx.sfx('ult.cast', x, y, z, 1);
}
STEP[K.ULT] = (fx, s) => { const dt = fx.seqs.dt;
  const x = s.x, y = s.y, z = s.z, P = fx.particles;
  // 종 세 번
  if (s.ph < 3 && s.t >= 0.55 + s.ph * 0.38) {
    const i = s.ph++;
    gRing(fx, x, y, z, 480 + i * 90, 0.9, i === 2 ? C.ringBigRed : C.ringBigGold); bRing(fx, x, y + 264, z, 150 + i * 40, 0.6, C.ringBigGold);
    P.emit(S.holyStar, x, y + 120, z, 0, 1, 0, 8, y);
    if (fx.feelOn) { fx.trauma(0.22, 0, 1, 0); fx.feel.zoomPunch(0.03); }
    fx.sfx('magic.bell.toll', x, y + 264, z, 1);
  }
  // 붉은 빛창 여덟 줄기
  if (s.ph >= 3 && s.n < 8 && s.t >= 1.75 + s.n * 0.085) {
    const i = s.n++, a = i * 2.4 + 0.5, r = 150 + (i % 3) * 95, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r * 0.75;
    fx.meshes.spawn(MESH.TUBE, MODE.BEAM, px, y, pz, 1, 0, 0, 0, 1, 0, 26, 760, 26, 0.5, C.bloodA, C.bloodB, 1, 0.25);
    fx.ribbons.bolt(TRAIL.boltRed, px + 30, y + 760, pz, px, y, pz);
    gRing(fx, px, y, pz, 120, 0.4, C.ringRed); P.emit(S.zapGround, px, y + 10, pz, 0, 1, 0, 0.6, y); scorch(fx, px, y, pz, 44, 5, C.scorch, 1.2);
    fx.light(px, y + 60, pz, 360, C.bloodL, 1.4, 0.3, 0, 0);
    if (fx.feelOn) { fx.feel.hitStop(0.033); fx.trauma(0.14, 0, 1, 0); }
    fx.sfx('ult.lance', px, y, pz, 1);
  }
  P.emit(S.emberRain, x, y, z, 0, 1, 0, 0.5 * dt, y);
  // 마무리
  if (s.ph === 3 && s.t >= 2.6) {
    s.ph = 4;
    slash(fx, x, y + 70, z, 1, 0, 0.9, 520, 0.45, C.holyA, C.bloodA, 0.3); slash(fx, x, y + 70, z, -1, 0, -0.9, 520, 0.45, C.bloodA, C.bloodB, 0.3);
    gRing(fx, x, y, z, 700, 0.9, C.ringBig); gRing(fx, x, y, z, 520, 0.75, C.ringBigRed); gRing(fx, x, y, z, 340, 0.6, C.ringBigGold); bRing(fx, x, y + 90, z, 360, 0.45, C.ringBig);
    P.emit(S.ultSpark, x, y + 30, z, 0, 1, 0, 1, y); P.emit(S.emberRain, x, y, z, 0, 1, 0, 1, y); P.emit(S.flashF, x, y + 80, z, 0, 1, 0, 1, 0); P.emit(S.starBig, x, y + 80, z, 0, 1, 0, 1, 0);
    crack(fx, x, y, z, 300, 7, C.crackDk, 0); crack(fx, x, y, z, 280, 1.4, C.bloodA, 1);
    fx.light(x, y + 100, z, 1200, C.holyL, 2.4, 0.6, 0, 0);
    if (fx.feelOn) { const F = fx.feel; F.hitStop(0.25, true); F.flash(1, 0.9, 0.85, 0.6, 5); F.zoomPunch(0.1, 0.2); F.slowMo(0.25, 0.4); F.kick(0, -1, 0, 16); fx.trauma(0.8, 0, 1, 0); F.vignette(0.6, 0.05, 0.02, 0.5, 1.5); F.darken(0); }
    fx.sfx('ult.final', x, y, z, 1);
  }
  if (s.t > 3.3) { if (fx.feelOn) fx.feel.darken(0); return true; }
  return false;
};

// ───────────── 목록 ─────────────
// args: 'hit' = 맞은 점 + 방향 · 'self' = 발밑(+방향) · 'aim' = 쏘는 쪽 발밑 → 표적 발밑
const DEF = [
  ['hit.slash.light', 'hit', '약한 베기', hitSlashLight, 'hit', ['hit.slash.light'], 'hitStop 0.05 · kick 3 · trauma 0.10'],
  ['hit.slash.heavy', 'hit', '강한 베기', hitSlashHeavy, 'hit', ['hit.slash.heavy'], 'hitStop 0.10 · kick 8 · trauma 0.24'],
  ['hit.blunt', 'hit', '둔기', hitBlunt, 'hit', ['hit.blunt'], 'hitStop 0.10 · kick 8 · trauma 0.28'],
  ['hit.pierce', 'hit', '찌르기', hitPierce, 'hit', ['hit.pierce'], 'hitStop 0.06 · kick 5 · trauma 0.12'],
  ['hit.crit', 'hit', '치명타', hitCrit, 'hit', ['hit.crit'], 'hitStop 0.133 · kick 8 · trauma 0.30 · zoomPunch 0.04 · flash 0.16'],
  ['hit.guard', 'hit', '막기 · 쳐내기', hitGuard, 'hit', ['hit.guard', 'hit.parry'], 'hitStop 0.07 · kick 4(반대) · trauma 0.14 · (pow>1.2: slowMo 0.4×0.14s · zoomPunch 0.03)'],
  ['hit.finisher', 'hit', '마무리 일격', hitFinisher, 'hit', ['hit.finisher', 'feel.slowmo'], 'hitStop 0.133(강제) · slowMo 0.25×0.30s · zoomPunch 0.08 · flash 0.45 · vignette 0.3 · kick 12 · trauma 0.5'],
  ['swing.light', 'hit', '휘두르기(약)', swingLight, 'self', ['swing.light'], '—'],
  ['swing.heavy', 'hit', '휘두르기(강)', swingHeavy, 'self', ['swing.heavy'], '—'],
  ['move.dash', 'move', '대시', moveDash, 'self', ['move.dash'], '—'],
  ['move.land', 'move', '착지', moveLand, 'self', ['move.land'], '(pow>1.2: trauma 0.06·pow)'],
  ['move.step', 'move', '발걸음', moveStep, 'self', ['move.step'], '—'],
  ['move.jump', 'move', '점프', moveJump, 'self', ['move.jump'], '—'],
  ['enemy.hurt', 'enemy', '피격 불티', enemyHurt, 'hit', ['enemy.hurt'], '— (번쩍임은 hurtFlash(age))'],
  ['enemy.death.bone', 'enemy', '뼈 흩어짐', deathBone, 'self', ['enemy.death.bone'], 'hitStop 0.05 · trauma 0.14'],
  ['enemy.death.ash', 'enemy', '재로 흩어짐', deathAsh, 'self', ['enemy.death.ash'], 'hitStop 0.05 · trauma 0.10 (분해는 dissolveK(age))'],
  ['enemy.breath', 'enemy', '적 화염 숨결', enemyBreath, 'self', ['enemy.breath.cast', 'enemy.breath.fire'], 'trauma 0.16'],
  ['buff.shield', 'enemy', '보호막', buffShield, 'self', ['buff.shield'], '—'],
  ['pickup', 'enemy', '줍기', pickup, 'self', ['pickup.coin', 'pickup.heal', 'pickup.mana'], '— (pow 1 금화 · 2 회복 · 3 마력)'],
  ['fire.bolt', 'fire', '화염탄', fireBolt, 'aim', ['magic.fire.cast', 'magic.fire.fly', 'magic.fire.hit'], 'hitStop 0.067 · kick 5 · trauma 0.2'],
  ['fire.pillar', 'fire', '불기둥', firePillar, 'aim', ['magic.fire.cast', 'magic.fire.pillar'], 'hitStop 0.05 · trauma 0.3'],
  ['fire.meteor', 'fire', '운석', meteor, 'aim', ['magic.meteor.cast', 'magic.meteor.fall', 'magic.meteor.impact'], 'hitStop 0.12 · kick 14(아래) · trauma 0.6 · flash 0.3 · zoomPunch 0.05'],
  ['ice.lance', 'ice', '얼음창', iceLance, 'aim', ['magic.ice.cast', 'magic.ice.fly', 'magic.ice.hit'], 'hitStop 0.067 · kick 5 · trauma 0.18'],
  ['ice.nova', 'ice', '서리 폭발', iceNova, 'self', ['magic.ice.nova.cast', 'magic.ice.nova.burst'], 'hitStop 0.08 · trauma 0.3 · flash 0.12'],
  ['lightning.chain', 'lightning', '연쇄 번개', chainLightning, 'aim', ['magic.lightning.cast', 'magic.lightning.zap'], '고리마다 hitStop 0.04 · trauma 0.12 · flash 0.07'],
  ['lightning.strike', 'lightning', '낙뢰', thunderStrike, 'aim', ['magic.thunder.charge', 'magic.thunder.strike'], 'hitStop 0.10 · kick 10(아래) · trauma 0.5 · flash 0.35'],
  ['holy.pillar', 'holy', '빛기둥', holyPillar, 'aim', ['magic.holy.cast', 'magic.holy.pillar'], 'trauma 0.2 · flash 0.12'],
  ['holy.wave', 'holy', '빛의 파동', holyWave, 'self', ['magic.holy.cast', 'magic.holy.wave'], 'hitStop 0.04 · kick 4 · trauma 0.16'],
  ['holy.bell', 'holy', '종소리 충격파', bellChime, 'self', ['magic.bell.cast', 'magic.bell.toll'], '울릴 때마다 trauma 0.12 · zoomPunch 0.02 · flash 0.06 · (셋째: slowMo 0.6×0.12s)'],
  ['blood.orb', 'blood', '피의 구슬', bloodOrb, 'aim', ['magic.blood.cast', 'magic.blood.fly', 'magic.blood.hit'], 'hitStop 0.067 · kick 5 · trauma 0.2 · vignette 0.22'],
  ['shadow.claws', 'blood', '그림자 발톱', shadowClaws, 'aim', ['magic.shadow.cast', 'magic.shadow.claw'], '발톱마다 hitStop 0.05 · kick 6 · trauma 0.14'],
  ['ult.bloodmoon', 'ult', '궁극기 · 붉은 달의 종', ultBloodMoon, 'self', ['ult.cast', 'magic.bell.toll', 'ult.lance', 'ult.final'], 'slowMo 0.35×0.45s · darken 0.4 · 종 ×3 trauma 0.22 · 빛창 ×8 hitStop 0.033 · 마무리 hitStop 0.25(강제) · flash 0.6 · zoomPunch 0.10 · slowMo 0.25×0.4s · trauma 0.8'],
];
export const PRESET_LIST = DEF.map((d, id) => ({ id, name: d[0], group: d[1], ko: d[2], fn: d[3], args: d[4], sfx: d[5], feel: d[6] }));
export const PRESET_IDS = Object.fromEntries(PRESET_LIST.map((p) => [p.name, p.id]));
export const PRESETS = Object.fromEntries(PRESET_LIST.map((p) => [p.name, p]));

// ───────────── BREAK lane presets (breakables — src/v2/game/breakables.js). Keep this block last; it only adds. ─────────────
// break.puff = the dust of something that just broke, in its own colour, with a spray of crumbs along the hit.
// pow < 1.5 fired clay (0.7 = a small urn) · 2 = a crate · 3 = a barrel. No sound and no screen feel of its own (the scene plays break.* from the feel table).
const BK = {
  clayDust: E({ sprite: SPR.DUST, add: 0, n: 7, shape: 2, rad: 10, speed: [40, 130], vy: [20, 80], drag: 3.2, life: [0.4, 0.75], size: [30, 52], grow: 2.0, c0: [0.8, 0.56, 0.42, 0.5], c1: [0.6, 0.48, 0.42, 0], fadeIn: 0.08 }),
  clayCrumb: E({ sprite: SPR.SHARD, add: 0, n: 9, spread: 1.0, speed: [90, 280], vy: [120, 300], grav: 1500, drag: 0.4, life: [0.45, 0.8], size: [3, 6], spin: [-14, 14], c0: [0.82, 0.52, 0.34, 1], c1: [0.6, 0.4, 0.28, 1], cv: 0.25, floor: 2 }),
  woodDust: E({ sprite: SPR.DUST, add: 0, n: 8, shape: 2, rad: 16, speed: [50, 150], vy: [20, 80], drag: 3.2, life: [0.4, 0.8], size: [34, 58], grow: 2.0, c0: [0.72, 0.62, 0.48, 0.44], c1: [0.56, 0.5, 0.44, 0], fadeIn: 0.08 }),
  woodFleck: E({ sprite: SPR.SHARD, add: 0, n: 10, spread: 1.0, speed: [100, 300], vy: [130, 320], grav: 1500, drag: 0.4, life: [0.45, 0.85], size: [3, 7], spin: [-16, 16], c0: [0.86, 0.66, 0.4, 1], c1: [0.6, 0.46, 0.3, 1], cv: 0.25, floor: 2 }),
};
function breakPuff(fx, x, y, z, dx, dz, pow) {
  const P = fx.particles, wood = pow >= 1.5, k = wood ? (pow >= 2.5 ? 1.3 : 1) : pow;
  P.emit(wood ? BK.woodDust : BK.clayDust, x, y + (wood ? 26 : 18), z, 0, 1, 0, k, y);
  P.emit(wood ? BK.woodFleck : BK.clayCrumb, x, y + (wood ? 30 : 22), z, dx, 0.6, dz, k, y);
}
{ const p = { id: PRESET_LIST.length, name: 'break.puff', group: 'enemy', ko: '깨진 먼지', fn: breakPuff, args: 'self', sfx: [], feel: '— (pow 1 clay · 2 crate · 3 barrel)' }; PRESET_LIST.push(p); PRESET_IDS[p.name] = p.id; PRESETS[p.name] = p; }

// ───────────── CROSSING lane presets (the bell crossing — src/v2/game/crossing.js, docs/v2/FX.md 14). Keep this block last; it only adds. ─────────────
// (x, y, z) = the foot of the bell (cross.lift / cross.glow: the hero's feet · cross.spark: a point on the opening ring, (dx, dz) pointing outward).
// dx > 0 = towards tonight (cold light), dx < 0 = towards 1697 (warm light). pow = height of the bell above its foot / 100 where it matters.
// No sound and no screen feel of their own: the crossing plays cross.* from the feel table and drives slow motion, zoom and shake itself.
const CX = {
  warm: { ring: [2.3, 1.6, 0.5, 0.9], soft: [1.6, 1.0, 0.35, 0.55], light: [1, 0.8, 0.45], grey: [0.62, 0.62, 0.68, 0.5] },
  cold: { ring: [0.8, 1.5, 2.3, 0.9], soft: [0.5, 0.95, 1.6, 0.55], light: [0.6, 0.8, 1], grey: [0.62, 0.62, 0.68, 0.5] },
  gatherW: E({ sprite: SPR.CORE, n: 12, shape: 4, rad: 120, life: [0.22, 0.4], size: [5, 9], c0: [3.2, 2.4, 0.9, 0], c1: [3.4, 2.8, 1.4, 1] }),
  gatherC: E({ sprite: SPR.CORE, n: 12, shape: 4, rad: 120, life: [0.22, 0.4], size: [5, 9], c0: [1.2, 2.2, 3.2, 0], c1: [1.8, 2.8, 3.4, 1] }),
  liftW: E({ sprite: SPR.CORE, n: 34, shape: 2, rad: 300, speed: [4, 30], vy: [70, 260], grav: -160, drag: 0.9, life: [0.7, 1.3], size: [4, 9], c0: [3.2, 2.4, 0.9, 0.95], c1: [2.2, 1.1, 0.3, 0], fadeIn: 0.08 }),
  liftC: E({ sprite: SPR.CORE, n: 34, shape: 2, rad: 300, speed: [4, 30], vy: [70, 260], grav: -160, drag: 0.9, life: [0.7, 1.3], size: [4, 9], c0: [1.4, 2.4, 3.3, 0.95], c1: [0.5, 1.2, 2.4, 0], fadeIn: 0.08 }),
  dust: E({ sprite: SPR.DUST, add: 0, n: 22, shape: 2, rad: 260, speed: [6, 40], vy: [30, 120], drag: 1.6, life: [0.6, 1.1], size: [16, 34], grow: 1.6, c0: [0.7, 0.68, 0.74, 0.3], c1: [0.55, 0.54, 0.6, 0], fadeIn: 0.12 }),
  starW: E({ sprite: SPR.STAR, n: 9, shape: 3, rad: 46, h: [0, 60], speed: [30, 130], drag: 1.4, life: [0.4, 0.8], size: [14, 30], spin: [-3, 3], c0: [2.6, 2.1, 1.0, 0.95], c1: [2.2, 1.3, 0.4, 0] }),
  starC: E({ sprite: SPR.STAR, n: 9, shape: 3, rad: 46, h: [0, 60], speed: [30, 130], drag: 1.4, life: [0.4, 0.8], size: [14, 30], spin: [-3, 3], c0: [1.4, 2.2, 2.8, 0.95], c1: [0.6, 1.3, 2.4, 0] }),
  sparkW: E({ sprite: SPR.STREAK, stretch: 2.6, n: 5, spread: 0.9, speed: [120, 420], vy: [120, 380], grav: 900, drag: 1.2, life: [0.22, 0.5], size: [7, 13], grow: 0.5, c0: [3.4, 2.6, 1.0, 1], c1: [2.4, 0.9, 0.2, 0], floor: 2 }),
  sparkC: E({ sprite: SPR.STREAK, stretch: 2.6, n: 5, spread: 0.9, speed: [120, 420], vy: [120, 380], grav: 900, drag: 1.2, life: [0.22, 0.5], size: [7, 13], grow: 0.5, c0: [1.6, 2.6, 3.4, 1], c1: [0.4, 1.0, 2.6, 0], floor: 2 }),
  puff: E({ sprite: SPR.SMOKE, add: 0, n: 9, shape: 1, speed: [30, 110], vy: [10, 70], drag: 2.4, life: [0.6, 1.1], size: [46, 80], grow: 1.9, c0: [0.5, 0.5, 0.55, 0.5], c1: [0.4, 0.4, 0.46, 0], fadeIn: 0.08 }),
  flake: E({ sprite: SPR.FLAKE, add: 0, n: 10, shape: 1, speed: [40, 150], vy: [20, 120], grav: 500, drag: 1.2, life: [0.5, 0.9], size: [4, 8], spin: [-8, 8], c0: [0.6, 0.6, 0.66, 0.9], c1: [0.4, 0.4, 0.46, 0], floor: 2 }),
  settleW: E({ sprite: SPR.CORE, n: 16, shape: 3, rad: 54, h: [0, 120], speed: [10, 50], vy: [30, 110], grav: -50, drag: 1.2, life: [0.6, 1.2], size: [4, 8], c0: [3.2, 2.4, 0.9, 0.9], c1: [2.2, 1.1, 0.3, 0], fadeIn: 0.1 }),
  settleC: E({ sprite: SPR.CORE, n: 16, shape: 3, rad: 54, h: [0, 120], speed: [10, 50], vy: [30, 110], grav: -50, drag: 1.2, life: [0.6, 1.2], size: [4, 8], c0: [1.4, 2.4, 3.3, 0.9], c1: [0.5, 1.2, 2.4, 0], fadeIn: 0.1 }),
};
const cxC = (dx) => (dx > 0 ? CX.cold : CX.warm);
function crossGather(fx, x, y, z, dx, dz, pow) {   // the bell's light gathers while the other night answers
  const c = cxC(dx), by = y + pow * 100;
  fx.particles.emit(dx > 0 ? CX.gatherC : CX.gatherW, x, by, z, 0, 1, 0, 1, y);
  fx.quads.billboard(Q.GLOW, x, by, z, 56, 0.45, c.soft, 0.4, 1.25, 0.06);
  fx.light(x, by, z, 360, c.light, 0.9, 0.5, 0.2, 0, 0.32);
}
function crossRing(fx, x, y, z, dx, dz, pow) {   // the toll: light bursts from the bell (the ring itself is drawn by the crossing from the frame's depth: it runs over ground, walls and people)
  const c = cxC(dx), by = y + pow * 100;
  fx.quads.billboard(Q.GLOW, x, by, z, 64, 0.26, c.soft, 0.7, 1.5, 0.02);
  fx.particles.emit(dx > 0 ? CX.starC : CX.starW, x, by - 30, z, 0, 1, 0, 1.4, y);
  fx.light(x, by, z, 1100, c.light, 1.6, 0.6, 0, 0, 0.26);
}
function crossLift(fx, x, y, z, dx) {   // motes and dust leave the ground around the hero as the ring passes
  fx.particles.emit(dx > 0 ? CX.liftC : CX.liftW, x, y + 4, z, 0, 1, 0, 1, y);
  if (fx.tier !== 'low') fx.particles.emit(CX.dust, x, y + 6, z, 0, 1, 0, 1, y);
}
function crossDull(fx, x, y, z, dx, dz, pow) {   // the refusal: a grey puff at the bell, ash falling, one short dim ring on the ground
  const by = y + pow * 100;
  fx.particles.emit(CX.puff, x, by - 10, z, 0, 1, 0, 1, y); fx.particles.emit(CX.flake, x, by, z, 0, 1, 0, 1, y);
  gRing(fx, x, y, z, 170, 0.45, CX.warm.grey);
}
function crossOpen(fx, x, y, z, dx, dz, pow) {   // the other night opens at the bell
  const c = cxC(dx), by = y + pow * 100;
  fx.particles.emit(dx > 0 ? CX.starC : CX.starW, x, by - 30, z, 0, 1, 0, 0.7, y);
  fx.light(x, by, z, 560, c.light, 0.9, 0.6, 0, 0, 0.32);
}
function crossSpark(fx, x, y, z, dx, dz, pow) {   // sparks where the opening ring runs over the ground (pow > 0 cold, < 0 warm)
  fx.particles.emit(pow > 0 ? CX.sparkC : CX.sparkW, x, y + 4, z, dx, 0.8, dz, 1, y);
}
function crossArrive(fx, x, y, z, dx, dz, pow) {   // the second toll: light settles on the bell
  const c = cxC(dx), by = y + pow * 100;
  gRing(fx, x, y, z, 300, 0.8, c.ring); gRing(fx, x, y, z, 190, 1.0, c.soft);
  fx.quads.billboard(Q.GLOW, x, by, z, 70, 0.8, c.soft, 0.7, 1.3, 0.05);
  fx.particles.emit(dx > 0 ? CX.starC : CX.starW, x, by - 30, z, 0, 1, 0, 0.8, y);
  fx.light(x, by, z, 620, c.light, 1.3, 1.1, 0.15, 0, 0.3);
}
function crossGlow(fx, x, y, z, dx) {   // ... and on the hero
  const c = cxC(dx);
  fx.quads.ground(Q.GLOW, x, y + 8, z, 130, 130, 0, 0.95, c.soft, 0.6, 1.25, 0, 0, 1, 0, 0, 0.05);
  fx.particles.emit(dx > 0 ? CX.settleC : CX.settleW, x, y + 6, z, 0, 1, 0, 1, y);
  fx.light(x, y + 62, z, 300, c.light, 1.4, 1.0, 0.1, 0, 0.28);
}
for (const [name, ko, fn] of [['cross.gather', '건넘 · 종빛이 모인다', crossGather], ['cross.ring', '건넘 · 종빛 고리', crossRing], ['cross.lift', '건넘 · 떠오르는 티끌', crossLift], ['cross.dull', '건넘 · 둔한 종', crossDull],
  ['cross.open', '건넘 · 그 밤이 열린다', crossOpen], ['cross.spark', '건넘 · 고리 불티', crossSpark], ['cross.arrive', '건넘 · 둘째 종', crossArrive], ['cross.glow', '건넘 · 남은 빛', crossGlow]]) {
  const p = { id: PRESET_LIST.length, name, group: 'holy', ko, fn, args: 'self', sfx: [], feel: '— (the crossing drives sound and feel: src/v2/game/crossing.js)' }; PRESET_LIST.push(p); PRESET_IDS[p.name] = p.id; PRESETS[p.name] = p;
}

// ═════════════ MAGIC of chapter 1 — SOUND MADE VISIBLE (MAGIC lane, 2026-11-29; docs/v2/FX.md 16) ═════════════
// The ring of every preset below is a WORLD RING (fx.rings, worldrings.js): it runs over floor, walls, pillars and people, composed from the frame's
// depth - never a flat decal. One family: silver-white = the echo that searches · gold = the bell that answers · cold blue-white = the dead and the
// queen's voice · amber = Sera's lantern. Things that are sent off leave UPWARD (motes, veils, feathers); nothing explodes.
// Screen feel: only what is written here (small); sounds: fx.sfx names 'magic.echo*' / 'magic.knell.*' / 'magic.lantern.*' / 'magic.queen.*' (fxbridge.js).
export const KNELL_T = [0.05, 1.0, 1.95];   // the three tolls of the knell that sends the queen off (seconds of the effect clock after the knell)
export const KNELL_LEN = 3.4;
const MG = {
  silverL: [0.75, 0.88, 1], goldL: [1, 0.8, 0.42], coldL: [0.55, 0.8, 1], amberL: [1, 0.66, 0.3], lantPool: [1, 0.66, 0.3, 0.62],
  // world rings
  echo: RG({ r1: 260, dur: 0.35, hold: 0.2, col: [0.78, 0.9, 1.15], str: 0.95, width: 2.2, ky: 0.35, gap: 30, gapStr: 0.3 }),
  echoNone: RG({ r1: 260, dur: 0.35, hold: 0.3, col: [0.6, 0.7, 0.92], str: 0.8, width: 2.2, ky: 0.35, gap: 30, gapStr: 0.22, soft: 1 }),
  bronze: RG({ r0: 10, r1: 300, dur: 0.254, hold: 0.26, col: [1.5, 0.82, 0.3], str: 1.0, width: 3.6, ky: 0.35, gap: 34, gapStr: 0.45, ease: 0, spare: 1, base: 60 }),   // PIECE 4: Bran's hammer on the shield (play/bran.js bronzeRing: 1180 px/s to r 300)
  ping: RG({ r0: 8, r1: 52, dur: 0.24, hold: 0.1, col: [0.9, 1.0, 1.25], str: 0.9, width: 2, ky: 0.6 }),
  long: RG({ r1: 420, dur: 0.6, hold: 0.25, col: [1.5, 1.08, 0.36], str: 0.9, width: 2.6, ky: 0.45, gap: 46, gapStr: 0.3, dim: 0.35 }),
  toll: RG({ r0: 30, r1: 1500, dur: 1.5, hold: 0.1, col: [1.55, 1.1, 0.36], str: 1.15, width: 3.4, ky: 0.8, gap: 90, gapStr: 0.4, ease: 0, dim: 0.55 }),
  tollSmall: RG({ r1: 300, dur: 0.5, hold: 0.25, col: [1.5, 1.08, 0.36], str: 0.9, width: 2.6, ky: 0.5, gap: 40, gapStr: 0.3 }),
  dome: RG({ r1: 190, dur: 0.5, hold: 4.5, fade: 0.5, col: [1.4, 0.8, 0.26], str: 0.8, width: 3.2, ky: 1, fill: 0.5, rest: 0.5 }),
  widen: RG({ r0: 40, r1: 1600, dur: 3.0, hold: 0.2, col: [1.55, 1.1, 0.36], str: 1.05, width: 3.0, ky: 0.85, ease: 0, dim: 0.72, fill: 0.3 }),   // (fill: what the ring has passed stays lit by the bell for as long as it runs)
  sweep: RG({ r0: 24, r1: 205, dur: 0.2, hold: 0.14, col: [0.55, 0.85, 1.4], str: 1.1, width: 3, ky: 0.3, gap: 26, gapStr: 0.6, ease: 0, spare: 1, base: 40 }),
  scream: RG({ r0: 12, r1: 235, dur: 0.25, hold: 0.14, col: [0.6, 0.88, 1.4], str: 1.2, width: 3.4, ky: 0.7, gap: 34, gapStr: 0.7, ease: 0, spare: 1, base: 118 }),
  screamRed: RG({ r0: 4, r1: 235, dur: 0.27, hold: 0.1, col: [2.0, 0.3, 0.14], str: 0.85, width: 2.2, ky: 0.7, ease: 0, spare: 1, base: 118 }),
  // MAGICFIX: THE BURST - on the tick the scream hurts, her voice STANDS from her mouth to the reach: a shell that is at the reach at once (r0 = r1), cold light on everything
  // inside it (fill) and the danger colour in its edge, gone in a fifth of a second. The rings above run after it as its echo (they took 0.22 s to reach a hero at 170 px).
  screamBurst: RG({ r0: 235, r1: 235, dur: 0.02, hold: 0.2, col: [0.62, 0.9, 1.45], str: 1.15, width: 3.6, ky: 0.7, fill: 0.8, ease: 0, spare: 1, base: 118 }),
  screamBurstRed: RG({ r0: 229, r1: 229, dur: 0.02, hold: 0.16, col: [2.0, 0.3, 0.14], str: 0.8, width: 2.2, ky: 0.7, ease: 0, spare: 1, base: 118 }),
  tear: RG({ r0: 10, r1: 520, dur: 0.6, hold: 0.15, col: [0.6, 0.88, 1.4], str: 1.0, width: 3, ky: 0.5, gap: 40, gapStr: 0.4, dim: 0.5 }),
  // FX3: THE SWEEP'S BURST - the rules test the WHOLE fan on every strike tick (sim._atkHits), so a hero anywhere in it is hurt on the first one while the first crescent was
  // 37 px out (its light reached a hero at 150 px 0.17 s late). On the strike tick the whole fan lights at once: a shell that stands at the reach (r0 = r1), cut to the rules'
  // 210 degrees (fx.rings.sector), pale cold light on floor and bodies inside it (fill), gone with the strike window. The travelling crescents above are its afterglow.
  sweepBurst: RG({ r0: 205, r1: 205, dur: 0.02, hold: 0.2, col: [0.58, 0.87, 1.42], str: 1.25, width: 3, ky: 0.3, fill: 0.9, ease: 0, spare: 1, base: 40 }),
  // quads
  silverGlow: [0.5, 0.62, 0.85, 0.5], goldGlow: [1.4, 1.0, 0.35, 0.55], goldRing: [2.2, 1.6, 0.5, 0.9], white: [1.5, 1.4, 1.2, 0.6], postGlow: [0.5, 0.78, 1.5, 0.66], postCore: [1.3, 1.65, 2.3, 0.9],   // (FX3: the echo's silver-blue - they were the warm gold of the hall's own lamps and could not be told from them)
 
  amberGlow: [1.5, 0.85, 0.28, 0.6], coldGlow: [0.5, 0.8, 1.4, 0.55], coldRing: [0.7, 1.3, 2.3, 0.9], tearA: [2.2, 2.8, 3.4, 1], tearB: [0.4, 0.8, 1.8, 1], bellA: [3.4, 2.7, 1.2, 0.95], bellB: [1.7, 0.95, 0.2, 0.9],
  // particles
  glint: E({ sprite: SPR.STAR, size: 30, grow: 1.7, life: 0.18, spin: [-2, 2], c0: [1.5, 1.8, 2.3, 0.9], c1: [0.7, 1, 1.7, 0], pri: 1, min: 1 }),
  glintG: E({ sprite: SPR.STAR, size: 34, grow: 1.7, life: 0.22, spin: [-2, 2], c0: [2.4, 1.9, 0.9, 0.9], c1: [1.8, 1.0, 0.3, 0], pri: 1, min: 1 }),
  glintA: E({ sprite: SPR.STAR, size: 44, grow: 1.8, life: 0.26, spin: [-2, 2], c0: [2.6, 1.6, 0.6, 0.95], c1: [1.8, 0.8, 0.2, 0], pri: 1, min: 1 }),
  shake: E({ sprite: SPR.CORE, n: 7, shape: 3, rad: 16, h: [10, 84], speed: [20, 70], vy: [24, 96], grav: -40, drag: 1.6, life: [0.35, 0.75], size: [3, 6], c0: [1.6, 1.9, 2.6, 0.95], c1: [0.6, 0.9, 1.8, 0], min: 2 }),
  drift: E({ sprite: SPR.CORE, n: 1, shape: 3, rad: 20, h: [8, 90], speed: [4, 16], vy: [12, 36], drag: 0.6, life: [0.6, 1.0], size: [2.5, 4.5], c0: [1.5, 1.8, 2.5, 0.8], c1: [0.6, 0.9, 1.8, 0], fadeIn: 0.15, min: 1 }),
  driftA: E({ sprite: SPR.CORE, n: 1, shape: 3, rad: 22, h: [8, 90], speed: [4, 14], vy: [8, 26], drag: 0.6, life: [0.7, 1.1], size: [2.5, 4.5], c0: [2.4, 1.4, 0.5, 0.85], c1: [1.6, 0.7, 0.15, 0], fadeIn: 0.15, min: 1 }),
  dust: E({ sprite: SPR.CORE, n: 24, shape: 3, rad: 168, h: [8, 150], speed: [3, 14], vy: [3, 14], drag: 0.2, life: [1.5, 2.3], size: [2.2, 4.6], c0: [2.0, 1.3, 0.5, 0.8], c1: [1.3, 0.7, 0.2, 0], fadeIn: 0.3, cv: 0.2 }),
  trail: E({ sprite: SPR.CORE, n: 3, shape: 1, speed: [6, 30], life: [0.25, 0.5], size: [4, 8], c0: [2.6, 1.6, 0.6, 0.95], c1: [1.8, 0.8, 0.2, 0] }),
  crack: E({ sprite: SPR.SHARD, add: 0.7, n: 16, shape: 2, rad: 186, speed: [10, 60], vy: [40, 150], grav: 620, drag: 0.6, life: [0.35, 0.7], size: [4, 8], spin: [-10, 10], c0: [2.2, 1.3, 0.45, 1], c1: [1.2, 0.5, 0.1, 0], floor: 2 }),
  veil: E({ sprite: SPR.SMOKE, add: 0.55, n: 7, shape: 3, rad: 26, h: [10, 110], speed: [4, 20], vy: [90, 190], grav: -60, drag: 0.5, life: [0.8, 1.3], size: [26, 44], grow: 0.55, stretch: 2.2, c0: [0.85, 0.95, 1.2, 0.42], c1: [1.3, 1.1, 0.7, 0], fadeIn: 0.12 }),
  soul: E({ sprite: SPR.CORE, n: 22, shape: 3, rad: 34, h: [0, 120], speed: [6, 34], vy: [110, 250], grav: -90, drag: 0.5, life: [0.7, 1.25], size: [3.5, 7.5], c0: [1.9, 2.1, 2.6, 0.95], c1: [2.4, 1.7, 0.6, 0], fadeIn: 0.08 }),
  feather: E({ sprite: SPR.PLUME, add: 0.35, n: 5, shape: 3, rad: 30, h: [40, 120], speed: [10, 40], vy: [70, 150], grav: -30, drag: 0.8, life: [1.0, 1.6], size: [7, 12], spin: [-5, 5], c0: [0.92, 0.96, 1.1, 0.95], c1: [1.2, 1.05, 0.8, 0], min: 2 }),
  gatherBell: E({ sprite: SPR.CORE, n: 12, shape: 4, rad: 150, life: [0.4, 0.7], size: [4, 8], c0: [2.2, 2.0, 1.6, 0], c1: [3.4, 2.7, 1.2, 1] }),
  leave: E({ sprite: SPR.CORE, n: 16, shape: 3, rad: 26, h: [0, 100], speed: [6, 30], vy: [110, 240], grav: -80, drag: 0.5, life: [0.6, 1.1], size: [3.5, 7], c0: [2.6, 2.1, 1.0, 0.95], c1: [2.2, 1.2, 0.3, 0], fadeIn: 0.06 }),
  postSpark: E({ sprite: SPR.CORE, n: 10, shape: 1, speed: [30, 120], vy: [30, 120], grav: -50, drag: 1.2, life: [0.5, 0.9], size: [3, 6], c0: [3.2, 2.4, 0.9, 0.95], c1: [2.2, 1.1, 0.3, 0] }),
  voice: E({ sprite: SPR.STREAK, stretch: 3.2, n: 14, spread: 1.7, speed: [520, 900], drag: 3.4, life: [0.18, 0.32], size: [7, 12], grow: 0.5, c0: [1.6, 2.4, 3.2, 0.95], c1: [0.4, 0.9, 2.4, 0] }),
  shriek: E({ sprite: SPR.STREAK, stretch: 3.4, n: 22, shape: 1, speed: [560, 980], drag: 3.2, life: [0.2, 0.36], size: [8, 13], grow: 0.5, c0: [1.8, 2.5, 3.3, 0.95], c1: [0.5, 1.0, 2.5, 0] }),
  chill: E({ sprite: SPR.SMOKE, add: 0.3, n: 5, shape: 2, rad: 30, speed: [60, 160], drag: 2.2, life: [0.5, 0.9], size: [44, 70], grow: 1.7, c0: [0.6, 0.85, 1.15, 0.3], c1: [0.45, 0.7, 1.0, 0], fadeIn: 0.1 }),
  glass: E({ sprite: SPR.SHARD, add: 0.75, n: 26, shape: 2, rad: 190, speed: [10, 70], vy: [60, 220], grav: 900, drag: 0.5, life: [0.45, 0.85], size: [5, 10], spin: [-12, 12], c0: [1.5, 2.2, 3.0, 1], c1: [0.5, 1.0, 2.2, 0], floor: 2 }),
  aura: E({ sprite: SPR.SMOKE, add: 0.25, n: 2, shape: 2, rad: 34, speed: [8, 30], vy: [2, 14], drag: 1.2, life: [1.4, 2.2], size: [40, 64], grow: 1.5, c0: [0.5, 0.72, 1.0, 0.15], c1: [0.4, 0.6, 0.9, 0], fadeIn: 0.4 }),
  auraFeather: E({ sprite: SPR.PLUME, add: 0.3, n: 1, shape: 3, rad: 46, h: [60, 170], speed: [4, 18], vy: [-26, -8], drag: 0.4, life: [1.6, 2.4], size: [6, 10], spin: [-3, 3], c0: [0.85, 0.92, 1.1, 0.8], c1: [0.7, 0.8, 1.0, 0], fadeIn: 0.2, min: 1 }),
  tearMote: E({ sprite: SPR.CORE, n: 18, shape: 3, rad: 14, h: [0, 230], speed: [10, 60], vy: [20, 120], drag: 1.0, life: [0.4, 0.9], size: [3, 7], c0: [2.0, 2.6, 3.3, 0.95], c1: [0.5, 1.1, 2.5, 0] }),
};
const KM = { KNELL: 16, LANT: 17, VOICE: 18 };
/** THE ECHO. (x, y, z) = the hero's feet · pow = the radius the rules search / 260; negative = it found nothing (the ring lets go softly). */
function bellEcho(fx, x, y, z, dx, dz, pow) {
  const none = pow < 0, r = 260 * Math.abs(pow);
  fx.rings.play(none ? MG.echoNone : MG.echo, x, y + 60, z, Math.sqrt(r * r + 441) / 260, 1);   // (the shell stands 60 px up with ky 0.35: its foot on the floor is exactly r)
  fx.particles.emit(MG.glint, x + dx * 16, y + 66, z + dz * 16, 0, 1, 0, 1, y);
  fx.light(x, y + 70, z, 320, MG.silverL, none ? 0.45 : 0.8, 0.3, 0, 0);
  fx.sfx(none ? 'magic.echo.none' : 'magic.echo', x, y + 60, z, 1);
}
/** PIECE 4: the hammer falls on the back of the shield: a bronze ring, sparks off the boss, dust round his feet. The rules play the sound */
function branBell(fx, x, y, z, dx, dz, pow) {
  fx.rings.play(MG.bronze, x, y + 60, z, Math.max(0.2, pow), 1); fx.particles.emit(S.gold, x + dx * 24, y + 62, z + dz * 24, dx, 0.5, dz, 0.8, y); fx.particles.emit(S.stepDust, x, y, z, 0, 1, 0, 2.4, y);
  fx.light(x + dx * 20, y + 66, z + dz * 20, 360, MG.goldL, 1.1, 0.34, 0, 0);
}
/** a hidden thing the echo has found: struck visible. (x, y, z) = its feet · pow = 1, 2, 3: the first, second, third found (the ping climbs) */
function bellFound(fx, x, y, z, dx, dz, pow) {
  fx.rings.play(MG.ping, x, y + 50, z, 1, 1);
  fx.particles.emit(MG.shake, x, y, z, 0, 1, 0, 1, y); fx.particles.emit(MG.glint, x, y + 64, z, 0, 1, 0, 1, y);
  if (pow < 3.5) fx.sfx(pow >= 3 ? 'magic.echo.ping3' : pow >= 2 ? 'magic.echo.ping2' : 'magic.echo.ping1', x, y + 50, z, 1);   // (a fourth and later ghost gets the picture, not a fourth ping: three notes are the phrase)
}
/** a mote off a marked ghost (pow >= 1 silver: revealed by the echo · < 1 amber: held by the lantern). No sound. */
function markDrift(fx, x, y, z, dx, dz, pow) { fx.particles.emit(pow >= 1 ? MG.drift : MG.driftA, x, y, z, 0, 1, 0, 1, y); }
/** THE LONG RING of the hand bell, away from any crossing: one gold ring from the shard. No sound of its own (the rules toll). */
function bellLong(fx, x, y, z, dx, dz, pow) {
  fx.rings.play(MG.long, x, y + 60, z, 1, Math.min(1.2, pow));
  fx.particles.emit(MG.glintG, x + dx * 16, y + 66, z + dz * 16, 0, 1, 0, 1, y);
  fx.light(x, y + 80, z, 460, MG.goldL, 1.0, 0.5, 0, 0);
}
/** THE KNELL. (x, y, z) = the hero · (tx, ty, tz) = the kneeling enemy's feet · pow >= 1 = the queen (three tolls, KNELL_T), < 1 = a lesser one (one toll, it leaves upward) */
function bellKnell(fx, x, y, z, dx, dz, pow, tx, ty, tz) {
  const P = fx.particles;
  if (pow < 1) {
    fx.rings.play(MG.tollSmall, tx, ty + 60, tz, 1, 1);
    fx.meshes.spawn(MESH.BELL, MODE.BELL, tx, ty + 170, tz, 1, 0, 0, 0, 1, 0, 52, 66, 52, 1.2, MG.bellA, MG.bellB, 1, 9);
    P.emit(MG.leave, tx, ty + 8, tz, 0, 1, 0, 1, ty); if (fx.tier !== 'low') P.emit(MG.feather, tx, ty + 30, tz, 0, 1, 0, 0.6, ty);
    fx.light(tx, ty + 120, tz, 520, MG.goldL, 1.3, 0.7, 0, 0);
    if (fx.feelOn) fx.trauma(0.1, 0, 1, 0);
    fx.sfx('magic.knell.small', tx, ty + 120, tz, 1); return;
  }
  const s = fx.seqs.get(KM.KNELL, tx, ty, tz, dx, dz, pow, x, y, z); if (!s) return;
  fx.meshes.spawn(MESH.BELL, MODE.BELL, tx, ty + 236, tz, 1, 0, 0, 0, 1, 0, 104, 132, 104, KNELL_LEN, MG.bellA, MG.bellB, 1, 5);   // a great bell of light takes shape over her
  fx.quads.billboard(Q.GLOW, tx, ty + 236, tz, 150, KNELL_LEN, MG.goldGlow, 0.5, 1.2, 0.5);
  P.emit(MG.gatherBell, tx, ty + 236, tz, 0, 1, 0, 1.6, ty);
}
STEP[KM.KNELL] = (fx, s) => {
  const x = s.x, y = s.y, z = s.z, P = fx.particles, by = y + 236;
  if (s.ph < 3 && s.t >= KNELL_T[s.ph]) {
    const i = s.ph++;
    fx.rings.play(MG.toll, x, y + 150, z, 1, 1 - i * 0.04);                                  // the toll runs through the whole hall over floor, walls and pillars
    fx.light(x, by, z, 1300, MG.goldL, 1.5 + i * 0.3, 0.9, 0, 0);
    bRing(fx, x, by - 50, z, 140 + i * 34, 0.5, MG.goldRing);
    P.emit(MG.veil, x, y + 16, z, 0, 1, 0, 1 + i * 0.5, y); P.emit(MG.soul, x, y + 8, z, 0, 1, 0, 1 + i * 0.6, y);   // more of her leaves upward with every toll, drawn into the bell
    if (fx.tier !== 'low') P.emit(MG.feather, x, y + 30, z, 0, 1, 0, 1 + i * 0.5, y);
    P.emit(MG.gatherBell, x, by, z, 0, 1, 0, 1 + i * 0.5, y);
    if (fx.feelOn) { const F = fx.feel; fx.trauma(i === 2 ? 0.22 : 0.16, 0, 1, 0); if (i === 0) { F.slowMo(0.45, 0.5); F.zoomPunch(0.04, 0.5); } if (i === 2) F.flash(1, 0.9, 0.62, 0.2, 3); }
    fx.sfx(i === 0 ? 'magic.knell.toll1' : i === 1 ? 'magic.knell.toll2' : 'magic.knell.toll3', x, by, z, 1);
    if (i === 0) fx.sfx('magic.knell.breath', x, y + 80, z, 1);
    if (i === 2) {                                                                          // the bell and she are light; the hall's cold tone warms for a few seconds
      fx.quads.billboard(Q.GLOW, x, by, z, 200, 1.3, MG.white, 0.6, 1.4, 0.05); fx.quads.billboard(Q.GLOW, x, y + 70, z, 120, 1.0, MG.white, 0.8, 1.3, 0.05);
      fx.meshes.spawn(MESH.TUBE, MODE.BEAM, x, y, z, 1, 0, 0, 0, 1, 0, 44, 250, 44, 1.2, MG.bellA, MG.bellB, 1, 0.8);
      // (MAGICFIX: the warm grade of the whole picture is gone - fx.rings.grade(1.2, 1.03, 0.78, 0.55, 4.5). Nobody could see it, and it kept the frame going through the ring
      // pass for 4.5 s after the last toll's ring had left; the pass now ends with the last ring, 3.55 s after the knell begins instead of about 6.5 s)
      fx.sfx('magic.knell.shimmer', x, by, z, 1);
    }
  }
  return s.t > KNELL_LEN;
};
/** A KNELL HUNG ON A BELL POST. (x, y, z) = the bell on the post · pow >= 1 = it is hung now (a toll) · < 1 = only the standing light (the scene places it again after a clear). fx.last = its handle
 *  FX3: the standing light is the bell's own - silver-blue (the echo's colour, not the lamps' gold), with a thin ring on the floor in front of the post when the scene names that
 *  spot ((tx, ty, tz), ty below the bell); the thin beam over it and the beat along the four are 'bell.post.beat' (the scene's clock). The toll of a knell hung now stays gold. */
function bellPost(fx, x, y, z, dx, dz, pow, tx, ty, tz) {
  fx.ring = ty < y - 1 ? fx.quads.ground(Q.RING, tx, ty, tz, 30, 30, 0, 3600, F3.postRing, 1, 1, 0, 0, 1, 0, 0, 0.5) : -1;   // (its handle: magic.js puts it out while a talk's picture is up)
  fx.quads.billboard(Q.GLOW, x, y, z, 17, 3600, MG.postCore, 1, 1, 0.5); fx.last = fx.quads.billboard(Q.GLOW, x, y, z, 62, 3600, MG.postGlow, 1, 1, 0.5);
  if (pow < 1) return;
  fx.rings.play(MG.tollSmall, x, y, z, 1, 1); fx.light(x, y, z, 520, MG.goldL, 1.3, 0.8, 0, 0); fx.particles.emit(MG.postSpark, x, y, z, 0, 1, 0, 1, y - 120);
  fx.sfx('magic.knell.post', x, y, z, 1);
}
/** SERA'S LANTERN. (x, y, z) = the middle of the light on the floor · pow = the radius the rules hold ghosts in / 190 · (tx, ty, tz) = the lantern it comes from */
function seraLantern(fx, x, y, z, dx, dz, pow, tx, ty, tz) {
  const P = fx.particles, r = 190 * pow, s = fx.seqs.get(KM.LANT, x, y, z, dx, dz, pow, tx, ty, tz);
  fx.quads.billboard(Q.GLOW, tx, ty, tz, 74, 0.45, MG.amberGlow, 0.5, 1.7, 0.02); P.emit(MG.glintA, tx, ty, tz, 0, 1, 0, 1, y);   // the lantern is struck
  for (let i = 1; i <= 5; i++) { const k = i / 6; P.emit(MG.trail, tx + (x - tx) * k, ty + (y + 60 - ty) * k, tz + (z - tz) * k, 0, 1, 0, 1, y); }   // its light crosses to the spot
  fx.rings.play(MG.dome, x, y, z, pow, 1);                                                                                     // the dome: its edge on the floor is r
  const h = s ? fx.lights.add(tx, ty, tz, r * 2.5, MG.amberL, 1.25, 5.0, 0.1, 1) : fx.light(tx, ty, tz, r * 2.5, MG.amberL, 1.25, 5.0, 0.1, 1);
  if (s) { s.h2 = h; s.a = LANT_A; if (fx.lightPools) s.h1 = fx.quads.ground(Q.GLOW, x, y, z, r * 1.875, r * 1.875, 0, 5.0, MG.lantPool, 1, 1, 0, 0, 1, 0, 0, 0.12); }   // its pool lies in the middle of the ring; STEP keeps its handle: two pools that overlap share the floor
  P.emit(MG.dust, x, y + 4, z, 0, 1, 0, pow, y);
  fx.sfx('magic.lantern.strike', tx, ty, tz, 1);
}
const LANT_A = 0.62;
STEP[KM.LANT] = (fx, s) => {
  if (s.h1 >= 0) {   // two lanterns on one floor: each gives as much less as they stand over one another (they added up and the stone burned out to flat yellow)
    let v = 0; const L = fx.seqs.list, R = 1 / (380 * 380 * s.pow * s.pow); for (let i = 0; i < fx.seqs.cap; i++) { const o = L[i]; if (!o.on || o === s || o.kind !== KM.LANT) continue; const dx = o.x - s.x, dz = o.z - s.z, q = 1 - (dx * dx + dz * dz) * R; if (q > 0) v += q * Math.min(1, o.t * 5) * Math.max(0, Math.min(1, (5 - o.t) * 2)); }
    const a = LANT_A / (1 + v); if (Math.abs(a - s.a) > 0.002) { s.a += (a - s.a) * Math.min(1, fx.seqs.dt * 9); fx.quads.level(s.h1, s.a); }
  }
  if (s.t < 0.45) { const k = s.t / 0.45, e = k * k * (3 - 2 * k); fx.lights.move(s.h2, s.tx + (s.x - s.tx) * e, s.ty + (s.y + 86 - s.ty) * e, s.tz + (s.z - s.tz) * e); }   // the light swings from the lantern to the spot: what it lights swings once
  else if (s.ph === 0) { s.ph = 1; fx.lights.move(s.h2, s.x, s.y + 86, s.z); }
  if (s.ph === 1 && s.t >= 1.5) { s.ph = 2; fx.particles.emit(MG.dust, s.x, s.y + 4, s.z, 0, 1, 0, s.pow, s.y); }
  if (s.ph === 2 && s.t >= 3.0) { s.ph = 3; fx.particles.emit(MG.dust, s.x, s.y + 4, s.z, 0, 1, 0, s.pow * 0.7, s.y); }
  return s.t > 5.0;
};
/** the lantern's light ends: the rim breaks (the scene plays it half a second before the rules let the ghosts go) */
function seraLanternEnd(fx, x, y, z, dx, dz, pow) { fx.particles.emit(MG.crack, x, y + 4, z, 0, 1, 0, 1, y); fx.sfx('magic.lantern.crack', x, y, z, 1); }
/** THE QUEEN'S VOICE. (x, y, z) = her feet, (dx, dz) = where she faces · 울음 물결: pow = the reach of the rules / 205, a fan of 210 degrees - the whole fan lights on the tick it hurts (the burst), three crescents sweep out after it */
function queenSweep(fx, x, y, z, dx, dz, pow) {
  const s = fx.seqs.get(KM.VOICE, x, y, z, dx, dz, pow, x, y, z), r = 205 * pow, k = Math.sqrt(r * r + 144) / 205;
  const hb = fx.rings.play(MG.sweepBurst, x, y + 40, z, k, 1); fx.rings.sector(hb, dx, dz, 1.8326);   // FX3: the burst first (when the pool is short it is the last crescent that goes without)
  const h = fx.rings.play(MG.sweep, x, y + 40, z, k, 1); fx.rings.sector(h, dx, dz, 1.8326);
  if (s) { s.a = 0; s.b = k; }
  sparkDir(fx, MG.voice, x + dx * 20, y + 96, z + dz * 20, dx, dz, 0.05, 1);
  back(fx, x, y + 104, z); fx.quads.billboard(Q.GLOW, BH[0], BH[1], BH[2], 60, 0.3, MG.coldGlow, 0.6, 1.6, 0.02);   // (FX: behind her - she is seen against it)
  fx.light(x + dx * 60, y + 80, z + dz * 60, 520, MG.coldL, 0.7, 0.4, 0, 0);
  feel(fx, 0, 0, 0.14, dx, dz); fx.sfx('magic.queen.sweep', x, y + 90, z, 1);
}
/** 비명: her voice stands from her mouth to the reach on the tick it hurts (the burst), then rings run out after it - cold, with the danger colour inside every one (it cannot be guarded). pow = the reach of the rules / 235 */
function queenScream(fx, x, y, z, dx, dz, pow) {
  const s = fx.seqs.get(KM.VOICE, x, y, z, dx, dz, pow, x, y, z), r = 235 * pow, k = Math.sqrt(r * r + 6823) / 235;   // (the mouth is 118 px up, ky 0.7)
  fx.rings.play(MG.screamBurst, x, y + 118, z, k, 1);   // the burst first: when the pool is short (low tier: four rings) it is the echo's last ring that goes without
  fx.rings.play(MG.scream, x, y + 118, z, k, 1); fx.rings.play(MG.screamRed, x, y + 118, z, k, 1); if (fx.tier !== 'low') fx.rings.play(MG.screamBurstRed, x, y + 118, z, k, 1);
  if (s) { s.a = 1; s.b = k; }
  fx.particles.emit(MG.shriek, x, y + 118, z, 0, 1, 0, 1, y); if (fx.tier !== 'low') fx.particles.emit(MG.chill, x, y + 10, z, 0, 1, 0, 1, y);
  back(fx, x, y + 118, z); bRing(fx, BH[0], BH[1], BH[2], 90, 0.3, MG.coldRing);
  fx.light(x, y + 120, z, 640, MG.coldL, 1.6, 0.45, 0, 0);
  fx.sfx('magic.queen.scream', x, y + 118, z, 1);
}
STEP[KM.VOICE] = (fx, s) => {   // the second and third ring of a voice, 0.07 s apart
  if (s.ph < 2 && s.t >= 0.07 * (s.ph + 1)) {
    s.ph++;
    if (s.a < 0.5) { const h = fx.rings.play(MG.sweep, s.x, s.y + 40, s.z, s.b, 0.85 - s.ph * 0.12); fx.rings.sector(h, s.dx, s.dz, 1.8326); }
    else fx.rings.play(MG.scream, s.x, s.y + 118, s.z, s.b, 0.9 - s.ph * 0.12);
  }
  return s.ph >= 2;
};
/** her song is broken (the kneel): the rings she has in the air shatter. (x, y, z) = her feet */
function queenShatter(fx, x, y, z, dx, dz, pow) {
  fx.particles.emit(MG.glass, x, y + 78, z, 0, 1, 0, 1, y); if (fx.tier !== 'low') fx.particles.emit(MG.chill, x, y + 10, z, 0, 1, 0, 1, y);
  fx.rings.play(MG.echoNone, x, y + 78, z, 0.78, 0.9);
  fx.light(x, y + 90, z, 420, MG.coldL, 0.9, 0.35, 0, 0);
  fx.sfx('magic.queen.shatter', x, y + 78, z, 1);
}
/** her flight into 1697 and her return: a tear of light she passes through. (x, y, z) = the foot of the tear · dx > 0 = she comes back (cold), < 0 = she flees (the same cold: it is her voice) */
function queenTear(fx, x, y, z, dx, dz, pow) {
  fx.meshes.spawn(MESH.TUBE, MODE.BEAM, x, y, z, 1, 0, 0, 0, 1, 0, 11, 250, 34, 0.75, MG.tearA, MG.tearB, 1, 0.5);
  fx.quads.billboard(Q.GLOW, x, y + 120, z, 130, 0.6, MG.coldGlow, 0.5, 1.5, 0.03);
  fx.rings.play(MG.tear, x, y + 110, z, 1, 1);
  fx.particles.emit(MG.tearMote, x, y, z, 0, 1, 0, 1, y); if (fx.tier !== 'low') fx.particles.emit(MG.feather, x, y + 40, z, 0, 1, 0, 0.8, y);
  fx.light(x, y + 120, z, 700, MG.coldL, 1.5, 0.6, 0, 0);
}
/** her presence while she stands: a faint cold mist at her feet and a feather drifting down (the scene asks twice a second; off at the low tier). No sound. */
function queenAura(fx, x, y, z) { fx.particles.emit(MG.aura, x, y + 8, z, 0, 1, 0, 1, y); fx.particles.emit(MG.auraFeather, x, y, z, 0, 1, 0, 1, y); }
/** THE ENDING'S RING OVER THE ROOFS: ONE thin gold ring from the big bell out to pow x 1,600 px in 3 s, fading as it goes. No veil, no slow motion, no sound of its own. */
function bellWiden(fx, x, y, z, dx, dz, pow) { fx.rings.play(MG.widen, x, y, z, pow, 1); fx.light(x, y, z, 900, MG.goldL, 1.2, 0.9, 0, 0); }
// (bell.echo.none, bell.found.2 / .3 and bell.knell.small are the pictures the scene asks for by strength - bell.echo with a negative strength, bell.found 2 / 3,
// bell.knell below 1 - as presets of their own, so that every sound is declared by a preset that asks for it when it is played once: tools/v2/fx_check.mjs)
for (const [name, ko, fn, args, sfx, fl] of [
  ['bell.echo', '메아리 · 은빛 고리', bellEcho, 'self', ['magic.echo'], '— (the rules add a 3 px shake)'],
  ['bell.echo.none', '메아리 · 아무것도 없다', (fx, x, y, z, dx, dz, pow) => bellEcho(fx, x, y, z, dx, dz, -Math.abs(pow)), 'self', ['magic.echo.none'], '—'],
  ['iron.dull', '검은 쇠 · 먹히지 않은 타격', ironDullP, 'aim', [], 'trauma 0.10'],
  ['bran.bell', '브란 · 방패를 치는 망치', branBell, 'self', [], '— (the rules shake and sound)'],
  ['bell.found', '메아리 · 드러난 유령', bellFound, 'self', ['magic.echo.ping1'], '—'],
  ['bell.found.2', '메아리 · 드러난 둘째', (fx, x, y, z, dx, dz) => bellFound(fx, x, y, z, dx, dz, 2), 'self', ['magic.echo.ping2'], '—'],
  ['bell.found.3', '메아리 · 드러난 셋째', (fx, x, y, z, dx, dz) => bellFound(fx, x, y, z, dx, dz, 3), 'self', ['magic.echo.ping3'], '—'],
  ['bell.mark', '드러난 · 붙들린 것의 티끌', markDrift, 'self', [], '—'],
  ['bell.long', '긴 종 · 금빛 고리', bellLong, 'self', [], '— (the rules toll)'],
  ['bell.knell', '조종 · 여왕을 보낸다', bellKnell, 'aim', ['magic.knell.toll1', 'magic.knell.toll2', 'magic.knell.toll3', 'magic.knell.breath', 'magic.knell.shimmer'], 'toll 1: slowMo 0.45x0.5s · zoomPunch 0.04 · trauma 0.16 / 0.16 / 0.22 · toll 3: flash 0.20'],
  ['bell.knell.small', '조종 · 작은 것을 보낸다', (fx, x, y, z, dx, dz, pow, tx, ty, tz) => bellKnell(fx, x, y, z, dx, dz, 0.5, tx, ty, tz), 'aim', ['magic.knell.small'], 'trauma 0.10'],
  ['bell.post', '조종 · 종 기둥에 건 빛', bellPost, 'self', ['magic.knell.post'], '—'],
  ['sera.lantern', '세라의 등불 · 빛의 지붕', seraLantern, 'aim', ['magic.lantern.strike'], '—'],
  ['sera.lantern.end', '세라의 등불 · 꺼진다', seraLanternEnd, 'self', ['magic.lantern.crack'], '—'],
  ['queen.sweep', '여왕 · 울음 물결', queenSweep, 'self', ['magic.queen.sweep'], 'trauma 0.14'],
  ['queen.scream', '여왕 · 비명', queenScream, 'self', ['magic.queen.scream'], '— (the rules shake 12 px)'],
  ['queen.shatter', '여왕 · 노래가 깨진다', queenShatter, 'self', ['magic.queen.shatter'], '—'],
  ['queen.tear', '여왕 · 빛의 틈', queenTear, 'self', [], '— (chapter.js drives slow motion and the toll)'],
  ['queen.aura', '여왕 · 서늘한 안개와 깃털', queenAura, 'self', [], '—'],
  ['bell.widen', '맺음 · 지붕을 넘는 고리', bellWiden, 'self', [], '—']]) {
  const p = { id: PRESET_LIST.length, name, group: 'holy', ko, fn, args, sfx, feel: fl }; PRESET_LIST.push(p); PRESET_IDS[p.name] = p.id; PRESETS[p.name] = p;
}

// ───────────────────────── FX3 (2026-11-29): the cast at the mage's staff · each kind's own death · a ghost seen arriving — docs/v2/FX.md 17 ─────────────────────────
// The same language as the MAGIC block above: what arrives gathers inward and downward, what leaves goes up; nothing explodes. Pieces are particles that fall and bounce
// (floor: 2), marks lie on the floor (ground quads), light is cast on the world (fx.light) - no mesh (every piece rides in the particle and quad batches: no draw call is added).
// Counts: a spec's n is scaled by the tier (pri: x 0.6 at low, x 0.7 at mid, x 1 at high; the rest x 0.42 / 0.7 / 1 and by the fill governor) - the low tier gets about half.
const F3 = {
  bloodL: [1.4, 0.15, 0.15], steelL: [0.5, 0.75, 1.1], sporeL: [0.5, 0.8, 0.3],
  castRing: [2.4, 0.3, 0.24, 0.95], castGlow: [1.7, 0.16, 0.2, 0.8], coldRing: [0.7, 1.25, 2.2, 0.9], dustPile: [0.52, 0.5, 0.5, 0.3], stain: [0.03, 0.045, 0.02, 0.82], silverGlow: [0.55, 0.75, 1.3, 0.5],
  // the mage's cast: the snap into the bolt, the shatter of a broken cast
  castSnap: E({ sprite: SPR.STREAK, stretch: 2.4, n: 7, spread: 0.5, speed: [220, 420], drag: 3, life: [0.1, 0.2], size: [5, 8], c0: [3.0, 0.5, 0.4, 1], c1: [1.4, 0.05, 0.1, 0], pri: 1 }),
  castShard: E({ sprite: SPR.SHARD, add: 0.6, n: 10, shape: 1, speed: [70, 210], vy: [60, 200], grav: 1100, drag: 0.6, life: [0.45, 0.8], size: [6, 11], spin: [-14, 14], c0: [2.6, 0.5, 0.5, 1], c1: [0.9, 0.05, 0.12, 0], floor: 2, pri: 1 }),
  castPuff: E({ sprite: SPR.SMOKE, add: 0, n: 2, shape: 1, speed: [10, 40], vy: [10, 40], drag: 2.4, life: [0.35, 0.6], size: [26, 40], grow: 1.6, c0: [0.2, 0.03, 0.06, 0.4], c1: [0.2, 0.03, 0.06, 0], fadeIn: 0.08 }),
  // skeletons: the rest of the bones drop where the body lies and bounce low; dust
  boneDrop: E({ sprite: SPR.BONE, add: 0, n: 8, shape: 1, speed: [50, 160], vy: [40, 190], grav: 1500, drag: 0.4, life: [2.0, 2.8], size: [13, 22], spin: [-10, 10], c0: [0.86, 0.81, 0.72, 1], c1: [0.44, 0.41, 0.36, 1], cv: 0.25, floor: 2, pri: 1 }),
  pileDust: E({ sprite: SPR.SMOKE, add: 0, n: 4, shape: 2, rad: 12, speed: [30, 90], vy: [6, 30], drag: 2.6, life: [0.7, 1.2], size: [40, 62], grow: 1.7, c0: [0.74, 0.72, 0.78, 0.36], c1: [0.6, 0.6, 0.68, 0], fadeIn: 0.1 }),
  crystal: E({ sprite: SPR.SHARD, add: 0.7, n: 8, shape: 1, speed: [90, 260], vy: [80, 240], grav: 1200, drag: 0.5, life: [0.5, 0.9], size: [10, 16], spin: [-14, 14], c0: [2.8, 0.45, 0.5, 1], c1: [1.0, 0.04, 0.12, 0], floor: 2, pri: 1 }),
  // the plague corpse: it sags into a sinking grey-green cloud, spores drift up (no red)
  sag: E({ sprite: SPR.SMOKE, add: 0, n: 7, shape: 3, rad: 26, h: [10, 80], speed: [4, 16], vy: [-46, -14], drag: 1.2, life: [0.9, 1.5], size: [46, 72], grow: 1.5, c0: [0.46, 0.58, 0.28, 0.68], c1: [0.26, 0.34, 0.17, 0], fadeIn: 0.15, floor: 1 }),
  spore: E({ sprite: SPR.CORE, n: 12, shape: 3, rad: 30, h: [4, 60], speed: [10, 26], vy: [14, 46], grav: -14, drag: 0.5, life: [1.1, 1.9], size: [3, 6], c0: [1.1, 1.7, 0.5, 0.9], c1: [0.4, 0.8, 0.2, 0], fadeIn: 0.2 }),
  // the grave ghost: the body draws up into a pale wisp, motes go with it
  wispUp: E({ sprite: SPR.WISP_PALE, aspect: 2.4, n: 2, shape: 3, rad: 10, h: [20, 60], speed: [60, 110], vy: [40, 80], drag: 0.6, life: [0.7, 0.9], size: [34, 48], c0: [0.8, 0.95, 1.2, 0.8], c1: [0.5, 0.7, 1.1, 0], pri: 1, min: 1 }),
  ghostMote: E({ sprite: SPR.CORE, n: 14, shape: 3, rad: 22, h: [10, 110], speed: [20, 60], vy: [60, 150], grav: -60, drag: 0.6, life: [0.5, 0.95], size: [3, 6], c0: [1.5, 1.9, 2.6, 0.95], c1: [0.6, 0.9, 1.9, 0], fadeIn: 0.05 }),
  // the grave-keeper's armour: plates fall apart and bounce, sparks where they land, a blue flame leaves the helmet
  plate: E({ sprite: SPR.SHARD, add: 0.22, n: 8, shape: 1, speed: [90, 210], vy: [60, 200], grav: 1700, drag: 0.5, life: [1.8, 2.4], size: [18, 30], spin: [-9, 9], c0: [0.66, 0.72, 0.86, 1], c1: [0.36, 0.4, 0.5, 1], cv: 0.3, floor: 2, pri: 1 }),
  clatter: E({ sprite: SPR.STREAK, stretch: 2, n: 11, shape: 2, rad: 34, speed: [60, 200], vy: [60, 190], grav: 900, drag: 2, life: [0.14, 0.3], size: [5, 9], c0: [3, 2.4, 1.4, 1], c1: [1.8, 0.6, 0.15, 0] }),
  helmFlame: E({ sprite: SPR.WISP_PALE, aspect: 2.2, n: 1, shape: 3, rad: 4, h: [0, 8], speed: [70, 100], vy: [30, 50], drag: 0.5, life: [0.8, 1.0], size: [40, 52], c0: [0.7, 0.9, 1.3, 0.9], c1: [0.4, 0.6, 1.2, 0], pri: 1, min: 1 }),
  // the bat: a puff of dark tufts, a thump of dust where it drops
  tuft: E({ sprite: SPR.FLAKE, add: 0, n: 9, shape: 1, speed: [50, 170], vy: [20, 120], grav: 520, drag: 1.6, life: [0.45, 0.8], size: [6, 11], spin: [-12, 12], c0: [0.4, 0.3, 0.33, 1], c1: [0.2, 0.15, 0.18, 0], pri: 1 }),
  batPuff: E({ sprite: SPR.SMOKE, add: 0, n: 2, shape: 1, speed: [10, 40], drag: 2.4, life: [0.3, 0.5], size: [26, 38], grow: 1.6, c0: [0.34, 0.29, 0.34, 0.5], c1: [0.24, 0.2, 0.26, 0] }),
  thump: E({ sprite: SPR.SMOKE, add: 0, n: 3, shape: 2, rad: 6, speed: [30, 80], vy: [4, 20], drag: 2.6, life: [0.35, 0.6], size: [22, 34], grow: 1.6, c0: [0.6, 0.58, 0.62, 0.34], c1: [0.5, 0.5, 0.56, 0] }),
  // a ghost arriving: a pale column that draws together into the body; motes pulled into the outline; the wisp of thinning
  riseCol: E({ sprite: SPR.WISP_PALE, aspect: 3.0, n: 2, shape: 3, rad: 8, h: [0, 10], speed: [20, 40], drag: 0.8, life: [0.6, 0.8], size: [44, 58], c0: [0.75, 0.92, 1.25, 0.85], c1: [0.45, 0.65, 1.1, 0], pri: 1, min: 1 }),
  riseIn: E({ sprite: SPR.CORE, n: 18, shape: 4, rad: 84, life: [0.4, 0.62], size: [3, 6.5], c0: [1.4, 1.8, 2.6, 0.95], c1: [0.7, 1.0, 2.0, 0.2], fadeIn: 0.12 }),
  gatherIn: E({ sprite: SPR.CORE, n: 16, shape: 4, rad: 60, life: [0.24, 0.36], size: [4, 8], c0: [1.3, 1.7, 2.5, 0.9], c1: [0.7, 1.0, 2.0, 0.2], fadeIn: 0.1 }),
  eye: E({ sprite: SPR.STAR, size: 17, grow: 1.5, life: 0.2, spin: [-2, 2], c0: [1.6, 2.0, 2.6, 0.95], c1: [0.7, 1.1, 2.0, 0], pri: 1, min: 1 }),
  thinWisp: E({ sprite: SPR.WISP_PALE, aspect: 2.2, n: 1, shape: 3, rad: 6, h: [84, 104], speed: [70, 110], vy: [20, 40], drag: 0.7, life: [0.55, 0.7], size: [30, 40], c0: [0.75, 0.92, 1.2, 0.85], c1: [0.45, 0.65, 1.1, 0], pri: 1, min: 1 }),
  thinMote: E({ sprite: SPR.CORE, n: 6, shape: 3, rad: 18, h: [40, 120], speed: [10, 30], vy: [40, 90], grav: -40, drag: 0.6, life: [0.4, 0.7], size: [2.5, 4.5], c0: [1.2, 1.6, 2.3, 0.8], c1: [0.6, 0.9, 1.8, 0] }),
  // the bell posts: a thin beam of the echo's silver that stands over a hung knell, the beat that runs along the four
  beam: E({ sprite: SPR.STREAK, stretch: 230, n: 1, spread: 0, speed: [42, 58], drag: 0, life: [1.5, 1.9], size: [5.5, 8], grow: 1, c0: [1.2, 1.6, 2.4, 0.8], c1: [0.5, 0.8, 1.7, 0], fadeIn: 0.3, amb: 1, pri: 1, min: 1 }),
  postMote: E({ sprite: SPR.CORE, n: 4, shape: 3, rad: 10, h: [0, 30], speed: [20, 50], vy: [40, 100], grav: -30, drag: 0.8, life: [0.6, 1.0], size: [3, 5.5], c0: [1.6, 2.0, 2.8, 0.95], c1: [0.6, 0.9, 1.9, 0], min: 2 }),
  postRing: [0.9, 1.3, 2.2, 0.75], postBeat: [0.8, 1.15, 2.0, 0.7],
};
const KF = { ARMOR: 19, BAT: 20, RISE: 21 };
/** THE MAGE'S CAST snaps shut into the bolt. (x, y, z) = the staff's crystal · (dx, dz) = where the bolt goes · pow = the ring's radius now / 32. No sound: the shot brings its own. */
function mageCast(fx, x, y, z, dx, dz, pow) {
  fx.quads.ground(Q.RUNE, x, y, z, 32 * pow, 32 * pow, 0, 0.14, F3.castRing, 1, 0.1, 0, DECAL.BLOOD, 1, 16, 0, 0);   // the ring of script closes on the crystal
  fx.quads.billboard(Q.GLOW, x, y, z, 34, 0.16, F3.castGlow, 0.5, 1.5, 0);
  sparkDir(fx, F3.castSnap, x, y, z, dx, dz, 0.05, 1);
}
/** a cast is broken (the bell's echo silenced him, a blow staggered him): the ring shatters and lets go. (x, y, z) = the crystal · ty = the floor under him · pow = radius / 32 */
function mageCastBreak(fx, x, y, z, dx, dz, pow, tx, ty, tz) {
  const P = fx.particles;
  P.emit(F3.castShard, x, y, z, 0, 1, 0, 1, ty < y ? ty : y - 110);
  fx.quads.ground(Q.RUNE, x, y, z, 32 * pow, 32 * pow, 0, 0.3, F3.castRing, 1, 1.9, 0, DECAL.BLOOD, 1, -7, 0, 0);
  if (fx.tier !== 'low') P.emit(F3.castPuff, x, y, z, 0, 1, 0, 1, y - 200);
  fx.light(x, y, z, 200, F3.bloodL, 0.9, 0.25, 0, 0);
  fx.sfx('magic.cast.break', x, y, z, 1);
}
/** A SKELETON falls apart for good (the beat when the body starts to dissolve): the rest of the bones drop where it lies and bounce low, a pile of dust stays six seconds. (x, y, z) = its feet. Silent (the blow's kill layer carries the collapse). */
function deathSkeleton(fx, x, y, z, dx, dz, pow) {
  const P = fx.particles, l = 1 / Math.hypot(dx, 0.5, dz);
  P.emit(F3.boneDrop, x, y + 34, z, dx * l, 0.5 * l, dz * l, pow, y); P.emit(F3.pileDust, x, y + 6, z, 0, 1, 0, 1, y);
  scorch(fx, x, y, z, 48, 6, F3.dustPile, 0);
}
/** the mage's crystal bursts in the shot's colour (the beat of the killing blow). (x, y, z) = the crystal · ty = the floor. Silent. */
function deathMageCrystal(fx, x, y, z, dx, dz, pow, tx, ty, tz) {
  fx.particles.emit(F3.crystal, x, y, z, 0, 1, 0, 1, ty < y ? ty : y - 110);
  fx.quads.billboard(Q.GLOW, x, y, z, 52, 0.22, F3.castGlow, 0.5, 1.6, 0);
  fx.light(x, y, z, 260, F3.bloodL, 1.2, 0.35, 0, 0);
}
/** THE PLAGUE CORPSE sags into a sinking grey-green cloud, spores drift up, a dark stain stays (no red). (x, y, z) = its feet. Silent. */
function deathCorpse(fx, x, y, z, dx, dz, pow) {
  const P = fx.particles;
  P.emit(F3.sag, x, y, z, 0, 1, 0, 1, y); if (fx.tier !== 'low') P.emit(F3.spore, x, y, z, 0, 1, 0, 1, y);
  scorch(fx, x, y, z, 58, 8, F3.stain, 0);
  fx.light(x, y + 40, z, 220, F3.sporeL, 0.45, 1.0, 0, 0);
}
/** THE GRAVE GHOST: no ash - the body draws up into a pale wisp and a cold ring on the floor closes inward. (x, y, z) = the floor under it. Silent. */
function deathGhost(fx, x, y, z, dx, dz, pow) {
  const P = fx.particles;
  P.emit(F3.wispUp, x, y + 20, z, 0, 1, 0, 1, y); P.emit(F3.ghostMote, x, y + 10, z, 0, 1, 0, 1, y);
  fx.quads.ground(Q.RING, x, y, z, 58, 58, 0, 0.6, F3.coldRing, 1, 0.1, 0, 0, 1, 0, 0, 0.02);
  fx.light(x, y + 70, z, 280, MG.coldL, 0.8, 0.5, 0, 0);
}
/** THE GRAVE-KEEPER'S ARMOUR, the beat of the killing blow: a blue flame leaves the helmet upward. (x, y, z) = its feet (it stands 132 px tall). Silent. */
function deathArmorFlame(fx, x, y, z, dx, dz, pow) {
  const hy = y + 120 * pow;
  fx.particles.emit(F3.helmFlame, x, hy, z, 0, 1, 0, 1, y); fx.particles.emit(MG.glint, x, hy + 6, z, 0, 1, 0, 1, y);
  fx.light(x, hy, z, 300, F3.steelL, 1.0, 0.7, 0, 0);
}
/** ... and when the body gives way: the plates fall apart and bounce, sparks and a clatter where they land. (x, y, z) = its feet. Sound magic.death.armor */
function deathArmor(fx, x, y, z, dx, dz, pow) {
  const s = fx.seqs.get(KF.ARMOR, x, y, z, dx, dz, pow, x, y, z);
  fx.particles.emit(F3.plate, x, y + 40, z, 0, 1, 0, 1, y);   // (the body lies: the plates drop round it, they do not fly on with the blow)
  if (!s) { fx.particles.emit(F3.clatter, x, y + 4, z, 0, 1, 0, 1, y); fx.sfx('magic.death.armor', x, y + 20, z, 1); }
}
STEP[KF.ARMOR] = (fx, s) => {   // the plates are down 0.3 s later: sparks where they land, dust, the clatter
  if (s.ph === 0 && s.t >= 0.3) { s.ph = 1; fx.particles.emit(F3.clatter, s.x, s.y + 4, s.z, 0, 1, 0, 1, s.y); fx.particles.emit(F3.pileDust, s.x, s.y + 6, s.z, 0, 1, 0, 0.6, s.y); gRing(fx, s.x, s.y, s.z, 62, 0.3, C.ringDust); fx.light(s.x, s.y + 20, s.z, 200, C.fireL, 0.6, 0.25, 0, 0); fx.sfx('magic.death.armor', s.x, s.y + 20, s.z, 1); }
  if (s.ph === 1 && s.t >= 0.52) { s.ph = 2; fx.particles.emit(F3.clatter, s.x, s.y + 4, s.z, 0, 1, 0, 0.45, s.y); }
  return s.ph >= 2;
};
/** THE BAT: a puff of dark tufts where it was struck, a small thump of dust where it drops. (x, y, z) = the bat · ty = the floor under it. Silent. */
function deathBat(fx, x, y, z, dx, dz, pow, tx, ty, tz) {
  const P = fx.particles, gy = ty < y ? ty : y - 96, s = fx.seqs.get(KF.BAT, x, gy, z, dx, dz, pow, x, y, z);
  P.emit(F3.tuft, x, y, z, 0, 1, 0, 1, gy); P.emit(F3.batPuff, x, y, z, 0, 1, 0, 1, gy);
  if (!s) P.emit(F3.thump, x, gy + 4, z, 0, 1, 0, 1, gy);
}
STEP[KF.BAT] = (fx, s) => { if (s.t < 0.34) return false; fx.particles.emit(F3.thump, s.x, s.y + 4, s.z, 0, 1, 0, 1, s.y); return true; };
/** A GHOST THE QUEEN CALLS rises out of its floor circle: a pale column that draws together into the body. (x, y, z) = the floor where it rises. Sound magic.ghost.rise */
function ghostRise(fx, x, y, z, dx, dz, pow) {
  const P = fx.particles, s = fx.seqs.get(KF.RISE, x, y, z, dx, dz, pow, x, y, z);
  fx.quads.ground(Q.RING, x, y, z, 50, 50, 0, 0.75, F3.coldRing, 1, 0.32, 0, 0, 1, 0, 0, 0.03);   // its circle on the floor closes as the body takes shape
  P.emit(F3.riseCol, x, y, z, 0, 1, 0, 1, y);
  if (!s) P.emit(F3.riseIn, x, y + 70, z, 0, 1, 0, 1, y);
  fx.light(x, y + 80, z, 300, MG.coldL, 0.9, 0.8, 0, 0);
  fx.sfx('magic.ghost.rise', x, y + 60, z, 1);
}
STEP[KF.RISE] = (fx, s) => { if (s.t < 0.16) return false; fx.particles.emit(F3.riseIn, s.x, s.y + 70, s.z, 0, 1, 0, 1, s.y); return true; };   // the column first, then it draws together
/** A HIDDEN GHOST TURNS SOLID for its swoop: motes are pulled into its outline, its eyes glint once. (x, y, z) = the floor under it · (dx, dz) = where it faces. Silent (its swoop has a voice). */
function ghostGather(fx, x, y, z, dx, dz, pow) {
  fx.particles.emit(F3.gatherIn, x, y + 70, z, 0, 1, 0, 1, y);   // (a ghost is 110 px tall and hovers 14: its middle, its eyes)
  fx.particles.emit(F3.eye, x + dx * 8, y + 108, z + dz * 8, 0, 1, 0, 1, y);
  fx.quads.billboard(Q.GLOW, x, y + 70, z, 58, 0.3, F3.silverGlow, 1.25, 0.6, 0.05);
}
/** ... and thins again after it: a short wisp trails off upward. (x, y, z) = the floor under it. Silent. */
function ghostThin(fx, x, y, z, dx, dz, pow) { fx.particles.emit(F3.thinWisp, x, y, z, 0, 1, 0, 1, y); if (fx.tier !== 'low') fx.particles.emit(F3.thinMote, x, y, z, 0, 1, 0, 1, y); }
/** THE BELL POSTS, the standing picture's moving parts (the scene asks): pow < 1 = one streak of the thin silver beam over a hung knell · pow >= 1 = the beat that runs along the four posts. (x, y, z) = the bell on the post. Silent. */
function bellPostBeat(fx, x, y, z, dx, dz, pow) {
  if (pow < 1) { fx.particles.emit(F3.beam, x, y + 62, z, 0, 1, 0, 1, y - 200); return; }
  fx.quads.billboard(Q.GLOW, x, y, z, 50, 0.55, F3.postBeat, 0.5, 1.5, 0.04); fx.particles.emit(F3.postMote, x, y, z, 0, 1, 0, 1, y - 200);
}
for (const [name, ko, fn, args, sfx, fl] of [
  ['mage.cast', '해골 술사 · 주문이 탄으로 닫힌다', mageCast, 'self', [], '—'],
  ['mage.cast.break', '해골 술사 · 주문이 깨진다', mageCastBreak, 'self', ['magic.cast.break'], '—'],
  ['death.skeleton', '해골 · 뼈 무더기와 먼지', deathSkeleton, 'self', [], '—'],
  ['death.mage.crystal', '해골 술사 · 수정이 터진다', deathMageCrystal, 'self', [], '—'],
  ['death.corpse', '역병 주검 · 가라앉는 안개', deathCorpse, 'self', [], '—'],
  ['death.ghost', '무덤 유령 · 위로 풀려 간다', deathGhost, 'self', [], '—'],
  ['death.armor.flame', '무덤지기 갑주 · 투구의 푸른 불', deathArmorFlame, 'self', [], '—'],
  ['death.armor', '무덤지기 갑주 · 판금이 흩어진다', deathArmor, 'self', ['magic.death.armor'], '—'],
  ['death.bat', '박쥐 · 털 뭉치와 먼지', deathBat, 'self', [], '—'],
  ['ghost.rise', '유령 · 바닥 원에서 솟는다', ghostRise, 'self', ['magic.ghost.rise'], '—'],
  ['ghost.gather', '유령 · 모여 굳는다', ghostGather, 'self', [], '—'],
  ['ghost.thin', '유령 · 다시 옅어진다', ghostThin, 'self', [], '—'],
  ['bell.post.beat', '조종 · 종 기둥의 빛줄기와 박자', bellPostBeat, 'self', [], '—']]) {
  const p = { id: PRESET_LIST.length, name, group: 'enemy', ko, fn, args, sfx, feel: fl }; PRESET_LIST.push(p); PRESET_IDS[p.name] = p.id; PRESETS[p.name] = p;
}
// FX3: the source every preset counts under in fx.measureView (engine.js SRC): hits, moves and deaths 2 · magic 4 (the families, the bell, Sera, the queen, a ghost's coming, a cast) · the rest 0
for (const p of PRESET_LIST) p.src = /^(ghost|mage|bell|sera|queen|cross)\./.test(p.name) ? 4 : p.group === 'hit' || p.group === 'move' || /^(enemy\.(hurt|death)|death\.)/.test(p.name) ? 2 : p.group === 'enemy' ? 0 : 4;
