// Chapter 5 of the 3D edition (piece 4, 「새벽의 서약」): the 95 sequences of docs/v2/PIECE4.md 8.1, in the order of its table (the comment = the row's number).
// Shape: docs/v2/DATA_FORMAT.md 4, 15 and 16. Written BY HAND; tools/v2/piece2_sheet_check.mjs --piece 4 compares `on`, `match`, the conditions, `once` and the flags with the row,
// tools/v2/story_check.mjs --piece 4 walks them (story_walk4.mjs) and searches every state for a way on. The words are p4_dialogs.js (copied from the sheet), the short lines TEXT.toasts / TEXT.banners (p4_tables.js).
// Rules: nothing here can start before the inn's first night (inn_night_1) or p4_open. A deed of 1697 sets pending_change (the crossing home then shows the hundred years). gotoArea and bellCross
// come last (`save` too: then the sequence is finished in the copy). The scene at the anchor bell begins with moveHero { cap: 0, open: 'walk' }: set on the mark behind the fade of a crossing or a load.
// Bran played: `if can:playAs.bran`, the hunter's version on the other side (sheet 12): both stand here side by side, for good.
// Persons are named by the id the area gives them (alberto, greta, carter, osvin, hadwin1, bran, sera); one who is not there is passed over in silence.
// hold / heldBy / reliefTell (DATA_FORMAT 16): a game that does not know them goes on at once.
import { P2_TEXT } from './p2_tables.js';
import { P4_TEXT } from './p4_tables.js';

const O = P2_TEXT.toasts, T = P4_TEXT.toasts, B = P4_TEXT.banners, C = P4_TEXT.chapters, A = P4_TEXT.areas;
const MARK_ANCHOR = { face: 'anchor_forge', cap: 0, open: 'walk' };   // the anchor bell of the great forge (both nights)

export const P4_EVENTS = [
  // ═════════ 210–213 모루 소리, 불씨통 ═════════
  /* 1 */ { id: 'ev6_open', minute: '210-213', on: 'area.enter', match: { area: 'eshville_now' }, if: ['inn_night_1', '!p4_open'], steps: [
    ['moveHero', 'inn', { face: [1890, 236], cap: 0, open: 'walk' }],
    ['putActor', 'alberto', [1890, 236], { face: 'hero' }],
    ['banner', 'area', C.ch5.title, C.ch5.sub],
    ['wait', 3.4],                                // (before a word: the far strokes, seven and a rest; the world's own sound counts them)
    ['say', 'p4.open'],
    ['chronicle', 'chained_smith'],
    ['setFlag', 'p4_open'],
    ['moveActor', 'alberto', [2280, 232], { wait: false, speed: 150 }],
    ['wait', 1.4],
    ['putActor', 'alberto', 'alberto'],           // (back at his church)
    ['objective', 'see_hadwin'],
    ['save'],
  ] },
  /* 2 */ { id: 'ev6_open_card', minute: '210-213', on: 'card.closed', match: { id: 'r2' }, if: ['!p4_open'], steps: [
    ['objective', 'leave_inn'],
  ] },
  /* 3 */ { id: 'ev6_waits', minute: 'any', on: 'area.enter', if: ['inn_night_1', '!p4_open', '!area:eshville_now'], once: false, steps: [
    ['if', ['!p4_open'], [
      ['toast', T.anvil_far, 'info'],
      ['if', ['area:inn_now'], [['objective', 'leave_inn']], [['objective', 'see_hadwin']]],
    ]],   // (asked again when it runs: it may have waited behind ev6_open)
  ] },
  /* 4 */ { id: 'ev6_pot', minute: '210-213', on: 'interact', match: { event: 'shop.smithy' }, if: ['era:now', 'p4_open', '!p4_pot_given'], steps: [
    ['say', 'p4.pot'],
    ['give', 'ember_pot'],
    ['setFlag', 'p4_pot_given'],
    ['objective', 'to_west'],
    ['save'],
  ] },
  /* 5 */ { id: 'ev6_pot_talk', minute: 'any', on: 'talk', match: { talk: 'hadwin.smithy.now' }, if: ['p4_open', '!p4_pot_given'], steps: [
    ['run', 'ev6_pot'],
  ] },
  /* 6 */ { id: 'ev6_smithy_wait', minute: 'any', on: 'interact', match: { event: 'shop.smithy' }, if: ['era:now', 'p4_pot_given', '!p4_bran_joined'], once: false, steps: [
    ['say', 'p4.smithy_wait'],
  ] },
  /* 7 */ { id: 'ev6_talk_elise', minute: 'any', on: 'talk', match: { talk: 'elise.promise' }, if: ['p4_open', '!p4_bran_joined'], steps: [
    ['say', 'p4.talk_elise'],
    ['letter', 'ditch'],
  ] },
  /* 8 */ { id: 'ev6_talk_alberto', minute: 'any', on: 'talk', match: { talk: 'alberto.church' }, if: ['p4_open', '!p4_bran_joined'], steps: [
    ['say', 'p4.talk_alberto'],
  ] },
  /* 9 */ { id: 'ev6_son_order', minute: 'any', on: 'talk', match: { talk: 'smith_son.smithy' }, if: ['p4_open', '!whip_left'], steps: [
    ['say', 'p4.son_order'],
    ['setFlag', 'whip_left'],
    ['setFlag', 'pending_change'],
    ['toast', O.order_left, 'info'],
  ] },

  // ═════════ 213–222 서쪽 들길, 불탄 목장, 요새 마당 ═════════
  /* 10 */ { id: 'ev6_road', minute: '213-218', on: 'area.enter', match: { area: 'west_now' }, if: ['!done:ev6_road'], steps: [
    ['banner', 'area', A.west_now.name, A.west_now.sub],
    ['say', 'p4.road'],
    ['prompt', 'fog_part'],
    ['objective', 'to_ranch'],
  ] },
  /* 11 */ { id: 'ev6_fog', minute: '213-218', on: 'play.light', match: { kind: 'fog', group: 'road' }, steps: [
    ['prompt', null],
    ['say', 'p4.fog'],
    ['wakeGroup', 'road_bones'],
  ] },
  /* 12 */ { id: 'ev6_road_ghosts', minute: '213-218', on: 'trigger', match: { event: 'road.ghosts' }, steps: [
    ['wakeGroup', 'road_ghosts'],
  ] },
  /* 13 */ { id: 'ev6_greta', minute: '218-222', on: 'section.enter', match: { id: 'ranch' }, if: ['era:now'], steps: [
    ['sound', 'iron_groan'],
    ['say', 'p4.greta'],
    ['objective', 'to_fort'],
    ['save'],
  ] },
  /* 14 */ { id: 'ev6_chain_first', minute: '218-222', on: 'trigger', match: { event: 'ranch.chain' }, steps: [
    ['sound', 'hook_throw'],                      // (the whistle comes before the man)
    ['prompt', 'chain_hook'],
    ['wakeGroup', 'ranch_chain'],
  ] },
  /* 15 */ { id: 'ev6_chain_clear', minute: '218-222', on: 'group.clear', match: { group: 'ranch_chain' }, steps: [
    ['prompt', null],
    ['say', 'p4.chain_clear'],
  ] },
  /* 16 */ { id: 'ev6_ditch', minute: '218-222', on: 'trigger', match: { event: 'yard.ditch' }, if: ['era:now', '!p4_slab_over'], steps: [
    ['camera', 'ditch_gap', 5],
    ['say', 'p4.ditch'],
    ['camera', null],
    ['objective', 'yard_to_past'],
    ['save'],
  ] },

  // ═════════ 222–231 다릿돌 ═════════
  /* 17 */ { id: 'ev6_osvin', minute: '222-228', on: 'section.enter', match: { id: 'yard' }, if: ['era:past', '!p4_slab_over'], steps: [
    ['say', 'p4.osvin'],
    ['if', ['done:ev6_cart_clear'], [['objective', 'back_to_osvin']], [['objective', 'save_cart']]],   // (who took the ranch bell first has already met the dead)
  ] },
  /* 18 */ { id: 'ev6_cart', minute: '222-228', on: 'trigger', match: { event: 'cart.near' }, if: ['era:past', '!done:ev6_cart_clear', '!p4_slab_over'], steps: [
    ['say', 'p4.cart'],
    ['wakeGroup', 'cart_corpses'],
  ] },
  /* 19 */ { id: 'ev6_cart_clear', minute: '222-228', on: 'group.clear', match: { group: 'cart_corpses' }, steps: [
    ['say', 'p4.cart_clear'],
    ['objective', 'back_to_osvin'],
  ] },
  /* 20 */ { id: 'ev6_slab_ready', minute: '222-228', on: 'trigger', match: { event: 'slab.near' }, if: ['done:ev6_cart_clear', '!p4_slab_over'], steps: [
    ['say', 'p4.slab_ready'],
    ['prompt', 'lean'],
    ['objective', 'lean_slab'],
  ] },
  /* 21 */ { id: 'ev6_slab', minute: '222-228', on: 'play.lean', match: { id: 'slab' }, steps: [
    ['prompt', null],
    ['showActor', 'osvin', 'west_past'],          // (the flag of the next line sends him away: he stays until the scene is over)
    ['setFlag', 'p4_slab_over'],
    ['setFlag', 'pending_change'],
    ['toast', T.slab_home, 'info'],
    ['say', 'p4.slab'],
    ['chronicle', 'ditch_stone'],
    ['objective', 'yard_back'],
    ['save'],
  ] },
  /* 22 */ { id: 'ev6_yard_now', minute: '228-231', on: 'section.enter', match: { id: 'yard' }, if: ['era:now', 'p4_slab_over'], steps: [
    ['hideActor', 'osvin', 'west_past'],
    ['banner', 'night', B.slab_changed.title, B.slab_changed.sub],
    ['sound', 'hook_throw'],
    ['objective', 'to_forge'],
    ['wakeGroup', 'yard_smiths'],
  ] },
  /* 23 */ { id: 'ev6_yard_clear', minute: '228-231', on: 'group.clear', match: { group: 'yard_smiths' }, steps: [
    ['wait', 0.6],                                // (the ash settles: the wall beside the stair lights up)
    ['save'],
  ] },
  /* 24 */ { id: 'ev6_wall_letter', minute: '228-231', on: 'interact', match: { event: 'sign.wall' }, steps: [
    ['say', 'p4.wall_letter'],
    ['chronicle', 'last_watch'],
  ] },

  // ═════════ 231–239 당번방, 위층, 샛문 ═════════
  /* 25 */ { id: 'ev6_forge_enter', minute: '231-235', on: 'area.enter', match: { area: 'forge_now' }, if: ['!done:ev6_forge_enter'], steps: [
    ['banner', 'area', A.forge_now.name, A.forge_now.sub],
    ['objective', 'find_groan'],                  // (he is down there now)
  ] },
  /* 26 */ { id: 'ev6_rolf', minute: '231-235', on: 'trigger', match: { event: 'post.rolf' }, if: ['!p4_seat_stone'], steps: [
    ['say', 'p4.rolf'],
    ['prompt', 'iron_glow'],
    ['wakeGroup', 'post_rolf'],
  ] },
  /* 27 */ { id: 'ev6_rolf_up', minute: '231-235', on: 'play.backToPost', match: { id: 'rolf' }, steps: [
    ['prompt', null],
    ['say', 'p4.rolf_up'],
  ] },
  /* 28 */ { id: 'ev6_roster', minute: '231-235', on: 'interact', match: { event: 'sign.roster' }, steps: [
    ['say', 'p4.roster'],
    ['chronicle', 'dawn_order'],
  ] },
  /* 29 */ { id: 'ev6_roster_again', minute: 'any', on: 'interact', match: { event: 'sign.roster' }, if: ['done:ev6_roster'], once: false, steps: [
    ['say', 'p4.roster_again'],
  ] },
  /* 30 */ { id: 'ev6_still_near', minute: '231-235', on: 'trigger', match: { event: 'fire.still' }, if: ['!p4_hall_thaw'], steps: [
    ['say', 'p4.still_near'],
    ['letter', 'still'],
    ['prompt', 'still_fire'],
  ] },
  /* 31 */ { id: 'ev6_thaw', minute: '231-235', on: 'play.thaw', match: { id: 'r1' }, steps: [
    ['prompt', null],
    ['setFlag', 'p4_hall_thaw'],
    ['toast', T.thawed, 'info'],
    ['objective', 'find_groan'],
  ] },
  /* 32 */ { id: 'ev6_hub', minute: '235-239', on: 'section.enter', match: { id: 'hub' }, if: ['era:now', '!done:ev6_hub'], steps: [
    ['camera', 'captain_anvil', 7],
    ['say', 'p4.hub'],
    ['camera', null],
    ['save'],
  ] },
  /* 33 */ { id: 'ev6_gate', minute: '235-239', on: 'section.enter', match: { id: 'sidegate' }, if: ['era:now', '!p4_seat_stone', '!done:ev6_gate'], steps: [
    ['camera', 'gate_held_up', 6],
    ['say', 'p4.gate'],
    ['camera', null],
    ['objective', 'guard_bran'],
    ['wakeGroup', 'gate_rush'],
  ] },
  /* 34 */ { id: 'ev6_gate_clear', minute: '235-239', on: 'group.clear', match: { group: 'gate_rush' }, steps: [
    ['say', 'p4.gate_clear'],
    ['objective', 'gate_to_past'],
    ['save'],
  ] },

  // ═════════ 239–247 받침돌, 조임쇠 ═════════
  /* 35 */ { id: 'ev6_side_past', minute: '239-247', on: 'section.enter', match: { id: 'sidegate' }, if: ['era:past', 'done:ev6_gate_clear', '!p4_seat_stone'], steps: [
    ['say', 'p4.side_past'],
    ['wakeGroup', 'side_dead'],
  ] },
  /* 36 */ { id: 'ev6_side_clear', minute: '239-247', on: 'group.clear', match: { group: 'side_dead' }, steps: [
    ['objective', 'lean_seat'],
  ] },
  /* 37 */ { id: 'ev6_seat', minute: '239-247', on: 'play.lean', match: { id: 'seat' }, steps: [
    ['showActor', 'osvin', 'forge_past'],         // (as at the slab)
    ['setFlag', 'p4_seat_stone'],
    ['setFlag', 'pending_change'],
    ['toast', T.seat_home, 'info'],
    ['say', 'p4.seat'],
    ['chronicle', 'side_gate_stone'],
    ['objective', 'to_smith_past'],
    ['save'],
  ] },
  /* 38 */ { id: 'ev6_stair', minute: '239-247', on: 'trigger', match: { event: 'stair.down' }, if: ['era:past', 'p4_seat_stone'], steps: [
    ['wakeGroup', 'stair_armor'],
  ] },
  /* 39 */ { id: 'ev6_smith', minute: '239-247', on: 'section.enter', match: { id: 'furnace' }, if: ['era:past', 'p4_seat_stone', '!p4_clasp_set'], steps: [
    ['hideActor', 'osvin', 'forge_past'],
    ['camera', 'collar_told', 4],
    ['say', 'p4.smith'],
    ['camera', null],
    ['prompt', 'white_heat'],
    ['objective', 'beat_clasp'],
  ] },
  /* 40 */ { id: 'ev6_heat_1', minute: '239-247', on: 'play.heat', match: { id: 'clasp', n: 1 }, steps: [
    ['say', 'p4.heat_1'],
    ['wakeGroup', 'forge_dead'],
  ] },
  /* 41 */ { id: 'ev6_clasp', minute: '239-247', on: 'play.heat', match: { id: 'clasp', n: 3 }, steps: [
    ['prompt', null],
    ['setFlag', 'p4_clasp_set'],
    ['setFlag', 'pending_change'],
    ['toast', T.clasp_home, 'info'],
    ['say', 'p4.clasp'],
    ['letter', 'collar'],
    ['chronicle', 'captain_collar'],
    ['objective', 'hub_back'],
    ['save'],
  ] },
  /* 42 */ { id: 'ev6_back_2', minute: '239-247', on: 'section.enter', match: { id: 'hub' }, if: ['era:now', 'p4_clasp_set', '!p4_bran_free'], steps: [
    ['banner', 'night', B.gate_changed.title, B.gate_changed.sub],
    ['objective', 'see_bran'],
    ['save'],
  ] },

  // ═════════ 247–260 교대 ═════════
  /* 43 */ { id: 'ev6_bran_seat', minute: '247-251', on: 'section.enter', match: { id: 'sidegate' }, if: ['era:now', 'p4_seat_stone', 'p4_clasp_set', '!p4_bran_free'], steps: [
    ['camera', 'bran_sits', 5],
    ['say', 'p4.bran_seat'],
    ['camera', null],
    ['setFlag', 'p4_bran_free'],
    ['caller', 'sera+bran'],
    ['callLevel', 1, 'bran'],                     // (his own number; hers stays 3)
    ['prompt', 'bran_call'],
    ['wakeGroup', 'coal_bones'],
    ['objective', 'relieve_rolf'],
    ['save'],
  ] },
  /* 44 */ { id: 'ev6_rolf_2', minute: '247-251', on: 'trigger', match: { event: 'post.rolf' }, if: ['p4_bran_free', '!p4_rolf_sent'], steps: [
    ['prompt', 'relief'],
    ['wakeGroup', 'rolf_again'],
  ] },
  /* 45 */ { id: 'ev6_relief_rolf', minute: '247-251', on: 'play.relief', match: { id: 'rolf' }, steps: [
    ['prompt', null],
    ['say', 'p4.relief_rolf.1'],
    ['setFlag', 'p4_rolf_sent'],
    ['camera', 'plate_turns', 5],
    ['reliefTell', { id: 'rolf' }],               // (the plate turns, the anvil strikes six: only then he says the number)
    ['toast', T.plate_one, 'info'],
    ['say', 'p4.relief_rolf.2'],
    ['camera', null],
    ['objective', 'to_scale'],
    ['save'],
  ] },
  /* 46 */ { id: 'ev6_scale', minute: '251-257', on: 'section.enter', match: { id: 'scale' }, if: ['era:now', '!done:ev6_scale'], steps: [
    ['say', 'p4.scale'],
    ['objective', 'relieve_twins'],
    ['wakeGroup', 'post_twins'],
  ] },
  /* 47 */ { id: 'ev6_relief_ian', minute: '251-257', on: 'play.relief', match: { id: 'ian' }, steps: [
    ['say', 'p4.relief_ian'],
    ['setFlag', 'p4_ian_sent'],
    ['reliefTell', { id: 'ian' }],
  ] },
  /* 48 */ { id: 'ev6_relief_dit', minute: '251-257', on: 'play.relief', match: { id: 'dit' }, steps: [
    ['say', 'p4.relief_dit'],
    ['setFlag', 'p4_dit_sent'],
    ['reliefTell', { id: 'dit' }],
  ] },
  /* 49 */ { id: 'ev6_scale_clear', minute: '251-257', on: 'group.clear', match: { group: 'post_twins' }, steps: [
    ['prompt', 'sun_mark'],
    ['objective', 'hold_plates'],
  ] },
  /* 50 */ { id: 'ev6_scale_door', minute: '251-257', on: 'play.plates', match: { id: 'scale' }, steps: [
    ['prompt', null],
    ['setFlag', 'p4_scale_open'],
    ['say', 'p4.scale_door'],
    ['objective', 'to_rail'],
    ['save'],
  ] },
  /* 51 */ { id: 'ev6_rail', minute: '257-260', on: 'section.enter', match: { id: 'rail' }, if: ['era:now', '!done:ev6_rail'], steps: [
    ['say', 'p4.rail'],
    ['wakeGroup', 'post_bern'],
  ] },
  /* 52 */ { id: 'ev6_relief_bern', minute: '257-260', on: 'play.relief', match: { id: 'bern' }, steps: [
    ['say', 'p4.relief_bern.1'],
    ['setFlag', 'p4_bern_sent'],
    ['reliefTell', { id: 'bern' }],
    ['say', 'p4.relief_bern.2'],
    ['camera', 'bell_below', 4],                  // (one look down the fallen plate: there hangs the bell)
    ['camera', null],
    ['objective', 'chain_to_past'],
    ['save'],
  ] },

  // ═════════ 260–268 사슬 ═════════
  /* 53 */ { id: 'ev6_chain_talk', minute: '260-268', on: 'section.enter', match: { id: 'furnace' }, if: ['era:past', 'p4_clasp_set', 'p4_bern_sent', '!p4_chain_cut'], steps: [
    ['say', 'p4.chain_talk'],
    ['objective', 'guard_smith'],
    ['wakeGroup', 'chain_waves'],
  ] },
  /* 54 */ { id: 'ev6_stroke_1', minute: '260-268', on: 'play.stroke', match: { id: 'chain', n: 1 }, once: false, steps: [
    ['say', 'p4.stroke_1'],
  ] },
  /* 55 */ { id: 'ev6_stroke_2', minute: '260-268', on: 'play.stroke', match: { id: 'chain', n: 2 }, once: false, steps: [
    ['say', 'p4.stroke_2'],
  ] },
  /* 56 */ { id: 'ev6_chain', minute: '260-268', on: 'play.stroke', match: { id: 'chain', n: 3 }, steps: [
    ['music', 'quiet'],
    ['camera', 'chain_takes', 8],
    ['heldBy', { who: 'osvin' }],                 // (from here on the attack button belongs to the scene: the whip is taut, the three pages turn by themselves - ENGINE_API 16)
    ['say', 'p4.chain'],
    ['sound', 'bell.toll'],                       // (the bell strikes over his last word)
    ['prompt', 'let_go'],
    ['hold', { who: 'hadwin1', by: 'whip', max: 6, until: 'letGo' }],
    ['prompt', null],
    ['heldBy', null],
    ['camera', null],
    ['run', 'ev6_let_go'],
  ] },
  /* 57 */ { id: 'ev6_let_go', minute: '260-268', steps: [
    ['camera', 'ember_shown', 8],
    ['say', 'p4.let_go'],
    ['camera', null],
    ['give', 'old_hammer'],
    ['setFlag', 'p4_chain_cut'],
    ['setFlag', 'pending_change'],
    ['chronicle', 'chained_smith'],
    ['objective', 'carry_hammer'],
    ['save'],
  ] },

  // ═════════ 268–278 불길 회랑, 식힘방 ═════════
  /* 58 */ { id: 'ev6_breathes', minute: '268-276', on: 'section.enter', match: { id: 'hub' }, if: ['era:now', 'p4_chain_cut', 'p4_bran_free', 'p4_bern_sent'], steps: [
    ['banner', 'night', B.fire_changed.title, B.fire_changed.sub],
    ['objective', 'swing_gap'],
    ['wakeGroup', 'gap_bats'],
    ['save'],
  ] },
  /* 59 */ { id: 'ev6_loan', minute: '268-276', on: 'section.enter', match: { id: 'rail' }, if: ['era:now', 'p4_chain_cut', 'p4_bran_free', 'p4_bern_sent', '!p4_hammer_lent'], steps: [
    ['say', 'p4.loan'],
    ['setFlag', 'p4_hammer_lent'],
    ['if', ['can:playAs.bran'], [
      ['playAs', 'bran'],
      ['candle', 0],                              // (whole when he takes over: four fights in the corridor and no candle before its end)
      ['banner', 'section', B.play_bran.title, B.play_bran.sub],
      ['prompt', 'bran_guard'],
      ['objective', 'walk_fire'],
    ], [
      ['prompt', 'sun_mark'],
      ['objective', 'walk_fire_cut'],
    ]],
    ['save'],
  ] },
  /* 60 */ { id: 'ev6_voice_1', minute: '268-276', on: 'trigger', match: { event: 'fire.voice1' }, steps: [
    ['say', 'p4.voice_1'],
    ['if', ['can:playAs.bran'], [['prompt', 'bran_ram']]],
    ['wakeGroup', 'corridor_bones'],
  ] },
  /* 61 */ { id: 'ev6_loren', minute: '268-276', on: 'trigger', match: { event: 'post.loren' }, steps: [
    ['say', 'p4.loren'],
    ['if', ['can:playAs.bran'], [['prompt', 'bran_push']]],
    ['wakeGroup', 'post_loren'],
  ] },
  /* 62 */ { id: 'ev6_relief_loren', minute: '268-276', on: 'play.relief', match: { id: 'loren' }, steps: [
    ['prompt', null],
    ['say', 'p4.relief_loren'],
    ['setFlag', 'p4_loren_sent'],
    ['reliefTell', { id: 'loren' }],
  ] },
  /* 63 */ { id: 'ev6_markus', minute: '268-276', on: 'trigger', match: { event: 'post.markus' }, steps: [
    ['say', 'p4.markus'],
    ['wakeGroup', 'post_markus'],
  ] },
  /* 64 */ { id: 'ev6_relief_markus', minute: '268-276', on: 'play.relief', match: { id: 'markus' }, steps: [
    ['say', 'p4.relief_markus'],
    ['setFlag', 'p4_markus_sent'],
    ['reliefTell', { id: 'markus' }],
    ['if', ['can:playAs.bran'], [['run', 'ev6_dawn']]],   // (he may stand north or south of the band of the last fire when the second man goes: the lesson of the six shields comes either way, once)
  ] },
  /* 65 */ { id: 'ev6_dawn', minute: '268-276', on: 'trigger', match: { event: 'fire.last' }, if: ['can:playAs.bran', 'p4_markus_sent'], steps: [
    ['prompt', 'dawn_wall'],
    ['wakeGroup', 'fire_bones'],
  ] },
  /* 66 */ { id: 'ev6_corridor_end', minute: '268-276', on: 'trigger', match: { event: 'fire.end' }, if: ['p4_loren_sent', 'p4_markus_sent'], steps: [
    ['prompt', null],
    ['sound', 'valve'],
    ['setFlag', 'p4_corridor_out'],
    ['say', 'p4.corridor_end'],
    ['playAs', 'kael'],
    ['objective', 'to_cool'],
    ['save'],
  ] },
  /* 94 */ { id: 'ev6_fire_waits', minute: 'any', on: 'trigger', match: { event: 'fire.end' }, ifAny: ['!p4_loren_sent', '!p4_markus_sent'], once: false, steps: [
    ['toast', T.bell_unfinished, 'warn'],
  ] },
  /* 67 */ { id: 'ev6_cool', minute: '276-278', on: 'section.enter', match: { id: 'cooling' }, if: ['era:now', '!done:ev6_cool'], steps: [
    ['say', 'p4.cool'],
    ['objective', 'to_captain'],
    ['save'],
  ] },
  /* 68 */ { id: 'ev6_cool_door', minute: '276-278', on: 'play.ally', match: { id: 'cool_door' }, steps: [
    ['setFlag', 'p4_cool_open'],
    ['toast', T.door_up, 'info'],
  ] },

  // ═════════ 278–288 진홍의 갑주군주 ═════════
  /* 69 */ { id: 'ev6_captain', minute: '278-288', on: 'section.enter', match: { id: 'furnace' }, if: ['era:now', 'p4_corridor_out', '!p4_gareth_knelt'], steps: [
    ['music', 'boss_captain'],
    ['camera', 'last_stroke', 8],
    ['say', 'p4.captain'],
    ['camera', null],
    ['objective', 'open_collar'],
    ['prompt', 'clasp'],
    ['wakeGroup', 'captain'],
  ] },
  /* 70 */ { id: 'ev6_clasp_open', minute: '278-288', on: 'play.clasp', match: { id: 'gareth', n: 1 }, steps: [
    ['prompt', null],
    ['say', 'p4.clasp_open'],
  ] },
  /* 71 */ { id: 'ev6_captain_2', minute: '278-288', on: 'boss.phase', match: { boss: 'gareth', phase: 2 }, steps: [
    ['setFlag', 'p4_furnace_awake'],
    ['say', 'p4.captain_2'],
  ] },
  /* 72 */ { id: 'ev6_handover', minute: '278-288', on: 'boss.phase', match: { boss: 'gareth', phase: 3 }, if: ['can:playAs.bran'], steps: [
    ['camera', 'shield_under', 4],
    ['say', 'p4.handover'],
    ['camera', null],
    ['playAs', 'bran'],
    ['banner', 'section', B.play_bran_boss.title, B.play_bran_boss.sub],
    ['prompt', 'bran_push'],
    ['objective', 'bran_captain'],
  ] },
  /* 73 */ { id: 'ev6_handover_cut', minute: 'any', on: 'boss.phase', match: { boss: 'gareth', phase: 3 }, if: ['!can:playAs.bran'], steps: [
    ['camera', 'shield_under', 4],
    ['say', 'p4.handover_cut'],
    ['camera', null],
    ['objective', 'open_collar'],
  ] },
  /* 74 */ { id: 'ev6_gareth_kneel', minute: '278-288', on: 'boss.phase', match: { boss: 'gareth', phase: 'kneel' }, steps: [
    ['prompt', null],
    ['camera', 'bare_face', 8],
    ['say', 'p4.gareth_kneel'],
    ['camera', null],
    ['setFlag', 'p4_gareth_knelt'],
    ['playAs', 'kael'],
    ['objective', 'send_captain'],
  ] },
  /* 75 */ { id: 'ev6_gareth_sent', minute: '278-288', on: 'boss.phase', match: { boss: 'gareth', phase: 'sent' }, steps: [
    ['music', 'quiet'],
    ['setFlag', 'p4_gareth_sent'],
    ['camera', 'captain_bell', 3.9],              // the bell of light over him, three tolls: nobody speaks into them
    ['say', 'p4.gareth_sent.1'],
    ['camera', 'captain_rests', 7],
    ['say', 'p4.gareth_sent.2'],
    ['camera', null],
    ['chronicle', 'captain_gareth'],
    ['objective', 'anchor_to_past'],
    ['save'],
  ] },
  /* 76 */ { id: 'ev6_retry', minute: 'any', on: 'hero.respawn', if: ['done:ev6_captain', '!p4_gareth_knelt', '!done:ev6_handover'], once: false, steps: [
    ['say', 'p4.retry'],
  ] },

  // ═════════ 288–293 용광로의 닻 ═════════
  /* 77 */ { id: 'ev6_anchor_dull', minute: 'any', safety: true, on: 'interact', match: { event: 'anchor.forge' }, if: ['era:now', '!p4_gareth_sent'], once: false, steps: [   // a net: whoever stands in that hall tonight before the captain is sent has him awake, and no bell answers in a fight
    ['toast', O.anchor_mute, 'warn'],
  ] },
  /* 78 */ { id: 'ev6_anchor_wait', minute: 'any', on: 'interact', match: { event: 'anchor.forge' }, if: ['era:past', '!p4_osvin_rung', '!done:ev6_answer'], once: false, steps: [
    ['toast', T.bell_unfinished, 'warn'],
  ] },
  /* 79 */ { id: 'ev6_anchor_cross', minute: '288-293', on: 'interact', match: { event: 'anchor.forge' }, if: ['era:now', 'p4_gareth_sent', '!p4_osvin_rung'], once: false, steps: [
    ['toast', O.anchor_mute, 'info'],
    ['bellCross', null],
  ] },
  /* 80 */ { id: 'ev6_anchor_past', minute: '288-293', on: 'section.enter', match: { id: 'furnace' }, if: ['era:past', 'p4_gareth_sent', '!p4_osvin_rung'], steps: [
    ['moveHero', 'anchor', MARK_ANCHOR],
    ['say', 'p4.anchor_past'],
    ['objective', 'hold_door'],
    ['wakeGroup', 'door_dead'],
  ] },
  /* 81 */ { id: 'ev6_answer', minute: '288-293', on: 'group.clear', match: { group: 'door_dead' }, steps: [
    ['say', 'p4.answer'],
    ['hideActor', 'anchor_forge', 'forge_past'],
    ['showActor', 'oath_answer', 'forge_past'],
    ['objective', 'answer_oath'],
  ] },
  /* 82 */ { id: 'ev6_oath', minute: '288-293', on: 'interact', match: { event: 'oath.answer' }, if: ['done:ev6_answer'], steps: [
    ['hideActor', 'oath_answer', 'forge_past'],
    ['showActor', 'anchor_forge', 'forge_past'],
    ['say', 'p4.oath.1'],
    ['camera', 'osvin_rings', 7],
    ['say', 'p4.oath.2'],
    ['camera', null],
    ['setFlag', 'p4_osvin_rung'],
    ['setFlag', 'pending_change'],
    ['objective', 'anchor_to_now'],
    ['save'],
  ] },
  /* 95 */ { id: 'ev6_oath_rope', minute: 'any', on: 'interact', match: { event: 'anchor.forge' }, if: ['era:past', 'done:ev6_answer', '!p4_osvin_rung'], steps: [
    ['run', 'ev6_oath'],
  ] },
  /* 83 */ { id: 'ev6_anchor_back', minute: '288-293', on: 'interact', match: { event: 'anchor.forge' }, if: ['era:past', 'p4_osvin_rung', '!p4_forge_rung'], once: false, steps: [
    ['clearFlag', 'pending_change'],
    ['camera', 'years', 3],
    ['bellCross', { years: true }],
  ] },
  /* 84 */ { id: 'ev6_anchor_home', minute: '288-293', on: 'section.enter', match: { id: 'furnace' }, if: ['era:now', 'p4_osvin_rung', '!p4_forge_rung'], steps: [
    ['camera', null],
    ['clearFlag', 'pending_change'],
    ['moveHero', 'anchor', MARK_ANCHOR],
    ['camera', 'osvin_stone', 4],
    ['say', 'p4.anchor_home.1'],
    ['setFlag', 'p4_forge_rung'],
    ['setFlag', 'p4_bran_joined'],
    ['camera', 'anchor_hammer', 8],
    ['fx', 'bell.widen'],
    ['ring', 3],
    ['moon', 3],
    ['candle', 1],
    ['caller', 'sera+bran'],
    ['callLevel', 2, 'bran'],
    ['camera', null],
    ['say', 'p4.anchor_home.2'],
    ['toast', T.bran_with, 'info'],
    ['toast', T.ring_pass, 'info'],
    ['chronicle', 'forge_anchor'],
    ['gotoArea', 'west_now', 'bell'],
  ] },
  /* 85 */ { id: 'ev6_osvin_stone', minute: 'any', on: 'interact', match: { event: 'sign.osvin' }, if: ['p4_osvin_rung'], once: false, steps: [
    ['say', 'p4.osvin_stone'],
  ] },

  // ═════════ 293–300 돌아가는 길, 망치, 여관의 밤 ═════════
  /* 86 */ { id: 'ev6_road_dead', minute: '293-296', on: 'area.enter', match: { area: 'west_now' }, if: ['p4_bran_joined'], steps: [
    ['music', 'dawn_road'],
    ['say', 'p4.road_dead'],
    ['prompt', 'wheel'],
    ['objective', 'clear_road'],
    ['wakeGroup', 'road_dead'],
  ] },
  /* 87 */ { id: 'ev6_road_clear', minute: '293-296', on: 'group.clear', match: { group: 'road_dead' }, steps: [
    ['prompt', null],
    ['music', 'west_now'],
    ['if', ['!p4_inn_night_2'], [['say', 'p4.road_clear']]],   // (who ran past them, supped with both and comes back: they have greeted each other long ago)
    ['if', ['!p4_hammer_home'], [['objective', 'bring_hammer']]],   // (who ran past them and comes back later keeps his goal)
    ['save'],
  ] },
  /* 88 */ { id: 'ev6_hammer', minute: '296-300', on: 'interact', match: { event: 'shop.smithy' }, if: ['era:now', 'p4_bran_joined', '!p4_hammer_home'], steps: [
    ['say', 'p4.hammer.1'],
    ['take', 'old_hammer'],
    ['camera', 'hammer_rings', 6],
    ['say', 'p4.hammer.2'],
    ['take', 'ember_pot'],
    ['camera', null],
    ['setFlag', 'p4_hammer_home'],
    ['candle', 1],
    ['toast', T.candle_smith, 'info'],
    ['objective', 'to_inn'],
    ['save'],
  ] },
  /* 89 */ { id: 'ev6_hammer_talk', minute: 'any', on: 'talk', match: { talk: 'hadwin.smithy.now' }, if: ['p4_bran_joined', '!p4_hammer_home'], steps: [
    ['run', 'ev6_hammer'],
  ] },
  /* 90 */ { id: 'ev6_inn_door', minute: '296-300', on: 'area.enter', match: { area: 'inn_now' }, if: ['p4_hammer_home', '!p4_inn_night_2'], steps: [
    ['objective', 'sit_table'],
  ] },
  /* 91 */ { id: 'ev6_inn_night', minute: '296-300', on: 'interact', match: { event: 'inn.table' }, if: ['p4_hammer_home', '!p4_inn_night_2'], steps: [
    ['camera', 'inn_five', 6],
    ['say', 'p4.inn_night.1'],
    ['camera', null],
    ['say', 'p4.inn_night.2'],                    // (at the door: he has not sat down)
    ['objective', 'take_post'],
  ] },
  /* 92 */ { id: 'ev6_post', minute: '296-300', on: 'trigger', match: { event: 'inn.post' }, if: ['done:ev6_inn_night', '!p4_inn_night_2'], steps: [
    ['say', 'p4.post'],
    ['camera', 'asleep', 8],
    ['camera', null],
    ['callLevel', 3, 'bran'],
    ['setFlag', 'p4_inn_night_2'],
    ['toast', T.shield_grown, 'info'],
    ['objective', 'r4_end'],
    ['wait', 2.6],                                // (one thing after the other: the shield has grown, then the closing banner, then the card)
    ['banner', 'clear', C.end4.title, C.end4.sub],
    ['end', 'r4'],
    ['save'],
  ] },
  /* 93 */ { id: 'ev6_inn_again', minute: 'any', on: 'interact', match: { event: 'inn.table' }, if: ['p4_inn_night_2'], once: false, steps: [
    ['say', 'p4.inn_again'],
  ] },
];
