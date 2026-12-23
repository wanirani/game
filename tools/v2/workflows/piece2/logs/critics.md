# The picture critics of 2026-12-23 (wf_4dc0f8bb-6aa), pictures in /tmp/claude-0/v3d/critics (commit f0b8cb6)

# PLACES
(looked: /tmp/claude-0/v3d/critics/sheets/places_00.jpg to places_14.jpg: all 15 sheets, covering all 128 place pictures. From /tmp/claude-0/v3d/critics/places: 28 single pictures whole at full size, and 16 more views as enlarged crops or reduced whole pictures (graveyard, belltower, inn, Eshville past, rose hill gorge, convent court and rest room, ossuary posts and entry). I read parts of src/v2 only to name sources. Where a source says 'probably', the function was not confirmed. All pictures are stills, so I could not see how the camera or a covered hero behaves in motion.)

## places1 · severity 4 · size medium · The underground ossuary has no roof: a brown field lies on top of its walls, so the crypt reads as an open ditch.
- where: Upper left or upper right corner, about 15-30% of the width and 10-25% of the height. It is in nearly every ossuary picture of both nights.
- see: The side walls end in a flat, wide, lit stone top. Beyond it a stretched, blurry plain of cracked brown earth with pebbles runs off to a hard black edge. It is the same dirt as the floor inside, so the 'cave under the graveyard' looks like a box sunk in a field, with chandeliers hanging from nothing.
- right: Above the walls there should be darkness, or the start of a vault: rib stubs and broken arch springers on the wall tops that fade to black. The earth outside should not be drawn, or should be fully black, and the wall top should be dark and not lit like a walkway.
- source: src/v2/world/ossuary.js (side walls) and the ossuary's outside ground, probably in src/v2/world/beyond.js
- pictures: places/ossuary_now_boss_0.png, places/ossuary_now_riddle_1.png, places/ossuary_now_wedge_1.png, places/ossuary_past_boss_1.png
## places2 · severity 4 · size medium · Things in the foreground cover the hero: a beam cuts off his head, a coffin wall hides his body, and a house roof fills the corner of the church yard.
- where: Bell tower: the long orange beam across the middle at 53% height, x 0-75%. Coffins: centre, x 43-100%, y 53-88%. Riddle: the bell post at x 51%. Church yard: right edge x 83-100% (eshville_now_church_1), left edge x 0-20% (eshville_now_church_0).
- see: In the tower a bright beam with black bat blobs runs exactly over Kael's head, so he stands there headless. Behind the coffins only his head and shoulder show. Behind the bell post he turns into a flat, see-through blue figure like a glitch. At the church a huge blurry piece of roof and gable juts into the picture.
- right: Whatever stands between camera and hero should fade or be cut low. The roost beam should sit against the wall or higher. Bell posts should stand beside the walking line, not on it. The square's houses should drop out of the picture while he is in the church yard.
- source: src/v2/world/belltower.js lines 65-67 (roost beam; its comment says it hides nothing); src/v2/world/ossuary.js lines 59 and 108; src/v2/game/index.js _heroHid (silhouette); Eshville church section camera in src/v2/world/eshville.js
- pictures: places/belltower_now_stairs_1.png, places/ossuary_now_coffins_0.png, places/ossuary_now_riddle_1.png, places/eshville_now_church_1.png
## places3 · severity 4 · size large · The ground of the rose hill is made of patches with ruler-straight colour seams, and the gorge looks like a shallow pale strip, not a gorge.
- where: gorge_0: diagonal seam from (30%,52%) to (40%,42%), another from (37%,62%) down to (17%,100%), and the lilac band across the full width at y 50-68%. wall_0: left, x 12-33%, y 45-52%.
- see: Green grass stops at a straight line and brown or black ground begins, like carpet tiles laid side by side. The gorge is a flat, bright lilac ribbon with grass-blade texture on its rock. A dark vertical crack shows where two wall pieces meet (x 23%), and the far edge is a thin black line. It looks knee-deep, so nobody would believe a fall there is deadly.
- right: One meadow whose colours run softly across all pieces, with ragged transitions and tufts over the borders. A gorge that goes dark downwards, with rock faces, no grass texture on them, only a thin wisp of mist at the bottom, and no seam.
- source: src/v2/world/rosehill.js soil() floor pieces and the 'apron', 'crag' and 'gorgemist' lines 21-37; gorgemist() in src/v2/env/props12.js
- pictures: places/rosehill_now_gorge_0.png, places/rosehill_now_wall_0.png, places/rosehill_past_gorge_0.png, places/rosehill_now_gorge_1.png
## places4 · severity 3 · size medium · The convent rooms stand like open doll's-house boxes on a dark lawn.
- where: The lowest 10-20% of the picture in the mirror corridor, chapel and dining hall, both nights. Chapel: also the black wedge at the left edge, x 0-9%, y 74-84%.
- see: The tiled or boarded floor ends at a low stone kerb and directly in front of it lies grass, as if the front wall never existed. Side walls are cut to chest-high fieldstone stubs. In the chapel a pure black triangle gapes between lawn and floor beside the crate, a plain hole in the world.
- right: In front of an indoor floor there should be the cut wall itself (a low broken wall or a dark masonry section that fades to black), as in the bell tower and the inn, never grass. The black wedge must be closed.
- source: src/v2/world/convent.js front() and floor() with the lawn or apron before the rooms; src/v2/world/beyond.js
- pictures: places/convent_now_mirrors_2.png, places/convent_now_chapel_0.png, places/convent_now_stilled_1.png, places/convent_past_mirrors_2.png
## places5 · severity 4 · size medium · The convent's broken roofs look like flat strips of tile wallpaper hung in the air.
- where: Cloister: the roof across x 27-100%, y 12-27%, and the piece at top left. Court: the roof along the top, x 30-100%, y 2-11%.
- see: The holes are clean rectangles. Through them the smooth green wall shows, with no rafters, battens or shadow. The tile sheets have no thickness, are slightly shifted against each other, and thin slits of wall show between them. Rose stems poke up through the holes with their ends cut off. The rose wall on the hill shows a proper broken roof with battens and slipped tiles, so the same building looks like two different games.
- right: The same broken roof as at the rose wall: ragged edges along the tile rows, dark battens and rafters in the holes, a few loose tiles, a visible tile edge and a shadow below.
- source: src/v2/env/props8.js tileroof(), used in src/v2/world/convent.js around line 222; the better model is the roof of the rose wall on the hill
- pictures: places/convent_now_cloister_0.png, places/convent_now_cloister_1.png, places/convent_now_court_0.png
## places6 · severity 4 · size small · The red moon in the windows sits in a hard dark disc, like a sticker or a warning lamp on the glass.
- where: Inn: window at (77%,17%). Dining hall: window at (49%,17%). Boss room: window at (22%,9%).
- see: A flat orange-red circle lies inside a bigger, almost black circle with a sharp rim, darker than the red sky around it. The disc covers the window's diamond leading but not its cross bars. The rest of the window is a soft painted landscape, so the moon looks pasted on.
- right: The haze round the moon should be brighter than the sky and fade out softly into it, with no rim. The leading should run in front of the moon, and the moon should have the same painted look as the big moon on the hill.
- source: src/v2/env/props9.js nightwindow(), the o.disc branch at lines 141-142 (ring colour D0 = [0.2, 0.045, 0.05] is darker than the picture behind it)
- pictures: places/inn_now_table_0.png, places/convent_now_stilled_1.png, places/convent_now_boss_1.png
## places7 · severity 4 · size large · The coffins of the ossuary look like piled-up old suitcases, and the bone heaps like crumpled paper.
- where: coffins_0: the whole stack x 40-100%, y 52-90%, the left stack x 0-35%, and the bone heap at (44%,86%). wedge_1: lower right corner. The same two models repeat along every wall of the hall tonight.
- see: Short grey boxes with a lid line, rounded corners and a carrying handle in the middle of the end face read as luggage. Up close their picture is a grey smear and neighbouring boxes are melted together with stretched skin between them. The bone heap is one angular lump with a blurred skull picture on it. Both are copied again and again and stand out against the crisp floor.
- right: Long six-sided coffins with plank joints, nails and a cross on the lid, some broken open with an arm or skull showing. Bone heaps with separate skulls and long bones on their outline. Two or three different stacks, not one.
- source: src/v2/env/props3.js coffinstack() line 155 and bonepile() line 159 (baked models); placed in src/v2/world/ossuary.js lines 104-110
- pictures: places/ossuary_now_coffins_0.png, places/ossuary_now_wedge_1.png, places/ossuary_now_riddle_1.png
## places8 · severity 3 · size medium · The fallen or remaining plaster in the convent looks like a thick stone plate or cloud-shaped board hung on the brick wall.
- where: rest_0: x 31-56%, y 1-31%. rest_1: the wall above the barred opening, x 36-62%, y 9-22%. stilled_0: behind the roses at x 36-51%, y 5-28%.
- see: A smooth, empty grey-green blob with a bevelled pale rim floats on dark red brick. It has one even colour, no cracks and no crumbs. The ceiling beam and the hanging roses go across it, which makes it look even more like a sign.
- right: Several thin, ragged patches with cracks and stains that thin out towards the edges, connected to the ceiling line or a corner, in the old wall's warm lime colour, with some fallen pieces on the floor below.
- source: src/v2/env/props11.js barefield() with o.proud (line 43)
- pictures: places/convent_now_rest_0.png, places/convent_now_rest_1.png, places/convent_now_stilled_0.png
## places9 · severity 3 · size medium · Some people of 'that night' are one pale cream from cap to trousers, like unpainted figures.
- where: square_1: the man at the stall (70%,33%) and the crouching woman (2%,36%). graveyard_past_field_0: the man in the gate (58%,53%).
- see: Cap, shirt, trousers and almost the skin share the same whitish beige with hardly any folds or shading. Beside the colourful hero, and beside the woman in green and red at the church door, they look like clay dummies or ghosts, on the night that is meant to be full of warm life.
- right: Plain working clothes in clear colours: brown trousers, a dark waistcoat, a blue or ochre apron, a grey cap, and skin that is distinct from the cloth. At least two colour sets so stallholder and gravekeeper are not twins.
- source: src/v2/game/people.js (tint per person) and the villager body's texture
- pictures: places/eshville_past_square_1.png, places/graveyard_past_field_0.png, places/eshville_past_square_2.png
## places10 · severity 3 · size medium · On the old village houses the thatch has a bare pole or blue stone strip lying across it, and it cuts through the windows below.
- where: street_2: the brown pole x 26-68%, y 21-23%, the eave over the windows at y 27-30%, and the cloths at x 39-59%, y 41-49%. street_1: the pale stone strip along the lower roof. graveyard: the hut roof at right, y 52%.
- see: A straight timber or stone ledge from the wall below sticks out through the straw, with the roof running on above and beneath it. The straw eave chops off the tops of the upper windows. In front of the same house stiff rectangles of cloth hang with hardly any line visible, one right across the crossed-out door and one over a lit window.
- right: The thatch should cover the cornice completely, and its edge should end above the window heads. Washing should hang from a visible sagging rope, with soft lower edges, beside the door and not over it.
- source: src/v2/env/kit.js roof code around lines 410-418 (thatch against the wall's cornice); src/v2/env/props5.js washline(); houses in src/v2/world/eshville.js lines 59-67
- pictures: places/eshville_past_street_2.png, places/eshville_past_street_1.png, places/graveyard_past_field_0.png
## places11 · severity 3 · size medium · The bell tower's top looks unfinished: small windows stand at floor level, a stone band crosses the glass, and a bare black and red void lies behind the wall.
- where: top_0: the two little arches at (19%,82%) and (31%,63%), the big window at (50%,38%) with the band at y 35-38%, the sky at the top edge x 0-100%, y 0-12%, and the long beam at y 12-22%.
- see: On the side wall two knee-high arched frames stick out of the wall at floor level, their blue panes standing loose of the frame. The stone moulding of the back wall runs straight over the big window's glass. Behind the battlements there is flat black, and at the corner a flat dark red wedge with a hard border, with no moon, cloud or land at the highest place of the story. The thick plain beam ends in the air just before the side wall.
- right: Side windows set into the wall at breast height with panes in their frames, the moulding interrupted at the windows, the red moon with clouds and the valley far below behind the battlements, and the beam resting in the masonry.
- source: src/v2/world/belltower.js line 48 (side windows), line 56 (top windows), line 75 (beam); the sky setting of the same area
- pictures: places/belltower_now_top_0.png, places/belltower_now_top_1.png
## places12 · severity 3 · size small · Some of the crooked lantern posts are driven through gravestones or end in a splinter that does not stand on the ground.
- where: field_2, both nights: right side, x 85-94%, y 37-66%. graveyard_past_field_0: the posts at (17%,28%), (36%,28%) and (81%,28%).
- see: On the upper terrace the split wooden post comes out of the front of a mossy gravestone, and its pointed end hangs in the middle of the stone, well above the soil. The lantern glows directly before a gargoyle, so stone, wood and statue make one tangled knot. The other posts taper to a dark spike that only touches the ground at its tip.
- right: The post should stand free beside the grave with its foot sunk into the earth, with a small mound or stone collar round it, and clear of the gargoyle.
- source: src/v2/world/graveyard.js LP() line 19 (lanternpost positions; no foot under the generated post)
- pictures: places/graveyard_now_field_2.png, places/graveyard_past_field_2.png, places/graveyard_past_field_0.png

# PEOPLE
(looked: /tmp/claude-0/v3d/critics/scenes1/fold_open: all 136 pictures. /tmp/claude-0/v3d/critics/scenes2/fold_open: all 124 pictures. All were seen on my own contact sheets of six (the official scenes1/scenes2 sheets were not there when I looked), and about 45 of them again as crops or at full size. Left out on purpose: in sent_04 to sent_06 of chapter 1 the queen still stands with her health bar while the voice from the shadow speaks; stage_check.mjs sends that event without the fight, so I take it for an effect of the picture tool, but I could not check it in play. Source places come from reading the code only; nothing was run or changed in the project.)

## people1 · severity 5 · size medium · Sera looks stained and half see-through: grey blotches on her face and smoky grey armour with ragged golden islands.
- where: Her face (forehead, nose, one cheek, chin), breastplate, veil, skirt and boots. On every page with Sera in both chapters.
- see: Hard-edged grey patches lie over her forehead, nose, cheek and chin like dirt or a skin disease. Everything that should be white is a flat smoky grey like dark glass, with torn tan and gold borders round it. The portrait beside her is clean white and gold, so it looks like another person.
- right: A clean, even skin and ivory cloth and plates with soft folds, close to the portrait. The darkening must fade in smoothly and leave the skin alone.
- source: Likely src/v2/game/charr.js line 68 (uWh: every near-white texel is darkened, bright skin included) with src/v2/game/cast.js line 75 CLOTH sera [0.5, 0.8]; read in the code, not tested
- pictures: scenes2/fold_open/inn_night_1_12.jpg, scenes2/fold_open/stilled_enter_04.jpg, scenes2/fold_open/case_now_07.jpg, scenes1/fold_open/sera_01.jpg
## people2 · severity 5 · size medium · The sitting girl Elise's skirt stands open to the front and shows her bare thighs and the inside of the skirt.
- where: inn_night_1_13: the middle of the picture, on the bench, x about 0.4 to 0.6, y about 0.6 to 0.8. The same stiff cloth on the crouching woman of stall_01 and door_01.
- see: The child sits with her knees apart, facing the camera. The skirt sticks up like a stiff frill above her lap and hangs down behind, so one looks into it. On the crouching woman the skirt stands like a board over the raised knee.
- right: Knees together and the skirt lying over the lap down to the knees, or the girl asleep on her side or under a blanket. Nothing of the inside of the skirt visible. This one is unpleasant on a child and should go first.
- source: src/v2/game/people.js line 10 POSE sit (sit_idle); the skirt follows the thigh bones; the exact place of the fix not traced
- pictures: scenes2/fold_open/inn_night_1_13.jpg, scenes1/fold_open/asleep_01.jpg, scenes1/fold_open/asleep_03.jpg, scenes1/fold_open/stall_01.jpg
## people3 · severity 4 · size large · At both suppers everybody sits with the same stiff straight arms, holds nothing, and nothing of what they say happens.
- where: Arms, hands and laps at the convent table (table_past_02 to _06) and at the inn table (inn_night_1_02 to _12).
- see: The arms are pushed straight out and the hands lie flat beside or behind the bowls; the spoons lie untouched. The young nun's hands are crossed on bare wood. The table edge cuts through the thighs of Kael and Sera, so their lower bodies look like open shells. The text gives over a knot that keeps coming loose, but there is no cord. At the inn the same three pictures alternate for about eleven pages.
- right: Bent elbows, one hand round the bowl or holding the spoon, a sip or a look up now and then, a cord in the nun's hands that goes to Kael, and laps that end under the table top.
- source: src/v2/char3d/seats.js seatOf ('bowl'); src/v2/char3d/clips2.js TABLE; people.js POSE table
- pictures: scenes2/fold_open/table_past_02.jpg, scenes2/fold_open/table_past_05.jpg, scenes2/fold_open/inn_night_1_05.jpg, scenes2/fold_open/inn_night_1_07.jpg
## people4 · severity 4 · size small · The wounded man in the village square sits on air.
- where: The man beside the kneeling Sera, in the middle of the picture.
- see: His hips hang at the height of a chair with nothing under him, and his forehead is pushed against Sera's. From the other side Sera and Kael cover him completely.
- right: A crate or a step under him, or the man sitting on the ground against something, a hand's breadth between the two heads, and Sera's hands on his wound.
- source: src/v2/world/eshville.js line 166 (actor 'wounded', pose 'sit', no seat); src/v2/game/people.js line 10
- pictures: scenes1/fold_open/wounded_02.jpg, scenes1/fold_open/wounded_01.jpg, scenes1/fold_open/sera_01.jpg, scenes1/fold_open/square_03.jpg
## people5 · severity 4 · size small · A flat blue see-through Kael hovers beside the nun while she speaks.
- where: x about 0.74 to 0.80, y about 0.27 to 0.58, over the mirror frame.
- see: A flat bluish cut-out of a man lies over the furniture. In a room full of mirrors it reads as a ghost or a picture fault, not as Kael standing behind something.
- right: No such outline while a talk is on. Either Kael stands properly in the picture or he is not in it.
- source: src/v2/game/index.js _chars, line 1465 (_heroHid) and line 1160: seems to be drawn during talks too
- pictures: scenes2/fold_open/ward_clear_01.jpg, scenes2/fold_open/ward_clear_02.jpg
## people6 · severity 4 · size small · Kael thanks the smith for the new grip and the picture shows only a bell.
- where: The whole of temper_home_04.
- see: The big green bell fills the left, beams the middle, sky and wall the right. No person at all, although Kael says he will use it well. The gift of a hundred years passes without his face, his hand or the whip. The three pages before do not show him either.
- right: Kael from the chest up with the whip in his hand, looking at the new grip or at Hadwin.
- source: src/v2/game/films2.js 'p2.temper_home', 4th shot (aims at 4199,172,1392). If the picture tool skipped moveHero 'bell' he may stand there in real play: check once in play
- pictures: scenes2/fold_open/temper_home_04.jpg, scenes2/fold_open/temper_home_01.jpg
## people7 · severity 4 · size medium · Fences, bells and stones right in front of the camera cover the people who speak.
- where: asleep_04: across the full width over Kael and Lotte. asleep_06, 07, 09 and keepers_03, 04, 06: the right half. talk_elise_01: from her waist down. hang_01 and 03: both sides. Also ending_05 and rook_01 (a crate over his legs).
- see: A thick flat navy fence runs across both speakers. Large blurred bell and beam shapes fill half the picture. Elise is cut off at the waist by a wall top with Kael behind the fence. Edmund speaks with his back to us between two blurred gravestones.
- right: A free view of the face and upper body of whoever speaks: the camera on the near side of the fence, or what stands before it left out during the talk.
- source: src/v2/game/stagecam.js (choice of the talk camera) and the shots in films.js / films2.js
- pictures: scenes1/fold_open/asleep_04.jpg, scenes1/fold_open/asleep_07.jpg, scenes2/fold_open/talk_elise_01.jpg, scenes1/fold_open/hang_01.jpg
## people8 · severity 4 · size medium · The villagers look like unpainted plaster figures.
- where: The clothes of the farmer, the keeper, the woman of the stall, the woman at the door, and the wounded man.
- see: Cap, shirt, waistcoat, trousers, skirt and stockings all have the same pale cream colour with hardly a line between them. Beside the richly coloured Kael and Marta they look unfinished.
- right: Dyed cloth in two or three different colours for each person: a brown waistcoat, grey trousers, a green or rust skirt, dark stockings.
- source: Pictures of the bodies villager_m / villager_f; the tints in src/v2/world/eshville.js only shade the whole body
- pictures: scenes1/fold_open/farmer_01.jpg, scenes1/fold_open/keeper_04.jpg, scenes1/fold_open/stall_01.jpg, scenes1/fold_open/door_01.jpg
## people9 · severity 4 · size medium · The bride's whip is a stiff glowing red line with a corner in it, and its handle is pressed to her mouth.
- where: The line hanging from her hand in the full views; the lower half of her face in the near pictures.
- see: The lash hangs dead straight and then bends at a right angle, like a laser beam. In her great close pictures the thorny handle lies against her lips as if she played a flute.
- right: A soft, heavy vine of thorns that curves and trails on the floor, and the hand at the hip or the breast so that the face is free.
- source: 
- pictures: scenes2/fold_open/bride_intro_02.jpg, scenes2/fold_open/bride_sent_03.jpg, scenes2/fold_open/bride_face_01.jpg, scenes2/fold_open/bride_intro_03.jpg
## people10 · severity 3 · size large · Things the words hand over or point at are not in the picture, and the picture does not change when they are named.
- where: The hands of the speakers. Also knot_03 to _06 (the whip is to be tied) and grille_look_01 (a mirror is spoken of, only a plain wooden door is seen).
- see: "Here, it's bread" is said with an empty hand, twice. The silver key and the yellowed order are not there. "Elise, your hand!" shows Kael standing idle with his arms down and no Elise. The hands can hold things now, so the emptiness shows more than before.
- right: The loaf, the key and the paper in the giving hand, Kael reaching out with Elise in the picture, the mirror visible beside the door. If only a few can be made: the bread, the key and the reached hand.
- source: The shots and acts in src/v2/game/films.js and films2.js
- pictures: scenes1/fold_open/bellfirst_02.jpg, scenes2/fold_open/door_rest_01.jpg, scenes1/fold_open/crack_02.jpg, scenes1/fold_open/smithnow_03.jpg
## people11 · severity 3 · size small · At the bridge sign Kael seems sunk into the ground up to his hips and the sign he reads cannot be seen.
- where: Kael at x about 0.6, y about 0.7; the sign at the left edge.
- see: Only his upper body stands out of the earth, as if he were in a pit. The sign is a cropped slab at the edge of the picture.
- right: A camera a little higher, with his feet on the path and the face of the sign beside him.
- source: Probably the talk camera in src/v2/game/stagecam.js standing low behind a rise of the ground; not checked
- pictures: scenes2/fold_open/bridge_sign_01.jpg
## people12 · severity 3 · size medium · Sister Agnes's upper body ends in a torn edge above a separate skirt.
- where: Her waist, just under the belt.
- see: Jagged scraps hang below the belt, then comes a gap, then a skirt like a tube that is wider or narrower than the body above it. Her portrait wears a black habit, the figure a grey-blue jacket.
- right: A closed waist where the skirt starts under the belt without a step, and a colour near the portrait's.
- source: 
- pictures: scenes2/fold_open/anchor_cross_04.jpg, scenes2/fold_open/case_past_02.jpg, scenes2/fold_open/table_past_04.jpg, scenes2/fold_open/case_past_04.jpg

# FIGHTS
(looked: Folder /tmp/claude-0/v3d/critics/fights. I looked at all 16 sheets (street, square, past_street, bats, elite, coffins, arena, queen, queen_low, hill, cloister, maids, ward, chapel_sera, bride, bride_low), which show all 256 single pictures at reduced size. I opened 11 single pictures at full size and about 65 more as enlarged cut-outs of the fighting area. The strip named bats shows the grave-keeper in the cemetery gate and no bats; the bats are in ward. In chapel 'bride', from picture 6 on the bride has gone into the mirror, so only the hero is left in that strip. I read source files only to name the places; where a finding names a model or clip folder and no function, that is a guess and not checked.)

## fights1 · severity 5 · size medium · A deflect in the middle of a group turns the fight into one white and red blot in which neither the warning on the ground nor the small skeleton can be read.
- where: square_11 to 14: left of the hero, about 35-50% of the width and 38-62% of the height. square_00 to 04: the whole area round the hero.
- see: In square_11 to 13 the left skeleton is a grey shadow inside a pure white patch. Over it lie three or four white and blue rings, long white needles, a yellow whip arc and the red glow of the mage's shot. In square_00 to 05 a strong red light floods the floor two body-lengths round the hero, so a real red ground warning would vanish in it. The big blue deflect ring is cut off by a straight horizontal line where it meets the floor (square_04, bottom left and right).
- right: One clear flash at the point of contact and one ring per blow. The white on the floor stays below full white, so the skeleton keeps its outline. When several hits fall in the same tick, only the strongest gets ring and star. The red floor light of the shot stays small. The ring fades out before it touches the floor. This is the same complaint the owner made about Sera's third attack in the 2D game.
- source: src/v2/fx/presets.js hitGuard (two bRing at pow > 1.2) and hitSlashHeavy; src/v2/game/index.js _strike and hooks.sfx('parry'); src/v2/game/magic.js shotImpact
- pictures: fights/square_12.jpg, fights/square_00.jpg, fights/square_04.jpg, fights/street_09.jpg
## fights2 · severity 5 · size large · Hero and enemies stand inside each other, so one cannot see who strikes whom, and the hero is often the one who is covered.
- where: street: beside the well, 47-53% of the width, 45-68% of the height. chapel_sera: left of the middle, just behind the front pew.
- see: In all 16 pictures of street Kael stands exactly behind the locked skeleton: only a tuft of hair, a shoulder and a white sleeve look out, under a health bar and a number. A second skeleton stands behind the well and only its helmet shows. In the chapel the nun leans through Sera's head. Later Sera, the nun and the waiting Kael form one knot of three bodies, and the pew cuts off the feet.
- right: A gap of about one body width between hero and enemy after every blow. Enemies close by should step to the side of the hero and not between him and the camera. Where a body or the well covers the hero, it should thin out, or his outline should show clearly through it. Sera's waiting companion should step away from the fight.
- source: src/v2/play/enemies.js and src/v2/play/sim.js (distance between bodies); src/v2/game/index.js about line 1466 (blue see-through hero, drawn only behind the world and not behind enemies)
- pictures: fights/street_01.jpg, fights/street_12.jpg, fights/chapel_sera_10.jpg, fights/chapel_sera_06.jpg
## fights3 · severity 4 · size small · The impact ring and star burst above and behind the head of the struck enemy and not where the whip or staff touches him.
- where: past_street_04: ring round the zombie's head while the sparks are at his belly. street_09: right ring in empty air above the well roof. chapel_sera_14: ring and star on the chest of the waiting Kael.
- see: The small sparks sit correctly on the body at the end of the whip. The big white ring and the needles sit roughly half a body higher, sometimes completely beside the enemy. There seem to be two hits: one on the body and one in the air. In the chapel it looks as if Sera strikes her own companion. In bride_low_00 the ring hangs to the left above the bride.
- right: Ring, star and sparks have one common centre on the picture: the place where the whip meets the body. The light may stay behind the body, but it must be shifted along the line of sight and not along the floor.
- source: src/v2/fx/presets.js back() with BACK = 96: moves the point 96 px away along the floor at the same height, which the high camera shows further up. The same shift is in src/v2/game/magic.js shotImpact
- pictures: fights/past_street_04.jpg, fights/hill_06.jpg, fights/street_09.jpg, fights/chapel_sera_14.jpg
## fights4 · severity 4 · size small · In the queen's second act the lock-on sits on an almost invisible ghost in front of her while the whip plainly strikes the queen.
- where: Left of the queen, about 58-67% of the width and 43-56% of the height.
- see: The silver aiming ring and the red diamond surround a few thin glassy lines that can hardly be told from the floor. Its health bar hangs almost beside the queen's own small bar, so two bars and several numbers seem to belong to one figure. The whip goes straight through the ghost without any visible reaction. One wonders why the ring aims at nothing.
- right: What is locked must be visible: the ghost gets a clear cold outline and a body of at least 40 percent while it is locked. Otherwise the lock stays on the queen as long as the ghost is unseen.
- source: src/v2/play/sim.js _lockOk (checks e.hid only, not e.alpha); src/v2/game/index.js line 1483 (lowest visibility 0.12 for ghosts)
- pictures: fights/queen_low_01.jpg, fights/queen_low_07.jpg, fights/queen_low_15.jpg
## fights5 · severity 4 · size medium · The large pink numbers of the third blow lie on heads and bars, cover each other and look like the hero's own damage.
- where: Over the heads of the group in the middle of the picture; in cloister_06 to 11 about 50-65% of the width and 40-52% of the height.
- see: In cloister_06 13, 16, 14, 18, a cut-off 5, 23 and 22 stand in one heap over two skeletons and a nun; 18 covers 15. In cloister_11 the 22 hangs over Kael's head as if he had lost 22. In street_12 a 19 lies over the health bar and the hero's face. The strong hit is salmon pink with a red stroke under it, and the hero's own loss (-12) is almost the same red. The number also sits on the bar, so neither can be read.
- right: The strong hit in gold or bright white and larger, red only for the hero's loss. The number starts beside the enemy, above the bar, and moves up and away from the hero. A new number pushes the old one of the same enemy away, two at most per enemy.
- source: src/v2/game/index.js number() in _hooks (x, y = centre of the enemy, h + 14, where the bar is at h + 26); src/v2/ui/hud.js bakeNumber and the number loop near line 553
- pictures: fights/cloister_06.jpg, fights/street_12.jpg, fights/square_12.jpg, fights/hill_09.jpg
## fights6 · severity 4 · size medium · The withered bride takes full hits with sparks and light, but no number appears, her bar stands still and she does not flinch.
- where: The bride in red right of the hero, 57-68% of the width, 50-68% of the height; the only hint is the small notice at the left edge under the task.
- see: A golden burst, a big ring and light on the floor say: strong hit. She keeps standing with the cup in her hand like a doll. No number, no loss on the bar. The sentence that explains it (the mirrors are dark) stands far left in small type and fades out in picture 7 to 9 while the blows go on. This looks like a fault of the game.
- right: A blow without effect looks and sounds different: a cold glassy ring in place of the golden burst, a short grey word at the bride such as 「거울이 지킨다」, and the dark mirrors light up at their edges with every such blow, so the eye goes there.
- source: src/v2/game/index.js hooks.hit (number only if dmg > 0 or blocked; the effect is the full one); src/v2/play/bride.js (youngAt, event bossClamp)
- pictures: fights/bride_low_00.jpg, fights/bride_low_07.jpg, fights/bride_low_08.jpg
## fights7 · severity 4 · size large · The ghost nuns look like one stiff figure copied several times: same pose, no reaction to a hit, and the red warning is blotches on the robe.
- where: hill: right of the hero, 60-80% of the width, 45-70% of the height. chapel_sera: middle.
- see: In hill_10 to 15 two nuns stand directly behind each other with the same bent head and the same raised hands, both plain dark blue from the hem to the veil. After hits of 21 and 23 they only slide a little and stay upright. The warning before their attack colours whole hard-edged pieces of the robe orange-red, which looks like a torn texture and not like a glow. In the white of the blow single pieces of the skirt stay dark blue (hill_06).
- right: A struck nun bends back, her veil and robe fly and she becomes thinner for a moment. The second one has another phase of the movement, a different tilt and a slightly different tint. The warning is an even glowing edge round the figure, together with bright eyes or hands.
- source: src/v2/game/index.js warnRim and RIM_WARN (edge light on a body of large flat faces, src/v2/game/charr.js uRim); clips of ghost_nun in src/v2/char3d
- pictures: fights/hill_11.jpg, fights/hill_06.jpg, fights/hill_01.jpg, fights/chapel_sera_04.jpg
## fights8 · severity 4 · size medium · The big grave-keeper in the gate is a dark lump hidden behind the hero; one sees neither his face nor the blow that costs 27.
- where: In the gate, 44-56% of the width, 37-60% of the height (both strips, bats and elite).
- see: The camera looks exactly along the line hero to enemy. Of the keeper only the brown round of his hat, two shoulders and one arm stretched straight up without a weapon can be seen. The weapon lies low at the left as a grey stick. The hero stands in front of his belly, so the contact of the whip is hidden. The whip's light trail breaks off at the gate posts like a yellow bar. The numbers 2, 2, 3 and the bar lie on the dark iron arch far above him.
- right: In a fight in a narrow passage the camera moves a little to the side, so that hero and enemy stand side by side on the picture. The keeper is lit from the front, his weapon is visible in the raised hand, and bar and diamond stand close over his hat, with the arch thinned.
- source: src/v2/game/index.js (camera follow) and src/v2/game/stagecam.js; bar height src/v2/ui/hud.js lines 536 and 550 (e.h + 26, e.h + 40)
- pictures: fights/bats_03.jpg, fights/bats_00.jpg, fights/elite_04.jpg, fights/elite_12.jpg
## fights9 · severity 3 · size medium · The whip's light trail is an angular band that has nothing to do with the brown whip; the hero seems to hold two weapons.
- where: street_10: right of the well, 57-67% of the width. past_street_04: lower right of the two zombies. coffins_13: upper left of the hero. maids_15: right of the maid at floor height.
- see: The yellow trail is made of visible straight pieces with corners (street_10 at the lower right, maids_15 at the right turn). It stays bright and equally thick for several pictures. At the moment of the hit it often lies behind the hero or on the far side of the enemy while the brown braided whip goes to the front. In coffins_13 the trail has a gap and ends with a cut edge in the air.
- right: A smooth curve that starts at the tip of the whip, is thin and faint at its old end and fades within two or three pictures. At the hit the whip itself glows along its length, so the eye follows hand, whip and body.
- source: src/v2/whip/mesh.js writeWhipMesh (streak, from line 139: 28 points, whip.hist) and src/v2/whip/sim.js trailLive / trailW (from line 496)
- pictures: fights/street_10.jpg, fights/past_street_04.jpg, fights/coffins_13.jpg, fights/maids_15.jpg
## fights10 · severity 3 · size small · While he cannot be hurt the hero blinks into a pale grey statue without colours, just when one needs to find him.
- where: The hero in the middle of each picture.
- see: Waistcoat, sash and trousers turn into the same milky grey, like a model without its texture. In arena_10 he can hardly be told from the two pale mourners beside him; in square_09 and 10 he is grey while he strikes. Because this flips 11 times a second and lasts long after a hit, it looks like a fault in the picture and not like protection.
- right: His colours stay. Protection is shown by a pulsing cold edge round the body or a slight transparency, slower and fading towards the end. White belongs to the tick of the blow only.
- source: src/v2/game/index.js line 1136 (ha.opt.flash = 0.3 with Math.floor(h.t * 22) % 2); src/v2/game/charr.js line 72 (mix to white)
- pictures: fights/square_04.jpg, fights/bats_03.jpg, fights/arena_10.jpg, fights/coffins_04.jpg
## fights11 · severity 3 · size small · When a blow lights the ground, the grass on it stays black and stands there like paper cut-outs.
- where: cloister_06: lower edge of the light circle, 40-55% of the width, 68-75% of the height. hill_09: at the hem of the nuns. The thorn bush at the hero's feet in the cloister too.
- see: The lawn becomes bright yellow, but every blade and reed is a pure black stroke, and so is the bush. The brown leaves and tiles on the lawn also turn black. For a moment it looks as if black spikes shot out of the ground, which could be read as an attack.
- right: Blades, leaves and bushes take the same warm light as the ground under them, brightest at the tips; at least they must not become darker than before the blow.
- source: src/v2/game/glr.js (fx lights on the ground against meshes that stand up) and src/v2/env/life.js tuft (blades with baked light)
- pictures: fights/cloister_06.jpg, fights/cloister_07.jpg, fights/hill_09.jpg, fights/hill_15.jpg
## fights12 · severity 2 · size small · The hooded mages are an even, bright violet as if from another game, and close to the camera one stands about like a toy figure.
- where: arena: lower left, 21-32% of the width, 74-100% of the height. street: right of the well, 65-71% of the width.
- see: In the dark blue vault the cloak is a clean strong violet without shadow, dirt or light from the candles, and so are the cloth and the crystal of the staff. It is the most colourful thing in the picture, although this mage does nothing during all 16 pictures of the arena. The real fight, two pale mourners and the hero, is duller. In the arena strip the mage's feet are also cut off by the edge of the screen.
- right: A dull, dark violet with folds in shadow that takes the colour of the room. Only the crystal glows, and only when he casts. Then the colour says who is dangerous.
- source: src/v2/game/index.js _bodyTint (tint of the mage in the room's light); texture of the mage model in src/v2/char3d
- pictures: fights/arena_10.jpg, fights/arena_05.jpg, fights/street_12.jpg

# SCREENS
(looked: /tmp/claude-0/v3d/critics/screens: all 142 pictures (71 fold_open_*, 71 phone2_*), looked at on contact sheets I made in the scratchpad at about 980 px per picture, then full-size crops or whole pictures of about a dozen (status block, pad, top right buttons, choice cards, ending card, convent plan, phone map panel, phone pause panel, old pad, bag, phone place card, draught). The first screens are not in that folder. I looked at six older title pictures in /tmp/claude-0/v3d/title/shot (main, saves, settings, ask, code, phone main) and made no finding from them alone, because they may be out of date. I also looked at four talk pictures from critics/scenes1 and critics/scenes2. I read parts of src/v2/ui and src/v2/data in /tmp/claude-0/v3d/look for the sources; where only a file is named, I did not trace the exact line. Sizes in millimetres are my estimate from 2600 px on a 7.6 inch screen. The gold frames in the chronicle may come partly from test saves in which the book was never opened.)

## screens1 · severity 4 · size large · Half of the icons are flat coloured clip-art and the other half are engraved silver and crystal, so the interface looks like two games.
- where: The 솜씨 button (right edge, about 70% down) and the book and map buttons (top right) in play; the rows 연대기, 지도, 가방 in the pause panel; every icon in the bag; the two keys on the choice cards.
- see: The attack, roll, jump, bell and pause buttons carry finely engraved silver and ice-blue pictures. Right beside them the lantern is a flat orange and white symbol with a thick white outline, the book is a red and blue pictogram and the map a beige one. In the pause panel three flat coloured icons stand among ornate silver ones. The bag and the key choice are entirely flat pictograms, next to painted portraits and a 3D world.
- right: One family. The lantern, book, map, bag and pouch redrawn in the engraved silver manner, and the story items shown as small painted or rendered objects.
- source: src/v2/ui/icons.js (bakeIcon); used by src/v2/ui/pad.js, src/v2/ui/dialog.js (pause rows), src/v2/ui/screens.js, src/v2/ui/choice.js
- pictures: screens/fold_open_p2_s6_candles_hud.png, screens/fold_open_places_pause.png, screens/fold_open_p2_s8_bride_sent_bag.png, screens/fold_open_choice.png
## screens2 · severity 4 · size small · On the chapter ending card the bright gold ring runs straight through the names of the next places.
- where: Upper right of the ellipse (장미 수녀원, 불탄 목장) and lower left (잠긴 수문, 요새 터).
- see: The thick gold line crosses the middle of each name like a strike-through. It happens at both chapter endings and on both devices. The small gold diamonds sit just inside the ring instead of on it, so the whole thing looks misplaced. This is the one screen the player looks at quietly for a long time.
- right: The diamond on the ring and the name fully outside it (upper right: above and to the right; lower left: below and to the left), or the ring broken where the name stands.
- source: src/v2/ui/endcard.js, draw(): the loop over `far` (rr = r1 * 0.9, name at y ± px(21))
- pictures: screens/fold_open_end_card.png, screens/fold_open_p2_e_card_r2_open_card.png, screens/phone2_end_card.png, screens/phone2_p2_e_card_r2_open_card.png
## screens3 · severity 4 · size medium · On the phone the place-name card is laid right over the hero, who disappears behind it.
- where: Phone: centre of the picture, 45 to 65% down. Fold: centre, 23 to 42% down.
- see: In the phone picture 「에슈빌 / 큰길」, its two ornaments and the dark band cover Kael and the woman beside him from head to foot; only bits of red and white show between the letters. On the Fold the card does not hit the hero, but it lies on the yellow window and the big bell. The small second line (성당 앞, 거울 방) is thin grey-blue without a backing and is lost against stone and mirrors in every picture.
- right: The card always stays in the top third, smaller if need be, and never on the hero. The second line is brighter or has a dark backing.
- source: src/v2/ui/hud.js, placeBanner() (its later passes let the card sink to vh * 0.68) and bakeBanner()
- pictures: screens/phone2_p2_d_eshville_past_hud.png, screens/fold_open_p2_s1_open_hud.png, screens/fold_open_travel_there.png, screens/phone2_p2_s5_maid_past_hud.png
## screens4 · severity 4 · size medium · On the phone map things lie on top of words: the end of the instruction is under a button, and place names are covered.
- where: Right panel at about 80% of the height, above the 종 편지 button; on the sheet, the name 수녀원 언덕 in the middle and the graveyard above the inset plan.
- see: 「같은 밤 안에서만 간다. 밤을 건너려면 종을 길게 울린다」 wraps, and its last word 「울린다」 is half swallowed by the top edge of the 종 편지 button. That is the one line that says how to cross. The gold bell of the graveyard sits on the last letter of 「수녀원 언덕」. Once the convent plan is shown, the name 「안개의 묘지」 is missing altogether and the plan cuts the drawing off.
- right: The sentence fits on one line (shorter or slightly smaller) or the button leaves room for two. Bells keep clear of names. The graveyard keeps its name above the inset plan.
- source: src/v2/ui/mapview.js, bakeCol() (hint and letters button) and the label and bell placement; text in src/v2/data/text.js map.hint.night
- pictures: screens/phone2_p2_s1_open_map2.png, screens/phone2_p2_s3_hang_map2.png, screens/phone2_p2_s5_maid_past_map2.png, screens/phone2_p2_s6_candles_map2.png
## screens5 · severity 3 · size small · After a chapter the objective line says something that is not an objective: 「가야 할 곳 — 종소리가 한 겹 넓어졌다」.
- where: Map: top of the right panel, under the heading 가야 할 곳. In play: the gold line with the diamond, top left.
- see: Under the heading "where to go" the player reads "the bell sound has widened by one layer". It names no place and no action. In the same moment a separate box in play says 「큰 종 앞에서 엘리제가 기다린다」, which is the real objective, but the map does not say it. After chapter 2 the line is 「종소리가 두 겹 넓어졌다」, again with nowhere to go.
- right: The line names the next step, for example 「큰 종 앞의 엘리제에게 간다」. When nothing is left to do, the line is empty or says so.
- source: src/v2/data/items.js (r1_end) and src/v2/data/p2_tables.js (r2_end)
- pictures: screens/fold_open_p2_d_eshville_past_map.png, screens/fold_open_p2_d_eshville_past_hud.png, screens/fold_open_p2_e_card_r2_open_hud.png, screens/phone2_p2_d_eshville_past_map.png
## screens6 · severity 3 · size medium · The old buttons are one tap away in the pause panel and look like another game; on the phone they also cover the text of a choice.
- where: Phone: the padlock button at 63% of the width and 66% of the height, on the lower part of the right card. The row 「옛 단추로 바꾸기」 in the pause panel.
- see: The padlock lies on 「한 번 더 누르면 정한다」, so only 「한 … 르면 정한다」 can be read, and a tap there could go to either. The 필살 button cuts the corner of the same card. The whole layout changes to spiked iron squares, dark red gems, a flat red life bar and plain text (「은화 6」, 「카엘」) instead of candles, silver rings and moon. The words change too: 대시 instead of 구르기.
- right: While a choice is open the pad is hidden or dimmed, as the new pad does. The switch to the old buttons lives only in 설정, not in the main pause list.
- source: src/v2/game/index.js line 206 (the pause row); src/v2/ui/choice.js (cards do not hide the old pad)
- pictures: screens/phone2_choice_oldpad.png, screens/fold_open_choice_oldpad.png, screens/fold_open_places_pause.png
## screens7 · severity 3 · size medium · The status block in the top left has no backing and touches the edge of the screen, so its small parts get lost in the wall behind it.
- where: Top left, about the first 25% of the width and 20% of the height.
- see: The tips of the candle flames reach the very top pixel row and look cut off. Over the yellow church window the glass badge of the night is almost invisible. The place name beside the moon (성당 앞, 큰길) is thin grey-blue; in the phone picture it lies on a lit window and cannot be read. The objective line is indented differently from the row above it, so nothing lines up.
- right: The block moves down a few pixels, a soft dark backing lies under all of it, the place name is brighter, and the left edges of cells, place name and objective are aligned.
- source: src/v2/ui/hud.js, the "top left" part of draw() (step 2) and candle()
- pictures: screens/fold_open_p2_s1_open_hud.png, screens/fold_open_places_bell.png, screens/phone2_p2_d_eshville_past_hud.png, screens/fold_open_draught_used.png
## screens8 · severity 3 · size small · On the phone the ornament under 「잠시 멈춤」 runs through the letters.
- where: Top of the pause panel, centre, about 14% down.
- see: The silver thorn line lies on the lower half of the title, and its middle spike stands between 시 and 멈 like an extra stroke, so the heading looks broken. On the Fold there is only just enough room, and the ornament nearly touches the letters there too.
- right: A clear gap between title and ornament, or a flatter ornament in the low layout.
- source: src/v2/ui/dialog.js, bake() of the pause panel
- pictures: screens/phone2_places_pause.png, screens/phone2_pause.png
## screens9 · severity 3 · size small · The book and map buttons in play are the smallest on the screen and the only ones without a word.
- where: Top right, left of the pause button.
- see: Both circles are about 105 pixels wide on the Fold, roughly 6 mm, against about 7 mm for pause and 14 mm for attack. Every other button has a name plate (멈춤, 공격, 종), these two have none. The new-entry mark is a tiny yellow dot on the rim. On the phone the gaps between the three buttons are wide and their centres and sizes do not match.
- right: The same size as the pause button, the plates 연대기 and 지도 below, even gaps, and a larger mark for something new.
- source: src/v2/ui/pad.js (button table)
- pictures: screens/fold_open_play_mapbutton.png, screens/fold_open_hud_guide.png, screens/phone2_play_mapbutton.png
## screens10 · severity 3 · size small · The bag is half empty: from chapter 2 on the right page 「쓰는 것」 is a blank blue field without a word.
- where: The whole right half, under the heading.
- see: All five chapter 2 bags show a dark blue rectangle under the heading 「쓰는 것」. It looks as if something had failed to load. On the phone the left page overflows and has to be scrolled while the right half stays unused. The chronicle does the same thing differently and writes 「아직 적힌 것이 없다」 on its empty page.
- right: A short line on the empty page, for example 「지금 쓸 물건이 없다」. Better still, let the story items use both pages when there is nothing to use.
- source: src/v2/ui/screens.js (bag layout); src/v2/data/text.js bag (empty is only for a wholly empty bag)
- pictures: screens/fold_open_p2_s8_bride_sent_bag.png, screens/fold_open_p2_s1_open_bag.png, screens/phone2_p2_s3_hang_bag.png, screens/fold_open_cut_book.png
## screens11 · severity 3 · size medium · The chronicle always opens at the very first entry, so in chapter 2 the player sees chapter 1 and has to search for what is new.
- where: The whole list; also its lower and upper edge.
- see: Four different moments of chapter 2 give the same page, from 「금 간 종」 to 「로테가 친 종」, with nothing about the convent. In these saves every card has the thick gold frame of a new entry, so gold marks nothing. At the bottom and top edges letters are sliced through the middle (「로테가 친 종」, 「새긴 이름 둘」) without a fade or an arrow. The only hint that the list goes on is a thin gold line in the spine.
- right: It opens at the newest unread entry. Chapter headings divide the list. The edges fade out, and a small arrow shows there is more.
- source: src/v2/ui/screens.js, show() (S.scroll = 0 unless o.at is given) and the list drawing
- pictures: screens/fold_open_p2_s8_bride_sent_chronicle.png, screens/fold_open_p2_s6_candles_chronicle.png, screens/phone2_p2_s8_bride_sent_chronicle.png, screens/fold_open_end_book.png
## screens12 · severity 2 · size small · Several Korean labels are odd, vague or uneven from screen to screen.
- where: Pause panel rows, bag headings and texts, the prompt over the merchant and the line below the objective, the ending card.
- see: 「이어 하기」 is normally written 「이어하기」. 「쓰는 것」 is not a natural heading for usable things. 「솜씨」 does not tell that it is the special skill. 「빈칸 — 그 밤의 큰 종」 under the objective says neither what a blank is nor what to do. The prompt over people is 「말을 건다」, but over the merchant only his name, 「로크」. The ending card mixes 「달이 한 칸 기울었다」 with 「이야기는 다음 종소리로 이어집니다」. In the bag there is a visible hole before the full stop after a bracket: 「카엘」 .
- right: 「이어하기」, 「쓸 수 있는 물건」, 「기술」, 「채울 빈칸: 그 밤의 큰 종」, 「로크와 거래한다」. One sentence style per screen, and no gap between 」 and the full stop.
- source: src/v2/data/text.js (bag, guide), src/v2/ui/dialog.js ROWS, src/v2/ui/pad.js (label 솜씨), src/v2/title/pages.js
- pictures: screens/fold_open_places_pause.png, screens/fold_open_p2_s8_bride_sent_bag.png, screens/fold_open_hud_guide.png, screens/fold_open_end_card.png

# WORDS
(looked: src/v2/data 의 대사, 표, 연대기, 물건, 가게, 지도, 인물 파일을 모두 읽었습니다. src/v2/ui 와 src/v2/title, src/v2/game, src/v2/world, src/v2/play, chooser.js 는 한글 문자열을 뽑아서 읽었고, 장면 고르기의 scenes.json 과 scenes2.json 도 보았습니다. 이름과 말투는 people.js 의 말투 칸, STORY_CANON.md, PIECE2.md, GDD.md, STORY_SCRIPT.md 를 찾아 견주었는데, 문서는 필요한 대목만 읽었고 처음부터 끝까지 읽지는 않았습니다.

- 4장의 대사와 표(p2_dialogs.js, p2_tables.js)는 PIECE2.md 에서 만들어지는 파일입니다. 그래서 고칠 곳을 PIECE2.md 의 줄로 적었습니다. 그 문서에서는 「｜」가 줄바꿈입니다. 고친 뒤 tools/v2/piece2_tables.mjs 를 다시 돌려야 합니다.
- 1장 글은 tools/v2/fixtures/story_piece1.json 에 사본이 있습니다. 1장 문장을 바꾸면 이 사본도 맞춰야 할 수 있습니다.
- 연도(1797, 1697), 일곱 수녀(아그네스와 여섯), 다섯째 발크레인, 단추 이름(「공격」「점프」「구르기」「솜씨」「종」「다음 적」)과 도움말은 서로 맞았습니다.
- 이야기 없이 돌 때만 나오는 예비 대사(game/people.js), 옛 단추 화면(game/hud.js)의 「공격 버튼」, 시범판 고르는 화면은 본 게임에서 거의 보이지 않아 고칠 곳에 넣지 않았습니다.)

- w1 [SURE] src/v2/data/shop.js:19 「불난 마을에서 물건 구하기가 어디 쉽습죠.」 → 「불난 마을에서 물건 구하기가 어디 쉽습니까요.」 · 「어디 …」로 되묻는 말은 물음꼴로 끝나야 한다. 「어디 쉽습죠」는 아무도 하지 않는 말이다. 가게를 열 때마다 보이는 줄이다.
- w2 [SURE] src/v2/data/shop.js:20 「역병 도는 마을에서 물건 구하기가 어디 쉽습죠.」 → 「역병 도는 마을에서 물건 구하기가 어디 쉽습니까요.」 · 바로 윗줄과 같은 잘못(그 밤의 로크). tools/v2/fixtures/story_piece1.json 7404~7405줄에도 두 문장이 그대로 있으니 함께 바꾼다.
- w3 [SURE] docs/v2/PIECE2.md:663 「수녀원 빵이에요. 백 년 된 건 아니고요.」 → 「수도원 빵이에요. 백 년 된 건 아니고요.」 · 세라의 집은 「성 루미나 수도원」이고 여관에서도 「저희 수도원 수프」라고 한다. 이 게임에서 「수녀원」은 백 년 비어 있던 장미 수녀원뿐이라, 지금 줄은 그 집 빵을 싸 왔다는 말이 된다. (p2_dialogs.js 142줄은 이 문서에서 만들어지므로 문서를 고치고 piece2_tables.mjs 를 다시 돌린다.)
- w4 [SURE] docs/v2/PIECE2.md:510 「해마다 기름을 갈라고 적어 두지.」 → 「해마다 기름을 갈라고 적어 두리다.」 · 하드윈 1세는 카엘에게 하오체만 쓴다(같은 쪽 앞줄도 「넣겠소」). 이 줄만 반말로 끝난다. 다음 쪽의 「적겠소」와 겹치지 않는 하오체 어미다. (화면: p2_dialogs.js 26줄)
- w5 [SURE] docs/v2/PIECE2.md:507 「이번엔 무얼 벼리오?」 → 「이번엔 무얼 맡기시려오?」 · 「무얼 벼리오?」는 손님에게 「당신은 지금 무엇을 벼리느냐」고 묻는 말이 된다. 벼리는 사람은 대장장이다. 「맡긴다」는 이 장면의 일과도 맞는다. (화면: p2_dialogs.js 23줄)
- w6 [SURE] docs/v2/PIECE2.md:1153 「맡겼다 — 채찍 자루의 쇠」 → 「맡겼다 — 채찍 손잡이의 쇠」 · 같은 물건의 이름이 둘이다. 바로 앞 대사(「채찍 손잡이가 닳았습니다」)와 1장 하드윈의 대사, 연대기 본문이 모두 「손잡이」인데 알림만 「자루」다. 이 게임에서 「자루」는 초를 세는 말로도 쓴다. (화면: p2_tables.js 449줄)
- w7 [SURE] docs/v2/PIECE2.md:1099 「하드윈 1세에게 채찍 자루에 감을 쇠를 맡겼다.」 → 「하드윈 1세에게 채찍 손잡이에 감을 쇠를 맡겼다.」 · 같은 까닭. 같은 항목의 본문은 「채찍 비질리아의 손잡이가 닳았다」이다. (화면: p2_tables.js 159줄 안팎의 smith_chest)
- w8 [SURE] src/v2/data/chronicle.js:60 「갓 담근 술통이 하나 있었다」 → 「갓 담근 술이 한 통 있었다」 · 담그는 것은 술이지 술통이 아니다.
- w9 [SURE] src/v2/data/dialogs_now.js:36 「…믿을게. 저녁상은 세 벌\n차려 둘 거야.」 → 「…믿을게. 수저는 세 벌\n놔둘 거야.」 · 상은 「벌」로 세지 않는다. 4장에서 마르타가 「오늘은 수저가 네 벌이야」라고 하므로 1장도 수저여야 세 벌에서 네 벌로 이어진다.
- w10 [SURE] src/v2/data/dialogs_dungeon.js:176 「저녁상은 세 벌이야. 사냥꾼 양반도 와!」 → 「수저는 세 벌이야. 사냥꾼 양반도 와!」 · 위와 같은 약속을 되받는 줄이다. 둘을 함께 바꾼다.
- w11 [SURE] src/v2/data/items.js:53 「석관 방 종으로 건너 여왕에게」 → 「석관의 방 종으로 건너 여왕에게」 · 화면에 뜨는 구역 이름과 카엘의 대사(bell.sealed)는 모두 「석관의 방」이다. 목표 줄만 다르게 부른다.
- w12 [SURE] src/v2/title/pages.js:117 「서막 ~ 3장」 → 「서막~3장」 · 물결표는 앞뒤를 붙여 쓴다. 「장면 고르기」 위쪽 단추에 늘 보인다.
- w13 [taste] src/v2/world/convent.js:158 「쇠문 앞」 → 「거울 방 앞」 · 목표 줄은 「거울 방 문 앞으로 간다」, 문의 이름표는 「거울 방」인데 구역 이름만 「쇠문 앞」이다. 「쇠문」은 다른 어디에도 나오지 않아 같은 문인지 알 수 없다. PIECE2.md 884줄(p2_tables.js 442줄)의 rest 도 함께 바꾼다.
- w14 [taste] docs/v2/PIECE2.md:542 「집은 둘러보셔도 좋습니다.｜안쪽 문만 밤이라 잠갔습니다.」 → 「집은 둘러보셔도 좋습니다.｜복도 문만 밤이라 잠갔습니다.」 · 「안쪽 문」이 서로 다른 두 문의 이름이다. 아그네스가 잠갔다는 것은 복도의 나무 문이고, 세라가 말하는 것(590·651줄)은 예배당에서 가시가 감은 문이다. 복도 문의 이름표 「안쪽 문」(PIECE2.md 936줄, world/convent.js 111줄)도 「복도 문」으로 함께 바꾼다.
- w15 [taste] src/v2/data/dialogs_dungeon.js:137 「그 늙은 신부를 조심해.」 → 「그 늙은 사제를 조심해.」 · 알베르토를 두고 하는 말이다. 그런데 4장의 보스가 「백작의 첫 신부」이고 제 나이로 돌아간 이름표가 「시든 신부」라, 4장까지 한 사람은 엘제베트를 조심하라는 말로 읽는다. 알베르토의 소개는 이미 「에슈빌 성당의 사제」다. 2D판과 GDD의 줄은 「신부」이므로 일부러 둔 것인지 먼저 본다.
- w16 [taste] docs/v2/PIECE2.md:590 「안쪽 문이 가시에 물렸어요.」 → 「안쪽 문이 가시에 감겼어요.」 · 「가시에 물리다」는 쓰지 않는 말이고 짐승에게 물린 것처럼 들린다. 화면에는 가시가 문을 감고 있다. (화면: p2_dialogs.js 78줄)
- w17 [taste] docs/v2/PIECE2.md:535 「주막에서 만났지요.」 → 「주막에서 뵈었지요.」 · 아그네스는 손님에게 합쇼체로 깍듯하다. 처음 말을 거는 줄에서 「만났지요」는 한 층 낮게 들린다. (화면: p2_dialogs.js 54줄)
- w18 [taste] docs/v2/PIECE2.md:541 「에드문트 씨께도 그 말을 받아 두었습니다.」 → 「에드문트 씨께도 그 다짐을 받아 두었습니다.」 · 바로 앞 카엘의 말이 「돌아오십시오」라 「그 말을 받았다」가 부탁을 들었다는 뜻으로 읽힌다. 아그네스가 주막에서 받아 낸 것은 돌아오겠다는 다짐이다. (화면: p2_dialogs.js 60줄)
- w19 [taste] docs/v2/PIECE2.md:488 「등불 든 사람 하나만 보내 주는 길이에요.」 → 「등불 든 사람 하나만 들여보내 주는 길이에요.」 · 「보내 주는 길」은 번역한 말처럼 들리고, 어디로 보낸다는 것인지 알 수 없다. (화면: p2_dialogs.js 14줄)
- w20 [taste] src/v2/data/dialogs_now.js:208 「고조할아버지. 다녀가겠습니다.」 → 「고조할아버지. 다녀오겠습니다.」 · 「다녀가다」는 들렀다 간다는 말이라 무덤 앞에서 하는 인사로 어색하다. 길을 떠나는 사람의 인사는 「다녀오겠습니다」이고, 뒤에 에드문트에게 하는 「돌아오십시오」와도 이어진다. STORY_SCRIPT.md 421줄에도 같은 줄이 있다.
- w21 [taste] src/v2/data/dialogs_now.js:102 「저 아이를 부탁하네.」 → 「그 아이를 부탁하네.」 · 앞쪽에서 「아이는 벌써 종탑으로 올라갔네」라고 했으니 눈앞에 없는 아이다. 「저」가 아니라 「그」가 맞다.
- w22 [taste] src/v2/game/index.js:230 「등불대 곁에서는 거저 켠다」 → 「등불대 곁에서는 그냥 켤 수 있다」 · 싸우는 동안 잠깐 뜨는 알림인데 「거저」는 값을 치르지 않고 물건을 얻는다는 말이라 금방 읽히지 않는다.
- w23 [taste] src/v2/play/difficulty.js:11 「예고를 보고 막거나 구르면」 → 「적의 몸짓을 보고 막거나 구르면」 · 「예고」는 만드는 사람의 말이다. 난이도를 고르는 때에는 게임에서 무엇을 가리키는지 알 수 없다.
