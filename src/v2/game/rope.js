// v2g - A ROPE IN SOMEBODY'S HANDS (PIECE 2: the anchor bell of both nights). docs/v2/ANIM_LIBRARY.md 14, docs/v2/ENGINE_API.md 15
//   1697      Agnes rings: a straw rope from the iron eye of the clapper over the rail into her two fists, its end hanging below them
//   tonight   "the rope is gone; he loops the whip through the iron eye and gives Sera the grip": the same line with his whip's face - the handle in her hands, the bell shard at the eye
// The line is made every frame from the hands as they are drawn and from the bell's tilt (game/parts.js), and drawn by the whip's own renderer (whip/render.js): what mesh.js reads of a whip, this has.
// Who pulls, when: stagecam.js ring(), only under a cut. Nothing is allocated per frame; without a scene of this kind the renderer is never made.
import { WhipRenderer } from '../whip/render.js';
import { TRAIL_N } from '../whip/sim.js';
import { pose2clip } from '../char3d/clips2.js';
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

const N = 16, L = new Float32Array(3), R = new Float32Array(3), Y = new Float32Array(3), VP = [0, 0];
const FACE = { rope: { tone: [0.7, 0.6, 0.43], rim: 0.1, sides: 0 }, whip: { tone: [0.5, 0.3, 0.17], rim: 0.5, sides: 8 } };

export class Rope {
  constructor(sc) {
    this.sc = sc; this.who = null; this.part = null; this.kind = 'rope'; this.wr = null; this.len = 0.5; this.p = new Float32Array(N * 3); this.hl = this.hr = null;
    // what whip/mesh.js and render.js read of a whip
    this.n = N; this.sub = 3; this.sides = 0; this.mode = 'rope'; this.flash = 0; this.glow = 0; this.glowCol = [0, 0, 0]; this.taut = 0; this.time = 0; this.spin = 0.6; this.trailW = 0; this.trailLive = 0; this._arc = false;
    this.hist = new Float32Array(TRAIL_N * 4); this.grip = { x: 0.5, y: 0.5, z: 0.5 }; this.root = { dx: 0.5, dy: 0.5, dz: 0.5 }; this.pg = new Float64Array(6);
  }
  on(p, part, kind) {
    this.who = p; this.part = part; this.kind = kind; this.len = 0.5; this.sides = FACE[kind].sides; this.hl = p.a3.rig.boneWorld('handL'); this.hr = p.a3.rig.boneWorld('handR'); const gl = this.sc.glr?.webgl2 ? this.sc.glr.gl : null;
    if (this.wr === null && gl) { try { this.wr = new WhipRenderer(gl, { glow: false, trail: false, minPx: 2 }); } catch (e) { console.warn('[v2g] the rope is not drawn:', String(e?.message ?? e)); } }
    if (this.wr !== null) { this.wr.tone.set(FACE[kind].tone); this.wr.rim = FACE[kind].rim; }
  }
  off() { this.who = null; this.part = null; }
  release() { this.off(); if (this.wr !== null) { this.wr.destroy(); this.wr = null; } }
  /** the hunter's own whip is in her hands */
  get lent() { return this.who !== null && this.kind === 'whip'; }
  drawn(a, tmp) { tmp.set(this.p); return tmp; }
  _fist(b, f, M, out) {   // the middle of a fist in the world
    const x = b[12] + b[0] * f[0] + b[4] * f[1] + b[8] * f[2], y = b[13] + b[1] * f[0] + b[5] * f[1] + b[9] * f[2], z = b[14] + b[2] * f[0] + b[6] * f[1] + b[10] * f[2];
    out[0] = M[0] * x + M[4] * y + M[8] * z + M[12]; out[1] = M[1] * x + M[5] * y + M[9] * z + M[13]; out[2] = M[2] * x + M[6] * y + M[10] * z + M[14];
  }
  /** after the bodies (their places are those of this frame) */
  draw(w, h) {
    const p = this.who, sc = this.sc; if (p === null || this.wr === null) return; if (!p.on || sc.people.list.indexOf(p) < 0 || sc.parts.list.indexOf(this.part) < 0) { this.off(); return; }
    const M = p.a3.M, P = this.p, G = this.grip, D = this.root, o = p.a3.opt, wr = this.wr; this._fist(this.hl, fistOf(p.a3.rig, 'L'), M, L); this._fist(this.hr, fistOf(p.a3.rig, 'R'), M, R); sc.parts.eye(this.part, Y);
    let dx = L[0] - R[0], dy = L[1] - R[1], dz = L[2] - R[2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; dx /= l; dy /= l; dz /= l;
    let i0 = 0, ax = L[0], ay = L[1], az = L[2];
    if (this.kind === 'rope') {   // the loose end hangs from the hand behind
      const g = p.a3.M[13] + 3, drop = Math.min(30, R[1] - g); for (let i = 0; i < 4; i++) { const u = (4 - i) / 4; P[i * 3] = R[0] - dx * 5 * Math.sin(u * 1.57); P[i * 3 + 1] = R[1] - drop * u * u * (1.4 - 0.4 * u) - 1; P[i * 3 + 2] = R[2] - dz * 5 * Math.sin(u * 1.57) - 2 * u; }
      P[12] = R[0]; P[13] = R[1]; P[14] = R[2]; P[15] = L[0]; P[16] = L[1]; P[17] = L[2]; i0 = 5;
    } else { G.x = R[0] + dx * 3; G.y = R[1] + dy * 3; G.z = R[2] + dz * 3; D.dx = dx; D.dy = dy; D.dz = dz; const q = this.pg; q[0] = G.x; q[1] = G.y; q[2] = G.z; q[3] = dx; q[4] = dy; q[5] = dz; ax = G.x + dx * 11; ay = G.y + dy * 11; az = G.z + dz * 11; P[0] = ax; P[1] = ay; P[2] = az; }
    const ex = Y[0] - ax, ey = Y[1] - ay, ez = Y[2] - az, d = Math.sqrt(ex * ex + ey * ey + ez * ez); if (d > this.len) this.len = d; const sag = Math.min(9, 0.8 + (this.len - d) * 0.6), n = N - 1 - i0;
    for (let i = 1; i <= n; i++) { const u = i / n, k = (i0 + i) * 3; P[k] = ax + ex * u; P[k + 1] = ay + ey * u - sag * 4 * u * (1 - u); P[k + 2] = az + ez * u; }
    this.time += 1 / 60; wr.tint[0] = o.tint[0]; wr.tint[1] = o.tint[1]; wr.tint[2] = o.tint[2]; wr.alpha = o.alpha ?? 1; VP[0] = w; VP[1] = h; sc.env.viewport = VP; wr.draw(this, sc.env, 1);
  }
}
