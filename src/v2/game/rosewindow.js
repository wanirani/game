// v2g - THE CHAPEL'S MOMENT (PIECE 2, MAGIC; docs/v2/FX.md 18.1): seven candles wake the dead rose window. Owned and driven by the lights layer (lights.js); reads the rules, never writes them.
//   a candle catches   a warm ring runs from its foot over floor and wall, its note is the next of a rising scale (the room itself lifts with lights.js' thirds)
//   the seventh        the flames bow, then stand tall; 0.45 s later the window lights from its heart to its rim (1.5 s); its picture comes down over the floor from the wall to the pews (from 0.9 s to 2.6 s);
//                      five shafts of coloured light stand in the air, dust and petals hang in them; whoever walks there wears the glass: rose on the left, amber in the middle, blue on the right
//   afterwards         it stays: a room loaded with its candles lit has all of it at once (the baked window is lit then, the light over it is thinner)
// The place is read from the area's own data: the deco `rosewindow` of the stage. Cost: one draw (the picture `k_art` of the kit, 2 x 576 vertices) and ten quads while it is in sight. Nothing is made per frame.
import { E } from '../fx/engine.js';
import { SPR } from '../fx/sprites.js';
import { RG } from '../fx/worldrings.js';
import { VERT_BYTES } from '../b/world.js';

export const ROSE = {
  heart: 0.45, open: 1.5, down: 0.9, fall: 1.7,      // seconds after the seventh: the heart lights · it opens · the floor begins · it has fallen
  glass: 1.05, glassLit: 0.34, floor: 0.6,           // how bright: the window's own light (over dead glass / over the lit glass of the next build), its picture on the floor
  rx: 285, rz: 190, dz: 235,                         // the picture on the floor: half sizes, how far before the wall its middle lies
  // the shafts and what a body wears in them: [where across the picture -1..1, half width, colour]
  shaft: [[-0.8, 46, [0.95, 0.16, 0.2]], [-0.36, 40, [1.15, 0.5, 0.16]], [0.04, 54, [1.2, 0.76, 0.34]], [0.44, 38, [1.0, 0.26, 0.24]], [0.84, 44, [0.24, 0.4, 1.15]]], shaftA: 0.17,
  body: [[-150, [1.0, 0.24, 0.3], 0.95], [10, [1.0, 0.7, 0.32], 0.9], [165, [0.34, 0.46, 1.0], 0.95]], bodyR: 250,
  room: [0.5, 0.2, 0.19],                            // what the window adds to the room's own light (its middle third)
};
/** the ring of one candle (r1 grows with how many burn) and the ring of the seventh */
const ONE = RG({ r0: 6, r1: 300, dur: 0.85, hold: 0.05, fade: 0.45, col: [1.0, 0.6, 0.26], str: 0.5, width: 15, ky: 0.55, ease: 1, dim: 0.8, spare: 1, fill: 0.06 });
const ALL = RG({ r0: 20, r1: 1150, dur: 2.0, hold: 0.05, fade: 0.9, col: [1.1, 0.6, 0.36], str: 0.5, width: 34, ky: 0.5, gap: 120, gapStr: 0.4, ease: 0.55, dim: 0.75, spare: 1, fill: 0.05 });
const DUST = E({ sprite: SPR.EMBER, shape: 3, rad: 40, h: [0, 30], speed: [3, 12], grav: -2, life: [2.6, 4.4], size: [1.7, 3.2], c0: [2.1, 1.5, 0.8, 0.75], c1: [1.2, 0.6, 0.3, 0], fadeIn: 0.35, amb: 1, min: 0 });
const LEAFLIGHT = E({ sprite: SPR.FLAKE, shape: 3, rad: 60, h: [0, 20], speed: [14, 44], grav: 17, drag: 0.5, life: [2.4, 3.6], size: [4.5, 8], spin: [-3, 3], c0: [1.7, 0.42, 0.36, 1], c1: [1.3, 0.3, 0.12, 0], fadeIn: 0.12, floor: 1, min: 0 });

const N = 24, M = 4, VN = N * M * 6, CUT = [0, 0.22, 0.46, 0.74, 1];
const sm = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x)), byte = (x) => (x <= 0 ? 0 : x >= 2 ? 255 : (x * 127.5 + 0.5) | 0);
const P = new Float64Array(12), Q = new Float64Array(5);

export class RoseLight {
  constructor(sc) { this.sc = sc; this.on = false; this.t = -1; this.lit = false; this.baked = false; this.x = this.y = this.z = this.r = 0; this.fy = 0; this.buf = null; this.f32 = null; this.done = false; this.rows = []; this.acc = 0; this.k = 0; this.group = null; this.stat = { t: -1, verts: 0 }; }
  /** the area stands, its candles are known. all = every candle of the group burns already */
  enter(area, group, all, floorY) {
    this.on = false; this.t = -1; this.k = 0; this.lit = false; this.rows.length = 0; this.group = group; const p = (area?.stage?.parts ?? []).find((q) => q.mesh === 'rosewindow'); if (!p || group === null) return;
    this.x = p.x; this.y = p.y; this.z = p.z; this.r = (p.r ?? 70) * 0.99; this.fy = floorY; this.baked = !!p.lit; this.on = true; this.done = false; this._mesh();
    const L = this.sc.W.lights; for (const [dx, c] of ROSE.body) { const row = { x: this.x + dx, y: 170, z: this.z - ROSE.dz - 10, r: ROSE.bodyR, c, i: 0.5 }; row.i = 0; L.push(row); this.rows.push(row); }
    if (all) { this.lit = true; this.t = 60; }
  }
  release() { this.on = false; this.lit = false; this.t = -1; this.rows.length = 0; }
  /** a candle has caught, the n-th of the room: its ring */
  one(L, n) { const fx = this.sc.fx; if (!fx) return; fx.rings.play(ONE, L.x, L._gy + 1, L.z - 6, 0.8 + 0.09 * n, 0.8 + 0.05 * n); }
  /** the last one */
  all() {
    if (!this.on || this.lit) return; this.lit = true; this.t = 0; this.done = false; this.acc = 0;
  }
  /** back to dark (a fall before the group was full can not happen; a story that starts over can) */
  dark() { this.lit = false; this.t = -1; this.k = 0; for (let i = 0; i < this.rows.length; i++) this.rows[i].i = 0; }
  _open() { return this.t >= 60 ? 1 : sm((this.t - ROSE.heart) / ROSE.open); }
  _down() { return this.t >= 60 ? 1 : sm((this.t - ROSE.down) / ROSE.fall); }
  tick(dt, cx, cz) {
    if (!this.on || !this.lit) return; const was = this.t; if (this.t < 60) this.t = Math.min(60, this.t + dt); this.stat.t = this.t; const t = this.t, fx = this.sc.fx, k = this._down();
    for (let i = 0; i < this.rows.length; i++) this.rows[i].i = ROSE.body[i][2] * k;
    this.k = k; if (!fx || dt <= 0) return; const dx = this.x - cx, dz = this.z - cz; if (dx * dx + dz * dz > 1440000) return;
    if (was < ROSE.heart && t >= ROSE.heart) { fx.rings.play(ALL, this.x, this.fy + 1, this.z - 60, 1, 1); fx.light(this.x, this.y - 30, this.z - 90, 520, [1, 0.62, 0.34], 1.4, 1.6, 0, 1); }
    this.acc += dt; const F = fx.particles, low = this.sc.perf.tier === 'low'; if (this.acc < (t < 5 ? 0.09 : low ? 0.5 : 0.22)) return; this.acc = 0; if (k < 0.15) return;
    const u = (this.sc.sim.time * 3.317) % 1, v = (this.sc.sim.time * 7.93) % 1, x = this.x + (u * 2 - 1) * ROSE.rx * 0.8, z = this.z - 60 - v * (ROSE.dz + 60), y = this.fy + 20 + (1 - v) * 150;
    F.tag = 1; F.emit(DUST, x, y, z, 0, 1, 0, 1, this.fy); if (t < 4.5) F.emit(LEAFLIGHT, this.x + (u * 2 - 1) * this.r, this.y - 20, this.z - 40 - v * 60, 0.1, -0.2, -1, 1, this.fy + 1); F.tag = 0;
  }
  /** what the window adds to the light of the middle third (lights.js world): C = its [r, g, b] at o */
  room(C, o) { if (!this.on || this.k <= 0) return; const k = this.k * (0.97 + 0.03 * Math.sin(this.sc.sim.time * 0.7)); C[o] += ROSE.room[0] * k; C[o + 1] += ROSE.room[1] * k; C[o + 2] += ROSE.room[2] * k; }
  /** the two rounds of the picture, once per room: positions and places in the picture; the colours are written as it opens */
  _mesh() {
    if (!this.buf) { this.buf = new Uint8Array(2 * VN * VERT_BYTES); this.f32 = new Float32Array(this.buf.buffer); } const f = this.f32, U = 160 / 1024 * 0.985, V = 160 / 512 * 0.985, uc = 160 / 1024, vc = 160 / 512; let o = 0;
    for (let s = 0; s < 2; s++) for (let i = 0; i < N; i++) for (let m = 0; m < M; m++) for (let c = 0; c < 6; c++) {
      const a = (i + (c === 1 || c === 2 || c === 4 ? 1 : 0)) / N * 6.283185, q = CUT[m + (c === 2 || c === 4 || c === 5 ? 1 : 0)], x = Math.cos(a) * q, y = Math.sin(a) * q;
      if (s === 0) { f[o] = this.x + x * this.r; f[o + 1] = this.y + y * this.r; f[o + 2] = this.z - 2.4; }
      else { const w = 1 - 0.2 * y; f[o] = this.x + x * ROSE.rx * w; f[o + 1] = this.fy + 1.2; f[o + 2] = this.z - ROSE.dz + y * ROSE.rz; }   // (light from a high window: wider the farther it has fallen)
      f[o + 3] = uc + x * U; f[o + 4] = vc - y * V; o += VERT_BYTES / 4;
    }
  }
  /** colours of this moment. The window opens from the heart; the floor's picture comes down from the wall */
  _ink() {
    const u = this.buf, f = this.f32, a = this._open(), d = this._down(), full = this.t >= 60, br = full ? 1 : 1 + 0.45 * sm((this.t - 0.6) / 1.1) * (1 - sm((this.t - 2.2) / 2.2)), g = (this.baked ? ROSE.glassLit : ROSE.glass) * br, fl = ROSE.floor * (0.7 + 0.3 * br); let o = 0;
    for (let s = 0; s < 2; s++) for (let i = 0; i < VN; i++) {
      const b = o * VERT_BYTES; let k;
      if (s === 0) { const x = (f[o * 7] - this.x) / this.r, y = (f[o * 7 + 1] - this.y) / this.r, q = Math.sqrt(x * x + y * y); k = g * sm((a * 1.5 - q) / 0.5); u[b + 20] = byte(1.1 * k); u[b + 21] = byte(1.0 * k); u[b + 22] = byte(0.92 * k); u[b + 26] = 6; }
      else { const y = (f[o * 7 + 2] - this.z + ROSE.dz) / ROSE.rz; k = fl * sm((d * 2.7 - (1 - y)) / 0.7) * (0.72 + 0.28 * y); u[b + 20] = byte(1.12 * k); u[b + 21] = byte(0.92 * k); u[b + 22] = byte(0.9 * k); u[b + 26] = 5; }
      u[b + 23] = 128; u[b + 24] = 0; u[b + 25] = 0; u[b + 27] = 90; o++;
    }
    if (full) this.done = true;
  }
  _far(tx, tz) { const dx = this.x - tx, dz = this.z - tz; return dx > 1150 || dx < -1150 || dz < -500 || dz > 1500; }
  /** the picture itself, into the scene's batch: its own segment, drawn with the kit's `art` -> the texture | null */
  art(b, tx, tz) {
    this.stat.verts = 0; if (!this.on || !this.lit || this.t < ROSE.heart || this._far(tx, tz)) return null; const T = this.sc.tex?.k_art; if (!T) return null;
    if (!this.done) this._ink(); b.copy(this.buf, 2 * VN); this.stat.verts = 2 * VN; return T;
  }
  /** the shafts and the bloom round the window, into the glow batch */
  glows(b, tx, tz, g) {
    if (!this.on || !this.lit || this.t < ROSE.heart || this._far(tx, tz)) return; const a = this._open(), d = this._down(), t = this.sc.sim.time, S = ROSE.shaft, fl = this.t >= 60 ? 0 : sm((this.t - 0.5) / 0.9) * (1 - sm((this.t - 2) / 2.4));
    const r = this.r * (1.5 + 0.5 * a + 0.5 * fl); P[0] = this.x - r; P[1] = this.y - r; P[2] = this.z - 24; P[3] = this.x + r; P[4] = this.y - r; P[5] = P[2]; P[6] = this.x + r; P[7] = this.y + r; P[8] = P[2]; P[9] = this.x - r; P[10] = this.y + r; P[11] = P[2];
    Q[0] = 1.2; Q[1] = 0.6; Q[2] = 0.36; Q[3] = (0.2 + 0.35 * fl) * a; Q[4] = 0.6; b.quadC(P, g, Q, 0, 0, 6);
    if (d > 0.01) for (let i = 0; i < S.length; i++) {
      const s = S[i], c = s[2], wx = this.x + s[0] * this.r * 0.8, fx = this.x + s[0] * ROSE.rx * 0.92, w0 = s[1] * 0.42, w1 = s[1] * 1.7, z1 = this.z - ROSE.dz - 70, y1 = this.fy - 60;
      P[0] = fx - w1; P[1] = y1; P[2] = z1; P[3] = fx + w1; P[4] = y1; P[5] = z1; P[6] = wx + w0; P[7] = this.y + 70; P[8] = this.z - 14; P[9] = wx - w0; P[10] = this.y + 70; P[11] = this.z - 14;
      Q[0] = c[0]; Q[1] = c[1]; Q[2] = c[2]; Q[3] = ROSE.shaftA * d * (1 + 0.8 * fl) * (0.86 + 0.14 * Math.sin(t * 0.5 + i * 1.9)); Q[4] = 0.6; b.quadC(P, g, Q, 0, 0, 2);
    }
  }
}
