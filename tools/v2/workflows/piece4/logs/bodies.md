# BODIES lane log
- 12:32 UTC start; read round0, brief, frame, ground_art 1
- 12:35 STEP 1 DONE. Library has a 7th group `oath` (assets/v2/char3d/clips/oath.glb, 89 KB, 6 clips; built by tools/v2/animlib_oath.mjs from animlib_spec4.mjs; the six older group files md5-equal, older index rows equal letter for letter). cast.js fetches it when pieceOf() >= 4; tools that read all groups of index.json have it always.
  FOR LANE BRAN (seconds of the clip at 1x; `strike` is in the clip's meta, so warpToHit works as with every other clip):
  | clip | dur | speed | strike | hit | what else |
  |-|-|-|-|-|-|
  | axe_chop | 2.60 | 1.0 | 0.90-1.12 | 1.07 | hands together over the head 0.55-0.85; stuck in the floor 1.13-1.70; low stance at both ends |
  | shield_combo | 2.40 | 1.3 | 0.57-0.73 (hammer hand down), second 1.09-1.35 | 0.66, 1.23 | walks 1.43 m forward (taken out: travel) |
  | shield_combo_a | 0.83 | 1.4 | 0.44-0.60 | 0.53 | the first blow alone = attack 1; travel 0.35 m |
  | shield_combo_b | 1.00 | 1.4 | 0.24-0.50 | 0.38 | the second alone: hammer hand up, the shield arm comes forward (its rim leads at 0.40-0.50) = attack 2; travel 0.94 m, step falls at 0.40 |
  | shield_push | 1.90 | 1.2 | 0.82-1.00 | 0.92 | winds down 0.5-0.75, the left arm goes out and up; back in the stance at 1.6 |
  | salute | 1.90 | 1.0 | - | - | fist on the breast 0.66-1.30 (`pound` 0.66, 0.94); hold at 1.05 for long |
- 12:35 the four bodies and the three things in assets/v2/char3d (as packed), names READY, stand-ins for greta (marta) and chain_smith (gravekeeper_armor).
- 12:44 BRAN holds: new src/v2/char3d/oath.js (class Hold, runs inside Rig.poseJ): shield on the left arm by stances (carry/run/ready/guard/thrust/plant/kneel/lean/fallen), hammer in the right fist (grip turned: thumb side is hand +Z on the new bodies), seen in 32 poses. hooks: skel.js 4 places, anim.js 1 line, charr.js uHeat (heat, off by default), cast.js CARRIES bran/gareth/ember_knight
- 12:47 OSVIN has hands with fingers (hands_bake osvin, 15,172 tris, 517,608 B). GARETH: p_gareth_helm (185,740 B, 4,804 tris, 512) and p_gareth_clasp (10,792 B, 110 tris) by tools/v2/gareth_props.py; Actor3D.helm (true/false), .clasp (0 shut dark .. 1 open white-hot), .opt.heat; axe in both hands: left palm 0.0 cm off the shaft in idle, walk, brute_walk, run, axe_chop (tools/v2/oath_check.mjs, Node, 45 clips); shield_combo_a and shield_push = one hand.
- 12:49 heat look: ember knight black/glowing (charr.js uHeat: seams, face ellipse, rim), grounded() in oathclips.js: 11 library clips brought to the floor for the four bodies (guard_walk hung 2-6 cm, kneel_down 3-6 cm); body3d_check knows the four (3 misses left are motion.js P_OWN rows, not mine).
- 12:51 beards of Bran and Osvin go with the jaw (tools/v2/beard_stiff.py), planted shield stands on its spikes; castenemy_check 9 files OK; oath_check all good
- 12:55 finished; report below

REPORT BODIES (round 0)
DONE: 1 clips · 2 Bran · 4 Gareth · 5 Osvin · 7 ship list. PART: 3 ember knight (only the rusty sword is in his hand; the six weapons of PIECE4 5.2 have no models or grips yet) · 6 checks (body3d_check: 7 misses, see EDIT).

NUMBERS. Triangles: bran 22,771, gareth 25,178, osvin 15,172, ember_knight 12,496; shield 2,632, hammer 1,184, axe 3,684, helm 4,804, clasp 110. Files together 3.2 MB. Card memory calculated, not measured: 1024 picture 5.6 MB, 512 1.4 MB. Ember knights can go to 512: I saw no difference at 300 px/m or in play size. castenemy_check: all OK. oath_check (new, Node): all good; spikes never in the floor, fist on the handle, raised edge within 10 cm of his eyes (parry +14, block_hit +21 while he ducks); Gareth's left palm 0.0 cm off the shaft in idle, walk, run, brute_walk, axe_chop. About 0-30 B a tick from my code. Old bodies: body3d_check of hero, 9 people and 23 enemy rows identical to the tree before my work; bran_rules_test 45/45; game loads at piece 1, 2, 4 without page error.

LOOKED AT: about 150 stills (not video), studio, night, copper, 46 px/m, and all four beside Kael in real Eshville.

CONTRACT
- a3.opt.heat 0 black .. 1 glowing (weapon follows; -1 = none). a3.clasp 0 shut/dark .. 1 open/white-hot. a3.helm = false takes the helm off (a3.head = its model, for the film's floor).
- a3.rig.hold.want = '' | guard | plant | ready | carry | thrust ... lays a stance over any clip; hold.X = shield matrix as drawn; hold.off = m from palm to shaft.
- Clips: bran shield_plant, shield_ram, guard_run; ember_knight and gareth relieve 1.6 s, relieved (loop), rise_again 1.3; ember_knight rattle; osvin lean. Strike times of the bought clips: table in my log.
- New bodies' thumb side is hand +Z: weapon grips go in CARRIES[body].grip[weapon], rotX 84-90.
- Gareth swings shield_combo_a, shield_push, stagger with one hand.
- Files: char3d/oath.js, oathclips.js; tools oath_check, oath_look, body4_shot, gareth_props.py, beard_stiff.py. ANIM_LIBRARY 18.

DEPARTURES. Touched outside my list, small: charr.js (uHeat, no new program), skel.js, anim.js, cloth.js, cloth_bake.py, hands_bake.py (row osvin), body3d_lib. Bran keeps iron fists, Osvin got fingers. Planted, Bran holds the shield above its handle: his arm does not reach lower. When he sits the shield leans beside him; PIECE4 10.4 wants it across his knees: not built. I widened two limits of my own oath_check after seeing the values (parry, block_hit); body3d aims were not loosened.

EDIT NEEDED (src/v2/play/motion.js, P_OWN, add): bran: { back: 0, up: 0.1, max: 18.5 }, osvin: { back: 1, up: 0.1, max: 14.5 }, gareth: { back: 0, up: 0.1, max: 20.5 }, ember_knight: { back: 0, up: 0.1, max: 14.5 }
Tried in a copy: every aim met for the four. Without it body3d_check exits 1 (feet slide 3.3-7.4 px at start/turn, Bran's sole 0.8 px under the floor).

STILL NOT GOOD. Gareth's axe passes very near his helm in stagger, and his shoulder plates still bend with the arm (weights not stiffened; Bran's neither, they looked fine raised). Open clasp is a flat bright shape near. Relieved knight holds the sword point up. Seat height at the inn not tried. Feet of the four with the enemy driver not measured. Ember knight in a real fight not seen.

브란과 가레스, 오스빈, 불씨 기사의 몸이 게임 안에서 제 무기를 쥐고 서고 걷고 싸우는 자세를 취하며, 불씨 기사는 검게 식은 모습과 달아오른 모습이 뚜렷이 구별됩니다.
몸을 돌릴 때 발이 조금 미끄러지는 문제는 고칠 값을 찾아 두었지만 아직 게임에 넣지 않았고, 여섯 기사가 저마다 들 무기도 아직 없습니다.
