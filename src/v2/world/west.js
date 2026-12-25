// WORLD: the west of Eshville, tonight and in 1697 (PIECE 4 sheet 4.1, docs/v2/AREA_FORMAT.md 18). One layout for both nights, x 0..1500, z 0..3000:
// `road` 서쪽 들길 (x 350..1150, z < 700), `ranch` 목장 (700..1500), `slope` 요새 비탈 (x 500..1000, 1500..2000, 0 -> +120), `yard` 요새 마당 (2000..3000, +120).
// The yard is parted by the ditch (z 2400..2760). The only way over is the slab the hunter leans on in 1697 (`leans` slab, flag p4_slab_over): it lies there in both nights.
import { D, inChunk, rect } from './gen.js';
import { modelOf } from '../char3d/standins.js';

/** the numbers other files may need. slab: where it waits, how far it runs, and the top of it once it lies over the ditch (one step over the ground: it is FLOOR then) */
/** the second ring of the fort is drawn from this z on (half way down the ranch's slope the haze still covers it) */
const RING = 1500;
/** the three lantern stands of the road tonight: [id, z of the ring in the middle of the road where her light is free, its radius, x and z of the post beside the road] (the light hung in the air without a post) */
const LAMPS = [['stand_gate', 130, 150, 632, 150], ['stand_road', 340, 120, 640, 330], ['stand_ranch', 600, 130, 652, 602]];
export const WEST = { up: 120, near: 2400, far: 2760, stair: [1180, 2850], slab: { x: 700, z: 2050, w: 160, d: 400, run: 330, top: 136 } };

/** flags: p4_slab_over (both nights: the slab lies over the ditch) · p4_bran_joined (tonight: Greta is gone, the dead stand on the road home) */
export function west(era = 'now', flags = {}) {
  const now = era === 'now', over = !!flags.p4_slab_over, home = now && !!flags.p4_bran_joined, P = [], anchors = [], add = (chunk, ...parts) => P.push(...inChunk(chunk, parts.flat()));
  const UP = WEST.up, ZN = WEST.near, ZF = WEST.far, [SX, SZ] = WEST.stair, SL = WEST.slab, SXM = SL.x + SL.w / 2;
  const HONEY = [0.95, 0.68, 0.36], RED = [1, 0.24, 0.1], EM = [1, 0.42, 0.16], ASH = [0.62, 0.6, 0.86], S = [0, -1], N = [0, 1];
  const L = (x, y, z, r, c, i) => ({ t: 'light', x, y, z, r, c, i }), deco = (mesh, x, y, z, o = {}) => ({ t: 'deco', mesh, x, y, z, ...o });
  const soil = (x, z, w, d, o = {}) => ({ t: 'floor', x, z, w, d, mat: 'dirt', ...o, kit: { mat: 'soil', cell: 50, ends: false, ...o.kit } }), turf = (x, z, w, d, o = {}) => soil(x, z, w, d, { ...o, kit: { mat: 'sod', cell: 44, ...o.kit } });
  const shut = (x, z, w, d, o = {}) => ({ t: 'blocker', x, z, w, d, y: -400, h: 1500, ...o }), solid = (x, z, w, d, y = 0, h = 200) => ({ t: 'blocker', x, z, w, d, y: y - 20, h: h + 20 });
  const low = (x, z, w, d, faces, o = {}) => ({ t: 'wall', x, z, w, d, h: 40, collideH: 900, mat: 'stone', kit: { style: 'low', lower: 'fieldstone', faces, coping: true, cell: 60 }, ...o });
  const ROAD = [[740, -330], [740, 0], [736, 240], [700, 460], [722, 700], [748, 900], [750, 1180], [750, 1500]], RW = 170;

  // ── the road ──
  add('road', turf(350, 0, 800, 700, { kit: { skirt: false } }), low(314, -200, 36, 900, 'FR', { h: 90 }), low(1150, -200, 36, 900, 'FL', { h: 90 }), shut(290, -60, 900, 60),
    deco('hillroad', 0, 0, 0, { pts: ROAD, w: RW, kerb: false, ruts: now ? 1 : 0.8, seed: 5 }), deco('apron', -1100, -0.15, -700, { w: 3700, d: 712, mat: 'sod', cell: 200, k: 0.92 }),
    deco('milestone', 588, 0, 556), solid(566, 540, 44, 30, 0, 90), L(620, 60, 500, 260, now ? ASH : HONEY, now ? 0.5 : 0.7));
  // near at the side: tonight burnt trees and a scarecrow over the wall, that night a lamp on every bend and the finger post
  if (now) add('road', ...LAMPS.map(([, , , x, z]) => ({ t: 'prop', mesh: 'lanternstand', x, z, h: 138, solid: 14, solidZ: 12, solidH: 120, state: 0 })), deco('deadtree', 262, 0, 400, { h: 250 }), deco('deadtree', 1262, 0, 440, { h: 240, flip: true }), deco('scarecrow', 1246, 0, 250, { h: 150 }));
  else { for (const [x, z, side] of [[384, 236, 1], [1012, 424, -1], [396, 600, 1]]) add('road', deco('fortlamp', x, 0, z, { side }), solid(x - 10, z - 10, 20, 20, 0, 150), L(x + side * 26, 112, z - 26, 400, HONEY, 0.85)); add('road', deco('scarecrow', 1262, 0, 250, { h: 150 })); }
  // the fence of the field to the east: a strip 90 wide lies behind it, its gap (z 290..370) is where the dead come through and where Bran plants his shield
  for (const [z, d] of [[40, 250], [370, 330]]) add('road', { t: 'blocker', x: 1050, z, w: 14, d, y: 0, h: 700, low: true, fenced: true }, ...Array.from({ length: Math.round(d / 82) }, (_, i) => deco('charposts', 1057, 0, z + 41 + i * 82, { w: 78, n: 3, h: now ? 96 : 104, rot: 90 * D })));
  // ── the ranch ──
  add('ranch', turf(0, 700, 1500, 800, { kit: { skirt: false } }), low(0, 664, 600, 36, 'F', { h: 44 }), low(850, 664, 650, 36, 'F', { h: 44 }), low(-36, 664, 36, 836, 'FR', { h: 90 }), low(1500, 664, 36, 836, 'FL', { h: 90 }),
    low(0, 1470, 620, 36, 'F', { h: 90 }), low(880, 1470, 620, 36, 'F', { h: 90 }),
    deco('longstable', 300, 0, 1330, { w: 560, h: 250, d: 130, bays: 5 }), solid(16, 1326, 260, 144, 0, 300), solid(276, 1366, 304, 104, 0, 300), solid(552, 1326, 30, 144, 0, 300),
    L(160, 90, 1270, 380, now ? RED : HONEY, now ? 0.9 : 0.72), L(430, 90, 1260, 380, now ? EM : HONEY, now ? 0.8 : 0.72));
  // the cart with the stones of the bridge: in 1697 the dead stand round it; tonight it lies burnt where it stood. Once the slab lies, the carter has it at the hoist
  if (now || !over) add('ranch', deco('farmcart', 700, 0, 1164, { load: now ? 'hay' : 'stone' }), solid(590, 1118, 220, 92), L(700, 90, 1070, 340, now ? RED : HONEY, now ? 0.7 : 1));
  else add('yard', deco('farmcart', 1110, UP, 2300, { load: 'none', l: 190 }), solid(1010, 2258, 200, 84, UP));
  // Greta's gate in the east: the paddock's fence, half burnt tonight
  for (const x of [1020, 1200, 1380]) add('ranch', deco('charposts', x + 45, 0, 1290, { w: 170, n: 4, h: 110 }));
  add('ranch', solid(975, 1284, 500, 14, 0, 700), deco('hayrick', 1340, 0, 1392, { code: now }), solid(1284, 1340, 112, 96), deco('hayrick', 1180, 0, 1410, { r: 50, h: 104, code: now }), solid(1134, 1366, 92, 84), L(1130, 100, 1210, 340, now ? RED : HONEY, now ? 0.5 : 0.95),
    { t: 'prop', mesh: 'roadbell', fine: true, x: 150, z: 934, h: 176, solid: 16, solidZ: 14, solidH: 150, state: now ? 'rusty' : 'hung', old: now, light: now ? { r: 170, i: 0.7, y: 120, c: [0.6, 0.86, 0.9] } : { r: 170, i: 0.4, y: 60, c: HONEY } },
    deco('candles', 470, 0, 836, { light: { r: 190, i: 1.15, y: 24 } }));
  // ── the slope: 20 low steps of trodden earth, a bank on both sides, the fort's footing behind it ──
  add('slope', { t: 'stairs', x: 500, z: 1500, w: 500, d: 500, h: UP, dir: 'z+', steps: 20, mat: 'dirt', kit: { mat: 'soil', tread: 'soil' } }, deco('earthramp', 750, 0, 1500, { w: 500, d: 500, h: UP }), turf(0, 1506, 464, 460, { walk: false, kit: { skirt: false } }), turf(1036, 1506, 464, 460, { walk: false, kit: { skirt: false } }));
  for (let i = 0; i < 5; i++) add('slope', low(464, 1500 + i * 100, 36, 100, 'FR', { y: 24 * i, h: 72 }), low(1000, 1500 + i * 100, 36, 100, 'FL', { y: 24 * i, h: 72 }));
  for (const [x, w] of [[250, 420], [1250, 420]]) add('slope', deco('palisade', x, 0, 1900, { w, h: 176 }));
  if (now) add('slope', L(420, 70, 1840, 330, RED, 0.6), L(1090, 70, 1840, 330, RED, 0.6)); else add('slope', deco('fortlamp', 470, 96, 1910, { side: 1 }), deco('fortlamp', 1030, 96, 1910, { side: -1 }), L(496, 200, 1890, 420, HONEY, 1), L(1004, 200, 1890, 420, HONEY, 1));
  // ── the yard, near side ──
  const TH = { thick: 520, y: UP };
  add('yard', soil(0, 2000, 1500, ZN - 2000, TH), soil(-900, 1966, 900, ZN - 1966, { ...TH, walk: false }), soil(1500, 1966, 900, ZN - 1966, { ...TH, walk: false }),
    { t: 'wall', x: 0, z: 1966, w: 464, d: 34, h: 40, y: UP, collideH: 900, mat: 'stone', kit: { style: 'low', lower: 'fortstone', faces: 'F', coping: true, cell: 60 } }, { t: 'wall', x: 1036, z: 1966, w: 464, d: 34, h: 40, y: UP, collideH: 900, mat: 'stone', kit: { style: 'low', lower: 'fortstone', faces: 'F', coping: true, cell: 60 } },
    low(-36, 1966, 36, ZN - 1966, 'FR', { h: 90, y: UP }), low(1500, 1966, 36, ZN - 1966, 'FL', { h: 90, y: UP }),
    deco('brokenedge', 750, UP, ZN, { w: 1500, dir: 1, seed: 3, mat: 'soil' }),
    { t: 'prop', mesh: 'roadbell', fine: true, x: 330, y: UP, z: 2214, h: 176, solid: 16, solidZ: 14, solidH: 150, state: now ? 'rusty' : 'hung', old: now, light: now ? { r: 170, i: 0.7, y: UP + 120, c: [0.6, 0.86, 0.9] } : { r: 170, i: 0.4, y: UP + 60, c: HONEY } },
    deco('stonehoist', 1290, UP, 2330, {}), solid(1230, 2284, 120, 92, UP), deco('blockstack', 1360, UP, 2170, {}), solid(1286, 2140, 150, 60, UP, 70), deco('blockstack', 140, UP, 2330, { nx: 3 }), solid(82, 2304, 116, 52, UP, 70),
    L(780, UP + 160, 2150, 520, now ? [0.55, 0.62, 0.95] : HONEY, now ? 0.45 : 0.7));
  if (!now) add('yard', deco('fortlamp', 560, UP, 2370, { side: 1 }), solid(550, 2360, 20, 20, UP), L(586, UP + 118, 2350, 420, HONEY, 1.1));
  // ── the ditch and what lies over it ──
  add('ditch', deco('ditch', 750, UP, ZN, { w: 3300, d: ZF - ZN, dep: 260 }), deco('brokenedge', 750, UP, ZF, { w: 1980, dir: -1, seed: 7, mat: 'soil' }));   // DRESS: the far lip hangs over, torn, roots in it (it was cut with a ruler from one side of the picture to the other)
  if (now && !over) add('ditch', shut(-60, ZF - 4, 1620, 8));   // a jump with two rolls in the air carries 365 of 360: the far lip is shut until the slab lies
  if (over) add('ditch', { t: 'floor', x: SL.x, z: SL.z + SL.run, w: SL.w, d: SL.d, y: SL.top, thick: 34, mat: 'stone', state: 'p4_slab_over', lean: 'slab', kit: { mat: now ? 'fortburnt' : 'fortstone', cell: 80, ends: false, skirt: false } });
  // ── the yard, far side: the fort's face, the letter on it, the stair down ──
  add('fort', soil(0, ZF, SX - 85, 240, TH), soil(SX + 85, ZF, 1500 - SX - 85, 240, TH), soil(SX - 85, ZF, 170, SZ - ZF, TH), soil(-900, ZF, 900, 240, { ...TH, walk: false }), soil(1500, ZF, 900, 240, { ...TH, walk: false }),
    shut(SX - 85, SZ, 170, 3000 - SZ), shut(-60, 3000, 1620, 60), low(-36, ZF, 36, 240, 'FR', { h: 90, y: UP }), low(1500, ZF, 36, 240, 'FL', { h: 90, y: UP }),
    deco('forgestair', SX, UP, SZ, { w: 170, d: 3000 - SZ }), solid(SX - 107, SZ, 22, 3000 - SZ, UP, 700), solid(SX + 85, SZ, 22, 3000 - SZ, UP, 700),
    deco('forttower', 470, UP, 3010, { h: 760 }),
    // tonight: torn walls that touch the keep and fall towards the stair, a second ring and the fort's own gate behind them with the fire of the deep in their gaps (VERIFY 1, L1; the generated wall is best at w : h = 1.5)
    ...(now ? [deco('fortwall', 922, UP, 3002, { w: 480, h: 286, steps: 1 }), deco('fortwall', 1408, UP, 3002, { w: 440, h: 300, steps: -1 }), deco('fortwall', 112, UP, 3006, { w: 340, h: 236, steps: -1 }), solid(688, 2962, 390, 38, UP, 24), solid(1290, 2962, 210, 38, UP, 24), solid(0, 2966, 270, 34, UP, 24),
      deco('fortrubble', 1424, UP, 2918, { h: 58, flip: true, ember: true }), solid(1350, 2884, 150, 68, UP, 40), deco('fortrubble', 96, UP, 2912, { h: 66 }), solid(10, 2874, 172, 76, UP, 46),
      L(860, UP + 150, 3330, 620, RED, 1.1), L(1330, UP + 120, 3330, 560, RED, 0.8), L(80, UP + 120, 3330, 560, RED, 0.8)]
      : [deco('fortwall', 940, UP, 3002, { w: 560, h: 260, steps: 1 }), deco('fortwall', 1390, UP, 3002, { w: 360, h: 230, steps: 1 }), deco('fortwall', 110, UP, 3006, { w: 330, h: 190, steps: -1 }),
      deco('blockstack', 1424, UP, 2950, { nx: 3 }), solid(1366, 2924, 116, 52, UP, 70), deco('scaffold', 118, UP, 2990, { w: 210, h: 250 }),
      L(860, UP + 150, 3330, 620, HONEY, 0.9), L(1330, UP + 120, 3330, 560, HONEY, 0.6), L(80, UP + 120, 3330, 560, HONEY, 0.6)]),
    ...(now ? [deco('wallwords', 900, UP + 58, 3001)] : []), L(SX, UP + 40, SZ - 30, 420, now ? RED : EM, now ? 1.2 : 1), L(860, UP + 120, 2900, 420, now ? [0.55, 0.62, 0.95] : HONEY, now ? 0.5 : 0.9));
  // the second ring and the fort's own gate, behind the haze: a chunk of its own, drawn from the slope on (stage.hide)
  add('ring', deco('fortgate', 860, UP, 3420, { w: 200, tall: 400, h: 220, tower: 170, ...(now ? { banners: false } : {}) }), ...(now ? [deco('fortwall', 1290, UP, 3440, { w: 520, h: 336, steps: 1, ember: false }), deco('fortwall', 1790, UP, 3470, { w: 480, h: 300, steps: 1, ember: false }), deco('fortwall', 330, UP, 3440, { w: 500, h: 330, steps: -1, ember: false }), deco('fortwall', -190, UP, 3470, { w: 520, h: 310, steps: 1, ember: false })]
    : [deco('fortwall', 1360, UP, 3440, { w: 560, h: 330, steps: 0 }), deco('fortwall', 40, UP, 3440, { w: 700, h: 300, steps: 1 })]));
  P.push(...beyond(now));

  const E = (kind, x, z, group, o = {}) => ({ kind, x, z, group, wake: 'trigger', ...o }), W_ = [-1, 0], EA = [1, 0];
  const enemies = now ? (home ? [
    ...[[560, 250], [700, 210], [860, 260]].map(([x, z]) => E('skeleton_soldier', x, z, 'road_dead', { yard: true, rise: true, face: N, when: 'p4_bran_joined' })), ...[[640, 540], [750, 560], [880, 540]].map(([x, z]) => E('skeleton_soldier', x, z, 'road_dead', { yard: true, rise: true, wave: 1, left: 2, face: N, when: 'p4_bran_joined' })),
    ...[[1104, 250], [1104, 300], [1104, 360], [1104, 410]].map(([x, z]) => E('plague_corpse', x, z, 'road_dead', { yard: true, wave: 2, left: 2, face: W_, when: 'p4_bran_joined' })), E('gravekeeper_armor', 740, 330, 'road_dead', { yard: true, wave: 3, face: N, when: 'p4_bran_joined' }),
  ] : [
    ...[[600, 300], [880, 300]].map(([x, z]) => E('skeleton_soldier', x, z, 'road_bones', { rise: true, face: S })), ...[[660, 370], [820, 370]].map(([x, z]) => E('skeleton_soldier', x, z, 'road_bones', { rise: true, wave: 1, left: 1, face: S })),
    ...[[520, 560], [760, 620], [960, 540], [620, 640], [826, 590]].map(([x, z], i) => E('grave_ghost', x, z, 'road_ghosts', { face: S, ...(i ? { wave: i > 2 ? i - 2 : i, left: 1 } : {}) })),
  ]).concat([
    E('chain_smith', 420, 1290, 'ranch_chain', { face: S }),
    E('chain_smith', 420, 2880, 'yard_smiths', { yard: true, face: EA }), E('chain_smith', 1050, 2920, 'yard_smiths', { yard: true, wave: 1, left: 0, face: W_ }),
  ]) : [
    ...[[600, 1040], [720, 1010], [840, 1060], [560, 1230], [500, 1120]].map(([x, z]) => E('plague_corpse', x, z, 'cart_corpses', { yard: true, face: N })),
    ...[[930, 1390], [860, 1240], [1000, 1390], [1000, 1180], [1080, 1220]].map(([x, z]) => E('plague_corpse', x, z, 'cart_corpses', { yard: true, wave: 1, left: 2, face: W_, from: 'fence' })),
  ];
  const fog = (id, z, group, o = {}) => ({ id, kind: 'fog', x: 750, z, y: 0, r: 60, group, lit: false, box: { x0: 350, x1: 1150, z0: z - 24, z1: z + 24 }, ...o });
  const cam = (o) => ({ yaw: 0, pitch: 18 * D, dist: 800, lookY: 54, leadX: 0, leadZ: 120, minX: 560, maxX: 940, zFollow: 1, tallK: 0.14, ...o });
  const slabRow = { id: 'slab', mesh: 'rollslab', x: SXM, z: SL.z + SL.d / 2, y: UP, rot: 0, w: SL.w, h: 34, d: SL.d, flag: 'p4_slab_over', from: 'near', to: 'over', move: 'slide', slide: [0, SL.top - UP - 46.4, SL.run], secs: 0.9, sound: 'slab_slide', solid: { from: true, to: false }, collideH: 110, look: { travel: [0, SL.run] }, chunk: 'ditch' };
  return {
    id: 'west_' + era, name: '서쪽 들판', era, twin: 'west_' + (now ? 'past' : 'now'),
    banks: (ZN + ZF) / 2,   // the ditch parts the yard: after a fall he stands up on the bank where he last stood
    room: 'field', rooms: { road: 'field', ranch: 'field', slope: 'field', yard: 'field' }, music: 'west_' + era,
    stage: {
      id: 'west_' + era, name: '서쪽 들판', wear: era, ground: 'west_' + era, grow: { seed: 17, field: now ? 5200 : 3000, k: now ? 0.9 : 1.2, roads: [{ pts: ROAD, w: RW }] },
      hide: [{ x0: -400, x1: 1900, z0: -400, z1: RING, chunks: ['ring'] }],
      sky: { file: 'sky_west_' + era, img: 'bg/s02_graveyard', crop: 1, span: 70 * D, bottom: -13 * D, top: now ? [0.04, 0.012, 0.018] : [0.008, 0.02, 0.07] },
      fog: now ? { color: [0.112, 0.078, 0.094], near: 1000, far: 3900, max: 0.86 } : { color: [0.13, 0.14, 0.18], near: 1000, far: 3400, max: 0.9 },
      light: now ? { calm: 0.44, ambient: [0.34, 0.33, 0.36], moon: [0.5, 0.46, 0.5], moonDir: [0.447, 0.745, -0.496], shade: [-0.62, -0.78], key: [0.5, 0.4, 0.4, 1.8], rimK: 2.4 } : { ambient: [0.37, 0.335, 0.31], moon: [0.61, 0.575, 0.54], moonDir: [0.447, 0.745, -0.496], shade: [-0.62, -0.78], key: [0.42, 0.42, 0.5, 1.8], rimK: 2.0 },
      sections: [
        { id: 'road', label: '서쪽 들길', x0: 350, x1: 1150, z0: -100, z1: 700, cam: cam({ pitch: 10.5 * D, dist: 760, lookY: 84, leadZ: 140, minX: 620, maxX: 880 }) },
        { id: 'ranch', label: '목장', x0: 0, x1: 1500, z0: 700, z1: 1500, cam: cam({ pitch: 13 * D, dist: 840, lookY: 78, minX: 440, maxX: 1060 }) },
        { id: 'slope', label: '요새 비탈', x0: 464, x1: 1036, z0: 1500, z1: 2000, cam: cam({ pitch: 11.5 * D, dist: 800, lookY: 78, minX: 640, maxX: 860 }) },
        { id: 'yard', label: '요새 마당', x0: 0, x1: 1500, z0: 2000, z1: 3000, cam: cam({ pitch: 14.5 * D, dist: 900, lookY: 92, leadZ: 150, minX: 460, maxX: 1040 }) },
      ],
      parts: P, decals: [],
      leans: now ? [] : [{ id: 'slab', x: SL.x, z: SL.z, w: SL.w, d: SL.d, y: UP, h: 48, axis: 'z+', run: SL.run, secs: 0.6, when: 'done:ev6_slab_ready', flag: 'p4_slab_over', part: 'slab', top: SL.top }],
      suns: now ? [{ id: 'road_gate', x: 1010, z: 330, r: 70, does: 'gate' }] : [], plates: [], grates: [], flames: [], stillFires: [],
    },
    spawns: {
      default: { x: 740, z: 130, face: N, section: 'road' }, from_eshville: { x: 740, z: 130, face: N, section: 'road' }, bell: { x: 280, z: 860, face: N, section: 'ranch' }, yard: { x: 280, z: 2140, face: N, section: 'yard' }, from_forge: { x: 1040, z: 2836, face: S, section: 'yard' },
    },
    entry: ['from_forge'],
    exits: [
      { id: 'to_eshville', ...rect(650, 0, 180, 44), to: 'eshville_' + era, spawn: 'from_west', label: '에슈빌', locked: null },
      { id: 'to_forge', ...rect(SX - 85, SZ - 44, 170, 44), to: 'forge_' + era, spawn: 'stair', label: '지하 대장간', locked: null, ...(now ? {} : { shutIf: [['!done:ev6_gate_clear']], says: 'stair_wait' }) },
    ],
    actors: now ? [{ id: 'greta', model: modelOf('greta'), x: 980, z: 1180, face: S, talk: 'greta.ranch', pose: 'idle', when: '!p4_bran_joined' }, { id: 'sera', model: 'sera', x: 690, z: 420, face: S, tint: [0.66, 0.66, 0.7], talk: 'sera.road', pose: 'lantern', when: 'p4_bran_joined', until: 'p4_inn_night_2', away: 'road_dead' }, { id: 'bran', model: modelOf('bran'), x: 790, z: 430, face: S, talk: 'bran.sun', pose: 'idle', when: 'p4_bran_joined', until: 'p4_inn_night_2', away: 'road_dead' }]
      : [{ id: 'carter', model: 'villager_m', ...(over ? { x: 1010, z: 2230 } : { x: 780, z: 1070 }), face: S, talk: 'carter.ranch', pose: 'idle' }, { id: 'osvin', model: modelOf('osvin'), x: 620, z: 2330, face: S, talk: 'osvin.yard', pose: 'idle', when: '!p4_slab_over' }],
    enemies,
    triggers: now ? [{ id: 'ghosts_near', ...rect(350, 400, 700, 40), event: 'road.ghosts', once: false }, { id: 'chain_near', ...rect(150, 960, 1200, 50), event: 'ranch.chain', once: false }, { id: 'ditch_near', ...rect(60, 2290, 1380, 60), event: 'yard.ditch', once: false }]
      : [{ id: 'cart_near', ...rect(60, 940, 1380, 520), event: 'cart.near', once: false }, { id: 'slab_near', ...rect(560, 2004, 440, 330), event: 'slab.near', once: false }],
    interact: [
      { id: 'ranch_bell', kind: 'bell', x: 120, z: 900, r: 70, label: '종 치기', event: 'bell.ring' }, { id: 'yard_bell', kind: 'bell', x: 300, z: 2180, r: 70, label: '종 치기', event: 'bell.ring' }, { id: 'ranch_rest', kind: 'rest', x: 430, z: 860, r: 60, label: '촛불', event: 'rest' },
      ...(now ? [{ id: 'fort_wall', kind: 'sign', x: 940, z: 2960, r: 70, label: '벽의 글', event: 'sign.wall' }] : []),
    ],
    anchors: [...anchors, ...(now ? [{ id: 'cart_smoke', kind: 'smoke', soot: true, x: 690, y: 40, z: 1180, size: 1.4 }, { id: 'stable_fire', kind: 'fire', x: 200, y: 0, z: 1316, size: 1.1, w: 60 }, { id: 'stable_embers', kind: 'embers', x: 380, y: 60, z: 1350, size: 2 }, { id: 'yard_embers', kind: 'embers', x: SX, y: UP + 10, z: SZ + 60, size: 2 }] : [{ id: 'hearth', kind: 'smoke', x: 420, y: 250, z: 1420, size: 1 }])],
    breakables: [],
    lightables: now ? (home ? [fog('fog_3', 480, 'road_home', { when: 'p4_bran_joined' })] : [fog('fog_1', 236, 'road'), fog('fog_2', 480, 'road')]) : [],
    stands: now ? LAMPS.map(([id, z, r, x1, z1]) => ({ id, x: 740, z, r, at: [x1, z1] })) : [],   // her light is free on every side of the banks: who comes with an empty moon (after a fall) is never shut out or in (VERIFY1 P10)
    changing: now && !over ? [] : [slabRow],
  };
}

/** the land round the ranch (all in the chunk `far`): one meadow with the floors, burnt or ripe; mountains, woods and mist are the painted sky's own */
function beyond(now) {
  const Y = -4, LEAF = now ? [[0.12, 0.1, 0.1], [0.1, 0.09, 0.09], [0.16, 0.1, 0.09]] : [[0.13, 0.19, 0.09], [0.17, 0.22, 0.1], [0.3, 0.26, 0.1]], row = (x, z, x1, z1, seed, o = {}) => ({ mesh: 'hedgerow', x, y: Y, z, x1, z1, tint: LEAF, seed, k: 1.1, bare: now, ...o });
  return [
    ...[[350, 'L', 0, 660, 'road'], [1150, 'R', 0, 660, 'road'], [0, 'L', 660, 1300, 'ranch'], [1500, 'R', 660, 1300, 'ranch']].map(([x, side, z, d, chunk]) => ({ mesh: 'meadow', x, y: Y, z, side, w: 3400, d, chunk, cell: 88, gap: 70 })),
    { mesh: 'apron', x: -4000, y: 116, z: 3000, w: 9500, d: 4200, cell: 900, mat: 'soil', tile: 420, k: now ? 0.5 : 0.8 },
    row(-160, 760, -1300, 1240, 5), row(1660, 720, 2700, 1300, 8), row(260, 120, -900, 420, 3, { n: 6 }), row(1260, 90, 2300, 460, 6, { n: 6 }),
    { mesh: 'fortmoon', x: now ? 2300 : 2500, y: 1330, z: 7600, r: now ? 290 : 220 },
    ...[-860, 2360].map((x) => ({ mesh: 'earthramp', x, y: Y, z: 1720, w: 1860, d: 262, h: 126, dy: 0, mat: 'sod', stones: 0 })),   // the bank under the yard on both sides of the ranch
    { mesh: 'farfort', x: 1500, y: 100, z: 4300, w: 1100, h: 560 },
  ].map((p) => ({ t: 'deco', chunk: 'far', mat: 'soil', ...p }));
}
