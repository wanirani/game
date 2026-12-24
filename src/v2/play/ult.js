// v2 play - THE BELL STRIKES, AND THE GREAT BLOW 「만월의 종」 (2026-12-24; docs/v2/PLAY_API.md 20). Rules only: it draws nothing and makes no sound.
//
//  A. THE BLOW OF THE BELL (TUNE.bellHit). The short ring is a ring that runs over the ground: sim.rb = { on, t, x, y, z, r } - r = its radius now = t x TUNE.bellV, up to TUNE.echoR. Whoever it reaches is struck on that tick.
//     The picture draws THIS ring (sim.rb.r, or t x TUNE.bellV from the event bell on). A blow of it comes as the event hit with the row BELL_ROW (mv.id 'bell', weapon 'bell').
//  B. THE GREAT BLOW (TUNE.ult). hero.act 'ult', hero.actT = seconds since the press. sim.U is its record:
//     { on, freeze (true from the press to the slam: enemies, shots, lights, waves, the wind, marks stand still where they are), slam (it has fallen), n + E[] (whom it reaches, the nearest first), lances (how many fall), paid }
//     event  ult (hero, kind, i, e, x, y, z)   kind 'start' | 'toll' i 0..2 | 'lance' i, e = whom it strikes or null, (x, y, z) = the place on the ground | 'slam' | 'end' i = 1 when it was cut
//     Its blows come as the event hit with the rows ULT_ROWS (mv.id 'ult.toll' | 'ult.lance' | 'ult.slam', weapon 'light'; mv.great === true), always AFTER the event ult of the same beat.
//     hero.ultK 0..1 how full the moon is · hero.ultOk = full, and nothing forbids it for good (dead, held by the story, bound, already under way, Sera is played): it does not flicker while he rolls or jumps - a press is kept then
import { TUNE } from './tune.js';
import { rnd } from './enemies.js';

const row = (o) => Object.freeze({ kind: 'far', kb: [0, 0], reso: 0, hit: [0, 0], sfx: 'none', far: true, ...o, strength: o.str });
export const BELL_ROW = row({ id: 'bell', weapon: 'bell', str: 'M', mv: TUNE.bellMv, hitstop: 0.03 });
export const ULT_ROWS = Object.freeze({
  toll: row({ id: 'ult.toll', weapon: 'light', str: 'M', mv: TUNE.ult.tollMv, hitstop: 0.05, temper: true, great: true, spare: true }),
  lance: row({ id: 'ult.lance', weapon: 'light', str: 'L', mv: TUNE.ult.lanceMv, hitstop: 0, temper: true, great: true, spare: true }),
  slam: row({ id: 'ult.slam', weapon: 'light', str: 'F', mv: TUNE.ult.slamMv, hitstop: 0.12, temper: true, great: true, spare: false }),
});
const LANCES = 24, LANCES_MIN = 12, EACH = 4, SEEN = 64;
const INFO = { strength: 'M', weapon: 'light', material: 'bone', blocked: false, back: false, kill: false, dirX: 0.5, dirZ: 0.5, elite: false, boss: false, far: true };

/** the two records of a Sim, made once */
export function initUlt(S) {
  S.rb = { on: false, keep: 0.5, t: 0.5, x: 0.5, y: 0.5, z: 0.5, r: 0.5, n: 0, ids: new Int32Array(SEEN) };
  S.U = { on: false, fresh: false, freeze: false, slam: false, n: 0, E: [], h: null, toll: 0, lance: 0, lances: 0, paid: 0.5, buf: 0.5, hold: 0.5 };
  clean(S);
}
function clean(S) { const U = S.U, R = S.rb; R.on = false; R.t = 0; R.r = 0; R.n = 0; R.keep = 0; U.on = false; U.freeze = false; U.slam = false; U.n = 0; U.E.length = 0; U.h = null; U.toll = 0; U.lance = 0; U.lances = 0; U.paid = 0; U.buf = 0; U.hold = 0; }
/** the Sim begins again, or he stands up after a fall */
export function resetUlt(S) { if (S.U.on) endUlt(S, true); clean(S); }

/** what keeps the blow away from somebody: the built walls of a place (walls, floors, stairs, blocks, roofs), a closed door or gate, a small house (chapel, mausoleum, the crypt's door). What merely stands about - a well, a brazier, a statue, a lamp, a tree, a
 *  fence whatever its collision, a breakable, the small unseen box under a thing - keeps nobody: he sees them, so they are struck (12-24: whoever stood across the town's well felt neither blow).
 *  A long unseen box that only keeps the feet from something low - the cloister's parapets, the garden hedges - says so itself: `low` */
const HOUSE = { chapel: 1, mausoleum: 1, cryptdoor: 1 };
function bars(b) {
  if (b.brk !== undefined || b.actor) return false; const P = b.part; if (!P || b.gate) return true;
  if (P.t === 'prop' || P.t === 'deco') return HOUSE[P.mesh] === 1; if (P.t === 'fence' || P.t === 'pillar') return false;
  return P.t !== 'blocker' || (P.low !== true && (P.part !== undefined || b.x1 - b.x0 > 100 || b.z1 - b.z0 > 100));
}
/** Sim.clearLine, but only what bars the blow counts */
function free1(S, x0, z0, x1, z1, y) {
  const B = S.W.boxes; if (!B) return true; const dx = x1 - x0, dz = z1 - z0;
  for (let i = 0; i < B.length; i++) {
    const b = B[i]; if (!b.solid || b.y1 <= y || b.y0 >= y) continue; let t0 = 0, t1 = 1;
    if (dx > -1e-9 && dx < 1e-9) { if (x0 <= b.x0 || x0 >= b.x1) continue; } else { let a = (b.x0 - x0) / dx, c = (b.x1 - x0) / dx; if (a > c) { const q = a; a = c; c = q; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 >= t1) continue; }
    if (dz > -1e-9 && dz < 1e-9) { if (z0 <= b.z0 || z0 >= b.z1) continue; } else { let a = (b.z0 - z0) / dz, c = (b.z1 - z0) / dz; if (a > c) { const q = a; a = c; c = q; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 >= t1) continue; }
    if (bars(b)) return false;
  }
  return true;
}
/** is there a free line of light from him to it? Asked a hand's breadth over the head of a grave stone, to its middle and to both sides of it: only a wall, a house, a closed door say no */
function lit(S, x, z, y, e) {
  const top = Math.max(y, e.gy) + 104; if (free1(S, x, z, e.x, e.z, top)) return true;
  const dx = e.x - x, dz = e.z - z, d = Math.sqrt(dx * dx + dz * dz) || 1, w = e.r + 8; return free1(S, x, z, e.x - (dz / d) * w, e.z + (dx / d) * w, top) || free1(S, x, z, e.x + (dz / d) * w, e.z - (dx / d) * w, top);
}
/** may a blow from afar touch it at all? One who sleeps for the story's sake (a trigger wakes him, a boss before her scene), who lies in the ground, who is not there, who kneels: no */
export function there(S, e) {
  if (e.dead || e.state === 'dead' || e.hid || e.buried || e.fled || e.kneel > 0 || e.low) return false;
  return e.active || !(e.wakeBy === 'trigger' || e.def.boss || e.wave > 0 || (e.yard && S.section !== 'yard' && S.here !== 'yard'));
}

/** one blow from afar. The same path as Sim._hitEnemy for what it does to a health bar (borrowed years, the kneel, the slip) - but it comes from above: no shield, no back. row.spare: it leaves 1. -> true = it was struck */
export function farHit(S, e, mv, k, ax, az) {   // k = the blow's worth x dmgBase, read from TUNE at the blow (mv.mv = the same number as the table held it at load)
  const D = e.def; let dmg = Math.round(TUNE.dmgBase * k * rnd(0.9, 1.12)); if (mv.temper === true && S.temper !== 1) dmg = Math.round(dmg * S.temper);
  if (D.armor !== undefined) dmg = Math.max(1, Math.round(dmg * D.armor(S, e, mv, 1)));   // PIECE 4
  const full = dmg; if (D.floor !== undefined) dmg = D.floor(S, e, dmg);
  if (D.kneelAt != null && e.hp - dmg <= D.kneelAt * D.hp && !e.knelled) dmg = Math.max(0, e.hp - Math.ceil(D.kneelAt * D.hp));
  let shown = dmg; if (mv.spare && e.hp - dmg < 1) { dmg = Math.max(0, e.hp - 1); shown = full; }   // (the number says what the blow was worth, not what was left to take)
  e.solid = true; e.hp -= dmg; e.flashT = 0.13; if (!e.active) S.wake(e);
  if (D.slip > 0) e.heat += D.floor !== undefined ? full : dmg;
  const kill = e.hp <= 0; INFO.strength = mv.str; INFO.weapon = mv.weapon; INFO.material = D.material; INFO.kill = kill; INFO.dirX = ax; INFO.dirZ = az; INFO.elite = !!D.elite; INFO.boss = !!D.boss;
  const r = S.emit('hit', e, shown, mv, e.x - ax * 8, e.y + Math.min(e.h * 0.62, 70), e.z - az * 8, INFO);
  if (TUNE.ownHitstop) S.stop = Math.max(S.stop, r && typeof r.stop === 'number' ? Math.min(0.3, r.stop) : mv.hitstop);
  return true;
}
/** thrown back v px a second (it dies away: about v / 7.5 px), by its weight. Its own move carries it (_enemy): walls and edges stop it as they stop every push */
export function throwBack(e, v, ax, az) { const k = v * (1 - e.def.weight); e.kx = ax * k; e.kz = az * k; }

// ───────── A. the blow of the bell ─────────
/** the short ring begins to run (Sim._echo) */
export function startRing(S, h) { const R = S.rb; R.on = true; R.t = 0; R.r = 0; R.n = 0; R.x = h.x; R.y = h.y; R.z = h.z; }
/** one tick of it (Sim.update, before the hero): whom it has reached by now */
export function tickRing(S, dt) {
  const T = TUNE, R = S.rb, E = S.enemies; R.t += dt; R.r = R.t * T.bellV; if (R.r >= T.echoR) { R.r = T.echoR; R.on = false; }
  for (let i = 0; i < E.length; i++) {
    const e = E[i]; if (e.dead || e.state === 'dead') continue; const dx = e.x - R.x, dz = e.z - R.z, d = Math.sqrt(dx * dx + dz * dz); if (d > R.r) continue;
    let was = false; for (let j = 0; j < R.n; j++) if (R.ids[j] === e.id) { was = true; break; } if (was || R.n >= SEEN) continue; R.ids[R.n++] = e.id;
    if (e.def.fade != null && e.revealT < T.echoReveal) e.revealT = T.echoReveal;
    if (!there(S, e) || (!e.solid && e.def.fade == null) || e.gy - R.y > T.ult.up || R.y - e.gy > T.ult.down || !lit(S, R.x, R.z, R.y, e)) continue;
    const ax = d > 1 ? dx / d : S.hero.dirX, az = d > 1 ? dz / d : S.hero.dirZ, up = e.state === 'rise', D = e.def; farHit(S, e, BELL_ROW, T.bellMv, ax, az);
    if (e.hp <= 0) { throwBack(e, T.bellPush, ax, az); S._kill(e); continue; }
    if (D.boss || up || e.state === 'rise') continue;   // (a boss gives her own answer: KINDS[..].onBell. Who is getting up is struck, not thrown)
    if (D.fly) { if (e.state === 'attack') S._cancelAttack(e, 1); e.stagger = T.bellFall; e.state = 'stagger'; e.stateT = 0; e.phase = null; e.atk = null; e.tele = 0; S.emit('stagger', e, T.bellFall); }
    else if (D.poise) { if (e.stagger <= 0) { e.stun = Math.max(e.stun, D.stun); S.addPoise(e, D.poiseBell ?? 10); } }
    else if (e.stagger < T.bellStun) S.staggerEnemy(e, Math.max(T.bellStun, e.stun), true);
    throwBack(e, T.bellPush, ax, az);
  }
}

// ───────── B. the great blow ─────────
/** the cells the moon needs and the blow takes: three, however many he has grown to (a fourth is one light of Sera's more, and the moon stays full) */
const whole = (h) => Math.min(TUNE.ult.cells, Math.floor(h.resoMax + 1e-6));
/** what the button reads, once a tick */
export function stateUlt(S) {
  if (S.kit.state !== null) return S.kit.state(S);   // PIECE 4: Bran's rays (bran.js)
  const h = S.hero, m = whole(h), k = m > 0 ? (h.reso + 1e-6) / m : 0; h.ultK = k > 1 ? 1 : k < 0.001 ? 0 : k;
  h.ultOk = TUNE.ult.on && k >= 1 && S.kit.moves === null && !h.dead && !S.hold && !S.U.on && S.br.held === 0;
}
/** can it begin on this tick? From standing, running, guard, what is left of a blow or of a roll, a held charge, a bell held for the long ring (12-24: the press said nothing there; not while a kneeling boss waits for that ring) - and out of being hurt */
function free(S, h) {
  if (!h.onGround || h.dead || S.hold || S.br.held === 1) return false; if (h.hurtT > 0) return true;
  return h.dashT <= 0 && (h.act === null || (h.act === 'ring' && !h.actDone && h.knellId === null)) && (h.move === null || (h.move.kind === 'plunge' ? h.plungeLand !== null : h.moveT >= h.move.hit[1]));
}
/** the press of this tick (or one that is kept). -> true = the great blow holds him from this tick on */
export function pressUlt(S, h, dt, press) {
  const U = S.U, T = TUNE; if (!T.ult.on || S.kit.moves !== null) { U.buf = 0; return false; } if (U.on) return true;
  if (press) { if (h.reso < whole(h) - 1e-6 || whole(h) < 1) { U.buf = 0; S.emit('deny', h, 'ult', 'reso'); } else { U.buf = T.bufT; U.hold = T.bufHold; } }
  if (!(U.buf > 0)) return false;
  if (h.reso < whole(h) - 1e-6) { U.buf = 0; return false; }
  if (free(S, h)) { start(S, h); return true; }
  if (U.hold > 0) U.hold -= dt; else { U.buf -= dt; if (U.buf <= 0) S.emit('deny', h, 'ult', 'busy'); }
  return false;
}
function start(S, h) {
  const U = S.U, T = TUNE.ult, E = S.enemies; clean2(U);
  h.vx *= 0.3; h.vz *= 0.3;   // (a blow that was throwing him lets go of him)
  U.paid = Math.floor(h.resoMax + 1e-6) > T.cells ? T.cells : h.reso; h.reso = Math.max(0, h.reso - U.paid); S.emit('reso', h, Math.floor(h.reso + 1e-6));
  if (h.charging) { h.charging = false; h.charge = 0; S.emit('charge', h, 'cancel', 0); }
  h.bufD = 0; h.bufDX = 0; h.bufDZ = 0; h.bufJ = 0; h.bufS = 0; h.bufSH = 0; h.sweepQ = false; h.sweepWin = 0; h.hurtT = 0; h.pullT = 0; h.parryOk = 0; h.blockT = 0; h.plungeLand = null; h.bellDown = false; h.bellWait = false; h.bellOk = false; S.rb.keep = 0; h.atkHold = 0; h.landT = 0; h.hitIds.clear();
  // whom it reaches: the nearest first
  for (let i = 0; i < E.length; i++) {
    const e = E[i]; if (!there(S, e)) continue; const dx = e.x - h.x, dz = e.z - h.z, d2 = dx * dx + dz * dz; if (d2 > T.r * T.r || e.gy - h.y > T.up || h.y - e.gy > T.down || !lit(S, h.x, h.z, h.y, e)) continue;
    let k = U.n++; for (; k > 0; k--) { const o = U.E[k - 1], ox = o.x - h.x, oz = o.z - h.z; if (ox * ox + oz * oz <= d2) break; U.E[k] = o; } U.E[k] = e;
  }
  let n = 0; for (let i = 0; i < U.n; i++) { const e = U.E[i]; if (e.def.fade != null) { e.revealT = Math.max(e.revealT, T.T + 1); e.solid = true; } if (e.solid) U.E[n++] = e; } U.n = n; U.E.length = n;
  U.lances = Math.min(LANCES, Math.max(LANCES_MIN, n * EACH));
  if (n > 0 && (U.E[0].x !== h.x || U.E[0].z !== h.z)) S._face(h, U.E[0].x - h.x, U.E[0].z - h.z);
  U.on = true; U.fresh = true; U.freeze = true; U.h = h; h.ifr = T.T + T.after; h.whipOn = 0;
  S._startAct(h, 'ult'); S.emit('ult', h, 'start', 0, null, h.x, h.y, h.z);
}
function clean2(U) { U.slam = false; U.toll = 0; U.lance = 0; U.n = 0; U.E.length = 0; U.buf = 0; U.hold = 0; }
/** when lance i of n falls: faster and faster */
const lanceAt = (i, n, T) => T.lances[0] + (T.lances[1] - T.lances[0]) * (1 - Math.pow(1 - i / Math.max(1, n - 1), 1.6));
/** a tick of it (Sim._hero, in the place of his own moves) */
export function tickUlt(S, h, dt, moving) {
  const U = S.U, T = TUNE.ult, k = Math.min(1, 14 * dt); h.vx -= h.vx * k; h.vz -= h.vz * k; h.guard = false; h.guardTap = 0; if (U.fresh) { U.fresh = false; return; }   // (the tick of the press is its time 0)
  const t = (h.actT += dt);
  while (U.toll < T.tolls.length && t >= T.tolls[U.toll]) { S.emit('ult', h, 'toll', U.toll++, null, h.x, h.y, h.z); strikeAll(S, h, ULT_ROWS.toll, T.tollMv); }
  while (U.lance < U.lances && t >= lanceAt(U.lance, U.lances, T)) lance(S, h, U.lance++);
  if (!U.slam && t >= T.slam) slam(S, h);
  if (t >= T.T || (U.slam && t >= T.slam + T.free && (moving || h.queued > 0 || h.bufD > 0 || h.bufJ > 0 || h.bufS > 0))) endUlt(S, false);
}
function strikeAll(S, h, mv, k) {
  const U = S.U; for (let i = 0; i < U.n; i++) { const e = U.E[i]; if (!there(S, e)) continue; const dx = e.x - h.x, dz = e.z - h.z, d = Math.sqrt(dx * dx + dz * dz); farHit(S, e, mv, k, d > 1 ? dx / d : h.dirX, d > 1 ? dz / d : h.dirZ); }
}
/** lance i: on the reached ones in turn, each at most EACH times; with fewer than three of them every other one falls beside, around him, and strikes nobody */
function lance(S, h, i) {
  const U = S.U, n = U.n; let e = null;
  if (n >= 3) e = U.E[i % n]; else if (n > 0) { const gap = LANCES_MIN / (n * EACH); if (Math.floor((i + 1) / gap + 1e-9) > Math.floor(i / gap + 1e-9)) e = U.E[(Math.floor((i + 1) / gap + 1e-9) - 1) % n]; }
  if (e !== null && !there(S, e)) e = null;
  if (e !== null) { S.emit('ult', h, 'lance', i, e, e.x, e.gy, e.z); const dx = e.x - h.x, dz = e.z - h.z, d = Math.sqrt(dx * dx + dz * dz); farHit(S, e, ULT_ROWS.lance, TUNE.ult.lanceMv, d > 1 ? dx / d : h.dirX, d > 1 ? dz / d : h.dirZ); return; }
  let x = h.x, z = h.z, y = h.y; for (let k = 0; k < 6; k++) {   // an empty place on his own floor (a golden-angle walk round him: never two on one spot), with nothing solid between
    const a = (i + k * 5) * 2.399963, r = 110 + 46 * ((i * 5 + k * 3) % 5), px = h.x + Math.cos(a) * r, pz = h.z + Math.sin(a) * r; S.qx = px; S.qz = pz; S.qy = h.y + 40; S._gq(); if (!(S.g > h.y - 60) || !S.clearLine(h.x, h.z, px, pz, h.y + 40)) continue; x = px; z = pz; y = S.g; break;
  }
  S.emit('ult', h, 'lance', i, null, x, y, z);
}
function slam(S, h) {
  const U = S.U, T = TUNE.ult; U.slam = true; U.freeze = false; S.emit('ult', h, 'slam', 0, null, h.x, h.y, h.z);
  for (let i = 0; i < U.n; i++) {
    const e = U.E[i]; if (!there(S, e)) continue; const D = e.def, dx = e.x - h.x, dz = e.z - h.z, d = Math.sqrt(dx * dx + dz * dz), ax = d > 1 ? dx / d : h.dirX, az = d > 1 ? dz / d : h.dirZ, was = e.hp; farHit(S, e, ULT_ROWS.slam, T.slamMv, ax, az);
    if (e.hp <= 0) { throwBack(e, T.push, ax, az); S._kill(e); continue; }
    if (D.boss) { S.addPoise(e, (was - e.hp) * (D.poiseHit ?? 0.4)); continue; }
    if (e.stagger < T.stun) S.staggerEnemy(e, T.stun, true); if (!e.dead && e.state !== 'dead') throwBack(e, T.push, ax, az);
  }
  for (let i = 0; i < S.shots.length; i++) {   // what still hung in the air near him goes out in the light: no old shot meets him when he stands up
    const q = S.shots[i]; if (q.dead || q.friendly || (q.x - h.x) * (q.x - h.x) + (q.z - h.z) * (q.z - h.z) > T.r * T.r) continue; q.dead = true; S.hooks.spark?.(q.x, q.y, q.z, 'shot'); S.emit('shot', q, 'cut');
  }
  S.breakAt(h.x, h.z, T.brk, 'ult');
}
/** it is over. cut = something took him out of it (the story, a swap, another place): before the slam the moon is given back. So it is when it reached nobody at all (the bride had stepped into a glass, they stood too far off): 28 blows are not thrown away on an empty floor */
export function endUlt(S, cut) {
  const U = S.U, h = U.h; if (!U.on) return; U.on = false; U.freeze = false; U.h = null; if (h.act === 'ult') h.act = null;
  if (U.slam ? U.n === 0 : cut) S.addReso(U.paid); h.ifr = Math.max(h.ifr, TUNE.ult.after); S.emit('ult', h, 'end', cut ? 1 : 0, null, h.x, h.y, h.z); U.n = 0; U.E.length = 0;
}
/** at the head of a tick: is he still in it? */
export function guardUlt(S) { const h = S.hero; if (h !== S.U.h || h.act !== 'ult' || S.hold) endUlt(S, true); }
/** an enemy while the night holds its breath: it keeps its pose and its place; only the light on it dies down, and a ghost that has been called out comes clear */
export function stillEnemy(e, dt) {
  e.moved = 0; if (e.flashT > 0) e.flashT = Math.max(0, e.flashT - dt); if (e.flash > 0) e.flash = Math.max(0, e.flash - dt);
  if (e.def.fade != null && e.revealT > 0 && e.state !== 'dead') { e.solid = true; e.alpha += (1 - e.alpha) * Math.min(1, 7 * dt); }
}
