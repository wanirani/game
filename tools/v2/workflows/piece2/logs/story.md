# STORY lane, round 1
- 04:57 UTC start; no earlier log. Reading.
- 04:58 sheet: C1-C8 written in; piece2_sheet_check: chapter 1's names frozen (fixtures/piece1_ids.json), new line 'built things mean what the sheet says'. Baseline of the story tables: fixtures/story_piece1.json (md5 a1d8bdda). HILL and LANTERN may copy their contracts.
- 05:05 steps 1-4 first cut: PIECE=1, makeStory; p2_tables/p2_dialogs written by tools/v2/piece2_tables.mjs (65 talks, 138 pages), p2_events.js 86 rows; piece 1 dump byte-equal.
- 05:06 sheet check compares the 86 rows with p2_events.js too; five faults planted (chapter 1's id, area name, a row's condition, a spoken line, a taken section): each one FAILs. HILL's areas already in: owed 78.
- 05:08 steps 5, 6, 7, 9 written (run.js can/caller/callLevel/playAs/growth, host hold/cardClosed/until/_endOf, chapter cards, piece.js, newer save in boot, title, code; music rows). Not proven in the page yet. story_check piece 1 shows 7 errors only from HILL's new areas seen with chapter 1's tables: the tool learns the piece next.
- 05:14 story_check --piece 2 walks chapter 2 in Node (story_walk2.mjs): route A, wood, nine strays, wanderers. First run: route A reaches r2 at once, both ways; the model's triggers must re-arm, sheet's reader lists have 7 slips.
- 05:16 story_check: piece 1 OK 0/0 (equal to the fixture); --piece 2 OK 0/0 both ways: route A 115/119 actions, the wood, 9 strays, 300 + 300 wanderers all reach r2; the world owes 64. storyhost._stirred: a story-woken group wakes by sight after a fall / load (else the gate of 1697 could lock). Next: browser.
- 05:21 boot plan and saves plan ALL OK (page errors 0); DATA_FORMAT 15 written; ship_add 3 tracks; piece2_saves_check.mjs: shape (a) reaches ev4_open in the page, piece 1 as today; the rest is running.
- 05:27 saves in the page: shapes a, b, c, d (tonight), place 2, place 3 by code reach ev4_open; newer saves: title, two lines, text byte-equal in all 3 places. Crossing home from 1697 not yet proven (looking).
- 05:30 FOUND AND FIXED: at a crossing section.enter came before area.enter (old night's conditions) and never again: rows 1, 7, 9, 43, 51, 77, 80 would not have played after a bell. storyhost.js drops the early one and has it said again. d_eshville_past PASS.
- 05:32 piece2_walk_page.mjs: chapter 4-5 up to the convent court plays in the page on HILL's areas (74 sequences done, 0 warnings, 0 page errors).
- 05:36 looked at 11+9 pictures of the page walk; ev4_gate_held and ev4_sera_wall got their stage walks (Sera comes out of the fog; he goes up to Agnes).
- 05:41 running the rest of the main way through the page (events told to the scene, the convent is a stub): --route.
- 05:45 PAGE: the whole main way runs to the card of r2 (Sera called; convent events told to the scene), growth 1.15 / 3.8, card put away, cards {r1,r2}. Now the way with Sera played.
- 05:47 PAGE: the way with Sera played PASS too. Fixture e_card_r2_open made; running every save again with the fixed host.
- 05:51 every saved game again with the fixed host: 90 checks ok, PASS (a, b, c, four of d, by code, e = card of r2, five newer).
- 05:53 lesson until, groups woken again after a journey: seen in the page. Now chapter 1's first 15 minutes with piece 1, then with piece 2 (section.enter after a bell is now the new night's).
- 05:57 first15 with piece 1: ALL OK, page errors 0. HILL's three talk keys got words (sheet block talk:, 3 new lines); sheet check OK, story_check 1 and 2 OK 0/0.
- 06:00 first15 with piece 2: ALL OK, 0 beats missed. With piece 1 one beat missed by the bot (walked into the tower's door); running the old tree to compare.
- 06:03 the old tree (3cbf713) misses the same beat at the same place: the bot, not the change. /dev/shm/story deleted. Last round of page checks on the final tree.
- 06:12 final checks on the last tree: all pass (numbers in the report).

## DEPARTURES
- for_the_next moved to row 52; Elise's letter `shutters` in row 42; the armour line is said only without can:armour.
- Rows 20, 23: he walks up to Agnes; Sera walks in from the west.
- THREE NEW LINES by me for HILL's talk keys (sheet, [talk:...]): sister.watch after the bell hangs, agnes.gate (shortened from a sheet line), sera.wall. The owner may want to read them.
- Sheet health now LANTERN's: nun 84, maid 220. gate_corpses left at 8.
- Groups woken once by an ev4_ scene wake by sight after a fall or journey.

## REPORT
STORY, piece 2, round 1: 04:56 to 06:12 UTC (box to 06:56). PIECE is 1. I committed nothing.

BY STEP
Sheet check with planted faults DONE (5 of 5 fail). 1 switch, 2 tables, 3 words, 4 the 86 sequences, 5 runner, 6 host, 7 newer save, 8 four shapes, 9 music + ship_add: DONE. DATA_FORMAT §15 DONE. Nothing cut.

NUMBERS (final tree)
- story_check piece 1: 0/0, story object equal to the fixture. --piece 2: 0/0, Sera called and Sera played; main way, wood, 9 ways off the route; 300 + 300 wanderers all reach r2.
- piece2_sheet_check OK, fonts --check passed, title_saves_check PASS, game_story boot (before the last host edits) and saves ALL OK.
- piece2_saves_check (new, page): 90 ok. Finished chapter-1 saves (card open, dismissed, APK 12, four places, place 2, a code) reach ev4_open and do not repeat it; with piece 1 they stay as today. A newer save goes to the title with the notice, stored text identical, in all 3 places.
- piece2_walk_page (new, page): PASS from ev4_open to the card of r2, both ways, 0 page errors. The TOOL travels, presses hot spots and fells groups. Convent and inn are stubs: their events were told to the scene, not played.
- first15: piece 2 missed 0 beats. Piece 1 missed the last one (bot walks into the belltower); tree 3cbf713 misses the same one.

FOUND AND FIXED: after a bell, section.enter reached the story before area.enter and never again, so chapter 4 did not open when he came home from 1697. Host fix, piece 2 only.

LOOKED AT: ev4_open, forge, hill, gate, Sera at the wall, card of r2, chronicle. Convent scenes only on an empty floor. No fight.

DEPARTURES
- for_the_next moved to row 52; Elise's letter `shutters` in row 42; the armour line is said only without can:armour.
- Rows 20, 23: he walks up to Agnes; Sera walks in from the west.
- THREE NEW LINES by me for HILL's talk keys (sheet, [talk:...]): sister.watch after the bell hangs, agnes.gate (shortened from a sheet line), sera.wall. The owner may want to read them.
- Sheet health now LANTERN's: nun 84, maid 220. gate_corpses left at 8.
- Groups woken once by an ev4_ scene wake by sight after a fall or journey.

NEW FORMS (DATA_FORMAT §15)
- Steps: ['caller', id|null], ['callLevel', n], ['playAs', 'sera'|'kael'] (waits for done; false = go on). Condition can:<word>. Lesson until 'play.light:mirror'. moveHero {cap: 0, open: 'walk'}.
- Events: play.<name> with one plain object {id, kind, group, n}: light lightCount lightClear blown stilled stilledHit stilledClear bossClamp bossBind bossUnbind noBell tie. card.closed {id}.

ENGINE MUST
- Add api caller(id), callLevel(n), playAs(id, done); set host.cans.playAs / .armour = true when built. After every new Sim and flag change read host.growth() {temper, resoMax} and host.called() {caller, level, hero}.
- Raise lightClear / stilledClear again after a load. Emit boss.phase {boss: 'elsebeth', phase: 'kneel'|'sent'}. Someone must wake group `bride`: the story does not.
- Read tables from host.STORY, never text.js.

THE WORLD OWES (story_check --piece 2 lists 60; --strict = error)
- convent_now triggers: hedge.near court.enter cloister.enter corridor.gap corridor.east chapel.enter stilled.enter door.guard bride.enter. Hot spots: sign.ward chapel.case door.mirror anchor.ring.
- convent_past triggers: ward.burst grille.near table.past. Hot spots: door.grille, chapel.shutter (ids shutter_n, shutter_s), chapel.case, mirror.prop, anchor.ring.
- Groups: court_well cloister ward_dead corridor_maids chapel_bats_n/s mirror_maid_past chapel_weep_1/2 chapel_door door_guard.
- Spawns: mark_altar mark_table mark_mirror mark_anchor. Ids: reliquary, anchor_bell.
- inn_now: inn.table. Models: agnes nun nun_young elsebeth camilla. ui/icons.js: stone_block wood_block lantern.

STILL NOT GOOD
- ev4_open and ev4_temper_home: the bell's iron fence crosses the lower half of the picture (STAGE).
- Label 「세라의 지팡이」 is 6.5 wide, panel made for 6: not looked at on the narrow screen.
- Films agnes_gate and forge_chest do not exist yet; the plain camera stands in. ev4_inn_night_1 uses chapter 1's film `table`: almost black in the stub inn, look again when it is built.
- Nobody has played chapter 2 by hand or bot.

1장을 끝낸 저장은 시험판에서 도움 없이 2장 첫 장면으로 이어지고, 지금 앱에서는 예전과 똑같이 움직입니다.
2장의 대사와 사건은 처음부터 끝까지 이어지지만, 수녀원 안은 아직 빈방이라 그곳의 사건은 도구가 대신 일으켜 확인했습니다.
더 새로운 판에서 만든 저장을 옛 앱으로 열면 안내 글이 나오고, 저장은 한 글자도 바뀌지 않습니다.
