// WORLD: the Rose Convent, tonight and in 1697 (PIECE 2 sheet 4.2, docs/v2/AREA_FORMAT.md 17). One layout for both nights. The eight rooms stand side by side along x, the camera
// looks north, every door is an opening in a wall that runs along z: so no wall ever stands between the camera and the hero, and mirrors hang on far walls only.
//   court 0..1200 · cloister 1240..2440 · mirrors (the corridor) 2480..5480 · ward (north of the corridor's middle) 3430..4110 · chapel 5520..7560 · stilled 7600..9100 · rest 9140..10140 · boss 10180..11180
// One chunk a room: only what the camera sees counts (AREA_FORMAT 17.2). CONVENT-A: court to chapel; the rooms behind it are plain (CONVENT-B).
import { D, rnd, inChunk, rect } from './gen.js';
import { modelOf } from '../char3d/standins.js';
import { conventWalls } from './convent_walls.js';
import { dressBack, SUPPER, SUPPER_1697 } from './convent_back.js';

/** the numbers other files may need (tools, stage camera) */
export const CONVENT = { far: 1290, door: [1130, 1270], pit: [2790, 3560], oak: 4060, candles: [5850, 6050, 6250, 6450, 6650, 6850, 7050], altar: 6550, table: [8350, 1110], mirrors: [10340, 10510, 10850, 11020], bell: 10680 };

const N = [0, 1], S = [0, -1], E = [1, 0], W = [-1, 0];

/** flags: AREA_FLAGS.convent_now / convent_past (world/index.js) */
export function convent(era = 'now', flags = {}) {
  const now = era === 'now', past = !now, F = flags, P = [], anchors = [], decals = [], ZF = CONVENT.far, [DZ0, DZ1] = CONVENT.door, DZM = (DZ0 + DZ1) / 2, [PIT0, PIT1] = CONVENT.pit, OX = CONVENT.oak;
  const add = (chunk, ...parts) => P.push(...inChunk(chunk, parts.flat(9).filter(Boolean))), deco = (mesh, x, y, z, o = {}) => ({ t: 'deco', mesh, x, y, z, ...o });
  const TALL = 400, HONEY = [1, 0.74, 0.42], STRAW = [1, 0.84, 0.6], MOON = [0.6, 0.76, 1], LANT = [1, 0.72, 0.36];
  const L = (x, y, z, r, c, i, o = {}) => ({ t: 'light', x, y, z, r, c, i, ...o }), shut = (x, z, w, d, o = {}) => ({ t: 'blocker', x, z, w, d, y: -300, h: 1300, ...o });
  const floor = (x, z, w, d, mat, o = {}) => ({ t: 'floor', x, z, w, d, mat: 'stone', ...o, kit: { mat, cell: 60, ends: false, skirt: 'plain', ...o.kit } });
  // ── walls ──
  /** ROOMS: which room's colour a wall shows on each of its faces tonight (env/skins.js) */
  const roomAt = (x, z) => x < 1220 ? null : z > 1326 && x > 3380 && x < 4160 ? 'ward' : x < 2460 ? 'cloister' : x < 5500 ? 'mirrors' : x < 7580 ? 'chapel' : x < 9120 ? 'stilled' : x < 10160 ? 'rest' : 'boss';
  const skinAt = (x, z) => { const r = roomAt(x, z); return r && past ? r + '97' : r; };   // MEND 3: the walls of 1697 have their own (props11.js `lived`): soot over the lamps, worn lime at the foot
  const skins = (x, z, w, d) => x > 1190 ? { skin: { F: skinAt(x + w / 2, z - 2), L: skinAt(x - 30, z + d / 2), R: skinAt(x + w + 30, z + d / 2) } } : {};
  const lime = (faces, o = {}) => ({ style: 'rubble', lower: now ? 'lime' : 'wall97', faces, plinth: 22, plain: true, cornice: false, ...(past ? { tint: [1.04, 1.1, 1.24] } : {}), ...o });
  const far = (x, w, h, o = {}, k = {}) => ({ t: 'wall', x, z: o.z ?? ZF, w, d: o.d ?? 40, h, collideH: 1000, mat: 'plaster', kit: lime('F', { ...skins(x, o.z ?? ZF, w, 40), ...(now && x > 1190 ? { cell: 40 } : {}), ...k }) });
  /** a wall that runs along z with a door in it: low towards the camera (the house is cut open there), full height from a little before the door to the far wall */
  const doorWall = (chunk, x, z0, z1, o = {}) => {
    const h = o.h ?? 300, a = o.a ?? DZ0, b = o.b ?? DZ1, j = o.jamb ?? 44, dh = 172, w = 40;
    add(chunk, a - j > z0 && { t: 'wall', x, z: z0, w, d: a - j - z0, h: 54, collideH: 1000, mat: 'stone', kit: { style: 'low', lower: 'fieldstone', faces: 'FLR', coping: true } },
      { t: 'wall', x, z: a - j, w, d: j, h, collideH: 1000, mat: 'plaster', kit: lime('FLR', skins(x, a - j, w, j)) }, b < z1 && { t: 'wall', x, z: b, w, d: z1 - b, h, collideH: 1000, mat: 'plaster', kit: lime('FLR', skins(x, b, w, z1 - b)) },
      { t: 'wall', x, z: a, w, d: b - a, y: dh, h: h - dh, mat: 'plaster', kit: lime('LR', skins(x, a, w, b - a)) }, floor(x, a, w, b - a, 'slabs', { kit: { skirt: false } }), deco('doorframe', x + 20, 0, (a + b) / 2, { w: b - a, h: dh, d: w }), deco('wallhead', x, 0, a - j, { h, to: z1, door: 206 }), shut(x, z0 - 60, w, 60),
      o.pier && { t: 'wall', x, z: o.pier, w, d: z1 + 40 - o.pier, y: h, h: TALL - h, mat: 'plaster', kit: lime('FLR', { ...skins(x, o.pier, w, 40), plinth: 0 }) });   // 12-23: the pier over it where two far walls meet (a black slit stood there, the night behind the house)
  };
  const front = (chunk, x, z, w) => shut(x, z - 60, w, 60, { chunk });
  /** MEND 2: the foot of the outer wall along the rooms' open side (env/props12.js cutfoot): in front of an indoor floor lies masonry and paving that goes dark, no lawn */
  const foot = (chunk, x0, x1, z, o = {}) => add(chunk, deco('cutfoot', x0, 0, z, { w: x1 - x0, ...o }));

  // ═════════ 1 · court 앞뜰 ═════════  x 0..1200, z 0..860. A low wall crosses it at z 430; its gap (410..830) is where tonight's hedge stands
  add('court', floor(0, 0, 1200, 860, 'sod', { kit: { rag: 34, cell: 48, strips: [{ x0: 470, x1: 770, z0: 0, z1: 640, mat: 'cobworn', rag: [34, 'turf'] }, { x0: 700, x1: 1200, z0: 540, z1: 720, mat: 'cobworn', rag: [34, 'turf'] }, { x0: 0, x1: 1200, z0: 790, z1: 860, mat: 'slabs', rag: 10 }] } }),
    ...[[0, 410], [830, 370]].map(([x, w]) => ({ t: 'wall', x, z: 430, w, d: 34, h: 44, collideH: 1000, mat: 'stone', kit: { style: 'low', lower: 'fieldstone', faces: 'FLR', coping: true } })),
    { t: 'wall', x: -40, z: -60, w: 40, d: 960, h: 150, collideH: 1000, mat: 'plaster', kit: lime('R') }, { t: 'wall', x: 1200, z: -60, w: 40, d: 490, h: 60, collideH: 1000, mat: 'stone', kit: { style: 'low', lower: 'fieldstone', faces: 'FL', coping: true } },
    shut(0, -60, 540, 60), shut(700, -60, 500, 60), shut(540, -90, 160, 60),
    { t: 'wall', x: -40, z: 860, w: 1280, d: 60, h: 300, collideH: 1000, mat: 'plaster', kit: { ...lime('F'), plain: false, plinth: 26, windows: [120, 300, 470, 730, 900, 1090].flatMap((u) => [{ u: u + 40, y: 76, w: 40, h: 62, lit: past ? 0.7 : 0, shutters: true }, { u: u + 40, y: 190, w: 36, h: 52, lit: past && u % 200 < 110 ? 0.6 : 0 }]), doors: [{ u: 640, w: 84, h: 124, arch: 'round' }] } });
  doorWall('court', 1200, 430, 860, { a: 560, b: 700, h: 260 });
  add('court', { t: 'prop', mesh: 'r_well', x: 900, z: 740, h: 122, solid: 46, solidZ: 40, solidH: 80, tint: now ? [0.58, 0.66, 0.82] : [0.92, 0.84, 0.72] }, { t: 'prop', mesh: 'r_saint', x: 300, z: 730, h: 194, tint: now ? [0.56, 0.63, 0.76] : [0.92, 0.84, 0.72], solid: 28, solidZ: 24, solidH: 170 },
    { t: 'prop', mesh: 'lanternstand', x: 690, z: 350, h: 138, solid: 14, solidZ: 12, solidH: 120, state: now ? 0 : 1 }, deco('candles', 420, 0, 776, { light: { r: 220, i: 1.1, y: 24 } }));

  // ═════════ 2 · cloister 회랑 ═════════  x 1240..2440, z 430..1290: the garth flat in the middle, a covered walk along its far side behind six arches
  const AZ = 1110, bays = [0, 1, 2, 3, 4, 5], open = [1, 3, 5];
  add('cloister', floor(1240, 430, 1200, ZF - 430, 'quarry', { kit: { rag: 22, strips: [{ x0: 210, x1: 960, z0: 150, z1: 560, mat: 'sod', rag: [26, 'turf'] }] } }), front('cloister', 1240, 430, 1200),
    far(1240, 1200, 300), ...bays.filter((i) => !open.includes(i)).map((i) => shut(1240 + 200 * i - 12, AZ - 9, 224, 18, { low: true })), deco('arcade', 1840, 0, AZ, { w: 1200, n: 6, h: 212, d: 180, open, broken: 2, holes: 0.2, ...(now ? { lime: [0.6, 0.64, 0.54] } : {}) }),
    { t: 'prop', mesh: 'lanternstand', x: 1900, z: 1010, h: 138, solid: 14, solidZ: 12, solidH: 120, state: now ? 0 : 1 });
  add('cloister', { t: 'wall', x: 1200, z: 860, w: 40, d: ZF - 820, h: 300, collideH: 1000, mat: 'plaster', kit: lime('R', skins(1200, 860, 40, ZF - 820)) });   // 12-23: the walk's west end (it stood open to the dark field); 12-24: from the court wall on (between z 860 and 920 a niche without a floor was left: a black hole at its foot)
  doorWall('cloister', 2440, 430, ZF);

  // ═════════ 3 · mirrors 거울 복도 ═════════  x 2480..5480, z 1000..1290. West ledge, the pit (tonight), the landing with the ward's door, the oak door (1697), the east half
  const CZ = 1000, cor = (x, w, o = {}) => floor(x, CZ, w, ZF - CZ, 'quarry', o), mir = [['m1', 2690], ['m2', 3950], ['m3', 4560], ['m4', 5000]];
  add('west', cor(2480, PIT0 - 2480, { thick: 260 }), far(2480, 950, TALL, {}, { faces: 'FR' }), front('west', 2480, CZ, PIT1 - 2480));
  if (past) add('west', cor(PIT0, PIT1 - PIT0, { state: 'corridor' }));
  else add('west', { t: 'floor', x: PIT0, z: CZ, w: PIT1 - PIT0, d: ZF - CZ, y: -240, walk: false, mat: 'stone', state: 'pit', kit: { mat: 'soil', cell: 60 } }, deco('pitwall', (PIT0 + PIT1) / 2, 0, ZF, { w: PIT1 - PIT0, d: ZF - CZ }), deco('pitedge', PIT0, 0, CZ, { d: ZF - CZ, dir: 1 }), deco('pitedge', PIT1, 0, CZ, { d: ZF - CZ, dir: -1 }));
  add('mid', cor(PIT1, OX - PIT1, { thick: 260 }), front('mid', PIT1, CZ, OX + 40 - PIT1),
    // the corridor's far wall is low before the sick room, so that both rooms are seen in one look
    // (after VERIFY2: he holds this doorway, so nothing stands over it: the wall west of it is low, the doorway open at the top, the names on its west jamb)
    far(3430, 270, 56), far(3840, 270, 190), floor(3700, ZF, 140, 40, 'slabs', { kit: { skirt: false } }), deco('doorframe', 3770, 0, ZF + 20, { rot: 1, w: 140, h: 118, d: 40, open: true, solid: -1 }), deco('namestone', 3660, 0, ZF + 19, { w: 66, h: 118, fresh: now }));
  doorWall('mid', OX, CZ, ZF, { h: 330, pier: ZF });
  add('east', cor(OX + 40, 5480 - OX - 40), far(4110, 1370, TALL, {}, { faces: 'FL' }), front('east', OX + 40, CZ, 5480 - OX - 40), { t: 'prop', mesh: 'lanternstand', x: 4680, z: 1236, h: 138, solid: 14, solidZ: 12, solidH: 120, state: now ? 0 : 1 });
  doorWall('east', 5480, CZ, ZF, { h: 330, pier: ZF });
  for (const [id, x] of mir) add(x < 3000 ? 'west' : x < 4000 ? 'mid' : 'east', { t: 'prop', mesh: 'tallmirror', x, z: ZF - 8, w: 96, h: 168, id });

  // ═════════ 4 · ward 병자의 방 ═════════  x 3430..4110, z 1330..1790
  const WZ0 = 1330, WZ1 = 1790, cots = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => 3480 + i * 83);
  add('ward', floor(3430, WZ0, 680, WZ1 - WZ0, 'quarry', { kit: { skirt: false } }), far(3390, 760, TALL, { z: WZ1 }), { t: 'wall', x: 3390, z: WZ0, w: 40, d: WZ1 - WZ0, h: TALL, collideH: 1000, mat: 'plaster', kit: lime('R', { skin: { R: now ? 'ward' : 'ward97' } }) }, { t: 'wall', x: 4110, z: WZ0, w: 40, d: WZ1 - WZ0, h: TALL, collideH: 1000, mat: 'plaster', kit: lime('L', now ? { skin: { L: 'ward' } } : {}) },
    shut(3430, WZ0, 250, 66), shut(3860, WZ0, 250, 66), ...cots.map((x) => ({ t: 'prop', mesh: 'cot', x, z: 1726, solid: 28, solidZ: 54, solidH: 60, lying: past && [3563, 3729, 3895].some((q) => Math.abs(q - x) < 40) })));

  // ═════════ 5 · chapel 예배당 ═════════  x 5520..7560, z 790..1290
  const CX = CONVENT.candles, AX = CONVENT.altar, HZ = 790;
  add('chapel', floor(5520, HZ, 2040, ZF - HZ, 'rosetile', { kit: { cell: 60 } }), front('chapel', 5520, HZ, 2040), far(5520, 2040, TALL),
    deco('r_lectern', 5716, 0, 1252, { h: 108, rot: 0.24, k: now ? 0.86 : 1.1, tint: now ? [0.8, 0.84, 0.96] : [1.08, 0.98, 0.84] }),
    ...CX.map((x) => ({ t: 'prop', mesh: 'prayercandle', x, z: 1262, h: 92, solid: 10, solidZ: 8, solidH: 70 })),
    { t: 'prop', mesh: 'sidealtar', x: AX, z: 1262, w: 150, h: 62, d: 52, solid: 84, solidZ: 34, solidH: 110 }, ...[[6150, 1190], [6850, 1190]].map(([x, z]) => ({ t: 'prop', mesh: 'lanternstand', x, z, h: 138, solid: 14, solidZ: 12, solidH: 120, state: now ? 0 : 1 })),
    deco('barwindow', 6750, 0, ZF, { red: now && !!F.prop_stone, warm: past }), deco('nightwindow', 5950, 0, ZF, { leaves: now ? (F.shutter_n ? 'shut' : 'open') : false, moon: true }), deco('nightwindow', 6950, 0, ZF, { leaves: now ? (F.shutter_s ? 'shut' : 'open') : false }),
    deco('candles', 5600, 0, 1262, { light: { r: 200, i: 0.9, y: 24 } }));
  for (const z of [850, 935]) for (const x of [5760, 5960, 6160, 6360, 6740, 6940, 7140, 7340]) add('chapel', { t: 'prop', mesh: 'pew', x, z, w: 170, h: 42, solid: 88, solidZ: 16, solidH: 44 });
  doorWall('chapel', 7560, HZ, ZF, { h: 340, pier: ZF });

  // ═════════ 6–8 · behind the chapel (plain: CONVENT-B) ═════════
  const [TX, TZ] = CONVENT.table;
  add('hall', floor(7600, HZ, 1500, ZF - HZ, 'planks'), front('hall', 7600, HZ, 1500), far(7600, 1500, TALL), deco('southwall', 7600, 0, HZ, { w: 1500, win: [7860, 8130, 8560, 8850], gone: 0.2, skin: 'stilled' }), deco('southwall', 9099, 0, DZ0 - 44, { side: 'L', w: DZ0 - 44 - HZ, h: 330, gone: 0.2, seed: 12, skin: 'stilled', ...(past ? { k: 1.45, tint: [1.12, 1.07, 1.04] } : {}) }));
  if (past) add('hall', { t: 'prop', mesh: 'suppertable', x: TX, z: TZ, w: 700, h: 43, d: 64, ...SUPPER_1697, solid: 350, solidZ: 60, solidH: 47 });   // tonight: the changing part `supper_table`
  doorWall('hall', 9100, HZ, ZF, { pier: ZF });
  add('rest', floor(9140, HZ, 1000, ZF - HZ, 'quarry'), front('rest', 9140, HZ, 1000), far(9140, 1000, TALL), deco('candles', 10070, 0, 1262, { light: { r: 240, i: 1.1, y: 24 } }));
  const BZ0 = 690, BZ1 = 1390, bossDoor = { a: 1010, b: 1150 };
  doorWall('rest', 10140, BZ0, BZ1, { ...bossDoor, h: 330, pier: ZF });
  const leafOpen = past || !!F.prop_stone;   // the bar that opens the four mirrors opens the door: without the stone it is shut for good
  add('rest', deco('irondoor', 10184, 0, 1080, { w: 140, h: 172, phase: leafOpen ? 1 : 0 }), !leafOpen && shut(10144, 1010, 32, 140, { door: 'mirror_door' }));
  const BX = CONVENT.bell;
  add('boss', floor(10180, BZ0, 1000, BZ1 - BZ0, 'chess'), front('boss', 10180, BZ0, 1000), far(10180, 380, TALL, { z: BZ1 }), far(10800, 380, TALL, { z: BZ1 }), floor(10560, BZ1, 240, 110, 'slabs', { walk: false, kit: { skirt: false } }), far(10540, 280, TALL, { z: BZ1 + 110 }), ...[[10550, 'R'], [10800, 'L']].map(([x, f]) => ({ t: 'wall', x, z: BZ1, w: 10, d: 110, h: TALL, collideH: 1000, mat: 'plaster', kit: lime(f, { skin: { [f]: now ? 'boss' : 'boss97' } }) })),   // (the sides of the niche: a picture taken from the side looked past them into nothing)
     shut(10560, BZ1 - 6, 240, 60),
    { t: 'wall', x: 11180, z: BZ0 - 60, w: 40, d: 760, h: TALL, collideH: 1000, mat: 'plaster', kit: lime('L', { skin: { L: now ? 'boss' : 'boss97' } }) }, ...CONVENT.mirrors.map((x, i) => ({ t: 'prop', mesh: 'tallmirror', x, z: BZ1 - 8, w: 96, h: 168, id: 'b' + (i + 1) })));

  foot('west', 2440, PIT1, CZ, { core: 'stone', pave: 'stone', rocks: false }); foot('mid', PIT1, OX + 20, CZ); foot('east', OX + 20, 5480, CZ); foot('chapel', 5476, 7580, HZ); foot('chapel', 5520, 5520 + (CZ - HZ) + 4, HZ, { side: 'L' }); foot('hall', 7580, 9120, HZ); foot('rest', 9120, 10140, HZ); foot('boss', 10140, 11220, BZ0, { core: 'stone', rocks: false });
  const breakables = [];
  dress({ push: (...p) => P.push(...p), now, past, F, add, deco, L, room: (chunk, xs, y, z, r, i, c) => add(chunk, xs.map((x) => L(x, y, z, r, c, i))), mir, CX, AX, ZF, AZ, CZ, WZ1, HZ, cots, anchors, decals, breakables });
  conventWalls({ now, add, deco, ZF, WZ1, AX });   // the pictures on the walls, the floors' runners

  // ═════════ people, the dead, what is asked of him ═════════
  const interact = [], bell = (chunk, id, x, z) => { add(chunk, { t: 'prop', mesh: 'roadbell', x, z, h: 168, solid: 16, solidZ: 14, solidH: 150, state: now ? 'rusty' : 'hung', old: now, light: { r: 170, i: 0.6, y: 120, c: now ? [0.6, 0.86, 0.9] : [1, 0.82, 0.5] } }); interact.push({ id, kind: 'bell', x: x + 30, z: z - 30, r: 74, label: '종 치기', event: 'bell.ring' }); };
  bell('cloister', 'bell_cloister', 2140, 1066); bell('mid', 'bell_mirrors', 3592, 1256); bell('chapel', 'bell_chapel', 6350, 1258);
  const spot = (id, kind, x, z, r, label, event, o = {}) => interact.push({ id, kind, x, z, r, label, event, ...o });
  spot('court_rest', 'rest', 440, 740, 62, '촛불', 'rest'); spot('chapel_rest', 'rest', 5620, 1226, 62, '촛불', 'rest'); spot('reliquary', 'chest', AX, 1206, 70, '유리함', 'chapel.case'); spot('anchor_bell', 'bell', BX, 1350, 84, '닻종', 'anchor.ring');
  if (now) { spot('door_rest', 'rest', 10050, 1226, 62, '촛불', 'rest'); spot('mirror_door', 'door', 10110, 1080, 70, '거울 방', 'door.mirror'); spot('ward_names', 'sign', 3770, 1250, 60, '문틀의 이름', 'sign.ward'); }
  else { spot('night_grille', 'door', OX - 30, DZM, 66, '복도 문', 'door.grille'); spot('shutter_n', 'lever', 5950, 1236, 66, '덧문 닫기', 'chapel.shutter'); spot('shutter_s', 'lever', 6950, 1236, 66, '덧문 닫기', 'chapel.shutter'); spot('mirror_prop', 'lever', 10250, 1330, 70, '덧문 받치기', 'mirror.prop');
    add('mid', deco('sidedoor', OX + 20, 0, DZM, { w: 140, h: 168, open: 0 }), shut(OX + 4, DZ0, 32, 140, { door: 'night_grille' }));
    add('boss', { t: 'prop', mesh: 'stoneblock', x: 10214, z: 1362, w: 44, d: 40, h: 34, solid: 22, solidZ: 20, solidH: 34 }); }
  if (now) add('mid', deco('sidedoor', OX + 20, 0, DZM, { w: 140, h: 168, bare: true }));

  const en = (kind, group, list, o = {}) => list.map(([x, z, wave, q]) => ({ kind, x, z, group, wake: 'trigger', face: S, ...(wave ? { wave } : {}), ...o, ...q }));
  // (VERIFY2: nobody stands frozen in sight before his hour: the bats of the well and the four at the chapel's west door are `wave: 1` - a stray blow used to wake those four on the first visit, and the goal then said 「거울 방 문 앞으로 간다」 in the dark chapel. The nun of the sick room has no caller: she wakes by sight)
  const enemies = now ? [
    ...en('bat', 'court_well', [[840, 660, 1], [900, 640, 1], [960, 660, 1], [870, 700, 1], [940, 700, 1]], { from: 'well' }), ...en('mirror_maid', 'court_well', [[900, 660, 2]], { well: [900, 690], from: 'well' }),
    ...en('ghost_nun', 'cloister', [[1640, 900], [1840, 960], [2060, 900], [1700, 760, 2]], { yard: true }), ...en('skeleton_soldier', 'cloister', [[1540, 760], [2140, 760]], { yard: true }), ...en('skeleton_soldier', 'cloister', [[1540, 1190, 1], [1940, 1190, 1], [2030, 700, 2]], { yard: true, from: 'arches' }), ...en('skeleton_mage', 'cloister', [[2340, 1190, 1]], { yard: true, from: 'arches' }),
    ...en('mirror_maid', 'corridor_maids', [[5000, 1190], [4700, 1100, 1], [5240, 1130, 1]], { from: 'mirror' }), ...en('ghost_nun', 'ward_ghost', [[3780, 1580]], { wake: null }),
    ...en('ghost_nun', 'chapel_weep_1', [[6000, 1080], [6420, 1050], [6860, 1080], ...(F.candles_lit ? [] : [[6200, 1060, 1], [6640, 1080, 1]])]), ...en('ghost_nun', 'chapel_weep_2', [[5860, 1070], [6620, 1050], [7160, 1090], ...(F.candles_lit ? [] : [[6000, 1060, 1], [6420, 1080, 1], [6980, 1060, 1]])]),   // (AUDIT: a second handful comes when the first has fallen - the chapel was over in 60 s, asked 80 to 100. New places, so no old save knows them)
    ...en('skeleton_soldier', 'chapel_door', [[5570, 1160, 1], [5560, 1080, 1], [5640, 1140, 1], [5650, 1070, 1]], { from: 'west_door', face: E }),
    ...en('gravekeeper_armor', 'door_guard', [[9800, 1060]], { face: W }), ...(F.elsebeth_sent ? [] : en('elsebeth', 'bride', [[10680, 1180]], { den: [10200, 11210] })   /* den = she never leaves her room (ROAD: she followed him to the long table); the rules read it once Sim.update has the line of logs/road.md */),
  ] : [
    ...en('plague_corpse', 'ward_dead', [[3700, 1600], [3860, 1590, 1], [3560, 1580, 2], [3980, 1580, 3]]), ...en('bat', 'chapel_bats_n', [[5880, 1150], [5840, 1190], [6020, 1150], [6060, 1190]], { from: 'window_n' }), ...en('bat', 'chapel_bats_s', [[6880, 1150], [6840, 1190], [7020, 1150], [7060, 1190]], { from: 'window_s' }),
    ...en('mirror_maid', 'mirror_maid_past', [[10520, 1260]], { from: 'mirror' }),
  ];
  const T = (id, x, z, w, d, event) => ({ id, ...rect(x, z, w, d), event, once: false });
  const triggers = now ? [T('hedge_near', 410, 300, 420, 120, 'hedge.near'), T('court_enter', 420, 500, 400, 44, 'court.enter'), T('cloister_enter', 1330, 480, 44, 560, 'cloister.enter'), T('corridor_gap', 2570, CZ, 60, 290, 'corridor.gap'), T('corridor_east', 4190, CZ, 60, 290, 'corridor.east'),
    T('chapel_enter', 5700, 970, 50, 310, 'chapel.enter'), T('stilled_enter', 7650, 860, 200, 420, 'stilled.enter'), T('door_guard', 9380, 800, 50, 490, 'door.guard'), T('bride_enter', 10330, 720, 50, 660, 'bride.enter')]
    : [T('ward_burst', 3660, 1080, 220, 60, 'ward.burst'), T('grille_near', 3930, CZ, 70, 250, 'grille.near'), T('table_past', 7790, 800, 500, 480, 'table.past')];
  const nun = modelOf('nun'), young = modelOf('nun_young'), gone = { when: '!anchor_rung', until: 'elsebeth_sent' }, sister = (id, x, z, face, o = {}) => ({ id, model: nun, x, z, face, talk: id.replace('_', '.'), ...gone, ...o });   // once he has rung the anchor bell of 1697 they are on their way to the castle: the house stands empty with its lamps burning
  const actors = now ? [{ id: 'sera', model: 'sera', x: 470, z: 262, face: S, tint: [0.66, 0.66, 0.7], talk: 'sera.court', pose: 'lantern', when: 'sera_convent' },
    { id: 'camilla', model: modelOf('camilla'), x: BX, y: 214, z: 1478, face: S, talk: null, apart: true, solid: false, when: 'elsebeth_knelt', until: 'elsebeth_sent' }]   /* STAGE: at the high window of the mirror room from the moment her sister kneels until she is gone (ev4_bride_sent shows her through the scene, then hides her) */
    : [{ id: 'agnes', model: modelOf('agnes'), x: 620, z: 590, face: E, talk: 'agnes.court', pose: 'pack', when: '!anchor_rung', until: 'anchor_past' }, sister('sister_cart', 1010, 600, W), sister('sister_cat', 1640, 1040, S), sister('sister_ward', 3890, 1240, S), { id: 'sister_young', model: young, x: 8130, z: 1230, face: S, talk: 'sister.young', ...gone }, sister('sister_table', 8480, 1230, S),
      ...[[10548, 1352], [10482, 1322], [10416, 1356], [10848, 1356], [10914, 1322], [10980, 1354]].map(([x, z], i) => ({ id: 'leaves_' + (i + 1), model: i === 1 ? young : nun, x, z, face: S, talk: null, pose: 'lantern', apart: true, name: '수녀', when: 'elsebeth_sent', until: 'anchor_past' }))];   // STAGE: the six with their lamps round the anchor bell, from the hour the bride is gone until Agnes leads them out (film `seven_go`)

  const at = (section, x, z, face = N) => ({ x, z, face, section });
  const cam = (o) => ({ yaw: 0, pitch: 21 * D, dist: 860, lookY: 56, leadX: 0, leadZ: 80, zFollow: 1, tallK: 0.12, ...o }), HALF = 440;
  const mm = (x0, x1) => ({ minX: x0 + HALF, maxX: x1 - HALF });
  const candle = (id, x) => ({ id, kind: 'candle', x, z: 1262, y: 92, r: 130, group: 'chapel', lit: now && !!F.candles_lit });
  return {
    id: 'convent_' + era, name: '장미 수녀원', era, twin: 'convent_' + (now ? 'past' : 'now'), room: 'hall', music: now ? 'convent_now' : 'convent_past',
    banksX: now ? (PIT0 + PIT1) / 2 : OX,   // VERIFY2: tonight the fallen floor parts the house, that night the oak door: a candle on the other side is no place to stand up at after a fall (game/chapter.js _rest)
    rooms: { court: 'courtyard', cloister: 'courtyard', mirrors: 'hall', ward: 'hall', chapel: 'hall', stilled: 'hall', rest: 'hall', boss: 'hall' },
    stage: {
      id: 'convent_' + era, name: '장미 수녀원', wear: era, sky: { dark: true, img: 'bg/s02_graveyard', crop: 0.66, span: 84 * D, bottom: -7 * D, top: now ? [0.02, 0.026, 0.036] : [0.03, 0.028, 0.03] },
      fog: { color: now ? [0.055, 0.066, 0.09] : [0.09, 0.075, 0.06], near: 1000, far: 3200, max: 0.9 },
      light: now ? { ambient: [0.17, 0.195, 0.24], moon: [0.05, 0.065, 0.09], moonDir: [0.3, 0.9, -0.3], shade: [-0.62, -0.78], key: [0.4, 0.46, 0.58, 2], rimK: 2.4 } : { ambient: [0.3, 0.255, 0.2], moon: [0.14, 0.115, 0.09], moonDir: [0.3, 0.9, -0.3], shade: [-0.62, -0.78], key: [0.5, 0.42, 0.32, 2], rimK: 2.6 },
      sections: [
        { id: 'court', label: '앞뜰', x0: -40, x1: 1220, z0: -60, z1: 920, cam: cam({ ...mm(0, 1200), lookZ: 190 }) },
        { id: 'cloister', label: '회랑', x0: 1220, x1: 2460, z0: 370, z1: 1310, cam: cam({ ...mm(1240, 2440), lookZ: 640 }) },
        { id: 'mirrors', label: '거울 복도', x0: 2460, x1: 5500, z0: 940, z1: 1310, cam: cam({ pitch: 20 * D, dist: 780, leadZ: 60, ...mm(2440, 5520), lookZ: 1090 }) },
        { id: 'ward', label: '병자의 방', x0: 3390, x1: 4150, z0: 1310, z1: 1830, cam: cam({ pitch: 38 * D, dist: 800, minX: 3700, maxX: 3840, leadZ: 30 }) },
        { id: 'chapel', label: '예배당', x0: 5500, x1: 7580, z0: 730, z1: 1310, cam: cam({ ...mm(5520, 7560), lookZ: 990 }) },
        { id: 'stilled', label: '긴 식탁의 방', x0: 7580, x1: 9120, z0: 730, z1: 1310, cam: cam({ ...mm(7600, 9100), lookZ: 990 }) },
        { id: 'rest', label: '거울 방 앞', x0: 9120, x1: 10160, z0: 630, z1: 1400, cam: cam({ minX: 9560, maxX: 9720, lookZ: 890 }) },
        { id: 'boss', label: '거울 방', x0: 10160, x1: 11240, z0: 630, z1: 1510, cam: cam({ pitch: 24 * D, dist: 920, minX: 10620, maxX: 10740, lookMin: 10490, lookMax: 10920, lookWide: 100, lookZ: 890 }) },
      ], parts: P, decals,
    },
    spawns: {
      default: at('court', 620, 150), gate: at('court', 620, 150), cloister: at('cloister', 1290, 630, E), mirrors: at('mirrors', 2530, 1200, E), chapel: at('chapel', 5580, 1130, E), rest: at('rest', 9210, 1200, E), boss: at('boss', 10250, 1080, E), anchor: at('boss', BX, 1300),
      mark_altar: at('chapel', 6440, 1170), mark_table: at('stilled', 8180, 940), mark_mirror: at('boss', 10340, 1290, W), mark_anchor: at('boss', 10770, 1310, W),
    },
    // spawns behind something that is shut in this state (they start the validator's walk); what the bells of the other night open is found by itself
    entry: now ? [...(F.thorn_court ? [] : ['cloister']), 'chapel', ...(F.candles_lit ? [] : ['mark_table']), ...(F.stilled_freed ? [] : ['rest']), ...(leafOpen ? [] : ['boss'])] : ['chapel'],
    exits: [{ id: 'to_rosehill', ...rect(556, 0, 128, 50), to: 'rosehill_' + era, spawn: 'from_convent', label: '수녀원 언덕', locked: null }],
    actors, enemies, triggers, interact, anchors, breakables,
    lightables: now ? [{ id: 'hedge_court', kind: 'thorn', x: 620, z: 447, y: 0, r: 60, group: 'court', lit: !!F.thorn_court, box: { x0: 400, x1: 840, z0: 424, z1: 472 } }, ...mir.slice(2).map(([id, x]) => ({ id, kind: 'mirror', x, z: ZF - 20, y: 100, r: 60, group: 'corridor', lit: false })), ...CX.map((x, i) => candle('c' + (i + 1), x)), ...CONVENT.mirrors.map((x, i) => ({ id: 'b' + (i + 1), kind: 'mirror', x, z: BZ1 - 20, y: 100, r: 60, group: 'bride', lit: false }))] : [],
    stands: now ? [['court', 690, 350], ['cloister', 1900, 1010], ['mirrors', 4680, 1236], ['chapel_w', 6150, 1190], ['chapel_e', 6850, 1190]].map(([id, x, z]) => ({ id: 'stand_' + id, x, z, r: 120 })) : [],
    wind: now ? [{ id: 'draught_n', x0: 5790, x1: 6330, z0: 1000, z1: 1290, period: 6, gust: 1.2, hard: true, when: '!shutter_n', from: 0 }, { id: 'draught_s', x0: 6590, x1: 7110, z0: 1000, z1: 1290, period: 6, gust: 1.2, hard: true, when: '!shutter_s', from: 0 }] : [],
    stilled: now ? [[8060, 1010, 'stand', N, null, [9120, 1000]], [8230, 1044, 'cup', N, null, [9120, 1010]], [8420, 1044, 'sit', N, null, [9120, 1000]], [8600, 1008, 'turn', W, null, [9120, 1000]], [8250, 1176, 'sit', S, null, [9120, 1230]], [9040, 1165, 'bundle', W, { x0: 9010, x1: 9070, z0: 1110, z1: 1205 }], [9040, 1245, 'stand', W, { x0: 9010, x1: 9070, z0: 1205, z1: 1290 }]].map(([x, z, pose, face, box, to], i) => ({ id: 's' + (i + 1), x, z, pose, face, group: 'hall', freed: !!F.stilled_freed, ...(to ? { to } : {}), ...(box ? { box } : {}) })) : [],
    mirrors: [...mir.map(([id, x]) => ({ id, x, z: ZF - 11, y: 16, w: 96, h: 168, shows: 'twin' })), ...CONVENT.mirrors.map((x, i) => ({ id: 'b' + (i + 1), x, z: BZ1 - 11, y: 16, w: 96, h: 168, shows: 'face' }))],
    changing: now ? [
      { id: 'supper_table', mesh: 'suppertable', x: TX, z: TZ, y: 0, rot: 0, w: 700, h: 43, d: 64, flag: 'stilled_freed', from: 'stopped', to: 'gone', move: 'shrink', secs: 3.2, sound: null, solid: { from: true, to: false }, box: { x0: TX - 350, x1: TX + 350, z0: TZ - 60, z1: TZ + 60 }, collideH: 47, keys: [0, 0.35, 0.7, 0.98, 0.981, 1], look: { ...SUPPER, pool: true } },
      { id: 'hedge_court', mesh: 'thornhedge', x: 620, z: 448, y: 0, rot: 0, w: 440, h: 124, d: 48, flag: 'thorn_court', from: 'grown', to: 'gone', move: 'shrink', secs: 1.2, sound: 'thorn', solid: { from: true, to: false }, look: { tall: 1.22 }, box: { x0: 400, x1: 840, z0: 424, z1: 472 } },
      { id: 'case_now', mesh: 'glasscase', x: AX, z: 1254, y: 63, rot: 0, w: 58, h: 62, d: 34, flag: 'lantern_found', from: 'shut', to: 'open', move: 'swing', secs: 0.6, sound: 'glass', solid: { from: true, to: true }, look: { hold: F.lantern_left ? 'lantern' : null, empties: true } },
      { id: 'chapel_door', mesh: 'sidedoor', x: 7580, z: DZM, y: 0, rot: 0, w: 140, h: 168, d: 20, flag: 'candles_lit', from: 'shut', to: 'open', move: 'shrink', secs: 1.2, sound: 'thorn', solid: { from: true, to: false }, box: { x0: 7564, x1: 7596, z0: DZ0, z1: DZ1 }, look: { thorns: true } },
      { id: 'bride_thorns', mesh: 'thornhedge', x: BX, z: BZ1 + 10, y: 0, rot: 0, w: 236, h: 96, d: 40, flag: 'elsebeth_sent', from: 'alive', to: 'withered', move: 'shrink', secs: 2.4, sound: 'thorn', solid: { from: false, to: false } },
      { id: 'anchor_rope', mesh: 'anchorbell', x: BX, z: BZ1 + 56, y: 0, rot: 0, w: 104, h: 172, d: 30, flag: 'anchor_now', from: 'bare', to: 'bare', move: 'ring', secs: 9, pivot: 157, sound: null, solid: { from: false, to: false }, look: { only: 'bell', state: 'dead' } },
    ] : [
      { id: 'anchor_rope', mesh: 'anchorbell', x: BX, z: BZ1 + 56, y: 0, rot: 0, w: 104, h: 172, d: 30, flag: 'anchor_past', from: 'rope', to: 'rope', move: 'ring', secs: 9, pivot: 157, sound: null, solid: { from: false, to: false }, look: { only: 'bell', state: 'rope' } },
      ...[['leaf_n', 5950, 'shutter_n'], ['leaf_s', 6950, 'shutter_s']].map(([id, x, flag]) => ({ id, mesh: 'ironleaves', x, z: ZF, y: 0, rot: 0, w: 84, h: 132, d: 12, flag, from: 'open', to: 'shut', move: 'swing', keys: [0, 0.12, 0.25, 0.37, 0.5, 0.501, 0.63, 0.75, 0.864, 0.866, 1], secs: 0.7, sound: 'shutter', solid: { from: false, to: false } })),
      { id: 'case_past', mesh: 'glasscase', x: AX, z: 1254, y: 63, rot: 0, w: 58, h: 62, d: 34, flag: 'lantern_left', from: 'rose', to: 'lantern', move: 'none', secs: 0.1, sound: 'glass', solid: { from: true, to: true }, look: { swap: true } },
      { id: 'glass_leaves', mesh: 'glassleaves', x: BX, z: BZ1, y: 0, rot: 0, w: 780, h: 176, d: 12, flag: 'prop_stone|prop_wood', from: 'shut', to: 'open', move: 'swing', keys: [0, 0.134, 0.136, 0.25, 0.37, 0.499, 0.5, 0.63, 0.75, 0.88, 1], secs: 0.9, sound: 'shutter', solid: { from: false, to: false }, look: { at: CONVENT.mirrors } },
    ],
  };
}

/** what stands in the rooms and what light falls there. Tonight: blue-grey, black-red roses, tarnished silver and ONE warm colour, the lantern's and what a mirror lets through; 1697: honey and straw */
function dress(q) {
  const { now, past, F, add, deco, L, room, mir, CX, AX, ZF, AZ, CZ, WZ1, HZ, cots, anchors, decals, breakables } = q;
  const HONEY = [1, 0.74, 0.42], MOON = [0.6, 0.76, 1], AMBER = [0.9, 0.56, 0.24], R = rnd(7741);
  const lampW = (chunk, x, y, z, o = {}) => add(chunk, deco('hanglamp', x, y, z), L(x, y - 24, z - 24, o.r ?? 330, HONEY, o.i ?? 0.9)), candleW = (chunk, x, o = {}) => add(chunk, deco('wallcandle', x, 0, o.z ?? ZF, { y0: o.y0 ?? 124, lit: past }), past && L(x, 128, (o.z ?? ZF) - 40, 320, HONEY, o.i ?? 0.95), past && anchors.push({ id: 'wall_' + x, kind: 'candle', x, y: (o.y0 ?? 124) + 14, z: (o.z ?? ZF) - 15, size: 1 }) && null);
  const beams = (chunk, x, w, y = 318, z = ZF) => add(chunk, deco('joists', x + w / 2, y, z, { w, len: 90, herbs: true })), decal = (k, x, z, rx, rz) => decals.push({ k, x, z, rx, rz });
  const worn = (chunk, x, w, h, n, seed, z = ZF, y = 30, off = []) => now && add(chunk, deco('whitefall', x, y, z, { w, h, n: Math.round(n * 1.6), seed, size: 34, foot: y, skin: { cloister: 'cloister', west: 'mirrors', mid: 'mirrors', east: 'mirrors', ward: 'ward', chapel: 'chapel', boss: 'boss' }[chunk], off: off.map(([a, b]) => [a - x, b - x]) }));
  /** moonlight that lies on a floor as the shape of what it came through */
  const moonOn = (chunk, x, z, o = {}) => now && add(chunk, deco('floorlight', x, 0, z, { w: 90, d: 170, c: [0.3, 0.39, 0.56], k: 1, ...o }));

  // ── court ──
  if (now) {
    room('court', [300, 900], 420, 260, 820, 0.62, MOON); room('court', [620], 380, 640, 760, 0.74, MOON);
    add('court', deco('thorncoil', 300, 0, 728, { r: 30, h: 150, n: 5 }), deco('roseclimb', 130, 0, 856, { w: 220, h: 210, dens: 5, roses: 0.4 }), deco('roseclimb', 1060, 0, 856, { w: 240, h: 240, dens: 5, roses: 0.4 }), 
      deco('tilebits', 200, 0, 800, { w: 300, d: 80, n: 14 }), deco('tilebits', 980, 0, 810, { w: 300, d: 70, n: 12 }), deco('gardenhedge', 60, 0, 470, { len: 260, w: 44, h: 76, seed: 4 }), deco('reeds', 1120, 0, 500, { w: 110, n: 16, h: 42, seed: 6 }), deco('reeds', 90, 0, 250, { w: 110, n: 16, h: 44, seed: 3 }), deco('deadtree', 1160, 0, 352, { h: 210 }), deco('reeds', 300, 0, 150, { w: 150, n: 18, h: 38, seed: 11 }), deco('reeds', 960, 0, 180, { w: 170, n: 20, h: 40, seed: 12 }), deco('tilebits', 330, 0, 330, { w: 180, d: 90, n: 12 }), deco('roseclimb', 180, 0, 428, { w: 170, h: 58, dens: 5, roses: 0.4 }), deco('roseclimb', 1010, 0, 428, { w: 170, h: 58, dens: 5, roses: 0.4 }), deco('tilebits', 1090, 0, 330, { w: 140, d: 90, n: 12 }));
    // D3: where the way goes on. The moon stands behind the east door and lies on the earth before it; a lesser light lies on the path up to the hedge
    add('court', deco('lightfall', 0, 0, 0, { at: [[1198, 566], [1198, 694], [770, 716], [800, 556]], mat: 'cobworn', c: [0.62, 0.78, 1.08], k: 1.25 }), deco('lightfall', 0, 0, 0, { at: [[2196, 720], [2196, 900], [1800, 930], [1840, 700]], mat: 'sod', c: [0.5, 0.66, 0.96], k: 0.9 }), L(1166, 96, 640, 250, MOON, 1.5), L(1000, 170, 640, 330, MOON, 0.8), L(620, 190, 110, 560, [0.8, 0.9, 1], 1.05), deco('r_arbour', 600, 0, 842, { h: 178, sz: 0.5, k: 0.62, tint: [0.78, 0.72, 0.86], shadow: false }));
    worn('court', 40, 1120, 130, 7, 5, 860, 34, [100, 300, 470, 730, 900, 1090].map((u) => [u - 30, u + 60])); decal('puddle', 560, 240, 34, 18); decal('puddle', 760, 610, 38, 20); decal('leaves', 330, 640, 90, 50); decal('leaves', 980, 600, 90, 50);
    anchors.push({ id: 'petals_court', kind: 'leaves', x: 620, y: 60, z: 420, size: 1 });
  } else {
    const HAY = { tint: [0.56, 0.54, 0.56], k: 0.78 };   // dull old straw, not gold
    room('court', [300, 900], 420, 380, 860, 0.6, [1, 0.84, 0.6]); for (const x of [250, 560, 720, 1010]) lampW('court', x, 160, 846, { r: 300, i: 0.8 });
    add('court', { t: 'prop', mesh: 'cart', x: 1010, z: 690, h: 104, solid: 62, solidZ: 30, solidH: 70 }, { t: 'prop', mesh: 'crate', x: 682, z: 584, h: 36, w: 52, solid: 28, solidZ: 20, solidH: 40 }, deco('bundle', 684, 36, 584, { n: 1 }), deco('bundle', 742, 0, 566, { n: 2 }), deco('bundle', 1100, 0, 760, { n: 3 }), deco('bundle', 930, 0, 800, { n: 2 }), deco('hayrick', 78, 0, 600, { h: 104, ...HAY }), deco('haypole', 78, 0, 600, { h: 134 }), deco('hayrick', 168, 0, 528, { h: 84, flip: true, ...HAY }), deco('haypole', 168, 0, 528, { h: 110 }), deco('harvest', 220, 0, 830, {}), deco('harvest', 1130, 0, 400, {}), deco('hayrick', 1110, 0, 250, { h: 100, ...HAY }), deco('haypole', 1110, 0, 250, { h: 128 }),
      deco('linen', 170, 0, 700, { w: 150, h: 134, len: 0.8, sway: 0.8 }), deco('linen', 415, 0, 838, { w: 110, h: 134, len: 0.76, sway: 0.6 }), deco('linen', 90, 0, 300, { w: 150, h: 134, len: 0.8, sway: 0.7 }), deco('roseclimb', 1060, 0, 856, { w: 180, h: 170, dens: 3, roses: 0.3, past: true }), deco('appletree', 60, 0, 170, { h: 250 }));
    // D4: the feast. A garland with paper lanterns along the house, the door stands open and lights the path, lanterns on the low wall
    add('court', deco('garland', 0, 170, 858, { at: [40, 170, 330, 505, 694, 850, 1010, 1160], seed: 4 }), deco('opendoor', 600, 0, 860, {}), deco('r_arbour', 600, 0, 838, { h: 178, sz: 0.46, k: 1.1, tint: [1.02, 0.96, 0.8], shadow: false }), deco('lightfall', 0, 0, 0, { at: [[562, 856], [638, 856], [720, 560], [520, 560]], mat: 'cobworn', c: [0.95, 0.55, 0.2], k: 0.85 }), L(600, 70, 800, 330, [1, 0.72, 0.36], 1.5),
      ...[60, 250, 392, 848, 1010, 1140].flatMap((x, i) => [deco('paperlamp', x, 46, 447, { seed: i, r: 8, h: 19, glow: 46 }), L(x, 74, 420, 230, [1, 0.72, 0.36], 0.8)]), L(620, 170, 120, 520, [1, 0.8, 0.52], 0.5));
    for (const x of [1540, 1740, 1940, 2140]) add('cloister', deco('lightfall', 0, 0, 0, { at: [[x - 56, 984], [x + 56, 984], [x + 84, 770], [x - 84, 770]], mat: 'sod', c: [0.9, 0.56, 0.24], k: 0.62 }));   // the lamps of the walk fall through its arches on the garth
    decal('straw', 900, 640, 80, 40); decal('straw', 640, 470, 60, 34); decal('straw', 180, 620, 90, 50); anchors.push({ id: 'chimney', kind: 'smoke', x: 860, y: 330, z: 900, size: 0.4 });
  }
  add('court', deco('sundial', 355, 207, 860));
  add('court', deco('tileroof', 600, 300, 858, { w: 1280, d: 120, rise: 70 }));
  // what lies outside the walls: the hill's meadow, a row of trees, the ridge (one draw)
  { const tree = now ? [0.63, 0.6, 0.75] : [0.7, 0.92, 0.8], fir = now ? [0.12, 0.125, 0.145] : [0.1, 0.17, 0.15], out = (o) => ({ t: 'deco', chunk: 'far', mat: 'sod', y: -6, ...o });
    for (const [x, z, w, d] of [[-3000, -900, 2960, 4200], [1250, -900, 1240, 1310], [-40, 1000, 1260, 2300], [1220, 1330, 1240, 1970]]) q.push(out({ mesh: 'apron', x, z, w, d, cell: 420, k: now ? 0.7 : 0.8 }));
    q.push(out({ mesh: 'firs', x: -900, z: 1500, x1: 700, z1: 1420, n: 9, h: 420, tint: fir, seed: 12 }), out({ mesh: 'firs', x: 900, z: 1560, x1: 2500, z1: 1700, n: 9, h: 430, tint: fir, seed: 17 }), out({ mesh: 'treeline', x: -210, z: 60, x1: -240, z1: 900, n: 4, h: 330, hv: 0.3, wob: 60, kind: 'bare', tint: tree, seed: 4, detail: true }), out({ mesh: 'ridge', x: -3000, z: 2700, x1: 5200, z1: 2700, h: 420, amp: 0.42, seg: 420, depth: 400, tint: now ? [0.5, 0.55, 0.7] : [0.6, 0.62, 0.66], seed: 3 })); }
  // ── cloister ──
  candleW('cloister', 1560, { i: 0.55 }); candleW('cloister', 2060, { i: 0.55 });
  if (now) {
    room('cloister', [1500, 2150], 420, 720, 860, 0.78, MOON); worn('cloister', 1280, 1120, 170, 6, 9, ZF, 30, [[1915, 1950]]); add('cloister', deco('whitefall', 1240, 30, 756, { side: 'R', w: 330, h: 236, n: 8, size: 40, seed: 23, foot: 30, skin: 'cloister', off: [[0, 226]] }));
    for (const i of [0, 1, 2, 3, 4, 5]) if (i !== 2) moonOn('cloister', 1340 + 200 * i, AZ + 6, { w: 140, d: -165, skew: 0.18, c: [0.5, 0.64, 0.9] });
    add('cloister', deco('rosehang', 1770, 206, AZ + 60, { w: 260, h: 130, dens: 5 }), deco('rosehang', 2060, 206, AZ - 10, { w: 170, h: 90, dens: 5 }), deco('roseclimb', 1740, 0, AZ - 14, { w: 90, h: 190, dens: 9, roses: 0.4 }), deco('roseclimb', 2240, 0, AZ - 14, { w: 80, h: 170, dens: 8, roses: 0.4 }), deco('roseclimb', 1330, 0, ZF - 2, { w: 150, h: 200, dens: 5, roses: 0.4 }),
      deco('tilebits', 1780, 0, AZ - 40, { w: 260, d: 90, n: 18 }), deco('tilebits', 1840, 0, 1190, { w: 220, d: 90, n: 12 }), deco('reeds', 1520, 0, 660, { w: 150, n: 16, h: 40, seed: 5 }), deco('reeds', 2120, 0, 940, { w: 130, n: 14, h: 36, seed: 8 }), deco('thornhedge', 1330, 0, 470, { w: 150, h: 70, d: 40, n: 8, seed: 5 }), deco('thornhedge', 2350, 0, 480, { w: 150, h: 66, d: 40, n: 8, seed: 8 }));
    add('cloister', ...[1590, 1640, 1690, 1990, 2040, 2090].filter((_, i) => i !== 1 && i !== 5).map((x, i) => deco('gardenhedge', x, 0, 560, { len: 100 + 50 * (i % 2), w: 20, h: 13 + 4 * (i % 3), seed: 20 + i })), deco('gardenhedge', 1470, 0, 760, { len: 150, w: 30, h: 34, seed: 31 }), deco('gardenhedge', 2190, 0, 700, { len: 190, w: 30, h: 38, seed: 33 }), deco('tilebits', 1650, 0, 880, { w: 200, d: 90, n: 9 }));   // the herb beds of 1697, gone wild and dead
    decal('leaves', 1700, 1040, 100, 40); decal('leaves', 2000, 640, 90, 50); decal('puddle', 1370, 800, 30, 20); anchors.push({ id: 'petals_garth', kind: 'leaves', x: 1780, y: 120, z: 1080, size: 1 });
  } else {
    room('cloister', [1500, 2150], 420, 800, 860, 0.18, [1, 0.84, 0.6]); for (const i of [0, 1, 2, 3, 4, 5]) lampW('cloister', 1340 + 200 * i, 196, AZ + 10, { r: 210, i: 0.2 });
    add('cloister', { t: 'prop', mesh: 'crate', x: 1690, z: 1090, h: 34, w: 60, solid: 34, solidZ: 22, solidH: 60 }, deco('bundle', 1690, 34, 1090, { n: 1 }), deco('cat', 1692, 58, 1084, { s: 1.5 }), deco('bundle', 1770, 0, 1080, { n: 3 }), deco('bundle', 1480, 0, 1250, { n: 3 }), deco('bundle', 2300, 0, 1254, { n: 3 }), deco('harvest', 1940, 0, 1262, {}), ...[1590, 1640, 1690, 1990, 2040, 2090].map((x, i) => deco('gardenhedge', x, 0, 560, { len: 130 + 40 * (i % 2), w: 20, h: 15 + 5 * (i % 3), seed: 20 + i })), deco('gardenhedge', 1470, 0, 610, { len: 330, w: 34, h: 38, seed: 4 }), deco('gardenhedge', 2180, 0, 610, { len: 330, w: 34, h: 38, seed: 9 }), deco('roseclimb', 1330, 0, ZF - 2, { w: 120, h: 150, dens: 3, roses: 0.3, past: true }));
    decal('straw', 1730, 1000, 70, 36); decal('straw', 2050, 1180, 60, 30);
  }
  // ── corridor ──
  beams('west', 2480, 910); beams('east', 4150, 1330);
  for (const [i, x] of [[0, 3130], [1, 4320], [2, 5230]]) {   // three deep windows between the mirrors; that night their leaves are shut and barred, tonight two have rusted open
    const chunk = x < 3500 ? 'west' : 'east', openW = now && i !== 1; add(chunk, deco('nightwindow', x, 0, ZF, { w: 84, h: 140, y0: 96, leaves: openW ? 'open' : 'shut', moon: i === 2, openDeg: 150 }));
    if (openW) { if (i) moonOn(chunk, x, ZF - 30, { w: 96, d: 230, shape: 'beam', spread: 1.25, skew: -0.22, c: [0.3, 0.4, 0.58] }); add(chunk, L(x, 190, ZF - 70, 330, MOON, 0.9)); }
  }
  for (const x of [2560, 2810, 2990, 3270, 3420, 4210, 4440, 4680, 4880, 5120, 5424]) candleW(x < 3500 ? 'west' : 'east', x, { i: 0.7 }); candleW('mid', 4030, { i: 0.7 });
  if (now) {
    room('west', [2640, 3300], 320, 1080, 520, 0.36, MOON); room('mid', [3780], 320, 1140, 520, 0.5, MOON); room('east', [4400, 5050], 320, 1080, 560, 0.34, MOON);
    for (const [, x] of mir) { const chunk = x < 3000 ? 'west' : x < 4000 ? 'mid' : 'east'; add(chunk, deco('floorlight', x, 0, ZF - 12, { shape: 'beam', w: 74, d: 170, c: AMBER, k: 0.62, base: 0.16, spread: 1.9 }), L(x, 60, ZF - 70, 190, [1, 0.66, 0.32], 0.34)); }   // what burns behind the glass that night falls out onto tonight's tiles
    worn('west', 2500, 900, 230, 5, 3, ZF, 30, [[2715, 3045], [2636, 2744], [3070, 3190]]); worn('east', 4170, 1290, 230, 7, 12, ZF, 30, [[4260, 4380], [4500, 4620], [4750, 4830], [4940, 5060], [5160, 5300]]);
    add('west', deco('roseclimb', 3480 - 100, 0, ZF - 2, { w: 160, h: 220, dens: 4, roses: 0.36 }), deco('tilebits', 2700, 0, 1060, { w: 160, d: 70, n: 8 })); add('mid', deco('tilebits', 3680, 0, 1060, { w: 160, d: 80, n: 8 }));
    add('east', deco('roseclimb', 4180, 0, ZF - 2, { w: 120, h: 180, dens: 5, roses: 0.36 }), deco('smallmirror', 4790, 0, ZF, { cracked: true, w: 60, h: 100, y0: 98 }), deco('smallmirror', 4400, 0, ZF, {}), deco('smallmirror', 5368, 0, ZF, { cracked: true })); decal('puddle', 5190, 1120, 34, 20); decal('leaves', 5200, 1200, 70, 40);
    anchors.push({ id: 'mist_pit', kind: 'mist', x: 3170, y: -120, z: 1150, size: 1.6 });
  } else {
    room('west', [2640, 3200], 300, 1100, 560, 0.36, HONEY); room('mid', [3780], 300, 1150, 560, 0.5, HONEY); room('east', [4400, 5050], 300, 1100, 560, 0.36, HONEY);
    add('west', deco('bundle', 3230, 0, 1262, { n: 3 }), deco('smallmirror', 2900, 0, ZF, {})); add('east', deco('bundle', 4260, 0, 1262, { n: 2 }), deco('smallmirror', 4790, 0, ZF, { w: 60, h: 100, y0: 98 }), deco('smallmirror', 4400, 0, ZF, {}), deco('smallmirror', 5368, 0, ZF, {})); decal('straw', 3100, 1200, 60, 30);
  }
  // ROOMS: moonlight that comes in on the open side and lies on the front of the floors (tonight they were nearly black). Low and before him: it lights the floor and hardly the walls
  const pale = (chunk, xs, i, o = {}) => now && add(chunk, xs.map((x) => L(x, o.y ?? 210, o.z ?? 900, o.r ?? 620, [0.84, 0.9, 1], i)));
  pale('west', [2620], 0.72, { z: 1000 }); pale('mid', [3800], 0.34, { z: 1000 }); pale('east', [4400, 4900, 5330], 0.34, { z: 1000 }); pale('chapel', [5780, 6240, 6700, 7160], 0.74, { z: 880 }); pale('ward', [3770], 0.4, { z: 1500, r: 460, y: 240 }); pale('hall', [7850, 8350, 8850], 0.62); pale('rest', [9640], 0.46, { z: 860, r: 800 });
  // ── the sick room ──
  add('ward', deco('joists', 3770, 300, WZ1, { w: 670, len: 70 }), ...[3604, 3936].map((x) => deco('nightwindow', x, 0, WZ1, { w: 70, h: 104, y0: 132, leaves: now ? 'open' : 'shut', openDeg: 150 })));
  if (now) {
    room('ward', [3770], 320, 1560, 560, 0.4, MOON); for (const x of [3604, 3936]) { add('ward', L(x, 170, WZ1 - 60, 260, MOON, 0.8)); moonOn('ward', x - 20, 1660, { w: 80, d: 200, shape: 'beam', spread: 1.3, skew: -0.2, c: [0.28, 0.38, 0.54] }); } worn('ward', 3440, 660, 200, 4, 6, WZ1, 70, [[3560, 3650], [3890, 3985]]);
    add('ward', ...cots.slice(0, 7).filter((_, i) => i % 2 === 0).map((x) => deco('linen', x + 41, 0, 1712, { rot: 1, w: 120, h: 126, torn: true })), deco('roseclimb', 4070, 0, WZ1 - 2, { w: 70, h: 220, dens: 7, roses: 0.36 }));
  } else {
    room('ward', [3770], 300, 1540, 520, 0.5, HONEY); for (const x of [3524, 3678, 3862, 4030]) add('ward', deco('wallcandle', x, 0, WZ1, { y0: 150, lit: true }), L(x, 140, WZ1 - 50, 280, HONEY, 0.66));
    add('ward', ...cots.slice(0, 7).map((x) => deco('linen', x + 41, 0, 1712, { rot: 1, w: 124, h: 128 })), deco('longtable', 3560, 0, 1410, { w: 150, h: 44, d: 40, bowls: 3, bare: true }));
  }
  // ── chapel ──
  add('chapel', ...[5760, 6150, 6400, 6700, 6950 - 100, 7050 + 60, 7470].filter((x) => ![6400, 6700, 6850].includes(x)).map((x) => deco('pilaster', x, 0, ZF, {})), deco('pilaster', 6432, 0, ZF, { ribs: [-1, 0] }), deco('pilaster', 6668, 0, ZF, { ribs: [0, 1] }), deco('pilaster', 6850, 0, ZF, {}), deco('rosewindow', AX, 268, ZF, { r: 74, lit: now && !!F.candles_lit }));
  if (now) {
    room('chapel', [5800, 6550, 7300], 360, 1000, 520, 0.17, MOON); worn('chapel', 5560, 1960, 250, 9, 21, ZF, 30, [[6060, 6100], [5735, 5785], [5890, 6010], [6125, 6175], [6410, 6690], [6690, 6890], [6890, 7010], [7090, 7490], [5600, 5700]]);
    for (const [x, f] of [[5950, F.shutter_n], [6950, F.shutter_s]]) if (!f) { add('chapel', L(x, 180, ZF - 80, 300, MOON, 0.7)); moonOn('chapel', x, ZF - 40, { mat: 'rosetile', w: 92, d: 260, shape: 'beam', spread: 1.3, skew: -0.2, c: [0.24, 0.33, 0.5], base: 0.12 }); }
    if (F.prop_stone) add('chapel', deco('floorlight', 6750, 0, ZF - 24, { mat: 'rosetile', shape: 'beam', w: 90, d: 150, c: [0.5, 0.06, 0.045], k: 0.6, base: 0.1 }), L(6750, 110, ZF - 60, 200, [1, 0.16, 0.1], 0.42));
    add('chapel', deco('roseclimb', 7500, 0, ZF - 2, { w: 110, h: 250, dens: 5, roses: 0.4, wild: true }), deco('roseclimb', 7270, 0, ZF - 2, { w: 180, h: 150, dens: 3, roses: 0.36, wild: true }), deco('tilebits', 7420, 0, 870, { w: 130, d: 70, n: 10 })); decal('leaves', 5980, 1140, 90, 40); decal('leaves', 7380, 1180, 80, 50);
  } else {
    room('chapel', [5800, 6550, 7300], 340, 980, 640, 0.32, HONEY); for (const [i, x] of CX.entries()) { add('chapel', L(x, 120, ZF - 50, 330, HONEY, 0.34)); add('chapel', deco('litwick', x, 94, 1262)); } candleW('chapel', 7515); candleW('chapel', 5716);
    add('chapel', deco('bundle', 7300, 0, 1262, { n: 3 }));
  }
  dressBack({ push: q.push, now, past, F, add, deco, L, room, candleW, beams, worn, moonOn, decal, anchors, ZF });   // hall, before the door, mirror room (convent_back.js)
  // ── things he can break: along the walls and in the corners, off every way ──
  const B = (kind, x, z, rot = 0) => breakables.push({ kind, x, z, ...(rot ? { rot } : {}) });
  for (const [k, x, z, r] of now ? [['pot', 150, 140], ['jar', 190, 120], ['barrel', 1120, 700], ['crate', 1150, 180, 0.2], ['jar', 760, 820], ['pot', 200, 820], ['crate', 1290, 1250, 0.1], ['pot', 1700, 1258], ['jar', 1740, 1262], ['urn', 2390, 1250], ['barrel', 2390, 560], ['jar', 2520, 1040], ['pot', 3650, 1032], ['jar', 4120, 1030], ['jar', 4900, 1262], ['pot', 5400, 1032], ['crate', 4290, 1030, 0.15],
    ['jar', 3490, 1420], ['pot', 4050, 1420], ['urn', 4054, 1470], ['urn', 6250, 890], ['jar', 7480, 880], ['pot', 7520, 920], ['crate', 5570, 830, 0.2], ['urn', 7300, 1010]]
    : [['jar', 170, 130], ['barrel', 1130, 160], ['barrel', 1160, 210], ['pot', 760, 826], ['crate', 1160, 60, 0.15], ['jar', 1840, 1262], ['pot', 1886, 1258], ['barrel', 2400, 1240], ['crate', 1280, 1250, 0.1], ['jar', 3010, 1262], ['pot', 2530, 1030], ['jar', 4120, 1030], ['pot', 4900, 1262], ['jar', 3490, 1420], ['pot', 4050, 1420], ['jar', 7480, 880], ['pot', 7520, 920], ['barrel', 5570, 830], ['crate', 9190, 850, 0.1], ['jar', 7650, 1258], ['barrel', 9050, 1250]]) B(k, x, z, r);
}
