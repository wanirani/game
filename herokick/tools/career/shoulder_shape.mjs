// tools/career/shoulder_shape.mjs — 어깨의 모양을 눈이 보는 대로 잰다. 순수한 셈이라 node 와 페이지가 같은 것을 쓴다. 담당 tools.
//   const T = topo({ idx, tag, rest, W, I, names })     몸 하나에 한 번: 붙은 점, 트인 가장자리(소매 끝), 팔마다 볼 삼각형
//   measure(T, pos, joints, restJoints, side, views) → 잰 값 (아래 M 의 칸). 길이 m, 각 도
// 재는 것
//   root     팔의 축을 가로로 자른 단면을 열두 쪽에서 본 굵기의 가장 얇은 값 ÷ 쉬는 자세의 위팔 굵기. 어깨가 빨대처럼 가늘어지면 작다
//   waist    같은 쪽에서 본 굵기가 어깨 쪽과 팔 쪽 둘보다 잘록한 정도 (1 = 잘록하지 않다)
//   cap      관절에서 어깨의 바깥 · 위 겉까지의 가장 짧은 거리 ÷ 쉬는 자세의 그것. 둥근 덩어리가 납작해지거나 관절이 살 밖으로 나오면 작다
//   edge     윤곽이 밖으로 꺾이는 가장 큰 각 (3 cm 앞뒤의 줄 사이). 네모난 몸통 모서리
//   pit      윤곽이 안으로 꺾이는 가장 큰 각 (겨드랑이와 목 옆)
//   turned   겉으로 보이는 뒤집힌 면 cm² · poke 소매를 뚫고 나온 팔 mm · gape 소매 끝과 팔의 틈 mm
export const un = (a) => { const l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.sqrt(dot(a, a));
/** 팔을 드는 쪽 (왼팔 기준: x 밖, z 앞) */
export const DIRS = { side: [1, 0, 0], fwd: [0, 0, 1], scap: un([1, 0, 1]), cross: un([-0.5, 0, 0.87]), back: un([0.35, 0, -1]) };
const at3 = (p, i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], DEG = 180 / Math.PI;
const bare = (n) => String(n).replace(/^.*:/, '');

export function topo({ idx, tag, rest, W, I, names, many = false }) {
  const n = rest.length / 3, weld = new Int32Array(n), seen = new Map(), T = { idx, tag, rest, n, many, tris: {}, upper: {}, all: {}, open: {}, sleeve: !!tag && tag.includes(1) && tag.includes(2) };
  for (let i = 0; i < n; i++) { const k = `${Math.round(rest[i * 3] * 4000)},${Math.round(rest[i * 3 + 1] * 4000)},${Math.round(rest[i * 3 + 2] * 4000)}`; if (seen.has(k)) weld[i] = seen.get(k); else { seen.set(k, i); weld[i] = i; } }
  const near = (side, neck = true) => { const other = side === 'L' ? 'Right' : 'Left', my = side === 'L' ? 'Left' : 'Right', off = names.map((nm) => { const b = bare(nm); return b.startsWith(other) || (neck && /^(neck|head|headfront|head_end|HatBone)/i.test(b)) || /UpLeg|Leg$|Foot|Toe/.test(b) || b === my + 'Hand' ? 1 : 0; }); const w = new Float32Array(n); for (let v = 0; v < n; v++) for (let k = 0; k < 4; k++) if (off[I[v * 4 + k]]) w[v] += W[v * 4 + k]; return w; };
  // 관절이 살 속에 있는지 볼 온몸: 제 아래팔 · 손만 뺀다
  const wholeOf = (side) => { const my = side === 'L' ? 'Left' : 'Right', off = names.map((nm) => [my + 'Hand', my + 'ForeArm'].includes(bare(nm))), out = []; for (let t = 0; t < idx.length; t += 3) { let w = 0; for (let k = 0; k < 4; k++) if (off[I[idx[t] * 4 + k]]) w += W[idx[t] * 4 + k]; if (w < 0.5) out.push(t); } return Uint32Array.from(out); };
  // 팔마다 볼 삼각형 (머리 · 목 · 손 · 다리 · 다른 팔은 뺀다)과 그 트인 가장자리: 소매 끝 · 목둘레 · 뺀 곳의 경계
  for (const s of 'LR') {
    const w0 = near(s), w1 = T.sleeve ? near(s, false) : w0, out = [], edges = new Map(), open = new Set();      // 옷(표시 1)의 목둘레 줄은 목뼈를 조금 따르지만 목이 아니라 어깨의 윗면이다. 빼면 단면이 거기서 끊겨 굵기가 절반으로 읽힌다 (12-31)
    for (let t = 0; t < idx.length; t += 3) { const w = T.sleeve && tag[t / 3] === 1 ? w1 : w0; if (!(w[idx[t]] + w[idx[t + 1]] + w[idx[t + 2]] < 1.2 && (!tag || tag[t / 3] < 3))) continue; out.push(t); for (let k = 0; k < 3; k++) { const a = weld[idx[t + k]], b = weld[idx[t + (k + 1) % 3]], q = a < b ? a * n + b : b * n + a; edges.set(q, (edges.get(q) || 0) + 1); } }
    for (const [q, c] of edges) if (c === 1) { open.add(Math.floor(q / n)); open.add(q % n); }
    T.tris[s] = Uint32Array.from(out); const fore = names.map((nm) => /ForeArm$/.test(bare(nm))); T.upper[s] = T.tris[s].filter((t) => { let w = 0; for (let j = 0; j < 3; j++) for (let k = 0; k < 4; k++) if (fore[I[idx[t + j] * 4 + k]]) w += W[idx[t + j] * 4 + k]; return w < 1.5; });      // 굽힌 팔의 아래팔이 어깨 옆에 와도 어깨로 세지 않는다
    T.all[s] = wholeOf(s); T.open[s] = [...open];
  }
  return T;
}

/** 평면(점 c, 법선 d)으로 자른 토막들을 (u, v) 평면에: [u0, v0, u1, v1, 표시, …] */
function cut(T, pos, tris, c, d, u, v, reach) {
  const out = [], rim = [], idx = T.idx, tag = T.tag, h = [0, 0, 0], q = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let n = 0; n < tris.length; n++) {
    const t = tris[n]; for (let k = 0; k < 3; k++) { const i = idx[t + k] * 3; q[k][0] = pos[i] - c[0]; q[k][1] = pos[i + 1] - c[1]; q[k][2] = pos[i + 2] - c[2]; h[k] = dot(q[k], d); }
    if ((h[0] > 0) === (h[1] > 0) && (h[1] > 0) === (h[2] > 0)) continue;
    const p = []; for (let k = 0; k < 3; k++) { const m = (k + 1) % 3; if ((h[k] > 0) !== (h[m] > 0)) { const f = h[k] / (h[k] - h[m]), x = add(q[k], sub(q[m], q[k]), f); p.push(dot(x, u), dot(x, v)); } }
    if (T.many) { if (Math.hypot(p[0], p[1]) <= reach || Math.hypot(p[2], p[3]) <= reach) out.push(p[0], p[1], p[2], p[3], tag ? tag[t / 3] : 1); continue; }      // 영웅: 여러 껍데기로 된 몸이라 토막째 (shoulder_heroes.json 의 12.0 값도 이렇게 쟀다)
    // 팔이 몸통에 붙은 자리의 단면은 몸통까지 이어진다. 둘레 reach 안만 본다: 줄을 원에서 자르고, 살이 원 밖으로 이어지는 곳은 그 원의 활로 막는다.
    // 토막째 두거나 자르기만 하면 몸통이 넓을수록, 삼각형이 클수록 굵기가 작게 읽혔다 (12-31: 매끈한 어깨가 '잘록하다' 로 걸렸다)
    const x = p[2] - p[0], y = p[3] - p[1], A = x * x + y * y, B = p[0] * x + p[1] * y, D = B * B - A * (p[0] * p[0] + p[1] * p[1] - reach * reach); if (D <= 0 || A < 1e-14) continue;
    const f0 = Math.max(0, (-B - Math.sqrt(D)) / A), f1 = Math.min(1, (-B + Math.sqrt(D)) / A), g = tag ? tag[t / 3] : 1; if (f0 >= f1) continue;
    const q0 = [p[0] + x * f0, p[1] + y * f0], q1 = [p[0] + x * f1, p[1] + y * f1]; out.push(q0[0], q0[1], q1[0], q1[1], g);
    if (f0 > 0 || f1 < 1) { const nn = cross(sub(q[1], q[0]), sub(q[2], q[0])), a = dot(nn, u), b = dot(nn, v); for (const [on, e] of [[f0 > 0, q0], [f1 < 1, q1]]) if (on) rim.push([Math.atan2(e[1], e[0]), -a * e[1] + b * e[0] < 0 ? 1 : -1, g]); }      // 1 = 각이 커지는 쪽이 살 속
  }
  rim.sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < rim.length; i++) { const a = rim[i], b = rim[(i + 1) % rim.length]; if (a[1] < 0 || b[1] > 0 || a[2] !== b[2]) continue; let w = b[0] - a[0]; if (w <= 0) w += 2 * Math.PI; const n = Math.ceil(w / 0.2); for (let k = 0; k < n; k++) { const s = a[0] + (w * k) / n, e = a[0] + (w * (k + 1)) / n; out.push(reach * Math.cos(s), reach * Math.sin(s), reach * Math.cos(e), reach * Math.sin(e), a[2]); } }
  return out;
}
/** 토막들을 th 쪽으로 본 굵기: 축에 걸친(또는 가장 가까운) 덩어리의 폭 */
function widthAt(seg, th, gap = 0.006) {
  const c = Math.cos(th), s = Math.sin(th), iv = []; for (let i = 0; i < seg.length; i += 5) { const a = seg[i] * c + seg[i + 1] * s, b = seg[i + 2] * c + seg[i + 3] * s; iv.push(a < b ? [a, b] : [b, a]); }
  if (!iv.length) return 0; iv.sort((a, b) => a[0] - b[0]);
  let best = 9, w = 0, lo = iv[0][0], hi = iv[0][1]; const end = () => { const d = lo <= 0 && hi >= 0 ? 0 : Math.min(Math.abs(lo), Math.abs(hi)); if (d < best) { best = d; w = hi - lo; } };
  for (let i = 1; i < iv.length; i++) { if (iv[i][0] > hi + gap) { end(); lo = iv[i][0]; hi = iv[i][1]; } else if (iv[i][1] > hi) hi = iv[i][1]; }
  end(); return best > 0.08 ? 0 : w;
}
/** 축에 걸친(또는 가장 가까운) 덩어리의 토막만. 가슴 앞이나 등 뒤로 지나가는 팔은 몸통과 겹쳐 보일 뿐 이어지지 않았다: 줄이 이어지거나 gap 안으로 닿은 것만 한 덩어리다 (12-31: 앞으로 뻗은 팔의 '굵기' 에 뒤의 가슴이 더해져 그 앞의 매끈한 어깨가 '잘록하다' 로 걸렸다) */
const near2 = (x, y, a, b, c, d) => { const u = c - a, v = d - b, l = u * u + v * v, t = l ? Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / l)) : 0; return (x - a - u * t) ** 2 + (y - b - v * t) ** 2; };
function lumpOf(seg, gap = 0.006) {
  const n = seg.length / 5; if (n < 2) return seg; const id = new Int32Array(n).map((_, i) => i), root = (i) => { while (id[i] !== i) i = id[i] = id[id[i]]; return i; }, g2 = gap * gap;
  for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) { const a = root(i), b = root(j); if (a === b) continue; const I = i * 5, J = j * 5, p = seg[I], q = seg[I + 1], r = seg[I + 2], s = seg[I + 3], w = seg[J], x = seg[J + 1], y = seg[J + 2], z = seg[J + 3];
    if (near2(p, q, w, x, y, z) < g2 || near2(r, s, w, x, y, z) < g2 || near2(w, x, p, q, r, s) < g2 || near2(y, z, p, q, r, s) < g2 || ((r - p) * (x - q) - (s - q) * (w - p) > 0) !== ((r - p) * (z - q) - (s - q) * (y - p) > 0) && ((y - w) * (q - x) - (z - x) * (p - w) > 0) !== ((y - w) * (s - x) - (z - x) * (r - w) > 0)) id[a] = b; }
  // 축을 두른 덩어리(감은 각이 한 바퀴)가 먼저, 없으면 가장 가까운 것
  const G = new Map(); for (let i = 0; i < n; i++) { const k = root(i), I = i * 5, o = G.get(k) || { d: 9, w: 0, on: [] }, a = Math.atan2(seg[I + 1], seg[I]), b = Math.atan2(seg[I + 3], seg[I + 2]); let e = b - a; if (e > Math.PI) e -= 2 * Math.PI; if (e < -Math.PI) e += 2 * Math.PI; o.d = Math.min(o.d, near2(0, 0, seg[I], seg[I + 1], seg[I + 2], seg[I + 3])); o.on.push(i); o.w += Math.abs(e); G.set(k, o); }
  let best = null; for (const o of G.values()) { const wrap = o.w > 5.2 ? 0 : 1; if (!best || wrap < best.wrap || (wrap === best.wrap && o.d < best.d)) best = { ...o, wrap }; }
  return best.on.flatMap((i) => seg.slice(i * 5, i * 5 + 5));
}
const NTH = 12;
/** 축의 자리(m)마다 열두 쪽의 굵기 */
export function widths(T, pos, side, A, E, stations) {
  const d = un(sub(E, A)), u = un(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1])), v = cross(d, u);
  return stations.map((t) => { const all = cut(T, pos, T.upper[side], add(A, d, t), d, u, v, 0.17), seg = T.many ? all : lumpOf(all), w = []; for (let k = 0; k < NTH; k++) w.push(widthAt(seg, (k * Math.PI) / NTH)); return w; });
}
const HIT = [0, 0];      // 가장 가까운 면까지의 거리, 1 = 안에서 밖으로 나간다
/** 점 c 에서 dir 로 나간 줄이 몸을 마지막으로 뚫고 나가는 거리 (0 = 만나지 않음) */
function reachOut(T, pos, tris, c, dir, max, want = 0) {
  let far = 0; HIT[0] = 9; HIT[1] = 0; const idx = T.idx, tag = T.tag;
  for (let n = 0; n < tris.length; n++) {
    const t = tris[n]; if (want && tag[t / 3] !== want) continue;
    const a = idx[t] * 3, b = idx[t + 1] * 3, e = idx[t + 2] * 3, x = pos[a] - c[0], y = pos[a + 1] - c[1], z = pos[a + 2] - c[2];
    const e1 = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]], e2 = [pos[e] - pos[a], pos[e + 1] - pos[a + 1], pos[e + 2] - pos[a + 2]], p = cross(dir, e2), det = dot(e1, p); if (det > -1e-12 && det < 1e-12) continue;
    const s = [-x, -y, -z], uu = dot(s, p) / det; if (uu < -1e-4 || uu > 1.0001) continue; const q = cross(s, e1), vv = dot(dir, q) / det; if (vv < -1e-4 || uu + vv > 1.0001) continue;
    const h = dot(e2, q) / det; if (h > far && h < max) far = h; if (h > 0 && h < HIT[0]) { HIT[0] = h; HIT[1] = det < 0 ? 1 : -1; }
  }
  return far;
}
/** 팔의 회전으로 옮겨 온 '밖' (쉬는 자세의 옆) */
const turnBy = (v, a, b) => { const c = cross(a, b), d = dot(a, b); if (d < -0.9999) return [-v[0], -v[1], -v[2]]; const k = cross(c, v), m = cross(c, k); return [v[0] + k[0] + m[0] / (1 + d), v[1] + k[1] + m[1] / (1 + d), v[2] + k[2] + m[2] / (1 + d)]; };
function capRays(d0, d1, side) {
  const out0 = un(sub([side === 'L' ? 1 : -1, 0, 0], [d0[0] * d0[0] * (side === 'L' ? 1 : -1), d0[1] * d0[0] * (side === 'L' ? 1 : -1), d0[2] * d0[0] * (side === 'L' ? 1 : -1)])), n = un(turnBy(out0, d0, d1)), m = cross(d1, n), R = [];
  for (const a of [70, 95]) for (const b of [-50, -25, 0, 25, 50]) { const ca = Math.cos(a / DEG), sa = Math.sin(a / DEG), cb = Math.cos(b / DEG), sb = Math.sin(b / DEG); R.push(un([0, 1, 2].map((i) => ca * d1[i] + sa * (cb * n[i] + sb * m[i])))); }
  return R;
}

/** 보는 쪽 [오른쪽, 위, 보는 이 쪽] */
export const EYES = { 앞: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], 뒤: [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], 옆: [[0, 0, -1], [0, 1, 0], [1, 0, 0]], 비스듬: [[0.77, 0, -0.64], [0, 1, 0], [0.64, 0, 0.77]] };
const PX = 0.0025, N = 192;      // 한 점 2.5 mm, 48 cm 네모
const mask = new Int8Array(N * N), zb = new Float32Array(N * N);
/** 한 쪽에서 본 윤곽: [밖으로 꺾인 각, 안으로 꺾인 각, 뒤집힌 면 cm²] */
function outline(T, pos, side, A, eye) {
  let [R, U, F] = EYES[eye]; if (eye === '옆' && side === 'R') { R = [0, 0, 1]; F = [-1, 0, 0]; } if (eye === '비스듬' && side === 'R') { R = [0.77, 0, 0.64]; F = [-0.64, 0, 0.77]; }
  mask.fill(0); zb.fill(-9); const tris = T.tris[side], idx = T.idx, cx = N / 2, P = new Float32Array(9);
  for (let n = 0; n < tris.length; n++) {
    const t = tris[n]; for (let k = 0; k < 3; k++) { const q = sub(at3(pos, idx[t + k]), A); P[k * 3] = cx + dot(q, R) / PX; P[k * 3 + 1] = cx - dot(q, U) / PX; P[k * 3 + 2] = dot(q, F); }
    const [x1, y1, z1, x2, y2, z2, x3, y3, z3] = P, ar = (x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1); if (Math.abs(ar) < 1e-7) continue;
    const xa = Math.max(0, Math.ceil(Math.min(x1, x2, x3))), xb = Math.min(N - 1, Math.floor(Math.max(x1, x2, x3))), ya = Math.max(0, Math.ceil(Math.min(y1, y2, y3))), yb = Math.min(N - 1, Math.floor(Math.max(y1, y2, y3)));
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) { const a = ((x2 - x) * (y3 - y) - (x3 - x) * (y2 - y)) / ar, b = ((x3 - x) * (y1 - y) - (x1 - x) * (y3 - y)) / ar, c = 1 - a - b; if (a < -0.001 || b < -0.001 || c < -0.001) continue; const z = a * z1 + b * z2 + c * z3, o = y * N + x; if (z > zb[o]) { zb[o] = z; mask[o] = ar < 0 ? 1 : 2; } }
  }
  const hem = T.open[side].map((i) => { const q = sub(at3(pos, i), A); return [cx + dot(q, R) / PX, cx - dot(q, U) / PX]; }).filter((q) => q[0] > -20 && q[0] < N + 20 && q[1] > -20 && q[1] < N + 20);
  const byHem = (x, y, r) => hem.some((h) => (h[0] - x) ** 2 + (h[1] - y) ** 2 < r * r);
  let turned = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (mask[y * N + x] === 2 && zb[y * N + x] < 0.13 && Math.hypot(x - cx, y - cx) < 0.15 / PX && !byHem(x, y, 0.022 / PX)) turned++;
  // 가장 큰 덩어리의 바깥 줄을 따라간다 (Moore)
  const lab = new Int16Array(N * N); let big = 0, size = 0, id = 0; const st = [];
  for (let o = 0; o < N * N; o++) if (mask[o] && !lab[o]) { id++; let c = 0; st.push(o); lab[o] = id; while (st.length) { const q = st.pop(); c++; const x = q % N; for (const m of [q - N, q + N, x ? q - 1 : -1, x < N - 1 ? q + 1 : -1]) if (m >= 0 && m < N * N && mask[m] && !lab[m]) { lab[m] = id; st.push(m); } } if (c > size) { size = c; big = id; } }
  if (!big) return [0, 0, 0];
  const on = (x, y) => x >= 0 && y >= 0 && x < N && y < N && lab[y * N + x] === big, D8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  let s = 0; while (lab[s] !== big) s++; const L = []; let x = s % N, y = (s / N) | 0, dir = 6; const x0 = x, y0 = y;
  for (let g = 0; g < 6000; g++) { L.push([x, y]); let k = 0; for (; k < 8; k++) { const q = (dir + 6 + k) % 8; if (on(x + D8[q][0], y + D8[q][1])) { dir = q; x += D8[q][0]; y += D8[q][1]; break; } } if (k === 8 || (x === x0 && y === y0 && L.length > 2)) break; }
  const M = L.length, H = Math.round(0.03 / PX), sm = L.map((_, i) => { let a = 0, b = 0; for (let k = -3; k <= 3; k++) { const q = L[(i + k + M * 4) % M]; a += q[0]; b += q[1]; } return [a / 7, b / 7]; });
  let edge = 0, pit = 0;
  for (let i = 0; i < M; i++) {
    const p = sm[i]; if (Math.hypot(p[0] - cx, p[1] - cx) > 0.14 / PX || byHem(p[0], p[1], 0.03 / PX)) continue;
    const a = sm[(i - H + M * 4) % M], b = sm[(i + H) % M]; if ([a, b].some((q) => q[0] < 4 || q[1] < 4 || q[0] > N - 5 || q[1] > N - 5)) continue;
    const ux = p[0] - a[0], uy = p[1] - a[1], vx = b[0] - p[0], vy = b[1] - p[1], ang = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy) * DEG;
    if (ang > edge) edge = ang; if (-ang > pit) pit = -ang;
  }
  return [edge, pit, turned * PX * PX * 1e4];
}

/** 막: 쉴 때의 세 배 넘게 늘어난 면(변이 7 cm 넘게)의 넓이 cm². 팔에 붙은 점과 몸통에 붙은 점을 잇는 면이 겨드랑이에 천막처럼 선다 */
function web(T, pos, side, k) {
  const g = T.idx, P = T.rest, d = (Q, i, j) => Math.hypot(Q[i * 3] - Q[j * 3], Q[i * 3 + 1] - Q[j * 3 + 1], Q[i * 3 + 2] - Q[j * 3 + 2]); let sum = 0;
  for (const t of T.all[side]) { const a = g[t], b = g[t + 1], c = g[t + 2]; if ((P[a * 3] + P[b * 3] + P[c * 3]) * (side === 'L' ? 1 : -1) < 0) continue; let on = false; for (const [i, j] of [[a, b], [b, c], [c, a]]) { const n = d(pos, i, j); if (n > 0.07 * k && n > 3 * d(P, i, j)) { on = true; break; } } if (on) sum += len(cross(sub(at3(pos, b), at3(pos, a)), sub(at3(pos, c), at3(pos, a)))) / 2; }
  return sum * 1e4 / k / k;
}
/** 소매(표시 1)와 팔(표시 2)이 따로인 몸: [소매를 뚫고 나온 팔, 소매 안의 가장 넓은 틈] mm */
function sleeve(T, pos, side, A, d, k) {
  const u = un(cross(d, [0.3, 0.2, 0.9])), v = cross(d, u), chest = un([side === 'L' ? -1 : 1, -0.7, 0]); let poke = 0, gape = 0;
  for (const t of [0.05, 0.075, 0.1, 0.115]) for (let q = 0; q < 12; q++) { const c = Math.cos(q * Math.PI / 6), s = Math.sin(q * Math.PI / 6), r = [0, 1, 2].map((i) => c * u[i] + s * v[i]); if (dot(r, chest) > 0.35) continue; /* 몸통 쪽은 몸통의 옷이 걸린다 */ const at = add(A, d, t * k), a = reachOut(T, pos, T.upper[side], at, r, 0.12, 2), b = reachOut(T, pos, T.upper[side], at, r, 0.12, 1); if (a && b) { poke = Math.max(poke, (a - b) * 1000 / k); gape = Math.max(gape, (b - a) * 1000 / k); } }
  return [poke, gape];
}
const ST = [-0.01, 0.01, 0.03, 0.05, 0.07, 0.09, 0.115, 0.14];
// ───────────────────────── 문턱 ─────────────────────────
// 사람(MakeHuman 의 몸, 제 연결 값, 어깨뼈가 사람만큼 따라감)의 가장 나쁜 값과 12.0 사이에서 사람 쪽에 여유를 두고 정했다 (shoulder_check.mjs self 가 둘을 다시 잰다). 고친 몸을 보고 맞춘 값이 아니다
//            사람의 가장 나쁜 값      12.0 (팔을 90~165도 옆으로)
//   root     1.01                     0.78 → 0.44
//   waist    0.80 (60도부터)          0.68 → 0.51
//   cap      0.79                     0.28 → 0.00
//   edge     48 (늘어뜨리면 22)       70   (늘어뜨리면 45)
//   web      92 cm² (165도 앞으로)      0  (12.0 은 팔과 몸통이 따로인 껍데기라 막이 없다. 영웅은 0~900)
// 게임의 진짜 자세 8백여 개(상점의 방)를 사람의 몸에 입혀 본 값: 가운데 1.00 · 0.90 · 0.86, 사람이 갈 수 없는 쪽으로 간 팔을 빼면 가장 나쁜 스물에 하나가 0.95 · 0.77 · 0.56
export const LIMIT = Object.freeze({ root: 0.88, waist: 0.72, cap: 0.5, edge: 55, edge0: 36, turned: 2.5, web: 120, poke: 5, gape: 12 });
/** 위팔이 등 뒤로 간 각이 사람의 한계를 넘은 양 (도). d = 가슴에서 본 위팔의 쪽 (z 앞): 내린 팔은 60도, 옆으로 든 팔은 38도, 머리 쪽으로 든 팔은 30도까지 뒤로 간다 */
export const pastBack = (d, lift) => { const lim = lift < 60 ? 60 : lift < 90 ? 60 - (lift - 60) * 22 / 30 : lift < 120 ? 38 - (lift - 90) * 8 / 30 : 30; return Math.max(0, Math.asin(Math.max(-1, Math.min(1, -d[2]))) * DEG - lim); };
/** 잰 값에서 어긴 것 [[칸, 값, 말]]. lift = 든 각 */
export function faults(m, lift) {
  const out = [], L = LIMIT, put = (on, k, say) => { if (on) out.push([k, m[k], say]); };
  put(lift > 45 && m.root < L.root, 'root', `어깨가 빨대처럼 가늘다: 관절에서 ${(m.rootAt * 100).toFixed(0)} cm 가 위팔 굵기의 ${m.root.toFixed(2)} 배 (≥ ${L.root})`);
  put(lift > 55 && m.waist < L.waist, 'waist', `잘록하다: 관절에서 ${(m.waistAt * 100).toFixed(0)} cm 가 앞뒤 굵기의 ${m.waist.toFixed(2)} 배 (≥ ${L.waist})`);
  put(m.cap < L.cap, 'cap', `어깨의 둥근 덩어리가 꺼졌다: 관절에서 겉까지가 쉴 때의 ${m.cap.toFixed(2)} 배 (≥ ${L.cap})`);
  put(m.edge > (lift < 20 ? L.edge0 : L.edge), 'edge', `네모난 모서리: ${m.edgeOf}에서 본 윤곽이 3 cm 사이에 ${m.edge.toFixed(0)}도 꺾인다 (≤ ${lift < 20 ? L.edge0 : L.edge})`);
  put(m.turned > L.turned, 'turned', `뒤집힌 면 ${m.turned.toFixed(1)} cm² (≤ ${L.turned})`);
  put(m.web > L.web, 'web', `팔과 몸통 사이에 늘어난 막 ${m.web.toFixed(0)} cm² (≤ ${L.web})`);
  put(m.poke > L.poke, 'poke', `팔이 소매를 ${m.poke.toFixed(0)} mm 뚫고 나온다 (≤ ${L.poke})`);
  put(m.gape > L.gape, 'gape', `소매와 팔이 쉴 때보다 ${m.gape.toFixed(0)} mm 더 벌어진다 (≤ ${L.gape})`);
  return out;
}
/** 재는 자세 [든 각, 쪽] */
export const POSES = [[0, 'side'], [30, 'side'], [60, 'side'], [90, 'side'], [125, 'side'], [165, 'side'], [30, 'fwd'], [60, 'fwd'], [90, 'fwd'], [125, 'fwd'], [165, 'fwd'], [90, 'scap'], [125, 'scap'], [60, 'cross'], [90, 'cross'], [125, 'cross'], [30, 'back'], [60, 'back']];
export const WAY = { side: '옆으로', fwd: '앞으로', scap: '비스듬히 앞으로', cross: '가슴 앞으로', back: '뒤로' };

/** 쉬는 자세의 자: 위팔의 굵기 · 어깨 덩어리의 두께 */
export function ruler(T, J, side) {
  const A = J['arm' + side], E = J['forearm' + side], l = len(sub(E, A)), d = un(sub(E, A)), thin = (Q) => Math.min(...widths(Q, T.rest, side, A, E, [0.5 * l, 0.6 * l]).flat().filter((x) => x > 0));
  let arm = thin(T); if (T.sleeve) arm = Math.min(arm, 1.15 * thin({ ...T, upper: { [side]: T.upper[side].filter((t) => T.tag[t / 3] === 2) } }));      // 헐렁한 소매가 자가 되지 않게: 살의 굵기에 천 한 겹 (1.15)
  return { A, d, l, arm, gape: T.sleeve ? sleeve(T, T.rest, side, A, d, 1)[1] : 0, cap: capRays(d, d, side).map((r) => reachOut(T, T.rest, T.upper[side], A, r, 0.2)), rest: widths(T, T.rest, side, A, E, ST) };
}
export function measure(T, pos, J, rule, side, eyes = Object.keys(EYES)) {
  const A = J['arm' + side], E = J['forearm' + side], d = un(sub(E, A)), k = len(sub(E, A)) / rule.l, W = widths(T, pos, side, A, E, ST.map((t) => t * k)).map((w) => w.map((x) => x / k));
  let root = 9, rootAt = 0, waist = 9, waistAt = 0;
  W.forEach((w, i) => { const m = Math.min(...w) / rule.arm; if (m < root) { root = m; rootAt = ST[i]; } });
  for (let th = 0; th < NTH; th++) for (let i = 0; i < ST.length - 1; i++) { let a = 0, b = 0; for (let j = 0; j < i; j++) a = Math.max(a, W[j][th]); for (let j = i + 1; j < ST.length; j++) b = Math.max(b, W[j][th]); if (i === 0) a = 9; const q = W[i][th] / Math.min(a, b || 9); if (q < waist) { waist = q; waistAt = ST[i]; } }
  // 쉬는 자세의 살이 아주 얇은 몸(1 cm)은 비율이 흔들리므로 위팔 굵기의 0.2 를 바닥으로 삼는다. 목 쪽으로 나간 줄은 목 안에서 끝나므로 관절이 살 속에 있는지만 본다
  const cap = Math.min(...capRays(rule.d, d, side).map((r, i) => { const h = reachOut(T, pos, T.upper[side], A, r, 0.22 * k); if (h) return h / k / Math.max(rule.cap[i], 0.2 * rule.arm); reachOut(T, pos, T.all[side], A, r, 1); return HIT[1] > 0 ? 1 : 0; }));
  let edge = 0, pit = 0, turned = 0, edgeOf = '', pitOf = ''; for (const e of eyes) { const [a, b, c] = outline(T, pos, side, A, e); if (a > edge) { edge = a; edgeOf = e; } if (b > pit) { pit = b; pitOf = e; } turned = Math.max(turned, c); }
  const [poke, gape] = T.sleeve ? sleeve(T, pos, side, A, d, k) : [0, 0];
  return { web: web(T, pos, side, k), root, rootAt, waist, waistAt, cap, edge, edgeOf, pit, pitOf, turned, poke, gape: Math.max(0, gape - rule.gape) };
}
