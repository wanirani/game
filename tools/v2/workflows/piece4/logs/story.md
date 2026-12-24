13:16 STORY started, read build_common, round1, brief
13:21 step 1 DONE: piece2_tables.mjs --piece 4 writes area + own place of the bells, tables.variants (in front of smith_son.smithy; for older keys P4_FRONT, laid in by data/index.js), mood of ev6_let_go in the sheet. Piece 2 tables byte-equal (--check ok).
13:21 step 2 DONE in run.js: callLevel n who -> state.callLvs, steps hold / heldBy / reliefTell. index.js (overlay, front, laugh) goes in with the tables.
13:26 step 3 in the tree: p4_tables.js, p4_dialogs.js (90 talks, 201 pages), p4_events.js (94 sequences: the 93 rows + ev6_fire_waits), index.js (overlay, front, laugh). piece2_sheet_check --piece 4: rows 94 of 94 as written, 206 lines word for word; only WEST's 4 exits missing.
13:39 steps 4 and 5 in the tree: tools/v2/story_walk4.mjs (22 walks each in the cut and the full version; the search: 3818 / 3434 states, 0 without a way on, 0 presses with two answers) and story_check.mjs --piece 4 runs both. story_check --piece 4: OK 0 errors.
  FOUND by the search: a load in the middle of a relief (he lies empty, the flag does not stand) is a dead end unless the host tells play.relief again after a load (1486 stuck states without it). Edit for HOST in the report.
13:42 FOR HOST, WEST (needed on the main road): the hot spots anchor_forge and oath_answer lie on ONE spot of forge_past, and people.js:85 makes every spot `on: true` for good: hidden / hideActor / showActor / until do not reach hot spots today. The first of two equal ones wins, so 「답한다」 could never be pressed. The story is safe now either way (row 95 ev6_oath_rope: the rope runs the oath too; ev6_answer hides anchor_forge), but the label is right only when spots obey hidden, sc.hidden, when, until, state.
  osvin_stone stands in forge_now before he has rung: the sequence is silent then; the spot should get `when: 'p4_osvin_rung'`.
13:44 step 6: fixtures/piece4_ids.json (frozen: false; sheet_check --piece 4 --write-ids writes it) and story_piece4.json; story_check compares both.
13:46 step 8 begun: 7 objectives ended without a verb (「마당의 종에서 그 밤으로」) and are whole sentences now, in the sheet and the tables; ev6_waits outside the inn gives the goal see_hadwin; between the five bowls and Bran's post the inn's table answers with Marta's old line.
13:47 step 7 DONE: DATA_FORMAT.md section 16 and its line under 바뀐 것; sheet 10.2 names the api calls. Step 8 read to the end: no other line breaks the rule.
14:00 proofs run again, all as in the report

## REPORT
STORY, 13:16-13:59 UTC. All of chapter 5 is in the tree as data and walked in Node; no dead end found by the search.

BY STEP
1 Tool DONE. 2 run.js + overlay DONE. 3 Tables, words, sequences DONE: 90 talks, 201 pages, 95 sequences (93 + 2 new). 4 One answer to every press DONE. 5 story_walk4.mjs DONE. 6 Fixtures DONE (piece4_ids `frozen: false`: set true at the first owner app). 7 DATA_FORMAT 16 DONE. 8 Words read DONE, 7 lines mended.

PROOF
- story_check --piece 1, 2: 0 errors, equal to fixtures. --piece 4: 0 errors. --piece 4 --strict (13:50): FAILS with 9, all things others still owe (below).
- piece2_sheet_check --piece 2, 4: every line holds (95 of 95 rows, 206 lines word for word). piece2_tables --check 2, 4 ok. Fonts --check passed. piece_open 1,2,4: ALL OK, 0 console errors.
- story_walk4: 24 walks each for cut and full, all reach card r4. Search, grip forged or not: 11,451 (cut) / 10,299 (full) states, 0 without a way on; 20 of 20 presses, 0 double answers. Same 0 with --bran-bells, --old (30,526 / 25,759 states) and with the door corridor -> cooling room open.
- The search can fail: without the host telling a relief again after a load, 1,486 states were stuck (tried in the smaller first search).

LOOKED AT: the main road printed with its words (`story_walk4.mjs --story`, also --cut). The goal is clear at each step.

LIMIT: the search runs on MY MODEL of doors, bells and movers (EDGES / EXITS / BELLS in story_walk4.mjs), not on the built areas. I compared only `shutIf` of the exits and hub bell with west.js / forge.js / eshville.js: equal. Who changes a way changes the model.

DEPARTURES (sheet corrected too)
- ev4_talk_hadwin gets `!p4_open` instead of the brief's ifAny (else two answers); its words are variant hadwin.smithy.grip.
- ev4_inn_again: `!p4_inn_night_2` + ifAny [`!p4_hammer_home`, `done:ev6_inn_night`].
- New rows: 94 ev6_fire_waits (corridor end before Loren and Markus are relieved), 95 ev6_oath_rope. Row 66 needs both flags; 78, 81, 82, 85 have new conditions.
- ev6_waits gives the goal see_hadwin outside the inn.
- 7 goals ended without a verb and are whole sentences now: yard_to_past, yard_back, gate_to_past, hub_back, chain_to_past, carry_hammer, anchor_to_now.
- story_check: bran.sun counts as a scene's bubble, not as an unplayed talk.

EDITS NEEDED
- HOST storyhost.js:25: after `boss_gareth: 'boss4'` add `, boss_captain: 'boss4', dawn_road: 's05'` (else both `music` steps are silent).
- HOST/ENGINE: api `hold(opts, done)`, `reliefTell(opts, done)`, `heldBy(opts|null)` were not in storyhost.js at 13:58; until then these steps pass at once. From heldBy on the attack button belongs to the scene.
- HOST: wake chain_waves when done:ev6_chain_talk & !p4_chain_cut; a load with p4_gareth_knelt and without p4_gareth_sent finds him kneeling; great blow full at ev6_road_dead. I saw none of these three in src/v2/game.
- WEST / later lanes: groups rolf_again, road_dead; trigger inn.post; people with talk bran.cooling, bran.village, bran.inn. UI: icons firepot, hammer.
Already done by HOST and WEST: relief told again, hot spots obey hide/show/when, osvin_stone, journeys by `area`.

CONTRACT: DATA_FORMAT 16. Flags on the main road: p4_open, pot_given, slab_over, hall_thaw, seat_stone, clasp_set, bran_free, rolf_sent, ian_sent / dit_sent, scale_open, bern_sent, chain_cut, hammer_lent, loren_sent / markus_sent, corridor_out, (cool_open optional), gareth_knelt, gareth_sent, osvin_rung, forge_rung + bran_joined, hammer_home, inn_night_2.

NOT GOOD YET
- After a crossing two banners 「오늘 밤이 달라졌다」 come in one tick.
- Dit relieved before Ian still hears 「형을 따라가시오」; it would need a new line.
- rook.forge has no words in the sheet (neutral line).

NOT MEASURED: no scene of chapter 5 played in the page (piece_open only opens the game); no timing of talks; film marks; how the words sit in the boxes on a phone.

브란 편의 대사와 사건 순서를 모두 게임 자료에 넣었습니다.
컴퓨터로 갈 수 있는 길을 모두 따라가 보았고, 이야기가 막히는 곳은 나오지 않았습니다.
아직 실제 화면에서 장면을 재생해 보지는 않았고, 일부 싸움과 인물은 다른 작업에서 마저 넣어야 합니다.
