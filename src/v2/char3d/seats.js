// v2 char3d - SOMEBODY AT A TABLE (PIECE 2, chapter 2's two suppers and the inn). docs/v2/ANIM_LIBRARY.md 14
// The library's sit_idle is one body's seat: laid on another body it hangs over the bench or squats before it, and it bends over the knees. Here every body sits by its own bones:
// the hips on the bench, the soles flat on the floor (a long leg goes forward under the board, a short one hangs straight), the back upright, the wrists on the board beside the bowl.
//   seatOf(a3, kind, where) -> the name of the motion in that body's own table of clips; made once per model, about a millisecond, always under a cut or at a load
//     kind   'board' both forearms on the board, he listens · 'bowl' both hands at the bowl · 'eat' the right hand goes to the mouth now and then · 'hands' hands folded at the edge, the head bowed ·
//            'talk' one hand opens over the board · 'cup' the right hand has lifted a cup and stays there (the stopped evening)
//     where  { bench: 29, board: 43, edge: 18 } world px: the tops of bench and board over the floor, and how far before the hips the board begins. The figure stands (x, z) where its hips are
// A clip made here carries `sit: true`: play/motion.js leaves the legs of such a pose alone (the standing correction lifted the pelvis until the legs were stretched: he hovered over the bench)
import { CPose, applyPose } from './skel.js';
import { pose2clip } from './clips2.js';

const U = 1 / 58, FLESH = 5.2;   // px between the top of the bench and the joint of the hip
const at = (rig, k) => { const o = rig.key.get(k) * 16; return [rig.world[o + 12], rig.world[o + 13], rig.world[o + 14]]; };

/** key poses of one kind. b = board, e = edge (m), k = how large this body is against the hunter (hands and lean) */
// HANDS: how the hands lie (fingers, palm; clips2.js aimL, aimR): flat on the board · round a bowl · one laid on the other · held out open
const two = (f, p) => ({ aimL: [[-f[0], f[1], f[2]], [-p[0], p[1], p[2]]], aimR: [f, p] }), FLAT = two([0.42, -0.1, 0.9], [0.1, -1, 0]), ROUND = two([0.3, -0.12, 0.95], [0.9, 0.12, -0.35]), LAID = two([0.88, -0.02, 0.46], [0, -1, 0]), GIVE = [[-0.12, 0.12, 0.97], [0.5, 0.85, -0.05]];
const NEAR = 0.14, BENT = 11;   // MEND 2: how far before the middle of the bench one sits at a table (m), how far one bends over it (degrees): so the elbows are bent and the lap is under the board
const KINDS = {
  board: (b, e) => ({ dur: 7.2, keys: [
    { t: 0, ...FLAT, L: [0.075 + 0.02, b + 0.034, e + 0.085], R: [-0.12, b + 0.034, e + 0.1] },
    { t: 1.6, ...FLAT, L: [0.075 + 0.02, b + 0.034, e + 0.085], R: [-0.12, b + 0.034, e + 0.1], spine2: [4, 2, 0], head: [3, 4, 1] },
    { t: 3.2, ...FLAT, L: [0.075 + 0.02, b + 0.034, e + 0.085], R: [-0.135, b + 0.036, e + 0.11], spine: [8, 0, 0], spine2: [5, 0, 0], head: [9, -2, 0] },
    { t: 5.2, ...FLAT, L: [0.07 + 0.02, b + 0.034, e + 0.09], R: [-0.12, b + 0.034, e + 0.1], spine: [6, -2, 0], head: [2, -5, -1] },
    { t: 7.2, ...FLAT, L: [0.075 + 0.02, b + 0.034, e + 0.085], R: [-0.12, b + 0.034, e + 0.1] }] }),
  // MEND 2: the left hand round the bowl, the right forearm along the edge of the board; a look into the soup, a look up at who speaks (both arms were pushed straight out: he sat too far from the board)
  bowl: (b, e) => { const H = { L: [0.135, b + 0.058, e + 0.07], aimL: ROUND.aimL, R: [-0.2, b + 0.036, e + 0.05], aimR: [[0.82, -0.05, 0.57], [0.05, -1, 0.05]], poleL: [1, -0.5, -0.5], poleR: [-1, -0.5, -0.5] }; return { dur: 7.4, keys: [{ t: 0, ...H, head: [12, 0, 0] }, { t: 1.6, ...H, head: [15, 3, 0], spine: [BENT + 2, 0, 0] }, { t: 2.8, ...H, head: [0, 6, 2], spine2: [4, 1, 0] }, { t: 4.4, ...H, R: [-0.19, b + 0.036, e + 0.065], head: [1, 9, 1], spine2: [5, 2, 0] }, { t: 5.8, ...H, head: [4, -4, 0], spine2: [5, -1, 0] }, { t: 7.4, ...H, head: [12, 0, 0] }] }; },
  eat: (b, e, m) => { const L = [0.135, b + 0.058, e + 0.07], aimL = ROUND.aimL, D = { L, aimL, R: [-0.1, b + 0.16, e + 0.13], handR: [0, 20, 0], head: [14, 0, 0], spine: [BENT + 3, 0, 0] }, M = { L, aimL, R: [-0.07, m[1] - 0.06, m[2] + 0.03], handR: [-40, 40, 0], poleR: [-1, -0.7, 0], head: [6, 0, 0], spine: [BENT + 2, 0, 0] }, Q = { L, aimL, R: [-0.13, b + 0.06, e + 0.09], handR: [0, 24, 0], head: [2, 4, 0] };
    return { dur: 8.4, keys: [{ t: 0, ...D }, { t: 0.7, ...D, R: [-0.09, b + 0.13, e + 0.15] }, { t: 1.7, ...M }, { t: 2.2, ...M, head: [8, 0, 0] }, { t: 3.2, ...D }, { t: 4.4, ...Q }, { t: 6.6, ...Q, head: [0, 9, 1] }, { t: 7.7, ...D, head: [8, 3, 0] }, { t: 8.4, ...D }] }; },
  hands: (b, e, m, q) => { const H = { L: [0.07, q.lap + 0.035, q.kz * 0.5 + NEAR], R: [-0.065, q.lap + 0.06, q.kz * 0.48 + NEAR], ...LAID, poleL: [1, -0.4, -0.7], poleR: [-1, -0.4, -0.7], head: [16, 0, 0], neck: [4, 0, 0], spine: [5, 0, 0] }; return { dur: 6.8, keys: [{ t: 0, ...H }, { t: 1.9, ...H, head: [19, 0, 1], spine2: [5, 0, 0] }, { t: 3.5, ...H, head: [4, -4, 0], neck: [0, 0, 0] }, { t: 5, ...H, head: [2, 5, 0], neck: [0, 0, 0] }, { t: 6.8, ...H }] }; },   // (in her lap: they lay crossed on bare wood)
  talk: (b, e) => { const S = { ...FLAT, L: [0.1, b + 0.034, e + 0.08], R: [-0.13, b + 0.034, e + 0.09] }; return { dur: 5.6, keys: [{ t: 0, ...S }, { t: 0.7, ...S, R: [-0.16, b + 0.19, e + 0.07], aimR: GIVE, head: [2, 4, 0] }, { t: 1.5, ...S, R: [-0.19, b + 0.16, e + 0.09], aimR: GIVE, head: [6, -2, 0], spine2: [5, 0, 0] }, { t: 2.4, ...S, R: [-0.15, b + 0.1, e + 0.1], head: [3, 3, 0] }, { t: 3.4, ...S, head: [8, 0, 0] }, { t: 5.6, ...S }] }; },
  // MEND 3: a small thing held up between the fingers of the right hand, the left on the board: he looks at it, then across the table
  holdup: (b, e) => { const H = { ...FLAT, L: [0.1, b + 0.034, e + 0.08], R: [-0.11, b + 0.24, e + 0.07], aimR: [[0.3, 0.86, 0.4], [0.75, -0.2, -0.62]], poleR: [-1, -0.9, -0.2] }; return { hands: [0.72, 0.1], dur: 5.4, keys: [{ t: 0, ...H, head: [8, -8, 0] }, { t: 1.4, ...H, R: [-0.1, b + 0.25, e + 0.08], head: [10, -10, 0] }, { t: 2.4, ...H, R: [-0.1, b + 0.25, e + 0.12], head: [0, 4, 0] }, { t: 4.2, ...H, R: [-0.1, b + 0.245, e + 0.11], head: [2, 2, 1] }, { t: 5.4, ...H, head: [8, -8, 0] }] }; },
  // a cord between the two fists over the board, the head bent over it: drawn tight, let go, tight again; a look up at who speaks (held.js 'cord')
  knot: (b, e, m, q) => { const H = { spine: [2, 0, 0], spine2: [2, 0, 0], L: [0.142, b + 0.25, e + 0.004], R: [-0.142, b + 0.25, e + 0.004], aimL: [[-0.82, -0.2, 0.54], [-0.4, -0.72, -0.57]], aimR: [[0.82, -0.2, 0.54], [0.4, -0.72, -0.57]], poleL: [1, -0.6, -0.4], poleR: [-1, -0.6, -0.4], head: [15, 0, 0], neck: [6, 0, 0] }, W = { ...H, L: [0.15, b + 0.264, e], R: [-0.15, b + 0.264, e] }; return { hands: [0.94, 0.94], dur: 6.2, keys: [{ t: 0, ...H }, { t: 0.7, ...W, head: [17, 0, 2] }, { t: 1.3, ...H, head: [17, 3, 1] }, { t: 2, ...W, head: [16, 0, 0] }, { t: 2.9, ...H, head: [1, -3, 0], neck: [0, 0, 0] }, { t: 4.4, ...H, head: [2, 3, 2], neck: [0, 0, 0] }, { t: 5.2, ...W, head: [16, 0, 0] }, { t: 6.2, ...H }] }; },
  // MEND 2: the child asleep on a bench, on a sill: straight against what is behind her, the knees and the feet together, the hands in her lap (on the blanket, held.js), the chin on her breast. 'wake' = the same seat, the head up: she has just been spoken to
  nap: (b, e, m, q) => { const H = { ...LAID, L: [0.075, q.lap + 0.088, q.kz * 0.62 - q.bk], R: [-0.06, q.lap + 0.112, q.kz * 0.6 - q.bk], poleL: [1, -0.5, -0.4], poleR: [-1, -0.5, -0.4], spine: [-3, 0, 0], spine2: [3, 0, 2], neck: [16, 0, 6], head: [26, -4, 10], FL: [0.075, q.fy, q.fz + 0.02 - q.bk], FR: [-0.075, q.fy, q.fz - q.bk], toeL: 3, toeR: 5, kneeL: [-0.06, 1, 0.9], kneeR: [0.06, 1, 0.9], root: [0, q.root, q.back] }; return { dur: 5.2, keys: [{ t: 0, ...H }, { t: 2.3, ...H, neck: [15, 0, 6], head: [24, -4, 10], spine2: [2, 0, 2] }, { t: 5.2, ...H }] }; },
  wake: (b, e, m, q) => { const N = KINDS.nap(b, e, m, q).keys[0], H = { ...N, neck: [0, 0, 2], head: [-9, 5, 4] }; return { dur: 5.6, keys: [{ ...H, t: 0 }, { ...H, t: 1.7, head: [-6, -5, 2] }, { ...H, t: 3.4, head: [-11, 3, 5] }, { ...H, t: 5.6 }] }; },
  cup: (b, e, m) => { const H = { L: [0.12, b + 0.034, e + 0.07], aimL: FLAT.aimL, R: [-0.13, m[1] - 0.1, m[2] + 0.1], aimR: [[0.55, 0.25, 0.8], [0.75, 0.1, -0.6]], poleR: [-1, -0.8, 0.1], head: [2, 0, 0], spine: [5, 0, 0] }; return { dur: 5, keys: [{ t: 0, ...H }, { t: 2.5, ...H, R: [-0.13, m[1] - 0.095, m[2] + 0.095], head: [3, 0, 0] }, { t: 5, ...H }] }; },
};

/** the motion `kind` of the body a3 (a rig with its table of clips) */
// BODIES2: a thing that takes an arm (a shield, a fork, a pot: rig.hold) must not bend the pose while it is worked out: Bran's left wrist lay under the board
export function seatOf(a3, kind, where = null) {
  const C = a3.asset.clips, bench = where?.bench ?? 29, board = where?.board ?? 43, edge = where?.edge ?? 18, name = 'seat_' + kind + (where?.back ? '_b' + where.back : '') + (bench === 29 && board === 43 && edge === 18 ? '' : '_' + bench + '_' + board + '_' + edge);
  if (C[name] === undefined) {
    const rig = a3.rig, held = rig.hold ?? null, was = (rig.hold = null, rig.put()), P = new CPose(); P.clear(); applyPose(rig, P); const s = U * 58 / (a3.scale ?? 58), R = (k) => at(rig, k), hip = R('uplegL'), knee = R('legL'), foot = R('footL'), hh = (bench + FLESH) * s, dy = hh - hip[1], l1 = Math.hypot(knee[0] - hip[0], knee[1] - hip[1], knee[2] - hip[2]), l2 = Math.hypot(foot[0] - knee[0], foot[1] - knee[1], foot[2] - knee[2]);
    const b = board * s, e = edge * s, top = Math.min(hh - 0.05, b - 0.16), ky = Math.min(foot[1] + l2 - 0.004, Math.max(top, hh - 0.12)), kz = Math.sqrt(Math.max(0.01, l1 * l1 - (ky - hh) ** 2)), fz = kz + Math.sqrt(Math.max(0, l2 * l2 - (ky - foot[1]) ** 2));   // the knee under the board: a leg too long to stand upright there goes forward
    const head = R('head'), lean = 0.24, m = [0, head[1] + dy + 0.02, (head[1] - hip[1]) * lean + 0.12 + NEAR];
    const x = Math.abs(hip[0]) + 0.012, K = KINDS[kind](b, e, m, { lap: hh + 0.075, kz, fz, fy: foot[1], root: dy / rig.restHipY, bk: (where?.back ?? 0) * s, back: -(where?.back ?? 0) * s / rig.restHipY }), near = kind === 'nap' || kind === 'wake' ? 0 : NEAR, base = { root: [0, dy / rig.restHipY, near / rig.restHipY], spine: [BENT, 0, 0], spine2: [3, 0, 0], neck: [-2, 0, 0], head: [6, 0, 0], FL: [x, foot[1], fz + 0.01 + near], FR: [-x - 0.006, foot[1], fz - 0.045 + near], toeL: 8, toeR: 10, poleL: [0.9, -0.55, -0.5], poleR: [-0.9, -0.55, -0.5], handL: [0, -18, 0], handR: [0, 18, 0] };
    const c = pose2clip(rig, name, { dur: K.dur, loop: true, hands: K.hands, keys: K.keys.map((q) => ({ ...base, ...q })) }); c.sit = true; C[name] = c; rig.hold = held; rig.back(was);
  }
  if (a3.anim.clips !== C && a3.anim.clips[name] === undefined) a3.anim.clips[name] = C[name];
  return name;
}

/**
 * MEND 2: on the ground, each by the bones of this body: k = this body against the hunter, up = its thigh, sh = its shin, fy = the ankle over the sole
 *   cower   a woman on both knees: the thighs upright, so that her skirt falls straight to the ground (one knee up held it out like a board), the hands clasped at her breast, a look up now and then
 *   fret    a woman who stands: the feet close together, the hands clasped at her breast, a look over her shoulder (12-24: on both knees she read as a very small woman from the game's distance)
 *   hurt    a man who has sat down on the stones: one leg out, one knee up, a hand behind him on the ground, the other arm held out to her who binds it
 *   tend    she on one knee before him, both hands at his arm
 */
const FLOOR = {
  cower: ({ up, sh, k }) => { const h = up + 0.075, F = { root: h, FL: [0.1, 0.085, -sh + 0.05], FR: [-0.1, 0.085, -sh + 0.02], kneeL: [0.1, -0.35, 1], kneeR: [-0.1, -0.35, 1], toeL: -6, toeR: -6, L: [0.095, h + 0.3 * k, 0.2], R: [-0.09, h + 0.27 * k, 0.232], aimL: [[-0.9, 0.38, 0.12], [-0.12, 0.05, -1]], aimR: [[0.9, 0.38, 0.14], [0.12, 0.05, -1]], poleL: [0.8, -0.9, -0.1], poleR: [-0.8, -0.9, -0.1], spine: [9, 0, 0], spine2: [9, 0, 0], neck: [8, 0, 0], head: [12, 0, 3] }; return { dur: 6.4, keys: [{ t: 0, ...F }, { t: 1.5, ...F, spine2: [11, 0, 0], head: [14, 3, 4] }, { t: 2.7, ...F, spine2: [5, 0, 0], neck: [-2, 0, 0], head: [-8, -5, 2] }, { t: 4.4, ...F, spine2: [6, 0, 0], neck: [-2, 0, 0], head: [-6, 6, 1] }, { t: 5.5, ...F, head: [10, 0, 3] }, { t: 6.4, ...F }] }; },
  fret: ({ fy, k, y0 }) => { const h = y0 - 0.02, F = { root: h, FL: [0.085, fy, -0.02], FR: [-0.08, fy, 0.05], kneeL: [0.1, 0, 1], kneeR: [-0.1, 0, 1], L: [0.095, h + 0.3 * k, 0.2], R: [-0.09, h + 0.27 * k, 0.232], aimL: [[-0.9, 0.38, 0.12], [-0.12, 0.05, -1]], aimR: [[0.9, 0.38, 0.14], [0.12, 0.05, -1]], poleL: [0.8, -0.9, -0.1], poleR: [-0.8, -0.9, -0.1], spine: [3, 0, 0], spine2: [5, 0, 0], neck: [6, 0, 0], head: [6, 0, 3] }; return { dur: 7.2, keys: [{ t: 0, ...F }, { t: 1.6, ...F, spine2: [7, 2, 0], head: [9, 4, 4] }, { t: 2.9, ...F, spine2: [3, -4, 0], neck: [0, -8, 0], head: [-3, -16, 1] }, { t: 4.3, ...F, spine2: [3, -3, 0], neck: [0, -6, 0], head: [-2, -13, 2] }, { t: 5.6, ...F, spine2: [4, 2, 0], head: [2, 5, 1] }, { t: 7.2, ...F }] }; },
  hurt: ({ up, sh, fy, k }) => { const h = 0.12, F = { root: h, FL: [0.36, 0.075, up + sh - 0.1], FR: [-0.15, fy, 0.42 * k], kneeL: [0.35, 1, 0.2], kneeR: [-0.2, 1, 0.5], toeL: 18, toeR: 10, L: [0.11, h + 0.38 * k, 0.38], R: [-0.36, 0.055, -0.3], aimL: [[-0.55, 0.05, 0.85], [-0.2, 0.95, 0.1]], aimR: [[-0.4, -0.12, -0.9], [0, -1, 0]], poleL: [0.9, -0.8, -0.1], poleR: [-0.6, 0.1, -1], spine: [-15, 4, 0], spine2: [-3, 4, 0], neck: [10, 0, 0], head: [10, 0, -4] }; return { dur: 5.8, keys: [{ t: 0, ...F }, { t: 1.3, ...F, spine2: [-1, 4, 0], head: [16, 4, -5] }, { t: 2.8, ...F, spine2: [-5, 4, 0], head: [2, -3, -2] }, { t: 4.3, ...F, spine2: [-2, 4, 0], head: [5, 3, -3] }, { t: 5.8, ...F }] }; },
  tend: ({ up, sh, fy, k }) => { const h = up + 0.075, F = { root: h, FL: [0.13, fy, up * 0.95], FR: [-0.12, 0.1, -sh + 0.06], kneeL: [0.12, 0.6, 1], kneeR: [-0.12, -0.35, 1], toeL: 6, toeR: -4, L: [0.06, h + 0.055 * k, 0.46 * k], R: [-0.12, h - 0.01 * k, 0.46 * k], aimL: [[-0.75, -0.1, 0.65], [-0.15, -0.97, 0]], aimR: [[0.35, 0.05, 0.93], [0.25, 0.95, 0]], poleL: [0.9, -0.8, 0], poleR: [-0.9, -0.8, 0], spine: [17, 0, 0], spine2: [10, 0, 0], neck: [6, 0, 0], head: [10, 0, 0] }; return { dur: 5.2, keys: [{ t: 0, ...F }, { t: 1, ...F, L: [0.03, h + 0.06 * k, 0.44 * k], head: [13, 0, 0] }, { t: 1.8, ...F, L: [0.09, h + 0.06 * k, 0.46 * k], head: [12, 2, 0] }, { t: 3, ...F, head: [-4, 0, 0], neck: [2, 0, 0] }, { t: 4.2, ...F, L: [0.05, h + 0.055 * k, 0.46 * k], head: [8, 0, 0] }, { t: 5.2, ...F }] }; },
};
/** the motion `way` of the body a3 on the ground -> its name in that body's table */
export function floorOf(a3, way) {
  const C = a3.asset.clips, name = 'floor_' + way; if (C[name] === undefined) {
    const rig = a3.rig, held = rig.hold ?? null, was = (rig.hold = null, rig.put()), P = new CPose(); P.clear(); applyPose(rig, P); const hip = at(rig, 'uplegL'), knee = at(rig, 'legL'), foot = at(rig, 'footL'), d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const F = FLOOR[way]({ y0: hip[1], up: d(hip, knee), sh: d(knee, foot), fy: foot[1], k: (rig.maxY - rig.minY) / 1.8 });
    const c = pose2clip(rig, name, { dur: F.dur, loop: true, keys: F.keys.map((q) => ({ ...q, root: [0, (q.root - hip[1]) / rig.restHipY, 0] })) }); c.sit = true; C[name] = c; rig.hold = held; rig.back(was);
  }
  if (a3.anim.clips !== C && a3.anim.clips[name] === undefined) a3.anim.clips[name] = C[name];
  return name;
}
