// WORLD: the convent's hill, tonight and in 1697 (PIECE 2 sheet 4.1, docs/v2/AREA_FORMAT.md 17). One layout for both nights: the back road from the graveyard's side gate,
// a bend under a bank, the gorge with its bridge (a line 170 wide in 1697, two stumps tonight), the road bell before it and the empty post beyond it, the rose wall and
// its gate. x 0..1200, z 0..2300: `lane` 묘지 뒷길 (z < 860), `gorge` 골짜기 다리 (860..1430), `wall` 장미 담장 (1430..).
// The far side is reached only by its own bell (spawn `far`, in area.entry); the whip ring on the near edge is the way back.
import { D, inChunk, rect } from './gen.js';
import { beyondHill } from './beyond.js';
import { modelOf } from '../char3d/standins.js';

export const HILL = { bridge: [695, 865], near: 1060, far: 1330, gate: 620, gateZ: 2060, bank: 56 };   // the numbers other files may need

/** flags: bridge_bell (both nights: the post beyond the gorge has its bell) · gate_held (1697: the gate stands open) · sera_convent (tonight: the thorns have let the gate go) */
export function rosehill(era = 'now', flags = {}) {
  const now = era === 'now', hung = !!flags.bridge_bell, open = now ? !!flags.sera_convent : !!flags.gate_held, P = [], anchors = [], add = (chunk, ...parts) => P.push(...inChunk(chunk, parts.flat()));
  const [BX0, BX1] = HILL.bridge, ZN = HILL.near, ZF = HILL.far, BY = HILL.bank, GX = HILL.gate, GZ = HILL.gateZ, BXM = (BX0 + BX1) / 2;
  const WARM = [1, 0.74, 0.4], COLD = [0.7, 0.85, 1];
  const soil = (x, z, w, d, o = {}) => ({ t: 'floor', x, z, w, d, mat: 'dirt', ...o, kit: { mat: 'soil', rag: 40, cell: 44, ...o.kit } });
  const shut = (x, z, w, d, o = {}) => ({ t: 'blocker', x, z, w, d, y: -300, h: 1300, ...o });
  // ── the lane: the road comes in at the south-west, bends under the bank and runs north to the bridge ──
  add('lane', soil(200, 0, 440, 620), soil(640, 380, 360, 240), soil(560, 620, 440, ZN - 620, { thick: 560 }), soil(200, 620, 360, ZN - 620, { y: BY, thick: 560 + BY }),
    { t: 'stairs', x: 330, z: 572, w: 96, d: 48, h: BY, dir: 'z+', steps: 4, mat: 'stone', kit: { cheeks: 'LR' } },
    soil(0, 0, 200, ZN, { walk: false, thick: 560, kit: { sides: true } }), soil(640, 0, 560, 380, { walk: false, kit: { sides: true } }), soil(1000, 380, 200, ZN - 380, { walk: false, thick: 560, kit: { sides: true } }),
    shut(140, -60, 60, ZN + 60), shut(200, -60, 440, 60), shut(640, -60, 40, 420), shut(640, 340, 420, 40), shut(1000, 380, 60, ZN - 380));
  // ── the far bank ──
  add('wall', soil(160, ZF, 920, GZ - ZF, { thick: 560 }), soil(0, ZF, 160, GZ - ZF, { walk: false, thick: 560, kit: { sides: true } }), soil(1080, ZF, 120, GZ - ZF, { walk: false, thick: 560, kit: { sides: true } }),
    soil(0, GZ, 1200, 240, { kit: { rag: 0 } }),
    shut(100, ZF, 60, 1000), shut(1080, ZF, 60, 1000), shut(160, GZ + 100, 920, 60));
  // ── the gorge: the bridge that night, its stumps tonight ──
  if (now) add('gorge', { t: 'blocker', x: 0, z: ZF - 46, w: 1200, d: 14, y: -400, h: 1300, gorge: true });   // no roll in the air carries a body over (the ring's pull is not held by it: it only shuts the way north)
  else add('gorge', { t: 'floor', x: BX0, z: ZN, w: BX1 - BX0, d: ZF - ZN, y: 0, thick: 14, mat: 'wood', state: 'bridge', kit: { mat: 'planks', cell: 40 } },
    shut(BX0 - 40, ZN, 40, ZF - ZN, { h: 340, state: 'bridge' }), shut(BX1, ZN, 40, ZF - ZN, { h: 340, state: 'bridge' }));
  // ── the rose wall and its gate ──
  const wallKit = (o = {}) => ({ style: 'rubble', lower: 'plaster', faces: 'F', plinth: 22, coping: true, ...o });
  add('wall', { t: 'wall', x: 160, z: GZ, w: GX - 76 - 160, d: 40, h: 146, collideH: 900, mat: 'plaster', kit: wallKit() }, { t: 'wall', x: GX + 76, z: GZ, w: 1080 - GX - 76, d: 40, h: 146, collideH: 900, mat: 'plaster', kit: wallKit() },
    { t: 'blocker', x: GX - 76, z: GZ, w: 10, d: 40, y: 0, h: 900 }, { t: 'blocker', x: GX + 66, z: GZ, w: 10, d: 40, y: 0, h: 900 });
  // ── things ──
  add('lane', { t: 'deco', mesh: 'candles', x: 584, z: 672, light: { r: 190, i: 1.15, y: 24 } },
    { t: 'prop', mesh: 'roadbell', x: 960, z: 962, h: 176, solid: 16, solidZ: 14, solidH: 150, state: now ? 'rusty' : 'hung', old: now, light: { r: 170, i: 0.7, y: 120, c: now ? [0.6, 0.86, 0.9] : [1, 0.82, 0.5] } },
    { t: 'prop', mesh: 'whipring', x: 912, z: ZN - 14, h: 150, solid: 12, solidZ: 12, solidH: 170, light: { r: 150, i: 0.6, y: 150, c: [0.62, 0.86, 1] } });
  if (now) add('lane', { t: 'prop', mesh: 'fingerpost', x: 632, z: 1012, h: 150, solid: 14, solidZ: 12, solidH: 140, old: true });
  add('wall', { t: 'prop', mesh: 'roadbell', x: 930, z: 1424, h: 176, solid: 16, solidZ: 14, solidH: 150, state: hung ? (now ? 'rusty' : 'hung') : 'empty', old: now, light: hung ? { r: 170, i: 0.7, y: 120, c: now ? [0.6, 0.86, 0.9] : [1, 0.82, 0.5] } : null });
  P.push(...beyondHill(now));
  const S = [0, -1], N = [0, 1];
  const G_CORPSES = [[520, 1880], [620, 1850], [720, 1884], [206, 1690], [212, 1780], [204, 1870], [1034, 1720], [1030, 1830]];
  const enemies = now ? [
    ...[[420, 480], [540, 520], [262, 176], [590, 170]].map(([x, z], i) => ({ kind: 'ghost_nun', x, z, group: 'hill_ghosts', wake: 'trigger', wave: i < 2 ? 0 : 1 })),
    ...[[730, 450], [880, 500], [700, 590]].map(([x, z]) => ({ kind: 'skeleton_soldier', x, z, group: 'hill_bend', wake: 'trigger', face: [-1, 0] })), { kind: 'skeleton_mage', x: 440, z: 720, group: 'hill_bend', wake: 'trigger', face: S },
    ...[[640, 1150], [760, 1190], [880, 1140], [980, 1200]].map(([x, z]) => ({ kind: 'bat', x, z, group: 'hill_bend', wake: 'trigger', wave: 1 })),
    ...(hung ? [0, 2, 3, 5, 6].map((i) => ({ kind: 'skeleton_soldier', x: G_CORPSES[i][0], z: G_CORPSES[i][1], group: 'wall_bones', wake: 'trigger', rise: true, state: 'bridge_bell' })) : []),
  ] : [
    ...[[780, 1180, 0], [760, 1240, 0], [800, 1298, 0], [724, 1140, 1], [836, 1216, 1]].map(([x, z, w]) => ({ kind: 'plague_corpse', x, z, group: 'hill_corpses', wake: 'trigger', wave: w, face: S, ...(w ? { from: 'parapet' } : {}) })),
    ...(flags.gate_held ? [] : G_CORPSES.map(([x, z], i) => ({ kind: 'plague_corpse', x, z, group: 'gate_corpses', yard: true, wake: 'trigger', wave: i < 3 ? 0 : i < 6 ? 1 : 2, from: i < 3 ? 'road' : i < 6 ? 'hedge_l' : 'hedge_r', face: i < 3 ? N : i < 6 ? [1, 0] : [-1, 0] }))),
  ];
  const cam = (o) => ({ yaw: 0, pitch: 18 * D, dist: 780, lookY: 50, leadX: 0, leadZ: 110, minX: 400, maxX: 800, zFollow: 1, tallK: 0.14, ...o });
  return {
    id: 'rosehill_' + era, name: '수녀원 언덕', era, twin: 'rosehill_' + (now ? 'past' : 'now'),
    room: 'field', rooms: { lane: 'field', gorge: 'field', wall: 'field' }, music: now ? 'hill_now' : 'hill_past',
    stage: {
      id: 'rosehill_' + era, name: '수녀원 언덕', wear: era, grow: { seed: 11, field: 3600, k: 1.3 },
      sky: { img: now ? 'bg/hub' : 'bg/hub', crop: 0.5, span: 84 * D, bottom: -7 * D, top: now ? [0.05, 0.03, 0.045] : [0.03, 0.045, 0.08], tint: now ? null : [112, 126, 158, 0.86] },
      fog: now ? { color: [0.105, 0.12, 0.15], near: 950, far: 2700, max: 0.95 } : { color: [0.09, 0.095, 0.12], near: 950, far: 3300, max: 0.9 },
      light: now ? { ambient: [0.26, 0.3, 0.37], moon: [0.62, 0.42, 0.42], moonDir: [0.447, 0.745, -0.496], shade: [-0.62, -0.78], key: [0.5, 0.36, 0.42, 1.8], rimK: 2.3 } : { ambient: [0.32, 0.33, 0.42], moon: [0.5, 0.52, 0.66], moonDir: [0.447, 0.745, -0.496], shade: [-0.62, -0.78], key: [0.36, 0.4, 0.54, 1.8], rimK: 2.0 },
      sections: [
        { id: 'lane', label: '묘지 뒷길', x0: 0, x1: 1200, z0: -100, z1: 860, cam: cam({}) },
        { id: 'gorge', label: '골짜기 다리', x0: 0, x1: 1200, z0: 860, z1: 1430, cam: cam({ pitch: 22 * D, dist: 860, leadZ: 130, minX: 480, maxX: 800 }) },
        { id: 'wall', label: '장미 담장', x0: 0, x1: 1200, z0: 1430, z1: 2300, cam: cam({ pitch: 19 * D, dist: 860, leadZ: 120, minX: 470, maxX: 770 }) },
      ],
      parts: P, decals: [],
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
    actors: now ? [{ id: 'sera', model: 'sera', x: GX - 70, z: 1960, face: S, talk: 'sera.wall', pose: 'lantern', when: 'sera_convent' }]
      : [{ id: 'sister_watch', model: modelOf('nun'), x: 640, z: 990, face: S, talk: 'sister.watch', pose: 'lantern' }, { id: 'agnes', model: modelOf('agnes'), x: GX, z: 2010, face: S, talk: 'agnes.gate', pose: 'lantern', when: 'gate_held' }],
    enemies,
    triggers: now ? [{ id: 'hill_enter', ...rect(200, 230, 440, 50), event: 'hill.enter', once: false }, { id: 'gorge_edge', ...rect(200, 880, 800, 50), event: 'gorge.edge', once: false }, { id: 'ring_near', ...rect(160, ZF, 920, 44), event: 'gorge.ring', once: false }]
      : [{ id: 'bridge_mid', ...rect(BX0, 1090, 170, 40), event: 'bridge.mid', once: false }, { id: 'gate_press', ...rect(160, 1600, 920, 50), event: 'gate.press', once: false }],
    interact: [
      { id: 'hill_bell', kind: 'bell', x: 930, z: 930, r: 70, label: '종 치기', event: 'bell.ring' },
      { id: 'gorge_ring', kind: 'ring', x: 912, z: ZN - 14, y: 0, h: 150, r: 300, label: '채찍 걸기', event: 'ring.hook', landing: { x: 890, y: 0, z: 1006 } },
      { id: 'hill_rest', kind: 'rest', x: 616, z: 700, r: 60, label: '촛불', event: 'rest' },
      ...(now ? [{ id: 'bridge_sign', kind: 'sign', x: 650, z: 980, r: 60, label: '끊긴 다리', event: 'sign.bridge' }] : []),
      ...(!now && !hung ? [{ id: 'bridge_bell', kind: 'bell', x: 900, z: 1396, r: 70, label: '길종 걸기', event: 'hill.hang' }] : now && !hung ? [] : [{ id: 'bridge_bell', kind: 'bell', x: 900, z: 1396, r: 70, label: '종 치기', event: 'bell.ring' }]),
    ],
    anchors, breakables: [],
    changing: [{ id: 'convent_gate', mesh: 'oakgate', x: GX, z: GZ + 14, y: 0, rot: 0, w: 132, h: 150, d: 20, flag: now ? 'sera_convent' : 'gate_held', from: 'shut', to: 'open', move: 'swing', secs: 1.6, sound: 'door', solid: { from: true, to: false }, look: { old: now }, chunk: 'wall' }],
  };
}
