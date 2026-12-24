// v2g - THREE MEN IN ONE LINE (PIECE 4, STAGE; docs/v2/PIECE4.md 8.4 `chain_takes`, 10.4 THE HOLD): the hunter's whip, taut from his two fists to the smith's wrist, and the burning chain from the furnace round the
// smith's waist. It stands in the scene's place for a rope (sc.rope: who, lent, belt, hang, off, release, draw: rope.js, duo.js Watch) and is drawn after the bodies by the whip's own renderer.
//   on(p)      p = the person who is hauled (people.js row) · off()
//   slide(px)  all three go so far towards the furnace, on the line between them (the film: 14 px, the hold: the rest of 40)
//   slack 0..1 written by whoever holds the button: 0 the line is taut, 1 it has slipped a hand's breadth and hangs
//   heat 0..1  how white the chain burns
// It lives as long as the director keeps the picture (dir.stays, stagecam.js). Nothing is allocated per frame.
import { WhipRenderer } from '../whip/render.js';
import { TRAIL_N } from '../whip/sim.js';
import { E } from '../fx/engine.js';
import { SPR } from '../fx/sprites.js';

/** where the chain comes from: the furnace's mouth (world/forge.js: the furnace stands at 1500, 2860 and is 420 wide) */
export const MOUTH = [1500, 58, 2592];
const LINK = 15, PER = 9, RING = 26, FULL = 26;   // px a link is long · points that draw one · points round his waist · links at most
/** one link as one stroke of the pen: along it (0..1), across it (-1..1): out on one side, back on the other, out again */
const PEN = [[0, 0], [0.12, 0.8], [0.5, 1], [0.88, 0.8], [1.08, 0], [0.88, -0.8], [0.5, -1], [0.12, -0.8], [0.3, 0.98]], PU = new Float64Array(PER), PV = new Float64Array(PER);
for (let i = 0; i < PER; i++) { PU[i] = PEN[i][0]; PV[i] = PEN[i][1]; }

/** what whip/mesh.js and render.js read of a whip */
class Line {
  constructor(n, sides, sub) { this.n = n; this.sub = sub; this.sides = sides; this.mode = 'rope'; this.flash = 0; this.glow = 0; this.glowCol = [0, 0, 0]; this.taut = 0; this.time = 0; this.spin = 0.6; this.trailW = 0; this.trailLive = 0; this._arc = false; this.p = new Float32Array(n * 3); this.hist = new Float32Array(TRAIL_N * 4); this.grip = { x: 0.5, y: 0.5, z: 0.5 }; this.root = { dx: 0.5, dy: 0.5, dz: 0.5 }; this.pg = new Float64Array(6); }
  drawn(a, tmp) { tmp.set(this.p); return tmp; }
}
const EMB = E({ sprite: SPR.EMBER, n: 2, shape: 3, rad: 9, h: [0, 8], speed: [14, 60], drag: 0.8, grav: -50, life: [0.4, 0.9], size: [2.6, 4.8], c0: [3.4, 1.5, 0.35, 1], c1: [1.6, 0.25, 0.04, 0], min: 1 });   // embers off the chain
const A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0];

export class ThreeLine {
  constructor(sc) { this.sc = sc; this.p = null; this.was = null; this.belt = null; this.w = new Line(34, 8, 2); this.c = new Line(RING + FULL * PER, 0, 1); this.wr = null; this.cr = null; this.slack = 0.5; this.slack = 0; this.heat = 1.5; this.heat = 1; this.vp = [0, 0]; this.t = 0.5; this.dust = 0.5; }
  get live() { const d = this.sc.host?.dir; return this.p !== null && this.p.on && d !== undefined && d.stays === true && this.sc.people.list.indexOf(this.p) >= 0; }
  get who() { return this.live ? this.p : null; }
  get lent() { return this.live; }
  on(p) {
    const sc = this.sc; if (sc.rope !== this) { this.was = sc.rope; sc.rope = this; } this.p = p; this.slack = 0; this.heat = 1; const gl = sc.glr?.webgl2 ? sc.glr.gl : null;
    if (this.wr === null && gl) { try { this.wr = new WhipRenderer(gl, { glow: false, trail: false, minPx: 2 }); this.cr = new WhipRenderer(gl, { glow: false, trail: false, minPx: 2, tone: [1, 0.2, 0.035], rim: 0 }); } catch (e) { console.warn('[v2g] the line of three is not drawn:', String(e?.message ?? e)); } }
  }
  hang() {}
  off() { const sc = this.sc; if (sc.rope === this) { sc.rope = this.was; sc._whipReset = true; } this.was = null; this.p = null; }
  release() { const w = this.was; this.off(); w?.release(); for (const r of [this.wr, this.cr]) if (r !== null) r.destroy(); this.wr = this.cr = null; }
  slide(px) {
    const p = this.p, sc = this.sc, h = sc.sim?.hero; if (p === null || !h) return; let dx = MOUTH[0] - p.x, dz = MOUTH[2] - p.z; const l = Math.sqrt(dx * dx + dz * dz) || 1; dx *= px / l; dz *= px / l;
    p.x += dx; p.z += dz; h.x += dx; h.z += dz; if (h.safe) { h.safe.x = h.x; h.safe.z = h.z; }
  }
  /** sparks at the soles, embers off the chain (the film's and the hold's tick) */
  tick(dt) {
    this.t += dt; const F = this.sc.fx?.particles, p = this.p; if (p === null) return; const a = p.a3;
    if (a.asset.clips.push && a.anim.cur?.name === 'push') a.anim.t = 0.42 + 0.1 * Math.sin(this.t * 5) + 0.03 * Math.sin(this.t * 31);   // he holds against it: the lean of a push, trembling
    if (!F || (this.dust -= dt) > 0) return; this.dust = 0.07; const k = 0.1 + 0.9 * Math.random(); F.emit(EMB, p.x + (MOUTH[0] - p.x) * k, p.y + 50, p.z + (MOUTH[2] - p.z) * k, 0, 1, 0, 1, p.y);
  }
  draw(w, hgt) {
    const sc = this.sc; if (!this.live) { this.off(); return; } const p = this.p, a = p.a3, h = sc.heroA; if (this.wr === null || !a || !h) return; this.vp[0] = w; this.vp[1] = hgt; sc.env.viewport = this.vp;
    // the whip: the handle in the fist that is further from the smith, through the other one, to his wrist and three times round it
    h.fistPoint('L', A); h.fistPoint('R', B); a.fistPoint('R', C); const M = a.M, k = a.asset.height / 1.8;
    { const la = (A[0] - C[0]) ** 2 + (A[2] - C[2]) ** 2, lb = (B[0] - C[0]) ** 2 + (B[2] - C[2]) ** 2, R = la > lb ? A : B, F = la > lb ? B : A, L = this.w, P = L.p, G = L.grip, D = L.root; const wy = C[1] + 1.5;
      let dx = F[0] - R[0], dy = F[1] - R[1], dz = F[2] - R[2]; const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; dx /= l; dy /= l; dz /= l; G.x = R[0]; G.y = R[1]; G.z = R[2]; D.dx = dx; D.dy = dy; D.dz = dz; const q = L.pg; q[0] = G.x; q[1] = G.y; q[2] = G.z; q[3] = dx; q[4] = dy; q[5] = dz;
      const n = L.n, wound = 12, m = n - wound - 2, ax = F[0], ay = F[1], az = F[2], ex = C[0] - ax, ey = wy - ay, ez = C[2] - az, sag = 1.2 + this.slack * 16, hum = (1 - this.slack) * 0.7 * Math.sin(this.t * 90); P[0] = R[0] + dx * 11; P[1] = R[1] + dy * 11; P[2] = R[2] + dz * 11; if (l < 13) { P[0] = ax; P[1] = ay; P[2] = az; }
      for (let i = 0; i <= m; i++) { const u = i / m, o = (i + 1) * 3, s = 4 * u * (1 - u); P[o] = ax + ex * u; P[o + 1] = ay + ey * u - (sag + hum) * s; P[o + 2] = az + ez * u; }
      const e = Math.sqrt(ex * ex + ez * ez) || 1, fx = ex / e, fz = ez / e; for (let i = 1; i <= wound; i++) { const o = (m + 1 + i) * 3, t = i / wound, an = t * 15; P[o] = C[0] - fz * Math.cos(an) * 4 + fx * (t * 5 - 3); P[o + 1] = wy + Math.sin(an) * 4 - t * 3; P[o + 2] = C[2] + fx * Math.cos(an) * 4 + fz * (t * 5 - 3); }
      L.time += 1 / 60; L.taut = 0.5 * (1 - this.slack); const o = h.opt, wr = this.wr; wr.tint[0] = o.tint[0]; wr.tint[1] = o.tint[1]; wr.tint[2] = o.tint[2]; wr.draw(L, sc.env, 1); }
    // the chain: twice round his waist, then link by link to the mouth of the furnace
    { const L = this.c, P = L.p, y0 = M[13] + 58 * k, r = 11.5 * k; let dx = MOUTH[0] - M[12], dy = MOUTH[1] - y0, dz = MOUTH[2] - M[14]; const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; dx /= l; dy /= l; dz /= l; const f = Math.sqrt(dx * dx + dz * dz) || 1, ux = dx / f, uz = dz / f;
      for (let i = 0; i < RING; i++) { const t = i / (RING - 1), an = -t * 12.566, c = Math.cos(an), s = Math.sin(an), o = i * 3; P[o] = M[12] + (ux * c - uz * s) * r * 1.12; P[o + 1] = y0 + 4 - t * 7 + 1.4 * Math.sin(i * 2.9); P[o + 2] = M[14] + (uz * c + ux * s) * r * 1.12; }
      const from = r * 1.05, N = Math.min(FULL, Math.max(1, Math.floor((l - from) / LINK))), st = (l - from) / N; let o = RING * 3; for (let i = 0; i < FULL; i++) { const j = Math.min(i, N - 1), v = j & 1, w0 = from + j * st, u0 = j / N, sag = 7 * 4 * u0 * (1 - u0), x = M[12] + dx * w0, y = y0 + dy * w0 - sag, z = M[14] + dz * w0;
        for (let q = 0; q < PER; q++) { const s = i < N ? PU[q] * st : st, c = i < N ? PV[q] * 4.6 : 0; P[o++] = x + dx * s + (v ? 0 : -uz * c); P[o++] = y + dy * s + (v ? c : 0); P[o++] = z + dz * s + (v ? 0 : ux * c); } }
      L.time += 1 / 60; const cr = this.cr, b = this.heat * (1 + 0.08 * Math.sin(this.t * 23)); cr.tint[0] = 3.6 * b; cr.tint[1] = 1.7 * b; cr.tint[2] = 1.1 * b; cr.draw(L, sc.env, 1); }
  }
}

/** nothing in the hunter's hand: while it stands in the scene's place for a rope his whip is not drawn (a film in which he holds something else). emptyHand(sc) -> a function that gives the place back */
export function emptyHand(sc) {
  const was = sc.rope, N = { who: null, lent: true, belt: null, on() {}, off() {}, hang() {}, draw() {}, release() { was?.release(); } }; sc.rope = N;
  return () => { if (sc.rope === N) { sc.rope = was; sc._whipReset = true; } };
}
