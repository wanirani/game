# LANTERN - log
- 04:56 UTC start. No older log. Tree 3cbf713.
- 04:59 step 1 DONE: tools/v2/play_seedrun.mjs + fixtures/seedrun_ch1.json (18 fights x 10 seeds, 259,942 ticks, 29 kinds of events; the places are kept in the base, so a change of world/ does not show; seen failing with callDur 5.01: 67 of 180). Old tree in /dev/shm/lantern for comparisons.
- 05:04 steps 2-8 written once, not yet tested one by one: KINDS ghost_nun 64, mirror_maid 130, elsebeth stub 3600 (models through modelOf); src/v2/play/lightables.js (candles, mirrors, thorns, fog, stands, wind, the stopped); sim.js callTarget / setCaller(id, level) / setGrowth / waves / hand bell. seedrun 180 of 180 equal, play_rules_test 213 of 213.
- 05:08 rules test: 213 of before + 44 new lines (all "P2") = 257 passed, 0 failed; seedrun 180 of 180. play_alloc: the same scenario alone, three times each tree: fight 1246-1336 old, 1278-1365 new; crowd 4604-4618 old, 4581-4600 new = inside its own spread.
- 05:11 waves in the rules (HILL's rows already carry wave: they need nothing else); meter of the second piece runs: balance3d.mjs --piece 2, 18 rows, HILL's real places for 7 groups; chapter 1's meter is line for line the same as the old tree (50 seeds, 18 fights x 3 players). First numbers: most groups shorter than their aim; next: tuning.
- 05:15 meter tuned: ghost_nun 64 -> 84, mirror_maid 130 -> 220 (grit 2); chapel proof in the rules test (candleBot in play_bot.mjs): 240 of 240 runs lit in under 90 s.
- 05:20 every P2 line was seen failing with its rule taken out: play_rules_mut.mjs, 47 rules (three rows were repaired and run again).
- 05:27 meter on three difficulties (60 seeds): normal beginner falls 2.1 fighting 4.4 {;normal usual falls 1.1 fighting 4.3 {"co;normal good falls 0.0 fighting 4.2 {};
  TO HILL: gate_corpses is over in 20-23 s (aim 28, a hold is 22-30); three more corpses as a fourth wave give 27-30 s with never more than 5 on their feet: in rosehill.js add [560, 1880], [660, 1850], [740, 1884] to G_CORPSES and make the wave i < 3 ? 0 : i < 6 ? 1 : i < 8 ? 2 : 3 (from 'road' for the last three). Sheet: gate_corpses plague_corpse 8 -> 11. See the REPORT for finishArea (well, left, after, behind, daze).
- 05:35 PLAY_API section 16 written. sim.hold now also stops wind and flames; a hedge whose changing flag is set is open. The full mutation run on the final rules: 48 of 48 seen (this replaces the 05:20 line, which counted before the last rules). lab2 in the real page: 0 errors. All proofs run again on the final tree: seedrun 180/180, rules 261, whip 82, motion 53, chapter 1's meter unchanged, sheet check OK. /dev/shm/lantern deleted.

## DEPARTURES
- ghost_nun 84 health (sheet 64), mirror_maid 220 (sheet 130): the first guesses were over too soon in the meter.
- A nun who folds her hands keeps state 'dead' with e.folded and anim 'folded' (the sheet says a state of its own).
- How a wave comes is a table, TUNE.waves, which a spawn row may override.
- The convent's groups are measured on a plain floor until it is built.

## REPORT
LANTERN (piece 2, round 1), 04:56 to 05:35 UTC. Whole tree, nothing committed by me.

BY STEP
1 play_seedrun DONE. 2 three kinds DONE (elsebeth stands only). 3 lantern DONE. 4 wind DONE. 5 stopped DONE. 6 events DONE. 7 growth DONE. 8 two minds DONE. 9 meter PART: all 18 rows run, three players, three difficulties, but 8 groups end well under their aim. Nothing was cut.

NUMBERS
- Chapter 1: seedrun 180 of 180 runs bit-equal; balance3d (18 fights, 50 seeds) same as the old tree, line for line.
- play_rules_test 261 passed, 0 failed (213 old + 48 new). play_rules_mut: 48 rules taken out one at a time, 48 seen by their line.
- whip_check 82, play_motion_check 53, sheet check OK.
- play_alloc: old scenarios inside their own spread. A floor with candles, wind and callTarget each tick: 31 and 98 bytes a tick, empty floor 48 and 84.
- Chapel: 240 of 240 bot runs lit all seven in under 90 s, worst 50 s.
- Meter, normal, usual player, s (aim): st_deep 13 (14), side_gate 6 (8), hill_ghosts 12 (14), hill_bend 14 (15), hill_corpses 11 (15), gate 21 (28), wall_bones 17 (14), court_well 12 (16), cloister 19 (28), ward_dead 15 (16), corridor 22 (22), ward_ghost 4 (5), bats 4 (7), maid 9 (10), chapel_door 7 (14), door_guard 28 (29), chapel_weep 35 (60).
- Falls over the piece without the bride, beginner / usual / good: normal 2.1 / 1.1 / 0; red 2.9 / 1.8 / 0; story 0.
- Each place asks for something else: street 3 up, two from behind; bridge 3 up on a narrow floor; gate 5 up, a third of the time some stunned by the hand bell; sick room one at a time.

LOOKED AT MYSELF
lab2 in the real page, by values: hedge rimmed and opened, both stopped figures freed, nun and maid walk and attack, 0 page errors. My picture shows only the room as it opens: nobody has SEEN the nun, the maid or a lit candle yet.

DEPARTURES
Nun 84 health (sheet 64), maid 220 (130). A folded nun keeps state 'dead' with e.folded. Waves follow TUNE.waves. Convent groups are measured on a plain floor.

EDITS NEEDED FROM OTHERS
- ENGINE, game/index.js _chars (needed before the hill is played: enemies of a later wave now show as faint standing bodies): after `const ac = L[i], e = ac.e, ...;` add `if (e.hid) continue;`; and `clamp(e.alpha, 0.12, 1)` -> `clamp(e.alpha, ac.kind === 'ghost_nun' ? 0.04 : 0.12, 1)`. Also leave e.hid out of shadows and plates.
- HILL, game/area.js after the lists line: `W.flags = flags ? { ...flags } : {};` and, for the chapel, `W.candlesHold = !!flags?.lantern_found;`. Without W.flags every wind blows, and a hedge opened earlier stands shut again (lab2's row says lit: false).
- HILL, world/index.js, st.spawns map, add: `...(e.well ? { well: e.well } : {}), ...(e.left !== undefined ? { left: e.left } : {}), ...(e.after ? { after: e.after } : {}), ...(e.behind ? { behind: e.behind } : {}), ...(e.daze ? { daze: e.daze } : {})`. The court_well maid needs `well: [x, z]`.
- HILL + STORY, a choice: gate_corpses 8 -> 11 (add [560,1880], [660,1850], [740,1884] as wave 3). Gives 27 to 29 s, but wins fall to 77 / 88 / 100 % at normal, 32 / 58 / 98 % on red.
- CONVENT: candles about 230 apart (81 s; 170 gives 35 s), every candle within 340 of a stand; cloister + 1 nun + 1 soldier as wave 2 (24 s).
- STORY: ids.kinds hp ghost_nun 84, mirror_maid 220.

NEXT LANES MUST KNOW
All fields, events and calls: docs/v2/PLAY_API.md section 16. The new events carry one plain object: hand on that object. Amber rim = sim.callTarget(), once a frame. Run play_seedrun after every change in src/v2/play.

STILL NOT GOOD
- side_gate, hill_corpses, gate, court_well, cloister, bats, chapel_door and chapel_weep are too short; their counts and places belong to the sheet and the areas.
- door_guard: beginner wins 50 %, usual 38 %; on red 33 %. Corridor on red: beginner 28 %.
- Model players fall into the gorge now and then (up to 0.2 a fight).
- veil and glass are sound names only.

세라의 등불을 부르면 가시덤불이 열리고 촛불이 켜지며 거울이 가려지는 규칙을 완성했고, 1장은 예전과 똑같이 움직이는 것을 확인했습니다.
유령 수녀와 거울 시녀는 규칙대로 움직이고 싸우지만, 아직 임시 모습이며 화면에서 눈으로 확인하지는 못했습니다.
몇몇 싸움은 계획보다 일찍 끝나고 수녀원 문을 지키는 적은 초보자에게 어려워서, 적의 수와 자리를 다음 작업에서 더 맞추어야 합니다.
