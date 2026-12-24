// v2g films of chapter 5, second half (PIECE 4, STAGE; docs/v2/PIECE4.md 8.4, 9 `shots`, rows 51 to 93). Same form as films4.js; films.js takes FILMS4B in, films2.js PAGES4B.
// The heights of the forge: the hall of the anvil 0, the rail 450. Everything looks north. Nothing the story needs may live in here: a film whose people are missing falls back to its places and never throws.
import { ThreeLine, MOUTH, emptyHand } from './threeline.js';
import { helmOf, turned } from './helm4.js';
import { E } from '../fx/engine.js';
import { SPR } from '../fx/sprites.js';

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
/** Gareth, whatever state he is in, or null */
const captain = (d) => { const e = d.boss(); return e && e.kid === 'gareth' && e._a3 ? e : null; };
/** he is there now, looking at (fx, fz) */
const setCap = (e, x, z, fx, fz) => { const l = Math.hypot(fx - x, fz - z) || 1; e.x = e._px = x; e.z = e._pz = z; e.dirX = e._a3.dx = (fx - x) / l; e.dirZ = e._a3.dz = (fz - z) / l; };
/** Bran stands there now: he who is played, the one who was called or the one who waits. -> his actor or null */
const setBran = (d, x, z, fx, fz) => {
  const sc = d.sc; if (sc.heroId === 'bran') { d.mark(x, z, fx, fz); return sc.heroA; } const p = sc.people.byId('bran'); if (!p) return null;
  const h = sc.sim.hero; if (sc.ally && sc.ally.st !== '') sc.ally._end(); sc.people.standAt(p, x, h.y, z, fx - x, fz - z); p.face = { x: fx, z: fz }; return p.a3;
};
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
      [2, [1420, 120, 2300], [1440, 112, 2330], [1500, 84, 2580], [1500, 84, 2580], { ...line, on: () => { d.stays = true; T.on(p); d.undo = unline; shake(d, 0.4); } }],
      [2.6, [1200, 150, 2230], [1216, 144, 2244], [1450, 70, 2350], [1452, 70, 2352], line],
      [2.6, ...HOLD, line],
    ];
  },
  // no sound: the lid of the old pot opens, the coals are alive, his thumb on the worn stamp; behind him the same pot, new. The smith looks down, looks up and laughs
  ember_shown: (d) => {
    const p = man(d, 'hadwin1'), a = d.sc.heroA; d.mark(1380, 2022, 1371, 1950); stand(d, p, ES[0], ES[1], EH[0], EH[1]);
    const lid = (k) => { if (a && a.potG) a.lid = k; }, act = p ? { hadwin1: 'laugh' } : undefined;
    return [
      [3.2, [1388, 102, 1940], [1384, 100, 1950], [1357, 62, 2050], [1357, 63, 2050], { on: () => { let up = true; const whip = emptyHand(d.sc); d.undo = () => { up = false; if (a) a.pot(''); whip(); }; potFor(d, a, () => { if (up) { a.pot('stamp'); a.lid = 0; } }); }, per: (q, u) => lid((u - 0.2) / 0.35) }],
      [4.4, [1336, 104, 1905], [1340, 102, 1914], [1400, 84, 2012], [1400, 85, 2012], { act, on: () => d.mark(EH[0], EH[1], ES[0], ES[1]), per: () => lid(1) }],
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
    const a = e._a3; setCap(e, 1500, 2169, 1500, 2060); setBran(d, door[0], door[1], 1500, 2060); if (d.sc.heroId !== 'bran') d.mark(2110, 1950, 1500, 2060);
    const hang = { on: () => d.shows('gareth', 'cap_anvil'), per: () => { const A = a.anim; if (A.cur?.name === 'cap_anvil' && A.t > 0.8) A.t = 0.8 + 0.012 * Math.sin(d.filmA * 9); } };
    return [
      [2.6, [1478, 148, 1962], [1482, 146, 1972], [1500, 114, 2169], [1500, 118, 2169], { ...hang, on: () => { d.shows('gareth', 'cap_anvil'); setBran(d, door[0], door[1], 1500, 2060); } }],
      [2.2, [1330, 150, 2230], [1342, 146, 2226], [1700, 92, 2070], [1720, 90, 2070], hang],
      [2.6, [1916, 104, 1996], [1926, 102, 1998], [2060, 64, 1990], [2060, 66, 1990], { ...hang, ...branDo(d, 'shield_plant') }],
    ];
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

export const PAGES4B = {};
