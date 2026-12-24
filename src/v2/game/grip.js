// v2g - THE HOLD (PIECE 4, HOLD; docs/v2/PIECE4.md 10.4, ENGINE_API 16.3): the scene in which 「공격」 is no blow but a hand that holds the smith's wrist on the whip, and at last lets go.
// storyhost.js has one (host.grip). The story's steps: ['heldBy', { who }] the button belongs to the scene · ['hold', { max }] from here on letting go is the deed · ['heldBy', null] over.
//   1 presses from before the scene are nothing (index.js drops them while host.locks()); a thumb that already lies on the button holds
//   2 held = the whip is taut from his fists to the smith's wrist; 1.5 s without a touch count as held as well
//   3 the pages turn by themselves, no press hurries them (ui/dialog.js, while state.hold stands)
//   4 letting go too early: the whip slips a hand's breadth, sparks at the wrist; he may press again; nothing ends
//   5 the last word is said and the bell has struck: the button is the fire-pot, 「불씨통」
//   6 now a release is letting go; untouched it comes by itself after `max` s
// The picture is threeline.js (host.dir.line3): this file writes slack and slides, it draws nothing. st = what the HUD reads (state.hold): one object, written in place. Nothing is allocated in a tick.
import { input } from '../../core/input.js';
import { feel } from '../feel/index.js';
import { E } from '../fx/engine.js';
import { SPR } from '../fx/sprites.js';

export const GRIP = { free: 1.5, slide: 0.9, room: 11, slip: 1.6, open: 0.34, word: '불씨통' };   // s without a touch = held · px/s the three slide while the words are said · at most so many px (the film has used the rest of the 40) · px a slip costs · s the open hand is seen before the story goes on
const SPARKS = E({ sprite: SPR.STREAK, n: 9, spread: 0.9, speed: [70, 260], grav: 620, drag: 1.4, life: [0.18, 0.42], size: [3.4, 6], stretch: 2.4, c0: [3.4, 2.2, 0.9, 1], c1: [1.8, 0.5, 0.1, 0], min: 3 });
const W = [0.5, 0.5, 0.5], AT = { x: 0.5, y: 0.5, z: 0.5 };

export class Grip {
  constructor(host) { this.host = host; this.st = null; this.S = { k: 0.001, word: '' }; this.done = null; this.ph = ''; this.own = false; this.auto = false; this.free = 0.5; this.t = 0.5; this.max = 6; this.slack = 0.5; this.way = 0.5; this.slips = 0; this.log = []; }
  /** the button belongs to the scene from now on (o), or it is over (null) */
  heldBy(o) {
    if (!o) { this.release(); return; }
    this.st = this.S; this.S.k = 0; this.S.word = ''; this.ph = 'lines'; this.done = null; this.own = input.down('attack'); this.auto = false; this.free = 0; this.slack = this.own ? 0 : 0.35; this.way = 0; this.slips = 0; this.log.length = 0; this._say(this.own ? 'down' : 'begin'); this.host.sc._dropPresses?.();
  }
  /** the step waits: from here on letting go is the deed. -> false = nobody holds anything (the story goes on at once) */
  hold(o, done) {
    if (this.st === null) return false;
    this.done = done; this.ph = 'pot'; this.t = 0; this.max = o.max > 0 ? o.max : 6; this.S.word = GRIP.word; this.own = input.down('attack'); this._say('pot'); return true;
  }
  /** a load, a fall, another place, a new game: nothing is held any more, nobody waits */
  release() { this.st = null; this.ph = ''; this.done = null; this.S.word = ''; this.S.k = 0; this.own = false; }
  tick(dt) {
    if (this.st === null) return; const H = this.host, D = H.dir, L = D.line3 && D.line3.live ? D.line3 : null; D.gone = 0;   // (the picture of the three stays between the last word and the letting go: stagecam.js would give it back)
    const down = input.down('attack'), off = this.own && !down; if (this.ph === 'open') { this.slack += (1 - this.slack) * Math.min(1, dt * 14); if (L !== null) L.slack = this.slack; this.S.k = Math.max(0, this.S.k - dt * 4); if ((this.t += dt) >= GRIP.open) { const d = this.done; this.done = null; this.ph = 'over'; if (d !== null) d(); } return; }
    if (this.ph === 'over') return;
    if (down) { if (!this.own) { this.own = true; this._say('down'); if (this.slack > 0.5) this._snd('hook.haul', L, 0.6); } this.auto = false; this.free = 0; }
    else if (off) { this.own = false; this.free = 0; if (this.ph === 'pot') { if (input.released('attack')) { this._go('hand'); return; } } else { this.auto = false; this.slips++; this._say('slip'); this._slip(L); } }   // (a thumb lifted while the game stood in the pause is no letting go: he presses once more)
    else if (!this.auto && (this.free += dt) >= GRIP.free) { this.auto = true; this._say('taken'); }
    const held = down || this.auto; this.S.k += ((held ? 1 : 0.3) - this.S.k) * Math.min(1, dt * (held ? 5 : 9));
    this.slack += ((held ? 0 : 1) - this.slack) * Math.min(1, dt * (held ? 9 : 16)); if (this.slack < 0.004) this.slack = 0; if (L !== null) L.slack = this.slack;
    if (held && this.way < GRIP.room) { const s = GRIP.slide * dt; this.way += s; if (L !== null) { L.slide(s); L.tick(dt); } } else if (L !== null) L.tick(dt);
    if (this.ph === 'pot' && (this.t += dt) >= this.max) this._go('time');
  }
  /** his hand is open */
  _go(how) { this._say('letGo ' + how); this.ph = 'open'; this.t = 0; const H = this.host, L = H.dir.line3 && H.dir.line3.live ? H.dir.line3 : null; this._snd('hook.reel', L, 0.7); H.sc.fx?.feel.addTrauma(0.12); H.sc.emit('play.letGo', { by: 'whip', who: 'hadwin1', how }); }
  _slip(L) {
    const sc = this.host.sc; if (this.way < GRIP.room) { this.way += GRIP.slip; L?.slide(GRIP.slip); } sc.fx?.feel.addTrauma(0.1); this._snd('hook.back', L, 0.9); if (L === null) return;
    try { L.p.a3.fistPoint('R', W); const F = sc.fx?.particles, h = sc.sim.hero; if (F) F.emit(SPARKS, W[0], W[1], W[2], h.x - W[0] > 0 ? 0.7 : -0.7, 0.5, h.z - W[2] > 0 ? 0.7 : -0.7, 1, L.p.y); } catch { /* no hand yet */ }
  }
  _snd(name, L, v) { try { if (!feel.has(name)) return; let at = null; if (L !== null) { AT.x = L.p.x; AT.y = L.p.y + 80; AT.z = L.p.z; at = AT; } feel.play(name, at, v); } catch { /* no audio */ } }
  /** what happened, for the tools: [seconds of this scene, word] */
  _say(w) { if (this.log.length < 60) this.log.push([Math.round((this.host.sc.sim?.time ?? 0) * 100) / 100, w]); }
}
