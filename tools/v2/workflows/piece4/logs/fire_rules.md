FIRE-RULES log (round 2). 14:40 UTC start: common, round2, brief, sheet, iron_rules, ally, movers, forge read.
14:46 grates, breathing fire, strokes (gate the waves of chain_waves), guests, cells written in movers.js / guests.js (new) / sim.js / bran.js; seedrun 180/180. Tests next.
14:54 Steps 1-5 of the brief are in the rules and proved (forge_rules_test section 8, 165 passed; seedrun 180/180): fire, grates, strokes, guests, cells. Gareth's lines 1, 2 in.
  Decisions: (a) the lee is 160 x 200, not 110 x 200: Bran's body pushes the hunter to 46 px beside his middle, he is 28 wide himself; published as flame.split { x, z, w, l }, so the picture has the same box. (b) Bran on a sun: a stick held straight against his back slides the hunter round him (ally.js roundHim). (c) the four fires breathe in step; every new life begins with a pause. (d) it throws him to the side he is on, 60 or until he is out of the box, never into another. (e) the grates start 0.3 s after each other; a body under one holds it at 0.42 until it is gone. (f) a new field `wk` 0..1 = how far the warning has run (grates and fires). (g) the waves of chain_waves come one with each stroke; the stroke of the 22 s never is the third. (h) after a fall the whole group stands up again, also they who were dead. (i) event more: flameOut { id } (the last fire is out for good, round 4).
14:54 step 9 (length of fights): baseline measured next.
15:02 step 9 done (tune.md, 14:58), step 7 done (forge_rules_test section 9: 10 pairs, all "unhurt, reels"; two holes closed: the shield of the played Bran now meets a `charge` that breaks a guard (Gareth), and a chain on it hauls the thrower), step 8 done (PLAY_API 21.1, 21.4, 21.4b, 21.4c). Next: the running game (needs load < 8), lines for other lanes.
FOR HOLD: sim.mv.smith { x, z, n, wait, k, state } and the event stroke { id: 'chain', n } 1..3; each stroke calls the next wave (0 awake, 1 after stroke 1, 2 after stroke 2, stroke 3 in the empty room, 1 s after the last foe). The event 'done' (room clear) comes BEFORE stroke 3: end the scene on stroke n 3, not on the clear. A fall: n = 0, the whole group sleeps again at its places; wake it again (wakeGroup).
FOR ENGINE: (1) game/index.js _keepNight: `for (const e of this.sim.enemies) if (e.dead || e.state === 'dead') n.dead.add(...)` -> add `&& !(e.group === 'chain_waves' && !this.host.flag('p4_chain_cut'))`; without it a reload in the middle leaves the smith with nobody awake. (2) respawnAt(d.x, d.z, d.y, d.cells) at the rest spot. (3) sim.guests = [{ id: 'bran' | 'smith' | 'osvin', x, z, r: 18, on }] from people.
FOR CAST-FX: flames[i]: state 'warn' + wk 0..1, 'on' + k, split { x, z, w, l } (a new thing beside x, z: the free box); grates[i]: k, state, wk; gy = the floor both stand on (heights of the game, LIFT is in).
FOR FORGE-A: `goes: 'smith'` on one corpse of wave 1 and one of wave 2 of chain_waves; `cells: 2` on cool_rest; more light foes: tune.md 14:58. The wall end at x 900, z 750 catches a hunter who walks straight south past grate 2 at x < 914 (its free side is 870..990): a small thing.
15:16 verify1_play P2 (3,4,5) and P4 in; SOUND's (a) in (Bran's weapon 'iron' in moves.js and ally.js); play_rules_test knows `rings` as a shape (Gareth's anvil). Pictures: he walks past Bran in line (p1/lee_*.jpg); the fires are not drawn yet (CAST-FX/ENGINE), look again later. My sound_anvil_check started without looking at the load (it was about 11): a slip; its times are worth nothing, its results stand.
15:28 Re-read the brief (40 min). Looked at the fires in the running corridor (CAST-FX draws them): rhythm clear, warning lines clear, the fire parts at the shield (s1, s2, s4.jpg). The falling GRATES WERE NOT DRAWN BY ANYBODY: tried in a copy, works, exact edits for FORGE-A and ENGINE in verify1_play.md P6. New: in its warning a grate slips by a hand and shakes (k 0.06 .. 0.11), so the picture warns too. SOUND's check --fight: 14/14. Next: real touches through the corridor and the grates.
15:40 Real touches (thumb stick and call button through CDP, fold_open, copy of the tree): fires 2, 3, 4: call, slip behind Bran, through: 0 hurt. Fire 1: my touch came before the pad was drawn, so nobody was called: he runs through and loses 14 (that is the rule). Grates: well timed = through all three unhurt. s5, s6, s7.jpg: one sees when a grate is up and when it is down. ENGINE draws the grates himself since 15:24 (area.js), so P6 is closed; I marked it. sim_lines.md: no new line. verify1_worst: nothing open for me.
15:44 CORRECTION of 15:40: "my touch came before the pad was drawn" was a guess and is WRONG. Second run with the pad drawn and the shield on the button (t1/fire_00.jpg): the first touch at fire 1 again calls nobody (cut_1 near, who = bran), fires 2 to 4 answer. Cause not known yet; looking for it.
16:06 THE LOST FIRST PRESS, what is known. Only seen when my harness had stopped the game's own loop (`_pageHidden`, ticks by hand) AND took a screenshot right before the first touch: lost in 3 of 4 (the touch reaches the page, the rules emit neither `call` nor `deny`). Loop stopped, no screenshot: 0 lost of 4. The game's REAL loop with a screenshot, fresh browser each time: 0 lost of 4. Likely (not proved): game.syncPad() runs only in that loop, so the pad was not kept awake. Not seen in the rules, nothing changed for it. A tool that ticks by hand must not trust its first touch after a screenshot.
      Real touches, whole corridor, loop by hand, no screenshots (touch2.mjs): 4 fires, 4 calls, 0 hurt, no page errors. Grates by touch: well timed 0 hurt; badly timed: he waits at the closed grate, then through, 0 hurt.
      A first comparison (dbg2) was worthless: my reset switched Bran off from outside. It raised a real question, now a test line: called to fire 1, 2, 1, 2 he comes each time.
      Test 173 lines (175 with --expose-gc).

REPORT FIRE-RULES, round 2, 14:40 to 16:12 UTC

DONE
1 Breathing fire (movers.js). Bot that knows the trick: 30 runs, 0 burns, 4 calls. Running through without Bran costs 28 to 70 in all (mean 46), always alive at 보통. Bran is in reach and free from 24 of 24 spots, also when called to the same fire twice.
2 Grates: going round never waits; a well timed start passes all three; warning = slips and shakes.
3 Three strokes: real great hall, 3 waves, 3 strokes, 54 s at most (simple bot); a fall starts the count at 0.
4 Guests (new play/guests.js), two at most; no fallback needed. 5 Cells after a fall.
6 Gareth's lines 1 and 2 are in; no more came. SOUND (a): Bran's weapon is 'iron'.
7 Haul and charge: 10 pairs in one table, all "unhurt, the thrower reels".
8 PLAY_API 21.1, 21.4, 21.4b, 21.4c, 21.6.
verify1: P2 parts 3 to 5 and P4 in. P6 (grates struck unseen) found by me, drawn by ENGINE.

PART: 9 LENGTH OF FIGHTS. Brothers' health x1.33, smith x1.30 (both at the limit), black iron holds longer. 보통, usual player, seconds of aim: ranch 13/16, twins 21/28, Loren 10/14, Markus 11/14, Rolf again 11/9. STILL TOO SHORT: Rolf's post 8/14, Bern 16/26, yard 14/26, cart 13/26, gate 19/45, chain 29/55 as a bare fight. 2.0 to 3.0 openings each, so more health would make sponges; more foes are needed (below). Won 100 %, road with armour 95 %.

PROOF, last run 16:07: seedrun 180/180; forge_rules_test --expose-gc 175/0 (2,000 wild runs: 0 stuck; garbage per tick no more with fires, grates, guests); play_rules 350/0; call_rules 52/0; bran_rules 45/0; whip_check 89/0; play_motion_check 53/0. sound_anvil_check --fight 14/14 (15:21): smith and knight are heard. It does not play fires or grates; I did not listen to those in the real corridor.

LOOKED AT (forge corridor, fold_open, a copy of the tree): the rhythm and the warning lines are clear, the fire parts at the shield, one sees where to stand; grates up and down can be told apart. Real touches, ticks made by hand: 4 fires, 4 calls, 0 hurt; grates 0 hurt.

ONE THING NOT FULLY EXPLAINED: a first press on the call button was lost (no call, no refusal) in 3 of 4 tries when my test had stopped the game's own loop AND took a screenshot just before. With the real loop and the same screenshot: 0 of 4 lost. Likely the test's doing (game.syncPad runs only in that loop), not proved. My log at 15:40 gave a wrong reason; corrected at 15:44 and 16:06.

DEPARTURES: free box behind the shield 160 x 200, not 110 x 200 (Bran's body pushes the hunter to 46 px beside him). The four fires breathe in step. Each stroke calls the next wave; the 22 s stroke is never the third. After a fall the whole group stands up again. Test: Gareth's health line loosened to >= 3500 because his lane changed it.

EDITS NEEDED, FORGE-A, src/v2/world/forge.js (not in at 16:07):
- line 131: `goes: 'smith'` on one corpse of wave 1, and one corpse with it in wave 2; without it nobody walks to the smith.
- line 229, cool_rest: `r: 60,` -> `r: 60, cells: 2,`
- more light foes, measured, logs/tune.md: ghosts +2; cart +1, +2; gate +1, +2, +1; side +1 skeleton +1 bat; gap bats +2; chain +1, +1, +2 or 3 corpses. None in the yard or with Bern: these two stay short.
- small: the wall end at x 900, z 750 catches who walks straight south at x < 914.
GARETH: put the same rows into STEPS4 of balance3d.mjs.

FOR HOLD: sim.mv.smith { x, z, n, wait, k, state }; event stroke { id: 'chain', n } 1 to 3. 'done' comes BEFORE stroke 3: end the scene on stroke 3. After a fall n = 0 and the group must be woken again (wakeGroup).
FOR ALL: mv.grates and mv.flames have wk (warning 0..1), gy (floor); flames[i].split { x, z, w, l }.

TO KNOW: in my last balance run a beginner beats the captain in 5 % of single tries at 보통 (usual 80 %). GARETH's lane; his report says two or three falls.

NOT MEASURED: frame time (load 9 to 22 all the time), a real phone, a person playing, lab2, Bran played in the corridor in the page (rules only).

대장간의 불길 회랑에서는 불이 일정한 간격으로 타오르고, 브란을 불러 방패 뒤에 붙어 걸으면 다치지 않고 지나갈 수 있습니다.
떨어지는 쇠창살은 흔들린 뒤에 내려오고, 사슬을 치는 대장장이는 적을 모두 물리칠 때마다 한 번씩 내리칩니다.
몇몇 싸움은 아직 계획한 시간의 절반쯤에 끝나서, 다음 작업에서 적을 조금 더 세워야 합니다.
