// THE SHOW OF 「새벽 서약」, Bran's great blow (PIECE 4 round 4, lane DAWN). docs/v2/FX.md 21 · the script: docs/v2/PIECE4.md 7.4 · the rules: src/v2/play/bran.js · its looks: src/v2/fx/dawn.js
//   0.0 the lamps die, the eye drops to his hip, behind the shield · 0.3 he has set it down, a thin gold line runs to both sides · 0.5 .. 1.15 six shields come down on it one after another, behind each a man takes shape from the feet up ·
//   1.25 the seven lean and the six go forward, one step for all of them, his own place in the row stays open · 1.4 a half sun comes up behind them, their shadows run toward us · 1.7 he is in the air · 2.0 the hammer · then the lamps come back, the line stays 8 s (forgefx.js)
//   It decides nothing: every curve is a function of hero.actT (TUNE.bran.oath has the times), so slow time, hit-stop, 60 and 120 Hz show the same picture. After the act its own clock runs on by the played time.
//   UltShow owns it (this.ult.dawn) and hands its calls on: game/index.js knows nothing of it. If its programs cannot be made, or the address says dawn=0, `ok` is false and forgefx.js draws the plain one: the plant, the gold wall, one amber ring, the bell's chord.
import { DawnLook } from '../fx/dawn.js';
import { E } from '../fx/engine.js';
import { RG } from '../fx/worldrings.js';
import { SPR } from '../fx/sprites.js';
import { groundAt } from '../b/world.js';
import { feel } from '../feel/index.js';
import { TUNE } from '../play/index.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, out3 = (x) => { const t = 1 - clamp(x, 0, 1); return 1 - t * t * t; };
const END = 1.4, UP = 0.32;   // seconds after the hammer until nothing of it is left · how long he is in the air
const SLOT = [-68, 68, -136, 136, -204, 204];   // where the six stand, px to his right, in the order they come; his own place in the middle is the seventh
const GOLD = [1, 0.72, 0.34], WARM = [1, 0.56, 0.22];
const LK = {
  set: E({ sprite: SPR.DUST, add: 0, n: 12, shape: 2, rad: 16, speed: [60, 190], vy: [6, 34], drag: 3, life: [0.45, 0.8], size: [20, 36], grow: 1.9, c0: [0.44, 0.39, 0.33, 0.42], c1: [0.3, 0.27, 0.24, 0], fadeIn: 0.06, floor: 1, min: 5 }),
  land: E({ sprite: SPR.STREAK, stretch: 2.4, n: 9, shape: 2, rad: 14, speed: [90, 260], vy: [70, 260], grav: 760, drag: 1.2, life: [0.22, 0.45], size: [4, 7.5], grow: 0.5, c0: [2.6, 1.7, 0.7, 1], c1: [1.7, 0.6, 0.12, 0], floor: 1, min: 3 }),
  mote: E({ sprite: SPR.CORE, n: 2, shape: 3, rad: 30, h: [4, 120], speed: [4, 22], vy: [18, 70], drag: 0.6, life: [0.7, 1.3], size: [2.4, 4.6], c0: [2.4, 1.5, 0.6, 0.9], c1: [1.4, 0.6, 0.14, 0], fadeIn: 0.15, min: 1 }),
  go: E({ sprite: SPR.CORE, n: 9, shape: 3, rad: 20, h: [2, 112], speed: [8, 46], vy: [60, 170], grav: -50, drag: 0.7, life: [0.7, 1.3], size: [3, 6.5], c0: [2.6, 1.7, 0.7, 1], c1: [1.5, 0.6, 0.12, 0], min: 4 }),
  wake: E({ sprite: SPR.DUST, add: 0.1, n: 2, shape: 3, rad: 24, h: [0, 8], speed: [20, 80], vy: [8, 40], drag: 2.4, life: [0.45, 0.8], size: [22, 42], grow: 1.9, c0: [0.62, 0.44, 0.26, 0.34], c1: [0.34, 0.25, 0.18, 0], fadeIn: 0.1, floor: 1, min: 1 }),
  burst: E({ sprite: SPR.STREAK, stretch: 3.2, n: 26, shape: 2, rad: 40, speed: [360, 980], vy: [60, 420], grav: 700, drag: 2.8, life: [0.24, 0.55], size: [6, 11], grow: 0.5, c0: [2.6, 1.7, 0.7, 0.95], c1: [1.9, 0.6, 0.1, 0], floor: 1, min: 10 }),
  stones: E({ sprite: SPR.SHARD, add: 0.1, n: 16, shape: 2, rad: 24, speed: [90, 330], vy: [180, 500], grav: 1150, drag: 0.4, life: [0.55, 1.0], size: [5, 11], spin: [-12, 12], c0: [0.6, 0.48, 0.36, 1], c1: [0.3, 0.24, 0.2, 0], floor: 2, min: 6 }),
  dust: E({ sprite: SPR.SMOKE, add: 0.12, n: 18, shape: 2, rad: 36, speed: [180, 480], vy: [10, 60], drag: 3.4, life: [0.6, 1.1], size: [38, 74], grow: 1.8, spin: [-0.6, 0.6], c0: [0.6, 0.45, 0.3, 0.3], c1: [0.32, 0.25, 0.2, 0], fadeIn: 0.05, floor: 1, min: 6 }),
  spark: E({ sprite: SPR.STREAK, stretch: 2.6, n: 7, spread: 0.7, speed: [170, 430], grav: 420, drag: 2.6, life: [0.16, 0.36], size: [4.5, 8.5], grow: 0.5, c0: [2.8, 1.9, 0.8, 1], c1: [1.8, 0.6, 0.1, 0], min: 2 }),
  soul: E({ sprite: SPR.CORE, n: 16, shape: 3, rad: 22, h: [4, 96], speed: [10, 56], vy: [70, 210], grav: -40, drag: 0.7, life: [0.5, 1.0], size: [3, 6.5], c0: [2.5, 1.6, 0.6, 1], c1: [1.4, 0.4, 0.06, 0], min: 6 }),
  ring: RG({ r0: 70, r1: 300, dur: 0.3, hold: 0.08, fade: 0.34, col: [1.4, 0.92, 0.38], str: 1.05, width: 3.6, ky: 0.42, gap: 26, gapStr: 0.35, ease: 1, spare: 0.8, base: 24 }),
};

export class DawnShow {
  constructor(ult) {
    this.u = ult; this.sc = ult.sc; this.look = null; this.on = false; this.off = false; try { this.off = new URLSearchParams(globalThis.location?.search ?? '').get('dawn') === '0'; } catch { /* no page */ }
    this.t = 0.001; this.tp = 0.001; this.cut = 0.001; this.x = 0.5; this.y = 0.5; this.z = 0.5; this.dx = 0.5; this.dz = 0.5; this.vx = 0.5; this.vz = 0.5; this.far = 0.5; this.sd = 0.5; this.sr = 0.5; this.cd = 0.5; this.dk = 0.001; this.sun = 0.001; this.mo = 0.5; this.wk = 0.5; this.step = 0; this.gone = 0; this.hx = 0.5; this.hz = 0.5; this.n = 0; this.warming = false;
    this.gy = new Float32Array(7); this.jump = false; this.side = 0.5; this.wide = 0.5; this.rise = 0.5; this.up = 0.5; this.by = 0.5; this.rm = [1, 1, 1, 0]; this.rh = [1, 1, 1, 0]; this.r0 = ult.rim; this.r1 = ult.rimH; this.pos = { x: 0.5, y: 0.5, z: 0.5 };
  }
  get ok() { return this.look !== null; }
  make() { const fx = this.sc.fx; if (this.look) { try { if (fx && fx.gl === this.look.gl && !fx.gl.isContextLost()) this.look.dispose(); } catch { /* the old context is gone */ } } this.look = null; this.on = false; if (!fx || !fx.gl || !this._his()) return; try { this.look = new DawnLook(fx.gl, fx.tex); } catch (e) { this.off = true; console.warn('[v2g] the oath is drawn plainly:', String(e?.message ?? e)); } }
  /** its looks are made only where he is played, or can be (the forge of tonight): nobody else carries its five programs */
  _his() { return !this.off && (this.sc.sim?.kit?.id === 'bran' || this.sc.area?.id === 'forge_now'); }
  need() { if (this.look === null && this.sc.fx?.gl && this._his()) this.make(); }
  stop() { if (this.on) { this.on = false; this.u.on = false; this.u.camOn = false; this.u.rim = this.r0; this.u.rimH = this.r1; } this.dk = 0; if (this.look) this.look.clear(); }
  /** the drawing context was taken in the middle of it (he left the app for a moment): where the show stood, and back to it when everything has been made again (UltShow.keep / resume) */
  keep() { return { t: this.t, tp: this.tp, x: this.x, y: this.y, z: this.z, dx: this.dx, dz: this.dz, vx: this.vx, vz: this.vz, hx: this.hx, hz: this.hz, far: this.far, sd: this.sd, sr: this.sr, cd: this.cd, by: this.by, rise: this.rise, up: this.up, side: this.side, wide: this.wide, jump: this.jump, step: this.step, gone: this.gone, cut: this.cut, gy: this.gy.slice() }; }
  resume(k) { if (this.look === null) return; const u = this.u, L = this.look, W = this.sc.W; Object.assign(this, k); this.on = u.on = true; u.rim = this.rm; u.rimH = this.rh; L.low = this.sc.fx?.tier === 'low'; L.S.dir[0] = this.dx; L.S.dir[1] = this.dz; L.ground(this.x, this.z, this.y, 680, (x, z) => groundAt(W, x, z, this.y + 60)); }
  _s(n, v = 1, p = 1) { try { if (feel.has(n)) feel.play(n, null, v, p); } catch { /* no audio */ } }
  // ───────── the rules' events (forgefx.js _oath) ─────────
  event(what, n, h) {
    const fx = this.sc.fx; if (what === 'start') { this._start(h); return; } if (!this.on || !fx) return; const O = TUNE.bran.oath, P = fx.particles;
    if (what === 'line') this._s('dawn_line');
    else if (what === 'shield') {
      const i = n - 1, x = this._px(i, 0), z = this._pz(i, 0), y = this.gy[i]; P.emit(LK.land, x, y + 4, z, 0, 1, 0, 1, y); P.emit(LK.set, x, y, z, 0, 1, 0, 0.5, y); fx.light(x, y + 50, z, 210, GOLD, 1.0, 0.4, 0, 0); fx.trauma(0.07, 0, -1, 0);
      this.pos.x = x; this.pos.y = y; this.pos.z = z; try { feel.note('dawn_note', i, this.pos); } catch { /* no audio */ }
    } else if (what === 'run') { this._s('dawn_wall'); fx.trauma(0.24, this.dx, 0, this.dz); }
    else if (what === 'hammer') this._hammer(h, fx, P);
    else if (what === 'end') { if (n === 1) this.cut = 1; }
  }
  _start(h) {
    const u = this.u, sc = this.sc, fx = sc.fx, c = sc.cam, L = this.look; u.stop(); this.on = true; u.on = true; u.rim = this.rm; u.rimH = this.rh; this.n++; this.cut = 0; this.t = this.tp = h.actT ?? 0; this.x = h.x; this.y = h.y; this.z = h.z; const dl = Math.hypot(h.dirX, h.dirZ) || 1; this.dx = h.dirX / dl; this.dz = h.dirZ / dl; this.mo = 0; this.wk = 0; this.step = 0; this.gone = 0; u.idN = 0;
    this.far = Math.min(TUNE.bran.oath.far, this._free(this.dx, this.dz, 700) - 34); this._view(c); this.sd = clamp(this._free(this.vx, this.vz, 1200) - 80, 240, 1000); this.sr = 0.245 * (500 + this.sd); this.by = Math.min(this.y, this._g(this.x + this.dx * this.side + this.vx * this.sd, this.z + this.dz * this.side + this.vz * this.sd)); u.vx = this.vx; u.vz = this.vz; u.x = this.x; u.y = this.y; u.z = this.z; u.mD = 1e5;
    { const c2 = this.vx * this.dx + this.vz * this.dz, s2 = Math.abs(this.vx * this.dz - this.vz * this.dx); if (c2 > 0.2) this.far = clamp((this.sd - 40 - s2 * 200) / c2 + this.side, 60, this.far); }   // the six halt before the sun, not behind it: near a wall they stood beyond its sheet and only their shields were left
    this.wide = this._row(); for (let i = 0; i < 6; i++) this.gy[i] = this._g(this._px(i, 0), this._pz(i, 0)); this.gy[6] = this.y;   // (between two walls the row stays as narrow as it came)
    const W = sc.W;
    L.clear(); L.low = fx.tier === 'low'; L.S.dir[0] = this.dx; L.S.dir[1] = this.dz; L.ground(this.x, this.z, this.y, 680, (x, z) => groundAt(W, x, z, this.y + 60)); fx.rings.ready();
    fx.particles.emit(LK.set, this.x + this.dx * 26, this.y, this.z + this.dz * 26, 0, 1, 0, 1, this.y); this._s('shield_set');
  }
  _g(x, z) { const g = groundAt(this.sc.W, x, z, this.y + 60); return g > this.y - 700 && g < this.y + 60 ? g : this.y; }
  /** how far one can see from him along (dx, dz) before a wall stands there (a wall: from the floor to over his head) */
  _free(dx, dz, max) {
    const B = this.sc.W.boxes, x = this.x, y = this.y, z = this.z; let d = max;
    for (let i = 0; i < B.length; i++) {
      const b = B[i]; if (b.y1 < y + 130 || b.y0 > y + 60 || (b.x1 - b.x0 < 90 && b.z1 - b.z0 < 90)) continue; let t0 = 0, t1 = d, a = (b.x0 - x), q = (b.x1 - x);
      if (Math.abs(dx) < 1e-4) { if (a > 20 || q < -20) continue; } else { a /= dx; q /= dx; if (a > q) { const s = a; a = q; q = s; } if (a > t0) t0 = a; if (q < t1) t1 = q; } a = b.z0 - z; q = b.z1 - z;
      if (Math.abs(dz) < 1e-4) { if (a > 20 || q < -20) continue; } else { a /= dz; q /= dz; if (a > q) { const s = a; a = q; q = s; } if (a > t0) t0 = a; if (q < t1) t1 = q; } if (t0 <= t1 && t0 > 8 && t0 < d) d = t0;
    } return d;
  }
  /** which way the low eye looks: behind him when he looks into the picture; from his shoulder when he looks along it; when he looks toward us the wall comes to us, and the sun stands behind it. The first place with a free sight is taken.
   *  HAND: never exactly behind him but 0.2 rad short of it, on the side the player's own eye comes from: exactly behind, his back hid the one he charges */
  _view(c) {
    const l = Math.hypot(c.fx, c.fz) || 1, fx = c.fx / l, fz = c.fz / l, cr = this.dx * fz - this.dz * fx, dot = this.dx * fx + this.dz * fz, th = Math.atan2(cr, dot), a = Math.abs(th), sg = th < 0 ? -1 : 1; this.jump = false;   // (always behind him; when that is another side of the room than the player's own, the eye does not fly round: it is there when the lamps have died)
    let bx = fx, bz = fz, bd = 0.62, bu = 0, got = false; for (let w = 0; w < 2 && !got; w++) for (let i = 0; i < CAND.length / 3; i++) {   // first a place with nothing low in the way either (the great anvil filled half the picture); when there is none, as before
      const p = sg * (a * CAND[i * 3] - (CAND[i * 3] >= 0.85 ? 0.2 : 0)), d = CAND[i * 3 + 1], up = CAND[i * 3 + 2], cs = Math.cos(p), sn = Math.sin(p), vx = fx * cs + fz * sn, vz = fz * cs - fx * sn; if (this._sight(vx, vz, 540 * d, 122 + up) && (w === 1 || this._clear(vx, vz, 540 * d, 70 + up))) { got = true; bx = vx; bz = vz; bd = d; bu = up; break; }
    } this.vx = bx; this.vz = bz; this.cd = bd; this.up = bu; this.jump = bx * fx + bz * fz < 0.5; { const c2 = bx * this.dx + bz * this.dz; this.side = clamp((0.86 - c2) / 0.6, 0, 1) * Math.min(285, this.far * 0.5); }
    // stairs and ledges behind him: how high the eye must be to see his knees over them
    let e = 0; const B = this.sc.W.boxes; for (let s = 60; s <= 510 * bd; s += 30) { const x = this.x - bx * s, z = this.z - bz * s; for (let i = 0; i < B.length; i++) { const b = B[i], g = b.y1 - this.y; if (!b.walk || g < 6 || g > 330 || b.y0 > this.y + 50 || x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue; const q = (g - 14) / s; if (q > e) e = q; } } this.rise = e;   // (a wall that begins over the floor is one the room is cut open at: it is not drawn)
  }
  /** nothing of furniture (an anvil, a bench: from the knee to over his head) stands so high that the eye runs into it on its way back from him: d far, h over his floor */
  _clear(vx, vz, d, h) {
    const B = this.sc.W.boxes, x = this.x, y = this.y, z = this.z, wx = -vx * d, wz = -vz * d; for (let i = 0; i < B.length; i++) {
      const b = B[i], g = b.y1 - y; if (b.walk || g < 30 || g > 330 || b.y0 > y + 60 || h > g + 55) continue; let t0 = 0.1, t1 = 1, p, q; if (Math.abs(wx) < 1e-3) { if (x < b.x0 - 34 || x > b.x1 + 34) continue; } else { p = (b.x0 - 34 - x) / wx; q = (b.x1 + 34 - x) / wx; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); }
      if (Math.abs(wz) < 1e-3) { if (z < b.z0 - 34 || z > b.z1 + 34) continue; } else { p = (b.z0 - 34 - z) / wz; q = (b.z1 + 34 - z) / wz; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); } if (t0 <= t1) return false;
    } return true;
  }
  _sight(vx, vz, d, h) {
    const O = this.sc._occ, n = this.sc._occN, x = this.x, y = this.y, z = this.z; for (let s = -1; s < 2; s++) {   // (three lines side by side: his body and what stands next to him)
      const x0 = x + vz * 70 * s, z0 = z - vx * 70 * s, wx = x - vx * d + vz * 14 * s - x0, wy = h - 82, wz = z - vz * d - vx * 14 * s - z0; for (let i = 0; i < n; i += 6) { if (O[i + 3] < y + 40) continue; let t0 = 0.03, t1 = 1; for (let k = 0; k < 3; k++) { const o = k === 0 ? x0 : k === 1 ? y + 82 : z0, v = k === 0 ? wx : k === 1 ? wy : wz, a = O[i + k * 2] - 14, b = O[i + k * 2 + 1] + 14; if (Math.abs(v) < 1e-5) { if (o < a || o > b) t0 = 2; continue; } let p = (a - o) / v, q = (b - o) / v; if (p > q) { const w = p; p = q; q = w; } if (p > t0) t0 = p; if (q < t1) t1 = q; } if (t0 <= t1) return false; }
    } return true;
  }
  _hammer(h, fx, P) {
    const x = this.x + this.dx * 46, z = this.z + this.dz * 46, y = this.y, F = fx.feel; this.hx = x; this.hz = z; fx.groundY = y; P.emit(LK.burst, x, y + 6, z, 0, 1, 0, 1, y); P.emit(LK.stones, x, y + 4, z, 0, 1, 0, 1, y); P.emit(LK.dust, x, y + 8, z, 0, 1, 0, 1, y); fx.rings.play(LK.ring, this.x, y + 24, this.z, 1, 1); fx.light(x, y + 70, z, 560, GOLD, 1.5, 0.6, 0, 0); fx.groundY = 0;
    F.hitStop(0.12, true); F.flash(1, 0.8, 0.5, 0.14, 14); fx.trauma(0.9, 0, -1, 0); F.kick(0, -1, 0, 15); F.zoomPunch(0.045, 0.08); this._s('dawn_fall');
  }
  /** the wall or the hammer has reached somebody */
  hit(e, mv, x, y, z, dx, dz, kill) { const P = this.sc.fx?.particles; if (!P) return; const gy = e.gy ?? 0; P.emit(LK.spark, x, y, z, dx, 0.5, dz, mv.id === 'oath.hammer' ? 1.3 : 0.9, gy); if (mv.id !== 'oath.hammer') this.sc.fx.trauma(0.05, dx, 0, dz); if (kill) P.emit(LK.soul, e.x, e.y ?? gy, e.z, 0, 1, 0, 1, gy); }
  // ───────── a tick ─────────
  tick(h, pdt) {
    const O = TUNE.bran.oath, u = this.u, fx = this.sc.fx; this.tp = this.t; if (h.act === 'oath' && h.actT >= this.t - 0.05) this.t = h.actT; else { this.t += pdt; if (h.act !== 'oath' && this.t < O.hammer && this.cut <= 0) this.cut = 1; } const t = this.t, aft = t - O.hammer; u.t = TUNE.ult.slam + aft;
    if (this.cut > 0) { this.cut -= pdt / 0.25; if (this.cut <= 0) { this.stop(); return; } } if (aft > END) { this.stop(); return; } if (!fx || pdt <= 0) return; const P = fx.particles, low = fx.tier === 'low';
    if (this.step === 0 && t >= O.hammer - 0.1) { this.step = 1; try { feel.sound?.hush?.(0.1); } catch { /* no audio */ } }   // everything holds its breath before the blow
    if (aft < 0.2) { this.mo += pdt; if (this.mo > (low ? 0.14 : 0.07)) { this.mo = 0; for (let i = 0; i < 6; i++) if (t > this._at(i) + 0.1 && ((i + (t * 30 | 0)) & 1)) P.emit(LK.mote, this._px(i), this.gy[i], this._pz(i), 0, 1, 0, 1, this.gy[i]); } }
    if (t > O.run[0] && t < O.run[1]) { this.wk += pdt; if (this.wk > (low ? 0.07 : 0.035)) { this.wk = 0; for (let i = 0; i < 6; i++) { const x = this._px(i), z = this._pz(i); this.gy[i] = this._g(x, z); P.emit(LK.wake, x, this.gy[i], z, -this.dx, 0.3, -this.dz, 1, this.gy[i]); } } }
    while (this.gone < 6 && aft > 0.12 + 0.06 * this.gone) { const i = this.gone++; P.emit(LK.go, this._px(i), this.gy[i], this._pz(i), 0, 1, 0, 1, this.gy[i]); }
  }
  _at(i) { const O = TUNE.bran.oath; return O.shields[0] + (O.shields[1] - O.shields[0]) * i / (O.n - 1); }
  _front(t) { const O = TUNE.bran.oath; return 6 + Math.max(0, this.far - 6) * clamp((t - O.run[0]) / (O.run[1] - O.run[0]), 0, 1); }
  /** how far apart the row may go: 1.26 on free ground; between two walls or on a way with raised sides the outer men keep to his floor */
  _row() { for (let w = 0.26; w > -0.3; w -= 0.13) { let ok = true; for (let n = 1; n <= 3 && ok; n++) { const f = this.far * n / 3, a = this.x + this.dx * f, b = this.z + this.dz * f, g = this._g(a, b), o = (SLOT[5] + 6) * (1 + w); if (this._g(a + this.dz * o, b - this.dx * o) - g > 26 || this._g(a - this.dz * o, b + this.dx * o) - g > 26) ok = false; } if (ok) return w; } return -0.3; }
  _sp(t) { const O = TUNE.bran.oath; if (this.wide < 0) return 1 + this.wide; return 1 + this.wide * ss(O.run[0], O.run[1] + 0.2, t); }
  _px(i, t = this.t) { return this.x + this.dz * SLOT[i] * this._sp(t) + this.dx * this._front(t); }
  _pz(i, t = this.t) { return this.z - this.dx * SLOT[i] * this._sp(t) + this.dz * this._front(t); }
  lift(t = this.t) { if (!this.on || this.cut > 0) return 0; const S = TUNE.bran.oath.hammer, u = (t - S + UP) / UP; if (u <= 0 || u >= 1) return 0; return 78 * (u < 0.6 ? 1 - Math.pow(1 - u / 0.6, 2.2) : 1 - Math.pow((u - 0.6) / 0.4, 2.6)); }
  liftAt(a) { return this.lift(this.tp + (this.t - this.tp) * a); }
  // ───────── the eye ─────────
  take(c) {
    const dir = this.sc.host?.dir; if (dir && (dir.mode === 'film' || (dir.mode === 'talk' && dir.free))) { if (this.cut <= 0) this.cut = 1; return; }   // (a film of the story has the eye: the captain has gone down on his knee under this very hammer)
    const t = this.t, O = TUNE.bran.oath, S = O.hammer, aft = t - S; let k = this.jump ? (t >= 0.12 && aft < 0.24 ? 1 : 0) : ss(0.02, 0.3, t) * (1 - ss(0.1, 0.62, aft)); if (this.cut > 0) k *= this.cut; if (k <= 0.0005) return;
    const u = this.u, N = u.N; N.px = c.px; N.py = c.py; N.pz = c.pz; N.fx = c.fx; N.fy = c.fy; N.fz = c.fz; u.camOn = true;
    const wide = ss(0.42, 1.12, t), go = ss(1.2, 1.85, t), d = (300 + 218 * wide - 26 * go + 14 * ss(S, S + 0.06, t)) * this.cd, hy = 70 + 40 * wide + 34 * go, ty = 62 + 34 * wide - 6 * go, ah = 40 + 90 * go, sf = this.side * go, sx = this.dx * sf, sz = this.dz * sf;
    const ex = this.x + sx * 0.8 - this.vx * (d + sf * 0.95), ez = this.z + sz * 0.8 - this.vz * (d + sf * 0.95), ey = Math.max(this.y + hy + this.up, this.y + 30 + this.rise * (d + 40), this._g(ex, ez) + 44), gx = this.x + sx + this.vx * ah - ex, gy = this.y + ty - ey, gz = this.z + sz + this.vz * ah - ez, gl = Math.hypot(gx, gy, gz) || 1;
    // on an arc round him, not through him: the way and the distance are mixed, not the two places
    const ax = c.px - this.x, ay = c.py - this.y, az = c.pz - this.z, bx = ex - this.x, by = ey - this.y, bz = ez - this.z, la = Math.hypot(ax, ay, az), lb = Math.hypot(bx, by, bz), mx = ax / la + (bx / lb - ax / la) * k, my = ay / la + (by / lb - ay / la) * k, mz = az / la + (bz / lb - az / la) * k, ml = Math.hypot(mx, my, mz) || 1, D = (la + (lb - la) * k) / ml;
    c.px = this.x + mx * D; c.py = this.y + my * D; c.pz = this.z + mz * D; const qx = N.fx + (gx / gl - N.fx) * k, qy = N.fy + (gy / gl - N.fy) * k, qz = N.fz + (gz / gl - N.fz) * k, ql = Math.hypot(qx, qy, qz) || 1; c.fx = qx / ql; c.fy = qy / ql; c.fz = qz / ql;
  }
  // ───────── inside the picture ─────────
  _state(a, vp) {
    const S = this.look.S, O = TUNE.bran.oath, t = this.tp + (this.t - this.tp) * a, H = O.hammer, aft = t - H, c = this.cut > 0 ? this.cut : 1, u = this.u, E0 = this.sc.eye, m = vp, done = ss(0.14, 1.05, aft), sun = ss(1.38, 1.8, t) * (1 - ss(0.35, 1.0, aft)) * c; this.sun = sun; const dip = this.jump ? ss(0.14, 0.21, aft) * (1 - ss(0.27, 0.44, aft)) : 0; this.dk = Math.max(0.95 * ss(0, 0.13, t) * (1 - done) * c, 0.985 * dip, this.jump && t < 0.22 ? 0.99 * ss(0, 0.11, t) * (1 - ss(0.13, 0.22, t)) : 0);
    const D = S.dark; D[0] = 0.115; D[1] = 0.095; D[2] = 0.12; D[3] = this.dk; { const x = this.x, y = this.y + 60, z = this.z, w = Math.max(1, m[3] * x + m[7] * y + m[11] * z + m[15]), P = S.pool, R = this.sc.camR; P[0] = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w; P[1] = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w; P[2] = w / Math.max(1e-3, Math.abs(m[0] * R[0] + m[8] * R[2])) / 260; P[3] = w / Math.abs(m[5] || 1) / 190; }
    // the sun: straight behind them as the eye sees it
    const B = S.sun, sx = this.x + this.dx * this.side + this.vx * this.sd, sz = this.z + this.dz * this.side + this.vz * this.sd, K = S.sunK, up = out3((t - 1.36) / 0.62); B[0] = sx; B[1] = this.by; B[2] = sz; B[3] = this.sr * (1 + 0.05 * ss(H, H + 0.25, t)); K[0] = -1.16 + 1.22 * up; K[1] = ss(1.36, 1.5, t) * (1 - ss(this.jump ? 0.06 : 0.4, this.jump ? 0.23 : 1.05, aft)) * c; K[2] = ss(1.62, 1.95, t) * (1 + 0.35 * Math.exp(-Math.max(0, aft) * 5) * (aft > 0 ? 1 : 0)); K[3] = t;
    { const y = this.y + 60, w = m[3] * sx + m[7] * y + m[11] * sz + m[15], P = S.sunP; P[0] = w > 1 ? (m[0] * sx + m[4] * y + m[8] * sz + m[12]) / w : 0; P[1] = w > 1 ? (m[1] * sx + m[5] * y + m[9] * sz + m[13]) / w : 0; P[2] = sun; P[3] = 0.55; const W = S.warm; W[0] = 0.95; W[1] = 0.46; W[2] = 0.17; } S.sunO[0] = sx - this.x; S.sunO[1] = sz - this.z;
    // the floor
    const L = S.line, run = ss(O.line - 0.04, O.line + 0.26, t); L[0] = 246 * run; L[1] = (t > O.line - 0.04 ? 1 : 0) * (0.86 + 0.14 * Math.sin(t * 21)) * c * (1 - ss(0.7, END, aft)); L[2] = 0; L[3] = t > O.line - 0.04 ? (1 - ss(O.line + 0.22, O.line + 0.5, t)) * 1.2 : 0;
    const A = S.light; A[0] = sun; A[1] = 330 + 330 * ss(1.4, 1.95, t); A[2] = 0.8 * sun; const gr = 1 + 0.42 * ss(O.run[0], O.run[1] + 0.2, t); A[3] = gr; S.grow[0] = gr; const sp = this._sp(t); const Q = S.blow; if (aft > 0) { Q[0] = 128 + 184 * out3(aft / 0.32); Q[1] = 1 - ss(0.2, 0.62, aft); Q[2] = Math.exp(-aft * 3); Q[3] = (1 - ss(0.45, 1.25, aft)) * c; } else Q[1] = Q[3] = 0;
    // the six
    let any = false, bm = false; const M = S.men, G = S.menQ, V = S.seven, BM = S.beam, fr = this._front(t), lean = ss(1.12, 1.27, t) * (1 - 0.55 * ss(O.run[1], O.run[1] + 0.2, t)), stp = gr * 0.9 * (t > O.run[0] && t < O.run[1] ? Math.abs(Math.sin((t - O.run[0]) / 0.125 * Math.PI)) * 6 : 0);
    for (let i = 0; i < 6; i++) {
      const o = i * 4, at = this._at(i), x = this.x + this.dz * SLOT[i] * sp + this.dx * fr, z = this.z - this.dx * SLOT[i] * sp + this.dz * fr, dt = t - at, gn = ss(0.1 + 0.05 * i, 0.5 + 0.05 * i, aft), nx = x - E0[0], nz = z - E0[2], near = ss(120, 230, Math.sqrt(nx * nx + nz * nz)), on = dt > -0.11 && gn < 1 ? c * near * (1 - ss(0.08, 0.66, gn)) : 0;
      M[o] = x; M[o + 1] = this.gy[i] + stp; M[o + 2] = z; M[o + 3] = on; if (on > 0) any = true; { const f = clamp((dt + 0.11) / 0.11, 0, 1); G[o] = 300 * (1 - f * f); } G[o + 1] = clamp((dt - 0.02) / 0.3, 0, 1); if (G[o + 1] < 0.01) G[o + 1] = -0.2; G[o + 2] = lean; G[o + 3] = gn;
      V[o] = x - this.x; V[o + 1] = z - this.z; V[o + 2] = on * clamp(dt * 8, 0, 1) * (1 - gn); V[o + 3] = dt > 0 ? Math.max(0, 1 - dt / 0.36) : 0; BM[o] = dt > -0.11 && dt < 0.4 ? c * near * (dt < 0 ? 0.8 : Math.exp(-dt * 8)) : 0; BM[o + 1] = 30 - 12 * clamp(dt * 3, 0, 1); BM[o + 2] = 420; if (BM[o] > 0.004) bm = true;
    }
    V[24] = this.dx * 6; V[25] = this.dz * 6; V[26] = ss(0.1, 0.3, t) * (1 - ss(0.6, 1.1, aft)) * c * (1 - 0.6 * clamp(this.lift(t) / 78, 0, 1)); V[27] = 0; S.menOn = any; S.beamOn = bm; S.menK[0] = sun; S.menK[2] = t; S.t[0] = t;
    // the edge of light on the bodies: his from the line and the shields, then everybody's from the sun
    const q = this.rm, g = this.rh, lit = clamp((t - O.line) * 2, 0, 1); q[0] = 1.25; q[1] = 0.80 + 0.06 * (1 - sun); q[2] = 0.36; q[3] = this.dk * (0.35 + 0.35 * lit + 0.75 * sun); g[0] = 1.45; g[1] = 0.94 - 0.06 * sun; g[2] = 0.46 - 0.12 * sun; g[3] = 0.6 + 0.9 * this.dk * (0.5 + 0.5 * lit); u.dk = this.dk;
  }
  /** the colour of the dark, then of the first light, on a body */
  tint(o) { const t = o.tint, k = this.dk * 0.8, s = this.sun; t[0] *= 1 - 0.55 * k + 0.35 * s * k; t[1] *= 1 - 0.62 * k + 0.16 * s * k; t[2] *= 1 - 0.58 * k - 0.05 * s * k; }
  /** the lamps come back one by one, from the wall outward */
  hid(x, y, z) { const aft = this.t - TUNE.bran.oath.hammer; if (aft <= 0) return 1 - 0.9 * Math.min(1, this.dk * 1.05); const ax = x - this.x - this.dx * this.far * 0.5, az = z - this.z - this.dz * this.far * 0.5, w = 0.16 + Math.sqrt(ax * ax + az * az) / 1500; return 0.1 + 0.9 * ss(w, w + 0.12, aft); }
  under(a, vp, eye) { const M = this.u.vp; for (let i = 0; i < 16; i++) M[i] = vp[i]; this._state(a, vp); if (this.warming) this.look.S.beamOn = true; return this.look.under(vp, eye, this.sc.camR); }
  over(a, vp, eye) { return this.look.over(vp, eye, this.sc.camR); }
  /** every program and buffer of it is drawn once while the area loads */
  warm(end) {
    this.need(); if (this.look === null) return; this.warming = false; if (end) { this.stop(); return; } const sc = this.sc, h = sc.sim.hero, c = sc.cam, fx = sc.fx, L = this.look; if (sc.sim.kit.id !== 'bran') return; this.on = true; this.u.on = true; this.x = h.x; this.y = h.y; this.z = h.z; this.dx = 0; this.dz = 1; this.far = 200; this._view(c); this.sd = 500; this.sr = 260; this.cut = 0; this.gy.fill(h.y); L.S.dir[0] = 0; L.S.dir[1] = 1; L.ground(h.x, h.z, h.y, 680, () => h.y); this.t = this.tp = TUNE.bran.oath.hammer + 0.02; this.warming = true;
    for (const k in LK) if (LK[k].sprite !== undefined) fx.particles.emit(LK[k], h.x + 50, h.y + 40, h.z, 0, 1, 0, 0.4, h.y);
  }
  /** the hunter comes into the forge and hands over there: his moon is what warm() draws, so this is drawn once behind it, in the same hidden picture */
  prime(a, vp, eye) {
    const h = this.sc.sim.hero, L = this.look, u = this.u, k = u.dk; if (L === null) return; this.x = h.x; this.y = h.y; this.z = h.z; this.dx = 0; this.dz = 1; this.far = 200; this._view(this.sc.cam); this.sd = 500; this.sr = 260; this.by = h.y; this.cut = 0; this.gy.fill(h.y); L.S.dir[0] = 0; L.S.dir[1] = 1; L.ground(h.x, h.z, h.y, 680, () => h.y);
    this.t = this.tp = TUNE.bran.oath.hammer + 0.02; this._state(a, vp); L.S.beamOn = L.S.menOn = true; L.under(vp, eye, this.sc.camR); L.over(vp, eye, this.sc.camR); L.clear(); this.dk = 0; u.dk = k;
  }
}
const CAND = new Float64Array([1, 1, 0, 0.85, 1, 0, 1, 1, 130, 1, 0.8, 60, 0.7, 1, 0, 0.8, 1, 130, 1, 0.7, 170, 1, 1, 260, 0.6, 0.84, 60, 0.45, 1, 0, 0.5, 1, 130, 0.3, 1, 0, 0.3, 0.84, 130, 0, 1, 0, 0, 0.84, 130, 0, 0.7, 170]);   // how far round toward his back · how far away · how much higher
