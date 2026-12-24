# lane BRAN
12:32 start (no earlier log)
- 12:43 kit table (heroes.js: run, hands, tools, state, answer, off), BRAN_MOVES, play/bran.js (guard, ram, plant, ring, rays, oath, met charge), hooks in sim.js: seedrun 180/180 equal, play_rules_test 350/0. bran_rules_test.mjs + play/bran_yard.js (stand-in captain with his body)
- 12:45 bran_rules_test 45/45 (2,000 seeds no stuck state; Bran/hunter time 1.08; bytes a tick no more than the hunter); seedrun 180/180 again
- 12:50 running yard by address: index.html?scene=v2g&piece=4&hero=bran&area=lab2 (two soldiers, grave armour, the captain); duo.js by a table LANDS; motion.js poses; tools/v2/bran_strips.mjs = scripted acts as strips
- 12:52 first strips of 11 acts seen (no page errors): combo, guard, surge+walk, ram, bump, plant, bell, jump, oath, shove read well; to mend: riposte/heave swing the shield behind him after clip 1.0 s; block clip opens his chest; the hunter's blue dash streak on the ram; hammer does not touch the shield in the bell; the captain pushes with his hands, not with the shoulder
- 12:54 own poses made (play/branposes.js: brace, knell, shoulder, press); ram without the dash streak; small foes leave the ground (picture only); measured: captain's front knee/foot stands 7-28 px inside the shield's low tip while they hold, feet still (0 px) from 0.6 s on
- 12:57 the shove: measured in Node (tools/v2/bran_fit.mjs) and in the running game: shoulder, arm and fist lie on the shield within 6-7 px, feet 0 px from 0.6 s on, axe low behind him; the stillness (0.12 s) now begins when iron lies on iron
- 12:59 heave, riposte, bell and guard mended and seen; 17 sound rows bran.* in feel/table.js (all files exist); rules 45/45, seedrun 180/180
- 13:03 bride_states 17/17, play_rules 350, motion_check 53, oath_check good, sound_check passes; running chapter4_beats (Sera's swap)
- 13:05 chapter4_beats --sera 1 ALL OK (81 rows, 0 errors); tools/v2/bran_touch.mjs: real touches, 10/10, 39 draws and 163,397 triangles in the yard; the pad still shows Sera's staff/lantern for him (edits in the report)
- 13:07 last run of all tests good; temporary folders removed

## REPORT
LANE BRAN. Finished 13:07 UTC of a box to 15:02. Try it: index.html?scene=v2g&piece=4&hero=bran&area=lab2 (foes=0 = empty yard).

STEPS: yard DONE. 1 kit and duo table DONE. 2 moves DONE. 3 guard DONE. 4 ram, plunge, plant, bell DONE. 5 rays, 「새벽 서약」 rules DONE. 6 charge met by the shield DONE, gap slightly over at three moments (below). 7 feel PART (sounds never heard by an ear). 8 tests DONE except play_cliptrace on his moves and chapter4_states.

NUMBERS
- bran_rules_test 45/45 (2,000 random seeds, nothing sticks). seedrun 180/180, play_rules 350/0, motion_check 53/0, sound_check and font check pass. Sera: bride_states 17/17, chapter4_beats --sera 1 all OK (81 rows, 0 page errors).
- Time against the hunter: total 1.06-1.08. By group: three soldiers +24 to +31 % (OVER 15 %), corpses and mage 0-4 %, armour 0-2 %, armour and two +8-10 %. He loses up to 40 % more health in the last group. The bot does not use ram or plant. Damage kept at the brief's values.
- Shove in the running game: feet 0 px from 0.6 s on; before that both are pushed back about 0.5 s on planted feet, by design. Gap: +7.2 px in the frozen first picture, -3 to -6 while they hold, -7.0 at 0.42 s, up to -8.8 in the heave. So over 6 px at those three. In Node (bran_fit.mjs) all within 6.
- Real touches (bran_touch.mjs) 10/10. Yard: 39 draws (effects' own draws not counted), 163,397 triangles.
- Garbage: his fight 1010 bytes a tick, hunter 1145.

LOOKED AT (0.05-0.15 s strips, Fold): all 17 acts. Good: shove, heave, ram, plant, guard, surge, oath. In blow 1 the shield swings behind his back. In the bell the hammer passes before the shield rather than clearly striking it.

DEPARTURES: own poses made in code (branposes.js), library clips opened his chest. The 0.12 s stillness starts 0.05 s after contact. Bell shows the silver "nothing found" ring as a stand-in, bronze picture is owed. Small foes leave the ground in the picture only.

EDITS NEEDED FROM OTHERS
- game/index.js 181: this.duo.kael = this.duo.sera = this.duo.bran = null
- game/index.js 1308: attack.mode = kit.whip ? 'whip' : heroId === 'bran' ? 'hammer' : 'staff'; ui/pad.js 397: icon for 'hammer'. Now the pad shows Sera's staff, 「구르기」, 「등불」 for him; needs hammer, shield and plant icons and labels.
- game/index.js 395, 398, 408: they carry sim.duo.reso for anybody but the hunter; for Bran carry sim.bran.rays.
- game/index.js 1552: RIM_SERA is used for Bran, give him his own.
- HUD: five rays (sim.bran.rays) instead of the hunter's three drops.
- FX: a preset 'bran.bell' (r 300, bronze); then change the name in bronzeGo (bran.js).

CONTRACT
- A foe whose charge a shield can meet: kind row onGuard: meetCharge, meetGap 62, attack row charge: true. Example: play/bran_yard.js (yard_captain). His poses 'shoulder' and 'press' are laid on any such body.
- State: sim.bran (rays, rest, clock, stop, down), sim.meet = the foe held. addRays(), gustPassed(), meetCharge() from play/index.js.
- Events (sim.emit): guardUp, guard, parry, guardBreak, surge, ram start|catch|crush|bump|end, plant down|stand|end, bronze, floor, rays, shove meet|rest|heave|thrown|lost, oath start|line|shield|run|hammer|end.
- 17 sounds 'bran.*' in feel/table.js. duo.js table LANDS: one row an area.
- Tools: bran_rules_test, bran_strips, bran_fit, bran_touch.

NOT GOOD YET: slow against three light foes; pad and HUD are not his; bell picture; the shove was measured on the yard's captain only, the real Gareth fight must be measured again; sounds need an ear.

브란을 직접 움직여 망치로 치고, 방패로 막고, 밀고 달리고, 대장의 돌진을 방패로 받아 되밀어 내는 것까지 시험 방에서 할 수 있습니다.
아직 화면의 단추 그림은 세라의 것이고 가벼운 적 셋을 상대할 때는 카엘보다 시간이 4분의 1쯤 더 걸려서, 이 두 가지를 더 고쳐야 합니다.
