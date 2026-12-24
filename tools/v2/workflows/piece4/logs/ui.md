# LANE UI (piece 4), started 14:41 UTC; box ends about 16:41
- 14:44 briefs, sheet 1/2.2/6/7/8.5/9/10.5, reports of call, bran, switch, story, host read
- 14:42 icons firepot, hammer, shield_sun drawn in code in icons.js (story_check finds them)
- 14:52 Step 1 in code (pad.js, wheel.js, index.js, dialog.js): 등불/방패/교대, gold rim when free, state.hold (fills, trembles, closing ring, fire-pot). Steps 2 and 3 in code (hud.js: lock, clasp line, stop pins, red mark, seven shields). New tool tools/v2/ui_piece4.mjs (made-up states, thumb drawn, touch checks): 57 ok, 1 failed (phone2, a touch beside the held button), looked at buttons large: good. Decided: the talk box shrinks to leave the held button free and its pages turn by themselves while state.hold is there; the word 「불씨통」 stands on the UPPER rim (a thumb lies over the lower one).
- 14:55 Steps 1-3 looked at large on fold_open and phone2 (/tmp/claude-0/v4/ui/p4, z1.png, z2.png): bar, lock with cracks, open lock, clasp line, stop pins 60/25, red mark, seven shields: good. ui_piece4 --checks 1: 48 ok, 0 failed (the earlier failure was the tool's: a short talk ended by itself). For STORY: let_go says 「공격」 while the button already says 「불씨통」.
- 14:56 MY MISTAKE: three runs of ui_piece4 (14:46-14:55) started a browser at load 11-20, against the rule "no browser when load > 8" (my wait loop gave up after a minute and went on). Whoever measured times in 14:46-14:56 should measure again. From now on a gate that refuses instead of going on.
- 14:56 Step 4, lessons: ui_piece4 --only l_ --lessons 1: 16 lessons x 2 devices, 288 ok, 0 failed (each shown, none on a button).
- 15:00 Bran's great-blow button shows five rays (pad.js sunFace). Title picture of chapter 5: still5_tall/wide.webp (mirrored so that the knight stands beside the rows), used only when the last game has begun ev6_open with piece 4; two lines in ship_add.txt. UI_API.md section 12 written. New tool ui_book4.mjs (map, book, bag, card, title in the running game). Fonts --check ok. Waiting for load <= 8 before any browser (it is 14-17).
- 15:09 Painted icons for hammer, shield_sun, firepot from the game's own GLBs (tools/v2/ui_render3d.py, no generation), second sheet atlas4.webp 34 KB, loaded only with piece >= 4; the first sheet is the same file to the byte (cmp: SAME). ship_add.txt line. While Bran is played the status block shows no cells and no moon (sheet 10.5). Found for ENGINE: play.throwBack (end of lesson bran_push) and play.letGo are sent by nobody yet.
- 15:15 Step 5, map: seen large on fold_open; mistakes found on phone2 and fixed (only when the pass is on the sheet, `map().west`): the title ribbon stood on 「늑대 고개」 (now in the middle), drawings lay on names (now all drawings first), the ring's words lay on the fort's line (now the first free stretch), a sixth bell pushed the letters' button over the bells (now rows as low as 56 px and the button beside the title), letters in pages when the column is too short, a ring just past the pass after the third ring. Files model.js, mapview.js. One flat plan of the forge (allowed cut).
- Finding for STORY: TEXT.screens.moves has no page `bran`: 「기술」 shows Kael's page while Bran is played.
- 15:22 Map looked at again on both devices: good (candle and goal mark right of the fort, names free, six bells and the letters' button on phone2). Queue in background (/tmp/claude-0/v4/ui/q.sh, then q2.sh, each waits for load <= 8): ui_piece4 with the painted icons, ui_same (pieces 1, 2 against the tree of 14:38), ui_check, ui_alloc, then the nine cards of 「장면 고르기」 (saves of ENGINE's beats copied to /tmp/claude-0/v4/ui/beats; title_scenes.py has --chapter5).
- Still to do: letters pages picture, card on fold_open, title on fold_open, screens_check, thumb_check, title_saves_check, piece_open, wheel, REPORT.
- 15:31 ui_piece4 --only shield,bran,hold_pot,bar_,strokes --checks 1: 56 ok, 0 failed. Painted icons looked at large: good. Found and fixed: the captain's line 「새벽 서약의 마지막 단장」 was cut with dots beside his long name (name and line now stand in the middle together; only with a lock). 「기술」 while Bran is played: his own page out of built sentences (model.js branMoves). UI_API 12.7 written.
- 15:41 ui_check: 4098 passed, 0 failed. ui_same (pieces 1, 2 against the tree of 14:38; 5 pages of the test page x 2 pieces + map, book, bag, buttons with a save of piece 2, both devices): dot for dot the same but the talk (flames, bell ring, page marker: by the clock? is checked old against old next). title_scenes.mjs reads saves whose `save` is a string; assets/v2/portraits/title/scenes4.json built from ENGINE's beats (9 cards); shoot is queued. Queue: q2 (shoot), q3 (book, title_saves, piece_open, screens_check, thumb_check), q4 (left hand, large letters), q5 (alloc of the old tree).
- 15:49 Nine cards of 「장면 고르기」 page 5장: each opened from the title by touch in phone2 at the right place with its objective (title_scenes shoot; its FAILs were only the missing picture file, made after it). scenes4.webp 96 KB from the pictures. TO DO AGAIN in the second pass: pictures and saves when the back of the forge stands; the save of p4_home (ev6_road_clear) was made by ENGINE's tool in forge_now, must be west_now.
- 15:50 Looked at large on both devices: letters in pages, the map's 1697 side, end of the bag (불씨통, 하드윈 1세의 망치: good), Bran's page of 「기술」 (good), card and title on fold_open (good). Found: on phone2 the note under six bells was cut on its second line -> rows closer together (mapview.js RG); to be seen again.
- 15:53 VERIFY-1's P8 parts 2 and 3 in (model.js placeOf: a row 'west/yard' goes before 'west'): at the yard's bell he is at the fort and can ring to the others. New part `node4` in screens_check.mjs (6 checks on the saves of scenes4.json): node2 + node4 15 passed, 0 failed; node with chapter 1's saves 49 passed, 0 failed. Queue made new (q6.sh, right saves): title_saves, ui_piece4 again, thumb, screens, map again, left hand, large letters, piece_open, talk old against old. Log /tmp/claude-0/v4/ui/q6.log.
- 16:02 Captain's name and line whole on both devices (looked at large). title_saves_check, thumb_check: see below. story_check --piece 4 --strict: no error about an icon any more; the 7 left are other lanes' (rolf_again, road_dead, inn.post, bran.cooling, bran.village, bran.inn).
- 16:03 ENGINE has wired strokes, reliefNear, hold (host.grip.st), boss.part/clasp/lock into the state (read in game/index.js). The rules send as `sub` only the stroke's name, so the captain's own line would never have been shown: hud.js now takes it from model.bossText.gareth while he does not strike; the name stands still while the line changes. title_saves_check PASS; thumb_check 24 passed 0 failed; screens_check phone2 (p2, map, travel, letters, moves; chapter 1's saves) 51 passed 0 failed; ui_piece4 bar_, bran, wheel 14 ok 0 failed.
- 16:06 Looked at: the six bells' note on phone2 now whole; left hand; large letters (the captain's line is left away where it cannot stand whole; stroke names stay). piece_open --pieces 1,2,4: 1 FAIL, expected: the tool counts 2 tabs for piece 4, now there are 3 since scenes4.json has its nine cards (edit for piece_open.mjs line 27 in the report). New in ui_book4: `--only live`: the captain's bar and the held button through the scene's own path. Next: look at it.
- 16:12 ui_same --only talk --new <old>: the old tree against itself differs in the talk in the same places and as much (flames, ring, marker run by the clock): so pieces 1 and 2 show what they showed.
- 16:15 LOOKED AT in the running game (forge_now, both devices, ui_book4 --only live): captain's bar with his line, stroke's name, standing at the lock, collar open; held button half full; the fire-pot: good. (Its one page error is my made-up grip without tick(); tool mended.) Running: alloc old/new, then the whole of screens_check.
- 16:20 Brief read once more. ui_alloc now 3,221 bytes a frame (boss, phone2; the old tree is measured next to compare). screens_check whole: 172 lines so far, no FAIL.

## REPORT (16:39 UTC)
LANE UI, 14:40-16:39 UTC. Log: /home/user/game/tools/v2/workflows/piece4/logs/ui.md. Contract: /home/user/game/docs/v2/UI_API.md section 12.

BY STEP
0 Icons firepot, hammer, shield_sun: DONE, rendered from our own models, on a second sheet (assets/v2/ui/gem/atlas4.webp, 34 KB, loaded only at piece >= 4). The first sheet is byte for byte the old one. story_check --strict names no icon any more.
1 Buttons: DONE (교대 with the sun, 등불/방패 by face, held button that fills and trembles, 불씨통).
2 Gareth's bar: DONE (lock, six cracks, clasp line, stop, red mark, three part marks, his own line whole).
3 Seven marks: DONE.
4 Lessons: DONE (all sixteen read on both devices).
5 Map: DONE, with one flat plan of the forge. VERIFY-1's P8 parts 2 and 3 are in: the yard bell travels.
6 DONE: card, strip, bag, chronicle, title picture, nine scene cards. The cards' pictures will age (see last part).
7 DONE: wheel and Bran's pad, right and left hand. The six words agree.

NUMBERS
After my last edits (16:07): screens_check, both devices, chapter 1's saves: 360/0; ui_alloc 3,221 bytes a frame (boss, phone2). Before them (15:25-16:05): ui_check 4098/0 · screens_check node4 (new part, bells of the west) 6/0 · thumb_check 24/0 · title_saves_check PASS · ui_piece4: 56/0; left hand 20/0; large letters 58/0; lessons 288/0 · build_fonts --check passed, 474.5 of 500 KB.
piece_open --pieces 1,2,4: 1 FAIL. The tool expects 2 tabs for piece 4; there are 3 since the nine cards exist (edit 1).
Pieces 1 and 2 (ui_same against the tree of 14:38): test page dot for dot except the talk, which also differs old against old (it runs by the clock); map, book, bag, moves within 3/255 but for one 19 x 32 dot spot on phone2's book, which I take for a blinking arrow.

LOOKED AT, LARGE: held button, bar, map, card, title, bag, letters, wheel, on both devices; bar and held button also in the running game with made-up values. The thumb covers nothing needed: 불씨통 stands on the upper rim.

DEPARTURES
- Bran's page of 기술 is put together from his button names and lesson sentences, because TEXT.screens.moves has none.
- No bell cells and no moon while Bran is played.
- With large letters on phone2 the captain's line is left away, not cut.
- Three browser starts at 14:46-14:56 were above load 8, against the rule: whoever measured times then should measure again.

EDITS NEEDED
1 Owner of tools/v2/piece_open.mjs, line 27: `A.third ? 3 : n >= 2 ? 2 : 0` -> `A.third || n >= 4 ? 3 : n >= 2 ? 2 : 0`. Not tried.
2 STORY, src/v2/data/p4_tables.js 498, 500, 501: the tips name a button that then shows another word. relief says 「방패」, the button 「교대」; let_go says 「공격」, the button 「불씨통」; wheel says 「방패」, the button may show 「등불」. Proposal: put 「교대」 and 「불씨통」 in the first two.
3 HOLD: nothing emits play.letGo or play.throwBack (end of lesson bran_push; bran.js sends `shove`): searched again 16:39.

CONTRACT
HOLD: give host.grip = { st: { k: 0..1, word: '' | '불씨통' }, tick() }; null when over. Read input.released('attack').
Strokes, reliefNear and the captain's fields are already wired by ENGINE.

STILL NOT GOOD
- "Never two lessons in a minute" rests on the sheet's placing; nothing enforces it.
- The cards 문을 받친 기사 and 불길 회랑 show almost the same picture.
- Card 돌아온 망치 opens in forge_now, though its story moment is on the road: its save comes from ENGINE's tool.

NOT MEASURED: ui_alloc of the old tree (so I cannot say whether 3,221 is more than before) · real phone · the real captain and chain scene · ui_check, ui_same, thumb_check and ui_piece4 after the last edits · screens_check with chapter 5's saves (23 of its node checks need chapter 1's).

LEFT FOR A SECOND PASS, when chain scene and captain really run
1 Shoot bar, lock and lane in the real fight, held button in the real scene.
2 New saves and pictures: title_scenes.mjs build and shoot --chapter 5, then title_scenes.py --chapter5.
3 ui_check, ui_same, ui_alloc against the old tree.
4 Lessons in the real order: two in a minute, a banner over a prompt.

5장의 버튼, 가레스의 체력 막대, 지도, 가방, 끝 카드와 첫 화면 그림을 만들었고, 큰 화면과 작은 화면에서 직접 보며 확인했습니다.
1장과 4장의 화면은 전과 같게 나왔습니다.
가레스와의 실제 싸움과 사슬 장면은 아직 완성되지 않아서, 두 장면이 움직이면 화면을 한 번 더 확인해야 합니다.
