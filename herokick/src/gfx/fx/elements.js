// src/gfx/fx/elements.js — 원소 10종의 이펙트 말씨 (ARCHITECTURE 12.4 · 20.9절, BRIEF 5.1 "임팩트 5 × 원소 10"). 담당 gfx-fx.
//# allFunctionsCalledOnLoad
// 이 파일은 다른 fx 파일이 같이 쓰는 붓(입자를 풀에 바로 쓰는 작은 함수)과 두 표를 가진다.
//   ELEMENT_LOOK — 원소마다 입자 모양 · 중력 · 끌림 · 덧붙는 무늬(연기 · 흙먼지 · 번개 줄기 · 빛살 · 소용돌이)
//   MOTIF_RULES  — roster 의 fx.motif 글(예: "흩날리는 모란 꽃잎")에서 낱말을 찾아 입자 모양을 고른다
// 색은 언제나 special.fx.color/color2 가 먼저, 없으면 elementInfo (feel.js 의 specialColors).
// 고품질 다듬기는 표의 값과 붓만 바꾸면 된다 — 사건 처리(index.js)와 임팩트 차례(impacts.js)는 손대지 않는다.

import * as THREE from '../three.js';
import { BALANCE, elementInfo, getSpecial } from '../../data/index.js';
import { SHAPE } from './particles.js';

export const FXB = BALANCE.fx;
export const TICK = 1 / BALANCE.tickRate;
export const OVER_PLAYERS = FXB.readability.fxAlphaOverPlayers;

const _cols = new Map();
/** '#RRGGBB' → THREE.Color (모아 둔다 — 매번 만들지 않는다) */
export function col(c) {
  if (c && c.isColor) return c;
  const k = typeof c === 'string' && c ? c : '#FFFFFF';
  let v = _cols.get(k);
  if (!v) { v = new THREE.Color(k); _cols.set(k, v); }
  return v;
}

export const rnd = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const _d = { x: 0, y: 0, z: 0 };
export function randDir(out) {
  const u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
  out.x = s * Math.cos(t); out.y = u; out.z = s * Math.sin(t);
  return out;
}

/** 이펙트 하나의 설정. Fx 가 한 개를 돌려 쓴다 */
export function makeOpts() {
  return { scale: 1, color: null, color2: null, element: null, specialId: null, dx: 0, dy: 0, dz: 0, world: false, life: 0, mag: 1, cls: null, ev: null, match: null, by: -1, look: null, floorK: 1 };
}
export function resetOpts(o) {
  o.scale = 1; o.color = null; o.color2 = null; o.element = null; o.specialId = null; o.dx = 0; o.dy = 0; o.dz = 0;
  o.world = false; o.life = 0; o.mag = 1; o.cls = null; o.ev = null; o.match = null; o.by = -1; o.look = null; o.floorK = 1;
  return o;
}
export const hasDir = (o) => o.dx * o.dx + o.dy * o.dy + o.dz * o.dz > 1e-6;

// ── 붓 (풀에 직접 쓴다 — 프레임마다 객체를 만들지 않는다) ─────────────────────

export function brush(pool, c, k, life, s0, s1, shape, drag, grav, world, floor = true, a = 1) {
  const b = pool.brush;
  b.color(col(c), k);
  b.life = life; b.lifeJitter = 0.3; b.s0 = s0; b.s1 = s1; b.shape = shape;
  b.drag = drag; b.grav = grav; b.world = world; b.floor = floor; b.a = a;
  return b;
}

/** n 개를 사방(또는 o 의 방향 쪽으로 spread 만큼 흩어)으로 */
export function scatter(pool, n, x, y, z, v0, v1, o, spread, up = 0) {
  const dir = o && spread < 1 && hasDir(o);
  for (let i = 0; i < n; i++) {
    randDir(_d);
    let vx = _d.x, vy = _d.y, vz = _d.z;
    if (dir) {
      vx = o.dx * (1 - spread) + vx * spread; vy = o.dy * (1 - spread) + vy * spread; vz = o.dz * (1 - spread) + vz * spread;
      const l = Math.hypot(vx, vy, vz) || 1;
      vx /= l; vy /= l; vz /= l;
    }
    const s = rnd(v0, v1);
    pool.emit(x, y, z, vx * s, vy * s + up, vz * s);
  }
}

/** 별 섬광 하나 */
export function star(fx, x, y, z, size, c, life = 0.14, rim = null) {
  const g = fx.glow, d = fx.dust;
  if (!g.starFlip) {
    brush(g, c, 1.4, life, size, size * 0.35, SHAPE.star, 0, 0, false, false);
    g.brush.lifeJitter = 0;
    g.emit(x, y, z, 0, 0, 0);
    return;
  }
  // 붓 그림의 불꽃(tex/fx/hit_spark): 그림이 스스로 터져 나가므로 점은 줄지 않고 자란다. 빛은 밝은 바닥(얼음 · 모래)에서 안 보이므로
  // 같은 그림을 진한 색으로 한 겹 먼저 깔아 테두리를 만든다 (보통 섞기 — 먼지 풀, 그리기는 늘지 않는다)
  const L = life * STAR.life;
  if (size > STAR.soft) size = STAR.soft + (size - STAR.soft) * 0.6;
  let turn = 0;
  if (d.starFlip && size >= STAR.rimFrom) {
    brush(d, rim || rimOf(c), 1, L * 1.1, size * STAR.rim, size * STAR.rim * STAR.grow, SHAPE.star, 0, 0, false, false, STAR.rimAlpha);
    d.brush.lifeJitter = 0; d.brush.hold = true;
    d.emit(x, y, z, 0, 0, 0);
    d.brush.hold = false;
    turn = d.turn();
  }
  brush(g, c, STAR.k, L, size, size * STAR.grow, SHAPE.star, 0, 0, false, false);
  g.brush.lifeJitter = 0; g.brush.hold = true;
  g.emit(x, y, z, 0, 0, 0);
  g.brush.hold = false;
  if (turn > 0) g.turn(turn);
}

/**
 * 붓 불꽃: 수명 · 자라는 배율 · 테두리의 크기 · 진하기 · 테두리를 두르는 가장 작은 크기(m).
 * k = 밝기 (면이 넓어 옛 십자 별의 1.4 로는 번짐이 두 선수를 하얗게 덮었다), soft = 이보다 큰 불꽃은 넘는 만큼을 6할만 키운다
 */
const STAR = Object.freeze({ k: 0.92, soft: 1.6, life: 1.45, grow: 1.12, rim: 1.38, rimAlpha: 1, rimFrom: 0.45 });
const _rims = new Map();
/** 불꽃 색 → 테두리 색: 흰 · 크림 · 금빛은 주황, 그 밖에는 같은 색을 짙게 */
function rimOf(c) {
  const k = c && c.isColor ? c.getHexString() : c;
  let r = _rims.get(k);
  if (!r) {
    const h = col(c).getHSL(_hsl);
    r = h.s < 0.25 || h.l > 0.86 || (h.h > 0.08 && h.h < 0.17) ? new THREE.Color('#F0780F') : new THREE.Color().setHSL(h.h, Math.min(1, h.s * 1.1), Math.min(h.l, 0.55) * 0.62);
    _rims.set(k, r);
  }
  return r;
}
const _hsl = { h: 0, s: 0, l: 0 };

/** 빛 공 하나 (크기 s0 → s1) */
export function orb(fx, x, y, z, c, k, life, s0, s1, world = false) {
  brush(fx.glow, c, k, life, s0, s1, SHAPE.dot, 0, 0, world, false);
  fx.glow.brush.lifeJitter = 0;
  fx.glow.emit(x, y, z, 0, 0, 0);
}

export function sparks(fx, x, y, z, n, c, v0, v1, o, spread, life = 0.3, size = 0.12, grav = -12, shape = SHAPE.dot) {
  brush(fx.glow, c, 1.2, life, size, size * 0.3, shape, 2.5, grav, o.world);
  scatter(fx.glow, fx.n(n), x, y, z, v0, v1, o, spread);
}

/** 때린 방향의 속도선 (움직이는 띠) */
export function lines(fx, x, y, z, n, c, o, len = 0.9, speed = 9, k = 1) {
  const m = fx.n(n);
  let dx = o.dx, dy = o.dy, dz = o.dz;
  if (!hasDir(o)) { const a = Math.random() * Math.PI * 2; dx = Math.cos(a); dy = 0; dz = Math.sin(a); }
  for (let i = 0; i < m; i++) {
    const jx = dx + rnd(-0.35, 0.35), jy = dy + rnd(-0.2, 0.3), jz = dz + rnd(-0.35, 0.35);
    fx.streak.emit(x + rnd(-0.15, 0.15), y + rnd(-0.2, 0.2), z + rnd(-0.15, 0.15), jx, jy, jz,
      len * rnd(0.7, 1.2), 0.045 * (o.scale || 1), speed * rnd(0.8, 1.2), rnd(0.12, 0.2), col(c), k, o.world);
  }
}

/** 땅의 먼지 (보통 섞기 — 빛나지 않는다) */
export function puff(fx, x, z, n, c, v0, v1, s0, s1, life, o, y = 0.08) {
  brush(fx.dust, c, 1, life, s0, s1, SHAPE.dot, 3, 0.6, o ? o.world : false, true, 0.55);
  const m = fx.n(n);
  for (let i = 0; i < m; i++) {
    const a = Math.random() * Math.PI * 2, s = rnd(v0, v1);
    fx.dust.emit(x + rnd(-0.15, 0.15), y, z + rnd(-0.15, 0.15), Math.cos(a) * s, rnd(0.3, 1.2), Math.sin(a) * s);
  }
}

/** 방사형 빛살 n 줄 (길이 len) */
export function rays(fx, x, y, z, n, c, len, o, life = 0.25, flat = 0.6) {
  const m = Math.max(3, fx.n(n));
  for (let i = 0; i < m; i++) {
    randDir(_d);
    fx.streak.emit(x, y, z, _d.x, _d.y * flat, _d.z, len, 0.07, len * 2.5, life, col(c), 1, o.world);
  }
}

/** 꺾인 번개 줄기 하나 (길이 len, 마디 segs) — 바로 사라지는 띠 조각으로 */
export function bolt(fx, x, y, z, dx, dy, dz, len, c, o, segs = 5) {
  let px = x, py = y, pz = z;
  const step = len / segs;
  for (let i = 0; i < segs; i++) {
    const jx = dx + rnd(-0.6, 0.6), jy = dy + rnd(-0.5, 0.5), jz = dz + rnd(-0.6, 0.6);
    const l = Math.hypot(jx, jy, jz) || 1;
    fx.streak.emit(px, py, pz, jx / l, jy / l, jz / l, step, 0.06, 0.01, 0.12, col(c), 1.2, o.world);
    px += (jx / l) * step; py += (jy / l) * step; pz += (jz / l) * step;
  }
}

// ── 원소 표 ──────────────────────────────────────────────────────────────────
// shape: 입자 모양, grav: 위(+) 아래(−) 가속, drag: 끌림, 그리고 덧붙는 무늬 한둘.
// smoke 연기 · dust 흙먼지 · bolts 번개 줄기 · rays 빛살 · swirl 소용돌이 띠 · drops 물보라 · shards 파편 · wisps 도깨비불

export const ELEMENT_LOOK = Object.freeze({
  fire: { shape: SHAPE.dot, grav: 4, drag: 1.8, smoke: true, trailFlicker: 0.35 },
  water: { shape: SHAPE.dot, grav: -14, drag: 0.6, drops: true, trailFlicker: 0.1 },
  wind: { shape: SHAPE.shard, grav: 0.5, drag: 2.5, swirl: true, trailFlicker: 0.15 },
  earth: { shape: SHAPE.shard, grav: -16, drag: 0.4, dust: true, trailFlicker: 0.05 },
  thunder: { shape: SHAPE.star, grav: 0, drag: 4, bolts: true, trailFlicker: 0.6 },
  light: { shape: SHAPE.star, grav: 0.5, drag: 2.2, rays: true, trailFlicker: 0.2 },
  dark: { shape: SHAPE.dot, grav: 1, drag: 2.5, smoke: true, trailFlicker: 0.25 },
  ice: { shape: SHAPE.shard, grav: -10, drag: 0.8, shards: true, trailFlicker: 0.1 },
  steel: { shape: SHAPE.dot, grav: -18, drag: 0.5, shards: true, trailFlicker: 0.3 },
  spirit: { shape: SHAPE.dot, grav: 2.5, drag: 1.5, wisps: true, trailFlicker: 0.3 },
});
export const ELEMENT_DEFAULT = Object.freeze({ shape: SHAPE.dot, grav: 0, drag: 2, trailFlicker: 0.2 });

export function elementLook(element) { return ELEMENT_LOOK[element] || ELEMENT_DEFAULT; }

/** 원소의 쇳조각 · 흙덩이 색 (crack 임팩트의 파편) */
export const DEBRIS_COLOR = Object.freeze({
  fire: '#FF7A2A', water: '#9FD8FF', wind: '#CFF5E2', earth: '#6E5A48', thunder: '#FFF6A0',
  light: '#FFF1C8', dark: '#2A1240', ice: '#D8F6FF', steel: '#9AA6B4', spirit: '#7FFFE0',
});

// ── 무늬 표: fx.motif 글의 낱말 → 입자 모양 (위에서부터 처음 맞는 것) ─────────
// 고품질 다듬기에서는 같은 낱말에 진짜 스프라이트를 붙이면 된다.

export const MOTIF_RULES = Object.freeze([
  { re: /꽃잎|잎|갈대|솔잎|깃털|깃발|비단|천/, shape: SHAPE.shard, grav: -1.2, drag: 3.2, s: 1.1 },
  { re: /눈가루|눈송이|서리|얼음|결정/, shape: SHAPE.shard, grav: -2.5, drag: 2.4, s: 0.8 },
  { re: /별|빛살|반짝|불티|플레어/, shape: SHAPE.star, grav: 0, drag: 2.8, s: 1 },
  { re: /고리|파문|동심원|후광|원/, shape: SHAPE.ring, grav: 0, drag: 3, s: 1.3 },
  { re: /바위|돌|벽돌|파편|쇳조각|조각|모래/, shape: SHAPE.shard, grav: -15, drag: 0.5, s: 1 },
  { re: /물방울|물보라|물결|물살|파도|물줄기/, shape: SHAPE.dot, grav: -12, drag: 0.7, s: 0.9 },
  { re: /연기|안개|먹|그림자|어둠/, shape: SHAPE.dot, grav: 1.2, drag: 2.6, s: 1.4 },
  { re: /불|불꽃|불씨|불똥|화염/, shape: SHAPE.dot, grav: 3.5, drag: 1.8, s: 1 },
]);

const _motif = new Map();
/** 필살기의 무늬 입자 { shape, grav, drag, s } — 맞는 낱말이 없으면 원소의 모양 */
export function motifOf(sp, element) {
  const key = sp && sp.id ? sp.id : '#' + (element || '');
  let m = _motif.get(key);
  if (m) return m;
  const text = sp && sp.fx && sp.fx.motif ? String(sp.fx.motif) : '';
  const rule = text ? MOTIF_RULES.find((r) => r.re.test(text)) : null;
  const el = elementLook(element || (sp && sp.element));
  m = rule ? { shape: rule.shape, grav: rule.grav, drag: rule.drag, s: rule.s } : { shape: el.shape, grav: el.grav, drag: el.drag, s: 1 };
  _motif.set(key, m);
  return m;
}

/** 무늬 입자 n 개 (c1/c2 반반) — burst 임팩트 · 비행 중 흩뿌림이 쓴다 */
export function motifParticles(fx, x, y, z, n, o, v0, v1, life, sp) {
  const mt = motifOf(sp, o.element);
  const c1 = o.color || '#FFFFFF', c2 = o.color2 || c1;
  const m = fx.n(n);
  const half = Math.ceil(m / 2);
  brush(fx.glow, c1, 1.2, life, 0.24 * mt.s * o.scale, 0.05, mt.shape, mt.drag, mt.grav, o.world, true);
  scatter(fx.glow, half, x, y, z, v0, v1, o, 0.9);
  brush(fx.glow, c2, 1.15, life * 0.85, 0.18 * mt.s * o.scale, 0.04, mt.shape, mt.drag, mt.grav, o.world, true);
  scatter(fx.glow, m - half, x, y, z, v0 * 0.8, v1 * 0.9, o, 0.95);
}

/** 원소 무늬의 입자 덩이 (BRIEF 5.1 의 "× 원소 10") */
export function elementBurst(fx, x, y, z, n, o, v0, v1, life) {
  const st = elementLook(o.element);
  const c1 = o.color || '#FFFFFF', c2 = o.color2 || c1;
  const m = fx.n(n);
  const half = Math.ceil(m / 2);
  brush(fx.glow, c1, 1.2, life, 0.22 * o.scale, 0.04, st.shape, st.drag, st.grav, o.world, true);
  scatter(fx.glow, half, x, y, z, v0, v1, o, 0.85);
  brush(fx.glow, c2, 1.2, life * 0.8, 0.16 * o.scale, 0.03, st.shape, st.drag, st.grav, o.world, true);
  scatter(fx.glow, m - half, x, y, z, v0 * 0.7, v1 * 0.8, o, 0.9);
  elementExtras(fx, x, y, z, n, o, life);
}

/** 원소의 덧붙는 무늬 (연기 · 흙먼지 · 번개 · 빛살 · 소용돌이 · 물보라 · 파편 · 도깨비불) */
export function elementExtras(fx, x, y, z, n, o, life) {
  const st = elementLook(o.element);
  const c1 = o.color || '#FFFFFF', c2 = o.color2 || c1;
  if (st.smoke) {
    brush(fx.dust, o.element === 'dark' ? c1 : c2, 0.25, life * 1.6, 0.5 * o.scale, 1.4 * o.scale, SHAPE.dot, 2.5, 1.2, o.world, true, 0.45);
    scatter(fx.dust, fx.n(n / 6), x, y, z, 0.5, 2.5, o, 1);
  }
  if (st.dust) puff(fx, x, z, n / 5, fx.dustHex, 1, 3.5, 0.4, 1.2, life * 1.5, o);
  if (st.bolts) for (let i = 0, k = Math.max(2, fx.n(4)); i < k; i++) { randDir(_d); bolt(fx, x, y, z, _d.x, _d.y * 0.5, _d.z, 2.5 * o.scale, i % 2 ? c2 : c1, o); }
  if (st.rays) rays(fx, x, y, z, 8, c1, 3 * o.scale, o);
  if (st.swirl) {
    for (let i = 0, k = fx.n(6); i < k; i++) {
      const a = (i / k) * Math.PI * 2;
      fx.streak.emit(x + Math.cos(a) * 0.6, y, z + Math.sin(a) * 0.6, -Math.sin(a), 0.4, Math.cos(a), 1.2, 0.05, 6, 0.3, col(c1), 1, o.world);
    }
  }
  if (st.drops) {
    brush(fx.glow, c2, 1, life * 1.2, 0.12 * o.scale, 0.05, SHAPE.dot, 0.4, -16, o.world, true);
    scatter(fx.glow, fx.n(n / 4), x, y, z, 3, 7, o, 1, 3);
  }
  if (st.shards) {
    brush(fx.glow, c2, 1.1, life, 0.16 * o.scale, 0.06, SHAPE.shard, 0.6, -14, o.world, true);
    scatter(fx.glow, fx.n(n / 4), x, y, z, 3, 8, o, 1, 2);
  }
  if (st.wisps) {
    brush(fx.glow, c2, 1.2, life * 1.8, 0.28 * o.scale, 0.08, SHAPE.dot, 1.8, 2.5, o.world, false);
    scatter(fx.glow, fx.n(n / 6), x, y, z, 0.6, 2, o, 1, 1);
  }
}

/** 필살기의 색: special.fx.color 가 먼저, 없으면 원소 색 (12.4절). 공 꼬리 · 개체 · 타격감 다리가 같이 쓴다 */
export function specialColors(specialId, element) {
  let sp = null;
  if (specialId) { try { sp = getSpecial(specialId); } catch { sp = null; } }
  const el = element || (sp && sp.element) || null;
  let info = null;
  if (el) { try { info = elementInfo(el); } catch { info = null; } }
  const c1 = (sp && sp.fx && sp.fx.color) || (info && info.primary) || '#FFFFFF';
  const c2 = (sp && sp.fx && sp.fx.color2) || (info && info.secondary) || '#FFFFFF';
  return { c1, c2, element: el, sp };
}
