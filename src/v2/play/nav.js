// CORNERS (2026-12-23): the way round. An enemy walks straight at him and steps aside when something stops it (Sim._steer): enough for a crate, not for a house wall whose door is at the far end. One that has had no
// free way to him for a moment (Sim.shut) asks here: a flood from his feet over squares of 8 px, 117 x 117 of them = 468 px to every side, over everything a body of its size can stand on and fit through (up STEP_UP,
// down STEP_DOWN). It is made afresh only while somebody asks, at most every half second or when he has moved 40 px, so a gate that opened and a jar that broke are seen. Two fields: one for the common body, one for the
// broad ones (the armour, the queen). Nothing is allocated after the first time.
import { STEP_UP, STEP_DOWN } from './collide.js';
const C = 8, N = 117, H = (N * C) / 2, FAR = 32767, NO = -1e6;
const field = () => ({ G: new Float32Array(N * N), D: new Int16Array(N * N), own: null, at: 0, x0: 0, z0: 0, hx: 0, hz: 0, R: 0 });
let small = null, broad = null, Q = null;
const lo = (v) => Math.max(0, Math.ceil(v / C - 0.5)), hi = (v) => Math.min(N - 1, Math.floor(v / C - 0.5));

function build(S, F, R) {
  const h = S.hero, B = S.W.boxes, G = F.G, D = F.D, x0 = h.x - H, z0 = h.z - H, x1 = x0 + 2 * H, z1 = z0 + 2 * H, top = h.y + 90, low = h.y - 200;
  F.own = S; F.at = S.time; F.x0 = x0; F.z0 = z0; F.hx = h.x; F.hz = h.z; F.R = R; G.fill(NO); D.fill(FAR);
  for (let q = 0; q < B.length; q++) {   // what one can stand on: the highest that is not over his head
    const b = B[q]; if (!b.walk || b.y1 > top || b.y1 < low || b.x1 < x0 || b.x0 > x1 || b.z1 < z0 || b.z0 > z1) continue;
    const i0 = lo(b.x0 - x0), i1 = hi(b.x1 - x0), j0 = lo(b.z0 - z0), j1 = hi(b.z1 - z0), y = b.y1;
    for (let j = j0; j <= j1; j++) for (let i = i0, k = j * N + i0; i <= i1; i++, k++) if (y > G[k]) G[k] = y;
  }
  for (let q = 0; q < B.length; q++) {   // what stops a body there
    const b = B[q]; if (!b.solid || b.x1 + R < x0 || b.x0 - R > x1 || b.z1 + R < z0 || b.z0 - R > z1) continue;
    const i0 = lo(b.x0 - R - x0), i1 = hi(b.x1 + R - x0), j0 = lo(b.z0 - R - z0), j1 = hi(b.z1 + R - z0), y0 = b.y0 - 80, y1 = b.y1 - STEP_UP;
    for (let j = j0; j <= j1; j++) for (let i = i0, k = j * N + i0; i <= i1; i++, k++) if (y1 > G[k] && y0 < G[k]) G[k] = NO;
  }
  // the flood: from the open square nearest to him (he may lean at a wall or stand on a crate: then its foot)
  const c = N >> 1; let s = -1, bd = 1e9;
  for (let r = 0; r < 8 && s < 0; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const k = (c + b) * N + c + a, d = a * a + b * b + Math.abs(G[k] - h.y) * 0.01; if (G[k] !== NO && d < bd) { bd = d; s = k; } }
  if (s < 0) return;
  let n = 0, m = 0; D[s] = 0; Q[m++] = s;
  while (n < m) {
    const k = Q[n++], i = k % N, d = D[k] + 1, g = G[k];
    for (let e = 0; e < 4; e++) {
      if (e === 0 ? i === 0 : e === 1 ? i === N - 1 : false) continue;
      const u = e === 0 ? k - 1 : e === 1 ? k + 1 : e === 2 ? k - N : k + N; if (u < 0 || u >= N * N || D[u] !== FAR) continue;
      const up = g - G[u]; if (up > STEP_UP || up < -STEP_DOWN) continue;   // (it walks from u to k)
      D[u] = d; Q[m++] = u;
    }
  }
}
/** the way from e to the hero round what stands between them -> WAY.GO and the direction in S._sx, S._sz · WAY.NEAR: it is as near as a body of its size can come · WAY.FAR: he is too far off to ask · WAY.NONE: no way there on foot */
export const WAY = Object.freeze({ NONE: 0, GO: 1, NEAR: 2, FAR: 3 });
export function wayRound(S, e) {
  if (!Q) { Q = new Int16Array(N * N); small = field(); broad = field(); }
  const h = S.hero, F = e.r > 16 ? broad : small, R = e.r > 16 ? e.r + 0.5 : 15.5, age = S.time - F.at, mx = h.x - F.hx, mz = h.z - F.hz;
  if (F.own !== S || F.R !== R || age < 0 || age > 0.5 || (age > 0.15 && mx * mx + mz * mz > 1600)) build(S, F, R);
  const D = F.D, x0 = F.x0, z0 = F.z0, i = Math.floor((e.x - x0) / C), j = Math.floor((e.z - z0) / C); if (i < 3 || j < 3 || i > N - 4 || j > N - 4) return 3;
  let k = j * N + i;
  if (D[k] === FAR) { let b = 1e9, o = -1; for (let q = -3; q <= 3; q++) for (let p = -3; p <= 3; p++) { const u = k + q * N + p; if (D[u] !== FAR && D[u] + (q * q + p * p) * 2 < b) { b = D[u] + (q * q + p * p) * 2; o = u; } } if (o < 0) return 0; k = o; }   // it leans at a wall: the open square beside it
  if (D[k] < 3) return 2;   // as near as a body of its size can come: it strikes from here
  const n = e.went < e.def.speed * 0.4 ? 1 : 6;   // some squares on along the falling numbers (one, when it was held up: then it is a matter of a pixel or two at a corner)
  for (let s = 0; s < n && D[k] > 0; s++) {   // by turns along x and z, so that the way is no staircase
    const x = Math.abs(h.x - (x0 + ((k % N) + 0.5) * C)), z = Math.abs(h.z - (z0 + (Math.floor(k / N) + 0.5) * C)), w = D[k] - 1; let u = -1;
    for (let q = 0; q < 4; q++) { const t = (q < 2) === (x > z) ? (q & 1 ? k + 1 : k - 1) : (q & 1 ? k + N : k - N); if (t >= 0 && t < N * N && D[t] === w) { u = t; break; } }
    if (u < 0) break; k = u;
  }
  const tx = x0 + ((k % N) + 0.5) * C - e.x, tz = z0 + (Math.floor(k / N) + 0.5) * C - e.z, d = Math.sqrt(tx * tx + tz * tz); if (d < 1) return 2;
  S._sx = tx / d; S._sz = tz / d; return 1;
}
