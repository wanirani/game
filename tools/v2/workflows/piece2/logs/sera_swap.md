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
