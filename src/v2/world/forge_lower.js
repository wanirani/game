// WORLD: the lower forge, dressed (PIECE 4 round 3, lane FORGE-B; sheet 4.2 R5, R6, R7 and docs/v2/AREA_FORMAT.md 18). forge.js holds the plan, forge_dress.js the upper rooms; this file puts things and light into the corridor of fire, the cooling room and the hall of the anchor.
// Heights are the sheet's (forge.js lifts everything at its end). THE LIGHT TELLS THE ROOM: R5 orange on black, R6 blue from below, R7 cold iron with ONE red mouth (nothing else in the hall is red, nothing on its floor as bright as the captain).
import { D } from './gen.js';

/** the vents of the corridor, and the three stretches between them where he fights and where the niches are */
export const VENTS = [1000, 1330, 1720, 2150], NICHES = [1172, 1520, 1931];

/** k = what forge.js hands over (as forge_dress.js), flags, corridorY */
export function dressLower(k) {
  const { now, DN, F, add, deco, L, solid, anchors, decals, flags, corridorY } = k, E = -90 * D, W = 90 * D, [AX, AZ] = F.anvil, [BX, BZ] = F.bell;
  const EM = [1, 0.42, 0.13], RED = [1, 0.17, 0.07], HONEY = [1, 0.68, 0.36], STEEL = [0.56, 0.68, 0.98], BLUE = [0.3, 0.66, 1.05];
  const mark = (kind, x, z, rx, rz, y) => decals.push({ k: kind, x, z, rx, rz, y });

  // ═════════ R7 the hall of the anchor ═════════
  if (now) {
    const rung = !!flags.p4_forge_rung;
    // what stands behind it: rock over its east wall, the cold light of the cooling room in its east door
    add('furnace', deco('rockface', 2900, DN - 40, 2790, { w: 1560, h: 900, red: 0 }), deco('farroom', 2101, DN, 1930, { w: 420, d: 139, h: 300, side: 1, c: [0.16, 0.26, 0.4] }));
    // the two places Bran is called to: brass let into the floor
    add('furnace', deco('sunmark', 1500, DN, 2380, { r: 40 }), deco('sunmark', 1500, DN, 1760, { r: 40 }));
    // the bell's chains go up into the dark; four more hang empty along the walls, two rows of swords that nobody fetched
    add('furnace', ...[-34, 34].map((u) => deco('greatchain', BX + u, DN + 318, BZ, { len: 330, r: 2.8 })), ...[[960, 2660, 250], [2046, 2650, 280], [930, 2140, 230]].map(([x, z, l]) => deco('greatchain', x, DN + 150, z, { len: l + 150, hook: true })),
      deco('swordrow', 1070, DN, 2692, { w: 220, n: 9, y0: 206, hot: 0 }), deco('swordrow', 1912, DN, 2692, { w: 220, n: 9, y0: 206, hot: 0 }), deco('sunniche', 901, DN, 2300, { rot: W, dim: 0.7 }), deco('sunniche', 2099, DN, 2300, { rot: E, dim: 0.7 }));
    add('furnace', deco('coalspill', 1010, DN, 2600, { w: 170, d: 130, n: 20 }), deco('coalspill', 2010, DN, 2590, { w: 150, d: 130, n: 18 }), deco('coalspill', 960, DN, 1620, { w: 110, d: 190, n: 16 }), deco('floorcracks', 1130, DN, 2060, { l: 240, a: 0.7, n: 2, k: 0 }), deco('floorcracks', 1890, DN, 2200, { l: 220, a: -0.5, n: 2, k: 0 }));
    // from above and cold: a grey light over each long side, so that every man has an edge
    add('furnace', L(1150, DN + 250, 1700, 520, STEEL, 0.8), L(1850, DN + 250, 1700, 520, STEEL, 0.8), L(2080, DN + 110, 2000, 260, BLUE, 1));
    if (rung) add('deep', L(BX, DN + 150, BZ - 110, 620, HONEY, 1.9), L(1300, DN + 170, 1950, 620, HONEY, 1.1));   // the anchor bell has rung: warm light for the first time in this place
    if (flags.p4_osvin_rung) add('furnace', deco('smithstone', 1840, DN, 2362), solid(1802, 2360, 76, 34, DN, 74), L(1840, DN + 60, 2300, 230, HONEY, 1.5));
    mark('ash', 1010, 2560, 130, 80, DN); mark('ash', 1990, 1620, 130, 70, DN); mark('scorch', 1500, 2500, 230, 70, DN);
  } else {
    // the doors the dead come through: the west one is a low mouth in the bricks, the east one leads to the cooling room
    add('furnace', deco('coalmouth', 901, DN, 2300, { rot: W, w: 170, h: 190 }), deco('farroom', 2100, DN, 1930, { w: 300, d: 139, h: 300, side: 1, c: [0.2, 0.17, 0.12] }), deco('rockface', 2900, DN - 40, 2790, { w: 1560, h: 900, warm: true }), L(960, DN + 90, 2290, 300, HONEY, 1), L(2060, DN + 90, 2000, 300, HONEY, 0.7));
  }
  if (!now) return;

  // ═════════ R5 the corridor of fire ═════════ the fire is its light: black iron, orange at each vent. When it is out: a corridor
  const out = !!flags.p4_corridor_out;
  for (const [i, z] of VENTS.entries()) {
    const y = corridorY(z); add('corridor', deco('firepost', 2700, y, z + 24, { side: 1, lit: true }), deco('firepost', 3100, y, z + 24, { side: -1, lit: true }));
    if (out) add('corridor', L(2900, y + 130, z, 420, [0.62, 0.6, 0.74], 1.1), L(2752, y + 140, z - 6, 250, [1, 0.7, 0.38], 1.5), L(3048, y + 140, z - 6, 250, [1, 0.7, 0.38], 1.5));   /* (the fire is out: the lamps on the posts light the way) */ else add('corridor', L(2900, y + 60, z, 400, i === 3 ? RED : EM, 2.3), L(2900, y + 24, z, 200, i === 3 ? RED : EM, 1.4));
    mark('scorch', 2900, z, 215, 74, y); if (i < 3) mark('ash', i % 2 ? 2790 : 3010, NICHES[i], 90, 40, corridorY(NICHES[i]));
  }
  for (const z of NICHES) for (const [x, r] of [[2701, W], [3099, E]]) add('corridor', deco('sunniche', x, corridorY(z), z, { rot: r, w: 72, h: 116, y0: 46, dim: 0.42 }));
  add('corridor', deco('coalspill', 2745, corridorY(1520), 1540, { w: 70, d: 90, n: 12, hot: out ? 0 : 0.3 }), deco('coalspill', 3056, DN, 2350, { w: 80, d: 70, n: 14, hot: out ? 0 : 0.4 }), deco('rockface', 3500, DN - 260, 960, { w: 720, h: 1000, red: 0.15 }), deco('rockface', 3520, DN - 260, 1700, { w: 720, h: 800, red: 0.15 }));

  // (chunk `coolrock`: only while he stands in R6 or on its stair; from the rail it would lie over the hall)
  // the rock round R6, seen from its stair and over its east wall: dark ground beside its east wall and under the stair (what stands higher than he does before him is cut out of the picture: no high rock there)
  const rock = (x, z, w, d, y, k = 1.6) => deco('rockground', x + w / 2, y, z + d / 2, { w, d, k });   // (only seen: a `floor` would stand in the corridor's way)
  add('coolrock', rock(2666, 500, 1500, 2290, DN - 8), rock(1500, 500, 1166, 1066, DN - 8, 1));

  // ═════════ R6 the cooling room ═════════ a breath: blue, and the light comes from the water
  add('coolrock', deco('rockface', 2700, DN - 60, 2790, { w: 2300, h: 860, red: 0 })); add('cooling', deco('farroom', 2200, DN, 1930, { w: 120, d: 139, h: 300, side: -1, c: [0.24, 0.13, 0.12], roof: 380 }));
  add('cooling', deco('coolrack', 2336, DN, 2398, { w: 250, blades: 7 }), solid(2210, 2328, 252, 72, DN, 200));
  for (const [x, z, n] of [[2275, 2226, 8], [2577, 2140, 8]]) { add('cooling', deco('quenchbasin', x, DN, z, { w: 118, d: 84, glow: [0.26, 0.72, 1.05] }), solid(x - 72, z - 55, 144, 110, DN, 30), deco('swordrow', x, DN, z + 34, { w: 116, n, y0: 246, up: 110, hot: 0 }), L(x, DN + 34, z - 20, 270, BLUE, 2.3)); anchors.push({ id: 'basin_' + (x < 2400 ? 'w' : 'e'), kind: 'steam', x, y: DN + 12, z, size: 1.1 }); }
  add('cooling', deco('rookwares', 2424, DN, 2010, { w: 116 }), solid(2370, 1984, 108, 52, DN, 34), L(2400, DN + 60, 1985, 230, HONEY, 1.3), deco('wallpipes', 2649, DN, 1960, { rot: E, w: 420, y0: 150 }), deco('sunmark', 2540, DN, 1770, { r: 40 }), deco('swordrow', 2210, DN, 1712, { w: 60, n: 4, y0: 190, hot: 0 }), L(2420, DN + 40, 2330, 260, BLUE, 1.6), L(2400, DN + 190, 1640, 300, BLUE, 1.5));   // DRESS: the water's light goes as far as the stair; its steps were one black block
  anchors.push({ id: 'cool_mist', kind: 'mist', x: 2420, y: DN + 14, z: 2260, size: 1 }, { id: 'rack_steam', kind: 'steam', x: 2366, y: DN + 42, z: 2360, size: 0.8 });
  mark('puddle', 2400, 2120, 80, 40, DN); mark('puddle', 2540, 2300, 60, 30, DN);
}
