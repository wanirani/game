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

/** laid over what oathClips() has made (oathclips.js): { name: clip } */
export function moreClips(id, rig, lib, out) {
  if (id === 'chain_smith') smith(rig, lib, out); else return out;
  const P = new CPose(); P.clear(); applyPose(rig, P); return out;
}
/** the bodies that have some here */
export const MORE = { chain_smith: 1 };
