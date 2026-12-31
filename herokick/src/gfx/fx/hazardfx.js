// src/gfx/fx/hazardfx.js — 해저드의 순간 이펙트 (ARCHITECTURE 12.4 · 4.6 · 9.8절). 담당 gfx-fx.
//# allFunctionsCalledOnLoad
// hazard 사건의 start 에 분출 · 낙하 · 밀물 · 돌풍(HAZARD_PRESETS), 상태의 warn 에 바닥 예고 원, active 돌풍에 바람 줄기.
// 붙박이 모습(분출구 · 석등 · 물결)은 gfx-stage 의 몫이고, hit 의 타격감은 feel.js(cls 'hazard')가 낸다.

import { BALANCE } from '../../data/index.js';
import { SHAPE } from './particles.js';
import { col, rnd, clamp, brush, scatter, star, puff } from './elements.js';
import { groundRing, drawWarnRing } from './shock.js';

const HL = BALANCE.field.halfLength;
const HW = BALANCE.field.halfWidth;

/** 예고 원의 색 (해저드 종류별) */
export const HAZARD_RING = Object.freeze({ meteor: '#FF4A2A', vent: '#FF9A3C' });

export function gustStreak(fx, dx, dz, world) {
  const l = Math.hypot(dx || 0, dz || 0) || 1;
  fx.streak.emit(rnd(-HL, HL), rnd(0.3, 2.2), rnd(-HW, HW), (dx || 1) / l, 0, (dz || 0) / l,
    rnd(2, 4), 0.03, rnd(12, 18), rnd(0.35, 0.6), fx.dustColor, 0.5, world);
}

export const HAZARD_PRESETS = Object.freeze({
  hz_meteor(fx, x, y, z, o) {
    const r = Math.max(1, o.scale);
    star(fx, x, 0.8, z, 2.6, '#FFD27A', 0.2);
    brush(fx.glow, '#FF6A2A', 1.3, 0.8, 0.3, 0.05, SHAPE.dot, 1, -10, o.world);
    scatter(fx.glow, fx.n(40), x, 0.4, z, 3, 10, o, 1, 4);
    brush(fx.dust, '#3A2A22', 1, 1.0, 0.2, 0.1, SHAPE.shard, 0.4, -16, o.world, true, 0.9);
    scatter(fx.dust, fx.n(18), x, 0.4, z, 2, 7, o, 1, 4);
    puff(fx, x, z, 12, '#6B5E55', 1.5, 4, 0.5, 1.6, 1.0, o);
    groundRing(fx, x, z, 0.3, r * 1.3, 0.45, '#FF7A3A', 1);
    fx.decals.addScorch(x, z, r * 1.6, '#1A120E');
  },
  hz_vent(fx, x, y, z, o) {
    brush(fx.glow, '#FF8A3C', 1.2, 0.9, 0.35, 0.08, SHAPE.dot, 0.6, 2, o.world);
    for (let i = 0, n = fx.n(36); i < n; i++) fx.glow.emit(x + rnd(-0.4, 0.4), 0.2, z + rnd(-0.4, 0.4), rnd(-0.8, 0.8), rnd(6, 11), rnd(-0.8, 0.8));
    brush(fx.dust, '#C9C2BC', 1, 1.4, 0.5, 1.6, SHAPE.dot, 1.2, 1.5, o.world, true, 0.45);
    for (let i = 0, n = fx.n(14); i < n; i++) fx.dust.emit(x + rnd(-0.5, 0.5), 0.5, z + rnd(-0.5, 0.5), rnd(-0.6, 0.6), rnd(3, 6), rnd(-0.6, 0.6));
  },
  hz_tide(fx, x, y, z, o) {
    brush(fx.dust, '#F4FBFF', 1, 0.9, 0.3, 0.7, SHAPE.dot, 2, -3, o.world, true, 0.7);
    for (let i = 0, n = fx.n(30); i < n; i++) fx.dust.emit(x + rnd(-1, 1), 0.15, rnd(-HW, HW), (o.dx || 0) * rnd(1, 3), rnd(1, 3), (o.dz || 0) * rnd(1, 3));
  },
  hz_gust(fx, x, y, z, o) {
    for (let i = 0, n = fx.n(24); i < n; i++) gustStreak(fx, o.dx, o.dz, o.world);
  },
  hazard_burst(fx, x, y, z, o) { star(fx, x, Math.max(0.6, y), z, 1.2, o.color || '#FFD9A0'); puff(fx, x, z, 8, fx.dustHex, 1, 3, 0.3, 1, 0.6, o); },
});

/** hazard 사건 (start 만) */
export function hazardEvent(fx, ev, o) {
  if (ev.stage !== 'start') return;
  o.world = true;
  o.scale = ev.r || 1;
  o.dx = ev.dx || 0; o.dz = ev.dz || 0;
  const fn = HAZARD_PRESETS['hz_' + ev.kind];
  if (fn) fn(fx, ev.x || 0, 0, ev.z || 0, o);
}

/** 상태: 예고 원 · 부는 바람 (프레임마다) */
export class HazardFx {
  constructor() { this.gustAcc = 0; }

  reset() { this.gustAcc = 0; }

  draw(fx, m, wdt) {
    const hz = m.hazards;
    if (!hz) return;
    for (let i = 0; i < hz.length; i++) {
      const h = hz[i];
      if (h.stage === 'warn' && HAZARD_RING[h.type] && h.r > 0) {
        const total = (h.t || 0) + (h.next || 0);
        const u = total > 0 ? clamp((h.next || 0) / total, 0, 1) : 0;
        drawWarnRing(fx, h.x, h.z, h.r, col(HAZARD_RING[h.type]), u, fx.time);
      } else if (h.stage === 'active' && h.type === 'gust') {
        this.gustAcc += wdt * 30 * fx.scaleK;
        while (this.gustAcc >= 1) { this.gustAcc -= 1; gustStreak(fx, h.dx, h.dz, true); }
      }
    }
  }
}
