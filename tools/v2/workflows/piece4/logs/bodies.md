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
