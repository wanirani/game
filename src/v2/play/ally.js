// v2 play - THE CALL, when more than one can be called (docs/v2/workflows/piece4: lane CALL). Bran comes shield first and stands between the hunter and his foe; the wheel chooses who comes.
// Knows no screen. As long as only Sera can be called nothing of this file runs: sim._skillGo, _call and _lights are the old lines, to the tick (play_seedrun.mjs).
//
//   sim.setCallers(['sera', 'bran'])   who can be called, in this order (sim.setCaller('sera') = one, as ever · setCaller('sera+bran') = both, so that one word of a story table or of a save is enough)
//   sim.callers · sim.callWho          the list · whom the next press calls: Bran near a free sun mark or a kneeling knight (e.kneelRelief > 0), Sera near a light, a thorn, a glass, a candle, else the last one chosen by hand
//   sim.chooser                        the call's own record: list, n, who, pick (indices), rest[i] / max[i] (s), free (the next call costs nothing), near (the mark or the knight)
//   sim.wheel                          { on, t, max, slow, pick, def, moved, n }: on = the discs are open. The scene lets the world go on at `slow` meanwhile · pick -1 = the middle: cancel
//   sim.ally                           THE RECORD: { who, on, x, z, y, dirX, dirZ, t, dur, mark, taken, state } · state '' | 'stand' | 'go' · sign, nx, ny, nz: the light in the floor shows where he will land
//   sim.sunMarks                       [{ x, z, r?, y?, id, dir? }] - the world's (W.sunMarks) · sim.onMark(id, on)
//   input                              skillHeld (the button is down) · callPick: undefined = the thumb has not moved, -1 = the middle, 0.. = that one of the list
//   a foe's kind may answer            onGuard(sim, e, atk, 'ally') true = I have answered it myself · onHaul(sim, e, atk, ally) a blow with `chain` has caught him · onRelief(sim, e, ally) he has come to one who kneels
//   events                             call(hero, who, 'start'|'cast') as ever · ally(A, 'sign'|'land'|'jolt'|'great'|'shot'|'haul'|'relief'|'go'|'gone', e?) · wheel('open'|'pick'|'call'|'cancel'|'cut'|'none', index) · deny(hero, 'skill', 'room') no place for him
//   the price                          one cell at the touch; it is given back when the wheel is closed without a choice, when he is struck while he chooses, when there is no place. Never twice, never lost.
import { TUNE } from './tune.js';
import { fitsS, STEP_UP } from './collide.js';
import { aimLight } from './lightables.js';

/** Bran's numbers: he lands `at` s after the touch, his light shows `sign` s before (after a choice on the wheel he lands `after` s later) · stays, rests, both from the touch · foes within `fall` px fall · place = the free radius he
 *  asks for, half and h = the box he is, near = how close he may land to the hunter · wave, reel = the great blow goes back · reach = how far a mark or a knight calls him · turn = how near a foe turns to him */
export const BRAN = { at: 0.32, sign: 0.12, after: 0.12, stay: 4, rest: 5, restFree: 1, fall: 150, fallT: 1.3, reelT: 0.9, place: 40, half: 23, h: 108, near: 54, side: 26, aim: 420, wave: 180, reel: 2, reach: 230, turn: 64, again: 5, out: 0.5 };
/** his three levels (sheet 7.1, ids.callLevels.bran): how long he stands, how long he rests, how far his answer to a great blow reaches. sim.setCallLevel('bran', 1 | 2 | 3); level 1 = the numbers above. Kneeling men and sun marks stay free at every level */
export const BRAN_LEVELS = Object.freeze([Object.freeze([4, 5, 180]), Object.freeze([4.5, 4.5, 200]), Object.freeze([5, 4, 220])]);
export function setCallLevel(S, who, n) { if (who !== 'bran') return 0; S.branLv = Math.max(1, Math.min(BRAN_LEVELS.length, n | 0)); const C = S.chooser; if (C !== undefined) for (let i = 0; i < C.n; i++) if (C.list[i] === 'bran' && C.rest[i] <= 0) C.max[i] = lv(S)[1]; return S.branLv; }
const lv = (S) => BRAN_LEVELS[S.branLv - 1];
/** the wheel: held so long it opens · the world's pace while it is open · at most so long (s of the player's own time) */
export const WHEEL = { at: 0.3, slow: 0.35, max: 1.6 };
const LAND = Object.freeze({ id: 'bran_land', kind: 'combo', str: 'H', weapon: 'iron', ally: true, kb: [230, 0], hitstop: 0, mv: 0.7, hit: [0, 0] });
const BACK = Object.freeze({ id: 'bran_wave', kind: 'combo', str: 'F', weapon: 'iron', ally: true, kb: [420, 0], hitstop: 0.05, mv: 2, hit: [0, 0] });
const NONE = Object.freeze([]), ONE = [''], FAR = -1e6;
const settle = (o) => { for (const k in o) { const v = o[k]; if (typeof v === 'number') { o[k] = 0.5; o[k] = v; } else if (v === null || v === undefined) { o[k] = 1; o[k] = v; } } return o; };
const big = (a) => a.str === 'H' || a.str === 'F' || a.guard === 'break';
const small = (D) => D.weight < 0.5 && !D.boss && !D.elite;

// ───────── who can be called ─────────
export function setCallers(S, list, level = S.callLv) {
  const L = []; if (Array.isArray(list)) for (const id of list) if (typeof id === 'string' && id !== '' && !L.includes(id)) L.push(id);
  S.callLv = Math.max(1, Math.min(TUNE.callLevels.length, level | 0));
  const old = S.chooser;
  if (L.length === 0 || (L.length === 1 && L[0] !== 'bran')) {
    S.caller = L.length ? L[0] : null; if (old !== undefined && old.n > 0) { shutWheel(S, 'cut'); old.n = 0; old.list = L; drop(S); if (S.lights[0] === old.row) S.lights.shift(); if (S.kit.id === 'kael') S.hero.callCdMax = Math.max(S.hero.callCdMax, 0.1); } return;
  }
  const C = old ?? (S.chooser = settle({ list: L, n: 0, who: 0, pick: 0, rest: new Float64Array(4), max: new Float64Array(4).fill(1), free: false, near: null, kind: 0, nd: 0, ld: 0, wish: 0, wishT: 0, look: 0, due: -1, sure: false, held: false, open: false, paidFor: -1, cell: 0, restWas: 0, mark: null, knight: null, served: -1, servedT: 0, hero: null, turnT: 0, foes: new Int32Array(6), row: null }));
  if (old === undefined) {
    C.row = { who: '', x: FAR, z: FAR, y: 0, r: 0, t: 1e9, dur: 1e9, watch: true };   // a light nobody sees, of no size, far away: while it lies in sim.lights the call's clock is wound once a tick (sim._lights)
    S.wheel = settle({ on: false, t: 0, max: WHEEL.max, slow: WHEEL.slow, pick: 0, def: 0, moved: false, n: 2 });
    S.ally = settle({ who: 'bran', on: false, x: 0, z: 0, y: 0, dirX: 1, dirZ: 0, t: 0, dur: 0, mark: null, taken: false, state: '', r: BRAN.half, h: BRAN.h, sign: false, nx: 0, ny: 0, nz: 0, ndX: 1, ndZ: 0, takenT: 0, jolt: 0, joltX: 0, joltZ: 0, hits: 0, box: null });
  }
  const was = C.n > 0 ? C.list[C.pick] : null, r0 = C.n > 0 ? C.list.map((id, i) => [id, C.rest[i], C.max[i]]) : S.caller ? [[S.caller, S.hero.callCd, S.hero.callCdMax]] : [];
  C.list = L; C.n = S.wheel.n = L.length; C.pick = Math.max(0, L.indexOf(was)); C.who = C.pick;
  for (let i = 0; i < L.length; i++) { const q = r0.find((v) => v[0] === L[i]); C.rest[i] = q ? q[1] : 0; C.max[i] = q ? q[2] : L[i] === 'bran' ? lv(S)[1] : TUNE.callCd; }
  if (L.includes('bran')) box(S);
  if (C.hero === null) C.hero = S.hero;
  own(S); show(S, C, S.hero);
}
/** more than Sera alone, and it is the hunter who calls */
export const several = (S) => S.chooser !== undefined && S.chooser.n > 0 && S.kit.id === 'kael';
/** for the screen: how much of the rest of number i is left (0 = ready .. 1) · could he be called now */
export const restOf = (S, i) => { const C = S.chooser, h = S.hero, m = i === C.who && !C.free; if (S.wheel.on && C.paidFor === i) return 0; const r = m ? h.callCd : C.rest[i], x = m ? h.callCdMax : C.max[i]; return r > 0 && x > 0 ? Math.min(1, r / x) : 0; };
export const canCall = (S, i) => S.chooser.paidFor === i || able(S, S.chooser, i);
export const callersOf = (S) => { const C = S.chooser; if (C !== undefined && C.n > 0) return C.list; if (!S.caller) return NONE; ONE[0] = S.caller; return ONE; };

/** his body as the world sees it: one box, solid while he stands (made once a world) */
function box(S) {
  const A = S.ally, B = S.W.boxes; if (!B) return; let b = null; for (let i = 0; i < B.length; i++) if (B[i].actor === '_ally') b = B[i];
  if (b === null) { b = {}; if (B[0]) for (const k in B[0]) b[k] = undefined; b.x0 = FAR; b.x1 = FAR + 1; b.z0 = FAR; b.z1 = FAR + 1; b.y0 = 0.5; b.y1 = 1; b.solid = false; b.walk = false; b.actor = '_ally'; B.push(b); }
  A.box = b; if (!A.on) b.solid = false;
}
/** a new hero (a fall, a new start): whatever was running belongs to the old one */
function own(S) {
  const C = S.chooser;
  if (C.hero !== S.hero) { C.hero = S.hero; C.paidFor = -1; C.cell = 0; C.due = -1; C.open = false; C.held = false; C.rest.fill(0); C.served = -1; S.wheel.on = false; drop(S); C.who = C.pick; }
  const Ls = S.lights; if (Ls[0] !== C.row) { for (let i = Ls.length - 1; i > 0; i--) if (Ls[i] === C.row) Ls.splice(i, 1); Ls.unshift(C.row); }
}
/** Sim.reset, Sim._revive: whatever stood, came or was paid belongs to the hero before (own() does the rest at the next tick) */
export function clearAlly(S) { const C = S.chooser; if (C === undefined) return; S.wheel.on = false; C.due = -1; C.served = -1; C.servedT = 0; C.near = C.mark = C.knight = null; C.kind = 0; drop(S); }
function drop(S) { const A = S.ally; if (A === undefined) return; if (A.on && A.mark !== null) S.onMark?.(A.mark, false); A.on = false; A.sign = false; A.state = ''; A.mark = null; A.t = 0; if (A.box !== null) { A.box.solid = false; A.box.x0 = FAR; A.box.x1 = FAR + 1; } }

// ───────── the price ─────────
const freeFor = (S, C, i) => (C.list[i] === 'bran' ? C.kind > 0 || S.callFree === true : S.stand !== null);
function able(S, C, i) { return freeFor(S, C, i) ? C.list[i] === 'bran' || rested(S, C, i) : S.hero.reso >= 1 && rested(S, C, i); }
const rested = (S, C, i) => (i === C.who && !C.free ? S.hero.callCd : C.rest[i]) <= 0;
function pay(S, C, i) {
  const h = S.hero, f = freeFor(S, C, i), bran = C.list[i] === 'bran'; C.restWas = i === C.who && !C.free ? h.callCd : C.rest[i];
  C.paidFor = i; C.cell = f ? 0 : 1; if (!f) h.reso -= 1;
  const r = bran && f ? BRAN.restFree : (bran ? lv(S)[1] : S.callLv > 1 ? TUNE.callLevels[S.callLv - 1][2] : TUNE.callCd) * (S.restK > 0 ? S.restK : 1);   // (sim.restK: the story lets both rest shorter for one fight - the road before the village, sheet row 86)
  C.rest[i] = Math.max(r, C.restWas); C.max[i] = Math.max(r, C.rest[i]); if (i === C.who) { h.callCd = C.rest[i]; h.callCdMax = C.max[i]; }
}
function refund(S, C) {
  if (C.paidFor < 0) return; const i = C.paidFor; C.paidFor = -1; C.rest[i] = Math.max(0, C.restWas); if (i === C.who) S.hero.callCd = C.rest[i];
  if (C.cell > 0) { C.cell = 0; S.addReso(1); }
}
const spent = (C) => { C.paidFor = -1; C.cell = 0; };
function shutWheel(S, why) { const C = S.chooser, W = S.wheel; if (!W.on) return; W.on = false; C.open = false; C.due = -1; refund(S, C); S.emit('wheel', why, -1); }
const why = (S, C, i) => (!rested(S, C, i) ? 'cd' : 'reso');

// ───────── the press ─────────
/** sim._skillGo's call, when there are several -> true = begun. The price is paid at the touch, by whom the button shows; when that one cannot come but another can, the arm goes up unpaid: held, the wheel opens; let go, it is the refusal of old */
export function pressCall(S, h) {
  const C = S.chooser; own(S); const i = C.who, bran = C.list[i] === 'bran';
  if (able(S, C, i)) {
    pay(S, C, i); C.open = false; C.held = true; S._aimL = null;
    if (bran) aimAt(S, C); C.due = bran ? BRAN.at + S.ldt : -1; C.sure = false;
    if (!bran && S.lits.length > 0) S._aimL = aimLight(S);
    C.pick = i; S._startAct(h, 'call'); S.emit('call', h, C.list[i], 'start'); return true;   // (the last one called stays on the button, sheet 8)
  }
  if ((freeFor(S, C, i) || h.reso >= 1) && h.callCd <= h.bufS) return false;   // (his rest is as good as over: the press waits for it)
  for (let j = 0; j < C.n; j++) if (j !== i && able(S, C, j)) { C.open = true; C.held = true; C.due = -1; S._aimL = null; S._startAct(h, 'call'); return true; }
  return false;
}
/** (a half sun of the captain's hall, `does: 'charge'`, makes the call free; but while a blow is on its way he lands between, where he is wanted, and not on the stone behind the hunter's back) */
const aimAt = (S, C) => { C.mark = C.kind === 1 && !(C.near.row?.does === 'charge' && struck(S)) ? C.near : null; C.knight = C.kind === 2 ? C.near : null; };
/** how far off a foe may be who is struck at: one who comes running (`charge: true`) counts from where he begins to run (BALANCE, round 5: from 420 px on Bran stepped onto the stone of the sun instead, and the charge ran past him into the hunter) */
const far = (e) => (e.state === 'attack' && e.atk !== null && e.atk.charge === true ? e.atk.range : BRAN.aim);
/** somebody runs at the hunter, or scrapes for it: then a press for Bran is not forgotten (sim.js, the carried presses) */
export function runs(S) { const h = S.hero, E = S.enemies; for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.state !== 'attack' || e.dead || e.atk === null || e.atk.charge !== true || e.phase === 'recover') continue; const dx = e.x - h.x, dz = e.z - h.z, r = e.atk.range; if (dx * dx + dz * dz <= r * r) return true; } return false; }
function struck(S) { const h = S.hero, E = S.enemies; for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.state !== 'attack' || e.dead || !e.active || e.hid || Math.abs(e.gy - h.y) > 130) continue; const dx = e.x - h.x, dz = e.z - h.z, r = far(e); if (dx * dx + dz * dz <= r * r) return true; } return false; }
/** the 'call' act, when there are several (sim._act; h.actT has gone on already, t0 = before) */
export function actCall(S, h, dt, inp, t0) {
  const C = S.chooser, W = S.wheel, T = TUNE; if (inp.skillHeld !== true) C.held = false;
  if (W.on) {
    h.actT = WHEEL.at; W.t += dt / W.slow;
    const p = inp.callPick; if (typeof p === 'number') { if (p >= 0 && p < C.n) { if (!W.moved || p !== W.pick) { W.pick = p | 0; W.moved = true; S.emit('wheel', 'pick', W.pick); } } else if (p < 0 && W.pick >= 0) { W.pick = -1; W.moved = true; S.emit('wheel', 'pick', -1); } }
    if (!C.held || W.t >= W.max) choose(S, C, h, W.pick); return;
  }
  if (C.open && !C.held) { C.open = false; h.act = null; S.emit('deny', h, 'skill', why(S, C, C.who)); return; }
  if (C.held && C.n > 1 && t0 < WHEEL.at && h.actT >= WHEEL.at) {
    let d = C.who; if (!able(S, C, d) && C.paidFor !== d) for (let j = 0; j < C.n; j++) if (able(S, C, j)) d = j;
    h.actT = WHEEL.at; C.due = -1; W.on = true; W.t = 0; W.pick = W.def = d; W.moved = false; S.emit('wheel', 'open', d); return;
  }
  if (C.paidFor >= 0 && C.list[C.paidFor] !== 'bran' && t0 < T.callAt && h.actT >= T.callAt) { spent(C); S._call(h); }
  if (h.actT >= T.callT) h.act = null;
}
/** the thumb has let go (or the time is over): i = whom, -1 = nobody */
function choose(S, C, h, i) {
  const W = S.wheel; W.on = false; C.open = false; if (W.t < WHEEL.max) W.t = Math.max(W.t, 0);
  if (i < 0) { refund(S, C); h.act = null; S.emit('wheel', 'cancel', -1); return; }
  if (i !== C.paidFor) { refund(S, C); if (!able(S, C, i)) { h.act = null; S.emit('wheel', 'none', i); S.emit('deny', h, 'skill', why(S, C, i)); return; } C.who = i; pay(S, C, i); S.caller = C.list[i]; S.emit('call', h, S.caller, 'start'); }
  C.pick = i; h.actT = TUNE.callAt; S.emit('wheel', 'call', i);
  if (C.list[i] === 'bran') { aimAt(S, C); C.due = BRAN.after; C.sure = true; } else { S._aimL = S.lits.length > 0 ? aimLight(S) : null; spent(C); S._call(h); }
}

// ───────── once a tick (sim._lights, after the hero, before the enemies) ─────────
export function tickCall(S, dt) {
  const C = S.chooser, W = S.wheel, A = S.ally, h = S.hero; own(S);
  if (S.kit.id !== 'kael') { if (A.on || C.due > 0 || W.on) { shutWheel(S, 'cut'); C.due = -1; refund(S, C); drop(S); } return; }
  if (h.act !== 'call') {   // struck, or taken out of it
    C.held = false; C.open = false; if (W.on) shutWheel(S, 'cut'); if (C.paidFor >= 0 && C.due < 0) spent(C);   // (Sera's cell is spent by a blow before her light falls, as ever; Bran comes all the same)
  }
  if (h.dead || S.hold) { if (W.on) { shutWheel(S, 'cut'); if (h.act === 'call') h.act = null; } if (C.due > 0) { C.due = -1; A.sign = false; refund(S, C); } if (A.on && A.state === 'stand' && A.mark === null) leave(S, A); }
  for (let i = 0; i < C.n; i++) { if (i === C.who && !C.free) C.rest[i] = h.callCd; else if (C.rest[i] > 0) C.rest[i] = Math.max(0, C.rest[i] - dt); }
  if (C.servedT > 0) { C.servedT -= dt; if (C.servedT <= 0) C.served = -1; }
  look(S, C, A, h, dt); show(S, C, h);
  if (C.due > 0) {
    C.due -= dt; const sure = C.sure || !C.held;
    if (sure && !A.sign && C.due <= BRAN.sign) { if (place(S, C, A)) { if (A.on) leave(S, A); A.sign = true; S.emit('ally', A, 'sign'); } }
    if (A.sign) shove(S, h, A.nx, A.nz, 300 * dt);
    if (C.due <= 0) { if (sure) land(S, C, A, h); else C.due = dt * 0.5; }   // (still held: he waits for the wheel, which opens on this tick or the next)
  }
  if (A.on) stand(S, C, A, h, dt);
  for (let i = 0; i < S.enemies.length; i++) { const e = S.enemies[i]; if (e.fell > 0 && !(e.stagger > 0 && e.state === 'stagger')) e.fell = 0; }   // up again: the next stagger is an ordinary one
}
/** whom does the next press call? The nearest thing that asks for one of them, else the last choice of the hand. It stays while a call runs, and changes only when the wish has held for a moment */
function look(S, C, A, h, dt) {
  if (h.act === 'call' || C.due > 0 || S.wheel.on) return;
  let kind = 0, near = null, bd = BRAN.reach * BRAN.reach, bi = -1, si = -1; for (let i = 0; i < C.n; i++) if (C.list[i] === 'bran') bi = i; else if (C.list[i] === 'sera') si = i;
  if (bi >= 0) {
    const M = S.sunMarks; for (let i = 0; i < M.length; i++) { const m = M[i]; if (m.off || (A.on && A.mark === m.id)) continue; if (m.y !== undefined && Math.abs(m.y - h.y) > 90) continue; const dx = m.x - h.x, dz = m.z - h.z, d = dx * dx + dz * dz; if (d < bd) { bd = d; near = m; kind = 1; } }
    let kd = BRAN.reach * BRAN.reach;   // (a brother who kneels goes before any mark: he gets up again, a plate does not walk away)
    const E = S.enemies; for (let i = 0; i < E.length; i++) { const e = E[i]; if (!(e.kneelRelief > 0) || e.dead || e.state === 'dead' || e.id === C.served || Math.abs(e.y - h.y) > 90) continue; const dx = e.x - h.x, dz = e.z - h.z, d = dx * dx + dz * dz; if (d < kd) { kd = bd = d; near = e; kind = 2; } }
    if (near !== null && !S.clearLine(h.x, h.z, near.x, near.z, h.y + 70)) { near = null; kind = 0; bd = 1e12; }
  }
  C.near = near; C.kind = kind;
  if (si >= 0 && --C.look <= 0) { C.look = 4; C.ld = 1e12; if (S.stand !== null) C.ld = 0; else if (S.lits.length > 0 && aimLight(S) !== null) C.ld = S._ld * S._ld; }
  const g = S.cap ? S.cap.e : null, cap = g !== null && g !== undefined && g.active && !g.dead && g.state !== 'dead';   // (while the captain is awake the button is Bran's: his shield is the only answer to the charge)
  const w = bi >= 0 && (S.callFree === true || cap) ? bi : kind > 0 && (si < 0 || bd <= C.ld) ? bi : si >= 0 && C.ld < 1e11 ? si : C.pick;
  if (w === C.who) { C.wish = w; C.wishT = 0; } else if (w !== C.wish) { C.wish = w; C.wishT = 0; } else { C.wishT += dt; if (C.wishT > (kind === 2 && w === bi ? 0.01 : 0.12)) { C.who = w; C.wishT = 0; } }   // (a brother is on his knee: at once, a press in the same breath means Bran)
}
/** the hero carries what the button and the rest of the rules read: the rest of the one a press calls */
function show(S, C, h) {
  C.free = C.list[C.who] === 'bran' && (C.kind > 0 || S.callFree === true); S.caller = C.list[C.who];
  h.callCd = C.free ? 0 : C.rest[C.who]; h.callCdMax = C.max[C.who];
}

// ───────── where he lands ─────────
/** may a body of radius r stand at (x, z), at the hunter's height? -> its floor in S.g */
function room(S, x, z, r) {
  const h = S.hero, p = S._probe; S.qx = x; S.qz = z; S.qy = h.y + STEP_UP + 14; S._gq(); const g = S.g; if (!(g > h.y - 40)) return false;
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; S.qx = x + Math.cos(a) * r * 0.8; S.qz = z + Math.sin(a) * r * 0.8; S.qy = g + STEP_UP; S._gq(); if (!(S.g > g - 14)) { S.g = g; return false; } }
  p.x = x; p.z = z; p.y = g; p.r = r; p.h = BRAN.h; p.def = null; S.qx = x; S.qz = z; const ok = S.W.boxes === undefined || fitsS(S.W, p, S); S.g = g; if (!ok) return false;
  if (!S.clearLine(h.x, h.z, x, z, g + 40)) return false;
  const E = S.enemies; for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.dead || e.state === 'dead' || e.hid || e.def.fly || small(e.def)) continue; const dx = e.x - x, dz = e.z - z, q = e.r + BRAN.half + 4; if (dx * dx + dz * dz < q * q) return false; }
  return true;
}
const take = (S, A, x, z, dx, dz) => { A.nx = x; A.nz = z; A.ny = S.g; const d = Math.sqrt(dx * dx + dz * dz); if (d > 1e-3) { A.ndX = dx / d; A.ndZ = dz / d; } return true; };
/** in the lane of a run, before the one who runs: beside the hunter or close behind him the shield still meets it (gareth.js covered). Before (BALANCE, round 5): with the captain at arm's length Bran came down behind the captain's back, the cell was gone and the charge hit */
function lane(e, x, z) { const dx = x - e.x, dz = z - e.z, f = dx * e.dirX + dz * e.dirZ, l = dz * e.dirX - dx * e.dirZ; return f > 20 && f < 200 + (e.atk.windup - e.stateT > 0 ? 700 : 0) && l < 74 && l > -74; }
function place(S, C, A) {
  const h = S.hero, E = S.enemies, m = C.mark, k = C.knight;
  if (m !== null) { S.qx = m.x; S.qz = m.z; S.qy = (m.y ?? h.y) + STEP_UP + 40; S._gq(); if (!(S.g > -1e8)) S.g = m.y ?? h.y; return m.dir ? take(S, A, m.x, m.z, m.dir[0], m.dir[1]) : take(S, A, m.x, m.z, m.x - h.x, m.z - h.z); }
  let f = null, fd = 1e12, fa = false;
  if (k !== null && !k.dead && k.kneelRelief > 0) f = k;
  else for (let i = 0; i < E.length; i++) {
    const e = E[i]; if (e.dead || e.state === 'dead' || !e.active || e.hid || e.buried || e.kneelRelief > 0 || e.low || Math.abs(e.gy - h.y) > 130) continue;
    const dx = e.x - h.x, dz = e.z - h.z, d = dx * dx + dz * dz, a = e.state === 'attack', r = far(e); if (d > r * r || (fa && !a) || (a === fa && d >= fd)) continue; f = e; fd = d; fa = a;
  }
  let ux = h.dirX, uz = h.dirZ, s = 84; if (f !== null) { const dx = f.x - h.x, dz = f.z - h.z, d = Math.sqrt(dx * dx + dz * dz); if (d > 1) { ux = dx / d; uz = dz / d; } s = Math.max(BRAN.near + 2, Math.min(d * 0.5, 120, Math.max(d - f.r - BRAN.half - 12, 0))); if (f === k) s = Math.max(BRAN.near + 2, d - f.r - BRAN.half - 16); }
  const cx = h.x + ux * s, cz = h.z + uz * s, lim = BRAN.near * BRAN.near;
  const run = f !== null && f !== k && f.state === 'attack' && f.atk !== null && f.atk.charge === true ? f : null;
  for (let way = run === null ? 1 : 0; way < 2; way++) for (let ring = 0; ring <= 6; ring++) {   // the nearest free place to the best one (way 0: only in the lane of him who runs; way 1: anywhere)
    const n = ring === 0 ? 1 : 12; let best = 1e9, bx = 0, bz = 0, bg = 0;
    for (let j = 0; j < n; j++) {
      const a = j * 2 * Math.PI / n, x = cx + Math.cos(a) * ring * 22, z = cz + Math.sin(a) * ring * 22, dx = x - h.x, dz = z - h.z, d2 = dx * dx + dz * dz; if (d2 < lim || (way === 0 && !lane(run, x, z))) continue;
      const q = -(dx * ux + dz * uz); if (q >= best || !room(S, x, z, BRAN.place)) continue; best = q; bx = x; bz = z; bg = S.g;
    }
    if (best < 1e9) { S.g = bg; return take(S, A, bx, bz, f !== null ? f.x - bx : ux, f !== null ? f.z - bz : uz); }
  }
  for (let ring = 0; ring < 3; ring++) for (let j = 0; j < 12; j++) {   // else beside the hunter, where a man just fits
    const a = Math.atan2(uz, ux) + (j & 1 ? 1 : -1) * ((j + 1) >> 1) * Math.PI / 6, x = h.x + Math.cos(a) * (50 + ring * 14), z = h.z + Math.sin(a) * (50 + ring * 14); if (room(S, x, z, BRAN.side)) return take(S, A, x, z, f !== null ? f.x - x : ux, f !== null ? f.z - z : uz);
  }
  return false;
}
/** the hunter makes room: nobody stands inside another (walls hold him) */
function shove(S, h, x, z, step) {
  if (h.dead || h.act === 'hook' || h.y > S.ally.ny + 70) return; let dx = h.x - x, dz = h.z - z; const d = Math.sqrt(dx * dx + dz * dz); if (d >= 46) return; if (d < 1e-3) { dx = -S.ally.ndX; dz = -S.ally.ndZ; } else { dx /= d; dz /= d; }
  const k = Math.min(46 - d, step); S.qx = dx * k; S.qz = dz * k; S._mq(h);
}
/** FIRE-RULES: on a half sun he stands in the middle of the way for as long as he is needed: who walks straight against his back is led round him, close by, on the side he is on already (so a thumb that only pushes forward passes the fire in his lee) */
function roundHim(S, A, h, dt) {
  if (h.dead || S.hold || !h.onGround || h.act !== null || h.move !== null || h.dashT > 0 || h.hurtT > 0 || !(h.m > 0.3)) return; const dx = A.x - h.x, dz = A.z - h.z, d = Math.sqrt(dx * dx + dz * dz); if (d > 58 || d < 1e-3) return;
  const f = (dx * h.ux + dz * h.uz) / d; if (f < 0.35) return; const c = h.ux * dz - h.uz * dx, s = c < 0 ? 1 : c > 0 ? -1 : 1, v = 200 * h.m * dt * f; S.qx = (dz / d) * -s * v; S.qz = (dx / d) * s * v; S._mq(h);
}
function land(S, C, A, h) {
  const m = C.mark; C.due = -1; C.sure = false;
  if (A.sign && m === null) { const dx = A.nx - h.x, dz = A.nz - h.z; if (dx * dx + dz * dz < 38 * 38 || !room(S, A.nx, A.nz, BRAN.side)) A.sign = false; else A.ny = S.g; }   // (something has moved there meanwhile)
  if (!A.sign && !place(S, C, A)) { refund(S, C); S.emit('deny', h, 'skill', 'room'); return; }
  spent(C); if (A.on && A.mark !== null) S.onMark?.(A.mark, false);
  A.sign = false; A.on = true; A.state = 'stand'; A.x = A.nx; A.y = A.ny; A.z = A.nz; A.dirX = A.ndX; A.dirZ = A.ndZ; A.t = 0; A.dur = m !== null ? 1e9 : lv(S)[0]; A.mark = m !== null ? m.id : null; A.taken = false; A.takenT = 0; A.jolt = 0; A.hits = 0; C.foes.fill(-1); C.turnT = 0.35;
  const b = A.box; if (b !== null) { b.x0 = A.x - BRAN.half; b.x1 = A.x + BRAN.half; b.z0 = A.z - BRAN.half; b.z1 = A.z + BRAN.half; b.y0 = A.y - 6; b.y1 = A.y + BRAN.h; b.solid = true; }
  S.emit('call', h, 'bran', 'cast', A); S.emit('ally', A, 'land'); S.emit('shake', 5);
  if (C.mark !== null) S.onMark?.(C.mark.id, true);
  const k = C.knight; if (k !== null && k.kneelRelief > 0 && !k.dead) { C.served = k.id; C.servedT = 3; if (k.def.onRelief) k.def.onRelief(S, k, A); S.emit('ally', A, 'relief', k); }
  round(S, A, BRAN.fall, LAND, null);
  C.mark = null; C.knight = null; C.kind = 0; C.near = null;
}
/** everyone within r of him: struck, driven off and down. mv = the row of the blow; from = the one whose great blow goes back to him */
function round(S, A, r, mv, from) {
  const own = A.box, was = own !== null && own.solid; if (own !== null) own.solid = false;   // (his own body is no wall between him and the two who stand nearest)
  const E = S.enemies; for (let i = 0; i < E.length; i++) {
    const e = E[i], D = e.def; if (e.dead || e.state === 'dead' || !e.active || e.hid || e.buried || e.kneelRelief > 0 || e.low || e.kneel > 0 || Math.abs(e.gy - A.y) > 90) continue;
    let dx = e.x - A.x, dz = e.z - A.z; const d = Math.sqrt(dx * dx + dz * dz); if (d > r + e.r * 0.5) continue; if (!S.clearLine(A.x + (d > 1 ? dx / d : 0) * (BRAN.half + 3), A.z + (d > 1 ? dz / d : 0) * (BRAN.half + 3), e.x, e.z, A.y + 60) && d > BRAN.half * 1.5 + e.r) continue;
    if (d > 1) { dx /= d; dz /= d; } else { dx = A.dirX; dz = A.dirZ; }
    if (mv === LAND && e.atk !== null && e.atk.chain === true && e.state === 'attack') continue;   // (a hook is coming: he lands in its line and wants the chain, takeBlow)
    if (D.fade != null) e.revealT = Math.max(e.revealT, 0.5); e.solid = D.fade != null ? true : e.solid;
    const hit = e === from; if (hit && !D.boss && !D.fly) S.staggerEnemy(e, BRAN.reel, true);   // (his own blow opens his guard: armour does not stop it)
    if (!S._hitEnemy(e, mv, A) || e.state === 'dead') continue; const kb = mv.kb[0] * (1 - D.weight * 0.8);
    if (D.boss) { if (hit) S.addPoise(e, (D.poiseParry ?? 35) * 1.5); continue; }
    if (e.state === 'rise') continue;
    if (D.fly) { if (e.state === 'attack') S._cancelAttack(e, 1); e.stagger = 0.9; e.state = 'stagger'; e.stateT = 0; e.phase = null; e.atk = null; e.tele = 0; S.emit('stagger', e, 0.9); }
    else { S.staggerEnemy(e, hit ? BRAN.reel : small(D) ? BRAN.fallT : BRAN.reelT, true); e.fell = !hit && small(D) && e.state === 'stagger' ? BRAN.fallT : 0; }   // (e.fell: the picture lays it on its back, motion.js)
    e.kx = dx * kb; e.kz = dz * kb * 0.9;
  }
  if (own !== null) own.solid = was;
}

// ───────── he stands ─────────
function leave(S, A) { if (A.box !== null) A.box.solid = false; const m = A.mark; A.mark = null; A.state = 'go'; A.t = 0; A.dur = BRAN.out; if (m !== null) S.onMark?.(m, false); S.emit('ally', A, 'go'); }
function stand(S, C, A, h, dt) {
  A.t += dt; if (A.jolt > 0) A.jolt = Math.max(0, A.jolt - dt * 3.2);
  if (A.state === 'go') { if (A.t >= BRAN.out) { A.on = false; A.state = ''; S.emit('ally', A, 'gone'); } return; }
  if (A.mark === null && A.t >= A.dur) { leave(S, A); return; }
  if (A.mark !== null && A.taken) { A.takenT += dt; if (A.takenT > BRAN.again) { A.taken = false; A.takenT = 0; } }
  shove(S, h, A.x, A.z, 300 * dt); if (A.mark !== null) roundHim(S, A, h, dt);
  const E = S.enemies, F = C.foes, turn = (C.turnT -= dt) <= 0; let foe = null, fd = 1e12; if (turn) C.turnT = 0.4;
  for (let i = 0; i < E.length; i++) {
    const e = E[i]; if (e.dead || e.state === 'dead' || !e.active || e.hid) continue; const dx = A.x - e.x, dz = A.z - e.z, d2 = dx * dx + dz * dz; if (d2 > 160000) continue;
    const a = e.atk;
    if (e.state !== 'attack' || a === null) {   // one who is near and cannot come at the hunter goes for him
      if (turn && e.state === 'chase' && !e.def.fly && !e.def.boss && e.stagger <= 0 && e.stun <= 0 && e.cd < 0.4 && d2 < fd && d2 < (BRAN.turn + e.r + BRAN.half) * (BRAN.turn + e.r + BRAN.half) && Math.abs(e.gy - A.y) < 60) { const q = e.def.attacks[0], hx = h.x - e.x, hz = h.z - e.z; if (q !== undefined && !q.shot && !q.summon && !q.pulse && hx * hx + hz * hz > d2) { foe = e; fd = d2; } }
      continue;
    }
    if (e.stagger > 0 || e.stun > 0 || e.hitDone || a.shot || a.summon || a.pulse || e.pullT > 0) continue;
    const t = e.stateT + dt; let his = false; for (let j = 0; j < F.length; j++) if (F[j] === e.id) his = true;
    if (t < a.windup) { if (his) { S._tx = dx; S._tz = dz; S._tr = 12; S._turnS(e, dt); } continue; }
    if (t >= a.windup + a.strike || !S._atkHits(e, a, A)) continue;
    const hx = h.x - e.x, hz = h.z - e.z; if (!his && hx * hx + hz * hz < d2) continue;   // (the hunter stands nearer to it than he does: he covers nobody from there)
    takeBlow(S, A, e, a, dx, dz);
  }
  if (foe !== null && S.mayAttack(foe)) { let k = 0; for (let j = 0; j < F.length; j++) if (F[j] === foe.id || F[j] < 0) { k = j; break; } F[k] = foe.id; S._tx = A.x - foe.x; S._tz = A.z - foe.z; S._tr = 60; S._turnS(foe, dt); S.startAttack(foe, foe.def.attacks[0]); }
  const Q = S.shots; for (let i = 0; i < Q.length; i++) {   // a shot goes out on the shield
    const s = Q[i]; if (s.dead || s.friendly) continue; const x = s.x + s.vx * dt, z = s.z + s.vz * dt, k = BRAN.half + 6; if (x < A.x - k || x > A.x + k || z < A.z - k || z > A.z + k || s.y < A.y - 6 || s.y > A.y + BRAN.h + 6) continue;
    s.dead = true; const d = Math.sqrt(s.vx * s.vx + s.vz * s.vz) || 1; jolt(A, 0.5, s.vx / d, s.vz / d); S.hooks.spark?.(s.x, s.y, s.z, 'guard'); S.emit('shot', s, 'block'); S.emit('ally', A, 'shot', null);
  }
}
const jolt = (A, k, x, z) => { A.jolt = Math.max(A.jolt, k); A.joltX = x; A.joltZ = z; A.hits++; };
/** a blow has reached him: a common one glances off; the first great one goes back to where it came from; a second one goes past him; a chain is hauled in */
function takeBlow(S, A, e, a, dx, dz) {
  const d = Math.sqrt(dx * dx + dz * dz) || 1, great = big(a); if (great && A.taken && a.chain !== true) return;
  e.hitDone = true; dx /= d; dz /= d; jolt(A, great ? 1 : 0.55, dx, dz); if (A.mark === null) { A.dirX = -dx; A.dirZ = -dz; }
  if (a.chain === true) { if (e.def.onHaul) e.def.onHaul(S, e, a, A); S.emit('ally', A, 'haul', e); return; }
  S.hooks.spark?.(A.x - dx * 26, A.y + 62, A.z - dz * 26, 'guard');
  if (!great) { S.emit('ally', A, 'jolt', e); return; }
  A.taken = true; A.takenT = 0; const did = e.def.onGuard ? e.def.onGuard(S, e, a, 'ally') === true : false;
  S.emit('ally', A, 'great', e); S.emit('shake', 9); S.stop = Math.max(S.stop, 0.07); round(S, A, lv(S)[2], BACK, did ? null : e);
}
