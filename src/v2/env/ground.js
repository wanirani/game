// GROUND (3D edition, round 2; docs/v2/ENV_KIT.md 26): where two floors meet, water that lies on them, and what grows and lies along their edges.
// Owner: "everything fit for a 3D game, with detail". A paved strip used to end in a ruler-straight edge and stepped corners, like a carpet. Now:
//   the contour   between two floor materials is an irregular line (marching squares over a noisy distance field), rounded at the corners
//   the stones    of the harder floor stand over that line WHOLE, cut along the outlines painted in their own texture (stones.js), a little above the earth, with a
//                 dark foot; tonight some lie outside, cracked and shifted, with grit; in 1697 a paved strip has a laid kerb instead
//   the water     a puddle is a dark wet rim in the floor's own material and a surface with the sky's colour (its moving glint is the ground sticker 'puddle')
// Static geometry with baked light like the rest of the kit. Only with stage.wear ('now' | 'past'): a stage without it builds exactly as before.
// HEIGHTS: nothing of this is higher than 1.35 over the walking floor. Ground stickers and shadows (0.6 .. 0.9 up, pulled 3 .. 4 towards the camera) stay on top of it.
import { hash, vnoise, sm } from './geo.js';
import { KMATS } from './mats.js';
import { STONES } from './stones.js';
import { WEAR } from './wear.js';

/** which floor lies over which where they meet: stones end, earth covers */
export const HARD = { flags: 5, slabs: 4.6, moss: 4.5, trimstone: 5, cobble: 4, cobble2: 4, planks: 3.4, cellar: 3, cobworn: 2, quarry: 4, chess: 4.6, soil: 1, dirt: 1, sod: 1 };
const UP = [0, 1, 0];
const area2 = (P) => { let a = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return a; };
/** keep the part of a polygon [[x, z]] inside a rectangle */
function clipRect(P, R) {
  for (const [ax, lim, sg] of [[0, R.x0, 1], [0, R.x1, -1], [1, R.z0, 1], [1, R.z1, -1]]) {
    const o = []; let any = false; for (const p of P) if ((p[ax] - lim) * sg < 0) { any = true; break; }
    if (!any) continue;
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], da = (a[ax] - lim) * sg, db = (b[ax] - lim) * sg; if (da >= 0) o.push(a); if ((da < 0) !== (db < 0)) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
    P = o; if (P.length < 3) return null;
  }
  return P;
}
/**
 * signed distance inside a strip (positive = in), with a ragged edge. A side that lies on the floor's own edge is open (no border there).
 * q = { x0, x1, z0, z1, rag }, R = the floor's rectangle
 */
function fieldOf(q, R, round) {
  const L = q.x0 > R.x0 + 1, Ri = q.x1 < R.x1 - 1, F = q.z0 > R.z0 + 1, B = q.z1 < R.z1 - 1, r = round;
  return (x, z) => {
    const dx = Math.min(L ? x - q.x0 : 1e4, Ri ? q.x1 - x : 1e4), dz = Math.min(F ? z - q.z0 : 1e4, B ? q.z1 - z : 1e4);
    let d = Math.min(dx, dz); if (r && dx < r && dz < r) d = Math.min(d, r - Math.hypot(r - dx, r - dz));
    return q.rag ? d + q.rag * ((vnoise(x / 74 + 3.3, z / 74 + 9.1) - 0.5) * 1.15 + (vnoise(x / 21 + 1.7, z / 21 + 5.9) - 0.5) * 0.5) : d;
  };
}
/** a stone of the texture lies at tile (i, j): its corners in the world. Texture u = x / T, v = -z / T (geo.js: the projection of every floor) */
const place = (q, i, j, T) => { const o = []; for (let k = 0; k < q.length; k += 2) o.push([(q[k] + i) * T, -(q[k + 1] + j) * T]); return o; };

/** a flat ring of water dark round a polygon / the foot of a stone: from the edge (y1) down and out to the ground */
function foot(G, mat, P, c, y0, y1, out, o) {
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length]; let nx = b[1] - a[1], nz = a[0] - b[0]; const l = Math.hypot(nx, nz); if (l < 1.5) continue; nx /= l; nz /= l;
    if (nx * ((a[0] + b[0]) / 2 - c[0]) + nz * ((a[1] + b[1]) / 2 - c[1]) < 0) { nx = -nx; nz = -nz; }
    if (nz > 0.3) continue;                                                    // the far side: the camera never sees it
    const A = [a[0], y1, a[1]], B = [b[0], y1, b[1]], C = [b[0] + nx * out, y0, b[1] + nz * out], D = [a[0] + nx * out, y0, a[1] + nz * out];
    G.quad4(mat, A, B, C, D, [nx * 0.3, 0.9, nz * 0.3], { ...o, keep: true, ua: [1, 0, 0], va: [0, 0, 1], mul: [[0.3, 0.3, 0.32], [0.3, 0.3, 0.32], [0.86, 0.86, 0.86], [0.86, 0.86, 0.86]] });
  }
}
/** the top of a stone: a fan, lighter at its near edge when it stands up */
function lid(G, mat, P, y, o, from = null) {
  const M = G._m(mat), T = M.tile, uv = (p) => [p[0] / T, -p[1] / T], S = from ?? P, bu = Math.floor(S[0][0] / T), bv = Math.floor(-S[0][1] / T), U = S.map((p) => { const t = uv(p); return [t[0] - bu, t[1] - bv]; });
  for (let i = 1; i + 1 < P.length; i++) G.tri(mat, [P[0][0], y, P[0][1]], [P[i][0], y, P[i][1]], [P[i + 1][0], y, P[i + 1][1]], UP, { ...o, uv: [U[0], U[i], U[i + 1]] });
}

/**
 * Whole stones of `mat` along the line g(x, z) = 0 (g > 0: the paved side). R = where they may lie, soft = the earth they lie on.
 * o = { y, shade, seed, stray (0..1: how many lie outside), depth (how far inside the line they start: the painted floor takes over there), skip(x, z) }
 */
export function edgeStones(G, mat, soft, g, R, o) {
  const M = G._m(mat), Q = STONES[M.tex]; if (!Q || M.reg) return 0;
  const T = M.tile, now = WEAR.age === 'now', i0 = Math.floor(R.x0 / T) - 1, i1 = Math.floor(R.x1 / T) + 1, j0 = Math.floor(-R.z1 / T) - 1, j1 = Math.floor(-R.z0 / T) + 1, big = M.tex === 'k_flag' || M.tex === 'flag', so0 = { vary: 0.22, shade: o.shade };
  let n = 0;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let k = 0; k < Q.length; k++) {
    const W0 = place(Q[k], i, j, T); let cx = 0, cz = 0; for (const p of W0) { cx += p[0]; cz += p[1]; } cx /= W0.length; cz /= W0.length;
    if (cx < R.x0 || cx > R.x1 || cz < R.z0 || cz > R.z1) continue;
    const rad = Math.sqrt(Math.abs(area2(W0)) / 2 / 3.1416), v = g(cx, cz), h = hash(cx * 0.31 + k, cz * 0.17);
    if (v > o.depth + rad || v < -rad * (big ? 1.0 : 2.6)) continue;           // the painted floor has it / too far out
    if (v < -rad * 0.15 && h > o.stray * (1 + v / (rad * (big ? 1.3 : 2.8)))) continue;
    if (o.skip && o.skip(cx, cz)) continue;
    let P = clipRect(W0, R); if (!P) continue;
    const L = G.litAt(cx, o.y, cz), so = { ...so0, L }, s0 = o.shade ? o.shade(cx, o.y, cz) : 1, sl = big ? so0 : { vary: 0.22, L: [L[0] * s0, L[1] * s0, L[2] * s0] };
    const lift = big ? 0.55 + 0.75 * hash(cz, k + cx) : 0.45 + 0.5 * h, y = o.y + lift, kk = { ...sl, k: 0.97 + 0.12 * hash(k + cx, cz) };
    if (now && big && v < rad * 0.5 && h < 0.42 && P.length > 5) {             // tonight: cracked through, its outer half slipped away
      const m = 1 + ((h * 97) | 0) % 2, a = P.slice(m, m + (P.length >> 1) + 1), b = [...P.slice(m + (P.length >> 1)), ...P.slice(0, m + 1)];
      for (const [H, s] of [[a, 1], [b, -1]]) { const c = [0, 0]; for (const p of H) { c[0] += p[0] / H.length; c[1] += p[1] / H.length; } const dx = (c[0] - cx) * 0.07, dz = (c[1] - cz) * 0.07, t = (h - 0.2) * 0.16 * s, D = H.map((p) => [c[0] + (p[0] - c[0]) * 0.97 - (p[1] - c[1]) * t + dx, c[1] + (p[1] - c[1]) * 0.97 + (p[0] - c[0]) * t + dz]); lid(G, mat, D, y - (s < 0 ? 0.3 : 0), kk, H); foot(G, soft, D, [c[0] + dx, c[1] + dz], o.y + 0.1, y - (s < 0 ? 0.3 : 0), 2.6, so); }
    } else { lid(G, mat, P, y, kk); if (big || h < 0.6) foot(G, soft, P, [cx, cz], o.y + 0.1, y, big ? 2.6 : 1.7, so); }
    n++;
  }
  return n;
}
/** grit: broken bits of the paving beside its edge (small low wedges); count per 100 px of line */
function grit(G, mat, g, R, o, per) {
  const st = 26; let n = 0;
  for (let x = R.x0 + 8; x < R.x1 - 8; x += st) for (let z = R.z0 + 8; z < R.z1 - 8; z += st) {
    const h = hash(x * 1.3, z * 0.7); if (h > per) continue; const px = x + (hash(z, x) - 0.5) * st, pz = z + (hash(x + 5, z) - 0.5) * st, v = g(px, pz);
    if (v > 6 || v < -52 || (o.skip && o.skip(px, pz))) continue;
    const r = 2.2 + 4.2 * hash(px, pz) * (1 + v / 70), a = h * 40, P = [0, 1, 2, 3].map((i) => { const b = a + i * 1.5708 + (hash(i, px) - 0.5) * 0.7, q = r * (0.75 + 0.5 * hash(pz, i)); return [px + Math.cos(b) * q, pz + Math.sin(b) * q * 0.85]; });
    const L = G.litAt(px, o.y, pz); lid(G, mat, P, o.y + 1.1, { vary: 0.2, shade: o.shade, k: 1.02, L }); foot(G, mat, P, [px, pz], o.y + 0.05, o.y + 1.1, 1.2, { vary: 0, shade: o.shade, k: 0.8, L }); n++;
  }
  return n;
}
/** earth creeping over the stones: ragged tongues of the soft floor laid over the line, their rim in shadow colour */
function creep(G, soft, g, R, o, per) {
  const st = 58;
  for (let x = R.x0 + 14; x < R.x1 - 14; x += st) for (let z = R.z0 + 14; z < R.z1 - 14; z += st) {
    if (hash(x * 0.9 + 3, z * 1.1) > per) continue; const px = x + (hash(z + 1, x) - 0.5) * st, pz = z + (hash(x, z + 9) - 0.5) * st, v = g(px, pz);
    if (v < -6 || v > 20 || (o.skip && o.skip(px, pz))) continue;
    const n = 9, w = 16 + 20 * hash(px, pz + 3), rim = []; for (let i = 0; i <= n; i++) { const a = (i % n) / n * 6.2832, r = w * (0.55 + 0.6 * hash(px + (i % n) * 3.7, pz)); rim.push([Math.min(R.x1, Math.max(R.x0, px + Math.cos(a) * r)), Math.min(R.z1, Math.max(R.z0, pz + Math.sin(a) * r * 0.72))]); }
    for (let i = 0; i < n; i++) G.tri(soft, [px, o.y + 1.34, pz], [rim[i][0], o.y + 1.2, rim[i][1]], [rim[i + 1][0], o.y + 1.2, rim[i + 1][1]], UP, { vary: 0.2, shade: o.shade, mul: [[1.08, 1.1, 1.02], [0.86, 0.88, 0.82], [0.86, 0.88, 0.82]] });
  }
}
/** the laid kerb of a kept pavement (1697): long dressed stones along every side of the strip that has a border */
function kerbOf(G, q, R, o) {
  const w = 9, S = [];
  if (q.z0 > R.z0 + 1) S.push([q.x0, q.z0 - w / 2, 1, 0, q.x1 - q.x0]); if (q.z1 < R.z1 - 1) S.push([q.x0, q.z1 + w / 2, 1, 0, q.x1 - q.x0]);
  if (q.x0 > R.x0 + 1) S.push([q.x0 - w / 2, q.z0, 0, 1, q.z1 - q.z0]); if (q.x1 < R.x1 - 1) S.push([q.x1 + w / 2, q.z0, 0, 1, q.z1 - q.z0]);
  for (const [sx, sz, ux, uz, len] of S) for (let u = 0, i = 0; u < len - 4; i++) {
    let L = 40 + 26 * hash(sx + i * 3.1, sz + u); if (len - u - L < 26) L = len - u; const a = u + 0.8, b = u + L - 0.8, j = (hash(i, sx + sz) - 0.5) * 1.6, hw = w / 2 - 0.4; u += L;
    const P = ux ? [[sx + a, sz - hw + j], [sx + b, sz - hw + j], [sx + b, sz + hw + j], [sx + a, sz + hw + j]] : [[sx - hw + j, sz + a], [sx + hw + j, sz + a], [sx + hw + j, sz + b], [sx - hw + j, sz + b]], c = [(P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2];
    if (o.skip && o.skip(c[0], c[1])) continue;
    const y = o.y + 1.1 + 0.2 * hash(c[0], c[1]); lid(G, 'trimstone', P, y, { vary: 0.12, shade: o.shade, k: 0.94 + 0.14 * hash(i, sz) }); foot(G, 'stone', P, c, o.y + 0.1, y, 1.5, { vary: 0.1, shade: o.shade });
  }
}

/** MEND 2: the turf beside a trodden path (strip edge: 'turf'): it hangs over the path in tongues and blades and throws a thin shadow on it, instead of one printed floor cut off at another. line = the pieces of the outline */
function turf(G, d, D, o) {
  const path = d.out ? d.q.mat : d.hard, soft = d.soft, sg = d.out ? 1 : -1;
  for (const [a, b] of d.line) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (L < 1 || o.skip(mx, mz) || D.some((e) => e !== d && e.f(mx, mz) > 0)) continue;
    let nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L; if ((d.f(mx + nx * 3, mz + nz * 3) - d.f(mx - nx * 3, mz - nz * 3)) * sg < 0) { nx = -nx; nz = -nz; }   // n = towards the path
    const S = { shade: o.shade, vary: 0.12 }, at = (t, e, h) => [a[0] + (b[0] - a[0]) * t + nx * e, o.y + h, a[1] + (b[1] - a[1]) * t + nz * e], v = (k) => [k, k, k];
    G.quad4(path, at(0, -1, 0.5), at(1, -1, 0.5), at(1, 15, 0.4), at(0, 15, 0.4), UP, { ...S, mul: [v(0.42), v(0.42), v(1), v(1)] });
    const n = Math.max(1, Math.round(L / 7)); for (let i = 0; i < n; i++) {
      const t = i / n, u = (i + 1) / n, h = hash(a[0] * 1.3 + i, a[1]), c = (t + u) / 2 + (hash(a[1], a[0] + i) - 0.5) * 0.5 / n, r = 3 + 11 * h * h, k = 0.8 + 0.3 * hash(i, a[0]);
      G.tri(soft, at(t - 0.3 / n, -3, 0.8), at(u + 0.3 / n, -3, 0.8), at(c, r, 0.9), UP, { ...S, mul: [v(k), v(k), v(k * 0.72)] });
      if (hash(a[0] + i * 3, a[1] + 5) > 0.45) { const p = at(c, r * 0.2, 0.4), q = 1.3 + 1.2 * h, H = 5 + 8 * hash(a[1] + i, a[0]), l = (hash(i, a[1]) - 0.5) * 8; G.tri(soft, [p[0] - q, p[1], p[2]], [p[0] + q, p[1], p[2]], [p[0] + l, p[1] + H, p[2]], [0, 0.8, -0.6], { ...S, keep: true, mul: [v(0.6), v(0.6), v(1.3)] }); }
    }
  }
}

/**
 * The top of a floor with strips. st = [{ x0, x1, z0, z1 (world), mat, rag, edge }], R = the floor's rectangle, C = light grid, ao = shade function.
 * edge ('turf' = grass that hangs over a trodden path, see turf()): undefined = by the night ('now' broken, 'past' a kerb round paving) · 'none' = the irregular line only · 'broken' · 'kerb'
 */
export function groundTop(G, R, y, mat, st, C, ao, W) {
  st = st.map((q) => Array.isArray(q.rag) ? { ...q, rag: q.rag[0], edge: q.rag[1] } : q);   // rag: [34, 'turf'] = the raggedness and the kind of edge in one (kit.js hands on only mat and rag)
  const now = WEAR.age === 'now', tall = W.boxes.filter((b) => !b.inv && b.y1 > y + 20 && b.y0 < y + 10 && b.x1 > R.x0 && b.x0 < R.x1 && b.z1 > R.z0 && b.z0 < R.z1);
  const skip = (x, z) => { for (const b of tall) if (x > b.x0 - 2 && x < b.x1 + 2 && z > b.z0 - 2 && z < b.z1 + 2) return true; return false; };
  const D = st.map((q) => {
    const hs = HARD[q.mat] ?? 2, hb = HARD[mat] ?? 2, thin = Math.min(q.x1 - q.x0, q.z1 - q.z0) < 40, out = hs >= hb, hard = out ? q.mat : mat, soft = out ? mat : q.mat, big = (HARD[hard] ?? 2) >= 4.4;
    const stones = !thin && Math.max(hs, hb) >= 4 && hs !== hb && !!STONES[KMATS[hard].tex], edge = q.edge ?? (!stones ? 'none' : !now && out && big ? 'kerb' : 'broken');
    const f = fieldOf({ ...q, rag: thin ? 0 : edge === 'kerb' ? 0 : now ? Math.max(q.rag, 14) : Math.min(q.rag, 22) }, R, thin || edge === 'kerb' ? 0 : 46), inset = edge === 'broken' ? (big ? 20 : 5) * (out ? 1 : -1) : 0;
    return { q, f, fill: (x, z) => f(x, z) - inset, hard, soft, out, big, edge, line: [], inset: Math.abs(inset) };
  });
  const O = { shade: ao, vary: 0.22, memo: new Map() };
  const put = (m, P) => { if (Math.abs(area2(P)) < 0.4) return; const A = P[0], o = { ...O, ua: [1, 0, 0], va: [0, 0, 1] }; if (P.length === 4) G.quad4(m, [A[0], y, A[1]], [P[1][0], y, P[1][1]], [P[2][0], y, P[2][1]], [P[3][0], y, P[3][1]], UP, o); else for (let i = 1; i + 1 < P.length; i++) G.tri(m, [A[0], y, A[1]], [P[i][0], y, P[i][1]], [P[i + 1][0], y, P[i + 1][1]], UP, o); };
  const put0 = (x0, z0, x1, z1) => G.quad4(mat, [x0, y - 1.5, z0], [x1, y - 1.5, z0], [x1, y - 1.5, z1], [x0, y - 1.5, z1], UP, { vary: 0, k: 0.7 });
  const cut = (P, k) => {   // P convex; strips from k on
    if (k === D.length) { put(mat, P); return; }
    const f = P.map((p) => D[k].fill(p[0], p[1])); let pos = 0, ch = 0; for (let i = 0; i < f.length; i++) { if (f[i] > 0) pos++; if ((f[i] > 0) !== (f[(i + 1) % f.length] > 0)) ch++; }
    if (pos === f.length) { put(D[k].q.mat, P); return; } if (!pos) { cut(P, k + 1); return; }
    if (ch > 2) { for (let i = 1; i + 1 < P.length; i++) cut([P[0], P[i], P[i + 1]], k); return; }
    const A = [], B = [], X = [];
    for (let i = 0; i < P.length; i++) { const i1 = (i + 1) % P.length, a = P[i], b = P[i1]; (f[i] > 0 ? A : B).push(a); if ((f[i] > 0) !== (f[i1] > 0)) { const s = a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]), p = s ? a : b, q = s ? b : a, fp = s ? f[i] : f[i1], fq = s ? f[i1] : f[i], t = fp / (fp - fq), m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; A.push(m); B.push(m); X.push(m); } }
    if (D[k].edge === 'turf' && X.length === 2) D[k].line.push(X);
    put(D[k].q.mat, A); cut(B, k + 1);
  };
  const nx = Math.max(1, Math.round((R.x1 - R.x0) / C)), nz = Math.max(1, Math.round((R.z1 - R.z0) / C)), sx = (R.x1 - R.x0) / nx, sz = (R.z1 - R.z0) / nz;
  const N1 = nz + 1, V = D.map((d) => { const v = new Float32Array((nx + 1) * N1); for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) v[i * N1 + j] = d.fill(R.x0 + i * sx, R.z0 + j * sz); return v; });
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = R.x0 + i * sx, z = R.z0 + j * sz, q = i * N1 + j; let near = false, whole = -1;   // whole = the first strip that holds all of the cell when nothing before it touches the cell
    for (let k = 0; k < D.length && !near && whole < 0; k++) { const v = V[k], a = v[q], b = v[q + N1], c = v[q + 1], e = v[q + N1 + 1], s = a > 0; near = Math.min(Math.abs(a), Math.abs(b), Math.abs(c), Math.abs(e)) < C * 0.8 || b > 0 !== s || c > 0 !== s || e > 0 !== s; if (!near && s) whole = k; }
    if (!near) { put(whole < 0 ? mat : D[whole].q.mat, [[x, z], [x + sx, z], [x + sx, z + sz], [x, z + sz]]); continue; }
    const m = C > 34 ? 2 : 1;
    for (let a = 0; a < m; a++) for (let b = 0; b < m; b++) { const u = x + sx * a / m, v = z + sz * b / m, u1 = x + sx * (a + 1) / m, v1 = z + sz * (b + 1) / m; cut([[u, v], [u1, v], [u1, v1], [u, v1]], 0); }
  }
  put0(R.x0, R.z0, R.x1, R.z1);   // one plain sheet 1.5 below: where fine pieces meet a coarse cell a single pixel of nothing could show (look_edge)
  D.forEach((d, k) => {
    if (d.edge === 'none') return;
    if (d.edge === 'turf') { turf(G, d, D, { y, shade: ao, skip }); return; }
    const q = d.q, m = 60, box = { x0: Math.max(R.x0, q.x0 - m), x1: Math.min(R.x1, q.x1 + m), z0: Math.max(R.z0, q.z0 - m), z1: Math.min(R.z1, q.z1 + m) };
    // a stone may not lie on a strip that comes before this one or is harder than its own
    const sk = (x, z) => skip(x, z) || D.some((e, i) => i !== k && e.f(x, z) > 4 && (i < k || (HARD[e.q.mat] ?? 2) >= (HARD[d.hard] ?? 2))), o = { y, shade: ao, skip: sk, stray: now ? 0.62 : 0.3, depth: d.inset };
    if (d.edge === 'kerb') { kerbOf(G, q, R, o); return; }
    const g = d.out ? d.f : (x, z) => -d.f(x, z);
    edgeStones(G, d.hard, d.soft, g, box, o);
    if (now) { grit(G, d.big ? d.hard : 'stone', g, box, o, d.big ? 0.3 : 0.14); if (d.big && (HARD[d.soft] ?? 2) < 2.5) creep(G, d.soft, g, box, o, 0.5); }
  });
}
/** stones of a floor lying over the seam to the floor beside it (kit.spill = 'L' | 'R' | 'F' | 'K' sides; soft = the neighbour's floor) */
export function spill(G, R, y, mat, sides, soft, ao, W) {
  for (const e of sides) {   // 'L' or { s: 'L', a, b } = only between a and b (world x of a front/back side, world z of a left/right one)
    const s = e.s ?? e, m = 58, B = s === 'L' ? { ...R, x0: R.x0 - m, x1: R.x0 + 30 } : s === 'R' ? { ...R, x0: R.x1 - 30, x1: R.x1 + m } : s === 'F' ? { ...R, z0: R.z0 - m, z1: R.z0 + 30 } : { ...R, z0: R.z1 - 30, z1: R.z1 + m };
    if (e.a !== undefined) { if (s === 'L' || s === 'R') { B.z0 = e.a; B.z1 = e.b; } else { B.x0 = e.a; B.x1 = e.b; } }
    const d = s === 'L' ? (x) => x - R.x0 : s === 'R' ? (x) => R.x1 - x : s === 'F' ? (x, z) => z - R.z0 : (x, z) => R.z1 - z, g = (x, z) => d(x, z) + 30 * (vnoise(x / 60 + 2, z / 60 + 7) - 0.25), tall = W.boxes.filter((b) => !b.inv && b.y1 > y + 20 && b.y0 < y + 10), o = { y, shade: ao, stray: 0.6, depth: 0, skip: (x, z) => tall.some((b) => x > b.x0 - 2 && x < b.x1 + 2 && z > b.z0 - 2 && z < b.z1 + 2) };
    edgeStones(G, mat, soft, g, B, { ...o, depth: 0 }); if (WEAR.age === 'now') grit(G, 'stone', g, B, o, 0.16);
  }
}
/**
 * Paving that ends exactly where its floor part ends, with bare earth on the next part: the line two parts make is as straight as a ruler.
 * Found by itself from the stage: tonight stones lie over the line (spill), 1697 keeps a kerb. Sides named in kit.spill are left alone. `kit.ends: false` switches it off.
 */
export function partEnds(G, S, P, R, y, given, ao, W) {
  const has = new Set((given ?? []).map((e) => e.s ?? e)), hard = (m) => (HARD[m] ?? 2) >= 4, st = 20, Q = { parts: S.parts.filter((q) => q.t === 'floor' && Math.abs((q.y ?? 0) - y) < 3 && q.x < R.x1 + 4 && q.x + q.w > R.x0 - 4 && q.z < R.z1 + 4 && q.z + q.d > R.z0 - 4) };
  if (Q.parts.length < 2 || ![P.kit?.mat ?? 'flags', ...(P.kit?.strips ?? []).map((q) => q.mat)].some(hard)) return;
  for (const s of ['F', 'K', 'L', 'R']) {
    if (has.has(s)) continue; const alongX = s === 'F' || s === 'K', a0 = alongX ? R.x0 : R.z0, a1 = alongX ? R.x1 : R.z1, at = (u, d) => (s === 'F' ? [u, R.z0 + d] : s === 'K' ? [u, R.z1 - d] : s === 'L' ? [R.x0 + d, u] : [R.x1 - d, u]);
    let run = null; const close = () => { if (run && run.b - run.a > 50) {
      const q = run; if (WEAR.age === 'now') spill(G, R, y, q.m, [{ s, a: q.a, b: q.b }], q.o, ao, W);
      else { const B = alongX ? { x0: q.a, x1: q.b, z0: R.z0, z1: R.z1 } : { x0: R.x0, x1: R.x1, z0: q.a, z1: q.b }, K = { ...B }; if (s === 'F') K.z0 += 9; else if (s === 'K') K.z1 -= 9; else if (s === 'L') K.x0 += 9; else K.x1 -= 9; kerbOf(G, K, B, { y, shade: ao }); }
    } run = null; };
    for (let u = a0; u < a1 - 1; u += st) {
      const b = Math.min(a1, u + st), c = (u + b) / 2, i = matAt(Q, ...at(c, 2), y), o = matAt(Q, ...at(c, -3), y), ok = i && o && i.part === P && o.part !== P && hard(i.mat) && (HARD[o.mat] ?? 2) < 2.5;
      if (!ok || (run && (run.m !== i.mat || run.o !== o.mat))) close(); if (ok) { run ??= { a: u, m: i.mat, o: o.mat }; run.b = b; }
    }
    close();
  }
}
/** the floor material and the floor part at a point (first strip that holds it) of the topmost floor or pavement of a stage */
export function matAt(S, x, z, y = 0, below = 0) {   // y = null: whatever floor lies highest under `below`
  let best = null, by = -1e9;
  for (const P of S.parts) { if (P.t !== 'floor' || x < P.x || x > P.x + P.w || z < P.z || z > P.z + P.d) continue; const fy = P.y ?? 0; if ((y === null ? fy < below : Math.abs(fy - y) < 3) && fy >= by) { best = P; by = fy; } }
  if (!best) return null; const K = best.kit ?? {}, base = K.mat ?? { cobble: 'cobble', dirt: 'dirt', stone: 'flags' }[best.mat ?? 'cobble'] ?? 'cobble';
  for (const s of K.strips ?? []) if (x > best.x + (s.x0 ?? 0) && x < best.x + (s.x1 ?? best.w) && z > best.z + (s.z0 ?? 0) && z < best.z + (s.z1 ?? best.d)) return { mat: s.mat, part: best };
  return { mat: base, part: best };
}
/**
 * Wet ground under a 'puddle' sticker: the floor's own stones, darkened by water (a long soft rim), and the light behind the puddle standing in it as a warm column.
 * The surface itself (sky sheen, sharp waterline, glints) is the sticker: half transparent, so the stones stay visible through the water. A closed disc of plain colour read as a slab.
 */
export function puddle(G, d, mat, ao) {
  let lamp = null, lk = 0; for (const L of G.W.lights ?? []) { const dz = L.z - d.z, dx = Math.abs(L.x - d.x); if (dz < -40 || dx > d.rx + 260 || dz > 700) continue; const k = (L.i ?? 1) * Math.exp(-Math.max(0, dx - d.rx * 0.6) / 110) * Math.exp(-dz / 420); if (k > lk) { lk = k; lamp = L; } }
  const y = d.y ?? 0, n = 24, sd = d.x * 0.7 + d.z, p1 = 6.28 * hash(sd, 1), p2 = 6.28 * hash(sd, 2), RX = Math.abs(d.rx), lx = lamp ? Math.max(d.x - RX * 0.5, Math.min(d.x + RX * 0.5, lamp.x)) : 0, lc = lamp?.c ?? [1, 0.7, 0.4];
  const at = (i, k) => { const a = (i % n) / n * 6.2832, r = k * (1 + (k > 1 ? 0.13 * Math.sin(2 * a + p1) + 0.09 * Math.sin(5 * a + p2) : 0)); return [d.x + Math.cos(a) * r * RX, y + 0.32, d.z + Math.sin(a) * r * d.rz]; };
  const wet = (p, k) => { const w = lamp && k < 1 ? Math.min(1.5, lk) * Math.exp(-(((p[0] - lx) / (RX * 0.2)) ** 2)) : 0, b = k > 1.2 ? 1 : k > 0.9 ? 0.6 : 0.46; return [b + lc[0] * w * 0.9, b + lc[1] * w * 0.9, b * 1.06 + lc[2] * w * 0.9]; };
  const o = { vary: 0.22, shade: ao, ua: [1, 0, 0], va: [0, 0, 1] }, K = [1.45, 0.96, 0.6, 0.28];
  for (let i = 0; i < n; i++) {
    for (let r = 0; r < 3; r++) { const A = at(i, K[r]), B = at(i + 1, K[r]), C = at(i + 1, K[r + 1]), D = at(i, K[r + 1]); G.quad4(mat, A, B, C, D, UP, { ...o, mul: [wet(A, K[r]), wet(B, K[r]), wet(C, K[r + 1]), wet(D, K[r + 1])] }); }
    const A = at(i, K[3]), B = at(i + 1, K[3]), c = [d.x, y + 0.32, d.z]; G.tri(mat, A, B, c, UP, { ...o, mul: [wet(A, 0.3), wet(B, 0.3), wet(c, 0)] });
  }
}
