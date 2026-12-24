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
  gallery: (x, now) => ({ w: 1000, floors: [[0, 0, 1000, 176], [0, 176, 176, 444], [824, 176, 176, 444]].map(([a, z, w, d]) => ({ t: 'floor', x: x + a, z, w, d, mat: 'stone', kit: { mat: 'ironfloor', cell: 60 } })), wall: 'ironwall', cam: { pitch: 40 * D, dist: 860, leadZ: 170, lookY: 0 },
    parts: [deco('deepgallery', x + 500, 0, 190, { w: 620, d: 416 }), { t: 'blocker', x: x + 176, z: 176, w: 648, d: 444, y: -400, h: 900 }, L(x + 160, 200, 140, 460, now ? EM : HONEY, 0.9), L(x + 840, 200, 140, 460, now ? EM : HONEY, 0.9), L(x + 500, 150, 60, 480, now ? [0.9, 0.7, 0.66] : HONEY, 0.8)], spawn: [500, 110] }),
  gate: (x, now) => ({ w: 900, parts: [deco('gatehouse', x + 450, 0, 470), ...(now ? [] : [deco('stoneseat', x + 450, 0, 470)]), deco('stoneseat', x + 200, 0, 420), deco('coalheap', x + 740, 0, 560), deco('fallgate', x + 740, 20, 420, { w: 120, h: 150, light: true, chain: 200 }), L(x + 450, 230, 300, 560, now ? EM : HONEY, 1.0), L(x + 450, 90, 590, 300, now ? RED : HONEY, 0.9)],
    changing: [{ id: 'y_gate', mesh: 'fallgate', x: x + 450, z: 470, y: 40, w: 160, h: 176, flag: 'p4_yard_a', from: 'up', to: 'down', move: 'slide', slide: [0, now ? -39 : -1, 0], secs: 0.5, sound: 'slide', look: { chain: 60 } }] }),
  scales: (x, now) => ({ w: 1000, wall: 'ironwall', parts: [deco('greatscales', x + 500, 0, ZW, { only: 'frame' }), deco('sunplate', x + 220, 0, 400, { plate: false }), deco('sunplate', x + 780, 0, 400, { plate: false }), L(x + 500, 260, 420, 640, now ? EM : HONEY, 1.0), L(x + 220, 120, 380, 260, now ? RED : HONEY, 0.7), L(x + 780, 120, 380, 260, now ? RED : HONEY, 0.7)],
    changing: [{ id: 'y_beam', mesh: 'greatscales', x: x + 500, z: ZW, w: 560, h: 320, flag: 'p4_yard_a', from: 'lean', to: 'level', move: 'none', secs: 1.6, look: { only: 'beam' } }, ...[220, 780].map((u, i) => ({ id: 'y_plate' + i, mesh: 'sunplate', x: x + u, z: 400, w: 124, h: 12, d: 124, flag: i ? 'p4_yard_b' : 'p4_yard_a', from: 'up', to: 'down', move: 'none', secs: 0.5, look: { collar: false } }))] }),
  tunnel: (x, now) => ({ w: 960, wall: null, parts: [deco('firetunnel', x + 480, 0, ZW), ...[0, 1, 2, 3].map((i) => L(x + 120 + i * 240, 60, 520, 260, now ? RED : EM, 0.8)), L(x + 480, 220, 300, 760, now ? [0.9, 0.55, 0.45] : HONEY, 0.8)],
    changing: now ? [1, 2].map((i) => ({ id: 'y_jet' + i, mesh: 'stilljet', x: x + 120 + i * 240, z: ZW, w: 40, h: 60, flag: 'p4_yard_a', from: 'still', to: 'gone', move: 'none', secs: 0.8 })) : [] }),
  cooling: (x, now) => ({ w: 1000, parts: [deco('coolrack', x + 330, 0, 600), deco('forgeshop', x + 780, 0, ZW), deco('quenchbucket', x + 600, 0, 520), deco('ingots', x + 80, 0, 440), L(x + 330, 230, 440, 520, now ? WHITE : [0.9, 0.86, 0.8], 0.8), L(x + 780, 200, 480, 420, HONEY, 1.0)],
    anchors: [0, 1, 2].map((i) => ({ id: 'y_steam' + i, kind: 'steam', x: x + 330 + (i - 1) * 140, y: 40, z: 566, size: 1 })) }),
  hall: (x, now) => ({ w: 1500, h: 640, floors: { t: 'floor', x, z: 0, w: 1500, d: 860, mat: 'stone', kit: { mat: 'ironfloor', cell: 60 } }, zw: 860, cam: { pitch: 24 * D, dist: 1000, minX: x + 620, maxX: x + 880, lookY: 90, tallK: 0.2 }, spawn: [750, 330],
    parts: [deco('greatfurnace', x + 750, 0, 860), deco('greatbellows', x + 340, 0, 760, { side: 1 }), deco('greatbellows', x + 1160, 0, 760, { side: -1, open: 0.15 }), deco('bellframe', x + 750, 0, 610, { w: 620, h: 430 }), deco('ironround', x + 750, 0, 340, { r: 280 }), deco('forgepillar', x + 170, 0, 560), deco('forgepillar', x + 1330, 0, 560), deco('forgepillar', x + 170, 0, 200, { broken: 70 }),
      deco('coalheap', x + 1040, 0, 800, { w: 130 }), deco('smithanvil', x + 480, 0, 520, { hot: true }), deco('firecup', x + 90, 0, 760), deco('firecup', x + 1410, 0, 760), L(x + 750, 120, 640, 560, now ? RED : [1, 0.6, 0.26], 1.25), L(x + 750, 420, 560, 900, now ? [0.95, 0.6, 0.5] : HONEY, 0.75), L(x + 750, 300, 200, 700, now ? [0.7, 0.6, 0.62] : HONEY, 0.45)],
    changing: [{ id: 'y_bell', mesh: 'anchorbell', x: x + 750, z: 610, y: 232, w: 104, h: 172, d: 30, flag: 'p4_yard_c', from: 'still', to: 'still', move: 'ring', secs: 9, pivot: 157, look: { only: 'bell', state: now ? 'dead' : 'rope' } }] }),
};
const WEST = {};

function yard(id, name, bays, now) {
  const P = [], anchors = [], changing = [], sections = [], spawns = {}, F = {}; let x = 0; const forge = id.includes('forge'), HT = 380;
  for (const [key, f] of Object.entries(bays)) {
    const b = f(x, now, F), w = b.w ?? 900, add = (...p) => P.push(...inChunk(key, p.flat())), fl = b.floor ?? (forge ? 'ironfloor' : 'soil'), ZB = b.zw ?? ZW, wall = b.wall ?? (forge ? 'sootstone' : now ? 'fortburnt' : 'fortstone'), h = b.h ?? HT;
    if (b.floors) add(b.floors); else add({ t: 'floor', x, z: 0, w, d: ZW, mat: 'stone', kit: { mat: fl, cell: 60 } });
    add({ t: 'blocker', x, z: -60, w, d: 60, y: -100, h: 1200 }); if (b.wall !== null) add({ t: 'wall', x, z: ZB, w, d: 60, h, mat: 'stone', kit: { style: 'rubble', lower: wall, faces: 'F', plinth: 0, plain: true, cell: 60 } });
    add(b.parts); anchors.push(...(b.anchors ?? [])); changing.push(...(b.changing ?? []).map((c) => ({ rot: 0, y: 0, d: 20, sound: null, solid: { from: false, to: false }, secs: 1.2, chunk: key, ...c })));
    sections.push({ id: key, label: '시험', x0: x, x1: x + w, z0: -60, z1: ZB + 60, cam: { yaw: 0, pitch: 21 * D, dist: 860, lookY: 56, leadX: 0, leadZ: 80, zFollow: 1, tallK: 0.12, minX: x + Math.min(440, w / 2), maxX: x + w - Math.min(440, w / 2), ...b.cam } });
    spawns[key] = { x: x + (b.spawn?.[0] ?? w / 2), z: b.spawn?.[1] ?? 260, face: N, section: key }; x += w;
  }
  P.push(...inChunk(Object.keys(bays)[0], [{ t: 'blocker', x: -60, z: -60, w: 60, d: 1000, y: -100, h: 1200 }, { t: 'blocker', x, z: -60, w: 60, d: 1000, y: -100, h: 1200 }]));
  const light = forge ? (now ? { ambient: [0.34, 0.29, 0.3], moon: [0.06, 0.06, 0.08], key: [0.5, 0.34, 0.28, 2], rimK: 2.6 } : { ambient: [0.5, 0.42, 0.33], moon: [0.14, 0.12, 0.1], key: [0.56, 0.44, 0.32, 2], rimK: 2.4 })
    : now ? { ambient: [0.34, 0.33, 0.36], moon: [0.5, 0.46, 0.5], key: [0.5, 0.4, 0.4, 1.8], rimK: 2.4 } : { ambient: [0.36, 0.38, 0.46], moon: [0.6, 0.62, 0.72], key: [0.42, 0.42, 0.5, 1.8], rimK: 2.0 };
  return { id, name, era: now ? 'now' : 'past', twin: null, room: 'hall', rooms: Object.fromEntries(Object.keys(bays).map((k) => [k, 'hall'])), music: null,
    stage: { id, name, wear: now ? 'now' : 'past', sky: { dark: true, img: 'bg/s02_graveyard', crop: 0.66, span: 84 * D, bottom: -7 * D, top: [0.02, 0.018, 0.024] },
      fog: forge ? { color: now ? [0.075, 0.045, 0.042] : [0.12, 0.085, 0.055], near: 1000, far: 3200, max: 0.9 } : { color: now ? [0.15, 0.135, 0.14] : [0.13, 0.14, 0.18], near: 1000, far: 3400, max: 0.9 },
      light: { ...light, moonDir: [0.3, 0.9, -0.3], shade: [-0.62, -0.78] }, sections, parts: P, decals: [] },
    spawns: { ...spawns, default: spawns[Object.keys(bays)[0]] }, exits: [], actors: [], enemies: [], triggers: [], interact: [{ id: 'yard_rest', kind: 'rest', x: 60, z: 160, r: 60, label: '촛불', event: 'rest' }], anchors, breakables: [], changing };
}
export const YARDS = Object.fromEntries([['forge', '대장간 마당', FORGE], ['west', '요새 마당', WEST]].filter((r) => Object.keys(r[2]).length).flatMap(([k, n, B]) => [[`yard_${k}_now`, () => yard(`yard_${k}_now`, n, B, true)], [`yard_${k}_past`, () => yard(`yard_${k}_past`, n, B, false)]]));
export const BAYS = { forge: Object.keys(FORGE), west: Object.keys(WEST) };
