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
const LINK = 13, SET = 13, WAIST = 13, FULL = 26;   // px from link to link · links of one mesh · links twice round his waist · links to the furnace at most
/** SET links in one mesh, each with a bone of its own: a flat ring of round iron, 18 long and 9 wide */
function links() {
  const N = 14, K = 5, pos = [], nrm = [], idx = [], joints = [], weights = [];
  for (let l = 0; l < SET; l++) for (let i = 0; i < N; i++) {
    const t = i / N * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), cx = c * 4 + Math.sign(c) * (Math.abs(c) > 0.2 ? 3.6 : 0), cz = s * 3.6;
    for (let k = 0; k < K; k++) { const a = k / K * Math.PI * 2, q = Math.cos(a), y = Math.sin(a), o = (l * N + i) * K, i2 = l * N + (i + 1) % N; pos.push(cx + c * q * 1.35, y * 1.35, cz + s * q * 1.35); nrm.push(c * q, y, s * q); joints.push(l, 0, 0, 0); weights.push(1, 0, 0, 0); const e = o + k, f = o + (k + 1) % K, g = i2 * K + k, h = i2 * K + (k + 1) % K; idx.push(e, g, f, f, g, h); }
  }
  return { nodes: [], order: [], skin: null, prims: [{ pos: new Float32Array(pos), nrm: new Float32Array(nrm), uv: null, joints: new Uint8Array(joints), weights: new Float32Array(weights), idx: new Uint16Array(idx), image: -1, color: [1, 1, 1, 1] }], images: [], bitmaps: [], anims: [], stats: {} };
}
const ONE = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
/** link i of J lies at (x, y, z) along (dx, dy, dz); turn = the flat ring stands on its edge */
const set = (J, i, x, y, z, dx, dy, dz, turn) => {
  const f = Math.sqrt(dx * dx + dz * dz) || 1, sx = -dz / f, sz = dx / f, ux = -sz * dy, uy = sz * dx - sx * dz, uz = sx * dy, o = i * 12;   // s = to the side, u = up
  const ax = turn ? sx : ux, ay = turn ? 0 : uy, az = turn ? sz : uz, bx = turn ? ux : sx, by = turn ? uy : 0, bz = turn ? uz : sz;
  J[o] = dx; J[o + 1] = ax; J[o + 2] = bx; J[o + 3] = x; J[o + 4] = dy; J[o + 5] = ay; J[o + 6] = by; J[o + 7] = y; J[o + 8] = dz; J[o + 9] = az; J[o + 10] = bz; J[o + 11] = z;
};

/** what whip/mesh.js and render.js read of a whip */
class Line {
  constructor(n, sides, sub) { this.n = n; this.sub = sub; this.sides = sides; this.mode = 'rope'; this.flash = 0; this.glow = 0; this.glowCol = [0, 0, 0]; this.taut = 0; this.time = 0; this.spin = 0.6; this.trailW = 0; this.trailLive = 0; this._arc = false; this.p = new Float32Array(n * 3); this.hist = new Float32Array(TRAIL_N * 4); this.grip = { x: 0.5, y: 0.5, z: 0.5 }; this.root = { dx: 0.5, dy: 0.5, dz: 0.5 }; this.pg = new Float64Array(6); }
  drawn(a, tmp) { tmp.set(this.p); return tmp; }
}
const EMB = E({ sprite: SPR.EMBER, n: 2, shape: 3, rad: 9, h: [0, 8], speed: [14, 60], drag: 0.8, grav: -50, life: [0.4, 0.9], size: [2.6, 4.8], c0: [3.4, 1.5, 0.35, 1], c1: [1.6, 0.25, 0.04, 0], min: 1 });   // embers off the chain
const A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0];

export class ThreeLine {
  constructor(sc) { this.sc = sc; this.p = null; this.was = null; this.belt = null; this.w = new Line(34, 8, 2); this.J = [new Float32Array(SET * 12), new Float32Array(SET * 12), new Float32Array(SET * 12)]; this.mesh = null; this.of = null; this.hot = null; this.wr = null; this.slack = 0.5; this.slack = 0; this.heat = 1.5; this.heat = 1; this.vp = [0, 0]; this.t = 0.5; this.dust = 0.5; }
  get live() { const d = this.sc.host?.dir; return this.p !== null && this.p.on && d !== undefined && d.stays === true && this.sc.people.list.indexOf(this.p) >= 0; }
  get who() { return this.live ? this.p : null; }
  get lent() { return this.live; }
  on(p) {
    const sc = this.sc; if (sc.rope !== this) { this.was = sc.rope; sc.rope = this; } this.p = p; this.slack = 0; this.heat = 1; if (p.a3.line3 === undefined) { const a = p.a3, was = a.draw; a.line3 = null; a.draw = (cr, M) => { if (M === undefined) was.call(a, cr); else was.call(a, cr, M); const T = a.line3; if (T !== null && T.live && T.p !== null && T.p.a3 === a) { try { T._chain(cr); } catch (e) { a.line3 = null; console.error('[v2g] the chain is not drawn:', String(e?.message ?? e)); } } }; } p.a3.line3 = this; const gl = sc.glr?.webgl2 ? sc.glr.gl : null;
    if (this.wr === null && gl) { try { this.wr = new WhipRenderer(gl, { glow: false, trail: false, minPx: 2 }); } catch (e) { console.warn('[v2g] the line of three is not drawn:', String(e?.message ?? e)); } }
  }
  hang() {}
  off() { const sc = this.sc; if (sc.rope === this) { sc.rope = this.was; sc._whipReset = true; } this.was = null; this.p = null; }
  release() { const w = this.was; this.off(); w?.release(); this.wr?.destroy(); this.wr = null; }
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
  }
  /** the chain, among the bodies (drawn with the smith's own body, on() below): twice round his waist, then link by link to the mouth of the furnace */
  _chain(cr) {
    if (this.of !== cr) { this.of = cr; this.mesh = cr.add(links(), { mip: false }); this.hot = Object.assign({}, this.p.a3.opt); this.hot.tint = [1, 1, 1]; this.hot.rim = [1, 0.8, 0.35, 0.75]; this.hot.cull = 'none'; }
    const a = this.p.a3, M = a.M, k = a.asset.height / 1.8, J = this.J, y0 = M[13] + 58 * k, r = 13 * k; let dx = MOUTH[0] - M[12], dy = MOUTH[1] - y0, dz = MOUTH[2] - M[14]; const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; dx /= l; dy /= l; dz /= l; const f = Math.sqrt(dx * dx + dz * dz) || 1, ux = dx / f, uz = dz / f;
    for (let i = 0; i < WAIST; i++) { const t = i / WAIST, an = -t * 12.566, c = Math.cos(an), s = Math.sin(an); set(J[0], i, M[12] + (ux * c - uz * s) * r, y0 + 5 - t * 9, M[14] + (uz * c + ux * s) * r, ux * s + uz * c, 0, uz * s - ux * c, (i & 1) === 1); }
    const from = r + 2, N = Math.min(FULL, Math.max(1, Math.floor((l - from) / LINK))), st = (l - from) / N;
    for (let i = 0; i < FULL; i++) { const q = i < N ? i : N - 1, w = from + (q + 0.5) * st, u = q / N, sag = 7 * 4 * u * (1 - u), sl = -(28 - 56 * u) / l, y = dy + sl, n = Math.sqrt(dx * dx + y * y + dz * dz); set(J[1 + (i / SET | 0)], i % SET, M[12] + dx * w, y0 + dy * w - sag, M[14] + dz * w, dx / n, y / n, dz / n, (q & 1) === 1); }
    const o = this.hot, b = this.heat * (1 + 0.08 * Math.sin(this.t * 23)); o.solid = 0.16; o.alpha = 1; o.flash = 0; o.dis = 0; o.heat = -1; o.tint[0] = 1.5 * b; o.tint[1] = 0.34 * b; o.tint[2] = 0.06 * b; o.lamp = 0; for (let i = 0; i < 3; i++) cr.draw(this.mesh, J[i], ONE, o); if ((this._n = (this._n ?? 0) + 1) % 40 === 0) console.error('[v2g] DBG ' + JSON.stringify([this.heat, this.slack, this.t, o.tint, o.alpha, o.rim, o.dye, o.fold, o.cull, J[1][3], J[1][7], J[1][11], J[0][0], cr.models?.includes?.(this.mesh), this.mesh.prims?.[0]?.vbo ? 1 : 0, this.mesh.tris, Object.keys(o).length]));
  }
}

/** nothing in the hunter's hand: while it stands in the scene's place for a rope his whip is not drawn (a film in which he holds something else). emptyHand(sc) -> a function that gives the place back */
export function emptyHand(sc) {
  const was = sc.rope, N = { who: null, lent: true, belt: null, on() {}, off() {}, hang() {}, draw() {}, release() { was?.release(); } }; sc.rope = N;
  return () => { if (sc.rope === N) { sc.rope = was; sc._whipReset = true; } };
}
