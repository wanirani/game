15:46 start; briefs, round5_edits, verify4 read (box to 17:46).
15:48 read index.js, heroes.js, bride.js, sheet 6, 7.3, 8.1, 10.4, 11
15:52 steps 2, 3 work behind the switch (address v2play=1): new file src/v2/game/duo.js; swap in the chapel, save + load as Sera, a fall as Sera: page errors 0, hero sera, candles stay
15:55 step 4: chapter4_beats (own copy with can.playAs, address v2play=chapel) rows ev4_case_now .. ev4_door_guard: 57 asked, 0 missing, 0 failed, 0 page errors, all real actions; swap back with the seventh candle, chapel_door fought by him
15:58 step 4/4b own test t2.mjs: hunter's save of app 1 with 4 lit goes on with him to the end; hers loads with her; a fall as her stands her up in the chapel; the seventh gives him back at the west door; her save opened with the switch off gives him and he ends it; page errors 0
16:04 states: ev4_candles_lit cut at ticks 1/45/420 as her, ev4_case_now, all bride rows, table: every save goes on, ALL OK (my copy fells the weepers a load brings back before the next candle; same with him)
16:13 LOOK swap filmed 0.1 s apart both ways (sw/): first film showed the talk camera sliding back AFTER the veil (0.3 s) and a blow for 13 at 1.1 s after his return -> camera is cut under the veil, he takes over three steps into the room, 1.2 s nothing hurts whoever took over
16:13 S1: near-white cloth has its own two numbers a body (charr.js uWh, cast.js CLOTH): folds + blue + warm side; grey tint of hers no longer used
16:15 STEP 5: can:playAs is TRUE in the live tree for the chapel (storyhost.js PLAY_SERA). AUDIT: she is playable. Addresses: v2play=0 = the cut version, v2play=chapel = the chapel alone, v2play=1 = chapel and bind
16:17 S3 title: phone2 first page 54-56 css px a row (was 41), settings 56 in two columns (was 33-36); the Fold unchanged
16:19 S3 map: names step aside for each other (mapview.js); screens_check p2 on phone2 so far all ok. S4, S5 written (stagecam.js aside, a quarter turn), not looked at yet. Step 6 (bind) written behind can:playAs.bride, off
16:24 step 6 bind.mjs (switch on): bound -> talk -> she plays on the tick of the last page, he stays in the thorns, two lights free him on his own spot with the bride before him; fall and save in the middle give him back; a second bind works without the story; page errors 0
16:29 forty seconds of her in the chapel on the Fold (s40.mjs, a small pilot of mine): found at once in every frame, staff and dome read, 4 candles in 42 s, no page error, up to 210k tris, textures 95.3 MB. To do: attack button and staff lesson show his whip
16:30 her pad: staff icon on 「공격」 and in her two lessons (icons.js staff, pad.js, hud.js, index.js pad.attack.mode); looked at on phone2
16:32 bind filmed with the camera that keeps him in the picture: she is seen 0.4 s after the last page, no jump; play_rules_test 302/0; fonts check passes. Running: rows 50-75 with both switches, then the cut version
16:35 rows ev4_chapel_changed to ev4_anchor_cross: both switches 73 asked, 0 missing, 0 failed, page errors 0; cut version (v2play=0) 69 asked, 0 missing, 0 failed, page errors 0. A real fight with the bots runs
16:36 a real fight with the bots in the page: 89.7 s, bound at 69.6, free at 80.9, bride sent, errors 0. PLAY_BRIDE = true
16:51 memory of tonight's convent: textures 98.3 MB cut version, 99.7 with her (staff), 98.3 in the mirror room; garbage of a fight of four in the chapel, her 22 KB a frame (him: see mem0)
16:57 S6: Edmund and the trapped woman are in the picture from their first word (stagecam.js _late, a 'far' picture when no near place is free): stage_check of chapter 1's four talks 7 of 7 pages in, before 2 outside and 2 under the box
17:00 S4 (sleeping dead behind a close picture are away too, index.js), S5 (quarter turn to the picture), S6 door (he keeps his head): looked at, good. Every talk of both chapters runs as a regression
17:07 S6 fires after a cut burn at once (anchors.js, only while a film or a talk holds the picture). Docs ENGINE_API 15.10, UI_API 11.3 written. 35 pages of the new chapter looked at. Queue: game_check alloc,ctx,turn; states both ways; chapter 1 talks
17:25 88 pages of chapter 2's talks: no face outside or under the box except three of the smith's chest (two show the chest on purpose, the third: the tool sets him down elsewhere? being checked). Garbage in the yard fight 16.5 KB a frame, standing 3.1 KB; turning ok

DEPARTURES: see REPORT

## REPORT (17:38 UTC)
SERA-SWAP, round 5. Both switches are ON: the chapel and the bind (storyhost.js PLAY_SERA, PLAY_BRIDE). Address: v2play=0 cut version, v2play=chapel chapel alone.

STEPS
1 VERIFY4 lines: PART (S rows below). owner_app1.md does not exist.
2 sc.heroId, both bodies: DONE. "Not one picture changes for the hunter" was NOT compared pixel by pixel.
3 playAs: DONE (new src/v2/game/duo.js).
4 Chapel as Sera: DONE. Save, fall, app closed at the seventh candle.
4b Both heroes can finish it: DONE, also her save with the switch off.
5 can:playAs: DONE 16:15.
6 Bind: DONE. She plays on the tick of the last page, no veil, the camera glides; two lights free him where he stood. A fall or a load in the middle gives him back; a second bind works. One whole bot fight in the page: 89.7 s, she 11.3 s of it, bride sent.
7 Cut version: DONE.

NUMBERS
- Beats, chapel_changed to anchor_cross: with her 73 rows asked, cut 69; 0 missing, 0 failed, page errors 0.
- States: candles_lit, stilled_free, bride_face, bride_sent ok with her; cut the same, but bride_sent only at tick 1. I stopped both runs there for time.
- play_rules_test 302/0, seedrun 180/180, fonts pass, turn and ctx ok.
- Textures of tonight's convent: 99.7 MB with her, 98.3 without (limit 112).
- Garbage a frame: yard 16.5 KB; chapel with 3-4 foes 22.2 KB her, 21.5 KB him. That is OVER the 18 KB aim, for him as well.
- Triangles at most 231,000.
- Talks of chapter 2: 88 pages (up to the bread at the door), no speaker lost. Three smith's-chest pages read "outside": two show the chest on purpose, one is the tool's placing (in the real walk he stands right).
- screens_check p2: phone2 27 ok, then the tool stopped at a missing saves folder of its own; fold_open 18+ ok, stopped by me for time.

S ROWS
S1 marble: DONE (court, chapel, dome, corridor talk).
S2 hands: LEFT, no second hand shape and no framing rule. In the 35 pages I looked at the one that disturbs is the smith's order, page 4.
S3 phone rows 54-56 px, map names apart: DONE.
S4 grey statues: DONE. They were sleeping enemies, not townspeople.
S5 her veil: BETTER, profile or face instead of her back.
S6: DONE. Edmund and the woman at the door are in the picture from the first word, he keeps his head, the opening's fires burn 0.15 s after the cut.
Verify4 no. 6 (supper backs): NOT touched.

LOOKED AT: swap frames both ways, forty seconds of her on the Fold (found at once in every frame), the bind in frames, her pad on both devices, 35 talk pages, the opening. Her attack button and lessons now show her staff and lantern, not his whip.
The dome is seen; its sound I did not listen to (same event as the call).

DEPARTURES
- The same Sim goes on (setHero), no new one.
- After the seventh candle he takes over at 5890,1140, not in the doorway.
- 1.2 s without harm after each swap.
- She enters the bind by the mirror room's door, or by the far wall if the bride is near it.

EDITS NEEDED FROM OTHERS: none.

NEXT LANES
- AUDIT's walks with her (16:36, 16:47) were before or just around the bind's switch-on (16:37): walk the bride once more with it.
- chapter4 tools raise bossBind by hand; in the bride's room playAs now refuses unless she really holds him.
- After a load in the chapel fell the weepers before lighting, or they blow candles out.
- stagecam.js changed how a picture is found. Of chapter 1 I ran only door, stclear, hang, opening: run all its talks, and chapter 2 from the bride to the inn.
- Docs: ENGINE_API 15.10, UI_API 11.3.

STILL NOT GOOD: closed fists; garbage in the chapel; the bind's own talk has no save, so stage_check never measured it; no hand has played her on a real phone.

FOR THE OWNER
예배당에서는 세라를 직접 움직여 일곱 촛불을 켤 수 있고, 마지막 촛불을 켜면 다시 카엘로 돌아옵니다.
신부가 카엘을 가시로 묶으면 세라로 바뀌고, 등불을 신부에게 두 번 비추면 카엘이 풀려납니다.
휴대전화에서 첫 화면과 설정의 단추가 커졌고, 인물들의 손이 주먹처럼 보이는 문제는 아직 고치지 못했습니다.
