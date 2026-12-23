// CAST-A (piece 2): what is sewn on to a body after the service made it. SEW[name](prim, model, rig) -> { pos, nrm, uv, joints, weights, idx }. Used by cast2_build.mjs.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
/** the triangles that stay: keep(vertex index) false for all three corners = the triangle goes. Points nobody uses any more go too */
function trim(P, keep) {
  const map = new Map(), idx = [], pos = [], nrm = [], uv = [], joints = [], weights = [], put = (i) => { let k = map.get(i); if (k === undefined) { k = map.size; map.set(i, k); for (let q = 0; q < 3; q++) { pos.push(P.pos[i * 3 + q]); nrm.push(P.nrm[i * 3 + q]); } for (let q = 0; q < 2; q++) uv.push(P.uv[i * 2 + q]); for (let q = 0; q < 4; q++) { joints.push(P.joints[i * 4 + q]); weights.push(P.weights[i * 4 + q]); } } return k; };
  for (let t = 0; t < P.idx.length; t += 3) { const a = P.idx[t], b = P.idx[t + 1], c = P.idx[t + 2]; if (keep(a) || keep(b) || keep(c)) idx.push(put(a), put(b), put(c)); }
  return { pos, nrm, uv, joints, weights, idx };
}
/**
 * a robe: rings from y0 down to the floor, an ellipse that widens and trails behind, folds, a hem in rags. sec = [[y, rx, rz, cz], ...] top to bottom · hem = how high the rags are torn (m) · patch = [u0, v0, u1, v1] a clean piece of cloth in the picture
 * hung on the hips above, on the two thighs and shins below (half and half in the middle): motion.js swings them together, so the robe swings like one bell
 */
function robe(V, J, { sec, n = 40, folds = 9, depth = 0.1, hem = 0.14, patch, seed = 1, both = true, knee = 0.5, hip = 0.86 }) {
  const m = sec.length, base = V.pos.length / 3, at = (r, i) => { const a = (i / n) * Math.PI * 2, s = sec[r], u = r / (m - 1), fold = 1 + depth * u * (Math.cos(a * folds + seed) * 0.65 + Math.cos(a * (folds * 2 + 1) + seed * 2.3) * 0.35), rag = r === m - 1 ? hem * (0.25 + 0.75 * hash(i % n + seed * 31)) * (i % 2 ? 1 : 0.15) : r === m - 2 ? hem * 0.35 * hash((i % n) * 3 + seed) : 0; return [Math.sin(a) * s[1] * fold, s[0] + rag, s[3] + Math.cos(a) * s[2] * fold]; };
  for (let r = 0; r < m; r++) for (let i = 0; i <= n; i++) {
    const p = at(r, i), a = at(r, i - 1), b = at(r, i + 1), c = at(Math.max(0, r - 1), i), d = at(Math.min(m - 1, r + 1), i), tx = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ty = [c[0] - d[0], c[1] - d[1], c[2] - d[2]], q = [ty[1] * tx[2] - ty[2] * tx[1], ty[2] * tx[0] - ty[0] * tx[2], ty[0] * tx[1] - ty[1] * tx[0]], s = Math.sign(q[0] * p[0] + q[2] * (p[2] - sec[r][3])) || 1, l = Math.hypot(...q) || 1;
    V.pos.push(...p); V.nrm.push(s * q[0] / l, s * q[1] / l, s * q[2] / l); V.uv.push(patch[0] + (patch[2] - patch[0]) * Math.abs(((i / n) * 4) % 2 - 1), patch[1] + (patch[3] - patch[1]) * (r / (m - 1)));
    const right = clamp(0.5 - p[0] / 0.22, 0, 1), th = clamp((hip - p[1]) / 0.28, 0, 1), kn = th * clamp((knee + 0.1 - p[1]) / 0.3, 0, 1), up = th - kn; let w = [[J.hips, 1 - th], [J.uplegL, up * (1 - right)], [J.uplegR, up * right], [J.legL, kn * (1 - right)], [J.legR, kn * right]].sort((x, y) => y[1] - x[1]).slice(0, 4); const sum = w.reduce((x, y) => x + y[1], 0);
    for (const [j, x] of w) { V.joints.push(j); V.weights.push(x / sum); }
  }
  for (let r = 0; r < m - 1; r++) for (let i = 0; i < n; i++) { const a = base + r * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; V.idx.push(a, c, b, b, c, d); if (both && r >= m - 3) V.idx.push(a, b, c, b, d, c); }   // (the inside of the last two rows is seen between the rags)
}
const jointsOf = (M, rig) => { const o = {}; M.skin.joints.forEach((n, i) => { const k = rig.keyOf[n]; if (k) o[k] = i; }); return o; };
const main = (P, i) => { let b = 0; for (let k = 1; k < 4; k++) if (P.weights[i * 4 + k] > P.weights[i * 4 + b]) b = k; return P.joints[i * 4 + b]; };
export const SEW = {
  /** tonight's dead have no legs: trousers and boots go, a torn robe hangs under the habit down to the ground */
  ghost_nun(P, M, rig) {
    const J = jointsOf(M, rig), low = new Set([J.legL, J.legR, J.footL, J.footR, J.toeL, J.toeR]), V = trim(P, (i) => !(P.pos[i * 3 + 1] < 0.53 && low.has(main(P, i))) && P.pos[i * 3 + 1] > 0.42);
    robe(V, J, { sec: [[0.9, 0.15, 0.115, 0.01], [0.72, 0.2, 0.135, 0.005], [0.55, 0.235, 0.15, -0.005], [0.36, 0.255, 0.17, -0.02], [0.18, 0.28, 0.2, -0.05], [0.0, 0.3, 0.235, -0.09]], patch: [0.56, 0.235, 0.7, 0.42], folds: 8, depth: 0.12, hem: 0.17, seed: 2, both: false }   /* (she is half seen through: an inside drawn too would lie over the outside as a pale band) */);
    return V;
  },
};
