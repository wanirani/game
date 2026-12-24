// THE SHOW OF THE GREAT BLOW 「만월의 종」 AND OF THE BELL'S BLOW (ULT, lane SHOW). docs/v2/FX.md 19 · the rules: src/v2/play/ult.js (PLAY_API 20)
//   It decides nothing. It listens to the rules' event 'ult' (start | toll | lance | slam | end) and reads hero.actT: every curve below is a function of that time, so slow motion, hit-stop, 60 and 120 Hz
//   all show the same thing. After the end its own clock runs on by the played time until the last petal is down. A cut (the story, a swap, another place) takes the dark away within a quarter of a second.
//   index.js calls: make (with the effect engine) · warm (while an area loads) · event · hit · tick · give / take (the camera, laid over the play camera like the director's) · under / over (inside the picture).
import { UltLook } from '../fx/ult.js';
import { E, Q } from '../fx/engine.js';
import { RG } from '../fx/worldrings.js';
import { SPR } from '../fx/sprites.js';
import { groundAt } from '../b/world.js';
import { feel } from '../feel/index.js';
import { TUNE } from '../play/index.js';
import { DawnShow } from './dawnshow.js';   // PIECE 4: 「새벽 서약」, the great blow of the man with the shield: while it is on, the calls below are its own

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, out3 = (x) => { const t = 1 - clamp(x, 0, 1); return 1 - t * t * t; };
const END = 1.75;   // seconds after the slam until nothing of it is left
const SILVER = [0.72, 0.86, 1.2], GOLD = [1.0, 0.74, 0.38];
const LK = {   // rings that run over the world (fx/worldrings.js) and particles; made once
  toll: RG({ r0: 18, r1: 470, dur: 0.34, hold: 0.12, fade: 0.22, col: [0.86, 0.98, 1.25], str: 1.05, width: 2.8, ky: 0.42, gap: 34, gapStr: 0.26, ease: 0, dim: 0, spare: 0.8, base: 40 }),
  slam1: RG({ r0: 84, r1: 500, dur: 0.36, hold: 0.1, fade: 0.3, col: [1.2, 1.22, 1.3], str: 1.3, width: 4.6, ky: 0.55, gap: 40, gapStr: 0.5, ease: 0, spare: 0.8, base: 30 }),
  slam2: RG({ r0: 52, r1: 430, dur: 0.46, hold: 0.1, fade: 0.3, col: [0.62, 0.84, 1.45], str: 1.05, width: 3.0, ky: 0.35, ease: 0, spare: 0.8, base: 20 }),
  slam3: RG({ r0: 26, r1: 330, dur: 0.55, hold: 0.15, fade: 0.35, col: [1.45, 1.05, 0.5], str: 0.8, width: 2.2, ky: 0.3, ease: 0, spare: 0.8, base: 14 }),
  foot: RG({ r0: 4, r1: 52, dur: 0.2, hold: 0.05, fade: 0.14, col: [0.8, 0.94, 1.3], str: 0.75, width: 1.8, ky: 0.5, spare: 0.8, base: 14 }),
  gather: E({ sprite: SPR.CORE, n: 5, shape: 4, rad: 190, life: [0.35, 0.6], size: [3, 7], c0: [0.8, 1.1, 1.8, 0], c1: [2.2, 2.5, 3.0, 1] }),
  rise: E({ sprite: SPR.CORE, n: 3, shape: 3, rad: 210, h: [0, 30], speed: [2, 12], vy: [50, 150], drag: 0.4, life: [0.6, 1.1], size: [2.5, 5], c0: [1.2, 1.6, 2.5, 0.8], c1: [0.6, 0.9, 1.8, 0], fadeIn: 0.15 }),
  glint: E({ sprite: SPR.STAR, size: 58, grow: 1.7, life: 0.22, spin: [-2, 2], c0: [2.2, 2.3, 2.6, 0.95], c1: [1.2, 1.1, 0.9, 0], pri: 1, min: 1 }),
  spark: E({ sprite: SPR.STREAK, stretch: 2.6, n: 7, spread: 0.75, speed: [170, 430], grav: 300, drag: 3, life: [0.16, 0.34], size: [4, 8], grow: 0.5, c0: [2.2, 2.6, 3.2, 1], c1: [0.7, 1.0, 2.0, 0], min: 2 }),
  sparkW: E({ sprite: SPR.STREAK, stretch: 2.6, n: 9, spread: 0.6, speed: [220, 520], grav: 300, drag: 3, life: [0.18, 0.36], size: [5, 9], grow: 0.5, c0: [3.0, 2.5, 1.5, 1], c1: [1.5, 1.0, 0.4, 0], min: 3 }),
  touch: E({ sprite: SPR.STAR, size: 34, grow: 1.8, life: 0.16, spin: [-3, 3], c0: [2.0, 2.2, 2.6, 0.9], c1: [0.8, 1.0, 1.7, 0], pri: 1, min: 1 }),
  splash: E({ sprite: SPR.STREAK, stretch: 2.2, n: 6, shape: 2, rad: 5, speed: [60, 190], vy: [90, 230], grav: 620, drag: 0.8, life: [0.22, 0.42], size: [3.5, 6.5], c0: [2.2, 2.6, 3.2, 1], c1: [0.6, 0.9, 1.9, 0], floor: 1, min: 2 }),
  dust: E({ sprite: SPR.SMOKE, add: 0.22, n: 26, shape: 2, rad: 34, speed: [190, 560], vy: [10, 70], drag: 3.4, life: [0.7, 1.25], size: [42, 84], grow: 1.9, spin: [-0.6, 0.6], c0: [0.62, 0.72, 0.95, 0.34], c1: [0.32, 0.38, 0.55, 0], fadeIn: 0.05, floor: 1, min: 8 }),
  stones: E({ sprite: SPR.SHARD, add: 0.15, n: 18, shape: 2, rad: 20, speed: [90, 330], vy: [190, 520], grav: 1150, drag: 0.4, life: [0.55, 1.0], size: [5, 11], spin: [-12, 12], c0: [0.62, 0.7, 0.9, 1], c1: [0.3, 0.34, 0.45, 0], floor: 2, min: 6 }),
  burst: E({ sprite: SPR.STREAK, stretch: 3.6, n: 24, shape: 2, rad: 44, /* MEND3: from a ring, not from one point: a white patch lay at his feet as long as the blow stood still */ speed: [520, 1250], vy: [40, 420], grav: 520, drag: 3.2, life: [0.22, 0.5], size: [6, 13], grow: 0.5, c0: [1.9, 2.2, 2.9, 0.9], c1: [0.6, 0.9, 2.0, 0], min: 10 }),
  shard: E({ sprite: SPR.SHARD, add: 0.55, n: 30, shape: 1, jit: 95, speed: [90, 420], vy: [40, 260], grav: 420, drag: 1.0, life: [0.8, 1.6], size: [6, 15], spin: [-9, 9], c0: [1.7, 1.9, 2.2, 1], c1: [0.7, 0.9, 1.4, 0], floor: 2, min: 10 }),
  petal: E({ sprite: SPR.DROP, add: 0.3, n: 3, shape: 3, rad: 250, h: [120, 300], speed: [6, 34], vy: [-52, -20], drag: 0.3, life: [1.2, 1.9], size: [6, 12], spin: [-3.5, 3.5], c0: [0.95, 1.02, 1.2, 0.95], c1: [0.8, 0.88, 1.05, 0], fadeIn: 0.12, min: 1 }),
  petal0: E({ sprite: SPR.DROP, add: 0.3, n: 26, shape: 1, jit: 60, speed: [120, 420], vy: [80, 260], grav: 110, drag: 2.2, life: [1.1, 1.8], size: [6, 13], spin: [-6, 6], c0: [0.98, 1.05, 1.22, 1], c1: [0.8, 0.88, 1.05, 0], min: 8 }),
  blood: E({ sprite: SPR.DROP, add: 0.1, n: 7, shape: 1, speed: [50, 190], vy: [90, 240], grav: 520, drag: 0.8, life: [0.7, 1.15], size: [5, 9], c0: [0.62, 0.02, 0.06, 1], c1: [0.3, 0, 0.02, 0], floor: 1, min: 3 }),
  soul: E({ sprite: SPR.CORE, n: 26, shape: 3, rad: 24, h: [4, 104], speed: [10, 60], vy: [90, 280], grav: -60, drag: 0.7, life: [0.55, 1.15], size: [3.5, 8], c0: [2.4, 2.6, 3.0, 1], c1: [0.8, 1.1, 2.1, 0], min: 10 }),
  bellMote: E({ sprite: SPR.CORE, n: 10, shape: 1, speed: [40, 170], vy: [-20, 70], grav: 90, drag: 1.2, life: [0.35, 0.7], size: [3, 6.5], c0: [2.6, 2.1, 1.2, 1], c1: [1.2, 0.8, 0.3, 0], min: 4 }),
  // the bell's blow
  blow: RG({ r0: 6, r1: 260, dur: 0.22, hold: 0.05, fade: 0.2, col: [0.95, 1.05, 1.28], str: 1.45, width: 4.6, ky: 0.42, gap: 26, gapStr: 0.4, ease: 0, spare: 0.8, base: 30 }),
  blow2: RG({ r0: 2, r1: 244, dur: 0.29, hold: 0.04, fade: 0.2, col: [1.5, 1.08, 0.5], str: 0.8, width: 2.6, ky: 0.36, ease: 0, spare: 0.8, base: 20 }),
  blowDust: E({ sprite: SPR.SMOKE, add: 0.2, n: 16, shape: 2, rad: 24, speed: [300, 620], drag: 3.0, life: [0.4, 0.75], size: [26, 48], grow: 1.8, c0: [0.6, 0.68, 0.86, 0.26], c1: [0.4, 0.46, 0.62, 0], fadeIn: 0.05, floor: 1, min: 5 }),
};
const HOT = [1.5, 1.35, 1.0], COLD = [0.55, 0.72, 1.25];

export class UltShow {
  constructor(sc) {
    this.sc = sc; this.look = null; this.on = false; this.t = 0.001; this.tp = 0.001; this.cut = 0.001; this.n = { ends: 0, tolls: 0, lances: 0 };
    this.x = 0.5; this.y = 0.5; this.z = 0.5; this.vx = 0.5; this.vz = 0.5;      // where he stood at the press; the way the camera looks (on the floor)
    this.mR = 130.5; this.mD = 150.5; this.top = 900.5;                          // the moon: how large it may be here, how far behind him; how high the place is
    this.won = []; this.bt = -1; this.btp = -1; this.bx = 0.5; this.by = 0.5; this.bz = 0.5; this.camOn = false; this.N = { px: 0.5, py: 0.5, pz: 0.5, fx: 0.5, fy: 0.5, fz: 0.5 }; this.T = new Float64Array(6); this.cd = 0.6; this.cp = 0.15;
    this.dk = 0.001; this.tn = new Float32Array(3); this.wk = new Float32Array(10); this.wOn = false; this.rim = new Float32Array(4); this.rimH = new Float32Array(4); this.sx = 0.5; this.sz = 0.5; this.sy = 0.5; this.pet = 0.5; this.gat = 0.5; this.sent = 0; this.lastL = -1.5; this.bellAt = -9.5; this.bellN = 0; this.tone0 = null;
    this.pos = { x: 0.5, y: 0.5, z: 0.5 }; this.vp = new Float32Array(16); this.ids = new Int32Array(64); this.idN = 0; this._sh = false; this.pr = false; this.dawn = new DawnShow(this);
  }
  /** with a new effect engine (an area, a tier, a context that came back) */
  make() { this.dawn.make(); const fx = this.sc.fx; if (this.look) { try { if (fx && fx.gl === this.look.gl && !fx.gl.isContextLost()) this.look.dispose(); } catch { /* the old context is gone */ } } this.look = null; this.stop(); if (!fx || !fx.gl) return; try { this.look = new UltLook(fx.gl, fx.tex); } catch (e) { console.warn('[v2g] the great blow is not drawn:', String(e?.message ?? e)); } }
  /** MEND 3: the drawing context was taken in the middle of the blow (he left the app for a moment): where the show stood, and back to it when everything has been made again */
  keep() { if (this.dawn.on) { this.give(this.sc.cam); return { dawn: this.dawn.keep() }; } return this.on && this.sc.sim?.U?.on === true ? { on: true, camOn: this.camOn, t: this.t, tp: this.tp, x: this.x, y: this.y, z: this.z, vx: this.vx, vz: this.vz, sx: this.sx, sy: this.sy, sz: this.sz, dk: this.dk, pet: this.pet, gat: this.gat, lastL: this.lastL, sent: this.sent } : null; }
  resume(k) { if (k === null) return; if (k.dawn) { this.dawn.resume(k.dawn); return; } if (this.look === null) return; Object.assign(this, k); this.look.S.fwd[0] = this.vx; this.look.S.fwd[1] = this.vz; this.look.low = this.sc.fx?.tier === 'low'; this.look.ground(this.x, this.z, this.y, TUNE.ult.r, (x, z) => groundAt(this.sc.W, x, z, this.y + 90)); }
  stop() { this.dawn.stop(); this.on = false; this.pr = false; this.bt = -1; this.camOn = false; this.cut = 0; if (this.look) this.look.clear(); this._veiled(); }
  /** the flames are told where the moon stands (fx/engine.js uMoon): those behind it are not painted over it */
  _veiled() { const P = this.sc.fx?.particles; if (!P) return; if (!this.on || this.look === null) { P.moonK[0] = 0; return; } const S = this.look.S; P.moon.set(S.moon); P.moonK[0] = S.moonK[1] * (1 - ss(0.05, 0.45, S.brk)); P.moonK[1] = S.depth; }
  /** the same for a lamp's halo at (x, y, z), which is laid down by the CPU -> how much of it is seen (1 = all) */
  hid(x, y, z) {
    if (this.dawn.on) return this.dawn.hid(x, y, z);
    if (!this.on || this.look === null) return 1; const S = this.look.S, M = S.moon, k = S.moonK[1] * (1 - ss(0.05, 0.45, S.brk)); if (k < 0.01) return 1;
    const E0 = this.sc.eye, F = this.sc.camF, ax = x - E0[0], ay = y - E0[1], az = z - E0[2], bx = M[0] - E0[0], by = M[1] - E0[1], bz = M[2] - E0[2], w = ax * F[0] + ay * F[1] + az * F[2], m = bx * F[0] + by * F[1] + bz * F[2]; if (w < m - S.depth + 6) return 1;
    const q = m / w, dx = ax * q - bx, dy = ay * q - by, dz = az * q - bz; return 1 - k * (1 - ss(0.96, 1.2, Math.sqrt(dx * dx + dy * dy + dz * dz) / M[3]));
  }
  play(name, pos, vol = 1, rate = 1) { try { return feel.play(name, pos, vol, rate); } catch { return null; } }
  // ───────── the rules' event ─────────
  event(h, kind, i, e, x, y, z) {
    if (kind === 'start') this._start(h); else if (!this.on) return; else if (kind === 'toll') this._toll(h, i); else if (kind === 'lance') this._lance(h, i, e, x, y, z); else if (kind === 'slam') this._slam(h);
    else if (kind === 'end') { this.n.ends++; if (i) { this.cut = 1; feel.sound?.duckEnd?.(); } }
  }
  _start(h) {
    const sc = this.sc, c = sc.cam, fx = sc.fx, L = this.look; this.on = true; this.cut = 0; this.t = this.tp = h.actT ?? 0; this.x = h.x; this.y = h.y; this.z = h.z; this.pet = 0; this.gat = 0; this.lastL = -1; this.sent = 0; this.bt = -1; { const U = sc.sim.U; this.idN = Math.min(64, U.n); for (let i = 0; i < this.idN; i++) this.ids[i] = U.E[i].id; }
    const l = Math.hypot(c.fx, c.fz) || 1; this.vx = c.fx / l; this.vz = c.fz / l; this._room(); this._place();
    if (L) { L.clear(); L.low = fx.tier === 'low'; const W = sc.W; L.ground(h.x, h.z, h.y, TUNE.ult.r, (x, z) => groundAt(W, x, z, h.y + 90)); L.S.fwd[0] = this.vx; L.S.fwd[1] = this.vz; }
    if (fx) { const Q = sc.sim.shots; for (let i = 0; i < (Q?.length ?? 0); i++) { const s = Q[i]; if (!s.dead && s._lt >= 0) { fx.lights.kill(s._lt); s._lt = -1; fx.quads.kill(s._bb); } }   // (a shot that hangs in the held night throws no red on the people round it: its small core stays)
      fx.rings.ready(); fx.lights.add(this.x + this.vx * this.mD * 0.7, this.y + this.mR * 1.2, this.z + this.vz * this.mD * 0.7, 760, SILVER, 1.25, 3.2, 0, 1); }
    this.play('ult.rise', null);
  }
  /** how much room is there: a wall behind him (the moon hangs before it), a ceiling (it stays under it) */
  _room() {
    const sc = this.sc, B = sc.W.boxes, x = this.x, y = this.y, z = this.z, R = sc._sec?.cam, near = R && R.dist < 760; let d = 210, hTop = 1e9;
    for (let i = 0; i < B.length; i++) {
      const b = B[i]; if (b.y1 < y + 150 || b.y0 > y + 120) continue;   // a wall: it stands from the floor to over his head
      let t0 = 0, t1 = 420; for (let k = 0; k < 2; k++) { const o = k ? z : x, v = k ? this.vz : this.vx, a = k ? b.z0 : b.x0, q = k ? b.z1 : b.x1; if (Math.abs(v) < 1e-4) { if (o < a - 40 || o > q + 40) { t0 = 1; t1 = 0; } continue; } let u = (a - (k ? 0 : 40) - o) / v, w = (q + (k ? 0 : 40) - o) / v; if (u > w) { const s = u; u = w; w = s; } if (u > t0) t0 = u; if (w < t1) t1 = w; }
      if (t0 > t1 || t1 < 0) continue; if (t0 < d) { d = t0; hTop = b.y1 - y; }
    }
    this.mD = clamp(d - 14, 26, 190); this.top = hTop; this.mR = near ? 104 : 138; if (hTop < 400) this.mR = Math.min(this.mR, Math.max(92, hTop * 0.48));
  }
  /** the nearer, lower place of the camera: the first that has a free sight of him */
  _place() {
    const sc = this.sc, c = sc.cam, O = sc._occ, n = sc._occN, fy = this.y + 96, D = Math.hypot(c.px - this.x, c.py - fy, c.pz - this.z), P0 = Math.asin(clamp((c.py - fy) / D, -1, 1)); this.cd = 1; this.cp = 0;
    for (const [dk, dp] of [[0.62, 0.16], [0.62, 0.1], [0.7, 0.05], [0.74, 0], [0.86, 0]]) {
      const p = P0 - dp, d = D * dk, ex = this.x - this.vx * Math.cos(p) * d, ey = fy + Math.sin(p) * d, ez = this.z - this.vz * Math.cos(p) * d; let free = true;
      for (let i = 0; i < n && free; i += 6) { if (O[i + 3] < this.y + 46) continue; let t0 = 0.05, t1 = 1; const q = [this.x, ex - this.x, fy - 40, ey - fy + 40, this.z, ez - this.z]; for (let k = 0; k < 3; k++) { const o = q[k * 2], v = q[k * 2 + 1], a = O[i + k * 2] - 8, b = O[i + k * 2 + 1] + 8; if (Math.abs(v) < 1e-5) { if (o < a || o > b) { t0 = 2; } continue; } let u = (a - o) / v, w = (b - o) / v; if (u > w) { const s = u; u = w; w = s; } if (u > t0) t0 = u; if (w < t1) t1 = w; } if (t0 <= t1) free = false; }
      if (free) { this.cd = dk; this.cp = dp; break; }
    }
  }
  _toll(h, i) {
    const fx = this.sc.fx, y = this.y; this.n.tolls++; this.pos.x = this.x; this.pos.y = y + 150; this.pos.z = this.z;
    if (fx) {
      fx.rings.play(LK.toll, this.x, y + 40, this.z, 1, 0.85 + 0.15 * i); const bx = this.x + this.vx * 26, bz = this.z + this.vz * 26, by = y + this._bellY() - 84;
      fx.particles.emit(LK.glint, bx, by, bz, 0, 1, 0, 1 + 0.15 * i, y); fx.particles.emit(LK.bellMote, bx, by, bz, 0, 1, 0, 1, y); fx.lights.add(this.x, y + 190, this.z, 560 + 60 * i, SILVER, 1.2, 0.42, 0, 0);
      const F = fx.feel; F.hitStop(0.05); fx.trauma(0.2 + 0.05 * i, 0, 1, 0); F.zoomPunch(0.022 + 0.006 * i, 0.03); F.flash(0.8, 0.88, 1, 0.1, 7);
    }
    this.play('ult.toll', null, 0.9 + 0.05 * i, [0.84, 0.944, 1.122][i] ?? 1);
  }
  _lance(h, i, e, x, y, z) {
    const sc = this.sc, fx = sc.fx, L = this.look; this.n.lances++; if (!(x === x)) { x = h.x; y = h.y; z = h.z; } let px = x, pz = z;
    if (e) { const r = (e.r ?? 18) + 7, s = ((i * 7) % 3 - 1); px = x + this.vx * r * 0.8 + this.vz * s * r * 1.1; pz = z + this.vz * r * 0.8 - this.vx * s * r * 1.1; }   // behind him or at his side as the eye sees him: his own body stands before the light
    if (L) L.lance(px, y, pz, this.t, (i * 0.618) % 1, Math.min(this.top - 20 > 200 ? 640 : 340, 640));
    if (fx) {
      fx.rings.play(LK.foot, px, y + 14, pz, 0.8 + 0.3 * ((i * 0.37) % 1), 1); fx.particles.emit(LK.splash, px, y + 4, pz, 0, 1, 0, 1, y);
      fx.quads.ground(Q.GLOW, px, y + 2.5, pz, 44, 44, 0, 0.42, POOL, 0.7, 1.1, 0, 0, 1, 0, 0, 0.02); if (e) fx.particles.emit(LK.touch, x, (e.y ?? y) + (e.h ?? 80) * 0.45, z, 0, 1, 0, 1, y);
      fx.lights.add(px, y + 60, pz, 230, SILVER, 1.5, 0.22, 0, 0); fx.trauma(0.035, 0, -1, 0);
    }
    this.pos.x = px; this.pos.y = y + 40; this.pos.z = pz; const k = i / 14; this.play('ult.lance', this.pos, 0.75 + 0.02 * i, 1 + 0.5 * k);
  }
  _slam(h) {
    const sc = this.sc, fx = sc.fx, L = this.look, dx = h.dirX ?? 1, dz = h.dirZ ?? 0, y = this.y; this.sx = this.x + dx * 62; this.sz = this.z + dz * 62; { const g = groundAt(sc.W, this.sx, this.sz, y + 40); this.sy = Number.isFinite(g) && g > y - 60 ? g : y; if (!(g > y - 60)) { this.sx = this.x; this.sz = this.z; } }
    const x = this.sx, z = this.sz, P = fx?.particles; if (L) L.lance(x + this.vx * 34, this.sy, z + this.vz * 34, this.t, 3.5, Math.min(this.top - 20 > 200 ? 640 : 340, 640));   // one wide pillar of moonlight where the lash comes down, behind him
    if (fx) {
      fx.groundY = this.sy; fx.rings.play(LK.slam1, x, y + 30, z, 1, 1); fx.rings.play(LK.slam2, x, y + 20, z, 1, 1); fx.rings.play(LK.slam3, x, y + 14, z, 1, 1);
      P.emit(LK.burst, x, this.sy + 6, z, 0, 1, 0, 1, this.sy); P.emit(LK.dust, x, this.sy + 10, z, 0, 1, 0, 1, this.sy); P.emit(LK.stones, x, this.sy + 6, z, 0, 1, 0, 1, this.sy); P.emit(LK.petal0, x, this.sy + 60, z, 0, 1, 0, 1, this.sy); P.emit(LK.blood, x, this.sy + 40, z, 0, 1, 0, 1, this.sy);
      P.emit(LK.shard, this.x + this.vx * this.mD * 0.8, y + this.mR * 1.05, this.z + this.vz * this.mD * 0.8, 0, 1, 0, 1, y);
      fx.lights.add(x, this.sy + 70, z, 620, HOT, 1.15, 0.45, 0, 0); fx.quads.ground(Q.GLOW, x, this.sy + 2, z, 190, 190, 0, 0.6, POOL2, 0.4, 1.2, 0, 0, 1, 0, 0, 0.01); fx.groundY = 0;
      const F = fx.feel; F.hitStop(0.12, true); F.flash(0.80, 0.90, 1, 0.2, 9); fx.trauma(0.95, 0, -1, 0); F.kick(0, -1, 0, 16); F.zoomPunch(0.05, 0.08);
    }
    this.play('ult.slam', null);
  }
  /** a blow of the bell or of the great blow on one body (index.js hooks.hit, in the place of a blow of the whip): the light comes from the side of the ring. The screen is not shaken once for each of them */
  hit(e, mv, x, y, z, dx, dz, kill) {
    if (mv.id === 'oath.wall' || mv.id === 'oath.hammer') { this.dawn.hit(e, mv, x, y, z, dx, dz, kill); return; }
    const fx = this.sc.fx, P = fx?.particles, id = mv.id; if (kill) e._ulk = true; const gy = e.gy ?? 0;
    if (id === 'bell') {
      if (P) { const n = this.sc.sim.time - this.bellAt < 0.4 ? ++this.bellN : (this.bellN = 0); this.bellAt = this.sc.sim.time; P.emit(LK.touch, x, y, z, 0, 1, 0, 1.3, gy); P.emit(LK.sparkW, x, y, z, dx, 0.35, dz, 1, gy); fx.lights.add(x, y + 10, z, 170, HOT, 1.1, 0.2, 0, 0); if (n < 1) { fx.feel.hitStop(0.03); } fx.trauma(n < 1 ? 0.16 : 0.04, dx, 0, dz); if (kill) P.emit(LK.soul, e.x, e.y ?? gy, e.z, 0, 1, 0, 0.7, gy); }
      this.pos.x = x; this.pos.y = y; this.pos.z = z; if (this.bellN < 4) this.play('bell.strike', this.pos, 1 - 0.14 * this.bellN, 1 + 0.06 * this.bellN); return;
    }
    if (!P) return;
    if (id === 'ult.toll') { P.emit(LK.spark, x, y, z, dx, 0.3, dz, 0.8, gy); return; }
    if (id === 'ult.slam') { P.emit(LK.sparkW, x, y, z, dx, 0.5, dz, 1.2, gy); if (kill) { P.emit(LK.soul, e.x, e.y ?? gy, e.z, 0, 1, 0, 1, gy); } }
  }
  /** a shot that hung in the air goes out under the blow */
  quench(x, y, z) { const fx = this.sc.fx; if (!this.on || !fx || this.sc.sim.hero.act !== 'ult') return false; fx.particles.emit(LK.touch, x, y, z, 0, 1, 0, 1.4, y - 60); fx.particles.emit(LK.bellMote, x, y, z, 0, 1, 0, 0.8, y - 60); return true; }
  /** the short bell rings (magic.js echo): the ring that is seen is the ring that strikes - even speed, TUNE.bellV, to TUNE.echoR */
  bell(x, y, z, dx, dz) {
    const fx = this.sc.fx; LK.blow.r1 = TUNE.echoR; LK.blow.dur = TUNE.echoR / TUNE.bellV; LK.blow.r0 = 4; LK.blow2.r1 = LK.blow.r1 * 0.94; LK.blow2.dur = LK.blow.dur * 1.3; if (!this.on) { this.bt = this.btp = 0; this.bx = x; this.by = y; this.bz = z; }
    if (fx) { fx.rings.play(LK.blow, x, y + 30, z, 1, 1); fx.rings.play(LK.blow2, x, y + 20, z, 1, 1); fx.particles.emit(LK.glint, x + dx * 16, y + 112, z + dz * 16, 0, 1, 0, 1, y); fx.particles.emit(LK.blowDust, x, y + 8, z, 0, 1, 0, 1, y); fx.particles.emit(LK.bellMote, x + dx * 14, y + 108, z + dz * 14, 0, 1, 0, 1, y); fx.lights.add(x, y + 100, z, 380, GOLD, 1.3, 0.32, 0, 0); const F = fx.feel; fx.trauma(0.14, 0, 1, 0); F.zoomPunch(0.022, 0.03); }
    this.play('bell.blow', null);
  }
  // ───────── a tick ─────────
  /** how far the buttons step out of the picture (state.thin 0..1, ui/pad.js thin): down in 0.14 s, back 0.25 s before the stick has him again; a blow that was cut short gives them back at once */
  _thin(h) {
    const g = this.sc.duo?.go; if (g && g.bind !== true && !g.did) { this.sc.state.thin = 1; return; }   // (HAND: the veil of a change closes: the buttons of the one who goes do not light up once more for ten ticks and then turn into the other's)
    const o = h.act === 'oath', G = o ? TUNE.bran.oath : TUNE.ult, w = this.sc.state; if (!o && h.act !== 'ult') { if (w.thin > 0) w.thin = Math.max(0, w.thin - 0.12); return; }
    const t = h.actT, free = (o ? G.hammer : G.slam) + G.free; w.thin = clamp(Math.min(t / 0.14, (free - t) / 0.25), 0, 1);
  }
  tick(h, pdt) {
    this._thin(h);
    if (this.bellAt > 0 && this.sc.sim.time < this.bellAt) this.bellAt = -9; if (this.bt >= 0) { this.btp = this.bt; this.bt += pdt; if (this.bt > 0.62) { this.bt = -1; if (this.look && !this.on) this.look.clear(); } } if (this.dawn.look === null && this.sc.sim.kit?.id === 'bran') this.dawn.need(); if (this.dawn.on) { this.dawn.tick(h, pdt); return; } if (!this.on) return; const fx = this.sc.fx; this.tp = this.t;
    if (h.act === 'ult' && h.actT >= this.t - 0.05) this.t = h.actT; else { this.t += pdt; if (h.act !== 'ult' && this.t < TUNE.ult.slam && this.cut <= 0) this.cut = 1; }
    if (this.cut > 0) { this.cut -= pdt / 0.25; if (this.cut <= 0) { this.stop(); return; } }
    if (this.t > TUNE.ult.slam + END) { this.stop(); return; }
    if (!fx || pdt <= 0) return; const t = this.t, S = TUNE.ult.slam, low = fx.tier === 'low';
    if (this.sent === 0 && t >= S - 0.24 && t < S && this.cut <= 0) { this.sent = 1; this.play('ult.leap', null); }
    if (t < 1.4) { this.gat += pdt; if (this.gat > (low ? 0.09 : 0.045)) { this.gat = 0; if (t < 0.5) { fx.particles.emit(LK.gather, h.x, this.y + 118, h.z, 0, 1, 0, 1, this.y); } fx.particles.emit(LK.rise, this.x, this.y, this.z, 0, 1, 0, 1, this.y); } }
    if (t > S + 0.1 && t < S + 0.95) { this.pet += pdt; if (this.pet > (low ? 0.16 : 0.06)) { this.pet = 0; fx.particles.emit(LK.petal, this.x, this.y, this.z, 0, 1, 0, 1, this.y); } }
  }
  /** how high his body is over the ground in this moment (picture only; the rules keep him where he stands) */
  lift(t = this.t) { if (this.dawn.on) return this.dawn.lift(); if (!this.on || this.cut > 0) return 0; const S = TUNE.ult.slam, a = S - 0.24; if (t <= a || t >= S) return 0; const u = (t - a) / (S - a); return 94 * (u < 0.62 ? 1 - Math.pow(1 - u / 0.62, 2.2) : 1 - Math.pow((u - 0.62) / 0.38, 2.4)); }
  liftAt(a) { if (this.dawn.on) return this.dawn.liftAt(a); return this.on ? this.lift(this.tp + (this.t - this.tp) * a) : 0; }
  _bellY() { return Math.min(this.top - 12, this.mR >= 120 ? 258 : 212); }   // where the crown of the bell hangs (over his ground)
  // ───────── the camera: laid over the play camera (which goes on by itself), taken off again before its next tick ─────────
  give(c) { if (!this.camOn) return; const N = this.N; c.px = N.px; c.py = N.py; c.pz = N.pz; c.fx = N.fx; c.fy = N.fy; c.fz = N.fz; this.camOn = false; }
  take(c) {
    if (!this.on) return; if (this.dawn.on) { this.dawn.take(c); return; } const t = this.t, T = TUNE.ult, A = T.tolls, S = T.slam;
    let k = ss(0, 0.44, t); k -= 0.30 * ss(A[0], A[0] + 0.2, t) + 0.28 * ss(A[1], A[1] + 0.2, t) + 0.26 * ss(A[2], A[2] + 0.22, t); k += 0.26 * ss(1.86, 2.04, t) - 0.42 * ss(S, S + 0.09, t); if (t >= S + 0.09) k = 0; if (this.cut > 0) k *= this.cut; k = clamp(k, 0, 1); if (k <= 0.0005) return;
    const N = this.N; N.px = c.px; N.py = c.py; N.pz = c.pz; N.fx = c.fx; N.fy = c.fy; N.fz = c.fz; this.camOn = true;
    const fy = this.y + 104, D = Math.hypot(c.px - this.x, c.py - fy, c.pz - this.z), P0 = Math.asin(clamp((c.py - fy) / D, -1, 1)), p = P0 - this.cp, d = D * this.cd, ex = this.x - this.vx * Math.cos(p) * d, ey = fy + Math.sin(p) * d, ez = this.z - this.vz * Math.cos(p) * d;
    c.px += (ex - c.px) * k; c.py += (ey - c.py) * k; c.pz += (ez - c.pz) * k; const q = (c.px - this.x) * -this.vx + (c.pz - this.z) * -this.vz; let gx = this.vx * Math.cos(p), gy = -Math.sin(p), gz = this.vz * Math.cos(p); gx = N.fx + (gx - N.fx) * k; gy = N.fy + (gy + 0.055 - N.fy) * k; gz = N.fz + (gz - N.fz) * k; const l = Math.hypot(gx, gy, gz) || 1; c.fx = gx / l; c.fy = gy / l; c.fz = gz / l; if (q < 40) this.give(c);
  }
  // ───────── inside the picture ─────────
  /** all of its numbers for the moment between two ticks. vp = the picture's matrix */
  _state(a, vp) {
    const S = this.look.S, T = TUNE.ult, A = T.tolls, t = this.tp + (this.t - this.tp) * a, sl = T.slam, aft = t - sl, c = this.cut > 0 ? this.cut : 1, sc = this.sc, fx = sc.fx; const x = this.x, y = this.y, z = this.z, R = sc.camR;
    const p0 = t >= A[0] ? Math.exp(-(t - A[0]) * 6.5) : 0, p1 = t >= A[1] ? Math.exp(-(t - A[1]) * 6.5) : 0, p2 = t >= A[2] ? Math.exp(-(t - A[2]) * 6.5) : 0, pulse = Math.max(p0, p1, p2), done = aft > 0 ? ss(0.12, 1.2, aft) : 0;
    // the dark
    const V = S.veil; V[0] = 0.13; V[1] = 0.17; V[2] = 0.33; V[3] = 0.96 * ss(0, 0.3, t) * (1 - done) * (1 - 0.10 * pulse) * c; { const m = vp, w = m[3] * x + m[7] * (y + 60) + m[11] * z + m[15] || 1, P = S.pool; P[0] = (m[0] * x + m[4] * (y + 60) + m[8] * z + m[12]) / w; P[1] = (m[1] * x + m[5] * (y + 60) + m[9] * z + m[13]) / w; P[2] = w / (m[0] * R[0] + m[8] * R[2]) / 330; P[3] = w / Math.abs(m[5] || 1) / 200; }
    // the moon: up from behind the ground, breathing with each toll, broken by the blow
    const up = out3((t - 0.03) / 0.5), M = S.moon, r = this.mR * (1 + 0.07 * ss(A[0], A[2], t)); M[0] = x + this.vx * this.mD; M[1] = y - r * 1.05 + (r * 2.02 + 6) * up; M[2] = z + this.vz * this.mD; M[3] = r; const K = S.moonK; K[0] = 0.74 + 0.16 * pulse; K[1] = ss(0.02, 0.12, t) * c * (aft > 0 ? 1 - ss(0.5, 1.15, aft) : 1); S.depth = this.mD; K[2] = (0.8 + 0.45 * pulse) * (aft > 0 ? Math.max(0, 1 - aft * 3) : 1); K[3] = 0; S.brk = aft > 0 ? Math.max(0.001, 1 - Math.pow(1 - clamp(aft / 1.15, 0, 1), 1.9)) : 0;
    // the dial and the broken ground
    const G = S.dial; G[0] = clamp((t - 0.05) / 0.45, 0, 1); G[1] = ss(0.02, 0.14, t) * (aft > 0 ? 1 - ss(0.05, 0.6, aft) : 1) * c; G[2] = pulse; G[3] = t; S.gx[1] = V[3] * 0.9;
    if (aft > 0) { const q = S.crack, ax = this.sx - x, az = this.sz - z; q[0] = ax * -this.vz + az * this.vx; q[1] = ax * this.vx + az * this.vz; q[2] = 60 + 300 * out3(aft / 0.22); q[3] = Math.exp(-aft * 4.2); S.gx[0] = (1 - ss(0.3, 1.2, aft)) * (0.72 + 0.28 * Math.exp(-aft * 3)) * c; } else S.gx[0] = 0;
    // the bell of light: it takes shape as the moon stands, swings, strikes at either end of its way, and goes up into the lances
    const B = S.bell, bk = S.bellK, gone = ss(A[2] + 0.1, A[2] + 0.42, t), H = this.mR >= 120 ? 104 : 84; B[0] = x + this.vx * 30; B[1] = y + this._bellY() + gone * 46; B[2] = z + this.vz * 30; B[3] = H * (0.86 + 0.14 * out3((t - 0.3) / 0.22)) * (1 + 0.035 * pulse); bk[0] = ss(0.3, 0.5, t) * (1 - gone) * c; bk[1] = pulse * 0.5; bk[2] = t;
    const ph = (t - A[0]) / (A[1] - A[0]) * Math.PI, am = (0.30 + 0.16 * ss(A[0], A[2], t)) * ss(0.3, A[0], t); S.swing[0] = Math.cos(ph) * am; S.swing[1] = S.swing[0] + Math.cos(ph + 0.5) * am * 0.85;
    // the lash: turning slowly close to him, then three wide turns, then straight over his head and down
    const W = S.sheet[0]; W.on = false;
    { let i = -1; for (let k = 0; k < 3; k++) if (t >= A[k] - 0.05) i = k; const slow = t > 0.12 && i < 0;
      if (slow || (i >= 0 && t < A[i] + (i === 2 ? 0.44 : 0.36))) { const u = slow ? (t - 0.12) / 0.42 : (t - A[i] + 0.05) / (i === 2 ? 0.46 : 0.38), Rr = slow ? 78 : [150, 262, 410][i] * (0.55 + 0.45 * out3(u * 2.4)), e = slow ? u * u : out3(u); W.on = true; this._basis(W, x, y + (slow ? 62 : 58 - 6 * i), z, Rr); const dir = i === 1 ? 1 : 1; W.h[0] = (slow ? -2.2 - 3.4 * e : -5.6 - 2.1 * i - 8.2 * e) * dir; W.h[1] = -(slow ? 2.4 : 5.4); W.h[2] = slow ? 0.12 : 0.05; W.h[3] = slow ? 6 : 10 - 4 * i; const al = slow ? ss(0, 0.4, u) * 0.75 : ss(0, 0.12, u) * (1 - ss(0.5, 1, u)); W.k[0] = al * (slow ? 0.42 : 0.62) * c; W.k[1] = al * (slow ? 0.85 : 1.0) * c; W.k[2] = 0; W.k[3] = t; W.l[0] = slow ? 1.5 : 0.95; W.l[1] = slow ? 1.5 : 1.05; W.l[2] = Rr; W.l[3] = -W.h[1]; } }
    const X = S.sheet[1]; X.on = false;
    { const a0 = sl - 0.22; if (t > a0 && t < sl + 0.16) { const h = sc.sim.hero, dx = h.dirX ?? 1, dz = h.dirZ ?? 0, u = clamp((t - a0) / (sl - a0), 0, 1), e = u < 0.55 ? 0.5 * Math.pow(u / 0.55, 0.8) : 0.5 + 0.5 * Math.pow((u - 0.55) / 0.45, 2.2), al = ss(0, 0.15, u) * (1 - ss(0, 0.16, t - sl)); X.on = true; const li = this.lift(t), Rr = 170 + 60 * u; X.c[0] = x + dx * 8; X.c[1] = y + 74 + li; X.c[2] = z + dz * 8; X.c[3] = Rr; X.a[0] = dx; X.a[1] = 0; X.a[2] = dz; X.v[0] = 0; X.v[1] = 1; X.v[2] = 0; X.h[0] = 3.5 - 3.85 * e; X.h[1] = -2.6; X.h[2] = 0.1; X.h[3] = 0; X.k[0] = al * 0.85 * c; X.k[1] = al * 1.3 * c; X.k[2] = 0; X.k[3] = t; X.l[0] = 0.35 * (1 - e); X.l[1] = 1.5; X.l[2] = Rr; X.l[3] = 2.6; X.ca[0] = 1.25; X.ca[1] = 1.2; X.ca[2] = 1.15; X.cb[0] = 0.55; X.cb[1] = 0.72; X.cb[2] = 1.25; } }
    const Y = S.sheet[2]; Y.on = false;
    { let i = -1; for (let k = 0; k < 3; k++) if (t >= A[k]) i = k; if (i >= 0 && t < A[i] + 0.36) { const u = (t - A[i]) / 0.36, Rr = 30 + 440 * u; Y.on = true; this._basis(Y, x, y + 128 - 40 * u, z, Rr); Y.h[0] = 0; Y.h[1] = 6.2832; Y.h[2] = Math.max(0, 1 - 70 / Rr); Y.h[3] = 0; Y.k[0] = 0.62 * (1 - ss(0.35, 1, u)) * c; Y.k[2] = 1; Y.k[3] = t; Y.l[2] = Rr; } }
    S.lance[0] = t; S.lance[1] = 0.40; S.lance[2] = 34;
    // the edge of light on whoever stands in it
    const q = this.rim, hq = this.rimH, dk = V[3]; q[0] = 0.55 + 0.7 * pulse; q[1] = 0.75 + 0.6 * pulse; q[2] = 1.35 + 0.3 * pulse; q[3] = (0.75 + 0.9 * pulse) * dk; hq[0] = 0.9 + 0.5 * pulse; hq[1] = 1.02 + 0.4 * pulse; hq[2] = 1.45; hq[3] = (1.0 + 0.5 * pulse) * dk + 0.5 * (1 - dk); this.dk = dk;
  }
  /** the bell's blow: a small bell of light over his hand swings once and strikes; its ring in the air runs with the ring on the ground (TUNE.bellV to TUNE.echoR) */
  _small(a) {
    const S = this.look.S, t = this.btp + (this.bt - this.btp) * a, B = S.bell, K = S.bellK, Y = S.sheet[2], c = this.sc.cam, l = Math.hypot(c.fx, c.fz) || 1, hit = Math.exp(-t * 7); S.sheet[0].on = S.sheet[1].on = false; S.lances = 0;
    B[0] = this.bx - c.fx / l * 14; B[1] = this.by + 208 + 10 * ss(0.2, 0.62, t); B[2] = this.bz - c.fz / l * 14; B[3] = 54 * (0.8 + 0.2 * out3(t / 0.08)) * (1 + 0.05 * hit); K[0] = ss(-0.02, 0.03, t) * (1 - ss(0.2, 0.42, t)); K[1] = 0.55 * hit; K[2] = t; S.swing[0] = 0.62 * Math.cos(t * 9.5) * Math.exp(-t * 1.6); S.swing[1] = 0.8 * Math.cos(t * 9.5 + 0.6) * Math.exp(-t * 1.2);
    const Rr = Math.max(16, TUNE.bellV * t), k = Rr / TUNE.echoR; Y.on = k < 1.25; if (Y.on) { this._basis(Y, this.bx, this.by + 104 - 26 * Math.min(1, k), this.bz, Math.min(Rr, TUNE.echoR * 1.02)); Y.h[0] = 0; Y.h[1] = 6.2832; Y.h[2] = Math.max(0, 1 - 60 / Y.c[3]); Y.h[3] = 0; Y.k[0] = 0.8 * (1 - ss(0.6, 1.25, k)); Y.k[2] = 1; Y.k[3] = t; Y.l[2] = Y.c[3]; Y.ca[0] = 1.3; Y.ca[1] = 1.15; Y.ca[2] = 0.85; }
  }
  _basis(s, x, y, z, r) { s.c[0] = x; s.c[1] = y; s.c[2] = z; s.c[3] = r; s.a[0] = 1; s.a[1] = 0; s.a[2] = 0; s.v[0] = 0; s.v[1] = 0; s.v[2] = 1; s.ca[0] = 1.05; s.ca[1] = 1.15; s.ca[2] = 1.35; s.cb[0] = 0.42; s.cb[1] = 0.62; s.cb[2] = 1.2; }
  /** the colour of the night on a body: put on before it is drawn, taken off after */
  tint(o) { const t = o.tint, s = this.tn, k = this.on ? this.dk * 0.75 : 0; s[0] = t[0]; s[1] = t[1]; s[2] = t[2]; if (this.dawn.on) { this.dawn.tint(o); return; } if (k > 0) { t[0] *= 1 - 0.46 * k; t[1] *= 1 - 0.28 * k; t[2] *= 1 + 0.12 * k; } }
  untint(o) { const t = o.tint, s = this.tn; t[0] = s[0]; t[1] = s[1]; t[2] = s[2]; }
  /** the lash is moonlight while the great blow lasts: put on before the whip is drawn, taken off after */
  whip(wr, w) { if (!this.on) return; const k = ss(0.05, 0.35, this.t) * (1 - ss(TUNE.ult.slam + 0.5, TUNE.ult.slam + 1.2, this.t)) * (this.cut > 0 ? this.cut : 1), s = this.wk, T = wr.tone, C = wr.trailCol, G = w.glowCol; for (let i = 0; i < 3; i++) { s[i] = T[i]; s[3 + i] = C[i]; s[6 + i] = G[i]; T[i] += (W_TONE[i] - T[i]) * k; C[i] += (W_TRAIL[i] - C[i]) * k; G[i] += (W_GLOW[i] - G[i]) * k; } s[9] = wr.minPx; wr.minPx += (Math.max(3.4, this.sc.env.viewport[1] * 0.0052) - wr.minPx) * k; this.wOn = true; }
  unwhip(wr, w) { if (!this.wOn) return; this.wOn = false; const s = this.wk; for (let i = 0; i < 3; i++) { wr.tone[i] = s[i]; wr.trailCol[i] = s[3 + i]; w.glowCol[i] = s[6 + i]; } wr.minPx = s[9]; }
  /** how much of their light the lamps and fires keep under the dark; who stands behind the moon is not seen before it */
  get lamps() { return this.on ? 1 - 0.72 * this.dk : 1; }
  /** WHAT STANDS BEFORE THE MOON IS SEEN WHOLE. The moon is painted over the things of the place that reach into it (a well's roof, a grave cross, a wall's edge), but their depth stays: it cut pieces out of whoever stood behind them, out of the lash and the
   *  lances (loose arms on the moon). So he, everybody he has reached, the lash, the bell and the lances are drawn as if the place had been pushed back by the moon's distance: the same small step for all of them, so among themselves they cover each other as they
   *  should. Who was not reached (behind a wall) or is still in the ground keeps the plain picture. this.vp = the matrix with that step in its depth row; it goes with the dark */
  _step(vp) {
    const M = this.vp, x = this.x, y = this.y, z = this.z, dh = Math.max(60, vp[3] * x + vp[7] * (y + 60) + vp[11] * z + vp[15]), c = (vp[14] - this.sc.A * vp[15]) * (1 / dh - 1 / (dh + this.mD + 24)) * clamp(this.dk * 1.6, 0, 1);
    for (let i = 0; i < 16; i++) M[i] = vp[i]; for (let i = 0; i < 4; i++) M[2 + i * 4] += c * vp[3 + i * 4];
  }
  fore(cr, e) { if (e !== null) { if (e.state === 'rise' || e.buried) return; let i = 0; while (i < this.idN && this.ids[i] !== e.id) i++; if (i >= this.idN) return; } cr.gl.uniformMatrix4fv(cr.u.uVP, false, this.vp); this._sh = true; }
  back(cr) { if (this._sh) { this._sh = false; cr.gl.uniformMatrix4fv(cr.u.uVP, false, this.sc.vp); } }
  /** HE CAN BE SEEN AT EVERY MOMENT: whoever stands between the eye and him steps back to a shade of himself while the dark lasts -> how much of the body is drawn (1 = all) */
  front(e, height, a) {
    if (!(this.dk > 0.1)) return 1; const E0 = this.sc.eye, dx = this.x - E0[0], dz = this.z - E0[2], ex = e.x - E0[0], ez = e.z - E0[2], t = (ex * dx + ez * dz) / (dx * dx + dz * dz || 1); if (t < 0.03 || t > 1.02) return 1;
    const lx = ex - dx * t, lz = ez - dz * t, W = Math.max(e.r ?? 0, height * 0.24) + 22 * t, k = 1 - ss(W * 0.85, W * 1.4, Math.sqrt(lx * lx + lz * lz)) * (1 - ss(0.985, 1.02, t)); if (k <= 0) return 1;
    const y0 = e.y, y1 = y0 + height, l0 = E0[1] + (this.y - E0[1]) * t, l1 = E0[1] + (this.y + 150 - E0[1]) * t, ov = Math.min(y1, l1) - Math.max(y0, l0); return 1 - 0.64 * k * ss(2, 18, ov) * ss(0.1, 0.5, this.dk);
  }
  behind(x, z) { return this.on && (x - this.x) * this.vx + (z - this.z) * this.vz > this.mD - 10 ? 1 - ss(0.2, 0.7, this.dk) : 1; }
  /** the edge of light of one body (index.js _chars): R = what it would have worn */
  rimOf(e, R, warn) { if (!this.on || !(this.dk > 0.02) || warn) return R; return this.rim; }
  under(a, vp, eye) { if (!this.on) return 0; if (this.dawn.on) return this.dawn.under(a, vp, eye); if (!this.look) { this.dk = 0; this._step(vp); return 0; } const sc = this.sc; this._state(a, vp); this._step(vp); this._veiled(); return this.look.under(vp, eye, sc.camR, sc.camU, sc.camF); }
  over(a, vp, eye) { if (this.dawn.on) return this.dawn.over(a, vp, eye); if (!this.look) return 0; if (!this.on) { if (this.bt < 0) return 0; this._small(a); } const n = this.look.over(this.on ? this.vp : vp, eye, this.sc.camR); if (this.pr) { this.pr = false; this.dawn.prime(a, vp, eye); } return n; }
  /** every program, buffer and texture of it is drawn once while the area loads: the first press costs nothing */
  warm(end) {
    this.dawn.need(); if (this.sc.sim.kit.id === 'bran') { this.dawn.warm(end); return; }
    const L = this.look, sc = this.sc, fx = sc.fx; if (!L || !fx) return; if (end) { this.stop(); return; } this.pr = this.dawn.ok;
    const h = sc.sim.hero, c = sc.cam, l = Math.hypot(c.fx, c.fz) || 1; this.on = true; this.x = h.x; this.y = h.y; this.z = h.z; this.vx = c.fx / l; this.vz = c.fz / l; this.sx = h.x + 40; this.sz = h.z; this.sy = h.y; L.ground(h.x, h.z, h.y, TUNE.ult.r, (x, z) => groundAt(sc.W, x, z, h.y + 90)); L.lance(h.x, h.y, h.z, 2.1, 0.5, 300); this.t = this.tp = 2.16;
    for (const k in LK) if (LK[k].sprite !== undefined) fx.particles.emit(LK[k], h.x + 50, h.y + 40, h.z, 0, 1, 0, 0.4, h.y);
  }
}
const W_TONE = [1.05, 1.25, 1.65], W_TRAIL = [0.95, 1.2, 1.75], W_GLOW = [0.62, 0.84, 1.4];
const POOL = [0.55, 0.78, 1.45, 0.5], POOL2 = [0.62, 0.66, 0.8, 0.4];
