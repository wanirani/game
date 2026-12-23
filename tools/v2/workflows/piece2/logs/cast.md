# CAST log (piece 2, round 3)
09:33 UTC start, box to 11:33. Briefs, round3_edits, cast_a.md, verify2 read.
09:34 FOR CONVENT-B (your 4): people.js knows a leading '!' now: `when: '!anchor_rung'` = here until the flag is set (read once in build). story_check knows it too. A flag used in `when` must have world: true in the story's FLAGS and stand in AREA_FLAGS of that area, or the area never learns it: check anchor_rung (data/ is the main session's / MAGIC's).
09:34 minute 20 word: the nun STANDS in the game (READY since round 2). I now make her clothes new (habit to the ankle, cloth veil, folded hands): same file name, same height, nothing to edit for you.
09:40 CAST 0 first look: tools/v2/cast2_habit.py makes habits for nun, nun_young, agnes (robe to the ankle, scapular, veil with woven border, dark stockings; picture packed anew, faces 1.6 times sharper; fewer triangles than before). Built into assets/v2/char3d. Walk not looked at yet.
09:46 CAST 0, 0b, 7, CONVENT-B 6: habits (src/v2/char3d/gown.js: four joints in the model move the robe before and behind with the legs, null for all other bodies), own ways to stand / walk / hold a lantern / speak for nun, nun_young, agnes (clips2.js), lantern in the left hand for pose 'lantern' (cast.js CARRIES.lamp, w_hand_lantern.glb 11 KB). castenemy_check OK, body3d_check people ALL AIMS MET (54 rows). Looked at in the game (rosehill_past): they read as nuns.
09:46 FOR CONVENT-B: pose 'lantern' gives agnes and any nun a lantern in the left hand; pose 'pack' = Agnes bends over a chest.
09:50 CAST 1: a second woman, nun_old.glb (288 KB): same figure, broader jaw, heavier nose, age lines, grey brows; sister_watch, _ward, _table, _kitchen are her (standins.js personBody, rows stay 'nun'); clean dark band over every brow. CAST 0c: the maid is never drawn darker than a cold moonlit floor and her mirror always holds a little light (cast.js floor / keep); looked at in the chapel: reads at once. CAST 2: no finger bones in any bought body, hands stay loose fists: they now lie on something.
09:51 src/v2/world/eshville.js: ONE actor row added (agnes on the bench of the hunters' table, eshville_past, not once p2_open; not solid, no prompt: people.js offers nothing for talk: null). seedrun 180 of 180 equal, castenemy_check OK, body3d_check people 60 rows ALL AIMS MET.
09:56 CAST step 2: Agnes sits on the bench of the hunters' table (chapter 1, both pieces): straight, hands by her bowl, looks to the two men; the chair before her stays empty. stage_check table + knot on fold_open and phone2: 22 of 22 a third or taller, 0 covered; her one line has her own picture (0.85). gown.js: on a seat the back half hangs behind it, kneeling covers the shoe, the robe is as wide as the feet.
09:59 CAST 5: eight busts cut out and fitted (assets/v2/portraits/: agnes, agnes__warm, elsebeth, elsebeth_old, camilla, sera__brave, nun, nun_young; 56 to 146 KB, 710 KB together; tool tools/v2/portraits_p2.py). Nobody shows them until the people table names them: exact edits for data in my report.
10:01 CAST 7: TALK rows in stagecam.js (agnes, nun, sister_ward, nun_young, camilla); own talk1/talk2 of the three women, lantern_talk (she speaks and listens with the lantern in her hand: people.js), Elsebeth's hand to her cheek once in every 9.6 s of floating (so in every talk). PORTRAITS map. castenemy_check OK, body3d people 60 rows ALL AIMS MET, seedrun equal.
10:02 CAST 3: Camilla stands with her feet under her (body3d still ALL AIMS MET).
10:05 CAST 7 look: tools/v2/cast2_talks.mjs (new, mine: a copy of stage_check with chapter 2's talks; stage_check.mjs itself was edited 10:03-10:06 by mistake and is back byte for byte). fold_open, 15 pages: watch, gate, court, ward, young 0.42-0.49 of the picture, 0 covered. Not good: supper p1 Agnes 0.24; supper p4 the youngest cut by the right edge (the count does not see it); cart and cat: speaker 'sister' has no body of that name, so no talk picture.
10:09 CAST 8: texture memory after 20 s, fold_open: convent_now 104.2 MB (bodies 26.2; limit 110), convent_past 98.1, rosehill_past 82.4, eshville_past (piece 2) 91.8. Maid stays at 1024-cap as is. Camilla has no place in the world yet: her window film is STAGE's (stage.txt 2).
10:19 CAST proof: castenemy_check OK, body3d_check 100 rows ALL AIMS MET, seedrun 180/180, table 7 of 7 a third or taller / 0 covered. Agnes's seat no longer names a flag: her row says withActor 'edmund' (people.js, new) so chapter 1's flag lists stay letter for letter. story_check red until two one-line edits outside my files (tested in a scratch tree: both pieces 0 errors): story_check.mjs line 96, p2_tables.js anchor_rung. world_validate: 10 errors all 'unknown material: block' in convent_past = CONVENT-B at work.
10:24 CAST documents (CAST_R1_PEOPLE 11 + 11-1, CAST_R1_ENEMIES 11, ANIM_LIBRARY 12) and owner sheet /tmp/claude-0/v3d/p2/cast/owner_people.png renewed (9 cards; Camilla's game picture was set up by the tool, she has no place in the world yet).
10:25 CAST left_ch1 (people in strong light): LOOKED, LEFT: round 2 measured two caps, neither helped; cause is cream cloth and the bright floor, a repaint would change chapter 1's pictures.
10:53 CAST: Agnes at CONVENT-B's chest (pose pack): stood bent double while she spoke and in the hall; people.js: packs only at her own place, stands up to speak, changes unseen when the story moves her. court 0.50, table of chapter 1 unchanged.

## REPORT
LANE CAST, round 3. 09:33 to 10:54 UTC (box: 11:33).

DONE
0 Habits to the ankle, veil, folded hands (cast2_habit.py, gown.js). 0b Lantern in the hand (pose `lantern`, also while speaking). 0c Mirror maid visible in the dark chapel.
1 nun_old, own tints and stances. 2 Agnes sits at Edmund's table whenever Edmund is there, gone once chapter 2 opens. 3 Camilla's feet under her. 5 Eight portraits. 6 The watch sister lifts her lantern. 7 TALK rows and gestures (Agnes straightens things, the youngest holds the knot, Elsebeth touches her cheek every 9.6 s). `when: '!flag'`; new actor key `withActor: id`. Agnes packs at the chest CONVENT-B gave her (10:47); she straightens up to speak and packs nowhere else.
8 Memory. Documents, ship_add.txt, owner sheet /tmp/claude-0/v3d/p2/cast/owner_people.png.
NOT
Fingers: the skeleton has none, hands stay fists. Sera's staff: left to SERA-KIT. Chapter 1 people in strong light: LOOKED, LEFT (cream cloth and a bright floor; a repaint would change chapter 1).

NUMBERS
- castenemy_check OK; body3d_check all aims met (100 rows); seedrun 180 of 180 equal; world_validate ALL OK at 10:28.
- Chapter 1 table (fold, last run 10:52): 6 of 6 speakers a third or taller, 0 covered.
- Chapter 2 talks: watch, gate, court, ward, young 0.41 to 0.50 of the picture, 0 covered (phone: gate not run, court measured before her last change). `case` was not reached by my tool.
- Texture memory after 20 s: convent_now 104.2 MB (limit 110), convent_past 98.1, rosehill_past 82.4, eshville_past 91.8. Not measured with nun_young or Camilla added tonight.
- Garbage: in Node a robed woman costs the same as Marta (32 B standing, 48 B walking a step). My own game_check alloc ran into my time limit: no result. MAGIC's run at 10:36 on the shared tree was OK, but it covers only chapter 1's yard.
- Triangles / KB: nun 8,008 / 302, nun_old 8,008 / 288, nun_young 7,826 / 303, agnes 12,470 / 443.

story_check IS RED IN BOTH PIECES until the patch below is applied (1 error each: Agnes's silent row, first added by me; anchor_rung).

EXACT EDITS: tools/v2/workflows/piece2/logs/cast_edits.patch (`patch -p1`, dry run clean 10:53). Tested in a scratch copy: story_check 0 errors in both pieces, piece 1's Agnes still without portrait.
- PIECE2.md line 1025: anchor_rung "world": true. p2_tables.js is generated, never edit it by hand.
- piece2_tables.mjs: portraits, and mood `old` for Elsebeth. data/index.js: Agnes's and Sera's portraits (moods `warm`, `brave`). No page uses these moods yet.
- story_check.mjs: rows with `talk: null` are not a talk key.
- stagecam.js: speaker `sister` = the sister being talked to. Without it the cart and cat sisters have no talk picture (with it: 0.81).

I LOOKED AT: every changed body from the sides and beside the hero; nun, Agnes and the youngest walking; 15 talk pages on the fold; the table; Camilla in the mirror room. Phone talks: numbers only.

STILL NOT GOOD
- STAGE: supper page 1, Agnes only 0.24 on the fold; page 4, the youngest is cut by the right edge. The check says "0 outside" because it tests only the middle of the head: look at the pictures.
- STAGE: Camilla has no place in the world yet, camilla_window must put her there. Her picture on the owner sheet was set up by my tool.
- Hem spreads wide in a full stride; a shoe sole shows when kneeling; the youngest's brow band is a little ragged.

DEPARTURES
- 10:03 to 10:06 I edited tools/v2/stage_check.mjs, which is not mine. Restored byte for byte; my version is tools/v2/cast2_talks.mjs (--piece 2, --devices).
- tools/v2/story_check.mjs, also not mine, carries my earlier edit that strips the `!` of `when`; please confirm or move it.

NEXT LANES: a new silent person needs `talk: null`; a picture that follows somebody uses `withActor`, not a flag, so chapter 1's flag lists stay frozen.

소유자께:
수녀들이 이제 발끝까지 오는 수녀복과 베일을 입고, 두 손을 모으거나 등불을 들고 서 있습니다.
아그네스 수녀는 1장의 주막 식탁에 앉아 있고, 2장의 인물들은 대화할 때 저마다 다른 손짓을 합니다.
손가락이 따로 움직이지 않아 손이 늘 주먹처럼 보이는 점과, 저녁 식탁 대화의 두 장면에서 인물이 작거나 화면 끝에 잘리는 점은 아직 남아 있습니다.
