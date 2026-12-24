// PIECE 4 (2026-12-24, lane FORGE-B; docs/v2/AREA_FORMAT.md 18.9): the lower forge - posts of the fire corridor, what stands behind a doorway, the stone of the smith. Same shape as iron.js: PROPS[name](G, x, y, z, o); x, z = the middle of the foot, `rot` in radians.
// No texture of its own: ironwall, metal, sootstone, white. Nothing here has a collision.
import { hash, vnoise } from './geo.js';
import { PROPS } from './props.js';
import { define, at, box8, face, pal, night, lerp, glow, shadow, UP, FWD } from './iron.js';

define({
  /** A POST of the corridor beside a vent, flat on the side wall, with its pipe lamp on the side that looks at the camera. { h 214, lit true } x = the wall's face, side 1 = a west wall, -1 = an east wall. The lamp's halo is the one a fire of the corridor makes thin before it comes (game/forgefx.js) [about 260 triangles] */
  firepost(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), s = o.side ?? 1, h = o.h ?? 214, P = at(x, y, z), I = { tint: C.dark, vary: 0.18 }, a = Math.min(0, s * 15), b = Math.max(0, s * 15);
    for (let j = 0; j < 2; j++) box8(G, 'ironwall', P, a, b, h * j / 2, h * (j + 1) / 2, -18, 18, { tint: [0.62, 0.56, 0.58], vary: 0.2, faces: 'FLR' });
    for (const hh of [0, h * 0.5, h - 10]) box8(G, 'metal', P, a - (s < 0 ? 2.5 : 0), b + (s > 0 ? 2.5 : 0), hh, hh + 10, -21, 21, { ...I, tk: 1.1 });
    PROPS.pipelamp(G, x + s * 9, y, z - 20, { y0: h * 0.72, lit: o.lit !== false, era: o.era });
  },
  /** WHAT IS SEEN THROUGH A DOORWAY of a side wall when the next room is not in the world: its floor and its far wall, dark, with a little of its light at the door. { w 300 (how far it goes), d 150 (the door), h 300, c [r, g, b], side 1 = to the east, roof (stone over it, seen from above; a number = so far south of the door too) } x = the door's plane, z = its south edge. No black hole [about 40 triangles] */
  farroom(G, x, y, z, o = {}) {
    const w = o.w ?? 300, d = o.d ?? 150, h = o.h ?? 300, s = o.side ?? 1, c = o.c ?? [0.1, 0.14, 0.2], n = 4, U = (i) => x + s * w * i / n, q = (i, v) => { const t = i / n, k = (1 - t) ** 1.5 * (1 - 0.72 * v) * (0.8 + 0.3 * hash(i, v * 7)) + 0.05; return c.map((e) => e * k); }, E = { emis: 1, tint: [1.5, 1.5, 1.5], keep: true, fog: 0 };
    for (let i = 0; i < n; i++) { for (let j = 0; j < 2; j++) G.quad4('sootstone', [U(i), y + h * j / 2, z + d], [U(i + 1), y + h * j / 2, z + d], [U(i + 1), y + h * (j + 1) / 2, z + d], [U(i), y + h * (j + 1) / 2, z + d], FWD, { ...E, mul: [q(i, j / 2), q(i + 1, j / 2), q(i + 1, (j + 1) / 2), q(i, (j + 1) / 2)] });
      if (o.floor !== false) G.quad4('ironfloor', [U(i), y + 0.4, z], [U(i + 1), y + 0.4, z], [U(i + 1), y + 0.4, z + d], [U(i), y + 0.4, z + d], UP, { ...E, mul: [q(i, 0), q(i + 1, 0), q(i + 1, 0), q(i, 0)] }); }
    if (o.roof) { const X0 = Math.min(x, x + s * w), X1 = Math.max(x, x + s * w), yr = y + h + 2, Z0 = z - (o.roof === true ? 12 : o.roof), Z1 = z + d + 12, m = Math.max(1, Math.round((Z1 - Z0) / 170)); for (let i = 0; i < m; i++) { const a = Z0 + (Z1 - Z0) * i / m, b = Z0 + (Z1 - Z0) * (i + 1) / m; G.quad4('stone', [X0, yr, a], [X1, yr, a], [X1, yr, b], [X0, yr, b], UP, { keep: true, tint: [0.5, 0.49, 0.62] }); } }   // stone over the way, for an eye that looks down on it from the rail
  },
  /** ROOK'S WARES in the cooling room: his cloth spread on the iron floor, the pack behind it, four dull bottles, two knives, a purse, a lantern with a small light. Nothing is higher than a knee. { w 116 } [about 300 triangles] */
  rookwares(G, x, y, z, o = {}) {
    const C = pal(night(o)), w = (o.w ?? 116) / 2, P = at(x, y, z), n = 6, h = (i, j) => 1.2 + 1.8 * hash(i, j + 2), v = (i, j) => { const e = (i === 0 || i === n ? 3 : 0) * (hash(j, i) - 0.5); return P(-w + 2 * w * i / n + e, h(i, j), -26 + 52 * j / 3 + 4 * (hash(i, j) - 0.5)); };
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) G.quad4('cloth', v(i, j), v(i + 1, j), v(i + 1, j + 1), v(i, j + 1), UP, { tint: j === 0 || j === 2 ? [0.3, 0.27, 0.34] : [0.38, 0.33, 0.4], vary: 0.24, keep: true });
    { const c = P(w * 0.42, 0, -14); G.lathe('cloth', c[0], c[2], [[15, y + 2], [19, y + 11], [16, y + 23], [6, y + 29], [8, y + 33], [0, y + 33]], 10, { sq: 0.8, tint: [0.42, 0.36, 0.32], vary: 0.3 }); G.lathe('cloth', c[0], c[2], [[7, y + 28], [7.4, y + 30], [6, y + 31]], 8, { sq: 0.8, tint: [0.66, 0.5, 0.3] }); }
    for (let i = 0; i < 4; i++) { const c = P(-w * 0.72 + i * 13, 0, 4 + 5 * hash(i, 8)), hh = 11 + 5 * hash(i, 4), t = [[0.36, 0.13, 0.12], [0.16, 0.25, 0.32], [0.2, 0.27, 0.2], [0.34, 0.26, 0.14]][i]; G.lathe('white', c[0], c[2], [[3.8, y + 2], [4.2, y + 2 + hh * 0.55], [1.5, y + 2 + hh * 0.78], [1.7, y + 2 + hh], [0, y + 2 + hh]], 8, { tint: t, vary: 0.1 }); }
    for (let i = 0; i < 2; i++) { const a = P(-6 + i * 13, 3.6, 15 - i * 3), b = P(10 + i * 13, 3.6, 5 - i * 3); G.tube('metal', a, b, 0.7, 1.5, 4, { tint: C.edge }); G.tube('timber', b, [b[0] + 6, b[1], b[2] - 3.6], 1.5, 1.5, 5, { tint: C.wood }); }
    { const c = P(-w + 4, 0, -14); G.lathe('metal', c[0], c[2], [[7, y + 1], [7, y + 4], [5, y + 5]], 8, { tint: C.iron }); for (let i = 0; i < 4; i++) { const a = i / 4 * 6.2832 + 0.78; G.tube('metal', [c[0] + Math.cos(a) * 5.4, y + 4, c[2] + Math.sin(a) * 5.4], [c[0] + Math.cos(a) * 5, y + 19, c[2] + Math.sin(a) * 5], 0.7, 0.7, 4, { tint: C.iron }); } G.lathe('metal', c[0], c[2], [[7, y + 19], [2, y + 24], [0, y + 25]], 8, { tint: C.iron }); G.lathe('white', c[0], c[2], [[0, y + 6], [1.6, y + 9], [0, y + 15]], 6, { emis: 1, tint: [2.2, 1.5, 0.66], fog: 0.4 }); glow(G, c[0], y + 11, c[2] - 8, 34, [0.8, 0.46, 0.18]); }
    shadow(G, x, y, z, w * 1.1, 34, 0.4);
  },
  /** THE TOP OF THE ROCK beside a room, seen over its wall: { w 600, d 600, k 1 } it carries its own dark light, no collision [2 triangles for each 200 x 200] */
  rockground(G, x, y, z, o = {}) {
    const w = o.w ?? 600, d = o.d ?? 600, nx = Math.max(1, Math.round(w / 200)), nz = Math.max(1, Math.round(d / 200)), v = (i, j) => [x - w / 2 + w * i / nx, y - (i % nx && j % nz ? 14 * hash(i + x, j) : 0), z - d / 2 + d * j / nz], c = (i, j) => { const k = (0.5 + 0.8 * vnoise(i * 0.9 + x * 0.01, j * 0.8)) * (o.k ?? 1); return [0.075 * k, 0.074 * k, 0.092 * k]; };
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) G.quad4('sootstone', v(i, j), v(i + 1, j), v(i + 1, j + 1), v(i, j + 1), UP, { emis: 1, tint: [2.2, 2.1, 1.95], keep: true, tile: 380, mul: [c(i, j), c(i + 1, j), c(i + 1, j + 1), c(i, j + 1)], fog: 0 });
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
    PROPS.wallwords(G, x, y + 15, z - 0.6, { w: w * 1.6, h: h * 0.42, rows: 5 }); { const Y = h - 21, I = { tint: C.edge, vary: 0.12, tk: 1.7, keep: true }, q = (u, v, d2) => P(u, Y + v, d2); box8(G, 'timber', P, -1.9, 1.9, Y - 19, Y + 7.5, 9, 12.6, { tint: C.wood, vary: 0.1, tk: 1.5 }); box8(G, 'metal', P, -4.6, 4.6, Y - 5, Y + 5, 9, 14.4, I); box8(G, 'metal', P, -8.6, -4.6, Y - 3.4, Y + 3.4, 9, 13.2, { ...I, k: 0.82 }); box8(G, 'metal', P, -13, -8.6, Y - 5.6, Y + 5.6, 9, 14.8, I);
      const m = q(8, 0, 11); for (const [a, b, c, d, k] of [[q(4.6, -4.4, 13.8), q(14, -1.6, 12), q(14, 1.6, 12), q(4.6, 4.4, 13.8), 0.95], [q(4.6, 4.4, 13.8), q(14, 1.6, 12), q(14, 1.6, 9), q(4.6, 4.4, 9), 1.6], [q(4.6, -4.4, 9), q(14, -1.6, 9), q(14, -1.6, 12), q(4.6, -4.4, 13.8), 0.45]]) face(G, 'metal', a, b, c, d, m, { ...I, k }); box8(G, 'metal', P, -2.7, 2.7, Y - 21.5, Y - 18, 9, 13.2, { tint: C.brass, tk: 1.5, keep: true }); }   // a real head: square face to the left, the peen to the right, its handle down between the words (it was two flat yellow boxes)
    shadow(G, x, y, z, w * 1.6, 22, 0.5);
    if (o.lit !== false) for (const [u, l] of [[-w - 3, 9], [w - 4, 6], [w + 4, 11]]) { const c = P(u, 9, 12); G.lathe('white', c[0], c[2], [[2.6, c[1]], [2.4, c[1] + l], [0, c[1] + l + 0.6]], 7, { tint: [1.1, 1, 0.84] }); G.lathe('white', c[0], c[2], [[0, c[1] + l + 0.5], [1.5, c[1] + l + 3], [0, c[1] + l + 9]], 6, { emis: 1, tint: [2.2, 1.5, 0.66], fog: 0.4 }); glow(G, c[0], c[1] + l + 5, c[2] - 4, 20, [0.6, 0.36, 0.14]); }
  },
});
