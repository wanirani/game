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

## 18:52 - 19:50 UTC (main session; live tree, after the frozen tree aecfc96 of VERIFY 3 part A)
- a foe's name goes when a talk begins; a rest place before the captain (`auto: 'cooling'`); a kneeling brother: the button is Bran's at once (play/ally.js look); reliefs of Loren and Markus (films4.js relief); `close()` weighs shields and fires.
- W1 the hammer: empty hand until the loan, the hunter holds it out, Bran weighs it, at the end it goes back to Hadwin (cast.js bare, people.js _hammer/_tool, stagecam.js ham, held.js p4.loan + p4.hammer.1, oath.js weigh, rope.js hammer_give, films4.js p4.loan). It lies aslant on the palms.
- U1 a new speaker who is not in the picture gets his cut after 0.8 s. W6 `_bringBran` leaves alone whom a film has just set beside the hunter.
- W3 the open collar on the anvil is a half ring of bronze with a lock plate (env/iron.js). U5 a flame behind a head costs a picture up to 170 (films4.js both). U2 the two calls in the fight: caller and captain in one picture (films4b.js `past`).
- the white wall over Gareth's last words: the great bell of light has a film of its own, `captain_bell` 3.9 s (p4_events.js ev6_gareth_sent, PIECE4.md row 75), seen from afar, three tolls, then he speaks. (E1 of the checker: solved this way, the great knell stays.)
- W7 a picture may begin nearer than 60 (index.js `dir.near`), U8 last_stroke seen from the south-west, U9 banner and notices wait while a film runs (ui/hud.js), U6 Alberto reads from his book, W4 the shield leans beside the seat, W5 hewn stones on the cart, U4 two sentences of the carter.
- U7 the fire out of the open collar is small when the eye is near (forgefx.js glows, q). U10 asleep: he sits with his head down, the shield leans at the bed, the second picture is the hunter before the hearth (films4b.js, oath.js sit_asleep 'lean'). Inn night: Bran's pages looked past the end of the wall (films4b.js aside).
- P1 (play/guests.js, sim.js): a foe's blow at a guest no longer carries him into the guest; after three blows he takes the hunter; after a fall he goes to the guest again (he did not: `e.goes` was already undefined). forge_rules_test 178 (three new rows, the smith stands where he really stands).
- P2 (play/lightables.js): Sera's light opens a bank of fog along its whole width. fog_free_test: 66 paid calls along the three banks, open 5.0 s at least.
- W8 the chain of the smith reaches the furnace (threeline.js, 39 links).
- Run after all this: seedrun 180/180, play_rules 351, call_rules 53, bran_rules 45, forge_rules 178, fog_free 90, story_check 4 0/0, story_walk4 OK, world_folds up to date, marks OK, tables ok, ui_check 4098/0; rows ev6_stair to ev6_post in pieces ALL OK, missing 0, page errors 0 (fold_open).
- Not run: world_validate whole (timed out under load), phone2 pictures, ui_same, ui_alloc.


## 19:50 - 20:15 UTC (main session; after the third check's findings)
- P0: the last stand at the door in 1697 was played with two foes instead of seven: `door_dead` stood on the very spots of `chain_waves` and the night remembers its dead by kind and place. world/forge.js 125, 139-140 (six px aside; now three waves as the sheet says: three from the furnace's side, three from the chute, the armour); world/index.js validateArea: such a double is an error in the areas of this chapter.
- P3: the goal after the lower bell and inside the forge (storyhost.js `_goalHere`, p4_events.js ev6_forge_enter). P4: the anchor bell of 1697 says 「이 밤에 할 일이 아직 남아 있습니다.」 (ev6_anchor_dull only tonight, ev6_anchor_wait all of that night).
- The door fight opened again after the app was closed in it: the dead come again of themselves (storyhost.js `_chainAnew`).
- W8, second half: `ember_shown` and `p4.let_go` keep the burning chain to the end (they were missing in the live tree). W2 half: a called Bran who is just leaving stays for the talk (stagecam.js `_bringBran`; the checker says it does not mend the whole of W2).
- W9: the film `shield_under` (films4b.js): the axe is raised over the hunter; Bran steps in, goes down behind his shield, axe and shield meet in sparks; the hunter stands ready behind him.
- Three lines of code that had been swallowed by a // comment on the same line: films4b.js `PAGES4B['p4.hammer.2']`, ui/wheel.js 60; ossuary.js 117 left as it is (two bone piles, long ago).
- the word 「하얗게 달아오른 쇠를 세 번 친다」.
- Checks taught: story_check (later states, talks of waiting places), piece2_sheet_check (own section). Cards of 「장면 고르기」 for this chapter photographed anew.
- Whole chapter from e_card_r2_open: 79 saves, ALL OK (20:00); rows ev6_captain to ev6_anchor_home and ev6_loan to the end after P0 and W9: ALL OK; world_validate whole: no error.

## MAIN, 20:28 to 20:45 UTC (after the code readers, run wf_8fb85899-ac6: eighteen findings, two sceptics, all eighteen real)
- films4b.js `p4.let_go`, page 1: gives back what the film before it took (the whip, the fire-pot) before it takes it again. Before: the clean-up of `last_stroke` was overwritten, sc.rope stayed the film's stub with lent = true, no whip and no grip were drawn from the end of the chain scene until the app was closed; the pot stayed at the hunter's breast. (blocker)
- stagecam.js: `d.undo = f` chains (getter and setter): several people sent `away` in one scene all come back, the last first.
- films4b.js `shield_under`: `G.fin` sets Bran in his place when the film is tapped away in its first picture.
- shadows.js 111: a thing whose room is hidden throws no shadow (the hub bell on the floor of the hall).
- forge_lower.js 40: the light of the four fire vents was behind a // comment. forge.js 95 and 104: two holes in the floor closed (the top of the stair to the rail, the foot of the two-flight stair). forge.js 229: Osvin of 1697 has a body one cannot run through.
- p4_events.js 490: ev6_anchor_dull is a safety net (story_check --strict, which the release asks).
- world_gorge_test.mjs: the corridor opens with p4_chain_cut, not with p4_scale_open. world_verify_node.mjs, world_fence_node.mjs: `--part 1/2`; chain.mjs runs the halves side by side for piece 4 (in one piece verify_node was stopped by the clock at 1,500 s).
- To the lanes by mend_lines.md: R-a, R-b (RULES), S-a, S-b (STORY), L-a to L-e (LOOK).
- Rehearsal of the 34 release checks without a browser (tree /tmp/claude-0/v4/reh = ec840df with switch4.py): 31 good; gorge, story4 and verify_node mended as above.
- Every spoken line and every notice of the chapter read once more in Korean (scratchpad words5.mjs, words5t.mjs): nothing to change.

## 20:50 to 21:00 UTC, main, after the mending round
- Graphics memory (L3 of LOOK's list): glr.js `freeTexture(t)`; index.js `_load`: `this._texUse` (Map: picture -> last use) gives back the pictures of areas he has left, never those of the area being loaded or of its twin night. Walk eshville, forge_now, forge_past, forge_now, west_now, west_past, eshville: 85.9, 105.5, 103.7, 109.9, 108.7, 95.3, 88.6 MB (before: 141.7 in the forge). No mesh without a picture, GL error 0, whole again after a lost context in the forge and during a load. After the restore the console shows 94 harmless "INVALID_OPERATION: delete" lines.
- Title: the first card of every later page of the scenes is always open (`_scenesMore` in title/pages.js); the first card of chapter 5 is now `p4_open` "moru sori" (built by title_scenes.mjs from fixtures/saves_p2/e_card_r2_open.json with the card put away; option --first 1 makes only this one anew).
- Pictures of talks (films4b.js), each looked at in a row run on fold_open, the captain's also on phone2: `p4.cart` (the carter from the south-east, not over the stones of his cart), `p4.scale` (the hunter steps out of the picture's middle; the two knights back to back under the painted sun, Bran at the left), `p4.captain` page 3 (hunter and Bran on their marks before the door, whatever place he ran in from), `p4.clasp_open` (too far apart: the captain with the open collar alone), `past()` (no door-post right before the glass), `p4.inn_night.1` pages of Bran (from the south-east: no black strip at the left).
