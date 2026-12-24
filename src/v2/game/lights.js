// v2g - THE LIGHTS LAYER (PIECE 2; docs/v2/PIECE2.md 7.1, 10.4, docs/v2/ENGINE_API.md 15): what is seen of candles, mirrors, thorns and the wind. Rules: src/v2/play/lightables.js (sim.lits, read, never written).
//   a burning candle   a flame of the flame sheet on its wick (it leans when the wind takes it or when it is about to go out), a halo, a warm patch on the floor; a thread of smoke when it goes out
//   a room of them     at most three warm lights, one for each third of the candles from left to right; each is as strong as its candles are many (bodies stand in it on every tier; it flickers on the better ones)
//   a lit mirror       silver over the glass, a slow sheen, a long pale patch on the floor before it, a few motes
//   the amber rim      round what the lantern would light if he pressed now (sim.callTarget, asked once a tick)
//   the wind           petals low over the floor a second before it blows, then streaks (gust)
//   memory             nights[area].lit / .freed: seed() writes them into the area's rows BEFORE the Sim is made (a group whose flag stands is complete whatever the lists say; the candles of the
//                      convent are remembered only once `lantern_found` stands), keep() reads them back
// FOR MAGIC: everything that may be restyled is in LOOK and the recipes under it; the rest is when and where. Nothing is allocated per tick or frame.
import { E } from '../fx/engine.js';
import { SPR } from '../fx/sprites.js';
import { feel } from '../feel/index.js';
import { RoseLight } from './rosewindow.js';

export const LOOK = {
  beat: 0.42, leanBeat: 0.16,                       // seconds between two flame quads of a wick
  halo: [1.25, 0.72, 0.28, 0.5], haloR: 34,          // the soft light round a flame
  pool: [1.15, 0.62, 0.24, 0.34], poolR: 120,        // the warm patch under a candle
  room: [1.0, 0.56, 0.24, 0.2], roomR: 430,          // the wide patch of a third of the room (x its share of burning candles)
  warm: [1, 0.66, 0.34], warmR: 560, warmI: 1.15,    // the light on bodies
  wall: [0.62, 0.33, 0.13], wallR: 640,              // the light of a third of the room on its walls, floor and things (glr.js uLit)
  silver: [0.62, 0.82, 1.15, 0.5], silverPool: [0.5, 0.68, 1.0, 0.36], bridePool: [1.0, 0.56, 0.2, 0.3],   // (her four throw amber, nightfx.js)
  amber: [1.5, 0.86, 0.26, 0.62],
};
const FLAME = E({ sprite: SPR.FIRE, aspect: 1.9, fps: [9, 13], life: [0.84, 0.84], size: [9.5, 11], c0: [1.7, 1.4, 1.0, 0.95], c1: [1.55, 1.15, 0.7, 0.5], fadeIn: 0.3, pri: 1, amb: 1, min: 1 });
const LEAN = E({ sprite: SPR.FIRE, aspect: 1.25, fps: [13, 18], shape: 0, spread: 0.12, speed: [16, 30], life: [0.26, 0.34], size: [8, 10], grow: 0.8, c0: [1.6, 1.2, 0.75, 0.9], c1: [1.4, 0.7, 0.3, 0], fadeIn: 0.2, pri: 1, amb: 1, min: 1 });
const CATCH = E({ sprite: SPR.EMBER, n: 7, shape: 0, spread: 0.9, speed: [30, 95], drag: 1.2, grav: 40, life: [0.35, 0.8], size: [2.4, 4.4], stretch: 1.8, c0: [3, 1.9, 0.7, 1], c1: [1.8, 0.5, 0.1, 0], min: 3 });
const SMOKE = E({ sprite: SPR.SMOKE, add: 0, n: 5, shape: 0, spread: 0.2, speed: [14, 34], drag: 0.3, grav: -16, life: [0.9, 1.7], size: [7, 12], grow: 2.4, c0: [0.3, 0.3, 0.33, 0.42], c1: [0.2, 0.2, 0.22, 0], fadeIn: 0.15, min: 2 });
const SILVER = E({ sprite: SPR.EMBER, shape: 3, rad: 46, h: [10, 130], speed: [4, 14], grav: -5, life: [1.4, 2.4], size: [2.2, 3.8], c0: [1.5, 2.0, 2.9, 0.9], c1: [0.6, 0.9, 1.6, 0], fadeIn: 0.3, amb: 1, min: 1 });
const BURST = E({ sprite: SPR.EMBER, n: 16, shape: 3, rad: 50, h: [10, 150], speed: [30, 90], drag: 1.4, life: [0.5, 1.1], size: [2.6, 5], c0: [2.2, 2.7, 3.4, 1], c1: [0.7, 1.0, 1.8, 0], min: 6 });
const PETAL = E({ sprite: SPR.FLAKE, add: 0, shape: 0, spread: 0.16, speed: [230, 330], drag: 0.1, grav: 10, life: [0.7, 1.1], size: [4.5, 7], spin: [-6, 6], c0: [0.5, 0.06, 0.08, 0.95], c1: [0.36, 0.04, 0.05, 0], jit: 30, fadeIn: 0.1, floor: 1, min: 0 });
const DRAFT = E({ sprite: SPR.SMOKE, add: 0, shape: 0, spread: 0.06, speed: [420, 620], drag: 0.2, life: [0.4, 0.65], size: [26, 44], grow: 1.5, stretch: 2.4, c0: [0.5, 0.56, 0.62, 0.13], c1: [0.5, 0.56, 0.62, 0], jit: 34, fadeIn: 0.25, min: 0 });
const FALL = E({ sprite: SPR.FLAKE, add: 0, n: 10, shape: 3, rad: 60, h: [20, 90], speed: [10, 60], grav: 120, drag: 0.8, life: [0.8, 1.5], size: [4, 7.5], spin: [-5, 5], c0: [0.4, 0.05, 0.06, 0.95], c1: [0.24, 0.1, 0.08, 0], fadeIn: 0.05, floor: 1, min: 4 });

const NOTE = [0, 2, 4, 7, 9, 11, 12].map((q) => Math.pow(2, q / 12));
const P = new Float64Array(12), Q = new Float64Array(5), NONE = [];
export class LightsLayer {
  constructor(sc) { this.sc = sc; this.rose = new RoseLight(sc); this.n = 0; this.K = new Float32Array(0); this.B = new Float32Array(0); this.lits = NONE; this.third = []; this.glass = []; this.target = null; this.tk = new Float32Array(2); this.sig = ''; this.wind = new Float32Array(0); this.wP = new Float32Array(12); this.wC = new Float32Array(9); this.wB = new Float32Array(4); this.wK = 0.5; this.stat = { lit: 0, of: 0, warm: 0, silver: 0, freed: 0 }; }
  // ───────── memory ─────────
  /** the flag that a finished group sets: the story's own sequence on play.lightClear / play.stilledClear of that group (its first setFlag) -> name | null */
  flagOf(ev, group) {
    const L = this.sc.host?.STORY?.EVENTS; if (!L) return null;
    for (const e of L) if (e.on === ev && e.match?.group === group) for (const s of e.steps) if (s[0] === 'setFlag') return s[1];
    return null;
  }
  /** before `new Sim`: which stand lit, who is freed - written into the rows of this area (they were made for this load) */
  seed(area) {
    const W = area.W, n = this.sc.nights?.get(area.id), F = this.sc.worldFlags, host = this.sc.host, on = (ev, g) => { const f = this.flagOf(ev, g); return !!f && !!(host?.flag ? host.flag(f) : F[f]); }, boss = this.bossLit();
    if (W.lightables?.length) W.lightables = W.lightables.map((q) => { const g = q.group ?? q.id, own = g === 'bride'; return { ...q, lit: !!q.lit || (own ? !!boss?.includes(q.id) : on('play.lightClear', g) || !!n?.lit?.has(q.id)) }; });
    if (W.stilled?.length) W.stilled = W.stilled.map((q) => ({ ...q, freed: !!q.freed || on('play.stilledClear', q.group ?? 'stilled') || !!n?.freed?.has(q.id) }));
  }
  /** what is lit and who is freed now -> the night's memory (n = the entry of scene.nights) */
  keep(n) {
    const S = this.sc.sim, W = this.sc.W; if (!S?.lits) return;
    if (S.lits.length) { const s = (n.lit = new Set()); for (const q of S.lits) if (q.lit && q.group !== 'bride' && q.kind !== 'fog' && !(q.kind === 'candle' && W.candlesHold === false)) s.add(q.id); }
    if (S.still.length) { const s = (n.freed = new Set()); for (const q of S.still) if (q.freed) s.add(q.id); }
  }
  /** the four mirrors of the bride are the chapter's to remember (chapter.js bossLit: ids) */
  bossLit() { const c = this.sc.ch; try { const L = c && typeof c.bossLit === 'function' ? c.bossLit() : null; return L ? [...L] : null; } catch { return null; } }
  /** a group that is complete while its flag does not stand is said again: the sequence it starts was cut off (a save made in the middle of it). A finished sequence ignores it */
  again() {
    const sc = this.sc, S = sc.sim; if (!S?.lits) return; const G = new Map();
    for (const q of S.lits) { const g = G.get(q.group) ?? G.set(q.group, { all: true, kind: q.kind }).get(q.group); if (!q.lit) g.all = false; }
    for (const [g, o] of G) if (o.all && !(o.kind === 'candle' && sc.W.candlesHold === false) && !this._set('play.lightClear', g)) sc.emit('play.lightClear', { group: g, again: true });
    const T = new Map(); for (const q of S.still) T.set(q.group, (T.get(q.group) ?? true) && q.freed);
    for (const [g, all] of T) if (all && !this._set('play.stilledClear', g)) sc.emit('play.stilledClear', { group: g, again: true });
  }
  _set(ev, g) { const f = this.flagOf(ev, g); return !!f && !!this.sc.host?.flag?.(f); }
  // ───────── building ─────────
  /** the Sim is made: the records of this area */
  enter() {
    const sc = this.sc, S = sc.sim, W = sc.W; this.release(); const L = S?.lits ?? NONE; this.lits = L; this.n = L.length; this.wind = new Float32Array((S?.winds ?? NONE).length); if (!this.n) return;
    this.K = new Float32Array(this.n); this.B = new Float32Array(this.n); for (let i = 0; i < this.n; i++) { this.K[i] = L[i].lit ? 1 : 0; this.B[i] = (i * 0.37) % LOOK.beat; }
    // the thirds: the candles of the area from left to right, cut into three (fewer candles, fewer lights)
    const C = []; for (let i = 0; i < this.n; i++) if (L[i].kind === 'candle') C.push(i); C.sort((a, b) => L[a].x - L[b].x);
    const m = Math.min(3, C.length); for (let k = 0; k < m; k++) {
      const I = C.slice(Math.round(k * C.length / m), Math.round((k + 1) * C.length / m)); let x = 0, y = 0, z = 0; for (const i of I) { x += L[i].x / I.length; y += L[i].y / I.length; z += L[i].z / I.length; }
      const row = { x, y: y + 60, z: z - 30, r: LOOK.warmR, c: LOOK.warm, i: 0.5 }; row.i = 0; W.lights.push(row); this.third.push({ I: Int32Array.from(I), x, y, z, gy: this._floor(x, z), row, h: -1, k: new Float32Array(2) });   // (a row of the world's lamps: every body near it is lit by it, scene._bodyTint)
    }
    // ... and on the room itself: each third a light of the world's own shader, kept inside the section its candles stand in
    this.wC.fill(0); this.wP.fill(0); if (this.third.length) { const s = (W.sections ?? []).find((q) => q.id === L[this.third[0].I[0]].sec); this.wB[0] = s ? s.x0 : -1e5; this.wB[1] = s ? s.x1 : 1e5; this.wB[2] = s ? s.z0 : -1e5; this.wB[3] = s ? s.z1 : 1e5; }
    for (let k = 0; k < this.third.length; k++) { const o = this.third[k]; this.wP[k * 4] = o.x; this.wP[k * 4 + 1] = o.y + 70; this.wP[k * 4 + 2] = o.z - 90; this.wP[k * 4 + 3] = 1 / (LOOK.wallR * LOOK.wallR); }
    this.wK = 1; for (const o of this.third) { let q = 0; for (const p of this.third) { const f = Math.max(0, 1 - ((o.x - p.x) ** 2 + (o.z - p.z) ** 2) / (LOOK.wallR * LOOK.wallR)); q += f * f; } this.wK = Math.min(this.wK, 1 / q); }   // (thirds that stand close together share one light: three candles on one table are not three suns)
    for (let i = 0; i < this.n; i++) if (L[i].kind === 'mirror') { const q = (W.mirrors ?? []).find((o) => o.id === L[i].id) ?? null; this.glass.push({ i, x: q?.x ?? L[i].x, y: q?.y ?? L[i].y - 84, z: (q?.z ?? L[i].z) - 5, w: q?.w ?? 96, h: q?.h ?? 168, gy: this._floor(L[i].x, L[i].z - 60) }); }
    for (let i = 0; i < this.n; i++) L[i]._gy = this._floor(L[i].x, L[i].z);
    { const g = C.length ? L[C[0]].group : null; let all = C.length > 0; for (const i of C) if (!L[i].lit) all = false; this.rose.enter(sc.area, g, all, C.length ? this._floor(L[C[0]].x, L[C[0]].z - 60) : 0); }   // MAGIC: the window that wakes with the last of them
  }
  _floor(x, z) { const g = this.sc.sim?.w?.ground?.(x, z); return Number.isFinite(g) ? g : 0; }
  release() { const fx = this.sc.fx; this.rose.release(); for (const t of this.third) if (fx && t.h >= 0) fx.lights.kill(t.h); this.third = []; this.glass = []; this.lits = NONE; this.n = 0; this.target = null; this.stat.lit = this.stat.of = this.stat.warm = this.stat.silver = 0; }
  /** a new effect engine (context lost and back): the old handles are dead */
  lost() { for (const t of this.third) t.h = -1; }
  /** for a camera or an effect: where the light of this id is and how far it has risen -> { x, y, z, k } | null */
  at(id) { for (let i = 0; i < this.n; i++) if (this.lits[i].id === id) return { x: this.lits[i].x, y: this.lits[i].y, z: this.lits[i].z, k: this.K[i] }; return null; }
  // ───────── the rules' events ─────────
  on(name, a, b) {
    const sc = this.sc, fx = sc.fx, F = fx?.particles ?? null, L = a && a.id !== undefined ? this._of(a.id) : null;
    if (name === 'light' && L) {
      if (F) { if (L.kind === 'candle') F.emit(CATCH, L.x, L.y + 4, L.z, 0, 1, 0, 1, L._gy); else if (L.kind === 'mirror') F.emit(BURST, L.x, L._gy, L.z - 16, 0, 1, 0, 1, L._gy); else if (L.area) { const w = L.area.x1 - L.area.x0, n = Math.min(8, Math.round(w / 70)); for (let i = 0; i < n; i++) F.emit(FALL, L.area.x0 + w * (i + 0.5) / n, L._gy, L.z, 0, 1, 0, 1, L._gy); } }
      if (L.kind === 'candle') { let k = 0; for (let i = 0; i < this.n; i++) if (this.lits[i].lit && this.lits[i].group === L.group) k++; this.rose.one(L, k); this._note(k, L); } else
      this._snd(L.kind === 'mirror' ? 'light.mirror' : L.kind === 'candle' ? 'light.candle' : 'light.thorn', L.kind === 'mirror' ? 'bell.found' : 'world.torch.light', L);
    } else if (name === 'lightClear') { if (a && a.group === this.rose.group) { this.rose.all(); if (this.rose.on) this._snd('rose.wake', 'bell.dawn', null); } }
    else if (name === 'blown' && L) { if (F) F.emit(SMOKE, L.x, L.y + 6, L.z - 2, 0.15, 0.98, 0, 1, L._gy); this._snd('light.blown', 'move.land', L); }
    else if (name === 'thornHit' && a) { if (F) F.emit(FALL, sc.sim.hero.x + sc.sim.hero.dirX * 60, a._gy ?? a.y, a.z, 0, 1, 0, 0.5, a._gy ?? a.y); }
    else if (name === 'gust' && a && b !== 'end') this._snd(b === 'warn' ? 'wind.warn' : 'wind.gust', null, null);
  }
  /** the n-th flame of a room: its catch, and its note - each a step higher than the one before (the sixth leans on the octave, the seventh is the octave) */
  _note(n, p) { const k = NOTE[Math.min(NOTE.length, n) - 1]; try { if (feel.has('light.candle')) { feel.play('light.candle', p, 1, 1); feel.play('light.note', p, 1, k); } else if (feel.has('world.torch.light')) feel.play('world.torch.light', p, 0.55); } catch { /* no audio */ } }
  _of(id) { for (let i = 0; i < this.n; i++) if (this.lits[i].id === id) return this.lits[i]; return null; }
  _snd(n, alt, p) { try { if (feel.has(n)) feel.play(n, p); else if (alt && feel.has(alt)) feel.play(alt, p, 0.55); } catch { /* no audio */ } }
  // ───────── tick ─────────
  /** dt = the effects' time of this tick; vp = the view, cx, cz = where the camera looks */
  tick(dt, vp, cx, cz) {
    if (this.n === 0) return;
    const sc = this.sc, S = sc.sim, L = this.lits, K = this.K, B = this.B, fx = sc.fx, F = fx !== null && fx !== undefined ? fx.particles : null, st = this.stat; let lit = 0, sil = 0;
    if (F !== null) F.tag = 1;
    for (let i = 0; i < this.n; i++) {
      const q = L[i], on = q.lit; let k = K[i]; k += ((on ? 1 : 0) - k) * Math.min(1, dt * (on ? 3.2 : 7)); if (on && k > 0.995) k = 1; else if (!on && k < 0.004) k = 0; K[i] = k; if (on) lit++;
      if (F === null || dt <= 0 || !on) continue;
      const dx = q.x - cx, dz = q.z - cz; if (dx * dx + dz * dz > 1690000 || !sc._seen(vp, q.x, q.y - 60, q.z, 120)) continue;
      if (q.kind === 'candle') {
        const bend = q.bend; B[i] += dt; if (B[i] < (bend > 0.3 ? LOOK.leanBeat : LOOK.beat)) continue; B[i] = 0;
        if (bend > 0.3) F.emit(LEAN, q.x + 1, q.y + 3, q.z - 1, 0.35 + 0.6 * bend, 1 - 0.7 * bend, 0, 0, q.y); else F.emit(FLAME, q.x, q.y - 1, q.z - 1, 0, 1, 0, 0, q.y);
      } else if (q.kind === 'mirror') { sil++; B[i] += dt; if (B[i] > 0.22) { B[i] = 0; F.emit(SILVER, q.x, q._gy, q.z - 14, 0, 1, 0, 0, q._gy); } }
    }
    // the wind: petals along the floor from the open shutter's side (x0) for the second before it, streaks while it blows
    const N = S.winds; if (F !== null && dt > 0) for (let i = 0; i < N.length; i++) { const w = N[i]; if (!w.live || w.phase === 0 || w.x1 < cx - 1100 || w.x0 > cx + 1100 || w.z1 < cz - 700 || w.z0 > cz + 1500) continue; this.wind[i] += dt; if (this.wind[i] < (w.phase === 1 ? 0.05 : 0.04)) continue; this.wind[i] = 0;
      const z = w.z0 + (w.z1 - w.z0) * ((S.time * 7.31) % 1), y = 6 + 60 * ((S.time * 3.7) % 1); if (w.phase === 1) F.emit(PETAL, w.x0, y * 0.5, z, 1, 0.05, 0, 1, 0); else { F.emit(DRAFT, w.x0, y + 20, z, 1, 0, 0, 1, 0); if ((i + (S.time * 60 | 0)) % 3 === 0) F.emit(PETAL, w.x0, y, z, 1, 0.1, 0, 1, 0); } }
    if (F !== null) F.tag = 0;
    // the warm lights of the thirds
    const T = this.third, many = fx && sc.perf.tier !== 'low'; let warm = 0;
    for (let j = 0; j < T.length; j++) {
      const t = T[j], I = t.I; let s = 0; for (let i = 0; i < I.length; i++) s += K[I[i]]; s /= I.length; t.k[0] = s; t.row.i = LOOK.warmI * s; if (s > 0) warm++;
      if (!many) continue;
      const dx = t.x - cx, dz = t.z - cz, near = s > 0.02 && dx * dx + dz * dz < 1440000;
      if (near) { let i = fx.lights._ok(t.h); if (i < 0) { t.h = fx.lights.add(t.x, t.y + 40, t.z - 40, 420, LOOK.warm, 0.5, 1e7, 0.16, 1); i = fx.lights._ok(t.h); if (i >= 0) fx.lights.s[i * 12 + 8] -= 2e6; } if (i >= 0) fx.lights.s[i * 12 + 7] = 0.75 * s; }   // (born long ago: the engine's slow rise of an endless light would take a week)
      else if (t.h >= 0) { fx.lights.kill(t.h); t.h = -1; }
    }
    this.rose.tick(dt, cx, cz);
    st.lit = lit; st.of = this.n; st.warm = warm; st.silver = sil;
    // what would be lit now
    const c = S.callTarget !== undefined && !S.hold ? S.callTarget() : null, tk = this.tk; if (c !== null) this.target = c; tk[0] += ((c !== null ? 1 : 0) - tk[0]) * Math.min(1, dt * 10); if (tk[0] < 0.01 && c === null) { tk[0] = 0; this.target = null; } tk[1] += dt;
  }
  // ───────── picture ─────────
  /** before the static meshes: the candles' light on the room (nothing burns, nothing is asked of the shader) */
  world(glr) {
    const T = this.third; if (T.length === 0 || this.stat.warm === 0) return false; const C = this.wC, c = LOOK.wall, t = this.sc.sim.time;
    for (let j = 0; j < T.length; j++) { const k = this.wK * T[j].k[0] * (0.96 + 0.025 * Math.sin(t * 7.1 + j * 2) + 0.015 * Math.sin(t * 12.7 + j)); C[j * 3] = c[0] * k; C[j * 3 + 1] = c[1] * k; C[j * 3 + 2] = c[2] * k; }
    if (T.length > 1) this.rose.room(C, 3); glr.lit(this.wP, C, this.wB); return true;
  }
  /** light lying on the floor, into the scene's ground batch */
  decals(b, tx, tz) {
    if (this.n === 0) return; const g = this.sc.spr.glow, L = this.lits, K = this.K, t = this.sc.sim.time;
    for (let i = 0; i < this.n; i++) {
      const q = L[i], k = K[i]; if (k <= 0.004 || q.kind !== 'candle' || this._far(q, tx, tz)) continue; const C = LOOK.pool, f = 0.9 + 0.1 * Math.sin(t * 9 + i * 2.3), r = LOOK.poolR * (0.8 + 0.2 * k);
      this._flat(q.x, q._gy + 0.8, q.z - 8, r, r * 0.8); Q[0] = C[0]; Q[1] = C[1]; Q[2] = C[2]; Q[3] = C[3] * k * f * (1 - 0.4 * q.bend); Q[4] = 1; b.quadC(P, g, Q, 0, 0, 4);
    }
    for (let j = 0; j < this.third.length; j++) { const o = this.third[j], k = o.k[0]; if (k <= 0.01 || this._far(o, tx, tz)) continue; const C = LOOK.room, r = LOOK.roomR; this._flat(o.x, o.gy + 0.7, o.z - 60, r, r * 0.78); Q[0] = C[0]; Q[1] = C[1]; Q[2] = C[2]; Q[3] = C[3] * k; Q[4] = 1; b.quadC(P, g, Q, 0, 0, 3); }
    for (let j = 0; j < this.glass.length; j++) { const o = this.glass[j], k = K[o.i]; if (k <= 0.004 || this._far(o, tx, tz)) continue; const C = L[o.i].group === 'bride' ? LOOK.bridePool : LOOK.silverPool; this._flat(o.x, o.gy + 0.8, o.z - 120, o.w * 0.85, 170); Q[0] = C[0]; Q[1] = C[1]; Q[2] = C[2]; Q[3] = C[3] * k * (0.9 + 0.1 * Math.sin(t * 1.7 + j)); Q[4] = 1; b.quadC(P, g, Q, 0, 0, 4); }
    const a = this.target; if (a !== null && this.tk[0] > 0.01) { const C = LOOK.amber, k = this.tk[0] * (0.72 + 0.28 * Math.sin(this.tk[1] * 5)), w = a.area ? (a.area.x1 - a.area.x0) * 0.62 : a.kind === 'mirror' ? 90 : 46, d = a.area ? 70 : a.kind === 'mirror' ? 40 : 34; this._flat(a.x, a._gy + 1.1, a.kind === 'mirror' ? a.z - 14 : a.z, w, d); Q[0] = C[0]; Q[1] = C[1]; Q[2] = C[2]; Q[3] = C[3] * k; Q[4] = 1; b.quadC(P, g, Q, 0, 0, 6); }
  }
  /** light in the air, into the scene's glow batch (facing the camera) */
  glows(b, tx, tz) {
    if (this.n === 0) return; const sc = this.sc, g = sc.spr.glow, L = this.lits, K = this.K, t = sc.sim.time, bare = !sc.fx;
    for (let i = 0; i < this.n; i++) {
      const q = L[i], k = K[i]; if (k <= 0.004 || q.kind !== 'candle' || this._far(q, tx, tz)) continue; const C = LOOK.halo, f = (0.92 + 0.08 * Math.sin(t * 11 + i * 1.7)) * (1 - 0.35 * q.bend), hd = sc.ult.on ? sc.ult.hid(q.x, q.y, q.z) : 1;
      this._face(q.x + 3 * q.bend, q.y + 7, q.z - 4, LOOK.haloR * k * f, LOOK.haloR * k * f); Q[0] = C[0]; Q[1] = C[1]; Q[2] = C[2]; Q[3] = C[3] * k * f * hd; Q[4] = 0.7; b.quadC(P, g, Q, 0, 0, 12);
      if (bare) { this._face(q.x + 5 * q.bend, q.y + 6, q.z - 5, 4.2, 9 * f); Q[0] = 1.9; Q[1] = 1.5; Q[2] = 0.9; Q[3] = 0.95 * k; b.quadC(P, g, Q, 0, 0, 13); }   // (no effect engine: WebGL1)
    }
    this.rose.glows(b, tx, tz, g);
    for (let j = 0; j < this.glass.length; j++) {
      const o = this.glass[j], k = K[o.i]; if (k <= 0.004 || this._far(o, tx, tz)) continue; const C = LOOK.silver, w = o.w * 0.5, h = o.h * 0.5, cy = o.y + h;
      this._up(o.x, cy, o.z - 1, w * 1.5, h * 1.3); Q[0] = C[0]; Q[1] = C[1]; Q[2] = C[2]; Q[3] = C[3] * k; Q[4] = 0.8; b.quadC(P, g, Q, 0, 0, 8);
      const s = (t * 0.17 + j * 0.31) % 1; this._up(o.x + w * (s * 1.7 - 0.85), cy, o.z - 2, w * 0.26, h * 0.98); Q[3] = 0.55 * k * Math.sin(s * 3.14159); b.quadC(P, g, Q, 0, 0, 9);   // the sheen that wanders over it
    }
    const a = this.target; if (a !== null && this.tk[0] > 0.01) {
      const C = LOOK.amber, k = this.tk[0] * (0.7 + 0.3 * Math.sin(this.tk[1] * 5)); Q[0] = C[0]; Q[1] = C[1]; Q[2] = C[2]; Q[4] = 0.9;
      if (a.kind === 'candle') { this._face(a.x, a.y - 14, a.z - 6, 20, 34); Q[3] = C[3] * k; b.quadC(P, g, Q, 0, 0, 14); }
      else if (a.kind === 'mirror') { let o = null; for (let j = 0; j < this.glass.length; j++) if (this.lits[this.glass[j].i] === a) o = this.glass[j]; if (o !== null) { const w = o.w * 0.5 + 6, h = o.h * 0.5 + 4, cy = o.y + o.h * 0.5; Q[3] = C[3] * k; this._up(o.x - w, cy, o.z - 4, 9, h * 1.1); b.quadC(P, g, Q, 0, 0, 14); this._up(o.x + w, cy, o.z - 4, 9, h * 1.1); b.quadC(P, g, Q, 0, 0, 14); this._up(o.x, cy + h, o.z - 4, w * 1.15, 9); b.quadC(P, g, Q, 0, 0, 14); this._up(o.x, cy - h, o.z - 4, w * 1.15, 9); b.quadC(P, g, Q, 0, 0, 14); } }
      else if (a.area) { const n = Math.max(2, Math.min(7, Math.round((a.area.x1 - a.area.x0) / 80))), s = (a.area.x1 - a.area.x0) / n; Q[3] = C[3] * 0.62 * k; for (let i = 0; i < n; i++) { this._up(a.area.x0 + s * (i + 0.5), a._gy + 58, a.area.z0 - 10, s * 0.78, 62); b.quadC(P, g, Q, 0, 0, 14); } }
    }
  }
  _far(q, tx, tz) { const dx = q.x - tx, dz = q.z - tz; return dx > 1500 || dx < -1500 || dz < -700 || dz > 2600; }
  _flat(x, y, z, rx, rz) { P[0] = x - rx; P[1] = y; P[2] = z - rz; P[3] = x + rx; P[4] = y; P[5] = z - rz; P[6] = x + rx; P[7] = y; P[8] = z + rz; P[9] = x - rx; P[10] = y; P[11] = z + rz; }
  _up(x, y, z, rx, ry) { P[0] = x - rx; P[1] = y - ry; P[2] = z; P[3] = x + rx; P[4] = y - ry; P[5] = z; P[6] = x + rx; P[7] = y + ry; P[8] = z; P[9] = x - rx; P[10] = y + ry; P[11] = z; }
  _face(x, y, z, rx, ry) { const R = this.sc.camR, U = this.sc.camU; for (let i = 0; i < 4; i++) { const u = i === 0 || i === 3 ? -rx : rx, v = i < 2 ? -ry : ry; P[i * 3] = x + R[0] * u + U[0] * v; P[i * 3 + 1] = y + R[1] * u + U[1] * v; P[i * 3 + 2] = z + R[2] * u + U[2] * v; } }
}
