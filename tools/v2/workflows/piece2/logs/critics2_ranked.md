# The second round of critics, ranked (2026-12-24 04:04 UTC). Pictures in /tmp/claude-0/v3d/eyes. App 3 (514155) and what was changed until 03:50 UTC.

1. [fights, small] Bosses (queen, bride) take every blow without moving a limb: only a white flash and a number
   pictures: fights/queen.jpg, fights/queen_05.jpg
   cure: src/v2/play/motion.js driveActor (line 443): for def.boss, a short jerk (about 0.2 s) added on spine, neck and head away from the hero, driven by the existing hit age/flash (a.hitAge, set in game/index.js hit()). Skip it while she kneels, is tied or dies. Picture only: stun 0, weight and balance stay. Touches the queen's and the bride's attack clips (the jerk is added on top), so look at one wind-up of each.
   why here: This is the owner's own complaint, that the enemy does not seem to take the blow, and it is left in the two most important fights. KINDS has stun 0 and poise for both, so no hurt clip ever plays. In all 16 frames of the queen sheet the body stays the same.
2. [guide, small] Violet warnings cannot be blocked and nobody says so; the queen's scream even draws a red floor circle
   pictures: src/v2/game/index.js:864
   cure: game/index.js _warn line 864: WARN_COL -> col. Add a one-time lesson at the first warning with guard 'break' (storyhost.js firstUse + TEXT.first in data/text.js), and one sentence on the moves page (screens.moves.kael): violet cannot be guarded, roll or step out. Check the longest line still fits its card.
   why here: The game teaches 'hold roll to guard' and then punishes it without a reason. Red against violet already exists as a rule but only in a comment. One colour word and two sentences.
3. [people2, small] Inn and past table talks: bodies cut off at the table edge, no legs or seat, as if sunk into the floor
   pictures: scenes2/fold_open/inn_night_1_05.jpg, scenes2/fold_open/table_past_03.jpg
   cure: game/films2.js: INN_TWO (line 48; used at line 133 and in p2.inn.night1) and `two` in p2.table_past (line 210): lower the eye and move it to the side so that the bench and knees show, or come in close enough that the table edge is the bottom of the picture. If that is not enough, tint the table top lighter than the floor. Only these pages change; check that no candle or bowl gets into the lens.
   why here: Exactly the kind of fault the owner named (a man without a chair), in long quiet talks where one has time to look.
4. [places, small] Lantern posts of Eshville end in a slanted iron spike above the kerb; one stands right in front of Edmund's head
   pictures: places/eshville_past_street_0.png, scenes1/fold_open/table_02.jpg
   cure: world/eshville.js LAMP() line 17: give the past 'lanternpost' the sink and foot that world/graveyard.js uses for the same post. The same post stands in rosehill (x 146, z 500). For table_02 move that one post about 60 aside, or let the shot choose the other side. Solids stay where they are except the moved post.
   why here: One helper mends every street picture of that night. Merged from places 3 and people1 3.
5. [guide, small] Moon and lantern: what fills the moon, what the lantern costs, and the wrong lesson that it needs a stand
   pictures: src/v2/data/text.js:44
   cure: data/text.js only: ult.need says how the moon fills (blows, parries, jars); prompts.call and first.call say that the lantern works anywhere for one part of the moon and is free beside a stand. Then check line lengths on the button card.
   why here: A button nobody explained was the owner's complaint. Here the explanation exists but is false, and the moon empties without a reason. Merged from guide 3 and 5.
6. [guide, small] Bride's fight: tie, kneel and the last light are never explained at the moment they are needed
   pictures: src/v2/data/events.js:465, src/v2/game/index.js:1291
   cure: data: add a prompt step to ev4_bride_kneel (the queen has ['prompt','knell']) and to ev4_bride_bind; make objectives.sera_last say that the light must stand on the bride. Show the whip tie as hud.callout at event 'tie' in game/index.js event() instead of a toast that runs once. Possibly tieT 0.6 -> 1.2 in play/enemies.js, which touches the balance checks.
   why here: If the kneel is missed for 12 s she heals 15 percent, so an uninformed player loops at the end of the chapter. Merged from guide 4, 6 and 7.
7. [fights, small] Grave keeper: blows from the front do almost nothing and no word says why
   pictures: fights/elite_12.jpg, fights/bats.jpg
   cure: game/index.js hit(): when the blow is `blocked`, a short callout as the `ward` branch does ('앞은 단단하다'), at most every 2 s, and once a hint to go round behind him. Text and HUD only; armorFront 0.15 stays.
   why here: A grey 2 and a full bar at the first strong foe is the same feeling as 'the enemy is not hit at all'.
8. [places, medium] Sleeping Elise is a doll on a stiff red cone: no lap, no knees, no chair to be seen
   pictures: scenes1/fold_open/asleep_01.jpg, places/inn_now_table_0.png
   cure: char3d/held.js blanket()/drape(): end the sheet at the shins and let it lie on the thighs (smaller sheet, more settling steps), or lay it only over the shoulders. Touches everyone who gets a blanket in game/people.js, so look at each sleeper.
   why here: Three scenes show it, two of them in close view, and it is again a body without a seat. Merged from places 2 and people1 4.
9. [places, small] Two still nuns cut in two by their bench, a loose piece of skirt below, no feet
   pictures: places/convent_now_stilled_1.png
   cure: world/convent.js, the stilled rows [8230,1044,'cup'] and [8420,1044,'sit']: seat them on the far side of the table, where the board hides the lap, or move z by the bench's half depth. Check the talk marks and the way past the table.
   why here: Two numbers, and the fault is of the kind the owner sees first.
10. [fights, small] Kael stands idle at the door while Sera fights beside him
   pictures: fights/chapel_sera_08.jpg
   cure: game/duo.js swapped() (line 83): use idle_combat instead of look_around/idle while the chapel fight runs, whip in hand; in hold() turn him to the nearest foe. Back to look_around when the room is clear. No rule changes.
   why here: He has his arms hanging one step from two foes that his friend is fighting. It looks like a forgotten figure, and one clip name mends most of it.
11. [people2, small] A row of grey stone spikes comes through the green altar cloth
   pictures: scenes2/fold_open/case_past_01.jpg
   cure: env/props9.js altarcloth line 94: the cloth lies only 1.6 +/- 1.3 before the stone. Raise the offset to about 4 (and the white top strip with it), or draw the stone front behind it flat. Touches every altar with a cloth.
   why here: Close view, middle of the picture, one number.
12. [places, small] Chandeliers of that night in the ossuary are crumpled shards with flames floating above them
   pictures: places/ossuary_past_posts_0.png
   cure: world/ossuary.js line 76: `code: !past` -> `code: true`, so the built chandelier with candles hangs in both nights. Check that its lit form sets the flames on the candles.
   why here: One word, and tonight's chandelier already shows how good it looks.
13. [places, small] Kael turns into a filled blue ghost although only a thin bell post is before him
   pictures: places/ossuary_now_riddle_1.png
   cure: game/index.js _hidden() (line 1482-1496): ask for hid >= 3, or leave thin posts out of the test. Look afterwards at the gate and the tall graves, for which the silhouette was made.
   why here: The hero changes colour in play for no visible reason.
14. [people2, small] Bowl of soup cut open by the camera in the table talk
   pictures: scenes2/fold_open/table_past_04.jpg
   cure: game/films2.js p2.table_past (line 210): move `her` and `he` past the bowl or up by about 10, as was done for the candle in p2.inn.night1. Do it together with rank 3.
   why here: The same mistake was already cured once next door.
15. [fights, small] Damage number stands on the wrong body, and a boss carries a second small bar over the head
   pictures: fights/queen_low_14.jpg, fights/bride_low_14.jpg
   cure: game/hud.js: in the enemy bar loop skip e.def.boss (she has the big bar). In the numbers loop (line 74) reduce the side offset and start it beside the struck body when another foe stands under the number. HUD only.
   why here: The blow lands on the nun and 17 stands on the queen's crown, so one believes the queen was hit. The bar part is one line.
16. [guide, small] Nobody says that the candles are life and that jars heal
   pictures: src/v2/data/text.js
   cure: Two one-time lessons through storyhost.js firstUse + TEXT.first: at the first wound (each candle is a part of your life) and at the first pickup (red heals, blue fills the moon). Same line on the moves page.
   why here: The most basic sign of the HUD is unexplained, though most people guess it. That is why it is not higher.
17. [places, small] A small loose staircase beside Kael in the bell tower that leads nowhere
   pictures: places/belltower_now_stairs_0.png
   cure: world/belltower.js line 62: delete the 'stairs' prop (x 250, z 176) or put barrels there. Its solid goes with it, so run the walk check of the tower.
   why here: One line; it invites a player to climb it.
18. [guide, small] Side gate during the fight says only 'does not open now'
   pictures: src/v2/game/index.js:347
   cure: game/index.js _lockedMsg (line 351): for locked 'story:sidegate' while foes are left, say '이곳의 적을 모두 쓰러뜨리면 길이 열립니다.' instead. One condition.
   why here: The right sentence exists in the same line but never appears in the story. A player may turn back.
19. [places, small] Shutters of the convent are unequal: one leaf banded with a pixel cross, the other blank, square boards over an arch
   pictures: places/convent_past_mirrors_1.png, fights/ward_14.jpg
   cure: env/props8.js ironLeaf()/ironleaves(): draw the bands on the side that faces the room for both leaves, and leave out the blue cross or paint it finer. Touches every window of the convent, both nights.
   why here: It repeats in nearly every warm room of chapter 2, so one repair pays many times.
20. [people1, medium] 'Sit down, the soup gets cold' and both men stay standing before an empty chair
   pictures: scenes1/fold_open/table_02.jpg
   cure: data/events.js ev_table: after the line, put Edmund on the chair with a seat clip from char3d/seats.js (already used at the inn and in the convent) and let the hero stay standing by choice. Mind the chair's solid and the marks of the following talk.
   why here: The picture contradicts the words. More work, but the owner would name this one.
21. [people1, medium] A line is spoken to someone who is not in the picture: 'I will protect you' to the priest, 'someone is in the mirror' with no mirror
   pictures: scenes1/fold_open/church_05.jpg, scenes2/fold_open/corridor_east_01.jpg
   cure: game/stagecam.js: let a dialogue line name its addressee or a thing to look at (`to`), and set it on the few lines concerned (church_05, ending_06/07, asleep_02, corridor_east_01, maid_refused_01). Lines without it stay as they are. Note: stagecam.js is being changed in the tree right now by somebody else.
   why here: The promise to Elise is the heart of the story and she is not there. Merged from people1 1 and people2 3.
22. [people1, medium] Bell tower: Elise does not hold the rope she speaks of, the rope is a flat plank, two bats stand folded in the air
   pictures: scenes1/fold_open/tower_01.jpg
   cure: world/belltower.js lines 74, 89, 109: put her mark one step nearer so that her hand meets the rope, make the rope a round tube, and move the two bats up to a beam or leave them out until the fight.
   why here: First meeting with the bell, and three faults in one picture. The bats and the mark are the cheap part.
23. [people1, medium] Kael holds the coiled whip upright like a hoop or a magnifying glass, in most talks
   pictures: scenes1/fold_open/rook_01.jpg
   cure: In talks (not in fights) hang the coil at the belt or turn the grip so that the loop falls along the thigh: the resting pose of the whip coil in game/rope.js and the hand pose in char3d/hands.js. The exact line was not looked up. Touches every talk picture.
   why here: Seen more often than any other fault here, but the cure needs care because all talks share it.
24. [people2, medium] Roses are flat paper wheels with a square hub, also the pink rose in the case
   pictures: scenes2/fold_open/case_past_01.jpg
   cure: env/props8.js rose(): two or three nested, turned rings of petals and no square centre, first only for the rose of glasscase, then for the rest if the triangle budget allows. Touches convent and hill.
   why here: The chapter is named after the rose and this one is shown close. The others are small on the screen.

## dropped by the sixth

- places 2 and people1 4 are the same thing (blanket): merged as rank 8
- places 3 and people1 3 are the same post: merged as rank 4
- guide 3 + 5, and guide 4 + 6 + 7: merged as ranks 5 and 6
- fights 9 (small bar over a boss; bride before her own portrait): the bar is merged into rank 15; the portrait part does not disturb enough, because the target ring and the red dress separate her
- people1 1 + people2 3: merged as rank 21
- guide 8 (chapter 2 growth: resoBase 3 + 0.4 per bell gives 3.8, floored to 3 cells): true in the source, but below the cut; changing it alters how long the great blow takes to fill, so it needs a balance decision
- guide 9 (Lotte's bread, bag text): true, but a text detail with little gain
- fights 5 (ghosts nearly invisible in the wailing hall): partly there in arena_10, but the hall is meant to do this and a locked ghost is raised to 0.58; the red drops after a parry are listed under missed
- fights 6 (well hides the fight): there in square_02, but the hero and the locked foe stay readable; only a foe behind the roof is lost for a moment
- fights 7 (struck skeleton on one leg, sword like a flute): one frame of a hurt clip that is seen for a fraction of a second; does not disturb in motion
- fights 8 (bats inside Kael's chest): real in ward_14, but only for the instant of a hit under a bright flash
- fights 10 (Sera's staff does not meet the enemy): in chapel_sera_08 the staff is low and the burst is on the nun, but the light is her blow; reads as magic, low gain
- people1 5 (the chisel is 'here' and the palm is empty): real, medium work for one line; below the cut
- people1 7 (feather announced, none seen): real, below the cut
- people1 9 (white line into the queen's crown, grey nut plates): real, but I did not find its source; below the cut
- people1 10 (bell praised but not visible): real; the ring at the top edge is the whip hook on the post, not a sound ring; below the cut
- people2 6 (two bats overlap behind Sera's head): may come from how the picture tool raised the scene; the order of events in play was not checked
- people2 7 (Kael leans back with stiff arms at the anchor): real, medium work for one short film; below the cut
- people2 8 (chest with tally marks, knees and whip loop in the way): the close view of the chest is intended, a small blemish
- people2 9 (cut-off boots at the top edge in bride_sent): real and small, a camera change in films2.js p2.bride_sent.1, but it is one page
- people2 10 (hand loosely over the lantern handle, bell and sticks hanging in the air): real, small on the screen; below the cut
- places 8 (sheaves like yellow boots): real, but a side matter in one court
- places 9 (moon with a bitten side, flat brown horizon): real, medium work in the sky crop of rosehill; just below the cut
- places 10 (plain partition slab at the right): a plain wall; does not disturb

## missed by the five

- arena_10: after a successful parry (the word 튕겨냄 is up) red blood splashes at Kael's feet, so a success looks like a wound
- bats.jpg: during a long exchange with the grave keeper the parry lesson card stays up for the whole sheet (16 frames) while the player is being hit for 27
- hill_past_03: the earth and grass texture in the close foreground is very blurred, and small diamond flowers float above it
- asleep_01, queen_05, hang_01: skull altars and gargoyles of the ossuary show torn, spiky triangles in close talk shots
- asleep_01: the white ground rings of the bell posts stay lit in the quiet talk
- inn_night_1_05: the innkeeper stands so close behind Sera that he seems to grow out of her; the loaf in front is as large as a head
- church_05: the priest's face is nearly washed out by light
- inn_now_table_0: a white sliver lies on the right red cushion, probably Sera's cloth coming through the table
- bride_sent_02: the bride has her young body while the portrait and the line are those of the withered one; probably the picture tool, to be checked in real play
- The working tree now has a change in src/v2/game/stagecam.js that I did not make (all my work was read only)
