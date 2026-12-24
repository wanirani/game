// WORLD: the forge under the fort, tonight and in 1697 (PIECE 4 sheet 4.2, docs/v2/AREA_FORMAT.md 18). Three levels: the rail +150, the upper rooms 0, the hall of the anchor -300 - counted from the upper rooms, as in the sheet.
// IN THE GAME EVERYTHING STANDS LIFT = 300 HIGHER: the hall 0, the upper rooms 300, the rail 450 (whoever is under y -170 has fallen into a pit: play/tune.js pitY). This file writes the sheet's heights and lifts the finished area at its end (`lifted`).
//   guard   R1 당번방       x 100..800   z 750..1400
//   hub     R2 위층 서쪽    x 900..1600  z 900..1400, with the passage x 870..1170, z 500..900 ; the hole x 1600..1900 (no floor: a fall)
//   sidegate R3 샛문        x 900..1550  z 100..500 ; behind the falling gate (x 1250..1500) a way x 1206..1650, z 500..700 to R4 (it belongs to `hub`)
//   scale   R4 저울방       x 1650..2350 z 100..640, its stair x 1900..2120, z 640..900 up to the rail
//   rail    R2 위층 동쪽    x 1900..2600 z 900..1400, +150, with the foot x 2480..2700, z 720..900 ; the fallen plate z 920..1040 out to x 1588
//   corridor R5 불길 회랑   x 2700..3100 z 700..2400, +150 -> -300
//   cooling R6 식힘방       x 2200..2650 z 1700..2400, -300, and the stair of two flights up to the rail (z 1400..1700)
//   furnace R7 용광로의 닻  x 900..2100  z 1500..2700, -300
// 1697 has R1, R2, R3 and R7 only (`twinPart`), and the great stair hub -> R7 (x 900..1030) that has fallen tonight.
// The plan: floors, walls, doors, lists, people. The things of the rooms and their light: forge_dress.js.
import { D, inChunk, rect } from './gen.js';
import { modelOf } from '../char3d/standins.js';
import { dressForge, TROD } from './forge_dress.js';
import { dressLower } from './forge_lower.js';

export const LIFT = 300;
/** the numbers other files may need (heights as in the sheet: add LIFT for the game's) */
export const FORGE = {
  up: 150, down: -300, hole: [1600, 1900], plate: { x0: 1588, x1: 1900, z0: 920, z1: 1040, y0: 140, y1: 150 }, gate: { x: 1375, z: 500, w: 250, lift: 110, held: 61, open: 172 }, stone: { x: 1218, z: 441, w: 74, d: 70, run: 120, h: 110 },
  anvil: [1500, 2070], bell: [1700, 2345], furnace: [1500, 2860], stair: { x: 900, z: 1460, w: 130, d: 380 }, plates: [2010, 640], pillars: [[1080, 1680], [1920, 1680], [1080, 2480], [1920, 2480]],
};
/** the corridor's way down: [z, height] at every bend; a stair between two heights, flat ground between two equal ones */
export const DESCENT = (() => { const S = [[700, 0], [1065, 0], [1145, 5], [1200, 5], [1264, 9], [1396, 9], [1460, 13], [1580, 13], [1660, 18], [1780, 18], [1892, 25], [1970, 25], [2082, 32], [2215, 32], [2295, 37], [2400, 37]]; return S.map(([z, n]) => [z, 150 - 450 * n / 37, n]); })();
/** the corridor's floor at z, sheet's height */
export const corridorY = (z) => { for (let i = 1; i < DESCENT.length; i++) if (z <= DESCENT[i][0]) { const [a, p] = DESCENT[i - 1], [b, q] = DESCENT[i]; return p + (q - p) * Math.max(0, z - a) / (b - a); } return FORGE.down; };

const BROTHERS = ['rolf', 'ian', 'dit', 'bern', 'loren', 'markus'];
/** where each of the six stands, and which way he looks (his empty armour stays there) */
const POSTS = { rolf: [450, 1180, 0], ian: [1900, 400, 0], dit: [2100, 400, 0], bern: [2300, 1330, 150], loren: [2900, 1520, corridorY(1520)], markus: [3040, 1930, corridorY(1930)] };

export function forge(era = 'now', flags = {}) {
  const now = era === 'now', F = FORGE, UP = F.up, DN = F.down, P = [], anchors = [], decals = [], add = (chunk, ...parts) => P.push(...inChunk(chunk, parts.flat()));
  const S = [0, -1], N = [0, 1], E_ = [1, 0], W_ = [-1, 0], EM = [1, 0.42, 0.16], RED = [1, 0.2, 0.09], HONEY = [0.9, 0.62, 0.34], COLD = [0.55, 0.62, 0.9], WHITE = [0.8, 0.9, 1];
  const L = (x, y, z, r, c, i) => ({ t: 'light', x, y, z, r, c, i }), deco = (mesh, x, y, z, o = {}) => ({ t: 'deco', mesh, x, y, z, ...o });
  const floor = (x, z, w, d, y = 0, mat = 'ironfloor', o = {}) => ({ t: 'floor', x, z, w, d, y, mat: 'stone', ...o, kit: { mat, cell: 100, ends: false, ...o.kit } });
  const wall = (x, z, w, d, faces, o = {}) => ({ t: 'wall', x, z, w, d, h: o.h ?? 300, y: o.y ?? 0, mat: 'stone', kit: { style: 'rubble', lower: o.mat ?? 'ironwall', faces, plinth: 0, plain: true, cell: o.cell ?? 150 } });
  const low = (x, z, w, d, y = 0, faces = 'F') => ({ t: 'wall', x, z, w, d, h: 40, y, collideH: 900, mat: 'stone', kit: { style: 'low', lower: 'sootstone', faces, coping: true, cell: 120 } });   // every south wall: 40 high to the eye, shut to the body
  const shut = (x, z, w, d, o = {}) => ({ t: 'blocker', x, z, w, d, y: -400, h: 1600, ...o }), solid = (x, z, w, d, y = 0, h = 200) => ({ t: 'blocker', x, z, w, d, y: y - 20, h: h + 20 });
  const stairs = (x, z, w, d, dir, y, h, steps, mat = 'ironfloor') => ({ t: 'stairs', x, z, w, d, h, y, dir, steps, mat: 'stone', kit: { mat, tread: mat } });

  // ── R1 the guard room: from the yard's stair in the south to the still fire in the east door ──
  const G1 = now ? 'sootstone' : 'fieldstone', iron = (o = {}) => ({ kit: { cell: 50, ...o } });   // (a light grid of 50: the ways in the soot are drawn on it, env/skins.js GROUNDS.forge_*)
  add('guard', floor(100, 750, 700, 650, 0, now ? 'cellar' : 'planks', iron()), stairs(380, 675, 160, 75, 'z-', 0, 60, 5, 'sootstone'), low(64, 714, 316, 36), low(540, 714, 336, 36), low(344, 636, 36, 78), low(540, 636, 36, 78), shut(344, 636, 232, 39),
    wall(60, 750, 40, 650, 'R', { mat: G1 }), wall(60, 1400, 840, 40, 'F', { mat: G1 }), wall(800, 750, 100, 330, 'LRF', { mat: G1 }), wall(800, 1230, 100, 170, 'LRF', { mat: G1 }),
    deco('rosterstone', 450, 0, 1396), solid(330, 1330, 240, 70, 0, 280));

  // ── R2 west: the passage with the three grates, the hall over the anvil ──
  const G2 = now ? 'ironwall' : 'oldbrick', G2F = now ? 'ironfloor' : 'oldbrick', walk = now ? {} : { strips: [{ z0: 180, z1: 330, mat: 'ironfloor' }] };
  add('hub', floor(800, 1080, 100, 150, 0, 'ironfloor', iron()), floor(870, 500, 300, 400, 0, now ? 'slabs' : 'oldbrick', iron({ strips: now ? [90, 210, 330].map((z) => ({ z0: z - 26, z1: z + 26, mat: 'ironfloor' })) : [{ x0: 90, x1: 210, mat: 'ironfloor' }] })), floor(900, 900, 700, 500, 0, G2F, iron(walk)), wall(834, 500, 66, 250, 'R', { mat: G2 }), wall(834, 750, 36, 150, 'R', { mat: G2 }), low(1206, 864, 694, 36), wall(860, 900, 40, 180, 'R', { cell: 200, mat: G2 }),
    deco('fallgrate', 960, 0, 590, { w: 170, only: 'frame' }),
    L(1080, 240, 1080, 560, now ? [0.75, 0.5, 0.46] : HONEY, 0.8), deco('candles', 1290, 0, 960, { light: { r: 190, i: 1.15, y: 24 } }));
  // its north edge looks down into the hall of the anchor: a rail, and nobody over it. Tonight it runs on over the hole; that night the great stair goes down at its west end
  if (now) add('hub', deco('ironrail', 1250, 0, 1394, { w: 700 }), shut(860, 1400, 1040, 30, { y: -100, h: 1200 }), L(1750, 60, 1150, 420, RED, 0.6));
  else add('hub', floor(900, 1400, 200, 60, 0, G2F, iron()), deco('ironrail', 1350, 0, 1394, { w: 500 }), shut(1100, 1400, 540, 30, { y: -100, h: 1200 }), deco('ironrail', 1094, 0, 1430, { w: 60, rot: -90 * D }), shut(1100, 1400, 20, 90, { y: -100, h: 1200 }), wall(860, 1400, 40, 60, 'R', { mat: G2 }), shut(1030, 1460, 90, 20, { y: -100, h: 1200 }),
    wall(1600, 900, 40, 500, 'L', { h: 300, mat: G2 }), L(990, 120, 1560, 520, HONEY, 1.2));
  // the way behind the falling gate
  const G3 = now ? 'sootstone' : 'fortstone', white = now ? {} : { tint: [0.88, 0.89, 0.95] };   // that night: new pale ashlar, finished a week ago
  const w3 = (x, z, w, d, f) => { const q = wall(x, z, w, d, f, { mat: G3 }); return { ...q, kit: { ...q.kit, ...white } }; };
  add('gateway', deco('fallgrate', 1095, 0, 710, { w: 140, only: 'frame' }), deco('fallgrate', 960, 0, 830, { w: 170, only: 'frame' }));   // the two north frames go with the gateway: in the hub they would stand before the eye
  add('gateway', w3(1170, 540, 36, 360, 'LR'), w3(1206, 700, 444, 40, 'F'), L(1420, 130, 610, 380, now ? COLD : HONEY, 0.8)); if (!now) add('gateway', w3(1610, 500, 40, 200, 'L'));

  // ── R3 the side gate ──
  add('grounds', floor(900, 100, now ? 750 : 710, 400, 0, now ? 'slabs' : 'fortstone', iron()), floor(1206, 500, now ? 444 : 404, 200, 0, now ? 'slabs' : 'fortstone', iron()));   // (the floors of R3 and R4 stay where the rooms' walls are taken away: a man sits on the edge of one)
  add('grounds', { t: 'floor', x: -500, z: -460, w: 1364, d: 1174, y: -110, walk: false, mat: 'stone', kit: { mat: 'slabs', cell: 230, ends: false, tint: now ? [0.27, 0.24, 0.28] : [0.24, 0.2, 0.17] } });   // the hill before the guard room: rock, not a black hole beside the gate room
  // MEND: the same rock before the south walls of R3 and R4 (that night also where R4 is not built yet: the side gate stood on a black field), and tonight before the foot of the rail
  add('grounds', { t: 'floor', x: 864, z: -460, w: now ? 2536 : 1700, d: now ? 524 : 1160, y: -110, walk: false, mat: 'stone', kit: { mat: 'slabs', cell: 230, ends: false, tint: now ? [0.27, 0.24, 0.28] : [0.15, 0.125, 0.11] } });
  if (now) for (const [x, z, w, d] of [[2386, 64, 1014, 616], [2156, 680, 1244, 210]]) add('rail', { t: 'floor', x, z, w, d, y: 40, walk: false, mat: 'stone', kit: { mat: 'slabs', cell: 230, ends: false, tint: [0.18, 0.165, 0.2] } });
  add('sidegate', low(864, 64, 726, 36), w3(864, 100, 36, 400, 'R'), w3(1550, 64, now ? 100 : 40, 436, now ? 'LRF' : 'LF'), L(1300, 240, 300, 620, now ? COLD : HONEY, now ? 0.7 : 0.6));
  add('sidegate', deco('rockface', 1240, -60, 1490, { w: 920, h: 300, warm: !now }));   // seen only from R3, through the gateway and over the hub: without it a black hole stands there (R7 is not in the world then)
  if (!now) add('furnace', deco('rockground', 2742, DN + 240, 1760, { w: 1200, d: 2200, k: 1.2 }), deco('rockground', 1900, DN - 20, 1070, { w: 500, d: 740, k: 1.2 }));   // MEND: the same beside the great hall's east wall, only seen (no solid)
  if (!now) for (const [x, z, w, d] of [[1650, 700, 1610, 740], [2170, 1440, 1090, 640]]) add('sidegate', { t: 'floor', x, z, w, d, y: -110, walk: false, mat: 'stone', kit: { mat: 'slabs', cell: 230, ends: false, tint: [0.15, 0.125, 0.11] } });   // MEND: and the hill to the east of it, seen over the long wall; it is a solid, so it must stay outside the great hall (x < 2140, z > 1460)
  add('gatewall', w3(1170, 500, 24, 40, 'F'), w3(1556, 500, 54, 40, 'F'), deco('gatehouse', F.gate.x, 0, 524, { w: F.gate.w, d: 20 }), solid(1194, 514, 56, 26, 0, 700), solid(1500, 514, 56, 26, 0, 700));
  // three heights: on his back (its lowest band lies in his fists at 110, the points beside his head), on the stone (points at 107), new and drawn up (172)
  add('sidegate', deco('fallgate', F.gate.x, now ? (flags.p4_seat_stone ? F.gate.lift - 3 : F.gate.held) : F.gate.open, 508, { w: F.gate.w - 8, chain: 60, light: true }));

  // ── R7 the hall of the anchor: `deep` is what the hub and the rail see of it from above, `furnace` the rest ──
  const pillar = ([x, z]) => [deco('forgepillar', x, DN, z, { r: 30 }), solid(x - 37, z - 37, 74, 74, DN, 400)];   // thinner than its body (r 40 hid a whole man at the east door)
  add('deep', now ? { t: 'floor', x: 300, z: 1440, w: 560, d: 1260, y: 112, walk: false, mat: 'stone', kit: { mat: 'sootstone', cell: 210, ends: false, tint: [0.6, 0.56, 0.56] } } : deco('rockground', 580, DN + 412, 2070, { w: 560, d: 1260, k: 0.8 }), wall(860, now ? 1400 : 1460, 40, now ? 100 : 40, now ? 'R' : 'FR', { y: DN, h: 410, mat: now ? 'sootstone' : 'oldbrick', cell: 200 }), now ? wall(300, 1440, 560, 16, 'F', { y: DN, h: 410, mat: 'sootstone', cell: 200 }) : deco('darkfront', 300, DN, 1459, { w: 562, h: 412 }));   // the hill beside the hall: rock, not a black hole
  const [AX, AZ] = F.anvil, G7 = now ? 'sootstone' : 'oldbrick', G7F = now ? 'ironfloor' : 'oldbrick';
  add('deep', floor(900, 1500, 1200, 1200, DN, G7F, { kit: { cell: 60, ...(now ? {} : { strips: [{ x0: 530, x1: 670, z0: 0, z1: 200, mat: 'ironfloor' }, { x0: 900, z0: 430, z1: 570, mat: 'ironfloor' }] }) } }), wall(860, 1500, 40, 1200, 'R', { y: DN, h: 420, mat: G7, cell: 200 }), wall(2100, 1500, 40, 430, 'L', { y: DN, h: 420, mat: G7, cell: 200 }), wall(2100, 2070, 40, 630, 'L', { y: DN, h: 420, mat: G7, cell: 200 }), wall(2100, 1930, 40, 140, 'L', { y: DN + 232, h: 188, mat: G7, cell: 200 }), deco('oakframe', 2120, DN, 2000, { w: 122, h: 219, d: 40, tint: now ? [0.3, 0.24, 0.23] : [0.7, 0.47, 0.28] }), wall(860, 2700, 430, 40, 'F', { y: DN, h: 700, mat: G7, cell: 200 }), wall(1710, 2700, 430, 40, 'F', { y: DN, h: 700, mat: G7, cell: 200 }), wall(1290, 2860, 420, 40, 'F', { y: DN, h: 700, mat: G7, cell: 200 }), wall(1250, 2700, 40, 200, 'R', { y: DN, h: 700, mat: G7, cell: 200 }), wall(1710, 2700, 40, 200, 'L', { y: DN, h: 700, mat: G7, cell: 200 }), floor(1290, 2700, 420, 160, DN, now ? 'slabs' : 'oldbrick'),
    deco('greatanvil', AX, DN, AZ), solid(AX - (now ? 75 : 90), AZ - (now ? 45 : 66), now ? 150 : 180, now ? 90 : 132, DN, 60), solid(1290, 2560, 420, 300, DN, 700), L(AX, DN + 260, 2000, 760, now ? [0.62, 0.72, 0.96] : HONEY, now ? 1.35 : 0.9), ...F.pillars.filter(([, z]) => z > 2000).flatMap(pillar));
  add('furnace', low(now ? 860 : 1030, 1464, now ? 1280 : 1110, 36, DN),
    ...F.pillars.filter(([x, z]) => z < 2000 && now).flatMap(pillar), L(AX, DN + 160, 1640, 560, now ? [0.56, 0.66, 0.9] : HONEY, 0.8));
  add('furnace', deco('nearwall', now ? 900 : 1042, DN, 1501, { w: now ? 1200 : 1058, h: 520, lamps: now ? [330, 870] : [190, 530, 870] }), L(1300, DN + 190, 1520, 330, now ? [0.5, 0.56, 0.8] : HONEY, now ? 0.5 : 0.7), L(1800, DN + 190, 1520, 330, now ? [0.5, 0.56, 0.8] : HONEY, now ? 0.5 : 0.7));   // only a film that looks back sees it
  if (!now) add('furnace', stairs(F.stair.x, F.stair.z, F.stair.w, F.stair.d, 'z-', DN, 300, 20), deco('stairback', F.stair.x, DN, F.stair.z, { w: F.stair.w, d: F.stair.d, h: 300, n: 20 }), deco('stairstring', F.stair.x, DN, F.stair.z, { w: F.stair.w, d: F.stair.d, h: 300, n: 20 }), solid(1030, 1460, 12, 300, DN, 360), wall(2140, 1890, 40, 220, 'L', { y: DN, h: 300, mat: G7 }), floor(2100, 1930, 40, 140, DN), shut(860, 1460, 40, 40, { y: -100, h: 1200 }));   // (its last 80 px are low enough to step off sideways)

  if (now) {
    // ── R4 the scale room and its stair ──
    const PX = F.plates[0];
    add('grounds', floor(1650, 100, 700, 540, 0, 'ironfloor', iron({ strips: [{ x0: 260, x1: 460, z0: 400, mat: 'slabs' }, { x0: 0, x1: 260, z0: 400, z1: 540, mat: 'slabs' }] })));
    add('scale', low(1614, 64, 772, 36), wall(2350, 100, 36, 540, 'L'), wall(1610, 500, 40, 5, 'L'), wall(1610, 635, 40, 65, 'LRF'), deco('sunplate', 1780, 0, 330, { plate: false }), deco('sunplate', 2240, 0, 330, { plate: false }),
      L(2000, 260, 360, 620, [0.6, 0.72, 0.6], 0.6));
    add('scalewall', wall(1650, 640, PX - 110 - 1650, 40, 'F'), wall(PX + 110, 640, 2386 - PX - 110, 40, 'F'), deco('scaledoor', PX, 0, 676, { through: true }), L(PX, 170, 800, 300, RED, 1.2));
    add('rail', stairs(1900, 680, 220, 220, 'z+', 0, UP, 14), floor(1900, 640, 220, 40), low(1864, 680, 36, 220, 0, 'FR'), low(2120, 680, 36, 184, 0, 'FL'), shut(2120, 860, 36, 40));
    // ── R2 east: the rail over the hole, the foot of the corridor, the fallen plate ──
    add('rail', deco('rockface', 3250, DN, 2700, { w: 2200, h: 960, red: 0.7 }));   // behind the rail and the corridor: rock, not a black field
    add('rail', floor(1900, 900, 700, 500, UP, 'ironfloor', { thick: 190, ...iron() }), floor(2480, 720, 220, 180, UP, 'ironfloor', { thick: 190, ...iron() }), floor(2600, 900, 64, 0.5, UP), low(2156, 864, 324, 36, UP), low(2444, 720, 36, 144, UP, 'FR'), low(2444, 684, 256, 36, UP), wall(2600, 900, 40, 500, 'L', { y: UP }), wall(2600, 896, 100, 6, 'F', { y: UP }), { t: 'floor', x: 2140, z: 2476, w: 1000, d: 600, y: 40, walk: false, mat: 'stone', kit: { mat: 'sootstone', cell: 210, ends: false, tint: [0.6, 0.56, 0.56] } }, wall(2140, 2476, 1000, 16, 'F', { y: DN, h: 338, mat: 'sootstone', cell: 210 }),
      deco('ironrail', 2190, UP, 1394, { w: 580 }), shut(1900, 1400, 580, 20, { y: -100, h: 1200 }), deco('ironrail', 1906, UP, 1330, { w: 140, rot: 90 * D }), shut(1888, 1260, 12, 140, { y: 0, h: 900 }), shut(1888, 900, 12, 20, { y: 0, h: 900 }),
      ...[0, 1, 2, 3].map((i) => floor(1588 + i * 78, 920, 78, 120, [140, 143, 146, 149][i], 'ironfloor', { thick: 12, kit: { cell: 80, skirt: false } })), deco('fallenplate', 1744, UP - 8, 980, { w: 312, d: 120, y0: -1, y1: -11 }),
      L(2200, UP + 220, 1100, 620, [0.85, 0.5, 0.4], 0.7));
    // ── the stair rail -> R6: down to the west, a landing, back to the east ──
    add('stairhi', floor(2480, 1400, 120, 145, UP, 'ironfloor', { thick: 460 }), stairs(2240, 1425, 240, 120, 'x+', -75, 225, 15), shut(2600, 1400, 20, 160, { y: -100 }), low(2240, 1400, 240, 25, -75), low(2480, 1545, 120, 12, UP, 'F'), shut(2240, 1545, 240, 25, { y: DN, h: 1200 }));
    add('cooling', floor(2150, 1400, 90, 290, -75, 'ironfloor', { thick: 240 }), stairs(2240, 1570, 240, 120, 'x-', DN, 225, 15), floor(2480, 1570, 120, 130, DN), shut(2480, 1557, 120, 13), wall(2110, 1400, 40, 290, 'R', { y: DN, h: 460, mat: G7 }), shut(2150, 1380, 90, 20), wall(2240, 1690, 240, 10, '', { y: DN, h: 40, mat: G7 }), shut(2600, 1557, 20, 143),
      // ── R6 the cooling room ──
      floor(2200, 1700, 450, 700, DN), floor(2100, 1930, 100, 140, DN), low(2160, 1664, 80, 36, DN), low(2240, 1690, 240, 10, DN), low(2600, 1664, 100, 36, DN), wall(2160, 1700, 40, 230, 'R', { y: DN, mat: G7 }), wall(2160, 2070, 40, 330, 'R', { y: DN, mat: G7 }), wall(2160, 1930, 40, 140, 'R', { y: DN + 232, h: 68, mat: G7 }), wall(2160, 2400, 540, 40, 'F', { y: DN, mat: G7 }), wall(2650, 1700, 14, 590, 'L', { y: DN, mat: G7 }),
      floor(2650, 2295, 50, 105, DN), deco('candles', 2260, DN, 1770, { light: { r: 190, i: 1.15, y: 24 } }), L(2430, DN + 90, 2200, 460, [0.45, 0.75, 1], 1.1), L(2400, DN + 220, 1850, 520, [0.5, 0.74, 1.1], 1), L(2540, DN + 120, 1620, 300, [0.5, 0.74, 1.1], 0.8));
    // ── R5 the corridor of fire: level where a vent or a post is, steps between ──
    const dark = (q) => ({ ...q, kit: { ...q.kit, tint: [0.5, 0.43, 0.46] } }), ch = flags.p4_corridor_out ? 0.12 : 0.9;   // black iron: only the fire colours it
    for (let i = 1; i < DESCENT.length; i++) {
      const [z0, y0, n0] = DESCENT[i - 1], [z1, y1, n1] = DESCENT[i], d = z1 - z0;
      add('corridor', n0 === n1 ? floor(2700, z0, 400, d, y0, 'ironfloor', { thick: 60 }) : stairs(2700, z0, 400, d, 'z-', y1, y0 - y1, n1 - n0));
      if (n0 === n1) { const a = i === 1 ? z0 : (DESCENT[i - 2][0] + z0) / 2, b = i === DESCENT.length - 1 ? z1 : (z1 + DESCENT[i + 1][0]) / 2; add('corridor', dark(wall(3100, a, 40, b - a, 'L', { y: y0 - 40, h: 300 }))); const a2 = Math.max(a, 900), b2 = Math.min(b, 2295); if (b2 > a2) add('corridor', dark(wall(2664, a2, 36, b2 - a2, 'R', { y: y0 - 40, h: 300 }))); }
    }
    if (!flags.p4_chain_cut) add('corridor', { ...solid(2700, 975, 400, 50, UP, 420), part: 'whole_fire' });   // the first fire stands without a pause: whoever rolls into it is stopped in it and thrown back (nobody is in the corridor before the chain is cut)
    add('corridor', low(2700, 664, 440, 36, UP), dark(wall(2700, 2400, 440, 40, 'F', { y: DN })), ...[1000, 1330, 1720, 2150].flatMap((z) => [deco('firevent', 2800, corridorY(z), z, { hot: ch }), deco('firevent', 3000, corridorY(z), z, { hot: ch })]), L(2900, DN + 200, 2360, 420, [0.6, 0.5, 0.5], 0.6));
  }

  dressForge({ now, UP, DN, F, add, deco, L, solid, anchors, decals, flags });
  dressLower({ now, UP, DN, F, add, deco, L, solid, anchors, decals, flags, corridorY });

  // ── who wakes where ──
  const E = (kind, x, z, group, o = {}) => ({ kind, x, z, group, wake: 'trigger', ...o }), B = (id, group, face, o = {}) => E('ember_knight', POSTS[id][0], POSTS[id][1], group, { brother: id, face, ...o }), up = !!flags.p4_seat_stone;
  const enemies = now ? [
    ...(flags.p4_rolf_sent ? [] : [B('rolf', up ? 'rolf_again' : 'post_rolf', N)]),
    ...[[960, 200], [960, 300], [1010, 250], [1010, 340]].map(([x, z], i) => E('skeleton_soldier', x, z, 'gate_rush', { yard: true, face: E_, ...(i === 2 ? { goes: 'bran' } : {}) })),
    ...[[950, 160], [950, 340], [1010, 200], [1010, 300]].map(([x, z]) => E('skeleton_soldier', x, z, 'gate_rush', { yard: true, wave: 1, left: 0, face: E_ })), ...[[1000, 200], [1080, 300], [1200, 200], [1300, 300]].map(([x, z]) => E('bat', x, z, 'gate_rush', { yard: true, wave: 2, left: 0, face: E_ })),
    ...[[1020, 180], [1020, 320], [950, 330]].map(([x, z], i) => E('skeleton_soldier', x, z, 'gate_rush', { yard: true, wave: 3, left: 0, face: E_, ...(i === 1 ? { goes: 'bran' } : {}) })), E('skeleton_mage', 940, 250, 'gate_rush', { yard: true, wave: 3, left: 0, face: E_ }),
    ...[[950, 260], [956, 330], [1010, 280], [1010, 350]].map(([x, z]) => E('skeleton_soldier', x, z, 'coal_bones', { face: E_, close: true })),
    ...(flags.p4_ian_sent ? [] : [B('ian', 'post_twins', W_, { yard: true })]), ...(flags.p4_dit_sent ? [] : [B('dit', 'post_twins', E_, { yard: true })]),
    ...(flags.p4_bern_sent ? [] : [B('bern', 'post_bern', S, { yard: true }), E('chain_smith', 2080, 960, 'post_bern', { yard: true, wave: 1, after: 'ember_knight', face: E_ })]),
    ...[[1680, 960], [1680, 1240], [1750, 1100], [1820, 980], [1820, 1260], [1740, 1000], [1740, 1200]].map(([x, z], i) => E('bat', x, z, 'gap_bats', { air: LIFT, face: W_, ...(x === 1680 || i === 2 ? { wave: 1, left: 1 } : {}) })),
    ...(flags.p4_corridor_out ? [] : [...[0, 1, 2, 3, 4].map((i) => E('skeleton_soldier', 2760 + i * 70, 1172, 'corridor_bones', { face: S, rise: true })), ...(flags.p4_loren_sent ? [] : [B('loren', 'post_loren', S)]), ...(flags.p4_markus_sent ? [] : [B('markus', 'post_markus', W_)]),
      ...[2130, 2175].flatMap((z) => [2790, 2900, 3010].map((x) => E('skeleton_soldier', x, z, 'fire_bones', { face: S })))]),
    ...(flags.p4_gareth_sent ? [] : [E('gareth', AX, AZ + 110, 'captain', { boss: true, face: S })]),
  ] : [
    ...[[960, 200], [960, 330], [1050, 260], [1040, 170]].map(([x, z], i) => E('skeleton_soldier', x, z, 'side_dead', { face: E_, ...(i > 2 ? { wave: 1, left: 1 } : {}) })), ...[[1330, 380], [1430, 380], [1380, 300]].map(([x, z]) => E('bat', x, z, 'side_dead', { wave: 1, left: 1, face: S })),
    E('gravekeeper_armor', 1000, 1430, 'stair_armor', { yard: true, face: S }),
    ...[[944, 2300], [2046, 2010]].map(([x, z]) => E('plague_corpse', x, z, 'forge_dead', { wave: 1, face: x < 1500 ? E_ : W_ })), E('skeleton_mage', 1240, 2560, 'forge_dead', { wave: 2, face: S }),   // (all of them wait unseen: nobody dead stands in the arch while the smith jokes)
    ...(flags.p4_chain_cut ? [] : [...[[950, 2250], [950, 2350], [2040, 2000], [2040, 2060]].map(([x, z]) => E('plague_corpse', x, z, 'chain_waves', { yard: true, face: x < 1500 ? E_ : W_ })), ...[[2040, 1960], [2040, 2050], [950, 2300], [950, 2360]].map(([x, z], i) => E('plague_corpse', x, z, 'chain_waves', { yard: true, wave: 1, left: 1, face: x < 1500 ? E_ : W_, ...(i === 1 ? { goes: 'smith' } : {}) })), ...[[2040, 1950], [950, 2310]].map(([x, z], i) => E('plague_corpse', x, z, 'chain_waves', { yard: true, wave: 2, left: 1, face: x < 1500 ? E_ : W_, ...(i ? {} : { goes: 'smith' }) })),
      E('chain_smith', 1000, 2250, 'chain_waves', { yard: true, wave: 1, left: 1, face: E_ }), E('chain_smith', 1990, 2000, 'chain_waves', { yard: true, wave: 2, left: 1, face: W_ })]),
    // (never on a spot of the chain's three waves: the night remembers its dead by kind and place, and five of the six lay dead before anybody had come to the door)
    ...[[2034, 1950], [2034, 2000], [2034, 2050]].map(([x, z], i) => E('plague_corpse', x, z, 'door_dead', { yard: true, face: W_, ...(i ? {} : { goes: 'osvin' }) })), ...[[956, 2240], [956, 2300], [956, 2360]].map(([x, z], i) => E('plague_corpse', x, z, 'door_dead', { yard: true, wave: 1, left: 0, face: E_, ...(i ? {} : { goes: 'osvin' }) })), E('gravekeeper_armor', 1990, 2100, 'door_dead', { yard: true, wave: 2, left: 0, face: W_ }),
  ];

  // ── the parts that a flag moves ──
  const row = (id, mesh, x, y, z, flag, from, to, move, secs, sound, solidIn, o = {}) => ({ id, mesh, x, y, z, rot: 0, d: 20, flag, from, to, move, secs, sound, solid: { from: solidIn[0], to: solidIn[1] }, ...o });
  const [BX, BZ] = F.bell, ST = F.stone, NO = [false, false];
  // the seven plates lie on the roster stone's front: the same places as env/iron.js rosterstone gives them (w 210, h 236)
  const pw = 84, ph = pw * 88 / 240, gap = (236 - 46 - 4 * ph) / 4, plateAt = (i) => { const [cx, cy] = [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]][i]; return [450 + (cx - 0.5) * (pw + 10), 236 - 14 - gap * 0.5 - cy * (ph + gap) - ph - 2.4]; };
  const both = [
    ...(now && !up ? [] : [row('seat', 'gatestone', ST.x + ST.w / 2, 0, 493, 'p4_seat_stone', now ? 'nothing' : 'beside the gate', 'under the gate', 'slide', 0.7, 'slab_slide', [!now, true], { w: ST.w, h: ST.h, d: 40, slide: [ST.run, 0, 0], collideH: 110, box: { x0: ST.x + (up ? ST.run : 0), x1: ST.x + ST.w + (up ? ST.run : 0), z0: ST.z, z1: ST.z + ST.d }, chunk: 'grounds' })]),
    row('anchor_rope', 'forgebell', BX, DN + 190, BZ, 'p4_osvin_rung', 'at rest', 'it swings and dies away', 'ring', 9, null, NO, { w: 110, h: 132, d: 30, pivot: 124, look: { state: now ? 'dead' : 'rope' }, chunk: 'deep' }),
  ];
  const changing = now ? [...both,
    row('still_fire', 'stillfire', 850, 0, 1155, 'p4_hall_thaw', 'red, still, solid', 'burnt out', 'shrink', 1.4, 'thaw_fire', [true, false], { rot: 90 * D, w: 150, h: 150, box: { x0: 826, x1: 874, z0: 1080, z1: 1230 }, look: { n: 9 }, keys: [0, 1], chunk: 'guard' }),
    row('scale_in', 'fortleaves', 1636, 0, 570, 'p4_rolf_sent', 'locked', 'open inward', 'swing', 0.8, 'portcullis', [true, false], { rot: 90 * D, w: 130, h: 172, box: { x0: 1624, x1: 1648, z0: 505, z1: 635 }, chunk: 'scale' }),
    row('scale_door', 'scaleleaves', F.plates[0], 0, 672, 'p4_scale_open', 'shut', 'up on its chains', 'slide', 1.2, 'portcullis', [true, false], { w: 220, h: 210, d: 24, slide: [0, 196, 0], chunk: 'scalewall' }),
    row('scale_beam', 'greatscales', F.plates[0], 0, 634, 'p4_scale_open', 'leans', 'level', 'none', 1.6, null, NO, { w: 460, h: 320, look: { only: 'beam' }, chunk: 'scalewall' }),
    row('count_chain', 'chainline', 1750, 520, 1150, 'p4_chain_cut', 'taut, red and still', 'cut, its end hangs over the fallen floor where the whip reaches it', 'slide', 0.8, 'big_chain', NO, { w: 40, h: 300, slide: [0, 380, 0], look: { to: [0, -1040, 0], up: 460, r: 9.5, hot: 0.42, beat: 1, eyes: false }, chunk: 'rail' }),
    row('corridor_fire', 'stillfire', 2900, corridorY(2150), 2150, 'p4_corridor_out', 'breathing fire', 'dark', 'shrink', 1.6, 'valve', NO, { w: 380, h: 120, look: { n: 14 }, keys: [0, 1], chunk: 'corridor' }),
    row('valve', 'valvewheel', 2900, DN, 2398, 'p4_corridor_out', 'open', 'shut', 'shrink', 1.6, null, NO, { w: 160, h: 200, chunk: 'corridor' }),
    row('cool_door', 'fallgate', 2540, DN, 1682, 'p4_cool_open', 'fallen', 'up', 'slide', 1, 'portcullis', [true, false], { w: 120, h: 150, d: 20, collideH: 900, slide: [0, 130, 0], look: { chain: 40, light: true }, chunk: 'cooling' }),
    row('arena_fire', 'stillfire', AX, DN, 2548, 'p4_gareth_sent', 'it lies before the furnace', 'embers', 'shrink', 2.4, 'quench', NO, { w: 400, h: 112, look: { n: 12 }, keys: [0, 1], chunk: 'furnace' }),
    ...(flags.p4_gareth_sent ? [] : [row('furnace_bed', 'furnacebed', AX, DN, F.furnace[1], 'p4_furnace_awake', 'dead and black', 'its coals are awake', 'none', 0, null, NO, { w: 106, h: 44, chunk: 'furnace' })]),   // the captain's second part: ev6_captain_2 sets the flag
    row('still_red', 'stillfire', AX, DN + 30, 2620, 'p4_forge_rung', 'red and still', 'burnt out', 'shrink', 2, 'thaw_fire', NO, { w: 200, h: 170, look: { n: 11 }, keys: [0, 1], chunk: 'deep' }),
    ...BROTHERS.map((id, i) => { const [x, y] = plateAt(i); return row('plate_' + id, 'watchplate', x, y, 1361.5, `p4_${id}_sent`, 'his name', 'its blank side', 'swing', 0.6, 'plate_turn', NO, { w: pw, h: ph, look: { i }, chunk: 'guard' }); }),
    ...BROTHERS.map((id) => { const [x, z, y] = POSTS[id]; return row('empty_' + id, 'emptyarmour', x, y, z, `p4_${id}_sent`, 'nothing', 'his armour stands empty at his post', 'none', 0, null, [false, true], { w: 34, h: 104, d: 30, collideH: 110, chunk: { rolf: 'guard', ian: 'scale', dit: 'scale', bern: 'rail', loren: 'corridor', markus: 'corridor' }[id] }); }),
  ] : [...both,
    row('count_chain', 'chainline', BX, DN + 330, BZ, 'p4_chain_cut', 'taut from bell to furnace', 'cut', 'slide', 0.8, 'big_chain', NO, { w: 260, h: 60, slide: [60, -300, 0], look: { to: [-150, 150, 300], hot: 0.1, C: 30 }, chunk: 'deep' }),
    row('collar', 'ironcollar', AX, DN + 103.5, AZ, 'p4_clasp_set', 'no seam', 'the square clasp', 'none', 0, null, NO, { w: 50, h: 16, r: 19, chunk: 'deep' }),
  ];

  const cam = (o) => ({ yaw: 0, pitch: 24 * D, dist: 820, lookY: 54, leadX: 0, leadZ: 100, zFollow: 1, tallK: 0.14, ...o });
  const sec = (id, label, x0, x1, z0, z1, c) => ({ id, label, x0, x1, z0, z1, cam: cam(c) });
  const sections = [
    sec('guard', '당번방', 60, 860, 620, 1440, { minX: 380, maxX: 520 }),
    sec('sidegate', '샛문', 860, 1560, 40, 500, { pitch: 21 * D, dist: 800, minX: 1140, maxX: 1310 }),
    ...(now ? [sec('scale', '저울방', 1640, 2400, 40, 900, { pitch: 23 * D, dist: 860, minX: 1960, maxX: 2040 })] : []),
    sec('hub', '위층 서쪽', 860, 1900, 500, 1460, { pitch: 31 * D, dist: 860, lookY: 20, leadZ: 170, minX: 1020, maxX: 1500 }),
    ...(now ? [] : [{ ...sec('stairdown', '큰 계단', 860, 1040, 1460, 1810, { pitch: 27 * D, dist: 900, lookY: 40, leadZ: 170, minX: 1190, maxX: 1300, tallK: 0.2 }), own: true }]),   // the great stair of that night: he walks down into the working hall, the smith's scene begins at its foot (verify2 V5)
    sec('furnace', '용광로의 닻', 860, 2150, 1460, 2780, { pitch: 25 * D, dist: 1000, lookY: 80, minX: 1300, maxX: 1700, tallK: 0.2 }),
    ...(now ? [sec('rail', '위층 동쪽', 1900, 2664, 680, 1552, { pitch: 28 * D, dist: 860, leadZ: 140, minX: 2100, maxX: 2420 }), sec('corridor', '불길 회랑', 2664, 3140, 660, 2440, { dist: 820, minX: 2880, maxX: 2920 }), sec('cooling', '식힘방', 2150, 2664, 1552, 2440, { pitch: 25 * D, dist: 800, minX: 2400, maxX: 2450 })] : []),
  ];
  const H = (x0, x1, z0, z1, ...chunks) => ({ x0, x1, z0, z1, chunks });
  const hide = [
    H(60, 860, 620, 1440, 'grounds', 'scale', 'scalewall', 'rail', 'stairhi', 'corridor', 'cooling', 'furnace', 'deep', 'sidegate', 'gatewall'),
    H(860, 1600, 40, 500, 'rail', 'stairhi', 'corridor', 'cooling', 'furnace', 'deep'),
    H(1600, 2400, 40, 660, 'guard', 'hub', 'stairhi', 'corridor', 'cooling', 'furnace', 'deep', 'gatewall'),
    H(1880, 2140, 660, 900, 'guard', 'hub', 'sidegate', 'gatewall', 'gateway', 'scale', 'scalewall', 'cooling', 'furnace'),
    H(860, 1880, 860, 1460, 'grounds', 'gateway', 'gatewall', 'sidegate', 'scale', 'scalewall', 'stairhi', 'corridor', 'cooling', 'furnace'),   // in the hub itself: the wall of the gateway stands between him and the eye
    H(860, 1200, 500, 1460, 'gatewall', 'sidegate', 'scale', 'scalewall', 'stairhi', 'corridor', 'cooling', 'furnace'), H(1200, 1900, 740, 1460, 'gatewall', 'sidegate', 'scale', 'scalewall', 'stairhi', 'corridor', 'cooling', 'furnace'),
    H(1200, 1600, 500, 740, 'guard', 'gatewall', 'sidegate', 'stairhi', 'corridor', 'cooling', 'furnace'),   // behind the gate: the scale room stands there before he opens its door
    H(860, 2150, 1460, 2780, 'grounds', 'guard', 'hub', 'sidegate', 'gatewall', 'gateway', 'scale', 'scalewall', 'rail', 'stairhi', 'corridor', 'cooling'),
    H(2150, 2700, 1557, 2440, 'grounds', 'guard', 'hub', 'sidegate', 'gatewall', 'gateway', 'scale', 'scalewall', 'rail', 'stairhi', 'corridor', 'furnace', 'deep'),
    H(2700, 3140, 660, 2440, 'grounds', 'guard', 'hub', 'sidegate', 'gatewall', 'gateway', 'scale', 'scalewall', 'cooling', 'furnace', 'deep'),
    H(2150, 2470, 1415, 1557, 'grounds', 'guard', 'hub', 'sidegate', 'gatewall', 'gateway', 'scale', 'scalewall', 'rail', 'furnace'),   // on the upper flight: the rail's floor would hide him
    H(1900, 2700, 680, 1557, 'guard', 'grounds', 'sidegate', 'gatewall', 'gateway', 'scale', 'scalewall', 'furnace'),
  ];
  for (const h of hide) if (!(h.x0 === 2150 && h.x1 <= 2700)) h.chunks.push('coolrock');   // the rock round the cooling room belongs to that room's view alone
  const wait = [['!p4_clasp_set'], ['done:ev6_chain_talk', '!done:ev6_let_go']], spawnAll = {
    default: { x: 460, z: 820, face: N, section: 'guard' }, stair: { x: 460, z: 820, face: N, section: 'guard' }, bell: { x: 1200, z: 1250, face: S, section: 'hub' }, anchor: { x: 1640, z: 2240, face: N, section: 'furnace' },
    ...(now ? { rail: { x: 2010, z: 960, face: N, section: 'rail' }, cooling: { x: 2300, z: 1850, face: N, section: 'cooling' } } : {}),
  };
  const BX2 = 1230, BZ2 = 1318;
  return lifted({
    id: 'forge_' + era, name: '지하 대장간', era, twin: 'forge_' + (now ? 'past' : 'now'), twinPart: true,   // 1697 is a part of tonight's plan: the validator compares what both have
    room: 'hall', rooms: Object.fromEntries(sections.map((s) => [s.id, 'hall'])), music: 'forge_' + era,
    stage: {
      id: 'forge_' + era, name: '지하 대장간', wear: era, sky: { dark: true, img: 'bg/s02_graveyard', crop: 0.66, span: 84 * D, bottom: -7 * D, top: [0.02, 0.018, 0.024] },
      fog: now ? { color: [0.075, 0.045, 0.042], near: 1000, far: 3200, max: 0.9 } : { color: [0.12, 0.085, 0.055], near: 1000, far: 3200, max: 0.9 },
      light: now ? { calm: 0.58, ambient: [0.34, 0.29, 0.3], moon: [0.06, 0.06, 0.08], moonDir: [0.3, 0.9, -0.3], shade: [-0.62, -0.78], key: [0.5, 0.34, 0.28, 2], rimK: 2.6 } : { ambient: [0.42, 0.355, 0.285], moon: [0.14, 0.12, 0.1], moonDir: [0.3, 0.9, -0.3], shade: [-0.62, -0.78], key: [0.56, 0.44, 0.32, 2], rimK: 2.4 },
      ground: 'forge_' + era, trod: TROD(now, UP, DN).map((t) => ({ ...t, y: t.y + LIFT })), sections, hide, parts: P, decals: decals.map((d) => ({ ...d, y: d.y + LIFT, chunk: floorChunk(d) })),
      leans: now ? [] : [{ id: 'seat', x: ST.x, z: ST.z, w: ST.w, d: ST.d, y: 0, h: ST.h, axis: 'x+', run: ST.run, secs: 0.6, when: 'done:ev6_side_clear', flag: 'p4_seat_stone', part: 'seat', top: ST.h }],
      suns: now ? [{ id: 'scale_w', x: 1780, z: 330, r: 70, does: 'plate' }, { id: 'cool_door', x: 2540, z: 1770, r: 70, does: 'door' }, { id: 'arena_n', x: 1500, z: 2380, r: 70, does: 'charge' }, { id: 'arena_s', x: 1500, z: 1760, r: 70, does: 'charge' }, ...[1000, 1330, 1720, 2150].map((z, i) => ({ id: 'cut_' + (i + 1), x: 2900, z, r: 70, does: 'flame', flame: 'f' + (i + 1), off: 'can:playAs.bran' }))] : [],
      plates: now ? [{ id: 'scale', ids: ['scale_w', 'scale_e'], pads: [{ id: 'scale_e', x: 2240, z: 330, r: 70, by: 'hero' }], hold: 1, when: 'done:ev6_scale_clear', flag: 'p4_scale_open' }] : [],
      grates: now ? [[960, 590], [1095, 710], [960, 830]].map(([x, z], i) => ({ id: 'g' + (i + 1), x, z, w: i === 1 ? 150 : 180, d: 24, up: 1.6, down: 1.2, warn: 0.8, dmg: 12, when: '!p4_seat_stone', ...(i > 0 ? { chunk: 'gateway' } : {}) })) : [],
      flames: now ? [1000, 1330, 1720, 2150].map((z, i) => ({ id: 'f' + (i + 1), x0: 2700, x1: 3100, z, d: 120, y: corridorY(z), on: 1.6, off: 1.4, warn: 0.5, dmg: 14, push: 60, when: '!p4_corridor_out', ...(i === 3 ? { last: true } : {}), ...(flags.p4_chain_cut ? {} : { whole: true }) })) : [],
      stillFires: now ? [{ id: 'r1', x: 826, z: 1080, w: 48, d: 150, y: 0, h: 150, flag: 'p4_hall_thaw', part: 'still_fire' }] : [],
      heats: now ? [] : [{ id: 'clasp', x: AX - 75, z: AZ - 45, w: 150, d: 90, y: DN, when: 'done:ev6_smith', flag: 'p4_clasp_set' }],   // the white heat on the great anvil (PLAY_API 21); y = the floor of the hall
    },
    spawns: spawnAll, ways: now ? ['still_fire', 'scale_in', 'scale_door', 'cool_door', ...(flags.p4_chain_cut ? [] : ['whole_fire'])] : [],   // the parts that open in the course of the story: the validator's flood walks through them
    exits: [{ id: 'to_yard', ...rect(380, 675, 160, 34), to: 'west_' + era, spawn: 'from_forge', label: '요새 마당', locked: null, ...(now ? {} : { shutIf: wait, says: 'bell_unfinished' }) }],
    actors: now ? [
      // he holds the gate on his back; once the stone lies under it he sits on its step (44 high) until he is free. From then on he is no person of the area: `waits` says where he stands by himself
      ...(flags.p4_bran_free ? [] : [up ? { id: 'bran', model: modelOf('bran'), x: 1375, y: 0, z: 452, face: S, talk: 'bran.gate', pose: 'sit', apart: true, when: 'p4_seat_stone', until: 'p4_bran_free' } : { id: 'bran', model: modelOf('bran'), x: 1375, z: 522, face: S, talk: 'bran.gate', pose: 'hold_gate', when: '!p4_seat_stone' }]),
      { id: 'rook', model: 'rook', x: 2330, y: DN, z: 2000, face: S, talk: 'rook.forge', pose: 'idle', when: 'p4_corridor_out' },
    ] : [
      { id: 'osvin', model: modelOf('osvin'), x: 1450, z: 300, face: W_, talk: 'osvin.gate', pose: 'idle', when: '!p4_seat_stone' }, { id: 'osvin_forge', model: modelOf('osvin'), x: 1660, y: DN, z: 2010, face: W_, talk: 'osvin.forge', pose: 'idle', when: 'p4_seat_stone' },
      { id: 'hadwin1', model: modelOf('hadwin1'), x: 1388, z: 2092, face: S, talk: 'hadwin1.forge', pose: 'idle', when: '!p4_chain_cut' },
    ],
    enemies,
    triggers: now ? [
      { id: 'rolf_near', ...rect(100, 960, 690, 440), event: 'post.rolf', once: false }, { id: 'fire_near', ...rect(690, 1050, 110, 210), event: 'fire.still', once: false }, { id: 'voice_1', ...rect(2700, 1070, 400, 40), event: 'fire.voice1', once: false }, { id: 'loren_near', ...rect(2700, 1266, 400, 40), event: 'post.loren', once: false },
      { id: 'markus_near', ...rect(2700, 1790, 400, 40), event: 'post.markus', once: false }, { id: 'fire_last', ...rect(2700, 1975, 400, 40), event: 'fire.last', once: false }, { id: 'fire_end', ...rect(2700, 2300, 400, 100), event: 'fire.end', once: false },
    ] : [{ id: 'stair_top', ...rect(900, 1330, 200, 60), event: 'stair.down', once: false }],
    interact: [
      { id: 'hub_bell', kind: 'bell', x: BX2, z: BZ2, r: 70, label: '종 치기', event: 'bell.ring', shutIf: now ? [['!done:ev6_gate_clear']] : wait, says: now ? 'hub_bell_wait' : 'bell_unfinished' }, { id: 'hub_rest', kind: 'rest', x: 1290, z: 1000, r: 60, label: '촛불', event: 'rest' },
      { id: 'anchor_forge', kind: 'bell', x: BX, z: BZ - 45, y: DN, r: 70, label: '닻종', event: 'anchor.forge', until: 'p4_forge_rung' },
      ...(now ? [
        { id: 'roster', kind: 'sign', x: 450, z: 1300, r: 70, label: '당번 돌', event: 'sign.roster' }, { id: 'gap_ring', kind: 'ring', x: 1750, z: 1150, y: UP, h: 170, r: 300, label: '채찍 걸기', event: 'ring.hook', state: 'p4_chain_cut', landing: { x: 1970, y: UP, z: 1150 } },
        { id: 'cool_rest', kind: 'rest', x: 2260, z: 1810, y: DN, r: 60, cells: 2, auto: 'cooling', label: '촛불', event: 'rest' }, { id: 'rook_forge', kind: 'shop', x: 2330, z: 1960, y: DN, r: 70, label: '로크의 보따리', event: 'shop.rook' }, { id: 'osvin_stone', kind: 'sign', x: 1840, z: 2320, y: DN, r: 70, label: '종 곁의 돌', event: 'sign.osvin', when: 'p4_osvin_rung' },
      ].filter((it) => it.id !== 'gap_ring' || flags.p4_chain_cut) : [{ id: 'oath_answer', kind: 'sign', x: BX, z: BZ - 45, y: DN, r: 90, label: '답한다', event: 'oath.answer', when: 'done:ev6_answer', until: 'p4_osvin_rung' }]),
    ],
    anchors: [...anchors, ...(now ? [{ id: 'hub_embers', kind: 'embers', x: 1400, y: -60, z: 1600, size: 2 }, { id: 'furnace_wake', kind: 'fire', x: AX, y: DN + 34, z: 2636, size: 1.7, w: 120, light: true, when: 'p4_furnace_awake', until: 'p4_gareth_sent' }] : [{ id: 'cup_w', kind: 'fire', x: 283, y: 88, z: 1366, size: 0.42 }, { id: 'cup_e', kind: 'fire', x: 617, y: 88, z: 1366, size: 0.42 }, { id: 'furnace_fire', kind: 'fire', x: AX, y: DN + 34, z: 2640, size: 2.4, w: 150, until: 'p4_chain_cut' }, { id: 'hall_embers', kind: 'embers', x: AX, y: DN + 60, z: 2450, size: 2, until: 'p4_chain_cut' }])],
    breakables: [], lightables: [], stands: [], changing,
    // where Bran waits when his time is over and the hunter is near (tonight, from p4_bran_free on): the nearest row whose flag stands
    waits: now ? [{ x: 1460, z: 420, face: S, when: 'p4_bran_free' }, { x: 2150, z: 590, face: S, when: 'p4_rolf_sent' }, { x: 2580, z: 960, face: S, when: 'p4_bern_sent' }, { x: 2250, z: 1900, face: S, when: 'p4_corridor_out', talk: 'bran.cooling' }] : [],
  });
}

/** the chunk a mark on the floor belongs to: the hall lies under the hub, and a stain of the hub must not hang in the air over the captain (game/index.js _decals leaves out what is hidden) */
const floorChunk = ({ x, z, y }) => (y === FORGE.up ? 'rail' : x > 2690 ? 'corridor' : y === FORGE.down ? (x > 2140 ? 'cooling' : 'deep') : x < 880 ? 'guard' : z < 500 || x > 1640 ? 'grounds' : 'hub');

/** the finished area, every height LIFT higher */
function lifted(a) {
  const up = (o) => ({ ...o, y: (o.y ?? 0) + LIFT }), st = a.stage;
  for (const k of ['parts', 'leans', 'flames', 'stillFires', 'heats']) st[k] = st[k].map(up);
  for (const k of ['actors', 'interact', 'anchors', 'changing']) a[k] = a[k].map(up);
  for (const it of a.interact) if (it.landing) it.landing = up(it.landing);
  for (const l of st.leans) l.top += LIFT;
  return a;
}
