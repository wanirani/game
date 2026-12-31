// 풍운축구 animlib — 해부학 틀: 사람 몸의 말(무릎 굽힘 · 엉덩관절 벌림 …)로 자세를 읽고 쓰고, 한계를 지키고, 역운동학(IK)을 푼다.
// mocap.mjs(녹화 → 정규)와 author.mjs(동작 짓기)가 같이 쓴다. 숫자의 뜻은 AUTHOR.md 의 표.
//
// 틀(frame) X_b: 뼈마다의 해부학 축. 차려 자세(두 팔을 옆에 내리고 다리를 곧게, 발끝은 앞)에서 모든 뼈의 X = 단위 회전이다.
//   x = 몸의 왼쪽 · y = 뼈의 몸쪽 끝을 향함(위) · z = 앞.   세계 회전이므로 X_b · (0,−1,0) = 팔다리 뼈가 뻗은 쪽.
//   정규 클립의 D_b 와의 관계: G_b = G_부모 · D_b (쉬는 자세에서 세계로 돈 양), X_b = G_b · Fr_b (Fr = 쉬는 자세에서의 틀).
// 관절 회전 J_b = X_부모⁻¹ · X_b = Rx(a) · Rz(b) · Ry(c).  골반만 Ry(yaw) · Rx(pitch) · Rz(roll).
import { KEYS, newFrames } from './core.mjs';

// ───────────────────────── 쿼터니언 · 벡터 ─────────────────────────
export const D2R = Math.PI / 180, R2D = 180 / Math.PI;
export const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qc = (a) => [-a[0], -a[1], -a[2], a[3]];
export const qn = (a) => { const l = Math.hypot(a[0], a[1], a[2], a[3]) || 1; return [a[0] / l, a[1] / l, a[2] / l, a[3] / l]; };
export const qv = (q, v) => { const [x, y, z] = v, [a, b, c, w] = q, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); return [x + w * tx + b * tz - c * ty, y + w * ty + c * tx - a * tz, z + w * tz + a * ty - b * tx]; };
export const qax = (ax, deg) => { const h = (deg * D2R) / 2, s = Math.sin(h), l = Math.hypot(...ax) || 1; return [(ax[0] / l) * s, (ax[1] / l) * s, (ax[2] / l) * s, Math.cos(h)]; };
export const qx = (d) => qax([1, 0, 0], d), qy = (d) => qax([0, 1, 0], d), qz = (d) => qax([0, 0, 1], d);
export const qexp = (r) => { const t = Math.hypot(...r); if (t < 1e-9) return [r[0] / 2, r[1] / 2, r[2] / 2, 1]; const s = Math.sin(t / 2) / t; return [r[0] * s, r[1] * s, r[2] * s, Math.cos(t / 2)]; };
export const qlog = (q) => { let [x, y, z, w] = q; if (w < 0) { x = -x; y = -y; z = -z; w = -w; } const s = Math.hypot(x, y, z); if (s < 1e-9) return [2 * x, 2 * y, 2 * z]; const t = 2 * Math.atan2(s, w); return [(x / s) * t, (y / s) * t, (z / s) * t]; };
export const qslerp = (a, b, u) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1; } if (d > 0.9995) return qn([0, 1, 2, 3].map((i) => a[i] * (1 - u) + s * b[i] * u)); const t = Math.acos(d), k = Math.sin(t), p = Math.sin((1 - u) * t) / k, q = (s * Math.sin(u * t)) / k; return qn([a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q, a[3] * p + b[3] * q]); };
/** 세 축(열) → 쿼터니언 */
export const qbasis = (x, y, z) => { const m00 = x[0], m10 = x[1], m20 = x[2], m01 = y[0], m11 = y[1], m21 = y[2], m02 = z[0], m12 = z[1], m22 = z[2], t = m00 + m11 + m22; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, s / 4]; } else if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; q = [s / 4, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; } else if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; q = [(m01 + m10) / s, s / 4, (m12 + m21) / s, (m02 - m20) / s]; } else { const s = Math.sqrt(1 + m22 - m00 - m11) * 2; q = [(m02 + m20) / s, (m12 + m21) / s, s / 4, (m10 - m01) / s]; } return qn(q); };
export const V = { add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len: (a) => Math.hypot(a[0], a[1], a[2]), norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp: (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u] };
/** 뼈의 틀: y = 뼈가 뻗은 쪽의 반대, x 는 준 축을 y 에 수직으로 다듬은 것 */
export const limbFrame = (dir, xAxis) => { const y = V.norm(V.mul(dir, -1)), x = V.norm(V.sub(xAxis, V.mul(y, V.dot(xAxis, y)))); return qbasis(x, y, V.cross(x, y)); };

// ───────────────────────── 뼈의 줄기 ─────────────────────────
export const PARENT = { hips: null, spine: 'hips', spine1: 'spine', spine2: 'spine1', neck: 'spine2', head: 'neck', shoulderL: 'spine2', armL: 'shoulderL', forearmL: 'armL', handL: 'forearmL', shoulderR: 'spine2', armR: 'shoulderR', forearmR: 'armR', handR: 'forearmR', uplegL: 'hips', legL: 'uplegL', footL: 'legL', toeL: 'footL', uplegR: 'hips', legR: 'uplegR', footR: 'legR', toeR: 'footR' };
export const FOOT_OUT = 17, HAND_FLEX = 10;   // 쉬는 자세에서 발바닥이 바깥으로 돌아간 각 · 손이 손바닥 쪽으로 굽은 각 (일반 선수와 영웅의 가운데 값)

/** 몸: 쉬는 자세의 뼈 자리와 틀. rig = skel.js 의 Rig */
export class Body {
  constructor(rig) {
    this.rig = rig; this.hipY = rig.restHipY; const at = (k) => { const j = rig.key.get(k) * 16; return [rig.world[j + 12], rig.world[j + 13], rig.world[j + 14]]; };
    const R0 = rig.R, T0 = rig.T; rig.R = new Float32Array(rig.restR); rig.T = new Float32Array(rig.restT); rig.pose();
    this.rest = Object.fromEntries(KEYS.map((k) => [k, at(k)])); rig.R = R0; rig.T = T0;
    this.off = Object.fromEntries(KEYS.map((k) => [k, PARENT[k] ? V.sub(this.rest[k], this.rest[PARENT[k]]) : [0, 0, 0]]));
    const F = { hips: [0, 0, 0, 1] }; for (const k of ['spine', 'spine1', 'spine2', 'neck', 'head', 'shoulderL', 'shoulderR']) F[k] = [0, 0, 0, 1];
    for (const s of ['L', 'R']) {
      const sg = s === 'L' ? 1 : -1, up = V.norm(this.off['forearm' + s]), fo = V.norm(this.off['hand' + s]);
      // 팔: 옆으로 뻗은 자세(손바닥 아래 · 엄지 앞)에서 팔꿈치는 앞으로 굽는다 → 그 축을 팔과 함께 내린다
      const el = Math.atan2(-up[1], sg * up[0]), xa = [Math.sin(el), sg * Math.cos(el), 0];   // 팔을 내리면 +x 가 되는 축
      F['arm' + s] = limbFrame(up, xa); F['forearm' + s] = limbFrame(fo, xa);
      F['hand' + s] = qm(F['forearm' + s], qz(-sg * HAND_FLEX));   // 손은 아래팔을 잇되 손바닥(몸쪽) 쪽으로 조금 굽은 것으로 본다
      const th = V.norm(this.off['leg' + s]), sh = V.norm(this.off['foot' + s]), hinge = V.norm(V.cross(th, sh));   // 무릎: 쉬는 자세가 20° 굽어 있어 축이 그 평면에서 나온다
      F['upleg' + s] = limbFrame(th, hinge); F['leg' + s] = limbFrame(sh, hinge);
      F['foot' + s] = qy(sg * FOOT_OUT); F['toe' + s] = qy(sg * FOOT_OUT);
    }
    this.F = F; this.Fc = Object.fromEntries(KEYS.map((k) => [k, qc(F[k])]));
    this.JR = {}; for (const k of KEYS) this.JR[k] = PARENT[k] ? qm(this.Fc[PARENT[k]], F[k]) : F[k];   // 쉬는 자세의 관절 회전
  }
  /** 관절 회전 J + 골반 자리 root(골반 높이 단위) → {X: 틀, p: 관절 자리 m} */
  fk(J, root) {
    const X = {}, p = {};
    for (const k of KEYS) {
      const pa = PARENT[k]; if (!pa) { X[k] = J[k]; p[k] = [this.rest.hips[0] + root[0] * this.hipY, this.rest.hips[1] + root[1] * this.hipY, this.rest.hips[2] + root[2] * this.hipY]; continue; }
      X[k] = qm(X[pa], J[k]); p[k] = V.add(p[pa], qv(X[pa], this.offX[k]));
    }
    return { X, p };
  }
  /** 부모의 틀에서 본 뼈의 자리 (미리 셈) */
  get offX() { if (!this._ox) this._ox = Object.fromEntries(KEYS.map((k) => [k, PARENT[k] ? qv(this.Fc[PARENT[k]], this.off[k]) : [0, 0, 0]])); return this._ox; }
  /** 정규 프레임 → 관절 회전의 줄 [{J, root}] */
  fromFrames(F) {
    const out = [];
    for (let i = 0; i < F.n; i++) {
      const J = {}; for (const k of KEYS) { const r = F.rot[k], D = [r[i * 4], r[i * 4 + 1], r[i * 4 + 2], r[i * 4 + 3]], pa = PARENT[k]; J[k] = pa ? qn(qm(qm(this.Fc[pa], D), this.F[k])) : qn(qm(D, this.F[k])); }   // J = Fr_p⁻¹ · D · Fr_b
      out.push({ J, root: [F.root[i * 3], F.root[i * 3 + 1], F.root[i * 3 + 2]] });
    }
    return out;
  }
  /** 관절 회전의 줄 → 정규 프레임 */
  toFrames(S, dt) {
    const F = newFrames(S.length, dt);
    S.forEach((s, i) => { for (const k of KEYS) { const pa = PARENT[k], D = qn(pa ? qm(qm(this.F[pa], s.J[k]), this.Fc[k]) : qm(s.J[k], this.Fc[k])), r = F.rot[k]; let sg = 1; if (i) { const o = i * 4 - 4; if (r[o] * D[0] + r[o + 1] * D[1] + r[o + 2] * D[2] + r[o + 3] * D[3] < 0) sg = -1; } for (let c = 0; c < 4; c++) r[i * 4 + c] = sg * D[c]; } F.root.set(s.root, i * 3); });
    return F;
  }
}

// ───────────────────────── 각으로 풀기 ─────────────────────────
const mat = (q) => { const [x, y, z, w] = q; return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]; };
const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180, near = (d, r) => r + wrap(d - r);
/** J = Rx(a)·Rz(b)·Ry(c) 의 (a, b, c) 도. ref 를 주면 두 풀이 가운데 그것과 가까운 쪽 (시간을 따라 이어지게) */
export function dec(q, ref) {
  const m = mat(q), b = Math.asin(Math.max(-1, Math.min(1, -m[1]))) * R2D; let a, c;
  if (Math.abs(m[1]) > 0.99999) { a = (ref ? ref[0] : 0); const qq = qm(qc(qm(qx(a), qz(b))), q); c = 2 * Math.atan2(qq[1], qq[3]) * R2D; } else { a = Math.atan2(m[7], m[4]) * R2D; c = Math.atan2(m[2], m[0]) * R2D; }
  if (!ref) return [a, b, wrap(c)];
  const A = [near(a, ref[0]), near(b, ref[1]), near(c, ref[2])], B = [near(a + 180, ref[0]), near(180 - b, ref[1]), near(c + 180, ref[2])], d = (u) => Math.abs(u[0] - ref[0]) + 1.5 * Math.abs(u[1] - ref[1]) + Math.abs(u[2] - ref[2]);
  return d(A) <= d(B) ? A : B;
}
export const comp = (e) => qm(qm(qx(e[0]), qz(e[1])), qy(e[2]));
/** 골반: X = Ry(yaw)·Rx(pitch)·Rz(roll) */
export function decHip(q, ref) {
  const m = mat(q), p = Math.asin(Math.max(-1, Math.min(1, -m[5]))) * R2D, y = Math.atan2(m[2], m[8]) * R2D, r = Math.atan2(m[3], m[4]) * R2D;
  if (!ref) return [p, r, y];
  const A = [near(p, ref[0]), near(r, ref[1]), near(y, ref[2])], B = [near(180 - p, ref[0]), near(r + 180, ref[1]), near(y + 180, ref[2])], d = (u) => 1.5 * Math.abs(u[0] - ref[0]) + Math.abs(u[1] - ref[1]) + Math.abs(u[2] - ref[2]);
  return d(A) <= d(B) ? A : B;
}
export const compHip = (e) => qm(qm(qy(e[2]), qx(e[0])), qz(e[1]));
export const decOf = (k, q, ref) => (k === 'hips' ? decHip(q, ref) : dec(q, ref)), compOf = (k, e) => (k === 'hips' ? compHip(e) : comp(e));

/**
 * 통로(channel) = 사람 말로 된 각 하나. [뼈, 성분(0 a · 1 b · 2 c), 부호, 몫]… 성분의 값 × 부호 를 더한 것이 통로의 값(도).
 * 오른쪽/왼쪽은 이름 끝의 R/L. 부호는 "이름이 말하는 쪽이 +" 가 되게 맞췄다.
 */
export const CHAN = {
  pitch: [['hips', 0, 1, 1]], roll: [['hips', 1, 1, 1]], yaw: [['hips', 2, 1, 1]],
  spineBend: [['spine', 0, 1, 0.36], ['spine1', 0, 1, 0.34], ['spine2', 0, 1, 0.3]], spineLean: [['spine', 1, 1, 0.34], ['spine1', 1, 1, 0.33], ['spine2', 1, 1, 0.33]], spineTwist: [['spine', 2, 1, 0.24], ['spine1', 2, 1, 0.34], ['spine2', 2, 1, 0.42]],
  neckBend: [['neck', 0, 1, 0.5], ['head', 0, 1, 0.5]], neckLean: [['neck', 1, 1, 0.5], ['head', 1, 1, 0.5]], neckTwist: [['neck', 2, 1, 0.45], ['head', 2, 1, 0.55]],
};
for (const s of ['L', 'R']) {
  const g = s === 'L' ? 1 : -1;
  Object.assign(CHAN, {
    ['hipFlex' + s]: [['upleg' + s, 0, -1, 1]], ['hipAbd' + s]: [['upleg' + s, 1, g, 1]], ['hipRot' + s]: [['upleg' + s, 2, g, 1]],
    ['knee' + s]: [['leg' + s, 0, 1, 1]], ['shankRot' + s]: [['leg' + s, 2, g, 1]],
    ['ankle' + s]: [['foot' + s, 0, 1, 1]], ['footTilt' + s]: [['foot' + s, 1, -g, 1]], ['footOut' + s]: [['foot' + s, 2, g, 1]], ['toe' + s]: [['toe' + s, 0, -1, 1]],
    ['shrug' + s]: [['shoulder' + s, 1, g, 1]], ['clavFwd' + s]: [['shoulder' + s, 2, -g, 1]],
    ['armFlex' + s]: [['arm' + s, 0, -1, 1]], ['armAbd' + s]: [['arm' + s, 1, g, 1]], ['armRot' + s]: [['arm' + s, 2, g, 1]],
    ['elbow' + s]: [['forearm' + s, 0, -1, 1]], ['forearmRot' + s]: [['forearm' + s, 2, g, 1]],
    ['wrist' + s]: [['hand' + s, 1, -g, 1]], ['wristDev' + s]: [['hand' + s, 0, -1, 1]], ['handRot' + s]: [['hand' + s, 2, g, 1]],
  });
}
/** 뼈 하나의 성분에 걸리는 한계 [최소, 최대] 도 (성분의 부호 그대로) */
const LIM = {
  spine: [[-14, 32], [-15, 15], [-16, 16]], spine1: [[-14, 30], [-15, 15], [-18, 18]], spine2: [[-12, 26], [-14, 14], [-22, 22]], neck: [[-30, 30], [-22, 22], [-36, 36]], head: [[-32, 30], [-22, 22], [-42, 42]],
};
const SWAP = (k) => k.replace(/L$/, 'R');
for (const [k, e] of Object.entries({
  uplegL: [[-122, 26], [-28, 52], [-42, 58]], legL: [[0, 152], [-7, 7], [-14, 14]], footL: [[-32, 45], [-26, 26], [-24, 28]], toeL: [[-55, 25], [-6, 6], [-6, 6]],
  shoulderL: [[-8, 8], [-12, 32], [-26, 22]], forearmL: [[-150, -2], [-12, 16], [-82, 82]], handL: [[-24, 28], [-62, 58], [-20, 20]],
})) { LIM[k] = e; LIM[SWAP(k)] = [e[0], [-e[1][1], -e[1][0]], [-e[2][1], -e[2][0]]]; }
export const LIMITS = LIM;

/** 부드러운 한계: 끝 12% 에서 눌리기 시작해 한계를 넘지 않는다 */
const soft = (x, lo, hi) => { const s = Math.max(1.5, (hi - lo) * 0.06); if (x > hi - s) return hi - s + s * Math.tanh((x - hi + s) / s); if (x < lo + s) return lo + s + s * Math.tanh((x - lo - s) / s); return x; };
const hard = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
/** 무릎 · 팔꿈치는 0 쪽(다 폄)에서 누르지 않는다 (곧게 뻗은 다리가 굽어 보이지 않게) */
const softHinge = (x, lo, hi) => (Math.abs(lo) < Math.abs(hi) ? (x < lo ? lo : soft(x, lo - 100, hi)) : x > hi ? hi : soft(x, lo, hi + 100));

/** 위팔이 갈 수 있는 쪽: 몸통에서 본 팔의 방향 d 를 한계 안으로. 뒤로는 높이 들수록 덜, 가슴 앞으로는 55°까지 */
function armDir(d, sg) {
  const e = Math.acos(hard(-d[1], -1, 1)) * R2D, back = Math.sin((e < 60 ? 58 : e < 90 ? 58 - (e - 60) * 0.5 : 43 - (e - 90) * 0.27) * D2R); let [x, y, z] = d, hit = 0;
  if (z < -back) { hit = (Math.asin(hard(-z, -1, 1)) - Math.asin(back)) * R2D; const k = Math.sqrt((1 - back * back) / Math.max(1e-6, x * x + y * y)); z = -back; x *= k; y *= k; }
  const ac = -Math.sin(56 * D2R); if (sg * x < ac) { hit = Math.max(hit, (Math.asin(hard(-sg * x, -1, 1)) - 56 * D2R) * R2D); const k = Math.sqrt((1 - ac * ac) / Math.max(1e-6, y * y + z * z)); x = sg * ac; y *= k; z *= k; }
  return [[x, y, z], hit];
}
const arcQ = (a, b) => { const c = V.cross(a, b), w = 1 + V.dot(a, b); return w < 1e-6 ? [1, 0, 0, 0] : qn([c[0], c[1], c[2], w]); };
/**
 * 한 자세를 사람 관절의 한계 안으로. mode 'soft'(부드럽게) | 'hard'(IK 도중). over 를 주면 넘은 양을 적는다 {이름: 도}.
 * refs = 앞 프레임의 분해값(이어지게) — {뼈: [a, b, c]} 를 받아 고쳐 쓴다
 */
export function limitPose(J, { mode = 'soft', over = null, keys = null, refs = null } = {}) {
  for (const k of keys ?? KEYS) {
    if (k === 'hips') continue;
    if (/^arm/.test(k)) {
      const sg = /L$/.test(k) ? 1 : -1, d = qv(qm(J['shoulder' + k.slice(-1)], J[k]), [0, -1, 0]), [e, hit] = armDir(d, sg);
      if (hit > 0.01) { if (over) over[k] = Math.max(over[k] ?? 0, hit); const S = J['shoulder' + k.slice(-1)]; J[k] = qn(qm(qm(qc(S), arcQ(d, e)), qm(S, J[k]))); }
      continue;
    }
    const L = LIM[k]; if (!L) continue;
    const e = dec(J[k], refs?.[k]), hinge = /^(leg|forearm)/.test(k); if (refs) refs[k] = e; let ch = false;
    const o = e.map((v, i) => { const [lo, hi] = L[i], w = mode === 'hard' ? hard(v, lo, hi) : hinge && i === 0 ? softHinge(v, lo, hi) : soft(v, lo, hi); const ex = Math.max(lo - v, v - hi); if (ex > 0.01 && over) over[k + '.' + 'abc'[i]] = Math.max(over[k + '.' + 'abc'[i]] ?? 0, ex); if (Math.abs(w - v) > 1e-6) ch = true; return w; });
    if (ch) J[k] = comp(o);
  }
  return J;
}

/** 통로의 값 읽기: 프레임 줄 → {뼈: [[a,b,c], …]} (시간을 따라 이어서) */
export function anglesOf(S) { const out = {}; for (const k of KEYS) { let ref = null; out[k] = S.map((s) => (ref = decOf(k, s.J[k], ref ?? undefined))); } return out; }
export const chanValue = (E, name, i) => { let v = 0; for (const [k, c, sg] of CHAN[name]) v += sg * E[k][i][c]; return v; };

// ───────────────────────── 발 · 이마 · 손의 겉면 (뼈의 틀에서 본 자리, m) ─────────────────────────
/** 겉면 점: bone = 뼈, p = 그 뼈의 틀에서 본 자리(기준 몸 m), n = 바깥을 보는 방향. 왼쪽은 x 를 뒤집는다. 값은 일반 선수의 메시에서 쟀다 (probeSurfaces) */
export const SURF = {
  instepR: { bone: 'footR', p: [0.008, -0.07, 0.085], n: [0.14, 0.71, 0.69] },       // 발등(신발끈)
  insideR: { bone: 'footR', p: [0.043, -0.12, 0.05], n: [0.99, 0.1, 0.05] },         // 발 안쪽 (발목 앞 오목한 곳)
  insideFrontR: { bone: 'footR', p: [0.041, -0.112, 0.125], n: [0.8, 0.28, 0.53] },  // 안쪽 앞 (감아차기)
  outsideR: { bone: 'footR', p: [-0.044, -0.118, 0.1], n: [-0.92, 0.2, 0.34] },      // 발 바깥쪽 앞
  toeTipR: { bone: 'footR', p: [0, -0.135, 0.215], n: [0, 0.12, 0.99] },             // 발끝
  toeTopR: { bone: 'footR', p: [0, -0.112, 0.165], n: [0, 0.88, 0.47] },             // 발가락 위 (칩 — 공 밑을 뜬다)
  soleR: { bone: 'footR', p: [0, -0.168, 0.09], n: [0, -1, 0] },                     // 발볼 밑
  heelR: { bone: 'footR', p: [0, -0.12, -0.084], n: [0, 0.1, -0.99] },               // 뒤꿈치
  kneeR: { bone: 'legR', p: [0, 0, 0.057], n: [0, 0, 1] },
  thighR: { bone: 'uplegR', p: [0, -0.25, 0.09], n: [0, 0.12, 0.99] },               // 허벅지 앞 (받기)
  palmR: { bone: 'handR', p: [0.02, -0.08, 0], n: [1, 0, 0] },                       // 손바닥
  fingersR: { bone: 'handR', p: [0.03, -0.15, 0], n: [0.8, -0.6, 0] },               // 손끝
  fistR: { bone: 'handR', p: [0, -0.09, 0], n: [0, -1, 0] },
  elbowR: { bone: 'forearmR', p: [0, 0, -0.045], n: [0, 0, -1] },
  shoulderR: { bone: 'armR', p: [-0.06, 0, 0], n: [-0.95, 0.3, 0] },
  forehead: { bone: 'head', p: [0, 0.165, 0.098], n: [0, 0.22, 0.975] },             // 이마 (머리털 선 바로 밑)
  foreheadSideR: { bone: 'head', p: [-0.055, 0.165, 0.075], n: [-0.6, 0.2, 0.77] },  // 이마 옆 (비껴 넣기)
  headTop: { bone: 'head', p: [0, 0.23, 0], n: [0, 1, 0] },
  chest: { bone: 'spine2', p: [0, -0.03, 0.115], n: [0, 0.15, 0.99] },
  belly: { bone: 'spine', p: [0, 0, 0.11], n: [0, 0, 1] },
};
/** 바닥에 닿을 수 있는 점 [뼈, 자리] — 몸통(TRUNK)은 몸을 들어서, 팔다리(LIMB)는 IK 로 바닥 위에 둔다 */
export const GROUND = {
  trunk: [['hips', [0, 0.02, -0.125]], ['hips', [0, 0, 0.11]], ['hips', [0.15, -0.06, -0.02]], ['hips', [-0.15, -0.06, -0.02]], ['spine2', [0, 0, -0.125]], ['spine2', [0, -0.03, 0.115]], ['armL', [0.055, 0, 0]], ['armR', [-0.055, 0, 0]], ['head', [0, 0.22, 0]], ['head', [0, 0.13, -0.1]], ['head', [0, 0.08, 0.115]]],
  limb: ['L', 'R'].flatMap((s) => [['foot' + s, [0.04, -0.166, 0.1]], ['foot' + s, [-0.04, -0.166, 0.1]], ['foot' + s, [0.03, -0.166, -0.06]], ['foot' + s, [-0.03, -0.166, -0.06]], ['toe' + s, [0.022, -0.035, 0.095]], ['toe' + s, [-0.022, -0.035, 0.095]], ['leg' + s, [0, -0.02, 0.055]], ['hand' + s, [0, -0.02, 0]], ['hand' + s, [0, -0.13, 0]], ['forearm' + s, [0, 0, -0.045]]]),
};
export const chainOfLimb = (b) => { const s = b.slice(-1); return /^(foot|toe)/.test(b) ? ['leg' + s, 'ankle' + s] : /^leg/.test(b) ? ['upleg' + s] : /^hand/.test(b) ? ['arm' + s, 'wrist' + s] : ['arm' + s]; };
export function surf(name) { const s = SURF[name]; if (s) return s; const m = SURF[name.replace(/L$/, 'R')]; return m && /L$/.test(name) ? { ...m, bone: m.bone.replace(/R$/, 'L'), p: [-m.p[0], m.p[1], m.p[2]], n: [-m.n[0], m.n[1], m.n[2]] } : null; }

// ───────────────────────── 역운동학 ─────────────────────────
const CHAINS = {
  legL: ['uplegL', 'legL'], legR: ['uplegR', 'legR'], ankleL: ['footL'], ankleR: ['footR'],
  armL: ['shoulderL', 'armL', 'forearmL'], armR: ['shoulderR', 'armR', 'forearmR'], wristL: ['handL'], wristR: ['handR'],
  trunk: ['spine', 'spine1', 'spine2'], neck: ['neck', 'head'], pelvis: ['hips'], root: ['root'],
};
/** 뼈마다의 뻣뻣함 (클수록 덜 움직인다, 라디안 기준) · root = 골반 이동 m 기준 */
const STIFF = { hips: 2.4, spine: 1.6, spine1: 1.6, spine2: 1.6, neck: 1, head: 1.2, shoulder: 2.4, arm: 0.7, forearm: 0.6, hand: 0.9, upleg: 0.7, leg: 0.5, foot: 1.2, root: 3 };
const stiff = (k) => STIFF[k] ?? STIFF[k.replace(/[LR]$/, '')] ?? 1;
/**
 * 한 프레임을 푼다. s = {J, root} (고쳐 쓴다). goals: [{bone, local:[x,y,z] 뼈의 틀에서 본 점, pos:[x,y,z] (null = 자유), w 무게, dir:{local, world, w}[], chain:[…CHAINS 이름 또는 뼈], min:'y'(이 높이 위로만)}]
 * 감쇠 최소제곱(가우스–뉴턴), 바탕 자세에서 가장 덜 벗어나는 답. 관절 한계 안에서만 움직인다. chain 은 "어느 관절을 움직여도 되나" 이고, 한 번 열린 관절은 모든 목표가 함께 셈에 넣는다.
 */
/** 앞 프레임의 답에서 이어 푼다(warm) — 프레임마다 다른 답으로 건너뛰지 않게. const w = {}; for (k…) solve(body, S[k], goals, { warm: w, k }) */
export function solve(body, s, goals, { iters = 24, soften = {}, warm = null, k: kNow = 0 } = {}) {
  if (!goals.length) return 0;
  const bones = new Set(); let useRoot = false;
  for (const g of goals) for (const c of g.chain) for (const b of CHAINS[c] ?? [c]) if (b === 'root') useRoot = true; else bones.add(b);
  const dofs = []; for (const b of bones) { const hinge = /^(leg|forearm)/.test(b); for (let a = 0; a < (hinge ? 1 : 3); a++) dofs.push({ b, a, k: stiff(b) * (soften[b] ?? 1) }); if (/^forearm/.test(b)) dofs.push({ b, a: 0, tw: true, k: 0.45 }); }   // 아래팔은 굽힘 + 제 축으로 비틀기(손바닥 돌리기) if (useRoot) for (let a = 0; a < 3; a++) dofs.push({ b: 'root', a, k: STIFF.root * (soften.root ?? 1) });
  const n = dofs.length, J0 = {}, r0 = [...s.root]; for (const b of bones) J0[b] = s.J[b];
  if (warm?.J && warm.k === kNow - 1) { for (const b of bones) if (warm.J[b]) s.J[b] = qn(qm(warm.J[b], s.J[b])); if (useRoot && warm.root) s.root = V.add(s.root, warm.root); limitPose(s.J, { mode: 'hard', keys: [...bones] }); }
  const kt = warm?.J && warm.k === kNow - 1 ? warm.pull ?? 2 : 0, Jw = {}, rw = [...s.root]; if (kt) for (const b of bones) Jw[b] = s.J[b];   // 앞 프레임의 답 쪽으로도 당긴다 (팔꿈치 · 무릎이 다른 답으로 건너뛰지 않게)
  const anc = {}; for (const k of KEYS) { const set = new Set(); let c = k; while (c) { set.add(c); c = PARENT[c]; } anc[k] = set; }
  const lim = [...bones], ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; let err = 0, best = null, cost = 0;
  for (let it = 0; it <= iters; it++) {
    const { X, p } = body.fk(s.J, s.root), A = new Float64Array(n * n), B = new Float64Array(n); err = 0; cost = 0;
    // 관절 축(세계): 부모의 틀의 축
    const wax = dofs.map((d) => (d.b === 'root' ? ax[d.a] : d.tw ? qv(X[d.b], ax[1]) : qv(PARENT[d.b] ? X[PARENT[d.b]] : [0, 0, 0, 1], ax[d.a])));
    const row = new Float64Array(n), put = (e, w) => { cost += w * w * e * e; for (let i = 0; i < n; i++) { const ri = row[i]; if (!ri) continue; B[i] += w * w * ri * e; for (let j = i; j < n; j++) A[i * n + j] += w * w * ri * row[j]; } };
    for (const g of goals) {
      const P = V.add(p[g.bone], qv(X[g.bone], g.local ?? [0, 0, 0]));
      if (g.pos) for (let c = 0; c < 3; c++) {
        if (g.pos[c] == null) continue; const e = g.pos[c] - P[c]; let gw = g.w ?? 1; if (g.min === 'y' && e <= 0) { if (e < -0.03) continue; gw *= 1 + e / 0.03; } else err = Math.max(err, Math.abs(e));   // 한쪽 조건: 살짝 위에서는 약하게 붙들어 떨지 않게
        for (let i = 0; i < n; i++) { const d = dofs[i]; row[i] = 0; if (d.b === 'root') row[i] = d.a === c ? 1 : 0; else if (anc[g.bone].has(d.b)) row[i] = V.cross(wax[i], V.sub(P, p[d.b]))[c]; }
        put(e, gw * 60);
      }
      for (const o of g.dir ?? []) {
        const v = qv(X[g.bone], o.local), e = V.sub(o.world, v);
        for (let c = 0; c < 3; c++) { for (let i = 0; i < n; i++) { const d = dofs[i]; row[i] = 0; if (d.b === 'root' || !anc[g.bone].has(d.b)) continue; row[i] = V.cross(wax[i], v)[c]; } put(e[c], (o.w ?? 1) * 8); }
      }
    }
    for (let i = 0; i < n; i++) {   // 바탕 자세로 당기는 힘
      const d = dofs[i], k2 = d.k * d.k; let r; if (d.b === 'root') r = (s.root[d.a] - r0[d.a]) * body.hipY; else r = d.tw ? qlog(qm(qc(J0[d.b]), s.J[d.b]))[1] : qlog(qm(s.J[d.b], qc(J0[d.b])))[d.a]; cost += k2 * r * r; A[i * n + i] += k2 + 1e-4 + (d.l ?? 0); B[i] -= k2 * r;
      if (kt) { const q = d.b === 'root' ? (s.root[d.a] - rw[d.a]) * body.hipY : d.tw ? qlog(qm(qc(Jw[d.b]), s.J[d.b]))[1] : qlog(qm(s.J[d.b], qc(Jw[d.b])))[d.a], h = k2 * kt; cost += h * q * q; A[i * n + i] += h; B[i] -= h * q; }
    }
    if (!best || cost < best.cost) { best = { cost, err, J: {}, root: s.root }; for (const b of bones) best.J[b] = s.J[b]; s.root = [...s.root]; } if (it === iters) break;   // 가장 나은 답을 지킨다
    const x = chol(A, B, n); let mx = 0;
    for (let i = 0; i < n; i++) mx = Math.max(mx, Math.abs(x[i])); const sc = mx > 0.4 ? 0.4 / mx : 1;
    for (let i = 0; i < n;) { const b = dofs[i].b; if (b === 'root') { for (let a = 0; a < 3; a++) s.root[a] += (x[i + a] * sc) / body.hipY; i += 3; continue; } const m = /^(leg|forearm)/.test(b) ? 1 : 3, r = [0, 0, 0]; for (let a = 0; a < m; a++) r[a] = x[i + a] * sc; s.J[b] = qn(qm(qexp(r), s.J[b])); i += m; if (dofs[i]?.tw) { s.J[b] = qn(qm(s.J[b], qexp([0, x[i] * sc, 0]))); i++; } }
    const was = {}; for (const b of lim) was[b] = s.J[b]; limitPose(s.J, { mode: 'hard', keys: lim });
    for (let i = 0; i < n;) { const b = dofs[i].b; let j = i; while (j < n && dofs[j].b === b) j++; const hit = b !== 'root' && (1 - Math.abs(was[b][0] * s.J[b][0] + was[b][1] * s.J[b][1] + was[b][2] * s.J[b][2] + was[b][3] * s.J[b][3])) > 1e-7; for (; i < j; i++) dofs[i].l = hit ? Math.min(3e4, Math.max(300, (dofs[i].l ?? 0) * 6)) : (dofs[i].l ?? 0) * 0.4; }   // 한계에 걸린 관절은 잠시 굳혀 다른 관절이 나머지를 맡게 한다
    if (mx * sc < 1e-5) break;
  }
  for (const b of bones) s.J[b] = best.J[b]; s.root = best.root; err = best.err;
  if (warm) { warm.k = kNow; warm.J = {}; for (const b of bones) warm.J[b] = qm(s.J[b], qc(J0[b])); warm.root = V.sub(s.root, r0); }
  return err;
}
function chol(A, B, n) {   // 대칭 양정치 풀이 (위쪽 삼각에 든 것)
  const L = new Float64Array(n * n), x = new Float64Array(n);
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let v = A[j * n + i]; for (let k = 0; k < j; k++) v -= L[i * n + k] * L[j * n + k]; L[i * n + j] = i === j ? Math.sqrt(Math.max(v, 1e-12)) : v / L[j * n + j]; }
  for (let i = 0; i < n; i++) { let v = B[i]; for (let k = 0; k < i; k++) v -= L[i * n + k] * x[k]; x[i] = v / L[i * n + i]; }
  for (let i = n - 1; i >= 0; i--) { let v = x[i]; for (let k = i + 1; k < n; k++) v -= L[k * n + i] * x[k]; x[i] = v / L[i * n + i]; }
  return x;
}

// ───────────────────────── 곡선 ─────────────────────────
/** 단조 3차 곡선(PCHIP): 키를 정확히 지나고, 키 사이에서 넘치지 않는다. keys [[t, v], …] → (t) => v. free = 양 끝에서 멈추지 않는다 (시간 휘기 · 움직이는 자리에) */
export function curve(keys, free = false) {
  const n = keys.length; if (n === 1) return () => keys[0][1];
  const h = [], d = [], m = new Array(n); for (let i = 0; i < n - 1; i++) { h.push(keys[i + 1][0] - keys[i][0] || 1e-6); d.push((keys[i + 1][1] - keys[i][1]) / h[i]); }
  m[0] = free ? d[0] : 0; m[n - 1] = free ? d[n - 2] : 0;
  for (let i = 1; i < n - 1; i++) { if (d[i - 1] * d[i] <= 0) m[i] = 0; else { const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / d[i - 1] + b / d[i]); } }
  return (t) => { if (t <= keys[0][0]) return keys[0][1]; if (t >= keys[n - 1][0]) return keys[n - 1][1]; let i = 0; while (t > keys[i + 1][0]) i++; const u = (t - keys[i][0]) / h[i], u2 = u * u, u3 = u2 * u; return keys[i][1] * (2 * u3 - 3 * u2 + 1) + h[i] * m[i] * (u3 - 2 * u2 + u) + keys[i + 1][1] * (-2 * u3 + 3 * u2) + h[i] * m[i + 1] * (u3 - u2); };
}
export const smooth = (u) => { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); };
