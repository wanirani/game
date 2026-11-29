# PIECE 2 — the chapter sheet of 「장미 수녀원」 (GDD chapter 4, dungeon ②, the mirror anchor, Sera)

Written 2026-11-29/30 by unit U0 of `docs/v2/plans/plan_piece2.md`. English for the lanes; every word the player sees is Korean and stands in 「 」, in the `ids` block (§9) or in a fenced block marked `ko`.
What binds, in this order: `README.md` §2 (the row of 2026-11-30: the owner's answers "권장안") > `GDD.md` > this sheet > the plan. The plan's 35 corrections by its second reader are taken in; where this sheet departs from the plan it says so (§13.3).
Checked by `node tools/v2/piece2_sheet_check.mjs` (about a second, no browser, reads `src/` only): ids against the live tables, widths, the minute table's own rules, flags, fonts. Run it after every edit of this file.
**This sheet edits no other document.** The paragraphs a zone must copy into its own note are in §10.

---

## 1. What piece 2 is

1. One chapter: GDD chapter 4, act 2 「종소리가 닿는 곳」. Story clock **120 → 210**, about 90 minutes.
2. The bell is heard as far as the Rose Convent. Behind the graveyard a road climbs to a gorge; tonight the bridge is gone, in 1697 it stands.
3. The hunter rings the road bell before the bridge, crosses the bridge of 1697, **hangs** a road bell beyond it, and holds the convent gate with Sister Agnes and her six sisters on the eve of their climb to the castle.
4. Tonight the same house is dungeon ②, the mirror anchor: blood thorns, mirrors that show the other night, the convent's old dead, the bride's mirror maids, the first 「멈춘 자리」, and the boss **Elsebeth**.
5. **Every problem of tonight's house is solved by a deed in 1697** (§3): a floor that has fallen, a wind that kills the prayer candles, an empty glass case, mirror shutters that keep the light out, an anchor bell that will not ring.
6. Sera walks the dungeon with him at lantern stands; in the chapel she takes the lantern Agnes left 「뒤에 올 수녀에게」 and **the player plays her**: the seven candles are her stretch, and so is the end of the fight with Elsebeth (GDD line 277; built last, cut = the same rooms with calls).
7. Elsebeth is sent tonight by a knell. Camilla speaks her one line from a window.
8. The anchor bell is rung once by Agnes in 1697 and once by Sera tonight. **Sera joins**; the moon tilts a second cell; a candle; the bell circle widens by a third rim (불탄 목장 · 요새 터).
9. The piece ends at the table of the Black Cat inn, in a small new room, with the first 「여관의 밤」 (the hunter and Sera, newly written, §8.3).
10. At its head stands the whip's first 「백 년 벼림」 (damage × 1.15), a short errand through the forge of 1697 that can also be done later.

### 1.1 Scope list (the shape of GDD §9.2 — only this is built)

| Group | Content | Count |
|---|---|---|
| **Places** | 수녀원 언덕 `rosehill_now / _past` (lane · gorge · rose wall) · 장미 수녀원 `convent_now / _past` = dungeon ②, 8 rooms · 흑묘 여관 안 `inn_now` (one room) · a side gate in the graveyard's east wall (both nights) · 3 plague dead more on 1697's main street (no geometry) | 2 places × two nights + 1 room + 1 gate |
| **Played 3D characters** | the hunter; **Sera** (staff, roll, jump, her lantern) in the chapel and at the boss's end — built last | 1 + 1 (test) |
| **Speaking 3D people** | new models: Agnes, the sisters (one shared body, six tints), Elsebeth (young), Elsebeth (her true age — a second model), Camilla. Returning: Sera, Elise, Alberto, Marta, Hadwin, Hadwin I, Lotte, Edmund, Rook | 5 new models |
| **Enemies** | new: 유령 수녀 `ghost_nun`, 거울 시녀 `mirror_maid`. Reused: skeleton soldier, skeleton mage, bat, gravekeeper armour (tonight); plague corpse, bat, one mirror maid (1697) | 2 new kinds |
| **Not enemies** | the stopped figures of the first 「멈춘 자리」 (seven, the shared nun body in a standing red) | 1 rule |
| **Boss** | 엘제베트 `elsebeth`, two looks, in the mirror room tonight | 1 |
| **Dungeon** | 장미 수녀원 — 8 rooms, 5 bell marks of 8 (7 in the whole chapter), 3 room bells + the anchor bell | 1 |
| **Tools and skills** | the call given a body and three more deeds (thorns, candles, mirrors; `fog` in the contract, placed nowhere yet), lantern stands (free call), call levels 1–3, mirrors as still pictures of the other night, wind from that night's shutters, the stopped place (echo only), the anchor bell in both nights, the keeping table a second time (iron shutters; 받침돌 / 받침목), the first tempering, the resonance gauge growing with road bells | — |
| **Cuts (all inside the game picture)** | ① the broken bridge ② the bell on the far post ③ Agnes at the gate ④ the glass case ⑤ the long table stopped in red ⑥ Elsebeth before four mirrors ⑦ Camilla at the window ⑧ the anchor bell in two nights ⑨ the third rim; reused: the hundred years in three seconds, the table | 9 new shots |
| **Screens** | no new full screen. Extended: the map's third rim and the bridge bell, the caller's bust with pips on the skill button, the inn's list of inn nights, the ending card of `r2`, chapter 1's card closing into play | 5 extensions |
| **Music** | v1 recordings only: `hill_now` s02 · `hill_past` hub · `convent_now` s11 · `convent_past` story · `boss_bride` boss2 · inn `table_warm` · anchor `dawn_bell` | 0 new recordings (3 more v1 tracks shipped) |
| **Generation** | at most 360 credits for the whole piece (pictures `gpt_image_2_5`, 3D `generate_3d`); requests in `/tmp/claude-0/v2/piece2/gen_requests.json` (sum 337) | cap 360 |

**A blank until a later piece** (§13.1): 잠긴 수문 (piece 3), 불탄 목장 · 요새 터 (names on the map), the inside of 1697's tavern, the wheel for choosing whom to call, anything for the lantern in the old places, the fog path under the gorge, the six sisters' names, the back verse of Agnes's prayer.

---

## 2. The minute table (story clock 120 → 210)

Rules the table must pass (GDD line 343; the check enforces them): **no stretch without a fight longer than 5 minutes**, and **about one new thing per ten minutes** — at most 9 in these 90. A fight is written `@from–to` in story minutes. The route is the recommended one; the head's errand (rows 1–2) may be done later.

| min | place · night | the player does | new (N#) | fight | story beats | flags set |
|---|---|---|---|---|---|---|
| 120–122 | 에슈빌 · tonight | chapter 1's card closes into play. Elise's bell letter (the road bell before the bridge hangs in both nights; the smith of that night ages iron). Sera leaves by the pilgrims' fog path. He rings the big bell | — | — | `ev4_open` | `p2_open` |
| 122–127 | 에슈빌 · 1697 → tonight | the night has deepened: three plague dead on the main street. He **leaves** an order with Hadwin I (iron for the whip's grip, his name on the slip this time), crosses back; Hadwin waits at the bell with the chest: the first 「백 년 벼림」 | N1: 백 년 벼림 (damage × 1.15) | @122.5–124.5 `st_deep` 3 plague dead | `ev4_deep_street` `ev4_order` `ev4_temper_home` | `whip_left` `whip_tempered` |
| 127–135 | 묘지 옆문 → 수녀원 언덕 · tonight | the side gate stands open. The back road: ghost nuns sob unseen (the echo shows them — a known rule, a new face), bones at the bend, bats over the gorge. The bridge is gone; beyond it an empty bell post. A road bell on this side | — | @129–131 `hill_ghosts` 3 ghost nuns · @132–134 `hill_bend` 2 soldiers + 1 mage, `gorge_bats` 4 | `ev4_side_gate` `ev4_hill_enter` `ev4_hill_ghosts` `ev4_gorge` | — |
| 135–140 | 수녀원 언덕 · 1697 | **crossing 1** at the road bell: harvest light, the bridge stands. The sister on watch gives him a road bell. Plague dead on the bridge. He **hangs** the bell on the far post | — | @136–137.5 `hill_corpses` 3 plague dead | `ev4_hill_past` `ev4_bridge_mid` `ev4_hang` | `bridge_bell` |
| 140–146 | 장미 담장 · 앞뜰 · 1697 | plague dead press on the convent gate; he holds it with the sisters on the wall. Agnes knows the traveller of Edmund's table. The court: a house packing for the road. **Crossing 2** at the bell he hung | — | @140.5–143.5 `gate_corpses` 5 plague dead, two waves | `ev4_gate_press` `ev4_gate_held` `ev4_court_past` | `gate_held` `met_agnes` |
| 146–153 | 장미 담장 · 앞뜰 · tonight | the hundred years in three seconds: the rusted bell, the rose wall. The dead of that gate rise as bones. Sera comes out of the fog. In the court a hedge of blood thorns: at the lantern stand her light parts it. Bats burst from the well | N2: 등불이 가시를 걷는다 (lantern stand, free call) | @146.5–148 `wall_bones` 3 soldiers · @151–152.5 `court_well` 5 bats + 1 mage | `ev4_wall_now` `ev4_sera_wall` `ev4_court_now` `ev4_hedge` `ev4_hedge_open` `ev4_court_well` | `sera_convent` `thorn_court` |
| 153–160 | 회랑 · tonight | the fight room of the front half: the convent's old dead and two bones, Sera at the stand. Then the corridor: its floor has fallen in; the mirror above the hole shows the same floor whole, in candle light | N3: 거울 읽기 (a mirror shows the same place in the other night) | @153.5–157.5 `cloister` 3 ghost nuns + 2 soldiers | `ev4_cloister` `ev4_cloister_clear` `ev4_corridor_gap` | — |
| 160–165 | 거울 복도 · 1697 | **crossing 3** at the cloister bell: he walks the whole floor of that night. The sick room's door gives way: those who died tonight have risen. Further on the night grille is locked — the mirror beside it shows it lying rusted tonight. **Crossing 4** at the corridor bell | — | @161.5–163.5 `ward_dead` 4 plague dead | `ev4_cloister_past` `ev4_ward_burst` `ev4_ward_clear` `ev4_grille` | — |
| 165–172 | 거울 복도 동쪽 · 예배당 · tonight | two mirror maids step out of the glass; a mirror Sera's light has touched refuses them. The chapel: seven prayer candles. A called light catches one — a gust takes it. The iron shutters have stood open for a hundred years; the glass case on the side altar is empty | N4: 거울에 등불을 비춘다 (@166) · N5: 초와 바람 (@170.5) | @165.5–168 `corridor_maids` 2 mirror maids | `ev4_corridor_east` `ev4_maid_refused` `ev4_maids_clear` `ev4_chapel_wind` `ev4_blown` | — |
| 172–179 | 예배당 · 긴 식탁의 방 · 거울 방 · 1697 | **crossing 5** at the chapel bell: the red moon's bats pour in through the open shutters; he **closes** both. Agnes leaves her lantern: he sets it into the glass case. The six at the long table. In the mirror room he **props** the heavy shutters open for the anchor rite — 받침돌 or 받침목 — and a maid steps out of the opened glass | — | @172.5–175 `chapel_bats_n` + `chapel_bats_s` 8 bats · @178–179 `mirror_maid_past` 1 mirror maid | `ev4_chapel_bats` `ev4_shutter_n` `ev4_shutter_s` `ev4_shutters_done` `ev4_case_past` `ev4_table_past` `ev4_prop` `ev4_maid_past_clear` | `shutter_n` `shutter_s` `lantern_left` `prop_stone` or `prop_wood` |
| 179–188 | 예배당 · tonight — **Sera** | **crossing 6**: the shutters have rusted shut, the wind is a draught, the lantern waits in the glass. Sera takes it and **the player is Sera**: she lights the seven candles while the old dead come in two waves and a draught crosses three candles. The seventh opens the inner door; the player is the hunter again, at the west door, with three left | N6: 세라를 직접 움직인다 (@180.5) | @181–183 `chapel_weep_1` 3 ghost nuns · @184.5–186.5 `chapel_weep_2` 3 ghost nuns · @187–188 `chapel_door` 2 ghost nuns + 1 soldier | `ev4_chapel_changed` `ev4_case_now` `ev4_candles_4` `ev4_candles_lit` `ev4_chapel_door_clear` | `lantern_found` `candles_lit` `sera_walked` |
| 188–194.5 | 긴 식탁의 방 (멈춘 자리) · 문 앞 · tonight | the long table of that night stands in the air, red and still: seven figures. Blows pass through; a short ring of the bell lets them move on, one by one. Before the last door an empty armour keeps watch; then the rest candle and Sera's bread | N7: 멈춘 자리 — 종을 짧게 (@189.5) | @191.5–193 `door_guard` 1 gravekeeper armour | `ev4_stilled_enter` `ev4_stilled_hit` `ev4_stilled_free` `ev4_door_guard` `ev4_door_rest` | `stilled_freed` |
| 194.5–205 | 거울 방 · tonight | **Elsebeth** (§6). The shutters stand open on the stone he set: Sera's light reaches the four mirrors, her true age shows; the last waltz; at the end thorns bind the hunter and **the player is Sera** until her light has stood on Elsebeth twice; the knell. Camilla at the window | — (the exam of N4 and N6) | @194.5–205 `bride` Elsebeth | `ev4_bride_intro` `ev4_bride_refusal` `ev4_bride_face` `ev4_bride_bind` `ev4_bride_unbind` `ev4_bride_kneel` `ev4_bride_sent` | `mirrors_lit` `elsebeth_knelt` `elsebeth_sent` |
| 205–208 | 거울 방 · 1697 → tonight | tonight's anchor bell is mute. **Crossing 7** at the anchor bell: Agnes and her six, packs on their backs; his warning is covered by the bell she rings. **Crossing 8**: tonight Sera says the first verse and answers. She joins: moon 2, a candle, the third rim | N8: 닻종을 두 밤에서 울린다 (@205.5) | — | `ev4_anchor_cross` `ev4_anchor_past` `ev4_anchor_back` `ev4_anchor_home` | `anchor_past` `anchor_now` `sera_joined` |
| 208–210 | 에슈빌 · 흑묘 여관 · tonight | the story carries both home to the inn door; four bowls on the table. 「여관의 밤」: the hunter and Sera. Her lantern grows a second time. The ending card of piece 2 — a press goes on where he stands | N9: 여관의 밤 (@208.5) | — | `ev4_home` `ev4_inn_night_1` | `inn_night_1` |

**How the table passes the two rules** (the plan's table 1.5 had 12 and 10 fightless minutes and 12–13 new things; the second reader's item 21):

- *The longest stretch without a fight is 5.0 minutes* — the ending (205–210), which is the piece's rest. Before it the longest is 4.5 (124.5 → 129, the walk from the bell to the back road; and 168 → 172.5, the chapel's first look).
- *1697 is quiet nowhere for long, and the house is still whole.* "Whole" means intact, lit and lived in — not safe: it is a red-moon night in a plague year and the sisters are fighters about to climb the castle. The four dangers of 1697 all come **from outside the house's own life** and break nothing: plague dead on the bridge and at the gate (outside the wall); those who died in the sick room tonight and rose (the sisters cannot strike those they nursed — the traveller does it for them); the red moon's bats at the chapel's open shutters (the reason, in 1697, to close them — nobody there needs to know about a wind a hundred years on); one mirror maid out of the glass the moment the mirror room's shutters are opened (the reason the sisters keep them shut, and why opening them for the anchor rite is a risk Agnes takes knowingly). No sister falls, no wall breaks, no fire.
- *Nine new things, each taught where it is first needed, never two in one fight:* N1 the tempering (126) · N2 thorns at a stand (149.5) · N3 reading a mirror (159) · N4 lighting a mirror, on the maids (166) · N5 candle and wind (170.5) · N6 playing Sera (180.5) · N7 the stopped place (189.5) · N8 the anchor bell (205.5) · N9 the inn night (208.5). **Not counted, and why:** the ghost nun and the bones at the gate are new faces of known rules (no tip is shown); hanging the bridge bell, the shutters, the glass case and the prop are the three verbs and the keeping table of chapter 1 (one line each, no tip); the boss's mirrors are the exam of N4; bell-to-bell travel belongs to chapter 1's last screens and is not taught here. The first 26 minutes teach one thing on purpose: new places and the people of 1697 carry them.

---

## 3. The crossings — the heart of the chapter

Ten times the player rings a bell to change the night on the recommended route (the wood branch adds two). Each stands at a problem that cannot be solved in the night he is in. Keeping rules: GDD §2.3 (stone and silver stay · iron rusts and sets where it stands · wood, rope, cloth rot away · what is under glass or in ice does not change). All crossings at `bell.ring` spots are carried by chapter 1's own `ev_bell_cross` (it also plays the hundred years when `pending_change` is set); only the anchor bell has sequences of its own.

| # | min | bell (area) | from → to | why he must | what he leaves in 1697 | what he finds a hundred years later | keeping rule |
|---|---|---|---|---|---|---|---|
| 0a | 122 | `big_bell` (eshville) | tonight → 1697 | the whip's grip is worn; iron must rest to grow tough, and only that night's forge has a hundred years | an **order** (맡긴다): iron for the grip, paid in advance, his name on the slip | — | — |
| 0b | 125 | `big_bell` | 1697 → tonight | — | — | Hadwin with the chest: 「해마다 기름을 갈았소. 까닭도 모르고.」 The whip is tempered | iron rusts — unless people keep it: four generations oiled it without knowing why |
| 1 | 135 | `hill_bell` (rosehill, near side; hangs in both nights) | tonight → 1697 | the bridge is gone tonight | — | — | — |
| 2 | 146 | `bridge_bell` (rosehill, far side) | 1697 → tonight | he can only stand beyond the gorge tonight if a bell hangs there | a **road bell** on the empty post (건다) | the bell, rusted, has hung a hundred years: he stands beyond the gorge; the resonance gauge grows | iron rusts and sets where it hangs — a bell still |
| 3 | 160 | `bell_cloister` (convent) | tonight → 1697 | the corridor's floor has fallen in tonight; the mirror shows it whole | (nothing: a passage. In the sick room he lays the risen to rest) | — | — |
| 4 | 164.5 | `bell_mirrors` (convent) | 1697 → tonight | the night grille is locked in 1697; the mirror shows it fallen tonight | — | the grille lies rusted off its hinges: the east corridor is open | iron rusts |
| 5 | 172 | `bell_chapel` (convent) | tonight → 1697 | the wind kills the candles; the case is empty; (he does not know yet about the mirror shutters) | two iron **shutters closed** (닫는다) · Agnes's **lantern in the glass case** (맡긴다) · the mirror room's shutters **propped** (받친다: 받침돌 or 받침목) | — | — |
| 6 | 179.5 | `bell_chapel` | 1697 → tonight | — | — | the shutters have rusted shut: the wind is a draught · the lantern waits in the glass, unchanged · (seen at the last door) the stone still holds the mirror shutters open — or the wood has rotted and they fell shut and rusted | iron sets where it is left · glass keeps · stone stays, wood rots |
| 7 | 205.5 | `anchor_bell` (convent) | tonight → 1697 | tonight's anchor bell is mute until that night's has rung | Agnes's **one ring** of the anchor bell (his warning is covered by it: rule 6) | — | — |
| 8 | 207 | `anchor_bell` | 1697 → tonight | — | — | the bell answers under Sera's hand; the house is fixed (굳는다): the thorns wither, the mirrors are plain glass | a place whose anchor bell rang in both nights cannot be stopped again |
| w1, w2 | — | `bell_chapel` | tonight ⇄ 1697 | only after 받침목: the last door says why it stays shut | the stone, this time | the door opens | wood rots: chosen wrong, nothing is lost |

What does **not** cross, and is said so in play: Sera (the shard is the hunter's; she walks round by the pilgrims' path and waits tonight); a word about the future (the bell covers it — at the anchor, as at Edmund's table); Agnes and her sisters (they are not dead and not here: §5.6).

---

## 4. The places

Coordinates and budgets are U2's and U3's to fix inside these sizes; one screen is about 1,000 × 560 of ground. "Memory" says what the area is built from (the second reader's item 13). **Rule for all rooms:** the static build reads **flags only**. A deed whose flag changes while he stands in that area has `quiet: true` (DATA_FORMAT §9): the dynamic layer shows it at once, the next build (crossing, load, re-entry) builds from the flag. Partial progress inside a group (4 of 7 candles, 3 of 7 figures, 2 of 4 mirrors) lives only in `nights[area].lit / .freed`; once a group's flag is set it overrides those lists.

### 4.1 수녀원 언덕 `rosehill_now / _past` (room `field`, 1,200 wide × 2,400 deep, three sections into the screen)

| section | size | what stands there | what the player does | memory |
|---|---|---|---|---|
| `lane` 묘지 뒷길 | 1.5 screens deep | the road from the graveyard's side gate, graves thinning out, the first wild roses; a rest candle before the gorge. Tonight: 3 ghost nuns, at the bend 2 soldiers + 1 mage. 1697: harvest light, sheaves, nobody | fights up the road (tonight); walks it freely (1697) | `nights` (the dead) |
| `gorge` 골짜기 다리 | 1 screen | the gorge (a pit at least 240 deep in z: it cannot be jumped), the bridge whole (1697, a part with `state`) or its stumps (tonight); on the near side the road bell `hill_bell` (both nights); beyond, the bell post `bridge_bell`; a whip ring on the near edge (tonight's way back, far → near, one way; within 300 of the far edge — the validator's reach, the rules allow 330). Tonight 4 bats; 1697 the sister on watch, 3 plague dead on the bridge | rings the bell (crossing 1); crosses the bridge; hangs the bell; later arrives beyond the gorge (crossing 2) | **flag** `bridge_bell` (plain world flag, not quiet: the post gets its bell in a rebuild, as `bell_hung` did). The far spawn `far` is listed in `area.entry` so that the validator floods the far side in the base state |
| `wall` 장미 담장 | 1.5 screens | the convent's wall and gate. 1697: lanterns on the wall, the gate shut on 5 plague dead. Tonight: thorn roses over everything, 3 skeleton soldiers where the dead fell; the fog below the wall Sera comes out of | holds the gate (1697); meets Sera (tonight) | **flags** `gate_held` (1697: the gate is open), `sera_convent` (tonight: the gate is open, Sera stands inside) — both quiet |

### 4.2 장미 수녀원 `convent_now / _past` = dungeon ② (room `hall`; one layout, two nights; the camera looks north: mirrors hang on far walls only)

The path: court → cloister → corridor → chapel → long-table hall → before the door → mirror room; the sick room opens off the middle of the corridor. All shutters of the house are **iron leaves on stone frames** (said once by Agnes) — so that closing them a hundred years ago obeys the keeping table.

| # | section · label | size | what stands in it | what the player does there | memory |
|---|---|---|---|---|---|
| 1 | `court` 앞뜰 | 1.5 screens | 1697: harvest light as in the village (the owner's answer), sheaves by the wall, a cart being loaded, a well, a saint's statue, Agnes. Tonight: a **blood-thorn hedge** across it (`hedge_court`), `stand_court`, the well (5 bats, 1 mage), rest candle `court_rest` | 1697: speaks with Agnes. Tonight: N2 — calls at the stand, the hedge parts | **flag** `thorn_court` (quiet); the hedge's box is off while he stands there by the dynamic layer |
| 2 | `cloister` 회랑 | 1.5 screens | a square walk round a garth; room bell `bell_cloister` by the corridor door; `stand_cloister`. Tonight 3 ghost nuns + 2 soldiers (a yard group). 1697: two sisters, bundles | the front half's fight; crossing 3 | `nights` (the dead, the yard done) |
| 3 | `mirrors` 거울 복도 | 3 screens long, seen from the side | four mirrors on the far wall (`m1`–`m4`), each a still picture of the same stretch in the other night; room bell `bell_mirrors` in the middle; `stand_mirrors` in the east half. **West half:** the floor has fallen in tonight (a pit), whole in 1697. **East half:** shut by the night grille in 1697 (`night_grille`), open tonight. Tonight 2 mirror maids in the east half | N3 — reads `m1`, crosses, walks the west half in 1697, reads `m2` at the grille, crosses back (crossing 4); N4 — the maids and the lit mirror | the pit and the grille are fixed parts with `state` per night (no flag); mirrors `m3`, `m4` lit: `nights.lit` only (they go dark again on a rebuild: nothing depends on them) |
| 4 | `ward` 병자의 방 | 1 screen, off the corridor's middle | 1697: cots, a sister at the door, 4 plague dead who break out into the corridor. Tonight: empty cots, 1 ghost nun, things to break (an optional room) | the fight of crossing 3's walk | `nights` |
| 5 | `chapel` 예배당 | 2 screens | seven prayer candles along the far wall (`c1`–`c7`), two iron shutters with bell marks beside the far windows (`shutter_n`, `shutter_s`), the glass case on the side altar (`reliquary`), room bell `bell_chapel` and rest candle `chapel_rest` at the west door (a fall in the chapel must not cost two crossings), `stand_chapel_w`, `stand_chapel_e` (used by the cut version), the inner door east. 1697: Agnes, two sisters, 8 bats in two streams. Tonight: two waves of 3 ghost nuns, then 2 + 1 at the west door | N5 the first look; crossings 5 and 6; the three deeds' first two (1697); N6 **Sera's stretch** | **flags** `shutter_n`, `shutter_s`, `lantern_left` (1697's deeds — quiet; tonight's wind zones and the full glass case are built from them), `lantern_found` (the case stands open and empty), `candles_lit` (all seven burn, the inner door is open) — quiet; single candles: `nights.lit`, and a candle in a live wind lane is never written as lit |
| 6 | `stilled` 긴 식탁의 방 | 1.5 screens | 1697: the six at a long table, bread, bundles. Tonight: the same table stopped in red — seven figures (`s1`–`s7`, group `hall`) in the way | 1697: walks through (two lines). Tonight: N7 | **flag** `stilled_freed` (quiet; the hall is empty); single figures: `nights.freed` |
| 7 | `rest` 문 앞 | half a screen | the last door (`mirror_door`), rest candle `door_rest`, one gravekeeper armour before it | the duel; rests; without the stone (받침목, or nothing set yet) the door says why it is shut | **flags** `prop_stone` / `prop_wood` (the door) |
| 8 | `boss` 거울 방 | 1 screen, flat, 1,000 × 700, piers 14 deep, nothing to stand behind | four tall mirrors behind iron shutters on the far wall and the two far piers (`b1`–`b4`); the anchor bell behind a low rail in the apse (`anchor_bell`); a high window (Camilla). 1697: Agnes, the stone block and the wooden one beside the shutters (`mirror_prop`) | 1697: the prop, one maid; the anchor's first ring. Tonight: Elsebeth; the knell; the anchor's answer | **flags** `prop_stone` (shutters open on the stone), `elsebeth_sent`, `anchor_past`, `anchor_now` (all quiet); the four mirrors lit: the boss memory `ch.boss` (they stay lit through a fall) |

**Bell marks** (things with a bell mark = deeds of 1697 with a consequence tonight; GDD: at most 8 a dungeon): in the convent **5** — `shutter_n`, `shutter_s`, `reliquary`, `mirror_prop`, `anchor_bell` (1697's ring); in the whole chapter **7** with the hill's post `bridge_bell` and the forge's order in Eshville.
**The three room bells:** `bell_cloister`, `bell_mirrors`, `bell_chapel` (event `bell.ring` in both nights). The anchor bell is not a free crossing: its event is `anchor.ring`, and only the two sequences of §8 cross there.
**Mirror pictures:** at most four a section: the corridor's `m1`–`m4` (in 1697 the same four show tonight). The boss's `b1`–`b4` show a face, not a place (`shows: 'face'`): no picture of the other night is made there.

### 4.3 흑묘 여관 안 `inn_now` (room `hall`, no twin)

One room, 700 × 420, cut open at the front: a long table, benches, the hearth (a fire anchor), four bowls. Spawn `door`; exit `to_eshville` → Eshville's existing spawn `inn`. Marta, Elise asleep on a chair, Sera, the hunter. Built from no flag. In Eshville the exit `to_inn` stands **in both nights** in the same box (the twin rule): tonight → `inn_now` @ `door`, locked `story:inn` until `sera_joined`; 1697 → `inn_past`, `locked: 'not_built'`. The hot spot `inn_door` and its line stay as they are (chapter 1 and the shop use them): a press speaks or shops, walking in enters the room.

### 4.4 Existing areas touched

- `graveyard_now / _past`: exit `to_rosehill` (→ `rosehill_*` @ `from_graveyard`, locked `story:rosegate` until `ev4_open`), spawn `from_rosehill`, the gate where the cross path meets the east wall — **with the wall's flanks lowered beside it** (the second reader's item 14; the hidden-hero limits of 11 % / 14 % must print no worse). Without world flag `p2_open` the wall is whole.
- `eshville_past`: one enemy group `st_deep` (3 plague dead between the bell and the forge) that exists only with `p2_open`. **No geometry.** `eshville_now / _past`: the exit `to_inn` above.

---

## 5. The people and the enemies

### 5.1 Agnes and her six sisters (1697)

Agnes: about forty, calm and exact; 합쇼체; calls him 「카엘 씨」; corrects words gently (「돌아와서, 입니다」 — chapter 1). She sat at Edmund's table and has come home to fetch her sisters; they leave for the castle before the moon sets. She cannot be warned (rule 6) and is not warned. What she does in this chapter is all giving: her lantern into the glass 「뒤에 올 수녀에게」, the anchor bell's first ring.
The six: one shared body, six tints. Name plates by what they do — 「망보는 수녀」 (the watch at the bridge, gives the road bell), 「병자 곁의 수녀」 (at the sick room), 「어린 수녀」 (at the long table), 「수녀」. Their names are a blank until chapter 14.

### 5.2 Sera (tonight)

해요체, brisk; calls him 「사냥꾼님」; ends like a prayer (「빛이 함께하기를」). The convent is the house of her order's seniors (「선배님들」); nobody came back to it for a hundred years. She cannot cross (no shard) and reaches the far side by the pilgrims' path under the gorge, which only a lantern can walk (the fog — told, not built). **The GDD's frame "the anchor's hunter is met in the middle" is meant like this:** she is at his side from the rose wall as she was in the ossuary, at lantern stands; the *meeting* of the middle is hers with the lantern left for her — from the chapel on she is the hunter of this anchor, and played.

### 5.3 Elsebeth — who she is in this telling, and why she is there

The count's first bride. She keeps the mirror anchor **for the count** (GDD §5.1 「제 사람(엘제베트 …)이 지키고」): since the house emptied she has held its anchor line still, and the anchor's mirrors hold her face at sixteen in return. She is not there for blood and nobody alive is in the house (the owner's answer); Elise is not taken again. v1's reason — the borrowed years returning after the count's fall — is not used: in chapter 4 he stands. Her true age shows when **a lantern of that house** reaches the mirrors: the anchor's glass cannot lie in its own light. In 1697 she is at the castle; once, in the opened glass of the mirror room, her voice is heard.
Voice: sweet, slow 해체 with 「~렴」; calls Sera 「작은 수녀」, the hunter 「사냥꾼」. Her last line names no number of years. Two looks = two models: `elsebeth` (a pale lady who seems sixteen: rose crown on black lace, crimson gown with a train; she glides) and `elsebeth_old` (the same gown in rags, white hair, a face like cracked porcelain). Boss plates 「엘제베트 — 백작의 첫 신부」 and 「시든 신부 — 돌려받는 세월」.

### 5.4 Camilla

A 3D figure at the mirror room's high window, once, after the knell. Dark red; the count's "daughter", who has lived both nights unchanged — **no white hair** (that is v1's sign of the broken yoke). She is not an enemy and does nothing but speak v1's line, whole, to Elsebeth; she looks at the hunter for a breath and is gone.

### 5.5 유령 수녀 `ghost_nun` and 거울 시녀 `mirror_maid`

- **유령 수녀** (tonight): the convent's own old dead — sisters who slept in the hill's graves long before 1697, woken by the stopped anchor. **Not Agnes's six.** A weeping kind: unseen until the echo or a light shows her; in Sera's light she is held and can be struck. The ghost AI, 38 health, slower and tougher than the grave ghost, one swoop. Struck down she fades as the grave ghosts do (no knell, no words).
- **거울 시녀** (tonight; one in 1697): the bride's maids from the castle, who walk the glass. A slight figure in silvered livery with a blank mirror for a face. Melee, 60 health, a fan cut and a lunge; below half health one mirror step (0.5 s untouchable, out of another dark mirror 1.2 s later behind a floor mark). **A mirror the lantern has lit refuses her: 1.4 s stagger.** No mirror near: plain melee. "The hunter of that anchor is the answer."
- Reused tonight: skeleton soldier, skeleton mage, bat, gravekeeper armour (once, before the last door). Reused in 1697: plague corpse, bat.

### 5.6 The stopped figures — the first 「멈춘 자리」 (the second reader's item 20)

**What they are.** Not the sisters, not ghosts, not the dead, not souls. Agnes and her six went to the castle that night; they are alive in the ice far north and open their eyes in chapter 14 (GDD lines 98, 227, 250). What stands in the hall is **that night's hour itself**: where the count stops an anchor line, the place stops red and shows its people as they were in 1697 (GDD line 200). The player has just seen this very supper alive (crossing 5).
**What the player sees.** Seven figures of the shared nun body in a dull standing red, without shadows, each held in the middle of a gesture of the supper — a cup lifted, a bundle half tied, one turned to the door. Six at the table, the seventh where Agnes stood. They are solid and fill the way to the far door.
**What the player does.** A blow passes through and does nothing; the first one raises the notice 「멈춘 그 밤은 베이지 않는다」 once. A short ring of the bell (the echo) within its reach lets the held hour move on: the nearest figure first, then the next 0.25 s later. Two or three rings from different places free all seven; the last opens the way (`stilled_freed`).
**How a figure leaves — this must not read as a soul sent off.** The red drains to the warm candle colour of 1697; the figure finishes the gesture it was held in (sets the cup down, ties the knot, turns), walks two or three steps **toward the far door, on the floor**, and thins out to the empty room. No rising, no light going upward, no knell, no gold or silver ring, no toll but the echo that caused it; the sound is a breath, the clink of the cup, steps. Sera says in so many words that her seniors are not here. Words on screen: 「다시 흐른다 — 멈춘 그 밤」. Never 「보냈다」, never the knell's prompt.

---

## 6. The boss sheet — 엘제베트 (`KINDS.elsebeth`, `AI.elsebeth`; the shape of PLAY_API §7)

GDD §4 ②, line 164: that night the mirror room's shutters are propped with a stone; tonight they stand open, the lantern reaches the mirrors and her true age shows. (On screen the words are 「받침돌」 · 「받친다」: two syllables of the GDD's own words for the prop are not in the first-screen fonts.) The rules own the fight; the swap of the played hunter, the cuts and the memory through a fall are the scene's (ENGINE). Numbers are first guesses for the Fold.

Health 1,000. She floats (`floats: true`: the gown binds the legs). Stagger gauge as the queen's (`poiseMax` 100 · a blow = damage × 0.45 · parry +40 · a called light on her +40 · a plain echo +12 → 2.6 s stagger, × 1.3 damage).

| attack (`atk.id` · label) | clip | wind-up → strike → recover (s) | shape · floor mark | damage · guard | the player's answer |
|---|---|---|---|---|---|
| `lash` 가시 채찍 | a lash | 0.6 → 0.2 → 0.6 | a box 320 long × 70 wide along her facing (`mark.box`) | 14 · can be guarded · **can be parried** (gauge +40) | step aside, or parry and strike |
| `bloom` 핏빛 장미 | raising the cup | 0.8 → burst → 0.5 | three circles r 60, 0.25 s apart: under his feet, then where he is heading | 12 each · cannot be guarded (from below) | keep moving; roll out |
| `waltz` 피의 왈츠 | a waltz turn | three steps: mark 0.45 → circle r 120 at each landing; after the third a curtsey 0.6 = **the opening** | three circles, shown one step ahead | 16 · can be guarded | read the steps, strike in the curtsey |
| `step` 거울 걸음 | — | 0.5 untouchable into the nearest **dark** mirror → 1.2 s gone → out of another dark mirror behind a floor mark (r 90, shown 0.6 s) with a `lash` | the mark before the mirror she will leave | as `lash` | stand off that mirror — or **light it: a lit mirror refuses her, 1.4 s stagger** |
| `drain` 세월 흡수 (act 2) | arms wide | pull 1.6 → burst → 0.9 open | a ring r 330 that draws him toward her at 90 px/s, then a burst r 150 | 20 · cannot be guarded | roll outward as the ring closes; strike in the 0.9 |
| `lastwaltz` 마지막 왈츠 (act 2) | a waltz turn, faster | five steps: mark 0.38 → r 120; curtsey 0.8 | five circles | 16 | as `waltz` |
| `bind` 가시 굴레 (once, at 15 %; only with direct play) | the cup turned over | 1.0 → the hunter is held | a ring of thorns round the hunter: held, not hurt; roll and whip do nothing | — | **the player is Sera** (below) |

- **Her two looks.** *Young* (`elsebeth`) while any of the four mirrors is dark: her health cannot be brought under **50 %** — a pale flash, and once the notice 「거울이 어두운 동안 그녀는 시들지 않는다」. *Her true age* (`elsebeth_old`) from the moment all four are lit: the cut `ev4_bride_face`, the second boss plate, act 2.
- **Act 1** (young): `lash`, `bloom`, `waltz`, `step`. **Where Sera's lantern comes in:** the beat of GDD §7 — fill the resonance gauge with the whip → 「솜씨」 within 260 of a mirror puts Sera's light on that glass (one cell; **no lantern stand in this room**) → the glass turns from her young face to plain silver. A mirror lit while she is within 300 of it, or inside it: 2.6 s stagger. The shutters stand open because of the stone set in 1697; four calls light the room.
- **Act 2** (all four lit): `lash`, `bloom` × 5 circles, `drain`, `lastwaltz`; no `step` (no dark glass is left). Pauses 0.25 s shorter.
- **Where the player plays Sera.** At 15 % health: `bind` (event `bossBind`). The picture dims 0.4 s; the player is Sera **in the same fight** (the rules swap the hero's kit in place — no new Sim: the boss is not re-placed), at the room's south door. Elsebeth turns on her with `lash` and `bloom` only, at 0.85 pace. Sera's lantern at her own feet must **stand on Elsebeth twice** (she is inside the dome when it opens, or enters it while it stands): each time 1.6 s stagger and the thorns round the hunter burn back by half. After the second: `bossUnbind`, the player is the hunter, free; Elsebeth's health is whatever it was (15 % or less). A fall as Sera: back to the start of the bind.
- **The end.** Blows do not end it. At 4 % she kneels (`kneel`); a long ring of the bell within 200 px sends her (`knell` → `bossDown(e, true)`), tonight, as always. Left alone 12 s she rises at 15 % (no second `bind`). Kneel, rise and knell are the shared rule of the queen, lifted into a helper both bosses call (the queen's numbers unchanged).
- **A fall.** Lit mirrors stay lit (nothing can be spoiled); her health starts again at the act's top (100 % in act 1, 50 % in act 2). The scene keeps this in `ch.boss = { id, hp, cur, lit: [ids] }`.
- **Without the stone** (받침목, or nothing set yet) there is no fight: the last door is shut and says why (§8, `ev4_door_wood`); he crosses at the chapel bell and sets the stone.
- **The cut version without direct play** (owner build ②, and the release if U10 is cut): no `bind`. From 15 % she uses `lastwaltz` twice as often; a called light on Elsebeth herself fills her gauge by 40 as on the queen. Everything else is the same; `brideBot` is written for this version and a second line proves the bind.
- **HUD.** `sim.bossState()` gains `mirrors: [lit, total]`, `look: 1 | 2`, `bound: bool`. Sub-lines under the bar: 「가시 채찍」 「핏빛 장미」 「피의 왈츠」 「거울 걸음」 「세월 흡수」 「마지막 왈츠」 「가시 굴레」.
- **Bots** (`tools/v2/play_bot.mjs`): `brideBot` (reads marks, lights mirrors) wins 5 of 5 seeds in 60–95 s; `naiveBot` (never lights a mirror) cannot bring her under 50 % in 120 s; with `bind` on, a scripted Sera frees the hunter in under 25 s.

---

## 7. The lantern, the call, Sera's kit, growth

### 7.1 The lantern's rules (PLAY, U5)

- The call is 「솜씨」 where no whip ring is in reach. **It works anywhere, as today** (the owner's answer): one resonance cell, the rest of its level. Sera steps out of the swell of light at its edge, lifts the lantern, stays while the light stands and leaves — she never needs a path (GDD line 264); running in from a door is an extra, not a rule.
- **At a lantern stand** (within its `r` 120): no cell, 2 s rest (`standCd`), and the light is put on the nearest unlit lightable within 260 (`callAim`), else at the hunter as always.
- The light acts on what it covers: **ghosts** are shown and held (as today) · a **candle** catches (`light`) · a **thorn** hedge shrinks and its box goes off · a **mirror** turns to plain silver and refuses the maids and the bride · **fog** opens for the light's stay (the kind is in the contract from now on; nothing in this piece is fog).
- **Wind** (tonight's chapel): a zone blows for `gust` s every `period`; candles in it go out (`blown`) unless a live light stands over them. A `hard` zone blows a candle out even under a light. `draught_n` and `draught_s` (hard) blow only while that night's `shutter_n` / `shutter_s` was left open; `draught_rose` (soft; candles `c3`, `c5`, `c6`) always blows tonight. So before crossing 5 no candle can be kept; after it the seven can be lit, three of them only under a standing light — it cannot be failed for good (rule 9).
- **Stopped figures**: solid, radius 20, never locked on, never hurt; the echo frees those within `echoR` 260, nearest first, 0.25 s apart (`stilled`); the last of a group raises `stilledClear`; the first blow on one raises `stilledHit`.

### 7.2 The call's levels

| level | when | radius | stays | rests |
|---|---|---|---|---|
| 1 | from chapter 1 | 190 | 5 s | 6 s |
| 2 | Sera has joined (the anchor bell rung in both nights) | 220 | 6 s | 5.5 s |
| 3 | the first 「여관의 밤」 seen | 250 | 7 s | 5 s |

Joining also puts her bust with one to three pips on the skill button, moves her note to the shard (the call's sound is hers from then on) and gives her a seat at the inn table. Nothing new opens in the old places in this piece (§13.1).

### 7.3 Sera's own kit (direct play — U10; five places on the pad, as always)

| button | Sera |
|---|---|
| 「공격」 | three blows of her staff; the third is a wide arc of light (150°, r 120) that holds ghosts in it for 0.6 s. Reach 70 % of the whip's; damage 0.85 of the hunter's blow of the same number, untempered |
| 「점프」 · 「구르기」 | as his (the same clips of the shared library; her roll is untouchable as his). She does not guard or parry |
| 「솜씨」 | her lantern at her own feet: a dome of the call's radius at her level for 5 s, then 4 s rest; **no gauge**. Ghosts inside are held, candles inside catch, the bride inside staggers |
| 「종」 | **the place stays, greyed.** A press shows once 「세라에게는 종 조각이 없다」. No echo, no crossing, no knell — the shard is the hunter's |

The buttons keep their names (공격 · 점프 · 구르기 · 솜씨 · 종); only the tip tells what they do for her. Her candles are his (one row of health). A fall puts her back at the chapel's west door (spawn `chapel`) with the candles already lit still lit. No whip is drawn for her. **Proof owed by U10 that she reads in a run, a roll and a jump** (her model was accepted for walking, speaking and lifting the lantern; her veil hangs to the waist).

### 7.4 Growth numbers of this piece

| what | number | where it lives |
|---|---|---|
| the anchor bell rung in both nights | +1 candle (4 → 5), moon cell 2, bell rim 3 | the story steps `candle`, `moon`, `ring` (exist) |
| a road bell hung by the player | **+0.4 resonance cell** (3 → 5 with five bells; the second reader's item 22). After this piece 3.8: three cells and the rim of a fourth, four fifths drawn | derived from flags, never stored: `GROWTH.roadBells = ['bell_hung', 'bridge_bell']` — so the bell of chapter 1 counts in every old save |
| the first tempering | whip damage **× 1.15** (every whip blow and the coil; not the call, not Sera's staff) | derived: `GROWTH.temper = ['whip_tempered']`, multipliers `[1, 1.15]` (the second and third are later pieces') |
| Sera's lantern | level 2 at the anchor, 3 at the inn night | story state `callLv` |

Who builds it (the second reader's item 30): PLAY gives `sim.setGrowth({ temper, resoMax })` (a multiplier beside `TUNE`, default 1 — no number of `TUNE` or `MOVES` moves); ENGINE hands the derived values to every new Sim; UI draws a fractional last cell; STORY owns the `GROWTH` table. Proof lines in §12.

---

## 8. The story beats

### 8.1 The sequences (74; ids `ev4_*`; guard for every listener that could match before chapter 1 is over: `done:ev_ending_home`)

`on` uses the names of DATA_FORMAT; `play.<x>` are the rules' events (PLAY_API §15 here). A sequence ends at an area change. Every deed of 1697 sets `pending_change`, so chapter 1's `ev_bell_cross` plays the hundred years on the way back. `save` at least every three game minutes.

| # | id | min | on · condition | where | who speaks | what happens | flags |
|---|---|---|---|---|---|---|---|
| 1 | `ev4_open` | 120–122 | `area.enter eshville_now` · `done:ev_ending_home`, `!p2_open` | the big bell, tonight | Elise, Sera | strip 「4장 — 장미 수녀원」; the bell letter; Sera leaves by the fog path (hidden in Eshville from now); the side gate is unlocked in both nights; objective `to_forge_past`; save | `p2_open` |
| 2 | `ev4_open_card` | 120 | `card.closed` `{ id: 'r1' }` · `!p2_open` | — | — | runs `ev4_open` (a save loaded on chapter 1's card: shape (a), §11) | — |
| 3 | `ev4_talk_elise` | any | `talk elise.promise` · `p2_open`, `!sera_joined` · **once** (a listener on a talk wins over the plain set: left on, it would shadow her other lines and the bell letters of chapter 1's screens for the whole chapter) | Eshville tonight | Elise | the letter again, shorter | — |
| 4 | `ev4_talk_hadwin` | any | `interact shop.smithy` · `era:now`, `p2_open`, `!whip_left` · not once | the forge tonight | Hadwin | good iron must rest, and he has no years to give it (chapter 1's `ev_smithy_now` hears the same press: its old line 「다음에 맡기시오」 plays first and still fits) | — |
| 5 | `ev4_talk_alberto` | any | `talk alberto.church` · `p2_open`, `!sera_joined` · once | the church | Alberto | the hill nobody has climbed for a hundred years | — |
| 6 | `ev4_deep_street` | 122–127 | `area.enter eshville_past` · `p2_open`, `!whip_left` | the big bell, 1697 | Lotte | the night has deepened; the dead are on the main street again; wakes `st_deep` | — |
| 7 | `ev4_order` | 122–127 | `talk hadwin1.smithy` · `p2_open`, `!whip_left` (wins over the plain set, as chapter 1's `ev_smithy_past` does) | the forge, 1697 | Hadwin I, the hunter | the order; his name on the slip; 「맡겼다 — 채찍 자루의 쇠」; objective `ring_big_bell` (exists) | `whip_left`, `pending_change` |
| 8 | `ev4_temper_home` | 122–127 | `area.enter eshville_now` · `whip_left`, `!whip_tempered` | the big bell, tonight | Hadwin | Hadwin stands at the bell with the chest; the grip is fitted; 「벼렸다 — 채찍 비질리아」; chronicle `smith_chest`; tip `temper`; objective `to_convent`; save | `whip_tempered` |
| 9 | `ev4_side_gate` | 127 | `area.enter graveyard_now` · `p2_open`, `!done:ev4_hill_enter` | the grave field | narrator | one look at the open side gate in the east wall | — |
| 10 | `ev4_hill_enter` | 127–135 | `area.enter rosehill_now` · first time | the back road | the hunter (inner) | area banner; objective `to_convent` if the errand was skipped | — |
| 11 | `ev4_hill_ghosts` | 128 | `trigger hill.enter` | the back road | the hunter (inner) | sobbing nobody is seen to make; wakes `hill_ghosts` (no tip: the echo is known) | — |
| 12 | `ev4_gorge` | 134 | `trigger gorge.edge` | the gorge, tonight | narrator, the hunter (inner) | shot `bridge_gap`; the bridge is gone, the far post is empty; objective `cross_bridge`; save | — |
| 13 | `ev4_bridge_sign` | any | `interact sign.bridge` · not once | the gorge | sign | 「끊긴 다리 — 장미 수녀원 가는 길」 | — |
| 14 | `ev4_hill_past` | 135–140 | `area.enter rosehill_past` · `!bridge_bell` | the bridge head, 1697 | the sister on watch | night banner; she knows of the traveller; gives `road_bell`; objective `hang_bridge_bell` | — |
| 15 | `ev4_bridge_mid` | 136 | `trigger bridge.mid` · `era:past` | on the bridge | the sister on watch | wakes `hill_corpses` | — |
| 16 | `ev4_hang` | 139 | `interact hill.hang` · `area:rosehill_past`, `!bridge_bell` | the far post | the hunter (inner) | takes `road_bell`; shot `bell_post`; 「걸었다 — 길종」, 「울림 눈금이 조금 자랐다」; chronicle `bridge_bell`; objective `hold_gate`; save | `bridge_bell`, `pending_change` |
| 17 | `ev4_gate_press` | 140 | `trigger gate.press` · `era:past` | the convent gate | a sister on the wall | the dead push at the gate; wakes `gate_corpses` | — |
| 18 | `ev4_gate_held` | 143.5 | `group.clear gate_corpses` | the gate | Agnes | shot `agnes_gate`; she knows the traveller of the table; the gate opens; chronicle `seven_sisters`; objective `meet_agnes` | `gate_held`, `met_agnes` |
| 19 | `ev4_court_past` | 144 | `area.enter convent_past` · first time | the court, 1697 | Agnes, the hunter | they leave before the moon sets; 「돌아와서」 once more; the house is his to walk; objective `back_tonight`; save | — |
| 20 | `ev4_wall_now` | 146 | `area.enter rosehill_now` · `bridge_bell`, `!sera_convent` | beyond the gorge, tonight | narrator | the rusted bell; the rose wall; wakes `wall_bones` | — |
| 21 | `ev4_sera_wall` | 148 | `group.clear wall_bones` | the rose wall | Sera | she comes out of the fog; her seniors' house; the gate is unlocked; objective `to_convent`; save | `sera_convent` |
| 22 | `ev4_court_now` | 148.5 | `area.enter convent_now` · first time | the court, tonight | Sera | area banner | — |
| 23 | `ev4_hedge` | 149 | `trigger hedge.near` | the hedge | Sera | blood thorns; tip `thorn`; objective `part_thorns` | — |
| 24 | `ev4_hedge_open` | 149.5 | `play.lightClear` `{ group: 'court' }` | the hedge | Sera | 「걷혔다 — 핏빛 가시」; objective `through_cloister` | `thorn_court` |
| 25 | `ev4_court_well` | 151 | `trigger court.enter` | the well | — | wakes `court_well` | — |
| 26 | `ev4_cloister` | 153.5 | `trigger cloister.enter` | the cloister | Sera | the convent's old dead; wakes `cloister` (a yard group) | — |
| 27 | `ev4_cloister_clear` | 157.5 | `group.clear cloister` | the cloister | Sera | a breath; save | — |
| 28 | `ev4_corridor_gap` | 159 | `trigger corridor.gap` | the corridor's west door | Sera, the hunter (inner) | the fallen floor; the mirror shows it whole; tip `mirror_read`; objective `read_mirrors` | — |
| 29 | `ev4_cloister_past` | 160 | `area.enter convent_past` · `done:ev4_corridor_gap`, `!done:ev4_grille` | the cloister, 1697 | a sister | the inner corridor is locked at night | — |
| 30 | `ev4_ward_burst` | 161.5 | `trigger ward.burst` · `era:past` | the sick room's door | the sister at the sick room | those who died tonight have risen; wakes `ward_dead` | — |
| 31 | `ev4_ward_clear` | 163.5 | `group.clear ward_dead` | the corridor | the sister at the sick room | their names will be written down, every one; save | — |
| 32 | `ev4_grille` | 164 | `interact door.grille` or `trigger grille.near` · `era:past` | the night grille | the hunter (inner) | locked; the mirror beside it shows it fallen tonight | — |
| 33 | `ev4_corridor_east` | 165.5 | `trigger corridor.east` · `era:now` | the east corridor | Sera | maids step out of the glass; tip `mirror_light`; wakes `corridor_maids` | — |
| 34 | `ev4_maid_refused` | 166 | `play.light` `{ kind: 'mirror' }` · first in the corridor | the east corridor | Sera | 「비췄다 — 거울」 | — |
| 35 | `ev4_maids_clear` | 168 | `group.clear corridor_maids` | the east corridor | — | objective `to_chapel`; save | — |
| 36 | `ev4_chapel_wind` | 169 | `trigger chapel.enter` · `era:now`, `!shutter_n` or `!shutter_s` | the chapel, tonight | Sera, the hunter (inner) | seven candles; tip `candle_light`; a light catches one, a gust takes it; the empty glass case; objective `close_shutters` | — |
| 37 | `ev4_blown` | 170.5 | `play.blown` · first time | the chapel | — | 「바람이 세다 — 초가 버티지 못한다」 | — |
| 38 | `ev4_chapel_bats` | 172.5 | `trigger chapel.bats` · `era:past`, `!shutter_n` or `!shutter_s` | the chapel, 1697 | Agnes | bats at the candles; wakes `chapel_bats_n`, `chapel_bats_s` | — |
| 39 | `ev4_shutter_n` | 173 | `interact` `{ event: 'chapel.shutter', id: 'shutter_n' }` (the runner matches any key of the event's data) · `era:past` | the north window | — | 「닫았다 — 예배당 덧문」; runs `ev4_shutters_done` when both are shut | `shutter_n`, `pending_change` |
| 40 | `ev4_shutter_s` | 174 | `interact chapel.shutter` `{ id: 'shutter_s' }` · `era:past` | the south window | — | the same | `shutter_s`, `pending_change` |
| 41 | `ev4_shutters_done` | 175 | run by 39 / 40 | the chapel, 1697 | Agnes, the hunter | thanks; iron shutters; her lantern for the sister who comes after; gives `agnes_lantern`; chronicle `seven_candles`; objective `leave_lantern` | — |
| 42 | `ev4_case_past` | 176 | `interact chapel.case` · `era:past`, `has:agnes_lantern` | the side altar | Agnes | shot `glass_case`; takes `agnes_lantern`; 「넣었다 — 아그네스의 등불」; she asks for the mirror shutters; chronicle `for_the_next`; objective `prop_shutters`; save | `lantern_left`, `pending_change` |
| 43 | `ev4_table_past` | 177 | `trigger table.past` · `era:past` | the long table | the young sister, the hunter (inner) | soup before it cools; seven places | — |
| 44 | `ev4_prop` | 177.5 | `interact mirror.prop` · `era:past`, `!prop_stone`, `!prop_wood` | the mirror room, 1697 | Agnes, a voice in the glass | the choice card 받침돌 / 받침목 with the keeping table small; 「받쳤다 — …」; the voice; wakes `mirror_maid_past` | `prop_stone` or `prop_wood`, `pending_change` |
| 45 | `ev4_maid_past_clear` | 179 | `group.clear mirror_maid_past` | the mirror room, 1697 | Agnes | why the shutters are kept shut; chronicle `mirror_shutters`; objective `to_chapel_bell`; save | — |
| 46 | `ev4_chapel_changed` | 179.5 | `area.enter convent_now` · `shutter_n`, `shutter_s`, `lantern_left`, `!lantern_found` | the chapel, tonight | narrator, Sera | the shutters rusted shut; the lantern in the glass; objective `open_case` | — |
| 47 | `ev4_case_now` | 180.5 | `interact chapel.case` · `era:now`, `lantern_left`, `!lantern_found` | the side altar | Sera, the hunter | she opens the case; `agnes_lantern`, `prayer_first`; **`playAs sera`** (banner 「세라 — 예배당」); tip `play_sera`; objective `sera_candles` (without the swap: `kael_candles`); wakes `chapel_weep_1`; save | `lantern_found` |
| 48 | `ev4_candles_4` | 184.5 | `play.lightCount` `{ group: 'chapel', n: 4 }` | the chapel | Sera (inner) | wakes `chapel_weep_2` | — |
| 49 | `ev4_candles_lit` | 187 | `play.lightClear` `{ group: 'chapel' }` | the chapel | Sera | 「켰다 — 기도초 일곱 자루」; chronicle `seven_candles`; the inner door opens; **`playAs kael`** (banner 「카엘 — 예배당 문」); wakes `chapel_door`; save | `candles_lit`, `sera_walked` |
| 50 | `ev4_chapel_door_clear` | 188 | `group.clear chapel_door` | the west door | Sera | objective `to_door` | — |
| 51 | `ev4_stilled_enter` | 189 | `trigger stilled.enter` · `era:now`, `!stilled_freed` | the long-table hall | Sera, the hunter | shot `stilled_table`; banner 「멈춘 자리」; tip `stilled`; objective `wake_stilled` | — |
| 52 | `ev4_stilled_hit` | 189.5 | `play.stilledHit` · first time | the hall | — | notice 「멈춘 그 밤은 베이지 않는다」 | — |
| 53 | `ev4_stilled_free` | 191 | `play.stilledClear` `{ group: 'hall' }` | the hall | Sera, the hunter (inner) | 「다시 흐른다 — 멈춘 그 밤」; chronicle `first_stilled`; objective `to_door`; save | `stilled_freed` |
| 54 | `ev4_door_guard` | 191.5 | `trigger door.guard` | before the door | — | wakes `door_guard` | — |
| 55 | `ev4_door_rest` | 193 | `group.clear door_guard` | the rest candle | Sera | bread; objective `face_bride`; save | — |
| 56 | `ev4_door_wood` | — | `interact door.mirror` · `!prop_stone` · not once | the last door | the hunter (inner) | 「덧문이 닫혀 있다 — 빛이 거울에 닿지 않는다」; after 받침목: wood does not last, objective `prop_again`; with nothing set yet: objective `prop_shutters` | — |
| 57 | `ev4_prop_again` | — | `interact mirror.prop` · `era:past`, `prop_wood`, `!prop_stone` | the mirror room, 1697 | Agnes | the stone this time | `prop_stone`, `pending_change` |
| 58 | `ev4_bride_intro` | 194.5 | `trigger bride.enter` · `prop_stone`, `!elsebeth_sent` | the mirror room, tonight | Elsebeth, Sera | shot `bride_mirror`; the boss plate; music `boss_bride`; objective `light_mirrors` | — |
| 59 | `ev4_bride_refusal` | — | `play.bossClamp` · first time | the mirror room | — | notice 「거울이 어두운 동안 그녀는 시들지 않는다」 | — |
| 60 | `ev4_bride_face` | 199 | `play.lightClear` `{ group: 'bride' }` | the mirror room | Elsebeth | her true age; the second plate; objective `face_bride` | `mirrors_lit` |
| 61 | `ev4_bride_bind` | 202 | `play.bossBind` | the mirror room | Elsebeth, Sera | the thorn ring; **`playAs sera`** in place; objective `sera_last` | — |
| 62 | `ev4_bride_unbind` | 203.5 | `play.bossUnbind` | the mirror room | — | **`playAs kael`**; objective `send_bride` | — |
| 63 | `ev4_bride_kneel` | 204.5 | `play.kneel` `{ kind: 'elsebeth' }` | the mirror room | — | tip `knell2` | `elsebeth_knelt` |
| 64 | `ev4_bride_sent` | 205 | `play.bossDown` `{ kind: 'elsebeth' }` | the mirror room | Elsebeth, the hunter, Camilla, narrator | her last line; 「잘 가십시오.」; shot `camilla_window`; Camilla's line; chronicle `unfading_rose`; music `quiet`; tip `anchor`; objective `to_anchor_past`; save | `elsebeth_sent` |
| 65 | `ev4_retry_bride` | any | `hero.respawn` · `done:ev4_bride_intro`, `!elsebeth_sent` · not once | the rest candle | Sera | 「거울부터예요, 사냥꾼님!」 | — |
| 66 | `ev4_anchor_cross` | 205.5 | `interact anchor.ring` · `era:now`, `elsebeth_sent`, `!anchor_past` | the anchor bell, tonight | Sera | twice: once that night, once tonight; `bellCross` | — |
| 67 | `ev4_anchor_past` | 206 | `area.enter convent_past` · `elsebeth_sent`, `!anchor_past` | the anchor bell, 1697 | Agnes, the hunter | shot `anchor_two`; the covered warning; she rings once; chronicle `mirror_anchor`; objective `ring_anchor_now` | `anchor_past`, `pending_change` |
| 68 | `ev4_anchor_back` | 207 | `interact anchor.ring` · `era:past`, `anchor_past`, `!anchor_now` | the anchor bell, 1697 | — | shot `years`; `bellCross { years: true }` | — |
| 69 | `ev4_anchor_home` | 207 | `area.enter convent_now` · `anchor_past`, `!anchor_now` | the anchor bell, tonight | Sera, narrator | shot `anchor_two`, the same picture a hundred years on; Sera says the first verse and rings; `caller sera`, `callLevel 2`; night banner; `moon 2`, `candle 1`; chronicle `mirror_anchor`; shot `anchor_widen`, `ring 2`; the two toasts; one line of silver in a mirror; save; `gotoArea eshville_now inn` | `anchor_now`, `sera_joined` |
| 70 | `ev4_home` | 208 | `area.enter eshville_now` · `sera_joined`, `!inn_night_1` | the inn door | Marta | four places laid; unlocks `to_inn`; objective `to_inn` | — |
| 71 | `ev4_inn_night_1` | 208–210 | `area.enter inn_now` · `sera_joined`, `!inn_night_1` | the inn table | Marta, Sera, the hunter, Elise | shot `table`; the talk of §8.3; `callLevel 3`; 「세라의 등불이 한 단계 자랐다」; tip `inn_night`; strip 「달이 두 칸 기울었다」; objective `r2_end`; `end r2`; save | `inn_night_1` |
| 72 | `ev4_inn_again` | any | `interact inn.table` · `inn_night_1` · not once | the inn table | — | the list of talks seen (U9); until then one line of Marta's | — |
| 73 | `ev4_no_bell` | any | `play.noBell` · first time | anywhere as Sera | — | notice 「세라에게는 종 조각이 없다」 | — |
| 74 | `ev4_talk_edmund` | any | `talk edmund.tavern` · `p2_open`, `!anchor_past` · once | the tavern door, 1697 | Edmund | the night has deepened (GDD line 150): Agnes has gone up to her house to fetch her sisters | — |

(74 sequences: 63 are named in the minute table; the other 11 are any-time listeners and the branch without the stone.) Dialogue set keys of this piece start with `p2.` (about 55 sets, 200 pages; U1 writes them all). People of chapter 1 get their new lines through `talk` listeners — no existing set is touched, no variant is inserted before a once-variant.

### 8.2 The key lines (Korean; one page a line, ｜ = the line break inside a page; at most 2 lines × 30)

```ko
[ev4_open]
엘리제: 아저씨! 종 편지 왔어요!｜로테 언니가 그러는데요,
엘리제: 수녀원 언덕 다리 앞에 길종이 있대요.｜그 밤에도, 오늘 밤에도요.
엘리제: 그리고 그 밤의 대장간 아저씨는요,｜쇠를 백 년도 묵힌대요!
세라: 사냥꾼님, 저는 순례길로 먼저 갈게요.｜등불 없이는 못 가는 안개 길이에요.
세라: 다리 건너에서 만나요.｜빛이 함께하기를.

[ev4_talk_hadwin]
하드윈: …좋은 쇠는 묵혀야 하오.｜내게는 묵힐 세월이 없소.

[ev4_talk_alberto]
알베르토 신부: 장미 수녀원이라….｜백 년 동안 아무도 오르지 않은 언덕일세.

[ev4_deep_street]
로테: 아저씨, 밤이 깊어졌어요.｜큰길에 또 일어났어요. 조심해요!

[ev4_talk_edmund]
에드문트 발크레인: 아그네스 수녀는 제 집에 올라갔다.｜자매들을 데리러. 달이 지기 전에 떠난다.

[ev4_order]
하드윈 1세: 허, 길손 아니시오.｜이번엔 무얼 벼리오?
카엘: 채찍 자루에 감을 쇠입니다.｜백 년 묵혀 주십시오.
하드윈 1세: 허허, 또 백 년이오.｜쇠는 그냥 두면 녹스오.
하드윈 1세: 기름에 재워 궤짝에 넣겠소.｜해마다 기름을 갈라고 적어 두지.
하드윈 1세: 이번엔 이름을 적겠소.｜카엘. 그리 적으면 되오?
카엘: 됩니다. 선불입니다.

[ev4_temper_home]
하드윈: …건넌다기에 궤짝째 들고 왔소.
하드윈: 할아버지 때부터 해마다｜기름을 갈았소. 까닭도 모르고.
하드윈: …이름 칸에 「카엘」이라 적혀 있소.｜백 년 묵힌 쇠요. 자루에 감겠소.

[ev4_hill_ghosts]
카엘: (울음소리. 묘지의 것과는 다르다.)

[ev4_gorge]
해설: 다리는 끊겼다. 골짜기 건너,｜빈 종대 하나가 서 있다.
카엘: (그 밤엔 성했다고 했지.｜이쪽 길종은 두 밤에 다 있다.)

[ev4_hill_past]
망보는 수녀: 거기 서십시오! …사람이군요.｜채찍 든 길손. 말씀은 들었습니다.
망보는 수녀: 다리 건너 종대가 비었습니다.｜저희가 떠나면 걸 사람이 없습니다.
망보는 수녀: 이 길종을 걸어 주시겠습니까.｜누가 울면 누가 듣고 달려오도록.

[ev4_gate_held]
아그네스 수녀: 식탁의 길손이시군요.｜카엘 씨라고 하셨습니까.
아그네스 수녀: 문을 지켜 주셔서 고맙습니다.｜들어오십시오. 채비가 한창입니다.

[ev4_court_past]
아그네스 수녀: 달이 지기 전에 성에 오릅니다.｜자매 여섯과 함께입니다.
카엘: …돌아오십시오. 꼭.
아그네스 수녀: 돌아와서, 라고 제가 고쳐 드렸지요.｜그리하겠습니다.
아그네스 수녀: 집은 둘러보셔도 좋습니다.｜문은 잠그지 않았습니다.

[ev4_wall_now]
해설: 녹슨 길종이 백 년째 걸려 있다.｜담은 가시 장미에 덮였다.

[ev4_sera_wall]
세라: 사냥꾼님! 순례길로 돌아왔어요.
세라: 선배님들의 수녀원이에요.｜백 년 동안 아무도 돌아오지 않았어요.
세라: 등불대는 제가 맡을게요.｜가시는 빛을 싫어해요.

[ev4_hedge_open]
세라: 핏빛 가시예요.｜빛이 닿으면 물러나요.

[ev4_cloister]
세라: 수녀원 묘지의 선배님들이에요.｜백 년보다 오래 주무시던 분들이에요.

[ev4_corridor_gap]
세라: 거울 속은 그 밤이에요.｜보세요, 바닥이 성해요.
카엘: (거울이 비추는 밤으로 건너면 된다.)

[ev4_ward_burst]
병자 곁의 수녀: 길손! 문에서 물러나십시오!｜오늘 밤 숨이 멎은 이들입니다.
병자 곁의 수녀: 달빛에 일어났습니다.｜…저희 손으로는 차마 못 합니다.
카엘: 제가 하겠습니다.

[ev4_ward_clear]
병자 곁의 수녀: 이름은 저희가 적어 두겠습니다.｜한 사람도 빠짐없이.

[ev4_grille]
카엘: (밤이면 잠그는 안쪽 문.｜거울 속 오늘 밤에는 떨어져 있다.)

[ev4_corridor_east]
세라: 거울에서 나와요!｜거울을 비출게요!

[ev4_maid_refused]
세라: 빛이 닿은 거울로는 못 들어가요.

[ev4_chapel_wind]
세라: 기도초 일곱 자루예요.｜다 켜지면 안쪽 문이 열려요.
세라: …꺼졌어요. 바람이 세요.｜덧문이 백 년째 열려 있어요.
해설: 곁 제단의 유리함은 비어 있다.
카엘: (그 밤에 닫아 두면 된다.)

[ev4_chapel_bats]
아그네스 수녀: 카엘 씨! 덧문을 닫아 주십시오!｜박쥐가 초를 노립니다!

[ev4_shutters_done]
아그네스 수녀: 고맙습니다. 쇠 덧문이라｜저희 힘으로는 무거웠습니다.
아그네스 수녀: 이 등불은 유리함에 두겠습니다.｜뒤에 올 수녀에게 남깁니다.
카엘: 성에는 들고 가지 않으십니까.
아그네스 수녀: 자매들의 등불이 여섯입니다.｜이 집에도 하나는 남아야지요.
아그네스 수녀: 뚜껑은 제가 들겠습니다.｜넣어 주시겠습니까.

[ev4_case_past]
아그네스 수녀: 유리 속의 것은 변하지 않습니다.｜백 년이 지나도 그대로일 겁니다.
아그네스 수녀: 하나만 더 청하겠습니다.｜거울 방 덧문을 받쳐 주십시오.
아그네스 수녀: 닻종은 거울이 열려 있어야 웁니다.｜덧문이 무거워 저절로 닫히고 맙니다.

[ev4_table_past]
어린 수녀: 길손, 수프 드시겠습니까?｜식기 전에 드십시오.
카엘: (긴 식탁에 일곱 자리.｜돌아오지 못한 일곱.)

[ev4_prop]
거울 속 목소리: …어머. 손님이네.｜그 집 거울은 닫아 두는 게 좋을 텐데.

[ev4_maid_past_clear]
아그네스 수녀: 그래서 덧문을 닫아 둡니다.｜오늘 밤만 엽니다. 닻종을 쳐야 하니까요.

[ev4_chapel_changed]
해설: 쇠 덧문이 녹슨 채 닫혀 있다.｜유리함 속에 등불 하나가 있다.
세라: 유리함에 등불이 있어요.｜아까는 비어 있었는데….

[ev4_case_now]
세라: 「뒤에 올 수녀에게.」｜…제 이름은 없는데.
세라: 저한테 남기신 등불이네요.
세라: 초는 제가 켜겠어요.｜사냥꾼님은 문을 맡아 주세요.
카엘: 맡겠습니다.
세라: (선배님, 빌려 쓸게요.｜빛이 함께하기를.)

[ev4_candles_lit]
세라: 일곱 자루 다 켰어요!｜안쪽 문이 열려요, 사냥꾼님!

[ev4_stilled_enter]
세라: …선배님들?
카엘: 유령이 아닙니다. 그림자도 없습니다.
세라: 그 밤이에요. 그 밤의 저녁이｜여기 붉게 걸려 있어요.
세라: 선배님들은 여기 안 계세요.｜성으로 가셨으니까요.

[ev4_stilled_free]
세라: 다시 흘러요. 식탁을 치우고…｜문으로 가셨어요. 그 밤처럼요.
카엘: (누가 이 밤을 붙들어 두었나.)

[ev4_door_rest]
세라: 수녀원 빵이에요. 백 년 된 건 아니고요.｜제가 싸 왔어요. 드세요.

[ev4_door_wood]
카엘: (나무는 백 년을 못 버틴다. 돌이다.)

[ev4_bride_intro]
엘제베트: 어머, 백 년 만의 손님이네.｜작은 수녀까지 데리고.
엘제베트: 거울은 거짓말을 못 해.｜보렴, 나는 아직 열여섯이야.
세라: 닻의 거울이에요. 저 얼굴은｜거울이 붙들고 있는 거예요!

[ev4_bride_face]
엘제베트: …비추지 마.｜그 얼굴은 내 것이 아니야!

[ev4_bride_bind]
엘제베트: 사냥꾼은 거기 있으렴.｜작은 수녀, 그 등불 이리 주렴.
세라: 싫어요.｜이건 저한테 남기신 거예요!

[ev4_bride_sent]
엘제베트: …세월이 이렇게 무거웠구나.
카엘: 잘 가십시오.
카밀라: 언니. 시들지 않는 장미는｜장미가 아니야. 조화지.
해설: 창가에는 아무도 없다.｜장미 향만 남았다.

[ev4_anchor_cross]
세라: 닻종은 두 번 울려야 해요.｜그 밤에서 한 번, 오늘 밤에서 한 번.

[ev4_anchor_past]
아그네스 수녀: 닻종을 치고 떠납니다.｜보러 오셨습니까, 카엘 씨.
카엘: 수녀님. 성에 오르시면—
해설: 닻종이 울린다. 말이 종소리에 묻힌다.
아그네스 수녀: …방금 뭐라고 하셨습니까?｜종이 울려서 듣지 못했습니다.
카엘: …아닙니다. 등불은 잘 전하겠습니다.
아그네스 수녀: 뒤에 올 수녀에게, 입니다.｜꼭 그리하십시오.

[ev4_anchor_home]
해설: 세라가 기도문 앞 절을 외고,｜닻종의 줄을 당긴다.
세라: 들리세요, 선배님?｜뒤에 온 수녀가 답해요.
해설: 거울 한 장에 은빛 갑옷이 스친다.｜돌아보니 없다.
세라: 부르면 달려갈게요. 이제 어디서든요.｜빛이 함께하기를.

[ev4_home]
마르타: 하하! 저녁상은 네 벌이야.｜수녀님 자리도 놨어!
```

Lines of the voices that are new: Agnes — 합쇼체, exact, 「카엘 씨」; the sisters — 합쇼체, shorter; Elsebeth — sweet slow 해체, 「~렴」, 「어머」; Camilla — cool 반말, one line; Hadwin I's 「허,」 and Hadwin's 「…」 as in chapter 1.

### 8.3 The inn talk, whole — 「여관의 밤 — 남긴 등불」 (`p2.inn.night1`; the hunter and Sera; seeing it raises her lantern to level 3)

```ko
[ev4_inn_night_1]
해설: 흑묘 여관. 식탁에 수프 네 그릇.｜엘리제는 의자에서 잠들었다.
마르타: 수프 네 그릇! 식기 전에 먹어.｜수녀님도, 사냥꾼 양반도.
세라: 잘 먹겠습니다. …따뜻해요.
세라: 사냥꾼님. 하나 여쭤봐도 돼요?
카엘: 물으십시오.
세라: 아그네스 수녀님은 어떤 분이셨어요?｜저는 이름하고 기도문 앞 절밖에 몰라요.
카엘: 차분한 분이었습니다.｜제 말을 한 번 고쳐 주셨습니다.
세라: 고쳐요?
카엘: 「돌아와서, 입니다. 꼭 그리하십시오.」｜그 밤의 식탁에서 들었습니다.
세라: …그런데 돌아오지 못하셨네요.
카엘: 말하려 했습니다. 종이 울려서｜한 마디도 닿지 않았습니다.
세라: 그래도 등불은 닿았어요.｜백 년이 걸렸지만요.
세라: 저는 기도만 하고 있지 않으려고｜수녀가 됐어요.
세라: 그런데 오늘 초를 켜면서 알았어요.｜기도는 뒤에 올 사람한테 남기는 거예요.
카엘: 뒷줄은 아직 없다고 했지요.
세라: 네. 앞 절뿐이에요. 뒷줄은 제가 찾을게요.｜약속…은 엘리제 거죠?
엘리제: …약속….
세라: 후후. 그럼 저는 이렇게 할게요.｜빛이 함께하기를.
카엘: (등불 하나가 식탁을 밝힌다.｜촛불은 작아도, 라고 했던가.)
마르타: 자, 한 그릇 더! 내일도 밤은 길어.
```

---

## 9. The ids

Start: the plan's default ids. Changed, each with its reason: section `cells` → **`ward`** 「병자의 방」 (the cells were Sera's stretch in the plan; the owner's answer puts her in the chapel, and 1697 needs a room for its fight inside the house) · the section `stilled` keeps its id but is labelled **「긴 식탁의 방」** (one label for both nights; 「멈춘 자리」 is the banner tonight) · new bell **`hill_bell`** on the near side of the gorge in both nights (crossing at the broken bridge itself, no walk back to the graveyard's bell) · the hill's post raises **`hill.hang`**, not `bell.hang` (chapter 1's `ev_hang_bell` listens to that) · music id `inn_night` dropped (`table_warm` is the same recording) · the boss group is **`bride`**, not `boss` (the ossuary's group has that name) · sequences are `ev4_*`. New flags beside the plan's 22: `gate_held`, `sera_convent`.

```json ids
{
  "piece": 2,
  "end": "r2",
  "guard": "done:ev_ending_home",
  "dialogPrefix": "p2.",
  "areas": {
    "rosehill_now": { "name": "수녀원 언덕", "sub": "끊긴 다리와 장미 담장", "era": "now", "twin": "rosehill_past", "room": "field", "music": "hill_now" },
    "rosehill_past": { "name": "수녀원 언덕", "sub": "길 떠날 채비를 하는 밤", "era": "past", "twin": "rosehill_now", "room": "field", "music": "hill_past" },
    "convent_now": { "name": "장미 수녀원", "sub": "가시 장미가 덮은 집", "era": "now", "twin": "convent_past", "room": "hall", "music": "convent_now" },
    "convent_past": { "name": "장미 수녀원", "sub": "촛불 켠 수녀원", "era": "past", "twin": "convent_now", "room": "hall", "music": "convent_past" },
    "inn_now": { "name": "흑묘 여관", "sub": "늦은 저녁의 식탁", "era": "now", "twin": null, "room": "hall", "music": "table_warm" }
  },
  "areaFlags": {
    "rosehill_now": ["bridge_bell", "sera_convent"],
    "rosehill_past": ["bridge_bell", "gate_held"],
    "convent_now": ["thorn_court", "shutter_n", "shutter_s", "lantern_left", "lantern_found", "candles_lit", "stilled_freed", "prop_stone", "prop_wood", "elsebeth_sent", "anchor_now", "sera_convent"],
    "convent_past": ["shutter_n", "shutter_s", "lantern_left", "prop_stone", "prop_wood", "anchor_past"],
    "graveyard_now": ["p2_open"],
    "graveyard_past": ["p2_open"],
    "eshville_past": ["p2_open"]
  },
  "sections": {
    "rosehill": { "lane": "묘지 뒷길", "gorge": "골짜기 다리", "wall": "장미 담장" },
    "convent": { "court": "앞뜰", "cloister": "회랑", "mirrors": "거울 복도", "ward": "병자의 방", "chapel": "예배당", "stilled": "긴 식탁의 방", "rest": "문 앞", "boss": "거울 방" },
    "inn": { "table": "식탁" }
  },
  "spawns": {
    "rosehill_now": ["default", "from_graveyard", "bell", "far", "from_convent"],
    "rosehill_past": ["default", "from_graveyard", "bell", "far", "from_convent"],
    "convent_now": ["default", "gate", "cloister", "mirrors", "chapel", "rest", "boss", "anchor"],
    "convent_past": ["default", "gate", "cloister", "mirrors", "chapel", "rest", "boss", "anchor"],
    "inn_now": ["default", "door"]
  },
  "addToExisting": {
    "graveyard_now": { "spawns": ["from_rosehill"], "exits": ["to_rosehill"] },
    "graveyard_past": { "spawns": ["from_rosehill"], "exits": ["to_rosehill"] },
    "eshville_now": { "exits": ["to_inn"] },
    "eshville_past": { "exits": ["to_inn"], "enemyGroups": ["st_deep"] }
  },
  "exits": [
    { "area": "graveyard_now", "id": "to_rosehill", "to": "rosehill_now", "spawn": "from_graveyard", "label": "수녀원 언덕", "locked": "story:rosegate" },
    { "area": "graveyard_past", "id": "to_rosehill", "to": "rosehill_past", "spawn": "from_graveyard", "label": "수녀원 언덕", "locked": "story:rosegate" },
    { "area": "rosehill_now", "id": "to_graveyard", "to": "graveyard_now", "spawn": "from_rosehill", "label": "안개의 묘지", "locked": null },
    { "area": "rosehill_past", "id": "to_graveyard", "to": "graveyard_past", "spawn": "from_rosehill", "label": "안개의 묘지", "locked": null },
    { "area": "rosehill_now", "id": "to_convent", "to": "convent_now", "spawn": "gate", "label": "장미 수녀원", "locked": "story:rosewall" },
    { "area": "rosehill_past", "id": "to_convent", "to": "convent_past", "spawn": "gate", "label": "장미 수녀원", "locked": "story:conventgate" },
    { "area": "convent_now", "id": "to_rosehill", "to": "rosehill_now", "spawn": "from_convent", "label": "수녀원 언덕", "locked": null },
    { "area": "convent_past", "id": "to_rosehill", "to": "rosehill_past", "spawn": "from_convent", "label": "수녀원 언덕", "locked": null },
    { "area": "eshville_now", "id": "to_inn", "to": "inn_now", "spawn": "door", "label": "흑묘 여관", "locked": "story:inn" },
    { "area": "eshville_past", "id": "to_inn", "to": "inn_past", "spawn": "door", "label": "주막", "locked": "not_built" },
    { "area": "inn_now", "id": "to_eshville", "to": "eshville_now", "spawn": "inn", "label": "에슈빌", "locked": null }
  ],
  "sharedEvents": ["bell.ring", "rest", "ring.hook"],
  "hotspots": [
    { "area": "rosehill_now", "id": "hill_bell", "kind": "bell", "event": "bell.ring", "label": "종 치기" },
    { "area": "rosehill_now", "id": "bridge_sign", "kind": "sign", "event": "sign.bridge", "label": "끊긴 다리" },
    { "area": "rosehill_now", "id": "bridge_bell", "kind": "bell", "event": "bell.ring", "label": "종 치기", "state": "bridge_bell" },
    { "area": "rosehill_now", "id": "gorge_ring", "kind": "ring", "event": "ring.hook", "label": "채찍 걸기" },
    { "area": "rosehill_now", "id": "hill_rest", "kind": "rest", "event": "rest", "label": "촛불" },
    { "area": "rosehill_past", "id": "hill_bell", "kind": "bell", "event": "bell.ring", "label": "종 치기" },
    { "area": "rosehill_past", "id": "bridge_bell", "kind": "bell", "event": "hill.hang", "label": "길종 걸기", "note": "with flag bridge_bell: event bell.ring, label 종 치기" },
    { "area": "rosehill_past", "id": "gorge_ring", "kind": "ring", "event": "ring.hook", "label": "채찍 걸기" },
    { "area": "rosehill_past", "id": "hill_rest", "kind": "rest", "event": "rest", "label": "촛불" },
    { "area": "convent_now", "id": "court_rest", "kind": "rest", "event": "rest", "label": "촛불" },
    { "area": "convent_now", "id": "bell_cloister", "kind": "bell", "event": "bell.ring", "label": "종 치기" },
    { "area": "convent_now", "id": "bell_mirrors", "kind": "bell", "event": "bell.ring", "label": "종 치기" },
    { "area": "convent_now", "id": "bell_chapel", "kind": "bell", "event": "bell.ring", "label": "종 치기" },
    { "area": "convent_now", "id": "chapel_rest", "kind": "rest", "event": "rest", "label": "촛불" },
    { "area": "convent_now", "id": "reliquary", "kind": "chest", "event": "chapel.case", "label": "유리함" },
    { "area": "convent_now", "id": "mirror_door", "kind": "door", "event": "door.mirror", "label": "거울 방" },
    { "area": "convent_now", "id": "door_rest", "kind": "rest", "event": "rest", "label": "촛불" },
    { "area": "convent_now", "id": "anchor_bell", "kind": "bell", "event": "anchor.ring", "label": "닻종" },
    { "area": "convent_past", "id": "court_rest", "kind": "rest", "event": "rest", "label": "촛불" },
    { "area": "convent_past", "id": "bell_cloister", "kind": "bell", "event": "bell.ring", "label": "종 치기" },
    { "area": "convent_past", "id": "bell_mirrors", "kind": "bell", "event": "bell.ring", "label": "종 치기" },
    { "area": "convent_past", "id": "bell_chapel", "kind": "bell", "event": "bell.ring", "label": "종 치기" },
    { "area": "convent_past", "id": "night_grille", "kind": "door", "event": "door.grille", "label": "안쪽 문" },
    { "area": "convent_past", "id": "shutter_n", "kind": "lever", "event": "chapel.shutter", "label": "덧문 닫기" },
    { "area": "convent_past", "id": "shutter_s", "kind": "lever", "event": "chapel.shutter", "label": "덧문 닫기" },
    { "area": "convent_past", "id": "chapel_rest", "kind": "rest", "event": "rest", "label": "촛불" },
    { "area": "convent_past", "id": "reliquary", "kind": "chest", "event": "chapel.case", "label": "유리함" },
    { "area": "convent_past", "id": "mirror_prop", "kind": "lever", "event": "mirror.prop", "label": "덧문 받치기" },
    { "area": "convent_past", "id": "anchor_bell", "kind": "bell", "event": "anchor.ring", "label": "닻종" },
    { "area": "inn_now", "id": "inn_table", "kind": "sign", "event": "inn.table", "label": "식탁" }
  ],
  "triggers": [
    { "area": "rosehill_now", "id": "hill_enter", "event": "hill.enter" },
    { "area": "rosehill_now", "id": "gorge_edge", "event": "gorge.edge" },
    { "area": "rosehill_past", "id": "bridge_mid", "event": "bridge.mid" },
    { "area": "rosehill_past", "id": "gate_press", "event": "gate.press" },
    { "area": "convent_now", "id": "hedge_near", "event": "hedge.near" },
    { "area": "convent_now", "id": "court_enter", "event": "court.enter" },
    { "area": "convent_now", "id": "cloister_enter", "event": "cloister.enter" },
    { "area": "convent_now", "id": "corridor_gap", "event": "corridor.gap" },
    { "area": "convent_now", "id": "corridor_east", "event": "corridor.east" },
    { "area": "convent_now", "id": "chapel_enter", "event": "chapel.enter" },
    { "area": "convent_now", "id": "stilled_enter", "event": "stilled.enter" },
    { "area": "convent_now", "id": "door_guard", "event": "door.guard" },
    { "area": "convent_now", "id": "bride_enter", "event": "bride.enter" },
    { "area": "convent_past", "id": "ward_burst", "event": "ward.burst" },
    { "area": "convent_past", "id": "grille_near", "event": "grille.near" },
    { "area": "convent_past", "id": "chapel_bats", "event": "chapel.bats" },
    { "area": "convent_past", "id": "table_past", "event": "table.past" }
  ],
  "enemyGroups": [
    { "area": "eshville_past", "id": "st_deep", "kinds": { "plague_corpse": 3 }, "state": "p2_open" },
    { "area": "rosehill_now", "id": "hill_ghosts", "kinds": { "ghost_nun": 3 } },
    { "area": "rosehill_now", "id": "hill_bend", "kinds": { "skeleton_soldier": 2, "skeleton_mage": 1 } },
    { "area": "rosehill_now", "id": "gorge_bats", "kinds": { "bat": 4 } },
    { "area": "rosehill_now", "id": "wall_bones", "kinds": { "skeleton_soldier": 3 }, "state": "bridge_bell" },
    { "area": "rosehill_past", "id": "hill_corpses", "kinds": { "plague_corpse": 3 } },
    { "area": "rosehill_past", "id": "gate_corpses", "kinds": { "plague_corpse": 5 }, "yard": true },
    { "area": "convent_now", "id": "court_well", "kinds": { "bat": 5, "skeleton_mage": 1 } },
    { "area": "convent_now", "id": "cloister", "kinds": { "ghost_nun": 3, "skeleton_soldier": 2 }, "yard": true },
    { "area": "convent_now", "id": "corridor_maids", "kinds": { "mirror_maid": 2 } },
    { "area": "convent_now", "id": "ward_ghost", "kinds": { "ghost_nun": 1 } },
    { "area": "convent_now", "id": "chapel_weep_1", "kinds": { "ghost_nun": 3 } },
    { "area": "convent_now", "id": "chapel_weep_2", "kinds": { "ghost_nun": 3 } },
    { "area": "convent_now", "id": "chapel_door", "kinds": { "ghost_nun": 2, "skeleton_soldier": 1 } },
    { "area": "convent_now", "id": "door_guard", "kinds": { "gravekeeper_armor": 1 } },
    { "area": "convent_now", "id": "bride", "kinds": { "elsebeth": 1 } },
    { "area": "convent_past", "id": "ward_dead", "kinds": { "plague_corpse": 4 } },
    { "area": "convent_past", "id": "chapel_bats_n", "kinds": { "bat": 4 } },
    { "area": "convent_past", "id": "chapel_bats_s", "kinds": { "bat": 4 } },
    { "area": "convent_past", "id": "mirror_maid_past", "kinds": { "mirror_maid": 1 } }
  ],
  "kinds": {
    "ghost_nun": { "name": "유령 수녀", "model": "nun", "ai": "ghost" },
    "mirror_maid": { "name": "거울 시녀", "model": "mirror_maid", "ai": "mirror_maid" },
    "elsebeth": { "name": "엘제베트", "model": "elsebeth", "model2": "elsebeth_old", "ai": "elsebeth", "boss": true }
  },
  "models": ["agnes", "nun", "mirror_maid", "elsebeth", "elsebeth_old", "camilla"],
  "handProps": ["w_thorn_whip", "w_gold_cup", "w_lantern_staff"],
  "people": {
    "sister": "수녀",
    "sister_watch": "망보는 수녀",
    "sister_ward": "병자 곁의 수녀",
    "sister_young": "어린 수녀",
    "elsebeth": "엘제베트",
    "glass_voice": "거울 속 목소리",
    "camilla": "카밀라"
  },
  "bells": [
    { "id": "hill_bell", "area": "rosehill", "nights": "both", "event": "bell.ring" },
    { "id": "bridge_bell", "area": "rosehill", "nights": "1697: hung by the player; tonight: with flag bridge_bell", "event": "hill.hang, then bell.ring" },
    { "id": "bell_cloister", "area": "convent", "nights": "both", "event": "bell.ring" },
    { "id": "bell_mirrors", "area": "convent", "nights": "both", "event": "bell.ring" },
    { "id": "bell_chapel", "area": "convent", "nights": "both", "event": "bell.ring" },
    { "id": "anchor_bell", "area": "convent", "nights": "both", "event": "anchor.ring" }
  ],
  "bellMarks": [
    { "id": "smithy_order", "area": "eshville_past", "verb": "맡긴다", "flag": "whip_left" },
    { "id": "bridge_bell", "area": "rosehill_past", "verb": "건다", "flag": "bridge_bell" },
    { "id": "shutter_n", "area": "convent_past", "verb": "닫는다", "flag": "shutter_n" },
    { "id": "shutter_s", "area": "convent_past", "verb": "닫는다", "flag": "shutter_s" },
    { "id": "reliquary", "area": "convent_past", "verb": "맡긴다", "flag": "lantern_left" },
    { "id": "mirror_prop", "area": "convent_past", "verb": "받친다", "flag": "prop_stone" },
    { "id": "anchor_bell", "area": "convent_past", "verb": "울린다", "flag": "anchor_past" }
  ],
  "lightables": [
    { "area": "convent_now", "id": "hedge_court", "kind": "thorn", "group": "court" },
    { "area": "convent_now", "id": "m3", "kind": "mirror", "group": "corridor" },
    { "area": "convent_now", "id": "m4", "kind": "mirror", "group": "corridor" },
    { "area": "convent_now", "id": "c1", "kind": "candle", "group": "chapel" },
    { "area": "convent_now", "id": "c2", "kind": "candle", "group": "chapel" },
    { "area": "convent_now", "id": "c3", "kind": "candle", "group": "chapel" },
    { "area": "convent_now", "id": "c4", "kind": "candle", "group": "chapel" },
    { "area": "convent_now", "id": "c5", "kind": "candle", "group": "chapel" },
    { "area": "convent_now", "id": "c6", "kind": "candle", "group": "chapel" },
    { "area": "convent_now", "id": "c7", "kind": "candle", "group": "chapel" },
    { "area": "convent_now", "id": "b1", "kind": "mirror", "group": "bride" },
    { "area": "convent_now", "id": "b2", "kind": "mirror", "group": "bride" },
    { "area": "convent_now", "id": "b3", "kind": "mirror", "group": "bride" },
    { "area": "convent_now", "id": "b4", "kind": "mirror", "group": "bride" }
  ],
  "mirrors": [
    { "id": "m1", "section": "mirrors", "shows": "twin" },
    { "id": "m2", "section": "mirrors", "shows": "twin" },
    { "id": "m3", "section": "mirrors", "shows": "twin" },
    { "id": "m4", "section": "mirrors", "shows": "twin" },
    { "id": "b1", "section": "boss", "shows": "face" },
    { "id": "b2", "section": "boss", "shows": "face" },
    { "id": "b3", "section": "boss", "shows": "face" },
    { "id": "b4", "section": "boss", "shows": "face" }
  ],
  "stands": ["stand_court", "stand_cloister", "stand_mirrors", "stand_chapel_w", "stand_chapel_e"],
  "wind": [
    { "id": "draught_n", "when": "!shutter_n", "hard": true },
    { "id": "draught_s", "when": "!shutter_s", "hard": true },
    { "id": "draught_rose", "when": null, "hard": false }
  ],
  "stilled": { "group": "hall", "ids": ["s1", "s2", "s3", "s4", "s5", "s6", "s7"] },
  "flags": {
    "p2_open": { "means": "조각 2가 열렸다 (묘지 옆문이 열려 있고, 그 밤의 큰길이 깊어졌다)", "world": true, "quiet": false, "set": ["ev4_open"], "read": ["area:graveyard_now/rose_gate", "area:graveyard_past/rose_gate", "area:eshville_past/st_deep", "ev4_deep_street", "ev4_side_gate", "ev4_talk_elise", "ev4_talk_hadwin", "ev4_talk_alberto", "ev4_talk_edmund", "ev4_order"] },
    "whip_left": { "means": "그 밤의 대장간에 채찍 자루의 쇠를 맡겼다", "world": false, "quiet": false, "set": ["ev4_order"], "read": ["ev4_temper_home", "ev4_deep_street", "ev4_talk_hadwin", "chronicle:smith_chest"] },
    "whip_tempered": { "means": "첫 백 년 벼림을 받았다 (채찍 피해 1.15배)", "world": false, "quiet": false, "set": ["ev4_temper_home"], "read": ["rules:GROWTH.temper", "chronicle:smith_chest"] },
    "bridge_bell": { "means": "다리 건너 종대에 길종을 걸었다", "world": true, "quiet": false, "set": ["ev4_hang"], "read": ["area:rosehill_now/bridge_bell", "area:rosehill_past/bridge_bell", "rules:GROWTH.roadBells", "ev4_wall_now", "chronicle:bridge_bell"] },
    "gate_held": { "means": "그 밤의 수녀원 문을 지켰다 (문이 열려 있다)", "world": true, "quiet": true, "set": ["ev4_gate_held"], "read": ["area:rosehill_past/to_convent", "area:rosehill_past/agnes"] },
    "met_agnes": { "means": "아그네스 수녀를 만났다", "world": false, "quiet": false, "set": ["ev4_gate_held"], "read": ["ev4_court_past", "talk:p2.agnes.court"] },
    "sera_convent": { "means": "세라가 장미 담장에 와 있다 (등불대마다 선다)", "world": true, "quiet": true, "set": ["ev4_sera_wall"], "read": ["area:rosehill_now/to_convent", "area:convent_now/sera", "ev4_wall_now"] },
    "thorn_court": { "means": "앞뜰의 핏빛 가시가 걷혔다", "world": true, "quiet": true, "set": ["ev4_hedge_open"], "read": ["area:convent_now/hedge_court", "ev4_hedge"] },
    "shutter_n": { "means": "그 밤에 예배당 북쪽 덧문을 닫았다", "world": true, "quiet": true, "set": ["ev4_shutter_n"], "read": ["area:convent_past/shutter_n", "area:convent_now/draught_n", "ev4_shutter_s", "ev4_chapel_changed", "chronicle:seven_candles"] },
    "shutter_s": { "means": "그 밤에 예배당 남쪽 덧문을 닫았다", "world": true, "quiet": true, "set": ["ev4_shutter_s"], "read": ["area:convent_past/shutter_s", "area:convent_now/draught_s", "ev4_shutter_n", "ev4_chapel_changed", "chronicle:seven_candles"] },
    "lantern_left": { "means": "아그네스의 등불을 유리함에 넣었다", "world": true, "quiet": true, "set": ["ev4_case_past"], "read": ["area:convent_past/reliquary", "area:convent_now/reliquary", "ev4_chapel_changed", "ev4_case_now", "chronicle:for_the_next"] },
    "prop_stone": { "means": "거울 방 덧문을 받침돌로 받쳤다", "world": true, "quiet": true, "set": ["ev4_prop", "ev4_prop_again"], "read": ["area:convent_past/mirror_prop", "area:convent_now/mirror_door", "ev4_bride_intro", "ev4_door_wood", "chronicle:mirror_shutters"] },
    "prop_wood": { "means": "거울 방 덧문을 받침목으로 받쳤다 (백 년 뒤 삭는다)", "world": true, "quiet": true, "set": ["ev4_prop"], "read": ["area:convent_past/mirror_prop", "area:convent_now/mirror_door", "ev4_door_wood", "ev4_prop_again"] },
    "lantern_found": { "means": "세라가 유리함에서 아그네스의 등불을 받았다", "world": true, "quiet": true, "set": ["ev4_case_now"], "read": ["area:convent_now/reliquary", "ev4_chapel_changed", "chronicle:for_the_next"] },
    "candles_lit": { "means": "기도초 일곱 자루가 모두 켜졌다 (안쪽 문이 열려 있다)", "world": true, "quiet": true, "set": ["ev4_candles_lit"], "read": ["area:convent_now/chapel_door", "chronicle:seven_candles"] },
    "sera_walked": { "means": "세라의 대목(예배당)을 마쳤다", "world": false, "quiet": false, "set": ["ev4_candles_lit"], "read": ["ev4_chapel_door_clear", "ev4_bride_bind"] },
    "stilled_freed": { "means": "긴 식탁의 방에 멈춰 있던 그 밤이 다시 흘렀다", "world": true, "quiet": true, "set": ["ev4_stilled_free"], "read": ["area:convent_now/stilled", "ev4_stilled_enter", "chronicle:first_stilled"] },
    "mirrors_lit": { "means": "거울 방의 거울 넷에 등불이 닿았다", "world": false, "quiet": false, "set": ["ev4_bride_face"], "read": ["ev4_retry_bride", "ev4_bride_bind"] },
    "elsebeth_knelt": { "means": "엘제베트가 무릎을 꿇었다", "world": false, "quiet": false, "set": ["ev4_bride_kneel"], "read": ["ev4_bride_sent"] },
    "elsebeth_sent": { "means": "엘제베트를 조종으로 보냈다", "world": true, "quiet": true, "set": ["ev4_bride_sent"], "read": ["area:convent_now/thorns", "ev4_bride_intro", "ev4_retry_bride", "ev4_anchor_cross", "ev4_anchor_past", "chronicle:unfading_rose"] },
    "anchor_past": { "means": "그 밤에 아그네스 수녀가 닻종을 한 번 쳤다", "world": true, "quiet": true, "set": ["ev4_anchor_past"], "read": ["area:convent_past/anchor_bell", "ev4_anchor_cross", "ev4_anchor_back", "ev4_anchor_home", "chronicle:mirror_anchor"] },
    "anchor_now": { "means": "오늘 밤 세라가 닻종으로 답했다 (장미 수녀원이 굳었다)", "world": true, "quiet": true, "set": ["ev4_anchor_home"], "read": ["area:convent_now/anchor_bell", "ev4_anchor_back", "chronicle:mirror_anchor"] },
    "sera_joined": { "means": "세라가 합류했다 (등불 2단계)", "world": false, "quiet": false, "set": ["ev4_anchor_home"], "read": ["ev4_home", "ev4_inn_night_1", "ev4_talk_elise", "ev4_talk_alberto", "rules:callLevel", "ui:callerBust", "area:eshville_now/to_inn"] },
    "inn_night_1": { "means": "첫 여관의 밤을 보았다 (등불 3단계)", "world": false, "quiet": false, "set": ["ev4_inn_night_1"], "read": ["ev4_home", "ev4_inn_again", "rules:callLevel", "ui:innList"] }
  },
  "reusedFlags": ["pending_change", "never"],
  "items": {
    "agnes_lantern": { "name": "아그네스의 등불", "kind": "keepsake", "desc": "「뒤에 올 수녀에게」. 백 년을 유리함에서 기다렸다." },
    "prayer_first": { "name": "기도문 앞 절", "kind": "letter", "desc": "아그네스 수녀의 기도. 뒷줄은 아직 적히지 않았다." }
  },
  "reusedItems": ["road_bell"],
  "choices": {
    "prop_stone": { "name": "받침돌", "line": "돌은 백 년을 버틴다" },
    "prop_wood": { "name": "받침목", "line": "나무는 백 년을 못 버틴다" }
  },
  "chronicle": {
    "bridge_bell": { "order": 9, "kind": "blank", "title": "골짜기 다리의 길종", "text": "수녀원 가는 다리는 끊겼고, 건너편 종대는 비어 있다.", "past": "그 밤 — 다리 건너 빈 종대에 길종을 걸었다.", "now": "오늘 밤 — 녹슨 길종이 백 년째 걸려 있다. 끊긴 다리 너머에서 건널 수 있다." },
    "seven_sisters": { "order": 10, "kind": "line", "title": "일곱 수녀", "text": "1697년 붉은 달 밤, 장미 수녀원의 아그네스 수녀와 자매 여섯이 길 떠날 채비를 했다. 달이 지기 전에 성에 올랐다." },
    "for_the_next": { "order": 11, "kind": "blank", "title": "뒤에 올 수녀에게", "text": "수녀원 예배당의 유리함은 백 년째 비어 있다.", "past": "그 밤 — 아그네스 수녀의 등불을 유리함에 넣었다.", "now": "오늘 밤 — 등불이 유리 속에서 백 년을 기다렸다. 세라가 받았다." },
    "seven_candles": { "order": 12, "kind": "blank", "title": "기도초 일곱 자루", "text": "예배당의 초는 백 년째 켜지지 않는다. 바람이 지나는 집이 되었다.", "past": "그 밤 — 예배당의 쇠 덧문 둘을 닫았다.", "now": "오늘 밤 — 덧문이 녹슨 채 닫혀 있다. 일곱 자루가 모두 켜졌다." },
    "mirror_shutters": { "order": 13, "kind": "blank", "title": "거울 방의 덧문", "text": "거울 방의 덧문은 닫힌 채 녹슬었다.", "past": "그 밤 — 거울 방 덧문을 받침돌로 받쳤다.", "now": "오늘 밤 — 덧문이 백 년째 열려 있다. 등불이 거울에 닿았다." },
    "unfading_rose": { "order": 14, "kind": "line", "title": "시들지 않는 장미", "text": "백작의 첫 신부 엘제베트는 거울의 닻을 붙들고 열여섯의 얼굴로 지냈다. 1797년, 등불이 거울에 닿자 제 나이가 돌아왔다. 조종이 그녀를 보냈다." },
    "mirror_anchor": { "order": 15, "kind": "blank", "title": "거울의 닻", "text": "수녀원의 닻종은 백 년째 울리지 않는다.", "past": "그 밤 — 아그네스 수녀가 닻종을 한 번 쳤다.", "now": "오늘 밤 — 세라가 답했다. 장미 수녀원이 굳었다." },
    "smith_chest": { "order": 16, "kind": "blank", "title": "대장간의 궤짝", "text": "채찍 비질리아의 손잡이가 닳았다. 좋은 쇠는 묵혀야 하는데, 대장간에는 묵힐 세월이 없다.", "past": "그 밤 — 하드윈 1세에게 채찍 자루에 감을 쇠를 맡겼다.", "now": "오늘 밤 — 백 년 묵힌 쇠로 채찍을 벼렸다." },
    "first_stilled": { "order": 17, "kind": "line", "title": "멈춘 자리", "text": "장미 수녀원의 긴 식탁에 그 밤의 저녁이 붉게 멈춰 있었다. 종소리에 다시 흘렀다. 누가 붙들어 두었는지는 적혀 있지 않다." },
    "broken_prayer": { "order": 25, "kind": "blank", "title": "끊긴 기도", "text": "아그네스 수녀의 기도는 앞 절만 전한다. 뒷줄은 적혀 있지 않다.", "open": "never" }
  },
  "objectives": {
    "to_forge_past": "그 밤 대장간에 들른다",
    "to_convent": "장미 수녀원으로 간다",
    "cross_bridge": "그 밤의 다리를 건넌다",
    "hang_bridge_bell": "다리 건너에 길종을 건다",
    "hold_gate": "수녀원 문을 지킨다",
    "meet_agnes": "아그네스 수녀를 만난다",
    "back_tonight": "다리 건너 종에서 오늘 밤으로",
    "part_thorns": "등불로 가시를 걷는다",
    "through_cloister": "회랑을 지나 안으로 간다",
    "read_mirrors": "거울에 비친 밤으로 건넌다",
    "to_chapel": "예배당으로 간다",
    "close_shutters": "그 밤 예배당 덧문을 닫는다",
    "leave_lantern": "등불을 유리함에 넣는다",
    "prop_shutters": "거울 방 덧문을 받친다",
    "to_chapel_bell": "예배당 종에서 오늘 밤으로",
    "open_case": "유리함을 연다",
    "sera_candles": "세라 — 일곱 촛불을 켠다",
    "kael_candles": "등불대에서 초를 켠다",
    "to_door": "거울 방 문 앞으로 간다",
    "wake_stilled": "멈춘 그 밤을 종으로 깨운다",
    "prop_again": "그 밤에 돌로 다시 받친다",
    "face_bride": "엘제베트와 맞선다",
    "light_mirrors": "등불로 거울 넷을 비춘다",
    "sera_last": "세라 — 등불을 두 번 비춘다",
    "send_bride": "조종으로 보낸다",
    "to_anchor_past": "그 밤의 닻종으로 간다",
    "ring_anchor_now": "오늘 밤의 닻종을 울린다",
    "to_inn": "흑묘 여관에 들른다",
    "r2_end": "종소리가 두 겹 넓어졌다"
  },
  "reusedObjectives": ["ring_big_bell"],
  "prompts": {
    "temper": { "label": "벼림", "tip": "그 밤 대장간에 맡기면 백 년 묵힌 쇠가 된다" },
    "thorn": { "label": "가시", "tip": "등불대에서 「솜씨」 — 등불이 가시를 걷는다" },
    "mirror_read": { "label": "거울", "tip": "거울에는 다른 밤의 같은 자리가 비친다" },
    "mirror_light": { "label": "거울 비추기", "tip": "거울 가까이에서 「솜씨」 — 등불을 비춘다" },
    "candle_light": { "label": "초 켜기", "tip": "초 가까이에서 「솜씨」 — 초를 켠다" },
    "play_sera": { "label": "세라", "tip": "세라 — 「공격」 지팡이, 「솜씨」 발밑의 등불" },
    "stilled": { "label": "멈춘 자리", "tip": "멈춘 자리에서 「종」을 짧게 — 다시 흐른다" },
    "knell2": { "label": "조종", "tip": "무릎 꿇은 이 앞에서 「종」을 길게 — 조종" },
    "anchor": { "label": "닻종", "tip": "닻종 앞에서 「종」을 길게 — 닻종을 울린다" },
    "inn_night": { "label": "여관의 밤", "tip": "여관의 밤 — 이야기를 들으면 솜씨가 자란다" }
  },
  "toasts": {
    "order_left": "맡겼다 — 채찍 자루의 쇠",
    "tempered": "벼렸다 — 채찍 비질리아",
    "reso_grown": "울림 눈금이 조금 자랐다",
    "thorn_open": "걷혔다 — 핏빛 가시",
    "mirror_lit": "비췄다 — 거울",
    "wind": "바람이 세다 — 초가 버티지 못한다",
    "shutter_closed": "닫았다 — 예배당 덧문",
    "lantern_in": "넣었다 — 아그네스의 등불",
    "propped_stone": "받쳤다 — 받침돌",
    "propped_wood": "받쳤다 — 받침목",
    "candles": "켰다 — 기도초 일곱 자루",
    "stilled_free": "다시 흐른다 — 멈춘 그 밤",
    "stilled_hit": "멈춘 그 밤은 베이지 않는다",
    "door_shut": "덧문이 닫혀 있다 — 빛이 거울에 닿지 않는다",
    "bride_young": "거울이 어두운 동안 그녀는 시들지 않는다",
    "no_bell": "세라에게는 종 조각이 없다",
    "anchor_mute": "닻종이 울리지 않는다 — 그 밤이 먼저다",
    "joined": "세라가 함께한다 — 등불의 음이 종 조각에 옮았다",
    "ring3": "종소리가 불탄 목장과 요새 터까지 닿는다",
    "lantern_grown": "세라의 등불이 한 단계 자랐다",
    "gate_shut": "수녀원 언덕 — 지금은 열리지 않는다"
  },
  "banners": {
    "ch4": { "title": "4장 — 장미 수녀원", "sub": "뒤에 올 수녀에게" },
    "end2": { "title": "달이 두 칸 기울었다", "sub": "종소리가 한 겹 더 멀리 닿는다" },
    "bridge_changed": { "title": "오늘 밤이 달라졌다", "sub": "다리 건너에 길종이 걸려 있다" },
    "chapel_changed": { "title": "오늘 밤이 달라졌다", "sub": "덧문이 닫혔다. 등불이 기다린다" },
    "stilled": { "title": "멈춘 자리", "sub": "그 밤의 저녁이 붉게 서 있다" },
    "anchor": { "title": "오늘 밤이 달라졌다", "sub": "장미 수녀원이 굳었다" },
    "play_sera": { "title": "세라 — 예배당", "sub": "일곱 촛불" },
    "play_kael": { "title": "카엘 — 예배당 문", "sub": "남은 것들" },
    "play_sera_boss": { "title": "세라 — 거울 방", "sub": "남기신 등불" }
  },
  "boss": {
    "elsebeth": { "name": "엘제베트", "sub": "백작의 첫 신부" },
    "elsebeth_old": { "name": "시든 신부", "sub": "돌려받는 세월" },
    "attacks": ["가시 채찍", "핏빛 장미", "피의 왈츠", "거울 걸음", "세월 흡수", "마지막 왈츠", "가시 굴레"]
  },
  "endings": {
    "r2": { "title": "블러드 녹턴", "sub": "종소리가 한 겹 더 멀리 닿는다", "home": "에슈빌", "far": ["불탄 목장", "요새 터"], "cont": "이야기는 다음 종소리로 이어집니다", "hint": "화면을 누르면 이어서 한다" }
  },
  "screens": {
    "map": { "rosehill": "수녀원 언덕", "convent": "장미 수녀원", "ranch": "불탄 목장", "fort": "요새 터", "bridge_bell": "다리 건너 길종", "mine": "내가 건 종" },
    "caller": "세라",
    "inn": { "page": "여관의 밤", "empty": "아직 들은 이야기가 없다", "night1": "남긴 등불" },
    "letters": { "bridge": "다리 앞 길종은 두 밤에 다 걸려 있다.", "forge": "그 밤의 대장간은 쇠를 백 년도 묵힌다.", "shutters": "그 밤엔 예배당 덧문이 열려 있었다." }
  },
  "shots": {
    "bridge_gap": "the stumps of the bridge from the near edge, the gorge, the empty bell post beyond",
    "bell_post": "close on the far post as the road bell is hung",
    "agnes_gate": "Agnes in the open gate with her lantern, sisters on the wall behind her",
    "glass_case": "close on the glass case on the side altar as the lantern is set into it",
    "stilled_table": "the long table from the side: seven red still figures, the far door behind them",
    "bride_mirror": "Elsebeth before the four mirrors, each holding her young face",
    "camilla_window": "the high window of the mirror room, a figure against the red moon",
    "anchor_two": "the anchor bell in its frame, one person left of it, one right; the same picture in both nights",
    "anchor_widen": "the camera rises over the convent's roofs while a gold ring runs out over the hill"
  },
  "reusedShots": ["years", "table", "beside"],
  "music": {
    "hill_now": "v1 track s02 (as the graveyard tonight)",
    "hill_past": "v1 track hub (as the village that night)",
    "convent_now": "v1 track s11",
    "convent_past": "v1 track story",
    "boss_bride": "v1 track boss2"
  },
  "reusedMusic": ["table_warm", "dawn_bell", "quiet"],
  "steps": ["caller", "callLevel", "playAs"],
  "playEvents": ["light", "lightCount", "lightClear", "blown", "stilled", "stilledHit", "stilledClear", "bossClamp", "bossBind", "bossUnbind", "noBell"],
  "hostEvents": ["card.closed"],
  "growth": { "roadBells": ["bell_hung", "bridge_bell"], "resoPerBell": 0.4, "resoBase": 3, "resoCap": 5, "temper": ["whip_tempered"], "temperMul": [1, 1.15] },
  "callLevels": [
    { "level": 1, "radius": 190, "stay": 5, "rest": 6 },
    { "level": 2, "radius": 220, "stay": 6, "rest": 5.5, "flag": "sera_joined" },
    { "level": 3, "radius": 250, "stay": 7, "rest": 5, "flag": "inn_night_1" }
  ],
  "sequences": [
    "ev4_open", "ev4_open_card", "ev4_talk_elise", "ev4_talk_hadwin", "ev4_talk_alberto", "ev4_deep_street", "ev4_order", "ev4_temper_home", "ev4_side_gate",
    "ev4_hill_enter", "ev4_hill_ghosts", "ev4_gorge", "ev4_bridge_sign", "ev4_hill_past", "ev4_bridge_mid", "ev4_hang", "ev4_gate_press", "ev4_gate_held", "ev4_court_past",
    "ev4_wall_now", "ev4_sera_wall", "ev4_court_now", "ev4_hedge", "ev4_hedge_open", "ev4_court_well", "ev4_cloister", "ev4_cloister_clear", "ev4_corridor_gap",
    "ev4_cloister_past", "ev4_ward_burst", "ev4_ward_clear", "ev4_grille", "ev4_corridor_east", "ev4_maid_refused", "ev4_maids_clear", "ev4_chapel_wind", "ev4_blown",
    "ev4_chapel_bats", "ev4_shutter_n", "ev4_shutter_s", "ev4_shutters_done", "ev4_case_past", "ev4_table_past", "ev4_prop", "ev4_maid_past_clear",
    "ev4_chapel_changed", "ev4_case_now", "ev4_candles_4", "ev4_candles_lit", "ev4_chapel_door_clear", "ev4_stilled_enter", "ev4_stilled_hit", "ev4_stilled_free",
    "ev4_door_guard", "ev4_door_rest", "ev4_door_wood", "ev4_prop_again", "ev4_bride_intro", "ev4_bride_refusal", "ev4_bride_face", "ev4_bride_bind", "ev4_bride_unbind",
    "ev4_bride_kneel", "ev4_bride_sent", "ev4_retry_bride", "ev4_anchor_cross", "ev4_anchor_past", "ev4_anchor_back", "ev4_anchor_home", "ev4_home", "ev4_inn_night_1",
    "ev4_inn_again", "ev4_no_bell", "ev4_talk_edmund"
  ]
}
```

---

## 10. Contracts — to be copied into the zone notes by the first lane of each zone

Each block names the note and the section number (free on 2026-11-29; if a running lane has taken the number meanwhile, use the next free one and keep the heading). Copy the block whole, then add one line under the note's 「바뀐 것」.

### 10.1 → `docs/v2/AREA_FORMAT.md` §17 — "PIECE 2: lists for the lantern, the wind, the stopped and the mirrors" (WORLD; U2 for the first paragraph, U3 for the rest)

- **Exits and twins.** `to_inn` stands in `eshville_now` and `eshville_past` in the same box (`twin: exits differ` otherwise); the 1697 side is `locked: 'not_built'`. `graveyard_*` gain exit `to_rosehill` and spawn `from_rosehill` in the same box in both nights. A far spawn that the base state cannot reach on foot (`rosehill_now` `far`) is listed in `area.entry`.
- **Five optional lists on an area** (absent = `[]`; `finishArea` fills them in):

```js
lightables: [{ id: 'c1', kind: 'candle' | 'mirror' | 'thorn' | 'fog', x, z, y, r, group, lit: false }],   // what the lantern's light acts on; a thorn or fog row also has a box { x0, x1, z0, z1 } that is solid until lit
stands:     [{ id: 'stand_court', x, z, r: 120 }],                                                       // lantern stands: the call is free here
wind:       [{ id: 'draught_n', x0, x1, z0, z1, period: 6, gust: 1.2, hard: true, when: '!shutter_n' }], // tonight's gusts; `when` = a story flag of that night's deed; hard = blows a candle out even under a light
stilled:    [{ id: 's1', x, z, face: [dx, dz], pose: 'cup' | 'bundle' | 'turn' | 'sit' | 'stand', group: 'hall', freed: false }],
mirrors:    [{ id: 'm1', x, z, y, w, h, shows: 'twin' | 'face' }],                                       // the glass and what it shows; a glass the lantern can light also has a lightables row of kind 'mirror' with the same id
```

- **Validator.** Every lightable, stand and stopped figure stands on ground the reach flood finds; a stand has a lightable within 260 (except in the cut chapel, where two stands serve seven candles: every candle within 260 of one of them); mirrors hang only on walls that face the camera; a wind box lies inside one section; at most four `shows: 'twin'` mirrors a section. `reach.js`: a `thorn` or `fog` box and a `stilled` group shut the way until their flag (`thorn_court`, `stilled_freed`).
- **States.** `AREA_FLAGS` as in the sheet's `ids.areaFlags`. `convent_now`'s all-flags state is built with `prop_stone` and without `prop_wood` (stone wins; the validator's `areaStates` leaves `prop_wood` out of the sum, as it does `wedge_wood`). Without `prop_stone` (the wood, or nothing yet) the part `mirror_door` is solid and the hot spot says why.
- **The static build reads flags only**; `nights[area].lit / .freed` belong to the dynamic layer (ENGINE_API §14). Which flag builds what: the sheet's §4.

### 10.2 → `docs/v2/DATA_FORMAT.md` §14 — "PIECE 2: the switch, three steps, hooks, growth" (STORY; U1)

- **The switch.** `export const PIECE = 1` and `export function makeStory(piece)` in `src/v2/data/index.js`; the chapter-4 tables (`p2_dialogs.js`, `p2_events.js`, `p2_tables.js`) are merged only for `piece >= 2`; `STORY = makeStory(PIECE)`. The data folder reads nothing of the page: the scene decides the piece (ENGINE_API §14) and calls `makeStory`. With piece 1 every table is byte-equal to today's.
- **No chapter-4 sequence can complete before `ev_ending_home`.** Every listener that could match earlier (`hero.respawn`, `talk`, `interact` on a shared event, `play.*`, `area.enter` of an existing area) carries `done:ev_ending_home` or a flag only chapter 4 sets. The clean run counts the same rows up to the ending as today.
- **Steps** (optional api calls through `callOpt`; without the api the story goes on at once): `caller` `id | null` · `callLevel` `n` · `playAs` `id` (waits for the swap's veil like `shop`; without the api it goes on, and the sequence's next `objective` must then be the hunter's variant — write both, e.g. `sera_candles` / `kael_candles`). The runner's state gains `caller`, `callLv`, `hero` in `freshState`, `serialize` and `assign` (defaults `'sera'`, 1, `'kael'`).
- **Hooks the story expects** (the sheet's `ids`): the hot-spot events `hill.hang · sign.bridge · chapel.shutter · chapel.case · mirror.prop · door.mirror · door.grille · anchor.ring · inn.table`, the trigger events of `ids.triggers`, `group.clear` of `ids.enemyGroups`, the rules' events `play.light · lightCount · lightClear · blown · stilled · stilledHit · stilledClear · bossClamp · bossBind · bossUnbind · noBell`, and the host's `card.closed { id }`.
- **Growth is derived, never stored:** `STORY.GROWTH = { roadBells: ['bell_hung', 'bridge_bell'], resoBase: 3, resoPerBell: 0.4, resoCap: 5, temper: ['whip_tempered'], temperMul: [1, 1.15] }`.
- **Endings by id:** `TEXT.endings = { r1: <today's TEXT.ending>, r2: … }`; `TEXT.ending` stays as an alias of `endings.r1`. Piece-2 letters, map places and rims live in `p2_tables.js`, not in `map.js` or `text.js`.
- `quiet: true` on the flags the sheet marks so (§9).

### 10.3 → `docs/v2/PLAY_API.md` §15 — "PIECE 2: the lantern's rules, growth, a second kit" (PLAY; U5, then U6 and U10)

- `W.lightables / stands / wind / stilled` come from the area (AREA_FORMAT §17); lit and freed states are read from `W` at `new Sim` (the scene remembers them).
- `_call`: every unlit lightable whose centre lies in the light → `lit`; a `thorn` or `fog` box goes off (fog comes back when the light ends); a `mirror` also calls the boss kind's `onMirror`. Within a stand's `r`: no cell, rest `standCd` 2 s, aimed at the nearest unlit lightable within `callAim` 260. Levels: `TUNE.callLevels = [[190, 5, 6], [220, 6, 5.5], [250, 7, 5]]`, set by `sim.setCaller(id, level)`.
- Events (all also through `hooks.event`): `light (id, kind, group)` · `lightCount (group, n)` · `lightClear (group)` · `blown (id)` · `stilled (id)` · `stilledHit (id)` · `stilledClear (group)` · `bossClamp (id)` · `bossBind (id)` · `bossUnbind (id)` · `noBell ()`.
- Stopped figures: solid r 20 (the rule of §14 holds: no body rests inside one), never locked on, never hurt.
- `sim.setGrowth({ temper = 1, resoMax = 3 })`: `temper` multiplies every whip blow's damage after all other factors; `resoMax` may be fractional — cells that can be spent are `floor(resoMax)`, the gauge fills to `floor(resoMax)`. On a stage without the new lists and with the default growth the rules are bit-equal to before (the seeded A/B tool, brought into `tools/v2` as `play_seedrun.mjs --write-base / --against`, is the proof — not a golden hash in `play_rules_test`).
- Kinds `ghost_nun`, `mirror_maid`, `elsebeth` and the boss sheet: the sheet's §5.5 and §6. Kneel, rise and knell become a helper both bosses call. `bossState()` gains `mirrors`, `look`, `bound`.
- A second kit (U10): `sim.swapHero(id)` changes the played kit **in place** (same Sim, same enemies); `opts.hero` at `new Sim`. Sera's kit: the sheet's §7.3.

### 10.4 → `docs/v2/ENGINE_API.md` §14 — "PIECE 2: the piece, the lights layer, a second ending, the swap" (ENGINE; U7A, U7B, U10b)

- **The piece in the page.** `pieceOf()` in `src/v2/game/`: `?piece=2` in the address, else `localStorage['bn.v2.piece']`, else `PIECE` of the data folder. The scene builds its story with `makeStory(pieceOf())`. Owner builds ① and ② are built with the constant at 2; public piece-1 fix releases keep 1.
- **Lights layer** (`lights.js`): flames on lit candles, the glow of a lit mirror, hedges that shrink, stopped figures as actors in the standing red; it listens to the rules' events and remembers `nights[area].lit = [ids]` and `.freed = [ids]`. A candle inside a live wind zone is never written. A group whose flag is set is shown complete whatever the lists say.
- **Growth.** After every new Sim: `sim.setGrowth(...)` from `STORY.GROWTH` and the flags, `sim.setCaller(state.caller, state.callLv)`.
- **Bosses.** `chapter.js` `_queen()` asks for `kind === 'banshee_queen'` (it returned any boss and hid her once `queen_sent` was set). A second, small memory `ch.boss = { id, hp, cur, lit }` for a boss without a flight.
- **Endings.** `end(id)` takes its card from `TEXT.endings[id]` and its strip from the sequence; `restore()` raises the card of the **last** finished `end`, not the first in table order. With piece 2 the card of `r1` closes into play: the book, then the hunter free at the bell, `inputLock` cleared, and the host raises **`card.closed { id: 'r1' }`** once. `ch.cards = { r1, r2 }` is written **beside** `ch.card: true` (the chain pins the old key). The card of `r2` also closes into play. **While a card is up the story is held:** no event reaches the runner (the load's own `area.enter` included), and `card.closed` is the first one after it — so a save loaded on the card (shape (a) of the sheet's §11.1) starts chapter 4 through `ev4_open_card`, never under the card.
- **Save** (additive, `v` stays 1): `nights[area].lit`, `.freed`; `ch.boss`, `ch.cards`; story state `caller`, `callLv`, `hero`. Absent = `[]`, `null`, `{}`, `'sera'`, 1, `'kael'`.
- **`playAs(id)`**: outside a boss fight a new Sim with that kit on the same spot behind a 0.4 s veil; inside one `sim.swapHero(id)`. The whip is made and drawn for the hunter only.
- **Mirrors** (`mirrors.js`): the fallback picture painted from the twin's data is built first and is enough for the corridor's puzzle; the real picture is one frame of the twin's static meshes per mirror, at most four a section, made at area build, never per frame.

### 10.5 → `docs/v2/UI_API.md` §11 — "PIECE 2: the growing cell, the caller's bust, Sera's pad" (UI; U9, U10b)

- `HudState.resoMax` may be fractional: draw `floor(resoMax)` cells and the rim of one more, filled to the fraction (0.8 after this piece). No object, array, string or closure per frame.
- The skill button, whenever a press would call, shows the lantern and a round bust of the caller at its upper right with `callLv` pips; no new touch target; the bust lies inside the button's 56 px target.
- **Five places always.** While the played hunter is Sera the bell button is drawn greyed and its press raises `noBell`; labels under the buttons do not change.
- Ending cards by id (`TEXT.endings[id]`); the hint of `r2` and, with piece 2, of `r1` is 「화면을 누르면 이어서 한다」.

### 10.6 → `docs/v2/FX.md` §17 — "PIECE 2: two colours and the release that is not a knell" (FX; U8)

- Colours, beside the language of §16: **rose crimson** for Elsebeth and a **dull standing red** for the count's hold; neither is the danger colour of §7 rule 4.
- **The release of a stopped figure is not the family of the knell.** The red drains to warm candle colour; the figure finishes its gesture, walks two or three steps toward the far door on the floor and thins out. Nothing rises; no gold or silver ring; no light upward.
- Moments, ranked (build in this order; stop where the box ends): the lantern on a mirror (amber beam, the glass turning to plain silver) · a candle catching and a gust taking it · thorns burning back in amber · the stopped release · the bride's lash, bloom, waltz marks, mirror step · the change of her look · drain · the thorn ring · the anchor's toll in 1697 (warm) and tonight (the gold ring, then `bell.widen`) · Sera's note crossing to the shard · the maid's step · the ghost nun's sob.

### 10.7 → `docs/v2/SOUND_FEEL.md` §19 — "PIECE 2: sounds" (FEEL; U8)

- New table entries at the end only; at most six samples made by formula (glass ring, glass crack, shutter thump, gust, candle catch, thorn rustle). Every new sound within 6 dB of a hit of strength M.
- The stopped release: a breath, the clink of a cup, two steps — **no toll**. The anchor in 1697: the warm toll at pitch 0.84; tonight: the answering toll. After `sera_joined` the call sounds in Sera's note.
- A new feel material `glass` for the maid and the mirrors.

---

## 11. The saves

### 11.1 The three shapes of a finished chapter 1 (the second reader's item 9) — and what loading each must do once piece 2 is in

| shape | what the save holds | how it comes to be | loading it with piece 2 |
|---|---|---|---|
| (a) card not dismissed | `ch.card: false` (or absent), the last step run is `end r1`; fixture `saves_apk14/084_ev_ending_home.json` (`why: 'audit'`) | the app was closed on the card; the bot | the card of `r1` comes up; a press closes it into play (book, then the hunter free at the bell); the host raises `card.closed r1` → `ev4_open_card` → `ev4_open` |
| (b) card dismissed | `why: 'end'`, `ch.card: true`, a free hunter at the bell, objective `r1_end` — **what the owner's device holds; no fixture exists** | he pressed through the card and the book | no card. The load raises `area.enter eshville_now` → `ev4_open` (its guard `done:ev_ending_home` holds) replaces the objective |
| (c) APK 12 | `why: 'end'`, no `card` key (`saves_apk12/082…` is its bot twin, not finished) | a finished game of APK 12 | as (b): a missing `card` key on a save whose `end r1` has run reads as dismissed |

In all three: nothing is lost; the resonance gauge shows 3.4 at once (the bell of chapter 1 counts — derived from `bell_hung`); the side gate is shut until `ev4_open` has run; with piece 1 in the page all three behave as today. **Fixtures owed** (U7B): one save of shape (b) and one of shape (c) under `tools/v2/fixtures/saves_p2/`, both proven to reach `ev4_open` without help.

### 11.2 Frozen from owner build ① on (item 12)

Owner builds are releases to the one device that matters. From build ① on, these are never renamed or moved — a change needs a migration and a fixture: every id of §9 (areas, sections, spawns, exits, hot spots, triggers, enemy groups, flags, items, chronicle ids and orders, objective ids, sequence ids, lightable / stand / stilled / mirror ids), the room layouts of `rosehill_*` and of `convent_*` up to the last door (a saved position must stay on reachable ground), the meaning of `nights[area].lit / .freed`. The saves of build ① join `tools/v2/release/old_saves.sh` at once (fixtures `saves_ob1`: beyond the gorge tonight · in 1697's chapel · 4 of 7 candles), those of build ② likewise (`saves_ob2`: act 1 with two mirrors lit · after the knell · on the card of `r2`). Chapter 1's ids stay frozen as before.

### 11.3 The PIECE switch (plan §0.1; item 29)

- One constant, `PIECE` in `src/v2/data/index.js` (1 today). Node tools take `--piece 2` and call `makeStory(2)`; `story_check --piece 2` writes into its own folder (`--out`).
- The page: `pieceOf()` (§10.4) — every browser proof of U7, U9, U10, U11, U12 runs with `?piece=2` long before the constant is turned.
- Who reads the piece: the data (which tables), `chapter.js` (how the card of `r1` closes), the map (the third rim), the tools.
- The chain's four pins of chapter 1's ending (`chapter_audit` beat `to_chooser`, `screens_check` 483 and 536, `screens_verify` 297 and 303) must know the piece: with 1 "card → book → the chooser", with 2 "card → book → free at the bell"; in both the save carries `ch.card: true`.
- "Every release is piece 1 only" gives way in exactly one place: the two owner builds are built with 2.

---

## 12. The order of work

The second reader's order (review §6), with his sizes (23 lanes), corrected for the owner's answers: Sera's stretch is the chapel and the boss's end, built last; the inn is a room; the mirrors are still pictures with a plain picture underneath. Two lanes a round, each in its own zone. "Needs" names sections of this sheet. One change against his order: the STORY slot he asks for (U1b: the pages, the `waiting` marks) runs beside U7A, and CAST2 moves one round on, beside the first half of the effects — so owner build ① comes after round 6 with its pages, its models and its first lantern effects in.

| round | lane 1 | lane 2 | after it |
|---|---|---|---|
| 1 | **U0 SHEET** (this) | — (main session: generation batch 1 of `gen_requests.json`; `tools/deploy/v2_ship.txt` written out as file lists **before** any piece-2 file lands in `assets/v2`) | the owner reads `PIECE2_OWNER.md` |
| 2 | **U1a STORY4** — structure | **U2 HILL** — the gate, the hill | the hill can be walked |
| 3 | **U5 LANTERN** | **U3a CONVENT** — pieces, lists, 1697, front half tonight | |
| 4 | **U6 BRIDE** | **U3b CONVENT** — states, back half, last room, the inn room | |
| 5 | **U7A CHAPTER4-A** | **U1b STORY4** — pages, `waiting` off, endings, letters | |
| 6 | **CAST2** — integration of the generated models | **U8a MAGIC2** — the first half of the ranked list | **owner build ①** — the hill, the convent of that night, tonight's convent to the last door; the fallback mirror picture and one real one, measured on the Fold |
| 7 | **U7B CHAPTER4-B** | **U9 SCREENS3** | |
| 8 | **U8b MAGIC2** — the boss, the anchor, sounds | **AUDIT4a** — the bot to the last door | |
| 9 | **AUDIT4b + FIX4** (game first) | **FIX4** (world / data) | **owner build ②** — the boss, the ending, the inn night; the chapel and the boss in their cut version |
| 10 | **U10a SERA** — the kit (play) | **U11b DRESS** | the stop rule of U10 is judged here |
| 11 | **U10b SERA** — the swap, the pad (game, ui) | **CUTS4** | |
| 12 | **U11a MIRRORS** — the real pictures | verifier findings | the chain with `PIECE` 2 → the release |

| unit | owns (files) | needs from this sheet | proof (corrected) |
|---|---|---|---|
| **U1a / U1b STORY4** | new `src/v2/data/p2_dialogs.js`, `p2_events.js`, `p2_tables.js`; `index.js` (`PIECE`, `makeStory`), `run.js` (three steps, three state keys); `tools/v2/story_check.mjs` (`--piece`, own `--out`), `story_route.mjs` (rows `'120-122'` … `'208-210'`, routes A4 / B4). Never: an existing sequence, set or id | §2, §3, §8, §9, §10.2 | `story_check --piece 2` → `OK: 0 errors`; `--piece 1` equal to **the check's own output copied aside at the lane's start** (not to `STORY_SCRIPT.md`); the clean run still counts 84 rows to `ev_ending_home`; new Hangul 0; U1b takes every `waiting` mark off |
| **U2 HILL** | new `src/v2/world/rosehill.js`, `src/v2/env/props7.js`; `world/index.js`, `graveyard.js` (the gate with lowered flanks, exit, spawn), `eshville.js` (**only** the group `st_deep` behind `p2_open`), `beyond.js`, `folds.js`, `tools/v2/world_check.mjs` (`SPOTS` rows). **Not the inn** (U3b) | §4.1, §4.4, §9, §10.1 | `world_validate` ALL OK in every state; `world_verify_node`: graveyard no worse than 11 % / 14 %, new areas < 3 %; `chapter_reach` + 3 proofs (far side only through `bridge_bell` · the post over the bridge in 1697 · the gate shut without `p2_open`); chapter 1's bot stretches through the graveyard: helps 0 |
| **U3a / U3b CONVENT** | new `src/v2/world/convent.js`, `inn.js`; `props7.js` (mirror, iron shutter open / shut / propped, glass case, thorn hedge, anchor bell, lantern stand, cots, pews, the long table); `world/index.js` (lists, validator), `reach.js`, `eshville.js` (**only** the exit `to_inn` in both nights), `world_verify_node.mjs` (`STRICT`), `world_check.mjs`, `world_spot_test.mjs` (line 10) | §4.2, §4.3, §9, §10.1 | every state validated (8 of `convent_past`, 14 of `convent_now` — print the count); fight floors 0 hidden cells; the hall test for `boss`; budgets 43,000 / 32 in both nights; crossings at the three room bells moved ≤ 30 px; `twin` passes for Eshville |
| **U5 LANTERN** | `src/v2/play/sim.js`, new `lightables.js`, `enemies.js` (two kinds), `tune.js`; first: `tools/v2/play_seedrun.mjs` (the A/B) | §5.5, §5.6, §7.1, §7.2, §7.4, §10.3 | `play_rules_test`: 189 + every line named (stand · levels · candle and wind incl. `hard` · thorn · fog · stilled 7 of 7 · ghost nun · maid refused · `setGrowth`: × 1.15 and a 3.8 gauge spends 3 cells); A/B equal on a stage without the lists; `play_alloc` |
| **U6 BRIDE** | `enemies.js` (`KINDS.elsebeth`, `AI.elsebeth`, the shared kneel helper, `bind` behind `opts.bind`), `play_bot.mjs` | §6, §10.3 | `brideBot` 5 of 5 in 60–95 s without `bind`; `naiveBot` never under 50 %; a second line with `bind`; kneel → knell; a fall keeps the mirrors; the queen's `bossBot` 40–47 s as before; A/B equal for the queen |
| **U7A CHAPTER4-A** | `src/v2/game/area.js`, new `lights.js`, `mirrors.js` (fallback + **one** real picture), `people.js` (the caller's figure, pose `pray`), `storyhost.js` (api, `MUSIC`, `SHOTS`), `index.js` (`pieceOf`, tags `CHAPTER4`) | §4, §7, §9, §10.4, §11.3 | by the bot's own tools (`chapter_audit --from <save>`, not `game_story --save`): from a finished chapter-1 save to the last door, helps 0; saves with 4 of 7 candles / beyond the gorge / in 1697's chapel load to the same picture; `cross_edge` at the room bells; its walk written as the first beats of `tools/v2/chapter4_beats.mjs` |
| **CAST2** | `assets/v2/char3d/*.glb` of §9's models, busts, clips (`pray`, `curtsey`; `bell_pull` into the shared library); `docs/v2/CAST_R2.md` | §5, the request file | `castenemy_check.mjs <files>` for every new file (not `char3d_built_check`); stills at the game camera on `fold_open`; the manifest under 360 |
| **U7B CHAPTER4-B** | `src/v2/game/chapter.js` (`_queen()`, `ch.boss`, `end(id)`, the cards), `storyhost.js` (`restore`, `api.end`), the chain's four pins made piece-aware (requests to the main session) | §6, §8, §10.4, §11 | new `tools/v2/chapter4_states.mjs`, 20+ checks (a fall in each act, the wood door, the kneel left alone, the anchor rung in one night then a load, the card of `r2` reloaded, the card of `r1` closing into play in shapes a / b / c); `chapter_states` 28 / 28; old saves 12 ok + the two new fixtures |
| **U8a / U8b MAGIC2** | `src/v2/fx/presets.js`, `src/v2/feel/table.js` (new entries at the end), `fxbridge.js`, `src/v2/game/magic.js`, samples | §5.6, §6, §10.6, §10.7 | `magic_look` sheets with the rules' radius drawn; `magic_cost` with a convent fight inside the limits; `fx_sound_link`; loudness within 6 dB |
| **U9 SCREENS3** | `src/v2/ui/pad.js`, `hud.js` (the growing cell), `mapview.js`, `endcard.js`, `screens.js`, `icons.js`; the piece's map rows in `p2_tables.js` (with U1b) | §7.2, §7.4, §9 `screens`, §10.5 | `screens_check` on both devices: three rims after `ev_anchor_home`; the bridge bell a post, then awake and mine; the bust inside 56 px, 600 frames no garbage; the card of `r2` and a reload on it; the inn's page lists one talk (if the shop screen's second round is in — else the line of `ev4_inn_again`) |
| **AUDIT4 → FIX4 → CUTS4** | `tools/v2/chapter_audit.mjs` (`--chapter 4`, `--wood`), `chapter4_beats.mjs`, `story4_chains.mjs` | all | `chapter 4 reached=true helps=0 page-errors=0` from a clean save and from the three finished shapes; both prop branches; the longest stretch without a save ≤ 3 game minutes; every cut seen on both devices, `WEAK 0` |
| **U10a / U10b SERA** (built last, cut first) | a) new `src/v2/play/heroes.js`, `moves.js` (+ `SERA_MOVES`), `sim.js` (`opts.hero`, `swapHero`), `motion.js`; b) `src/v2/game/index.js` (`heroId`, `playAs`), `storyhost.js`, `src/v2/ui/pad.js` | §6 (the bind), §7.3, §10.3–10.5 | **Stop rule:** if after lane a the hunter's A/B differs, or the kit needs more than `heroes.js`, `moves.js` and three hooks in `sim.js`, stop: the piece ships with calling only. Else: `play_rules_test` lines for her kit; `play_motion_check` for her clips and **stills that she reads in a run, a roll and a jump**; new `tools/v2/sera_play.mjs` (swap ≤ 0.6 s · five places, the bell greyed · the chapel finished by the bot · a save in the middle → Sera at the west door · no whip for her · GL bytes equal after 5 swaps · the bind and the release) |
| **U11a MIRRORS ‖ U11b DRESS** | a) `src/v2/game/mirrors.js`; b) `src/v2/env/baked.js` (a second pack), `tools/v2/world_props_bake.mjs`, `assets/v2/props/props2.*`, placements | §4.2 (mirrors), the request file | a) `mirror_check`: pictures ≤ 4, added load p95, texture bytes ≤ 2.4 MB, 0 extra draws per frame, context lost → restored or fallback; b) budgets with two packs (≤ 32 / 42), `look_read`, `world_dropin`, pack 1 byte-equal |

**What the two owner builds are cut at.** ① after round 6: everything to the last door, with the chapel in its **cut version** (the hunter calls at the two stands; objective `kael_candles`), the fallback mirror picture everywhere and one real picture in the corridor for the Fold's measure, stand-in effects where U8a did not reach. ② after round 9: the boss without `bind`, the knell, Camilla, the anchor in both nights, the joining, the inn night, the card of `r2` — still without direct play and without the real mirror pictures. Sera's two stretches and the real pictures come in the release (rounds 10–12) or not at all.

**The cut version, in one place.** Chapel: Sera stands at `stand_chapel_w` and `stand_chapel_e`; the hunter calls her light onto the candles while the two waves come at him; the seventh candle opens the door; no swap, no `chapel_door` group. Boss: no `bind`; kneel at 4 %. Text: `kael_candles` for `sera_candles`; the tip `play_sera`, the banners `play_*`, the objective `sera_last` and the notice `no_bell` are never shown. The dungeon is solved either way (GDD line 268).

**If the box runs short** (the plan's §6, in this order): Sera's boss stretch → Sera's chapel stretch → the real mirror pictures → the second prop pack → Elsebeth's second model (one model, a colder tint, a drawn crack mask) → Camilla in 3D (her bust and her line from a dark window) → the inn room (the talk over the shot `inn_window`) → the tempering → the sick room → the hill's first section. Never left out: the anchor bell in both nights, Sera joining, the weakness made in 1697, the road bell hung by the player, a finished chapter-1 save walking on, a green chain.

---

## 13. Blanks, new questions, departures

### 13.1 What stays a blank (on purpose)

- The six sisters' names; the back verse of Agnes's prayer (`broken_prayer` stays open with `never`) — chapter 14.
- Who stopped the anchor line is asked (`first_stilled`, the hunter's inner line) and not answered — chapter 9.
- Camilla's past; what she is to Elsebeth beyond 「언니」; why she watched.
- Elsebeth in 1697: a voice in the glass, once.
- The pilgrims' fog path under the gorge: told by Sera, not built. `fog` is in the lightables contract and in the rules, placed nowhere.
- Something for the lantern in the old places after she has joined (GDD line 144): **waits for piece 3.**
- The wheel for choosing whom to call: the piece with two hunters. The inside of 1697's tavern. Bell-to-bell travel into the convent (never). 불탄 목장 · 요새 터 · 잠긴 수문: names on the map.
- The second and third tempering's numbers. The tonight side of the sick room (one ghost nun, things to break; a late letter may lie there in a later piece).
- A line of Lia's shadow in this chapter: none is written (she follows unseen; the crow feather of chapter 1 is enough until chapter 10).

### 13.2 Questions that are new (each with the default the lanes build)

1. **Small fights inside the convent of 1697** — bats at the chapel's shutters, the risen sick, one maid out of the glass — so that no stretch is quiet for more than five minutes. *Default: yes; the house itself takes no harm and no sister falls.*
2. **A road bell on the near side of the gorge in both nights**, so that he crosses at the broken bridge itself. *Default: yes.*
3. **What joining changes**, since the call already works everywhere: her lantern grows a level (wider, longer, sooner), her face is on the skill button, her note is on the shard, she has a seat at the table. *Default: this, and nothing new in the old places until piece 3.*
4. **The stopped figures** are that night's hour held in the air, not people: when the bell rings they finish their gesture and walk out. *Default: as written in §5.6.*
5. **The sisters have no names yet** (name plates by what they do). *Default: names in chapter 14.*
6. **One line of text for the silver knight** in a mirror at the anchor (GDD: Isolde shows herself in every act). *Default: yes, text only.*
7. **Sera's pad keeps five places**, the bell greyed. *Default: yes.*
8. **The tempering can be skipped and done later**; the way home after the anchor is carried by the story (no walk back). *Default: yes to both.*
9. **Elsebeth's last line names no number of years**, and her reason to be in the house is the count's errand, not blood. *Default: as written in §5.3.*

`PIECE2_OWNER.md` asks 1–6, 8 and 9 (its 1–8); 7 stands there as a plain fact of what is new.

### 13.3 Where this sheet departs from the plan or its corrections, and why

| # | the plan / the correction | this sheet | why |
|---|---|---|---|
| 1 | all three deeds of 1697 in one visit before tonight's house is seen (plan 1.5) | three visits; each deed answers a problem met tonight first (except the prop, asked by Agnes) | the task's rule "each problem is solved by a deed in the other night"; it also ends the 12 fightless minutes |
| 2 | "the house of 1697 is at peace" (plan 1.3) | four small dangers from outside its life | GDD line 343; item 21 |
| 3 | the cells as Sera's stretch (plan) → the chapel (item 18, the owner) | the chapel; the room becomes `ward` 「병자의 방」 | the owner's answer 1; the id renamed because its role changed |
| 4 | he crosses to 1697 at an existing bell and walks the hill that night | a near-side road bell `hill_bell` in both nights | no walk back through the graveyard; the crossing stands at the picture of the problem |
| 5 | Agnes sets the lantern into the case herself, no part for the player | Agnes's decision, his hands: he sets it in while she lifts the lid | a deed of the verb 맡긴다 that the chronicle can show in two columns; her choice stays hers |
| 6 | Hadwin's line 「백 년 묵힌 쇠요」 with no word on rust | the forge's family oiled it every year without knowing why | the keeping table says iron rusts (chapter 1's iron key did) |
| 7 | wooden shutters implied | iron shutters, said once | wood would have rotted: the GDD's own puzzle must obey the GDD's own table |
| 8 | the hunter leaves the whip (`whip_left`) | he leaves an **order** for the grip's iron; the id stays | the shard is tied to the whip: without it he could not cross back |
| 9 | the release "leaves upward — family of the small knell" | walks out on the floor; never a knell | item 20 |
| 10 | the caller runs in from the nearest door | she steps out of the light; the run is an extra | item 23; GDD line 264 |
| 11 | Sera's pad of four buttons, two renamed | five places, the bell greyed, names unchanged | item 23; "단추 다섯" |
| 12 | ⅓ resonance cell a bell | 0.4, derived from flags | item 22 |
| 13 | objective 「멈춘 이들을 종으로 깨운다」, toast 「깨웠다 — 멈춘 이」 | 「멈춘 그 밤을 종으로 깨운다」, 「다시 흐른다 — 멈춘 그 밤」 | they are not people (item 20) |
| 14 | Elsebeth 「…백 년이 이렇게 무거웠구나.」 | 「…세월이 이렇게 무거웠구나.」 | she is far older than the house's hundred years |
| 15 | Camilla with one white hair | none | item 23 |
| 16 | the tip 「「솜씨」 — 세라가 어디서나 달려온다」 | dropped; joining is told by the two toasts | it told what was already true (item 19; the owner keeps the call anywhere) |
| 17 | the way to the inn after the anchor on foot | `gotoArea` to the inn door | three fightless minutes of walking otherwise; the ending would break the 5-minute rule |
| 18 | U4 as a lane in round 1; U9 in round 4; U11a in round 10; the inn in U2 | the review's order (§12), with one more round before owner build ① (U7A ‖ U1b, then CAST2 ‖ U8a) | items 24, 25, 15, 26, 28 |
| 19 | nine new shots, not seven; two more chronicle entries (`smith_chest`, `first_stilled`) | listed in §9 | each cut and each deed has its picture and its line |
