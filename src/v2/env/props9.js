// env kit - pieces of PIECE 2, third part (2026-12-23): the pictures on the convent's walls, so that no two rooms look alike. Same shape as props7.js / props8.js: PROPS[name](G, x, y, z, o), o.old = a hundred years on (default: the night of the stage).
// The pictures come from ONE sheet, assets/v2/env/k_art.webp (tools/v2/convent_art.py): a room that uses three of them costs one draw call. Walls and floors that repeat have their own files (k_wall97, k_rosetile, k_oldbrick).
import { hash, vnoise } from './geo.js';
import { PROPS } from './props.js';
import { TRIM } from './mats.js';
import { WEAR } from './wear.js';
import { KMATS } from './mats.js';
import { SKINS, skinTint } from './skins.js';

const fx = (G) => G.fx ?? (G.fx = { glows: [], pools: [], shadows: [] });
const UP = [0, 1, 0], FWD = [0, 0, -1], WEST = [-1, 0, 0], EAST = [1, 0, 0], SX = [1, 0, 0], SY = [0, 1, 0], SZ = [0, 0, 1];
const lerp = (a, b, t) => a + (b - a) * t, night = (o) => o.old ?? WEAR.age === 'now';
const OAKD = [0.62, 0.5, 0.42], GREYWOOD = [0.42, 0.4, 0.42], IRON = [0.42, 0.43, 0.5], RUST = [0.62, 0.36, 0.26], GILT = [0.95, 0.76, 0.42];

const cell = (x, y, w, h) => [(x + 4) / 1024, (y + 4) / 512, (x + w - 4) / 1024, (y + h - 4) / 512];
/** the regions of the sheet (= CELLS in tools/v2/convent_art.py, without their 4 px rim): [u0, v0, u1, v1], v down. ASPECT = width : height as the picture was painted */
export const ART = { rose: cell(0, 0, 320, 320), fresco: cell(320, 0, 480, 320), tapestry: cell(800, 0, 216, 320), window97: cell(0, 320, 130, 192), window_now: cell(130, 320, 130, 192), oak: cell(260, 320, 130, 192), carpet: cell(390, 320, 160, 96), shelf: cell(390, 416, 160, 96), frieze: cell(550, 320, 360, 104), altar: cell(550, 424, 360, 88), icon: cell(910, 320, 114, 192) };
export const ASPECT = { rose: 1, fresco: 1.506, tapestry: 0.672, window97: 0.672, window_now: 0.672, oak: 0.656, carpet: 1.664, shelf: 1.787, frieze: 3.724, altar: 4.4, icon: 0.56 };

/**
 * A picture of the sheet on a flat or bent face. at(s, t) -> [x, y, z]: s from left to right and t from bottom to top (0..1) as the eye sees it.
 * o: nu, nv (cells: the lamps' light falls softly on it) · sub [s0, t0, s1, t1] (the part of the picture shown) · flip (left for right) · shade(s, t) -> brightness · skip(i, j) -> true = this cell is torn away · from(s) -> the picture begins only at this t (a ragged foot) · tint, emis, k … as anywhere in the kit
 */
export function pic(G, name, at, n, o = {}) {
  const { nu = 2, nv = 2, sub = [0, 0, 1, 1], flip, shade, skip, from, ...q } = o, R = ART[name], T = (s, j) => { const f = from ? from(s) : 0; return f + (1 - f) * j / nv; };
  const uv = (s, t) => { let a = sub[0] + (sub[2] - sub[0]) * s; const b = sub[1] + (sub[3] - sub[1]) * t; if (flip) a = 1 - a; return [R[0] + (R[2] - R[0]) * a, R[3] - (R[3] - R[1]) * b]; }, K = (s, t) => { const k = shade(s, t); return [k, k, k]; };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    if (skip && skip(i, j)) continue; const a = i / nu, b = (i + 1) / nu, c = T(a, j), d = T(a, j + 1), e = T(b, j), f = T(b, j + 1);
    G.quad4('art', at(a, c), at(b, e), at(b, f), at(a, d), n, { vary: 0, keep: true, ...q, uv: [uv(a, c), uv(b, e), uv(b, f), uv(a, d)], ...(shade ? { mul: [K(a, c), K(b, e), K(b, f), K(a, d)] } : {}) });
  }
}
/** the plane of a wall: side 'F' (it looks at the camera, plane z), 'L' (it looks west, plane x), 'B' (it looks north, away from the camera of play; u runs west) or 'R' -> P(u along, v up, d out of the wall), its normal, and the texture axes */
export const wallPlane = (x, y, z, side = 'F') => side === 'F' ? { P: (u, v, d) => [x + u, y + v, z - d], N: FWD, ua: SX } : side === 'L' ? { P: (u, v, d) => [x - d, y + v, z - u], N: WEST, ua: [0, 0, -1] } : side === 'B' ? { P: (u, v, d) => [x - u, y + v, z + d], N: [0, 0, 1], ua: [-1, 0, 0] } : { P: (u, v, d) => [x + d, y + v, z + u], N: EAST, ua: SZ };
/** a bar on a wall plane: from u0 to u1, v0 to v1, standing d out of it: its face, its top and its two ends */
function bar(G, W, u0, u1, v0, v1, d0, d, mat, t) {
  const k = t.k ?? 1, q = { ...t, ua: W.ua, va: SY, keep: true }, { P, N } = W;
  G.quad4(mat, P(u0, v0, d), P(u1, v0, d), P(u1, v1, d), P(u0, v1, d), N, q); if (t.face) return; G.quad4(mat, P(u0, v1, d), P(u1, v1, d), P(u1, v1, d0), P(u0, v1, d0), UP, { ...q, va: undefined, ua: undefined, k: k * 1.25 }); if (t.under) G.quad4(mat, P(u0, v0, d0), P(u1, v0, d0), P(u1, v0, d), P(u0, v0, d), [0, -1, 0], { ...q, va: undefined, ua: undefined, k: k * 0.45 });
  for (const [u, s] of [[u0, -1], [u1, 1]]) { const e = P(s, 0, 0), o = P(0, 0, 0); G.quad4(mat, P(u, v0, d0), P(u, v0, d), P(u, v1, d), P(u, v1, d0), [e[0] - o[0], 0, e[2] - o[2]], { ...q, ua: undefined, va: undefined, k: k * 0.8 }); }
}

/** The four who died in the convent on the evening of 1697; their names stand on the stone of the sick room. */
export const DEAD_1697 = ['오토', '레나', '파울', '유타'];
/** A Hangul syllable as strokes in a square of 1 × 1, y upward: [[from, to], ...]; only the letters the names above need. */
const RING = Array.from({ length: 8 }, (_, i) => [i, i + 1].map((k) => [0.5 + 0.44 * Math.cos(k * 0.7854), 0.5 + 0.5 * Math.sin(k * 0.7854)]));
const CONS = { ㅇ: RING, ㅌ: [[[0.08, 1], [0.95, 1]], [[0.08, 1], [0.08, 0]], [[0.08, 0], [0.98, 0]], [[0.08, 0.5], [0.9, 0.5]]], ㄹ: [[[0.05, 1], [0.92, 1]], [[0.92, 1], [0.92, 0.5]], [[0.92, 0.5], [0.05, 0.5]], [[0.05, 0.5], [0.05, 0]], [[0.05, 0], [0.98, 0]]], ㄴ: [[[0.08, 1], [0.08, 0]], [[0.08, 0], [0.98, 0]]], ㅍ: [[[0.02, 1], [0.98, 1]], [[0.3, 1], [0.3, 0]], [[0.7, 1], [0.7, 0]], [[0.02, 0], [0.98, 0]]] };
const box01 = (L, x0, y0, x1, y1) => L.map((s) => s.map(([a, b]) => [x0 + (x1 - x0) * a, y0 + (y1 - y0) * b]));
function hangul(ch) {
  const c = ch.charCodeAt(0) - 0xac00, ini = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[Math.floor(c / 588)], v = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'[Math.floor(c / 28) % 21], fin = c % 28 ? 'ㄹ' : '', b = fin ? 0.44 : 0, out = [];
  if (v === 'ㅏ' || v === 'ㅔ') { out.push(...box01(CONS[ini], 0, b + (1 - b) * 0.12, v === 'ㅔ' ? 0.46 : 0.54, 0.94)); const m = b + (1 - b) * 0.5; if (v === 'ㅏ') out.push([[0.74, 1], [0.74, b]], [[0.74, m], [1, m]]); else out.push([[0.72, 0.98], [0.72, b + 0.02]], [[0.96, 1], [0.96, b]], [[0.53, m], [0.72, m]]); }
  else { const y = v === 'ㅗ' ? 0.06 : b + (1 - b) * 0.36; out.push(...box01(CONS[ini], 0.16, v === 'ㅗ' ? 0.46 : y + (1 - y) * 0.26, 0.84, 1), [[0, y], [1, y]]); if (v === 'ㅗ') out.push([[0.5, y], [0.5, 0.34]]); else for (const q of v === 'ㅠ' ? [0.32, 0.68] : [0.5]) out.push([[q, y], [q, b + (fin ? 0.02 : 0)]]); }
  if (fin) out.push(...box01(CONS[fin], 0.12, 0, 0.88, 0.32));
  return out;
}

Object.assign(PROPS, {
  /** The wall painting of the chapel: seven women climb a hill with their lamps, the last one turns and holds hers out to an eighth who was only drawn, never painted. On the plaster itself. (x = its middle, z = the far wall) { w = 330, h, y0 = 96 (its foot above the floor) } */
  fresco(G, x, y, z, o = {}) {
    const w = o.w ?? 330, h = o.h ?? w / ASPECT.fresco, y0 = y + (o.y0 ?? 96), old = night(o), T = old ? [0.74, 0.72, 0.8] : [1.16, 1.1, 1.02];
    pic(G, 'fresco', (s, t) => [x - w / 2 + w * s, y0 + h * t, z - 0.9], FWD, { nu: 6, nv: 4, tint: T, shade: old ? (s, t) => 1 - 0.42 * Math.max(0, vnoise(s * 5 + 3, t * 4 + 8) - 0.42) / 0.58 - 0.2 * (1 - t) * (1 - t) : undefined });
    const W = wallPlane(x, y0, z), S = { vary: 0.12, tint: old ? [0.86, 0.84, 0.9] : undefined }; bar(G, W, -w / 2 - 9, w / 2 + 9, -10, -1.5, 0, 6, 'trimstone', { ...S, k: 1.04, under: true }); bar(G, W, -w / 2 - 5, w / 2 + 5, h + 0.5, h + 6, 0, 3.4, 'trimstone', S);
    if (old) PROPS.brickfall(G, x - w * 0.36, y0 + h * 0.03, z - 1.2, { size: 27, seed: 21 }), PROPS.brickfall(G, x + w * 0.4, y0 + h * 0.86, z - 1.2, { size: 22, seed: 5 });
  },
  /** A tapestry on a rod: the wedding of a tall man without a face. It hangs in shallow waves. (x = its middle, z = the wall) { w = 150, h, y1 = 318 (the rod), side } old = its foot is torn, its red is brown */
  tapestry(G, x, y, z, o = {}) {
    const w = o.w ?? 150, h = o.h ?? w / ASPECT.tapestry, old = night(o), W = wallPlane(x, y + (o.y1 ?? 318), z, o.side), sd = o.seed ?? 3, nu = old ? 18 : 10, nv = 5, bow = (s, t) => Math.sin(s * 15.7 + 0.5 + sd) * (1 + 3.4 * (1 - t)), T = old ? [0.92, 0.8, 0.82] : [1.2, 1.12, 1.05];
    const from = old ? (s) => { const i = Math.round(s * nu), a = hash(i, sd); return 0.015 + 0.05 * hash(i, sd + 5) + (a > 0.62 ? (a - 0.62) * 0.9 : 0) + 0.12 * Math.max(0, vnoise(s * 4 + sd, 2) - 0.45); } : undefined;   // a hundred years: torn upwards in strips
    pic(G, 'tapestry', (s, t) => W.P(-w / 2 + w * s, -5 - h * (1 - t) - (!old && t < 0.01 ? 3 * hash(Math.round(s * 10), sd) : 0), 8 + bow(s, t)), W.N, { nu, nv, from, tint: T, shade: (s, t) => (1 + 0.2 * Math.cos(s * 15.7 + 0.5 + sd) * (0.4 + 0.6 * (1 - t))) * (0.84 + 0.16 * t) * (old ? 1 - 0.3 * vnoise(s * 5, t * 6 + sd) : 1) });
    const R = { tint: old ? GREYWOOD : OAKD, vary: 0.1, keep: true }, a = W.P(-w / 2 - 14, 0, 9), b = W.P(w / 2 + 14, 0, 9), I = { tint: old ? RUST : IRON, vary: 0.1, keep: true }; G.tube('timber', a, b, 3, 3, 6, R);
    for (const s of [-1, 1]) { const e = W.P(s * (w / 2 + 15), 0, 9); G.tube('metal', e, W.P(s * (w / 2 + 21), 0, 9), 4.6, 2.2, 6, I); bar(G, W, s * (w / 2 + 7) - 1.6, s * (w / 2 + 7) + 1.6, -5, 6, 0, 8, 'metal', { ...I, k: 0.8 }); } for (let i = 0; i <= 6; i++) bar(G, W, -w / 2 + w * i / 6 - 2, -w / 2 + w * i / 6 + 2, -6.5, 3.4, 5, 12.4, 'metal', { ...I, k: 0.9 });
  },
  /** A painted band of roses along a wall. (x, y, z) = its lower left corner on the wall; { w (its length), h = 40, side } */
  frieze(G, x, y, z, o = {}) {
    const w = o.w ?? 300, h = o.h ?? 40, old = night(o), W = wallPlane(x, y, z, o.side), L = h * ASPECT.frieze, n = Math.max(1, Math.ceil(w / L - 0.02)), T = old ? [0.54, 0.51, 0.56] : [1.04, 1.0, 0.95];
    for (let i = 0; i < n; i++) { const a = i * L, e = Math.min(w, a + L), f = (e - a) / L; pic(G, 'frieze', (s, t) => W.P(lerp(a, e, s), h * t, 0.8), W.N, { nu: Math.max(1, Math.round(3 * f)), nv: 1, sub: [0, 0, f, 1], tint: T, shade: old ? (s, t) => 1.06 - 0.62 * vnoise((a + (e - a) * s) / 40, h + t) : undefined }); }
  },
  /** Oak panelling: pairs of panels with carved folds, a plinth and a moulded rail on top. (x, y, z) = its lower left corner on the wall; { w, h = 122, side, gone: share of pairs that are missing tonight = 0.12 } */
  panelling(G, x, y, z, o = {}) {
    const w = o.w ?? 400, h = o.h ?? 122, old = night(o), W = wallPlane(x, y, z, o.side), n = Math.max(1, Math.round(w / (h * ASPECT.oak))), pw = w / n, sd = o.seed ?? Math.round(x * 0.1 + z), T = old ? [0.74, 0.72, 0.76] : [1.5, 1.36, 1.24], R = { tint: old ? [0.52, 0.48, 0.48] : [0.86, 0.7, 0.58], vary: 0.14, face: o.face };
    for (let i = 0; i < n; i++) {
      const k = 0.86 + 0.28 * hash(i, sd), miss = old && hash(i * 5 + 1, sd) < (o.gone ?? 0.12);
      if (miss) { G.quad4('oldbrick', W.P(i * pw, 8, 0.7), W.P((i + 1) * pw, 8, 0.7), W.P((i + 1) * pw, h - 7, 0.7), W.P(i * pw, h - 7, 0.7), W.N, { ua: W.ua, va: SY, keep: true, k: 0.62 }); for (const u of [i * pw, (i + 1) * pw - 4]) bar(G, W, u, u + 4, 8, h - 7, 0, 4.4, 'timber', { ...R, k: 0.7 }); continue; }
      pic(G, 'oak', (s, t) => W.P((i + s) * pw, 7 + (h - 13) * t, 5), W.N, { nu: 1, nv: 2, tint: T, k, flip: i % 2 === 1 });
    }
    bar(G, W, -1, w + 1, 0, 9, 0, 8.4, 'timber', { ...R, k: 0.9 }); bar(G, W, -2, w + 2, h - 7, h - 1, 0, 7.4, 'timber', R); bar(G, W, -3, w + 3, h - 1, h + 4, 0, 11, 'timber', { ...R, k: 1.12, under: true });
  },
  /** A runner of red wool on the floor, roses down its middle. (x, z) = its middle; { l = 600, w = 104, along: 'x' | 'z' } */
  runner(G, x, y, z, o = {}) {
    const l = o.l ?? 600, w = o.w ?? 104, old = night(o), ax = (o.along ?? 'x') === 'x', L = w / ASPECT.carpet, n = Math.max(1, Math.round(l / L)), s1 = l / n, T = old ? [0.62, 0.52, 0.54] : [1.24, 1.1, 1.06], sd = o.seed ?? 7;
    const at = (i) => (s, t) => { const u = -l / 2 + (i + t) * s1, v = (0.5 - s) * w, up = y + 1.7 + 1.1 * vnoise(u / 60 + sd, v / 40); return ax ? [x + u, up, z + v] : [x - v, up, z + u]; };
    for (let i = 0; i < n; i++) pic(G, 'carpet', at(i), UP, { nu: 4, nv: 1, tint: T, shade: (s, t) => 0.8 + 0.34 * vnoise((i + t) * 0.9 + sd, s * 3) - (old ? 0.3 * Math.max(0, vnoise((i + t) * 0.5, s * 2 + sd) - 0.5) : 0) });
  },
  /** The cloth on the front of an altar. (x = its middle, y = the altar's top, z = its front) { w = 150, h, white: true = the linen on top of it } */
  altarcloth(G, x, y, z, o = {}) {
    const w = o.w ?? 150, h = o.h ?? w / ASPECT.altar * 1.35, old = night(o), W = wallPlane(x, y, z);
    pic(G, 'altar', (s, t) => W.P(-w / 2 + w * s, 0.6 - h * (1 - t), 1 + 1.5 * (1 - t) + Math.sin(s * 22) * (0.4 + 1.8 * (1 - t))), FWD, { nu: 28, nv: 2, tint: old ? [0.66, 0.66, 0.68] : [1.3, 1.24, 1.12], shade: (s, t) => (1 + 0.17 * Math.cos(s * 22 + 0.7) * (1.15 - 0.6 * t)) * (0.84 + 0.16 * t) });   // MEND 3: free of the stone, its folds drawn by their light
    if (o.white !== false) { const L = { tint: old ? [0.6, 0.58, 0.56] : [0.98, 0.95, 0.88], vary: 0.06, keep: true }, d = o.d ?? 40; G.quad4('white', [x - w / 2 - 2, y + 1, z - 2.4], [x + w / 2 + 2, y + 1, z - 2.4], [x + w / 2 + 2, y + 1, z + d], [x - w / 2 - 2, y + 1, z + d], UP, L); for (let i = 0; i < 10; i++) { const a = x - w / 2 - 2 + (w + 4) * i / 10, b = a + (w + 4) / 10; G.tri('white', [a, y + 1, z - 2.6], [b, y + 1, z - 2.6], [(a + b) / 2, y - 7, z - 3.4], FWD, { ...L, k: 0.94 }); } }
  },
  /** The cupboard of the sick room: jars, flasks, linen, herbs, behind a deep oak frame. (x = its middle, z = the wall) { w = 132, y0 = 78 } */
  medshelf(G, x, y, z, o = {}) {
    const w = o.w ?? 132, h = w / ASPECT.shelf, y0 = y + (o.y0 ?? 78), old = night(o), W = wallPlane(x, y0, z, o.side), R = { tint: old ? GREYWOOD : [0.92, 0.76, 0.62], vary: 0.14 };
    pic(G, 'shelf', (s, t) => W.P(-w / 2 + w * s, h * t, 1), W.N, { nu: 3, nv: 2, tint: old ? [0.5, 0.5, 0.56] : [1.5, 1.36, 1.2] });
    for (const s of [-1, 1]) bar(G, W, s < 0 ? -w / 2 - 7 : w / 2, s < 0 ? -w / 2 : w / 2 + 7, -5, h + 5, 0, 17, 'timber', R);
    bar(G, W, -w / 2 - 9, w / 2 + 9, -8, -1, 0, 20, 'timber', { ...R, k: 1.05, under: true }); bar(G, W, -w / 2, w / 2, h * 0.46, h * 0.46 + 3, 0, 13, 'timber', { ...R, k: 1.05, under: true }); bar(G, W, -w / 2 - 10, w / 2 + 10, h + 1, h + 8, 0, 21, 'timber', { ...R, k: 1.1, under: true });
  },
  /** A small painted panel of a holy woman with a lantern, with a gabled roof and a lamp before it. (x = its middle, z = the wall) { h = 78, y0 = 104, lit } */
  icon(G, x, y, z, o = {}) {
    const h = o.h ?? 78, w = h * ASPECT.icon, y0 = y + (o.y0 ?? 104), old = night(o), W = wallPlane(x, y0, z, o.side), R = { tint: old ? GREYWOOD : [0.8, 0.62, 0.5], vary: 0.12 }, I = { tint: old ? RUST : GILT, vary: 0.08, keep: true };
    pic(G, 'icon', (s, t) => W.P(-w / 2 + w * s, h * t, 3), W.N, { nu: 1, nv: 3, tint: old ? [0.62, 0.58, 0.6] : [1.34, 1.24, 1.1] });
    for (const s of [-1, 1]) bar(G, W, s < 0 ? -w / 2 - 5 : w / 2, s < 0 ? -w / 2 : w / 2 + 5, -4, h, 0, 6.4, 'timber', R); bar(G, W, -w / 2 - 8, w / 2 + 8, -8, -2.5, 0, 14, 'timber', { ...R, under: true });
    const g = [W.P(-w / 2 - 11, h, 9), W.P(w / 2 + 11, h, 9), W.P(0, h + 17, 9)], b = [W.P(-w / 2 - 11, h, 0), W.P(w / 2 + 11, h, 0), W.P(0, h + 17, 0)]; G.tri('timber', g[0], g[1], g[2], W.N, { ...R, keep: true, k: 0.8 }); G.quad4('timber', g[0], g[2], b[2], b[0], [-0.6, 0.8, 0], { ...R, keep: true, k: 1.2 }); G.quad4('timber', g[2], g[1], b[1], b[2], [0.6, 0.8, 0], { ...R, keep: true, k: 1.1 });
    const c = W.P(0, -2, 10); G.lathe('metal', c[0], c[2], [[2, c[1]], [4.6, c[1] + 2.4], [4.2, c[1] + 5.4]], 8, { ...I, cap: true }); if (o.lit ?? !old) fx(G).glows.push({ x: c[0], y: c[1] + 9, z: c[2] - 2, r: 40, c: [1, 0.74, 0.38], flicker: true });
  },
  /** One place where the plaster has come off and the thin old bricks show. The plaster's broken edge is a finger thick: dark above, where it throws its shadow on the bricks, light below. (x, y) = its middle on the wall's plane z; { size = 40, seed, side, tint, wide = 1.12, high = 0.86 } */
  brickfall(G, x, y, z, o = {}) {
    const R = o.size ?? 40, sd = o.seed ?? Math.round(x + y), W = wallPlane(x, y, z, o.side), m = R > 34 ? 34 : 24, SK = o.skin ? SKINS[o.skin] : null, crust = o.crust ?? (SK ? SK.mat : 'lime'), q = { ua: W.ua, va: SY, keep: true }, C = { ...q, vary: 0, ...(o.crustTint ? { tint: o.crustTint } : SK ? { tint: skinTint(o.skin, KMATS[SK.mat].tint, x, y, z).map((v) => v * 0.8) } : {}) }, sx = o.wide ?? 1.12, sy = o.high ?? 0.86;
    const rad = Array.from({ length: m }, (_, k) => { const a = k / m * 6.2832; return R * (0.5 + 0.5 * vnoise(Math.cos(a) * 1.5 + sd * 3.7, Math.sin(a) * 1.5 + sd) + 0.36 * vnoise(Math.cos(a) * 3.6 + sd, Math.sin(a) * 3.6 + 9) + 0.2 * (hash(k, sd) - 0.5)); });
    const pt = (k, g, d, add = 0) => { const a = (k % m) / m * 6.2832, l = rad[k % m] * g + add; return W.P(Math.cos(a) * l * sx, Math.sin(a) * l * sy, d); }, up = (e) => Math.sin(e / m * 6.2832);
    for (let k = 0; k < m; k++) {
      const K = (e) => up(e) > 0 ? 0.6 - 0.3 * up(e) : 0.58 - 0.12 * up(e), a = K(k), b = K(k + 1);
      G.quad4(crust, pt(k, 1, 1.4, 1.9), pt(k + 1, 1, 1.4, 1.9), pt(k + 1, 1, 0.9), pt(k, 1, 0.9), W.N, { ...C, mul: [[a, a, a], [b, b, b], [b, b, b], [a, a, a]] });                                                                                                       // the broken edge of the plaster
      const e = 0.9 - 0.62 * Math.max(0, up(k)), f = 0.9 - 0.62 * Math.max(0, up(k + 1)), c = 1.02, g = Math.min(0.94, 1 - 7 / rad[k]), h = Math.min(0.94, 1 - 7 / rad[(k + 1) % m]);                                                                                 // its shadow, 7 deep, on the bricks
      G.quad4('oldbrick', pt(k, 1, 0.7), pt(k + 1, 1, 0.7), pt(k + 1, h, 0.7), pt(k, g, 0.7), W.N, { ...q, vary: 0, tint: o.tint, mul: [[e, e, e], [f, f, f], [c, c, c], [c, c, c]] }); G.tri('oldbrick', pt(k, g, 0.7), pt(k + 1, h, 0.7), W.P(0, 0, 0.7), W.N, { ...q, vary: 0, tint: o.tint, k: c });
    }
    for (let i = 0; i < 3; i++) { let k = Math.floor(hash(i, sd + 4) * m); const a0 = k / m * 6.2832; let u = Math.cos(a0) * (rad[k] * sx + 1), v = Math.sin(a0) * (rad[k] * sy + 1), a = a0; for (let j = 0; j < 4; j++) { a += (hash(i * 7 + j, sd) - 0.5) * 1.5; const L = R * (0.16 + 0.2 * hash(j, i + sd)), u1 = u + Math.cos(a) * L, v1 = v + Math.sin(a) * L, h = 0.9 - 0.18 * j; G.quad4(crust, W.P(u, v - h, 0.5), W.P(u1, v1 - h * 0.7, 0.5), W.P(u1, v1 + h * 0.7, 0.5), W.P(u, v + h, 0.5), W.N, { ...C, k: 0.4 }); u = u1; v = v1; } }   // cracks run out of it
  },
  /** The rose window high in the chapel's far wall: six petals round a heart, a rose in each (replaces the wheel of props8.js: same call). lit = the light of an evening stands behind it; else dead glass, some panes gone tonight. { r } */
  rosewindow(G, x, y, z, o = {}) {
    const r = o.r ?? 70, lit = !!o.lit, old = night(o), S = { vary: 0.12, keep: true }, R = ART.rose, uc = (R[0] + R[2]) / 2, vc = (R[1] + R[3]) / 2, ru = (R[2] - R[0]) / 2 * 0.985, rv = (R[3] - R[1]) / 2 * 0.985, n = 36, E = lit ? { emis: 1.28, tint: [1, 0.92, 0.84] } : old ? { emis: 1, tint: [0.3, 0.2, 0.26] } : { emis: 1, tint: [0.42, 0.42, 0.52] };
    const p = (a, q, d) => [x + Math.cos(a) * q, y + Math.sin(a) * q, z - d], uv = (a, f) => [uc + Math.cos(a) * ru * f, vc - Math.sin(a) * rv * f], A = (i) => i / n * 6.2832, Q = (q0, q1, i, j, e, d = 1) => G.quad4('art', p(A(i), r * q0, d), p(A(j), r * q0, d), p(A(j), r * q1, d), p(A(i), r * q1, d), FWD, { vary: 0, keep: true, ...e, uv: [uv(A(i), q0), uv(A(j), q0), uv(A(j), q1), uv(A(i), q1)] });
    for (let i = 0; i < n; i++) { G.tri('art', p(0, 0, 1), p(A(i), r * 0.36, 1), p(A(i + 1), r * 0.36, 1), FWD, { vary: 0, keep: true, ...E, uv: [uv(0, 0), uv(A(i), 0.36), uv(A(i + 1), 0.36)] }); Q(0.36, 0.7, i, i + 1, E); Q(0.7, 1, i, i + 1, E); }
    if (old && !lit) for (let i = 0; i < 9; i++) { const a = 6.2832 * hash(i, 31), q = r * (0.42 + 0.46 * hash(i, 7)), e = 3 + 5 * hash(i, 9), c = p(a, q, 1.5); G.poly('white', [0, 1, 2, 3, 4].map((k) => [c[0] + Math.cos(k * 1.257 + i) * e * (0.6 + 0.6 * hash(k, i)), c[1] + Math.sin(k * 1.257 + i) * e * (0.6 + 0.6 * hash(i, k)), c[2]]), FWD, { emis: 1, tint: [0.3, 0.13, 0.15], keep: true, vary: 0 }); }   // where a pane is gone, the red sky
    const ring = (q0, q1, d0, d1, k) => { for (let i = 0; i < n; i++) { const a = A(i), b = A(i + 1), m = (a + b) / 2, l = 0.86 + 0.3 * Math.max(0, Math.sin(m) * (q1 > q0 ? 1 : -1)); G.quad4('trimstone', p(a, r * q0, d0), p(b, r * q0, d0), p(b, r * q1, d1), p(a, r * q1, d1), FWD, { ...S, k: k * l }); } };
    ring(0.975, 1.03, 1, 9, 0.62); ring(1.03, 1.17, 9, 9, 1.02); ring(1.17, 1.22, 9, 4, 0.72); ring(1.22, 1.33, 4, 4, 0.92); ring(1.33, 1.36, 4, 0, 0.66);
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * 6.2832, c = p(a, r * 1.1, 10.6), e = r * 0.034; G.poly('trimstone', [0, 1, 2, 3, 4, 5].map((k) => [c[0] + Math.cos(k * 1.047) * e, c[1] + Math.sin(k * 1.047) * e, c[2]]), FWD, { ...S, k: 1.22 }); }
    if (lit) { fx(G).glows.push({ x, y, z: z - 22, r: r * 2.1, c: [1, 0.56, 0.36], a: 0.2 }); }
  },
  /** A leaded window in a deep stone frame and the valley behind it, under this night's own moon (replaces the flat pane of props8.js: same call). { w, h, y0 (sill), leaves: false | 'open' | 'shut', moon: true = the part of the view with the moon in it, flip } The live leaves are the piece `ironleaves` */
  nightwindow(G, x, y, z, o = {}) {
    const w = o.w ?? 84, h = o.h ?? 132, y0 = y + (o.y0 ?? 84), y1 = y0 + h, x0 = x - w / 2, x1 = x + w / 2, S = { vary: 0.14 }, red = night(o), m = 8, sp = w * 0.28, top = (s) => 1 - sp / h * (1 - Math.sqrt(Math.max(0, 1 - (2 * s - 1) * (2 * s - 1)))), D = 5;   // the glass lies D behind the wall's face: its frame is seen from the side
    const P = (s, t) => [x0 + w * s, y0 + h * top(s) * t, z - 0.8], sub = o.moon ? [0, 0, 1, 1] : [0, 0, 0.66, 0.68], R = ART[red ? 'window_now' : 'window97'], uv = (s, t) => { let a = sub[0] + (sub[2] - sub[0]) * s; const b = sub[1] + (sub[3] - sub[1]) * top(s) * t; if (o.flip) a = 1 - a; return [R[0] + (R[2] - R[0]) * a, R[3] - (R[3] - R[1]) * b]; }, E = { emis: o.dim ?? (red ? 0.86 : 1.2), tint: red ? [1, 0.86, 0.9] : [0.92, 0.98, 1.05] };
    for (let i = 0; i < m; i++) { const a = i / m, b = (i + 1) / m; G.quad4('art', P(a, 0), P(b, 0), P(b, 1), P(a, 1), FWD, { vary: 0, keep: true, ...E, uv: [uv(a, 0), uv(b, 0), uv(b, 1), uv(a, 1)] }); }
    if (o.disc) {   // the moon itself, large enough to be read from the far side of a room: the disc, the side that is lost leaning to the left (disc = its radius in the window's width; at = [s, t], only without `moon`: with it the disc lies on the painted moon)
      const [ms, mt] = o.moon ? [0.72, 0.775] : o.at ?? [0.6, 0.7], mx = x0 + w * ms, my = y0 + h * mt, r = w * o.disc, C = red ? [1.08, 0.36, 0.25] : [0.94, 0.98, 1.08], D0 = red ? [0.36, 0.125, 0.14] : [0.2, 0.3, 0.42], n = 26, m = 7, q = (i, f, d) => [mx + Math.cos(i / n * 6.2832) * r * f, my + Math.sin(i / n * 6.2832) * r * f, z - d];
      const sea = [[-0.3, 0.34, 0.34], [0.18, 0.4, 0.26], [0.34, 0.02, 0.3], [-0.08, -0.16, 0.26], [-0.46, -0.1, 0.2], [0.12, -0.56, 0.2]], st = (a, b, t) => { const v = Math.max(0, Math.min(1, (t - a) / (b - a))); return v * v * (3 - 2 * v); };
      const face = (p) => {   // the light falls from the lower right: the side that is lost goes over into the night, no edge; five dark seas; the rim a little deeper
        const a = (p[0] - mx) / r, b = (p[1] - my) / r, d = a * a + b * b, l = st(-0.98, -0.42, a * 0.8 - b * 0.6 + 0.12 * (1 - d)); let k = 1.02 - 0.2 * d * d; for (const [sx, sy, sr] of sea) k -= 0.27 * Math.max(0, 1 - ((a - sx) ** 2 + (b - sy) ** 2) / (sr * sr));
        return [D0[0] + (C[0] * k - D0[0]) * l, D0[1] + (C[1] * k * (0.9 + 0.1 * k) - D0[1]) * l, D0[2] + (C[2] * k - D0[2]) * l]; };
      // MEND2: no ring of haze round it (its last ring was one flat colour, darker than the painted sky: a disc like a sticker). The disc lies on the painted moon, whose own lit clouds are its glow; the lost side goes over into the colour of that sky; the window's leads run on before it
      const lead = { emis: 1, tint: red ? [0.42, 0.12, 0.11] : [0.24, 0.33, 0.42], vary: 0, keep: true }, U = 500, V = 738, sl = 0.7206, gap = 98.4;
      if (o.moon) for (const s of [1, -1]) for (let c = (s > 0 ? 249.3 : 436.7) - 6 * gap; c < 1100; c += gap) {   // both families of the painted lattice, cut at the disc
        const at = (v) => [x0 + (c + s * sl * v) / U * w - mx, y0 + (1 - v / V) * h - my], a = at(0), b = at(V), dx = b[0] - a[0], dy = b[1] - a[1], q2 = Math.hypot(dx, dy), ux = dx / q2, uy = dy / q2, t0 = -(a[0] * ux + a[1] * uy), px = a[0] + ux * t0, py = a[1] + uy * t0, e = r * r - px * px - py * py; if (e <= 4) continue;
        const l = Math.sqrt(e), k = 0.4, X = (t, n1) => [mx + px + ux * t - uy * n1, my + py + uy * t + ux * n1, z - 1.7]; G.quad4('white', X(-l, k), X(l, k), X(l, -k), X(-l, -k), FWD, lead);
      }
      for (let i = 0; i < n; i++) { for (let j = 0; j < m; j++) { const f = j / m, g = (j + 1) / m; if (j === 0) G.tri('white', [mx, my, z - 1.3], q(i, g, 1.3), q(i + 1, g, 1.3), FWD, { emis: face, vary: 0, keep: true }); else G.quad4('white', q(i, f, 1.3), q(i + 1, f, 1.3), q(i + 1, g, 1.3), q(i, g, 1.3), FWD, { emis: face, vary: 0, keep: true }); } }
    }
    const sh = { emis: 1, tint: red ? [0.035, 0.03, 0.045] : [0.03, 0.038, 0.06], keep: true, vary: 0 }; G.quad4('white', [x0, y0, z - 1.2], [x0 + D, y0, z - 1.2], [x0 + D, y1 - sp, z - 1.2], [x0, y1 - sp, z - 1.2], FWD, sh);   // the depth of the wall: the side turned from the eye is dark
    G.box('trimstone', x0 - 10, y0, z - 7, x0, y1 - sp, z, { faces: 'FLR', ...S }); G.box('trimstone', x1, y0, z - 7, x1 + 10, y1 - sp, z, { faces: 'FLR', ...S }); G.box('trimstone', x0 - 15, y0 - 11, z - 14, x1 + 15, y0, z, { faces: 'FLRT', ...S, k: 1.1 });
    for (let i = 0; i < m; i++) { const p = P(i / m, 1), q = P((i + 1) / m, 1), f = 1.24, l = 10 * Math.sin(i / m * Math.PI), e = 10 * Math.sin((i + 1) / m * Math.PI); G.quad4('trimstone', [p[0], p[1], z - 7], [q[0], q[1], z - 7], [x + (q[0] - x) * f, q[1] + e, z - 7], [x + (p[0] - x) * f, p[1] + l, z - 7], FWD, { ...S, k: 1.06 }); G.quad4('trimstone', [p[0], p[1], z - 0.8], [q[0], q[1], z - 0.8], [q[0], q[1], z - 7], [p[0], p[1], z - 7], [0, -1, -0.4], { ...S, keep: true, k: 0.4 }); }
    const I = { tint: IRON, vary: 0, keep: true, k: 0.42 }; for (const f of [0.34, 0.66]) G.tube('metal', [x0, y0 + h * f, z - 3], [x1, y0 + h * f, z - 3], 1.3, 1.3, 4, I);
    if (o.leaves) PROPS.ironleaves(G, x, y, z, { ...o, phase: o.leaves === 'shut' ? 1 : 0 });
  },
  /** Painted stars in an arched niche (behind an altar), out of the wall painting's own sky. (x = its middle, y = its foot, z = its wall) { w = 108, h = 104 } */
  starniche(G, x, y, z, o = {}) {
    const w = o.w ?? 108, h = o.h ?? 104, old = night(o), sp = w * 0.39, m = 8, top = (s) => 1 - sp / h * (1 - Math.sqrt(Math.max(0, 1 - (2 * s - 1) * (2 * s - 1)))), R = ART.fresco, b = [0.1, 0.62, 0.5, 0.92], uv = (s, t) => [R[0] + (R[2] - R[0]) * (b[0] + (b[2] - b[0]) * s), R[3] - (R[3] - R[1]) * (b[1] + (b[3] - b[1]) * t)], P = (s, t) => [x - w / 2 + w * s, y + h * t, z - 0.8];
    for (let i = 0; i < m; i++) for (let j = 0; j < 2; j++) { const a = i / m, c = (i + 1) / m, T = (s, k) => top(s) * k / 2; G.quad4('art', P(a, T(a, j)), P(c, T(c, j)), P(c, T(c, j + 1)), P(a, T(a, j + 1)), FWD, { vary: 0, keep: true, tint: old ? [0.8, 0.8, 0.95] : [1.35, 1.35, 1.5], uv: [uv(a, T(a, j)), uv(c, T(c, j)), uv(c, T(c, j + 1)), uv(a, T(a, j + 1))] }); }
  },
  /** What a hundred years took off a whitewashed wall (replaces the stickers of props8.js: same call): few places, of very different size, the largest low down where the damp stands; what fell lies at the wall's foot. { w, h, n, size, seed, side, off, foot, heap } */
  whitefall(G, x, y, z, o = {}) {
    const w = o.w ?? 300, h = o.h ?? 180, n = Math.max(1, Math.round((o.n ?? 4) / 2.6)), sd = o.seed ?? Math.round(x + z), side = o.side ?? 'F';
    for (let i = 0; i < n; i++) {
      const t = hash(i, sd + 3), R = (o.size ?? 46) * (i % 3 === 0 ? 1.25 + 0.5 * t : 0.5 + 0.45 * t), u = w * (i + 0.18 + 0.64 * hash(sd, i)) / n, v = Math.min(h - R * 0.5, i % 3 === 0 ? R * 0.5 + h * 0.14 * hash(i, 8) : h * (0.3 + 0.7 * hash(i * 3.3, sd + 2))); if ((o.off ?? []).some(([a, b]) => u > a - R * 1.2 && u < b + R * 1.2)) continue;
      const at = side === 'F' ? [x + u, y + v, z] : [x, y + v, z + u]; PROPS.brickfall(G, at[0], at[1], at[2], { size: R, seed: sd * 3 + i * 5, side, wide: 0.95 + 0.5 * hash(i, 12), high: 0.75 + 0.3 * hash(i, 13), tint: o.tint, skin: o.skin });
      if (side !== 'F' || o.heap === false || i % 3) continue;
      for (let k = 0; k < 9; k++) { const px = at[0] + (hash(k, i + sd) - 0.5) * R * 2.6, c = hash(i, k * 1.7 + sd), pz = z - 9 - 40 * c * c, a = hash(k, sd) * 6.28, r = 3 + 6 * hash(sd, k + i), h1 = 1.4 + r * 0.42, y0 = y - (o.foot ?? 30), q = [0, 1, 2, 3].map((j) => [px + Math.cos(a + j * 1.57) * r * (0.7 + 0.5 * hash(j, k)), y0 + 0.3, pz + Math.sin(a + j * 1.57) * r * 0.8]), T = [px, y0 + h1, pz]; for (let j = 0; j < 4; j++) { const p = q[j], e = q[(j + 1) % 4], m = [(p[0] + e[0]) / 2 - px, 0.8 * r, (p[2] + e[2]) / 2 - pz], l = Math.hypot(...m) || 1; if (m[2] > r * 0.5) continue; G.tri(k % 4 ? 'lime' : 'oldbrick', p, e, T, m.map((d) => d / l), { vary: 0.1, keep: true, k: k % 4 ? 0.86 : 0.9 }); } }
    }
  },
  /** A small looking-glass in an oak frame (replaces the blank pane of props8.js: same call). What stands in it is the leaded window on the other side of the room, dim, and a slant of light. { w, h, y0, cracked } */
  smallmirror(G, x, y, z, o = {}) {
    const w = o.w ?? 34, h = o.h ?? 46, y0 = y + (o.y0 ?? 84), old = night(o), x0 = x - w / 2, W = wallPlane(x, y0, z), F = { tint: old ? [0.42, 0.4, 0.44] : [0.8, 0.62, 0.5], vary: 0.1 }, sd = Math.round(x) % 7, q = 0.3 + 0.1 * (sd % 3), T = old ? [0.34, 0.42, 0.56] : [0.62, 0.62, 0.72], G1 = (s, t) => [x0 + w * s, y0 + h * t, z - 5.6];
    bar(G, W, -w / 2 - 5, w / 2 + 5, h, h + 5, 0, 7, 'timber', { ...F, k: 1.1 }); bar(G, W, -w / 2 - 6, w / 2 + 6, -5.5, 0, 0, 8, 'timber', { ...F, k: 0.95, under: true }); for (const s of [-1, 1]) bar(G, W, s < 0 ? -w / 2 - 5 : w / 2, s < 0 ? -w / 2 : w / 2 + 5, 0, h, 0, 7, 'timber', F);
    pic(G, 'window97', (s, t) => [x0 + w * s, y0 + h * t, z - 5.3], FWD, { nu: 2, nv: 3, sub: [q * 0.4, 0.22, q * 0.4 + 0.62, 0.86], flip: sd % 2 === 0, emis: 1, tint: T, k: 1 });
    for (const [a, b, e] of [[0.1, 0.3, 0.1], [0.36, 0.42, 0.075]]) G.quad4('white', G1(a, 0.02), G1(b, 0.02), G1(Math.min(0.98, b + 0.42), 0.98), G1(Math.min(0.9, a + 0.42), 0.98), FWD, { emis: (p) => { const f = (p[1] - y0) / h; return old ? [e * 0.5 + 0.05 * f, e * 0.62 + 0.07 * f, e * 0.8 + 0.1 * f] : [e + 0.12 * f, e * 0.94 + 0.11 * f, e * 0.86 + 0.12 * f]; }, keep: true });
    if (o.cracked) { const c = [x + w * 0.1, y0 + h * 0.6]; for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.2, R = Math.min(w * 0.6, h * 0.5) * (0.6 + 0.6 * hash(i, 2)), e = [Math.max(x0, Math.min(x0 + w, c[0] + Math.cos(a) * R)), Math.max(y0, Math.min(y0 + h, c[1] + Math.sin(a) * R * 1.4))]; G.tri('white', [c[0], c[1], z - 6.1], [e[0], e[1], z - 6.1], [e[0] + 0.9, e[1] + 0.9, z - 6.1], FWD, { emis: 1, tint: [0.5, 0.57, 0.68], keep: true, vary: 0 }); } }
  },
  /** The harvest on the floor: three ribbed pumpkins with dry stalks and two sheaves (replaces the glowing ones of props2.js: same call) */
  harvest(G, x, y, z, o = {}) {
    const s = (o.h ?? 46) / 46, m = 9, rows = [[0.3, 0.02], [0.92, 0.32], [1, 0.72], [0.8, 1.12], [0.24, 1.26]];
    for (const [dx, dz, k, c] of [[-18, -4, 1, 0], [2, -10, 0.8, 1], [-4, 6, 1.15, 2]]) {
      const cx = x + dx * s, cz = z + dz * s, r = 11.5 * s * k, C = [[0.8, 0.44, 0.17], [0.74, 0.5, 0.24], [0.68, 0.36, 0.15]][c], P = (i, j) => { const a = i / (2 * m) * 6.2832 + c, g = i % 2 ? 0.88 : 1, q = r * rows[j][0] * g; return [cx + Math.cos(a) * q, y + r * rows[j][1] * (0.98 + 0.02 * g), cz + Math.sin(a) * q]; };
      for (let i = 0; i < 2 * m; i++) for (let j = 0; j < 4; j++) { const a = (i + 0.5) / (2 * m) * 6.2832 + c, up = [-0.5, 0, 0.4, 0.9][j], n = [Math.cos(a) * (1 - Math.abs(up) * 0.5), up, Math.sin(a) * (1 - Math.abs(up) * 0.5)]; if (n[2] > 0.5 && up < 0.8) continue; const e = [0.6, 0.6, 0.6], f = [1.04, 1.04, 1.04], A = i % 2 ? e : f, B = i % 2 ? f : e; G.quad4('white', P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), n, { tint: C, vary: 0.05, keep: true, mul: [A, B, B, A] }); }
      const t = y + r * 1.2; G.tube('timber', [cx, t, cz], [cx + 1.4 * s, t + r * 0.3, cz - s], 2 * s, 1.4 * s, 5, { keep: true, tint: [0.42, 0.4, 0.26], vary: 0.1 }); G.tube('timber', [cx + 1.4 * s, t + r * 0.3, cz - s], [cx + 5 * s, t + r * 0.42, cz - 2 * s], 1.4 * s, 1.1 * s, 4, { keep: true, tint: [0.42, 0.4, 0.26], vary: 0.1 });
    }
    // MEND3: three sheaves leaning together: the stalks run up and down (the straw piece of the sheet lies on its side), splay at the foot, are tied at the waist and end in a ragged crown of ears (two smooth tubes stood here and read as a pair of boots)
    const TS = TRIM.straw, K = 8, SR = [[8.6, 0], [4.7, 19], [7.6, 31], [10.6, 41]], sm = (k) => [k, k * 0.98, k * 0.94];
    [[18, -5, 0.96, 4, 1.5], [36, -7, 1.02, -5, 1.5], [28, 5, 1.1, 0, -4]].forEach(([dx, dz, k, lx, lz], q) => {
      const cx = x + dx * s, cz = z + dz * s, kk = s * k, T = [[0.8, 0.7, 0.5], [0.72, 0.62, 0.44], [0.86, 0.75, 0.52]][q], P = (i, j) => { const a = (i % K) / K * 6.2832 + q, r = SR[j][0] * kk * (1 + 0.22 * (hash(i % K + q * 9, j) - 0.5)), h = SR[j][1] * kk + (j === 3 ? (hash(q + 3, i % K) - 0.35) * 8 * kk : 0), t = h / (40 * kk); return [cx + Math.cos(a) * r + lx * s * t, y + h, cz + Math.sin(a) * r + lz * s * t]; };
      for (let i = 0; i < K; i++) { const a = (i + 0.5) / K * 6.2832 + q; if (Math.sin(a) > 0.6) continue; const u0 = (i % 3) / 3.2, f = (c, d) => [TS[0] + c * (TS[2] - TS[0]), TS[1] + d * (TS[3] - TS[1])];
        for (let j = 0; j < 3; j++) { const c0 = [0.05, 0.4, 0.66][j], c1 = [0.4, 0.66, 0.95][j], m = [[0.62, 0.86], [0.7, 1], [1, 1.2]][j]; G.quad4('straw', P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), [Math.cos(a), [0.1, -0.15, -0.2][j], Math.sin(a)], { tint: T, vary: 0.2, keep: true, uv: [f(c0, u0), f(c0, u0 + 0.3), f(c1, u0 + 0.3), f(c1, u0)], mul: [sm(m[0]), sm(m[0]), sm(m[1]), sm(m[1])] }); }
        const A = P(i, 1), B = P(i + 1, 1), o = (p, d) => [cx + (p[0] - cx) * 1.12, p[1] + d * kk, cz + (p[2] - cz) * 1.12]; G.quad4('white', o(A, -1.4), o(B, -1.4), o(B, 1.8), o(A, 1.8), [Math.cos(a), 0, Math.sin(a)], { tint: [0.3, 0.22, 0.13], vary: 0.2, keep: true }); }
      { const c = []; for (let i = 0; i < K; i++) { const p = P(i, 3); c.push([p[0], y + 37 * kk, p[2]]); } G.poly('white', c, [0, 1, 0], { tint: [0.34, 0.26, 0.14], vary: 0.2 }); }
      for (let i = 0; i < 13; i++) {   // the ears: each a slim kite that nods outwards
        const a = i * 2.4 + q, rr = (3 + 7.4 * ((i * 0.618) % 1)) * kk, bx = cx + lx * s + Math.cos(a) * rr, bz = cz + lz * s + Math.sin(a) * rr, by = y + (36 + 4 * hash(i, q)) * kk, out = 0.35 + rr / (13 * kk), ex = bx + Math.cos(a) * 5.5 * kk * out, ez = bz + Math.sin(a) * 5.5 * kk * out, ey = by + (12.5 - 4 * out + 3 * hash(q, i)) * kk, mx = (bx + ex) / 2, my = (by + ey) / 2 + 1.6 * kk, mz = (bz + ez) / 2, w = 1.7 * kk, c = 0.86 + 0.34 * hash(i, 5 + q);
        G.quad4('white', [bx, by, bz], [mx + w, my, mz], [ex, ey, ez], [mx - w, my, mz], [0, 0.35, -0.94], { tint: [0.78 * c, 0.6 * c, 0.33 * c], vary: 0.1, keep: true });
      }
    });
    if (G.fx) G.fx.shadows.push({ x, y, z, rx: 40 * s, rz: 16 * s, a: 0.4 });
  },
  /**
   * A broad jamb stone beside a doorway that faces the camera, with names cut into it from top to bottom: those of older years are worn to scratches; the last four, cut after that evening of 1697, can be read
   * (DEAD_1697; o.fresh === false = 1697 itself: their place is still empty). (x = its middle, z = the middle of the wall) { w = 58, h = 126, d = 50, fresh }
   */
  namestone(G, x, y, z, o = {}) {
    const w = o.w ?? 58, h = o.h ?? 126, d = (o.d ?? 50) / 2, S = { vary: 0.08 }, l0 = G.lift; G.box('trimstone', x - w / 2, y, z - d, x + w / 2, y + h, z + d, { faces: 'FLRT', cell: 200, ...S }); G.box('trimstone', x - w / 2 - 5, y + h, z - d - 5, x + w / 2 + 5, y + h + 9, z + d + 5, { faces: 'FLRT', ...S, k: 1.1 }); G.box('trimstone', x - w / 2 - 5, y, z - d - 5, x + w / 2 + 5, y + 11, z + d, { faces: 'FLRT', ...S, k: 0.95 });
    G.lift = false; const x0 = x - w / 2 + 7, x1 = x + w / 2 - 7, f = z - d - 0.7;
    for (let r = 0; r < 4; r++) { const yy = y + h - 9 - r * 8.6; let u = x0 + 4 * hash(r, 3); for (let i = 0; i < 2 && u < x1 - 5; i++) { const L = Math.min(x1 - u, i ? 9 + 14 * hash(r, i + 5) : 11 + 12 * hash(i, r)); for (let k = 0; k < L / 2.6; k++) { const v = 2.6 + 2.8 * hash(k * 1.9 + r, i), a = u + k * 2.6; G.quad('white', [a, yy - v / 2, f], [1.15, 0, 0], [0, v, 0], FWD, { tint: [0.17, 0.17, 0.18], vary: 0, keep: true }); } u += L + 6; } }
    if (o.fresh !== false) { const e = 10.4, gap = 3.6, pale = night(o) ? [0.56, 0.56, 0.58] : [0.62, 0.56, 0.44];
      const cut = (a, c, wd, dz, t, em) => { const dx = c[0] - a[0], dy = c[1] - a[1], n = Math.hypot(dx, dy) || 1, px = -dy / n * wd / 2, py = dx / n * wd / 2; G.quad4('white', [a[0] - px, a[1] - py, f - dz], [a[0] + px, a[1] + py, f - dz], [c[0] + px, c[1] + py, f - dz], [c[0] - px, c[1] - py, f - dz], FWD, { tint: t, vary: 0, keep: true, ...(em ? { emis: 1 } : {}) }); };
      DEAD_1697.forEach((nm, r) => { const top = y + h - 45 - r * 14.6, L = [...nm], wd = L.length * e + (L.length - 1) * gap; L.forEach((ch, i) => { const ux = x - wd / 2 + i * (e + gap) + (hash(r, i) - 0.5) * 0.8, uy = top - e + (hash(i, r + 4) - 0.5) * 0.7; for (const [p, q] of hangul(ch)) { const m = ([a, b2]) => [ux + a * e, uy + b2 * e]; cut([m(p)[0] + 0.45, m(p)[1] - 0.45], [m(q)[0] + 0.45, m(q)[1] - 0.45], 1.25, 0, [0.09, 0.09, 0.1]); cut(m(p), m(q), 1.05, 0.12, pale, true); } }); }); }
    G.lift = l0;
  },
});
