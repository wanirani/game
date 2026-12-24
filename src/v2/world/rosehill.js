// WORLD: the convent's hill, tonight and in 1697 (PIECE 2 sheet 4.1, docs/v2/AREA_FORMAT.md 17). One layout for both nights: the back road from the graveyard's side gate,
// a bend under a bank, the gorge with its bridge (a line 170 wide in 1697, two stumps tonight), the road bell before it and the empty post beyond it, the rose wall and
// its gate. x 0..1200, z 0..2300: `lane` 묘지 뒷길 (z < 860), `gorge` 골짜기 다리 (860..1430), `wall` 장미 담장 (1430..).
// The far side is reached only by its own bell (spawn `far`, in area.entry); the whip ring on the near edge is the way back.
import { D, rnd, inChunk, rect } from './gen.js';
import { modelOf } from '../char3d/standins.js';

export const HILL = { bridge: [695, 865], near: 1060, far: 1330, gate: 620, gateZ: 2060, bank: 56 };   // the numbers other files may need

/** flags: bridge_bell (both nights: the post beyond the gorge has its bell) · gate_held (1697: the gate stands open) · sera_convent (tonight: the thorns have let the gate go) */
export function rosehill(era = 'now', flags = {}) {
  const now = era === 'now', hung = !!flags.bridge_bell, open = now ? !!flags.sera_convent : !!flags.gate_held, P = [], anchors = [], add = (chunk, ...parts) => P.push(...inChunk(chunk, parts.flat()));
  const [BX0, BX1] = HILL.bridge, ZN = HILL.near, ZF = HILL.far, BY = HILL.bank, GX = HILL.gate, GZ = HILL.gateZ, BXM = (BX0 + BX1) / 2;
  const WARM = [1, 0.74, 0.4], COLD = [0.7, 0.85, 1];
  const soil = (x, z, w, d, o = {}) => ({ t: 'floor', x, z, w, d, mat: 'dirt', ...o, kit: { mat: 'sod', rag: 40, cell: 44, ends: false, ...o.kit } });
  const ROAD_S = [[420, -330], [420, -60], [420, 200], [436, 350], [560, 470], [716, 560], [778, 700], [780, 900], [780, ZN + 6]], ROAD_N = [[780, ZF - 6], [778, 1420], [742, 1590], [660, 1760], [GX + 4, 1930], [GX, GZ + 90], [GX, GZ + 380]], RW = 164;
  const r = rnd(4177), lampW = (x, y, z, o = {}) => ({ t: 'light', x, y, z, r: 270, c: WARM, i: 0.82, ...o });
  const shut = (x, z, w, d, o = {}) => ({ t: 'blocker', x, z, w, d, y: -300, h: 1300, ...o });
  // ── the lane: the road comes in at the south-west, bends under the bank and runs north to the bridge ──
  add('lane', soil(200, 0, 440, 620, { kit: { skirt: false } }), soil(640, 380, 360, 240), soil(560, 620, 440, ZN - 620, { thick: 560 }), soil(200, 620, 360, ZN - 620, { y: BY, thick: 560 + BY }),
    { t: 'stairs', x: 330, z: 540, w: 96, d: 80, h: BY, dir: 'z+', steps: 4, mat: 'dirt', kit: { mat: 'soil', tread: 'soil' } }, { t: 'deco', mesh: 'banksteps', x: 378, y: 0, z: 540, w: 96, d: 80, h: BY, steps: 4 },
    soil(0, 0, 200, ZN, { walk: false, thick: 560, kit: { sides: true, skirt: false } }), soil(640, 0, 560, 380, { walk: false, kit: { sides: true, skirt: false } }), soil(1000, 380, 200, ZN - 380, { walk: false, thick: 560, kit: { sides: true } }),
    shut(140, -60, 60, ZN + 60), shut(200, -60, 440, 60), shut(640, -60, 40, 420), shut(640, 340, 420, 40), shut(1000, 380, 60, ZN - 380));
  const low = (x, z, w, d, faces, o = {}) => ({ t: 'wall', x, z, w, d, h: 40, collideH: 900, mat: 'stone', kit: { style: 'low', lower: 'fieldstone', faces, coping: true }, ...o });
  add('lane', low(164, -300, 36, 910, 'FR'), low(640, -300, 36, 630, 'FL'), { t: 'deco', mesh: 'apron', x: -400, y: -0.15, z: -700, w: 2000, d: 712, mat: 'sod', cell: 160, k: 0.92 }, low(1000, 400, 36, ZN - 440, 'FL'),
    { t: 'deco', mesh: 'hillroad', x: 0, y: 0, z: 0, pts: ROAD_S, w: RW, kerb: !now, ruts: now ? 1 : 0.7, seed: 3 },
    { t: 'deco', mesh: 'earthbank', x: 200, y: 0, z: 620, w: 360, d: ZN - 620, h: BY, gap: [130, 226] }, { t: 'deco', mesh: 'bankbrow', x: 200, y: 0, z: 620, w: 360, d: ZN - 620, h: BY, gap: [118, 238], left: true, corner: 134 },
    { t: 'deco', mesh: 'brokenedge', x: 780, y: 0, z: ZN, w: 440, dir: 1, seed: 2 }, { t: 'deco', mesh: 'brokenedge', x: 380, y: BY, z: ZN, w: 360, dir: 1, seed: 5 }, { t: 'deco', mesh: 'brokenedge', x: 100, y: 0, z: ZN, w: 200, dir: 1, seed: 7 }, { t: 'deco', mesh: 'brokenedge', x: 1100, y: 0, z: ZN, w: 200, dir: 1, seed: 9 }, { t: 'deco', mesh: 'brokenedge', x: -450, y: -0.4, z: ZN, w: 900, dir: 1, seed: 12 }, { t: 'deco', mesh: 'brokenedge', x: 1600, y: -0.4, z: ZN, w: 800, dir: 1, seed: 15 });
  // ── the far bank ──
  add('wall', soil(160, ZF, 920, GZ - ZF, { thick: 560 }), soil(0, ZF, 160, GZ - ZF, { walk: false, thick: 560, kit: { sides: true } }), soil(1080, ZF, 120, GZ - ZF, { walk: false, thick: 560, kit: { sides: true } }),
    soil(0, GZ, 1200, 240, { kit: { rag: 0 } }),
    shut(100, ZF, 60, 1000), shut(1080, ZF, 60, 1000), shut(160, GZ + 104, 920, 60), shut(160, GZ + 40, GX - 90 - 160, 64), shut(GX + 90, GZ + 40, 1080 - GX - 90, 64));   // behind the wall he only stands in the gate's own depth
  add('wall', low(124, ZF + 26, 36, GZ - ZF - 26, 'FR'), low(1080, ZF + 26, 36, GZ - ZF - 26, 'FL'), { t: 'deco', mesh: 'hillroad', x: 0, y: 0, z: 0, pts: ROAD_N, w: RW, kerb: !now, ruts: now ? 0.8 : 0.6, seed: 9 },
    { t: 'deco', mesh: 'gorgewall', x: -1900, y: 0, z: ZF, x1: 3100, h: 330, seed: 4 });
  add('wall', { t: 'deco', mesh: 'gorgemist', x: 600, y: -138, z: (ZN + ZF) / 2 + 40, w: 2300, d: 60, n: 8, rows: 1, c: now ? [0.3, 0.32, 0.42] : [0.3, 0.36, 0.46], a: 0.16 });
  // ── the gorge: the bridge that night, its stumps tonight ──
  if (now) add('lane', { t: 'deco', mesh: 'hillstump', x: BXM, y: 0, z: ZN, w: 170, dir: 1 }), add('wall', { t: 'deco', mesh: 'hillstump', x: BXM, y: 0, z: ZF, w: 170, dir: -1 });
  if (now) add('gorge', { t: 'blocker', x: 0, z: ZF - 20, w: 1200, d: 14, y: -400, h: 1300, gorge: true });   // no roll in the air carries a body over (the ring's pull is not held by it: it only shuts the way north)
  else add('lane', { t: 'deco', mesh: 'hillbridge', x: BXM, y: 0, z: (ZN + ZF) / 2, w: 170, len: ZF - ZN }, lampW(BX1 - 10, 96, (ZN + ZF) / 2, { r: 330 })), add('lane', { t: 'floor', x: BX0, z: ZN, w: BX1 - BX0, d: ZF - ZN, y: 0, thick: 14, mat: 'wood', state: 'bridge', kit: { mat: 'planks', cell: 90, ends: false } },
    shut(BX0 - 40, ZN, 40, ZF - ZN, { h: 340, state: 'bridge' }), shut(BX1, ZN, 40, ZF - ZN, { h: 340, state: 'bridge' }));
  // ── the rose wall and its gate ──
  const wallKit = (o = {}) => ({ style: 'rubble', lower: 'lime', faces: 'F', plinth: 22, plain: true, skin: { F: now ? 'hillnow' : 'hill97' }, cell: 28, ...o })   /* MEND 3: its damp and dirt are in its own light grid (skin) */;
  add('wall', { t: 'wall', x: 160, z: GZ, w: GX - 76 - 160, d: 40, h: 146, collideH: 900, mat: 'plaster', kit: wallKit() }, { t: 'wall', x: GX + 76, z: GZ, w: 1080 - GX - 76, d: 40, h: 146, collideH: 900, mat: 'plaster', kit: wallKit() },
    { t: 'deco', mesh: 'tilecope', x: (160 + GX - 104) / 2, y: 150, z: GZ + 20, w: GX - 104 - 160 }, { t: 'deco', mesh: 'tilecope', x: (1080 + GX + 104) / 2, y: 150, z: GZ + 20, w: 1080 - GX - 104 }, { t: 'deco', mesh: 'rosegate', x: GX, y: 0, z: GZ + 16, w: 132, h: 180, d: 60 },
    { t: 'floor', x: 300, z: GZ + 40, w: 240, d: 60, y: 96, thick: 14, mat: 'wood', kit: { mat: 'planks', sides: true, ends: false } },   // the walk behind the wall: from it the sisters look over
    { t: 'deco', mesh: 'farconvent', x: 850, y: 0, z: GZ + 330, hole: 2, door: GX, ...(now ? { glim: [0, 3, 6], ember: true } : {}) },
    { t: 'blocker', x: GX - 76, z: GZ, w: 10, d: 40, y: 0, h: 900 }, { t: 'blocker', x: GX + 66, z: GZ, w: 10, d: 40, y: 0, h: 900 });
  // ── things ──
  add('lane', { t: 'deco', mesh: 'candles', x: 584, z: 672, light: { r: 190, i: 1.15, y: 24 } },
    { t: 'prop', mesh: 'roadbell', fine: true, x: 960, z: 962, h: 176, solid: 16, solidZ: 14, solidH: 150, state: now ? 'rusty' : 'hung', old: now, light: now ? { r: 170, i: 0.7, y: 120, c: [0.6, 0.86, 0.9] } : { r: 170, i: 0.3, y: 60, c: [1, 0.78, 0.5] } },
    { t: 'prop', mesh: 'whipring', x: 912, z: ZN - 14, h: 150, solid: 12, solidZ: 12, solidH: 170, lit: now && hung, light: now && hung ? { r: 150, i: 0.6, y: 150, c: [0.62, 0.86, 1] } : null });   // it only carries him home: dark as long as nobody can stand on the far bank
  if (now) add('lane', { t: 'prop', mesh: 'fingerpost', x: 572, z: 1012, h: 150, solid: 14, solidZ: 12, solidH: 140, old: true });
  add('wall', { t: 'prop', mesh: 'roadbell', fine: true, x: 930, z: 1424, h: 176, solid: 16, solidZ: 14, solidH: 150, state: hung ? (now ? 'rusty' : 'hung') : 'empty', old: now, light: !hung ? null : now ? { r: 170, i: 0.7, y: 120, c: [0.6, 0.86, 0.9] } : { r: 170, i: 0.3, y: 60, c: [1, 0.78, 0.5] } });
  // the two garden hedges the dead come out of: a strip 80 wide lies behind each, with a gap in the middle
  for (const [hx, sd] of [[272, 3], [968, 8]]) for (const [hz, len] of [[1560, 150], [1840, 170]]) add('wall', { t: 'deco', mesh: 'gardenhedge', x: hx, y: 0, z: hz, len, w: 38, h: 70, seed: sd + hz }, { t: 'blocker', x: hx - 18, z: hz, w: 36, d: len, y: 0, h: 700, low: true });
  if (now) add('wall', { t: 'deco', mesh: 'thorncrown', x: GX, y: 0, z: GZ, x0: 168, x1: 1074, h: 150, open, seed: 5 },
    { t: 'deco', mesh: 'limeworn', x: (160 + GX - 116) / 2, y: 22, z: GZ, w: GX - 116 - 160, h: 116, n: 9, r: 30, seed: 3 }, { t: 'deco', mesh: 'limeworn', x: (1080 + GX + 116) / 2, y: 22, z: GZ, w: 1080 - GX - 116, h: 116, n: 9, r: 30, seed: 9 },
    { t: 'deco', mesh: 'tilebits', x: 330, y: 0, z: GZ - 34, w: 300, d: 44, n: 13 }, { t: 'deco', mesh: 'tilebits', x: 880, y: 0, z: GZ - 34, w: 340, d: 44, n: 13 });
  else add('wall', { t: 'deco', mesh: 'roseclimb', x: 360, y: 0, z: GZ - 2, w: 330, h: 130, dens: 3, roses: 0.3, past: true }, { t: 'deco', mesh: 'roseclimb', x: 880, y: 0, z: GZ - 2, w: 330, h: 130, dens: 3, roses: 0.3, past: true },
    ...[230, 440, 800, 1010].flatMap((x) => [{ t: 'deco', mesh: 'hanglamp', x, y: 132, z: GZ - 16 }, lampW(x, 100, GZ - 40)]), { t: 'deco', mesh: 'hanglamp', x: GX, y: 158, z: GZ - 6 }, lampW(GX, 110, GZ - 40, { r: 320 }));
  // graves that thin out along the road; trees; what the harvest left that night, what a hundred years left tonight
  const KG = now ? ['round', 'broken', 'cross', 'point', 'broken', 'round'] : ['round', 'point', 'cross', 'point', 'round', 'round'];
  for (const [x0, w, z0, d, n] of [[30, 110, 60, 480, 6], [716, 420, 60, 250, 9], [1070, 90, 460, 420, 3]]) for (let i = 0; i < n; i++) add('lane', { t: 'deco', mesh: 'grave', kind: KG[(i + n) % 6], x: Math.round(x0 + r() * w), z: Math.round(z0 + d * (i + r() * 0.7) / n), h: Math.round(58 + r() * 36) });
  // the four old trees: that night they are apple trees with the last fruit on them, tonight dead wood
  for (const [c, x, z, h, f] of [['lane', 90, 640, 330], ['lane', 1120, 360, 320, 1], ['wall', 60, 1700, 340, 1], ['wall', 1160, 1600, 320]]) add(c, now ? { t: 'deco', mesh: 'deadtree', x, z, h, ...(f ? { flip: true } : {}) } : { t: 'deco', mesh: 'appletree', x, y: 0, z, h: h * 0.8, leaves: 82 });
  add('lane', { t: 'deco', mesh: 'cross', x: 930, z: 250, h: 150 });
  if (now) add('lane', { t: 'deco', mesh: 'reeds', x: 500, z: 344, w: 90, n: 16, h: 40, seed: 3 }, { t: 'deco', mesh: 'reeds', x: 876, z: 850, w: 90, n: 16, h: 42, seed: 5 }, { t: 'deco', mesh: 'roseclimb', x: 330, y: BY, z: 1010, w: 90, h: 60, dens: 6, roses: 0.35 }, { t: 'deco', mesh: 'thornhedge', x: 1090, y: 0, z: 700, w: 130, h: 90, d: 60, n: 6, seed: 3 });
  else add('lane', { t: 'deco', mesh: 'rick', x: 990, z: 126, h: 130, seed: 3 }, { t: 'deco', mesh: 'rick', x: 1134, z: 226, h: 116, seed: 8 }, { t: 'deco', mesh: 'lanternpost', code: true, x: 146, z: 500, h: 170, c: WARM, flicker: true, light: { r: 330, i: 1.35, y: 118, c: WARM } }, { t: 'deco', mesh: 'lanternpost', code: true, x: 976, z: 452, h: 170, c: WARM, flicker: true, light: { r: 330, i: 1.35, y: 118, c: WARM } });
  P.push(...beyond(now));
  // what moves: tonight dry petals fall from the thorns (no mist: one bank in the gorge was not to be seen and held the effects' governor at 0.40 beside the fights); that night the kitchen's chimney smokes
  if (now) anchors.push({ id: 'petals', kind: 'leaves', x: GX, y: 60, z: GZ - 60, size: 4 });
  else anchors.push({ id: 'chimney', kind: 'smoke', x: 1202, y: 296, z: GZ + 480, size: 1.6 });
  const S = [0, -1], N = [0, 1];
  const G_CORPSES = [[520, 1880], [620, 1850], [720, 1884], [206, 1690], [212, 1780], [204, 1870], [1034, 1720], [1030, 1830], [640, 1880]];   // the last one = a fourth wave from the road (HILL-2, 60 seeds: the usual player 26 s; with two 29, with three 30)
  // nobody of the dead stands about before he is called: wave 1 = the first of a group is not there yet when the way is quiet; it claws itself out of the ground (over the bridge's edge) when the story wakes it
  const enemies = now ? [
    ...[[420, 480], [540, 520], [262, 176], [590, 170]].map(([x, z], i) => ({ kind: 'ghost_nun', x, z, group: 'hill_ghosts', wake: 'trigger', wave: i < 2 ? 0 : 1 })),
    ...[[730, 450], [880, 500], [700, 590]].map(([x, z]) => ({ kind: 'skeleton_soldier', x, z, group: 'hill_bend', wake: 'trigger', wave: 1, rise: true, face: [-1, 0] })), { kind: 'skeleton_mage', x: 440, z: 720, group: 'hill_bend', wake: 'trigger', wave: 1, rise: true, face: S },
    ...[[640, 1150], [760, 1190], [880, 1140], [980, 1200]].map(([x, z]) => ({ kind: 'bat', x, z, group: 'hill_bend', wake: 'trigger', wave: 2 })),
    ...(hung ? [0, 2, 3, 5, 6].map((i) => ({ kind: 'skeleton_soldier', x: G_CORPSES[i][0], z: G_CORPSES[i][1], group: 'wall_bones', wake: 'trigger', wave: 1, rise: true, state: 'bridge_bell' })) : []),
  ] : [
    ...[[812, 1186, 1], [744, 1240, 1], [806, 1300, 1], [724, 1140, 2], [836, 1216, 2]].map(([x, z, w]) => ({ kind: 'plague_corpse', x, z, group: 'hill_corpses', wake: 'trigger', wave: w, rise: true, face: S, from: 'parapet' })),
    ...(flags.gate_held ? [] : G_CORPSES.map(([x, z], i) => ({ kind: 'plague_corpse', x, z, group: 'gate_corpses', yard: true, wake: 'trigger', wave: i < 3 ? 1 : i < 6 ? 2 : i < 8 ? 3 : 4, rise: true, from: i < 3 || i > 7 ? 'road' : i < 6 ? 'hedge_l' : 'hedge_r', face: i < 3 || i > 7 ? N : i < 6 ? [1, 0] : [-1, 0] }))),
  ];
  const cam = (o) => ({ yaw: 0, pitch: 18 * D, dist: 780, lookY: 50, leadX: 0, leadZ: 110, minX: 400, maxX: 800, zFollow: 1, tallK: 0.14, ...o });
  return {
    id: 'rosehill_' + era, name: '수녀원 언덕', era, twin: 'rosehill_' + (now ? 'past' : 'now'),
    banks: (ZN + ZF) / 2,   // the gorge parts the area here: after a fall he stands up on the bank where the bell last set him down (game/chapter.js _rest)
    room: 'field', rooms: { lane: 'field', gorge: 'field', wall: 'field' }, music: now ? 'hill_now' : 'hill_past',
    stage: {
      id: 'rosehill_' + era, name: '수녀원 언덕', wear: era, ground: 'hill_' + era, grow: { seed: 11, field: 2600, k: 1.3, roads: [{ pts: ROAD_S, w: RW }, { pts: ROAD_N, w: RW }] },
      // MEND 3: one whole round moon in each night, its edge free of clouds and walls (the hub's painting had a moon that a cloud and the castle cut off). Tonight the red moon of Eshville, low behind the castle; that night a white one among lit clouds: the graveyard's painting, whose ruin stands hidden behind the mountain (`skyline` below)
      sky: now ? { img: 'bg/s01_village', crop: 0.66, span: 54 * D, bottom: -6.4 * D, top: [0.05, 0.03, 0.045], tint: [150, 62, 66, 0.55] } : { img: 'bg/s02_graveyard', crop: 0.66, span: 92 * D, bottom: -12.6 * D, top: [0.03, 0.045, 0.08], tint: [120, 140, 190, 0.8] },
      fog: now ? { color: [0.13, 0.125, 0.16], near: 1000, far: 3300, max: 0.94 } : { color: [0.135, 0.125, 0.14], near: 1000, far: 3800, max: 0.9 },
      light: now ? { ambient: [0.36, 0.41, 0.52], moon: [0.84, 0.62, 0.62], moonDir: [0.447, 0.745, -0.496], shade: [-0.62, -0.78], key: [0.5, 0.36, 0.42, 1.8], rimK: 2.3 } : { ambient: [0.4, 0.4, 0.47], moon: [0.66, 0.66, 0.78], moonDir: [0.447, 0.745, -0.496], shade: [-0.62, -0.78], key: [0.36, 0.4, 0.54, 1.8], rimK: 2.0 },
      sections: [
        { id: 'lane', label: '묘지 뒷길', x0: 0, x1: 1200, z0: -100, z1: 860, cam: cam({ pitch: 13.5 * D, dist: 740, lookY: 62, leadZ: 140 }) },
        { id: 'gorge', label: '골짜기 다리', x0: 0, x1: 1200, z0: 860, z1: 1430, cam: cam({ pitch: 22 * D, dist: 860, leadZ: 130, minX: 480, maxX: 800 }) },
        { id: 'wall', label: '장미 담장', x0: 0, x1: 1200, z0: 1430, z1: 2300, cam: cam({ pitch: 19 * D, dist: 860, leadZ: 120, minX: 470, maxX: 770 }) },
      ],
      parts: P, decals: (now ? [[600, 1900, 'leaves', 90, 50], [760, 640, 'leaves', 90, 60], [420, 760, 'leaves', 80, 50, BY]] : [[446, 270, 'straw', 52, 34], [640, 520, 'straw', 50, 30], [800, 780, 'straw', 52, 36], [744, 1010, 'straw', 48, 28], [712, 1680, 'straw', 48, 30]]).map(([x, z, k, rx, rz, y]) => ({ k, x, z, rx, rz, ...(y ? { y } : {}) })),
    },
    spawns: {
      default: { x: 420, z: 130, face: N, section: 'lane' }, from_graveyard: { x: 420, z: 130, face: N, section: 'lane' }, bell: { x: 880, z: 936, face: N, section: 'gorge' },
      far: { x: 780, z: 1400, face: N, section: 'gorge' }, from_convent: { x: GX, z: 1950, face: S, section: 'wall' },
    },
    entry: ['far', 'from_convent'],
    exits: [
      { id: 'to_graveyard', ...rect(330, 0, 180, 44), to: 'graveyard_' + era, spawn: 'from_rosehill', label: '안개의 묘지', locked: null },
      { id: 'to_convent', ...rect(GX - 64, GZ + 30, 128, 60), to: 'convent_' + era, spawn: 'gate', label: '장미 수녀원', locked: open ? null : now ? 'story:rosewall' : 'story:conventgate', lockAt: { x0: GX - 66, x1: GX + 66, z0: GZ - 30, z1: GZ } },
    ],
    actors: now ? [{ id: 'sera', model: 'sera', x: GX - 70, z: 1960, face: S, tint: [0.66, 0.66, 0.7], talk: 'sera.wall', pose: 'lantern', when: 'sera_convent' }]
      : [{ id: 'sister_watch', model: modelOf('nun'), x: 640, z: 990, face: S, talk: 'sister.watch', pose: 'lantern', when: '!anchor_rung' }, ...[[372, 'l'], [476, 'r']].map(([x, k]) => ({ id: 'sister_wall_' + k, model: modelOf('nun'), x, z: GZ + 74, face: S, talk: null, pose: 'lantern', apart: true, when: '!anchor_rung' })), ...(flags.anchor_rung ? [] : [{ id: 'agnes', model: modelOf('agnes'), x: GX + 74, z: 1998, face: S, talk: 'agnes.gate', pose: 'lantern', when: 'gate_held' }])],   // after the anchor bell of 1697 (anchor_rung) nobody stands here: they are on their way to the castle
    enemies,
    triggers: now ? [{ id: 'hill_enter', ...rect(200, 230, 440, 50), event: 'hill.enter', once: false }, { id: 'hill_bend', ...rect(650, 390, 430, 330), event: 'hill.bend', wake: 'hill_bend', once: false }, { id: 'hill_bank', ...rect(200, 640, 360, 90), event: 'hill.bend', wake: 'hill_bend', once: false }, { id: 'gorge_edge', ...rect(200, 880, 800, 50), event: 'gorge.edge', once: false }, { id: 'ring_near', ...rect(160, ZF, 920, 44), event: 'gorge.ring', once: false }]
      : [{ id: 'bridge_mid', ...rect(BX0, 1090, 170, 40), event: 'bridge.mid', once: false }, { id: 'gate_press', ...rect(160, 1600, 920, 50), event: 'gate.press', once: false }],
    interact: [
      { id: 'hill_bell', kind: 'bell', x: 930, z: 930, r: 70, label: '종 치기', event: 'bell.ring' },
      ...(now && !hung ? [] : [{ id: 'gorge_ring', kind: 'ring', x: 912, z: ZN - 14, y: 0, h: 150, r: 300, label: '채찍 걸기', event: 'ring.hook', landing: { x: 890, y: 0, z: 1006 } }]),   // tonight it is not offered before anybody can stand beyond
      { id: 'hill_rest', kind: 'rest', x: 616, z: 700, r: 60, label: '촛불', event: 'rest' },
      ...(now ? [{ id: 'bridge_sign', kind: 'sign', x: 592, z: 978, r: 60, label: '끊긴 다리', event: 'sign.bridge' }] : []),
      ...(!now && !hung ? [{ id: 'bridge_bell', kind: 'bell', x: 900, z: 1396, r: 70, label: '길종 걸기', event: 'hill.hang' }] : now && !hung ? [] : [{ id: 'bridge_bell', kind: 'bell', x: 900, z: 1396, r: 70, label: '종 치기', event: 'bell.ring' }]),
    ],
    anchors, breakables: [],
    changing: [{ id: 'convent_gate', mesh: 'oakgate', x: GX, z: GZ + 14, y: 0, rot: 0, w: 132, h: 150, d: 20, flag: now ? 'sera_convent' : 'gate_held', from: 'shut', to: 'open', move: 'swing', secs: 1.6, sound: 'door', solid: { from: true, to: false }, look: { old: now }, chunk: 'wall' }],
  };
}

/** the land the back road runs over and what stands on it far away (all in the chunk `far`) */
const rgb = (r, g, b) => [r / 0.27, g / 0.24, b / 0.2];   // the backdrop's one texture is the soil: a tint that gives this colour
function beyond(now) {
  const Y = -4, tree = now ? rgb(0.17, 0.145, 0.15) : rgb(0.19, 0.22, 0.16), fir = now ? [0.12, 0.125, 0.145] : [0.1, 0.17, 0.15];
  const LEAF = now ? [[0.17, 0.13, 0.11], [0.13, 0.12, 0.1], [0.21, 0.13, 0.1]] : [[0.13, 0.19, 0.09], [0.17, 0.22, 0.1], [0.24, 0.22, 0.09]], row = (x, z, x1, z1, seed, o = {}) => ({ mesh: 'hedgerow', x, y: Y, z, x1, z1, tint: LEAF, seed, k: 1.1, bare: now, ...o });
  return [
    ...[[0, 'L', 0, 1060], [1200, 'R', 0, 1060], [0, 'L', 1330, 1500], [1200, 'R', 1330, 1500]].map(([x, side, z, d]) => ({ mesh: 'meadow', x, y: Y, z, side, w: 4000, d, chunk: z ? 'wall' : 'lane' })),   // MEND 2: one meadow with the floors beside it, no line between them
    { mesh: 'apron', x: -1700, y: Y - 0.6, z: 2300, w: 4600, d: 2000, cell: 230, mat: 'sod', k: 0.84, vary: 0.22 }, { mesh: 'apron', x: -4000, y: Y - 2, z: 2296, w: 9200, d: 5000, cell: 900, mat: 'sod', tile: 420, k: now ? 0.95 : 0.8 },
    // MEND 3: the horizon: a mountain behind the convent that falls away to an open valley under the moon and rises again beyond it, wooded hills before it (it was one flat brown bank). It also stands before what the painted sky holds
    // besides its moon: the bare trees and the ruin of the graveyard's picture, and the second moon of the mirrored picture beside it (tonight at 43 and -47 degrees, that night at 58)
    { mesh: 'skyline', x: 600, y: Y, z: 900, seed: 3, peaks: [[-118, 0], [-100, 800], [-80, 760], [-66, 820], [-54, 1500], [-32, 1850], [-18, 1650], [-9, 1480], [-4, 1080], [1.8, 560], [12, 380], [25, 330], [37, 400], [43, 1200], [50, 1700], [62, 1450], [80, 1250], [100, 1100], [118, 0]],
      ...(now ? { rock: [0.075, 0.05, 0.072], lit: [0.27, 0.085, 0.09], wood: [0.04, 0.03, 0.042], haze: [0.13, 0.115, 0.15] } : { rock: [0.062, 0.076, 0.125], lit: [0.17, 0.2, 0.29], wood: [0.034, 0.05, 0.066], haze: [0.115, 0.12, 0.155] }) },
    { mesh: 'firs', x: -900, y: Y, z: 2300, x1: 130, z1: 2640, n: 9, h: 400, tint: fir, seed: 12 }, { mesh: 'firs', x: 1420, y: Y, z: 2560, x1: 2500, z1: 2240, n: 9, h: 400, tint: fir, seed: 17 },
    ...(now ? [{ mesh: 'treeline', x: -220, y: Y, z: 100, x1: -260, z1: 1000, n: 5, h: 330, hv: 0.3, wob: 60, kind: 'bare', tint: tree, seed: 4, detail: true }, { mesh: 'treeline', x: 1320, y: Y, z: 300, x1: 1380, z1: 1020, n: 4, h: 340, hv: 0.3, wob: 60, kind: 'bare', tint: tree, seed: 9, detail: true }]
      : [[-170, 250, 250], [-190, 900, 240], [1330, 640, 260], [1420, 950, 250]].map(([x, z, h]) => ({ mesh: 'appletree', x, y: Y, z, h, k: 0.8, leaves: 20, apples: false }))),   // that night an orchard stands on both sides of the lane
    row(1290, 1900, 2600, 1760, 5, now ? { n: 11, twigs: 5, leaves: 10 } : {}), row(-1400, 1780, -90, 1930, 8, now ? { n: 11, twigs: 5, leaves: 10 } : {}), row(1320, 1460, 1900, 1640, 3, { n: 6, wob: 150, leaves: now ? 16 : 34, twigs: 8 }), row(-700, 1450, -110, 1620, 6, { n: 6, wob: 150, leaves: now ? 16 : 34, twigs: 8 }),   // hedgerows that part the meadows, and what stands in them
  ].map((p) => ({ t: 'deco', chunk: 'far', mat: 'soil', ...p }));
}
