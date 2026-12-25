// v2g magic — enemy shots as 3D effects driven by the rules (the Sim owns the shot; the effect follows it).
// Per shot: a camera-facing ribbon tail, a glow core, a moving point light and drip particles; a burst on impact.
// Handles live on the shot object as numbers (_rb, _bb, _lt, _lp) so nothing is allocated per frame.
import { E, RB, Q } from '../fx/engine.js';
import { SPR, DECAL } from '../fx/sprites.js';
import { PRESET_IDS, KNELL_T, KNELL_LEN, shotRing } from '../fx/presets.js';
import { hurtFlash } from '../fx/feel.js';
import { feel } from '../feel/index.js';
import { TUNE } from '../play/index.js';

const EL = {
  shadow: {
    trail: RB({ mode: 1, life: 0.3, width: 26, col: [1.5, 0.5, 2.8, 0.9] }), glow: [1.1, 0.42, 2.0, 0.85], core: [2.2, 1.7, 2.6, 1], light: [0.75, 0.35, 1.5], sound: 'blood',
    drip: E({ sprite: SPR.EMBER, shape: 1, speed: [10, 70], vy: [-20, 40], drag: 1.5, life: [0.25, 0.5], size: [5, 10], c0: [1.9, 0.9, 3.2, 1], c1: [0.6, 0.1, 1.4, 0] }),
    burst: E({ sprite: SPR.STREAK, stretch: 2, n: 14, shape: 1, speed: [160, 460], vy: [40, 240], grav: 700, drag: 1.6, life: [0.22, 0.5], size: [7, 13], c0: [2.4, 1.3, 3.4, 1], c1: [0.8, 0.1, 1.6, 0] }),
    mist: E({ sprite: SPR.SMOKE, add: 0, n: 5, shape: 1, speed: [30, 120], vy: [10, 70], drag: 2.4, life: [0.5, 0.9], size: [46, 74], grow: 1.8, c0: [0.16, 0.05, 0.24, 0.5], c1: [0.2, 0.05, 0.3, 0], fadeIn: 0.1 }),
    ring: [1.4, 0.8, 2.6, 0.9],
  },
  blood: {
    trail: RB({ mode: 1, life: 0.3, width: 24, col: [1.6, 0.06, 0.12, 0.9] }), glow: [1.6, 0.12, 0.16, 0.8], core: [2.4, 0.9, 0.8, 1], light: [1.4, 0.15, 0.15], sound: 'blood',
    drip: E({ sprite: SPR.DROP, stretch: 1.2, add: 0, shape: 1, speed: [20, 85], grav: 700, life: [0.3, 0.52], size: [8, 13], c0: [0.8, 0.04, 0.09, 1], c1: [0.36, 0, 0.03, 0.7], floor: 1 }),
    burst: E({ sprite: SPR.DROP, stretch: 1.6, add: 0, n: 16, shape: 1, speed: [180, 480], vy: [80, 280], grav: 1300, drag: 0.6, life: [0.5, 0.9], size: [9, 17], c0: [0.9, 0.05, 0.1, 1], c1: [0.4, 0, 0.04, 0.8], floor: 1 }),
    mist: E({ sprite: SPR.SMOKE, add: 0, n: 5, shape: 1, speed: [40, 140], vy: [10, 75], drag: 2.4, life: [0.6, 1.0], size: [50, 80], grow: 1.8, c0: [0.13, 0.02, 0.11, 0.5], c1: [0.2, 0.03, 0.22, 0], fadeIn: 0.1 }),
    ring: [2.2, 0.25, 0.2, 0.9],
  },
  fire: {
    trail: RB({ mode: 1, life: 0.2, width: 30, col: [2.6, 1, 0.2, 0.9] }), glow: [2.2, 0.9, 0.2, 0.85], core: [3, 2.2, 1.2, 1], light: [1.6, 0.7, 0.2], sound: 'fire',
    drip: E({ sprite: SPR.EMBER, shape: 1, speed: [20, 120], vy: [20, 120], grav: 300, drag: 1.2, life: [0.3, 0.6], size: [5, 9], c0: [3.4, 1.7, 0.4, 1], c1: [1.8, 0.3, 0.05, 0] }),
    burst: E({ sprite: SPR.EMBER, n: 16, shape: 1, speed: [150, 440], vy: [100, 320], grav: 600, drag: 1.2, life: [0.4, 0.9], size: [5, 9], c0: [3.4, 1.7, 0.4, 1], c1: [1.8, 0.3, 0.05, 0], floor: 2 }),
    mist: E({ sprite: SPR.SMOKE, add: 0, n: 5, shape: 1, speed: [40, 140], vy: [30, 110], drag: 2.2, life: [0.5, 0.9], size: [50, 80], grow: 1.8, c0: [0.12, 0.1, 0.1, 0.5], c1: [0.2, 0.18, 0.18, 0], fadeIn: 0.1 }),
    ring: [2.2, 1.6, 0.5, 0.9],
  },
  ice: {
    trail: RB({ mode: 1, life: 0.18, width: 16, col: [1, 1.9, 2.8, 0.9] }), glow: [0.6, 1.5, 2.2, 0.85], core: [2.2, 2.8, 3.2, 1], light: [0.4, 0.9, 1.6], sound: 'ice',
    drip: E({ sprite: SPR.SNOW, shape: 1, speed: [10, 70], vy: [-30, 30], drag: 1.5, life: [0.3, 0.6], size: [5, 9], c0: [1.6, 2.4, 3, 1], c1: [0.6, 1.2, 2, 0] }),
    burst: E({ sprite: SPR.SHARD, n: 14, shape: 1, speed: [160, 420], vy: [60, 260], grav: 1100, drag: 0.8, life: [0.35, 0.7], size: [7, 13], c0: [1.8, 2.6, 3.2, 1], c1: [0.7, 1.3, 2.2, 0], floor: 1 }),
    mist: E({ sprite: SPR.SMOKE, add: 0, n: 5, shape: 1, speed: [30, 120], vy: [10, 60], drag: 2.4, life: [0.5, 0.9], size: [46, 74], grow: 1.8, c0: [0.5, 0.62, 0.75, 0.35], c1: [0.6, 0.7, 0.85, 0], fadeIn: 0.1 }),
    ring: [0.6, 1.6, 2.2, 0.9],
  },
};
EL.holy = EL.fire; EL.lightning = EL.ice;
/** MEND3: a shot he has turned: no longer the mage's red. A broad streak of white, gold and blue from him to the one who shot it, and it bursts there; also what is left of a shot he cut or stopped (no drop of blood after a success) */
const TURNED = {
  trail: RB({ mode: 1, life: 0.42, width: 36, col: [1.5, 2.1, 3.0, 1] }), glow: [0.55, 0.85, 1.25, 0.6], core: [3.4, 3.0, 2.0, 1], light: [0.9, 1.1, 1.5], sound: 'ice',
  drip: E({ sprite: SPR.STREAK, stretch: 2, shape: 1, speed: [40, 170], grav: 420, drag: 1.4, life: [0.2, 0.42], size: [6, 11], c0: [3.2, 2.5, 1.0, 1], c1: [0.8, 1.2, 2.4, 0] }),
  burst: E({ sprite: SPR.STREAK, stretch: 2.6, n: 18, shape: 1, speed: [240, 640], vy: [30, 260], grav: 700, drag: 1.7, life: [0.22, 0.48], size: [9, 15], grow: 0.5, c0: [3.2, 2.7, 1.5, 1], c1: [0.5, 1.2, 2.6, 0], floor: 2 }),
  mist: E({ sprite: SPR.SMOKE, add: 0, n: 3, shape: 1, speed: [30, 100], vy: [10, 60], drag: 2.4, life: [0.35, 0.6], size: [36, 58], grow: 1.7, c0: [0.42, 0.52, 0.7, 0.3], c1: [0.5, 0.6, 0.8, 0], fadeIn: 0.1 }),
  ring: [1.1, 1.3, 1.6, 0.7],
};
const HP = new Float64Array(3);   // where the hero stands (Magic.tick)
export const elementOf = (s, kindEl) => EL[s.element ?? kindEl ?? 'shadow'] ?? EL.shadow;

/** start following a new shot */
export function shotAttach(fx, s, el) {
  fx.source(5);   // FX3: a shot's pictures count as "shots" in fx.measureView (set back at the end of each of these functions)
  s._rb = fx.ribbons.start(el.trail);
  s._bb = fx.quads.billboard(Q.GLOW, s.x, s.y, s.z, 36, 30, el.glow, 1, 1, 0.05);
  s._bc = fx.quads.billboard(Q.GLOW, s.x, s.y, s.z, 15, 30, el.core, 1, 1, 0.05);
  fx.source(0);
  s._lt = fx.lights.add(s.x, s.y, s.z, 230, el.light, 1.1, 30, 0.2, 1);   // (FX3: straight into the light list - fx.light also laid a pool of light on the floor where the shot was BORN, which stayed there for the light's 30 s: every bolt left a red glow at the mage's feet)
}
/** every tick while the shot lives (x, y, z = its position this tick; gy = ground height below it; dt = effect dt) */
export function shotMove(fx, s, el, gy, dt) {
  if (s.friendly === true) { if (s._trn !== 1) { s._trn = 1; shotDetach(fx, s); shotAttach(fx, s, TURNED); fx.quads.kill(s._bb); fx.quads.kill(s._bc); fx.source(5); s._bb = fx.quads.billboard(Q.GLOW, s.x, s.y, s.z, 42, 30, TURNED.glow, 1, 1, 0); s._bc = fx.quads.billboard(Q.GLOW, s.x, s.y, s.z, 18, 30, TURNED.core, 1, 1, 0); fx.source(0); } el = TURNED; }
  if (s._rb >= 0) fx.ribbons.push(s._rb, s.x, s.y, s.z, 0, 0, 0);
  if (s._bb >= 0 && fx.quads._ok(s._bb) >= 0) fx.quads.soft(s._bb, gy); fx.quads.move(s._bb, s.x, s.y, s.z); fx.quads.move(s._bc, s.x, s.y, s.z); fx.lights.move(s._lt, s.x, s.y, s.z);
  { const ax = s.x - HP[0], az = s.z - HP[2]; if (s.friendly !== true && ax * ax + az * az < 24000) return; }   // MEND3: a bolt lets nothing fall in the last step before him: red drops at his feet read as a wound, struck or not
  fx.particles.tag = 5; fx.particles.emit(el.drip, s.x, s.y, s.z, 0, 1, 0, 40 * dt, gy); fx.particles.tag = 0;
}
/** stop following (the shot is gone) */
export function shotDetach(fx, s) {
  if (s._rb >= 0) fx.ribbons.end(s._rb);
  fx.quads.kill(s._bb); fx.quads.kill(s._bc); fx.lights.kill(s._lt);
  s._rb = s._bb = s._bc = s._lt = -1;
}
/** FX (2026-12-22): the element of the shot that has just ended at (x, y, z) - the rules' spark hook says where, not which. (Before, every bolt burst in the violet of 'shadow': the mage's red bolt too.) */
export function shotElement(sim, x, y, z) {
  const S = sim.shots; for (let i = 0; i < S.length; i++) { const s = S[i]; if (s.dead && Math.abs(s.x - x) < 1 && Math.abs(s.y - y) < 1 && Math.abs(s.z - z) < 1) { const h = sim.hero, ax = x - h.x, az = z - h.z; return s.friendly === true || (ax * ax + az * az < 19000 && !(h.hurtT > 0) && !h.dead) ? TURNED : elementOf(s, null); } }
  return EL.shadow;
}
/** burst where a shot hit something (or was cut). Its glow and ring stand BEHIND who was struck (FX.md 17.8), the pieces fly at the contact point */
export function shotImpact(fx, el, x, y, z, gy) {
  const P = fx.particles, F = fx.cam.fwd, B = y + F[1] * 46 < gy + 12 ? Math.max(0, (y - gy - 12) / Math.max(0.01, -F[1])) : 46, bx = x + F[0] * B, by = y + F[1] * B, bz = z + F[2] * B; fx.source(5);   // MEND2: behind him along the line of sight, as the light of a blow (fx/presets.js back())
    const own = shotRing(fx, bx, by, bz, el === TURNED ? 60 : 50, 0.2, el.ring, gy); P.emit(el.burst, x, y, z, 0, 1, 0, own ? 1 : 0.5, gy); if (own && el !== TURNED) P.emit(el.mist, x, y, z, 0, 1, 0, 1, gy);   // (a deflected bolt: only the deflect's own cold ring)
  fx.quads.soft(fx.quads.billboard(Q.GLOW, bx, by, bz, el === TURNED ? 52 : own ? 48 : 32, el === TURNED ? 0.16 : 0.14, el.glow, 1, 1.35, 0), gy);
  fx.light(x, y, z, own && el !== TURNED ? 180 : 120, el.light, own ? 0.8 : 0.4, 0.2, 0, 0); fx.source(0);   // MEND2: the red of a bolt covered the floor two bodies round him (a ring on the floor and a light of 330): a warning on the ground could not be seen in it
}

// ───────────────────────── MAGIC (2026-11-29): the scene's side of the chapter's magic — docs/v2/FX.md 16 ─────────────────────────
// The rules ask for an effect by name (hooks.fx); the pictures are presets of the effect engine (src/v2/fx/presets.js 'bell.*', 'sera.*', 'queen.*').
// This class is what only the scene knows: which ghosts an echo has found and when its ring reaches each of them, the mark a revealed or held ghost wears
// for as long as the rules keep it so, where Sera's lantern is, which lamps a toll flares, the standing lights of hung knells. Nothing is allocated per tick.
const NOTHING = Object.freeze({}), RIM_SILVER = [0.85, 1.0, 1.4], RIM_AMBER = [1.5, 0.85, 0.3], MARK_S = [1.3, 1.6, 2.2, 0.85], MARK_A = [2.3, 1.35, 0.4, 0.9], FLARE = [1.6, 1.15, 0.45, 0.7], hyp2 = (a, b) => Math.sqrt(a * a + b * b);
// FX3 (2026-11-29, docs/v2/FX.md 17): the cast seen at the mage's staff - the crystal is this far along the staff (cast.js GRIPS.w_crystal_staff: its tip is at 100), the motes that are
// drawn into the ring; each kind's own death; a ghost seen arriving; the bell posts' beam and beat. Handles and states live on the enemy as small numbers (_cs, _c0, _c1, _c2, _cl, _g3).
const PLATE_SPARK = E({ sprite: SPR.STREAK, stretch: 2.8, n: 16, spread: 0.85, speed: [260, 720], grav: 900, drag: 1.7, life: [0.2, 0.5], size: [8, 14], grow: 0.5, c0: [3.6, 2.9, 1.7, 1], c1: [2.2, 0.8, 0.15, 0], floor: 2 }), PLATE_GLOW = [2.4, 2.1, 1.6, 0.9], PLATE_RING = [2.2, 2.0, 1.7, 0.95], PLATE_L = [1.5, 1.2, 0.8];
const STAFF_CM = 93, POOL = [1, 1, 1, 0.34], CAST_MOTE = E({ sprite: SPR.CORE, n: 2, shape: 4, rad: 44, life: [0.22, 0.36], size: [3, 5.5], c0: [2.8, 0.5, 0.45, 0.95], c1: [1.6, 0.1, 0.15, 0.2], fadeIn: 0.1, min: 1 });
/** what a ghost that was ever marked carries (enemy._mk): rim = [r, g, b, strength] the scene draws its outline with, then [4] how marked it is (0 = not) and [5] the flash of being found
 *  (every number that changes per tick lives in the typed array: a number stored in a plain field can be a new boxed number each time) · q = the ring at its feet */
const newMark = () => ({ rim: new Float32Array(6), q: -1, amber: false, end: false, wait: false });
export class Magic {
  constructor(sc) {
    this.sc = sc; this.era = '';
    this.pend = []; for (let i = 0; i < 8; i++) this.pend.push({ on: false, e: null, n: 0 }); this.pendAt = new Float64Array(8);
    this.driftT = 0.5; this.driftT = 0; this.auraT = 0.5;
    this.lant = { on: false, L: null, loop: 0, ended: false };
    this.kn = { on: false, t: 0.5, x: 0.5, z: 0.5 }; this.lampSeen = new Uint8Array(0);
    this.posts = new Int32Array([-1, -1, -1, -1]); this.postR = new Int32Array([-1, -1, -1, -1]); this.postLv = -1; this.postArea = ''; this.postBits = 0; this.postSeen = false;
    this.stats = { echoes: 0, found: 0, flares: 0, casts: 0, deaths: 0, arrivals: 0 };
    // FX3: the staff point of a casting mage · the clock of its motes · where the lights of the hung bell posts stand (x, y, z each) · the clocks of their beam and of the beat along them
    this.hh = new Float64Array([0, 9]);   // the hero's white of a blow: h.flash a tick ago, how long ago he was struck (_heroHit)
    this._p3 = new Float32Array(3); this.castT = 0.5; this.castT = 0; this.postAt = new Float32Array(12); this.beamT = 0.5; this.beamT = 0; this.beatT = 0.5; this.beatT = 0; this.beatN = -1;
  }
  play(name, x, y, z, dx, dz, pow, tx, ty, tz) { const fx = this.sc.fx, id = PRESET_IDS[name]; if (fx && id !== undefined) { try { fx.playAt(id, x, y, z, dx, dz, pow, tx ?? x, ty ?? y, tz ?? z); } catch { /* effect */ } } }
  /** the rules' own toll of a long ring is kept back when another toll is the answer of this very tick: the crossing's (it tolls when the other night has answered - or stays dull) or the knell's first */
  tollHeld() { const sc = this.sc, h = sc.sim?.hero; return (sc.cx.on && sc.cx.phase === 'gather') || (!!h && h.knellId != null); }
  /** an effect the rules ask for by name. -> true when it was played here (the scene plays every other name as it is) */
  fx(name, x, y, z, dx, dz, pow, tx, ty, tz) {
    const sc = this.sc, sim = sc.sim;
    if (name === 'bell.echo') { this.echo(x, y, z, dx, dz); return true; }
    if (name === 'bell.echo.none' && sim.kit.id === 'bran') { this.play('bran.bell', x, y, z, dx, dz, pow * TUNE.echoR / 300); return true; }   // PIECE 4: his ring is bronze and strikes
    if (name === 'bell.long') { if (!sc.cx.on && !sc.cx.shutNow() && sim.hero.knellId == null) this.play(name, x, y, z, dx, dz, 1); return true; }   // (a crossing draws its own ring, a refusal has none, a knell is the answer itself)
    if (name === 'bell.knell') {
      let boss = false; const E = sim.enemies; for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.knelled && Math.abs(e.x - tx) < 2 && Math.abs(e.z - tz) < 2) { boss = !!e.def.boss; if (e.kind === 'elsebeth' && sc.host) { const h = sim.hero; sc.host.dir.lastPlace(e); tx = e.x; tz = e.z; x = h.x; y = h.y; z = h.z; break; } } }
      this.play(name, x, y, z, dx, dz, boss ? 1 : 0.5, tx, ty, tz);
      if (boss) { const K = this.kn, G = sc.W.env?.fx?.glows ?? null; K.on = true; K.t = 0; K.x = tx; K.z = tz; if (G && this.lampSeen.length !== G.length) this.lampSeen = new Uint8Array(G.length); else this.lampSeen.fill(0); }   // (the array is made when an area has another number of lamps: once per area, never per tick)
      return true;
    }
    if (name === 'sera.lantern') { this.lantern(x, y, z, dx, dz); return true; }
    if (name === 'holy.wave' || name === 'ice.nova') {   // the queen's attacks ask for these by the rules' data: her voice is drawn as her own
      const E = sim.enemies;
      for (let i = 0; i < E.length; i++) {
        const e = E[i], A = e.atk; if (!e.def.boss || e.dead || !A || A.fx !== name || Math.abs(e.x - x) > 2 || Math.abs(e.z - z) > 2) continue;
        if (A.arc) { this.play('queen.sweep', x, y, z, dx, dz, A.arc.r / 205); return true; }
        if (A.radius) { this.play('queen.scream', x, y, z, dx, dz, A.radius.r / 235); return true; }
      }
    }
    return false;
  }
  /** THE ECHO: the ring, and every hidden thing it will reach - each is struck visible on the tick the ring is there (the first three ping) */
  echo(x, y, z, dx, dz) {
    const sc = this.sc, fx = sc.fx, E = sc.sim.enemies, r = TUNE.echoR; let n = 0;
    if (fx) for (let i = 0; i < E.length; i++) {
      const e = E[i]; if (e.dead || e.state === 'dead' || e.def.fade == null) continue;
      const d = hyp2(e.x - x, e.z - z); if (d >= r) continue;
      n++;   // (MAGICFIX: every ghost in reach gets its beat on the tick the ring is there - eight at most at once, the pool below; only the ping SOUND stays capped at three, in the preset)
      for (let j = 0; j < this.pend.length; j++) { const p = this.pend[j]; if (p.on) continue; p.on = true; p.e = e; p.n = n; this.pendAt[j] = fx.fr[0] + (TUNE.bellHit ? d / TUNE.bellV : 0.35 * (1 - Math.sqrt(1 - d / r)));   // (ULT: the ring that strikes runs at an even speed)
      (e._mk ?? (e._mk = newMark())).wait = true; break; }
    }
    this.stats.echoes++; this.stats.found += n;
    if (TUNE.bellHit) sc.ult.bell(x, y, z, dx, dz); else this.play('bell.echo', x, y, z, dx, dz, (n ? 1 : -1) * r / 260);   // ULT: the ring of the bell is a blow (ultshow.js)
  }
  /** SERA'S LANTERN: the light the rules have just put down (sim.lights) swells from her lantern - or, when she is not in this hall, from above the spot */
  lantern(x, y, z, dx, dz) {
    const sc = this.sc, sim = sc.sim, Ls = sim.lights, L = Ls.length ? Ls[Ls.length - 1] : null, p = sc.people.byId ? sc.people.byId('sera') : null, T = this.lant;
    let sx = x, sy = y + 250, sz = z;
    if (p && p.on && hyp2(p.x - x, p.z - z) < 1200) { sx = p.x; sy = (p.y ?? y) + 96; sz = p.z; } const lp = sc.duo.lamp(); if (lp !== null) { sx = lp[0]; sy = lp[1]; sz = lp[2]; }   // (she herself is played: from the glass of her staff)
    this.play('sera.lantern', x, y, z, dx, dz, (L ? L.r : TUNE.callR) / 190, sx, sy, sz);
    if (T.loop) { try { feel.loopStop(T.loop, 0.1); } catch { /* no audio */ } T.loop = 0; }
    T.on = !!L; T.L = L; T.ended = false;
    if (L) { try { T.loop = feel.has('loop.lantern') ? feel.loopStart('loop.lantern', L, 1) : 0; } catch { T.loop = 0; } }
  }
  /** MEND3: a blow on the grave keeper's front plate stops there: white-hot sparks spring back at the striker, a short ring and a gleam stand ON the plate, before his body. Bran stands breast to breast with him (his hammer, his shield): the gleam stood on Bran himself as a white ball for the whole stop of the blow, so for him there is only a small ring */
  plate(e, x, y, z, dx, dz) {
    const fx = this.sc.fx; if (!fx) return; const gy = e.gy ?? e.y, F = fx.cam.fwd, r = (e.r ?? 20) + 8, px = x - dx * r - F[0] * 22, py = y - F[1] * 22, pz = z - dz * r - F[2] * 22;
    fx.source(1); fx.particles.emit(PLATE_SPARK, px, py, pz, -dx, 0.45, -dz, 1, gy); const near = this.sc.sim?.kit?.id === 'bran'; if (!near) fx.quads.billboard(Q.GLOW, px, py, pz, 34, 0.12, PLATE_GLOW, 0.7, 1.3, 0); fx.quads.billboard(Q.RING, px, py, pz, near ? 26 : 40, 0.2, PLATE_RING, 0.25, 1, 0.01); fx.light(px, py, pz, 170, PLATE_L, 0.9, 0.12, 0, 0); fx.source(0);
  }
  /**
   * PIECE 4 - pictures asked for by name (docs/v2/FX.md 20): name = 'fog' | 'thaw' | 'gust' | 'relief' | 'clasp' | 'handover' | 'wall' | 'hold' | 'letGo' | 'forge_out', o = one plain object { x, y, z, id, n, k } that the caller keeps and
   * fills again. Everything the rules announce by an event (relief, clasp, the captain's wall, the gust) is drawn already: call only what the rules do not say. A name nobody draws does nothing. -> true when it was drawn
   */
  p4(name, o = NOTHING) { try { return this.sc.night.forge.p4(name, o) !== false; } catch { return false; } }
  /** events of the rules the pictures answer */
  event(name, a, b) {
    if ((name === 'kneel' && b === 'down') || name === 'silence') { if (a && a.def && a.def.boss && a.kind !== 'gareth') this.play('queen.shatter', a.x, a.gy ?? a.y, a.z, a.dirX ?? 1, a.dirZ ?? 0, 1); }   // her song is broken: the rings she has in the air shatter (PIECE 4: the captain has no song: his kneel is dust and embers, forgefx.js)
  }
  /** FX3 - where a caster's staff crystal is in THIS tick -> this._p3. (Enemies are placed only when they are drawn - index.js _chars - so the effect places the actor itself, as _sync
   *  does for the hero's whip hand: place() and weaponMatrix() only write the actor's own matrices, which the draw writes again.) Off screen or without a staff: where the rules let the shot go. */
  _staff(e) {
    const a = e._a3, P = this._p3;
    if (a && a.weapon && a.vis && a.weaponMatrix(a.place(e.x, e.y, e.z))) return a.weaponPoint(STAFF_CM, P);
    P[0] = e.x + (e.dirX ?? 0) * 22; P[1] = e.y + (e.h ?? 110) * 0.66; P[2] = e.z + (e.dirZ ?? 0) * 22; return P;
  }
  /** FX3 - THE MAGE'S CAST IS SEEN AT HIS STAFF: for the whole wind-up of a shot a ring of script turns at the crystal and grows with it (world radius 10 -> 32), motes are drawn in, the
   *  crystal glows and a light of the shot's colour lies on his ribs and skull; at the release it snaps shut into the bolt ('mage.cast'); when the bell's echo silences him or a blow
   *  breaks the cast it shatters ('mage.cast.break'); when he dies in the middle of it nothing is left behind. The queen's shots are not his (she has no staff). */
  _casts(fdt) {
    const sc = this.sc, fx = sc.fx, E = sc.sim.enemies, Qd = fx.quads, mote = fx.tier !== 'low' && (this.castT -= fdt) <= 0; if (mote) this.castT = 0.09;
    fx.source(4);   // (what this loop lays by hand counts as magic in fx.measureView; play() below sets the preset's own and leaves 0, so it is set again after each)
    for (let i = 0; i < E.length; i++) {
      const e = E[i], A = e.atk, casting = sc.sim.U?.freeze !== true /* ULT: under the held night the circle is put out; it is laid again with the time that is left when the night breathes on */ && A != null && A.shot != null && A.kind === 'cast' && e.state === 'attack' && e.phase === 'windup' && !e.dead && !e.def.boss;
      if (e._cs !== 1) {
        if (!casting) continue;
        const P = this._staff(e), el = elementOf(A.shot, e.def.element), T = Math.max(0.15, A.windup * (1 - Math.min(1, Math.max(0, e.tele)))), L = T / 0.7;   // (a quad fades over the last 28 % of its life: the release comes before that)
        e._c0 = Qd.ground(Q.RUNE, P[0], P[1], P[2], 32, 32, 0, L, el.ring, 0.3, 1.08, 0, el === EL.blood || el === EL.shadow ? DECAL.BLOOD : DECAL.HOLY, 1, 3.4, 0, 0.1);
        e._c1 = Qd.billboard(Q.GLOW, P[0], P[1], P[2], 24, L, el.glow, 0.35, 1.2, 0.1);
        e._cl = fx.lights.add(P[0], P[1], P[2], 180, el.light, 1.15, T + 0.5, 0.25, 1);
        POOL[0] = el.light[0]; POOL[1] = el.light[1]; POOL[2] = el.light[2]; e._c2 = Qd.ground(Q.GLOW, e.x, e.gy ?? e.y, e.z, 96, 96, 0, L, POOL, 0.5, 1.05, 0, 0, 1, 0, 0, 0.12);   // the light's pool on the floor under him (the world's stone does not read the light list)
        e._cs = 1; this.stats.casts++; continue;
      }
      const P = this._staff(e);
      if (casting) { Qd.move(e._c0, P[0], P[1], P[2]); Qd.move(e._c1, P[0], P[1], P[2]); Qd.move(e._c2, e.x, (e.gy ?? e.y) + 0.8, e.z); fx.lights.move(e._cl, P[0], P[1], P[2]); if (mote) fx.particles.emit(CAST_MOTE, P[0], P[1], P[2], 0, 1, 0, 1, e.y); continue; }
      Qd.kill(e._c0); Qd.kill(e._c1); Qd.kill(e._c2); fx.lights.kill(e._cl); e._cs = 0; e._c0 = -1; e._c1 = -1; e._c2 = -1; e._cl = -1;
      if (e.dead || e.state === 'dead' || sc.sim.U?.freeze === true) continue;   // he died in the middle of it: nothing is left behind (his crystal bursts with the death)
      if (e.state === 'attack' && e.phase === 'strike') this.play('mage.cast', P[0], P[1], P[2], e.dirX ?? 1, e.dirZ ?? 0, 1);
      else this.play('mage.cast.break', P[0], P[1], P[2], e.dirX ?? 1, e.dirZ ?? 0, 0.8, e.x, e.gy ?? e.y, e.z);
      fx.source(4);
    }
    fx.source(0);
  }
  /** FX3 - EACH KIND DIES ITS OWN DEATH. beat 0 = the killing blow · 1 = the body starts to dissolve (the scene's die-hold after the blow; at once for ghost and bat).
   *  -> true when the kind has a picture of its own for that beat (the scene then leaves the ash out; kinds that are not listed keep it). */
  death(e, beat, dx, dz) {
    if (!this.sc.fx) return false;
    const k = e.kind, gy = e.gy ?? e.y;
    if (beat === 0) {
      if (k === 'skeleton_mage' && !this.sc.ult.on) { /* (under the great blow nothing bursts red) */ const P = this._staff(e); this.play('death.mage.crystal', P[0], P[1], P[2], dx, dz, 1, e.x, gy, e.z); }
      else if (k === 'gravekeeper_armor') this.play('death.armor.flame', e.x, gy, e.z, dx, dz, 1);
      return false;   // (the bone burst of the blow itself stays the scene's)
    }
    if (k === 'skeleton_soldier' || k === 'skeleton_mage') this.play('death.skeleton', e.x, gy, e.z, dx, dz, 1);
    else if (k === 'plague_corpse') this.play('death.corpse', e.x, gy, e.z, dx, dz, 1);
    else if (k === 'grave_ghost') this.play('death.ghost', e.x, gy, e.z, dx, dz, 1);
    else if (k === 'gravekeeper_armor') this.play('death.armor', e.x, gy, e.z, dx, dz, 1);
    else if (k === 'bat') this.play('death.bat', e.x, e.y, e.z, dx, dz, 1, e.x, gy, e.z);
    else return false;
    this.stats.deaths++; return true;
  }
  /** FX (2026-12-22, FX.md 17.8) - the hero who is struck: white for the tick of the blow only, then his colours come back while the hit-stop still holds (the scene keeps the white of h.flash for
   *  the whole freeze: 66 % of his pixels covered for eight frames). Runs after _sync, on the same value it wrote; the slow blink of his untouchable time is left as it is. */
  _heroHit(fdt) {
    const sc = this.sc, h = sc.sim.hero, H = this.hh, o = sc.heroA ? sc.heroA.opt : null; if (!o) return;
    if (h.flash > H[0] + 0.05) H[1] = 0.005; else H[1] += fdt; H[0] = h.flash;
    if (h.flash > 0 && H[1] > 0.0075) { const k = 0.3 * hurtFlash(H[1]) / 0.24; if (o.flash > k) o.flash = k; }
  }
  /** FX3 - a ghost the queen has called (the rules' event `summon`: q = she, g = the ghost) is seen rising out of its circle on the floor */
  summon(q, g) { if (g) { this.stats.arrivals++; this.play('ghost.rise', g.x, g.gy ?? g.y - (g.hover ?? 0), g.z, g.dirX ?? 1, g.dirZ ?? 0, 1); } }
  /** every tick of the scene, after the rules and the scene's own sync. fdt = the effect clock's step */
  tick(fdt) {
    const sc = this.sc, sim = sc.sim, fx = sc.fx; if (!fx || !sim || !sc.area) return;
    { const h = sim.hero; HP[0] = h.x; HP[1] = h.y; HP[2] = h.z; }
    this._casts(fdt);
    this._heroHit(fdt);
    if (sc.area.era !== this.era) { this.era = sc.area.era; sc.bridge.bellPitch = this.era === 'past' ? 0.84 : 1; }
    const now = fx.fr[0], P = this.pend, E = sim.enemies, Ls = sim.lights;   // (the effect clock, read from the engine's frame values: a getter's result would be a boxed number)
    for (let j = 0; j < P.length; j++) { const p = P[j]; if (!p.on || now < this.pendAt[j]) continue; p.on = false; const e = p.e; p.e = null; e._mk.wait = false; if (e.dead || e.state === 'dead') continue; e._mk.rim[5] = 1; this.play('bell.found', e.x, e.gy ?? e.y, e.z, 1, 0, p.n); }
    // the mark of a revealed (silver) or held (amber) ghost: as long as the rules keep it so, fading in the last half second
    const drift = fx.tier !== 'low' && (this.driftT -= fdt) <= 0; if (drift) this.driftT = 0.26;
    for (let i = 0; i < E.length; i++) {
      const e = E[i]; if (e.def.fade == null) continue;
      const m = e._mk;
      if (e.dead || e.state === 'dead') { if (m !== undefined) { m.rim[4] = 0; if (m.q >= 0) { fx.quads.kill(m.q); m.q = -1; } } continue; }
      // FX3 - A GHOST IS SEEN ARRIVING: a hidden one that turns solid for its swoop pulls motes into its outline and its eyes glint (bit 1: the wind-up has been seen);
      // when it thins again after having been solid a short wisp trails off (bit 2: it was solid)
      { const g3 = e._g3 | 0, atk = e.state === 'attack' && e.atk != null, al = e.alpha ?? 1; let n3 = g3;
        if (atk && !(g3 & 1)) { n3 |= 1; if (!e.solid && al < 0.6) { this.stats.arrivals++; this.play('ghost.gather', e.x, e.gy ?? e.y, e.z, e.dirX ?? 1, e.dirZ ?? 0, 1); } } else if (!atk && (g3 & 1)) n3 &= ~1;
        if (e.solid || atk) n3 |= 2; else if ((g3 & 2) && al < 0.75) { n3 &= ~2; this.play('ghost.thin', e.x, e.gy ?? e.y, e.z, 1, 0, 1); }
        if (n3 !== g3) e._g3 = n3; }
      let k = 0, amber = false;
      for (let j = 0; j < Ls.length; j++) { const L = Ls[j], ddx = e.x - L.x, ddz = e.z - L.z; if (ddx * ddx + ddz * ddz < L.r * L.r) { amber = true; k = Math.max(k, L.t < 0.5 ? L.t * 2 : 1); } }
      if (!amber && e.revealT > 0 && !(m !== undefined && m.wait)) k = e.revealT < 0.5 ? e.revealT * 2 : 1;   // (wait: the echo's ring has not reached it yet)
      if (m === undefined) { if (k > 0) e._mk = newMark(); continue; }   // (one small object per ghost that is ever marked; it wears the mark from the next tick)
      const M = m.rim;
      if (k <= 0 && M[4] <= 0 && M[5] <= 0 && m.q < 0) continue;
      const f = M[5] > 0 ? (M[5] = Math.max(0, M[5] - fdt * 4.5)) : 0, C = amber ? RIM_AMBER : RIM_SILVER;
      M[0] = C[0]; M[1] = C[1]; M[2] = C[2]; M[3] = k * (1.7 + 0.25 * Math.sin(now * 5 + i)) + f * 2.6; M[4] = k + f;
      if (drift && k > 0.2) this.play('bell.mark', e.x, e.gy ?? e.y, e.z, 1, 0, amber ? 0.5 : 1);
      // the mark on the floor at its feet: a thin ring that stands while the rules keep it so and closes in the last half second (the player sees the time run out)
      const Qd = fx.quads, alive = m.q >= 0 && Qd._ok(m.q) >= 0, gy = (e.gy ?? e.y) + 1.5;
      if (k >= 1) { if (!alive || m.end || m.amber !== amber) { if (alive) Qd.kill(m.q); m.q = Qd.ground(Q.RING, e.x, gy, e.z, 32, 32, 0, 90, amber ? MARK_A : MARK_S, 1, 1, 0, 0, 1, 0, 0, 0.12); m.end = false; m.amber = amber; } else Qd.move(m.q, e.x, gy, e.z); }
      else if (k > 0) { if (!m.end) { if (alive) Qd.kill(m.q); m.q = Qd.ground(Q.RING, e.x, gy, e.z, 32, 32, 0, 0.5, amber ? MARK_A : MARK_S, 1, 0.3, 0, 0, 1, 0, 0, 0); m.end = true; m.amber = amber; } else if (alive) Qd.move(m.q, e.x, gy, e.z); }
      else { if (alive) Qd.kill(m.q); m.q = -1; }
    }
    // the queen's presence: a faint cold mist and a slow drift of feathers while she stands (off at the low tier)
    if (fx.tier !== 'low' && (this.auraT -= fdt) <= 0) { this.auraT = 0.5; for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.kind !== 'banshee_queen' || !e.active || e.dead || e.state === 'dead' || e.kneel > 0 || e.fled || e.fleeHold || (e.alpha !== undefined && e.alpha < 0.5)) continue; this.play('queen.aura', e.x, e.gy ?? e.y, e.z, 1, 0, 1); } }
    const T = this.lant;
    if (T.on) {
      const L = T.L;
      if (!T.ended && L.t <= 0.5) { T.ended = true; this.play('sera.lantern.end', L.x, L.y, L.z, 1, 0, L.r / 190); }
      if (L.t <= 0) { T.on = false; T.L = null; if (T.loop) { try { feel.loopStop(T.loop, 0.3); } catch { /* no audio */ } T.loop = 0; } }
    }
    // the knell's tolls make the lamps and candles of the hall flare as each ring reaches them
    const K = this.kn;
    if (K.on) {
      K.t += fdt; const G = sc.W.env?.fx?.glows ?? null, S = this.lampSeen, cam = sc.cam;
      if (G && S.length === G.length) for (let i = 0; i < 3; i++) {
        const t = K.t - KNELL_T[i]; if (t < 0 || t > 1.55) continue; const R = 30 + t * 980;
        for (let n = 0; n < G.length; n++) { if (S[n] > i) continue; const s = G[n], d = hyp2(s.x - K.x, s.z - K.z); if (d > R) continue; S[n] = i + 1; if (Math.abs(s.x - cam.tx) > 1500 || Math.abs(s.z - cam.tz) > 1900) continue; fx.quads.billboard(Q.GLOW, s.x, s.y, s.z, s.r * 2.1, 0.6, FLARE, 0.7, 1.4, 0.03); this.stats.flares++; }
      }
      if (K.t > KNELL_LEN) K.on = false;
    }
    // knells hung on the bell posts of the queen's hall: a standing light each (placed again after the effects were cleared); a post hung just now tolls
    const KP = sc.area.def ? sc.area.def.knells ?? null : null;
    if (KP) {
      const same = this.postArea === sc.area.id; let bits = 0;
      for (let i = 0; i < KP.length && i < 4; i++) {
        const q = KP[i]; if (!q.hung) { this.posts[i] = -1; continue; } bits |= 1 << i;
        if (this.posts[i] >= 0 && fx.quads._ok(this.posts[i]) >= 0) continue;
        const fresh = same && this.postSeen && !(this.postBits & (1 << i));
        if (fresh && sc.fadeA > 0.25) { bits &= ~(1 << i); continue; }   // (the area was built again with the knell on its post: the toll waits until the picture is back)
        const fy = this._floor(q.x, q.z - 70), by = fy + (q.h ?? 120) + 8, PA = this.postAt;   // FX3: the bell's own light - silver, a ring on the floor in front of the post (presets.js bellPost)
        this.play('bell.post', q.x, by, q.z - 10, 1, 0, fresh ? 1 : 0.5, q.x, fy, q.z - 40); this.posts[i] = fx.last; this.postR[i] = fx.ring; this.postLv = -1; PA[i * 3] = q.x; PA[i * 3 + 1] = by; PA[i * 3 + 2] = q.z - 10;
      }
      this.postArea = sc.area.id; this.postBits = bits; this.postSeen = true;
      // FX3 - THE BELL POSTS READ: over every hung knell a thin beam of the echo's silver stands (a streak every quarter second; not at the low tier), and a beat runs along the four
      // posts one after the other, then rests (a round of 2.9 s): four lights that are counted, not four more lamps. Pictures only - the rules count the knells as before.
      if (bits) {
        // (12-24: not while a talk or a film holds the picture: the beam behind the queen ran into her crown like a wire from the ceiling, the ring lay under the feet of whoever stood by a post)
        const lv = sc.host !== null && sc.host !== undefined && sc.host.dir.mode !== '' ? 0 : 1; if (lv !== this.postLv) { this.postLv = lv; for (let i = 0; i < 4; i++) if (this.postR[i] >= 0) fx.quads.level(this.postR[i], 0.75 * lv); }
        const PA = this.postAt, cam = sc.cam, beam = lv === 1 && fx.tier !== 'low' && (this.beamT -= fdt) <= 0; if (beam) this.beamT = 0.24;
        const n = Math.floor((this.beatT += fdt) / 0.32) % 9, beat = n !== this.beatN; this.beatN = n;
        for (let i = 0; i < 4; i++) {
          if (!(bits & (1 << i)) || this.posts[i] < 0 || Math.abs(PA[i * 3] - cam.tx) > 1500 || Math.abs(PA[i * 3 + 2] - cam.tz) > 1900) continue;
          if (beam) this.play('bell.post.beat', PA[i * 3], PA[i * 3 + 1], PA[i * 3 + 2], 1, 0, 0.5);
          if (beat && lv === 1 && n === i) this.play('bell.post.beat', PA[i * 3], PA[i * 3 + 1], PA[i * 3 + 2], 1, 0, 1);
        }
      }
    } else if (this.postArea) { this.postArea = ''; this.postBits = 0; this.postSeen = false; }
  }
  /** the floor in front of a thing at (x, z): the top of the walkable boxes there (asked when a standing light is placed, not per tick) */
  _floor(x, z) { const B = this.sc.W.boxes; let gy = -1e9; for (let i = 0; i < B.length; i++) { const b = B[i]; if (!b.walk || x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue; if (b.y1 > gy && b.y1 < 2000) gy = b.y1; } return gy > -1e8 ? gy : 0; }
  /** the effects were cleared (a fall, a new area): nothing of the old pictures is left to follow */
  cleared() { this.sc.night?.forge.cleared(); for (const p of this.pend) { if (p.e && p.e._mk) p.e._mk.wait = false; p.on = false; p.e = null; } this.kn.on = false; this.posts.fill(-1);
    { const E = this.sc.sim ? this.sc.sim.enemies : null; if (E) for (let i = 0; i < E.length; i++) if (E[i]._cs === 1) { E[i]._cs = 0; E[i]._c0 = -1; E[i]._c1 = -1; E[i]._c2 = -1; E[i]._cl = -1; } }   // FX3: a cast's ring went with the pools - it is laid again on the next tick if he still winds up
    const T = this.lant; if (T.loop) { try { feel.loopStop(T.loop, 0.1); } catch { /* no audio */ } T.loop = 0; } T.on = false; T.L = null; }
}
