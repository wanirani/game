// v2 char3d - CLOTH THAT LIES ON SOMEBODY, AND THE SMALL THINGS THAT GO FROM HAND TO HAND (MEND 2, PEOPLE). docs/v2/ANIM_LIBRARY.md 16
//   blanket(cr, a3, clip, where)   a wool blanket over the lap and legs of who sits there: a real sheet of cloth is let fall once over the body as this clip holds it (over her own skinned points, the bench, the
//                                  floor) and what comes to rest is the mesh. Under a load, about 15 ms; one mesh a clip and place, kept. It lies still: the clip under it may only breathe.
//   thing(cr, name)                'bread' | 'key' | 'cord' | 'spoon' | 'sash': a mesh of a few dozen triangles in the space of a hand (cm, like the weapons) or of the body (m)
// Drawn with the body's own light (people.js). Nothing is allocated per frame.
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
  Q.set(P); const links = [], add = (a, b, k) => { const i = a * 3, j = b * 3; void i; void j; links.push(a, b, k); };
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
