# HILL-2 log
- 06:55 UTC start (time box 90 min, to about 08:25)
- A (death stands three steps away): DONE in rosehill.js rows only, no new rule needed: every first body of hill_bend, hill_corpses, gate_corpses, wall_bones is now `wave: 1` + `rise: true` (waves moved up by one): nobody is there until the story wakes the group, then they claw out of the ground, on the bridge beside its rails. balance3d (60 seeds, normal, beginner/usual/good): bend 16/15/17 s, bridge 11/11/11 s, gate 24/25/25 s (was 21), wall 16/17/17 s, all won 100 %. BRIDE: nothing needed from you for the hill. ENGINE: `e.hid` bodies must not be drawn (your edit 1).
- 07:10 UTC RESUMED after the cut. Found in the tree (not logged before): new trees/firs/hedges/hedgerow, tile roofs old, limewash falling, thorncrown, banksteps, Agnes moved, sign 60 px west, ring dark, 9th gate corpse. Now looking.
- 07:12 LOOKED at 8 places at the game's camera. DONE by the eye: B road (both nights: sunken track, broken edge, turf tongues, stones of all sizes), B trees / hedges / firs, 1 puddles (moonpool taken away, three small wet decals in the ruts), 2, 3 (roofs with holes, lichen, slipped tiles, limewash in maps), 4 thorns, C sign and ring, D Agnes. Triangles: tonight 60,998, 1697 63,126. **CONVENT-A: the new `gardenhedge`, `appletree`, `tileSlope`, `limefall`, `leafMass`, `fieldrock` of props7.js stand: use them in the court.**
- open: bell / sheaves still flat, white slabs on tonight's wall, chapel gable too clean, steps, hedge leaves in rows, far meadow + mist, number of the gate's last wave, proofs, owner sheet.
- 07:15 gate's last wave measured with his real health (60 seeds, usual / beginner / good): +1 = 26 / 25 / 28 s, +2 = 29 / 28 / 30, +3 (BRIDE) = 29 / 27 / 30; all won 98-100 %, never more than five up. The brief's window is 25 to 28 for the usual player: ONE more, at (640, 1880). BRIDE: if you want 30 s, add [560, 1880] and [740, 1884] to G_CORPSES, nothing else.
- in: bell with a lit side (`fine`), chapel and tower dirty, no slabs on tonight's wall (kit word `relief: false`), red crest and lit grass in the far (`moonridge`), mist in the gorge, petals, the chimney's smoke.
- 07:18 far ridge blends into the haze, steps = pale treads over dark risers, far hedgerows ragged. world_validate: all rosehill states 0 errors; 61,919 tonight at most, 63,948 in 1697, 20 static draws. Next: motion (mist, petals, waves rising), then the proofs.
- 07:22 road edge without wedges, all puddle decals gone, tonight's hedgerows are bare thickets, `gorge_ring` not offered before bridge_bell tonight, fog banks in the gorge. 62,461 at most tonight / 63,948 in 1697. gorge test ok, story_check --piece 2 ok, sheet check: only convent_now cloister (CONVENT-A/BRIDE). NOTE CONVENT-A: folds.js is written fresh by me at 07:19; write it again after your last change.
- 07:38 far ground is grass (sod) not cracked earth; phone2 looked at (d, e, j both nights): sign clear of him, ring dark. Next: Agnes / open gate pictures, chapter 1 geometry equal, world_check, look_read.
- 07:42 chapter 1's eight areas compile bit-equal to the tree before (vertex data md5, both flag sets). Agnes beside the gate, Sera, open gate both nights: looked, right.
- 07:32 world_check, hill states, fold_open: 106 ticks, ALL OK.
- 07:38 proofs green after the last change: validate, folds, verify_node both nights (hidden 0.4-0.7 %), gorge, story 1+2, seedrun 180/180; sheet: only convent cloister counts. Next: look_read, motion of mist/petals/smoke, twelve pictures, owner sheet.
- 07:46 mist taken out again (not seen; governor of the effects at 0.40, 1.2-1.9 screens of overdraw); petals size 4, chimney smoke 1.6. look_read hero 1.72 at worst. gate waves seen rising in motion.

- 07:57 all proofs run again after the last change; owner sheet made.

## REPORT

HILL-2, round 2. 2026-12-23, resumed 07:10, ended about 08:00 UTC.

FINISHED
- A corpses three steps away: DONE. They come out of the bridge and the road; seen in motion.
- B road, trees, hedges, firs: DONE. C sign 60 px west, dark iron ring, not offered tonight before the bell hangs: DONE (film in round 4). D Agnes beside the gate: DONE. E bell with a lit side, sheaves: DONE.
- 1 road edge: DONE, all puddles removed (they looked laid on). 2, 3, 4: DONE. 5 bank and steps: DONE.
- 6 far land: DONE, ridge with a red crest, grass instead of cracked earth.
- 7 what moves: PART. Dry petals and chimney smoke run but are hardly seen. Mist tried and taken out. No moths, no moving light.
- 8 gate fight: DONE, 3+3+2+1 corpses.

NUMBERS
- Static triangles: tonight 62,193 (60,095 gate open), 1697 63,325 / 63,591. Over the aim of 60,000, under the 65,000 limit. Static draws 20. No new texture or asset.
- Hero hidden 0.4-0.7 % (limits 11 / 14). look_read, hero against ground: worst 1.72, medians 2.33 / 2.15 (aim 1.6). It lists 3 of 16 stills for a weak light edge (1.10-1.15, aim 1.15). Run before the last change, which touched only mist, petals and smoke.
- Gate fight, 60 seeds: usual 26 s, beginner 25, good 28; 100 % won.
- After the last change: world_validate, gorge test, world_check (hill, fold_open), verify_node (both nights), story_check 1 and 2: OK. Seedrun 180/180. folds --check was stale once, now up to date; I did not write it that time.
- piece2_sheet_check: 1 FAIL, not the hill: convent_now cloister has 4 ghost_nun / 5 skeleton_soldier, the sheet says 3 / 4.
- Chapter 1's areas compiled bit-equal to ebb08a6 at 07:42. Other lanes have since changed ground.js and props8.js; I did not compare again.

LOOKED AT MYSELF
All twelve places, both nights, before and after, on fold_open; three on phone2; open gate, Sera, Agnes; bridge and gate waves in motion. NOT seen: tonight's bend fight in motion, anything on a real device.
Owner sheet: /tmp/claude-0/v3d/p2/hill2/owner_hill2.png. All twelve: all12_now.jpg, all12_past.jpg beside it.

DEPARTURES
- Lines in files that are not mine: env/kit.js (`relief: false` on a wall kit), env/props3.js (roadbell option `fine`); without the options nothing changes. docs/v2/PIECE2.md: gate_corpses 8 to 9 in three places. world/folds.js written once by its tool at 07:19; that also took in CONVENT-A's areas.
- No mist: one bank in the gorge could not be seen, yet it held the effects governor at 0.40 (1.2 screens of overdraw). Fight effects would have been thinned.

EDITS NEEDED FROM OTHERS
- ENGINE: the pill of `gorge_ring` still shows on the near bank in 1697, and tonight after bridge_bell (r 300 reaches both banks). Show a ring's pill only when `sim.hero.hookId != null` and the landing is more than about 160 px away.
- ENGINE / effects: check MIST in game/anchors.js (150-230 px, alpha .085). It costs much and shows nothing here; convent.js uses it (mist_court, mist_garth). COLUMN smoke is dark on a dark sky: a lighter night colour is needed.
- BRIDE: balance3d label "3+3+2" is now 3+3+2+1. For 29-30 s add [560,1880] and [740,1884] to G_CORPSES.
- BRIDE / CONVENT-A: settle the cloister counts, sheet or world.

NEXT LANES
- New in props7.js: gardenhedge, appletree, leafMass, fieldrock, tileSlope, limefall, limeworn, hedgerow (`bare`), moonridge, earthbank, banksteps. Not yet in ENV_KIT.md / AREA_FORMAT.md (CONVENT-A's this round).
- The hill has about 1,400 triangles left in 1697 and 2,500 tonight.

STILL NOT GOOD
- The sister's raised-arm pose is borrowed. Thorn trunks still read a little like arches. Tonight's chapel gable is rather light. The bank's front is still a straight box from afar. Nothing in the gorge moves.

FOR THE OWNER
수녀원 언덕의 길, 나무, 울타리, 지붕과 담장을 두 밤 모두 다시 만들어서, 물건을 얹어 놓은 듯하던 느낌이 크게 줄었습니다.
수녀원 문 앞 싸움은 적이 한 명 늘어 모의 싸움에서 26초쯤 걸렸고, 적은 이제 갑자기 나타나지 않고 땅에서 일어납니다.
골짜기의 안개는 화면에 보이지 않으면서 부담만 커서 뺐고, 떨어지는 꽃잎과 굴뚝 연기는 아직 눈에 잘 띄지 않습니다.
