# VERIFY5 log
17:44 start; briefs, reports, logs of the three lanes read (box to 19:00). App 1's release chain (rel3: screens on both devices + one more) still runs on the same processors: left alone.
17:50 REPAIRS chapter.js (a fall, app closed before she wakes: B.cur), ui/model.js (goal read_mirrors -> cloister): AUDIT's two edits, checked by the chain. nightfx.js line of DRESS was already in the tree. Node: seedrun 180/180, validate, folds, whip 82, motion 53, story 1 strict, title_saves, fonts, fxlink OK. Whole walk on RED MOON running (nobody had walked it). AUDIT's 'falls 0' is wrong: its last run has 1 fall (Sera, second candle).
17:58 Seven candles PLAYED BY HAND with touches (Fold, 보통, middling reactions): change to Sera understood (fade, title 「세라 — 예배당」, goal, staff on the button). Four nuns of the second wave blew out 5 of 5 lit candles and left her 47/167: 2.5 min instead of 87 s. The lesson only said 'strikes three times' -> now 「공격」 — 촛불을 끄러 오는 유령을 친다 (PIECE2.md + tables; story 2 strict, sheet, fonts OK). Seventh candle: window burns, both full again (main session's edit works), back to Kael by the west door.
18:03 REPAIRS p2_events.js: (1) row 57 moveHero into the room under the cut: Sera spoke all her lines from behind the door post (found by walking in; stage_check sets him down elsewhere). (2) wait 1.2 s before the talks after a fight (rows 29, 33, 50, 61): Sera offered bread while the armour he had just beaten still stood there. Armour: 100 of 167 left with middling play, no longer narrow.
18:05 WHOLE CHAPTER ON RED MOON by the touch bot, Sera played (nobody had walked it): 95 beats, failed 0, helps 0, page errors 0, context lost 0, falls 2, 17:45-18:03. Chain (SOLO) started on the tree with the repairs.
18:09 HAND PLAY seven candles to the inn's end card, fold_open, DONE. Every step by touch: chapel as Sera, four soldiers, seven stopped figures, armour (100/167 left), bride (fell once at her half, stood in the chapel with full health, went back, she had 1929 of 4900), the bind (she plays; two lights 8 s apart; one light missed because the bride stood outside the ring), knell, both anchors, home, table. No stop, no page error.
  The end is good: the soup talk with candle and bread, the wide ring on the end card.
  FOUND AND REPAIRED: at the inn the goal says "sit at the table" but the label came only within 78 px of the bench's middle; at the table's right third nothing answered. world/inn.js line 34, r 78 -> 150, tried in the page: ok.
  SEEN, NOT TOUCHED: his swinging hand comes into the left edge of Sera's picture "줄이 없어요"; a lantern press in the last 0.2 s of its rest is lost; fight at the front or east edge of the mirror room: half the picture is black.
  Chain so far: story sheet tables rules reach beats meter states wood loose all OK.
18:10 CHAIN with the repairs: 14 of 14 OK, 87 of 87 rows, 394 s (one browser). Now the cut rows. FOUND: after the row case_past he stands ON the altar (y 79), in my walk and in AUDIT's.
18:14 WITHDRAWN: "stands on the altar": played by hand he stays on the floor; the bots' last tap of the talk had landed on the jump button (y 79 = top of a jump).
18:19 Cut version, rows from the prop to the anchor (--cut 1): ALL OK. LIGHTS ON TOP OF EACH OTHER, phone2 and fold_open, chapel (lantern + candles + red window + target ring) and mirror room (lantern + red ring + four beams): tiles stay readable, orange not yellow; only the 0.1 s of a blow is white-yellow. The strike flash on phone2 hides her face for 2 stills of 6 ticks (0.2 s): does not disturb. In her own lantern light Sera herself becomes one cream shape on the phone, face lost.
18:20 app 1's saves with Sera: 17 of 17 OK. Films in motion looked at (18 rows, every 24th tick). FOUND AND REPAIRED: on the bride's page "나는 아직 스무 살이야" a slow reader saw her red thorn whip hang straight across her face for about 2.5 s (her own gesture lifts the whip hand to the cheek). nightfx.js _whip: at rest, hand higher than 64 over the floor -> the thorns fade. Seen again: face free of it, only the hand passes.
18:30 chapter4_states whole: ALL OK, exit 0, 512 s. Saves of app 1 in the cut version: exit 0. game_story boot: exit 0. Gate film's second picture (two sisters behind the wall) read as cut-off torsos under empty windows: camera closer (films2.js agnes_gate), looked at again: two sisters with lamps at the wall. Agnes holds the rope in anchor_past (seen). Veil frame into 1697: 385,802 triangles / 44 draws again, 2 readings, then 202k / 35.

18:40 Queen's save apk14 again: won here (45 s) and in rel3. Bride to end card after the last edit: 140 s, falls 0. alloc yard 17.8 KB, chapel Sera 21.9 KB. Map and title looked at on phone2.

## REPORT
VERIFY5, round 5 (17:44 to 18:40 UTC). VERDICT FOR OWNER APP 2: BUILD. Nothing I found stops the chapter.
Log: /home/user/game/tools/v2/workflows/piece2/logs/verify5.md ; ten worst: /home/user/game/tools/v2/workflows/piece2/logs/verify5_worst.md ; pictures: /tmp/claude-0/v3d/p2/verify5/

STEPS
1 Both chapters hold: DONE. 2 As the owner: DONE, two shortcuts named below. 3 The eye: DONE. 4 Speed: PART (no times on a phone). 5 Repairs: DONE.

NUMBERS
- Chapter 2 whole, RED MOON, Sera played (never walked before): 95 beats, failed 0, helps 0, page errors 0, falls 2, bride 128 s.
- Chain 14 of 14, 87 rows, 394 s with one browser; run BEFORE my last three edits (nightfx, films2, inn), which I checked singly. Cut version, ev4_prop to ev4_anchor_cross: OK. chapter4_states whole: OK.
- App 1's saves: 17 of 17 with Sera, cut version also OK.
- Chapter 1 bot, before the graveyard to the ending: helps 0, page errors 0.
- Saves of apps 11 to 15: 4 OK, 1 HELPED (apk14, the queen's first act not won). Same save again: won in this tree and in app 1's. So chance, no regression.
- Node: seedrun 180/180, rules 302/0, story 1 and 2 strict 0/0, sheet, validate, folds, sound link, world_verify_node: OK, run after my last edits.
- After my last edit, armour's door to end card once more: bride 140 s, falls 0.
- Speed: textures at most 101.3 MB with both heroes (limit 112). Play view 76k to 205k triangles. OVER: under the veil into 1697, 385,802 / 44 draws (measure 290,000 / 42), not seen by the player. Garbage: yard 17.8 KB a frame; chapel with Sera 21.9 KB (aim 18, MISSED).
- Mirrors' guard: none exists, because the live mirrors were never built. Nothing to make fall.
- App size: shipped files +0.2 MB over app 1, so about 34 MB.

MARKS (VERIFY4 -> now)
Supper 3->4 he sits, faces and candle are seen. Waiting flame 4->4. Rose window 5->5. Still table 4->4 best idea, west side dark. Bride 4->4 fair; her hand still passes her face. Anchor 3->4 ropes are held, six sisters readable. Inn 3->4 warm ending. Hill 3->3 better near, far slope plain. People 3->3 fists. Map 4->4. New: Sera as heroine 4, light in the hand and the change is understood. Rooms 4. Mirrors 3, lit glass m3 looks like a door.
The end moves: bread, candle, the bell that sounds different.

REPAIRED BY ME (each checked again)
- nightfx.js: the bride's red whip hung across her face on "I am still twenty".
- p2_events.js: Sera spoke hidden behind a post in the stopped hall; talks opened while the beaten armour still stood there (4 rows wait 1.2 s).
- films2.js agnes_gate: two sisters looked cut in half.
- inn.js: the right third of the table did not answer.
- chapter.js, model.js: AUDIT's two edits. PIECE2.md and p2_tables.js: one lesson text.

VERIFY4'S WORST: 1, 2, 4, 10 SOLVED; 3, 6, 8, 9 BETTER; 5 fists, 7 red barred window NOT.

DEPARTURES
- In the hand play he fell once to the bride; after the bind I set his health to 80 by script to save time.
- One saves run used app 1's frozen tree, reading only.
- AUDIT's "falls 0 in all three" is wrong: its last run has 1.
- Taken from the lanes, not measured by me: 414 s with nothing new; AUDIT's meter.
- Not checked: sound, a real phone, 120 Hz.

MAIN SESSION, BY NAME
- tools/deploy: nothing to add. Every line of ship_add.txt is already in v2_ship.txt or web3d_ship.txt and on disk. New hand files must be added if hands-3d brings any.
- Freeze rel4 from the tree as it stands, then `SOLO=1 bash tools/v2/chapter4_chain.sh <dir>` and the 52 checks.
- If hands-3d is merged first: stage_check of both chapters, body3d and the chain again. The build need not wait for it.

STILL NOT GOOD (worst first)
Fists; the queen's first act; 414 s with nothing new; red barred window; dark hall and court; idle gestures in close pictures; flat windows; a lantern press in the last 0.2 s of its rest is lost; the speed points above; small words (phone map hides the graveyard's name, 「4장」 on the title).

FOR THE OWNER
2장 「장미 수녀원」은 처음부터 끝까지 이어지며, 가장 어려운 붉은 달 난이도에서도 자동 플레이로 막히지 않고 끝났습니다.
예배당에서는 세라를 직접 움직여 촛불 일곱 개를 켜고, 신부가 카엘을 묶으면 세라의 등불로 풀어 주게 됩니다.
먼저 예배당부터 여관의 마지막 장면까지 이어서 해 보시기를 권합니다.
인물들의 손이 아직 주먹처럼 보이고, 1장 밴시 여왕의 첫 싸움은 여전히 어렵습니다.
실제 휴대전화에서 얼마나 부드럽게 움직이는지는 아직 확인하지 못했으니, 끊기는 곳이 있으면 알려 주시기 바랍니다.
