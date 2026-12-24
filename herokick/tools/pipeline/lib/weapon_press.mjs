// tools/pipeline/lib/weapon_press.mjs — 등에 멘 무기가 등에 얼마나 붙는지 잰다 (validate_weapons.mjs 가 쓴다).
// 몸 뒷면의 깊이를 1 cm 그물로 만들고, 무기 삼각형을 촘촘히 짚어 칸마다 '무기와 등 사이'를 잰다. + = 떨어짐, − = 파고듦 (m).

const N = 70, M = 200, X0 = 0.35, REACH = 0.25;   // 가로 ±0.35 m, 높이 2 m. 팔은 움직이므로 |x| > REACH 는 보지 않는다

/** 몸(쉬는 자세)의 뒷면: (x, y) 칸마다 가장 뒤의 z */
export function backDepth({ position: P, index: I }) {
  const D = new Float32Array(N * M).fill(9);
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [3 * I[t], 3 * I[t + 1], 3 * I[t + 2]];
    if (Math.min(P[a + 2], P[b + 2], P[c + 2]) > 0.12) continue;
    const d = (P[b] - P[a]) * (P[c + 1] - P[a + 1]) - (P[c] - P[a]) * (P[b + 1] - P[a + 1]);
    if (Math.abs(d) < 1e-10) continue;
    const x0 = Math.max(0, Math.floor((Math.min(P[a], P[b], P[c]) + X0) * 100)), x1 = Math.min(N - 1, Math.ceil((Math.max(P[a], P[b], P[c]) + X0) * 100));
    const y0 = Math.max(0, Math.floor(Math.min(P[a + 1], P[b + 1], P[c + 1]) * 100)), y1 = Math.min(M - 1, Math.ceil(Math.max(P[a + 1], P[b + 1], P[c + 1]) * 100));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const X = x / 100 - X0, Y = y / 100;
      const u = ((X - P[a]) * (P[c + 1] - P[a + 1]) - (P[c] - P[a]) * (Y - P[a + 1])) / d, v = ((P[b] - P[a]) * (Y - P[a + 1]) - (X - P[a]) * (P[b + 1] - P[a + 1])) / d;
      if (u < -0.01 || v < -0.01 || u + v > 1.01) continue;
      const z = P[a + 2] + u * (P[b + 2] - P[a + 2]) + v * (P[c + 2] - P[a + 2]);
      if (z < D[y * N + x]) D[y * N + x] = z;
    }
  }
  return D;
}

/** 무기 표면의 점들: 삼각형마다 3 cm 간격 */
function surface(verts, faces) {
  const Q = [], at = (i) => [verts[3 * i], verts[3 * i + 1], verts[3 * i + 2]], far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  for (let t = 0; t < faces.length; t += 3) {
    const p = at(faces[t]), q = at(faces[t + 1]), r = at(faces[t + 2]), n = Math.max(1, Math.min(8, Math.ceil(Math.max(far(p, q), far(q, r), far(r, p)) / 0.03)));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v; Q.push([0, 1, 2].map((k) => p[k] * w + q[k] * u + r[k] * v)); }
  }
  return Q;
}

/** 붙인 자리에서 잰 값 { lo: 가장 가까운 3 % 를 뺀 최소, mean: 평균 } — 등과 겹치지 않으면 null. 3 % 는 망토 주름 · 머리카락 끝의 몫 */
export function press(matrix, part, depth, skip = 0.03) {
  const e = matrix.elements, cell = new Map();
  part.points = part.points || surface(part.verts, part.faces);
  for (const [x, y, z] of part.points) {
    const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14];
    if (Math.abs(X) > REACH) continue;
    const i = Math.round((X + X0) * 100), j = Math.round(Y * 100), d = j < 0 || j >= M ? 9 : depth[j * N + i];
    if (d > 8) continue;
    const k = j * N + i, c = cell.get(k);
    if (c === undefined || d - Z < c) cell.set(k, d - Z);
  }
  const L = [...cell.values()].sort((a, b) => a - b);
  return L.length ? { lo: L[Math.floor(L.length * skip)], mean: L.reduce((a, b) => a + b, 0) / L.length } : null;
}

/**
 * 등의 기울기에 맞추기: 앞뒤 기울임과 틈을 골라 평균 거리를 가장 작게. place(rx, gap) → 행렬. → { rx, gap }
 * long: 엉덩이 아래까지 내려오는 긴 무기는 서거나 뛸 때 허리가 굽으면 아래 끝이 몸에 묻히므로, 아래쪽을 몸 쪽으로 기울이지 않고 틈도 더 둔다.
 * lean: 아래쪽을 몸 쪽으로 기울이는 한계 (부채는 손잡이 끝의 술이 묻히지 않게 작게)
 */
export function fit(place, part, depth, long = false, lean = -7) {
  const air = long ? 0.018 : 0.012;
  let best = null;
  for (let rx = long ? 0 : lean; rx <= 7; rx++) {
    const r = press(place(rx, 0), part, depth, 0.01);
    if (!r) continue;
    const gap = air - r.lo, cost = r.mean + gap + 0.0006 * Math.abs(rx);
    if (!best || cost < best.cost) best = { rx, gap: Math.round(gap * 1000) / 1000, cost };
  }
  return best;
}
