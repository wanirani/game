// PIECE 4 (SOUND): which sound belongs to which event of the rules, and to which state of a thing that moves (docs/v2/SOUND_FEEL.md 22). Asked by game/ambience.js:
//   ironEvent(sc, name, a, b, c)   one event of the rules (PLAY_API 21) -> its row. Needs one line in the scene's event hook: `this.amb.event(name, a, b, c)`
//   IronWatch.tick(sc, h)          every frame: grates, breathing fires and the warmth of black iron have no event of their own; their states are read (sim.mv, e.glow) and a change is heard. Nothing is allocated
// Three voices of one kind at most: what comes nearer than GAP s after the same row is left out (rows that strike in groups).
import { feel } from './index.js';

const L = { x: 0, y: 0, z: 0 }, R = { x: 0, y: 0, z: 0 }, AT = { x: 0, y: 0, z: 0 }, last = new Map(), GAP = 0.07, NONE = Object.freeze([]);
const far = (p, h, r) => { const dx = p.x - h.x, dz = p.z - h.z; return dx * dx + dz * dz > r * r; };
function play(name, at, vol = 1, pitch = 1, gap = GAP) { const t = feel.sound.eng?.ctx.currentTime ?? 0, l = last.get(name); if (l !== undefined && t >= l && t - l < gap) return null; last.set(name, t); try { return feel.play(name, at, vol, pitch); } catch { return null; } }
const foe = (sc, id) => { const E = sc.sim.enemies; for (let i = 0; i < E.length; i++) if (E[i].id === id || E[i].kind === id || (E[i].brother !== undefined && E[i].brother === id)) return E[i]; return null; };

/** the rows of the smith's chain by the state it goes into (sim.chain.state) */
const CHAIN = { tell: 'hook_throw', out: 'hook.out', held: 'hook_shield', haul: 'hook.haul', reel: 'hook.reel', back: 'hook.back' };
/** -> the feel row that was played (it carries stop and shake where the sheet names them) or null */
export function ironEvent(sc, name, a, b) {
  const S = sc.sim; if (!S || !S.hero) return null; const h = S.hero;
  switch (name) {
    case 'hook': { const n = a !== null && a === S.chain ? CHAIN[b] : undefined; return n === undefined ? null : play(n, b === 'tell' ? (foe(sc, a.id) ?? h) : a); }
    case 'relief': return play('relief_note', foe(sc, a?.id) ?? h);
    case 'kneels': return play('ember.kneel', foe(sc, a?.id) ?? h);
    case 'risesAgain': return play('ember.rise', foe(sc, a?.id) ?? h);
    case 'shieldTurned': return play('ember.turned', foe(sc, a?.id) ?? h);
    case 'heat': return play('quench', h, 0.8, 1 + 0.06 * ((a?.n ?? 1) - 1));   // (the white iron he has struck: it spits; the blow itself is iron_glow)
    case 'heatDull': return play('iron_dull', h, 1.2);
    case 'plateShut': return play('plate.shut', h);
    case 'gustHeld': return play('gust.held', h);
    case 'rays': return typeof b === 'number' && b > 0 ? (feel.note('ray_light', b - 1, h, 0.55 + 0.09 * b)) : null;
    case 'clasp': return play(a?.shut ? 'clasp_shut' : 'clasp_open', foe(sc, a?.id) ?? h);
    case 'stroke': return play('anvil', h, 1);
    default: return null;
  }
}

/** states that nobody announces */
export class IronWatch {
  constructor() { this.mv = null; this.E = null; this.g = []; this.f = []; this.w = []; this.glow = new Float32Array(64); this.split = 0.5; this.split = 0; }
  tick(sc, h, d) {
    const S = sc.sim, mv = S.mv ?? null, E = S.enemies; if (mv !== this.mv) { this.mv = mv; this.g.length = this.f.length = this.w.length = 0; if (mv !== null) { for (const q of mv.grates ?? NONE) this.g.push(q.state); for (const q of mv.flames ?? NONE) this.f.push(q.state); for (const q of mv.heat ?? NONE) this.w.push(q.state); } }
    if (this.split > 0) this.split -= d;
    if (mv !== null) {
      const G = mv.grates ?? NONE, F = mv.flames ?? NONE, H = mv.heat ?? NONE;
      for (let i = 0; i < H.length; i++) { const q = H[i], s = q.state; if (s === this.w[i]) continue; this.w[i] = s; if (s === 'white') play('heat_rise', q.pt ?? h, 1.3, 1.12); }   // white: strike now
      for (let i = 0; i < G.length; i++) { const q = G[i], s = q.state; if (s === this.g[i]) continue; const was = this.g[i]; this.g[i] = s; if (!q.on || q.done || was === undefined || far(q, h, 900)) continue; AT.x = q.x; AT.y = (q.y ?? 0) + 60; AT.z = q.z; const n = s === 'warn' ? 'grate.warn' : s === 'down' ? 'grate_fall' : s === 'up' ? 'grate.up' : null; if (n !== null) play(n, AT); }
      for (let i = 0; i < F.length; i++) {
        const q = F[i], s = q.state; if (s === this.f[i]) { if (s === 'on' && q.split && this.split <= 0) this._split(q, h); continue; }
        const was = this.f[i]; this.f[i] = s; if (!q.on || q.done || was === undefined) continue; AT.x = h.x < q.x0 ? q.x0 : h.x > q.x1 ? q.x1 : h.x; AT.y = (q.y ?? 0) + 40; AT.z = q.z; if (far(AT, h, 1100)) continue;   // (it fills the whole width: it is where he is in it)
        if (s === 'warn') play('gust_warn', AT, 1, 1, 0.03); else if (s === 'on') play('gust', AT, 1, 1, 0.03);
      }
    }
    if (S.chain !== undefined && S.chain !== null) { const n = Math.min(E.length, 64); for (let i = 0; i < n; i++) { const e = E[i], w = e.glow > 0 ? e.glow : 0, o = this.glow[i]; this.glow[i] = w; if (w > 0 && o <= 0 && e.active && !e.dead && e.state === 'attack' && !far(e, h, 700)) play('heat_rise', e, 1, 1, 0.12); } }
  }
  /** the fire breaks on his shield: one half goes to the left of him, one to the right */
  _split(q, h) { this.split = 0.8; const l = feel.sound.L; L.x = h.x - l.rx * 170; L.z = h.z - l.rz * 170; R.x = h.x + l.rx * 170; R.z = h.z + l.rz * 170; L.y = R.y = h.y + 50; try { feel.play('gust.split', L, 1, 1); feel.play('gust.split', R, 1, 0.94); } catch { /* no audio */ } }
}
