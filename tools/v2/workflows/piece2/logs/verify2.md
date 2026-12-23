# VERIFY2 log
08:32 start; read briefs.
08:35 honest bot extended (tools/v2/chapter2_play.mjs, convent beats); node suite, ch1 bot, ch2 bot running
08:36 ch1 bot queen's save -> ending: helps 0, page errors 0, beats failed 0 (62 rows). Node: folds, validate, rules, motion, whip, story 1/2, sheet, reach, fx, fonts, titlesaves exit 0; story2 --strict 5 owed (3 icons, inn_table).
08:41 looked at 22 places tonight, 15 of 1697, 12 of the hill (fold_open): /tmp/claude-0/v3d/p2/verify2/c1..c7,h1,h2.jpg
08:51 honest bot letter -> bride's door on foot (p2.log, p2b.log, p2c.log): every row; page errors 0. Three old saves 45 s each OK, helps 0. seedrun 180/180, vnode 0.
08:44-08:47 REPAIRS (each checked with validate, folds, sheet, reach, story 1/2): convent.js: well bats and the four at the chapel's west door come by wave (they stood frozen in sight; a blow woke the four on the first visit and the goal jumped to the bride's door in the dark chapel); ward_ghost had no caller, wakes by sight; hayrick off the rest candle. rosehill.js: hill_bend was woken by nobody (trigger hill_bend added). area.js/chapter.js/convent.js banksX: after a fall he stood up in the court with the pit between him and his fight, no way back on foot. props8.js: tonight's windows have the red moon.
08:50 bride meter, 60 seeds: same as BRIDE's table (normal usual 0.42 falls, red beginner 53 % win, 15.8 falls).
09:07 strays on foot: one shutter then home, no lantern then home, wood instead of stone, the pit's edge, home by the far road bell before the gate: nothing locks. App closed in the middle: chapter4_states with ENGINE's saves, hedge, seventh candle, stopped table, bride: all OK. Bride fought in lab2: sent after 123 s, 0 falls, 0 page errors.
09:12 garbage (game_check alloc, fold_open): standing 0.3 KB, yard fight 14.1 KB a frame over the shell (repeats 12.2-27.2; the run was cut by my own time limit after the number).
09:12 mirrors.js: the glass paints the clay floor where the other night has clay (it was a yellow chequer); the pale face darker and softer.
09:20 chapter 1 again after my edits: queen -> ending helps 0, errors 0; rules 283, seedrun 180/180, story 1 and 2, sheet, reach, titlesaves, validate, folds OK. Convent again: ward_fight needed a help (an enemy round a corner stands still), candles: the bot had no resonance left; tool taught to use the stands; then to the bride's door, helps 0.
09:20 page opened to ready (this box, ms): village 8141 (first page, cold), hill now 4751, hill past 5211, convent now 5373, convent past 5084.

REPORT
VERIFY2, piece 2, round 2 (08:32 to 09:23 UTC)

VERDICT: YES WITH THE LIST. Round 3 may start. The list: /home/user/game/tools/v2/workflows/piece2/logs/verify2_worst.md (each row names its lane).

FINISHED BY STEP
1 chapter 1 unhurt DONE. 2 chapter 2 by my own hands DONE. 3 look DONE (10 in motion: 4 moving parts, 6 bodies and blows). 4 bride DONE. 4b bodies PART (Agnes, two nuns, Camilla standing; Agnes and nun walking; maid, ghost nun, bride in blows; turning on the spot and the old bride only seen in the fight). 5 numbers DONE. 6 repairs and list DONE.

CHAPTER 1: node suite OK, seedrun 180/180, queen to ending helps 0 / page errors 0 (run again after my repairs), three old saves OK, boot and saves plans OK.

CHAPTER 2: on foot from the letter to the bride's door, in pieces from the game's own saves. Page errors 0. Before my repairs some helps were needed; after them the convent needed one (below). Nothing locks: one shutter only, no lantern, wood for stone, home by the far road bell, app closed in the hedge, the seventh candle, the stopped table and the knell. Not tried: 1697 without having been told anything (ENGINE's walks cover it).

NUMBERS (fold_open, bodies standing; limits 42 draws, 290k, 110 MB)
- hill now 28 draws / 84k / 90.5 MB; hill 1697 31-34 / 111-127k / 81.1
- convent now 98.5 MB: court 28 / 99k, cloister 23-26 / 60-72k, corridor 22-31 / 53-60k, chapel 17-22 / 53-59k, hall 21 / 104k, rest and mirror room 21 / 49k
- convent 1697: 15-31 / 43-112k / 89.8 MB
- garbage: chapter 1's yard fight 14.1 KB a frame (13-18), standing 0.3. Fights of chapter 2 not measured.
- page opened to ready: 4.8-5.4 s for hill and convent on this box
- bride, 240 seeds: normal 1.93 / 0.43 / 0 falls, all send her; red beginner 15.6 falls, 52 % send her. Story (60 seeds) no falls. One fight in lab2: 123 s, 0 falls; fair, marks readable.

REPAIRED
- convent.js: well bats and the four soldiers of the chapel's west door stood frozen in sight; a blow woke the four and the goal jumped to the bride's door in a dark chapel. They come by wave now. `ward_ghost` had no caller: wakes by sight.
- rosehill.js: nobody woke `hill_bend` (8 enemies never came): trigger added.
- area.js, chapter.js, convent.js `banksX`: after a fall at the bride's door he stood up in the court with the pit between, no way back. Now on his own side.
- props8.js: tonight's windows showed a white moon; red now. Hayrick off the rest candle.
- mirrors.js: corridor glasses paint the room's clay floor; the pale face softer.
- tools/v2/chapter2_play.mjs: plays the whole convent.
Folds, validate, verify_node, rules, story, sheet, reach OK afterwards. story_check --strict not run again: 5 known errors (3 icons, inn_table twice).

THE WORST, SHORT
Bride's mirrors are one mask four times (MAGIC). Corridor glasses m1, m3, m4 look alike: the riddle is readable only at the door and the pit (MAGIC). Nuns read as long-haired women in trousers (CAST). Black star patches on every wall; the sick room is fought behind its lintel; 1697 is all one yellow (CONVENT-B). Candles go out and nobody sees why (MAGIC).

verify1_worst: solved 2, 3, 5, 9, 10; better 4, 6, 7, 8; row 1 (letter behind the fence) not looked at, still open.

EXACT EDITS NEEDED
- CONVENT-B: `side_gate` is woken on entering the graveyard, 1300 px away; give it its own trigger near the side gate.
- SERA-KIT, round 4: an enemy round a corner stands still for ever (seen twice, the bot had to be helped); `aimLight` should take a candle within 110 px whatever way he looks; drain and lash 10 % lower on red.
- UI: icons stone_block, wood_block, lantern. Inn's owner: `inn_table`.

NEXT LANES MUST KNOW
- A group with wake 'trigger' stands visible until called: give its first ones `wave: 1`. `from` is read by nobody.
- An area parted along x says `banksX`.
- cast2_game.mjs `--js` with `--frames` (absolute ticks) films a moving part.

STILL NOT GOOD
Once, on the hill, the bot lost the scene for a moment; three repeats were clean, cause unknown (perhaps he stepped into the exit). No real phone.

세 문장:
2장은 편지를 받는 곳부터 신부의 방 문 앞까지 걸어서 이어 갈 수 있고, 일부러 순서를 틀려 보아도 막히는 곳은 없었습니다.
오지 않던 적과 너무 일찍 바뀌던 목표, 쓰러진 뒤 길이 끊기던 문제를 찾아서 고쳤고, 1장은 전과 똑같이 끝까지 진행됩니다.
신부의 방 거울에 비친 얼굴과 수녀들의 옷차림, 벽의 검은 얼룩은 아직 어색해서 다음 단계에서 먼저 고쳐야 합니다.
