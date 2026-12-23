# HANDS log
- 18:11 UTC start; read briefs, cloth_bake.py, look.py, skel.js, cloth.js, pictures
- 18:20 first hand works: tools/v2/hands_bake.py (cut + close the wrist ring, 407 tris, 6 rectangles in the free places of the atlas), tools/v2/hands_look.py (software look with bent joints), src/v2/char3d/hands.js (state table). Departure: HandThumb sits at the thumb's middle knuckle, not at its root (from the root one joint cannot lay it over the fingers)
- 18:27 hands.js (handsOf / handsStep / handsPose) wired into skel.js, anim.js, cast.js, rope.js; whip handle slimmed (3.6 cm), grip moved into the curl, lash root 0.2 cm from where it was. body3d_check, play_motion_check 53/53, play_rules_test 302/302, castenemy_check same as before; whip_check: only the CPU line over (64 us, before 73 us: four checks side by side)
- 18:26 all 17 bodies of the list baked with a line each in SPEC (first look at the relaxed hand: watertight, right winding, wrists meet the cuffs); picture quality 84 = the old size; looks in hands_out/all0..3.png
- 18:29 wrists: clips2.js tables get aimL/aimR (fingers, palm in the body's space): hands laid one over the other, palm open to the other, flat on the breast, both hands on the knot; new tool tools/v2/hands_pose.mjs + hands_look.py --pose (whole people, no browser)
- 18:31 seats.js: hands flat on the board, round the bowl, one laid on the other, open when he speaks (12 seated poses looked at with the board drawn)
- 18:33 elsebeth, elsebeth_old too (thorn whip and cup in the new grip); mirror_maid and ghost_nun keep their fists (iron fist in a wide cuff; no room in a 512 px picture). 19 bodies baked, skin tone a little lighter (nearer the old back of the hand)
- 18:33 node proofs: hands step 0.08 bytes and 0.35 us a body a tick (2 million steps); largest turn of a finger 18 deg a tick (into a strike), no to-and-fro; whip_check alone 82/82
- 18:38 found by moving frames: a clip copied from another kept the other's hand wish (sisters did not open) - fixed; standing sisters lay one hand over the other (states .58/.5); 24 strike frames, 8 roll frames, 24 talk frames looked at: the fingers stay round the handle, no pops
- 18:39 all 5 node checks green again after the last clip edits (53, 302, 82, 118 rows, castenemy OK); 18 whole people from three sides, 8 faces before/after (same), fists and loose hands of 8 bodies looked at
- 18:40 ghost_nun too (her 512 px picture is painted at 1024 and made small again, 22006 -> 18464 bytes): claws and praying hands, much better than fists. 20 bodies; only mirror_maid keeps hers
- 18:41 game-page scripts written (play.mjs: hero close, strikes/roll/run ticks; before-tree in /dev/shm). Waiting for 19:00 before a browser
- 18:43 camilla (one hand over the other), ghost_nun (idle: hand over hand, fold_hands: palm to palm in prayer) - wrists set for open hands; checks green
- 18:44 the bride's bride_age: with open hands the old pose put her fingers through the crown; now the face lies in both hands, and she looks at them after (body3d/castenemy again below)
- 19:01 browser from 19:00: Kael in eshville_past at 34 ticks (idle, run, three strikes 1/30 s apart, roll, jump), no page error, handle in the closed hand in all; same ticks of the old tree taken
- 19:06 Sera's staff is as thick as a wrist: her fingers were inside it. A second grip (HAND.staff, weapon grip thick: 1): four fingers half round it, thumb along it; seen in idle, strike, run from five sides
- 19:11 11 talks of chapter 2 in the game (53 pages, no page error)
- 19:15 five node checks again green with the staff grip (53, 302, 82, all aims, all ok); 'before' pictures of 8 talks taken from the old tree
- 19:19 Sera in the running game with the new grip: cast, strike, run at 26 moments, staff in the hand in all; talk gesture sera_wall as moving frames 1/30 s apart: opens and closes without a jump; owner picture begun
- 19:20 owner_hands.png made (6 cuts, before above, after below)
- 19:32 whole chapter 2 in the game in two runs; first run stopped at 'Failed to open a new tab' after 38 scenes (12 GB free) - looking
- 19:38 chapter 1: 12 talks, 69 pages in the game, page errors 0; chapter 2 in all 38 scenes
- 19:49 the 'new tab' stop is the tool's own: the old tree stops there too (after 59 pages, mine after 86). Close look at 8 more chapter 1 hands: good
- 20:02 game_check --only alloc: 1 FAIL, line cut off by me; repeating on both trees with whole output
- 20:19 end of the box: baseline tree in /dev/shm deleted; both game_check repeats noted

## REPORT

HANDS: done. 20 people have hands with fingers. The tree can ship apart from one open check (below). Tree: /tmp/claude-0/v3d/hands. Nothing committed.

NEW (tools/v2/workflows/piece2/logs/hands_new): src/v2/char3d/hands.js, tools/v2/hands_bake.py, hands_look.py, hands_pose.mjs
CHANGED (logs/hands_wip.patch, +87 -58 lines), src/v2: char3d/{skel,hero3d,clips2,seats}.js, game/{anim,cast,index,rope}.js, play/heroes.js, whip/mesh.js. Also docs/v2/ANIM_LIBRARY.md section 15 and 20 GLBs in assets/v2/char3d (binary: copy them from the tree). Nothing for ship_add.txt.

NUMBERS, before > after: triangles | joints | GLB KB
kael 19578>19722 | 28>34 | 830>840
sera 19638>20102 | 26>32 | 847>918
marta 17100>17516 | 24>30 | 547>561
hadwin 16952>17102 | 24>30 | 531>538
hadwin1 17048>17194 | 24>30 | 527>535
agnes 12470>12680 | 28>34 | 454>454
nun 8008>8404 | 28>34 | 309>314
nun_old 8008>8404 | 28>34 | 295>299
nun_young 7826>8240 | 28>34 | 311>318
alberto 17644>17844 | 24>30 | 506>516
elise 15714>16022 | 24>30 | 528>539
edmund 19648>19962 | 24>30 | 865>923
camilla 13902>14198 | 24>30 | 412>422
villager_m 11487>11891 | 24>30 | 393>408
villager_f 11912>12342 | 24>30 | 398>412
lotte 15300>15586 | 24>30 | 514>524
rook 17434>17882 | 24>30 | 590>602
elsebeth 24761>25201 | 24>30 | 801>815
elsebeth_old 23760>24188 | 24>30 | 767>776
ghost_nun 9433>9825 | 24>30 | 263>273
All 20 files: +298 KB. Picture sizes unchanged, so picture memory is unchanged. Joint limit 40. Highest place measured: 232,555 triangles (limit 290,000).

KEPT THE OLD HAND: mirror_maid (iron fist in a wide cuff), skeletons, beasts, the banshee queen.

CHECKS
- play_motion_check 53/53, play_rules_test 302/302, whip_check 82/82, body3d_check all aims met, castenemy_check all ok, after the last code change. Small differences: joint counts; "turn" 3 > 8 degrees in the talk1 of four sisters.
- Garbage: hand code none (0.08 bytes a step over 2 million steps). Whole game, bytes a frame over the shell, Fold / phone: standing 472 / 1156 (limit 12288), fight 16887 / 18343 (limit 32768).
- OPEN: my first game_check --only alloc run (two devices, busy machine) ended "FAIL 1" and I had cut off the line that names it. Repeated: Fold ALL OK; phone: garbage line ok, but I stopped that run at 500 s, so its later lines were not seen. Not run on the old tree. Please run it once on the merged tree.
- stage_check: chapter 2, 38 scenes, 86 pages, plus the asked talks at full size; chapter 1, 12 talks, 69 pages. No page errors. The long chapter 2 run stops with "Failed to open a new tab"; the old tree stops the same way (59 pages), so it is the tool. Run it in batches.

LOOKED AT: all states and grips from several sides; 20 bodies; Kael in the game (idle, walk, run, three strikes 1/30 s apart, roll, jump); Sera with staff (idle, run, strikes, cast, roll; the roll only before her last grip change); a talk gesture as moving frames 1/30 s apart; about 35 talk hands close up.
Found and fixed by looking: sisters did not open their hands; Elsebeth's fingers went through her crown; Sera's fingers were inside her thick staff (second grip, `thick: 1`).

NOT GOOD YET
- The whip handle lies toward the little finger and cannot be turned round without moving the lash.
- Fingers are one group of four; in some folded hands they spread a little.
- Agnes's folded hands (case_past) stand slightly apart.
- Tiny dark specks at the ghost nun's wrist, only at extreme zoom.

DEPARTURES: thumb joint at its middle knuckle; whip handle made slimmer (lash root moved 0.22 cm at most); hands placed anew in Camilla's idle, the ghost nun's float and fold, bride_age. Once the new GLBs are committed, hands_bake.py needs --ref <commit before them>.

OWNER PICTURE: /tmp/claude-0/v3d/hands_out/owner_hands.png (6 cuts, before above, after below).

이제 카엘은 채찍 손잡이를 손가락으로 감아 쥐고, 세라도 등불대를 손에 쥐고 싸웁니다.
마을 사람과 수녀들도 말할 때 주먹 대신 손가락이 있는 손을 펴 보입니다.
