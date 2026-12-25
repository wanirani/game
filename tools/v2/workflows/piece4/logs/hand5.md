# HAND, round 5. Began 23:15:53 UTC, box ends 00:45:53.
- 23:18 read all. bran_strips.mjs: +stop, runblow, struck, heavy, fall, three, --dpr, --n. Item 4: pad thin (ui/pad.js thin, ui/index.js, ultshow.js _thin -> state.thin): written, not yet seen
- 23:22 item 2: tools/v2/hand_clock.mjs (new, 5 s). Before: next blow 16 ticks after blow 1 (hunter 13), 30 presses lost without a sign in the first ticks of blow/plant/bell/jump. Now 13 and 0 (jump twice in the air 3). moves.js c1/c2 cancel .21, c1 mv 1.25->1.2; bran.js keep()
- 23:23 strips a (yard, 2 ticks): run, turn, stop, guard walk, struck, heavy read well. Faults: blow 1 turned the shield behind his back, painted side backwards (oath.js new stance blow, moves c1 tail .05); hit flash covers the small foe
- 23:26 strips b (ram, parry, shove, plant, guard, bell, jump, three): ram and shove read best. RANKING of faults: 1 the fall (110 kg flies like a leaf, shield waves) 2 blow 1 (shield behind his back, hammer sails through it) 3 light of the quick blows drowns the soldier 4 riposte (shield wanders behind his head while the foe still sways) 5 plant (hammer pokes 18 cm out before the shield) 6 guard walk (same, up to 25 cm). Mended: oathclips.js knockdown=death_front, oath.js blow/shield_push/plant/guard/bran_fall, moves.js c1 strike/tail, fxbridge.js pow .8 (needs DRESS line)
- 23:27 item 6: ult_alloc.mjs runs again (stand-in moon, moonK, state): great blow 39 bytes, bell 219 bytes a frame
- 23:30 docs PLAY_API 21.8, UI_API end. bran_rules 57/0, play_rules 356/0, motion 53/0, oath_check, body3d all aims, blow_check 25/0, seedrun 180/180, hand_clock OK. Load 25: page tools wait in a queue (c.log)
- 23:38 after-strips c: guard walk, plant, riposte, combo good. Oath in arena_n with Loren (d0 before, d1 after): pad fades to .12, back at 2.24; dawnshow eye 0.2 rad off his back: Loren seen beside him all through (before: hidden 1.1..1.97 s). Side view: row further into the picture (side 215->285)
- 23:42 fall mended again (kneel behind the shield, then down: oath.js bran_fall kneel to 1.36 s). The bump into a heavy one was a white ball that hid both (8th fault): branfx.js bump light/sparks lower and over the rim, fxbridge pow .8 for all iron but F. Sheets in /tmp/claude-0/v4/hand5/sheets
- 23:49 rerun after last edits: bran_rules 57/0, play_rules 356/0, motion 53/0, oath good, blow 25/0, body3d ALL AIMS MET (271), hand_clock OK, seedrun 180/180. Browser queue (runc.sh) waits for load < 14 since 23:40 (load 18-24)
- 23:50 item 3 (the change), judged on the pictures of round 4 (19:11-20:16, nothing there changed since): who, where, faces of the buttons, first notice: clear in the first second; one Bran, the hunter stands aside. Flaw: the hunter's buttons light up for the 0.16 s of the closing veil after a talk -> ultshow._thin holds them at a breath until the change is done (to be seen in sw/)
- 23:57 fall seen to its end: clean. bump: its str 'F' -> 'H' (moves.js; its feel was H already), so its light is the small one; c3/bump.jpg to come
- 00:00 bump str put back to 'F' (it decides in the rules whether a gritted foe gives way; the picture read feel 'H' already)
- 00:00 the change seen (sheets/7_change.jpg): the buttons of the one who goes stay a breath under the veil, both ways. ui_check 4098/0. Running: swap_states, then thumb, screens, ult film
- 00:01 bran_swap_states ALL OK (33). swap3 looked at: clear
- 00:16 thumb_check 24/0. Baseline tree /dev/shm/hand removed. Queue was stopped by its time limit at 00:09, started again with what was left (ult film, screens, fight strips); load 16-25, waits for < 14

## REPORT (draft 00:16, the browser jobs above still open)
Six worst moves mended (sheets 1-6), 7 = the change. See the final lines below.
- 00:23 hunter's great blow filmed (hand5/ult/square.mp4, sheets/8_moon_pad.jpg): pad a breath from 0.2 s, coming back at the slam
