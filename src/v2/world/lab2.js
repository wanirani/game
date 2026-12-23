// WORLD: lab2 - the test hall of PIECE 2 (docs/v2/AREA_FORMAT.md 17). One flat hall, 1,400 x 800, reached by address only (?area=lab2): one of everything the lantern, the
// wind, the stopped figures, the mirrors and the changing parts need, far enough apart that each can be tried alone. A real area (saves work in it); no exit leads here.
import { D, inChunk, rect } from './gen.js';

/** flags: lab_door (the oak door in the east half stands open) · lab_thorn (the hedge in the west has drawn back) */
export function lab2(flags = {}) {
  const P = [], add = (...parts) => P.push(...inChunk('main', parts.flat()));
  add({ t: 'floor', x: 0, z: 0, w: 1400, d: 800, mat: 'stone', kit: { mat: 'flags', cell: 60 } },
    { t: 'blocker', x: 0, z: -60, w: 1400, d: 60, y: -100, h: 1200 },
    { t: 'wall', x: -60, z: -60, w: 60, d: 920, h: 150, collideH: 1000, mat: 'plaster', kit: { style: 'rubble', lower: 'plaster', faces: 'R', plinth: 22, plain: true } },
    { t: 'wall', x: 1400, z: -60, w: 60, d: 920, h: 150, collideH: 1000, mat: 'plaster', kit: { style: 'rubble', lower: 'plaster', faces: 'L', plinth: 22, plain: true } },
    { t: 'wall', x: 0, z: 800, w: 1400, d: 60, h: 260, mat: 'plaster', kit: { style: 'rubble', lower: 'plaster', faces: 'F', plinth: 22, plain: true } },
    // the wall with the changing door: a stub across the north-east corner room (x 1100..1400, z 560)
    { t: 'wall', x: 1040, z: 540, w: 90, d: 30, h: 150, collideH: 1000, mat: 'plaster', kit: { style: 'rubble', lower: 'plaster', plinth: 22, plain: true } },
    { t: 'wall', x: 1230, z: 540, w: 170, d: 30, h: 150, collideH: 1000, mat: 'plaster', kit: { style: 'rubble', lower: 'plaster', plinth: 22, plain: true } },
    { t: 'wall', x: 1040, z: 570, w: 30, d: 230, h: 150, collideH: 1000, mat: 'plaster', kit: { style: 'rubble', lower: 'plaster', faces: 'L', plinth: 22, plain: true } });
  const C = [['l1', 560], ['l2', 700], ['l3', 840]].map(([id, x]) => ({ id, x, z: 690 }));
  for (const c of C) add({ t: 'prop', mesh: 'prayercandle', x: c.x, z: c.z, h: 92, solid: 10, solidZ: 8, solidH: 70 });
  add({ t: 'prop', mesh: 'tallmirror', x: 330, z: 792, w: 96, h: 168 }, { t: 'prop', mesh: 'lanternstand', x: 440, z: 640, solid: 14, solidZ: 12, solidH: 120 },
    { t: 'prop', mesh: 'roadbell', x: 90, z: 330, h: 176, solid: 16, solidZ: 14, solidH: 150, state: 'hung', light: { r: 170, i: 0.7, y: 120, c: [1, 0.82, 0.5] } },
    { t: 'deco', mesh: 'candles', x: 86, z: 150, light: { r: 220, i: 1.1, y: 24 } }, { t: 'light', x: 700, y: 260, z: 400, r: 900, c: [0.7, 0.8, 1], i: 0.7 }, { t: 'light', x: 1240, y: 220, z: 640, r: 420, c: [1, 0.76, 0.44], i: 0.8 });
  const S = [0, -1], N = [0, 1], cam = { yaw: 0, pitch: 26 * D, dist: 880, lookY: 30, leadX: 0, leadZ: 60, minX: 420, maxX: 980, zFollow: 1, tallK: 0.12 };
  return {
    id: 'lab2', name: '시험 방', era: 'now', twin: null, room: 'hall', rooms: { lab: 'hall' }, music: null,
    stage: {
      id: 'lab2', name: '시험 방', wear: 'now',
      sky: { dark: true, img: 'bg/s02_graveyard', crop: 0.66, span: 84 * D, bottom: -7 * D, top: [0.02, 0.026, 0.036] },
      fog: { color: [0.07, 0.085, 0.11], near: 900, far: 3200, max: 0.9 },
      light: { ambient: [0.34, 0.37, 0.43], moon: [0.3, 0.34, 0.4], moonDir: [0.3, 0.9, -0.3], shade: [-0.62, -0.78], key: [0.46, 0.51, 0.6, 2], rimK: 2.2 },
      sections: [{ id: 'lab', label: '시험 방', x0: -60, x1: 1460, z0: -60, z1: 860, cam }], parts: P, decals: [],
    },
    spawns: { default: { x: 160, z: 190, face: N, section: 'lab' }, east: { x: 1180, z: 300, face: N, section: 'lab' } }, exits: [], actors: [],
    enemies: [[960, 180], [1080, 240], [960, 320]].map(([x, z]) => ({ kind: 'skeleton_soldier', x, z, group: 'lab_bones', wake: 'trigger', face: [-1, 0] })),
    triggers: [{ id: 'lab_step', ...rect(860, 60, 40, 400), event: 'lab.step', once: false }],
    interact: [{ id: 'lab_bell', kind: 'bell', x: 124, z: 300, r: 70, label: '종 치기', event: 'bell.ring' }, { id: 'lab_rest', kind: 'rest', x: 120, z: 160, r: 60, label: '촛불', event: 'rest' }],
    anchors: [], breakables: [{ kind: 'jar', x: 60, z: 560 }],
    lightables: [...C.map((c) => ({ id: c.id, kind: 'candle', x: c.x, z: c.z, y: 92, r: 130, group: 'lab', lit: false })),
      { id: 'lab_mirror', kind: 'mirror', x: 330, z: 780, y: 100, r: 60, group: 'lab_glass', lit: false },
      { id: 'lab_hedge', kind: 'thorn', x: 190, z: 460, y: 0, r: 60, group: 'lab_thorn', lit: false, box: { x0: 0, x1: 380, z0: 436, z1: 484 } }],
    stands: [{ id: 'stand_lab', x: 440, z: 640, r: 120 }],
    wind: [{ id: 'lab_draught', x0: 770, x1: 910, z0: 600, z1: 780, period: 6, gust: 1.2, hard: true, when: '!lab_door', from: 0 }],
    stilled: [{ id: 'l_s1', x: 620, z: 330, face: S, pose: 'cup', group: 'lab_still', freed: false }, { id: 'l_s2', x: 690, z: 350, face: [-1, 0], pose: 'stand', group: 'lab_still', freed: false }],
    mirrors: [{ id: 'lab_mirror', x: 330, z: 789, y: 16, w: 96, h: 168, shows: 'face' }],
    changing: [
      { id: 'lab_door', mesh: 'oakgate', x: 1180, z: 555, y: 0, rot: 0, w: 100, h: 140, d: 20, flag: 'lab_door', from: 'shut', to: 'open', move: 'swing', secs: 1.6, sound: 'door', solid: { from: true, to: false }, chunk: 'main' },
      { id: 'lab_hedge', mesh: 'thornhedge', x: 190, z: 460, y: 0, rot: 0, w: 380, h: 116, d: 48, flag: 'lab_thorn', from: 'grown', to: 'gone', move: 'shrink', secs: 1.2, sound: 'thorn', solid: { from: true, to: false }, chunk: 'main' }],
  };
}
