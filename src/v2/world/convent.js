// WORLD: the Rose Convent, tonight and in 1697 (PIECE 2 sheet 4.2, docs/v2/AREA_FORMAT.md 17). A STUB of round 1 (HILL): one bare hall with every spawn and every exit of
// the ids block, so that the story, the doors and the saves can be tried. Lanes CONVENT-A and -B build the eight rooms in its place.
import { D, inChunk, rect } from './gen.js';

export function convent(era = 'now', flags = {}) {
  const now = era === 'now', P = [], add = (...p) => P.push(...inChunk('main', p.flat())), wall = { style: 'rubble', lower: 'plaster', plinth: 22, plain: true };
  add({ t: 'floor', x: 0, z: 0, w: 1400, d: 800, mat: 'stone', kit: { mat: 'flags', cell: 60 } }, { t: 'blocker', x: 0, z: -60, w: 1400, d: 60, y: -100, h: 1200 },
    { t: 'wall', x: -60, z: -60, w: 60, d: 920, h: 150, collideH: 1000, mat: 'plaster', kit: { ...wall, faces: 'R' } }, { t: 'wall', x: 1400, z: -60, w: 60, d: 920, h: 150, collideH: 1000, mat: 'plaster', kit: { ...wall, faces: 'L' } },
    { t: 'wall', x: 0, z: 800, w: 1400, d: 60, h: 260, mat: 'plaster', kit: { ...wall, faces: 'F' } },
    { t: 'light', x: 700, y: 260, z: 400, r: 900, c: now ? [0.7, 0.8, 1] : [1, 0.8, 0.52], i: 0.8 });
  const N = [0, 1], at = (x, z) => ({ x, z, face: N, section: 'court' });
  return {
    id: 'convent_' + era, name: '장미 수녀원', era, twin: 'convent_' + (now ? 'past' : 'now'), room: 'hall', rooms: { court: 'hall' }, music: now ? 'convent_now' : 'convent_past',
    stage: {
      id: 'convent_' + era, name: '장미 수녀원', wear: era, sky: { dark: true, img: 'bg/s02_graveyard', crop: 0.66, span: 84 * D, bottom: -7 * D, top: [0.02, 0.026, 0.036] },
      fog: { color: now ? [0.07, 0.085, 0.11] : [0.09, 0.08, 0.075], near: 900, far: 3200, max: 0.9 },
      light: { ambient: now ? [0.34, 0.37, 0.43] : [0.42, 0.38, 0.34], moon: [0.3, 0.34, 0.4], moonDir: [0.3, 0.9, -0.3], shade: [-0.62, -0.78], key: [0.46, 0.51, 0.6, 2], rimK: 2.2 },
      sections: [{ id: 'court', label: '앞뜰', x0: -60, x1: 1460, z0: -60, z1: 860, cam: { yaw: 0, pitch: 26 * D, dist: 880, lookY: 30, leadX: 0, leadZ: 60, minX: 420, maxX: 980, zFollow: 1, tallK: 0.12 } }], parts: P, decals: [],
    },
    spawns: { default: at(700, 150), gate: at(700, 150), cloister: at(300, 300), mirrors: at(500, 300), chapel: at(700, 340), rest: at(900, 300), boss: at(1100, 300), anchor: at(1200, 560) },
    exits: [{ id: 'to_rosehill', ...rect(620, 0, 160, 50), to: 'rosehill_' + era, spawn: 'from_convent', label: '수녀원 언덕', locked: null }],
    actors: [], enemies: [], triggers: [], interact: [], anchors: [], breakables: [],
  };
}
