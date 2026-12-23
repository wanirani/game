// v2 char3d — the body on the floor: feet that stay where they are put, legs that carry, a weight that leans. docs/v2/ANIM_LIBRARY.md 11
// The clips say what the legs do; this layer (after the clip's pose, before the picture) makes it true on the ground the rules move the body over:
//   feet    a sole point (heel or ball, whichever carries) that is down stays at its place in the world until the clip lifts it; when the body has gone too far from it, the foot is lifted and
//           set down again (a small step) - it is never dragged. What is left of the correction after a contact fades while the foot is in the air
//   legs    two-bone solve with the foot kept level as the clip has it; `reach` lifts the pelvis until the carrying leg is as straight as asked (standing: about 8 degrees at the knee)
//   weight  the pelvis pitched, turned or lowered by the caller (the lean into a start, the give of a heavy step) with the feet left where they are
//   cloth   hair and loose cloth that have bones of their own (cloth.js)
// Nothing is allocated after the first call of a body. Model space: +Z = where he looks, +X = his left, +Y = up, 1 = 1 m; ch.scale = world px per unit; ch.dx, ch.dz = facing in the world.
import { qmul, qconj } from './skel.js';
import { clothOf, clothStep } from './cloth.js';

const sqrt = Math.sqrt, hyp3 = (x, y, z) => sqrt(x * x + y * y + z * z), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const Q0 = [0, 0, 0, 1], Q1 = [0, 0, 0, 1], Q2 = [0, 0, 0, 1], Q3 = [0, 0, 0, 1], QU = [0, 0, 0, 1], QK = [0, 0, 0, 1], QF = [0, 0, 0, 1], QP = [0, 0, 0, 1], QB = [0, 0, 0, 1], QT = [0, 0, 0, 1];
const norm = (a) => { const l = sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2] + a[3] * a[3]) || 1; a[0] /= l; a[1] /= l; a[2] /= l; a[3] /= l; return a; };
/** a node's present world rotation (model space) as a quaternion, scale dropped */
export function worldQuat(rig, n, o) {
  if (n < 0) { o[0] = o[1] = o[2] = 0; o[3] = 1; return o; }
  const W = rig.world, k = n * 16, sx = 1 / (sqrt(W[k] * W[k] + W[k + 1] * W[k + 1] + W[k + 2] * W[k + 2]) || 1), sy = 1 / (sqrt(W[k + 4] * W[k + 4] + W[k + 5] * W[k + 5] + W[k + 6] * W[k + 6]) || 1), sz = 1 / (sqrt(W[k + 8] * W[k + 8] + W[k + 9] * W[k + 9] + W[k + 10] * W[k + 10]) || 1);
  const m00 = W[k] * sx, m10 = W[k + 1] * sx, m20 = W[k + 2] * sx, m01 = W[k + 4] * sy, m11 = W[k + 5] * sy, m21 = W[k + 6] * sy, m02 = W[k + 8] * sz, m12 = W[k + 9] * sz, m22 = W[k + 10] * sz, t = m00 + m11 + m22;
  if (t > 0) { const r = sqrt(t + 1) * 2; o[3] = r / 4; o[0] = (m21 - m12) / r; o[1] = (m02 - m20) / r; o[2] = (m10 - m01) / r; }
  else if (m00 > m11 && m00 > m22) { const r = sqrt(1 + m00 - m11 - m22) * 2; o[3] = (m21 - m12) / r; o[0] = r / 4; o[1] = (m01 + m10) / r; o[2] = (m02 + m20) / r; }
  else if (m11 > m22) { const r = sqrt(1 + m11 - m00 - m22) * 2; o[3] = (m02 - m20) / r; o[0] = (m01 + m10) / r; o[1] = r / 4; o[2] = (m12 + m21) / r; }
  else { const r = sqrt(1 + m22 - m00 - m11) * 2; o[3] = (m10 - m01) / r; o[0] = (m02 + m20) / r; o[1] = (m12 + m21) / r; o[2] = r / 4; }
  return o;
}
const setR = (rig, j, q) => { const R = rig.R, o = j * 4; R[o] = q[0]; R[o + 1] = q[1]; R[o + 2] = q[2]; R[o + 3] = q[3]; };

/** what the caller asks of this tick (one object, reused: the callers write its fields, bodyStep reads them) */
export const ASK = {
  lock: 0.5,       // > 0: soles that are down stay where they are · 0 = feet as the clip has them, only never under the floor (rolling, lying) · < 0 = in the air
  max: 16.5,       // px: farther than this from the clip's place a foot is lifted and set down again
  settle: 0.5,     // > 0: standing - feet that are off the clip's place come home by small steps, one at a time
  reach: 0.5,      // 0…1: how much of the way the pelvis rises to stretch the legs
  straight: 0.99,  // the stretch aimed at (share of the leg's length; 0.9975 = about 8 degrees at the knee, 0.97 = 28)
  narrow: 1.01,    // the feet's distance from each other as a share of the clip's
  pitch: 0.01,     // degrees: the whole body forward (+) about the hips, feet left where they are
  yaw: 0.01,       // degrees: the pelvis and the legs turned to the body's left (+) under a chest that stays (walking sideways)
  shiftZ: 0.01, shiftY: 0.01,   // the pelvis moved (model units)
  swing: 0.5,      // > 0: a gait - a foot that travels forward is in the air even when the clip drags it over the floor
  lift: 0.05,      // how high the small steps go (model units)
  stretch: 1.01,   // a gait's stride as a share of the clip's (a person walked faster than her clip's step)
  drag: 0,         // 1 = the right foot is not lifted in a gait: it is dragged after him
  even: 0,         // > 0: the most (degrees) a hip, knee or foot may change its turn from one tick to the next (a walk, a run, standing: no jolt when a foot lands or leaves) · 0 = as it comes (a strike keeps its snap)
  gL: 0.01, gR: 0.01,           // floor under each foot, model units over the body's own floor
};
class Foot {
  constructor(rig, s) {
    const K = rig.key; this.side = s; this.u = K.get('upleg' + s) ?? -1; this.k = K.get('leg' + s) ?? -1; this.f = K.get('foot' + s) ?? -1; this.t = K.get('toe' + s) ?? -1;
    this.ok = this.u >= 0 && this.k >= 0 && this.f >= 0;
    this.hl = [0.5, 0.5, 0.5]; this.bl = [0.5, 0.5, 0.5];   // heel under the ankle, ball under the toe joint: where the sole is in those bones (rest pose)
    this.on = 0; this.pv = 0; this.ax = 0.5; this.az = 0.5; this.ox = 0.01; this.oz = 0.01; this.oy = 0.01; this.st = 0.01; this.sd = 0.01; this.sx = 0.01; this.sz = 0.01; this.sl = 0.01; this.pz = 1e3; this.wait = 0.01; this.tx = 0.5; this.ty = 0.5; this.tz = 0.5; this.up = 0.01;
    this.hx = 0.5; this.hy = 0.5; this.hz = 0.5; this.bx = 0.5; this.by = 0.5; this.bz = 0.5; this.low = 0.5;
  }
}
const inv = (W, o, x, y, z, out) => { const a = x - W[o + 12], b = y - W[o + 13], c = z - W[o + 14]; for (let i = 0; i < 3; i++) { const p = W[o + i * 4], q = W[o + i * 4 + 1], r = W[o + i * 4 + 2]; out[i] = (a * p + b * q + c * r) / (p * p + q * q + r * r); } };
export class Body {
  constructor(rig) {
    this.L = new Foot(rig, 'L'); this.R = new Foot(rig, 'R'); this.hips = rig.key.get('hips') ?? -1; this.ok = this.L.ok && this.R.ok && this.hips >= 0;
    this.dy = 0.001; this.x = 1e9; this.z = 1e9; this.poseN = -1; this.fresh = true; this.leg = 1.01; this.soft = 0.01; this.cl = undefined; this.ev = new Float64Array(48); this.evN = 0;   // (evenLegs: turn now and turn of the tick before of six joints · how many ticks are known)
    if (!this.ok) return;
    const R = rig.R, T = rig.T, r0 = new Float32Array(R), t0 = new Float32Array(T); R.set(rig.restR); T.set(rig.restT); rig.poseW();
    const W = rig.world, floor = Math.min(rig.minY, 0.2);
    for (const F of [this.L, this.R]) { const o = F.f * 16; inv(W, o, W[o + 12], floor, W[o + 14] - 0.03, F.hl); const t = (F.t >= 0 ? F.t : F.f) * 16; inv(W, t, W[t + 12], floor, W[t + 14] + 0.02, F.bl); }
    { const F = this.L, u = F.u * 16, k = F.k * 16, f = F.f * 16; this.leg = hyp3(W[u + 12] - W[k + 12], W[u + 13] - W[k + 13], W[u + 14] - W[k + 14]) + hyp3(W[k + 12] - W[f + 12], W[k + 13] - W[f + 13], W[k + 14] - W[f + 14]); }
    R.set(r0); T.set(t0); rig.poseW();
  }
  /** forget the places of the feet (a jump of the body, a new area, a new body from the pool) */
  reset() { for (let i = 0; i < 2; i++) { const F = i ? this.R : this.L; F.on = 0; F.ox = F.oz = F.oy = 0; F.st = 0; F.pz = 1e3; } this.fresh = true; this.evN = 0; if (this.cl) this.cl.fresh = true; }
}
export const bodyOf = (ch) => (ch._bd ??= new Body(ch.rig));

const C = { x: 0.5, y: 0.5, z: 0.5, dx: 0.5, dz: 0.5, s: 0.5, dt: 0.5 };   // this call's place and facing (numbers are handed on in fields, not as arguments: an argument that is not a whole number costs 16 bytes)
function soles(rig, F) {
  const W = rig.world, a = F.f * 16, b = (F.t >= 0 ? F.t : F.f) * 16, h = F.hl, l = F.bl;
  F.hx = W[a] * h[0] + W[a + 4] * h[1] + W[a + 8] * h[2] + W[a + 12]; F.hy = W[a + 1] * h[0] + W[a + 5] * h[1] + W[a + 9] * h[2] + W[a + 13]; F.hz = W[a + 2] * h[0] + W[a + 6] * h[1] + W[a + 10] * h[2] + W[a + 14];
  F.bx = W[b] * l[0] + W[b + 4] * l[1] + W[b + 8] * l[2] + W[b + 12]; F.by = W[b + 1] * l[0] + W[b + 5] * l[1] + W[b + 9] * l[2] + W[b + 13]; F.bz = W[b + 2] * l[0] + W[b + 6] * l[1] + W[b + 10] * l[2] + W[b + 14];
}
const DOWN = 0.03, UP = 0.045;   // model units: a sole nearer to the floor than DOWN carries, farther than UP it is in the air
/** where this foot belongs this tick: its offset from the clip's place (F.ox, F.oz in world px · F.oy in model units) */
function plant(B, F, G) {
  const A = ASK, s = C.s, dt = C.dt, pv0 = F.pv, low = F.hy < F.by ? F.hy : F.by; F.low = low;
  let pv = pv0; if (F.hy < F.by - 0.008) pv = 0; else if (F.by < F.hy - 0.008) pv = 1;
  const mx = pv ? F.bx : F.hx, mz = pv ? F.bz : F.hz, wx = C.x + (C.dx * mz - C.dz * mx) * s, wz = C.z + (C.dz * mz + C.dx * mx) * s;   // the carrying point, in the world, as the clip has it
  const midz = (F.hz + F.bz) * 0.5, vz = F.pz < 1e2 && dt > 0 ? (midz - F.pz) / dt : 0; F.pz = midz;
  let down = F.on ? low < UP : low < DOWN; if (A.swing > 0 && vz > 0.12) down = false;
  if (A.lock <= 0) down = false;
  F.wait = down ? F.wait + dt : 0;
  if (F.st > 0) {   // a small step: from the place it had to the clip's place, over the floor in a low arc
    F.st -= dt; let u = 1 - F.st / F.sd; u = u < 0 ? 0 : u > 1 ? 1 : u; const k = 1 - u * u * (3 - 2 * u); F.ox = F.sx * k; F.oz = F.sz * k; F.sl = down ? Math.sin(u * 3.1416) * A.lift : 0; F.on = 0; if (F.st <= 0) { F.st = 0; F.sl = 0; }
  } else if (down) {
    F.sl = 0;
    if (!F.on || pv !== pv0) { F.ax = wx + F.ox; F.az = wz + F.oz; F.on = 1; }   // it comes down (or rolls over from the heel to the ball): from here on this point stays
    F.ox = F.ax - wx; F.oz = F.az - wz; const d = sqrt(F.ox * F.ox + F.oz * F.oz);
    if (d > A.max || (A.settle > 0 && d > 5 && F.wait > 0.1 && G.st <= 0)) { F.sd = F.st = d > A.max ? 0.12 : 0.17; F.sx = F.ox; F.sz = F.oz; if (d > 60) { F.ox = F.oz = 0; F.st = 0; } }
  } else { F.on = 0; F.sl = 0; const k = Math.exp(-dt * A.free); F.ox *= k; F.oz *= k; if (F.ox * F.ox + F.oz * F.oz < 1e-6) F.ox = F.oz = 0; }
  F.pv = pv;
  F.up += ((A.swing > 0 && !down && A.lock > 0 && low < UP ? 1 : 0) - F.up) * Math.min(1, dt * 24);   // a foot that travels forward clears the floor, also where the clip scuffs it
  // up and down: a carrying sole is on the floor exactly; none is ever under it
  const g = F === B.L ? A.gL : A.gR, wy = low <= 0 ? -low : low < UP && A.lock > 0 ? -low * (1 - low / UP) : 0;
  F.oy = A.lock < 0 ? 0 : wy + F.sl + g + (A.drag && F === B.R ? 0 : F.up * A.lift * 0.8);   // (lock < 0: in the air - there is no floor)
}
ASK.stretch = 1; ASK.free = 14.5;   // how fast the correction fades while the foot is in the air (1/s)
/** lift this foot now and carry it with the body for t seconds (the front foot of a lunge). side 0 = the one in front, 1 = the one behind */
export function stepFoot(ch, side, t) { const B = bodyOf(ch); if (!B.ok) return; const front = B.L.tz > B.R.tz ? B.L : B.R, F = side ? (front === B.L ? B.R : B.L) : front; F.st = F.sd = t; F.sx = F.ox; F.sz = F.oz; F.on = 0; }
const SOFT = { a: 0.985 };
/** two-bone solve: the ankle of F to (F.tx, F.ty, F.tz), the foot keeps its present turn in the world. rig.world must hold the present pose */
function solve(rig, F) {
  const W = rig.world, u = F.u * 16, k = F.k * 16, f = F.f * 16, hx = W[u + 12], hy = W[u + 13], hz = W[u + 14], kx = W[k + 12], ky = W[k + 13], kz = W[k + 14], ax = W[f + 12], ay = W[f + 13], az = W[f + 14];
  const ux = hx - kx, uy = hy - ky, uz = hz - kz, vx = ax - kx, vy = ay - ky, vz = az - kz, l1 = sqrt(ux * ux + uy * uy + uz * uz), l2 = sqrt(vx * vx + vy * vy + vz * vz); if (l1 < 1e-4 || l2 < 1e-4) return;
  let gx = F.tx - hx, gy = F.ty - hy, gz = F.tz - hz; const gl = sqrt(gx * gx + gy * gy + gz * gz) || 1, full = l1 + l2, soft = SOFT.a;
  let d = gl < 0.06 ? 0.06 : gl; { const q = d / full - soft; if (q > 0) { const m = 0.9988 - soft; d = full * (soft + m * (1 - Math.exp(-q / m))); } }   // the last few percent of a leg close softly: a knee that snaps straight is a pop
  let c0 = (ux * vx + uy * vy + uz * vz) / (l1 * l2), c1 = (l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2); c0 = c0 > 1 ? 1 : c0 < -1 ? -1 : c0; c1 = c1 > 1 ? 1 : c1 < -1 ? -1 : c1; const th0 = Math.acos(c0), th1 = Math.acos(c1);
  worldQuat(rig, F.u, QU); worldQuat(rig, F.k, QK); worldQuat(rig, F.f, QF); worldQuat(rig, rig.parent[F.u], QP);
  // the knee's axis: the bend the clip has; a straight leg takes the thigh's own side axis, so that it never folds sideways or backwards
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const e = l1 * l2 * 0.1, sx = -W[u + 0] , sy = -W[u + 1], sz = -W[u + 2], sl = sqrt(sx * sx + sy * sy + sz * sz) || 1; let ex = sx / sl, ey = sy / sl, ez = sz / sl; if (ex > 0) { ex = -ex; ey = -ey; ez = -ez; }
  if (ex > -0.4) { ex = -1; ey = 0; ez = 0; }
  nx += ex * e; ny += ey * e; nz += ez * e; { const nl = sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= nl; ny /= nl; nz /= nl; }
  const hd = (th1 - th0) * 0.5, sn = Math.sin(hd); QB[0] = nx * sn; QB[1] = ny * sn; QB[2] = nz * sn; QB[3] = Math.cos(hd);
  // the ankle after the bend, then the shortest turn of the whole leg onto the target
  const c2 = QB[3] * 2 * sn, s2 = 2 * sn * sn, cx = ny * vz - nz * vy, cy = nz * vx - nx * vz, cz = nx * vy - ny * vx, nd = (nx * vx + ny * vy + nz * vz) * s2;
  let fx = vx * (1 - s2) + cx * c2 + nx * nd - ux, fy = vy * (1 - s2) + cy * c2 + ny * nd - uy, fz = vz * (1 - s2) + cz * c2 + nz * nd - uz; const fl = sqrt(fx * fx + fy * fy + fz * fz) || 1; fx /= fl; fy /= fl; fz /= fl; gx /= gl; gy /= gl; gz /= gl;
  QT[0] = fy * gz - fz * gy; QT[1] = fz * gx - fx * gz; QT[2] = fx * gy - fy * gx; QT[3] = 1 + fx * gx + fy * gy + fz * gz; norm(QT);
  qmul(QT, QU, Q0); norm(Q0); qmul(QB, QK, Q1); qmul(QT, Q1, Q2); norm(Q2);   // Q0 = the thigh, Q2 = the shin (world)
  setR(rig, F.u, norm(qmul(qconj(QP, Q3), Q0, Q1))); setR(rig, F.k, norm(qmul(qconj(Q0, Q3), Q2, Q1))); setR(rig, F.f, norm(qmul(qconj(Q2, Q3), QF, Q1)));
}
/**
 * No jolts in the legs: what a joint does this tick may differ from what it did the tick before by ASK.even degrees at most; the rest follows in the next ticks. A foot that lands or leaves
 * changed the shin's turn by up to 20 degrees at once - at 120 pictures a second that is seen as a twitch. The history is kept in every state, the limit works only where it is asked for.
 */
function evenLegs(B, rig, even, dt) {
  const E = B.ev, R = rig.R, lim = even * 0.0087266, n = B.evN;   // (half angles)
  for (let i = 0; i < 6; i++) {
    const F = i < 3 ? B.L : B.R, q = i % 3, j = (q === 0 ? F.u : q === 1 ? F.k : F.f) * 4, o = i * 8, ax = E[o], ay = E[o + 1], az = E[o + 2], aw = E[o + 3];
    let x = R[j], y = R[j + 1], z = R[j + 2], w = R[j + 3];
    if (n > 0 && x * ax + y * ay + z * az + w * aw < 0) { x = -x; y = -y; z = -z; w = -w; }
    if (dt <= 0) { if (n > 0 && even > 0) { R[j] = ax; R[j + 1] = ay; R[j + 2] = az; R[j + 3] = aw; } continue; }
    if (n > 1 && even > 0) {
      const zx = -E[o + 4], zy = -E[o + 5], zz = -E[o + 6], zw = E[o + 7];   // d = a · z^-1 (the last turn), p = d · a (where it goes on to)
      const dx = aw * zx + ax * zw + ay * zz - az * zy, dy = aw * zy - ax * zz + ay * zw + az * zx, dz = aw * zz + ax * zy - ay * zx + az * zw, dw = aw * zw - ax * zx - ay * zy - az * zz;
      let px = dw * ax + dx * aw + dy * az - dz * ay, py = dw * ay - dx * az + dy * aw + dz * ax, pz = dw * az + dx * ay - dy * ax + dz * aw, pw = dw * aw - dx * ax - dy * ay - dz * az;
      let c = px * x + py * y + pz * z + pw * w; if (c < 0) { px = -px; py = -py; pz = -pz; pw = -pw; c = -c; }
      const h = Math.acos(c > 1 ? 1 : c); if (h > lim) { const s = Math.sin(h), a = Math.sin(h - lim) / s, b = Math.sin(lim) / s; x = px * a + x * b; y = py * a + y * b; z = pz * a + z * b; w = pw * a + w * b; const l = sqrt(x * x + y * y + z * z + w * w) || 1; x /= l; y /= l; z /= l; w /= l; R[j] = x; R[j + 1] = y; R[j + 2] = z; R[j + 3] = w; }
    }
    E[o + 4] = ax; E[o + 5] = ay; E[o + 6] = az; E[o + 7] = aw; E[o] = x; E[o + 1] = y; E[o + 2] = z; E[o + 3] = w;
  }
  if (dt > 0 && n < 2) B.evN = n + 1;
}
/** turn bone j by q in model space (R' = P^-1 q P R) */
function turnBone(rig, j, q) { const P = worldQuat(rig, rig.parent[j], QP), R = rig.R, o = j * 4; Q3[0] = R[o]; Q3[1] = R[o + 1]; Q3[2] = R[o + 2]; Q3[3] = R[o + 3]; qmul(qconj(P, Q0), q, Q1); qmul(Q1, P, Q2); qmul(Q2, Q3, Q1); setR(rig, j, norm(Q1)); }
/**
 * After the clip's pose (and after what the caller adds to the spine): feet, legs and weight. BP = { x, y, z } is written by the caller (where the body stands), ASK = what it wants.
 * Ends with rig.pose(). dt = 0 (hit-stop, first frame) keeps everything where it is.
 */
export const BP = { x: 0.5, y: 0.5, z: 0.5, dt: 0.5 };
export function bodyStep(ch) {
  const B = ch._bd ?? bodyOf(ch), rig = ch.rig, A = ASK; if (!B.ok) { rig.pose(); return; }
  const W = rig.world, L = B.L, R = B.R, s = ch.scale, dt = BP.dt;
  C.x = BP.x; C.y = BP.y; C.z = BP.z; C.dx = ch.dx; C.dz = ch.dz; C.s = s; C.dt = dt;
  if (B.fresh || Math.abs(BP.x - B.x) + Math.abs(BP.z - B.z) > 60) { B.reset(); B.fresh = false; }
  B.x = BP.x; B.z = BP.z;
  rig.poseW(); soles(rig, L); soles(rig, R);
  let xl = 0, xr = 0; if (A.stretch > 1.02) { const m = (L.hz + L.bz + R.hz + R.bz) * 0.25, k = A.stretch - 1; xl = ((L.hz + L.bz) * 0.5 - m) * k; xr = ((R.hz + R.bz) * 0.5 - m) * k; L.hz += xl; L.bz += xl; R.hz += xr; R.bz += xr; }
  plant(B, L, R); plant(B, R, L);
  // the ankles' places in model space (offset turned from the world into the body)
  for (let i = 0; i < 2; i++) { const F = i ? R : L, a = F.f * 16; F.tx = W[a + 12] + (-C.dz * F.ox + C.dx * F.oz) / s; F.ty = W[a + 13] + F.oy; F.tz = W[a + 14] + (C.dx * F.ox + C.dz * F.oz) / s + (i ? xr : xl); }
  if (A.narrow < 0.999) { const mx = (L.tx + R.tx) * 0.5, mz = (L.tz + R.tz) * 0.5; L.tx = mx + (L.tx - mx) * A.narrow; R.tx = mx + (R.tx - mx) * A.narrow; L.tz = mz + (L.tz - mz) * A.narrow; R.tz = mz + (R.tz - mz) * A.narrow; }
  // the pelvis: turned and shifted first (the feet do not follow), then up or down to what the legs can reach
  const h = B.hips, k = 1 / (rig.restWS[h] || 1); let moved = false;
  if (Math.abs(A.pitch) > 0.05) { const a = A.pitch * 0.0087266; QB[0] = Math.sin(a); QB[1] = 0; QB[2] = 0; QB[3] = Math.cos(a); turnBone(rig, h, QB); moved = true; }
  if (Math.abs(A.yaw) > 0.05) { const a = A.yaw * 0.0087266; QB[0] = 0; QB[1] = Math.sin(a); QB[2] = 0; QB[3] = Math.cos(a); turnBone(rig, h, QB); moved = true; }
  if (moved) rig.poseW();
  const Lm = B.leg, sh = A.shiftZ; let up = 1e3;
  for (let i = 0; i < 2; i++) { const F = i ? R : L, u = F.u * 16, x = F.tx - W[u + 12], z = F.tz - W[u + 14] - sh, m = Lm * A.straight, q = m * m - x * x - z * z, r = (q > 0 ? sqrt(q) : 0.3) + F.ty - W[u + 13]; if ((F.on || F.st > 0) && r < up) up = r; }
  let want = A.shiftY; if (up < 1e2) { if (A.reach > 0 && up > 0) want += up * A.reach; if (up < want) want = up > -0.12 ? up : -0.12; }   // never higher than the carrying legs reach
  if (B.soft <= 0 || dt <= 0) B.dy = want; else B.dy += (want - B.dy) * Math.min(1, dt * B.soft);
  if (Math.abs(B.dy) > 1e-4 || Math.abs(sh) > 1e-4) { const T = rig.T, P = rig.parWR, o = h * 4; Q0[0] = -P[o]; Q0[1] = -P[o + 1]; Q0[2] = -P[o + 2]; Q0[3] = P[o + 3];
    // v = conj(P) * (0, dy, sh)
    const vy = B.dy * k, vz = sh * k, tx = 2 * (Q0[1] * vz - Q0[2] * vy), ty = 2 * (-Q0[0] * vz), tz = 2 * (Q0[0] * vy);
    T[h * 3] += Q0[3] * tx + Q0[1] * tz - Q0[2] * ty; T[h * 3 + 1] += vy + Q0[3] * ty + Q0[2] * tx - Q0[0] * tz; T[h * 3 + 2] += vz + Q0[3] * tz + Q0[0] * ty - Q0[1] * tx; rig.poseW(); }
  SOFT.a = A.settle > 0 && A.straight > 0.99 ? 0.9945 : 0.985; solve(rig, L); solve(rig, R); evenLegs(B, rig, A.even, dt);
  const cl = B.cl === undefined ? (B.cl = clothOf(rig)) : B.cl; if (cl === null) rig.pose(); else { rig.poseW(); clothStep(rig, cl, C); rig.poseJ(); }
  B.poseN = rig.poseN;
}

/** which way a carried weapon points while its owner walks or stands (model space: +Z ahead, +Y up). The forearm rolls half of the way, the wrist the rest; w = how much of it */
export const CARRY = { x: 0.01, y: 0.99, z: 0.01, w: 0.5, wrist: 0.9, rate: 0.2 };   // wrist = the most the wrist adds · rate = the most either changes in this tick (radians): the weapon swings to its place, it does not jump
export function carryWeapon(ch) {
  const rig = ch.rig, jf = rig.key.get('forearmR'), jh = rig.key.get('handR'), g = ch._g, w = CARRY.w; if (jf === undefined || jh === undefined || !g || (g[5] === 0 && g[4] === 0 && g[6] === 0) || w < 0.01) return;
  rig.poseW(); const W = rig.world, h = jh * 16, f = jf * 16; let bx = W[h] * g[4] + W[h + 4] * g[5] + W[h + 8] * g[6], by = W[h + 1] * g[4] + W[h + 5] * g[5] + W[h + 9] * g[6], bz = W[h + 2] * g[4] + W[h + 6] * g[5] + W[h + 10] * g[6]; { const l = hyp3(bx, by, bz) || 1; bx /= l; by /= l; bz /= l; }
  let ax = W[h + 12] - W[f + 12], ay = W[h + 13] - W[f + 13], az = W[h + 14] - W[f + 14]; { const l = hyp3(ax, ay, az) || 1; ax /= l; ay /= l; az /= l; }
  const D = CARRY, bd = bx * ax + by * ay + bz * az, dd = D.x * ax + D.y * ay + D.z * az;   // both seen along the forearm: the roll between them
  const px = bx - ax * bd, py = by - ay * bd, pz = bz - az * bd, qx = D.x - ax * dd, qy = D.y - ay * dd, qz = D.z - az * dd, c = px * qx + py * qy + pz * qz, sn = ax * (py * qz - pz * qy) + ay * (pz * qx - px * qz) + az * (px * qy - py * qx);
  if (ch._cr === undefined) {   // (the cast makes these at birth - game/cast.js; a body from elsewhere gets them here)
    ch._cr = 0.001; ch._cx = 0.001; ch._cy = 0.001; ch._cz = 0.001; }
  const r0 = ch._cr, rt = D.rate, ql = sqrt(qx * qx + qy * qy + qz * qz) * 1.6; let roll = Math.atan2(sn, c); if (roll - r0 > 3.6) roll -= 6.2832; else if (roll - r0 < -3.6) roll += 6.2832;
  roll *= w * (ql < 1 ? ql : 1); roll = roll > 2.9 ? 2.9 : roll < -2.9 ? -2.9 : roll; if (roll > r0 + rt) roll = r0 + rt; else if (roll < r0 - rt) roll = r0 - rt; ch._cr = roll;   // (a weapon wanted along the forearm has no roll)
  { const a = roll * 0.25, k = Math.sin(a); QB[0] = ax * k; QB[1] = ay * k; QB[2] = az * k; QB[3] = Math.cos(a); turnBone(rig, jf, QB); rig.poseNode(jf); rig.poseNode(jh); turnBone(rig, jh, QB); rig.poseNode(jh); }
  // what is left (CARRY.wrist at most): the wrist
  bx = W[h] * g[4] + W[h + 4] * g[5] + W[h + 8] * g[6]; by = W[h + 1] * g[4] + W[h + 5] * g[5] + W[h + 9] * g[6]; bz = W[h + 2] * g[4] + W[h + 6] * g[5] + W[h + 10] * g[6]; { const l = hyp3(bx, by, bz) || 1; bx /= l; by /= l; bz /= l; }
  let nx = by * D.z - bz * D.y, ny = bz * D.x - bx * D.z, nz = bx * D.y - by * D.x; const nl = sqrt(nx * nx + ny * ny + nz * nz) || 1e-6; let an = Math.atan2(nl, bx * D.x + by * D.y + bz * D.z) * w; if (an > D.wrist) an = D.wrist;
  nx *= an / nl; ny *= an / nl; nz *= an / nl; let ux = nx - ch._cx, uy = ny - ch._cy, uz = nz - ch._cz; const ul = sqrt(ux * ux + uy * uy + uz * uz), m = ul > rt ? rt / ul : 1; ch._cx += ux * m; ch._cy += uy * m; ch._cz += uz * m;
  nx = ch._cx; ny = ch._cy; nz = ch._cz; an = sqrt(nx * nx + ny * ny + nz * nz); if (an < 1e-3) return; const k = Math.sin(an * 0.5) / an; QB[0] = nx * k; QB[1] = ny * k; QB[2] = nz * k; QB[3] = Math.cos(an * 0.5); turnBone(rig, jh, QB);
}
