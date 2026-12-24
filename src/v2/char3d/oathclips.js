// v2 char3d — the motions of ONE body each for the Dawn Oath (PIECE 4, BODIES): Bran, Gareth, the ember knight, Osvin. Made with clips2.js pose2clip when the model is loaded. docs/v2/ANIM_LIBRARY.md 18
//   bran          shield_plant (0.25 s down behind the planted shield, then held) · shield_ram (the run, bent behind the shield) · guard_run (the run with the shield up)
//   ember_knight  relieve (he goes down on one knee, the sword's point on the floor; 1.5 s) · relieved (loop: the same, he breathes) · rise_again (1.3 s) · rattle (loop: he stands and every plate shakes)
//   gareth        relieve · relieved · rise_again (the axe is laid beside him)
//   osvin         lean (loop: his back against a wall or a post, arms folded, one foot across)
// The places are given for a body of a known height and fitted to this one. Shield and axe find their arm by themselves (oath.js).
import { CPose, applyPose, sampleClip } from './skel.js';
import { pose2clip } from './clips2.js';
import { moreClips, MORE } from './oathclips2.js';

const key = (base) => (t, o = {}, stop = false) => ({ ...base, ...o, t, stop });
// ── Bran (1.88 m; hip joint 0.995, ankle 0.157, shoulder 1.51)
const P0 = { root: [0, -0.07, 0], spine: [6, 0, 0], spine2: [4, 0, 0], head: [-6, 0, 0], FL: [0.2, 0.157, 0.2], FR: [-0.22, 0.157, -0.22], toeL: 8, toeR: 40, R: [-0.4, 1.12, 0.05] };
const P1 = { root: [0, -0.25, -0.06], spine: [16, 0, 0], spine1: [6, 0, 0], spine2: [8, 0, 0], neck: [-6, 0, 0], head: [-16, 0, 0], FL: [0.23, 0.157, 0.13], FR: [-0.24, 0.17, -0.52], toeL: 6, toeR: 34, kneeR: [-0.3, 0.6, 1], R: [-0.4, 0.95, 0.12] };
const P = key(P0), BRAN = { shield_plant: { dur: 1.2, strike: [0.16, 0.26], keys: [P(0), P(0.1, { root: [0, -0.03, 0.03], spine: [2, 0, 0], head: [-4, 0, 0] }), P(0.24, P1, true), P(0.36, { ...P1, root: [0, -0.235, -0.06] }), P(0.7, P1, true), P(1.2, P1, true)] } };
// ── one knee, the head bowed: for a body of 1.80 m (thigh 0.37, shin 0.43, hip joint 0.95)
const K0 = { root: [0, -0.02, 0], spine: [3, 0, 0], head: [6, 0, 0], FL: [0.13, 0.154, 0.06], FR: [-0.13, 0.154, -0.04], toeL: 8, toeR: 12, L: [0.32, 0.92, 0.08], R: [-0.34, 0.92, 0.1] };
const K1 = { root: [0, -0.452, 0], spine: [12, 0, 0], spine1: [6, 0, 0], spine2: [8, 0, 0], neck: [12, 0, 0], head: [22, 0, 0], FL: [0.14, 0.154, 0.34], FR: [-0.13, 0.11, -0.42], kneeL: [0.12, 0.8, 1], kneeR: [-0.12, -0.5, 1], toeL: 6, toeR: -2, L: [0.1, 0.72, 0.36], aimL: [[-0.75, -0.1, 0.6], [0, -1, 0.1]] };
const SWORD = { R: [-0.1, 0.88, 0.42], aimR: [[0.75, -0.05, 0.6], [0.6, -0.05, -0.8]], poleR: [-1, 0.2, 0], L: [0.09, 0.9, 0.42], aimL: [[-0.85, -0.1, 0.45], [-0.45, -0.1, -0.85]], poleL: [1, -0.2, 0] };   // the right fist upside down on the grip (the blade leaves it on the thumb's side), the left over it
const BARE = { R: [-0.16, 0.6, 0.38], aimR: [[0.3, -0.5, 0.8], [0.4, -0.8, -0.3]], L: [0.14, 0.72, 0.4] };
const kneel = (A) => { const D = { ...K1, ...A }; const k = key(K0), d = key(D); return {
  relieve: { dur: 1.6, keys: [k(0), k(0.35, { root: [0, -0.08, -0.02], spine: [8, 0, 0], head: [14, 0, 0] }), d(0.95, { root: [0, -0.43, 0], neck: [4, 0, 0], head: [4, 0, 0] }), d(1.15, {}, true), d(1.6, { neck: [14, 0, 0] }, true)] },
  relieved: { dur: 4.8, loop: true, keys: [d(0, { neck: [14, 0, 0] }), d(1.6, { neck: [14, 0, 0], spine2: [6, 0, 0] }), d(2.6, { neck: [15, 1, 0], head: [23, 0, 1] }), d(4.8, { neck: [14, 0, 0] })] },
  rise_again: { dur: 1.3, keys: [d(0, { neck: [14, 0, 0] }), d(0.3, { neck: [2, 0, 0], head: [-4, 0, 0] }), k(0.85, { root: [0, -0.1, 0.02], spine: [12, 0, 0], spine2: [6, 0, 0] }), k(1.3)] } }; };
// ── the empty armour that shakes: nine small shivers a second, never the same twice in the loop
const SH = [[1.6, -1.2, 0.8], [-1.4, 1.5, -1], [1, 0.8, 1.3], [-1.7, -0.9, -0.6], [0.8, -1.6, 1.1], [-0.9, 1.1, -1.4], [1.5, 0.6, 0.5], [-1.2, -1.3, -0.9]];
const rattle = { dur: 0.88, loop: true, keys: [...Array(9)].map((_, i) => { const a = SH[i % 8], b = SH[(i + 3) % 8], c = SH[(i + 5) % 8], m = (v, k, o) => v.map((x, j) => x * k + (o ? o[j] : 0)); return { t: i * 0.11, root: [0, -0.04 + 0.002 * a[0], 0], FL: [0.2, 0.154, 0.14], FR: [-0.21, 0.154, -0.14], toeL: 10, toeR: 26, spine: m(a, 1, [6, 0, 0]), spine2: m(b, 1.3, [5, 0, 0]), neck: m(c, 1.5, [4, 0, 0]), head: m(a, 2.2, [6, 0, 0]), shoulderL: m(b, 2), shoulderR: m(c, 2), L: [0.36 + 0.008 * a[1], 0.95 + 0.007 * b[0], 0.16 + 0.008 * c[2]], R: [-0.36 + 0.008 * b[1], 0.97 + 0.007 * c[0], 0.18 + 0.008 * a[2]] }; }) };
// ── Osvin (1.76 m): his back against something 0.2 m behind him
const LN = { root: [0, -0.035, -0.09], hips: [-7, 0, 0], spine: [2, 0, 0], spine2: [3, 0, 0], neck: [4, 0, 0], head: [4, 0, 0], FL: [0.13, 0.147, 0.12], FR: [0.02, 0.152, 0.27], toeL: 14, toeR: 6, kneeR: [-0.05, 0.6, 1], L: [-0.13, 1.165, 0.195], R: [0.12, 1.09, 0.235], aimL: [[-0.62, 0.3, -0.5], [0.45, 0, -0.85]], aimR: [[0.8, 0.12, -0.45], [-0.45, 0, -0.85]], poleL: [1, -0.6, 0.1], poleR: [-1, -0.6, 0.1] }, O = key(LN);
const OSVIN = { lean: { dur: 7.2, loop: true, hands: [0.3, 0.4], keys: [O(0), O(1.8, { spine2: [1, 0, 0], head: [2, 5, 1] }), O(3.4, { head: [7, -3, 0] }), O(5.2, { spine2: [1.5, 0, 0], head: [1, -8, -1] }), O(7.2)] } };

const TABLE = { bran: [BRAN, 1], ember_knight: [{ ...kneel(SWORD), rattle }, 1], gareth: [kneel(BARE), 2.4 / 1.8], osvin: [OSVIN, 1] };
const fit = (q, k) => { if (k === 1) return q; const w = { ...q }; for (const s of ['L', 'R', 'FL', 'FR']) if (w[s]) w[s] = w[s].map((x) => x * k); return w; };
/** library clips in which a body with longer or shorter shins hung a few cm over the floor: the hips come down (or up) by what the lowest sole, or the knee he kneels on, misses - key by key, so that he stands on the ground in all of it */
const GROUNDED = ['kneel_down', 'kneel_idle', 'kneel_up', 'guard_walk', 'brute_walk', 'axe_chop', 'shield_combo', 'shield_combo_a', 'shield_combo_b', 'shield_push', 'salute'];
function grounded(rig, c) {
  const P = new CPose(), W = rig.world, K = (k) => rig.key.get(k) * 16, F = [], k = (rig.maxY - rig.minY) / 1.8; P.clear(); applyPose(rig, P); const hip = K('hips');
  for (const s of ['L', 'R']) { const f = K('foot' + s), t = rig.key.has('toe' + s) ? K('toe' + s) : f, a = [W[f + 12], 0, W[f + 14]], b = [W[t + 12], 0, W[t + 14]]; for (const [o, q] of [[f, a], [t, b]]) { const d = [q[0] - W[o + 12], q[1] - W[o + 13], q[2] - W[o + 14]], l = (i) => { const m = W[o + i] ** 2 + W[o + i + 1] ** 2 + W[o + i + 2] ** 2; return (d[0] * W[o + i] + d[1] * W[o + i + 1] + d[2] * W[o + i + 2]) / m; }; F.push([o, l(0), l(4), l(8)]); } }
  const y0 = W[hip + 13]; P.root[1] = 0.1; applyPose(rig, P); const unit = (W[hip + 13] - y0) / 0.1, knees = [K('legL'), K('legR')]; if (!(unit > 0.05)) return c;
  const R = c.root, n = 41, times = new Float32Array(n), pos = new Float32Array(n * 3), off = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = c.duration * i / (n - 1); sampleClip(c, t, P); applyPose(rig, P); let low = 9; for (const [o, x, y, z] of F) { const h = W[o + 13] + W[o + 1] * x + W[o + 5] * y + W[o + 9] * z; if (h < low) low = h; } for (const o of knees) { const h = W[o + 13] - 0.062 * k; if (h < low) low = h; } off[i] = low; times[i] = t; for (let a = 0; a < 3; a++) pos[i * 3 + a] = P.root[a]; }
  for (let i = 0; i < n; i++) { const a = off[c.loop && i === 0 ? n - 2 : Math.max(0, i - 1)], b = off[c.loop && i === n - 1 ? 1 : Math.min(n - 1, i + 1)]; pos[i * 3 + 1] -= (a + off[i] * 2 + b) * 0.25 / unit; }
  return { ...c, root: { times, pos, travel: R ? R.travel : [0, 0] } };
}
/** the motions of this one body: { name: clip } (empty for a body that has none); lib = the clips it already has */
export function oathClips(id, rig, lib) {
  const out = {}, T = TABLE[id]; if (T === undefined) return lib && MORE[id] === 1 ? moreClips(id, rig, lib, out) : out;
  for (const k in T[0]) { const s = T[0][k], c = pose2clip(rig, k, { ...s, keys: s.keys.map((q) => fit(q, T[1])) }); if (c) { c.own = false; if (k !== 'rattle' && k !== 'shield_plant') c.sit = true; out[k] = c; } }
  if (id === 'bran' && lib?.death_front) out.knockdown = { ...lib.death_front, name: 'bran_fall' };   // HAND: when he falls he goes down behind his shield, forward and heavy (the hunter's fall threw 110 kg of man and oak into the air like a leaf)
  if (id === 'bran' && lib?.run) { out.shield_ram = { ...lib.run, name: 'shield_ram' }; out.guard_run = { ...lib.run, name: 'guard_run' }; }
  if (lib) for (const k of GROUNDED) if (lib[k]) out[k] = grounded(rig, lib[k]);
  const P = new CPose(); P.clear(); applyPose(rig, P); return lib && MORE[id] === 1 ? moreClips(id, rig, { ...lib, ...out }, out) : out;
}
