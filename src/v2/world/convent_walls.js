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
}
