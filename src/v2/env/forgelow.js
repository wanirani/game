// PIECE 4 (2026-12-24, lane FORGE-B; docs/v2/ENV_KIT.md 28.3): the lower forge - posts of the fire corridor, what stands behind a doorway, the stone of the smith. Same shape as iron.js: PROPS[name](G, x, y, z, o); x, z = the middle of the foot, `rot` in radians.
// No texture of its own: ironwall, metal, sootstone, white. Nothing here has a collision.
import { hash, vnoise } from './geo.js';
import { PROPS } from './props.js';
import { define, at, box8, pal, night, lerp, glow, shadow, UP, FWD } from './iron.js';

define({
  /** A POST of the corridor beside a vent, flat on the side wall, with its pipe lamp on the side that looks at the camera. { h 214, lit true } x = the wall's face, side 1 = a west wall, -1 = an east wall. The lamp's halo is the one a fire of the corridor makes thin before it comes (game/forgefx.js) [about 260 triangles] */
  firepost(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), s = o.side ?? 1, h = o.h ?? 214, P = at(x, y, z), I = { tint: C.dark, vary: 0.18 }, a = Math.min(0, s * 15), b = Math.max(0, s * 15);
    for (let j = 0; j < 2; j++) box8(G, 'ironwall', P, a, b, h * j / 2, h * (j + 1) / 2, -18, 18, { tint: [0.62, 0.56, 0.58], vary: 0.2, faces: 'FLR' });
    for (const hh of [0, h * 0.5, h - 10]) box8(G, 'metal', P, a - (s < 0 ? 2.5 : 0), b + (s > 0 ? 2.5 : 0), hh, hh + 10, -21, 21, { ...I, tk: 1.1 });
    PROPS.pipelamp(G, x + s * 9, y, z - 20, { y0: h * 0.72, lit: o.lit !== false, era: o.era });
  },
  /** WHAT IS SEEN THROUGH A DOORWAY of a side wall when the next room is not in the world: its floor and its far wall, dark, with a little of its light at the door. { w 300 (how far it goes), d 150 (the door), h 300, c [r, g, b], side 1 = to the east } x = the door's plane, z = its south edge. No black hole [about 40 triangles] */
  farroom(G, x, y, z, o = {}) {
    const w = o.w ?? 300, d = o.d ?? 150, h = o.h ?? 300, s = o.side ?? 1, c = o.c ?? [0.1, 0.14, 0.2], n = 4, U = (i) => x + s * w * i / n, q = (i, v) => { const t = i / n, k = (1 - t) ** 1.5 * (1 - 0.72 * v) * (0.8 + 0.3 * hash(i, v * 7)) + 0.05; return c.map((e) => e * k); }, E = { emis: 1, tint: [1.5, 1.5, 1.5], keep: true, fog: 0 };
    for (let i = 0; i < n; i++) { for (let j = 0; j < 2; j++) G.quad4('sootstone', [U(i), y + h * j / 2, z + d], [U(i + 1), y + h * j / 2, z + d], [U(i + 1), y + h * (j + 1) / 2, z + d], [U(i), y + h * (j + 1) / 2, z + d], FWD, { ...E, mul: [q(i, j / 2), q(i + 1, j / 2), q(i + 1, (j + 1) / 2), q(i, (j + 1) / 2)] });
      if (o.floor !== false) G.quad4('ironfloor', [U(i), y + 0.4, z], [U(i + 1), y + 0.4, z], [U(i + 1), y + 0.4, z + d], [U(i), y + 0.4, z + d], UP, { ...E, mul: [q(i, 0), q(i + 1, 0), q(i + 1, 0), q(i, 0)] }); }
  },
  /** THE BED OF COALS IN THE GREAT FURNACE as a changing part (move 'none'): phase 0 = dead (nothing is drawn: the furnace has its own black one), 1 = it is awake. Same place as `greatfurnace` with the same { h 520, d 150 } [48 triangles] */
  furnacebed(G, x, y, z, o = {}) {
    const s = (o.fh ?? 520) / 460, cz = z - (o.fd ?? 150) + 26 + 112 * s, mz = cz - 108 * s - 1.2, y0 = y + 53 * s, m = 12, ph = o.phase ?? 1, p = (i, r) => { const a = i / m * 3.1416; return [x - Math.cos(a) * 47 * s * r, y0 + Math.sin(a) * 38 * s * r, mz - (1 - r) * 6 * s]; }, e = (q) => { const k = Math.max(0.02, ph) * (1.25 - 0.8 * (q[1] - y0) / (38 * s)); return [k, k, k]; };
    if (ph <= 0) return; for (let i = 0; i < m; i++) for (const [r0, r1] of [[0.02, 0.5], [0.5, 1]]) { const q = [p(i, r0), p(i, r1), p(i + 1, r1), p(i + 1, r0)]; G.quad4('livecoals', ...q, FWD, { emis: 1, tint: [2.3, 0.62, 0.42], mul: q.map(e), ua: [1, 0, 0], va: [0, 1, 0], fog: 0.4, keep: true }); }
  },
  /** THE STONE BESIDE THE ANCHOR BELL: a hand-high slab of the hall's own stone set upright by the smith, seven rows scratched into it, a hammer head let in over them, two candle ends at its foot. { w 58, h 74, lit true } z = its front [about 190 triangles] */
  smithstone(G, x, y, z, o = {}) {
    const C = pal(night(o)), w = (o.w ?? 58) / 2, h = o.h ?? 74, P = at(x, y, z + 9), S = { tint: [0.92, 0.88, 0.86], vary: 0.18 };
    box8(G, 'sootstone', P, -w - 9, w + 9, 0, 9, -13, 16, { ...S, tk: 1.5 }); box8(G, 'sootstone', P, -w, w, 9, h - 12, -9, 9, { ...S, tk: 1.4 }); box8(G, 'sootstone', P, -w * 0.72, w * 0.72, h - 12, h, -9, 9, { ...S, tk: 1.5 });
    PROPS.wallwords(G, x, y + 15, z - 0.6, { w: w * 1.6, h: h * 0.42, rows: 5 }); box8(G, 'metal', P, -11, 11, h - 24, h - 15, 9, 12, { tint: C.brass, tk: 1.4 }); box8(G, 'metal', P, -2, 2, h - 34, h - 24, 9, 11, { tint: C.brass }); shadow(G, x, y, z, w * 1.6, 22, 0.5);
    if (o.lit !== false) for (const [u, l] of [[-w - 3, 9], [w - 4, 6], [w + 4, 11]]) { const c = P(u, 9, 12); G.lathe('white', c[0], c[2], [[2.6, c[1]], [2.4, c[1] + l], [0, c[1] + l + 0.6]], 7, { tint: [1.1, 1, 0.84] }); G.lathe('white', c[0], c[2], [[0, c[1] + l + 0.5], [1.5, c[1] + l + 3], [0, c[1] + l + 9]], 6, { emis: 1, tint: [2.2, 1.5, 0.66], fog: 0.4 }); glow(G, c[0], c[1] + l + 5, c[2] - 4, 20, [0.6, 0.36, 0.14]); }
  },
});
