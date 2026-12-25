// v2 play - GARETH, THE CAPTAIN IN THE CRIMSON ARMOUR (PIECE 4, GARETH; sheet docs/v2/PIECE4.md 6, docs/v2/PLAY_API.md 21). His six blows, the clasp at his throat, his three parts, the three charges, the kneel. Rules only.
//   THE CLASP  shut: a blow counts D.shut · open: D.open · at the stuck axe and on his knee after a hauled chain: D.stuck. Only a charge that is met opens it: by Bran 4 s, a pillar or the anvil he was led into 2 s, the hunter's parry 1.5 s.
//   PART I (e.bphase 1) down to 60 % · PART II (2) down to 25 %: the anvil first, the chain, the burning rim · PART III (3): three charges, each met by Bran, who comes for nothing (sim.callFree)
//   A part ends only after an opening: until then the bar stands still at its lock (D.locks) and every blow cracks it; at the sixth crack he charges at once.
//   sim.cap  his record (one a Sim, made once, the scene reads it): { part, open s left (openMax), n openings, broken (the third charge of part III is met: it does not shut any more), cracks, knee s left, met 0..3, missed,
//            ax, az the anvil · x0 x1 z0 z1 the hall · rings[2] { on, r, y } going out from the anvil, RING wide · fires[4] { on, x, z, dx, dz, len, half, y, t, life } the burning line of the axe · rim { state 0 off 1 the gold edge 2 it burns, t, w } · wall s left of the picture 「방패 벽」 }
//   On e, for the picture (motion.js): e.glow the fire in his iron · e.glowT the clasp 0 shut .. 1 open · e.hauled > 0 on his knee
//   Events, one plain object each: 'clasp' { id, n, by 'bran' | 'hero' (his parry) | 'wall' } it opens · 'claspShut' { id } · 'claspDull' { id } the first blow on the shut iron (once) · 'lock' { id, at, cracks } · 'boss.phase' { boss, phase 2 | 3 } (kneel and sent: the common events) ·
//            'ring' { id, n } · 'burn' { id, x, z, dx, dz, len, life } · 'rim' { id, state } · 'sunHint' { id: 'arena_n' } two charges were missed · 'shieldWall' { id } · ironHit / glowHit { id, glow, low } the answer to every blow
import { TUNE } from './tune.js';
import { registerKind, rnd } from './enemies.js';
import { atkOf, difficulty } from './difficulty.js';
import { attackRow as A, kneels } from './bosskit.js';
import { meetCharge } from './bran.js';

// ───────── his blows ─────────  (seconds and floor marks: sheet 6; the clips strike at their own second, so the picture's stroke is the rule's. track 0: a line on the floor lies where it was laid, so he turns to the hunter BEFORE he winds up)
const CUT = A({ id: 'cut', label: '큰 베기', clip: 'cap_cut', range: 170, windup: 0.75, strike: 0.16, recover: 0.6, dmg: 14, track: 5, staggerT: 0.8, cd: [0.9, 0.9], weapon: 'blade', knock: 300, snap: 0.1, lunge: 60, stepT: 0.25, iron: 120, arc: { r: 170, deg: 200, y0: 0, y1: 120 } });
const CHOP = A({ id: 'chop', label: '내려찍기', clip: 'cap_chop', range: 420, windup: 0.95, strike: 0.16, recover: 1.0, dmg: 22, track: 0, guard: 'break', parry: false, cd: [0.9, 0.9], weapon: 'blade', str: 'H', knock: 260, snap: 0.16, shake: 8, box: { f0: 0, f1: 420, side: 35, y0: 0, y1: 60 }, mark: { box: { f0: 10, f1: 420, side: 35 } }, burn: { len: 420, life: 1.2 } });
const SHOULDER = A({ id: 'shoulder', label: '어깨치기', clip: 'cap_shoulder', range: 104, windup: 0.55, strike: 0.14, recover: 0.55, dmg: 10, track: 0, cd: [0.9, 0.9], weapon: 'blunt', knock: 620, snap: 0.067, lunge: 54, stepT: 0.12, iron: 58, over: 0.034, box: { f0: 0, f1: 100, side: 45, y0: 0, y1: 120 }, mark: { box: { f0: 0, f1: 100, side: 45 } } });
const CHARGE = A({ id: 'charge', label: '돌진', charge: true, clip: 'charge_scrape', range: 900, windup: 1.1, strike: 900 / 760, recover: 0.9, dmg: 20, lunge: 900, track: 0, guard: 'break', staggerT: 0.4, cd: [0.9, 0.9], weapon: 'blunt', str: 'F', knock: 520, snap: 0, box: { f0: -6, f1: 46, side: 52, y0: 0, y1: 130 }, mark: { box: { f0: 0, f1: 900, side: 60 } } });
const CHAIN = A({ id: 'chain', label: '닻사슬', chain: true, clip: 'cap_chain', range: 460, windup: 0.8, strike: 0.25, recover: 0.9, dmg: 14, track: 0, cd: [0.7, 0.7], weapon: 'blunt', knock: 40, snap: 0, box: { f0: 0, f1: 460, side: 20, y0: 0, y1: 90 }, mark: { box: { f0: 20, f1: 460, side: 20 } } });
/** cut = seconds of the clip that go with the strike: the two blows on the anvil. rings: a ring goes out at each of them */
const ANVIL = A({ id: 'anvil', label: '모루 치기', clip: 'cap_anvil', range: 9999, windup: 1.0, strike: 0.5, recover: 0.7, dmg: 14, track: 0, guard: 'break', parry: false, cd: [0.7, 0.7], weapon: 'blunt', str: 'H', knock: 200, snap: 0, cut: [1.0, 1.5], rings: true, mark: { radius: { r: 420, fwd: 110 } } });
const BURN = A({ id: 'burn', dmg: 10, guard: 'break', parry: false, windup: 0, strike: 0, recover: 0, str: 'L', knock: 60, weapon: 'blunt' }), RIM = A({ id: 'rim', dmg: 6, guard: 'break', parry: false, windup: 0, strike: 0, recover: 0, str: 'L', knock: 190, weapon: 'blunt' });
const II = (a) => A({ ...a, cd: [0.7, 0.7] }), SLOW = 1 / 0.85, III = (a) => A({ ...a, windup: a.windup * SLOW, strike: a.strike * SLOW, recover: a.recover * SLOW, cd: [0.7, 0.7] });
const P1 = Object.freeze({ cut: CUT, chop: CHOP, shoulder: SHOULDER, charge: CHARGE }), P2 = Object.freeze({ cut: II(CUT), chop: II(CHOP), shoulder: II(SHOULDER), charge: II(CHARGE), chain: CHAIN, anvil: ANVIL });
/** ─── PART III WITH BRAN PLAYED (sim.kit.id 'bran'; ROUND 4, BRAN-SWAP). The rows are the same; what differs, each at its place below: he has RAYS rays at least when it begins and after a fall (mine) · a charge is met by the shield held and
 *  thrown back, by the parry, or by the great blow, whose light opens the collar if the charge runs at him or two are met (onOath) · short of five rays the third charge comes a round later, once (due) · nobody comes by himself, no sun
 *  is called out: the lesson of the shield is said again (event braced). Without it (the hunter stays the player and Bran is called) nothing of this is read. */
const P3 = Object.freeze({ cut: III(CUT), shoulder: III(SHOULDER), charge: II(CHARGE) });
const ROWS = Object.freeze([null, P1, P2, P3]), RAYS = 3;
export const GARETH_ATTACKS = Object.freeze({ G_CUT: CUT, G_CHOP: CHOP, G_SHOULDER: SHOULDER, G_CHARGE: CHARGE, G_CHAIN: CHAIN, G_ANVIL: ANVIL, G_CUT3: P3.cut, G_SHOULDER3: P3.shoulder });

export const RING = Object.freeze({ r0: 130, r1: 420, v: 480, half: 30, up: 26 }), RIM_W = 90;
const ASIDE = 135, RIM_WARN = 1, ROW_T = 1.6, SHOVE_T = 0.13;

// ───────── his record ─────────
function made(S) {
  const c = S.cap = { e: null, part: 1, fresh: true, open: 0.5, openMax: 0.5, n: 0, opened: false, broken: false, cracks: 0, must: false, knee: 0.5, met: 0, missed: 0, hint: false, dull: false, last: 0.5, stood: 0.5, count: 0, since: 0, cur: '', was: '', first: '', follow: '', laid: 0, answered: false, walkT: 0.5, backT: 0.5, goT: 0.5, homeT: 0.5, homeX: false, aside: 0.5, mine: false,
    row: 0, rowT: 0.5, px: 0.5, pz: 0.5, pt: 0.5, wall: 0.5, rimT: 0.5, shoved: false, ax: 0.5, az: 0.5, x0: 0.5, x1: 0.5, z0: 0.5, z1: 0.5,
    rings: [{ on: false, r: 0.5, y: 0.5, hit: false }, { on: false, r: 0.5, y: 0.5, hit: false }], fires: [], rim: { state: 0, t: 0.5, w: RIM_W } };
  for (let i = 0; i < 4; i++) c.fires.push({ on: false, x: 0.5, z: 0.5, dx: 0.5, dz: 0.5, len: 0.5, half: 35, y: 0.5, t: 0.5, life: 0.5, hit: false }); c.last = 0; c.stood = 0; return c;
}
function clean(S, c) { c.aside = 0; c.mine = false; S.bran.up = 0; c.open = 0; c.openMax = 1; c.opened = c.broken = false; c.cracks = 0; c.must = false; c.knee = 0; c.met = 0; c.missed = 0; c.hint = false; c.count = 0; c.since = 0; c.cur = c.was = c.first = c.follow = ''; c.laid = 0; c.walkT = c.backT = c.goT = c.homeT = 0; c.row = 0; c.rowT = 0; c.pt = 0; c.wall = 0; c.shoved = false; c.rings[0].on = c.rings[1].on = false; for (let i = 0; i < 4; i++) c.fires[i].on = false; c.rim.state = 0; c.rim.t = 0; S.callFree = false; }
/** when he is made, and when the hunter stands up after a fall: in I and II he keeps D.keep (red moon D.keepRed) of what was taken since the hunter last stood up, and the part they had come to; III begins again at its top (25 %), but a charge that was met stays met: nothing is lost; and a man who knelt kneels */
function top(S, e) {
  const D = e.def, c = S.cap ?? made(S), again = c.e === e && c.last > 0, met = again && c.part === 3 ? Math.min(2, c.met) : 0; let hp = D.hp;
  if (again) hp = c.part === 3 ? (c.last <= D.kneelAt * D.hp + 1.5 ? D.kneelAt : D.locks[1]) * D.hp : Math.min(c.part === 2 ? D.locks[0] * D.hp : D.hp, c.last + Math.max(0, c.stood - c.last) * (1 - (difficulty().id === 'red' ? D.keepRed : D.keep)));
  c.e = e; clean(S, c); c.fresh = true; c.part = 1; c.met = met; e.hp = Math.round(hp); e.bphase = 1; e.glow = 0; e.glowT = 0; e.hauled = 0; e.lastAtk = null;
  const H = e.sp?.arena ?? D.arena, a = e.sp?.anvil; if (e.sp?.arena) { c.x0 = H[0]; c.x1 = H[1]; c.z0 = H[2]; c.z1 = H[3]; } else { c.x0 = e.homeX + H[0]; c.x1 = e.homeX + H[1]; c.z0 = e.homeZ + H[2]; c.z1 = e.homeZ + H[3]; }
  c.ax = a ? a[0] : e.homeX; c.az = a ? a[1] : e.homeZ - 110; if (again && S.kit.id === 'bran') S.bran.up = RAYS;
}
/** the first tick he is awake: his part by his health (a loaded fight goes on where it was; a third part begins again at its top; a man who knelt kneels) */
function adopt(S, e, c) {
  const D = e.def, k = e.hp / D.hp; c.fresh = false; c.part = k > D.locks[0] + 1e-6 ? 1 : k > D.locks[1] + 1e-6 ? 2 : 3;
  if (c.part !== 3) c.met = 0; if (c.part === 3) { if (e.hp <= D.kneelAt * D.hp + 1.5) { c.met = 3; e.hp = Math.ceil(D.kneelAt * D.hp); } else { e.hp = Math.round(D.locks[1] * D.hp); S.callFree = true; c.first = 'charge'; } } else if (c.part === 2) { c.first = 'anvil'; c.rimT = 2; }
  e.bphase = c.part; c.stood = e.hp; c.last = e.hp;
  if (c.part === 2 || (c.part === 3 && c.met < 3)) S.emit('boss.phase', { boss: e.kid, phase: c.part });   // (a fight that is taken up again in a later part tells the story so: what was cut off there - the handing over of the shield - runs now; a row that has run is not run twice)
}
/** down into the next part */
function on(S, e, c, p) {
  const D = e.def; c.part = p; c.opened = false; c.cracks = 0; c.must = false; c.count = 0; c.since = 0; c.missed = 0; c.hint = false; c.follow = ''; c.backT = c.walkT = c.goT = 0; e.bphase = p;
  if (p === 2) { c.first = 'anvil'; c.rimT = 2; }
  else { c.first = 'charge'; c.met = 0; e.hp = Math.round(D.locks[1] * D.hp); if (c.open > 0) shut(S, e, c); c.knee = 0; e.hauled = 0; e.stagger = 0; if (e.state === 'attack') S._cancelAttack(e, 1.2); else { e.state = 'chase'; e.stateT = 0; e.cd = Math.max(e.cd, 1.2); } S.callFree = true; }
  S.heal(S.hero.hpMax * D.breath); S.emit('boss.phase', { boss: e.kid, phase: p });
}

// ───────── the clasp ─────────
function openClasp(S, e, secs, who) {
  const c = S.cap; if (e.kneel > 0 || e.dead || e.state === 'dead') return; c.answered = true; c.open = Math.max(c.open, secs); c.openMax = c.open; c.opened = true; c.cracks = 0; c.must = false; c.missed = 0; c.knee = 0; e.hauled = 0; c.follow = ''; c.row = 0; c.n++;
  if (c.part === 3 && who === 'bran' && c.met < 3) { c.met++; if (c.met === 3) { c.broken = true; c.wall = e.def.wallT; S.emit('shieldWall', { id: e.kid }); S.emit('shake', 12); } }
  S.staggerEnemy(e, c.open, true); S.emit('clasp', { id: e.kid, n: c.n, by: who });
}
function shut(S, e, c) { c.open = 0; if (!c.broken) S.emit('claspShut', { id: e.kid }); }
/** what a blow on him is worth, and the answer it gets: there is always one */
function armor(S, e, mv, factor) {
  const c = S.cap, D = e.def, a = e.atk; if (e.kneel > 0) { S.emit('ironHit', { id: e.id, glow: 0, low: true }); return 1; }
  if (c.open > 0 || c.broken) { S.emit('glowHit', { id: e.id, glow: 1, low: false }); return D.open; }
  if (c.knee > 0 || (a !== null && a.id === 'chop' && e.phase === 'recover')) { S.emit('glowHit', { id: e.id, glow: 0.8, low: false }); return D.stuck; }
  c.rowT = ROW_T; if (++c.row >= 3) {   // the third in a row: half a step back
    c.row = 0; const dx = e.x - S.hero.x, dz = e.z - S.hero.z, d = Math.sqrt(dx * dx + dz * dz) || 1; c.px = (dx / d) * D.back3 / SHOVE_T; c.pz = (dz / d) * D.back3 / SHOVE_T; c.pt = SHOVE_T; S.hooks.sound?.('gareth.step', e);
    if (a !== null && a.id === 'cut' && e.phase === 'windup') e.stateT = Math.max(0, e.stateT - 0.1);
  }
  S.emit('ironHit', { id: e.id, glow: 0, low: false }); if (!c.dull) { c.dull = true; S.emit('claspDull', { id: e.kid }); } return D.shut;
}
/** the lock: what this part does not let through goes into it */
function floor(S, e, dmg) {
  const c = S.cap, D = e.def, p = c.part, locked = p === 3 ? c.met < 3 : !c.opened, lo = p === 3 ? (locked ? Math.ceil(D.kneelAt * D.hp) + 8 : 0) : Math.round(D.locks[p === 1 && locked ? 0 : 1] * D.hp);
  if (c.fresh || lo === 0 || e.hp - dmg >= lo) return dmg; const q = Math.max(0, e.hp - lo);
  if (locked && q < dmg) { c.cracks++; S.emit('lock', { id: e.kid, at: lockAt(c, D), cracks: c.cracks }); if (c.cracks >= D.cracks) { c.must = true; if (e.state === 'attack' && e.atk !== null && e.atk.charge !== true && e.phase === 'windup') S._cancelAttack(e, 0.05); e.cd = Math.min(e.cd, 0.05); } }
  return q;
}
const lockAt = (c, D) => (c.part === 1 ? D.locks[0] : c.part === 2 ? D.locks[1] : D.kneelAt);

// ───────── what meets his blows ─────────
function onGuard(S, e, atk, who, r) {
  if (atk.charge !== true) return false;
  if (who === 'ally') { openClasp(S, e, TUNE.bran.meet.open, 'bran'); return true; }
  if (S.kit.guard === 'shield') { meetCharge(S, e, atk, who, r); if (e.stagger > 0) openClasp(S, e, TUNE.bran.meet.open, 'bran'); return true; }   // (Bran played: the shove; when he is thrown back, tick() opens the clasp)
  if (r === 'parry') { openClasp(S, e, e.def.parryOpen, 'hero'); return true; }
  return false;
}
function onHurt(S, e, atk) {
  if (atk.chain !== true) return; const h = S.hero, q = e.r + h.r + 40; if (h.dead) return;   // hauled in before a cut
  h.pullT = 0.24; h.pullX = e.x + e.dirX * q; h.pullZ = e.z + e.dirZ * q; S.cap.follow = 'cut'; S.emit('pull', e, 'chain', h);
}
function onHaul(S, e) { const c = S.cap; c.answered = true; c.follow = ''; c.knee = e.def.kneeT; e.hauled = c.knee; S.staggerEnemy(e, c.knee, true); }
/** he has run into something. Bran: that is the shield. Inside the hall: a pillar or the anvil (not when he has struck the hunter on the way: that blow was his). The wall of the hall only stops him */
function onWall(S, e, what) {
  const c = S.cap, m = e.def.inner; if (what === '_ally') { const q = S.ally; if (q && q.on && !q.taken) { q.taken = true; q.takenT = 0; openClasp(S, e, TUNE.bran.meet.open, 'bran'); S.emit('ally', q, 'great', e); S.emit('shake', 9); return; } }
  else if (!e.hitDone && e.x > c.x0 + m && e.x < c.x1 - m && e.z > c.z0 + m && e.z < c.z1 - m) { S.hooks.spark?.(e.x + e.dirX * 40, e.y + 60, e.z + e.dirZ * 40, 'slam'); S.emit('shake', 10); openClasp(S, e, e.def.wallOpen, 'wall'); return; }
  e.hitDone = true; e.stateT = Math.max(e.stateT, e.atk.windup + e.atk.strike);
}
function onFall(S) { const c = S.cap; c.rings[0].on = c.rings[1].on = false; for (let i = 0; i < 4; i++) c.fires[i].on = false; if (c.rim.state !== 0) { c.rim.state = 0; S.emit('rim', { id: c.e.kid, state: 0 }); } S.callFree = false; }

// ───────── his clock (Sim._enemy, before everything) ─────────
function tick(S, e, dt) {
  const c = S.cap, D = e.def, h = S.hero; if (c === undefined || c.e !== e) return false;
  if (!e.active || e.state === 'dead' || e.dead) { if (e.state === 'dead' && (c.rim.state !== 0 || S.callFree === true)) onFall(S); e.glow = Math.max(0, e.glow - dt); e.glowT = Math.max(0, e.glowT - dt); return false; }
  if (c.fresh) adopt(S, e, c); if (h.dead) return false; c.last = e.hp;
  if (e.kneel > 0 || (c.part === 3 && c.met >= 3 && e.hp <= D.kneelAt * D.hp + 0.5)) {   // THE KNEEL: he does not rise again; only the long ring sends him
    if (!(e.kneel > 0)) {
      e.stagger = 0; e.stun = 0; c.open = 0; onFall(S); const dx = e.x - c.ax, dz = e.z - c.az;   // behind his anvil nobody would see his face: he reels out from behind it first (0.9 s at the most), then his knee goes down
      if (c.aside < 0.9 && Math.abs(dx) < ASIDE && dz > -30 && dz < 250) { if (e.state === 'attack') S._cancelAttack(e, 1); c.aside += dt; e.state = 'stagger'; S.ex = (dx < 0 ? -1 : 1) * 230 * dt; S.ez = 0; S._emq(e); S.setAnim(e, 'stagger', dt); return true; }
    } e.glow += ((c.broken ? 0.35 : 0.1) - e.glow) * Math.min(1, 2 * dt); e.glowT += ((c.broken ? 0.4 : 0) - e.glowT) * Math.min(1, 4 * dt); return kneels(S, e, dt, D);
  }
  if (S.hold !== true) clocks(S, e, dt, c, D, h); else if (c.open > 0) e.stagger = Math.max(e.stagger, c.open);
  const a = e.atk, op = c.open > 0 || c.broken, g = op ? 1 : c.knee > 0 || (a !== null && a.id === 'chop' && e.phase === 'recover') ? 0.8 : a !== null && e.phase === 'windup' ? 0.35 + 0.4 * e.tele : 0.18;
  e.glow += (g - e.glow) * Math.min(1, 9 * dt); const w = !op ? 0 : c.broken ? 0.55 : c.open > c.openMax - 0.45 ? 1 : c.open < 0.7 ? 0.2 + 0.2 * Math.sin(c.open * 40) : 0.55;   // the fire leaps out of his collar, then burns lower (his head is seen), and flickers before it shuts
  e.glowT += (w - e.glowT) * Math.min(1, (op ? 16 : 9) * dt); return false;
}
/** the great blow of Bran has reached him (bran.js: the light of the seven shields, then the hammer) */
function onOath(S, e) { const c = S.cap, a = e.atk; if (c === undefined || c.part !== 3 || c.met >= 3 || c.open > 0 || !(c.met === 2 || (a !== null && a.charge === true))) return; if (e.state === 'attack') S._cancelAttack(e, 1); openClasp(S, e, TUNE.bran.meet.open, 'bran'); }
function clocks(S, e, dt, c, D, h) {
  if (c.part === 3 && !c.mine && S.kit.id === 'bran') { c.mine = true; S.bran.rays = Math.max(S.bran.rays, RAYS); }
  if (S.meet === e) c.shoved = true; else if (c.shoved) { c.shoved = false; if (e.state === 'stagger') { const x = e.kx, z = e.kz; openClasp(S, e, TUNE.bran.meet.open, 'bran'); e.kx = x; e.kz = z; } }   // (he reels as far as the shield threw him: staggerEnemy would stop him)
  if (c.open > 0) { c.open -= dt; if (e.stagger < c.open) { e.stagger = c.open; e.state = 'stagger'; } if (c.open <= 0) shut(S, e, c); }
  if (c.knee > 0) { c.knee -= dt; e.hauled = Math.max(0, c.knee); }
  const A = S.ally; if (A !== undefined && A.on && A.mark !== null && A.state === 'stand') {   // on his sun he turns the shield to the captain, whoever called him from where
    let x = e.x - A.x, z = e.z - A.z; const d = Math.sqrt(x * x + z * z) || 1; x /= d; z /= d; const k = A.dirX * x + A.dirZ * z, w = Math.min(1, 9 * dt); if (k < -0.9) { A.dirX = A.dirX - A.dirZ * w; A.dirZ = A.dirZ + A.dirX * w; } else { A.dirX += (x - A.dirX) * w; A.dirZ += (z - A.dirZ) * w; } const n = Math.sqrt(A.dirX * A.dirX + A.dirZ * A.dirZ) || 1; A.dirX /= n; A.dirZ /= n;
  }
  if (c.rowT > 0) { c.rowT -= dt; if (c.rowT <= 0) c.row = 0; } if (c.wall > 0) c.wall -= dt;
  if (c.pt > 0) { const k = Math.min(dt, c.pt); c.pt -= dt; S.ex = c.px * k; S.ez = c.pz * k; S._emq(e); }
  if (S.meet !== e) { if (c.part === 1 && c.opened && e.hp <= D.locks[0] * D.hp) on(S, e, c, 2); else if (c.part === 2 && c.opened && e.hp <= Math.round(D.locks[1] * D.hp) + 0.5) on(S, e, c, 3); }   // (not while he leans on the shield of the hunter)
  rings(S, e, dt, c, h); fires(S, e, dt, c, h); rim(S, e, dt, c, h);
}
function hurt(S, e, row) { const q = S._src, a = atkOf(row); q.e = e; q.atk = a; q.shot = null; return S._hurt(a.dmg, q); }
function rings(S, e, dt, c, h) {
  for (let i = 0; i < 2; i++) {
    const q = c.rings[i]; if (!q.on) continue; q.r += RING.v * dt; if (q.r >= RING.r1) { q.on = false; continue; }
    const dx = h.x - c.ax, dz = h.z - c.az, d = Math.sqrt(dx * dx + dz * dz) || 1; if (q.hit || Math.abs(d - q.r) > RING.half + h.r * 0.5 || h.y > q.y + RING.up || h.y < q.y - 60) continue;
    S._hx = dx / d; S._hz = dz / d; if (hurt(S, e, ANVIL)) q.hit = true;
  }
}
function fires(S, e, dt, c, h) {
  for (let i = 0; i < 4; i++) {
    const q = c.fires[i]; if (!q.on) continue; q.t += dt; if (q.t >= q.life) { q.on = false; continue; } if (q.hit || q.t < 0.12 || h.y > q.y + 30 || h.y < q.y - 60) continue;
    const dx = h.x - q.x, dz = h.z - q.z, f = dx * q.dx + dz * q.dz, l = dz * q.dx - dx * q.dz; if (f < 0 || f > q.len || Math.abs(l) > q.half + h.r * 0.3) continue;
    const s = l < 0 ? -1 : 1; S._hx = -q.dz * s; S._hz = q.dx * s; if (hurt(S, e, BURN)) q.hit = true;
  }
}
function rim(S, e, dt, c, h) {
  const R = c.rim; if (c.part < 2) return;
  if (R.state === 0) { c.rimT -= dt; if (c.rimT <= RIM_WARN) { R.state = 1; R.t = 0; S.emit('rim', { id: e.kid, state: 1 }); } return; }
  R.t += dt; if (R.state === 1) { if (R.t >= RIM_WARN) { R.state = 2; R.t = 0; c.rimT = 0; S.emit('rim', { id: e.kid, state: 2 }); } return; }
  if (c.rimT > 0) { c.rimT -= dt; return; } if (S.meet === e || h.act === 'heave') return; if (h.y > e.gy + 40 || h.act === 'hook') return;
  const l = h.x - c.x0, r = c.x1 - h.x, n = h.z - c.z0, s = c.z1 - h.z, m = Math.min(l, r, n, s); if (m >= RIM_W || m < -30) return;
  S._hx = m === l ? 1 : m === r ? -1 : 0; S._hz = m === l || m === r ? 0 : m === n ? 1 : -1; if (hurt(S, e, RIM)) c.rimT = 1;
}

// ───────── his mind ─────────
function begin(S, e, c, id) {
  const a = ROWS[c.part][id]; if (a === undefined) return; if (id === c.first) c.first = ''; if (id === 'charge') { c.since = 0; c.must = false; c.cracks = 0; } else c.since++;
  c.count++; c.was = c.cur; c.cur = id; c.laid = 0; c.answered = false; c.walkT = 0; c.backT = 0; c.goT = 0; c.homeT = 0; if (id === 'cut') c.follow = ''; e.lastAtk = id; S.startAttack(e, a);
}
/** the sun of the hall he stands by, or a cell: only then the first charge comes */
function ready(S, h) { if (h.reso >= 1) return true; const M = S.sunMarks; if (M) for (let i = 0; i < M.length; i++) { const m = M[i]; if (m.off) continue; const dx = m.x - h.x, dz = m.z - h.z; if (dx * dx + dz * dz < 52900) return true; } return false; }
function due(S, c, h) { if (c.must || c.first === 'charge') return true; if (c.part === 1) return c.since === c.count ? c.count >= 5 || (c.count >= 3 && ready(S, h)) : c.since >= 4; return c.part === 2 ? c.since >= 3 : c.since >= (c.missed > 0 ? 1 : c.met === 2 && S.kit.id === 'bran' && S.bran.rays < TUNE.bran.rays ? 5 : 4); }   // (III: four blows between two charges; it was two and the last quarter was over in half a minute - BALANCE, round 5)
/** Bran stands in the lane, before or close behind the hunter: whoever of the two the charge reaches first, it is the shield it runs into (ally.js alone covers nobody who stands nearer to the foe than he does) */
function covered(S, e, a) {
  const A = S.ally; if (A === undefined || !A.on || A.state !== 'stand' || A.taken) return false;
  const dx = A.x - e.x, dz = A.z - e.z, f = dx * e.dirX + dz * e.dirZ, l = dz * e.dirX - dx * e.dirZ; if (f < -30 || f > 210 || l > 85 || l < -85 || Math.abs(A.y - e.y) > 90) return false;
  if (f > e.r + A.r + 28) { const h = S.hero, hx = h.x - e.x, hz = h.z - e.z, g = hx * e.dirX + hz * e.dirZ; if (h.dead || g < -20 || g > a.box.f1 + h.r + 16 || Math.abs(hz * e.dirX - hx * e.dirZ) > a.box.side + h.r) return false; }   // (a tick ahead of the blow)
  e.hitDone = true; A.taken = true; A.takenT = 0; A.jolt = 1; const d = Math.sqrt(dx * dx + dz * dz) || 1; A.joltX = dx / d; A.joltZ = dz / d; A.hits++; if (A.mark === null) { A.dirX = -dx / d; A.dirZ = -dz / d; }
  S.hooks.spark?.(A.x - (dx / d) * 26, A.y + 62, A.z - (dz / d) * 26, 'guard'); openClasp(S, e, TUNE.bran.meet.open, 'bran'); S.emit('ally', A, 'great', e); S.emit('shake', 9); S.stop = Math.max(S.stop, 0.07); return true;
}
/** so many charges missed in a row (part I 4, II 3, III 2): Bran comes into the next by himself. Nobody is held in a part for ever, and who does not find the answer sees it (MEND, 24 Dec: before, only in III; a beginner won 28 of 100 single tries on 보통, now 41, the usual hand 92 as before) */
const D3 = Object.freeze({ help: Object.freeze([9, 4, 3, 2]), helpAt: 0.5 });
function comes(S) { const C = S.chooser, A = S.ally; if (C === undefined || C.n === 0 || !C.list.includes('bran') || C.due > 0 || S.kit.id !== 'kael' || (A.on && A.state === 'stand' && !A.taken)) return; C.mark = null; C.knight = null; C.due = 0.13; C.sure = true; }
function strike(S, e, dt, c) {
  const a = e.atk, t0 = e.stateT;
  if (a.rings === true) { e.hitDone = true; while (c.laid < 2 && t0 >= a.windup + c.laid * a.strike) { const q = c.rings[c.laid]; q.on = true; q.r = RING.r0; q.y = e.gy; q.hit = false; c.laid++; S.emit('ring', { id: e.kid, n: c.laid }); S.emit('shake', 9); S.hooks.spark?.(c.ax, e.gy + 60, c.az, 'slam'); } }
  else if (a.burn !== undefined && c.laid === 0 && t0 >= a.windup + a.strike * 0.12) {
    c.laid = 1; let q = c.fires[0]; for (let i = 0; i < 4; i++) if (!c.fires[i].on) { q = c.fires[i]; break; } q.on = true; q.x = e.x + e.dirX * 40; q.z = e.z + e.dirZ * 40; q.dx = e.dirX; q.dz = e.dirZ; q.len = a.burn.len - 40; q.y = e.gy; q.t = 0; q.life = a.burn.life; q.hit = e.hitDone; S.emit('burn', { id: e.kid, x: q.x, z: q.z, dx: q.dx, dz: q.dz, len: q.len, life: q.life });
  }
  if (a.charge === true && c.missed >= D3.help[c.part] && t0 < D3.helpAt && t0 + dt >= D3.helpAt) comes(S);
  if (a.charge === true && t0 + dt >= a.windup && t0 < a.windup + a.strike && !e.hitDone && covered(S, e, a)) return;
  S.runAttack(e, dt);
  if (e.state !== 'attack' && a.charge === true && !c.answered) { c.missed++; c.answered = true; if (S.kit.id === 'bran') { if (c.missed >= 2) S.emit('braced', { id: e.kid }); } else if (c.missed === 2 && !c.hint) { c.hint = true; S.emit('sunHint', { id: 'arena_n' }); } }   // nobody met it
}
/** out of the hem of the hall: it burns. In a corner a pillar stands before him: there he goes along the wall first, on the side where the hunter is. -> true: he is on his way */
function home(S, e, dt, c, D, dx, dz) {
  const m = D.hem, x = e.x < c.x0 + m ? 1 : e.x > c.x1 - m ? -1 : 0, z = e.z < c.z0 + m ? 1 : e.z > c.z1 - m ? -1 : 0; let wx = x, wz = z;
  const X = Math.min(e.x - c.x0, c.x1 - e.x), Z = Math.min(e.z - c.z0, c.z1 - e.z);
  if (X < 242 && Z < 242 && (x !== 0 || z !== 0)) { const sx = e.x - c.x0 < c.x1 - e.x ? 1 : -1, sz = e.z - c.z0 < c.z1 - e.z ? 1 : -1; if (c.homeT === 0) c.homeX = dx * sx > dz * sz; if (c.homeX) { wx = Z > 92 ? 0 : sx; wz = Z > 92 ? -sz : 0; } else { wz = X > 92 ? 0 : sz; wx = X > 92 ? -sx : 0; } }
  if (wx === 0 && wz === 0) { c.homeT = 0; return false; } if (c.homeT > 6) return false; c.homeT += dt; const q = wx !== 0 && wz !== 0 ? 0.7071 : 1; S.faceHero(e, dt);
  if (S.steer(e, wx * q, wz * q, D.speed * 1.7, dt, true) > 0.2) { S.setAnim(e, 'walk', dt); return true; } return false;
}
function ai(S, e, dt, D) {
  const c = S.cap, h = S.hero; if (e.state === 'attack') return strike(S, e, dt, c);
  const dx = h.x - e.x, dz = h.z - e.z, d = Math.sqrt(dx * dx + dz * dz);
  if (S.hold === true) { S.faceHero(e, dt); S.setAnim(e, 'idle', dt); return; }
  if (c.follow !== '') { if (c.part === 1) c.follow = ''; else { S.faceHero(e, dt); S.setAnim(e, 'idle', dt); c.goT += dt; if (h.pullT > 0 && c.goT < 0.5) return; c.goT = 0; const q = c.follow; c.follow = ''; return begin(S, e, c, q); } }   // the chain has brought him: the blade
  if (c.first === 'anvil') {   // he goes back to his anvil, brisk
    const x = c.ax, z = c.az + D.atAnvil, ex = x - e.x, ez = z - e.z, q = Math.sqrt(ex * ex + ez * ez); c.goT += dt;
    if (q > 14 && c.goT < 9) { S.steer(e, ex / q, ez / q, D.speed * 2.1, dt, false); S.turnTo(e, ex, ez, D.turn, dt); S.setAnim(e, 'walk', dt); return; }
    if (q > 90) c.first = ''; else { S.turnTo(e, c.ax - e.x, c.az - e.z, 6, dt); S.setAnim(e, 'idle', dt); if (e.cd > 0 || (c.ax - e.x) * e.dirX + (c.az - e.z) * e.dirZ < 60) return; return begin(S, e, c, 'anvil'); }
  }
  c.walkT += dt; if (S.shut(e, dt)) return; if (home(S, e, dt, c, D, dx, dz)) return;   // out of the hem of the hall first (it burns, and a pillar's corner holds him there)
  const go = due(S, c, h);
  if (go && d < D.runUp && c.backT < 1.3) { c.backT += dt; if (e.x > c.x0 + D.hem && e.x < c.x1 - D.hem && e.z > c.z0 + D.hem && e.z < c.z1 - D.hem && S.steerHero(e, -1, 0, 1.9, dt, true) > 0.4) { S.faceHero(e, dt); S.setAnim(e, 'walk', dt); return; } c.backT = 9; }   // he steps back: a charge wants its way
  S.faceHero(e, dt);
  if (e.cd <= 0 && Math.abs(h.y - e.y) < 90) {
    const R = ROWS[c.part]; let id = ''; if (go) id = 'charge';
    else if (d < 112 && c.cur !== 'shoulder' && (c.cur === 'cut' || rnd(0, 1) < 0.35)) id = 'shoulder';
    else if (d < 172) id = R.chop !== undefined && (c.cur === 'cut' || rnd(0, 1) < 0.4) && c.cur !== 'chop' ? 'chop' : 'cut';
    else if (R.chain !== undefined && d > 170 && d < 440 && c.cur !== 'chain' && c.was !== 'chain' && !e.walled) id = 'chain';
    else if (R.chop !== undefined && d < 400 && c.walkT > 1.3 && c.cur !== 'chop') id = 'chop';
    else if (d > 380 && c.walkT > 4.5 && (c.part !== 1 || c.n > 0 || ready(S, h))) id = 'charge';
    if (id !== '') { if ((dx * e.dirX + dz * e.dirZ) / (d || 1) > (id === 'cut' ? 0.7 : 0.985)) return begin(S, e, c, id); S.setAnim(e, 'idle', dt); return; }
  }
  if (d > D.standoff) { S.steerHero(e, 1, 0, 1, dt, false); S.setAnim(e, 'walk', dt); } else S.setAnim(e, 'idle', dt);
}
/** what the bar at the top reads of him (Sim.bossState fills one object anew) */
function bar(S, e, o) {
  const c = S.cap; if (o.lock === undefined) { o.part = 1; o.clasp = 0.5; o.rays = 0; o.lock = { at: 0.5, cracks: 0 }; } if (c === undefined || c.e !== e) return;
  o.part = c.part; o.clasp = c.broken ? 1 : c.open > 0 ? c.open / c.openMax : 0; o.rays = S.kit.id === 'bran' && S.bran ? Math.floor(S.bran.rays) : 0; o.lock.at = (c.part === 3 ? c.met < 3 : !c.opened) ? lockAt(c, e.def) : 0; o.lock.cracks = c.cracks;
}

registerKind('gareth', { name: '가레스', model: 'gareth', weapon: 'w_great_axe', height: 2.4, material: 'armor', boss: true, hp: 3800, r: 26, speed: 74, stride: 88, turn: 3.4, weight: 1, stun: 0, poise: true, standoff: 100, steps: true, dieT: 2.4, attacks: Object.values(P2), meetGap: 62, openT: 4, hover: 0,
  shut: 0.45, open: 1.65, stuck: 1, back3: 14, locks: Object.freeze([0.6, 0.25]), cracks: 6, wallOpen: 2.6, parryOpen: 2.2, kneeT: 1.8, wallT: 2.4, inner: 115, hem: 140, atAnvil: 112, runUp: 230, breath: 0.75, keep: 0.67, keepRed: 0.5, kneelAt: 0.04, kneelWait: 12, rises: false, sway: Object.freeze([0.95, 1.55]), trails: true, arena: Object.freeze([-600, 600, -680, 380]),
  top, tick, armor, floor, onGuard, onOath, onHurt, onHaul, onWall, onFall, bar,
  clips: { idle: 'idle_combat', walk: 'brute_walk', hurt: 'block_hit', stagger: 'stagger', death: 'relieved', kneel: 'relieve', hauled: 'relieve', meet: 'press' } }, ai);
