# VERIFY3 log
11:38 start; briefs and reports read (box to 12:38)
11:40 REPAIRS first (before any walk, so that everything below is measured with them): cast_edits.patch applied (portraits, anchor_rung world:true, silent row in story_check, stagecam speaker 'sister'); p2_events.js ev4_side_gate now on trigger side.gate (sheet row 10 too), anchor.warm / anchor.answer in the two anchor scenes; sim.js: the bride's den (she cannot leave her room).
11:43 node: folds, validate, story 1 0 errors, whip 82, titlesaves, fxlink, fonts, seedrun 180/180. Whole walk of chapter 2 running (normal, stills).
11:44 looked at in motion: seven candles and rose window (splendid), hedge (quick, clear, a little small), stopped table (good, dark), bride's lash (clear).
11:48 The side-gate edit needed two more lines nobody had named: story_walk2.mjs (trigger side_gate in the walker's world and its route) and areaFlags of rosehill_past / convent_past in the sheet (anchor_rung). story_check --piece 2 --strict: 3 owed icons only; sheet check OK.
11:50 people looked at front, side, walking (p/front, side, walk.jpg): good; hem opens to a stiff bell at full stride. Beams: start on the floor below the glass, faint until the fourth.
11:50 WHOLE WALK (b_dismissed, normal, stills): letter to the ending card in 95 beats, beats failed 0, helps 0, page errors 0, context lost 0, falls 1. Wood walk (whole, from the letter) started. Maid and ghost nun in blows looked at: readable.
11:52 REPAIR convent_back.js: the anchor bell of 1697 was missing: its niche stood empty while the prompt 「닻종」 hung there (prop state 'rope' existed, nobody had placed it). Placed, folds up to date, validate OK, looked at (bell.jpg).
11:52 three old saves OK 3 of 3; chapter 1 bot tower bell -> ossuary: reached, helps 0, failed 0.
11:54 wood walk stopped at side_gate: the tool asked the scene for its hero while no scene stood (sim null). Same thing VERIFY2 saw once. Goes on from its last save; cause looked for.
11:57 cause: he steps through the open hill exit in the fight, no fault of the game; the tool now treats that as "fight left" (chapter2_play.mjs, group()). Wood walk goes on.
11:57 chapter 1 bot to the end (ev_ending_home): failed 0, helps 0, page errors 0. enemies, body, vnode: OK. chapter4_beats / --stray / states started.
12:01 wood walk to the end of the inn and out: beats failed 0, helps 0, page errors 0 (without stills). chapter4_beats route A: 0 failed actions, 0 page errors, 1 row missing (ev4_inn_again: the tool presses while the end card stands; the bot reached it by playing), so its exit is 1.
12:01 REPAIR piece2_tables.mjs: Elsebeth's face beside her words is the old one from the fourth glass on. REPAIR tint on Sera (court, wall, inn) and Elise (inn): they glowed white; picture to follow.
12:09 stray ways so far 8 of 9 whole: failed actions 0, page errors 0. Memory after 20 s: tonight's convent 104.2 MB, 1697 97.8, hill 82.4 (no Camilla, no youngest nun in it). sound_check: 0 fails, no clipping; new hits against flesh M -5.0..+6.9 dB, bride.refused +8.4 (over the 6). Supper pages looked at: page 1 small, page 4 cut. REPAIR red window of the chapel dimmed (props8.js barwindow, convent.js floor light). Worst list drafted.
12:15 re-run of the court and of the bride to the end after the repairs: failed 0, helps 0, page errors 0; bride 122 s, no fall. Looked at: Sera no longer glows, the old face stands beside her words, the bell of 1697 is there. The kneel talk is still the worst picture (reb.jpg). Agnes at the tavern's table looked at: she STANDS bent over the table with the bowls (the report says sits); it looks right.
12:15 sound beds: areas 139/139, states 12/12. The hall: wind and music gone, only the held tone (-39).

## REPORT
REPORT (VERIFY3, round 3, 11:38 to 12:36 UTC). Also at the end of /home/user/game/tools/v2/workflows/piece2/logs/verify3.md

VERDICT: YES WITH THE LIST. Round 4 may start; nothing has to be done first. List: /home/user/game/tools/v2/workflows/piece2/logs/verify3_worst.md

BY STEP
1 Chapter 1 unhurt: DONE except fight garbage (no result). Node checks pass, seedrun 180/180, boot and saves plans OK, three old saves OK, bot tower to ossuary and on to the end: helps 0, page errors 0. Agnes at the tavern: looks right, but she stands bent over the table; CAST says she sits.
2 Whole road: DONE. Normal 95 beats, helps 0, page errors 0, 1 fall. Wood: finished, helps 0, 0 falls, but in three pieces: the tool broke twice at the side gate when he stepped through the open hill exit in the fight (tool mended). Wood took NO stills; I saw only the normal walk's. chapter4_states OK. chapter4_beats and all 9 stray ways: 0 failed actions, 0 page errors, yet exit 1: ev4_inn_again is missed while the end card stands (the bot reached it).
3 People: DONE. Good proportions, nuns read as nuns. Strange: fists, the hem a stiff bell at full stride, white cloth burning out.
4 Great moments: PART. Splendid: candles with rose window. Good: hedge; the table's fall, but too dark. Only bright: the four beams, her end. The tolls I saw only as stills. Maids and nuns: readable, fair; seen as staged blows and walk stills, no fight watched whole.
5 Sound: DONE by numbers, not by ear. Areas 139/139, states 12/12. In the hall wind and music are gone, one held tone stays. That closing the shutters ends the wind sound I did not test.
6 Numbers: PART. 7 Repairs: DONE.

NUMBERS (measure)
- Static view, tonight's convent, fold: 45,057 triangles, 19 draws (60,000 / 32); frame 64,759 / 23 without foes.
- Graphics memory after 20 s: tonight 104.2 MB (110), 1697 97.8. Camilla and the youngest nun not in it. +9.7 MB over the test route (8): world_check FAILS on this alone.
- Garbage, KB a frame with 2.6 shell (15.6 to 20.6): maids 11.8, nuns 13.8, bride with four glasses 14.5, bride free 23.2: OVER, one run on a busy machine, windows 15.6 to 31.5. Second run cut off before the bride.
- New hits against a flesh hit M: -5.0 to +6.9 dB; over 6: anchor.warm 6.9, bride.age 6.6, bind 6.4, burn and free 6.3, bride.refused 8.4. MAGIC says at most +5.8; his reference hit may differ.
- Supper talk: Agnes 0.24 of the picture (0.33); the other pages 0.55 or more.
- story_check --piece 2 --strict: 3 errors left, the icons stone_block, wood_block, lantern (UI).
- look_read not run; phone2 not looked at.

REPAIRED
- The other lanes' edits: cast_edits.patch, side-gate trigger, two anchor sounds, the bride kept in her room (sim.js). My walks ran with them.
- The anchor bell of 1697 was MISSING, its niche empty; placed (convent_back.js).
- The old face beside her words once her mirrors are lit (piece2_tables.mjs).
- Grey tint on Sera (court, wall, inn) and Elise (inn); the chapel's neon red window dimmed.
- Tools: story_walk2.mjs, chapter2_play.mjs; PIECE2.md area flags.
Court and bride-to-inn were walked again afterwards: helps 0. The full walk was before the bell, face, tint and window.

WORST FIVE
1 The bride's end: burnt-out yellow or his back, she cut at the edge, no Camilla (STAGE).
2 Unlit and lit mirrors show two different women; beams start on the floor (STAGE, DRESS).
3 At the anchor of 1697 Agnes is alone, her six are missing (STAGE).
4 White cloth glows in dark rooms; the tint only hides it (SERA-KIT).
5 Supper: speaker small or cut, nobody sits (STAGE).

VERIFY2'S TEN: solved 2, 3, 4, 5, 7, 10; better 1, 6, 9; not 8 (bride on red moon).

DEPARTURES: I edited files of several lanes, as point 7 allows. 

NEXT LANES
- `den: [x0, x1]` on an enemy keeps it in its room. An actor row takes `tint`.
- p2_dialogs.js and p2_tables.js are generated: change PIECE2.md or piece2_tables.mjs.
- He can leave the side-gate fight by the hill exit: STAGE decides.
- Measure chapter 1's fight garbage and the free bride again on a quiet machine; MAGIC's 19.7 to 22.9 KB stands unexplained.

STILL NOT GOOD: tonight's rooms are one dark grey; the sick room's doorway hides him; the inn opens with a black strip at the left; objective lines leave him alone for two minutes.

소유자께:
1장은 자동 조작과 예전 저장 세 개로 다시 확인했을 때 막힘없이 이어졌고, 2장도 편지를 받는 장면부터 여관까지 도움 없이 끝까지 통과했습니다.
예배당의 촛불과 장미창은 훌륭하지만, 신부를 떠나보내는 장면은 화면이 지나치게 밝거나 인물이 잘려서 다음 차례에 가장 먼저 고쳐야 합니다.
1697년 거울 방에 빠져 있던 닻종을 제자리에 놓았고, 싸움 중 임시 메모리 사용량은 조용한 환경에서 다시 재야 합니다.
