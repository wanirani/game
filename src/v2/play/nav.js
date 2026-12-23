// CORNERS (2026-12-23): the way round. An enemy walks straight at him and steps aside when something stops it (Sim._steer): enough for a crate, not for a house wall whose door is at the far end. One that has had no
// free line to him for a moment (Sim.shut) asks here: a flood from his feet over squares of 12 px, 97 x 97 of them = 580 px to every side, over everything a walker can stand on and fit through (13 px to each side; up
// STEP_UP, down STEP_DOWN). It is made afresh only while somebody asks, at most every half second or when he has moved 40 px (about 0.4 ms), so a gate that opened and a jar that broke are seen. Nothing is allocated after the first time.
import { STEP_UP, STEP_DOWN } from './collide.js';
const C = 12, N = 97, H = (N * C) / 2, R = 13, FAR = 32767, AHEAD = 5;
let G = null, D = null, Q = null, own = null, at = -1e9, ox = 0, oz = 0, fx = 1e9, fz = 1e9;
const lo = (v) => Math.max(0, Math.ceil(v / C - 0.5)), hi = (v) => Math.min(N - 1, Math.floor(v / C - 0.5));

function build(S) {
  const h = S.hero, B = S.W.boxes, x0 = h.x - H, z0 = h.z - H, x1 = x0 + 2 * H, z1 = z0 + 2 * H, top = h.y + 90, low = h.y - 200;
  if (!G) { G = new Float32Array(N * N); D = new Int16Array(N * N); Q = new Int16Array(N * N); }
  own = S; at = S.time; ox = x0; oz = z0; fx = h.x; fz = h.z; G.fill(-1e6); D.fill(FAR);
  for (let q = 0; q < B.length; q++) {   // what one can stand on: the highest that is not over his head
    const b = B[q]; if (!b.walk || b.y1 > top || b.y1 < low || b.x1 < x0 || b.x0 > x1 || b.z1 < z0 || b.z0 > z1) continue;
    const i0 = lo(b.x0 - x0), i1 = hi(b.x1 - x0), j0 = lo(b.z0 - z0), j1 = hi(b.z1 - z0);
    for (let j = j0; j <= j1; j++) for (let i = i0, k = j * N + i0; i <= i1; i++, k++) if (b.y1 > G[k]) G[k] = b.y1;
  }
  for (let q = 0; q < B.length; q++) {   // what stops a body there
    const b = B[q]; if (!b.solid || b.x1 + R < x0 || b.x0 - R > x1 || b.z1 + R < z0 || b.z0 - R > z1) continue;
    const i0 = lo(b.x0 - R - x0), i1 = hi(b.x1 + R - x0), j0 = lo(b.z0 - R - z0), j1 = hi(b.z1 + R - z0);
    for (let j = j0; j <= j1; j++) for (let i = i0, k = j * N + i0; i <= i1; i++, k++) if (b.y1 > G[k] + STEP_UP && b.y0 < G[k] + 80) G[k] = -1e6;
  }
  // the flood: from the open square nearest to him (he may lean at a wall or stand on a crate: then its foot)
  const c = N >> 1; let s = -1, bd = 1e9;
  for (let r = 0; r < 6 && s < 0; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const k = (c + b) * N + c + a, d = a * a + b * b + Math.abs(G[k] - h.y) * 0.01; if (G[k] > -1e5 && d < bd) { bd = d; s = k; } }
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
/** the way from e to the hero round what stands between them -> true, and the direction in S._sx, S._sz | false: there is none (or he is too far off) */
export function wayRound(S, e) {
  const h = S.hero, age = S.time - at, mx = h.x - fx, mz = h.z - fz;
  if (own !== S || age < 0 || age > 0.5 || (age > 0.15 && mx * mx + mz * mz > 1600)) build(S);
  const i = Math.floor((e.x - ox) / C), j = Math.floor((e.z - oz) / C); if (i < 1 || j < 1 || i > N - 2 || j > N - 2) return false;
  let k = j * N + i;
  if (D[k] === FAR) { let b = FAR, o = -1; for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) { const u = k + q * N + p; if (u >= 0 && u < N * N && D[u] < b) { b = D[u]; o = u; } } if (o < 0) return false; k = o; }   // it leans at a wall: the square beside it
  for (let s = 0; s < AHEAD && D[k] > 0; s++) {   // a few squares on along the falling numbers, by turns along x and z so that the way is no staircase
    const x = Math.abs(h.x - (ox + ((k % N) + 0.5) * C)), z = Math.abs(h.z - (oz + (Math.floor(k / N) + 0.5) * C)), w = D[k] - 1; let u = -1;
    for (let q = 0; q < 4; q++) { const t = (q < 2) === (x > z) ? (q & 1 ? k + 1 : k - 1) : (q & 1 ? k + N : k - N); if (t >= 0 && t < N * N && D[t] === w) { u = t; break; } }
    if (u < 0) break; k = u;
  }
  const tx = ox + ((k % N) + 0.5) * C - e.x, tz = oz + (Math.floor(k / N) + 0.5) * C - e.z, d = Math.sqrt(tx * tx + tz * tz); if (d < 2) return false;
  S._sx = tx / d; S._sz = tz / d; return true;
}
