// v2 char3d - HANDS THAT OPEN AND CLOSE. docs/v2/ANIM_LIBRARY.md 15
// tools/v2/hands_bake.py gives a body real hands with three joints each: <Side>HandFingers1 (the knuckles), <Side>HandFingers2 (the middle joints), <Side>HandThumb. The clips know nothing of them.
// Here is what they do: one number a hand (0 = open, 0.35 = relaxed, 0.6 = loosely closed, 1 = fist) and one for GRIP (round a handle), eased over about 0.15 s.
//   handsOf(rig)            the hands of a body, or null when its model has none (kept as rig.hands)
//   handsStep(H, anim, dt)  once a tick, before the pose: what the hands should do now (PoseAnimator.update, game/anim.js)
//   handsPose(rig, H)       writes the joints into the finished pose (Rig.poseJ, like the robe of gown.js), so every way of posing a body has them: people, the stopped, films, the table, the tools
//   fistOf(rig, side, out)  the middle of what this hand holds, in the hand bone's own space (rope.js, the thing in the left hand)
// Nothing is allocated after the first call; numbers live in fields. A body without finger joints pays one comparison.
/** degrees at the four states: F1, F2 = a bend of the knuckles and of the middle joints away from the rest shape (which is the relaxed hand) · T = the thumb, a turn vector in the hand's own axes (x = out of the back, y = towards the fingers, z = towards the thumb; right hand) */
export const HAND = {
  at: [0, 0.35, 0.6, 1], F1: [-15, 0, 20, 70], F2: [-26, 0, 26, 96], T: [[10.9, 3.2, -5.4], [0, 0, 0], [-7.5, -32.3, 5.4], [-18.1, -82.2, 50.6]],
  grip: { F1: 45, F2: 58, T: [-17.5, -70, 51] },
  staff: { F1: 64, F2: 58, T: [-7.5, -32.3, 5.4] },   // round something as thick as a wrist (a weapon's grip with `thick: 1`): the fingers reach half round it, the thumb lies along it
};
const LOOSE = 0.38;   // MEND K4: Bran before the hammer is lent to him (cast.js bare): in no stance does the empty right hand stay a closed fist
const SAY = -1, GRIP = 2;   // SAY = open while the hand is away from the body, relaxed on the way back · GRIP = round something
/** what a clip asks of the hands: [right, left] (a clip may carry `hands: [r, l]` itself). A name that is not here: relaxed */
const CLIP = {
  talk1: [SAY, SAY], talk2: [SAY, SAY], talk3: [SAY, 0.42], cheer: [0.04, 0.04], wave: [SAY, SAY], point: [SAY, 0.4], bow: [SAY, SAY], lantern_talk: [SAY, SAY], seat_talk: [SAY, 0.15],
  run: [0.62, 0.62], sprint: [0.75, 0.75], roll: [0.8, 0.8], backhop: [0.6, 0.6], jump: [0.5, 0.5], air: [0.3, 0.3], land: [0.45, 0.45], guard_walk: [0.9, 0.9], idle_combat: [0.75, 0.75], run_stop: [0.5, 0.5], backstep: [0.6, 0.6],
  atk1: [1, 0.8], atk2: [1, 0.8], atk2_fore: [1, 0.8], atk3: [1, 0.8], combo_a1: [1, 0.8], combo_a2: [1, 0.8], combo_a3: [1, 0.8], heavy: [1, 1], thrust: [1, 0.8], stab: [1, 0.8], launcher: [1, 0.8], charged: [1, 0.8], whip_lash: [1, 0.8], plunge: [1, 1], block: [1, 1], block_hit: [1, 1], parry: [1, 0.8],
  hit_light: [0.55, 0.45], hit_heavy: [0.6, 0.4], stagger: [0.5, 0.4], stagger_r: [0.4, 0.5], stun: [0.2, 0.2], launched: [0.2, 0.2], knockdown: [0.3, 0.3], cast_quick: [0.1, 0.1], cast_channel: [0.05, 0.05], cast_channel_end: [0.25, 0.25], cast_big: [0.1, 0.1], cast_raise: [0.05, 0.4], cast_sweep: [0.1, 0.1],
  kneel_down: [0.5, 0.5], kneel_up: [0.45, 0.45], pickup: [0.45, 0.45], pull_rope: [GRIP, GRIP], push: [0.04, 0.04], open_door: [0.7, 0.4], carry: [0.3, 0.3], bell_pull: [GRIP, GRIP], sit_idle: [0.25, 0.25],
  seat_board: [0.15, 0.15], seat_bowl: [0.42, 0.42], seat_eat: [0.72, 0.42], seat_hands: [0.25, 0.25], seat_cup: [0.66, 0.25],
  stand_b: [0.4, 0.22], stand_c: [0.45, 0.45], fold_hands: [0.15, 0.15], prayer_first: [0.15, 0.15], pack: [0.4, 0.4],
};
const CLIP0 = [0.35, 0.35], BASE = /^(seat_[a-z]+)_\d/, D2 = 0.0087266;
/** the clip's own wish, looked up once a clip (_hc = whose answer it is: a clip made from another by copying its fields must ask again) */
function wishOf(c) { if (c._hc !== c) { c._hands = c.hands ?? CLIP[c.name] ?? CLIP[BASE.exec(c.name ?? '')?.[1]] ?? CLIP0; c._hc = c; } return c._hands; }
class Hand {
  constructor(rig, s, f1, f2, th) {
    this.h = rig.key.get('hand' + s); this.f1 = f1; this.f2 = f2; this.th = th; this.m = s === 'R' ? 1 : -1; this.G = HAND.grip; this.side = s === 'R' ? 0 : 1; this.s = 0.35; this.g = 0.5; this.g = 0; this.a = 0.5; this.b = 0.5; this.x = 0.5; this.y = 0.5; this.z = 0.5; this.q = new Float32Array(12);
    this.fist = rig.model.nodes[f1].extras?.grip ?? [0, 7.8, 0]; this.bend(rig);
  }
  /** state and grip -> the three joints' turns */
  bend(rig) {
    const A = HAND.at, s = this.s, i = s < A[1] ? 0 : s < A[2] ? 1 : 2, k = (s - A[i]) / (A[i + 1] - A[i]), g = this.g, G = this.G, m = this.m, P = HAND.T[i], N = HAND.T[i + 1], u = 1 - g;
    this.a = (HAND.F1[i] + (HAND.F1[i + 1] - HAND.F1[i]) * k) * u + G.F1 * g; this.b = (HAND.F2[i] + (HAND.F2[i + 1] - HAND.F2[i]) * k) * u + G.F2 * g;
    this.x = (P[0] + (N[0] - P[0]) * k) * u + G.T[0] * g; this.y = ((P[1] + (N[1] - P[1]) * k) * u + G.T[1] * g) * m; this.z = ((P[2] + (N[2] - P[2]) * k) * u + G.T[2] * g) * m;
    const R = rig.restR, q = this.q; let r = this.f1 * 4, sn = Math.sin(this.a * D2) * m, cs = Math.cos(this.a * D2);   // rest · a turn about the joint's own z
    q[0] = R[r] * cs + R[r + 1] * sn; q[1] = R[r + 1] * cs - R[r] * sn; q[2] = R[r + 2] * cs + R[r + 3] * sn; q[3] = R[r + 3] * cs - R[r + 2] * sn;
    r = this.f2 * 4; sn = Math.sin(this.b * D2) * m; cs = Math.cos(this.b * D2); q[4] = R[r] * cs + R[r + 1] * sn; q[5] = R[r + 1] * cs - R[r] * sn; q[6] = R[r + 2] * cs + R[r + 3] * sn; q[7] = R[r + 3] * cs - R[r + 2] * sn;
    const l = Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z), t = l > 1e-4 ? Math.sin(l * D2) / l : 0, bx = this.x * t, by = this.y * t, bz = this.z * t, bw = Math.cos(l * D2); r = this.th * 4; const ax = R[r], ay = R[r + 1], az = R[r + 2], aw = R[r + 3];
    q[8] = aw * bx + ax * bw + ay * bz - az * by; q[9] = aw * by - ax * bz + ay * bw + az * bx; q[10] = aw * bz + ax * by - ay * bx + az * bw; q[11] = aw * bw - ax * bx - ay * by - az * bz;
  }
}
export function handsOf(rig) {
  const N = rig.model.nodes, find = (n) => N.findIndex((q) => q.name === n), H = [];
  for (const [s, n] of [['R', 'Right'], ['L', 'Left']]) { const a = find(n + 'HandFingers1'), b = find(n + 'HandFingers2'), t = find(n + 'HandThumb'); if (a < 0 || b < 0 || t < 0 || rig.key.get('hand' + s) === undefined) return null; H.push(new Hand(rig, s, a, b, t)); }
  return { R: H[0], L: H[1], a3: null, fresh: true, hips: rig.key.get('hips') ?? -1, chest: rig.key.get('spine2') ?? -1, k: (rig.maxY - rig.minY) / 1.8 };   // a3 = whose body it is (cast.js): what it holds
}
/** how far this hand is held out from the body, 0 .. 1: forward of the hips and not hanging, or raised over the shoulder (the pose of the tick before) */
function away(rig, H, h) {
  if (H.hips < 0 || H.chest < 0) return 1; const W = rig.world, a = h.h * 16, p = H.hips * 16, c = H.chest * 16, k = H.k, y = (W[a + 13] - W[p + 13]) / k, x = Math.abs(W[a + 12] - W[p + 12]) / k; let z = (W[a + 14] - (W[p + 14] + W[c + 14]) * 0.5) / k; if (x > 0.3) z += (x - 0.3) * 0.8;
  let u = (z - 0.22) / 0.09, v = (y + 0.06) / 0.12; u = u < 0 ? 0 : u > 1 ? 1 : u; v = v < 0 ? 0 : v > 1 ? 1 : v; u *= v; const o = (y - 0.42) / 0.12; return o > u ? (o > 1 ? 1 : o) : u;
}
export function handsStep(H, anim, dt) {
  const c = anim.cur; if (c === null) return; const rig = anim.rig, w = wishOf(c), a = H.a3, k = H.fresh ? 1 : dt > 0.2 ? 1 : 1 - Math.exp(-dt * 19);
  for (let i = 0; i < 2; i++) {
    const h = i === 0 ? H.R : H.L, q = w[i], held = a !== null && a.palm !== 1 && (i === 0 ? (a.weapon !== null && a.bare !== true) || a.grasp === 1 : a.off !== null) || q === GRIP, g = held ? 1 : 0; let s = held ? 0.6 : a !== null && a.palm === 1 ? 0.52 : q === SAY ? 0.35 - 0.33 * away(rig, H, h) : q; if (s > 1) s = 1; if (i === 0 && g === 0 && s > LOOSE && a !== null && a.bare === true) s = LOOSE;
    if (held && i === 0) { const G = a !== null && a.weapon !== null && a.bare !== true && a.grip.thick === 1 ? HAND.staff : HAND.grip; if (G !== h.G) { h.G = G; h.bend(rig); } }
    const s0 = h.s, g0 = h.g; h.s += (s - s0) * k; h.g += (g - g0) * k; if (Math.abs(h.s - s) < 0.002) h.s = s; if (Math.abs(h.g - g) < 0.002) h.g = g; if (h.s !== s0 || h.g !== g0) h.bend(rig);
  }
  H.fresh = false;
}
function put(rig, j, q, o) { const R = rig.R, r = j * 4; R[r] = q[o]; R[r + 1] = q[o + 1]; R[r + 2] = q[o + 2]; R[r + 3] = q[o + 3]; rig.poseNode(j); }
export function handsPose(rig, H) { for (let i = 0; i < 2; i++) { const h = i === 0 ? H.R : H.L; put(rig, h.f1, h.q, 0); put(rig, h.f2, h.q, 4); put(rig, h.th, h.q, 8); } }
const FIST = [0, 7.8, 0];
/** where a hand holds a thing: a point in the space of its bone (cm). A body with the old hands: 7.8 cm along the bone, the middle of the lump */
export function fistOf(rig, side) { const H = rig.hands; return H === null ? FIST : side === 'L' ? H.L.fist : H.R.fist; }
