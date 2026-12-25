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

- 00:33 screens_check fold_open 211/1 (bag, allocation sample), alloc part alone again 8/0; fight strips of hunter and Sera looked at; Node checks run again after the last edit, all pass

## REPORT
REPORT, lane HAND, round 5 (23:16 - 00:35 UTC)

DONE. Strips of all of Bran's moves were looked at and ranked (log); the worst six are mended. Before/after: /tmp/claude-0/v4/hand5/sheets/1..6.
1 Fall: he flew like a leaf; now sinks behind the shield, kneels, lies down.
2 Blow 1: the hammer passed through the shield behind his back; now stops at the foe. 2-4 ticks of crossing stay in the change to blow 2.
3 Quick blows: flash and ring smaller (ring 76 -> 52; DRESS did presets.js).
4 Riposte: the shield stays before him.
5 Plant: hammer 17-20 cm ahead of the shield -> behind it.
6 Guard walk: up to 25 cm -> 0-1.
Clock (hand_clock.mjs, new): every press moves the picture at tick 1; next blow after 13 ticks (was 16); lost presses 30 -> 0, except a second jump (3), guard again (5) and during the great blow (by design). Five soldiers 9/10/11 s, unchanged (hunter 8/8/9); three soldiers 6/7/8 (was 7/7/8).
Change: name, place, button faces and hint are clear in the first second, nobody twice. The leaving hero's buttons lit up under the closing veil; now a breath (sheet 7).
Great blow: pad fades to 0.12 and is back before the hands are free, Bran and hunter (sheet 8, ult/square.mp4). Bran's eye stands 0.2 rad off his back: Loren, hidden 1.1-1.97 s before, is seen throughout; with a wall behind him the row stands further into the picture.
ult_alloc.mjs runs again: 39 bytes a frame in the great blow, 219 in the bell.

CHECKS, after the last edit: bran_rules 57/0, play_rules 356/0, motion 53/0, blow_check 25/0 (4 by hand), body3d all aims met (271), oath good, seedrun 180/180. In the browser: ui 4098/0, thumb 24/0, swap_states 33/33. screens (fold_open): 211 passed, 1 FAILED (bag open, allocation sample); the alloc part run again alone 8/0. So not repeated, cause not found.

NOT GOOD
- Ram into a heavy one: still a white ball for about 0.1 s. I moved my sparks and light; it hardly helped.
- He still shows his back in blow 1.
- Against five he is still about 1-2 s slower than the hunter.
- Great blow in the arena facing east: a pillar hides the 5th knight, and Bran himself just after the end (normal camera).
- The pause button fades with the pad.

NOT TESTED
- Presses in the 0.16 s before the change: by the code they are dropped; not measured.
- Presses during the faded pad: by the code only the drawing changes; no touch test.
- The shove in the strip tool: my strip showed him standing only; judged from earlier pictures.
- screens_check on phone2. No frame times (load 7-25).
- Hunter and Sera: one short strip each at small size, nothing wrong seen; Sera's third blow was NOT in it.

NEEDED FROM OTHERS: nothing. A wish for DRESS: a smaller flash when a heavy foe is rammed.

FOR THE OWNER
브란의 첫 두 망치질이 더 빨리 이어지고, 동작 중에 미리 누른 단추도 거의 사라지지 않습니다.
필살기가 나오는 동안에는 단추가 흐려져서 빛의 기사들과 적이 가려지지 않고, 끝나기 직전에 단추가 다시 돌아옵니다.
브란이 쓰러질 때 날아가지 않고 방패 뒤로 무릎을 꿇으며 무겁게 넘어지고, 방패를 들고 걸을 때 망치가 방패 앞으로 튀어나오지 않습니다.
