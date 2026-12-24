# MEND PLACES, log
- 20:12 UTC started (box ends 21:01). Read: build_common, mend, worst, main_fixes, loose_ends, forge_a/b.
- 20:16 24 spots of the four areas photographed in the game scene (before pictures: /tmp/claude-0/v4/mend_places/a). Ugliest: the black rectangle under the fallen plate (forge_now 1700,980), the glowing bar as long as a room that runs into the pillar (forge_past 1290,2360), the straight cut in the broken slabs of the scale room (forge_now ~1960,480).
- 20:19 L1 DONE env/forgeroom.js hearthpot: the pot on the hearth is now built after the one in his hands (squat bowl, copper hoop, glowing vents under the rim, round bail with wooden grip, stamp on the lid), 24 wide, 30 high. Seen: b/hearth.png.
- 20:19 L5 a) black field under the rail's floor closed (a wall at x 1900 down in the hole, forge_dress.js) b) the strip of light behind the smith's anvil is a shut mould with grips and straps (iron.js slagchannel `mould`, forge_dress.js) c) broken slabs of the scale room without the straight notch (forge.js 87). Seen: b/fn_rail2, fp_mould, fn_scale.
- 20:19 L2 looked at (ev6_captain p1, own run): captain at 1500,2169, anvil's middle 1500,2070, top 104, horn to x 1400; camera 1294,198,1852. The top no longer lies across his middle; only the horn crosses one thigh. Nothing moved.
- 20:22 L4: south ends of the long wall R3/R4 and of the pier beside the scale room's door have a face now (`LRF`): the black wedges beside the gate's front wall and the red slit are gone; the stacked stones of tonight had a tint that blockstack never read: now sootstone (fort.js blockstack `mat`, `tint`). Wall end (900,750): FORGE-B made it flush, six walks in world_gorge_test.
- 20:24 L3: textures nobody misses gone: k_fort from forge_now (24 triangles), k_iron (6) and k_plaster (68) from forge_past: 1.3 and 2.7 MB. Measured in the game scene, area alone: forge_now 106.9 -> 105.5 expected (world 46, bodies 48, effects 13). folds.js written anew.
- 20:25 L5 d) black field at the south edge of R3 (1697) and before the foot of the rail: dark rock floor (forge.js `grounds`, `rail`); black slit at the great stair of 1697 (darkfront z 1459).
- 20:27 seen (f/): black fields before the rail's foot, east of the side gate of 1697 and under the long wall are rock now; nothing of it stands in the hall (chunk sidegate is hidden there). Texture memory measured in the game scene with every body of the area loaded: forge_now 105.5 MB, forge_past 98.3 (aim 110). west_now 108.7, west_past 92.6.
- 20:31 MY OWN FAULT, found by world_validate: the rock slab I laid at 20:26 east of the side gate of 1697 (x 1650-3260, z 700-2080) is a solid and ran through the great hall: Osvin and up to ten of the dead stood in it, 630 cells of the hall were cut off (11 errors at base). In the tree from 20:26 to 20:31, so also in the autosave of 20:27. Cut back to outside the hall's wall; whoever ran the hall of 1697 in those minutes must run it again.
- 20:38 L5: the hill beside the great hall of 1697 (`rockground`, only seen). A dark drop stays at the hall's south-east corner outside the wall; a low piece of rock there looked worse and was taken out again.
- 20:41 P-a (MAIN's fire lights in the corridor): looked at in four places, floor and posts take the fire, nothing burnt out: the number stays.
- 20:42 draws, counted from the hide zones, nothing culled by view: forge_now at most 35 (same as before my edits, 259 of 3,820 cells over 32, all counted without culling), forge_past 29 (was 28).
- 20:43 CORRECTION of 20:24 and 20:27: 105.5 / 98.3 MB hold only for a forge loaded alone. Walked in from Eshville: 141.7 / 137.2. The cause is game/index.js (LOOK's). Tried in a copy, written to mend_lines.md.
- 20:47 PROOFS at 20:38-20:40 on the tree with MAIN's P-b, P-c, P-d: validate forge_now 19 states, forge_past 7, inn_now + west_now + west_past 11: no error, no warning. folds --check 0. gorge 0, chapter_reach 0, forge_rules 185 of 185. Reach of forge_past same as before the round; forge_now 7 cells fewer (MAIN's two shut holes).

## REPORT
REPORT - LANE PLACES (20:11 to 20:48 UTC). Log: /home/user/game/tools/v2/workflows/piece4/logs/mend_places.md

| what | state | proof |
|---|---|---|
| L1 pot on the hearth, 1697 | mended: same pot as in his hands, 24 wide, 30 high | picture |
| L2 anvil in ev6_captain | partly: anvil not moved; only its horn crosses his thighs. What stands where, and an untried camera, are in mend_lines.md for STORY | pictures of the talk |
| L3 texture memory | **partly.** Loaded alone: forge_now 105.5 MB, forge_past 98.3 (both under 110). **Walked in from Eshville: 141.7 and 137.2**: pictures of areas already left are never freed (game/index.js, LOOK's file). Tried in a copy: 105.5 on arrival, 103.7 to 109.9 after the bell. Exact edits in mend_lines.md, NOT in the tree | measured in one page through 4 areas |
| L4 pale stones, black wedges, wall end (900,750) | mended (wall end was FORGE-B's); number 6 struck out | pictures; six walks in world_gorge_test |
| L5 ugliest places | mended: slag channel is a closed mould; hole under the rail; black fields round the side gate, the rail's foot and the great stair. Also slabs in the scale room, the milestone's sun. Left: a dark drop outside the south-east corner of the 1697 hall | pictures |
| P-a fire lights in the corridor (MAIN's edit) | looked at, not too bright, number stays | 4 pictures |

MY OWN FAULT: from 20:26 to 20:31 a rock slab of mine stood as a solid in the great hall of 1697 (11 errors at base; Osvin and the dead inside it, part of the hall cut off). Of the autosaves only that of 20:27 (c2e3943) holds it. Mended; reach of forge_past is again as before the round. Any run of forge_past from those minutes must be repeated.

PROOFS (20:38 to 20:41, with MAIN's P-a to P-d in the tree; no file of mine changed since)
- validate: forge_now 19 states, forge_past 7, inn_now + west_now + west_past 11: 0 errors, 0 warnings. Run area by area with the validator's own functions; the whole world_validate.mjs did not end in 170 s.
- reach: forge_past unchanged; forge_now 7 cells fewer, from MAIN's two closed holes.
- folds --check, world_gorge_test, chapter_reach: exit 0. forge_rules_test 185 of 185.
- budgets, in my pictures: at most 40,045 static triangles in a forge view, 60,959 in the west (limit 76,000). Static draws counted without view culling: forge_now up to 35 (as before my edits; limit 32), forge_past 29. True draws per view in the forge not measured: world_check has no spots there.

THE LAST CHECK MUST LOOK AT
1. Texture memory after a walk from Eshville into the forge, once LOOK or MAIN has decided on the two edits. Not tried with them: a lost and restored context, a phone, the loading time back to Eshville.
2. The chain fight and Osvin's talk in the hall of 1697, run anew.
3. ev6_captain, first picture, after STORY's camera.
4. Static draws at the forge gate, about (1480,560) and (860,60).

대장간에서 검게 비어 보이던 곳을 거의 모두 메웠고, 화덕 위의 냄비를 대장장이가 손에 드는 냄비와 똑같이 맞췄습니다.
마을에서 대장간까지 걸어가면 그래픽 메모리를 목표보다 많이 쓰는 문제가 남아 있으며, 고치는 방법은 시험해 두었지만 게임에는 아직 넣지 않았습니다.
