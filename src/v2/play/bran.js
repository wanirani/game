// v2 play - BRAN, the squire with the shield (PIECE 4). His rules; the numbers are TUNE.bran (tune.js), his blows BRAN_MOVES (moves.js), his row KITS.bran (heroes.js). Pure: no picture, no sound of its own, runs in Node.
//   He is HEAVY AND QUICK: run 390, the shield up in the tick of the touch, a surge instead of a roll, and with the shield up he goes on walking (300) while blows ring on it.
//   GUARD    press: the shield is up on that tick, it cuts any blow of his. Stick pushed: a surge of 150 px in 0.26 s where the stick points (front safe, back not), rest 0.44 s from its start. Still held: he walks, turns freely, a
//            blocked blow neither stops nor pushes him. The first TUNE.parryWin s: 「맞받기」 (riposte). Only blows marked guard: 'break' go through. Stick at rest: he plants it where he stands
//   GUARD + ATTACK  the ram: 330 px at 720 px/s, steers a little; small foes ride on the shield and are crushed against a wall; a heavy one reels and he stands
//   SKILL    he sets the shield down (0.25 s), then 1.5 s: everybody near turns to him, what comes from the front stops · BELL  hammer on the shield, a bronze ring r 300 pushes and staggers; sim.relief?.(sim, hero) is asked first
//   GAUGE    five rays (sim.bran.rays): a block 1, a parry 2, a gust walked through 1 (gustPassed). Full: GREAT BLOW 「새벽 서약」 (inp.ult): the foes stand still, a wall of light runs 600 px ahead, then the hammer
//   THE CHARGE  a foe's kind row says onGuard: meetCharge. Hooked in Sim.runAttack: onGuard(sim, e, atk, who, answer), who 'hero' | 'ally', answer 'guard' | 'parry'. Met: both stand on one line, TUNE.bran.meet.gap apart, one
//            clock for the two bodies (hero.actT = e.animT), slide back and come to rest; a second press of attack, or 1.2 s of holding, and he throws him (open 4 s); let go before = he is thrown
//   hero.act  'surge' 'shield' 'riposte' 'ram' 'plant' 'bronze' 'shove' 'heave' 'oath' (motion.js poses them) · the foe's state and anim while he is held: 'meet'
//   EVENTS   surge(hero) · guardUp(hero) · guard(x, y, z, chip, src) · parry(x, y, z, src) · guardBreak(hero, src) · ram(hero, 'start'|'catch'|'crush'|'bump'|'end', e) · plant(hero, 'down'|'stand'|'end') · bell(hero, 'echo', r) + bronze(hero, 'go') ·
//            rays(hero, n, why) · shove(hero, 'meet'|'rest'|'heave'|'thrown'|'lost', e) · oath(hero, 'start'|'line'|'shield'|'run'|'hammer'|'end', n, x, y, z)
//   THE SCENE reads sim.bran: rays · jolt (1 -> 0 after a block), joltX, joltZ · stop, down (what the last blow asks of the picture: seconds of stillness, px of a push DOWN; the scene sets them back to 0) · cd
//   Nothing is made per tick; numbers go through fields.
import { TUNE } from './tune.js';
import { BRAN_MOVES as BM } from './moves.js';
import { farHit, throwBack, there } from './ult.js';
import { ringStill } from './lightables.js';
import { ringMovers, oathMovers } from './movers.js';
import { hideHis } from './heroes.js';

const RAD = Math.PI / 180, RIDE = 5, SEEN = 64, DEPTH = 310 / 410;   // DEPTH: what a px of depth is worth beside a px of width (runZ : runX)
const WALL = Object.freeze({ id: 'oath.wall', kind: 'ult', str: 'H', weapon: 'light', mv: TUNE.bran.oath.wallMv, kb: [0, 0], hitstop: 0, great: true, spare: true });
const HAMMER = Object.freeze({ id: 'oath.hammer', kind: 'ult', str: 'F', weapon: 'light', mv: TUNE.bran.oath.hammerMv, kb: [0, 0], hitstop: TUNE.bran.oath.still, great: true, spare: false });

/** the record, made once a Sim (heroes.js initHero) */
export function initBran(S) {
  S.meet = null;   // the foe that stands against his shield
  S.bran = {
    inp: { mx: 0.5, mz: 0.5, jump: false, jumpHeld: false, attack: false, attackHeld: false, dash: false, guard: false, lockNext: false, skill: false, bell: false, bellHeld: false, ult: false, src: null, set jumpUsed(v) { if (this.src !== null && this.src.jumpUsed === false) this.src.jumpUsed = v; } },
    hero: null, was: null, rays: 0.5, up: 0.5 /* what he has when he stands up after a fall (gareth.js) */, held: false, bufG: 0.5, bufS: 0.5, bufB: 0.5, bufU: 0.5, tap: 0.5, cd: 0.5, ramCd: 0.5, dx: 0.5, dz: 0.5, px: 0.5, pz: 0.5, left: 0.5, wind: 0.5, blow: false,
    ride: [null, null, null, null, null], rideN: 0, floor: false, touched: null, jolt: 0.5, joltX: 0.5, joltZ: 0.5, stop: 0.5, down: 0.5, anvil: 0, snd: -1,
    ringT: 0.5, ringR: 0.5, ringX: 0.5, ringY: 0.5, ringZ: 0.5, ringOn: false, ids: new Int32Array(SEEN), idN: 0,
    ux: 0.5, uz: 0.5, d0: 0.5, gap: 0.5, clock: 0.5, thrown: false, rest: false, set: false, won: false, heaveAt: 0.5, v: 0.5,
    shields: 0, line: false, run: false, hammer: false, front: 0.5, paid: 0.5,
  };
  const R = S.bran; for (const k in R) if (typeof R[k] === 'number' && k !== 'rideN' && k !== 'idN' && k !== 'anvil' && k !== 'snd' && k !== 'shields') R[k] = 0;
}
/** what his body was in the middle of ends (a fall, a swap, another place) */
export function clearBran(S) {
  const R = S.bran; leave(S, S.hero, R.was); R.was = null; if (S.meet !== null) part(S); R.held = false; R.bufG = R.bufS = R.bufB = R.bufU = 0; R.tap = 0; R.ringOn = false; R.jolt = 0; R.stop = 0; R.down = 0; R.ramCd = 0; R.cd = 0;
}
/** the gauge */
export function addRays(S, v, why) {
  const R = S.bran, a = Math.floor(R.rays + 1e-6); R.rays = Math.min(TUNE.bran.rays, R.rays + v); const b = Math.floor(R.rays + 1e-6); if (b !== a) S.emit('rays', S.hero, b, why);
}
/** a gust of the furnace has gone over his shield (the place that blows calls it, once a gust) */
export function gustPassed(S) { if (S.kit.id === 'bran' && S.hero.guard) addRays(S, TUNE.bran.rayGust, 'gust'); }

/**
 * HIS HANDS, once a tick before the hero moves (Sim.update). The attack, the jump, the stick and the choice of a foe are the hunter's own rules and go on; the guard, the skill, the bell and the great blow are kept here,
 * TUNE.bufT s each, the newest press wins.
 */
export function branHands(S, dt, inp) {
  const R = S.bran, h = S.hero, I = R.inp, B = S._buf, T = TUNE;
  if (h !== R.hero) { if (R.hero !== null) R.rays = R.up; R.hero = h; clearBran(S); }
  hideHis(S);
  const pG = !!inp.dash || B.dash, pS = !!inp.skill || B.skill, pB = !!inp.bell || B.bell, pU = !!inp.ult || B.ult, pA = !!inp.attack || B.attack, pJ = !!inp.jump || B.jump; B.dash = B.skill = B.bell = B.ult = false;
  I.src = inp; I.mx = inp.mx || 0; I.mz = inp.mz || 0; I.jump = !!inp.jump; I.jumpHeld = !!inp.jumpHeld; I.attack = !!inp.attack; I.lockNext = !!inp.lockNext;
  h.reso = (R.rays / T.bran.rays) * Math.min(T.ult.cells, Math.floor(h.resoMax + 1e-6));   // (the button of the great blow fills with his rays)
  h.hookId = null; h.knellId = null; h.skillMode = 'call'; h.bellOk = h.bellCd <= 0;
  if (h.dead || S.hold) { R.held = false; R.bufG = R.bufS = R.bufB = R.bufU = 0; if (h.dead) { if (S.U.freeze && !S.U.on) S.U.freeze = false; if (S.meet !== null) part(S); } return I; }
  R.held = !!inp.guard;
  if (pG || pS || pB || pU || pA || pJ) {
    if (pG) R.blow = true;
    R.bufG = pG ? T.bufT : pA && R.bufG > 0 ? R.bufG : 0; R.bufS = pS ? T.bufT : 0; R.bufB = pB ? T.bufT : 0; R.bufU = pU ? T.bufT + T.bufHold : 0;
    if (!pA && (pG || pS || pB || pU)) h.queued = 0; if (!pJ && (pG || pS || pB || pU)) h.bufJ = 0;
  }
  if (R.cd > 0) R.cd -= dt; if (R.ramCd > 0) R.ramCd -= dt; if (R.jolt > 0) R.jolt = Math.max(0, R.jolt - dt * 7);
  if (h.act === null && h.dashT > 0) h.dashT = 0;
  if (h.act !== 'oath' && S.U.freeze && !S.U.on) S.U.freeze = false;
  if (R.ringOn) bronzeRing(S, dt);
  return I;
}
/** what the button of the great blow reads (ult.js stateUlt) */
export function stateBran(S) { const h = S.hero, k = S.bran.rays / TUNE.bran.rays; h.ultK = k; h.ultOk = k >= 1 - 1e-6 && !h.dead && !S.hold && h.act !== 'oath' && h.act !== 'shove' && h.act !== 'heave'; }

// ───────── the tick (Sim._tools, in the place of the hunter's things). -> true = he is held by what he does; false = the common rules move him ─────────
export function branTools(S, h, dt, moving) {
  const R = S.bran, T = TUNE, Q = T.bran;
  if (R.was !== h.act) { leave(S, h, R.was); R.was = h.act; }
  // the kept presses grow old here; one that cannot be kept says why
  if (R.bufU > 0) { if (R.rays < Q.rays - 1e-6) { R.bufU = 0; S.emit('deny', h, 'ult', 'reso'); } else { R.bufU -= dt; if (R.bufU <= 0) S.emit('deny', h, 'ult', 'busy'); } }
  if ((R.bufB > 0 || R.bufS > 0) && h.onGround && (h.act === null || h.act === 'shield') && (h.move === null || (h.move.kind !== 'plunge' && h.moveT >= h.move.hit[1])) && S.relief(S, h) === true) { R.bufB = R.bufS = 0; return h.act !== null && act(S, h, dt, moving); }   // the relief is asked first: it costs no rest and waits for none (the gold button beside a kneeling man always answers)
  if (R.bufB > 0) { if (h.bellCd > R.bufB) { R.bufB = 0; S.emit('deny', h, 'bell', 'cd'); } else R.bufB -= dt; }
  if (R.bufS > 0) { if (h.callCd > R.bufS) { R.bufS = 0; S.emit('deny', h, 'skill', 'cd'); } else R.bufS -= dt; }
  if (R.bufG > 0) R.bufG -= h.onGround ? dt : dt * 0.5;   // (a tap of the shield in a jump is answered when he lands)
  if (h.act !== null && act(S, h, dt, moving)) { R.was = h.act; return true; }
  if (R.was !== h.act) { leave(S, h, R.was); R.was = h.act; }
  if (h.move === BM.c3 && h.act === null) { if (h.moveT < BM.c3.hit[0]) R.floor = false; else if (!R.floor) { R.floor = true; S.hooks.spark?.(h.x + h.dirX * 62, h.y, h.z + h.dirZ * 50, 'slam'); sound(S, 'bran.floor', h); R.down = Math.max(R.down, 6); S.emit('floor', h); } }   // his third blow goes into the stones whether it finds anybody or not
  const mv = h.move, fall = mv !== null && mv.kind === 'plunge' && h.plungeLand === null, past = mv === null || (mv.kind === 'plunge' ? h.plungeLand !== null : h.moveT >= mv.hit[1]), feet = h.onGround && !fall;
  if (R.bufU > 0 && feet) { R.bufU = 0; oath(S, h); return true; }
  if (R.bufB > 0 && feet && past && h.bellCd <= 0) { R.bufB = 0; if (S.relief(S, h) === true) { R.was = h.act; return h.act !== null; } begin(S, h, 'bronze'); near(S, h); return true; }
  if (R.bufS > 0 && feet && past && h.callCd <= 0) { R.bufS = 0; if (S.relief(S, h) === true) { R.was = h.act; return h.act !== null; } plant(S, h, moving); return true; }
  if (R.bufG > 0) { if (feet) raise(S, h, moving, true); }
  else if (R.held && feet && mv === null && h.queued <= 0) raise(S, h, moving, false);
  R.was = h.act; if (h.act === null) return false; act(S, h, 0, moving); R.was = h.act; return h.act !== null;
}
/** an act begins: the shield side of him decides everything else */
function begin(S, h, kind) {
  const R = S.bran; if (R.was !== null && R.was !== kind) leave(S, h, R.was); h.act = kind; h.actT = 0; h.actDone = false; h.move = null; h.combo = 0; h.plungeLand = null; h.pivot = 0; h.parryOk = 0; h.blockT = 0; h.guard = kind !== 'riposte' && kind !== 'bronze' && kind !== 'heave' && kind !== 'oath'; R.was = kind; R.dx = h.dirX; R.dz = h.dirZ;
  if (kind !== 'shield' && kind !== 'surge') { h.queued = 0; h.bufJ = 0; }
  S.emit('act', h, kind);
}
/** what an act had taken is given back, however it ended (its own end, a blow, the story) */
function leave(S, h, kind) {
  if (kind === null) return; const R = S.bran;
  if (kind === 'ram') { drop(S, h); S.emit('ram', h, 'end', null); }
  else if (kind === 'oath') { S.U.freeze = false; if (!R.hammer) { R.rays = Math.max(R.rays, R.paid); S.emit('oath', h, 'end', 1, h.x, h.y, h.z); } else { if (!R.won) R.rays = Math.max(R.rays, R.paid); S.emit('oath', h, 'end', 0, h.x, h.y, h.z); } }   // (it reached nobody and put out nothing: the rays come back, as the hunter's moon does)
  else if (kind === 'plant') S.emit('plant', h, 'end');
  else if ((kind === 'shove' || kind === 'heave') && h.act !== 'shove' && h.act !== 'heave' && S.meet !== null) part(S);
  if (h.act === null) h.guard = false;
}
/** the great blow turns to the one he has in mind, else to the nearest, as far as the seven run (near() looks 260 px: a captain who had stepped back was missed and five rays were gone) */
function aim(S, h) { const E = S.enemies, F = TUNE.bran.oath.far; let b = null, bd = F * F; for (let i = 0; i < E.length; i++) { const e = E[i]; if (!there(S, e)) continue; const dx = e.x - h.x, dz = e.z - h.z, d = dx * dx + dz * dz; if (d >= F * F || (d >= bd && e.id !== h.lock)) continue; b = e; if (e.id === h.lock) break; bd = d; } if (b !== null) S._face(h, b.x - h.x, b.z - h.z); }
/** he looks at the one he has in mind */
function near(S, h) { const e = h.lock !== null ? S.byId(h.lock) : null; if (e !== null && (e.x - h.x) * (e.x - h.x) + (e.z - h.z) * (e.z - h.z) < 260 * 260) S._face(h, e.x - h.x, e.z - h.z); }

/** the shield goes up. press = his thumb came down just now (a surge, a parry); else it is held and comes up by itself */
function raise(S, h, moving, press) {
  const R = S.bran, T = TUNE, Q = T.bran, both = h.queued > 0 || (h.move !== null && h.move.n === 0 && h.moveT < 0.07);   // (two thumbs are never on one tick)
  if (press) { R.bufG = 0; R.tap = Q.tap; if (h.parryCd <= 0) { h.parryT = T.parryWin; h.parryCd = 0.5; } }
  if (moving) S._face(h, h.ux, h.uz); else if (press) near(S, h);
  if (press && both && R.ramCd <= 0) { ram(S, h, moving); return true; }
  if (press && moving && R.cd <= 0) { begin(S, h, 'surge'); R.cd = Q.surge[2]; R.dx = h.ux; R.dz = h.uz; R.left = Q.surge[0]; S.emit('surge', h); sound(S, 'bran.surge', h); S.hooks.spark?.(h.x, h.y + 6, h.z, 'dust'); }
  else { begin(S, h, 'shield'); if (press) sound(S, 'bran.raise', h); }
  S.emit('guardUp', h); return true;
}
function brake(h, dt, r) { const k = Math.min(1, r * dt); h.vx -= h.vx * k; h.vz -= h.vz * k; }
/** he turns toward the stick, S._tr rad at most (numbers through fields: an argument that is a fraction makes a box) */
function turnStick(S, h) { const ux = h.ux, uz = h.uz, cr = h.dirX * uz - h.dirZ * ux, ad = Math.atan2(Math.abs(cr), h.dirX * ux + h.dirZ * uz); S._ra = (cr < 0 ? -1 : 1) * Math.min(ad, S._tr); S._rotS(h); }
/** out of the act he is in, back to the common rules on this very tick (a jump, a blow that is waiting, the stick) */
function out(S, h) { leaveTo(S, h, null); return false; }
function leaveTo(S, h, to) { const was = S.bran.was; h.act = to; if (to === null) h.guard = false; leave(S, h, was); S.bran.was = to; }

/** a press made while his hands are full does not grow old: it is answered the tick they are free (the shield set down, the hammer on its way to the bell) */
function keep(S, h) { const R = S.bran, T = TUNE.bufT; if (h.queued > 0) h.queued = T; if (h.bufJ > 0) h.bufJ = T; if (R.bufG > 0) R.bufG = T; }
/** a tick of what he does. -> false = it is over, the common rules have him from this tick on */
function act(S, h, dt, moving) {
  const R = S.bran, T = TUNE, Q = T.bran, a = h.act, t0 = h.actT, t = (h.actT += dt);
  if (a === 'surge') {
    const D = Q.surge[1], v0 = Q.surge[0] / (D * 0.675); let v = v0 * (1 - 0.65 * Math.min(1, (t + S.ldt * 0.5) / D)); R.tap -= dt;
    if (h.bufJ > 0) return out(S, h);
    if (h.queued > 0 && R.ramCd <= 0 && t >= 0.04) { ram(S, h, moving); return true; }
    if (v * S.ldt > R.left) v = R.left / S.ldt; R.left -= v * S.ldt; S._face(h, R.dx, R.dz); h.vx = R.dx * v; h.vz = R.dz * v * 0.82; if (dt > 0) { shoulder(S, h); steps(S, h, dt); }
    if (R.left <= 1e-6) { if (R.held || R.tap > 0) { h.act = 'shield'; h.actT = 0; R.was = 'shield'; } else return out(S, h); }
    return true;
  }
  if (a === 'shield') {
    h.guardT += dt; R.tap -= dt;
    if (R.bufG > 0) { raise(S, h, moving, true); return true; }
    if (h.bufJ > 0) return out(S, h);
    if (h.queued > 0) { if (R.ramCd <= 0) { ram(S, h, moving); return true; } return out(S, h); }
    if ((R.bufB > 0 && h.bellCd <= 0) || (R.bufS > 0 && h.callCd <= 0) || R.bufU > 0) return out(S, h);
    if (!R.held && R.tap <= 0) return out(S, h);
    if (moving) {   // he walks behind it: the speed goes the way he looks, he turns freely
      S._tr = Q.turn * dt; turnStick(S, h); const c = Math.max(0, h.dirX * h.ux + h.dirZ * h.uz), v = (R.wind > 0 ? Q.gust : Q.walk + 15 * Math.floor(R.rays)) * h.m * c, k = Math.min(1, T.accel * dt);
      h.vx += (h.dirX * v - h.vx) * k; h.vz += (h.dirZ * v * DEPTH - h.vz) * k; if (dt > 0) lean(S, h, dt); steps(S, h, dt);
    } else brake(h, dt, 14);
    return true;
  }
  if (a === 'riposte') {
    brake(h, dt, 14); if (h.bufJ > 0 && t > 0.1) return out(S, h);
    if (h.queued > 0 && t >= 0.12) return out(S, h);
    if (t >= Q.riposte || (moving && t >= 0.2) || (R.bufG > 0 && t > 0.12) || (R.held && t >= 0.26)) return out(S, h);
    return true;
  }
  if (a === 'ram') return ramTick(S, h, dt, t, moving);
  if (a === 'plant') {
    brake(h, dt, 14); const P = Q.plant; if (t0 < P[0] && t >= P[0]) { S.emit('plant', h, 'stand'); sound(S, 'bran.plant', h); R.down = Math.max(R.down, 4); }
    if (t >= P[0]) turnThem(S, h, dt); else keep(S, h);
    if (h.bufJ > 0 && t > P[0]) return out(S, h);
    if (h.queued > 0 && t > P[0] && R.ramCd <= 0) { ram(S, h, moving); return true; }
    if (t >= P[0] + P[1] || (R.bufG > 0 && t > P[0]) || (R.bufU > 0 && t > P[0])) return out(S, h);
    return true;
  }
  if (a === 'bronze') {
    brake(h, dt, 14); if (t0 < Q.bronze[1] && t >= Q.bronze[1]) bronzeGo(S, h);
    if (t < Q.bronze[1]) keep(S, h); if (t >= Q.bronze[0] || (t > Q.bronze[1] + 0.06 && (R.bufG > 0 || h.queued > 0 || h.bufJ > 0))) return out(S, h);
    return true;
  }
  if (a === 'shove' || a === 'heave') return shove(S, h, dt, t);
  if (a === 'oath') return oathTick(S, h, dt, t0, t, moving);
  return out(S, h);
}
/** his steps while he walks behind the shield (the common gait rests while an act holds him) */
function steps(S, h, dt) {
  const T = TUNE, sp = Math.sqrt(h.vx * h.vx + h.vz * h.vz); if (sp < 24 || !h.onGround) return; h.gaitMode = 'run'; const g0 = h.gait, g1 = g0 + (sp * dt) / T.strideRun, gl = T.stepL.run;
  if (g1 >= 1) { h.lastStep = 'R'; S.emit('step', 'R', sp, h); } else if (g0 < gl && g1 >= gl) { h.lastStep = 'L'; S.emit('step', 'L', sp, h); } h.gait = g1 % 1;
}
/** the surge does not go through anybody: a small one is pushed aside by the shield, a heavy one stops him */
function shoulder(S, h) {
  const E = S.enemies; for (let i = 0; i < E.length; i++) {
    const e = E[i], D = e.def; if (e.dead || e.state === 'dead' || !e.active || !e.solid || e.hid || e.buried || D.fly || Math.abs(e.y - h.y) > 60) continue; const dx = e.x - h.x, dz = e.z - h.z, f = dx * h.dirX + dz * h.dirZ, l = Math.abs(dz * h.dirX - dx * h.dirZ), R = e.r + h.r + 12; if (f < 0 || f > R + 8 || l > R * 0.9) continue;
    if (small(D)) { e.kx = h.dirX * 420; e.kz = h.dirZ * 360; if (e.stun < 0.12) e.stun = 0.12; if (e.state === 'attack') S._cancelAttack(e, 0.4); } else { h.vx = 0; h.vz = 0; }
  }
}
/** walking behind the shield he goes through nobody: a small one is driven along before it, against a heavy one he stands */
function lean(S, h, dt) {
  const E = S.enemies; for (let i = 0; i < E.length; i++) {
    const e = E[i], D = e.def; if (e.dead || e.state === 'dead' || !e.active || !e.solid || e.hid || e.buried || D.fly || Math.abs(e.y - h.y) > 60) continue; const dx = e.x - h.x, dz = e.z - h.z, f = dx * h.dirX + dz * h.dirZ, l = Math.abs(dz * h.dirX - dx * h.dirZ), R = e.r + h.r + 12; if (f <= 0 || f > R + 6 || l > R * 0.8) continue;
    let pen = R - f + (h.vx * h.dirX + h.vz * h.dirZ) * dt; if (pen <= 0) continue;
    if (small(D)) { const x = e.x, z = e.z; S.ex = h.dirX * Math.min(pen, 4); S.ez = h.dirZ * Math.min(pen, 4); S._emq(e); pen -= (e.x - x) * h.dirX + (e.z - z) * h.dirZ; }
    if (pen > 0) { const v = Math.max(0, h.vx * h.dirX + h.vz * h.dirZ), c = Math.min(v, pen / dt); h.vx -= h.dirX * c; h.vz -= h.dirZ * c; }
  }
}
const small = (D) => D.weight < 0.5 && !D.boss && !D.elite && !D.poise;

// ───────── the answer of the shield (Sim._hurt): ax, az = from him to where it comes from in sim.ex, sim.ez ─────────
/** -> null: it goes through (the hunter's common lines hurt him) */
export function shieldAnswer(S, h, dmg, src) {
  if (!h.guard) return null; const R = S.bran, T = TUNE, atk = src.atk, ax = S.ex, az = S.ez; if (!(ax * h.dirX + az * h.dirZ > Math.cos(T.guardArc * RAD))) return null;
  const px = h.x + ax * 30, py = h.y + 62, pz = h.z + az * 30, a = h.act;
  if (h.parryT > 0 && (a === 'shield' || a === 'surge') && (atk === undefined || atk === null || atk.parry !== false)) {   // 「맞받기」
    h.parryT = 0; h.ifr = Math.max(h.ifr, 0.3); S._face(h, ax, az); begin(S, h, 'riposte'); addRays(S, T.bran.rayParry, 'parry');
    if (src.e && !src.shot) { S.staggerEnemy(src.e, (atk && atk.staggerT) ?? T.bran.riposteT); }
    S.stop = Math.max(S.stop, 0.12); R.stop = Math.max(R.stop, 0.12); R.down = Math.max(R.down, 5); S.emit('parry', px, py, pz, src); sound(S, 'bran.parry', h); S.hooks.spark?.(px, py, pz, 'parry'); return 'parry';
  }
  if (atk !== undefined && atk !== null && atk.guard === 'break' && atk.charge !== true) { S.emit('guardBreak', h, src); sound(S, 'bran.break', h); return null; }
  const chip = atk && atk.guard === 'chip' ? Math.round(dmg * (atk.chip ?? 0.3) * T.bran.chip) : 0;
  R.jolt = 1; R.joltX = -ax; R.joltZ = -az; addRays(S, T.bran.rayBlock, 'block');   // (his feet do not hear of it)
  if (chip > 0) { h.hp -= chip; h.flash = 0.6; S.hooks.number?.(h.x, h.y + 100, h.z, '-' + chip, '#ffb060'); }
  S.stop = Math.max(S.stop, 0.04); R.stop = Math.max(R.stop, 0.04); R.down = Math.max(R.down, 2.5); S.emit('guard', px, py, pz, chip, src); sound(S, 'bran.block', h); S.hooks.spark?.(px, py, pz, 'guard'); if (h.hp <= 0) S._die(h); return 'guard';
}
function sound(S, name, at) { S.hooks.sound?.(name, at); }
/** a blow of his has met somebody (Sim._hitEnemy, row.own): his own stillness, the push of the picture goes DOWN, the sound; every third one the anvil answers */
export function struck(S, mv, e, blocked, kill) {
  const R = S.bran, st = mv.hitstop * (blocked ? 1.2 : 1); S.stop = Math.max(S.stop, st); R.stop = Math.max(R.stop, st); const dn = mv.str === 'F' ? 9 : mv.str === 'H' ? 5 : 4; if (dn > R.down) R.down = dn;
  if (small(e.def) && !e.def.fly && !e.def.floats && !blocked && (mv.str === 'H' || mv.str === 'F')) e.jk += 50;   // (the picture: it leaves the ground, motion.js popUp)
  if (S._tick !== R.snd && mv.snd !== '') { R.snd = S._tick; sound(S, mv.snd, e); if (mv.kind === 'combo' && ++R.anvil % 3 === 0 && mv.snd !== 'bran.anvil') sound(S, 'bran.note', e); }
}

// ───────── the ram ─────────
function ram(S, h, moving) {
  const R = S.bran, Q = TUNE.bran; if (moving) S._face(h, h.ux, h.uz); else near(S, h); begin(S, h, 'ram'); h.queued = 0; R.ramCd = Q.ram[3]; R.rideN = 0; R.touched = null; R.left = 0; R.px = h.x; R.pz = h.z; h.hitIds.clear(); h.vx = h.dirX * Q.ram[0]; h.vz = h.dirZ * Q.ram[0] * 0.82; h.parryT = 0; h.sweepWin = 0;
  S.emit('ram', h, 'start', null); sound(S, 'bran.charge', h); S.hooks.spark?.(h.x, h.y + 6, h.z, 'dust');
}
function drop(S, h) {   // the riders fly on
  const R = S.bran; for (let i = 0; i < R.rideN; i++) { const e = R.ride[i]; R.ride[i] = null; if (e === null || e.dead || e.state === 'dead') continue; e.kx = h.dirX * 480; e.kz = h.dirZ * 400; e.stagger = Math.max(e.stagger, 0.5); } R.rideN = 0;
}
function rider(R, e) { for (let i = 0; i < R.rideN; i++) if (R.ride[i] === e) return true; return false; }
function ramTick(S, h, dt, t, moving) {
  const R = S.bran, Q = TUNE.bran, V = Q.ram[0], E = S.enemies;
  if (R.left > 0) {   // stands behind what he struck, the shield still up
    R.left -= dt; brake(h, dt, 18); if (R.left <= 0 || h.bufJ > 0) { if (R.held && h.bufJ <= 0) { leaveTo(S, h, 'shield'); h.guard = true; h.actT = 0; return true; } return out(S, h); } return true;
  }
  if (dt > 0 && t > dt * 1.5) { const gx = h.x - R.px, gz = h.z - R.pz; if (gx * gx + gz * gz < V * V * dt * dt * 0.16) { wall(S, h); return true; } }   // he himself ran against something
  R.px = h.x; R.pz = h.z; if (moving) { S._tr = Q.ram[2] * dt; turnStick(S, h); }
  h.vx = h.dirX * V; h.vz = h.dirZ * V * 0.82; steps(S, h, dt); if (S.brkLive > 0 && dt > 0) S.breakAt(h.x + h.dirX * 30, h.z + h.dirZ * 30, 34, 'ram');
  // whom the shield meets
  for (let i = 0; i < E.length; i++) {
    const e = E[i], D = e.def; if (e.dead || e.state === 'dead' || e.hid || e.buried || !e.solid || e === S.meet || (e.state === 'attack' && e.phase === 'strike' && e.atk !== null && e.atk.charge === true) || h.hitIds.has(e.id) || Math.abs(e.y - h.y) > 70) continue; const dx = e.x - h.x, dz = e.z - h.z, f = dx * h.dirX + dz * h.dirZ, l = Math.abs(dz * h.dirX - dx * h.dirZ); if (f < -4 || f > h.r + e.r + 26 || l > e.r + 30) continue;
    h.hitIds.add(e.id);
    if (small(D) && !D.fly && !D.floats) { S._hitEnemy(e, BM.ram, h); if (e.dead || e.state === 'dead') { e.kx = h.dirX * 700; e.kz = h.dirZ * 560; } else if (R.rideN < RIDE) { R.ride[R.rideN++] = e; e.pullT = 0; if (e.state === 'attack') S._cancelAttack(e, 0.8); S.emit('ram', h, 'catch', e); } }
    else if (D.fly || (D.floats && !D.boss && !D.poise)) { S._hitEnemy(e, BM.ram, h); if (!e.dead && e.state !== 'dead') { S.staggerEnemy(e, 0.6); throwBack(e, 420, h.dirX, h.dirZ); } }
    else {   // a heavy one reels, and Bran stands
      S._hitEnemy(e, BM.bump, h); if (!e.dead && e.state !== 'dead' && e.stagger <= 0) { if (D.boss) S.addPoise(e, D.poiseCall ?? 30); else S.staggerEnemy(e, Q.bumpT, true); }
      S.emit('ram', h, 'bump', e); stopRam(S, h); return true;
    }
  }
  // the riders: side by side on the shield; the one who cannot go on is at a wall
  for (let i = 0; i < R.rideN; i++) {
    const e = R.ride[i]; if (e.dead || e.state === 'dead') continue; const s = i === 0 ? 0 : (i % 2 === 1 ? 1 : -1) * (i > 2 ? 34 : 20), d = h.r + e.r + 17 + (i > 2 ? 16 : i > 0 ? 8 : 0), tx = h.x + h.vx * dt + h.dirX * d - h.dirZ * s, tz = h.z + h.vz * dt + h.dirZ * d + h.dirX * s;
    e.stagger = 0.2; e.state = 'stagger'; e.stun = 0; e.kx = e.kz = 0; e.atk = null; e.phase = null; e.tele = 0; const x0 = e.x, z0 = e.z; S.ex = tx - e.x; S.ez = tz - e.z; const wx = S.ex, wz = S.ez; S._emq(e); e.dirX = -h.dirX; e.dirZ = -h.dirZ;
    if (dt > 0 && t > 0.05) { const ox = tx - e.x, oz = tz - e.z, along = ox * h.dirX + oz * h.dirZ; if (along > 10 && (e.x - x0) * wx + (e.z - z0) * wz < 0.4 * (wx * wx + wz * wz) && !S.clearLine(e.x, e.z, e.x + h.dirX * (e.r + 40), e.z + h.dirZ * (e.r + 40), e.y + 40)) { wall(S, h); return true; } }
  }
  if (h.bufJ > 0) return out(S, h);
  if (t >= Q.ram[1]) { drop(S, h); stopRam(S, h); R.left = 0.06; }
  return true;
}
function stopRam(S, h) { const R = S.bran; drop(S, h); R.left = TUNE.bran.ram[4]; h.vx = 0; h.vz = 0; }
/** a wall: whoever is between it and the shield */
function wall(S, h) {
  const R = S.bran, n = R.rideN; R.rideN = 0;
  for (let i = 0; i < n; i++) { const e = R.ride[i]; R.ride[i] = null; if (e === null || e.dead || e.state === 'dead') continue; e.stagger = 0; S._hitEnemy(e, BM.crush, h); if (!e.dead && e.state !== 'dead') S.staggerEnemy(e, 1.3, true); e.kx = 0; e.kz = 0; S.emit('ram', h, 'crush', e); }
  if (n === 0) { R.down = Math.max(R.down, 6); R.stop = Math.max(R.stop, 0.05); S.stop = Math.max(S.stop, 0.05); sound(S, 'bran.block', h); S.emit('ram', h, 'crush', null); } stopRam(S, h); if (S.brkLive > 0) S.breakAt(h.x + h.dirX * 40, h.z + h.dirZ * 40, 40, 'ram');
}

// ───────── the shield set down ─────────
function plant(S, h, moving) { const Q = TUNE.bran.plant; if (moving) S._face(h, h.ux, h.uz); else near(S, h); begin(S, h, 'plant'); h.callCd = h.callCdMax = Q[0] + Q[1] + Q[2]; S.emit('plant', h, 'down'); }
/** everybody near turns to him and comes; who aims at a friend thinks better of it (sim.bran holds nothing: the ally lane reads hero.act === 'plant') */
function turnThem(S, h, dt) {
  const r = TUNE.bran.plant[3], E = S.enemies; for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.dead || e.state === 'dead' || e.hid || e.buried || e.stagger > 0 || e.stun > 0) continue; const dx = h.x - e.x, dz = h.z - e.z; if (dx * dx + dz * dz > r * r) continue; if (!e.active) { if (there(S, e)) S.wake(e); continue; } if (e.state !== 'attack') { S.turnTo(e, dx, dz, 10, dt); if (e.cd > 0.25) e.cd = 0.25; } }
}

// ───────── the bronze ring ─────────
function bronzeGo(S, h) {
  const R = S.bran, Q = TUNE.bran.bronze, E = S.enemies; h.bellCd = h.bellCdMax = TUNE.bellCd; R.ringOn = true; R.ringT = 0; R.ringR = 0; R.idN = 0; R.ringX = h.x; R.ringY = h.y; R.ringZ = h.z; R.down = Math.max(R.down, 3);
  for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.dead || e.state === 'dead' || !e.active) continue; const dx = e.x - h.x, dz = e.z - h.z; if (dx * dx + dz * dz > Q[2] * Q[2]) continue; if (e.def.onBell) e.def.onBell(S, e, 'echo'); else if (e.state === 'attack' && e.atk && e.atk.kind === 'cast' && e.phase === 'windup') { S._cancelAttack(e, 1.2); S.emit('silence', e); } }
  if (S.still.length > 0) ringStill(S); if (S.mv !== null) ringMovers(S, Q[2]);
  S.emit('bell', h, 'echo', Q[2]); S.emit('bronze', h, 'go'); sound(S, 'bran.bell', h); S.hooks.fx?.('bell.echo.none', h.x, h.y, h.z, h.dirX, h.dirZ, Q[2] / TUNE.echoR);
}
function bronzeRing(S, dt) {
  const R = S.bran, Q = TUNE.bran.bronze, E = S.enemies, h = S.hero; R.ringT += dt; R.ringR = R.ringT * Q[3]; if (R.ringR >= Q[2]) { R.ringR = Q[2]; R.ringOn = false; }
  for (let i = 0; i < E.length; i++) {
    const e = E[i], D = e.def; if (e.dead || e.state === 'dead') continue; const dx = e.x - R.ringX, dz = e.z - R.ringZ, d = Math.sqrt(dx * dx + dz * dz); if (d > R.ringR) continue; let was = false; for (let j = 0; j < R.idN; j++) if (R.ids[j] === e.id) { was = true; break; } if (was || R.idN >= SEEN) continue; R.ids[R.idN++] = e.id;
    if (D.fade != null && e.revealT < TUNE.echoReveal) { e.revealT = TUNE.echoReveal; e.solid = true; } if (!there(S, e) || Math.abs(e.gy - R.ringY) > 120 || e === S.meet) continue;
    const ax = d > 1 ? dx / d : h.dirX, az = d > 1 ? dz / d : h.dirZ; farHit(S, e, BM.ring, BM.ring.mv, ax, az); if (e.hp <= 0) { throwBack(e, Q[4], ax, az); S._kill(e); continue; }
    if (D.boss) { S.addPoise(e, D.poiseBell ?? 10); continue; } if (D.poise) { S.addPoise(e, (D.poiseBell ?? 10) * 2); if (e.stagger <= 0) e.stun = Math.max(e.stun, 0.3); } else if (e.state !== 'rise') S.staggerEnemy(e, Math.max(Q[5], e.stun), true); if (!e.dead && e.state !== 'dead') throwBack(e, Q[4], ax, az);
  }
}

// ───────── the charge met by the shield ─────────
/**
 * A foe's kind row: `onGuard: meetCharge`. who = 'hero' | 'ally', answer = 'guard' | 'parry'. Only a blow whose row says `charge: true` is met; everything else keeps its common answer.
 * hero with a shield + guard: the shove. Parried: he stands open meet.parry s. ally: he is stopped where he is and stands open meet.open s (the ally's own picture shows it)
 */
export function meetCharge(S, e, atk, who, answer) {
  const Q = TUNE.bran.meet, h = S.hero; if (atk.charge !== true || e.dead || e.state === 'dead' || S.meet !== null) return;
  if (answer === 'parry') { S.staggerEnemy(e, Q.parry, true); return; }
  if (who === 'ally') { S.staggerEnemy(e, Q.open, true); return; }
  if (S.kit.guard !== 'shield' || h.dead) return;
  const R = S.bran, dx = h.x - e.x, dz = h.z - e.z, d = Math.sqrt(dx * dx + dz * dz) || 1; R.ux = dx / d; R.uz = dz / d; R.d0 = d; R.gap = Math.max(e.def.meetGap ?? Q.gap, e.r + h.r + 10); R.clock = 0; R.thrown = false; R.rest = false; R.heaveAt = -1; R.v = Q.v; h.queued = 0; R.set = h.act === 'plant'; begin(S, h, 'shove'); S.meet = e;
  e.state = 'meet'; e.stateT = 0; e.atk = null; e.phase = null; e.tele = 0; e.kx = e.kz = 0; e.stun = 0; h.dirX = -R.ux; h.dirZ = -R.uz; e.dirX = R.ux; e.dirZ = R.uz; S.emit('shove', h, 'meet', e); sound(S, 'bran.meet', h);
}
function shove(S, h, dt, t) {
  const R = S.bran, Q = TUNE.bran.meet, e = S.meet; if (e === null && !R.thrown) return out(S, h); R.clock += dt;
  if (R.clock >= 0.05 && R.clock - dt < 0.05) { R.stop = Math.max(R.stop, 0.12); S.stop = Math.max(S.stop, 0.12); R.down = Math.max(R.down, 10); }   // the stillness of the meeting: three ticks in, when iron lies on iron (at once, the picture that stood still was his last step)
  if (h.act === 'shove') {
    if (e.dead || e.state !== 'meet') { part(S); return out(S, h); }
    R.v *= 1 - Math.min(1, Q.slow * dt); if (R.v < 16) { R.v = 0; if (!R.rest) { R.rest = true; S.emit('shove', h, 'rest', e); } } h.vx = R.ux * R.v; h.vz = R.uz * R.v; h.dirX = -R.ux; h.dirZ = -R.uz;
    if (t >= Q.least + 0.15 && !R.held && !R.set) { part(S); h.act = null; h.guard = false; R.was = null; h.vx = R.ux * 380; h.vz = R.uz * 300; h.hurtT = 0.26; h.ifr = Math.max(h.ifr, 0.8); S._cancelAttack(e, 0.8); S.emit('shove', h, 'lost', e); sound(S, 'bran.break', h); return true; }
    if ((h.queued > 0 && t >= Q.least) || t >= Q.hold) { h.queued = 0; h.act = 'heave'; R.was = 'heave'; h.actT = 0; R.heaveAt = R.clock; h.guard = true; h.vx = h.vz = 0; S.emit('shove', h, 'heave', e); sound(S, 'bran.charge', h); }
    return true;
  }
  h.vx = h.vz = 0; h.dirX = -R.ux; h.dirZ = -R.uz;
  if (!R.thrown && t >= Q.at) {
    R.thrown = true; h.guard = R.held; S.meet = null; e.state = 'chase'; S.staggerEnemy(e, e.def.openT ?? Q.open, true); S._hitEnemy(e, BM.heave, h); if (!e.dead && e.state !== 'dead') { const v = Q.back * (e.def.boss ? 1 : Q.light); e.kx = -R.ux * v; e.kz = -R.uz * v; if (!e.def.boss) e.jk += 50; }   // (a brother flies further than a captain, and leaves the ground)
    S.emit('shove', h, 'thrown', e);
  }
  if (t >= Q.heave || (R.thrown && t >= Q.at + 0.14 && (h.queued > 0 || R.bufG > 0 || h.bufJ > 0 || h.m > 0.15))) return out(S, h); return true;
}
/** the two let go of each other */
function part(S) { const e = S.meet; S.meet = null; if (e !== null && e.state === 'meet') { e.state = 'chase'; e.stateT = 0; e.cd = Math.max(e.cd, 0.6); } }
/** the foe's side of it (Sim._enemy, his state 'meet') -> true = he is held this tick */
export function meetTick(S, e, dt) { const h = S.hero; if (S.meet !== e || (h.act !== 'shove' && h.act !== 'heave') || h.dead) { if (S.meet === e) part(S); else { e.state = 'chase'; e.stateT = 0; } return false; } e.stateT += dt; lockPair(S); S._place(e); e.anim = 'meet'; e.animT = S.bran.clock; return true; }
/** one line, one distance: whatever pushed either of them this tick */
export function lockPair(S) { const R = S.bran, h = S.hero, e = S.meet; const k = Math.min(1, R.clock / 0.05), d = R.d0 + (R.gap - R.d0) * k; e.x = h.x - R.ux * d; e.z = h.z - R.uz * d; e.dirX = R.ux; e.dirZ = R.uz; e.kx = e.kz = 0; S.qx = e.x; S.qz = e.z; S.qy = e.y + 40; S._gq(); if (S.g > e.y - 40 && S.g < e.y + 40) e.y = S.g; }

// ───────── 「새벽 서약」 ─────────
function oath(S, h) {
  const R = S.bran, O = TUNE.bran.oath; aim(S, h); begin(S, h, 'oath'); R.won = false; R.paid = R.rays; R.rays = 0; R.shields = 0; R.line = R.run = R.hammer = false; R.front = 0; S.U.freeze = true; h.ifr = Math.max(h.ifr, O.T + O.after); h.hitIds.clear(); h.vx *= 0.3; h.vz *= 0.3; S.emit('oath', h, 'start', 0, h.x, h.y, h.z); S.emit('rays', h, 0, 'oath');
}
function ahead(S, e, h, far) { const O = TUNE.bran.oath, dx = e.x - h.x, dz = e.z - h.z, f = dx * h.dirX + dz * h.dirZ; return f > -20 && f < far + e.r && Math.abs(dz * h.dirX - dx * h.dirZ) < O.side + e.r && e.gy - h.y < O.up && h.y - e.gy < O.down; }
function oathTick(S, h, dt, t0, t, moving) {
  const R = S.bran, O = TUNE.bran.oath, E = S.enemies; brake(h, dt, 14);
  if (!R.line && t >= O.line) { R.line = true; S.emit('oath', h, 'line', 0, h.x, h.y, h.z); }
  while (R.shields < O.n && t >= O.shields[0] + ((O.shields[1] - O.shields[0]) * R.shields) / (O.n - 1)) { R.shields++; S.emit('oath', h, 'shield', R.shields, h.x + h.dirX * 40 - h.dirZ * (R.shields - 3.5) * (O.side / 3), h.y, h.z + h.dirZ * 40 + h.dirX * (R.shields - 3.5) * (O.side / 3)); }
  if (!R.run && t >= O.run[0]) { R.run = true; S.emit('oath', h, 'run', 0, h.x, h.y, h.z); }
  if (R.run && !R.hammer) {
    R.front = O.far * Math.min(1, (t - O.run[0]) / (O.run[1] - O.run[0]));
    for (let i = 0; i < E.length; i++) { const e = E[i]; if (h.hitIds.has(e.id) || !there(S, e) || !ahead(S, e, h, R.front)) continue; h.hitIds.add(e.id); R.won = true; if (e.def.fade != null) { e.revealT = Math.max(e.revealT, 2); e.solid = true; } if (e.def.onOath !== undefined) e.def.onOath(S, e); farHit(S, e, WALL, O.wallMv, h.dirX, h.dirZ); }
    for (let i = 0; i < E.length; i++) { const e = E[i]; if (!h.hitIds.has(e.id) || e.dead || e.state === 'dead' || !small(e.def)) continue; const f = R.front + 30 - ((e.x - h.x) * h.dirX + (e.z - h.z) * h.dirZ); if (f > 0) { S.ex = h.dirX * f; S.ez = h.dirZ * f; S._emq(e); } }   // the seven carry everything small along (a wall stops it)
  }
  if (!R.hammer && t >= O.hammer) {
    R.hammer = true; S.U.freeze = false; S.emit('oath', h, 'hammer', 0, h.x, h.y, h.z); R.stop = Math.max(R.stop, O.still); S.stop = Math.max(S.stop, O.still); R.down = Math.max(R.down, 14);
    for (let i = 0; i < E.length; i++) {
      const e = E[i], D = e.def; if (!there(S, e)) continue; const dx = e.x - h.x, dz = e.z - h.z, d = Math.sqrt(dx * dx + dz * dz); if (!h.hitIds.has(e.id) && !(d < O.r + e.r && e.gy - h.y < O.up && h.y - e.gy < O.down)) continue; R.won = true; if (D.fade != null) { e.revealT = Math.max(e.revealT, 2); e.solid = true; }
      const ax = d > 1 ? dx / d : h.dirX, az = d > 1 ? dz / d : h.dirZ, hp = e.hp; if (h.hitIds.has(e.id) === false) farHit(S, e, WALL, O.wallMv, ax, az); farHit(S, e, HAMMER, O.hammerMv, ax, az);
      if (e.hp <= 0) { throwBack(e, O.push, ax, az); S._kill(e); continue; } if (D.boss) { S.addPoise(e, (hp - e.hp) * (D.poiseHit ?? 0.4)); continue; } if (e.stagger < O.stun) S.staggerEnemy(e, O.stun, true); if (!e.dead && e.state !== 'dead') throwBack(e, O.push, ax, az);
    }
    for (let i = 0; i < S.shots.length; i++) { const q = S.shots[i]; if (!q.dead && !q.friendly && (q.x - h.x) * (q.x - h.x) + (q.z - h.z) * (q.z - h.z) < O.far * O.far) { q.dead = true; S.emit('shot', q, 'cut'); } } S.breakAt(h.x, h.z, O.brk, 'ult'); if (S.mv !== null && oathMovers(S)) R.won = true;   // (the last fire of the corridor is out)
  }
  if (t >= O.T || (R.hammer && t >= O.hammer + O.free && (moving || h.queued > 0 || h.bufJ > 0 || R.bufG > 0))) { h.ifr = O.after; return out(S, h); }
  return true;
}
