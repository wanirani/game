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
export const pal = (old) => old ? { iron: [0.92, 0.86, 0.88], edge: [1.4, 1.28, 1.24], dark: [0.44, 0.41, 0.43], rust: [1.0, 0.62, 0.46], brass: [0.92, 0.66, 0.34], copper: [0.72, 0.46, 0.36], stone: [0.92, 0.9, 0.94], wood: [0.5, 0.44, 0.44], leather: [0.24, 0.17, 0.15] }
  : { iron: [0.86, 0.87, 0.96], edge: [1.4, 1.4, 1.46], dark: [0.42, 0.42, 0.48], rust: [0.9, 0.8, 0.78], brass: [1.5, 1.08, 0.5], copper: [1.6, 0.9, 0.55], stone: [1.18, 1.1, 1.04], wood: [1.0, 0.82, 0.66], leather: [0.5, 0.31, 0.21] };
/** pieces of the picture pack k_forgeart (512 x 1024; the same numbers as RECT in tools/v2/envkit_iron_tex.py) -> [u0, v0, u1, v1] */
const R = (x0, y0, x1, y1) => [(x0 + 1) / 512, (y0 + 1) / 1024, (x1 - 1) / 512, (y1 - 1) / 1024];
export const ART = { banner: R(8, 8, 248, 748), sun: R(8, 764, 256, 1012), cloth: R(264, 700, 504, 1012), name: [0, 1, 2, 3, 4, 5, 6].map((i) => R(264, 8 + i * 97, 504, 96 + i * 97)) };

// ---------- how things are written ----------
/** a local frame: P(u, h, w) -> world; a = 0: u to the right, w towards the camera (-z); a turns it round the upright */
export const at = (x, y, z, a = 0) => { const c = Math.cos(a), s = Math.sin(a); return (u, h, w = 0) => [x + c * u + s * w, y + h, z + s * u - c * w]; };
/** four corners (a b c d going round) that look away from `inside` */
export function face(G, mat, a, b, c, d, inside, o = {}) { let n = unit(cross(sub(c, a), sub(d, b))); const m = [(a[0] + c[0]) / 2 - inside[0], (a[1] + c[1]) / 2 - inside[1], (a[2] + c[2]) / 2 - inside[2]]; if (dot(n, m) < 0) n = [-n[0], -n[1], -n[2]]; G.quad4(mat, a, b, c, d, n, o); }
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
/** one rivet: two triangles, its upper half lit. p = its middle, U / V = right and up along the plate, n = out of it */
export function rivet(G, p, U, V, n, r, tint, o = {}) { const q = (i, j) => [p[0] + U[0] * i * r + V[0] * j * r + n[0], p[1] + U[1] * i * r + V[1] * j * r + n[1], p[2] + U[2] * i * r + V[2] * j * r + n[2]]; G.quad4('white', q(0, -1), q(1, 0), q(0, 1), q(-1, 0), n, { tint, vary: 0, keep: true, mul: [[0.42, 0.42, 0.42], [0.8, 0.8, 0.8], [1.7, 1.7, 1.7], [1.15, 1.15, 1.15]], ...o }); }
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
export const flameCol = (f, glass, k = 1) => { const S = glass ? [[1.75, 0.62, 0.16], [1.45, 0.2, 0.07], [0.95, 0.07, 0.06], [0.42, 0.02, 0.05]] : [[2, 1.6, 0.8], [2, 1.05, 0.32], [1.7, 0.5, 0.12], [0.9, 0.16, 0.06]], q = Math.max(0, Math.min(2.999, f * 3)), i = q | 0, c = mix(S[i], S[i + 1], q - i); return [c[0] * k, c[1] * k, c[2] * k]; };
/** one flame standing like glass: a bent spindle of m sides cut in facets (no soft edge, no movement): m x 7 triangles */
export function glassLeaf(G, x, y, z, r, h, seed, o = {}) {
  const m = o.sides ?? 5, glass = o.glass !== false, L = [[0.55, 0], [1, 0.16], [0.78, 0.42], [0.36, 0.72], [0, 1]], bx = (hash(seed, 3) - 0.5) * 0.9 + (o.lean ?? 0), bz = (hash(3, seed) - 0.5) * 0.5, tw = (hash(seed, 9) - 0.5) * 1.6, dim = o.dim ?? 1;
  const p = (j, i) => { const [q, f] = L[j], a = (i / m) * 6.2832 + tw * f + seed, b = f * f * h; return [x + bx * b * 0.55 + Math.cos(a) * r * q + Math.sin(f * 5 + seed) * r * 0.22, y + f * h, z + bz * b * 0.4 + Math.sin(a) * r * q * 0.7]; };
  for (let j = 0; j < 4; j++) for (let i = 0; i < m; i++) {
    const am = ((i + 0.5) / m) * 6.2832 + tw * L[j][1] + seed, n = [Math.cos(am), 0.15, Math.sin(am)]; if (!o.live && n[2] > 0.55) continue;
    const k = dim * (0.62 + 0.62 * Math.max(0, -0.55 * n[0] - 0.6 * n[2]) + 0.24 * hash(i * 3 + j, seed)), q = { emis: (v) => flameCol((v[1] - y) / h, glass, k), fog: 0.35, keep: true, vary: 0 };   // every facet has its own light: it reads as cut red glass, not as a glow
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
  for (let i = n - 1; i >= 0; i--) { const a = i * 2.39996 + seed, t = Math.sqrt((i + 0.4) / n), sn = Math.sin(a); if (sn > 0.72 && t > 0.6) continue; const ex = x + Math.cos(a) * w * 0.46 * t, ez = z + sn * d * 0.46 * t, s = Math.sqrt(w * d / n) * (0.42 + 0.3 * hash(i, seed)), g = hash(i + 3, seed) * hot; lump(G, ex, y + hgt * (1 - t ** 1.7) * 0.93 + s * 0.2, ez, s, i + seed * 3, hot > 0 && g > 0.22 ? { emis: 1, tint: [0.3 + 1.0 * g, 0.05 + 0.5 * g * g, 0.03 + 0.1 * g * g], fog: 0.4 } : { tint: hash(seed, i) > 0.6 ? [0.3, 0.29, 0.34] : [0.2, 0.19, 0.225], vary: 0.2 }); }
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
    for (let i = 0; i < 7; i++) { const a = -0.3 - i * 0.42, e = w * (0.52 + 0.1 * hash(i, sd)), s = 2.4 + 2.6 * hash(sd, i); lump(G, x + Math.cos(a) * e, y + s * 0.5, z + Math.sin(a) * e * d / w, s, i, { tint: [0.24, 0.23, 0.27], vary: 0.2 }); }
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
    const inside = P(0, h / 2, 4), st = (a, b, c2, e2, k = 1) => face(G, 'sootstone', P(...a), P(...b), P(...c2), P(...e2), inside, { ...S, k }); for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) { const u0 = lerp(-w / 2, w / 2, i / 4), u1 = lerp(-w / 2, w / 2, (i + 1) / 4), a = lerp(30, h, j / 5), b = lerp(30, h, (j + 1) / 5); st([u0, a, d], [u1, a, d], [u1, b, d], [u0, b, d]); }
    for (const s of [-1, 1]) st([s * w / 2, 30, 0], [s * w / 2, 30, d], [s * w / 2, h, d], [s * w / 2, h, 0], 0.7); const T = h + 44; for (const s of [-1, 1]) { st([s * w / 2, h, d], [0, h, d], [0, T, d], [s * w * 0.2, h + 34, d]); st([s * w / 2, h, d], [s * w / 2, h, 0], [s * w * 0.2, h + 34, 0], [s * w * 0.2, h + 34, d], 1.4); st([s * w * 0.2, h + 34, d], [s * w * 0.2, h + 34, 0], [0, T, 0], [0, T, d], 1.7); }
    // iron: two uprights, cross straps, their rivets, the half sun over the names
    for (const s of [-1, 1]) { box8(G, 'metal', P, s * w / 2 - (s > 0 ? 9 : 3), s * w / 2 + (s > 0 ? 3 : 9), 30, h + 4, -1, d + 5, { ...I, tk: 1.8 }); rivets(G, P, s * (w / 2 - 3), 40, s * (w / 2 - 3), h - 6, d + 5.4, 9, 2.4, C.edge); G.lathe('metal', P(s * (w / 2 - 3), 0, d / 2)[0], z - d / 2, [[7, y + h + 4], [8.5, y + h + 9], [4, y + h + 14], [6, y + h + 20], [0, y + h + 30]], 8, I); }
    box8(G, 'metal', P, -w / 2 + 9, w / 2 - 9, h - 7, h + 1, d - 1, d + 5, I); box8(G, 'metal', P, -w / 2 + 9, w / 2 - 9, 32, 40, d - 1, d + 5, I); rivets(G, P, -w / 2 + 16, h - 3, w / 2 - 16, h - 3, d + 5.4, 8, 1.9, C.edge);
    { const sx = 0, sy = h + 4, r = 34; const B = { tint: C.brass, vary: 0.1 }; for (let i = 0; i < 8; i++) { const a = i / 8 * 3.1416, b = (i + 1) / 8 * 3.1416; G.tri('metal', P(sx, sy, d + 5), P(sx - Math.cos(a) * 13, sy + Math.sin(a) * 13, d + 2), P(sx - Math.cos(b) * 13, sy + Math.sin(b) * 13, d + 2), unit([-Math.cos((a + b) / 2) * 0.5, Math.sin((a + b) / 2) * 0.5, -1]), { ...B, k: 0.75 + 0.6 * Math.sin((a + b) / 2), keep: true }); } for (let i = 0; i < 7; i++) { const a = 0.22 + i / 6 * 2.7, l = i % 2 ? r * 0.8 : r, q = (rr, t, ww) => P(sx - Math.cos(a + t) * rr, sy + Math.sin(a + t) * rr, ww); G.tri('metal', q(15, -0.1, d + 1.5), q(16, 0, d + 4.5), q(l, 0, d + 1.5), unit([-0.4, 0.4, -1]), { ...B, k: 1.25, keep: true }); G.tri('metal', q(16, 0, d + 4.5), q(15, 0.1, d + 1.5), q(l, 0, d + 1.5), unit([0.4, 0.1, -1]), { ...B, k: 0.7, keep: true }); } }
    // the seven plates in one column of seven: a row is 26 high; the smallest name is read at the Fold's size
    const pw = w * 0.4, ph = pw * 88 / 240, gap = (h - 46 - 4 * ph) / 4, cell = [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2], [0.5, 3]];
    for (const [i, [cx, cy]] of cell.entries()) { const u = (cx - 0.5) * (pw + 10), v = h - 14 - gap * 0.5 - cy * (ph + gap) - ph / 2, tilt = o.missing?.includes(i) ? 0.3 : (old ? (hash(i, 8) - 0.5) * 0.05 : 0), cs = Math.cos(tilt), sn = Math.sin(tilt), q = (a, b, ww) => P(u + a * cs - b * sn, v + a * sn + b * cs, ww);
      face(G, 'metal', q(-pw / 2 - 2, -ph / 2 - 2.4, d + 0.6), q(pw / 2 + 2, -ph / 2 - 2.4, d + 0.6), q(pw / 2 + 2, ph / 2 + 2, d + 0.6), q(-pw / 2 - 2, ph / 2 + 2, d + 0.6), P(0, v, 0), { tint: C.dark, k: 0.5 }); const lit = i === 6 ? 1.3 : 1.12;
      art(G, ART.name[i], (s, t) => q((s - 0.5) * pw, (t - 0.5) * ph, d + 2.8), FWD, { nu: 3, nv: 1, tint: old ? [lit * 0.98, lit * 0.94, lit] : [1.3, 1.3, 1.34], shade: (s) => 0.86 + 0.34 * Math.max(0, 1 - Math.abs(s - 0.35) * 2.4) }); face(G, 'metal', q(-pw / 2, ph / 2, d + 2.8), q(pw / 2, ph / 2, d + 2.8), q(pw / 2, ph / 2, d), q(-pw / 2, ph / 2, d), P(0, v, 0), { tint: C.edge, k: 1.5 }); }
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
   * { w 620, d 420, dep 300, rail: 'near' | 'round' (default), anvil: true }. The floor of the area must be left out there (a blocker over the pit); the section's camera looks down: pitch 34..38 degrees.
   * The anvil stands at (x + o.ax, y - dep, z + d * 0.6): Gareth's place is 60 in front of it.
   */
  deepgallery(G, x, y, z, o = {}) {
    const old = night(o), C = pal(old), w = o.w ?? 620, d = o.d ?? 420, dep = o.dep ?? 300, x0 = x - w / 2, x1 = x + w / 2, z1 = z + d, yb = y - dep, ax = x + (o.ax ?? 0), az = z + d * 0.6, H = old ? [1.0, 0.3, 0.14] : [1.1, 0.62, 0.28];
    const lit = (p, k = 1) => { const r2 = ((p[0] - ax) ** 2 + (p[2] - az - 60) ** 2) / 52000 + ((p[1] - yb) / dep) ** 2 * 1.6, e = k * (0.08 + 1.15 / (1 + 2.6 * r2)); return [H[0] * e + 0.05, H[1] * e + 0.04, H[2] * e + 0.05]; }, E = (mat, a, b, c, e, n, k, t) => { const m = [a, b, c, e].map((p) => { const q = lit(p, k); return [q[0] * t[0], q[1] * t[1], q[2] * t[2]]; }); G.quad4(mat, a, b, c, e, n, { emis: 1, tint: [1, 1, 1], mul: m, keep: true, fog: 0.25, ua: n[1] ? SX : unit(sub(b, a)), va: n[1] ? SZ : SY }); }, B = 8;   // the light of the deep is written into the corners: brighter towards the forge, dark under the rim
    for (let i = 0; i < 10; i++) for (let j = 0; j < B; j++) { const a = lerp(x0, x1, i / 10), b = lerp(x0, x1, (i + 1) / 10); const c = lerp(z, z1, j / B), e = lerp(z, z1, (j + 1) / B); E('ironfloor', [a, yb, c], [b, yb, c], [b, yb, e], [a, yb, e], UP, 1.1, [1, 1, 1]); const h0 = lerp(yb, y, j / B), h1 = lerp(yb, y, (j + 1) / B); E('sootstone', [a, h0, z1], [b, h0, z1], [b, h1, z1], [a, h1, z1], FWD, 1.25, [1.05, 1, 1]); }
    for (let i = 0; i < 6; i++) for (let j = 0; j < B; j++) { const c = lerp(z, z1, i / 6), e = lerp(z, z1, (i + 1) / 6), h0 = lerp(yb, y, j / B), h1 = lerp(yb, y, (j + 1) / B); E('sootstone', [x0, h0, c], [x0, h0, e], [x0, h1, e], [x0, h1, c], EAST, 1, [0.9, 0.86, 0.86]); E('sootstone', [x1, h0, e], [x1, h0, c], [x1, h1, c], [x1, h1, e], WEST, 1, [0.9, 0.86, 0.86]); }
    // down there: a furnace mouth in the far wall, the anvil, a trough, coal, a chain over it
    const F = at(ax, yb, z1 - 1), hot = old ? [1.5, 0.22, 0.07] : [2, 1.0, 0.3]; for (let i = 0; i < 8; i++) { const a = i / 8 * 3.1416, b = (i + 1) / 8 * 3.1416, r = 44; G.quad4('white', F(-Math.cos(a) * r, 0, 1), F(-Math.cos(b) * r, 0, 1), F(-Math.cos(b) * r, 34 + Math.sin(b) * r, 1), F(-Math.cos(a) * r, 34 + Math.sin(a) * r, 1), FWD, { emis: 1, tint: hot, mul: [1.1, 1.1, 0.34, 0.34].map((k) => [k, k * 0.8, k * 0.7]), keep: true, fog: 0.3 }); }
    voussoirs(G, 'sootstone', F, 88, 34, 62, 0, 14, 9, { emis: (p) => lit(p, 1.5), fog: 0.25, keep: true }); for (const s of [-1, 1]) box8(G, 'sootstone', F, s > 0 ? 44 : -62, s > 0 ? 62 : -44, 0, 34, 0, 14, { emis: (p) => lit(p, 1.4), fog: 0.25 }); stillFlames(G, ax, yb + 2, z1 - 8, 70, 52, 5, 4, { glass: old });
    if (o.anvil !== false) { const q = { emis: (p) => lit(p, 1.7), fog: 0.2, keep: true }, A = at(ax, yb, az); box8(G, 'metal', A, -26, 26, 0, 30, -20, 20, q); box8(G, 'metal', A, -16, 16, 30, 42, -10, 10, q); box8(G, 'metal', A, -30, 28, 42, 58, -14, 14, q); face(G, 'metal', A(-30, 58, 14), A(-30, 44, 8), A(-66, 56, 0), A(-66, 57, 0), A(-40, 46, -6), q); face(G, 'metal', A(-30, 58, 14), A(-66, 57, 0), A(-66, 57, 0), A(-30, 58, -14), A(-40, 40, 0), q); bar(G, 'white', A(-14, 61, 0), A(24, 61, 2), 7, 5, { emis: 1, tint: old ? [1.8, 0.5, 0.14] : [2, 1.5, 0.7], fog: 0.2 }); }
    chainAlong(G, (t) => [ax + 120, y - 20 - (dep - 90) * t, z + d * 0.74], dep - 90, { C: { ...C, iron: C.iron.map((e, i) => e * [1.3, 0.7, 0.6][i]) } });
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
