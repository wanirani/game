# FORGE-B
- 16:34 started; read build_common, round3, brief, forge_a.md, sheet, forge.js, forge_dress.js. Baseline pictures next.
- 16:39 in: passage wall flush at x 900 (R3 to hub one straight wall: the corner at 900,750 is gone), grate 2 (1080,710,w180) -> (1090,710,w160). Seen the bare rooms (v1): corridor, cooling, arena empty; night sky of the graveyard shows over R6/R7.
- 16:41 looked at the game pictures v2 (/tmp/claude-0/v4/forge_b/v2a..c.jpg): Bran under the gate, all extra foes, the hearth: nobody stands in a thing. Found: glowing beam over the small anvil of 1697 (slag channel behind it), row of equal small flames in the arena, black fields E of R6/R7/R5, sun marks are drawn by nobody. Next: env/forgelow.js + world/forge_lower.js.
- 16:44 wrote env/forgelow.js (firepost, farroom, furnacebed, smithstone), world/forge_lower.js (R7, R5, R6 dressed), 1697 without fire after p4_chain_cut, coal pan of the hearth, light at gate_rush and side_dead. New flag wanted: p4_furnace_awake.
- 16:52 looked at v4 (cooling, arena, corridor out, 1697 dark): Rook's wares now on a cloth, dark rock round R6, doorways closed; grate 2 is 1095 w150 (120 free from the wall at 900).
- 16:55 balance measured -> tune.md. Lights, pools, shadows and marks now carry their chunk (env/build.js, forge.js): index.js must leave out those of hidden chunks (exact edits in the REPORT).
- 16:59 proofs running; AREA_FORMAT 18.9 written; west_now/past has 2 validator errors each (not mine: enemies 8 and 9).
- 17:01 look_read 1: hunter 1.61-4.11 everywhere, foes gate 1.29, side 1.34, 1697 anvil 1.34 (floor behind them too bright): moon patch, side gate lamps, furnace light of 1697 lowered; measuring again. gareth_look --full: page errors none.
- 17:03 gorge test hung at the end of the cooling rack (straight in from the corridor door): rack 300 -> 250 wide, solid now 2210..2462. Foes after the second look_read: gate 1.45, side 1.52, anvil of 1697 1.43.
- 17:07 grey test: hub and rail looked alike -> cold lamp at the bell of the hub, one strong grate at the rail. Fold row k_soot (mats.js, folds.js): two draws less at the rail. gareth_look --full (chop, charge_s, rim) looked at: purple and red marks read on the floor, one red mouth. Inn looked at: good.
- 17:17 final proofs: gorge test ok (six new walks along the west wall of the passage), forge_rules 173/0, reach ok, folds ok, look_read done; world_verify_node running. p4_furnace_awake is in p4_events.js and p4_tables.js already.

## REPORT
FORGE-B REPORT (17:29 UTC)

FIRST LIST
- DONE: Bran, gate, extra foes, hearth: looked at, nobody stands in a thing.
- DONE: west wall of the passage flush at x 900; six walks along it added to world_gorge_test, none hangs.
- DONE: draws at the rail 33 -> 31 (limit 32): fold row `k_soot` in env/mats.js. Seat and stacked stones darker. Coals beside the 1697 anvil: small lumps.
- PART: black wedges. Closed by rock behind rooms; small ones remain (see NOT GOOD).
- PART: foes under 1.6 (look_read): gate_rush 1.20 -> 1.53, side_dead 1.40 -> 1.61, forge_dead 1.32 -> 1.51.
ROOMS
1 Arena DONE: one red mouth, cold floor, black furnace that wakes by `p4_furnace_awake`. In the hall look_read gives the hunter 2.24 and a skeleton beside him 2.28; the tool does not measure the captain, I judged him by eye in gareth_look: crimson on cold floor, readable. World part of the view 22,298 triangles (limit 46,000).
2 Corridor DONE: lit by its vents, dark with p4_corridor_out.
3 Cooling room DONE: two basins as lamps, sword rows, Rook's cloth.
4 Forge of 1697 DONE: things seen through both side doors, dark state after p4_chain_cut.
5 Inn: looked at, good, not touched.
6 Osvin's stone and warm light DONE.
7 Grey test DONE: hub and rail looked alike; hub now has a cold lamp at its bell, rail one strong grate.

NUMBERS (tools/v2)
- world_validate: FAIL, 4 errors, all in west (below); forge 0. world_check --areas forge_now,forge_past: exit 1 for the same 4, forge parts ok.
- world_folds --check, world_gorge_test, chapter_reach: ok. forge_rules_test: 173 passed.
- world_verify_node --areas forge_now,forge_past: ALL OK, hidden cells at most 3.5 % (limit 4).
- look_read: hunter 1.61 to 4.11 everywhere. World triangles at most 40,232 (limit 60,000), chunk `deep` 13,153 (limit 14,000). Texture memory 119.4 MB tonight, 113.6 in 1697 (aim 110: NOT met).
- balance3d, 20 seeds: all fights won 100 % except road with armour 95 % and THE CAPTAIN 80 % (limit 95), 152 s (aim 170-210). Many others end a third too early. Table in logs/tune.md; no number changed.
After world_check, chapter_reach and the brief's four pictures I lowered three lamps in forge_dress.js (light only); the other proofs were run again after that.

LOOKED AT: the brief's four views, about 30 more on fold_open, three acts of gareth_look --full (charge_s, chop, rim). Purple lanes, the red fire line and the orange fire strip read on the floor. My own pictures leave out marks and lights of hidden rooms: they show the game AFTER edit 1.

DEPARTURES: the red strip 120 wide was judged on the captain's own marks, not on a separate strip. `arena_fire` 1080 -> 400 wide, at the furnace mouth. Fewer than forty swords. MOVED over 40 px: nothing of the plan (grate 2: x 1080 -> 1095, w 150).

EDITS NEEDED
1. src/v2/game/index.js, else stains and red pools of the hub hang over the arena. After `const d = D[i];` (1683) add: `if (this._hide !== null && d.chunk !== undefined && this._hide.includes(d.chunk)) continue;`. The same with `p` after `const p = PL[i];`, with `s` after `const s = SH[i];` (both in _decals) and after `const s = G[n];` (_glows).
2. src/v2/world/west.js: west_now enemies[8] grave_ghost (840,640) not reachable; west_past enemies[9] plague_corpse (1070,1300) inside a wall or prop. Both also with p4_slab_over.
The flag p4_furnace_awake is already in p4_events.js and p4_tables.js.

CONTRACT: AREA_FORMAT.md 18.9. Lights and marks in the forge carry `chunk`. Baked lights change on entering again, not when a flag is set. New: world/forge_lower.js, env/forgelow.js.

STILL NOT GOOD: two foes just under 1.6; a small black box left of the cooling room seen from the rail, and one above the guard room door; the east door of 1697 is a narrow dark gap.
NOT MEASURED: frame times; play through the story; the furnace waking inside the real fight (seen only with the flag set); world_verify_node for the other areas (stopped unfinished).

대장의 방은 이제 차가운 쇠빛 바닥에 붉은 화로 하나만 타올라서, 붉은 갑옷의 대장이 바닥과 뚜렷이 구별됩니다.
불길 회랑은 주황빛으로, 그다음 식힘방은 물에서 올라오는 푸른빛으로 꾸며서 방마다 분위기가 다릅니다.
대장과의 싸움은 자동으로 스무 번 겨루게 했을 때 열여섯 번만 이겨서 아직 어려운 편이고, 화면에 다른 방의 얼룩이 비치는 문제도 한 군데 더 고쳐야 합니다.
