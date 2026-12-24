// v2 play - WHO IS PLAYED (PIECE 2, SERA-KIT; sheet docs/v2/PIECE2.md 7.3, 6; docs/v2/PLAY_API.md 19). Two kits as tables: the hunter's is the game of chapter 1, untouched; Sera's is hers for eighty seconds.
//   sim.kit            the kit that is played now (a row of KITS): sim.kit.id 'kael' | 'sera' · .bell .guard .whip = what this one can do (the pad, the bars and the scene ask here)
//   sim.setHero(id)    who plays this Sim (also opts.hero at `new Sim`): before the area begins, or while the story holds. A fall changes nothing of it
//   sim.swapHero(id, at)  the same in the middle of a fight, no new Sim: the same row of health, the same enemies. Without `at` she stands where he stood. With at = { x, z } she stands there and HIS place is kept
//                      (sim.duo.away, on, x, y, z, dirX, dirZ: where the scene goes on drawing him); swapHero('kael') puts him back on it to the pixel. -> false: nobody of that name, or he lies dead
//   While the bride holds him (sim.br.held 1) a swap to Sera is THE BIND: her light has to stand on the bride D.bindLights times; with the last of them the rules themselves give him his place back and set the
//   bride down in front of him, D.freeStun s without a will. A fall of hers in the bind is his fall: he stands up at his resting place, the bind begins again (bride.js brideTop).
//   Events (one plain object each): heroSwap { from, to } · noBell { } her thumb on the bell's place.
//   Three places in sim.js, no more: the constructor (initHero) · update (hands, once a tick, before the hero moves) · _startMove (her row for his). The hunter's path through them is one comparison each.
import { TUNE } from './tune.js';
import { castLight } from './lightables.js';
import { endUlt } from './ult.js';
import { SERA_MOVES, BRAN_MOVES } from './moves.js';
import { initBran, clearBran, branHands, branTools, stateBran, shieldAnswer } from './bran.js';   // PIECE 4

/** dome { stay, rest }: her lantern at her own feet: s it stays, s of rest after it. Its radius is that of the call at her level (TUNE.callLevels) */
//   PIECE 4 - the columns every kit has: run = his speed as a share of TUNE.runX, runZ · hands = who reads the buttons before the body moves (null: the rules of sim.js as they are) · tools = what he does in the place of the
//   hunter's things (null: the hunter's) · state = what the button of the great blow reads (null: ult.js) · answer = what his guard says to a blow (null: the hunter's) · guard true | false | 'shield' · gauge true (cells) | false |
//   'rays' (sim.bran.rays of TUNE.bran.rays) · ult · off = the thing in his LEFT hand · dome null = no lantern of his own
export const KITS = Object.freeze({
  kael: Object.freeze({ id: 'kael', model: 'kael', weapon: null, moves: null, whip: true, guard: true, bell: true, gauge: true, ult: true, dome: null, run: 1, hands: null, tools: null, state: null, answer: null }),
  sera: Object.freeze({ id: 'sera', model: 'sera', weapon: 'w_lantern_staff', grip: { pos: [-1.3, 9, 3], rotX: -80, rotY: 0, rotZ: 0, base: 20, tip: 82, thick: 1 }, moves: SERA_MOVES, whip: false, guard: false, bell: false, gauge: false, dome: Object.freeze({ stay: 5, rest: 4 }), ult: false, run: 1, hands, tools: null, state: null, answer: null }),
  bran: Object.freeze({ id: 'bran', model: 'bran', weapon: 'w_forge_hammer', off: 'w_dawn_shield', moves: BRAN_MOVES, whip: false, guard: 'shield', bell: true, gauge: 'rays', ult: true, dome: null, run: TUNE.bran.run, hands: branHands, tools: branTools, state: stateBran, answer: shieldAnswer }),
});
const NONE = Object.freeze([]);

/** the record of this Sim: her hands' input (one object for good), his things while she plays */
export function initHero(S) {
  const id = S.opts.hero; S.kit = KITS.kael; initBran(S); S.setHero = setHero; S.swapHero = swapHero;
  S.duo = { inp: { mx: 0.5, mz: 0.5, jump: false, jumpHeld: false, attack: false, attackHeld: false, dash: false, guard: false, lockNext: false, skill: false, bell: false, bellHeld: false, src: null, set jumpUsed(v) { if (this.src !== null && this.src.jumpUsed === false) this.src.jumpUsed = v; } },
    hero: null, bind: false, hooks: NONE, stands: NONE, reso: 0.5, callCd: 0.5, callCdMax: 0.5, away: { on: false, x: 0.5, y: 0.5, z: 0.5, dirX: 0.5, dirZ: 0.5 } };
  if (id !== undefined && id !== 'kael' && KITS[id] !== undefined) S.kit = KITS[id];   // (reset() makes the hero; her hands meet him on the first tick)
}

function setHero(id) { return change(this, id, null, false); }
function swapHero(id, at = null) { return change(this, id, at, true); }

function change(S, id, at, fight) {
  const K = KITS[id], R = S.duo, h = S.hero; if (K === undefined || (h.dead && fight)) return false;
  if (S.kit.moves !== null && K.moves !== null && S.kit.id !== id) change(S, 'kael', null, fight);   // (from one guest to the other: by way of him whose things they are)
  const from = S.kit.id; if (from === id) return true;
  if (S.U.on) endUlt(S, true); still(S, h);   // (cut before the slam: the moon is his again)
  if (K.moves !== null) {
    R.reso = h.reso; R.callCd = h.callCd; R.callCdMax = h.callCdMax; h.callCd = 0; h.callCdMax = K.dome !== null ? K.dome.stay + K.dome.rest : 1; R.bind = fight && S.br.held === 1; S.kit = K; R.hero = h; hide(S);
    if (at !== null) { const A = R.away; A.on = true; A.x = h.x; A.y = h.y; A.z = h.z; A.dirX = h.dirX; A.dirZ = h.dirZ; if (!stand(S, h, at.x, at.z)) A.on = false; }
  } else { S.kit = K; back(S, h); h.reso = R.reso; h.callCd = R.callCd; h.callCdMax = R.callCdMax; const A = R.away; if (A.on) { A.on = false; put(h, A.x, A.y, A.z); h.dirX = A.dirX; h.dirZ = A.dirZ; } }
  h.ifr = Math.max(h.ifr, 0.6); S.emit('heroSwap', { from, to: id }); return true;
}
/** what a body was in the middle of ends here; its health, silver and bottles stay */
function still(S, h) {
  S.dropPresses(); h.move = null; h.moveT = 0; h.combo = 0; h.hitIds.clear(); h.plungeLand = null; h.dashT = 0; h.act = null; h.actT = 0; h.charging = false; h.charge = 0; h.bellDown = false; h.bellWait = false; h.bellCharge = 0;
  h.guard = false; h.parryT = 0; h.parryOk = 0; h.blockT = 0; h.pullT = 0; h.pivot = 0; h.sweepWin = 0; h.hurtT = 0; h.vx = 0; h.vz = 0; h.whipOn = 0; S.rollN = 0; S._aimL = null; if (S.kit.id === 'bran') clearBran(S);
}
function put(h, x, y, z) { h.x = x; h.y = y; h.z = z; h.vx = 0; h.vz = 0; h.vy = 0; h.onGround = true; h.safe.x = x; h.safe.y = y; h.safe.z = z; }
function stand(S, h, x, z) { S.qx = x; S.qz = z; S.qy = h.y + 60; S._gq(); if (!(S.g > h.y - 200)) return false; put(h, x, S.g, z); const e = S.enemies.find((q) => q.def.boss && !q.dead) ?? null; if (e !== null) S._face(h, e.x - x, e.z - z); return true; }
/** whip rings and lantern stands are his: there are none while she plays (a Sim that begins again lays them out again) */
function hide(S) { const R = S.duo; if (S.hookPoints.length > 0) { R.hooks = S.hookPoints; S.hookPoints = NONE; } if (S.stands.length > 0) { R.stands = S.stands; S.stands = NONE; S.stand = null; } const K = S.kit; S.caps.bell = K.bell; S.caps.charge = false; S.caps.ult = K.ult && TUNE.ult.on; }
export function hideHis(S) { hide(S); }
function back(S) { const R = S.duo; if (R.hooks.length > 0) { S.hookPoints = R.hooks; R.hooks = NONE; } if (R.stands.length > 0) { S.stands = R.stands; R.stands = NONE; } S.caps.bell = true; S.caps.charge = true; S.caps.ult = TUNE.ult.on; R.bind = false; }

/**
 * HER HANDS, once a tick before the hero moves (Sim.update). What the player pressed -> what this body can do with it: the attack, the jump and the roll are the hunter's own rules; a roll pressed with the stick at rest
 * goes the way she looks (she has no guard to raise); the skill is the dome, laid here on the tick the hunter's call would fall; the bell's place only says so (noBell).
 */
export function hands(S, dt, inp) {
  const R = S.duo, h = S.hero, K = S.kit, I = R.inp, B = S._buf, T = TUNE;
  if (h !== R.hero) { const first = R.hero === null; R.hero = h; if (!first && R.bind) { S.kit = KITS.kael; back(S); R.away.on = false; S.emit('heroSwap', { from: K.id, to: 'kael' }); return inp; } }   // (stood up after a fall in the bind)
  hide(S);
  if ((inp.bell || B.bell) && !h.dead) S.emit('noBell', {}); B.bell = false;
  let mx = inp.mx || 0, mz = inp.mz || 0; const dash = !!inp.dash || B.dash; if (dash && mx * mx + mz * mz <= 0.0225) { mx = h.dirX; mz = h.dirZ; }
  I.src = inp; I.mx = mx; I.mz = mz; I.jump = !!inp.jump; I.jumpHeld = !!inp.jumpHeld; I.attack = !!inp.attack; I.dash = !!inp.dash; I.lockNext = !!inp.lockNext; I.skill = !!inp.skill;
  h.reso = Math.floor(h.resoMax + 1e-6);   // (no gauge: her light costs nothing but its rest)
  if (h.dead) return I;
  if (h.act === 'call') { S._aimL = null; if (h.actT < T.callAt && h.actT + dt >= T.callAt) { h.actT = T.callAt; dome(S, h, K.dome); } }
  else if (h.move !== null && h.move.glow > 0 && h.moveT >= h.move.hit[0] && h.moveT <= h.move.hit[1]) glow(S, h, h.move);
  const Ls = S.lights; for (let i = 0; i < Ls.length; i++) if (Ls[i].dome === true && Ls[i].on === false) stands(S, Ls[i]);
  if (R.bind && S.br.held === 0) return free(S), inp;
  return I;
}
/** the third blow: whoever is dead and in its arc is seen and stands still - so the blow itself lands, on this very tick */
function glow(S, h, mv) {
  const E = S.enemies; for (let i = 0; i < E.length; i++) {
    const e = E[i]; if (e.def.fade == null || e.dead || e.state === 'dead' || !e.active || e.hid || e.buried || h.hitIds.has(e.id) || !S._inShapeO(h, mv, e)) continue;
    if (e.revealT < mv.glow) e.revealT = mv.glow; if (e.stun < mv.glow) e.stun = mv.glow; e.solid = true; if (e.state === 'attack') S._cancelAttack(e, 1);
  }
}
/** the dome at her feet: candles inside catch, the dead stand still while it lasts (Sim._lights), others stagger */
function dome(S, h, D) {
  const lv = TUNE.callLevels[S.callLv - 1], L = { who: 'sera', x: h.x, z: h.z, y: h.y, r: lv[0], t: D.stay, dur: D.stay, dome: true, on: false }, E = S.enemies;
  S.lights.push(L); h.callCd = h.callCdMax = D.stay + D.rest; if (S.lits.length > 0) castLight(S, L);
  for (let i = 0; i < E.length; i++) {
    const e = E[i], d = e.def; if (e.dead || e.state === 'dead' || !e.active || e.hid || d.boss) continue; const dx = e.x - L.x, dz = e.z - L.z; if (dx * dx + dz * dz > L.r * L.r) continue;
    if (d.fade != null) { e.revealT = Math.max(e.revealT, L.dur); e.stun = Math.max(e.stun, 0.3); if (e.state === 'attack') S._cancelAttack(e, 1); } else if (d.onCall) d.onCall(S, e, L); else if (!d.poise) S.staggerEnemy(e, 0.9); else e.stun = Math.max(e.stun, 0.35);
  }
  S.emit('call', h, L.who, 'cast', L); S.hooks.fx?.('sera.lantern', L.x, L.y, L.z, h.dirX, h.dirZ, 1.2);
}
/** one dome, one stagger of the bride - also when she comes into it while it stands */
function stands(S, L) {
  const E = S.enemies; for (let i = 0; i < E.length; i++) {
    const e = E[i], d = e.def; if (!d.boss || d.onCall === undefined || e.dead || e.state === 'dead' || !e.active || e.hid) continue; const dx = e.x - L.x, dz = e.z - L.z; if (dx * dx + dz * dz > L.r * L.r) continue;
    L.on = true; d.onCall(S, e, L); return;
  }
}
/** the thorns are burnt: the hunter stands where he stood, the bride before him without a will */
function free(S) {
  S.swapHero('kael'); const h = S.hero, E = S.enemies; for (let i = 0; i < E.length; i++) { const e = E[i]; if (!e.def.boss || e.dead || e.state === 'dead') continue; if (!S._setDown(e, h.x + h.dirX * 100, h.z + h.dirZ * 100)) S._setDown(e, h.x - h.dirX * 100, h.z - h.dirZ * 100); }
}
