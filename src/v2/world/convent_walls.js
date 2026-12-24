// WORLD: what hangs on the convent's walls and lies on its floors, both nights (PIECE 2; the pieces are src/v2/env/props9.js, their pictures tools/v2/convent_art.py). One rule: no two rooms look alike.
//   cloister  a painted band of roses under the vault · corridor  a low oak dado between the mirrors · sick room  the cupboard of jars and a small lamp before a painted saint
//   (the broad stone beside the sick room's doorway carries the names: `namestone`, set in convent.js)
//   chapel  white walls, the band of roses, the seven women with their lamps, the rose window, a floor of laid tiles · long-table hall  oak to the height of a man, two hangings, a red runner, boards
// Called once at the end of convent(). Everything here is flat or shallow (under 22 off the wall): nothing to stand on, nothing in the way.

/** { now, add, deco, ZF (far wall), WZ1 (the sick room's far wall), AX (the altar's x) } */
export function conventWalls({ now, add, deco, ZF, WZ1, AX }) {
  const band = (chunk, y, segs, z = ZF, h = 40) => add(chunk, segs.map(([a, b]) => deco('frieze', a, y, z, { w: b - a, h })));
  const oak = (chunk, h, segs, z = ZF, o = {}) => add(chunk, segs.map(([a, b], i) => deco('panelling', a, 0, z, { w: b - a, h, seed: i * 7 + Math.round(a), ...o })));
  // ── cloister ──
  band('cloister', 86, [[1244, 2436]], ZF, 36);
  add('cloister', deco('frieze', 1240, 86, 750, { w: 532, h: 36, side: 'R' }), deco('icon', 1240, 0, 942, { h: 92, y0: 142, side: 'R' }));   // 12-24: the walk's west wall, from the court's door to the corner: the band runs on round the corner and a saint hangs over it (it was one bare plate of plaster, the largest empty face in the house)
  // ── corridor: oak up to the window sills, never behind a mirror ──
  oak('west', 74, [[2484, 2632], [2748, 3428]]); oak('mid', 74, [[3432, 3622]]); oak('east', 74, [[4104, 4502], [4618, 4942], [5058, 5476]]);
  // ── sick room ──
  add('ward', deco('medshelf', 3770, 0, WZ1, { w: 124, y0: 106 }), deco('icon', 3466, 0, WZ1, { h: 74, y0: 126 }));
  // ── chapel ──
  band('chapel', 238, [[5524, 5738], [5782, 6128], [6172, 6410], [6690, 6828], [6872, 7088], [7492, 7556]]);
  add('chapel', deco('fresco', 7290, 0, ZF, { w: 300, y0: 92 }), deco('icon', 5648, 0, ZF, { h: 84, y0: 108 }), deco('starniche', AX, 62, 1287, { w: 107, h: 103 }), deco('altarcloth', AX, 62, 1226.6, { w: 146, h: 40, white: false }));
  // ── long-table hall ──
  oak('hall', 112, [[7604, 9096]], ZF, { gone: 0.16 });
  add('hall', deco('tapestry', 8128, 0, ZF, { w: 122, y1: 305 }), deco('tapestry', 8534, 0, ZF, { w: 122, y1: 305, seed: 8 }), deco('runner', 8350, 0, 978, { l: 1240, w: 108 }));
  // ── MEND 3: the walls between the rooms ── (they are cut open for the camera: their free ends and tops are the piece `wallhead` in convent.js). What a room has on its far wall goes on round the corner, over the door
  const turn = (chunk, x, side, z0, z1, y, h) => add(chunk, deco('frieze', x, y, side === 'R' ? z0 : z1, { w: z1 - z0, h, side }));
  turn('cloister', 2440, 'L', 1104, ZF - 1, 216, 36); turn('chapel', 5520, 'R', 1104, ZF - 1, 238, 40); turn('chapel', 7560, 'L', 1104, ZF - 1, 238, 40);
  add('west', deco('brickfall', 2480, 262, 1180, { side: 'R', size: 30, seed: 4, skin: now ? 'mirrors' : 'mirrors97' })); add('east', deco('brickfall', 5480, 286, 1160, { side: 'L', size: 27, seed: 9, skin: now ? 'mirrors' : 'mirrors97' }));
  add('rest', deco('icon', 9140, 0, 1200, { h: 74, y0: 222, side: 'R', lit: false }));
  if (!now) {
    turn('hall', 7600, 'R', 1104, ZF - 1, 246, 40); band('hall', 246, [[7604, 8042], [8620, 8704], [8896, 9096]]); turn('hall', 9099, 'L', 800, ZF - 1, 246, 40);
    turn('boss', 10180, 'R', 984, 1389, 256, 40); band('boss', 256, [[10182, 10214], [10266, 10400], [10450, 10558], [10802, 10910], [10960, 11096], [11144, 11178]], 1390);
  } else {
    add('boss', deco('damask', 10180, 24, 966, { side: 'R', w: 424, h: 372, seed: 5, off: [[20, 210, 0, 184], [0, 24, 0, 376], [200, 424, 160, 186]], tears: [[300, 344, 62, 128], [116, 330, 34, 84]] }),
      deco('damask', 10180, 24, 1390, { w: 380, h: 372, seed: 7, off: [[34, 86, 0, 376], [96, 392, 0, 194], [218, 272, 0, 376], [0, 60, 0, 290], [120, 200, 170, 376]], tears: [[322, 330, 44, 96]] }), deco('damask', 10800, 24, 1390, { w: 380, h: 372, seed: 11, off: [[108, 162, 0, 376], [0, 290, 0, 194], [293, 347, 0, 376], [320, 380, 0, 260], [200, 262, 170, 376]], tears: [[60, 336, 48, 104]] }),
      deco('damask', 11180, 24, 1388, { side: 'L', w: 680, h: 300, seed: 13, off: [[195, 247, 0, 376], [398, 450, 0, 376], [600, 652, 0, 376], [262, 354, 0, 250], [470, 582, 0, 190]], tears: [[120, 250, 70, 130], [534, 268, 46, 40]] }));
  }
  // ── tonight: ONE large thing on each wall that no mason laid (ROOMS, round 4; the colours of the walls themselves: env/skins.js). Nothing here lies behind a mirror, a window or a picture ──
  if (now) {
    const bare = (chunk, x, y, w, h, o = {}) => add(chunk, deco('barefield', x, y, o.z ?? ZF, { w, h, ...o }));
    bare('west', 2880, 268, 330, 230, { skin: 'mirrors', seed: 3 }); bare('east', 4690, 312, 470, 150, { skin: 'mirrors', seed: 8 }); bare('east', 5130, 330, 210, 120, { skin: 'mirrors', seed: 5 });
    bare('ward', 3772, 312, 300, 110, { skin: 'ward', seed: 6, z: WZ1 });
    add('chapel', deco('starsky', 5524, 290, ZF, { w: 2030, h: 104, n: 84, off: [[900, 1152]], hole: [[6990, 322, 168, 68]] }), deco('rootcrack', 6282, 398, ZF, { h: 300, lean: 40, seed: 14 })); bare('chapel', 6990, 322, 330, 130, { skin: 'chapel', seed: 9, z: ZF - 1.6 });
    bare('hall', 7716, 262, 260, 210, { proud: true, skin: 'stilled', mat: 'lime', tint: [1.85, 1.6, 1.34], seed: 4 });
    bare('rest', 9268, 262, 330, 250, { proud: true, skin: 'rest', mat: 'lime', tint: [1.74, 1.5, 1.28], seed: 12 }); bare('rest', 9952, 282, 320, 160, { proud: true, skin: 'rest', mat: 'lime', tint: [1.74, 1.5, 1.28], seed: 2 });
    add('boss', deco('rootcrack', 10332, 398, 1390, { h: 196, lean: -18, seed: 3, tint: [0.8, 0.5, 0.56] }), deco('rootcrack', 11030, 398, 1390, { h: 190, lean: 24, seed: 6, tint: [0.8, 0.5, 0.56] }));
  }
}
