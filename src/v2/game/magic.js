// v2g magic — enemy shots as 3D effects driven by the rules (the Sim owns the shot; the effect follows it).
// Per shot: a camera-facing ribbon tail, a glow core, a moving point light and drip particles; a burst on impact.
// Handles live on the shot object as numbers (_rb, _bb, _lt, _lp) so nothing is allocated per frame.
import { E, RB, Q } from '../fx/engine.js';
import { SPR } from '../fx/sprites.js';
import { PRESET_IDS, KNELL_T, KNELL_LEN } from '../fx/presets.js';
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
export const elementOf = (s, kindEl) => EL[s.element ?? kindEl ?? 'shadow'] ?? EL.shadow;

/** start following a new shot */
export function shotAttach(fx, s, el) {
  s._rb = fx.ribbons.start(el.trail);
  s._bb = fx.quads.billboard(Q.GLOW, s.x, s.y, s.z, 44, 30, el.glow, 1, 1, 0.05);
  s._bc = fx.quads.billboard(Q.GLOW, s.x, s.y, s.z, 15, 30, el.core, 1, 1, 0.05);
  s._lt = fx.light(s.x, s.y, s.z, 230, el.light, 1.1, 30, 0.2, 1);
}
/** every tick while the shot lives (x, y, z = its position this tick; gy = ground height below it; dt = effect dt) */
export function shotMove(fx, s, el, gy, dt) {
  if (s._rb >= 0) fx.ribbons.push(s._rb, s.x, s.y, s.z, 0, 0, 0);
  fx.quads.move(s._bb, s.x, s.y, s.z); fx.quads.move(s._bc, s.x, s.y, s.z); fx.lights.move(s._lt, s.x, s.y, s.z);
  fx.particles.emit(el.drip, s.x, s.y, s.z, 0, 1, 0, 40 * dt, gy);
}
/** stop following (the shot is gone) */
export function shotDetach(fx, s) {
  if (s._rb >= 0) fx.ribbons.end(s._rb);
  fx.quads.kill(s._bb); fx.quads.kill(s._bc); fx.lights.kill(s._lt);
  s._rb = s._bb = s._bc = s._lt = -1;
}
/** burst where a shot hit something (or was cut) */
export function shotImpact(fx, el, x, y, z, gy) {
  const P = fx.particles;
  P.emit(el.burst, x, y, z, 0, 1, 0, 1, gy); P.emit(el.mist, x, y, z, 0, 1, 0, 1, gy);
  fx.quads.billboard(Q.RING, x, y, z, 84, 0.26, el.ring, 0.2, 1, 0);
  fx.quads.billboard(Q.GLOW, x, y, z, 120, 0.2, el.glow, 1, 1.5, 0);
  fx.quads.ground(Q.RING, x, gy, z, 110, 110, 0, 0.4, el.ring, 0.2, 1, 0, 0, 1, 0, 0, 0);
  fx.light(x, y, z, 330, el.light, 1.4, 0.35, 0, 0);
}

// ───────────────────────── MAGIC (2026-11-29): the scene's side of the chapter's magic — docs/v2/FX.md 16 ─────────────────────────
// The rules ask for an effect by name (hooks.fx); the pictures are presets of the effect engine (src/v2/fx/presets.js 'bell.*', 'sera.*', 'queen.*').
// This class is what only the scene knows: which ghosts an echo has found and when its ring reaches each of them, the mark a revealed or held ghost wears
// for as long as the rules keep it so, where Sera's lantern is, which lamps a toll flares, the standing lights of hung knells. Nothing is allocated per tick.
const RIM_SILVER = [0.85, 1.0, 1.4], RIM_AMBER = [1.5, 0.85, 0.3], MARK_S = [1.3, 1.6, 2.2, 0.85], MARK_A = [2.3, 1.35, 0.4, 0.9], FLARE = [1.6, 1.15, 0.45, 0.7], hyp2 = (a, b) => Math.sqrt(a * a + b * b);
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
    this.posts = new Int32Array([-1, -1, -1, -1]); this.postArea = ''; this.postBits = 0; this.postSeen = false;
    this.stats = { echoes: 0, found: 0, flares: 0 };
  }
  play(name, x, y, z, dx, dz, pow, tx, ty, tz) { const fx = this.sc.fx, id = PRESET_IDS[name]; if (fx && id !== undefined) { try { fx.playAt(id, x, y, z, dx, dz, pow, tx ?? x, ty ?? y, tz ?? z); } catch { /* effect */ } } }
  /** the rules' own toll of a long ring is kept back when another toll is the answer of this very tick: the crossing's (it tolls when the other night has answered - or stays dull) or the knell's first */
  tollHeld() { const sc = this.sc, h = sc.sim?.hero; return (sc.cx.on && sc.cx.phase === 'gather') || (!!h && h.knellId != null); }
  /** an effect the rules ask for by name. -> true when it was played here (the scene plays every other name as it is) */
  fx(name, x, y, z, dx, dz, pow, tx, ty, tz) {
    const sc = this.sc, sim = sc.sim;
    if (name === 'bell.echo') { this.echo(x, y, z, dx, dz); return true; }
    if (name === 'bell.long') { if (!sc.cx.on && !sc.cx.shutNow() && sim.hero.knellId == null) this.play(name, x, y, z, dx, dz, 1); return true; }   // (a crossing draws its own ring, a refusal has none, a knell is the answer itself)
    if (name === 'bell.knell') {
      let boss = false; const E = sim.enemies; for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.knelled && Math.abs(e.x - tx) < 2 && Math.abs(e.z - tz) < 2) boss = !!e.def.boss; }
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
      for (let j = 0; j < this.pend.length; j++) { const p = this.pend[j]; if (p.on) continue; p.on = true; p.e = e; p.n = n; this.pendAt[j] = fx.fr[0] + 0.35 * (1 - Math.sqrt(1 - d / r)); (e._mk ?? (e._mk = newMark())).wait = true; break; }
    }
    this.stats.echoes++; this.stats.found += n;
    this.play('bell.echo', x, y, z, dx, dz, (n ? 1 : -1) * r / 260);
  }
  /** SERA'S LANTERN: the light the rules have just put down (sim.lights) swells from her lantern - or, when she is not in this hall, from above the spot */
  lantern(x, y, z, dx, dz) {
    const sc = this.sc, sim = sc.sim, Ls = sim.lights, L = Ls.length ? Ls[Ls.length - 1] : null, p = sc.people.byId ? sc.people.byId('sera') : null, T = this.lant;
    let sx = x, sy = y + 250, sz = z;
    if (p && p.on && hyp2(p.x - x, p.z - z) < 1200) { sx = p.x; sy = (p.y ?? y) + 96; sz = p.z; }
    this.play('sera.lantern', x, y, z, dx, dz, (L ? L.r : TUNE.callR) / 190, sx, sy, sz);
    if (T.loop) { try { feel.loopStop(T.loop, 0.1); } catch { /* no audio */ } T.loop = 0; }
    T.on = !!L; T.L = L; T.ended = false;
    if (L) { try { T.loop = feel.has('loop.lantern') ? feel.loopStart('loop.lantern', L, 1) : 0; } catch { T.loop = 0; } }
  }
  /** events of the rules the pictures answer */
  event(name, a, b) {
    if ((name === 'kneel' && b === 'down') || name === 'silence') { if (a && a.def && a.def.boss) this.play('queen.shatter', a.x, a.gy ?? a.y, a.z, a.dirX ?? 1, a.dirZ ?? 0, 1); }   // her song is broken: the rings she has in the air shatter
  }
  /** every tick of the scene, after the rules and the scene's own sync. fdt = the effect clock's step */
  tick(fdt) {
    const sc = this.sc, sim = sc.sim, fx = sc.fx; if (!fx || !sim || !sc.area) return;
    if (sc.area.era !== this.era) { this.era = sc.area.era; sc.bridge.bellPitch = this.era === 'past' ? 0.84 : 1; }
    const now = fx.fr[0], P = this.pend, E = sim.enemies, Ls = sim.lights;   // (the effect clock, read from the engine's frame values: a getter's result would be a boxed number)
    for (let j = 0; j < P.length; j++) { const p = P[j]; if (!p.on || now < this.pendAt[j]) continue; p.on = false; const e = p.e; p.e = null; e._mk.wait = false; if (e.dead || e.state === 'dead') continue; e._mk.rim[5] = 1; this.play('bell.found', e.x, e.gy ?? e.y, e.z, 1, 0, p.n); }
    // the mark of a revealed (silver) or held (amber) ghost: as long as the rules keep it so, fading in the last half second
    const drift = fx.tier !== 'low' && (this.driftT -= fdt) <= 0; if (drift) this.driftT = 0.26;
    for (let i = 0; i < E.length; i++) {
      const e = E[i]; if (e.def.fade == null) continue;
      const m = e._mk;
      if (e.dead || e.state === 'dead') { if (m !== undefined) { m.rim[4] = 0; if (m.q >= 0) { fx.quads.kill(m.q); m.q = -1; } } continue; }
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
        this.play('bell.post', q.x, this._floor(q.x, q.z - 70) + (q.h ?? 120) + 8, q.z - 10, 1, 0, fresh ? 1 : 0.5); this.posts[i] = fx.last;
      }
      this.postArea = sc.area.id; this.postBits = bits; this.postSeen = true;
    } else if (this.postArea) { this.postArea = ''; this.postBits = 0; this.postSeen = false; }
  }
  /** the floor in front of a thing at (x, z): the top of the walkable boxes there (asked when a standing light is placed, not per tick) */
  _floor(x, z) { const B = this.sc.W.boxes; let gy = -1e9; for (let i = 0; i < B.length; i++) { const b = B[i]; if (!b.walk || x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue; if (b.y1 > gy && b.y1 < 2000) gy = b.y1; } return gy > -1e8 ? gy : 0; }
  /** the effects were cleared (a fall, a new area): nothing of the old pictures is left to follow */
  cleared() { for (const p of this.pend) { if (p.e && p.e._mk) p.e._mk.wait = false; p.on = false; p.e = null; } this.kn.on = false; this.posts.fill(-1); const T = this.lant; if (T.loop) { try { feel.loopStop(T.loop, 0.1); } catch { /* no audio */ } T.loop = 0; } T.on = false; T.L = null; }
}
