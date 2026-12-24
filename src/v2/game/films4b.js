// v2g films of chapter 5, second half (PIECE 4, STAGE; docs/v2/PIECE4.md 8.4, 9 `shots`, rows 51 to 93). Same form as films4.js; films.js takes FILMS4B in, films2.js PAGES4B.
// The heights of the forge: the hall of the anvil 0, the rail 450. Everything looks north. Nothing the story needs may live in here: a film whose people are missing falls back to its places and never throws.
import { ThreeLine, MOUTH, emptyHand } from './threeline.js';
import { helmOf, turned, lay } from './helm4.js';
import { relief, shieldRight, both, PAGES4 } from './films4.js';
import { E } from '../fx/engine.js';
import { groundAt } from '../b/world.js';
import { SPR } from '../fx/sprites.js';
import { pose2clip } from '../char3d/clips2.js';

const snd = (d, n, v) => { try { d.host.api.sound(n, v); } catch { /* no audio */ } }, shake = (d, k) => d.sc.fx?.feel.addTrauma(k);
/** a person who is here, or null */
const man = (d, id) => { const p = d.sc.people.byId(id); return p && p.on ? p : null; };
/** he stands there now, looking at (fx, fz), whatever he did before */
const stand = (d, p, x, z, fx, fz) => { if (!p) return; d.host._place(p, x, z); p.put = true; const l = Math.hypot(fx - x, fz - z) || 1; p.a3.dx = p.hx = (fx - x) / l; p.a3.dz = p.hz = (fz - z) / l; p.face = null; };

// ───────── the three in one line: hunter, smith, furnace (threeline.js) ─────────
const EH = [1345, 2025], ES = [1428, 2008];   // where the pot is shown: the hunter before the hearth, the smith before him
const LH = [1398, 2222], LS = [1446, 2332];
const HOLD = [[1312, 96, 2186], [1317, 96, 2190], [1417, 72, 2276], [1420, 72, 2278]];
/** the picture is given back: whip and chain are gone (stagecam.js calls it when it lets go of the people) */
const unline = (d) => { d.stays = false; d.line3?.off(); };
/** the fire-pot at hand for this body; then (a3) => … when it is there */
const potFor = (d, a3, then) => { if (!a3) return; if (a3.potG) { then?.(a3); return; } const w = d.sc.W; try { d.sc.cast.pot(a3).then(() => { if (d.sc.W === w) then?.(a3); }).catch(() => {}); } catch { /* no pot */ } };

// ───────── the captain (tonight) ─────────
const CG = [1500, 2330], CB = [1463, 2307], FL = [1534, 2306];   // his place before the furnace, whoever stands before him, the helm on the floor
const ASH = E({ sprite: SPR.FLAKE, add: 0, n: 3, shape: 3, rad: 80, h: [90, 170], speed: [4, 16], drag: 0.6, grav: 34, life: [1.8, 2.8], size: [3, 6], spin: [-3, 3], c0: [0.8, 0.74, 0.7, 0.95], c1: [0.24, 0.22, 0.22, 0], min: 1 });
const FLY = E({ sprite: SPR.EMBER, n: 9, shape: 3, rad: 14, h: [0, 34], speed: [60, 190], drag: 1.6, grav: 260, life: [0.6, 1.5], size: [3, 6.5], c0: [3.4, 1.5, 0.35, 1], c1: [1.6, 0.25, 0.04, 0], min: 4 });   // what the chain leaves in the air
/** Gareth, whatever state he is in, or null */
const captain = (d) => { const e = d.boss(); return e && e.kid === 'gareth' && e._a3 ? e : null; };
/** he is there now, looking at (fx, fz) */
const setCap = (e, x, z, fx, fz) => { const l = Math.hypot(fx - x, fz - z) || 1; e.x = e._px = x; e.z = e._pz = z; e.dirX = e._a3.dx = (fx - x) / l; e.dirZ = e._a3.dz = (fz - z) / l; };
/** Bran stands there now: he who is played, the one who was called or the one who waits. -> his actor or null */
const setBran = (d, x, z, fx, fz) => {
  const sc = d.sc; if (sc.heroId === 'bran') { d.mark(x, z, fx, fz); return sc.heroA; } const p = sc.people.byId('bran'); if (!p) return null;
  const h = sc.sim.hero; if (sc.ally && sc.ally.st !== '') sc.ally._end(); sc.people.standAt(p, x, h.y, z, fx - x, fz - z); p.face = { x: fx, z: fz }; p.put = true; return p.a3;
};
/** somebody who would stand behind the picture is not there until the talk lets go */
const away = (d, id) => { const p = d.sc.people.byId(id); if (!p) return; const x = p.x; p.x += 3000; d.undo = () => { p.x = x; }; };
const branDo = (d, clip) => (d.sc.heroId === 'bran' ? { hero: clip } : { act: { bran: clip } });
const sm = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const still = (t) => 4.55 + 0.08 * Math.sin(t * Math.PI / 2);   // his bare face, lifted, breathing

export const FILMS4B = {
  // the furnace opens white; a burning chain has the smith's waist; three in one line, sliding. The last picture stays through the hold (dir.stays)
  chain_takes: (d) => {
    const p = man(d, 'hadwin1'); if (!p) return [[3, [1330, 150, 2060], [1340, 140, 2110], [1500, 80, 2560], [1500, 80, 2560]]];
    const T = d.line3 ??= new ThreeLine(d.sc), line = { hero: 'hauled_line', act: { hadwin1: 'push' }, per: (q, u, dt) => { T.slide(5 * dt); T.tick(dt); } };
    d.mark(LH[0], LH[1], LS[0], LS[1]); stand(d, p, LS[0], LS[1], LH[0], LH[1]); potFor(d, d.sc.heroA);
    return [
      [2, [1412, 128, 2284], [1420, 118, 2300], [1500, 92, 2580], [1500, 82, 2580], { ...line, on: () => { d.stays = true; T.on(p); d.undo = unline; shake(d, 0.4); } }],
      [2.6, [1200, 150, 2230], [1216, 144, 2244], [1450, 70, 2350], [1452, 70, 2352], line],
      [2.6, ...HOLD, line],
    ];
  },
  // no sound: the lid of the old pot opens, the coals are alive, his thumb on the worn stamp; behind him the same pot, new. The smith looks down, looks up and laughs
  ember_shown: (d) => {
    const p = man(d, 'hadwin1'), a = d.sc.heroA; d.mark(1380, 2022, 1371, 1950); stand(d, p, ES[0], ES[1], EH[0], EH[1]);
    const lid = (k) => { if (a && a.potG) a.lid = k; }, act = p ? { hadwin1: 'laugh' } : undefined, T = p ? (d.line3 ??= new ThreeLine(d.sc)) : null;   // the burning chain still has his waist; the whip is not in the picture
    return [
      [3.2, [1388, 102, 1940], [1384, 100, 1950], [1357, 62, 2050], [1357, 63, 2050], { near: 14, on: () => { let up = true; if (T) { d.stays = true; T.on(p); } const whip = emptyHand(d.sc); d.undo = () => { up = false; if (a) a.pot(''); whip(); unline(d); }; potFor(d, a, () => { if (up) { a.pot('stamp'); a.lid = 0; } }); }, per: (q, u) => lid((u - 0.2) / 0.35) }],
      [4.4, [1336, 104, 1905], [1340, 102, 1914], [1400, 84, 2012], [1400, 85, 2012], { act, on: () => d.mark(EH[0], EH[1], ES[0], ES[1]), per: (q, u) => { lid(1); if (T) T.heat = 1 + 1.2 * u; } }],
    ];
  },
};

Object.assign(FILMS4B, {
  // two hands lift the horned helm; a tired old man looks up at the boy he sent away. The helm leaves his head at 1.35 s and lies on the floor from then on
  bare_face: (d) => {
    const e = captain(d); if (!e) return [[3, [1580, 120, 2150], [1570, 116, 2170], [1500, 70, 2330], [1500, 72, 2330]]];
    setCap(e, CG[0], CG[1], CB[0], CB[1]); const b = setBran(d, CB[0], CB[1], CG[0], CG[1]), hm = helmOf(d.sc, e), K = { t: 0 }; if (d.sc.heroId !== 'bran') d.mark(1592, 2372, CG[0], CG[1]);
    const run = (q, u, dt) => { K.t += dt; if (hm && b && K.t > 1.35 && K.t < 3.2 && hm.a3.helm) hm.off(b); if (e.kneelT > 3) e.kneelT = 3; }, down = () => { K.t = Math.max(K.t, 3.2); hm?.lay(FL[0], e.y, FL[1]); e.kneelT = -90; };   // (left alone for 12 s he bows deeper, motion.js: not while they talk)
    const G = [
      [3.2, [1560, 98, 2208], [1553, 97, 2214], [1484, 68, 2320], [1484, 68, 2320], { ...branDo(d, 'lift_helm'), on: () => { setBran(d, CB[0], CB[1], CG[0], CG[1]); turned(e._a3, 'bare_face', (t) => (K.t < 4.5 ? K.t : still(t)), () => 1.15 * sm((K.t - 0.3) / 1) - 0.5 * sm((K.t - 1.9) / 1) + 0.6 * sm((K.t - 3.3) / 1.3)); }, per: run }],
      [4.2, [1494, 74, 2212], [1495, 74, 2220], [1488, 72, 2324], [1488, 74, 2324], { ...branDo(d, 'idle'), near: 30, on: () => setBran(d, 1436, 2292, CG[0], CG[1]), per: run }],
    ]; G.fin = down; return G;
  },
  // the hammer hangs in the air and does not fall: in the door stands the half sun of the Order
  last_stroke: (d) => {
    const e = captain(d), door = [2052, 2000]; if (!e) return [[3, [1700, 120, 1900], [1740, 116, 1920], [2090, 80, 2000], [2090, 80, 2000]]];
    const a = e._a3; setCap(e, 1500, 2169, 1500, 2060); setBran(d, door[0], door[1], 1500, 2060); if (d.sc.heroId !== 'bran') d.mark(2110, 1962, 1500, 2060);
    const hang = { on: () => d.shows('gareth', 'cap_anvil'), per: () => { const A = a.anim; if (A.cur?.name === 'cap_anvil' && A.t > 0.8) A.t = 0.8 + 0.012 * Math.sin(d.filmA * 9); } };
    const G = [
      [2.6, [1478, 148, 1962], [1482, 146, 1972], [1500, 114, 2169], [1500, 118, 2169], { ...hang, on: () => { away(d, 'rook'); d.shows('gareth', 'cap_anvil'); setBran(d, door[0], door[1], 1500, 2060); } }],
      [2.2, [1240, 150, 1996], [1252, 147, 1999], [1640, 92, 2110], [1644, 91, 2108], hang],   // (from the south-west: seen from the north the great anvil had no back)
      [2.6, [1892, 106, 1996], [1902, 104, 1998], [2060, 70, 1990], [2060, 72, 1990], { ...hang, ...branDo(d, 'shield_plant') }],
    ];
    G.fin = () => { setCap(e, 1500, 2169, 2110, 1962); a.anim.play('idle_combat', { fade: 0, restart: true }); a.anim.update(0.4); }; return G;   // (he has turned to the door before he speaks: his first words were said with his back to them, in the middle of the blow that had not fallen)
  },
  // the axe comes down on the hunter; a shield is there
  shield_under: (d) => {
    const e = captain(d); if (!e || d.sc.heroId === 'bran') return []; const A = e._a3.anim, C = [1440, 2323], B = [1540, 2330], H = [1606, 2344], K = { t: 0, hit: false };
    const chop = (q, u, dt) => { K.t += dt; if (A.cur?.name === 'cap_chop') A.t = K.t < 1.3 ? Math.min(0.88, 0.45 + K.t * 0.5) : Math.min(1.064, 0.88 + (K.t - 1.3) * 1.3) + (K.t > 1.5 ? 0.0012 * Math.sin(K.t * 40) : 0);
      if (!K.hit && K.t > 1.44) { K.hit = true; shake(d, 1); for (let i = 0; i < 8; i++) d.sc.fx?.particles.emit(FLY, B[0] - 27, 70 + i * 2, B[1] - 6, i & 1 ? -0.5 : -0.9, 0.12, -0.6, 1.5, 0); } };
    setCap(e, C[0], C[1], H[0], H[1]); d.mark(H[0], H[1], C[0], C[1]);
    const G = [
      [1.3, [1652, 58, 2268], [1650, 58, 2268], [1430, 118, 2322], [1430, 120, 2322], { near: 20, act: { bran: 'shield_plant' }, on: () => { d.shows('gareth', 'cap_chop'); setBran(d, B[0] + 270, B[1] - 130, C[0] + 270, C[1] - 130); }, per: chop }],   // (behind the camera, Bran is down behind his planted shield before the next picture finds him)
      [2.6, [1540, 44, 2110], [1540, 46, 2116], [1518, 92, 2330], [1518, 92, 2330], { act: { bran: 'shield_plant' }, hero: 'idle_combat', near: 20, on: () => setBran(d, B[0], B[1], C[0], C[1]), per: chop }],
    ]; G.fin = () => { const b = at(d, 'bran'); if (!b || Math.hypot(b.x - B[0], b.z - B[1]) > 20) setBran(d, B[0], B[1], C[0], C[1]); }; return G;   // (tapped away in its first picture: he speaks his word from where he belongs, not from behind the camera)
  },
  // the great bell of light takes shape over him and tolls three times before anybody says a word (3.4 s of the effect clock: fx/presets.js KNELL_LEN). Seen from afar: from a talk's
  // picture, two steps before him, its light was a white wall over his last words
  captain_bell: (d) => {
    const e = captain(d), P = [[1180, 50, 1800], [1206, 54, 1843], [1500, 166, 2330], [1500, 170, 2330]]; if (!e) return [[3.9, ...P]];
    if (d.sc.heroId !== 'bran') d.mark(1592, 2372, CG[0], CG[1]); return [[3.9, ...P, { on: () => setBran(d, CB[0] - 14, CB[1] - 10, CG[0], CG[1]) }]];
  },
  // the glow goes out of him from the feet up to the open clasp; ash falls; the helm rocks and is still
  captain_rests: (d) => {
    const e = captain(d); if (!e) return [[3, [1580, 120, 2150], [1570, 116, 2170], [1500, 60, 2330], [1500, 60, 2330]]];
    const a = e._a3, hm = helmOf(d.sc, e), F = d.sc.fx?.particles; let w = 0; if (d.held.e === null) d.hold(e); setCap(e, CG[0], CG[1], CB[0], CB[1]); d.held.x = CG[0]; d.held.z = CG[1]; d.held.dx = a.dx; d.held.dz = a.dz; setBran(d, CB[0] - 14, CB[1] - 10, CG[0], CG[1]); if (d.sc.heroId !== 'bran') d.mark(1592, 2372, CG[0], CG[1]);
    const heat = (k) => { e.glow = 0.55 * k; a.clasp = 0.25 + 0.75 * k; }, ash = (dt) => { if ((w -= dt) < 0) { w = 0.16; F?.emit(ASH, CG[0], e.y, CG[1], 0, 1, 0, 1, e.y); } }, K = { t: 0 };
    const G = [
      [2.6, [1572, 40, 2214], [1566, 84, 2210], [1500, 22, 2328], [1500, 92, 2328], { on: () => { setBran(d, CB[0] - 14, CB[1] - 10, CG[0], CG[1]); turned(a, 'bare_face', () => Math.max(1.6, 4.55 - K.t * 0.9), () => 1 - sm((K.t - 0.8) / 2.4)); try { d.sc.mg?.p4?.('relief', { id: e.id, x: e.x, y: e.y, z: e.z }); } catch { /* no embers */ } }, per: (q, u, dt) => { K.t += dt * 0.4; heat(1 - u * 0.75); ash(dt); } }],
      [2.2, [1560, 30, 2238], [1557, 31, 2242], [1532, 17, 2306], [1532, 17, 2306], { on: () => hm?.lay(FL[0], e.y, FL[1], true), per: (q, u, dt) => { K.t += dt; hm?.tick(dt); heat(0.25 - u * 0.2); ash(dt); } }],
      [2.2, [1590, 104, 2176], [1584, 102, 2186], [1484, 70, 2320], [1484, 70, 2320], { per: (q, u, dt) => { K.t += dt; heat(0); ash(dt); } }],
    ]; G.fin = () => { K.t = 4; if (hm && a.helm) hm.lay(FL[0], e.y, FL[1], false); }; return G;
  },
});

// ───────── the two halves of the oath, and the village again ─────────
const BELL = [1700, 2345], RIM = 200;   // the anchor bell of the forge: its place, the height of its lip
const ringAt = (d, r) => { try { d.sc.cx?.ringAt?.(BELL[0], RIM + 40, BELL[1], r); } catch { /* no effects */ } };
const OE = [1700, 2318], OH = [1820, 2196];   // Osvin at the rope, the hunter a step behind him
// Bran before Osvin's stone: one knee goes down, the shield leans beside him, his palm lies on the letters (1.88 m; made for his body when it is first asked for)
const SB = { x: 1834, z: 2313 }, SK0 = { root: [0, -0.03, 0], FL: [0.13, 0.157, 0.06], FR: [-0.14, 0.157, -0.05], toeL: 10, toeR: 14, L: [0.33, 0.96, 0.08], R: [-0.34, 0.96, 0.1], head: [14, 0, 0] };
const SK1 = { root: [0, -0.452, 0], spine: [10, 0, 0], spine1: [5, 0, 0], spine2: [6, -8, 0], neck: [10, 0, 0], head: [16, 0, 0], FL: [0.14, 0.157, 0.34], FR: [-0.13, 0.115, -0.42], kneeL: [0.12, 0.8, 1], kneeR: [-0.12, -0.5, 1], toeL: 6, toeR: -2, L: [0.13, 0.74, 0.34], aimL: [[-0.6, -0.2, 0.75], [0, -1, 0.1]], R: [-0.24, 0.62, 0.3] };
const SK2 = { ...SK1, R: [-0.07, 0.69, 0.62], aimR: [[0.12, 0.96, 0.2], [0.1, -0.2, 0.97]], poleR: [-0.9, -0.7, -0.2] };
const kneels = (a3) => {
  const C = a3?.asset.clips; if (!C || C.stone_palm) return; const rig = a3.rig, held = rig.hold ?? null, was = (rig.hold = null, rig.put()), at = (t, P, o = {}, stop = false) => ({ ...P, ...o, t, stop });
  try { for (const [n, s] of [['stone_palm', { dur: 2.6, hands: [0.5, 0.06], keys: [at(0, SK0), at(0.35, SK0, { root: [0, -0.1, -0.02], spine: [8, 0, 0] }), at(1, SK1, {}, true), at(1.35, SK1), at(1.95, SK2, {}, true), at(2.6, SK2, {}, true)] }], ['stone_rest', { dur: 4.6, loop: true, hands: [0.5, 0.06], keys: [at(0, SK2), at(2.2, SK2, { spine2: [4, -8, 0], head: [19, 0, 1] }), at(4.6, SK2)] }]]) { const c = pose2clip(rig, n, s); if (c) { c.own = false; c.sit = true; C[n] = c; } } } finally { rig.hold = held; rig.back(was); }
};
const pulls = (d) => { d.mark(OH[0], OH[1], OE[0], OE[1]); d.ring('osvin_forge', OE[0], OE[1], 0, 1, 'rope'); };
Object.assign(FILMS4B, {
  // the old man's hands on the rope, his face turned from us; the bell swings
  osvin_rings: (d) => {
    if (!man(d, 'osvin_forge')) return [[3, [1560, 120, 2060], [1566, 118, 2080], [1700, 190, 2345], [1700, 190, 2345]]];
    const G = [
      [2.6, [1622, 128, 2236], [1628, 126, 2242], [1698, 100, 2322], [1698, 104, 2322], { on: () => { pulls(d); snd(d, 'bell.toll', 0.8); } }],
      [2.6, [1560, 66, 2110], [1566, 64, 2122], [1704, 168, 2345], [1704, 172, 2345], { on: () => { shake(d, 0.15); ringAt(d, 700); } }],
      [2, [1766, 122, 2206], [1762, 121, 2214], [1702, 96, 2320], [1702, 96, 2320], { on: () => snd(d, 'bell.toll', 0.5) }],
    ]; G.fin = null; return G;
  },
  // the stone by the rope and its letters; then he goes down on one knee before it and lays his palm on them
  osvin_stone: (d) => {
    const P = [[1790, 76, 2210], [1796, 70, 2226], [1840, 40, 2340], [1840, 40, 2340]]; d.mark(1716, 2236, 1840, 2350); if (d.sc.heroId === 'bran' || !setBran(d, 1700, 2170, 1840, 2350)) return [[3, ...P]]; kneels(man(d, 'bran')?.a3);
    return [[1.7, ...P], [3.2, [1962, 88, 2216], [1956, 84, 2224], [1836, 60, 2318], [1836, 50, 2318], { act: { bran: 'stone_palm' }, on: () => setBran(d, SB.x, SB.z, SB.x, 2350) }]];
  },
  // Bran's hammer strikes the anchor bell three times; the red still fire wakes, turns gold and goes out in rings
  anchor_hammer: (d) => {
    const fire = d.sc.parts.get('still_red'), bell = d.sc.parts.get('anchor_rope'), K = { t: 0, n: 0 }, LIFT = 118, who = () => (d.sc.heroId === 'bran' ? null : man(d, 'bran')); let k = 0;
    const strike = () => { K.n++; snd(d, 'bell.toll', 0.75 + 0.1 * K.n); shake(d, 0.3); if (bell) d.sc.parts.strike('anchor_rope'); ringAt(d, 300 + 260 * K.n); };
    const per = (q, u, dt) => { K.t += dt; const p = who(), A = p?.a3.anim, T = 1.05, m = K.t % T; if (p && K.t < 3.2) { p.y = LIFT; if (A.cur?.name === 'atk1') { const D = A.cur.duration; A.t = Math.min(D - 0.02, (A.cur.strike?.[0] ?? D * 0.45) * (m < 0.55 ? m / 0.55 : 1) + (m > 0.55 ? (m - 0.55) * 0.3 : 0)); } } if (K.n < 3 && K.t > K.n * T + 0.55) strike(); if (fire) { k = K.t < 3.1 ? 0 : Math.min(1, (K.t - 3.1) / 2.4); if (fire.t < 1 || k < 1) fire.t = k; } };
    const G = [
      [3.1, [1624, 236, 2196], [1630, 234, 2204], [1690, 214, 2340], [1690, 214, 2340], { ...branDo(d, 'atk1'), on: () => { d.mark(1560, 2210, 1700, 2345); setBran(d, 1646, 2330, 1700, 2342); const p = who(); if (p) p.y = LIFT; }, per }],
      [2.3, [1560, 110, 2240], [1556, 108, 2262], [1500, 104, 2620], [1500, 110, 2620], { on: () => setBran(d, 1628, 2296, 1500, 2600), per }],
      [2.6, [1580, 150, 1960], [1580, 330, 1800], [1580, 120, 2420], [1580, 170, 2460], { on: () => { ringAt(d, 1600); shake(d, 0.25); }, per }],
    ]; G.fin = () => { const p = who(); if (p) { setBran(d, 1628, 2296, 1560, 2210); } K.n = 3; K.t = 9; if (fire && fire.t < 1) fire.t = 0.98; }; return G;
  },
  // the old hammer falls once on the old anvil; the grandson keeps his back to us; at the end the open fire-pot beside the hammer
  hammer_rings: (d) => {
    const p = man(d, 'hadwin'), AN = [2823, 279, 67]; if (!p) return [[3, [2760, 110, 90], [2766, 108, 100], [2823, 60, 279], [2823, 60, 279]]];
    const a = p.a3, C = d.sc.cast, gpu = (n) => C.props.get(n)?.gpu, K = { t: 0, hit: false }, W = [2790, 246]; try { C._prop('w_forge_hammer', 512, a.asset.id).catch(() => {}); C.pot(a).catch(() => {}); } catch { /* the hammer stays unseen */ }
    d.mark(2656, 168, AN[0], AN[1]);
    const per = (q, u, dt) => { K.t += dt; if (!K.hit && K.t > 1.15) { K.hit = true; snd(d, 'bell.toll', 0.5); shake(d, 0.25); try { d.sc.mg?.p4?.('blow', { x: AN[0], y: AN[2], z: AN[1] }); } catch { /* no sparks */ } } };
    return [
      [2.8, [2716, 104, 118], [2722, 102, 126], [2806, 74, 262], [2806, 74, 262], { act: { hadwin: 'axe_chop' }, on: () => { stand(d, p, W[0], W[1], AN[0], AN[1]); const g = gpu('w_forge_hammer'), old = a.weapon; if (g) a.weapon = g; d.undo = () => { a.weapon = old; lay(a, null); }; }, per }],
      [3.2, [2790, 108, 196], [2793, 105, 202], [2824, 72, 280], [2824, 72, 280], { on: () => { stand(d, p, 2760, 262, 2700, 290); const g = gpu('w_forge_hammer'); a.weapon = null; if (g) lay(a, g, AN[0] - 2, AN[2] + 1, AN[1] - 8, { turn: 12, roll: 90, s: 0.34 }); const P = gpu('p_ember_pot'); if (P) lay(a, P, AN[0] + 14, AN[2] + 6, AN[1] + 6); } }],
    ];
  },
  // the last evening: five bowls steam on the long table, the fire behind them, he has sat down with them (he sits until the talk at the table is over); then the empty chair, and its man at the door
  inn_five: (d) => { if (d.sc.area?.id !== 'inn_now') return null; if (d.sc.heroId !== 'bran') { d.mark(370, 150, 370, 262); d.sit(370, 212, 0, 1); } return [
    [3, [704, 96, 172], [686, 92, 179], [330, 50, 338], [330, 52, 338]],
    [2.8, [526, 93, 58], [508, 90, 64], [230, 58, 157], [230, 58, 157]],
  ]; },
  // the oldest door-keeper of the Order sleeps; the hunter on his mark looks out (tried in logs/main_inn.md, taken as it stands)
  asleep: () => [
    [4.4, [150, 92, 268], [70, 78, 282], [-224, 62, 306], [-222, 56, 311], { on: (d) => { const p = d.sc.people.byId('bran'); if (!p) return; d.host._place(p, -216, 318); p.y = 0; p.a3.dx = 0.96; p.a3.dz = -0.28; p.hx = 0.96; p.hz = -0.28; p.act = 'sit_asleep'; try { p.a3.anim.play('sit_asleep', { fade: 0 }); } catch { /* he sits down as he does */ } } }],
    // he who took the post: from the door, his face to the night, the fire behind him; the others have gone to bed
    [3.6, [318, 84, -132], [310, 86, -116], [272, 82, 66], [274, 84, 66], { on: (d) => { for (const id of ['marta', 'sera', 'elise', 'rook', 'edmund']) away(d, id); d.mark(279, 66, 296, -200); } }],
  ],
});

// ───────── the talks ─────────
/** whoever speaks and has a body here; Bran while he is still the called one: his place in the rules */
const at = (d, id) => { const b = d._body(id); if (b !== null || id !== 'bran') return b; const A = d.sc.sim.ally; return A && A.who === 'bran' && Number.isFinite(A.x) ? { k: '', id, x: A.x, y: A.y, z: A.z, hy: A.y + 104, a3: d.sc.people.byId('bran')?.a3 ?? null } : null; };
const LEAD = (d) => d.sc.heroId ?? 'kael', DEG = Math.PI / 180, SIDES = [34, -34, 24, -24, 46, -46, 12, -12, 60, -60, 76, -76];
/** head and shoulders of him who speaks, from three quarters of where he looks (to L; he who holds a rope or sits: where his body looks), Bran from the side without the shield, nothing and nobody before him; never looking straight south (index.js _seen drops people then); o = { dist, up } -> a picture | undefined = the director looks for one */
const close = (d, S, L, o = {}) => {
  let fx = S.a3?.dx ?? 0, fz = S.a3?.dz ?? -1; if (L && !(S.p && d.sat.some((q) => q.p === S.p))) { const l = Math.hypot(L.x - S.x, L.z - S.z); if (l > 8) { fx = (L.x - S.x) / l; fz = (L.z - S.z) / l; } }
  const D0 = o.dist ?? 168, sc = d.sc, h = sc.sim.hero, up = o.up ?? 2; const shield = S.id === 'bran', fire = sc.sim.mv ? sc.sim.mv.flames : null; let best = 400, P;
  for (const k of [1, 1.22, 0.84, 1.5]) for (const g of SIDES) for (const v of [up, up + 26]) {
    const t = g * DEG, sx = fx * Math.cos(t) - fz * Math.sin(t), sz = fx * Math.sin(t) + fz * Math.cos(t), D = D0 * k, ex = S.x + sx * D, ez = S.z + sz * D, ey = S.hy + v;
    let c = Math.abs(Math.abs(g) - 32) * 0.8 + Math.abs(k - 1) * 90 + (v - up) * 1.2 + (sz > 0 ? sz * 26 : 0) + (sz > 0.6 ? 300 : 0) + (shield && g > 0 ? 84 : 0); if (c >= best) continue; if (fire) for (let i = 0; i < fire.length; i++) { const q = fire[i], w = (q.d ?? 120) / 2 + 34; if (!q.on || q.state === 'out' || ex < q.x0 - 60 || ex > q.x1 + 60) continue; if (Math.abs(ez - q.z) < w) c += 200; else if ((ez - q.z) * (S.z - q.z) < 0) c += 150; }
    const gy = groundAt(sc.W, ex, ez, ey + 40); if (Number.isFinite(gy) && ey < gy + 24) continue; if (d._ray(ex, ey, ez, ex + 1, ey - 1, ez) || d._ray(ex, ey, ez, S.x, S.hy, S.z)) continue;
    for (const q of [-0.3, 0.3]) if (d._ray(ex, ey, ez, S.x - sz * q * D, S.hy - 8, S.z + sx * q * D)) c += 34; if (d._ray(ex, ey, ez, S.x, S.hy - 30, S.z)) c += 60;
    const who = (q) => { if (q === S.p || q === S.e || (q === h && S.k === 'hero') || Math.abs(q.y - S.y) > 110) return; const n = d._near2(ex, ez, S.x, S.z, q.x, q.z), l = Math.hypot(q.x - ex, q.z - ez); if (n < 26) c += 220; else if (n < 44) c += 44; if (l < (q.id === 'bran' || q.who === 'bran' ? 104 : 62)) c += 200; };   // (his hammer reaches further than he)
    who(h); { const A = sc.sim.ally; if (A && A.on && !(S.id === 'bran' && A.who === 'bran')) who(A); } for (const q of sc.people.list) if (q.on) who(q); for (const q of sc.sim.enemies) if (!q.dead && q.state !== 'dead') who(q);
    if (c < best) { best = c; P = [[ex, ey, ez], [ex - sx * D * 0.05, ey - 1, ez - sz * D * 0.05], [S.x + fx * 6, S.hy - 17 * D / 168, S.z + fz * 6], [S.x + fx * 6, S.hy - 16 * D / 168, S.z + fz * 6]]; }
  }
  return P;
};
/** to whom a page is said when it is not the nearest one (films2.js TO) */
export const TO4B = { 'p4.hammer.1': { 0: 'hadwin', 1: 'hadwin', 2: 'kael' }, 'p4.hammer.2': { 0: 'hadwin', 1: 'kael', 2: 'hadwin' } };
/** every page of this talk: he who speaks, before him the one he speaks to. o = { dist: [per page] | number, on(d), pic(d, who, i): what the bodies do } */
const turns = (key, o = {}) => (d) => {
  const V = d.host.STORY?.DIALOGS?.[key], p = (Array.isArray(V) ? V : [V]).flatMap((v) => v?.pages ?? []), G = []; if (d.sc.heroId !== 'bran' && p.length > 0) d._bringBran?.({ who: p[0][0], text: p[0][1] });   // (he waits a floor higher up: he is fetched before the first picture is sought, or it is taken up there in the dark)
  o.on?.(d);
  for (let i = 0; i < p.length; i++) {
    const who = p[i][0], dist = Array.isArray(o.dist) ? o.dist[i] : o.dist; if (i > 0 && p[i - 1][0] === who && !Array.isArray(o.dist)) { G.push('keep'); continue; }
    G.push(() => { const S = at(d, who) ?? (/voice|_young/.test(who) ? at(d, 'bran') : null) ?? at(d, LEAD(d)); if (!S) return undefined; const to = TO4B[key]?.[i]; let L = to !== undefined ? at(d, to) : null, m = L ? -1 : 1e9; for (const q of [...p.map((r) => r[0]), LEAD(d)]) { if (q === who) continue; const b = at(d, q); if (!b || (b.x === S.x && b.z === S.z)) continue; const l = Math.hypot(b.x - S.x, b.z - S.z); if (l < m) { m = l; L = b; } } const P = close(d, S, L, { dist }); if (P && o.pic) P.push(o.pic(d, who, i)); return P; });
  }
  return G;
};
/** the same picture, the glance m to the right */
const aside = (P, m) => { if (!Array.isArray(P)) return P; const E = P[0], T = P[2], l = Math.hypot(T[0] - E[0], T[2] - E[2]) || 1, rx = (T[2] - E[2]) / l * m, rz = (E[0] - T[0]) / l * m; for (const k of [2, 3]) P[k] = [P[k][0] + rx, P[k][1], P[k][2] + rz]; return P; };
/** he keeps his hammer down while the two speak (a talking hand threw it across the captain's face) */
const calm = (d) => ({ ...branDo(d, 'idle') });
/** the captain is relieved, his body stays as long as the story speaks */
const rests = (d) => { const e = captain(d); if (e && (e.state === 'dead' || e.dying > 0) && d.held.e !== e) d.hold(e); if (e) e.kneelT = -90; };
export const PAGES4B = {
  // while he holds: the last picture of chain_takes, for all three words
  'p4.chain': (d) => { if (d.line3 === undefined || d.line3 === null || !d.stays) { const p = man(d, 'hadwin1'); if (!p) return []; const T = d.line3 ??= new ThreeLine(d.sc); d.mark(LH[0], LH[1], LS[0], LS[1]); stand(d, p, LS[0], LS[1], LH[0], LH[1]); d.stays = true; T.on(p); T.slide(30); d.undo = unline; } return [[...HOLD, { hero: 'hauled_line', act: { hadwin1: 'push' }, near: 24 }], 'keep', 'keep']; },
  // he laughs once more (the last picture of ember_shown), the chain still round him; with the old man's word one jerk, and nobody stands there; then the promise
  'p4.let_go': (d) => { const G = turns('p4.let_go', { dist: [150, 168, 128] })(d); const p = man(d, 'hadwin1'); if (!p) return G; const T = d.line3 ??= new ThreeLine(d.sc), next = G[1]; let off = null;
    G[0] = () => { if (off === null) { const U = d.undo; d.undo = null; U?.(d); T.on(p); const w = emptyHand(d.sc); off = () => { w(); unline(d); }; } d.stays = true; d.undo = off; T.heat = 2; return [[1340, 102, 1914], [1343, 101, 1920], [1400, 85, 2012], [1400, 85, 2012], { act: { hadwin1: 'laugh_on' } }]; };   // the chain still has him
    G[1] = () => { off?.(); if (d.undo === off) d.undo = null; shake(d, 0.7); for (let i = 0; i < 9; i++) d.sc.fx?.particles.emit(FLY, ES[0] + (MOUTH[0] - ES[0]) * i / 9, 52, ES[1] + (MOUTH[2] - ES[1]) * i / 9, 0, 1, 0, 2, 0); p.x += 3000; return typeof next === 'function' ? next() : next; };   // one jerk: sparks, and he is gone
    return G; },   // (page 1 first gives back what the film before it took: the whip and the fire-pot. Without that the line kept the film's empty hand as "the rope that was there before", and the hunter went without a whip, the pot at his breast, until the app was closed)
  // the captain and the boy he sent away
  'p4.gareth_kneel': turns('p4.gareth_kneel', { dist: [150, 150, 132, 126, 140, 126], on: rests, pic: calm }),
  'p4.gareth_sent.1': turns('p4.gareth_sent.1', { dist: [150, 126], on: rests, pic: calm }), 'p4.gareth_sent.2': turns('p4.gareth_sent.2', { dist: [150, 128], on: rests, pic: calm }),
  // the oath: the face is large when it is said again
  'p4.answer': turns('p4.answer', { dist: 140 }), 'p4.oath.1': turns('p4.oath.1', { dist: [130, 150, 136] }), 'p4.oath.2': turns('p4.oath.2', { dist: [130, 160, 150] }),
  'p4.osvin_stone': () => [[[1786, 84, 2196], [1792, 80, 2206], [1840, 42, 2320], [1840, 42, 2320]]],
};
/** in the smith's street: he before his anvil, the hunter before him, Bran a step behind; the fire basket stays behind them */
const street = (d) => { const p = man(d, 'hadwin'); stand(d, p, 2776, 236, 2656, 168); d.mark(2656, 168, 2776, 236); setBran(d, 2586, 146, 2776, 236); };   // (he stood in the glow of the basket: his face was a white spot)
const atSmith = (key, dist) => {   // the hunter's pages have a place of their own: his face large, the fire basket behind him; the film before the second talk puts everybody back when it lets go, so they are set before every page of his
  const T = turns(key, { dist, on: street, pic: calm }); return (d) => { const G = T(d), h = d.sc.sim.hero; if (d.sc.heroId === 'bran') return G; const V = d.host.STORY?.DIALOGS?.[key], p = (Array.isArray(V) ? V : [V]).flatMap((v) => v?.pages ?? []);
    for (let i = 0; i < G.length; i++) if (p[i]?.[0] === 'kael') G[i] = [[2776, h.y + 106, 96], [2770, h.y + 104, 100], [2660, h.y + 86, 172], [2660, h.y + 87, 172], { act: { bran: 'idle', hadwin: 'idle' }, on: () => street(d) }]; return G; };
};
PAGES4B['p4.hammer.1'] = (d, h) => { const G = atSmith('p4.hammer.1')(d, h), g = G[2]; G[2] = () => { d.ham = -1; return typeof g === 'function' ? g(d) : g; }; return G; };   // (on his page the smith has it on his own palms: held.js HANDED)
PAGES4B['p4.hammer.2'] = atSmith('p4.hammer.2', 146);
for (const k of ['relief_bern.2', 'chain_talk', 'stroke_1', 'stroke_2', 'voice_1', 'markus', 'clasp_open', 'handover', 'handover_cut', 'retry', 'anchor_past', 'anchor_home.1', 'anchor_home.2', 'inn_again']) PAGES4B['p4.' + k] = turns('p4.' + k);
PAGES4B['p4.relief_markus'] = relief('markus');
/** the two words at Osvin's stone: the first on his knee, the hand on the letters; the second standing, his face to us, the stone beside him */
{ const T = PAGES4B['p4.anchor_home.1']; PAGES4B['p4.anchor_home.1'] = (d) => { if (d.sc.heroId === 'bran' || !man(d, 'bran')) return T(d); return [
  () => { setBran(d, SB.x, SB.z, SB.x, 2350); kneels(man(d, 'bran').a3); return [[1916, 74, 2222], [1912, 73, 2226], [1836, 58, 2310], [1836, 58, 2310], { see: [SB.x, 2350], act: { bran: 'stone_rest' } }]; },
  () => { setBran(d, 1904, 2292, 1880, 2140); return [[1858, 100, 2132], [1860, 100, 2136], [1888, 82, 2290], [1888, 83, 2290], { see: [1872, 2140], act: { bran: 'idle' } }]; }]; }; }
/** a call in the middle of the fight: the captain with what is meant (the open collar, his next charge) and Bran in one picture */
for (const k of ['p4.clasp_open', 'p4.handover_cut']) PAGES4B[k] = (d) => [() => { const b = at(d, 'bran'), c = captain(d) && d._body('gareth'); if (!b || !c) return undefined; return (Math.hypot(b.x - c.x, b.z - c.z) < 330 ? both(d, c, b, { dist: 280, up: 6, at: 26 }) : k === 'p4.clasp_open' ? both(d, c, c, { dist: 230, up: 4, at: 26 }) : null) ?? past(d, b, c) ?? undefined; }];   // (too far apart: the open collar is what the word is about)
/** too far apart for one picture from the side: past the shoulder of him who calls at the one he means. Nothing between the eye and either of them */
function past(d, b, c) {
  const l = Math.hypot(c.x - b.x, c.z - b.z) || 1, ux = (c.x - b.x) / l, uz = (c.z - b.z) / l, h = d.sc.sim.hero; let best = 260, P = null;
  for (const D of [128, 104, 156]) for (const s of [54, -54, 40, -40, 70, -70]) for (const v of [16, 34]) {
    const ex = b.x - ux * D - uz * s, ez = b.z - uz * D + ux * s, ey = b.hy + v; let q = Math.abs(D - 128) * 0.6 + Math.abs(Math.abs(s) - 54) * 0.8 + (v - 16) * 0.6; if (q >= best) continue;
    const gy = groundAt(d.sc.W, ex, ez, ey + 40); if (!Number.isFinite(gy) || ey < gy + 40 || d._ray(ex, ey, ez, ex + 1, ey - 1, ez) || d._ray(ex, ey, ez, b.x, b.hy, b.z) || d._ray(ex, ey, ez, c.x, c.hy - 10, c.z)) continue; for (const w of [-0.34, -0.17, 0.17, 0.34]) if (d._ray(ex, ey, ez, ex + (ux - uz * w) * 240, ey - 14, ez + (uz + ux * w) * 240)) q += 70; if (q >= best) continue;   // (a door-post right before the glass)
    if (Math.hypot(h.x - ex, h.z - ez) < 70 || d._near2(ex, ez, c.x, c.z, h.x, h.z) < 30) q += 160; if (q < best) { best = q; const n = Math.min(l, 420), lx = b.x + ux * n, lz = b.z + uz * n; P = [[ex, ey, ez], [ex + ux * 10, ey, ez + uz * 10], [lx, c.hy - 26, lz], [lx, c.hy - 24, lz]]; }
  }
  return P;
}
/** 'I have come to relieve you, captain': Bran says it to him, not to the hunter at his side */
PAGES4B['p4.captain'] = (d, h) => { const G = PAGES4['p4.captain'](d, h); if (d.sc.heroId === 'bran') return G; const b = at(d, 'bran'), e = captain(d); if (!b || !e) return G; G[2] = () => { const y = d.sc.sim.hero.y; d.mark(2110, 1950, e.x, e.z); setBran(d, 2052, 2000, e.x, e.z); return [[1890, y + 120, 1950], [1896, y + 118, 1952], [2046, y + 84, 2004], [2046, y + 85, 2004], { see: [e.x, e.z], act: { bran: 'idle' } }]; }; return G; };   // hammer and shield before him, the hunter in the door behind his shoulder
/** the supper of five: he who does not sit is seen from where he looks (from the south he was a back plate); then the two of them, side by side before the fire, and each his own words */
TO4B['p4.inn_night.1'] = { 1: 'sera', 3: 'sera', 5: 'sera', 7: 'sera' };
PAGES4B['p4.inn_night.1'] = (d) => turns('p4.inn_night.1', { dist: 160 })(d).map((g, i) => (i % 2 === 1 ? () => { const b = at(d, 'bran'); return b ? [[b.x + 138, b.y + 108, b.z - 112], [b.x + 131, b.y + 107, b.z - 106], [b.x - 2, b.y + 84, b.z + 10], [b.x - 2, b.y + 85, b.z + 10], { see: [b.x + 420, b.z - 90] }] : undefined; } : undefined));   // (from the south-east: seen from the table the wall of the inn ended at the left of the picture, and there was black)
PAGES4B['p4.inn_night.2'] = (d, h) => { const A = shieldRight(d, 206, 326, 62, h.y), T = turns('p4.inn_night.2', { dist: [160, 158, 146, 140] })(d); return [A[0], T[1], T[2], T[3]]; };
/** the carter by himself (the hunter comes from behind the cart: over the stones there was only his head) · the scale room: the two back to back under the painted sun, Bran at the left looking at them */
PAGES4B['p4.cart'] = (d) => [() => { const c = at(d, 'carter'); return c ? [[c.x + 205, c.y + 104, c.z - 88], [c.x + 197, c.y + 103, c.z - 86], [c.x - 27, c.y + 78, c.z - 26], [c.x - 27, c.y + 78, c.z - 26], { see: [c.x + 160, c.z + 60] }] : undefined; }];
PAGES4B['p4.scale'] = (d, h) => { if (d.sc.heroId === 'bran') return []; return [() => { if ((h.x - 1900) ** 2 + (h.z - 400) ** 2 < 220 * 220) d.mark(1672, 572, 2000, 400); setBran(d, 1745, 470, 2000, 400); return [[1690, h.y + 146, 60], [1698, h.y + 144, 72], [1884, h.y + 56, 410], [1884, h.y + 56, 410], { see: [2000, 400], act: { bran: 'idle' } }]; }]; };
/** under the gate he holds, all four words in one quiet picture (at the last one the director went over to the hunter, and he who spoke was a hand at the edge) */
PAGES4B['p4.gate_clear'] = () => [undefined, 'keep', 'keep', 'keep'];
/** under the gate: the last word is the hunter's, and Bran's head stood cut at the edge of his picture: both of them again, as at the first word */
PAGES4B['p4.gate'] = (d) => [undefined, 'keep', undefined, 'keep', () => both(d, at(d, 'kael') ?? at(d, LEAD(d)), at(d, 'bran'), { dist: 300, up: 6, at: 30 }) ?? undefined];
/** THE ROSTER STONE: all seven names while they are read (three of them stood in the picture, one cut in two), then Bran's plate, then his face who counts them */
const names = (d, h) => { const y = h.y; d.mark(334, 1256, 452, 1366); return [[552, y + 150, 966], [546, y + 149, 976], [436, y + 106, 1366], [436, y + 106, 1366], { secs: 5 }]; };
PAGES4B['p4.roster'] = (d, h) => [() => names(d, h), 'keep', () => [[520, h.y + 92, 1196], [512, h.y + 90, 1206], [452, h.y + 44, 1366], [452, h.y + 44, 1366], { secs: 5 }], () => [[492, h.y + 116, 1326], [486, h.y + 115, 1322], [334, h.y + 91, 1256], [334, h.y + 91, 1256]]];
PAGES4B['p4.roster_again'] = (d, h) => [() => names(d, h), 'keep', 'keep', 'keep'];
/** on the road in the mist: Bran a step beside the hunter and turned to Sera, all of it near, or a bank of mist drifts before a face */
const road = (d) => {
  d.sc.people.back(); const h = d.sc.sim.hero, s = at(d, 'sera'), p = d.sc.people.byId('bran'); if (!s || !p || d.sc.heroId === 'bran') return; const l = Math.hypot(s.x - h.x, s.z - h.z) || 1, ux = (s.x - h.x) / l, uz = (s.z - h.z) / l;
  for (const g of [76, -76, 104, -104, 130, -130]) { const c = Math.cos(g * DEG), n = Math.sin(g * DEG), x = h.x + (ux * c - uz * n) * 72, z = h.z + (ux * n + uz * c) * 72; if (Math.hypot(x - s.x, z - s.z) > 60 && d._stand(h, x, z, { y: h.y, p })) { setBran(d, x, z, s.x, s.z); return; } }
};
for (const k of ['road_dead', 'road_clear']) { const T = turns('p4.' + k, { dist: 134, on: road, pic: calm }); PAGES4B['p4.' + k] = (d) => { d.sc.people.back(); return T(d); }; }   // (after the fight both are there again before the first picture is sought)
/** she calls from her lamp, far down the road: her face from the south, near, the ruins and the moon behind her (found by itself the picture stood half round her, in the mist); he answers with his face to us, the shield at his side */
{ const T = PAGES4B['p4.road_dead']; PAGES4B['p4.road_dead'] = (d) => { const G = T(d), n = G[1]; if (d.sc.heroId === 'bran') return G;
  G[0] = () => { const s = at(d, 'sera'); if (!s) return undefined; const E = [s.x - 34, s.hy + 2, s.z - 124]; return d._ray(E[0], E[1], E[2], s.x, s.hy, s.z) ? undefined : [E, [s.x - 30, s.hy + 1, s.z - 116], [s.x, s.hy - 13, s.z], [s.x, s.hy - 12, s.z], { see: [s.x - 60, s.z - 130] }]; };
  G[1] = () => { const b = at(d, 'bran'); if (!b) return typeof n === 'function' ? n() : n; const E = [b.x - 24, b.hy + 2, b.z - 146]; return d._ray(E[0], E[1], E[2], b.x, b.hy, b.z) ? (typeof n === 'function' ? n() : n) : [E, [b.x - 22, b.hy + 1, b.z - 138], [b.x + 8, b.hy - 18, b.z], [b.x + 8, b.hy - 17, b.z], { see: [b.x - 30, b.z - 150], act: { bran: 'idle' } }]; }; return G; }; }
/** the oath in 1697: the last dead lies at the east door behind the hunter, so Osvin is seen from there and not towards it */
PAGES4B['p4.answer'] = (d) => { d.mark(1772, 1922, 1660, 2010); return [() => { const o = at(d, 'osvin_forge') ?? at(d, 'osvin'); if (!o || Math.hypot(o.x - 1660, o.z - 2010) > 40) return undefined; const E = [o.x + 70, o.hy + 3, o.z - 124]; return d._ray(E[0], E[1], E[2], o.x, o.hy, o.z) ? undefined : [E, [o.x + 66, o.hy + 2, o.z - 117], [o.x - 6, o.hy - 14, o.z], [o.x - 6, o.hy - 13, o.z]]; }]; };
/** (his only line there is word for word the second line of p4.slab, and a line is looked up by its words: in the hall of 1697 it gets the picture above) */
{ const T = PAGES4B['p4.slab'] ?? PAGES4['p4.slab']; PAGES4B['p4.slab'] = (d, h) => { if (d.sc.area?.id === 'forge_past') return [undefined, PAGES4B['p4.answer'](d, h)[0]]; return typeof T === 'function' ? T(d, h) : []; }; }
TO4B['p4.road_clear'] = { 0: 'bran', 1: 'sera' }; TO4B['p4.road_dead'] = { 1: 'sera' };
