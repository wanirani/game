// v2 char3d - CLOTH THAT LIES ON SOMEBODY, AND THE SMALL THINGS THAT GO FROM HAND TO HAND (MEND 2, PEOPLE). docs/v2/ANIM_LIBRARY.md 16
//   blanket(cr, a3, clip, where)   a wool blanket over the lap and legs of who sits there: a real sheet of cloth is let fall once over the body as this clip holds it (over her own skinned points, the bench, the
//                                  floor) and what comes to rest is the mesh. Under a load, about 15 ms; one mesh a clip and place, kept. It lies still: the clip under it may only breathe.
//   thing(cr, name)                'bread' | 'key' | 'slip': a small mesh (m, upright, its middle where the hand holds it) for a page of a talk on which it goes from hand to hand
//   HANDED                         which page of which talk: { talk: { page: { id, way, L?, R?, both? } } }; ways(a3, way) makes the clip of that gesture (upper body only, the legs stand as they stood)
// Drawn with the body's own light (people.js). Nothing is allocated per frame.
import { overIdle } from './clips2.js';

const CACHE = new WeakMap(), of = (cr) => { let m = CACHE.get(cr); if (m === undefined) CACHE.set(cr, m = new Map()); return m; };

/** every point of the body where the pose puts it (model space, m) */
export function skinned(a3) {
  const J = a3.rig.jm, out = []; for (const p of a3.asset.model.prims) { const n = p.pos.length / 3, A = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const x = p.pos[i * 3], y = p.pos[i * 3 + 1], z = p.pos[i * 3 + 2]; let X = 0, Y = 0, Z = 0, W = 0; for (let k = 0; k < 4; k++) { const w = p.weights[i * 4 + k]; if (w === 0) continue; const j = p.joints[i * 4 + k] * 12; W += w; X += w * (J[j] * x + J[j + 1] * y + J[j + 2] * z + J[j + 3]); Y += w * (J[j + 4] * x + J[j + 5] * y + J[j + 6] * z + J[j + 7]); Z += w * (J[j + 8] * x + J[j + 9] * y + J[j + 10] * z + J[j + 11]); } A[i * 3] = X / W; A[i * 3 + 1] = Y / W; A[i * 3 + 2] = Z / W; } out.push(A); }
  return out;
}

/**
 * where (m): bench = top of the seat, front = where the seat ends before her (z), chin = where the upper edge lies (y), wide, long, side = how far it is pulled to her left
 * -> { pos (n*3), nu, nv }: the sheet at rest
 */
export function drape(pts, where) {
  const C = 0.02, NX = 80, NY = 90, NZ = 80, X0 = -0.8, Z0 = -0.6, E = 0.021, top = where.chin + 0.03;
  const D = new Float32Array(NX * NY).fill(-9), H = new Float32Array(NX * NZ).fill(-9), SL = new Float32Array(NY * NZ).fill(-9), SR = new Float32Array(NY * NZ).fill(9);
  for (const A of pts) for (let i = 0; i < A.length; i += 3) {   // three shadows of the body: from before, from above, from the sides, each a cell wider than the points
    const x = A[i], y = A[i + 1], z = A[i + 2]; if (y > top) continue; const a = Math.floor((x - X0) / C), b = Math.floor(y / C), c = Math.floor((z - Z0) / C); if (a < 1 || a > NX - 2 || b < 0 || b > NY - 2 || c < 1 || c > NZ - 2) continue;
    for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) { const bb = b + v < 0 ? 0 : b + v; let q = (a + u) * NY + bb; if (z > D[q]) D[q] = z; q = (a + u) * NZ + c + v; if (y > H[q]) H[q] = y; q = bb * NZ + c + u; if (x > SL[q]) SL[q] = x; if (x < SR[q]) SR[q] = x; }
  }
  const nu = 27, nv = 27, n = nu * nv, W = where.wide, L = where.long, du = W / (nu - 1), dv = L / (nv - 1), P = new Float32Array(n * 3), Q = new Float32Array(n * 3), pin = new Uint8Array(n), id = (u, v) => v * nu + u;
  const front = (x, y) => { const a = Math.floor((x - X0) / C), b = Math.floor(y / C); return D[Math.max(0, Math.min(NX - 1, a)) * NY + b]; }, zc = Math.max(front(0, where.chin), front(0.06, where.chin), front(-0.06, where.chin)) + E;
  for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const i = id(u, v) * 3, x = (u / (nu - 1) - 0.5) * W * 0.76, s = v * dv; P[i] = x * (v === 0 ? 0.86 : 1) + (where.side ?? 0) * (s / L); P[i + 1] = where.chin - 0.05 * s + 0.02 * Math.sin(u * 1.15 + v * 0.12) * Math.min(1, v / 6); P[i + 2] = zc + 0.02 + 0.97 * s - Math.max(0, Math.abs(x) - 0.13) * 0.55; if (v === 0 && Math.abs(x) < 0.15) { pin[id(u, v)] = 1; P[i] = x * 0.9; P[i + 1] = where.chin - 1.2 * x * x; P[i + 2] = Math.max(front(x * 0.9, where.chin), zc - 0.05) + E; } }
  Q.set(P); const links = [], add = (a, b, k) => { links.push(a, b, k); };
  for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { if (u + 1 < nu) add(id(u, v), id(u + 1, v), du); if (v + 1 < nv) add(id(u, v), id(u, v + 1), dv); if (u + 1 < nu && v + 1 < nv) { const d = Math.hypot(du, dv); add(id(u, v), id(u + 1, v + 1), d); add(id(u + 1, v), id(u, v + 1), d); } if (u + 2 < nu) add(id(u, v), id(u + 2, v), -2 * du); if (v + 2 < nv) add(id(u, v), id(u, v + 2), -2 * dv); }
  const bench = where.bench + E, zf = where.front + E;
  for (let t = 0; t < 230; t++) {
    const damp = t < 170 ? 0.965 : 0.8; for (let i = 0; i < n; i++) { if (pin[i]) continue; for (let c = 0; c < 3; c++) { const k = i * 3 + c, d = Math.max(-0.02, Math.min(0.02, P[k] - Q[k])) * damp; Q[k] = P[k]; P[k] += d - (c === 1 ? 0.0011 : 0); } }
    for (let it = 0; it < 7; it++) {
      for (let l = 0; l < links.length; l += 3) { const a = links[l], b = links[l + 1], i = a * 3, j = b * 3; let r = links[l + 2], s = 1; if (r < 0) { r = -r * 0.985; s = 0.16; } const x = P[j] - P[i], y = P[j + 1] - P[i + 1], z = P[j + 2] - P[i + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6; if (s < 1 && d > r) continue; const pa = pin[a], pb = pin[b]; if (pa && pb) continue; const e = (d - r) / d * s, wa = pa ? 0 : pb ? 1 : 0.5, wb = pb ? 0 : pa ? 1 : 0.5; P[i] += x * e * wa; P[i + 1] += y * e * wa; P[i + 2] += z * e * wa; P[j] -= x * e * wb; P[j + 1] -= y * e * wb; P[j + 2] -= z * e * wb; }
      for (let i = 0; i < n; i++) {
        if (pin[i]) continue; const k = i * 3, x = P[k], y = P[k + 1], z = P[k + 2]; let hit = false;
        if (z < zf && y < bench) { if (bench - y < zf - z) P[k + 1] = bench; else P[k + 2] = zf; hit = true; }
        if (P[k + 1] < E) { P[k + 1] = E; hit = true; }
        const a = Math.floor((x - X0) / C), b = Math.floor(y / C), c = Math.floor((z - Z0) / C); if (a >= 0 && a < NX && b >= 0 && b < NY && c >= 0 && c < NZ) { const f = D[a * NY + b] + E - z, h = H[a * NZ + c] + E - y, l = SL[b * NZ + c] + E - x, r = x - SR[b * NZ + c] + E; if (f > 0 && h > 0 && l > 0 && r > 0) { hit = true; const m = Math.min(f, h, l, r); if (m === h) P[k + 1] += h; else if (m === f) P[k + 2] += f; else if (m === l) P[k] += l; else P[k] -= r; } }
        if (hit) for (let c = 0; c < 3; c++) Q[k + c] += (P[k + c] - Q[k + c]) * 0.7;   // wool on wool: it does not slide
      }
    }
  }
  for (let t = 0; t < 3; t++) { Q.set(P); for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) for (let c = 0; c < 3; c++) { const k = id(u, v) * 3 + c; let s = 0, m = 0; if (u > 0 && u < nu - 1) { s += Q[k - 3] + Q[k + 3]; m += 2; } if (v > 0 && v < nv - 1) { s += Q[k - nu * 3] + Q[k + nu * 3]; m += 2; } if (m > 0) P[k] += (s / m - Q[k]) * 0.5; } }   // the steps of the three shadows are ironed out
  return { pos: P, nu, nv };
}

/** the sheet as a mesh with two sides and an edge (the picture has a border and stripes) */
function sheetModel(S, bitmap, thick = 0.009) {
  const { pos: P, nu, nv } = S, n = nu * nv, N = new Float32Array(n * 3), V = [], M = [], U = [], I = [], at = (u, v) => (v * nu + u) * 3;
  for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const a = at(Math.min(nu - 1, u + 1), v), b = at(Math.max(0, u - 1), v), c = at(u, Math.min(nv - 1, v + 1)), d = at(u, Math.max(0, v - 1)), x = P[a] - P[b], y = P[a + 1] - P[b + 1], z = P[a + 2] - P[b + 2], X = P[c] - P[d], Y = P[c + 1] - P[d + 1], Z = P[c + 2] - P[d + 2], nx = Y * z - Z * y, ny = Z * x - X * z, nz = X * y - Y * x, l = Math.hypot(nx, ny, nz) || 1, i = at(u, v); N[i] = nx / l; N[i + 1] = ny / l; N[i + 2] = nz / l; }
  for (const s of [1, -1]) { const o = V.length / 3; for (let i = 0; i < n; i++) { const k = i * 3, h = s === 1 ? 0 : -thick; for (let c = 0; c < 3; c++) V.push(P[k + c] + N[k + c] * h); for (let c = 0; c < 3; c++) M.push(N[k + c] * s); U.push((i % nu) / (nu - 1), Math.floor(i / nu) / (nv - 1)); }
    for (let v = 0; v < nv - 1; v++) for (let u = 0; u < nu - 1; u++) { const a = o + v * nu + u, b = a + 1, c = a + nu, d = c + 1; if (s === 1) I.push(a, c, b, b, c, d); else I.push(a, b, c, b, d, c); } }
  const rim = (L, inv) => { for (let q = 0; q < L.length - 1; q++) { const [a, b] = inv ? [L[q + 1], L[q]] : [L[q], L[q + 1]], o = V.length / 3; for (const [i, h] of [[a, 0], [b, 0], [b, -thick], [a, -thick]]) { const k = i * 3; for (let c = 0; c < 3; c++) V.push(P[k + c] + N[k + c] * h); const m = L.in; M.push(m[0], m[1], m[2]); U.push((i % nu) / (nu - 1), Math.floor(i / nu) / (nv - 1)); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); } };
  const R = (f, m, dir) => { const L = []; for (let q = 0; q < m; q++) L.push(f(q)); L.in = dir; return L; };
  rim(R((q) => q, nu, [0, 0.8, 0.6]), true); rim(R((q) => (nv - 1) * nu + q, nu, [0, -0.4, 0.9]), false); rim(R((q) => q * nu, nv, [-0.9, 0.1, 0.3]), false); rim(R((q) => q * nu + nu - 1, nv, [0.9, 0.1, 0.3]), true);
  return { nodes: [], order: [], skin: null, prims: [{ pos: new Float32Array(V), nrm: new Float32Array(M), uv: new Float32Array(U), joints: null, weights: null, idx: new Uint16Array(I), image: 0, color: [1, 1, 1] }], images: [], bitmaps: [bitmap], anims: [], stats: {} };
}
/** a brown-red wool blanket, two ochre bands near either end, a stitched hem: the weave is in the picture, 256 px for a metre */
function woolPicture() {
  const c = document.createElement('canvas'), S = 256; c.width = c.height = S; const g = c.getContext('2d'), im = g.createImageData(S, S), d = im.data; let r = 9; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const G0 = [98, 53, 46], OC = [150, 116, 72], DK = [58, 38, 38], soft = new Float32Array(S * S); for (let i = 0; i < S * S; i++) soft[i] = rnd();
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const q = Math.min(y, S - 1 - y), e = Math.min(x, y, S - 1 - x, S - 1 - y), C = (q > 26 && q < 33) || (q > 44 && q < 51) ? OC : q > 34 && q < 43 ? DK : G0, hem = e < 6 ? (e === 5 ? 0.55 : 0.84) : 1, big = 0.94 + 0.12 * soft[(y >> 4) * S + (x >> 4)], k = hem * big * (0.86 + 0.2 * soft[y * S + x] + ((x + (y >> 1)) & 3) * 0.035), i = (y * S + x) * 4; for (let b = 0; b < 3; b++) d[i + b] = Math.min(255, C[b] * k); d[i + 3] = 255; }
  g.putImageData(im, 0, 0); return c;
}
/** the blanket over who sits there as `clip` holds her (a3 is posed by it at t = 0 for a moment) -> a model of the renderer */
export function blanket(cr, a3, clip, where) {
  const K = of(cr), key = a3.asset.id + ':' + clip; let g = K.get(key); if (g !== undefined) return g;
  try { a3.anim.play(clip, { fade: 0, restart: true }); a3.anim.update(0); a3.rig.pose(); g = cr.add(sheetModel(drape(skinned(a3), where), woolPicture())); } catch (e) { console.warn('[v2g] no blanket:', String(e?.message ?? e)); g = null; }
  K.set(key, g); return g;
}

// ───────────────────────── what goes from hand to hand ─────────────────────────
/** the pages on which somebody hands something over (story/DIALOGS: name of the talk -> number of the page from 0): both = the thing on both palms, R / L = in that fist */
export const HANDED = {
  'bell.first': { 1: { id: 'lotte', way: 'give', both: 'bread' } },
  'p2.door_rest': { 0: { id: 'sera', way: 'give', both: 'bread' } },
  'hadwin.smithy.now': { 2: { id: 'hadwin', way: 'show', R: 'key', L: 'slip', of: 'key_order_silver' }, 4: { id: 'hadwin', way: 'show', R: 'key', L: 'slip', of: 'key_order_iron' } },   // of = the variant of the talk (one of its conditions): with the iron order page 2 is the rusted lump, the silver key lies under it (page 4)
  'tower.crack': { 1: { hero: 'reach' }, 3: { hero: 'reach' } },
  'p2.table_past': { 3: { id: 'sister_young', seat: 'knot', both: 'cord' }, 4: { hero: 'seat', seat: 'knot', both: 'cord' } },   // "this knot keeps coming undone" - "give it here": there was nothing in anybody's hands
};
const WAYS = {
  // the loaf on both palms, held out at the height of the belt; she looks from it up to him
  give: (k) => { const H = { L: [0.085, 1.1 * k, 0.37 * k], R: [-0.085, 1.09 * k, 0.37 * k], aimL: [[-0.42, 0.1, 0.9], [-0.25, 0.96, 0.05]], aimR: [[0.42, 0.1, 0.9], [0.25, 0.96, 0.05]], poleL: [0.7, -1, -0.5], poleR: [-0.7, -1, -0.5], spine: [5, 0, 0], spine2: [3, 0, 0] }; return { hands: [0.25, 0.25], dur: 5, keys: [{ t: 0, ...H, head: [9, 0, 0] }, { t: 1, ...H, head: [11, 0, 2] }, { t: 2, ...H, L: [0.085, 1.115 * k, 0.39 * k], R: [-0.085, 1.105 * k, 0.39 * k], head: [-3, 0, 3], spine: [7, 0, 0] }, { t: 3.8, ...H, L: [0.085, 1.11 * k, 0.385 * k], R: [-0.085, 1.1 * k, 0.385 * k], head: [-2, 2, 1] }, { t: 5, ...H, head: [9, 0, 0] }] }; },
  // the key hangs from the right hand, the slip lies in the left
  show: (k) => { const H = { R: [-0.13, 1.27 * k, 0.4 * k], L: [0.17, 1.1 * k, 0.33 * k], aimR: [[0.25, 0.45, 0.86], [0.8, -0.5, 0.1]], aimL: [[-0.45, 0.15, 0.88], [-0.2, 0.95, -0.1]], poleL: [0.8, -1, -0.4], poleR: [-0.8, -1, -0.3], spine: [4, 0, 0] }; return { hands: [0.85, 0.3], dur: 5.4, keys: [{ t: 0, ...H, head: [10, -8, 0] }, { t: 1.4, ...H, head: [14, 6, 0] }, { t: 2.6, ...H, R: [-0.13, 1.29 * k, 0.42 * k], head: [2, -2, 0] }, { t: 4.2, ...H, head: [4, -3, 1] }, { t: 5.4, ...H, head: [10, -8, 0] }] }; },
  // his free hand as far out as it goes, the body thrown after it
  reach: (k) => { const H = { L: [0.14, 1.36 * k, 0.72 * k], aimL: [[-0.1, 0.12, 0.99], [-0.35, 0.93, -0.1]], poleL: [0.8, -0.9, -0.1], R: [-0.36, 1.0 * k, -0.18 * k], poleR: [-0.8, -0.2, -1], spine: [15, -10, 0], spine2: [9, -12, 0], neck: [-6, 8, 0], head: [-9, 10, 0] }; return { hands: [0.9, 0.02], dur: 2.4, keys: [{ t: 0, ...H }, { t: 0.8, ...H, L: [0.13, 1.38 * k, 0.75 * k], spine: [17, -11, 0] }, { t: 1.6, ...H, L: [0.15, 1.35 * k, 0.73 * k], spine: [14, -9, 0] }, { t: 2.4, ...H }] }; },
};
/** (hands = [right, left]: 0 open, 1 a fist) */
/** the gesture `way` of this body -> its name in the body's table, or null */
export function ways(a3, way) { const n = 'hand_' + way; try { return overIdle(a3, n, WAYS[way](a3.asset.height / 1.7)) ? n : null; } catch (e) { console.warn('[v2g] no gesture ' + way + ':', String(e?.message ?? e)); return null; } }

/** one small picture for all of them: 8 colours, the crust from its dark foot to its floured top */
const SW = { crust: 0, crumb: 1, silver: 2, paper: 3, ink: 4, sash: 5 };
let swatch = null; const swatches = () => { if (swatch) return swatch; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const C = [['#4e2a12', '#b87a3a'], ['#e6cf9c', '#f0dfb4'], ['#8d949f', '#dfe5ee'], ['#c2a870', '#d8c190'], ['#4a3826', '#4a3826'], ['#1c232e', '#333d4c']]; C.forEach(([a, b], i) => { const q = g.createLinearGradient(0, 64, 0, 0); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(i * 8, 0, 8, 64); }); g.fillStyle = '#a39d90'; g.fillRect(40, 4, 8, 5); g.fillRect(40, 55, 8, 5); return (swatch = c); };
function mesh(build) {
  const V = [], N = [], U = [], I = [], tri = (P, col, vs) => { const [a, b, c] = P, e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n) || 1, o = V.length / 3; P.forEach((p, i) => { V.push(...p); const m = p.n ?? n.map((v) => v / l); N.push(...m); U.push((SW[col] * 8 + 4) / 64, vs ? vs[i] : 0.4); }); I.push(o, o + 1, o + 2); };
  const quad = (a, b, c, d, col, vs) => { tri([a, b, c], col, vs && [vs[0], vs[1], vs[2]]); tri([a, c, d], col, vs && [vs[0], vs[2], vs[3]]); };
  /** a box between two corners */
  const box = (x0, y0, z0, x1, y1, z1, col) => { const p = (i) => [i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0]; for (const [a, b, c, d] of [[4, 5, 7, 6], [1, 0, 2, 3], [5, 1, 3, 7], [0, 4, 6, 2], [6, 7, 3, 2], [0, 1, 5, 4]]) quad(p(a), p(b), p(c), p(d), col, [0.6, 0.6, 0.2, 0.2]); };
  build({ tri, quad, box });
  return { nodes: [], order: [], skin: null, prims: [{ pos: new Float32Array(V), nrm: new Float32Array(N), uv: new Float32Array(U), joints: null, weights: null, idx: new Uint16Array(I), image: 0, color: [1, 1, 1] }], images: [], bitmaps: [swatches()], anims: [], stats: {} };
}
const THINGS = {
  // a country loaf, flat below, three cuts across its back
  bread: ({ quad }) => {
    const A = 0.125, B = 0.075, C = 0.09, m = 14, r = 6, at = (i, j, e = 0) => { const a = i / m * 6.2832, b = -0.5 + j / r * 2.07, c = Math.cos(b), s = Math.sin(b), y = Math.max(-0.3, s), p = [Math.cos(a) * c * (A + e), y * (B + e) + 0.022, Math.sin(a) * c * (C + e)], l = Math.hypot(p[0] / A / A, y / B, p[2] / C / C) || 1; p.n = [p[0] / A / A / l, y / B / l, p[2] / C / C / l]; return p; };
    for (let j = 0; j < r; j++) for (let i = 0; i < m; i++) { const v = (q) => 1 - 0.12 - 0.8 * Math.min(1, q / (r - 1)); quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), 'crust', [v(j), v(j + 1), v(j + 1), v(j)]); }
    for (const x of [-0.058, 0, 0.058]) for (let k = 0; k < 4; k++) { const z = (q) => -0.052 + q * 0.026, y = (X, Z) => B * Math.sqrt(Math.max(0, 1 - (X / A) ** 2 - (Z / C) ** 2)) + 0.0255, w = (q) => 0.0095 * Math.sin((q + 0.35) / 4.7 * 3.1416), p = (s, q) => { const Z = z(q), X = x + Z * 0.35 + s * w(q), o = [X, y(X, Z), Z]; o.n = [X * 5, 0.8, Z * 5]; const l = Math.hypot(...o.n); o.n = o.n.map((c) => c / l); return o; }; quad(p(-1, k), p(-1, k + 1), p(1, k + 1), p(1, k), 'crumb'); }
  },
  // an old silver key hanging by its ring (its ring in the fingers)
  key: ({ box, quad }) => {
    const T = 0.006, R = 0.024, r = 0.014, cy = -0.012; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832, b = (i + 1) / 12 * 6.2832, p = (q, d, z) => [Math.cos(q) * d, cy + Math.sin(q) * d, z]; quad(p(a, r, T), p(a, R, T), p(b, R, T), p(b, r, T), 'silver', [0.5, 0.1, 0.1, 0.5]); quad(p(b, r, -T), p(b, R, -T), p(a, R, -T), p(a, r, -T), 'silver', [0.5, 0.1, 0.1, 0.5]); quad(p(a, R, T), p(a, R, -T), p(b, R, -T), p(b, R, T), 'silver'); quad(p(b, r, T), p(b, r, -T), p(a, r, -T), p(a, r, T), 'silver', [0.8, 0.8, 0.8, 0.8]); }
    box(-0.0055, -0.155, -0.0055, 0.0055, -0.034, 0.0055, 'silver'); box(-0.010, -0.048, -0.008, 0.010, -0.040, 0.008, 'silver'); box(0.005, -0.152, -0.004, 0.034, -0.141, 0.004, 'silver'); box(0.005, -0.132, -0.004, 0.028, -0.121, 0.004, 'silver'); box(0.026, -0.152, -0.004, 0.034, -0.134, 0.004, 'silver');
  },
  // a hempen cord held between two fists 13 cm apart: it sags to the knot in its middle, both ends hang out of the fists
  cord: ({ quad }) => {
    const tube = (P, r, dark) => { const m = 6, ring = (i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...t) || 1, T = t.map((v) => v / l), u = Math.abs(T[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0], n = [T[1] * u[2] - T[2] * u[1], T[2] * u[0] - T[0] * u[2], T[0] * u[1] - T[1] * u[0]], k = Math.hypot(...n) || 1, N = n.map((v) => v / k), B = [T[1] * N[2] - T[2] * N[1], T[2] * N[0] - T[0] * N[2], T[0] * N[1] - T[1] * N[0]]; return Array.from({ length: m }, (_, q) => { const w = q / m * 6.2832, d = [0, 1, 2].map((c) => N[c] * Math.cos(w) + B[c] * Math.sin(w)), p = [0, 1, 2].map((c) => P[i][c] + d[c] * r); p.n = d; return p; }); }; const R = P.map((_, i) => ring(i)); for (let i = 0; i + 1 < P.length; i++) for (let q = 0; q < m; q++) { const s = (i + dark) & 1 ? 0.34 : 0.12; quad(R[i][q], R[i][(q + 1) % m], R[i + 1][(q + 1) % m], R[i + 1][q], 'paper', [s, s, s, s]); } };
    const sag = Array.from({ length: 13 }, (_, i) => { const x = -0.072 + i * 0.012; return [x, -0.022 - 0.011 * (1 - (x / 0.072) ** 2), 0]; }); tube(sag, 0.0042, 0);
    tube(Array.from({ length: 17 }, (_, i) => { const a = i / 16 * 9.8, k = 0.0125 + 0.003 * Math.sin(a * 1.5); return [Math.cos(a) * k, -0.033 + Math.sin(a) * k, 0.006 * Math.cos(a * 1.5) - 0.002]; }), 0.0046, 1);
    for (const s of [-1, 1]) tube(Array.from({ length: 10 }, (_, i) => { const f = i / 9; return [s * (0.072 + 0.016 * Math.sin(f * 2.4)), -0.022 - 0.09 * f, 0.01 * Math.sin(f * 4 + s) - 0.012 * f]; }), 0.004, 0);
  },
  // the order of 1697: a slip of parchment that curls at both ends, five lines of ink
  slip: ({ quad }) => {
    const W = 0.055, n = 6, y = (v) => 0.03 + 0.03 * (v * 2 - 1) ** 4, z = (v) => -0.075 + 0.15 * v; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; quad([-W, y(a), z(a)], [-W, y(b), z(b)], [W, y(b), z(b)], [W, y(a), z(a)], 'paper'); quad([W, y(a) - 0.002, z(a)], [W, y(b) - 0.002, z(b)], [-W, y(b) - 0.002, z(b)], [-W, y(a) - 0.002, z(a)], 'paper', [0.9, 0.9, 0.9, 0.9]); }
    for (let k = 0; k < 5; k++) { const v = 0.24 + k * 0.12, w = k === 4 ? 0.01 : 0.04; quad([-0.04, y(v) + 0.0015, z(v)], [-0.04, y(v + 0.025) + 0.0015, z(v + 0.025)], [w, y(v + 0.025) + 0.0015, z(v + 0.025)], [w, y(v) + 0.0015, z(v)], 'ink'); }
  },
};
export function thing(cr, name) { const K = of(cr), key = 'thing:' + name; let g = K.get(key); if (g === undefined) { try { g = cr.add(mesh(THINGS[name])); } catch (e) { console.warn('[v2g] no ' + name + ':', String(e?.message ?? e)); g = null; } K.set(key, g); } return g; }

/**
 * a sash of blue wool with the hem's pale stripes round the waist of who wears a jacket over a skirt of another piece (Agnes: the jacket ended torn, the skirt stood open behind like a tub). Its rings lie on the
 * body's own outline at rest, every point hangs on the joints of the nearest point of her cloth (below: the skirt, above: the jacket), so it bends, sits and kneels with her. lo, hi, seam = heights at rest (m)
 */
const SASH = { agnes: { lo: 0.93, hi: 1.06, seam: 0.985 } };
export function sash(cr, a3) {
  const A = a3.asset, S = SASH[A.id]; if (S === undefined) return null; const K = of(cr), key = 'sash:' + A.id; let g = K.get(key); if (g !== undefined) return g;
  try {
    const B = A.model.prims.find((p) => p.joints), P = B.pos, n = P.length / 3, m = 32, TAU = 6.283185, near = [], arm = A.model.skin.names.map((q) => /arm|hand|finger|thumb|shoulder/i.test(q)); for (let i = 0; i < n; i++) { const y = P[i * 3 + 1]; let h = 0; for (let k = 0; k < 4; k++) if (arm[B.joints[i * 4 + k]]) h += B.weights[i * 4 + k]; if (h < 0.02 && y > S.lo - 0.3 && y < S.hi + 0.06 && Math.hypot(P[i * 3], P[i * 3 + 2]) < 0.27) near.push(i); }
    const cz = 0, at = (i) => { const x = P[i * 3], z = P[i * 3 + 2] - cz; return [(Math.atan2(z, x) / TAU + 1) % 1, Math.hypot(x, z), P[i * 3 + 1]]; }, Q = near.map(at);
    const hull = (y0, y1) => { const R = new Float64Array(m); for (const [a, d, y] of Q) if (y > y0 && y < y1) for (let k = -1; k < 2; k++) { const u = (Math.round(a * m) + k + m) % m; R[u] = Math.max(R[u], d * (k ? 0.985 : 1)); } return Array.from(R, (v, i) => (v * 2 + R[(i + 1) % m] + R[(i + m - 1) % m]) / 4); };
    const low = hull(S.lo - 0.06, S.seam + 0.015), top = hull(S.hi - 0.03, S.hi + 0.03);
    const V = [], N = [], U = [], J = [], W = [], I = [], hang = (x, y, z, skirt) => { let b = 0, bd = 9; for (let k = 0; k < near.length; k++) { const i = near[k], py = P[i * 3 + 1]; if (skirt ? py > S.seam + 0.004 : py < S.seam + 0.012) continue; const d = (P[i * 3] - x) ** 2 + (P[i * 3 + 2] - z) ** 2 + 0.6 * (py - y) ** 2; if (d < bd) { bd = d; b = i; } } for (let k = 0; k < 4; k++) { J.push(B.joints[b * 4 + k]); W.push(B.weights[b * 4 + k]); } };
    const put = (x, y, z, nx, ny, nz, v, skirt) => { const l = Math.hypot(nx, ny, nz) || 1; V.push(x, y, z); N.push(nx / l, ny / l, nz / l); U.push((SW.sash * 8 + 4) / 64, 1 - v); hang(x, y, z, skirt); return V.length / 3 - 1; };
    const ROWS = [[0, -0.012, -0.5], [0, 0.006, -0.3], [0.16, 0.009, 0.25], [0.33, 0.007, -0.25], [0.5, 0.012, 0.25], [0.66, 0.008, -0.25], [0.84, 0.011, 0.2], [1, 0.005, 0.5], [1.02, -0.03, 1]];
    ROWS.forEach(([v, out, ny]) => { for (let i = 0; i <= m; i++) { const a = i / m * TAU, y = S.lo + (S.hi - S.lo) * v + 0.006 * Math.sin(a * 2 + 0.7), k = Math.min(1, Math.max(0, (v - 0.3) / 0.6)), r = low[i % m] * (1 - k) + top[i % m] * k + out + 0.0025 * Math.sin(a * 5 + v * 9); put(Math.cos(a) * r, y, Math.sin(a) * r + cz, Math.cos(a), ny, Math.sin(a), Math.min(0.99, Math.max(0.01, v)), v < 0.55); } });
    for (let q = 0; q < ROWS.length - 1; q++) for (let i = 0; i < m; i++) { const a = q * (m + 1) + i, b = a + 1, c = a + m + 1, d = c + 1; I.push(a, c, b, b, c, d); }
    // the knot, a hand to her left of the middle, and its two ends
    const ka = TAU * 0.19, kr = low[Math.round(0.19 * m)] + 0.016, kx = Math.cos(ka) * kr, kz = Math.sin(ka) * kr, ky = S.lo + (S.hi - S.lo) * 0.45, tx = -Math.sin(ka), tz = Math.cos(ka), ux = Math.cos(ka), uz = Math.sin(ka);
    const ends = (dx, len, lean) => { const o = V.length / 3; for (let q = 0; q < 6; q++) { const f = q / 5, w = 0.02 + 0.012 * f, y = ky - len * f, c = dx + lean * f, e = 0.004 + 0.02 * f + 0.004 * Math.sin(f * 7 + dx * 90); for (const s of [-1, 1]) put(kx + tx * (c + s * w) + ux * e, y, kz + tz * (c + s * w) + uz * e, ux + tx * s * 0.4, 0.1, uz + tz * s * 0.4, q === 5 ? 0.09 : 0.3 + 0.3 * f, true); } for (let q = 0; q < 5; q++) { const a = o + q * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a, a + 2, a + 1, a + 1, a + 2, a + 3); } };
    ends(-0.012, 0.25, -0.02); ends(0.016, 0.2, 0.03);
    { const o = V.length / 3, r = 6; for (let j = 0; j <= 4; j++) for (let i = 0; i <= r; i++) { const a = i / r * TAU, b = -1.5 + j * 0.75, c = Math.cos(b), dx = Math.cos(a) * c, dy = Math.sin(a) * c, dn = Math.sin(b); put(kx + tx * dx * 0.03 + ux * dn * 0.017, ky + dy * 0.034, kz + tz * dx * 0.03 + uz * dn * 0.017, tx * dx + ux * dn, dy, tz * dx + uz * dn, 0.4 + 0.2 * dy, true); } for (let j = 0; j < 4; j++) for (let i = 0; i < r; i++) { const a = o + j * (r + 1) + i, b = a + 1, c = a + r + 1, d = c + 1; I.push(a, b, c, b, d, c, a, c, b, b, c, d); } }
    g = cr.add({ nodes: [], order: [], skin: null, prims: [{ pos: new Float32Array(V), nrm: new Float32Array(N), uv: new Float32Array(U), joints: new Uint16Array(J), weights: new Float32Array(W), idx: new Uint16Array(I), image: 0, color: [1, 1, 1] }], images: [], bitmaps: [swatches()], anims: [], stats: {} });
  } catch (e) { console.warn('[v2g] no sash:', String(e?.message ?? e)); g = null; }
  K.set(key, g); return g;
}
