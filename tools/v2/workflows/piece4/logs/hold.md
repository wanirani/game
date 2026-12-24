# HOLD (round 3)
- 17:18 UTC start. Read common, round3, brief.
- 17:20 written: src/v2/game/grip.js (the hold, new file, host.grip; storyhost.js: import, locks()), index.js: play.throwBack (event shove 'thrown'). tools/v2/chapter5_hold.mjs (seven kinds of thumb in the real page), first run now. My own walk from the card stopped: VERIFY 2 walks the same way on a copy of 17:17.
- FOR STAGE: nothing to do in stagecam.js for the hold: grip.js keeps dir.gone at 0 while the button is held, so the picture of the three stays between the last word and the letting go.
- 17:26 the hold runs in the real page (picture strip /tmp/claude-0/v4/hold/h1_a.jpg looked at): camera stays behind his shoulder from the first word to the open hand, three pages, the button is his with the ring, then the fire-pot, then ember_shown. storyhost.js `_chainAnew`: after a load or a fall, in the furnace, chain_waves is woken without words (step 4).
- 17:29 ally.js: sim.restK (both callers rest half as long in the fight before the village, row 86). gareth.js: before his knee goes down he reels out from behind the anvil (GARETH's open point). chapter5_page.mjs: boss:clasp/two/three by his own rules (no 'hand' any more). chapter5_play.mjs: beats for rows 52 to 92 written, not run yet.
- 17:34 THE HOLD: all seven thumbs ok (down 6.4 s by itself, up, slips off, ten presses a second, never, late, pause open and shut): node tools/v2/chapter5_hold.mjs --save <ev6_stroke_2>. Rules 173/0, 350/0, story_check 4 OK, refs OK (inn.post is there). Now the beats 51 to end4.
- 17:37 beats rows 52 to 93 real up to end4, 0 errors, speakers all seen; only boss:two and boss:three still by hand (the tool). Pictures /tmp/claude-0/v4/hold/b.
- 17:38 verify2 V2 mended (index.js _guests: Bran under the gate can be attacked again until p4_bran_free). V1 is one edit in stagecam.js (STAGE's file).
- 17:39 docs: ENGINE_API 16.3 (the hold, the chain's save rule, throwBack, restK, BRAN-SWAP), 16.5, 16.8; PLAY_API 21.7. Walk w1 from the rail (verify2's save, 102 of 200 health) runs: rows 52-53 by touch, 0 helps.
- 17:50 chapter5_play on foot from the rail (verify2's own save): rows 52-74 by touch, helps 0, falls 0. Cut corridor, all four suns: Bran stands after 1 to 3 presses. Captain by captainBot's five fingers on the pad: 185 s, 0 falls, 12 presses of the call, three charges met, kneels. (The first try with the common bot stood 5 min in his first part: my tool, it let the buttons go every 12 ticks.)
- 17:50 chapter5_states learns: chain (fall/load after stroke 1, 2), captain (fall/load in each part; knelt and not sent), end (card open/closed). Not run yet.
- 17:58 V7 in (ally.js round: his own box is no wall): bran 45, call 52, forge 173, play 350, all pass. Walk w1 reached ev6_post.
- 18:03 captain softer by what one blow takes (gareth.js: cut 16->14, shoulder 12->10, charge 23->20; nothing slower, health the same). balance3d --fights captain --hp 200 (his real health there; the tool's 167 is chapter 4's): 40 seeds, normal: usual 95 % won, 157 s, loses 103 %; beginner 20 % a try, with --revive 1.25 falls until he wins; story 100/88 %; red usual 73 %. By touch in the page 185 s. Tried and taken back: longer rests between his blows and a breath when the iron closes (no longer fight, only noise).
- 18:10 road_dead by touch: rules are right (her light opens the bank from every side, 11 places tried; a great blow that meets nobody is given back). My bot fired the great blow at the dead behind the fog for ever: mended (it needs a clear line).
- 18:11 road_fight by touch: 0 helps, 0 falls, 0 page errors, both calls used. So ev6_rail to ev6_post on foot: helps 0, falls 0.
- 18:17 chapter5_states chain (4), captain load (3), knelt and not sent, card open/closed: ok. The three FAILs 'captain, fall' were my test (he sleeps until the hunter is in his hall again; the test left him upstairs): mended, to run again.
- 18:20 FOUND, a real fault and not the tool's: rows ev6_captain_2 and ev6_handover_cut ("by hand" in the beats run) NEVER ran for a player. gareth.js raises 'boss.phase' {boss, phase 2|3}, index.js handed it on only as 'play.boss.phase'; the rows listen to 'boss.phase'. My honest walk w1 of 17:5x shows it too (neither row in its list; I had called it "every row 52-92 by touch": that was wrong for these two). Mended in index.js (one line in hooks.event). Beats and the captain's walk run again.
- 18:19 all 95 rows compared with what ran by touch (verify2's walk and mine): besides ev6_captain_2 / ev6_handover_cut only side talks and wait-lines are missing (once:false rows such as stroke_1 and _2 are not in that record; they do run in the beats and states tools).
- 18:24 captain walked again by touch (w9): ev6_captain_2 and ev6_handover_cut run, 161 s, 0 falls, 0 helps, 0 page errors. forge_rules 173/0, play_rules 350/0, story_check 1, 2, 4 ok. Now the full beats run, then states.
- 18:24 full beats run (/tmp/claude-0/v4/hold/a): all 98 actions to card end4, rows missing 0, by hand 0, failed 0, page errors 0. FAIL line only for two pages whose speaker is not in the picture: ev6_fog page Sera ("not there"), ev6_rail page Kael (outside). Looking at both. Beats tool now counts a row by hand as a fault.
- 18:30 chapter5_states --only captain: 7 of 7 ok (fall and load in clasp, two, three; knelt and not sent). ev6_rail's thought page shows the rows of fire on purpose (STAGE): the beats tool lets a thought in brackets pass. ev6_fog page Sera: nobody stands there who speaks (also in ENGINE's b11 and verify2's pictures, the hunter is seen instead): goes to STAGE's list.
- 18:32 verify2 F2 + F3 in ally.js: while the captain is awake the button is Bran's; the last one called stays on the button (sheet 7.2, so call_rules_test's old "back to Sera" line was turned); a brother on his knee goes before a nearer plate. New tests. call 53/0, bran 45/0, forge 176/0. Captain in Node unchanged (95 %, 157 s).
- 18:36 chapter5_states from ev6_rail: one FAIL is the test's own (it asked the done list for ev6_stroke_1, a row that may run again): mended. The rest runs.
- 18:41 BLOCKER found by chapter5_states (post_markus): the relief's picture moves the hunter 144 px up the corridor's stairs with his old height; he stands 36 px inside the steps and falls through them for ever (y 195 -> -168, again and again). Tracing who moves him.
- 18:48 MENDED in storyhost.js `_feet()` (piece 4 only; runs only when he has moved more than 40 px in one tick and no floor lies under feet + 30): he is lifted on to the stair. Cause: stagecam.js mark() looks for the floor 30 px above his old feet, relief('markus') in films4.js sends him to a stair 36 px higher. Before it a player would have lost health with every fall until he died, right after Markus. Probe: 195 -> 231, stands. Exact edit for STAGE in the REPORT.
- 18:44 WALK BY TOUCH with the mended code, one go from ev6_scale (verify2's save) to ev6_post at the inn (/tmp/claude-0/v4/hold/z): 39 beats, failed 0, helps 0, page errors 0, saves 200. post_markus fall/load: ok.
- 18:45 ev6_fog (MAIN's order): Sera steps out of her light for her words: storyhost.js seraComes(), people.js p.visit, index.js event 'light'. Pictures next. piece_open and alloc run.
- in that walk he fell once (the bot came to the captain with 12 of 200 health, no draught taken): stood up at the lift, second try won in 135 s, 0 falls.
- 18:55 ev6_fog: Sera stands in her light, face towards us (looked at large, /tmp/claude-0/v4/hold/f.jpg). `_feet()` also lets the corridor's fires begin with their pause after a picture has set him down. piece_open 1, 2, 4 ALL OK. alloc fold_open: standing 3678 bytes, fight 22362 (limit 32768). Brief read once more. Last full beats run on the final code: /tmp/claude-0/v4/hold/a2.

REPORT, lane HOLD, round 3. Rows 51-93 run to card end4. Two faults that stopped players were found late and are mended: read "FOUND".

STEPS
1 DONE. chapter5_beats on the final code (/tmp/claude-0/v4/hold/a2): 98 actions, rows missing 0, by hand 0, page errors 0, every speaker seen, ALL OK.
2 DONE. Cut corridor on foot: Bran stands on all four suns after 1-3 presses.
3 DONE. The hold (new game/grip.js). chapter5_hold.mjs, seven thumbs OK: held (pot after 6.4 s), let go, slipped off, ten presses a second, never pressed, late, pause.
4 DONE. chapter5_states --only chain: fall and load after stroke 1 and 2, all 12 foes stand again.
5 DONE. Blows softer: cut 16>14, shoulder 12>10, charge 23>20. balance3d, 40 seeds, 200 health, normal: usual 95 % won, 157 s, loses 103 %; good 93 %; beginner 20 % a try. Aim was 170-210 s: PART.
6, 7 DONE by touch: bell, oath both halves, way back, road, hammer, inn, post.
8 NOT (still picture for ember_shown: cut, as allowed).
9 DONE. chapter5_play and chapter5_states know the rest of the way.

FOUND
- Rows ev6_captain_2 and ev6_handover_cut never ran for a player: the rules' `boss.phase` reached the story only as `play.boss.phase`. The beats tool had called them "by hand" and I first took that for a tool gap; my log line of 17:50 "every row by touch" was wrong for these two. Mended (index.js), seen in play. "By hand" on the main road now fails the tool.
- After Markus's relief the picture put the hunter inside a stair 36 px higher; he fell through the floor again and again. Mended by host._feet() (storyhost.js).
- verify2 V2, V7, F2, F3 are in. F2: while the captain is awake the button is Bran's. F3: a kneeling brother goes before a plate.
- ev6_fog: Sera now stands in her light while she speaks.

NUMBERS
On foot from ev6_scale to ev6_post in one go: 39 beats, helps 0, failed 0, page errors 0. The bot came to the captain with 12 of 200 health, fell once, won the second try in 135 s (161 s in another run without a fall). call_rules 53/0, bran 45/0, forge 176/0, play 351/0, gareth_states 28 OK, seedrun 180/180, story_check 1, 2, 4: 0 errors, piece_open 1, 2, 4 OK, alloc fight 22.4 KB of 32.8. States from ev6_rail: 43 checks, 4 FAIL (2 Markus, 2 the test's own); those four pass now, the whole set was not run again. Captain states 7/7; the card open or closed, app reopened: he stands in the inn.

LOOKED AT: hold, sent, bare face, oath, road, hammer, inn, post, Sera in the fog. The bare face is good after a real kneel.

DEPARTURES
- The last one called stays on the button after a short press too (sheet 7.2); one old line of call_rules_test was turned for it.
- The captain's blows are below the sheet's table.
- No words changed.

EDITS NEEDED FROM OTHERS
- STAGE, stagecam.js mark(): `const gy = groundAt(sc.W, x, z, h.y + 30)` > `let gy = groundAt(sc.W, x, z, h.y + 30); if (!Number.isFinite(gy)) gy = groundAt(sc.W, x, z, h.y + 90);`. My guard then rests.
- STAGE, films4.js relief(): it may set him down in a fire of the corridor (3055,1696). The fire begins with its pause now; a place outside is better.
- STAGE: p4.captain_2, the anvil can stand before the captain.

FOR THE NEXT LANES
ENGINE_API 16.3 (hold, chain save rule, where BRAN-SWAP hangs in: can:playAs.bran is still false), 16.7b, 16.8; PLAY_API 21.7. tune.md has the captain's numbers.

NOT GOOD YET
- Captain 10-15 s short; most of his health goes by the great blow.
- He can be reached with almost no health.
- Bran shows his back on some pages at the inn.
- verify2: a short tap on the bell during a roll is lost (sim.js 472). Left alone: chapter 1's rules.

NOT MEASURED: a real phone, frame times, sound by ear, one unbroken walk from the chapter 4 card (verify2 walked to the rail, I from the scale room on), the walk again after the Sera edit. My browser leftovers in /dev/shm cannot be told from other lanes', so I deleted none.

5장은 이제 사슬 장면부터 여관에서 보초를 서는 마지막 장면까지 실제 조작만으로 끝까지 이어집니다.
가레스와 싸울 때 나와야 할 대화 두 개가 빠지던 문제와, 마르쿠스를 쉬게 한 뒤 바닥 아래로 계속 떨어지던 문제를 찾아 고쳤습니다.
가레스와의 싸움은 목표보다 10초 남짓 짧고 처음 하는 사람에게는 아직 어려우며, 실제 휴대폰에서는 확인하지 못했습니다.
