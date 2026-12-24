
---

## 10. Contracts — to be copied into the zone notes by the first lane of each zone

Numbers are free on 2026-12-24 (the check fails when one is taken: use the next and change it here). Round 0 builds the ally, the kit table, the wheel and the iron skins now; where its report and a line here differ in a **name**, the built name wins and is changed here.

### 10.1 → `docs/v2/AREA_FORMAT.md` §18 — "PIECE 4: things that move, plates, suns, breathing fire" (WORLD)

- Five optional lists on an area (absent = `[]`): `leans [{ id, x, z, w, d, axis, run, secs, when, flag }]` (`when`: before it holds the stone does not move) · `suns [{ id, x, z, r, does, off }]` (`off` = a word `can:…`; the scene writes it once, at the build of the rules, into `m.off`, which `ally.js` reads) · `plates [{ id, ids, pads, hold, flag }]` (`ids` = a sun for Bran and a pad for the hunter; `scale_e` is a pad, no sun) · `grates [{ id, x, z, w, up, warn, down, dmg, when }]` · `flames [{ id, x0, x1, z, d, on, off, warn, dmg, push, last }]`; `stillFires [{ id, x, z, w, d, flag }]` is a changing part with a bell hook (`thaw` when a ring reaches it). Rows in `ids`.
- **Moving solids.** A lean slides its own box: while it moves the box is solid at its present place, never over the hero (it pushes him along at its own speed), and after the flag it stands in `to` in both nights. The bridge slab is floor, not wall: `floorAt` reads it by flag.
- **Exits and hot spots** may carry `shutIf: [[condition, …], …]` and `says: '<toast>'`: shut while every condition of one row holds (flags, `!`, `done:`), read at the moment he touches it, never stored. Five users: the west gate, the hub bell in both nights, the way up from `forge_past`, **the way down from `west_past`** (`!done:ev6_gate_clear`, notice `stair_wait`): the slab lies in both nights at once, and without this row he could walk into the forge of 1697 before tonight's and never come out. So nobody can leave 1697 between a deed begun and the deed done, or cross before he has seen the problem. The map's travel obeys the same row. Without `p4_open` the old exit row `to_west` stays letter for letter.
- **What hides a flame:** behind Bran's planted shield (called, on a sun) a box 110 wide and 200 long is free of fire; behind a shield held by the played Bran the man himself.
- **Changing pictures:** one part per roster plate and per empty armour (12 rows `plate_<id>`, `empty_<id>`): `flagOn` reads a list of flags as OR, so one part with six flags would turn all plates at the first relief.
- **Persons and hot spots by flag:** Edmund's row in `eshville_past` gets `!p4_open`; `anchor_forge` is gone after `p4_forge_rung` (`until`); `oath_answer` is hidden until `showActor` (areas know flags, not `done:`).
- **Fog** (`lightables` kind `fog`): solid until lit, now with a picture (§10.6).
- **Validator:** the ditch cannot be jumped and the rail cannot be reached from the hub before X3 (`reach.js` tries run, jump and **the roll in the air**; 40 px short); every sun, plate and lean on reached ground; a flame never lies on a spawn, a candle or a talk spot; the hook ring over the hole lands on the rail; no grate over the only lane. States: every flag of `ids.areaFlags`, in the order of play and all at once.
- **Budgets:** 60,000 a view at the first build, never over 76,000; 42 draws; own prop pack 1024 × 512; an area at most 110 MB. `forge_now` in chunks: R7 is not in the world while he is in R1, R3, R4, R5; the hub's look down uses R7's far list (≤ 14,000).

### 10.2 → `docs/v2/DATA_FORMAT.md` §16 — "PIECE 4: tables, steps, conditions" (STORY)

- `p4_*` tables from this sheet by `piece2_tables.mjs --piece 4`; `p4_events.js` by hand from §8.1. `makeStory(1)` and `(2)` stay byte-equal to their fixtures.
- **Old listeners must be silent.** `dispatch()` starts EVERY sequence that matches, in the order of the tables. `makeStory(4)` therefore lays an overlay over three old rows (the rows of pieces 1 and 2 stay as they are in their files): `ev_smithy_now` and `ev4_talk_hadwin` get `ifAny: ['!p4_open', 'p4_hammer_home']`, `ev4_inn_again` gets `if + '!p4_hammer_home'`. `story_check --piece 4` gets a line: in every state of the chapter at most ONE sequence answers a press at `shop.smithy`, `inn.table`, `anchor.forge` and at the talk keys of §8.
- **Going to the man instead of the door:** `ev6_pot_talk` and `ev6_hammer_talk` hear his talk key and run the same scene.
- **`tables.variants`:** a talk that is put in front of the list of an existing key, with its condition (§8.3).
- **`can:playAs.bran`** is a word of its own (`cans['playAs.bran']` in `storyhost.js`, false until round 4): `can:playAs` has been true since piece 2 (Sera) and says nothing about him.
- **A nested scene and its save:** `['run', 'ev6_let_go']` is the last step of `ev6_chain`, `save` the last step of `ev6_let_go`: then the save counts both as done (run.js `save`). Before that save nothing of the two is kept.
- **New steps:** `hold { who, by, max, until }` (the player's button is a hold; ends with `play.letGo`) · `heldBy { who }` (a person holds the hunter by the belt: he cannot walk) · `reliefTell { id }` (turns the plate, plays the strokes that are left). `playAs`, `caller` as built: `['caller', 'sera+bran']` (`ally.js` takes that word already; `caller` replaces, it never adds). `['callLevel', n, 'bran']`, with a third word, writes `state.callLvs.bran`, saved only once it has been touched; with two words it is Sera's number as today, and nothing here may lower hers (3 after piece 2).
- **Strokes** are derived: `7 − (number of the six *_sent flags set) `, 0 while `done:ev6_captain`. The world's sound reads that, nobody stores it.
- **Knights table** `ids.knights`: order, prop, flag, post, strokes left. The kind `ember_knight` is one; the row gives name, prop and manner.
- **Map bells:** a place is not an area here (`ranch` and `fort` are both `west`). `MAP.bells` rows need `area` and their own `place`: `piece2_tables.mjs` writes neither for piece 4 today (it takes the place from the area). First job of the STORY lane: `area: b.area, place: b.place ?? …` in the tool, and `_travel` uses `area` when it stands there; piece 2's rows stay as they are.
- `PEOPLE.hadwin1` gets the mood `laugh` (bust bought), on the first page of `ev6_let_go`.
- `GROWTH.candles` lists the flags that give a candle. `flags.world / quiet` as marked.
- The guard of every `ev6_*` listener that could match earlier is `p4_open` or `inn_night_1`.

### 10.3 → `docs/v2/PLAY_API.md` §21 — "PIECE 4: the ally, the kit table, movers, flames, the clasp" (PLAY)

- **Events, one plain object each** (fields in `ids.playEvents`): `light` (exists) · `lean` · `thaw` · `hookHeld` · `glowHit` · `heat` · `ally { who, how: 'land' | 'sun' | 'relief' | 'haul', id }` · `backToPost { id }` · `throwBack { id }` (a charge met by the played Bran and thrown back; bran.js: `shove 'heave'`) · `oath { n }` (his great blow has struck) · `guest { id }` · `relief { id, n }` (n = how many are relieved) · `plates` · `wheel` · `stroke` · `letGo` · `gustHeld` · `ram` · `clasp { id, n }` · `rays { n }`.
- **Hooks in a kind's row:** `onGuard(sim, e, atk, who)` where a blow gets its answer, `who` = `'hero' | 'ally'`; `onHaul(sim, e)` when a hook is caught; `kneel: { secs, relief: true }`. `sim.relief(sim, hero)`, `sim.onMark(id)`.
- **The relief in the rules.** Relieved = `state 'dead'`, `e.empty = true`, no picture of dying, the event `kill` as usual: so the night's memory, `groupLeft` and `group.clear` work as built. Before `p4_bran_free` he rises, walks home and sleeps standing: `play.backToPost`, no kill; a group whose brother has gone back is never woken by sight on a return (`_stirred`). Free beside a kneeling man, no cell, no rest.
- **Which group stands when:** column "stands while" of §5.5 (`stands` in `ids`): two rows for 롤프 never stand together.
- **Levels of Bran:** `ally.js` reads stay, rest and wave from `ids.callLevels` by `callLvs.bran` instead of its constants.
- **Guests** (`sim.guests [{ id, x, z, r, on }]`): Bran under the gate, the smith at the chain, Osvin at the rope. A spawn with `goes: '<id>'` walks there and strikes without damage (`guest { id }`: the guest flinches, the smith's clock waits); struck by the hunter it turns to him for good. No guest can fall. At most two at once. Fallback if it costs more than a day: every foe goes for the hunter, and the smith waits while one is within 120 of him.
- **Flames** hit in the box `x0…x1 × z ± d/2`: 14 and 60 back (away from the vent he has not passed); held guard of the played Bran → `gustPassed()` (exists); `last` = holds him in place, one ray a second, out for good after `play.oath`.
- **Iron** (`play/iron.js`, new): `heat 0…1` per foe; damage factor 0.4 → 1.3; sources: own wind-up, bell, parry, Bran, wall. One number a foe, no objects.
- **Movers** (`play/movers.js`, new): leans, plates, grates, flames as flat rows made at `new Sim`; without the lists nothing runs and the rules are bit-equal (`play_seedrun --against`).
- **White heat** (`heat`): the anvil's own small clock: glow 1.4 s in every 3.2 s; a blow outside it only rings dull and costs nothing. It waits while foes stand within 300.
- **Strokes of the smith** (`stroke`): he strikes when the room has been clear for 1.0 s, or 22 s after his last stroke with a smith held at arm's length; he cannot be hurt, only hindered: a foe that reaches him stops him.
- **After a fall** the new life has 0 cells today (`sim.js _revive`): the candle row may carry `cells: 2` (R6).
- **Gareth** in `play/gareth.js`; **Bran** in `play/bran.js` (round 0); his great blow in a table of its own, never in the hunter's `ult` rows. A captain's kneel uses the queens' helper with `rises: false`.
- Proofs: `play_rules_test`, `play_seedrun`, `bran_rules_test`, `call_rules_test`, `balance3d` + 23 groups; new `forge_rules_test.mjs` for movers, flames, iron, clasp.

### 10.4 → `docs/v2/ENGINE_API.md` §16 — "PIECE 4: drawing what moves, the hold, Bran in the world" (ENGINE)

- `game/movers.js` (new) draws leans, grates, plates and the slab as dynamic parts; `parts.js` unchanged. `game/allyshow.js` (round 0) draws the called Bran; a person `bran` of the story is hidden while the ally or the played Bran is on.
- **The hold, step by step** (words are turned by a PRESS of attack, and here attack is held: so the scene owns the button from its first frame). (1) All presses from before the scene are dropped (`_dropPresses`). (2) Pressed = whip taut from his hand to the smith's wrist (the built whip, line pose). Without a touch for 1.5 s the hold counts as taken. (3) The three pages turn **by themselves**, about 1.8 s each after they are read out (`auto` of `ui/dialog.js`), and no press hurries them. (4) If he lets go meanwhile, the whip slips a hand's breadth, sparks at the wrist, and he may press again; nothing ends. (5) After 「그 불은….」 the bell strikes: **now** the button turns into the fire-pot with the word 「불씨통」 and the lesson `let_go` appears. (6) From here a release is `letGo`; without one it comes by itself after 6 s; a thumb that was not on the button may press and let go. Both slide 40 px in all. (7) The film `ember_shown`, in the same sequence.
- **Bran seated:** pose `sit_idle` with the shield across the knees, seat height 46 from the stone.
- **`duo.js` LANDS:** the row of an area may be a **list**; the first row whose `from` stands and whose `until` does not is the one. `forge_now`: `{ who: 'bran', from: 'p4_hammer_lent', until: 'p4_corridor_out' }` (the hunter waits at `rail`, comes after when the fire is out) and `{ who: 'bran', from: 'done:ev6_handover', until: 'p4_gareth_knelt' }` (he sits by the pillar). With one row a load in part III would begin as the hunter.
- **Falling helm:** `p_gareth_helm` leaves the head bone at a marked frame of `bare_face` and lies on the floor from then on.
- **Travel:** the map's bells ranch and yard; no way out of `forge_now` by map while `captain` is awake.
- Fallback for a phone under strain: R7 without rim fire particles, the dawn wall as its fallback.

### 10.5 → `docs/v2/UI_API.md` §12 — "PIECE 4: the wheel, Bran's pad, the strokes" (UI)

- Wheel and second face as §7.2 (`ui/wheel.js`). Each half disc at least 76 px, clear of the edge on `fold_open` and `phone2`.
- **Bran's pad:** six words of `screens.played.bran`; the skill button says 「교대」 beside a kneeling brother; the sun of five rays round the great-blow button instead of the moon; no gauge of cells.
- **The strokes:** no counter on the screen. The roster stone and the ear tell; for players without sound seven small marks stand under the objective while the hunter is in `forge_now`, one grey for each brother relieved.
- Boss bar with the square lock, six cracks at the stop (§6); `clasp` runs as a thin bright line under the bar.
- Map: ranch and fort open, 「늑대 고개」 far with the third ring; letters `ditch`, `collar`, `still`; nine rows of 장면 고르기; card `end4`; title picture of chapter 5. New icons `firepot`, `hammer`, `shield_sun`.

### 10.6 → `docs/v2/FX.md` §20 — "PIECE 4: iron, fire, fog, the dawn wall" (FX)

- `iron_dull` (6 grey sparks, one pulse of shake) · `iron_glow` (12 molten drops that lie 4 s) · `seam` (red line along plates, additive, 0.6 s) · `hook_line` and `charge_lane` (floor marks, FX §7 rule 4) · `gust` (four flame sheets, split by the shield, ≤ 90 particles) · `still_flame` (no motion, no additive flicker, one flat colour with a white edge) · `thaw` (red to gold from the ring's side) · `fog_wall`, `fog_part` · `clasp_flare` · `relief` (embers out from the feet up) · `ally_land` (half sun) · `ray` (one of five) · `dawn` (§7.4) · `ember_pot` (one warm light r 120, the only moving light in that picture).
- Small foes stay visible in every light. No picture over a fifth white. Budget with the arena rim: as piece 2's boss room.

### 10.7 → `docs/v2/SOUND_FEEL.md` §22 — "PIECE 4: iron and fire" (SOUND)

- Rows for `bran.*`, `ember_knight`, `chain_smith`, `gareth` in `feel/table.js`. Bran's stops 0.06 / 0.05 / 0.11, ram 0.10, 맞받기 0.12; shake goes down, not sideways. Black iron: stop 0.03, dull; glowing iron: 0.06, bright. The clasp: 0.14, everything else silent for 0.1 s.
- Music and beds in `ids.music`, `ids.beds`. **The anvil** is one voice for the whole chapter: a stroke every 1.1 s, `n` strokes, a pause of 3 s; far (west gate: −18 dB, low pass 900 Hz), near in the forge. When Gareth stops, the bed `deep` alone for 2 s.
- After `ev6_let_go`: no music, no hammer in `forge_past` for the rest of the game.
- New sounds: §8.7, each with its recipe.

---

## 11. The saves

### 11.1 The shapes of a finished chapter 4

| shape | what stands in the save | what happens with piece 4 |
|---|---|---|
| a. card `r2` just closed | `inn_night_1`, area `inn_now` | `ev6_open_card`: objective `leave_inn`; at the inn's door `ev6_open` |
| b. loaded in `inn_now` | the same, card gone | `ev6_waits` on `area.enter`: toast `anvil_far`, objective `leave_inn` |
| c. in Eshville tonight | `area: eshville_now` | `ev6_open` at once |
| d. anywhere else (hill, convent, crypt, 1697) | — | toast `anvil_far`, objective `leave_inn`; he can travel by the map |

A player who left chapter 4 unfinished sees nothing of piece 4: no `p4_open`, west gate as before, no anvil. A player with piece 1 only: the same.

### 11.2 The switch

`PIECE` stays 2 until the main session turns it. `?piece=4` and `--piece 4` for tests; `piece.js` knows 1, 2, 4. A save with `p4_open` opened by an app with piece 2 gets the built message about a newer save. `v` stays 1.

### 11.3 Saves cut in the middle

- Every beat that ends with "save" is a place to come back to; the areas are rebuilt from flags alone.
- **In the chain scene, one rule:** until `done:ev6_let_go` a load or a fall goes back to the start of the room and to three waves again. `p4_chain_cut` is set by `ev6_let_go` itself, which `ev6_chain` runs as its last step: a state "chain cut, pot not shown" does not exist. For that `chain_waves` is left out of the night's memory until the flag stands, the smith's count begins at 0 with each new start of the room, and the two beats of his count are "not once".
- **As Bran in the corridor:** he starts again as Bran at the last relieved brother (`playAs` is stored as today). **Bran in the arena:** at 25 %.
- **At the anchor between X4's two halves:** `p4_osvin_rung` decides.
- `old_hammer` and `ember_pot` are items; `gone` texts as in §9.

### 11.4 Frozen from the first owner app on

Ids of areas, flags, items, chronicle, objectives, sequences; spawn names; bell ids; the ending `r4`. Texts, numbers, positions may change.

---

## 12. The order of work

Round 0 (running): SWITCH, BRAN, CALL, BODIES, IRON. Then five rounds and a half round of mending; one owner each for `play/sim.js`, `game/index.js`, `game/storyhost.js` in a round (**bold**). New systems in new files. Every round ends with a verifier who walks on foot by touch from chapter 4's card as far as the build goes, and three pictures looked at large.

| round | lane | files | needs | proof |
|---|---|---|---|---|
| 1 | **STORY** (`run.js`: overlay, `callLevel` with a name) | `data/p4_*.js`, `data/run.js`, `data/index.js`, `piece2_tables.mjs` (variants, place of a bell), `story_check`, `story_walk4` | §3, 8, 9, 10.2 | `story_check --piece 4` 0 errors; pieces 1 and 2 equal to their fixtures; all 86 sequences walked in Node; **from every state that can be reached there is a way on**; one answer to every press |
| 1 | **WEST** | new `world/west.js`, `world/index.js`, `eshville.js` (one exit, Edmund, the son), `reach.js`, `env/fort.js` rows | §4.1, 4.3, 10.1 | `world_validate` in every state; ditch line with the roll; 60,000 |
| 1 | **IRON-RULES** (owns **sim.js**) | new `play/iron.js`, `play/movers.js` (leans, plates), `ally.js` (levels), `enemies.js` (two kinds), `forge_rules_test`, `balance3d` | §5.2, 5.3, 10.3: iron, six manners, smith, relief, leans, plates, white heat | seedrun equal; every rule a line; groups in the meter; no blow without an answer event |
| 2 | **FORGE-A** | new `world/forge.js` (R1–R4, that night R1–R3, R7), `world/index.js` | §4.2 | all states; the look down ≤ 76,000; hub → rail fails in `reach.js` |
| 2 | **ENGINE** (owns **index.js**, **storyhost.js**) | `game/movers.js`, `duo.js` (list of rows), `people.js`, `chapter.js`, `parts.js` | §8.1 to 257, 10.4, 11 | road to rail on foot, helps 0; cut saves |
| 2 | **FIRE-RULES** (owns **sim.js**) | `play/movers.js` (grates, flames, strokes of the smith, guests), `forge_rules_test` | §10.3 | every rule a line; seedrun equal |
| 2 | **GARETH** | new `play/gareth.js`, `play_bot`, `balance3d`; what he needs in `sim.js` he hands to FIRE-RULES as single hook lines | §6 | cut version inside 170–210 s; `naiveBot` stuck at 60 % and answered at every blow |
| 2 | **SOUND** | `feel/*`, `game/ambience.js`, `assets/v2/audio` | §8.7, 10.7 | loudness ± 6 dB; the anvil counts 7 … 0 |
| 3 | **FORGE-B** | `world/forge.js` (R5–R7), `inn.js`, `world/index.js` | §4.2, 4.3 | all states; arena ≤ 46,000 |
| 3 | **HOLD** (owns **index.js**, **storyhost.js**, **sim.js**) | the chain scene, the cut corridor, anchor in both nights, inn, `game/films.js` | §8.1 from 257 on, the cut table | the hold with thumb down, up, slipping, hammering, never touched; app closed in the film; card `r4` reloaded |
| 3 | **CAST-FX** | `fx/presets.js`, `game/magic.js`, `game/cast.js`, chain smith and Greta | §10.6, 5 | every blow answered: strips; `magic_cost` |
| 3 | **UI** | `ui/*`, `title/pages.js`, map rows | §10.5, 8.5 | `screens_check`, `thumb_check` on both presets |
| 3½ | **MEND** (one lane a file group, half a round) | repairs only | — | touch bot on foot through the whole chapter; **every fight saved, loaded and lost in its middle**; a stranger ranks twelve pictures and the worst three are mended |
| — | **verifier; the CUT VERSION stands: owner app 1** | | | whole chapter helps 0, page errors 0 |
| 4 | **BRAN-SWAP** (owns **index.js**, **storyhost.js**, **sim.js**) | corridor and part III played, `play/gareth.js`, `duo.js`, `ui/pad.js` | §6, 7.3 | swap ≤ 0.6 s; saves as Bran in both places; the minutes he is played, measured |
| 4 | **DAWN** | the great blow's picture, `fx/*`, `play/bran.js` | §7.4 | the picture on the Fold; fallback; `magic_cost` |
| 4 | **STAGE** | films, busts, camera wishes, `stagecam.js` | §8.4 | `stage_check`; each film looked at |
| 5 | **DRESS** | props, second pack, light in both areas | §4 | one colour, one light, one great thing in every room, in grey too |
| 5 | **BALANCE** (owns **sim.js**) | `enemies.js`, `gareth.js`, `p4_events.js` numbers | all | three difficulties; hand clock measured; Gareth's health never raised to stretch him |
| 5 | **AUDIT** (owns **index.js**, **storyhost.js**) | repairs, `chapter_audit --chapter 5` | all | four save shapes; helps 0 |
| — | **verifier: owner app 2 = the whole chapter** | | | release checks with piece 4 |

**Longer than they look:** IRON-RULES, HOLD, FORGE-B, part III played. They start first in their rounds.

**The cut version** (end of round 3; the same tables, chosen by `can:playAs.bran` = false). Bran is called, never played. It is built first and always kept.

| beat | full | cut |
|---|---|---|
| `ev6_loan` | `playAs` bran, `play_bran`, `bran_guard`, `walk_fire` | the hammer is lent all the same and he carries it; lesson `sun_mark` once more, objective `walk_fire_cut` 「브란의 방패 뒤로 불길을 지난다」 |
| the corridor | the shield in his own hand | four suns `cut_1` … `cut_4`, one AT each vent. Bran called there plants the shield, the fire splits, the hunter goes through behind him (box 110 × 200), walks on, calls him to the next one: free every time, never out of reach (230) outside a fire |
| `ev6_voice_1`, `ev6_loren`, `ev6_markus` | wake their groups; lessons `bran_ram`, `bran_push` | wake their groups by the same triggers, no lesson; the hunter fights them |
| `ev6_relief_loren`, `ev6_relief_markus` | bell or skill button of Bran | Bran called beside the kneeling man, as with the first four: the same `play.relief` |
| `ev6_dawn`, `fire_bones` | the last fire does not stop, six bones in it | not started, the bones are not there; the fourth fire breathes like the others |
| `ev6_corridor_end` | `playAs` kael | the same words; `playAs` finds the hunter already there |
| `ev6_handover` / `ev6_handover_cut` | Bran is played; 「카엘 공, 물러나 쉬시오.｜여긴 내 근무요.」 | the hunter gets up again and fights on; 「카엘 공, 내 뒤에 서시오.｜돌진은 내가 받겠소.」; objective `open_collar` stays |
| Gareth III | §6 | three charges met by the call; the wall of shields as a picture in the third |

**Stop rule for Bran played:** if after round 4 the hunter's seedrun differs, or a touch tester does not find him quicker than he looks, app 2 ships the cut version of the corridor and keeps him for the boss only (then `ev6_handover` teaches `bran_guard`, `bran_push` and `dawn_wall`).
**App size:** about 46 MB now; this chapter may weigh 10 MB (seven bodies 4.6, two packs 1.2, busts 0.7, music 2.0, sounds 0.4, clips 0.2).
**If the box runs short**, in this order: `road_dead` with both callers → `gap_bats` → Greta's own body (the innkeeper's built body tinted, bust as picture) → 디트 (then one stroke falls at 이안 with 5 → 4 told by two plates turning together) → `stair_armor` → rim fire → films `ditch_gap`, `collar_told`, `hammer_rings`. Never left out: the four deeds, the six relieved by name, the open pot, the shield under the axe, both halves of the oath, the post at the inn. (If `road_dead` falls, the lesson `wheel` goes back to `ev6_relief_bern`; if `collar_told` falls, the new pot still stands on the hearth.)

---|---|---|---|---|
| 1 | **STORY** | `data/p4_*.js`, `data/run.js`, `story_check`, `story_walk4` | §3, 8, 9, 10.2 | `story_check --piece 4` 0 errors; pieces 1 and 2 equal to their fixtures; all 86 sequences walked in Node |
| 1 | **WEST** | new `world/west.js`, `world/index.js`, `eshville.js` (one exit), `reach.js`, `env/fort.js` rows | §4.1, 4.3, 10.1 | `world_validate` in every state; ditch line; 60,000 |
| 1 | **IRON-RULES** (owns **sim.js**) | new `play/iron.js`, `play/movers.js`, `enemies.js` (two kinds), `forge_rules_test`, `balance3d` | §5.2, 5.3, 10.3 | seedrun equal; every rule a line; groups in the meter |
| 2 | **FORGE-A** | new `world/forge.js` (R1–R4, that night R1–R3, R7), `world/index.js` | §4.2 | all states; the look down ≤ 76,000 |
| 2 | **ENGINE** (owns **index.js**, **storyhost.js**) | `game/movers.js`, `duo.js`, `people.js`, `chapter.js`, `parts.js` | §8.1 to 257, 10.4, 11 | road to rail on foot, helps 0; cut saves |
| 2 | **GARETH** (owns **sim.js**) | new `play/gareth.js`, `play_bot`, `balance3d` | §6 | cut version inside 240–300 s; `naiveBot` stuck at 60 % |
| 2 | **SOUND** | `feel/*`, `game/ambience.js`, `assets/v2/audio` | §8.7, 10.7 | loudness ± 6 dB; the anvil counts 7 … 0 |
| 3 | **FORGE-B** | `world/forge.js` (R5–R7), `inn.js`, `world/index.js` | §4.2, 4.3 | all states; arena ≤ 46,000 |
| 3 | **HOLD** (owns **index.js**, **storyhost.js**) | the chain scene, anchor in both nights, inn, `game/films.js` | §8.1 from 257 on | the hold with thumb down, up, never touched; card `r4` reloaded |
| 3 | **CAST-FX** | `fx/presets.js`, `game/magic.js`, `game/cast.js`, chain smith and Greta when they are there | §10.6, 5 | every blow answered: strips; `magic_cost` |
| 3 | **UI** | `ui/*`, `title/pages.js`, map rows | §10.5, 8.5 | `screens_check`, `thumb_check` on both presets |
| — | **verifier; the CUT VERSION stands: owner app 1** | | | whole chapter helps 0, page errors 0 |
| 4 | **BRAN-SWAP** (owns **index.js**, **storyhost.js**) | corridor and part III played, `ui/pad.js` | §6, 7.3 | swap ≤ 0.6 s; saves as Bran |
| 4 | **DAWN** | the great blow's picture, `fx/*`, `play/bran.js` | §7.4 | the picture on the Fold; fallback; `magic_cost` |
| 4 | **STAGE** | films, busts, camera wishes, `stagecam.js` | §8.4 | `stage_check`; each film looked at |
| 5 | **DRESS** | props, second pack, light in both areas | §4 | one colour, one light, one great thing in every room, in grey too |
| 5 | **BALANCE** (owns **sim.js**) | `enemies.js`, `gareth.js`, `p4_events.js` numbers | all | three difficulties; hand clock measured |
| 5 | **AUDIT** (owns **index.js**, **storyhost.js**) | repairs, `chapter_audit --chapter 5` | all | four save shapes; helps 0 |
| — | **verifier: owner app 2 = the whole chapter** | | | release checks with piece 4 |

**The cut version, in one place** (end of round 3). Bran is called, never played. Corridor: the hunter walks behind Bran called onto a line of three half suns between the vents (temporary suns `cut_1`…`cut_3`, only while `can:playAs` is false); Loren and Markus are relieved by the call. Hammer: lent by the same scene, Bran carries it. Gareth: §6, last bullet but one. Great blow: the picture's fallback in the third charge. Banners `play_*`, lessons `bran_guard`, `bran_ram`, `bran_push`, `dawn_wall`, objective `bran_captain` are not shown; `walk_fire` stays.
**Stop rule for Bran played:** if after round 4 the hunter's seedrun differs, or a touch tester does not find him quicker than he looks, app 2 ships the cut version of the corridor and keeps him for the boss only.
**App size:** about 46 MB now; this chapter may weigh 10 MB (seven bodies 4.6, two packs 1.2, busts 0.7, music 2.0, sounds 0.4, clips 0.2).
**If the box runs short**, in this order: `road_dead` with both callers → `gap_bats` → Greta's own body (the innkeeper's built body tinted, bust as picture) → 디트 (then one stroke falls at 이안 with 5 → 4 told by two plates turning together) → `stair_armor` → rim fire → films `ditch_gap`, `collar_told`, `hammer_rings`. Never left out: the four deeds, the six relieved by name, the open pot, the shield under the axe, both halves of the oath, the post at the inn.

---

## 13. Blanks, questions, departures

### 13.1 What stays a blank (on purpose)

- Where the burning chain went and whether the smith lived. The order's fall every hundred years, ten years before the red moon: said, not explained. Why Gareth knelt he says himself (the lives of his men, and the count broke his word); what else the count asked of him is not said.
- Bran's three captains before Gareth; Gawain; the northern gale (last sound of the chapter).
- Greta's horse. The player may notice the empty stall with a name board.

### 13.2 Questions for the owner (new; the default is built)

| # | question | default |
|---|---|---|
| 1 | May the screen say 5장? In the outline it is the sixth chapter (that the sluice is left out is decided: README, 12-24) | yes |
| 2 | New names: 오스빈, 롤프, 이안, 디트, 베른, 그레타 | as written |
| 3 | Bran carries no sword: shield and a borrowed hammer | yes |
| 4 | Something may be **shown** to a man of 1697 though nobody can tell him | yes, once |
| 5 | Hadwin I's end stays open | yes |
| 6 | Bran is played in two places only, by estimate 3–4 minutes in all | yes; more in the next chapter |
| 7 | The fight with Gareth takes about three minutes, not four or five | yes; brisk, as with the bride |

### 13.3 Where this sheet departs from the frame, and why

| # | the frame | this sheet | why |
|---|---|---|---|
| 1 | R4 opens on R2's far side; the bell stands on the near side | the rail lies 150 higher: he drops down to the bell, and can only come up by the scale room or, after X3, by the whip | he must reach the bell for X3 without a third way; a ledge of 90 is climbed by a jump, 125 is not (measured) |
| 2 | Bran under a falling gate, place open | the gate stands in R3's north wall, facing the camera | a gate on a side wall is seen edge-on |
| 3 | the whole oath growled by Bran at the gate, before Osvin's half | kept, and the hunter notes 「뒷줄이 있었다」 | the answer in X4 must be known from the other night |
| 4 | horse in a road fight (first to be cut) | not in the sheet | it stands first on the frame's own cutting list and needs a new body |
| 5 | free pushing of things | leans only: two, both 0.6 s, then they slide alone | one rule less; nothing can be pushed into a corner |
| 6 | Hadwin's ember handed to Hadwin I | he only sees it; the pot goes home | paradox (3) |
| 7 | hub bell and way bells all travel | only ranch and yard | travel into a locked house would skip the gate |
| 8 | seven plates, seventh = Bran's | his plate is turned by nobody; it is still name side out at the end | he is still on duty until the inn |
| 9 | Gareth falls dead of his wounds | he bows and is sent by the knell, as the two queens | one law for every boss |
| 10 | about sixty KB for the sheet | about 190 KB, still less than piece 2's | the ids block and the beats with every spoken line are more than sixty alone; the prose is about eighty |
| 11 | Gareth 4–5 minutes | 170–210 s | the owner wants it brisk; 5,200 health gives about that; more minutes would only be more health |
| 12 | the great blow first in Gareth's third charge | first at the end of the corridor, again in the third charge | the owner: 「화려한 필살기는 나중에 습득하는거야?」; and a boss asks what is known |
| 13 | corridor 5 min, Gareth III 2 | 2–2.5 and 1–1.5, by estimate | 1,700 px and three short fights are not five minutes |
| 14 | five corpses, four corpses … in 1697 | bones and bats, a mage, a grave armour among them | PIECE2's own finding: the same foe again |

---

## 14. What the three readers found, and the answer to every finding

`yes` = taken in, with the place. `part` = taken in with the change named. `no` = refused, with the reason. Notes: `tools/v2/workflows/piece4/read_story.md`, `read_build.md`, `read_play.md`.

**Story** (`read_story.md`)

| # | finding, short | answer |
|---|---|---|
| S1 | old listeners talk over the pot, the hammer and the inn; the man himself gives no pot | yes: overlay on three old rows and one answer to a press, §10.2; `ev6_pot_talk`, `ev6_hammer_talk`, `ev6_smithy_wait` |
| S2 | 1697 knows of the fire of 1787 | yes: `ev6_slab_ready`, `ev6_talk_elise`, letter `ditch`, §3; tonight's chronicle keeps 「두 번」 |
| S3 | Bran knows a name nobody told him | yes: `ev6_bran_seat` as proposed |
| S4 | the captain is never relieved in words | yes: 「단장님. …교대입니다.」 opens `ev6_gareth_sent` |
| S5 | the player does not know that the smith cannot be saved | yes: `ev6_open` as proposed; it has seven pages, one over the frame's six, because it carries the rule of the whole chapter |
| S6 | 「종이 울려서」 twice | yes: only in `ev6_chain_talk`; `ev6_chain` ends on 「그 불은….」 and the bell |
| S7 | the lesson `let_go` tells the film and hides the price | yes: new text, shown after his last line |
| S8 | the son vanishes and closes the grip errand | yes: he stays for good, two new things to say, §4.3, 5.6, 8.3 |
| S9 | two pots, one seen; tonight's is never given back | yes: `collar_told`, `ember_shown`, `ev6_oath`, `ev6_hammer`, `gone` text |
| S10 | Gareth against the letter; why he knelt | yes: `ev6_gareth_kneel` |
| S11 | Edmund still stands at the tavern | part: he is gone (§4.3), the door line is `door.inn.cold`; the proposed word for the soup pot is not in the shipped fonts, so 「남은 수프」 stands there |
| S12 | the hunter must have heard the voice | yes: `ev6_corridor_end`, in the cut version too |
| S13 | the clasp explained before the enemy | yes: moved to `ev6_cool`; `ev6_captain` ends on Bran |
| S14 | 「앉을 사람이 있을 겁니다」 tells the future | yes: 「…누가 앉아도 편하겠습니다.」, and Osvin's answer fitted to it |
| S15 | 「자루가 닳았구려」 against §3 | yes: 「…백 년 된 쇠에 녹이 없구려.」 |
| S16 | the inn: names nobody heard; no news afterwards | yes: `ev6_inn_night`, two new talks in §8.3 |
| S17 | written things are signs, without quotes | yes: speaker 글씨 by `tables.names`; the tool knows that key already |
| S18 | four lines out of voice | yes: loan, gate, oath, anchor |
| S19 | owner page: question 1, credits without a number | yes: both; the numbers are of today, after the list was struck |
| S20 | chronicle, 「died」, Greta | yes: all three |

**Build** (`read_build.md`)

| # | finding, short | answer |
|---|---|---|
| B1 | dead end in the forge of 1697 after the slab | yes: `shutIf` on `west_past/to_forge`, `stair_wait`, `story_walk4` |
| B2 | X3 can start inside X2 | yes: conditions of `ev6_chain_talk`, `ev6_loan`, `ev6_breathes`, `ev6_rail` |
| B3 | the hold can be lost | yes: `ev6_let_go` is run by `ev6_chain` and sets the flag; §11.3 has one rule |
| B4 | the cut version has no switch, its suns shelter nobody | yes: `can:playAs.bran`, four suns at the vents, table in §12 |
| B5 | Bran's level overwrites Sera's | yes: §10.2, 10.3, `callLvs.bran` |
| B6 | two 롤프; no row for the empty armours | yes: column "stands while", six parts `empty_<id>` |
| B7 | `group.clear` for one who kneels | yes: §10.3, `play.backToPost` |
| B8 | the price of a relief | yes: free, as built |
| B9 | foes that go for somebody else | yes: `sim.guests`, with the fallback |
| B10 | the slab slides along the ditch | part: axis z+, but start z 2050 and run 330, because the ditch is 360 wide now (P3) |
| B11 | throwing Gareth back is built otherwise | part: the built act; the tip quotes one button, because a panel follows one |
| B12 | `duo.js` holds one row an area | yes: a list with `from` and `until` |
| B13 | flames without numbers | part: his numbers; the vents stand at z 1000, 1330, 1720, 2150 so that none burns in the mouth |
| B14 | nobody owns `sim.js` and `gareth.js` in rounds 3 and 4 | yes: HOLD, BRAN-SWAP |
| B15 | IRON-RULES is two lanes | yes: FIRE-RULES in round 2 owns `sim.js`; GARETH hands it his hook lines |
| B16 | no mending before app 1 | yes: round 3½ |
| B17 | the generation list is behind | yes: 33 credits struck, 46.25 left |
| B18 | 「닻종」 is a dead button | yes: `ev6_anchor_dull`, and `ev6_anchor_wait` for that night; crossing beats "not once"; the spot goes after `p4_forge_rung` |
| B19 | roster plates, `scale_e`, `oath_answer`, grates | yes: six parts, a pad, `showActor`, the passage belongs to `hub` and is 300 wide |

**Play** (`read_play.md`)

| # | finding, short | answer |
|---|---|---|
| P1 | X3 can begin before Bran is free | yes: with B2 |
| P2 | a trap after the slab | yes: with B1; both leans have `when`; the notice is B1's, which says what to do |
| P3 | three edges do not hold | part: ditch 360, rail +150, plate end +140; the hole stays 300, because no jump lands on +150 however far it carries; `reach.js` must prove it with the roll |
| P4 | the heart scene fights the thumb | yes: seven steps in §10.4; the release counts after 「그 불은….」 and the bell, because S6 took the line he names |
| P5 | the splendid power comes at minute 286 | yes: at the corridor's end, N8 at 275.3, `fire_bones` |
| P6 | Bran's lessons in the wrong order | yes: ram on five bones, throw-back at 로렌 |
| P7 | the relief changes its button | yes: both buttons relieve and say 「교대」 |
| P8 | Gareth looks as if blows did nothing | yes: 100 % at the stuck axe and the knee, an answer to every blow, cracks in the lock, §6 |
| P9 | no cell after a fall | yes: free on suns and reliefs, 2 cells at R6, first charge waits for a cell |
| P10 | `bran_push` describes another act | yes: with B11 |
| P11 | the boss aim is too long | yes: 170–210 s, health stays; the frame's 4–5 minutes are left (§13.3, 11) |
| P12 | the cut version contradicts itself | yes: all four points |
| P13 | grates walked five times | yes: still for good with `p4_seat_stone`; row in §2.2 |
| P14 | the first call in an empty room | yes: `coal_bones` |
| P15 | the wheel taught where it is useless | yes: `ev6_road_dead` with fog and gap; one line in §12 if that fight falls |
| P16 | the same foe again | yes: `side_dead`, `forge_dead`, `door_dead` |
| P17 | Bran is played less than claimed | yes: true estimate in §7.3, 13.2 and to the owner; measured in round 4 |
| P18 | where he is lost | yes: objective `chain_to_past`, shot `bell_below` |

**What the readers said must survive** stands unchanged: the relief with breath, name, plate and stroke; the open pot and the laugh; the oath in halves; 「푹 자고 왔소」 and the player on Bran's post; the shield under the axe in the same second; problem tonight first; the cut captain built first; sign, answer, trace.
