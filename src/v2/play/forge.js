// v2 play - THE SIX BROTHERS AND THE CHAIN SMITH (PIECE 4; docs/v2/PLAY_API.md 21, sheet docs/v2/PIECE4.md 5.2, 5.3). Their rows, their minds, the relief. Rules only; nothing is made per tick.
//   ember_knight   one body, six manners: the spawn row says who (`brother: 'rolf' | 'ian' | 'dit' | 'bern' | 'loren' | 'markus'`; none = a plain one with a blade). e.brother; e.def = the row of that manner (KINDS.ember_knight.forms[..])
//   chain_smith    the hook on its chain (one in the air at a time, whoever throws it: S.chain), the hammer, the stamp (only with empty hands: e.bare > 0)
//   THE RELIEF     at 0 health a brother does not die, he kneels: e.low = true and e.state 'down' (e.kneelRelief > 0: he can be relieved now) -> 'given' (relieve: a brother's fist on his breast, 1.6 s) -> 'dead' with e.empty = true;
//                  or -> 'up' (nobody came: he rises with a third of his health) ; before Bran is free (S.reliefs false) 'up' -> 'home' (he walks to his post) -> 'post' (he sleeps standing: awake for nobody, struck by nothing).
//   While e.low he cannot be hurt, is no target of a lock or of an aim, and no common rule moves him: tick() of his row does all of it
import { TUNE } from './tune.js';
import { BROTHERS, BROTHER_IDS, BROTHER_CLIPS as BC } from '../char3d/brothers.js';
import { attackRow as A, layMark, MARK_FLOOR } from './bosskit.js';
import { AI } from './enemies.js';
import { heatUp, tickIron, ironArmor } from './iron.js';
import { meetCharge } from './bran.js';

const RAD = Math.PI / 180;
export const RELIEF = Object.freeze({ secs: 8, alone: 3, down: 0.9, give: 1.6, up: 1.3, heal: 1 / 3, near: 110, ring: 220, walk: 0.62, lost: 9 });
export const SMITH = Object.freeze({ bare: 2, haul: 160, haulV: 620, gap: 74, fly: 0.34, open: 1.7, wait: [3.2, 4.4], soft: 1.3 });

// ───────── the blows ─────────
const CLIPS = { idle: 'idle_combat', walk: 'walk', hurt: BC.iron, stagger: 'stagger', death: BC.relieved, down: BC.kneel, given: BC.relieved, up: BC.up, post: 'idle' };
const IRON_W = { rolf: 'sword', ian: 'sword', dit: 'blunt', bern: 'blunt', loren: 'dagger', markus: 'blunt' };
const row = (who, k, o = {}) => {   // a blow of the table BROTHERS (clip, seconds, reach, the step he makes) as a row of the rules
  const m = BROTHERS[who].moves[k]; return A({ id: who + '_' + k, clip: m.clip, range: m.reach + (m.step ?? 0) * 0.6, windup: m.windup, snap: m.charge ? 0 : 0.08, strike: m.strike, recover: m.recover, dmg: 12, lunge: m.step ?? 0, track: Math.min(6, BROTHERS[who].turn * RAD), staggerT: 1.4, cd: [0.8, 1.4], weapon: IRON_W[who],
    box: { f0: -6, f1: m.reach, side: 30, y0: 0, y1: 116 }, ...o });
};
const POLE = { f0: 0, f1: 150, side: 24, y0: 8, y1: 108 };
const ROLF = [row('rolf', 'blow', { range: [92, 176], lunge: 52, iron: 108, box: POLE }), row('rolf', 'chop', { range: 128, iron: 98, box: { f0: -6, f1: 130, side: 30, y0: 0, y1: 124 } })];
const LATER = { range: 0 };   // (a blow that only follows another: no mind begins with it) · iron = how far before his middle the thing in his hand is when it counts (px, tools/v2/blow_check.mjs) · over = so many seconds after the count the stroke has gone by and hurts nobody any more
const IAN = [row('ian', 'blow', { lunge: 16, iron: 84, over: 0.02 }), row('ian', 'blow2', { ...LATER, iron: 74, over: 0.02 })], PUSH = row('dit', 'push', { dmg: 6, lunge: 40, stepT: 0.14, iron: 44, over: 0.034, parry: true, range: 82, knock: 620, str: 'H', box: { f0: -6, f1: 70, side: 38, y0: 0, y1: 112 }, cd: [1.3, 2] }), MAD = [row('dit', 'blow', { lunge: 50, iron: 52 }), row('dit', 'blow2', { ...LATER, snap: 0.033, lunge: 44, iron: 48, over: 0.02 }), row('dit', 'blow', { ...LATER, lunge: 50, iron: 52 })];
const COALS = row('bern', 'coals', { dmg: 8, guard: 'break', parry: false, track: 6, cd: [1.3, 2.1], weapon: 'magic', coals: true, box: null, radius: { r: 1, fwd: 0, y0: -999, y1: -998 } }), SHOVEL = row('bern', 'blow', { iron: 90, dmg: 14 });
const RUN = row('loren', 'run', { label: '창 돌진', dmg: 14, range: [128, 372], charge: true, spear: true, lunge: 260, track: 4, str: 'H', knock: 380, staggerT: 1.6, cd: [1, 1.7], box: { f0: -6, f1: 92, side: 26, y0: 0, y1: 112 } }), SPEAR = row('loren', 'blow', { range: 166, iron: 114, box: POLE });
const MACE = [row('markus', 'blow', { lunge: 48, stepT: 0.16, iron: 68, over: 0.02 }), row('markus', 'blow2', { ...LATER, lunge: 36, iron: 68, over: 0.02 }), row('markus', 'blow3', { str: 'H', dmg: 14, range: 0, lunge: 30, iron: 68 })];
export const HOOK = A({ id: 'smith_hook', label: '사슬 갈고리', clip: 'chain_throw', range: [120, 296], windup: 0.8, strike: 0.18, recover: 1.4, dmg: 10, chain: true, track: 5, knock: 0, staggerT: 1.5, cd: [0.7, 1.2], weapon: 'dagger', str: 'M', box: { f0: 0, f1: 300, side: 18, y0: 0, y1: 116 } });
const HAMMER = A({ id: 'smith_hammer', clip: 'smith_blow', range: 96, windup: 0.7, snap: 0.067, strike: 0.14, recover: 0.7, dmg: 16, lunge: 54, stepT: 0.16, iron: 60, over: 0.02, track: 5, staggerT: 1.4, cd: [0.7, 1.2], weapon: 'blunt', str: 'H', box: { f0: -6, f1: 90, side: 34, y0: 0, y1: 124 } });
const STAMP = A({ id: 'smith_stamp', clip: 'smith_stamp', range: 84, windup: 0.55, snap: 0.06, strike: 0.1, recover: 0.6, dmg: 8, guard: 'break', parry: false, track: 3, cd: [0.6, 1], weapon: 'blunt', str: 'H', shake: 4, radius: { r: 80, fwd: 0, y0: -10, y1: 22 } });

// ───────── the rows ─────────
/** the kind rows (enemies.js puts them through its own maker) */
export const EMBER_KNIGHT = { name: '불씨 기사', model: 'ember_knight', height: 1.8, material: 'armor', ai: 'brother', iron: true, hp: 200, grit: 2, gritT: 1.8, r: 17, speed: 95, stride: 82, turn: 540 * RAD, weight: 0.55, give: 0.92, stun: 0.3, poise: true, standoff: 92, dieT: 0.1, steps: true, attacks: IAN, chain: 0,
  kneel: Object.freeze({ secs: RELIEF.secs, relief: true }), armor: ironArmor, floor: ironFloor, tick: brotherTick, onBell: brotherBell, onGuard: brotherGuard, onWall: brotherWall, onRelief, again, clips: CLIPS };
export const BROTHER_FORMS = {
  rolf: { attacks: ROLF, speed: 78, standoff: 118 },
  ian: { attacks: IAN, chain: 2 },
  dit: { attacks: [PUSH], speed: 104, standoff: 70, armorFront: { arc: 78, k: 0.3 }, clips: { ...CLIPS, walk: BROTHERS.dit.walk }, turn: BROTHERS.dit.turn * RAD, weight: 0.75 },
  mad: { attacks: MAD, chain: 3, speed: 116, standoff: 74 },   // (디트 when 이안 is down: the shield hangs on his arm, he strikes and strikes)
  bern: { attacks: [COALS, SHOVEL], standoff: 88 },
  loren: { attacks: [RUN, SPEAR], standoff: 200 },
  markus: { attacks: MACE, chain: 3, speed: 60, standoff: 84, sight: 260, wakes: 260 },
};
for (const id in BROTHER_FORMS) { const F = BROTHER_FORMS[id], B = BROTHERS[id]; F.brother = id; if (B !== undefined) { F.name = B.name; F.turn ??= B.turn * RAD; F.then = B.then ?? 0.1; } else { F.name = BROTHERS.dit.name; F.then = BROTHERS.dit.then; } }
export const CHAIN_SMITH = { name: '사슬 대장장이', model: 'chain_smith', height: 2.05, material: 'flesh', ai: 'smith', hp: 415, grit: 3, gritT: 1.6, r: 22, speed: 70, stride: 84, turn: 5, weight: 0.7, stun: 0.16, poise: true, standoff: 84, dieT: 1.9, steps: true, sight: 380, attacks: [HAMMER], hook: HOOK, stamp: STAMP,
  tick: smithTick, armor: smithArmor, onGuard: smithGuard, onHurt: smithCatch, onHaul: smithHauled, again: smithAgain, clips: { idle: 'smith_idle', walk: 'brute_walk', hurt: 'hit_heavy', stagger: 'stagger', death: 'knockdown', hauled: 'chain_hauled', bare: 'empty_hand', reel: 'chain_reel' } };

// ───────── what the Sim keeps (constructor, reset) ─────────
/** S.reliefs: may a kneeling brother be relieved (Bran is free) · S.relieved: how many are · S.chain: the one hook in the air: { id of the smith (-1 = none), state, x0 y0 z0 (his hand's side), x y z (the hook), dirX dirZ, k 0..1 in this state, t s in it } */
export function initForge(S) {
  const F = S.W.flags; S.branLv = 1; S.reliefs = !F || F.p4_bran_free === undefined ? false : !!F.p4_bran_free; S.relieved = 0; S.chain = { id: -1, state: 'off', x0: 0.5, y0: 0.5, z0: 0.5, x: 0.5, y: 0.5, z: 0.5, dirX: 0.5, dirZ: 0.5, k: 0.5, t: 0.5, reach: 0.5 };
}
export function resetForge(S) { const F = S.W.flags; S.relieved = 0; if (F) for (const id of BROTHER_IDS) if (F['p4_' + id + '_sent']) S.relieved++; S.chain.id = -1; S.chain.state = 'off'; }

// ───────── black iron, and he does not die ─────────
const kin = (S, e, id) => { const E = S.enemies; for (let i = 0; i < E.length; i++) { const o = E[i]; if (o !== e && o.brother === id && o.group === e.group && !o.dead && o.state !== 'dead') return o; } return null; };
const stands = (o) => o !== null && !o.low && !o.hid;
/** a kind row's `floor`: never under 1 (brotherTick puts him on his knee); 디트 keeps a tenth of it while 이안 stands; whoever kneels takes nothing */
function ironFloor(S, e, dmg) {
  if (e.low) return 0; const f = e.brother === 'dit' && stands(kin(S, e, 'ian')) ? e.def.hp * 0.12 : 1; return dmg < e.hp - f ? dmg : Math.max(0, e.hp - f);
}
function kneelDown(S, e) {
  if (e.state === 'attack') S._cancelAttack(e, 1); e.low = true; e.state = 'down'; e.stateT = 0; e.stagger = 0; e.stun = 0; e.kx = e.kz = 0; e.pullT = 0; e.gritT = 0; e.heat = 0; e.glowT = 0; e.atk = null; e.phase = null; e.tele = 0; e.chainN = 0; e.hp = 1; e.fell = 0;
  e.kneelRelief = S.reliefs ? e.def.kneel.secs : 0; S.emit('kneels', { id: e.brother, by: e.id, relief: S.reliefs });
}
function rise(S, e, home) { e.state = 'up'; e.stateT = 0; e.kneelRelief = 0; e.homing = home; S.emit('risesAgain', { id: e.brother, by: e.id, home }); }
/** a kind row's `onRelief` (ally.js when Bran lands beside him; relief() when he is Bran himself) */
export function onRelief(S, e) { if (e.state !== 'down') return; e.state = 'given'; e.stateT = 0; e.kneelRelief = 0; }
/** sim.relief(sim, hero): the played Bran presses the bell or the skill beside a kneeling brother -> true = that is what the press was for */
export function relief(S, h) {
  const E = S.enemies; let k = null, bd = RELIEF.near; for (let i = 0; i < E.length; i++) { const e = E[i]; if (!(e.kneelRelief > 0) || e.state !== 'down' || Math.abs(e.y - h.y) > 90) continue; const dx = e.x - h.x, dz = e.z - h.z, d = Math.sqrt(dx * dx + dz * dz) - e.r; if (d < bd) { bd = d; k = e; } }
  if (k === null || k.def.onRelief === undefined) return false; S._face(h, k.x - h.x, k.z - h.z); k.def.onRelief(S, k, h); return true;
}
/** he goes to sleep at his post, at once (HOST after a load; brother = his id) -> true = there was one */
export function toPost(S, id) { const E = S.enemies; let n = false; for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.brother === id && !e.dead && e.state !== 'dead') { e.x = e.homeX; e.z = e.homeZ; e.low = true; e.kneelRelief = 0; sleep(S, e); n = true; } } return n; }
function sleep(S, e) {
  e.state = 'post'; e.stateT = 0; e.active = false; e.wakeBy = 'trigger'; e.hp = e.hpMax; e.kx = e.kz = 0; e.glow = 0; e.glowT = 0;
  const f = e.sp.face; if (f) { const l = Math.sqrt(f[0] * f[0] + f[1] * f[1]) || 1; e.dirX = f[0] / l; e.dirZ = f[1] / l; }
}
/** he is on his knee, rises, goes home, sleeps, is relieved: his whole tick */
function lowTick(S, e, dt, D) {
  const R = RELIEF, h = S.hero; e.stagger = 0; e.stun = 0; e.kx = e.kz = 0; e.pullT = 0; e.cd = Math.max(e.cd, 0.6);
  if (e.state === 'down') {
    if (!S.hold && !h.dead) e.stateT += dt; else if (e.stateT < R.down) e.stateT += dt;   // (the story, or his own fall, stops his clock)
    if (e.kneelRelief > 0 && !S.hold && !h.dead) { e.kneelRelief -= dt; if (e.kneelRelief <= 0) rise(S, e, false); }
    else if (e.kneelRelief === 0) { if (S.reliefs) e.kneelRelief = D.kneel.secs; else if (e.stateT >= R.alone && !S.hold) rise(S, e, true); }
    S.setAnim(e, 'down', dt);
  } else if (e.state === 'given') {
    e.stateT += dt; const E = S.enemies; for (let i = 0; i < E.length; i++) { const o = E[i]; if (o === e || o.dead || !o.active || o.cd >= 0.5) continue; const dx = o.x - e.x, dz = o.z - e.z; if (dx * dx + dz * dz < R.ring * R.ring) o.cd = 0.5; }   // (they stand off)
    if (e.stateT >= R.give) { e.empty = true; e.low = false; e.glow = 0; S.relieved++; S._kill(e); S.emit('relief', { id: e.brother, n: S.relieved }); return; }
    S.setAnim(e, 'given', dt);
  } else if (e.state === 'up') {
    e.stateT += dt; S.setAnim(e, 'up', dt);
    if (e.stateT >= R.up) { e.stateT = 0; if (e.homing) e.state = 'home'; else { e.low = false; e.heat = 0; e.gritT = 0; e.state = 'chase'; e.hp = Math.max(e.hp, Math.round(e.hpMax * R.heal)); e.cd = 0.5; } }
  } else if (e.state === 'home') {
    e.stateT += dt; const dx = e.homeX - e.x, dz = e.homeZ - e.z, d = Math.sqrt(dx * dx + dz * dz);
    if (d < 7 || e.stateT > R.lost) { e.x = e.homeX; e.z = e.homeZ; sleep(S, e); S.emit('backToPost', { id: e.brother }); if (S.rest !== null && S.rest.auto === true) S._checkpoint(); }
    else { S.turnTo(e, dx, dz, 6, dt); S.steer(e, dx / d, dz / d, D.speed * R.walk, dt, false); S.setAnim(e, 'walk', dt); }
  } else { if (e.active) { e.active = false; } S.setAnim(e, 'post', dt); }
  S._place(e);
}
/** 베른 is struck for the first time: whoever waits for his turn in his group comes now (the smith; PIECE4.md 5.5) */
function helpers(S, e) { const E = S.enemies; for (let i = 0; i < E.length; i++) { const o = E[i]; if (o.wave > 0 && o.waveGo && o.group === e.group && !o.dead) { S._come(e.group, o.wave); return; } } }
/** a kind row's `tick`: before everything else of his turn -> true = there is nothing else to do */
function brotherTick(S, e, dt) {
  if (e.state === 'dead') { if (!e.empty) return false; e.dying -= dt; if (e.dying <= 0 && !e.dead) { e.dead = true; S.kills++; } S._place(e); return true; }
  tickIron(S, e, dt); if (S.waveN > 0 && e.brother === 'bern' && e.hp < e.hpMax) helpers(S, e); if (!e.low && e.hp <= 1.5) kneelDown(S, e);
  if (e.low) { lowTick(S, e, dt, e.def); return true; }
  if (e.brother === 'dit') { const D = stands(kin(S, e, 'ian')) ? e.def.forms.dit : e.def.forms.mad; if (D !== e.def && e.state !== 'attack') { e.def = D; e.chainN = 0; } }
  return false;
}
/** after a fall (Sim._revive): asleep stays asleep, a kneeling one stands at his post again with what he had left */
function again(S, e) { e.glow = 0; e.glowT = 0; e.chainN = 0; e.kneelRelief = 0; e.roused = false; if (e.low) { if (!S.reliefs) sleep(S, e); else { e.low = false; e.hp = Math.max(e.hp, Math.round(e.hpMax * RELIEF.heal)); } } }

// ───────── what heats him ─────────
function brotherBell(S, e) {
  if (e.low) return; heatUp(S, e); if (e.def.armorFront === undefined || e.stagger > 0) return;
  const dx = e.x - S.hero.x, dz = e.z - S.hero.z, d = Math.sqrt(dx * dx + dz * dz) || 1; if (e.state === 'attack') S._cancelAttack(e, 0.8); e.dirX = dx / d; e.dirZ = dz / d; e.turned = 1.1; S.emit('shieldTurned', { id: e.id });   // (디트: the ring takes his shield round, his back lies open)
}
function brotherGuard(S, e, a, who, r) { if (r === 'parry' || who === 'ally' || a.charge === true) heatUp(S, e); if (a.charge === true && r !== 'parry') return meetCharge(S, e, a, who, r); return undefined; }
function brotherWall(S, e) { heatUp(S, e); S.staggerEnemy(e, 1.5, true); S.emit('shake', 5); }

// ───────── the minds ─────────
const VX = { x: 0.5, z: 0.5 };
/** the next blow of a chain: `then` s after the strike of the one before, while he is still in reach -> true = begun */
function follow(S, e, D, dist) {
  const a = e.atk; if (D.chain < 2 || a === null || e.phase !== 'recover' || e.chainN < 1 || e.chainN >= D.chain || e.stateT < a.windup + a.strike + D.then) return false;
  const n = D.attacks[e.chainN], h = S.hero; if (dist > n.box.f1 + n.lunge + 46 || h.dead || S.hold) return false;
  e.chainN++; S.faceHero(e, 1 / 20); S.startAttack(e, n); return true;
}
const begin = (S, e, a) => { e.chainN = 1; S.startAttack(e, a); };
/** to a place beside or behind another, his face to the hunter */
function keepAt(S, e, x, z, dt, k) {
  const dx = x - e.x, dz = z - e.z, d = Math.sqrt(dx * dx + dz * dz); S.faceHero(e, dt); if (d < 9) { S.setAnim(e, 'idle', dt); return; }
  S.steer(e, dx / d, dz / d, Math.min(e.def.speed * k, d * 5), dt, true); S.setAnim(e, 'walk', dt);
}
export function brotherMind(S, e, dt, D) {
  const h = S.hero, dx = h.x - e.x, dz = h.z - e.z, dist = Math.sqrt(dx * dx + dz * dz) || 1, who = e.brother;
  if (e.state === 'attack') {
    if (follow(S, e, D, dist)) return;
    if (e.atk.coals === true && e.phase === 'windup' && !e.laid) coals(S, e);
    S.runAttack(e, dt); return;
  }
  if (e.chainN > 0) e.chainN = 0; e.laid = false;
  if (e.turned > 0) { e.turned -= dt; S.setAnim(e, 'idle', dt); return; }
  if (who === 'markus' && !e.roused) { if (dist < D.wakes || e.hp < e.hpMax) e.roused = true; else { S.setAnim(e, 'idle', dt); if (e.cd < 0.3) e.cd = 0.3; return; } }
  if (who === 'loren' && !e.roused) { e.roused = true; e.cd = Math.min(e.cd, 0.25); }   // (he always runs first)
  if (who === 'ian' || (who === 'dit' && D.armorFront !== undefined)) { const o = kin(S, e, who === 'ian' ? 'dit' : 'ian'); if (stands(o) && twin(S, e, o, dt, D, dist)) return; }
  if (who === 'bern' && dist > 118 && dist < 420 && e.cd <= 0 && S.mayAttack(e) && S.clearLine(e.x, e.z, h.x, h.z, e.gy + 90)) { S.faceHero(e, dt); if ((dx * e.dirX + dz * e.dirZ) / dist > 0.8) { begin(S, e, COALS); return; } }
  AI.melee(S, e, dt, D); if (e.state === 'attack') e.chainN = 1;
}
/** two coals: one where he stands, one where he is going (or beside him) */
function coals(S, e) {
  const h = S.hero, w = Math.max(MARK_FLOOR, e.atk.windup), v = Math.sqrt(h.vx * h.vx + h.vz * h.vz); e.laid = true; S._mw = 0; S._mt = w; S.qx = h.x; S.qz = h.z; layMark(S, e, 60, 0);
  if (v > 60) { VX.x = h.x + (h.vx / v) * 128; VX.z = h.z + (h.vz / v) * 128; } else { VX.x = h.x + e.dirZ * 112 * e.side; VX.z = h.z - e.dirX * 112 * e.side; }
  if (S.clearLine(h.x, h.z, VX.x, VX.z, h.y + 40)) { S._mt = w; S.qx = VX.x; S.qz = VX.z; layMark(S, e, 60, 1); }
}
/** back to back. o = the other. 디트 stands between the hunter and 이안 and pushes who comes close; 이안 waits in his cover and steps out of it to strike */
function twin(S, e, o, dt, D, dist) {
  const h = S.hero; let ux = e.x - h.x, uz = e.z - h.z;
  if (e.brother === 'dit') {
    if (e.cd <= 0 && dist < PUSH.range && o.state !== 'attack' && S.mayAttack(e, 3)) { S.faceHero(e, dt); if (((h.x - e.x) * e.dirX + (h.z - e.z) * e.dirZ) / dist > 0.75) { begin(S, e, PUSH); return true; } }
    ux = o.x - h.x; uz = o.z - h.z; const d = Math.sqrt(ux * ux + uz * uz) || 1, k = o.state === 'attack' ? Math.min(d, 62) : Math.max(58, Math.min(d - 44, 104)), s = o.state === 'attack' ? 52 * e.side : 0;   // (he makes room while his brother strikes)
    keepAt(S, e, h.x + (ux / d) * k - (uz / d) * s, h.z + (uz / d) * k + (ux / d) * s, dt, 1); return true;
  }
  if (e.cd <= 0 && o.stagger <= 0 && o.turned <= 0 && o.state !== 'attack' && dist < 400) return false;   // (covered: his own mind goes and strikes)
  ux = o.x - h.x; uz = o.z - h.z; const d = Math.sqrt(ux * ux + uz * uz) || 1; keepAt(S, e, o.x + (ux / d) * 50, o.z + (uz / d) * 50, dt, 1); return true;
}

// ───────── the smith and his chain ─────────
const FREE = (S) => S.chain.id < 0;
function chainState(S, e, state) { const C = S.chain; C.id = state === 'off' ? -1 : e.id; C.state = state; C.t = 0; C.k = 0; if (state !== 'off') { C.dirX = e.dirX; C.dirZ = e.dirZ; } S.emit('hook', C, state); }
function lay(S, e, d) { const C = S.chain; C.x0 = e.x + e.dirX * 16; C.y0 = e.y + 70; C.z0 = e.z + e.dirZ * 16; C.reach = d; C.x = e.x + C.dirX * d; C.z = e.z + C.dirZ * d; C.y = e.y + 58; }
/** soft while his hands are empty: a blow is worth more */
function smithArmor(S, e, mv, factor) { return e.bare > 0 && factor <= 1 ? SMITH.soft : factor; }
function smithGuard(S, e, a, who, r) {
  if (a.chain !== true || who !== 'hero') return undefined; const h = S.hero; e.bare = SMITH.bare; chainState(S, e, 'held'); S.chain.x = h.x; S.chain.y = h.y + 60; S.chain.z = h.z; S.emit('hookHeld', { id: e.id, by: r });
  if (r === 'guard') { S._cancelAttack(e, SMITH.bare * 0.6); e.state = 'chase'; } return undefined;
}
function smithCatch(S, e, a) { if (a.chain !== true) return; chainState(S, e, 'haul'); e.hauls = Math.min(SMITH.haul, 1e3); }
/** a kind row's `onHaul`: Bran has the chain and pulls HIM in */
function smithHauled(S, e, a, A) {
  const dx = e.x - A.x, dz = e.z - A.z, d = Math.sqrt(dx * dx + dz * dz) || 1, g = e.r + 23 + 16; e.bare = SMITH.bare + SMITH.fly; S.staggerEnemy(e, SMITH.open + SMITH.fly, true); e.kx = e.kz = 0; e.hauled = SMITH.open + SMITH.fly;
  if (d > g) { e.pullT = SMITH.fly; e.pullX = A.x + (dx / d) * g; e.pullZ = A.z + (dz / d) * g; } chainState(S, e, 'reel'); S.chain.x = A.x; S.chain.y = A.y + 62; S.chain.z = A.z; S.emit('hookHeld', { id: e.id, by: 'bran' });
}
/** the hunter's own blow runs into the hook as it leaves the hand: it finds nothing, the smith is dragged in by his own chain and comes into that blow */
function meets(S, h, e, a) { const m = h.move; if (m === null || m.kind === 'plunge' || h.moveT > m.hit[1] || !S._atkHits(e, a, h)) return false; const dx = e.x - h.x, dz = e.z - h.z; return dx * h.dirX + dz * h.dirZ > 0.6 * Math.sqrt(dx * dx + dz * dz); }
function flyIn(S, e, h) {
  const dx = e.x - h.x, dz = e.z - h.z, d = Math.sqrt(dx * dx + dz * dz) || 1; e.bare = SMITH.bare + SMITH.fly; S.staggerEnemy(e, 0.9 + SMITH.fly, true); e.kx = e.kz = 0; e.hauled = 0.9 + SMITH.fly; if (d > SMITH.gap) { e.pullT = SMITH.fly; e.pullX = h.x + (dx / d) * SMITH.gap; e.pullZ = h.z + (dz / d) * SMITH.gap; }
  chainState(S, e, 'reel'); S.chain.x = h.x; S.chain.y = h.y + 60; S.chain.z = h.z; S.emit('hookHeld', { id: e.id, by: 'blow' });
}
function smithTick(S, e, dt) {
  const C = S.chain, h = S.hero; if (e.bare > 0) e.bare = Math.max(0, e.bare - dt); if (e.hookCd > 0) e.hookCd -= dt; if (e.hauled > 0) e.hauled = e.stagger > 0 ? e.hauled - dt : 0;
  if (C.id !== e.id) return false; C.t += dt;
  if (e.state === 'dead') { chainState(S, e, 'off'); return false; }
  const a = e.state === 'attack' && e.atk !== null && e.atk.chain === true ? e.atk : null;
  if (C.state === 'tell' || C.state === 'out') {
    if (a === null) { e.bare = Math.max(e.bare, C.state === 'out' ? 1 : 0); chainState(S, e, 'off'); return false; }
    if (e.phase === 'windup') { C.dirX = e.dirX; C.dirZ = e.dirZ; C.k = Math.min(1, e.stateT / a.windup); lay(S, e, 0); C.reach = a.box.f1; }
    else if (C.state === 'tell') chainState(S, e, 'out');
    if (e.phase === 'windup' && e.stateT + dt >= a.windup && !e.hitDone && meets(S, h, e, a)) { flyIn(S, e, h); return false; }
    if (C.state === 'out') { C.k = Math.min(1, (e.stateT - a.windup) / a.strike); lay(S, e, a.box.f1 * C.k); if (e.phase === 'recover') chainState(S, e, 'back'); }
  } else if (C.state === 'haul') {   // the hunter comes in on it: at most SMITH.haul px, never nearer than SMITH.gap, and walls hold him
    const dx = e.x - h.x, dz = e.z - h.z, d = Math.sqrt(dx * dx + dz * dz) || 1, s = Math.min(SMITH.haulV * dt, e.hauls, d - SMITH.gap);
    if (s > 0 && !h.dead && S.U.freeze !== true) { e.hauls -= s; h.pushed = true; S.qx = (dx / d) * s; S.qz = (dz / d) * s; const x = h.x, z = h.z; S._mq(h); if (Math.abs(h.x - x) + Math.abs(h.z - z) < s * 0.2) e.hauls = 0; } else e.hauls = 0;
    C.k = 1 - e.hauls / SMITH.haul; lay(S, e, d); C.x = h.x; C.y = h.y + 60; C.z = h.z; if (e.hauls <= 0) chainState(S, e, 'back');
  } else if (C.state === 'back') { const u = a === null ? 1 : Math.min(1, (e.stateT - a.windup - a.strike) / a.recover); C.k = u; lay(S, e, Math.max(0, C.reach * (1 - 4 * dt))); C.y = e.y + 6; if (u >= 1 || a === null) chainState(S, e, 'off'); }
  else { const T = C.state === 'reel' ? SMITH.fly + 0.2 : 0.5; C.k = Math.min(1, C.t / T); C.x0 = e.x + e.dirX * 16; C.y0 = e.y + 70; C.z0 = e.z + e.dirZ * 16; if (e.bare <= 0 || C.t > SMITH.bare + 0.4) chainState(S, e, 'off'); }   // held: the slack chain lies on the floor until his hands have it again
  return false;
}
function smithAgain(S, e) { e.bare = 0; e.hookCd = 0; e.hauled = 0; e.hauls = 0; if (S.chain.id === e.id) { S.chain.id = -1; S.chain.state = 'off'; } }
export function smithMind(S, e, dt, D) {
  const h = S.hero, dx = h.x - e.x, dz = h.z - e.z, dist = Math.sqrt(dx * dx + dz * dz) || 1;
  if (e.state === 'attack') { S.runAttack(e, dt); return; }
  const ahead = (dx * e.dirX + dz * e.dirZ) / dist;
  if (e.bare > 0) {   // his hands are empty: he backs off, and stamps at who follows
    S.faceHero(e, dt); if (e.cd <= 0 && dist < STAMP.range && Math.abs(h.y - e.y) < 60 && S.mayAttack(e)) { S.startAttack(e, D.stamp); return; }
    if (dist < 150) { S.steerHero(e, -1, 0, 0.55, dt, true); S.setAnim(e, 'walk', dt); } else S.setAnim(e, 'bare', dt); return;
  }
  if (e.cd <= 0 && e.hookCd <= 0 && FREE(S) && dist >= HOOK.range[0] && dist <= HOOK.range[1] && ahead > 0.85 && Math.abs(h.y - e.y) < 60 && S.mayAttack(e) && S.clearLine(e.x, e.z, h.x, h.z, e.gy + 58)) {
    S.startAttack(e, D.hook); e.hookCd = SMITH.wait[0] + (SMITH.wait[1] - SMITH.wait[0]) * Math.random(); chainState(S, e, 'tell'); return;
  }
  if (e.cd <= 0.6 && e.hookCd < 1 && FREE(S) && dist > 130 && dist < 280 && !e.walled) { S.faceHero(e, dt); S.setAnim(e, 'idle', dt); return; }   // (he measures the throw)
  AI.melee(S, e, dt, D);
}
