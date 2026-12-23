# HILL log
- 04:57 UTC start (time box 110 min, to about 06:47)
- 05:01 UTC HANDED OVER (steps a, b, c): src/v2/char3d/standins.js (modelOf, STAND_INS, READY, isStandIn, standTint) · src/v2/world/live.js (PARTS_LIVE=false, finishLists, changingBoxes, partBox, flagOn) · src/v2/world/lab2.js = AREAS.lab2 (flags lab_door, lab_thorn; validate 0 errors, 7,281 tris, 5 draws) · src/v2/env/props7.js first pieces · game/area.js hands lightables, stands, wind, stilled, mirrors, changing into W.
  LANTERN: the solid box of a thorn hedge is today a stage blocker: find it by `b.part === id || b.part?.part === id` (id = the lightables row's id = the changing part's id, lab: `lab_hedge`); if you find none, make one from the row's `box`.
- 05:09 UTC HANDED OVER (step 1, long before minute 45): rosehill_now/_past open and walkable, every id of the block in place (`src/v2/world/rosehill.js`); STUBS convent.js, inn.js; graveyard side gate + `to_rosehill` + `side_gate` with p2_open; `st_deep` in eshville_past with p2_open; `to_inn` in eshville_now with sera_joined (row carries `oneNight: true`: no twin of it in 1697). world_validate ALL OK in every state.
  LANTERN: enemies' rows carry optional `wave` (0 = absent) and `from` ('parapet' 'road' 'hedge_l' 'hedge_r' 'alley'), handed on in stage.spawns; groups all `wake: 'trigger'`.
  STORY: actors' talk keys: sister.watch, agnes.gate (when gate_held), sera.wall (when sera_convent). Rename as you like, tell me.
- 05:19 UTC step 2 (the hill, both nights) stands in its second form: road, bank, crag, bridge / stumps, limewashed wall with clay tile, rose gate, hedges, thorns, lamps, the house behind, red moon (tonight) / pale moon (1697) in the north-east. Static 48,580 (now) / 50,021 (1697) triangles, 21 world draws. Looked at 6 + 6 pictures at the game's camera.
  DEPARTURES so far: shared kit files got additive lines for the new ground `sod` (env/mats.js, env/ground.js HARD, env/life.js SOFT + `grow.roads`), no old area names it; validator: `lockAt`, `oneNight`, `apart` (a figure the hero never reaches).
  FOUND: game/index.js sky block: an area whose sky has NO tint gets a plain gradient over its picture (the `else` belongs to the tint `if`). The hill gives a weak tint, so nothing is needed; whoever owns the block may set it right.
- 05:30 UTC validator rules of sheet 10.1 in (new `src/v2/world/lists_check.js`, tried with 10 broken copies of lab2: each caught) · a thorn / fog / stopped row with a `box` shuts the way by itself (`part` = its id) · new `tools/v2/world_gorge_test.mjs`: 7,680 runs with jump and air roll tonight, 0 reach the far bank (furthest 236 of 270) · world_validate every state ALL OK · folds written, --check ok · world_verify_node hill + lab2 ALL OK (hidden 0.4–0.6 %, 2.3 % with the gate open) · world_check fold_open for the hill's 5 states + lab2's 2: ALL OK, 49,751 / 49,947 static triangles, 20 static draws, 24 draws, textures +2.7 MB over the test route, 0 page errors, bot through every exit · chapter_reach prints as before (only the count of person x spawn pairs grew).
- 05:33 UTC sheet blocks 10.1 and 10.8 copied into AREA_FORMAT §17 and ENV_KIT §27, with an "as built" part each; piece2_sheet_check OK · chapter bot from the save after ev_gate_now through the graveyard of both nights to ev_edmund_grave: helps 0, failed beats 0, page errors 0 · eshville and graveyard print in world_verify_node what 3cbf713 printed in every old state; with p2_open hidden 8.1–9.4 % (limit 11) and 10.4–11.8 % (limit 14).
- 05:39 UTC LOOK: twenty-two places looked at in both nights at the game's camera, large. The three weakest made better: (1) 1697's four bare trees are now apple trees with fruit, an orchard stands on both sides (new piece `appletree`); (2) behind the open gate there was a blank wall: now the road goes on to a door of the house (lit in 1697, one leaf broken tonight); (3) the empty land beyond the walls: hedgerows and bushes; also the thorns no longer curl in rings, tonight's hedges are dead wood with thorns, the two puddles hold the red moon. Static 50,355 (tonight) / 59,494 (1697). look_read 16 stills: hero lit/around 1.66–3.88 (aim 1.6).
- 05:45 UTC thornhedge rewritten (crooked stems and woven runners instead of hollow arches; every phase 0..1 can be drawn; withered stumps at both ends when open). LEFT FROM CHAPTER 1: (a) dark oval at the front of the square: DONE (that puddle is taken away, both nights) · (b) moss at (1640, 262): DONE (sticker taken away) · (c) roof slab at (4200, 1330): LOOKED, LEFT: it is the near house's roof; the camera of `church` stands in front of that house, so only a chunk hidden by section could take it away, and Eshville is at its 32 static draws. The hero is never covered by it. Eshville tonight 74,259 static triangles (was 74,427).
- 05:52 UTC correction to the 05:39 line: the pictures of that round were repeats of about eight places; a last round added four more (`560,760` `330,1000` `320,1560` `900,1700` and `620,1430`), both nights. A picture asked for at (1080, 480) falls: that point is beyond the lane's shut border (x 1000), not a place he can reach. Final re-checks: validate, folds, world_check 7 areas, verify (graveyard_past, hill, lab2), gorge, chapter_reach, story_check OK.
- 05:56 UTC look_read again (lowest 1.65; two stills of 1697 fail the edge test) and the chapter bot again after the last change: helps 0, failed beats 0, page errors 0.

## REPORT

HILL, round 1: finished at 05:57 UTC (box to 06:47). The tree loads; PIECE untouched.

BY STEP
- a, b, c (stand-ins, live.js, lab2): DONE, 05:01.
- 1 (ids, stubs convent_* and inn_now, to_inn, registries, validator rules of 10.1): DONE, 05:09 and 05:30. New world/lists_check.js: 10 broken copies of lab2, each caught.
- 2 the hill, both nights: DONE. 4 side gate, st_deep: DONE. 5 triggers, far spawn, talk spots: DONE.
- 3 what lies beyond: PART. Roofs, chapel, firs, ridge, hedgerows, 1697's orchard and the moon in the north-east stand. Eshville's lights are cut: the camera never looks south.
- Chapter 1 leftovers: dark puddle and moss in Eshville taken away, both nights. Roof slab at (4200, 1330): LOOKED, LEFT. The camera stands in front of that house; only hiding a part by section would help, and Eshville is at 32 static draws.
- Docs: AREA_FORMAT 17, ENV_KIT 27.

NUMBERS
- Static triangles: hill 50,355 tonight, 59,494 in 1697 (aim 60,000, limit 65,000): about 5,000 left in 1697. 20 static draws. In my stills: up to 40 draws of 42, 269,000 triangles with bodies of 290,000. lab2 8,705. Eshville tonight 74,259 (was 74,427).
- world_validate: every state OK. Folds --check OK. world_check fold_open, 7 areas with all states: OK.
- Hidden hero: hill 0.4-0.6 %, gate shut or open. Graveyard at most 10.5 / 12.1 % (limits 11 / 14).
- world_verify_node: my full run hit my own time limit in graveyard_past; the rest ran separately (graveyard_past, hill, lab2): OK. The full run at 05:28 was OK.
- Gorge: 7,680 runs with jump and roll tonight, none crosses (furthest 236 of 270). In 1697 he can jump it beside the bridge: harmless.
- Old areas as JSON against 3cbf713, without the new flags: all equal at 05:29. Now Eshville differs in every state by the two stickers.
- Chapter bot, graveyard to ev_edmund_grave: helps 0, page errors 0. Run again at 05:55, after the last change.
- look_read, run again at the end: lowest 1.65 (aim 1.6). Two of eight stills in 1697 fail its edge test (1.11 at the default spawn, 1.15 at the rest).
- piece2_sheet_check OK (05:33), story_check OK.

LOOKED AT: about twelve places in both nights, large. Made better: bare trees of 1697, blank wall behind the open gate, empty land beyond; also the thorn hedge. Not looked at with enemies fighting. Owner sheet: /tmp/claude-0/v3d/p2/hill/owner_hill.png.

DEPARTURES: additive lines in env/mats.js, ground.js, life.js (ground `sod`); area words lockAt, oneNight, apart, enemies' wave / from, grow.roads; sky assets/bg/hub.webp from the 2D game (in ship_add.txt).

EDIT NEEDED, src/v2/game/index.js line 456: `else { const g = x.createLinearGradient(0, 0, 0, 512);` -> `if (!im && !W.sky.dark) { const g = x.createLinearGradient(0, 0, 0, 512);`. Today the gradient covers every sky without a tint, dark ones too, so this changes the ossuary's sky in chapter 1: look before and after.

NEXT LANES
- Talk spots, 260 px free to the south: sister_watch (640, 990), agnes (620, 2010), sera (550, 1960). Talk keys: sister.watch, agnes.gate, sera.wall.
- LANTERN: a hedge's solid box is a blocker, `b.part === id || b.part?.part === id`. Groups wake by trigger; the rules must read `wave`.
- ENGINE: changing parts are baked until PARTS_LIVE; thornhedge can be drawn at any phase.
- CONVENT-A can use from props7: lime walls, claytile, tilecope, rosegate, roseclimb, hanglamp, oakgate, tallmirror, lanternstand, prayercandle, gardenhedge, thornhedge. farconvent shows the outside to match.

STILL NOT GOOD: tonight's far meadow is very dark; kerb stones and firs are plain; the nuns and Agnes are stand-ins.

FOR THE OWNER
수녀원으로 올라가는 언덕을 1697년 그날 밤과 오늘 밤의 두 모습으로 만들었습니다.
그날 밤에는 다리를 걸어서 건너고, 오늘 밤에는 다리가 무너져 있어 채찍을 고리에 걸어 건너갑니다.
수녀원 안은 아직 빈방이고, 수녀들은 임시 모습으로 서 있습니다.
