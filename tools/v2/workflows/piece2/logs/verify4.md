# VERIFY4 log
14:28 start; briefs, reports, worst list read (box to 15:43). A stage_lab of the main session runs (pid 11722): left alone.
14:37 HOLE FOUND by the walk: the way over the bank (steps at 330,540) went past the trigger hill_bend; 8 enemies slept on (one HELP). REPAIR rosehill.js: second box 'hill_bank' (200,640,360,90), same event and group; copy and live tree.
14:40 copy /dev/shm/verify4 with PIECE=2 (tools too: ?piece=2 taken out of chapter2_play). Node checks with the switch on: folds, validate, rules 301, seedrun 180/180, whip 82, story 1 and 2 strict 0/0, titlesaves, reach, fxlink, fonts OK. piece2_sheet_check FAILS 4 lines (STAGE's new goals, areaFlags elsebeth_knelt and side_clear are not in the sheet).
14:40 CHAPTER 1 whole, clean save to ev_ending_home with PIECE=2, one piece, 10 min: 84 of 89 rows, failed 0, helps 0, page errors 0.
14:40 Sera: seedrun equal; hooks in sim.js 3 (+1 condition on the held line); body3d sera 17 rows at aims, hunter 18 at aims; chapel_sera 95/60/59 s (beginner/usual/good), 0 falls; door 7-8 s.
14:47 Layouts: enemies, exits, triggers, spots, lights, walls, floors of 11 areas x 8 flag states against the tree before round 4 (3d6cde1): chapter 1 areas equal in everything; chapter 2 differs only in the two longer trigger boxes of STAGE, two table boxes 9 lower (main session), actors, and my new hill_bank.
14:42 WHOLE CHAPTER 2 (b_dismissed, normal, stills, PIECE=2 without ?piece): letter to card to the street in 95 beats, 12 min: beats failed 0, page errors 0, context lost 0, helps 1 = the hole of hill_bend (mended since). All 95 stills looked at.
14:47 hill_bend walked again after the repair: helps 0. Old saves (apk 11, 12, 13, 14, 15; 7 so far, PIECE=2): all OK. New Korean lines read whole: no wrong spelling. Balance (node, 40 seeds): bride normal beginner 2.1 falls 234 s, usual 0.3 / 128 s; red moon beginner 13 falls, 60 % of them send her.
14:52 old saves 8 of 8 OK (PIECE=2). WOOD WALK (이야기, --wood 1, from the court to the card and out): beats failed 0, helps 0, page errors 0. Films looked at: bridge_gap, bell_post, agnes_gate, mirror_bars, glass_case.
14:52 REPAIR props8.js glasscase: with the lantern in it the back was one flat orange sheet (the film stands close before it for 2.5 s) and the lantern's glass a black zigzag: now the flame's round light on the back, dark corners, plain bars before a glowing glass.
14:54 chapter4_beats: 77 rows, missing 0, page errors 0, ALL OK. play_motion_check 53/0. Assets: 654 files asked for by the walks, no 404; every one is in v2_ship, web3d_ship or ship_add (what is in none = the 2D scenes' puppets and portraits, dev boot only). 65 of the 67 lines of ship_add.txt are not yet in tools/deploy; four of them are not under assets/v2 (s11, story, boss2, hub.webp).
14:54 films looked at in strips: supper and stopped table (same frames, red against gold: the best idea of the chapter), chapel_changed, candles_lit, bride_intro, bride_face.
      candles_lit: when the camera climbs to the rose window the top of the picture is black (the painted sky ends): seen.
15:02 REPAIR films2.js `p2.inn.night1`: Sera's close picture stood 58 px before the candle (the lens starts at 60): the candle was cut open in seven of her pages. The eye stands past it now. 14 pages, none cut, 0 page errors.
15:02 THE BRIDE played to her end twice more: 보통 134 s, 붉은 달 114 s (the bot plays well), falls 0. Strip of every 12th tick: she kneels old and grey under the gold bell, her sister at the window, she burns to embers and STAYS gone, the window is empty. In stage_check the young bride comes back after she burnt: that is the tool (no fight behind it), not the game.
15:02 SEEN: tonight Sera pulls at NOTHING (anchor_home, anchor_answer), one foot in the air, he still holds his whip: the same fault as Agnes (b), in the last great scene. Main session's mend must cover her too.
15:02 world_check convent_now + eshville_now, fold: fails only on the texture line (+12.4 MB over the route, limit 8), page errors 0.
15:10 piece2_saves_check (PIECE=2, 70 lines, all four shapes, three places, newer saves): one FAIL of the TOOL: "through a code (piece 1)" expects the tree to be piece 1. REPAIRED the line (it now asks the tree). world_verify_node: ALL OK. chapter4_states whole: closed at tick 1, middle and last of every film, every shape: ALL OK (828 s).
15:10 REPAIR films2.js rose_wakes: the camera looked up to 300 and showed black over the painted sky; now to 226.
15:10 verify4_worst.md written.
15:14 The seven candles PLAYED (strip of every 12th tick): the window catches fire over the altar and lies as a carpet of glass on the floor. The best picture of the chapter: 5 of 5. The mended camera shows no black any more.
15:14 game_story --plan boot and --plan saves with PIECE=2: ALL OK, 0 page errors. Memory (page): convent tonight 108.2 MB, 1697 97.8 MB (limit 110). Worst picture tonight: 34 draws (sick room), 64,759 triangles (well); Eshville 36 draws, 94,337: the convent is lighter than chapter 1.

## REPORT

VERIFY4, round 4 (14:28 - 15:38 UTC). Verdict: BUILD AFTER.

STEPS. 1 DONE. 2 DONE. 3 DONE. 4 PART. 5 DONE: GO. 6 DONE. 7 DONE. Work ran in a copy with PIECE = 2.

CHAPTER 1, PIECE 2: clean save to ending: 84 of 89 rows, helps 0, errors 0. Old saves (apk 11-15) 8 of 8. Node checks, title_saves, game_story boot and saves: all OK. Seedrun 180 of 180 equal.

CHAPTER 2
- Whole walk, 보통, to card and out: 95 beats, helps 1, errors 0. The help was a real hole (mended, walked again: 0). 이야기 with the wooden prop, from the court: helps 0, errors 0.
- chapter4_states ALL OK: closed at first, middle and last tick of each film.
- Strays: 7 of 9 clean. One "misses" ev4_door_wood (it ran in my wood walk). The ninth was cut by time halfway, no fault till then.
- Four save shapes, three places, newer saves: PASS, after I mended a wrong line in the tool.
- Bride: 134 s, red moon 114 s, falls 0 (a skilled bot).

THE EYE
| supper | 3 | Warm and well cut, but they sit on the table and backs come first. Lift: seats (a), a wall behind him. |
| waiting flame | 4 | The lantern left for "the nun who comes after" is moving. |
| rose window | 5 | Seven candles set it on fire and it lies on the floor as coloured light. |
| still table | 4 | The supper again, in red: the best idea. |
| bride | 4 | She turns from four mirrors; at the end she kneels old, burns and stays gone. |
| anchor, last scene | 3 | The sisters in the glass are lovely, but Agnes AND Sera pull at empty air. Lift: a rope in both nights. |
| inn | 3 | Warm words, but Sera sits cross-legged on the table top. |
| hill | 3 | A place of its own; brown, with a ruler-straight bank. |
| people | 3 | Faces good; every hand is a fist, white cloth glows. |
| map | 4 | Clear at once on the Fold; names crowd on a phone. |
Rooms: five faces. Floors visible, still night, the hall darkest. Ids, boxes, enemies equal but for STAGE's two boxes, two table blockers and my trigger.

SPEED (desktop, no phone tried)
- Worst of world_check's 13 spots, story at its start: 34 draws, 64,759 triangles; Eshville 36 and 94,337. NOT counted by me: chapel with seven flames, bride with four beams.
- Memory 108.2 MB tonight, 97.8 in 1697 (limit 110). Loading 15.8 s against Eshville's 18.7.
- Garbage: corridor 11.7, chapel 14.5, four mirrors lit 14.6, bride unlit 19.5 KB a frame (aim 18: MISSED). Chapter 1's yard fight: 18.7 over the empty page.
- world_check FAILS: textures +12.4 MB over the route (limit 8).

SERA: GO. Hunter equal to the bit, edits small, she moves like a person. Her chapel lasts 60 s, not 80-100.

REPAIRED (live)
- rosehill.js: trigger `hill_bank`; over the bank all eight enemies slept on.
- props8.js: the case's back was a flat orange sheet, now lantern light.
- films2.js: Sera's picture at the inn cut the candle open; black over the rose window.
- piece2_saves_check.mjs: the wrong line.

KOREAN: no spelling errors. Proposals in the worst list.

MAIN SESSION, BEFORE THE BUILD
1. (a) seats, also Sera at the inn. (b) the rope, for Sera too (`anchor_answer`, `p2.anchor_home.1`). (c) charr.js line, then look at chapter 1.
2. src/v2/data/index.js: PIECE = 2.
3. ship_add.txt: 65 of 67 paths are new. Four go to web3d_ship.txt (s11, story, boss2, hub.webp), the rest to v2_ship.txt.
4. title_scenes.mjs shoot --chapter 2, then title_scenes.py --chapter2.
5. pre_chain.sh must learn (minutes as measured): story_check --piece 2 --strict; piece2_tables --check; piece2_saves_check (7); chapter2_play whole (12); chapter4_beats (2); chapter4_states (14); stage_check --piece 2 (15); screens_check p2. Leave out piece2_sheet_check: it fails on four lines, the sheet is behind the code.
6. After the build: dist_boot_check, target_check.

NEXT LANES: /home/user/game/tools/v2/workflows/piece2/logs/verify4_worst.md (ten worst, round 3's rows, lanes). Texture room 1.8 MB. stage_check has no fight or lit candles behind it: a bride who returns there is the tool.

screens_check p2 on the Fold: 36 of 36.
NOT DONE: films on the phone; a second whole walk after my repairs (only the mended places).

FOR THE OWNER
이번 앱에는 1장에 이어지는 새 이야기 「장미 수녀원」이 들어 있고, 게임 안에서는 「4장」이라고 적혀 있습니다.
1장을 끝낸 저장이 있으면 그대로 이어서 하실 수 있고, 자동 시험이 끝까지 가는 동안 언덕에서 한 번 걸린 곳은 고쳤습니다.
예배당의 촛불 일곱 자루를 모두 켜서 장미 창이 빛나는 장면과, 거울 앞의 신부 엘제베트와 싸우는 장면을 꼭 보아 주십시오.
이야기 장면은 화면을 한 번 누르면 넘어가고, 싸움이 어려우면 난이도를 「이야기」로 낮추시면 됩니다.
세라를 직접 움직이는 부분은 아직 들어 있지 않으며, 손가락이 펴지지 않는 점과 언덕의 단조로운 모습은 다음 앱에서 고칠 계획입니다.
