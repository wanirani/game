// Chapter 2 of the 3D edition (piece 2, 「장미 수녀원」): the 86 sequences of docs/v2/PIECE2.md 8.1, in the order of its table (the comment = the row's number).
// Shape: docs/v2/DATA_FORMAT.md 4 and 15. Written by hand; tools/v2/piece2_sheet_check.mjs compares `on`, `match`, the conditions and `once` with the row,
// tools/v2/story_check.mjs --piece 2 walks them. The words are p2_dialogs.js (copied from the sheet), the short lines TEXT.toasts / TEXT.banners (p2_tables.js).
// Rules: nothing here can finish before ev_ending_home. A deed of 1697 sets pending_change (the crossing home then shows the hundred years). gotoArea and bellCross
// come last (`save` too: then the sequence is finished in the copy). A scene at a bell begins with moveHero { cap: 0, open: 'walk' }: set on the mark behind the fade
// of a crossing or a load, walked there when he came on foot. Sera played: `if can:playAs`, the hunter's version on the other side (C6).
// Persons are named by the id the area gives them (agnes, sister_watch, sister_ward, sister_young, sera, elsebeth); one who is not there is passed over in silence.
// (moveActor agnes -> 'agnes' = back to the place the area gives her · mark_* = spawns of the area where somebody stands for a scene)
import { P2_TEXT } from './p2_tables.js';

const T = P2_TEXT.toasts, B = P2_TEXT.banners, C = P2_TEXT.chapters, A = P2_TEXT.areas;
const MARK_BELL = { face: [4104, 1436], cap: 0, open: 'walk' };       // Eshville's great bell (both nights)
const MARK_ANCHOR = { face: 'anchor_bell', cap: 0, open: 'walk' };    // the anchor bell of the mirror room (both nights)
const MARK_CHAPEL = { face: 'reliquary', cap: 0, open: 'walk' };      // the chapel's bell, beside the glass case (both nights)

export const P2_EVENTS = [
  // ═════════ 120–127 종 편지, 대장간 ═════════
  /* 1 */ { id: 'ev4_open', minute: '120-122', on: 'section.enter', match: { id: 'church' }, if: ['era:now', 'done:ev_ending_home', '!p2_open'], steps: [
    ['moveHero', 'bell', MARK_BELL],
    ['putActor', 'sera', [3900, 800]],
    ['moveActor', 'sera', [4020, 1370], { face: 'hero', wait: false }],   // (she comes up the stairs while the child reads)
    ['banner', 'area', C.ch4.title, C.ch4.sub],
    ['say', 'p2.open.1'],
    ['letter', 'bridge'],
    ['letter', 'forge'],
    ['moveActor', 'sera', [4020, 1370], { face: 'hero' }],
    ['say', 'p2.open.2'],
    ['moveActor', 'sera', [3900, 800], { wait: false, speed: 170 }],
    ['wait', 1.6],
    ['hideActor', 'sera', 'eshville_now'],
    ['setFlag', 'p2_open'],
    ['objective', 'to_forge_past'],
    ['save'],
  ] },
  /* 2 */ { id: 'ev4_open_card', minute: '120-122', on: 'card.closed', match: { id: 'r1' }, if: ['!p2_open'], steps: [
    ['run', 'ev4_open'],
  ] },
  /* 3 */ { id: 'ev4_bell_waits', minute: 'any', on: 'area.enter', if: ['done:ev_ending_home', '!p2_open'], ifAny: ['era:past', 'area:graveyard_now', 'area:ossuary_now'], steps: [
    ['toast', T.bell_waits, 'info'],
  ] },
  /* 4 */ { id: 'ev4_talk_elise', minute: 'any', on: 'talk', match: { talk: 'elise.promise' }, if: ['p2_open', '!sera_joined'], steps: [
    ['say', 'p2.talk_elise'],
  ] },
  /* 5 */ { id: 'ev4_talk_hadwin', minute: 'any', on: 'interact', match: { event: 'shop.smithy' }, if: ['era:now', 'p2_open', '!whip_left'], once: false, steps: [
    ['say', 'p2.talk_hadwin'],
  ] },
  /* 6 */ { id: 'ev4_talk_alberto', minute: 'any', on: 'talk', match: { talk: 'alberto.church' }, if: ['p2_open', '!sera_joined'], steps: [
    ['say', 'p2.talk_alberto'],
  ] },
  /* 7 */ { id: 'ev4_deep_street', minute: '122-127', on: 'section.enter', match: { id: 'church' }, if: ['era:past', 'p2_open', '!whip_left'], steps: [
    ['moveHero', 'bell', MARK_BELL],
    ['say', 'p2.deep_street'],
    ['wakeGroup', 'st_deep'],
  ] },
  /* 8 */ { id: 'ev4_order', minute: '122-127', on: 'talk', match: { talk: 'hadwin1.smithy' }, if: ['p2_open', '!whip_left'], steps: [
    ['moveHero', [2554, 204], { face: 'hadwin1', cap: 0 }],   // on the lamp's side of him: on the other side stands the smith's fire basin, and every picture of the two would look through it
    ['say', 'p2.order'],                          // (the talk makes its own cut: it was 2.1 s from his touch to the first word)
    ['camera', null],
    ['setFlag', 'whip_left'],
    ['setFlag', 'pending_change'],
    ['toast', T.order_left, 'info'],
    ['prompt', 'temper'],                        // (what he has just done will do: it used to be told when it was over)
    ['if', ['!done:ev4_hill_enter'], [['objective', 'ring_big_bell']]],
  ] },
  /* 9 */ { id: 'ev4_temper_home', minute: '122-127', on: 'section.enter', match: { id: 'church' }, if: ['era:now', 'whip_left', '!whip_tempered'], steps: [
    ['moveHero', 'bell', MARK_BELL],
    ['putActor', 'hadwin', [4090, 1390], { face: 'hero' }],
    ['wait', 2.8],   // the card of the changed night is read first: the smith stands there, the chest open
    ['camera', 'forge_chest', 5],
    ['say', 'p2.temper_home'],
    ['camera', null],
    ['setFlag', 'whip_tempered'],
    ['toast', T.tempered, 'info'],
    ['chronicle', 'smith_chest'],
    ['if', ['!done:ev4_hill_enter'], [['objective', 'to_side_gate']]],   // (VERIFY3: nothing in the village named the way: the graveyard's side gate)
    ['save'],
  ] },
  // (VERIFY3: he could walk out of this fight by the hill's open exit: it is shut until the three are down)
  /* 10 */ { id: 'ev4_side_gate', minute: '122-127', on: 'trigger', match: { event: 'side.gate' }, if: ['p2_open', '!done:ev4_hill_enter', '!done:ev4_side_clear'], steps: [
    ['wakeGroup', 'side_gate'],
    ['lockExit', 'to_rosehill', 'story:sidegate', 'graveyard_now'],
  ] },
  { id: 'ev4_side_clear', minute: '122-127', on: 'group.clear', match: { group: 'side_gate' }, steps: [
    ['unlockExit', 'to_rosehill', 'graveyard_now'],
  ] },

  // ═════════ 127–148 수녀원 언덕 ═════════
  /* 11 */ { id: 'ev4_hill_enter', minute: '127-135', on: 'area.enter', match: { area: 'rosehill_now' }, steps: [
    ['banner', 'area', A.rosehill_now.name, A.rosehill_now.sub],
    ['if', ['!done:ev4_hill_past'], [['objective', 'to_convent']]],   // (up the hill of 1697 first: the goal he has from there stays)
  ] },
  /* 12 */ { id: 'ev4_hill_ghosts', minute: '127-135', on: 'trigger', match: { event: 'hill.enter' }, steps: [
    ['say', 'p2.hill_ghosts'],
    ['wakeGroup', 'hill_ghosts'],
  ] },
  // (he may have come up the hill of 1697 first and hung the bell already: then the gap is no riddle any more and the goal he has stays)
  /* 13 */ { id: 'ev4_gorge', minute: '127-135', on: 'trigger', match: { event: 'gorge.edge' }, steps: [
    ['if', ['!bridge_bell'], [
      ['music', 'quiet'],
      ['camera', 'bridge_gap', 7],
      ['camera', null],
      ['say', 'p2.gorge'],
      ['objective', 'cross_bridge'],
    ]],
    ['save'],
  ] },
  /* 14 */ { id: 'ev4_ring_line', minute: '144-148', on: 'trigger', match: { event: 'gorge.ring' }, if: ['bridge_bell'], steps: [
    ['say', 'p2.ring_line'],
  ] },
  /* 15 */ { id: 'ev4_bridge_sign', minute: 'any', on: 'interact', match: { event: 'sign.bridge' }, once: false, steps: [
    ['say', [['sign', '끊긴 다리 — 장미 수녀원 가는 길']]],
  ] },
  /* 16 */ { id: 'ev4_hill_past', minute: '135-140', on: 'area.enter', match: { area: 'rosehill_past' }, if: ['!bridge_bell'], steps: [
    ['say', 'p2.hill_past'],
    ['give', 'road_bell'],
    ['objective', 'hang_bridge_bell'],
  ] },
  /* 17 */ { id: 'ev4_bridge_mid', minute: '135-140', on: 'trigger', match: { event: 'bridge.mid' }, if: ['era:past'], steps: [
    ['wakeGroup', 'hill_corpses'],
  ] },
  /* 18 */ { id: 'ev4_hang', minute: '135-140', on: 'interact', match: { event: 'hill.hang' }, if: ['!bridge_bell'], steps: [
    ['take', 'road_bell'],
    ['setFlag', 'bridge_bell'],
    ['setFlag', 'pending_change'],
    ['sound', 'bell.toll'],
    ['camera', 'bell_post', 4],
    ['camera', null],
    ['toast', T.reso_grown, 'info'],
    ['chronicle', 'bridge_bell'],
    ['if', ['!gate_held'], [['objective', 'hold_gate']]],   // (he may have walked past the empty post and held the gate first: then the bell was the last thing asked for)
    ['if', ['gate_held'], [['objective', 'meet_agnes']]],
    ['save'],
  ] },
  /* 19 */ { id: 'ev4_gate_press', minute: '140-144', on: 'trigger', match: { event: 'gate.press' }, if: ['era:past', 'bridge_bell'], steps: [
    ['wakeGroup', 'gate_corpses'],
  ] },
  /* 20 */ { id: 'ev4_gate_held', minute: '140-144', on: 'group.clear', match: { group: 'gate_corpses' }, steps: [
    ['setFlag', 'gate_held'],
    ['setFlag', 'met_agnes'],
    ['unlockExit', 'to_convent', 'rosehill_past'],
    ['moveHero', [650, 1880], { face: 'agnes' }],   // wherever the last of them fell: he goes up to her
    ['camera', 'agnes_gate', 7],
    ['say', 'p2.gate_held'],
    ['camera', null],
    ['chronicle', 'seven_sisters'],
    ['if', ['bridge_bell'], [['objective', 'meet_agnes']]],
    ['if', ['!bridge_bell'], [['objective', 'hang_bridge_bell']]],   // (gate first, bell after: he is still told of the bell - without it tonight's hill has no way over)
  ] },
  /* 21 */ { id: 'ev4_court_past', minute: '144-148', on: 'section.enter', match: { id: 'court' }, if: ['era:past', 'met_agnes', '!sera_convent'], steps: [
    ['say', 'p2.court_past'],
    ['objective', 'back_tonight'],
    ['save'],
  ] },
  /* 22 */ { id: 'ev4_wall_now', minute: '144-148', on: 'area.enter', match: { area: 'rosehill_now' }, if: ['gate_held', '!sera_convent'], steps: [
    ['banner', 'night', B.bridge_changed.title, B.bridge_changed.sub],
    ['wakeGroup', 'wall_bones'],
  ] },
  /* 23 */ { id: 'ev4_sera_wall', minute: '148-153', on: 'group.clear', match: { group: 'wall_bones' }, steps: [
    ['setFlag', 'sera_convent'],
    ['unlockExit', 'to_convent', 'rosehill_now'],
    ['putActor', 'sera', [240, 1860]],   // out of the fog west of the road
    ['moveActor', 'sera', [540, 1790], { face: 'hero', wait: false }],
    ['moveHero', [660, 1770], { face: 'sera' }],
    ['moveActor', 'sera', [540, 1790], { face: 'hero' }],
    ['say', 'p2.sera_wall'],
    ['objective', 'to_convent'],
    ['save'],
  ] },

  // ═════════ 148–169 앞뜰, 회랑, 거울 복도 ═════════
  /* 24 */ { id: 'ev4_court_now', minute: '148-153', on: 'area.enter', match: { area: 'convent_now' }, steps: [
    ['banner', 'area', A.convent_now.name, A.convent_now.sub],
  ] },
  /* 25 */ { id: 'ev4_hedge', minute: '148-153', on: 'trigger', match: { event: 'hedge.near' }, if: ['!thorn_court'], steps: [
    ['prompt', 'thorn'],
    ['objective', 'part_thorns'],
  ] },
  /* 26 */ { id: 'ev4_hedge_open', minute: '148-153', on: 'play.lightClear', match: { group: 'court' }, steps: [
    ['prompt', null],
    ['setFlag', 'thorn_court'],
    ['toast', T.thorn_open, 'info'],
    ['say', 'p2.hedge_open'],
    ['objective', 'through_cloister'],
  ] },
  /* 27 */ { id: 'ev4_court_well', minute: '148-153', on: 'trigger', match: { event: 'court.enter' }, if: ['era:now'], steps: [
    ['wakeGroup', 'court_well'],
  ] },
  /* 28 */ { id: 'ev4_cloister', minute: '153-158', on: 'trigger', match: { event: 'cloister.enter' }, if: ['era:now'], steps: [
    ['say', 'p2.cloister'],
    ['wakeGroup', 'cloister'],
  ] },
  /* 29 */ { id: 'ev4_cloister_clear', minute: '153-158', on: 'group.clear', match: { group: 'cloister' }, steps: [
    ['wait', 1.2],   // the last of them falls first (the talk used to open while it still stood there)
    ['say', 'p2.cloister_clear'],
    ['save'],
  ] },
  /* 30 */ { id: 'ev4_corridor_gap', minute: '158-165', on: 'trigger', match: { event: 'corridor.gap' }, if: ['era:now'], steps: [
    ['say', 'p2.corridor_gap'],
    ['prompt', 'mirror_read'],
    ['objective', 'read_mirrors'],
  ] },
  /* 31 */ { id: 'ev4_cloister_past', minute: '158-165', on: 'section.enter', match: { id: 'cloister' }, if: ['era:past', 'done:ev4_corridor_gap', '!done:ev4_grille'], steps: [
    ['say', 'p2.cloister_past'],
    ['objective', 'corridor_bell'],
  ] },
  /* 32 */ { id: 'ev4_ward_burst', minute: '158-165', on: 'trigger', match: { event: 'ward.burst' }, if: ['era:past'], steps: [
    ['say', 'p2.ward_burst'],
    ['wakeGroup', 'ward_dead'],
  ] },
  /* 33 */ { id: 'ev4_ward_clear', minute: '158-165', on: 'group.clear', match: { group: 'ward_dead' }, steps: [
    ['wait', 1.2],   // the last of them falls first (the talk used to open while it still stood there)
    ['say', 'p2.ward_clear'],
    ['save'],
  ] },
  /* 34 */ { id: 'ev4_ward_names', minute: 'any', on: 'interact', match: { event: 'sign.ward' }, if: ['era:now'], once: false, steps: [
    ['say', 'p2.ward_names'],
  ] },
  /* 35 */ { id: 'ev4_grille', minute: '158-165', on: 'trigger', match: { event: 'grille.near' }, if: ['era:past'], ifAny: ['!done:ev4_ward_burst', 'done:ev4_ward_clear'], steps: [   // (never over the fight in the sick room: he hears it when he comes by again)
    ['say', 'p2.grille'],
  ] },
  /* 36 */ { id: 'ev4_grille_look', minute: 'any', on: 'interact', match: { event: 'door.grille' }, if: ['era:past'], once: false, steps: [
    ['say', 'p2.grille_look'],
  ] },
  /* 37 */ { id: 'ev4_corridor_east', minute: '165-169', on: 'trigger', match: { event: 'corridor.east' }, if: ['era:now'], steps: [
    ['say', 'p2.corridor_east'],
    ['prompt', 'mirror_light'],
    ['if', ['!done:ev4_maids_clear'], [['objective', 'light_glass']]],
  ] },
  /* 38 */ { id: 'ev4_maid_refused', minute: '165-169', on: 'play.light', match: { kind: 'mirror', group: 'corridor' }, steps: [
    ['prompt', null],
    ['toast', T.mirror_lit, 'info'],
    ['say', 'p2.maid_refused'],
    ['wakeGroup', 'corridor_maids'],
  ] },
  // can:armour = the picture of the silver armour that passes in m4 is built (ENGINE, mirrors.js); until then the hunter says what he saw (sheet 8.2, last line)
  /* 39 */ { id: 'ev4_maids_clear', minute: '165-169', on: 'group.clear', match: { group: 'corridor_maids' }, steps: [
    ['if', ['!can:armour'], [['say', 'p2.maids_clear']]],
    ['objective', 'to_chapel'],
    ['save'],
  ] },

  // ═════════ 169–181 예배당 (두 밤) ═════════
  /* 40 */ { id: 'ev4_chapel_wind', minute: '169-172', on: 'trigger', match: { event: 'chapel.enter' }, if: ['era:now', '!lantern_left'], ifAny: ['!shutter_n', '!shutter_s'], steps: [
    ['say', 'p2.chapel_wind'],
    ['prompt', 'candle_light'],
    ['objective', 'try_candle'],
  ] },
  /* 41 */ { id: 'ev4_case_empty', minute: 'any', on: 'interact', match: { event: 'chapel.case' }, if: ['era:now', '!lantern_left'], once: false, steps: [
    ['say', 'p2.case_empty'],
  ] },
  /* 42 */ { id: 'ev4_blown', minute: '169-172', on: 'play.blown', if: ['!lantern_found'], ifAny: ['!shutter_n', '!shutter_s'], steps: [
    ['toast', T.wind, 'warn'],
    ['say', 'p2.blown.1'],
    ['camera', 'mirror_bars', 2.6],
    ['say', 'p2.blown.2'],
    ['camera', null],
    ['letter', 'shutters'],
    ['objective', 'close_shutters'],
  ] },
  /* 43 */ { id: 'ev4_chapel_bats', minute: '172-176', on: 'section.enter', match: { id: 'chapel' }, if: ['era:past', 'done:ev4_chapel_wind'], ifAny: ['!shutter_n', '!shutter_s'], steps: [
    ['moveHero', 'chapel', MARK_CHAPEL],
    ['putActor', 'agnes', 'mark_altar', { face: 'hero' }],   // (she calls out from the altar, not from the court)
    ['if', ['!shutter_n'], [['wakeGroup', 'chapel_bats_n']]],   // (they are in the air when she calls)
    ['if', ['!shutter_s'], [['wakeGroup', 'chapel_bats_s']]],
    ['wait', 0.9],
    ['say', 'p2.chapel_bats'],
    ['objective', 'close_shutters'],
  ] },
  /* 44 */ { id: 'ev4_shutter_n', minute: '172-176', on: 'interact', match: { event: 'chapel.shutter', id: 'shutter_n' }, if: ['era:past', '!shutter_n'], steps: [
    ['setFlag', 'shutter_n'],
    ['setFlag', 'pending_change'],
    ['toast', T.shutter_closed, 'info'],
    ['if', ['shutter_s'], [['run', 'ev4_shutters_done']]],
  ] },
  /* 45 */ { id: 'ev4_shutter_s', minute: '172-176', on: 'interact', match: { event: 'chapel.shutter', id: 'shutter_s' }, if: ['era:past', '!shutter_s'], steps: [
    ['setFlag', 'shutter_s'],
    ['setFlag', 'pending_change'],
    ['toast', T.shutter_closed, 'info'],
    ['if', ['shutter_n'], [['run', 'ev4_shutters_done']]],
  ] },
  /* 46 */ { id: 'ev4_shutters_done', minute: '172-176', steps: [
    ['say', 'p2.shutters_done'],
    ['moveActor', 'agnes', 'mark_altar', { face: 'hero', wait: false }],
    ['objective', 'leave_lantern'],
  ] },
  /* 47 */ { id: 'ev4_case_past', minute: '176-181', on: 'interact', match: { event: 'chapel.case' }, if: ['era:past', 'done:ev4_shutters_done', '!lantern_left'], steps: [
    ['putActor', 'agnes', 'mark_altar', { face: 'hero' }],
    ['say', 'p2.case_past.1'],
    ['setFlag', 'lantern_left'],
    ['setFlag', 'pending_change'],
    ['camera', 'glass_case', 8],
    ['say', 'p2.case_past.2'],
    ['camera', null],
    ['toast', T.lantern_in, 'info'],
    ['moveActor', 'agnes', 'agnes', { wait: false }],
    ['objective', 'past_table'],
    ['save'],
  ] },
  /* 48 */ { id: 'ev4_table_past', minute: '176-181', on: 'trigger', match: { event: 'table.past' }, if: ['era:past', 'lantern_left'], steps: [
    ['putActor', 'agnes', 'mark_table', { face: 'hero' }],
    ['camera', 'supper', 8],
    ['say', 'p2.table_past'],
    ['camera', null],
    ['moveActor', 'agnes', 'agnes', { wait: false }],
    ['objective', 'prop_shutters'],
  ] },
  /* 49 */ { id: 'ev4_prop', minute: '176-181', on: 'interact', match: { event: 'mirror.prop' }, if: ['era:past', 'done:ev4_table_past', '!prop_stone', '!prop_wood'], steps: [
    ['putActor', 'agnes', 'mark_mirror', { face: 'hero' }],
    ['say', 'p2.prop.1'],
    ['setFlag', 'pending_change'],
    ['say', 'p2.prop.2'],
    ['wakeGroup', 'mirror_maid_past'],
  ] },
  /* 50 */ { id: 'ev4_maid_past_clear', minute: '176-181', on: 'group.clear', match: { group: 'mirror_maid_past' }, steps: [
    ['wait', 1.2],
    ['putActor', 'agnes', 'mark_mirror', { face: 'hero' }],
    ['say', 'p2.maid_past_clear'],
    ['objective', 'to_chapel_bell'],
    ['save'],
  ] },
  /* 51 */ { id: 'ev4_chapel_changed', minute: '176-181', on: 'section.enter', match: { id: 'chapel' }, if: ['era:now', 'shutter_n', 'shutter_s', 'lantern_left', '!lantern_found'], steps: [
    ['moveHero', 'chapel', MARK_CHAPEL],
    ['camera', 'flame_waited', 7],
    ['camera', null],
    ['banner', 'night', B.chapel_changed.title, B.chapel_changed.sub],
    ['say', 'p2.chapel_changed'],
    ['objective', 'open_case'],
  ] },

  // ═════════ 180–193 일곱 촛불, 멈춘 식탁 ═════════
  /* 52 */ { id: 'ev4_case_now', minute: '180-189', on: 'interact', match: { event: 'chapel.case' }, if: ['era:now', 'lantern_left', '!lantern_found'], steps: [
    ['say', 'p2.case_now.1'],
    ['give', 'agnes_lantern'],
    ['give', 'prayer_first'],
    ['setFlag', 'lantern_found'],
    ['chronicle', 'for_the_next'],
    ['say', 'p2.case_now.2'],
    ['if', ['can:playAs'], [
      ['playAs', 'sera'],
      ['banner', 'section', B.play_sera.title, B.play_sera.sub],
      ['prompt', 'sera_light'],
      ['objective', 'sera_candles'],
    ], [
      ['objective', 'kael_candles'],
    ]],
    ['save'],
  ] },
  /* 53 */ { id: 'ev4_candles_1', minute: '180-189', on: 'play.lightCount', match: { group: 'chapel', n: 1 }, if: ['lantern_found'], steps: [
    ['wakeGroup', 'chapel_weep_1'],
    ['if', ['can:playAs'], [
      ['wait', 1.5],
      ['prompt', 'sera_staff'],
    ]],
  ] },
  /* 54 */ { id: 'ev4_candles_4', minute: '180-189', on: 'play.lightCount', match: { group: 'chapel', n: 4 }, if: ['lantern_found'], steps: [
    ['wait', 3],
    ['wakeGroup', 'chapel_weep_2'],
  ] },
  /* 55 */ { id: 'ev4_candles_lit', minute: '180-189', on: 'play.lightClear', match: { group: 'chapel' }, if: ['lantern_found'], steps: [
    ['prompt', null],
    ['setFlag', 'candles_lit'],
    ['setFlag', 'sera_walked'],
    ['camera', 'rose_wakes', 6],
    ['camera', null],
    ['candle', 0],   // the rose window burns again and every candle of theirs with it (AUDIT's walk: she ended the seven with 47 of 167, he beat the armour at the iron door with 3 left)
    ['toast', T.candles, 'info'],
    ['chronicle', 'seven_candles'],
    ['say', 'p2.candles_lit'],
    ['if', ['can:playAs'], [
      ['playAs', 'kael'],
      ['banner', 'section', B.play_kael.title, B.play_kael.sub],
      ['wakeGroup', 'chapel_door'],
    ]],
    ['objective', 'to_door'],   // (AUDIT: also while the four at the door stand - the goal went on saying that Sera has to light the candles)
    ['save'],
  ] },
  /* 56 */ { id: 'ev4_chapel_door_clear', minute: '180-189', on: 'group.clear', match: { group: 'chapel_door' }, steps: [
    ['objective', 'to_door'],
  ] },
  /* 57 */ { id: 'ev4_stilled_enter', minute: '189-193', on: 'trigger', match: { event: 'stilled.enter' }, if: ['era:now', '!stilled_freed'], steps: [
    ['moveHero', [7830, 1120], { face: [8300, 1120], cap: 0 }],   // under the cut: at the door's edge, where the box fires, the post stood before Sera for all her lines (VERIFY5)
    ['camera', 'stilled_table', 7],
    ['camera', null],
    ['banner', 'section', B.stilled.title, B.stilled.sub],
    ['say', 'p2.stilled_enter'],
    ['prompt', 'stilled'],
    ['objective', 'wake_stilled'],
  ] },
  /* 58 */ { id: 'ev4_stilled_hit', minute: '189-193', on: 'play.stilledHit', steps: [
    ['toast', T.stilled_hit, 'info'],
  ] },
  /* 59 */ { id: 'ev4_stilled_free', minute: '189-193', on: 'play.stilledClear', match: { group: 'hall' }, steps: [
    ['prompt', null],
    ['setFlag', 'stilled_freed'],
    ['toast', T.stilled_free, 'info'],
    ['say', 'p2.stilled_free'],
    ['chronicle', 'first_stilled'],
    ['objective', 'to_door'],
    ['save'],
  ] },
  /* 60 */ { id: 'ev4_door_guard', minute: '189-193', on: 'trigger', match: { event: 'door.guard' }, if: ['era:now'], steps: [
    ['wakeGroup', 'door_guard'],
  ] },
  /* 61 */ { id: 'ev4_door_rest', minute: '189-193', on: 'group.clear', match: { group: 'door_guard' }, steps: [
    ['wait', 1.2],   // the last of them falls first (the talk used to open while it still stood there)
    ['say', 'p2.door_rest'],
    ['objective', 'face_bride'],
    ['save'],
  ] },
  /* 62 */ { id: 'ev4_door_wood', minute: 'any', on: 'interact', match: { event: 'door.mirror' }, if: ['!prop_stone'], once: false, steps: [
    ['toast', T.door_shut, 'warn'],
    ['if', ['prop_wood'], [
      ['say', 'p2.door_wood'],
      ['objective', 'prop_again'],
    ], [
      ['objective', 'prop_shutters'],
    ]],
  ] },
  /* 63 */ { id: 'ev4_prop_again', minute: 'any', on: 'interact', match: { event: 'mirror.prop' }, if: ['era:past', 'prop_wood', '!prop_stone'], steps: [
    ['putActor', 'agnes', 'mark_mirror', { face: 'hero' }],
    ['say', 'p2.prop_again'],
    ['clearFlag', 'prop_wood'],
    ['setFlag', 'prop_stone'],
    ['setFlag', 'pending_change'],
    ['toast', T.propped_stone, 'info'],
    ['if', ['done:ev4_door_rest'], [['objective', 'face_bride']], [['objective', 'to_chapel_bell']]],
  ] },

  // ═════════ 193–205 시들지 않는 신부 ═════════
  /* 64 */ { id: 'ev4_bride_intro', minute: '193-205', on: 'trigger', match: { event: 'bride.enter' }, if: ['prop_stone', '!elsebeth_sent'], steps: [
    ['music', 'boss_bride'],
    ['camera', 'bride_mirror', 8],
    ['say', 'p2.bride_intro'],
    ['camera', null],
    ['objective', 'light_mirrors'],
  ] },
  /* 65 */ { id: 'ev4_bride_refusal', minute: '193-205', on: 'play.bossClamp', match: { id: 'elsebeth' }, steps: [
    ['prompt', 'bride_glass'],                   // (a lesson in the middle until a mirror is lit: as a riddle at the edge of the screen nobody read it)
  ] },
  /* 66 */ { id: 'ev4_bride_tie', minute: '193-205', on: 'play.tie', match: { id: 'elsebeth' }, steps: [
    ['prompt', 'bride_tie'],                     // (the scene writes over the two whips at every tie: index.js)
  ] },
  /* 67 */ { id: 'ev4_bride_count_1', minute: '193-205', on: 'play.lightCount', match: { group: 'bride', n: 1 }, steps: [
    ['toast', T.count_1, 'info'],
  ] },
  /* 68 */ { id: 'ev4_bride_count_2', minute: '193-205', on: 'play.lightCount', match: { group: 'bride', n: 2 }, steps: [
    ['toast', T.count_2, 'info'],
  ] },
  /* 69 */ { id: 'ev4_bride_count_3', minute: '193-205', on: 'play.lightCount', match: { group: 'bride', n: 3 }, steps: [
    ['toast', T.count_3, 'info'],
  ] },
  /* 70 */ { id: 'ev4_bride_face', minute: '193-205', on: 'play.lightClear', match: { group: 'bride' }, steps: [
    ['setFlag', 'mirrors_lit'],
    ['camera', 'bride_ages', 4],
    ['toast', T.bride_aged, 'info'],
    ['say', 'p2.bride_face'],
    ['camera', null],
    ['chronicle', 'mirror_shutters'],
    ['objective', 'face_bride'],
  ] },
  // (the rules bind him only when the scene can swap the hunter: without can:playAs the event never comes, and if it came the fight would go on as it was)
  /* 71 */ { id: 'ev4_bride_bind', minute: '193-205', on: 'play.bossBind', match: { id: 'elsebeth' }, steps: [
    ['if', ['can:playAs'], [
      ['say', 'p2.bride_bind'],
      ['playAs', 'sera'],
      ['banner', 'section', B.play_sera_boss.title, B.play_sera_boss.sub],
      ['objective', 'sera_last'],
      ['prompt', 'bride_bind'],
    ]],
  ] },
  /* 72 */ { id: 'ev4_bride_unbind', minute: '193-205', on: 'play.bossUnbind', match: { id: 'elsebeth' }, steps: [
    ['if', ['can:playAs'], [['playAs', 'kael']]],
    ['objective', 'face_bride'],
  ] },
  /* 73 */ { id: 'ev4_bride_kneel', minute: '193-205', on: 'boss.phase', match: { boss: 'elsebeth', phase: 'kneel' }, once: false, steps: [
    ['setFlag', 'elsebeth_knelt'],
    ['objective', 'send_bride'],
    ['prompt', 'bride_knell'],                   // (every time: left alone she rises after twelve seconds)
  ] },
  /* 74 */ { id: 'ev4_bride_sent', minute: '193-205', on: 'boss.phase', match: { boss: 'elsebeth', phase: 'sent' }, steps: [
    ['prompt', null],
    ['setFlag', 'elsebeth_sent'],
    ['music', 'quiet'],
    ['showActor', 'camilla', 'convent_now'],
    ['camera', 'camilla_window', 8],              // the bell of light over her, the high window: her sister stands there
    ['say', 'p2.bride_sent.1'],                   // (she stays until her last word is said: stagecam.js hold)
    ['camera', 'bride_goes', 4],                  // and she goes; the window is empty
    ['hideActor', 'camilla', 'convent_now'],
    ['say', 'p2.bride_sent.2'],
    ['camera', null],
    ['chronicle', 'unfading_rose'],
    ['objective', 'to_anchor_past'],
    ['save'],
  ] },
  /* 75 */ { id: 'ev4_retry_bride', minute: 'any', on: 'hero.respawn', if: ['done:ev4_bride_intro', '!elsebeth_sent'], once: false, steps: [
    ['say', 'p2.retry_bride'],
  ] },

  // ═════════ 205–210 닻종, 여관의 밤 ═════════
  /* 76 */ { id: 'ev4_anchor_cross', minute: '205-208', on: 'interact', match: { event: 'anchor.ring' }, if: ['era:now', 'elsebeth_sent', '!anchor_past'], steps: [
    ['toast', T.anchor_mute, 'info'],
    ['say', 'p2.anchor_cross'],
    ['bellCross', null],
  ] },
  /* 77 */ { id: 'ev4_anchor_past', minute: '205-208', on: 'section.enter', match: { id: 'boss' }, if: ['era:past', 'elsebeth_sent', '!anchor_past'], steps: [
    ['moveHero', 'anchor', MARK_ANCHOR],
    ['putActor', 'agnes', 'mark_anchor', { face: 'hero' }],
    ['say', 'p2.anchor_past.1'],
    ['sound', 'anchor.warm'],                     // (the bell that covers his words: heard, not told)
    ['camera', 'anchor_two', 8],
    ['say', 'p2.anchor_past.2'],
    ['camera', 'seven_go', 5],                // (the seven go out with six lamps; the house is empty)
    ['setFlag', 'anchor_past'],
    ['setFlag', 'pending_change'],
    ['camera', null],
    ['objective', 'ring_anchor_now'],
  ] },
  /* 78 */ { id: 'ev4_anchor_back', minute: '205-208', on: 'interact', match: { event: 'anchor.ring' }, if: ['era:past', 'anchor_past', '!anchor_now'], steps: [
    ['setFlag', 'anchor_rung'],
    ['clearFlag', 'pending_change'],
    ['camera', 'years', 3],
    ['bellCross', { years: true }],
  ] },
  /* 79 */ { id: 'ev4_anchor_late', minute: 'any', on: 'interact', match: { event: 'anchor.ring' }, if: ['era:now', 'anchor_past', '!anchor_rung', '!anchor_now'], steps: [
    ['setFlag', 'anchor_rung'],
    ['run', 'ev4_anchor_home'],
  ] },
  /* 80 */ { id: 'ev4_anchor_home', minute: '205-208', on: 'section.enter', match: { id: 'boss' }, if: ['era:now', 'anchor_rung', '!anchor_now'], steps: [
    ['camera', null],
    ['moveHero', 'anchor', MARK_ANCHOR],
    ['putActor', 'sera', 'mark_anchor', { face: 'hero' }],
    ['say', 'p2.anchor_home.1'],
    ['setFlag', 'anchor_now'],
    ['setFlag', 'sera_joined'],
    ['clearFlag', 'pending_change'],
    ['sound', 'anchor.answer'],
    ['camera', 'anchor_answer', 4],
    ['say', 'p2.anchor_home.2'],
    ['fx', 'bell.widen'],
    ['camera', 'anchor_widen', 8],
    ['ring', 2],
    ['caller', 'sera'],
    ['callLevel', 2],
    ['banner', 'night', B.anchor.title, B.anchor.sub],
    ['moon', 2],
    ['candle', 1],
    ['camera', null],
    ['say', 'p2.anchor_home.3'],
    ['toast', T.joined, 'info'],
    ['toast', T.ring3, 'info'],
    ['chronicle', 'mirror_anchor'],
    ['gotoArea', 'eshville_now', 'inn'],
  ] },
  /* 81 */ { id: 'ev4_home', minute: '208-210', on: 'area.enter', match: { area: 'eshville_now' }, if: ['sera_joined', '!inn_night_1'], steps: [
    ['say', 'p2.home'],
    ['objective', 'to_inn'],
    ['save'],
  ] },
  /* 82 */ { id: 'ev4_inn_door', minute: '208-210', on: 'area.enter', match: { area: 'inn_now' }, if: ['sera_joined', '!inn_night_1'], steps: [
    ['objective', 'sit_table'],
  ] },
  /* 83 */ { id: 'ev4_inn_night_1', minute: '208-210', on: 'interact', match: { event: 'inn.table' }, if: ['sera_joined', '!inn_night_1'], steps: [
    ['camera', 'inn_supper', 6],
    ['say', 'p2.inn.night1'],
    ['camera', null],
    ['callLevel', 3],
    ['setFlag', 'inn_night_1'],
    ['toast', T.lantern_grown, 'info'],
    ['objective', 'r2_end'],
    ['wait', 2.6],                                // (one thing after the other: the lantern has grown, then the closing banner, then the card)
    ['prompt', 'inn_night'],                      // (it waits under the card until he stays)
    ['banner', 'clear', C.end2.title, C.end2.sub],
    ['end', 'r2'],
    ['save'],
  ] },
  /* 84 */ { id: 'ev4_inn_again', minute: 'any', on: 'interact', match: { event: 'inn.table' }, if: ['inn_night_1'], once: false, steps: [
    ['say', 'p2.inn.again'],
  ] },
  /* 85 */ { id: 'ev4_no_bell', minute: 'any', on: 'play.noBell', steps: [
    ['toast', T.no_bell, 'info'],
  ] },
  /* 86 */ { id: 'ev4_talk_edmund', minute: 'any', on: 'talk', match: { talk: 'edmund.tavern' }, if: ['p2_open', '!anchor_past'], steps: [
    ['say', 'p2.talk_edmund'],
  ] },
];
