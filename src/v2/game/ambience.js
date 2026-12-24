// The world sounds (AMBIENCE, docs/v2/SOUND_FEEL.md 20): the bed of each area and night, sounds tied to a place, rare single sounds near and far, the steps of the
// others, and how far forward the music stands. One call a frame: sc.amb.tick(dt) at the top of the scene's update; it reads the scene and asks nothing of it.
//  - Its voices are its own WebAudio nodes on the effects bus (the effects volume rules them; the engine's 26 places stay free for blows): 2 bed loops, at most 6
//    placed loops, at most 2 single sounds. While a new night comes in the old bed's two loops are still leaving: no single sound starts then, the placed ones wait.
//  - Files: assets/v2/audio/bed/ (tools/v2/audio/build_bed_audio.py), decoded at 24 kHz, only those of this area and its other night; the rest is let go.
//  - A tick is a few compares; the work (levels, sides, who is near) is done eight times a second.
import { audio, V2Bank } from '../../core/audio.js';
import { feel } from '../feel/index.js';
import { Ground } from '../feel/ground.js';
import { Anvil } from '../feel/anvil.js';
import { ironEvent, IronWatch } from '../feel/iron.js';

const R = Math.random, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const BED_DIR = 'v2/audio/bed/', BED_RATE = 24000, MAX_PLACED = 6, MAX_ONCE = 2;
const STEP = 0.12;
// ── what sounds where ──
// loops: [name, level, side, how it moves]   move: { z: [z0, k0, z1, k1] } the level grows along the way · { x: [[x, k], ...] } a level along the street
// once: [name, bank ('b' bed files | 'o' the old effects), level, near, far, weight, { at: [[x, y, z], ...], pitch: [a, b] }]   gap: seconds between two single sounds
const FEAST = { x: [[-60, 0.22], [900, 0.4], [1700, 1], [3000, 1], [3600, 0.75], [4300, 0.5], [4700, 0.35]] };
export const BEDS = Object.freeze({
  eshville_now: { loops: [['wind_roofs', 0.5, -0.12]], gap: [5, 13], once: [
    ['shutter', 'b', 0.3, 260, 900, 3], ['crow_caw', 'o', 0.16, 500, 1300, 2, { pitch: [0.86, 1.02] }], ['dog', 'b', 0.2, 1100, 2000, 2, { pitch: [0.9, 1.05] }], ['settle', 'b', 0.16, 300, 900, 1.4, { pitch: [1, 1.25] }],
    ['sign', 'b', 0.12, 0, 700, 2, { at: [[1800, 170, 284]] }], ['drip', 'b', 0.12, 0, 520, 3, { at: [[3900, 20, 450]] }], ['chain', 'b', 0.1, 300, 800, 1]] },
  eshville_past: { loops: [['feast', 0.42, 0.1, FEAST], ['crickets', 0.3, -0.25, { x: [[-60, 1], [1200, 0.8], [1800, 0.35], [3400, 0.35], [4300, 0.8], [4700, 1]] }]], gap: [3.5, 9], once: [
    ['laugh', 'b', 0.16, 350, 1000, 3, { pitch: [0.94, 1.06] }], ['mug', 'b', 0.2, 200, 700, 4, { pitch: [0.92, 1.12] }], ['sign', 'b', 0.14, 0, 800, 2, { at: [[1800, 170, 284]] }],
    ['hammer', 'b', 0.2, 0, 1100, 3, { at: [[2823, 60, 279]] }], ['drip', 'b', 0.1, 0, 520, 2, { at: [[3900, 20, 450]] }], ['door', 'b', 0.1, 600, 1200, 0.7, { pitch: [1.1, 1.3] }], ['dog', 'b', 0.1, 1300, 2200, 0.7, { pitch: [1.05, 1.2] }]] },
  graveyard_now: { loops: [['wind_grave', 0.52, 0.1]], gap: [5, 13], once: [
    ['owl_hoot', 'o', 0.2, 600, 1400, 2.4, { pitch: [0.9, 1.02] }], ['crow_caw', 'o', 0.16, 500, 1300, 2, { pitch: [0.84, 1] }], ['branch', 'b', 0.24, 250, 800, 3], ['settle', 'b', 0.24, 260, 800, 2.4],
    ['chain', 'b', 0.16, 0, 620, 4, { mesh: 'lanternpost', y: 150 }], ['wolf_howl', 'o', 0.07, 1700, 2400, 0.5, { pitch: [0.86, 0.95] }]] },
  graveyard_past: { loops: [['leaves', 0.34, 0.15], ['crickets', 0.4, -0.2]], gap: [5, 12], once: [
    ['spade', 'b', 0.22, 500, 1100, 4], ['owl_hoot', 'o', 0.12, 900, 1600, 1.4, { pitch: [0.98, 1.08] }], ['branch', 'b', 0.12, 400, 900, 1.2], ['chain', 'b', 0.1, 0, 520, 1.5, { mesh: 'lanternpost', y: 150 }]] },
  belltower_now: { loops: [['wind_slats', 0.5, 0]], gap: [4, 10], once: [
    ['rope', 'b', 0.26, 200, 600, 4], ['cogs', 'b', 0.2, 250, 700, 3, { pitch: [0.88, 1.05] }], ['wing_flap', 'o', 0.24, 250, 800, 3, { pitch: [0.8, 1.1] }], ['crow_caw', 'o', 0.1, 900, 1600, 1, { pitch: [0.86, 1] }]] },
  ossuary_now: { hall: 3000, loops: [['deep', 0.5, 0], ['song', 0.4, 0.05, { song: true, z: [500, 0, 3000, 1] }]], gap: [4, 11], once: [
    ['drip', 'b', 0.26, 260, 1000, 5, { pitch: [0.88, 1.1] }], ['bones', 'b', 0.2, 350, 1000, 2.4], ['settle', 'b', 0.2, 300, 900, 2, { pitch: [0.8, 0.95] }], ['door', 'b', 0.08, 1300, 2000, 0.6, { pitch: [0.8, 0.9] }]] },
  // PIECE 2 (MAGIC, sheet 8.6). k: (ambience, hero) -> how much of the loop is there now
  rosehill_now: { loops: [['wind_grave', 0.3, 0.12]], gap: [6, 14], once: [
    ['rope', 'b', 0.24, 0, 900, 4, { at: [[780, 0, 1070]], pitch: [0.8, 0.95] }], ['sob', 'b', 0.12, 500, 1200, 1.6, { pitch: [0.86, 1] }], ['branch', 'b', 0.22, 250, 800, 3], ['owl_hoot', 'o', 0.2, 600, 1400, 2.4, { pitch: [0.9, 1.02] }]] },
  rosehill_past: { loops: [['leaves', 0.32, 0.15], ['crickets', 0.38, -0.2]], gap: [5, 12], once: [
    ['branch', 'b', 0.12, 400, 900, 2], ['sign', 'b', 0.1, 700, 1400, 1.6, { pitch: [0.9, 1.05] }], ['dog', 'b', 0.12, 1300, 2200, 1.4, { pitch: [1, 1.15] }], ['owl_hoot', 'o', 0.1, 900, 1600, 1, { pitch: [0.98, 1.08] }]] },
  convent_now: { loops: [['wind_slats', 0.46, 0, { k: (A) => ((A.F.shutter_n ? 0 : 0.5) + (A.F.shutter_s ? 0 : 0.5)) * A.stir, x: [[0, 0.6], [2400, 0.7], [5400, 1], [7560, 1], [7700, 0.5], [10200, 0.45]] }], ['deep', 0.36, 0.05, { k: (A) => A.stir }], ['held', 0.17, 0, { k: (A) => 1 - A.stir }]], gap: [4, 11], once: [
    ['glass_tick', 'b', 0.24, 240, 800, 4, { pitch: [0.9, 1.1] }], ['petals', 'b', 0.24, 160, 600, 3.4, { pitch: [0.92, 1.08] }], ['settle', 'b', 0.2, 300, 900, 2, { pitch: [0.85, 1] }], ['sob', 'b', 0.11, 600, 1300, 1.2, { pitch: [0.9, 1.04] }]], more: ['mug', 'spoon', 'laugh'] },
  convent_past: { loops: [['candles', 0.2, -0.1], ['psalm', 0.3, 0.12, { x: [[0, 0.5], [2400, 0.6], [5000, 0.85], [6500, 1], [7560, 0.8], [8300, 0.35], [10200, 0.55]] }]], gap: [3.5, 9], once: [
    ['broom', 'b', 0.2, 300, 900, 3, { pitch: [0.94, 1.06] }], ['door', 'b', 0.12, 700, 1400, 1.4, { pitch: [0.9, 1.05] }], ['laugh', 'b', 0.12, 450, 1100, 1.8, { pitch: [1.08, 1.2] }], ['mug', 'b', 0.12, 500, 1000, 1, { pitch: [0.95, 1.1] }],
    ['mug', 'b', 0.2, 0, 900, 5, { at: [[8240, 60, 1110], [8500, 60, 1110]], pitch: [0.92, 1.12] }], ['spoon', 'b', 0.22, 0, 900, 6, { at: [[8180, 60, 1110], [8420, 60, 1110], [8620, 60, 1110]], pitch: [0.92, 1.12] }], ['settle', 'b', 0.16, 0, 900, 2.5, { at: [[8350, 20, 1060]], pitch: [1.2, 1.5] }]] },
  inn_now: { loops: [['fire', 0.34, 0.2], ['wind_roofs', 0.08, -0.3]], gap: [4, 10], once: [
    ['mug', 'b', 0.2, 160, 600, 4, { pitch: [0.92, 1.12] }], ['spoon', 'b', 0.18, 160, 600, 3, { pitch: [0.92, 1.1] }], ['settle', 'b', 0.14, 200, 700, 2, { pitch: [1, 1.25] }]] },
  // PIECE 4 (SOUND, sheet 8.7, ids.beds). bank 'n' = the feel module's own samples of chapter 5 · until: a flag that ends a single sound for good · zs: a level along z · from: a loop that has a place [x, z, reach]
  west_now: { p4: true, loops: [['wind_grave', 0.36, 0.1], ['blaze', 0.14, -0.3, { zs: [[0, 0.15], [700, 0.6], [1250, 1], [1700, 0.6], [2300, 0.35], [3000, 0.3]] }]], gap: [4, 10], once: [
    ['wood_crack_far', 'n', 0.3, 300, 1000, 4, { pitch: [0.86, 1.06] }], ['iron_groan', 'n', 0.16, 500, 1200, 1.8, { pitch: [0.82, 0.96] }], ['branch', 'b', 0.2, 250, 800, 1.6], ['settle', 'b', 0.2, 300, 900, 2, { pitch: [0.86, 1.05] }]] },
  west_past: { p4: true, loops: [['leaves', 0.32, 0.15], ['crickets', 0.36, -0.2]], gap: [3.5, 9], once: [
    ['horse_breath', 'n', 0.3, 0, 760, 5, { at: [[200, 100, 1316], [330, 100, 1350]], pitch: [0.9, 1.06] }], ['chain', 'b', 0.14, 0, 800, 1.6, { at: [[200, 60, 1316], [620, 40, 2330]], pitch: [0.8, 0.95] }], ['dog', 'b', 0.12, 1000, 1900, 1.2, { pitch: [0.95, 1.1] }], ['laugh', 'b', 0.12, 0, 900, 1.4, { at: [[620, 60, 2330]], pitch: [0.72, 0.82] }], ['branch', 'b', 0.1, 400, 900, 1]] },
  forge_now: { p4: true, loops: [['deep', 0.44, 0], ['links', 0.2, 0.2]], gap: [5, 12], once: [
    ['settle', 'b', 0.24, 300, 900, 2.4, { pitch: [0.8, 0.95] }], ['iron_groan', 'n', 0.26, 300, 1100, 2.4, { pitch: [0.8, 1] }], ['plates_rattle', 'n', 0.16, 300, 900, 3, { pitch: [0.72, 0.95] }], ['chain', 'b', 0.18, 260, 800, 2, { pitch: [0.7, 0.9] }]] },
  forge_past: { p4: true, loops: [['furnace', 0.52, 0.05, { from: [1500, 2700, 2400] }], ['bellows', 0.36, 0.1, { from: [1500, 2500, 1900] }]], gap: [2.6, 6.5], once: [
    ['hammer', 'b', 0.42, 0, 2000, 6, { at: [[1500, 60, 2070]], pitch: [0.94, 1.02], until: 'p4_chain_cut' }], ['quench', 'n', 0.2, 0, 1700, 2, { at: [[1640, 40, 2180]], pitch: [0.94, 1.08] }], ['chain', 'b', 0.2, 0, 1700, 2, { at: [[1500, 200, 2400]], pitch: [0.62, 0.78] }], ['settle', 'b', 0.16, 300, 900, 1.2, { pitch: [1, 1.2] }]] },
  ossuary_past: { hall: 3000, loops: [['monks', 0.3, 0.12, { z: [0, 0.55, 2600, 1] }], ['candles', 0.2, -0.1]], gap: [6, 15], once: [
    ['door', 'b', 0.2, 900, 1700, 2], ['drip', 'b', 0.12, 500, 1100, 2, { pitch: [0.9, 1.05] }], ['settle', 'b', 0.12, 400, 900, 1]] },
});
const MUSIC_OF = { eshville_now: 'village_burning', eshville_past: 'village_past', graveyard_now: 'graveyard_mist', graveyard_past: 'graveyard_mist', ossuary_now: 'ossuary_now', ossuary_past: 'ossuary_past', rosehill_now: 'hill_now', rosehill_past: 'hill_past', convent_now: 'convent_now', convent_past: 'convent_past', inn_now: 'table_warm', west_now: 'west_now', west_past: 'west_past', forge_now: 'forge_now', forge_past: 'forge_past' };
/** the room where time stands: no bed, no foot, one held note (until its people have gone) */
const STILL_HALL = [7600, 9100];
const BOSS_TUNE = { banshee_queen: ['boss_banshee', 'queen_sent'], elsebeth: ['boss_bride', 'elsebeth_sent'], gareth: ['boss_gareth', 'p4_gareth_sent', 'boss_captain'] };   // (the third word: the story's own name for the same tune, left as it is)
/** how loud the bed (b) and the music (m) stand by what goes on. dialog: -5 dB. The music waits a little back while he walks (-1.5 dB) and comes to its full level in a big fight */
export const LEVELS = Object.freeze({ walk: { b: 1, m: 0.84 }, fight: { b: 0.8, m: 1 }, dialog: { b: 0.56, m: 0.47 }, pause: { b: 0.4, m: 0.6 }, kneel: { b: 0.06, m: 0 }, bell: { b: 0.2, m: 0.3 }, away: { b: 0, m: 0.84 }, passage: { b: 0.14, m: 0.84 } });

const MEAL = [['mug', 0.5, 0.15, [8230, 60, 1110]], ['spoon', 0.5, 0.35, [8420, 60, 1110]], ['laugh', 0.4, 0.5, [8560, 70, 1130]], ['spoon', 0.45, 0.95, [8180, 60, 1110]], ['mug', 0.45, 1.3, [8480, 60, 1110]]];
const sideOf = (s) => (s < 0 ? -1 : 1) * clamp(Math.abs(s) * 1.6, 0.6, 0.9);   // (he stands beside the bell: its side is made plain)
const lerpAt = (T, x) => { if (x <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (x < T[i][0]) { const a = T[i - 1], b = T[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return T[T.length - 1][1]; };

/** the seam: the last 80 ms before the loop's end turn into the 80 ms that stand before its start in the same file (they are the same sound; the coder's noise makes them differ),
 *  so the sample after the jump is the one that followed in the decoded file: no step, no click. d = the decoded samples, changed in place, once */
export function sealLoop(d, rate, from, len) { const a = Math.round(from * rate), b = Math.round((from + len) * rate), w = Math.min(a, Math.round(0.08 * rate)); for (let i = 1; i <= w; i++) { const u = 0.5 + 0.5 * Math.cos(Math.PI * (i - 1) / w); d[b - i] = d[b - i] * (1 - u) + d[a - i] * u; } return [a / rate, b / rate]; }

export class Ambience {
  constructor(sc) {
    this.sc = sc; this.bank = null; this.out = null; this.eng = null; this.area = null; this.def = null; this.t = 0; this.next = 4; this.q = [];
    this.bed = []; this.old = []; this.places = []; this.near = []; this.once = []; this.hist = ''; this.ground = new Ground(); this.gW = null;
    this.mode = ''; this.modeT = 0; this.bellT = 0; this.bossT = 0; this.idleT = 0; this.lastMusic = ''; this.gait = new Float64Array(96); this.gaitE = new Array(96).fill(null); this.walkers = new Map(); this.bad = 0;
    this.F = {}; this.stir = 1; this.hush = false; this.mK = 1; this.gorge = 0; this.mealT = 0; this.did = ''; this.stat = { ms: 0, max: 0, n: 0, voices: 0, peak: 0, once: 0 }; this.told = new WeakSet(); this.annT = 0;
    this.anvil = new Anvil(); this.iron = new IronWatch(); this.p4 = false; this.w4 = true;   // PIECE 4
  }
  // ── engine side ──
  _ready() {
    const e = audio.eng; if (!e || !e.sfxG || !e.ctx) return false;
    if (this.eng !== e) {
      this._drop(); this.eng = e; const c = e.ctx; this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(e.sfxG);
      this.bank = new V2Bank(BED_DIR); this.bank.ctx = c; this.bank.rate = this.bank.lazyRate = c.sampleRate > BED_RATE ? BED_RATE : 0; this.bank.index(); this.def = null; this.mode = '';
      feel.tap('bell.toll', () => { this.bellT = 1; }); feel.tap('clasp_open', () => this._hush(0.1)); feel.sound.ground = this.reads = (p) => this.ground.at(p);
    }
    return !!this.bank.ix;
  }
  /** PIECE 4: the feel module's bank (the samples of chapter 5 lie there) */
  bankN() { return feel.sound.bank; }
  /** PIECE 4: bed and music hold their breath with everything else (the captain's clasp), then come back to where they stood */
  _hush(sec) { const e = this.eng; if (!e || !this.out) return; const t = e.ctx.currentTime, L = LEVELS[this.mode] ?? LEVELS.walk; for (const [g, v] of [[this.out, L.b], [e.musicIn, L.m * this.mK], [e.musicRev, L.m * this.mK]]) if (g) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.006); g.gain.setTargetAtTime(v, t + sec, 0.12); } }
  /** PIECE 4: one event of the rules (PLAY_API 21) -> its sound. The scene's event hook calls it: this.amb.event(name, a, b) -> the row played or null */
  event(name, a, b) { if (this.dead || this.sc.owner || !this.eng || !(this.sc.host?.piece >= 4 || this.sc.area?.test)) return null; return ironEvent(this.sc, name, a, b); }
  /** PIECE 4: the plate has turned: the strokes that are left, now -> seconds until they have rung (the story's step reliefTell) */
  tell() { return this.anvil.tell(this); }
  /** the names an area needs from the bed files */
  _names(id, set) { const D = BEDS[id]; if (!D) return; for (const l of D.loops) set.add(l[0]); if (id === this.area?.id) for (const p of this.places) set.add(p.name); for (const o of D.once) if (o[1] === 'b') set.add(o[0]); if (D.more) for (const n of D.more) set.add(n); }
  _keep(area) {
    const set = new Set(), B = this.bank; this._names(area.id, set); if (area.spawns && !area.id.endsWith('_past')) set.add('sob'); if (area.twin) this._names(area.twin, set);
    if (area.id === 'ossuary_now') set.add('candles');
    if (area.id === 'eshville_past') set.add('blaze');   // (what the places of the other night need)
    for (const n of [...B.smp.keys()]) if (!set.has(n) && B.smp.get(n) !== undefined) { for (const f of B.ix.sfx[n].f) B.files.delete(f); B.smp.delete(n); }
    this.q = [...set].filter((n) => !B.smp.has(n)); const D = BEDS[area.id]; if (D) for (const o of D.once) if (o[1] === 'o') this.q.push('*' + o[0]);   // fetched one a pass (_fetch): twenty at once held a frame for tens of ms
  }
  _fetch() { const n = this.q.shift(), o = this.eng.v2; if (n[0] !== '*') this.bank.load([n]).catch(() => {}); else if (o && o.ix) o.load([n.slice(1)]).catch(() => {}); }
  /** decoded bytes held now */
  bytes() { let n = 0; if (this.bank) for (const m of this.bank.smp.values()) if (m) for (const b of m.bufs) n += b.buf.length * 4; return n; }
  /** side (-1 .. 1) of a point on the screen */
  _side(x, y, z) { const L = feel.sound.L, dx = x - L.px, dy = y - L.py, dz = z - L.pz, d = Math.max(1, dx * L.fx + dy * L.fy + dz * L.fz); return clamp((dx * L.rx + dz * L.rz) / (d * L.tan), -1.2, 1.2) * 0.7; }
  _voice(name, loop, pan, lp, rate) {
    const m = this.bank.sample ? this.bank.smp.get(name) : null; if (!m) return null;
    const c = this.eng.ctx, b = m.bufs[0].buf, src = c.createBufferSource(), g = c.createGain(), q = this.bank.ix.sfx[name].loop; let last = g, f = null, p = null;
    if (loop && !m.seam) m.seam = sealLoop(b.getChannelData(0), b.sampleRate, q[0], q[1]);   // (before the buffer is given to a source: later changes are not heard)
    src.buffer = b; src.playbackRate.value = rate; g.gain.value = 0; src.connect(g);
    if (loop) { src.loop = true; src.loopStart = m.seam[0]; src.loopEnd = m.seam[1]; }
    if (lp > 0) { f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = lp; last.connect(f); last = f; }
    if (c.createStereoPanner) { p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); last.connect(p); last = p; }
    last.connect(this.out); src.start(c.currentTime, loop ? q[0] + R() * q[1] : 0);
    return { name, src, g, f, p, last, end: 0, lvl: 0 };
  }
  _end(v, fade) { const c = this.eng.ctx, t = c.currentTime; v.end = t + fade * 4; try { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, fade); v.src.stop(v.end); } catch { /* stopped */ } v.src.onended = () => { try { v.last.disconnect(); } catch { /* gone */ } }; }
  /** everything off at once, nothing left behind */
  _drop() {
    const all = [...this.bed, ...this.old, ...this.near.map((p) => p.v), ...this.once]; this.bed.length = this.old.length = this.once.length = this.near.length = 0; for (const p of this.places) p.v = null;
    for (const v of all) if (v) { try { v.src.stop(); } catch { /* stopped */ } try { v.last.disconnect(); } catch { /* gone */ } }
    if (this.out) { try { this.out.disconnect(); } catch { /* gone */ } this.out = null; }
  }
  release() {
    const e = this.eng; try { this._drop(); } catch { /* no audio */ }
    if (e) { try { const t = e.ctx.currentTime; for (const g of [e.musicIn, e.musicRev]) if (g) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(1, t, 0.1); } } catch { /* closed */ } feel.tap('bell.toll', null); feel.tap('clasp_open', null); }
    if (e && feel.sound.ground === this.reads) feel.sound.ground = null;   // (only its own: the picture behind the title is let go after the game has begun)
    this.bank = null; this.eng = null; this.area = null; this.def = null; this.places.length = 0; this.ground.quiet = null; this.dead = true;
  }
  // ── the area ──
  _enter(area) {
    this.did = 'enter ';
    const sc = this.sc, D = BEDS[area.id] ?? null, cross = !!(sc.cx && sc.cx.on), B = cross ? sc.cx.bell : null;
    for (const v of this.bed) { this._end(v, cross ? 0.35 : 0.25); this.old.push(v); } this.bed.length = 0;
    for (const p of this.near) if (p.v) { this._end(p.v, 0.12); p.v = null; } this.near.length = 0;
    this.area = area; this.def = D; this.ready = false; this.next = 2.5 + R() * 3; this.hall = 1; this.placeT = cross ? 1.4 : 0.4; this.from = B ? sideOf(this._side(B[0], B[1] ?? 0, B[2])) : null;
    this.places = placesOf(area); this._keep(area); this.walkers.clear(); this.gaitE.fill(null); this.gorge = 0; this.stir = 1; this.hush = false;
    this.p4 = sc.host?.piece >= 4 && (!!D?.p4 || area.test === true || area.id === 'eshville_now' || area.id === 'inn_now'); this.w4 = false; this.anvil.reset();   // (its samples are fetched as soon as chapter 5 has begun: behind the loading screen and in the first second after it)
  }
  /** start the bed's loops once their files are here */
  _beds() {
    const D = this.def; if (!D || this.ready) return; const l = D.loops[this.bed.length], t = this.eng.ctx.currentTime;   // one a pass
    if (!l) { this.ready = true; return; } if (!this.bank.smp.get(l[0])) { if (this.bank.smp.has(l[0]) && this.bank.smp.get(l[0]) === null) this.ready = true; return; }
    this.did += 'beds'; { const v = this._voice(l[0], true, this.from !== null ? this.from : l[2], 0, 1); if (!v) return; v.l = l; if (this.from !== null && v.p) v.p.pan.setTargetAtTime(l[2], t + 0.5, 0.9); this.bed.push(v); }   // a night that comes over a crossing enters from the side of the bell its wave spreads from, then stands around him
  }
  _level(v, h) {
    const l = v.l, m = l[3]; let k = l[1];
    if (m) {
      if (m.x) k *= lerpAt(m.x, h.x); if (m.zs) k *= lerpAt(m.zs, h.z); if (m.from) { const dx = m.from[0] - h.x, dz = m.from[1] - h.z, u = clamp(1 - Math.sqrt(dx * dx + dz * dz) / m.from[2], 0, 1); k *= 0.4 + 0.6 * u; }
      if (m.k) k *= m.k(this, h);
      if (m.z) { const [z0, k0, z1, k1] = m.z, u = clamp((h.z - z0) / (z1 - z0), 0, 1); k *= k0 + (k1 - k0) * u * u; }
      if (m.song && (this.sung || this.awake || h.z > (this.def.hall ?? 1e9) - 120)) k = 0;   // her far song stops where she is, and for good once she is sent
    }
    if (this.p4) { if (this.anvil.still > 0 && l[0] !== 'deep') k = 0; else if (this.anvil.n > 0 && this.area.id === 'eshville_now') k *= 0.62 + 0.38 * clamp(h.x / 1800, 0, 1); }   // Gareth has laid the hammer down: for two seconds only the deep
    return k * this.hall;
  }
  tick(dt) {
    if (this.dead || this.sc.owner) return;   // (owner = the picture behind the title screen: silent, its tune and its bell are its own)
    try {
      const h = this.sc.sim?.hero; if (h && this.eng && this.sc.ready && dt > 0) this._others(dt, h);
      if (this.bellT > 0) this.bellT -= dt; if (h && this.eng && this.p4 && this.sc.ready && dt > 0) { const ct = this.eng.ctx.currentTime; if (!this.w4 && (this.def?.p4 || this.area?.test || this.anvil.begun(this.sc))) this.w4 = feel.warm4(); this.iron.tick(this.sc, h, dt); if (this.out) this.anvil.tick(this, this.sc, h, ct); this.anvil.frame(ct); }
      if ((this.t += dt) < STEP && !(this.bellT > 0.9)) return;
      const a = performance.now(), d = this.t; this.t = 0; this._work(d); const ms = performance.now() - a; const S = this.stat; S.ms += ms; S.n++; if (ms > S.max) { S.max = ms; S.at = this.did; } this.did = '';
    } catch (e) { if (this.bad++ < 3) console.warn('[v2g] ambience:', String(e?.message ?? e)); }
  }
  _work(d) {
    const sc = this.sc; if (!this._ready()) return;
    const area = sc.area, h = sc.sim?.hero, c = this.eng.ctx, t = c.currentTime, cx = sc.cx;
    if (area && area.W && area.W !== this.gW) { this.gW = area.W; this.ground.build(area); }
    if (area && sc.ready && h && area !== this.area) { if (this.area && area.id === this.area.id) { this.area = area; this.places.forEach((p) => { if (p.v) this._end(p.v, 0.12); }); this.near.length = 0; this.places = placesOf(area); } else this._enter(area); }
    // what goes on
    const E = sc.sim?.enemies ?? []; let act = 0, elite = false, queen = null, kneel = false;
    for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.dead || e.state === 'dead') continue; if (e.def.boss) { queen = e; if (e.kneel > 0) kneel = true; } if (e.active && !e.buried && !e.fleeHold) { act++; if (e.def.elite || e.def.boss) elite = true; } }
    const modal = sc.hud?.modal ?? null, ph = cx && cx.on ? cx.phase : '';
    const mode = !sc.ready || !h ? (ph === 'passage' || ph === 'ring' ? 'passage' : 'away') : modal === 'pause' ? 'pause' : modal === 'end' ? 'away' : ph === 'passage' ? 'passage' : sc.fadeTo > 0 && !cx?.on ? 'away' : kneel ? 'kneel' : this.bellT > 0 ? 'bell' : modal === 'dialog' ? 'dialog' : act >= 4 || elite ? 'fight' : 'walk';
    if (mode !== this.mode) {
      const L = LEVELS[mode], up = mode === 'walk' && this.mode === 'fight' ? 2.2 : mode === 'bell' ? 0.03 : mode === 'fight' ? 0.7 : ph === 'reveal' ? 0.55 : 0.3; this.mode = mode;
      this.out.gain.cancelScheduledValues(t); this.out.gain.setTargetAtTime(L.b, t, up);
      for (const g of [this.eng.musicIn, this.eng.musicRev]) if (g) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(L.m * this.mK, t, up); }
    }
    if (this.area && h) this._night2(sc, h, d, t);
    this.sung = !!sc._flagFn?.('queen_sent'); this.awake = !!queen && queen.active && !queen.fleeHold;
    this._music(sc, d, mode, queen, ph);
    if (!this.area || !this.def || !h || !sc.ready) { this._sweep(t); return; }
    if (this.q.length) this._fetch(); this._beds();
    const waits = this.def.hall !== undefined && h.z > this.def.hall && !this.sung && !(queen && queen.active) ? 0.3 : 1;   // her hall holds its breath before she comes
    this.hall += (waits - this.hall) * Math.min(1, d * 1.5);
    for (let i = 0; i < this.bed.length; i++) { const v = this.bed[i], k = this._level(v, h); if (Math.abs(k - v.lvl) > 0.004 || (k === 0 && v.lvl !== 0)) { v.g.gain.setTargetAtTime(k, t, v.lvl === 0 ? 0.5 : 0.4); v.lvl = k; } }
    if (this.placeT > 0) this.placeT -= d; else this._placed(h, t);
    if (mode === 'walk' && this.hall > 0.9 && (this.next -= d) <= 0) { const G = this.def.gap; this.next = G[0] + R() * (G[1] - G[0]); this._single(h, t); }
    if (mode === 'walk' || mode === 'fight') this._announce(E, h, d);
    this._sweep(t);
  }
  /** PIECE 2: the hall that stands still, the gorge that takes the tune away, the inn where it is only heard through the talk */
  _night2(sc, h, d, t) {
    this.F = sc.worldFlags ?? this.F; const id = this.area.id; if (this.mealT > 0) this.mealT -= d; let k = 1;
    if (id === 'convent_now') { this.hush = !this.F.stilled_freed && h.x > STILL_HALL[0] && h.x < STILL_HALL[1]; const to = this.hush && this.mealT <= 0 ? 0 : 1; this.stir += (to - this.stir) * Math.min(1, d * (to ? 5 : 2.4)); if (this.stir < 0.01) this.stir = 0; if (this.hush) k = 0; if (this.ground.quiet === null) this.ground.quiet = this.still ??= (p) => this.hush && this.mealT <= 0 && p.x > STILL_HALL[0]; }
    else { this.hush = false; this.ground.quiet = null; if (id === 'inn_now') k = 0.36; else if (id === 'rosehill_now') { if (this.gorge === 0 && h.z > 900 && h.z < 1330 && !this.F.bridge_bell) this.gorge = 1; if (this.gorge === 1 && (this.bellT > 0 || h.z > 1400)) this.gorge = 2; if (this.gorge === 1) k = 0; }
      else if (this.p4) k = id === 'forge_past' ? (sc._flagFn?.('p4_chain_cut') ? 0 : 1) : id === 'forge_now' ? (this.anvil.still > 0 ? 0 : sc.host?.musicId === 'forge_now' ? 0.5 : 1) : id === 'eshville_now' && this.anvil.n > 0 ? 0.62 + 0.38 * clamp(h.x / 1800, 0, 1) : 1; }   // PIECE 4: no music in the forge of 1697 once the chain is cut; the fight's own tune waits for the two seconds of the deep; until the captain the forge's tune stands at half its level; at the west gate of the village the tune makes room for the far hammer
    if (k === this.mK) return; const up = k > this.mK; this.mK = k; const L = LEVELS[this.mode]; if (L) for (const g of [this.eng.musicIn, this.eng.musicRev]) if (g) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(L.m * k, t, up ? 1.3 : 0.7); }
  }
  /** his ring moves the stopped hour on: for two seconds the supper is heard again (cups, spoons, one laugh) */
  meal() {
    if (this.mealT > 0 || !this.eng || !this.area || this.dead) return; this.mealT = 2; const h = this.sc.sim?.hero; if (!h) return; const t = this.eng.ctx.currentTime, P = MEAL;
    try { for (const m of P) this._fire(m[0], 'b', m[1], 0, 1400, null, h, t + m[2], m[3]); } catch { /* no audio */ }
  }
  _sweep(t) {
    for (const A of [this.old, this.once]) for (let i = A.length - 1; i >= 0; i--) if (A[i].end <= t) A.splice(i, 1);
    const n = this.bed.length + this.old.length + this.once.length + this.near.length; this.stat.voices = n; if (n > this.stat.peak) this.stat.peak = n;
  }
  /** sounds tied to a place: the nearest six within their reach */
  _placed(h, t) {
    const P = this.places, N = this.near; let far = -1;
    for (let i = 0; i < P.length; i++) { const p = P[i], dx = p.x - h.x, dy = p.y - h.y, dz = p.z - h.z; p.d = Math.sqrt(dx * dx + dy * dy * 0.5 + dz * dz) / p.reach; }
    for (let i = N.length - 1; i >= 0; i--) { const p = N[i]; if (p.d > 1.12) { this._end(p.v, 0.2); p.v = null; N.splice(i, 1); } }
    for (let i = 0; i < P.length; i++) {
      const p = P[i]; if (p.v || p.d > 1 || !this.bank.smp.get(p.name)) continue;
      if (N.length + this.old.length >= MAX_PLACED) { far = 0; for (let j = 1; j < N.length; j++) if (N[j].d > N[far].d) far = j; if (!N.length || N[far].d < p.d + 0.12) continue; this._end(N[far].v, 0.06); this.old.push(N[far].v); N[far].v = null; N.splice(far, 1); }
      const v = this._voice(p.name, true, this._side(p.x, p.y, p.z), 9000, p.rate); if (!v) continue; this.did = 'place'; p.v = v; N.push(p); break;
    }
    for (let i = 0; i < N.length; i++) {
      const p = N[i], v = p.v, u = clamp(1 - p.d, 0, 1), k = p.g * u * u * (0.35 + 0.65 * u);
      if (Math.abs(k - v.lvl) > 0.006) { v.g.gain.setTargetAtTime(k, t, 0.12); v.lvl = k; if (v.f) v.f.frequency.setTargetAtTime(900 + 8000 * u, t, 0.12); }
      if (v.p) { const s = this._side(p.x, p.y, p.z) * (0.4 + 0.6 * Math.min(1, p.d * 3)); if (!(Math.abs(s - v.s) < 0.02)) { v.p.pan.setTargetAtTime(s, t, 0.1); v.s = s; } }
    }
  }
  /** one rare sound: weighted, never the same twice running; at its place if it has one, else somewhere round him */
  _single(h, t) {
    if (this.once.length >= MAX_ONCE || this.old.length) return; const O = this.def.once; let sum = 0;
    for (const o of O) sum += this._can(o, h) ? o[5] : 0; if (!(sum > 0)) return;
    let r = R() * sum, o = null; for (const q of O) { if (!this._can(q, h)) continue; r -= q[5]; if (r <= 0) { o = q; break; } } if (!o) return;
    this._fire(o[0], o[1], o[2], o[3], o[4], o[6], h, t);
  }
  _can(o, h) { if (o[0] === this.hist) return false; const x = o[6]; if (x && x.until !== undefined && this.sc._flagFn?.(x.until)) return false; return !(x && (x.at || x.mesh)) || !!this._spot(x, o[4], h); }
  _spot(x, far, h) { const A = x.at ?? (this.area._amb ??= {})[x.mesh] ?? (this.area._amb[x.mesh] = this.area.stage.parts.filter((p) => p.mesh === x.mesh).map((p) => [p.x, (p.y ?? 0) + (x.y ?? 0), p.z])); let b = null, bd = far * far; for (const q of A) { const dx = q[0] - h.x, dz = q[2] - h.z, d = dx * dx + dz * dz; if (d < bd) { bd = d; b = q; } } return b; }
  _fire(name, bank, g, near, far, x, h, t, at = null) {
    const old = bank === 'o', m = old ? this.eng.v2?.sample(name) : bank === 'n' ? feel.sound.bank?.sample(name) : this.bank.smp.get(name); if (!m || !m.bufs?.length) return null;
    const q = at ?? (x && (x.at || x.mesh) ? this._spot(x, far, h) : null); let d, pan;
    if (q) { d = Math.hypot(q[0] - h.x, q[2] - h.z); pan = this._side(q[0], q[1], q[2]); g *= clamp(1 - d / far, 0, 1) ** 0.7; } else { d = near + R() * (far - near); pan = (0.3 + 0.6 * R()) * (R() < 0.5 ? -1 : 1); g *= clamp(1.25 - 0.5 * (d - near) / Math.max(1, far - near), 0.5, 1.25); }
    const c = this.eng.ctx, i = (R() * m.bufs.length) | 0, b = m.bufs[i], src = c.createBufferSource(), a = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner ? c.createStereoPanner() : null, rate = x?.pitch ? x.pitch[0] + R() * (x.pitch[1] - x.pitch[0]) : 0.96 + 0.08 * R();
    src.buffer = b.buf; src.playbackRate.value = rate; a.gain.value = g * (old ? m.g ?? 1 : 1); f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = clamp(11000 * Math.pow(400 / Math.max(400, d), 1.2), 1300, 11000);
    src.connect(a); a.connect(f); let last = f; if (p) { p.pan.value = clamp(pan, -0.95, 0.95); f.connect(p); last = p; } last.connect(this.out); src.start(t, b.off);
    const v = { name, src, last, end: t + (b.buf.duration - b.off) / rate }; src.onended = () => { try { last.disconnect(); } catch { /* gone */ } }; this.once.push(v); this.hist = name; this.stat.once++; this.lastOnce = { name, d: Math.round(d), pan: +pan.toFixed(2), g: +g.toFixed(3) }; return v;
  }
  /** those who are not seen yet are heard first, from their side: bones that shift, a wing, a sob (one at a time, once each) */
  _announce(E, h, d) {
    if ((this.annT -= d) > 0) return;
    for (let i = 0; i < E.length; i++) {
      const e = E[i]; if (e.dead || e.state === 'dead' || e.active || this.told.has(e) || e.def.boss) continue; const dx = e.x - h.x, dz = e.z - h.z, q = dx * dx + dz * dz; if (q > 820 * 820 || q < 240 * 240 || Math.abs(e.y - h.y) > 220) continue;
      this.told.add(e); if (this.once.length >= MAX_ONCE || this.old.length) return; const m = e.def.material, k = e.kind; this.annT = 3 + R() * 2; const at = [e.x, e.y + 60, e.z], t = this.eng.ctx.currentTime;
      if (e.empty === true) return; if (e.def.iron === true || k === 'chain_smith') { this._fire('plates_rattle', 'n', 0.24, 0, 1100, { pitch: k === 'chain_smith' ? [0.6, 0.7] : [0.78, 0.96] }, h, t, at); return; }   // PIECE 4: plates that shift, before one sees them
      if (m === 'bone') this._fire('bone_rattle', 'o', 0.26, 0, 1100, { pitch: [0.82, 1] }, h, t, at); else if (k === 'bat') this._fire('wing_flap', 'o', 0.3, 0, 1100, { pitch: [1.2, 1.5] }, h, t, at);
      else if (m === 'ghost') this._fire('sob', 'b', 0.22, 0, 1100, { pitch: [0.96, 1.06] }, h, t, at); else if (m === 'armor') this._fire('chain', 'b', 0.24, 0, 1100, { pitch: [0.6, 0.7] }, h, t, at);
      return;
    }
  }
  /** the steps of the others: an enemy that walks (its gait passes a foot), a person the story moves */
  _others(dt, h) {
    const E = this.sc.sim.enemies, G = this.gait, W = this.gaitE, n = Math.min(E.length, 96);
    for (let i = 0; i < n; i++) {
      const e = E[i], g = e.gait; if (W[i] !== e) { W[i] = e; G[i] = g; continue; } const o = G[i]; if (g === o) continue; G[i] = g;
      if (!((o < 0.5 && g >= 0.5) || g < o - 0.3) || e.dead || e.def.fly || e.def.floats || !e.active) continue;
      const dx = e.x - h.x, dz = e.z - h.z, q = dx * dx + dz * dz; if (q > 640000) continue;
      if (e.kind === 'gareth') { feel.play('gareth.step', e, q > 160000 ? 0.8 : 1); continue; } if (e.kind === 'chain_smith') { feel.play('step.iron', e, q > 160000 ? 0.7 : 1, 0.82); continue; }   // PIECE 4
      const m = e.def.material; feel.play(m === 'armor' ? 'step.iron' : m === 'bone' ? 'step.bones' : 'step.drag', e, q > 160000 ? 0.7 : 1);
    }
    const M = this.sc.host?.moves; if (M && M.length) for (let i = 0; i < M.length; i++) {
      const p = M[i].p; if (!p) continue; let w = this.walkers.get(p); if (!w) { w = { x: p.x, z: p.z, d: 30 }; this.walkers.set(p, w); } const dx = p.x - w.x, dz = p.z - w.z, q = Math.sqrt(dx * dx + dz * dz); w.x = p.x; w.z = p.z; if (q > 60) continue; w.d += q;
      if (w.d >= 58) { w.d = 0; const g = this.ground.at(p); feel.play(p.id === 'sera' || p.def?.id === 'sera' ? 'step.sera' : 'step.other', p, g === 0 ? 1 : 0.8); }
    }
  }
  // ── the music ──
  /** the tune of the place he goes to starts while the way there is still covered (a phone cannot hold two songs: the old one leaves, the new one is decoded under the fade) */
  _music(sc, d, mode, queen, ph) {
    const api = sc.host?.api; if (!api || !sc.host.STORY) return; const go = sc._go, to = go ? (go.same ? null : go.to) : ph === 'passage' ? sc.cx.to : null, id = typeof to === 'string' ? MUSIC_OF[to] : null;
    const mute = this.p4 && (to ?? sc.area?.id) === 'forge_past' && !!sc._flagFn?.('p4_chain_cut');   // PIECE 4: the forge of 1697 stays without a tune once the chain is cut
    if (id && this.lastTo !== to && !mute) { this.lastTo = to; if (id !== sc.host.musicId) api.music(id); } else if (!to) this.lastTo = null;
    if (!sc.ready || sc.hud?.modal) { this.bossT = 0; return; }
    const BT = queen ? BOSS_TUNE[queen.kid] : null;
    if (BT && queen.active && !queen.fleeHold && !(queen.kneel > 0) && !queen.knelled && queen.alpha > 0.5 && !sc._flagFn?.(BT[1])) { if ((this.bossT += d) > 1.5 && sc.host.musicId !== BT[0] && sc.host.musicId !== BT[2]) api.music(BT[0]); } else this.bossT = 0;   // she is awake again tonight: her tune comes back (it was left on the area's)
    if (sc.host.musicId == null) { if ((this.idleT += d) > 3 && !mute) { this.idleT = 0; api.music(MUSIC_OF[sc.area.id] ?? 'village_burning'); } } else this.idleT = 0;   // a save in the bell tower (it has no tune of its own) woke in silence
  }
  info() { const S = this.stat; return { area: this.area?.id ?? null, mode: this.mode, bed: this.bed.map((v) => [v.name, +v.lvl.toFixed(3)]), old: this.old.length, anvil: this.p4 ? this.anvil.info() : null, placed: this.near.map((p) => [p.id, p.v.name, +p.v.lvl.toFixed(3), +(p.v.s ?? 0).toFixed(2)]), once: this.once.map((v) => v.name), last: this.lastOnce ?? null, voices: S.voices, peak: S.peak, singles: S.once, bytes: this.bytes(), ms: S.n ? +(S.ms / S.n).toFixed(3) : 0, max: +S.max.toFixed(2), maxAt: S.at ?? '', bad: this.bad }; }
}

/** the places of an area that sound: fires (those that stand together are one), candles, the forge */
export function placesOf(area) {
  const F = [], out = [];
  for (const a of area.anchors ?? []) if (a.kind === 'fire') {
    const s = a.size ?? 1; let q = F.find((p) => Math.hypot(p.x - a.x, p.z - a.z) < 190 && (p.s >= 0.9) === (s >= 0.9)); if (q) { const n = q.n + 1; q.x += (a.x - q.x) / n; q.y += (a.y - q.y) / n; q.z += (a.z - q.z) / n; q.n = n; q.s = Math.max(q.s, s); } else F.push({ id: a.id, x: a.x, y: a.y ?? 0, z: a.z, s, n: 1 });
  }
  for (const f of F) { const big = f.s >= 0.9; out.push({ id: f.id, name: big ? 'blaze' : 'fire', x: f.x, y: f.y, z: f.z, reach: big ? 900 : 420, g: big ? 0.75 + 0.12 * Math.min(3, f.n - 1) : 0.42, rate: big ? 0.92 + R() * 0.12 : 0.95 + R() * 0.12 }); }
  if (area.id.startsWith('eshville')) out.push({ id: 'forge', name: 'fire', x: 2760, y: 40, z: 290, reach: 440, g: area.era === 'past' ? 0.6 : 0.3, rate: 0.82 });
  if (area.id === 'inn_now') for (const p of area.stage?.parts ?? []) if (p.mesh === 'hearth') { out.push({ id: 'hearth', name: 'fire', x: p.x, y: 30, z: p.z, reach: 520, g: 0.4, rate: 1 }); break; }
  if (area.id === 'ossuary_past') { let n = 0; for (const p of area.stage?.parts ?? []) if (p.mesh === 'candles' && n < 14) { n++; out.push({ id: 'candles' + n, name: 'candles', x: p.x, y: p.y ?? 0, z: p.z, reach: 260, g: 0.36, rate: 0.92 + R() * 0.16 }); } }
  for (const p of out) { p.d = 9; p.v = null; }
  return out;
}
