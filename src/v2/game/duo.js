// v2g duo — WHO IS PLAYED, as the scene sees it (PIECE 2, SERA-SWAP; docs/v2/ENGINE_API.md 15.10, docs/v2/PIECE2.md 6, 7.3). The rules have their own half of it: src/v2/play/heroes.js (the kits, sim.setHero, sim.swapHero).
//   sc.duo.id        'kael' | 'sera': whose body the pad moves. Every place of the scene that used to say 'kael' asks here (sc.heroId is the same word)
//   play(id, done)   the story's step playAs: a black veil of VEIL s, under it the other body stands up, done() goes to the story while the veil falls. -> false = nothing to do (done is not called)
//   can(area)        may she be played here at all? (storyhost.js cans.playAs; tonight's convent only; her body and her staff are loaded)
// While she is played: the SAME Sim goes on (the fallen stay fallen, the candles stay lit, health is one row), her own person is away, the hunter stands as a person at the chapel's west door and holds it: she does not
// leave the room by it. She falls: she stands up in the chapel. A save says state.hero, and a load begins with her. Wherever she may not be played, whatever a save says, it is he who stands there.
import { KITS } from '../play/heroes.js';
import { groundAt } from '../b/world.js';

const HE = 'kael', SHE = 'sera', AREA = 'convent_now', VEIL = 0.4, DARK = 0.16, GRACE = 1.2;   // GRACE: s in which nothing can hurt the one who has just taken over
/** the west door of the chapel: where he stands, how near she comes, where she stands up after a fall; where he takes over (three steps into the room: whoever comes in by the door has to come to him first) */
const DOOR = { x: 5752, z: 1150 }, WALL = 5800, RISE = { x: 6420, z: 1130 }, BACK = { x: 5890, z: 1140, face: [-1, 0] };
/** where she comes in when he is bound: the door of the mirror room, the wall across from it */
const GATES = [{ x: 10330, z: 1080 }, { x: 11030, z: 1080 }];
const HIS = { sera_candles: 'kael_candles', sera_last: 'face_bride' };
const ROW = { id: HE, model: HE, x: DOOR.x, z: DOOR.z, face: [-1, 0], talk: null, solid: false };

export class Duo {
  constructor(sc) { this.sc = sc; this.id = HE; this.kit = KITS.kael; this.kael = null; this.sera = null; this.go = null; this.near = false; this.wait = 0.001; this.calm = 0.5; this.calm = 0; this.P = [0.5, 0.5, 0.5]; }
  // ───────── what has to be loaded ─────────
  /** the weapons of tonight's convent: her staff (her body is there already: the Sera of the court) */
  weapons(area) { const H = this.sc.host; return H !== null && H.piece >= 2 && (H.cans.playAs || H.cans['playAs.bride']) && area.id === AREA ? [KITS.sera.weapon] : []; }
  /** models have been freed: a body whose model is gone goes too */
  swept() { const C = this.sc.cast; if (this.sera !== null && (!C.assets.has(SHE) || this.sera.asset !== C.assets.get(SHE) || this.sera.weapon !== C.weapons.get(KITS.sera.weapon)?.gpu)) this.sera = null; if (this.id !== HE && this.sera === null) this._wear(HE); }
  can(area) { const H = this.sc.host, C = this.sc.cast; return H !== null && H.piece >= 2 && H.cans.playAs === true && area?.id === AREA && C !== null && C.assets.has(SHE) && C.weapons.has(KITS.sera.weapon); }
  // ───────── a new Sim ─────────
  /** right after `new Sim`: the one the story says, if she may be played here */
  enter(area) {
    const sc = this.sc, H = sc.host, g = this.go; this.go = null; this.near = false; let w = HE;
    if (H !== null && H.piece >= 2) { const s = H.st.state; if (s.hero === SHE && this.can(area) && !H.flag('candles_lit')) w = SHE; if (s.hero !== w) s.hero = w; }
    if (!this._wear(w) && w !== HE) { this._wear(HE); w = HE; H.st.state.hero = HE; }
    if (w !== HE) sc.sim.setHero(w); else this._goal();
    if (g !== null) { sc.fadeA = sc.fadeTo = 0; g.done?.(); }   // (an area change in the middle of the veil: the story must not wait for ever)
  }
  /** he is the one who stands here: a line of hers over his picture becomes his */
  _goal() { const H = this.sc.host; if (H === null) return; const s = H.st.state, o = HIS[s.objective]; if (o === undefined) return; s.objective = o; H.objective = H.st.objectiveText?.() ?? H.objective; }
  /** after chapter.js has said where one stands up after a fall */
  rest() { if (this.id === SHE) this.sc.sim.respawnAt(RISE.x, RISE.z, 20); }
  /** he waits at the door (people.js build is over) */
  people(area) { if (this.can(area)) { const p = this.sc.people.join(this.sc, area, ROW, groundAt); if (p) p.duo = true; } }
  _wear(id) {
    const sc = this.sc, K = KITS[id]; let b = this[id];
    if (b === null) { if (id === HE) { this[id] = b = sc.heroA; } else { b = sc.cast?.actor(K.model, K.weapon, { grip: K.grip }) ?? null; this[id] = b; } }
    if (b === null) return false;
    const a = sc.heroA; this.id = id; this.kit = K; if (a === b) return true;
    a.anim.clips = a.asset.clips; b.anim.clips = b.asset.clips; b.dx = a.dx; b.dz = a.dz; sc.heroA = b;
    b.anim.play('idle', { fade: 0, restart: true }); b.anim.update(0.01); b.rig.cut(); sc._whipReset = true; sc.whipPullE = null; return true;
  }
  // ───────── the step playAs ─────────
  play(id, done) {
    if (this._held(id) && this.go === null) { this.go = { id, done, t: 0, did: false, bind: true }; return true; }
    const sc = this.sc, h = sc.sim?.hero, no = () => { if (sc.host) sc.host.st.state.hero = this.id; return false; };
    if (id === HE && sc.sim?.duo.away.on) return false;   // (the bind is over: the rules give him his place back on the next tick)
    if (KITS[id] === undefined || id === this.id || this.go !== null || !sc.ready || !h || h.dead || sc._go || sc.xing || (id === SHE && (!this.can(sc.area) || sc._secId === 'boss'))) return no();   // (in the bride's room only the bind puts her there)
    this.go = { id, done, t: 0, did: false }; sc.locked = true; return true;
  }
  /** every tick of the scene while the veil is up */
  tick(dt) {
    const g = this.go, sc = this.sc; if (g.bind === true) { this.go = null; this._bind(); g.done?.(); return; }
    g.t += dt;
    if (!g.did && g.t >= DARK) { g.did = true; sc.fadeA = sc.fadeTo = 1; try { this._change(g.id); } catch (e) { console.error('[v2g] the swap failed:', e); } sc.locked = false; g.done?.(); return; }
    const k = g.did ? Math.max(0, 1 - (g.t - DARK - 1 / 60) / (VEIL - DARK)) : Math.min(1, g.t / DARK); sc.fadeA = sc.fadeTo = k;
    if (g.did && k <= 0) this.go = null;
  }
  _change(id) {
    const sc = this.sc, sim = sc.sim, h = sim.hero, was = this.id; sc.host.dir.part();
    // she takes over where her person stands beside him; he beside the door
    const p = sc.people.byId(id), at = id === HE ? { ...BACK, y: h.y } : p && p.on && (p.x - h.x) ** 2 + (p.z - h.z) ** 2 < 320 * 320 ? { x: p.x, z: p.z, y: p.y, face: [p.a3.dx, p.a3.dz] } : { x: h.x, z: h.z, y: h.y, face: [h.dirX, h.dirZ] };
    if (!this._wear(id)) { sc.host.st.state.hero = was; return; }
    sim.setHero(id); sc._enterAt(null, at); h._px = h.x; h._py = h.y; h._pz = h.z; h.ifr = Math.max(h.ifr, GRACE); this.calm = GRACE; sc.visY = sc.visYP = h.y; sc.cam.snap = true;
    sc._makeFxHandles(); sc.grown(); if (id === SHE) this.rest(); else { sim.rest = null; sc.ch._rest(); }
  }
  // ───────── the bind (the bride's fight; its own switch: cans['playAs.bride']) ─────────
  binds(area) { const H = this.sc.host; return H !== null && H.cans['playAs.bride'] === true && this.can(area); }
  _held(id) { const S = this.sc.sim; return id === SHE && this.id === HE && !!S && S.opts.bind === true && S.br.held === 1 && !S.hero.dead && this.can(this.sc.area); }
  /** no veil, no cut: she stands at the door they came by (at the far wall if the bride is in the way), he stays where the thorns hold him, the picture glides to her */
  _bind() {
    const S = this.sc.sim, b = S.enemies.find((e) => e.def.boss && !e.dead); if (!this._held(SHE)) return; let at = GATES[0]; if (b && (b.x - at.x) ** 2 + (b.z - at.z) ** 2 < 330 * 330) at = GATES[1]; S.swapHero(SHE, at); if (!this.sc.host.st.busy) this.sc.host.remind('bride_bind');   // (after a fall the story does not tell it again)
  }
  /** the rules changed the hero by themselves (sim.swapHero: into the bind; the second light and a fall of hers: out of it) */
  swapped(to) {
    if (to === this.id || !this._wear(to)) return; const sc = this.sc, S = sc.sim, h = S.hero, A = S.duo.away, p = sc.people.byId(HE); sc.host.st.state.hero = to; if (to === HE) this._goal(); else if (A.on && sc.host.st.state.objective === 'face_bride') { sc.host.st.state.objective = 'sera_last'; sc.host.objective = sc.host.st.objectiveText?.() ?? sc.host.objective; } h._px = h.x; h._py = h.y; h._pz = h.z; sc.visY = sc.visYP = h.y; sc.heroA.dx = h.dirX; sc.heroA.dz = h.dirZ; this.calm = GRACE; sc._makeFxHandles();
    if (p && p.duo) { const on = to === SHE && A.on, q = on ? A : DOOR; p.x = q.x; p.z = q.z; p.y = on ? A.y : 0; p.put = on; p.turns = !on; const c = p.a3.asset.clips; p.clip = on ? (c.stun ? 'stun' : c.idle_combat ? 'idle_combat' : 'idle') : c.look_around ? 'look_around' : 'idle'; if (on) { p.a3.dx = p.hx = A.dirX; p.a3.dz = p.hz = A.dirZ; } p.a3.anim.play(p.clip, { fade: 0, restart: true }); }
  }
  /** after the rules' tick: he holds the door */
  hold() {
    if (this.calm > 0) this.calm -= 1 / 60;
    if (this._held(SHE)) { if (this.go === null && !this.sc.host.st.busy && (this.wait += 1 / 60) > 0.4) this._bind(); } else this.wait = 0.001;   // (a second bind after a fall: the story has told it already, the swap comes by itself)
    if (this.id !== SHE || this.sc.sim.duo.away.on || this.sc._secId !== 'chapel') return; const h = this.sc.sim.hero; if (h.x >= WALL) { if (h.x > WALL + 160) this.near = false; return; }
    h.x = WALL; if (h.vx < 0) h.vx = 0; if (!this.near && !this.sc.locked) { this.near = true; this.sc._toast('이 문은 카엘이 지키고 있습니다.', 'info'); }
  }
  /** her staff burns: the side she carries it on is warm, whatever the room is (the scene's own tick, after the light of the room) */
  light(a) { if (this.id !== SHE) return; const lp = a.opt.lamp, w = 0.5, n = Math.sqrt((lp[0] * (1 - w) + (a.dx * 0.8 - a.dz * 0.5) * w) ** 2 + 0.2 + (lp[2] * (1 - w) + (a.dz * 0.8 + a.dx * 0.5) * w) ** 2) || 1; lp[0] = (lp[0] * (1 - w) + (a.dx * 0.8 - a.dz * 0.5) * w) / n; lp[1] = 0.45 / n; lp[2] = (lp[2] * (1 - w) + (a.dz * 0.8 + a.dx * 0.5) * w) / n; lp[4] = Math.min(0.9, lp[4] + 0.42); lp[5] = Math.min(0.62, lp[5] + 0.25); lp[6] = Math.min(0.4, lp[6] + 0.1); }
  /** where the light of her staff is in this tick -> [x, y, z] | null (magic.js: the dome swells from there) */
  lamp() { const sc = this.sc, a = sc.heroA, h = sc.sim.hero; if (this.id !== SHE || !a.weapon || !a.weaponMatrix(a.place(h.x, sc.visY, h.z))) return null; return a.weaponPoint(KITS.sera.grip.tip, this.P); }
}
