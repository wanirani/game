
---

## 10. Contracts — to be copied into the zone notes by the first lane of each zone

Numbers are free on 2026-12-24 (the check fails when one is taken: use the next and change it here). Round 0 builds the ally, the kit table, the wheel and the iron skins now; where its report and a line here differ in a **name**, the built name wins and is changed here.

### 10.1 → `docs/v2/AREA_FORMAT.md` §18 — "PIECE 4: things that move, plates, suns, breathing fire" (WORLD)

- Five optional lists on an area (absent = `[]`): `leans [{ id, x, z, w, d, axis, run, secs, flag }]` · `suns [{ id, x, z, r, does }]` · `plates [{ id, ids, hold, flag }]` · `grates [{ id, x, z, w, up, warn, down, dmg }]` · `flames [{ id, x0, x1, z0, z1, on, off, warn, when }]`; `stillFires [{ id, x, z, w, d, flag }]` is a changing part with a bell hook (`thaw` when a ring reaches it). Rows in `ids`.
- **Moving solids.** A lean slides its own box: while it moves the box is solid at its present place, never over the hero (it pushes him along at its own speed), and after the flag it stands in `to` in both nights. The bridge slab is floor, not wall: `floorAt` reads it by flag.
- **Exits and hot spots** may carry `shutIf: [[condition, …], …]` and `says: '<toast>'`: shut while every condition of one row holds (flags, `!`, `done:`), read at the moment he touches it, never stored. Four users: the west gate, the hub bell in both nights, the way up from `forge_past`. So nobody can leave 1697 between a deed begun and the deed done, or cross before he has seen the problem. The map's travel obeys the same row. Without `p4_open` the old exit row `to_west` stays letter for letter.
- **Fog** (`lightables` kind `fog`): solid until lit, now with a picture (§10.6).
- **Validator:** the ditch cannot be jumped (reach + 40 px short); every sun, plate and lean on reached ground; a flame never lies on a spawn, a candle or a talk spot; no grate over the only lane. States: every flag of `ids.areaFlags`, in the order of play and all at once.
- **Budgets:** 60,000 a view at the first build, never over 76,000; 42 draws; own prop pack 1024 × 512; an area at most 110 MB. `forge_now` in chunks: R7 is not in the world while he is in R1, R3, R4, R5; the hub's look down uses R7's far list (≤ 14,000).

### 10.2 → `docs/v2/DATA_FORMAT.md` §16 — "PIECE 4: tables, steps, conditions" (STORY)

- `p4_*` tables from this sheet by `piece2_tables.mjs --piece 4`; `p4_events.js` by hand from §8.1. `makeStory(1)` and `(2)` stay byte-equal to their fixtures.
- **New steps:** `hold { who, by, max, until }` (the player's button is a hold; ends with `play.letGo`) · `heldBy { who }` (a person holds the hunter by the belt: he cannot walk) · `reliefTell { id }` (turns the plate, plays the strokes that are left). `playAs`, `caller`, `callLevel` as built; `caller` now **adds** to the list.
- **Strokes** are derived: `7 − (number of the six *_sent flags set) `, 0 while `done:ev6_captain`. The world's sound reads that, nobody stores it.
- **Knights table** `ids.knights`: order, prop, flag, post, strokes left. The kind `ember_knight` is one; the row gives name, prop and manner.
- **Map bells:** a place is not an area here (`ranch` and `fort` are both `west`). `MAP.bells` rows need `area` and their own `place`: `piece2_tables.mjs` writes neither for piece 4 today (it takes the place from the area). First job of the STORY lane: `area: b.area, place: b.place ?? …` in the tool, and `_travel` uses `area` when it stands there; piece 2's rows stay as they are.
- `GROWTH.candles` lists the flags that give a candle. `flags.world / quiet` as marked.
- The guard of every `ev6_*` listener that could match earlier is `p4_open` or `inn_night_1`.

### 10.3 → `docs/v2/PLAY_API.md` §21 — "PIECE 4: the ally, the kit table, movers, flames, the clasp" (PLAY)

- **Events, one plain object each** (fields in `ids.playEvents`): `light` (exists) · `lean` · `thaw` · `hookHeld` · `glowHit` · `heat` · `ally { who, how: 'land' | 'sun' | 'relief' | 'haul', id }` · `relief { id, n }` (n = how many are relieved) · `plates` · `wheel` · `stroke` · `letGo` · `gustHeld` · `ram` · `clasp { id, n }` · `rays { n }`.
- **Hooks in a kind's row:** `onGuard(sim, e, atk, who)` where a blow gets its answer, `who` = `'hero' | 'ally'`; `onHaul(sim, e)` when a hook is caught; `kneel: { secs, relief: true }`. `sim.relief(sim, hero)`, `sim.onMark(id)`.
- **Iron** (`play/iron.js`, new): `heat 0…1` per foe; damage factor 0.4 → 1.3; sources: own wind-up, bell, parry, Bran, wall. One number a foe, no objects.
- **Movers** (`play/movers.js`, new): leans, plates, grates, flames as flat rows made at `new Sim`; without the lists nothing runs and the rules are bit-equal (`play_seedrun --against`).
- **White heat** (`heat`): the anvil's own small clock: glow 1.4 s in every 3.2 s; a blow outside it only rings dull and costs nothing. It waits while foes stand within 300.
- **Strokes of the smith** (`stroke`): he strikes when the room has been clear for 1.0 s, or 22 s after his last stroke with a smith held at arm's length; he cannot be hurt, only hindered: a foe that reaches him stops him.
- **Gareth** in `play/gareth.js`; **Bran** in `play/bran.js` (round 0); his great blow in a table of its own, never in the hunter's `ult` rows. A captain's kneel uses the queens' helper with `rises: false`.
- Proofs: `play_rules_test`, `play_seedrun`, `bran_rules_test`, `call_rules_test`, `balance3d` + 21 groups; new `forge_rules_test.mjs` for movers, flames, iron, clasp.

### 10.4 → `docs/v2/ENGINE_API.md` §16 — "PIECE 4: drawing what moves, the hold, Bran in the world" (ENGINE)

- `game/movers.js` (new) draws leans, grates, plates and the slab as dynamic parts; `parts.js` unchanged. `game/allyshow.js` (round 0) draws the called Bran; a person `bran` of the story is hidden while the ally or the played Bran is on.
- **The hold:** story step `hold` gives the attack button to the scene: pressed = whip taut from his hand to the smith's wrist (the built whip, line pose), both slide 40 px in 6 s; released = `letGo`. Without a touch for 1.5 s from the start the hold counts as taken (nobody loses the scene by resting the thumb).
- **Bran seated:** pose `sit_idle` with the shield across the knees, seat height 46 from the stone.
- `duo.js` table gets `forge_now` (corridor: the hunter waits at `rail`, comes after when the fire is out; arena: he sits by the pillar).
- **Falling helm:** `p_gareth_helm` leaves the head bone at a marked frame of `bare_face` and lies on the floor from then on.
- **Travel:** the map's bells ranch and yard; no way out of `forge_now` by map while `captain` is awake.
- Fallback for a phone under strain: R7 without rim fire particles, the dawn wall as its fallback.

### 10.5 → `docs/v2/UI_API.md` §12 — "PIECE 4: the wheel, Bran's pad, the strokes" (UI)

- Wheel and second face as §7.2 (`ui/wheel.js`). Each half disc at least 76 px, clear of the edge on `fold_open` and `phone2`.
- **Bran's pad:** six words of `screens.played.bran`; the sun of five rays round the great-blow button instead of the moon; no gauge of cells.
- **The strokes:** no counter on the screen. The roster stone and the ear tell; for players without sound seven small marks stand under the objective while the hunter is in `forge_now`, one grey for each brother relieved.
- Boss bar with the square lock; `clasp` runs as a thin bright line under the bar.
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
- **In the chain scene** (between `guard_smith` and `p4_chain_cut`): back to the start of the room, three waves again. **After `p4_chain_cut` without `done:ev6_let_go`:** the hold starts again (never a state in which the smith is lost without the pot). The host starts `ev6_let_go` by itself when the area `forge_past` is entered in that state.
- **As Bran in the corridor:** he starts again as Bran at the last relieved brother (`playAs` is stored as today). **Bran in the arena:** at 25 %.
- **At the anchor between X4's two halves:** `p4_osvin_rung` decides.
- `old_hammer` and `ember_pot` are items; `gone` texts as in §9.

### 11.4 Frozen from the first owner app on

Ids of areas, flags, items, chronicle, objectives, sequences; spawn names; bell ids; the ending `r4`. Texts, numbers, positions may change.

---

## 12. The order of work

Round 0 (running): SWITCH, BRAN, CALL, BODIES, IRON. Then five rounds; one owner each for `play/sim.js`, `game/index.js`, `game/storyhost.js` in a round (**bold**). New systems in new files. Every round ends with a verifier who walks on foot by touch from chapter 4's card as far as the build goes, and three pictures looked at large.

| round | lane | files | needs | proof |
|---|---|---|---|---|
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

- Where the burning chain went and whether the smith lived. The order's fall every hundred years, ten years before the red moon: said, not explained. Why Gareth was offered terms: the chronicle only says that the count did not keep them.
- Bran's three captains before Gareth; Gawain; the northern gale (last sound of the chapter).
- Greta's horse. The player may notice the empty stall with a name board.

### 13.2 Questions for the owner (new; the default is built)

| # | question | default |
|---|---|---|
| 1 | The chapter is called 5장, though the sluice of chapter 4 in the outline is not built | yes; the sluice becomes a side story later |
| 2 | New names: 오스빈, 롤프, 이안, 디트, 베른, 그레타 | as written |
| 3 | Bran carries no sword: shield and a borrowed hammer | yes |
| 4 | Something may be **shown** to a man of 1697 though nobody can tell him | yes, once |
| 5 | Hadwin I's end stays open | yes |
| 6 | Bran is played in two places only (5 and 2 minutes) | yes; more in the next chapter |

### 13.3 Where this sheet departs from the frame, and why

| # | the frame | this sheet | why |
|---|---|---|---|
| 1 | R4 opens on R2's far side; the bell stands on the near side | the rail lies 60 higher: he drops down to the bell, and can only come up by the scale room or, after X3, by the whip | he must reach the bell for X3 without a third way |
| 2 | Bran under a falling gate, place open | the gate stands in R3's north wall, facing the camera | a gate on a side wall is seen edge-on |
| 3 | the whole oath growled by Bran at the gate, before Osvin's half | kept, and the hunter notes 「뒷줄이 있었다」 | the answer in X4 must be known from the other night |
| 4 | horse in a road fight (first to be cut) | not in the sheet | it stands first on the frame's own cutting list and needs a new body |
| 5 | free pushing of things | leans only: two, both 0.6 s, then they slide alone | one rule less; nothing can be pushed into a corner |
| 6 | Hadwin's ember handed to Hadwin I | he only sees it; the pot goes home | paradox (3) |
| 7 | hub bell and way bells all travel | only ranch and yard | travel into a locked house would skip the gate |
| 8 | seven plates, seventh = Bran's | his plate is turned by nobody; it is still name side out at the end | he is still on duty until the inn |
| 9 | Gareth falls dead of his wounds | he bows and is sent by the knell, as the two queens | one law for every boss |
| 10 | about sixty KB for the sheet | about 150 KB, a quarter less than piece 2's | the ids block (48) and the beats with every spoken line (39) are more than sixty alone; the prose is about sixty |

---

## 14. What the readers found, and the answer to every finding

(empty: the readers write here)
