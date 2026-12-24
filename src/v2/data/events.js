// Event sequences of the first release, in the order of GDD 9.1 (the minute table).
// Shape and step vocabulary: docs/v2/DATA_FORMAT.md section 4. `waiting` = the area or hook is not built yet (section 12).
// A bridge sequence (`bridge: true`) plays the waiting scenes as text where the built world ends, so the game runs from the first minute to the end today.

const BELL = { event: 'bell.ring' };

export const EVENTS = [
  // ═════════ 0–5 오늘 밤, 마을 외곽 ═════════
  { id: 'ev_opening', minute: '0-5', on: 'area.enter', match: { area: 'eshville_now' }, if: ['!fell'], steps: [
    ['banner', 'area', '서막 — 금 간 종', '붉은 달이 뜨는 밤'],
    ['camera', 'moon_bell', 9],                   // STAGE (12-23): the great moments are short films (src/v2/game/films.js); the seconds name the film and are how long it runs
    ['say', 'open.moon'],
    ['camera', null],
    ['objective', 'follow_bell'],
    ['prompt', 'move'],
  ] },
  { id: 'ev_first_bell', minute: '0-5', on: 'trigger', match: { event: 'bell.toll' }, steps: [
    ['sound', 'bell.toll'],
    ['camera', 'moon_bell', 4],
    ['say', 'open.bell'],
    ['camera', null],
    ['prompt', 'attack'],
  ] },
  { id: 'ev_out_a_clear', minute: '0-5', on: 'group.clear', match: { group: 'out_a' }, if: ['era:now'], steps: [
    ['prompt', 'lock'],
  ] },

  // ═════════ 5–12 큰길과 광장 ═════════
  { id: 'ev_street_enter', minute: '5-12', on: 'trigger', match: { event: 'tutorial.guard' }, steps: [
    ['prompt', 'roll'],
  ] },
  { id: 'ev_street_knock', minute: '5-12', on: 'group.clear', match: { group: 'st_a' }, if: ['era:now', '!door_pulled'], steps: [
    ['say', 'street.knock'],
    ['prompt', 'coil'],
  ] },
  { id: 'ev_door_pull', minute: '5-12', on: 'interact', match: { event: 'door.pull' }, steps: [
    ['setFlag', 'door_pulled'],
    ['prompt', null],
    ['say', 'trapped.freed'],
  ] },
  { id: 'ev_street_clear_now', minute: '5-12', on: 'group.clear', match: { group: 'st_b' }, if: ['era:now'], steps: [
    ['setFlag', 'street_clear'],
    ['objective', 'to_square'],
  ] },
  { id: 'ev_square_enter_now', minute: '5-12', on: 'trigger', match: { event: 'square.enter' }, if: ['era:now', '!square_clear'], steps: [
    ['prompt', 'guard'],
  ] },
  { id: 'ev_square_clear', minute: '5-12', on: 'group.clear', match: { group: 'sq' }, if: ['era:now'], steps: [
    ['setFlag', 'square_clear'],
    ['setFlag', 'street_clear'],
    ['prompt', null],
    ['say', 'sera.square.first'],
    ['objective', 'to_church'],
    ['save'],
  ] },
  // SCREENS (11-19): Rook's goods for silver (SHOP.rook - shop.js). The screen shows his line; with the old pad there is no screen and one notice says so.
  { id: 'ev_rook_shop', minute: '5-12', on: 'interact', match: { event: 'shop.rook' }, once: false, steps: [
    ['shop', 'rook'],
  ] },
  { id: 'ev_well', minute: '5-12', on: 'interact', match: { event: 'sign.well' }, once: false, steps: [
    ['say', 'sign.well'],
  ] },
  { id: 'ev_inn_door', minute: '5-12', on: 'interact', match: { event: 'door.inn' }, once: false, steps: [
    ['say', 'door.inn'],
  ] },
  { id: 'ev_tavern_door', minute: '20-26', on: 'interact', match: { event: 'door.tavern' }, once: false, steps: [
    ['say', 'door.inn'],
  ] },

  // ═════════ 12–15 성당 ═════════
  { id: 'ev_church_arrive', minute: '12-15', on: 'trigger', match: { event: 'church.arrive' }, if: ['era:now', '!promise'], steps: [
    ['prompt', null],
    ['say', 'church.meet'],
    ['setFlag', 'promise'],
    ['hideActor', 'elise', 'eshville_now'],
    ['unlockExit', 'to_belltower', 'eshville_now'],
    ['prompt', 'rest'],
    ['objective', 'climb_tower'],
    ['save'],
  ] },
  // the bread before the boss door comes first so that it plays before the candles are relit
  { id: 'ev_boss_rest', minute: '100-104', on: 'interact', match: { event: 'rest', id: 'boss_rest' }, if: ['has:lotte_bread'], steps: [
    ['say', 'oss.rest'],
    ['take', 'lotte_bread'],
  ] },
  { id: 'ev_rest', minute: '12-15', on: 'interact', match: { event: 'rest' }, once: false, steps: [
    ['prompt', null],
    ['candle', 0],
    ['toast', '촛불을 다시 밝혔습니다.', 'info'],
    ['save'],
  ] },
  { id: 'ev_bell_now_before', minute: '12-15', on: 'interact', match: BELL, if: ['era:now', '!fell'], once: false, steps: [
    ['say', 'bell.now.before'],
  ] },

  // ═════════ 15–20 종탑 ═════════
  { id: 'ev_tower_enter', minute: '15-20', on: 'area.enter', match: { area: 'belltower_now' }, if: ['promise', '!fell'], steps: [
    ['say', 'tower.enter'],
    ['prompt', 'jump'],
  ] },
  { id: 'ev_tower_top', minute: '15-20', on: 'trigger', match: { event: 'tower.top' }, if: ['promise', '!fell'], steps: [
    ['prompt', null],
    ['say', 'tower.top'],
    ['wakeGroup', 'tower_bats'],
    ['objective', 'guard_elise'],
  ] },
  { id: 'ev_tower_crack', minute: '15-20', on: 'group.clear', match: { group: 'tower_bats' }, if: ['promise', '!fell'], steps: [
    ['sound', 'bell.crack'],
    ['camera', 'bell_crack', 5],
    ['say', 'tower.crack'],
    ['camera', 'fall', 4],
    ['give', 'bell_shard'],
    ['setFlag', 'fell'],
    ['clearFlag', 'street_clear'],
    ['hideActor', 'elise', 'eshville_now'],
    ['chronicle', 'bell_cracked'],
    ['objective', null],
    ['gotoArea', 'eshville_past', 'from_belltower'],
  ] },
  // the tower door while it is still locked (before the promise)
  { id: 'ev_tower_locked', minute: '15-20', on: 'exit.locked', match: { id: 'to_belltower' }, if: ['era:now', '!fell'], once: false, steps: [
    ['say', 'tower.door'],
  ] },

  // ═════════ 20–26 그 밤, 종탑 아래와 마을 ═════════
  { id: 'ev_past_wake', minute: '20-26', on: 'area.enter', match: { area: 'eshville_past' }, if: ['fell'], steps: [
    ['banner', 'area', '1장 — 백 년 전의 식탁', '그 밤의 사람들'],
    ['camera', 'wake_past', 5.7],
    ['say', 'past.wake'],
    ['camera', null],
    ['objective', 'find_key'],
    ['save'],
  ] },
  { id: 'ev_past_street', minute: '20-26', on: 'trigger', match: { event: 'past.street' }, steps: [
    ['say', 'past.street'],
  ] },
  { id: 'ev_past_street_clear', minute: '20-26', on: 'group.clear', match: { group: 'st_p' }, if: ['era:past'], steps: [
    ['setFlag', 'street_clear'],
    ['say', 'edmund.appears'],
    ['objective', 'meet_edmund'],
    ['save'],
  ] },

  // ═════════ 26–33 그 밤의 주막과 대장간 ═════════
  { id: 'ev_table', minute: '26-33', on: 'talk', match: { talk: 'edmund.tavern' }, if: ['!met_edmund'], steps: [
    ['music', 'table_warm'],
    ['camera', 'table', 2],
    ['say', 'table.scene'],
    ['sound', 'bell.toll'],
    ['say', 'table.bell'],
    ['camera', null],
    ['setFlag', 'met_edmund'],
    ['objective', 'show_shard'],
  ] },
  { id: 'ev_knot', minute: '26-33', on: 'talk', match: { talk: 'edmund.tavern' }, if: ['met_edmund', 'has:bell_shard', '!has:valkrein_knot'], steps: [
    ['camera', 'knot', 2],
    ['say', 'table.knot'],
    ['take', 'bell_shard'],
    ['give', 'valkrein_knot'],
    ['give', 'wolfram_notice'],
    ['camera', null],
    ['music', 'village_past'],
    ['if', ['key_entrusted'], [['objective', 'ring_big_bell']], [['objective', 'find_key']]],
    ['save'],
  ] },
  { id: 'ev_smithy_past', minute: '26-33', on: 'talk', match: { talk: 'hadwin1.smithy' }, if: ['!key_entrusted'], steps: [
    ['prompt', 'mark'],
    ['camera', 'beside', 0.5],
    ['say', 'smithy.entrust'],
    ['camera', null],
    ['setFlag', 'key_entrusted'],
    ['setFlag', 'pending_change'],
    ['prompt', 'entrust'],
    ['toast', '묘지 문 열쇠를 맡겼습니다.', 'info'],
    // what is still missing decides the next line under the section name
    ['if', ['has:valkrein_knot'], [['objective', 'ring_big_bell']], [['if', ['met_edmund'], [['objective', 'show_shard']], [['objective', 'meet_edmund']]]]],
    ['save'],
  ] },
  // the crossing tip comes at the bell, not at the smithy (section `church` holds the big bell)
  { id: 'ev_cross_tip', minute: '33-36', on: 'section.enter', match: { id: 'church' }, if: ['era:past', 'has:valkrein_knot', 'key_entrusted', '!crossed'], steps: [
    ['prompt', 'cross'],
  ] },

  // ═════════ 33–36 성당 앞 큰 종 → 오늘 밤 ═════════
  { id: 'ev_bell_past_no', minute: '33-36', on: 'interact', match: BELL, if: ['era:past', '!crossed'], ifAny: ['!has:valkrein_knot', '!key_entrusted'], once: false, steps: [
    ['say', 'bell.past.no'],
    ['toast', '종이 둔하게 울립니다.', 'warn'],
  ] },
  { id: 'ev_bell_first', minute: '33-36', on: 'interact', match: BELL, if: ['era:past', 'has:valkrein_knot', 'key_entrusted', '!crossed'], steps: [
    ['say', 'bell.first'],
    ['give', 'lotte_bread'],
    ['prompt', null],
    ['setFlag', 'crossed'],
    ['clearFlag', 'pending_change'],
    ['camera', 'years', 3],
    ['bellCross', { years: true }],
  ] },
  // the other side of the first crossing is its own sequence: a save / load in between cannot lose it
  { id: 'ev_return_first', minute: '33-36', on: 'area.enter', match: { area: 'eshville_now' }, if: ['crossed'], steps: [
    ['camera', null],
    ['banner', 'night', '오늘 밤이 달라졌다', '1797 · 오늘 밤'],
    ['say', 'return.first'],
    ['chronicle', 'fourth_moon'],
    ['objective', 'to_smithy_now'],
    ['save'],
  ] },
  // safety net: tonight, after the fall, but the first crossing is not recorded (a save cut off mid-crossing) — the bell takes the hero back
  { id: 'ev_bell_lost', minute: '33-36', safety: true, on: 'interact', match: BELL, if: ['era:now', 'fell', '!crossed'], once: false, steps: [
    ['bellCross', null],
  ] },
  { id: 'ev_smithy_now', minute: '33-36', on: 'interact', match: { event: 'shop.smithy' }, if: ['era:now'], once: false, steps: [
    ['say', 'hadwin.smithy.now'],
    ['save'],
  ] },
  // every later crossing at any bell (the big bell, road bells, bells inside the dungeon)
  { id: 'ev_bell_cross', minute: '36-45', on: 'interact', match: BELL, if: ['has:valkrein_knot', 'crossed'], ifAny: ['!keepers_promised', 'elise_home'], once: false, steps: [
    ['prompt', null],
    ['if', ['era:past', 'pending_change'], [
      ['clearFlag', 'pending_change'],
      ['camera', 'years', 3],
      ['bellCross', { years: true }],
      ['camera', null],
      ['banner', 'night', '오늘 밤이 달라졌다', '1797 · 오늘 밤'],
    ], [
      ['bellCross', null],
    ]],
  ] },

  // ═════════ 36–45 묘지 가는 길 ═════════
  { id: 'ev_gate_now', minute: '36-45', on: 'exit.locked', match: { id: 'to_graveyard' }, if: ['era:now'], once: false, steps: [
    ['say', 'gate.now'],
    ['save'],
  ] },
  { id: 'ev_graveyard_enter', minute: '36-45', on: 'area.enter', match: { area: 'graveyard_now' }, steps: [
    ['banner', 'area', '2장 — 안개의 묘지', '열쇠와 이름과 길종'],
    ['save'],
  ] },
  { id: 'ev_bats', minute: '36-45', on: 'trigger', match: { event: 'bats.swoop' }, steps: [
    ['prompt', 'wide'],
  ] },
  { id: 'ev_elite', minute: '36-45', on: 'trigger', match: { event: 'elite.gravekeeper' }, steps: [
    ['say', 'elite.gate'],
    ['prompt', 'parry'],
  ] },
  { id: 'ev_elite_down', minute: '36-45', on: 'group.clear', match: { group: 'gate' }, if: ['era:now'], steps: [
    ['prompt', null],
    ['save'],
  ] },
  { id: 'ev_echo_hint', minute: '36-45', on: 'trigger', match: { event: 'echo.hint' }, steps: [
    ['say', 'echo.hint'],
    ['prompt', 'echo'],
  ] },
  { id: 'ev_echo_first', minute: '36-45', on: 'bell.echo', if: ['area:graveyard_now', 'done:ev_echo_hint'], steps: [
    ['prompt', null],
    ['toast', '숨은 유령이 드러났습니다.', 'info'],
  ] },

  // ═════════ 45–58 안개의 묘지 ═════════
  { id: 'ev_grave_now_a', minute: '45-58', on: 'interact', match: { event: 'grave.nameless', 'data.grave': 'a' }, once: false, steps: [
    ['say', 'grave.now.a'],
  ] },
  { id: 'ev_grave_now_b', minute: '45-58', on: 'interact', match: { event: 'grave.nameless', 'data.grave': 'b' }, once: false, steps: [
    ['say', 'grave.now.b'],
  ] },
  { id: 'ev_stones', minute: '45-58', on: 'interact', match: { event: 'sign.valkrein' }, once: false, steps: [
    ['say', 'stones'],
  ] },
  { id: 'ev_ossuary_door_now', minute: '45-58', on: 'interact', match: { event: 'door.ossuary' }, if: ['era:now'], once: false, steps: [
    ['say', 'door.ossuary.now'],
  ] },
  // (the threshold speaks only when it has something new to say - the ghosts the first time, Hanna when the road bell hangs; the door's own prompt says the rest.
  //  It used to say the door's two lines at the whip landing, and the prompt said them again a step later.)
  { id: 'ev_ossuary_exit_now', minute: '45-58', on: 'exit.locked', match: { id: 'to_ossuary' }, if: ['era:now'], ifAny: ['!seen:door.ossuary.now', 'bell_hung'], once: false, steps: [
    ['say', 'door.ossuary.now'],
  ] },
  // that night the threshold only says where the empty post stands: the road bell is hung by the player at the post (interact bell.hang).
  // (The whip landing lies inside this exit's margin: a bridge that ran ev_hang_bell from here used to hang the bell the moment the hero landed.)
  { id: 'ev_ossuary_exit_past', minute: '58-68', on: 'exit.locked', match: { id: 'to_ossuary' }, if: ['era:past'], once: false, steps: [
    ['say', 'door.ossuary.past'],
  ] },
  { id: 'ev_gate_past', minute: '45-58', on: 'exit.locked', match: { id: 'to_graveyard' }, if: ['era:past'], once: false, steps: [
    ['say', 'gate.past'],
    ['save'],
  ] },
  { id: 'ev_keeper_greets', minute: '45-58', on: 'trigger', match: { event: 'keeper.greets' }, steps: [
    ['say', 'keeper.greets'],
    ['setFlag', 'names_known'],
    ['setFlag', 'met_keeper'],
    ['give', 'chisel'],
    ['objective', 'carve_names'],
    ['prompt', 'carve'],
    ['save'],
  ] },
  { id: 'ev_carve_a', minute: '45-58', on: 'interact', match: { event: 'grave.carve', 'data.grave': 'a' }, once: false, steps: [
    ['say', 'grave.carve.a'],
    ['save'],
  ] },
  { id: 'ev_carve_b', minute: '45-58', on: 'interact', match: { event: 'grave.carve', 'data.grave': 'b' }, once: false, steps: [
    ['say', 'grave.carve.b'],
    ['save'],
  ] },

  // ═════════ 58–68 묘지 깊은 곳 ═════════
  { id: 'ev_edmund_grave', minute: '58-68', on: 'trigger', match: { event: 'grave.edmund' }, if: ['area:graveyard_past', '!bell_hung', '!has:road_bell'], steps: [
    ['say', 'grave.edmund'],
    ['give', 'road_bell'],
    ['objective', 'hang_bell'],
    ['prompt', 'hook'],
  ] },
  { id: 'ev_hang_bell', minute: '58-68', on: 'interact', match: { event: 'bell.hang' }, if: ['area:graveyard_past', '!bell_hung'], steps: [
    ['if', ['!has:road_bell'], [['run', 'ev_edmund_grave']]],
    ['prompt', null],
    ['take', 'road_bell'],
    ['setFlag', 'bell_hung'],
    ['toast', '길종을 걸었습니다.', 'info'],
    ['camera', 'bell_post', 2.4],   // MEND 3: the place is built with the bell on its post before the two speak of it
    ['say', 'grave.hang'],
    ['clearFlag', 'pending_change'],
    ['camera', 'years', 3],
    ['bellCross', { years: true }],
  ] },
  { id: 'ev_hung_now', minute: '58-68', on: 'area.enter', match: { area: 'graveyard_now' }, if: ['bell_hung'], steps: [
    ['camera', null],
    ['banner', 'night', '오늘 밤이 달라졌다', '1797 · 오늘 밤'],
    ['chronicle', 'road_bell'],
    ['objective', 'enter_ossuary'],
    ['save'],
  ] },
  { id: 'ev_ossuary_door_past', minute: '58-68', on: 'interact', match: { event: 'door.ossuary' }, if: ['era:past'], once: false, steps: [
    ['say', 'door.ossuary.past'],
  ] },

  // ═════════ 68–82 납골당 앞 절반 ═════════
  { id: 'ev_oss_enter', minute: '68-82', on: 'area.enter', match: { area: 'ossuary_now' }, steps: [
    ['banner', 'area', '3장 — 배웅하는 노래', '배웅의 납골당'],
    ['music', 'ossuary_now'],
    ['showActor', 'sera', 'ossuary_now'],        // Sera stands at the lantern from the first step into the dungeon (she used to be there only after a talk in the square that nothing asks for)
    ['hideActor', 'sera', 'eshville_now'],
    ['say', 'oss.enter'],
    ['objective', 'follow_song'],
    ['save'],
  ] },
  { id: 'ev_oss_coffins', minute: '68-82', on: 'trigger', match: { event: 'oss.coffins' }, steps: [
    ['say', 'oss.coffins'],
    ['prompt', 'roomcross'],
  ] },
  { id: 'ev_oss_past_first', minute: '68-82', on: 'area.enter', match: { area: 'ossuary_past' }, if: ['!queen_fled'], steps: [
    ['prompt', null],
    ['music', 'ossuary_past'],
    ['say', 'oss.past.first'],
    ['save'],
  ] },
  { id: 'ev_oss_wedge', minute: '68-82', on: 'interact', match: { event: 'oss.wedge' }, once: false, steps: [
    ['if', ['!wedge_stone'], [['prompt', 'aging']]],
    ['say', 'oss.wedge'],
    ['save'],
  ] },
  { id: 'ev_oss_gap', minute: '68-82', on: 'trigger', match: { event: 'oss.gap' }, once: false, steps: [
    ['say', 'oss.gap'],
  ] },
  { id: 'ev_oss_arena', minute: '68-82', on: 'trigger', match: { event: 'oss.arena' }, steps: [
    ['wakeGroup', 'oss_arena'],
    ['setFlag', 'arena_fight'],                  // (the fight of the wailing room is on: Sera's scene in the next room waits for its end)
  ] },
  { id: 'ev_oss_arena_clear', minute: '68-82', on: 'group.clear', match: { group: 'oss_arena' }, if: ['area:ossuary_now'], steps: [
    ['clearFlag', 'arena_fight'],
    ['if', ['at_lamp', '!sera_lamp'], [['run', 'ev_oss_sera']]],   // the hero went on into the lamp room with the ghosts behind him: the scene starts when the last of them has fallen
  ] },

  // ═════════ 82–100 납골당 뒤 절반 ═════════
  // Sera's scene waits until the room is quiet (STORY, 11-19: it used to start in the middle of the wailing-room fight, the ghosts standing by). The threshold of the
  // lamp room (trigger oss.lamp, `once: false` in the area) plays it when no fight is on; while one is, it only remembers that the hero has come this far.
  { id: 'ev_oss_lamp', minute: '82-100', on: 'trigger', match: { event: 'oss.lamp' }, if: ['!sera_lamp'], once: false, steps: [
    ['setFlag', 'at_lamp'],
    ['if', ['!arena_fight'], [['run', 'ev_oss_sera']]],
  ] },
  { id: 'ev_oss_sera', minute: '82-100', steps: [
    ['showActor', 'sera', 'ossuary_now'],        // (a save from before she was shown at the dungeon's door: she is at the lantern now)
    ['say', 'sera.ossuary'],
    ['hideActor', 'sera', 'eshville_now'],       // she is here now, not in the square
    ['save'],
  ] },
  { id: 'ev_oss_riddle', minute: '82-100', on: 'interact', match: { event: 'oss.riddle' }, once: false, steps: [
    ['say', 'oss.riddle'],
  ] },
  { id: 'ev_oss_riddle_echo', minute: '82-100', on: 'bell.echo', if: ['area:ossuary_now', 'at_riddle', '!riddle_done'], steps: [
    ['prompt', null],
    ['say', 'oss.riddle.echo'],
    ['setFlag', 'riddle_done'],
    ['objective', 'hang_knells'],
    ['save'],
  ] },
  { id: 'ev_knell_take', minute: '82-100', on: 'area.enter', match: { area: 'ossuary_past' }, if: ['riddle_done', '!knells_hung', '!has:knell_bell', '!knell_1', '!knell_2', '!knell_3', '!knell_4'], steps: [
    ['say', 'oss.knell.take'],
    ['give', 'knell_bell', 4],
    ['save'],
  ] },
  { id: 'ev_knell_1', minute: '82-100', on: 'interact', match: { event: 'oss.knell', 'data.post': 1 }, if: ['has:knell_bell', '!knell_1'], steps: [
    ['take', 'knell_bell'], ['setFlag', 'knell_1'], ['toast', '조종을 걸었습니다.', 'info'],
    ['if', ['knell_1', 'knell_2', 'knell_3', 'knell_4'], [['run', 'ev_knells_done']]],
    ['save'],
  ] },
  { id: 'ev_knell_2', minute: '82-100', on: 'interact', match: { event: 'oss.knell', 'data.post': 2 }, if: ['has:knell_bell', '!knell_2'], steps: [
    ['take', 'knell_bell'], ['setFlag', 'knell_2'], ['toast', '조종을 걸었습니다.', 'info'],
    ['if', ['knell_1', 'knell_2', 'knell_3', 'knell_4'], [['run', 'ev_knells_done']]],
    ['save'],
  ] },
  { id: 'ev_knell_3', minute: '82-100', on: 'interact', match: { event: 'oss.knell', 'data.post': 3 }, if: ['has:knell_bell', '!knell_3'], steps: [
    ['take', 'knell_bell'], ['setFlag', 'knell_3'], ['toast', '조종을 걸었습니다.', 'info'],
    ['if', ['knell_1', 'knell_2', 'knell_3', 'knell_4'], [['run', 'ev_knells_done']]],
    ['save'],
  ] },
  { id: 'ev_knell_4', minute: '82-100', on: 'interact', match: { event: 'oss.knell', 'data.post': 4 }, if: ['has:knell_bell', '!knell_4'], steps: [
    ['take', 'knell_bell'], ['setFlag', 'knell_4'], ['toast', '조종을 걸었습니다.', 'info'],
    ['if', ['knell_1', 'knell_2', 'knell_3', 'knell_4'], [['run', 'ev_knells_done']]],
    ['save'],
  ] },
  { id: 'ev_knells_done', minute: '82-100', steps: [
    ['say', 'oss.knells.done'],
    ['setFlag', 'knells_hung'],
    ['setFlag', 'pending_change'],
    ['objective', 'face_queen'],
  ] },

  // ═════════ 104–114 납골당 맨 안 — 밴시 여왕 ═════════
  { id: 'ev_boss_intro', minute: '104-114', on: 'trigger', match: { event: 'boss.enter' }, if: ['area:ossuary_now', '!queen_sent'], steps: [
    ['music', 'boss_banshee'],
    ['camera', 'banshee_song', 7.7],
    ['say', 'boss.intro'],
    ['camera', null],
    ['if', ['knells_hung'], [['prompt', 'knellpost']]],
    ['objective', 'fight_queen'],
  ] },
  // The flight, the chase and the return are staged by the scene (src/v2/game/chapter.js): `flee` is raised when the queen has torn through the hall's bell at half
  // health and is gone from tonight; `driven` when the hero has brought her down to a quarter in 1697 and she has torn back. Each stretch ends in a save.
  { id: 'ev_boss_flee', minute: '104-114', on: 'boss.phase', match: { phase: 'flee' }, if: ['area:ossuary_now'], steps: [
    ['camera', 'banshee_song', 2.4],
    ['say', 'boss.flee'],
    ['camera', null],
    ['setFlag', 'queen_fled'],
    ['prompt', 'chase'],
    ['objective', 'chase_queen'],
    ['save'],
  ] },
  { id: 'ev_boss_past', minute: '104-114', on: 'area.enter', match: { area: 'ossuary_past' }, if: ['queen_fled', '!queen_driven'], steps: [
    ['prompt', null],
    ['say', 'boss.past'],
    ['objective', 'drive_queen'],
    ['save'],
  ] },
  { id: 'ev_boss_driven', minute: '104-114', on: 'boss.phase', match: { phase: 'driven' }, if: ['area:ossuary_past'], steps: [
    ['camera', 'banshee_song', 2.4],
    ['say', 'boss.driven'],
    ['camera', null],
    ['setFlag', 'queen_driven'],
    ['prompt', 'chaseback'],
    ['objective', 'back_queen'],
    ['save'],
  ] },
  { id: 'ev_boss_back', minute: '104-114', on: 'area.enter', match: { area: 'ossuary_now' }, if: ['queen_driven', '!queen_sent'], steps: [
    ['prompt', null],
    ['objective', 'send_queen'],
    ['save'],
  ] },
  { id: 'ev_boss_kneel', minute: '104-114', on: 'boss.phase', match: { phase: 'kneel' }, if: ['area:ossuary_now'], once: false, steps: [
    ['prompt', 'knell'],
    ['camera', 'banshee_song', 1.9],
    ['camera', null],
  ] },
  // tonight, while the queen is in her first act, the hall's bell does not carry the hero away: the scene refuses the crossing (chapter.js bellHeld) and raises bell.held.
  // (It used to set him down in an empty 1697 hall whose own bell is sealed; he came back by the riddle-room bell and she started again from full health - untold.)
  // STORY2 (11-19): the scene gives the dull answer at every such ring (the dull toll, the notice 「종이 둔하게 울립니다.」); this line says why - once.
  { id: 'ev_bell_held', minute: '104-114', on: 'bell.held', steps: [
    ['say', 'bell.held'],
  ] },
  // in 1697 the bell of the last hall answers dull until the queen has fled through it (the world gives it the event bell.sealed until then)
  { id: 'ev_bell_sealed', minute: '100-104', on: 'interact', match: { event: 'bell.sealed' }, once: false, steps: [
    ['say', 'bell.sealed'],
    ['toast', '종이 둔하게 울립니다.', 'warn'],
  ] },
  { id: 'ev_boss_sent', minute: '104-114', on: 'boss.phase', match: { phase: 'sent' }, if: ['area:ossuary_now', '!queen_sent'], steps: [
    ['prompt', null],
    ['music', 'quiet'],
    ['lockInput', true], ['camera', 'banshee_song', 3.9], ['lockInput', false],   // MAP (12-23): the bell of light tolls its three times over her before the first line (the effect runs 3.4 s on the slowed clock: about 3.7 s of the story's)
    ['say', 'boss.sent'],
    ['camera', null],
    ['setFlag', 'queen_sent'],
    ['if', ['knells_hung'], [['chronicle', 'four_knells']]],
    ['chronicle', 'banshee'],
    ['candle', 1],
    ['say', 'lia.warn'],
    ['give', 'crow_feather'],
    ['objective', 'wake_elise'],
    ['save'],
  ] },
  // the spot beside the sleeping girl says what she herself says when pressed (talk elise.asleep): asleep until the queen is sent, then she wakes
  // and the two go up to Lotte (the dialogue set carries the flag and the journey, so that both ways in do the same)
  { id: 'ev_elise_wake', minute: '104-114', on: 'interact', match: { event: 'oss.elise' }, once: false, steps: [
    ['camera', 'beside', 0.5],                   // (the hero stands between the camera and the sleeping girl)
    ['say', 'elise.asleep'],
    ['camera', null],
  ] },

  // ═════════ 114–118 그 밤의 종탑 (종탑이 지어지기 전에는 큰 종 앞) ═════════
  { id: 'ev_keepers', minute: '114-118', on: 'area.enter', match: { area: 'eshville_past' }, if: ['elise_found', '!keepers_promised'], steps: [
    ['lockInput', true],
    ['showActor', 'elise', 'eshville_past'],     // she came with the hero and stands beside him (spawn `keepers`, left of the bell); Lotte waits at her bell
    ['say', 'keepers.found'],
    // cut 7 (GDD 9.1 minute 114-118): the camera goes to the bell first, then Elise walks through the picture - past Lotte, in front of the bell - to its right side;
    // the two keepers stand with the bell between them and look at each other, the hero at the picture's left edge
    ['camera', 'two_keepers', 0.9],
    ['moveActor', 'elise', [4200, 1386]],
    ['moveActor', 'elise', [4296, 1436], { face: [4104, 1436] }],
    ['moveActor', 'lotte', [4104, 1436], { face: [4296, 1436] }],
    ['wait', 0.3],
    ['camera', 'two_keepers', 5],
    ['say', 'keepers.promise'],
    ['camera', null],
    ['lockInput', false],
    ['setFlag', 'keepers_promised'],
    ['prompt', 'cross'],
    ['objective', 'go_home'],
    ['save'],
  ] },

  // ═════════ 118–120 오늘 밤의 에슈빌 ═════════
  { id: 'ev_ending', minute: '118-120', on: 'interact', match: BELL, if: ['era:past', 'keepers_promised', '!elise_home'], steps: [
    ['prompt', null],
    ['lockInput', true],
    ['moveActor', 'lotte', [4104, 1436], { face: 'hero' }],   // (she turns from Elise to the hunter for her last question)
    ['camera', 'two_keepers', 0.4],
    // STORY2 (11-19): wherever he rang from, the hunter steps before the bell - the spawn `bell`, between the two keepers, in front of neither - and turns to Lotte.
    // The crossing keeps his place, so tonight's ending begins on the same mark. (Rung from the west he used to stand on Lotte's place, from the east in front of Elise.)
    ['moveHero', 'bell', { face: 'lotte' }],
    ['wait', 0.25],
    ['say', 'ending.bread'],
    ['clearFlag', 'pending_change'],
    // STORY2-VERIFY (11-19): Elise is no longer hidden here. She used to vanish from the close picture the tick the last line was turned, three seconds before the
    // crossing (the hunter and Lotte still stood there). Now she stands right of the bell through the hundred years' shot and crosses with him: tonight's side
    // (ev_ending_home, its second step) takes her out of that night, and a crossing that was refused leaves her where she is.
    ['setFlag', 'bells_answered'],                            // STORY2: tonight is built from it (the fires are out, the dead are gone) - set before the crossing, so that he arrives in the changed night; it used to be set in the middle of tonight's scene and the village was built a second time between the last line and the ending card
    ['camera', 'years', 3],
    ['bellCross', { years: true }],
    ['lockInput', false],                                     // (tonight's side holds him again in the same tick - ev_ending_home; a crossing that was refused must not leave him held)
  ] },
  // tonight's side of the last crossing (its own sequence — see ev_return_first)
  { id: 'ev_ending_home', minute: '118-120', on: 'area.enter', match: { area: 'eshville_now' }, if: ['keepers_promised', '!elise_home'], steps: [
    ['camera', null],
    ['hideActor', 'elise', 'eshville_past'],
    ['showActor', 'elise', 'eshville_now'],
    ['showActor', 'sera', 'eshville_now'],
    ['hideActor', 'sera', 'ossuary_now'],
    ['setFlag', 'elise_home'],
    ['objective', null],                          // (STORY-VERIFY: the line under the section name read 「큰 종에서 오늘 밤으로 돌아간다」 through the whole last scene - he is home; the scene's end sets r1_end)
    ['music', 'dawn_bell'],
    // the same picture as the two keepers' cut, a hundred years later: Elise right of the bell where she stood, Lotte's place left of it empty
    ['lockInput', true],
    ['moveHero', 'bell', { face: [4104, 1436], cap: 0 }],   // STORY2: he stands on the mark he crossed from (a save of an earlier build made in this scene has him wherever he rang: set there behind the load's fade)
    ['showActor', 'marta', 'eshville_now'],
    ['putActor', 'marta', [3900, 800]],           // STORY2: Marta is set down in the square below the church stairs - behind the camera of the bell's picture, under the edge of the wide one
    ['camera', 'two_keepers', 3.2],
    ['say', 'ending.bell'],
    ['setFlag', 'bells_answered'],
    ['banner', 'night', '오늘 밤이 달라졌다', '종소리가 제 울림을 되찾았다'],
    ['moon', 1],
    ['candle', 1],
    ['chronicle', 'two_keepers'],
    // cut 8 (GDD 9.1 minute 118-120): the camera rises over the church front while the sound goes out (the valley map is the ending card's) - the bell tolls its three
    // rings of light (the hunter's own long ring: fx holy.bell, at the big bell), and the town comes: the old priest to the place where Lotte stood, Marta up the stairs
    ['moveActor', 'alberto', [4104, 1436], { face: [4296, 1436], wait: false }],
    ['moveActor', 'marta', [4046, 1396], { face: [4296, 1436], wait: false }],
    ['fx', 'holy.bell', { x: 4200, y: 84, z: 1450, dx: 0, dz: -1, pow: 0.5 }],   // MAGIC (2026-11-29): one quiet toll (pow < 1: no zoom, no flash, no slow motion) ...
    ['fx', 'bell.widen', { x: 4200, y: 84, z: 1450 }],                            // ... and ONE thin gold ring that leaves the bell and runs out over floor, walls and roofs (1,600 px in 3 s; it was holy.bell twice)
    ['camera', 'ring_widen', 9],
    ['ring', 1],
    ['toast', '종소리가 장미 수녀원과 잠긴 수문까지 닿습니다.', 'info'],
    ['camera', 'two_keepers', 0.9],
    ['moveActor', 'alberto', [4104, 1436], { face: [4296, 1436] }],   // (both are there by now, or the lines wait for them: he before her name is said, she before she speaks)
    ['moveActor', 'marta', [4046, 1396], { face: [4296, 1436] }],     // she walks into the bell's picture from its left edge
    ['say', 'ending.town'],
    ['camera', 'inn_window', 3.6],                // the hook for what comes after: the inn's lit window (a cut, not a pan - it is 2,200 px west)
    ['say', 'ending.feather'],
    ['camera', 'two_keepers', 2.6],               // and back to the bell, where everyone stands, for the end
    ['camera', null],
    ['lockInput', false],
    ['banner', 'clear', '달이 한 칸 기울었다', '종소리가 한 겹 더 멀리 닿는다'],
    ['prompt', 'letter'],
    ['objective', 'r1_end'],
    ['end', 'r1'],
    ['save'],
  ] },

  // ═════════ 쓰러졌을 때 · 다시 일어설 때 ═════════
  { id: 'ev_dead', minute: 'any', on: 'hero.dead', once: false, steps: [
    ['banner', 'dead', '촛불이 꺼졌다', '종이 울린다. 다시 일어선다'],
  ] },
  { id: 'ev_retry_boss', minute: 'any', on: 'hero.respawn', if: ['done:ev_boss_intro', '!queen_sent'], steps: [
    ['say', 'retry.boss'],
  ] },
  { id: 'ev_retry_1', minute: 'any', on: 'hero.respawn', ifAny: ['!done:ev_boss_intro', 'queen_sent'], steps: [
    ['say', 'retry.line'],
  ] },
  { id: 'ev_retry_2', minute: 'any', on: 'hero.respawn', if: ['done:ev_retry_1'], steps: [
    ['say', 'retry.again'],
  ] },
];
