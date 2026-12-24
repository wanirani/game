// v2 char3d — hair and loose cloth with bones of their own (cloth_<strand>_<i>, put into a model by tools/v2/cloth_bake.py). docs/v2/ANIM_LIBRARY.md 11
// Each bone is a stick whose end is a point with a speed of its own in the world: it hangs, the air holds it back (so it streams behind a runner), it keeps some of the shape it was modelled in,
// and it does not go through the back or the thighs. One pass a tick over two to four sticks; nothing allocated after the first call.
import { qmul, qconj } from './skel.js';
const KIND = {   // stiff = share of the way back to the modelled shape in a tick · air = share of the speed lost to the air in a tick · g = px/s² · turn: share of the body's own turning that the cloth simply takes part in (a skirt; without it a woman who turns round to answer opens like an umbrella) · side: which way the body is (-1 = it hangs behind it, +1 = in front)
  tail: { stiff: 0.085, air: 0.075, g: 2000, side: -1, gap: 0.125, turn: 0 }, veil: { stiff: 0.12, air: 0.085, g: 1900, side: -1, gap: 0.13 }, sashR: { stiff: 0.09, air: 0.085, g: 2000, side: 1, gap: 0.1 }, sashL: { stiff: 0.09, air: 0.085, g: 2000, side: 1, gap: 0.1 },
  backR: { stiff: 0.09, air: 0.085, g: 2000, side: -1, gap: 0.115, turn: 0.88 }, backL: { stiff: 0.09, air: 0.085, g: 2000, side: -1, gap: 0.115, turn: 0.88 },   // PIECE 4: a tabard's back halves: the thigh behind them pushes them, not the chest
  apronR: { stiff: 0.1, air: 0.1, g: 2200, side: 1, gap: 0.165, turn: 0.88 }, apronL: { stiff: 0.1, air: 0.1, g: 2200, side: 1, gap: 0.165, turn: 0.88 },   // BODIES2: the smith's leather (heavy, thick thighs) · Greta's split skirt before and behind the thigh · her braid lies on the breast
  skirtR: { stiff: 0.11, air: 0.1, g: 1900, side: 1, gap: 0.1, turn: 0.88 }, skirtL: { stiff: 0.11, air: 0.1, g: 1900, side: 1, gap: 0.1, turn: 0.88 }, trainR: { stiff: 0.11, air: 0.1, g: 1900, side: -1, gap: 0.1, turn: 0.88 }, trainL: { stiff: 0.11, air: 0.1, g: 1900, side: -1, gap: 0.1, turn: 0.88 },
  braid: { stiff: 0.12, air: 0.08, g: 2000, side: 1, gap: 0.135, breast: true },
};
const LEFT = /^(sash|back|apron|skirt|train)L$/, RIGHT = /^(sash|back|apron|skirt|train)R$/;
const hyp3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
const P = [0, 0, 0, 1], A = [0, 0, 0, 1], B = [0, 0, 0, 1], Q = [0, 0, 0, 1], R0 = [0, 0, 0, 1];
/** the strands of a rig, or null when its model has none */
export function clothOf(rig) {
  const L = [], N = rig.model.nodes; let last = null;
  for (const i of rig.order) {
    const m = /^cloth_([A-Za-z]+)_(\d+)$/.exec(N[i].name); if (!m) continue;
    const kid = N[i].children[0], t = kid !== undefined ? N[kid].t : N[i].extras?.tip ?? [0, -0.1, 0], s = { j: i, K: KIND[m[1]] ?? KIND.tail, tx: t[0], ty: t[1], tz: t[2], len: hyp3(t[0], t[1], t[2]) * 1.0, x: 0.5, y: 0.5, z: 0.5, vx: 0.01, vy: 0.01, vz: 0.01, thigh: LEFT.test(m[1]) ? rig.key.get('uplegL') ?? -1 : RIGHT.test(m[1]) ? rig.key.get('uplegR') ?? -1 : -1, knee: LEFT.test(m[1]) ? rig.key.get('legL') ?? -1 : rig.key.get('legR') ?? -1, chain: last !== null && N[i].parent === last ? 1 : 0 };
    L.push(s); last = i;
  }
  return L.length ? { L, fresh: true, px: 0.5, py: 0.5, pz: 0.5, pdx: 0.5, pdz: 0.5, chest: rig.key.get('spine2') ?? -1, hips: rig.key.get('hips') ?? -1 } : null;
}
/** C = { x, y, z, dx, dz, s, dt }: where the body stands and how large it is (body.js). rig.world holds the finished pose; the cloth bones' R and world are written */
export function clothStep(rig, cl, C) {
  const W = rig.world, s = C.s, dt = C.dt, n = dt * 60, jx = C.x - cl.px, jy = C.y - cl.py, jz = C.z - cl.pz, far = 60 + 2400 * dt;
  if (jx * jx + jy * jy + jz * jz > far * far || C.dx * cl.pdx + C.dz * cl.pdz < 0.3) cl.fresh = true;   // set down somewhere else, or turned round at once (a talk begins): the cloth hangs, it does not fly like an umbrella
  const ox = cl.px, oz = cl.pz, odx = cl.pdx, odz = cl.pdz, turned = !cl.fresh && C.dx * odx + C.dz * odz < 0.99998;
  cl.px = C.x; cl.py = C.y; cl.pz = C.z; cl.pdx = C.dx; cl.pdz = C.dz;
  for (let i = 0; i < cl.L.length; i++) {
    const b = cl.L[i], K = b.K, o = b.j * 16; if (i && b.chain) rig.poseNode(b.j);
    // the stick as the body alone would hold it: from its root (ax, ay, az) to (gx, gy, gz), model space
    const ax = W[o + 12], ay = W[o + 13], az = W[o + 14], gx = W[o] * b.tx + W[o + 4] * b.ty + W[o + 8] * b.tz + ax, gy = W[o + 1] * b.tx + W[o + 5] * b.ty + W[o + 9] * b.tz + ay, gz = W[o + 2] * b.tx + W[o + 6] * b.ty + W[o + 10] * b.tz + az, len = Math.sqrt((gx - ax) * (gx - ax) + (gy - ay) * (gy - ay) + (gz - az) * (gz - az));
    const wx = C.x + (C.dx * gz - C.dz * gx) * s, wy = C.y + gy * s, wz = C.z + (C.dz * gz + C.dx * gx) * s;
    if (cl.fresh) { b.x = wx; b.y = wy; b.z = wz; b.vx = b.vy = b.vz = 0; }
    else if (turned && K.turn > 0) { let hx = odx + (C.dx - odx) * K.turn, hz = odz + (C.dz - odz) * K.turn; const h = Math.sqrt(hx * hx + hz * hz) || 1; hx /= h; hz /= h; const c = odx * hx + odz * hz, q = odx * hz - odz * hx, ex = b.x - ox, ez = b.z - oz, vx = b.vx; b.x = ox + ex * c - ez * q; b.z = oz + ex * q + ez * c; b.vx = vx * c - b.vz * q; b.vz = vx * q + b.vz * c; }
    const x0 = b.x, y0 = b.y, z0 = b.z;
    if (dt > 0) {
      const k = n > 1.5 ? 1 - Math.pow(1 - K.stiff, n) : K.stiff * n, a = n > 1.5 ? Math.pow(1 - K.air, n) : 1 - K.air * n; b.vx *= a; b.vy = b.vy * a - K.g * dt; b.vz *= a;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.x += (wx - b.x) * k; b.y += (wy - b.y) * k; b.z += (wz - b.z) * k;
    }
    // back into the body's space: the length, then the body's surface
    let ex = (b.x - C.x) / s, ez = (b.z - C.z) / s, px = -C.dz * ex + C.dx * ez - ax, py = (b.y - C.y) / s - ay, pz = C.dx * ex + C.dz * ez - az, l = Math.sqrt(px * px + py * py + pz * pz) || 1; px *= len / l; py *= len / l; pz *= len / l;
    if (K.breast === true) { const c = cl.chest * 16; if (cl.chest >= 0) { const h = ay + py - W[c + 13], zf = W[c + 14] + K.gap - az; if (pz < zf && h < 0.12) pz = zf; } }
    else if (K.side < 0 && b.thigh < 0) { const c = cl.chest * 16; if (cl.chest >= 0) { const h = ay + py - W[c + 13], zb = W[c + 14] - K.gap + (h < 0 ? h * -0.05 : h * 0.12) - az; if (pz > zb && h < 0.2) pz = zb; } }
    else if (b.thigh >= 0) { const u = b.thigh * 16, q = b.knee * 16, h = W[u + 13] - W[q + 13], t = h > 0.05 ? (W[u + 13] - ay - py) / h : (ay + py < W[u + 13] ? 1 : 0), v = t < 0 ? 0 : t > 1 ? 1 : t, zf = W[u + 14] + (W[q + 14] - W[u + 14]) * v + K.gap * K.side - az; if (K.side > 0 ? pz < zf : pz > zf) pz = zf; }
    l = Math.sqrt(px * px + py * py + pz * pz) || 1; px *= len / l; py *= len / l; pz *= len / l;
    { const mx = ax + px, mz = az + pz; b.x = C.x + (C.dx * mz - C.dz * mx) * s; b.y = C.y + (ay + py) * s; b.z = C.z + (C.dz * mz + C.dx * mx) * s; }
    if (dt > 0) { b.vx = (b.x - x0) / dt; b.vy = (b.y - y0) / dt; b.vz = (b.z - z0) / dt; const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz); if (v > 1500) { b.vx *= 1500 / v; b.vy *= 1500 / v; b.vz *= 1500 / v; } }
    // the bone onto the stick: the shortest turn, in the parent's frame
    const fx = (gx - ax) / len, fy = (gy - ay) / len, fz = (gz - az) / len; px /= len; py /= len; pz /= len;
    Q[0] = fy * pz - fz * py; Q[1] = fz * px - fx * pz; Q[2] = fx * py - fy * px; Q[3] = 1 + fx * px + fy * py + fz * pz; let q = Math.sqrt(Q[0] * Q[0] + Q[1] * Q[1] + Q[2] * Q[2] + Q[3] * Q[3]); if (q < 1e-3) continue; Q[0] /= q; Q[1] /= q; Q[2] /= q; Q[3] /= q;
    // the parent's turn in the world, from its matrix by way of this bone's rest: R' = P^-1 Q P R
    parentQuat(rig, rig.parent[b.j]); const R = rig.R, r = b.j * 4; R0[0] = R[r]; R0[1] = R[r + 1]; R0[2] = R[r + 2]; R0[3] = R[r + 3]; qmul(qconj(P, A), Q, B); qmul(B, P, A); qmul(A, R0, B); q = Math.sqrt(B[0] * B[0] + B[1] * B[1] + B[2] * B[2] + B[3] * B[3]) || 1;
    R[r] = B[0] / q; R[r + 1] = B[1] / q; R[r + 2] = B[2] / q; R[r + 3] = B[3] / q; rig.poseNode(b.j);
  }
  cl.fresh = false;
}
function parentQuat(rig, n) {
  const W = rig.world, k = n * 16, sx = 1 / Math.sqrt(W[k] * W[k] + W[k + 1] * W[k + 1] + W[k + 2] * W[k + 2]), sy = 1 / Math.sqrt(W[k + 4] * W[k + 4] + W[k + 5] * W[k + 5] + W[k + 6] * W[k + 6]), sz = 1 / Math.sqrt(W[k + 8] * W[k + 8] + W[k + 9] * W[k + 9] + W[k + 10] * W[k + 10]);
  const a = W[k] * sx, b = W[k + 1] * sx, c = W[k + 2] * sx, d = W[k + 4] * sy, e = W[k + 5] * sy, f = W[k + 6] * sy, g = W[k + 8] * sz, h = W[k + 9] * sz, i = W[k + 10] * sz, t = a + e + i;
  if (t > 0) { const r = Math.sqrt(t + 1) * 2; P[3] = r / 4; P[0] = (f - h) / r; P[1] = (g - c) / r; P[2] = (b - d) / r; }
  else if (a > e && a > i) { const r = Math.sqrt(1 + a - e - i) * 2; P[3] = (f - h) / r; P[0] = r / 4; P[1] = (d + b) / r; P[2] = (g + c) / r; }
  else if (e > i) { const r = Math.sqrt(1 + e - a - i) * 2; P[3] = (g - c) / r; P[0] = (d + b) / r; P[1] = r / 4; P[2] = (h + f) / r; }
  else { const r = Math.sqrt(1 + i - a - e) * 2; P[3] = (b - d) / r; P[0] = (g + c) / r; P[1] = (h + f) / r; P[2] = r / 4; }
}
