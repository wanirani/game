# READ-BUILD: can `docs/v2/PIECE2.md` be built? (2026-12-23)

Read against the live tree. Run: `piece2_sheet_check.mjs` = PASS (226 new ids, 0 collisions). Not run: `story_check.mjs`. No browser: every light, speed and balance number is quoted from the lanes' reports or notes, and sizes marked "reckoned" are my arithmetic. I did not open GDD, STORY_CANON or STORY_SCRIPT.
Paths are relative to `/home/user/game`. S = PIECE2.md, O = PIECE2_OWNER.md.

## Findings, gravest first

### A. The chapter would stop or lose a save

1. **S 8.1 rows 24, 34, 48, 49, 53, 60, 63, 64; S 10.2; S 10.3 - the rules' events cannot be matched as written.**
   Wrong: `game/index.js` 935 hands every rule event to the story as an array, `emit('play.' + name, [a, b, c, d])`. `match: { group: 'court' }` compares `data.group`, which is undefined. No hedge, candle, stopped figure or mirror beat would ever start.
   Player: he lights seven candles and nothing happens.
   Change, S 10.3: "The new rule events carry ONE object as first argument: `emit('light', { id, kind, group })`, `lightCount { group, n }`, `lightClear { group }`, `blown { id }`, `stilled { id }`, `stilledHit { id }`, `stilledClear { group }`, `bossClamp { id }`, `bossBind { id }`, `bossUnbind { id }`, `noBell {}`. The scene passes a first argument that is a plain event object through as the data of `play.<name>`; the old events keep their array." Owner of that line in `index.js`: ENGINE. `lightCount` is raised once per candle, never once per call: one light can catch two candles and jump over n = 4.

2. **S 8.1 rows 63, 64 - kneel and knell listen to the wrong events.**
   Wrong: `play.kneel` is raised for `down` AND `rise`, and its data is the array with the enemy. Chapter 1 uses `boss.phase { boss, phase: 'kneel' | 'sent' }`.
   Change: row 63 `boss.phase { boss: 'elsebeth', phase: 'kneel' }`, row 64 `boss.phase { boss: 'elsebeth', phase: 'sent' }`.

3. **S 10.4 "Save" - a save cut inside a decisive scene locks the chapter.**
   Wrong: after a load `_raiseCleared()` raises again only `group.clear` and `boss.phase sent`. If the app is closed while the scene after the seventh candle, the last stopped figure, the fourth mirror or the hedge is running, the group is complete in `nights.lit / .freed / ch.boss.lit`, the flag is not set, and nothing raises the event again. The door never opens.
   Change, add to 10.4: "After a load `_raiseCleared` also raises `play.lightClear { group, again: true }` for every group whose members are all lit, and `play.stilledClear { group, again: true }` for every group all freed, when the group's flag is not set. A finished sequence ignores it." Proof in `chapter4_states`: hide the app in the middle of rows 24, 49, 53, 60 and 64, load, reach the next objective.

4. **S 11.3 and S 10.4 "public piece-1 fix releases keep 1" - this can erase the owner's save.**
   Wrong: a save whose area the app does not know becomes a new game (`index.js` 588-590), and the next autosave writes over that place. An app that has the areas but runs piece 1 opens the area without its story. After build 1 he owns saves in `rosehill_*` and `convent_*`; a save code can also carry one into another app.
   Change: "From owner build 1 on, every app with this application id is piece 2. And whatever the piece: a valid save in an unknown area, or with `ev4_open` done while the piece is 1, is never overwritten. The game returns to the title with 「이 기록은 더 새로운 판에서 만든 것입니다. 앱을 새 판으로 올려 주세요.」" Owner: ENGINE, round 2. Proof: a `convent_now` save opened with `?piece=1` leaves the stored text unchanged.

5. **S 4 "the dynamic layer shows it at once" - nobody owns seven of the changing things (twelve flags).**
   Wrong: S 10.4's lights layer lists flames, mirror glow, hedges and stopped figures. Without an owner, look or box: the convent gate (`gate_held`, `sera_convent`), chapel shutters (`shutter_n`, `shutter_s`), glass case (`lantern_left`, `lantern_found`), chapel inner door (`candles_lit`), mirror-room shutters (`prop_stone`, `prop_wood`), her withering thorns (`elsebeth_sent`), anchor (`anchor_past`, `anchor_now`). Today only exit boxes (`_setLock`), people's boxes and breakables can change without a rebuild, and an exit's lock changes the box, not the picture.
   Player: he closes a shutter and it still stands open; he walks into a door that reads as open.
   Change: new contract S 10.1 b "changing parts":
   `changing: [{ id, mesh, x, z, y, rot, w, h, d, flag, from, to, move: 'swing' | 'slide' | 'shrink' | 'none', secs, sound, solid: { from, to } }]`. World lists them and leaves them out of the static mesh; `src/v2/game/parts.js` (ENGINE) draws them as dynamic meshes, plays the movement when the flag turns, and switches the box in `W.boxes` by `b.part = id`, as `b.gate` does. After a load they stand in `to`.
   Fallback per item: drop `quiet` and rebuild under the camera cut of that beat (gate: shot `agnes_gate`; case: `glass_case`). Never for the shutters, the hedge or the inner door: a rebuild makes a new Sim in the middle of a fight or of Sera's stretch.

6. **S 10.4 "Endings" - the card of `r2` is lost on a reload, and always shows chapter 1's words.**
   Wrong: `restore()` raises a card only when `!(o.ch && o.ch.card)`, and `ch.card` is true for ever after chapter 1; it also takes the first finished `end` in table order. `api.end` and `_ending` read `TEXT.chapters.end` and `TEXT.ending` only.
   Change: "`ch.cards = { r1: true, r2: true }`, dismissed per id. `restore()` looks for the LAST finished `end` whose id is not in `ch.cards`; a save with `ch.card: true` and no `ch.cards` reads as `{ r1: true }`; `why: 'end'` alone counts for `r1` only. Card, strip and book read `TEXT.endings[id]`."

7. **S 8.1 rows 1, 6, 8, 46, 67, 69 - scenes staged at a bell, started by a mere `area.enter`.**
   Wrong: he can arrive elsewhere. Since the title he can save anywhere after the ending; he can walk in from the graveyard or load at the inn; in the convent he may cross at `bell_mirrors` and get the chapel's scene in the corridor, or at any bell after `anchor_past` and get the anchor's scene without having rung it.
   Change: start these on `section.enter`, which fires after every load, crossing and rebuild: rows 1, 6, 8 `{ id: 'church' }` with `era:`; row 46 `{ id: 'chapel' }`; rows 67, 69 `{ id: 'boss' }`. Row 69 also needs a new flag `anchor_rung`, set by row 68 before its crossing; otherwise he can cross at the chapel, walk back and get tonight's ringing without that night's. Each begins `moveHero` to the mark behind the fade. Row 1 also needs a goal until he gets there (finding 9).

8. **S 8.1 rows 32 and 69 - two sequences the runner cannot run as written.**
   Row 32 has two `on` events; the runner takes one. Change: row 32a `trigger grille.near`, row 32b `interact door.grille` (not once, one line). Row 69 has "save; gotoArea": the sequence ends at the area change and a save must be its last step. Change: `gotoArea` last in row 69, the save as the last step of row 70.

### B. Contracts that are out of date

9. **S 11.1 - there are more than three shapes of a finished chapter 1.**
   Wrong: the card now has two rows. 「이 밤에 남아 계속한다」 keeps him playing with objective `r1_end` and he may save in any area of either night; there are three save places (`bn.v2.save`, `2`, `3`), save codes (`BN3D1-...`), `ch.diff`, `ch.queen.of`, `pt`, `scr`, and the ready save 「맺음 뒤의 에슈빌」.
   Change: add shape (d) "stayed and walked on: `ch.card: true`, objective `r1_end`, any area, either night"; fixtures for (d) in the graveyard tonight, in the ossuary and in 1697, one from place 2, one through a save code. Give `r1_end` a map goal `['eshville', 'now', 'big_bell']` in piece 2, and on load in shape (d) one notice: 「큰 종 앞에서 엘리제가 기다린다」.

10. **S 10.4, 10.5, 11.3 - "the card of r1 closes into play" exists already.**
    `chapter.js stay()` does it. What is left for chapter 2: raise `card.closed { id }` once from `stay()`, endings by id, the same two rows on `r2`. Strike the hint 「화면을 누르면 이어서 한다」: the card has rows. S 11.3's line numbers moved: `chapter_audit` 589 and `screens_check` 541-553 tap the second row, 「처음 화면으로 나간다」, and stay true with piece 2; `screens_verify` 298 and 304 also expect the chooser (I did not check which row they tap). Add one new pin for the first row. "While a card is up the story is held" must be kept: it is not in the code.

11. **S 5.5, 6, 10.3, 12 (U6) - every fight number predates the balance.**
    Today: soldier 110, mage 42, corpse 112, grave ghost 46, bat 20, grave-keeper 520, queen 4,500 (about 145 s by the meter).
    Change: ghost nun 38 -> 60 (the sheet calls her tougher than the grave ghost); mirror maid 60 -> 110; Elsebeth 1,000 (reckoned about 30 s) -> 4,500 first guess with the tempering counted, aim 2 to 2.5 min; her health and falls by `balance3d.mjs`, not "brideBot 60-95 s"; strike "the queen's bossBot 40-47 s". Kneel wait and heal as the queen's. State all three difficulties: blows go through `atkOf`, the candle/wind and stopped rules do not change with difficulty, Sera's stretches use the same factor. Aims at 「보통」: beginner 3-8 falls in the chapter, usual 0-3, good 0-1. New proof: rows for the 17 fights in `balance3d.mjs`.

12. **S 7.2, 7.3, 10.3 - calling and growth do not exist in the rules yet.**
    `setCaller(id)` takes one argument, `_call` reads `TUNE.callR/callDur/callCd`, `resoMax` is an integer from `T.resoCells`. The contract's wish is right. Add: `_newHero` and the respawn copy (`sim.js` 102) keep `resoMax`; `addReso` clamps at `floor(resoMax)`.

13. **S 10.4 - `chapter.js` and `stagecam.js` still take any boss for the queen.**
    Correction 7 covers `_queen()`. Also: `arrived`, `bellHeld`, `_place`, `_gone`, `tick`, `revived`, the save's `queen.of`, `stagecam.boss()`, the person case `id === 'banshee_queen'`, and the queen's own light, floor glow and aura in `index.js` 1146, 1469 and `magic.js` 252. Rule: "whatever names the queen asks `kind`; whatever means the boss of the room asks `def.boss`." Give `ch.boss` the field `of` (full health when written), as the queen has.

14. **S 10.4 - the stage camera now directs every talk; the sheet knows nothing of it.**
    Change: (a) `TALK` rows for `agnes`, `sister`, `elsebeth`, `camilla`; `STAND` and `TEMPO` rows in `people.js`; (b) every talk spot keeps about 260 px of free floor to its south and no post or lamp between (table, side altar, anchor rail, inn); (c) the nine shots become rows in `FILMS` with marks, each skippable, each with a `SHOTS` rig as fallback; nothing the story needs may live in a film; (d) `years` has pictures only at Eshville's bell, elsewhere the plain rig: at the convent's bells play it once, at the anchor, and the plain crossing otherwise; (e) first sight of the three kinds needs only their names in `TEXT`; (f) proof for every story lane: `stage_check`, speaker a third of the picture, none covered. `glass_voice` has no body: the listener's face is shown, as meant.

15. **S 4.2 (5), 5.6, 10.4 - the chapel's light has no contract.**
    Wrong: lamps are baked into the vertices; the effects engine has 8 moving lights at most (5 / 3 on lower tiers) and bodies take only the first 4. Seven candles cannot each be one.
    Change: "Each candle = one small flame and halo (the existing `candles` path of `anchors.js`). The room's light = one warm light per THIRD of the chapel (3 at most), rising with the candles lit there. With `candles_lit` the next build bakes all seven into the vertices. Fallback on the low tier: flames only, and `env` ambient raised one step per candle."
    Also write for every area: `light.shade`, `sky.tint`, `fog`, `wear`, `grow` (hill), moon direction, which windows let light in, room haze.

16. **S 5.6 - the seven stopped figures need bodies nobody has planned.**
    Shadow cells: 16 for all bodies (they have none, good). Poses `cup | bundle | turn | sit | stand` do not exist: `people.js` POSE has idle, talk, kneel, sit, lantern, work, cower.
    Change: name the source per pose from the shared story clips with a frozen time (sit = `sit_idle`, bundle = `pickup`, turn = `look_around`, stand = `idle`, cup = `sit_idle` plus the point of the cup drawn by code), one frame of skinning, no update while held. Contract: `PEOPLE` owns them; 7 x 8,000 triangles at most.

17. **S 10.7 - the world's sounds are missing.**
    Change: `BEDS` rows in `ambience.js` for `rosehill_now / _past`, `convent_now / _past`, `inn_now`: hill tonight `wind_grave` + `sob`, hill 1697 `leaves` + `crickets`; convent tonight a low draught (`wind_slats`) with the chapel's gusts tied to the wind zones, 1697 `candles` + a far `monks`-like hum in women's range (new, by formula); inn `fire` + `mug`. Steps by ground on whitewash, chequer and carpet of petals. The long-table hall is the chapter's quiet stretch: bed 0.06 until the echo. Proof `sound_bed_check`.

18. **S 9 `screens.map`, S 10.5 - the map needs rows, not five names.**
    Today `rings: [250, 370]`; a third ring needs a third number (first guess 500, tried in `mapview`). `convent` stands as `far: true` without `seen`: REPLACE it. Add `rosehill`, `ranch`, `fort` with x, y, art; `areas` rows for `rosehill`, `convent`, `inn`; a `goals` row for each of the 28 new objectives (without it the map marks nothing). `_travel` builds the area as `b.place + '_' + era`, so a bell's `place` must equal the area's base name.
    Decide: `hill_bell` and `bridge_bell` travel (this is also the way back to a skipped tempering). The three room bells do not; at them the map would answer "no bell". Give them `room: true` and the line 「집 안의 종은 두 밤만 잇는다」.

19. **S 9 `chronicle`, `items` - fields the live screens read are missing.**
    Chronicle: `did` (the half row: the deed is done, tonight not seen yet), `place { area, at, if }` (the guide candle), `pastTitle`, `nowTitle`. Items: `icon`, `gone`. Without them the book shows no half rows and the guide candle skips the chapter. STORY writes them; the sheet check should demand them.

20. **S 9 `prompts` - the lessons cannot be finished as written.**
    Since 12-23 a tip stays until its `action` was pressed, 18 s at most. The sheet gives no actions, so every tip would stand its full time; and a press alone counts, though nothing was lit.
    Change (솜씨 and 종 = the pad's own action names): `temper` plain note · `thorn`, `mirror_light`, `candle_light` 솜씨, ends on `play.light` of that kind · `stilled` 종, ends on `play.stilled` · `knell2` 종, ends on `boss.phase sent` · `anchor` 종 · `play_sera` 솜씨 · `mirror_read`, `inn_night` by time only. `storyhost.teach` learns `until: '<event>'`.

21. **S 8, title - scenes of chapter 2 have no room in 「장면 고르기」.**
    The page holds 9 cards on the Fold (3 x 3) and 10 on a phone; 9 are used and the picture sheet is 3 x 3.
    Change: UI adds pages by chapter (1장 / 2장). Seven rows from the bot's saves: 수녀원 언덕 · 끊긴 다리 · 그 밤의 수녀원 · 거울 복도 · 일곱 촛불 · 거울 방 · 여관의 밤. The tool is `tools/v2/title_scenes.mjs` (`LIST`).

22. **S 10 titles - five section numbers are taken.** AREA_FORMAT 17 and UI_API 11 are free. DATA_FORMAT -> 15, PLAY_API -> 16, ENGINE_API -> 15, FX -> 18, SOUND_FEEL -> 21, ENV_KIT -> 27. The cross references in S 8.1, 10.1 and 10.2 follow.

23. **S 10.1 - lists that refuse the new things.** `ENEMY_KINDS`, `ACTOR_MODELS` and `PROTO_KIND` in `world/index.js` must gain the new names; models absent on disk must not fail the validator while stand-ins are used. Add: "`KINDS[k].model` falls back to `standIn` when the file is missing" (nun -> `villager_f`, maid -> `villager_f` tinted, bride -> `banshee_queen`, old bride -> the same tinted, Agnes and Camilla -> `sera`, `marta`).

### C. What the code cannot do today

24. **S 10.4 "Mirrors" - the picture of the other night is startable, with three additions.**
    Render targets exist (`fx/post.js`, `worldrings.js`), and `crossing._build(to, x, z)` already builds the twin in slices. Missing: who asks for it, when, and what it costs in memory.
    Change: "On `section.enter mirrors`, once per area visit, the twin is built through the crossing's own path and kept as its `early`, so the next crossing is free. One 512 x 512 target per mirror, 4 at most, without mip levels = 4.2 MB (the sheet's 2.4 MB holds only for 384 x 384), drawn one a frame, then the twin's meshes are let go. No people in it. Forbidden while an enemy is awake." Fallback first, as written: a picture painted from data that shows floor or pit, door open or shut. The puzzle must be readable from the fallback alone; round 2 proves that.

25. **S 7.3, 10.3, 10.4 - a second hero is contracted, but the scene has the first one nailed in.**
    `HERO_MODEL = 'kael'` (`index.js` 50, 506-524), `HERO = 'kael'` (`stagecam.js` 23), whip, sword grip and body table `FT` in `motion.js`. Sera is also a person of the same area with a 512 texture.
    Change: "`sc.heroId`; the cast keeps both hero models of a chapter-4 area loaded; while Sera is played her person is hidden and the hunter stands as a person at his mark; body table `FT.sera`." Fallback: the cut version, complete in S 12. Keep it built and proven first, always.

26. **S 6 - her two looks as two models.** Both are loaded with the area (the scene loads every enemy model of an area at once). Reckoned: a 1024 picture with mip levels is about 5.6 MB of texture memory, and tonight's convent needs 9 such bodies plus 2 people, about 14 MB more than Eshville (98.5 MB today), before a second prop pack.
    Change: `elsebeth_old` is loaded at `door_guard` and shares nothing; ghost nun and stopped figures are one model; second pack atlas 1024 x 1024 (5.6 MB), not 2048 (22 MB). Set a limit: tonight's convent at most 110 MB. If over: maid at 512.

### D. Budgets, sizes, tools

27. **S 10.1, 12 (U2, U3) - "43,000 triangles".** The limit in `world_check.mjs` is 76,000 static triangles, 42 draws, 32 static. Aim for the convent's worst view: 60,000. Whole picture with bodies: 290,000 at most (Eshville's fight today 292,903). Rooms with `yard` fights: 5 corpses, the hero, Agnes and two sisters at the gate are reckoned about 115,000 in bodies; keep the gate view under 60,000 static.

28. **App size.** The improved app is 26,335,812 bytes, not 90 MB; 90 MB was the 2D app. Chapter 2 may weigh **10 MB**, the app stays under 37 MB.
    Per file: Agnes 0.55 · nun 0.40 · maid 0.45 · Elsebeth 1.0 · old 0.65 · Camilla 0.40 · three hand props 0.30 · clips 0.15 · busts 7 x 0.09 = 0.65 · second pack 0.8 · textures 0.25 · `s11` 0.86, `boss2` 0.56, `story` 0.54 = 1.97 · sounds 0.3 · data, scenes, pictures 0.4. Sum 8.3.
    Smaller at no visible loss: the scene shrinks every enemy and hero picture to 1024 and every person's to 512 (`texCap`), yet `kael`, `sera`, `edmund` and `banshee_queen` ship 2048 pictures (1.36 MB together); at 1024 I reckon about 0.9 MB is saved (first check the trial scenes and the speed test, which also draw `kael`). Ship the new models at 1024. `web3d_ship.txt` also still carries the pictures of the two trial versions A and B.
    Save size: chapter 1's ready saves are about 3 KB each; chapter 2 adds ids only. No limit is near.

29. **Two ship lists.** `tools/deploy/v2_ship.txt` names whole folders (`props/`, `audio/`, `char3d/`, `portraits/`): anything half made ships at once. Write it out as files before the first new file lands. The music goes through `tools/deploy/web3d_ship.txt`, which S never names: add `s11.m4a`, `story.m4a`, `boss2.m4a`, plus the rows of `MUSIC` in `storyhost.js` and the sky image if a new one is used.

30. **S 12 - proofs with old numbers or missing tools.** `play_rules_test` 213 (not 189); `whip_check` 82; `play_motion_check` 53; the clean run's "84 rows" must be counted again; `play_seedrun.mjs` does not exist and is LANTERN's first job; every new body passes `body3d_check.mjs` as well as `castenemy_check.mjs`; no new object per frame (31.5 KB of 32.8 KB used in a fight).

31. **S 9 - flags: every flag has a setter and a reader, by the check.** Rebuilding (not quiet): `p2_open` (set in Eshville tonight, which is not built from it: silent, good) and `bridge_bell` (rebuild after row 16, under `bell_post`; the gate fight has not begun: good). Quiet but visible: finding 5. `prop_stone` with `prop_wood`: row 57 must clear `prop_wood`, else both stand for ever and the save carries a contradiction.

32. **S 8.1 rows 36, 38 - "`!shutter_n` or `!shutter_s`".** `if` means all of them. Write `ifAny: ['!shutter_n', '!shutter_s']`, else a player who shut one shutter and came back gets neither the reminder nor the bats.

33. **`piece2_sheet_check.mjs` passes all of the above.** Add checks: `match` keys against a table of event fields; more than one `on`; `save` not last before `gotoArea`; goals, `did`, `place`, `icon`; `action` of a lesson; section numbers against the notes; places staged at a mark but started by `area.enter`. STORY does this in its first 15 minutes.

34. **O, lines on what is decided.** The sum 337 comes from a lost file; new list below is 329. 1장의 맺음 카드는 이미 그 자리에서 이어진다: say so as done. O 5 must follow the new order: "앱 ①은 셋째 묶음 뒤, 앱 ②는 다섯째 묶음 뒤". Add one line: 「난이도 셋은 2장에도 그대로 듣습니다.」

## The 35 corrections
Taken in and still right: 3, 4, 6, 7, 11, 12, 14-16, 18-23, 25-27, 29-32, 34. Taken in, but the tree has moved: 1 and 33 (counts), 2 (tool still to be made), 5 (number 16), 8 (finding 6), 9 (finding 9), 10 (finding 10), 13 (finding 5), 17 (finding 27), 24 (request file lost), 28 (order), 35 (map and letters live; the inn's and the smithy's pages are not).

## What to generate (prices of the plan's table; cap 360)
Write into `docs/v2/piece2/gen_requests.json`. Pictures `gpt_image_2_5`, models `generate_3d`, humanoid rig of 24 bones, no names of games, studios or brands.

| ask for | height | triangles | picture | credits | falls to |
|---|---|---|---|---|---|
| Agnes, hero grade, one clip | 1.66 m | 18,000 | 1024 | 27 | `sera` tinted |
| Nun, cloth mask, face in shade | 1.64 | 8,000 | 1024 | 18 | `villager_f` |
| Mirror maid, blank mirror face | 1.62 | 11,000 | 1024 | 18 | `villager_f` |
| Elsebeth young, 3-4 clips (lash, cup, waltz turn, curtsey) | 1.72 | 24,000 | 1024 | 61 | the queen's model |
| Elsebeth old, same dress and height | 1.70 | 18,000 | 1024 | 35 | tint and crack mask |
| Camilla, seen in a window | 1.68 | 10,000 | 512 | 18 | bust and voice |
| Thorn-whip handle, gold cup, lantern staff | - | 1,500 / 1,000 / 2,800 | 512 | 19 | code |
| Design pictures 2k, six people | | | | 8 | - |
| Busts 1k: Agnes + mood, Elsebeth x2, Camilla, the hunter, Sera's mood | | | | 4 | - |
| Second pack, 8 props (saint, rose arbour, pew, well with roses, reliquary, lectern, convent bed, gate) | | 900-1,400 each | 320 cell, atlas 1024 | 76 | code |
| Redo allowance | | | | 45 | - |
| **Sum** | | | | **329** | |

Order: batch 1 before round 1 = design pictures, nun, maid, Elsebeth young, Agnes. Batch 2 after round 1 = the rest of the people, busts, hand props. Batch 3 after app 1 = props. First to fall: props, hand props, the old face.

## Could each unit start tomorrow without a question?
STORY yes after findings 1, 2, 7, 8, 19, 20. HILL yes. LANTERN yes after 1 and 11. CONVENT yes after 5 and 15. BRIDE yes after 11. ENGINE no until 1, 3, 4, 5 and 6 are written. CAST yes with the table above. MAGIC yes; SOUND after 17. UI after 18 and 21. SERA yes, with its stop rule. MIRRORS after 24. AUDIT yes.

## The order of work: five rounds of three lanes (S 12 has twelve rounds of two)
Before round 1, main session: ship lists written out; generation batch 1; the test room's contract. A verifier after every round; its list goes to the lane that owns the file in the next round.

| round | lane | files (no two lanes share one) | needs | proof |
|---|---|---|---|---|
| 1 | STORY | `src/v2/data/p2_*.js`, `index.js`, `run.js`; `story_check`, `story_route`, `piece2_sheet_check` | S 3, 8, 9, 10.2 | `story_check --piece 2` 0 errors; piece 1 equal to before; clean run same rows |
| 1 | HILL | `world/rosehill.js`, new test room `world/lab2.js` (one candle, hedge, mirror, stand, stopped figure, changing door; first 20 min), `world/index.js`, `graveyard.js`, `eshville.js`, `beyond.js`, `folds.js`, `reach.js`, `env/props7.js`, world tools | 4.1, 4.4, 10.1 | `world_validate` in every state; hidden places no worse than 11 / 14 %; chapter 1's bot through the graveyard, helps 0 |
| 1 | LANTERN | `play/sim.js`, `lightables.js`, `tune.js`, `enemies.js`; `play_seedrun.mjs`, `play_rules_test`, `balance3d` | 5.5, 7, 10.3 | equal run without the lists; 213 + new lines; two kinds in the meter |
| 2 | CONVENT-A | `world/convent.js`, `env/props7.js`, `world/index.js`, `folds.js` | 4.2, 10.1, 5, 15 | all of 1697, tonight to the chapel; every state valid; 60,000 aim |
| 2 | ENGINE | `game/index.js`, `area.js`, `parts.js`, `lights.js`, `mirrors.js` (fallback), `storyhost.js`, `chapter.js`, `people.js`; `chapter4_states`, `chapter4_beats` (hill) | 1, 3-7, 9, 10, 13 | on `lab2` and the hill: every changing part, cut saves, four shapes, unknown area untouched; `chapter_states` green |
| 2 | BRIDE | `play/enemies.js`, `sim.js` (kneel helper), `play_bot`, `balance3d` | 6, 11 | meter 2-2.5 min; never under half with a dark mirror; the queen equal |
| 3 | CONVENT-B | `world/convent.js`, `inn.js`, `eshville.js` (exit), `world/index.js` | 4.2, 4.3 | back half, boss room, inn; all states |
| 3 | CAST | `assets/v2/char3d/*`, busts, `game/cast.js`, `people.js`, `play/motion.js`, clip library | batch 1-2 | `castenemy_check`, `body3d_check`, stills on the Fold |
| 3 | MAGIC + SOUND | `fx/presets.js`, `feel/*`, `game/magic.js`, `ambience.js`, `anchors.js`, `assets/v2/audio` | 10.6, 10.7, 17 | `magic_cost`, `sound_bed_check`, a hit's loudness +-6 dB |
| - | **verifier walks from a finished chapter 1 to the last door; repairs; owner app 1** | | | helps 0, page errors 0 |
| 4 | STAGE | `game/films.js`, `stagecam.js`, `storyhost.js`, `chapter.js` (anchor, endings) | 14 | `stage_check`; anchor in both nights, inn, card of `r2` reloaded |
| 4 | UI | `ui/*`, `title/pages.js`, `title_scenes`, map rows in `p2_tables.js` | 18-21 | `screens_check` on both devices |
| 4 | SERA-KIT | `play/heroes.js`, `moves.js`, `sim.js`, `motion.js` | 7.3 | the hunter equal; **stop rule judged here** |
| 5 | SERA-SWAP | `game/index.js`, `storyhost.js`, `stagecam.js`, `ui/pad.js` | 25 | swap at most 0.6 s; chapel and bind by the bot; saves in the middle |
| 5 | DRESS + MIRRORS | `env/baked.js`, second pack, placements in `world/*`, `game/mirrors.js` | 24, 26, batch 3 | draws 32 / 42, memory 110 MB, fallback kept |
| 5 | AUDIT + BALANCE | `chapter_audit --chapter 4`, `chapter4_beats`, `p2_*.js`, numbers in `enemies.js` | all | whole chapter helps 0, both prop choices, four save shapes, three difficulties |
| - | **verifier, repairs, owner app 2 = the whole chapter** | | | chain green with piece 2 |

15 lanes instead of 22. The risk: rounds 3 and 5 leave little slack; if the verifier finds more than a repair pass can hold, one extra round before app 2 is the honest answer. If the stop rule falls in round 4, SERA-SWAP becomes a repair lane and app 2 ships the cut version.

## Three things that must survive the revision
1. The table of S 3: every problem of tonight's house is solved by one deed in 1697, under one keeping table (stone and iron last, wood does not), and nothing can be failed for good.
2. "The static build reads flags only; part progress lives in the nights' memory; a group's flag overrides its list", with the ids frozen from app 1.
3. The complete cut version without direct play, and S 5.6: the stopped figures as a held hour that walks out on the floor and is never a knell.

## What chapter 2 should take from what is new, place by place
- **Hill:** grass, reeds and wind (`stage.grow`), broken road edge tonight and kerb in 1697, moon shadow of the bridge stumps, `leaves` and `crickets`; `hill_bell` and `bridge_bell` as travel bells.
- **Convent court:** talk staged by the director with Agnes at the cart; ivy and flower boxes alive in 1697, dead tonight.
- **Cloister and corridor:** first-sight pictures for the ghost nun and the maid; an enemy heard before it is seen; breakable jars and pews with the new round forms.
- **Chapel:** candle flames and their light by thirds, window light on the floor, gusts heard from the side they come from.
- **Long-table hall:** the chapter's quiet stretch, then the return of sound with the echo.
- **Mirror room:** boss film with marks, her health and falls by the meter, three difficulties, the knell's lesson that waits for the deed.
- **Anchor and inn:** films in both nights from one eye point; the two-row card; a prepared scene for the title.

## Fit to build from?
No, not as it stands: findings 1 to 8 would stop the chapter or lose a save, but each is a change of a few lines in the sheet, and with them, the new numbers and the new order in, yes.
