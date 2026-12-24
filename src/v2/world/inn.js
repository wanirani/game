// WORLD: inside the Black Cat inn, tonight, after the convent (PIECE 2 sheet 4.3; CONVENT-B). One small warm room, cut open at the front; the door is in the cut front wall at the left (he comes in from the lane, as in Eshville), so its posts are only stumps.
// The frame of the talk: his free seat (370, 178) on the near side, Sera across the table at the other bowl (500, 328), between them the window with the leaning moon and Elise asleep on the settle under it. Pieces: src/v2/env/props10.js.
import { D, inChunk, rect } from './gen.js';
import { modelOf } from '../char3d/standins.js';

const W = 780, Z = 460, TX = 430, TZ = 262;   // the room, the table's middle
/** eye points for films and stage (AREA_FORMAT 17.3) */
export const INN = { seat: [370, 178], table: [TX, TZ], sera: [500, 312], elise: [432, 428], marta: [604, 330], window: [452, 180, Z], hearth: [196, 40, Z - 30], door: [120, 70] };

export function inn(flags = {}) {
  const P = [], add = (...p) => P.push(...inChunk('main', p.flat())), wall = { style: 'rubble', lower: 'plaster', plinth: 16, plain: true }, deco = (mesh, x, y, z, o = {}) => ({ t: 'deco', mesh, x, y, z, old: false, ...o }), block = (x, z, w, d, h = 60) => ({ t: 'blocker', x, z, w, d, y: 0, h }), L = (x, y, z, r, c, i) => ({ t: 'light', x, y, z, r, c, i });
  const five = !!flags.p4_hammer_home, FIVE = [TX - 178, TZ];   // (Bran's place at the table, from the night the hammer came home)
  const CD = [252, 336], BED = [-250, 318];   // the chamber's door along z; the bed's middle and where he sits on it
  const HONEY = [1, 0.74, 0.42], N = [0, 1], S = [0, -1], WEST = [-1, 0];
  add({ t: 'floor', x: 0, z: 0, w: W, d: Z, mat: 'wood', kit: { mat: 'planks', cell: 50 } }, { t: 'blocker', x: 0, z: -60, w: W, d: 60, y: -100, h: 1200 },
    { t: 'wall', x: -40, z: 0, w: 40, d: CD[0], h: 330, collideH: 1000, mat: 'plaster', kit: { ...wall, faces: 'R' } }, { t: 'wall', x: -40, z: CD[1], w: 40, d: Z + 60 - CD[1], h: 330, collideH: 1000, mat: 'plaster', kit: { ...wall, faces: 'R' } }, { t: 'wall', x: -40, z: CD[0], w: 40, d: CD[1] - CD[0], y: 146, h: 184, mat: 'plaster', kit: { ...wall, plinth: 0, faces: 'R' } }, block(-40, CD[0], 40, CD[1] - CD[0], 1000), { t: 'wall', x: W, z: 0, w: 40, d: Z + 60, h: 330, collideH: 1000, mat: 'plaster', kit: { ...wall, faces: 'L' } }, { t: 'wall', x: 0, z: Z, w: W, d: 60, h: 330, mat: 'plaster', kit: { ...wall, faces: 'F' } },
    // the cut front: a low stump of wall with the doorway in it, the step, the night's blue on the boards
    deco('doorstump', 120, 0, 10, { w: 112, x0: 0, x1: W }), deco('southwall', 186, 0, 2, { w: W - 186, panel: 104, gone: 0.06, seed: 7, k: 0.8 }), deco('floorlight', 120, 0, 128, { shape: 'beam', w: 96, d: 150, c: [0.1, 0.13, 0.22], k: 1, base: 0.1, spread: 1.2, skew: 0, mat: 'planks' }));
  // PIECE 4: the door of the chamber beside the room, in the west wall. Shut until he sleeps there (from the night the hammer came home it stands ajar): nobody goes in, one sees in (film `asleep`)
  add(deco('sidedoor', -20, 0, (CD[0] + CD[1]) / 2, { w: CD[1] - CD[0], h: 146, open: five ? 62 : 0 }), deco('doorframe', -20, 0, (CD[0] + CD[1]) / 2, { w: CD[1] - CD[0], h: 146, d: 40, lintel: 16 }));
  if (five) add({ t: 'floor', x: -300, z: 200, w: 300, d: Z - 40, walk: false, mat: 'wood', kit: { mat: 'planks', cell: 50 } }, { t: 'wall', x: -340, z: 200, w: 40, d: 260, h: 330, mat: 'plaster', kit: { ...wall, faces: 'R' } }, { t: 'wall', x: -300, z: 420, w: 260, d: 40, h: 330, mat: 'plaster', kit: { ...wall, faces: 'F' } },
    deco('innbed', BED[0], 0, 420, { sat: 420 - BED[1] }), deco('stool3', BED[0] + 62, 0, 392), deco('coatpegs', -112, 0, 420, { w: 84, n: 2, h: 124, seed: 2 }), L(BED[0] + 66, 84, 360, 260, HONEY, 0.95));
  // the hearth and what hangs round it
  add({ t: 'prop', mesh: 'hearth', x: 196, z: Z, w: 176, h: 330, d: 44, lit: true, pot: true, old: false, solid: 92, solidZ: 46, solidH: 200 }, deco('copperrail', 52, 190, Z, { w: 88, n: 4, fine: true }), { t: 'prop', mesh: 'barrel', x: 48, z: Z - 32, h: 54, r: 24, solid: 24, solidZ: 24, solidH: 54 }, deco('woodpile', 316, 0, Z - 20, { w: 54, h: 40 }), block(290, Z - 40, 54, 40));
  // the window with the leaning moon, the settle under it, the dresser, a second rail of copper
  add({ t: 'deco', mesh: 'nightwindow', x: 452, y: 0, z: Z, w: 104, h: 150, y0: 118, moon: true, old: true, disc: 0.2 }, deco('settle', 452, 0, Z - 20, { w: 128 }), block(384, Z - 14, 136, 14, 96), deco('dresser', 640, 0, Z, { w: 156, h: 184, fine: true }), block(560, Z - 38, 160, 38, 176), deco('copperrail', 640, 246, Z, { w: 150, n: 6, fine: true }), deco('panelling', 2, 0, Z, { w: W - 4, h: 104 }), deco('ceilbeams', W / 2, 322, Z, { at: [72, 330, 548, 742], len: 260 }), deco('joists', W / 2, 330, Z, { w: W, len: 50, herbs: true }));
  // the table: four bowls; the place on the near side at the left is his
  add({ t: 'prop', mesh: 'suppertable', x: TX, z: TZ, w: 300, h: 43, d: 64, old: false, places: [[-60, -1], [-60, 1], [70, 1], [72, -1], ...(five ? [[-124, 0, null, 1.4]] : [])], loaves: [0.46], pads: [[-60, -1], [-60, 1], [70, 1], [72, -1]], cloth: true }, block(TX - 150, TZ - 60, 300, 112, 47), deco('ragrug', TX - 40, 0, TZ - 40, { rx: 262, rz: 120 }), ...(five ? [deco('oakchair', FIVE[0], 0, FIVE[1], { rot: 90 * D, w: 42, d: 34, h: 70 }), block(FIVE[0] - 20, FIVE[1] - 22, 40, 44, 40), deco('chalksun', 279, 0, 66, { r: 34 })] : []));   // PIECE 4: the fifth place, at the end by the door: a big bowl, a big chair, nobody in it; and his sign in chalk where he stands watch (the trigger bran_post)
  add(deco('bundle', 742, 0, 414, { n: 3 }), deco('wallcandle', 326, 0, Z, { y0: 176, lit: true }), deco('wallcandle', 550, 0, Z, { y0: 176, lit: true }), { t: 'deco', mesh: 'cat', x: 262, y: 0, z: 382, old: false });
  add(L(196, 60, 370, 430, [1, 0.56, 0.24], 1.25), L(TX, 120, TZ - 20, 360, HONEY, 0.75), L(326, 190, Z - 40, 220, HONEY, 0.5), L(550, 190, Z - 40, 240, HONEY, 0.55), L(452, 210, Z - 60, 170, [1, 0.26, 0.2], 0.4), L(120, 80, 30, 180, [0.5, 0.64, 1], 0.4), L(680, 160, 150, 420, HONEY, 0.3));
  const post = !!flags.p4_hammer_home && !flags.p4_inn_night_2;   // PIECE 4 (sheet 6: ev6_inn_door .. ev6_post): Bran stands at the door and has not sat down; beside him is the post the hunter takes over
  return {
    id: 'inn_now', name: '흑묘 여관', era: 'now', twin: null, room: 'hall', rooms: { table: 'hall' }, music: 'table_warm',
    stage: {
      id: 'inn_now', name: '흑묘 여관', wear: 'now', sky: { dark: true, img: 'bg/s02_graveyard', crop: 0.66, span: 84 * D, bottom: -46 * D, top: [0.03, 0.024, 0.02] },
      fog: { color: [0.09, 0.075, 0.065], near: 900, far: 3200, max: 0.9 }, light: { ambient: [0.36, 0.3, 0.25], moon: [0.22, 0.2, 0.2], moonDir: [0.3, 0.9, -0.3], shade: [-0.62, -0.78], key: [0.66, 0.46, 0.3, 2], rimK: 2.0 },
      sections: [{ id: 'table', label: '식탁', x0: -60, x1: W + 60, z0: -60, z1: Z + 60, cam: { yaw: 0, pitch: 22 * D, dist: 700, lookY: 56, leadX: 0, leadZ: 60, minX: 360, maxX: 420, lookMin: 268, lookMax: 540, zFollow: 0.7, tallK: 0.12 } }], parts: P, decals: [],
    },
    spawns: { default: { x: 120, z: 110, face: N, section: 'table' }, door: { x: 120, z: 110, face: N, section: 'table' }, table: { x: 370, z: 178, face: N, section: 'table' } },
    exits: [{ id: 'to_eshville', ...rect(70, 0, 100, 40), to: 'eshville_now', spawn: 'inn', label: '에슈빌', locked: null }],
    actors: [{ id: 'sera', model: 'sera', x: 500, z: 312, face: S, tint: [0.66, 0.66, 0.7], talk: null, pose: 'table', apart: true }, { id: 'marta', model: 'marta', x: 604, z: 330, face: WEST, talk: 'p2.inn.again', pose: 'idle' }, { id: 'elise', model: 'elise', x: 432, z: 428, face: S, tint: [0.66, 0.66, 0.7], talk: null, pose: 'sit', nap: { bench: 29, front: 5, back: 11 }, apart: true }, ...(post ? [{ id: 'bran', model: modelOf('bran'), x: 206, z: 62, face: N, talk: 'bran.inn', pose: 'idle', until: 'p4_inn_night_2' }] : [])],
    enemies: [], triggers: post ? [{ id: 'bran_post', ...rect(234, 34, 90, 60), event: 'inn.post', once: false }] : [], interact: [{ id: 'inn_table', kind: 'sign', x: 370, z: 170, r: 150, label: '앉기', event: 'inn.table' }],
    anchors: [...(five ? [{ id: 'chamber_light', kind: 'candle', x: BED[0] + 62, y: 38, z: 392, size: 0.9 }] : []), { id: 'hearth_inn', kind: 'fire', x: 196, y: 10, z: Z - 14, size: 0.62, w: 66, light: true }, ...[326, 550].map((x) => ({ id: 'wall_' + x, kind: 'candle', x, y: 190, z: Z - 15, size: 1 })), ...[[-60, -1], [-60, 1], [70, 1], [72, -1], ...(five ? [[-124, 0]] : [])].map(([u, s], i) => ({ id: 'steam_' + i, kind: 'steam', x: TX + u, y: 53, z: TZ + s * 17, size: 1 }))], breakables: [],
  };
}
