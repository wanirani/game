// src/gfx/stage/standplans.js — which arena stands round which pitch. Data only; stands.js builds it. Owner gfx-stage (lazy).
//# allFunctionsCalledOnLoad
//
// A plan
//   style   { row, para, back, roof, foot, apron }   module ids of the kit (tools/stands/kit.py)
//           { floor, rise, roofTop, fill, paraTint, tread, dugoutTint, gateTint }   metres · share of seats taken · tint: a number or [r, g, b]
//   front   { x, z, r, near, apron }  front line of the stands: ends at ±x, far side at −z, corner radius r, near side at +near (m)
//   far     [{ at, cols, rows, upper?, roof?, back?, freeL?, freeR? }]   runs from left to right; `at` = x of the left end
//   end     one spec, built at −x and +x · corner { rows, roof?, screen? } · near one low spec
//   cols    a letter per column, seen from the pitch: S 2 m of seats · A stairs 1 m · T way out 2 m · D dugout 4 m · P players' gate 4 m
//   upper   { rows, rise, lift, over, fill, led } or a list of them   the tiers above: over = metres a tier hangs over the one below, lift = height
//           of its first floor above the last row below, led: false = no light strip on its edge
//   roof    { id?, spans? [[from, to]], led? }       4 m bays; no spans = the whole run · led: a light strip along its front edge
//   cloth   { seq, flags: [every, from], z }   seq: a letter per block of seats, L long banner · s short ones · - none; flags on the back rail; z = in front of the parapet
//   board   [rail, frame]   colours of the sponsor boards' frame · ads 'cloth' = painted cloth boards whatever the pitch is (venue.js groundPlan)
//   tone    { prop: factor }   a landmark that burns out white in this light, darker on its upward faces
//   move / drop   props of layouts.json placed anew / taken away; whatever else lies in the footprint goes by itself
//   loose   [module, x, z, yaw, scale, y]      single pieces in world metres (yaw 0 looks at +z, π/2 at +x)
//
// Rows must be the same on far · corner · end: they meet at the corners. Every end of a run that touches no corner is free (freeL / freeR).
// Career grounds V2–V7 use the same words: tools/stands/README.md.

const H = Math.PI / 2;
const both = (list) => list.flatMap(([id, x, z, yaw = 0, ...rest]) => [[id, x, z, yaw, ...rest], [id, -x, z, -yaw, ...rest]]);

/** people and gear between the boards and the parapet; boards are 1 m high, so everybody shows from the chest up.
 *  Nobody sits within 6 m of the middle of the goal: the ball in the net is seen against the plain floor behind it */
const PRESS = [
  ['photo_kneel', -18.6, -16.15, 0.25], ['photo_sit', -17.5, -16.2, 0.1], ['photo_kneel', -5.4, -16.15, -0.2], ['photo_sit', 6.4, -16.2, 0.1], ['photo_kneel', 7.4, -16.15, -0.15], ['photo_kneel', 18.9, -16.15, -0.3],
  ['ballkid', -11.6, -16.25, 0.1], ['ballkid', 12.8, -16.25, -0.1], ['steward', -22.2, -16.3, 0.4], ['steward', 22.4, -16.3, -0.4],
  ...both([['photo_kneel', 25.55, -6.6, -H + 0.1], ['photo_sit', 25.6, -7.7, -H], ['photo_kneel', 25.55, 6.6, -H - 0.1], ['ballkid', 25.6, -9.4, -H], ['steward', 25.7, 9.8, -H], ['tvcam', 25.35, -15.35, -1.05]]),
];
const pressWithout = (...ids) => PRESS.filter((p) => !ids.includes(p[0]));
const bench = (x) => [['coach', x - 0.9, -16.45, 0.2], ['sub', x + 0.6, -18.25, 0], ['sub', x + 1.3, -18.25, 0.2]];
const NEAR = 'ASSSASSSASSSASSSASSSASSSA';

export const PLANS = Object.freeze({
  // 1. the club stadium: two tiers, white cantilever roofs, open corners with the big screens
  grass: {
    style: { row: 'row_chair', para: 'para_panel', back: 'back_wall', roof: 'roof_steel', roofTop: 5.0, dugoutTint: [0.5, 0.78, 1.5], gateTint: [1.0, 1.05, 1.18] },
    front: { x: 27, z: 17, r: 3 },
    far: [{ at: -24, cols: 'ASSSASTSADSAPASDASTSASSSA', rows: 8, upper: { rows: 6 }, roof: {} }],
    end: { cols: 'ASTSASSSSSSASTSA', rows: 8, upper: { rows: 5 }, roof: {} },
    corner: { rows: 8, back: 'back_low', screen: {} },
    near: { cols: NEAR, rows: 4, back: 'back_low' },
    cloth: { seq: 'Ls-L' },
    board: ['#E8ECF2', '#22304E'],
    move: { floodlight: [[-35, -25.5, 0.8], [35, -25.5, -0.8], [-34, 21.5, 2.3], [34, 21.5, -2.3]], grass_gate: [[-46, -31, 0.75]] },
    loose: [...PRESS, ...bench(-7), ...bench(7), ...both([['flag', 24.9, -23.8, 0.3, 1.5, 4.6], ['flag', 33.2, -14.9, -0.5, 1.5, 4.6]])],
    glow: 0.85,
  },
  // 2. market yard: benches on a field-stone wall, straw roofs, the tiled gate in the middle
  dirt: {
    style: { row: 'row_bench', para: 'para_clay', back: 'back_low', roof: 'roof_thatch', roofTop: 3.9, paraTint: 1.35 },
    front: { x: 27, z: 17, r: 3 },
    far: [{ at: -24, cols: 'ASSSASSDS', rows: 6, roof: { spans: [[0, 8]] }, freeR: true }, { at: 6, cols: 'SDSSASSSA', rows: 6, roof: { spans: [[10, 18]] }, freeL: true }],
    end: { cols: 'ASSSASSSSSSASSSA', rows: 6, roof: { spans: [[0, 8], [12, 16], [20, 28]] } },
    corner: { rows: 6 },
    near: { cols: NEAR, rows: 3 },
    cloth: { seq: 's-s', z: 0.16 },
    board: ['#8A5A30', '#6B4A2C'],
    move: { dirt_jangseung: [[-5.0, -18.3, 0.1], [5.0, -18.3, -0.1]], dirt_lantern_post: [[-5.6, -16.5], [5.6, -16.5], [-26.2, -10.8, H], [26.2, -10.8, H], [-26.2, 10.8, H], [26.2, 10.8, H]],
      dirt_choga: [[-15, -29.5, 0.1, 1.15], [15, -30, -0.2, 1.2], [-37, -22, 0.8, 1.1], [37, -23, -0.8, 1.1]], dirt_onggi: [[-3.6, -23.6, 0.2], [3.4, -23.8, -0.3]] },
    loose: [...pressWithout('tvcam'), ...bench(-10), ...bench(10), ...both([['streamer', 6.6, -21.5, 0, 1.25], ['streamer', 24.6, -21.4, 0.3, 1.25, 2.4], ['streamer', 31.6, -14.4, 0.2, 1.25, 2.4], ['bunting', 1.2, -17.0, 0, 1.2, 4.2]])],
    glow: 0.9,
  },
  // 3. beach: painted bleachers with parasols, a gap to the sea and the boats, awnings at the ends
  beach: {
    style: { row: 'row_bench', para: 'para_deck', back: 'back_low', roof: 'roof_awning', roofTop: 4.0 },
    front: { x: 27, z: 17, r: 3 },
    far: [{ at: -24, cols: 'ASSSASSSASS', rows: 6, freeR: true }, { at: 5, cols: 'SSASSSASSSA', rows: 6, freeL: true }],
    end: { cols: 'ASSSASSSSSSASSSA', rows: 6, roof: {} },
    corner: { rows: 6, screen: { y: 0.6 } },
    near: { cols: NEAR, rows: 3 },
    cloth: { seq: 'sL-', flags: [3, 1] },
    board: ['#F4EBD8', '#2C8E93'],
    move: { beach_boat: [[0.4, -20.6, 0.15, 1.05], [-34, -19.5, 0.7]], beach_hut: [[36.5, -17.5, -1.2]] },
    loose: [...PRESS, ...both([['parasol', 21.5, -20.9, 0, 1.15, 3.1], ['parasol', 17.6, -21.1, 0.4, 1.05, 3.1], ['parasol', 13.2, -20.9, 0.2, 1.15, 3.1], ['parasol', 9.0, -21.0, 0.7, 1.05, 3.1], ['parasol', 6.2, -20.8, 0.3, 1.1, 3.1], ['mast', 36.5, -23.5, -0.95, 1.1], ['bunting', 2.4, -17.1, 0, 1.2, 3.6]]), ['bunting', -2.4, -17.1, 0, 1.2, 3.6], ['flag', 0, -17.2, 0, 1.1]],
    glow: 0.8,
  },
  // 4. moon: hull terraces under dome ribs; lander, habitat and Earth stand open over the far side
  moon: {
    style: { row: 'row_chair', para: 'para_hull', back: 'back_wall', roof: 'roof_dome', roofTop: 6.0, apron: 'step' },
    front: { x: 27, z: 17, r: 3 },
    far: [{ at: -24, cols: 'ASSSASTSASSSsPsSSSASTSASSSA', rows: 7 }],
    end: { cols: 'ASTSASSSSSSASTSA', rows: 7, roof: {} },
    corner: { rows: 7, roof: {}, back: 'back_wall' },
    near: { cols: NEAR, rows: 4, back: 'back_low' },
    cloth: { seq: 'L--s' },
    board: ['#C9D6E8', '#3B4658'],
    move: { moon_lander: [[-13, -29.5, 0.3, 1.55]], moon_dome: [[13.5, -31, -0.1, 1.9]], moon_antenna: [[38, -24, -1, 1.9], [-40, -17, 0.8, 1.7]] },
    loose: [...PRESS],
    glow: 1.0,
  },
  // 5. ice arena: timber stands under snow, lanterns, lodge roofs left and right, the mountains over the open middle
  ice: {
    style: { row: 'row_bench', para: 'para_timber', back: 'back_low', roof: 'roof_lodge', foot: 'snowbank', roofTop: 4.4 },
    front: { x: 27, z: 17, r: 3 },
    far: [{ at: -24, cols: 'ASSSASTSADSAPASDASTSASSSA', rows: 8, roof: { spans: [[0, 16], [32, 48]] } }],
    end: { cols: 'ASTSASSSSSSASTSA', rows: 8, roof: {} },
    corner: { rows: 8, screen: {} },
    near: { cols: NEAR, rows: 4 },
    cloth: { seq: 'L-s', flags: [5, 3], z: 0.11 },
    board: ['#F2F7FC', '#6A4A34'],
    move: { ice_lamp: [[-21, -16.55], [-12.9, -16.55], [12.9, -16.55], [21, -16.55], [-26.4, -8, H], [-26.4, 8, H], [26.4, -8, H], [26.4, 8, H]], ice_igloo: [[-40, -24, 0.5, 1.2]], ice_snowman: [[-4.6, -26.8, 0.1, 1.2], [4.2, -26.6, -0.2, 1.1]],
      ice_pine_a: [[-9, -29, 0.4, 1.35], [8.5, -29.5, 2.2, 1.4], [-2.6, -33.5, 4.4, 1.5], [3.6, -34, 0.9, 1.4], [-42, -12, 5.5, 1.3], [43, -8, 2.9, 1.3]] },
    loose: [...PRESS, ...bench(-7), ...bench(7), ...both([['mast', 37.5, -27, -0.95, 1.2]])],
    glow: 1.0,
  },
  // 6. volcano: basalt terraces round a lava spring, fire bowls, hide awnings at the ends
  volcano: {
    style: { row: 'row_bench', para: 'para_basalt', back: 'back_low', roof: 'roof_awning', roofTop: 4.0 },
    front: { x: 27, z: 17, r: 3 },
    far: [{ at: -24, cols: 'ASSSASSSASS', rows: 7, freeR: true }, { at: 5, cols: 'SSASSSASSSA', rows: 7, freeL: true }],
    end: { cols: 'ASTSASSSSSSASTSA', rows: 7, roof: {} },
    corner: { rows: 7, screen: { y: 1.2 } },
    near: { cols: NEAR, rows: 3 },
    cloth: { seq: 'L-s', z: 0.16 },
    board: ['#4A3A38', '#2A2224'],
    move: { volcano_lava_pool: [[0, -20.8, 0, 1.0], [-36, -30, 3, 1.3], [36, -31, 2, 1.5], [-13, 26, 0.6, 0.75], [15, 26.5, 3.7, 0.8]], volcano_spire_a: [[-16.5, -27, 0.2, 1.25], [18.5, -28, 2.9, 1.45], [-42, -14, 1.5, 1.2], [43, -16, 4.4, 1.3], [-40, -27, 3.3, 1.6], [44, -33, 0.8, 1.7]],
      volcano_spire_b: [[-5.6, -25.5, 0.3, 1.0], [6.0, -26, 2.2, 1.05], [40, 6, 3.1, 1], [-4, -34, 2.8, 1.5]] },
    loose: [...PRESS, ...both([['brazier', 5.6, -16.45, 0, 1.05], ['brazier', 25.7, -15.9, 0, 1.05], ['brazier', 13.0, -22.5, 0, 1.5, 3.6], ['brazier', 21.8, -22.5, 0, 1.5, 3.6]])].filter((p) => p[0] !== 'tvcam'),
    glow: 1.25,
  },
  // 7. palace court: stone terraces, red columns and tiled eaves; the throne hall, the guardians and the drums in the open middle
  palace: {
    style: { row: 'row_bench', para: 'para_stone', back: 'back_low', roof: 'roof_giwa', roofTop: 5.0, paraTint: 1.7 },
    front: { x: 27, z: 17, r: 3 },
    far: [{ at: -24, cols: 'ASSSASSSS', rows: 6, freeR: true }, { at: 8, cols: 'SSSSASSSA', rows: 6, freeL: true }],
    end: { cols: 'ASSSASSSSSSASSSA', rows: 6, roof: {} },
    corner: { rows: 6 },
    near: { cols: NEAR, rows: 3 },
    cloth: { seq: 's-', z: 0.12 },
    board: ['#B2352A', '#3C5A50'],
    move: { palace_corridor: [[-12, -25.3], [-20, -25.3], [12, -25.3], [20, -25.3]], palace_haetae: [[-6.1, -18.4], [6.1, -18.4]], palace_drum: [[-3.1, -19.2, 0.1], [3.1, -19.2, -0.1]],
      palace_banner: [[-7.6, -22.6], [7.6, -22.6], [-29.2, -20.6, 0.7], [29.2, -20.6, -0.7]], palace_pine: [[-34, -23.5, 0.3, 1.1], [34, -23.5, 2.8, 1.1], [-40, -9, 1.2, 1.15], [40, -9, 2.2, 1.15], [-22, -43, 0.9, 1.4], [22, -43, 2.6, 1.4]] },
    loose: [...pressWithout('tvcam'), ...both([['brazier', 7.4, -16.6, 0, 1.05], ['streamer', 25.4, -21.2, 0.2, 1.3, 2.4], ['streamer', 31.4, -15.4, 0.4, 1.3, 2.4]])],
    glow: 0.95,
  },
  // 8. desert: sandstone theatre with painted columns, the great statue in the open middle
  desert: {
    style: { row: 'row_bench', para: 'para_pylon', back: 'back_low', roof: 'roof_lintel', roofTop: 4.2, paraTint: 1.0, tread: 0.8 },
    front: { x: 27, z: 17, r: 3 },
    far: [{ at: -24, cols: 'ASSSASSSASS', rows: 7, roof: { spans: [[0, 8]] }, freeR: true }, { at: 5, cols: 'SSASSSASSSA', rows: 7, roof: { spans: [[11, 19]] }, freeL: true }],
    end: { cols: 'ASTSASSSSSSASTSA', rows: 7, roof: {} },
    corner: { rows: 7 },
    near: { cols: NEAR, rows: 3 },
    cloth: { seq: 's-L', flags: [4, 3], z: 0.15 },
    board: ['#D9A650', '#8C6840'],
    tone: { desert_statue: 0.62 },
    move: { desert_obelisk: [[-9.8, -25.6], [9.8, -25.6, 3.1]], desert_ruin_columns: [[-38, -27, 0.5], [38, -28, 2.7]], desert_palm: [[-3.9, -20.6, 0.5, 0.8], [3.9, -20.8, 2.4, 0.8], [-37, -14, 3, 1.2], [38, -13, 0.2, 1.2], [-39, 6, 4, 1], [39, 4, 5.3, 1.1]] },
    loose: [...pressWithout('tvcam'), ...both([['brazier', 5.5, -16.5, 0, 1.05], ['brazier', 25.7, -15.9, 0, 1.05]])],
    glow: 0.95,
  },
});

// ── career grounds V2–V7 (docs/CAREER_SPEC.md 11): V3 is the ground of the third league (venue.js groundPlan), the others are laid out and looked at. How to wire and vary them: tools/stands/README.md
const CLUB = { row: 'row_chair', para: 'para_panel', back: 'back_low', roof: 'roof_steel', roofTop: 4.6, dugoutTint: [0.5, 0.78, 1.5], gateTint: [1.0, 1.05, 1.18] };
const CLOSE = { x: 27, z: 17, r: 3 };
const MASTS = both([['mast', 34, -23.5, -0.95, 1], ['mast', 34, 21, -2.2, 1]]);
const FULL = 'ASSSASTSADSAPASDASTSASSSA', END = 'ASTSASSSSSSASTSA', RED = ['#E8ECF2', '#22304E'];
const WORK = { floodlight: [], grass_gate: [] };       // hero-grass props that a career ground does not have

export const VENUE_PLANS = Object.freeze({
  // V2 second ground of the town: three rows of benches on one side, four lamp posts
  V2: { trim: 'grass', style: { ...CLUB, row: 'row_bench', para: 'para_deck', floor: 0.45 }, front: { x: 27, z: 17.4, r: 3 },
    far: [{ at: -16, cols: 'ASSSASSSSASSSSASSSA', rows: 3, freeL: true, freeR: true }],
    cloth: { seq: 's--' }, board: ['#E8ECF2', '#5A6A5E'], move: WORK,
    loose: [...bench(-19.5), ['photo_kneel', 7.4, -16.15, -0.15], ['ballkid', 25.6, -9.4, -H], ['steward', -22.2, -16.3, 0.4], ...MASTS], glow: 0.6 },
  // V3 town stadium: the stands stand back behind a running track, a roof over the main stand only
  V3: { trim: 'track', style: { ...CLUB, back: 'back_low', apron: 'aisle' }, front: { x: 35, z: 23, r: 9, apron: 7 },
    far: [{ at: -26, cols: 'ASSSASSSASDSAPASDSASSSASSSA', rows: 7, roof: { spans: [[12, 40]] } }],
    end: { cols: 'ASSSASSSSSSASSSA', rows: 7 }, corner: { rows: 7 },
    cloth: { seq: 's-L-' }, board: RED, move: WORK, drop: ['grass_bush'], loose: [...PRESS, ...MASTS.map(([id, x, z, ...r]) => [id, x * 1.28, z * 1.36, ...r])], glow: 0.7 },
  // V4 small football ground: one tier of eight rows closes all four sides, a roof with a light strip on its edge over the main stand
  V4: { trim: 'grass', style: CLUB, front: CLOSE,
    far: [{ at: -24, cols: FULL, rows: 8, roof: { spans: [[8, 40]], led: true } }],
    end: { cols: END, rows: 8 }, corner: { rows: 8 }, near: { cols: NEAR, rows: 4 },
    cloth: { seq: 'L-s' }, board: RED, move: WORK, loose: [...PRESS, ...bench(-7), ...bench(7), ...MASTS.map(([id, x, z, ...r]) => [id, x * 1.12, z * 1.1, ...r])], glow: 0.85 },
  // V5 football stadium: two tiers (eight rows and six, five at the ends: the seats of the hero grass ground) and roofs, light strip all round, screens in the corners
  V5: { trim: 'grass', style: { ...CLUB, back: 'back_wall', roofTop: 5.0 }, front: CLOSE,
    far: [{ at: -24, cols: FULL, rows: 8, upper: { rows: 6 }, roof: {} }], end: { cols: END, rows: 8, upper: { rows: 5 }, roof: {} },
    corner: { rows: 8, back: 'back_low', screen: {} }, near: { cols: NEAR, rows: 4, back: 'back_low' },
    cloth: { seq: 'Ls-L' }, board: RED, move: WORK, loose: [...PRESS, ...bench(-7), ...bench(7)], glow: 0.9 },
  // V6 national stadium: three tiers, two light strips
  V6: { trim: 'grass', style: { ...CLUB, back: 'back_wall', roofTop: 5.4 }, front: CLOSE,
    far: [{ at: -24, cols: FULL, rows: 8, upper: [{ rows: 5 }, { rows: 6, lift: 2.9, rise: 0.62 }], roof: {} }], end: { cols: END, rows: 8, upper: [{ rows: 5 }, { rows: 5, lift: 2.9, rise: 0.62 }], roof: {} },
    corner: { rows: 8, back: 'back_wall', screen: {} }, near: { cols: NEAR, rows: 5, back: 'back_low' },
    cloth: { seq: 'LsLL' }, board: RED, move: WORK, loose: [...PRESS, ...bench(-7), ...bench(7)], glow: 1.0 },
});
/** V7 = V6 dressed for the final: flags all round, gold frames, a banner on every block */
const V7 = { ...VENUE_PLANS.V6, cloth: { seq: 'L', flags: [1, 0] }, board: ['#D9B25A', '#1C2440'], glow: 1.15,
  loose: [...VENUE_PLANS.V6.loose, ...both([['flag', 24.9, -23.8, 0.3, 1.6, 4.6], ['flag', 28.4, -22.4, -0.1, 1.6, 4.6], ['flag', 31.4, -19.4, -0.3, 1.6, 4.6], ['flag', 33.2, -14.9, -0.5, 1.6, 4.6]])] };
/** plan of a career ground: 'V2' … 'V7' (null below: V0 and V1 have their own scenery in venue.js) */
export function venuePlan(tier) { return tier === 'V7' ? V7 : VENUE_PLANS[tier] || null; }

/** the plan of a hero ground (null = none: the pitch keeps its old layout) */
export function planOf(pitch) { return (pitch && PLANS[pitch.id]) || null; }
