# The ranking of the picture critics (fifth pair of eyes), 2026-12-23 21:05 UTC

## 1. [people] Sleeping Elise shows her bare thighs under an open skirt (real: True, size: medium)
- pictures: scenes2/fold_open/inn_night_1_13.jpg, scenes1/fold_open/asleep_01.jpg, places/inn_now_table_0.png
- fix: Lay a blanket over her lap and legs (a prop on her seat at the inn), or give the actor a turned or lying sleeping pose: src/v2/game/people.js POSE plus her actor row in the inn's place file. Until then frame the shot from the chest up in the film entries for 'asleep' and the inn night. She also shows this way in play, so the blanket is the real cure and the framing only a stopgap.
- why: A child, shown so in one of the first story scenes. It is unpleasant to see and the owner would name it at once. It goes first although it is not the smallest cure.

## 2. [people] Sera's forehead, nose and chin are blotched grey and her armour looks smoked (real: True, size: small)
- pictures: scenes2/fold_open/inn_night_1_12.jpg, scenes2/fold_open/stilled_enter_04.jpg, scenes1/fold_open/sera_01.jpg
- fix: src/v2/game/cast.js: CLOTH.sera [0.5, 0.8] down to about [0.25, 0.25]. In src/v2/game/charr.js, multiply the near-white mask `wh` by a low-saturation gate (max - min of the texel small) so that bright skin is left out. The second half also cleans the fainter grey band on the other faces.
- why: She is the heroine, playable, and in most talks at close range. Two numbers and one shader line clean every page she is on.

## 3. [people] Kael stands in a talk as a blue see-through ghost (real: True, size: small)
- pictures: scenes2/fold_open/ward_clear_01.jpg
- fix: src/v2/game/index.js line 1465: draw the hidden-hero silhouette only when no talk is directing the camera (this.host === null or this.host.dir.k <= 0).
- why: It reads as a plain bug in the middle of a story scene, and one condition cures it.

## 4. [places] The ossuary has no roof: a brown field lies over its walls (real: True, size: small)
- pictures: places/ossuary_now_boss_0.png, places/ossuary_now_coffins_0.png
- fix: src/v2/world/ossuary.js, `rock` helper: the two 1,500-wide floors of 'soil' at the wall tops are the field. Replace them with the 'apron' deco (src/v2/env/props4.js, it takes k) in fieldstone at k about 0.1, fading into the dark sky colour, and darken the wall tops. Vault stubs along the wall tops can follow later. Check that the pieces still cover the black gap they were added for.
- why: The first dungeon and its boss room look like a trench in a field. The brown takes a large part of the unfolded screen, and it comes from one helper.

## 5. [fights] The ring and star of a blow float over the enemy's head (real: True, size: small)
- pictures: fights/past_street_04.jpg, fights/bride_low_07.jpg, fights/hill_06.jpg
- fix: src/v2/fx/presets.js back(): it pushes the light 96 away along the floor only, so on the tilted view it climbs. Push along the full line of sight (also y by fwd[1] * BACK) or cut BACK to about 20. Do the same in src/v2/game/magic.js shotImpact.
- why: The feel of the blow is the owner's first wish. Here the light misses the body it belongs to on every heavy blow, and one helper puts it right.

## 6. [fights] Big damage numbers are pink-red like the hero's own loss and pile up over bodies and bars (real: True, size: small)
- pictures: fights/cloister_06.jpg, fights/street_12.jpg
- fix: src/v2/ui/hud.js bakeNumber: the big number goes from white to gold with a dark edge, and red is kept for the hero's loss. Start it beside and above the health bar, and in index.js number() keep at most two alive per enemy.
- why: It is seen in every fight. Red says 'I was hurt' at the moment the player should feel strong, and the heap covers small enemies, which is close to a complaint the owner has already made.

## 7. [screens] The end card's ring strikes through the two place names (real: True, size: small)
- pictures: screens/fold_open_end_card.png, screens/phone2_end_card.png
- fix: src/v2/ui/endcard.js, the `far` loop: leave the diamond on the ring and push the name outward along the same angle, clear of the outermost ring (align left on the right side, right on the left side), clamped to the screen.
- why: It is the last picture of the chapter, held still for many seconds, and it looks like a mistake. A few numbers cure it.

## 8. [people] The wounded man sits on air with his forehead against Sera's (real: True, size: small)
- pictures: scenes1/fold_open/wounded_02.jpg
- fix: src/v2/world/eshville.js line 166: put a crate or step under him and use the `seat` height that people.js join() already supports. Move him from x 4350 to about x 4378 so the two heads part.
- why: It is an early story scene in close-up, and bodies hanging in the air are the kind of oddness the owner complained of before. One data line.

## 9. [places] A beam cuts Kael's head off in the bell tower, and coffins hide him in the ossuary corridor (real: True, size: small)
- pictures: places/belltower_now_stairs_1.png, places/ossuary_now_coffins_0.png
- fix: src/v2/world/belltower.js lines 65-67: end the roost beam before the opening he walks through, or split it in two, and move the second roost with it. In src/v2/world/ossuary.js lower the front row of the coffin wall (h 96 and 110) by about a third.
- why: A headless hero is glaring and stays as long as he stands there. The beam is one line of data.

## 10. [places] The red moon in the windows sits in a dark disc like a sticker (real: True, size: small)
- pictures: places/inn_now_table_0.png, places/convent_now_stilled_1.png
- fix: src/v2/env/props9.js nightwindow(), the o.disc branch: the haze ring ends in a fixed dark colour `e` and is opaque. End it in the sky colour of the painted window behind it, or draw the ring as an added glow that falls to nothing. Lift D0, the lost side of the disc, to the same sky.
- why: The moon is the mark of this night and the eye goes to it first in these rooms. A few colours in one function cure every window.

## 11. [fights] The lock sits on a ghost that can hardly be seen (real: True, size: small)
- pictures: fights/queen_low_07.jpg
- fix: src/v2/play/sim.js _lockOk(): do not take a new target whose alpha is under about 0.4. In src/v2/game/index.js line 1483 raise the least alpha for the target that is locked.
- why: The mark hangs over empty floor and the blows seem to go at nothing during a boss fight. That feels unfair rather than hard, and it takes one condition.

## 12. [screens] The line under 'where to go' tells what happened, not where to go (real: True, size: small)
- pictures: screens/fold_open_p2_d_eshville_past_map.png
- fix: src/v2/data/items.js line 62 (r1_end) and src/v2/data/p2_tables.js line 109 (r2_end): replace the bell-sound sentence with a goal that names the next person or place, or leave it empty when nothing is open.
- why: A player who comes back after a day opens the map for exactly this line. Two strings.

## 13. [fights] A deflect among several enemies turns into one white and red blot (real: True, size: medium)
- pictures: fights/square_12.jpg, fights/square_04.jpg
- fix: src/v2/fx/presets.js hitGuard: one ring per tick (the strongest only), a cap on the floor light, and the ring faded where it meets the floor so it is not cut by a line. In src/v2/game/magic.js shotImpact make the red light smaller.
- why: It is the best moment of the fight and nothing can be read in it. The owner already complained of a light that covers small enemies.

## 14. [people] Fences, rails and the bell stand between the camera and the speakers (real: True, size: medium)
- pictures: scenes1/fold_open/asleep_04.jpg, scenes2/fold_open/temper_home_04.jpg, scenes2/fold_open/bridge_sign_01.jpg
- fix: In the talk camera, test both sides of the pair and take the clear one, or leave out the pieces that block the line during the talk. In src/v2/game/films2.js, 'p2.temper_home', aim the fourth shot at Kael; at the bridge sign, step back until his feet and the sign's face are both in. Check the temper_home shot once in play first, because the picture tool may have left the hero elsewhere.
- why: The films are what the owner looks at with free hands. A bar across a face or a shot with nobody in it is noticed each time, but it happens in some scenes only.

## 15. [people] The villagers are all one pale cream, like unpainted figures (real: True, size: medium)
- pictures: scenes1/fold_open/farmer_01.jpg, places/eshville_past_square_1.png
- fix: Give villager_m and villager_f two or three dyed cloth sets (coat, apron, trousers in different colours) through the cloth texture and choose one per actor row. A tint over the whole body will not do, since it colours the skin too.
- why: They stand beside richly coloured heroes and look unfinished. The owner asked for people who fit a detailed 3D game. The places lane named the same fault.

## 16. [fights] The bride takes full blows without a number or any answer (real: True, size: medium)
- pictures: fights/bride_low_07.jpg
- fix: src/v2/game/index.js hooks.hit: when dmg is 0 because her health is held (src/v2/play/bride.js bphase 1), show a short grey word at her, such as '거울이 지킨다', in place of the number. In src/v2/game/nightfx.js let 'bossClamp' also flash the mirrors that are dark. The present ring comes only once in four seconds and the notice stands far to the left.
- why: The player strikes the last boss and believes the game is broken. The rule is good but it is told where nobody looks.

## 17. [screens] Flat clip-art icons stand among the engraved silver ones (real: True, size: large)
- pictures: screens/fold_open_pause.png, screens/fold_open_bag.png, screens/fold_open_choice.png
- fix: Already under way in the working tree (src/v2/ui/icons.js, tools/v2/ui_atlas.py, tools/v2/ui_src/i_*.webp). Finish it, and make sure that book, map, bag, keys, lantern and the story items are all in the set, so that no page shows both kinds.
- why: The owner asked that the interface fit the game, and it is on every page. It ranks here only because the work has begun and needs finishing, not deciding.

## 18. [fights] Hero, companion and enemies stand inside each other and the hero is lost in the heap (real: True, size: large)
- pictures: fights/street_12.jpg, fights/chapel_sera_10.jpg, fights/bats_03.jpg
- fix: First step: count tall enemies standing before the hero as cover too, so that his silhouette shows through them (src/v2/game/index.js _hidden, which now tests only pieces of the place). Then keep a body's width between enemies and the hero in src/v2/play/sim.js and let the companion step aside from his line.
- why: It spoils both the feel of the blow and the reading of the fight. It touches the rules of the fight, so it needs care and new test runs.

## 19. [places] The rose hill has ruler-straight patches of ground and a shallow lilac gorge (real: True, size: large)
- pictures: places/rosehill_now_gorge_0.png, places/rosehill_past_gorge_0.png
- fix: src/v2/world/rosehill.js: the ground is about ten soil() rectangles, each with its own edge. Colour them from one shared field in world coordinates and hide the seams under grass. For the gorge, darken the crag towards its foot and cut the 'gorgemist' (now three rows of ten at a 0.42) to a thin low layer.
- why: It is a wide open view that should be splendid and instead shows how it was built. The mist alone is a small first step that already gives the gorge its depth.

## 20. [places] Coffins look like suitcases with handles and bones like crumpled paper (real: True, size: large)
- pictures: places/ossuary_now_coffins_0.png, fights/coffins_13.jpg
- fix: src/v2/env/props3.js: rebuild coffinstack() with the six-sided coffin outline, lids and boards, and bonepile() with a few readable skulls and long bones on top of a dark heap.
- why: They fill the first dungeon, which is named after them, and the owner asked for more detailed objects. Two models serve every heap.

## dropped
[
 "Real, next in line: the hero turns to a pale grey statue while he blinks after a hit or a roll (square_04, bats_03, arena_10) - small, src/v2/game/index.js flash 0.3; lower it or tint it blue",
 "Real, next in line: the ornament runs through the title on the phone's pause panel - small, src/v2/ui/dialog.js 191-193, cap its width",
 "Real, next in line: the phone banner sinks over the hero - small, src/v2/ui/hud.js placeBanner, but it passes in a moment and the phone is the second screen",
 "Real, below the cut: the phone map's hint is half covered and the graveyard has no name - phone only",
 "Real, below the cut: the status block is lost on a bright yellow window - mild, one place",
 "Real, below the cut: the small book and map buttons have no label - learned once",
 "Real, below the cut: the empty bag page - seen seldom",
 "Real, below the cut: the chronicle opens at its first entry and is all gold - the gold is partly an effect of the test saves",
 "Real, below the cut: small slips in Korean labels - few would notice them at arm's length",
 "Real, below the cut: grass turns black under the light of a blow (cloister_06, hill_06) - a fraction of a second",
 "Real, below the cut: the ghost nuns are twins with hard-edged red patches (hill_11, hill_06) - a new texture for one enemy",
 "Real, below the cut: corners in the whip's trail (street_10, coffins_13) - brief, and the crack itself reads well",
 "Merged into 18: the keeper hidden behind the hero in the gate (bats_03)",
 "Merged into 14: the bridge sign that cuts Kael at the hips",
 "Merged into 15: the pale villagers of the places lane",
 "Real, below the cut: the convent rooms stand on a lawn with a black wedge (chapel_0) - at the picture's edge",
 "Real, below the cut: the flat roof strips of the convent (cloister_0) - moderate, away from the play",
 "Real, below the cut: the blob of bare wall in the convent's rest room (convent_now_rest_0) - one wall",
 "Real, below the cut: the thatch pole and the washing across the crossed door (street_2) - small",
 "Real, below the cut: the bell tower's top with windows at floor height and a band across the glass (top_0) - medium work, seen once per visit",
 "Real, below the cut: a lantern post through a gravestone (field_2) - a tiny move of one prop",
 "Real, below the cut: stiff arms and hands crossed on a bare table at supper (table_past_02) - needs new poses",
 "Real, below the cut: the bride's whip as a straight line with a right angle (bride_intro_02) - one short shot",
 "Real, below the cut: the empty hand that should hold bread (bellfirst_02) - one shot",
 "Real, below the cut: the step in Agnes's waist and skirt (anchor_cross_04) - mostly hidden by the text box",
 "Not disturbing: the violet mages (arena_10) - the colour helps to tell them apart in the heap",
 "Not disturbing: the old pad covering the choice - only after the player has chosen the old buttons himself"
]

## missed
[
 "Other faces, Sister Agnes's among them, carry a fainter grey band over nose and forehead (anchor_cross_04, table_past): same shader line as Sera's, cured by the same change if the skin gate is built in",
 "The stones of the door frame in the sick ward stand apart with wall between them and seem to float (ward_clear_01)",
 "Arched doors leave a gap at the shoulder where the sky shows through (fold_open_choice, asleep_04, bellfirst_02)",
 "The area banner says one place name while the line at the top left says another at the same moment (fold_open_hud_guide)",
 "The crack in the wall behind the wounded man is a flat black line like a marker stroke (wounded_02)",
 "Beside the big bell a torn green strip of the bell's own texture is stretched and blurred up close (temper_home_04)",
 "Iron fences are flat untextured navy bars when the camera is near (asleep_04)",
 "The roots of the dead tree hang over the seam of the ground at the rose hill (rosehill_now_gorge_0)",
 "Jugs and plates at the inn are very angular in close-up (inn_night_1_12)",
 "The market stall's roof and goods break into torn triangles up close (farmer_01)"
]
