// v2 char3d — MORE THINGS IN HANDS (PIECE 4, BODIES2). docs/v2/ANIM_LIBRARY.md 19
// Each class here is a layer like Hold (oath.js): it runs inside Rig.poseJ() after the clip's pose and the feet, writes only into rig.world and keeps the matrix of what it holds (model space, cm -> m).
//   HookHold   the chain smith: the hammer in the right fist (it goes to his belt while both hands are at the chain), the hook hanging by its ring from the left fist, swinging by its own weight
//   PoleHold   halberd, shovel, spear: both hands, the right one behind, the left one in front of it (the axe has it the other way round)
//   OneHold    blade and mace: the hand holds them as the clip has it; on his knees the thing stands on its point before him and both fists lie on it
//   StaffHold  Greta: the hay fork as a staff in her right hand: its butt stands on the floor while she stands, goes with her step when she walks
//   PotHold    the fire-pot: from the left fist by its grip, always upright, or before the breast in both hands
// Fields every layer has: kind, on, want, put (1 = the right hand's thing is drawn at P, not at the hand), P, X (the left hand's thing), step(anim, dt), pose(), keep(), blend(). Nothing is allocated after the constructor.
import { V, reach, clasp, unit3, Hold } from './oath.js';
import { fistOf, handsPose } from './hands.js';
const sqrt = Math.sqrt;

/** two matrices that are drawn between two ticks */
class Layer {
  constructor(rig, kind, o) {
    const K = (k) => (rig.key.get(k) ?? 0) * 16; this.rig = rig; this.kind = kind; this.o = o; this.size = (rig.maxY - rig.minY) / 1.8; this.on = true; this.want = ''; this.put = 0; this.dt = 0.01; this.dt = 0; this.fresh = true; this.g = null; this.lid = null;
    this.aL = K('armL'); this.fL = K('forearmL'); this.hL = K('handL'); this.aR = K('armR'); this.fR = K('forearmR'); this.hR = K('handR'); this.ch = K('spine2'); this.hd = K('head'); this.hp = K('hips');
    const m = () => { const a = new Float32Array(16); a[15] = 1; return a; }; this.X = m(); this.X1 = m(); this.X0 = m(); this.S = m(); this.P = m(); this.P1 = m(); this.P0 = m(); this.T = m(); this.L = m(); this.c = new Float64Array(24); this.b = new Float64Array(8);
  }
  keep(posed, first) { this.X0.set(this.X1); this.P0.set(this.P1); if (posed || first) { this.X1.set(this.S); this.P1.set(this.T); } if (first) { this.X0.set(this.X1); this.P0.set(this.P1); } }
  blend(k) { const u = 1 - k, X = this.X, A = this.X0, B = this.X1, P = this.P, C = this.P0, D = this.P1; for (let i = 0; i < 15; i++) { X[i] = A[i] * u + B[i] * k; P[i] = C[i] * u + D[i] * k; } }
  /** V[i..i+2] = the middle of the fist (m, model space) */
  fist(side, i) { const W = this.rig.world, h = side === 'L' ? this.hL : this.hR, f = fistOf(this.rig, side); for (let r = 0; r < 3; r++) V[i + r] = W[h + 12 + r] + W[h + r] * f[0] + W[h + 4 + r] * f[1] + W[h + 8 + r] * f[2]; }
  /** the arms have moved after the fingers were laid (skel.js poseJ): the fingers follow */
  fingers() { const H = this.rig.hands; if (H !== null) handsPose(this.rig, H); }
  /** T = the thing as the right hand has it (this.g) */
  handP() { const W = this.rig.world, g = this.g, T = this.T, h = this.hR; for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) T[c * 4 + r] = W[h + r] * g[c * 4] + W[h + 4 + r] * g[c * 4 + 1] + W[h + 8 + r] * g[c * 4 + 2] + (c === 3 ? W[h + 12 + r] : 0); }
  /** T on its way to L: u = 0 .. 1 */
  toward(L, u) { const T = this.T; for (let c = 0; c < 4; c++) { for (let r = 0; r < 3; r++) T[c * 4 + r] += (L[c * 4 + r] - T[c * 4 + r]) * u; if (c < 3) { const q = 0.01 / (sqrt(T[c * 4] ** 2 + T[c * 4 + 1] ** 2 + T[c * 4 + 2] ** 2) || 1); T[c * 4] *= q; T[c * 4 + 1] *= q; T[c * 4 + 2] *= q; } } }
  /** m = a frame with its +Y along V[40..42] and its +Z as near as may be to V[43..45], at V[46..48], s metres to its centimetre */
  frame(m, s) {
    unit3(40); const d = V[43] * V[40] + V[44] * V[41] + V[45] * V[42]; V[43] -= V[40] * d; V[44] -= V[41] * d; V[45] -= V[42] * d; unit3(43);
    m[4] = V[40] * s; m[5] = V[41] * s; m[6] = V[42] * s; m[8] = V[43] * s; m[9] = V[44] * s; m[10] = V[45] * s; m[0] = (V[41] * V[45] - V[42] * V[44]) * s; m[1] = (V[42] * V[43] - V[40] * V[45]) * s; m[2] = (V[40] * V[44] - V[41] * V[43]) * s; m[12] = V[46]; m[13] = V[47]; m[14] = V[48];
  }
}

// ───────────────────────── a pole in both hands
/** as AX in oath.js: R = the right fist from the middle between the shoulders in the chest's own turn, a = where the head points, w = how much the arm obeys (0 = the clip's own hands), for a body of 1.80 m · gap = how far along the shaft the left fist is
 * floor: the butt stands on the ground · single: the left hand is free */
const PO = {
  stand: { R: [-0.22, -0.5, 0.2], a: [0.42, 0.9, 0.14], w: 1, rate: 8, gap: 0.36 },
  ready: { R: [-0.27, -0.4, 0.02], a: [0.3, 0.42, 0.86], w: 1, rate: 9, gap: 0.44 },
  walk: { R: [-0.24, -0.5, 0.14], a: [0.36, 0.72, 0.6], w: 1, rate: 8, gap: 0.4 },
  level: { R: [-0.27, -0.36, -0.02], a: [0.12, 0.07, 1], w: 1, rate: 14, gap: 0.5 },
  staff: { R: [-0.27, -0.2, 0.34], a: [-0.06, 1, 0.05], w: 1, rate: 9, gap: 0.3, single: true, floor: true },
  free: { R: [0, 0, 0], a: [0, 0, 1], w: 0, rate: 16, gap: 0.4 },
  one: { R: [0, 0, 0], a: [0, 0, 1], w: 0, rate: 9, gap: 0.4, single: true },
};
const PO_BY = { idle: 'stand', talk1: 'stand', talk2: 'stand', talk3: 'stand', idle_combat: 'ready', walk: 'walk', guard_walk: 'ready', turn: 'walk', run: 'level', sprint: 'level', spear_run: 'level', spear_charge: 'level', rattle: 'ready', rattle_hit: 'ready', relieve: 'staff', relieved: 'staff', rise_again: ['staff', 0.5, 'ready'], kneel_down: 'staff', kneel_idle: 'staff', kneel_up: 'staff', salute: 'staff', stagger: 'one', knockdown: 'one', death_front: 'one', death_back: 'one', death_kneel: 'one' };
export class PoleHold extends Hold {
  constructor(rig, o) { super(rig, 'two', o); this.size = (rig.maxY - rig.minY) / 1.8; this.st = PO.stand; this.stand = 0.5; this.stand = 0; this.gap = 0.36; }
  step(anim, dt) {
    const c = anim.cur; if (!c) return; const by = PO_BY[c.name]; let s = this.want !== '' ? PO[this.want] : undefined; if (s === undefined) s = PO[by === undefined ? '' : typeof by === 'string' ? by : anim.t < by[1] ? by[0] : by[2]]; if (s === undefined) s = PO.free;
    this.st = s; const k = this.first ? 1 : dt <= 0 ? 0 : 1 - Math.exp(-dt * s.rate), C = this.c; this.first = false; if (k === 0) return;
    for (let i = 0; i < 3; i++) if (s.w > 0) { C[i] += (s.R[i] - C[i]) * (C[9] < 0.02 ? 1 : k); C[3 + i] += (s.a[i] - C[3 + i]) * (C[9] < 0.02 ? 1 : k); }
    C[9] += (s.w - C[9]) * k; C[10] += ((s.single ? 0 : 1) - C[10]) * k; this.gap += (s.gap - this.gap) * k; this.stand += ((s.floor ? 1 : 0) - this.stand) * k;
  }
  pose() {
    if (!this.on || this.g === null) return; const C = this.c, y = C[1];
    if (this.stand > 0.01) { const W = this.rig.world, my = (W[this.aL + 13] + W[this.aR + 13]) * 0.5, l = sqrt(C[3] * C[3] + C[4] * C[4] + C[5] * C[5]) || 1; C[1] += ((-this.o.foot * 0.01 * C[4] / l + 0.008 - my) / this.size - y) * this.stand; }   // its butt on the ground
    this._two(); C[1] = y;
  }
}

// ───────────────────────── Bran's shield while his right hand has no hammer yet (own.bare): his fist is a fist of iron and does not open, so it takes the shield's right edge in ready, guard and plant
const EDGE = [-26.5, 9, -2.5];   // where, in the shield's own cm (x to his left, y up, z = its face)
export class ShieldHold extends Hold {
  constructor(rig, o) { super(rig, 'shield', o); this.own = null; this.edge = 0.5; this.edge = 0; }
  step(anim, dt) {
    const f = this.first; super.step(anim, dt); const c = this.st, on = this.own !== null && this.own.bare === true && c.H !== undefined && c.w > 0 && (c.eye === true || c.floor === true || c.turn !== undefined) ? 1 : 0;
    this.edge += (on - this.edge) * (f ? 1 : dt <= 0 ? 0 : 1 - Math.exp(-dt * 11));
  }
  pose() {
    if (!this.on) return; const e = this.edge; if (e < 0.004) { this._shield(); return; }
    const C = this.c, a = C[20], b = C[21]; C[20] = a * (1 - e); C[21] = b * (1 - e); this._shield(); C[20] = a; C[21] = b;
    const W = this.rig.world, X = this.X, h = this.hR, s = this.aR, k = this.size, w = e * e * (3 - 2 * e), px = X[12] + X[0] * EDGE[0] + X[4] * EDGE[1] + X[8] * EDGE[2], py = X[13] + X[1] * EDGE[0] + X[5] * EDGE[1] + X[9] * EDGE[2], pz = X[14] + X[2] * EDGE[0] + X[6] * EDGE[1] + X[10] * EDGE[2];
    let hx = px - W[s + 12], hy = (py - W[s + 13]) * 0.6, hz = pz - W[s + 14]; const l = 1 / (sqrt(hx * hx + hy * hy + hz * hz) || 1), q = 0.078 * k; hx *= l; hy *= l; hz *= l;
    V[0] = W[h + 12] + (px - hx * q - W[h + 12]) * w; V[1] = W[h + 13] + (py - hy * q - W[h + 13]) * w; V[2] = W[h + 14] + (pz - hz * q - W[h + 14]) * w; V[3] = -0.7; V[4] = -0.75; V[5] = -0.3; reach(W, s, this.fR, h);
    const zl = 1 / sqrt(W[h + 8] ** 2 + W[h + 9] ** 2 + W[h + 10] ** 2); for (let i = 0; i < 3; i++) V[20 + i] = W[h + 8 + i] * zl * (1 - w) + X[4 + i] * 100 * w; unit3(20); V[23] = hx; V[24] = hy; V[25] = hz; clasp(W, this.fR, h);
  }
}

// ───────────────────────── a thing in one hand; on his knees it stands on its point before him
const DOWN = { relieve: [0.75, 99], relieved: [0, 99], rise_again: [0, 0.4] };
export class OneHold extends Layer {
  constructor(rig, o) { super(rig, 'one', o); this.w = 0.5; this.w = 0; this.to = 0; }
  step(anim, dt) { const c = anim.cur; if (!c) return; const D = DOWN[c.name]; this.to = this.want === 'down' || (D !== undefined && anim.t >= D[0] && anim.t < D[1]) ? 1 : 0; this.w += (this.to - this.w) * (this.fresh ? 1 : 1 - Math.exp(-dt * 9)); this.fresh = false; if (Math.abs(this.w - this.to) < 0.004) this.w = this.to; }
  pose() {
    const w = this.w; if (!this.on || this.g === null) { this.put = 0; return; } this.put = w > 0 ? 1 : 0; this.handP(); if (w === 0) return;
    const W = this.rig.world, k = this.size, hp = this.hp, L = this.L, u = w * w * (3 - 2 * w), x = W[hp + 12], z = W[hp + 14] + 0.43 * k, y = this.o.tip * 0.01 + 0.004; V[40] = 0; V[41] = -1; V[42] = 0.06; V[43] = 1; V[44] = 0; V[45] = 0; V[46] = x; V[47] = y; V[48] = z; this.frame(L, 0.01);
    for (let s = 0; s < 2; s++) { const a = s ? this.aL : this.aR, f = s ? this.fL : this.fR, h = s ? this.hL : this.hR, m = s ? 1 : -1, up = s ? 0.085 : 0.01; V[0] = W[h + 12] + (x + m * 0.055 * k - W[h + 12]) * u; V[1] = W[h + 13] + (y + up * k - W[h + 13]) * u; V[2] = W[h + 14] + (z - 0.05 * k - W[h + 14]) * u; V[3] = m; V[4] = -0.2; V[5] = -0.2; reach(W, a, f, h);
      const l = 1 / sqrt(W[h + 8] ** 2 + W[h + 9] ** 2 + W[h + 10] ** 2); V[20] = W[h + 8] * l * (1 - u); V[21] = W[h + 9] * l * (1 - u) - u; V[22] = W[h + 10] * l * (1 - u) + 0.06 * u; unit3(20); V[23] = -0.8 * m; V[24] = -0.05; V[25] = 0.6; clasp(W, f, h); }
    this.toward(L, u); this.P.set(this.T); this.fingers();
  }
}

// ───────────────────────── the chain smith
/** clips in which both hands are at the chain: [from, to] seconds of the clip (0, 99 = all of it): the hammer hangs in his belt */
const BELT = { chain_throw: [0.9, 2.2], chain_reel: [0, 99], chain_hauled: [0.05, 1.75], empty_hand: [9, 9] };
/** where the hammer points while a clip of the library plays that knows no hammer: low before him */
const LOW = { walk: 1, brute_walk: 1, idle: 1, idle_combat: 1, run: 1, guard_walk: 1, talk1: 1, talk2: 1 };
export class HookHold extends Layer {
  constructor(rig, o = {}) { super(rig, 'hook', o); this.put = 1; this.belt = 0.5; this.belt = 0; this.low = 0.5; this.low = 0; this.wantB = 0; this.wantL = 0; }
  step(anim, dt) {
    const c = anim.cur; this.dt = dt; if (!c) return; const n = c.name, B = BELT[n]; this.wantB = this.want === 'belt' ? 1 : this.want === 'hand' ? 0 : B !== undefined && anim.t >= B[0] && anim.t < B[1] ? 1 : 0; this.wantL = LOW[n] === 1 ? 1 : 0;
    const k = this.fresh ? 1 : 1 - Math.exp(-dt * 16); this.belt += (this.wantB - this.belt) * k; this.low += (this.wantL - this.low) * k; if (Math.abs(this.belt - this.wantB) < 0.004) this.belt = this.wantB;
  }
  pose() {
    if (!this.on) return; const W = this.rig.world, k = this.size, hR = this.hR, hL = this.hL, hp = this.hp, g = this.g;
    if (this.low > 0.01) {   // the hammer low before him, the left fist a hand's breadth out from the thigh: the hook hangs free of the apron
      const w = this.low, l = 1 / sqrt(W[hR + 8] ** 2 + W[hR + 9] ** 2 + W[hR + 10] ** 2); V[20] = W[hR + 8] * l * (1 - w) - 0.12 * w; V[21] = W[hR + 9] * l * (1 - w) - 0.62 * w; V[22] = W[hR + 10] * l * (1 - w) + 0.78 * w; unit3(20); for (let i = 0; i < 3; i++) V[23 + i] = W[hR + 12 + i] - W[this.fR + 12 + i]; clasp(W, this.fR, hR);
      V[0] = W[hL + 12] + 0.07 * k * w; V[1] = W[hL + 13] + 0.03 * k * w; V[2] = W[hL + 14] + 0.02 * k * w; V[3] = 0.9; V[4] = -0.3; V[5] = -0.7; reach(W, this.aL, this.fL, hL);
    }
    if (g !== null) {   // the hammer: in the hand, at the belt, or on its way between
      const b = this.belt; this.handP();
      if (b > 0) {   // the belt loop on his right hip: head up, its face outward
        const u = b * b * (3 - 2 * b), L = this.L; V[40] = 0.1; V[41] = 1; V[42] = -0.14; V[43] = -0.8; V[44] = 0; V[45] = 0.6; const ox = -0.26 * k * 0.9, oy = -0.12 * k, oz = 0.05 * k, l = 1 / sqrt(W[hp] ** 2 + W[hp + 1] ** 2 + W[hp + 2] ** 2), cx = W[hp] * l, cz = W[hp + 2] * l; V[46] = W[hp + 12] + cx * ox - cz * oz; V[47] = W[hp + 13] + oy; V[48] = W[hp + 14] + cz * ox + cx * oz; this.frame(L, 0.01);
        this.toward(L, u);
      }
      this.P.set(this.T);
    }
    // the hook: a weight on a short stick, its ring in the fist
    this.fist('L', 46); const b = this.b, len = 0.24 * k, fx = V[46], fy = V[47], fz = V[48]; if (this.fresh) { b[0] = fx; b[1] = fy - len; b[2] = fz; b[3] = b[4] = b[5] = 0; this.fresh = false; }
    const dt = this.dt > 0.034 ? 0.034 : this.dt; this.dt = 0; if (dt > 0) {
      const x0 = b[0], y0 = b[1], z0 = b[2], a = 1 - 2.6 * dt; b[3] *= a; b[4] = b[4] * a - 14 * dt; b[5] *= a; b[0] += b[3] * dt; b[1] += b[4] * dt; b[2] += b[5] * dt;
      let px = b[0] - fx, py = b[1] - fy, pz = b[2] - fz; const l = len / (sqrt(px * px + py * py + pz * pz) || 1); b[0] = fx + px * l; b[1] = fy + py * l; b[2] = fz + pz * l; if (b[1] < 0.06) b[1] = 0.06; b[3] = (b[0] - x0) / dt; b[4] = (b[1] - y0) / dt; b[5] = (b[2] - z0) / dt; const v = sqrt(b[3] ** 2 + b[4] ** 2 + b[5] ** 2); if (v > 9) { b[3] *= 9 / v; b[4] *= 9 / v; b[5] *= 9 / v; }
    }
    V[40] = fx - b[0]; V[41] = fy - b[1]; V[42] = fz - b[2]; unit3(40); const s = 0.01 * (this.o.scale ?? 1); V[43] = 1; V[44] = 0; V[45] = 0.25; V[46] = fx - V[40] * 15 * s; V[47] = fy - V[41] * 15 * s; V[48] = fz - V[42] * 15 * s; this.frame(this.S, s); this.X.set(this.S); this.fingers();
  }
}

// ───────────────────────── Greta's hay fork
/** clips in which the fork walks with her; everywhere else it stands on the floor beside her, where it was set down */
export class StaffHold extends Layer {
  constructor(rig, o) { super(rig, 'staff', o); this.put = 1; this.w = 0.5; this.w = 0; this.to = 0; this.ph = 0.5; this.ph = 0; }
  step(anim, dt) {
    const c = anim.cur; if (!c) return; const n = c.name; this.to = this.want === 'free' ? 2 : n === 'walk' || n === 'run' || n === 'limp' || n === 'guard_walk' ? 1 : 0;
    this.w += ((this.to === 1 ? 1 : 0) - this.w) * (this.fresh ? 1 : 1 - Math.exp(-dt * 7)); this.fresh = false; this.ph = this.to === 1 ? (anim.t / c.duration) * 6.2832 : this.ph;
  }
  pose() {
    if (!this.on || this.g === null) { this.put = 0; return; } const W = this.rig.world, k = this.size, hR = this.hR, w = this.w, foot = this.o.foot * 0.01; if (this.to === 2) { this.put = 0; return; } this.put = 1;
    // the shaft: standing it leans a little out from her; walking its butt goes forward with her left foot and is set down
    const s = Math.sin(this.ph), up = s > 0 ? s * 0.07 * w : 0, sw = Math.cos(this.ph) * 0.2 * w; V[40] = -0.05; V[41] = 1; V[42] = 0.02 + sw; unit3(40); const low = foot * V[41] + 0.006 + up;
    const x = W[this.hp + 12] - 0.33 * k, z = W[this.hp + 14] + 0.17 * k + sw * 0.35, y = low + (this.o.hand ?? 0.16) * k; V[46] = x; V[47] = y; V[48] = z; V[43] = -0.25; V[44] = 0; V[45] = 1; const a0 = V[40], a1 = V[41], a2 = V[42]; this.frame(this.L, 0.01);
    // the fist on the shaft: anywhere along it, where the arm is easy (o.hand above the thing's own middle)
    const t = 0; V[0] = x + a0 * t + 0.012; V[1] = y + a1 * t - 0.01; V[2] = z + a2 * t - 0.078 * k; V[3] = -0.7; V[4] = -0.8; V[5] = -0.5; reach(W, this.aR, this.fR, hR); V[20] = a0; V[21] = a1; V[22] = a2; V[23] = 0.05; V[24] = -0.12; V[25] = 1; clasp(W, this.fR, hR);
    this.fist('R', 46); const L = this.L; L[12] = V[46] + a0 * (low - V[47]) / a1; L[14] = V[48] + a2 * (low - V[47]) / a1; L[13] = low; this.T.set(L); this.P.set(L); this.fingers();
  }
}

// ───────────────────────── the fire-pot
/**
 * At his side: it hangs by its grip from the left fist, upright, swinging with his step. want = 'breast': before the breast, the left hand under it and the right hand at the lid ; 'stamp': the same, but his right thumb lies across its front.
 * lid 0..1 = how far it is open (LidGap degrees): L = the lid's matrix (model space, cm -> m). share = how much of the arms the layer takes (0..1)
 */
export class PotHold extends Layer {
  constructor(rig, o) { super(rig, 'pot', o); this.w = 0.5; this.w = 0; this.lid = 0.5; this.lid = 0; this.Y = new Float32Array(16); this.Y[15] = 1; this.Y0 = new Float32Array(16); this.Y1 = new Float32Array(16); this.YS = new Float32Array(16); this.YS[15] = 1; this.live = 0; this.st = 0.5; this.st = 0; }
  step(anim, dt) { this.dt = dt; const k = this.live === 1 ? 1 - Math.exp(-dt * 7) : 1; this.w += ((this.want === 'breast' || this.want === 'stamp' ? 1 : 0) - this.w) * k; this.st += ((this.want === 'stamp' ? 1 : 0) - this.st) * k; this.live = 1; if (this.w < 0.003) this.w = 0; const H = this.rig.hands; if (H !== null && H.a3 !== null) H.a3.palm = this.w > 0.4 ? 1 : 0; }
  pose() {
    if (!this.on) return; const W = this.rig.world, k = this.size, hL = this.hL, hR = this.hR, ch = this.ch, b = this.b, w = this.w * this.w * (3 - 2 * this.w);
    // the left fist hangs a hand's breadth out from the thigh, so that the pot is clear of the coat
    if (w < 1) { const e = 1 - w; V[0] = W[hL + 12] + 0.09 * k * e; V[1] = W[hL + 13] + 0.03 * k * e; V[2] = W[hL + 14] + 0.05 * k * e; V[3] = 0.9; V[4] = -0.4; V[5] = -0.6; reach(W, this.aL, this.fL, hL); V[20] = 0.12; V[21] = 0.1; V[22] = 1; V[23] = 0.1; V[24] = -1; V[25] = 0.05; unit3(20); clasp(W, this.fL, hL); }
    this.fist('L', 46); let fx = V[46], fy = V[47], fz = V[48];
    // before the breast: the pot's middle; its front looks ahead of him
    const l = 1 / (sqrt(W[ch + 8] ** 2 + W[ch + 10] ** 2) || 1), dx = W[ch + 8] * l, dz = W[ch + 10] * l, cx = W[ch + 12] + dx * (this.o.out ?? 0.33) * k, cy = W[ch + 13] + (this.o.up ?? 0.02) * k, cz = W[ch + 14] + dz * (this.o.out ?? 0.33) * k;
    if (this.fresh) { b[0] = fx; b[1] = fz; b[2] = b[3] = 0; this.fresh = false; }
    { let dt = this.dt; this.dt = 0; if (dt > 0.034) dt = 0.034; if (dt > 0) { b[2] += ((fx - b[0]) * 70 - b[2] * 5) * dt; b[3] += ((fz - b[1]) * 70 - b[3] * 5) * dt; b[0] += b[2] * dt; b[1] += b[3] * dt; const ex = b[0] - fx, ez = b[1] - fz, m = sqrt(ex * ex + ez * ez); if (m > 0.05) { b[0] = fx + ex * 0.05 / m; b[1] = fz + ez * 0.05 / m; } } }
    V[40] = (fx - b[0]) * 2.4 * (1 - w); V[41] = 1; V[42] = (fz - b[1]) * 2.4 * (1 - w); V[43] = dx * w; V[44] = 0; V[45] = dz * w + (1 - w); const px = fx + (cx - fx) * w, py = fy + (cy - fy) * w, pz = fz + (cz - fz) * w; V[46] = px; V[47] = py; V[48] = pz; const s = 0.01 * (this.o.scale ?? 1); this.frame(this.S, s);
    if (w > 0) {   // left hand under its belly, right hand at its side; the thumb side up
      const S = this.S, q = s, sx = S[0] / q, sz = S[2] / q, st = this.st; for (let i = 0; i < 2; i++) { const m = i ? -1 : 1, h = i ? hR : hL, a = i ? this.aR : this.aL, f = i ? this.fR : this.fL;
        // o = out to the side, d = down, e = ahead, from the grip (cm); then where the thumb and the fingers point: out, up, ahead
        const o = i ? 11.8 - 1.5 * st : 6.5, d = i ? -12 + 1.5 * st : -24.5, e = i ? -9 + 13 * st : -10, tx = px + (sx * m * o + dx * e) * q, ty = py + d * q, tz = pz + (sz * m * o + dz * e) * q;
        V[0] = W[h + 12] + (tx - W[h + 12]) * w; V[1] = W[h + 13] + (ty - W[h + 13]) * w; V[2] = W[h + 14] + (tz - W[h + 14]) * w; V[3] = m * 0.9; V[4] = -0.8; V[5] = -0.3; reach(W, a, f, h);
        const zl = 1 / sqrt(W[h + 8] ** 2 + W[h + 9] ** 2 + W[h + 10] ** 2), ho = i ? 0.1 - 0.9 * st : 0.9, hu = i ? 1 - 0.35 * st : 0.4, he = i ? 0.12 - 0.1 * st : 0, fo = i ? -0.22 - 0.35 * st : -0.35, fu = i ? 0.02 - 0.75 * st : 0.12, fe = i ? 1 - 0.55 * st : 1;
        V[20] = W[h + 8] * zl * (1 - w) + (sx * m * ho + dx * he) * w; V[21] = W[h + 9] * zl * (1 - w) + hu * w; V[22] = W[h + 10] * zl * (1 - w) + (sz * m * ho + dz * he) * w; unit3(20); V[23] = dx * fe + sx * m * fo; V[24] = fu; V[25] = dz * fe + sz * m * fo; clasp(W, f, h); }
    }
    this.X.set(this.S);
    { const S = this.S, Y = this.YS, a = this.lid * 1.35, c = Math.cos(a), n = Math.sin(a), oy = -8.7, oz = -6.9; for (let r = 0; r < 3; r++) { Y[r] = S[r]; Y[4 + r] = S[4 + r] * c - S[8 + r] * n; Y[8 + r] = S[4 + r] * n + S[8 + r] * c; Y[12 + r] = S[12 + r] + S[4 + r] * oy + S[8 + r] * oz - (Y[4 + r] * oy + Y[8 + r] * oz); } this.Y.set(Y); }
    this.fingers();
  }
  keep(posed, first) { super.keep(posed, first); this.Y0.set(this.Y1); if (posed || first) this.Y1.set(this.YS); if (first) this.Y0.set(this.Y1); }
  blend(k) { super.blend(k); const u = 1 - k; for (let i = 0; i < 15; i++) this.Y[i] = this.Y0[i] * u + this.Y1[i] * k; }
}
