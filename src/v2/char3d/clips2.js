// CAST-A (piece 2): the motions that belong to ONE body. docs/v2/ANIM_LIBRARY.md 12
//   1. motions inside a model's own file that carry `extras` { loop, strike } (tools/v2/cast2_build.mjs)
//   2. motions written by hand below: a few key poses, the hands given as PLACES (metres, model space, x + = her left, z + = forward) and solved to the arms here, once, when the model is loaded
// bodyClips() lays them over the shared library for that body alone: a name of the library (cast_channel, walk, idle_combat ...) may be taken by a body of its own.
// Chapter 1's bodies have neither: they get nothing and stay as they are.
import { clipFromAnim, qmul, qconj, qnorm, CPose, applyPose } from './skel.js';
import { worldQuat } from './body.js';

const UP = ['spine', 'spine1', 'spine2', 'neck', 'head', 'shoulderL', 'armL', 'forearmL', 'handL', 'shoulderR', 'armR', 'forearmR', 'handR'];
const rot = (q, v) => { const [x, y, z] = v, a = 2 * (q[1] * z - q[2] * y), b = 2 * (q[2] * x - q[0] * z), c = 2 * (q[0] * y - q[1] * x); return [x + q[3] * a + q[1] * c - q[2] * b, y + q[3] * b + q[2] * a - q[0] * c, z + q[3] * c + q[0] * b - q[1] * a]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(a[0], a[1], a[2]), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** the shortest turn from direction a to direction b */
const between = (a, b) => { const u = unit(a), v = unit(b), d = dot(u, v); if (d < -0.9999) return [0, 1, 0, 0]; return qnorm([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0], 1 + d]); };
const accOf = (rig, j) => { const w = worldQuat(rig, j, [0, 0, 0, 1]); return qnorm(qmul(w, qconj(rig.restWR.subarray(j * 4, j * 4 + 4)))); };
const at = (rig, k) => { const o = rig.key.get(k) * 16; return [rig.world[o + 12], rig.world[o + 13], rig.world[o + 14]]; };

/** one key pose -> { bone: quaternion }, root */
function solve(rig, rest, key, P) {
  P.clear(); const seen = {};
  for (const k in key) { const v = key[k]; if (k === 'root') { P.root[0] = v[0]; P.root[1] = v[1]; P.root[2] = v[2]; } else if (Array.isArray(v) && rig.key.has(k)) { P.e(k, v[0], v[1], v[2]); seen[k] = 1; } }
  applyPose(rig, P);
  for (const s of ['L', 'R']) {
    const T = key[s]; if (!T) continue; const m = s === 'L' ? 1 : -1, A = rig.key.get('arm' + s), S = at(rig, 'arm' + s), l1 = len(sub(rest['forearm' + s], rest['arm' + s])), l2 = len(sub(rest['hand' + s], rest['forearm' + s]));
    let d = sub(T, S); const D = Math.max(Math.abs(l1 - l2) + 0.02, Math.min(l1 + l2 - 0.004, len(d))); d = unit(d);
    const pole = key['pole' + s] ?? [0.75 * m, -0.9, -0.45], pd = dot(pole, d), n = unit([pole[0] - d[0] * pd, pole[1] - d[1] * pd, pole[2] - d[2] * pd]), a = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const E = [d[0] * a + n[0] * h, d[1] * a + n[1] * h, d[2] * a + n[2] * h], F = [d[0] * D - E[0], d[1] * D - E[1], d[2] * D - E[2]];
    const ap = accOf(rig, rig.parent[A]), qa = between(sub(rest['forearm' + s], rest['arm' + s]), rot(qconj(ap), E)), aa = qmul(ap, qa), qf = between(sub(rest['hand' + s], rest['forearm' + s]), rot(qconj(aa), F));
    const o = P.q('arm' + s), f = P.q('forearm' + s); for (let c = 0; c < 4; c++) { o[c] = qa[c]; f[c] = qf[c]; } seen['arm' + s] = seen['forearm' + s] = 1;
  }
  const out = {}; for (const k in seen) out[k] = [...P.rot.get(k)]; return { q: out, root: [...P.root] };
}
/** key poses -> a clip like those of the library (30 poses a second, eased through the keys; a key with `stop` is reached and held) */
export function pose2clip(rig, name, spec) {
  const P = new CPose(), rest = {}; P.clear(); applyPose(rig, P); for (const k of rig.key.keys()) rest[k] = at(rig, k);
  const keys = spec.keys, K = keys.map((k) => solve(rig, rest, k, P)), T = keys.map((k) => k.t), n = Math.round(spec.dur * 30) + 1, bones = [...new Set(K.flatMap((k) => Object.keys(k.q)))], m = K.length; P.clear(); applyPose(rig, P);
  const V = bones.map((b) => { let p = [0, 0, 0, 1]; return K.map((k) => { const q = k.q[b] ? [...k.q[b]] : [0, 0, 0, 1]; if (p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3] < 0) for (let c = 0; c < 4; c++) q[c] = -q[c]; p = q; return q; }); }), R = K.map((k) => k.root);
  const times = new Float32Array(n), rots = bones.map(() => new Float32Array(n * 4)), pos = new Float32Array(n * 3);
  const lay = (A, i, u, h, o, off, w) => { for (let c = 0; c < w; c++) { const a = A[i][c], b = A[i + 1][c], sg = (j) => (keys[j].stop ? 0 : j === 0 || j === m - 1 ? (spec.loop ? (A[1][c] - A[m - 2][c]) / (T[1] - T[0] + T[m - 1] - T[m - 2]) : 0) : (A[j + 1][c] - A[j - 1][c]) / (T[j + 1] - T[j - 1])), u2 = u * u, u3 = u2 * u; o[off + c] = a * (2 * u3 - 3 * u2 + 1) + b * (3 * u2 - 2 * u3) + (sg(i) * (u3 - 2 * u2 + u) + sg(i + 1) * (u3 - u2)) * h; } };
  for (let f = 0; f < n; f++) {
    const t = (f / (n - 1)) * spec.dur; times[f] = t; let i = 0; while (i < m - 2 && t > T[i + 1]) i++; const h = T[i + 1] - T[i], u = Math.max(0, Math.min(1, (t - T[i]) / h));
    bones.forEach((b, k) => { const o = rots[k], j = f * 4; lay(V[k], i, u, h, o, j, 4); const l = Math.hypot(o[j], o[j + 1], o[j + 2], o[j + 3]) || 1; for (let c = 0; c < 4; c++) o[j + c] /= l; }); lay(R, i, u, h, pos, f * 3, 3);
  }
  return { name, duration: spec.dur, loop: !!spec.loop, tracks: bones.map((key, k) => ({ key, times, rot: rots[k], step: false })), root: { times, pos, travel: [0, 0] }, source: 'hand', own: true, meta: { strike: spec.strike }, events: [] };
}
/** legs and hips of a library clip under an upper body of her own: the doll's walk */
function under(rig, name, base, spec) {
  if (!base || !base.tracks) return null; const k = base.duration / spec.dur, c = pose2clip(rig, name, { ...spec, dur: base.duration, keys: spec.keys.map((q) => ({ ...q, t: q.t * k })) });
  const tracks = [...base.tracks.filter((t) => !UP.includes(t.key)), ...c.tracks.filter((t) => UP.includes(t.key))];
  return { ...base, name, tracks, own: false, source: 'hand' };
}

// ───────────────────────── the poses ─────────────────────────
// Elsebeth (1.72 m, shoulders at 1.40): the whip in the right hand, the cup in the left. She is never in a hurry. Her legs are pinned (the gown hangs from the hips), so a bow sinks into the gown.
const B0 = { spine: [-1, 0, 0], spine2: [-2, -3, 0], neck: [-2, 0, 0], head: [-5, 4, 3], L: [0.2, 1.23, 0.31], R: [-0.4, 1.09, 0.13], handR: [-10, 0, 0], handL: [0, 0, 0], root: [0, 0, 0] };
const B = (t, o = {}, stop = false) => ({ ...B0, ...o, t, stop });
const LOW = { root: [0, -0.4, -0.03], spine: [16, 0, 0], spine1: [8, 0, 0], spine2: [10, 0, 0], neck: [12, 0, 0], head: [18, 0, 4], L: [0.17, 0.62, 0.36], R: [-0.19, 0.6, 0.34], handL: [20, 0, 0], handR: [20, 0, 0] };
const BRIDE = {
  float_idle: { dur: 5, loop: true, keys: [B(0), B(1.3, { root: [0.004, 0.012, 0], head: [-6, 0, 1], spine2: [-3, -1, 0], L: [0.2, 1.255, 0.31], R: [-0.41, 1.1, 0.11] }), B(2.6, { root: [0, 0.002, 0.003], head: [-4, -5, -3], spine2: [-1, 3, 0], L: [0.21, 1.24, 0.3], R: [-0.4, 1.085, 0.13] }), B(3.8, { root: [-0.004, 0.013, 0], head: [-6, 0, 0], L: [0.2, 1.25, 0.32], R: [-0.4, 1.1, 0.15] }), B(5)] },
  bride_lash: { dur: 1.35, strike: [0.5, 0.66], keys: [B(0), B(0.3, { spine: [-3, -14, 0], spine2: [-4, -18, 0], head: [-2, 26, 0], R: [-0.36, 1.7, -0.06], poleR: [-1, 0.1, -0.5], handR: [-30, 0, 0], L: [0.26, 1.2, 0.28] }), B(0.5, { spine: [-5, -18, 0], spine2: [-6, -22, 0], head: [-2, 32, 0], R: [-0.3, 1.76, -0.14], poleR: [-1, 0.1, -0.5], handR: [-45, 0, 0], L: [0.3, 1.2, 0.24] }), B(0.6, { spine: [6, 8, 0], spine2: [5, 10, 0], head: [0, -10, 0], R: [-0.14, 1.52, 0.43], poleR: [-1, -0.3, 0], handR: [10, 0, 0], L: [0.36, 1.15, 0.12] }), B(0.7, { spine: [9, 16, 0], spine2: [8, 18, 0], head: [-6, -24, 0], R: [0.06, 1.16, 0.42], handR: [24, 0, 0], L: [0.38, 1.12, 0.04] }), B(0.95, { spine: [6, 12, 0], spine2: [4, 12, 0], head: [-6, -18, 0], R: [0.02, 1.06, 0.38], L: [0.34, 1.16, 0.14] }), B(1.35)] },
  bride_cup: { dur: 1.6, strike: [0.72, 0.95], keys: [B(0), B(0.35, { L: [0.18, 1.34, 0.34], head: [-3, 10, 0], spine2: [0, 6, 0] }), B(0.7, { L: [0.17, 1.76, 0.2], poleL: [1, -0.2, 0.2], R: [-0.46, 1.2, 0.02], spine: [-5, 4, 0], spine2: [-8, 6, 0], neck: [-6, 0, 0], head: [-14, 8, 0], root: [0, 0.02, 0] }), B(0.95, { L: [0.16, 1.8, 0.16], poleL: [1, -0.2, 0.2], R: [-0.48, 1.26, 0], spine: [-6, 4, 0], spine2: [-9, 6, 0], neck: [-6, 0, 0], head: [-16, 8, 0], root: [0, 0.025, 0] }), B(1.6)] },
  bride_waltz: { dur: 1.3, strike: [0.3, 0.98], keys: [B(0, { hips: [0, 0, 0] }), B(0.2, { hips: [0, -22, 0], L: [0.46, 1.42, 0.16], R: [-0.24, 1.32, 0.38], head: [-6, 18, 4], root: [0, -0.02, 0] }), B(0.42, { hips: [0, 70, 5], L: [0.54, 1.46, 0.06], R: [-0.26, 1.4, 0.36], head: [-8, 24, 6], root: [0, 0.02, 0] }), B(0.6, { hips: [0, 165, 6], L: [0.55, 1.48, 0.04], R: [-0.28, 1.4, 0.34], head: [-8, 24, 6], root: [0, 0.03, 0] }), B(0.78, { hips: [0, 262, 5], L: [0.54, 1.46, 0.06], R: [-0.28, 1.36, 0.34], head: [-8, 20, 6], root: [0, 0.02, 0] }), B(1, { hips: [0, 350, 0], L: [0.44, 1.38, 0.18], R: [-0.36, 1.22, 0.26], head: [-6, 6, 3] }), B(1.3, { hips: [0, 360, 0] })] },
  bride_curtsey: { dur: 1.5, strike: [0.4, 0.95], keys: [B(0), B(0.4, { root: [0, -0.17, -0.02], spine: [14, 0, 0], spine2: [10, 0, 0], neck: [6, 0, 0], head: [12, 0, 4], L: [0.44, 0.9, 0.16], R: [-0.44, 0.88, 0.14], handL: [0, 0, 0] }, true), B(0.95, { root: [0, -0.18, -0.02], spine: [15, 0, 0], spine2: [10, 0, 0], neck: [6, 0, 0], head: [13, 0, 4], L: [0.44, 0.89, 0.16], R: [-0.44, 0.87, 0.14] }, true), B(1.5)] },
  bride_drain: { dur: 2.3, strike: [1.5, 1.72], keys: [B(0), B(0.5, { L: [0.52, 1.44, 0.14], R: [-0.52, 1.44, 0.14], spine2: [-6, 0, 0], neck: [-6, 0, 0], head: [-12, 0, 0], root: [0, 0.02, 0] }), B(1.45, { L: [0.53, 1.54, 0.08], R: [-0.53, 1.54, 0.08], spine: [-5, 0, 0], spine2: [-9, 0, 0], neck: [-8, 0, 0], head: [-18, 0, 0], root: [0, 0.035, 0] }), B(1.6, { L: [0.2, 1.34, 0.36], R: [-0.2, 1.34, 0.36], spine: [8, 0, 0], spine2: [6, 0, 0], head: [2, 0, 0], root: [0, -0.02, 0] }), B(1.75, { L: [0.13, 1.28, 0.26], R: [-0.13, 1.26, 0.26], spine: [12, 0, 0], spine2: [8, 0, 0], neck: [4, 0, 0], head: [10, 0, 0], root: [0, -0.05, 0] }), B(2.3)] },
  bride_bind: { dur: 1.9, strike: [1, 1.25], keys: [B(0), B(0.5, { L: [0.18, 1.5, 0.36], head: [-6, 8, 0], poleL: [1, -0.4, 0] }), B(0.95, { L: [0.14, 1.5, 0.4], handL: [0, 0, 60], poleL: [1, 0, 0], head: [0, 8, 0], R: [-0.44, 1.16, 0.04] }), B(1.2, { L: [0.14, 1.46, 0.4], handL: [0, 0, 150], poleL: [1, 0.3, 0], head: [6, 8, 0], spine: [4, 0, 0], R: [-0.46, 1.2, 0] }, true), B(1.5, { L: [0.14, 1.45, 0.4], handL: [0, 0, 150], poleL: [1, 0.3, 0], head: [6, 8, 0], spine: [4, 0, 0], R: [-0.46, 1.2, 0] }, true), B(1.9)] },
  bride_kneel: { dur: 1.7, keys: [B(0), B(0.45, { root: [0, -0.1, 0], spine: [4, 6, 0], spine2: [8, 8, 0], head: [12, 6, 0], L: [0.24, 1.1, 0.3], R: [-0.3, 1.0, 0.22] }), B(1.15, LOW), B(1.7, { ...LOW, root: [0, -0.415, -0.03] }, true)] },
  // all four glasses are lit: her borrowed years leave her. Both hands to the face, she bends over them, then looks up (D.ageT 1.2 s; the body is changed at its start)
  bride_age: { dur: 1.25, keys: [B(0), B(0.28, { L: [0.075, 1.5, 0.2], R: [-0.075, 1.5, 0.2], poleL: [1, -0.8, 0.2], poleR: [-1, -0.8, 0.2], spine: [10, 0, 0], spine2: [12, 0, 0], neck: [12, 0, 0], head: [16, 0, 0], root: [0, -0.05, 0] }), B(0.8, { L: [0.08, 1.46, 0.22], R: [-0.08, 1.46, 0.22], poleL: [1, -0.8, 0.2], poleR: [-1, -0.8, 0.2], spine: [13, 4, 0], spine2: [14, 0, 0], neck: [12, 0, 0], head: [18, -6, 0], root: [0, -0.07, 0] }, true), B(1.25)] },
  bride_rise: { dur: 1.5, keys: [B(0, LOW, true), B(0.6, { root: [0, -0.24, 0], spine: [12, 0, 0], spine2: [6, 0, 0], neck: [4, 0, 0], head: [2, 0, 0], L: [0.26, 0.92, 0.32], R: [-0.32, 0.86, 0.26] }), B(1.5)] },
};
// The dead of the convent (1.64 m, shoulders at 1.33): head bowed, hands one in the other. The veil is lifted with both hands, then she reaches.
const N0 = { spine: [4, 0, 0], spine2: [5, 0, 0], neck: [8, 0, 0], head: [13, 0, 0], L: [0.045, 1.03, 0.25], R: [-0.035, 1.0, 0.27], handL: [0, -30, 0], handR: [0, 30, 0], root: [0, 0, 0] };
const N = (t, o = {}, stop = false) => ({ ...N0, ...o, t, stop });
const DEAD = {
  float_idle: { dur: 4.4, loop: true, keys: [N(0), N(1.1, { root: [0.004, 0.022, 0], head: [15, 3, 1], L: [0.045, 1.045, 0.25], R: [-0.035, 1.015, 0.27] }), N(2.2, { root: [0, 0.006, 0.004], head: [12, 0, 2], spine2: [6, 2, 0] }), N(3.3, { root: [-0.004, 0.026, 0], head: [14, -4, -1], L: [0.045, 1.05, 0.245], R: [-0.035, 1.02, 0.265] }), N(4.4)] },
  cast_channel: { dur: 2.1, strike: [1.02, 1.3], keys: [N(0), N(0.4, { L: [0.15, 1.38, 0.17], R: [-0.15, 1.38, 0.17], head: [18, 0, 0] }), N(0.95, { L: [0.27, 1.62, 0.12], R: [-0.27, 1.62, 0.12], poleL: [1, -0.4, -0.2], poleR: [-1, -0.4, -0.2], head: [-6, 0, 0], neck: [-2, 0, 0], spine2: [-4, 0, 0], root: [0, 0.03, 0] }), N(1.12, { L: [0.17, 1.44, 0.4], R: [-0.17, 1.44, 0.4], head: [-14, 0, 0], neck: [-6, 0, 0], spine: [12, 0, 0], spine2: [8, 0, 0], root: [0, 0, 0.03] }), N(1.35, { L: [0.2, 1.36, 0.4], R: [-0.2, 1.38, 0.4], head: [-10, 0, 0], spine: [12, 0, 0], spine2: [8, 0, 0], root: [0, -0.01, 0.03] }), N(2.1)] },
  fold_hands: { dur: 1.2, keys: [N(0, { L: [0.26, 1.02, 0.14], R: [-0.26, 1.02, 0.14], head: [4, 0, 0], handL: [0, 0, 0], handR: [0, 0, 0] }), N(0.65, { L: [0.035, 1.2, 0.22], R: [-0.035, 1.2, 0.22], head: [20, 0, 0], neck: [12, 0, 0], handL: [-40, -10, 0], handR: [-40, 10, 0] }, true), N(1.2, { L: [0.035, 1.21, 0.22], R: [-0.035, 1.21, 0.22], head: [24, 0, 0], neck: [12, 0, 0], handL: [-40, -10, 0], handR: [-40, 10, 0] }, true)] },
};
// The bride's maid (1.62 m, shoulders at 1.28): a doll that was wound up. The trunk never bends, the arms and the head go from place to place and stop dead.
const M0 = { spine: [-1, 0, 0], spine2: [-1, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], L: [0.2, 1.05, 0.28], R: [-0.2, 1.05, 0.28] };
const M = (t, o = {}) => ({ ...M0, ...o, t, stop: true });
const A1 = { L: [0.22, 1.16, 0.3], R: [-0.24, 0.98, 0.2] }, A2 = { L: [0.24, 0.98, 0.2], R: [-0.22, 1.16, 0.3] };
const MAID = {
  idle_combat: { dur: 4, loop: true, keys: [M(0), M(0.9), M(1, { head: [0, 24, 0] }), M(1.7, { head: [0, 24, 0] }), M(1.78, { head: [0, 24, 10] }), M(2.4, { head: [0, 24, 10] }), M(2.52, { head: [0, -8, 0], L: [0.2, 1.14, 0.3] }), M(3.3, { head: [0, -8, 0], L: [0.2, 1.14, 0.3] }), M(3.42), M(4)] },
  walk: { base: 'walk', dur: 1, keys: [M(0, A1), M(0.3, A1), M(0.5, { ...A2, head: [0, 0, 4] }), M(0.8, { ...A2, head: [0, 0, 4] }), M(1, A1)] },
  // her two blows: the legs stand like a doll's (rest pose; the rules slide her, body.js steps), the arm goes from place to place, the mirror never leaves him. Times: FAN and GLASS cut 0.28-0.46 (play/enemies.js)
  atk2_fore: { dur: 0.95, strike: [0.28, 0.46], keys: [M(0), M(0.1, { spine: [-2, -26, 0], spine2: [0, -26, 0], head: [0, 50, 0], R: [-0.6, 1.3, -0.12], poleR: [-0.4, -1, -0.4], handR: [0, 0, 0], L: [0.22, 1.02, 0.24] }), M(0.28, { spine: [-3, -30, 0], spine2: [0, -28, 0], head: [0, 54, 8], R: [-0.58, 1.32, -0.2], poleR: [-0.4, -1, -0.4], L: [0.22, 1.02, 0.24] }), M(0.46, { spine: [6, 30, 0], spine2: [0, 28, 0], head: [-4, -52, 0], R: [0.3, 1.2, 0.5], poleR: [-0.6, -1, 0.2], L: [0.3, 0.98, -0.1] }), M(0.72, { spine: [6, 30, 0], spine2: [0, 28, 0], head: [-4, -52, 0], R: [0.3, 1.19, 0.5], poleR: [-0.6, -1, 0.2], L: [0.3, 0.98, -0.1] }), M(0.95)] },
  stab: { dur: 0.95, strike: [0.36, 0.47], keys: [M(0), M(0.1, { spine: [2, -22, 0], spine2: [0, -20, 0], head: [-2, 40, 0], R: [-0.34, 0.92, -0.34], poleR: [-0.6, 0.6, -1], L: [0.2, 1.2, 0.42] }), M(0.36, { spine: [4, -26, 0], spine2: [0, -24, 0], head: [-4, 48, -8], R: [-0.34, 0.9, -0.38], poleR: [-0.6, 0.6, -1], L: [0.18, 1.2, 0.44] }), M(0.45, { spine: [16, 20, 0], spine2: [2, 18, 0], head: [-18, -36, 0], R: [-0.04, 1.14, 0.66], poleR: [-0.6, -1, 0.1], L: [0.32, 1.0, -0.14] }), M(0.74, { spine: [16, 20, 0], spine2: [2, 18, 0], head: [-18, -36, 0], R: [-0.04, 1.13, 0.66], poleR: [-0.6, -1, 0.1], L: [0.32, 1.0, -0.14] }), M(0.95)] },
};
// Camilla at the high window: one pose and a breath, nothing else. Weight even, chin up a little, one hand over the other low in front of the coat.
const C0 = { spine: [-2, 0, 0], spine2: [-2, 0, 0], neck: [-2, 0, 0], head: [3, 0, 0], L: [0.05, 0.93, 0.24], R: [-0.05, 0.95, 0.25], handL: [0, -20, 0], handR: [0, 20, 0], root: [0, 0, 0] };
const C = (t, o = {}) => ({ ...C0, ...o, t });
const STILL = { idle: { dur: 6.4, loop: true, keys: [C(0), C(2.6, { spine2: [-3.4, 0, 0], head: [4.2, 0, 0], L: [0.05, 0.936, 0.243], R: [-0.05, 0.956, 0.253] }), C(6.4)] } };
const TABLE = { camilla: STILL, elsebeth: BRIDE, elsebeth_old: BRIDE, ghost_nun: DEAD, mirror_maid: MAID };

/** the motions of this one body: { name: clip } (empty for a body that has none). lib = the clips it already has (the doll's legs come from there) */
export function bodyClips(id, rig, model, lib = null) {
  const out = {}, T = TABLE[id];
  for (const a of model.anims ?? []) if (a.extras) { const c = clipFromAnim(rig, a, { name: a.name, loop: !!a.extras.loop, rootRel: !a.extras.loop }); c.meta = { ...a.extras }; c.events = []; c.own = true; out[a.name] = c; }
  if (out.sit_drink && !out.sit_idle) out.sit_idle = out.sit_drink;   // (the youngest sits with her bowl: a row's pose 'sit')
  if (T) for (const k in T) { const c = T[k].base ? (lib ? under(rig, k, lib[T[k].base], T[k]) : null) : pose2clip(rig, k, T[k]); if (c) out[k] = c; }
  if (T) { const P = new CPose(); P.clear(); applyPose(rig, P); }
  return out;
}
