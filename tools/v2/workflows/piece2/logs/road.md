# ROAD log (round 3)
- 10:53 UTC start (box 60 min). No earlier log. Briefs read.
- 10:56 chapter2_play.mjs goes to the inn now (bride by brideBot with five fingers, story on; both anchor bells; home; table; card), options --wood 1, --red-moon, --story; every beat row has a hand clock (t talk, x crossing, f fight, w walk in ticks, px walked, lines). First walk runs from the letter: at 10:56 in the chapel, helps 0.
- 10:56 balance3d.mjs rows chapel_bats_n / _s corrected to where the bats really stand (all four in wave 0): usual 3 s, beginner 2, good 4 (aim 7; before 4 / 3 / 4), 100 % won, 2 to 3 % health. Gate 3+3+2+1: 24 to 26 s (aim 28), 100 % won: left as it is.
- 10:59 letter to the last door on foot: 82 beats, helps 0, page errors 0, 19 min of game time. Repaired in the bot: it held c2 against the wind for 90 s after the beat had fired; it stood inside the (now solid) table for two of the seven.
- 11:02 the bot reached the inn's table and the ending card (13 beats after the door, helps 0, page errors 0, one fall at the bride). FOUND: nothing keeps her in her room: he stepped out of the door and she followed him to the long table (8203, 1109), knelt at 8843. Full run from the first row started.
- 11:04 FOUND: the hero can stand on a person's head (Hadwin I, 2576/131, y 91; picture road/c/shots/004_forge.png): a jump beside him lands there. Chapter 1's rule too.
- 11:10 second whole walk (with pictures) is at the armour before the last door; 1 fall (chapel, 15 health left: the bot did not sit down at the candle; it does now).
- 11:11 run c (one unbroken walk, letter to ending card, with pictures): 93 beats, beats failed 0, helps 0, page errors 0, 1 fall (chapel). Before the chapel_rest beat existed.
- 11:14 eleven saves copied to fixtures/saves_p2 (s1..s8, m1..m3); each opened once and stands. HEALTH SET TO 167 AND RESONANCE TO 3 BY ME in all of them; `how` says so for health.
- 11:16 the bride's leash: `den` on her row in convent.js + passed through by world/index.js finishArea. DOES NOTHING until sim.js reads it (not my file). Scratch copy /dev/shm/road with the line: her lowest x -100 of den -100; without it -454.
- 11:20 wood walk (from the save after ev4_table_past): 0 helps, 0 page errors, reaches the end. ev4_door_wood fires; `done` stays false because the row is once: false.
- 11:20 run d started: the same whole walk with the bot as it is now (chapel_rest) and the den edit in the tree. This one is the proof.
- 11:25 run d: the proof. 11:27-11:30 bride on red moon, story, red moon again. 11:31 the two corners. 11:37 whole walk on red moon.

## THE HAND CLOCK (run d; w walk, F fight, t pages x 4 s, x rest)
| min | reckoned w / F / t = sum | measured w / F / t / x = sum | px walked | pages | falls so far |
|---|---|---|---|---|---|
| 120–122 | 8 / 0 / 24 = 32 | 4 / 0 / 24 / 17 = 45 | 21 | 6 | 0 |
| 122–127 | 18 / 14 / 48 = 80 | 49 / 41 / 40 / 14 = 144 | 5975 | 10 | 0 |
| 127–135 | 85 / 37 / 10 = 132 | 40 / 46 / 12 / 5 = 103 | 3868 | 3 | 0 |
| 135–140 | 20 / 15 / 26 = 61 | 22 / 27 / 16 / 20 = 84 | 1554 | 4 | 0 |
| 140–146 | 53 / 28 / 36 = 117 | 23 / 56 / 24 / 17 = 120 | 2164 | 6 | 0 |
| 146–153 | 37 / 30 / 28 = 95 | 21 / 30 / 12 / 2 = 65 | 1394 | 3 | 0 |
| 153–160 | 35 / 28 / 20 = 83 | 15 / 53 / 16 / 0 = 84 | 2343 | 4 | 0 |
| 160–165 | 40 / 16 / 32 = 88 | 25 / 29 / 32 / 15 = 102 | 2982 | 8 | 0 |
| 165–172 | 45 / 22 / 36 = 103 | 36 / 27 / 36 / 11 = 111 | 4025 | 9 | 0 |
| 172–179 | 56 / 24 / 116 = 196 | 41 / 15 / 88 / 15 = 159 | 6539 | 22 | 0 |
| 179–188 | 23 / 74 / 54 = 151 | 85 / 26 / 40 / 8 = 160 | 9055 | 10 | 0 |
| 188–194.5 | 44 / 29 / 34 = 107 | 39 / 48 / 24 / 0 = 111 | 4418 | 6 | 0 |
| 194.5–205 | 0 / 115 / 40 = 155 | 1 / 127 / 40 / 0 = 168 | 84 | 10 | 0 |
| 205–208 | 9 / 0 / 74 = 83 | 8 / 0 / 48 / 20 = 76 | 687 | 12 | 0 |
| 208–210 | 14 / 0 / 61 = 75 | 15 / 0 / 56 / 3 = 73 | 1182 | 14 | 0 |
| all | 487 / 432 / 639 = 1558 (26.0 min) | 424 / 526 / 508 / 149 = 1606 (26.8 min) | | | |
beats in no row: end_card stay

longest walks with nothing on the way (no talk, no fight, no crossing):
  32.5 s, 2425 px  convent_now 6256,1237 -> 6215,1197  (beat candle_round, then a talk)
  23.8 s, 4400 px  convent_past 10264,1341 -> 6383,1211  (beat bell_back, then a talk)
  17.9 s, 2861 px  eshville_past 2554,204 -> 4201,1397  (beat bell_2, then a talk)
  16.9 s, 1667 px  convent_now 7654,1166 -> 8978,1160  (beat free_s6, then a talk)
  15 s, 2942 px  convent_past 8031,1198 -> 10440,1238  (beat prop, then a fight)
  14.3 s, 626 px  eshville_past 2938,148 -> 2610,271  (beat forge, then a talk)
  12.8 s, 518 px  convent_now 6074,1276 -> 6452,1173  (beat candle_c4, then a talk)
  12.3 s, 1668 px  eshville_now 4201,1397 -> 4590,1263  (beat street_home, then a crossing)
  12.2 s, 1463 px  convent_now 919,674 -> 1326,663  (beat cloister, then a talk)
  11.8 s, 1682 px  eshville_past 4190,1378 -> 3333,459  (beat st_deep, then a fight)

## REPORT
REPORT (ROAD, round 3, 10:53 to 11:40 UTC). Also at the end of /home/user/game/tools/v2/workflows/piece2/logs/road.md

FINISHED BY STEP
1 Bot to the end: DONE. /home/user/game/tools/v2/chapter2_play.mjs walks from the letter to the inn, the ending card and out again. --wood 1, --red-moon, --story, --to, --from last. It works the pad's handlers, but it knows every place: it proves the road is open, not that a stranger finds it.
2 To ev4_inn_night_1: DONE.
3 Saves: DONE. s1_open, s2_gorge, s3_hang, s4_cloister, s5_maid_past, s6_candles, s7_door_rest, s8_bride_sent, m1_ward, m2_blown, m3_stilled in fixtures/saves_p2. Each opened once. I SET health to 167 and resonance to 3 in all; the bot often arrived with far less (`how` says it). s2 comes from an earlier walk than the rest.
4 Hand clock: DONE, table in the log (tool: tools/v2/chapter2_clock.mjs).

NUMBERS
- PROOF, one unbroken walk on normal: 95 beats, 0 failed, helps 0, page errors 0, falls 0.
- Same walk earlier with an older bot: helps 0, 1 fall (chapel, 15 health left). The later bot also sits down at the chapel candle, which probably helped.
- Red moon, whole walk: helps 0, falls 0, page errors 0. Story difficulty: only the bride. Wood way: only from the long table on; helps 0, 1 fall (it began with 15 health).
- Bride with the story on, no help from the tool: 8 fights, all won, one with 1 fall (sent after 369 s); the others 120 to 219 s (sheet 115). In the 219 the bot lost 60 s just inside her door, on free floor by the collision list; I took it for a bot fault and changed its hand-over line, one rerun took 126 s.
- Clock: reckoned 26.0 min, measured 26.8 (proof) and 29.6 (earlier walk). A page is COUNTED as 4 s, not measured. Walking alone was 424 s and 611 s: treat single rows as rough.
- balance3d, 200 seeds: chapel bats 3 / 2 / 4 s (aim 7), gate 25 / 24 / 26 s (aim 28), all won. G_CORPSES left alone.
- After my world edit: world_validate, world_verify_node, chapter_reach OK, play_rules 285 of 285. story_check fails with the same 1 (piece 1) and 4 (piece 2) errors CONVENT-B named. Seedrun and chapter 1's bot not run.

ITEMS OF THE EDIT LIST
- Enemies standing still: gone at both spots. I PLACED him there: at the side gate all three came, in the sick room the one whose turn it was (they come one at a time by design).
- ev4_door_wood: it fires. It is `once: false`, so it is never written into `done`. No fault.

LOOKED AT: small stills of the whole earlier walk. Not played by hand, not on a phone.

THREE LONGEST WALKS WITH NOTHING NEW (proof walk)
1 candle round in the chapel, 33 s: he relights what the wind of the fight put out.
2 mirror room back to the chapel bell, 1697, 24 s, 4400 px. The wood way walks this stretch four times more.
3 Eshville 1697, bell back to the forge road, 18 s, 2861 px.

THREE PLACES WHERE A STRANGER WOULD BE LOST (my judgement, nobody tried it)
1 「거울에 비친 밤으로 건넌다」 stays for 132 s, from the gap until the maids are down, though he must cross a second time at the corridor bell.
2 「거울 방 덧문을 받친다」: far east of the chapel; the map knows only "convent".
3 「장미 수녀원으로 간다」 in the village: nothing names the graveyard's side gate.

EDITS NEEDED FROM OTHERS
a) src/v2/play/sim.js, enemy loop of update, after `this._carry(e, dt, 0);`: `if (e.sp !== null && e.sp.den !== undefined) { const q = e.sp.den; if (e.x < q[0]) e.x = q[0]; else if (e.x > q[1]) e.x = q[1]; }`. Today the bride leaves her room and follows him to the long table. Rules test in a scratch copy, 60 s: with the line she stays inside, without it she leaves. NOT TESTED: a whole fight with the line, and her walk through the glass at the edge. I already put `den: [10200, 11210]` on her row (convent.js) and passed it on (world/index.js); it does NOTHING until this line exists.
b) p2_events.js ev4_side_gate, CONVENT-B's edit c: tested in a scratch copy, the event fires at the gate and the fight and road go on.
c) Story: new objective words for the three places above.

DEPARTURES
- I edited tools/v2/balance3d.mjs (nobody's file this round).
- STAND=1 and FLEE=1 in the bot are probes, never part of a walk.

STILL NOT GOOD
- He can stand on a person's head (Hadwin, 1697).
- ev4_grille completes while the sick room fight is still on.
- Normal and red moon both ended without a fall: this bot does not show whether red moon is hard enough.

FOR THE OWNER
편지를 받는 장면부터 여관에 앉는 장면까지 2장 전체를 자동 조작으로 한 번에 끝까지 통과했고, 막히는 곳은 없었습니다.
걸리는 시간은 약 27분에서 30분으로 계산되지만, 길을 이미 아는 자동 조작의 기록이라 처음 하는 사람은 더 오래 걸립니다.
신부가 자기 방을 나와 주인공을 따라오는 문제가 남아 있어 다른 담당자가 규칙 한 줄을 고쳐야 하고, 길을 잃기 쉬운 세 곳은 안내 문구를 바꾸는 것이 좋습니다.
