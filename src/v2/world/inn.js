// WORLD: inside the Black Cat inn, tonight, after the convent (PIECE 2 sheet 4.3). A STUB of round 1 (HILL): one bare room with its spawns and its door. Lane CONVENT-A furnishes it.
import { D, inChunk, rect } from './gen.js';

export function inn() {
  const P = [], add = (...p) => P.push(...inChunk('main', p.flat())), wall = { style: 'rubble', lower: 'plaster', plinth: 22, plain: true };
  add({ t: 'floor', x: 0, z: 0, w: 900, d: 560, mat: 'wood', kit: { mat: 'planks', cell: 50 } }, { t: 'blocker', x: 0, z: -60, w: 900, d: 60, y: -100, h: 1200 },
    { t: 'wall', x: -60, z: -60, w: 60, d: 680, h: 150, collideH: 1000, mat: 'plaster', kit: { ...wall, faces: 'R' } }, { t: 'wall', x: 900, z: -60, w: 60, d: 680, h: 150, collideH: 1000, mat: 'plaster', kit: { ...wall, faces: 'L' } },
    { t: 'wall', x: 0, z: 560, w: 900, d: 60, h: 230, mat: 'plaster', kit: { ...wall, faces: 'F' } }, { t: 'light', x: 450, y: 220, z: 300, r: 800, c: [1, 0.76, 0.44], i: 1 });
  const N = [0, 1];
  return {
    id: 'inn_now', name: '흑묘 여관', era: 'now', twin: null, room: 'hall', rooms: { table: 'hall' }, music: 'table_warm',
    stage: {
      id: 'inn_now', name: '흑묘 여관', wear: 'now', sky: { dark: true, img: 'bg/s02_graveyard', crop: 0.66, span: 84 * D, bottom: -7 * D, top: [0.03, 0.024, 0.02] },
      fog: { color: [0.09, 0.075, 0.065], near: 900, far: 3200, max: 0.9 }, light: { ambient: [0.44, 0.38, 0.32], moon: [0.3, 0.28, 0.26], moonDir: [0.3, 0.9, -0.3], shade: [-0.62, -0.78], key: [0.6, 0.48, 0.36, 2], rimK: 2.0 },
      sections: [{ id: 'table', label: '식탁', x0: -60, x1: 960, z0: -60, z1: 620, cam: { yaw: 0, pitch: 24 * D, dist: 820, lookY: 40, leadX: 0, leadZ: 60, minX: 380, maxX: 520, zFollow: 1, tallK: 0.12 } }], parts: P, decals: [],
    },
    spawns: { default: { x: 450, z: 130, face: N, section: 'table' }, door: { x: 450, z: 130, face: N, section: 'table' } },
    exits: [{ id: 'to_eshville', ...rect(380, 0, 140, 46), to: 'eshville_now', spawn: 'inn', label: '에슈빌', locked: null }],
    actors: [], enemies: [], triggers: [], interact: [], anchors: [], breakables: [],
  };
}
