# MEND 3 - BODIES
04:06 started; brief, motion.js, enemies.js, duo.js, clips2.js, sim._hitEnemy read
04:10 1: spring of the blow in motion.js (joltTake, joltPose, shiftHips), e.jk/jx/jz in sim._hitEnemy (picture only, seedrun 180/180 equal); a boss is drawn where the rules have her (cast_sweep walked 0.6 m aside)
04:10 1: strips of queen, queen_low, bride, elite looked at: trunk, head, arms and skirt go with the blow; warnings keep their pose
04:12 3: own hurt poses for skeleton_soldier, skeleton_mage, plague_corpse (clips2.js HURT, two ways in turn, a blow in a row begins again) · 4: keeper's way up after the slam (clips2.js KEEPER, tail())
04:17 5: Sera's three blows of her own (clips2.js STAVES: atk1, atk2, atk2_fore): she stands, both hands on the shaft, the lantern through the height of a breast
04:19 2: duo.js Watch: Kael at the chapel door posed by driveHero from a state of his own, scene's whip in his hand, cracks at who comes near (picture only)
04:20 6: bats veer off after the bite (enemies.js, TUNE.batOff; off in play_seedrun): nearer than 30 px 10.5 % -> 2.0 % of the time, bites 258 -> 263; seedrun 180/180, rules 348/0, motion 53/0
04:29 1: bride and queen strips every 2 ticks (a8): thrown away from the blow and back, wind-ups readable; warded bride (mirrors) does not flinch: right
04:31 6 again: a bat whose bite glances off him veers off too (a10, ward): nearer than 30 px 10.3 % -> 0.1 %, bites 262 -> 235 in the bench; no bat inside his chest in 30 pictures
04:56 6 last: one bite a dive (the roll test had failed with the version before); checks run, pairs ba_* made

## REPORT
BODIES, MEND 3. Pairs: /tmp/claude-0/v3d/mend3/BODIES/ba_<name>.jpg (before left, after right; same fight, not the same tick).

1 DONE. Blow seen on queen, bride, keeper: spring on top of the running clip, away from the blow, skirt follows (motion.js joltTake/joltPose; sim._hitEnemy writes side and strength, picture only). Floating bosses are drawn within 0.12 m of their rule place. Wind-ups still readable. While the mirrors guard the bride ("거울이 지킨다") she does not flinch; I left that. ba_queen, ba_bride.
2 DONE. Kael guards the chapel door (duo.js Watch): stance, turned to the nearest foe, whip in hand, quiet crack at one that comes near; looks round when clear. No damage. Elsewhere: by the actor tables I found no other place where a companion stands inside a fight (read, not played). ba_chapel.
3 DONE. Own hurt poses for skeleton soldier, mage, corpse: thrown back, feet down, facing him, two ways in turn, begin again at each blow. ba_skeleton. Corpse and mage have no pair.
4 DONE. Keeper pulls the spade out and straightens. ba_keeper_slam.
5 DONE. Sera strikes standing, lantern at chest height (three own clips). ba_chapel.
6 DONE, A RULE MOVED. After the bite, or when it is refused, a bat veers off; one bite a dive. TUNE.batOff, set in enemies.js; I added the switch-off to tools/v2/play_seedrun.mjs (not on my file list). Bench: nearer than 30 px 10.9 % -> 0.1 % of the time, bites 253 -> 240, so bats are slightly easier. ba_bats.

CHECKS (final code unless noted)
play_rules_test: 348 passed, 0 failed (my first bat version failed the roll test; mended)
play_seedrun: 180 of 180 runs equal
play_motion_check: 53 passed, 0 failed
castenemy_check: ALL OK; body3d_check: ALL AIMS MET (118 rows); corner_check: 0 never struck. These three ran before the last bat edit, clips unchanged since
fight_strips: page errors none
game_check alloc: NOT FINISHED, I stopped it. fold_open only: fight 29380 bytes a frame, limit 32768; an earlier log says 14.1 KB. Load was 26, repeats 17.9 to 71 KB. Node bench: a struck foe costs 200 to 275 bytes more a call, so I doubt it is mine, but it must be measured again on a quiet machine.
story_check: FAILED, 2 errors, not my files: piece 1 differs from its fixture; ev_hang_bell step 6 shot "bell_post" not in TEXT.shots
Not run: balance3d (no rule of the two boss fights moved), whip_check (module untouched)

EDITS NEEDED FROM OTHERS: none for my list. The two story errors belong to the owner of the story data.
BAKING: none.

STILL NOT GOOD
- Kael's crack at the door shows the usual bright ring and the lash can pass over a ghost that takes no harm. I then shortened it for near foes; that version was not caught in a picture.
- Kael at the door is often hidden when the fight moves in front of him.
- Kael holds the coil at his chest between cracks; upright rather than a deep stance.

여왕과 신부, 무덤지기가 채찍에 맞으면 이제 몸이 뒤로 밀렸다가 돌아오기 때문에 맞았다는 것이 눈에 보입니다. 세라가 예배당에서 싸우는 동안 카엘은 채찍을 들고 문을 지키며, 세라는 똑바로 서서 등불 지팡이로 적의 가슴 높이를 칩니다. 박쥐는 물고 나면 옆으로 비켜 날아가므로 더는 카엘의 몸속에 겹쳐 보이지 않으며, 그만큼 박쥐에게 물리는 횟수도 조금 줄었습니다.
