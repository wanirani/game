// v2 char3d - CLOTH THAT LIES ON SOMEBODY, AND THE SMALL THINGS THAT GO FROM HAND TO HAND (MEND 2, PEOPLE). docs/v2/ANIM_LIBRARY.md 16
//   blanket(cr, a3, clip, where)   a wool blanket over the lap and legs of who sits there, laid out by her own skinned points as this clip holds her: flat over the thighs, round the edge of the lap, down in folds
//                                  to the ankle (MEND 3). Under a load, a few ms; one mesh a clip and place, kept. It lies still: the clip under it may only breathe.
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
 * MEND 3: a lap that can be read. The sheet (it was let fall over her and stood before her like a board) is laid out by the body it lies on: from the waist flat over both thighs, a soft hollow between them, round
 * the edge of the lap, then straight down in folds - before the knees and at their sides to the ankle, beside the hips to the bench, where its border lies. Two shoes look out under it. `where` (m): bench = the top of the seat,
 * front = where the seat ends before her (z), hem = the lower edge over the floor, belly = where the upper edge lies before the hip (z)
 * pts = the body's points without arms, hands and head -> { pos (n*3), uv (n*2), nu, nv }: rows from the upper edge to the hem
 */
export function lap(pts, where) {
  const E = 0.012, RO = 0.045, C = 0.025, NX = 40, NZ = 56, X0 = -0.5, Z0 = -0.8, z0 = where.belly, bench = where.bench + E, zf = where.front + 0.02, hem = where.hem;
  // how high the lap is (a shadow from above, each point three cells wide, then smoothed) and how far it reaches round its middle (32 rays)
  let H = new Float32Array(NX * NZ); let zk = -9; const M = 48, TAU = 6.283185, top0 = where.top;
  for (let i = 0; i < pts.length; i += 3) { const x = pts[i], y = pts[i + 1], z = pts[i + 2]; if (y > top0 || y < hem) continue; if (y > where.bench - 0.06 && z > zk) zk = z; if (z < z0 - 0.06) continue; const a = Math.floor((x - X0) / C), c = Math.floor((z - Z0) / C); for (let u = -2; u < 3; u++) for (let v = -2; v < 3; v++) { const p = a + u, q = c + v; if (p < 0 || q < 0 || p >= NX || q >= NZ) continue; const k = q * NX + p; if (y > H[k]) H[k] = y; } }
  let hi = 0; for (let i = 0; i < H.length; i++) if (H[i] > hi) hi = H[i]; const edge = hi - 0.05; for (let i = 0; i < H.length; i++) if (H[i] < edge) H[i] = edge;
  for (let t = 0; t < 2; t++) { const G = new Float32Array(H); for (let q = 1; q < NZ - 1; q++) for (let p = 1; p < NX - 1; p++) { let s = 0; for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) s += G[(q + v) * NX + p + u]; H[q * NX + p] = s / 9; } }
  const high = (x, z) => { const a = Math.max(0, Math.min(NX - 2.001, (x - X0) / C - 0.5)), c = Math.max(0, Math.min(NZ - 2.001, (z - Z0) / C - 0.5)), p = Math.floor(a), q = Math.floor(c), u = a - p, v = c - q; return (H[q * NX + p] * (1 - u) + H[q * NX + p + 1] * u) * (1 - v) + (H[(q + 1) * NX + p] * (1 - u) + H[(q + 1) * NX + p + 1] * u) * v + E - 0.014 * Math.exp(-x * x / 0.0016); };
  const zm = (z0 + zk) / 2; let R = new Float32Array(M); for (let i = 0; i < pts.length; i += 3) { const x = pts[i], y = pts[i + 1], z = pts[i + 2] - zm; if (y > hi - 0.03 || y < hem + 0.02 || pts[i + 2] < z0 - 0.08) continue; const r = Math.sqrt(x * x + z * z), k = Math.floor((Math.atan2(x, z) / TAU + 1.5) * M) % M; for (let d = -1; d < 2; d++) { const q = (k + d + M) % M; if (r > R[q]) R[q] = r; } }
  for (let t = 0; t < 2; t++) { const G = new Float32Array(R); for (let i = 0; i < M; i++) R[i] = Math.max(G[i] * 0.985, (G[(i + 1) % M] + G[i] * 2 + G[(i + M - 1) % M]) / 4); }
  const far = (a) => { const f = (a / TAU + 0.5) * M - 0.5, i = Math.floor(f), u = f - i; return R[(i + M) % M] * (1 - u) + R[(i + 1 + M) % M] * u + E + 0.012; };
  // the edge of the lap, from behind her right hip round the knees to behind her left hip: equal steps along it
  const A0 = 1.92, S = 240, L = [0], Q = []; for (let i = 0; i <= S; i++) { const a = -A0 + 2 * A0 * i / S, r = far(a); Q.push([Math.sin(a) * r, zm + Math.cos(a) * r]); if (i) L.push(L[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1])); }
  const nu = 59, TOP = 7, ARC = 3, DROP = 12, nv = TOP + ARC + DROP, P = new Float32Array(nu * nv * 3), UV = new Float32Array(nu * nv * 2), len = L[S];
  for (let u = 0, i = 0; u < nu; u++) {
    const f = u / (nu - 1), l = f * len; while (i < S - 1 && L[i + 1] < l) i++; const k = (l - L[i]) / (L[i + 1] - L[i] || 1), ex = Q[i][0] + (Q[i + 1][0] - Q[i][0]) * k, ez = Q[i][1] + (Q[i + 1][1] - Q[i][1]) * k;
    const i0 = Math.max(0, i - 5), i1 = Math.min(S, i + 6); let nx = Q[i0][1] - Q[i1][1], nz = Q[i1][0] - Q[i0][0]; { const d = -Math.hypot(nx, nz) || 1; nx /= d; nz /= d; if (nx * ex + nz * (ez - zm) < 0) { nx = -nx; nz = -nz; } }
    const sx = (f - 0.5) * 2, bx = 0.135 * Math.sin(sx * 1.5), bz = z0 - 0.02 * Math.abs(sx), ix = ex - nx * RO, iz = ez - nz * RO, yk = high(ix, iz), hang = Math.max(0, Math.min(1, (ez - zf + 0.11) / 0.05)), lies = 1 - hang;   // (from the bench to the air within a hand's breadth)
    const hemy = hem + 0.012 * Math.sin(l * 9 + 1), fall = yk - RO - hemy, side = yk - RO - bench + 0.055, D = side + (fall - side) * hang, ph = l * 44 + 1.1 * Math.sin(l * 13 + 0.6), deep = (0.55 + 0.75 * Math.min(1, Math.abs(nx * nz) * 2)) * (0.8 + 0.3 * Math.sin(l * 17)), put = (v, x, y, z, d) => { const o = (v * nu + u) * 3; P[o] = x; P[o + 1] = y; P[o + 2] = z; UV[(v * nu + u) * 2] = 0.03 + 0.94 * f; UV[(v * nu + u) * 2 + 1] = 0.996 - Math.min(0.72, d / 1.2); };   // (its border runs along the hem all round)
    const run = Math.hypot(ix - bx, iz - bz), whole = run + RO * 1.57 + D;
    for (let v = 0; v < TOP; v++) { const t = v / (TOP - 1), x = bx + (ix - bx) * t, z = bz + (iz - bz) * t, wave = 0.005 * Math.sin(x * 41 + z * 23 + 0.8) * Math.min(1, t * 4) * (1 - t * 0.5) + 0.004 * Math.sin(z * 58 - x * 17), up = v === 0 ? 0.014 : v === 1 ? 0.006 : 0; put(v, x, high(x, z) + wave + up, z, whole - run * t); }
    for (let v = 1; v <= ARC; v++) { const a = v / ARC * 1.5708, o = RO * Math.sin(a) + 0.004 * Math.sin(ph) * v / ARC * deep; put(TOP - 1 + v, ix + nx * o, yk - RO * (1 - Math.cos(a)), iz + nz * o, whole - run - RO * a); }
    for (let v = 1; v <= DROP; v++) {
      const d = D * v / DROP, g = Math.min(1, d / 0.2), w = 0.004 + 0.019 * g, fold = w * deep * (0.55 + Math.sin(ph + d * 1.4)), out = fold + 0.012 * g; let y = yk - RO - d, o = RO + out;
      if (lies > 0) { const b = yk - RO - bench; if (d > b) { const e = Math.min(0.055, d - b), yl = bench + 0.004 + 0.007 * (1 + Math.sin(ph)) * Math.min(1, e / 0.03); y = y * hang + yl * lies; o += e * 0.8 * lies * lies; } }
      const x = ix + nx * o; let z = iz + nz * o; if (y < bench + 0.01 && z < zf + 0.03) z = zf + 0.03 - Math.min(0.03, (zf + 0.03 - z) * 0.25); put(TOP + ARC - 1 + v, x, y, z, D - d);
    }
  }
  return { pos: P, uv: UV, nu, nv };
}

/** the sheet as a mesh with two sides and an edge (the picture has a border and stripes) */
function sheetModel(S, bitmap, thick = 0.009) {
  const { pos: P, uv: T, nu, nv } = S, n = nu * nv, N = new Float32Array(n * 3), V = [], M = [], U = [], I = [], at = (u, v) => (v * nu + u) * 3;
  for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const a = at(Math.min(nu - 1, u + 1), v), b = at(Math.max(0, u - 1), v), c = at(u, Math.min(nv - 1, v + 1)), d = at(u, Math.max(0, v - 1)), x = P[a] - P[b], y = P[a + 1] - P[b + 1], z = P[a + 2] - P[b + 2], X = P[c] - P[d], Y = P[c + 1] - P[d + 1], Z = P[c + 2] - P[d + 2], nx = Y * z - Z * y, ny = Z * x - X * z, nz = X * y - Y * x, l = Math.hypot(nx, ny, nz) || 1, i = at(u, v); N[i] = nx / l; N[i + 1] = ny / l; N[i + 2] = nz / l; }
  for (const s of [1, -1]) { const o = V.length / 3; for (let i = 0; i < n; i++) { const k = i * 3, h = s === 1 ? 0 : -thick; for (let c = 0; c < 3; c++) V.push(P[k + c] + N[k + c] * h); for (let c = 0; c < 3; c++) M.push(N[k + c] * s); U.push(T[i * 2], T[i * 2 + 1]); }
    for (let v = 0; v < nv - 1; v++) for (let u = 0; u < nu - 1; u++) { const a = o + v * nu + u, b = a + 1, c = a + nu, d = c + 1; if (s === 1) I.push(a, c, b, b, c, d); else I.push(a, b, c, b, d, c); } }
  const rim = (L, inv) => { for (let q = 0; q < L.length - 1; q++) { const [a, b] = inv ? [L[q + 1], L[q]] : [L[q], L[q + 1]], o = V.length / 3; for (const [i, h] of [[a, 0], [b, 0], [b, -thick], [a, -thick]]) { const k = i * 3; for (let c = 0; c < 3; c++) V.push(P[k + c] + N[k + c] * h); const m = L.in; M.push(m[0], m[1], m[2]); U.push(T[i * 2], T[i * 2 + 1]); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); } };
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
/** the blanket over who sits there as `clip` holds her (a3 is posed by it at t = 0 for a moment; only arms and head move in it) -> a model of the renderer. where (m) = { bench, front } */
export function blanket(cr, a3, clip, where) {
  const K = of(cr), key = a3.asset.id + ':' + clip; let g = K.get(key); if (g !== undefined) return g;
  try {
    a3.anim.play(clip, { fade: 0, restart: true }); a3.anim.update(0); a3.rig.pose(); const S = skinned(a3), W = a3.rig.world, y = (k) => W[a3.rig.key.get(k) * 16 + 13], hz = W[a3.rig.key.get('uplegL') * 16 + 14], away = a3.asset.model.skin.names.map((n) => /arm|hand|finger|thumb|shoulder|head|neck/i.test(n)), pts = [];
    a3.asset.model.prims.forEach((p, k) => { const A = S[k]; for (let i = 0; i < A.length / 3; i++) { let h = 0; for (let c = 0; c < 4; c++) if (away[p.joints[i * 4 + c]]) h += p.weights[i * 4 + c]; if (h < 0.3) pts.push(A[i * 3], A[i * 3 + 1], A[i * 3 + 2]); } });
    g = cr.add(sheetModel(lap(pts, { bench: where.bench, front: where.front, belly: hz + 0.095, top: y('uplegL') + 0.115, hem: y('footL') + 0.005 }), woolPicture()));
  } catch (e) { console.warn('[v2g] no blanket:', String(e?.message ?? e)); g = null; }
  K.set(key, g); return g;
}

/**
 * MEND 3: the back of a long dress on a bench. A robe is skinned to the legs: seen from behind it ended flat at the board and went on under it (two halves of a sister). This is the piece between: from her waist over the
 * seat, round its hind edge and down to the floor in folds, beside her it lies on the board. In the colour of her own cloth, drawn with her own light. rear (m) = the hind edge of the seat behind the place she stands at, bench = its top
 */
export const CLOTH = { nun: [62, 48, 39], nun_old: [62, 48, 39], nun_young: [66, 46, 37], agnes: [32, 39, 51] };   // (the middle of the skirt in each one's own picture)
export function train(cr, a3, clip, rear, bench) {
  const K = of(cr), key = 'train:' + a3.asset.id + ':' + clip; let g = K.get(key); if (g !== undefined) return g; g = null;
  try {
    const A = a3.anim, was = A.cur?.name, t0 = A.t; A.play(clip, { fade: 0, restart: true }); A.update(0); a3.rig.pose(); const S = skinned(a3), W = a3.rig.world, at = a3.rig.key.get('uplegL') * 16, hy = W[at + 13], hz = W[at + 14], away = a3.asset.model.skin.names.map((n) => /arm|hand|finger|thumb|shoulder|head|neck/i.test(n)), y0 = hy + 0.2, M = 24, rb = new Float32Array(M), rw = new Float32Array(M);
    a3.asset.model.prims.forEach((p, k) => { const Q = S[k]; for (let i = 0; i < Q.length / 3; i++) { let h = 0; for (let c = 0; c < 4; c++) if (away[p.joints[i * 4 + c]]) h += p.weights[i * 4 + c]; const y = Q[i * 3 + 1]; if (h > 0.05 || y < bench - 0.03 || y > y0 + 0.04) continue; const x = Q[i * 3], z = hz - Q[i * 3 + 2], a = Math.atan2(x, z), r = Math.hypot(x, z); if (Math.abs(a) > 2.2) continue; const b = Math.round((a / 2.2 + 1) / 2 * (M - 1)), q = y > y0 - 0.05 ? rw : rb; for (let d = -1; d < 2; d++) if (b + d >= 0 && b + d < M && r > q[b + d]) q[b + d] = r; } });
    if (was) { A.play(was, { fade: 0, restart: true }); A.update(t0 || 0); }
    const R = (q, a) => { const f = Math.max(0, Math.min(M - 1.001, (a / 2.2 + 1) / 2 * (M - 1))), i = Math.floor(f), u = f - i; return q[i] * (1 - u) + q[i + 1] * u; }, back = hz - rear + 0.014, wide = Math.max(R(rb, 1.2), R(rb, -1.2)) + 0.05;
    // the way round the seat: beside her, the corner, along the hind edge, the other side
    const E = [], ro = 0.05; for (let i = 0; i <= 6; i++) E.push([-wide - 0.012 * i / 6, (back - ro) * i / 6 - 0.02]); for (let i = 1; i < 6; i++) { const a = i / 6 * 1.5708; E.push([-wide - 0.012 + ro * (1 - Math.cos(a)), back - ro + ro * Math.sin(a)]); } for (let i = 0; i <= 8; i++) E.push([(-1 + i / 4) * (wide - ro), back]); for (let i = E.length - 10; i >= 0; i--) E.push([-E[i][0], E[i][1]]);
    const nu = 57, TOP = 8, DROP = 9, nv = TOP + DROP, P = new Float32Array(nu * nv * 3), UV = new Float32Array(nu * nv * 2), L = [0]; for (let i = 1; i < E.length; i++) L.push(L[i - 1] + Math.hypot(E[i][0] - E[i - 1][0], E[i][1] - E[i - 1][1])); const len = L[L.length - 1], sit = bench + 0.013;
    for (let u = 0, i = 0; u < nu; u++) {
      const f = u / (nu - 1), l = f * len; while (i < E.length - 2 && L[i + 1] < l) i++; const k = (l - L[i]) / (L[i + 1] - L[i] || 1), ex = E[i][0] + (E[i + 1][0] - E[i][0]) * k, ez = E[i][1] + (E[i + 1][1] - E[i][1]) * k, a = (f - 0.5) * 3.9, s = Math.sin(a), c = Math.cos(a), w = R(rw, a) + 0.004, b = Math.max(w, R(rb, a) + 0.012), over = Math.max(0, Math.min(1, (ez - back + 0.02) / 0.018)), ph = l * 52 + 1.2 * Math.sin(l * 15), put = (v, x, y, z, q) => { const o = (v * nu + u) * 3; P[o] = -x; P[o + 1] = y; P[o + 2] = hz - z; UV[(v * nu + u) * 2] = 0.5; UV[(v * nu + u) * 2 + 1] = q; };
      const B = [[s * w, y0, c * w], [s * (w * 0.4 + b * 0.6), y0 - 0.07, c * (w * 0.4 + b * 0.6)], [s * b, sit + 0.1, c * b], [s * b * 0.6 + ex * 0.4, sit + 0.035, c * b * 0.6 + ez * 0.4], [ex, sit + 0.004, ez]];
      for (let v = 0; v < TOP; v++) { const t = v / (TOP - 1) * 4, j = Math.min(3, Math.floor(t)), h = t - j, q = B[Math.max(0, j - 1)], m = B[j], n = B[j + 1], o = B[Math.min(4, j + 2)], cr3 = (d) => 0.5 * (2 * m[d] + (n[d] - q[d]) * h + (2 * q[d] - 5 * m[d] + 4 * n[d] - o[d]) * h * h + (3 * m[d] - q[d] - 3 * n[d] + o[d]) * h * h * h), wv = 0.006 * Math.sin(ph) * Math.min(1, v / 3); put(v, cr3(0) + s * wv, cr3(1), cr3(2) + c * wv, 0.1 + 0.3 * v / TOP); }
      const fall = sit - 0.02; for (let v = 1; v <= DROP; v++) { const d = v / DROP, g = Math.min(1, d * 1.6), fo = (0.006 + 0.024 * g) * (0.5 + Math.sin(ph + d * 0.8)); put(TOP - 1 + v, ex * (1 + 0.1 * d * over), over > 0.5 ? sit - 0.012 * Math.min(1, v) - fall * d * over : sit + 0.003, ez + (0.012 + fo) * over, 0.4 + 0.55 * d); }
    }
    const N = document.createElement('canvas'); N.width = N.height = 64; const G = N.getContext('2d'), C = CLOTH[a3.asset.id] ?? CLOTH.nun, H = G.createLinearGradient(0, 0, 0, 64), mul = (k) => `rgb(${C.map((v) => Math.round(v * k)).join(',')})`; H.addColorStop(0, mul(1)); H.addColorStop(0.5, mul(1.05)); H.addColorStop(1, mul(0.75)); G.fillStyle = H; G.fillRect(0, 0, 64, 64);
    g = cr.add(sheetModel({ pos: P, uv: UV, nu, nv }, N, 0.006));
  } catch (e) { console.warn('[v2g] no skirt over the bench:', String(e?.message ?? e)); g = null; }
  K.set(key, g); return g;
}

// ───────────────────────── what goes from hand to hand ─────────────────────────
/** the seats of Edmund's table of 1697 (env/props6.js huntertable, game/tavern.js) */
export const BENCH = { bench: 25.4, board: 45, edge: 15 }, CHAIR = { bench: 26, board: 45, edge: 24 };
/** the pages on which somebody hands something over (story/DIALOGS: name of the talk -> number of the page from 0): both = the thing on both palms, R / L = in that fist */
export const HANDED = {
  'bell.first': { 1: { id: 'lotte', way: 'give', both: 'bread' } },
  'p2.door_rest': { 0: { id: 'sera', way: 'give', both: 'bread' } },
  'hadwin.smithy.now': { 2: { id: 'hadwin', way: 'show', R: 'key', L: 'slip', of: 'key_order_silver' }, 4: { id: 'hadwin', way: 'show', R: 'key', L: 'slip', of: 'key_order_iron' } },   // of = the variant of the talk (one of its conditions): with the iron order page 2 is the rusted lump, the silver key lies under it (page 4)
  // MEND 3: what a line names is in the hand while it is said. `where` = the seat's own bench and board (seats.js); way 'own' = she goes on with what she does
  'table.knot': { 0: { hero: 'seat', seat: 'holdup', where: CHAIR, R: 'shard' }, 1: { hero: 'seat', seat: 'holdup', where: CHAIR, R: 'shard' }, 2: { id: 'edmund', seat: 'knot', where: BENCH, both: 'whipend' }, 3: { id: 'edmund', seat: 'knot', where: BENCH, both: 'whipend' }, 4: { id: 'edmund', seat: 'knot', where: BENCH, both: 'whipend' }, 5: { id: 'edmund', seat: 'knot', where: BENCH, both: 'whipend' } },
  'p2.anchor_home.1': { 1: { hero: 'whip_give', also: { id: 'sera', way: 'whip_take' } } },   // his whip, the handle in her hand (game/rope.js Belt draws it from fist to fist)
  'p2.hill_past': { 0: { id: 'sister_watch', way: 'watch', R: 'roadbell' }, 1: { id: 'sister_watch', way: 'watch', R: 'roadbell' }, 2: { id: 'sister_watch', way: 'watch_give', R: 'roadbell' } },   // (the same words in 'sister.watch' count as this page) the bell she asks him to hang up; the lantern in her other fist is her own
  'keeper.greets': { 4: { id: 'keeper', way: 'offer', R: 'chisel' } },   // (the same words stand in both variants of the talk: the first one's number counts)
  'return.first': { 3: { id: 'alberto', way: 'book', both: 'book' } },
  'sera.square.now': { 0: { id: 'sera', way: 'own', both: 'linen', of: '!fell' } },
  'tower.crack': { 1: { hero: 'reach', also: { id: 'elise', way: 'catch', free: true } }, 3: { hero: 'reach' } },
  'p4.open': { 2: { id: 'alberto', way: 'book', both: 'book' }, 3: { id: 'alberto', way: 'book', both: 'book' }, 5: { id: 'alberto', way: 'book', both: 'book' } },   // (he reads the line out of the chronicle)
  'p4.loan': { 1: { hero: 'hammer_give', tool: 'w_forge_hammer' }, 2: { id: 'bran', way: 'weigh' } },   // PIECE 4: "use this": the old hammer stands in the hunter's fist, held out; on the next page it is Bran's
  'p4.hammer.1': { 2: { id: 'hadwin', way: 'give', tool: 'w_forge_hammer', lie: true } },   // and at home it lies on the palms of the man it belongs to
  'p2.table_past': { 3: { id: 'sister_young', seat: 'knot', both: 'cord' }, 4: { hero: 'seat', seat: 'knot', both: 'cord' } },   // "this knot keeps coming undone" - "give it here": there was nothing in anybody's hands
};
const LAMP = (k) => ({ L: [0.31, 1.32 * k, 0.33 * k], aimL: [[-0.12, 0.02, 0.99], [0, -1, 0]], poleL: [1, -0.75, 0] });
const WAYS = {
  // the loaf on both palms, held out at the height of the belt; she looks from it up to him
  give: (k) => { const H = { L: [0.085, 1.1 * k, 0.37 * k], R: [-0.085, 1.09 * k, 0.37 * k], aimL: [[-0.42, 0.1, 0.9], [-0.25, 0.96, 0.05]], aimR: [[0.42, 0.1, 0.9], [0.25, 0.96, 0.05]], poleL: [0.7, -1, -0.5], poleR: [-0.7, -1, -0.5], spine: [5, 0, 0], spine2: [3, 0, 0] }; return { hands: [0.25, 0.25], dur: 5, keys: [{ t: 0, ...H, head: [9, 0, 0] }, { t: 1, ...H, head: [11, 0, 2] }, { t: 2, ...H, L: [0.085, 1.115 * k, 0.39 * k], R: [-0.085, 1.105 * k, 0.39 * k], head: [-3, 0, 3], spine: [7, 0, 0] }, { t: 3.8, ...H, L: [0.085, 1.11 * k, 0.385 * k], R: [-0.085, 1.1 * k, 0.385 * k], head: [-2, 2, 1] }, { t: 5, ...H, head: [9, 0, 0] }] }; },
  // the key hangs from the right hand, the slip lies in the left
  show: (k) => { const H = { R: [-0.13, 1.27 * k, 0.4 * k], L: [0.17, 1.1 * k, 0.33 * k], aimR: [[0.25, 0.45, 0.86], [0.8, -0.5, 0.1]], aimL: [[-0.45, 0.15, 0.88], [-0.2, 0.95, -0.1]], poleL: [0.8, -1, -0.4], poleR: [-0.8, -1, -0.3], spine: [4, 0, 0] }; return { hands: [0.85, 0.3], dur: 5.4, keys: [{ t: 0, ...H, head: [10, -8, 0] }, { t: 1.4, ...H, head: [14, 6, 0] }, { t: 2.6, ...H, R: [-0.13, 1.29 * k, 0.42 * k], head: [2, -2, 0] }, { t: 4.2, ...H, head: [4, -3, 1] }, { t: 5.4, ...H, head: [10, -8, 0] }] }; },
  // a tool on the open right palm, held out; the other hand hangs
  offer: (k) => { const H = { R: [-0.17, 1.08 * k, 0.4 * k], aimR: [[0.3, 0.08, 0.95], [0.12, 0.98, -0.08]], poleR: [-0.6, -1, -0.5], spine: [5, 4, 0], spine2: [3, 2, 0] }; return { hands: [0.38, 0.4], dur: 4.8, keys: [{ t: 0, ...H, head: [12, -8, 0] }, { t: 1.3, ...H, head: [15, -9, 1] }, { t: 2.4, ...H, R: [-0.17, 1.1 * k, 0.42 * k], head: [-2, 0, 0] }, { t: 3.9, ...H, head: [2, 1, -1] }, { t: 4.8, ...H, head: [12, -8, 0] }] }; },
  // an open book on both hands before the breast: he reads, looks up at who is to fill it
  book: (k) => { const H = { L: [0.1, 1.12 * k, 0.3 * k], R: [-0.1, 1.12 * k, 0.3 * k], aimL: [[-0.3, 0.2, 0.93], [-0.2, 0.95, -0.2]], aimR: [[0.3, 0.2, 0.93], [0.2, 0.95, -0.2]], poleL: [0.8, -1, -0.4], poleR: [-0.8, -1, -0.4], spine: [4, 0, 0], spine2: [3, 0, 0] }; return { hands: [0.3, 0.3], dur: 5.6, keys: [{ t: 0, ...H, head: [17, 0, 0], neck: [5, 0, 0] }, { t: 1.6, ...H, head: [18, 5, 0], neck: [5, 0, 0] }, { t: 2.7, ...H, L: [0.1, 1.13 * k, 0.33 * k], R: [-0.1, 1.13 * k, 0.33 * k], head: [0, 0, 1] }, { t: 4.3, ...H, L: [0.1, 1.13 * k, 0.33 * k], R: [-0.1, 1.13 * k, 0.33 * k], head: [2, -2, 0] }, { t: 5.6, ...H, head: [17, 0, 0], neck: [5, 0, 0] }] }; },
  // a child's hand stretched out to him who calls for it, the other arm thrown back
  catch: (k) => { const H = { R: [-0.12, 1.42 * k, 0.6 * k], aimR: [[0.05, 0.15, 0.98], [0.2, -0.95, 0.15]], poleR: [-0.8, -0.8, -0.2], L: [0.36, 1.1 * k, -0.08 * k], poleL: [0.7, -0.3, -1], spine: [9, 7, 0], spine2: [5, 7, 0], neck: [-4, -4, 0], head: [-9, -6, 0] }; return { hands: [0.04, 0.2], dur: 2.2, keys: [{ t: 0, ...H }, { t: 0.7, ...H, R: [-0.11, 1.44 * k, 0.63 * k], spine: [11, 8, 0] }, { t: 1.5, ...H, L: [0.37, 1.13 * k, -0.06 * k] }, { t: 2.2, ...H }] }; },
  // the sister at the wall: the lantern hangs from her closed left fist, a bell by its grip in the right one · the same, the bell held out to him
  watch: (k) => { const H = { ...LAMP(k), R: [-0.17, 1.0 * k, 0.24 * k], aimR: [[0.25, -0.35, 0.9], [0.96, 0.05, -0.25]], poleR: [-0.8, -0.8, -0.7] }; return { hands: [0.95, 0.95], dur: 6, keys: [{ t: 0, ...H, head: [1, 6, 0], spine2: [-1, 3, 0] }, { t: 2, ...H, L: [0.31, 1.33 * k, 0.33 * k], head: [0, -3, 1], spine2: [-1, 4, 0] }, { t: 4, ...H, R: [-0.17, 1.01 * k, 0.25 * k], head: [2, 4, 0], spine2: [-1, 2, 0] }, { t: 6, ...H, head: [1, 6, 0], spine2: [-1, 3, 0] }] }; },
  watch_give: (k) => { const H = { ...LAMP(k), R: [-0.12, 1.16 * k, 0.45 * k], aimR: [[0.25, 0.05, 0.96], [0.96, 0.05, -0.25]], poleR: [-0.7, -1, -0.4], spine: [4, 5, 0], spine2: [2, 4, 0] }; return { hands: [0.95, 0.95], dur: 5, keys: [{ t: 0, ...H, head: [10, -4, 0] }, { t: 1.4, ...H, R: [-0.12, 1.18 * k, 0.47 * k], head: [2, -6, 0] }, { t: 3.2, ...H, head: [1, -5, 2] }, { t: 5, ...H, head: [10, -4, 0] }] }; },
  // PIECE 4: he weighs the hammer that was lent to him: a look down at it, then up at who gave it (his arms belong to char3d/oath.js, stance `weigh`)
  weigh: (k) => { const H = { L: [0.3, 0.98 * k, 0.16 * k], R: [-0.13, 1.16 * k, 0.3 * k] }; return { hands: [0.6, 0.6], dur: 5.2, keys: [{ t: 0, ...H, head: [15, -9, 0], neck: [5, -3, 0] }, { t: 1.5, ...H, head: [18, -10, 1], neck: [6, -3, 0] }, { t: 2.3, ...H, head: [-1, 2, 0] }, { t: 4.2, ...H, head: [1, 0, 0] }, { t: 5.2, ...H, head: [15, -9, 0], neck: [5, -3, 0] }] }; },
  // his free hand as far out as it goes, the body thrown after it
  reach: (k) => { const H = { L: [0.14, 1.36 * k, 0.72 * k], aimL: [[-0.1, 0.12, 0.99], [-0.35, 0.93, -0.1]], poleL: [0.8, -0.9, -0.1], R: [-0.36, 1.0 * k, -0.18 * k], poleR: [-0.8, -0.2, -1], spine: [15, -10, 0], spine2: [9, -12, 0], neck: [-6, 8, 0], head: [-9, 10, 0] }; return { hands: [0.9, 0.02], dur: 2.4, keys: [{ t: 0, ...H }, { t: 0.8, ...H, L: [0.13, 1.38 * k, 0.75 * k], spine: [17, -11, 0] }, { t: 1.6, ...H, L: [0.15, 1.35 * k, 0.73 * k], spine: [14, -9, 0] }, { t: 2.4, ...H }] }; },
};
/** (hands = [right, left]: 0 open, 1 a fist) */
/** the gesture `way` of this body -> its name in the body's table, or null */
export function ways(a3, way) { const n = 'hand_' + way; try { return overIdle(a3, n, WAYS[way](a3.asset.height / 1.7)) ? n : null; } catch (e) { console.warn('[v2g] no gesture ' + way + ':', String(e?.message ?? e)); return null; } }

/** one small picture for all of them: 12 colours, the crust from its dark foot to its floured top */
const SW = { crust: 0, crumb: 1, silver: 2, paper: 3, ink: 4, sash: 5, felt: 6, iron: 7, bronze: 8, linen: 9, leather: 10, gilt: 11 };
let swatch = null; const swatches = () => { if (swatch) return swatch; const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); const C = [['#4e2a12', '#b87a3a'], ['#e6cf9c', '#f0dfb4'], ['#8d949f', '#dfe5ee'], ['#c2a870', '#d8c190'], ['#4a3826', '#4a3826'], ['#1c232e', '#333d4c'], ['#1d1a17', '#453d33'], ['#25282d', '#737a84'], ['#3f2c12', '#b98d45'], ['#a89f8c', '#e9e2d0'], ['#2c1810', '#6b3f25'], ['#6d5220', '#d2aa55']]; C.forEach(([a, b], i) => { const q = g.createLinearGradient(0, 64, 0, 0); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(i * 8, 0, 8, 64); }); g.fillStyle = '#a39d90'; g.fillRect(40, 4, 8, 5); g.fillRect(40, 55, 8, 5); return (swatch = c); };
function mesh(build) {
  const V = [], N = [], U = [], I = [], tri = (P, col, vs) => { const [a, b, c] = P, e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n) || 1, o = V.length / 3; P.forEach((p, i) => { V.push(...p); const m = p.n ?? n.map((v) => v / l); N.push(...m); U.push((SW[col] * 8 + 4) / 128, vs ? vs[i] : 0.4); }); I.push(o, o + 1, o + 2); };
  const quad = (a, b, c, d, col, vs) => { tri([a, b, c], col, vs && [vs[0], vs[1], vs[2]]); tri([a, c, d], col, vs && [vs[0], vs[2], vs[3]]); };
  /** a box between two corners */
  const box = (x0, y0, z0, x1, y1, z1, col) => { const p = (i) => [i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0]; for (const [a, b, c, d] of [[4, 5, 7, 6], [1, 0, 2, 3], [5, 1, 3, 7], [0, 4, 6, 2], [6, 7, 3, 2], [0, 1, 5, 4]]) quad(p(a), p(b), p(c), p(d), col, [0.6, 0.6, 0.2, 0.2]); };
  build({ tri, quad, box });
  return { nodes: [], order: [], skin: null, prims: [{ pos: new Float32Array(V), nrm: new Float32Array(N), uv: new Float32Array(U), joints: null, weights: null, idx: new Uint16Array(I), image: 0, color: [1, 1, 1] }], images: [], bitmaps: [swatches()], anims: [], stats: {} };
}
/** the piece of the bell (m): a bent plate with five broken corners, two sides and its edge */
const SHARD = (quad, x, y, z, k) => {
  const C = [[-0.03, 0.03], [0.012, 0.045], [0.04, 0.012], [0.026, -0.036], [-0.02, -0.044], [-0.042, -0.008]], q = (i, e) => { const [a, b] = C[i % 6], t = b < 0 ? 0.0075 : 0.005; return [x + a * k, y + b * k, z + (-(a * a) * 9 + e * t) * k]; }, m = (e) => [x, y, z + (0.004 + e * 0.006) * k];
  for (let i = 0; i < 6; i++) { const v = 0.55 + 0.3 * ((i * 7) % 5) / 5; quad(m(1), q(i + 1, 1), q(i, 1), m(1), 'bronze', [0.75, v, v, 0.75]); quad(m(-1), q(i, -1), q(i + 1, -1), m(-1), 'bronze', [0.3, 0.45, 0.45, 0.3]); quad(q(i, 1), q(i + 1, 1), q(i + 1, -1), q(i, -1), 'gilt', [0.9, 0.9, 0.6, 0.6]); }
};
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
  // the whip's end in Edmund's hands: a braided thong between the fists, the piece of the bell tied to its middle, the long end over his knee
  whipend: ({ quad }) => {
    const Z = (i, w) => 0.0085 + 0.0014 * Math.sin(i * 1.7 + w * 2), tube = (P, col) => { const m = 7, R = P.map((c, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...t) || 1, T = t.map((v) => v / l), u = Math.abs(T[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0], n = [T[1] * u[2] - T[2] * u[1], T[2] * u[0] - T[0] * u[2], T[0] * u[1] - T[1] * u[0]], k = Math.hypot(...n) || 1, N = n.map((v) => v / k), B = [T[1] * N[2] - T[2] * N[1], T[2] * N[0] - T[0] * N[2], T[0] * N[1] - T[1] * N[0]]; return Array.from({ length: m }, (_, q) => { const w = q / m * 6.2832, d = [0, 1, 2].map((e) => N[e] * Math.cos(w) + B[e] * Math.sin(w)), p = [0, 1, 2].map((e) => c[e] + d[e] * Z(i, w)); p.n = d; return p; }); }); for (let i = 0; i + 1 < P.length; i++) for (let q = 0; q < m; q++) { const s = (i + q) % 3 === 0 ? 0.35 : 0.8; quad(R[i][q], R[i][(q + 1) % m], R[i + 1][(q + 1) % m], R[i + 1][q], col, [s, s, s, s]); } };
    tube(Array.from({ length: 19 }, (_, i) => { const x = -0.13 + i * 0.0145; return [x, -0.02 - 0.02 * (1 - (x / 0.13) ** 2), 0.004 * Math.sin(i)]; }), 'leather');
    tube(Array.from({ length: 26 }, (_, i) => { const f = i / 25; return [-0.13 - 0.05 * Math.sin(f * 2.6), -0.02 - 0.27 * f, 0.03 * Math.sin(f * 3) - 0.02]; }), 'leather');
    tube(Array.from({ length: 15 }, (_, i) => { const a = i / 14 * 9.4; return [Math.cos(a) * 0.017, -0.04 + Math.sin(a) * 0.017, 0.012 * Math.cos(a * 1.4)]; }), 'crumb'); SHARD(quad, 0, -0.075, 0.004, 0.8);
  },
  // a piece of the bell between his fingers: a curved, broken plate of bronze, thicker at the lip
  shard: ({ quad }) => SHARD(quad, 0.02, 0.055, 0.02, 1.15),
  // a small road bell by its wooden grip: the grip goes up through the fist, the clapper shows under the lip
  roadbell: ({ quad }) => {
    const m = 20, turn = (P, col, V) => { for (let j = 0; j + 1 < P.length; j++) for (let i = 0; i < m; i++) { const at = (a, [r, y]) => { const t = a / m * 6.2832, u = P[j], w = P[j + 1], l = Math.hypot(w[0] - u[0], w[1] - u[1]) || 1, p = [Math.sin(t) * r, y, Math.cos(t) * r]; p.n = [Math.sin(t) * (u[1] - w[1]) / l, (w[0] - u[0]) / l, Math.cos(t) * (u[1] - w[1]) / l]; return p; }, c = (d, k) => Math.max(0, Math.cos(d)) ** k, v = (q, a) => (V ? 1 - Math.min(0.95, V[q] + 0.42 * c(a / m * 6.2832 - 0.6, 12) + 0.16 * c(a / m * 6.2832 + 2.2, 6)) : 0.35 + 0.5 * q / P.length); quad(at(i, P[j]), at(i, P[j + 1]), at(i + 1, P[j + 1]), at(i + 1, P[j]), col, [v(j, i), v(j + 1, i), v(j + 1, i + 1), v(j, i + 1)]); } };
    turn([[0.001, 0.072], [0.013, 0.066], [0.015, 0.056], [0.0105, 0.04], [0.0115, 0], [0.0105, -0.046], [0.015, -0.052]], 'crust'); turn([[0.004, -0.05], [0.02, -0.054], [0.034, -0.066], [0.04, -0.088], [0.0428, -0.108], [0.0458, -0.11], [0.0465, -0.114], [0.044, -0.117], [0.053, -0.148], [0.064, -0.163], [0.069, -0.167], [0.069, -0.174], [0.06, -0.174], [0.04, -0.12], [0.001, -0.07]], 'bronze', [0.4, 0.42, 0.3, 0.2, 0.16, 0.44, 0.4, 0.14, 0.18, 0.3, 0.5, 0.34, 0.06, 0.02, 0]); turn([[0.001, -0.14], [0.012, -0.166], [0.013, -0.178], [0.001, -0.19]], 'iron');
  },
  // a mason's flat chisel, lying along the palm: steel, a collar, a struck wooden handle
  chisel: ({ quad }) => {
    const m = 8, rows = [[-0.135, 0.017, 0.017, 'crust', 0.9], [-0.13, 0.02, 0.02, 'crust', 0.75], [-0.06, 0.0165, 0.0165, 'crust', 0.6], [-0.03, 0.0175, 0.0175, 'crust', 0.5], [-0.028, 0.0185, 0.0185, 'iron', 0.5], [-0.01, 0.0175, 0.0175, 'iron', 0.8], [0.0, 0.009, 0.009, 'iron', 0.6], [0.1, 0.0085, 0.0085, 'iron', 0.7], [0.13, 0.02, 0.0065, 'iron', 0.85], [0.172, 0.024, 0.0014, 'silver', 0.9]];
    const R = rows.map(([z, a, b]) => Array.from({ length: m }, (_, q) => { const w = (q + 0.5) / m * 6.2832, p = [Math.cos(w) * a, 0.018 + Math.sin(w) * b, z + 0.02]; p.n = [Math.cos(w), Math.sin(w), 0]; return p; }));
    for (let i = 0; i + 1 < rows.length; i++) for (let q = 0; q < m; q++) { const n = (q + 1) % m; quad(R[i][q], R[i][n], R[i + 1][n], R[i + 1][q], rows[i + 1][3], [rows[i][4], rows[i][4], rows[i + 1][4], rows[i + 1][4]]); }
    for (let q = 1; q + 1 < m; q++) quad(R[0][0], R[0][q + 1], R[0][q], R[0][0], 'crust', [0.9, 0.9, 0.9, 0.9]);
  },
  // the chronicle, open: two leaves of parchment that arch from the back, lines of ink, every page with an empty part; boards of brown leather
  book: ({ quad }) => {
    const n = 7, W = 0.145, D = 0.1, up = (t) => 0.03 + 0.021 * Math.sin(Math.min(1, t * 1.25) * 2.6) - 0.012 * t, tilt = (z) => -0.16 * z, P = (s, t, z, e = 0) => { const p = [s * W * t, up(t) + tilt(z) + e, z]; const q = (up(t + 0.02) - up(t - 0.02)) / 0.04 / W; const l = Math.hypot(q, 1); p.n = [-s * q / l, 1 / l, 0.16]; return p; };
    for (const s of [-1, 1]) { for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, v = (t) => 0.35 + 0.55 * Math.min(1, t * 3); const A = [P(s, a, -D), P(s, a, D), P(s, b, D), P(s, b, -D)], q = [v(a), v(a), v(b), v(b)]; if (s > 0) quad(...A, 'linen', q); else quad(A[3], A[2], A[1], A[0], 'linen', [q[3], q[2], q[1], q[0]]); }
      for (let k = 0; k < (s < 0 ? 9 : 4); k++) { const z = -D * 0.74 + k * 0.0185, t0 = 0.16, t1 = k === (s < 0 ? 8 : 3) ? 0.5 : 0.86; for (let i = 0; i < 4; i++) { const a = t0 + (t1 - t0) * i / 4, b = t0 + (t1 - t0) * (i + 0.86) / 4, A = [P(s, a, z, 0.0012), P(s, a, z + 0.005, 0.0012), P(s, b, z + 0.005, 0.0012), P(s, b, z, 0.0012)]; if (s > 0) quad(...A, 'ink'); else quad(A[3], A[2], A[1], A[0], 'ink'); } }
      const E = (x, y, z) => [s * x, y + tilt(z), z], X = W + 0.008, Z = D + 0.007, q4 = (a, b, c, d, col, vs) => (s > 0 ? quad(a, b, c, d, col, vs) : quad(d, c, b, a, col, vs)), dark = [0.6, 0.6, 0.6, 0.6], leaf = [0.3, 0.3, 0.1, 0.1];
      q4(E(0, -0.004, Z), E(0, -0.004, -Z), E(X, 0.006, -Z), E(X, 0.006, Z), 'leather', dark); q4(E(X, 0.006, Z), E(X, 0.006, -Z), E(X, 0.013, -Z), E(X, 0.013, Z), 'leather', dark);
      q4(E(W, 0.013, D), E(W, 0.013, -D), E(W, up(1), -D), E(W, up(1), D), 'linen', leaf);
      for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; q4(E(W * a, 0.002, D), E(W * b, 0.012, D), E(W * b, up(b), D), E(W * a, up(a), D), 'linen', leaf); q4(E(W * b, 0.002, -D), E(W * a, 0.002, -D), E(W * a, up(a), -D), E(W * b, up(b), -D), 'linen', leaf); }
      for (const z of [-Z, Z]) { const A = [E(0, -0.004, z), E(X, 0.006, z), E(X, 0.013, z), E(0, 0.004, z)]; if ((z > 0) === (s > 0)) quad(...A, 'leather', dark); else quad(A[3], A[2], A[1], A[0], 'leather', dark); } }
  },
  // a strip of linen between her two hands, wound once, its end hanging down
  linen: ({ quad }) => {
    const band = (P, w) => { for (let i = 0; i + 1 < P.length; i++) { const [a, b] = [P[i], P[i + 1]], A = [[a[0], a[1], a[2] - w], [a[0], a[1], a[2] + w], [b[0], b[1], b[2] + w], [b[0], b[1], b[2] - w]], v = 0.5 + 0.35 * Math.sin(i * 1.3), q = [v, v, v, v]; quad(...A, 'linen', q); quad(A[3], A[2], A[1], A[0], 'linen', q); } };
    band(Array.from({ length: 22 }, (_, i) => { const a = i / 21 * 12.6 + 1.2, k = 0.041 + 0.0012 * i * 0.3; return [Math.cos(a) * k, Math.sin(a) * k - 0.02, 0.03 - i * 0.0022]; }), 0.021); band(Array.from({ length: 10 }, (_, i) => { const f = i / 9; return [0.045 + 0.012 * Math.sin(f * 5), -0.02 - 0.2 * f, -0.01 + 0.015 * Math.sin(f * 4)]; }), 0.02);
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
    const put = (x, y, z, nx, ny, nz, v, skirt) => { const l = Math.hypot(nx, ny, nz) || 1; V.push(x, y, z); N.push(nx / l, ny / l, nz / l); U.push((SW.sash * 8 + 4) / 128, 1 - v); hang(x, y, z, skirt); return V.length / 3 - 1; };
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

/**
 * MEND 3: Wolfram, the third at Edmund's table (a line of his was spoken by nobody). A townsman's body wears what makes a hunter of him: a felt hat with a broad brim over the cap, a long gun across his back and the
 * strap of it over his breast. Laid on the body at rest, hung on its head, its breast and (the strap) on the nearest point of his cloth
 */
export function gear(cr, a3) {
  const A = a3.asset, K = of(cr), key = 'gear:' + A.id; let g = K.get(key); if (g !== undefined) return g;
  try {
    const V = [], N = [], U = [], J = [], W = [], I = [], TAU = 6.283185, names = A.model.skin.names, head = names.indexOf('Head'), chest = names.indexOf('Spine'), top = A.height, B = A.model.prims.find((p) => p.joints), P = B.pos;
    const put = (x, y, z, nx, ny, nz, col, v, j) => { const l = Math.hypot(nx, ny, nz) || 1; V.push(x, y, z); N.push(nx / l, ny / l, nz / l); U.push((SW[col] * 8 + 4) / 128, 1 - Math.max(0.02, Math.min(0.98, v))); if (typeof j === 'number') { J.push(j, 0, 0, 0); W.push(1, 0, 0, 0); } else for (let k = 0; k < 4; k++) { J.push(B.joints[j[0] * 4 + k]); W.push(B.weights[j[0] * 4 + k]); } return V.length / 3 - 1; };
    // the hat: brim (its sides turned up a little, dipped before and behind), band, crown with a dent
    const cy = top - 0.066, cz = 0.018, m = 28, ring = (rx, rz, y, up, col, v, ny, out) => { const o = V.length / 3; for (let i = 0; i <= m; i++) { const a = i / m * TAU, s = Math.sin(a), c = Math.cos(a); put(s * rx, cy + y + up * (s * s - 0.45 * c * c), cz + c * rz, s * out, ny, c * out, col, v + 0.1 * s, head); } return o; }, band = (a, b, flip) => { for (let i = 0; i < m; i++) { if (flip) I.push(a + i, a + i + 1, b + i, a + i + 1, b + i + 1, b + i); else I.push(a + i, b + i, a + i + 1, a + i + 1, b + i, b + i + 1); } };
    const skin = (L, flip) => { let p = -1; for (const q of L) { const o = ring(...q); if (p >= 0) band(p, o, flip); p = o; } };
    skin([[0.106, 0.118, 0.004, 0, 'felt', 0.35, 0.5, 1], [0.15, 0.165, 0, 0.008, 'felt', 0.5, 0.45, 1], [0.2, 0.215, 0.004, 0.028, 'felt', 0.55, 0.4, 1], [0.206, 0.221, 0, 0.028, 'felt', 0.5, 0, 1]], false);
    skin([[0.206, 0.221, 0, 0.028, 'felt', 0.3, -0.3, 1], [0.15, 0.165, -0.008, 0.008, 'felt', 0.1, -1, 0], [0.1, 0.112, -0.004, 0, 'felt', 0.05, -1, 0]], false);
    skin([[0.108, 0.12, 0.002, 0, 'leather', 0.4, 0, 1], [0.106, 0.118, 0.03, 0, 'leather', 0.6, 0, 1]], true); skin([[0.105, 0.117, 0.03, 0, 'felt', 0.45, 0, 1], [0.1, 0.112, 0.075, 0, 'felt', 0.5, 0, 1], [0.088, 0.1, 0.112, 0, 'felt', 0.6, 0.4, 1], [0.05, 0.06, 0.108, 0, 'felt', 0.5, 0.6, 1], [0, 0, 0.1, 0, 'felt', 0.4, 1, 0]], true);
    // the gun: from his right hip to over the left shoulder, a hand's breadth behind him
    let zb = 0; for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i]) < 0.16 && P[i + 1] > 1.05 && P[i + 1] < 1.45 && P[i + 2] < zb) zb = P[i + 2]; zb -= 0.03;
    const E0 = [-0.2, 0.92], E1 = [0.25, 1.78], L = Math.hypot(E1[0] - E0[0], E1[1] - E0[1]), dx = (E1[0] - E0[0]) / L, dy = (E1[1] - E0[1]) / L, at = (t, o, z) => [E0[0] + dx * t - dy * o, E0[1] + dy * t + dx * o, zb + z];
    const bar = (rows, col) => { let prev = null; const M = 8; for (const [t, w, h, o = 0, z = 0, v = 0.55] of rows) { const now = V.length / 3; for (let i = 0; i <= M; i++) { const a = i / M * TAU, c = Math.cos(a), s = Math.sin(a), q = at(t, o + c * w, z - s * h); put(q[0], q[1], q[2], -dy * c, dx * c, -s, col, v + 0.25 * s, chest); } if (prev !== null) for (let i = 0; i < M; i++) I.push(prev + i, now + i, prev + i + 1, prev + i + 1, now + i, now + i + 1, prev + i, prev + i + 1, now + i, prev + i + 1, now + i + 1, now + i); prev = now; } };
    bar([[0, 0.001, 0.001, -0.02], [0.002, 0.052, 0.017, -0.02], [0.14, 0.038, 0.016, -0.01], [0.25, 0.021, 0.015], [0.34, 0.022, 0.017], [0.66, 0.016, 0.013], [0.8, 0.013, 0.01], [0.802, 0.001, 0.001]], 'crust'); bar([[0.27, 0.001, 0.001, 0.008, -0.012], [0.272, 0.013, 0.013, 0.008, -0.012, 0.4], [0.6, 0.011, 0.011, 0.006, -0.01, 0.6], [L, 0.0095, 0.0095, 0.004, -0.006, 0.7], [L + 0.001, 0.001, 0.001, 0.004, -0.006]], 'iron'); bar([[0.255, 0.001, 0.001, 0.02, -0.018], [0.258, 0.016, 0.007, 0.02, -0.018, 0.7], [0.35, 0.012, 0.007, 0.02, -0.018, 0.7], [0.352, 0.001, 0.001, 0.02, -0.018]], 'iron');
    // the strap over his breast: on his own points
    const near = (x, y) => { let b = 0, bz = -9; for (let i = 0; i < P.length; i += 3) { const d = (P[i] - x) ** 2 + (P[i + 1] - y) ** 2; if (d < 0.0016 && P[i + 2] - d * 40 > bz) { bz = P[i + 2] - d * 40; b = i / 3; } } return b; }; let prev = -1; const n = 14, Z = [], Q = []; for (let k = 0; k <= n; k++) { const f = k / n, x = 0.15 - 0.3 * f, y = 1.47 - 0.42 * f, b = near(x, y); Q.push([x, y, b]); Z.push(P[b * 3 + 2]); }
    for (let k = 0; k <= n; k++) { const [x, y, b] = Q[k], z = Math.max(Z[k], ((Z[k - 1] ?? Z[k]) + (Z[k + 1] ?? Z[k])) / 2) + 0.008, o = V.length / 3; for (const s of [-1, 1]) put(x + s * 0.019, y - s * 0.0135, z, s * 0.3, -s * 0.2, 1, 'leather', 0.55 + 0.1 * s, [b]); if (prev >= 0) I.push(prev, o, prev + 1, prev + 1, o, o + 1, prev, prev + 1, o, prev + 1, o + 1, o); prev = o; }
    g = cr.add({ nodes: [], order: [], skin: null, prims: [{ pos: new Float32Array(V), nrm: new Float32Array(N), uv: new Float32Array(U), joints: new Uint16Array(J), weights: new Float32Array(W), idx: new Uint16Array(I), image: 0, color: [1, 1, 1] }], images: [], bitmaps: [swatches()], anims: [], stats: {} });
  } catch (e) { console.warn('[v2g] no hat:', String(e?.message ?? e)); g = null; }
  K.set(key, g); return g;
}
