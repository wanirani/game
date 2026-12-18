// src/gfx/fx/archetypes.js — 원형별 모습 (ARCHITECTURE 12.4절: "비행 중에는 원형의 모습 × 원소"). 담당 gfx-fx.
// 필살 공(ball.sp)이 날아가는 동안의 꼬리 모양과 덧붙는 무늬를 ARCHETYPE_LOOK 표 하나로 정한다.
//   trail: 꼬리 { len 배율, w 굵기, stripe 두 색 번갈아 }, halo 공 빛무리 크기, shed 초당 흩뿌림 수, extra 덧붙는 무늬 이름
// 발동 동작(ball.sp.stage === 'launch') 동안은 LAUNCH_LOOK — 공이 떠오르는 기둥 빛. 준비 동작의 시전자 기운은 AURA_LOOK (종류별).
// 고품질 다듬기는 표의 값과 EXTRA 의 붓만 바꾼다.

import { BALANCE } from '../../data/index.js';
import { SHAPE } from './particles.js';
import { col, rnd, brush, star, orb, motifOf, elementLook, bolt } from './elements.js';

const TRAIL_SEC = BALANCE.fx.trailLength.specialShot;

export const ARCHETYPE_LOOK = Object.freeze({
  blast: { trail: { len: 1.0, w: 0.3, stripe: false }, halo: 1.0, shed: 50, extra: 'rings' },
  curve: { trail: { len: 1.1, w: 0.2, stripe: true }, halo: 0.85, shed: 30, extra: 'spiral' },
  drop: { trail: { len: 1.0, w: 0.22, stripe: false }, halo: 0.9, shed: 30, extra: 'target' },
  split: { trail: { len: 0.8, w: 0.14, stripe: true }, halo: 0.7, shed: 20, extra: null },
  ground: { trail: { len: 1.0, w: 0.26, stripe: false }, halo: 0.8, shed: 30, extra: 'scorch' },
  zigzag: { trail: { len: 0.9, w: 0.18, stripe: true }, halo: 0.8, shed: 30, extra: 'afterimage' },
  giant: { trail: { len: 1.2, w: 0.6, stripe: false }, halo: 2.2, shed: 60, extra: 'quake' },
  vanish: { trail: { len: 0.5, w: 0.05, stripe: false }, halo: 0, shed: 18, extra: 'shimmer' },
});
const LOOK_DEFAULT = ARCHETYPE_LOOK.blast;

export function archetypeLook(archetype) { return ARCHETYPE_LOOK[archetype] || LOOK_DEFAULT; }
export function trailSeconds(look) { return TRAIL_SEC * look.trail.len; }

/** 발동 동작 동안 떠오르는 공: 기둥 빛 · 감도는 입자 (발동 모양 = choreo.launch) */
export const LAUNCH_LOOK = Object.freeze({
  default: { halo: 0.8, column: true, swirl: 24 },
  summon: { halo: 1.1, column: true, swirl: 36 },
  rapid: { halo: 0.7, column: false, swirl: 30 },
  stomp: { halo: 0.8, column: false, swirl: 20 },
});

/** 준비 동작의 시전자 기운 (종류별): rate 초당 입자, ring 발밑 고리 맥박(초), streak 땅을 훑는 줄기 */
export const AURA_LOOK = Object.freeze({
  shot: { rate: 60, ring: 0.35, streak: false, height: 1.8 },
  ultimate: { rate: 90, ring: 0.25, streak: false, height: 2.4 },
  dribble: { rate: 40, ring: 0, streak: true, height: 1.2 },
  defense: { rate: 40, ring: 0.3, streak: false, height: 1.4 },
  save: { rate: 50, ring: 0.3, streak: false, height: 2.0 },
});

/** 준비 동작의 기운 한 프레임 몫 (Fx 의 이어지는 이펙트 'aura' 가 부른다). n = 이번 프레임의 입자 수 */
export function auraFrame(fx, e, n) {
  const A = AURA_LOOK[e.kind] || AURA_LOOK.shot;
  const shape = elementLook(e.element).shape;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, r = rnd(0.25, 0.65);
    brush(fx.glow, Math.random() < 0.6 ? e.c1 : e.c2, 1.1, 0.6, 0.24, 0.04, shape, 1, 3, e.world);
    fx.glow.emit(e.x + Math.cos(a) * r, e.y + rnd(0.1, A.height), e.z + Math.sin(a) * r, 0, rnd(0.5, 2), 0);
  }
  if (A.ring > 0) {
    e.ringAcc = (e.ringAcc || 0) + (e.lastDt || 0);
    if (e.ringAcc >= A.ring) { e.ringAcc = 0; fx.rings.emit(e.x, 0.05, e.z, 1.4, 0.3, A.ring, col(e.c1), 0.8, 0, 1, 0, e.world); }
  }
  if (A.streak && n > 0 && Math.random() < 0.5) {
    const a = Math.random() * Math.PI * 2;
    fx.streak.emit(e.x + Math.cos(a) * 0.8, 0.1, e.z + Math.sin(a) * 0.8, -Math.cos(a), 0, -Math.sin(a), 0.9, 0.04, 5, 0.2, col(e.c1), 1, e.world);
  }
}

/**
 * 비행 중 덧붙는 무늬 한 프레임 (ballfx.js 가 부른다).
 * st = { x,y,z 공, vx,vz 진행 방향, c1,c2 (Color), element, sp(필살기 표), look, acc(누적), wdt, target{x,z}|null, scale, hidden }
 */
export function flightFrame(fx, st) {
  const look = st.look;
  // 흩뿌림 (원소 무늬)
  st.acc += st.wdt * look.shed * fx.scaleK;
  const mt = motifOf(st.sp, st.element);
  while (st.acc >= 1) {
    st.acc -= 1;
    brush(fx.glow, Math.random() < 0.5 ? st.c1 : st.c2, 1.1, 0.45, 0.2 * mt.s * st.scale, 0.03, mt.shape, mt.drag, mt.grav * 0.5, true);
    fx.glow.emit(st.x + rnd(-0.15, 0.15) * st.scale, st.y + rnd(-0.15, 0.15) * st.scale, st.z + rnd(-0.15, 0.15) * st.scale, rnd(-1, 1), rnd(-0.5, 1.2), rnd(-1, 1));
  }
  if (st.wdt <= 0) return;
  const fn = EXTRA[look.extra];
  if (fn) fn(fx, st);
  if (elementLook(st.element).bolts && Math.random() < 0.25) bolt(fx, st.x, st.y, st.z, rnd(-1, 1), rnd(-0.3, 0.5), rnd(-1, 1), 0.9 * st.scale, st.c2, { world: true }, 3);
}

const EXTRA = {
  /** blast: 진행 방향을 보는 고리가 0.12 초마다 남는다 */
  rings(fx, st) {
    st.t2 = (st.t2 || 0) + st.wdt;
    if (st.t2 < 0.12) return;
    st.t2 = 0;
    const l = Math.hypot(st.vx, st.vy || 0, st.vz) || 1;
    fx.rings.emit(st.x, st.y, st.z, 0.2, 1.2 * st.scale, 0.3, st.c1, 0.7, st.vx / l, (st.vy || 0) / l, st.vz / l, true);
  },
  /** curve: 공 둘레를 감는 두 색 나선 */
  spiral(fx, st) {
    st.ang = (st.ang || 0) + st.wdt * 24;
    for (let i = 0; i < 2; i++) {
      const a = st.ang + i * Math.PI;
      const ox = Math.cos(a) * 0.35, oy = Math.sin(a) * 0.35;
      brush(fx.glow, i ? st.c2 : st.c1, 1.2, 0.35, 0.16, 0.03, SHAPE.dot, 0, 0, true, false);
      fx.glow.emit(st.x - st.vz * ox * 0.1, st.y + oy, st.z + st.vx * ox * 0.1, 0, 0, 0);
    }
  },
  /** drop: 떨어질 자리에 줄어드는 과녁 고리 */
  target(fx, st) {
    if (!st.target) return;
    const k = 0.6 + 0.4 * Math.sin(fx.time * 14);
    const c = st.c1;
    fx.rings.ring(st.target.x, 0.05, st.target.z, 1.4, c.r * k, c.g * k, c.b * k);
    fx.rings.ring(st.target.x, 0.05, st.target.z, 0.6, c.r * 0.6, c.g * 0.6, c.b * 0.6);
  },
  /** ground: 지나간 바닥에 그을음 자국과 먼지 */
  scorch(fx, st) {
    st.t2 = (st.t2 || 0) + st.wdt;
    if (st.t2 < 0.08) return;
    st.t2 = 0;
    if (st.y < 1.2) fx.decals.addScorch(st.x, st.z, 0.9, '#1E1410', 3);
    brush(fx.dust, fx.dustHex, 1, 0.6, 0.35, 1.0, SHAPE.dot, 3, 0.6, true, true, 0.55);
    fx.dust.emit(st.x, 0.1, st.z, rnd(-1.5, 1.5), rnd(0.5, 1.5), rnd(-1.5, 1.5));
  },
  /** zigzag: 꺾이는 자리마다 잔상 별 */
  afterimage(fx, st) {
    const turn = st.pvx !== undefined ? st.vx * st.pvz - st.vz * st.pvx : 0;
    if (Math.abs(turn) > 4) { star(fx, st.x, st.y, st.z, 0.9, '#FFFFFF', 0.18); orb(fx, st.x, st.y, st.z, st.c2, 1, 0.35, 0.5, 0.1, true); }
    st.pvx = st.vx; st.pvz = st.vz;
  },
  /** giant: 땅을 울리는 고리 */
  quake(fx, st) {
    st.t2 = (st.t2 || 0) + st.wdt;
    if (st.t2 < 0.15) return;
    st.t2 = 0;
    fx.rings.emit(st.x, 0.05, st.z, 0.5, 2.5 * st.scale, 0.4, st.c1, 0.6, 0, 1, 0, true);
  },
  /** vanish: 공이 안 보이는 동안 흔들리는 빛 몇 점만 */
  shimmer(fx, st) {
    if (Math.random() < 0.5) return;
    brush(fx.glow, st.c2, 1, 0.25, 0.3, 0.05, SHAPE.ring, 0, 0, true, false);
    fx.glow.emit(st.x + rnd(-0.3, 0.3), st.y + rnd(-0.3, 0.3), st.z + rnd(-0.3, 0.3), 0, 0, 0);
  },
};

/** 발동 동작 동안 공 둘레 (launch 단계) */
export function launchFrame(fx, st, launch) {
  const L = LAUNCH_LOOK[launch] || LAUNCH_LOOK.default;
  st.acc += st.wdt * L.swirl * fx.scaleK;
  st.ang = (st.ang || 0) + st.wdt * 10;
  while (st.acc >= 1) {
    st.acc -= 1;
    const a = st.ang + Math.random() * Math.PI * 2, r = rnd(0.3, 0.6);
    brush(fx.glow, Math.random() < 0.5 ? st.c1 : st.c2, 1.15, 0.5, 0.18, 0.03, SHAPE.dot, 1.5, 2, true);
    fx.glow.emit(st.x + Math.cos(a) * r, st.y + rnd(-0.3, 0.2), st.z + Math.sin(a) * r, -Math.sin(a) * 1.2, rnd(0.5, 1.5), Math.cos(a) * 1.2);
  }
  if (L.column && st.wdt > 0 && st.y > 0.4) {
    fx.streak.segment(st.x, 0.05, st.z, st.x, st.y, st.z, 0.16, st.c1.r * 0.35, st.c1.g * 0.35, st.c1.b * 0.35, fx._cam);
  }
  return L.halo;
}
