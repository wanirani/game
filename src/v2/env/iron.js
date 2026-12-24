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
export const pal = (old) => old ? { iron: [0.56, 0.52, 0.53], edge: [0.86, 0.78, 0.76], dark: [0.26, 0.24, 0.26], rust: [0.82, 0.44, 0.28], brass: [0.92, 0.66, 0.34], copper: [0.72, 0.46, 0.36], stone: [0.92, 0.9, 0.94], wood: [0.5, 0.44, 0.44], leather: [0.24, 0.17, 0.15] }
  : { iron: [0.6, 0.6, 0.66], edge: [1.02, 1.0, 1.02], dark: [0.28, 0.28, 0.32], rust: [0.7, 0.6, 0.56], brass: [1.5, 1.08, 0.5], copper: [1.6, 0.9, 0.55], stone: [1.18, 1.1, 1.04], wood: [1.0, 0.82, 0.66], leather: [0.5, 0.31, 0.21] };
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
/** a bed of coals, w x d, hgt high in the middle; hot 0 (dead) .. 1 */
export function coals(G, x, y, z, w, d, hgt, hot, seed = 1, n = 18) {
  G.lathe('coalbed', x, z, [[w / 2, y], [w * 0.36, y + hgt * 0.62], [w * 0.16, y + hgt * 0.92], [0, y + hgt]], 10, hot > 0 ? { sq: d / w, emis: (p) => { const k = 0.3 + 0.7 * vnoise(p[0] / 14, p[2] / 11); return [1.5 * hot * k + 0.12, 0.4 * hot * k * k + 0.05, 0.1 * hot * k * k + 0.05]; }, fog: 0.5, keep: true } : { sq: d / w, vary: 0.4 });
  for (let i = 0; i < n; i++) { const a = i * 2.4 + seed, t = Math.sqrt((i + 0.5) / n), ex = x + Math.cos(a) * w * 0.47 * t, ez = z + Math.sin(a) * d * 0.47 * t, ey = y + hgt * (1 - t * t) + 0.4, s = (w / 26) * (0.7 + 0.8 * hash(i, seed)), g = hash(i + 3, seed) * hot, q = hot > 0 && g > 0.25 ? { emis: 1, tint: [0.5 + 1.4 * g, 0.12 + 0.85 * g * g, 0.05 + 0.24 * g * g], fog: 0.4 } : { tint: hash(seed, i) > 0.5 ? [0.2, 0.19, 0.22] : [0.1, 0.095, 0.11], vary: 0.2 };
    const T = [ex + s * 0.1, ey + s * 0.85, ez], A = [ex - s, ey - s * 0.3, ez - s * 0.2], B = [ex + s * 0.1, ey - s * 0.4, ez - s * 0.9], C = [ex + s, ey - s * 0.3, ez]; G.tri('white', A, B, T, unit([-0.7, 0.45, -0.55]), { ...q, keep: true }); G.tri('white', B, C, T, unit([0.6, 0.5, -0.6]), { ...q, keep: true, k: 0.62 }); }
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
    link(G, c, t, s, L, W, r, { keep: o.live, vary: 0.2, uo: hash(i, 2), vo: hash(2, i), ...(h > 0.02 ? { emis: mix(C.dark, [1.9, 0.7 + 0.8 * h * h, 0.16 + 0.6 * h * h], h).reduce((m, e, j) => (m.tint[j] = e, m), { tint: [0, 0, 0] }).tint && 1, tint: mix(C.dark, [1.9, 0.62 + 0.8 * h * h, 0.16 + 0.6 * h * h], h), fog: 0.6 } : { tint: rust ? C.rust : C.iron, k: 0.95 }) });
  }
  return n;
}
/** a hook of a hand's thickness hanging from (x, y, z), s = its height */
export function hookAt(G, x, y, z, s, C, live = false) {
  const q = { tint: C.iron, vary: 0.2, keep: live }, p = (a, r) => [x + Math.cos(a) * r, y - s * 0.62 + Math.sin(a) * r, z]; let a = [x, y, z], w = s * 0.075;
  G.lathe('metal', x, z, [[w * 1.2, y - s * 0.12], [w * 2, y - s * 0.07], [w * 1.2, y]], 8, { tint: C.edge, vary: 0.1, keep: live });
  const N = 9, r = s * 0.27; for (let i = 0; i <= N; i++) { const t = 1.9 - i / N * 4.5, b = i === 0 ? [x - s * 0.02, y - s * 0.3, z] : p(t, r), ww = s * (0.075 + 0.03 * Math.sin(i / N * 3.14)) * (i === N ? 0.25 : 1); G.tube('metal', a, b, w, ww, 6, q); a = b; w = ww; }
}
