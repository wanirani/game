// v2 char3d — THINGS THAT TAKE AN ARM (PIECE 4, BODIES). docs/v2/ANIM_LIBRARY.md 18
// The clips of the library know nothing of a shield as tall as a chest or of an axe for two hands. This layer comes after the clip's pose and after the feet (it runs inside Rig.poseJ(), as the gown and the
// hands do, and writes only into rig.world: the clip's own turns stay as they are), so every clip of the library can be played by these bodies:
//   'shield'  the left arm carries the shield where the clip's STANCE wants it, the fist round its handle, the elbow behind the wood, its face turned where the stance looks, its upper edge at the eyes when it
//             is raised, its spikes never in the floor; the right hand keeps the hammer clear of it
//   'two'     the right hand leads the axe, the left hand is brought to the shaft (it slides along it to the place the arm can reach best)
// A body has one Hold (rig.hold; null for everybody else: nothing changes for them). Actor3D makes it from CARRIES (game/cast.js). Nothing is allocated after the constructor.
// hold.put = 1: the thing of the right hand stands or lies beside him at hold.P (he sits, he is relieved).
// For the rules: hold.want = 'guard' | 'plant' | 'lean' | ... lays a stance over whatever clip runs ('' = the clip decides). hold.X (the shield's matrix as it is drawn, model space; +Y its upper edge, +Z its face, cm).
const sqrt = Math.sqrt, FIST = 0.078;   // m: from the wrist to the middle of the closed fist (hands.js FIST)

/**
 * p = the fist before the shoulder (m, model space: +x his left, +y up, +z ahead; for a body of 1.88 m) · eye: the height of the fist comes from his eyes (the shield's upper edge stands there), p[1] is ignored
 * n = where the shield looks · u = its upper edge · w = how much the arm obeys (0 = the clip's own arm, the shield turns with the hand) · f = how much its face obeys · sway = how much of the clip's swing stays · turn = how much p and n go round with the chest
 * rate = how fast it gets there (1/s) · H = [the hammer's fist before the right shoulder, or null = the clip's], a = where the hammer points, hw = how much · floor: the fist stands on the shield planted on its spikes
 * lay: the shield lies on the ground, or leans beside him: at = its place from the hips' ground point (m)
 */
const ST = {
  carry: { p: [0.13, -0.42, 0.2], n: [0.84, 0.04, 0.54], u: [0, 1, 0], w: 1, f: 1, sway: 0.2, rate: 12, a: [-0.12, -0.42, 0.9], hw: 0.8 },
  weigh: { p: [0.13, -0.42, 0.2], n: [0.84, 0.04, 0.54], u: [0, 1, 0], w: 1, f: 1, sway: 0.2, rate: 12, H: [0.04, -0.27, 0.3], a: [0.3, 0.93, 0.16], hw: 0.95 },   // the hammer upright before his breast: he looks at it
  run: { p: [0.12, -0.36, 0.26], n: [0.8, 0.1, 0.6], u: [0, 1, 0.12], w: 1, f: 1, sway: 0.28, rate: 12, a: [-0.1, 0.55, 0.83], hw: 0.6 },
  ready: { p: [0.0, -0.4, 0.31], n: [0.34, 0.02, 0.94], u: [0, 1, 0], turn: 0.3, w: 1, f: 1, sway: 0.1, rate: 16, H: [-0.16, -0.33, 0.12], a: [-0.12, 0.72, 0.68], hw: 0.8 },
  guard: { p: [-0.07, 0, 0.31], eye: true, n: [0.06, 0.05, 1], u: [0, 1, -0.05], w: 1, f: 1, sway: 0, rate: 44, H: [-0.24, -0.3, -0.16], a: [-0.24, 0.94, 0.2], hw: 0.95 },
  swing: { p: [0.14, -0.32, 0.27], n: [0.72, 0.05, 0.7], u: [0, 1, 0], turn: 0.85, w: 1, f: 1, sway: 0.15, rate: 18, hw: 0 },
  blow: { p: [0.34, -0.38, 0.05], n: [0.72, 0.05, 0.7], u: [0, 1, 0], turn: 0.5, w: 1, f: 1, sway: 0.1, rate: 18, hw: 0 },   // HAND: his first blow: the shield stays at his left side, its face to the foe's side of him (it went round with the chest until it stood behind his back, the painted side away from the fight)
  ring: { p: [0.0, -0.24, 0.46], n: [-0.55, 0.05, 0.83], u: [0, 1, 0], w: 1, f: 1, sway: 0, rate: 38, hw: 0 },   // ROUND 4: held out before him, its face half toward his right hand: the hammer strikes it (play/branposes.js knell)
  thrust: { p: [-0.02, 0, 0.3], eye: true, n: [0, 0.02, 1], u: [0, 1, 0], w: 1, f: 1, sway: 1, rate: 26, hw: 0 },
  plant: { p: [-0.05, 0, 0.32], floor: true, n: [0.04, 0.12, 1], u: [0, 1, -0.12], w: 1, f: 1, sway: 0, rate: 30, H: [-0.24, -0.3, -0.06], a: [-0.24, 0.94, 0.12], hw: 0.9 },
  kneel: { p: [0.14, 0, 0.3], floor: true, n: [0.5, 0.1, 0.86], u: [0, 1, -0.1], w: 1, f: 1, sway: 0, rate: 9, a: [-0.1, -0.3, 0.95], hw: 0.6 },
  loose: { p: [0, 0, 0], n: [0, 0, 1], u: [0, 1, 0], w: 0, f: 0, sway: 1, rate: 9, hw: 0 },
  fallen: { p: [0, 0, 0], n: [0.05, 1, 0.05], u: [0.35, 0, 0.94], w: 0, f: 1, sway: 1, rate: 8, hw: 0, lay: 0.06, at: [0.68, 0, 0.1] },
  lean: { p: [0, 0, 0], n: [0.96, 0.24, 0.1], u: [-0.235, 0.97, 0], w: 0, f: 1, sway: 1, rate: 9, hw: 0, at: [0.62, 0.735, -0.1], put: true },
  gate: { p: [0, 0, 0], n: [0.93, 0.35, 0.12], u: [-0.352, 0.936, 0], w: 0, f: 1, sway: 1, rate: 9, hw: 0, at: [0.46, 0.7, 0.02], put: true },   // under the gate: it leans on his flank (as `lean` it stood free beside him and leaned on nothing)
  knees: { p: [0, 0, 0], n: [0, 1, 0.1], u: [1, 0, 0], w: 0, f: 1, sway: 1, rate: 8, hw: 0, put: true, knees: true },   // BODIES2: he sits, the shield across his thighs, both fists on it, the hammer on its head beside him
  down: { p: [0, 0, 0], n: [0.05, 1, 0.05], u: [0.35, 0, 0.94], w: 0, f: 1, sway: 1, rate: 14, hw: 0, lay: 0.06, at: [0.78, 0, 0.2], put: true },
};
/** clip -> stance, or [stance, seconds of the clip, the stance from there on]; a name that is not here: `carry` for what loops, `swing` for what does not */
const BY = {
  idle: 'carry', walk: 'carry', run: 'run', sprint: 'run', idle_combat: 'ready', turn: 'carry', land: 'plant', land_heavy: 'plant', air: 'swing', jump: 'swing', fall: 'swing',
  block: 'guard', block_hit: 'guard', parry: 'guard', guard_walk: 'guard', shield_ram: 'guard', guard_run: 'guard', shield_plant: 'plant', roll: 'loose', dash: 'guard',
  hand_weigh: 'weigh', give_rest: 'lean', stone_palm: 'lean', stone_rest: 'lean', hold_gate: 'gate', gate_out: ['gate', 2.1, 'carry'], lift_helm: 'down', helm_held: 'down', sit_idle: 'lean', sit_asleep: 'lean', sit_down: ['carry', 0.9, 'lean'], sit_up: ['lean', 0.3, 'carry'], dit_push: 'thrust', mad_b: 'thrust', mad_a: 'swing', rattle_hit: 'guard', shield_push: ['thrust', 0.963, 'guard'], push: 'guard', shield_combo_a: 'blow', shield_combo_b: 'thrust', ground_slam: 'swing', axe_chop: 'swing',
  kneel_down: 'kneel', kneel_up: 'kneel', kneel: 'kneel', kneel_idle: 'kneel', death_front: ['loose', 0.7, 'fallen'], death_back: ['loose', 0.7, 'fallen'], death_kneel: ['loose', 0.9, 'fallen'], death: ['loose', 0.7, 'fallen'], relieve: 'kneel', relieved: 'kneel', knockdown: 'loose', bran_fall: ['kneel', 1.36, 'fallen'], getup: 'carry', rise: 'carry', stagger: 'swing',
};
/** the axe: R = the right fist, from the middle between the shoulders in the chest's own turn · a = where the head of the axe points (model space, or the clip's own hand: null) · w = how much */
const AX = {
  stand: { R: [-0.23, -0.3, 0.45], a: [-0.86, 0.47, 0.18], w: 1, rate: 8 },
  walk: { R: [-0.23, -0.3, 0.45], a: [-0.86, 0.47, 0.18], w: 1, rate: 8 },
  free: { R: [0, 0, 0], a: [0, 0, 1], w: 0, rate: 14 },
  one: { R: [0, 0, 0], a: [0, 0, 1], w: 0, rate: 9, single: true },
  laid: { R: [0, 0, 0], a: [0, 0, 1], w: 0, rate: 30, single: true, put: true },
  low: { R: [-0.6, -0.58, 0.16], a: [-0.52, 0.2, 0.84], w: 1, rate: 13, single: true },   // BODIES2: struck: the axe out to his right, clear of the horns
  trail: { R: [-0.4, -0.72, -0.2], a: [-0.3, -0.6, -0.95], w: 1, rate: 12, single: true, drag: true },   // BODIES2: the axe drawn along the floor behind him (drag: its head lies on the ground whatever the pose)
};
const AX_BY = { charge_scrape: 'trail', charge_run: 'trail', charge_stop: ['trail', 0.5, 'stand'], cap_chain: 'one', bare_face: 'laid', cap_shoulder: 'low', head_down_charge: 'trail', stagger: 'low', stagger_r: 'low', hit_light: 'low', hit_heavy: 'low', stun: 'low', relieve: ['one', 0.95, 'laid'], relieved: 'laid', rise_again: ['laid', 0.35, 'one'], idle: 'stand', idle_combat: 'stand', walk: 'walk', brute_walk: 'walk', run: 'walk', guard_walk: 'walk', talk1: 'stand', talk2: 'stand', talk3: 'stand', death_front: 'one', death_back: 'one', knockdown: 'one', kneel_down: 'one', kneel_idle: 'one', kneel_up: 'one', salute: 'one', sit_idle: 'one', sit_down: 'one', shield_push: 'one', push: 'one', throw: 'one', cast: 'one', death_kneel: 'one' };

export const V = new Float64Array(64), Q = new Float64Array(4);   // scratch (numbers in fields, not in arguments' boxes)
/** the bone at o (and with it nothing else) turned by Q about its own joint */
function turn(W, o) {
  const x = Q[0], y = Q[1], z = Q[2], w = Q[3];
  for (let c = 0; c < 12; c += 4) { const a = W[o + c], b = W[o + c + 1], d = W[o + c + 2], tx = 2 * (y * d - z * b), ty = 2 * (z * a - x * d), tz = 2 * (x * b - y * a); W[o + c] = a + w * tx + y * tz - z * ty; W[o + c + 1] = b + w * ty + z * tx - x * tz; W[o + c + 2] = d + w * tz + x * ty - y * tx; }
}
/** Q = the shortest turn from V[i..] to V[j..] (both any length) */
function between(i, j) {
  const a = V[i], b = V[i + 1], c = V[i + 2], d = V[j], e = V[j + 1], f = V[j + 2], k = sqrt((a * a + b * b + c * c) * (d * d + e * e + f * f)), t = a * d + b * e + c * f + k;
  if (t < 1e-6 * k || k === 0) { Q[0] = 0; Q[1] = 1; Q[2] = 0; Q[3] = 0; return; }
  Q[0] = b * f - c * e; Q[1] = c * d - a * f; Q[2] = a * e - b * d; Q[3] = t; const l = 1 / sqrt(Q[0] * Q[0] + Q[1] * Q[1] + Q[2] * Q[2] + t * t); Q[0] *= l; Q[1] *= l; Q[2] *= l; Q[3] *= l;
}
/** the arm at bones a (upper), f (fore), h (hand): the wrist goes to V[0..2] (as near as the arm reaches), the elbow towards V[3..5] */
export function reach(W, a, f, h) {
  const sx = W[a + 12], sy = W[a + 13], sz = W[a + 14], ex = W[f + 12] - sx, ey = W[f + 13] - sy, ez = W[f + 14] - sz, wx = W[h + 12] - W[f + 12], wy = W[h + 13] - W[f + 13], wz = W[h + 14] - W[f + 14];
  const l1 = sqrt(ex * ex + ey * ey + ez * ez), l2 = sqrt(wx * wx + wy * wy + wz * wz); let dx = V[0] - sx, dy = V[1] - sy, dz = V[2] - sz, D = sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; dx /= D; dy /= D; dz /= D;
  const hi = (l1 + l2) * 0.995, lo = Math.abs(l1 - l2) + 0.03; D = D > hi ? hi : D < lo ? lo : D; const pd = V[3] * dx + V[4] * dy + V[5] * dz; let nx = V[3] - dx * pd, ny = V[4] - dy * pd, nz = V[5] - dz * pd; const nl = sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= nl; ny /= nl; nz /= nl;
  const c = (l1 * l1 - l2 * l2 + D * D) / (2 * D), r = l1 * l1 - c * c, s = r > 0 ? sqrt(r) : 0; V[8] = dx * c + nx * s; V[9] = dy * c + ny * s; V[10] = dz * c + nz * s;
  V[12] = ex; V[13] = ey; V[14] = ez; between(12, 8); turn(W, a); turn(W, f); turn(W, h);
  { const x = Q[0], y = Q[1], z = Q[2], w = Q[3], tx = 2 * (y * wz - z * wy), ty = 2 * (z * wx - x * wz), tz = 2 * (x * wy - y * wx); V[12] = wx + w * tx + y * tz - z * ty; V[13] = wy + w * ty + z * tx - x * tz; V[14] = wz + w * tz + x * ty - y * tx; }
  V[16] = dx * D - V[8]; V[17] = dy * D - V[9]; V[18] = dz * D - V[10]; between(12, 16); turn(W, f); turn(W, h);
  W[f + 12] = sx + V[8]; W[f + 13] = sy + V[9]; W[f + 14] = sz + V[10]; W[h + 12] = sx + dx * D; W[h + 13] = sy + dy * D; W[h + 14] = sz + dz * D;
}
/** the hand at h turned so that its thumb side (local Z) points along V[20..22] and its fingers as near as may be along V[23..25]; the forearm f rolls half of the way about itself, so that the wrist is not wrung */
export function clasp(W, f, h) {
  V[12] = W[h + 8]; V[13] = W[h + 9]; V[14] = W[h + 10]; let ax = W[h + 12] - W[f + 12], ay = W[h + 13] - W[f + 13], az = W[h + 14] - W[f + 14]; const l = 1 / (sqrt(ax * ax + ay * ay + az * az) || 1); ax *= l; ay *= l; az *= l;
  { const p = V[12] * ax + V[13] * ay + V[14] * az, q = V[20] * ax + V[21] * ay + V[22] * az, bx = V[12] - ax * p, by = V[13] - ay * p, bz = V[14] - az * p, cx = V[20] - ax * q, cy = V[21] - ay * q, cz = V[22] - az * q, m = sqrt(cx * cx + cy * cy + cz * cz);
    if (m > 0.15) { const r = Math.atan2(ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx), bx * cx + by * cy + bz * cz) * 0.3, s = Math.sin(r); Q[0] = ax * s; Q[1] = ay * s; Q[2] = az * s; Q[3] = Math.cos(r); turn(W, f); turn(W, h); } }
  V[12] = W[h + 8]; V[13] = W[h + 9]; V[14] = W[h + 10]; between(12, 20); turn(W, h);
  const x = V[20], y = V[21], z = V[22], d = W[h + 4] * x + W[h + 5] * y + W[h + 6] * z, g = V[23] * x + V[24] * y + V[25] * z, bx = W[h + 4] - x * d, by = W[h + 5] - y * d, bz = W[h + 6] - z * d, cx = V[23] - x * g, cy = V[24] - y * g, cz = V[25] - z * g;
  const r = Math.atan2(x * (by * cz - bz * cy) + y * (bz * cx - bx * cz) + z * (bx * cy - by * cx), bx * cx + by * cy + bz * cz) * 0.5, s = Math.sin(r); Q[0] = x * s; Q[1] = y * s; Q[2] = z * s; Q[3] = Math.cos(r); turn(W, h);
}
export const unit3 = (i) => { const l = 1 / (sqrt(V[i] * V[i] + V[i + 1] * V[i + 1] + V[i + 2] * V[i + 2]) || 1); V[i] *= l; V[i + 1] *= l; V[i + 2] *= l; };

export class Hold {
  /** kind 'shield' | 'two'; o: { top, foot } = the shield's upper edge and its spikes from the handle (m); grip = the axe in the right hand (its matrix in the hand's space, cm); butt, head = the part of the shaft a hand may take (cm) */
  constructor(rig, kind, o = {}) {
    const K = (k) => (rig.key.get(k) ?? 0) * 16, y = rig.maxY - rig.minY; this.kind = kind; this.rig = rig; this.o = o; this.size = kind === 'two' ? y / 2.4 : y / 1.88;
    this.aL = K('armL'); this.fL = K('forearmL'); this.hL = K('handL'); this.aR = K('armR'); this.fR = K('forearmR'); this.hR = K('handR'); this.ch = K('spine2'); this.hd = K('head'); this.hp = K('hips');
    this.want = ''; this.on = true; this.first = true; this.st = kind === 'two' ? AX.stand : ST.carry; this.g = null;
    this.lap = 0.5; this.lap = 0; this.grip = 0.5; this.grip = 1; this.gripTo = 0.5; this.gripTo = 1; this.sl0 = 0.5; this.sl0 = 0; this.slM = 0.5; this.slM = 1e9; this.tL = K('uplegL'); this.sL = K('legL'); this.tR = K('uplegR'); this.sR = K('legR'); this.c = new Float64Array(26);   // what holds now, eased: 0-2 p, 3-5 n, 6-8 u, 9 w, 10 f, 11 sway, 12 eye, 13 floor, 14-16 the hammer's fist, 17-19 where it points, 20 how much the hand, 21 how much the fist, 22 lying, 23 leaning, 24 turning with the chest
    this.S = new Float32Array(16); this.A = new Float32Array(16); this.B = new Float32Array(16); this.X = new Float32Array(16); this.S[15] = this.A[15] = this.B[15] = this.X[15] = 1; this.put = 0; this.P = new Float32Array(16); this.P[15] = 1; this.off = 0.01; this.off = 0; this.slide = 0.5; this.slide = -34; this.gap = -0.42;
  }
  /** once a tick, before the pose (game/anim.js) */
  step(anim, dt) {
    const c = anim.cur, two = this.kind === 'two'; if (!c) return; const T = two ? AX : ST; let s = this.want !== '' ? T[this.want] : undefined;
    if (s === undefined) { const n = c.name, by = two ? AX_BY[n] : BY[n], w = by === undefined ? '' : typeof by === 'string' ? by : anim.t < by[1] ? by[0] : by[2]; s = T[w]; if (s === undefined && two) s = T.free; if (s === undefined) s = c.sit === true || n === 'sit_idle' || n === 'sit_down' || n === 'sit_up' ? T.lean : c.loop ? T.carry : T.swing; }
    this.st = s; this.put = s.put === true ? 1 : 0; const k = this.first ? 1 : dt <= 0 ? 0 : 1 - Math.exp(-dt * s.rate), C = this.c; this.first = false; if (k === 0) return;
    if (two) { { const d = this.gripTo - this.grip, m = k === 1 ? 1 : dt * 8; this.grip += d > m ? m : d < -m ? -m : d; this.sl0 = this.slide; this.slM = k === 1 || C[10] < 0.05 ? 1e9 : dt * 700; }   // the left hand lets go of the shaft and takes it again in an eighth of a second, never in one tick
      for (let i = 0; i < 3; i++) { if (s.w > 0) { C[i] += (s.R[i] - C[i]) * (C[9] < 0.02 ? 1 : k); C[3 + i] += (s.a[i] - C[3 + i]) * (C[9] < 0.02 ? 1 : k); } } C[9] += (s.w - C[9]) * k; C[10] += ((s.single ? 0 : 1) - C[10]) * k; C[11] += ((s.drag ? 1 : 0) - C[11]) * k; return; }
    const arm = s.w > 0, F = s.f > 0; for (let i = 0; i < 3; i++) { if (arm) C[i] += (s.p[i] - C[i]) * (C[9] < 0.02 ? 1 : k); if (F) { C[3 + i] += (s.n[i] - C[3 + i]) * (C[10] < 0.02 ? 1 : k); C[6 + i] += (s.u[i] - C[6 + i]) * (C[10] < 0.02 ? 1 : k); } if (s.H) C[14 + i] += (s.H[i] - C[14 + i]) * (C[21] < 0.02 ? 1 : k); if (s.a) C[17 + i] += (s.a[i] - C[17 + i]) * (C[20] < 0.02 ? 1 : k); }
    this.lap += ((s.knees === true ? 1 : 0) - this.lap) * k; C[9] += (s.w - C[9]) * k; C[10] += (s.f - C[10]) * k; C[11] += (s.sway - C[11]) * k; C[12] += ((s.eye ? 1 : 0) - C[12]) * k; C[13] += ((s.floor ? 1 : 0) - C[13]) * k; C[20] += (s.hw - C[20]) * k; C[21] += ((s.H ? s.hw : 0) - C[21]) * k; C[22] += ((s.lay ? 1 : 0) - C[22]) * k; C[23] += ((s.at ? 1 : 0) - C[23]) * k; C[24] += ((s.turn ?? 0) - C[24]) * k;
  }
  /** inside Rig.poseJ(): the clip's pose is in rig.world */
  pose() { if (!this.on) return; if (this.kind === 'two') this._two(); else this._shield(); }
  _shield() {
    const W = this.rig.world, C = this.c, k = this.size, o = this.o, aL = this.aL, hL = this.hL, fL = this.fL;
    // the hammer: the fist beside him, then where it points
    if (C[21] > 0.01) { const w = C[21], aR = this.aR, hR = this.hR; V[0] = W[hR + 12] + (W[aR + 12] + C[14] * k - W[hR + 12]) * w; V[1] = W[hR + 13] + (W[aR + 13] + C[15] * k - W[hR + 13]) * w; V[2] = W[hR + 14] + (W[aR + 14] + C[16] * k - W[hR + 14]) * w; V[3] = -0.6; V[4] = -0.7; V[5] = -0.6; reach(W, aR, this.fR, hR); }
    if (C[20] > 0.01) { const w = C[20], h = this.hR, l = 1 / sqrt(W[h + 8] ** 2 + W[h + 9] ** 2 + W[h + 10] ** 2); for (let i = 0; i < 3; i++) { V[20 + i] = W[h + 8 + i] * l * (1 - w) + C[17 + i] * w; V[23 + i] = W[h + 12 + i] - W[this.fR + 12 + i]; } unit3(20); clasp(W, this.fR, h); }
    // where the shield looks and where its upper edge is
    let lx = 1, lz = 0; if (C[24] > 0.01) { const x = W[aL + 12] - W[this.aR + 12], z = W[aL + 14] - W[this.aR + 14], l = 1 / (sqrt(x * x + z * z) || 1); lx = 1 + (x * l - 1) * C[24]; lz = z * l * C[24]; const m = 1 / (sqrt(lx * lx + lz * lz) || 1); lx *= m; lz *= m; }
    V[30] = C[3] * lx - C[5] * lz; V[31] = C[4]; V[32] = C[3] * lz + C[5] * lx; unit3(30); { const d = V[30] * C[6] + V[31] * C[7] + V[32] * C[8]; V[33] = C[6] - V[30] * d; V[34] = C[7] - V[31] * d; V[35] = C[8] - V[32] * d; unit3(33); }
    const w = C[9], floor = o.foot, S = this.S;   // floor = how high the handle is over the spikes
    if (w > 0.004) {
      const sx = W[aL + 12], sy = W[aL + 13], sz = W[aL + 14]; let fx = sx + (C[0] * lx - C[2] * lz) * k, fy = sy + C[1] * k, fz = sz + (C[0] * lz + C[2] * lx) * k; const eye = W[this.hd + 13] + 0.1 * k - o.top; fy += (eye - fy) * C[12]; fy += (floor + 0.012 - fy) * C[13];
      if (C[11] > 0) { const q = C[11]; fx += (W[hL + 12] - fx) * q * 0.4; fy += (W[hL + 13] - fy) * q * 0.2; fz += (W[hL + 14] - fz) * q; }
      { const low = floor * V[34] + 0.012 + (1 - C[13]) * 0.05; if (fy < low) fy = low; }   // the spikes over the floor
      // the fingers run on from the forearm, square to the handle
      let hx = (fx - sx) * 1.2 - (V[34] * V[32] - V[35] * V[31]) * 0.6, hy = (fy - sy) * 0.6 - (V[35] * V[30] - V[33] * V[32]) * 0.6, hz = (fz - sz) * 1.2 - (V[33] * V[31] - V[34] * V[30]) * 0.6; { const d = hx * V[33] + hy * V[34] + hz * V[35]; hx -= V[33] * d; hy -= V[34] * d; hz -= V[35] * d; const e = (hx * V[30] + hy * V[31] + hz * V[32]) * 0.7; hx -= V[30] * e; hy -= V[31] * e; hz -= V[32] * e; }
      const hl = 1 / (sqrt(hx * hx + hy * hy + hz * hz) || 1); hx *= hl; hy *= hl; hz *= hl; const q = FIST * k;
      V[0] = W[hL + 12] + (fx - hx * q - W[hL + 12]) * w; V[1] = W[hL + 13] + (fy - hy * q - W[hL + 13]) * w; V[2] = W[hL + 14] + (fz - hz * q - W[hL + 14]) * w; V[3] = 0.55 - V[30] * 0.7; V[4] = -0.75; V[5] = -0.35 - V[32] * 0.5; reach(W, aL, fL, hL);
      const zl = 1 / sqrt(W[hL + 8] ** 2 + W[hL + 9] ** 2 + W[hL + 10] ** 2); for (let i = 0; i < 3; i++) V[20 + i] = W[hL + 8 + i] * zl * (1 - w) + V[33 + i] * w; unit3(20); V[23] = hx; V[24] = hy; V[25] = hz; clasp(W, fL, hL);
    }
    // the shield at the fist: turned with the hand (f = 0) or as the stance has it (f = 1)
    const yl = 1 / sqrt(W[hL + 4] ** 2 + W[hL + 5] ** 2 + W[hL + 6] ** 2), f = C[10], q = FIST * k * yl; let x = W[hL + 12] + W[hL + 4] * q, y = W[hL + 13] + W[hL + 5] * q, z = W[hL + 14] + W[hL + 6] * q;
    if (f < 0.999) { const xl = 1 / sqrt(W[hL] ** 2 + W[hL + 1] ** 2 + W[hL + 2] ** 2), zl = 1 / sqrt(W[hL + 8] ** 2 + W[hL + 9] ** 2 + W[hL + 10] ** 2); for (let i = 0; i < 3; i++) { V[30 + i] = -W[hL + i] * xl * (1 - f) + V[30 + i] * f; V[33 + i] = W[hL + 8 + i] * zl * (1 - f) + V[33 + i] * f; } unit3(30); const d = V[30] * V[33] + V[31] * V[34] + V[32] * V[35]; for (let i = 0; i < 3; i++) V[33 + i] -= V[30 + i] * d; unit3(33); }
    if (C[13] > 0.004 && V[34] > 0.5) { const d = (floor * V[34] + 0.012 - y) / V[34] * C[13]; x += V[33] * d; y += V[34] * d; z += V[35] * d; }   // planted: its spikes stand in the ground and the fist holds it by the strap above the handle (his arm does not reach down to that)
    if (C[23] > 0.004) { const r = C[23], a = this.st.at ?? ST.lean.at; x += (W[this.hp + 12] + a[0] * k - x) * r; y += (floor * V[34] + 0.004 - y) * r; z += (W[this.hp + 14] + a[2] * k - z) * r; }
    if (C[22] > 0.004) y += (0.06 - y) * C[22];
    if (this.lap > 0.004) {   // across the thighs: on them, tilted as they are, its middle over his own
      const r = this.lap * this.lap * (3 - 2 * this.lap), tL = this.tL, tR = this.tR, sL = this.sL, sR = this.sR, q = 0.7; let dy = (W[sL + 13] + W[sR + 13] - W[tL + 13] - W[tR + 13]) * 0.5, dz = (W[sL + 14] + W[sR + 14] - W[tL + 14] - W[tR + 14]) * 0.5; const l = 1 / (sqrt(dy * dy + dz * dz) || 1); dy *= l; dz *= l;
      const ny = dz, nz = -dy, mx = (W[tL + 12] + W[tR + 12]) * 0.5, my = (W[tL + 13] + W[tR + 13]) * 0.5 * (1 - q) + (W[sL + 13] + W[sR + 13]) * 0.5 * q, mz = (W[tL + 14] + W[tR + 14]) * 0.5 * (1 - q) + (W[sL + 14] + W[sR + 14]) * 0.5 * q, h = (o.lap ?? 0.085) * k;
      V[30] += (0 - V[30]) * r; V[31] += (ny - V[31]) * r; V[32] += (nz - V[32]) * r; unit3(30); V[33] += (1 - V[33]) * r; V[34] -= V[34] * r; V[35] -= V[35] * r; { const d = V[30] * V[33] + V[31] * V[34] + V[32] * V[35]; V[33] -= V[30] * d; V[34] -= V[31] * d; V[35] -= V[32] * d; } unit3(33); const X = mx + 0.06 * k, Y = my + ny * h, Z = mz + nz * h; x += (X - x) * r; y += (Y - y) * r; z += (Z - z) * r;
      for (let i = 0; i < 2; i++) { const m = i ? -1 : 1, a = i ? this.aR : aL, f2 = i ? this.fR : fL, hh = i ? this.hR : hL, up = 0.075 * k, bz = i ? -0.02 : 0.05, tx = mx + m * 0.2 * k, ty = Y + ny * up + dy * bz, tz = Z + nz * up + dz * bz - 0.06 * k; V[0] = W[hh + 12] + (tx - W[hh + 12]) * r; V[1] = W[hh + 13] + (ty - W[hh + 13]) * r; V[2] = W[hh + 14] + (tz - W[hh + 14]) * r; V[3] = m * 0.8; V[4] = -0.6; V[5] = -0.7; reach(W, a, f2, hh); const zl = 1 / sqrt(W[hh + 8] ** 2 + W[hh + 9] ** 2 + W[hh + 10] ** 2); V[20] = W[hh + 8] * zl * (1 - r) - m * 0.75 * r; V[21] = W[hh + 9] * zl * (1 - r) + 0.3 * r; V[22] = W[hh + 10] * zl * (1 - r) + 0.45 * r; unit3(20); V[23] = -m * 0.45; V[24] = dy * 0.8 - 0.1; V[25] = 0.85; clasp(W, f2, hh); }
    }
    if (this.put === 1) { const P = this.P, a = this.st.knees === true || this.st === ST.down ? 0.02 : 0.16, c = Math.cos(a) * 0.01, d = Math.sin(a) * 0.01; P[0] = 0; P[1] = 0; P[2] = -0.01; P[4] = d; P[5] = -c; P[6] = 0; P[8] = -c; P[9] = -d; P[10] = 0; P[12] = W[this.hp + 12] + 0.5 * k; P[13] = 0.445; P[14] = W[this.hp + 14] + 0.3 * k; }   // he sits: the hammer stands on its head against the shield
    { const sy = V[35] * V[30] - V[33] * V[32], low = (V[34] > 0 ? floor * V[34] : -o.top * V[34]) + (sy > 0 ? sy : -sy) * 0.2 + (V[31] < 0 ? -V[31] * 0.09 : 0) + 0.004; if (y < low && this.lap < 0.5) y = low; }   // whatever the pose: no corner of it in the floor
    const s = 0.01; S[4] = V[33] * s; S[5] = V[34] * s; S[6] = V[35] * s; S[8] = V[30] * s; S[9] = V[31] * s; S[10] = V[32] * s; S[0] = (V[34] * V[32] - V[35] * V[31]) * s; S[1] = (V[35] * V[30] - V[33] * V[32]) * s; S[2] = (V[33] * V[31] - V[34] * V[30]) * s; S[12] = x; S[13] = y; S[14] = z; this.X.set(S);
  }
  _two() {
    const W = this.rig.world, C = this.c, k = this.size, g = this.g, P = this.P, hR = this.hR, hL = this.hL, aL = this.aL, aR = this.aR, w = C[9]; if (g === null) return; if (this.put === 1) { P[0] = 0.00966; P[1] = 0; P[2] = 0.00259; P[4] = -0.00259; P[5] = 0; P[6] = 0.00966; P[8] = 0; P[9] = -0.01; P[10] = 0; P[12] = W[this.hp + 12] - 0.62 * k; P[13] = 0.05; P[14] = W[this.hp + 14] + 0.1 * k; }   // the axe lies on the floor beside him
    if (w > 0.004) {   // the right fist and the way the axe points, by the chest
      const mx = (W[aL + 12] + W[aR + 12]) * 0.5, my = (W[aL + 13] + W[aR + 13]) * 0.5, mz = (W[aL + 14] + W[aR + 14]) * 0.5; let lx = W[aL + 12] - W[aR + 12], lz = W[aL + 14] - W[aR + 14]; { const l = 1 / (sqrt(lx * lx + lz * lz) || 1); lx *= l; lz *= l; }
      const fx = mx + (lx * C[0] - lz * C[2]) * k, fy = my + C[1] * k, fz = mz + (lz * C[0] + lx * C[2]) * k; V[40] = lx * C[3] - lz * C[5]; V[41] = C[4]; V[42] = lz * C[3] + lx * C[5]; unit3(40);
      if (C[11] > 0.01) { const d = this.o.drag * 0.01; let y = (0.05 - fy) / d; if (y < -0.96) y = -0.96; y = V[41] + (y - V[41]) * C[11]; const h = sqrt((1 - y * y) / (V[40] * V[40] + V[42] * V[42] || 1e-6)); V[40] *= h; V[41] = y; V[42] *= h; }
      let hx = -0.35 * V[42], hy = -0.75, hz = 0.75; { const d = hx * V[40] + hy * V[41] + hz * V[42]; hx -= V[40] * d; hy -= V[41] * d; hz -= V[42] * d; const l = 1 / (sqrt(hx * hx + hy * hy + hz * hz) || 1); hx *= l; hy *= l; hz *= l; }
      const q = FIST * k * 1.1; V[0] = W[hR + 12] + (fx - hx * q - W[hR + 12]) * w; V[1] = W[hR + 13] + (fy - hy * q - W[hR + 13]) * w; V[2] = W[hR + 14] + (fz - hz * q - W[hR + 14]) * w; V[3] = -0.8; V[4] = -0.8; V[5] = -0.3; reach(W, aR, this.fR, hR);
      const zl = 1 / sqrt(W[hR + 8] ** 2 + W[hR + 9] ** 2 + W[hR + 10] ** 2); for (let i = 0; i < 3; i++) V[20 + i] = W[hR + 8 + i] * zl * (1 - w) + V[40 + i] * w; unit3(20); V[23] = hx; V[24] = hy; V[25] = hz; clasp(W, this.fR, hR);
    }
    if (C[10] < 0.01) { this.off = 0; return; }
    let t = this._shaft(w), miss = V[47];
    if (miss > 0.002) {   // the left arm does not reach the shaft: the right fist brings the axe nearer (at most 26 cm), the axe keeps its turn
      const m = (miss > 0.26 ? 0.26 : miss) * 1.06 * C[10], tx = W[aL + 12] - V[44] - V[40] * t, ty = W[aL + 13] - V[45] - V[41] * t, tz = W[aL + 14] - V[46] - V[42] * t, l = m / (sqrt(tx * tx + ty * ty + tz * tz) || 1), zl = 1 / sqrt(W[hR + 8] ** 2 + W[hR + 9] ** 2 + W[hR + 10] ** 2);
      for (let i = 0; i < 3; i++) { V[50 + i] = W[hR + 8 + i] * zl; V[53 + i] = W[hR + 4 + i]; } V[0] = W[hR + 12] + tx * l; V[1] = W[hR + 13] + ty * l; V[2] = W[hR + 14] + tz * l; for (let i = 0; i < 3; i++) V[3 + i] = W[this.fR + 12 + i] - (W[aR + 12 + i] + W[hR + 12 + i]) * 0.5; reach(W, aR, this.fR, hR); for (let i = 0; i < 3; i++) { V[20 + i] = V[50 + i]; V[23 + i] = V[53 + i]; } clasp(W, this.fR, hR);
      t = this._shaft(w); miss = V[47];
    }
    const px = V[44] + V[40] * t, py = V[45] + V[41] * t, pz = V[46] + V[42] * t; let hx = px - W[aL + 12], hy = py - W[aL + 13], hz = pz - W[aL + 14]; { const d = hx * V[40] + hy * V[41] + hz * V[42]; hx -= V[40] * d; hy -= V[41] * d; hz -= V[42] * d; const l = 1 / (sqrt(hx * hx + hy * hy + hz * hz) || 1); hx *= l; hy *= l; hz *= l; }
    let e = C[10]; { const u = 1 - (miss - 0.03) / 0.14, h = this.grip; this.gripTo = u < 0 ? 0 : u > 1 ? 1 : u; e *= h * h * (3 - 2 * h); }   // still out of reach: the left hand lets go and swings as the clip has it
    const q = FIST * k * 1.1; V[0] = W[hL + 12] + (px - hx * q - W[hL + 12]) * e; V[1] = W[hL + 13] + (py - hy * q - W[hL + 13]) * e; V[2] = W[hL + 14] + (pz - hz * q - W[hL + 14]) * e; V[3] = 0.8; V[4] = -0.8; V[5] = -0.3; reach(W, aL, this.fL, hL);
    const zl = 1 / sqrt(W[hL + 8] ** 2 + W[hL + 9] ** 2 + W[hL + 10] ** 2); for (let i = 0; i < 3; i++) V[20 + i] = W[hL + 8 + i] * zl * (1 - e) + V[40 + i] * e; unit3(20); V[23] = hx; V[24] = hy; V[25] = hz; clasp(W, this.fL, hL);
    { const yl = q / sqrt(W[hL + 4] ** 2 + W[hL + 5] ** 2 + W[hL + 6] ** 2); this.off = sqrt((W[hL + 12] + W[hL + 4] * yl - px) ** 2 + (W[hL + 13] + W[hL + 5] * yl - py) ** 2 + (W[hL + 14] + W[hL + 6] * yl - pz) ** 2); }   // how far the left palm is from the shaft (m): the checks read it
  }
  /** the axe's shaft in the right hand: V[44..46] a point, V[40..42] its way up -> how far along it (m) the left palm goes; V[47] = by how much the arm is too short */
  _shaft(w) {
    const W = this.rig.world, g = this.g, k = this.size, hR = this.hR, hL = this.hL, aL = this.aL, fL = this.fL;
    for (let i = 0; i < 3; i++) { V[44 + i] = W[hR + i] * g[12] + W[hR + 4 + i] * g[13] + W[hR + 8 + i] * g[14] + W[hR + 12 + i]; V[40 + i] = W[hR + i] * g[4] + W[hR + 4 + i] * g[5] + W[hR + 8 + i] * g[6]; }
    const m = sqrt(V[40] ** 2 + V[41] ** 2 + V[42] ** 2); unit3(40);   // m = metres to a centimetre of the shaft
    const sx = W[aL + 12] - V[44], sy = W[aL + 13] - V[45], sz = W[aL + 14] - V[46], along = sx * V[40] + sy * V[41] + sz * V[42], out2 = sx * sx + sy * sy + sz * sz - along * along;
    const l1 = sqrt((W[fL + 12] - W[aL + 12]) ** 2 + (W[fL + 13] - W[aL + 13]) ** 2 + (W[fL + 14] - W[aL + 14]) ** 2), l2 = sqrt((W[hL + 12] - W[fL + 12]) ** 2 + (W[hL + 13] - W[fL + 13]) ** 2 + (W[hL + 14] - W[fL + 14]) ** 2), R = (l1 + l2) * 0.985 + FIST * k * 0.8, half = R * R - out2, r = half > 0 ? sqrt(half) : 0;
    let t = (W[hL + 12] - V[44]) * V[40] + (W[hL + 13] - V[45]) * V[41] + (W[hL + 14] - V[46]) * V[42]; if (w > 0) t += (this.gap * k - t) * w; { const a = (this.sl0 - this.slM) * m, b = (this.sl0 + this.slM) * m; if (t < a) t = a; else if (t > b) t = b; } if (t < along - r) t = along - r; else if (t > along + r) t = along + r; const lo = this.o.butt * m, hi = this.o.head * m; t = t < lo ? lo : t > hi ? hi : t; this.slide = t / m;
    const d = sqrt(out2 + (along - t) * (along - t)) - R; V[47] = d > 0 ? d : 0; return t;
  }
  /** the shield between two ticks (skel.js keep, blend) */
  keep(posed, first) { this.A.set(this.B); if (posed) this.B.set(this.S); if (first) { this.B.set(this.S); this.A.set(this.S); } }
  blend(k) { const A = this.A, B = this.B, X = this.X, u = 1 - k; for (let i = 0; i < 15; i++) X[i] = A[i] * u + B[i] * k; }
}
