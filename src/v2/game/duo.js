// v2g duo — WHO IS PLAYED, as the scene sees it (PIECE 2, SERA-SWAP; docs/v2/ENGINE_API.md 15.10, docs/v2/PIECE2.md 6, 7.3). The rules have their own half of it: src/v2/play/heroes.js (the kits, sim.setHero, sim.swapHero).
//   sc.duo.id        'kael' | 'sera': whose body the pad moves. Every place of the scene that used to say 'kael' asks here (sc.heroId is the same word)
//   play(id, done)   the story's step playAs: a black veil of VEIL s, under it the other body stands up, done() goes to the story while the veil falls. -> false = nothing to do (done is not called)
//   can(area)        may she be played here at all? (storyhost.js cans.playAs; tonight's convent only; her body and her staff are loaded)
// While she is played: the SAME Sim goes on (the fallen stay fallen, the candles stay lit, health is one row), her own person is away, the hunter stands as a person at the chapel's west door and holds it: she does not
// leave the room by it. She falls: she stands up in the chapel. A save says state.hero, and a load begins with her. Wherever she may not be played, whatever a save says, it is he who stands there.
import { KITS } from '../play/heroes.js';
import { groundAt } from '../b/world.js';
import { driveHero, TUNE, MOVES, KINDS } from '../play/index.js';
import { driveWhip } from '../whip/drive.js';
import { feel } from '../feel/index.js';
import { pieceOf } from './piece.js';
import { floorOf } from '../char3d/seats.js';

const HE = 'kael', SHE = 'sera', VEIL = 0.4, DARK = 0.16, GRACE = 1.2;   // GRACE: s in which nothing can hurt the one who has just taken over
/**
 * PIECE 4: WHERE SOMEBODY ELSE MAY BE PLAYED, a row an area. A new place = a new row; the code below asks only the row.
 *   who     the one who is played there · piece = from which piece on · until = the flag after which it is the hunter again (a load begins with him)
 *   room    the section the other one keeps her or him in: door (where the hunter stands meanwhile, his face), wall = [x, side]: the line nobody crosses (side -1: he stays right of it, 1: left of it), line = what is said there
 *           (without wall and line: no line at all) · watch: the hunter at the door is posed and cracks his whip
 *   rise    where the one who is played stands up after a fall · back = where the hunter takes over again
 *   his     the lines of the goal that are the other one's -> the hunter's own
 *   gates   only the convent: the two doors of the bind (cans['playAs.bride'])
 *   from    the flag from which on (none = always), or a condition word (`done:x`: also while that sequence is still running, the swap is one of its own steps) · can = the word of storyhost.js cans that allows it (none = 'playAs')
 *   always  the ROW says who stands here, not the save (a save of the version without him, in the middle of the corridor, goes on as Bran: his sun marks are off) · keep = [x0, x1, z0, z1] he does not leave it; a load that sets him down
 *           outside puts him at `rise` · rise may be a list: the last whose `from` stands (the stretches that are done are not walked again) · free = [x0, x1, z0, z1]: he takes over inside of it (not in the burning hem of the hall, not behind a pillar) · sit: the other one sits on the ground at `door`
 * AN AREA MAY HAVE A LIST OF ROWS: the first whose `from` stands and whose `until` does not is the one; when none is, nobody else is played there. One row alone is taken as it stands.
 */
export const LANDS = {
  convent_now: {
    who: SHE, piece: 2, until: 'candles_lit', room: 'chapel', door: { x: 5752, z: 1150, face: [-1, 0] }, wall: [5800, -1], line: '이 문은 카엘이 지키고 있습니다.', watch: true,   // the west door of the chapel: where he stands, how near she comes, where she stands up after a fall; where he takes over (three steps into the room: whoever comes in by the door has to come to him first)
    rise: { x: 6420, z: 1130 }, back: { x: 5890, z: 1140, face: [-1, 0] }, his: { sera_candles: 'kael_candles', sera_last: 'face_bride' },
    gates: [{ x: 10330, z: 1080 }, { x: 11030, z: 1080 }],   // where she comes in when he is bound: the door of the mirror room, the wall across from it
  },
  // PIECE 4 (ROUND 4, BRAN-SWAP): the corridor of the furnace, from the lent hammer until the fire is out · the captain's third part, from the shield that passes to him until the captain kneels
  forge_now: [
    { who: 'bran', piece: 4, can: 'playAs.bran', always: true, from: 'p4_hammer_lent', until: 'p4_corridor_out', keep: [2500, 3140, 660, 2440], door: { x: 2415, z: 985, face: [0.95, -0.3] }, free: [2510, 2570, 780, 960], mine: { walk_fire_cut: 'walk_fire' }, tell: 'bran_guard',
      rise: [{ x: 2740, z: 830, face: [1, 0.2] }, { x: 2900, z: 1230, face: [0, 1], from: 'done:ev6_voice_1' }, { x: 2900, z: 1590, face: [0, 1], from: 'p4_loren_sent' }, { x: 2900, z: 2010, face: [0, 1], from: 'p4_markus_sent' }] },
    { who: 'bran', piece: 4, can: 'playAs.bran', always: true, from: 'done:ev6_handover', until: 'p4_gareth_knelt', keep: [860, 2160, 1470, 2790], door: { x: 1146, z: 1696, face: [0.97, 0.25] }, sit: true, free: [1160, 1840, 1750, 2390],
      rise: { x: 1500, z: 1660, face: [0, 1] }, back: { x: 1592, z: 2372, face: [-0.8, -0.6] } },
  ],
};
const stands = (H, w) => w === undefined || (w.includes(':') ? H.st.isDone(w.slice(5)) || H.st.running === w.slice(5) : !!H.flag(w)), outside = (K, h) => h.x < K[0] || h.x > K[1] || h.z < K[2] || h.z > K[3];
const landOf = (area, H) => { const L = area ? LANDS[area.id] : undefined; if (!Array.isArray(L)) return L; if (H !== null && H !== undefined) for (let i = 0; i < L.length; i++) if (stands(H, L[i].from) && !H.flag(L[i].until)) return L[i]; return undefined; };
/** every row of an area (its bodies are loaded with the area, before their time has come) · may the row's own switch be on? (cans.playAs, or the word in `can`) */
const landsOf = (area) => { const L = area ? LANDS[area.id] : undefined; return L === undefined ? [] : Array.isArray(L) ? L : [L]; }, may = (H, L) => H.cans[L.can ?? 'playAs'] === true;
/** the test yard of the shield (play/bran_yard.js): ?piece=4&hero=bran in any area (the few to fight only in a test hall: lab2; foes=1 puts them anywhere, foes=0 nowhere). Nothing of it runs without that address */
const YARD_HERO = (() => { try { const q = new URLSearchParams(globalThis.location?.search ?? '').get('hero'); return q === 'bran' && pieceOf() >= 4 ? q : null; } catch { return null; } })();

/**
 * MEND 3 (FIGHTS 4): HE GUARDS THE DOOR while she fights in the chapel. He stood there with his arms down, looking out of the picture. The person at the door is posed by the hunter's own drive (play/motion.js) from a state of
 * his own that no rule reads: the ready stance, his face to the nearest of them, the whip in his hand (the scene's whip, which nobody else uses while she is played), and now and then a crack at one that comes near.
 * A foe his lash passes over is struck and driven back (sim.lash: half a common blow, no gauge, no stopped time): a lash that goes through somebody and does nothing looks like a mistake. When a talk or a film holds the scene he is an ordinary person of people.js again; when nobody is left he hangs the whip and looks round.
 * It stands in the scene's place for a rope (sc.rope: who, lent, draw, off, release), which is drawn after the bodies.
 */
const SEE = 620, NEAR = 215, REACH = 200, GAP = [1.5, 2.6];
class Watch {
  constructor() {
    this.who = null; this.lent = false; this.belt = null; this.was = null; this.cut = true; this.seen = 0.5;   // (who, lent, belt, hang, on, off, release, draw: all that the scene asks of the thing in this place)
    this.cd = 1.1; this.n = 0; this.t = 0.5; this.foe = null; this.vp = [0, 0]; this.sc = null; this.look = { x: 0.5, z: 0.5 };
    this.h = { x: 0.5, y: 0.5, z: 0.5, vx: 0, vz: 0, dirX: 1.5, dirZ: 0.5, anim: 'idle', animT: 0.5, onGround: true, dead: false, lock: null, lockX: 0.5, lockZ: 0.5, move: null, moveT: 0.5, stepDist: 0, hurtT: 0, act: null, charging: false, charge: 0, t: 0.5, heavyHurt: false, plungeLand: null };
    this.hand = { x: 0.5, y: 0.5, z: 0.5, bx: 0.5, by: 0.5, bz: 0.5, br: 12, bh: 104, dx: 0.5, dy: 0.5, dz: 0.5, fx: 0.5, fz: 0.5, ground: 0.5 };
  }
  on() { this.off(); }   // (stagecam.js ring() asks for a real rope: none is pulled while he stands guard)
  hang() {}   // (people.js _belt asks the thing in this place whether his whip hangs at his belt: not while he stands guard with it)
  take(sc, p) { if (sc.rope !== this) { this.was = sc.rope; sc.rope = this; } if (this.who !== p) { this.who = p; this.cut = true; this.cd = 1.1; } this.sc = sc; }
  off() { const sc = this.sc, p = this.who; this.who = null; this.foe = null; if (sc !== null && sc.rope === this) { sc.rope = this.was; this.was = null; } if (p !== null && p.clip !== 'stun') p.clip = 'idle'; if (sc !== null) sc._whipReset = true; this.h.move = null; }
  release() { const w = this.was; this.off(); w?.release(); }
  tick(dt) {
    const p = this.who, sc = this.sc, a = p.a3, h = this.h, S = sc.sim, E = S.enemies, wp = sc.whip;
    if (p.vis) this.seen = 0.3; else if ((this.seen -= dt) <= 0) { this.cut = true; return; } p.vis = false;   // (people.js poses whom it sees: he is posed here; its draw says again whether he is in the picture)
    let foe = null, bd = SEE * SEE; for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.dead || e.state === 'dead' || !e.active || e.buried || (e.alpha ?? 1) < 0.12) continue; const dx = e.x - p.x, dz = e.z - p.z, d = dx * dx + dz * dz - (e === this.foe ? 3600 : 0); if (d < bd) { bd = d; foe = e; } }
    this.foe = foe; this.t += dt; h.t += dt; h.x = p.x; h.y = p.y; h.z = p.z; h.animT += dt; const lk = this.look;
    if (foe !== null) { const dx = foe.x - p.x, dz = foe.z - p.z, l = Math.sqrt(dx * dx + dz * dz) || 1; if (h.move === null || h.moveT < h.move.hit[0]) { h.dirX = dx / l; h.dirZ = dz / l; } h.lock = foe.id; h.lockX = foe.x; h.lockZ = foe.z; a.near = null; }
    else { h.lock = null; h.dirX = 0.62; h.dirZ = -0.78; const w = Math.sin(this.t * 0.55); lk.x = p.x + 200 * (w > 0.25 ? 1 : 0.2); lk.z = p.z + (w < -0.3 ? 160 : -120); a.near = lk; }
    if (h.move !== null) { const t0 = h.moveT; h.moveT += dt; if (t0 < h.move.hit[0] && h.moveT >= h.move.hit[0]) S.lash(h, REACH); if (h.moveT >= h.move.dur) { h.move = null; h.anim = 'idle'; h.animT = 0; } }
    else if (foe !== null) { const dx = foe.x - p.x, dz = foe.z - p.z, d2 = dx * dx + dz * dz; if (d2 < NEAR * NEAR) this.cd -= dt; else if (this.cd < 0.5) this.cd = 0.5; if (this.cd <= 0) { const k = this.n++ % 3; this.cd = GAP[k === 1 ? 1 : 0]; h.move = d2 > 160 * 160 ? MOVES.whip : k === 1 ? MOVES.c2 : MOVES.c1; h.moveT = 0; h.anim = 'attack'; } }
    a.grasp = wp ? 1 : 0; a.footY = p.y; driveHero(a, h, dt, TUNE, null); p.clip = a.anim.cur?.name ?? 'idle'; p.hx = a.dx; p.hz = a.dz;
    if (!wp || !a.weaponMatrix(a.place(p.x, p.y, p.z))) return;
    const H = this.hand; wp.handFromMatrix(a.WM, H); H.bx = p.x; H.by = p.y; H.bz = p.z; H.fx = h.dirX; H.fz = h.dirZ; H.ground = p.y; wp.resonance = 0; if (this.cut) { this.cut = false; wp.reset(H); }
    const L = sc.whipLink, n = L ? L.count : 0, s = L ? L.sound : false; if (L) L.sound = false; wp.aim(this.vp, 0); driveWhip(wp, h, TUNE, null); wp.update(dt, H, dt);
    if (L) { L.sound = s; if (L.count !== n && L.last === 'crack') { try { feel.sound.host?.sfx?.('whip_crack', { volume: 0.2, rate: 1.05 }); } catch { /* no audio */ } } }
  }
  /** after the bodies */
  draw(w, hgt) {
    const p = this.who, sc = this.sc; if (p === null || !p.on || !p.vis || !sc.wr || !sc.whip || this.cut) return; const wr = sc.wr, o = p.a3.opt, V = this.vp;
    wr.tint[0] = o.tint[0]; wr.tint[1] = o.tint[1]; wr.tint[2] = o.tint[2]; wr.flash = 0; wr.alpha = o.alpha ?? 1; V[0] = w; V[1] = hgt; sc.env.viewport = V; wr.draw(sc.whip, sc.env, 1);
  }
}

export class Duo {
  constructor(sc) { this.sc = sc; this.id = HE; this.kit = KITS.kael; this.kael = null; this.sera = null; this.bran = null; this.L = null; this.go = null; this.near = false; this.wait = 0.001; this.calm = 0.5; this.calm = 0; this.tell = null; this.fellAt = null; this.falls = 0; this.P = [0.5, 0.5, 0.5]; this.watch = new Watch(); }
  // ───────── what has to be loaded ─────────
  /** the weapon of the one who is played there: in the convent her staff (her body is there already: the Sera of the court) */
  weapons(area) { const H = this.sc.host, R = []; if (H !== null) for (const L of landsOf(area)) if (H.piece >= L.piece && (may(H, L) || (L.gates !== undefined && H.cans['playAs.bride'])) && !R.includes(KITS[L.who].weapon)) R.push(KITS[L.who].weapon); return R; }
  /** models have been freed: a body whose model is gone goes too */
  swept() { const C = this.sc.cast; for (const id in KITS) { const b = this[id], K = KITS[id]; if (id !== HE && b !== null && (!C.assets.has(K.model) || b.asset !== C.assets.get(K.model) || b.weapon !== C.weapons.get(K.weapon)?.gpu)) this[id] = null; } if (this.id !== HE && this[this.id] === null) this._wear(HE); }
  can(area, who = null) { const H = this.sc.host, C = this.sc.cast, L = landOf(area, H); return H !== null && L !== undefined && H.piece >= L.piece && may(H, L) && (who === null || who === L.who) && C !== null && C.assets.has(KITS[L.who].model) && C.weapons.has(KITS[L.who].weapon); }
  // ───────── a new Sim ─────────
  /** right after `new Sim`: the one the story says, if she may be played here */
  enter(area) {
    const sc = this.sc, H = sc.host, g = this.go; this.go = null; this.near = false; const L = this.L = landOf(area, H) ?? null; let w = HE;
    if (H !== null && H.piece >= 2) { const s = H.st.state; if (L !== null && (L.always === true || s.hero === L.who) && this.can(area) && !H.flag(L.until)) w = L.who; if (s.hero !== w) s.hero = w; }
    if (!this._wear(w) && w !== HE) { this._wear(HE); w = HE; H.st.state.hero = HE; }
    if (w !== HE) sc.sim.setHero(w); else this._goal();
    if (w !== HE && L.mine !== undefined) { const s = H.st.state, o = L.mine[s.objective]; if (o !== undefined) { s.objective = o; H.objective = H.st.objectiveText?.() ?? H.objective; this.tell = L.tell; } }
    if (g !== null) { sc.fadeA = sc.fadeTo = 0; g.done?.(); }   // (an area change in the middle of the veil: the story must not wait for ever)
    if (YARD_HERO !== null) this._yard(YARD_HERO, sc.sim, area);
  }
  /** he is the one who stands here: a line of hers over his picture becomes his */
  _goal() { const H = this.sc.host; if (H === null) return; const s = H.st.state, o = this._his(s.objective); if (o === undefined) return; s.objective = o; H.objective = H.st.objectiveText?.() ?? H.objective; }
  _his(line) { for (const k in LANDS) for (const L of landsOf({ id: k })) { const o = L.his?.[line]; if (o !== undefined) return o; } return undefined; }
  /** after chapter.js has said where one stands up after a fall */
  rest() { const L = this.L; if (this.id === HE || L === null || !L.rise) return; const r = this._up(L); if (L.always === true) this.sc.sim.respawnAt(r.x, r.z); else this.sc.sim.respawnAt(r.x, r.z, 20); }
  /** where he stands up: of a list the last whose time has come */
  _up(L) { let r = L.rise; if (Array.isArray(r)) { const A = r, H = this.sc.host; r = A[0]; for (let i = 1; i < A.length; i++) if (stands(H, A[i].from)) r = A[i]; } return r; }
  /** the area stands, he has been set down: one who may not be there (a save of the version without him, a journey) stands at the beginning of his way */
  placed() { const L = this.L, h = this.sc.sim.hero; this.rest(); if (this.id === HE || L === null || L.keep === undefined || !outside(L.keep, h)) return; this.sc._enterAt(null, this._up(L)); h._px = h.x; h._py = h.y; h._pz = h.z; }
  /** what goes over a load with the one who is played: a save of Bran's says his rays and, beside them, the hunter's moon (`moon`); everybody else's is one number as ever */
  moon() { return this.id === 'bran' ? this.sc.sim.duo.reso : undefined; }
  carried(h, c) { const S = this.sc.sim; if (this.id === 'bran') { S.duo.reso = Math.min(h.resoMax ?? 3, c.moon ?? c.reso ?? 0); if (c.moon !== undefined && S.bran) S.bran.rays = Math.min(5, c.reso); } else if (c.moon !== undefined) h.reso = Math.min(h.resoMax ?? 3, c.moon); else if (c.reso !== undefined && h.reso !== undefined) this.sc._gaugeIn(h, c.reso); }
  /** he waits at the door (people.js build is over) */
  people(area) { const D = landOf(area, this.sc.host)?.door; if (D !== undefined && this.can(area)) { const p = this.sc.people.join(this.sc, area, { id: HE, model: HE, x: D.x, z: D.z, face: D.face, talk: null, solid: false }, groundAt); if (p) p.duo = true; if (this.L !== null && this.L.always === true) this._post(area); } }
  /** he stands (or sits) where this row wants him: his person is made when the row's time comes in the middle of a visit */
  _post(area) {
    const P = this.sc.people, L = this.L, D = L.door; let p = P.byId(HE); if (p === null) { p = P.join(this.sc, area, { id: HE, model: HE, x: D.x, z: D.z, face: D.face, talk: null, solid: false }, groundAt); if (p === null) return; p.duo = true; }
    const f = D.face, l = Math.hypot(f[0], f[1]) || 1, g = groundAt(this.sc.W, D.x, D.z, Infinity); p.x = D.x; p.z = D.z; if (Number.isFinite(g)) p.y = g; p.hx = p.a3.dx = f[0] / l; p.hz = p.a3.dz = f[1] / l; p.put = true; p.fresh = false; p.wait = null; p.turns = L.sit !== true; p.act = null; p.face = null;
    p.clip = L.sit === true ? floorOf(p.a3, 'hurt') : 'idle'; p.a3.anim.play(p.clip, { fade: 0, restart: true }); p.a3.anim.update(0.4);
  }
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
    if (KITS[id] === undefined || id === this.id || this.go !== null || !sc.ready || !h || h.dead || sc._go || sc.xing || (id !== HE && (!this.can(sc.area, id) || sc._secId === 'boss'))) return no();   // (in the bride's room only the bind puts her there)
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
    const sc = this.sc, sim = sc.sim, h = sim.hero, was = this.id, ox = h.x, oy = h.y, oz = h.z; sc.host.dir.part();
    // she takes over where her person stands beside him; he beside the door
    const p = sc.people.byId(id), at = id === HE && this.L !== null && this.L.back ? { ...this.L.back, y: h.y } : p && p.on && (p.x - h.x) ** 2 + (p.z - h.z) ** 2 < 320 * 320 ? { x: p.x, z: p.z, y: p.y, face: [p.a3.dx, p.a3.dz] } : { x: h.x, z: h.z, y: h.y, face: [h.dirX, h.dirZ] };
    if (!this._wear(id)) { sc.host.st.state.hero = was; return; }
    if (id !== HE) { this.L = landOf(sc.area, sc.host) ?? this.L; if (this.L !== null && this.L.always === true) { sc.ally._end(); this._post(sc.area); if (sc.host.les.on) sc.host.unteach(sc.host.les.id); /* (the lesson of the shield that is called says the wrong button now) */ const F = this.L.free; if (F !== undefined) { at.x = Math.min(F[1], Math.max(F[0], at.x)); at.z = Math.min(F[3], Math.max(F[2], at.z)); } } }   // (a row whose `from` was set since he came in)
    else if (was === 'bran') this._parts(at, ox, oy, oz);
    if (id === 'bran') for (const e of sim.enemies) if (e.active && !e.dead && e.def.boss) { const dx = e.x - at.x, dz = e.z - at.z, d = Math.hypot(dx, dz) || 1; at.face = [dx / d, dz / d]; }   // (the captain charges a second later: the shield is on his side)
    sim.setHero(id); sc._enterAt(null, at); h._px = h.x; h._py = h.y; h._pz = h.z; h.ifr = Math.max(h.ifr, GRACE); this.calm = GRACE; sc.visY = sc.visYP = h.y; sc.cam.snap = true;
    sc._makeFxHandles(); sc.grown(); if (id !== HE) this.rest(); else { sim.rest = null; sc.ch._rest(); }
  }
  /** the hunter has the pad again and Bran stays where he stood, as himself: a step beside the hunter if that is the same place */
  _parts(at, x, y, z) { const P = this.sc.people, p = P.byId('bran'); if (p === null || p.waits !== true) return; const dx = at.x - x, dz = at.z - z, d = Math.hypot(dx, dz); if (d < 56) { at.x = x + 74; if (!this.sc._spotOk(at)) at.x = x - 74; if (!this.sc._spotOk(at)) at.x = x; } P.standAt(p, x, y, z, at.x - x || 1, at.z - z); }
  // ───────── the bind (the bride's fight; its own switch: cans['playAs.bride']) ─────────
  binds(area) { const H = this.sc.host; return H !== null && H.cans['playAs.bride'] === true && landOf(area, this.sc.host)?.gates !== undefined && this.can(area); }
  _held(id) { const S = this.sc.sim; return id === SHE && this.id === HE && !!S && S.opts.bind === true && S.br.held === 1 && !S.hero.dead && this.can(this.sc.area); }
  /** no veil, no cut: she stands at the door they came by (at the far wall if the bride is in the way), he stays where the thorns hold him, the picture glides to her */
  _bind() {
    const S = this.sc.sim, b = S.enemies.find((e) => e.def.boss && !e.dead); if (!this._held(SHE)) return; const G = this.L.gates; let at = G[0]; if (b && (b.x - at.x) ** 2 + (b.z - at.z) ** 2 < 330 * 330) at = G[1]; S.swapHero(SHE, at); if (!this.sc.host.st.busy) this.sc.host.remind('bride_bind');   // (after a fall the story does not tell it again)
  }
  /** the rules changed the hero by themselves (sim.swapHero: into the bind; the second light and a fall of hers: out of it) */
  swapped(to) {
    if (to === this.id || !this._wear(to)) return; const sc = this.sc, S = sc.sim, h = S.hero, A = S.duo.away, p = sc.people.byId(HE); sc.host.st.state.hero = to; if (to === HE && sc.host.les.on && sc.host.les.id === 'bride_bind') sc.host.unteach('bride_bind');   /* MEND 3: (she fell; after the second light it is marked as done) */ if (to === HE) this._goal(); else if (A.on && sc.host.st.state.objective === 'face_bride') { sc.host.st.state.objective = 'sera_last'; sc.host.objective = sc.host.st.objectiveText?.() ?? sc.host.objective; } h._px = h.x; h._py = h.y; h._pz = h.z; sc.visY = sc.visYP = h.y; sc.heroA.dx = h.dirX; sc.heroA.dz = h.dirZ; this.calm = GRACE; sc._makeFxHandles();
    if (p && p.duo) { const on = to === SHE && A.on, q = on ? A : this.L.door; p.x = q.x; p.z = q.z; p.y = on ? A.y : 0; p.put = on; p.turns = !on; const c = p.a3.asset.clips; p.clip = on ? (c.stun ? 'stun' : c.idle_combat ? 'idle_combat' : 'idle') : c.look_around ? 'look_around' : 'idle'; if (on) { p.a3.dx = p.hx = A.dirX; p.a3.dz = p.hz = A.dirZ; } p.a3.anim.play(p.clip, { fade: 0, restart: true }); }
  }
  /** PIECE 4: he has fallen as Bran: from the second time on in the same stretch the line that belongs to it is said again (nothing new is written: the story's own lessons) */
  fell() { if (this.id !== 'bran' || this.L === null) return; const r = this._up(this.L); if (r !== this.fellAt) { this.fellAt = r; this.falls = 0; } if (++this.falls >= 2) this.tell = this._lesson(); }
  _lesson() { const H = this.sc.host; if (this.L.back !== undefined) return 'bran_push'; return H.flag('p4_markus_sent') ? 'dawn_wall' : H.st.isDone('ev6_loren') ? 'bran_push' : 'bran_guard'; }
  /** two of the captain's charges have struck him: how the shield answers them */
  braced() { if (this.id === 'bran') this.tell = 'bran_push'; }
  /** he at the door: posed here while she is played and the scene belongs to nobody else */
  _guard() {
    const sc = this.sc, W = this.watch, S = sc.sim, H = sc.host, L = this.L; let p = null;
    if (L !== null && L.watch === true && this.id === L.who && !S.duo.away.on && sc._secId === L.room && !sc.locked && !(H !== null && (H.locks() || sc.hud.modal === 'dialog'))) { p = sc.people.byId(HE); if (p !== null && (!p.duo || !p.on || p.act !== null && p.act !== undefined)) p = null; }
    if (p !== null) { W.take(sc, p); W.tick(1 / 60); } else if (W.who !== null) W.off();
  }
  /** after the rules' tick: he holds the door */
  hold() {
    if (this.id === 'bran') this._weight(); if (this.tell !== null && !this.sc.host.st.busy && !this.sc.hud.modal && !this.sc.locked && !this.sc.sim.hero.dead) { const t = this.tell; this.tell = null; this.sc.host.remind(t); }   // (a save of the version without him: the lesson the lent hammer would have given)
    if (this.calm > 0) this.calm -= 1 / 60;
    this._guard();
    if (this._held(SHE)) { if (this.go === null && !this.sc.host.st.busy && (this.wait += 1 / 60) > 0.4) this._bind(); } else this.wait = 0.001;   // (a second bind after a fall: the story has told it already, the swap comes by itself)
    { const L = this.L; if (L !== null && L.keep !== undefined && this.id === L.who) { const h = this.sc.sim.hero, K = L.keep; if (outside(K, h)) { if (h.x < K[0]) { h.x = K[0]; if (h.vx < 0) h.vx = 0; } else if (h.x > K[1]) h.x = K[1]; if (h.z < K[2]) h.z = K[2]; else if (h.z > K[3]) h.z = K[3]; } } }   // PIECE 4: he does not walk away from the fire
    const L = this.L; if (L === null || L.wall === undefined || this.id !== L.who || this.sc.sim.duo.away.on || this.sc._secId !== L.room) return; const h = this.sc.sim.hero, W = L.wall[0], s = -L.wall[1]; if ((h.x - W) * s >= 0) { if ((h.x - W) * s > 160) this.near = false; return; }
    h.x = W; if (h.vx * s < 0) h.vx = 0; if (!this.near && !this.sc.locked) { this.near = true; this.sc._toast(L.line, 'info'); }
  }
  /**
   * PIECE 4: HIS WEIGHT. The rules ask for a stillness and for a push of the picture DOWN (sim.bran.stop, .down: play/bran.js); a kick of the feel table that went sideways on the same tick is turned into the floor.
   */
  _weight() {
    const R = this.sc.sim.bran, F = this.sc.fx?.feel; if (!F || !(R.stop > 0) && !(R.down > 0)) return; const s = R.stop, d = R.down; R.stop = 0; R.down = 0; if (s > 0) F.hitStop(s);
    if (d > 0) { F.kvx = 0; F.kvz = 0; F.dirX = 0; if (F.kvy > 0) F.kvy = 0; F.kick(0, -1, 0, d); if (d > 8) F.addTrauma(0.16, 0, -1); }
  }
  /** the test yard: his body and his things are loaded, then he stands there with a few to fight */
  async _yard(id, sim, area) {
    const sc = this.sc, K = KITS[id]; try {
      const { yardKinds, YARD } = await import('../play/bran_yard.js'); yardKinds(); const B = [K, ...YARD.map((y) => KINDS[y.kind])];
      await sc.cast.load([...new Set(B.map((k) => k.model))].map((model) => ({ model, hero: model === K.model })), [...new Set(B.map((k) => k.weapon).filter(Boolean))], { texCap: sc.perf.texCap, libWins: true });
      if (sc.sim !== sim || !this._wear(id)) return; const h = sim.hero; sim.setHero(id); sc.grown(); sc._caps.bell = true;
      const q = new URLSearchParams(location.search).get('foes'); if (q === '1' || (q !== '0' && (area.test || /^lab/.test(area.id)))) for (const y of YARD) sim.addEnemy({ kind: y.kind, x: h.x + y.dx, z: h.z + y.dz });
      this.yard = true;
    } catch (e) { console.error('[v2g] the yard:', e); }
  }
  /** her staff burns: the side she carries it on is warm, whatever the room is (the scene's own tick, after the light of the room) */
  light(a) { if (this.id !== SHE) return; const lp = a.opt.lamp, w = 0.5, n = Math.sqrt((lp[0] * (1 - w) + (a.dx * 0.8 - a.dz * 0.5) * w) ** 2 + 0.2 + (lp[2] * (1 - w) + (a.dz * 0.8 + a.dx * 0.5) * w) ** 2) || 1; lp[0] = (lp[0] * (1 - w) + (a.dx * 0.8 - a.dz * 0.5) * w) / n; lp[1] = 0.45 / n; lp[2] = (lp[2] * (1 - w) + (a.dz * 0.8 + a.dx * 0.5) * w) / n; lp[4] = Math.min(0.9, lp[4] + 0.42); lp[5] = Math.min(0.62, lp[5] + 0.25); lp[6] = Math.min(0.4, lp[6] + 0.1); }
  /** where the light of her staff is in this tick -> [x, y, z] | null (magic.js: the dome swells from there) */
  lamp() { const sc = this.sc, a = sc.heroA, h = sc.sim.hero; if (this.id !== SHE || !a.weapon || !a.weaponMatrix(a.place(h.x, sc.visY, h.z))) return null; return a.weaponPoint(KITS.sera.grip.tip, this.P); }
}
