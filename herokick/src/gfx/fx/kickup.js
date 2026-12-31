// src/gfx/fx/kickup.js — surface kick-up (STADIUM_SPEC 7.4). Owner gfx-fx (loaded lazily by decals.js, not title-path code).
//# allFunctionsCalledOnLoad
// Per look.kickUp.type: what flies up from the pitch on sprint steps, slides / tackles, kicks and landings.
// Counts × look.kickUp.amount × quality particleScale (fx.n). Uses the existing fx pools (dust = normal blend, glow = additive),
// so it adds no draw call and no program. The beach tide band (ctx.stage.surfaceAt = 1, WET) swaps the recipe for water droplets.
// Seeded (hash of the event) — no Math.random here. No allocation per event: the generator state lives in a Uint32Array and the
// per-event doubles (x, z, amount, direction) travel in a Float64Array scratch, so no HeapNumber is boxed for a context slot or a
// call argument (RV-03: the old module-level `let seed` and double arguments allocated ~19 KB per 10 s of play).

import { brush, col } from './elements.js';
import { SHAPE } from './particles.js';
import { groundRing } from './shock.js';

// particle kinds: [pool 'd'|'g', colour (null = kickUp colour), k, life, s0, s1, shape, drag, grav, v0, v1, up0, up1, alpha, floor]
const P = {
  blade: ['d', null, 1, 0.5, 0.1, 0.06, SHAPE.shard, 1.2, -9, 1.4, 3.2, 1.8, 3.6, 1, true],
  clod: ['d', '#5A3F28', 1, 0.6, 0.13, 0.1, SHAPE.dot, 0.8, -12, 1.0, 2.4, 2.2, 3.6, 1, true],
  puff: ['d', null, 1, 0.45, 0.2, 0.6, SHAPE.dot, 3, 0.6, 0.5, 1.6, 0.3, 1.2, 0.55, true],
  grain: ['d', null, 1, 0.45, 0.07, 0.05, SHAPE.dot, 1, -12, 2.2, 4.6, 2.4, 4.4, 1, true],
  slow: ['d', null, 1, 2.5, 0.25, 0.75, SHAPE.dot, 0.3, -1.62, 0.5, 1.3, 0.8, 1.7, 0.5, true],
  glint: ['g', '#EAFBFF', 1.4, 0.28, 0.2, 0.04, SHAPE.star, 0, 0, 0, 0.2, 0, 0.3, 1, false],
  shard: ['d', null, 1, 0.55, 0.09, 0.05, SHAPE.shard, 0.8, -12, 1.8, 3.8, 1.8, 3.4, 1, true],
  frost: ['d', '#F4FBFF', 1, 0.6, 0.18, 0.55, SHAPE.dot, 2.5, 0.4, 0.4, 1.2, 0.2, 0.9, 0.5, true],
  spark: ['g', null, 2, 0.4, 0.09, 0.02, SHAPE.dot, 1.5, -6, 1.4, 3.4, 1.4, 3.0, 1, true],
  ash: ['d', '#3A2E2A', 1, 0.7, 0.25, 0.7, SHAPE.dot, 2.5, 0.5, 0.4, 1.3, 0.3, 1.0, 0.5, true],
  light: ['d', null, 1, 0.5, 0.2, 0.55, SHAPE.dot, 3, 0.5, 0.4, 1.2, 0.2, 0.8, 0.38, true],
  drop: ['d', '#E8F6FF', 1, 0.5, 0.07, 0.05, SHAPE.dot, 0.8, -12, 1.4, 3.4, 2.4, 4.4, 0.9, true],
};
// per type: [sprint step, slide, kick (mag > 0.6), hard land] — each a list of [kind, count]; ring: 'dust' | 'slow' | 'ripple'
const T = {
  grass_blades: { step: [['blade', 2]], slide: [['blade', 8], ['clod', 3]], kick: [['blade', 6]], land: [['blade', 3]] },
  dust_puff: { step: [['puff', 2]], slide: [['puff', 10]], slideRing: 'dust', kick: [['puff', 4]], land: [['puff', 8]], landRing: 'dust' },
  sand_spray: { step: [['grain', 3]], slide: [['grain', 14], ['puff', 4]], kick: [['grain', 6]], land: [['grain', 10]] },
  slow_dust: { step: [['slow', 2]], slide: [['slow', 10]], kick: [['slow', 5]], land: [['slow', 12]], landRing: 'slow' },
  ice_shards: { step: [['glint', 1]], slide: [['shard', 10], ['frost', 6]], kick: [['shard', 4]], land: [['shard', 6]] },
  ember_sparks: { step: [['spark', 2]], slide: [['spark', 12], ['ash', 3]], kick: [['spark', 5]], land: [['spark', 8]] },
  stone_dust: { step: [['light', 1]], stepChance: 0.3, slide: [['light', 5]], kick: [['light', 2]], land: [['light', 4]] },
  WET: { step: [['drop', 6]], slide: [['drop', 14]], slideRing: 'ripple', kick: null, land: [['drop', 20]] },
};

const SEED = new Uint32Array(1);
SEED[0] = 1;
const rnd = () => { SEED[0] = Math.imul(SEED[0], 1664525) + 1013904223; return SEED[0] / 4294967296; };
// scratch: 0 x · 1 z · 2 count scale · 3 dx · 4 dz
const A = new Float64Array(5);
/** seed from the scratch position (A[0], A[1] already hold ev.x, ev.z: no second boxed read) */
const reseed = (ev) => { SEED[0] = (((A[0] * 977) | 0) ^ Math.imul((A[1] * 613) | 0, 40503) ^ Math.imul(ev.by | 0, 2654435761) ^ (ev.type === 'ballBounce' ? (ev.speed * 131) | 0 : 0)) || 1; };

function emitKind(fx, name, cnt, color) {
  const p = P[name];
  const pool = p[0] === 'g' ? fx.glow : fx.dust;
  if (!pool) return;
  brush(pool, p[1] || color, p[2], p[3], p[4], p[5], p[6], p[7], p[8], true, p[14], p[13]);
  pool.brush.lifeJitter = 0.3;
  const m = fx.n(cnt * A[2]);
  const dx = A[3], dz = A[4], dir = dx * dx + dz * dz > 0.01;
  for (let i = 0; i < m; i++) {
    let a = rnd() * 6.2832, ca = Math.cos(a), sa = Math.sin(a);
    if (dir) { ca = ca * 0.55 + dx * 0.8; sa = sa * 0.55 + dz * 0.8; const l = Math.hypot(ca, sa) || 1; ca /= l; sa /= l; }
    const s = p[9] + (p[10] - p[9]) * rnd(), up = p[11] + (p[12] - p[11]) * rnd();
    pool.emit(A[0] + (rnd() - 0.5) * 0.3, 0.06 + rnd() * 0.06, A[1] + (rnd() - 0.5) * 0.3, ca * s, up, sa * s);
  }
}

/** emit list L at the scratch position A[0..1] with count scale A[2] and direction A[3..4] */
function list(fx, L, color) {
  if (!L) return;
  for (let i = 0; i < L.length; i++) emitKind(fx, L[i][0], L[i][1], color);
}

function ring(fx, kind, x, z, color, big) {
  if (!kind) return;
  if (kind === 'ripple') groundRing(fx, x, z, 0.2, big ? 1.6 : 1.1, 0.5, '#E8F6FF', 0.8);
  else if (kind === 'slow') groundRing(fx, x, z, 0.3, big ? 2.2 : 1.6, 1.4, color, 0.6);
  else groundRing(fx, x, z, 0.2, big ? 1.6 : 1.2, 0.35, color, 0.7);
}

/**
 * kickUp(fx, ev, m, type, wet) — called by marks.onEvent for every event (wet 0/1: its beach tide band test, once per event); acts on step · jump · land · swing{slide} · tackle · kick · ballBounce.
 * fx.kick = look.kickUp object (fx/index.js load); type = look.kickUp.type.
 */
export function kickUp(fx, ev, m, type, wetIn) {
  const t = ev.type;
  if (t !== 'step' && t !== 'jump' && t !== 'land' && t !== 'swing' && t !== 'tackle' && t !== 'kick' && t !== 'ballBounce') return;
  if (t === 'swing' && ev.kind !== 'slide') return;
  if (t === 'tackle' && (ev.result === 'whiff' || (ev.how !== undefined && ev.how !== 'slide'))) return;   // 서서 뺏기 · 어깨 싸움은 땅을 쓸지 않는다
  let wet;
  if (wetIn === 0 || wetIn === 1) wet = wetIn === 1;            // marks.onEvent already ran the band test (or the pitch has none)
  else { const stage = fx.ctx && fx.ctx.stage; wet = stage && typeof stage.surfaceAt === 'function' ? stage.surfaceAt(ev.x, ev.z) === 1 : false; }
  if (t === 'step' && !ev.sprint && !wet) return;               // most events: a walking step on a dry pitch — nothing read, nothing boxed
  if (t === 'ballBounce' && !wet) return;
  const R = wet ? T.WET : (T[type] || T.dust_puff);
  const kick = fx.kick || null;
  const amount = kick && typeof kick.amount === 'number' ? kick.amount : 1;
  const color = (kick && kick.color) || fx.dustHex || '#C8B48A';
  col(color);
  A[0] = ev.x; A[1] = ev.z; A[2] = wet ? 1 : amount; A[3] = 0; A[4] = 0;
  reseed(ev);
  switch (t) {
    case 'step': {
      if (R.stepChance && rnd() > R.stepChance) return;
      if (wet && !ev.sprint) A[2] *= 0.5;
      list(fx, R.step, color);
      break;
    }
    case 'jump': list(fx, R.step, color); break;
    case 'land':
      if (ev.hard) { list(fx, R.land, color); ring(fx, R.landRing, A[0], A[1], color, true); }
      else list(fx, R.step, color);
      break;
    case 'swing': A[3] = ev.dx || 0; A[4] = ev.dz || 0; list(fx, R.slide, color); ring(fx, R.slideRing, A[0], A[1], color, false); break;
    case 'tackle': A[2] *= 0.6; list(fx, R.slide, color); break;
    case 'kick':
      if ((ev.mag ?? 0) > 0.6 && (ev.y ?? 0) < 0.5 && R.kick) list(fx, R.kick, color);
      break;
    case 'ballBounce':
      if ((ev.speed || 0) > 4) { A[2] = Math.min(1, (ev.speed || 0) / 14); list(fx, R.land, color); ring(fx, 'ripple', A[0], A[1], color, true); }
      break;
    default: break;
  }
}
