// CAST-A (piece 2): the motions that belong to ONE body. docs/v2/ANIM_LIBRARY.md 12
//   1. motions inside a model's own file that carry `extras` { loop, strike } (tools/v2/cast2_build.mjs)
//   2. motions written by hand below: a few key poses, the hands given as PLACES (metres, model space, x + = her left, z + = forward) and solved to the arms here, once, when the model is loaded
// bodyClips() lays them over the shared library for that body alone: a name of the library (cast_channel, walk, idle_combat ...) may be taken by a body of its own.
//   3. MEND 3 (FIGHTS): the blow taken by the dead of chapter 1 (HURT below) and the grave keeper's way up after his slam (`tail`: a library clip to a moment, own keys from there)
import { clipFromAnim, qmul, qconj, qnorm, CPose, applyPose } from './skel.js';
import { worldQuat } from './body.js';

const UP = ['spine', 'spine1', 'spine2', 'neck', 'head', 'shoulderL', 'armL', 'forearmL', 'handL', 'shoulderR', 'armR', 'forearmR', 'handR'];
const rot = (q, v) => { const [x, y, z] = v, a = 2 * (q[1] * z - q[2] * y), b = 2 * (q[2] * x - q[0] * z), c = 2 * (q[0] * y - q[1] * x); return [x + q[3] * a + q[1] * c - q[2] * b, y + q[3] * b + q[2] * a - q[0] * c, z + q[3] * c + q[0] * b - q[1] * a]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(a[0], a[1], a[2]), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** the shortest turn from direction a to direction b */
const between = (a, b) => { const u = unit(a), v = unit(b), d = dot(u, v); if (d < -0.9999) return [0, 1, 0, 0]; return qnorm([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0], 1 + d]); };
const accOf = (rig, j) => { const w = worldQuat(rig, j, [0, 0, 0, 1]); return qnorm(qmul(w, qconj(rig.restWR.subarray(j * 4, j * 4 + 4)))); };
const at = (rig, k) => { const o = rig.key.get(k) * 16; return [rig.world[o + 12], rig.world[o + 13], rig.world[o + 14]]; };

/** the turn that carries (y, x) onto (these fingers, this palm) */
const frame = (f, p) => { const y = unit(f), d = dot(y, p), x = unit([p[0] - y[0] * d, p[1] - y[1] * d, p[2] - y[2] * d]), a = between([0, 1, 0], y), b = between(rot(a, [1, 0, 0]), x); return qnorm(qmul(b, a)); };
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
    // HANDS: aimL, aimR = [where the fingers point, where the palm looks] in the body's own space (x left, y up, z front) instead of a turn of the wrist
    const Q = key['aim' + s]; if (Q) { const j = rig.key.get('hand' + s), w = rig.restWR.subarray(j * 4, j * 4 + 4), fa = unit(sub(rest['hand' + s], rest['forearm' + s])), by = rot(w, [0, 1, 0]), h = frame([0, 1, 2].map((c) => fa[c] * 0.7 + by[c] * 0.3), rot(w, [m, 0, 0])), q = qmul(qconj(qmul(aa, qf)), qmul(frame(Q[0], Q[1]), qconj(h))), t = P.q('hand' + s); for (let c = 0; c < 4; c++) t[c] = q[c]; seen['hand' + s] = 1; }
  }
  // the legs, for a body that does not stand (seats.js): FL, FR = the ankle's place, the knee forward and up (kneeL, kneeR = another way), the sole flat, the toes out by toeL, toeR degrees
  for (const s of ['L', 'R']) {
    const T = key['F' + s]; if (!T) continue; const m = s === 'L' ? 1 : -1, A = rig.key.get('upleg' + s), S = at(rig, 'upleg' + s), l1 = len(sub(rest['leg' + s], rest['upleg' + s])), l2 = len(sub(rest['foot' + s], rest['leg' + s]));
    let d = sub(T, S); const D = Math.max(Math.abs(l1 - l2) + 0.02, Math.min(l1 + l2 - 0.003, len(d))); d = unit(d);
    const pole = key['knee' + s] ?? [0.12 * m, 1, 0.9], pd = dot(pole, d), n = unit([pole[0] - d[0] * pd, pole[1] - d[1] * pd, pole[2] - d[2] * pd]), a = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const E = [d[0] * a + n[0] * h, d[1] * a + n[1] * h, d[2] * a + n[2] * h], F = [d[0] * D - E[0], d[1] * D - E[1], d[2] * D - E[2]], y = (key['toe' + s] ?? 0) * m * 0.00872665;
    const ap = accOf(rig, rig.parent[A]), qa = between(sub(rest['leg' + s], rest['upleg' + s]), rot(qconj(ap), E)), aa = qmul(ap, qa), qf = between(sub(rest['foot' + s], rest['leg' + s]), rot(qconj(aa), F)), af = qmul(aa, qf), qt = qmul(qconj(af), [0, Math.sin(y), 0, Math.cos(y)]);
    for (const [k, q] of [['upleg' + s, qa], ['leg' + s, qf], ['foot' + s, qt]]) { const o = P.q(k); for (let c = 0; c < 4; c++) o[c] = q[c]; seen[k] = 1; }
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
  return { name, duration: spec.dur, loop: !!spec.loop, tracks: bones.map((key, k) => ({ key, times, rot: rots[k], step: false })), root: { times, pos, travel: [0, 0] }, source: 'hand', own: true, meta: { strike: spec.strike }, events: [], hands: spec.hands };
}
/** legs and hips of a library clip under an upper body of her own: the doll's walk */
function under(rig, name, base, spec) {
  if (!base || !base.tracks) return null; const k = base.duration / spec.dur, c = pose2clip(rig, name, { ...spec, dur: base.duration, keys: spec.keys.map((q) => ({ ...q, t: q.t * k })) });
  const tracks = [...base.tracks.filter((t) => !UP.includes(t.key)), ...c.tracks.filter((t) => UP.includes(t.key))];
  return { ...base, name, tracks, own: false, source: 'hand', hands: spec.hands };
}

/** MEND 3: a library clip up to `from`, then own key poses (their times are the clip's; the first is the pose at `from` itself and may be left empty), laid over within `blend` seconds */
function tail(rig, name, base, spec) {
  if (!base || !base.tracks) return null; const D = base.duration, c = pose2clip(rig, name, { dur: D, keys: spec.keys }), n = Math.round(D * 30) + 1, times = new Float32Array(n), own = {}; for (const t of c.tracks) own[t.key] = t; for (let f = 0; f < n; f++) times[f] = f * D / (n - 1);
  const mix = (T, V, w, t, o, off) => { let i = 0; while (i < T.length - 2 && T[i + 1] <= t) i++; const u = T.length < 2 ? 0 : Math.max(0, Math.min(1, (t - T[i]) / (T[i + 1] - T[i] || 1))), j = Math.min(T.length - 1, i + 1); let s = 1; if (w === 4) { let d = 0; for (let k = 0; k < 4; k++) d += V[i * 4 + k] * V[j * 4 + k]; if (d < 0) s = -1; } for (let k = 0; k < w; k++) o[off + k] = V[i * w + k] * (1 - u) + s * V[j * w + k] * u; };
  const K = (t) => { const u = Math.max(0, Math.min(1, (t - spec.from) / spec.blend)); return u * u * (3 - 2 * u); }, b = [0, 0, 0, 0];
  const lay = (w, A, B) => { const o = new Float32Array(n * w); for (let f = 0; f < n; f++) { const t = times[f], k = K(t), j = f * w; mix(A.t, A.v, w, t, o, j); if (k > 0) { if (B) mix(B.t, B.v, w, t, b, 0); else { b[0] = b[1] = b[2] = 0; b[3] = 1; } let s = 1; if (w === 4 && o[j] * b[0] + o[j + 1] * b[1] + o[j + 2] * b[2] + o[j + 3] * b[3] < 0) s = -1; for (let c = 0; c < w; c++) o[j + c] = o[j + c] * (1 - k) + s * b[c] * k; } if (w === 4) { const l = Math.hypot(o[j], o[j + 1], o[j + 2], o[j + 3]) || 1; for (let c = 0; c < 4; c++) o[j + c] /= l; } } return o; };
  const tracks = base.tracks.map((t) => (t.rot ? { ...t, times, rot: lay(4, { t: t.times, v: t.rot }, own[t.key] ? { t: own[t.key].times, v: own[t.key].rot } : null), step: false } : t));
  return { ...base, name, tracks, root: { ...base.root, times, pos: lay(3, { t: base.root.times, v: base.root.pos }, { t: c.root.times, v: c.root.pos }) }, source: 'hand', own: true };
}

// ───────────────────────── the poses ─────────────────────────
// Elsebeth (1.72 m, shoulders at 1.40): the whip in the right hand, the cup in the left. She is never in a hurry. Her legs are pinned (the gown hangs from the hips), so a bow sinks into the gown.
const B0 = { spine: [-1, 0, 0], spine2: [-2, -3, 0], neck: [-2, 0, 0], head: [-5, 4, 3], L: [0.2, 1.23, 0.31], R: [-0.4, 1.09, 0.13], handR: [-10, 0, 0], handL: [0, 0, 0], root: [0, 0, 0] };
const B = (t, o = {}, stop = false) => ({ ...B0, ...o, t, stop });
const LOW = { root: [0, -0.4, -0.03], spine: [16, 0, 0], spine1: [8, 0, 0], spine2: [10, 0, 0], neck: [12, 0, 0], head: [18, 0, 4], L: [0.17, 0.62, 0.36], R: [-0.19, 0.6, 0.34], handL: [20, 0, 0], handR: [20, 0, 0] };
const CHEEK = { R: [-0.33, 1.13, 0.27], poleR: [-0.9, -0.8, -0.2], aimR: [[0.3, 0.12, 0.95], [0.92, 0.2, -0.32]], neck: [5, -4, 0], head: [9, -17, -5], spine2: [1, -5, 0] };   // MEND 2: she looks at the back of her own hand (it lay at her cheek, and the handle in it stood before her face)
const BRIDE = {
  float_idle: { dur: 9.6, loop: true, keys: [B(0), B(1.3, { root: [0.004, 0.012, 0], head: [-6, 0, 1], spine2: [-3, -1, 0], L: [0.2, 1.255, 0.31], R: [-0.41, 1.1, 0.11] }), B(2.6, { root: [0, 0.002, 0.003], head: [-4, -5, -3], spine2: [-1, 3, 0], L: [0.21, 1.24, 0.3], R: [-0.4, 1.085, 0.13] }), B(3.8, { root: [-0.004, 0.013, 0], head: [-6, 0, 0], L: [0.2, 1.25, 0.32], R: [-0.4, 1.1, 0.15] }), B(4.6), B(5.9, { ...CHEEK, R: [-0.35, 1.11, 0.23], head: [1, -7, -1] }), B(6.5, CHEEK), B(7.6, { ...CHEEK, R: [-0.33, 1.15, 0.27], aimR: [[0.36, 0.2, 0.92], [0.86, 0.34, -0.38]], head: [10, -18, -7] }), B(8.8, { R: [-0.38, 1.1, 0.18], head: [-3, 0, 0] }), B(9.6)] },   // (her own gesture: she looks at the back of her hand - is it still smooth?)
  bride_lash: { dur: 1.35, strike: [0.5, 0.66], keys: [B(0), B(0.3, { spine: [-3, -14, 0], spine2: [-4, -18, 0], head: [-2, 26, 0], R: [-0.36, 1.7, -0.06], poleR: [-1, 0.1, -0.5], handR: [-30, 0, 0], L: [0.26, 1.2, 0.28] }), B(0.5, { spine: [-5, -18, 0], spine2: [-6, -22, 0], head: [-2, 32, 0], R: [-0.3, 1.76, -0.14], poleR: [-1, 0.1, -0.5], handR: [-45, 0, 0], L: [0.3, 1.2, 0.24] }), B(0.6, { spine: [6, 8, 0], spine2: [5, 10, 0], head: [0, -10, 0], R: [-0.14, 1.52, 0.43], poleR: [-1, -0.3, 0], handR: [10, 0, 0], L: [0.36, 1.15, 0.12] }), B(0.7, { spine: [9, 16, 0], spine2: [8, 18, 0], head: [-6, -24, 0], R: [0.06, 1.16, 0.42], handR: [24, 0, 0], L: [0.38, 1.12, 0.04] }), B(0.95, { spine: [6, 12, 0], spine2: [4, 12, 0], head: [-6, -18, 0], R: [0.02, 1.06, 0.38], L: [0.34, 1.16, 0.14] }), B(1.35)] },
  bride_cup: { dur: 1.6, strike: [0.72, 0.95], keys: [B(0), B(0.35, { L: [0.18, 1.34, 0.34], head: [-3, 10, 0], spine2: [0, 6, 0] }), B(0.7, { L: [0.17, 1.76, 0.2], poleL: [1, -0.2, 0.2], R: [-0.46, 1.2, 0.02], spine: [-5, 4, 0], spine2: [-8, 6, 0], neck: [-6, 0, 0], head: [-14, 8, 0], root: [0, 0.02, 0] }), B(0.95, { L: [0.16, 1.8, 0.16], poleL: [1, -0.2, 0.2], R: [-0.48, 1.26, 0], spine: [-6, 4, 0], spine2: [-9, 6, 0], neck: [-6, 0, 0], head: [-16, 8, 0], root: [0, 0.025, 0] }), B(1.6)] },
  bride_waltz: { dur: 1.3, strike: [0.3, 0.98], keys: [B(0, { hips: [0, 0, 0] }), B(0.2, { hips: [0, -22, 0], L: [0.46, 1.42, 0.16], R: [-0.24, 1.32, 0.38], head: [-6, 18, 4], root: [0, -0.02, 0] }), B(0.42, { hips: [0, 70, 5], L: [0.54, 1.46, 0.06], R: [-0.26, 1.4, 0.36], head: [-8, 24, 6], root: [0, 0.02, 0] }), B(0.6, { hips: [0, 165, 6], L: [0.55, 1.48, 0.04], R: [-0.28, 1.4, 0.34], head: [-8, 24, 6], root: [0, 0.03, 0] }), B(0.78, { hips: [0, 262, 5], L: [0.54, 1.46, 0.06], R: [-0.28, 1.36, 0.34], head: [-8, 20, 6], root: [0, 0.02, 0] }), B(1, { hips: [0, 350, 0], L: [0.44, 1.38, 0.18], R: [-0.36, 1.22, 0.26], head: [-6, 6, 3] }), B(1.3, { hips: [0, 360, 0] })] },
  bride_curtsey: { dur: 1.5, strike: [0.4, 0.95], keys: [B(0), B(0.4, { root: [0, -0.17, -0.02], spine: [14, 0, 0], spine2: [10, 0, 0], neck: [6, 0, 0], head: [12, 0, 4], L: [0.44, 0.9, 0.16], R: [-0.44, 0.88, 0.14], handL: [0, 0, 0] }, true), B(0.95, { root: [0, -0.18, -0.02], spine: [15, 0, 0], spine2: [10, 0, 0], neck: [6, 0, 0], head: [13, 0, 4], L: [0.44, 0.89, 0.16], R: [-0.44, 0.87, 0.14] }, true), B(1.5)] },
  bride_drain: { dur: 2.3, strike: [1.5, 1.72], keys: [B(0), B(0.5, { L: [0.52, 1.44, 0.14], R: [-0.52, 1.44, 0.14], spine2: [-6, 0, 0], neck: [-6, 0, 0], head: [-12, 0, 0], root: [0, 0.02, 0] }), B(1.45, { L: [0.53, 1.54, 0.08], R: [-0.53, 1.54, 0.08], spine: [-5, 0, 0], spine2: [-9, 0, 0], neck: [-8, 0, 0], head: [-18, 0, 0], root: [0, 0.035, 0] }), B(1.6, { L: [0.2, 1.34, 0.36], R: [-0.2, 1.34, 0.36], spine: [8, 0, 0], spine2: [6, 0, 0], head: [2, 0, 0], root: [0, -0.02, 0] }), B(1.75, { L: [0.13, 1.28, 0.26], R: [-0.13, 1.26, 0.26], spine: [12, 0, 0], spine2: [8, 0, 0], neck: [4, 0, 0], head: [10, 0, 0], root: [0, -0.05, 0] }), B(2.3)] },
  bride_bind: { dur: 1.9, strike: [1, 1.25], keys: [B(0), B(0.5, { L: [0.18, 1.5, 0.36], head: [-6, 8, 0], poleL: [1, -0.4, 0] }), B(0.95, { L: [0.14, 1.5, 0.4], handL: [0, 0, 60], poleL: [1, 0, 0], head: [0, 8, 0], R: [-0.44, 1.16, 0.04] }), B(1.2, { L: [0.14, 1.46, 0.4], handL: [0, 0, 150], poleL: [1, 0.3, 0], head: [6, 8, 0], spine: [4, 0, 0], R: [-0.46, 1.2, 0] }, true), B(1.5, { L: [0.14, 1.45, 0.4], handL: [0, 0, 150], poleL: [1, 0.3, 0], head: [6, 8, 0], spine: [4, 0, 0], R: [-0.46, 1.2, 0] }, true), B(1.9)] },
  bride_kneel: { dur: 1.7, keys: [B(0), B(0.45, { root: [0, -0.1, 0], spine: [4, 6, 0], spine2: [8, 8, 0], head: [12, 6, 0], L: [0.24, 1.1, 0.3], R: [-0.3, 1.0, 0.22] }), B(1.15, LOW), B(1.7, { ...LOW, root: [0, -0.415, -0.03] }, true)] },
  // all four glasses are lit: her borrowed years leave her. Both hands to the face, she bends over them, then looks up (D.ageT 1.2 s; the body is changed at its start)
  bride_age: { hands: [0.3, 0.3], dur: 1.25, keys: [B(0), B(0.28, { L: [0.12, 1.3, 0.42], R: [-0.2, 1.33, 0.3], aimR: [[0.75, 0.6, 0.2], [-0.5, 0.25, 0.85]], aimL: [[-0.85, 0.3, -0.2], [0.05, -0.3, -0.95]], poleL: [1, -0.8, 0.2], poleR: [-1, -0.8, 0.2], spine: [10, 0, 0], spine2: [12, 0, 0], neck: [12, 0, 0], head: [16, 0, 0], root: [0, -0.05, 0] }), B(0.8, { L: [0.12, 1.23, 0.45], R: [-0.2, 1.26, 0.33], aimR: [[0.75, 0.6, 0.2], [-0.5, 0.25, 0.85]], aimL: [[-0.85, 0.3, -0.2], [0.05, -0.3, -0.95]], poleL: [1, -0.8, 0.2], poleR: [-1, -0.8, 0.2], spine: [13, 4, 0], spine2: [14, 0, 0], neck: [12, 0, 0], head: [18, -6, 0], root: [0, -0.07, 0] }, true), B(1.25)] },
  bride_rise: { dur: 1.5, keys: [B(0, LOW, true), B(0.6, { root: [0, -0.24, 0], spine: [12, 0, 0], spine2: [6, 0, 0], neck: [4, 0, 0], head: [2, 0, 0], L: [0.26, 0.92, 0.32], R: [-0.32, 0.86, 0.26] }), B(1.5)] },
};
/** a pose of the upper body over this body's own standing legs, made when it is first needed (held.js: what is handed over) -> true when the body has it */
export function overIdle(a3, name, spec) {
  const C = a3.asset.clips; if (C[name]) return true; const was = a3.rig.put(), c = under(a3.rig, name, C.idle, spec); a3.rig.back(was); if (!c) return false; C[name] = c; return true;
}
// The dead of the convent (1.64 m, shoulders at 1.33): head bowed, hands one in the other. The veil is lifted with both hands, then she reaches.
const N0 = { spine: [4, 0, 0], spine2: [5, 0, 0], neck: [8, 0, 0], head: [13, 0, 0], L: [0.045, 1.03, 0.25], R: [-0.035, 1.0, 0.27], handL: [0, -30, 0], handR: [0, 30, 0], root: [0, 0, 0] };
const N = (t, o = {}, stop = false) => ({ ...N0, ...o, t, stop });
const LAID = { L: [0.088, 1.03, 0.2], R: [-0.085, 1.02, 0.232], aimL: [[-0.93, -0.3, 0.16], [-0.1, 0.12, -1]], aimR: [[0.93, -0.3, 0.16], [0.1, 0.12, -1]] }, PRAY = { aimL: [[0, 0.97, 0.22], [-1, 0, 0]], aimR: [[0, 0.97, 0.22], [1, 0, 0]] };   // HANDS: one hand over the other · palm to palm
const DEAD = {
  float_idle: { hands: [0.58, 0.5], dur: 4.4, loop: true, keys: [N(0, LAID), N(1.1, { ...LAID, root: [0.004, 0.022, 0], head: [15, 3, 1], L: [0.088, 1.044, 0.2], R: [-0.085, 1.034, 0.232] }), N(2.2, { ...LAID, root: [0, 0.006, 0.004], head: [12, 0, 2], spine2: [6, 2, 0] }), N(3.3, { ...LAID, root: [-0.004, 0.026, 0], head: [14, -4, -1], L: [0.088, 1.049, 0.198], R: [-0.085, 1.039, 0.23] }), N(4.4, LAID)] },
  cast_channel: { dur: 2.1, strike: [1.02, 1.3], keys: [N(0), N(0.4, { L: [0.15, 1.38, 0.17], R: [-0.15, 1.38, 0.17], head: [18, 0, 0] }), N(0.95, { L: [0.27, 1.62, 0.12], R: [-0.27, 1.62, 0.12], poleL: [1, -0.4, -0.2], poleR: [-1, -0.4, -0.2], head: [-6, 0, 0], neck: [-2, 0, 0], spine2: [-4, 0, 0], root: [0, 0.03, 0] }), N(1.12, { L: [0.17, 1.44, 0.4], R: [-0.17, 1.44, 0.4], head: [-14, 0, 0], neck: [-6, 0, 0], spine: [12, 0, 0], spine2: [8, 0, 0], root: [0, 0, 0.03] }), N(1.35, { L: [0.2, 1.36, 0.4], R: [-0.2, 1.38, 0.4], head: [-10, 0, 0], spine: [12, 0, 0], spine2: [8, 0, 0], root: [0, -0.01, 0.03] }), N(2.1)] },
  // a blow opens her: thrown back with her arms wide, then she closes over it (the library's guard was a boxer's). play/motion.js takes _r for every second one, so two that are struck together do not mirror each other:
  // that one is turned aside, one arm before her face, the other flung behind her
  hit_light: { dur: 0.8, keys: [N(0), N(0.09, { spine: [-13, 6, -4], spine2: [-14, 10, -4], neck: [-10, 4, 0], head: [-20, 14, -8], L: [0.47, 1.2, 0.27], R: [-0.4, 1.34, 0.24], poleL: [0.6, -1, -0.5], poleR: [-0.8, -0.8, -0.4], handL: [-24, 0, 0], handR: [-30, 0, 0], root: [0, 0.03, -0.07] }), N(0.26, { spine: [-9, 4, -3], spine2: [-9, 7, -3], neck: [-4, 3, 0], head: [-10, 10, -6], L: [0.42, 1.08, 0.3], R: [-0.4, 1.16, 0.3], poleL: [0.6, -1, -0.5], poleR: [-0.8, -0.8, -0.4], handL: [-14, 0, 0], handR: [-18, 0, 0], root: [0, 0, -0.05] }), N(0.55, { spine: [13, -3, 2], spine2: [9, -3, 0], neck: [10, 0, 0], head: [20, -6, 4], L: [0.13, 1.13, 0.24], R: [-0.1, 1.05, 0.25], root: [0, -0.03, 0] }), N(0.8)] },
  hit_light_r: { dur: 0.8, keys: [N(0), N(0.09, { spine: [2, -24, 6], spine2: [2, -24, 6], neck: [4, -12, 0], head: [6, -26, 10], L: [0.12, 1.5, 0.34], R: [-0.46, 1.02, -0.12], poleL: [1, -0.3, 0.1], poleR: [-0.9, -0.5, -0.6], handL: [0, -30, 0], handR: [20, 0, 0], root: [0, 0.02, -0.06] }), N(0.26, { spine: [8, -20, 5], spine2: [6, -18, 5], neck: [8, -8, 0], head: [12, -20, 8], L: [0.12, 1.44, 0.32], R: [-0.44, 0.98, 0], poleL: [1, -0.3, 0.1], poleR: [-0.9, -0.5, -0.6], handL: [0, -30, 0], handR: [10, 0, 0], root: [0, -0.01, -0.04] }), N(0.55, { spine: [14, -6, 2], spine2: [9, -5, 0], neck: [10, -2, 0], head: [20, -6, 2], L: [0.1, 1.2, 0.24], R: [-0.16, 1.02, 0.24], root: [0, -0.03, 0] }), N(0.8)] },
  // staggered, the second way: bowed over, both hands before her face, rocking (the first way, the library's, looks up with her hands at her head)
  stun_r: { hands: [0.35, 0.35], dur: 3.7, keys: [N(0), N(0.22, { spine: [20, 6, 0], spine2: [14, 4, 0], neck: [12, 0, 0], head: [18, 0, 4], L: [0.09, 1.2, 0.42], R: [-0.09, 1.18, 0.43], aimL: [[-0.3, 0.92, 0.1], [-0.35, 0.1, -0.93]], aimR: [[0.3, 0.92, 0.1], [0.35, 0.1, -0.93]], poleL: [1, -0.8, 0], poleR: [-1, -0.8, 0], root: [0, -0.06, -0.03] }), N(0.95, { spine: [23, -7, 2], spine2: [15, -5, 0], neck: [13, 0, 0], head: [20, -4, -4], L: [0.09, 1.17, 0.43], R: [-0.09, 1.15, 0.44], aimL: [[-0.3, 0.92, 0.1], [-0.35, 0.1, -0.93]], aimR: [[0.3, 0.92, 0.1], [0.35, 0.1, -0.93]], poleL: [1, -0.8, 0], poleR: [-1, -0.8, 0], root: [-0.01, -0.08, -0.03] }), N(1.7, { spine: [21, 7, -2], spine2: [14, 5, 0], neck: [12, 0, 0], head: [18, 4, 4], L: [0.09, 1.19, 0.42], R: [-0.09, 1.17, 0.43], aimL: [[-0.3, 0.92, 0.1], [-0.35, 0.1, -0.93]], aimR: [[0.3, 0.92, 0.1], [0.35, 0.1, -0.93]], poleL: [1, -0.8, 0], poleR: [-1, -0.8, 0], root: [0.01, -0.06, -0.03] }), N(2.6, { spine: [12, 0, 0], spine2: [9, 0, 0], neck: [10, 0, 0], head: [16, 0, 0], L: [0.08, 1.16, 0.32], R: [-0.08, 1.12, 0.34], root: [0, -0.03, 0] }), N(3.7)] },
  fold_hands: { dur: 1.2, keys: [N(0, { L: [0.26, 1.02, 0.14], R: [-0.26, 1.02, 0.14], head: [4, 0, 0], handL: [0, 0, 0], handR: [0, 0, 0] }), N(0.65, { L: [0.03, 1.14, 0.2], R: [-0.03, 1.14, 0.2], head: [20, 0, 0], neck: [12, 0, 0], ...PRAY }, true), N(1.2, { L: [0.03, 1.15, 0.2], R: [-0.03, 1.15, 0.2], head: [24, 0, 0], neck: [12, 0, 0], ...PRAY }, true)] },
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
const C0 = { spine: [-2, 0, 0], spine2: [-2, 0, 0], neck: [-2, 0, 0], head: [3, 0, 0], L: [0.075, 0.955, 0.2], R: [-0.085, 0.965, 0.232], aimL: [[-0.72, -0.66, 0.2], [-0.25, 0.05, -0.96]], aimR: [[0.8, -0.58, 0.14], [0.2, 0.05, -0.97]], root: [0, 0.012, 0], uplegL: [0, 0, -10], uplegR: [0, 0, 10], footL: [0, 6, 9], footR: [0, -6, -9] };   // (the service stood her with her feet far apart)
const C = (t, o = {}) => ({ ...C0, ...o, t });
const STILL = { idle: { hands: [0.52, 0.46], dur: 6.4, loop: true, keys: [C(0), C(2.6, { spine2: [-3.4, 0, 0], head: [4.2, 0, 0], L: [0.075, 0.961, 0.203], R: [-0.085, 0.971, 0.235] }), C(6.4)] } };
// The living of 1697 (CAST, round 3). A hand lies on something - the other hand, the belt, the rope, the lantern's ring - or it is held out open (HANDS: aimL / aimR = fingers, palm). Legs and hips stay those of the library (`base`),
// so feet, start, stop and turn are what they were. Places in metres of the 1.64 m sister (belt 1.09, breast 1.25); `size` = this body to her.
const m1 = (a) => a.map((v) => [-v[0], v[1], v[2]]);   // the same for the other hand
const OVER = [[0.95, -0.2, 0.16], [0.1, 0.12, -1]], LOWER = [[0.78, -0.58, 0.22], [0.3, 0.05, -0.95]], GIVE = [[-0.12, 0.1, 0.97], [0.5, 0.85, -0.05]], BREAST = [[-0.74, 0.66, -0.12], [0.05, -0.12, -1]];
const S0 = { spine: [1, 0, 0], spine2: [1, 0, 0], neck: [2, 0, 0], head: [2, 0, 0], L: [0.088, 1.05, 0.18], R: [-0.085, 1.04, 0.212], aimL: m1(OVER), aimR: OVER, poleL: [0.95, -0.7, -0.35], poleR: [-0.95, -0.7, -0.35] };
const V = (t, o = {}, stop = false) => { const k = { ...S0, ...o, t, stop }; if (o.handL && !o.aimL) k.aimL = null; if (o.handR && !o.aimR) k.aimR = null; return k; };
const LAMP_L = { L: [0.33, 1.4, 0.3], poleL: [1, -0.75, 0], handL: [0, 0, 0] };
const SISTER = {
  // three ways of standing (people.js deals them out by id): hands one in the other · one hand on the cross at her breast · hands low, the head a little to the side
  idle: { hands: [0.58, 0.5], base: 'idle', dur: 5, keys: [V(0), V(1.4, { head: [3, 9, 1], L: [0.088, 1.057, 0.179], R: [-0.085, 1.047, 0.211] }), V(2.9, { head: [1, 7, 0], spine2: [2, 2, 0] }), V(4.1, { head: [4, -5, -1] }), V(5)] },
  stand_b: { base: 'idle', dur: 6, keys: [V(0, { L: [0.095, 1.195, 0.158], aimL: BREAST, R: [-0.07, 1.045, 0.205], head: [5, 0, 2] }), V(2, { L: [0.095, 1.202, 0.158], aimL: BREAST, R: [-0.07, 1.05, 0.204], head: [6, -7, 3] }), V(4, { L: [0.095, 1.198, 0.158], aimL: BREAST, R: [-0.07, 1.046, 0.205], head: [3, 6, 0] }), V(6, { L: [0.095, 1.195, 0.158], aimL: BREAST, R: [-0.07, 1.045, 0.205], head: [5, 0, 2] })] },
  stand_c: { base: 'idle', dur: 5.6, keys: [V(0, { L: [0.098, 0.955, 0.2], R: [-0.095, 0.951, 0.232], aimL: m1(LOWER), aimR: LOWER, head: [8, 4, 5], neck: [4, 0, 2] }), V(1.9, { L: [0.098, 0.96, 0.2], R: [-0.095, 0.956, 0.232], aimL: m1(LOWER), aimR: LOWER, head: [9, -4, 6], neck: [4, 0, 2] }), V(3.7, { L: [0.098, 0.958, 0.2], R: [-0.095, 0.954, 0.232], aimL: m1(LOWER), aimR: LOWER, head: [5, -12, 4], neck: [3, 0, 2] }), V(5.6, { L: [0.098, 0.955, 0.2], R: [-0.095, 0.951, 0.232], aimL: m1(LOWER), aimR: LOWER, head: [8, 4, 5], neck: [4, 0, 2] })] },
  walk: { hands: [0.58, 0.5], base: 'walk', dur: 1, keys: [V(0, { spine2: [2, -3, 0] }), V(0.25, { L: [0.088, 1.04, 0.184], R: [-0.085, 1.03, 0.216] }), V(0.5, { spine2: [2, 3, 0] }), V(0.75, { L: [0.088, 1.04, 0.184], R: [-0.085, 1.03, 0.216] }), V(1, { spine2: [2, -3, 0] })] },
  // the watch at the wall: the lantern held up and out over the dark, the other hand at the rope; she looks along the road one way, then the other
  lantern_look: { base: 'idle', dur: 7, keys: [V(0, { ...LAMP_L, R: [-0.075, 1.04, 0.205], head: [0, 14, 0], spine2: [-1, 6, 0] }), V(2, { ...LAMP_L, L: [0.33, 1.415, 0.3], R: [-0.075, 1.044, 0.205], head: [-1, 24, 2], spine2: [-1, 8, 0] }), V(3.4, { ...LAMP_L, R: [-0.075, 1.04, 0.205], head: [1, 4, 0], spine2: [-1, 2, 0] }), V(5, { ...LAMP_L, L: [0.32, 1.41, 0.31], R: [-0.075, 1.042, 0.205], head: [0, -22, -2], spine2: [-1, -4, 0] }), V(7, { ...LAMP_L, R: [-0.075, 1.04, 0.205], head: [0, 14, 0], spine2: [-1, 6, 0] })] },
  // the same while she speaks: the lantern stays up, the free hand says it
  lantern_talk: { base: 'idle', dur: 3.4, keys: [V(0, { ...LAMP_L, R: [-0.075, 1.04, 0.205], head: [2, 0, 0] }), V(0.6, { ...LAMP_L, R: [-0.21, 1.16, 0.34], aimR: GIVE, head: [0, -5, 2], spine2: [2, -2, 0] }), V(1.3, { ...LAMP_L, R: [-0.24, 1.13, 0.34], aimR: GIVE, head: [5, -3, 0], spine2: [3, -2, 0] }), V(2.2, { ...LAMP_L, R: [-0.075, 1.05, 0.21], head: [2, 4, 0] }), V(3.4, { ...LAMP_L, R: [-0.075, 1.04, 0.205], head: [2, 0, 0] })] },
  // speaking: one hand opens from the belt towards the other, comes back; the second way shows the way with a small lift of the forearm
  talk1: { base: 'idle', dur: 3.2, keys: [V(0), V(0.6, { R: [-0.2, 1.13, 0.36], aimR: GIVE, head: [0, -6, 2], spine2: [2, -3, 0] }), V(1.2, { R: [-0.23, 1.11, 0.36], aimR: GIVE, head: [4, -4, 0], spine2: [3, -3, 0] }), V(2, { R: [-0.1, 1.05, 0.23], head: [2, 4, 0] }), V(3.2)] },
  talk2: { base: 'idle', dur: 3.6, keys: [V(0), V(0.7, { L: [0.16, 1.17, 0.32], aimL: m1(GIVE), R: [-0.13, 1.1, 0.32], aimR: GIVE, head: [1, 5, -2] }), V(1.5, { L: [0.18, 1.14, 0.32], aimL: m1(GIVE), R: [-0.16, 1.08, 0.32], aimR: GIVE, head: [5, 2, 0], spine: [3, 0, 0] }), V(2.5, { head: [2, -5, 0] }), V(3.6)] },
};
// Agnes carries her lantern low at her side; the right hand rests on the belt. She has packed since noon and cannot let a thing lie crooked: while she speaks she pulls a cuff straight, then sets something before her square with the edge of her hand.
const AG0 = { spine: [0, 0, 0], spine2: [-1, 0, 0], neck: [0, 0, 0], head: [1, 0, 0], L: [0.09, 1.062, 0.192], R: [-0.088, 1.05, 0.224] };
const G = (t, o = {}, stop = false) => V(t, { ...AG0, ...o }, stop), HOLD = { L: [0.3, 1.13, 0.27], poleL: [0.9, -0.8, -0.5], handL: [0, 0, 0], R: [-0.14, 1.07, 0.2], handR: [0, 40, 0] };
const SIT = { spine: [15, 0, 0], spine2: [5, -6, 0], neck: [0, -8, 0], head: [0, -22, 0], L: [0.13, 0.805, 0.33], R: [-0.1, 0.805, 0.36], aimL: [[-0.42, -0.1, 0.9], [-0.1, -1, 0]], aimR: [[0.42, -0.1, 0.9], [0.1, -1, 0]] };
const LEADER = {
  idle: { hands: [0.58, 0.5], base: 'idle', dur: 5, keys: [G(0), G(1.2, { head: [0, 12, 0] }), G(2.6, { head: [2, 10, 0], spine2: [0, 2, 0] }), G(3.6, { head: [0, -9, 0] }), G(5)] },
  lantern_look: { base: 'idle', dur: 6, keys: [G(0, HOLD), G(1.5, { ...HOLD, L: [0.3, 1.14, 0.27], head: [1, 10, 0] }), G(3.4, { ...HOLD, L: [0.3, 1.125, 0.275], head: [3, -8, 0], spine2: [0, -2, 0] }), G(6, HOLD)] },
  // speaking with it: she turns the ring in her hand straight, with two short touches, then opens the free hand
  lantern_talk: { base: 'idle', dur: 4.6, keys: [G(0, HOLD), G(0.6, { ...HOLD, R: [0.17, 1.17, 0.31], handR: [0, 40, 0], head: [13, 20, 0], spine2: [2, 8, 0] }), G(0.85, { ...HOLD, R: [0.14, 1.15, 0.31], handR: [0, 40, 0], head: [13, 20, 0], spine2: [2, 8, 0] }), G(1.1, { ...HOLD, R: [0.17, 1.17, 0.31], handR: [0, 40, 0], head: [12, 18, 0], spine2: [2, 7, 0] }), G(1.8, { ...HOLD, R: [-0.2, 1.13, 0.36], aimR: GIVE, head: [1, -3, 0] }), G(2.7, { ...HOLD, R: [-0.21, 1.11, 0.36], aimR: GIVE, head: [4, -3, 0] }), G(3.6, HOLD), G(4.6, HOLD)] },
  // at the hunters' table (chapter 1): straight on the bench, both hands on the board beside her bowl; she listens to the two men at the door on her right
  sit_idle: { base: 'sit_idle', dur: 5.2, keys: [G(0, SIT), G(1.5, { ...SIT, head: [-2, -30, 0] }), G(2.8, { ...SIT, head: [9, -6, 0], neck: [4, 0, 0] }), G(3.8, { ...SIT, head: [-1, -26, 0] }), G(5.2, SIT)] },
  talk1: { base: 'idle', dur: 4.4, keys: [G(0), G(0.7, { L: [0.13, 1.12, 0.31], handL: [0, -30, 0], R: [-0.0, 1.135, 0.27], handR: [0, 50, 0], head: [12, 8, 0] }), G(1.2, { L: [0.15, 1.13, 0.32], handL: [0, -30, 0], R: [-0.045, 1.125, 0.26], handR: [0, 50, 0], head: [12, 8, 0] }), G(1.8, { L: [0.05, 1.07, 0.26], R: [-0.16, 1.1, 0.36], aimR: GIVE, head: [2, -4, 0] }), G(2.6, { R: [-0.18, 1.08, 0.38], aimR: GIVE, head: [3, -4, 0] }), G(3.5), G(4.4)] },
  talk2: { base: 'idle', dur: 4, keys: [G(0), G(0.6, { R: [-0.17, 1.06, 0.44], handR: [0, 0, 0], head: [10, -10, 0], spine: [5, 0, 0] }), G(1.05, { R: [-0.06, 1.05, 0.46], handR: [0, 20, 0], head: [10, -4, 0], spine: [5, 4, 0] }), G(1.6, { R: [-0.06, 1.05, 0.45], handR: [0, 20, 0], head: [0, 0, 0], spine: [2, 2, 0] }), G(2.5, { head: [1, 3, 0] }), G(4)] },
};
// The youngest holds the knot of her rope with both hands when somebody looks at her; when she speaks one hand lets go and comes back to it.
const KNOT = { L: [0.082, 1.12, 0.19], R: [-0.078, 1.095, 0.2], handL: [-20, -14, 0], handR: [-20, 14, 0], poleL: [1, -0.5, -0.2], poleR: [-1, -0.5, -0.2] };
const Y = (t, o = {}, stop = false) => V(t, { ...KNOT, head: [3, 0, 3], ...o }, stop);
const YOUNG = {
  idle: { hands: [0.72, 0.72], base: 'idle', dur: 4, keys: [Y(0), Y(0.9, { head: [1, 14, 4], L: [0.084, 1.13, 0.19] }), Y(2.0, { head: [6, 3, 0], R: [-0.08, 1.108, 0.2] }), Y(3, { head: [2, -13, -3] }), Y(4)] },
  walk: { hands: [0.72, 0.72], base: 'walk', dur: 1, keys: [Y(0, { spine2: [2, -5, 0] }), Y(0.5, { spine2: [2, 5, 0] }), Y(1, { spine2: [2, -5, 0] })] },
  talk1: { base: 'idle', dur: 2.8, keys: [Y(0), Y(0.45, { R: [-0.17, 1.24, 0.31], aimR: GIVE, head: [-3, 5, -4] }), Y(0.9, { R: [-0.21, 1.2, 0.33], aimR: GIVE, head: [0, 6, -4] }), Y(1.5, { head: [6, 0, 3] }), Y(2.8)] },
  talk2: { base: 'idle', dur: 3, keys: [Y(0), Y(0.5, { head: [10, 0, 6], L: [0.1, 1.13, 0.195], R: [-0.098, 1.105, 0.2] }), Y(1.1, { head: [12, -6, 6], L: [0.076, 1.125, 0.195], R: [-0.07, 1.1, 0.204] }), Y(1.7, { head: [-4, 8, 0], spine2: [-2, 0, 0] }), Y(3)] },
};
// Sera at the inn's table (the last talk of chapter 2; the only place where she sits): straight on the bench, both hands round her bowl; she looks into it, then up at him across the table.
const SE = { spine: [16, 0, 0], spine2: [4, 0, 0], neck: [2, 0, 0], head: [8, 0, 0], L: [0.115, 0.775, 0.44], R: [-0.115, 0.775, 0.44], aimL: [[-0.3, -0.12, 0.95], [-0.9, 0.12, -0.35]], aimR: [[0.3, -0.12, 0.95], [0.9, 0.12, -0.35]], poleL: [0.9, -0.7, -0.4], poleR: [-0.9, -0.7, -0.4] };
const W = (t, o = {}, stop = false) => V(t, { ...SE, ...o }, stop);
const GUEST = { sit_idle: { hands: [0.42, 0.42], base: 'sit_idle', dur: 6.4, keys: [W(0), W(1.5, { head: [10, 3, 0], spine2: [5, 0, 0] }), W(2.6, { head: [-4, 8, 2], neck: [-2, 0, 0] }), W(4.4, { head: [-3, 11, 1], neck: [-2, 0, 0], spine2: [3, 2, 0] }), W(5.4, { head: [6, 2, 0] }), W(6.4)] } };
// MEND 3: A BLOW TAKEN. The library's hit clips turned the trunk away and hid the face behind a fist (a skeleton stood on one leg with the sword at its chin, a corpse showed its back). Here the breast goes away from the blow
// and opens, the arms fly out, the sword points outward and down, both feet stay on the ground; two ways (_r = thrown the other way; play/motion.js takes them in turn). Peak at 0.07 s, back in the guard at 0.45 (a clip second = 0.77 s of the fight).
const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** the right hand so that a blade (grip rotX -80) points along b, the fingers as near f as that allows; a staff (rotX 100): the same with -b */
const EDGE = (b, f) => { const u = unit(b), d = dot(f, u), g = unit([f[0] - u[0] * d, f[1] - u[1] * d, f[2] - u[2] * d]); return [g, cr(g, u)]; };
const H0 = { hips: [0, -24, 0], root: [0, -0.11, 0], spine: [6, 6, 0], spine2: [6, 4, 0], neck: [2, 6, 0], head: [-2, 10, 0], L: [0.1, 1.03, 0.36], R: [-0.42, 0.98, 0.1], aimR: EDGE([-0.1, 0.35, 0.9], [0.3, 0.9, -0.3]), poleL: [0.8, -0.9, -0.3], poleR: [-0.8, -0.9, -0.5], FL: [0.17, 0.13, 0.3], FR: [-0.22, 0.14, -0.32], toeR: 35, toeL: 5 };
const H = (t, o = {}) => ({ ...H0, ...o, t });
const DOWN = EDGE([-0.55, -0.72, 0.42], [0.2, -0.3, 0.9]);
const HB = { hips: [-6, -8, 0], root: [0, -0.14, -0.1], spine: [-9, 8, -4], spine2: [-9, 12, -5], neck: [-5, 0, 0], head: [-12, -8, -9], L: [0.56, 1.24, 0.1], R: [-0.6, 0.98, 0.02], aimR: DOWN, poleL: [0.5, -1, -0.5], poleR: [-0.4, -0.6, -0.9] };
const HS = { hips: [-3, -34, 0], root: [-0.05, -0.16, -0.1], spine: [-6, -10, 9], spine2: [-6, -12, 9], neck: [-2, 4, 6], head: [-6, 14, 12], L: [0.36, 1.34, 0.34], R: [-0.64, 0.92, -0.06], aimR: EDGE([-0.7, -0.68, 0.1], [0.1, -0.2, 0.95]), poleL: [0.9, -0.7, -0.2], poleR: [-0.4, -0.6, -0.9] };
const back = (A, k) => { const o = {}; for (const n in A) o[n] = n[0] === 'a' && n[1] === 'i' ? A[n] : A[n].map((v, i) => H0[n][i] + (v - H0[n][i]) * k); return o; };
const HURT = {
  hit_light: { dur: 0.75, keys: [H(0, back(HB, 0.35)), H(0.07, HB), H(0.17, back(HB, 0.85)), H(0.32, { ...back(HB, 0.2), aimR: EDGE([-0.35, -0.2, 0.9], [0.3, 0.6, 0.6]) }), H(0.5), H(0.75)] },
  hit_light_r: { dur: 0.75, keys: [H(0, back(HS, 0.35)), H(0.07, HS), H(0.17, back(HS, 0.85)), H(0.32, { ...back(HS, 0.2), aimR: EDGE([-0.35, -0.2, 0.9], [0.3, 0.6, 0.6]) }), H(0.5), H(0.75)] },
};
// The grave keeper's way up after his slam (it held him bent over with one arm in the air for most of a second): the blade stands in the ground, the left hand takes the shaft too, he leans back and tears it out, and straightens into his guard. 2.35 m, shoulders at 1.94.
const KG = { FL: [0.15, 0.22, 0.42], FR: [-0.3, 0.25, -0.42], toeR: 40, toeL: 5, poleL: [0.9, -0.5, -0.3], poleR: [-0.9, -0.5, -0.3] }, m0 = (v) => [-v[0], -v[1], -v[2]], SHAFT = (b, L, R) => ({ L, R, aimR: EDGE(b, [0.35, -0.75, 0.5]), aimL: [EDGE(b, [-0.35, -0.75, 0.5])[0], m0(EDGE(b, [-0.35, -0.75, 0.5])[1])] });
const KEEPER = { ground_slam: { base: 'ground_slam', tail: true, from: 1.63, blend: 0.2, keys: [
  { t: 0, ...KG }, { t: 1.63, ...KG, hips: [14, -10, 0], root: [-0.03, -0.42, 0], spine: [20, -6, 0], spine2: [16, -4, 0], neck: [-4, 0, 0], head: [-14, 6, 0], ...SHAFT([-0.05, -0.8, 0.6], [0.1, 1.02, 0.6], [-0.18, 0.78, 0.72]) },
  { t: 1.94, ...KG, hips: [14, -10, 0], root: [-0.03, -0.43, 0], spine: [20, -6, 0], spine2: [16, -4, 0], neck: [-6, 0, 0], head: [-16, 6, 0], ...SHAFT([-0.05, -0.8, 0.6], [0.06, 1.0, 0.6], [-0.16, 0.76, 0.74]) },
  { t: 2.18, ...KG, hips: [2, -14, 0], root: [-0.03, -0.22, -0.1], spine: [2, -6, 0], spine2: [-2, -4, 0], neck: [2, 0, 0], head: [-2, 8, 0], ...SHAFT([-0.05, -0.62, 0.78], [0.1, 1.36, 0.42], [-0.22, 1.14, 0.52]) },
  { t: 2.38, ...KG, hips: [0, -20, 0], root: [-0.01, -0.13, -0.04], spine: [0, -4, 0], spine2: [0, 0, 0], neck: [2, 4, 0], head: [2, 12, 0], ...SHAFT([-0.35, -0.3, 0.88], [0.02, 1.4, 0.56], [-0.42, 1.24, 0.3]) },
  { t: 2.6, ...KG, hips: [0, -30, 0], root: [0, -0.13, 0], spine: [6, 0, 0], spine2: [6, 0, 0], neck: [4, 6, 0], head: [4, 16, 0], ...SHAFT([-0.5, -0.5, 0.7], [-0.05, 1.32, 0.62], [-0.55, 1.2, 0.0]) }] } };
/** the same motion for a smaller or larger body: only the places of the hands change */
const sized = (T, k) => { const o = {}; for (const n in T) o[n] = { ...T[n], keys: T[n].keys.map((q) => ({ ...q, L: q.L.map((v) => v * k), R: q.R.map((v) => v * k) })) }; return o; };
/** hands and feet for a body of another size, with other things in the hand (o: poses laid over every key) */
const fitted = (T, k, o) => { const r = {}, m = (v) => v.map((x) => x * k); for (const n in T) r[n] = { ...T[n], keys: T[n].keys.map((q) => { const w = { ...q, ...o }; for (const s of ['L', 'R', 'FL', 'FR']) if (w[s]) w[s] = m(w[s]); return w; }) }; return r; };
const NARROW = { FL: [0.15, 0.14, 0.05], FR: [-0.17, 0.14, -0.16], toeR: 25, toeL: 10 };
const LIMP = { ...NARROW, aimR: null }, dead = fitted(HURT, 1, LIMP); dead.hit_heavy = dead.hit_light; dead.hit_heavy_r = dead.hit_light_r; delete dead.hit_light; delete dead.hit_light_r;
const TABLE = { skeleton_soldier: HURT, skeleton_mage: fitted(HURT, 1.04, { ...NARROW, aimR: EDGE([0.35, -0.9, -0.25], [0.2, 0.1, 0.95]) }), plague_corpse: dead, gravekeeper_armor: KEEPER, sera: GUEST, nun: SISTER, nun_old: SISTER, agnes: sized(LEADER, 1.66 / 1.64), nun_young: sized(YOUNG, 1.52 / 1.64), camilla: STILL, elsebeth: BRIDE, elsebeth_old: BRIDE, ghost_nun: DEAD, mirror_maid: MAID };

/** the motions of this one body: { name: clip } (empty for a body that has none). lib = the clips it already has (the doll's legs come from there) */
export function bodyClips(id, rig, model, lib = null) {
  const out = {}, T = TABLE[id];
  for (const a of model.anims ?? []) if (a.extras) { const c = clipFromAnim(rig, a, { name: a.name, loop: !!a.extras.loop, rootRel: !a.extras.loop }); c.meta = { ...a.extras }; c.events = []; c.own = true; out[a.name] = c; }
  if (out.sit_drink && !out.sit_idle) out.sit_idle = out.sit_drink;   // (the youngest sits with her bowl: a row's pose 'sit')
  if (T) for (const k in T) { const c = T[k].tail ? tail(rig, k, lib && lib[T[k].base], T[k]) : T[k].base ? (lib ? under(rig, k, T[k].base === k && out[k] ? out[k] : lib[T[k].base], T[k]) : null) : pose2clip(rig, k, T[k]); if (c) out[k] = c; }
  if (T) { const P = new CPose(); P.clear(); applyPose(rig, P); }
  return out;
}
