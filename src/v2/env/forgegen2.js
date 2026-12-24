// PIECE 4 (2026-12-24 15:00 UTC, main session; docs/v2/piece4/GEN_STATUS.md "Scenery 2"): six more generated things of assets/v2/props4, as forgegen.js does it: behind the kit's names where a hand-built
// piece stands already (`fortwall` tonight, `copperboiler`, `coalcart` that stands and is laden), and three new names: `smithbench`, `armsrack`, `fortrubble`. `code: true` = the hand-built piece.
import { PROPS } from './props.js';
import { bakedDef, bakedProp } from './baked.js';
import { hash, vnoise } from './geo.js';
import { define, shadow, glow, pool, night, EMBER, at, box8, pal, lerp, unit, rivet, FWD, SX } from './iron.js';
import './fort.js';
import './forgeroom.js';

const OLD = Object.fromEntries(['fortwall', 'copperboiler', 'coalcart', 'armourstand', 'coatpegs', 'forgebunk'].map((k) => [k, PROPS[k]])), has = (n, o) => !o.code && !!bakedDef(n);

/** CLOTH that lies or hangs: a patch of nu x nv smooth quads. f(s, t) -> [u, h, w] of the thing's own frame P (s across from left to right 0..1, t from the wall or the top to the viewer 0..1); shade(s, t) = how light the wool is there. Round normals from the patch itself, so a fold is a fold and not a cut paper. */
function cloth(G, P, nu, nv, f, tint, shade = () => 1, o = {}) {
  const A = [], e = 0.02, F = (s, t) => P(...f(s, t)), out = o.up === false ? FWD : [0, 1, -0.6];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const s = i / nu, t = j / nv, p = F(s, t), a = F(Math.min(1, s + e), t), b = F(Math.max(0, s - e), t), c = F(s, Math.min(1, t + e)), d = F(s, Math.max(0, t - e)), U = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], V = [c[0] - d[0], c[1] - d[1], c[2] - d[2]]; let n = unit([U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]]); if (o.flipN ? n[0] * out[0] + n[1] * out[1] + n[2] * out[2] > 0 : n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = [-n[0], -n[1], -n[2]]; const k = shade(s, t); A.push([p, n, [k, k, k]]); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = A[(j + 1) * (nu + 1) + i], b = A[(j + 1) * (nu + 1) + i + 1], c = A[j * (nu + 1) + i + 1], d = A[j * (nu + 1) + i], n = unit([a[1][0] + b[1][0] + c[1][0] + d[1][0], a[1][1] + b[1][1] + c[1][1] + d[1][1], a[1][2] + b[1][2] + c[1][2] + d[1][2]]); G.quad4('cloth', a[0], b[0], c[0], d[0], n, { tint, keep: true, vary: 0.05, ns: [a[1], b[1], c[1], d[1]], mul: [a[2], b[2], c[2], d[2]], ...o.q }); }
}

define({
  /** THE SIDE AND THE BACK OF A STAIR that goes down into the picture: its brick back under the top step, and a sloped stone string along its open side, flush with the noses (no row of teeth). x, z = the stairs' own
   *  corner, y = its foot. { w 130, d 380, h 300, n 20 } [about 40 triangles] */
  stairstring(G, x, y, z, o = {}) {
    const old = night(o), w = o.w ?? 130, d = o.d ?? 380, h = o.h ?? 300, n = o.n ?? 20, mat = o.mat ?? (old ? 'sootstone' : 'oldbrick'), S = { keep: true, vary: 0.06 }, T = { keep: true, vary: 0.1, tint: old ? [0.5, 0.48, 0.58] : [0.8, 0.66, 0.54] }, xa = x + w - 0.5, xb = x + w + 12, st = h / n, m = 5;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) { const a = x + (xb - x) * i / 2, b = x + (xb - x) * (i + 1) / 2, y0 = y + (h - 16) * j / 3, y1 = y + (h - 16) * (j + 1) / 3; G.quad4(mat, [a, y0, z - 0.5], [b, y0, z - 0.5], [b, y1, z - 0.5], [a, y1, z - 0.5], FWD, S); }
    G.box('trimstone', x - 2, y + h - 16, z - 5, xb + 2, y + h + 0.6, z + 3, { ...T, faces: 'FLRT', cell: 60 });
    const Y = (t) => y + h * (1 - t) + st * (1 - t) + 1.2, sl = unit([0, d, h + st]);
    for (let i = 0; i < m; i++) { const a = i / m, b = (i + 1) / m, za = z + d * a, zb = z + d * b, ya = Y(a), yb = Y(b); G.quad4('trimstone', [xa, ya, za], [xb, ya, za], [xb, yb, zb], [xa, yb, zb], sl, T);
      G.quad4('trimstone', [xb, Math.max(y, ya - 26), za], [xb, Math.max(y, yb - 26), zb], [xb, yb, zb], [xb, ya, za], [1, 0, 0], { ...T, k: 0.86 }); }
  },
  /** The cut edge of the dark earth beside a cellar: only a shape, nearly black, a little lighter where the lamps of the room reach it. { w, h } [16 triangles] */
  darkfront(G, x, y, z, o = {}) {
    const w = o.w ?? 560, h = o.h ?? 400, n = 4, q = (i, j) => { const k = 0.05 + 0.1 * (i / n) ** 3 * (0.4 + 0.6 * j); return [k * 1.1, k * 0.95, k * 0.85]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) G.quad4('sootstone', [x + w * i / n, y + h * j / 2, z], [x + w * (i + 1) / n, y + h * j / 2, z], [x + w * (i + 1) / n, y + h * (j + 1) / 2, z], [x + w * i / n, y + h * (j + 1) / 2, z], FWD, { keep: true, emis: 1, fog: 0.4, tint: [2, 2, 2], mul: [q(i, j / 2), q(i + 1, j / 2), q(i + 1, (j + 1) / 2), q(i, (j + 1) / 2)] });
  },
  /** A BED OF FIRE on the floor: what a row of flames burns on. A low heap of live coals, bright in its middle, soot at its uneven rim, dead coals and slag round it. { w 440, d 90, h 14, hot 1 } no collision [132 triangles and the stones] */
  firebed(G, x, y, z, o = {}) {
    const w = (o.w ?? 440) / 2, d = (o.d ?? 90) / 2, H = o.h ?? 14, hot = o.hot ?? 1, m = 22, R = [0.02, 0.42, 0.76, 1], sd = o.seed ?? 3, U = [0, 1, 0];
    const p = (i, r) => { const q = i % m, a = q / m * 6.2832, e = r * (1 + 0.32 * r * (hash(q, sd) - 0.45) * Math.abs(Math.sin(a)) - 0.08 * r * Math.abs(Math.cos(a)) ** 6); return [x + Math.cos(a) * w * e, y + 0.7 + H * Math.max(0, 1 - r * r) * (0.75 + 0.5 * hash(q, r * 9 + sd)), z + Math.sin(a) * d * e]; };
    const k = (i, r) => { const q = hot * (r > 0.9 ? 0.015 : r > 0.7 ? 0.3 : 0.95) * (0.55 + 0.9 * hash((i % m) * 3, r * 5 + sd)); return [q, q, q]; };
    // the outermost ring is dead cinders in the light of the room (it lit itself with next to nothing: a black lens with a cut edge); a bed that has burnt down is cinders all over, with a few embers left in it
    const cold = hot < 0.5, g = (i, r) => { const q = (r > 0.9 ? 0.5 : 0.8) * (0.6 + 0.7 * hash((i % m) * 5, r * 7 + sd)); return [q, q, q]; };
    for (let i = 0; i < m; i++) for (let j = 0; j < 3; j++) { const dead = j === 2 || (cold && hash(i * 7 + j, sd) > 0.42), f = dead ? g : k; G.quad4(dead ? 'coalbed' : 'livecoals', p(i, R[j]), p(i + 1, R[j]), p(i + 1, R[j + 1]), p(i, R[j + 1]), U, { emis: dead ? 0 : 1, tint: dead ? [0.72, 0.6, 0.58] : [2.1, 0.62, 0.42], mul: [f(i, R[j]), f(i + 1, R[j]), f(i + 1, R[j + 1]), f(i, R[j + 1])], ua: [1, 0, 0], va: [0, 0, 1], fog: dead ? 1 : 0.4, keep: true }); }
    for (let i = 0; i < 3; i++) PROPS.coalspill(G, x + (i - 1) * w * 0.72, y, z - d * (0.75 + 0.3 * hash(i, sd)), { w: w * 0.8, d: d * 0.9, n: 14, hot: 0.22, s: 1.05, seed: i * 3 + sd });
  },
  /** A BED of the inn, its head to the far wall: oak posts and boards, linen, a pillow, a brown wool blanket thrown back from where somebody sat down. x = its middle, z = the wall. { w 74, l 168, top 29, tint } [about 420 triangles] */
  innbed(G, x, y, z, o = {}) {
    const C = pal(false), w = (o.w ?? 74) / 2, l = o.l ?? 168, H = o.top ?? 29, P = at(x, y, z), q = { tint: o.wood ?? [0.8, 0.54, 0.32], vary: 0.16, keep: true }, linen = [0.86, 0.79, 0.66], wool = o.tint ?? [0.46, 0.27, 0.2];
    for (const s of [-1, 1]) for (const [v, h] of [[4, 62], [l, 40]]) { box8(G, 'timber', P, s * w - 3.4, s * w + 3.4, 0, h, v - 3.4, v + 3.4, { ...q, tk: 1.3 }); const k = P(s * w, 0, v); G.lathe('timber', k[0], k[2], [[2.4, y + h], [4, y + h + 2.6], [3.2, y + h + 6], [0, y + h + 7.6]], 8, q); }
    box8(G, 'timber', P, -w, w, H - 6, 55, 2.4, 5.6, { ...q, tk: 1.3 }); box8(G, 'timber', P, -w, w, H - 12, 31, l - 1.6, l + 1.6, { ...q, tk: 1.3 }); for (const s of [-1, 1]) box8(G, 'timber', P, s * w - 2, s * w + 2, H - 14, H - 3, 4, l, { ...q, faces: 'LRFT', tk: 1.3 });
    const ix = w + 0.6, top = (s, v) => { const a = s * 2 - 1; return H + 1.2 - 5 * a ** 8 + 1.4 * vnoise(s * 4 + 1.7, v / 26) - (o.sat ? 3.4 * Math.exp(-(((s - 1) * 3) ** 2) - ((v - o.sat) / 22) ** 2) : 0); };
    cloth(G, P, 7, 9, (s, t) => { const v = lerp(6, l - 2, t); return [(s * 2 - 1) * ix, top(s, v), v]; }, linen, (s, t) => 0.86 + 0.16 * vnoise(s * 5 + 0.4, t * 7) + 0.1 * (1 - (s * 2 - 1) ** 2));
    cloth(G, P, 6, 4, (s, t) => { const a = s * 2 - 1, e = t * 2 - 1, r = (1 - a ** 6) * (1 - e ** 4); return [a * (w - 9), H + 0.5 + 9 * r - 3 * Math.exp(-(a * a * 5 + e * e * 3)), lerp(9, 36, t)]; }, [1.06, 1.02, 0.9], (s, t) => { const a = s * 2 - 1, e = t * 2 - 1; return (0.72 + 0.32 * (1 - a ** 4) * (1 - e ** 4)) * (1 - 0.16 * Math.exp(-(a * a * 5 + e * e * 3))); });
    // the blanket: over the foot of the bed, one corner of it thrown back towards the wall side, hanging over both edges
    cloth(G, P, 10, 8, (s, t) => { const a = s * 2 - 1, v = lerp(60 + 46 * s, l + 1, t), u = a * (w + 3.6), hang = Math.max(0, Math.abs(a) - 0.86) / 0.14; return [u, top(s, v) + 3.4 + 2.6 * vnoise(s * 6 + 3, t * 5) + 3.4 * Math.exp(-((t * 6) ** 2)) - hang * (9 + 5 * vnoise(t * 6, 2.4)), v]; }, wool, (s, t) => 0.74 + 0.4 * vnoise(s * 7 + 1.2, t * 6 + 0.5) + 0.12 * (1 - (s * 2 - 1) ** 2));
    shadow(G, x, y, z - l / 2, w + 14, l / 2 + 8, 0.6);
  },
  /** A small window in a wall that runs along z and looks to +x (the chamber of the inn): a stone frame, a sill, a cross of lead, tonight's red sky, dark hills, a slip of the moon. x = the wall's face. { w 46, h 58, y0 86, moon: true } [about 90 triangles] */
  sidepane(G, x, y, z, o = {}) {
    const w = (o.w ?? 46) / 2, h = o.h ?? 58, y0 = y + (o.y0 ?? 86), y1 = y0 + h, X = [1, 0, 0], xx = x + 0.6, e = (yy, zz) => { const f = (yy - y0) / h, r = 0.5 + 0.5 * Math.exp(-(((zz - z) / w - 0.3) ** 2 + (f - 0.66) ** 2 * 3) * 1.6); return [lerp(0.07, 0.34, f) * r * 1.5, lerp(0.05, 0.12, f) * r * 1.4, lerp(0.09, 0.17, f) * r * 1.3]; }, q = (a, b, c, d, C) => G.quad4('white', [xx, a, b], [xx, a, d], [xx, c, d], [xx, c, b], X, { emis: 1, tint: [1, 1, 1], mul: C ? [C, C, C, C] : [e(a, b), e(a, d), e(c, d), e(c, b)], keep: true, vary: 0, fog: 0.2 });
    for (let j = 0; j < 8; j++) for (let i = 0; i < 6; i++) q(y0 + h * j / 8, z - w + w * i / 3, y0 + h * (j + 1) / 8, z - w + w * (i + 1) / 3);
    const hill = (zz) => y0 + h * (0.2 + 0.07 * Math.sin(zz * 0.16 + 1) + 0.04 * Math.sin(zz * 0.41)), D = [0.03, 0.018, 0.03]; for (let i = 0; i < 8; i++) { const a = z - w + w * i / 4, b = a + w / 4; G.quad4('white', [xx + 0.3, y0, a], [xx + 0.3, y0, b], [xx + 0.3, hill(b), b], [xx + 0.3, hill(a), a], X, { emis: 1, tint: D, keep: true, vary: 0, fog: 0.2 }); }
    if (o.moon !== false) for (let i = 0; i < 18; i++) { /* moonlit: brighter on its upper left, dark spots like the painted one */ const p = (k, r) => { const a = k / 18 * 6.2832; return [xx + 0.2, y0 + h * 0.68 + Math.sin(a) * r, z + w * 0.36 + Math.cos(a) * r]; }, c = (k, r) => { const a = k / 18 * 6.2832, l = 0.78 + 0.2 * Math.sin(a + 0.7) * r / 6.6 - (r > 2 && r < 5 && (k % 18 === 3 || k % 18 === 10 || k % 18 === 11) ? 0.26 : 0) - (r > 6 ? 0.12 : 0); return [l, l * 0.34, l * 0.27]; }, O = { emis: 1, tint: [1, 1, 1], keep: true, vary: 0, fog: 0.2 }, m = 3.8, R = 6.6; G.tri('white', p(0, 0), p(i, m), p(i + 1, m), X, { ...O, mul: [c(0, 0), c(i, m), c(i + 1, m)] }); G.quad4('white', p(i, m), p(i, R), p(i + 1, R), p(i + 1, m), X, { ...O, mul: [c(i, m), c(i, R), c(i + 1, R), c(i + 1, m)] }); }
    const S = { tint: [0.82, 0.78, 0.74], vary: 0.14, keep: true }, B = (a, b, c, d, t = 5, m = 'trimstone', k = S) => G.box(m, x, a, b, x + t, c, d, { faces: 'FLRTB', ...k }); B(y0 - 7, z - w - 9, y0, z + w + 9, 9); B(y1, z - w - 7, y1 + 9, z + w + 7, 5.5); B(y0, z - w - 7, y1, z - w); B(y0, z + w, y1, z + w + 7); const L = { tint: [0.16, 0.14, 0.15], vary: 0, keep: true }; B(y0, z - 0.8, y1, z + 0.8, 1.8, 'metal', L); B(y0 + h * 0.5 - 0.8, z - w, y0 + h * 0.5 + 0.8, z + w, 1.8, 'metal', L);
  },
  /** The oak frame of a door in a wall that runs along z, seen from both rooms: two posts, a lintel, a worn sill. x = the wall's middle, z = the door's. { w 84, h 146, d 40 } [about 60 triangles] */
  oakframe(G, x, y, z, o = {}) {
    const w = (o.w ?? 84) / 2, h = o.h ?? 146, d = (o.d ?? 40) / 2 + 3, W = { tint: o.tint ?? [0.7, 0.47, 0.28], vary: 0.14, keep: true, faces: 'FKLRT', cell: 40 };
    for (const s of [-1, 1]) G.box('timber', x - d, y, z + (s < 0 ? -w - 9 : w - 1), x + d, y + h, z + (s < 0 ? -w + 1 : w + 9), W); G.box('timber', x - d - 1.5, y + h, z - w - 14, x + d + 1.5, y + h + 13, z + w + 14, { ...W, faces: 'FKLRTB' }); G.box('timber', x - d + 2, y - 2, z - w, x + d - 2, y + 1.6, z + w, { ...W, faces: 'LRT', k: 0.8 });
  },
  /** The near wall of a small room that the house is not cut open for: plaster towards the room (+z), black towards the viewer, so nobody looks into it from outside. x = its left end. { w 300, h 330 } [about 60 triangles] */
  innerwall(G, x, y, z, o = {}) {
    const w = o.w ?? 300, h = o.h ?? 330, n = Math.max(1, Math.round(w / 60)), m = 5, S = { keep: true, vary: 0.06, tint: o.tint ?? [0.98, 0.9, 0.8] };
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) G.quad4('plaster', [x + w * (i + 1) / n, y + h * j / m, z], [x + w * i / n, y + h * j / m, z], [x + w * i / n, y + h * (j + 1) / m, z], [x + w * (i + 1) / n, y + h * (j + 1) / m, z], [0, 0, 1], S);
    G.quad4('white', [x, y - 40, z - 4], [x + w, y - 40, z - 4], [x + w, y + h + 60, z - 4], [x, y + h + 60, z - 4], FWD, { emis: 1, tint: [0.012, 0.01, 0.012], keep: true, vary: 0, fog: 0 });
  },
  /** A three-legged stool. { h 26, r 11 } [about 150 triangles] */
  stool3(G, x, y, z, o = {}) {
    const h = o.h ?? 26, r = o.r ?? 11, W = { tint: o.tint ?? [0.84, 0.57, 0.34], vary: 0.1, keep: true }; G.lathe('timber', x, z, [[r - 1.6, y + h - 3.4], [r, y + h - 2.6], [r, y + h - 0.6], [r - 1, y + h], [0, y + h]], 16, W);
    for (let i = 0; i < 3; i++) { const a = 0.5 + i * 2.094; G.tube('timber', [x + Math.cos(a) * r * 1.05, y, z + Math.sin(a) * r * 1.05], [x + Math.cos(a) * r * 0.62, y + h - 3, z + Math.sin(a) * r * 0.62], 1.4, 1.9, 7, W); } shadow(G, x, y, z, r + 6, r + 4, 0.5);
  },
  /** A HALF SUN IN CHALK on the boards: his sign, where 브란 has stood his watch at the inn's door and where the hunter takes it over. { r 34 } strokes of chalk, broken and uneven [about 60 triangles] */
  chalksun(G, x, y, z, o = {}) {
    const r = o.r ?? 34, yy = y + 0.7, T = { tint: o.tint ?? [0.92, 0.9, 0.84], vary: 0.3, keep: true, k: o.k ?? 0.9 }, line = (x0, z0, x1, z1, w, m, sd) => { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2; for (let i = 0; i < m; i++) { if (hash(i * 3 + sd, m) > 0.84) continue; const a = i / m, b = (i + 0.94) / m, g = 0.7 + 0.6 * hash(sd, i), h = 0.7 + 0.6 * hash(sd, i + 1); G.quad4('white', [x0 + dx * a - nx * g, yy, z0 + dz * a - nz * g], [x0 + dx * b - nx * h, yy, z0 + dz * b - nz * h], [x0 + dx * b + nx * h, yy, z0 + dz * b + nz * h], [x0 + dx * a + nx * g, yy, z0 + dz * a + nz * g], [0, 1, 0], T); } }, z0 = z - r * 0.3, p = (a, q) => [x - Math.cos(a) * q, z0 + Math.sin(a) * q * 0.94];
    line(x - r * 0.98, z0, x + r * 0.98, z0 + 0.8, 2.6, 7, 1); for (let i = 0; i < 10; i++) line(...p(i / 10 * Math.PI, r * 0.42), ...p((i + 1) / 10 * Math.PI, r * 0.42), 2.4, 1, i + 5); for (let i = 0; i < 7; i++) { const a = 0.22 + i / 6 * 2.7; line(...p(a, r * 0.56), ...p(a + 0.03 * (hash(i, 2) - 0.5), r * (i % 2 ? 0.8 : 0.98)), 2.6, 2, i + 21); }
  },
  /** AN OAK CHAIR with a bent back of staves and a wool cushion (the inn: the fifth place at the table, empty while its man stands at the door). rot 0 = it looks at the viewer. { w 36, d 31, h 64, pad: [r, g, b] | null } [about 520 triangles] */
  oakchair(G, x, y, z, o = {}) {
    const P = at(x, y, z, o.rot ?? 0), a = (o.w ?? 36) / 2, b = (o.d ?? 31) / 2, H = o.h ?? 64, S = 26, W = { tint: o.tint ?? [0.86, 0.58, 0.34], vary: 0.1, keep: true }, bow = (u) => -b - 2.4 - 3.4 * (1 - (u / a) ** 2);
    box8(G, 'timber', P, -a, a, S - 1, S + 2.8, -b, b, { ...W, k: 1.12, tk: 1.35 });
    for (const s of [-1, 1]) { G.tube('timber', P(s * (a - 1), 0, b - 1), P(s * (a - 3.4), S, b - 3.6), 1.7, 2.3, 8, W); G.tube('timber', P(s * (a - 1), 0, -b), P(s * (a - 3), S, -b + 3), 1.7, 2.2, 8, W); G.tube('timber', P(s * (a - 3), S, -b + 3), P(s * (a - 1.6), H, bow(a - 1.6) - 1), 2.2, 1.7, 8, W); G.tube('timber', P(s * (a - 1.9), 9, b - 1.9), P(s * (a - 1.9), 9, -b + 1), 1.2, 1.2, 6, W); G.lathe('timber', ...((q) => [q[0], q[2]])(P(s * (a - 1.6), 0, bow(a - 1.6) - 1)), [[1.8, y + H - 1], [2.6, y + H + 1.2], [1.9, y + H + 3], [0, y + H + 3.6]], 8, W); }
    G.tube('timber', P(-a + 2, 9, 0), P(a - 2, 9, 0), 1.1, 1.1, 6, W); const n = 6, U = (i) => lerp(-a + 1.6, a - 1.6, i / n);
    for (const [h0, h1] of [[H - 11, H - 2.5], [H - 25, H - 21]]) for (let i = 0; i < n; i++) { const u0 = U(i), u1 = U(i + 1), f = (h0 - S) / (H - S), w = (u) => lerp(-b + 3, bow(u), f), c = i === 2 || i === 3 ? (h0 > H - 15 ? 2.2 : 0) : i === 1 || i === 4 ? (h0 > H - 15 ? 1.1 : 0) : 0, d = c; G.quad4('timber', P(u0, h0, w(u0) + 1.1), P(u1, h0, w(u1) + 1.1), P(u1, h1 + d, w(u1) + 1.1), P(u0, h1 + d, w(u0) + 1.1), FWD, W); G.quad4('timber', P(u1, h0, w(u1) - 1.1), P(u0, h0, w(u0) - 1.1), P(u0, h1 + d, w(u0) - 1.1), P(u1, h1 + d, w(u1) - 1.1), [0, 0, 1], { ...W, k: 0.8 }); G.quad4('timber', P(u0, h1 + d, w(u0) + 1.1), P(u1, h1 + d, w(u1) + 1.1), P(u1, h1 + d, w(u1) - 1.1), P(u0, h1 + d, w(u0) - 1.1), [0, 1, 0], { ...W, k: 1.3 }); }
    for (let i = 0; i < 4; i++) { const u = lerp(-a + 6.5, a - 6.5, i / 3); G.tube('timber', P(u, S + 2, -b + 2.4), P(u * 1.05, H - 10, lerp(-b + 3, bow(u), 0.74)), 0.95, 0.85, 6, W); }
    if (o.pad !== null) cloth(G, P, 6, 5, (s, t) => { const e = (v) => 1 - Math.abs(v * 2 - 1) ** 4; return [lerp(-a + 2.5, a - 2.5, s), S + 2.9 + 4.2 * Math.sqrt(Math.max(0, e(s) * e(t))), lerp(-b + 3.5, b - 1.5, t)]; }, o.pad ?? [0.72, 0.24, 0.2], (s, t) => 0.7 + 0.42 * Math.min(1, 3 * Math.min(s, 1 - s, t, 1 - t)));
    shadow(G, x, y, z, a + 9, b + 8, 0.55);
  },
});

define({
  /** COATS of the watch on their pegs: a collar, falling shoulders, sleeves, folds down to the hem, brass buttons; now and then a cap (1697; tonight the hand-built board with one burnt rag). { w 150, h 128, n 4, seed } z = the wall [about 120 triangles a coat] */
  coatpegs(G, x, y, z, o = {}) {
    if (night(o)) return OLD.coatpegs(G, x, y, z, o);
    const C = pal(false), w = (o.w ?? 150) / 2, h = o.h ?? 128, n = o.n ?? 4, P = at(x, y, z), K = [[0.2, 0.3, 0.5], [0.4, 0.29, 0.2], [0.48, 0.45, 0.38], [0.17, 0.26, 0.42], [0.36, 0.19, 0.15]]; box8(G, 'timber', P, -w, w, h, h + 11, 0, 4, { tint: C.wood, vary: 0.2, tk: 1.4 });
    for (let i = 0; i < n; i++) {
      const u = lerp(-w, w, (i + 0.5) / n), m = (o.seed ?? 0) + i, c = K[m % 5]; G.tube('metal', P(u, h + 5, 4), P(u, h + 9, 12), 1.4, 1.4, 5, { tint: C.edge });
      if (m % 4 === 3) { const q = P(u, 0, 10); G.lathe('cloth', q[0], q[2], [[10.5, y + h - 6], [11, y + h - 3], [9, y + h - 1], [9.4, y + h + 5], [6, y + h + 10], [0, y + h + 11]], 12, { tint: c, keep: true }); continue; }
      const l = 60 + 10 * hash(m, 2), j0 = (hash(m, 1) - 0.5) * 4, ph = hash(m, 6) * 6, hw = (t) => t < 0.1 ? lerp(4, 12, t / 0.1) : lerp(12, 16.5 + 3 * hash(m, 3), (t - 0.1) / 0.9), fold = (a, t) => Math.cos(a * 8.6 + ph) * (0.3 + 1.7 * t);
      cloth(G, P, 10, 5, (s, t) => { const a = s * 2 - 1; return [u + a * hw(t) + j0 * t, h + 3 - l * t - 6 * Math.abs(a) * Math.min(1, t * 8) * (1 - 0.6 * t) - (t > 0.99 ? 2.4 * hash(Math.round(s * 10), m) : 0), 3 + 7.5 * (1 - a * a) * (0.75 + 0.25 * t) + fold(a, t)]; }, c, (s, t) => { const a = s * 2 - 1; return (0.86 + 0.24 * Math.cos(a * 8.6 + ph) * (0.35 + 0.65 * t)) * (1 - 0.24 * a * a) * (t < 0.12 ? 0.8 : 1) * lerp(1.1, 0.86, t); }, { up: false });
      for (const e of [-1, 1]) { const a0 = P(u + e * 11.5, h - 7, 5), a1 = P(u + e * (16.5 + 1.5 * hash(m, e + 2)) + j0 * 0.3, h - l * 0.36, 8), a2 = P(u + e * (17.5 + 2 * hash(e + 3, m)) + j0 * 0.6, h - l * 0.68, 7); G.tube('cloth', a0, a1, 4.9, 4.4, 8, { tint: c.map((v) => v * (e < 0 ? 1.08 : 0.72)), keep: true }); G.tube('cloth', a1, a2, 4.4, 4.7, 8, { tint: c.map((v) => v * (e < 0 ? 1 : 0.66)), keep: true }); const b = [0, 1, 2].map((q) => lerp(a2[q], a1[q], 0.2)); G.tube('cloth', a2, b, 5.1, 5.1, 8, { tint: C.leather.map((v) => v * 1.4), keep: true }); }
      cloth(G, P, 4, 1, (s, t) => { const a = s * 2 - 1; return [u + a * (4.4 + 1.6 * t), h + 6 - 5.4 * t - 1.6 * Math.abs(a) * t, 6.4 + 4.2 * (1 - a * a) + 0.8 * t]; }, c.map((v) => v * 0.62), (s) => 0.8 + 0.4 * (1 - Math.abs(s * 2 - 1)), { up: false });
      if (m % 5 !== 1) for (let b = 0; b < 4; b++) { const t = 0.17 + b * 0.15; rivet(G, P(u + j0 * t + 1.6, h + 3 - l * t, 11 + fold(0.12, t) * 0.8), SX, [0, 1, 0], [0, 0.1, -0.6], 1.15, C.brass); }
      else { cloth(G, P, 6, 1, (s, t) => { const a = s * 2 - 1; return [u + a * hw(0.5) * 1.03 + j0 * 0.5, h + 3 - l * (0.5 + 0.06 * t) - 1.5 * Math.abs(a), 4 + 7.5 * (1 - a * a) + fold(a, 0.5) * 0.6]; }, C.leather, () => 1, { up: false }); }
    }
  },
  /** A BUNK of the brothers, two berths over one another, head to the wall. { w 88, l 176, seed } 1697: a wool blanket with two stripes, rumpled, turned down over linen, a pillow somebody slept on; tonight the hand-built charred one. z = the wall [about 470 triangles] */
  forgebunk(G, x, y, z, o = {}) {
    if (night(o)) return OLD.forgebunk(G, x, y, z, o);
    const C = pal(false), w = (o.w ?? 88) / 2, l = o.l ?? 176, P = at(x, y, z), q = { tint: C.wood, vary: 0.2 }, sd = o.seed ?? Math.round(Math.abs(x)) % 50, blue = [0.24, 0.35, 0.52], linen = [0.78, 0.72, 0.6];
    for (const s of [-1, 1]) for (const v of [6, l]) { box8(G, 'timber', P, s * w - 4, s * w + 4, 0, 126, v - 4, v + 4, { ...q, tk: 1.4 }); const k = P(s * w, 0, v); G.lathe('timber', k[0], k[2], [[3, y + 126], [4.4, y + 129], [3.6, y + 133], [0, y + 135]], 8, { tint: C.wood }); }
    for (const hh of [26, 86]) {
      const b = hh + sd, H = hh + 17, ix = w - 4, dent = (s, t) => 3.6 * vnoise(s * 3.1 + b, t * 4.3 + b * 0.7) + 1.8 * vnoise(s * 7 + b, t * 9 + 3), made = hash(b, 4) > 0.45, turn = made ? 50 : 62, skew = made ? 0 : 12 * (hash(b, 8) - 0.5);
      for (const s of [-1, 1]) box8(G, 'timber', P, s * w - 3, s * w + 3, hh, hh + 12, 8, l, { ...q, faces: 'LRT', tk: 1.3 }); box8(G, 'timber', P, -w, w, hh, hh + 7, l - 3, l + 2, { ...q, tk: 1.4 }); box8(G, 'timber', P, -w, w, hh, hh + 26, 3, 9, { ...q, tk: 1.4 });
      cloth(G, P, 4, 2, (s, t) => { const a = s * 2 - 1; return [a * ix, H - 4 - 5 * a ** 6, lerp(11, turn + 12, t)]; }, linen, (s, t) => 0.92 - 0.2 * t, {});   // the linen under the pillow
      cloth(G, P, 6, 4, (s, t) => { const a = s * 2 - 1, e = t * 2 - 1, r = (1 - a ** 6) * (1 - e ** 4); return [a * (ix - 7), H - 4 + 9.5 * r - 3.4 * Math.exp(-(a * a * 5 + e * e * 3)) + 1.2 * r * vnoise(a * 4 + b, e * 3), lerp(14, 41, t)]; }, [1.1, 1.05, 0.93], (s, t) => { const a = s * 2 - 1, e = t * 2 - 1; return (0.72 + 0.34 * (1 - a ** 4) * (1 - e ** 4)) * (1 - 0.18 * Math.exp(-(a * a * 5 + e * e * 3))); }, {});
      const top = (s, v) => { const a = s * 2 - 1; return H - 1 + 3 * (1 - a * a) - 8 * a ** 8 + dent(s, v / 60) * (1 - a ** 4); }, sh = (s, v) => 0.8 + 0.3 * (vnoise(s * 3.1 + b + 0.2, v / 14 + b * 0.7) - vnoise(s * 3.1 + b - 0.1, v / 14 + b * 0.7 + 0.12)) * 2.4 + 0.1 * (1 - (s * 2 - 1) ** 2), edge = (s) => turn + skew * (s - 0.5) + (made ? 0 : 5 * vnoise(s * 4 + b, 2));
      const band = (v0, v1, m, tint) => cloth(G, P, 7, m, (s, t) => { const v = lerp(v0(s), v1(s), t); return [(s * 2 - 1) * ix, top(s, v), v]; }, tint, (s, t) => sh(s, lerp(v0(s), v1(s), t)), {});
      const S1 = () => l - 38, S2 = () => l - 31, S3 = () => l - 25, S4 = () => l - 18, E = () => l + 1; band(edge, S1, 5, blue); band(S1, S2, 1, [0.62, 0.56, 0.44]); band(S2, S3, 1, blue); band(S3, S4, 1, [0.62, 0.56, 0.44]); band(S4, E, 2, blue);
      cloth(G, P, 7, 2, (s, t) => { const v = edge(s) + lerp(-5, 11, t); return [(s * 2 - 1) * (ix - 0.5), top(s, v) + 1.5 + 1.6 * Math.sin(t * 3.1416), v]; }, linen, (s, t) => 0.86 + 0.24 * Math.sin(t * 3.1416) - 0.14 * hash(Math.round(s * 7), b), {});   // turned down
      const hem = (s) => 15 + 7 * vnoise(s * 3 + b, 5) + 3 * Math.cos(s * 19 + b); cloth(G, P, 12, 3, (s, t) => [(s * 2 - 1) * (ix - 1), top(s, l + 1) - t * (hem(s) + 6), l + 3.4 + 2.2 * Math.sin(Math.min(1, t * 3) * 1.57) + Math.cos(s * 19 + b) * 1.8 * t], blue, (s, t) => (0.82 + 0.26 * Math.cos(s * 19 + b) * (0.3 + 0.7 * t)) * lerp(1.06, 0.74, t), { up: false });
    }
    shadow(G, x, y, z - l / 2, w + 10, l * 0.52, 0.5);
  },
  /** THE FORT'S WALL tonight: torn open, an arrow slit, a charred beam with the last ember in it, fallen stones along its foot (they lie up to 44 before its face: keep the hunter off with a low solid).
   * z = its face, flat to 2 units (words and signs may be put on it). { w 520, h 230, steps: 1 its right end is the lower one | -1 the left one, ember: false } Best near w : h = 1.5. In 1697, or with mode 'building', the hand-built one [2,800 triangles] */
  fortwall(G, x, y, z, o = {}) {
    if (!night(o) || (o.mode ?? 'burnt') !== 'burnt' || !has('f_wall', o)) return OLD.fortwall(G, x, y, z, o);
    const w = o.w ?? 520, h = (o.h ?? 230) * 1.04, s = h / 260, sx = w / (385.5 * s), f = (o.steps ?? 1) < 0 ? -1 : 1, X = (u) => x + u * s * sx * f;
    bakedProp(G, 'f_wall', x, y, z + 43 * s, { h, flip: f < 0, sx, tint: o.tint ?? [0.56, 0.505, 0.505], shadow: false });
    if (o.ember !== false) { glow(G, X(112), y + 128 * s, z - 92 * s, 15 * s, [0.75, 0.13, 0.05], EMBER); glow(G, X(100), y + 138 * s, z - 40 * s, 24 * s, [0.4, 0.07, 0.03], EMBER); }
    shadow(G, x, y, z - 10, w * 0.52, 46 * s, 0.5);
  },
  /** A HEAP OF THE FALLEN FORT: squared stones, two charred beams, a dented half-sun shield, a helmet in it. { h 84 (219 wide, 126 deep), flip, a, ember: true } x, z = its middle; solid about w * 0.8 x d * 0.6 [2,000 triangles] */
  fortrubble(G, x, y, z, o = {}) {
    const old = night(o), h = o.h ?? 84, s = h / 84; if (!has('f_rubble', o)) return PROPS.blockstack(G, x, y, z, o);
    bakedProp(G, 'f_rubble', x, y, z, { h, flip: o.flip, rot: o.a ?? 0, sink: 15 * s, tint: o.tint ?? (old ? [0.6, 0.55, 0.55] : [1, 0.97, 0.92]), shadow: false });
    if (old && o.ember !== false) { const f = o.flip ? -1 : 1; glow(G, x - 72 * s * f, y + 70 * s, z - 22 * s, 13 * s, [0.6, 0.1, 0.04], EMBER); glow(G, x + 66 * s * f, y + 26 * s, z - 48 * s, 12 * s, [0.5, 0.08, 0.03], EMBER); }
    shadow(G, x, y, z + 4 * s, 104 * s, 46 * s, 0.5);
  },
  /** THE SMITH'S BENCH: oak, a leg vise, a wall of tongs, files and hammers behind it, a helmet half done, a box of scrap under it, his apron at its side. { h 132 (205 wide, 130 deep), flip, a } x, z = its middle; solid 190 x 96 [2,800 triangles] */
  smithbench(G, x, y, z, o = {}) {
    const old = night(o), h = o.h ?? 132, s = h / 132; if (!has('f_bench', o)) return PROPS.smithtools(G, x, y, z, o);
    bakedProp(G, 'f_bench', x, y, z, { h, flip: o.flip, rot: o.a ?? 0, tint: o.tint ?? (old ? [0.66, 0.58, 0.58] : [1.2, 1.08, 0.96]), shadow: false }); shadow(G, x, y, z, 112 * s, 70 * s, 0.6);
  },
  /** THE BROTHERHOOD'S ARMS on their rack: two halberds, two great swords, a war hammer, two shields with the half sun. { h 150 (126 wide, 53 deep), flip, a } x, z = its middle; solid 126 x 44 [2,600 triangles] */
  armsrack(G, x, y, z, o = {}) {
    const old = night(o), h = o.h ?? 150, s = h / 150; if (!has('f_arms', o)) return PROPS.swordrow(G, x, y, z, o);
    bakedProp(G, 'f_arms', x, y, z, { h, flip: o.flip, rot: o.a ?? 0, tint: o.tint ?? (old ? [0.66, 0.6, 0.62] : [1.22, 1.12, 1.02]), shadow: false }); shadow(G, x, y, z, 74 * s, 36 * s, 0.55);
  },
  /** THE COPPER BOILER: { r 46, side 1 | -1 (where its thin pipe goes down), chimney pipe up out of its dome } 270 high at r 46. 1697: bright, fire behind its door. Tonight dull and green [2,200 triangles] */
  copperboiler(G, x, y, z, o = {}) {
    if (!has('f_boiler', o)) return OLD.copperboiler(G, x, y, z, o);
    const old = night(o), s = (o.r ?? 46) / 46, h = 270 * s, L = G.litAt(x, y + 120 * s, z - 50 * s), rg = L[0] / Math.max(1e-3, L[1]), gb = L[1] / Math.max(1e-3, L[2]);
    const warm = old ? [0.44, 0.47, 0.48] : [1.12 * Math.min(1, 1.12 / rg), 1.06, 0.98 * Math.min(1.7, Math.max(1, gb / 1.25))];   // copper under honey lamps turns to orange plastic: the lamp's own colour is taken half out of it
    bakedProp(G, 'f_boiler', x, y, z, { h, flip: (o.side ?? 1) > 0, tint: o.tint ?? warm, shadow: false });
    if (!old) { glow(G, x, y + 26 * s, z - 62 * s, 26 * s, [0.75, 0.34, 0.1]); pool(G, x, y, z - 74 * s, 84 * s, [0.7, 0.34, 0.11], 0.34); } shadow(G, x, y, z, 62 * s, 54 * s, 0.6);
  },
  /** THE COAL CART standing and heaped with coal: { l 84 = its tub } along x, its push bar to the left (flip: to the right). Tipped over or empty: the hand-built one [2,200 triangles] */
  coalcart(G, x, y, z, o = {}) {
    if (o.tip || (o.load ?? 1) <= 0 || !has('f_tub', o)) return OLD.coalcart(G, x, y, z, o);
    const old = night(o), s = (o.l ?? 84) / 92; bakedProp(G, 'f_tub', x, y, z, { h: 87 * s, flip: o.flip, rot: o.a ?? 0, tint: o.tint ?? (old ? [0.7, 0.62, 0.62] : [1.16, 1.06, 0.98]), shadow: false }); shadow(G, x, y, z, 66 * s, 38 * s, 0.6);
  },
  /** A WATCHMAN'S ARMOUR on its oak post: helm, breastplate with the half sun, a torn strip of blue cloth over one shoulder, his long shield leaning at its side. The six empty armours of the relieved brothers are this one (`emptyarmour`).
   * { h 112 (53 wide, 34 deep), flip: the shield at the left, a } `kind: 'bare'` = the post alone, hand-built [2,600 triangles] */
  armourstand(G, x, y, z, o = {}) {
    if (o.kind === 'bare' || !has('f_armour', o)) return OLD.armourstand(G, x, y, z, o);
    const old = night(o), h = o.h ?? 112, s = h / 112; bakedProp(G, 'f_armour', x, y, z, { h, flip: o.flip, rot: o.a ?? 0, tint: o.tint ?? (old ? [1.05, 1.02, 1.06] : [1.9, 1.86, 1.86]), shadow: false }); shadow(G, x, y, z, 30 * s, 20 * s, 0.55);
  },
});

// ---------- hewn stone (2026-12-24 17:00 UTC) ----------
const UP3 = [0, 1, 0], xp = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], df = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** A HEWN STONE in the frame P: a block with worn round edges, chips along them and damp at its foot. u0..u1 across, h0..h1 up, v0..v1 to the viewer.
 *  { r 4 how round its edges are, chip 0..1, moss 0..1, seed, cell 16, faces 'FLRT', foot = the height where the damp begins, sit = true: its lower edge is not rounded (it stands on something), pic = [x, y, k]: the picture point of its lower left corner in a 512 tile and picture points per unit, so that no joint of the wall's picture crosses one stone } */
export function hewn(G, mat, P, u0, u1, h0, h1, v0, v1, o = {}) {
  const r = o.r ?? 4, cell = o.cell ?? 16, sd = o.seed ?? 1, chip = o.chip ?? 0.6, moss = o.moss ?? 0, foot = o.foot ?? h0, pic = o.pic ?? null, T = o.tint ?? [1, 1, 1], O = P(0, 0, 0), dir = (d) => { const p = P(d[0], d[1], d[2]); return unit([p[0] - O[0], p[1] - O[1], p[2] - O[2]]); };
  const cuts = (a, b, open) => { const l = b - a, m = Math.max(1, Math.round((l - 2 * r) / cell)), A = open ? [a] : [a, a + r * 0.4, a + r]; for (let i = 1; i < m; i++) A.push(a + r + (l - 2 * r) * i / m); A.push(b - r, b - r * 0.4, b); return A; }, mid = (x, a, b) => Math.max(a, Math.min(b, x));
  const at1 = (u, h, v) => {   // a point of the plain box -> where it lies on the worn stone, which way it looks, how it is lit
    const c = [mid(u, u0 + r, u1 - r), Math.min(h, h1 - r), mid(v, v0 + r, v1 - r)], d = [u - c[0], h - c[1], v - c[2]], l = Math.hypot(d[0], d[1], d[2]) || 1, n = [d[0] / l, d[1] / l, d[2] / l], e = Math.min(1, (1 - Math.max(Math.abs(n[0]), n[1], Math.abs(n[2]))) * 3.6);
    const bite = chip * e * Math.max(0, vnoise(u * 0.13 + h * 0.1 + sd * 3.1, v * 0.13 + h * 0.07 + sd * 1.7) - 0.5) * 15, dip = Math.min(bite, r - 2.4), R = r - 0.35 - dip - 0.9 * vnoise(u * 0.09 + sd, h * 0.09 + v * 0.07 + sd * 2), q = [c[0] + n[0] * R, c[1] + n[1] * R, c[2] + n[2] * R];
    const k = (1 + 0.3 * Math.max(0, n[1]) - 0.16 * Math.abs(n[0])) * (1 + 0.36 * e * (1 - 0.5 * chip) + 0.2 * Math.min(1, bite / 4)) * (1 - 0.44 * Math.exp(-Math.max(0, h - foot) / 12)) * (0.8 + 0.4 * vnoise(u * 0.055 + sd * 1.3, h * 0.06 + v * 0.05 + 2.2));
    const g = moss * Math.min(1, Math.max(0, vnoise(u * 0.1 + sd * 2, v * 0.1 + h * 0.07 + 5) - 0.42) * 5) * (n[1] > 0.4 ? 0.9 : 0.25 + 0.75 * Math.exp(-Math.max(0, h - foot) / 9)); return [P(q[0], q[1], q[2]), dir(n), [k * lerp(1, 0.64, g), k * lerp(1, 0.84, g), k * lerp(1, 0.4, g)]];
  };
  const patch = (A, B, f, n, ua, va, off = 0) => { const Q = A.map((a) => B.map((b) => at1(...f(a, b)))), N = dir(n), U = dir(ua), W = dir(va), X = xp(U, W), sg = X[0] * N[0] + X[1] * N[1] + X[2] * N[2] < 0 ? -1 : 1; for (let i = 0; i + 1 < A.length; i++) for (let j = 0; j + 1 < B.length; j++) { const c = [Q[i][j], Q[i + 1][j], Q[i + 1][j + 1], Q[i][j + 1]], q = xp(df(c[1][0], c[0][0]), df(c[3][0], c[0][0])), own = Math.hypot(q[0], q[1], q[2]) > 1e-3 ? unit([q[0] * sg, q[1] * sg, q[2] * sg]) : N; G.quad4(mat, c[0][0], c[1][0], c[2][0], c[3][0], own, { tint: T, vary: 0, keep: true, ns: c.map((x) => x[1]), mul: c.map((x) => x[2]), ua: U, va: W, ...(pic ? { uv: [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([m, l]) => [(pic[0] + off + (A[m] - A[0]) * pic[2]) / 512, (pic[1] - (B[l] - B[0]) * pic[2]) / 512]) } : {}) }); } };
  const Us = cuts(u0, u1), Hs = cuts(h0, h1, o.sit !== false), Vs = cuts(v0, v1), F = o.faces ?? 'FLRT';
  if (F.includes('F')) patch(Us, Hs, (u, h) => [u, h, v1], [0, 0, 1], [1, 0, 0], [0, 1, 0]); if (F.includes('T')) patch(Us, Vs, (u, v) => [u, h1, v], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
  if (F.includes('L')) patch(Vs, Hs, (v, h) => [u0, h, v], [-1, 0, 0], [0, 0, 1], [0, 1, 0], 60); if (F.includes('R')) patch(Vs, Hs, (v, h) => [u1, h, v], [1, 0, 0], [0, 0, 1], [0, 1, 0], 90);
}
/** A BELL CUT INTO A STONE in low relief: the sign that a stone can be pushed (the half sun is 브란's sign alone). cu, ch = its middle, v = the stone's face [about 330 triangles] */
export function cutbell(G, mat, P, cu, ch, v, w, h, T, moss = 0, uv = null) {
  const B = [[0, 0.02], [0.02, 0.2], [0.07, 0.35], [0.17, 0.46], [0.36, 0.53], [0.57, 0.6], [0.74, 0.72], [0.86, 0.88], [0.92, 1], [1, 1]], O = P(0, 0, 0), top = ch + h / 2, L = unit([-0.5, 0.72, 0.5]), n = 10, S = { tint: T, vary: 0, keep: true, ua: SX }, dir = (d) => { const p = P(d[0], d[1], d[2]); return unit([p[0] - O[0], p[1] - O[1], p[2] - O[2]]); }, N = dir([0, 0, 1]);
  const tex = (L2) => (uv ? { uv: L2.map((q) => uv(q[0], q[1])) } : {}), half = (t) => { let i = 1; while (i < B.length - 1 && t > B[i][0]) i++; const [a, p] = B[i - 1], [b, q] = B[i]; return lerp(p, q, Math.max(0, Math.min(1, (t - a) / (b - a)))) * w / 2; }, up = (s, t) => 3.4 * Math.sqrt(Math.max(0, 1 - s * s)) * Math.min(1, t * 9) + (t > 0.87 ? 1.3 * Math.sqrt(Math.max(0, 1 - s * s)) : 0), at1 = (s, t) => [cu + s * half(t), top - t * h, v + 0.25 + up(s, t)];
  const lit = (s, t) => { const e = 0.03, a = at1(Math.min(1, s + e), t), b = at1(Math.max(-1, s - e), t), c = at1(s, Math.max(0, t - e)), d = at1(s, Math.min(1, t + e)), X = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], Y = [c[0] - d[0], c[1] - d[1], c[2] - d[2]], m = unit([X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]]), z = m[2] < 0 ? -1 : 1, k = 0.5 + 0.86 * Math.max(0, z * (m[0] * L[0] + m[1] * L[1] + m[2] * L[2])); return [dir([m[0] * z, m[1] * z, m[2] * z]), k * (Math.abs(t - 0.83) < 0.02 ? 0.7 : 1)]; };
  const Ts = [0, 0.02, 0.07, 0.17, 0.36, 0.57, 0.74, 0.83, 0.87, 0.93, 1], Q = Ts.map((t) => Array.from({ length: n + 1 }, (_, i) => { const s = Math.sin((i / n - 0.5) * Math.PI), q = at1(s, t), [m, k] = lit(s, t); return [P(q[0], q[1], q[2]), m, [k, k, k], q]; }));
  for (let j = 0; j + 1 < Ts.length; j++) for (let i = 0; i < n; i++) { const c = [Q[j + 1][i], Q[j + 1][i + 1], Q[j][i + 1], Q[j][i]]; G.quad4(mat, c[0][0], c[1][0], c[2][0], c[3][0], N, { ...S, ns: c.map((x) => x[1]), mul: c.map((x) => x[2]), va: UP3, ...tex(c.map((x) => x[3])) }); }
  // the groove round it: dark where the chisel went in, darkest under the light
  const ring = []; for (const t of Ts) ring.push([-half(t), top - t * h, t]); for (const t of [...Ts].reverse()) ring.push([half(t), top - t * h, t]); const g = 2.7, cy = ch - h * 0.08, m = ring.length;
  const out = ring.map(([a, y]) => { const d = Math.hypot(a, (y - cy)) || 1; return [cu + a + a / d * g * 1.25, y + (y - cy) / d * g * 1.25]; }), dark = ring.map(([a, y]) => { const f = (-a / (w / 2) * 0.5 + (y - cy) / (h / 2) * 0.72) * 0.5 + 0.5; return lerp(0.62, 0.26, Math.max(0, Math.min(1, f))); });
  for (let i = 0; i < m; i++) { const j = (i + 1) % m, a = ring[i], b = ring[j], c = out[j], d = out[i], gr = (k, y) => { const q = moss * (y < cy ? 0.8 : 0.3); return [k * lerp(1, 0.7, q), k * lerp(1, 0.95, q), k * lerp(1, 0.45, q)]; }; G.quad4(mat, P(cu + a[0], a[1], v + 0.2), P(cu + b[0], b[1], v + 0.2), P(c[0], c[1], v + 0.12), P(d[0], d[1], v + 0.12), N, { ...S, va: UP3, mul: [gr(dark[i], a[1]), gr(dark[j], b[1]), [0.96, 0.96, 0.96], [0.96, 0.96, 0.96]], ...tex([[cu + a[0], a[1]], [cu + b[0], b[1]], c, d]) }); }
  // its clapper and the loop it hangs by
  const knob = (y0, y1, r, up1) => { for (let i = 0; i < 5; i++) { const a = -1 + i * 0.4, b = a + 0.4, z = (s) => v + 0.3 + up1 * Math.sqrt(Math.max(0, 1 - s * s)), e = (s) => { const f = 0.62 + 0.4 * (0.5 - s * 0.5); return [f, f, f]; }; G.quad4(mat, P(cu + a * r * 0.6, y0, v + 0.2), P(cu + b * r * 0.6, y0, v + 0.2), P(cu + b * r, y1, z(b)), P(cu + a * r, y1, z(a)), N, { ...S, va: UP3, mul: [[0.4, 0.4, 0.4], [0.4, 0.4, 0.4], e(b), e(a)], ...tex([[cu + a * r, y0], [cu + b * r, y0], [cu + b * r, y1], [cu + a * r, y1]]) }); } };
  knob(top - h - 4.6, top - h - 0.2, w * 0.1, 2.4); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832, b = (i + 1) / 10 * 6.2832, q = (t, r, z) => P(cu + Math.cos(t) * r, top + 2.5 + Math.sin(t) * r, v + z), k = (t) => { const f = 0.66 + 0.5 * Math.max(0, Math.sin(t + 0.6)); return [f, f, f]; }; G.quad4(mat, q(a, 1.7, 0.4), q(b, 1.7, 0.4), q(b, 3.9, 1.5), q(a, 3.9, 1.5), N, { ...S, va: UP3, mul: [[0.36, 0.36, 0.36], [0.36, 0.36, 0.36], k(b), k(a)], ...tex([[cu, top], [cu + 1, top], [cu + 1, top + 1], [cu, top + 1]]) }); }
}
define({
  /** THE SQUARED STONE UNDER THE FALLING GATE: as high as the gate must hang for a man (h 110), with a step in front that a tired man sits on. { w 74, h 110, d 40, step 24 } z = the middle of the high part. Tonight a hundred years have worn it [about 1,000 triangles]
   *  step = as high as Bran's own seat (sit_idle: his behind is 22.6 over the ground): at 44 his lap was inside the stone (stage_check, 2026-12-24) */
  gatestone(G, x, y, z, o = {}) {
    const old = night(o), w = (o.w ?? 74) / 2, h = o.h ?? 110, d = (o.d ?? 40) / 2, st = o.step ?? 24, y0 = st - 4, P = at(x, y, z, o.a ?? 0), mat = 'trimstone', T = old ? [0.78, 0.76, 0.84] : [1.42, 1.36, 1.26], K = old ? { r: 6.5, chip: 0.9, moss: 0.8 } : { r: 2.6, chip: 0.1, moss: 0 }, px = [150, 247, 113 / (h - y0)], ps = [268, 247, 1.62];
    hewn(G, mat, P, -w, w, y0, h, -d, d, { ...K, tint: T, foot: y0 - 2, seed: 3, pic: px }); hewn(G, mat, P, -w - 5, w + 5, 0, st, d - 8, d + 30, { ...K, tint: T, foot: 0, seed: 7, cell: 14, pic: ps }); for (const s of [-1, 1]) box8(G, mat, P, s < 0 ? -w + 1 : w - 3, s < 0 ? -w + 3 : w - 1, 0, st - 2, -d + 2, d, { tint: T, vary: 0, keep: true, faces: s < 0 ? 'L' : 'R', k: 0.6 });
    cutbell(G, mat, P, 0, h * 0.77, d - 0.2, 32, 34, T, old ? 0.7 : 0, (u, hh) => [(px[0] + (u + w) * px[2]) / 512, (px[1] - (hh - y0) * px[2]) / 512]); shadow(G, x, y, z - 14, w * 1.5, d * 3, 0.55);
  },
});
define({
  /** THE WALL BEHIND THE PLAYER'S EYE: the south wall of a room that the game shows cut open. It has only faces that look into the room (+z), so the play camera, which stands south of it, sees nothing of it; a film
   *  that looks back at a man (from the north to the south) has a wall behind him and not a black hole. No glow, no tube, nothing that sticks out: such a thing would hang before the player's eye.
   *  x = its left end, z = its face. { w 1200, h 520, mat, posts 240, lamps [x …] } [about 260 triangles] */
  nearwall(G, x, y, z, o = {}) {
    const old = night(o), w = o.w ?? 1200, h = o.h ?? 520, mat = o.mat ?? (old ? 'sootstone' : 'oldbrick'), N = [0, 0, 1], C = pal(old), post = o.posts ?? 240, n = Math.max(1, Math.round(w / post)), S = { keep: true, vary: 0.08 };
    const q = (m, a, b, y0, y1, out, t = {}) => G.quad(m, [x + b, y + y0, z + out], [a - b, 0, 0], [0, y1 - y0, 0], N, { ...S, cell: 110, ...t });
    q(mat, 0, w, 0, h, 0, { cell: 100 }); q(mat, 0, w, 0, 22, 1.2, { k: 0.72 });
    for (let i = 0; i < n; i++) { const a = w * i / n + 14, b = w * (i + 1) / n - 14, m = 3; for (let j = 0; j < m; j++) { const c = lerp(a, b, j / m) + 2, d = lerp(a, b, (j + 1) / m) - 2; q(old ? 'ironwall' : 'copper', c, d, 26, 112, 1.6, { tint: old ? [0.8, 0.7, 0.66] : [0.62, 0.6, 0.6], k: 0.86 + 0.22 * hash(i, j) }); } }
    for (let i = 0; i <= n; i++) { const u = Math.max(9, Math.min(w - 9, w * i / n)); q(old ? 'ironwall' : 'timber', u - 9, u + 9, 0, h, 3, { tint: old ? C.dark : [0.8, 0.62, 0.46], cell: 70 }); }
    for (const [a, b] of [[112, 122], [292, 314]]) q(old ? 'ironwall' : 'timber', 0, w, a, b, 3.6, { tint: old ? [0.62, 0.56, 0.56] : [0.86, 0.66, 0.48] });
    for (const u of o.lamps ?? []) { q(old ? 'ironwall' : 'metal', u - 8, u + 8, 150, 186, 4, { tint: C.dark, vary: 0, cell: 0 }); if (!old) { q('white', u - 5.6, u + 5.6, 153, 180, 4.6, { emis: 1, tint: [1.5, 1.02, 0.46], vary: 0, cell: 0, fog: 0.4 }); q('white', u - 2.4, u + 2.4, 156, 172, 5, { emis: 1, tint: [1.9, 1.6, 1.0], vary: 0, cell: 0, fog: 0.4 }); } }
  },
});
define({
  /** THE SIDE AND THE BACK OF A FLIGHT that climbs towards the player's eye (dir 'z-'): the kit draws only what the play camera sees of it, so from the north its steps hung in the air. { w 130, d 380, h 300, n 20, mat, side 'R' }:
   *  the closed side below the steps, the risers, and at the top the dim opening it comes from (door: false = none). x, z = the same corner as the stairs' */
  stairback(G, x, y, z, o = {}) {
    const old = night(o), w = o.w ?? 130, d = o.d ?? 380, h = o.h ?? 300, n = o.n ?? 20, mat = o.mat ?? (old ? 'sootstone' : 'oldbrick'), S = { keep: true, vary: 0.06 }, xs = (o.side ?? 'R') === 'R' ? x + w : x, sx = (o.side ?? 'R') === 'R' ? 1 : -1;
    for (let i = 0; i < n; i++) { const a = i / n, c = (i + 1) / n, z0 = z + d * (1 - c), z1 = z + d * (1 - a), y1 = y + h * c - 3;
      if (i) G.quad(mat, sx > 0 ? [xs, y, z0] : [xs, y, z1], [0, 0, (z1 - z0) * sx], [0, h * a - 1, 0], [sx, 0, 0], { ...S, cell: 100, uo: i * 0.19 });
      G.quad('ironfloor', [x + w, y + h * a, z1], [-w, 0, 0], [0, y1 - y - h * a + 3, 0], [0, 0, 1], { ...S, cell: 60, k: 0.8, tint: old ? [0.8, 0.78, 0.84] : [0.9, 0.84, 0.8] }); }
    if (o.door === false) return;
    const T = (a, b, y0, y1, zz, m, t, k = 1) => G.quad(m, [x + b, y + y0, zz], [a - b, 0, 0], [0, y1 - y0, 0], [0, 0, 1], { ...S, cell: 100, tint: t, k });
    T(0, w + 14, h, h + 220, z + 1, mat, old ? [0.16, 0.16, 0.2] : [0.3, 0.22, 0.16]); T(8, w, h, h + 176, z + 2, 'white', old ? [0.02, 0.022, 0.03] : [0.05, 0.034, 0.022]); T(0, 8, h, h + 184, z + 3, old ? 'ironwall' : 'timber', old ? [0.5, 0.46, 0.48] : [0.8, 0.62, 0.46]); T(0, w + 14, h + 176, h + 190, z + 3, old ? 'ironwall' : 'timber', old ? [0.5, 0.46, 0.48] : [0.8, 0.62, 0.46]);
  },
});
