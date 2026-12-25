// v2g - THE NIGHT OF THE CONVENT, picture and sound of its people (PIECE 2, MAGIC; docs/v2/FX.md 18). The rules say what happens (PLAY_API 16, 17), this says how it looks:
//   the bride   her thorned whip (a real rope from her hand: it hangs, is drawn back, cracks along the lane, is dragged home) · petals and thorns where her circles burst · her slippers' prints before the
//               waltz · petals along the floor into her while she drinks the years · the two whips tied · the thorns round the bound hunter · in and out of the glass
//   her mirrors each lit one throws a beam of amber over the floor to her; her shadow grows old with every one of them, before she does
//   the maid    a flash in her face before she strikes, a ripple in the glass, twelve shards · the nun  her breath goes from her veil to the candle
//   the stands  their lamp comes up when he comes near
// Colours: rose crimson is hers, the thorns' dark red is the count's hold; the danger colours of the floor are bossmarks.js. Nothing is allocated per tick or frame.
import { E, Q as K } from '../fx/engine.js';
import { SPR } from '../fx/sprites.js';
import { feel } from '../feel/index.js';
import { ForgeFx } from './forgefx.js';

export const NIGHT = {
  whip: [0.12, 0.022, 0.032, 1], whipEdge: [0.8, 0.06, 0.09, 0.9], whipGlow: [0.5, 0.02, 0.045, 0.55], thorn: [0.2, 0.05, 0.05, 1], whipW: 7.5, reach: 320, n: 30,
  crack: [2.2, 0.3, 0.4, 0.85], his: [1.5, 1.15, 0.62, 0.8],
  beam: [1.25, 0.68, 0.2, 0.2], beamAir: [1.2, 0.7, 0.26, 0.36], body: [1, 0.62, 0.26],
  shade: [0.01, 0.004, 0.012, 0.9], stand: [1.3, 0.76, 0.3, 0.6],
};
const PETALS = E({ sprite: SPR.PETAL, add: 0, n: 16, shape: 2, rad: 14, h: [2, 14], speed: [70, 210], vy: [60, 230], drag: 1.6, grav: 230, life: [0.7, 1.4], size: [6, 11], spin: [-7, 7], c0: [0.82, 0.08, 0.14, 1], c1: [0.42, 0.03, 0.06, 0], fadeIn: 0.03, floor: 1, pri: 1, min: 6 });
const THORNS = E({ sprite: SPR.SHARD, add: 0, n: 7, shape: 2, rad: 10, h: [0, 8], speed: [30, 90], vy: [120, 300], drag: 1, grav: 620, life: [0.4, 0.75], size: [6, 12], stretch: 1.8, c0: [0.26, 0.05, 0.06, 1], c1: [0.16, 0.03, 0.04, 0], floor: 1, min: 3 });
const DRINK = E({ sprite: SPR.PETAL, add: 0, n: 3, shape: 4, rad: 320, h: [3, 40], speed: [300, 420], life: [0.75, 0.95], size: [6, 10], spin: [-8, 8], c0: [0.5, 0.05, 0.09, 0.2], c1: [0.95, 0.14, 0.2, 1], fadeIn: 0.2, pri: 1, min: 1 });
const YEARS = E({ sprite: SPR.DUST, add: 0, n: 5, shape: 3, rad: 24, h: [20, 130], speed: [-34, -10], grav: 40, life: [0.8, 1.5], size: [5, 11], grow: 1.8, c0: [0.62, 0.58, 0.55, 0.5], c1: [0.4, 0.38, 0.37, 0], fadeIn: 0.15, min: 2 });
const SILVER = E({ sprite: SPR.EMBER, n: 12, shape: 3, rad: 34, h: [10, 140], speed: [16, 60], drag: 1.2, life: [0.4, 0.9], size: [2.6, 4.8], c0: [2.0, 2.4, 3.0, 1], c1: [0.7, 0.9, 1.5, 0], min: 5 });
const SPARK = E({ sprite: SPR.EMBER, n: 4, shape: 1, speed: [60, 190], drag: 1.2, grav: 260, life: [0.2, 0.45], size: [2.2, 3.8], stretch: 2, c0: [3, 1.9, 0.8, 1], c1: [1.7, 0.4, 0.1, 0], pri: 1, min: 2 });
const SHARDS = E({ sprite: SPR.SHARD, add: 0.35, n: 12, shape: 1, speed: [90, 260], drag: 0.6, grav: 520, life: [0.7, 1.2], size: [9, 20], spin: [-9, 9], c0: [1.1, 1.25, 1.45, 1], c1: [0.6, 0.7, 0.85, 0], floor: 1, pri: 1, min: 12 });
const BREATH = E({ sprite: SPR.SMOKE, add: 0, n: 1, shape: 0, spread: 0.1, speed: [74, 100], drag: 0.5, life: [0.6, 0.8], size: [11, 17], grow: 2.4, c0: [0.8, 0.87, 1.0, 0.55], c1: [0.7, 0.76, 0.88, 0], fadeIn: 0.2, pri: 1, min: 1 });
const SMOULDER = E({ sprite: SPR.EMBER, n: 9, shape: 2, rad: 40, h: [10, 90], speed: [10, 40], vy: [20, 90], drag: 1, life: [0.5, 1.0], size: [2.6, 4.6], c0: [3, 1.5, 0.4, 1], c1: [1.6, 0.3, 0.05, 0], pri: 1, min: 4 });
const DUSTFALL = E({ sprite: SPR.SMOKE, add: 0, n: 3, shape: 0, spread: 0.7, speed: [12, 46], drag: 1, grav: 18, life: [0.8, 1.5], size: [12, 22], grow: 2, c0: [0.5, 0.47, 0.44, 0.3], c1: [0.4, 0.38, 0.36, 0], fadeIn: 0.12, floor: 1, min: 1 });
const CINDER = E({ sprite: SPR.DUST, add: 0, n: 7, shape: 3, rad: 60, h: [0, 70], speed: [-40, 10], grav: 60, life: [0.7, 1.4], size: [4, 9], c0: [0.4, 0.36, 0.35, 0.7], c1: [0.24, 0.22, 0.22, 0], fadeIn: 0.08, floor: 1, min: 2 });
const RUSTY = E({ sprite: SPR.CORE, add: 1, n: 6, shape: 0, spread: 1, speed: [70, 190], drag: 2, grav: 260, life: [0.18, 0.4], size: [2.2, 4], c0: [1.5, 0.5, 0.2, 0.9], c1: [0.6, 0.12, 0.05, 0], floor: 1, min: 2 });
const RAGS = E({ sprite: SPR.FLAKE, add: 0, n: 7, shape: 0, spread: 0.9, speed: [40, 130], drag: 1.6, grav: 90, life: [0.7, 1.3], size: [6, 12], spin: [-5, 5], c0: [0.78, 0.75, 0.68, 0.9], c1: [0.6, 0.57, 0.52, 0], fadeIn: 0.02, floor: 1, min: 2 });
const SUN = [1.0, 0.8, 0.5], MOON = [0.42, 0.56, 1.0], EMBER = [1.15, 0.42, 0.12];
const MOTH = [1.1, 0.95, 0.7, 0.9];
const WARD = [0.55, 0.85, 1.2, 0.5], SHEEN = [1.1, 1.3, 1.7, 0.6], YEAR = [1.2, 0.68, 0.24, 0.5], RIPPLE = [0.8, 1.05, 1.5, 0.7], ROSE = [1.5, 0.2, 0.3, 0.75], AMBER = [1.6, 0.95, 0.35, 0.8], PRINT = [0.95, 0.12, 0.16, 0.7];
const LIGHT_R = [1, 0.16, 0.22], LIGHT_A = [1, 0.62, 0.26], LIGHT_S = [0.7, 0.85, 1];
const C = new Float64Array(5), P = new Float64Array(12), H3 = new Float64Array(3), UV = { u0: 0, v0: 0, u1: 1, v1: 1 }, SHAPE = [[0, 30], [0.2, 27], [0.38, 20], [0.52, 12], [0.68, 17], [0.79, 13], [0.84, 6], [0.9, 11], [0.97, 9], [1, 1]];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (t) => 1 - (1 - t) * (1 - t);

/** the places of the chapters after the first: what of the picture belongs to all of them (a road bell's cold glow under a caller's light, linen and glass the whip meets) */
const PLACES = /^(rosehill|convent|inn|west|forge)/;

export class NightFx {
  constructor(sc) {
    this.sc = sc; this.forge = new ForgeFx(sc); /* PIECE 4: iron, fire, the hook, the dawn wall */ this.wardT = new Float64Array([-9]); this.hush = 1.001; const n = NIGHT.n; this.p = new Float32Array((n + 1) * 3); this.fresh = false; this.on = false; this.b = null; this.atk = null; this.ph = null; this.T = new Float64Array(12); this.beams = []; this.stands = []; this.row = null; this.k4 = new Float32Array(8); this.acc = new Float32Array(6); this.seen = new Map(); this.who = []; this.meets = []; this.mv = null; this.mute = 0; this.tem = null; this.Y = { x: 0, y: 0, z: 0, T: 3, t: 0, a: 0, w: -1, u: 0, k: 0, sun: true, row: null }; this.lx = 0; this.lz = 0;
    // T: [0] whip shown 0..1  [1] crack streak  [2] time of the phase  [3] thorns round him  [4] tie  [5] old shadow 0..1  [6..8] where the beams end x y z  [9] beams' flare  [10] stand clock  [11] knock clock
  }
  _s(n, p, v = 1, k = 1) { try { if (feel.has(n)) feel.play(n, p, v, k); } catch { /* no audio */ } }
  _see(e) { const o = { e, a: null, p: null, t: 0, dead: false }; this.seen.set(e, o); this.who.push(o); }
  /** the Sim of an area is made */
  enter() {
    this.forge.enter(); const sc = this.sc, S = sc.sim, W = sc.W; this.release(); if (!S) return; const E0 = S.enemies ?? []; this.seen.clear(); this.who.length = 0;
    for (const e of E0) if (e.kind === 'elsebeth') this.b = e; else if (e.kind === 'mirror_maid' || e.kind === 'ghost_nun') this._see(e);
    for (const q of S.stands ?? []) { const X = q.at ? q.at[0] : q.x, Z = q.at ? q.at[1] : q.z, row = { x: X + 20, y: 100, z: Z - 30, r: 300, c: NIGHT.body, i: 0 }, y = S.w?.ground?.(X, Z); W.lights?.push(row); this.stands.push({ x: X, y: Number.isFinite(y) ? y : 0, z: Z, r: q.r ?? 120, row, k: 0 }); }   // (at: where the post stands when that is not the middle of the ring in which her light is free)
    if (this.b || (S.lits ?? []).some((q) => q.group === 'bride')) {
      const D = S.lits ?? []; for (let i = 0; i < D.length && this.beams.length < 8; i++) if (D[i].group === 'bride') this.beams.push(i);
      let x = 0, z = 0; for (const i of this.beams) { x += D[i].x / this.beams.length; z += D[i].z / this.beams.length; } this.T[6] = x; this.T[7] = D.length ? D[this.beams[0]]?._gy ?? 0 : 0; this.T[8] = z - 420; for (let j = 0; j < this.beams.length; j++) this.k4[j] = D[this.beams[j]].lit ? 1 : 0;
      this.row = { x, y: 90, z: z - 420, r: 380, c: NIGHT.body, i: 0 }; W.lights?.push(this.row); let lit = 0; for (const i of this.beams) if (D[i].lit) lit++; this.T[5] = this.beams.length ? lit / this.beams.length : 0;
    }
    this.mv = null; this.mute = 0; this.tem = null; this.meets.length = 0; this.Y.t = 0; this.Y.row = null;
    this.two = PLACES.test(sc.area?.id ?? ''); this.on = this.two || !!this.b || this.beams.length > 0 || this.stands.length > 0 || this.seen.size > 0;
    if (this.two) { const gy = (x, z) => { const y = S.w?.ground?.(x, z); return Number.isFinite(y) ? y : 0; }; for (const q of W.mirrors ?? []) this.meets.push({ x: q.x, y: gy(q.x, q.z - 20), z: q.z, r: 44, h: 170, glass: true }); for (const p of sc.area.stage?.parts ?? []) if (p.t === 'deco' && (p.mesh === 'linen' || p.mesh === 'longcurtain')) this.meets.push({ x: p.x, y: gy(p.x, p.z - 20), z: p.z, r: p.mesh === 'linen' ? 50 : 34, h: 150, glass: false }); }
    if (this.two) for (const s of W.env?.fx?.glows ?? []) if (!s._cool && s.c && s.c[2] > s.c[0] * 1.15) { s._cool = true; s.c = [s.c[0] * 0.55, s.c[1] * 0.55, s.c[2] * 0.6]; }   // the bells' cold light stays under Sera's lamp
  }
  release() { this.b = null; this.beams.length = 0; this.stands.length = 0; this.row = null; this.on = false; this.fresh = false; this.atk = null; this.ph = null; this.T.fill(0); this.k4.fill(0); }
  // ───────── the rules' events ─────────
  /** MEND2: a blow on her that takes nothing while her mirrors keep her young: a cold glass ring on her, and every mirror that is still dark lights up at once - the eye goes to where the answer is */
  warded(x, y, z) {
    const fx = this.sc.fx, L = this.sc.sim.lits; if (!fx || !this.on) return; const q = fx.quads, W = this.wardT, t = this.sc.sim.time; if (t - W[0] > 0.3 || t < W[0]) { W[0] = t; for (let j = 0; j < this.beams.length; j++) { const m = L[this.beams[j]]; if (m.lit) continue; const my = (m._gy ?? 0) + 96; q.billboard(K.GLOW, m.x, my, m.z - 16, 78, 0.5, WARD, 0.8, 1.1, 0.05); q.billboard(K.RING, m.x, my, m.z - 18, 58, 0.55, RIPPLE, 0.5, 1.1, 0.03); q.ground(K.GLOW, m.x, (m._gy ?? 0) + 1, m.z - 40, 100, 62, 0, 0.5, WARD, 1, 1, 0, 0, 1, 0, 0, 0.05); } }
    fx.particles.emit(SILVER, x, y - 30, z, 0, 1, 0, 0.5, y - 80);
  }
  event(name, a, b) {
    this.forge.event(name, a, b); if (name === 'stilled') { const L = this.sc.sim.still ?? []; for (let i = 0; i < L.length; i++) if (L[i].id === a.id) this._s('still.free', L[i]); return; }
    if (name === 'stilledHit') { const w = this.sc.whip, L = this.sc.sim.still ?? []; if (w) { w.sw.hitCrack = true; w.trailLive = 0; } this.mute = 0.25; if (this.sc.fx) for (let i = 0; i < L.length; i++) if (L[i].id === a.id) this.sc.fx.particles.emit(DUSTFALL, L[i].x, L[i].y + 64, L[i].z - 14, 0, -1, 0, 0.7, L[i].y); return; }   // no sound at all, the streak ends inside him, a little of the hundred years falls off
    if (name === 'thornHit') { if (a.kind === 'candle' || a.kind === 'mirror') return; this._s('thorn.hit', a); const P = this.sc.sim._pt ?? a, y = a._gy ?? 0, X = this.sc.fx; if (X) { X.particles.emit(THORNS, P.x, y + 50, P.z - 8, 0, 1, 0, 1.2, y); X.particles.emit(PETALS, P.x, y + 56, P.z - 8, 0, 1, 0, 0.5, y); X.particles.emit(RUSTY, P.x, y + 54, P.z - 12, 0, 1, 0, 1, y); } return; }
    if (!this.on) return;
    const fx = this.sc.fx, F = fx ? fx.particles : null, q = fx ? fx.quads : null, e = this.b, T = this.T, y = e ? e._gy ?? e.y : 0;
    if (name === 'mark') this._mark(a, b, F, q);
    else if (name === 'glassIn' || name === 'glassOut') {
      const boss = a === e, gz = (name === 'glassIn' && a.gz ? a.gz : a.z) + 26; if (F) { F.emit(SILVER, a.x, a._gy ?? a.y, a.z + 10, 0, 1, 0, 1, a._gy ?? a.y); if (boss) F.emit(PETALS, a.x, y, a.z, 0, 1, 0, 1, y); q.billboard(K.RING, b ?? a.x, (a._gy ?? a.y) + 84, gz, 74, 0.55, RIPPLE, 0.25, 1.15, 0.02); q.billboard(K.RING, b ?? a.x, (a._gy ?? a.y) + 84, gz, 60, 0.75, RIPPLE, 0.1, 0.95, 0.12); }
      this._s(boss ? (name === 'glassIn' ? 'bride.glassin' : 'bride.glassout') : 'maid.step', a);
    } else if (name === 'refused') { if (F) { F.emit(SILVER, a.x, a._gy ?? a.y, a.z, 0, 1, 0, 1.6, a._gy ?? a.y); q.billboard(K.GLOW, a.x, (a._gy ?? a.y) + 80, a.z + 8, 62, 0.24, SHEEN, 0.7, 1.4, 0.01); fx.light(a.x, (a._gy ?? a.y) + 90, a.z - 30, 360, LIGHT_S, 0.8, 0.5, 0, 0); } this._s('bride.refused', a); }
    else if (name === 'bossAge' && e) { T[9] = 1; if (F) { F.emit(YEARS, e.x, y, e.z, 0, 1, 0, 3, y); fx.light(e.x, y + 90, e.z - 40, 620, LIGHT_A, 1.5, 1.3, 0, 0); q.ground(K.RING, e.x, y + 1, e.z, 190, 160, 0, 1.0, YEAR, 1.25, 0.2, 0, 0, 1, 0, 0, 0.05); } this._s('bride.age', e); }
    else if (name === 'bossClamp' && e) { if (F) { q.billboard(K.RING, e.x, y + 80, e.z - 12, 84, 0.5, ROSE, 1.15, 0.6, 0.02); F.emit(PETALS, e.x, y + 60, e.z, 0, 1, 0, 0.5, y); } this._s('bride.clamp', e); }
    else if (name === 'tie' && e) { T[4] = 1; if (F) { const h = this.sc.sim.hero; F.emit(SPARK, (h.x + e.x) / 2, y + 70, (h.z + e.z) / 2 - 6, 0, 1, 0, 3, y); fx.light((h.x + e.x) / 2, y + 80, (h.z + e.z) / 2, 320, LIGHT_A, 1.5, 0.4, 0, 0); } this._s('bride.tie', e); }
    else if (name === 'pull' && b === 'in' && a === e) { T[4] = 0; if (F) F.emit(PETALS, e.x, y, e.z, 0, 1, 0, 0.8, y); this._s('bride.pull', e); }
    else if (name === 'bossBind') { const h = this._held(); T[3] = 1; if (F) F.emit(THORNS, h.x, h.y, h.z, 0, 1, 0, 2, h.y); this._s('bride.bind', h); }
    else if (name === 'bindBurn') { const h = this._held(); if (F) { F.emit(SMOULDER, h.x, h.y, h.z, 0, 1, 0, 2, h.y); fx.light(h.x, h.y + 60, h.z - 30, 340, LIGHT_A, 1.6, 0.6, 0, 0); } this._s('bride.burn', h); }
    else if (name === 'bossUnbind') { const h = this._held(); if (F) { F.emit(THORNS, h.x, h.y + 40, h.z, 0, 1, 0, 3, h.y); F.emit(PETALS, h.x, h.y + 30, h.z, 0, 1, 0, 1, h.y); } this._s('bride.free', h); }
    else if (name === 'bossDown' && e) { if (F) { F.emit(PETALS, e.x, y + 30, e.z, 0, 1, 0, 2.4, y); F.emit(YEARS, e.x, y, e.z, 0, 1, 0, 4, y); } }
  }
  _mark(m, ph, F, q) {
    const own = m.n >= 0; if (ph === 'print') {
      if (m.n === 0) { this._s('bride.print', m); this.lx = this.b ? this.b.x : m.x; this.lz = this.b ? this.b.z : m.z; }
      if (q && own) {   // two slippers, side by side, on the way she will come
        const dx = m.x - this.lx, dz = m.z - this.lz, l = Math.sqrt(dx * dx + dz * dz) || 1, ux = dx / l, uz = dz / l, yaw = Math.atan2(dz, dx), life = Math.max(0.3, m.wait - m.t) + m.tell; for (let i = 0; i < 4; i++) { const s = i & 1 ? 9 : -9, f = i < 2 ? -58 : -8; q.ground(K.GLOW, m.x + ux * (f + (i & 1) * 16) - uz * s, m.y + 1.4, m.z + uz * (f + (i & 1) * 16) + ux * s, 13, 5.5, yaw, life, PRINT, 1, 1, 0, 0, 1, 0, 0, 0.1); }
        this.lx = m.x; this.lz = m.z;
      }
    } else if (ph === 'burst' && own && m.atk?.coals === true) { this.forge.coalburst(m); this._s('molten_drop', m);   // PIECE 4: Bern's coals: embers and slag, not the bride's petals
    } else if (ph === 'burst' && own) { const R = m.r / 60; if (F) { F.emit(PETALS, m.x, m.y, m.z, 0, 1, 0, m.r > 90 ? 1.2 : 1, m.y); F.emit(THORNS, m.x, m.y, m.z, 0, 1, 0, m.r > 90 ? 0.6 : 1.2, m.y); q.ground(K.RING, m.x, m.y + 1.2, m.z, m.r, m.r, 0, 0.4, ROSE, 0.55, 1.22, 0, 0, 1, 0, 0, 0.01); if (m.n === 0 || R > 1.5) this.sc.fx.light(m.x, m.y + 40, m.z - 10, 260, LIGHT_R, 1.2, 0.3, 0, 0); } this._s('bride.burst', m, 1, 1 - 0.05 * (m.n % 3)); }
  }
  // ───────── tick ─────────
  tick(dt) {
    this.forge.tick(dt); this.hush = this.sc.host?.dir.hush ?? 1;   // STAGE: while anybody speaks the light of the four glasses is held back (stagecam.js)
    if (!this.on || dt <= 0) return; this._met(dt); if (this.Y.t > 0) this._years(dt); const sc = this.sc, S = sc.sim, fx = sc.fx, F = fx ? fx.particles : null, h = S.hero, T = this.T, A = this.acc;
    for (let j = 0; j < this.stands.length; j++) { const o = this.stands[j], dx = h.x - o.x, dz = h.z - o.z, d = Math.sqrt(dx * dx + dz * dz), to = clamp(1 - (d - o.r) / 220, 0.16, 1); o.k += (to - o.k) * Math.min(1, dt * 3); o.row.i = 0.9 * o.k; }
    { const L = S.enemies; for (let i = 0; i < L.length; i++) { const e = L[i]; if ((e.kind === 'mirror_maid' || e.kind === 'ghost_nun') && !this.seen.has(e)) this._see(e); } }   // (one that came later: made once)
    if (this.seen.size > 0) this._people(dt, S, F, fx);
    if (this.beams.length > 0) {
      const L = S.lits, e = this.b, there = e !== null && !e.dead && e.active && !e.hid; let lit = 0; for (let j = 0; j < this.beams.length; j++) { const on = L[this.beams[j]].lit; if (on) lit++; this.k4[j] += ((on ? 1 : 0) - this.k4[j]) * Math.min(1, dt * (on ? 4 : 6)); }
      if (there) { const k = Math.min(1, dt * 6); T[6] += (e.x - T[6]) * k; T[7] = e._gy ?? e.y; T[8] += (e.z - T[8]) * k; }
      const old = lit / this.beams.length; T[5] += ((there ? old : 0) - T[5]) * Math.min(1, dt * 2.2); if (T[9] > 0) T[9] = Math.max(0, T[9] - dt / 1.4);
      const w = this.row; w.x = T[6]; w.y = T[7] + 90; w.z = T[8] + 40; w.i = (0.75 * old + 0.9 * T[9]) * this.hush;
    }
    const e = this.b; if (e === null) return; const br = S.br, y = e._gy ?? e.y;
    // her blows: what begins, what is on its way
    const a = e.atk, ph = a ? e.phase : null; if (a !== this.atk || ph !== this.ph) { this.atk = a; this.ph = ph; T[2] = 0; if (a && ph === 'windup') this._s(a.id === 'drain' ? 'bride.drain' : a.id === 'lash' || a.id === 'step' ? 'bride.lash' : null, e); else if (a && ph === 'strike') { if (a.id === 'lash' || a.id === 'step') { T[1] = 1; this._s('bride.crack', e); if (F) { F.emit(PETALS, e.x + e.dirX * 210, y, e.z + e.dirZ * 210, 0, 1, 0, 0.6, y); } } else if (a.id === 'drain' && F) { F.emit(PETALS, e.x, y, e.z, 0, 1, 0, 2.4, y); fx.quads.ground(K.RING, e.x, y + 1.2, e.z, 170, 150, 0, 0.5, ROSE, 0.3, 1.2, 0, 0, 1, 0, 0, 0.01); fx.light(e.x, y + 80, e.z - 20, 480, LIGHT_R, 1.9, 0.45, 0, 0); } } }
    T[2] += dt; if (T[1] > 0) T[1] = Math.max(0, T[1] - dt / 0.26);
    if (F && a && a.id === 'drain' && ph === 'windup') { A[0] += dt; if (A[0] > 0.05) { A[0] = 0; F.emit(DRINK, e.x, y + 10, e.z, 0, 1, 0, 1, y); } }
    if (F && e.state === 'age') { A[1] += dt; if (A[1] > 0.07) { A[1] = 0; F.emit(YEARS, e.x, y, e.z, 0, 1, 0, 1, y); } }
    if (e.state !== 'tied') T[4] = 0; else if (F) { A[2] += dt; if (A[2] > 0.06) { A[2] = 0; F.emit(SPARK, (h.x + e.x) / 2, y + 68, (h.z + e.z) / 2 - 6, 0, 1, 0, 1, y); } }
    if (br) T[3] += ((br.held === 1 ? br.bindK * 0.75 + 0.25 : 0) - T[3]) * Math.min(1, dt * 5);
    this._whip(e, dt, a, ph, y);
  }
  /** what the whip meets that the rules know nothing of (SOUND_FEEL 21): the glasses of the two halls give a dull ring and do not crack, linen and curtains tear. Asked once in a swing, in its first striking tick */
  _met() {
    const S = this.sc.sim, h = S.hero, mv = h.move; if (this.mute > 0) this.mute -= 1 / 60;
    if (S.temper > 1 && this.sc.whip && this.tem !== this.sc.whip) { this.tem = this.sc.whip; this.sc.whip.glowCol.set(EMBER); }   // the iron that lay a hundred years: an ember line along the lash
    if (!mv || !mv.hit || !(mv.box || mv.arc)) { this.mv = null; return; } if (h.moveT < mv.hit[0]) { this.mv = null; return; } if (this.mv === mv) return; this.mv = mv;
    const M = this.meets, F = this.sc.fx ? this.sc.fx.particles : null; for (let i = 0; i < M.length; i++) { const q = M[i], dx = q.x - h.x, dz = q.z - h.z; if (dx > 420 || dx < -420 || dz > 420 || dz < -420 || !S._inShapeO(h, mv, q)) continue;
      if (q.glass) { this._s('mirror.dull', q); if (F) { this.sc.fx.quads.billboard(K.RING, q.x + (h.x - q.x) * 0.2, q.y + 84, q.z - 8, 46, 0.45, RIPPLE, 0.15, 1.1, 0.01); F.emit(SILVER, q.x, q.y + 40, q.z - 10, 0, 1, 0, 0.3, q.y); } }
      else { this._s('cloth.tear', q); if (F) F.emit(RAGS, q.x + (h.x - q.x) * 0.12, q.y + 74, q.z - 10, h.dirX, 0.3, h.dirZ, 1, q.y); } return; }
  }
  /** the story looks at one thing that was left (storyhost.js camera): the hundred years run over it - suns and moons pass, dust falls, petals come; the thing stands still. shot -> what it is, nearest to him */
  left(shot, secs) {
    const mesh = shot === 'bell_post' || shot === 'years' ? 'roadbell' : shot === 'flame_waited' ? 'glasscase' : null; if (!this.two || mesh === null || !this.sc.fx) return; const h = this.sc.sim.hero, P = this.sc.area?.stage?.parts ?? []; let b = null, d = 600 * 600;   // (nothing of the kind near him: it runs over the place he looks at)
   
    if (mesh === 'glasscase') { for (const o of this.sc.parts?.list ?? []) if (o.c.mesh === mesh) b = o.c; }
    for (const p of P) { if (p.mesh !== mesh) continue; const q = (p.x - h.x) ** 2 + (p.z - h.z) ** 2; if (q < d) { d = q; b = p; } } if (b) this.years(b.x, b.y || (this.sc.sim.w?.ground?.(b.x, b.z) ?? 0), b.z, Math.min(3, secs || 3)); else this.years(h.x, h.y, h.z + 40, 3);
  }
  years(x, y, z, secs = 3) { const Y = this.Y; Y.x = x; Y.y = y; Y.z = z; Y.T = secs; Y.t = secs; Y.a = 0; Y.w = -1; if (!Y.row) Y.row = { x, y: y + 150, z: z - 40, r: 420, c: SUN, i: 0 }; const L = this.sc.W?.lights; if (L && !L.includes(Y.row)) L.push(Y.row); this._s('cross.rush', null, 0.5); }
  _years(dt) {
    const Y = this.Y, F = this.sc.fx ? this.sc.fx.particles : null; Y.t = Math.max(0, Y.t - dt); const k = 1 - Y.t / Y.T, n = k * 6, u = n - Math.floor(n), env = Math.sin(Math.min(1, k * 1.02) * 3.14159); Y.u = u; Y.sun = (Math.floor(n) & 1) === 0; Y.k = Y.t > 0 ? Math.sin(u * 3.14159) * (0.45 + 0.55 * env) : 0;
    { const w = Math.floor(n * 3); if (w !== Y.w && Y.t > 0 && this.sc.fx) { Y.w = w; const m = ((w % 3) + 0.5) / 3; this.sc.fx.light(Y.x - 260 + 520 * m, Y.y + 170, Y.z - 90, 460, Y.sun ? SUN : MOON, (Y.sun ? 1.35 : 1.25) * (0.5 + 0.5 * env), 0.42, 0, 1); } }
    Y.row.c = Y.sun ? SUN : MOON; Y.row.x = Y.x - 330 + 660 * u; Y.row.i = 2.2 * Y.k; Y.a += dt; if (F && Y.a > 0.06) { Y.a = 0; F.emit(YEARS, Y.x, Y.y, Y.z, 0, 1, 0, 0.7, Y.y); if (k > 0.35) F.emit(PETALS, Y.x, Y.y + 20, Y.z, 0, 1, 0, 0.12, Y.y); }
  }
  /** a changing part moves (parts.js): what falls from it. k = its way 0..1, dir 1 = to its end, end = it has arrived */
  part(p, dt, start, end) {
    const fx = this.sc.fx, F = fx ? fx.particles : null, c = p.c, s = c.sound; if (F === null) return; const w = Math.min(420, Math.max(40, p.x1 - p.x0)), y = p.y0, z = c.z - 12;
    if (s === 'thorn') { if (start) fx.light(c.x, y + 70, z - 40, 380, LIGHT_A, 1.2, Math.min(2.4, p.secs), 0.3, 1); p.fx = (p.fx ?? 0) + dt; if (p.fx > 0.09) { p.fx = 0; const x = p.x0 + w * ((this.sc.sim.time * 5.17) % 1); F.emit(SMOULDER, x, y, z, 0, 1, 0, 0.6, y); F.emit(PETALS, x, y + 40, z, 0, 1, 0, 0.22, y); if (p.t < 0.6) F.emit(THORNS, x, y + 30, z, 0, 1, 0, 0.3, y); } if (end) F.emit(CINDER, c.x, y, z, 0, 1, 0, 2, y); return; }
    if (s === 'glass') { if (start || end) F.emit(SILVER, c.x, y + 40, z, 0, 1, 0, 0.8, y); return; }
    if (c.id === 'supper_table') { p.fx = (p.fx ?? 0) + dt; if (p.fx > 0.05) { p.fx = 0; F.emit(CINDER, p.x0 + w * ((this.sc.sim.time * 7.31) % 1), y + 50, z, 0, 1, 0, 0.7, y); } return; }
    if (start || end) for (let i = 0; i < 3; i++) F.emit(DUSTFALL, p.x0 + w * (i + 0.5) / 3, y + (start ? (c.h ?? 150) : 4), z, 0, start ? -1 : 1, 0, end ? 1.2 : 0.8, y);
    if (end && (s === 'door' || s === 'slide')) fx.trauma(0.07, 1, 0, 0);
  }
  /** the maid and the nun: what begins this tick */
  _people(dt, S, F, fx) {
    const Q = this.who; for (let i = 0; i < Q.length; i++) {   // (a list, not the Map: walking a Map makes objects)
      const o = Q[i], e = o.e;
      const a = e.atk, ph = a ? e.phase : null, y = e._gy ?? e.y, top = y + (e.hover ?? 0) + (e.h ?? 110); if ((e.dead || e.state === 'dead')) { if (!o.dead) { o.dead = true; if (e.kind === 'mirror_maid' && F) { F.emit(SHARDS, e.x, y + 70, e.z, 0, 1, 0, 1, y); fx.quads.billboard(K.GLOW, e.x, y + 80, e.z - 6, 34, 0.12, SHEEN, 0.6, 1.5, 0.01); fx.quads.billboard(K.RING, e.x, y + 76, e.z - 8, 70, 0.4, RIPPLE, 0.2, 1.2, 0.01); } } continue; } o.dead = false;
      if (a !== o.a || ph !== o.p) {
        o.a = a; o.p = ph; if (a && ph === 'windup') { if (e.kind === 'mirror_maid') { this._s('maid.flash', e); if (F) fx.quads.billboard(K.GLOW, e.x + e.dirX * 9, top - 12, e.z + e.dirZ * 9 - 10, 15, 0.16, SHEEN, 0.4, 1.5, 0.01); } else if (a.snuff) this._s('veil.breath', S.lits[e.gl] ?? e); }
        else if (a && ph === 'strike' && a.veil) this._s('veil.puff', e);
      }
      if (F && a && a.snuff && ph === 'windup' && e.gl >= 0) { o.t += dt; if (o.t > 0.04) { o.t = 0; const L = S.lits[e.gl], x = e.x, z = e.z, dx = L.x - x, dy = L.y - (top - 14), dz = L.z - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; F.emit(BREATH, x + dx / d * 12, top - 14, z + dz / d * 12, dx / d, dy / d, dz / d, 1, y); } }
      // a hand beats on the glass from inside while the lantern is held to it
      if (e.kind === 'mirror_maid' && e.hid && e.gl >= 0 && this.sc.lights.target === S.lits[e.gl]) { this.T[11] -= dt; if (this.T[11] <= 0) { this.T[11] = 0.42; const L = S.lits[e.gl]; this._s('maid.knock', L); if (F) { const k = (S.time * 7 | 0) & 1 ? 16 : -16; fx.quads.billboard(K.GLOW, L.x + k, (L._gy ?? 0) + 96, L.z + 4, 17, 0.3, SHEEN, 0.7, 1, 0.01); fx.quads.billboard(K.RING, L.x + k, (L._gy ?? 0) + 96, L.z + 4, 40, 0.4, RIPPLE, 0.2, 1, 0.01); } } }
    }
  }
  /** the rope: where it wants to be in this phase, and it follows (fast when it cracks). VERIFY5: at rest, while the hand with the whip is at her cheek (her own gesture), the thorns fade: they hung straight across her face on the page "I am still twenty" */
  _whip(e, dt, a, ph, gy) {
    const T = this.T, A3 = e._a3, p = this.p, n = NIGHT.n; const show = !e.dead && !e.hid && (e.alpha ?? 1) > 0.5 && !(e.kneel > 0); T[0] += ((show ? 1 : 0) - T[0]) * Math.min(1, dt * 9);
    if (A3 && A3.weapon && A3.weaponMatrix(A3.place(e.x, e.y, e.z))) A3.weaponPoint(21, H3); else { H3[0] = e.x + e.dirX * 24; H3[1] = e.y + 84; H3[2] = e.z + e.dirZ * 24; }
    const ux = e.dirX, uz = e.dirZ, sx = -uz, sz = ux, long = a && (a.id === 'lash' || a.id === 'step'), t = this.sc.sim.time, tied = e.state === 'tied'; let k = Math.min(1, dt * 14), w = 0, s = 0, r = 0;
    let out = false;
    if (long && ph === 'windup') { w = clamp(T[2] / (a.windup - 0.09), 0, 1); if (w >= 1) { out = true; s = 0.4 * clamp((T[2] - a.windup + 0.09) / 0.09, 0, 1); k = 1; if (T[1] <= 0) T[1] = 1; } } else if (long && ph === 'strike') { out = true; s = 0.4 + 0.6 * clamp(T[2] / a.strike, 0, 1); k = 1; }   // (it leaves her hand a tenth of a second before the blow counts: in the tick that hurts him the thorns are on him)
    else if (long && ph) { r = clamp(T[2] / Math.max(0.1, a.recover), 0, 1); k = Math.min(1, dt * 22); }
    const hero = this.sc.sim.hero, R = NIGHT.reach;
    for (let i = 0; i <= n; i++) {
      const u = i / n, o = i * 3; let x, y, z;
      if (tied) { x = H3[0] + (hero.x - H3[0]) * u; y = H3[1] + (hero.y + 62 - H3[1]) * u + 2.4 * Math.sin(t * 90 + i); z = H3[2] + (hero.z - H3[2]) * u; k = 1; }
      else if (long && !out && ph === 'windup') { const l = 40 + 130 * w, up = Math.sin(u * 2.6) * 70 * w, c = Math.sin(u * 5 + t * 6) * 12 * u; x = H3[0] - ux * l * u + sx * c; z = H3[2] - uz * l * u + sz * c; y = Math.max(gy + 3, H3[1] + up - (1 - w) * 90 * u - 26 * u * u); }
      else if (out) { const l = R * ease(Math.min(1, s * 2.5)), c = 24 * Math.sin(u * 7 - s * 13) * (1 - s) * u; x = H3[0] + (e.x + ux * l - H3[0]) * u + sx * c; z = H3[2] + (e.z + uz * l - H3[2]) * u + sz * c; y = H3[1] + (gy + 26 - H3[1]) * u + 74 * Math.sin(u * 3.14159) * Math.max(0, 1 - 2.3 * s); }   // (the bow is out of it at 0.4 = the tick that hurts him: it still stood a head over him then)
      else if (long && ph) { const l = R * (1 - 0.75 * r * r), c = 15 * Math.sin(u * 6 + 1) * u * (0.4 + r); x = H3[0] + (e.x + ux * l - H3[0]) * u + sx * c; z = H3[2] + (e.z + uz * l - H3[2]) * u + sz * c; const f = Math.max(0, 1 - u * 5); y = gy + 3 + (H3[1] - gy - 3) * f * f; }
      else { const v = Math.min(1, u / 0.42), d = Math.max(0, u - 0.42) / 0.58, f = 1 - v, a1 = 40 * v * v + 74 * d, c = 5 * Math.sin(v * 5.2 + t * 0.9) * v * f * 3 + 21 * Math.sin(d * 6.6) * (0.5 + 0.5 * d) + 2 * Math.sin(t * 0.8 + d * 4) * d; x = H3[0] - sx * a1 - ux * (c + 40 * d * d); z = H3[2] - sz * a1 - uz * (c + 40 * d * d); y = gy + 4 + (H3[1] - gy - 4) * f * f * (1 + 0.55 * v); }   // MEND 2: a heavy vine: it falls from her hand in one bow, meets the floor lying and trails there in two bends (it fell plumb and broke at a right angle)
      if (!this.fresh || i === 0) { p[o] = x; p[o + 1] = y; p[o + 2] = z; } else { const q = i === 0 ? 1 : k * (1 - 0.35 * u) + (k >= 1 ? 0.35 * u : 0); p[o] += (x - p[o]) * q; p[o + 1] += (y - p[o + 1]) * q; p[o + 2] += (z - p[o + 2]) * q; }
    }
    this.fresh = true;
  }
  // ───────── picture ─────────
  _far(x, z, tx, tz) { const dx = x - tx, dz = z - tz; return dx > 1500 || dx < -1500 || dz < -700 || dz > 2600; }
  _strip(b, g, ax, ay, az, wa, bx, by, bz, wb, col, al, mode, bias) {   // a soft ribbon turned to the camera
    const R = this.sc.camR, U = this.sc.camU, dx = bx - ax, dy = by - ay, dz = bz - az, u = dx * R[0] + dy * R[1] + dz * R[2], v = dx * U[0] + dy * U[1] + dz * U[2], l = Math.sqrt(u * u + v * v) || 1, nx = -v / l, ny = u / l, sx = R[0] * nx + U[0] * ny, sy = R[1] * nx + U[1] * ny, sz = R[2] * nx + U[2] * ny;
    P[0] = ax - sx * wa; P[1] = ay - sy * wa; P[2] = az - sz * wa; P[3] = ax + sx * wa; P[4] = ay + sy * wa; P[5] = az + sz * wa; P[6] = bx + sx * wb; P[7] = by + sy * wb; P[8] = bz + sz * wb; P[9] = bx - sx * wb; P[10] = by - sy * wb; P[11] = bz - sz * wb;
    UV.u0 = g.u0; UV.u1 = g.u1; UV.v0 = UV.v1 = (g.v0 + g.v1) / 2; C[0] = col[0]; C[1] = col[1]; C[2] = col[2]; C[3] = col[3] * al; C[4] = 1; b.quadC(P, UV, C, mode, 0, bias);
  }
  _floor(b, g, ax, ay, az, wa, bx, by, bz, wb, col, al, mode, bias) {   // the same, lying on the floor
    const dx = bx - ax, dz = bz - az, l = Math.sqrt(dx * dx + dz * dz) || 1, sx = -dz / l, sz = dx / l;
    P[0] = ax - sx * wa; P[1] = ay; P[2] = az - sz * wa; P[3] = ax + sx * wa; P[4] = ay; P[5] = az + sz * wa; P[6] = bx + sx * wb; P[7] = by; P[8] = bz + sz * wb; P[9] = bx - sx * wb; P[10] = by; P[11] = bz - sz * wb;
    UV.u0 = g.u0; UV.u1 = g.u1; UV.v0 = UV.v1 = (g.v0 + g.v1) / 2; C[0] = col[0]; C[1] = col[1]; C[2] = col[2]; C[3] = col[3] * al; C[4] = 1; b.quadC(P, UV, C, mode, 0, bias);
  }
  /** on the floor: the beams of her mirrors and her shadow, the warm patch of a stand */
  decals(b, tx, tz) {
    this.forge.decals(b, tx, tz); if (!this.on) return; const g = this.sc.spr.glow, T = this.T, N = NIGHT, L = this.sc.sim.lits;
    for (let j = 0; j < this.stands.length; j++) { const o = this.stands[j]; if (o.k < 0.02 || this._far(o.x, o.z, tx, tz)) continue; const tm = this.sc.sim.time, r = 110 + 50 * o.k + 4 * Math.sin(tm * 6.1 + j), x = o.x + 16 + 9 * o.k * Math.sin(tm * 2.7 + j), z = o.z - 10 + 5 * o.k * Math.sin(tm * 3.6 + j), y = o.y + 0.9; P[0] = x - r; P[1] = y; P[2] = z - r * 0.8; P[3] = x + r; P[4] = y; P[5] = z - r * 0.8; P[6] = x + r; P[7] = y; P[8] = z + r * 0.8; P[9] = x - r; P[10] = y; P[11] = z + r * 0.8; C[0] = N.stand[0]; C[1] = N.stand[1]; C[2] = N.stand[2]; C[3] = 0.42 * o.k; C[4] = 1; b.quadC(P, g, C, 0, 0, 4); }
    if (this.Y.t > 0) { const Y = this.Y, c = Y.sun ? SUN : MOON, x = Y.x - 330 + 660 * Y.u, r = 170; P[0] = x - r; P[1] = Y.y + 1; P[2] = Y.z - 150; P[3] = x + r; P[4] = Y.y + 1; P[5] = Y.z - 150; P[6] = x + r; P[7] = Y.y + 1; P[8] = Y.z + 130; P[9] = x - r; P[10] = Y.y + 1; P[11] = Y.z + 130; C[0] = c[0]; C[1] = c[1]; C[2] = c[2]; C[3] = 0.55 * Y.k; C[4] = 1; b.quadC(P, g, C, 0, 0, 5); }
    if (this.beams.length === 0 || this._far(T[6], T[8], tx, tz)) return;
    const ex = T[6], ey = T[7] + 1, ez = T[8]; let mx = 0, mz = 0, m = 0; for (let j = 0; j < this.beams.length; j++) { const k = this.k4[j]; if (k < 0.01) continue; const q = L[this.beams[j]], f = k * (1 + 1.3 * T[9]) * this.hush; mx += q.x * k; mz += q.z * k; m += k; const x = q.x + (ex - q.x) * 0.5, z = q.z + (ez - q.z) * 0.5, y = (q._gy ?? 0) + 1; this._floor(b, g, q.x, y, q.z - 10, 30, x, ey, z, 46, N.beam, f, 0, 5); this._floor(b, g, x, ey, z, 46, ex, ey, ez, 20, N.beam, f, 0, 5); }
    if (m > 0.01) { const r = 96, k = Math.min(1.4, 0.35 * m) * (1 + T[9]) * this.hush; P[0] = ex - r; P[1] = ey; P[2] = ez - r * 0.85; P[3] = ex + r; P[4] = ey; P[5] = ez - r * 0.85; P[6] = ex + r; P[7] = ey; P[8] = ez + r * 0.85; P[9] = ex - r; P[10] = ey; P[11] = ez + r * 0.85; C[0] = N.beam[0]; C[1] = N.beam[1]; C[2] = N.beam[2]; C[3] = 0.5 * k; C[4] = 1; b.quadC(P, g, C, 0, 0, 5); }   // where they meet
    const e = this.b, s = T[5]; if (m < 0.01 || s < 0.02 || e === null || e.hid) return;
    // the shadow she throws in that light: with every mirror more it stoops a little more
    let dx = ex - mx / m, dz = ez - mz / m; const l = Math.sqrt(dx * dx + dz * dz) || 1; dx /= l; dz /= l; const len = 230 - 50 * s, bend = 96 * s * s, al = Math.min(1, s * 2); let px = e.x, pz = e.z, pw = SHAPE[0][1];
    for (let i = 1; i < SHAPE.length; i++) { const u = SHAPE[i][0], c = bend * Math.pow(Math.max(0, u - 0.4), 1.4), w = SHAPE[i][1] * (1 + 0.25 * s * (u > 0.6 && u < 0.8 ? 1 : 0)) * 1.5, x = e.x + dx * len * u - dz * c, z = e.z + dz * len * u + dx * c; this._floor(b, g, px, ey + 0.3, pz, pw, x, ey + 0.3, z, w, N.shade, al, 1, 6); px = x; pz = z; pw = w; }
  }
  /** in the air: her whip, the thorns round him, the beams, a stand's lamp */
  /** whom her thorns hold: the hunter, also while Sera is the one who is played (PIECE 2, the bind) */
  _held() { const S = this.sc.sim, A = S.duo.away; return A.on ? A : S.hero; }
  glows(b, tx, tz) {
    this.forge.glows(b, tx, tz); if (!this.on) return; const sc = this.sc, g = sc.spr.glow, T = this.T, N = NIGHT, L = sc.sim.lits, R = sc.camR, U = sc.camU, t = sc.sim.time;
    for (let j = 0; j < this.stands.length; j++) { const o = this.stands[j]; if (o.k < 0.02 || this._far(o.x, o.z, tx, tz)) continue; const f = 0.94 + 0.06 * Math.sin(t * 9 + j), H = sc.sim.hero, hx = H.x - o.x - 22, hz = H.z - o.z + 8, dp = hx * sc.cam.fx + hz * sc.cam.fz, sd = Math.abs(hx * R[0] + hz * R[2]), ov = 1 - 0.85 * clamp(1.5 - sd / 60, 0, 1) * clamp((dp + 30) / 30, 0, 1) * clamp((190 - dp) / 60, 0, 1);   /* (who stands close behind it keeps his face: the halo lay over his head and burned it to flat yellow) */ for (let n = 0; n < 2; n++) { const r = (n ? 74 : 20) * (0.7 + 0.3 * o.k) * f, x = o.x + 22, y = o.y + 106, z = o.z - 8; for (let i = 0; i < 4; i++) { const u = i === 0 || i === 3 ? -r : r, v = i < 2 ? -r : r; P[i * 3] = x + R[0] * u + U[0] * v; P[i * 3 + 1] = y + R[1] * u + U[1] * v; P[i * 3 + 2] = z + R[2] * u + U[2] * v; } C[0] = N.stand[0]; C[1] = N.stand[1]; C[2] = N.stand[2]; C[3] = (n ? 0.3 : 0.9) * o.k * ov; C[4] = 0.7; b.quadC(P, g, C, 0, 0, 12); }
      if (o.k > 0.3) for (let n = 0; n < 2; n++) {   // two moths round the glass: the light on the floor stirs with them (the second moving light of the convent)
        const q = t * (2.7 + n * 0.9) + n * 2.4 + j, d = 17 + 9 * Math.sin(t * 1.9 + n * 3 + j), w = 1.5 + 2.6 * Math.abs(Math.sin(t * 24 + n * 2)), x = o.x + 22 + Math.cos(q) * d, y = o.y + 106 + 10 * Math.sin(q * 1.7 + n) + 5 * Math.sin(t * 5.3 + n), z = o.z - 12 + Math.sin(q) * d * 0.5;
        for (let i = 0; i < 4; i++) { const u = i === 0 || i === 3 ? -w : w, v = i < 2 ? -2.6 : 2.6; P[i * 3] = x + R[0] * u + U[0] * v; P[i * 3 + 1] = y + R[1] * u + U[1] * v; P[i * 3 + 2] = z + R[2] * u + U[2] * v; } C[0] = MOTH[0]; C[1] = MOTH[1]; C[2] = MOTH[2]; C[3] = MOTH[3] * o.k; C[4] = 1; b.quadC(P, g, C, 0, 0, 13);
      }
    }
    if (sc.glass.held !== true && this.beams.length > 0 && !this._far(T[6], T[8], tx, tz)) for (let j = 0; j < this.beams.length; j++) { const k = this.k4[j]; if (k < 0.01) continue; const q = L[this.beams[j]]; this._strip(b, g, q.x, (q._gy ?? 0) + 98, q.z - 14, 40, T[6], T[7] + 4, T[8], 17, N.beamAir, this.hush * k * (0.9 + 0.1 * Math.sin(t * 2.3 + j) + 1.6 * T[9]), 0, 6); }
    const h = this._held(); if (T[3] > 0.02) for (let c = 0; c < 3; c++) {   // three hoops of thorn, drawn tight; they open as they burn
      const n = 12, k = T[3], y = h.y + 26 + c * 24, r = (26 - c * 3) * (1 + 0.5 * (1 - k)); let px = 0, py = 0, pz = 0; for (let i = 0; i <= n; i++) { const an = i / n * 6.2832 + c * 1.1, x = h.x + Math.cos(an) * r, z = h.z + Math.sin(an) * r * 0.8 - 2, yy = y + 6 * Math.sin(an * 2 + c); if (i > 0) { this._strip(b, g, px, py, pz, 5, x, yy, z, 5, N.whip, k, 1, 9); this._strip(b, g, px, py, pz, 2, x, yy, z, 2, N.whipEdge, k * 0.45, 0, 10); this._strip(b, g, x, yy, z, 2.2, x + Math.cos(an + 0.5) * 9, yy + 5, z + Math.sin(an + 0.5) * 9, 0.3, N.thorn, k, 1, 10); } px = x; py = yy; pz = z; }
    }
    const e = this.b; if (e === null || T[0] < 0.03 || !this.fresh || this._far(e.x, e.z, tx, tz)) return;
    const gi = this.gi ??= { u0: g.u0 + (g.u1 - g.u0) * 0.4, u1: g.u0 + (g.u1 - g.u0) * 0.6, v0: g.v0, v1: g.v1 };   // the middle of the soft light only: a band with an edge
    const p = this.p, n = N.n, al = T[0] * (e.alpha ?? 1), tied = e.state === 'tied', lit = tied || (e.atk && (e.atk.id === 'lash' || e.atk.id === 'step')) ? 1 : 0.34;
    for (let i = 0; i < n; i++) {
      const o = i * 3, q = o + 3, w0 = N.whipW * (1 - 0.62 * i / n) * Math.min(1, 0.42 + i * 0.11), w1 = N.whipW * (1 - 0.62 * (i + 1) / n) * Math.min(1, 0.53 + i * 0.11);
      if (T[1] > 0.01) this._strip(b, g, p[o], p[o + 1], p[o + 2], 16 * (1 - (i / n) ** 4), p[q], p[q + 1], p[q + 2], 16 * (1 - ((i + 1) / n) ** 4), N.crack, T[1] * T[1] * al * (0.3 + 0.7 * i / n), 0, 8);
      const H = tied && i >= n / 2, m = (i + 1) * 3, up = 0.16 * w0, u2 = 0.16 * w1;   // MEND 2: a dark vine in a deep red glow, lit along its upper side only; thorns to both sides, long and short
      if (!H) this._strip(b, g, p[o], p[o + 1], p[o + 2], w0 * 1.9, p[m], p[m + 1], p[m + 2], w1 * 1.9, N.whipGlow, al * (0.35 + 0.65 * lit), 0, 8);
      for (let j = H ? 1 : 0; j < 2; j++) this._strip(b, H ? g : gi, p[o], p[o + 1], p[o + 2], w0 * (H ? 1.5 : 0.39), p[m], p[m + 1], p[m + 2], w1 * (H ? 1.5 : 0.39), H ? N.his : N.whip, al, H ? 0 : 1, 9);
      this._strip(b, g, p[o] + U[0] * up, p[o + 1] + U[1] * up, p[o + 2] + U[2] * up, w0 * 0.3, p[m] + U[0] * u2, p[m + 1] + U[1] * u2, p[m + 2] + U[2] * u2, w1 * 0.3, N.whipEdge, al * lit, 0, 10);
      if (i > 0) { const dx = p[m] - p[o], dy = p[m + 1] - p[o + 1], dz = p[m + 2] - p[o + 2], a = dx * R[0] + dy * R[1] + dz * R[2], c = dx * U[0] + dy * U[1] + dz * U[2], l = Math.sqrt(a * a + c * c) || 1, s = (i & 1 ? 1 : -1) * (i % 3 ? 6 : 9) * (1 - 0.4 * i / n), na = -c / l * s + a / l * 3, nc = a / l * s + c / l * 3; this._strip(b, gi, p[o], p[o + 1], p[o + 2], 1.7, p[o] + R[0] * na + U[0] * nc, p[o + 1] + R[1] * na + U[1] * nc, p[o + 2] + R[2] * na + U[2] * nc, 0.3, N.thorn, al, 1, 10); }
    }
  }
}
