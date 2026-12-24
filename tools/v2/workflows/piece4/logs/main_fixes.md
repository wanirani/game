# What the MAIN SESSION mended itself after 17:15 UTC (so nobody does it twice)
- 17:20 cloth.js: cloth turns with the body (no umbrella skirt when somebody turns about) · index.js _seeBoss: a boss beside or behind the hunter is brought into the picture (queen, bride, captain) · index.js _decals/_glows: marks, pools and halos of a hidden chunk are not drawn · west.js: the two foes in walls (ghost 826,590 · corpse 1080,1220).
- 17:36 captain's hall: `firebed` (a bed of live coals) under the front flames, uneven flames (movers.js, wide fires).
- 17:43 captain's hall, both nights: lintel and oak frame in the east door (2100..2140, 1930..2070), lintel in the cooling room's west wall, stone over the passage (no black hole from the rail).
- 17:45 verify2 V1 (stagecam.js `_bringBran`: not before p4_bran_free) · V3 (relief(): Bran turns to the kneeling man, clip give_rest) · V4 (plate_turns higher) are in. V2 was mended by HOLD.
- 17:53 verify2 V5: section `stairdown` 「큰 계단」 (x 860..1040, z 1460..1810, only 1697, `own: true`): he walks down the great stair, ev6_smith begins at its foot · V6: brick back and stone string for that stair (`stairstring`), the wall's front end closed, dark earth beside the hall in 1697 (`rockground`, `darkfront`).
- 17:56 verify2 V8 (prompt iron_glow: 「달아오른 쇠를 치면 적이 더 크게 다칩니다.」, sheet and table) · V9 (forge_dead: the two corpses are wave 1, the mage wave 2: nobody stands in the arch while the smith jokes). V7 (ally.js round()) is HOLD's.
- 17:58 verify2 F1 (index.js, the sixth-tick waking: whoever waits for his wave is not called again).

## 18:00 to 18:45 (main session, from verify2's list and from every talk page of 52-93 at reading pace)
- **The corridor's fire before the chain is cut stood with pauses** (the sheet: "fire without a pause", the line: 「지나갈 틈이 없다」, and by its pauses he could walk through to Bran's corridor before the chain). A flame row may now carry `whole: true` (play/movers.js `flame`): it burns from the first moment, in a talk too. world/forge.js gives it to all four until `p4_chain_cut`, and a blocker `whole_fire` in the first one stops whoever rolls into it (a way of the validator, lists_check.js knows blockers now). forge_rules_test: two new lines (176/0). forgefx draws it in a talk from the far end of the rail. `p4.rail` shows it from the front.
- talk pages: captain page 3 (Bran turned to his captain, hammer and shield before him), relief of Markus (two men in the picture, a whole man), inn night 1 (Bran while he speaks) and 2, the smithy (nobody stands in front of the fire basket), the smith's pages at the anvil with the collar (V16), the relieved captain keeps his pose (helm4.js: the lift only as far as he is bowed), others 142 off the glass in `both`.
- light on bodies in the forge: no pink steel, no pink skin, nobody burnt out (index.js `_bodyTint` for areas with light.calm: blue at most 0.8 of green in firelight; soft limit over 1; stagecam.js caps 1 and 0.6; forge calm 0.58).
- the sky closes behind the camera too (index.js `_sky`: a talk that looks south-east showed a black block over the wall); the banks of mist thin out while somebody speaks (movers.js).
- collar on the anvil's face, its clasp to the glass (V15), sparks and glow of the heat start at its height; the burnt-down fire is a bed of cinders, no black lens (forgegen2.js firebed); the big scorch before the furnace only tonight; the fallen stones lie in the ground with their shadow under them (V10); the slab with moss in small spots (V11).
- valve's mouth and the corridor's lamps (iron.js valvewheel, forge_lower.js 39-40).
- 「쇠는 달았을 때 치는 거요.」 (V13).
- tools: chapter5_beats.mjs --page-ticks N (a page stands as long as a reader needs), --where 1, --probe file; what_is_there.mjs takes a camera of its own as sixth argument.

## 18:45 to 19:00
- ev6_fog: the hunter was burnt to flat yellow. Cause: the halo of the lantern stand (nightfx.js) lay over his head, he stood behind it. Now `ov`: a halo spares who stands close behind it. While somebody speaks the effects' lights fall weaker on bodies (index.js env.fxK, charr.js begin) and tint + lamp together are capped (stagecam.js light()).
- The three lamps of the west road hung in the air without a post: `lanternstand` beside the road (west.js LAMPS, `at` in the stands list = where the post stands; the ring of the rule stays in the middle of the road).
- The bank of fog wiped out the light of lamps that stand before it: drawn under the lamps' light now (index.js `bank`).
- stagecam.js mark(): a stair up to 90 px over his old feet is found (Markus's relief: he stood inside the stair and fell).
- sim.js: a short tap on the bell in a roll or a jump is kept and rings when he is on his feet (test added; seedrun 180 equal).
- Looked at: captain page 3 good, west yard good (V10, V11), all rows ev6_answer to ev6_road_clear, ev6_loren to ev6_captain.
