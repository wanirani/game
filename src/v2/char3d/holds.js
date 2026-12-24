// v2 char3d — MORE THINGS IN HANDS (PIECE 4, BODIES2). docs/v2/ANIM_LIBRARY.md 19
// Each class here is a layer like Hold (oath.js): it runs inside Rig.poseJ() after the clip's pose and the feet, writes only into rig.world and keeps the matrix of what it holds (model space, cm -> m).
//   HookHold   the chain smith: the hammer in the right fist (it goes to his belt while both hands are at the chain), the hook hanging by its ring from the left fist, swinging by its own weight
//   StaffHold  Greta: the hay fork as a staff in her right hand: its butt stands on the floor while she stands, goes with her step when she walks
//   PotHold    the fire-pot: from the left fist by its grip, always upright, or before the breast in both hands
// Fields every layer has: kind, on, want, put (1 = the right hand's thing is drawn at P, not at the hand), P, X (the left hand's thing), step(anim, dt), pose(), keep(), blend(). Nothing is allocated after the constructor.
import { V, reach, clasp, unit3 } from './oath.js';
import { fistOf } from './hands.js';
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
  /** m = a frame with its +Y along V[40..42] and its +Z as near as may be to V[43..45], at V[46..48], s metres to its centimetre */
  frame(m, s) {
    unit3(40); const d = V[43] * V[40] + V[44] * V[41] + V[45] * V[42]; V[43] -= V[40] * d; V[44] -= V[41] * d; V[45] -= V[42] * d; unit3(43);
    m[4] = V[40] * s; m[5] = V[41] * s; m[6] = V[42] * s; m[8] = V[43] * s; m[9] = V[44] * s; m[10] = V[45] * s; m[0] = (V[41] * V[45] - V[42] * V[44]) * s; m[1] = (V[42] * V[43] - V[40] * V[45]) * s; m[2] = (V[40] * V[44] - V[41] * V[43]) * s; m[12] = V[46]; m[13] = V[47]; m[14] = V[48];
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
      const T = this.T, b = this.belt; for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) T[c * 4 + r] = W[hR + r] * g[c * 4] + W[hR + 4 + r] * g[c * 4 + 1] + W[hR + 8 + r] * g[c * 4 + 2] + (c === 3 ? W[hR + 12 + r] : 0);
      if (b > 0) {   // the belt loop on his right hip: head up, its face outward
        const u = b * b * (3 - 2 * b), L = this.L; V[40] = 0.1; V[41] = 1; V[42] = -0.14; V[43] = -0.8; V[44] = 0; V[45] = 0.6; const ox = -0.26 * k * 0.9, oy = -0.12 * k, oz = 0.05 * k, l = 1 / sqrt(W[hp] ** 2 + W[hp + 1] ** 2 + W[hp + 2] ** 2), cx = W[hp] * l, cz = W[hp + 2] * l; V[46] = W[hp + 12] + cx * ox - cz * oz; V[47] = W[hp + 13] + oy; V[48] = W[hp + 14] + cz * ox + cx * oz; this.frame(L, 0.01);
        for (let c = 0; c < 4; c++) { for (let r = 0; r < 3; r++) T[c * 4 + r] += (L[c * 4 + r] - T[c * 4 + r]) * u; if (c < 3) { const q = 0.01 / (sqrt(T[c * 4] ** 2 + T[c * 4 + 1] ** 2 + T[c * 4 + 2] ** 2) || 1); T[c * 4] *= q; T[c * 4 + 1] *= q; T[c * 4 + 2] *= q; } }
      }
      this.P.set(T);
    }
    // the hook: a weight on a short stick, its ring in the fist
    this.fist('L', 46); const b = this.b, len = 0.24 * k, fx = V[46], fy = V[47], fz = V[48]; if (this.fresh) { b[0] = fx; b[1] = fy - len; b[2] = fz; b[3] = b[4] = b[5] = 0; this.fresh = false; }
    const dt = this.dt > 0.034 ? 0.034 : this.dt; this.dt = 0; if (dt > 0) {
      const x0 = b[0], y0 = b[1], z0 = b[2], a = 1 - 2.6 * dt; b[3] *= a; b[4] = b[4] * a - 14 * dt; b[5] *= a; b[0] += b[3] * dt; b[1] += b[4] * dt; b[2] += b[5] * dt;
      let px = b[0] - fx, py = b[1] - fy, pz = b[2] - fz; const l = len / (sqrt(px * px + py * py + pz * pz) || 1); b[0] = fx + px * l; b[1] = fy + py * l; b[2] = fz + pz * l; if (b[1] < 0.06) b[1] = 0.06; b[3] = (b[0] - x0) / dt; b[4] = (b[1] - y0) / dt; b[5] = (b[2] - z0) / dt; const v = sqrt(b[3] ** 2 + b[4] ** 2 + b[5] ** 2); if (v > 9) { b[3] *= 9 / v; b[4] *= 9 / v; b[5] *= 9 / v; }
    }
    V[40] = fx - b[0]; V[41] = fy - b[1]; V[42] = fz - b[2]; unit3(40); const s = 0.01 * (this.o.scale ?? 1); V[43] = 1; V[44] = 0; V[45] = 0.25; V[46] = fx - V[40] * 15 * s; V[47] = fy - V[41] * 15 * s; V[48] = fz - V[42] * 15 * s; this.frame(this.S, s); this.X.set(this.S);
  }
}
