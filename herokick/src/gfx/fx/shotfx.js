// src/gfx/fx/shotfx.js — 접촉의 그림: 슛 5단계 · 퍼펙트 · 공중 슛 · 탈취 3등급 · 클리어 · 몸막기 · 아까운 슛 · 기상
//# allFunctionsCalledOnLoad
// (FEEL_SPEC F-03 · F-15 · F-25 · F-27). 담당 gfx-fx. feel.js 가 등급(cls) · 슛 단계(kick.band)로 골라 Fx 의 프리셋 표로 부른다.
//
// 다섯 단계는 "같은 그림의 크고 작음"이 아니라 서로 다른 그림이다 — 한 프레임만 봐도 어느 단계인지 읽히게:
//   tap     먼지 한 줌 + 짧은 줄기 둘. 고리 없음.
//   half    흰 고리 하나 + 줄기 넷 + 작은 별.
//   full    공이 가는 쪽을 보는 세로 고리 + 바닥 고리 + 긴 줄기 일곱 + 크림색 별 + 불티.
//   over    붉은 별 + 위로 휘는 붉은 줄기 + 뜯긴 잔디 — '빗맞았다'.
//   perfect 금박: 큰 금빛 별 + 흰 핵 + 세로 고리 두 겹 + 바닥 고리 + 금빛 줄기 열둘 + 빛살 + 금박 조각. 화면에는 금빛 붓 획과
//           집중선, 공에는 잔상 셋과 금빛 꼬리. 경기에서 가장 큰 한 프레임.
// 크기는 o.scale(= 화면 크기 하한 배율, feel.js)을 곱한다. 수는 fx.n 이 품질 배율로 줄인다. 프레임마다 만드는 객체는 없다.

import { BALANCE } from '../../data/index.js';
import { SHAPE } from './particles.js';
import { col, rnd, brush, scatter, star, orb, sparks, lines, puff, rays, hasDir } from './elements.js';
import { groundRing, vRing } from './shock.js';

const FEEL = BALANCE.feel;
const PERFECT = FEEL.perfectLook || { afterimages: 3, ring: 2.0, streaks: 12, rays: 8, bloom: 1.6, bloomSec: 0.2 };
const GOLD = '#FFD23C';
const GOLD_LIGHT = '#FFF1B0';
const GOLD_ADD = '#FF9A1A';   // 더해 그리는 불꽃용 금빛: 잔디(초록) 위에 더해지면 금색으로 보이는 주황 (그냥 금색은 연두로 뜬다)
const CREAM = '#FFF3C4';
const RED = '#FF4A32';

const LOOK_DEFAULT = Object.freeze({ ring: 0.9, streaks: 4, after: 0, glow: 0.9, color: '#FFFFFF' });

/** 땅을 훑는 흙보라: 뜯긴 잔디 n 조각과 흙덩이가 낮게 앞으로 날린다 (슬라이딩 · 몸이 끌린 자리) */
function spray(fx, x, z, n, o, v = 6) {
  // 1000 × 609 화면에서 1 m 는 27 px: 조각은 0.25–0.35 m 라야 눈에 띈다
  puff(fx, x, z, 5, fx.earthHex, v * 0.25, v * 0.6, 0.35, 1.05, 0.42, o);
  brush(fx.dust, fx.dustHex, 1, 0.62, 0.3, 0.12, SHAPE.shard, 0.7, -13, false, true, 1);
  scatter(fx.dust, fx.n(n), x, 0.1, z, v * 0.45, v, o, 0.5, 2.6);
  brush(fx.dust, '#4A2F1A', 1, 0.58, 0.27, 0.14, SHAPE.shard, 0.8, -13, false, true, 1);
  scatter(fx.dust, fx.n(n * 0.6), x, 0.1, z, v * 0.35, v * 0.85, o, 0.55, 3);
}

/** 뜯긴 잔디 · 흙 조각 n 개 (차는 쪽으로, 위로 튄다) */
function turf(fx, x, z, n, o, v = 5) {
  brush(fx.dust, fx.dustHex, 0.9, 0.7, 0.14, 0.06, SHAPE.shard, 0.6, -15, false, true, 0.9);
  scatter(fx.dust, fx.n(n), x, 0.1, z, v * 0.4, v, o, 0.9, 3);
}

/** 위로 휘는 줄기 (오버차지의 '빗맞음') */
function scuffLines(fx, x, y, z, n, c, o) {
  const m = fx.n(n);
  for (let i = 0; i < m; i++) {
    const jx = (o.dx || 0) + rnd(-0.3, 0.3), jz = (o.dz || 0) + rnd(-0.3, 0.3);
    fx.streak.emit(x + rnd(-0.15, 0.15), y + rnd(-0.1, 0.2), z + rnd(-0.15, 0.15), jx, rnd(0.7, 1.4), jz,
      rnd(0.8, 1.3) * o.scale, 0.05 * o.scale, rnd(9, 13), rnd(0.14, 0.22), col(c), 1, false);
  }
}

/** 슛 단계 공통: 먼지 + 줄기 + 고리 */
function band(fx, x, y, z, o, puffN) {
  const L = o.look || LOOK_DEFAULT;
  const s = o.scale;
  puff(fx, x, z, puffN, fx.dustHex, 0.8, 2.2 + L.ring, 0.22 * s, 0.6 * s, 0.4, o);
  lines(fx, x, y, z, L.streaks, L.color, o, (0.8 + 0.5 * L.ring) * s, 12 + 5 * L.ring);
  return L;
}

let throughAt = -9;   // 마지막으로 몸을 뚫은 때 (연출 시간, 초)

export const SHOT_PRESETS = {
  shot_tap: (fx, x, y, z, o) => {
    band(fx, x, y, z, o, 3);
  },
  shot_half: (fx, x, y, z, o) => {
    const L = band(fx, x, y, z, o, 5);
    star(fx, x + (o.dx || 0) * 0.45, y + 0.05, z + (o.dz || 0) * 0.45, L.glow * o.scale * 0.8, '#FFF3C4');
    groundRing(fx, x, z, 0.15, L.ring * o.scale, 0.26, '#FFFFFF', 0.7);
  },
  shot_full: (fx, x, y, z, o) => {
    const L = band(fx, x, y, z, o, 7);
    const s = o.scale;
    star(fx, x + (o.dx || 0) * 0.5, y + 0.05, z + (o.dz || 0) * 0.5, L.glow * s, '#FFD98A', 0.16);      // 공 앞쪽에: 발과 공이 그 앞에 보인다
    sparks(fx, x, y, z, 10, CREAM, 3, 8, o, 0.6, 0.32);
    groundRing(fx, x, z, 0.2, L.ring * s, 0.3, '#FFFFFF', 0.85);
    vRing(fx, x, y, z, 0.15, L.ring * 0.8 * s, 0.24, CREAM, o);
    spray(fx, x, z, 11, o, 5);
  },
  shot_over: (fx, x, y, z, o) => {
    const L = o.look || LOOK_DEFAULT;
    const s = o.scale;
    puff(fx, x, z, 8, fx.dustHex, 1, 3, 0.25 * s, 0.75 * s, 0.5, o);
    star(fx, x, y, z, L.glow * s, RED, 0.16);
    scuffLines(fx, x, y, z, L.streaks + 2, L.color, o);
    sparks(fx, x, y, z, 8, RED, 2, 6, o, 1, 0.3);
    groundRing(fx, x, z, 0.2, L.ring * s, 0.3, RED, 0.8);
    turf(fx, x, z, 12, o, 6);
  },
  /** 퍼펙트 — 금박 한 장이 터진다 */
  kick_perfect: (fx, x, y, z, o) => {
    const s = o.scale;
    // 불꽃은 공이 가는 쪽 앞에: 디딘 발 · 찬 다리 · 찌그러진 공이 금빛 앞에 어둡게 선다 (전에는 흰 핵 셋이 겹쳐 발끝을 태웠다)
    const ax = x + (o.dx || 0) * 0.9, ay = y + 0.15, az = z + (o.dz || 0) * 0.9;
    orb(fx, ax, ay, az, GOLD_LIGHT, 1.1, 0.08, 0.3 * s, 0.9 * s);
    star(fx, ax, ay, az, 2.1 * s, GOLD_ADD, 0.2);
    vRing(fx, x, y, z, 0.2, PERFECT.ring * s, 0.3, GOLD_ADD, o);
    vRing(fx, x, y, z, 0.1, PERFECT.ring * 0.6 * s, 0.22, GOLD_LIGHT, o);
    groundRing(fx, x, z, 0.3, (PERFECT.ring + 0.4) * s, 0.36, GOLD_ADD, 1);
    lines(fx, x, y, z, PERFECT.streaks, GOLD_LIGHT, o, 1.3 * s, 7);   // 공이 멈춘 동안 앞질러 달아나지 않게 느리게 (공을 따라가는 획은 flightpath.js)
    rays(fx, x, y, z, PERFECT.rays, GOLD_ADD, 2.4 * s, o, 0.22);
    // 금박 조각: 네모난 조각이 천천히 가라앉는다 (히트스톱 동안에도 실제 시간으로 흩날린다 — 살아 있는 정지)
    brush(fx.glow, GOLD_ADD, 1.3, 0.7, 0.16 * s, 0.05, SHAPE.shard, 1.6, -5, false, false);
    scatter(fx.glow, fx.n(26), x, y, z, 3, 9, o, 1, 2);
    sparks(fx, x, y, z, 14, GOLD_LIGHT, 4, 11, o, 0.5, 0.42, 0.1, -9, SHAPE.star);
    puff(fx, x, z, 8, fx.dustHex, 1, 3.5, 0.3 * s, 0.9 * s, 0.5, o);
    turf(fx, x, z, 8, o, 6);
    // 화면: 집중선 + 블룸. 금빛 붓 획은 화면을 가로질러 골문에 먼저 닿지 않고 공 뒤를 따른다 (PLAY3 2.6 — flightpath.js 의 perfect)
    const at = fx.toScreen(x, y, z);
    const st = fx.ctx.stage;
    const w = st && st.size ? st.size.w : 1280, h = st && st.size ? st.size.h : 720;
    fx.speedLines(true, { color: GOLD_LIGHT, x: at.x / w, y: at.y / h });
    fx.later(0.22, fx._speedOff);
    fx.later(0.09, () => fx.bloom(PERFECT.bloom, PERFECT.bloomSec));      // 번짐은 접촉의 정지가 끝난 뒤에 — 멈춘 그림은 또렷하게
  },
  kick_overhead: (fx, x, y, z, o) => {
    const s = o.scale;
    orb(fx, x, y, z, '#FFFFFF', 1.4, 0.1, 0.3 * s, 1.2 * s);
    star(fx, x + (o.dx || 0) * 0.6, y, z + (o.dz || 0) * 0.6, 1.3 * s, '#BFE9FF', 0.18);
    vRing(fx, x, y, z, 0.2, 1.8 * s, 0.28, '#FFFFFF', o);
    vRing(fx, x, y, z, 0.1, 1.0 * s, 0.2, '#BFE9FF', o);
    lines(fx, x, y, z, 8, '#FFFFFF', o, 1.8 * s, 20);
    rays(fx, x, y, z, 8, '#BFE9FF', 2.0 * s, o, 0.2);
    sparks(fx, x, y, z, 16, '#E8F4FF', 4, 10, o, 0.6, 0.4, 0.1, -9, SHAPE.star);
  },
  header_shot: (fx, x, y, z, o) => {
    const s = o.scale;
    star(fx, x + (o.dx || 0) * 0.35, y, z + (o.dz || 0) * 0.35, 0.8 * s, '#FFE9B8');
    sparks(fx, x, y, z, 8, '#FFFFFF', 2, 6, o, 0.6, 0.26);
    lines(fx, x, y, z, 4, '#FFFFFF', o, 1.1 * s, 14);
    vRing(fx, x, y, z, 0.12, 0.8 * s, 0.22, '#FFFFFF', o);
  },
  /** 클리어 · 펀트: 슛이 아니다 — 별도 번쩍임도 없이 먼지와 위로 뜨는 줄기만 */
  kick_clear: (fx, x, y, z, o) => {
    const s = o.scale;
    puff(fx, x, z, 5, fx.dustHex, 0.8, 2.4, 0.22 * s, 0.6 * s, 0.4, o);
    lines(fx, x, y, z, 3, '#FFFFFF', o, 0.9 * s, 11);
    groundRing(fx, x, z, 0.12, 0.6 * s, 0.24, fx.dustHex, 0.6);
  },
  /** 가로채기 · 발 뻗기: 작게 — 흐름을 끊지 않는다 */
  steal_light: (fx, x, y, z, o) => {
    star(fx, x, y, z, 0.5 * o.scale, o.color || '#FFFFFF', 0.1);
    sparks(fx, x, y, z, 4, o.color || '#FFFFFF', 1.5, 4, o, 1, 0.22);
  },
  /** 공만 따낸 슬라이딩: '잘했다'가 분명하게 — 팀 색 별 + 세로 고리 + 바닥 고리 + 잔디 */
  tackle_clean: (fx, x, y, z, o) => {
    const s = o.scale, c = o.color || '#FFFFFF';
    // 불꽃 하나만, 공 너머에 (공 · 발 · 다리가 그 앞에 보인다). 이 순간의 주인공은 땅에서 튀는 잔디와 흙이다
    star(fx, x + (o.dx || 0) * 0.5, Math.max(0.35, y), z + (o.dz || 0) * 0.5, 0.75 * s, '#FFE9B8', 0.16);
    sparks(fx, x, Math.max(0.3, y), z, 12, c, 3, 7, o, 0.9, 0.32);
    groundRing(fx, x, z, 0.2, 1.6 * s, 0.32, c, 0.9);
    groundRing(fx, x, z, 0.1, 0.9 * s, 0.24, '#FFFFFF', 0.7);
    spray(fx, x, z, 26, o, 7.5);
    puff(fx, x, z, 9, fx.dustHex, 1.2, 3.6, 0.25 * s, 0.85 * s, 0.5, o);
  },
  /** 퍼펙트 슛이 몸을 뚫었다: 몸에서 터지는 금빛 별과 앞으로 열리는 세로 고리 셋, 뒤로 튀는 파편. 공과 꼬리는 그대로 나아간다 */
  shot_through: (fx, x, y, z, o) => {
    const s = o.scale, dx = o.dx || 0, dz = o.dz || 0;
    // 뚫린 몸이 주인공이다: 불꽃은 몸 너머로 물리고, 두 번째 몸부터는 고리와 불티만 (잇달아 뚫으면 흰 덩어리로 뭉쳤다)
    const first = fx.time - throughAt > 0.6;
    throughAt = fx.time;
    if (first) {
      orb(fx, x + dx * 0.8, y, z + dz * 0.8, GOLD_LIGHT, 1.1, 0.08, 0.3 * s, 0.8 * s);
      star(fx, x + dx * 0.8, y + 0.1, z + dz * 0.8, 1.5 * s, GOLD_ADD, 0.22);
    }
    vRing(fx, x, y, z, 0.2, 2.1 * s, 0.32, '#FFFFFF', o);
    vRing(fx, x + dx * 0.9, y, z + dz * 0.9, 0.12, 1.5 * s, 0.36, GOLD_ADD, o);
    vRing(fx, x + dx * 1.8, y, z + dz * 1.8, 0.1, 1.0 * s, 0.4, GOLD_LIGHT, o);
    groundRing(fx, x, z, 0.3, 2.5 * s, 0.38, '#FFFFFF', 1);
    rays(fx, x, y, z, 7, GOLD_ADD, 2.6 * s, o, 0.2);
    lines(fx, x, y, z, 11, GOLD_LIGHT, o, 2.1 * s, 17);
    sparks(fx, x, y, z, 20, GOLD_LIGHT, 5, 13, o, 0.9, 0.4, 0.12);
    puff(fx, x, z, 11, fx.dustHex, 1.4, 4.2, 0.35 * s, 1.15 * s, 0.6, o);
    turf(fx, x, z, 16, o, 7);
    if (first) fx.later(0.07, () => fx.bloom(1.4, 0.16));
  },
  gk_block: (fx, x, y, z, o) => {
    const s = o.scale;
    star(fx, x, y, z, 1.0 * s, '#FFFFFF', 0.16);
    vRing(fx, x, y, z, 0.15, 0.9 * s, 0.24, '#FFFFFF', o);
    sparks(fx, x, y, z, 8, '#FFFFFF', 2, 6, o, 1, 0.28);
    puff(fx, x, z, 4, fx.dustHex, 0.6, 1.8, 0.25 * s, 0.6 * s, 0.4, o);
  },
  /** 장갑 반짝 (잡기): 화면 크기 하한이 걸린다 — 전에는 약 10 px 이었다 */
  glove: (fx, x, y, z, o) => {
    const s = o.scale;
    star(fx, x, y + 0.1, z, 0.75 * s, '#FFF1CC', 0.14);
    vRing(fx, x, y, z, 0.15, 0.8 * s, 0.22, '#FFFFFF', o);
    sparks(fx, x, y, z, 6, '#FFF6D0', 2, 5, o, 1, 0.25, 0.1 * s);
  },
  parry: (fx, x, y, z, o) => {
    const s = o.scale;
    star(fx, x + (o.dx || 0) * 0.35, y + 0.1, z + (o.dz || 0) * 0.35, 0.85 * s, '#DDF0FF', 0.15);
    sparks(fx, x, y, z, 12, '#E8F4FF', 3, 8, o, 0.5, 0.32, 0.11 * s);
    lines(fx, x, y, z, 4, '#E8F4FF', o, 1.0 * s, 14);
    vRing(fx, x, y, z, 0.15, 0.9 * s, 0.22, '#E8F4FF', o);
  },
  /** 아까운 슛: 멈추지 않는다 — 골대 곁을 스치는 흰 줄기와 옅은 고리 */
  near_miss: (fx, x, y, z, o) => {
    const s = o.scale;
    if (hasDir(o)) lines(fx, x, y, z, 6, '#FFFFFF', o, 1.6 * s, 20);
    star(fx, x, y, z, 0.7 * s, '#E8F4FF', 0.12);
    vRing(fx, x, y, z, 0.2, 1.0 * s, 0.3, '#E8F4FF', o, 0.7);
  },
  /** 기상 (F-25): 먼지 고리 + 발밑 먼지. 연타로 일어나면 1.3배 (o.scale) */
  getup: (fx, x, y, z, o) => {
    const s = o.scale;
    groundRing(fx, x, z, 0.25, 1.0 * s, 0.28, fx.dustHex, 0.8);
    puff(fx, x, z, 5, fx.dustHex, 0.6, 1.8 * s, 0.2, 0.55 * s, 0.35, o);
  },
};

/** 질주 줄기 (F-31): 내가 조종하는 선수 · 공을 가진 선수가 빠르게 달릴 때 등 뒤로 가는 바람 줄 둘. 상태에서 그린다 */
const BALL_SPRINT = (BALANCE.player && BALANCE.player.speed && BALANCE.player.speed.ballSprintScale) || 0.9;
export function sprintStreaks(fx, m) {
  const S = (BALANCE.feel || {}).sprintStreak;
  if (!S || !m.players) return;
  const lines = fx.scaleK < 0.5 ? 1 : 2;                         // 낮은 품질: 한 줄만 (선 몇 개라 값은 거의 들지 않는다)
  const a = fx.alpha, cam = fx._cam;
  for (let i = 0; i < m.players.length; i++) {
    const p = m.players[i];
    if (!p.sprinting || !(p.ctrl >= 0 || p.hasBall) || p.state !== 'move') continue;
    const v = Math.hypot(p.vx || 0, p.vz || 0);
    // 제 최고 속도의 frac(95%) 이상일 때만 (F-31 — 느린 선수도 전력 질주면 선이 선다. 공을 몰면 최고 속도가 낮다)
    const top = p.d && p.d.sprintSpeed > 0 ? p.d.sprintSpeed * (p.hasBall ? BALL_SPRINT : 1) : S.minSpeed / (S.frac || 0.95);
    if (v < top * (S.frac || 0.95) || v < (S.floor || 4.5)) continue;
    const ux = p.vx / v, uz = p.vz / v;
    const x = (p.px ?? p.x) + (p.x - (p.px ?? p.x)) * a, z = (p.pz ?? p.z) + (p.z - (p.pz ?? p.z)) * a;
    const k = Math.min(1, 0.5 + (v - 5) * 0.12) * (S.alpha || 0.55);
    const ph = (fx.wtime * 9 + i * 0.37) % 1;                    // 줄이 뒤로 흘러 빠진다
    for (let j = 0; j < lines; j++) {
      const side = j ? 0.34 : -0.3, y = j ? 0.75 : 1.25;
      const b0 = 0.35 + ph * 0.5, b1 = b0 + S.len * (0.6 + 0.4 * (1 - ph));
      const ox = -uz * side, oz = ux * side;
      const f = k * (1 - ph);
      fx.streak.segment(x - ux * b0 + ox, y, z - uz * b0 + oz, x - ux * b1 + ox, y, z - uz * b1 + oz, S.width || 0.05, f, f, f, cam);
    }
  }
}
