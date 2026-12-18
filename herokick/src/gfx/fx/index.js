// src/gfx/fx/index.js — Fx: 순간 이펙트 · 이어지는 이펙트 · 상태에서 그리는 것 · 화면 이펙트 (ARCHITECTURE 12.4 · 20.9절). 담당 gfx-fx.
// 기본판: 모든 사건과 상태에 간단하고 읽기 쉬운 자리 표시 이펙트를 낸다. 입자는 풀 넷(빛 · 먼지 · 띠 · 고리)에서만 나온다.
//   사건    → feel.js(타격감 다리, cls 24종) + 아래 _event (걸음 먼지 · 필살기 · 개체 · 해저드 …)
//   상태    → 공 꼬리(ball.sp · 빠르기), 개체 모습(match.ents), 해저드 예고 원 — resync 뒤에도 같다
//   화면    → #hk-fx2d 의 번쩍임 · 집중선 · 검은 띠 · 회색 판 · 붓 획 · 의성어
// 계약과 다름: 12.4절의 파일 나눔(elements · archetypes · impacts · summons · ents · ballfx · hazardfx · screen.js, css/fx2d.css)은
//   이번 기본판 과제의 파일 목록에 없어서 이 파일 한 곳에 간단히 모았다. 화면 이펙트의 모양은 CSS 파일 대신 el.style 로 준다.

import * as THREE from '../three.js';
import { BALANCE, getSpecial } from '../../data/index.js';
import { ParticlePool, StreakPool, RingPool, SHAPE } from './particles.js';
import { createFeel, specialColors } from './feel.js';

const FXB = BALANCE.fx;
const TICK = 1 / BALANCE.tickRate;
const HL = BALANCE.field.halfLength;
const HW = BALANCE.field.halfWidth;
const BALL_R = BALANCE.ball.radius;
const OVER_PLAYERS = FXB.readability.fxAlphaOverPlayers;
const RELEASE_STOP = (BALANCE.feel.classes.special_release.hitStop || 12) * TICK;
const DEFAULT_Q = { particleScale: 1, maxParticles: 3000, maxTrails: 32 };
const CONTINUOUS = ['aura', 'smoke', 'trail', 'embers', 'stun_freeze', 'stun_shock', 'stun_burn', 'stun_dizzy'];
const HAZARD_RING = { meteor: '#FF4A2A', vent: '#FF9A3C' };
const STUN_STYLE = { freeze: 'stun_freeze', shock: 'stun_shock', burn: 'stun_burn', dizzy: 'stun_dizzy' };

const _cols = new Map();
/** '#RRGGBB' → THREE.Color (모아 둔다 — 매번 만들지 않는다) */
export function col(c) {
  if (c && c.isColor) return c;
  const k = typeof c === 'string' && c ? c : '#FFFFFF';
  let v = _cols.get(k);
  if (!v) { v = new THREE.Color(k); _cols.set(k, v); }
  return v;
}

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const _d = { x: 0, y: 0, z: 0 };
function randDir(out) {
  const u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
  out.x = s * Math.cos(t); out.y = u; out.z = s * Math.sin(t);
  return out;
}

/** 이펙트 하나의 설정. 한 개를 돌려 쓴다 */
function makeOpts() {
  return { scale: 1, color: null, color2: null, element: null, dx: 0, dy: 0, dz: 0, world: false, life: 0, mag: 1, cls: null, ev: null, match: null };
}
function resetOpts(o) {
  o.scale = 1; o.color = null; o.color2 = null; o.element = null; o.dx = 0; o.dy = 0; o.dz = 0;
  o.world = false; o.life = 0; o.mag = 1; o.cls = null; o.ev = null; o.match = null;
  return o;
}
const hasDir = (o) => o.dx * o.dx + o.dy * o.dy + o.dz * o.dz > 1e-6;

// ── 붓질 도우미 (풀에 직접 쓴다) ─────────────────────────────────────────────

function brush(pool, c, k, life, s0, s1, shape, drag, grav, world, floor = true, a = 1) {
  const b = pool.brush;
  b.color(col(c), k);
  b.life = life; b.lifeJitter = 0.3; b.s0 = s0; b.s1 = s1; b.shape = shape;
  b.drag = drag; b.grav = grav; b.world = world; b.floor = floor; b.a = a;
  return b;
}

/** n 개를 사방(또는 dir 쪽으로 spread 만큼 흩어)으로 */
function scatter(pool, n, x, y, z, v0, v1, o, spread, up = 0) {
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

function star(fx, x, y, z, size, c, life = 0.14) {
  brush(fx.glow, c, 1.4, life, size, size * 0.35, SHAPE.star, 0, 0, false, false);
  fx.glow.brush.lifeJitter = 0;
  fx.glow.emit(x, y, z, 0, 0, 0);
}

function sparks(fx, x, y, z, n, c, v0, v1, o, spread, life = 0.3, size = 0.12, grav = -12, shape = SHAPE.dot) {
  brush(fx.glow, c, 1.2, life, size, size * 0.3, shape, 2.5, grav, o.world);
  scatter(fx.glow, fx.n(n), x, y, z, v0, v1, o, spread);
}

/** 때린 방향의 속도선 (움직이는 띠) */
function lines(fx, x, y, z, n, c, o, len = 0.9, speed = 9, k = 1) {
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
function puff(fx, x, z, n, c, v0, v1, s0, s1, life, o, y = 0.08) {
  brush(fx.dust, c, 1, life, s0, s1, SHAPE.dot, 3, 0.6, o ? o.world : false, true, 0.55);
  const m = fx.n(n);
  for (let i = 0; i < m; i++) {
    const a = Math.random() * Math.PI * 2, s = rnd(v0, v1);
    fx.dust.emit(x + rnd(-0.15, 0.15), y, z + rnd(-0.15, 0.15), Math.cos(a) * s, rnd(0.3, 1.2), Math.sin(a) * s);
  }
}

function groundRing(fx, x, z, r0, r1, life, c, k = 1, world = false) {
  fx.rings.emit(x, 0.04, z, r0, r1, life, col(c), k * OVER_PLAYERS, 0, 1, 0, world);
}

function vRing(fx, x, y, z, r0, r1, life, c, o, k = 1) {
  let nx = o.dx, ny = o.dy, nz = o.dz;
  if (!hasDir(o)) { nx = 0; ny = 0; nz = 1; }
  fx.rings.emit(x, y, z, r0, r1, life, col(c), k * OVER_PLAYERS, nx, ny, nz, o.world);
}

const EL_STYLE = {
  fire: { shape: SHAPE.dot, grav: 4, drag: 1.8, smoke: true },
  water: { shape: SHAPE.dot, grav: -14, drag: 0.6 },
  wind: { shape: SHAPE.shard, grav: 0.5, drag: 2.5, swirl: true },
  earth: { shape: SHAPE.shard, grav: -16, drag: 0.4, dust: true },
  thunder: { shape: SHAPE.star, grav: 0, drag: 4, bolts: true },
  light: { shape: SHAPE.star, grav: 0.5, drag: 2.2, rays: true },
  dark: { shape: SHAPE.dot, grav: 1, drag: 2.5, smoke: true },
  ice: { shape: SHAPE.shard, grav: -10, drag: 0.8 },
  steel: { shape: SHAPE.dot, grav: -18, drag: 0.5 },
  spirit: { shape: SHAPE.dot, grav: 2.5, drag: 1.5 },
};
const EL_DEFAULT = { shape: SHAPE.dot, grav: 0, drag: 2 };

/** 원소 무늬의 입자 덩이 (BRIEF 5.1 의 "× 원소 10") */
function elementBurst(fx, x, y, z, n, o, v0, v1, life) {
  const st = EL_STYLE[o.element] || EL_DEFAULT;
  const c1 = o.color || '#FFFFFF', c2 = o.color2 || c1;
  const m = fx.n(n);
  const half = Math.ceil(m / 2);
  brush(fx.glow, c1, 1.2, life, 0.22 * o.scale, 0.04, st.shape, st.drag, st.grav, o.world, true);
  scatter(fx.glow, half, x, y, z, v0, v1, o, 0.85);
  brush(fx.glow, c2, 1.2, life * 0.8, 0.16 * o.scale, 0.03, st.shape, st.drag, st.grav, o.world, true);
  scatter(fx.glow, m - half, x, y, z, v0 * 0.7, v1 * 0.8, o, 0.9);
  if (st.smoke) {
    brush(fx.dust, c1, 0.25, life * 1.6, 0.5 * o.scale, 1.4 * o.scale, SHAPE.dot, 2.5, 1.2, o.world, true, 0.45);
    scatter(fx.dust, fx.n(n / 6), x, y, z, 0.5, 2.5, o, 1);
  }
  if (st.dust) puff(fx, x, z, n / 5, fx.dustHex, 1, 3.5, 0.4, 1.2, life * 1.5, o);
  if (st.bolts || st.rays) rays(fx, x, y, z, st.bolts ? 5 : 8, c1, 3 * o.scale, o);
  if (st.swirl) {
    for (let i = 0, k = fx.n(6); i < k; i++) {
      const a = (i / k) * Math.PI * 2;
      fx.streak.emit(x + Math.cos(a) * 0.6, y, z + Math.sin(a) * 0.6, -Math.sin(a), 0.4, Math.cos(a), 1.2, 0.05, 6, 0.3, col(c1), 1, o.world);
    }
  }
}

/** 방사형 빛살 */
function rays(fx, x, y, z, n, c, len, o) {
  const m = Math.max(3, fx.n(n));
  for (let i = 0; i < m; i++) {
    randDir(_d);
    fx.streak.emit(x, y, z, _d.x, _d.y * 0.6, _d.z, len, 0.07, len * 2.5, 0.25, col(c), 1, o.world);
  }
}

// ── 이름 붙은 이펙트 (presets) ───────────────────────────────────────────────
// 모두 (fx, x, y, z, o). o.scale · o.color · o.color2 · o.element · o.dx/dy/dz · o.world · o.mag

function hit(fx, x, y, z, o, size, nLines, ring, c) {
  star(fx, x, y, z, size, c || '#FFF6D0');
  sparks(fx, x, y, z, 6 + 8 * size, c || '#FFE7A0', 3, 7 + 3 * size, o, 0.6, 0.28);
  lines(fx, x, y, z, nLines, '#FFFFFF', o, 0.6 + 0.4 * size, 8 + 4 * size);
  if (ring) groundRing(fx, x, z, 0.2, 0.6 + 0.6 * size, 0.32, fx.dustHex, 0.9);
}

const PRESETS = {
  spark_light: (fx, x, y, z, o) => star(fx, x, y, z, 0.6 * o.scale, o.color || '#FFF6D0'),
  spark_medium: (fx, x, y, z, o) => star(fx, x, y, z, 0.9 * o.scale, o.color || '#FFF6D0'),
  spark_heavy: (fx, x, y, z, o) => star(fx, x, y, z, 1.4 * o.scale, o.color || '#FFF6D0'),
  spark_special: (fx, x, y, z, o) => star(fx, x, y, z, 2.2 * o.scale, o.color || '#FFFFFF'),
  hit_light: (fx, x, y, z, o) => hit(fx, x, y, z, o, o.scale, 2, false),
  hit_medium: (fx, x, y, z, o) => hit(fx, x, y, z, o, o.scale, 3, true),
  hit_heavy: (fx, x, y, z, o) => { hit(fx, x, y, z, o, o.scale, 5, true); puff(fx, x, z, 6, fx.dustHex, 1, 3, 0.35, 0.9, 0.6, o); },
  hit_counter: (fx, x, y, z, o) => { hit(fx, x, y, z, o, o.scale, 6, true, '#FFFFFF'); vRing(fx, x, y, z, 0.2, 1.6, 0.25, '#FFFFFF', o); },
  hit_special: (fx, x, y, z, o) => { hit(fx, x, y, z, o, o.scale * 0.8, 5, true, o.color); elementBurst(fx, x, y, z, 26, o, 3, 8, 0.45); },
  kick_soft: (fx, x, y, z, o) => puff(fx, x, z, 3, fx.dustHex, 0.6, 1.6, 0.18, 0.45, 0.35, o),
  kick_hard: (fx, x, y, z, o) => {
    puff(fx, x, z, 5, fx.dustHex, 1, 2.5, 0.25, 0.7, 0.45, o);
    lines(fx, x, y, z, 2 + 3 * o.mag, '#FFFFFF', o, 1.2, 14);
    groundRing(fx, x, z, 0.15, 0.5 + 0.6 * o.mag, 0.25, '#FFFFFF', 0.6);
  },
  kick_perfect: (fx, x, y, z, o) => {
    star(fx, x, y, z, 1.6, '#FFE27A', 0.18);
    sparks(fx, x, y, z, 18, '#FFD23C', 4, 10, o, 0.5, 0.4);
    lines(fx, x, y, z, 6, '#FFF1B0', o, 1.6, 18);
    vRing(fx, x, y, z, 0.2, 1.4, 0.3, '#FFE27A', o);
  },
  kick_volley: (fx, x, y, z, o) => { star(fx, x, y, z, 1.0, '#FFFFFF'); lines(fx, x, y, z, 4, '#FFFFFF', o, 1.2, 14); vRing(fx, x, y, z, 0.15, 0.9, 0.22, '#FFFFFF', o); },
  header: (fx, x, y, z, o) => { star(fx, x, y, z, 0.7, '#FFFFFF'); sparks(fx, x, y, z, 6, '#FFFFFF', 2, 5, o, 0.6, 0.22); },
  trap: (fx, x, y, z, o) => { puff(fx, x, z, 3, fx.dustHex, 0.4, 1.2, 0.18, 0.4, 0.3, o); groundRing(fx, x, z, 0.1, 0.45, 0.22, '#FFFFFF', 0.4); },
  steal: (fx, x, y, z, o) => { star(fx, x, y, z, 0.8, o.color || '#FFFFFF'); sparks(fx, x, y, z, 10, o.color || '#FFFFFF', 2, 5, o, 1, 0.3); groundRing(fx, x, z, 0.2, 1.0, 0.3, o.color || '#FFFFFF', 0.8); },
  block: (fx, x, y, z, o) => { star(fx, x, y, z, 0.9, '#FFFFFF'); puff(fx, x, z, 4, fx.dustHex, 0.6, 1.8, 0.25, 0.6, 0.4, o); },
  metal: (fx, x, y, z, o) => { star(fx, x, y, z, 1.1, '#FFFFFF'); sparks(fx, x, y, z, 18, '#FFB25A', 4, 10, o, 1, 0.45, 0.08, -16); },
  fence: (fx, x, y, z, o) => { star(fx, x, y, z, 0.6, '#FFFFFF'); sparks(fx, x, y, z, 6, '#FFFFFF', 2, 4, o, 0.8, 0.25); },
  bounce: (fx, x, y, z, o) => { if (o.mag > 0.12) puff(fx, x, z, 2 + 6 * o.mag, fx.dustHex, 0.5, 1 + 2 * o.mag, 0.15, 0.25 + 0.5 * o.mag, 0.4, o); },
  glove: (fx, x, y, z, o) => { star(fx, x, y, z, 1.0, '#FFFFFF'); vRing(fx, x, y, z, 0.15, 0.8, 0.22, '#FFFFFF', o); },
  parry: (fx, x, y, z, o) => { star(fx, x, y, z, 1.1, '#FFFFFF'); sparks(fx, x, y, z, 10, '#E8F4FF', 3, 7, o, 0.5, 0.3); },
  dust_big: (fx, x, y, z, o) => { puff(fx, x, z, 14, fx.dustHex, 1, 3.5, 0.4, 1.3, 0.8, o); groundRing(fx, x, z, 0.3, 1.8, 0.4, fx.dustHex, 0.7); },
  dust: (fx, x, y, z, o) => puff(fx, x, z, 4 * o.scale, o.color || fx.dustHex, 0.4, 1.4, 0.2, 0.6, 0.45, o),
  dust_ring: (fx, x, y, z, o) => groundRing(fx, x, z, 0.2, 1.2 * o.scale, 0.35, o.color || fx.dustHex, 0.8),
  dodge_flash: (fx, x, y, z, o) => {
    groundRing(fx, x, z, 0.3, 2.2, 0.4, '#6FD6FF', 1);
    brush(fx.glow, '#6FD6FF', 1, 0.5, 0.35, 0.05, SHAPE.dot, 1.5, 1.5, false);
    scatter(fx.glow, fx.n(16), x, 1, z, 0.5, 2, o, 1);
  },
  release: (fx, x, y, z, o) => { elementBurst(fx, x, y, z, 40, o, 3, 9, 0.55); groundRing(fx, x, z, 0.3, 2.5, 0.4, o.color, 1); },
  clash: (fx, x, y, z, o) => {
    star(fx, x, y, z, 2.2, '#FFFFFF', 0.2);
    elementBurst(fx, x, y, z, 50, o, 4, 11, 0.6);
    vRing(fx, x, y, z, 0.3, 3, 0.35, o.color, o);
    rays(fx, x, y, z, 10, '#FFFFFF', 4, o);
  },
  goal_burst: (fx, x, y, z, o) => {
    const c = o.color || '#FFFFFF';
    star(fx, x, y, z, 2.4, '#FFFFFF', 0.22);
    brush(fx.glow, c, 1.3, 1.1, 0.2, 0.06, SHAPE.shard, 1.2, -4, false);
    scatter(fx.glow, fx.n(70), x, y, z, 4, 12, o, 1, 3);
    brush(fx.glow, '#FFFFFF', 1.2, 0.9, 0.14, 0.04, SHAPE.star, 1.5, -3, false);
    scatter(fx.glow, fx.n(30), x, y, z, 3, 9, o, 1, 2);
    vRing(fx, x, y, z, 0.3, 3.5, 0.45, c, { dx: 1, dy: 0, dz: 0, world: false });
    groundRing(fx, x, z, 0.5, 4, 0.6, c, 1);
  },
  hazard_burst: (fx, x, y, z, o) => { star(fx, x, Math.max(0.6, y), z, 1.2, o.color || '#FFD9A0'); puff(fx, x, z, 8, fx.dustHex, 1, 3, 0.3, 1, 0.6, o); },
  speedlines: (fx, x, y, z, o) => lines(fx, x, y, z, 8 * o.scale, o.color || '#FFFFFF', o, 1.4, 12),
  kick: (fx, x, y, z, o) => PRESETS.kick_hard(fx, x, y, z, o),
  kick_ring: (fx, x, y, z, o) => vRing(fx, x, y, z, 0.15, 1.1 * o.scale, 0.25, o.color || '#FFFFFF', o),
  ring: (fx, x, y, z, o) => groundRing(fx, x, z, 0.2, 2 * o.scale, o.life || 0.4, o.color || '#FFFFFF', 1, o.world),
  ring_v: (fx, x, y, z, o) => vRing(fx, x, y, z, 0.2, 1.6 * o.scale, o.life || 0.3, o.color || '#FFFFFF', o),
  glow: (fx, x, y, z, o) => { brush(fx.glow, o.color || '#FFFFFF', 1.2, o.life || 0.25, 1.2 * o.scale, 0.2, SHAPE.dot, 0, 0, o.world, false); fx.glow.emit(x, y, z, 0, 0, 0); },
  rays: (fx, x, y, z, o) => rays(fx, x, y, z, 10, o.color || '#FFFFFF', 4 * o.scale, o),
  debris: (fx, x, y, z, o) => { brush(fx.dust, o.color || fx.dustHex, 0.8, 0.9, 0.18, 0.1, SHAPE.shard, 0.4, -16, o.world, true, 0.9); scatter(fx.dust, fx.n(14 * o.scale), x, y, z, 2, 6, o, 1, 3); },
  element_burst: (fx, x, y, z, o) => elementBurst(fx, x, y, z, 40 * o.scale, o, 3, 9, 0.55),
  sp_impact: (fx, x, y, z, o) => { star(fx, x, y, z, 1.2, o.color || '#FFFFFF'); elementBurst(fx, x, y, z, 18, o, 2, 6, 0.4); },
  summon_puff: (fx, x, y, z, o) => {
    brush(fx.dust, o.color || '#DDDDDD', 0.7, 1.0, 0.6, 1.6, SHAPE.dot, 2, 1, false, true, 0.5);
    scatter(fx.dust, fx.n(14), x, Math.max(0.5, y), z, 0.5, 2.5, o, 1);
    groundRing(fx, x, z, 0.3, 2.2, 0.5, o.color || '#FFFFFF', 0.9);
  },
  ent_puff: (fx, x, y, z, o) => { elementBurst(fx, x, Math.max(0.4, y), z, 14 * o.scale, o, 1.5, 4, 0.4); },
  ent_break: (fx, x, y, z, o) => {
    star(fx, x, Math.max(0.6, y), z, 1.2, '#FFFFFF');
    brush(fx.glow, o.color || '#FFFFFF', 1, 0.7, 0.22, 0.05, SHAPE.shard, 0.5, -14, false);
    scatter(fx.glow, fx.n(26), x, Math.max(0.6, y), z, 2, 7, o, 1, 2);
  },
  charge_perfect: (fx, x, y, z, o) => { groundRing(fx, x, z, 1.1, 0.3, 0.25, '#FFE27A', 1); star(fx, x, 0.9, z, 0.8, '#FFE27A'); },
  step_dust: (fx, x, y, z, o) => puff(fx, x, z, 1.5, fx.dustHex, 0.2, 0.8, 0.15, 0.4, 0.4, o),
  cutback: (fx, x, y, z, o) => puff(fx, x, z, 5, fx.dustHex, 0.8, 2.2, 0.2, 0.6, 0.45, o),
  land: (fx, x, y, z, o) => { puff(fx, x, z, 4, fx.dustHex, 0.6, 1.6, 0.2, 0.5, 0.4, o); groundRing(fx, x, z, 0.2, 0.8, 0.25, fx.dustHex, 0.6); },
  land_hard: (fx, x, y, z, o) => { puff(fx, x, z, 9, fx.dustHex, 1, 3, 0.3, 0.9, 0.55, o); groundRing(fx, x, z, 0.3, 1.6, 0.35, fx.dustHex, 0.8); },
  slide_dust: (fx, x, y, z, o) => puff(fx, x, z, 8, fx.dustHex, 0.5, 2, 0.25, 0.8, 0.6, o),
  hz_meteor: (fx, x, y, z, o) => {
    const r = Math.max(1, o.scale);
    star(fx, x, 0.8, z, 2.6, '#FFD27A', 0.2);
    brush(fx.glow, '#FF6A2A', 1.3, 0.8, 0.3, 0.05, SHAPE.dot, 1, -10, o.world);
    scatter(fx.glow, fx.n(40), x, 0.4, z, 3, 10, o, 1, 4);
    brush(fx.dust, '#3A2A22', 1, 1.0, 0.2, 0.1, SHAPE.shard, 0.4, -16, o.world, true, 0.9);
    scatter(fx.dust, fx.n(18), x, 0.4, z, 2, 7, o, 1, 4);
    puff(fx, x, z, 12, '#6B5E55', 1.5, 4, 0.5, 1.6, 1.0, o);
    groundRing(fx, x, z, 0.3, r * 1.3, 0.45, '#FF7A3A', 1);
  },
  hz_vent: (fx, x, y, z, o) => {
    brush(fx.glow, '#FF8A3C', 1.2, 0.9, 0.35, 0.08, SHAPE.dot, 0.6, 2, o.world);
    for (let i = 0, n = fx.n(36); i < n; i++) fx.glow.emit(x + rnd(-0.4, 0.4), 0.2, z + rnd(-0.4, 0.4), rnd(-0.8, 0.8), rnd(6, 11), rnd(-0.8, 0.8));
    brush(fx.dust, '#C9C2BC', 1, 1.4, 0.5, 1.6, SHAPE.dot, 1.2, 1.5, o.world, true, 0.45);
    for (let i = 0, n = fx.n(14); i < n; i++) fx.dust.emit(x + rnd(-0.5, 0.5), 0.5, z + rnd(-0.5, 0.5), rnd(-0.6, 0.6), rnd(3, 6), rnd(-0.6, 0.6));
  },
  hz_tide: (fx, x, y, z, o) => {
    brush(fx.dust, '#F4FBFF', 1, 0.9, 0.3, 0.7, SHAPE.dot, 2, -3, o.world, true, 0.7);
    for (let i = 0, n = fx.n(30); i < n; i++) fx.dust.emit(x + rnd(-1, 1), 0.15, rnd(-HW, HW), (o.dx || 0) * rnd(1, 3), rnd(1, 3), (o.dz || 0) * rnd(1, 3));
  },
  hz_gust: (fx, x, y, z, o) => {
    for (let i = 0, n = fx.n(24); i < n; i++) gustStreak(fx, o.dx, o.dz, o.world);
  },
  imp_flash: impFlash,
  imp_shock: impShock,
  imp_crack: impCrack,
  imp_burst: impBurst,
  imp_freeze: impFreeze,
};

function gustStreak(fx, dx, dz, world) {
  const l = Math.hypot(dx || 0, dz || 0) || 1;
  fx.streak.emit(rnd(-HL, HL), rnd(0.3, 2.2), rnd(-HW, HW), (dx || 1) / l, 0, (dz || 0) / l,
    rnd(2, 4), 0.03, rnd(12, 18), rnd(0.35, 0.6), fx.dustColor, 0.5, world);
}

// ── 임팩트 다섯 (20.9절, 기본판) ─────────────────────────────────────────────

function impFlash(fx, x, y, z, o) {
  const c1 = o.color || '#FFFFFF', c2 = o.color2 || c1;
  brush(fx.glow, '#FFFFFF', 1.4, 0.12, 0.3, 5.0, SHAPE.dot, 0, 0, false, false);
  fx.glow.brush.lifeJitter = 0;
  fx.glow.emit(x, y, z, 0, 0, 0);
  brush(fx.glow, c1, 1.2, 0.3, 0.6, 3.2, SHAPE.dot, 0, 0, false, false);
  fx.glow.emit(x, y, z, 0, 0, 0);
  for (let i = 0, n = Math.max(6, fx.n(12)); i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    fx.streak.emit(x, y, z, Math.cos(a), rnd(-0.3, 0.3), Math.sin(a), 6, 0.08, 14, 0.25, col('#FFFFFF'), 1);
  }
  sparks(fx, x, y, z, 60, c2, 8, 14, o, 1, 0.5, 0.12, -6);
  fx.screen.flashSeq('#FFFFFF', 1.0, 6, c1, 0.4, 6);
  fx.bloom(2, 0.15);
}

function impShock(fx, x, y, z, o) {
  const c1 = o.color || '#FFFFFF';
  fx.rings.emit(x, 0.05, z, 0.1, 7, 0.35, col(c1), 1);
  vRing(fx, x, y, z, 0.1, 4, 0.25, c1, o, 1);
  brush(fx.dust, fx.dustHex, 1, 0.7, 0.35, 0.9, SHAPE.dot, 1.5, 0, false, true, 0.6);
  for (let i = 0, n = fx.n(24); i < n; i++) {
    const a = (i / n) * Math.PI * 2, r = rnd(1.5, 3.5);
    fx.dust.emit(x + Math.cos(a) * r, 0.1, z + Math.sin(a) * r, Math.cos(a) * 2, rnd(2.5, 4), Math.sin(a) * 2);
  }
  fx.shake(0.2, 0.4, x, y, z);
}

function impCrack(fx, x, y, z, o) {
  const c1 = o.color || '#FFFFFF';
  const base = hasDir(o) ? Math.atan2(o.dz, o.dx) : Math.random() * Math.PI * 2;
  for (let i = 0; i < 8; i++) {
    const a = base + (i - 3.5) * 0.3 + rnd(-0.1, 0.1), len = rnd(3, 5);
    fx.streak.emit(x, 0.04, z, Math.cos(a), 0, Math.sin(a), len, 0.12, 0.01, 0.6, col(c1), 0.9);
  }
  const st = EL_STYLE[o.element] || EL_DEFAULT;
  brush(fx.dust, o.element === 'fire' ? '#FF7A2A' : o.element === 'ice' ? '#D8F6FF' : '#6E5A48', 1, 1.0, 0.22, 0.1, st.shape === SHAPE.dot ? SHAPE.shard : st.shape, 0.4, -14, false, true, 0.95);
  for (let i = 0, n = fx.n(24); i < n; i++) fx.dust.emit(x + rnd(-2, 2), 0.1, z + rnd(-2, 2), rnd(-1.5, 1.5), rnd(4, 7), rnd(-1.5, 1.5));
  fx.shake(0.3, 0.5, x, y, z);
}

function impBurst(fx, x, y, z, o) {
  const c1 = o.color || '#FFFFFF', c2 = o.color2 || c1;
  elementBurst(fx, x, y, z, 80, o, 6, 12, 0.7);
  brush(fx.glow, c2, 1.3, 0.15, 2.4, 1.2, SHAPE.dot, 0, 0, false, false);
  fx.glow.brush.lifeJitter = 0;
  fx.glow.emit(x, y, z, 0, 0, 0);
  fx.rings.emit(x, y, z, 0.5, 4, 1.0, col(c1), 0.35, 0, 1, 0);
  fx.speedLines(true, { color: c1 });
  fx.later(0.3, () => fx.speedLines(false));
}

function impFreeze(fx, x, y, z, o) {
  const c1 = o.color || '#FFFFFF';
  fx.screen.plate(RELEASE_STOP);
  fx.screen.stroke(c1, fx.toScreen(x, y, z));
  fx.letterbox(true, 0.12);
  fx.later(0.4, () => fx.letterbox(false, 0.2));
  fx.later(RELEASE_STOP, () => {
    fx.rings.emit(x, 0.05, z, 0.2, 14, 0.25, col(c1), 1);
    sparks(fx, x, y, z, 30, c1, 6, 12, o, 1, 0.4, 0.14, 0);
  });
}

// ── 공 꼬리 (상태에서) ───────────────────────────────────────────────────────

class BallTrail {
  constructor(n = 64) {
    this.n = n;
    this.x = new Float32Array(n); this.y = new Float32Array(n); this.z = new Float32Array(n); this.t = new Float64Array(n);
    this.head = 0; this.count = 0;
    this.mode = 0; this.len = FXB.trailLength.normalShot; this.w = 0.1;
    this.c1 = col('#FFFFFF'); this.c2 = col('#FFFFFF');
    this.bx = 0; this.by = 0; this.bz = 0; this.halo = false;
  }

  reset() { this.head = 0; this.count = 0; this.mode = 0; }

  push(x, y, z, t) {
    if (this.count > 0) {
      const i = (this.head - 1 + this.n) % this.n;
      if (t - this.t[i] < 1 / 90 && Math.hypot(x - this.x[i], y - this.y[i], z - this.z[i]) < 0.3) return;
    }
    const i = this.head;
    this.x[i] = x; this.y[i] = y; this.z[i] = z; this.t[i] = t;
    this.head = (i + 1) % this.n;
    if (this.count < this.n) this.count++;
  }

  sync(m, alpha, wtime) {
    const b = m.ball;
    this.halo = false;
    if (!b || b.hidden) { this.mode = 0; return; }
    if (b.tp) this.reset();
    const a = b.tp ? 1 : alpha;
    this.bx = b.px + (b.x - b.px) * a; this.by = b.py + (b.y - b.py) * a; this.bz = b.pz + (b.z - b.pz) * a;
    const sp = b.sp;
    let mode = 0;
    if (sp) {
      const c = specialColors(sp.id, sp.element);
      this.c1 = col(c.c1); this.c2 = col(c.c2);
      this.halo = true;
      if (sp.stage === 'fly') { mode = 3; this.len = FXB.trailLength.specialShot; this.w = 0.22; }
    } else if (b.mode === 'free') {
      const speed = Math.hypot(b.vx, b.vy, b.vz);
      if (speed >= FXB.trailSpeed.flame) {
        mode = 2; this.len = FXB.trailLength.normalShot * 1.4; this.w = 0.15;
        const t = m.teams && m.teams[b.lastTouchTeam];
        this.c1 = col(t ? t.colors.primary : '#FFB040'); this.c2 = col('#FFFFFF');
      } else if (speed >= FXB.trailSpeed.streak) {
        mode = 1; this.len = FXB.trailLength.normalShot; this.w = 0.08;
        this.c1 = col('#FFFFFF'); this.c2 = this.c1;
      }
    }
    this.mode = mode;
    if (mode > 0) this.push(this.bx, this.by, this.bz, wtime);
  }

  draw(fx, wtime) {
    const cam = fx._cam;
    if (this.count > 1) {
      let prevX = this.mode > 0 ? this.bx : NaN, prevY = this.by, prevZ = this.bz;
      for (let k = 0; k < this.count; k++) {
        const i = (this.head - 1 - k + this.n * 2) % this.n;
        const age = wtime - this.t[i];
        if (age > this.len) break;
        const u = 1 - age / this.len;
        if (!Number.isNaN(prevX)) {
          const c = k % 2 && this.mode === 3 ? this.c2 : this.c1;
          fx.streak.segment(this.x[i], this.y[i], this.z[i], prevX, prevY, prevZ, this.w * u, c.r * u, c.g * u, c.b * u, cam);
        }
        prevX = this.x[i]; prevY = this.y[i]; prevZ = this.z[i];
      }
    }
  }
}

// ── 개체 모습 (match.ents 에서 — resync 에도 같다) ───────────────────────────

const GEO = {};
function geo(name) {
  if (GEO[name]) return GEO[name];
  let g;
  if (name === 'box') g = new THREE.BoxGeometry(1, 1, 1);
  else if (name === 'edges') g = new THREE.EdgesGeometry(geo('box'));
  else if (name === 'sphere') g = new THREE.SphereGeometry(1, 16, 12);
  else if (name === 'body') g = new THREE.CylinderGeometry(0.3, 0.36, 1.3, 10).translate(0, 0.75, 0);
  else if (name === 'head') g = new THREE.SphereGeometry(0.22, 12, 10).translate(0, 1.6, 0);
  else g = new THREE.ConeGeometry(0.5, 1, 10).translate(0, 0.5, 0);
  GEO[name] = g;
  return g;
}

const IMMEDIATE = new Set(['shock', 'freeze', 'pull', 'fissure']);

class EntViews {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'fx-ents';
    this.views = new Map();
    this.mark = 0;
  }

  _make(e, m) {
    const c = specialColors(e.specialId, e.element);
    const team = m.teams && m.teams[e.team];
    const v = { type: e.type, e, obj: null, mats: [], c1: col(c.c1), c2: col(c.c2), mark: 0 };
    const basic = (color, opacity, additive) => {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1 || additive, opacity, depthWrite: !additive && opacity >= 1, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: !additive });
      v.mats.push(mat);
      return mat;
    };
    const lambert = (color, opacity) => {
      const mat = new THREE.MeshLambertMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
      v.mats.push(mat);
      return mat;
    };
    if (IMMEDIATE.has(e.type)) return v;
    let obj;
    switch (e.type) {
      case 'wall': case 'saveWall': {
        obj = new THREE.Group();
        obj.add(new THREE.Mesh(geo('box'), basic(v.c1, 0.42, false)));
        obj.add(new THREE.LineSegments(geo('edges'), new THREE.LineBasicMaterial({ color: v.c2, transparent: true, opacity: 0.9 })));
        v.mats.push(obj.children[1].material);
        break;
      }
      case 'clone': case 'decoy': {
        const tc = team ? team.colors.primary : '#FFFFFF';
        const op = e.type === 'decoy' ? 0.38 : 1;
        obj = new THREE.Group();
        obj.add(new THREE.Mesh(geo('body'), lambert(tc, op)), new THREE.Mesh(geo('head'), lambert('#F0D2B4', op)));
        break;
      }
      case 'mount': obj = new THREE.Mesh(geo('box'), lambert(v.c1, 1)); break;
      case 'splitBall': obj = new THREE.Mesh(geo('sphere'), lambert('#FFFFFF', 1)); break;
      case 'sweeper': obj = new THREE.Mesh(geo('sphere'), basic(v.c1, OVER_PLAYERS, false)); break;
      case 'summonProp': obj = new THREE.Mesh(geo('cone'), lambert(v.c1, 1)); break;
      default: obj = new THREE.Mesh(geo('sphere'), basic(v.c1, 1, true));
    }
    obj.name = 'ent-' + e.type;
    v.obj = obj;
    this.group.add(obj);
    return v;
  }

  _place(v, e, alpha) {
    const o = v.obj;
    if (!o) return;
    const px = e.px ?? e.x, py = e.py ?? e.y, pz = e.pz ?? e.z;
    const x = px + (e.x - px) * alpha, y = py + (e.y - py) * alpha, z = pz + (e.z - pz) * alpha;
    o.rotation.y = e.yaw || 0;
    const sx = e.sx || 1, sy = e.sy || 1, sz = e.sz || 1;
    switch (v.type) {
      case 'wall': case 'saveWall': o.position.set(x, y + sy * 0.5, z); o.scale.set(sx, sy, Math.max(0.1, sz)); break;
      case 'clone': case 'decoy': o.position.set(x, y, z); o.scale.setScalar(1); break;
      case 'mount': o.position.set(x, y + 0.45, z); o.scale.set(0.9, 0.9, 1.8); break;
      case 'splitBall': o.position.set(x, y, z); o.scale.setScalar(BALL_R); break;
      case 'sweeper': o.position.set(x, y + 0.7, z); o.scale.setScalar(0.7); break;
      case 'summonProp': o.position.set(x, y, z); o.scale.set(sx, sy, sz); break;
      default: o.position.set(x, y + 0.5, z); o.scale.setScalar(clamp(sx, 0.25, 1.2));
    }
  }

  sync(m, alpha) {
    const ents = m.ents || [];
    const mark = ++this.mark;
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      let v = this.views.get(e.id);
      if (!v || v.type !== e.type) { if (v) this._drop(v); v = this._make(e, m); this.views.set(e.id, v); }
      v.e = e;
      v.mark = mark;
      this._place(v, e, alpha);
    }
    for (const [id, v] of this.views) if (v.mark !== mark) { this._drop(v); this.views.delete(id); }
  }

  /** 고리 · 줄기로 바로 그리는 개체 (update 안, 풀을 비운 뒤) */
  draw(fx, m, alpha, time) {
    for (const v of this.views.values()) {
      const e = v.e;
      const x = (e.px ?? e.x) + (e.x - (e.px ?? e.x)) * alpha, z = (e.pz ?? e.z) + (e.z - (e.pz ?? e.z)) * alpha;
      const c = v.c1;
      switch (v.type) {
        case 'shock': {
          const r = Math.max(0.2, e.sx || 1);
          fx.rings.ring(x, 0.05, z, r, c.r, c.g, c.b);
          fx.rings.ring(x, 0.05, z, r * 0.82, c.r * 0.4, c.g * 0.4, c.b * 0.4);
          break;
        }
        case 'freeze': {
          const r = Math.max(0.3, e.sx || 1.5);
          const armed = e.data && e.data.armed;
          const k = armed ? 0.9 : 0.45 + 0.45 * Math.sin(time * 10);
          fx.rings.ring(x, 0.05, z, r, c.r * k, c.g * k, c.b * k);
          if (armed) { fx.rings.ring(x, 0.05, z, r * 0.66, c.r * 0.5, c.g * 0.5, c.b * 0.5); fx.rings.ring(x, 0.05, z, r * 0.33, c.r * 0.35, c.g * 0.35, c.b * 0.35); }
          break;
        }
        case 'pull': {
          const d = e.data || {};
          const owner = m.players && m.players[e.owner];
          const ax = owner ? owner.x : x, az = owner ? owner.z : z;
          let tx = d.tx ?? x, ty = d.ty ?? 1, tz = d.tz ?? z;
          if (d.target === 'ball' && m.ball) { tx = m.ball.x; ty = m.ball.y; tz = m.ball.z; }
          else if (typeof d.target === 'number' && m.players && m.players[d.target]) { const t = m.players[d.target]; tx = t.x; ty = 1; tz = t.z; }
          const fl = 0.7 + 0.3 * Math.sin(time * 30);
          fx.streak.segment(ax, 1.2, az, tx, ty, tz, 0.07, c.r * fl, c.g * fl, c.b * fl, fx._cam);
          break;
        }
        case 'fissure': {
          const d = e.data || {};
          fx.streak.segment(d.x0 ?? x, 0.05, d.z0 ?? z, d.x1 ?? x + 1, 0.05, d.z1 ?? z, 0.22, c.r * 0.8, c.g * 0.8, c.b * 0.8, fx._cam);
          break;
        }
        case 'splitBall': {
          const tell = e.data && e.data.tell > 0 ? e.data.tell : 0;
          if (tell > 0 && e.data.real) fx.rings.ring(x, 0.04, z, 0.3 + 0.2 * tell, c.r * tell, c.g * tell, c.b * tell);
          break;
        }
        default: break;
      }
    }
  }

  _drop(v) {
    if (v.obj) this.group.remove(v.obj);
    for (const mat of v.mats) mat.dispose();
  }

  clear() { for (const v of this.views.values()) this._drop(v); this.views.clear(); }
}

// ── 화면 이펙트 (#hk-fx2d) ───────────────────────────────────────────────────

function div(parent, cls, style) {
  const el = document.createElement('div');
  el.className = cls;
  Object.assign(el.style, { position: 'absolute', pointerEvents: 'none' }, style);
  if (parent) parent.appendChild(el);
  return el;
}

const ONO_POOL = 6;

class Screen2D {
  constructor(root) {
    this.root = root && typeof document !== 'undefined' ? root : null;
    this.fl = { color: '#FFFFFF', alpha: 0, t: 0, dur: 0, next: null };
    this.sl = { on: false, k: 0, color: '#FFFFFF', x: 50, y: 50, acc: 0 };
    this.lb = { k: 0, target: 0, rate: 4 };
    this.pl = { t: 0, dur: 0 };
    this.st = { t: 0, dur: 0.6 };
    this.onos = [];
    if (!this.root) return;
    const full = { left: '0', top: '0', width: '100%', height: '100%' };
    this.flashEl = div(this.root, 'fx2d-flash', { ...full, opacity: '0', display: 'none' });
    this.plateEl = div(this.root, 'fx2d-plate', { ...full, background: 'rgb(120,120,120)', opacity: '0', display: 'none' });
    this.strokeEl = div(this.root, 'fx2d-stroke', { left: '-10%', top: '40%', width: '120%', height: '14%', borderRadius: '50%', opacity: '0', display: 'none', transformOrigin: '0% 50%' });
    this.speedEl = div(this.root, 'fx2d-speed', { ...full, opacity: '0', display: 'none' });
    this.lbTop = div(this.root, 'fx2d-bar', { left: '0', top: '0', width: '100%', height: '0', background: '#000' });
    this.lbBot = div(this.root, 'fx2d-bar', { left: '0', bottom: '0', width: '100%', height: '0', background: '#000' });
    for (let i = 0; i < ONO_POOL; i++) {
      const el = div(this.root, 'fx2d-ono', {
        left: '0', top: '0', display: 'none', whiteSpace: 'nowrap', fontFamily: 'var(--font-title)',
        fontSize: 'calc(58px * var(--hk-scale, 1))', fontWeight: '900', letterSpacing: '0.02em',
        webkitTextStroke: 'calc(2px * var(--hk-scale, 1)) rgba(10,10,20,0.9)', textShadow: '0 4px 0 rgba(0,0,0,0.45)',
        willChange: 'transform, opacity',
      });
      this.onos.push({ el, text: '', t: 0, life: 0, x: 0, y: 0, z: 0, rot: 0, scale: 1 });
    }
  }

  flash(color, alpha, frames) {
    const f = this.fl;
    const cur = f.dur > 0 ? f.alpha * Math.max(0, 1 - f.t / f.dur) : 0;
    if (alpha < cur) return;
    f.color = color || '#FFFFFF'; f.alpha = clamp(alpha, 0, 1); f.t = 0; f.dur = Math.max(1, frames || 4) * TICK; f.next = null;
  }

  flashSeq(c1, a1, f1, c2, a2, f2) {
    this.flash(c1, a1, f1);
    this.fl.alpha = clamp(a1, 0, 1);
    this.fl.next = { color: c2, alpha: a2, frames: f2 };
  }

  plate(seconds) { this.pl.t = 0; this.pl.dur = seconds; }

  stroke(color, at) {
    if (!this.root) return;
    this.st.t = 0;
    const el = this.strokeEl;
    el.style.background = `linear-gradient(90deg, rgba(0,0,0,0) 0%, ${color} 12%, ${color} 80%, rgba(0,0,0,0) 100%)`;
    el.style.top = `${clamp(at ? at.y / (this.root.clientHeight || 720) * 100 - 7 : 40, 5, 80)}%`;
  }

  speed(on, opts) {
    const s = this.sl;
    s.on = !!on;
    if (opts) {
      if (opts.color) s.color = opts.color;
      if (typeof opts.x === 'number') s.x = clamp(opts.x <= 1 ? opts.x * 100 : opts.x, 0, 100);
      if (typeof opts.y === 'number') s.y = clamp(opts.y <= 1 ? opts.y * 100 : opts.y, 0, 100);
    }
  }

  letterbox(on, seconds) {
    this.lb.target = on ? 1 : 0;
    this.lb.rate = 1 / Math.max(0.05, typeof seconds === 'number' ? seconds : 0.25);
  }

  ono(text, x, y, z, opts) {
    if (!this.root) return;
    // 같은 글자가 가까이에 아직 떠 있으면 그것을 다시 띄운다 — 잇단 타격에 의성어가 겹쳐 찍히지 않게
    let slot = this.onos.find((o) => o.life > 0 && o.text === text && Math.hypot(o.x - x, o.z - z) < 2.5);
    if (!slot) {
      slot = this.onos[0];
      for (const o of this.onos) { if (o.life <= 0) { slot = o; break; } if (o.t > slot.t) slot = o; }
    }
    slot.text = text;
    slot.el.textContent = text;
    slot.el.style.color = (opts && opts.color) || '#FFF3C4';
    slot.t = 0; slot.life = 0.75; slot.x = x; slot.y = y; slot.z = z;
    slot.rot = rnd(-9, 9); slot.scale = (opts && opts.scale) || 1;
  }

  reset() {
    this.fl.dur = 0; this.fl.next = null; this.sl.on = false; this.sl.k = 0; this.lb.k = 0; this.lb.target = 0; this.pl.dur = 0; this.st.t = this.st.dur;
    for (const o of this.onos) o.life = 0;
    if (this.root) this.update(0, null, true);
  }

  update(dt, stage, force = false) {
    if (!this.root) return;
    // 번쩍임
    const f = this.fl;
    if (f.dur > 0) {
      f.t += dt;
      const u = f.t / f.dur;
      if (u >= 1) {
        if (f.next) { const n = f.next; f.next = null; this.flash(n.color, n.alpha, n.frames); }
        else f.dur = 0;
      }
    }
    const fa = f.dur > 0 ? f.alpha * (f.next ? 1 : Math.max(0, 1 - f.t / f.dur)) : 0;
    this.flashEl.style.display = fa > 0.003 ? 'block' : 'none';
    if (fa > 0.003) { this.flashEl.style.background = f.color; this.flashEl.style.opacity = fa.toFixed(3); }
    // 회색 판 (freeze 의 기본판)
    const p = this.pl;
    if (p.dur > 0) { p.t += dt; if (p.t >= p.dur) p.dur = 0; }
    this.plateEl.style.display = p.dur > 0 ? 'block' : 'none';
    if (p.dur > 0) this.plateEl.style.opacity = '0.6';
    // 붓 획
    const s = this.st;
    if (s.t < s.dur) {
      s.t += dt;
      const u = clamp(s.t / s.dur, 0, 1);
      this.strokeEl.style.display = u < 1 ? 'block' : 'none';
      this.strokeEl.style.opacity = (0.85 * (1 - u * u)).toFixed(3);
      this.strokeEl.style.transform = `skewY(-4deg) scaleX(${Math.min(1, u * 5).toFixed(3)})`;
    } else if (force) this.strokeEl.style.display = 'none';
    // 집중선
    const sl = this.sl;
    const before = sl.k;
    sl.k = clamp(sl.k + (sl.on ? dt * 6 : -dt * 4), 0, 1);
    if (sl.k > 0) {
      sl.acc += dt;
      if (sl.acc > 0.05 || before === 0 || force) {
        sl.acc = 0;
        const a0 = rnd(0, 6).toFixed(1);
        this.speedEl.style.background = `repeating-conic-gradient(from ${a0}deg at ${sl.x}% ${sl.y}%, rgba(255,255,255,0) 0deg 2.6deg, ${sl.color} 2.9deg 3.3deg, rgba(255,255,255,0) 3.6deg 7.5deg)`;
        const mask = `radial-gradient(circle at ${sl.x}% ${sl.y}%, rgba(0,0,0,0) 30%, rgba(0,0,0,1) 78%)`;
        this.speedEl.style.maskImage = mask;
        this.speedEl.style.webkitMaskImage = mask;
      }
      this.speedEl.style.display = 'block';
      this.speedEl.style.opacity = (sl.k * OVER_PLAYERS).toFixed(3);
    } else if (before > 0 || force) this.speedEl.style.display = 'none';
    // 검은 띠
    const lb = this.lb;
    if (lb.k !== lb.target || force) {
      lb.k = lb.target > lb.k ? Math.min(lb.target, lb.k + dt * lb.rate) : Math.max(lb.target, lb.k - dt * lb.rate);
      const h = `${(lb.k * 11).toFixed(2)}%`;
      this.lbTop.style.height = h; this.lbBot.style.height = h;
    }
    // 의성어
    for (const o of this.onos) {
      if (o.life <= 0) { if (force) o.el.style.display = 'none'; continue; }
      o.t += dt;
      if (o.t >= o.life) { o.life = 0; o.el.style.display = 'none'; continue; }
      const scr = this._scr || (this._scr = { x: 0, y: 0 });
      const on = stage && stage.worldToScreen ? stage.worldToScreen(o, scr) : false;
      if (!on) { o.el.style.display = 'none'; continue; }
      const u = o.t / o.life;
      const pop = u < 0.12 ? 0.4 + (u / 0.12) * 0.85 : u < 0.22 ? 1.25 - ((u - 0.12) / 0.1) * 0.25 : 1;
      o.el.style.display = 'block';
      o.el.style.opacity = (u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3).toFixed(3);
      o.el.style.transform = `translate(${scr.x.toFixed(1)}px, ${(scr.y - u * 30).toFixed(1)}px) translate(-50%, -50%) rotate(${o.rot.toFixed(1)}deg) scale(${(pop * o.scale).toFixed(3)})`;
    }
  }

  dispose() {
    if (!this.root) return;
    for (const el of [this.flashEl, this.plateEl, this.strokeEl, this.speedEl, this.lbTop, this.lbBot, ...this.onos.map((o) => o.el)]) el.remove();
    this.root = null;
  }
}

// ── Fx ───────────────────────────────────────────────────────────────────────

export class Fx {
  constructor(ctx) {
    this.ctx = ctx;
    this.glow = new ParticlePool(5000, { additive: true });
    this.dust = new ParticlePool(2500, { additive: false });
    this.streak = new StreakPool(384);
    this.rings = new RingPool(128);
    this.entViews = new EntViews();
    this.trail = new BallTrail();
    this.root = new THREE.Group();
    this.root.name = 'fx';
    this.root.add(this.dust.points, this.glow.points, this.rings.mesh, this.streak.mesh, this.entViews.group);
    this.screen = new Screen2D(ctx.dom && ctx.dom.fx2d);
    this.feel = createFeel(this, ctx);
    this.emitters = [];
    this.pending = [];
    this.seq = 1;
    this.match = null;
    this.alpha = 1;
    this.time = 0;
    this.wtime = 0;
    this.gustAcc = 0;
    this.dustHex = '#C8B48A';
    this.dustColor = col(this.dustHex);
    this._o = makeOpts();
    this._p = new THREE.Vector3();
    this._cam = new THREE.Vector3(0, 20, 30);
    this._warned = new Set();
    this.scaleK = 1;
    this.setQuality(ctx.quality);
    const g = ctx.stage && ctx.stage.groups && ctx.stage.groups.fx;
    if (g) g.add(this.root);
  }

  /** 이펙트 설정 하나 (돌려 쓴다 — feel.js 도 이것을 받아 채운다) */
  opts() { return resetOpts(this._o); }

  /** 품질의 입자 배율을 곱한 개수 */
  n(count) { return count <= 0 ? 0 : Math.max(1, Math.round(count * this.scaleK)); }

  async load(info) {
    try {
      const kick = info && info.pitch && info.pitch.look && info.pitch.look.kickUp;
      this.dustHex = typeof kick === 'string' ? kick : '#C8B48A';
      this.dustColor = col(this.dustHex);
    } catch { /* 먼지 색은 기본값으로 */ }
  }

  begin(match) {
    this.match = match;
    this._clearAll();
    this._rescale();
  }

  resync(match) {
    this.match = match;
    this.trail.reset();
    this.entViews.sync(match, 1);
  }

  onEvent(ev, match) {
    try {
      this.feel.onEvent(ev, match);
      this._event(ev, match);
    } catch (err) {
      this._warnOnce('event:' + ev.type, err);
    }
  }

  sync(match, alpha) {
    this.match = match;
    this.alpha = alpha;
    this.entViews.sync(match, alpha);
    this.trail.sync(match, alpha, this.wtime);
  }

  update(dt, frame) {
    const rdt = dt > 0 ? Math.min(dt, 0.1) : 0;
    const wdt = frame && typeof frame.worldDt === 'number' ? Math.min(frame.worldDt, 0.1) : rdt;
    this.time += rdt;
    this.wtime += wdt;
    this._runPending();
    const stage = this.ctx.stage;
    if (stage && stage.camera) stage.camera.getWorldPosition(this._cam);
    this._tickEmitters(rdt, wdt);
    this.glow.update(rdt, wdt);
    this.dust.update(rdt, wdt);
    this.streak.update(rdt, wdt, this._cam);
    this.rings.update(rdt, wdt);
    const m = this.match;
    if (m) {
      this.trail.draw(this, this.wtime);
      if (rdt > 0) this._ballGlow(wdt);
      this.entViews.draw(this, m, this.alpha, this.time);
      this._hazards(m, wdt);
    }
    this.streak.commit();
    this.rings.commit();
    this._rescale();
    this.screen.update(rdt, stage);
  }

  end() {
    this._clearAll();
    this.match = null;
  }

  dispose() {
    this.end();
    if (this.root.parent) this.root.parent.remove(this.root);
    this.glow.dispose(); this.dust.dispose(); this.streak.dispose(); this.rings.dispose();
    this.screen.dispose();
  }

  setQuality(q) {
    const Q = q || this.ctx.quality || DEFAULT_Q;
    this.scaleK = typeof Q.particleScale === 'number' ? Q.particleScale : 1;
    const maxP = Q.maxParticles || DEFAULT_Q.maxParticles;
    this.glow.setLimit(maxP * 0.65);
    this.dust.setLimit(maxP * 0.35);
    this.streak.setLimit((Q.maxTrails || DEFAULT_Q.maxTrails) * 8);
  }

  resize() { this._rescale(); }

  // ── 공개 API (12.4절) ──

  spawn(name, at, opts) {
    const o = this.opts();
    if (opts) {
      if (opts.color) o.color = opts.color;
      if (opts.color2) o.color2 = opts.color2;
      if (typeof opts.scale === 'number') o.scale = opts.scale;
      if (opts.dir) { o.dx = opts.dir.x || 0; o.dy = opts.dir.y || 0; o.dz = opts.dir.z || 0; }
      if (opts.element) {
        o.element = opts.element;
        const c = specialColors(null, opts.element);
        if (!o.color) o.color = c.c1;
        if (!o.color2) o.color2 = c.c2;
      }
      o.world = opts.time === 'world';
      if (typeof opts.life === 'number') o.life = opts.life;
    }
    const p = this._resolve(at);
    if (CONTINUOUS.includes(name)) return this._emitter(name, at && at.isObject3D ? at : null, -1, p, o.life || 0, o);
    const fn = PRESETS[name];
    if (!fn) { this._warnOnce('preset:' + name, null, name); return null; }
    fn(this, p.x, p.y, p.z, o);
    return { id: this.seq++, name, done: true };
  }

  stop(handle, fade) {
    if (!handle) return;
    const e = this.emitters.find((x) => x.id === handle.id);
    if (!e) return;
    const f = typeof fade === 'number' ? fade : 0.3;
    e.stopping = true;
    e.life = e.age + Math.max(0, f);
  }

  flash(color, alpha, frames) { this.screen.flash(color, alpha, frames); }
  speedLines(on, opts) { this.screen.speed(on, opts); }
  letterbox(on, seconds) { this.screen.letterbox(on, seconds); }

  onomatopoeia(text, at, opts) {
    if (!text) return;
    const p = this._resolve(at);
    this.screen.ono(String(text), p.x, p.y, p.z, opts);
  }

  presets() { return [...Object.keys(PRESETS), ...CONTINUOUS]; }

  count() {
    let trails = this.streak.alive + (this.trail.mode > 0 ? 1 : 0);
    if (trails < 0) trails = 0;
    return { particles: this.glow.alive + this.dust.alive, emitters: this.emitters.length, trails, decals: 0 };
  }

  // ── feel.js 가 부르는 것 ──

  /** 이름 붙은 순간 이펙트를 바로 (feel 이 opts() 를 채워 부른다) */
  burst(name, x, y, z, o) {
    const fn = PRESETS[name];
    if (fn) fn(this, x, y, z, o);
  }

  /** freeze 임팩트: 멈춘 화면은 떨리지 않는다 — 히트스톱이 끝난 뒤에 흔든다 (20.9절) */
  deferShake(amp, seconds, p) {
    const x = p.x, y = p.y, z = p.z;
    this.later(RELEASE_STOP, () => { if (this.ctx.camera) this.ctx.camera.shake(amp, seconds, { x, y, z }); });
  }

  // ── 안쪽 ──

  shake(amp, seconds, x, y, z) {
    const s = this.ctx.settings && typeof this.ctx.settings.shakeScale === 'number' ? this.ctx.settings.shakeScale : 1;
    if (this.ctx.camera && amp * s > 0) this.ctx.camera.shake(amp * s, seconds, { x, y, z });
  }

  bloom(scale, seconds) {
    const st = this.ctx.stage;
    if (!st || typeof st.setBloom !== 'function') return;
    st.setBloom(scale, 0);
    this.later(seconds, () => st.setBloom(1, 0.1));
  }

  later(seconds, fn) { this.pending.push({ at: this.time + seconds, fn }); }

  toScreen(x, y, z) {
    const st = this.ctx.stage;
    const out = { x: 0, y: 0 };
    if (st && st.worldToScreen) st.worldToScreen({ x, y, z }, out);
    return out;
  }

  _runPending() {
    if (!this.pending.length) return;
    const due = [];
    this.pending = this.pending.filter((p) => (p.at <= this.time ? (due.push(p), false) : true));
    for (const p of due) { try { p.fn(); } catch (err) { this._warnOnce('later', err); } }
  }

  _resolve(at) {
    const p = this._p;
    if (at && at.isObject3D) at.getWorldPosition(p);
    else if (at && typeof at.x === 'number') p.set(at.x, at.y || 0, at.z || 0);
    else p.set(0, 0, 0);
    return p;
  }

  _rescale() {
    const st = this.ctx.stage;
    if (!st || !st.size) return;
    const h = st.size.h * (st.size.pr || 1);
    this.glow.setScale(h, st.camera);
    this.dust.setScale(h, st.camera);
  }

  _clearAll() {
    this.glow.clear(); this.dust.clear(); this.streak.clear(); this.rings.clear();
    this.entViews.clear();
    this.trail.reset();
    this.emitters.length = 0;
    this.pending.length = 0;
    this.screen.reset();
    this.feel.reset();
    if (this.ctx.stage && typeof this.ctx.stage.setBloom === 'function') this.ctx.stage.setBloom(1, 0);
  }

  _warnOnce(key, err, detail) {
    if (this._warned.has(key)) return;
    this._warned.add(key);
    console.warn('[hk:fx] ' + (err ? 'effect failed' : 'unknown preset'), detail || key, err ? String(err && err.message || err) : '');
  }

  _colorsOf(specialId, element) { return specialColors(specialId, element); }

  _player(m, id) { return m && m.players && id >= 0 ? m.players[id] : null; }

  /** cls 가 없는 사건의 이펙트 (13.6 · 12.4절의 나머지) */
  _event(ev, m) {
    const o = this.opts();
    switch (ev.type) {
      case 'step': if (ev.sprint) PRESETS.step_dust(this, ev.x, 0, ev.z, o); break;
      case 'cutback': PRESETS.cutback(this, ev.x, 0, ev.z, o); break;
      case 'jump': PRESETS.step_dust(this, ev.x, 0, ev.z, o); break;
      case 'land': (ev.hard ? PRESETS.land_hard : PRESETS.land)(this, ev.x, 0, ev.z, o); break;
      case 'dodge': PRESETS.cutback(this, ev.x, 0, ev.z, o); break;
      case 'swing': if (ev.kind === 'slide') PRESETS.slide_dust(this, ev.x, 0, ev.z, o); break;
      case 'tackle': if (ev.result !== 'whiff') PRESETS.slide_dust(this, ev.x, 0, ev.z, o); break;
      case 'dropBall': PRESETS.ring(this, ev.x, 0, ev.z, o); break;
      case 'shotCharged': {
        const p = this._player(m, ev.by);
        if (p && ev.stage === 'perfect') PRESETS.charge_perfect(this, p.x, 0, p.z, o);
        break;
      }
      case 'special': this._special(ev, m, o); break;
      case 'summon': {
        const c = this._colorsOf(ev.specialId, null);
        o.color = c.c1; o.color2 = c.c2; o.element = c.element;
        PRESETS.summon_puff(this, ev.x, ev.y || 0, ev.z, o);
        break;
      }
      case 'entSpawn': {
        const c = this._colorsOf(ev.specialId, ev.element);
        o.color = c.c1; o.color2 = c.c2; o.element = c.element; o.scale = 0.8;
        PRESETS.ent_puff(this, ev.x, ev.y || 0, ev.z, o);
        break;
      }
      case 'entEnd': {
        const ent = m && m.ents ? m.ents.find((e) => e.id === ev.ent) : null;
        const c = this._colorsOf(ent ? ent.specialId : null, ent ? ent.element : null);
        o.color = c.c1; o.color2 = c.c2; o.element = c.element; o.scale = 0.6;
        if (ev.reason === 'broken') PRESETS.ent_break(this, ev.x, ev.y || 0, ev.z, o);
        else PRESETS.ent_puff(this, ev.x, ev.y || 0, ev.z, o);
        break;
      }
      case 'clash': this._clash(ev, m, o); break;
      case 'duel': {
        const ta = m && m.teams ? m.teams[0].colors.primary : '#FFFFFF';
        const tb = m && m.teams ? m.teams[1].colors.primary : '#FFFFFF';
        o.color = ta; o.color2 = tb;
        PRESETS.clash(this, ev.x, 1.1, ev.z, o);
        break;
      }
      case 'hazard': this._hazardEvent(ev, o); break;
      case 'stun': {
        const name = STUN_STYLE[ev.kind];
        const p = this._player(m, ev.victim);
        if (name && p) { o.world = true; this._emitter(name, null, ev.victim, p, Math.max(0.2, (ev.ticks || 30) * TICK), o); }
        break;
      }
      case 'stunEnd': this._stopFollow(ev.victim, 'stun_'); break;
      default: break;
    }
  }

  _special(ev, m, o) {
    const c = this._colorsOf(ev.id, ev.element);
    o.color = c.c1; o.color2 = c.c2; o.element = c.element;
    if (ev.phase === 'windup') {
      const p = this._player(m, ev.by);
      const sec = clamp(((ev.ticks || 30) / Math.max(0.05, ev.slow || 1)) * TICK, 0.2, 3);
      if (p) this._emitter('aura', null, ev.by, p, sec, o);
    } else if (ev.phase === 'release') {
      if (ev.kind !== 'save' && ev.impact) {
        if (typeof ev.dx === 'number') { o.dx = ev.dx; o.dz = ev.dz; }
        this.burst('imp_' + ev.impact, ev.x, ev.y || 1, ev.z, o);
      }
    } else if (ev.phase === 'impact') {
      if (ev.what !== 'player') PRESETS.sp_impact(this, ev.x, ev.y || 0.5, ev.z, o);
    } else if (ev.phase === 'end') {
      this._stopFollow(ev.by, 'aura');
    }
  }

  _clash(ev, m, o) {
    if (ev.stage === 'start') {
      const c = this._colorsOf(ev.shotId, null);
      o.color = c.c1;
      PRESETS.ring_v(this, ev.x, ev.y || 1, ev.z, o);
      if (ev.struggle) this.speedLines(true, { color: c.c1 });
      return;
    }
    if (ev.stage !== 'result') return;
    this.speedLines(false);
    if (!ev.saveId) return;
    let sp = null;
    try { sp = getSpecial(ev.saveId); } catch { sp = null; }
    const impact = sp && sp.choreo && sp.choreo.impact;
    if (!impact) return;
    const c = this._colorsOf(ev.saveId, null);
    resetOpts(o);
    o.color = c.c1; o.color2 = c.c2; o.element = c.element;
    const gk = this._player(m, ev.gk);
    const x = gk ? gk.x : ev.x, z = gk ? gk.z : ev.z;
    this.burst('imp_' + impact, x, 1.2, z, o);
  }

  _hazardEvent(ev, o) {
    if (ev.stage !== 'start') return;
    o.world = true;
    o.scale = ev.r || 1;
    o.dx = ev.dx || 0; o.dz = ev.dz || 0;
    const fn = PRESETS['hz_' + ev.kind];
    if (fn) fn(this, ev.x || 0, 0, ev.z || 0, o);
  }

  _hazards(m, wdt) {
    const hz = m.hazards;
    if (!hz) return;
    for (let i = 0; i < hz.length; i++) {
      const h = hz[i];
      if (h.stage === 'warn' && HAZARD_RING[h.type] && h.r > 0) {
        const c = col(HAZARD_RING[h.type]);
        const k = 0.6 + 0.4 * Math.sin(this.time * 12);
        this.rings.ring(h.x, 0.05, h.z, h.r, c.r * k, c.g * k, c.b * k);
        const total = (h.t || 0) + (h.next || 0);
        const u = total > 0 ? clamp((h.next || 0) / total, 0, 1) : 0;
        if (u > 0.02) this.rings.ring(h.x, 0.05, h.z, h.r * u, c.r * 0.7, c.g * 0.7, c.b * 0.7);
      } else if (h.stage === 'active' && h.type === 'gust') {
        this.gustAcc += wdt * 30 * this.scaleK;
        while (this.gustAcc >= 1) { this.gustAcc -= 1; gustStreak(this, h.dx, h.dz, true); }
      }
    }
  }

  /** 필살 공의 빛무리 (상태에서) */
  _ballGlow(wdt) {
    const t = this.trail;
    if (!t.halo && t.mode !== 2) return;
    brush(this.glow, t.c1, 1.1, 0.06, t.mode === 2 ? 0.5 : 0.9, 0.5, SHAPE.dot, 0, 0, false, false, 0.8);
    this.glow.brush.lifeJitter = 0;
    this.glow.emit(t.bx, t.by, t.bz, 0, 0, 0);
    if (wdt > 0 && Math.random() < 0.6) {
      brush(this.glow, Math.random() < 0.5 ? t.c1 : t.c2, 1.1, 0.4, 0.18, 0.03, SHAPE.dot, 2, t.mode === 2 ? 2 : 0, true);
      this.glow.emit(t.bx + rnd(-0.1, 0.1), t.by + rnd(-0.1, 0.1), t.bz + rnd(-0.1, 0.1), rnd(-0.6, 0.6), rnd(-0.3, 0.8), rnd(-0.6, 0.6));
    }
  }

  // ── 이어지는 이펙트 ──

  _emitter(name, follow, pid, p, life, o) {
    if (this.emitters.length >= 48) this.emitters.shift();
    const e = {
      id: this.seq++, name, follow, pid, x: p.x, y: p.y, z: p.z,
      life: life > 0 ? life : Infinity, age: 0, acc: 0, stopping: false, world: !!o.world,
      c1: o.color || '#FFFFFF', c2: o.color2 || o.color || '#FFFFFF', scale: o.scale || 1, element: o.element,
    };
    this.emitters.push(e);
    return e;
  }

  _stopFollow(pid, prefix) {
    for (const e of this.emitters) if (e.pid === pid && e.name.startsWith(prefix)) { e.stopping = true; e.life = e.age; }
  }

  _tickEmitters(rdt, wdt) {
    if (!this.emitters.length) return;
    const m = this.match;
    const keep = [];
    for (const e of this.emitters) {
      const dt = e.world ? wdt : rdt;
      e.age += dt;
      if (e.age >= e.life) continue;
      keep.push(e);
      if (dt <= 0 || e.stopping) continue;
      if (e.follow) { e.follow.getWorldPosition(this._p); e.x = this._p.x; e.y = this._p.y; e.z = this._p.z; }
      else if (e.pid >= 0 && m && m.players && m.players[e.pid]) {
        const pl = m.players[e.pid], a = this.alpha;
        e.x = pl.px + (pl.x - pl.px) * a; e.y = pl.py + (pl.y - pl.py) * a; e.z = pl.pz + (pl.z - pl.pz) * a;
      }
      EMIT[e.name](this, e, dt);
    }
    this.emitters = keep;
  }
}

/** 이어지는 이펙트의 한 프레임 몫. 초당 rate 개 × 품질 배율 */
function rate(fx, e, dt, perSec) {
  e.acc += dt * perSec * fx.scaleK * e.scale;
  const n = Math.floor(e.acc);
  e.acc -= n;
  return n;
}

const EMIT = {
  aura(fx, e, dt) {
    for (let i = 0, n = rate(fx, e, dt, 60); i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = rnd(0.25, 0.6);
      brush(fx.glow, Math.random() < 0.6 ? e.c1 : e.c2, 1.1, 0.6, 0.24, 0.04, (EL_STYLE[e.element] || EL_DEFAULT).shape, 1, 3, e.world);
      fx.glow.emit(e.x + Math.cos(a) * r, e.y + rnd(0.1, 1.8), e.z + Math.sin(a) * r, 0, rnd(0.5, 2), 0);
    }
  },
  smoke(fx, e, dt) {
    for (let i = 0, n = rate(fx, e, dt, 12); i < n; i++) {
      brush(fx.dust, e.c1 === '#FFFFFF' ? '#8A8A8A' : e.c1, 0.6, 1.2, 0.4, 1.3, SHAPE.dot, 1, 1, e.world, true, 0.45);
      fx.dust.emit(e.x + rnd(-0.3, 0.3), e.y + 0.2, e.z + rnd(-0.3, 0.3), rnd(-0.3, 0.3), rnd(0.5, 1.2), rnd(-0.3, 0.3));
    }
  },
  trail(fx, e, dt) {
    for (let i = 0, n = rate(fx, e, dt, 60); i < n; i++) {
      brush(fx.glow, e.c1, 1, 0.35, 0.3 * e.scale, 0.05, SHAPE.dot, 0, 0, e.world, false);
      fx.glow.emit(e.x, e.y, e.z, 0, 0, 0);
    }
  },
  embers(fx, e, dt) {
    for (let i = 0, n = rate(fx, e, dt, 20); i < n; i++) {
      brush(fx.glow, Math.random() < 0.5 ? e.c1 : e.c2, 1.1, 0.8, 0.12, 0.02, SHAPE.dot, 0.8, 2, e.world);
      fx.glow.emit(e.x + rnd(-0.4, 0.4), e.y + rnd(0, 0.5), e.z + rnd(-0.4, 0.4), rnd(-0.3, 0.3), rnd(0.5, 1.5), rnd(-0.3, 0.3));
    }
  },
  stun_freeze(fx, e, dt) {
    for (let i = 0, n = rate(fx, e, dt, 14); i < n; i++) {
      brush(fx.glow, '#BFF3FF', 1, 0.6, 0.18, 0.05, SHAPE.shard, 1, -1, e.world);
      fx.glow.emit(e.x + rnd(-0.45, 0.45), e.y + rnd(0.1, 1.7), e.z + rnd(-0.45, 0.45), 0, rnd(-0.2, 0.2), 0);
    }
  },
  stun_shock(fx, e, dt) {
    for (let i = 0, n = rate(fx, e, dt, 18); i < n; i++) {
      brush(fx.glow, '#FFE600', 1.2, 0.12, 0.22, 0.05, SHAPE.star, 0, 0, e.world, false);
      fx.glow.emit(e.x + rnd(-0.5, 0.5), e.y + rnd(0.2, 1.8), e.z + rnd(-0.5, 0.5), 0, 0, 0);
    }
  },
  stun_burn(fx, e, dt) {
    for (let i = 0, n = rate(fx, e, dt, 24); i < n; i++) {
      brush(fx.glow, Math.random() < 0.5 ? '#FF5A1F' : '#FFD23C', 1.1, 0.5, 0.2, 0.03, SHAPE.dot, 1, 3, e.world);
      fx.glow.emit(e.x + rnd(-0.35, 0.35), e.y + rnd(0.1, 1.5), e.z + rnd(-0.35, 0.35), 0, rnd(0.8, 2), 0);
    }
  },
  stun_dizzy(fx, e, dt) {
    for (let i = 0, n = rate(fx, e, dt, 10); i < n; i++) {
      const a = fx.time * 6 + i * 2.1;
      brush(fx.glow, '#FFF4C2', 1.2, 0.25, 0.2, 0.08, SHAPE.star, 0, 0, e.world, false);
      fx.glow.emit(e.x + Math.cos(a) * 0.4, e.y + 2.05, e.z + Math.sin(a) * 0.4, -Math.sin(a) * 1.5, 0, Math.cos(a) * 1.5);
    }
  },
};
