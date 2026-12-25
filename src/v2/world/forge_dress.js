// WORLD: the forge under the fort, dressed (PIECE 4 round 2, lane FORGE-A; sheet 4.2). forge.js holds the plan: floors, walls, doors, lists, people. This file puts the things of the rooms and their light on it: both nights of
// R1 guard, R2 hub and rail, R3 side gate, R4 scales, and R7 in 1697 (tonight only what the hub sees of it: chunk `deep`). R5, R6 and R7 tonight: forge_lower.js.
// Heights are the sheet's (forge.js lifts everything at its end). One colour, one light, ONE great thing a room.
import { D } from './gen.js';

/** where feet have gone: the ways worn into the soot (env/skins.js GROUNDS forge_*). y = the sheet's height */
export const TROD = (now, UP, DN) => [
  { w: 120, y: 0, pts: [[460, 740], [455, 1000], [450, 1250]] }, { w: 110, y: 0, pts: [[455, 1080], [640, 1140], [860, 1155], [1020, 1160], [1020, 900], [1020, 480]] }, { w: 110, y: 0, pts: [[1020, 480], [1120, 320], [1370, 300], [1375, 560]] },
  { w: 90, y: 0, pts: [[1020, 1160], [1230, 1230], [1500, 1200]] },
  ...(now ? [{ w: 100, y: 0, pts: [[1375, 560], [1640, 570], [1800, 480], [2010, 560], [2010, 680]] }, { w: 70, y: 0, pts: [[1780, 330], [2240, 330]] }, { w: 110, y: UP, pts: [[2010, 900], [2030, 1010], [2250, 1120], [2540, 960], [2600, 800]] }, { w: 90, y: UP, pts: [[2030, 1000], [1900, 980]] }] : [{ w: 110, y: DN, pts: [[965, 1850], [1180, 1960], [1500, 1930]] }]),
  { w: 190, y: DN, pts: [[1500, 1560], [1500, 1960]] }, { w: 130, y: DN, pts: [[2120, 2000], [1760, 2010], [1500, 1950], [1340, 2080], [1430, 2260], [1700, 2280]] }, { w: 170, y: DN, pts: [[1500, 2240], [1500, 2520]] },
];

/** k = what forge.js hands over: now, UP, DN, F (its numbers), add(chunk, ...parts), deco(mesh, x, y, z, o), L(x, y, z, r, c, i), solid(x, z, w, d, y, h), anchors, decals */
export function dressForge(k) {
  const { now, UP, DN, F, add, deco, L, solid, anchors, decals, flags = {} } = k, past = !now, dead = past && !!flags.p4_chain_cut, E = -90 * D, W = 90 * D, [AX, AZ] = F.anvil;
  const RED = [1, 0.17, 0.07], EM = [1, 0.42, 0.16], HONEY = [1, 0.68, 0.36], COPPER = [1, 0.56, 0.27], MOON = [0.6, 0.76, 1.15], GREEN = [0.5, 0.86, 0.66];
  const thing = (chunk, mesh, x, y, z, o, sw = 0, sd = 0, sh = 60) => add(chunk, deco(mesh, x, y, z, o), ...(sw ? [solid(x - sw / 2, z - sd / 2, sw, sd, y, sh)] : [])), mark = (kind, x, z, rx, rz, y, a) => decals.push({ k: kind, x, z, rx, rz, y, ...(a ? { a } : {}) });

  // ═════════ R1 the guard room ═════════ great thing: the roster stone. Two tables run towards it: a room for forty; tonight one is left, burnt, and one cup
  if (now) {
    thing('guard', 'guardtable', 215, 0, 990, { rot: W, w: 330, cups: 1, tint: [0.27, 0.22, 0.22] }, 100, 330, 50); thing('guard', 'forgebunk', 160, 0, 1398, {}, 92, 170, 110); thing('guard', 'armsrack', 712, 0, 1366, { flip: true }, 126, 44, 110);
    add('guard', deco('burntboards', 660, 0, 900, { w: 220, d: 150, n: 7, a: 0.4 }), deco('burntboards', 700, 0, 1190, { w: 120, d: 60, n: 3 }), deco('coalspill', 640, 0, 960, { w: 260, d: 160, n: 26 }), deco('coalspill', 330, 0, 1290, { w: 120, d: 60, n: 12 }),
      deco('coatpegs', 101, 0, 1130, { rot: W, w: 170 }), deco('sunniche', 799, 0, 890, { rot: E }), deco('cagelamp', 205, 0, 900, { h: 186 }), deco('cagelamp', 690, 0, 1080, { h: 176 }), deco('floorcracks', 600, 0, 1120, { l: 260, a: 0.1, n: 2 }), deco('greatchain', 790, 0, 1290, { len: 210, hook: true }));
    add('guard', L(300, 130, 1310, 330, RED, 1.5), L(600, 130, 1310, 330, RED, 1.5), L(790, 90, 1155, 440, RED, 1.9), L(460, 260, 900, 480, [0.9, 0.6, 0.45], 0.8), L(320, 60, 1215, 260, [1, 0.27, 0.12], 4.4), L(585, 60, 1215, 260, [1, 0.27, 0.12], 4.4));   /* DRESS: the two braziers light the bricks before the stone too: Rolf stood black on black */
    mark('ash', 660, 930, 150, 90, 0); mark('scorch', 215, 860, 90, 70, 0); mark('ash', 200, 1200, 120, 60, 0); mark('stain', 560, 1230, 90, 40, 0);
  } else {
    for (const x of [230, 670]) { thing('guard', 'guardtable', x, 0, 960, { rot: W, w: 340, cups: 9 }, 118, 340, 50); }
    for (const x of [150, 248, 750]) thing('guard', 'forgebunk', x, 0, 1398, {}, 92, 170, 120); thing('guard', 'armsrack', 636, 0, 1366, {}, 126, 44, 110);
    add('guard', deco('coatpegs', 101, 0, 1130, { rot: W, w: 170, n: 5 }), deco('coatpegs', 101, 0, 850, { rot: W, w: 150, seed: 2 }), deco('coatpegs', 799, 0, 960, { rot: E, w: 170, n: 5, seed: 1 }), deco('armourstand', 322, 0, 1376),
      ...[[230, 880], [230, 1050], [670, 880], [670, 1050]].map(([x, z]) => deco('cagelamp', x, 0, z, { h: 172 })), ...[[230, 960], [670, 960]].map(([x, z]) => L(x, 150, z, 420, HONEY, 1.5)), L(450, 210, 1290, 460, HONEY, 1.3), L(850, 110, 1155, 300, COPPER, 1.2));
    mark('straw', 200, 1210, 90, 40, 0); mark('straw', 700, 1205, 90, 40, 0);
  }

  // ═════════ R2 west, the hub ═════════ great thing: the look down, over the rail to the anvil before the furnace. Nothing tall stands in it
  const grate = (chunk, x, y, z, w = 150, d = 92, r = 330, i = 1.5) => add(chunk, deco('floorgrate', x, y, z, { w, d }), L(x, y + 34, z, r, now ? RED : COPPER, i));
  add('hub', { t: 'prop', mesh: 'roadbell', x: 1230, z: 1352, h: 168, solid: 16, solidZ: 14, solidH: 150, state: now ? 'rusty' : 'hung', old: now, light: { r: now ? 330 : 210, i: now ? 2.1 : 0.9, y: 120, c: now ? [0.6, 0.86, 0.9] : [1, 0.82, 0.5] } });
  grate('hub', 1420, 0, 1080, 170, 104, 360, now ? 1.9 : 1.1); grate('hub', 1080, 0, 1290, 130, 84, 300, now ? 1.6 : 0.8); grate('hub', 1020, 0, 770, 130, 60, 280, now ? 1.3 : 0.8);
  add('hub', deco('tramrail', now ? 1262 : 1250, 0, 1215, { l: now ? 700 : 690 }), deco('wallpipes', 901, 0, 990, { rot: W, w: 170, y0: 130, drop: false }), deco('wallpipes', 901, 0, 725, { rot: W, w: 290, y0: 150 }));
  if (now) {
    thing('hub', 'coalcart', 1532, 0, 1215, { load: 1 }, 92, 50, 56); thing('hub', 'fortrubble', 1506, 0, 950, { h: 66, tint: [0.4, 0.33, 0.33] }, 150, 76, 50);
    add('hub', deco('coalspill', 1500, 0, 1290, { w: 200, d: 110, n: 30, hot: 0.12, s: 0.9 }), deco('coalspill', 940, 0, 1010, { w: 110, d: 130, n: 14 }), deco('floorcracks', 1170, 0, 985, { l: 200, a: 0.3, n: 2 }), deco('burntboards', 1280, 0, 930, { w: 130, d: 40, n: 3 }), deco('tornedge', 1600, 0, 1150, { l: 500, side: 1 }),
      deco('greatchain', 1560, -60, 930, { len: 420, hook: true }), deco('cagelamp', 950, 0, 1330, { h: 170 }), deco('coalspill', 1100, 0, 600, { w: 100, d: 130, n: 12 }),
      { t: 'floor', x: 1600, z: 900, w: 300, d: 560, y: DN, walk: false, mat: 'stone', kit: { mat: 'slabs', cell: 60, ends: false } }, deco('coalspill', 1750, DN, 1200, { w: 280, d: 420, n: 60, hot: 0.4, seed: 5 }), L(1750, DN + 90, 1180, 520, RED, 2.2), { t: 'wall', x: 1900, z: 900, w: 30, d: 500, h: 258, y: DN, mat: 'stone', kit: { style: 'rubble', lower: 'sootstone', faces: 'L', plinth: 0, plain: true, cell: 150 } });   // (the wall: under the rail's floor stood a black field) the bottom of the hole: glowing rubble, three men deep
    mark('ash', 1300, 1290, 130, 60, 0); mark('scorch', 1440, 1200, 140, 70, 0); mark('stain', 1150, 1060, 110, 60, 0); mark('ash', 990, 560, 90, 60, 0);
  } else {
    thing('hub', 'coalcart', 1500, 0, 1215, { load: 1 }, 92, 50, 56); thing('hub', 'copperboiler', 1545, 0, 960, { side: 1 }, 96, 84, 150); thing('hub', 'mugbench', 1410, 0, 1368, {}, 130, 26, 40);
    add('hub', deco('wallpipes', 1599, 0, 1180, { rot: E, w: 380, y0: 140 }), deco('coatpegs', 901, 0, 1010, { rot: W, w: 120, n: 4, seed: 1, h: 108 }), ...[1140, 1290, 1440, 1570].map((x) => deco('cagelamp', x, 0, 1392, { h: 150, l: 330 })), deco('copperband', 1250, 0, 1384, { w: 690, h: 22, flat: true }), deco('copperband', 1599, 0, 1150, { rot: E, w: 480, h: 60 }),
      L(1200, 170, 1340, 420, HONEY, 1.3), L(1500, 170, 1340, 420, HONEY, 1.3), L(1500, 90, 1000, 330, COPPER, 1.3), L(1020, 190, 700, 380, HONEY, 1.1)); anchors.push({ id: 'hub_steam', kind: 'steam', x: 1545, y: 276, z: 956, size: 1 }, { id: 'pipe_steam', kind: 'steam', x: 1560, y: 150, z: 1290, size: 0.7 });
    mark('stain', 1300, 1100, 120, 60, 0);
  }

  // ═════════ R3 the side gate ═════════ great thing: the gate on a man's back. Tonight the moon lies on the floor before him
  add('sidegate', deco('coalmouth', 901, 0, 250, { rot: W, w: 170, h: 158 }), deco('tramrail', 1010, 0, 250, { l: 220 }));
  if (now) {
    add('sidegate', L(1250, 40, 290, 170, MOON, 1.1), L(1345, 40, 335, 190, MOON, 1.25), L(1440, 40, 375, 170, MOON, 1.0),   /* DRESS: the moon on the floor is the floor's own light, three soft patches in a slant (a laid-over sheet ended in ruler lines) */ deco('moonshaft', 901, 0, 425, { rot: W, w: 74, h: 104, y0: 178 }), L(1360, 170, 330, 380, MOON, 0.85), L(1050, 210, 420, 300, MOON, 0.65), L(930, 60, 250, 240, RED, 1.2), L(985, 150, 262, 280, MOON, 1.25),
      deco('coalspill', 975, 0, 270, { w: 150, d: 180, n: 24, hot: 0.1 }), deco('burntboards', 1130, 0, 150, { w: 160, d: 60, n: 4 }), deco('greatchain', 1190, 0, 485, { len: 300, hook: false }), deco('coalspill', 1480, 0, 440, { w: 90, d: 60, n: 9 }));
    thing('sidegate', 'blockstack', 1500, 0, 150, { nx: 3, ny: 2, mat: 'sootstone', tint: [0.66, 0.64, 0.72] }, 110, 46, 46); mark('puddle', 1230, 210, 95, 44, 0); mark('puddle', 1440, 235, 60, 26, 0); mark('crack', 1370, 400, 120, 50, 0); mark('ash', 1020, 380, 110, 60, 0);
  } else {
    thing('sidegate', 'blockstack', 1500, 0, 150, { nx: 3, ny: 3 }, 110, 46, 60); thing('sidegate', 'fortlamp', 1160, 0, 440, { h: 158 }, 14, 14, 120); thing('sidegate', 'mortartrough', 1010, 0, 420, {}, 96, 54, 24);
    add('sidegate', deco('sunbanner', 1549, 0, 330, { rot: E }), L(1200, 120, 360, 460, [1, 0.8, 0.56], 0.42), L(1000, 150, 250, 300, [1, 0.82, 0.58], 0.8), L(1400, 210, 280, 460, [1, 0.94, 0.86], 0.55)); mark('straw', 1080, 200, 90, 50, 0); mark('stain', 1010, 370, 70, 34, 0);
  }

  // behind the gate: the way to the scales. Tonight three swords nobody came back for, a lamp that is out; green light falls in from the next room
  if (now) add('gateway', deco('swordrow', 1330, 0, 699, {}), deco('cagelamp', 1500, 0, 640, { h: 176 }), deco('coalspill', 1590, 0, 560, { w: 100, d: 90, n: 12 }), deco('burntboards', 1290, 0, 620, { w: 120, d: 50, n: 3 }), L(1640, 100, 570, 330, GREEN, 1.5)); else add('gateway', deco('swordrow', 1400, 0, 699, {}), deco('cagelamp', 1400, 0, 640, { h: 176 }), L(1400, 150, 600, 320, HONEY, 1.2));

  // ═════════ R4 the scales ═════════ verdigris, two lamps on the beams; great thing: the balance over the door. A gold line leads from each plate to its chain
  if (now) {
    for (const x of [1780, 2240]) add('scale', deco('brassline', x, 0, 398, { to: [0, 200], w: 7 }), deco('cagelamp', x + (x < 2000 ? 96 : -96), 0, 606, { h: 214, lit: true }), L(x, 150, 540, 380, [0.8, 0.86, 0.5], 1.4), L(x, 90, 330, 300, GREEN, 1.5)); add('scale', deco('brassline', 1842, 0, 330, { to: [336, 0], w: 5 }));
    thing('scale', 'ironweight', 1694, 0, 456, { s: 1.2 }, 56, 44, 44); thing('scale', 'ironweight', 1686, 0, 396, { s: 0.8, a: 0.5 }, 40, 32, 34); thing('scale', 'ironweight', 2316, 0, 600, { s: 1.4 }, 66, 50, 50); thing('scale', 'copperboiler', 2300, 0, 170, { side: -1 }, 96, 84, 150); thing('scale', 'ingots', 1700, 0, 170, { mat: 'copper' }, 80, 50, 40);
    add('scale', deco('copperband', 1770, 0, 640, { w: 236, h: 52 }), deco('copperband', 2236, 0, 640, { w: 220, h: 52 }), deco('wallpipes', 2349, 0, 400, { rot: E, w: 300, y0: 150 }), deco('coalspill', 2120, 0, 200, { w: 180, d: 90, n: 14 })); mark('moss', 1700, 420, 70, 70, 0); mark('moss', 2290, 330, 60, 90, 0); mark('stain', 2000, 260, 130, 60, 0); mark('puddle', 2110, 180, 70, 30, 0);
    add('scale', L(2010, 210, 470, 420, [0.7, 0.95, 0.76], 0.9));

    // ═════════ R2 east, the rail ═════════ soot, the glare out of the corridor; great thing: the red still chain that holds the bellows open
    grate('rail', 2200, UP, 1180, 170, 100, 290, 3.4); add('rail', deco('floorgrate', 2470, UP, 1010, { w: 130, d: 84, hot: 0.8 }), deco('tornedge', 1900, UP, 1220, { l: 350, side: -1 }), ...[W, E].map((rot) => deco('tunnelrib', 2690, UP, 812, { rot, w: 172, h: 200, lamp: false }))   /* DRESS: from the rail one saw its open back: a stump and half a bow */, deco('wallpipes', 2599, UP, 1180, { rot: E, w: 400, y0: 150 }), deco('floorcracks', 2060, UP, 1090, { l: 260, a: -0.4, n: 2 }), deco('coalspill', 2330, UP, 1300, { w: 260, d: 110, n: 34, hot: 0.2 }),
      ...(flags.p4_corridor_out ? [L(2680, UP + 80, 800, 420, [0.5, 0.52, 0.66], 0.8)] : [L(2680, UP + 80, 800, 620, EM, 2.6), L(2560, UP + 60, 900, 380, EM, 1.4)]), L(2330, UP + 60, 1330, 260, RED, 0.6), L(1960, UP + 120, 1150, 300, RED, 0.5));
    thing('rail', 'coalheap', 2420, UP, 1352, { w: 130, d: 66, hot: 0.12 }, 124, 60, 34); thing('rail', 'fortrubble', 2016, UP, 1328, { flip: true, tint: [0.44, 0.36, 0.36] }, 190, 96, 60); thing('rail', 'greatbellows', 2530, UP, 1130, { rot: E, open: 1 }, 104, 190, 120); mark('scorch', 2540, 840, 110, 70, UP); mark('ash', 2140, 960, 130, 60, UP); mark('ash', 2300, 1100, 110, 70, UP); mark('scorch', 2010, 1250, 90, 90, UP);
  }

  // ═════════ R7 as the hub sees it ═════════ the furnace's mouth, the anvil dark before it, the anchor bell; tonight red and dead still, and the floor of the arena is cold grey iron: the captain is the one crimson thing on it
  const z7 = F.furnace[1]; add('deep', deco('greatfurnace', AX, DN, z7, { h: 520, coals: now ? 0 : dead ? 0.22 : 1 }), deco('ironround', AX, DN, AZ, { r: 300, ...(now ? { seams: 0 } : {}) }), L(AX, DN + 100, 2600, now ? 560 : 900, now ? RED : COPPER, now ? (flags.p4_forge_rung ? 0.3 : 2.8) : dead ? 0.7 : 1.35), L(AX, DN + 60, now ? 2440 : 2330, now ? 340 : 480, now ? RED : COPPER, dead || flags.p4_forge_rung ? 0.3 : now ? 1.2 : 0.55), L(AX, DN + 90, 2215, 340, now ? [0.8, 0.84, 1] : HONEY, now ? 1.3 : 0.8), ...(now && !flags.p4_forge_rung ? [L(AX, DN + 40, 2430, 260, [1, 0.32, 0.14], 2)] : []));
  if (now) add('furnace', deco('firebed', 1500, DN, 2556, { w: 440, d: 92, h: 15, hot: flags.p4_gareth_sent ? 0.3 : 1 }));   // (in the chunk of the flames that stand on it: from the rail neither is seen)
  if (now) add('deep', deco('floorcracks', 1500, DN, 2470, { l: 420, a: 0.05, n: 3, k: 0.4 }), L(1080, DN + 190, 2060, 560, [0.5, 0.58, 0.82], 1.5), L(1930, DN + 190, 2060, 560, [0.5, 0.58, 0.82], 1.5));
  else {
    // ═════════ R7 that night ═════════ orange and loud: copper on the walls, lamps in rows, steam, metal that runs
    add('deep', deco('slagchannel', 1244, DN, 2532, { l: 170, run: !dead, mould: true }), L(1215, DN + 40, 2500, 300, COPPER, dead ? 0.15 : 0.7), ...[960, 2040].flatMap((x) => [1700, 1960, 2220, 2480].map((z) => L(x, DN + 170, z, 330, HONEY, dead ? 0.62 : 1.15))));
    thing('furnace', 'greatbellows', 1120, DN, 2640, { side: 1, open: 0.6 }, 190, 90, 120); thing('furnace', 'coalheap', 1792, DN, 2636, { w: 150, d: 96, h: 60, shovel: true }, 140, 80, 50); thing('furnace', 'smithbench', 1980, DN, 2620, {}, 190, 96, 90); thing('furnace', 'copperboiler', 958, DN, 2600, { side: -1, r: 52, h: 180 }, 104, 96, 180);
    thing('furnace', 'greatgrind', 1010, DN, 2040, {}, 90, 50, 70); thing('furnace', 'smithanvil', 1290, DN, 2360, { hot: !dead }, 70, 46, 60); thing('furnace', 'quenchbucket', 1370, DN, 2390, { dip: true }, 34, 30, 40); thing('furnace', 'ingots', 1930, DN, 1580, { n: 9, mat: 'copper' }, 90, 56, 44); thing('furnace', 'mugbench', 1180, DN, 1560, {}, 130, 26, 40); thing('furnace', 'hearthpot', 1330, DN, 2098, {}, 84, 50, 44);
    add('furnace', ...[960, 2040].flatMap((x) => [1700, 1960, 2220, 2480].map((z) => deco('cagelamp', x, DN, z, { h: 176, l: 420 }))), deco('wallpipes', 901, DN, 2050, { rot: W, w: 290, y0: 150 }), deco('wallpipes', 2099, DN, 2330, { rot: E, w: 420, y0: 150 }), deco('coatpegs', 901, DN, 1900, { rot: W, w: 130, n: 4 }), deco('smithtools', 1200, DN, 2699, { w: 170 }),
      deco('copperband', 901, DN, 1855, { rot: W, w: 700, h: 64 }), deco('copperband', 901, DN, 2546, { rot: W, w: 290, h: 64 }), deco('copperband', 2099, DN, 2380, { rot: E, w: 600, h: 64 }), deco('copperband', 1090, DN, 2699, { w: 380, h: 64 }), deco('copperband', 1910, DN, 2699, { w: 380, h: 64 }), deco('irontruss', AX, DN + 440, 2400, { w: 1180 }));
    anchors.push({ id: 'boil_w', kind: 'steam', x: 958, y: DN + 308, z: 2600, size: 1.2 }, { id: 'quench_steam', kind: 'steam', x: 1370, y: DN + 44, z: 2386, size: 0.8, until: 'p4_chain_cut' }, { id: 'channel_sparks', kind: 'embers', x: 1215, y: DN + 10, z: 2510, size: 1.2, until: 'p4_chain_cut' });
    if (now) mark('scorch', 1500, 2480, 220, 80, DN); else { mark('ash', 1450, 2650, 90, 34, DN); mark('ash', 1570, 2640, 70, 28, DN); /* DRESS: where people walk and work the bricks are trodden: one clean brick over half the picture */ mark('stain', 1330, 1700, 190, 100, DN); mark('stain', 1700, 1790, 170, 90, DN); mark('ash', 1520, 1760, 130, 60, DN); mark('stain', 1130, 2020, 120, 130, DN); mark('stain', 1830, 2240, 130, 110, DN); mark('ash', 1560, 2470, 150, 60, DN); mark('stain', 1390, 2560, 170, 60, DN); }   // (on the swept bricks of 1697 the big soft ellipse read as the shadow of nothing)
    mark('stain', 1370, 2350, 80, 40, DN); mark('ash', 1800, 2540, 130, 50, DN);
  }
}
