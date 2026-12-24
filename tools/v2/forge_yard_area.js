// The yard's areas (tools/v2/forge_yard.html): halls in a row along x, one BAY for a room's great thing with the things that belong to it. Also a pattern for the rooms of round 1:
// which floor and wall goes with which piece, where its lights stand, which row of `changing` moves it. Not shipped.
import { D, inChunk } from '../../src/v2/world/gen.js';
const S = [0, -1], N = [0, 1], EM = [1, 0.42, 0.16], RED = [1, 0.2, 0.09], HONEY = [1, 0.74, 0.42], WHITE = [0.8, 0.9, 1];
const L = (x, y, z, r, c, i) => ({ t: 'light', x, y, z, r, c, i }), deco = (mesh, x, y, z, o = {}) => ({ t: 'deco', mesh, x, y, z, ...o });
const ZW = 620;   // the back wall's face in every bay

/** b(x0, now, F) -> { w, h (wall), floor, wall, parts, anchors, changing, cam } ; x0 = the bay's left end */
const FORGE = {
  things: (x, now) => ({ w: 1000, parts: [
    deco('greatchain', x + 120, 60, 560, { len: 330, hook: true }), deco('greatchain', x + 190, 30, 590, { len: 360, mode: 'cut', hot: now ? 0 : 0.8 }), deco('greatchain', x + 160, 0, 420, { mode: 'lie', len: 200 }), deco('greatchain', x + 230, 300, 600, { mode: 'sag', to: [330, 0, 0], sag: 70 }),
    deco('smithtools', x + 400, 0, ZW, { w: 170 }), deco('armourstand', x + 560, 0, 575), deco('armourstand', x + 630, 0, 585, { kind: 'bare' }), deco('ingots', x + 330, 0, 500), deco('ingots', x + 400, 0, 480, { mat: 'silver', n: 5 }), deco('quenchbucket', x + 480, 0, 500, { dip: true }), deco('quenchbucket', x + 520, 0, 520),
    deco('coalheap', x + 720, 0, 540, { shovel: true }), deco('coalheap', x + 860, 0, 550, { hot: 0.8, w: 100 }), deco('sevenbowls', x + 640, 0, 440), deco('smithanvil', x + 470, 0, 400, { hot: true }), deco('smithanvil', x + 800, 0, 400),
    L(x + 200, 220, 420, 520, now ? RED : HONEY, 0.9), L(x + 600, 240, 380, 560, now ? EM : HONEY, 0.9), L(x + 860, 80, 480, 320, EM, 1.1)] }),
  roster: (x, now) => ({ w: 900, parts: [deco('rosterstone', x + 450, 0, 560), deco('armourstand', x + 120, 0, 560), deco('smithtools', x + 760, 0, ZW, { w: 130 }), L(x + 450, 150, 380, 460, now ? RED : HONEY, 1.0), L(x + 450, 330, 260, 620, now ? [1, 0.75, 0.68] : HONEY, 0.8)] }),
  gallery: (x, now) => ({ w: 1000, floors: [[0, 0, 1000, 176], [0, 176, 176, 444], [824, 176, 176, 444]].map(([a, z, w, d]) => ({ t: 'floor', x: x + a, z, w, d, mat: 'stone', kit: { mat: 'ironfloor', cell: 60 } })), wall: 'ironwall', cam: { pitch: 36 * D, dist: 860, leadZ: 150, lookY: 20 },
    parts: [deco('deepgallery', x + 500, 0, 190, { w: 620, d: 416 }), { t: 'blocker', x: x + 176, z: 176, w: 648, d: 444, y: -400, h: 900 }, L(x + 160, 200, 140, 460, now ? EM : HONEY, 0.9), L(x + 840, 200, 140, 460, now ? EM : HONEY, 0.9), L(x + 500, 150, 60, 480, now ? [0.9, 0.7, 0.66] : HONEY, 0.8)], spawn: [500, 110] }),
};
const WEST = {};

function yard(id, name, bays, now) {
  const P = [], anchors = [], changing = [], sections = [], spawns = {}, F = {}; let x = 0; const forge = id.includes('forge'), HT = 380;
  for (const [key, f] of Object.entries(bays)) {
    const b = f(x, now, F), w = b.w ?? 900, add = (...p) => P.push(...inChunk(key, p.flat())), fl = b.floor ?? (forge ? 'ironfloor' : 'soil'), wall = b.wall ?? (forge ? 'sootstone' : now ? 'fortburnt' : 'fortstone'), h = b.h ?? HT;
    if (b.floors) add(b.floors); else add({ t: 'floor', x, z: 0, w, d: ZW, mat: 'stone', kit: { mat: fl, cell: 60 } });
    add({ t: 'blocker', x, z: -60, w, d: 60, y: -100, h: 1200 }); if (b.wall !== null) add({ t: 'wall', x, z: ZW, w, d: 60, h, mat: 'stone', kit: { style: 'rubble', lower: wall, faces: 'F', plinth: 0, plain: true, cell: 60 } });
    add(b.parts); anchors.push(...(b.anchors ?? [])); changing.push(...(b.changing ?? []).map((c) => ({ rot: 0, y: 0, d: 20, sound: null, solid: { from: false, to: false }, secs: 1.2, chunk: key, ...c })));
    sections.push({ id: key, label: '시험', x0: x, x1: x + w, z0: -60, z1: ZW + 60, cam: { yaw: 0, pitch: 21 * D, dist: 860, lookY: 56, leadX: 0, leadZ: 80, zFollow: 1, tallK: 0.12, minX: x + Math.min(440, w / 2), maxX: x + w - Math.min(440, w / 2), ...b.cam } });
    spawns[key] = { x: x + (b.spawn?.[0] ?? w / 2), z: b.spawn?.[1] ?? 260, face: N, section: key }; x += w;
  }
  P.push(...inChunk(Object.keys(bays)[0], [{ t: 'blocker', x: -60, z: -60, w: 60, d: 800, y: -100, h: 1200 }, { t: 'blocker', x, z: -60, w: 60, d: 800, y: -100, h: 1200 }]));
  const light = forge ? (now ? { ambient: [0.34, 0.29, 0.3], moon: [0.06, 0.06, 0.08], key: [0.5, 0.34, 0.28, 2], rimK: 2.6 } : { ambient: [0.5, 0.42, 0.33], moon: [0.14, 0.12, 0.1], key: [0.56, 0.44, 0.32, 2], rimK: 2.4 })
    : now ? { ambient: [0.34, 0.33, 0.36], moon: [0.5, 0.46, 0.5], key: [0.5, 0.4, 0.4, 1.8], rimK: 2.4 } : { ambient: [0.36, 0.38, 0.46], moon: [0.6, 0.62, 0.72], key: [0.42, 0.42, 0.5, 1.8], rimK: 2.0 };
  return { id, name, era: now ? 'now' : 'past', twin: null, room: 'hall', rooms: Object.fromEntries(Object.keys(bays).map((k) => [k, 'hall'])), music: null,
    stage: { id, name, wear: now ? 'now' : 'past', sky: { dark: true, img: 'bg/s02_graveyard', crop: 0.66, span: 84 * D, bottom: -7 * D, top: [0.02, 0.018, 0.024] },
      fog: forge ? { color: now ? [0.075, 0.045, 0.042] : [0.12, 0.085, 0.055], near: 1000, far: 3200, max: 0.9 } : { color: now ? [0.15, 0.135, 0.14] : [0.13, 0.14, 0.18], near: 1000, far: 3400, max: 0.9 },
      light: { ...light, moonDir: [0.3, 0.9, -0.3], shade: [-0.62, -0.78] }, sections, parts: P, decals: [] },
    spawns: { ...spawns, default: spawns[Object.keys(bays)[0]] }, exits: [], actors: [], enemies: [], triggers: [], interact: [{ id: 'yard_rest', kind: 'rest', x: 60, z: 160, r: 60, label: '촛불', event: 'rest' }], anchors, breakables: [], changing };
}
export const YARDS = { yard_forge_now: () => yard('yard_forge_now', '대장간 마당', FORGE, true), yard_forge_past: () => yard('yard_forge_past', '대장간 마당', FORGE, false) };
export const BAYS = { forge: Object.keys(FORGE), west: Object.keys(WEST) };
