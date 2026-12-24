// v2g - A ROPE IN SOMEBODY'S HANDS (PIECE 2: the anchor bell of both nights). docs/v2/ANIM_LIBRARY.md 14, docs/v2/ENGINE_API.md 15
//   1697      Agnes rings: a straw rope from the iron eye of the clapper over the rail into her two fists, its end hanging below them
//   tonight   "the rope is gone; he loops the whip through the iron eye and gives Sera the grip": the same line with his whip's face - the handle in her hands, the bell shard at the eye
// The line is made every frame from the hands as they are drawn and from the bell's tilt (game/parts.js), and drawn by the whip's own renderer (whip/render.js): what mesh.js reads of a whip, this has.
// Who pulls, when: stagecam.js ring(), only under a cut. Nothing is allocated per frame; without a scene of this kind the renderer is never made.
import { WhipRenderer } from '../whip/render.js';
import { TRAIL_N } from '../whip/sim.js';
import { pose2clip, overIdle } from '../char3d/clips2.js';
import { CPose, applyPose } from '../char3d/skel.js';
import { BEAT } from './parts.js';
import { fistOf } from '../char3d/hands.js';

const at = (rig, k) => { const o = rig.key.get(k) * 16; return [rig.world[o + 12], rig.world[o + 13], rig.world[o + 14]]; };

/** the motion of this body: both fists on the rope, the feet apart and still, the weight going back and forward with the bell. It begins at the end of a pull (the bell sounds) and pulls again two swings later. -> its name */
export function pullOf(a3) {
  const C = a3.asset.clips, name = 'bell_pull'; if (C[name] === undefined) {
    const rig = a3.rig, P = new CPose(); P.clear(); applyPose(rig, P); const S = at(rig, 'armL'), hip = at(rig, 'uplegL'), foot = at(rig, 'footL'), k = S[1] / 1.42, H = rig.restHipY, x = Math.abs(hip[0]) + 0.02;   // k = this body against the hunter
    const base = { FL: [x, foot[1], 0.21 * k], FR: [-x - 0.03, foot[1], -0.24 * k], toeL: 4, toeR: 34, kneeL: [0.1, 0.3, 1], kneeR: [-0.25, 0.3, 1], poleL: [0.9, -0.7, -0.4], poleR: [-0.95, -0.6, -0.5], handL: [0, 0, 0], handR: [0, 0, 0] };
    // u = 0 the arms are out with the rope .. 1 the rope is drawn in to the belt
    const K = (t, u, o = {}) => ({ t, ...base, root: [0, (-0.03 - 0.055 * u) * k / H, (0.075 - 0.19 * u) * k / H], spine: [9 - 19 * u, -3, 0], spine2: [6 - 11 * u, -4 + 5 * u, 0], neck: [-2 + 3 * u, 0, 0], head: [-9 + 7 * u, 2, 0], L: [0.035, (1.13 - 0.05 * u) * k, (0.55 - 0.3 * u) * k], R: [-0.055 - 0.05 * u, (1.17 - 0.1 * u) * k, (0.4 - 0.33 * u) * k], ...o });
    const B = BEAT, c = pose2clip(rig, name, { dur: 2 * B, loop: true, strike: [0, 0.1], keys: [K(0, 1), K(B * 0.16, 0.92), K(B * 0.5, 0.05), K(B, 0.55), K(B * 1.5, 0), K(B * 1.68, 0.12), K(B * 2, 1)] });
    C[name] = c; P.clear(); applyPose(rig, P);
  }
  if (a3.anim.clips !== C && a3.anim.clips[name] === undefined) a3.anim.clips[name] = C[name];
  return name;
}

/**
 * MEND 3: she holds the bell's rope (Elise in the tower): both fists round it, one over the other, her weight going back and forward with it, a look up to the bell. The rope hangs straight before her,
 * 0.25 m (of a grown body) ahead of where she stands. -> the clip's name
 */
export const REACH = 0.25;
export function holdRope(a3) {
  const C = a3.asset.clips, name = 'rope_hold'; if (C[name] === undefined) {
    const rig = a3.rig, held = rig.hold ?? null, was = (rig.hold = null, rig.put()), P = new CPose(); P.clear(); applyPose(rig, P); const S = at(rig, 'armL'), hip = at(rig, 'uplegL'), foot = at(rig, 'footL'), k = S[1] / 1.42, H = rig.restHipY, x = Math.abs(hip[0]) + 0.015, fR = fistOf(rig, 'R'), bR = rig.boneWorld('handR'), fl = Math.hypot(fR[0], fR[1], fR[2]) * Math.hypot(bR[0], bR[1], bR[2]), Z = REACH * (a3.asset.height / 1.7) - fl * 0.94;
    const base = { FL: [x, foot[1], -0.12 * k], FR: [-x - 0.01, foot[1], 0.07 * k], toeL: 20, toeR: 8, kneeL: [0.1, 0.1, 1], kneeR: [-0.2, 0.1, 1], poleL: [0.8, -0.9, -0.3], poleR: [-0.8, -0.9, -0.3], aimL: [[-0.32, 0.08, 0.94], [-0.94, 0, -0.32]], aimR: [[0.32, 0.08, 0.94], [0.94, 0, -0.32]] };
    const K = (t, u, o = {}) => ({ t, ...base, root: [0, -0.012 * k * (1 + u) / H, (-0.012 - 0.03 * u) * k / H], spine: [2 - 5 * u, 0, 0], spine2: [2 - 3 * u, 0, 0], neck: [0, 0, 0], L: [fl * 0.32, 1.1 * k, Z], R: [-fl * 0.32, 1.245 * k, Z], head: [2, 0, 0], ...o });
    const c = pose2clip(rig, name, { dur: 6.4, loop: true, hands: [1, 1], keys: [K(0, 0), K(1.3, 1, { head: [-5, 6, 1] }), K(2.4, 0.3, { head: [-22, 4, 0], neck: [-7, 0, 0] }), K(3.5, 0.9, { head: [-24, 2, 0], neck: [-7, 0, 0] }), K(4.5, 0.2, { head: [3, -5, -1] }), K(5.5, 0.7), K(6.4, 0)] });
    C[name] = c; rig.hold = held; rig.back(was);
  }
  return name;
}

// ───────── MEND 3: in a talk the hunter's whip hangs coiled at his belt (it stood in his raised fist like a hoop) ─────────
/** his arms while it hangs there: both down, a breath in them; `talk` = the right hand opens towards the other; `nod` */
const HOLD = (k) => ({ R: [-0.075, 1.09 * k, 0.4], aimR: [[0.93, 0.05, 0.3], [-0.05, 0.98, -0.12]], poleR: [-0.8, -1, -0.4] }), TAKE = (k) => ({ R: [-0.075, 1.2 * k, 0.4], aimR: [[0.93, -0.1, 0.3], [-0.1, -0.98, -0.1]], poleR: [-1, -0.7, -0.2], L: [0.05, 1.12 * k, 0.2], aimL: [[-0.7, 0.3, 0.3], [0, 0.1, -1]], poleL: [0.9, -0.8, -0.3] });
const LEND = (k) => ({ R: [-0.1, 1.14 * k, 0.44], aimR: [[0.12, 0.1, 0.98], [0.98, 0, -0.12]], poleR: [-0.7, -1, -0.4] });
const ARMS = (k) => { const H = { R: [-0.262, 0.845 * k, 0.075 * k], L: [0.268, 0.85 * k, 0.045 * k], aimR: [[0.1, -0.97, 0.22], [0.92, 0.05, -0.38]], aimL: [[-0.1, -0.97, 0.2], [-0.92, 0.05, -0.38]], poleR: [-0.7, 0, -1], poleL: [0.7, 0, -1] }, O = { ...H, R: [-0.24, 1.09 * k, 0.33 * k], aimR: [[0.12, 0.12, 0.98], [0.45, 0.88, -0.05]], poleR: [-0.7, -1, -0.5] }; return {
  belt_idle: { hands: [0.34, 0.34], dur: 6.4, keys: [{ t: 0, ...H }, { t: 2.1, ...H, R: [-0.265, 0.85 * k, 0.08 * k], L: [0.27, 0.853 * k, 0.05 * k], head: [1, 2, 0] }, { t: 4.2, ...H, head: [0, -2, 0] }, { t: 6.4, ...H }] },
  belt_talk: { hands: [0.2, 0.34], dur: 5.2, keys: [{ t: 0, ...H }, { t: 0.7, ...O }, { t: 1.5, ...O, R: [-0.26, 1.06 * k, 0.35 * k], head: [4, -2, 0] }, { t: 2.3, ...O, R: [-0.22, 1.12 * k, 0.32 * k], head: [-1, 2, 0] }, { t: 3.3, ...H, head: [3, 0, 0] }, { t: 5.2, ...H }] },
  // he holds the whip out to her, the handle's butt first, the coil under his fist · she takes it (HANDED: hero 'whip_give', also { id, way: 'whip_take' })
  whip_give: { hands: [0.95, 0.34], dur: 5, keys: [{ t: 0, ...H, ...HOLD(k), head: [6, 0, 0] }, { t: 1.6, ...H, ...HOLD(k), head: [2, 0, 0], spine: [3, 0, 0] }, { t: 3.2, ...H, ...HOLD(k), head: [9, 0, 0] }, { t: 5, ...H, ...HOLD(k), head: [6, 0, 0] }] },
  hammer_give: { hands: [0.6, 0.34], dur: 5, keys: [{ t: 0, ...H, ...LEND(k), head: [5, 0, 0] }, { t: 1.6, ...H, ...LEND(k), R: [-0.1, 1.16 * k, 0.45], head: [1, 0, 0], spine: [3, 0, 0] }, { t: 3.2, ...H, ...LEND(k), head: [6, 0, 0] }, { t: 5, ...H, ...LEND(k), head: [5, 0, 0] }] },   // PIECE 4: the old hammer, upright in his fist, held out to Bran
  whip_take: { hands: [0.95, 0.3], dur: 5, keys: [{ t: 0, ...H, ...TAKE(k), head: [12, 0, 0] }, { t: 1.4, ...H, ...TAKE(k), head: [14, -3, 0], spine: [4, 0, 0] }, { t: 2.8, ...H, ...TAKE(k), head: [0, 0, 2] }, { t: 5, ...H, ...TAKE(k), head: [12, 0, 0] }] },
  belt_nod: { hands: [0.34, 0.34], dur: 2.4, keys: [{ t: 0, ...H }, { t: 0.4, ...H, head: [11, 0, 0], neck: [3, 0, 0] }, { t: 0.85, ...H, head: [-1, 0, 0] }, { t: 1.25, ...H, head: [6, 0, 0] }, { t: 1.8, ...H }, { t: 2.4, ...H }] },
}; };
/** the clip of that name on this body -> its name, or null */
export function armsOf(a3, name) { try { if (a3.asset.clips[name] !== undefined) return name; const S = ARMS(a3.asset.height / 1.76)[name]; return S !== undefined && overIdle(a3, name, S) ? name : null; } catch (e) { console.warn('[v2g] no arms ' + name + ':', String(e?.message ?? e)); return null; } }

const HOOK = { on: true };   // (stands in Rope.who while only the belt has something to draw)
const FA = new Float32Array(3), FB = new Float32Array(3);
/** the middle of a fist (bone, hands.js fistOf) in the world */
function fist(b, f, M, out) {
  const x = b[12] + b[0] * f[0] + b[4] * f[1] + b[8] * f[2], y = b[13] + b[1] * f[0] + b[5] * f[1] + b[9] * f[2], z = b[14] + b[2] * f[0] + b[6] * f[1] + b[10] * f[2];
  out[0] = M[0] * x + M[4] * y + M[8] * z + M[12]; out[1] = M[1] * x + M[5] * y + M[9] * z + M[13]; out[2] = M[2] * x + M[6] * y + M[10] * z + M[14];
}
const smooth = (u) => u * u * (3 - 2 * u);
/** the coil at his left hip: two and a half loops under the handle that is stuck through the belt. k = 1 it hangs there .. 0 it is in his hand (between: it goes there). Drawn by the scene's own whip renderer, with that whip's own look */
class Belt {
  constructor(w) {
    this.k = 0.5; this.k = 0; this.her = null; this.ha = null; this.hb = null; this.hh = null; this.sa = null; this.sb = null; this.n = w.n; this.sub = w.sub; this.sides = w.sides; this.p = new Float32Array(w.n * 3); this.mode = 'rest'; this.flash = 0; this.glow = 0; this.glowCol = w.glowCol; this.taut = 0; this.time = 0; this.spin = 0; this.trailW = 0; this.trailLive = 0; this._arc = false;
    this.hist = w.hist; this.grip = { x: 0.5, y: 0.5, z: 0.5 }; this.root = { dx: 0.5, dy: 0.5, dz: 0.5 }; this.pg = new Float64Array(6); this.vx = 0.5; this.vx = 0; this.a = 0.5; this.a = 0; this.lx = 0.5; this.lz = 0.5;
  }
  drawn(a, tmp) { tmp.set(this.p); return tmp; }
  draw(sc, w, h) {
    const ha = sc.heroA; if (ha !== this.ha) { this.ha = ha; this.hb = ha.rig.boneWorld('hips'); this.hh = ha.rig.boneWorld('handR'); }   // (a view of the bone is made once)
    const M = ha.M, b = this.hb, wh = sc.whip, wr = sc.wr; if (!b || !wh || !wr) return; const P = this.p, n = this.n, G = this.grip, D = this.root, q = this.pg, o = ha.opt, k = smooth(this.k);
    // it swings a little after his steps
    this.time += 1 / 60; const sp = (M[12] - this.lx) * M[8] / ha.scale + (M[14] - this.lz) * M[10] / ha.scale; this.lx = M[12]; this.lz = M[14]; this.vx += (-this.a * 60 - this.vx * 4 - Math.max(-6, Math.min(6, sp)) * 0.8) / 60; this.a += this.vx / 60; const sw = Math.max(-0.35, Math.min(0.35, this.a)) + 0.03 * Math.sin(this.time * 1.9);
    if (k < 1) wh.drawn(1, P);   // (where the lash in his hand is)
    const u1 = 1 / ha.scale, her = this.her; let ox, oy, oz, d1, d2, d3;   // the end of the handle where the lash leaves it, and the way the handle points there (world)
    if (her !== null && her.M) {   // from his fist to hers
      if (her !== this.sa) { this.sa = her; this.sb = her.rig.boneWorld('handR'); } fist(this.hh, fistOf(ha.rig, 'R'), M, FA); fist(this.sb, fistOf(her.rig, 'R'), her.M, FB); d1 = FA[0] - FB[0]; d2 = FA[1] - FB[1]; d3 = FA[2] - FB[2]; const l = Math.sqrt(d1 * d1 + d2 * d2 + d3 * d3) || 1; d1 /= l; d2 /= l; d3 /= l; ox = FA[0] + d1 * 5; oy = FA[1] + d2 * 5; oz = FA[2] + d3 * 5;
    } else {   // through the belt, slanted, the butt up and forward
      const x0 = b[12] + BX, y0 = b[13] + BY, z0 = b[14] + BZ, hx = -0.1, hy = -0.93, hz = -0.36; ox = M[0] * x0 + M[4] * y0 + M[8] * z0 + M[12]; oy = M[1] * x0 + M[5] * y0 + M[9] * z0 + M[13]; oz = M[2] * x0 + M[6] * y0 + M[10] * z0 + M[14];
      d1 = (M[0] * hx + M[4] * hy + M[8] * hz) * u1; d2 = (M[1] * hx + M[5] * hy + M[9] * hz) * u1; d3 = (M[2] * hx + M[6] * hy + M[10] * hz) * u1;
    }
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), a = u * (her !== null ? 8.7 : 11.75) + 0.35, rz = 0.088 - 0.012 * u, ry = 0.15 - 0.02 * u, dy = -ry * (1 - Math.cos(a)), dx = 0.012 + 0.034 * Math.sin(u * 9 + 0.6) * u + (dy < -0.15 ? (-0.15 - dy) * 0.12 : 0), dz = Math.sin(a) * rz - dy * sw, c = i * 3;
      const X1 = ox + M[0] * dx + M[4] * dy + M[8] * dz, Y1 = oy + M[1] * dx + M[5] * dy + M[9] * dz, Z1 = oz + M[2] * dx + M[6] * dy + M[10] * dz; if (k >= 1) { P[c] = X1; P[c + 1] = Y1; P[c + 2] = Z1; } else { P[c] += (X1 - P[c]) * k; P[c + 1] += (Y1 - P[c + 1]) * k; P[c + 2] += (Z1 - P[c + 2]) * k; }
    }
    const W1 = ox - d1 * 11, W2 = oy - d2 * 11, W3 = oz - d3 * 11, g = wh.grip, e = wh.root;
    G.x = g.x + (W1 - g.x) * k; G.y = g.y + (W2 - g.y) * k; G.z = g.z + (W3 - g.z) * k; let rx = e.dx + (d1 - e.dx) * k, ry = e.dy + (d2 - e.dy) * k, rz = e.dz + (d3 - e.dz) * k; const l = Math.sqrt(rx * rx + ry * ry + rz * rz) || 1; rx /= l; ry /= l; rz /= l; D.dx = rx; D.dy = ry; D.dz = rz; q[0] = G.x; q[1] = G.y; q[2] = G.z; q[3] = rx; q[4] = ry; q[5] = rz;
    this.glow = her !== null ? 0 : wh.glow * (1 - 0.65 * k); /* (at the belt the shard only smoulders: full, it lit his sash like a fire in the near talks of chapter 2) */ this.spin = wh.spin; wr.tint[0] = o.tint[0]; wr.tint[1] = o.tint[1]; wr.tint[2] = o.tint[2]; wr.flash = o.flash; wr.alpha = o.alpha ?? 1; VP[0] = w; VP[1] = h; sc.env.viewport = VP; wr.draw(this, sc.env, 1);
  }
}
const BX = 0.188, BY = -0.02, BZ = 0.05;   // from the hips (m): to his left, up, forward

const N = 24, WOUND = 11, L = new Float32Array(3), R = new Float32Array(3), Y = new Float32Array(3), VP = [0, 0];
const FACE = { rope: { tone: [0.7, 0.6, 0.43], rim: 0.1, sides: 0 }, whip: { tone: [0.5, 0.3, 0.17], rim: 0.5, sides: 8 } };

export class Rope {
  constructor(sc) {
    this.sc = sc; this._who = null; this.belt = null; this.part = null; this.kind = 'rope'; this.wr = null; this.len = 0.5; this.p = new Float32Array(N * 3); this.hl = this.hr = null;
    // what whip/mesh.js and render.js read of a whip
    this.n = N; this.sub = 3; this.sides = 0; this.mode = 'rope'; this.flash = 0; this.glow = 0; this.glowCol = [0, 0, 0]; this.taut = 0; this.time = 0; this.spin = 0.6; this.trailW = 0; this.trailLive = 0; this._arc = false;
    this.hist = new Float32Array(TRAIL_N * 4); this.grip = { x: 0.5, y: 0.5, z: 0.5 }; this.root = { dx: 0.5, dy: 0.5, dz: 0.5 }; this.pg = new Float64Array(6);
  }
  on(p, part, kind) {
    this._who = p; this.part = part; this.kind = kind; this.len = 0.5; this.sides = FACE[kind].sides; this.hl = p.a3.rig.boneWorld('handL'); this.hr = p.a3.rig.boneWorld('handR'); const gl = this.sc.glr?.webgl2 ? this.sc.glr.gl : null;
    if (this.wr === null && gl) { try { this.wr = new WhipRenderer(gl, { glow: false, trail: false, minPx: 2 }); } catch (e) { console.warn('[v2g] the rope is not drawn:', String(e?.message ?? e)); } }
    if (this.wr !== null) { this.wr.tone.set(FACE[kind].tone); this.wr.rim = FACE[kind].rim; }
  }
  off() { this._who = null; this.part = null; }
  release() { this.off(); if (this.wr !== null) { this.wr.destroy(); this.wr = null; } }
  /** somebody or something of this file is to be drawn */
  get who() { return this._who !== null ? this._who : this.belt !== null && this.belt.k > 0 ? HOOK : null; }
  /** the hunter's own whip is not in his fist: it is in her hands, or it hangs at his belt */
  get lent() { return (this._who !== null && this.kind === 'whip') || (this.belt !== null && this.belt.k > 0); }
  /** every tick (people.js): talk = he stands in a talk · now = under a cut, or a fight begins: at once */
  hang(talk, now, dt) { let B = this.belt; const w = this.sc.whip; if (!w || (!talk && B === null)) return; if (B === null || B.n !== w.n || B.sides !== w.sides || B.sub !== w.sub) B = this.belt = new Belt(w); B.k = now ? (talk ? 1 : 0) : Math.max(0, Math.min(1, B.k + (talk ? dt : -dt) / 0.26)); }
  drawn(a, tmp) { tmp.set(this.p); return tmp; }
  /** after the bodies (their places are those of this frame) */
  draw(w, h) {
    if (this.belt !== null && this.belt.k > 0 && !(this._who !== null && this.kind === 'whip')) this.belt.draw(this.sc, w, h); if (this._who === null) return;
    const p = this._who, sc = this.sc; if (p === null || this.wr === null) return; if (!p.on || sc.people.list.indexOf(p) < 0 || sc.parts.list.indexOf(this.part) < 0) { this.off(); return; }
    const M = p.a3.M, P = this.p, G = this.grip, D = this.root, o = p.a3.opt, wr = this.wr; fist(this.hl, fistOf(p.a3.rig, 'L'), M, L); fist(this.hr, fistOf(p.a3.rig, 'R'), M, R); sc.parts.eye(this.part, Y);
    let dx = L[0] - R[0], dy = L[1] - R[1], dz = L[2] - R[2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; dx /= l; dy /= l; dz /= l;
    let i0 = 0, ax = L[0], ay = L[1], az = L[2];
    if (this.kind === 'rope') {   // the loose end hangs from the hand behind
      const g = p.a3.M[13] + 3, drop = Math.min(30, R[1] - g); for (let i = 0; i < 4; i++) { const u = (4 - i) / 4; P[i * 3] = R[0] - dx * 5 * Math.sin(u * 1.57); P[i * 3 + 1] = R[1] - drop * u * u * (1.4 - 0.4 * u) - 1; P[i * 3 + 2] = R[2] - dz * 5 * Math.sin(u * 1.57) - 2 * u; }
      P[12] = R[0]; P[13] = R[1]; P[14] = R[2]; P[15] = L[0]; P[16] = L[1]; P[17] = L[2]; i0 = 5;
    } else { G.x = R[0] + dx * 3; G.y = R[1] + dy * 3; G.z = R[2] + dz * 3; D.dx = dx; D.dy = dy; D.dz = dz; const q = this.pg; q[0] = G.x; q[1] = G.y; q[2] = G.z; q[3] = dx; q[4] = dy; q[5] = dz; ax = G.x + dx * 11; ay = G.y + dy * 11; az = G.z + dz * 11; P[0] = ax; P[1] = ay; P[2] = az; }
    const wound = this.kind === 'whip' ? WOUND : 0, ex = Y[0] - ax, ey = Y[1] - ay, ez = Y[2] - az, d = Math.sqrt(ex * ex + ey * ey + ez * ez); if (d > this.len) this.len = d; const sag = wound > 0 ? 3.2 + Math.min(5, (this.len - d) * 0.5) : Math.min(9, 0.8 + (this.len - d) * 0.6), n = N - 1 - i0 - wound;
    for (let i = 1; i <= n; i++) { const u = i / n, k = (i0 + i) * 3; P[k] = ax + ex * u; P[k + 1] = ay + ey * u - sag * 4 * u * (1 - u); P[k + 2] = az + ez * u; }
    if (wound > 0) {   // MEND 3: twice round the iron ring and through its own turn, the end hanging down from it
      const h = Math.sqrt(ex * ex + ez * ez) || 1, fx = ex / h, fz = ez / h; for (let i = 1; i <= wound; i++) { const k = (i0 + n + i) * 3, t = i / 7; if (i <= 7) { const a = t * 11.6; P[k] = Y[0] + fx * Math.sin(a) * 3.4 - fz * (t * 4 - 2); P[k + 1] = Y[1] - 3.2 + 3.4 * Math.cos(a); P[k + 2] = Y[2] + fz * Math.sin(a) * 3.4 + fx * (t * 4 - 2); } else { const v = (i - 7) / (wound - 7); P[k] = Y[0] - fz * (2 + v * 2) - fx * 3 * Math.sin(v * 2.6); P[k + 1] = Y[1] - 5 - v * 25; P[k + 2] = Y[2] + fx * (2 + v * 2) - fz * 3 * Math.sin(v * 2.6); } }
    }
    this.time += 1 / 60; wr.tint[0] = o.tint[0]; wr.tint[1] = o.tint[1]; wr.tint[2] = o.tint[2]; wr.alpha = o.alpha ?? 1; VP[0] = w; VP[1] = h; sc.env.viewport = VP; wr.draw(this, sc.env, 1);
  }
}
