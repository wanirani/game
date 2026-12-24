// WORLD: the rooms behind the chapel, both nights (PIECE 2 sheet 4.2 rows 6 to 8; CONVENT-B). The plan (walls, doors, ids) stays in convent.js; here is what stands in them and what light falls there. Pieces: src/v2/env/props10.js.
//   hall  the supper of the seven: one table, one frame for both nights · rest  one screen for one duel; the tablet and the iron bar say why the last door is shut · boss  four mirrors, the bell behind its rail, the high window
// What the films and the stage look at stands in docs/v2/AREA_FORMAT.md 17.3.

/** the places at the table, from its middle (x 8350, z 1110): [along, side (-1 = towards the camera), 'own' = his bowl]. The seven others are the seven's; in this order their cups stand in a row when the wood has gone */
export const SUPPER = { places: [[-290, -1], [-200, -1, 'own'], [-120, -1], [-100, 1], [70, -1], [110, 1], [250, -1], [290, 1]], rowAt: [-258, -172, -86, 0, 86, 172, 258], cups: true, cloth: true };
/** 1697: the bowl at the near corner stands before the youngest (films2.js supper: x 8136, the far bench): she sat before bare boards */
export const SUPPER_1697 = { ...SUPPER, places: SUPPER.places.map((p) => (p[0] === -290 ? [-214, 1] : p)) };

const HONEY = [1, 0.74, 0.42], MOON = [0.6, 0.76, 1], REDM = [1, 0.2, 0.15];

export function dressBack({ push, now, past, F, add, deco, L, room, candleW, beams, worn, moonOn, decal, anchors, ZF }) {
  const red = (chunk, x, z, o = {}) => add(chunk, deco('floorlight', x, 0, z, { shape: 'beam', w: 96, d: 260, c: [0.46, 0.075, 0.06], k: 0.9, base: 0.1, spread: 1.3, skew: -0.2, ...o }));   // this night's moon on a floor
  // what lies behind the walls, far off: no black nothing over an edge
  push({ t: 'deco', chunk: 'far', mat: 'sod', y: -6, mesh: 'firs', x: 8900, z: 1760, x1: 12000, z1: 1700, n: 13, h: 460, tint: now ? [0.12, 0.125, 0.145] : [0.1, 0.17, 0.15], seed: 23 }, { t: 'deco', chunk: 'far', mat: 'sod', y: -6, mesh: 'ridge', x: 5200, z: 2700, x1: 14200, z1: 2700, h: 420, amp: 0.42, seg: 560, depth: 400, tint: now ? [0.5, 0.55, 0.7] : [0.6, 0.62, 0.66], seed: 5 });

  // ═════════ the long-table hall ═════════
  add('hall', deco('joists', 8350, 330, ZF, { w: 1500, len: 60 }), deco('ceilbeams', 8350, 332, ZF, { at: [7690, 7986, 8229, 8434, 8680, 8940], len: 300 }),
    { t: 'prop', mesh: 'hearth', x: 8800, z: ZF, w: 176, h: 330, d: 44, lit: past, pot: past, ...(now ? { lime: [0.62, 0.52, 0.44] } : {}), solid: 92, solidZ: 46, solidH: 200 }, deco('dresser', 7850, 0, ZF, { w: 150, h: 178 }), deco('nightwindow', 8331, 0, ZF, { w: 96, h: 146, y0: 150, leaves: past ? 'shut' : 'open', openDeg: 150, moon: true, disc: now ? 0.17 : 0, at: [0.64, 0.74] }));
  if (now) {
    room('hall', [8000, 8700], 320, 1000, 760, 0.5, MOON); add('hall', L(8331, 200, ZF - 70, 380, MOON, 1)); red('hall', 8331, ZF - 20, { mat: 'planks', d: 420, w: 128, skew: -0.12, k: 1.5, spread: 1.6 });
    // D3: what glows under the ash of the hearth, and the light behind the door that leads on
    add('hall', L(8800, 34, 1210, 300, [1, 0.4, 0.17], 1.3), L(8800, 60, 1130, 420, [1, 0.46, 0.22], 0.5), deco('lightfall', 0, 0, 0, { at: [[8752, 1246], [8848, 1246], [8900, 980], [8700, 980]], mat: 'planks', c: [0.62, 0.22, 0.08], k: 1.1 }), deco('lightfall', 0, 0, 0, { at: [[8290, 1024], [8372, 1024], [8330, 800], [8140, 800]], mat: 'planks', c: [0.62, 0.09, 0.07], k: 2, soft: 0.06 }), deco('lightfall', 0, 0, 0, { at: [[9098, 1136], [9098, 1264], [8890, 1276], [8900, 1110]], mat: 'planks', c: [0.42, 0.54, 0.76], k: 1 }), L(9070, 100, 1200, 230, MOON, 1)); anchors.push({ id: 'embers_hall', kind: 'embers', x: 8800, y: 8, z: ZF - 16, size: 0.7, w: 60 });
    add('hall', deco('roseclimb', 9010, 0, ZF - 2, { w: 110, h: 260, dens: 7, roses: 0.4 }), deco('rosehang', 7690, 330, ZF - 30, { w: 120, h: 110, dens: 5 }), deco('tilebits', 8800, 2, 1216, { w: 120, d: 40, n: 6 })); decal('leaves', 8930, 1180, 90, 40); decal('leaves', 7700, 900, 80, 50);
    if (!F.stilled_freed) anchors.push({ id: 'steam_own', kind: 'steam', x: 8150, y: 53, z: 1093, size: 1, until: 'stilled_freed' });
  } else {
    room('hall', [8000, 8700], 260, 1050, 800, 0.4, HONEY); for (const x of [7700, 7985, 8650, 8980]) candleW('hall', x, { y0: 164 }); for (const x of [8150, 8350, 8560]) add('hall', L(x, 110, 1060, 260, HONEY, 0.5)); add('hall', L(8800, 50, 1200, 420, [1, 0.6, 0.3], 1.1));
    anchors.push({ id: 'hearth_hall', kind: 'fire', x: 8800, y: 10, z: ZF - 14, size: 0.62, w: 66, light: true }); for (const [u, s] of SUPPER_1697.places.filter((_, i) => i % 2 === 0)) anchors.push({ id: 'steam_' + (8350 + u), kind: 'steam', x: 8350 + u, y: 53, z: 1110 + s * 17, size: 1 });
    add('hall', deco('bundle', 7680, 0, 1258, { n: 3 }), deco('bundle', 8955, 0, 1256, { n: 3 })); decal('straw', 7720, 1180, 70, 36);
  }

  // ═════════ before the door ═════════ (floor free from wall to wall: his thrust reaches 226)
  add('rest', deco('joists', 9640, 330, ZF, { w: 1000, len: 60, herbs: past }), deco('ceilbeams', 9640, 332, ZF, { at: [9380, 9664, 9868], len: 280, broken: 1 }), deco('guardniche', 9760, 0, ZF, { w: 116, h: 204 }), deco('nichehollow', 9760, 0, ZF, { w: 116, h: 204, k: past ? 1.5 : 1.25 }), deco('nightwindow', 9470, 0, ZF, { w: 92, h: 150, y0: 112, leaves: past ? 'shut' : 'open', openDeg: 150 }),
    deco('leaftablet', 9960, 86, ZF, { w: 164, h: 84, open: past ? !!(F.prop_stone || F.prop_wood) : !!F.prop_stone }), deco('sidebar', 10131, 190, 0, { z0: 996, z1: ZF, arm: 1080, s: -1 }), deco('leafbar', 10058, 190, ZF, { w: 146, at: [9998] }));
  if (now) {
    room('rest', [9640], 320, 1000, 760, 0.55, MOON); add('rest', L(9470, 180, ZF - 70, 360, MOON, 1), L(10070, 60, 1200, 300, [1, 0.72, 0.36], 0.5)); red('rest', 9470, ZF - 20, { w: 100, d: 380, skew: -0.16 });
    add('rest', deco('roseclimb', 9200, 0, ZF - 2, { w: 120, h: 260, dens: 6, roses: 0.4 }), deco('rosehang', 9300, 330, ZF - 30, { w: 150, h: 120, dens: 5 }), deco('longcurtain', 9586, 0, ZF, { w: 60, h: 312, dir: 1, seed: 2 }), deco('tilebits', 9760, 0, 1236, { w: 100, d: 30, n: 7 })); decal('leaves', 9240, 1190, 90, 40);
  } else {
    room('rest', [9640], 300, 1050, 800, 0.36, HONEY); for (const x of [9260, 9660, 9860]) candleW('rest', x, { y0: 140 });
    add('rest', { t: 'prop', mesh: 'r_saint', x: 9760, y: 20, z: ZF - 16, h: 150, solid: 0, tint: [0.96, 0.88, 0.76] }, deco('bundle', 9360, 0, 1258, { n: 3 }), deco('strawbed', 9560, 0, 1254, {}), deco('longcurtain', 9586, 0, ZF, { w: 60, h: 312, dir: 1 })); decal('straw', 9560, 1200, 90, 40);
  }

  // ═════════ the mirror room ═════════ (x 10180..11180, z 690..1390, the apse to z 1500; flat, nothing to stand behind)
  const BZ = 1390, AP = 1500, MX = [10340, 10510, 10850, 11020], BX = 10680, open = past ? !!(F.prop_stone || F.prop_wood) : true;
  add('boss', ...[10240, 10425, 10935, 11120].map((x) => deco('pilaster', x, 0, BZ, { h: 330 })), deco('rosefloor', BX, 0, 960, { r: 140 }), deco('endwall', 11180, 0, 0, { from: 700, to: BZ, at: [760, 965, 1170], roses: now ? [[1080, 90, 250], [862, 110, 190]] : [] }), deco('leafbar', 10402, 203, BZ, { w: 316, at: MX.slice(0, 2).map((x) => x - 8), drop: 12, turn: 1010 }), deco('leafbar', 10960, 203, BZ, { w: 316, at: MX.slice(2).map((x) => x - 8), drop: 12 }), deco('leafbar', BX, 203, BZ, { w: 244, at: [], gap: [[10570, 10790]] }),
    deco('nightwindow', BX, 0, AP, { w: 104, h: 150, y0: 214, moon: true, leaves: false, disc: now ? 0.24 : 0 }), deco('balcony', BX, 214, AP, { w: 156, d: 42 }), deco('anchorbell', BX, 0, BZ + 56, { w: 104, h: 172, d: 30, only: 'frame', state: now ? 'dead' : 'rope' })   /* the bell itself is the changing part `anchor_rope`: it swings */, deco('altarrail', BX, 0, 1402, { w: 232, h: 44, gone: now ? [0.56, 0.82] : undefined }), deco('smallmirror', 10764, 0, AP, { w: 32, h: 104, y0: 34 }),
    deco('longcurtain', 10562, 0, AP, { w: 52, h: 380, dir: 1, seed: 1 }), deco('longcurtain', 10799, 0, AP, { w: 30, h: 380, dir: -1, seed: 3 }), deco('ceilbeams', BX, 372, BZ, { at: [10425, 10935], len: 240, post: false }),
    deco('chandelier', 11098, now ? 176 : 214, 1290, { h: 120, lit: past }), deco('rope', 11098, now ? 284 : 322, 1290, { chain: true, len: 180 }));
  if (now) {
    room('boss', [10680], 340, 1100, 900, 0.5, MOON); add('boss', L(BX, 262, AP - 40, 330, [1, 0.3, 0.24], 0.6), L(BX, 150, 1240, 460, [1, 0.3, 0.24], 0.28)); red('boss', BX, 1386, { mat: 'chess', w: 150, d: 280, spread: 1.4, skew: -0.1, c: [0.42, 0.07, 0.06] });
    worn('boss', 10190, 980, 170, 4, 41, BZ, 200, [[10270, 10830], [10780, 11090]]); add('boss', deco('roseclimb', 10212, 0, BZ - 2, { w: 56, h: 280, dens: 8, roses: 0.4 }), deco('roseclimb', 11150, 0, BZ - 2, { w: 56, h: 250, dens: 8, roses: 0.4 })); decal('leaves', 11080, 1310, 70, 40); decal('leaves', 10260, 820, 70, 40);
  } else {
    room('boss', [10680], 320, 1150, 900, 0.38, HONEY); for (const x of [10425, 10935]) candleW('boss', x, { z: BZ - 12, y0: 134 }); add('boss', L(BX, 200, AP - 60, 260, [0.7, 0.8, 1], 0.5), L(11090, 200, 1260, 380, HONEY, 0.7));
    add('boss', { t: 'prop', mesh: 'crate', x: 10214, z: 1290, h: 34, w: 44, solid: 22, solidZ: 20, solidH: 34 }, ...[[11112, 1180, [0.5, 0.3, 0.26]], [11112, 1100, [0.34, 0.38, 0.5]], [11112, 1020, [0.5, 0.44, 0.3]]].map(([x, z, tint]) => deco('strawbed', x, 0, z, { tint })), deco('bundle', 11130, 0, 1240, { n: 3 }), deco('icon', 11180, 0, 1068, { h: 84, y0: 120, side: 'L' })); decal('straw', 11060, 960, 90, 50);
  }
}
