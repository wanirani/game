// PIECE 4 (SOUND): THE ANVIL - one voice for the whole chapter (docs/v2/PIECE4.md 10.7, docs/v2/SOUND_FEEL.md 22). As many strokes as brothers still stand: one every ANVIL.beat s, then ANVIL.pause s of silence.
//   strokesLeft(sc)   7 .. 0: the scene's own answer first (host.strokes()), else counted here from the flags. The one place that knows it
//   Anvil             game/ambience.js owns one and calls tick() eight times a second; the strokes themselves lie on the audio clock, so a frame that is late moves none of them
//     tell()          a new round begins now (a plate has turned): -> seconds until its last stroke has rung. For the story's step reliefTell
//     onStroke        null | (i, n, level) => {}   called on the frame a stroke sounds: dust from the beams, a shake of the picture
//     info()          what one hears: { n, i, db, lp, count, rounds: the length of the last rounds }
// A relief takes one stroke away in that very round: n is asked again before every stroke. Under each stroke lies the note of one brother (DAWN_SCALE); who has gone takes his note with him. The seventh is the captain's: the anvil's own D.
import { DAWN_SCALE } from './table.js';

export const BROTHERS = Object.freeze(['rolf', 'ian', 'dit', 'bern', 'loren', 'markus']), SENT = Object.freeze(BROTHERS.map((b) => 'p4_' + b + '_sent'));
export const ANVIL = Object.freeze({ beat: 1.1, pause: 3, ahead: 0.4, first: 0.7, note: 0.3, still: 2 });
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** how many strokes one hears: 7 less one for each brother who has gone, none once the captain has laid the hammer down */
export function strokesLeft(sc) {
  const H = sc.host; if (!H || !(H.piece >= 4)) return 0;
  if (typeof H.strokes === 'function') { const v = H.strokes(); if (v >= 0) return Math.min(7, v | 0); }
  if (H.st?.isDone?.('ev6_captain')) return 0; let n = 7; for (let i = 0; i < 6; i++) if (sc._flagFn?.(SENT[i])) n--; return n;
}
/** where one hears it and how: O.on, O.db (0 = the file as it is), O.lp Hz, O.x O.y O.z = where it comes from. Far at the west gate, nearer with every place, close at the furnace; behind a wall it is darker and quieter, never gone */
export function anvilPlace(area, h, O) {
  O.on = true; const id = area.id;
  if (id === 'eshville_now') { const u = clamp((h.x - 300) / 4200, 0, 1); O.db = -16.5 - 6 * u; O.lp = 1000 - 250 * u; O.x = -200; O.y = 60; O.z = 170; }
  else if (id === 'inn_now') { O.db = -25; O.lp = 620; O.x = h.x - 300; O.y = h.y; O.z = h.z; }
  else if (id === 'west_now') { const u = clamp(h.z / 3000, 0, 1); O.db = -16 + 7 * u; O.lp = 1000 + 1200 * u * u; O.x = 1040; O.y = 0; O.z = 3100; }
  else if (id === 'forge_now') {
    const dx = 1500 - h.x, dy = -h.y, dz = 2070 - h.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), open = h.x > 860 && h.x < 2150 && h.z > 1100;   // (the rail and the hall itself look into the furnace; every other room has a wall between)
    O.db = -3 - 2.6 * d / 1000 - (open ? 0 : 1.2); O.lp = (1900 + 10000 * Math.exp(-d / 600)) * (open ? 1 : 0.85); O.x = 1500; O.y = 80; O.z = 2070;   // (the forge stands 300 higher than its sheet: the furnace hall is y 0)
 
  } else O.on = false;
  return O;
}

export class Anvil {
  constructor() { this.O = { on: false, db: -18.5, lp: 900.5, x: 0.5, y: 0.5, z: 0.5 }; this.area = null; this.n = 0; this.i = 0; this.next = 0.5; this.count = 0; this.rounds = []; this.who = new Int8Array(7); this.said = true; this.at = 0.5; this.level = 0.5; this.still = 0; this.stillTo = -9.5; this.seen = -9.5; this.heard = -9.5; this.src = null; this.src2 = null; this.onStroke = null; }
  /** is it to be heard at all: chapter 5 has begun, or its first morning stands before the door */
  begun(sc) { const H = sc.host; return !!H && H.piece >= 4 && !!(sc._flagFn?.('p4_open') || sc._flagFn?.('inn_night_1')); }
  reset() { this.i = 0; this.next = 0; this.area = null; this.still = 0; this.stillTo = -9.5; }
  /** a = the ambience (its engine and its way out), t = the clock of the sound: called every frame, it looks up ten times a second by that clock (the game's own runs slower where frames are slow) */
  tick(a, sc, h, t) {
    if (t - this.seen < 0.1 && t >= this.seen) return; this.seen = t; this.still = Math.max(0, this.stillTo - t); if (!this.begun(sc)) { this.n = 0; this.area = null; return; }
    const id = sc.area.id, P = anvilPlace(sc.area, h, this.O), n = P.on ? strokesLeft(sc) : 0;
    if (this.area !== id) { this.area = id; this.i = 0; this.next = t + ANVIL.first; } else if (n === 0 && this.n > 0) { this.still = ANVIL.still; this.stillTo = t + ANVIL.still; this._unsaid(t); }   // the hammer is down: for two seconds nothing but the deep
    this.n = n; if (n === 0) return;
    if (this.next < t - 0.4) this.next = t + 0.15;   // (the page slept, or he came back from the menu)
    if (this.next > t + ANVIL.ahead) return;
    if (this.i >= n) { this._close(); this.next += ANVIL.pause - ANVIL.beat; if (this.next > t + ANVIL.ahead) return; }
    if (this._stroke(a, sc, h, this.i, n, this.next)) { this.i++; this.count++; } this.next += ANVIL.beat; if (this.i >= n) { this._close(); this.next += ANVIL.pause - ANVIL.beat; }
  }
  _close() { this.rounds.push(this.i); if (this.rounds.length > 8) this.rounds.shift(); this.i = 0; }
  _stroke(a, sc, h, i, n, at) {
    const B = a.bankN(); if (!B) return false; const m = B.sample('anvil'), q = B.sample('anvil_note'); if (!m) return false;
    let k = 0; for (let b = 0; b < 6; b++) if (!sc._flagFn?.(SENT[b])) this.who[k++] = b; this.who[k++] = 6; const w = this.who[clamp(k - n + i, 0, 6)];   // (the last strokes are the captain's side of the row)
    const c = a.eng.ctx, P = this.O, last = w === 6, g = Math.pow(10, P.db / 20) * (last ? 1 : 0.9), f = c.createBiquadFilter(), o = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null;
    f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.value = P.lp; o.gain.value = g; f.connect(o); let out = o; if (p) { p.pan.value = clamp(a._side(P.x, P.y, P.z) * 0.6, -0.6, 0.6); o.connect(p); out = p; } out.connect(a.out);
    const s = this.src = c.createBufferSource(); this.src2 = null; s.buffer = m.bufs[0].buf; s.playbackRate.value = last ? 1 : 0.985 + 0.004 * w; s.connect(f); s.start(at, m.bufs[0].off);
    if (q) { const s2 = this.src2 = c.createBufferSource(), g2 = c.createGain(); s2.buffer = q.bufs[0].buf; s2.playbackRate.value = DAWN_SCALE[w]; g2.gain.value = ANVIL.note; s2.connect(g2); g2.connect(f); s2.start(at + 0.004, q.bufs[0].off); }
    s.onended = () => { setTimeout(() => { try { out.disconnect(); } catch { /* gone */ } }, 900); };
    this.at = at; this.level = g; this.said = false; this.wi = w; return true;
  }
  /** every frame: the picture may move with the stroke */
  frame(t) { if (!this.said && t >= this.at) { this.said = true; this.heard = this.at; if (this.onStroke !== null) try { this.onStroke(this.wi, this.n, this.level); } catch { /* a picture */ } } }
  /** a stroke that lies on the clock but has not sounded yet is taken back */
  _unsaid(t) { if (this.said || t >= this.at) return; try { this.src.stop(); this.src2?.stop(); } catch { /* it has begun */ } this.said = true; this.count--; }
  /** the new round stands clear of the strokes before it: two beats of silence, then n */
  tell(a) { if (!a.eng || this.area === null) return 0; const t = a.eng.ctx.currentTime; if (!this.said && t >= this.at) this.heard = this.at; this._unsaid(t); this.i = 0; this.n = this.O.on ? strokesLeft(a.sc) : 0; this.next = Math.max(t + 0.35, this.heard + 2 * ANVIL.beat); return this.next - t + this.n * ANVIL.beat; }
  info() { return { n: this.n, i: this.i, db: +this.O.db.toFixed(1), lp: Math.round(this.O.lp), count: this.count, rounds: this.rounds.slice(), still: +Math.max(0, this.still).toFixed(2) }; }
}
