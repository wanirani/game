// v2 play - ELSEBETH, THE COUNT'S FIRST BRIDE (PIECE 2, BRIDE; sheet docs/v2/PIECE2.md 6, docs/v2/PLAY_API.md 17). Her blows, her two ages, her walk through the glass, the tie, the bind. Rules only.
//   YOUNG (e.bphase 1) while one of the four mirrors (lightables of the group D.mirrors) is dark: her health stops at D.youngAt (event bossClamp { id }).
//   HER TRUE AGE (e.bphase 2) from the moment all are lit: state 'age' D.ageT s, her health runs down to D.youngAt (event bossAge (e)); then the drain, alone, then D's cycle.
//   A mirror lit while she is within D.glassNear of it, or inside it: D.glassStun s of stagger. A lit mirror she wants to come out of throws her back: D.refuse s (event refused (e, lit)).
//   sim.br  her record (one bride a Sim, made once; the scene reads it): { step s to her next walk through the glass, age s left of the ageing, tie s left of the tie, laid, dx[] dz[] the places of the dance,
//           held the hunter is bound (0 | 1), bindN lights that have stood on her, bindK thorns left (1 .. 0), bindOff she has bound him once }
//   States of hers beside the usual ones: sink (into the glass) · gone · tied · age. e.hid while nobody can see or strike her.
import { TUNE } from './tune.js';
import { difficulty } from './difficulty.js';
import { fitsS } from './collide.js';
import { attackRow as A, kneels, slips, layMark, MARK_FLOOR } from './bosskit.js';

const GLASS_SEE = 1400;
/** the thorned whip: a long lane along her facing. Parried, the two whips tie (tieT) */
const LASH = A({ id: 'lash', label: '가시 채찍', clip: 'bride_lash', range: 318, windup: 0.7, arrive: 0.09, strike: 0.2, recover: 0.6, dmg: 14, redK: 0.9, track: 0, cd: [0.9, 1.5], weapon: 'dagger', knock: 220,
  box: { f0: 0, f1: 320, side: 35, y0: 0, y1: 120 }, mark: { box: { f0: 0, f1: 320, side: 35 } } });
/** marks { n, gap, r }: circles laid one after another where he stands and where he is heading; each fills for the length of the wind-up */
const BLOOM = A({ id: 'bloom', label: '핏빛 장미', kind: 'cast', clip: 'bride_cup', range: 640, windup: 0.8, strike: 0.58, recover: 0.5, dmg: 8, track: 4, guard: 'break', parry: false, cd: [1.0, 1.6], weapon: 'blunt', knock: 180, bloom: { n: 3, gap: 0.25, r: 60 } });
const BLOOM5 = A({ ...BLOOM, strike: 1.08, bloom: { n: 5, gap: 0.25, r: 60 } });
/** dance { n, gap, tell, r, step }: the whole dance lies on the floor as footprints from the first tick; each circle fills for `tell` and bursts as she arrives. recover = the curtsey */
const WALTZ = A({ id: 'waltz', label: '피의 왈츠', clip: 'bride_waltz', range: 460, windup: 1.0, strike: 1.08, recover: 0.6, dmg: 13, track: 0, parry: false, cd: [0.9, 1.5], weapon: 'dagger', str: 'H', knock: 260, dance: { n: 3, gap: 0.5, tell: 0.5, r: 120, step: 150 } });
const LAST = A({ id: 'lastwaltz', label: '마지막 왈츠', clip: 'bride_waltz', range: 640, windup: 0.95, strike: 1.88, recover: 0.8, dmg: 24, track: 0, parry: false, cd: [0.9, 1.4], weapon: 'dagger', str: 'H', knock: 260, dance: { n: 5, gap: 0.45, tell: 0.45, r: 120, step: 150 } });
/** out of the glass: a circle on the floor before it, then the lash out of it */
const STEP = A({ id: 'step', label: '거울 걸음', clip: 'bride_lash', range: 0, windup: 0.6, strike: 0.16, recover: 0.6, dmg: 13, track: 0, staggerT: 1.4, cd: [0.9, 1.4], weapon: 'dagger', knock: 220,
  radius: { r: 90, fwd: 0, y0: -10, y1: 120 }, mark: { radius: { r: 90, fwd: 0 } } });
/** the years run back into her: pull { r, v }: he is drawn in along the floor while the ring closes, then a burst */
const DRAIN = A({ id: 'drain', label: '세월 흡수', clip: 'bride_drain', range: 700, windup: 1.6, strike: 0.16, recover: 0.9, dmg: 19, redK: 0.9, track: 0, guard: 'break', parry: false, cd: [0.9, 1.4], weapon: 'blunt', str: 'F', knock: 340, shake: 9,
  radius: { r: 150, fwd: 0, y0: -20, y1: 200 }, mark: { radius: { r: 150, fwd: 0 } }, pull: { r: 330, v: 90 } });
/** once, at D.bindAt, only with sim.opts.bind: the hunter is held, not hurt */
const BIND = A({ id: 'bind', label: '가시 굴레', kind: 'cast', clip: 'bride_bind', range: 9999, windup: 1.0, strike: 0.1, recover: 0.5, dmg: 0, track: 6, guard: 'break', parry: false, cd: [0.8, 1.2], weapon: 'blunt', bind: true });
export const BRIDE_ATTACKS = Object.freeze({ B_LASH: LASH, B_BLOOM: BLOOM, B_BLOOM5: BLOOM5, B_WALTZ: WALTZ, B_LAST: LAST, B_STEP: STEP, B_DRAIN: DRAIN, B_BIND: BIND });
const OLD = [DRAIN, LASH, BLOOM5, LASH, DRAIN, LAST], END = [LAST, LASH, DRAIN, LAST, BLOOM5];   // act 2, over and over · under D.endAt: the last waltz twice as often

export function initBride(S) {
  S.br = { step: 0.5, age: 0.5, tie: 0.5, clamp: 0.5, hp0: 0.5, last: 0.5, stood: 0.5, laid: 0, k: 0, held: 0, bindN: 0, bindK: 0.5, bindOff: 0, dx: new Float64Array(8), dz: new Float64Array(8) }; S.br.last = 0; S.br.stood = 0; clean(S);
}
function clean(S) { const b = S.br; b.step = 5; b.age = 0; b.tie = 0; b.clamp = 0; b.hp0 = 0; b.laid = 0; b.k = 0; b.held = 0; b.bindN = 0; b.bindK = 1; }
/** how many of her mirrors there are (S._gn) and how many are lit (returned) */
export function glasses(S, D) { const L = S.lits; let n = 0, k = 0; for (let i = 0; i < L.length; i++) if (L[i].group === D.mirrors) { n++; if (L[i].lit) k++; } S._gn = n; return k; }
/** her place in the fight when she is made, and when he stands up after a fall: the act her mirrors say. Young: at its top. In her true age the years do not run back whole (AUDIT, 2026-12-23): D.keep (red moon: D.keepRed) of what he took of
 *  her since she last stood up stays taken - a beginner who falls again and again still gets nearer. (He fell while the hunter was bound: the bind begins again). b.last = her health a tick ago, 0 = she has not fought yet; b.stood = her health when she stood up */
export function brideTop(S, e) {
  const D = e.def, b = S.br, again = b.held === 1; clean(S); const k = glasses(S, D); e.bphase = k >= S._gn ? 2 : 1; e.lastAtk = null; e.stepN = 0; e.gl = -1; show(e);
  const top = Math.round(D.hp * D.youngAt); e.hp = e.bphase !== 2 ? D.hp : b.last > 0 && b.last < top ? Math.max(Math.round(D.hp * D.keepLow), Math.round(b.last + Math.max(0, b.stood - b.last) * (1 - (difficulty().id === 'red' ? D.keepRed : D.keep)))) : top; if (again) { e.hp = Math.round(D.hp * D.bindAt); b.bindOff = 0; }
  b.stood = e.bphase === 2 ? e.hp : top;
}

/** a mirror has caught the light (lightables.js lightUp) */
export function brideLight(S, e, L) {
  const D = e.def, b = S.br; if (L.group !== D.mirrors || e.dead || e.state === 'dead' || e.kneel > 0) return;
  const k = glasses(S, D);
  if (k >= S._gn) {   // the last one: her years come back
    if (e.bphase === 2) return; e.bphase = 2; e.lastAtk = null; b.k = 0;
    if (!e.active) { e.hp = Math.min(e.hp, Math.round(D.hp * D.youngAt)); return; }
    show(e); e.stagger = 0; e.stun = 0; e.pullT = 0; e.poiseHp = 0; e.staggerK = 0; e.heat = 0; e.gritT = 0; if (e.state === 'attack') S._cancelAttack(e, 1); e.state = 'age'; e.stateT = 0; b.age = D.ageT; b.hp0 = e.hp; S.emit('bossAge', e); return;
  }
  if (!e.active) return;
  const inside = e.hid && e.gl >= 0 && S.lits[e.gl] === L, dx = L.x - e.x, dz = L.z - e.z;
  if (inside || (!e.hid && dx * dx + dz * dz < D.glassNear * D.glassNear)) { if (inside) out(S, e, L); show(e); S.staggerEnemy(e, D.glassStun, true); S.emit('refused', e, L); }
}
/** her light on her (Sim._call): the gauge - and, while the hunter is bound, the thorns burn back */
export function brideCall(S, e) {
  const D = e.def, b = S.br;
  if (b.held === 0) { S.addPoise(e, D.poiseCall); return; }
  b.bindN++; b.bindK = Math.max(0, 1 - b.bindN / D.bindLights); S.staggerEnemy(e, D.bindStun, true); S.emit('bindBurn', e, b.bindK);
  if (b.bindN >= D.bindLights) {
    b.held = 0; const h = S.hero; h.ifr = Math.max(h.ifr, 0.5); show(e); S._setDown(e, h.x + h.dirX * 100, h.z + h.dirZ * 100);
    S.staggerEnemy(e, D.freeStun, true); S.emit('bossUnbind', { id: e.kid });
  }
}
/** a blow on her: how much of it her borrowed years take away. The last of it that counts stops at the floor */
export function brideFloor(S, e, dmg) {
  const D = e.def, b = S.br, f = e.bphase === 1 ? D.youngAt : b.held === 1 ? D.bindFloor : 0; if (f === 0) return dmg;
  const lo = Math.ceil(f * D.hp); if (e.hp - dmg >= lo) return dmg;
  if (e.bphase === 1) { e.flash = 0.15; if (S.time >= b.clamp) { b.clamp = S.time + 4; S.emit('bossClamp', { id: e.kid }); } }
  return Math.max(0, e.hp - lo);
}

function show(e) { e.hid = false; e.solid = true; e.alpha = 1; }
function out(S, e, L) { S._setDown(e, L.x, L.z - 40); }
/** the nearest mirror of hers to (x, z) that is still dark -> its place in S.lits | -1 */
function dark(S, D, x, z, not) { const L = S.lits; let k = -1, bd = GLASS_SEE * GLASS_SEE; for (let i = 0; i < L.length; i++) { const q = L[i]; if (i === not || q.lit || q.group !== D.mirrors) continue; const dx = q.x - x, dz = q.z - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; k = i; } } return k; }
/** can she stand at (S.qx, S.qz) on this floor */
function free(S, e) {
  const p = S._probe, x = S.qx, z = S.qz; S.qy = e.gy + 40; S._gq(); if (!(S.g > e.gy - 40)) return false;
  p.x = x; p.z = z; p.y = S.g; p.r = e.r + 14; p.h = e.h; p.def = e.def; S.qx = x; S.qz = z; const ok = S.W.boxes === undefined || fitsS(S.W, p, S); S.qx = x; S.qz = z; return ok;
}
/** is one of the first n places of this dance within 105 of (x, z): five steps are five circles, never two on one spot */
function trod(b, n, x, z) { for (let i = 0; i < n; i++) { const dx = b.dx[i] - x, dz = b.dz[i] - z; if (dx * dx + dz * dz < 11025) return true; } return false; }
const TURN = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.14];
/** the dance is laid out: from her to him, swinging from side to side, and on past him - every place one she can stand at */
function layDance(S, e, a) {
  const W = a.dance, h = S.hero, b = S.br, tell = Math.max(MARK_FLOOR, W.tell * difficulty().tell); let x = e.x, z = e.z, ux = e.dirX, uz = e.dirZ, sw = e.side;
  for (let i = 0; i < W.n; i++) {
    let dx = h.x - x, dz = h.z - z; const d = Math.sqrt(dx * dx + dz * dz); if (d > 70) { ux = dx / d; uz = dz / d; }   // (over him already: straight on)
    const len = i === 0 ? Math.max(80, Math.min(W.step, d)) : W.step, an = Math.atan2(uz, ux) + 0.42 * sw; let ok = false;
    for (let k = 0; k < TURN.length && !ok; k++) { const q = an + TURN[k] * sw; dx = Math.cos(q); dz = Math.sin(q); S.qx = x + dx * len; S.qz = z + dz * len; ok = !trod(b, i, S.qx, S.qz) && free(S, e); }
    if (!ok) for (let k = 0; k < TURN.length && !ok; k++) { const q = an + TURN[k] * sw; dx = Math.cos(q); dz = Math.sin(q); S.qx = x + dx * len; S.qz = z + dz * len; ok = free(S, e); }
    if (!ok) { S.qx = x; S.qz = z; } else { ux = dx; uz = dz; }
    x = S.qx; z = S.qz; sw = -sw; b.dx[i] = x; b.dz[i] = z;
    S._mw = Math.max(0, a.windup - tell + i * W.gap); S._mt = tell; layMark(S, e, W.r, i);
  }
  e.side = -e.side;
}
/** she dances: at each burst she stands in its middle */
function danceOn(S, e, a, dt) {
  const W = a.dance, b = S.br, t = e.stateT - (a.windup - W.gap); if (t < 0) return; const i = Math.floor(t / W.gap); if (i >= W.n) return;
  const left = (i + 1) * W.gap - t, k = left > dt ? dt / left : 1; S.ex = (b.dx[i] - e.x) * k; S.ez = (b.dz[i] - e.z) * k; S._emq(e);
}
function bloomOn(S, e, a) {
  const B = a.bloom, b = S.br, h = S.hero;
  while (b.laid < B.n && e.stateT >= b.laid * B.gap) { const lead = Math.min(0.6, 0.3 * b.laid); S.qx = h.x + h.vx * lead; S.qz = h.z + h.vz * lead; S._mw = 0; S._mt = Math.max(MARK_FLOOR, a.windup); layMark(S, e, B.r, b.laid); b.laid++; }
}
function begin(S, e, a) {
  const b = S.br; b.laid = 0; e.lastAtk = a.id; S.startAttack(e, a); const q = e.atk;
  if (q.dance) { e.hitDone = true; layDance(S, e, q); } else if (q.bloom) { e.hitDone = true; bloomOn(S, e, q); }
  else if (q.pull) { S.qx = e.x; S.qz = e.z; S._mw = 0; S._mt = q.windup; layMark(S, e, q.pull.r, -1); } else if (q.bind) { e.hitDone = true; S.qx = S.hero.x; S.qz = S.hero.z; S._mw = 0; S._mt = q.windup; layMark(S, e, 60, -1); }
}
/** a tick of a blow */
function strike(S, e, dt) {
  const a = e.atk, h = S.hero, b = S.br, was = e.hitDone;
  if (a.dance) danceOn(S, e, a, dt); else if (a.bloom) bloomOn(S, e, a);
  else if (a.pull && e.stateT < a.windup) { const dx = e.x - h.x, dz = e.z - h.z, d = Math.sqrt(dx * dx + dz * dz); if (d < a.pull.r && d > e.r + h.r + 12 && h.act !== 'hook' && h.act !== 'ult') { S.qx = (dx / d) * a.pull.v * dt; S.qz = (dz / d) * a.pull.v * dt; S._mq(h); } }
  S.runAttack(e, dt);
  if (a.bind && e.phase === 'strike' && b.held === 0 && b.bindOff === 0) { b.held = 1; b.bindOff = 1; b.bindN = 0; b.bindK = 1; h.vx = h.vz = 0; h.move = null; h.dashT = 0; h.act = null; h.guard = false; S.dropPresses(); S.emit('bossBind', { id: e.kid }); }
  if (a.id === 'lash' && !was && e.hitDone && h.parryOk >= TUNE.parryT - 1e-6 && e.stagger <= 0 && e.atk === a) {   // the parry: whip in whip
    e.atk = null; e.phase = null; e.tele = 0; e.state = 'tied'; e.stateT = 0; b.tie = e.def.tieT; S.stop = Math.max(S.stop, 0.12); S.emit('tie', { id: e.kid });
  }
}
function tied(S, e, dt, D) {
  const h = S.hero, b = S.br; b.tie -= dt; S.faceHero(e, dt); S.setAnim(e, 'hurt', dt);
  if (h.atkHold >= D.tieHold) {   // held: he pulls her in
    const dx = e.x - h.x, dz = e.z - h.z, d = Math.sqrt(dx * dx + dz * dz) || 1, r = h.r + e.r + 34; e.state = 'chase'; e.stateT = 0; e.cd = Math.max(e.cd, 0.7); b.tie = 0;
    if (d > r) { e.pullT = TUNE.pullT; e.pullX = h.x + (dx / d) * r; e.pullZ = h.z + (dz / d) * r; } e.stun = 0.6; S.emit('pull', e, 'in', h); S.addPoise(e, D.poiseTie); return;
  }
  if (b.tie <= 0 || h.hurtT > 0) { b.tie = 0; e.state = 'chase'; e.stateT = 0; e.cd = Math.max(e.cd, 0.5); }
}
/** 0.5 s to the glass, D.goneT away, for the end of it a circle before the glass she comes out of */
function walkGlass(S, e, dt, D) {
  const b = S.br, h = S.hero;
  if (e.state === 'sink') {
    const k = Math.min(1, dt / Math.max(dt, D.stepT - e.stateT)); e.x += (e.gx - e.x) * k; e.z += (e.gz - e.z) * k; e.alpha = Math.max(0, 1 - e.stateT / D.stepT); S.setAnim(e, 'walk', dt);
    if (e.stateT >= D.stepT) { e.state = 'gone'; e.stateT = 0; e.alpha = 0; } return;
  }
  if (e.state === 'gone') {
    e.alpha = 0; S.setAnim(e, 'idle', dt); if (S.hold || e.stateT < D.goneT - D.glass.windup) return;
    let k = dark(S, D, h.x, h.z, e.gl); if (k < 0) k = e.gl; const L = S.lits[k]; out(S, e, L); e.gl = k; if (L.lit) { show(e); S.staggerEnemy(e, D.refuse, true); S.emit('refused', e, L); return; }
    begin(S, e, D.glass); e.hid = true; e.solid = false; S.emit('glassOut', e, e.x, e.z); return;
  }
  if (e.state !== 'attack') { show(e); return; }   // (the story took the blow back: she stands there)
  S.runAttack(e, dt); if (e.phase !== 'windup') show(e); b.step = 13 + 4 * Math.random();
}

/** AI.elsebeth */
export function brideMind(S, e, dt, D) {
  const h = S.hero, b = S.br, dx = h.x - e.x, dz = h.z - e.z, dist = Math.sqrt(dx * dx + dz * dz) || 1; b.last = e.hp;
  if (e.hid) return walkGlass(S, e, dt, D);
  if (b.step > 0) b.step -= dt;
  if (e.state === 'age') {   // her bar runs down while the old face comes through
    b.age -= dt; const lo = Math.round(D.hp * D.youngAt); if (e.hp > lo) e.hp = Math.max(lo, e.hp - Math.max(0, b.hp0 - lo) * dt / D.ageT); S.setAnim(e, 'age', dt);
    if (b.age <= 0) { e.hp = Math.min(e.hp, lo); e.state = 'chase'; e.stateT = 0; e.cd = D.ageRest; b.k = 0; } return;
  }
  if (kneels(S, e, dt, D)) return;
  if (e.alpha < 1) e.alpha = Math.min(1, e.alpha + 2.5 * dt);
  if (e.state === 'tied') return tied(S, e, dt, D);
  if (e.state === 'attack') return strike(S, e, dt);
  S.faceHero(e, dt); if (slips(S, e, dt, D)) return;
  if (dist > D.keepFar) { S.steerHero(e, 1, 0, 1.15, dt, true); S.setAnim(e, 'walk', dt); }
  else if (dist < D.keepNear - 40) { S.steerHero(e, -1, 0, 0.7, dt, true); S.setAnim(e, 'walk', dt); }
  else { S.steerHero(e, 0, e.side, 0.45, dt, true); S.setAnim(e, 'idle', dt); }
  if (e.cd > 0) return;
  if (b.held === 1) { begin(S, e, e.lastAtk === 'lash' || dist > LASH.range ? BLOOM : LASH); e.cd += 0.4; return; }   // (the bind: only these two, and a slower pace - 0.85 of hers)
  if (e.bphase === 1) {
    if (b.step <= 0) { const k = dark(S, D, e.x, e.z, -1); b.step = 14; if (k >= 0) { const L = S.lits[k]; e.gl = k; e.gx = L.x; e.gz = L.z - 40; e.state = 'sink'; e.stateT = 0; e.hid = true; e.solid = false; e.kx = e.kz = 0; e.lastAtk = 'step'; S.emit('glassIn', e, e.gx, e.gz); return; } }
    const r = Math.random(), l = e.lastAtk; begin(S, e, dist < LASH.range && l !== 'lash' && r < 0.55 ? LASH : l !== 'waltz' && dist < WALTZ.range && (l === 'bloom' || r < 0.78) ? WALTZ : l !== 'bloom' ? BLOOM : LASH); return;
  }
  if (S.opts.bind === true && b.bindOff === 0 && e.hp <= D.hp * D.bindAt) { begin(S, e, BIND); return; }
  const L = e.hp <= D.hp * D.endAt ? END : OLD; let a = L[b.k % L.length]; b.k++; if (a === LASH && dist > LASH.range) a = BLOOM5;
  begin(S, e, a); e.cd -= 0.25;
}
export { STEP as BRIDE_STEP, LASH, BLOOM, WALTZ };
