# AUDIT (round 5)
- 23:16 UTC start (box ends 00:45). Read common, round5, brief, engine, hold, bran_swap, verify3b, sheet 11, ENGINE_API 16.
- 23:20 chapter5_beats --bran 1 (load 6-19): 100 actions, 80 rows, missing 0, failed 0, by hand 0, page errors 0, every speaker seen: ALL OK. Saves /tmp/claude-0/v4/audit5/beats_bran/saves.
- 23:20 in: storyhost.js compose: a save in the middle of Bran's great blow (nothing struck yet) keeps his rays, as the hunter's moon has always been kept (FOUND by reading: the closed app cost him the whole blow while the foes stood again). Tools: chapter5_states.mjs --bran 0|1 and --only app1 (a save of app 1 opened in app 2, walked on), chapter5_beats.mjs --odd pause|off (the pause / the dark screen in every scene), new chapter5_hands.mjs (two thumbs, held buttons across scenes, the great blows broken off, left hand and large letters).
- 23:25 chapter5_hands (load 15-18): 21 pairs of buttons and all seven at once, as Bran and as the hunter: free again each time. A thumb held through the veil into Bran (attack, skill, bell, burst) and through a door: ok. Bran's great blow at tick 2, 25, 60: dark screen, pause, closed app: ok, rays 5 of 5 after the load (before the mend 0). Broken off for the machine; moon and left hand later. Running: chapter5_states with Bran played.
- 23:28 the machine is loaded (load 18-21): one closed app takes 25 s. The states run begins at the lent hammer now, the part in which Bran is played (before it chapter 5 is the same as in verify3b). Queue: /tmp/claude-0/v4/audit5/q1.sh (scene, beats --odd pause, beats cut, app1, fights, beats --odd off).
- 23:31 chapter5_states --only scene (new: rows with a film or a swap and no save step, the app closed at tick 60 and at the end), from the lent hammer on: ev6_captain, ev6_handover, ev6_gareth_kneel: 6 of 6 ok (the handover runs again after the load, he is Bran). story_walk4: 11103 states of the full version, 0 without a way on.
- 23:34 --only scene complete: 12 checks, 2 FAIL were the tool's (ev6_anchor_back is once:false and never stands in the done list): mended in the tool. All rows with a film, a swap or the hold from the lent hammer to the inn go on after a closed app.
- 23:36 chapter5_beats --bran 1 --odd pause: the pause opened and closed 103 times inside scenes, veils and journeys: rows missing 0, failed 0, page errors 0, ALL OK.
- 23:39 chapter5_beats of the cut version (Bran called only): 79 rows, missing 0, failed 0, page errors 0, ALL OK. Running: its saves opened in the full version (states --only app1).
- 23:46 app1 saves opened in the full version: 14 so far, all ok: from the lent hammer to the captain; two of them walked to the card. In the corridor he goes on as Bran, before and after it as the hunter.
- 23:48 app1: 15 saves of the cut version from the lent hammer to the sent captain, all ok; opened in the captain's third part the handover runs and he is Bran. The rest (rows after the captain, the same in both versions) cut off by me.
- 23:53 fights saved / lost in their middle: gap_bats, corridor_bones, post_loren, post_markus: 8 of 8 ok (as many stand after the load as before, the fight is won, the goal goes on).
- 23:55 st_rest: ALL OK, 16 checks (also fire_bones, door_dead, road_dead saved and lost; the card of chapter 5 open and closed). Queue q7: the four shapes of chapter 4 and the captain's parts, then the strays, then hands left/moon.
- 23:59 captain's parts I, II, III fallen and loaded: 6 of 6 kept (part, health), stands up at the candle, in III as Bran at the hall's north door. One FAIL was the tool's (it asked for Bran's word although Bran himself had fallen): mended in the tool. BALANCE walks fold_open with Bran by the touch bot at this moment (its walk.log), so mine takes phone2 when time is left.
- 00:02 the four shapes of a finished chapter 4: 4 of 4 ok (goal leave_inn or see_hadwin, nothing told twice). st_shape: 11 checks, the 1 FAIL is the tool's above. BALANCE's touch bot on fold_open with Bran: helps 0, page errors 0, beats failed 0, 204 saves, the card.
- 00:05 the walk "the map at the open moments": the tool had no act for the map (story_walk4 says map:<bell>, the page tool answered ok and did nothing). Added in chapter5_page.mjs: it stands at the bell and asks the map's own travel(); a refusal is a failure with its reason. The walk begins again. BALANCE's own walk: 1 refused press in 204 rows.
- 00:11 the map at the open moments, for the first time by the map itself (7 journeys, both nights, while something waits): 113 acts, missing 0, failed 0, ALL OK. Next: home by another bell, home by the west, past every fight, hands left/moon, the touch bot on phone2 (cut version, as far as the time goes).
- 00:12 read from BALANCE's touch run (fold_open, Bran played, normal): 91 beats, 149 presses with an event, refused 0, helps 0, page errors 0, deaths 4 (side_past 1, bell_hub_3 1, bran_swap 2).
- 00:14 stray "home by another bell after the stone": 106 acts, missing 0, failed 0, ALL OK. ENGINE_API 16.8: one sentence on the new tool options.
- 00:19 stray "home by the west after the chain" (out of the forge, through the yard, the ranch and the town, by the great bell and back): see /tmp/claude-0/v4/audit5/stray.txt; result in the REPORT.
- 00:19 home by the west after the chain: 115 acts ALL OK. 00:21 past every fight: missing 1 (ev6_fire_waits), by hand 3: being looked at.
- 00:26 past every fight: both causes found with a probe. (1) ev6_fire_waits does run and its toast comes; the tool lost a row of one toast that has to wait for its turn behind another toast: mended in chapter5_page.mjs (it hears _turn). (2) the three presses by hand: the foes he ran past (forge_dead) are awake beside the anvil and no prompt is offered in a fight; they are ordinary corpses, the prompt is there when they have fallen. The game is right.
- 00:28 hands --only left: Bran and Kael, letters normal and very large: 4 of 4 ok, pictures read (8 buttons at the left, none over another; the stick is caught on its way to the right: it slides there in CSS, the picture was taken at once). held (Bran and doors) all ok so far; moon running.
- 00:29 held (Bran, doors) and moon at ticks 2 and 60 (dark, pause, closed): 15 of 15 ok. Running: past every fight again (mended tool), down the stair, over the slab country.
- 00:31 past every fight again with the mended tool: 82 acts, missing 0, failed 0, by hand 0, ALL OK (the tool now fells the foes he ran past before a press, as a player must). story_check 1, 2, 4: 0 errors. Running: down the stair, over the slab, then the touch bot on phone2 with the cut version, 420 s.
- 00:35 down the stair: 105 acts ALL OK. Over the slab country by the ranch bell first: 113 acts ALL OK; one talk by hand (the carter while the corpses of the cart are awake beside him: no talk in a fight, as it should be). Touch bot on phone2, cut version: running since 00:34, stops at 420 s.
- 00:41 touch bot, phone2, cut version: helps 0, refused 0, page errors 0 up to the smith's chain; there the bot fell (death 8), stood on the upper floor until its 21600 ticks were over, and all later beats failed; stopped by me. The save of that moment by the page tool: fall, go down, three strokes, back to tonight: all real. Not proved why the bot stays above.

## REPORT (AUDIT, round 5, 23:15-00:43)

DONE. One fault of the game found (by reading) and mended: the app closed in the middle of Bran's great blow lost all his rays although the foes of the save stood again. Mend: src/v2/game/storyhost.js compose(), one line. After: 5 of 5 rays back at ticks 2, 25 and 60. Kept by `chapter5_hands --only oath`.
Everything else that failed was a tool and is mended: chapter5_states asked a once:false row to be in the done list, and Bran's word after his own fall; the page tool did nothing for the map (`map:<bell>` answered ok), lost a row of one toast waiting its turn, and pressed on in a fight. ENGINE_API 16.8 has one sentence on the new options.

SAVES (point 2), at --res 0.3, from the lent hammer on unless said:
- Films, swap, inn night, the app closed at tick 60 and at the end: 12 checks, all go on (2 were red by the tool alone; that mend is not run again).
- Fights saved and lost in their middle: 7 groups, 14 of 14. Captain I, II, III fallen and loaded: 6 of 6. Knelt and not sent; card open and closed: ok.
- Four shapes of a finished chapter 4: 4 of 4.
- Saves of the cut version (app 1) in the full one: 15 of 15, two walked to the card. In captain III the handover runs and he is Bran.
BACK AND FORTH (point 3), Bran played: map at the open moments (7 journeys, both nights), home by another bell, home by the west, past every fight, down the stair, over the slab: 6 walks, 82-115 acts each, rows missing 0, failed 0, page errors 0 (one talk raised by hand: the carter, corpses awake beside him). story_walk4: 11103 states, 0 without a way on.
ODD HANDS (point 4): 21 pairs and 7 single buttons for each hero; presses held through a veil and doors; dark, pause and closed app in both great blows; left hand with normal and very large letters: all ok. The pause opened 103 times inside scenes: 0 missing.
TOUCH BOT (point 1): the full road on fold_open with Bran was walked by BALANCE's run, which I read, not ran: helps 0, page errors 0, refused presses 0 of 149, deaths 4, the card reached.

NOT GOOD
- phone2 with the cut version did NOT reach the card. In the smith's chain fight the bot fell (death 8, he went in with 71 health) and stood on the upper floor until its time ran out; every beat after that failed. From that very save, fall, stair, three strokes, bell: the game goes on. So it looks like the bot, which does not walk back after a fall there; I did not mend or prove it in the bot. 7 deaths before it, 4 on rail and 2 at Bern: worth a look by BALANCE.

NOT TESTED
- chapter5_states before the lent hammer: only ev6_open and ev6_pot (stopped, slow machine); its fights of the west were not saved and lost this round.
- Beats with the dark screen in every scene (`--odd off`); strays "into 1697 first" and "everybody spoken to"; chapters 1 and 4 bots (cut first); phone2 with Bran; fold_open touch bot with the cut version; app 1 saves from after the sent captain and from before the lent hammer.

NEEDED FROM OTHERS: nothing for app 2. A wish with the exact edit stands under FOR MAIN in round5_lines.md: a fight should open its pause when the screen goes dark (autoPause); three tools must close it then.

- 브란의 필살기를 쓰는 도중에 앱이 꺼져도, 다시 열면 모아 둔 햇살이 그대로 남아 있습니다.
- 지난 앱에서 하던 저장을 새 앱에서 열면 같은 자리에서 이어지고, 브란이 나설 차례에는 브란을 직접 움직이게 됩니다.
- 이야기 도중에 지도로 다른 마을에 다녀오거나 왔던 길을 되돌아가도, 할 일이 사라지지 않고 이어집니다.
