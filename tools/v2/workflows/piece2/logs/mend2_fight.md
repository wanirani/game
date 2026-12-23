# MEND2 FIGHT log
21:20 step 1+3 (first form): fx/presets.js back() along the line of sight (46 px, x y z), one blow leads per tick (lead()), rings/stars fade before the floor (engine.js soft(), floor:3), one floor pool of a blow at 0.26 (fx/index.js light), whip/fxlink.js no second ring on a hit, magic.js shotImpact smaller; square strip taken: every body readable
(real times: step 1+3 stood at 21:10)
21:12 step 2 numbers: white to gold, strong ones larger gold, dark edge, no red stroke; beside and above the bar on the side away from the hero, go with the body, two at most a foe (index.js number(), hud.js bakeNumber + the number loop)
21:16 step 6 withered bride: cold ring (hitGuard), word 「거울이 지킨다」 above her bar, dark mirrors light up at each blow (nightfx.js warded()); in the bind 「가시가 지킨다」; picture c/bride_low_32
21:20 step 8 the whip's trail: 55 sections on a curve, six rounding passes, thin tip and tail, folds go dark softly (whip/mesh.js); looks smooth in square and coffins
21:22 step 4 the blink: his colours stay, a cold edge beats (index.js RIM_SAFE)
21:24 step 5 lock-on: TUNE.lockSeen 0.4 (sim.js _lock; off in play_seedrun.mjs), a locked ghost is drawn with 0.42 at least (index.js SEEN); seedrun 180 of 180 equal, play_rules_test 303 passed
21:25 step 7 silhouette also behind foes taller than 118 (index.js _behind, _heroDraw), in and out over 0.15 s - pictures to come
21:25 step 3 again: a deflected bolt has no ring of its own, its red light is half; the word is said once in 0.35 s
21:27 step 7 looked at large: the bride and the queen (behind the queen he is dark blue, blue on her pale dress was not to be seen); pictures s/bride_0, s/queen_0
21:33 step 2 again: numbers of two foes in one place no longer lie on each other (hud.js clear()); his own loss stands behind his shoulder; phone2 square and hill looked at
21:45 step 9: the blow's light lies over the grass (no black blades), the skeleton mage's violet is dull until he casts, the ghost nun's warning is an even red (index.js, fx/index.js); step 3: shot glow fades above the floor; step 2: the newest number stands lowest, none leaves the picture
21:50 step 5 again: the locked ghost is drawn with 0.58 at least and a cold edge; before/after pairs ba_*.jpg made; whip_check 82 passed, fx_sound_link and fonts pass
21:55 step 7 again: softer before the bride (0.27); chapel_sera and elite looked at; final checks run
22:55 final checks: rules 303, seedrun 180/180, whip_check 82, fx_sound_link, motion 53, fx_check pass; game_check alloc NOT completed (two time-outs under load)

## REPORT
FIGHT, MEND 2, ended 22:55 UTC. All nine built and looked at; the closing alloc check did NOT complete.

1 DONE ring and star on the body struck, one leading blow a moment (fx/presets.js, magic.js)
2 DONE numbers white to gold, red only for the hero's loss, two a foe, beside and above the bar. PART with two foes in one spot: up to four in a column
3 DONE one flash, one ring, one word a deflect. Middle of picture, worst of 16: near-white square 7.28 -> 0.72 %, cloister 4.02 -> 0.58, hill 3.40 -> 1.86; mean red square 9.77 -> 1.61
4 DONE no grey statue, colours stay, cold edge pulses
5 DONE no new lock under alpha 0.4 (TUNE.lockSeen, 0 in play_seedrun.mjs); locked ghost drawn at 0.58 or more, cold edge
6 DONE bride warded: 「거울이 지킨다」, cold ring, mirrors light up
7 DONE (first step) hero shows through bride and queen; off in talks and on tier low. Before the bride he is a blue veil, not a clear figure
8 DONE trail smooth
9 DONE grass, mage violet, even red nuns

PAIRS /tmp/claude-0/v3d/mend2/fight/ba_{ring,numbers,deflect,blink,lock,bride_ward,silhouette,trail,grass,mage,nun_warning}.jpg
Fights differ run to run: pairs are similar moments, not the same frame. ba_silhouette is the same scene with it off and on.

CHECKS
play_rules_test: 303 passed, 0 failed
play_seedrun: 180 of 180 runs equal to the base of 2026-12-23
whip_check: 82 passed, 0 failed (once failed at 67 us, limit 60, under load; passed on rerun)
fx_sound_link: 맞물림 검사 통과
play_motion_check: 53 passed, 0 failed
fx_check: 모두 통과
build_fonts --check: 글꼴 검사 통과 (before the last edits)
game_check --only alloc, fold_open: FAIL 1, twice, both cut by my time limits (15, 25 min) at load about 30. Run 1 did pass its allocation line: fight 20252 bytes a frame, 17605 over shell, limit 32768; stopped in the later draw-call stage. Run 2 stopped before measuring. My own small run of that stage: six places, errors []. RERUN IT on a quiet machine.
magic2_alloc: PART. Corridor 8329, maids 12123, nuns 13043 bytes a frame; browser closed before the bride: her fight is not measured.
whip_fuzz (extra): 180147 violations, nearly all rope spacing with the root under the ground; 636 with a realistic hand and an odd target, worst 245 %. In whip/sim.js, last changed 01:21 UTC, before this lane; no old-tree run made. Not looked into.
phone2: square and hill only.

EDITS NEEDED FROM OTHERS: no exact edits.
STILL NOT GOOD: foes stand inside each other (FIGHTS 2); nuns share one pose and react stiffly (FIGHTS 7, clips); the grave-keeper is hidden behind the hero in the gate (FIGHTS 8, camera).

주인께: 때리는 순간의 빛과 고리가 이제 맞은 적의 몸 위에 나타나고, 여럿과 싸울 때 화면이 하얗거나 붉게 덮이는 일이 크게 줄었습니다. 적에게 준 피해는 흰색과 금색으로, 내가 잃은 체력만 붉은색으로 보입니다. 다만 적들이 서로 겹쳐 서는 문제는 남아 있고, 메모리 점검은 컴퓨터가 붐벼 끝내지 못해 다시 해야 합니다.
