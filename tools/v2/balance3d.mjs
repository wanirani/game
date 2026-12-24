// BALANCE: how hard is chapter 1? (node, no browser) Every fight in its real place with its real group, played by three model players on touch (balance3d_players.mjs) against the real rules.
//   node tools/v2/balance3d.mjs [--seeds 200] [--diff story|normal|red] [--players beginner,usual,good] [--fights sq,keeper] [--mode fights|chapter|both] [--jobs 2] [--json out.json] [--buy 0] [--hp 167] [--revive]   (--revive: a fall stands him up again until the fight is won: falls = how often, back = seconds from standing up to his first blow · --hp: his greatest health; piece 1 = 100, piece 2 = 167: every finished chapter 1 has five candles, storyhost candleBonus 2 · --buy 0: he never buys a bottle from Rook · --temper 1: the whip as before the tempering · --bell 0: he never rings · --cut 1: the chapter with Sera only called · --ult 0..1: the great blow, see ULTK)
//   fights:   each fight alone, full health, no draught, a fall ends the try     chapter: all of them in order - health carried on, candles, jars, silver, Rook, draughts, falls where the game puts him back
// Columns (mean over the seeds): t = seconds · p90 · lost = health lost in % of his greatest · blow = the hardest single blow % · win = share of tries won · off = blows from outside the picture (or two within 0.4 s) ·
//   (--piece 2 also: up = most enemies on their feet at once · behind = share of the time with one of them close behind his back · stunned = share with one of them stunned)
//   noctl = longest time without control (s) · walk = share of the time walking to an enemy · wait = share waiting for a ghost to be solid · quiet = longest time without a blow given or taken (s)
// What it leaves out (docs/v2/PLAY_API.md 15): the whip ring, the charged lash, hiding behind walls, the time the story holds him. All ticks are counted, hit-stop too.
import fs from 'node:fs';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { loadPropsNode } from './world_node.mjs';
import { makePlayer, SKILL } from './balance3d_players.mjs';
import { askPiece, nothingYet } from './sheet_pieces.mjs';
import { branBot } from './play_bot.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => { if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]); return a; }, []));
const N = +(args.seeds ?? 200), JOBS = +(args.jobs ?? 2), MODE = String(args.mode ?? 'both'), DIFF = String(args.diff ?? 'normal'), PLAYERS = String(args.players ?? 'beginner,usual,good').split(',');
const DT = 1 / 60, D = Math.PI / 180;
// the chapter in the order of its events. start = where he comes from · trig = [x0, x1, z0, z1] of the group's wake trigger · rest = a candle he passes AFTER this fight · shop = Rook is passed after it
export const STEPS = [
  { id: 'out_a', label: 'west gate: 2 soldiers', area: 'eshville_now', g: ['out_a'], start: [250, 150] },
  { id: 'out_b', label: 'west road: 3 soldiers', area: 'eshville_now', g: ['out_b'], start: [800, 150] },
  { id: 'st_a', label: 'street: 2 soldiers 1 mage', area: 'eshville_now', g: ['st_a'], start: [1480, 150], trig: [1500, 1560, 0, 300] },
  { id: 'st_b', label: 'street: 1 mage 2 soldiers', area: 'eshville_now', g: ['st_b'], start: [2420, 150] },
  { id: 'sq', label: 'square: 2 mages 3 soldiers', area: 'eshville_now', g: ['sq'], start: [3280, 150], trig: [3300, 3360, 0, 300], shop: 1, rest: 1 },
  { id: 'roost', label: 'tower stairs: 2 bats', area: 'belltower_now', flags: { promise: true }, g: ['tower_roost'], start: [120, 400], trig: [0, 720, 400, 450] },
  { id: 'bats5', label: 'tower top: 5 bats', area: 'belltower_now', flags: { promise: true }, g: ['tower_bats'], start: [360, 900], trig: [0, 720, 900, 960], rest: 1 },
  { id: 'sq_p', label: 'square 1697: 3 corpses', area: 'eshville_past', g: ['sq_p'], start: [3900, 1000], shop: 1 },
  { id: 'st_p', label: 'street 1697: 5 corpses', area: 'eshville_past', g: ['st_p'], start: [3200, 150], rest: 1 },
  { id: 'road', label: 'grave road: 2 soldiers 3 bats', area: 'graveyard_now', g: ['road', 'bats'], start: [600, 190], trig: [490, 710, 420, 470], tg: 'bats', bell: 1, rest: 1 },
  { id: 'keeper', label: 'ELITE: grave-keeper armour', area: 'graveyard_now', g: ['gate'], start: [600, 950], trig: [520, 680, 960, 1010], bell: 1, rest: 1 },
  { id: 'ghosts', label: 'grave field: 4 ghosts', area: 'graveyard_now', g: ['ghosts'], start: [600, 1300], trig: [100, 1100, 1380, 1430], bell: 1, rest: 1 },
  { id: 'road_p', label: 'grave road 1697: 3 corpses', area: 'graveyard_past', g: ['road'], start: [600, 190], trig: [490, 710, 420, 470], bell: 1, shop: 1, rest: 1 },
  { id: 'hall', label: 'ossuary: 2 rise', area: 'ossuary_now', g: ['oss_hall'], start: [600, 300], trig: [380, 820, 500, 560], bell: 1 },
  { id: 'arena', label: 'ossuary: 3 ghosts 2 mages', area: 'ossuary_now', g: ['oss_arena'], start: [600, 1480], trig: [100, 1100, 1510, 1560], bell: 1, call: 1, rest: 1 },
  { id: 'queen1', label: 'QUEEN 1: to half', area: 'ossuary_now', g: ['boss'], start: [600, 3000], trig: [100, 1100, 3010, 3700], bell: 1, call: 1, boss: 1 },
  { id: 'queen2', label: 'QUEEN 2: 1697, to a quarter', area: 'ossuary_past', flags: { queen_fled: true }, g: ['boss'], start: [600, 3120], trig: [100, 1100, 3010, 3700], bell: 1, call: 1, boss: 2, breath: 0.34 },
  { id: 'queen3', label: 'QUEEN 3: tonight, knell', area: 'ossuary_now', flags: { queen_fled: true, queen_driven: true }, g: ['boss'], start: [600, 3120], trig: [100, 1100, 3010, 3700], bell: 1, call: 1, boss: 3, breath: 0.34 },
];
// PIECE 2 (--piece 2): the groups of sheet 5.5 but the bride, in the order he meets them (docs/v2/PLAY_API.md 16.7). area + flags = the real place; room [width, depth] = a plain floor of the room's size
// (the convent is not built yet): sp = [kind, x, z, wave]. grow = his growth by then · aim = seconds asked for · now = the group wakes at once · well = the maid's water · chapel = Sera's stretch
const P2 = { p2_open: true, whip_left: true, whip_tempered: true }, HILL1 = { ...P2, gate_held: true, bridge_bell: true }, G1 = { temper: 1.15, resoMax: 3.5 }, G2 = { temper: 1.15, resoMax: 4 };
const HOUSE = { ...HILL1, thorn_court: true, met_agnes: true, sera_convent: true }, LIT = { ...HOUSE, shutter_n: true, shutter_s: true, lantern_left: true, prop_stone: true, lantern_found: true }, OPEN = { ...LIT, candles_lit: true, stilled_freed: true };   // (AUDIT, round 5: every group stands in its real room now)
const row = (kind, wave, ...L) => L.map(([x, z]) => [kind, x, z, wave]);
export const STEPS2 = [
  { id: 'st_deep', label: 'deep street 1697: 2 + 2 corpses', area: 'eshville_past', flags: { p2_open: true }, g: ['st_deep'], start: [2560, 150], trig: [2300, 2460, 0, 300], bell: 1, rest: 1, shop: 1, aim: 14 },
  { id: 'side_gate', label: 'side gate: 3 soldiers', area: 'graveyard_now', flags: P2, g: ['side_gate'], start: [760, 1500], trig: [780, 900, 1400, 1600], bell: 1, grow: G1, aim: 8 },
  { id: 'hill_ghosts', label: 'lane: 2 + 2 nuns', area: 'rosehill_now', flags: P2, g: ['hill_ghosts'], start: [420, 180], trig: [200, 640, 230, 280], bell: 1, grow: G1, aim: 14 },
  { id: 'hill_bend', label: 'bend: 3 soldiers 1 mage + 4 bats', area: 'rosehill_now', flags: P2, g: ['hill_bend'], start: [470, 420], now: 1, bell: 1, rest: 1, grow: G1, aim: 15 },
  { id: 'hill_corpses', label: 'bridge 1697: 3 + 2 corpses', area: 'rosehill_past', flags: P2, g: ['hill_corpses'], start: [780, 1010], trig: [690, 870, 1070, 1130], bell: 1, grow: G1, aim: 15 },
  { id: 'gate_corpses', label: 'HOLD gate 1697: 3 + 3 + 2 + 1 corpses', area: 'rosehill_past', flags: { ...P2, bridge_bell: true }, g: ['gate_corpses'], start: [620, 1540], trig: [160, 1080, 1600, 1650], bell: 1, rest: 1, grow: G2, aim: 28 },
  { id: 'wall_bones', label: 'rose wall: 5 soldiers rise', area: 'rosehill_now', flags: HILL1, g: ['wall_bones'], start: [620, 1560], now: 1, bell: 1, grow: G2, aim: 14 },
  { id: 'court_well', label: 'court: 5 bats + 1 maid', area: 'convent_now', flags: HOUSE, g: ['court_well'], start: [620, 520], now: 1, bell: 1, call: 1, rest: 1, grow: G2, aim: 16 },
  { id: 'cloister', label: 'HOLD cloister: 4 nuns 5 s. 1 m.', area: 'convent_now', flags: HOUSE, g: ['cloister'], start: [1350, 740], now: 1, bell: 1, call: 1, rest: 1, grow: G2, aim: 28 },
  { id: 'ward_dead', label: 'ward door 1697: 4 corpses, by one', area: 'convent_past', flags: HOUSE, g: ['ward_dead'], start: [3770, 1140], now: 1, bell: 1, grow: G2, aim: 16 },
  { id: 'corridor_maids', label: 'HOLD corridor: 1 + 2 maids', area: 'convent_now', flags: HOUSE, g: ['corridor_maids'], start: [4640, 1130], now: 1, bell: 1, call: 1, rest: 1, grow: G2, aim: 22 },
  { id: 'ward_ghost', label: 'ward: 1 nun', area: 'convent_now', flags: HOUSE, g: ['ward_ghost'], start: [3770, 1240], now: 1, bell: 1, call: 1, grow: G2, aim: 5 },
  { id: 'chapel_bats_n', label: 'chapel 1697: 4 bats, north', area: 'convent_past', flags: HOUSE, g: ['chapel_bats_n'], start: [6350, 1200], now: 1, bell: 1, grow: G2, aim: 7 },
  { id: 'chapel_bats_s', label: 'chapel 1697: 4 bats, south', area: 'convent_past', flags: HOUSE, g: ['chapel_bats_s'], start: [6350, 1200], now: 1, bell: 1, rest: 1, grow: G2, aim: 7 },
  { id: 'mirror_maid_past', label: 'mirror room 1697: 1 maid', area: 'convent_past', flags: { ...HOUSE, shutter_n: true, shutter_s: true, lantern_left: true, prop_stone: true }, g: ['mirror_maid_past'], start: [10340, 1290], now: 1, bell: 1, grow: G2, aim: 10 },
  { id: 'chapel_weep', label: '(stand-in) chapel by the call', room: [1920, 620], sp: [...['a', 'b', 'c'].map((_, i) => ['ghost_nun', 620 + 340 * i, 180, 0, 'chapel_weep_1']), ...['a', 'b', 'c'].map((_, i) => ['ghost_nun', 760 + 300 * i, 150, 0, 'chapel_weep_2'])], chapel: 1, start: [240, 330], bell: 0, call: 1, grow: { temper: 0.85, resoMax: 3 }, rest: 1, aim: 60 },
  { id: 'chapel_sera', label: 'SERA herself, chapel: 5 + 6 nuns', area: 'convent_now', flags: { ...HILL1, thorn_court: true, lantern_found: true, shutter_n: true, shutter_s: true }, g: ['chapel_weep_1', 'chapel_weep_2'], start: [5620, 1130], sera: 1, chapel: 1, own: 1, bell: 0, call: 0, grow: G2, rest: 1, aim: 90 },   // (SERA-KIT: her own kit in the real place; the hunter's stand-in above stays for comparison)
  { id: 'chapel_door', label: 'chapel door: 4 soldiers', area: 'convent_now', flags: LIT, g: ['chapel_door'], start: [5950, 1120], now: 1, bell: 1, call: 1, grow: G2, aim: 14 },
  { id: 'door_guard', label: 'ELITE: grave-keeper armour', area: 'convent_now', flags: OPEN, g: ['door_guard'], start: [9420, 1080], now: 1, bell: 1, call: 1, rest: 1, grow: G2, aim: 29 },
  { id: 'bride', label: 'BRIDE: her light is called', area: 'convent_now', flags: OPEN, g: ['bride'], glass: 1, start: [10340, 1080], now: 1, bell: 1, call: 1, rest: 1, boss: 'bride', grow: G2, aim: 115 },
  { id: 'bride_bind', label: 'BRIDE with the bind (Sera played)', area: 'convent_now', flags: OPEN, g: ['bride'], glass: 1, bind: 1, start: [10340, 1080], now: 1, bell: 1, call: 1, rest: 1, boss: 'bride', grow: G2, aim: 115 },
];
const MORE = args.more ? JSON.parse(args.more) : null;   // --more '{"side_gate":[["skeleton_soldier",1010,1500,0]]}': try a group with more bodies than its area has
/** chapter 5 (--piece 4), the fights of docs/v2/PIECE4.md 5.5 in the order he meets them, rows as in STEPS2, on plain floors of the room's size (room, sp: [kind, x, z, wave, group, more of the spawn row]).
 *  bran 1 = Bran can be called (and a kneeling brother relieved) · hero 'bran' = he is the one played (only with --cut 0; else the hunter, who calls him) · goal 'home' = won when the brother has knelt and goes back to his post */
const G4 = { temper: 1.15, resoMax: 4 }, BK = 'ember_knight', SM = 'chain_smith', SK = 'skeleton_soldier', PC = 'plague_corpse', AR = 'gravekeeper_armor', by = (kind, wave, more, ...L) => L.map(([x, z]) => [kind, x, z, wave, undefined, more]), bro = (brother, x, z, more = {}) => [BK, x, z, 0, undefined, { brother, face: [-1, 0], ...more }];
const R4 = (id, label, room, start, sp, aim, o = {}) => ({ id, label: label.padEnd(33) + "aim " + String(aim).padEnd(4), room, start, sp, aim, now: 1, bell: 1, grow: G4, ...o }), CALL = { call: 1, bran: 1 };
// (MEND, 24 Dec) real(area, group, flags): the row is played in its real room with the rows of world/west.js or forge.js, from the place where the story wakes them. The others stay on a plain floor
const F0 = { p2_open: true, p4_open: true, p4_pot_given: true, whip_left: true, whip_tempered: true, p4_slab_over: true }, F1 = { ...F0, p4_seat_stone: true }, F2 = { ...F1, p4_clasp_set: true, p4_rolf_sent: true, p4_bran_free: true, p4_scale_open: true }, F3 = { ...F2, p4_ian_sent: true, p4_dit_sent: true, p4_bern_sent: true, p4_chain_cut: true }, F4 = { ...F3, p4_loren_sent: true, p4_markus_sent: true, p4_corridor_out: true, p4_gareth_sent: true };
const real = (area, g, flags, o = {}) => ({ area, g: [g], flags, ...o });
// (BALANCE, round 5) rest: 1 = a candle or a full heal really stands between this fight and the next: ranch_rest, hub_rest (both years), cool_rest, the two candles of the end. None after the yard, the forge of 1697 and its chain
export const STEPS4 = [
  R4('road_bones', 'fog road: 2 + 2 soldiers', [1200, 420], [260, 210], [...by(SK, 0, 0, [560, 150], [600, 280]), ...by(SK, 1, 0, [720, 150], [740, 290])], 12),
  R4('road_ghosts', 'fog road: 1 + 2 + 2 ghosts', [1200, 420], [260, 210], [...by('grave_ghost', 0, 0, [560, 210]), ...by('grave_ghost', 1, { left: 1 }, [640, 100], [700, 300]), ...by('grave_ghost', 2, { left: 1 }, [640, 330], [720, 130])], 11, { call: 1, rest: 1 }),
  R4('ranch_chain', 'ranch: the first chain smith', [900, 520], [240, 260], [[SM, 560, 260, 0, undefined, { face: [-1, 0] }]], 16, { call: 1, rest: 1 }),
  R4('cart_corpses', 'HOLD cart 1697: 5 + 5 corpses', [1000, 560], [300, 280], [...by(PC, 0, 0, [560, 160], [600, 260], [600, 360], [560, 440], [520, 300]), ...by(PC, 1, { left: 2 }, [820, 200], [840, 300], [820, 400], [900, 240], [900, 360])], 26, { rest: 1 }),
  R4('yard_smiths', 'HOLD yard: 2 chain smiths', undefined, [750, 2740], undefined, 26, real('west_now', 'yard_smiths', F0, { call: 1 })),
  R4('post_rolf', 'ROLF kneels and goes home', undefined, [450, 980], undefined, 14, real('forge_now', 'post_rolf', F0, { call: 1, goal: 'home', rest: 1 })),
  R4('gate_rush', 'HOLD gate: 4 + 4 + 4 bats + 4', undefined, [1290, 240], undefined, 45, real('forge_now', 'gate_rush', F0, { call: 1, rest: 1, guests: [['bran', 1375, 522]] })),
  R4('side_dead', '1697: 4 soldiers 3 bats', undefined, [1200, 440], undefined, 14, real('forge_past', 'side_dead', F0)),
  R4('stair_armor', 'ELITE landing: grave armour', undefined, [1000, 1345], undefined, 28, real('forge_past', 'stair_armor', F1, { rest: 1 })),
  R4('forge_dead', '1697 anvil: 2 corpses 1 mage', undefined, [1500, 1990], undefined, 16, real('forge_past', 'forge_dead', F1, { })),
  R4('coal_bones', 'he falls among them: 4 soldiers', [900, 460], [260, 230], by(SK, 0, 0, [430, 200], [430, 270], [490, 210], [490, 280]), 8, { ...CALL, full: 1 }),
  R4('rolf_again', 'ROLF is relieved', [900, 460], [260, 230], [bro('rolf', 540, 230)], 9, { ...CALL, rest: 1 }),
  R4('post_twins', 'HOLD the twins', [1000, 560], [280, 280], [bro('ian', 640, 320), bro('dit', 570, 260)], 28, { ...CALL, rest: 1 }),
  R4('post_bern', 'HOLD Bern and a smith', undefined, [2060, 1000], undefined, 26, real('forge_now', 'post_bern', { ...F2, p4_ian_sent: true, p4_dit_sent: true }, { ...CALL, rest: 1 })),
  R4('chain_waves', 'HOLD chain 1697: 10 c. 2 smiths', [1100, 600], [500, 300], [...by(PC, 0, 0, [240, 240], [240, 360], [800, 300], [800, 200]), ...by(PC, 1, { left: 1 }, [820, 240], [820, 360], [220, 300], [220, 400]), ...by(PC, 2, { left: 1 }, [820, 180], [220, 240]), [SM, 260, 300, 1, undefined, { left: 1 }], [SM, 860, 300, 2, undefined, { left: 1 }]], 55, { call: 1 }),
  R4('gap_bats', 'the gap: 7 bats', undefined, [1480, 1150], undefined, 8, real('forge_now', 'gap_bats', F3, CALL)),
  R4('corridor_bones', 'BRAN: 5 soldiers in a row', [1100, 400], [240, 200], by(SK, 0, 0, [560, 80], [560, 140], [560, 200], [560, 260], [560, 320]), 10, { hero: 'bran', fresh: 1 }),
  R4('post_loren', 'BRAN: Loren runs', [1000, 400], [260, 200], [bro('loren', 620, 200)], 14, { hero: 'bran' }),
  R4('post_markus', 'BRAN: Markus', [1000, 400], [260, 200], [bro('markus', 480, 200)], 14, { hero: 'bran' }),
  R4('fire_bones', 'BRAN: 6 in the last fire', [1000, 400], [260, 200], by(SK, 0, 0, [560, 90], [560, 200], [560, 310], [620, 90], [620, 200], [620, 310]), 12, { hero: 'bran', rest: 1 }),
  R4('door_dead', 'HOLD door 1697: 3 + 3 + armour', undefined, [1700, 2250], undefined, 46, real('forge_past', 'door_dead', F4, { rest: 1, guests: [['osvin', 1660, 2010]] })),
  R4('captain', 'THE CAPTAIN, cut version (gareth.js)', [1200, 1060], [1050, 330], [['gareth', 600, 680, 0, undefined, { face: [0, -1] }]], '170-210', { ...CALL, boss: 'captain', rest: 1, blocks: [[525, 675, 525, 615, 60], ...[[180, 180], [1020, 180], [180, 980], [1020, 980]].map(([x, z]) => [x - 37, x + 37, z - 37, z + 37, 400])], suns: [['arena_n', 600, 880], ['arena_s', 600, 260]] }),   // his hall as world/forge.js R7 has it: the anvil, four pillars, two half suns
  R4('road_dead', 'HOLD road: 6 + 4 + armour', [1300, 480], [300, 240], [...by(SK, 0, 0, [560, 120], [580, 240], [560, 360]), ...by(SK, 1, { left: 1 }, [720, 120], [740, 240], [720, 360]), ...by(PC, 2, { left: 2 }, [800, 80], [820, 200], [820, 300], [800, 400]), ...by(AR, 3, { left: 2 }, [900, 240])], 34, { ...CALL, rest: 1 }),
  // ROUND 5: every brother alone against the hunter with Bran at his call (--solo 1 --fights solo_rolf,solo_ian,...); not in the table of the chapter
  ...(args.solo ? [['rolf', 'post_rolf'], ['ian', 'post_twins'], ['dit', 'post_twins'], ['bern', 'post_bern'], ['loren', 'post_loren'], ['markus', 'post_markus']].map(([b, g]) => R4('solo_' + b, b + ' alone', [1000, 500], [260, 250], [[BK, 560, 250, 0, g, { brother: b, face: [-1, 0] }]], 14, { ...CALL })) : []),
  // ROUND 4: he against light foes, the hunter in the same room (--light 1 --fights light3_bran,light3,light5_bran,light5); not in the table of the chapter
  ...(args.light ? [3, 5].flatMap((n) => [{ hero: 'bran' }, {}].map((o) => R4('light' + n + (o.hero ? '_bran' : ''), n + ' soldiers, ' + (o.hero ? 'BRAN' : 'the hunter'), [900, 500], [260, 250], by(SK, 0, 0, ...[[480, 190], [480, 310], [560, 250], [600, 150], [600, 350]].slice(0, n)), n === 3 ? 7 : 8, o))) : []),
];
const PIECE = askPiece(args.piece), HP = +(args.hp ?? (PIECE === 4 ? 200 : PIECE === 2 ? 167 : 100)), LIST = PIECE === 4 ? STEPS4 : PIECE === 2 ? STEPS2 : STEPS;   // (piece 4: six candles, chapter 4 gave one)
if (isMainThread && PIECE === 4 && !STEPS4.length && process.argv[1]?.endsWith('balance3d.mjs')) { nothingYet('balance3d', 'no fight in the table', 'STEPS4 in tools/v2/balance3d.mjs'); process.exit(0); }
const SOUTH = [10680, 800];   // the south door of the mirror room: where Sera stands when the thorns hold him
const ULTK = +(args.ult ?? 0.6);   // 2026-12-24: --ult 0 = the great blow and the bell as a blow are never used (the game before) · 1 = the moon is always kept for the great blow · 0.6 (default) = he keeps it three times in five, else calls
const HUNTER = PIECE === 4 && +(args.cut ?? 1) === 1;   // piece 4: the app without the played Bran (can:playAs.bran false): the hunter fights Bran's rows and calls him; --cut 0 = he is played
const CUT = +(args.cut ?? 0), SLV = +(args.slv ?? 1);   // SERA-KIT: her light's level in the chapel (it grows to 2 only with the anchor bell, after the bride)
const mulb = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

async function lab() {
  loadPropsNode();
  const src = process.env.BN_SRC || '../../src/v2';   // BN_SRC=/dev/shm/old/src/v2: measure another tree
  const { AREAS } = await import(src + '/world/index.js'), { compileEnv } = await import(src + '/env/build.js'), { sectionAt } = await import(src + '/b/world.js');
  const { Sim, TUNE, DROP_TABLE, PICK } = await import(src + '/play/index.js');
  let setDiff = () => {}, DIFFS = null; try { const m = await import(src + '/play/difficulty.js'); setDiff = m.setDifficulty; DIFFS = m.DIFFICULTY; } catch { /* a tree from before the choice */ }
  const { SHOP } = await import(src + '/data/shop.js');
  const cache = new Map();
  const world = async (S) => {
    const key = S.id; if (cache.has(key)) return cache.get(key);
    if (S.room) {   // PIECE 2: a plain floor of the room's size, x 0..w, z 0..d, seen by the picture of a hall
      const [w, d] = S.room, box = (x0, x1, z0, z1, y0, y1, solid) => ({ x0, x1, z0, z1, y0, y1, solid, walk: !solid });
      const W = { boxes: [box(0, w, 0, d, -40, 0, false), box(-60, 0, -60, d + 60, -40, 900, true), box(w, w + 60, -60, d + 60, -40, 900, true), box(0, w, -60, 0, -40, 900, true), box(0, w, d, d + 60, -40, 900, true)], sprites: [], hookPoints: [], breakables: [], start: { x: S.start[0], z: S.start[1], y: 0 },
        sections: [{ id: 'room', x0: -60, x1: w + 60, z0: -60, z1: d + 60, cam: { yaw: 0, pitch: 22 * D, dist: 880, lookY: 40, leadX: 0, leadZ: 60, minX: Math.min(w / 2, 420), maxX: Math.max(w / 2, w - 420), zFollow: 1, tallK: 0.12 } }],
        spawns: [...S.sp, ...(MORE?.[S.id] ?? [])].map(([kind, x, z, wave, group, more]) => ({ kind, x, y: 0, z, group: group ?? S.id, wake: 'trigger', ...(wave ? { wave } : {}), ...(more || {}), ...(S.well && kind === 'mirror_maid' ? { well: S.well } : {}) })) };
      for (const [x0, x1, z0, z1, y1] of S.blocks ?? []) W.boxes.push(box(x0, x1, z0, z1, -20, y1, true)); if (S.suns) W.sunMarks = S.suns.map(([id, x, z]) => ({ id, x, z, r: 70, row: { does: 'charge' } }));   // PIECE 4: the captain's hall
      if (S.mirrors) W.lightables = S.mirrors.map(([x, z, lit], i) => ({ id: 'm' + i, kind: 'mirror', group: 'glass', x, z, r: 60, lit }));
      if (S.glass) W.lightables = S.glass.map(([x, z], i) => ({ id: 'b' + (i + 1), kind: 'mirror', group: 'bride', x, z, r: 60, lit: false }));
      if (S.chapel) { const gap = +(args.gap ?? 170), x0 = w / 2 - 3 * gap; W.lightables = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ id: 'c' + n, kind: 'candle', group: 'chapel', x: x0 + (n - 1) * gap, z: d - 70, r: 16, lit: false })); W.wind = [{ id: 'draught_rose', x0: x0 + 3.5 * gap, x1: x0 + 7 * gap, z0: d - 200, z1: d, period: 6, gust: 1.2, hard: false, from: 4 }]; }
      const r = { W, sectionAt, jars: 0, kinds: {}, A: null }; cache.set(key, r); return r;
    }
    const A = await AREAS[S.area](S.flags ?? {}), W0 = compileEnv(A.stage), sp = A.stage.spawns.filter((e) => S.g.includes(e.group)); if (MORE) for (const [kind, x, z, wave] of MORE[S.id] ?? []) sp.push({ ...sp.find((q) => q.kind === kind), kind, x, z, wave: wave || undefined });
    const xs = [S.start[0], ...sp.map((e) => e.x)], zs = [S.start[1], ...sp.map((e) => e.z)], b = [Math.min(...xs) - 620, Math.max(...xs) + 620, Math.min(...zs) - 620, Math.max(...zs) + 620];
    const W = { boxes: W0.boxes.filter((q) => q.x1 > b[0] && q.x0 < b[1] && q.z1 > b[2] && q.z0 < b[3]).map((q) => ({ ...q })), sections: W0.sections, sprites: [], spawns: sp, start: { x: S.start[0], z: S.start[1], y: 0 }, hookPoints: [] };
    { let y = -1e9; for (const q of W.boxes) if (q.walk && S.start[0] >= q.x0 && S.start[0] <= q.x1 && S.start[1] >= q.z0 && S.start[1] <= q.z1 && q.y1 > y) y = q.y1; W.start.y = y > -1e9 ? y : 0; }
    if (S.sera) { const L = A.stage.lightables ?? A.lightables; W.lightables = L.filter((q) => q.group === 'chapel').map((q) => ({ ...q, lit: false })); W.wind = args.wind === undefined ? [] : [{ id: 'draught_rose', x0: 6450, x1: 7110, z0: 1000, z1: 1290, period: 6, gust: 1.2, hard: false, from: 4 }]; W.boxes.push({ x0: 5480, x1: 5500, z0: 700, z1: 1400, y0: -40, y1: 900, solid: true, walk: false }); }
    if (S.glass || S.g[0] === 'corridor_maids') { const L = A.stage.lightables ?? A.lightables; W.lightables = L.filter((q) => q.group === (S.glass ? 'bride' : 'corridor')).map((q) => ({ ...q, lit: S.g[0] === 'corridor_maids' && q.x < 4300 })); }   // (he has lit the first glass in peace: ev4_corridor_east)
    W.breakables = A.breakables.filter((q) => q.x > b[0] && q.x < b[1] && q.z > b[2] && q.z < b[3]);
    // the jars of this area go to the fight they stand nearest to (he breaks some of them on his way after it)
    const mates = LIST.filter((q) => q.area === S.area && !(q.boss > 1)); let jars = 0;
    const kinds = {}; for (const q of A.breakables) { let best = null, bd = 1e12; for (const m of mates) { const d = (q.x - m.start[0]) ** 2 + (q.z - m.start[1]) ** 2; if (d < bd) { bd = d; best = m; } } if (best === S) { jars++; kinds[q.kind] = (kinds[q.kind] ?? 0) + 1; } }
    const r = { W, sectionAt, jars, kinds, A }; cache.set(key, r); return r;
  };
  /** the picture of the fold (960 x 800 logical, index.js _camera / _matrix without the lag): is the point inside it */
  const view = (W, h) => { const sec = sectionAt(W, h.x, h.z) ?? W.sections[0], R = sec.cam, Hv = 800, F = 880 * (1 + ((Hv - 540) / 540) * 0.3), cp = Math.cos(R.pitch), sp = Math.sin(R.pitch), yaw = R.yaw;
    const lx = h.x + (R.leadX ?? 0) * h.dirX, lz = 130 + (h.z - 130) * R.zFollow + (R.leadZ ?? 0), ly = h.y + R.lookY + (Hv - 540) * (R.tallK ?? 0.4);
    let px = lx - Math.sin(yaw) * cp * R.dist; px = Math.max(R.minX ?? -1e5, Math.min(R.maxX ?? 1e5, px)); const py = ly + sp * R.dist, pz = lz - Math.cos(yaw) * cp * R.dist;
    let fx = lx - px, fy = ly - py, fz = lz - pz; const fl = Math.hypot(fx, fy, fz); fx /= fl; fy /= fl; fz /= fl; const rl = Math.hypot(fz, fx), rx = fz / rl, rz = -fx / rl, ux = fy * rz, uy = fz * rx - fx * rz, uz = -fy * rx;
    return (o) => { const dx = o.x - px, dy = o.y + 50 - py, dz = o.z - pz, f = dx * fx + dy * fy + dz * fz; if (f < 60) return false; return Math.abs((dx * rx + dz * rz) / f) * F < 480 && Math.abs((dx * ux + dy * uy + dz * uz) / f) * F < 400; }; };
  /** PIECE 2: the way round banks and walls: a flood over squares of 12 px from the goal (he hops up what is at most 76 px high); -> the next point to walk to and whether to hop, or null when nothing is in the way */
  const path = (W) => { const TOP = W.start.y > 250 ? W.start.y + 200 : 200, C = 12, B = W.boxes, bx = B.filter((b) => b.walk || b.solid), x0 = Math.min(...bx.map((b) => b.x0)), z0 = Math.min(...bx.map((b) => b.z0)), nx = Math.min(260, Math.ceil((Math.max(...bx.map((b) => b.x1)) - x0) / C)), nz = Math.min(320, Math.ceil((Math.max(...bx.map((b) => b.z1)) - z0) / C)), G = new Float32Array(nx * nz).fill(NaN);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + (i + 0.5) * C, z = z0 + (j + 0.5) * C; let g = NaN; for (const b of bx) if (b.walk && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.y1 < TOP && !(b.y1 <= g)) g = b.y1; if (g === g) for (const b of bx) if (b.solid && !b.walk && x + 16 > b.x0 && x - 16 < b.x1 && z + 16 > b.z0 && z - 16 < b.z1 && b.y1 > g + 24 && b.y0 < g + 80) { g = NaN; break; } G[j * nx + i] = g; }
    const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1]], cell = (x, z) => Math.max(0, Math.min(nx - 1, Math.floor((x - x0) / C))) + nx * Math.max(0, Math.min(nz - 1, Math.floor((z - z0) / C)));
    let tx = 1e9, tz = 0, dist = null; const near = (c) => { if (G[c] === G[c]) return c; for (let r = 1; r < 6; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const q = c + a + b * nx; if (q >= 0 && q < nx * nz && G[q] === G[q]) return q; } return c; };
    return (h, t) => { const c = near(cell(t.x, t.z)); if (Math.hypot(t.x - tx, t.z - tz) > 50) { tx = t.x; tz = t.z; dist = new Int32Array(nx * nz).fill(-1); const Q = [c]; dist[c] = 0; for (let k = 0; k < Q.length; k++) { const q = Q[k], i = q % nx, j = (q / nx) | 0; for (const [a, b] of D8) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= nx || v >= nz) continue; const m = v * nx + u; if (dist[m] >= 0 || G[m] !== G[m] || G[q] > G[m] + 76) continue; dist[m] = dist[q] + 1; Q.push(m); } } }
      const s0 = near(cell(h.x, h.z)); if (dist[s0] <= 0) return null; let q = s0; for (let k = 0; k < 5; k++) { const i = q % nx, j = (q / nx) | 0; let best = q; for (const [a, b] of D8) { const m = q + a + b * nx; if (i + a < 0 || i + a >= nx || j + b < 0 || j + b >= nz) continue; if (dist[m] >= 0 && dist[m] < dist[best] && !(G[m] > G[q] + 76)) best = m; } q = best; }
      const up = G[q] > h.y + 20; return up || Math.abs(t.y - (t.hover ?? 0) - h.y) > 30 || dist[s0] * C > 1.5 * Math.hypot(t.x - h.x, t.z - h.z) + 40 ? [x0 + ((q % nx) + 0.5) * C, z0 + (((q / nx) | 0) + 0.5) * C, up] : null; }; };
  /** one fight. st = { hp, hpMax, dr, reso } goes in and out · revive = he stands up again and goes on, else a fall ends it */
  async function fight(S, who, seed, st, revive) {
    const { W } = await world(S), R = mulb(seed * 7919 + S.id.length * 131 + S.start[0]), R2 = mulb(seed * 104729 + 17), keep = Math.random; Math.random = R;
    const M = { t: 0, lost: 0, blow: 0, deaths: 0, dr: 0, off: 0, off1: 0, noctl: 0, walk: 0, wait: 0, quiet: 0, hits: 0, coins: 0, win: false, by: {} };
    let last = -9, fell = 0, quiet = 0, nc = 0, seen = null, sim = null, dead = false, bst = null; const seenAt = new Map(), pl = makePlayer(who, R2, { only: args.only === undefined ? undefined : String(args.only), bell: !!S.bell && args.bell !== '0', call: !!S.call || (HUNTER && !!S.hero), ult: S.sera ? 0 : ULTK, ring: ULTK > 0 || args.ring !== undefined, light: !!S.chapel && !S.sera, sera: S.sera ? TUNE.callLevels[SLV - 1][0] : 0, glass: !!S.glass, bran: !!S.bran || (HUNTER && !!S.hero), path: PIECE >= 2 && (S.area || S.blocks) ? (S.way ??= path(W)) : null });
    const boss = () => sim.enemies.find((e) => e.def.boss), near = () => Math.min(9999, ...(sim.sunMarks ?? []).filter((m) => !m.off).map((m) => Math.hypot(m.x - sim.hero.x, m.z - sim.hero.z)));
    const place = () => { if (S.boss > 1) { const e = boss(), K = e.def; e.hp = Math.round(K.hp * (S.boss === 2 ? K.phaseAt : 0.25)); e.bphase = 2; e.fled = false; e.solid = true; e.alpha = 1; e.kneel = 0; e.sumCd = 0.5; e.songCd = 5; e.cd = 1.2; } };
    const wakeAll = (g) => { for (const e of sim.enemies) if (e.group === g) { sim.wake(e); } }; let gust = -1;
    const hooks = { event(n, a, b, c) {
      if (S.chapel) { if (n === 'lightCount' && a.n === 1 && !M.w1) { M.w1 = true; wakeAll('chapel_weep_1'); } else if (S.sera && n === 'lightCount' && a.n === 4) { M.c4 ??= M.t; } else if (n === 'gust' && b === 'blow' && gust < 0) gust = M.t; else if (n === 'lightClear') { M.lit = M.t; } else if (n === 'blown') M.blown = (M.blown ?? 0) + 1; }
      if (n === 'heroHurt') { const d = a / sim.hero.hpMax; M.lost += d; M.blow = Math.max(M.blow, d); M.hits++; const s = c && (c.shot ?? c.e), id = (c && c.atk && c.atk.id) || (c && c.shot ? c.shot.kind : 'pit'); M.by[id] = (M.by[id] ?? 0) + 1; if (M.t - last < 0.4) M.off++; else if (s && !(M.t - (seenAt.get(s) ?? -9) < 0.6)) M.off++; last = M.t; quiet = 0; }
      else if (n === 'guard' && d2(arguments[4])) { M.lost += arguments[4] / sim.hero.hpMax; M.by.chip = (M.by.chip ?? 0) + 1; }
      else if (n === 'hit') { quiet = 0; if (S.boss === 'captain' && a.def.boss) { const c = sim.cap, k = (sim.kit.id === 'bran' ? 'bran' : c.part === 1 ? 'I' : c.part === 2 ? 'II' : 'III') + '.' + (arguments[3].great ? 'great' : 'blow') + '.' + (c.open > 0 || c.broken ? 'open' : c.knee > 0 || (a.atk !== null && a.atk.id === 'chop' && a.phase === 'recover') ? 'stuck' : 'shut'); (M.took ??= {})[k] = (M.took[k] ?? 0) + arguments[2]; } if (fell > 0) { M.back = Math.max(M.back ?? 0, M.t - fell); fell = 0; } const inf = arguments[7]; if (inf && inf.blocked) pl.blockedHit(); }
      else if (n === 'draught') M.dr++;
      else if (n === 'bossAge') M.age = M.t; else if (n === 'bossBind') M.bindAt = -1; else if (n === 'bossUnbind') M.bindT = M.t - M.bindAt; else if (n === 'kneels') M.kneel = (M.kneel ?? 0) + 1; else if (n === 'risesAgain' && !a.home) M.up2 = (M.up2 ?? 0) + 1; else if (n === 'ally' && b === 'land') M.calls = (M.calls ?? 0) + 1; else if (n === 'ironHit' && !a.low) M.black = (M.black ?? 0) + 1; else if (n === 'glowHit') M.hot = (M.hot ?? 0) + 1; else if (n === 'tell' && a.def.boss) { (M.uses ??= {})[b.id] = (M.uses[b.id] ?? 0) + 1; if (b.charge && sim.kit.id === 'kael' && sim.callFree !== true) { M.asks = (M.asks ?? 0) + 1; if (sim.hero.reso < 1 && near() > 230) M.bare = (M.bare ?? 0) + 1; } } else if (n === 'tie') M.tie = (M.tie ?? 0) + 1; else if (n === 'bossStagger') M.stag = (M.stag ?? 0) + 1;
      else if (n === 'boss.phase') { (M.parts ??= [])[a.phase] = M.t; if (a.phase === 3) { M.cells3 = sim.hero.reso; M.sun3 = near(); if (!HUNTER) M.shield = 1; } } else if (n === 'kneel' && M.shield === 1) M.shield = 0; else if (n === 'clasp') { M.clasps = (M.clasps ?? 0) + 1; (M.how ??= {})[a.by] = (M.how[a.by] ?? 0) + 1; }
      else if (n === 'heroDie') { M.deaths++; dead = true; }
      else if (n === 'respawn') { place(); pl.reset(); fell = M.t; }
    } };
    const d2 = (v) => typeof v === 'number' && v > 0;
    sim = new Sim(W, hooks, S.sera ? { hero: 'sera' } : S.hero && !HUNTER ? { hero: S.hero } : S.bind ? { bind: true } : undefined); sim.seedDrops((seed * 31) | 0); sim.freezeSection = false; if (S.grow) sim.setGrowth(args.temper === undefined ? S.grow : { ...S.grow, temper: +args.temper }); if (PIECE >= 2) sim.setCaller('sera', SLV); if (S.bran || S.hero === 'bran') sim.setReliefs(true); if (S.bran || (HUNTER && S.hero)) { sim.setCallers(['sera', 'bran']); sim.chooser.who = sim.chooser.pick = 1; } sim.respawnAt(S.start[0], S.start[1], W.start.y); if (S.guests) for (const [id, x, z] of S.guests) sim.guests.push({ id, x, z, r: 18, on: true });
    const h0 = sim.hero; h0.hpMax = st.hpMax; h0.hp = Math.min(st.hpMax, st.hp); h0.draughts = st.dr; h0.reso = st.reso ?? 0; { const f = W.spawns[0], dx = f.x - h0.x, dz = f.z - h0.z, l = Math.hypot(dx, dz) || 1; h0.dirX = dx / l; h0.dirZ = dz / l; } place();
    const inp = PIECE >= 2 ? { jumpHeld: true } : {}, T = S.trig, tgG = S.tg ?? (S.g ? S.g[0] : S.id), first = [...W.spawns].sort((a, b) => Math.hypot(a.x - h0.x, a.z - h0.z) - Math.hypot(b.x - h0.x, b.z - h0.z));
    const lim = S.boss ? (args.revive ? 1200 : 420) : 200; let n = 0;
    while (M.t < lim) {
      const h = sim.hero; seen = view(W, h); n++; M.t += DT;
      for (const e of sim.enemies) if (!e.dead && e.active && seen(e)) seenAt.set(e, M.t); for (const s of sim.shots) if (seen(s)) seenAt.set(s, M.t);
      if (M.shield === 1 && sim.kit.id !== 'bran' && !h.dead) { sim.setHero('bran'); bst = {}; } else if (M.shield === 0 && sim.kit.id === 'bran' && !h.dead) { sim.setHero('kael'); bst = null; }   // (ROUND 5: the whole version, --cut 0: his third part is Bran's, as ev6_handover does it; the bot of play_bot.mjs holds the shield)
      if (bst !== null) branBot(sim, inp, bst, { k: who === 'beginner' ? 'beginner' : 'usual', rng: R2, told: M.deaths >= 2 }); else pl.think(sim, inp, seen);
      if (S.now && n === 20) wakeAll(S.g ? S.g[0] : S.id);
      if (S.sera && M.t > (M.c4 ?? 1e9) + 3 && !M.w2) { M.w2 = true; wakeAll('chapel_weep_2'); } if (S.chapel && !S.sera) { h.reso = 3; if (h.callCd > 4 && h.act !== 'call') h.callCd = 4; if (gust >= 0 && !M.w2 && M.t > gust + 3) { M.w2 = true; wakeAll('chapel_weep_2'); } }   // (Sera: no gauge, 4 s between two domes; the second three come 3 s after the first soft gust)
      let act = 0; for (const e of sim.enemies) if (e.active && !e.dead && e.state !== 'dead') act++; if (S.goal === 'home' && sim.enemies[0].low) { M.win = true; break; }
      if (PIECE >= 2) { M.up = Math.max(M.up ?? 0, act); let bk = 0, st = 0; for (const e of sim.enemies) if (e.active && !e.dead && e.state !== 'dead' && !e.hid) { if (Math.hypot(e.x - h.x, e.z - h.z) < 220 && (e.x - h.x) * h.dirX + (e.z - h.z) * h.dirZ < 0) bk = 1; if (e.stagger > 0) st = 1; } M.behind = (M.behind ?? 0) + bk; M.open = (M.open ?? 0) + st; }
      if (!act && !h.dead && !S.chapel) {   // nobody awake: he walks on to the next of them (and the scene's wake rules)
        const nx = first.map((q) => sim.enemies.find((e) => e.homeX === q.x && e.homeZ === q.z)).find((e) => e && !e.dead && e.state !== 'dead'); if (nx) { const w = S.way ? S.way(h, nx) : null, dx = (w ? w[0] : nx.x) - h.x, dz = (w ? w[1] : nx.z) - h.z, l = Math.hypot(dx, dz) || 1, j = n % 90 > 70 && Math.hypot(h.vx, h.vz) < 40; inp.mx = dx / l + (j ? 0.9 * ((n / 90) % 2 < 1 ? 1 : -1) : 0); inp.mz = dz / l; inp.jump = (j && n % 90 === 75) || !!(w && w[2] && h.onGround); inp.attack = false; }
        const inT = T && h.x > T[0] && h.x < T[1] && h.z > T[2] && h.z < T[3];
        for (const e of sim.enemies) if (!e.active && !e.dead && ((inT && e.group === tgG) || (n % 6 === 0 && Math.hypot(e.x - h.x, e.z - h.z) < 200))) { if (e.group != null) for (const o of sim.enemies) { if (o.group === e.group) sim.wake(o); } }
      } else if (T && h.x > T[0] && h.x < T[1] && h.z > T[2] && h.z < T[3]) for (const e of sim.enemies) if (!e.active && !e.dead && e.group === tgG) sim.wake(e);
      quiet += DT; if (act) M.quiet = Math.max(M.quiet, quiet); else quiet = 0;
      nc = h.hurtT > 0 && !h.dead ? nc + DT : 0; M.noctl = Math.max(M.noctl, nc);
      sim.update(DT, inp);
      if (M.bindAt === -1 && sim.br.held === 1 && !sim.hero.dead) { M.bindAt = M.t; sim.swapHero('sera', { x: SOUTH[0], z: SOUTH[1] }); }   // (as the scene does it)
      if (dead) { if (!revive) break; if (!sim.hero.dead) { dead = false; sim.hero.hpMax = st.hpMax; sim.hero.hp = st.hpMax; sim.hero.draughts = Math.max(0, st.dr - M.dr); } }
      if (M.deaths > 25) break;
      const b = S.boss ? boss() : null;
      if (S.boss === 1 ? b.fled : S.boss === 2 ? b.hp <= b.def.hp * 0.25 : S.chapel ? M.lit > 0 && sim.enemies.every((e) => !e.active || e.dead || e.state === 'dead') : sim.enemies.every((e) => e.dead || e.state === 'dead')) { M.win = !sim.hero.dead; if (M.win) break; }
    }
    if (PIECE >= 2) { M.behind /= n; M.open /= n; } M.ults = pl.ults ?? 0; M.rings = pl.rings ?? 0; M.walk = pl.walk / n; M.wait = pl.wait / n; const h = sim.hero; st.hp = h.hp > 0 ? h.hp : st.hpMax; st.dr = h.draughts; st.reso = h.reso; M.coins = h.coins; Math.random = keep; M.end = h.hp / h.hpMax; return M;
  }
  /** the chapter from start to end: carried health, candles, jars, silver, draughts */
  async function chapter(who, seed) {
    const C = args.buy === undefined ? SKILL[who] : { ...SKILL[who], buy: +args.buy }, R = mulb(seed * 65537 + 3), st = { hp: HP, hpMax: HP, dr: 0, reso: 0 }, K = DIFFS?.[DIFF] ?? {}, out = { deaths: 0, t: 0, dr: 0, silver: [], bought: 0, heal: 0, by: {}, at: {}, coins: 0 }; let coins = 0, haveRest = false, extra = K.draughts ?? 0;
    st.dr = extra; let area0 = 0;
    for (let i = 0; i < LIST.length; i++) {
      const S = LIST[i]; if (PIECE >= 2 && (CUT ? S.id === 'chapel_sera' || S.id === 'bride_bind' || S.id === 'chapel_door' : S.id === 'chapel_weep' || S.id === 'bride')) continue;   // (one chapel, one bride: hers, or with --cut 1 the ones where she is only called)
      if (S.breath) st.hp = Math.min(st.hpMax, st.hp + st.hpMax * (CHECK ? S.breath : 0));   // (chapter.js TEAR_HEAL; before this lane: nothing)
      if (S.fresh) st.hp = st.hpMax;   // (candle 0: the story heals him there)
      const before = i;
      if (i && LIST[i - 1].area !== S.area) area0 = i;
      const m = await fight(S, who, seed * 53 + i, st, haveRest || !!CHECK || i > 4); out.t += m.t; out.dr += m.dr; out.deaths += m.deaths; if (m.deaths) out.at[S.id] = (out.at[S.id] ?? 0) + m.deaths; coins += m.coins; out.by[S.id] = m.deaths;
      if (!m.win && !(haveRest || CHECK || i > 4)) { out.restart = (out.restart ?? 0) + 1; st.hp = st.hpMax; if (out.restart < 30) { i = area0 - 1; continue; } }
      // jars on the way
      const { kinds } = await world(S); for (const k in kinds) for (let j = 0; j < kinds[k]; j++) { if (R() > C.brk) continue; const T = DROP_TABLE[k], q = R() * 100, s = T.share; if (q < s[0]) continue; if (q < s[0] + s[1]) coins += T.coins[0] + Math.floor(R() * (T.coins[1] - T.coins[0] + 1)); else if (q < s[0] + s[1] + s[2]) { if (st.hp < st.hpMax) { st.hp = Math.min(st.hpMax, st.hp + PICK.heal); out.heal++; } else coins += PICK.spare; } }
      const g = VICTORY(); if (g && st.hp < st.hpMax) st.hp = Math.min(st.hpMax, st.hp + g);
      if (S.shop) { out.silver.push(coins); const G = SHOP.rook.goods.find((x) => x.id === 'draught'); while (coins >= G.price && st.dr < G.limit + extra && R() < C.buy) { coins -= G.price; st.dr++; out.bought++; } }
      if (S.rest) { haveRest = true; if (R() < C.restAt || st.hp < st.hpMax * 0.5) st.hp = st.hpMax; }
    }
    out.coins = coins; return out;
  }
  const CHECK = typeof Sim.prototype._checkpoint === 'function', VICTORY = () => TUNE.victoryHeal ?? 0;
  setDiff(DIFF);
  return { fight, chapter, TUNE, world };
}
if (!isMainThread) {
  const L = await lab();
  parentPort.on('message', async (j) => { if (!j) process.exit(0); const out = []; for (let s = j.s0; s < j.s1; s++) out.push(j.kind === 'fight' ? await L.fight(LIST[j.i], j.who, s, { hp: HP, hpMax: HP, dr: 0, reso: 0.5 }, !!args.revive) : await L.chapter(j.who, s)); parentPort.postMessage({ j, out }); });
} else if (process.argv[1] && process.argv[1].endsWith('balance3d.mjs')) {
  const t0 = Date.now(), jobs = [], F = args.fights ? String(args.fights).split(',') : null, res = {};
  if (MODE !== 'chapter') LIST.forEach((S, i) => { if (!F || F.includes(S.id)) for (const who of PLAYERS) for (let s = 0; s < N; s += 25) jobs.push({ kind: 'fight', i, who, s0: s + 1, s1: Math.min(N, s + 25) + 1 }); });
  if (MODE !== 'fights') for (const who of PLAYERS) for (let s = 0; s < N; s += 10) jobs.push({ kind: 'chapter', who, s0: s + 1, s1: Math.min(N, s + 10) + 1 });
  await Promise.all(Array.from({ length: JOBS }, () => new Promise((done, bad) => { const w = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2) }); const next = () => { const j = jobs.shift(); if (!j) { w.postMessage(null); done(); return; } w.postMessage(j); }; w.on('message', ({ j, out }) => { const k = j.kind === 'fight' ? LIST[j.i].id + '|' + j.who : 'chapter|' + j.who; (res[k] ??= []).push(...out); next(); }); w.on('error', bad); next(); })));
  const mean = (L, f) => L.reduce((a, x) => a + f(x), 0) / Math.max(1, L.length), pct = (L, f, p) => { const q = L.map(f).sort((a, b) => a - b); return q[Math.min(q.length - 1, Math.floor(q.length * p))] ?? 0; }, f1 = (v, w = 5, d = 0) => v.toFixed(d).padStart(w);
  console.log(`difficulty ${DIFF} · ${N} seeds · ${((Date.now() - t0) / 1000).toFixed(0)} s of measuring`);
  if (MODE !== 'chapter') {
    console.log('fight'.padEnd(31) + 'player      t   p90  lost%  blow%   win%   off  noctl walk% wait% quiet  struck by');
    LIST.forEach((S) => { for (const who of PLAYERS) { const L = res[S.id + '|' + who]; if (!L) continue; const W = L.filter((x) => x.win), Q = W.length ? W : L, by = {}; for (const x of L) for (const k in x.by) by[k] = (by[k] ?? 0) + x.by[k] / L.length;
      console.log(S.label.padEnd(31) + who.padEnd(9) + f1(mean(Q, (x) => x.t), 4) + f1(pct(Q, (x) => x.t, 0.9), 6) + f1(100 * mean(L, (x) => x.lost), 7) + f1(100 * Math.max(...L.map((x) => x.blow)), 7) + f1(100 * W.length / L.length, 7) + f1(mean(L, (x) => x.off), 6, 2) + f1(Math.max(...L.map((x) => x.noctl)), 7, 2) + f1(100 * mean(L, (x) => x.walk), 6) + f1(100 * mean(L, (x) => x.wait), 6) + f1(mean(L, (x) => x.quiet), 6, 1) + '  ' + (ULTK > 0 ? `great ${f1(mean(L, (x) => x.ults), 3, 1)} rings ${f1(mean(L, (x) => x.rings), 3, 1)} · ` : '') + (args.revive ? `falls ${f1(mean(L, (x) => x.deaths), 4, 2)} back ${f1(mean(L.filter((x) => x.back), (x) => x.back), 3, 1)}s · ` : '') + (PIECE >= 2 ? `up ${Math.max(...L.map((x) => x.up))} behind ${f1(100 * mean(L, (x) => x.behind), 2)}% stunned ${f1(100 * mean(L, (x) => x.open), 2)}% · ` : '') + Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => k + ' ' + v.toFixed(1)).join(' ') + (S.boss === 'captain' ? ` · part II ${f1(mean(L.filter((x) => x.parts?.[2]), (x) => x.parts[2]), 3)} III ${f1(mean(L.filter((x) => x.parts?.[3]), (x) => x.parts[3]), 3)} · clasp ${f1(mean(L, (x) => x.clasps ?? 0), 3, 1)} calls ${f1(mean(L, (x) => x.calls ?? 0), 3, 1)} · opened by Bran ${f1(mean(L, (x) => x.how?.bran ?? 0), 3, 1)} stone ${f1(mean(L, (x) => x.how?.wall ?? 0), 3, 1)} parry ${f1(mean(L, (x) => x.how?.hero ?? 0), 3, 1)} · part III: cells ${f1(mean(L.filter((x) => x.cells3 !== undefined), (x) => x.cells3), 3, 1)} · took of him % ${(() => { const q = {}; for (const x of W) for (const k in x.took ?? {}) q[k] = (q[k] ?? 0) + x.took[k] / W.length / 38; return Object.entries(q).sort().map(([k, v]) => k + ' ' + v.toFixed(0)).join(', '); })()} · charges of I, II ${f1(mean(L, (x) => x.asks ?? 0), 3, 1)}, bare ${f1(100 * mean(L, (x) => x.bare ?? 0) / Math.max(0.01, mean(L, (x) => x.asks ?? 0)), 2)}%` : '')); } });
  }
  if (MODE !== 'fights') for (const who of PLAYERS) { const L = res['chapter|' + who]; if (!L) continue; const at = {}; for (const x of L) for (const k in x.at) at[k] = (at[k] ?? 0) + x.at[k] / L.length;
    console.log(`CHAPTER ${who.padEnd(9)} deaths ${mean(L, (x) => x.deaths).toFixed(1)} (p10 ${pct(L, (x) => x.deaths, 0.1)}, median ${pct(L, (x) => x.deaths, 0.5)}, p90 ${pct(L, (x) => x.deaths, 0.9)}) · fighting ${(mean(L, (x) => x.t) / 60).toFixed(1)} min · draughts used ${mean(L, (x) => x.dr).toFixed(1)}, bought ${mean(L, (x) => x.bought).toFixed(1)} · silver at Rook ${[0, 1, 2].map((i) => mean(L.filter((x) => x.silver.length > i), (x) => x.silver[i]).toFixed(0)).join(' / ')}, left ${mean(L, (x) => x.coins).toFixed(0)} · heals ${mean(L, (x) => x.heal).toFixed(1)} · village begun again ${mean(L, (x) => x.restart ?? 0).toFixed(1)}\n   falls per fight: ${Object.entries(at).map(([k, v]) => k + ' ' + v.toFixed(2)).join(' · ') || 'none'}`); }
  if (args.json) fs.writeFileSync(String(args.json), JSON.stringify(res));
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  if (args.gate) {   // --gate 1 (chapter4_chain.sh): every fight measured must be won, nobody but the bride (with --revive) fells the model players, and she a beginner at most --gate-falls times on average (1.8: few seeds; the aim is 1)
    const bad = [], most = +(args['gate-falls'] ?? 1.8); let n = 0; for (const k in res) { if (k.startsWith('chapter|')) continue; n++; const [id, who] = k.split('|'), L = res[k], w = L.filter((x) => x.win).length / L.length, d = L.reduce((a, x) => a + (x.deaths ?? 0), 0) / L.length; if (w < (who === 'beginner' ? 0.8 : 1)) bad.push(`${id}/${who} won ${Math.round(w * 100)} %`); if (d > (id.startsWith('bride') ? most : 0.35)) bad.push(`${id}/${who} ${d.toFixed(2)} falls`); }
    if (!n) bad.push('no fight measured'); console.log(bad.length ? 'FAIL ' + bad.join(' · ') : `GATE OK · ${n} rows`); process.exit(bad.length ? 1 : 0);
  }
  process.exit(0);
}
