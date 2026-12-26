// src/gfx/fx/shock.js — 충격파 · 고리 (ARCHITECTURE 12.4 · 20.9절의 shock). 담당 gfx-fx.
//# allFunctionsCalledOnLoad
// 고리는 RingPool 하나로 그린다: 퍼지는 고리(emit) 와 한 프레임짜리 고리(ring — 상태에서 그리는 개체 · 예고 원).
// 바닥 고리는 선수의 발밑 고리보다 아래(y 0.04)에, 불투명도는 readability.fxAlphaOverPlayers 까지.

import { col, rnd, hasDir, brush, OVER_PLAYERS } from './elements.js';
import { SHAPE } from './particles.js';

/** 바닥에서 퍼지는 고리 r0 → r1 (life 초) */
export function groundRing(fx, x, z, r0, r1, life, c, k = 1, world = false) {
  fx.rings.emit(x, 0.04, z, r0, r1, life, col(c), k * OVER_PLAYERS, 0, 1, 0, world);
}

/** o 의 방향(없으면 +Z)을 보는 선 고리 */
export function vRing(fx, x, y, z, r0, r1, life, c, o, k = 1) {
  let nx = o.dx, ny = o.dy, nz = o.dz;
  if (!hasDir(o)) { nx = 0; ny = 0; nz = 1; }
  fx.rings.emit(x, y, z, r0, r1, life, col(c), k * OVER_PLAYERS, nx, ny, nz, o.world);
}

/** 둘레에 솟는 먼지 기둥 n 개 (반지름 r0–r1) */
export function dustPillars(fx, x, z, n, r0, r1, c, o) {
  brush(fx.dust, c, 1, 0.7, 0.35, 0.9, SHAPE.dot, 1.5, 0, o.world, true, 0.6);
  for (let i = 0, m = fx.n(n); i < m; i++) {
    const a = (i / m) * Math.PI * 2 + rnd(-0.1, 0.1), r = rnd(r0, r1);
    fx.dust.emit(x + Math.cos(a) * r, 0.1, z + Math.sin(a) * r, Math.cos(a) * 2, rnd(2.5, 4), Math.sin(a) * 2);
  }
}

/** 겹 고리 한 프레임 (개체 shock 의 지금 반지름 r) */
export function drawShockEnt(fx, x, z, r, c) {
  fx.rings.ring(x, 0.05, z, r, c.r, c.g, c.b);
  fx.rings.ring(x, 0.05, z, r * 0.82, c.r * 0.4, c.g * 0.4, c.b * 0.4);
}

/** 고리 세 겹 한 프레임 (개체 freeze 의 덫) */
export function drawTrapRings(fx, x, z, r, c, armed, time) {
  const k = armed ? 0.9 : 0.45 + 0.45 * Math.sin(time * 10);
  fx.rings.ring(x, 0.05, z, r, c.r * k, c.g * k, c.b * k);
  if (armed) {
    fx.rings.ring(x, 0.05, z, r * 0.66, c.r * 0.5, c.g * 0.5, c.b * 0.5);
    fx.rings.ring(x, 0.05, z, r * 0.33, c.r * 0.35, c.g * 0.35, c.b * 0.35);
  }
}

/** 예고 원: 바깥 고리 + 줄어드는 안 고리 (u 1 → 0) */
export function drawWarnRing(fx, x, z, r, c, u, time) {
  const k = 0.6 + 0.4 * Math.sin(time * 12);
  fx.rings.ring(x, 0.05, z, r, c.r * k, c.g * k, c.b * k);
  if (u > 0.02) fx.rings.ring(x, 0.05, z, r * u, c.r * 0.7, c.g * 0.7, c.b * 0.7);
}
