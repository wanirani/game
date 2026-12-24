// WORLD-LOOK: what lies beyond the edge of each area (docs/v2/AREA_FORMAT.md 16, docs/v2/ENV_KIT.md 23). The game camera looks over every
// wall that is lower than it stands (220 - 660 above the ground): behind the walls there was nothing - the fog-coloured foot of the sky
// picture and, below it, the clear colour. Here the land runs on: ground out into the fog, a road, fences, hedges, rows of trees, far
// houses, a churchyard wall, more graves. Stage parts of type 'deco' (no collision, nothing reachable), all in one chunk 'far' that is
// built from ONE material the area loads anyway (one draw call), plus a few pieces in the neighbouring chunk where its own textures fit.
// Both nights get the same pieces at the same places (the land does not move in a hundred years): only trees, windows and colours differ.

/** a tint that gives a surface drawn with the soil texture about this colour (the texture's average is 0.27, 0.24, 0.2) */
const C = (r, g, b) => [r / 0.27, g / 0.24, b / 0.2];
const far = (parts) => parts.map((p) => ({ t: 'deco', chunk: 'far', mat: 'soil', ...p }));
/** DETAIL: how far under the street the meadow at the foot of the stage's front wall lies (Eshville, the graveyard): the areas pass it on as stage.skirtFoot */
export const LOW_GROUND = 124;

/** Eshville: fields and back gardens behind the house row, the road out of the west gate, the churchyard behind the church, the lane to the graveyard */
export function beyondEshville(now, cold = false) {
  const warm = now && !cold, Y = -4;
  // DETAIL: everything out here is about half as bright again as it was (it melted into one dark band on the Fold), and the pieces have their parts - ENV_KIT 24
  const tree = now ? C(0.2, 0.15, 0.14) : C(0.19, 0.22, 0.16), fir = now ? C(0.15, 0.165, 0.16) : C(0.12, 0.19, 0.18), wall = now ? C(0.3, 0.25, 0.25) : C(0.33, 0.33, 0.38), roof = now ? C(0.17, 0.14, 0.15) : C(0.25, 0.2, 0.15), hedge = now ? C(0.14, 0.16, 0.12) : C(0.12, 0.2, 0.14), LOW = -LOW_GROUND;
  const FIR = now ? [0.15, 0.165, 0.16] : [0.115, 0.185, 0.17], kind = now ? 'bare' : 'round', leafy = !now, lit = now ? 0.3 : 0.75, glow = warm ? [1, 0.42, 0.16] : [1, 0.62, 0.3];
  const MEADOW_K = 1.9;   // THINGS: brightness of the low meadow's ground (it was 0.86: dark shapes on dark)
  const H = (x, z, w, h, rh, seed, o = {}) => ({ mesh: 'farhouse', x, y: Y, z, w, d: 130, h, rh, tint: wall, roofTint: roof, lit, glow, emis: 5, seed, ...o });
  const out = far([
    // ground: behind the houses (it lies 4 under the floors, so it passes below everything built there), west of the gate wall, east of the east wall, and far out
    { mesh: 'apron', x: -2000, y: Y, z: 296, w: 8800, d: 2600, cell: 330, tile: 520, k: 0.84, strips: [
      { x0: 300, x1: 1500, z0: 380, z1: 900, tint: [0.8, 0.84, 0.8], k: 0.62 }, { x0: 2500, x1: 3900, z0: 300, z1: 800, tint: [1.12, 1.06, 0.96], k: 0.7 }, { x0: 4300, x1: 5100, z0: 900, z1: 1700, tint: [0.84, 0.88, 0.84], k: 0.62 },
      { x0: 800, x1: 2300, z0: 1100, z1: 1700, tint: [1.1, 1.04, 0.94], k: 0.66 }, { x0: 6480, x1: 6700, z0: 1204, z1: 2600, tint: [1.25, 1.2, 1.15], k: 0.8, cell: 200 } ] },   // the last strip: the lane running on to the graveyard
    { mesh: 'apron', x: -9000, y: Y, z: 0, w: 8840, d: 296, cell: 300, tile: 520, k: 1.12, skirt: 520, skirtK: 0.5, strips: [{ x0: 6400, x1: 8840, z0: 92, z1: 208, tint: now ? [1.5, 1.34, 1.2] : [1.34, 1.34, 1.3], k: 1.6, cell: 240 }] },   // west: the road out of the gate (z 92..208) - THINGS: lighter (ground 0.84 -> 1.12, road 0.95 -> 1.6)
    { mesh: 'apron', x: 4800, y: Y, z: 0, w: 5600, d: 296, cell: 300, tile: 520, k: 0.82, skirt: 520, skirtK: 0.5 },
    { mesh: 'apron', x: -160, y: Y, z: -60, w: 100, d: 60, k: 0.5, skirt: 520 }, { mesh: 'apron', x: 4700, y: Y, z: -60, w: 100, d: 60, k: 0.5, skirt: 520 },   // under the fronts of the two end walls
    { mesh: 'apron', x: -60, y: Y, z: 0.6, w: 4760, d: 3, k: 0.5, skirt: 520 },   // the front of the ground under the floors' own 220-deep fronts: the square's camera looked under them (kept in this chunk: a deeper floor makes its chunk's box taller and the street, the outskirts and the square were then all drawn together)
    // THINGS (11-29, ENV_KIT 25.5): a coarse far apron does not END at the edge of a finer one (cells of 3600 against cells of 330: the edges share no vertices and single
    // pixels of nothing showed along z 2896 in the story's 'years' and opening shots) - it lies 3 / 5 lower and runs 36 px UNDER its neighbour
    { mesh: 'apron', x: -12000, y: Y - 5, z: 2860, w: 29000, d: 14036, cell: 3600, tile: 700, k: 0.66 },
    { mesh: 'apron', x: 6764, y: Y - 3, z: 260, w: 10236, d: 2636, cell: 1300, tile: 700, k: 0.68 }, { mesh: 'apron', x: -12000, y: Y - 3, z: 260, w: 10036, d: 2636, cell: 1300, tile: 700, k: 0.68 },
    // far out, a bank of land that rises just over the horizon: where the ground ends the picture goes on into the sky's own haze, not into a bare strip of its foot
    // (THINGS 11-29: the three banks CROSS at the far corners - each ran exactly to the corner and, leaning away from the land, left a V of nothing between their ends
    // that dipped under the horizon: 81 pixels at the right edge of the 'two_keepers' shot)
    { mesh: 'ridge', x: -13400, y: Y, z: 16000, x1: 18400, z1: 16000, h: 980, amp: 0.12, seg: 2400, depth: 700, tint: C(0.2, 0.2, 0.22), seed: 3 },
    { mesh: 'ridge', x: -11800, y: Y, z: 300, x1: -11800, z1: 17500, h: 980, amp: 0.12, seg: 2400, depth: 700, tint: C(0.2, 0.2, 0.22), seed: 5, to: [2000, 8000] },
    { mesh: 'ridge', x: 16800, y: Y, z: 300, x1: 16800, z1: 17500, h: 980, amp: 0.12, seg: 2400, depth: 700, tint: C(0.2, 0.2, 0.22), seed: 7, to: [2000, 8000] },
    // the road west: a row of trees on either side, a hedge, a farm
    { mesh: 'treeline', x: -230, y: Y, z: 44, x1: -2300, z1: 20, n: 8, h: 330, hv: 0.3, wob: 26, kind, tint: tree, seed: 4, detail: true, leafy },
    { mesh: 'treeline', x: -210, y: Y, z: 262, x1: -2300, z1: 300, n: leafy ? 6 : 7, h: 350, hv: 0.3, wob: 26, kind, tint: tree, seed: 9, detail: true, leafy },
    { mesh: 'hedge', x: -180, y: Y, z: 222, x1: -1300, z1: 230, h: 50, seg: 58, depth: 22, tint: hedge, seed: 2 }, { mesh: 'hedge', x: -180, y: Y, z: 78, x1: -1300, z1: 72, h: 44, seg: 58, depth: 20, tint: hedge, seed: 8 },   // DETAIL: hedges with a crest that goes up and down (they were straight slopes)
    H(-640, 470, 250, 150, 86, 3), H(-1320, 560, 200, 130, 80, 5, { lit: lit * 0.6 }),
    // behind the house row: back gardens, a row of trees, far houses, firs
    { mesh: 'ridge', x: -100, y: Y, z: 468, x1: 3200, z1: 476, h: 46, amp: 0.3, seg: 110, depth: 20, tint: fir, seed: 6 },
    { mesh: 'treeline', x: -150, y: Y, z: 560, x1: 3180, z1: 600, n: leafy ? 14 : 15, h: 330, hv: 0.34, wob: 60, kind, tint: tree, seed: 12, leafy },
    H(240, 760, 260, 160, 90, 7), H(900, 860, 220, 140, 84, 8), H(1560, 780, 300, 180, 96, 11), H(2260, 900, 230, 150, 86, 13), H(2860, 800, 260, 170, 92, 17),
    { mesh: 'firs', x: -900, y: Y, z: 1240, x1: 3100, z1: 1300, n: 12, m: 5, h: 420, hv: 0.3, wob: 90, tint: FIR, seed: 21 },
    { mesh: 'firs', x: -1600, y: Y, z: 2100, x1: 6400, z1: 2200, n: 14, m: 5, h: 470, hv: 0.3, wob: 120, tint: FIR, seed: 25 },   // far out: five whorls
    // behind the church: graves along the churchyard wall, firs, roofs
    { mesh: 'gravefield', x: 3340, y: Y, z: 1790, w: 1300, d: 150, n: 16, h: 64, tint: wall, seed: 3 },
    { mesh: 'firs', x: 3140, y: Y, z: 2010, x1: 4860, z1: 2030, n: 10, m: 7, h: 520, hv: 0.25, wob: 40, tint: FIR, seed: 31 },
    H(3440, 2180, 280, 230, 120, 19), H(4020, 2260, 320, 260, 130, 23), H(4560, 2160, 240, 210, 110, 29),
    // east of the east wall: a hedge, trees, a house
    { mesh: 'treeline', x: 4960, y: Y, z: 60, x1: 5020, z1: 1700, n: 8, h: 380, hv: 0.3, wob: 60, kind, tint: tree, seed: 33, detail: true, leafy },
    { mesh: 'hedge', x: 4830, y: Y, z: 30, x1: 4850, z1: 1400, h: 48, seg: 60, depth: 22, tint: hedge, seed: 12, to: [4590, 700] },
    H(5300, 700, 260, 170, 92, 37), H(5560, 1500, 230, 150, 86, 41),
    // the lane to the graveyard beyond the end of the walkable road: low walls, a row of stones, bare trees
    { mesh: 'gravefield', x: 4720, y: Y, z: 1640, w: 260, d: 700, n: 12, h: 70, tint: wall, seed: 5 },
    { mesh: 'treeline', x: 4440, y: Y, z: 1560, x1: 4430, z1: 2500, n: 5, h: 300, hv: 0.3, wob: 24, kind: 'bare', tint: tree, seed: 43 },
    // DETAIL: the land at the foot of the stage's front wall (the wall itself: kit.js skirt). The square's corner views showed a third of the picture as the
    // near-black front face of the stage; now it is a retaining wall with a foot, and below it a meadow with a path and bushes, 124 under the street
    // THINGS (11-29, ENV_KIT 25.4): the meadow reads through the fog - lighter ground, a pale path along the wall's foot, a stubble field with its ricks (below), furrows
    { mesh: 'apron', x: -2600, y: LOW, z: -1300, w: 10200, d: 1301, cell: 430, tile: 520, k: MEADOW_K, tint: now ? [1.06, 0.96, 0.9] : [0.9, 1.02, 0.98], strips: [
      { x0: 2000, x1: 8000, z0: 1030, z1: 1124, tint: now ? [1.5, 1.34, 1.16] : [1.3, 1.34, 1.3], k: MEADOW_K * 1.45, cell: 500 },                                   // the path (world z -270..-176)
      ...[0, 1, 2, 3, 4].map((i) => ({ x0: 5900 + 26 * i, x1: 7350 - 34 * i, z0: 1150 + 25 * i, z1: 1168 + 25 * i, tint: now ? [1.34, 1.16, 0.86] : [1.38, 1.32, 0.94], k: MEADOW_K * 1.24, cell: 800 })) ] },   // the stubble field below the square in five rows, the dark earth between them its furrows (world x 3300..4750, z -150..-32); the ricks stand on it
    { mesh: 'bushes', x: -100, y: LOW, z: -420, w: 5000, d: 300, n: 11, h: 62, tint: hedge, seed: 5 }, { mesh: 'hedge', x: 300, y: LOW, z: -330, x1: 2300, z1: -390, h: 44, seg: 80, depth: 24, tint: hedge, seed: 15 }, { mesh: 'hedge', x: 3000, y: LOW, z: -400, x1: 4600, z1: -340, h: 44, seg: 80, depth: 24, tint: hedge, seed: 17 },
  ]);
  // the churchyard wall behind the church and the lane's low walls: real masonry (the second and last texture of the far chunk)
  const east = [
    { t: 'deco', chunk: 'far', mesh: 'farwall', x: 3100, y: Y, z: 1960, x1: 4900, z1: 1960, h: 150, mat: 'fieldstone', piers: 300, k: 0.8 },
    { t: 'deco', chunk: 'far', mesh: 'farwall', x: 4478, y: Y, z: 1500, x1: 4478, z1: 2500, h: 60, mat: 'fieldstone', piers: 250, k: 0.8, to: [4590, 2000] },
    { t: 'deco', chunk: 'far', mesh: 'farwall', x: 4702, y: Y, z: 1500, x1: 4702, z1: 2500, h: 60, mat: 'fieldstone', piers: 250, k: 0.8, to: [4590, 2000] },
  ];
  // THINGS (11-29, ENV_KIT 25.4): things with a silhouette on the land nobody reaches (generated models of the prop pack; drawn in a chunk that uses the pack's atlas
  // anyway - no draw call more). Beyond the west gate: a wayside shrine whose candle burns in both nights and a fingerpost where the road forks.
  // On the meadow below the square: three ricks on the stubble, a scarecrow, a lantern on its post by the path. `old`: tonight they lean, lie low and are dark.
  const lamp = now ? [0.86, 0.8, 0.9] : [1, 0.72, 0.36];
  const things = [
    { t: 'deco', chunk: 'out', mesh: 'shrine', x: -236, y: Y, z: 60, h: 150, old: now, weeds: false, light: { y: 100, r: 250, i: now ? 0.9 : 1.2, c: [1, 0.7, 0.36] } },
    { t: 'deco', chunk: 'out', mesh: 'fingerpost', x: -330, y: Y, z: 236, h: 176, old: now, weeds: false },
    { t: 'deco', chunk: 'east', mesh: 'hayrick', x: 3610, y: LOW, z: -84, h: 104, old: now, weeds: false }, { t: 'deco', chunk: 'east', mesh: 'hayrick', x: 4010, y: LOW, z: -108, h: 114, old: now, weeds: false, flip: true },
    { t: 'deco', chunk: 'east', mesh: 'hayrick', x: 4400, y: LOW, z: -90, h: 100, old: now, weeds: false },
    { t: 'deco', chunk: 'east', mesh: 'scarecrow', x: 4190, y: LOW, z: -200, h: 170, old: now, weeds: false },
    { t: 'deco', chunk: 'east', mesh: 'lanternpost', code: true, x: 3800, y: LOW, z: -168, h: 170, c: lamp, flicker: !now, light: { y: 112, r: 340, i: now ? 1.0 : 1.5, c: lamp } },
  ];
  return [...out, ...east, ...things];   // (wooden fences along the west road were tried in the outskirts chunk: its 'wood' then no longer folded into the oak texture - one more texture loaded, +1.4 MB; the road runs between two hedges instead)
}

/** the Misty Graveyard: the cemetery goes on beyond its walls - more stones, bare trees, a far chapel, low hills */
export function beyondGraveyard(now) {
  const Y = -4, stone = now ? C(0.24, 0.28, 0.32) : C(0.28, 0.31, 0.39), tree = now ? C(0.12, 0.145, 0.17) : C(0.13, 0.15, 0.2), hill = now ? C(0.13, 0.16, 0.18) : C(0.12, 0.14, 0.2), lit = now ? 0 : 0.6, LOW = -LOW_GROUND, bush = now ? C(0.12, 0.16, 0.15) : C(0.12, 0.17, 0.17);   // DETAIL: lighter (it was one dark band), twigs on the near trees
  return far([
    { mesh: 'apron', x: -2600, y: Y, z: -60, w: 2610, d: 3180, cell: 330, tile: 520, k: 0.84, skirt: 420, skirtK: 0.5 }, { mesh: 'apron', x: 1190, y: Y, z: -60, w: 2610, d: 3180, cell: 330, tile: 520, k: 0.84, skirt: 420, skirtK: 0.5 },
    { mesh: 'apron', x: -2600, y: LOW, z: -1300, w: 6400, d: 1241, cell: 430, tile: 520, k: 0.84 }, { mesh: 'bushes', x: -300, y: LOW, z: -420, w: 1800, d: 300, n: 7, h: 60, tint: bush, seed: 7 }, { mesh: 'gravefield', x: 100, y: LOW, z: -300, w: 1000, d: 200, n: 9, h: 70, tint: stone, seed: 31 },   // DETAIL: the ground at the foot of the front wall: the oldest graves lie down there
    { mesh: 'apron', x: 0, y: Y, z: 2180, w: 1200, d: 940, cell: 300, tile: 520, k: 0.7 },
    { mesh: 'apron', x: 10, y: Y, z: 0.6, w: 1180, d: 3, k: 0.5, skirt: 520 },   // the front of the ground under the road's and the gardens' own fronts
    { mesh: 'apron', x: -12000, y: Y - 5, z: 3070, w: 25200, d: 14030, cell: 3600, tile: 700, k: 0.64 }, { mesh: 'apron', x: -12000, y: Y - 3, z: -60, w: 9436, d: 3180, cell: 1600, tile: 700, k: 0.66, skirt: 420 }, { mesh: 'apron', x: 3764, y: Y - 3, z: -60, w: 9436, d: 3180, cell: 1600, tile: 700, k: 0.66, skirt: 420 },   // (THINGS 11-29: the coarse far aprons lie lower and run under the finer ones - see beyondEshville)
    // graves outside the walls, thinning out with the distance
    { mesh: 'gravefield', x: -520, y: Y, z: 120, w: 480, d: 760, n: 22, h: 80, tint: stone, seed: 2 }, { mesh: 'gravefield', x: 1240, y: Y, z: 120, w: 480, d: 760, n: 22, h: 80, tint: stone, seed: 5 },
    { mesh: 'gravefield', x: -620, y: Y, z: 960, w: 580, d: 1200, n: 30, h: 84, tint: stone, seed: 7 }, { mesh: 'gravefield', x: 1240, y: Y, z: 960, w: 580, d: 1200, n: 30, h: 84, tint: stone, seed: 11 },
    { mesh: 'gravefield', x: -1500, y: Y, z: 300, w: 800, d: 2200, n: 20, h: 90, tint: stone, seed: 13 }, { mesh: 'gravefield', x: 1900, y: Y, z: 300, w: 800, d: 2200, n: 20, h: 90, tint: stone, seed: 17 },
    { mesh: 'gravefield', x: 60, y: Y, z: 2230, w: 1080, d: 500, n: 22, h: 90, tint: stone, seed: 19 },
    // bare trees and a far chapel
    { mesh: 'treeline', x: -330, y: Y, z: 60, x1: -420, z1: 2300, n: 9, h: 360, hv: 0.35, wob: 110, kind: 'bare', tint: tree, seed: 3, detail: true },
    { mesh: 'treeline', x: 1540, y: Y, z: 40, x1: 1640, z1: 2300, n: 9, h: 360, hv: 0.35, wob: 110, kind: 'bare', tint: tree, seed: 8, detail: true },
    { mesh: 'treeline', x: -1300, y: Y, z: 2460, x1: 2500, z1: 2560, n: 16, h: 430, hv: 0.3, wob: 120, kind: 'bare', tint: tree, seed: 14 },
    { mesh: 'farhouse', x: -900, y: Y, z: 1500, w: 190, d: 150, h: 170, rh: 150, tint: stone, roofTint: hill, lit, glow: [0.7, 0.9, 1], emis: 5, seed: 4 },
    { mesh: 'farhouse', x: 2100, y: Y, z: 1100, w: 170, d: 140, h: 150, rh: 140, tint: stone, roofTint: hill, lit: 0, seed: 6 },
    // low hills behind everything: dark shapes in the mist; far out a bank that rises just over the horizon
    { mesh: 'ridge', x: -13400, y: Y, z: 16500, x1: 14600, z1: 16500, h: 900, amp: 0.12, seg: 2400, depth: 700, tint: hill, seed: 21 },   // (THINGS 11-29: the banks cross at the far corners)
    { mesh: 'ridge', x: -11800, y: Y, z: -60, x1: -11800, z1: 18000, h: 900, amp: 0.12, seg: 2400, depth: 700, tint: hill, seed: 23, to: [600, 8000] },
    { mesh: 'ridge', x: 13000, y: Y, z: -60, x1: 13000, z1: 18000, h: 900, amp: 0.12, seg: 2400, depth: 700, tint: hill, seed: 27, to: [600, 8000] },
    { mesh: 'ridge', x: -3200, y: Y, z: 2900, x1: 4400, z1: 3000, h: 300, amp: 0.4, seg: 260, depth: 420, tint: hill, seed: 5 },
    { mesh: 'ridge', x: -2700, y: Y, z: 200, x1: -2500, z1: 3000, h: 260, amp: 0.4, seg: 260, depth: 380, tint: hill, seed: 9, to: [600, 1500] },
    { mesh: 'ridge', x: 3700, y: Y, z: 200, x1: 3900, z1: 3000, h: 260, amp: 0.4, seg: 260, depth: 380, tint: hill, seed: 12, to: [600, 1500] },
  ]);
}

/** PIECE 2: the convent's hill - the land the back road runs over, and what stands on it far away (both nights the same pieces) */
export function beyondHill(now) {
  const Y = -4, tree = now ? C(0.17, 0.145, 0.15) : C(0.19, 0.22, 0.16), fir = now ? C(0.13, 0.14, 0.155) : C(0.12, 0.19, 0.18);
  const G = now ? [1.05, 1.0, 0.92] : [0.98, 1.06, 0.9];   // the meadows' ground: the soil texture taken to the hue of the hill's grass
  return far([
    ...[[-1900, -60], [1260, 3100]].map(([a, b], i) => ({ mesh: 'crag', x: a, y: -330, z: 1326, x1: b, h: 327, seg: 110, seed: 14 + i })),
    { mesh: 'apron', x: -4000, y: Y, z: 0, w: 4000, d: 1060, cell: 420, mat: 'sod', k: 0.86 }, { mesh: 'apron', x: 1200, y: Y, z: 0, w: 4000, d: 1060, cell: 420, mat: 'sod', k: 0.86 },
    { mesh: 'apron', x: -4000, y: Y, z: 1330, w: 4000, d: 970, cell: 420, mat: 'sod', k: 0.86 }, { mesh: 'apron', x: 1200, y: Y, z: 1330, w: 4000, d: 970, cell: 420, mat: 'sod', k: 0.86 },
    { mesh: 'apron', x: -4000, y: Y, z: 2296, w: 9200, d: 5000, cell: 900, tile: 640, k: 1.0, tint: G },
    { mesh: 'ridge', x: -7000, y: Y, z: 7300, x1: 8200, z1: 7300, h: 400, amp: 0.42, seg: 560, depth: 500, tint: C(0.17, 0.17, 0.2), seed: 3 },
    { mesh: 'treeline', x: -900, y: Y, z: 2300, x1: 130, z1: 2640, n: 9, h: 380, hv: 0.34, wob: 70, kind: 'fir', tint: fir, seed: 12 }, { mesh: 'treeline', x: 1420, y: Y, z: 2560, x1: 2500, z1: 2240, n: 9, h: 380, hv: 0.34, wob: 70, kind: 'fir', tint: fir, seed: 17 },
    ...(now ? [{ mesh: 'treeline', x: -220, y: Y, z: 100, x1: -260, z1: 1000, n: 5, h: 330, hv: 0.3, wob: 60, kind: 'bare', tint: tree, seed: 4, detail: true }, { mesh: 'treeline', x: 1320, y: Y, z: 300, x1: 1380, z1: 1020, n: 4, h: 340, hv: 0.3, wob: 60, kind: 'bare', tint: tree, seed: 9, detail: true }]
      : [[-170, 250, 250], [-330, 560, 270], [-190, 900, 240], [1330, 640, 260], [1420, 950, 250]].map(([x, z, h]) => ({ mesh: 'appletree', x, y: Y, z, h, k: 0.8, apples: false, leaves: 9 }))),   // that night an orchard stands on both sides of the lane
    // hedgerows that part the meadows, and what stands in them
    { mesh: 'hedge', x: 1290, y: Y, z: 1900, x1: 2600, z1: 1760, h: 52, depth: 30, tint: now ? C(0.14, 0.13, 0.12) : C(0.14, 0.2, 0.12), seed: 5 }, { mesh: 'hedge', x: -1400, y: Y, z: 1780, x1: -90, z1: 1930, h: 52, depth: 30, tint: now ? C(0.14, 0.13, 0.12) : C(0.14, 0.2, 0.12), seed: 8 },
    { mesh: 'bushes', x: 1300, y: Y, z: 1420, w: 600, d: 240, n: 7, tint: now ? C(0.15, 0.14, 0.12) : C(0.15, 0.22, 0.12), seed: 3 }, { mesh: 'bushes', x: -700, y: Y, z: 1420, w: 620, d: 220, n: 7, tint: now ? C(0.15, 0.14, 0.12) : C(0.15, 0.22, 0.12), seed: 6 },
  ]);
}
