# DAWN (round 4) log
- 19:00 start. tree aecfc96
- 19:02 read all. PLAN: new src/v2/fx/dawn.js (own programs: dark, floor with line + long shadows, half sun, six MEN of light with shields of six ages as real meshes) and src/v2/game/dawnshow.js (camera to his hip, clock = hero.actT); UltShow hands its calls on to it, so game/index.js needs no new hook. Old ForgeFx wall stays as the fallback and for the captain.
- 19:09 written: src/v2/fx/dawn.js, src/v2/game/dawnshow.js, hooks in ultshow.js + forgefx.js, tool tools/v2/fx_dawn_look.mjs. First run.
- 19:14 TRY 1 (seen, arena_n): dark, line, six men, sun, shadows all there. Wrong: from behind one sees six brown cones, the shields are hidden behind the backs; the seven small and lost before the sun; he swings the hammer from the first tick; he is lit blue.
- 19:16 TRY 2 (seen): the shield of light is drawn before the man (depth pulled to the eye), bold rim and sign; the seven grow by 0.42 while they go; the sun smaller, all seven rays in the picture; new clip `vow` (branposes.js) with the rules' seconds; his own gold rim. Now six different shields are read at once.
- 19:24 TRY 3 (seen: arena n/e/s, yard e/s, corridor): in the corridor the eye stood inside the stairs -> it looks how high the floor behind him is; facing us, the men grew into the lens -> the eye is always behind him: when that is another side of the room, it is put there in the moment the lamps die (0.12 s) and back in a short dark 0.6 s after the hammer; where a wall is behind him, it stands beside him and goes a little way with the men, the sun between them. The shields go with their men. Fallback seen with &dawn=0 (plain line, six outlined shields, one ring, chord): works. White at most 0.007 of the picture.
- 19:30 COST (tools/v2/fx_dawn_look.mjs --only yard_n --cost [--hero kael], software card, fold_open; a picture of the blow against the one before it): Bran +57 / +74 ms mean (two runs), +132 / +185 ms worst, draws +4, overdraw 0.4 mean 1.06 worst, 470 particles; the hunter's great blow +101 ms mean (first run +70), +257 (+153) worst, draws +7, overdraw 0.21 mean 0.75 worst, 423 particles. So: about the same.
- 19:30 BELL seen large: new stance `ring` in char3d/oath.js and new `knell` keys: the head of the hammer strikes the painted side of the shield, sparks there, bronze ring to r 300.
- BRAN-SWAP did all three wishes: small foes are now carried 30 px before the seven. Seen: they stand in the row before the sun.
- 19:38 STEP 3 done: new game/branfx.js (owned by ForgeFx, events ram / shove / parry): wake of bronze lines and dust, crush ring r 150, shoulder on the shield, throw ring r 190, the parry sends long splinters up. First idea for the parry (one big turning splinter of steel) looked like a sheet of paper: thrown away. Strips parry, ram, shove, thrown seen large.
- 19:38 PICTURE: between walls the row keeps to his floor (corridor: all six stand on one line); seen from the side the eye goes back and along so that the seven stay in the picture (yard_e). Seen: fold_open corridor, yard_e; phone2 arena_n, corridor; tier low arena_n (same picture, 39 draws, 244 particles).
- 19:38 PROOF: fx_dawn_alloc.mjs: the oath 558 bytes a frame (boxed numbers, no object; the hunter's blow 212), the hands 13; bran_rules_test 52/52; play_motion_check 53/53; seedrun 180/180; fx_check all passed.

## REPORT
REPORT, lane DAWN, round 4 (19:00 to 19:55 UTC). All in /tmp/claude-0/v4/round4_tree, own files committed (9 commits "round4 DAWN: ...").

STEPS
1. The great blow 「새벽 서약」: DONE. New src/v2/fx/dawn.js, src/v2/game/dawnshow.js (owned by ultshow.js), forgefx.js hands the events over. The six are bodies (cloak, helmet, weapon), each behind a shield of his own shape with a half sun; gold line, run, half sun, long shadows, hammer, gold ring, lamps back from the wall outward, line 8 s. Fallback: `dawn=0`, or programs that do not build, draws the plain picture. Three tries written in the log.
2. The bell: DONE. Clip `knell` + new stance `ring`: the hammer strikes the shield's face (a little below the boss), bronze ring r 300.
3. Ram, throw, parry: DONE. New src/v2/game/branfx.js; largest ring r 190.
4. Sound: PART. The events were in feel/table.js already; I added only the 0.1 s of silence before the hammer and call the notes rising, one a shield. All render without clipping, the hammer is loudest (-13.0 LUFS-M). Judged by numbers only: nobody listened.

NUMBERS
- White at most 0.001 of the picture (rule 0.2), fallback 0.014. No page errors in any run.
- fx_dawn_look.mjs --cost, software card, one place (yard_n). fold_open, two runs each: Bran +57/+74 ms mean, +132/+185 worst; Kael's 「만월의 종」 +70/+101 and +153/+257. phone2, one run each: mean +3 both, worst Bran +44, Kael +31. Draws Bran +4/+5, Kael +7. Particle overdraw is HIGHER than Kael's: 0.4 against 0.22 mean, about 1.0 against 0.8 worst.
- fx_dawn_alloc.mjs (new): the blow 558 bytes a frame, Kael's 212 (stand-in tool); the hands 13. So "no garbage" is not zero: I found no object made per frame and believe it is boxed numbers, not proven.
- seedrun 180/180, bran_rules_test 52/52, forge_rules_test 176/176, play_motion_check 53/53, fx_check passed, fx_sound_link passed, game_check --only alloc fold_open ALL OK. These ran before my last edits to dawnshow.js (picture only: the fading of the six).
- magic_cost.mjs: FAILS one line, phone2/low particle ring 0.867 (limit 0.85). It failed so in this lane's earlier run too (0.857/0.878); it measures the hunter's bell echo, not this blow. It has no scene for Bran's blow, hence my own --cost.

LOOKED AT: fold_open yard e/w, arena n/s, corridor; phone2 arena_n, corridor; tier low arena_n; fallback; bell; strips ram, parry, shove, thrown; Kael's blow in arena_n (unchanged to the eye).

DEPARTURES: the camera cuts in the dark instead of flying when he faces the player. In narrow places the row is closer. With a wall behind him the view is from the side: weaker, the seven stand at the edge under the buttons. Edited two files of nobody, claimed in round4_lines.md: play/motion.js (oath, bronze), char3d/oath.js (one row).

NEEDED FROM OTHERS: nothing open. BRAN-SWAP did all three wishes (won-line, name of the blow, small foes carried).

FOR THE NEXT LANES: ult.dawn.on = the picture runs; UltShow hands all calls on. docs/v2/FX.md 21 describes files, seconds, cost, how to look.

STILL NOT GOOD: the touch buttons lie over the right end of the row (as with Kael's blow; fading them for 2 s would help, ui/hud.js). The ram's wake is modest. ult_alloc.mjs no longer runs as it stands (its stand-in lacks particles.moonK); I measured with a patched copy.

NOT MEASURED: a real phone or real graphics card; phone2/tier low cost; foes behind him; the called Bran / captain's shield wall was not looked at again (its drawing code is untouched, rules pass).

브란의 필살기 「새벽 서약」을 쓰면 죽은 형제 여섯이 저마다 다른 모양의 빛 방패를 들고 내려와 브란과 함께 앞으로 나아가고, 그 뒤로 반쪽 해가 떠오릅니다.
방패를 치는 종, 방패로 밀고 달리기, 적을 밀어 던지기, 맞받기에도 각각 다른 빛을 넣었고 모두 필살기보다 작게 만들었습니다.
실제 휴대폰에서는 아직 확인하지 못했으며, 벽을 등지고 쓰면 옆에서 보는 장면이 되어 정면보다 덜 멋있습니다.
