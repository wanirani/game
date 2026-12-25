// v2g - IRON, FIRE, FOG AND THE DAWN WALL, as pictures (PIECE 4, CAST-FX; docs/v2/FX.md 20). The rules say what happens (PLAY_API 21), this says how it looks:
//   iron        every blow is answered: black iron gives six grey sparks and no light, glowing iron gives a splash of drops that lie on the floor and cool for 4 s · a warm pool under him who glows
//   the hook    a red lane on the floor before it flies, the hook and its chain in the air, taut while it hauls, slack on the floor when somebody holds it
//   the captain the rings from the anvil, the burning line of the axe, the hem of the hall that burns, sparks where he scrapes the axe, the light out of his open collar
//   the fire    the breathing fire of the corridor: the lamps go thin, four sheets of flame, they part before a shield, the floor glows after
//   the relief  the embers go out from the feet up, the armour settles, a breath
//   the wall    six shields of light and a gold line on the floor (Bran's great blow, and the captain's third charge)
// NightFx owns the one ForgeFx and hands on its calls. With none of these things in an area it does nothing (chapters 1 and 4 stay as they are). Nothing is made per tick or frame.
import { E, Q as K } from '../fx/engine.js';
import { BranFx } from './branfx.js';   // DAWN: the ram's wake, the throw, the parry
import { SPR } from '../fx/sprites.js';
import { feel } from '../feel/index.js';
import { pieceOf } from './piece.js';
import { HURT_RIM_T } from '../fx/feel.js';
import { PRESET_IDS } from '../fx/presets.js';

const rnd = Math.random, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
// ───────── particles ─────────
const DROPS = E({ sprite: SPR.EMBER, n: 12, spread: 0.95, speed: [110, 330], vy: [120, 300], grav: 980, drag: 0.5, life: [3.4, 4.2], size: [5, 9], c0: [3.6, 1.9, 0.5, 1], c1: [0.7, 0.06, 0.01, 0.15], floor: 2, pri: 1, min: 8 });   // molten iron: it flies, falls, lies and cools
const SPLASH = E({ sprite: SPR.STREAK, stretch: 2.6, n: 9, spread: 0.7, speed: [260, 620], grav: 900, drag: 1.8, life: [0.14, 0.34], size: [9, 15], grow: 0.5, c0: [3.8, 2.6, 1.0, 1], c1: [2.4, 0.5, 0.06, 0], floor: 2, pri: 1, min: 5 });
const RISE = E({ sprite: SPR.EMBER, n: 1, shape: 3, rad: 16, h: [6, 96], speed: [24, 70], drag: 0.8, grav: -40, life: [0.5, 1.0], size: [2.6, 4.6], c0: [3, 1.3, 0.3, 1], c1: [1.6, 0.25, 0.04, 0], min: 1 });
const LAST = E({ sprite: SPR.EMBER, n: 2, shape: 3, rad: 17, h: [0, 16], speed: [8, 40], drag: 0.8, grav: -30, life: [0.5, 0.9], size: [4.5, 7.5], c0: [3.4, 1.7, 0.45, 1], c1: [1.2, 0.18, 0.03, 0], pri: 1, min: 2 });   // the fire leaves him, from the feet up
const SCRAPE = E({ sprite: SPR.STREAK, stretch: 2.6, n: 5, spread: 0.6, speed: [200, 520], vy: [30, 160], grav: 1000, drag: 1.6, life: [0.18, 0.42], size: [7, 12], grow: 0.5, c0: [3.6, 2.4, 1.0, 1], c1: [2.2, 0.5, 0.08, 0], floor: 2, pri: 1, min: 3 });
const TONGUE = E({ floor: 3, sprite: SPR.FIRE, aspect: 1.7, fps: [12, 17], n: 1, shape: 3, rad: 7, h: [0, 8], speed: [70, 150], drag: 1.2, grav: -90, life: [0.3, 0.46], size: [54, 82], grow: 1.15, c0: [1.55, 0.95, 0.42, 0.72], c1: [1.2, 0.26, 0.04, 0], add: 0.8, fadeIn: 0.16, min: 1 });
const TONGUE_S = E({ floor: 3, sprite: SPR.FIRE, aspect: 1.5, fps: [12, 17], n: 1, shape: 3, rad: 6, h: [0, 5], speed: [30, 70], drag: 1.4, grav: -60, life: [0.26, 0.4], size: [24, 38], grow: 1.1, c0: [1.55, 0.95, 0.42, 0.75], c1: [1.2, 0.26, 0.04, 0], add: 0.8, fadeIn: 0.14, min: 1 });
const JET = E({ floor: 3, sprite: SPR.FIRE, aspect: 1.5, fps: [13, 18], n: 1, shape: 0, spread: 0.35, speed: [170, 300], drag: 2.2, grav: -120, life: [0.26, 0.4], size: [34, 52], grow: 1.3, c0: [1.7, 1.1, 0.5, 0.8], c1: [1.2, 0.3, 0.05, 0], add: 0.85, fadeIn: 0.08, min: 1 });
const ASHES = E({ sprite: SPR.FLAKE, add: 0, n: 2, shape: 3, rad: 60, h: [20, 120], speed: [10, 50], drag: 0.8, grav: -20, life: [0.8, 1.4], size: [3, 6], spin: [-4, 4], c0: [0.3, 0.27, 0.26, 0.8], c1: [0.14, 0.12, 0.12, 0], min: 1 });
const BREATH = E({ sprite: SPR.SMOKE, add: 0, n: 4, shape: 0, spread: 0.4, speed: [18, 92], drag: 1.2, life: [0.7, 1.2], size: [8, 15], grow: 2.6, c0: [0.72, 0.74, 0.8, 0.24], c1: [0.6, 0.62, 0.7, 0], fadeIn: 0.25, pri: 1, min: 3 });
const SETTLE = E({ sprite: SPR.DUST, add: 0, n: 7, shape: 2, rad: 16, speed: [24, 70], vy: [4, 22], drag: 3, life: [0.4, 0.7], size: [16, 28], grow: 1.8, c0: [0.4, 0.37, 0.36, 0.4], c1: [0.3, 0.28, 0.28, 0], fadeIn: 0.1, pri: 1, min: 4 });
const GOLD = E({ sprite: SPR.CORE, n: 14, shape: 3, rad: 30, h: [0, 40], speed: [50, 170], drag: 1, life: [0.5, 1.0], size: [4, 7], c0: [3.2, 2.4, 1.0, 1], c1: [2.0, 1.1, 0.3, 0], pri: 1, min: 6 });
const CHIPS = E({ sprite: SPR.SHARD, add: 0, n: 7, shape: 1, speed: [90, 260], vy: [120, 320], grav: 1300, drag: 0.4, life: [0.6, 1.0], size: [6, 11], spin: [-12, 12], c0: [0.3, 0.28, 0.3, 1], c1: [0.2, 0.18, 0.2, 1], floor: 2, min: 4 });
const DUSTFALL = E({ sprite: SPR.DUST, add: 0, n: 5, shape: 3, rad: 120, h: [0, 30], speed: [-90, -30], grav: 60, drag: 0.5, life: [0.9, 1.5], size: [6, 13], grow: 1.5, c0: [0.42, 0.39, 0.37, 0.5], c1: [0.3, 0.28, 0.27, 0], fadeIn: 0.15, min: 3 });
// ───────── colours ─────────
const LANE = [2.0, 0.42, 0.2, 1], LANE_V = [1.15, 0.5, 2.3, 1], LANE_IN = [1.5, 0.2, 0.08, 1], DARK = [0.012, 0.004, 0.006, 1], IRON = [0.07, 0.062, 0.07, 1], IRON_EDGE = [0.72, 0.62, 0.56, 1], HOT = [2.0, 0.75, 0.2, 1], STREAK = [2.0, 0.6, 0.22, 1];
const POOL = [1.1, 0.3, 0.06, 1], EMBER = [1.5, 0.36, 0.05, 1], EMBER_D = [0.9, 0.16, 0.03, 1], FLARE = [2.0, 1.45, 0.75, 1], WALLC = [1.9, 1.35, 0.55, 1], WALL_IN = [1.1, 0.72, 0.26, 1], DAWN = [1.6, 1.0, 0.4, 1];
const L_FIRE = [1, 0.46, 0.14], L_FLARE = [1, 0.74, 0.4], L_GOLD = [1, 0.8, 0.45], STAR_G = [2.2, 1.7, 0.9, 0.9];
const P = new Float64Array(12), C = new Float64Array(5), UV = { u0: 0, v0: 0, u1: 1, v1: 1 }, V3 = new Float64Array(3), NO = Object.freeze([]);
const LINKS = 20, RINGSEG = 44;
const SEAM = 9, hsh = (n) => { const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
/** the wall of shields as numbers: s = seconds from the first shield to the last, w = px between two shields, h = height, up = s one shield needs to stand */
export const WALL = { n: 6, w: 74, h: 112, half: 31, up: 0.16, line: 460, out: 0.5 };

const CRACKS = [0.28, 0.37, 0.46];   // GARETH's plates shut, by the part of his fight
class Foe { constructor(e) { this.e = e; this.dull = 0.5; this.dull = 0; this.rel = -1.5; this.rel = -1; this.kn = 0.5; this.kn = 0; this.a = 0.5; this.a = 0; this.t = -1.5; this.put = 0; this.n = 0; } }
class Fire { constructor(q, W) { this.q = q; this.a = 0.5; this.a = 0; this.hot = 0.5; this.hot = 0; this.dim = 1.5; this.dim = 1; this.row = { x: (q.x0 + q.x1) / 2, y: (q.gy ?? q.y ?? 0) + 60, z: q.z, r: 420, c: L_FIRE, i: 0 }; this.lamps = []; this.r0 = []; for (const s of W.env?.fx?.glows ?? []) if (s.x > q.x0 - 60 && s.x < q.x1 + 60 && Math.abs(s.z - q.z) < 300) { this.lamps.push(s); this.r0.push(s.r); } } }

export class ForgeFx {
  constructor(sc) {
    this.sc = sc; this.p4on = false; this.pot = { x: 0, y: 0, z: 0, r: 120, c: L_FIRE, i: 0 }; this.pot.i = 0.5; this.pot.i = 0;
    this.kneeOn = false; this.scrOn = false; this.on = false; this.foes = []; this.fires = []; this.S = null; this.smith = null;
    this.chain = { on: 0.5, x: 0.5, y: 0.5, z: 0.5, px: 0.5, py: 0.5, pz: 0.5, st: '', fade: 0.5, lane: 0.5, lx: 0.5, lz: 0.5, ldx: 0.5, ldz: 0.5, len: 0.5, gy: 0.5, k: 0.5 }; this.chain.on = this.chain.fade = this.chain.lane = 0;
    this.wall = { t: -1.5, x: 0.5, y: 0.5, z: 0.5, dx: 0.5, dz: 0.5, life: 0.5, run: 0.5, n: 0, k: 0.5, auto: true }; this.wall.t = -1; this.line = new Float64Array(6); this.hand = new BranFx(this.sc); this.line[0] = -1; this.flare = 0.5; this.flare = 0; this.cap = null; this.rimK = 0.5; this.rimK = 0; this.ringR = new Float64Array(2); this.scr = 0.5; this.scr = 0; this.gi = null; this.lim = 0; this.bx = 0.5; this.by = 0.5; this.bz = 0.5; this.dx = 0.5; this.dz = 0.5; this.ax = new Float64Array(3);
  }
  _s(n, at, v = 1, p = 1) { try { if (feel.has(n)) feel.play(n, at, v, p); } catch { /* no audio */ } }
  _foe(id) { const L = this.foes; for (let i = 0; i < L.length; i++) if (L[i].e.id === id || L[i].e.brother === id || L[i].e.kid === id) return L[i]; const E = this.sc.sim?.enemies ?? NO; for (let i = 0; i < E.length; i++) if (E[i].id === id) { const f = new Foe(E[i]); L.push(f); return f; } return null; }
  // ───────── an area's Sim is made ─────────
  enter() {
    const sc = this.sc, S = sc.sim; this.release(); if (!S) return; this.S = S; for (const e of S.enemies ?? NO) this._see(e);
    for (const q of S.mv?.flames ?? NO) { const f = new Fire(q, sc.W); this.fires.push(f); sc.W.lights?.push(f.row); }
    this.cap = S.cap ?? null; this.on = this.foes.length > 0 || this.fires.length > 0 || this.cap !== null || S.bran !== undefined && S.kit?.id === 'bran';
    this.p4on = pieceOf() >= 4; if (this.p4on && sc.W.lights && !sc.W.lights.includes(this.pot)) sc.W.lights.push(this.pot);   // (by the page's piece, not by the story's host: a test page has no host)
    if (sc.amb?.anvil) sc.amb.anvil.onStroke = this.stroke ??= (who, n, level) => this._stroke(level);
  }
  _see(e) { if (e.kind === 'ember_knight' || e.kind === 'chain_smith' || e.kind === 'gareth') this.foes.push(new Foe(e)); }
  release() { this.pot.i = 0; for (const f of this.fires) for (let i = 0; i < f.lamps.length; i++) f.lamps[i].r = f.r0[i]; this.foes.length = 0; this.fires.length = 0; this.on = false; this.S = null; this.cap = null; this.kneeOn = this.scrOn = false; const c = this.chain; c.on = c.fade = c.lane = 0; c.st = ''; this.wall.t = -1; this.line[0] = -1; this.flare = 0; this.rimK = 0; }
  // ───────── the rules' events ─────────
  /** the coals that Bern throws, as they burst on their mark (nightfx.js _mark) */
  coalburst(m) { const fx = this.sc.fx; if (!fx) return; fx.particles.emit(DROPS, m.x, m.y + 8, m.z, 0, 1, 0, 1, m.y); fx.particles.emit(CHIPS, m.x, m.y + 8, m.z, 0, 1, 0, 1, m.y); fx.quads.ground(K.RING, m.x, m.y + 1.2, m.z, m.r, m.r, 0, 0.4, EMBER, 0.55, 1.22, 0, 0, 1, 0, 0, 0.01); fx.light(m.x, m.y + 40, m.z - 10, 260, EMBER, 1.2, 0.3, 0, 0); }
  event(name, a, b) {
    const sc = this.sc, fx = sc.fx; if (!fx || a === null || a === undefined) return;
    switch (name) {
      case 'ram': case 'shove': case 'parry': this.hand.event(name, a, b); return;
      case 'ironHit': case 'glowHit': this._struck(name === 'glowHit', a, fx); return;
      case 'hook': if (typeof b === 'string' && a === sc.sim.chain) this._hook(a, b, fx); return;
      case 'relief': { const f = this._foe(a.id); if (f !== null) { f.rel = 0; f.kn = 0; } return; }
      case 'kneels': { const f = this._foe(a.by ?? a.id); if (f !== null) { f.kn = 1; f.rel = -1; fx.particles.emit(SETTLE, f.e.x, f.e._gy ?? f.e.y, f.e.z, 0, 1, 0, 1, f.e._gy ?? f.e.y); } return; }
      case 'risesAgain': { const f = this._foe(a.by ?? a.id); if (f !== null) { f.kn = 0; f.rel = -1; const q = f.e, g = q._gy ?? q.y; fx.particles.emit(RISE, q.x, g, q.z, 0, 1, 0, 16, g); fx.light(q.x, g + 50, q.z - 30, 260, L_FIRE, 1.1, 0.5, 0, 0); } return; }
      case 'enemySwing': if (a.kind === 'gareth' && b !== null && b !== undefined && b.charge !== true) this._s('gareth.swing', a, 0.85); return;   // (over the common heavy swing: plates and the long axe)
      case 'burn': if (this.cap !== null && this.cap.e) this._s('axe_stick', this.cap.e); return;   // the axe stands in the floor, the line of fire starts
      case 'clasp': if (a.shut !== true) this._clasp(a, fx); return;
      case 'claspShut': { const f = this._foe(a.id); if (f !== null) { this._collar(f.e, V3); this._s('clasp_shut', f.e);   // (feel/iron.js waits for 'clasp' with `shut`, the rules say 'claspShut': nobody sounded the end of his opening)
        fx.playAt(PRESET_IDS['iron.dull'], V3[0], V3[1], V3[2] - 8, 0, -1, 1, V3[0], V3[1], V3[2]); } return; }
      case 'lock': { if (!a || a.at === undefined) return;   /* (the hunter's own lock-on has this name too) */ const f = this._foe(a.id); if (f !== null) { this._collar(f.e, V3); fx.particles.emit(CHIPS, V3[0], V3[1], V3[2] - 8, 0, 1, 0, 0.7, f.e._gy ?? f.e.y); fx.quads.billboard(K.RING, V3[0], V3[1], V3[2] + 60, 34, 0.24, EMBER, 0.3, 1.1, 0.01); } return; }
      case 'ring': { if (!a || a.n === undefined) return; const c = this.cap ?? sc.sim.cap; if (c) { fx.particles.emit(CHIPS, c.ax, c.rings[0].y, c.az, 0, 1, 0, 1.6, c.rings[0].y); fx.light(c.ax, c.rings[0].y + 90, c.az - 30, 420, L_FIRE, 1.4, 0.4, 0, 0); this._stroke(1); } return; }
      case 'shieldWall': { const f = this._foe(a.id), h = sc.sim.hero; if (f !== null) { this._wall(h.x, h.y, h.z, h.dirX, h.dirZ, sc.sim.cap?.wall ?? 2.4, 0); this.wall.k = 1; } return; }
      case 'oath': this._oath(b, sc.sim.bran?.shields ?? 0, a, a.x, a.y, a.z, fx); return;
      case 'ally': if (b === 'land') { fx.particles.emit(GOLD, a.x, a.y, a.z, 0, 1, 0, 1, a.y); fx.light(a.x, a.y + 60, a.z - 40, 300, L_GOLD, 1.1, 0.5, 0, 0); } return;
      default:
    }
  }
  /** a blow on iron: a look alone must tell whether it was worth it. Dull: grey sparks thrown back at the striker, soot, no light at all. Bright: a splash and drops that lie on the floor */
  _struck(bright, a, fx) {
    const f = this._foe(a.id); if (f === null) return; const e = f.e, h = this.sc.sim.hero, F = fx.cam.fwd, g = e._gy ?? e.gy ?? e.y; let dx = h.x - e.x, dz = h.z - e.z; const d = Math.sqrt(dx * dx + dz * dz) || 1; dx /= d; dz /= d;
    const r = (e.r ?? 18) + 6, y = g + Math.min(82, (e.h ?? 108) * (a.low === true ? 0.42 : 0.6)), px = e.x + dx * r - F[0] * 16, py = y - F[1] * 16, pz = e.z + dz * r - F[2] * 16; fx.source(2);
    if (!bright) { f.dull = 0.3; fx.iron = 1; this.dx = dx; this.dz = dz; this.bx = px; this.by = py; this.bz = pz; }   // the picture of the common blow asks fx.iron and draws grey sparks where the weapon met the plate (fx/presets.js ironDull); no such picture in this tick (an ally's shot): tick() draws it here
    else { f.dull = 0; const k = 0.55 + 0.5 * (a.glow ?? 1); fx.particles.emit(SPLASH, px, py, pz, dx, 0.7, dz, k, g); fx.particles.emit(DROPS, px, py, pz, dx * 0.6, 1, dz * 0.6, k, g); fx.quads.ground(K.GLOW, e.x + dx * 26, g + 1, e.z + dz * 26 - 6, 62, 46, 0, 0.5, EMBER_D, 0.8, 1.1, 0, 0, 1, 0, 0, 0.02); if (e.kind === 'gareth' && e.glowT > 0.4) this.flare = 1; }
    fx.source(0);
  }
  // ───────── the hook ─────────
  _hook(q, st, fx) {
    const c = this.chain, f = this._foe(q.id); c.st = st; if (f !== null) this.smith = f; if (st === 'off') { if (this.smith !== null) this._bare(this.smith.e, true); c.on = 0; return; }
    if (st === 'tell') { c.on = 0; c.lane = 1; c.fade = 0; return; }
    c.px = c.x = q.x; c.py = c.y = q.y; c.pz = c.z = q.z; if (st !== 'held') c.on = 1; if (this.smith !== null) this._bare(this.smith.e, false);
    if (st === 'haul' || st === 'held' || st === 'reel') { fx.particles.emit(st === 'haul' ? SCRAPE : SPLASH, q.x, q.y, q.z - 14, 0, 0.6, -1, 1, q.y - 60); c.on = 1; }
  }
  /** the hook has left his fist / is there again. While it is out the body draws it where the chain ends: cast.js draws `off` at offMatrix() */
  _bare(e, home) {
    const a = e._a3; if (!a) return; if (home) { if (a._fly === true) { a._fly = false; delete a.offMatrix; } return; }
    if (a._fly === true) return; a._fly = true; a.offMatrix = this.fly ??= this._flyer();
  }
  _flyer() { const c = this.chain, sc = this.sc; return function () { const W = this.offM, t = sc.fx ? sc.fx.fr[4] : 1, x = c.px + (c.x - c.px) * t, y = c.py + (c.y - c.py) * t, z = c.pz + (c.z - c.pz) * t, s = this.scale * 0.01 * 1.9, ux = c.ldx, uz = c.ldz, low = c.st === 'back' || c.st === 'held' ? 1 : 0, k = 0.72, j = 0.69; W[4] = -ux * s; W[5] = 0; W[6] = -uz * s; W[7] = 0; const ax = low ? -uz : -uz * k, ay = low ? 0.06 : -j, az = low ? ux : ux * k; W[0] = ax * s; W[1] = ay * s; W[2] = az * s; W[3] = 0; W[8] = (ay * -uz) * s; W[9] = (az * -ux - ax * -uz) * s; W[10] = (-ay * -ux) * s; W[11] = 0; W[12] = x; W[13] = y; W[14] = z; W[15] = 1; return W; }; }
  // ───────── the captain ─────────
  /** the band at his throat, in the world */
  _collar(e, out) { const a = e._a3, H = a ? a.headM : null; if (H !== null && a.claspG !== null && a._jn >= 0) a._worn(a.M, a._jn); if (H === null || H[15] !== 1 || a.claspG === null) { out[0] = e.x + e.dirX * 8; out[1] = (e._gy ?? e.y) + (e.h ?? 120) * 0.86; out[2] = e.z + e.dirZ * 8; return out; } out[0] = H[4] * 2.04 + H[8] * 0.13 + H[12]; out[1] = H[5] * 2.04 + H[9] * 0.13 + H[13]; out[2] = H[6] * 2.04 + H[10] * 0.13 + H[14]; return out; }
  _clasp(a, fx) {
    const f = this._foe(a.id); if (f === null) return; this.flare = 1.6; this._collar(f.e, V3); const x = V3[0], y = V3[1], z = V3[2], F = fx.cam.fwd, g = f.e._gy ?? f.e.y;
    fx.source(2); fx.quads.billboard(K.GLOW, x + F[0] * 60, y + F[1] * 60, z + F[2] * 60, 72, 0.34, EMBER, 0.6, 1.3, 0.02); fx.quads.billboard(K.RING, x + F[0] * 60, y + F[1] * 60, z + F[2] * 60, 120, 0.45, FLARE, 0.2, 1.1, 0.01); fx.particles.emit(SPLASH, x, y, z - 8, 0, 1, -0.3, 2, g); fx.particles.emit(DROPS, x, y, z - 6, 0, 1, -0.4, 1, g); fx.light(x, y, z - 40, 520, L_FLARE, 1.9, 0.7, 0, 0); fx.source(0);
  }
  /** the anvil below: dust from the ceiling */
  _stroke(level) { const fx = this.sc.fx, h = this.sc.sim?.hero; if (!fx || !h || !(level > 0.05)) return; for (let i = 0; i < 2; i++) fx.particles.emit(DUSTFALL, h.x - 240 + 480 * rnd(), h.y + 230, h.z + 40 + 200 * rnd(), 0, -1, 0, 0.5 + 0.5 * Math.min(1, level), h.y); }
  // ───────── the wall of shields ─────────
  _wall(x, y, z, dx, dz, life, run) { const w = this.wall; w.t = 0; w.x = x; w.y = y; w.z = z; w.dx = dx; w.dz = dz; w.life = life; w.run = run; w.n = 0; w.k = 0; w.auto = true; }
  _oath(what, n, h, x, y, z, fx) {
    const D = this.sc.ult?.dawn; if (D !== undefined && D.ok) { if (what === 'hammer') { const l = this.line; l[0] = 0; l[1] = D.x; l[2] = y; l[3] = D.z; l[4] = D.dx; l[5] = D.dz; } D.event(what, n, h); return; }   // DAWN: the great picture (dawnshow.js); what follows is the plain one, for a card that cannot draw it
    const w = this.wall; if (what === 'start') { this._wall(x, y, z, h.dirX, h.dirZ, 9, 0); w.auto = false; fx.light(x, y + 90, z - 30, 420, L_GOLD, 1.2, 2.0, 0, 0); fx.particles.emit(GOLD, x, y, z, 0, 1, 0, 1, y); this._s('shield_set', h); }
    else if (what === 'line') { w.k = 1; this._s('dawn_line', h); }
    else if (what === 'shield') { w.n = n; const s = WALL.w * (n - 3.5), sx = x, sz = z; fx.particles.emit(GOLD, w.x + w.dx * 44 - w.dz * s, y, w.z + w.dz * 44 + w.dx * s, 0, 1, 0, 0.6, y); fx.light(sx, y + 60, sz, 240, L_GOLD, 0.9, 0.4, 0, 0); try { feel.note('dawn_note', n - 1, h); } catch { /* no audio */ } }
    else if (what === 'run') { w.run = 0.0001; this._s('dawn_wall', h); fx.trauma(0.12, w.dx, 0, w.dz); }
    else if (what === 'hammer') { w.life = w.t + WALL.out; this._s('dawn_fall', h); fx.quads.ground(K.RING, x, y + 1, z, 260, 260, 0, 0.6, STAR_G, 0.15, 1, 0, 0, 1, 0, 0, 0.01); fx.quads.ground(K.RING, x, y + 1, z, 260, 260, 0, 0.8, DAWN, 0.05, 0.85, 0, 0, 1, 0, 0, 0.01); fx.particles.emit(GOLD, x, y, z, 0, 1, 0, 2, y); fx.light(x, y + 80, z - 20, 560, L_GOLD, 1.8, 0.7, 0, 0); }
    else if (what === 'end') { if (w.t >= 0 && w.life > w.t + 0.25) w.life = w.t + 0.25; }
  }
  // ───────── tick ─────────
  tick(dt) {
    const S = this.sc.sim, fx = this.sc.fx; if (this.S !== S || dt <= 0 || !fx || !S) return; if (this.line[0] >= 0 && (this.line[0] += dt) > 8) this.line[0] = -1; if (this.wall.t >= 0) this._wallTick(dt, S); if (this.p4on) { this._potTick(S); this.hand.tick(dt, S, fx); } if (!this.on) { if (S.enemies.length > this.lim) { for (let i = this.lim; i < S.enemies.length; i++) this._see(S.enemies[i]); this.lim = S.enemies.length; if (this.foes.length > 0) this.on = true; } return; }
    if (fx.iron === 1) { fx.iron = 0; fx.playAt(PRESET_IDS['iron.dull'], this.bx, this.by, this.bz, -this.dx, -this.dz, 1, this.bx, this.by, this.bz); } else if (fx.iron === 2) fx.iron = 0;
    const F = fx.particles, L = this.foes; for (let i = 0; i < L.length; i++) this._foeTick(L[i], dt, S, F, fx);
    this._chainTick(dt, S); if (this.fires.length > 0) for (let i = 0; i < this.fires.length; i++) this._fireTick(this.fires[i], dt, S, F, fx);
    if (this.cap !== null) this._capTick(dt, S, F, fx); if (this.flare > 0) this.flare = Math.max(0, this.flare - dt * 2.2);
  }
  _foeTick(f, dt, S, F, fx) {
    const e = f.e, a = e._a3; if (!a || e.hid) return; const g = e._gy ?? e.y;
    if (e.kind === 'gareth' && this.cap !== null && a.opt.heat >= 0 && !(e.kneel > 0)) { const n = CRACKS[Math.min(2, Math.max(0, (this.cap.part | 0) - 1))] * (0.9 + 0.1 * Math.sin(S.time * 2.3)); if (a.opt.heat < n) a.opt.heat = n; const m = Math.min(2, Math.max(0, (this.cap.part | 0) - 1)); if (m > 0 && rnd() < dt * m * 9) { const w = rnd() * 6.283; F.emit(LAST, e.x + Math.cos(w) * 16, g + 30 + rnd() * 80, e.z + Math.sin(w) * 12, 0, 1, 0, 1, g); } /* (seen from the game's camera the cracks are thin: the embers that leave him are what one sees grow: none, 18, 36 a second) */ }   // the fire in the cracks of his plates grows with each part; always under 0.5: from there on glow says 'this blow counts'
    if (f.dull > 0) { f.dull -= dt; e._blk = true; if (a.hitAge < HURT_RIM_T) a.hitAge = HURT_RIM_T; }   // black iron neither goes white under a blow nor wears the golden edge of a good one
    if (e.kind === 'chain_smith') return;
    if (f.rel >= 0 && f.rel < 1.4) { const t = f.rel; f.rel += dt; const u = clamp(t / 0.9, 0, 1); a.opt.heat = a.opt.heat >= 0 ? 0.55 * (1 - u) : a.opt.heat; f.a += dt; if (u < 1 && f.a > 0.03) { f.a = 0; F.emit(LAST, e.x, g + 78 * u, e.z - 10, 0, 1, 0, 1, g); } if (t < 0.62 && f.rel >= 0.62) F.emit(SETTLE, e.x, g, e.z, 0, 1, 0, 1, g); if (t < 0.8 && f.rel >= 0.8) F.emit(BREATH, e.x + e.dirX * 14, g + (e.empty ? 92 : 62), e.z + e.dirZ * 12 - 6, e.dirX, 0.35, e.dirZ, 1, g); return; }
    const hot = e.glow > 0 ? e.glow : 0; if (hot > 0.05) { const T = a.opt.tint; if (T[0] !== f.t) { T[0] *= 1 - 0.04 * hot; T[1] *= 1 - 0.44 * hot; T[2] *= 1 - 0.66 * hot; f.t = T[0]; } }   // hot iron is orange, not pale bronze: _bodyTint writes the tint anew each posed tick
    if (hot > 0.35 && !e.dead) { f.a += dt * hot; if (f.a > 0.07) { f.a = 0; F.emit(RISE, e.x, g, e.z, 0, 1, 0, 1, g); } } else if (f.kn > 0) { f.a += dt; if (f.a > 0.3) { f.a = 0; F.emit(RISE, e.x, g, e.z, 0, 1, 0, 1, g); } }
  }
  _chainTick(dt, S) {
    const c = this.chain, q = S.chain; if (q === undefined || (c.on === 0 && c.lane === 0 && q.id < 0)) return; const tell = q.id >= 0 && q.state === 'tell';
    if (tell) { c.lx = q.x0; c.lz = q.z0; c.ldx = q.dirX; c.ldz = q.dirZ; c.len = q.reach; c.k = q.k; c.lane = 1; c.gy = this.smith !== null ? this.smith.e._gy ?? this.smith.e.y : q.y0 - 70; } else if (q.state !== 'out' && c.lane > 0) c.lane = Math.max(0, c.lane - dt * 5);
    if (q.id < 0) { c.lane = Math.max(0, c.lane - dt * 5); return; } if (c.on > 0) { c.px = c.x; c.py = c.y; c.pz = c.z; c.x = q.x; c.y = q.y; c.z = q.z; if (q.state === 'held') { c.y = Math.max(c.gy + 5, c.py - 420 * dt); } }
  }
  // the breathing fire: four sheets across the way. Bodies in it are left free: before them only low flames stand; before a shield the fire goes to both sides
  _fireTick(f, dt, S, F, fx) {
    const q = f.q, h = S.hero, dz = q.z - h.z; const on = q.k > 0.05, warn = q.state === 'warn', to = warn ? 0.4 : on ? 0.62 : 1; f.dim += (to - f.dim) * Math.min(1, dt * 9); for (let i = 0; i < f.lamps.length; i++) f.lamps[i].r = f.r0[i] * f.dim;
    f.hot = on ? Math.min(1, f.hot + dt * 3) : Math.max(0, f.hot - dt / 2.6); f.row.i = (q.k * 1.7 + 0.35 * f.hot) * (0.92 + 0.08 * Math.sin(S.time * 23)); if (dz > 1100 || dz < -420 || h.x < q.x0 - (q.whole === true && S.hold ? 1200 : 700) || h.x > q.x1 + 700) return;   // (a talk may show it from the far end of the rail)
    const w = q.x1 - q.x0, g = q.gy ?? 0, p = q.split; if (warn && rnd() < dt * 26) F.emit(ASHES, q.x0 + w * rnd(), g, q.z, 0, 1, 0, 1, g); if (!on) return;
    f.a += dt * q.k * (dz > 420 ? 70 : dz < -60 ? 90 : 190); let n = f.a | 0; if (n > 6) n = 6; f.a -= n; if (f.a > 2) f.a = 2; fx.source(4);
    for (let i = 0; i < n; i++) {
      const s = i + (rnd() * 4 | 0) & 3; let x = q.x0 + 14 + (w - 28) * rnd(), z = q.z + (s - 1.5) * q.d * 0.27, small = z < h.z - 70;   // (a sheet between him and the eye stays low: it burns, it hides nobody)
     
      if (p !== null) { const ox = x - p.x; if (Math.abs(ox) < p.w / 2 && Math.abs(z - p.z) < p.l / 2) { const sd = ox < 0 ? -1 : 1, far = z > p.z ? 1 : -1; if (far > 0 || rnd() < 0.4) F.emit(JET, p.x + sd * (26 + rnd() * 18), g + 16 + 44 * rnd(), p.z + 22 * far, sd * 0.95, 0.18, -0.28 * far, 1, g); continue; } }
      if (!small) small = this._near(h, x, z); if (!small) { const A = S.ally; if (A !== undefined && A.on) small = this._near(A, x, z); } if (!small) { const E = S.enemies; for (let j = 0; j < E.length && !small; j++) if (!E[j].dead && E[j].active) small = this._near(E[j], x, z); }
      F.emit(small ? TONGUE_S : TONGUE, x, g, z, 0, 1, 0, 1, g);
    }
    fx.source(0);
  }
  /** would a flame at (x, z) stand before this body? */
  _near(o, x, z) { const dx = x - o.x, dz = z - o.z; return dx < 46 && dx > -46 && dz < 14 && dz > -120; }
  _capTick(dt, S, F, fx) {
    const c = this.cap, e = c.e; if (!e) return; const a = e.atk, g = e._gy ?? e.y, A3 = e._a3; for (let i = 0; i < 2; i++) this.ringR[i] = c.rings[i].on ? c.rings[i].r : 0;
    for (let i = 0; i < 2; i++) { const q = c.rings[i]; if (!q.on || rnd() > dt * 60) continue; const an = rnd() * 6.283; F.emit(TONGUE_S, c.ax + Math.cos(an) * q.r, q.y, c.az + Math.sin(an) * q.r, 0, 1, 0, 1, q.y); }
    for (let i = 0; i < 4; i++) { const q = c.fires[i]; if (!q.on) continue; const k = 1 - q.t / q.life; if (rnd() < dt * 42 * (0.4 + k)) { const u = rnd() * Math.min(1, q.t / 0.12) * q.len; F.emit(TONGUE_S, q.x + q.dx * u, q.y, q.z + q.dz * u, 0, 1, 0, 1, q.y); } }
    const R = c.rim, to = R.state === 2 ? 1 : R.state === 1 ? 0.35 : 0; this.rimK += (to - this.rimK) * Math.min(1, dt * 6); if (R.state === 2) for (let i = 0; i < 2; i++) { if (rnd() > dt * 34) continue; const s = rnd() * 4 | 0, u = rnd(), w = 45 * rnd(); F.emit(s === 2 ? TONGUE_S : TONGUE, s < 2 ? (s === 0 ? c.x0 + w : c.x1 - w) : c.x0 + (c.x1 - c.x0) * u, g, s < 2 ? c.z0 + (c.z1 - c.z0) * u : s === 2 ? c.z0 + w : c.z1 - w, 0, 1, 0, 1, g); }
    const kn = e.kneel > 0; if (kn !== this.kneeOn) { this.kneeOn = kn; if (kn) { this._s('gareth.kneel', e); F.emit(SETTLE, e.x, g, e.z, 0, 1, 0, 3, g); F.emit(ASHES, e.x, g + 40, e.z, 0, 1, 0, 8, g); } }
    const sc = a !== null && a !== undefined && a.id === 'charge' && e.phase === 'windup' && e.stateT > 0.18; if (sc !== this.scrOn) { this.scrOn = sc; if (sc) this._s('charge_scrape', e); }   // (its row holds both strokes of the axe)
    if (a !== null && a !== undefined && a.id === 'charge' && e.phase === 'windup' && A3 && A3.weapon) { const t = e.stateT; if ((t > 0.18 && t < 0.42) || (t > 0.62 && t < 0.86)) { this.scr += dt; if (this.scr > 0.03) { this.scr = 0; A3.place(e.x, e.y, e.z); if (A3.weaponMatrix()) { A3.weaponPoint(108, this.ax); F.emit(SCRAPE, this.ax[0], g + 4, this.ax[2] - 6, -e.dirX, 0.4, -e.dirZ, 1, g); } } } }
  }
  /** THE LITTLE LIGHT: whoever carries the fire-pot (Actor3D.pot) carries the one warm light; it breathes with its coals and brightens with the lid */
  _potTick(S) {
    const L = this.sc.people?.list; let a = null; if (L) for (let i = 0; i < L.length; i++) { const q = L[i].a3; if (q && q._pot !== null && q._pot !== undefined && q.rig.hold === q._pot) { a = q; break; } }
    const p = this.pot; if (a === null || a.offM === undefined || a.offM === null || a.offM[15] === 0) { p.i = 0; return; }   /* (its place is known from the first drawn frame on) */ p.x = a.offM[12]; p.y = a.offM[13]; p.z = a.offM[14] - 14; p.i = (0.9 + 0.7 * a.lid) * (0.94 + 0.06 * Math.sin(S.time * 5.3) * Math.sin(S.time * 2.1));
  }
  _wallTick(dt, S) { const w = this.wall; w.t += dt; if (w.auto && w.n < WALL.n && w.t > 0.05 + 0.07 * w.n) { w.n++; try { feel.note('dawn_note', w.n - 1, S.hero, 0.7); } catch { /* no audio */ } } if (w.run > 0) { const O = 0.5; w.run = Math.min(1, w.run + dt / O); } if (S.cap && S.cap.wall > 0 && w.auto) { const h = S.hero; w.x = h.x; w.y = h.y; w.z = h.z; w.dx = h.dirX; w.dz = h.dirZ; } if (w.t >= w.life) w.t = -1; }
  /** a new life, a new area: nothing of before stands in the air */
  cleared() { this.wall.t = -1; this.line[0] = -1; this.flare = 0; const c = this.chain; c.on = c.lane = 0; if (this.smith !== null) this._bare(this.smith.e, true); this.smith = null; }
  /** by name from the scene (Magic.p4) */
  p4(name, o) {
    const fx = this.sc.fx; if (!fx) return false; const x = o.x, y = o.y ?? 0, z = o.z;
    if (name === 'relief') this.event('relief', o); else if (name === 'clasp') this._clasp(o, fx); else if (name === 'wall') { const h = this.sc.sim.hero; this._wall(x ?? h.x, o.y ?? h.y, z ?? h.z, h.dirX, h.dirZ, o.k || 2.4, 0); this.wall.k = 1; }
    else if (name === 'hold') { this._wall(x, y, z, o.dx ?? this.sc.sim.hero.dirX, o.dz ?? this.sc.sim.hero.dirZ, 1e6, 0); this.wall.k = 1; }
    else if (name === 'letGo') { const w = this.wall; if (w.t >= 0) w.life = w.t + WALL.out; }
    else if (name === 'thaw') { fx.particles.emit(GOLD, x, y, z, 0, 1, 0, 1.4, y); fx.light(x, y + 60, z - 30, 340, L_GOLD, 1.2, 1.2, 0, 0); }
    else if (name === 'handover') { fx.quads.billboard(K.GLOW, x, y + 70, z + 60, 96, 0.4, STAR_G, 0.5, 1.3, 0.01); fx.particles.emit(SPLASH, x, y + 74, z - 8, 0, 1, -0.4, 2, y); fx.light(x, y + 80, z - 30, 460, L_FLARE, 1.6, 0.5, 0, 0); fx.trauma(0.3, 0, 1, 0); this._s('shield_bash', o); }
    else return false; return true;
  }
  // ───────── the picture ─────────
  _seen(x, z, tx, tz) { const dx = x - tx, dz = z - tz; return dx < 1500 && dx > -1500 && dz > -700 && dz < 2600; }
  /** a band on the floor from a to b; uv: the soft light or its middle (an edge) */
  _band(b, g, ax, az, wa, bx, bz, wb, y, col, al, mode, bias) {
    const dx = bx - ax, dz = bz - az, l = Math.sqrt(dx * dx + dz * dz) || 1, sx = -dz / l, sz = dx / l; P[0] = ax - sx * wa; P[1] = y; P[2] = az - sz * wa; P[3] = ax + sx * wa; P[4] = y; P[5] = az + sz * wa; P[6] = bx + sx * wb; P[7] = y; P[8] = bz + sz * wb; P[9] = bx - sx * wb; P[10] = y; P[11] = bz - sz * wb;
    UV.u0 = g.u0; UV.u1 = g.u1; UV.v0 = UV.v1 = (g.v0 + g.v1) / 2; C[0] = col[0]; C[1] = col[1]; C[2] = col[2]; C[3] = al; C[4] = 1; b.quadC(P, UV, C, mode, 0, bias);
  }
  _pool(b, g, x, y, z, rx, rz, col, al, mode, bias) { P[0] = x - rx; P[1] = y; P[2] = z - rz; P[3] = x + rx; P[4] = y; P[5] = z - rz; P[6] = x + rx; P[7] = y; P[8] = z + rz; P[9] = x - rx; P[10] = y; P[11] = z + rz; C[0] = col[0]; C[1] = col[1]; C[2] = col[2]; C[3] = al; C[4] = 1; b.quadC(P, g, C, mode, 0, bias); }
  _strip(b, g, ax, ay, az, wa, bx, by, bz, wb, col, al, mode, bias) {   // turned to the camera
    const R = this.sc.camR, U = this.sc.camU, dx = bx - ax, dy = by - ay, dz = bz - az, u = dx * R[0] + dy * R[1] + dz * R[2], v = dx * U[0] + dy * U[1] + dz * U[2], l = Math.sqrt(u * u + v * v) || 1, nx = -v / l, ny = u / l, sx = R[0] * nx + U[0] * ny, sy = R[1] * nx + U[1] * ny, sz = R[2] * nx + U[2] * ny;
    P[0] = ax - sx * wa; P[1] = ay - sy * wa; P[2] = az - sz * wa; P[3] = ax + sx * wa; P[4] = ay + sy * wa; P[5] = az + sz * wa; P[6] = bx + sx * wb; P[7] = by + sy * wb; P[8] = bz + sz * wb; P[9] = bx - sx * wb; P[10] = by - sy * wb; P[11] = bz - sz * wb;
    UV.u0 = g.u0; UV.u1 = g.u1; UV.v0 = UV.v1 = (g.v0 + g.v1) / 2; C[0] = col[0]; C[1] = col[1]; C[2] = col[2]; C[3] = al; C[4] = 1; b.quadC(P, UV, C, mode, 0, bias);
  }
  /** DRESS: heat in the joints of the floor from x0 to x1 (it was one ruler line across the way): SEAM pieces, each a little nearer or farther, thicker or thinner, with an ember where some of them meet; it never breaks off, so the edge reads as before */
  _seam(b, g, x0, x1, z, w, y, col, al, bias, sd, lo = 0.5) {   // lo: how thin it may get between two embers (1 = an even line)
    const l = (x1 - x0) / SEAM, up = 1.45 - lo; let pz = z + (hsh(sd * 7.3) - 0.5) * 11, pw = w * (lo + up * hsh(sd * 3.1)); for (let i = 0; i < SEAM; i++) { const q = hsh(sd * 7.3 + i + 1), x = x0 + l * i, nz = z + (q - 0.5) * 11, e = hsh(sd * 3.1 + (i + 1) * 1.7), nw = w * (lo + up * e * e); this._band(b, g, x, pz, pw, x + l, nz, nw, y, col, al * 0.9, 0, bias); if (e > 0.5 && i < SEAM - 1) this._pool(b, g, x + l, y, nz, 12 + 26 * e, 7 + 8 * e, col, al * 0.6 * e, 0, bias); pz = nz; pw = nw; }
  }
  /** a red lane: a dark ground, two bright edges, it fills from the thrower's side, arrows run along it */
  _lane(b, g, gi, x, y, z, dx, dz, len, half, k, al, col) {
    const ex = x + dx * len, ez = z + dz * len, sx = -dz * half, sz = dx * half, m = len * k; this._band(b, g, x, z, half * 1.9, ex, ez, half * 1.9, y, DARK, 0.85 * al, 1, 5); this._band(b, gi, x, z, half * 1.2, ex, ez, half * 1.2, y, LANE_IN, 0.16 * al, 0, 6); if (m > 4) this._band(b, gi, x, z, half, x + dx * m, z + dz * m, half, y, LANE_IN, 0.34 * al, 0, 6);
    for (let s = -1; s < 2; s += 2) this._band(b, g, x + sx * s, z + sz * s, 4.5, ex + sx * s, ez + sz * s, 4.5, y, col, al, 0, 7); this._band(b, g, ex - sx, ez - sz, 4, ex + sx, ez + sz, 4, y, col, 0.9 * al, 0, 7);
    const t = this.sc.sim.time * 1.6; for (let i = 0; i < 4; i++) { const u = ((i / 4 + t) % 1) * (len - 30) + 14, cx = x + dx * u, cz = z + dz * u, f = al * 0.8 * Math.sin(u / len * 3.14159); this._band(b, g, cx + sx * 0.7, cz + sz * 0.7, 3, cx + dx * 14, cz + dz * 14, 3, y, col, f, 0, 7); this._band(b, g, cx - sx * 0.7, cz - sz * 0.7, 3, cx + dx * 14, cz + dz * 14, 3, y, col, f, 0, 7); }
  }
  decals(b, tx, tz) {
    const sc = this.sc, S = sc.sim; if (!S || this.S !== S) return; const g = sc.spr.glow, gi = this.gi ??= { u0: g.u0 + (g.u1 - g.u0) * 0.38, u1: g.u0 + (g.u1 - g.u0) * 0.62, v0: g.v0, v1: g.v1 }, t = S.time;
    if (this.line[0] >= 0) this._lineFloor(b, g); if (this.wall.t >= 0) this._wallFloor(b, g, gi); if (!this.on) return;
    for (let i = 0; i < this.foes.length; i++) {   // the light of hot iron on the floor round his feet
      const f = this.foes[i], e = f.e; if (e.dead || e.hid || e.kind === 'chain_smith' || !this._seen(e.x, e.z, tx, tz)) continue; let k = e.glow > 0 ? e.glow : 0; if (f.rel >= 0) k = f.rel < 0.9 ? 0.5 * (1 - f.rel / 0.9) : 0; else if (f.kn > 0) k = Math.max(k, 0.3 + 0.08 * Math.sin(t * 2.4)); if (k < 0.03) continue; const r = (e.kind === 'gareth' ? 96 : 66) * (0.8 + 0.3 * k); this._pool(b, g, e.x, (e._gy ?? e.y) + 1, e.z, r, r * 0.8, POOL, 0.62 * k, 0, 5);
    }
    const c = this.chain; if (c.lane > 0.02 && this._seen(c.lx, c.lz, tx, tz)) this._lane(b, g, gi, c.lx, c.gy + 1.3, c.lz, c.ldx, c.ldz, c.len, 18, c.k, c.lane, LANE);
    for (let i = 0; i < this.fires.length; i++) {   // the floor glows where the fire was; before it comes a red breath runs in the grating
      const f = this.fires[i], q = f.q; if (!this._seen((q.x0 + q.x1) / 2, q.z, tx, tz)) continue; const y = (q.gy ?? 0) + 1.2, wk = q.state === 'warn' ? q.wk : 0, al = Math.max(f.hot * 0.34, wk * (0.5 + 0.2 * Math.sin(t * 22))); if (al < 0.02) continue; const h = q.d / 2;
      this._band(b, g, q.x0, q.z, h * 1.5, q.x1, q.z, h * 1.5, y, EMBER_D, al * 0.8, 0, 5); for (let j = 0; j < 4; j++) this._seam(b, g, q.x0 + 6, q.x1 - 6, q.z + (j - 1.5) * q.d * 0.27, 9, y, EMBER, j % 3 === 0 ? al : al * 0.7, 6, i * 4 + j, j % 3 === 0 ? 0.5 : 0.12); if (wk > 0) for (let s = -1; s < 2; s += 2) this._seam(b, g, q.x0, q.x1, q.z + s * h, 6, y, LANE, wk, 7, i * 2 + s + 40);
    }
    const p = this.cap; if (p !== null && p.e) {
      for (let i = 0; i < 2; i++) { const r = this.ringR[i]; if (r > 0) this._ring(b, g, p.ax, p.rings[i].y + 1.3, p.az, r); }
      for (let i = 0; i < 4; i++) { const q = p.fires[i]; if (!q.on) continue; const k = Math.min(1, (q.life - q.t) / 0.4), l = q.len * Math.min(1, q.t / 0.12), ex = q.x + q.dx * l, ez = q.z + q.dz * l; this._band(b, g, q.x, q.z, q.half * 1.8, ex, ez, q.half * 1.4, q.y + 1.2, DARK, 0.7 * k, 1, 5); this._band(b, g, q.x, q.z, q.half * 1.2, ex, ez, q.half, q.y + 1.2, EMBER, 0.95 * k, 0, 6); this._band(b, g, q.x, q.z, 7, ex, ez, 5, q.y + 1.2, HOT, k, 0, 7); }
      if (this.rimK > 0.02) { const k = this.rimK, y = (p.e._gy ?? p.e.y) + 1.2, w = 90, f = p.rim.state === 1 ? 0.75 + 0.25 * Math.sin(t * 9) : 1; for (let s = 0; s < 4; s++) { const v = s < 2, m = s === 0 ? p.x0 + w * 0.5 : s === 1 ? p.x1 - w * 0.5 : s === 2 ? p.z0 + w * 0.5 : p.z1 - w * 0.5, o = s & 1 ? -w * 0.5 : w * 0.5; if (v) { this._band(b, g, m, p.z0, w * 0.75, m, p.z1, w * 0.75, y, EMBER_D, 0.75 * k * f, 0, 5); this._band(b, g, m + o, p.z0, 6, m + o, p.z1, 6, y, LANE, Math.min(1, k * 2.2) * f, 0, 7); } else { this._band(b, g, p.x0, m, w * 0.75, p.x1, m, w * 0.75, y, EMBER_D, 0.75 * k * f, 0, 5); this._band(b, g, p.x0, m + o, 6, p.x1, m + o, 6, y, LANE, Math.min(1, k * 2.2) * f, 0, 7); } } }
    }
  }
  /** a ring that runs outwards over the floor: dark ground behind it, a bright front, 60 px thick as it strikes */
  _ring(b, g, x, y, z, r) { const f = clamp((430 - r) / 80, 0, 1) * clamp((r - 120) / 30, 0.3, 1); let px = x + r, pz = z; for (let i = 1; i <= RINGSEG; i++) { const an = i / RINGSEG * 6.28319, c = Math.cos(an), s = Math.sin(an), nx = x + c * r, nz = z + s * r; this._band(b, g, px, pz, 46, nx, nz, 46, y, DARK, 0.6 * f, 1, 5); this._band(b, g, px, pz, 30, nx, nz, 30, y, LANE_V, 0.55 * f, 0, 6); this._band(b, g, px, pz, 9, nx, nz, 9, y, FLARE, 0.9 * f, 0, 7); px = nx; pz = nz; } }
  glows(b, tx, tz) {
    const sc = this.sc, S = sc.sim; if (!S || this.S !== S || !sc.spr) return; const g = sc.spr.glow, gi = this.gi ?? g; if (this.wall.t >= 0) this._wallAir(b, g, gi); if (!this.on) return; this._chainAir(b, g, gi, S);
    const p = this.cap; if (p !== null && p.e && !p.e.hid && (p.e.glowT > 0.03 || this.flare > 0)) {   // fire out of the open collar: a fan of light, seen from above
      const e = p.e, k = Math.min(1, e.glowT) * (0.86 + 0.14 * Math.sin(S.time * 21)), f = this.flare; this._collar(e, V3); const x = V3[0], y = V3[1], z = V3[2] - 6, E0 = sc.eye, q = Math.min(1, Math.max(0.3, Math.hypot(x - E0[0], y - E0[1], z - E0[2]) / 480)); for (let i = 0; i < 5; i++) { const an = (i - 2) * 0.42 + 0.1 * Math.sin(S.time * 7 + i * 2), l = (54 + 14 * Math.sin(S.time * 13 + i * 1.7)) * (0.7 + 0.5 * f) * Math.max(k, f * 0.5) * q, R = sc.camR, U = sc.camU, ox = Math.sin(an) * l, oy = Math.cos(an) * l; this._strip(b, g, x, y, z, 9 * q, x + R[0] * ox + U[0] * oy, y + R[1] * ox + U[1] * oy, z + R[2] * ox + U[2] * oy, 1.5, i & 1 ? HOT : FLARE, 0.75 * Math.max(k, f * 0.6), 0, 12); }
      this._bill(b, g, x, y, z, (26 + 16 * f) * q, FLARE, 0.8 * Math.max(k, f * 0.7), 12);   // (q: in a talk's picture, two steps before him, it is a small fire at his throat: it covered his head while he spoke)
    }
  }
  _bill(b, g, x, y, z, r, col, al, bias) { const R = this.sc.camR, U = this.sc.camU; for (let i = 0; i < 4; i++) { const u = i === 0 || i === 3 ? -r : r, v = i < 2 ? -r : r; P[i * 3] = x + R[0] * u + U[0] * v; P[i * 3 + 1] = y + R[1] * u + U[1] * v; P[i * 3 + 2] = z + R[2] * u + U[2] * v; } C[0] = col[0]; C[1] = col[1]; C[2] = col[2]; C[3] = al; C[4] = 1; b.quadC(P, g, C, 0, 0, bias); }
  /** the chain: links in turn, dark iron with a lit upper side; taut while it flies and hauls, a bow on the floor when it lies */
  _chainAir(b, g, gi, S) {
    const c = this.chain; if (c.on === 0 || this.smith === null) return; const e = this.smith.e, a = e._a3; if (!a) return; const t = this.sc.fx.fr[4], x = c.px + (c.x - c.px) * t, y = c.py + (c.y - c.py) * t, z = c.pz + (c.z - c.pz) * t, sl = a.scale * 0.01 * 1.9 * 15; a.fistPoint('L', V3); const hx = V3[0], hy = V3[1], hz = V3[2], ex = x - c.ldx * sl, ez = z - c.ldz * sl, slack = c.st === 'held' || c.st === 'back', U = this.sc.camU, floor = c.gy + 3;
    let px = hx, py = hy, pz = hz; const d = Math.sqrt((ex - hx) ** 2 + (ez - hz) ** 2), sag = slack ? 0 : c.st === 'out' ? 10 : 3, wob = c.st === 'out' ? 9 : 0, sx = -c.ldz, sz = c.ldx;
    for (let i = 1; i <= LINKS; i++) {
      const u = i / LINKS, w = slack ? 12 * Math.sin(u * 9 + 1) * u * (1 - u) * 3 : wob * Math.sin(u * 14 + S.time * 50) * (1 - u), nx = hx + (ex - hx) * u + sx * w, nz = hz + (ez - hz) * u + sz * w; let ny = hy + (y - hy) * u - sag * 4 * u * (1 - u) * d / 200; if (slack) { const f = Math.max(0, 1 - u * 4); ny = floor + (hy - floor) * f * f; } if (ny < floor) ny = floor;
      const wd = i & 1 ? 4.2 : 2.2, mx = px + (nx - px) * 1.12, my = py + (ny - py) * 1.12, mz = pz + (nz - pz) * 1.12; if (c.st === 'out') this._strip(b, g, px, py, pz, 13 * u, nx, ny, nz, 13 * u, STREAK, 0.5 * u * u, 0, 8); this._strip(b, gi, px, py, pz, wd + 1, mx, my, mz, wd + 1, IRON, 1, 1, 9); this._strip(b, g, px + U[0] * wd * 0.5, py + U[1] * wd * 0.5, pz + U[2] * wd * 0.5, wd * 0.8, mx + U[0] * wd * 0.5, my + U[1] * wd * 0.5, mz + U[2] * wd * 0.5, wd * 0.8, IRON_EDGE, 0.9, 0, 10); px = nx; py = ny; pz = nz;
    }
    if (c.st === 'out' || c.st === 'haul') this._bill(b, g, x, y, z, 34, STREAK, 0.5, 8);
  }
  // six shields of light, side by side before him; a gold line on the floor under them. They go forward together (run 0..1), then thin out
  _at(i, w) { const s = WALL.w * (i - 2.5), f = 44 + 560 * (w.run > 0 ? 1 - (1 - w.run) * (1 - w.run) : 0); V3[0] = w.x + w.dx * f - w.dz * s; V3[1] = w.y; V3[2] = w.z + w.dz * f + w.dx * s; }
  _fade(w) { return clamp((w.life - w.t) / WALL.out, 0, 1) * (w.run > 0 ? 1 - 0.45 * w.run : 1); }
  /** the line he drew stays 8 s after the hammer, and thins out from its two ends */
  _lineFloor(b, g) { const L = this.line, t = L[0], al = Math.min(1, t * 1.2) * clamp((8 - t) / 2.5, 0, 1) * (0.8 + 0.2 * Math.sin(t * 5)), l = 246 * clamp((8.4 - t) / 3, 0.15, 1), x = L[1] + L[4] * 8, z = L[3] + L[5] * 8, sx = -L[5] * l, sz = L[4] * l, y = L[2] + 1.4; this._band(b, g, x - sx, z - sz, 20, x + sx, z + sz, 20, y, WALL_IN, 0.3 * al, 0, 5); this._band(b, g, x - sx, z - sz, 3.4, x + sx, z + sz, 3.4, y, WALLC, 0.85 * al, 0, 7); }
  _wallFloor(b, g, gi) {
    const w = this.wall, al = this._fade(w), l = WALL.line / 2 * ease(w.k > 0 || w.n > 0 ? Math.min(1, w.t / 0.5) : 0); if (l > 4) { this._at(2.5, w); const x = V3[0], y = w.y + 1.4, z = V3[2], sx = -w.dz * l, sz = w.dx * l; this._band(b, g, x - sx, z - sz, 34, x + sx, z + sz, 34, y, WALL_IN, 0.42 * al, 0, 5); this._band(b, g, x - sx, z - sz, 5, x + sx, z + sz, 5, y, FLARE, al, 0, 7); }
  }
  _wallAir(b, g, gi) {
    const w = this.wall; let al = this._fade(w) * (0.92 + 0.08 * Math.sin(w.t * 17)); const R = this.sc.camR, face = Math.abs(w.dx * R[2] - w.dz * R[0]), t = 1 - face, ks = -w.dz * R[0] + w.dx * R[2] < 0 ? -1 : 1; let sx = -w.dz + R[0] * ks * t * 1.6, sz = w.dx + R[2] * ks * t * 1.6; { const l = Math.sqrt(sx * sx + sz * sz) || 1; sx /= l; sz /= l; } al *= 1 - 0.62 * t;   // (he looks along the picture: the wall would be seen from its edge, one white spear: each shield turns towards the eye, like a row of pikemen)
    for (let i = 0; i < w.n; i++) {
      this._at(i, w); const k = ease(Math.min(1, !w.auto ? (w.t - 0.5 - 0.13 * i) / WALL.up + 0.2 : (w.t - 0.05 - 0.07 * i) / WALL.up)), x = V3[0], y = V3[1] + 3, z = V3[2], h = WALL.h * k, q = WALL.half; if (k <= 0) continue;
      // a kite shield: flat top, straight sides, a point on the floor; its light lies on the rim, the middle stays clear
      const yT = y + h, yM = y + h * 0.42, ax = x - sx * q, az = z - sz * q, bx = x + sx * q, bz = z + sz * q; this._strip(b, g, x, y, z, q * 0.3, x, yM, z, q * 1.25, WALL_IN, 0.3 * al, 0, 10); this._strip(b, g, x, yM, z, q * 1.25, x, yT, z, q * 1.2, WALL_IN, 0.3 * al, 0, 10);
      this._strip(b, g, ax, yT, az, 4, bx, yT, bz, 4, WALLC, al, 0, 12); this._strip(b, g, ax, yT, az, 4, ax, yM, az, 4, WALLC, al, 0, 12); this._strip(b, g, bx, yT, bz, 4, bx, yM, bz, 4, WALLC, al, 0, 12); this._strip(b, g, ax, yM, az, 4, x, y, z, 3, WALLC, al, 0, 12); this._strip(b, g, bx, yM, bz, 4, x, y, z, 3, WALLC, al, 0, 12);
      const cy = y + h * 0.56; for (let j = 0; j < 5; j++) { const an = (j - 2) * 0.62, c = Math.cos(an), s = Math.sin(an); this._strip(b, g, x + sx * s * 8, cy + c * 8, z + sz * s * 8, 2.4, x + sx * s * 21, cy + c * 21, z + sz * s * 21, 1.4, FLARE, 0.85 * al * k, 0, 12); }   // the half sun of the order
      this._strip(b, g, x - sx * 17, cy, z - sz * 17, 2.2, x + sx * 17, cy, z + sz * 17, 2.2, FLARE, 0.85 * al * k, 0, 12);
    }
  }
}
