// env kit - pieces of PIECE 4, first half (2026-12-24, lane IRON; docs/v2/ENV_KIT.md 28): the forge under the fort. Same shape as props8.js: PROPS[name](G, x, y, z, o); x, z = the middle of the foot, +z = away from the camera;
// a piece that belongs on a wall takes z = the wall's face and stands in front of it. The number behind a name = its triangles with the default options (tools/v2/forge_yard.mjs --count).
// Tonight (o.old, default: the night of the stage): black iron, rust, soot, a fire that stands RED AND STILL like glass. 1697: clean iron, copper, brass, a white-orange heart in every fire.
// A piece that changes reads o.phase (0 = the row's `from`, 1 = its `to`) and always writes the same number of vertices (parts.js lerps between the phases).
import { hash, sm, vnoise } from './geo.js';
import { PROPS } from './props.js';
import { WEAR } from './wear.js';

export const fx = (G) => G.fx ?? (G.fx = { glows: [], pools: [], shadows: [] });
export const shadow = (G, x, y, z, rx, rz = rx * 0.6, a = 0.5) => fx(G).shadows.push({ x, y, z, rx, rz, a });
/** a soft light round a flame; never wider than r 60 (a small foe must stay readable before it) */
export const glow = (G, x, y, z, r, c, o = {}) => fx(G).glows.push({ x, y, z, r: Math.min(60, r), c, flicker: true, ...o });
export const pool = (G, x, y, z, r, c, a = 0.4) => fx(G).pools.push({ x, y, z, r, c, a, flicker: true });
export const UP = [0, 1, 0], FWD = [0, 0, -1], WEST = [-1, 0, 0], EAST = [1, 0, 0], SX = [1, 0, 0], SY = [0, 1, 0], SZ = [0, 0, 1];
export const lerp = (a, b, t) => a + (b - a) * t, mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], night = (o) => o.old ?? WEAR.age === 'now';
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
/** colours of a night: iron (plain / lit edge / dark), rust, brass, copper, stone */
export const pal = (old) => old ? { iron: [0.72, 0.67, 0.69], edge: [1.08, 0.98, 0.96], dark: [0.38, 0.35, 0.37], rust: [1.0, 0.62, 0.46], brass: [1.5, 1.02, 0.5], copper: [0.72, 0.46, 0.36], stone: [0.92, 0.9, 0.94], wood: [0.5, 0.44, 0.44], leather: [0.24, 0.17, 0.15] }
  : { iron: [0.7, 0.71, 0.79], edge: [1.1, 1.1, 1.16], dark: [0.42, 0.42, 0.48], rust: [0.9, 0.8, 0.78], brass: [2.0, 1.42, 0.66], copper: [1.6, 0.9, 0.55], stone: [1.18, 1.1, 1.04], wood: [1.0, 0.82, 0.66], leather: [0.5, 0.31, 0.21] };
/** pieces of the picture pack k_forgeart (512 x 1024; the same numbers as RECT in tools/v2/envkit_iron_tex.py) -> [u0, v0, u1, v1] */
const R = (x0, y0, x1, y1) => [(x0 + 1) / 512, (y0 + 1) / 1024, (x1 - 1) / 512, (y1 - 1) / 1024];
export const ART = { banner: R(8, 8, 248, 748), sun: R(8, 764, 256, 1012), cloth: R(264, 700, 504, 1012), name: [0, 1, 2, 3, 4, 5, 6].map((i) => R(264, 8 + i * 97, 504, 96 + i * 97)) };

// ---------- how things are written ----------
/** a local frame: P(u, h, w) -> world; a = 0: u to the right, w towards the camera (-z); a turns it round the upright */
export const at = (x, y, z, a = 0) => { const c = Math.cos(a), s = Math.sin(a); return (u, h, w = 0) => [x + c * u + s * w, y + h, z + s * u - c * w]; };
/** four corners (a b c d going round) that look away from `inside` */
export function face(G, mat, a, b, c, d, inside, o = {}) { let n = unit(cross(sub(c, a), sub(d, b))); const m = [(a[0] + c[0]) / 2 - inside[0], (a[1] + c[1]) / 2 - inside[1], (a[2] + c[2]) / 2 - inside[2]]; if (dot(n, m) < 0) n = [-n[0], -n[1], -n[2]]; if (o.shade && !o.mul) { const s = (p) => { const k = o.shade(p[0], p[1]); return [k, k, k]; }; o = { ...o, mul: [s(a), s(b), s(c), s(d)] }; } G.quad4(mat, a, b, c, d, n, o); }
/** a box in the frame P. faces F (towards w1) K L R T B. tk = the brightness of its top */
export function box8(G, mat, P, u0, u1, h0, h1, w0, w1, o = {}) {
  const f = o.faces ?? 'FLRT', c = P((u0 + u1) / 2, (h0 + h1) / 2, (w0 + w1) / 2), k = o.k ?? 1, q = (a, b, e, d, kk) => face(G, mat, a, b, e, d, c, { ...o, k: k * kk });
  if (f.includes('F')) q(P(u0, h0, w1), P(u1, h0, w1), P(u1, h1, w1), P(u0, h1, w1), 1);
  if (f.includes('K')) q(P(u1, h0, w0), P(u0, h0, w0), P(u0, h1, w0), P(u1, h1, w0), 0.8);
  if (f.includes('L')) q(P(u0, h0, w0), P(u0, h0, w1), P(u0, h1, w1), P(u0, h1, w0), 0.8);
  if (f.includes('R')) q(P(u1, h0, w1), P(u1, h0, w0), P(u1, h1, w0), P(u1, h1, w1), 0.88);
  if (f.includes('T')) q(P(u0, h1, w1), P(u1, h1, w1), P(u1, h1, w0), P(u0, h1, w0), o.tk ?? 1.3);
  if (f.includes('B')) q(P(u0, h0, w0), P(u1, h0, w0), P(u1, h0, w1), P(u0, h0, w1), 0.5);
}
/** a squared bar from a to b, tw wide and th high (a beam at any angle) */
export function bar(G, mat, a, b, tw, th, o = {}) {
  const t = unit(sub(b, a)), s = unit(Math.abs(t[1]) > 0.95 ? [1, 0, 0] : cross(t, UP)), v = unit(cross(s, t)), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], k = o.k ?? 1;
  const p = (e, i, j) => [e[0] + s[0] * i * tw / 2 + v[0] * j * th / 2, e[1] + s[1] * i * tw / 2 + v[1] * j * th / 2, e[2] + s[2] * i * tw / 2 + v[2] * j * th / 2], E = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < 4; i++) { const A = E[i], B = E[(i + 1) % 4]; face(G, mat, p(a, ...A), p(b, ...A), p(b, ...B), p(a, ...B), c, { ...o, k: k * [0.6, 0.9, 1.25, 1][i] }); }
  if (o.ends !== false) { face(G, mat, p(a, -1, -1), p(a, 1, -1), p(a, 1, 1), p(a, -1, 1), c, o); face(G, mat, p(b, -1, -1), p(b, 1, -1), p(b, 1, 1), p(b, -1, 1), c, o); }
}
/** one rivet: a six-cornered head of four triangles, its upper half lit. p = its middle, U / V = right and up along the plate, n = out of it */
export function rivet(G, p, U, V, n, r, tint, o = {}) {
  const q = (i, j) => [p[0] + U[0] * i * r + V[0] * j * r + n[0], p[1] + U[1] * i * r + V[1] * j * r + n[1], p[2] + U[2] * i * r + V[2] * j * r + n[2]], K = (k) => [k, k, k], Q = { tint, vary: 0, keep: true, ...o };
  G.quad4('white', q(-1, 0), q(-0.5, -0.9), q(0.5, -0.9), q(1, 0), n, { ...Q, mul: [K(0.5), K(0.2), K(0.16), K(0.32)] }); G.quad4('white', q(-1, 0), q(1, 0), q(0.5, 0.9), q(-0.5, 0.9), n, { ...Q, mul: [K(0.62), K(0.4), K(0.72), K(0.95)] });
}
/** a row of rivets from a to b in a frame's front plane w */
export function rivets(G, P, u0, h0, u1, h1, w, n, r, tint) { const O = P(0, 0, 0), U = unit(sub(P(1, 0, 0), O)), N = unit(sub(P(0, 0, 1), O)); if (N[2] > 0.5) return; for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0.5; rivet(G, P(lerp(u0, u1, t), lerp(h0, h1, t), w), U, UP, [N[0] * 0.5, 0.05, N[2] * 0.5], r, tint); } }
/** a picture of the pack on a cell grid: at(s, t) -> world (s to the right, t up) */
export function art(G, key, at2, n, o = {}) {
  const r = Array.isArray(key) ? key : ART[key], { nu = 1, nv = 1, skip, shade, from, ...q } = o, uv = (s, t) => [lerp(r[0], r[2], s), lerp(r[3], r[1], t)];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    if (skip?.(i, j)) continue;
    const s0 = i / nu, s1 = (i + 1) / nu, T = (s, jj) => { const f = from ? from(s) : 0; return f + (1 - f) * jj / nv; }, S = [[s0, T(s0, j)], [s1, T(s1, j)], [s1, T(s1, j + 1)], [s0, T(s0, j + 1)]], K = shade ? S.map(([s, t]) => { const k = shade(s, t); return Array.isArray(k) ? k : [k, k, k]; }) : undefined;
    G.quad4('forgeart', ...S.map(([s, t]) => at2(s, t)), n, { vary: 0.05, keep: true, ...q, uv: S.map(([s, t]) => uv(s, t)), mul: K });
  }
}

// ---------- fire ----------
/** the colour of a flame by its height f (0 root .. 1 tip). glass = tonight's red that stands still; else 1697's: a white-gold heart, orange, a red tip */
export const flameCol = (f, glass, k = 1) => { const S = glass ? [[1.7, 0.52, 0.12], [1.4, 0.17, 0.06], [0.9, 0.06, 0.055], [0.4, 0.015, 0.045]] : [[2, 1.6, 0.8], [2, 1.05, 0.32], [1.7, 0.5, 0.12], [0.9, 0.16, 0.06]], q = Math.max(0, Math.min(2.999, f * 3)), i = q | 0, c = mix(S[i], S[i + 1], q - i); return [c[0] * k, c[1] * k, c[2] * k]; };
/** one flame standing like glass: a bent spindle of m sides cut in facets (no soft edge, no movement): m x 7 triangles */
export function glassLeaf(G, x, y, z, r, h, seed, o = {}) {
  const m = o.sides ?? 5, glass = o.glass !== false, L = [[0.55, 0], [1, 0.16], [0.78, 0.42], [0.36, 0.72], [0, 1]], bx = (hash(seed, 3) - 0.5) * 0.9 + (o.lean ?? 0), bz = (hash(3, seed) - 0.5) * 0.5, tw = (hash(seed, 9) - 0.5) * 1.6, dim = o.dim ?? 1;
  const p = (j, i) => { const [q, f] = L[j], a = (i / m) * 6.2832 + tw * f + seed, b = f * f * h; return [x + bx * b * 0.55 + Math.cos(a) * r * q + Math.sin(f * 5 + seed) * r * 0.22, y + f * h, z + bz * b * 0.4 + Math.sin(a) * r * q * 0.7]; };
  for (let j = 0; j < 4; j++) for (let i = 0; i < m; i++) {
    const am = ((i + 0.5) / m) * 6.2832 + tw * L[j][1] + seed, n = [Math.cos(am), 0.15, Math.sin(am)]; if (!o.live && n[2] > 0.55) continue;
    const k = dim * (0.42 + 0.74 * Math.max(0, -0.75 * n[0] - 0.42 * n[2]) + 0.42 * hash(i * 3 + j, seed) ** 1.6), q = { emis: (v) => flameCol((v[1] - y) / h, glass, k), fog: 0.35, keep: true, vary: 0 };   // every facet has its own light: it reads as cut red glass, not as a glow
    if (j === 3) G.tri('white', p(3, i), p(3, i + 1), p(4, i), n, q); else G.quad4('white', p(j, i), p(j, i + 1), p(j + 1, i + 1), p(j + 1, i), n, q);
  }
}
/** a fire of such leaves: w wide, h high, n leaves; phase 1 = it has sunk to a low red bed (the living flames of an anchor stand there then) */
export function stillFlames(G, x, y, z, w, h, n, seed = 1, o = {}) {
  const ph = o.phase ?? 0, live = o.phase !== undefined;
  for (let i = 0; i < n; i++) { const t = n > 1 ? (i + 0.5) / n - 0.5 : 0, c = 1 - 1.5 * t * t, r = w / n * (0.62 + 0.4 * hash(i, seed)) * 1.05, hh = h * c * (0.62 + 0.38 * hash(seed, i * 3)); glassLeaf(G, x + t * w * 0.92 + (hash(i, seed + 4) - 0.5) * 5, y, z + ((i % 2) - 0.5) * r * 0.9, r, Math.max(2, hh * lerp(1, 0.07, ph)), seed + i * 1.7, { ...o, live, dim: (o.dim ?? 1) * lerp(1, 0.6, ph) * (i % 2 ? 0.86 : 1) }); }
}
/** a vein of embers over a surface: pts = [[u, h], ...] in the frame P, w = half its width; its middle glows, its lips are dead: 4 triangles a step */
export function vein(G, P, pts, hw, lift = 0.7, o = {}) {
  const O = P(0, 0, 0), N = unit(sub(P(0, 0, 1), O)), q = o.k ?? 1, hot = o.hot ?? [1.7, 0.5, 0.12], cold = o.cold ?? [0.26, 0.05, 0.03];
  for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = pts[i], [c, d] = pts[i + 1], l = Math.hypot(c - a, d - b) || 1, nx = -(d - b) / l, ny = (c - a) / l, wa = hw * (i === 0 ? 0.15 : 0.6 + 0.8 * hash(i, a)), wb = hw * (i + 2 === pts.length ? 0.1 : 0.6 + 0.8 * hash(i + 1, c)), ka = q * (0.55 + 0.6 * hash(a, b)), kb = q * (0.55 + 0.6 * hash(c, d));
    for (const s of [-1, 1]) { const A = P(a, b, lift), B = P(c, d, lift), C = P(c + nx * wb * s, d + ny * wb * s, lift), D = P(a + nx * wa * s, b + ny * wa * s, lift), H = (k) => [hot[0] * k, hot[1] * k, hot[2] * k]; G.quad4('white', A, B, C, D, N, { emis: 1, tint: [1, 1, 1], mul: [H(ka), H(kb), cold, cold], vary: 0, fog: 0.5, keep: true }); } }
}
/** a crooked line for a vein: from (u, h) in the direction a, n steps of about l */
export const crooked = (u, h, a, n, l, seed) => { const p = [[u, h]]; for (let i = 0; i < n; i++) { const b = a + (hash(i, seed) - 0.5) * 1.7, k = l * (0.6 + 0.8 * hash(seed, i)); u += Math.cos(b) * k; h += Math.sin(b) * k; p.push([u, h]); } return p; };
/** one lump: five faces of a broken stone (what the camera sees of it), s = half its width */
function lump(G, x, y, z, s, sd, q) {
  const a = hash(sd, 1) * 0.9 - 0.45, p = (u, h, w) => [x + (u * Math.cos(a) + w * Math.sin(a)) * s, y + h * s, z + (u * Math.sin(a) - w * Math.cos(a)) * s], j = (k) => (hash(sd, k) - 0.5) * 0.35;
  const A = p(-1, -0.5, 0.1), B = p(-0.25 + j(2), -0.55, 0.95), C = p(0.95, -0.5, 0.3), D = p(-0.6 + j(3), 0.7, 0), E = p(0.15 + j(4), 0.55, 0.62), F = p(0.7, 0.62 + j(5), -0.2), t = (a, b, c, n, k) => G.tri('white', a, b, c, unit(n), { ...q, keep: true, mul: [[k, k, k], [k, k, k], [k, k, k]] });
  t(A, B, D, [-0.7, 0.2, -0.6], 1.15); t(B, E, D, [-0.4, 0.5, -0.8], 1.45); t(B, C, E, [0.4, 0.2, -0.9], 0.8); t(C, F, E, [0.8, 0.4, -0.4], 0.58); t(D, E, F, [0, 1, -0.2], 2);
}
/** a heap of coals, w x d, hgt high in the middle; hot 0 (dead) .. 1: broken lumps on a dark mound, the light between them */
export function coals(G, x, y, z, w, d, hgt, hot, seed = 1, n = 30) {
  G.lathe('white', x, z, [[w / 2, y], [w * 0.4, y + hgt * 0.45], [w * 0.2, y + hgt * 0.82], [0, y + hgt * 0.92]], 12, hot > 0 ? { sq: d / w, emis: (p) => { const k = 0.35 + 0.65 * vnoise(p[0] / 9, p[2] / 7); return [1.5 * hot * k, 0.4 * hot * k * k, 0.07 * hot * k * k]; }, fog: 0.5 } : { sq: d / w, tint: [0.12, 0.115, 0.135], vary: 0.4 });
  for (let i = n - 1; i >= 0; i--) { const a = i * 2.39996 + seed, t = Math.sqrt((i + 0.4) / n), sn = Math.sin(a); if (sn > 0.72 && t > 0.6) continue; const ex = x + Math.cos(a) * w * 0.46 * t, ez = z + sn * d * 0.46 * t, s = Math.sqrt(w * d / n) * (0.42 + 0.3 * hash(i, seed)), g = hash(i + 3, seed) * hot; lump(G, ex, y + hgt * (1 - t ** 1.7) * 0.93 + s * 0.2, ez, s, i + seed * 3, hot > 0 && g > 0.22 ? { emis: 1, tint: [0.3 + 1.0 * g, 0.05 + 0.5 * g * g, 0.03 + 0.1 * g * g], fog: 0.4 } : { tint: (hash(seed, i) > 0.6 ? [0.3, 0.29, 0.32] : [0.2, 0.19, 0.21]).map((e) => e * (hot > 0 ? 0.5 : 0.85)), vary: 0.2 }); }
}

// ---------- chains ----------
/** one link: an oval ring in the plane (t, s) round c; L long, W wide, bar r. 8 bends x 4 sides */
export function link(G, c, t, s, L, W, r, o) {
  const p = (i) => { const a = (i + 0.5) / 8 * 6.2832, e = Math.cos(a), f = Math.sin(a), g = 1 / Math.pow(e ** 4 + f ** 4, 0.25) * 0.93; return [c[0] + t[0] * e * g * L / 2 + s[0] * f * g * W / 2, c[1] + t[1] * e * g * L / 2 + s[1] * f * g * W / 2, c[2] + t[2] * e * g * L / 2 + s[2] * f * g * W / 2]; };
  for (let i = 0; i < 8; i++) G.tube('metal', p(i), p(i + 1), r, r, 4, o);
}
/** a chain along f(0..1) -> [x, y, z] of length len: links as thick as an arm (r 3.2). live = every vertex is written (a changing part) */
export function chainAlong(G, f, len, o = {}) {
  const r = o.r ?? 3.2, L = r * 8.6, W = r * 5.8, pitch = L - r * 2.7, n = Math.max(1, Math.round(len / pitch)), C = o.C ?? pal(o.old), flat = o.flat ?? 0;
  for (let i = 0; i < n; i++) {
    const a = f(i / n), b = f((i + 1) / n), t = unit(sub(b, a)), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; let s = unit(Math.abs(t[1]) > 0.9 ? cross(t, SZ) : cross(t, UP)); const v = unit(cross(t, s)), q = i % 2 ? 1.5708 - flat : (o.twist ?? 0.35); s = [s[0] * Math.cos(q) + v[0] * Math.sin(q), s[1] * Math.cos(q) + v[1] * Math.sin(q), s[2] * Math.cos(q) + v[2] * Math.sin(q)];
    const h = o.hot ? (typeof o.hot === 'function' ? o.hot((i + 0.5) / n) : o.hot) : 0, rust = hash(i, 5) > 0.62;
    link(G, c, t, s, L, W, r, { keep: o.live, vary: 0.2, uo: hash(i, 2), vo: hash(2, i), ...(h > 0.02 ? { emis: 1, tint: mix(C.dark, [1.9, 0.62 + 0.8 * h * h, 0.16 + 0.6 * h * h], h), fog: 0.6 } : { tint: rust ? C.rust : C.iron, k: 0.95 }) });
  }
  return n;
}
/** a hook of a hand's thickness hanging from (x, y, z), s = its height */
export function hookAt(G, x, y, z, s, C, live = false) {
  const q = { tint: C.iron, vary: 0.2, keep: live }, p = (a, r) => [x + Math.cos(a) * r, y - s * 0.62 + Math.sin(a) * r, z]; let a = [x, y, z], w = s * 0.075;
  G.lathe('metal', x, z, [[w * 1.2, y - s * 0.12], [w * 2, y - s * 0.07], [w * 1.2, y]], 8, { tint: C.edge, vary: 0.1, keep: live });
  const N = 9, r = s * 0.27; for (let i = 0; i <= N; i++) { const t = 1.9 - i / N * 4.5, b = i === 0 ? [x - s * 0.02, y - s * 0.3, z] : p(t, r), ww = s * (0.075 + 0.03 * Math.sin(i / N * 3.14)) * (i === N ? 0.25 : 1); G.tube('metal', a, b, w, ww, 6, q); a = b; w = ww; }
}

// ---------- things ----------
const T0 = (o, d) => ({ vary: 0.16, ...d, ...o });
/** profile of the anvil: [half length left, half length right, half depth, height] - seen from the front */
function anvilBody(G, P, s, C, o = {}) {
  const q = { mat: 'metal', tint: C.iron, vary: 0.14 };
  box8(G, 'metal', P, -20 * s, 20 * s, 0, 7 * s, -12 * s, 12 * s, T0(o, { tint: C.dark })); box8(G, 'metal', P, -9 * s, 9 * s, 7 * s, 20 * s, -6 * s, 6 * s, T0(o, { tint: C.dark, faces: 'FLR' }));
  box8(G, 'metal', P, -17 * s, 17 * s, 20 * s, 32 * s, -9 * s, 9 * s, T0(o, { tint: C.iron, tk: 2.1 })); box8(G, 'metal', P, 17 * s, 24 * s, 22 * s, 29 * s, -8 * s, 8 * s, T0(o, { tint: C.iron, tk: 1.7 }));
  const tip = P(-44 * s, 29 * s, 0), M = 5, ring = []; for (let i = 0; i <= M; i++) { const a = -1.5708 + i / M * 3.1416; ring.push(P(-17 * s, 24 * s + Math.sin(a) * 7 * s, Math.cos(a) * 8 * s)); } const base = P(-20 * s, 24 * s, 0);
  for (let i = 0; i < M; i++) { const n = unit(cross(sub(ring[i + 1], ring[i]), sub(tip, ring[i]))), m = dot(n, sub(ring[i], base)) < 0 ? [-n[0], -n[1], -n[2]] : n; G.tri('metal', ring[i], ring[i + 1], tip, m, { tint: C.iron, k: 0.8 + 0.22 * i, vary: 0.1 }); }
}
Object.assign(PROPS, {
  /**
   * GREAT CHAIN, links as thick as an arm. { mode: 'hang' (default: from y + len down to y) | 'taut' (from the foot to foot + to) | 'sag' (the same, with sag) | 'cut' (hangs, its last link broken open) | 'lie' (on the ground, len long, along x),
   * len 300, to [dx, dy, dz], sag, r 3.2, hook: true, hot 0..1 (red to white hot), stub (cut: how much of it lies below) } about 33 triangles a link; 14 links to 300
   */
  greatchain(G, x, y, z, o = {}) {                                                              // 830 (len 300)
    const old = night(o), C = pal(old), len = o.len ?? 300, m = o.mode ?? 'hang', q = { r: o.r, C, hot: o.hot };
    if (m === 'taut' || m === 'sag') { const T = o.to ?? [len, 0, 0], g = m === 'sag' ? o.sag ?? len * 0.16 : 0, l = Math.hypot(...T) * (1 + 2.6 * (g / Math.max(1, Math.hypot(...T))) ** 2); chainAlong(G, (t) => [x + T[0] * t, y + T[1] * t - 4 * g * t * (1 - t), z + T[2] * t], l, q); return; }
    if (m === 'lie') { const sd = o.seed ?? 2, f = (t) => [x + (t - 0.5) * len * 0.86, y + 3.2, z + Math.sin(t * 7 + sd) * len * 0.06 + Math.sin(t * 17 + sd) * 4]; chainAlong(G, f, len, { ...q, flat: 1.05, twist: 1.35 }); shadow(G, x, y, z, len * 0.44, len * 0.09, 0.4); return; }
    const cut = m === 'cut', top = y + len; chainAlong(G, (t) => [x + Math.sin(t * 2.4 + x) * 0.8, top - len * t, z], len, { ...q, hot: cut && o.hot ? (t) => o.hot * sm(0.55, 1, t) : o.hot });
    if (cut) { const r = o.r ?? 3.2; for (let i = 0; i < 4; i++) { const a = 2.6 - i * 0.62, b = a - 0.62, p = (e) => [x + Math.cos(e) * r * 3, y - r * 2.4 + Math.sin(e) * r * 3.4, z]; G.tube('metal', p(a), p(b), r, i === 3 ? r * 0.55 : r, 5, o.hot ? { emis: 1, tint: mix(C.dark, [1.9, 1.1, 0.5], o.hot), fog: 0.6 } : { tint: C.edge, vary: 0 }); } }
    if (o.hook) hookAt(G, x, y + 2, z, 46, C);
  },
  /** a hook on its eye. { s 46 } */
  ironhook(G, x, y, z, o = {}) { hookAt(G, x, y + (o.s ?? 46), z, o.s ?? 46, pal(night(o))); },                                     // 130
  /** COAL HEAP { w 120, d 70, h 34, hot 0 } a shovel stands in it when o.shovel */
  coalheap(G, x, y, z, o = {}) {                                                              // 150
    const w = o.w ?? 120, d = o.d ?? 70, h = o.h ?? 34, C = pal(night(o)), sd = Math.round(Math.abs(x) * 0.3) % 50 + 5; coals(G, x, y, z, w, d, h, o.hot ?? 0, sd, o.n ?? 44);
    for (let i = 0; i < 7; i++) { const a = -0.3 - i * 0.42, e = w * (0.52 + 0.1 * hash(i, sd)), s = 2.4 + 2.6 * hash(sd, i); lump(G, x + Math.cos(a) * e, y + s * 0.5, z + Math.sin(a) * e * d / w, s, i, { tint: [0.15, 0.14, 0.15], vary: 0.2 }); }
    if (o.shovel) { const a = [x + w * 0.1, y + h * 0.5, z - d * 0.2], b = [x + w * 0.34, y + h + 58, z + 4]; G.tube('timber', a, b, 1.7, 1.7, 6, { tint: C.wood }); G.quad4('metal', add(a, [-8, -9, 0]), add(a, [6, -13, -3]), add(a, [9, 4, -1]), add(a, [-5, 8, 0]), unit([0.1, 0.3, -1]), { tint: C.iron, keep: true }); }
    shadow(G, x, y, z, w * 0.58, d * 0.6, 0.5);
  },
  /** TONGS AND TOOLS on a wall: a board of iron with pegs. { w 150, h 84, y0 86 } four tongs, three hammers, a rasp, two punches */
  smithtools(G, x, y, z, o = {}) {                                                             // 470
    const old = night(o), C = pal(old), w = o.w ?? 150, y1 = y + (o.y0 ?? 86) + (o.h ?? 84), P = at(x, 0, z), n = Math.max(4, Math.round(w / 17)), I = { tint: C.iron, vary: 0.12 };
    box8(G, 'timber', P, -w / 2, w / 2, y1 - 8, y1, 0, 3.4, { tint: C.wood, vary: 0.2 }); box8(G, 'metal', P, -w / 2 - 3, -w / 2 + 3, y1 - 11, y1 + 3, 0, 4.4, I); box8(G, 'metal', P, w / 2 - 3, w / 2 + 3, y1 - 11, y1 + 3, 0, 4.4, I);
    for (let i = 0; i < n; i++) {
      const u = -w / 2 + 12 + (w - 24) * i / (n - 1), k = [0, 1, 0, 2, 1, 0, 3, 1, 0][i % 9], X = x + u, Z = z - 7, l = 44 + 20 * hash(i, 7), lean = (hash(i, x) - 0.5) * 5, yy = y1 - 4; if (old && hash(i, 31) > 0.86) { G.tube('metal', [X, yy, z - 3], [X, yy + 1.5, z - 10], 1.2, 1.2, 4, I); continue; }
      G.tube('metal', [X, yy + 2, z - 3], [X, yy + 3.5, z - 11], 1.2, 1.2, 4, I);
      if (k === 0) for (const s of [-1, 1]) { const j = [X + lean * 0.3, yy - l * 0.74, Z]; G.tube('metal', [X + s * 3.4, yy + 3, Z], j, 1.15, 1.3, 4, I); G.tube('metal', j, [X - s * 3.8 + lean * 0.4, yy - l * 0.88, Z], 1.5, 1.3, 4, I); G.tube('metal', [X - s * 3.8 + lean * 0.4, yy - l * 0.88, Z], [X - s * 0.8 + lean * 0.5, yy - l, Z], 1.3, 0.9, 4, I); }
      else if (k === 1) { G.tube('timber', [X, yy - 4, Z], [X + lean * 0.5, yy - l * 0.85, Z], 1.5, 1.9, 6, { tint: C.wood }); const H = at(X, 0, Z); box8(G, 'metal', H, -8.5, 7, yy - 4, yy + 5, -4, 4, { ...I, tint: C.edge }); }
      else if (k === 2) { G.quad4('metal', [X - 4, yy - l, Z], [X + 4, yy - l, Z], [X + 4, yy - 10, Z], [X - 4, yy - 10, Z], FWD, I); G.tube('timber', [X, yy - 10, Z], [X, yy + 2, Z], 1.6, 2.2, 6, { tint: C.wood }); }
      else { G.tube('metal', [X, yy - l * 0.7, Z], [X, yy + 2, Z], 1.1, 2, 5, I); }
    }
  },
  /** ARMOUR STAND { kind 'watch' (breastplate, helmet with nasal, a round shield at its foot) | 'bare', cape: true } 1.8 m */
  armourstand(G, x, y, z, o = {}) {                                                            // 620
    const old = night(o), C = pal(old), W = { tint: C.wood, vary: 0.2 }, S = { tint: old ? [0.5, 0.47, 0.48] : [0.98, 0.99, 1.06], vary: 0.16, sq: 0.62 };
    G.lathe('timber', x, z, [[15, y], [15, y + 3], [4, y + 5]], 8, W); G.tube('timber', [x, y + 4, z], [x, y + 88, z], 2.6, 2.4, 6, W); G.tube('timber', [x - 18, y + 78, z], [x + 18, y + 78, z], 2.4, 2.4, 6, W); shadow(G, x, y, z, 24, 15, 0.5); if (o.kind === 'bare') return;
    G.lathe('metal', x, z, [[14.5, y + 42], [13.4, y + 50], [17.5, y + 66], [18.6, y + 74], [15, y + 82], [7, y + 86]], 12, S); G.lathe('metal', x, z, [[17.5, y + 30], [15, y + 43]], 12, { ...S, k: 0.8 }); G.lathe('metal', x, z, [[15.2, y + 41], [15.8, y + 44], [14.4, y + 46]], 12, { ...S, tint: C.brass });
    G.quad4('metal', [x - 1, y + 48, z - 9.2], [x + 1, y + 48, z - 9.2], [x + 0.9, y + 78, z - 11.8], [x - 0.9, y + 78, z - 11.8], FWD, { tint: C.edge, k: 1.3, keep: true });   // the ridge
    for (const s of [-1, 1]) G.lathe('metal', x + s * 19, z, [[9, y + 68], [9.6, y + 74], [6.5, y + 80], [0, y + 82]], 8, { ...S, k: 1.08 });
    G.lathe('metal', x, z, [[8.6, y + 88], [9, y + 97], [8, y + 104], [4.4, y + 109], [0, y + 111]], 12, { ...S, sq: 0.95 }); G.lathe('metal', x, z, [[9.2, y + 95.5], [9.8, y + 97.4], [9, y + 99]], 12, { ...S, sq: 0.95, tint: C.brass }); G.quad4('white', [x - 6, y + 91, z - 6.9], [x + 6, y + 91, z - 6.9], [x + 6.6, y + 94.6, z - 7], [x - 6.6, y + 94.6, z - 7], FWD, { tint: [0.05, 0.05, 0.06], vary: 0, keep: true }); box8(G, 'metal', at(x, y, z), -1.1, 1.1, 88, 97, 8, 10.4, { tint: C.edge, faces: 'FLR' });
    if (o.cape !== false) { const B = old ? [0.36, 0.4, 0.46] : [1, 1, 1]; for (let i = 0; i < 4; i++) { const a = -20 + i * 10, k = i % 2 ? 0.7 : 1; G.quad4('forgeart', [x + a, y + (old ? 34 - 12 * hash(i, 3) : 12), z + 6 + (i % 2) * 3], [x + a + 10, y + (old ? 34 - 12 * hash(i, 3) : 12), z + 6 + ((i + 1) % 2) * 3], [x + a * 0.8 + 8, y + 82, z + 4], [x + a * 0.8, y + 82, z + 4], FWD, { tint: B, k, keep: true, uv: [[ART.cloth[0] + i * 0.11, ART.cloth[3]], [ART.cloth[0] + 0.11 + i * 0.11, ART.cloth[3]], [ART.cloth[0] + 0.11 + i * 0.11, ART.cloth[1]], [ART.cloth[0] + i * 0.11, ART.cloth[1]]] }); } }
    if (o.shield !== false) { const cx = x + 26, cz = z - 10, r = 21, t = 0.28; const p = (a, q, d) => [cx + Math.cos(a) * q, y + 21 + Math.sin(a) * q * Math.cos(t), cz + Math.sin(a) * q * Math.sin(t) - d]; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832, b = (i + 1) / 14 * 6.2832; G.tri('forgeart', p(a, r - 2, 1), p(b, r - 2, 1), p(0, 0, 4.4), unit([Math.cos(a) * 0.3, 0.3, -1]), { tint: old ? [0.44, 0.48, 0.54] : [1, 1, 1], keep: true, uv: [a, b, null].map((e) => e === null ? [0.76, 0.84] : [0.76 + Math.cos(e) * 0.2, 0.84 - Math.sin(e) * 0.1]) }); G.quad4('metal', p(a, r, 0), p(b, r, 0), p(b, r - 2.6, 2), p(a, r - 2.6, 2), unit([Math.cos(a) * 0.5, 0.4 + Math.sin(a) * 0.4, -1]), { tint: C.edge, k: 0.8 + 0.4 * Math.sin(a), keep: true }); } G.lathe('metal', cx, cz - 6, [[4.6, y + 18], [4, y + 23], [0, y + 25]], 8, { tint: C.brass }); }
  },
  /** INGOTS stacked crosswise. { n 9, mat 'iron' | 'copper' | 'silver', hot 0..1 } */
  ingots(G, x, y, z, o = {}) {                                                              // 90
    const C = pal(night(o)), n = o.n ?? 9, t = o.mat === 'copper' ? C.copper : o.mat === 'silver' ? [1.2, 1.24, 1.34] : C.iron, per = 3; let i = 0;
    for (let l = 0; i < n; l++) for (let j = 0; j < Math.max(1, per - (l > 1 ? 1 : 0)) && i < n; j++, i++) { const a = l % 2 ? 1.45 : 0.06, e = (j - 1 + (l > 1 ? 0.5 : 0)) * 12.5, P = at(x + (l % 2 ? 0 : e * Math.sin(0.06)), y + l * 8.4, z - (l % 2 ? 0 : 0), a), h = o.hot ? o.hot * (0.6 + 0.5 * hash(i, 3)) : 0, q = h ? { emis: 1, tint: mix(C.dark, [1.8, 0.62, 0.16], h), fog: 0.6 } : { tint: t, vary: 0.22, k: 0.85 + 0.3 * hash(i, l) };
      const c = P(l % 2 ? 0 : 0, 4, e), v = (u, hh, w) => P(u, hh, e + w), A = 18, B = 5.6, T = 16.4, U = 4; face(G, 'metal', v(-A, 0, B), v(A, 0, B), v(T, 8, U), v(-T, 8, U), c, q); face(G, 'metal', v(-T, 8, U), v(T, 8, U), v(T, 8, -U), v(-T, 8, -U), c, { ...q, k: (q.k ?? 1) * 1.6 }); face(G, 'metal', v(A, 0, B), v(A, 0, -B), v(T, 8, -U), v(T, 8, U), c, q); face(G, 'metal', v(-A, 0, -B), v(-A, 0, B), v(-T, 8, U), v(-T, 8, -U), c, q); face(G, 'metal', v(-A, 0, -B), v(A, 0, -B), v(T, 8, -U), v(-T, 8, -U), c, { ...q, k: 0.6 }); }
    shadow(G, x, y, z, 26, 20, 0.5);
  },
  /** WATER BUCKET of staves with two hoops { water: true, dip: true = a pair of tongs stands in it } */
  quenchbucket(G, x, y, z, o = {}) {                                                           // 210
    const old = night(o), C = pal(old); G.lathe('timber', x, z, [[10.5, y], [12.6, y + 24]], 12, { tint: C.wood, vary: 0.3 }); for (const h of [4, 18]) G.lathe('metal', x, z, [[11 + h * 0.09, y + h], [11.6 + h * 0.09, y + h + 1.6], [11.1 + h * 0.09, y + h + 3.2]], 12, { tint: C.iron });
    const pts = []; for (let i = 0; i < 12; i++) pts.push([x + Math.cos(i / 12 * 6.2832) * 11.6, y + 20, z + Math.sin(i / 12 * 6.2832) * 11.6]); G.poly('white', pts, UP, { tint: o.water === false ? [0.06, 0.05, 0.06] : old ? [0.1, 0.13, 0.17] : [0.16, 0.21, 0.26], vary: 0 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * 3.1416, b = (i + 1) / 6 * 3.1416, p = (e) => [x + Math.cos(e) * 12.8, y + 22 + Math.sin(e) * 13 * (o.down ? -0.2 : 1), z + (o.down ? -Math.sin(e) * 13 : 0)]; G.tube('metal', p(a), p(b), 0.9, 0.9, 4, { tint: C.iron }); }
    if (o.dip) for (const s of [-1, 1]) G.tube('metal', [x + s * 1.5, y + 14, z], [x + 9 + s * 2.6, y + 52, z + 3], 1.2, 1, 4, { tint: C.edge }); shadow(G, x, y, z, 15, 11, 0.5);
  },
  /** THE SEVEN BOWLS of the smiths on a long board: six stand full or empty in a row, the seventh is turned over. { w 190, h 44 } */
  sevenbowls(G, x, y, z, o = {}) {                                                             // 760
    const old = night(o), C = pal(old), w = o.w ?? 190, h = o.h ?? 44, P = at(x, y, z), W = { tint: C.wood, vary: 0.24 };
    box8(G, 'timber', P, -w / 2, w / 2, h - 5, h, -17, 0, W); box8(G, 'timber', P, -w / 2, w / 2, h - 5, h, 0.8, 17, { ...W, k: 0.92 }); for (const s of [-1, 1]) { for (const e of [-11, 11]) bar(G, 'timber', P(s * (w / 2 - 16) + s * 5, 0, e), P(s * (w / 2 - 22), h - 5, e * 0.8), 5, 5, W); box8(G, 'timber', P, s * (w / 2 - 19) - 2.4, s * (w / 2 - 19) + 2.4, 12, 17, -11, 11, W); }
    for (let i = 0; i < 7; i++) { const u = (i - 3) * (w - 34) / 6, bx = x + u, bz = z - 4 + (hash(i, 4) - 0.5) * 6, by = y + h, t = old ? [0.42, 0.34, 0.32] : [0.86, 0.6, 0.44], last = i === 6; if (last) G.lathe('white', bx, bz, [[8.4, by], [7.6, by + 4], [4.4, by + 7], [3.4, by + 7.4], [3.4, by + 8.6], [0, by + 8.6]], 12, { tint: t, vary: 0.24 });
      else { G.lathe('white', bx, bz, [[3.6, by], [3.6, by + 1.4], [7.2, by + 4.4], [8.6, by + 8.6], [7.8, by + 8.6], [6.4, by + 5.4]], 12, { tint: t, vary: 0.24, keep: false }); const pts = []; for (let k = 0; k < 10; k++) pts.push([bx + Math.cos(k / 10 * 6.2832) * 7, by + 6.4, bz + Math.sin(k / 10 * 6.2832) * 7]); G.poly('white', pts, UP, { tint: old ? [0.12, 0.1, 0.1] : [0.62, 0.4, 0.2], vary: 0.2 }); if (!old) G.tube('timber', [bx + 2, by + 6, bz], [bx + 12, by + 14, bz - 2], 0.9, 1.3, 5, { tint: [1.2, 0.95, 0.7] }); } }
    shadow(G, x, y, z, w * 0.52, 22, 0.5);
  },
  /** ANVIL on its oak block, the smith's hammer over it. { s 1, hammer: true, hot: a glowing bar lies on it } */
  smithanvil(G, x, y, z, o = {}) {                                                             // 260
    const old = night(o), C = pal(old), s = o.s ?? 1; G.lathe('timber', x, z, [[23 * s, y], [21 * s, y + 6 * s], [21 * s, y + 26 * s]], 12, { tint: C.wood, vary: 0.3, cap: true }); G.lathe('metal', x, z, [[21.6 * s, y + 19 * s], [22.4 * s, y + 21 * s], [21.6 * s, y + 24 * s]], 12, { tint: C.iron }); anvilBody(G, at(x, y + 26 * s, z, o.a ?? 0.12), s, C);
    const top = y + 58 * s; if (o.hot) { bar(G, 'metal', [x - 14 * s, top + 2, z - 2], [x + 24 * s, top + 2, z - 5], 5 * s, 3.4 * s, { emis: 1, tint: old ? [1.5, 0.24, 0.08] : [2, 1.05, 0.36], fog: 0.5 }); glow(G, x + 2, top + 8, z - 12, 24 * s, old ? [0.8, 0.12, 0.05] : [0.9, 0.42, 0.12]); }
    if (o.hammer !== false && !o.hot) { G.tube('timber', [x - 6 * s, top + 3, z - 3], [x + 34 * s, top + 4, z - 10 * s], 1.8 * s, 1.5 * s, 6, { tint: C.wood }); box8(G, 'metal', at(x - 6 * s, top, z - 2, 0.15), -5 * s, 5 * s, 0, 8.5 * s, -10 * s, 10 * s, { tint: C.edge }); }
    shadow(G, x, y, z, 32 * s, 22 * s, 0.55);
  },
});

// ---------- one great thing for each room ----------
/** a ring of wedge stones over an opening aw wide with its spring at h0; r1 = how far out they reach, w0..w1 = depth in the frame P */
function voussoirs(G, mat, P, aw, h0, r1, w0, w1, n, q = {}) {
  const r = aw / 2, c = P(0, h0, w0), e = (a, rr, w) => P(-Math.cos(a) * rr, h0 + Math.sin(a) * rr, w);
  for (let i = 0; i < n; i++) { const a = i / n * 3.1416 + 0.012, b = (i + 1) / n * 3.1416 - 0.012, k = 0.86 + 0.3 * hash(i, 5), key = i === (n - 1) / 2, R1 = key ? r1 + 7 : r1, w = key ? w1 + 4 : w1, A = e(a, r, w), B = e(b, r, w), C = e(b, R1, w), D = e(a, R1, w), mid = e((a + b) / 2, (r + R1) / 2, w0); face(G, mat, A, B, C, D, mid, { ...q, k: (q.k ?? 1) * k }); face(G, mat, D, C, e(b, R1, w0), e(a, R1, w0), mid, { ...q, k: (q.k ?? 1) * k * (1 + 0.5 * Math.sin((a + b) / 2)) }); face(G, mat, A, e(a, r, w0), e(a, R1, w0), D, mid, { ...q, k: k * 0.6 }); face(G, mat, e(a, r, w0), e(b, r, w0), B, A, c, { ...q, k: k * 0.4, keep: true, emis: undefined }); }
}
/** a wall face with an arched opening: u0..u1, h0..h1 in the frame P(u, h) (P may lean), the opening aw wide, its spring at hs, its foot at hf */
function pierced(G, mat, P, u0, u1, h0, h1, aw, hf, hs, inside, q = {}) {
  const r = aw / 2, m = 8, F = (a, b, c, d) => face(G, mat, P(...a), P(...b), P(...c), P(...d), inside, q), g = (a, b, k) => { for (let i = 0; i < k; i++) { const x0 = lerp(a, b, i / k), x1 = lerp(a, b, (i + 1) / k); for (let j = 0; j < 5; j++) F([x0, lerp(h0, h1, j / 5)], [x1, lerp(h0, h1, j / 5)], [x1, lerp(h0, h1, (j + 1) / 5)], [x0, lerp(h0, h1, (j + 1) / 5)]); } };
  g(u0, -r, 2); g(r, u1, 2); if (hf > h0) F([-r, h0], [r, h0], [r, hf], [-r, hf]);
  for (let i = 0; i < m; i++) { const a = i / m * 3.1416, b = (i + 1) / m * 3.1416, x0 = -Math.cos(a) * r, x1 = -Math.cos(b) * r, y0 = hs + Math.sin(a) * r, y1 = hs + Math.sin(b) * r, hm = Math.max(hs + r + 10, lerp(hs, h1, 0.5)); F([x0, y0], [x1, y1], [x1, hm], [x0, hm]); F([x0, hm], [x1, hm], [x1, h1], [x0, h1]); }
}
Object.assign(PROPS, {
  /**
   * R1 당번방 - THE ROSTER STONE: a standing stone in an iron frame, seven silver plates with the names of the watch, the last 브란; tonight the still fire stands in two iron cups beside it.
   * { w 210, h 236, fires: true, missing: [i] (plates that hang by one nail) }. Stands on the ground, z = its back. The plates are read from the front at 300 px away
   */
  rosterstone(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), w = o.w ?? 210, h = o.h ?? 236, P = at(x, y, z), S = { tint: old ? [0.86, 0.84, 0.9] : [1.25, 1.18, 1.1], vary: 0.22 }, I = { tint: C.iron, vary: 0.18 }, d = 30;
    for (const [i, [e, hh]] of [[34, 10], [22, 20], [11, 30]].entries()) box8(G, 'sootstone', P, -w / 2 - e, w / 2 + e, i * 10, hh, 0, d + e * 0.72, { ...S, tk: 1.5, k: 1.05 });   // three steps
    // the stone: its front in cells, a gabled head
    const inside = P(0, h / 2, 4), st = (a, b, c2, e2, k = 1) => face(G, 'sootstone', P(...a), P(...b), P(...c2), P(...e2), inside, { ...S, k, ...(a[2] === d && b[2] === d && c2[2] === d ? { ua: SX, va: SY } : {}) }); for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) { const u0 = lerp(-w / 2, w / 2, i / 4), u1 = lerp(-w / 2, w / 2, (i + 1) / 4), a = lerp(30, h, j / 5), b = lerp(30, h, (j + 1) / 5); st([u0, a, d], [u1, a, d], [u1, b, d], [u0, b, d]); }
    for (const s of [-1, 1]) st([s * w / 2, 30, 0], [s * w / 2, 30, d], [s * w / 2, h, d], [s * w / 2, h, 0], 0.7); const T = h + 44; for (const s of [-1, 1]) { st([s * w / 2, h, d], [0, h, d], [0, T, d], [s * w * 0.2, h + 34, d]); st([s * w / 2, h, d], [s * w / 2, h, 0], [s * w * 0.2, h + 34, 0], [s * w * 0.2, h + 34, d], 1.4); st([s * w * 0.2, h + 34, d], [s * w * 0.2, h + 34, 0], [0, T, 0], [0, T, d], 1.7); }
    // iron: two uprights, cross straps, their rivets, the half sun over the names
    for (const s of [-1, 1]) { box8(G, 'metal', P, s * w / 2 - (s > 0 ? 9 : 3), s * w / 2 + (s > 0 ? 3 : 9), 30, h + 4, -1, d + 5, { ...I, tk: 1.8 }); rivets(G, P, s * (w / 2 - 3), 40, s * (w / 2 - 3), h - 6, d + 5.4, 9, 2.4, C.edge); G.lathe('metal', P(s * (w / 2 - 3), 0, d / 2)[0], z - d / 2, [[7, y + h + 4], [8.5, y + h + 9], [4, y + h + 14], [6, y + h + 20], [0, y + h + 30]], 8, I); }
    box8(G, 'metal', P, -w / 2 + 9, w / 2 - 9, h - 7, h + 1, d - 1, d + 5, I); box8(G, 'metal', P, -w / 2 + 9, w / 2 - 9, 32, 40, d - 1, d + 5, I); rivets(G, P, -w / 2 + 16, h - 3, w / 2 - 16, h - 3, d + 5.4, 8, 1.9, C.edge);
    { const sx = 0, sy = h + 4, r = 34; const B = { tint: C.brass, vary: 0.1 }; for (let i = 0; i < 8; i++) { const a = i / 8 * 3.1416, b = (i + 1) / 8 * 3.1416; G.tri('metal', P(sx, sy, d + 5), P(sx - Math.cos(a) * 13, sy + Math.sin(a) * 13, d + 2), P(sx - Math.cos(b) * 13, sy + Math.sin(b) * 13, d + 2), unit([-Math.cos((a + b) / 2) * 0.5, Math.sin((a + b) / 2) * 0.5, -1]), { ...B, k: 0.75 + 0.6 * Math.sin((a + b) / 2), keep: true }); } for (let i = 0; i < 7; i++) { const a = 0.22 + i / 6 * 2.7, l = i % 2 ? r * 0.8 : r, q = (rr, t, ww) => P(sx - Math.cos(a + t) * rr, sy + Math.sin(a + t) * rr, ww); G.tri('metal', q(15, -0.1, d + 1.5), q(16, 0, d + 4.5), q(l, 0, d + 1.5), unit([-0.4, 0.4, -1]), { ...B, k: 1.25, keep: true }); G.tri('metal', q(16, 0, d + 4.5), q(15, 0.1, d + 1.5), q(l, 0, d + 1.5), unit([0.4, 0.1, -1]), { ...B, k: 0.7, keep: true }); } }
    // the seven plates in one column of seven: a row is 26 high; the smallest name is read at the Fold's size
    const pw = w * 0.4, ph = pw * 88 / 240, gap = (h - 46 - 4 * ph) / 4, cell = [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2], [0.5, 3]];
    for (const [i, [cx, cy]] of cell.entries()) { const u = (cx - 0.5) * (pw + 10), v = h - 14 - gap * 0.5 - cy * (ph + gap) - ph / 2, tilt = o.missing?.includes(i) ? 0.3 : (old ? (hash(i, 8) - 0.5) * 0.05 : 0), cs = Math.cos(tilt), sn = Math.sin(tilt), q = (a, b, ww) => P(u + a * cs - b * sn, v + a * sn + b * cs, ww);
      face(G, 'metal', q(-pw / 2 - 2, -ph / 2 - 2.4, d + 0.6), q(pw / 2 + 2, -ph / 2 - 2.4, d + 0.6), q(pw / 2 + 2, ph / 2 + 2, d + 0.6), q(-pw / 2 - 2, ph / 2 + 2, d + 0.6), P(0, v, 0), { tint: C.dark, k: 0.5 }); const lit = i === 6 ? 1.3 : 1.05;
      art(G, ART.name[i], (s, t) => q((s - 0.5) * pw, (t - 0.5) * ph, d + 2.8), FWD, { nu: 3, nv: 1, tint: old ? [lit * 0.72, lit * 0.74, lit * 0.8] : [0.95, 0.97, 1.03], shade: (s) => 0.86 + 0.34 * Math.max(0, 1 - Math.abs(s - 0.35) * 2.4) }); face(G, 'metal', q(-pw / 2, ph / 2, d + 2.8), q(pw / 2, ph / 2, d + 2.8), q(pw / 2, ph / 2, d), q(-pw / 2, ph / 2, d), P(0, v, 0), { tint: C.edge, k: 1.5 }); }
    if (o.fires !== false) for (const s of [-1, 1]) PROPS.firecup(G, x + s * (w / 2 + 62), y, z - 30, { ...o, phase: undefined });
    shadow(G, x, y, z - 26, w * 0.72, 44, 0.55);
  },
  /** AN IRON CUP ON A STEM with the still fire in it. { h 92, r 17, flame: true (false = the cup only: a changing `stillfire` or an anchor stands in it at y + h) } */
  firecup(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), h = o.h ?? 92, r = o.r ?? 17, I = { tint: C.iron, vary: 0.16 }; G.lathe('metal', x, z, [[r * 0.95, y], [r * 0.9, y + 4], [r * 0.32, y + 9], [r * 0.2, y + 16], [r * 0.17, y + h * 0.44], [r * 0.3, y + h * 0.47], [r * 0.17, y + h * 0.5], [r * 0.2, y + h - 24], [r * 0.5, y + h - 17], [r * 0.92, y + h - 8], [r, y + h - 1], [r * 1.12, y + h], [r * 1.12, y + h + 3], [r * 0.9, y + h + 3]], 12, I);
    for (let i = 0; i < 6; i++) { const a = -0.35 - i / 5 * 2.45, X = x + Math.cos(a) * r * 1.02, Z = z + Math.sin(a) * r * 1.02; G.tube('metal', [X, y + h, Z], [X + Math.cos(a) * 3, y + h + 11, Z + Math.sin(a) * 3], 1.5, 0.3, 4, { tint: C.edge }); }
    coals(G, x, y + h - 2, z, r * 1.8, r * 1.8, 5, 0.8, 3, 9); if (o.flame !== false) { stillFlames(G, x, y + h + 1, z, r * 1.7, o.fh ?? 46, 5, x * 0.1, { glass: old }); glow(G, x, y + h + 18, z - r - 4, 30, old ? [0.62, 0.1, 0.05] : [0.85, 0.46, 0.16]); pool(G, x, y, z - 8, 74, old ? [0.5, 0.09, 0.04] : [0.6, 0.32, 0.12], 0.32); }
    shadow(G, x, y, z, r * 1.3, r * 0.9, 0.5);
  },
  /** STILL FIRE by itself. { w 60, h 64, n 7, sides 5 }. As a row of `changing` (move 'none', flag = the first bell): phase 0 = it stands like red glass, phase 1 = a low bed; an anchor of kind 'fire' with the same flag then burns there. phase given -> all faces are written */
  stillfire(G, x, y, z, o = {}) { stillFlames(G, x, y, z, o.w ?? 60, o.h ?? 64, o.n ?? 7, o.seed ?? 3, { glass: o.glass ?? night(o), phase: o.phase, sides: o.sides }); if (o.phase === undefined && o.halo !== false) glow(G, x, y + (o.h ?? 64) * 0.4, z - 12, Math.min(44, (o.w ?? 60) * 0.7), night(o) ? [0.6, 0.1, 0.05] : [0.85, 0.44, 0.15]); },
  /**
   * R2 위층 - THE GALLERY over the deep smithy: a pit w x d with an iron rail round it, its walls go down to a red-lit floor dep below, where an anvil stands before a furnace mouth. x = the middle, z = the pit's near edge.
   * { w 620, d 420, dep 230, rail: 'near' | 'round' (default), anvil: true }. The floor of the area must be left out there (a blocker over the pit); the section's camera looks down: pitch 38..42 degrees.
   * The anvil stands at (x + o.ax, y - dep, z + d * 0.76): Gareth's place is beside it, at x + 70.
   */
  deepgallery(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), w = o.w ?? 620, d = o.d ?? 420, dep = o.dep ?? 230, x0 = x - w / 2, x1 = x + w / 2, z1 = z + d, yb = y - dep, ax = x + (o.ax ?? 0), az = z + d * 0.76, H = old ? [1.0, 0.3, 0.14] : [1.1, 0.62, 0.28];
    const lit = (p, k = 1) => { const r2 = ((p[0] - ax) ** 2 + (p[2] - az - 60) ** 2) / 52000 + ((p[1] - yb) / dep) ** 2 * 1.6, e = k * (0.11 + 1.25 / (1 + 1.9 * r2)); return [H[0] * e + 0.05, H[1] * e + 0.04, H[2] * e + 0.05]; }, E = (mat, a, b, c, e, n, k, t) => { const m = [a, b, c, e].map((p) => { const q = lit(p, k); return [q[0] * t[0], q[1] * t[1], q[2] * t[2]]; }); G.quad4(mat, a, b, c, e, n, { emis: 1, tint: [1, 1, 1], mul: m, keep: true, fog: 0.25, ua: n[1] ? SX : unit(sub(b, a)), va: n[1] ? SZ : SY }); }, B = 8;   // the light of the deep is written into the corners: brighter towards the forge, dark under the rim
    for (let i = 0; i < 10; i++) for (let j = 0; j < B; j++) { const a = lerp(x0, x1, i / 10), b = lerp(x0, x1, (i + 1) / 10); const c = lerp(z, z1, j / B), e = lerp(z, z1, (j + 1) / B); E('ironfloor', [a, yb, c], [b, yb, c], [b, yb, e], [a, yb, e], UP, 1.1, [1, 1, 1]); const h0 = lerp(yb, y, j / B), h1 = lerp(yb, y, (j + 1) / B); E('sootstone', [a, h0, z1], [b, h0, z1], [b, h1, z1], [a, h1, z1], FWD, 1.25, [1.05, 1, 1]); }
    for (let i = 0; i < 6; i++) for (let j = 0; j < B; j++) { const c = lerp(z, z1, i / 6), e = lerp(z, z1, (i + 1) / 6), h0 = lerp(yb, y, j / B), h1 = lerp(yb, y, (j + 1) / B); E('sootstone', [x0, h0, c], [x0, h0, e], [x0, h1, e], [x0, h1, c], EAST, 1, [0.9, 0.86, 0.86]); E('sootstone', [x1, h0, e], [x1, h0, c], [x1, h1, c], [x1, h1, e], WEST, 1, [0.9, 0.86, 0.86]); }
    // down there: a furnace mouth in the far wall, the anvil, a trough, coal, a chain over it
    const F = at(ax, yb, z1 - 1), hot = old ? [1.5, 0.22, 0.07] : [2, 1.0, 0.3]; for (let i = 0; i < 8; i++) { const a = i / 8 * 3.1416, b = (i + 1) / 8 * 3.1416, r = 44; G.quad4('white', F(-Math.cos(a) * r, 0, 1), F(-Math.cos(b) * r, 0, 1), F(-Math.cos(b) * r, 34 + Math.sin(b) * r, 1), F(-Math.cos(a) * r, 34 + Math.sin(a) * r, 1), FWD, { emis: 1, tint: hot, mul: [1.0, 1.0, 0.1, 0.1].map((k) => [k, k * 0.8, k * 0.7]), keep: true, fog: 0.3 }); }
    voussoirs(G, 'sootstone', F, 88, 34, 62, 0, 14, 9, { emis: (p) => lit(p, 2.4), fog: 0.25, keep: true }); for (const s of [-1, 1]) box8(G, 'sootstone', F, s > 0 ? 44 : -62, s > 0 ? 62 : -44, 0, 34, 0, 14, { emis: (p) => lit(p, 2.3), fog: 0.25 }); stillFlames(G, ax, yb + 2, z1 - 8, 70, 52, 5, 4, { glass: old });
    if (o.anvil !== false) {   // it stands dark before the fire: its front in shade, its face catching the light
      const e = 1.25, A = at(ax, yb, az), D = { emis: (p) => lit(p, 0.62), fog: 0.2, keep: true }, T = { emis: (p) => lit(p, 1.35), fog: 0.2, keep: true }, bx = (a, b, c, d2, f, g) => { box8(G, 'metal', A, a * e, b * e, c * e, d2 * e, f * e, g * e, { ...D, faces: 'FLR' }); box8(G, 'metal', A, a * e, b * e, c * e, d2 * e, f * e, g * e, { ...T, faces: 'T' }); };
      bx(-24, 24, 0, 24, -18, 18); bx(-14, 14, 24, 36, -9, 9); bx(-28, 27, 36, 52, -13, 13); face(G, 'metal', A(-28 * e, 52 * e, 13 * e), A(-28 * e, 38 * e, 8 * e), A(-62 * e, 50 * e, 0), A(-62 * e, 51 * e, 0), A(-40 * e, 40 * e, -9), D); face(G, 'metal', A(-28 * e, 52 * e, 13 * e), A(-62 * e, 51 * e, 0), A(-62 * e, 51 * e, 0), A(-28 * e, 52 * e, -13 * e), A(-40 * e, 30 * e, 0), T);
      bar(G, 'white', A(-14, 55 * e, 0), A(26, 55 * e, 2), 7, 5, { emis: 1, tint: old ? [1.8, 0.5, 0.14] : [2, 1.5, 0.7], fog: 0.2 }); }
    chainAlong(G, (t) => [ax + 190, y - 20 - (dep - 100) * t, z + d * 0.8], dep - 100, { C: { ...C, iron: C.iron.map((e, i) => e * [1.3, 0.7, 0.6][i]) } });
    // the rim: a kerb of iron plates, the rail on it
    const K = (a, b, c, e) => { G.box('ironwall', a, y - 16, c, b, y + 5, e, { faces: 'FLRTK', tint: [1.1, 1.05, 1.08], cell: 80 }); }; K(x0 - 14, x1 + 14, z - 14, z); if (o.rail !== 'near') { K(x0 - 14, x0, z, z1); K(x1, x1 + 14, z, z1); }
    PROPS.ironrail(G, x, y + 5, z - 7, { ...o, w: w + 14, h: o.rh ?? 52, a: 0 }); if (o.rail !== 'near') for (const s of [-1, 1]) PROPS.ironrail(G, x + s * (w / 2 + 7), y + 5, z + d / 2, { ...o, w: d, h: o.rh ?? 52, a: 1.5708 }); pool(G, x, y, z - 30, 150, old ? [0.4, 0.07, 0.03] : [0.45, 0.24, 0.09], 0.3);
  },
  /** IRON RAIL w long, h high, turned by a: posts with balls, a round hand rail, thin bars, one flat rail low. { w 300, h 52, a 0, step 14, gap: [u0, u1] } */
  ironrail(G, x, y, z, o = {}) {
    const C = pal(night(o)), w = o.w ?? 300, h = o.h ?? 52, P = at(x, y, z, o.a ?? 0), n = Math.max(1, Math.round(w / 105)), I = { tint: C.iron, vary: 0.14 }, D = { tint: C.dark, vary: 0.1 }, gp = o.gap, inn = (u) => gp && u > gp[0] && u < gp[1];
    for (let i = 0; i <= n; i++) { const u = -w / 2 + w * i / n; if (inn(u)) continue; box8(G, 'metal', P, u - 3, u + 3, 0, h + 3, -3, 3, I); const p = P(u, h + 3, 0); G.lathe('metal', p[0], p[2], [[2.4, p[1]], [4.4, p[1] + 3], [4, p[1] + 6], [0, p[1] + 8]], 8, { tint: C.edge, vary: 0.1 }); }
    for (let i = 0; i < n; i++) { const a = -w / 2 + w * i / n, b = a + w / n; if (inn((a + b) / 2)) continue; G.tube('metal', P(a, h - 2, 0), P(b, h - 2, 0), 2.6, 2.6, 6, { tint: C.edge, vary: 0.2 }); box8(G, 'metal', P, a, b, 7, 10, -1, 1, I); const m = Math.round(w / n / (o.step ?? 14)); for (let j = 1; j < m; j++) { const u = lerp(a, b, j / m); const bb = night(o) && hash(u, x) > 0.93 ? 7 : 0; if (!bb) G.tube('metal', P(u, 9, 0), P(u, h - 4, 0), 1.05, 1.05, 4, D); else G.tube('metal', P(u, 9, 0), P(u + bb, h - 14, 5), 1.05, 1.05, 4, D); } }
  },
});
/** a flat ring on the ground: r0..r1 round (cx, cz) at height y, n parts */
function floorRing(G, mat, cx, cz, y, r0, r1, n, o = {}) { const { skip, ...q } = o; for (let i = 0; i < n; i++) { if (skip?.(i)) continue; const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, p = (e, r) => [cx + Math.cos(e) * r, y, cz + Math.sin(e) * r]; if (r0 < 0.1) G.tri(mat, p(a, r1), p(b, r1), [cx, y, cz], UP, { ...q, ua: SX, va: SZ, keep: true }); else G.quad4(mat, p(a, r1), p(b, r1), p(b, r0), p(a, r0), UP, { ...q, ua: SX, va: SZ, keep: true }); } }
/** a round plate cut from the middle of one plate of the floor's picture: no joints run through it */
function plateDisc(G, x, y, z, r, n, q) { const p = (a) => [x + Math.cos(a) * r, y, z + Math.sin(a) * r], t = (a) => [0.5 + Math.cos(a) * 0.112, 0.5 + Math.sin(a) * 0.112]; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; G.tri('ironfloor', p(a), p(b), [x, y, z], UP, { ...q, keep: true, uv: [t(a), t(b), [0.5, 0.5]] }); } }
/** the half sun lying on the ground, inlaid: r = the length of its rays; its line runs along x, the rays point away from the camera; tint / emis as given. sz squeezes it in depth */
export function groundSun(G, x, y, z, r, q, o = {}) {
  const m = 10, sz = o.sz ?? 1, p = (a, rr) => [x - Math.cos(a) * rr, y, z + Math.sin(a) * rr * sz], t = (a, b, c) => G.tri(o.mat ?? 'metal', a, b, c, UP, { ...q, keep: true });
  for (let i = 0; i < m; i++) t(p(i / m * 3.1416, r * 0.4), p((i + 1) / m * 3.1416, r * 0.4), [x, y, z]); for (let i = 0; i < 9; i++) { const a = 0.17 + i / 8 * 2.8, l = i % 2 ? 0.76 : 0.98; t(p(a - 0.085, r * 0.47), p(a + 0.085, r * 0.47), p(a, r * l)); }
  const h = r * 0.05; G.quad4(o.mat ?? 'metal', [x - r, y, z - h * 2.4], [x + r, y, z - h * 2.4], [x + r, y, z - h * 1.1], [x - r, y, z - h * 1.1], UP, { ...q, keep: true });
}
/** a gear lying in the plane (u, h) of the frame P: r out, teeth n, w0..w1 thick, spokes */
function gear(G, P, cu, ch, r, n, w0, w1, q, turnA = 0) {
  const e = (a, rr, w) => P(cu + Math.cos(a) * rr, ch + Math.sin(a) * rr, w), c = P(cu, ch, (w0 + w1) / 2);
  for (let i = 0; i < n * 2; i++) { const a = turnA + i / (n * 2) * 6.2832, b = turnA + (i + 1) / (n * 2) * 6.2832, R1 = i % 2 ? r : r * 0.86, k = 0.8 + 0.35 * Math.sin((a + b) / 2); face(G, 'metal', e(a, r * 0.66, w1), e(b, r * 0.66, w1), e(b, R1, w1), e(a, R1, w1), P(cu, ch, w0 - 10), { ...q, k }); face(G, 'metal', e(a, R1, w1), e(b, R1, w1), e(b, R1, w0), e(a, R1, w0), c, { ...q, k: k * 1.1 }); }
  for (let i = 0; i < 5; i++) { const a = turnA + i / 5 * 6.2832; bar(G, 'metal', e(a, r * 0.1, (w0 + w1) / 2), e(a, r * 0.7, (w0 + w1) / 2), (w1 - w0) * 0.7, r * 0.12, { ...q, ends: false }); }
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832, b = (i + 1) / 10 * 6.2832; face(G, 'metal', e(a, r * 0.2, w1 + 2), e(b, r * 0.2, w1 + 2), P(cu, ch, w1 + 4), P(cu, ch, w1 + 4), P(cu, ch, w0), { ...q, k: 1.2 }); }
}
Object.assign(PROPS, {
  /**
   * R3 샛문 - THE FALLING GATE, its house: two piers of soot stone with iron grooves, a lintel, the winch over it (two gears, a drum, chains to the gate). { w 170 (opening), h 176, d 46, winch: true }
   * The gate itself = `fallgate` (a row of `changing`, move 'slide'); what holds it up that night = `stoneseat`. Stands across the way: its front looks at the camera; a = 1.5708 turns it across a corridor
   */
  gatehouse(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), w = o.w ?? 170, h = o.h ?? 176, d = (o.d ?? 46) / 2, P = at(x, y, z, o.a ?? 0), S = { tint: [1.05 * C.stone[0], 1.03 * C.stone[1], 1.04 * C.stone[2]], vary: 0.2 }, I = { tint: C.iron, vary: 0.16 }, pw = 56;
    for (const s of [-1, 1]) { const a = s * w / 2, b = s * (w / 2 + pw), u0 = Math.min(a, b), u1 = Math.max(a, b); for (let j = 0; j < 4; j++) box8(G, 'sootstone', P, u0, u1, h * j / 4, h * (j + 1) / 4, -d, d, { ...S, faces: 'FLR' }); box8(G, 'sootstone', P, u0 - 7, u1 + 7, 0, 16, -d - 7, d + 7, { ...S, k: 1.1 }); box8(G, 'sootstone', P, u0 - 5, u1 + 5, h - 14, h, -d - 5, d + 5, { ...S, k: 1.15 });
      box8(G, 'metal', P, s * (w / 2 - 3) - 5, s * (w / 2 - 3) + 5, 0, h, -9, -5, I); box8(G, 'metal', P, s * (w / 2 - 3) - 5, s * (w / 2 - 3) + 5, 0, h, 5, 9, I); for (const hh of [40, 92, 144]) { box8(G, 'metal', P, u0 - 1.5, u1 + 1.5, hh, hh + 11, -d - 1.5, d + 1.8, I); rivets(G, P, u0 + 6, hh + 5.5, u1 - 6, hh + 5.5, d + 2.2, 4, 2.2, C.edge); } }
    const L = w / 2 + pw + 8, t = h + 44; box8(G, 'sootstone', P, -L, L, h, t, -d - 4, d + 4, { ...S, k: 1.05, faces: 'FLRTB' }); box8(G, 'metal', P, -L - 1, L + 1, h + 4, h + 12, -d - 5, d + 6, I); box8(G, 'metal', P, -L - 1, L + 1, t - 12, t - 4, -d - 5, d + 6, I); rivets(G, P, -L + 8, h + 8, L - 8, h + 8, d + 6.4, 14, 2.4, C.edge);
    { const q = 42, e = (s2, t2) => P((s2 - 0.5) * q, t - 42 + t2 * q - 1, d + 7); art(G, 'sun', e, unit(sub(P(0, 0, 1), P(0, 0, 0))), { tint: old ? [1.15, 1, 0.95] : [1.7, 1.6, 1.5], nu: 1, nv: 1 }); }   // the half sun cast in iron on the lintel
    if (o.winch !== false) { const yy = t + 46; for (const s of [-1, 1]) { bar(G, 'metal', P(s * 96, t, d - 4), P(s * 84, yy + 14, 0), 9, 11, I); bar(G, 'metal', P(s * 96, t, -d + 4), P(s * 84, yy + 14, 0), 9, 11, I); } { const a = P(-104, yy, 0), b = P(104, yy, 0); G.tube('metal', a, b, 5.5, 5.5, 8, I); const c1 = P(-62, yy, 0), c2 = P(62, yy, 0); G.tube('timber', c1, c2, 15, 15, 12, { tint: C.wood, vary: 0.2 }); for (let i = 0; i < 7; i++) { const u = -54 + i * 18; chainRing(G, P, u, yy, 17.5, C); } } gear(G, P, 88, yy, 40, 13, 6, 14, I, 0.1); gear(G, P, 138, yy - 22, 19, 7, 6, 14, { ...I, tint: C.rust }, 0.3); }
    shadow(G, x, y, z, (o.a ? d : w / 2 + pw) + 20, (o.a ? w / 2 + pw : d) + 14, 0.5);
  },
  /** THE FALLING GATE's leaf: thick bars that end in points, four flat bands, two chains going up. { w 160, h 176, chain 110 }. A row of `changing`: move 'slide', slide [0, -h + 6, 0] or [0, -120, 0], with y = how high it hangs at phase 0. R2's grates = { w: 120, h: 150, light: true } one after the other */
  fallgate(G, x, y, z, o = {}) {
    const C = pal(night(o)), w = o.w ?? 160, h = o.h ?? 176, P = at(x, y, z, o.a ?? 0), n = Math.max(4, Math.round(w / (o.light ? 24 : 27))), r = o.light ? 3 : 4.2, I = { tint: C.iron, vary: 0.2, keep: true }, B = { tint: C.dark.map((e) => e * 1.3), vary: 0.14, faces: 'FKLRT', keep: true };
    for (let i = 0; i < n; i++) { const u = -w / 2 + r + 2 + (w - 2 * r - 4) * i / (n - 1), t = hash(i, 3) > 0.7 ? C.rust : C.iron; box8(G, 'metal', P, u - r, u + r, 14, h, -r, r, { ...I, tint: t }); const tip = P(u, 0, 0); for (const [a, b, m] of [[[-r, r], [r, r], [0, 0.3, 1]], [[r, r], [r, -r], [1, 0.3, 0]], [[-r, -r], [-r, r], [-1, 0.3, 0]], [[r, -r], [-r, -r], [0, 0.3, -1]]]) { const p0 = P(u, 0, 0), p1 = P(u + m[0], m[1], m[2]); G.tri('metal', P(u + a[0], 14, a[1]), P(u + b[0], 14, b[1]), tip, unit(sub(p1, p0)), { ...I, tint: C.edge, k: 0.9 }); } }
    for (const f of o.light ? [0.2, 0.86] : [0.17, 0.42, 0.68, 0.93]) { const hh = 14 + (h - 14) * f; box8(G, 'metal', P, -w / 2, w / 2, hh - 5.5, hh + 5.5, -r - 2, r + 2, B); for (let i = 0; i < n; i++) { const u = -w / 2 + r + 2 + (w - 2 * r - 4) * i / (n - 1); for (const s of [1, -1]) { const N = unit(sub(P(0, 0, s), P(0, 0, 0))), U = unit(sub(P(s, 0, 0), P(0, 0, 0))); rivet(G, P(u, hh, s * (r + 2.2)), U, UP, [N[0] * 0.4, 0, N[2] * 0.4], 2.3, C.edge); } } }
    const cl = o.chain ?? 110; if (cl > 0) for (const s of [-1, 1]) { const a = P(s * w * 0.32, h - 4, 0); chainAlong(G, (t) => [a[0], a[1] + cl * t, a[2]], cl, { C, r: 2.4, live: true }); }
  },
  /** THE STONE SEAT that holds the gate up (1697): a block of the fort's pale stone, worn hollow where men sat, a half sun cut in its front. { w 74, h 42, d 44 } */
  stoneseat(G, x, y, z, o = {}) {
    const old = night(o), w = o.w ?? 74, h = o.h ?? 42, d = (o.d ?? 44) / 2, P = at(x, y, z, o.a ?? 0), mat = old ? 'fortburnt' : 'fortstone', T = old ? { tint: [0.78, 0.74, 0.76], vary: 0.2 } : { vary: 0.14, tint: [1.02, 1.0, 1.0] }, n = 6, in0 = P(0, h * 0.4, 0), top = (u) => h - 4 * (1 - (2 * u / w) ** 2) - 0.6;
    for (let i = 0; i < n; i++) { const a = -w / 2 + w * i / n, b = a + w / n; face(G, mat, P(a, 0, d), P(b, 0, d), P(b, top(b) - 3, d), P(a, top(a) - 3, d), in0, T); face(G, mat, P(a, top(a) - 3, d), P(b, top(b) - 3, d), P(b, top(b), d - 4), P(a, top(a), d - 4), in0, { ...T, k: 1.35 }); face(G, mat, P(a, top(a), d - 4), P(b, top(b), d - 4), P(b, top(b), -d), P(a, top(a), -d), in0, { ...T, k: 1.2 }); }
    for (const s of [-1, 1]) face(G, mat, P(s * w / 2, 0, -d), P(s * w / 2, 0, d), P(s * w / 2, top(w / 2), d), P(s * w / 2, top(w / 2), -d), in0, { ...T, k: 0.8 });
    const r = 14, q = (a, rr) => P(-Math.cos(a) * rr, 12 + Math.sin(a) * rr, d + 0.5), K = { tint: old ? [0.2, 0.18, 0.18] : [0.62, 0.55, 0.46], vary: 0, keep: true }, N = unit(sub(P(0, 0, 1), P(0, 0, 0))); if (N[2] < 0.6) { for (let i = 0; i < 6; i++) G.tri('white', q(i / 6 * 3.1416, r * 0.4), q((i + 1) / 6 * 3.1416, r * 0.4), P(0, 12, d + 0.5), N, K); for (let i = 0; i < 7; i++) { const a = 0.22 + i / 6 * 2.7; G.tri('white', q(a - 0.1, r * 0.5), q(a + 0.1, r * 0.5), q(a, r * (i % 2 ? 0.8 : 1.05)), N, K); } }
    shadow(G, x, y, z, w * 0.62, d * 1.4, 0.55);
  },
  /**
   * R4 저울방 - ONE SUN PLATE of the scales: a round brass-inlaid plate in an iron collar. { r 62 }. A row of `changing`: move 'none' (the mesh sinks by itself): phase 0 = it stands a hand's breadth (9) proud, phase 1 = level, its half sun and rim lit. `plate: false` = the collar only
   */
  sunplate(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), r = o.r ?? 62, ph = o.phase ?? 0, live = o.phase !== undefined, yy = y + 1.2 + 9 * (1 - ph), I = { tint: C.iron, vary: 0.18, keep: true };
    if (o.collar !== false) { floorRing(G, 'metal', x, z, y + 1, r + 2, r + 15, 28, { tint: C.dark, k: 1.2, vary: 0.2 }); floorRing(G, 'white', x, z, y + 0.6, r - 2, r + 3, 28, { tint: [0.02, 0.02, 0.025], vary: 0 }); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832, c = [x + Math.cos(a) * (r + 8.5), y + 1.5, z + Math.sin(a) * (r + 8.5)]; G.quad4('white', [c[0] - 2.6, c[1], c[2]], [c[0], c[1], c[2] - 2.2], [c[0] + 2.6, c[1], c[2]], [c[0], c[1], c[2] + 2.2], UP, { tint: C.edge, vary: 0, keep: true, mul: [[1, 1, 1], [0.5, 0.5, 0.5], [0.8, 0.8, 0.8], [1.3, 1.3, 1.3]] }); } }
    if (o.plate === false) return; const e = (c, k) => ph > 0 ? { emis: (p) => { const L = G.litAt(p[0], p[1], p[2]); return [0, 1, 2].map((i) => lerp(L[i] * C.brass[i] * k * 1.5, c[i], ph)); }, fog: 0.8 } : { tint: C.brass.map((v) => v * k * 1.5), vary: live ? 0 : 0.12 };
    const n = 28, p = (a, rr, hh) => [x + Math.cos(a) * rr, hh, z + Math.sin(a) * rr]; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; G.quad4('metal', p(a, r, y - 2), p(b, r, y - 2), p(b, r, yy), p(a, r, yy), [Math.cos(a), 0, Math.sin(a)], { ...I, k: 0.8 }); }
    plateDisc(G, x, yy, z, r * 0.88, n, { tint: old ? [0.8, 0.76, 0.78] : [1.05, 1.02, 1.0], vary: live ? 0 : 0.14 }); floorRing(G, 'metal', x, z, yy + 0.2, r * 0.88, r, n, { ...e([2.9, 1.9, 0.7], 0.9) }); groundSun(G, x, yy + 0.9, z - r * 0.24, r * 0.78, e([3.6, 2.5, 1.05], 1.05)); if (!live) shadow(G, x, y, z, r * 1.2, r * 1.05, 0.35);
  },
  /** R4's great thing: THE SCALES over the two plates: an iron column on the wall with a beam w long that leans to the heavier side, a chain from each end down to a ring in the floor behind its plate. { w 560, h 320, lean -1..1 (default 0.35 tonight) }. phase = lean from +0.35 to 0 (a row with move 'none') */
  greatscales(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), w = (o.w ?? 560) / 2, h = o.h ?? 320, lean = (o.lean ?? 0.35) * (1 - (o.phase ?? 0)), live = o.phase !== undefined, P = at(x, y, z), I = { tint: C.iron, vary: 0.18, keep: live }, B = { tint: C.brass, vary: 0.12, keep: live }, a = lean * 0.16, cs = Math.cos(a), sn = Math.sin(a), hb = h - 34, Q = (u, v, d) => P(u * cs - v * sn, hb + u * sn + v * cs, d);
    if (o.only !== 'beam') { box8(G, 'sootstone', P, -46, 46, 0, 26, 0, 58, { tint: C.stone, vary: 0.2, tk: 1.4 }); box8(G, 'sootstone', P, -34, 34, 26, 44, 0, 46, { tint: C.stone, vary: 0.2, tk: 1.4 }); for (const s of [-1, 1]) box8(G, 'metal', P, s * 17 - 6, s * 17 + 6, 44, hb + 10, 16, 32, I); for (let i = 0; i < 5; i++) { const a0 = 50 + i * (hb - 60) / 5, b0 = a0 + (hb - 60) / 5; bar(G, 'metal', P(-14, a0, 25), P(14, b0, 25), 5, 7, { ...I, ends: false }); bar(G, 'metal', P(14, a0, 21), P(-14, b0, 21), 5, 7, { ...I, ends: false, k: 0.7 }); box8(G, 'metal', P, -23, 23, b0 - 4, b0 + 4, 14, 34, I); } box8(G, 'metal', P, -28, 28, hb + 8, hb + 20, 12, 36, I);
      { const q = 58; art(G, 'sun', (s, t) => P((s - 0.5) * q, hb + 24 + t * q, 26), FWD, { tint: old ? [1.2, 1.05, 1] : [1.7, 1.6, 1.5] }); box8(G, 'metal', P, -q / 2 - 3, q / 2 + 3, hb + 20, hb + 26 + q, 18, 25, I); } }
    if (o.only === 'frame') return;
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { const f = i / 8, g = (i + 1) / 8, hh = (e) => 19 - 9 * e, A = s * w * f, D = s * w * g, up = (e) => 7 * Math.sin(e * 3.1416); face(G, 'metal', Q(A, -hh(f) + up(f), 38), Q(D, -hh(g) + up(g), 38), Q(D, hh(g) + up(g), 38), Q(A, hh(f) + up(f), 38), Q((A + D) / 2, 0, 30), I); face(G, 'metal', Q(A, hh(f) + up(f), 38), Q(D, hh(g) + up(g), 38), Q(D, hh(g) + up(g), 28), Q(A, hh(f) + up(f), 28), Q((A + D) / 2, 0, 30), { ...B, k: 1.5 }); if (i % 2 === 0) rivet(G, Q(A + s * 8, up(f), 38.4), SX, UP, [0, 0, -0.5], 2.6, C.edge); }
    { const n = 16; for (let i = 0; i < n; i++) { const e = i / n * 6.2832, f = (i + 1) / n * 6.2832, r = 22; face(G, 'metal', Q(Math.cos(e) * r, Math.sin(e) * r, 42), Q(Math.cos(f) * r, Math.sin(f) * r, 42), Q(Math.cos(f) * 9, Math.sin(f) * 9, 45), Q(Math.cos(e) * 9, Math.sin(e) * 9, 45), Q(0, 0, 30), { ...B, k: 0.8 + 0.3 * Math.sin(e) }); face(G, 'metal', Q(Math.cos(e) * 9, Math.sin(e) * 9, 45), Q(Math.cos(f) * 9, Math.sin(f) * 9, 45), Q(0, 0, 49), Q(0, 0, 49), Q(0, 0, 30), { ...B, k: 1.2 }); } bar(G, 'metal', Q(0, 10, 42), Q(0, 70, 42), 4, 6, B); }
    for (const s of [-1, 1]) { const e = Q(s * w, 0, 33), g = P(s * w, 5, 33), l = e[1] - 14 - g[1]; const r = 11; for (let i = 0; i < 8; i++) { const p = (k) => [e[0] + Math.cos(k / 8 * 6.2832) * r, e[1] - 10 + Math.sin(k / 8 * 6.2832) * r, e[2]]; G.tube('metal', p(i), p(i + 1), 2.8, 2.8, 5, B); } chainAlong(G, (t) => [lerp(e[0], g[0], t), e[1] - 18 - (l - 4) * t, e[2]], h - 74, { C, live }); if (o.only !== 'beam') { G.lathe('metal', g[0], g[2], [[16, y], [16, y + 4], [7, y + 8], [5, y + 14]], 12, I); } }
    if (o.only !== 'beam') shadow(G, x, y, z - 26, 58, 36, 0.5);
  },
});
/** three turns of a small chain round a drum: a ring of short bars (24 triangles) */
function chainRing(G, P, u, h, r, C) { const n = 10; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; if (Math.sin((a + b) / 2) < -0.9) continue; G.tube('metal', P(u + (i % 2) * 2, h + Math.cos(a) * r, Math.sin(a) * r), P(u + ((i + 1) % 2) * 2, h + Math.cos(b) * r, Math.sin(b) * r), 2.6, 2.6, 4, { tint: i % 2 ? C.edge : C.iron, vary: 0.1 }); } }
/** an iron pipe along points, r thick, with a flange at every bend and end */
function pipe(G, pts, r, q, C, o = {}) { for (let i = 0; i + 1 < pts.length; i++) G.tube('metal', pts[i], pts[i + 1], r, r, 8, q); for (const [i, p] of pts.entries()) { if (o.bare && (i === 0 || i === pts.length - 1)) continue; const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], t = unit(sub(b, a)); G.tube('metal', add(p, t, -2.4), add(p, t, 2.4), r * 1.45, r * 1.45, 8, { ...q, tint: C.edge }); } }
Object.assign(PROPS, {
  /**
   * R5 불길 회랑 - THE FIRE TUNNEL: ribs of iron every `step` along x, a back wall of riveted plates between them, in every bay one nozzle, over it the fan of soot it has burnt, a lamp above; a slot of glowing grate in the floor before the wall.
   * { w 960, h 300, step 240, d 330 (how far the ribs reach over the way), nozzles: true, lamps: true, low 34 (height of a nozzle's mouth) }. z = the wall's face. Returns nothing; nozzle i stands at x - w/2 + step * (i + 0.5): its mouth at y + low + 14, z - 34.
   */
  firetunnel(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), w = o.w ?? 960, h = o.h ?? 300, st = o.step ?? 240, n = Math.max(1, Math.round(w / st)), d = o.d ?? 330, P = at(x, y, z), I = { tint: C.iron, vary: 0.2 }, W = { tint: old ? [1.05, 1.0, 1.02] : [1.2, 1.12, 1.05], vary: 0.2 };
    for (let i = 0; i <= n; i++) {   // the ribs: a pillar of plates on the wall, a quarter arch over the way, flanges and rivets
      const u = -w / 2 + st * i, m = 7, R0 = 118, arc = (k) => { const a = k / m * 1.45; return [h - R0 + Math.sin(a) * R0, 26 + (1 - Math.cos(a)) * R0 * (d - 26) / R0 / 0.88]; };
      for (let j = 0; j < 3; j++) box8(G, 'ironwall', P, u - 16, u + 16, lerp(0, h - R0, j / 3), lerp(0, h - R0, (j + 1) / 3), 0, 26, { ...W, faces: 'FLR' }); box8(G, 'metal', P, u - 21, u + 21, 0, 12, 0, 32, { ...I, tk: 1.6 }); box8(G, 'metal', P, u - 20, u - 16, 12, h - R0, 20, 30, I); box8(G, 'metal', P, u + 16, u + 20, 12, h - R0, 20, 30, I); rivets(G, P, u - 9, 24, u - 9, h - R0 - 8, 26.4, 7, 2.6, C.edge); rivets(G, P, u + 9, 24, u + 9, h - R0 - 8, 26.4, 7, 2.6, C.edge);
      for (let k = 0; k < m; k++) { const [a0, b0] = arc(k), [a1, b1] = arc(k + 1), t = 26, in0 = P(u, (a0 + a1) / 2 + 13, (b0 + b1) / 2 - 8), q = (e, hh, ww) => P(u + e, hh, ww); face(G, 'metal', q(-14, a0, b0), q(14, a0, b0), q(14, a1, b1), q(-14, a1, b1), in0, { ...I, k: 1 - 0.06 * k, keep: true }); for (const s of [-1, 1]) face(G, 'ironwall', q(s * 14, a0, b0), q(s * 14, a1, b1), q(s * 14, a1 + t, b1 - 4), q(s * 14, a0 + t * 0.6, b0 - t), in0, { ...W, k: 0.8, keep: true, ua: SZ, va: SY }); }
    }
    for (let i = 0; i < n; i++) {
      const u0 = -w / 2 + st * i, u1 = u0 + st, u = (u0 + u1) / 2, sd = i * 3 + 1;
      for (let a = 0; a < 4; a++) for (let j = 0; j < 5; j++) face(G, 'ironwall', P(lerp(u0, u1, a / 4), h * j / 5, 2), P(lerp(u0, u1, (a + 1) / 4), h * j / 5, 2), P(lerp(u0, u1, (a + 1) / 4), h * (j + 1) / 5, 2), P(lerp(u0, u1, a / 4), h * (j + 1) / 5, 2), P(u, h / 2, -20), W);
      if (o.nozzles !== false) { sootFan(G, P, u, (o.low ?? 34) + 30, 58, 150, sd); PROPS.firenozzle(G, x + u, y, z, { ...o, phase: undefined }); }
      if (o.lamps !== false) PROPS.pipelamp(G, x + u, y, z, { ...o, y0: 176, phase: undefined, lit: o.lit });
      // a row of pipes high on the wall
      const py = h - 62; pipe(G, [P(u0 - 6, py, 16), P(u1 + 6, py, 16)], 6, I, C, { bare: true }); G.tube('metal', P(u0 - 6, py + 20, 12), P(u1 + 6, py + 20, 12), 3.6, 3.6, 6, { tint: C.copper, vary: 0.2 }); for (const e of [0.25, 0.75]) box8(G, 'metal', P, lerp(u0, u1, 0.1 + 0.8 * e) - 4, lerp(u0, u1, 0.1 + 0.8 * e) + 4, py - 12, py + 28, 0, 8, { ...I, tint: C.dark });
      // the grate before the nozzle: a slot in the floor, red below
      const g0 = 40, g1 = 78, gw = 74; G.quad4('white', P(u - gw, 0.7, g1), P(u + gw, 0.7, g1), P(u + gw, 0.7, g0), P(u - gw, 0.7, g0), UP, { emis: 1, tint: old ? [0.75, 0.1, 0.04] : [0.95, 0.4, 0.1], mul: [[0.35, 0.35, 0.35], [0.35, 0.35, 0.35], [1, 1, 1], [1, 1, 1]], fog: 0.6, keep: true }); for (let k = 0; k <= 14; k++) { const e = u - gw + k * 2 * gw / 14; G.quad4('metal', P(e - 2.6, 1.3, g1), P(e + 2.6, 1.3, g1), P(e + 2.6, 1.3, g0), P(e - 2.6, 1.3, g0), UP, { tint: C.iron, k: 0.8, keep: true, vary: 0.1 }); }
      for (const e of [g0, g1]) G.quad4('metal', P(u - gw - 4, 1.4, e + 3), P(u + gw + 4, 1.4, e + 3), P(u + gw + 4, 1.4, e - 3), P(u - gw - 4, 1.4, e - 3), UP, { tint: C.edge, k: 0.8, keep: true });
    }
  },
  /** ONE NOZZLE of the fire tunnel on a wall: a flared iron mouth on a bent pipe, a grille, ember light deep in it. { low 34, s 1 } its mouth looks at the way (-z), its middle at y + low + 14, z - 34 */
  firenozzle(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), s = o.s ?? 1, hh = (o.low ?? 34) + 14, P = at(x, y, z), I = { tint: C.iron, vary: 0.16 }, n = 14, ring = (r, w) => (a) => P(Math.cos(a) * r * s, hh + Math.sin(a) * r * s, w), L = [[22, 2], [13, 6], [12, 16], [15, 24], [22, 34], [24, 36], [20, 36], [12, 22]];
    for (let j = 0; j + 1 < L.length; j++) { const A = ring(...L[j]), B = ring(...L[j + 1]), inner = j >= 6; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, m = (a + b) / 2, c = inner ? P(Math.cos(m) * 40, hh + Math.sin(m) * 40, L[j][1]) : P(0, hh, L[j][1] - 6); if (inner) { const v = [A(a), A(b), B(b), B(a)]; face(G, 'white', ...v, c, { emis: 1, tint: old ? [1.1, 0.16, 0.05] : [1.5, 0.6, 0.16], mul: [0.22, 0.22, 1, 1].map((k) => [k, k, k]), fog: 0.4, keep: true }); } else face(G, 'metal', A(a), A(b), B(b), B(a), c, { ...I, tint: j === 5 ? C.edge : C.iron, k: 0.8 + 0.4 * Math.sin(m) }); } }
    { const v = []; for (let i = 0; i < n; i++) v.push(ring(12, 22)(i / n * 6.2832)); G.poly('white', v, FWD, { emis: 1, tint: old ? [1.5, 0.26, 0.07] : [2, 1.0, 0.3], fog: 0.4, keep: true }); } for (let i = -1; i <= 1; i++) { box8(G, 'metal', P, i * 8 * s - 1.5, i * 8 * s + 1.5, hh - 17 * s, hh + 17 * s, 31, 33.5, { tint: C.dark, faces: 'F' }); }
    G.lathe('metal', x, z - 6, [[26, y], [26, y + 5], [9, y + 9], [9, y + hh - 16]], 10, { ...I, sq: 0.6 }); glow(G, x, y + hh, z - 38, 22, old ? [0.5, 0.08, 0.03] : [0.7, 0.32, 0.1]); pool(G, x, y, z - 74, 84, old ? [0.5, 0.09, 0.03] : [0.62, 0.32, 0.1], 0.3);
  },
  /** A PIPE LAMP whose small flame lies flat before the gust (the players of the tunnel read it). { y0 176, lit true }. Its flame stands at (x, y + y0 + 12, z - 22). phase 0 = upright, 1 = pressed flat to the right */
  pipelamp(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), h = o.y0 ?? 176, I = { tint: C.copper, vary: 0.2 }, ph = o.phase ?? 0, live = o.phase !== undefined;
    if (o.only !== 'flame') { G.tube('metal', [x, y + h - 26, z - 2], [x, y + h - 6, z - 20], 3, 3, 6, I); G.lathe('metal', x, z - 22, [[3, y + h - 8], [7, y + h - 3], [9, y + h + 4], [9.6, y + h + 5], [7, y + h + 5]], 10, I); for (let i = 0; i < 4; i++) { const a = i / 4 * 6.2832 + 0.78; G.tube('metal', [x + Math.cos(a) * 8, y + h + 4, z - 22 + Math.sin(a) * 8], [x + Math.cos(a) * 7, y + h + 32, z - 22 + Math.sin(a) * 7], 0.8, 0.8, 4, { tint: C.iron }); } G.lathe('metal', x, z - 22, [[11, y + h + 31], [8, y + h + 36], [2, y + h + 40], [2, y + h + 45], [0, y + h + 46]], 10, I); }
    if (o.lit === false || o.only === 'frame') return; for (let i = 0; i < 2; i++) { const k = i ? 0.55 : 1; for (let j = 0; j < 5; j++) { const a = j / 5 * 6.2832, b = (j + 1) / 5 * 6.2832, r = 4.2 * k, tip = [x + 24 * ph * k, y + h + 7 + lerp(20, 5, ph) * k, z - 22 - i]; G.tri('white', [x + Math.cos(a) * r, y + h + 6, z - 22 - i + Math.sin(a) * r], [x + Math.cos(b) * r, y + h + 6, z - 22 - i + Math.sin(b) * r], tip, unit([Math.cos((a + b) / 2), 0.2, Math.sin((a + b) / 2)]), { emis: (p) => flameCol((p[1] - y - h - 6) / 24 + (i ? -0.2 : 0.1), false, 0.9), fog: 0.4, keep: true }); } }
    if (!live) glow(G, x, y + h + 14, z - 34, 26, [0.8, 0.42, 0.14]);
  },
  /** one jet of fire standing still in the air, as tonight's stopped flame at a nozzle: { w 190 (how far it reaches over the way), r 24 }, a row of glass tongues thrown from the mouth towards the camera and coming down to the floor; phase 1 = low, dying */
  stilljet(G, x, y, z, o = {}) {
    const len = o.w ?? 190, r = o.r ?? 24, n = 9; for (let i = 0; i < n; i++) { const t = i / (n - 1), a = Math.sin(t * 2.7) * 0.75 + 0.5; glassLeaf(G, x + Math.sin(i * 2.4) * r * a, y + 40 * (1 - t) ** 2, z - 42 - len * t, r * (0.42 + 0.35 * a) * lerp(1, 0.22, o.phase ?? 0), lerp(1, 0.05, o.phase ?? 0) * (34 + 44 * a * (0.7 + 0.5 * hash(4, i))), i * 2.3 + 1, { glass: o.glass ?? night(o), live: o.phase !== undefined, lean: Math.sin(i * 2.4) * 0.45, dim: 0.94 }); }
  },
  /**
   * R6 식힘방 - THE COOLING RACK: three long water troughs of soot stone in a row, over them an iron beam on posts with a pipe and three spouts; blades and a breastplate hang in the drip. { w 420, water: true, blades 9 }. Steam = anchors of kind 'steam' over the troughs
   * at (x + (i - 1) * w / 3, y + 40, z - 34). z = the back
   */
  coolrack(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), w = o.w ?? 420, P = at(x, y, z), S = { tint: C.stone.map((e) => e * 1.05), vary: 0.22 }, I = { tint: C.iron, vary: 0.16 }, tw = w / 3;
    for (let i = 0; i < 3; i++) { const u0 = -w / 2 + i * tw + 5, u1 = u0 + tw - 10, h = 38; box8(G, 'sootstone', P, u0, u1, 0, h, 58, 68, S); box8(G, 'sootstone', P, u0, u0 + 10, 0, h, 0, 58, S); box8(G, 'sootstone', P, u1 - 10, u1, 0, h, 0, 58, S); box8(G, 'sootstone', P, u0, u1, 0, h, 0, 8, S); box8(G, 'metal', P, u0 - 1, u1 + 1, h - 9, h - 4, 58, 69.4, { ...I, tint: C.copper }); 
      for (let a = 0; a < 5; a++) { const v0 = lerp(u0 + 10, u1 - 10, a / 5), v1 = lerp(u0 + 10, u1 - 10, (a + 1) / 5), wv = (u) => { const k = 0.7 + 0.5 * vnoise(u / 16, i * 3); return old ? [0.13 * k, 0.17 * k, 0.24 * k] : [0.24 * k, 0.32 * k, 0.4 * k]; }; G.quad4('white', P(v0, h - 8, 58), P(v1, h - 8, 58), P(v1, h - 8, 8), P(v0, h - 8, 8), UP, { emis: 1, tint: [1, 1, 1], mul: [wv(v0), wv(v1), wv(v1 + 40).map((e) => e * 1.9), wv(v0 + 40).map((e) => e * 1.9)], fog: 0.9, keep: true }); } }
    const ph = 172; for (const s of [-1, 0, 1]) { box8(G, 'timber', P, s * (w / 2 + 6) - 6, s * (w / 2 + 6) + 6, 0, ph, 26, 38, { tint: C.wood, vary: 0.24 }); if (s) bar(G, 'timber', P(s * (w / 2 + 2), ph - 40, 32), P(s * (w / 2 - 34), ph - 4, 32), 7, 7, { tint: C.wood }); } box8(G, 'timber', P, -w / 2 - 22, w / 2 + 22, ph, ph + 12, 24, 40, { tint: C.wood, vary: 0.24, faces: 'FLRTB' });
    pipe(G, [P(-w / 2 - 34, 30, 18), P(-w / 2 - 34, ph + 26, 18), P(w / 2 + 10, ph + 26, 18)], 6.5, { tint: C.copper, vary: 0.2 }, C); for (let i = 0; i < 3; i++) { const u = -w / 2 + (i + 0.5) * tw; pipe(G, [P(u, ph + 26, 18), P(u, ph + 20, 36), P(u, ph - 6, 40)], 4.4, { tint: C.copper, vary: 0.2 }, C, { bare: true }); G.lathe('metal', P(u, 0, 40)[0], z - 40, [[7, y + ph - 14], [5, y + ph - 6], [4.4, y + ph]], 10, { tint: C.edge }); if (o.water !== false) for (const e of [-1, 1]) G.quad4('white', P(u + e * 0.4 - 1, 31, 42), P(u + e * 0.4 + 1, 31, 42), P(u + 0.8, ph - 14, 40), P(u - 0.8, ph - 14, 40), FWD, { emis: 1, tint: old ? [0.3, 0.36, 0.44] : [0.6, 0.68, 0.76], fog: 0.8, keep: true }); G.lathe('metal', P(u + 15, 0, 40)[0], z - 22, [[8, y + ph + 32], [8, y + ph + 35], [0, y + ph + 36]], 8, { tint: C.rust }); }
    const nb = o.blades ?? 9; for (let i = 0; i < nb; i++) { const u = -w / 2 + 26 + (w - 52) * i / (nb - 1), l = 42 + 26 * hash(i, 5); if (Math.abs(((u + w / 2) / tw) % 1 - 0.5) < 0.12) continue; const b = ph - 6; G.tube('metal', P(u, ph, 34), P(u, b - 6, 36), 0.9, 0.9, 4, I); const heat = !old && i % 4 === 1; const T = heat ? { emis: 1, tint: [1.6, 0.42, 0.1], fog: 0.5 } : { tint: C.edge }; box8(G, 'metal', P, u - 5.5, u + 5.5, b - 14, b - 11, 34, 38, { tint: C.brass }); const t = P(u, b - 14 - l - 9, 36); for (const e of [-1, 1]) { G.quad4('metal', P(u, b - 14 - l, 38), P(u + e * 3.6, b - 14 - l, 36), P(u + e * 4.2, b - 14, 36), P(u, b - 14, 38), unit([e * 0.6, 0, -1]), { ...T, k: e < 0 ? 1.25 : 0.7, keep: true }); G.tri('metal', P(u, b - 14 - l, 38), P(u + e * 3.6, b - 14 - l, 36), t, unit([e * 0.6, 0, -1]), { ...T, k: e < 0 ? 1.25 : 0.7, keep: true }); } }
    shadow(G, x, y, z - 34, w * 0.54, 50, 0.5);
  },
  /** THE FORGE'S SHOP CORNER: a counter of old planks on two barrels, a shelf behind with bottles, helmets and a lantern, a cloth of the brotherhood. { w 210 } the keeper stands at z - 24, the counter's front at z - 78 */
  forgeshop(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), w = o.w ?? 210, P = at(x, y, z), W = { tint: C.wood, vary: 0.26 }, I = { tint: C.iron, vary: 0.14 };
    for (const h of [84, 132]) { box8(G, 'timber', P, -w / 2, w / 2, h, h + 5, 0, 24, W); for (const s of [-1, 0, 1]) bar(G, 'timber', P(s * (w / 2 - 14), h - 18, 1), P(s * (w / 2 - 14), h, 19), 5, 5, W); } box8(G, 'timber', P, -w / 2 - 6, -w / 2, 0, 170, 0, 26, W); box8(G, 'timber', P, w / 2, w / 2 + 6, 0, 170, 0, 26, W); box8(G, 'timber', P, -w / 2 - 12, w / 2 + 12, 170, 178, 0, 32, W);
    for (let i = 0; i < 6; i++) { const u = -w / 2 + 20 + i * 14, h = 12 + 9 * hash(i, 4), t = [[0.6, 0.16, 0.14], [0.2, 0.34, 0.5], [0.62, 0.42, 0.16], [0.24, 0.42, 0.26]][i % 4]; G.lathe('white', P(u, 0, 12)[0], z - 12, [[4.6, y + 137], [5, y + 137 + h * 0.6], [1.8, y + 137 + h * 0.8], [1.8, y + 137 + h], [2.4, y + 138 + h], [0, y + 138 + h]], 8, { tint: t, vary: 0.1, shade: (a, b, c, n) => 0.8 + 1.1 * Math.max(0, -0.7 * n[0] - 0.6 * n[2]) ** 6 }); }
    for (let i = 0; i < 3; i++) { const u = 18 + i * 30; G.lathe('metal', P(u, 0, 12)[0], z - 12, [[9, y + 137], [9.4, y + 146], [7.6, y + 153], [3.6, y + 157], [0, y + 158]], 12, { tint: i === 1 ? C.brass : C.edge, vary: 0.12 }); G.quad4('white', P(u - 6, 139.6, 20.6), P(u + 6, 139.6, 20.6), P(u + 6.4, 143, 21), P(u - 6.4, 143, 21), FWD, { tint: [0.05, 0.05, 0.06], keep: true }); }
    for (let i = 0; i < 5; i++) { const u = -w / 2 + 24 + i * 38, t = [C.copper, C.edge, [0.5, 0.34, 0.24], C.brass, C.iron][i]; G.lathe(i === 2 ? 'timber' : 'metal', P(u, 0, 12)[0], z - 12, [[8, y + 89], [9.5, y + 95], [7, y + 103], [8, y + 106]], 10, { tint: t, cap: 'white', capTint: [0.08, 0.07, 0.07] }); }
    // the counter with its cloth
    for (const s of [-1, 1]) { G.lathe('timber', P(s * (w / 2 - 26), 0, 60)[0], z - 60, [[16, y], [20, y + 16], [20, y + 28], [16, y + 44]], 14, W); for (const h of [8, 34]) G.lathe('metal', P(s * (w / 2 - 26), 0, 60)[0], z - 60, [[18.4, y + h], [19.4, y + h + 1.5], [18.6, y + h + 4]], 14, I); } for (let i = 0; i < 3; i++) box8(G, 'planks', P, -w / 2, w / 2, 44, 50, 43 + i * 12, 54.4 + i * 12, { vary: 0.3, tint: old ? [0.7, 0.62, 0.6] : [1.1, 1, 0.92] });
    for (let i = 0; i < 6; i++) { const u = -38 + i * 13, k = i % 2 ? 0.78 : 1.05, f = i / 6, T = old ? [0.42, 0.46, 0.54] : [1, 1, 1], uv = (a, b) => [lerp(ART.cloth[0], ART.cloth[2], a), lerp(ART.cloth[1], ART.cloth[3], b)]; const a = (i % 2) * 1.8, b = ((i + 1) % 2) * 1.8; G.quad4('forgeart', P(u, 50.7, 80), P(u + 13, 50.7, 80), P(u + 13, 50.7, 42), P(u, 50.7, 42), UP, { tint: T, k: 1.2, keep: true, uv: [uv(f, 0.4), uv(f + 0.16, 0.4), uv(f + 0.16, 0), uv(f, 0)] }); const e = old ? 6 * hash(i, 5) : 0; G.quad4('forgeart', P(u, 24 + e, 81 + a), P(u + 13, 24 + (old ? 6 * hash(i + 1, 5) : 0), 81 + b), P(u + 13, 50.7, 80.5), P(u, 50.7, 80.5), FWD, { tint: T, k, keep: true, uv: [uv(f, 0.8), uv(f + 0.16, 0.8), uv(f + 0.16, 0.4), uv(f, 0.4)] }); }
    G.lathe('metal', P(64, 0, 60)[0], z - 60, [[10, y + 50], [11, y + 54], [2, y + 55], [2, y + 64]], 12, { tint: C.brass }); box8(G, 'metal', P, -78, -52, 50, 52.4, 52, 72, { tint: C.edge }); PROPS.pipelamp(G, x + w / 2 - 20, y, z - 14, { ...o, y0: 176, phase: undefined }); shadow(G, x, y, z - 50, w * 0.56, 40, 0.5);
  },
});
/** a leaning tower of three faces (a half octagon) : F(i)(s 0..1, v 0..1) -> world, i = left, front, right */
const tower = (P, wb, wt, db, dt, h) => { const c = (v) => { const w = lerp(wb, wt, v) / 2, d = lerp(db, dt, v); return [[-w, 0], [-w * 0.56, d], [w * 0.56, d], [w, 0]]; }; return (i) => (s, v, lift = 0) => { const q = c(v), a = q[i], b = q[i + 1], e = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...e) || 1; return P(lerp(a[0], b[0], s) - e[1] / l * lift, v * h, lerp(a[1], b[1], s) + e[0] / l * lift); }; };
Object.assign(PROPS, {
  /**
   * R7 용광로의 닻 - THE GREAT FURNACE: a tower of soot stone bound with iron, leaning in as it goes up, a mouth 120 wide in its front with coals and the fire in it, two small stoke holes, the half sun over the arch, pipes of copper, a hood, a chimney; embers glow in its cracks.
   * { w 520, h 520, d 150, fire: true (false = the mouth without flames: an anchor or a changing `stillfire` stands at x, y + 40, z - d + 26), cracks: true }. z = the wall's face; its mouth's front = z - d. Glows are small; the light of the room = `light` rows at (x, 110, z - d - 60) and (x, 380, z - 200)
   */
  greatfurnace(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), w = o.w ?? 520, h = o.h ?? 520, d = o.d ?? 150, P = at(x, y, z), S = { tint: C.stone.map((e) => e * (old ? 1.02 : 1)), vary: 0.24 }, I = { tint: C.iron, vary: 0.18 }, F = tower(P, w, w * 0.62, d, d * 0.62, h), inside = P(0, h / 2, 0), hot = old ? [1.55, 0.26, 0.08] : [1.9, 0.8, 0.2];
    // plinth of two steps, broken before the mouth by the hearth's iron sill
    { const Q = tower(P, w + 56, w + 44, d + 26, d + 22, 24); for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) face(G, 'sootstone', Q(i)(k / 4, 0), Q(i)((k + 1) / 4, 0), Q(i)((k + 1) / 4, 1), Q(i)(k / 4, 1), inside, { ...S, k: 1.1 }); const a = [0, 1, 2, 3].map((i) => i < 3 ? Q(i)(0, 1) : Q(2)(1, 1)); G.quad4('sootstone', a[0], a[1], a[2], a[3], UP, { ...S, k: 1.6, ua: SX, va: SZ }); }
    // the two slanted faces
    for (const i of [0, 2]) for (let a = 0; a < 3; a++) for (let j = 0; j < 8; j++) face(G, 'sootstone', F(i)(a / 3, j / 8), F(i)((a + 1) / 3, j / 8), F(i)((a + 1) / 3, (j + 1) / 8), F(i)(a / 3, (j + 1) / 8), inside, S);
    // the front with its mouth: in the units of the frame, leaning with the tower
    const wf = w * 0.56 / 2, lean = (hh) => { const v = hh / h; return [lerp(w, w * 0.62, v) / w, lerp(d, d * 0.62, v)]; }, FP = (u, hh, lift = 0) => { const [k, dd] = lean(hh); return P(u * k, hh, dd + lift); }, aw = 124, hs = 86, hf = 34;
    pierced(G, 'sootstone', FP, -wf, wf, 0, h, aw, hf, hs, inside, S);
    voussoirs(G, 'sootstone', (u, hh, ww) => FP(u, hh, ww), aw, hs, aw / 2 + 30, -4, 11, 13, { ...S, tint: S.tint.map((e) => e * 1.18) }); for (const s of [-1, 1]) for (let j = 0; j < 2; j++) box8(G, 'sootstone', FP, s > 0 ? aw / 2 : -aw / 2 - 26, s > 0 ? aw / 2 + 26 : -aw / 2, lerp(hf, hs, j / 2) + 0.7, lerp(hf, hs, (j + 1) / 2) - 0.7, -4, 10, { ...S, tint: S.tint.map((e) => e * (1.1 + 0.1 * j)) });
    // inside the mouth: walls glowing brighter towards the bottom, a bed of coals, the fire
    { const dd = 88, em = (k) => ({ emis: 1, tint: hot, fog: 0.4, keep: true, mul: k.map((e) => [e, e * e * 0.7 + e * 0.3, e * e]) }), m = 10, arc = (i) => { const a = i / m * 3.1416; return [-Math.cos(a) * aw / 2, hs + Math.sin(a) * aw / 2]; }; for (let i = 0; i < m; i++) { const [a, b] = arc(i), [c, e] = arc(i + 1); G.quad4('sootstone', FP(a, b, 0), FP(c, e, 0), FP(c, e, -dd), FP(a, b, -dd), FWD, em([0.2, 0.2, 0.7, 0.7])); G.quad4('sootstone', FP(a, b, -dd), FP(c, e, -dd), FP(c, hf, -dd), FP(a, hf, -dd), FWD, em([0.7, 0.7, 1.7, 1.7])); }
      for (const s of [-1, 1]) G.quad4('sootstone', FP(s * aw / 2, hf, 0), FP(s * aw / 2, hs, 0), FP(s * aw / 2, hs, -dd), FP(s * aw / 2, hf, -dd), [-s, 0, -0.2], em([0.7, 0.24, 0.8, 1.6])); G.quad4('white', FP(-aw / 2, hf, 4), FP(aw / 2, hf, 4), FP(aw / 2, hf, -dd), FP(-aw / 2, hf, -dd), UP, em([0.5, 0.5, 1.1, 1.1]));
      const c = FP(0, hf, -34); coals(G, c[0], c[1], c[2], aw * 0.92, 60, 22, 1, 7, 26); if (o.fire !== false) { stillFlames(G, c[0], c[1] + 12, c[2] + 6, aw * 0.8, 84, 7, 5, { glass: old }); stillFlames(G, c[0] + 4, c[1] + 10, c[2] - 14, aw * 0.6, 40, 5, 11, { glass: old, dim: 1.15 }); } glow(G, x, y + hs, z - d - 14, 58, old ? [0.55, 0.09, 0.04] : [0.75, 0.36, 0.11]); pool(G, x, y, z - d - 62, 190, old ? [0.6, 0.1, 0.04] : [0.75, 0.38, 0.12], 0.42); }
    { box8(G, 'metal', (u, a, b) => P(u, a, b), -aw / 2 - 14, aw / 2 + 14, 24, hf + 1, d - 14, d + 30, { ...I, tk: 1.5 }); rivets(G, P, -aw / 2 - 6, 29, aw / 2 + 6, 29, d + 30.5, 9, 2.6, C.edge); for (const s of [-1, 1]) { const c = P(s * (aw / 2 + 2), 0, d + 20); G.lathe('metal', c[0], c[2], [[6, y + hf], [6, y + hf + 3], [2.4, y + hf + 6], [2.4, y + hf + 24], [5, y + hf + 27], [0, y + hf + 34]], 8, { ...I, tint: C.brass }); } }   // the sill and its two firedogs
    // iron bands round the tower, a rivet every 34
    for (const hh of [196, 300, 404, 492]) for (let i = 0; i < 3; i++) { const v0 = hh / h, v1 = (hh + 17) / h, f = F(i), q = (s, v, l) => f(s, v, -l), sg = f(0.5, v0, 1)[2] < f(0.5, v0, 0)[2] ? 1 : -1, L = (s, v, l) => f(s, v, sg * l); face(G, 'metal', L(0, v0, 5), L(1, v0, 5), L(1, v1, 5), L(0, v1, 5), inside, I); face(G, 'metal', L(0, v1, 5), L(1, v1, 5), L(1, v1, 0), L(0, v1, 0), P(0, hh - 60, 0), { ...I, k: 1.6 }); face(G, 'white', L(0, v0 - 0.008, 0.6), L(1, v0 - 0.008, 0.6), L(1, v0, 5), L(0, v0, 5), inside, { tint: [0.05, 0.045, 0.05], keep: true }); const n = i === 1 ? 8 : 5, a = L(0, v0, 5), b = L(1, v0, 5), U = unit(sub(b, a)), N = unit(sub(L(0.5, v0, 6), L(0.5, v0, 5))); if (N[2] < 0.55) for (let k = 0; k < n; k++) rivet(G, L((k + 0.5) / n, (v0 + v1) / 2, 5.4), U, UP, [N[0] * 0.5, 0, N[2] * 0.5], 3.2, C.edge); }
    // the half sun over the arch, two stoke holes with doors
    { const q = 92, hh = hs + aw / 2 + 22; art(G, 'sun', (s, t) => FP((s - 0.5) * q, hh + t * q, 6.5), FWD, { nu: 2, nv: 2, tint: old ? [1.25, 1.05, 0.98] : [1.8, 1.65, 1.5] }); box8(G, 'metal', FP, -q / 2 - 4, q / 2 + 4, hh - 4, hh + q + 4, 0, 5.5, I); }
    for (const i of [0, 2]) { const f = F(i), sg = f(0.5, 0.1, 1)[2] < f(0.5, 0.1, 0)[2] ? 1 : -1, L = (s, hh, l) => f(s, hh / h, sg * l), s0 = i ? 0.32 : 0.36, s1 = s0 + 0.32; face(G, 'white', L(s0, 60, 1), L(s1, 60, 1), L(s1, 104, 1), L(s0, 104, 1), inside, { emis: 1, tint: hot, mul: [1.1, 1.1, 0.5, 0.5].map((k) => [k, k * k, k * k]), fog: 0.4, keep: true }); for (let k = 0; k < 5; k++) { const s = lerp(s0, s1, (k + 0.5) / 5); face(G, 'metal', L(s - 0.012, 60, 3), L(s + 0.012, 60, 3), L(s + 0.012, 104, 3), L(s - 0.012, 104, 3), inside, { tint: C.dark }); } for (const [a, b, c, e] of [[s0 - 0.05, s1 + 0.05, 52, 60], [s0 - 0.05, s1 + 0.05, 104, 113], [s0 - 0.05, s0, 60, 104], [s1, s1 + 0.05, 60, 104]]) face(G, 'metal', L(a, c, 4), L(b, c, 4), L(b, e, 4), L(a, e, 4), inside, I); }
    // copper pipes climbing its shoulders, a hood over the mouth's smoke
    for (const s of [-1, 1]) { pipe(G, [P(s * (w / 2 + 12), 0, 26), P(s * (w / 2 + 12), 236, 26), P(s * (w / 2 - 18), 268, 40), P(s * (w * 0.385), 470, 40), P(s * (w * 0.385), h + 70, 40)], 9, { tint: C.copper, vary: 0.24 }, C); pipe(G, [P(s * (w / 2 + 38), 0, 14), P(s * (w / 2 + 38), h + 70, 14)], 6, { tint: C.iron, vary: 0.24 }, C); const c = P(s * (w / 2 + 12), 128, 37); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832, b = (i + 1) / 8 * 6.2832; G.tube('metal', [c[0] + Math.cos(a) * 13, c[1] + Math.sin(a) * 13, c[2]], [c[0] + Math.cos(b) * 13, c[1] + Math.sin(b) * 13, c[2]], 2, 2, 4, { tint: C.rust }); } G.tube('metal', add(c, [-12, 0, 0]), add(c, [12, 0, 0]), 1.6, 1.6, 4, { tint: C.rust }); G.tube('metal', add(c, [0, -12, 0]), add(c, [0, 12, 0]), 1.6, 1.6, 4, { tint: C.rust }); }
    { const Q = tower((u, hh, ww) => P(u, h + hh, ww), w * 0.7, w * 0.44, d * 0.72, d * 0.42, 92); for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) face(G, 'metal', Q(i)(k / 2, 0), Q(i)((k + 1) / 2, 0), Q(i)((k + 1) / 2, 1), Q(i)(k / 2, 1), P(0, h + 40, 0), { ...I, tint: C.copper }); }
    // embers in its cracks (they breathe by the glow over them)
    if (o.cracks !== false) for (const [u, hh, a, n] of [[-96, 170, 1.9, 6], [100, 190, 1.1, 7], [-60, 330, 0.7, 5], [70, 420, 2.3, 5], [-110, 60, 2.2, 3], [112, 70, 0.8, 3]]) vein(G, FP, crooked(u, hh, a, n * 2, 10, Math.round(u + hh)), 1.9, 0.9, { k: old ? 0.9 : 0.45 });
    shadow(G, x, y, z - d * 0.6, w * 0.6, d * 0.9, 0.5);
  },
  /**
   * THE GREAT BELLOWS: two pear-shaped boards of oak with a lung of leather between them, 190 long, on an iron trestle, its nozzle to the furnace, its lever over it with a chain. { side 1 (the nozzle looks to +x) | -1, open 0..1 (default 0.7) }.
   * As a row of `changing` (move 'none') phase 0 = open, 1 = pressed; `only: 'lung'` = the moving half, `only: 'frame'` = the rest
   */
  greatbellows(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), s = o.side ?? 1, op = o.phase !== undefined ? 1 - o.phase : o.open ?? 0.7, W = { tint: C.wood, vary: 0.26, keep: true }, I = { tint: C.iron, vary: 0.16, keep: true }, H = 62, P = (u, h, w) => [x + s * u, y + h, z - w], L = 190, m = 12;
    const out = []; for (let i = 0; i <= m; i++) { const a = i / m * 3.1416; out.push([-L * 0.5 + 34 - Math.sin(a) * 34 * 1, Math.cos(a) * 52]); } out.push([L * 0.32, -9]); out.push([L * 0.32, 9]); const top = (u) => H + 8 + (84 * op + 10) * (L * 0.36 - u) / (L * 0.86), N = out.length;
    if (o.only !== 'frame') {
      const cT = [-10, 0], cap = (hf, up, mat, q) => { for (let i = 0; i < N; i++) { const a = out[i], b = out[(i + 1) % N]; G.tri(mat, P(a[0], hf(a[0]), a[1]), P(b[0], hf(b[0]), b[1]), P(cT[0], hf(cT[0]), cT[1]), up ? unit([-s * 0.35 * op, 1, 0]) : [0, -1, 0], { ...q, ua: SX, va: SZ }); } };
      cap((u) => top(u) + 5, true, 'planks', { ...W, k: 1.25 }); for (let i = 0; i < N; i++) { const a = out[i], b = out[(i + 1) % N], c = P(cT[0], top(cT[0]), 0); face(G, 'timber', P(a[0], top(a[0]), a[1]), P(b[0], top(b[0]), b[1]), P(b[0], top(b[0]) + 5, b[1]), P(a[0], top(a[0]) + 5, a[1]), c, W); }
      const F = 6; for (let i = 0; i < N; i++) for (let k = 0; k < F; k++) { const a = out[i], b = out[(i + 1) % N], r = (q, kk) => { const g = kk % 2 ? 1.07 : 0.9, hh = lerp(H + 7, top(q[0]), kk / F); return P(cT[0] + (q[0] - cT[0]) * g, hh, q[1] * g); }; face(G, 'cloth', r(a, k), r(b, k), r(b, k + 1), r(a, k + 1), P(cT[0], H + 20, 0), { tint: C.leather.map((e) => e * 1.6), k: k % 2 ? 1.25 : 0.62, vary: 0.2, keep: true }); }   // the folds of the leather
      for (const e of [-26, 0, 26]) bar(G, 'metal', P(-L * 0.5 + 8 + Math.abs(e) * 0.2, top(-L * 0.5 + 8) + 6.4, e), P(L * 0.24, top(L * 0.24) + 6.4, e * 0.3), 6, 2, I); for (let i = 0; i < 5; i++) { const u = -L * 0.44 + i * 24; for (const e of [-26, 0, 26]) rivet(G, P(u, top(u) + 8, e * (1 - i * 0.12)), SX, SZ, [0, 0.5, 0], 2.2, C.edge); }
      const ring = P(-L * 0.42, top(-L * 0.42) + 6, 0); G.tube('metal', ring, [ring[0], y + 214 - 26 * (1 - op), ring[2]], 1.8, 1.8, 4, I); bar(G, 'timber', P(-L * 0.42 - 16, 218 - 27 * (1 - op), 0), P(L * 0.36, 206 + 16 * (1 - op), 0), 9, 12, W); }
    if (o.only === 'lung') return;
    { const q = { ...W, keep: false }; for (let i = 0; i < N; i++) { const a = out[i], b = out[(i + 1) % N], c = P(-10, H, 0); face(G, 'timber', P(a[0], H, a[1]), P(b[0], H, b[1]), P(b[0], H + 7, b[1]), P(a[0], H + 7, a[1]), c, q); } }
    for (const u of [-L * 0.36, L * 0.16]) { for (const e of [-1, 1]) bar(G, 'metal', P(u, 0, e * 46), P(u, H, e * 30), 7, 7, { ...I, keep: false }); bar(G, 'metal', P(u, H - 4, -42), P(u, H - 4, 42), 8, 8, { ...I, keep: false }); bar(G, 'metal', P(u, 18, -40), P(u, 18, 40), 5, 5, { ...I, keep: false }); } bar(G, 'metal', P(-L * 0.36, 18, 36), P(L * 0.16, 18, 36), 5, 5, { ...I, keep: false });
    G.tube('metal', P(L * 0.3, H + 8, 0), P(L * 0.62, H + 4, 0), 11, 6.5, 10, { ...I, tint: C.copper, keep: false }); G.tube('metal', P(L * 0.6, H + 4, 0), P(L * 0.66, H + 4, 0), 9, 9, 10, { ...I, tint: C.edge, keep: false });
    { const e = P(L * 0.1, 0, -40), f = P(L * 0.1, 0, 40); for (const [q] of [[e], [f]]) bar(G, 'timber', q, [q[0], y + 214, q[2]], 9, 9, { ...W, keep: false }); bar(G, 'timber', [e[0], y + 214, e[2]], [f[0], y + 214, f[2]], 9, 9, { ...W, keep: false }); } shadow(G, x, y, z, L * 0.52, 58, 0.55);
  },
  /**
   * THE BELL FRAME above the fire: two iron lattice towers w apart, a riveted beam between them, braces, the yoke in its middle with its hanger. { w 560, h 430 }. The bell itself = the kit's `anchorbell` { only: 'bell' } as a changing part (move 'ring'), at
   * y = o.h - 172 - 26, pivot 157; half-molten slag drips from the yoke tonight
   */
  bellframe(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), w = (o.w ?? 560) / 2, h = o.h ?? 430, P = at(x, y, z), I = { tint: C.iron, vary: 0.2 }, D = { tint: C.dark.map((e) => e * 1.25), vary: 0.16, ends: false }, t = 17;
    for (const s of [-1, 1]) { const u = s * w, lean = (hh) => s * 26 * (1 - hh / h), n = 7; for (const a of [-1, 1]) for (const b of [-1, 1]) bar(G, 'metal', P(u + a * t + lean(0), 0, b * t), P(u + a * t * 0.7, h, b * t * 0.7), 7.5, 7.5, I); for (let i = 0; i < n; i++) { const h0 = 14 + (h - 20) * i / n, h1 = 14 + (h - 20) * (i + 1) / n, k0 = 1 - 0.3 * h0 / h, k1 = 1 - 0.3 * h1 / h, L0 = lean(h0), L1 = lean(h1), f = i % 2 ? 1 : -1; bar(G, 'metal', P(u - f * t * k0 + L0, h0, t * k0), P(u + f * t * k1 + L1, h1, t * k1), 3.6, 5.5, I); bar(G, 'metal', P(u + f * t * k0 + L0, h0, t * k0 - 1.5), P(u - f * t * k1 + L1, h1, t * k1 - 1.5), 3.6, 5.5, D); bar(G, 'metal', P(u + s * -t * k0 + L0, h0, -t * k0), P(u + s * -t * k1 + L1, h1, t * k1), 3.6, 5, D); box8(G, 'metal', P, u - t * k1 - 5 + L1, u + t * k1 + 5 + L1, h1 - 3.5, h1 + 3.5, -t * k1 - 5, t * k1 + 5, { ...I, faces: 'FLR' }); }
      box8(G, 'sootstone', P, u + lean(0) - 34, u + lean(0) + 34, 0, 16, -32, 32, { tint: C.stone, vary: 0.2, tk: 1.5 }); rivets(G, P, u + lean(0) - 24, 22, u + lean(0) + 24, 22, t + 5, 4, 2.4, C.edge); shadow(G, P(u + lean(0), 0, 0)[0], y, z, 44, 34, 0.5); bar(G, 'metal', P(s * (w - 12), h - 96, 0), P(s * (w - 104), h - 4, 0), 10, 13, I); }
    // the beam: an I of plates with stiffeners and rivets
    box8(G, 'metal', P, -w - 34, w + 34, h - 4, h + 5, -17, 17, { ...I, faces: 'FLRTB' }); box8(G, 'metal', P, -w - 34, w + 34, h + 33, h + 42, -17, 17, { ...I, faces: 'FLRTB' }); const seg = 8; for (let i = 0; i < seg; i++) box8(G, 'ironwall', P, lerp(-w - 28, w + 28, i / seg), lerp(-w - 28, w + 28, (i + 1) / seg), h + 5, h + 33, -5, 5, { faces: 'F', vary: 0.2, tint: old ? [1.05, 1, 1.02] : [1.3, 1.25, 1.2] }); for (let i = 0; i <= seg; i++) { const u = lerp(-w - 28, w + 28, i / seg); box8(G, 'metal', P, u - 3, u + 3, h + 5, h + 33, 4, 14, I); } rivets(G, P, -w - 24, h + 0.5, w + 24, h + 0.5, 17.4, 20, 2.2, C.edge); rivets(G, P, -w - 24, h + 37.5, w + 24, h + 37.5, 17.4, 20, 2.2, C.edge);
    // the yoke that carries the bell
    for (const s of [-1, 1]) { bar(G, 'metal', P(s * 30, h, 0), P(s * 30, h - 44, 0), 9, 13, I); bar(G, 'metal', P(s * 30, h - 40, 0), P(s * 8, h - 52, 0), 8, 11, { ...I, tint: C.brass }); } bar(G, 'metal', P(-40, h - 41, 0), P(40, h - 41, 0), 11, 9, { ...I, tint: C.brass });
    if (o.chains !== false) for (const s of [-1, 1]) chainAlong(G, (t2) => P(s * (w - 60), h - 6 - (o.drop ?? 130) * t2, -6), o.drop ?? 130, { C });
    if (old) for (let i = 0; i < 5; i++) { const u = -26 + i * 13, l = 8 + 16 * hash(i, 9); G.lathe('white', P(u, 0, 8)[0], z - 8, [[0, y + h - 46 - l], [1.7, y + h - 44 - l], [1.2, y + h - 46]], 6, { emis: (p) => [1.3 * sm(h - 40, h - 70, p[1] - y) + 0.1, 0.2 * sm(h - 40, h - 70, p[1] - y) + 0.05, 0.06], fog: 0.5 }); }
  },
  /**
   * THE ROUND IRON FLOOR of the great hall (it lies flat, walk over it): plates in three rings, seams, rivets, the half sun inlaid in its middle; tonight a dull ember light stands in the seams (never bright: red on the ground is the language of blows). { r 330, sun: true, seams 0..1 (default 1 tonight, 0.25 in 1697) }. x, z = its middle
   */
  ironround(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), r = o.r ?? 330, k = o.seams ?? (old ? 1 : 0.25), yy = y + 0.7, base = old ? [0.84, 0.79, 0.8] : [0.74, 0.71, 0.68], rings = [[0.185, 0.425, 8, 4], [0.435, 0.685, 16, 2], [0.695, 0.94, 24, 2]], hot = old ? [0.5, 0.075, 0.03] : [0.8, 0.32, 0.09];
    floorRing(G, 'white', x, z, yy, 0, r * 0.97, 48, { emis: (p) => { const e = k * (0.25 + 0.75 * vnoise(p[0] / 46, p[2] / 46)); return hot.map((h) => h * e + 0.02); }, fog: 0.8 });   // the light under the plates: seen only in the seams
    for (const [ri, [a, b, n, m]] of rings.entries()) for (let i = 0; i < n; i++) {   // every segment is one plate of the picture, bent round: its worn rim and its four rivets go with it
      const g = 1.5 / (r * b), g0 = 1.5 / (r * a), t0 = i / n * 6.2832, t1 = (i + 1) / n * 6.2832, c = Math.floor(hash(i, ri + 3) * 9), cu = (c % 3) / 3, cv = Math.floor(c / 3) / 3, q = { tint: base.map((e) => e * (0.84 + 0.34 * hash(i, ri * 7 + 2))), vary: 0.1, keep: true }, p = (t, rr) => [x + Math.cos(t) * rr, yy + 0.6, z + Math.sin(t) * rr];
      for (let j = 0; j < m; j++) { const e = j / m, f = (j + 1) / m, U = (k) => cu + (0.018 + 0.964 * k) / 3, V = (k) => cv + (0.018 + 0.964 * k) / 3; G.quad4('ironfloor', p(lerp(t0 + g, t1 - g, e), r * b), p(lerp(t0 + g, t1 - g, f), r * b), p(lerp(t0 + g0, t1 - g0, f), r * a), p(lerp(t0 + g0, t1 - g0, e), r * a), UP, { ...q, uv: [[U(e), V(0)], [U(f), V(0)], [U(f), V(1)], [U(e), V(1)]] }); }
    }
    plateDisc(G, x, yy + 0.6, z, r * 0.18, 24, { tint: base, vary: 0.1 });
    floorRing(G, 'metal', x, z, yy + 0.8, r * 0.94, r, 48, { tint: C.iron, vary: 0.24 }); if (o.sun !== false) groundSun(G, x, yy + 1.1, z - r * 0.05, r * 0.165, { tint: C.brass, vary: 0.2, k: old ? 1.5 : 1.8 });
  },
  /** A PILLAR of the hall (Gareth's charge ends against it): an iron-bound column of soot stone. { r 30, h 380, broken: false | height at which it is broken } solid 34 */
  forgepillar(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), r = o.r ?? 30, h = o.broken || (o.h ?? 380), P = at(x, y, z), S = { tint: C.stone.map((e) => e * 1.05), vary: 0.22 }, I = { tint: C.iron, vary: 0.18 }; box8(G, 'sootstone', P, -r - 14, r + 14, 0, 18, -r - 14, r + 14, { ...S, tk: 1.5 }); const pr = []; for (let i = 0; i <= 7; i++) pr.push([r * (1 + 0.06 * Math.sin(i / 7 * 3.14)), y + 18 + (h - 18) * i / 7]); G.lathe('sootstone', x, z, pr, 12, S);
    for (const f of o.broken ? [0.2, 0.62] : [0.12, 0.42, 0.72]) { const hh = y + 18 + (h - 18) * f; G.lathe('metal', x, z, [[r * 1.06, hh], [r * 1.12, hh + 1], [r * 1.12, hh + 15], [r * 1.04, hh + 16]], 12, I); for (let i = 0; i < 7; i++) { const a = -0.2 - i * 0.46, c = [x + Math.cos(a) * r * 1.13, hh + 8, z + Math.sin(a) * r * 1.13]; rivet(G, c, [-Math.sin(a), 0, Math.cos(a)], UP, [Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4], 2.6, C.edge); } }
    if (o.broken) { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.2832, b = (i + 1) / 9 * 6.2832, e = (k) => 10 + 22 * hash(k % 9, 3); G.tri('sootstone', [x + Math.cos(a) * r, y + h - 2, z + Math.sin(a) * r], [x + Math.cos(b) * r, y + h - 2, z + Math.sin(b) * r], [x + Math.cos((a + b) / 2) * r * 0.55, y + h + e(i), z + Math.sin((a + b) / 2) * r * 0.55], unit([Math.cos((a + b) / 2), 0.6, Math.sin((a + b) / 2)]), { ...S, k: 1.2 }); } } else { box8(G, 'sootstone', P, -r - 10, r + 10, h, h + 16, -r - 10, r + 10, { ...S, faces: 'FLRT' }); }
    if (o.hook !== false && !o.broken) { G.tube('metal', P(0, 214, r), P(0, 214, r + 16), 2.6, 2.6, 6, I); hookAt(G, x, y + 216, z - r - 14, 34, C); } shadow(G, x, y, z, r * 1.7, r * 1.4, 0.6);
  },
});
/** soot burnt on a wall over a mouth: a dark fan, soft at its rim (u, h0 = its root, r = half its width, len up) */
function sootFan(G, P, u, h0, r, len, sd) { const n = 9, w = 2.7, pt = (i, f) => { const t = i / n - 0.5, j = 0.86 + 0.28 * hash(i, sd); return P(u + t * 2 * r * (0.42 + 0.8 * f), h0 + len * f * j * (1 - 1.1 * t * t), w); }, N = unit(sub(P(0, 0, 1), P(0, 0, 0))); for (let i = 0; i < n; i++) for (const [f0, f1, a, b] of [[0, 0.4, 0.22, 0.4], [0.4, 0.78, 0.4, 0.78]]) { const e = (q) => 1 - (1 - q) * Math.max(0, 1 - Math.abs((i + 0.5) / n - 0.5) * 1.5); G.quad4('ironwall', pt(i, f0), pt(i + 1, f0), pt(i + 1, f1), pt(i, f1), N, { mul: [e(a), e(a), e(b), e(b)].map((k) => [k, k * 0.97, k * 0.97]), keep: true, vary: 0.2, ua: SX, va: SY }); } }
