// v2 char3d — the motions of ONE body each, second part (PIECE 4, BODIES2): the chain smith, the six brothers, the captain's charge, Greta, the gate, the laugh, the taut line. docs/v2/ANIM_LIBRARY.md 19
// bake() writes a clip from a function of time: library clips cut, mirrored in time, laid over one another; pose2clip() (clips2.js) gives the parts made of key poses. All of it runs once, when the body is loaded.
import { CPose, applyPose, sampleClip, mixPose, qmul, qconj } from './skel.js';
import { pose2clip } from './clips2.js';

const UP = ['spine', 'spine1', 'spine2', 'neck', 'head', 'shoulderL', 'armL', 'forearmL', 'handL', 'shoulderR', 'armR', 'forearmR', 'handR'], ID = [0, 0, 0, 1];
const ease = (a, b, t) => { const u = t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a); return u * u * (3 - 2 * u); };
/** where a clip's own clock stands at t: pairs [t, seconds of the clip], straight between them */
const warp = (T, t) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] <= t) i++; const [a, x] = T[i], [b, y] = T[i + 1], u = Math.max(0, Math.min(1, (t - a) / (b - a || 1))); return x + (y - x) * u; };
const copy = (A, B, keys) => { for (const k of keys) { const q = B.rot.get(k), o = A.q(k); const s = q && q.set ? q : ID; o[0] = s[0]; o[1] = s[1]; o[2] = s[2]; o[3] = s[3]; } };
/** a clip of `dur` seconds, thirty poses a second, from fn(t, P): P is empty and gets the pose */
export function bake(name, dur, loop, fn, meta = {}, more = {}) {
  const n = Math.round(dur * 30) + 1, times = new Float32Array(n), pos = new Float32Array(n * 3), R = new Map(), P = new CPose();
  for (let f = 0; f < n; f++) {
    const t = dur * f / (n - 1); times[f] = t; P.clear(); fn(t, P); for (let c = 0; c < 3; c++) pos[f * 3 + c] = P.root[c];
    for (const [k, q] of P.rot) { if (!q.set) continue; let r = R.get(k); if (!r) { r = new Float32Array(n * 4); for (let i = 0; i < n; i++) r[i * 4 + 3] = 1; R.set(k, r); } const o = f * 4, s = f && r[o - 4] * q[0] + r[o - 3] * q[1] + r[o - 2] * q[2] + r[o - 1] * q[3] < 0 ? -1 : 1; for (let c = 0; c < 4; c++) r[o + c] = q[c] * s; }
  }
  return { name, duration: dur, loop, tracks: [...R].map(([key, rot]) => ({ key, times, rot, step: false })), root: { times, pos, travel: [0, 0] }, source: 'hand', own: false, meta, events: [], ...more };
}
/** an attack of the library that ends in the middle of its follow-through (the enemies' clock runs on): from `from` on it comes back to the ready stance */
export function settle(name, base, to, from, dur, meta = {}, T = null) {
  const A = new CPose(), B = new CPose(); return bake(name, dur, false, (t, P) => { sampleClip(base, Math.min(base.duration, T ? warp(T, t) : t), A); const w = ease(from, dur, t); if (w > 0) { sampleClip(to, t, B); mixPose(A, B, w, P); } else mixPose(A, A, 0, P); }, { ...base.meta, ...meta });
}
/** the trunk of clip-pose A over hips turned as P has them: the chest keeps the way it looks in A */
function trunk(P, A) { const h = A.rot.get('hips'), s = A.rot.get('spine'), g = P.q('hips'); copy(P, A, UP); const a = qmul(h && h.set ? h : ID, s && s.set ? s : ID, [0, 0, 0, 1]), o = P.q('spine'); qmul(qconj(g, [0, 0, 0, 1]), a, o); }

const key = (base) => (t, o = {}, stop = false) => ({ ...base, ...o, t, stop });
// ───────────────────────── the chain smith (2.05 m; hip joint 1.09, ankle 0.187, shoulder 1.65, arm 0.52 to the wrist)
const S0 = { root: [0, -0.035, 0], hips: [0, 0, 0], spine: [5, 0, 0], spine1: [3, 0, 0], spine2: [5, 0, 0], neck: [2, 0, 0], head: [-3, 0, 0], FL: [0.24, 0.187, 0.08], FR: [-0.25, 0.187, -0.1], toeL: 14, toeR: 24, L: [0.47, 1.25, 0.12], R: [-0.46, 1.22, 0.1], poleL: [1, -0.4, -0.8], poleR: [-1, -0.4, -0.8], aimR: [[-0.25, -0.75, 0.55], [0.85, -0.1, 0.4]] }, S = key(S0);
const REEL = (t, a, o = {}) => ({ t, root: [0, -0.1 - 0.02 * Math.abs(a), -0.09], hips: [-9, -7 * a, 0], spine: [2, -7 * a, 0], spine1: [2, -5 * a, 0], spine2: [4, -5 * a, 0], neck: [2, 8 * a, 0], head: [2, 12 * a, 0], FL: [0.25, 0.187, -0.28], FR: [-0.23, 0.187, 0.36], toeL: 34, toeR: 4, ...o });
const FAR = { L: [0.07, 1.4, 0.4], R: [-0.07, 1.4, 0.4] }, NEAR = { L: [0.27, 1.22, 0.12], R: [-0.27, 1.22, 0.12] }, POLES = { poleL: [1, -0.6, -0.5], poleR: [-1, -0.6, -0.5] };
const AIMS = { aimL: [[-0.55, -0.1, 0.8], [-0.35, -0.9, -0.2]], aimR: [[0.55, -0.1, 0.8], [0.35, -0.9, -0.2]] };
const HAUL = (t, a, L, R, o = {}) => REEL(t, a, { L, R, ...POLES, ...AIMS, ...o });
const mid = (s, y, z) => [s * 0.17, y, z];
const SMITH = {
  smith_idle: { dur: 3.6, loop: true, hands: [1, 1], keys: [S(0), S(0.9, { root: [0.012, -0.04, 0], spine2: [2, 2, 0], head: [-2, 4, 2], L: [0.5, 1.26, 0.17] }), S(1.8, { root: [0.004, -0.045, 0], spine2: [6, 0, 0], head: [-5, -6, -1], L: [0.48, 1.25, 0.06], R: [-0.46, 1.21, 0.13] }), S(2.7, { root: [-0.012, -0.04, 0], spine2: [2, -2, 0], head: [-3, -4, -2], L: [0.45, 1.26, 0.1], R: [-0.47, 1.23, 0.11] }), S(3.6)] },
  chain_reel: { dur: 0.96, loop: true, hands: [1, 1], keys: [HAUL(0, 1, FAR.L, NEAR.R), HAUL(0.24, 0.1, mid(1, 1.27, 0.27), mid(-1, 1.42, 0.27), { root: [0, -0.13, -0.13] }), HAUL(0.48, -1, NEAR.L, FAR.R), HAUL(0.72, -0.1, mid(1, 1.42, 0.27), mid(-1, 1.27, 0.27), { root: [0, -0.13, -0.13] }), HAUL(0.96, 1, FAR.L, NEAR.R)] },
  smith_stamp: { dur: 1.35, strike: [0.55, 0.65], hands: [1, 1], keys: [S(0), S(0.2, { root: [0.05, -0.07, -0.02], spine: [8, 0, 4], head: [2, 0, 0], FR: [-0.24, 0.24, -0.06] }), S(0.42, { root: [0.075, 0.0, -0.05], hips: [-6, 0, 5], spine: [-4, 0, 4], spine2: [-2, 0, 0], head: [6, 0, 0], FR: [-0.2, 0.66, 0.24], kneeR: [-0.25, 1, 0.8], L: [0.6, 1.42, 0.1], R: [-0.58, 1.38, 0.05] }), S(0.54, { root: [0.075, 0.01, -0.06], hips: [-8, 0, 5], spine: [-5, 0, 4], spine2: [-3, 0, 0], head: [8, 0, 0], FR: [-0.2, 0.74, 0.27], kneeR: [-0.25, 1, 0.8], L: [0.63, 1.5, 0.08], R: [-0.6, 1.46, 0.03] }), S(0.62, { root: [0, -0.13, 0.05], hips: [7, 0, 0], spine: [12, 0, 0], spine2: [8, 0, 0], head: [-8, 0, 0], FR: [-0.22, 0.187, 0.36], toeR: 6, L: [0.55, 1.2, 0.14], R: [-0.54, 1.16, 0.12] }, true), S(0.78, { root: [0, -0.14, 0.05], hips: [7, 0, 0], spine: [13, 0, 0], spine2: [9, 0, 0], head: [-6, 0, 0], FR: [-0.22, 0.187, 0.36], toeR: 6, L: [0.54, 1.18, 0.14], R: [-0.53, 1.14, 0.13] }), S(1.02, { root: [0.03, -0.07, 0.02], spine: [8, 0, 0], FR: [-0.24, 0.25, 0.1] }), S(1.35)] },
  // the bell or Bran has the chain: the left arm is torn forward, two stumbling steps, down on knees and hands; he shakes his head and gets up
  chain_hauled: { dur: 2.2, hands: [0.6, 1], keys: [S(0, { aimR: null }), S(0.11, { root: [0, -0.05, 0.08], hips: [14, -10, 0], spine: [12, -10, 0], spine2: [8, -8, 0], neck: [-6, 6, 0], head: [-14, 14, 0], L: [0.12, 1.5, 0.46], R: [-0.52, 1.3, -0.16], aimR: null }), S(0.28, { root: [0, -0.12, 0.16], hips: [26, -8, 0], spine: [12, -6, 0], spine2: [8, -4, 0], neck: [-10, 4, 0], head: [-16, 8, 0], FL: [0.22, 0.24, -0.28], FR: [-0.22, 0.187, 0.44], L: [0.16, 1.28, 0.74], R: [-0.6, 1.36, 0], aimR: null }), S(0.44, { root: [0, -0.27, 0.16], hips: [40, 0, 0], spine: [12, 0, 0], spine2: [8, 0, 0], neck: [-12, 0, 0], head: [-18, 0, 0], FL: [0.22, 0.187, 0.36], FR: [-0.23, 0.26, -0.3], L: [0.22, 0.86, 0.86], R: [-0.36, 0.86, 0.72], aimR: null }), ...[[0.6, 0, 0], [0.8, 14, 4], [1.0, -12, -2], [1.2, 6, 0]].map(([t, y, z]) => S(t, { root: [0, t === 0.6 ? -0.5 : -0.485, -0.02], hips: [62, 0, 0], spine: [8, 0, 0], spine2: [6, y * 0.3, 0], neck: [-8, y * 0.5, 0], head: [-10, y, z], FL: [0.22, 0.12, -0.52], FR: [-0.22, 0.12, -0.52], kneeL: [0.1, -0.6, 1], kneeR: [-0.1, -0.6, 1], toeL: 0, toeR: 0, L: [0.3, 0.16, 0.66], R: [-0.3, 0.16, 0.66], aimL: [[-0.1, -0.25, 1], [0, -1, -0.25]], aimR: [[0.1, -0.25, 1], [0, -1, -0.25]] })), S(1.55, { root: [0, -0.33, -0.02], hips: [30, 0, 0], spine: [14, 0, 0], spine2: [8, 0, 0], neck: [-4, 0, 0], head: [-10, 0, 0], FL: [0.24, 0.187, 0.2], FR: [-0.22, 0.14, -0.44], kneeR: [-0.1, -0.3, 1], L: [0.34, 0.76, 0.42], R: [-0.4, 0.72, 0.3], aimR: null }), S(1.85, { root: [0, -0.13, 0], hips: [8, 0, 0], spine: [12, 0, 0], FR: [-0.24, 0.24, -0.2], aimR: null }), S(2.2)] },
  // nothing hangs from the chain any more: he lifts the empty left hand, turns it over, looks at it, lets it fall
  empty_hand: { dur: 2.0, hands: [1, 0.12], keys: [S(0), S(0.3, { L: [0.36, 1.3, 0.3], aimL: [[-0.3, 0.1, 0.95], [-0.2, -0.95, 0]], head: [6, 10, 0], neck: [4, 5, 0] }), S(0.62, { L: [0.2, 1.42, 0.32], aimL: [[-0.55, 0.5, 0.66], [0.05, 0.75, -0.66]], poleL: [1, -0.9, 0], spine2: [7, 4, 0], neck: [10, 8, 0], head: [16, 13, 4] }), S(1.1, { L: [0.19, 1.44, 0.32], aimL: [[-0.55, 0.55, 0.62], [0.05, 0.7, -0.7]], poleL: [1, -0.9, 0], spine2: [8, 4, 0], neck: [11, 7, 0], head: [18, 9, -5] }), S(1.45, { L: [0.21, 1.4, 0.33], aimL: [[-0.55, 0.42, 0.7], [0.05, 0.8, -0.55]], poleL: [1, -0.9, 0], spine2: [7, 3, 0], neck: [8, 6, 0], head: [12, 9, -2] }), S(1.72, { L: [0.42, 1.24, 0.2], neck: [0, 0, 0], head: [-8, 0, 0] }), S(2)] },
};
/** the legs of the throw: the weight goes back on the left leg, the right foot steps out, the whole body goes after the hook, then he sits back into the chain */
const TH = (t, o) => ({ t, FL: [0.25, 0.187, -0.2], FR: [-0.23, 0.187, 0.3], toeL: 34, toeR: 4, root: [0.02, -0.07, -0.05], hips: [0, 0, 0], ...o });
const THROW = { dur: 2.6, keys: [TH(0, { root: [0, -0.04, 0], FL: [0.24, 0.187, 0.02], FR: [-0.24, 0.187, 0] }), TH(0.26, { root: [0.03, -0.12, -0.04], hips: [4, 14, 0], FR: [-0.23, 0.22, 0.16] }), TH(0.5, { root: [0.04, -0.08, -0.12], hips: [-6, 16, 0] }), TH(0.72, { root: [0.04, -0.04, -0.11], hips: [-9, 10, 0], FR: [-0.22, 0.32, 0.4] }), TH(0.84, { root: [0.01, -0.09, 0.03], hips: [0, 0, 0], FR: [-0.22, 0.187, 0.52], FL: [0.25, 0.2, -0.26] }), TH(0.98, { root: [0, -0.19, 0.12], hips: [12, -8, 0], FR: [-0.22, 0.187, 0.52], FL: [0.25, 0.24, -0.34] }), TH(1.1, { root: [0, -0.2, 0.1], hips: [12, -8, 0], FR: [-0.22, 0.187, 0.5], FL: [0.25, 0.22, -0.34] }), TH(1.34, { root: [0, -0.11, -0.09], hips: [-9, -7, 0], FR: [-0.23, 0.187, 0.38], FL: [0.25, 0.187, -0.29] }), TH(2.2, { root: [0, -0.11, -0.09], hips: [-9, 0, 0], FR: [-0.23, 0.187, 0.38], FL: [0.25, 0.187, -0.29] }), TH(2.6, { root: [0, -0.04, 0], FL: [0.24, 0.187, 0.02], FR: [-0.24, 0.187, 0] })] };
/** seconds of the clip -> seconds of the bought one: the long hold over his head goes, the arm comes over in the strike */
const TW = [[0, 0.28], [0.34, 0.86], [0.55, 1.2], [0.8, 1.86], [0.98, 2.3], [1.12, 2.45], [2.6, 2.6]];
function smith(rig, lib, out) {
  for (const k in SMITH) { const c = pose2clip(rig, k, SMITH[k]); c.own = false; if (k === 'chain_hauled') c.sit = true; out[k] = c; }
  const legs = pose2clip(rig, 'legs', THROW), raw = lib.chain_throw, reel = out.chain_reel, idle = out.smith_idle, A = new CPose(), B = new CPose(), C = new CPose(), D = new CPose();
  if (raw) out.chain_throw = bake('chain_throw', 2.6, false, (t, P) => { sampleClip(legs, t, A); sampleClip(raw, warp(TW, t), B); C.clear(); mixPose(A, A, 0, C); trunk(C, B); const w = ease(1.06, 1.3, t); if (w > 0) { sampleClip(reel, t - 1.3 + 0.96, D); mixPose(C, D, w, A); mixPose(A, A, 0, C); } const v = ease(2.2, 2.6, t); if (v > 0) { sampleClip(idle, 0, D); mixPose(C, D, v, P); } else mixPose(C, C, 0, P); const u = ease(0, 0.3, t); if (u < 1) { sampleClip(idle, 0, D); mixPose(D, P, u, C); mixPose(C, C, 0, P); } }, { strike: [0.8, 0.98] }, { hands: [1, 1] });
  if (lib.shield_combo_a) out.smith_blow = settle('smith_blow', lib.shield_combo_a, idle, 0.72, 1.45, {}); if (out.smith_blow) out.smith_blow.hands = [1, 1];
}

// ───────────────────────── the six brothers (1.80 m; hip joint 0.95, ankle 0.154, shoulder 1.45)
/** both hands on a shaft: F = the right fist, s = where the head of the thing points, gap = the left fist's place along it (m), h = where the fingers would like to point */
function pole(F, s, gap = 0.42, h = [0, -0.75, 0.75], more = {}) {
  const u = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); }, x3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], d = u(s), fingers = (h) => { const k = h[0] * d[0] + h[1] * d[1] + h[2] * d[2]; return u(h.map((x, i) => x - d[i] * k)); };
  const fr = fingers(h), fl = fingers([h[0] - 0.2, h[1], h[2]]), L = F.map((x, i) => x + d[i] * gap); return { R: F.map((x, i) => x - fr[i] * 0.078), aimR: [fr, x3(d, fr)], L: L.map((x, i) => x - fl[i] * 0.078), aimL: [fl, x3(fl, d)], ...more };
}
const B0 = { root: [0, -0.06, 0], hips: [0, -14, 0], spine: [5, 2, 0], spine2: [4, 2, 0], head: [-5, 10, 0], FL: [0.15, 0.154, 0.2], FR: [-0.19, 0.154, -0.24], toeL: 4, toeR: 46, ...pole([-0.27, 1.0, 0.04], [0.3, 0.42, 0.86], 0.44) }, B = key(B0);
const wound = { root: [0, -0.13, -0.12], hips: [-3, -38, 0], spine: [4, -6, 0], spine2: [3, -6, 0], neck: [0, 18, 0], head: [-2, 28, 0], FL: [0.15, 0.154, 0.26], FR: [-0.2, 0.154, -0.36], toeL: 4, toeR: 70, ...pole([-0.27, 1.04, -0.36], [0.16, 0.0, 1], 0.5) };
const far = { root: [0, -0.25, 0.28], hips: [16, 6, 0], spine: [10, 4, 0], spine2: [4, 4, 0], neck: [-8, 0, 0], head: [-14, -8, 0], FL: [0.15, 0.154, 0.68], FR: [-0.2, 0.21, -0.4], toeL: 2, toeR: 40, ...pole([-0.09, 1.08, 0.7], [0.03, 0.04, 1], 0.24) };
const high = { root: [0, -0.02, -0.08], hips: [-8, -18, 0], spine: [-6, -6, 0], spine2: [-6, -4, 0], neck: [4, 8, 0], head: [6, 14, 0], FL: [0.15, 0.154, 0.2], FR: [-0.2, 0.154, -0.3], toeR: 50, ...pole([-0.14, 1.5, 0.2], [-0.2, 0.78, -0.55], 0.34, [0, 0.3, 1]) };
const low = { root: [0, -0.24, 0.16], hips: [20, 4, 0], spine: [14, 4, 0], spine2: [8, 2, 0], neck: [-8, 0, 0], head: [-14, 0, 0], FL: [0.15, 0.154, 0.5], FR: [-0.2, 0.2, -0.36], toeR: 40, ...pole([-0.06, 0.92, 0.46], [0.08, -0.2, 1], 0.36) };
const SCOOP = { root: [0.05, -0.2, -0.02], hips: [12, 32, 0], spine: [14, 10, 0], spine2: [8, 8, 0], neck: [0, -8, 0], head: [2, -14, 0], FL: [0.2, 0.154, 0.16], FR: [-0.2, 0.154, -0.2], toeL: 40, toeR: 20, ...pole([0.0, 0.9, 0.3], [0.8, -0.52, 0.3], 0.44) };
const TOSS = { root: [0, -0.1, 0.1], hips: [2, -18, 0], spine: [-4, -10, 0], spine2: [-4, -8, 0], neck: [0, 10, 0], head: [-2, 18, 0], FL: [0.16, 0.154, 0.36], FR: [-0.2, 0.19, -0.28], toeL: 6, toeR: 46, ...pole([-0.16, 1.06, 0.3], [0.05, 0.5, 0.86], 0.42) };
const KNIGHT = {
  pole_thrust: { dur: 1.9, strike: [0.6, 0.72], keys: [B(0), B(0.34, wound), B(0.56, { ...wound, root: [0, -0.14, -0.14] }), B(0.7, far, true), B(0.86, { ...far, root: [0, -0.255, 0.27] }), B(1.3, { root: [0, -0.1, 0.04], FL: [0.15, 0.19, 0.38] }), B(1.6), B(1.9)] },
  pole_chop: { dur: 1.9, strike: [0.6, 0.72], keys: [B(0), B(0.3, high), B(0.54, { ...high, root: [0, 0, -0.09], hips: [-11, -20, 0] }), B(0.64, { root: [0, -0.1, 0.06], hips: [6, -6, 0], spine: [4, 0, 0], FL: [0.15, 0.22, 0.4], FR: [-0.2, 0.17, -0.33], ...pole([-0.1, 1.36, 0.46], [-0.04, 0.55, 0.83], 0.34, [0, -0.2, 1]) }), B(0.72, low, true), B(0.9, { ...low, root: [0, -0.245, 0.155] }), B(1.35, { root: [0, -0.1, 0.03], FL: [0.15, 0.19, 0.3] }), B(1.65), B(1.9)] },
  // he digs beside him to the left and throws forward: the coals leave the blade at 0.72
  coal_fling: { dur: 1.75, strike: [0.7, 0.8], keys: [B(0), B(0.26, { ...SCOOP, root: [0.04, -0.12, -0.02] }), B(0.42, SCOOP), B(0.56, { ...SCOOP, root: [0.05, -0.17, -0.03], hips: [8, 30, 0] }), B(0.72, TOSS, true), B(0.88, { ...TOSS, hips: [0, -22, 0] }), B(1.3, { root: [0, -0.07, 0.02], FL: [0.15, 0.18, 0.26] }), B(1.75)] },
  brace: { dur: 0.8, keys: [B(0), B(0.3, { ...wound, root: [0, -0.2, -0.1], hips: [10, -26, 0], spine: [10, -4, 0] }), B(0.8, { ...wound, root: [0, -0.24, -0.08], hips: [16, -22, 0], spine: [12, -4, 0], neck: [-6, 14, 0], head: [-14, 22, 0] })] },
  // the shield torn round from his left to his right, the whole body behind it
  mad_a: { dur: 1.75, strike: [0.6, 0.72], hands: [1, 1], keys: [...[B0].map((q) => ({ ...q, t: 0, R: [-0.36, 1.1, 0.1], L: [0.2, 1.1, 0.34], aimL: null, aimR: null })), ...[[0.32, 46, -0.08], [0.55, 54, -0.1]].map(([t, y, z]) => ({ ...B0, t, root: [0.03, -0.12, z], hips: [0, y * 0.6, 0], spine: [4, y * 0.25, 0], spine2: [2, y * 0.25, 0], neck: [0, -y * 0.4, 0], head: [-4, -y * 0.5, 0], FL: [0.2, 0.154, -0.1], FR: [-0.18, 0.154, 0.18], toeL: 60, toeR: 0, L: [0.56, 1.24, -0.08], R: [-0.34, 1.16, 0.3], aimL: null, aimR: null })),
    ...[[0.7, 0], [0.88, 1]].map(([t, u]) => ({ ...B0, t, stop: true, root: [0, -0.2, 0.2], hips: [10, -40 - 4 * u, 0], spine: [8, -14, 0], spine2: [4, -12, 0], neck: [0, 22, 0], head: [-6, 30, 0], FL: [0.16, 0.154, 0.56], FR: [-0.2, 0.19, -0.3], toeL: 0, toeR: 60, L: [0.1, 1.22, 0.74], R: [-0.5, 1.0, -0.22], aimL: null, aimR: null })), ...[1.35, 1.75].map((t) => ({ ...B0, t, R: [-0.36, 1.1, 0.1], L: [0.2, 1.1, 0.34], aimL: null, aimR: null }))] },
};
/** nine small shivers a second laid over a stance, dying away; half a step back */
function rattleHit(base) {
  const A = new CPose(), e = [0, 0, 0, 1], turn = (P, k, x, y, z) => { const q = P.q(k); e[0] = x * 0.0087; e[1] = y * 0.0087; e[2] = z * 0.0087; e[3] = 1; const l = Math.hypot(...e); for (let i = 0; i < 4; i++) e[i] /= l; const o = [...q]; qmul(o, e, q); };
  return bake('rattle_hit', 0.3, false, (t, P) => { sampleClip(base, t, A); mixPose(A, A, 0, P); const u = Math.sin(Math.PI * Math.min(1, t / 0.3)), d = Math.exp(-t * 7), s = (f, p) => Math.sin(t * f + p) * (1 - Math.exp(-t * 60)) * (t > 0.26 ? (0.3 - t) / 0.04 : 1); P.root[2] -= 0.075 * u; P.root[1] -= 0.015 * u; turn(P, 'spine', -7 * u + 3 * d * s(70, 0), 2.4 * d * s(83, 1), 2.4 * d * s(64, 2)); turn(P, 'spine2', 4 * d * s(76, 3), 3 * d * s(91, 0.5), 4 * d * s(69, 1.4)); turn(P, 'head', 6 * u + 6 * d * s(88, 1.1), 7 * d * s(73, 2.2), 6 * d * s(95, 0.4)); turn(P, 'armL', 4 * d * s(79, 0.2), 0, 5 * d * s(66, 1.9)); turn(P, 'armR', 4 * d * s(84, 1.2), 0, 5 * d * s(71, 0.7)); }, {}, {});
}
function knight(rig, lib, out) {
  for (const k in KNIGHT) { const c = pose2clip(rig, k, KNIGHT[k]); c.own = false; out[k] = c; }
  const id = lib.idle_combat, S = (n, base, T, from, dur, strike) => { if (lib[base] && id) out[n] = settle(n, lib[base], id, from, dur, { strike }, T); };
  if (!id) return; for (const k of ['pole_thrust', 'pole_chop', 'coal_fling', 'mad_a']) { const c = out[k]; out[k] = settle(k, c, id, c.duration - 0.5, c.duration, { strike: c.meta.strike }); }
  S('blade_a', 'combo_a1', [[0, 0], [0.34, 0.14], [0.6, 0.35], [0.72, 0.5], [1.05, 0.83]], 0.95, 1.75, [0.6, 0.72]); S('blade_b', 'combo_a2', [[0, 0.02], [0.34, 0.3], [0.46, 0.5], [0.75, 0.76]], 0.75, 1.5, [0.34, 0.46]);
  S('mace_a', 'shield_combo_a', [[0, 0], [0.42, 0.3], [0.6, 0.44], [0.74, 0.6], [1, 0.83]], 0.9, 1.8, [0.6, 0.74]); S('mace_b', 'combo_a2', [[0, 0.02], [0.45, 0.2], [0.6, 0.31], [0.74, 0.52], [1.05, 0.76]], 1, 1.8, [0.6, 0.74]); S('mace_c', 'heavy', [[0, 0.3], [0.4, 0.66], [0.8, 1.0], [0.96, 1.3], [1.2, 1.5]], 1.25, 2, [0.8, 0.96]);
  S('dit_push', 'shield_push', [[0, 0.3], [0.3, 0.62], [0.45, 0.8], [0.57, 0.98], [0.9, 1.3]], 0.85, 1.35, [0.45, 0.57]); S('mad_b', 'shield_combo_b', [[0, 0], [0.4, 0.24], [0.52, 0.46], [0.9, 0.95]], 0.75, 1.5, [0.4, 0.52]);
  out.rattle_hit = rattleHit(id);
  const run = lib.sprint ?? lib.run, br = out.brace; delete out.brace; out.spear_run = { ...run, name: 'spear_run' };
  { const A = new CPose(), D = new CPose(), C = new CPose(), bend = (P) => { const q = P.q('spine2'), o = [...q]; qmul(o, [0.1, 0, 0, 0.995], q); }; out.spear_charge = bake('spear_charge', 2.3, false, (t, P) => { const u = ease(0.66, 0.8, t); if (u < 1) { sampleClip(br, Math.min(t, 0.8), A); } else A.clear(); if (u > 0) { sampleClip(run, (t - 0.7 + run.duration * 4) % run.duration, D); bend(D); mixPose(A, D, u, C); } else mixPose(A, A, 0, C); const v = ease(1.18, 1.36, t); if (v > 0) { sampleClip(br, 0.3, A); mixPose(C, A, v, D); mixPose(D, D, 0, C); } const w = ease(1.7, 2.3, t); if (w > 0) { sampleClip(id, t, A); mixPose(C, A, w, P); } else mixPose(C, C, 0, P); }, { strike: [0.7, 1.2] }); }
}

// ───────────────────────── the captain (2.40 m; the places are written for 1.80 m)
const fitK = (q, k) => { const w = { ...q, root: q.root.map((x) => x * k) }; for (const s of ['L', 'R', 'FL', 'FR']) if (w[s]) w[s] = w[s].map((x) => x * k); return w; };
const G0 = { root: [0, -0.05, 0], hips: [0, 0, 0], spine: [5, 0, 0], spine2: [4, 0, 0], head: [-4, 0, 0], FL: [0.16, 0.154, 0.14], FR: [-0.18, 0.154, -0.16], toeL: 8, toeR: 30, L: [0.34, 0.98, 0.18], R: [-0.36, 0.92, 0.02] }, G = key(G0);
const BULL = { root: [0, -0.2, -0.06], hips: [22, 0, 0], spine: [12, 0, 0], spine2: [8, 0, 0], neck: [6, 0, 0], head: [4, 0, 0], FL: [0.17, 0.154, 0.34], FR: [-0.2, 0.17, -0.4], toeL: 4, toeR: 40, L: [0.4, 0.86, 0.36], R: [-0.4, 0.8, -0.1] };
const twist = (t, y, o = {}) => G(t, { ...BULL, hips: [22, y * 0.4, 0], spine: [12, y * 0.35, 0], spine2: [8, y * 0.35, 0], neck: [6, -y * 0.4, 0], head: [2, -y * 0.5, 0], ...o });
const GARETH = {
  // he lowers the horns and draws the axe over the stones twice: 0.18-0.42 and 0.62-0.86; at 1.10 he runs
  charge_scrape: { dur: 1.1, keys: [G(0), twist(0.18, 26, { root: [0, -0.12, 0] }), twist(0.42, -34, { root: [0, -0.17, -0.08], FR: [-0.2, 0.154, -0.34] }), twist(0.62, 26, { root: [0, -0.19, 0], FR: [-0.2, 0.2, -0.26] }), twist(0.86, -34, { root: [0, -0.23, -0.12] }), twist(1.1, -6, { root: [0, -0.23, 0.06], hips: [32, -4, 0] })] },
  // past the lane: he brakes on both heels, straightens, the axe comes up
  charge_stop: { dur: 1.2, keys: [twist(0, -6, { root: [0, -0.22, 0], hips: [26, -4, 0], FL: [0.17, 0.2, 0.42], FR: [-0.2, 0.2, -0.3] }), twist(0.18, 20, { root: [0, -0.26, -0.16], hips: [-4, 10, 0], spine: [6, 6, 0], spine2: [4, 6, 0], FL: [0.18, 0.154, 0.44], FR: [-0.2, 0.154, 0.02], L: [0.5, 1.12, 0.24] }), twist(0.42, 14, { root: [0, -0.22, -0.08], hips: [8, 6, 0], FL: [0.18, 0.154, 0.36], FR: [-0.2, 0.154, -0.06], L: [0.46, 0.98, 0.26] }), G(0.8, { root: [0, -0.1, 0] }), G(1.2)] },
};
function captain(rig, lib, out) {
  const k = (rig.maxY - rig.minY) / 1.8, id = lib.idle_combat, P2 = (n, s) => { const c = pose2clip(rig, n, { ...s, keys: s.keys.map((q) => fitK(q, k)) }); c.own = false; return c; };
  if (!id) return; for (const n of ['charge_scrape', 'charge_stop']) out[n] = P2(n, GARETH[n]);
  out.charge_stop = settle('charge_stop', out.charge_stop, id, 0.7, 1.2); const run = lib.head_down_charge; if (run) out.charge_run = { ...run, name: 'charge_run' };
  const S = (n, base, T, from, dur, strike, to = id) => { if (lib[base]) out[n] = settle(n, lib[base], to, from, dur, { strike }, T); };
  S('cap_cut', 'shield_combo_a', [[0, 0], [0.45, 0.28], [0.65, 0.44], [0.81, 0.6], [1.1, 0.83]], 0.95, 1.5, [0.65, 0.81]);
  S('cap_chop', 'axe_chop', [[0, 0], [0.95, 0.9], [1.11, 1.12], [2.05, 1.2], [2.4, 1.5]], 2.05, 2.5, [0.95, 1.11]);
  S('cap_shoulder', 'shield_push', [[0, 0.3], [0.3, 0.62], [0.45, 0.82], [0.59, 1.0], [0.9, 1.3]], 0.8, 1.25, [0.45, 0.59]);
  S('cap_anvil', 'axe_chop', [[0, 0], [1, 0.96], [1.1, 1.12], [1.18, 1.14], [1.36, 0.88], [1.5, 0.98], [1.6, 1.12], [1.8, 1.16], [2.3, 1.5]], 1.8, 2.4, [1, 1.1]);
  const raw = lib.chain_throw; if (raw) { const legs = P2('legs', { ...THROW, dur: 2.2 }), pull = P2('pull', { dur: 0.6, keys: [G(0, { root: [0, -0.11, 0.02], hips: [4, 10, 0], L: [0.2, 1.24, 0.5], FL: [0.2, 0.154, -0.2], FR: [-0.19, 0.154, 0.3], toeL: 30, toeR: 4 }), G(0.6, { root: [0, -0.13, -0.1], hips: [-6, 34, 0], spine: [2, 10, 0], spine2: [2, 10, 0], head: [-2, -30, 0], L: [0.36, 1.1, -0.1], FL: [0.2, 0.154, -0.2], FR: [-0.19, 0.154, 0.3], toeL: 30, toeR: 4 }, true)] }), A = new CPose(), Q = new CPose(), C = new CPose(), D = new CPose(), T = [[0, 0.28], [0.34, 0.86], [0.55, 1.2], [0.8, 1.86], [1.0, 2.3], [1.15, 2.45], [2.6, 2.6]];
    out.cap_chain = bake('cap_chain', 2.2, false, (t, P) => { sampleClip(legs, t, A); sampleClip(raw, warp(T, t), Q); C.clear(); mixPose(A, A, 0, C); trunk(C, Q); const w = ease(1.02, 1.2, t); if (w > 0) { sampleClip(pull, Math.max(0, t - 1.1), D); mixPose(C, D, w, A); mixPose(A, A, 0, C); } const u = 1 - ease(0, 0.3, t), v = Math.max(u, ease(1.75, 2.2, t)); if (v > 0) { sampleClip(id, t, D); mixPose(C, D, v, P); } else mixPose(C, C, 0, P); }, { strike: [0.8, 1.05] }, { hands: [1, 1] }); }
  // the film: he is on one knee, the axe beside him; from 1.5 s on somebody else's hands are at the helm (Actor3D.helm = false at 2.1); then he lifts his face
  if (lib.relieved) { const A = new CPose(), lift = (P, a) => { for (const [b, x] of [['neck', -22], ['head', -34], ['spine2', -8], ['spine1', -4]]) { const q = P.q(b), o = [...q], h = x * a * 0.00873; qmul(o, [Math.sin(h), 0, 0, Math.cos(h)], q); } }; out.bare_face = bake('bare_face', 6, false, (t, P) => { sampleClip(lib.relieved, t % lib.relieved.duration, A); mixPose(A, A, 0, P); lift(P, 0.35 * ease(1.5, 2.2, t) + 0.65 * ease(2.9, 4.4, t)); }, {}, { sit: true }); }
}

// ───────────────────────── Bran under the gate; the captain's helm in his hands (1.88 m; ankle 0.157, shoulder 1.51)
/** a small turn (degrees) of a bone of a pose, about its own axes */
const tilt = (P, k, x, y = 0, z = 0) => { const q = P.q(k), o = [...q], e = [x * 0.00873, y * 0.00873, z * 0.00873, 1], l = Math.hypot(...e); qmul(o, e.map((v) => v / l), q); };
const GT0 = { root: [0, -0.17, -0.04], hips: [16, 0, 0], spine: [12, 0, 0], spine1: [4, 0, 0], spine2: [4, 0, 0], neck: [10, 0, 0], head: [16, 0, 0], FL: [0.27, 0.157, 0.2], FR: [-0.28, 0.157, -0.24], toeL: 14, toeR: 34, L: [0.33, 1.83, 0.3], R: [-0.33, 1.83, 0.28], poleL: [1, -0.35, 0.1], poleR: [-1, -0.35, 0.1], aimL: [[0.35, 0.25, 0.9], [-0.1, 1, -0.2]], aimR: [[-0.35, 0.25, 0.9], [0.1, 1, -0.2]] }, GT = key(GT0);
const BR0 = { root: [0, -0.03, 0], FL: [0.13, 0.157, 0.06], FR: [-0.14, 0.157, -0.05], toeL: 10, toeR: 14, L: [0.33, 0.96, 0.08], R: [-0.34, 0.96, 0.1] }, BR = key(BR0);
const palms = (y, z, x = 0.17) => ({ L: [x, y, z], R: [-x, y, z], aimL: [[-0.15, 0.35, 0.95], [-1, 0, -0.1]], aimR: [[0.15, 0.35, 0.95], [1, 0, -0.1]], poleL: [0.7, -0.8, -0.3], poleR: [-0.7, -0.8, -0.3] });
const BRAN2 = {
  hold_gate: { dur: 2, loop: true, hands: [0.5, 0.5], keys: [GT(0), GT(0.7, { root: [0.012, -0.19, -0.03], hips: [18, 0, 1], head: [20, 3, 0] }), GT(1.4, { root: [-0.01, -0.178, -0.045], hips: [15, 0, -1], neck: [6, 0, 0], head: [12, -4, 0] }), GT(2)] },
  // one last push, he goes back from under the edge as it comes down on the stone, stands up, lets the arms fall
  gate_out: { dur: 2.4, hands: [0.45, 0.45], keys: [GT(0), GT(0.3, { root: [0, -0.23, -0.02], hips: [20, 0, 0] }), GT(0.6, { root: [0, -0.1, -0.08], hips: [8, 0, 0], neck: [-6, 0, 0], head: [-10, 0, 0], L: [0.33, 1.9, 0.32], R: [-0.33, 1.9, 0.3] }), GT(0.85, { root: [0, -0.16, -0.24], hips: [18, 0, 0], neck: [0, 0, 0], head: [2, 0, 0], FL: [0.26, 0.22, 0.02], FR: [-0.28, 0.157, -0.34], L: [0.33, 1.56, 0.3], R: [-0.33, 1.56, 0.28] }), GT(1.15, { root: [0, -0.2, -0.34], hips: [26, 0, 0], neck: [4, 0, 0], head: [8, 0, 0], FL: [0.24, 0.157, -0.14], FR: [-0.27, 0.157, -0.4], L: [0.32, 1.06, 0.24], R: [-0.32, 1.06, 0.22], aimL: [[0.1, -0.2, 1], [0, -1, 0]], aimR: [[-0.1, -0.2, 1], [0, -1, 0]] }), ...[[1.6, -12, 0.94], [2.4, 0, 0.96]].map(([t, h, y]) => BR(t, { root: [0, -0.03, -0.24], hips: [t < 2 ? 4 : 0, 0, 0], neck: [h * 0.5, 0, 0], head: [h, 0, 0], FL: [0.15, 0.157, -0.16], FR: [-0.17, 0.157, -0.32], L: [0.33, y, -0.14], R: [-0.34, y, -0.12] }))] },
  // the captain kneels before him (0.75 m from hip to hip): both hands at the helm at 1.2, off at 2.1, before his breast from 3.0 on
  lift_helm: { dur: 3.4, hands: [0.45, 0.45], keys: [BR(0), BR(0.8, { root: [0, -0.05, 0.03], hips: [6, 0, 0], neck: [6, 0, 0], head: [8, 0, 0], ...palms(1.5, 0.38, 0.25) }), BR(1.2, { root: [0, -0.06, 0.04], hips: [8, 0, 0], neck: [8, 0, 0], head: [10, 0, 0], ...palms(1.5, 0.42) }, true), BR(1.5, { root: [0, -0.065, 0.04], hips: [8, 0, 0], neck: [8, 0, 0], head: [10, 0, 0], ...palms(1.52, 0.42) }), BR(2.1, { root: [0, -0.03, 0.02], hips: [2, 0, 0], neck: [6, 0, 0], head: [6, 0, 0], ...palms(1.8, 0.4) }), BR(3.0, { hips: [2, 0, 0], neck: [12, 0, 0], head: [16, 0, 0], ...palms(1.2, 0.3) }), BR(3.4, { hips: [2, 0, 0], neck: [12, 0, 0], head: [17, 0, 0], ...palms(1.19, 0.3) }, true)] },
  helm_held: { dur: 4, loop: true, hands: [0.45, 0.45], keys: [0, 1.9, 4].map((t, i) => BR(t, { hips: [2, 0, 0], spine2: [i === 1 ? -2 : 0, 0, 0], neck: [12, 0, 0], head: [i === 1 ? 15 : 17, 0, 0], ...palms(i === 1 ? 1.2 : 1.19, 0.3) })) },
};
function bran(rig, lib, out) {
  for (const k in BRAN2) { const c = pose2clip(rig, k, BRAN2[k]); c.own = false; c.sit = true; out[k] = c; }
  const A = new CPose(), g = out.hold_gate, TAU = Math.PI * 2; out.hold_gate = bake('hold_gate', 2, true, (t, P) => { sampleClip(g, t, A); mixPose(A, A, 0, P); const s = (n, p) => Math.sin(TAU * n * t / 2 + p), b = 0.6 + 0.4 * s(1, 0.4); P.root[1] += 0.0035 * b * s(17, 0) + 0.002 * s(23, 1); P.root[0] += 0.002 * b * s(19, 2); tilt(P, 'spine', 0.35 * b * s(18, 0.5), 0, 0.3 * b * s(21, 1)); tilt(P, 'head', 0.7 * b * s(20, 1.7), 0.5 * b * s(16, 0.2), 0); tilt(P, 'forearmL', 0.8 * b * s(19, 0.8), 0, 0.6 * b * s(22, 2)); tilt(P, 'forearmR', 0.8 * b * s(17, 2.1), 0, 0.6 * b * s(21, 0.3)); }, {}, { hands: g.hands, sit: true });
}
// ───────────────────────── the first Hadwin laughs (laid over his way of standing: whatever his arms hold stays there)
const chuckle = (P, a, s) => { tilt(P, 'spine1', -1.2 * a + 1.6 * a * s); tilt(P, 'spine2', -1 * a + 2 * a * s); tilt(P, 'shoulderL', 0, 0, 3.4 * a * s); tilt(P, 'shoulderR', 0, 0, -3.4 * a * s); tilt(P, 'neck', 1.4 * a * s); tilt(P, 'head', 1.6 * a * s, 0, 1.2 * a * s); P.root[1] -= 0.006 * a * (s * 0.5 + 0.5); };
function hadwin(rig, lib, out) {
  const id = lib.idle, A = new CPose(); if (!id) return; const hands = id.hands;
  // 0-0.5 he looks down, 0.5-1.5 not a breath, 1.5-1.8 a first jerk, then the head goes back: until 3.5 he laughs aloud, 4.2 he wipes nothing away: he shakes his head and looks up
  out.laugh = bake('laugh', 4.4, false, (t, P) => {
    sampleClip(id, t < 0.5 ? t : t < 1.5 ? 0.5 + (t - 0.5) * 0.12 : t - 0.88, A); mixPose(A, A, 0, P); const down = ease(0, 0.5, t) * (1 - ease(1.72, 2.12, t)) + 0.35 * ease(3.7, 4.2, t), back = ease(1.75, 2.2, t) * (1 - ease(3.2, 3.9, t)), a = 0.45 * ease(1.5, 1.6, t) * (1 - ease(1.72, 1.9, t)) + (0.7 + 0.5 * Math.sin((t - 1.9) * 1.6)) * ease(1.9, 2.15, t) * (1 - 0.6 * ease(3.3, 4.4, t));
    tilt(P, 'neck', 13 * down - 15 * back); tilt(P, 'head', 20 * down - 24 * back, 0, 3 * back); tilt(P, 'spine2', 4 * down - 8 * back); tilt(P, 'spine1', 2 * down - 5 * back); tilt(P, 'hips', -3 * back); P.root[1] -= 0.012 * back; chuckle(P, a, Math.sin(Math.PI * 2 * 4.6 * (t - 1.5) + 0.5 * Math.sin(t * 5)));
  }, {}, { hands });
  // and it ebbs: play it with `speed` 1 and let go; two bursts of three, the second smaller
  out.laugh_on = bake('laugh_on', 3.6, true, (t, P) => { sampleClip(id, (t / 3.6) * id.duration, A); mixPose(A, A, 0, P); const e = (a, b, k) => k * Math.sin(Math.PI * Math.max(0, Math.min(1, (t - a) / (b - a)))), a = e(0.2, 1.2, 0.62) + e(1.9, 2.7, 0.34); tilt(P, 'neck', 4 + 3 * a); tilt(P, 'head', 6 + 3 * Math.sin(Math.PI * 2 * t / 3.6), 4 * Math.sin(Math.PI * 2 * t / 3.6 + 1), 0); chuckle(P, a, Math.sin(Math.PI * 2 * 4.4444 * t)); }, {}, { hands });
}
// ───────────────────────── the hunter at the taut line (1.88 m or what he is: fitted): the heels before him, all his weight behind them; two small steps a round, 0.62 m
function hunter(rig, lib, out) {
  const k = (rig.maxY - rig.minY) / 1.8, ank = 0.152, fist = (dz, dy) => pole([-0.02, 1.13 + dy, 0.12 + dz], [0.02, 0.1, 1], -0.12, [0, -0.85, 0.1]);
  // where a heel is: it goes back under him with the floor, then he sets it before him again
  const heel = (u, z0) => { u -= Math.floor(u); return u < 0.72 ? { z: z0 + 0.22 - 0.4464 * (u / 0.72), y: ank } : { z: z0 - 0.2264 + 0.4464 * ease(0.72, 1, u), y: ank + 0.06 * Math.sin(Math.PI * (u - 0.72) / 0.28) }; };
  const keys = []; for (let i = 0; i <= 12; i++) { const u = i / 12, a = heel(u, 0.42), b = heel(u + 0.5, 0.3), jerk = Math.max(0, Math.sin(Math.PI * 4 * u)), y = Math.sin(Math.PI * 2 * u); keys.push({ t: u * 1.2, root: [0.015 * y, -0.27 - 0.018 * jerk, -0.2 + 0.035 * jerk], hips: [-24 + 4 * jerk, 5 * y, 2 * y], spine: [-3 + 2 * jerk, 2 * y, 0], spine2: [2 + 3 * jerk, 2 * y, 0], neck: [10, -4 * y, 0], head: [13 - 3 * jerk, -5 * y, 0], FL: [0.15, a.y, a.z], FR: [-0.16, b.y, b.z], toeL: 10, toeR: 14, kneeL: [0.15, 1, 0.7], kneeR: [-0.15, 1, 0.7], ...fist(0.03 * jerk, 0.02 * jerk), poleL: [1, -0.8, 0], poleR: [-1, -0.8, 0] }); }
  const c = pose2clip(rig, 'hauled_line', { dur: 1.2, loop: true, hands: [1, 1], keys: keys.map((q) => fitK(q, k)) }); c.own = false; c.sit = true; out.hauled_line = c;
}

/** laid over what oathClips() has made (oathclips.js): { name: clip } */
export function moreClips(id, rig, lib, out) {
  if (id === 'chain_smith') smith(rig, lib, out); else if (id === 'ember_knight') knight(rig, lib, out); else if (id === 'gareth') captain(rig, lib, out); else if (id === 'bran') bran(rig, lib, out); else if (id === 'hadwin1') hadwin(rig, lib, out); else if (id === 'kael') hunter(rig, lib, out); else return out;
  const P = new CPose(); P.clear(); applyPose(rig, P); return out;
}
/** the bodies that have some here */
export const MORE = { chain_smith: 1, ember_knight: 1, gareth: 1, bran: 1, hadwin1: 1, kael: 1 };
