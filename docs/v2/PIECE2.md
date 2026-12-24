# PIECE 2 — the chapter sheet of 「장미 수녀원」 (GDD chapter 4, dungeon ②, the mirror anchor, Sera)

First draft 2026-11-29/30 (unit U0 of `docs/v2/plans/plan_piece2.md`). **Revised 2026-12-23** after three independent readers (story, build, play: `tools/v2/workflows/piece2/logs/read_*.md`); the answer to every finding is in §14. English for the lanes; every word the player sees is Korean and stands in 「 」, in the `ids` block (§9) or in a fenced block marked `ko`.
What binds, in this order: `README.md` §2 (the row of 2026-11-30: the owner's answers "권장안") > `GDD.md` > this sheet > the plan with its 35 corrections. Departures from the plan: §13.3.
Checked by `node tools/v2/piece2_sheet_check.mjs` (about a second, no browser, only reads). Run it after every edit of this file.
**This sheet edits no other document.** The paragraphs a zone must copy into its own note are in §10.
**Being built since 2026-12-23** (`tools/v2/workflows/piece2/`, rounds 1–5). Eight changes of the build plan bind and stand in the places they touch, marked C1 … C8: C1 §12 · C2 §4.3, 4.4, 8.1 row 81, 9, 10.1 · C3 §4.4, 9, 10.1 · C4, C5 §10.1 · C6 §8.1, 10.2 · C7 §9 · C8 §10.4, 12.
**What is measured and what is not.** Numbers marked "first guess", "aim" or "reckoned" have not been measured on this chapter: nothing of it exists yet. Each names the tool that replaces it.

---

## 1. What piece 2 is

1. One chapter: GDD chapter 4, act 2 「종소리가 닿는 곳」. Story clock **120 → 210** (the clock of the tale, kept because beats and saves are named by it). In the hand it is much shorter: **about half an hour of play for one who knows the way, under an hour for a first player** (reckoned, §2.1; the bot and a person replace the number).
2. The bell is heard as far as the Rose Convent. Behind the graveyard a road climbs to a gorge; tonight the bridge is gone, in 1697 it stands.
3. The hunter rings the road bell before the bridge, crosses the bridge of 1697, **hangs** a road bell beyond it, and holds the convent gate with Sister Agnes and her six sisters on the eve of their climb to the castle.
4. Tonight the same house is dungeon ②, the mirror anchor: blood thorns, mirrors that show the other night, the convent's old dead, the bride's mirror maids, the first 「멈춘 자리」, and the boss **Elsebeth**.
5. **What stops him tonight he has seen first, and most of it is undone by one deed in 1697** (§3): a bridge that is gone, a floor that has fallen, a wind that kills the prayer candles, a case that is empty, mirror shutters that rusted shut, an anchor bell that will not ring. Two things yield tonight itself: the thorn hedge (to Sera's light) and the stopped table (to the bell) — and the table is one he has *sat at* an hour before.
6. **The heart is one supper and one flame.** He eats with the seven in 1697; tonight the same supper stands stopped and red, with his own bowl still steaming. He sets Agnes's lantern into glass 「뒤에 올 수녀에게」; tonight it still **burns**, the only warm light of a black house, and Sera lights seven candles from it.
7. Sera walks the dungeon with him at lantern stands; from the lantern on **the player plays her** in the chapel, and once more at the end of the fight with Elsebeth (GDD line 277; built last; cut = the same rooms with calls).
8. Elsebeth is sent tonight by a knell. Camilla speaks her one line from a window.
9. The anchor bell is rung once by Agnes in 1697 and once by Sera tonight — and that night **hears** her. **Sera joins**; the moon tilts a second cell; a candle; the bell circle widens by a third rim (불탄 목장 · 요새 터).
10. The piece ends at the table of the Black Cat inn, in a small new room, with the first 「여관의 밤」 (§8.3).
11. At its head stands the whip's first 「백 년 벼림」 (damage × 1.15), a short errand through the forge of 1697 that can also be done later.

### 1.1 Scope list (the shape of GDD §9.2 — only this is built)

| Group | Content | Count |
|---|---|---|
| **Places** | 수녀원 언덕 `rosehill_now / _past` · 장미 수녀원 `convent_now / _past` = dungeon ②, 8 rooms · 흑묘 여관 안 `inn_now` (one room) · a side gate in the graveyard's east wall (both nights, three bones in it tonight) · four plague dead on 1697's main street (no geometry) | 2 places × two nights + 1 room + 1 gate |
| **Played 3D characters** | the hunter; **Sera** (staff, roll, jump, her lantern) in the chapel and at the boss's end — built last | 1 + 1 (test) |
| **Speaking 3D people** | new models: Agnes, the sisters (one body in two heads: `nun` older, `nun_young`), Elsebeth (young), Elsebeth (her true age — a second model), Camilla. Returning: Sera, Elise, Alberto, Marta, Hadwin, Hadwin I, Lotte, Edmund. **Agnes's new body also takes her seat at Edmund's table in chapter 1** (she has no figure of her own there today) | 6 bodies |
| **Enemies** | new: 유령 수녀 `ghost_nun`, 거울 시녀 `mirror_maid`. Reused: skeleton soldier, skeleton mage, bat, gravekeeper armour (tonight); plague corpse, bat, one mirror maid (1697) | 2 new kinds, 20 groups |
| **Not enemies** | the stopped figures of the first 「멈춘 자리」 (seven, the nun body in a standing red) | 1 rule |
| **Boss** | 엘제베트 `elsebeth`, two looks, in the mirror room tonight | 1 |
| **Dungeon** | 장미 수녀원 — 8 rooms, 5 bell marks of 8 (7 in the whole chapter), 3 room bells + the anchor bell | 1 |
| **Tools and skills** | the call given a body and three more deeds (thorns, candles, mirrors; `fog` in the contract, placed nowhere yet), the lantern's aim with an amber rim, lantern stands (free call), call levels 1–3, mirrors as still pictures of the other night, wind from that night's shutters, the stopped place (echo only), the anchor bell in both nights, the keeping table a second time (iron shutters; wooden door; 받침돌 / 받침목), the first tempering, the resonance gauge growing with road bells | — |
| **Films (inside the game picture)** | 18 short ones, §8.4; every one can be ended by a touch | 16 new shots + the hundred years three times over one left thing |
| **Screens** | no new full screen. Extended: the map (third rim, two road bells, a goal for every objective), the caller's bust with pips on the skill button, the inn's list of inn nights, the ending card of `r2`, a second page in 「장면 고르기」 | 5 extensions |
| **Music** | v1 recordings only: `hill_now` s02 · `hill_past` hub · `convent_now` s11 · `convent_past` story · `boss_bride` boss2 · inn `table_warm` · anchor `dawn_bell` | 0 new recordings (3 more v1 tracks shipped) |
| **World sounds** | a bed for each of the five areas (§8.6), eleven new sounds made by formula | 11 |
| **Generation** | pictures `gpt_image_2_5`, 3D `generate_3d`; requests with prompts, prices and order in `docs/v2/piece2/gen_requests.json` | cap 360 |

**A blank until a later piece** (§13.1): 잠긴 수문 (piece 3), 불탄 목장 · 요새 터 (names on the map), the inside of 1697's tavern, the wheel for choosing whom to call, anything for the lantern in the old places, the fog path under the gorge, the six sisters' names, the back verse of Agnes's prayer.

---

## 2. The minute table (story clock 120 → 210)

Rules the table must pass (GDD line 343; the check enforces them on **both** clocks): **no stretch without a fight longer than 5 minutes**, and **about one new thing per ten minutes** — at most 9 in these 90. A fight is written `@from–to` in story minutes. The last column is the **hand clock**: what the row costs in the hand, in order, in seconds — `w` walking and looking, `t` talk, film and crossing, `F` a fight by the group's aim (§5.5). The route is the recommended one; the errand of rows 1–2 may be done later.

| min | place · night | the player does | new (N#) | fight | story beats | flags set | hand (s) |
|---|---|---|---|---|---|---|---|
| 120–122 | 에슈빌 · tonight | chapter 1's card has been closed. Elise's bell letter: the road bell before the bridge hangs in both nights; the smith of that night ages iron. Sera takes the pilgrims' fog path. He rings the big bell | — | — | `ev4_open` | `p2_open` | t24 w8 |
| 122–127 | 에슈빌 · 1697 → tonight | four plague dead on the main street, two of them behind him. He **leaves** an order with Hadwin I (his name on the slip this time), crosses back; Hadwin stands at the bell with the chest: the first 「백 년 벼림」 | N1: 백 년 벼림 (damage × 1.15) | @122.5–124.5 `st_deep` 4 plague dead | `ev4_deep_street` `ev4_order` `ev4_temper_home` | `whip_left` `whip_tempered` | t6 w8 F14 t20 w10 t22 |
| 127–135 | 묘지 옆문 → 수녀원 언덕 · tonight | three bones in the open side gate: the first thing the new whip strikes. The back road: ghost nuns sob before they are seen. Bones at the bend, a mage on the bank, bats out of the gorge. The bridge is gone; beyond it an empty bell post. A road bell on this side | — | @127.5–128.2 `side_gate` 3 soldiers · @129–131 `hill_ghosts` 4 ghost nuns · @132–134 `hill_bend` 3 soldiers + 1 mage + 4 bats | `ev4_side_gate` `ev4_hill_enter` `ev4_hill_ghosts` `ev4_gorge` | — | w30 F8 w25 F14 w20 F15 w10 t10 |
| 135–140 | 수녀원 언덕 · 1697 | **crossing 1** at the road bell: harvest light, the bridge stands with sheaves on it. The sister on watch gives him a road bell. Plague dead in a line on the narrow bridge, two more over the parapet. He **hangs** the bell on the far post | — | @136–137.5 `hill_corpses` 5 plague dead | `ev4_hill_past` `ev4_bridge_mid` `ev4_hang` | `bridge_bell` | t18 w10 F15 w10 t8 |
| 140–146 | 장미 담장 · 앞뜰 · 1697 | plague dead press on the gate from the road and out of both hedges; the sisters on the wall ring a hand bell that dazes the front row. Agnes opens. The court: white sheets on lines, a cart half loaded. **Crossing 2** at the bell he hung | — | @140.5–143.5 `gate_corpses` 9 plague dead in four waves | `ev4_gate_press` `ev4_gate_held` `ev4_court_past` | `gate_held` `met_agnes` | w8 F28 t20 w20 t16 w25 |
| 146–153 | 장미 담장 · 앞뜰 · tonight | the hundred years over one road bell. The dead of that gate rise as bones exactly where they fell. Sera comes out of the fog. In the court a hedge of blood thorns: at the lantern stand her light parts it. Bats burst from the well — and a maid climbs out of its black water | N2: 등불이 가시를 걷는다 (lantern stand, free call) | @146.5–148 `wall_bones` 5 soldiers · @151–152.5 `court_well` 5 bats + 1 mirror maid | `ev4_wall_now` `ev4_sera_wall` `ev4_court_now` `ev4_hedge` `ev4_hedge_open` `ev4_court_well` | `sera_convent` `thorn_court` | t8 w5 F14 t12 w20 t8 w12 F16 |
| 153–160 | 회랑 · tonight | the big fight of the front half: the convent's old dead and bones in two waves, moonlight in arches on the floor. Then the corridor: its floor has fallen in; the mirror above the hole holds a candle-lit floor | N3: 거울 읽기 (a mirror shows the same place in the other night) | @153.5–157.5 `cloister` 4 ghost nuns + 5 soldiers + 1 mage | `ev4_cloister` `ev4_cloister_clear` `ev4_corridor_gap` | — | w10 t6 F28 t6 w15 t8 w10 |
| 160–165 | 거울 복도 · 1697 | **crossing 3** at the cloister bell: he walks the whole floor of that night. The last four of the sick room died this evening and rise; he holds the doorway. Further on a **wooden** door is locked — the glass beside it shows it gone tonight. **Crossing 4** at the corridor bell | — | @161.5–163.5 `ward_dead` 4 plague dead, one by one | `ev4_cloister_past` `ev4_ward_burst` `ev4_ward_clear` `ev4_grille` | — | t8 w20 t12 F16 t8 w20 t4 |
| 165–172 | 거울 복도 동쪽 · 예배당 · tonight | the door has rotted away: wood does not last. A maid stands **in** a glass and looks at him; he lights it in peace; then the others come. The chapel: seven prayer candles before a door gripped by thorns; he lights one, the wind takes it. Iron shutters rusted open; an empty glass case; behind bars a dark room, its iron leaves rusted shut | N4: 거울에 등불을 비춘다 (@165.5) · N5: 초와 바람 (@170.5) | @166–168 `corridor_maids` 3 mirror maids | `ev4_corridor_east` `ev4_maid_refused` `ev4_maids_clear` `ev4_chapel_wind` `ev4_blown` | — | t4 w10 t8 F22 w25 t8 w10 t16 |
| 172–179 | 예배당 · 긴 식탁의 방 · 거울 방 · 1697 | **crossing 5** at the chapel bell: bats pour in through both windows; he **closes** the iron shutters. Agnes takes a summer rose out of the glass and he **sets her lantern in**. She brings him to the long table: an eighth bowl. In the mirror room he **props** the shutters — stone or wood — and a maid steps out of the opened glass | — | @172.5–174.5 `chapel_bats_n` + `chapel_bats_s` 8 bats · @178–179 `mirror_maid_past` 1 mirror maid | `ev4_chapel_bats` `ev4_shutter_n` `ev4_shutter_s` `ev4_shutters_done` `ev4_case_past` `ev4_table_past` `ev4_prop` `ev4_maid_past_clear` | `shutter_n` `shutter_s` `lantern_left` `prop_stone` or `prop_wood` | t8 w4 F14 t10 w5 t34 w12 t42 w10 t10 F10 t12 w25 |
| 179–188 | 예배당 · tonight — **Sera** | **crossing 6**: the wind has stopped; far off in the black room one flame burns in the glass. Sera takes it and **the player is Sera**: from that flame she lights the seven, one note each, while the old dead come and a draught bends three of them. At the seventh the rose window wakes; the thorns let the inner door go. The hunter again, at the west door, with four soldiers in it | N6: 세라를 직접 움직인다 (@180.5) | @181–183 `chapel_weep_1` 3 + 2 ghost nuns · @184.5–186.5 `chapel_weep_2` 3 + 3 ghost nuns · @187–188 `chapel_door` 4 soldiers | `ev4_chapel_changed` `ev4_case_now` `ev4_candles_1` `ev4_candles_4` `ev4_candles_lit` `ev4_chapel_door_clear` | `lantern_found` `candles_lit` `sera_walked` | t18 w10 t26 w8 F35 w5 F50 t10 F14 |
| 188–194.5 | 긴 식탁의 방 (멈춘 자리) · 문 앞 · tonight | the supper he sat at, red and still, no sound; his own bowl steams. Blows pass through; a short ring lets the hour move on, and they walk out by the door. Seven silver cups stay. Before the last door an empty armour keeps watch; then the rest candle and Sera's bread | N7: 멈춘 자리 — 종을 짧게 (@189.5) | @191.5–193 `door_guard` 1 gravekeeper armour | `ev4_stilled_enter` `ev4_stilled_hit` `ev4_stilled_free` `ev4_door_guard` `ev4_door_rest` | `stilled_freed` | w12 t18 w14 t8 w12 F29 t8 w6 |
| 194.5–205 | 거울 방 · tonight | **Elsebeth** (§6). The shutters stand open on the stone he set: four lit mirrors, four beams that meet on her, her years fall on her; the last waltz; thorns bind the hunter and **the player is Sera** until her light has stood on Elsebeth twice; his last blows; the knell. Camilla at the window | — (the exam of N4 and N6) | @194.5–205 `bride` Elsebeth | `ev4_bride_intro` `ev4_bride_refusal` `ev4_bride_tie` `ev4_bride_count_1` `ev4_bride_count_2` `ev4_bride_count_3` `ev4_bride_face` `ev4_bride_bind` `ev4_bride_unbind` `ev4_bride_kneel` `ev4_bride_sent` | `mirrors_lit` `elsebeth_knelt` `elsebeth_sent` | t20 F115 t20 |
| 205–208 | 거울 방 · 1697 → tonight | tonight's anchor bell is mute. **Crossing 7**: Agnes and her six, packs on their backs; his warning is covered by the bell she rings. **Crossing 8**: tonight the rope is gone; he loops the whip through the iron eye and gives Sera the grip. She rings — and in the glass, that night, the last of the seven turns her head. She joins | N8: 닻종을 두 밤에서 울린다 (@205.5) | — | `ev4_anchor_cross` `ev4_anchor_past` `ev4_anchor_back` `ev4_anchor_home` | `anchor_past` `anchor_rung` `anchor_now` `sera_joined` | w6 t10 t30 w3 t34 |
| 208–210 | 에슈빌 · 흑묘 여관 · tonight | the story carries both home to the inn door. He walks in, sits down where the fourth bowl steams: 「여관의 밤」. Her lantern grows a second time. The ending card of piece 2 with its two rows | N9: 여관의 밤 (@208.5) | — | `ev4_home` `ev4_inn_door` `ev4_inn_night_1` | `inn_night_1` | t5 w10 t56 w4 |

### 2.1 How the table passes

- *The story clock:* the longest stretch without a fight is 5.0 minutes — the ending (205–210), which is the piece's rest.
- *The hand clock:* the check adds the last column up and prints the sums. It is **reckoned**: talk at four seconds a page, fights at the aims of §5.5, walking by the sizes of §4. Whoever builds a row replaces its numbers with the bot's (`chapter_audit --chapter 4` writes the seconds of each beat). Falls, wandering and reading slowly come on top: hence "under an hour" for a first player, never "90 minutes". If the owner wants it longer, length comes from another room or another fight, never from walking or text (he asked for light and brisk play).
- *1697 is quiet nowhere for long, and the house is still whole.* "Whole" means intact, lit and lived in — not safe. The four dangers of 1697 all come **from outside the house's own life** and break nothing: plague dead on the bridge and at the gate; the last four of the sick room, who died this evening and rose (the sisters cannot strike those they nursed); the red moon's bats at the open shutters; one mirror maid out of the glass the moment it is opened. No sister falls, no wall breaks, no fire. **Nobody sick is left behind:** the four were the last, and that is why the seven are free to go.
- *Each ground fight of 1697 is its own problem* though the enemy is the same slow corpse: the street = two behind him (roll); the bridge = a line (the long lash); the gate = the hand bell's daze (strike the front row while it stands); the sick room = a doorway he holds. If work is short the street falls first.
- *Nine new things, each taught where it is first needed and in peace, never two in one fight:* N1 the tempering · N2 thorns at a stand · N3 reading a mirror · N4 lighting a mirror (a maid behind the glass, nobody attacks) · N5 candle and wind · N6 playing Sera (first candle without an enemy) · N7 the stopped place · N8 the anchor bell · N9 the inn night. **Not counted, and why:** the ghost nun and the maid at the well are met with the 1.2 s first look and known answers; hanging, closing, setting in and propping are chapter 1's verbs.


### 2.2 The hand clock, measured (AUDIT, round 5, 2026-12-23)

By `chapter2_play.mjs` and `chapter2_clock.mjs`: an honest bot that knows the way and turns every page; talk is counted at the sheet's four seconds a page. Normal difficulty, stone first, Sera played in the chapel and in the bind, 17:16 to 17:32 UTC on the quiet tree. A person who looks about, reads slowly or falls takes longer. w walking, F an enemy awake near him, t talk, x crossings and loads.

| min | reckoned w / F / t | measured w / F / t / x |
|---|---|---|
| 120–122 | 8 / 0 / 24 = 32 | 4 / 0 / 24 / 31 = 59 |
| 122–127 | 18 / 14 / 48 = 80 | 40 / 34 / 40 / 23 = 136 |
| 127–135 | 85 / 37 / 10 = 132 | 74 / 39 / 12 / 6 = 131 |
| 135–140 | 20 / 15 / 26 = 61 | 32 / 31 / 16 / 18 = 97 |
| 140–146 | 53 / 28 / 36 = 117 | 34 / 57 / 24 / 14 = 129 |
| 146–153 | 37 / 30 / 28 = 95 | 36 / 32 / 12 / 3 = 82 |
| 153–160 | 35 / 28 / 20 = 83 | 23 / 44 / 16 / 0 = 83 |
| 160–165 | 40 / 16 / 32 = 88 | 38 / 41 / 32 / 17 = 128 |
| 165–172 | 45 / 22 / 36 = 103 | 59 / 24 / 36 / 19 = 139 |
| 172–179 | 56 / 24 / 116 = 196 | 62 / 14 / 88 / 27 = 191 |
| 179–188 | 23 / 99 / 54 = 176 | 108 / 108 / 40 / 16 = 273 |
| 188–194.5 | 44 / 29 / 34 = 107 | 65 / 46 / 24 / 0 = 134 |
| 194.5–205 | 0 / 115 / 40 = 155 | 5 / 120 / 48 / 0 = 173 |
| 205–208 | 9 / 0 / 74 = 83 | 16 / 0 / 48 / 38 = 102 |
| 208–210 | 14 / 0 / 61 = 75 | 20 / 0 / 56 / 3 = 78 |
| all | 487 / 457 / 639 = 1583 (26.4 min) | 614 / 588 / 516 / 217 = 1935 (32.3 min) |

**Both totals: reckoned 26.4 minutes, measured 32.3**; the same road with Sera only called 28.3, with the wooden block first (story difficulty, Sera in the chapel) 31.0.
**The longest stretch with nothing new** (from one of the nine new things to the next): 414 s, from N1 tempering to N2 thorns; then 327 s, from N7 stopped place to N8 anchor. Both are under the ten minutes the table allows and both are full of fights, crossings or the bride, so nothing was cut. The longest walks with nothing on the way: 51 s, 2517 px convent_now 7105,1215 -> 7053,1172 (beat candle_round, then a talk) · 26.9 s, 1703 px convent_now 7656,1169 -> 8978,1163 (beat free_s6, then a talk) · 26.3 s, 4432 px convent_past 10264,1341 -> 6383,1211 (beat bell_back, then a talk).

---

## 3. The crossings — the heart of the chapter

Ten times the player rings a bell to change the night on the recommended route (the wood branch adds two). **Keeping table** (GDD §2.3, one card in play): stone and silver stay · iron rusts and **sets where it stands** · wood, rope and cloth rot away · what is under glass or in ice does not change at all, not even a flame. All crossings at `bell.ring` spots are carried by chapter 1's own `ev_bell_cross` (it also plays the hundred years when `pending_change` is set); only the anchor bell has sequences of its own.

| # | min | bell (area) | from → to | why he must | what he leaves in 1697 | what he finds a hundred years later | keeping rule |
|---|---|---|---|---|---|---|---|---|
| 0a | 122 | `big_bell` (eshville) | tonight → 1697 | the whip's grip is worn; iron must rest, and only that night's forge has a hundred years | an **order** (맡긴다): iron for the grip, paid in advance, his name on the slip | — | — |
| 0b | 125 | `big_bell` | 1697 → tonight | — | — | Hadwin with the chest: four generations oiled it without knowing why | iron rusts — unless people keep it |
| 1 | 135 | `hill_bell` (rosehill, near side; both nights) | tonight → 1697 | the bridge is gone tonight | — | — | wood rots |
| 2 | 146 | `bridge_bell` (rosehill, far side) | 1697 → tonight | he can only stand beyond the gorge tonight if a bell hangs there | a **road bell** on the empty post (건다) | the bell, rusted, has hung a hundred years; the resonance gauge grows | iron rusts and sets where it hangs — a bell still |
| 3 | 160 | `bell_cloister` (convent) | tonight → 1697 | the corridor's floor has fallen in; the mirror shows it whole | four names the sisters will cut in the lintel (he laid them to rest) | the names stand in the stone of the sick room's door, read at a press | stone stays |
| 4 | 164.5 | `bell_mirrors` (convent) | 1697 → tonight | the inner door is locked in 1697; the glass shows it gone | — | bare hinges: the **wooden** door has rotted away | wood rots |
| 5 | 172 | `bell_chapel` (convent) | tonight → 1697 | the wind kills the candles; the case is empty; the mirror room's leaves are rusted shut (seen through the bars) | two iron **shutters closed** (닫는다) · Agnes's **lantern in the glass** (맡긴다) · the mirror room's shutters **propped** (받친다) | — | — |
| 6 | 179.5 | `bell_chapel` | 1697 → tonight | — | — | the shutters have rusted shut and the wind is still · the lantern **burns** in the glass · the stone holds the mirror shutters open — or the wood has rotted and they fell shut and rusted | iron sets where it is left · glass keeps · stone stays, wood rots |
| 7 | 205.5 | `anchor_bell` (convent) | tonight → 1697 | tonight's anchor bell is mute until that night's has rung | Agnes's **one ring** (his warning is covered by it: rule 6) | — | — |
| 8 | 207 | `anchor_bell` | 1697 → tonight | — | — | the rope is gone, a bare iron eye is left: whip through it, Sera pulls. That night hears it. The stopped night of the house is let go: thorns wither, mirrors are plain glass | rope rots, iron stays |
| w1, w2 | — | `bell_chapel` | tonight ⇄ 1697 | only after 받침목: the last door says why it stays shut | the stone, this time | the door opens | wood rots: chosen wrong, nothing is lost |

**The lesson runs in one line.** The corridor teaches *wood rots* (door), the chapel teaches *iron sets* (shutters), the case teaches *glass keeps* (flame) — and then the card 받침돌 / 받침목 asks. The card describes the two things and does not judge; the small keeping table stands beside it as in chapter 1.
**The hundred years, over one left thing.** Four crossings bring a change home. Each shows for 3 s ONE thing he left, the camera still, the light running over it (§8.4): the oiled iron in its chest (0b, inside the talk) · the road bell, bright to rusted, roses climbing behind it (2) · the iron shutter rusting while the flame in the glass does not move (6) · the anchor bell: seven sisters leave the picture, dust, one small figure with a lantern enters it (8). Every other crossing is the plain one of chapter 1 (3.8 s). No film twice; w1 and w2 have none.
**Who remembers "before"** (GDD 2.4 rule 10): he does (the shard). Sera does **not**: for her the lantern has always been burning there and the shutters were always shut. No line of hers after crossing 6 may know the open shutters or the empty case. Elsebeth has *lived* the hundred years: she remembers the guest who propped her shutters. So does the forge.
What does **not** cross, and is said so in play: Sera (the shard is the hunter's; the pilgrims' path lets one lantern-bearer through); a word about the future (the bell covers it); Agnes and her sisters (they are not dead and not here: §5.6).

---

## 4. The places

Coordinates are the world lanes' to fix inside these sizes; one screen is about 1,000 × 560 of ground. **Rule for all rooms:** the static build reads **flags only**. A deed whose flag changes while he stands in that area has `quiet: true` (DATA_FORMAT §9): the thing that changes is a **changing part** (`ids.parts`, §10.1 b), drawn and moved by `src/v2/game/parts.js`; the next build stands it in its end state. Partial progress inside a group (4 of 7 candles, 3 of 7 figures, 2 of 4 mirrors) lives only in `nights[area].lit / .freed`; once a group's flag is set it overrides those lists.
**Room for the camera.** Every filmed talk (gate, cart, case, table, prop, anchor rail, inn) keeps **about 260 px of free floor to the south of the speakers** and no post, lamp or line between them and the camera.

**What the house is made of — so that it is not chapter 1's stone with roses on it.** Whitewashed plaster over old brick, dark oak, red clay tile, linen, silver glass. No grey flagstone except the broken edge of the pit. 1697 = honey, linen, straw. Tonight = blue-grey plaster fallen off in maps, black-red roses, tarnished silver, and **one** warm colour only: the lantern and what it has lit.

| place | tonight | 1697 | what moves |
|---|---|---|---|
| hill, gorge | the bridge's two stumps like hands, an empty bell post against the red moon | the whole bridge, sheaves on it, a sister's lamp at its middle | fog below / straw in the wind |
| rose wall | thorns taller than the gate, one rusted bell | lamps in a row on the wall, veils behind them; the sisters' shadows thrown down on the dead | roses turning toward him / lamps |
| court | the saint's statue wrapped to the neck in thorns, the black well with the red moon in it | a cart half loaded, white sheets on lines with the moon behind them | thorns drawing back / sheets |
| cloister | moonlight in arches on the floor, roses hanging through the vault | bundles by each arch, a cat on one | petals / a sister's shadow passing |
| corridor | four mirrors over a hole, each holding a candle-lit floor; its light falls OUT of the glass onto tonight's tiles | the same mirrors holding the ruin | the candle in the glass |
| sick room | made beds, a hundred years of dust, names cut in the stone lintel | eight cots behind linen, light through the cloth | dust / shadows behind the cloth |
| chapel | black; seven unlit candles under a dead rose window; then one flame far off | seven flames blown flat, bats across a red window | the curtain of wind / flames |
| long table | seven red figures over a table set with silver cups | the same supper: steam, a bench creaking, laughter | nothing at all / steam |
| mirror room | four tall mirrors, one young face in each, a black and bone-white floor under grey dust | iron leaves shut, one slit of light on the block of stone | her train / dust in the slit |
| inn | four bowls, the hearth, the window with the moon tilted | not built | fire, steam |

Light of the five areas (`stage.light`, `sky.tint`, `fog`, `wear`, `grow`; the values of the graveyard and the ossuary are the starting point, `look_read` ≥ 1.6 for the hunter against his ground): *hill tonight* red moon low in the north-east, long shadows toward the camera, blue-grey haze, `grow` dry grass and reeds, two puddles with the moon in them; *hill 1697* pale moon, warm haze near the ground, wheel tracks with straw that tonight run to the broken edge. *Convent tonight* `room haze` grey-blue, moonlight only through the cloister's arches, the chapel's two windows (until the shutters are shut) and the mirror room's high window; *convent 1697* candle groups, warm light through linen. Window light uses `src/v2/game/windows.js`.

### 4.1 수녀원 언덕 `rosehill_now / _past` (room `field`, 1,200 wide × 2,400 deep, three sections into the screen)

| section | size | what stands there | what the player does | memory |
|---|---|---|---|---|
| `lane` 묘지 뒷길 | 1.5 screens deep | the road from the graveyard's side gate, graves thinning out, the first wild roses; a rest candle before the gorge. Tonight 4 ghost nuns (two behind him), at the bend 3 soldiers, a mage on the bank, 4 bats. 1697: sheaves, nobody | fights up the road (tonight); walks it freely (1697) | `nights` (the dead) |
| `gorge` 골짜기 다리 | 1 screen | the gorge (a pit at least 240 deep in z: it cannot be jumped, no far lip looks in reach), the bridge whole (1697, a part with `state`, 170 wide: a line, not a yard) or its stumps (tonight); near side: road bell `hill_bell` (both nights), sign `bridge_sign`; beyond: the post `bridge_bell`; a whip ring on the near edge (tonight's way back, far → near, within 300 of the far edge; trigger `gorge.ring` before it) | rings the bell (crossing 1); fights on the bridge; hangs the bell; later stands beyond the gorge (crossing 2) | **flag** `bridge_bell` (plain world flag, not quiet: the post gets its bell in a rebuild under the shot `bell_post`). The far spawn `far` is listed in `area.entry` |
| `wall` 장미 담장 | 1.5 screens | the convent's wall and gate. 1697: lanterns on the wall, two sisters with a hand bell behind them, a hedge on each side of the road, the gate shut. Tonight: thorn roses over everything; the fog below the wall Sera comes out of | holds the gate (1697); meets Sera (tonight) | **flags** `gate_held` (1697), `sera_convent` (tonight) — part `convent_gate`, quiet |

`hill_bell` and `bridge_bell` are **travel bells** on the map once awake (also the way back to a skipped tempering).

### 4.2 장미 수녀원 `convent_now / _past` = dungeon ② (room `hall`; one layout, two nights; the camera looks north: mirrors hang on far walls only)

The path: court → cloister → corridor → chapel → long-table hall → before the door → mirror room; the sick room opens off the middle of the corridor. All shutters of the house are **iron leaves on stone frames**; the inner door of the corridor is **oak**.

| # | section · label | size | what stands in it | what the player does there | memory |
|---|---|---|---|---|---|
| 1 | `court` 앞뜰 | 1.5 screens | 1697: sheaves, a cart being loaded, sheets, a well, a saint's statue, Agnes. Tonight: the **blood-thorn hedge** across it (`hedge_court`), `stand_court`, the well (5 bats, then one maid), rest candle `court_rest` | 1697: speaks with Agnes. Tonight: N2 | **flag** `thorn_court` (quiet), part `hedge_court` |
| 2 | `cloister` 회랑 | 1.5 screens | a square walk round a garth; room bell `bell_cloister` by the corridor door; `stand_cloister`. Tonight the yard fight in two waves. 1697: two sisters, bundles, a cat | the front half's fight; crossing 3 | `nights` (the dead, the yard done) |
| 3 | `mirrors` 거울 복도 | 3 screens long, seen from the side | four mirrors on the far wall (`m1`–`m4`), each a still picture of the same stretch in the other night; room bell `bell_mirrors` in the middle; `stand_mirrors` in the east half; two small hand mirrors and a tall cracked one that break (the four never do). **West half:** the floor has fallen in tonight. **East half:** shut by the oak door in 1697 (`night_grille` — the id stays, the thing is wood), only its hinges tonight. Tonight 3 maids in the east half | N3 — reads `m1`, crosses, walks the west half in 1697, reads `m2` at the door, crosses back; N4 — the maid in `m3`, then the fight | the pit and the door are parts with `state` per night (no flag); mirrors lit: `nights.lit` only (nothing depends on them after a rebuild). On `ev4_maids_clear` a suit of silver armour passes in `m4`, silent, once — Isolde; no word |
| 4 | `ward` 병자의 방 | 1 screen, off the corridor's middle | 1697: cots behind linen, a sister at the door, 4 plague dead who come one by one. Tonight: made beds, 1 ghost nun, things to break, **four fresh-cut names among old ones in the lintel** (`ward_names`; since 2026-12-23 they can be read: 오토 · 레나 · 파울 · 유타, `DEAD_1697` in `src/v2/env/props9.js`; on the jamb stone, and in 1697 their place is still empty) | holds the doorway (1697); reads the names (tonight, optional) | `nights` |
| 5 | `chapel` 예배당 | 2 screens | seven prayer candles along the far wall (`c1`–`c7`, about 170 apart), two iron shutters with bell marks beside the far windows (`shutter_n`, `shutter_s`), in the middle the side altar with the glass case (`reliquary`), **beside it the room bell `bell_chapel`** and a barred window (`window_bars`) into the mirror room; rest candle `chapel_rest` at the west door; `stand_chapel_w`, `stand_chapel_e` (the cut version); the inner door east, gripped by thorns. 1697: Agnes, bats in two streams. Tonight: two waves of 3, then 4 soldiers in the west door | N5; crossings 5 and 6; the first two deeds of 1697; N6 **Sera's stretch** | **flags** `shutter_n`, `shutter_s`, `lantern_left`, `lantern_found`, `candles_lit` — all quiet, parts `leaf_n`, `leaf_s`, `case_past`, `case_now`, `chapel_door`. Single candles: `nights.lit`, **remembered only from `lantern_found` on** (before that the wind owns them) |
| 6 | `stilled` 긴 식탁의 방 | 1.5 screens | 1697: Agnes and the six at a long table, an eighth bowl, bundles. Tonight: the same table stopped in red — seven figures (`s1`–`s7`, group `hall`) in the way; when they are gone the wood goes too and **seven silver cups stay in a row on the floor** | 1697: sits down and eats. Tonight: N7 | **flag** `stilled_freed` (quiet); single figures: `nights.freed` |
| 7 | `rest` 문 앞 | **one screen** (the armour's thrust reaches 226) | one gravekeeper armour, then the last door (`mirror_door`), rest candle `door_rest` behind the fight | the duel; rests; without the stone the door says why it is shut | **flags** `prop_stone` / `prop_wood` (the door) |
| 8 | `boss` 거울 방 | 1 screen, flat, 1,000 × 700, piers 14 deep, nothing to stand behind | four tall mirrors behind iron leaves on the far wall and the two far piers (`b1`–`b4`); **the same iron bar carries a fifth leaf that closes the doorway: they open and shut together** (that is why the door is shut without the stone); the anchor bell behind a low rail in the apse with one plain glass beside it (`anchor_bell`); a high window (Camilla). 1697: Agnes, a block of stone and a block of wood by the bar (`mirror_prop`) | 1697: the prop, one maid; the anchor's first ring. Tonight: Elsebeth; the knell; the anchor's answer | **flags** `prop_stone`, `elsebeth_sent`, `anchor_past`, `anchor_now` (quiet), parts `glass_leaves`, `bride_thorns`, `anchor_rope`; the four mirrors lit: `ch.boss.lit` (they stay lit through a fall) |

**The barred window.** `window_bars` is a painted depth behind real bars, no second room: iron leaves rusted shut and black; with `prop_stone` red moonlight lies on a black and white floor.
**The chapel's light.** Each candle = one small flame and halo (the `candles` path of `anchors.js`). The room's light = **one warm light per third of the chapel (three at most)**, each rising with the candles lit in its third; with `candles_lit` the next build bakes all seven into the vertices. Low tier: flames only, and the room's ambient rises one step per candle. The room begins nearly black; each candle lifts it by a seventh.
**Bell marks** (deeds of 1697 with a consequence tonight; at most 8 a dungeon): in the convent **5** — `shutter_n`, `shutter_s`, `reliquary`, `mirror_prop`, `anchor_bell`; in the chapter **7** with the hill's post and the forge's order.
**The three room bells** do not travel (`room: true` on the map: 「집 안의 종으로는 두 밤만 오갈 수 있습니다.」). The anchor bell's event is `anchor.ring`; only the sequences of §8 cross there.
**Mirror pictures:** at most four a section, still, §10.4. **The corridor's puzzle must be readable from the plain fallback alone** (floor or pit, door or none). The boss's `b1`–`b4` show a face (`shows: 'face'`).
**Breakables:** jars, pews, hand mirrors, bed curtains and the court's sheets (cloth tears and swings).

### 4.3 흑묘 여관 안 `inn_now` (room `hall`, no twin)

One room, 700 × 420, cut open at the front: a long table with a seat free on its south side, benches, the hearth (a fire anchor, the key light of the talk), four bowls that steam, one window with the tilted moon. Spawn `door`; exit `to_eshville` → Eshville's existing spawn `inn`. Marta, Elise asleep in the frame of the two-shot, Sera. Built from no flag. In Eshville the exit `to_inn` (→ `inn_now` @ `door`) exists **only tonight and only with the flag `sera_joined`** (C2: a locked exit is a wall with a notice, and it would stand in chapter 1); 1697 has no such exit. The hot spot `inn_door` and its line stay in both nights (chapter 1 and the shop use them).

### 4.4 Existing areas touched

- `graveyard_now / _past`: exit `to_rosehill` (it exists only with `p2_open`, unlocked: C3), spawn `from_rosehill`, the gate where the cross path meets the east wall — **with the wall's flanks lowered beside it** (the hidden-hero limits of 11 % / 14 % must print no worse). Tonight three bones in the gateway (`side_gate`). Without `p2_open` the wall is whole and nobody stands there.
- `eshville_past`: one enemy group `st_deep` that exists only with `p2_open`. **No geometry** (the area has 2,300 triangles left). `eshville_now`: the exit `to_inn`, only with `sera_joined` (a world flag, `AREA_FLAGS.eshville_now`: C2).
- Chapter 1's table (`eshville_past`, the tavern scene): Agnes's figure takes her seat when her model exists (CAST; with piece 1 too — a picture, not a line).

---
## 5. The people and the enemies

Every new body passes `tools/v2/body3d_check.mjs` (standing, walking, starting, stopping, turning) as well as `castenemy_check.mjs`. Faces do not move, so each has **one gesture of her own**: Agnes straightens things that lie crooked · the youngest holds the knot · Elsebeth touches her cheek · Camilla does not move at all.

### 5.1 Agnes and her six sisters (1697)

Agnes: about forty, calm and exact; 합쇼체; calls him 「카엘 씨」; corrects words gently. In chapter 1 she corrected **Edmund** at his table (「돌아와서, 입니다. 꼭 그리하십시오.」), never the hunter; the first word of his she corrects is at the anchor: 「뒤에 올 수녀에게, 입니다.」 — and that line is about Sera. The inn talk stands on it. She has come home to fetch her sisters; they leave for the castle before the moon sets. She cannot be warned (rule 6). What she does here is all giving: a bowl of soup, her lantern into the glass, half a prayer, the anchor bell's first ring.
The six: two bodies, so that a near camera never shows the same head twice. `nun` (older, five sisters, tints) and `nun_young` (younger face, a head shorter). No shot holds two faces of the same head. Name plates by what they do — 「망보는 수녀」, 「병자 곁의 수녀」, 「어린 수녀」 — and the youngest says why no name is given: 「돌아와서 알려 드리겠습니다.」 (kept in chapter 14).

### 5.2 Sera (tonight)

해요체, brisk; calls him 「사냥꾼님」. The convent is the house of her order's seniors (「선배님들」). She cannot cross and reaches the far side by the pilgrims' path under the gorge, which lets **one lantern-bearer** through (told, not built). She is at his side from the rose wall at lantern stands; from the chapel on she is the hunter of this anchor, and played. **She talks like a person, not like a manual:** what a button does is said by the lesson panel; she says what she sees. Her prayer's ending 「빛이 함께하기를」 is said **once** in this chapter, to Agnes, before the first candle.

### 5.3 Elsebeth — who she is in this telling, and why she is there

The count's first bride. She keeps the mirror anchor for the count (GDD §5.1): since the house emptied she has held its anchor line still, and its mirrors hold her face at twenty in return (a grown woman: the 2D edition said sixteen; the 3D edition never does, main session 2026-12-23). **On screen she says it herself**, in one wistful page that leaves chapter 9 its answer: 「그분이 이 밤을 지키라 하셨어.｜왜 하필 이 밤인지는 말씀 안 하시더라.」 She is not there for blood; Elise is not taken again. Her true age shows when **a lantern of that house** reaches the mirrors: Sera says why. In 1697 she is at the castle; once, in the opened glass, her voice is heard and a dark red figure stands silent behind it (Camilla) — so tonight she **knows him**: 「어머. 그 손님이네.｜덧문을 받쳐 놓고 간.」
Voice: sweet, slow 해체 with 「~렴」; calls Sera 「작은 수녀」, the hunter 「사냥꾼」. She never turns to him while she speaks; her four reflections do. Two looks = two models: `elsebeth` (seems twenty, a grown woman: rose crown on black lace, crimson gown with a train; she glides, her turn lags 0.2 s behind the body) and `elsebeth_old` (the same gown in rags, white hair, a face like cracked porcelain). Plates 「엘제베트 — 백작의 첫 신부」 and 「시든 신부 — 빌린 세월」.

### 5.4 Camilla

A 3D figure at the mirror room's high window, once, during the knell. Dark red; the count's "daughter", unchanged through both nights — **no white hair**. She speaks v1's line, whole, to Elsebeth, who hears it and answers; Camilla gives no answer: the window is empty. (She has then heard the hunter and seen his face: ground for chapter 8.)

### 5.5 The enemies and how long they last

Measured today in chapter 1 (`balance3d.mjs`, 보통, whip untempered): soldier 110 health, mage 42, corpse 112, grave ghost 46, bat 20, gravekeeper 520, queen 4,500 (145–149 s). The numbers below are **first guesses until `balance3d.mjs` has run them**; health is the same on all three difficulties (이야기 · 보통 · 붉은 달; blows on him go through `atkOf`; wind, candles and stopped figures do not change; Sera's stretches use the same factors).

- **유령 수녀** (tonight, health 84, LANTERN's meter; first plan 64): the convent's own old dead, seniors who slept in the hill's graves long before 1697, woken by the stopped anchor. **Not Agnes's six.** Dark habit; only the hands and the light under the veil are pale, so she is neither the queen nor Sera at 80 pixels. Unseen until the echo or a light shows her. **Her tell:** she lifts her veil — cold light under it, a rising breath, 0.7 s — then glides 220 px. **The answer:** a short ring while a veil is up breaks it: 1.5 s stagger for every nun in reach. A roll works too. In the chapel she goes for the nearest burning candle and snuffs it with the same tell unless struck or held. (Grave ghost = ring to see; nun = ring at the right moment.) Struck down she fades; **the last of a group folds her hands first**.
- **거울 시녀** (tonight; one in 1697; health 220, LANTERN's meter; first plan 130): the bride's maids, who walk the glass. Silvered livery, a blank mirror for a face that **flashes at each wind-up** (0.15 s, with a small ring of glass). Fan cut = arm wide to the side; lunge = arm drawn back low. Below half health one mirror step (0.5 s untouchable, out of another shining thing 1.2 s later behind a floor mark). At the well she sinks back into the water and comes out behind him: that teaches the step before the lantern has to answer it. **A mirror the lantern has lit refuses her: 1.4 s stagger.** She dies into twelve shards that show the lamp's colour as they fall.
- Reused: soldier, mage, bat, gravekeeper armour (once), plague corpse.

| group | who | how they come | aim (s) |
|---|---|---|---|
| `st_deep` | 4 corpses | 2 on the street, 2 out of the alley behind him when the first falls | 14 |
| `side_gate` | 3 soldiers | in the gateway: the first thing the new whip strikes | 8 |
| `hill_ghosts` | 4 nuns | 2; the other 2 sob behind him first | 14 |
| `hill_bend` | 3 soldiers, 1 mage, 4 bats | the mage on the bank; the bats when he falls | 15 |
| `hill_corpses` | 5 corpses | 3 in a line on the bridge, then 2 over the parapet | 15 |
| `gate_corpses` | 9 corpses (yard) | 3 + 3 + 2 + 1, from the road, out of both hedges, the last from the road again (measured in round 2: 26 s for the usual player at 보통), five on their feet at most; the hand bell dazes the front row 2 s, once a wave | 28 |
| `wall_bones` | 5 soldiers | exactly where those of the gate fell | 14 |
| `court_well` | 5 bats, then 1 maid | never more than two bats left alone | 16 |
| `cloister` | 4 nuns, 5 soldiers, 1 mage (yard) | 3 + 2; then 2 + 1 through the arches; then 1 + 1 | 28 |
| `ward_dead` | 4 corpses | one by one through a door | 16 |
| `corridor_maids` | 3 maids | 1, then 2 | 22 |
| `ward_ghost` | 1 nun | optional | 5 |
| `chapel_bats_n` · `chapel_bats_s` | 4 + 4 bats | through each window until it is shut | 7 + 7 |
| `mirror_maid_past` | 1 maid | out of the glass he has just opened | 10 |
| `chapel_weep_1` · `chapel_weep_2` | 3 + 2 and 3 + 3 nuns | as Sera; the second handful of each when the first has fallen (AUDIT, round 5: with 3 + 3 it was over in 60 s; new places, none of them once `candles_lit`) | together 80–100 |
| `chapel_door` | 4 soldiers | in the doorway: after the staff the whip must feel like a storm | 14 |
| `door_guard` | 1 gravekeeper armour | alone | 29 |
| `bride` | Elsebeth | §6 | 115 |

**Measured (AUDIT, round 5, 2026-12-23; `balance3d --piece 2 --mode both --revive`, every group in its real room).** Seconds beginner / usual / good; falls in brackets where they are 0.05 or more. Everybody wins everything (one beginner in thirty at 이야기 could not finish the candles inside the meter's clock).

| group | 이야기 | 보통 | 붉은 달 |
|---|---|---|---|
| `st_deep` | 14 / 13 / 13 | 13 / 13 / 13 | 13 / 13 / 13 |
| `side_gate` | 5 / 5 / 5 | 5 / 5 / 5 | 5 / 5 / 5 |
| `hill_ghosts` | 12 / 13 / 12 | 10 / 12 / 12 | 10 / 11 / 12 |
| `hill_bend` | 14 / 16 / 17 | 16 / 16 / 17 | 16 / 15 / 17 |
| `hill_corpses` | 12 / 12 / 11 | 11 / 11 / 11 | 10 / 11 / 11 |
| `gate_corpses` | 25 / 25 / 25 | 24 / 25 / 26 | 24 / 25 / 25 |
| `wall_bones` | 13 / 13 / 13 | 13 / 14 / 14 | 13 / 13 / 14 |
| `court_well` | 11 / 12 / 13 | 11 / 12 / 13 | 11 / 12 / 13 |
| `cloister` | 27 / 28 / 28 | 26 / 28 / 28 | 26 / 28 / 29 |
| `ward_dead` | 17 / 16 / 15 | 16 / 16 / 15 | 16 / 16 / 16 |
| `corridor_maids` | 24 / 24 / 24 | 24 / 24 / 24 | 25 / 23 / 23 |
| `ward_ghost` | 4 / 4 / 4 | 4 / 4 / 4 | 4 / 4 / 4 |
| `chapel_bats_n` | 3 / 3 / 4 | 2 / 3 / 4 | 2 / 3 / 3 |
| `chapel_bats_s` | 3 / 3 / 4 | 3 / 4 / 4 | 3 / 4 / 4 |
| `mirror_maid_past` | 6 / 7 / 7 | 7 / 7 / 7 | 7 / 7 / 7 |
| the same, her light called (cut version) | 45 / 34 / 32 | 42 / 34 / 35 | 36 / 33 / 33 |
| `chapel_weep_1` + `_2`, Sera played | 115 !97% / 84 / 76 | 115 / 87 / 83 | 117 / 87 / 86 |
| `chapel_door` | 6 / 7 / 8 | 7 / 7 / 8 | 7 / 8 / 9 |
| `door_guard` | 32 / 32 / 28 | 31 / 32 (0.1) / 27 | 31 (0.1) / 31 (0.2) / 25 |
| `bride`, her light called | 125 / 110 / 108 | 138 (1.0) / 124 (0.4) / 111 | 162 (1.7) / 132 (0.7) / 112 |
| `bride` with the bind | 131 / 121 / 119 | 143 (0.9) / 130 (0.3) / 119 | 160 (1.5) / 141 (0.8) / 122 |
| falls over the chapter | 0 / 0 / 0 | 1.1 / 0.6 / 0 | 2.6 / 1.1 / 0 |

Six small groups are over sooner than their aim (`side_gate`, `hill_corpses`, `court_well`, the bats, `mirror_maid_past`, `chapel_door`): left so, because the meter's players stand at the enemy from the first tick; in the page, with walking and turning, all fights together take 528 s against the 457 reckoned. A beginner falls less than the 3 to 8 of the aim below since the bride keeps two thirds of what he took: left so, because row A1 of round 5 asked for one fall at her at most.

**Aims at 보통 over the chapter:** a beginner falls 3–8 times, a usual player 0–3, a good one 0–1. `balance3d.mjs` gains a row for each group on all three difficulties; that is the proof of the lanes that own the numbers.

### 5.6 The stopped figures — the first 「멈춘 자리」

**What they are.** Not the sisters, not ghosts, not the dead, not souls. Agnes and her six went to the castle that night; they are alive in the ice far north and open their eyes in chapter 14 (GDD lines 98, 227, 250). What stands in the hall is **that night's hour itself** (GDD line 200). The player sat at this supper an hour ago.
**What the player sees.** The last picture of the film `supper`, the same frame, red and still, no sound at all — also his own steps. Seven figures without shadows, each held in the middle of the gesture he saw; faces dark in the light. The youngest looks down at the knot he tied. **His own bowl stands at his place and steams.** They are solid and fill the way to the far door.
**What the player does.** A blow passes through and makes no sound, the whip loses its trail inside them; the first one raises 「멈춘 그 밤에는 공격이 닿지 않습니다.」 once. A short ring of the bell within its reach lets the held hour move on: the nearest first, then the next 0.25 s later. Two or three rings free all seven; with the ring the sounds of the meal come back for two seconds.
**How a figure leaves — this must not read as a soul sent off.** The red drains to the warm candle colour of 1697; the figure finishes its gesture, walks two or three steps **toward the far door, on the floor**, and thins out to the empty room. The youngest lifts her bundle by the knot, looks once at his place and goes. No rising, no light upward, no knell, no gold or silver ring. Words: 「다시 흐른다 — 멈춘 그 밤」. Never 「보냈다」. Then seven silver cups in a row on the bare floor; no line.
**Bodies.** `nun` × 6 and `nun_young` × 1, at most 7 × 8,000 triangles, no shadows. Poses come from the shared story clips held at one time: `sit` = `sit_idle` · `cup` = `sit_idle` with the cup at the raised hand · `bundle` = `pickup` at 1.2 s · `turn` = `look_around` · `stand` = `idle`. One frame of skinning, no update while held (`PEOPLE` owns them).

---

## 6. The boss sheet — 엘제베트 (`KINDS.elsebeth`, `AI.elsebeth`; the shape of PLAY_API §7)

GDD §4 ②, line 164: that night the mirror room's shutters are propped with a stone; tonight they stand open, the lantern reaches the mirrors and her true age shows. The rules own the fight; the swap of the played hunter, the cuts and the memory through a fall are the scene's (ENGINE).

**Health 4,900 (measured, the tempering counted; the first guess was 3,600); aim 105–125 s at 보통 for all three model players, the bind included** — shorter than the queen (145–149 s) because this fight has a second half that must stay brisk. Falls at her: beginner 1–2, usual 0.5–1, good 0–0.2. Judge: `balance3d.mjs`, three difficulties. She floats (`floats: true`). Stagger gauge, `slip` / `cool`, kneel wait and heal as the queen's.
**No floor mark of hers stands shorter than 0.45 s after the difficulty's factor.** Mirror-room floor: polished black and bone-white tile (dust tonight), so that a mark reads in grey; her petals fall and never lie on a live mark; marks keep FX §7 rule 4 (bright rim, dark ground).

| attack (`atk.id` · label) | clip | wind-up → strike → recover (s) | shape · floor mark | damage · guard | the player's answer |
|---|---|---|---|---|---|
| `lash` 가시 채찍 | a lash | 0.6 → 0.2 → 0.6 | a box 320 long × 70 wide along her facing (`mark.box`) | 14 · can be guarded · **can be parried** | step aside — or parry: **the two whips tie** (0.12 s, the line between them taut and lit); 「공격」 held in the next 1.2 s (12-24: 0.6 was over before anybody had read what to press; the words stand over the whips at every tie) pulls her into reach, gauge +40 (`tie`) |
| `bloom` 핏빛 장미 | raising the cup | 0.8 → burst → 0.5 | three circles r 60, 0.25 s apart: under his feet, then where he is heading | 12 each · cannot be guarded | keep moving; roll out |
| `waltz` 피의 왈츠 | a waltz turn | **the whole dance is drawn first as a chain of small rose footprints**; then three steps, each full circle blooming one step ahead: mark 0.5 → r 120; curtsey 0.6 = **the opening** | three circles | 16 · can be guarded | walk her dance backwards, strike in the curtsey |
| `step` 거울 걸음 | — | 0.5 untouchable into the nearest **dark** mirror → 1.2 s gone → out of another behind a floor mark (r 90, shown 0.6) with a `lash` | the mark before the mirror she will leave | as `lash` | stand off that mirror — or **light it: a lit mirror refuses her, 1.4 s stagger** |
| `drain` 세월 흡수 (act 2) | arms wide | pull 1.6 → burst → 0.9 open | a ring r 330 that draws him in at 90 px/s — **petals run inward along the floor** — then a burst r 150 | 20 · cannot be guarded | roll outward as the ring closes; strike in the 0.9. **Always her first attack of act 2, alone** |
| `lastwaltz` 마지막 왈츠 (act 2) | a waltz turn, faster | footprints of all five; mark 0.45 → r 120; curtsey 0.8 | five circles | 16 | as `waltz` |
| `bind` 가시 굴레 (once, at 15 %; only with direct play) | the cup turned over | 1.0 → the hunter is held | a ring of thorns round him: held, not hurt | — | **the player is Sera** (below) |

- **The entrance** (film `bride_mirror`, once per save): her back to us before four mirrors; the four reflections turn their heads to him one after another; push in on the last; her name.
- **Her two looks.** *Young* while any of the four mirrors is dark: her health cannot be brought under **50 %** — a pale flash, once the notice 「거울이 어두우면 신부는 시들지 않습니다.」. *Her true age* from the moment all four are lit.
- **Act 1** (young): `lash`, `bloom`, `waltz`, `step`. Fill the gauge with the whip → 「등불」 near a mirror puts Sera's light on that glass. **The aim is §7.1's: an unlit mirror within 260 in front of him comes before the locked boss, and wears a thin amber rim before the press** (without this the light falls on her feet and nobody knows why nothing happens). Sera calls once a mirror: 「하나!」 「둘!」 「셋!」. A mirror lit while Elsebeth is within 300 of it or inside it: 2.6 s stagger. Earliest end of the act about 20 s (three 6 s rests).
- **The fourth mirror pays at once** (`bride_ages`): each lit glass has thrown one amber beam across the dark floor; now four meet on her; her shadow grows old before she does; **her bar runs down to 50 % in 1.2 s**, she screams, the old face stands there. Notice 「거울이 비었다 — 세월이 돌아온다」.
- **Act 2**: `drain` first, then `lash`, `bloom` × 5 circles, `drain`, `lastwaltz`; no `step`. Pauses 0.25 s shorter.
- **Where the player plays Sera.** At 15 %: `bind` (event `bossBind`). The player is Sera **in the same fight** (the kit is swapped in place, no new Sim), at the room's south door, which is shut. The hunter stays in the picture. Elsebeth uses `lash` and `bloom` only, at 0.85 pace. Sera's lantern must **stand on Elsebeth twice**: each time 1.6 s stagger and the thorns burn back by half. It should take **12–18 s**. After the second: `bossUnbind` — the hunter again, and **Elsebeth stands staggered 2.5 s before him: the last blow is his**. A fall as Sera: back to the start of the bind.
- **The end.** Blows do not end it. At 4 % she kneels (`boss.phase kneel`); a long ring within 200 px sends her (`boss.phase sent`), tonight, as always. Left alone 12 s she rises at 15 % (no second `bind`). Kneel, rise and knell are the queen's rule lifted into a helper both call (the queen's numbers unchanged).
- **A fall.** Lit mirrors stay lit; young, her health starts again at the top. In her true age (AUDIT, round 5) **a fall gives her back only a third of what he took since he last stood up** (`keep` 0.67; under 붉은 달 half, `keepRed` 0.5; never under 8 %): a beginner who falls again and again still gets nearer. `ch.boss = { id, of, hp, cur, lit: [ids] }`. **From the fall to the first blow at most 12 s**; the entrance film does not play again. Sera's word at the candle: while a mirror is dark 「거울부터예요, 사냥꾼님!」, later 「왈츠가 끝날 때예요!」.
- **Without the stone** there is no fight: the last door is shut and says why (`ev4_door_wood`). The armour and all dead on the way stay down on the way back.
- **The cut version without direct play:** no `bind`. From 15 % `lastwaltz` twice as often; a called light on Elsebeth fills her gauge by 40. Everything else is the same; `brideBot` is written for this version first.
- **HUD.** `sim.bossState()` gains `mirrors: [lit, total]`, `look: 1 | 2`, `bound`. Sub-lines: 「가시 채찍」 「핏빛 장미」 「피의 왈츠」 「거울 걸음」 「세월 흡수」 「마지막 왈츠」 「가시 굴레」.
- **Bots** (`tools/v2/play_bot.mjs`): `brideBot` lights the mirrors and wins 5 of 5 seeds inside the aim; `naiveBot` cannot bring her under 50 % in 120 s; with `bind` a scripted Sera frees the hunter in under 25 s. Aim proof: locked on her at 100 px with a mirror at 240 in front, the **mirror** is lit.

---

## 7. The lantern, the call, Sera's kit, growth

### 7.1 The lantern's rules (PLAY)

- The call is 「등불」 where no whip ring is in reach. **It works anywhere, as today** (the owner's answer): one resonance cell, the rest of its level. Sera steps out of the swell of light at its edge, lifts the lantern, stays while the light stands and leaves; she never needs a path.
- **Aim, in this order:** (1) the nearest unlit mirror, candle or thorn within 260 of him and inside the 120° before him (the stick, else his face), or within 110 of him whatever way he looks; (2) the locked enemy within 260; (3) 80 px ahead. **What would be lit wears a thin amber rim before the press.**
- **At a lantern stand** (within its `r` 120): no cell, 2 s rest (`standCd`), aim as above but all round.
- The light acts on what it covers: **ghosts** are shown and held · a **candle** catches · a **thorn** hedge shrinks and its box goes off · a **mirror** turns to plain silver and refuses the maids and the bride (one light lights ONE mirror, the one that was aimed at, even where two stand inside its circle) · **fog** opens for the light's stay (in the contract, placed nowhere).
- **A burning candle keeps a circle of r 130** in which ghosts are seen and can be struck. The seven candles are the fight, not an errand beside it.
- **Wind** (tonight's chapel). *Hard* draughts `draught_n` (over `c1`–`c4`) and `draught_s` (over `c4`–`c7`) blow while that night's shutter was left open: 1.2 s every 6 s, they put a candle out even under a light. *The soft draught* `draught_rose` (`c5`, `c6`, `c7`) begins only when four candles burn: petals run over the floor 1 s before each gust; it **bends** a flame. A candle in it burns **15 s after her light has left it** (leaning and shrinking in the last 4 s), then goes out; **after it has gone out twice it holds**; on 이야기 it never goes out. Proof: seven lit in under 90 s in 20 of 20 seeds, on every difficulty. It cannot be failed for good (rule 9).
- **Before `lantern_found` no candle holds**, with or without wind: a called light makes one catch, it burns 15 s and goes out. Otherwise he could light all seven between crossing 6 and the case and the chapel would be over without Agnes's lantern. They hold only when they are lit from her flame: that is what the lantern is for.
- **A struck thorn hedge** flinches and closes again in 0.6 s: the whip is not the way.
- **Stopped figures**: solid, radius 20, never locked on, never hurt; the echo frees those within `echoR` 260, nearest first, 0.25 s apart.

### 7.2 The call's levels

| level | when | radius | stays | rests |
|---|---|---|---|---|
| 1 | from chapter 1 | 190 | 5 s | 6 s |
| 2 | Sera has joined (the anchor bell rung in both nights) | 220 | 6 s | 5.5 s |
| 3 | the first 「여관의 밤」 seen | 250 | 7 s | 5 s |

Joining also puts her bust with one to three pips on the skill button, moves her note to the shard and gives her a seat at the inn table.

### 7.3 Sera's own kit (direct play; five places on the pad, as always)

| button | Sera |
|---|---|
| 「공격」 | three blows of her staff; the third is a wide arc of light (150°, r 120) that holds ghosts for 0.6 s. Reach 70 % of the whip's; damage 0.85 of the hunter's blow of the same number, untempered |
| 「점프」 · 「구르기」 | as his. She does not guard or parry |
| 「등불」 | her lantern at her own feet: a dome of the call's radius at her level for 5 s, then 4 s rest; **no gauge**. Ghosts inside are held, candles inside catch, the bride inside staggers |
| 「종」 | **the place stays, greyed.** A press shows once 「세라에게는 종 조각이 없습니다.」 |

Her stretch should last **80–100 s, never minutes**: between two domes she is not helpless, because each candle's circle shows and opens the ghosts. Her candles are his (one row of health). A fall puts her back at the chapel's west door with the candles already lit still lit. She cannot leave: the hunter holds the west door. No whip is drawn for her.
**She is measured as a hero, not as a townsperson:** `body3d_check` rows for stand, walk, run, start, stop, turn 180, roll, jump and three blows at the hunter's aims; veil and skirt not through the legs in six frames of a run. In the chapel she is the only white body. If she fails, the cut version ships.

### 7.4 Growth numbers of this piece

| what | number | where it lives |
|---|---|---|
| the anchor bell rung in both nights | +1 candle (4 → 5), moon cell 2, bell rim 3 | the story steps `candle`, `moon`, `ring` (exist) |
| a road bell hung by the player | **+0.5 resonance cell** (3 → 5 with four bells). After this piece a real fourth cell (2026-12-24: with 0.4 the second bell gave 3.8, and nothing changed for the player). The great blow still needs and takes three (`TUNE.ult.cells`): the fourth is one light of Sera's that does not put the moon out | derived: `GROWTH.roadBells = ['bell_hung', 'bridge_bell']` |
| the first tempering | whip damage **× 1.15** (every whip blow and the coil; not the call, not Sera's staff). **It must be felt:** the third blow leaves a short ember line, the crack has a lower iron ring, the grip shows new metal in close pictures | derived: `GROWTH.temper = ['whip_tempered']`, multipliers `[1, 1.15]` |
| Sera's lantern | level 2 at the anchor, 3 at the inn night | story state `callLv` |

---

## 8. The story beats

### 8.1 The sequences (86; ids `ev4_*`; guard for every listener that could match before chapter 1 is over: `done:ev_ending_home`)

`on` uses the names of DATA_FORMAT; `play.<x>` are the rules' events (§10.3: each carries **one plain object**, so `match` works). One `on` per sequence. `match` stands in `{ }` and names only fields of `ids.playEvents` / DATA_FORMAT §6. A sequence ends at an area change: **`gotoArea` and `bellCross` are always last**. A scene staged at a bell starts on `section.enter` (it fires after every load, crossing and rebuild) and begins with `moveHero` to its mark behind the fade. Every deed of 1697 sets `pending_change`. `save` at least every three game minutes. *film x* = a row of §8.4: nothing the story needs lives only in one.

| # | id | min | on · condition | where | who speaks | what happens | flags |
|---|---|---|---|---|---|---|---|
| 1 | `ev4_open` | 120–122 | `section.enter` `{ id: 'church' }` · `era:now`, `done:ev_ending_home`, `!p2_open` | the big bell, tonight | Elise, Sera | strip `ch4`; the letter as a real bell letter (rows `bridge`, `forge` in the map's list); Sera leaves by the fog path (hidden in Eshville from now); the side gate stands open in both nights (by the flag: C3); objective `to_forge_past`; save | `p2_open` |
| 2 | `ev4_open_card` | 120 | `card.closed` `{ id: 'r1' }` · `!p2_open` | — | — | runs `ev4_open` (shape (a), §11.1) | — |
| 3 | `ev4_bell_waits` | any | `area.enter` · `done:ev_ending_home`, `!p2_open` · `ifAny` `era:past`, `area:graveyard_now`, `area:ossuary_now` | wherever he saved after the ending | — | toast `bell_waits`; the map's goal stays the big bell (shape (d), §11.1) | — |
| 4 | `ev4_talk_elise` | any | `talk` `{ talk: 'elise.promise' }` · `p2_open`, `!sera_joined` · once | Eshville tonight | Elise | the letter again, shorter | — |
| 5 | `ev4_talk_hadwin` | any | `interact` `{ event: 'shop.smithy' }` · `era:now`, `p2_open`, `!whip_left` · not once | the forge tonight | Hadwin | good iron must rest, and he has no years to give it | — |
| 6 | `ev4_talk_alberto` | any | `talk` `{ talk: 'alberto.church' }` · `p2_open`, `!sera_joined` · once | the church | Alberto | the hill nobody has climbed for a hundred years | — |
| 7 | `ev4_deep_street` | 122–127 | `section.enter` `{ id: 'church' }` · `era:past`, `p2_open`, `!whip_left` · once | the big bell, 1697 | Lotte | the dead are on the main street again; wakes `st_deep` | — |
| 8 | `ev4_order` | 122–127 | `talk` `{ talk: 'hadwin1.smithy' }` · `p2_open`, `!whip_left` | the forge, 1697 | Hadwin I, the hunter | the order; close picture of the slip as 「카엘」 is written; toast `order_left`; lesson `temper` (before he has done it, not after); objective `ring_big_bell` (exists; only if `!done:ev4_hill_enter`) | `whip_left`, `pending_change` |
| 9 | `ev4_temper_home` | 122–127 | `section.enter` `{ id: 'church' }` · `era:now`, `whip_left`, `!whip_tempered` | the big bell, tonight | Hadwin | *film* `forge_chest`; the chest itself stands open on the bell terrace from the crossing until the whip is tempered (`smithchest`, world/eshville.js: a hundred strokes in its lid, the slip with 카엘 on it, the oiled iron); the grip is fitted; toast `tempered`; chronicle `smith_chest`; objective `to_side_gate` (only if `!done:ev4_hill_enter`: later the goal he had stays); save | `whip_tempered` |
| 10 | `ev4_side_gate` | 127 | `trigger` `{ event: 'side.gate' }` · `p2_open`, `!done:ev4_hill_enter`, `!done:ev4_side_clear` | the grave field | — | one look at the open side gate; wakes `side_gate`; the way to the hill is shut until the three are down | — |
| 87 | `ev4_side_clear` | 127 | `group.clear` `{ group: 'side_gate' }` | the grave field | — | the way to the hill is open again | — |
| 11 | `ev4_hill_enter` | 127–135 | `area.enter` `{ area: 'rosehill_now' }` · once | the back road | — | area banner; objective `to_convent` if the errand was skipped | — |
| 12 | `ev4_hill_ghosts` | 128 | `trigger` `{ event: 'hill.enter' }` | the back road | the hunter (inner) | sobbing, nobody to be seen; wakes `hill_ghosts` | — |
| 13 | `ev4_gorge` | 134 | `trigger` `{ event: 'gorge.edge' }` | the gorge, tonight | the hunter (inner) | *film* `bridge_gap`; music out until he rings; objective `cross_bridge`; save | — |
| 14 | `ev4_ring_line` | 146 | `trigger` `{ event: 'gorge.ring' }` · `bridge_bell` · once | beyond the gorge | the hunter (inner) | the way back is a whip ring | — |
| 15 | `ev4_bridge_sign` | any | `interact` `{ event: 'sign.bridge' }` · not once | the gorge | sign | 「끊긴 다리 — 장미 수녀원 가는 길」 | — |
| 16 | `ev4_hill_past` | 135–140 | `area.enter` `{ area: 'rosehill_past' }` · `!bridge_bell` · once | the bridge head, 1697 | the sister on watch | night banner; gives `road_bell`; objective `hang_bridge_bell` | — |
| 17 | `ev4_bridge_mid` | 136 | `trigger` `{ event: 'bridge.mid' }` · `era:past` | on the bridge | — | wakes `hill_corpses` | — |
| 18 | `ev4_hang` | 139 | `interact` `{ event: 'hill.hang' }` · `!bridge_bell` | the far post | — | takes `road_bell`; *film* `bell_post`; toast `reso_grown`; chronicle `bridge_bell`; objective `hold_gate`; save | `bridge_bell`, `pending_change` |
| 19 | `ev4_gate_press` | 140 | `trigger` `{ event: 'gate.press' }` · `era:past`, `bridge_bell` | the convent gate | — | the dead push at the gate, the hand bell on the wall; wakes `gate_corpses` | — |
| 20 | `ev4_gate_held` | 143.5 | `group.clear` `{ group: 'gate_corpses' }` | the gate | Agnes | *film* `agnes_gate`: she lifts her lantern to see his face; the gate opens; chronicle `seven_sisters`; objective `meet_agnes` | `gate_held`, `met_agnes` |
| 21 | `ev4_court_past` | 144 | `section.enter` `{ id: 'court' }` · `era:past`, `met_agnes`, `!sera_convent` · once | the court, 1697 | Agnes, the hunter | they leave before the moon sets; the house is his to walk; objective `back_tonight`; save | — |
| 22 | `ev4_wall_now` | 146 | `area.enter` `{ area: 'rosehill_now' }` · `gate_held`, `!sera_convent` · once | beyond the gorge, tonight | — | banner `bridge_changed`; wakes `wall_bones` | — |
| 23 | `ev4_sera_wall` | 148 | `group.clear` `{ group: 'wall_bones' }` | the rose wall | Sera | she comes out of the fog west of the road, he walks up to her; the gate is unlocked; objective `to_convent`; save | `sera_convent` |
| 24 | `ev4_court_now` | 148.5 | `area.enter` `{ area: 'convent_now' }` · once | the court, tonight | — | area banner | — |
| 25 | `ev4_hedge` | 149 | `trigger` `{ event: 'hedge.near' }` · `!thorn_court` | the hedge | — | lesson `thorn`; objective `part_thorns` | — |
| 26 | `ev4_hedge_open` | 149.5 | `play.lightClear` `{ group: 'court' }` | the hedge | Sera | toast `thorn_open`; objective `through_cloister` | `thorn_court` |
| 27 | `ev4_court_well` | 151 | `trigger` `{ event: 'court.enter' }` · `era:now` | the well | — | wakes `court_well` (first sight of the maid as she climbs out) | — |
| 28 | `ev4_cloister` | 153.5 | `trigger` `{ event: 'cloister.enter' }` · `era:now` | the cloister | Sera | wakes `cloister`; music comes in with the second wave | — |
| 29 | `ev4_cloister_clear` | 157.5 | `group.clear` `{ group: 'cloister' }` | the cloister | Sera | the last nun has folded her hands; one line of farewell; save | — |
| 30 | `ev4_corridor_gap` | 159 | `trigger` `{ event: 'corridor.gap' }` · `era:now` | the corridor's west door | Sera, the hunter (inner) | the mirror's candle light lies on tonight's floor; lesson `mirror_read`; objective `read_mirrors` | — |
| 31 | `ev4_cloister_past` | 160 | `section.enter` `{ id: 'cloister' }` · `era:past`, `done:ev4_corridor_gap`, `!done:ev4_grille` · once | the cloister, 1697 | a sister | a word from her knot of bundles; objective `corridor_bell` | — |
| 32 | `ev4_ward_burst` | 161.5 | `trigger` `{ event: 'ward.burst' }` · `era:past` | the sick room's door | the sister at the sick room, the hunter | those who died this evening rise; wakes `ward_dead` | — |
| 33 | `ev4_ward_clear` | 163.5 | `group.clear` `{ group: 'ward_dead' }` | the corridor | the sister at the sick room | they were the last four; their names will be written; save | — |
| 34 | `ev4_ward_names` | any | `interact` `{ event: 'sign.ward' }` · `era:now` · not once | the sick room's lintel, tonight | narrator | four names in the stone | — |
| 35 | `ev4_grille` | 164 | `trigger` `{ event: 'grille.near' }` · `era:past` · `ifAny` `!done:ev4_ward_burst`, `done:ev4_ward_clear` · once | the oak door | the hunter (inner) | the glass beside it shows bare hinges | — |
| 36 | `ev4_grille_look` | any | `interact` `{ event: 'door.grille' }` · `era:past` · not once | the oak door | the hunter (inner) | the same thought, shorter | — |
| 37 | `ev4_corridor_east` | 165.5 | `trigger` `{ event: 'corridor.east' }` · `era:now` | the east corridor | Sera | a maid stands in `m3` and looks at him; nobody attacks; lesson `mirror_light`; objective `light_glass` (only if `!done:ev4_maids_clear`) | — |
| 38 | `ev4_maid_refused` | 166 | `play.light` `{ kind: 'mirror', group: 'corridor' }` · once | the east corridor | Sera | she beats against the silver from inside; toast `mirror_lit`; then wakes `corridor_maids` (out of `m4`) | — |
| 39 | `ev4_maids_clear` | 168 | `group.clear` `{ group: 'corridor_maids' }` | the east corridor | — (the hunter, only if the picture is not built) | a silver armour passes in `m4`; objective `to_chapel`; save | — |
| 40 | `ev4_chapel_wind` | 169 | `trigger` `{ event: 'chapel.enter' }` · `era:now`, `!lantern_left` · `ifAny` `!shutter_n`, `!shutter_s` | the chapel, tonight | Sera | seven candles; thorns on the inner door; the look passes the empty case; lesson `candle_light`; objective `try_candle` | — |
| 41 | `ev4_case_empty` | any | `interact` `{ event: 'chapel.case' }` · `era:now`, `!lantern_left` · not once | the side altar | the hunter (inner) | empty, dust | — |
| 42 | `ev4_blown` | 170.5 | `play.blown` · `!lantern_found` · `ifAny` `!shutter_n`, `!shutter_s` · once | the chapel | Sera, the hunter (inner) | toast `wind` within a second of the gust; the iron shutters; shot `mirror_bars`: the dark room behind; Elise's letter `shutters`; objective `close_shutters` | — |
| 43 | `ev4_chapel_bats` | 172.5 | `section.enter` `{ id: 'chapel' }` · `era:past`, `done:ev4_chapel_wind` · `ifAny` `!shutter_n`, `!shutter_s` | the chapel, 1697 | Agnes | bats at the candles; wakes `chapel_bats_n`, `chapel_bats_s`; objective `close_shutters` | — |
| 44 | `ev4_shutter_n` | 173 | `interact` `{ event: 'chapel.shutter', id: 'shutter_n' }` · `era:past`, `!shutter_n` | the north window | — | toast `shutter_closed`; runs `ev4_shutters_done` when both are shut | `shutter_n`, `pending_change` |
| 45 | `ev4_shutter_s` | 174 | `interact` `{ event: 'chapel.shutter', id: 'shutter_s' }` · `era:past`, `!shutter_s` | the south window | — | the same | `shutter_s`, `pending_change` |
| 46 | `ev4_shutters_done` | 175 | run by 44 / 45 | the chapel, 1697 | Agnes | thanks; she goes to the side altar; objective `leave_lantern` | — |
| 47 | `ev4_case_past` | 176 | `interact` `{ event: 'chapel.case' }` · `era:past`, `done:ev4_shutters_done`, `!lantern_left` | the side altar | Agnes, the hunter | the summer rose comes out; *film* `glass_case`; his hands set the lantern in, half a prayer beside it; toast `lantern_in` (the left half of the row 「뒤에 올 수녀에게」 shows by its `did`); Agnes goes ahead to the table; objective `past_table` (the supper sets `prop_shutters`); save | `lantern_left`, `pending_change` |
| 48 | `ev4_table_past` | 177 | `trigger` `{ event: 'table.past' }` · `era:past`, `lantern_left` · once | the long table | Agnes, the young sister, the hunter | *film* `supper`: an eighth bowl; he eats; he ties her bundle with Edmund's knot; Agnes goes ahead into the mirror room | — |
| 49 | `ev4_prop` | 177.5 | `interact` `{ event: 'mirror.prop' }` · `era:past`, `done:ev4_table_past`, `!prop_stone`, `!prop_wood` | the mirror room, 1697 | Agnes, a voice in the glass | the choice card with the keeping table small; toast `propped_stone` or `propped_wood`; the voice, a dark red figure behind it; wakes `mirror_maid_past` | `prop_stone` or `prop_wood`, `pending_change` |
| 50 | `ev4_maid_past_clear` | 179 | `group.clear` `{ group: 'mirror_maid_past' }` | the mirror room, 1697 | Agnes | why the leaves are kept shut; what the anchor bell is; objective `to_chapel_bell`; save | — |
| 51 | `ev4_chapel_changed` | 179.5 | `section.enter` `{ id: 'chapel' }` · `era:now`, `shutter_n`, `shutter_s`, `lantern_left`, `!lantern_found` · once | the chapel, tonight | Sera, the hunter (inner) | the wind has stopped; *film* `flame_waited`; banner `chapel_changed`; objective `open_case` | — |
| 52 | `ev4_case_now` | 180.5 | `interact` `{ event: 'chapel.case' }` · `era:now`, `lantern_left`, `!lantern_found` | the side altar | Sera, the hunter | she lifts the burning lantern out; gives `agnes_lantern`, `prayer_first`; chronicle `for_the_next` (here, not in row 47: its right half says that Sera has received it); then, after the talk, **`playAs sera`** (banner `play_sera`); lesson `sera_light`; objective `sera_candles` (without the swap `kael_candles`); save | `lantern_found` |
| 53 | `ev4_candles_1` | 181 | `play.lightCount` `{ group: 'chapel', n: 1 }` · `lantern_found` · once | the chapel | — | wakes `chapel_weep_1`; lesson `sera_staff` when the first nun is seen | — |
| 54 | `ev4_candles_4` | 184.5 | `play.lightCount` `{ group: 'chapel', n: 4 }` · `lantern_found` · once | the chapel | — | the soft draught begins; 3 s after its first gust wakes `chapel_weep_2` | — |
| 55 | `ev4_candles_lit` | 187 | `play.lightClear` `{ group: 'chapel' }` · `lantern_found` | the chapel | Sera | *film* `rose_wakes`; `candle 0` (all their candles burn again: full health); toast `candles`; chronicle `seven_candles`; the thorns let the inner door go; **`playAs kael`** (banner `play_kael`); wakes `chapel_door`; objective `to_door` (AUDIT: also while the four stand in the way); save | `candles_lit`, `sera_walked` |
| 56 | `ev4_chapel_door_clear` | 188 | `group.clear` `{ group: 'chapel_door' }` | the west door | — | objective `to_door` | — |
| 57 | `ev4_stilled_enter` | 189 | `trigger` `{ event: 'stilled.enter' }` · `era:now`, `!stilled_freed` · once | the long-table hall | Sera, the hunter | *film* `stilled_table`; banner `stilled`; lesson `stilled`; objective `wake_stilled` | — |
| 58 | `ev4_stilled_hit` | 189.5 | `play.stilledHit` · once | the hall | — | toast `stilled_hit` | — |
| 59 | `ev4_stilled_free` | 191 | `play.stilledClear` `{ group: 'hall' }` | the hall | Sera | toast `stilled_free`; seven cups stay; chronicle `first_stilled`; objective `to_door`; save | `stilled_freed` |
| 60 | `ev4_door_guard` | 191.5 | `trigger` `{ event: 'door.guard' }` · `era:now` | before the door | — | wakes `door_guard` (no film) | — |
| 61 | `ev4_door_rest` | 193 | `group.clear` `{ group: 'door_guard' }` | the rest candle | Sera | bread; objective `face_bride`; save | — |
| 62 | `ev4_door_wood` | — | `interact` `{ event: 'door.mirror' }` · `!prop_stone` · not once | the last door | the hunter (inner) | toast `door_shut`; after 받침목: wood does not last, objective `prop_again`; with nothing set yet: objective `prop_shutters` | — |
| 63 | `ev4_prop_again` | — | `interact` `{ event: 'mirror.prop' }` · `era:past`, `prop_wood`, `!prop_stone` | the mirror room, 1697 | Agnes | the stone this time; **clears `prop_wood`**; toast `propped_stone` | `prop_stone`, `pending_change` |
| 64 | `ev4_bride_intro` | 194.5 | `trigger` `{ event: 'bride.enter' }` · `prop_stone`, `!elsebeth_sent` · once | the mirror room, tonight | Elsebeth, Sera | *film* `bride_mirror`; the boss plate; music `boss_bride`; objective `light_mirrors`. (After a fall the fight begins at once.) | — |
| 65 | `ev4_bride_refusal` | — | `play.bossClamp` `{ id: 'elsebeth' }` · once | the mirror room | — | lesson `bride_glass` | — |
| 66 | `ev4_bride_tie` | — | `play.tie` `{ id: 'elsebeth' }` · once | the mirror room | — | lesson `bride_tie` (and at every tie the scene writes over the two whips what to do) | — |
| 67 | `ev4_bride_count_1` | — | `play.lightCount` `{ group: 'bride', n: 1 }` · once | the mirror room | Sera (called over the fight) | toast `count_1` | — |
| 68 | `ev4_bride_count_2` | — | `play.lightCount` `{ group: 'bride', n: 2 }` · once | the mirror room | Sera | toast `count_2` | — |
| 69 | `ev4_bride_count_3` | — | `play.lightCount` `{ group: 'bride', n: 3 }` · once | the mirror room | Sera | toast `count_3` | — |
| 70 | `ev4_bride_face` | 199 | `play.lightClear` `{ group: 'bride' }` | the mirror room | Elsebeth | *film* `bride_ages`; toast `bride_aged`; the second plate; chronicle `mirror_shutters`; objective `face_bride` | `mirrors_lit` |
| 71 | `ev4_bride_bind` | 202 | `play.bossBind` `{ id: 'elsebeth' }` | the mirror room | Elsebeth, Sera | the thorn ring; **`playAs sera`** in place (banner `play_sera_boss`); lesson `bride_bind`; objective `sera_last` | — |
| 72 | `ev4_bride_unbind` | 203.5 | `play.bossUnbind` `{ id: 'elsebeth' }` | the mirror room | — | **`playAs kael`**; she stands staggered before him; objective `face_bride` | — |
| 73 | `ev4_bride_kneel` | 204.5 | `boss.phase` `{ boss: 'elsebeth', phase: 'kneel' }` · not once | the mirror room | — | lesson `bride_knell` (as at the queen: he has twelve seconds, and chapter 1 may be days ago); objective `send_bride` | `elsebeth_knelt` |
| 74 | `ev4_bride_sent` | 205 | `boss.phase` `{ boss: 'elsebeth', phase: 'sent' }` | the mirror room | Camilla, Elsebeth, the hunter, narrator | *film* `camilla_window` begins with the knell; chronicle `unfading_rose`; thorns wither; *film* `bride_goes`: she goes, the window is empty; music `quiet`; objective `to_anchor_past`; save | `elsebeth_sent` |
| 75 | `ev4_retry_bride` | any | `hero.respawn` · `done:ev4_bride_intro`, `!elsebeth_sent` · not once | the rest candle | Sera | one short line, by `mirrors_lit` | — |
| 76 | `ev4_anchor_cross` | 205.5 | `interact` `{ event: 'anchor.ring' }` · `era:now`, `elsebeth_sent`, `!anchor_past` | the anchor bell, tonight | Sera | toast `anchor_mute`; twice: once that night, once tonight; `bellCross` | — |
| 77 | `ev4_anchor_past` | 206 | `section.enter` `{ id: 'boss' }` · `era:past`, `elsebeth_sent`, `!anchor_past` | the anchor bell, 1697 | Agnes, the hunter | *film* `anchor_two`; the covered warning (sound, not narrated); she rings once; *film* `seven_go`: the seven go out with six lamps; objective `ring_anchor_now` | `anchor_past`, `pending_change` |
| 78 | `ev4_anchor_back` | 207 | `interact` `{ event: 'anchor.ring' }` · `era:past`, `anchor_past`, `!anchor_now` | the anchor bell, 1697 | — | `bellCross { years: true }` (the years over the anchor bell) | `anchor_rung` |
| 79 | `ev4_anchor_late` | — | `interact` `{ event: 'anchor.ring' }` · `era:now`, `anchor_past`, `!anchor_rung`, `!anchor_now` | the anchor bell, tonight | — | he heard Agnes ring and came home by another bell: his ring here counts; runs `ev4_anchor_home` | `anchor_rung` |
| 80 | `ev4_anchor_home` | 207 | `section.enter` `{ id: 'boss' }` · `era:now`, `anchor_rung`, `!anchor_now` | the anchor bell, tonight | Sera, the hunter | the bare iron eye, the whip through it, the grip in her hands; the first verse; she pulls; *film* `anchor_answer`: that night the last of the seven turns her head; *film* `anchor_widen`, `ring 2`; `caller sera`, `callLevel 2`; banner `anchor`; `moon 2`, `candle 1`; toasts `joined`, `ring3`; chronicle `mirror_anchor`; `gotoArea eshville_now inn` | `anchor_now`, `sera_joined` |
| 81 | `ev4_home` | 208 | `area.enter` `{ area: 'eshville_now' }` · `sera_joined`, `!inn_night_1` · once | the inn door | Marta | four bowls laid (the exit `to_inn` stands there by the flag: C2); objective `to_inn`; save | — |
| 82 | `ev4_inn_door` | 208.5 | `area.enter` `{ area: 'inn_now' }` · `sera_joined`, `!inn_night_1` | the inn | — | the room, the fire, a free seat; objective `sit_table` | — |
| 83 | `ev4_inn_night_1` | 208–210 | `interact` `{ event: 'inn.table' }` · `sera_joined`, `!inn_night_1` | the inn table | Marta, Sera, the hunter, Elise | he sits down and takes one spoon; *film* `inn_supper`; the talk of §8.3; `callLevel 3`; toast `lantern_grown`; lesson `inn_night`; strip `end2`; objective `r2_end`; `end r2`; save | `inn_night_1` |
| 84 | `ev4_inn_again` | any | `interact` `{ event: 'inn.table' }` · `inn_night_1` · not once | the inn table | — | the list of talks seen; until the page exists one line of Marta's | — |
| 85 | `ev4_no_bell` | any | `play.noBell` · once | anywhere as Sera | — | toast `no_bell` | — |
| 86 | `ev4_talk_edmund` | any | `talk` `{ talk: 'edmund.tavern' }` · `p2_open`, `!anchor_past` · once | the tavern door, 1697 | Edmund | Agnes has gone up to the convent for her sisters | — |

`ev4_bride_intro` is `once`; the fight itself starts by the zone, not by the sequence. `ev4_chapel_wind` and `ev4_chapel_bats` use `ifAny`, so a player who shut one shutter and came back is still told. (86 sequences; the ones without a minute are any-time listeners and the wood branch.) Dialogue sets of this piece start with `p2.`.
**Sera played or not (C6).** The condition `can:playAs` is true when the scene can swap the hero (the host answers; false until round 5). Every beat with Sera played (rows 52, 53, 54, 55, 56, 71, 72) has its hunter's version on the other side of it (§12, "the cut version"); there row 55 itself gives the objective `to_door`, for the group `chapel_door` is not woken. Both ways are walked by `story_check --piece 2`.

**Off the route — nothing may lock.** The table is written for a player who does things in order; these are the ways out of it, each to be walked once by `chapter4_beats --stray`:
- **Every trigger of this piece is `once: false`** in the area (it arms again when he leaves its box) and the beat decides how often it plays. In this engine a trigger that fires while its beat is not listening stays spent for the whole session: a player who walks through the hall of 1697 before the lantern is in the glass would never get the supper.
- *The forge skipped and done later:* rows 8 and 9 leave the goal he had alone.
- *Past the empty post to the gate without hanging the bell:* the gate fight waits for `bridge_bell`; the post is the goal.
- *Bell hung, but home before the gate is held:* tonight the convent gate stays shut and nobody rises at the wall until `gate_held`; the goal stays 「수녀원 문을 지킨다」.
- *From the gate straight back without entering the court:* Agnes's talk waits in the court and lapses once Sera is there.
- *Only one shutter, or no lantern, or no prop, and back tonight:* wind, case and last door each still say what is missing, and each deed stays open in 1697. `ev4_case_past` needs both shutters, so Sera is never shut into a chapel with a hard wind.
- *The prop before the supper:* the bar (`mirror_prop`) shows no label until Agnes stands there (`ev4_table_past`). The anchor bell shows none in either night until `elsebeth_sent`.
- *After Agnes's ring home by another bell:* row 79. (Without it nothing locks, but his ring tonight would be a dead press.)

People of chapter 1 get their new lines through `talk` listeners — no existing set is touched.

### 8.2 The key lines (Korean; one page a line, ｜ = the line break inside a page; at most 2 lines × 30)

What the picture shows is not said by the narrator (`people.js`: 「화면에 보이는 것은 말하지 않는다」). 「해설」 speaks twice in the whole chapter.

```ko
[ev4_open]
엘리제: 아저씨! 종 편지 왔어요!｜로테 언니가 그러는데요,
엘리제: 수녀원 언덕 다리 앞에 길종이 있대요.｜그 밤에도, 오늘 밤에도요.
엘리제: 그리고 그 밤의 대장간 아저씨는요,｜쇠를 백 년도 묵힌대요!
세라: 저는 안개 낀 순례길로 갈게요.｜등불 든 사람 하나만 들여보내 주는 길이에요.
세라: 사냥꾼님은 다리로 오세요.｜건너편에서 만나요.

[ev4_talk_elise]
엘리제: 다리 앞 길종이요, 아저씨!｜두 밤에 다 걸려 있대요.

[ev4_talk_hadwin]
하드윈: …좋은 쇠는 묵혀야 하오.｜내게는 묵힐 세월이 없소.

[ev4_talk_alberto]
알베르토 신부: 장미 수녀원이라….｜백 년 동안 아무도 오르지 않은 언덕일세.

[ev4_deep_street]
로테: 아저씨, 밤이 깊어졌어요.｜큰길에 주검이 또 일어났어요!

[ev4_talk_edmund]
에드문트 발크레인: 아그네스 수녀는 수녀원에 올라갔다.｜자매들을 데려온다더군.

[ev4_order]
하드윈 1세: 허, 길손 아니시오.｜이번엔 무얼 맡기시려오?
카엘: 채찍 손잡이가 닳았습니다.｜새로 감을 쇠를 백 년만 묵혀 주십시오.
하드윈 1세: 허, 또 백 년이오?｜쇠는 그냥 두면 녹만 스오.
하드윈 1세: 기름에 재워 궤짝에 넣겠소.｜해마다 기름을 갈라고 적어 두리다.
하드윈 1세: 이번엔 이름을 적겠소.｜뭐라고 적으면 되오?
카엘: 카엘입니다. 선불입니다.

[ev4_temper_home]
하드윈: …궤짝째 들고 왔소. 당신 거요.
하드윈: 할아버지 때부터 해마다｜기름을 갈았소. 까닭도 모르고.
하드윈: …어릴 때부터 이 이름을 봤소.｜당신인 줄은 몰랐소.
카엘: 잘 쓰겠습니다.

[ev4_hill_ghosts]
카엘: (울음소리. 묘지의 것과는 다르다.)

[ev4_gorge]
카엘: (이 다리, 그 밤엔 성했다고 했지.)

[ev4_ring_line]
카엘: (고리가 있다. 돌아갈 때는 저것이다.)

[ev4_hill_past]
망보는 수녀: 거기 서십시오! …사람이군요.｜채찍 든 길손. 말씀은 들었습니다.
망보는 수녀: 다리 건너 종 기둥이 비었습니다.｜저는 이 자리를 뜰 수 없습니다.
망보는 수녀: 이 길종을 걸어 주시겠습니까.｜누가 울면 누가 듣고 달려오도록.

[ev4_gate_held]
아그네스 수녀: 주막에서 인사드렸지요.｜카엘 씨, 라고 하셨습니까.
아그네스 수녀: 문을 지켜 주셔서 고맙습니다.｜들어오십시오. 채비가 한창입니다.

[ev4_court_past]
아그네스 수녀: 달이 지기 전에 성에 오릅니다.｜자매 여섯과 함께입니다.
카엘: …돌아오십시오.
아그네스 수녀: 에드문트 씨께도 그 다짐을 받아 두었습니다.｜저도 그리하겠습니다.
아그네스 수녀: 집은 둘러보셔도 좋습니다.｜복도 문만 밤이라 잠갔습니다.

[ev4_sera_wall]
세라: 사냥꾼님! 순례길로 왔어요.｜안개가 어찌나 짙던지요.
세라: 여기가 선배님들 집이에요.｜백 년 동안 아무도 안 왔대요.

[ev4_hedge_open]
세라: 보세요, 물러나요!｜등불이 무서운가 봐요.

[ev4_cloister]
세라: 여기 잠드셨던 선배님들이에요.｜…누가 깨웠을까요.

[ev4_cloister_clear]
세라: 편히 주무세요, 선배님들.｜이제 아무도 안 깨울 거예요.

[ev4_corridor_gap]
세라: 거울 좀 보세요!｜저쪽은 바닥이 그대로예요.
카엘: (그 밤이군.)

[ev4_cloister_past]
수녀: 길손이시군요. 고양이가 앉은 짐은｜놔두십시오. 제일 나중에 쌉니다.

[ev4_ward_burst]
병자 곁의 수녀: 길손! 문에서 물러나십시오!｜오늘 저녁 숨이 멎은 이들입니다.
병자 곁의 수녀: 달빛에 일어났습니다.｜…저희 손으로는 차마 못 합니다.
카엘: 제가 하겠습니다.

[ev4_ward_clear]
병자 곁의 수녀: 마지막 네 분이었습니다.｜이제 이 방에는 돌볼 사람이 없습니다.
병자 곁의 수녀: 이름은 저희가 적어 두겠습니다.｜한 사람도 빠짐없이.

[ev4_ward_names]
해설: 문틀 돌에 이름 넷이 새겨져 있다.｜한 사람도 빠지지 않았다.

[ev4_grille]
카엘: (나무 문이다. 잠겼군.)

[ev4_grille_look]
카엘: (거울 속에는 문이 없다.)

[ev4_corridor_east]
세라: 거울 속에 누가 있어요.｜…이쪽을 봐요. 비춰 볼까요?

[ev4_maid_refused]
세라: 됐어요!｜저 거울로는 이제 못 들어가요!

[ev4_chapel_wind]
세라: 기도초가 일곱 자루예요.｜자매 한 분에 하나씩이래요.
세라: 안쪽 문이 가시에 감겼어요.｜초를 다 켜면 물러날 거예요.

[ev4_case_empty]
카엘: (비어 있다. 먼지뿐이다.)

[ev4_blown]
세라: …꺼졌어요.｜저 덧문으로 바람이 다 들어와요.
카엘: (쇠 덧문이다. 녹슬어 꿈쩍도 않는다.)
세라: 저 안쪽 덧문은 또 닫혀 있어요.｜빛이 하나도 안 들어요.

[ev4_chapel_bats]
아그네스 수녀: 카엘 씨! 덧문을 닫아 주십시오!｜박쥐가 초를 노립니다!

[ev4_shutters_done]
아그네스 수녀: 고맙습니다. 박쥐 때문에｜창가에 갈 수가 없었습니다.
아그네스 수녀: 하나 더 도와주시겠습니까.｜두고 갈 것이 있습니다.

[ev4_case_past]
아그네스 수녀: 이 속에서는 꽃도 시들지 않습니다.｜여름에 넣은 장미가 아직 이렇습니다.
아그네스 수녀: 꽃은 꺼내겠습니다.｜등불이 들어갈 자리니까요.
카엘: 성에는 들고 가지 않으십니까.
아그네스 수녀: 자매들의 등불이 여섯입니다.｜이 집에도 하나는 남아야지요.
아그네스 수녀: 뒤에 올 수녀에게 남깁니다.｜넣어 주시겠습니까.
아그네스 수녀: 기도문도 함께 넣겠습니다.｜앞 절만 적었습니다.
카엘: 뒷줄은요.
아그네스 수녀: 돌아와서 적겠습니다.｜…에드문트 씨 말버릇이 옮았군요.

[ev4_table_past]
아그네스 수녀: 앉으십시오. 한 그릇 더 있습니다.
어린 수녀: 저희 수프는 심심합니다.｜미리 말씀드립니다.
카엘: …잘 먹겠습니다.
어린 수녀: 이 매듭이 자꾸 풀립니다.
카엘: 이리 주십시오. 발크레인 매듭입니다.｜안 풀립니다.
카엘: 이름을 여쭤도 되겠습니까.
어린 수녀: 돌아와서 알려 드리겠습니다.｜그래야 꼭 돌아오지요.

[ev4_prop]
아그네스 수녀: 무거워서 저절로 닫히고 맙니다.｜받칠 것이 있으면 좋겠습니다.
거울 속 목소리: …어머. 손님이네.｜그 집 거울은 닫아 두는 게 좋을 텐데.

[ev4_maid_past_clear]
아그네스 수녀: 그래서 덧문을 닫아 둡니다.｜오늘 밤만 엽니다. 닻종을 쳐야 하니까요.
아그네스 수녀: 배의 닻처럼, 이 골짜기를｜오늘에 붙들어 두는 종입니다.

[ev4_prop_again]
아그네스 수녀: 돌로 바꾸시렵니까.｜…더 무거울 텐데요. 고맙습니다.

[ev4_chapel_changed]
세라: 사냥꾼님, 저기 보세요!｜유리함에 등불이 있어요. 켜져 있어요!
카엘: (아까는 비어 있었다.)

[ev4_case_now]
세라: 「뒤에 올 수녀에게.」｜…백 년 동안 아무도 안 왔는데.
카엘: 수녀님이 오셨습니다.
세라: …그럼 저네요.
세라: 「주여, 저희가 돌아오지 못하거든.」｜…여기서 끝나요. 뒷줄이 없어요.
세라: 초는 제가 켜겠어요.｜사냥꾼님은 문을 맡아 주세요.
카엘: 맡겠습니다.
세라: (선배님, 불 빌려 갈게요.｜빛이 함께하기를.)

[ev4_candles_lit]
세라: 일곱 자루 다 켰어요!｜안쪽 문이 열려요, 사냥꾼님!

[ev4_stilled_enter]
세라: …선배님들?
카엘: 유령이 아닙니다.｜수프에서 김이 납니다.
세라: 그날 저녁이에요.｜여기는 아직도 안 끝났어요.
세라: 선배님들은 여기 안 계세요.｜성으로 가셨으니까요.

[ev4_stilled_free]
세라: 짐을 들고 나가셨어요.｜…그날처럼요.

[ev4_door_rest]
세라: 수도원 빵이에요. 백 년 된 건 아니고요.｜제가 싸 왔어요. 드세요.

[ev4_door_wood]
카엘: (나무는 백 년을 못 버틴다. 돌이다.)

[ev4_bride_intro]
엘제베트: 어머. 그 손님이네.｜덧문을 받쳐 놓고 간.
엘제베트: 백 년을 밀어도 안 닫히더구나.｜…작은 수녀까지 데려왔네.
엘제베트: 그분이 이 밤을 지키라 하셨어.｜왜 하필 이 밤인지는 말씀 안 하시더라.
엘제베트: 보렴, 나는 아직 스무 살이야.｜거울이 그렇다잖니.
세라: 이 집 등불이에요.｜이 집 거울은 이 불 앞에서 거짓말 못 해요.

[ev4_bride_face]
엘제베트: …비추지 마.｜그 얼굴은 내 것이 아니야!

[ev4_bride_bind]
엘제베트: 사냥꾼은 거기 있으렴.｜작은 수녀, 그 등불 이리 주렴.
세라: 싫어요.｜이건 저한테 남기신 거예요!

[ev4_retry_bride]
세라: 거울부터예요, 사냥꾼님!
세라: 왈츠가 끝날 때예요!

[ev4_bride_sent]
카밀라: 언니. 시들지 않는 장미는｜장미가 아니야. 조화지.
엘제베트: …막내구나. 언니가 스무 살이던 아침｜생각나니? 나는 생각이 안 나.
카엘: 잘 가십시오.
해설: 장미 향만 남았다.

[ev4_anchor_cross]
세라: 닻종은 두 번 울려야 해요.｜그 밤에서 한 번, 오늘 밤에서 한 번.

[ev4_anchor_past]
아그네스 수녀: 닻종을 치고 떠납니다.｜보러 오셨습니까, 카엘 씨.
카엘: 수녀님. 성에 오르시면—
아그네스 수녀: …방금 뭐라고 하셨습니까?｜종이 울려서 듣지 못했습니다.
카엘: …아닙니다. 등불은 잘 전하겠습니다.
아그네스 수녀: 뒤에 올 수녀에게, 입니다.｜꼭 그리하십시오.

[ev4_anchor_home]
세라: 줄이 없어요….
카엘: 이걸 잡으십시오.
세라: 「주여, 저희가 돌아오지 못하거든.」
세라: 들리세요, 선배님?｜뒤에 온 수녀예요.
세라: 이제 어디서든 부르세요.｜달려갈게요.

[ev4_home]
마르타: 하하! 오늘은 수저가 네 벌이야.｜수녀님 자리도 놨어!

[ev4_inn_again]
마르타: 앉아, 앉아!｜수프는 늘 있어, 하하!
```

Voices that are new: Agnes — 합쇼체, exact; the sisters — 합쇼체, shorter; Elsebeth — sweet slow 해체, 「~렴」, 「어머」; Camilla — cool 반말, one line; Hadwin I's 「허,」 and Hadwin's 「…」 as in chapter 1.
**The prayer's first verse.** v1's trial reads 「저희가 돌아가지 못하거든」, written away from home. Agnes writes it at home, so here it is 「돌아오지」. Its back verse is v1's own and stays unsaid until chapter 14.
**Only if the picture of the silver armour is not built** (`ev4_maids_clear`): 카엘: 「(거울에 은빛 갑옷이 스쳤다. 돌아보니 없다.)」

### 8.3 The inn talk, whole — 「여관의 밤 — 남긴 등불」 (`p2.inn.night1`)

Fourteen pages, about a minute. He walks in, takes the free seat, and the talk begins with his first spoon. It explains nothing: he brings her a word and a taste of the seven, and she finds herself in both.

```ko
[ev4_inn_night_1]
마르타: 수프 네 그릇! 식기 전에 먹어.｜엘리제는 벌써 잔다, 하하!
세라: 잘 먹겠습니다. …따뜻해요.
세라: 사냥꾼님. 아그네스 수녀님은｜어떤 분이셨어요?
카엘: 말을 고쳐 주시는 분이었습니다.
카엘: 등불을 잘 전하겠다고 했더니｜「뒤에 올 수녀에게, 입니다.」 하셨습니다.
세라: …그거, 저네요.
카엘: 그 집 수프도 얻어먹었습니다.｜…맛이 심심했습니다.
세라: 저희 수도원 수프도 심심해요!｜왜 그런지 아무도 몰랐는데.
카엘: 성에 가지 말라고 하려 했습니다.｜종이 울려서 못 했습니다.
세라: 들으셨어도 가셨을 거예요.｜저라도 갔을 거예요.
카엘: 뒷줄은 돌아와서 적겠다고 하셨습니다.
세라: 그럼 기다릴래요.｜…너무 늦으시면 제가 가고요.
엘리제: …으음. 약속….
마르타: 얘기하다 수프 다 식겠네!｜심심하면 소금 쳐!
```

The people who stand on the hill, spoken to again (talk keys of the area; added in round 1 — the lines above are said once by their scenes):

```ko
[talk:sister.watch]
망보는 수녀: 종소리를 들었습니다.｜이제 저 문이 혼자가 아닙니다.
망보는 수녀: 이 길종을 걸어 주시겠습니까.｜누가 울면 누가 듣고 달려오도록.

[talk:agnes.gate]
아그네스 수녀: 들어오십시오. 채비가 한창입니다.

[talk:sera.wall]
세라: 먼저 가세요, 사냥꾼님!｜등불은 제가 들게요.

[talk:agnes.court]
아그네스 수녀: 오르는 길은 여섯 등불이면 됩니다.｜하나는 이 집에 남겼으니까요.
아그네스 수녀: 달이 지기 전에 떠나야 합니다.｜카엘 씨는 집을 둘러보십시오.

[talk:sister.cart]
수녀: 담요부터 싣습니다.｜성은 여름에도 춥다고 들었습니다.

[talk:sister.cat]
수녀: 고양이는 집을 지킬 겁니다.｜먹을 것은 넉넉히 두었습니다.

[talk:sister.ward]
병자 곁의 수녀: 네 분의 이름을 문틀 돌에 새기겠습니다.｜자리가 아직 남았습니다.
병자 곁의 수녀: 조용히 지나가 주십시오.｜오늘 저녁 네 분을 보냈습니다.

[talk:sister.young]
어린 수녀: 매듭이 이번엔 안 풀립니다.｜성에 가서도 안 풀릴 겁니다.
어린 수녀: 곧 저녁입니다.｜앉아서 기다리셔도 됩니다.

[talk:sister.table]
수녀: 그릇은 깨끗이 씻어 두고 갑니다.｜돌아오면 바로 써야 하니까요.

[talk:sera.court]
세라: 가시는 불빛을 싫어해요!｜막힌 곳이 있으면 부르세요.
```

Where a talk has two lines, the first is said once its condition holds, else the second: `sister.watch` `bridge_bell` · `agnes.court` `lantern_left` · `sister.ward` `done:ev4_ward_clear` · `sister.young` `done:ev4_table_past`.

### 8.4 The films (rows of `FILMS`, `src/v2/game/films.js`; ENGINE_API §14 STAGE)

Rules: 3–8 s, at least three pictures, all looking north, marks for everyone in them, one touch ends it, a fixed rig in `SHOTS` as fallback, never twice in a save. **Nothing the story needs may live only in a film** (the knot tied, the whip in her hands, the lantern in the glass are steps).

| film | s | the pictures: who, what moves, what the camera does | made for |
|---|---|---|---|
| `forge_chest` | 5 | as built: down onto the open chest with Hadwin behind it (1.6 s) · close along the lid, a hundred strokes and his name, to the iron (1.8 s) · up past the two men (1.6 s). The four pairs of hands were given up: the strokes say it | the first hundred years |
| `bridge_gap` | 7 | fog runs through the broken bridge; low behind his shoulder; up to the empty post; wind only | the problem |
| `bell_post` | 4 | the hung bell alone, still swinging; the empty gorge behind | the deed |
| years over `bridge_bell` | 3 | the bell alone, still camera: bright to rusted, roses climb the wall behind; slow pull back: he stands beyond the gorge | the hundred years |
| `agnes_gate` | 7 | the gate opens from inside, warm light over the dead; lanterns on the wall; over his shoulder onto her; she lifts hers to see his face | a face |
| `glass_case` | 8 | her hands lift the lid, his set the lantern in, the rose lies beside it; close on the flame; tilt to her face as she lets go | the deed |
| `supper` | 8 | along seven bowls to the eighth; two-shot of him and the youngest over the knot; **last frame = the exact frame of `stilled_table`** | warmth, a smile |
| years over `bell_chapel` | 3 | half the picture the iron leaf, half the glass: the iron rusts, the flame does not move | the keeping table in one picture |
| `flame_waited` | 7 | the black chapel, one warm point far off; slow walk-in behind Sera; close, her face lit from below; he stays in the dark | **wonder** |
| `rose_wakes` | 6 | the seventh flame; the chord; the rose window lights from inside and lays its pattern over floor, hunter and Sera | **splendour** |
| `stilled_table` | 7 | the frame of `supper`, red, one held note; the camera travels past still faces and ends on his own bowl, steaming | **dread** |
| `bride_mirror` | 8 | §6, the entrance | dread |
| `bride_ages` | 4 | four beams meet; the shadow grows old first; close on the cracked cheek | splendour |
| `camilla_window` | 8 | she kneels small in the hall, white hair; cut up to the red moon and a dark red figure; back to her face; the window again, empty | an end |
| `anchor_two` | 8 | Agnes's hands on the rope; his mouth moves; the bell swings over it; the seven go out | **heart** |
| years over `anchor_bell` | 3 | seven leave the picture, dust, one small figure with a lantern enters it | heart |
| `anchor_answer` | 4 | same frame as `anchor_two`, Sera's hands on the whip; in the plain glass the hill road of that night: six lanterns, a seventh sister without one stops and turns her head. **Two still pictures in the glass** (the owner's answer on mirrors); not a word | heart |
| `anchor_widen` | 8 | up over the roofs while a gold ring runs out over the hill; thorns fall; the map's third rim | the world grows |

Shots that are no film: `mirror_bars` (a look through the bars in `ev4_blown`), `table` (reused, the inn). `years` keeps chapter 1's three pictures at Eshville's great bell. Made well enough to be seen close: Agnes's hands and lantern, the lid of the case, the slip with 「카엘」 on it, the bell rope, Elsebeth's cheek, the soup.

### 8.5 The lessons (panel `kind: 'tip'`, `storyhost.teach`)

A panel stays until the deed was done once, 18 s at most, and only one at a time. `action` = the pad's own action (`skill1` = 「등불」, `attack` = 「공격」, `ult` = 「종」); **`until` = the event that closes it** (a new field: a press that lit nothing does not count).

| lesson | taught in | action · until | peace? |
|---|---|---|---|
| `temper` | the bell, after the film | — · by time | yes |
| `thorn` | the hedge | `skill1` · `play.light:thorn` | yes |
| `mirror_read` | the corridor's west door | — · by time | yes |
| `mirror_light` | the maid in the glass | `skill1` · `play.light:mirror` | yes: nobody attacks until it is done |
| `candle_light` | the chapel | `skill1` · `play.light:candle` | yes |
| `sera_light` | the first candle as Sera | `skill1` · `play.light:candle` | yes: the nuns wake with it |
| `sera_staff` | the first nun is seen | `attack` · on the press | one slow enemy |
| `stilled` | the stopped table | `ult` · `play.stilled` | yes |
| `inn_night` | after the talk | — · by time | yes |

The knell and the anchor have no lesson: the first is chapter 1's, the second is an objective.

### 8.6 The world's sounds (rows of `BEDS`, `src/v2/game/ambience.js`; SOUND_FEEL §20)

| area | the bed | what is heard once in a while | the turn |
|---|---|---|---|
| hill tonight | `wind_grave`, low | a rope end creaking on the stump (`rope`), `sob` before the nuns are seen, `branch`, `owl_hoot` | music goes out at the edge of the gorge and comes back with his ring |
| hill 1697 | `leaves`, `crickets` | `branch`, `sign` (a cart), `dog` far off | — |
| convent tonight | `wind_slats`, `deep` | `glass_tick`, `petals`, `settle`, `sob` | **`wind_slats` belongs to the open shutters: when both are shut it stops for good — the best proof of the deed.** The long-table hall: bed 0, no steps, one held note; with the ring the meal returns for 2 s |
| convent 1697 | `candles`, `psalm` (women's voices behind a door) | `broom`, `mug`, `door`, `laugh` | at the long table cups, spoons, a bench |
| inn | `fire` | `mug`, `spoon`, `settle` | the wind outside, very low; music at a third |

Steps by ground: clay tile, straw, boards, petals, glass splinters. Steps on linen are silent. Proof: `sound_bed_check`.

### 8.7 장면 고르기 (rows of `LIST`, `tools/v2/title_scenes.mjs`; pages by chapter in `src/v2/title/pages.js`)

The page holds nine cards on the Fold and nine are used: the screen gets a second page (1장 · 2장). A card opens only when its beat has been reached in one of the saves. Eight scenes, each a prepared save made by the bot:

| scene | save after | min |
|---|---|---|
| 「백 년 묵힌 쇠」 | `ev4_open` | 120 |
| 「끊긴 다리」 | `ev4_gorge` | 134 |
| 「수녀원의 문」 | `ev4_hang` | 140 |
| 「거울 복도」 | `ev4_cloister_clear` | 157 |
| 「뒤에 올 수녀에게」 | `ev4_maid_past_clear` | 179 |
| 「멈춘 식탁」 | `ev4_candles_lit` | 188 |
| 「시들지 않는 장미」 | `ev4_door_rest` | 193 |
| 「닻종과 여관의 밤」 | `ev4_bride_sent` | 205 |

---
## 9. The ids

Start: the plan's default ids; the changes of 2026-11-30 stand (section `ward`, bell `hill_bell`, hook `hill.hang`, group `bride`, sequences `ev4_*`). **Changed on 2026-12-23:** groups `side_gate` new, `gorge_bats` folded into `hill_bend`; twelve sequences new (`ev4_bell_waits`, `ev4_ring_line`, `ev4_grille_look`, `ev4_ward_names`, `ev4_case_empty`, `ev4_candles_1`, `ev4_bride_tie`, three `ev4_bride_count_*`, `ev4_inn_door`, `ev4_anchor_late`); flag `anchor_rung`; model `nun_young`; hot spot `ward_names`; trigger `ring_near`; objectives `try_candle`, `sit_table`; lessons `sera_light`, `sera_staff` instead of `play_sera`, and `knell2`, `anchor` gone; new tables `goals`, `parts`, `films`, `beds`, `balance`, `standIns`, `screens.scenes`, `system`. The id `night_grille` stays although the thing is an oak door now. **Two names stand twice on purpose:** the bell mark `anchor_bell` and the bell; the part `hedge_court` and the lightable.

```json ids
{
  "piece": 2,
  "end": "r2",
  "guard": "done:ev_ending_home",
  "dialogPrefix": "p2.",
  "areas": {
    "rosehill_now": {"name": "수녀원 언덕", "sub": "끊긴 다리와 장미 담장", "era": "now", "twin": "rosehill_past", "room": "field", "music": "hill_now"},
    "rosehill_past": {"name": "수녀원 언덕", "sub": "길 떠날 채비를 하는 밤", "era": "past", "twin": "rosehill_now", "room": "field", "music": "hill_past"},
    "convent_now": {"name": "장미 수녀원", "sub": "가시 장미가 덮은 집", "era": "now", "twin": "convent_past", "room": "hall", "music": "convent_now"},
    "convent_past": {"name": "장미 수녀원", "sub": "촛불 켠 수녀원", "era": "past", "twin": "convent_now", "room": "hall", "music": "convent_past"},
    "inn_now": {"name": "흑묘 여관", "sub": "늦은 저녁의 식탁", "era": "now", "twin": null, "room": "hall", "music": "table_warm"}
  },
  "areaFlags": {
    "rosehill_now": ["bridge_bell", "sera_convent"],
    "rosehill_past": ["bridge_bell", "gate_held", "anchor_rung"],
    "convent_now": ["thorn_court", "shutter_n", "shutter_s", "lantern_left", "lantern_found", "candles_lit", "stilled_freed", "prop_stone", "prop_wood", "elsebeth_knelt", "elsebeth_sent", "anchor_now", "sera_convent"],
    "convent_past": ["shutter_n", "shutter_s", "lantern_left", "prop_stone", "prop_wood", "anchor_past", "anchor_rung"],
    "graveyard_now": ["p2_open"],
    "graveyard_past": ["p2_open"],
    "eshville_past": ["p2_open"],
    "eshville_now": ["sera_joined"]
  },
  "sections": {
    "rosehill": {"lane": "묘지 뒷길", "gorge": "골짜기 다리", "wall": "장미 담장"},
    "convent": {"court": "앞뜰", "cloister": "회랑", "mirrors": "거울 복도", "ward": "병자의 방", "chapel": "예배당", "stilled": "긴 식탁의 방", "rest": "거울 방 앞", "boss": "거울 방"},
    "inn": {"table": "식탁"}
  },
  "spawns": {
    "rosehill_now": ["default", "from_graveyard", "bell", "far", "from_convent"],
    "rosehill_past": ["default", "from_graveyard", "bell", "far", "from_convent"],
    "convent_now": ["default", "gate", "cloister", "mirrors", "chapel", "rest", "boss", "anchor"],
    "convent_past": ["default", "gate", "cloister", "mirrors", "chapel", "rest", "boss", "anchor"],
    "inn_now": ["default", "door"]
  },
  "addToExisting": {
    "graveyard_now": {"spawns": ["from_rosehill"], "exits": ["to_rosehill"], "enemyGroups": ["side_gate"]},
    "graveyard_past": {"spawns": ["from_rosehill"], "exits": ["to_rosehill"]},
    "eshville_now": {"exits": ["to_inn"]},
    "eshville_past": {"enemyGroups": ["st_deep"]}
  },
  "exits": [
    {"area": "graveyard_now", "id": "to_rosehill", "to": "rosehill_now", "spawn": "from_graveyard", "label": "수녀원 언덕", "locked": null, "if": "p2_open"},
    {"area": "graveyard_past", "id": "to_rosehill", "to": "rosehill_past", "spawn": "from_graveyard", "label": "수녀원 언덕", "locked": null, "if": "p2_open"},
    {"area": "rosehill_now", "id": "to_graveyard", "to": "graveyard_now", "spawn": "from_rosehill", "label": "안개의 묘지", "locked": null},
    {"area": "rosehill_past", "id": "to_graveyard", "to": "graveyard_past", "spawn": "from_rosehill", "label": "안개의 묘지", "locked": null},
    {"area": "rosehill_now", "id": "to_convent", "to": "convent_now", "spawn": "gate", "label": "장미 수녀원", "locked": "story:rosewall"},
    {"area": "rosehill_past", "id": "to_convent", "to": "convent_past", "spawn": "gate", "label": "장미 수녀원", "locked": "story:conventgate"},
    {"area": "convent_now", "id": "to_rosehill", "to": "rosehill_now", "spawn": "from_convent", "label": "수녀원 언덕", "locked": null},
    {"area": "convent_past", "id": "to_rosehill", "to": "rosehill_past", "spawn": "from_convent", "label": "수녀원 언덕", "locked": null},
    {"area": "eshville_now", "id": "to_inn", "to": "inn_now", "spawn": "door", "label": "흑묘 여관", "locked": null, "if": "sera_joined"},
    {"area": "inn_now", "id": "to_eshville", "to": "eshville_now", "spawn": "inn", "label": "에슈빌", "locked": null}
  ],
  "sharedEvents": ["bell.ring", "rest", "ring.hook"],
  "hotspots": [
    {"area": "rosehill_now", "id": "hill_bell", "kind": "bell", "event": "bell.ring", "label": "종 치기"},
    {"area": "rosehill_now", "id": "bridge_sign", "kind": "sign", "event": "sign.bridge", "label": "끊긴 다리"},
    {"area": "rosehill_now", "id": "bridge_bell", "kind": "bell", "event": "bell.ring", "label": "종 치기", "state": "bridge_bell"},
    {"area": "rosehill_now", "id": "gorge_ring", "kind": "ring", "event": "ring.hook", "label": "채찍 걸기"},
    {"area": "rosehill_now", "id": "hill_rest", "kind": "rest", "event": "rest", "label": "촛불"},
    {"area": "rosehill_past", "id": "hill_bell", "kind": "bell", "event": "bell.ring", "label": "종 치기"},
    {"area": "rosehill_past", "id": "bridge_bell", "kind": "bell", "event": "hill.hang", "label": "길종 걸기", "note": "with flag bridge_bell: event bell.ring, label 종 치기"},
    {"area": "rosehill_past", "id": "gorge_ring", "kind": "ring", "event": "ring.hook", "label": "채찍 걸기"},
    {"area": "rosehill_past", "id": "hill_rest", "kind": "rest", "event": "rest", "label": "촛불"},
    {"area": "convent_now", "id": "court_rest", "kind": "rest", "event": "rest", "label": "촛불"},
    {"area": "convent_now", "id": "bell_cloister", "kind": "bell", "event": "bell.ring", "label": "종 치기"},
    {"area": "convent_now", "id": "bell_mirrors", "kind": "bell", "event": "bell.ring", "label": "종 치기"},
    {"area": "convent_now", "id": "bell_chapel", "kind": "bell", "event": "bell.ring", "label": "종 치기"},
    {"area": "convent_now", "id": "chapel_rest", "kind": "rest", "event": "rest", "label": "촛불"},
    {"area": "convent_now", "id": "reliquary", "kind": "chest", "event": "chapel.case", "label": "유리함"},
    {"area": "convent_now", "id": "mirror_door", "kind": "door", "event": "door.mirror", "label": "거울 방"},
    {"area": "convent_now", "id": "door_rest", "kind": "rest", "event": "rest", "label": "촛불"},
    {"area": "convent_now", "id": "anchor_bell", "kind": "bell", "event": "anchor.ring", "label": "닻종"},
    {"area": "convent_past", "id": "court_rest", "kind": "rest", "event": "rest", "label": "촛불"},
    {"area": "convent_past", "id": "bell_cloister", "kind": "bell", "event": "bell.ring", "label": "종 치기"},
    {"area": "convent_past", "id": "bell_mirrors", "kind": "bell", "event": "bell.ring", "label": "종 치기"},
    {"area": "convent_past", "id": "bell_chapel", "kind": "bell", "event": "bell.ring", "label": "종 치기"},
    {"area": "convent_past", "id": "night_grille", "kind": "door", "event": "door.grille", "label": "복도 문"},
    {"area": "convent_past", "id": "shutter_n", "kind": "lever", "event": "chapel.shutter", "label": "덧문 닫기"},
    {"area": "convent_past", "id": "shutter_s", "kind": "lever", "event": "chapel.shutter", "label": "덧문 닫기"},
    {"area": "convent_past", "id": "chapel_rest", "kind": "rest", "event": "rest", "label": "촛불"},
    {"area": "convent_past", "id": "reliquary", "kind": "chest", "event": "chapel.case", "label": "유리함"},
    {"area": "convent_past", "id": "mirror_prop", "kind": "lever", "event": "mirror.prop", "label": "덧문 받치기"},
    {"area": "convent_past", "id": "anchor_bell", "kind": "bell", "event": "anchor.ring", "label": "닻종"},
    {"area": "inn_now", "id": "inn_table", "kind": "sign", "event": "inn.table", "label": "식탁"},
    {"area": "convent_now", "id": "ward_names", "kind": "sign", "event": "sign.ward", "label": "문틀의 이름"}
  ],
  "triggers": [
    {"area": "rosehill_now", "id": "hill_enter", "event": "hill.enter", "once": false},
    {"area": "rosehill_now", "id": "gorge_edge", "event": "gorge.edge", "once": false},
    {"area": "rosehill_now", "id": "ring_near", "event": "gorge.ring", "once": false},
    {"area": "rosehill_past", "id": "bridge_mid", "event": "bridge.mid", "once": false},
    {"area": "rosehill_past", "id": "gate_press", "event": "gate.press", "once": false},
    {"area": "convent_now", "id": "hedge_near", "event": "hedge.near", "once": false},
    {"area": "convent_now", "id": "court_enter", "event": "court.enter", "once": false},
    {"area": "convent_now", "id": "cloister_enter", "event": "cloister.enter", "once": false},
    {"area": "convent_now", "id": "corridor_gap", "event": "corridor.gap", "once": false},
    {"area": "convent_now", "id": "corridor_east", "event": "corridor.east", "once": false},
    {"area": "convent_now", "id": "chapel_enter", "event": "chapel.enter", "once": false},
    {"area": "convent_now", "id": "stilled_enter", "event": "stilled.enter", "once": false},
    {"area": "convent_now", "id": "door_guard", "event": "door.guard", "once": false},
    {"area": "convent_now", "id": "bride_enter", "event": "bride.enter", "once": false},
    {"area": "convent_past", "id": "ward_burst", "event": "ward.burst", "once": false},
    {"area": "convent_past", "id": "grille_near", "event": "grille.near", "once": false},
    {"area": "convent_past", "id": "table_past", "event": "table.past", "once": false}
  ],
  "enemyGroups": [
    {"area": "eshville_past", "id": "st_deep", "kinds": {"plague_corpse": 4}, "arrive": "2 on the street; 2 out of the alley behind him when the first falls", "aim": 14, "state": "p2_open"},
    {"area": "graveyard_now", "id": "side_gate", "kinds": {"skeleton_soldier": 3}, "arrive": "3 in the gateway: the first thing the new whip strikes", "aim": 8, "state": "p2_open"},
    {"area": "rosehill_now", "id": "hill_ghosts", "kinds": {"ghost_nun": 4}, "arrive": "2; then 2 behind him, heard sobbing before they are seen", "aim": 14},
    {"area": "rosehill_now", "id": "hill_bend", "kinds": {"skeleton_soldier": 3, "skeleton_mage": 1, "bat": 4}, "arrive": "3 on the road, the mage on the bank above; the bats out of the gorge when the mage falls", "aim": 15},
    {"area": "rosehill_now", "id": "wall_bones", "kinds": {"skeleton_soldier": 5}, "arrive": "5, rising exactly where those of the gate fell", "aim": 14, "state": "bridge_bell"},
    {"area": "rosehill_past", "id": "hill_corpses", "kinds": {"plague_corpse": 5}, "arrive": "3 in a row on the narrow bridge; then 2 over the parapet behind him", "aim": 15},
    {"area": "rosehill_past", "id": "gate_corpses", "kinds": {"plague_corpse": 9}, "arrive": "3 from the road, 3 out of the left hedge, 2 out of the right, 1 more from the road; at most 5 on their feet at once; a hand bell from the wall dazes the front row 2 s, once a wave", "aim": 28, "yard": true},
    {"area": "convent_now", "id": "court_well", "kinds": {"bat": 5, "mirror_maid": 1}, "arrive": "the bats burst out; then one maid climbs out of the well's black water (first sight 1.2 s)", "aim": 16},
    {"area": "convent_now", "id": "cloister", "kinds": {"ghost_nun": 4, "skeleton_soldier": 5, "skeleton_mage": 1}, "arrive": "3 nuns and 2 soldiers; then 2 soldiers and the mage through the arches; then a nun and a soldier", "aim": 28, "yard": true},
    {"area": "convent_now", "id": "corridor_maids", "kinds": {"mirror_maid": 3}, "arrive": "after the lesson: 1 out of m4; then 2", "aim": 22},
    {"area": "convent_now", "id": "ward_ghost", "kinds": {"ghost_nun": 1}, "arrive": "1, optional room", "aim": 5},
    {"area": "convent_now", "id": "chapel_weep_1", "kinds": {"ghost_nun": 5}, "arrive": "3 when the first candle burns, 2 when they have fallen", "aim": 35},
    {"area": "convent_now", "id": "chapel_weep_2", "kinds": {"ghost_nun": 6}, "arrive": "3 three seconds after the fourth candle, 3 when they have fallen", "aim": 50},
    {"area": "convent_now", "id": "chapel_door", "kinds": {"skeleton_soldier": 4}, "arrive": "4 in the doorway: after Sera's staff the whip must feel like a storm", "aim": 14},
    {"area": "convent_now", "id": "door_guard", "kinds": {"gravekeeper_armor": 1}, "arrive": "1", "aim": 29},
    {"area": "convent_now", "id": "bride", "kinds": {"elsebeth": 1}, "arrive": "the boss (section 6)", "aim": 115},
    {"area": "convent_past", "id": "ward_dead", "kinds": {"plague_corpse": 4}, "arrive": "one by one through one door: he holds the doorway", "aim": 16},
    {"area": "convent_past", "id": "chapel_bats_n", "kinds": {"bat": 4}, "arrive": "through the north window until it is shut", "aim": 7},
    {"area": "convent_past", "id": "chapel_bats_s", "kinds": {"bat": 4}, "arrive": "through the south window until it is shut", "aim": 7},
    {"area": "convent_past", "id": "mirror_maid_past", "kinds": {"mirror_maid": 1}, "arrive": "1 out of the glass he has just opened", "aim": 10}
  ],
  "kinds": {
    "ghost_nun": {"name": "유령 수녀", "model": "nun", "standIn": "villager_f", "ai": "ghost", "hp": 84},
    "mirror_maid": {"name": "거울 시녀", "model": "mirror_maid", "standIn": "villager_f", "ai": "mirror_maid", "hp": 220},
    "elsebeth": {"name": "엘제베트", "model": "elsebeth", "model2": "elsebeth_old", "standIn": "banshee_queen", "ai": "elsebeth", "boss": true, "hp": 4900}
  },
  "models": ["agnes", "nun", "nun_young", "mirror_maid", "elsebeth", "elsebeth_old", "camilla"],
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
    {"id": "hill_bell", "area": "rosehill", "nights": "both", "event": "bell.ring", "travel": true, "name": "다리 앞 길종"},
    {"id": "bridge_bell", "area": "rosehill", "nights": "1697: hung by the player; tonight: with flag bridge_bell", "event": "hill.hang, then bell.ring", "travel": true, "name": "다리 건너 길종"},
    {"id": "bell_cloister", "area": "convent", "nights": "both", "event": "bell.ring", "travel": false},
    {"id": "bell_mirrors", "area": "convent", "nights": "both", "event": "bell.ring", "travel": false},
    {"id": "bell_chapel", "area": "convent", "nights": "both", "event": "bell.ring", "travel": false},
    {"id": "anchor_bell", "area": "convent", "nights": "both", "event": "anchor.ring", "travel": false}
  ],
  "bellMarks": [
    {"id": "smithy_order", "area": "eshville_past", "verb": "맡긴다", "flag": "whip_left"},
    {"id": "bridge_bell", "area": "rosehill_past", "verb": "건다", "flag": "bridge_bell"},
    {"id": "shutter_n", "area": "convent_past", "verb": "닫는다", "flag": "shutter_n"},
    {"id": "shutter_s", "area": "convent_past", "verb": "닫는다", "flag": "shutter_s"},
    {"id": "reliquary", "area": "convent_past", "verb": "맡긴다", "flag": "lantern_left"},
    {"id": "mirror_prop", "area": "convent_past", "verb": "받친다", "flag": "prop_stone"},
    {"id": "anchor_bell", "area": "convent_past", "verb": "울린다", "flag": "anchor_past"}
  ],
  "lightables": [
    {"area": "convent_now", "id": "hedge_court", "kind": "thorn", "group": "court"},
    {"area": "convent_now", "id": "m3", "kind": "mirror", "group": "corridor"},
    {"area": "convent_now", "id": "m4", "kind": "mirror", "group": "corridor"},
    {"area": "convent_now", "id": "c1", "kind": "candle", "group": "chapel"},
    {"area": "convent_now", "id": "c2", "kind": "candle", "group": "chapel"},
    {"area": "convent_now", "id": "c3", "kind": "candle", "group": "chapel"},
    {"area": "convent_now", "id": "c4", "kind": "candle", "group": "chapel"},
    {"area": "convent_now", "id": "c5", "kind": "candle", "group": "chapel"},
    {"area": "convent_now", "id": "c6", "kind": "candle", "group": "chapel"},
    {"area": "convent_now", "id": "c7", "kind": "candle", "group": "chapel"},
    {"area": "convent_now", "id": "b1", "kind": "mirror", "group": "bride"},
    {"area": "convent_now", "id": "b2", "kind": "mirror", "group": "bride"},
    {"area": "convent_now", "id": "b3", "kind": "mirror", "group": "bride"},
    {"area": "convent_now", "id": "b4", "kind": "mirror", "group": "bride"}
  ],
  "mirrors": [
    {"id": "m1", "section": "mirrors", "shows": "twin"},
    {"id": "m2", "section": "mirrors", "shows": "twin"},
    {"id": "m3", "section": "mirrors", "shows": "twin"},
    {"id": "m4", "section": "mirrors", "shows": "twin"},
    {"id": "b1", "section": "boss", "shows": "face"},
    {"id": "b2", "section": "boss", "shows": "face"},
    {"id": "b3", "section": "boss", "shows": "face"},
    {"id": "b4", "section": "boss", "shows": "face"}
  ],
  "stands": ["stand_court", "stand_cloister", "stand_mirrors", "stand_chapel_w", "stand_chapel_e"],
  "wind": [
    {"id": "draught_n", "when": "!shutter_n", "hard": true},
    {"id": "draught_s", "when": "!shutter_s", "hard": true},
    {"id": "draught_rose", "when": null, "hard": false, "from": 4, "candles": ["c5", "c6", "c7"]}
  ],
  "stilled": {
    "group": "hall",
    "ids": ["s1", "s2", "s3", "s4", "s5", "s6", "s7"],
    "poses": {"s1": "cup", "s2": "sit", "s3": "sit", "s4": "turn", "s5": "sit", "s6": "bundle", "s7": "stand"}
  },
  "flags": {
    "p2_open": {"means": "조각 2가 열렸다 (묘지 옆문이 열려 있고, 그 밤의 큰길이 깊어졌다)", "world": true, "quiet": false, "set": ["ev4_open"], "read": ["area:graveyard_now/rose_gate", "area:graveyard_past/rose_gate", "area:eshville_past/st_deep", "area:graveyard_now/side_gate", "ev4_deep_street", "ev4_side_gate", "ev4_talk_elise", "ev4_talk_hadwin", "ev4_talk_alberto", "ev4_talk_edmund", "ev4_order", "ev4_bell_waits"]},
    "whip_left": {"means": "그 밤의 대장간에 채찍 자루의 쇠를 맡겼다", "world": false, "quiet": false, "set": ["ev4_order"], "read": ["ev4_temper_home", "ev4_deep_street", "ev4_talk_hadwin", "chronicle:smith_chest"]},
    "whip_tempered": {"means": "첫 백 년 벼림을 받았다 (채찍 피해 1.15배)", "world": false, "quiet": false, "set": ["ev4_temper_home"], "read": ["rules:GROWTH.temper", "chronicle:smith_chest"]},
    "bridge_bell": {"means": "다리 건너 종 기둥에 길종을 걸었다", "world": true, "quiet": false, "set": ["ev4_hang"], "read": ["area:rosehill_now/bridge_bell", "area:rosehill_past/bridge_bell", "rules:GROWTH.roadBells", "ev4_gorge", "ev4_ring_line", "ev4_hill_past", "ev4_gate_press", "chronicle:bridge_bell"]},
    "gate_held": {"means": "그 밤의 수녀원 문을 지켰다 (문이 열려 있다)", "world": true, "quiet": true, "set": ["ev4_gate_held"], "read": ["area:rosehill_past/to_convent", "area:rosehill_past/agnes"]},
    "met_agnes": {"means": "아그네스 수녀를 만났다", "world": false, "quiet": false, "set": ["ev4_gate_held"], "read": ["ev4_court_past", "talk:p2.agnes.court"]},
    "sera_convent": {"means": "세라가 장미 담장에 와 있다 (등불대마다 선다)", "world": true, "quiet": true, "set": ["ev4_sera_wall"], "read": ["area:rosehill_now/to_convent", "area:convent_now/sera", "ev4_wall_now"]},
    "thorn_court": {"means": "앞뜰의 핏빛 가시가 걷혔다", "world": true, "quiet": true, "set": ["ev4_hedge_open"], "read": ["area:convent_now/hedge_court", "ev4_hedge"]},
    "shutter_n": {"means": "그 밤에 예배당 북쪽 덧문을 닫았다", "world": true, "quiet": true, "set": ["ev4_shutter_n"], "read": ["area:convent_past/shutter_n", "area:convent_now/draught_n", "ev4_shutter_s", "ev4_chapel_changed", "chronicle:seven_candles"]},
    "shutter_s": {"means": "그 밤에 예배당 남쪽 덧문을 닫았다", "world": true, "quiet": true, "set": ["ev4_shutter_s"], "read": ["area:convent_past/shutter_s", "area:convent_now/draught_s", "ev4_shutter_n", "ev4_chapel_changed", "chronicle:seven_candles"]},
    "lantern_left": {"means": "아그네스의 등불을 유리함에 넣었다", "world": true, "quiet": true, "set": ["ev4_case_past"], "read": ["area:convent_past/reliquary", "area:convent_now/reliquary", "ev4_chapel_changed", "ev4_case_now", "chronicle:for_the_next"]},
    "prop_stone": {"means": "거울 방 덧문을 받침돌로 받쳤다", "world": true, "quiet": true, "set": ["ev4_prop", "ev4_prop_again"], "read": ["area:convent_past/mirror_prop", "area:convent_now/window_bars", "area:convent_now/mirror_door", "ev4_bride_intro", "ev4_door_wood", "chronicle:mirror_shutters"]},
    "prop_wood": {"means": "거울 방 덧문을 받침목으로 받쳤다 (백 년 뒤 삭는다)", "world": true, "quiet": true, "set": ["ev4_prop"], "read": ["area:convent_past/mirror_prop", "area:convent_now/mirror_door", "ev4_door_wood", "ev4_prop_again"]},
    "lantern_found": {"means": "세라가 유리함에서 아그네스의 등불을 받았다", "world": true, "quiet": true, "set": ["ev4_case_now"], "read": ["area:convent_now/reliquary", "ev4_chapel_changed", "chronicle:for_the_next"]},
    "candles_lit": {"means": "기도초 일곱 자루가 모두 켜졌다 (안쪽 문의 가시가 물러났다)", "world": true, "quiet": true, "set": ["ev4_candles_lit"], "read": ["area:convent_now/chapel_door", "chronicle:seven_candles"]},
    "sera_walked": {"means": "세라의 대목(예배당)을 마쳤다", "world": false, "quiet": false, "set": ["ev4_candles_lit"], "read": ["ui:title scene list (장면 고르기) and tools: which half of the chapel is done"]},
    "stilled_freed": {"means": "긴 식탁의 방에 멈춰 있던 그 밤이 다시 흘렀다", "world": true, "quiet": true, "set": ["ev4_stilled_free"], "read": ["area:convent_now/stilled", "ev4_stilled_enter", "chronicle:first_stilled"]},
    "mirrors_lit": {"means": "거울 방의 거울 넷에 등불이 닿았다", "world": false, "quiet": false, "set": ["ev4_bride_face"], "read": ["ev4_retry_bride", "rules:the four mirrors stay lit"]},
    "elsebeth_knelt": {"means": "엘제베트가 무릎을 꿇었다", "world": true, "quiet": true, "set": ["ev4_bride_kneel"], "read": ["area:convent_now/camilla", "rules:a loaded game in the mirror room begins after her last act"]},
    "elsebeth_sent": {"means": "엘제베트를 조종으로 보냈다", "world": true, "quiet": true, "set": ["ev4_bride_sent"], "read": ["area:convent_now/thorns", "ev4_bride_intro", "ev4_retry_bride", "ev4_anchor_cross", "ev4_anchor_past", "chronicle:unfading_rose"]},
    "anchor_past": {"means": "그 밤에 아그네스 수녀가 닻종을 한 번 쳤다", "world": true, "quiet": true, "set": ["ev4_anchor_past"], "read": ["area:convent_past/anchor_bell", "ev4_anchor_cross", "ev4_anchor_back", "ev4_anchor_late", "chronicle:mirror_anchor"]},
    "anchor_now": {"means": "오늘 밤 세라가 닻종으로 답했다 (이 집은 다시 멈추지 않는다)", "world": true, "quiet": true, "set": ["ev4_anchor_home"], "read": ["area:convent_now/anchor_bell", "ev4_anchor_back", "chronicle:mirror_anchor"]},
    "sera_joined": {"means": "세라가 합류했다 (등불 2단계)", "world": true, "quiet": false, "set": ["ev4_anchor_home"], "read": ["ev4_home", "ev4_inn_door", "ev4_inn_night_1", "ev4_talk_elise", "ev4_talk_alberto", "rules:callLevel", "ui:callerBust", "area:eshville_now/to_inn"]},
    "inn_night_1": {"means": "첫 여관의 밤을 보았다 (등불 3단계)", "world": false, "quiet": false, "set": ["ev4_inn_night_1"], "read": ["ev4_home", "ev4_inn_again", "rules:callLevel", "ui:innList"]},
    "anchor_rung": {"means": "그 밤의 닻종 앞에서 돌아오는 종을 울렸다 (오늘 밤 세라가 답할 차례)", "world": true, "quiet": false, "set": ["ev4_anchor_back", "ev4_anchor_late"], "read": ["ev4_anchor_home"]}
  },
  "reusedFlags": ["pending_change", "never"],
  "items": {
    "agnes_lantern": {"name": "아그네스의 등불", "kind": "keepsake", "icon": "lantern", "desc": "「뒤에 올 수녀에게」. 백 년 동안 유리함에서 켜져 있었다."},
    "prayer_first": {"name": "기도문 앞 절", "kind": "letter", "icon": "letter", "desc": "「주여, 저희가 돌아오지 못하거든.」 뒷줄은 아직 적히지 않았다."}
  },
  "reusedItems": ["road_bell"],
  "choices": {"prop_stone": {"name": "받침돌", "icon": "stone_block", "line": "무겁고 차갑다"}, "prop_wood": {"name": "받침목", "icon": "wood_block", "line": "가볍고 단단하다"}},
  "chronicle": {
    "bridge_bell": {"order": 9, "kind": "blank", "title": "골짜기 다리의 길종", "text": "수녀원 가는 다리는 끊겼고, 건너편 종 기둥은 비어 있다.", "past": "그 밤 — 다리 건너 빈 종 기둥에 길종을 걸었다.", "now": "오늘 밤 — 녹슨 길종이 백 년째 걸려 있다. 끊긴 다리 너머에서 건널 수 있다.", "pastTitle": "빈 종 기둥에 건 종", "nowTitle": "백 년째 걸린 종", "did": ["bridge_bell"], "place": {"area": "rosehill_past", "at": "그 밤 다리 건너 종 기둥", "if": ["done:ev4_gorge"]}},
    "seven_sisters": {"order": 10, "kind": "line", "title": "일곱 수녀", "text": "1697년 붉은 달 밤, 장미 수녀원의 아그네스 수녀와 자매 여섯이 길 떠날 채비를 했다. 달이 지기 전에 성에 올랐다.", "era": "past"},
    "for_the_next": {"order": 11, "kind": "blank", "title": "뒤에 올 수녀에게", "text": "수녀원 예배당의 유리함은 백 년째 비어 있다.", "past": "그 밤 — 아그네스 수녀의 등불을 유리함에 넣었다.", "now": "오늘 밤 — 등불은 유리 속에서 백 년 동안 켜져 있었다. 세라가 받았다.", "pastTitle": "유리함에 넣은 등불", "nowTitle": "꺼지지 않은 불", "did": ["lantern_left"], "place": {"area": "convent_past", "at": "그 밤 예배당의 유리함", "if": ["done:ev4_chapel_wind"]}},
    "seven_candles": {"order": 12, "kind": "blank", "title": "기도초 일곱 자루", "text": "예배당의 초는 백 년째 켜지지 않는다. 열린 덧문으로 바람이 지나간다.", "past": "그 밤 — 예배당의 쇠 덧문 둘을 닫았다.", "now": "오늘 밤 — 덧문이 녹슨 채 닫혀 있다. 일곱 자루가 모두 켜졌다.", "pastTitle": "닫은 덧문 둘", "nowTitle": "켜진 초 일곱", "did": ["shutter_n", "shutter_s"], "place": {"area": "convent_past", "at": "그 밤 예배당의 두 창", "if": ["done:ev4_chapel_wind"]}},
    "mirror_shutters": {"order": 13, "kind": "blank", "title": "거울 방의 덧문", "text": "거울 방의 덧문은 닫힌 채 녹슬었다.", "past": "그 밤 — 거울 방 덧문을 받침돌로 받쳤다.", "now": "오늘 밤 — 덧문이 백 년째 열려 있다. 등불이 거울에 닿았다.", "pastTitle": "덧문을 받친 돌", "nowTitle": "열려 있는 거울 방", "did": ["prop_stone"], "place": {"area": "convent_past", "at": "그 밤 거울 방의 덧문", "if": ["done:ev4_chapel_wind"]}},
    "unfading_rose": {"order": 14, "kind": "line", "title": "시들지 않는 장미", "text": "백작의 첫 신부 엘제베트는 거울의 닻을 지키며 스무 살의 얼굴로 지냈다. 1797년, 등불이 거울에 닿자 제 나이가 돌아왔다. 조종이 울리고, 장미가 졌다.", "era": "now"},
    "mirror_anchor": {"order": 15, "kind": "blank", "title": "거울의 닻", "text": "수녀원의 닻종은 백 년째 울리지 않는다.", "past": "그 밤 — 아그네스 수녀가 닻종을 한 번 쳤다.", "now": "오늘 밤 — 세라가 답했다. 수녀원의 멈춘 밤이 풀렸다.", "pastTitle": "아그네스가 울린 종", "nowTitle": "세라가 답한 종", "did": ["anchor_past"], "place": {"area": "convent_past", "at": "그 밤 거울 방의 닻종", "if": ["elsebeth_sent"]}},
    "smith_chest": {"order": 16, "kind": "blank", "title": "대장간의 궤짝", "text": "채찍 비질리아의 손잡이가 닳았다. 좋은 쇠는 묵혀야 하는데, 대장간에는 묵힐 세월이 없다.", "past": "그 밤 — 하드윈 1세에게 채찍 손잡이에 감을 쇠를 맡겼다.", "now": "오늘 밤 — 백 년 묵힌 쇠로 채찍을 벼렸다.", "pastTitle": "대장간에 맡긴 쇠", "nowTitle": "궤짝째 온 쇠", "did": ["whip_left"], "place": {"area": "eshville_past", "at": "그 밤의 대장간", "if": ["p2_open"]}},
    "first_stilled": {"order": 17, "kind": "line", "title": "멈춘 자리", "text": "장미 수녀원의 긴 식탁에 그 밤의 저녁이 붉게 멈춰 있었다. 종소리에 다시 흘렀다. 누가 붙들어 두었는지는 적혀 있지 않다.", "era": "now"},
    "broken_prayer": {"order": 25, "kind": "blank", "title": "끊긴 기도", "text": "아그네스 수녀의 기도는 앞 절만 전한다. 뒷줄은 적혀 있지 않다.", "open": "never", "pastTitle": "적힌 앞 절", "nowTitle": "아직 없는 뒷줄", "did": ["lantern_left"], "place": null}
  },
  "objectives": {
    "to_forge_past": "그 밤 대장간에 들른다",
    "to_convent": "장미 수녀원으로 간다",
    "to_side_gate": "묘지 옆문으로 수녀원에 간다",
    "cross_bridge": "그 밤의 다리를 건넌다",
    "hang_bridge_bell": "다리 건너에 길종을 건다",
    "hold_gate": "수녀원 문을 지킨다",
    "meet_agnes": "아그네스 수녀를 만난다",
    "back_tonight": "다리 건너 종에서 오늘 밤으로",
    "part_thorns": "등불로 가시를 걷는다",
    "through_cloister": "회랑을 지나 안으로 간다",
    "read_mirrors": "회랑의 종에서 그 밤으로 건넌다",
    "corridor_bell": "복도 건너 종에서 오늘 밤으로",
    "light_glass": "등불로 거울을 비춘다",
    "to_chapel": "예배당으로 간다",
    "try_candle": "초 하나를 켜 본다",
    "close_shutters": "그 밤 예배당 덧문을 닫는다",
    "leave_lantern": "등불을 유리함에 넣는다",
    "past_table": "긴 식탁의 방을 지나 거울 방으로",
    "prop_shutters": "거울 방 덧문을 받친다",
    "to_chapel_bell": "예배당 종에서 오늘 밤으로",
    "open_case": "유리함을 연다",
    "sera_candles": "세라 — 일곱 촛불을 켠다",
    "kael_candles": "등불대에서 초를 켠다",
    "to_door": "거울 방 문 앞으로 간다",
    "wake_stilled": "멈춘 식탁 앞에서 종을 친다",
    "prop_again": "그 밤의 덧문을 돌로 다시 받친다",
    "face_bride": "엘제베트와 맞선다",
    "light_mirrors": "등불로 거울 넷을 비춘다",
    "sera_last": "세라 — 신부를 두 번 비춘다",
    "send_bride": "조종으로 보낸다",
    "to_anchor_past": "그 밤의 닻종으로 간다",
    "ring_anchor_now": "오늘 밤의 닻종을 울린다",
    "to_inn": "흑묘 여관에 들른다",
    "sit_table": "식탁에 앉는다",
    "r2_end": "이야기는 다음 편에서 이어진다"
  },
  "reusedObjectives": ["ring_big_bell"],
  "prompts": {
    "temper": {"action": null, "until": null, "label": "벼림", "tip": "그 밤에 맡긴 쇠는 백 년을 묵어 오늘 밤 단단해집니다."},
    "thorn": {"action": "skill1", "until": "play.light:thorn", "label": "가시", "tip": "등불대에서 「등불」을 누르면 빛이 가시를 걷어 냅니다."},
    "mirror_read": {"action": null, "until": null, "label": "거울", "tip": "거울에는 다른 밤의 같은 자리가 비칩니다."},
    "mirror_light": {"action": "skill1", "until": "play.light:mirror", "label": "거울 비추기", "tip": "거울 가까이에서 「등불」을 누르면 거울을 비춥니다."},
    "candle_light": {"action": "skill1", "until": "play.light:candle", "label": "초 켜기", "tip": "초 가까이에서 「등불」을 누르면 초에 불이 붙습니다."},
    "sera_light": {"action": "skill1", "until": "play.light:candle", "label": "세라의 등불", "tip": "「등불」을 누르면 세라의 발밑에 불이 켜집니다."},
    "sera_staff": {"action": "attack", "until": null, "label": "세라의 지팡이", "tip": "「공격」을 누르면 촛불을 끄러 오는 유령을 칩니다."},
    "stilled": {"action": "ult", "until": "play.stilled", "label": "멈춘 자리", "tip": "멈춘 자리에서 「종」을 짧게 누르면 그 밤이 다시 흐릅니다."},
    "bride_glass": {"action": "skill1", "until": "play.light:mirror", "label": "거울", "tip": "거울 넷을 모두 비추어야 신부가 다칩니다."},
    "bride_tie": {"action": "attack", "until": null, "label": "엉킨 채찍", "tip": "채찍이 엉키면 「공격」을 길게 눌러 신부를 끌어당기세요."},
    "bride_bind": {"action": "skill1", "until": "play.bossUnbind", "label": "세라의 등불", "tip": "신부 곁에서 「등불」을 두 번 켜면 카엘이 풀려납니다."},
    "bride_knell": {"action": "ult", "until": null, "label": "조종", "tip": "무릎 꿇은 신부 앞에서 「종」을 길게 누르세요."},
    "inn_night": {"action": null, "until": null, "label": "여관의 밤", "tip": "여관의 밤에 이야기를 들으면 등불이 자랍니다."}
  },
  "toasts": {
    "order_left": "채찍 손잡이에 감을 쇠를 맡겼습니다.",
    "tempered": "채찍 비질리아가 단단해져 적을 더 세게 칩니다.",
    "reso_grown": "울림이 한 칸 늘어 모두 네 칸이 되었습니다.",
    "thorn_open": "핏빛 가시가 걷혔습니다.",
    "mirror_lit": "거울에 등불을 비췄습니다.",
    "wind": "바람이 세서 초가 버티지 못합니다.",
    "shutter_closed": "예배당 덧문을 닫았습니다.",
    "lantern_in": "아그네스의 등불을 넣었습니다.",
    "propped_stone": "받침돌로 덧문을 받쳤습니다.",
    "propped_wood": "받침목으로 덧문을 받쳤습니다.",
    "candles": "기도초 일곱 자루에 불이 붙었습니다.",
    "stilled_free": "멈춰 있던 그 밤이 다시 흐릅니다.",
    "stilled_hit": "멈춘 그 밤에는 공격이 닿지 않습니다.",
    "door_shut": "덧문이 닫혀 있어 빛이 거울에 닿지 않습니다.",
    "no_bell": "세라에게는 종 조각이 없습니다.",
    "anchor_mute": "닻종이 울리지 않습니다. 그 밤이 먼저입니다.",
    "joined": "세라가 함께합니다. 등불의 소리가 종 조각에 배었습니다.",
    "ring3": "종소리가 불탄 목장과 요새 터까지 닿습니다.",
    "gate_shut": "수녀원 언덕으로 가는 문은 아직 열리지 않습니다.",
    "bride_aged": "거울이 비어 세월이 돌아옵니다.",
    "count_1": "세라: 하나!",
    "count_2": "세라: 둘!",
    "count_3": "세라: 셋!",
    "room_bell": "집 안의 종으로는 두 밤만 오갈 수 있습니다.",
    "bell_waits": "큰 종 앞에서 엘리제가 기다립니다.",
    "lantern_grown": "세라의 등불이 더 넓게, 더 오래 비춥니다."
  },
  "banners": {
    "ch4": {"title": "4장 — 장미 수녀원", "sub": "뒤에 올 수녀에게"},
    "end2": {"title": "달이 두 칸 기울었다", "sub": "종소리가 한 겹 더 멀리 닿는다"},
    "bridge_changed": {"title": "오늘 밤이 달라졌다", "sub": "다리 건너에 길종이 걸려 있다"},
    "chapel_changed": {"title": "오늘 밤이 달라졌다", "sub": "덧문이 닫혔다. 불이 켜져 있다"},
    "stilled": {"title": "멈춘 자리", "sub": "그 밤 저녁이 아직 끝나지 않았다"},
    "anchor": {"title": "오늘 밤이 달라졌다", "sub": "가시가 모두 시들었다"},
    "play_sera": {"title": "세라 — 예배당", "sub": "일곱 촛불"},
    "play_kael": {"title": "카엘 — 예배당 문", "sub": "문을 지킨다"},
    "play_sera_boss": {"title": "세라 — 거울 방", "sub": "남기신 등불"}
  },
  "boss": {
    "elsebeth": {"name": "엘제베트", "sub": "백작의 첫 신부"},
    "elsebeth_old": {"name": "시든 신부", "sub": "빌린 세월"},
    "attacks": ["가시 채찍", "핏빛 장미", "피의 왈츠", "거울 걸음", "세월 흡수", "마지막 왈츠", "가시 굴레"]
  },
  "endings": {
    "r2": {"title": "블러드 녹턴", "sub": "종소리가 한 겹 더 멀리 닿는다", "home": "에슈빌", "far": ["불탄 목장", "요새 터"], "cont": "이야기는 다음 종소리로 이어진다", "rows": ["이 밤에 남아 계속한다", "처음 화면으로 나간다"]}
  },
  "screens": {
    "map": {
      "rings": [250, 370, 500],
      "places": [{"id": "rosehill", "name": "수녀원 언덕", "x": 196, "y": -66, "art": "hill"}, {"id": "convent", "name": "장미 수녀원", "x": 222, "y": -134, "art": "abbey", "replaces": "convent"}, {"id": "ranch", "name": "불탄 목장", "x": -330, "y": -190, "art": "ranch", "ring": 2, "far": true}, {"id": "fort", "name": "요새 터", "x": -150, "y": -420, "art": "fort", "ring": 2, "far": true}],
      "areas": {"rosehill": "rosehill", "convent": "convent", "inn": "eshville"},
      "roads": [["graveyard", "rosehill"], ["rosehill", "convent"], ["eshville", "ranch"], ["ranch", "fort"]],
      "mine": "내가 건 종"
    },
    "caller": "세라",
    "inn": {"page": "여관의 밤", "empty": "아직 들은 이야기가 없습니다.", "night1": "남긴 등불"},
    "letters": [
      {"id": "bridge", "title": "다리 앞 길종", "text": "다리 앞 길종은 두 밤에 다 걸려 있다."},
      {"id": "forge", "title": "백 년 묵힌 쇠", "text": "그 밤의 대장간은 쇠를 백 년도 묵힌다."},
      {"id": "shutters", "title": "예배당의 덧문", "text": "그 밤엔 예배당 덧문이 열려 있었다."}
    ],
    "scenes": [
      {"id": "p2_forge", "name": "백 년 묵힌 쇠", "after": "ev4_open", "min": 120},
      {"id": "p2_bridge", "name": "끊긴 다리", "after": "ev4_gorge", "min": 134},
      {"id": "p2_gate", "name": "수녀원의 문", "after": "ev4_hang", "min": 140},
      {"id": "p2_corridor", "name": "거울 복도", "after": "ev4_cloister_clear", "min": 157},
      {"id": "p2_candles", "name": "뒤에 올 수녀에게", "after": "ev4_maid_past_clear", "min": 179},
      {"id": "p2_supper", "name": "멈춘 식탁", "after": "ev4_candles_lit", "min": 188},
      {"id": "p2_bride", "name": "시들지 않는 장미", "after": "ev4_door_rest", "min": 193},
      {"id": "p2_inn", "name": "닻종과 여관의 밤", "after": "ev4_bride_sent", "min": 205}
    ]
  },
  "shots": {
    "forge_chest": "tonight's bell: Hadwin, the oiled chest between them, the new iron in the whip's grip",
    "bridge_gap": "the stumps of the bridge from the near edge, the gorge, the empty bell post beyond",
    "bell_post": "the hung road bell alone; the hundred years run over it",
    "agnes_gate": "Agnes in the open gate with her lantern, sisters on the wall behind her",
    "glass_case": "close on the glass case on the side altar as the lantern is set into it",
    "supper": "1697: the long table from the side, seven bowls and an eighth, the knot between two people",
    "mirror_bars": "the barred window beside the side altar: a dark room, iron leaves shut and rusted",
    "flame_waited": "tonight's black chapel, one warm point far off: the flame in the glass still burns",
    "rose_wakes": "the seventh candle burns: the rose window lights from inside and lies over the floor",
    "stilled_table": "the last picture of `supper`, the same frame, red and still; his own bowl steams",
    "bride_mirror": "Elsebeth from behind before the four mirrors, each holding her young face",
    "bride_ages": "four beams meet on her; her shadow grows old before she does",
    "bride_goes": "the vow is said: roses fall where she knelt, and the high window is empty",
    "seven_go": "Agnes and the six lamps go out through the west door; the house stands empty behind them",
    "inn_supper": "the long table by the fire: three sit down at last, the moon red in the window",
    "camilla_window": "the high window of the mirror room, a dark red figure against the red moon; then the empty window",
    "anchor_two": "the anchor bell in its frame, one person left of it, one right; the same picture in both nights",
    "anchor_answer": "the plain glass of the apse: the hill road that night, six lanterns and a seventh sister without one, who turns her head",
    "anchor_widen": "the camera rises over the convent's roofs while a gold ring runs out over the hill"
  },
  "reusedShots": ["years", "table", "beside"],
  "music": {"hill_now": "v1 track s02 (as the graveyard tonight)", "hill_past": "v1 track hub (as the village that night)", "convent_now": "v1 track s11", "convent_past": "v1 track story", "boss_bride": "v1 track boss2"},
  "reusedMusic": ["table_warm", "dawn_bell", "quiet"],
  "steps": ["caller", "callLevel", "playAs"],
  "playEvents": {
    "light": ["id", "kind", "group"],
    "lightCount": ["group", "n"],
    "lightClear": ["group", "again"],
    "blown": ["id"],
    "stilled": ["id"],
    "stilledHit": ["id"],
    "stilledClear": ["group", "again"],
    "bossClamp": ["id"],
    "bossBind": ["id"],
    "bossUnbind": ["id"],
    "noBell": [],
    "tie": ["id"]
  },
  "hostEvents": ["card.closed"],
  "growth": {"roadBells": ["bell_hung", "bridge_bell"], "resoPerBell": 0.5, "resoBase": 3, "resoCap": 5, "temper": ["whip_tempered"], "temperMul": [1, 1.15]},
  "callLevels": [
    {"level": 1, "radius": 190, "stay": 5, "rest": 6},
    {"level": 2, "radius": 220, "stay": 6, "rest": 5.5, "flag": "sera_joined"},
    {"level": 3, "radius": 250, "stay": 7, "rest": 5, "flag": "inn_night_1"}
  ],
  "balance": {
    "diff": ["story", "normal", "red"],
    "falls": {"beginner": [3, 8], "usual": [0, 3], "good": [0, 1]},
    "bossSeconds": [105, 125],
    "bossFalls": {"beginner": [1, 2], "usual": [0.5, 1], "good": [0, 0.2]},
    "markFloor": 0.45,
    "commonSeconds": [8, 16],
    "holdSeconds": [22, 30],
    "hold": ["gate_corpses", "cloister", "corridor_maids"]
  },
  "standIns": {"agnes": "marta", "nun": "villager_f", "nun_young": "villager_f", "mirror_maid": "villager_f", "elsebeth": "banshee_queen", "elsebeth_old": "banshee_queen", "camilla": "sera"},
  "parts": [
    {"id": "convent_gate", "areas": ["rosehill_past", "rosehill_now"], "flags": {"rosehill_past": "gate_held", "rosehill_now": "sera_convent"}, "from": "shut", "to": "open", "move": "swing", "secs": 1.6, "sound": "door", "solid": [true, false]},
    {"id": "hedge_court", "areas": ["convent_now"], "flags": {"convent_now": "thorn_court"}, "from": "grown", "to": "gone", "move": "shrink", "secs": 1.2, "sound": "thorn", "solid": [true, false]},
    {"id": "leaf_n", "areas": ["convent_past"], "flags": {"convent_past": "shutter_n"}, "from": "open", "to": "shut", "move": "swing", "secs": 0.7, "sound": "shutter", "solid": [false, false]},
    {"id": "leaf_s", "areas": ["convent_past"], "flags": {"convent_past": "shutter_s"}, "from": "open", "to": "shut", "move": "swing", "secs": 0.7, "sound": "shutter", "solid": [false, false]},
    {"id": "case_past", "areas": ["convent_past"], "flags": {"convent_past": "lantern_left"}, "from": "rose", "to": "lantern", "move": "none", "secs": 0, "sound": "glass_lid", "solid": [true, true]},
    {"id": "case_now", "areas": ["convent_now"], "flags": {"convent_now": "lantern_found"}, "from": "shut, the lantern in it when lantern_left", "to": "open and empty", "move": "swing", "secs": 0.6, "sound": "glass_lid", "solid": [true, true]},
    {"id": "chapel_door", "areas": ["convent_now"], "flags": {"convent_now": "candles_lit"}, "from": "shut in thorns", "to": "open", "move": "shrink", "secs": 1.2, "sound": "thorn", "solid": [true, false]},
    {"id": "glass_leaves", "areas": ["convent_past"], "flags": {"convent_past": "prop_stone|prop_wood"}, "from": "shut", "to": "propped open", "move": "swing", "secs": 0.9, "sound": "shutter", "solid": [false, false]},
    {"id": "bride_thorns", "areas": ["convent_now"], "flags": {"convent_now": "elsebeth_sent"}, "from": "alive", "to": "withered", "move": "shrink", "secs": 2.4, "sound": "thorn", "solid": [false, false]},
    {"id": "anchor_rope", "areas": ["convent_now", "convent_past"], "flags": {"convent_now": "anchor_now", "convent_past": "anchor_past"}, "from": "at rest: tonight a bare iron eye, that night a rope", "to": "it swings with the pulls and dies away", "move": "ring", "secs": 9, "sound": null, "solid": [false, false]}
  ],
  "newIcons": ["lantern", "stone_block", "wood_block"],
  "goals": {
    "to_forge_past": ["eshville", "past"],
    "to_convent": ["convent", "now"],
    "to_side_gate": ["rosehill", "now"],
    "cross_bridge": ["rosehill", "past", "hill_bell"],
    "hang_bridge_bell": ["rosehill", "past", "bridge_bell"],
    "hold_gate": ["rosehill", "past"],
    "meet_agnes": ["convent", "past"],
    "back_tonight": ["rosehill", "past", "bridge_bell"],
    "part_thorns": ["convent", "now"],
    "through_cloister": ["convent", "now"],
    "read_mirrors": ["convent", "past"],
    "corridor_bell": ["convent", "past"],
    "light_glass": ["convent", "now"],
    "to_chapel": ["convent", "now"],
    "close_shutters": ["convent", "past"],
    "leave_lantern": ["convent", "past"],
    "past_table": ["convent", "past"],
    "prop_shutters": ["convent", "past"],
    "to_chapel_bell": ["convent", "past"],
    "open_case": ["convent", "now"],
    "sera_candles": ["convent", "now"],
    "kael_candles": ["convent", "now"],
    "to_door": ["convent", "now"],
    "wake_stilled": ["convent", "now"],
    "prop_again": ["convent", "past"],
    "face_bride": ["convent", "now"],
    "light_mirrors": ["convent", "now"],
    "sera_last": ["convent", "now"],
    "send_bride": ["convent", "now"],
    "to_anchor_past": ["convent", "past"],
    "ring_anchor_now": ["convent", "now"],
    "to_inn": ["eshville", "now"],
    "sit_table": ["eshville", "now"],
    "r1_end": ["eshville", "now", "big_bell"],
    "r2_end": ["eshville", "now", "big_bell"],
    "try_candle": ["convent", "now"]
  },
  "system": {
    "newer_save": ["이 기록은 더 새로운 판에서 만든 것입니다.", "앱을 새 판으로 올려 주세요."]
  },
  "films": [
    {"id": "forge_chest", "secs": 5, "on": "ev4_temper_home", "falls": "a filmed talk without its own pictures"},
    {"id": "bridge_gap", "secs": 7, "on": "ev4_gorge", "falls": "rig"},
    {"id": "bell_post", "secs": 4, "on": "ev4_hang", "falls": "rig"},
    {"id": "years@bridge_bell", "secs": 3, "on": "ev_bell_cross", "falls": "the old picture of chapter 1's bell"},
    {"id": "agnes_gate", "secs": 7, "on": "ev4_gate_held", "falls": "rig"},
    {"id": "glass_case", "secs": 8, "on": "ev4_case_past", "falls": "rig"},
    {"id": "supper", "secs": 8, "on": "ev4_table_past", "falls": "rig, one side view"},
    {"id": "years@bell_chapel", "secs": 3, "on": "ev_bell_cross", "falls": "the old picture"},
    {"id": "flame_waited", "secs": 7, "on": "ev4_chapel_changed", "falls": "rig"},
    {"id": "rose_wakes", "secs": 6, "on": "ev4_candles_lit", "falls": "the light without the camera"},
    {"id": "stilled_table", "secs": 7, "on": "ev4_stilled_enter", "falls": "rig"},
    {"id": "bride_mirror", "secs": 8, "on": "ev4_bride_intro", "falls": "rig"},
    {"id": "bride_ages", "secs": 4, "on": "ev4_bride_face", "falls": "the light without the camera"},
    {"id": "camilla_window", "secs": 8, "on": "ev4_bride_sent", "falls": "rig"},
    {"id": "anchor_two", "secs": 8, "on": "ev4_anchor_past", "falls": "rig"},
    {"id": "years@anchor_bell", "secs": 3, "on": "ev4_anchor_back", "falls": "the old picture"},
    {"id": "anchor_answer", "secs": 4, "on": "ev4_anchor_home", "falls": "one far toll in the glass, no picture"},
    {"id": "anchor_widen", "secs": 8, "on": "ev4_anchor_home", "falls": "rig"}
  ],
  "beds": {
    "rosehill_now": {"loops": ["wind_grave"], "once": ["rope", "sob", "branch", "owl_hoot"], "note": "music goes out at the edge of the gorge until he rings"},
    "rosehill_past": {"loops": ["leaves", "crickets"], "once": ["branch", "sign", "dog"], "note": "a far cart, sheaves in the wind; no owl"},
    "convent_now": {"loops": ["wind_slats", "deep"], "once": ["glass_tick", "petals", "settle", "sob"], "note": "wind_slats belongs to the open shutters: it STOPS for good when both are shut; the long table hall is silent, his steps too"},
    "convent_past": {"loops": ["candles", "psalm"], "once": ["broom", "mug", "door", "laugh"], "note": "psalm behind a door; at the long table cups, spoons and a bench"},
    "inn_now": {"loops": ["fire"], "once": ["mug", "spoon", "settle"], "note": "wind outside, very low; music table_warm at a third"}
  },
  "newSounds": ["psalm", "glass_tick", "petals", "broom", "spoon", "glass_lid", "thorn", "candle_catch", "gust", "glass_ring", "veil_breath"],
  "sequences": [
    "ev4_open", "ev4_open_card", "ev4_bell_waits", "ev4_talk_elise", "ev4_talk_hadwin", "ev4_talk_alberto", "ev4_deep_street",
    "ev4_order", "ev4_temper_home", "ev4_side_gate", "ev4_hill_enter", "ev4_hill_ghosts", "ev4_gorge", "ev4_ring_line",
    "ev4_bridge_sign", "ev4_hill_past", "ev4_bridge_mid", "ev4_hang", "ev4_gate_press", "ev4_gate_held", "ev4_court_past",
    "ev4_wall_now", "ev4_sera_wall", "ev4_court_now", "ev4_hedge", "ev4_hedge_open", "ev4_court_well", "ev4_cloister",
    "ev4_cloister_clear", "ev4_corridor_gap", "ev4_cloister_past", "ev4_ward_burst", "ev4_ward_clear", "ev4_ward_names", "ev4_grille",
    "ev4_grille_look", "ev4_corridor_east", "ev4_maid_refused", "ev4_maids_clear", "ev4_chapel_wind", "ev4_case_empty", "ev4_blown",
    "ev4_chapel_bats", "ev4_shutter_n", "ev4_shutter_s", "ev4_shutters_done", "ev4_case_past", "ev4_table_past", "ev4_prop",
    "ev4_maid_past_clear", "ev4_chapel_changed", "ev4_case_now", "ev4_candles_1", "ev4_candles_4", "ev4_candles_lit", "ev4_chapel_door_clear",
    "ev4_stilled_enter", "ev4_stilled_hit", "ev4_stilled_free", "ev4_door_guard", "ev4_door_rest", "ev4_door_wood", "ev4_prop_again",
    "ev4_bride_intro", "ev4_bride_refusal", "ev4_bride_tie", "ev4_bride_count_1", "ev4_bride_count_2", "ev4_bride_count_3", "ev4_bride_face",
    "ev4_bride_bind", "ev4_bride_unbind", "ev4_bride_kneel", "ev4_bride_sent", "ev4_retry_bride", "ev4_anchor_cross", "ev4_anchor_past",
    "ev4_anchor_back", "ev4_anchor_late", "ev4_anchor_home", "ev4_home", "ev4_inn_door", "ev4_inn_night_1", "ev4_inn_again",
    "ev4_no_bell", "ev4_talk_edmund", "ev4_side_clear"
  ]
}
```

---

## 10. Contracts — to be copied into the zone notes by the first lane of each zone

Section numbers are free on 2026-12-23 (the check reads the notes and fails when one is taken; then use the next and change it here). Copy the block whole, then add one line under the note's 「바뀐 것」.

### 10.1 → `docs/v2/AREA_FORMAT.md` §17 — "PIECE 2: lists for the lantern, the wind, the stopped, the mirrors and the changing parts" (WORLD)

- **Exits and twins.** `to_inn` exists only in `eshville_now` and only with the flag `sera_joined`; 1697 has none (C2). `graveyard_*` gain exit `to_rosehill` (only with `p2_open`: C3) and spawn `from_rosehill` in the same box in both nights. A far spawn that the base state cannot reach on foot (`rosehill_now` `far`) is listed in `area.entry`.
- **Five optional lists on an area** (absent = `[]`; `finishArea` fills them in):

```js
lightables: [{ id: 'c1', kind: 'candle' | 'mirror' | 'thorn' | 'fog', x, z, y, r, group, lit: false }],   // a thorn or fog row also has a box { x0, x1, z0, z1 } that is solid until lit
stands:     [{ id: 'stand_court', x, z, r: 120 }],                                                       // lantern stands: the call is free here
wind:       [{ id: 'draught_n', x0, x1, z0, z1, period: 6, gust: 1.2, hard: true, when: '!shutter_n', from: 0 }],   // `when` = a story flag of that night's deed; hard = blows a candle out even under a light; `from` = blows only when so many candles burn
stilled:    [{ id: 's1', x, z, face: [dx, dz], pose: 'cup' | 'bundle' | 'turn' | 'sit' | 'stand', group: 'hall', freed: false }],
mirrors:    [{ id: 'm1', x, z, y, w, h, shows: 'twin' | 'face' }],                                       // a glass the lantern can light also has a lightables row of kind 'mirror' with the same id
```

- **b. Changing parts** (a sixth list): `changing: [{ id, mesh, x, z, y, rot, w, h, d, flag, from, to, move: 'swing' | 'slide' | 'shrink' | 'none', secs, sound, solid: { from, to } }]`. The world lists them and leaves them **out of the static mesh**; `src/v2/game/parts.js` draws them as dynamic meshes, plays the movement when the flag turns, and switches the box in `W.boxes` by `b.part = id`, as `b.gate` does. After a load they stand in `to`. The ten of this piece are `ids.parts`. **`src/v2/world/live.js` holds `PARTS_LIVE`** (C5): while it is false `finishArea` bakes every `changing` part into the static mesh in the state its flag says; ENGINE turns it true when `parts.js` draws them. Fallback, part by part: drop `quiet` and rebuild under the camera cut of that beat (gate, case) — **never** for the shutters, the hedge or the inner door: a rebuild makes a new Sim in the middle of a fight or of Sera's stretch.
- **Triggers** of this piece carry `once: false` (they arm again when he leaves the box) and never `wake`: the beat wakes the group.
- **Names.** `ENEMY_KINDS`, `ACTOR_MODELS` and `PROTO_KIND` in `world/index.js` gain the new names. **Stand-ins:** `KINDS[k].model` and a person's model fall back to `ids.standIns` when the file is missing (nun → `villager_f`, maid → `villager_f` tinted silver, Elsebeth → `banshee_queen`, Agnes → `marta`, Camilla → `sera`); the validator does not fail on a missing file that has a stand-in. Everything asks one small file, `src/v2/char3d/standins.js`: `modelOf(name)` gives the model itself once its file is on disk, else its stand-in (C4); a stand-in's name stands nowhere else.
- **Validator.** Every lightable, stand and stopped figure stands on ground the reach flood finds; a stand has a lightable within 260; mirrors hang only on walls that face the camera; a wind box lies inside one section; at most four `shows: 'twin'` mirrors a section. `reach.js`: a `thorn` or `fog` box, a `stilled` group and a solid part shut the way until their flag.
- **States.** `AREA_FLAGS` as in `ids.areaFlags`. `convent_now`'s all-flags state is built with `prop_stone` and without `prop_wood`. Without `prop_stone` the part `mirror_door` is solid.
- **The static build reads flags only**; `nights[area].lit / .freed` belong to the dynamic layer.
- **Budgets** (`world_check`): the limit is 76,000 static triangles, 42 draws, 32 static. Convent and hill **aim at 60,000, never over 65,000** in either night; whole frame with bodies at most 290,000; graphics memory of tonight's convent at most 110 MB (Eshville 98.5). One hedge in the picture at a time.

### 10.2 → `docs/v2/DATA_FORMAT.md` §15 — "PIECE 2: the switch, three steps, hooks, growth" (STORY)

- **The switch.** `export const PIECE = 1` and `export function makeStory(piece)` in `src/v2/data/index.js`; the chapter-4 tables (`p2_dialogs.js`, `p2_events.js`, `p2_tables.js`) are merged only for `piece >= 2`. With piece 1 every table is byte-equal to today's. The data folder reads nothing of the page.
- **No chapter-4 sequence can complete before `ev_ending_home`.** Every listener that could match earlier carries `done:ev_ending_home` or a flag only chapter 4 sets. The clean run counts the same rows up to the ending as today (count them first).
- **Steps** (optional api calls through `callOpt`): `caller` `id | null` · `callLevel` `n` · `playAs` `id` (waits for the swap's veil; without the api the story goes on, and the next `objective` must be the hunter's variant: write both sides of `if can:playAs`, `sera_candles` / `kael_candles`: C6). The runner's state gains `caller`, `callLv`, `hero` (defaults `'sera'`, 1, `'kael'`).
- **The condition `can:<word>`** asks the runner's option `can(word)`, which the host gives; without it it is false (C6).
- **`match`** names only the fields of `ids.playEvents`, of DATA_FORMAT §6, and `card.closed { id }`.
- **Tables read by live screens:** chronicle rows carry `pastTitle`, `nowTitle`, `did` (the half row: the deed is done, tonight not seen yet), `place { area, at, if }` (the guide candle) or `era`; items carry `icon` (and `gone` only if the story takes the thing away); choices carry `icon`; every objective has a row in `MAP.goals` (`ids.goals`). **`MAP`:** `rings: [250, 370, 500]` (500 is a first guess, tried in `mapview`), the place `convent` (`far: true` today) is **replaced**, `rosehill`, `ranch`, `fort` added; a bell's `place` equals its area's base name because `_travel` builds the area as `place + '_' + era`. `LETTERS` gains `ids.screens.letters`.
- **Growth is derived, never stored:** `STORY.GROWTH = { roadBells: ['bell_hung', 'bridge_bell'], resoBase: 3, resoPerBell: 0.5, resoCap: 5, temper: ['whip_tempered'], temperMul: [1, 1.15] }`.
- **Endings by id:** `TEXT.endings = { r1: <today's TEXT.ending>, r2: … }`; `TEXT.ending` stays as an alias of `r1`. `TEXT.system.newer_save` (two lines).
- **Lessons** gain `until: '<event>[:kind]'` (§8.5). `quiet: true` on the flags the sheet marks so.

### 10.3 → `docs/v2/PLAY_API.md` §16 — "PIECE 2: the lantern's rules, growth, a second kit" (PLAY)

- `W.lightables / stands / wind / stilled` come from the area; lit and freed states are read from `W` at `new Sim`.
- `_call`: the aim of the sheet's §7.1; `sim.callTarget()` returns what would be lit now (for the amber rim; no object per frame). Every unlit lightable whose centre lies in the light → `lit`. Within a stand's `r`: no cell, rest 2 s. Levels: `TUNE.callLevels = [[190, 5, 6], [220, 6, 5.5], [250, 7, 5]]`, set by `sim.setCaller(id, level)` (today it takes one argument and `_call` reads `TUNE.callR / callDur / callCd`).
- **The new rule events carry ONE plain object as first argument:** `light { id, kind, group }` · `lightCount { group, n }` (**once per candle**, never once per call) · `lightClear { group }` · `blown { id }` · `stilled { id }` · `stilledHit { id }` · `stilledClear { group }` · `bossClamp { id }` · `bossBind { id }` · `bossUnbind { id }` · `noBell {}` · `tie { id }`. (Today `game/index.js` hands every rule event to the story as an array `[a, b, c, d]`, which no `match` can read; the old events keep their array.) Kneel and knell are `boss.phase { boss, phase: 'kneel' | 'sent' }`, as in chapter 1.
- Candle rules (soft and hard draught, 15 s, holds after two), candle circles r 130, stopped figures, a struck hedge, the nun's veil broken by a short ring: §7.1, §5.5, §5.6.
- `sim.setGrowth({ temper = 1, resoMax = 3 })`: `temper` multiplies every whip blow's damage after all other factors; `resoMax` may be fractional — cells that can be spent are `floor(resoMax)`; `_newHero` and the respawn copy keep it; `addReso` clamps at `floor(resoMax)`. On a stage without the new lists and with the default growth the rules are **bit-equal** to before: `tools/v2/play_seedrun.mjs --write-base / --against` (it does not exist yet; it is the LANTERN lane's first job).
- Kinds and boss: §5.5, §6. Kneel, rise and knell become a helper both bosses call. `bossState()` gains `mirrors`, `look`, `bound`. No mark of the bride under 0.45 s after the difficulty's factor.
- **Difficulty:** every blow on him goes through `atkOf`; the soft draught does not blow out on 이야기.
- A second kit: `sim.swapHero(id)` changes the played kit **in place**; `opts.hero` at `new Sim`. Sera's kit: §7.3.
- Proofs: `play_rules_test` (213 today) + a line for every rule named; `balance3d.mjs` + the 20 groups; `whip_check` 82, `play_motion_check` 53 stay green.

### 10.4 → `docs/v2/ENGINE_API.md` §15 — "PIECE 2: the piece, the lights layer, changing parts, a second ending, the swap" (ENGINE)

- **The piece in the page.** `pieceOf()`: `?piece=2` in the address, else `localStorage['bn.v2.piece']`, else `PIECE`. **From owner app 1 on every app with this application id is piece 2.**
- **Rule events.** `game/index.js`: a first argument that is a plain event object is passed through as the data of `play.<name>`; otherwise the array as today.
- **A save this app does not understand is never overwritten.** A valid save in an unknown area, or with `ev4_open` done while the piece is 1, sends the game back to the title with `TEXT.system.newer_save`; the stored text stays as it was (today it becomes a new game and the next autosave writes over it). Proof: a `convent_now` save opened with `?piece=1`.
- **After a load** `_raiseCleared` also raises `play.lightClear { group, again: true }` for every group whose members are all lit and `play.stilledClear { group, again: true }` for every group all freed, when that group's flag is not set. (Closing the app inside the scene after the seventh candle, the last figure, the fourth mirror or the hedge must not lock the chapter.) A finished sequence ignores it.
- **Changing parts** (`parts.js`): §10.1 b. **Lights layer** (`lights.js`): flames, the glow of a lit mirror and its beam, stopped figures; it remembers `nights[area].lit` and `.freed`; the chapel's candles are written only once `lantern_found` is set. The chapel's light: **three warm lights at most**, one per third (the effects engine has 8 moving lights, bodies take the first 4). A group whose flag is set is shown complete whatever the lists say.
- **Growth.** After every new Sim: `sim.setGrowth(…)`, `sim.setCaller(state.caller, state.callLv)`.
- **Bosses.** Whatever names the queen asks `kind`; whatever means the boss of the room asks `def.boss`: `chapter.js` (`_queen`, `arrived`, `bellHeld`, `_place`, `_gone`, `tick`, `revived`, the save's `queen.of`), `stagecam.boss()`, the person case `id === 'banshee_queen'`, the queen's own light and aura in `index.js` and `magic.js`. `ch.boss = { id, of, hp, cur, lit }`.
- **Endings.** Chapter 1's card already closes into play (`chapter.js stay()`, two rows). Left to do: raise `card.closed { id }` once from `stay()`; endings by id; the same two rows on `r2`. `ch.cards = { r1: true, r2: true }`, dismissed per id; `restore()` looks for the **last** finished `end` whose id is not in `ch.cards`; a save with `ch.card: true` and no `ch.cards` reads as `{ r1: true }`; `why: 'end'` alone counts for `r1` only. Card, strip and book read `TEXT.endings[id]`. **While a card is up the story is held:** no event reaches the runner (this rule is not in the code yet).
- **The stage camera.** `TALK` rows for `agnes`, `sister*`, `elsebeth`, `camilla`; `STAND` and `TEMPO` rows in `people.js`; the films of §8.4; `glass_voice` has no body: the listener's face is shown. First sight needs only the three kinds' names in `TEXT`. Proof of every story lane: `stage_check` — the speaker at least a third of the picture, nobody covered.
- **Save** (additive, `v` stays 1): `nights[area].lit`, `.freed`; `ch.boss`, `ch.cards`; story state `caller`, `callLv`, `hero`. A finished sequence saves at its end; `gotoArea` last means the save is the next sequence's.
- **`playAs(id)`**: outside a boss fight a new Sim with that kit on the same spot behind a 0.4 s veil; inside one `sim.swapHero(id)`. `sc.heroId` replaces the constants (`HERO_MODEL` in `index.js`, `HERO` in `stagecam.js`, the body table `FT` in `motion.js` gains `FT.sera`). The cast keeps both hero models of a chapter-4 area loaded; while Sera is played her person is hidden and the hunter stands as a person at his mark. The whip is made and drawn for the hunter only.
- **Mirrors** (`mirrors.js`): the fallback picture painted from the twin's data (floor or pit, door or none) is built **first** and is enough for the puzzle. The real picture: on `section.enter` `mirrors`, once per visit, the twin is built through `crossing._build` and kept as its `early` (the next crossing is free); one 512 × 512 target per mirror, four at most, no mip levels (4.2 MB; 384 × 384 = 2.4 MB if that is too much), drawn one a frame, then the twin's meshes are let go. No people in it. Forbidden while an enemy is awake. **The real picture comes only in round 5** with a guard that goes back to the plain one by itself when the device slows; app 1 has the plain picture everywhere, and everything must be understood from it alone (C8).
- **Memory.** `elsebeth_old` is loaded at `door_guard`; the second prop pack's atlas is 1024 × 1024. Over 110 MB: the maid's picture at 512.
- **Garbage.** No new object per frame (a fight uses 31.5 of 32.8 KB).

### 10.5 → `docs/v2/UI_API.md` §11 — "PIECE 2: the growing cell, the caller's bust, Sera's pad, a second page of scenes" (UI)

- `HudState.resoMax` may be fractional: draw `floor(resoMax)` cells and the rim of one more, filled to the fraction. No object, array, string or closure per frame.
- The skill button, whenever a press would call, shows the lantern and a round bust of the caller at its upper right with `callLv` pips; no new touch target; the bust lies inside the button's 56 px target.
- **Five places always.** While the played hunter is Sera the bell button is drawn greyed and its press raises `noBell`.
- Ending cards by id with the two rows of `ids.endings`; no hint line.
- The map: three rims, the rows of `ids.screens.map`, a goal for each objective; a room bell says 「집 안의 종으로는 두 밤만 오갈 수 있습니다.」 instead of "no bell".
- 「장면 고르기」: pages by chapter (§8.7). Icons `lantern`, `stone_block`, `wood_block` in `icons.js`.
- Text inside the picture during a fight stays short: the lines of the bride's fight are toasts, never a dialogue box.

### 10.6 → `docs/v2/FX.md` §18 — "PIECE 2: two colours and the release that is not a knell" (FX)

- Colours, beside the language of §16: **rose crimson** for Elsebeth and a **dull standing red** for the count's hold; neither is the danger colour of §7 rule 4 (bright rim, dark ground).
- **The release of a stopped figure is not the family of the knell** (§5.6).
- Moments, ranked (build in this order; stop where the box ends): **1. the chapel's seven candles and the rose window** (each candle lifts the room by a seventh and adds one note of a rising scale; the seventh completes the chord; the window's pattern lies over floor and bodies) · **2. the mirror room's four amber beams that meet on her**, her shadow growing old first · 3. the lantern on a mirror (the glass turning to plain silver, the amber rim before the press) · 4. the hundred years over one thing · 5. a candle catching, a gust with petals before it · 6. thorns burning back, a struck hedge · 7. the stopped release · 8. the bride's lash and the tie of two whips, bloom, footprints and waltz marks, mirror step · 9. drain, the thorn ring · 10. the anchor's toll in 1697 (warm) and tonight (the gold ring, then `bell.widen`) · 11. the maid's flash, step and shards · 12. the nun's veil light.
- First use of every effect is warmed before the fight (chapter 1's hitches came from first uses).

### 10.7 → `docs/v2/SOUND_FEEL.md` §21 — "PIECE 2: beds, sounds, what the whip meets" (FEEL)

- `BEDS` rows as §8.6; `MUSIC_OF` for the five areas; the eleven `ids.newSounds` by formula (`tools/v2/audio`). Every new hit sound within 6 dB of a hit of strength M. New entries at the end of the table only.
- **What the whip meets:**

| thing | contact |
|---|---|
| thorns | a wet crack, petals, a red-brown spark; the hedge closes again |
| mirror maid (material `glass`) | porcelain: each blow chips silver, the third blow rings; death = twelve shards |
| hand mirrors, the tall cracked one | break; `m1`–`m4` and `b1`–`b4` never: a dull ring, no crack |
| cloth (sheets, bed curtains) | tears and swings |
| stopped figure | **no sound at all**, the trail is lost inside it |
| Elsebeth | heavy cloth and petals; old: dry cloth and plaster dust |
| the tempered whip | a lower iron ring under its crack |

- The stopped release: a breath, the clink of a cup, two steps — **no toll**. The anchor in 1697: the warm toll at pitch 0.84; tonight: the answering toll. The bell that covers his words is heard, not told: the toll ducks the talk. After `sera_joined` the call sounds in Sera's note.

### 10.8 → `docs/v2/ENV_KIT.md` §27 — "PIECE 2: the plaster house" (WORLD)

New textures 512² painted by `tools/v2/world_tex.py`: whitewash over brick, fallen plaster, chequer tile, rose trim (4 at most, about 250 KB). New pieces in `src/v2/env/props7.js`: mirror, iron leaf (open / shut / rusted), oak door and bare hinges, glass case, thorn hedge, anchor bell with rope or bare eye, lantern stand, cot behind linen, pew, the long table, lintel with names, sheet on a line, well with black water. Hill: `stage.grow`, `carttrack`, `reeds`, broken road edge tonight, kerb in 1697.

---

## 11. The saves

### 11.1 The four shapes of a finished chapter 1 — and what loading each must do once piece 2 is in

| shape | what the save holds | how it comes to be | loading it with piece 2 |
|---|---|---|---|
| (a) card not dismissed | `ch.card: false` or absent, last step `end r1` | the app was closed on the card; the bot | the card of `r1` comes up; its first row closes it into play; `card.closed r1` → `ev4_open_card` → `ev4_open` |
| (b) card dismissed, at the bell | `why: 'end'`, `ch.card: true`, objective `r1_end` | he pressed through the card | no card; `section.enter church` → `ev4_open` |
| (c) APK 12 | `why: 'end'`, no `card` key | a finished game of APK 12 | as (b): a missing `card` key on a save whose `end r1` has run reads as dismissed |
| (d) stayed and walked on | `ch.card: true`, objective `r1_end`, **any area, either night**, any of the three save places or a save code | the row 「이 밤에 남아 계속한다」 | the notice `bell_waits` once, the map's goal at the big bell; chapter 4 opens when he stands there |

In all four nothing is lost; the resonance gauge shows 3.5 at once. **Fixtures owed** (`tools/v2/fixtures/saves_p2/`): (b), (c), (d) in the graveyard tonight, in the ossuary and in 1697, one from save place 2, one through a save code; each reaches `ev4_open` without help.

### 11.2 Frozen from owner app 1 on

Owner apps are releases to the one device that matters. From app 1 on these are never renamed or moved — a change needs a migration and a fixture: every id of §9, the room layouts of `rosehill_*` and of `convent_*` up to the last door, the meaning of `nights[area].lit / .freed`. The saves of app 1 join `tools/v2/release/old_saves.sh` at once (`saves_ob1`: beyond the gorge tonight · in 1697's chapel · 4 of 7 candles), those of app 2 likewise (`saves_ob2`: act 1 with two mirrors lit · after the knell · on the card of `r2`).

### 11.3 Saves cut in the middle

`chapter4_states` hides the app inside `ev4_hedge_open`, `ev4_candles_lit`, `ev4_stilled_free`, `ev4_bride_face`, `ev4_bride_sent`, `ev4_anchor_home`, loads, and must reach the next objective (§10.4 `_raiseCleared`). The longest stretch without a save is three story minutes.

### 11.4 The PIECE switch

One constant, `PIECE` in `src/v2/data/index.js` (1 today). Node tools take `--piece 2`; browser proofs run with `?piece=2`. Who reads the piece: the data, `chapter.js`, the map, the tools. The chain's pins of chapter 1's ending (`chapter_audit`, `screens_check`, `screens_verify`) tap the second row 「처음 화면으로 나간다」 and stay true; one new pin for the first row: "card → free at the bell → chapter 4 opens" with piece 2.

---

## 12. The order of work

**Five rounds of three lanes**, then an audit in every round's shadow: a verifier after each round, its list goes to the lane that owns the file in the next. No two lanes of a round share a file. Before round 1 the main session: writes `tools/deploy/v2_ship.txt` out **as file lists** (it names whole folders today: anything half made would ship at once), adds `s11.m4a`, `story.m4a`, `boss2.m4a` to `tools/deploy/web3d_ship.txt` when the music lands, and generates batch 1.

| round | lane | files | needs | proof |
|---|---|---|---|---|
| 1 | **STORY** | new `src/v2/data/p2_*.js`; `index.js`, `run.js`; `story_check`, `story_route`, `piece2_sheet_check` | §3, 8, 9, 10.2 | `story_check --piece 2` 0 errors; piece 1 equal to before; the clean run counts the same rows |
| 1 | **HILL** | new `world/rosehill.js`, new test room `world/lab2.js` (one candle, hedge, mirror, stand, stopped figure, changing door: **in the first 20 minutes**, everyone else stands on it), `world/index.js`, `graveyard.js`, `eshville.js`, `beyond.js`, `folds.js`, `reach.js`, `env/props7.js`, world tools | §4.1, 4.4, 10.1, 10.8 | `world_validate` in every state; hidden places no worse than 11 / 14 %; chapter 1's bot through the graveyard, helps 0 |
| 1 | **LANTERN** | `play/sim.js`, new `lightables.js`, `tune.js`, `enemies.js` (two kinds); first `play_seedrun.mjs`; `play_rules_test`, `balance3d` | §5.5, 7, 10.3 | equal run without the lists; every new rule a line; the two kinds and the ground groups in the meter |
| 2 | **CONVENT-A** | new `world/convent.js`; `env/props7.js`, `world/index.js`, `folds.js` | §4.2, 10.1 | all of 1697, tonight to the chapel; every state valid; 60,000 aim |
| 2 | **ENGINE** | `game/index.js`, `area.js`, new `parts.js`, `lights.js`, `mirrors.js` (fallback), `storyhost.js`, `chapter.js`, `people.js`; new `chapter4_states`, `chapter4_beats` (hill) | §10.4, 11 | on `lab2` and the hill: every changing part, cut saves, four shapes, unknown area untouched; `chapter_states` green |
| 2 | **BRIDE** | `play/enemies.js`, `sim.js` (kneel helper), `play_bot`, `balance3d` | §6 | the meter inside 105–125 s; never under half with a dark mirror; the queen equal |
| 3 | **CONVENT-B** | `world/convent.js`, new `inn.js`, `eshville.js` (exit), `world/index.js` | §4.2, 4.3 | back half, boss room, inn; all states |
| 3 | **CAST** | `assets/v2/char3d/*`, busts, `game/cast.js`, `people.js`, `play/motion.js`, clip library | §5, batches 1–2 | `castenemy_check`, `body3d_check`, stills on the Fold |
| 3 | **MAGIC + SOUND** | `fx/presets.js`, `feel/*`, `game/magic.js`, `ambience.js`, `anchors.js`, `assets/v2/audio` | §8.6, 10.6, 10.7 | `magic_cost`, `sound_bed_check`, loudness ± 6 dB |
| — | verifier walks from a finished chapter 1 to the last door; repairs | | | helps 0, page errors 0 |
| 4 | **STAGE** | `game/films.js`, `stagecam.js`, `storyhost.js`, `chapter.js` (anchor, endings) | §8.4, 10.4 | `stage_check`; anchor in both nights, inn, card of `r2` reloaded |
| 4 | **UI** | `ui/*`, `title/pages.js`, `title_scenes.mjs`, map rows in `p2_tables.js` | §8.7, 10.5 | `screens_check` on both devices |
| 4 | **SERA-KIT** | new `play/heroes.js`, `moves.js`, `sim.js`, `motion.js` | §7.3 | the hunter equal; **the stop rule is judged here** |
| — | **verifier, repairs, owner app 1 (C1): the whole chapter in its cut version** | | | helps 0, page errors 0; the chain green with piece 2 |
| 5 | **SERA-SWAP** | `game/index.js`, `storyhost.js`, `stagecam.js`, `ui/pad.js` | §6, 7.3 | swap at most 0.6 s; chapel and bind by the bot; saves in the middle |
| 5 | **DRESS + MIRRORS** | `env/baked.js`, the second pack, placements in `world/*`, `game/mirrors.js` | §4, 10.4, batch 3 | draws 32 / 42, 110 MB, fallback kept |
| 5 | **AUDIT + BALANCE** | `chapter_audit --chapter 4`, `chapter4_beats`, `p2_*.js`, numbers in `enemies.js` | all | whole chapter helps 0, both prop choices, four save shapes, three difficulties; **the hand clock of §2 measured** |
| — | **verifier, repairs, owner app 2 = the whole chapter** | | | the chain green with piece 2 |

The risk: rounds 3 and 5 leave little slack; if a verifier finds more than a repair pass can hold, one extra round before app 2 is the honest answer.
**Owner app 1** (after round **4**: C1): the whole chapter in its **cut version** (Sera is called, not yet played) with films, map and sound; the plain mirror picture everywhere (C8). After round 3 the chapter would stop at the last door without its films, its map and its boss. **Owner app 2** (after round 5): everything — Sera played in both places and the real mirror pictures if they passed.
**The stop rule for Sera.** If after round 4 the hunter's equal run differs, or the kit needs more than `heroes.js`, `moves.js` and three hooks in `sim.js`, or her body fails `body3d_check`: stop. The piece ships with calling only, and SERA-SWAP becomes a repair lane.
**The cut version, in one place** (built and proven first, always kept). Chapel: Sera stands at `stand_chapel_w` and `stand_chapel_e`; the hunter calls her light onto the candles while the two waves come at him; the seventh candle frees the door; no swap, no `chapel_door` group. Boss: no `bind`. Text: `kael_candles` for `sera_candles`; `sera_light`, `sera_staff`, the banners `play_*`, `sera_last` and `no_bell` are never shown.
**App size:** the improved app is 26.3 MB; chapter 2 may weigh **10 MB** (reckoned 8.3): models at 1024 pictures (persons 512), second pack 0.8, music 2.0, busts 0.65, sounds 0.3. Room can be won first: `kael`, `sera`, `edmund` and `banshee_queen` ship 2048 pictures although the scene shrinks them to 1024 (reckoned 0.9 MB; check the trial scenes and the speed test, which draw `kael` too), and `web3d_ship.txt` still carries the pictures of the two trial versions.
**If the box runs short**, in this order: the street corpses of 1697 → Sera's boss stretch → Sera's chapel stretch → the real mirror pictures → the second prop pack → Elsebeth's second model (one model, a colder tint, a drawn crack mask) → Camilla in 3D (her bust and her line from a dark window) → the inn room (the talk over the shot `inn_window`) → the tempering → the sick room. Never left out: the supper in both nights, the lantern that burns, the anchor bell in both nights, Sera joining, the weakness made in 1697, the road bell, a finished chapter-1 save walking on, a green chain.

---

## 13. Blanks, new questions, departures

### 13.1 What stays a blank (on purpose)

- The six sisters' names (promised by the youngest); the back verse of Agnes's prayer (`broken_prayer`, `never`) — chapter 14, which can now pay back **four things**: the knot, the name, the back verse, the bell that was heard.
- Who stopped the anchor line, and why this night (Elsebeth: 「왜 하필 이 밤인지는 말씀 안 하시더라.」) — chapter 9.
- Camilla's past; what she is to Elsebeth beyond 「언니」; why she watched.
- The pilgrims' fog path: told by Sera, not built. `fog` is in the contracts, placed nowhere.
- Something for the lantern in the old places after she has joined: piece 3. The wheel for choosing whom to call: the piece with two hunters. The inside of 1697's tavern. Travel into the convent (never). 불탄 목장 · 요새 터 · 잠긴 수문: names on the map.
- A line of Lia's shadow in this chapter: none.

### 13.2 Questions

**Asked on 2026-11-30 and not answered yet: the lanes build the default.** Small fights inside the convent of 1697 (yes) · a road bell on the near side in both nights (yes) · what joining changes (level, bust, note, seat) · the stopped figures as a held hour that walks out (yes) · no names for the sisters yet (the youngest now says why) · the silver knight in a mirror (now a silent picture; a line only if it is not built) · Sera's pad keeps five places · the tempering can be skipped, the way home after the anchor is carried by the story · no number of years in Elsebeth's last words (still so; the words are new).

**New on 2026-12-23** (in `PIECE2_OWNER.md` §6):

1. **Length.** The chapter is about half an hour for one who knows the way and under an hour the first time, not the 90 minutes written before. *Default: keep it brisk; if it should be longer, one more room with a fight, not longer walks.*
2. **The flame that burns a hundred years** in the glass. *Default: yes — "what is under glass does not change at all".*
3. **The sick room's last four died that evening**, so that the sisters leave nobody behind. *Default: yes, said in one quiet line, nothing shown.*
4. **The hunter sits down and eats with the seven** in 1697, and sees his own bowl again tonight. *Default: yes.*

### 13.3 Where this sheet departs from the plan or its corrections, and why

| # | the plan / the correction | this sheet | why |
|---|---|---|---|
| 1 | all three deeds of 1697 in one visit before tonight's house is seen | three visits; each deed answers something seen tonight first (the mirror shutters through the bars) | "each problem is met first, then solved in the other night" |
| 2 | "the house of 1697 is at peace" | four small dangers from outside its life | GDD line 343 |
| 3 | the cells as Sera's stretch | the chapel; the room becomes `ward` | the owner's answer |
| 4 | he crosses at an existing bell and walks the hill | a near-side road bell `hill_bell` in both nights | the crossing stands at the picture of the problem |
| 5 | Agnes sets the lantern into the case herself | her decision, his hands | a deed the chronicle can show in two columns |
| 6 | Hadwin's line with no word on rust | the family oiled it every year | the keeping table says iron rusts |
| 7 | an iron night grille that rusts open | an oak door that rots away | iron that rusts open ten minutes before iron that rusts shut teaches the opposite |
| 8 | the hunter leaves the whip (`whip_left`) | he leaves an **order** for the grip's iron; the id stays | without the shard he could not cross back |
| 9 | the release "leaves upward — family of the small knell" | walks out on the floor | they are not dead |
| 10 | the caller runs in from the nearest door | she steps out of the light | GDD line 264 |
| 11 | Sera's pad of four buttons, two renamed | five places, the bell greyed | "단추 다섯" |
| 12 | ⅓ resonance cell a bell | 0.4, derived from flags | correction 22 |
| 13 | the anchor bell's rope pulled tonight | the rope is gone: the whip through the iron eye | rope rots |
| 14 | Elsebeth 「…백 년이 이렇게 무거웠구나.」 | v1's own line about the morning of her youth (twenty here) | a person speaks, not a theme |
| 15 | Camilla with one white hair | none | v1's sign of the broken yoke |
| 16 | the way to the inn after the anchor on foot | `gotoArea` to the inn door | three fightless minutes otherwise |
| 17 | twelve rounds of two lanes | five rounds of three | the zones are separate now; the owner sees app 1 after three rounds |
| 18 | nine new shots | sixteen, eighteen films | talks and cuts are filmed since STAGE |
| 19 | fights sized as in chapter 1's first draft | one more enemy a group, never more health | BALANCE's own finding |
| 20 | owner app 1 after round 3 | after round 4 (C1) | after round 3 there are no films, no map and no boss |
| 21 | a locked exit `to_inn` in both nights | tonight only, only with `sera_joined` (C2) | a locked exit is a wall with a notice, and it would stand in chapter 1 |
| 22 | the side gate locked until `ev4_open` | no exit without `p2_open` (C3) | the same |

---

## 14. What the three readers found, and the answer to every finding

`yes` = taken in, with the place in this sheet. `part` = taken in with the change named. `no` = refused, with the reason. (The check fails when a finding has no row.)

**Story and canon** (`read_story.md`)

| # | finding, short | answer |
|---|---|---|
| S-A1 | Agnes never corrected the hunter | yes: §5.1, court and inn lines |
| S-A2 | Sera remembers "before" | yes: the memory is his, §3, `ev4_chapel_changed` |
| S-A3 | an iron grille that rusts open | yes: an oak door, §3 crossing 4, §4.2 |
| S-A4 | a rope after a hundred years | yes: the whip through the iron eye, `ev4_anchor_home` |
| S-A5 | Hadwin I knows the name | yes: he asks, `ev4_order` |
| S-A6 | Elsebeth does not know him | yes: §5.3, `ev4_bride_intro` |
| S-A7 | the prayer comes from nowhere | yes: it goes in with the lantern, `ev4_case_past` |
| S-A8 | "the doors are not locked" | yes: 「복도 문만 밤이라 잠갔습니다」 |
| S-A9 | why not walk with Sera | yes: the path takes one lantern-bearer |
| S-A10 | the sick are abandoned | yes: the last four died this evening, four names in the stone |
| S-A11 | the word 「닻」 is never explained | yes, said in the mirror room beside the bell (`ev4_maid_past_clear`), not at the case, which has enough to carry; banner and chronicle changed |
| S-A12 | "every problem is solved in 1697" is not true | yes: §1 line 5, the owner's page; the third problem is seen through the bars |
| S-A13 | "no shadow" proves nothing | yes: the soup steams |
| S-A14 | the seniors struck down without a word | yes: the last folds her hands, `ev4_cloister_clear` |
| S-A15 | Agnes's body in chapter 1 | yes: §4.4 |
| S-B1 | the supper of 1697 must be a scene | yes: `ev4_table_past`, film `supper`, his own bowl tonight |
| S-B2 | the lantern burns, the prayer is heard | yes: crossings 5 and 6, film `flame_waited` |
| S-B3 | Agnes's side hears the answer | yes: film `anchor_answer`, two still pictures in the glass |
| S-B4 | the anchor told by the narrator, cut by the knight | yes: new order; the knight goes to the corridor, silent |
| S-B5 | the covering bell is narrated | yes: a sound |
| S-B6 | the case of 1697 must not be empty | yes: the summer rose |
| S-B7 | Elsebeth's reason is not on screen | yes: one page |
| S-B8 | her entrance | yes: film `bride_mirror` |
| S-B9 | her end | yes: v1's line, the empty window, the red figure in 1697 |
| S-B10 | seven candles open a door by magic | yes: thorns grip it, one candle for each sister |
| S-B11 | leave something after the hall | yes: seven silver cups |
| S-C1 | the inn talk explains itself | part: her talk, cut from 25 pages to 14 (P24) |
| S-C2 | the narrator says what is on the picture | yes: 「해설」 speaks twice in the chapter |
| S-C3 | Sera is a manual | part: her new lines; two about candles and door stay, because the goal must be said once |
| S-C4 | the stopped table's words | yes |
| S-C5 | Hadwin's lines | yes |
| S-C6 | Hadwin I's lines | yes |
| S-C7 | 「식탁의 길손이시군요」 | yes: replaced |
| S-C8 | shutters, the road bell | yes |
| S-C9 | gorge, Edmund | yes |
| S-C10 | 「빛이 함께하기를」 four times, 「그녀」 | yes: once, and nowhere |
| S-D | ten film moments | yes: §8.4 (all ten, and eight more) |
| S-E | three things that must survive | yes: untouched |
| S-F | what is new, place by place | yes: §4, 8.4–8.7, 10 |

**Can it be built** (`read_build.md`)

| # | finding, short | answer |
|---|---|---|
| B1 | rule events cannot be matched | yes: one plain object, §10.3, 10.4, `ids.playEvents` |
| B2 | kneel and knell on the wrong events | yes: `boss.phase` |
| B3 | a save cut inside a decisive scene | yes: §10.4 `_raiseCleared`, §11.3 |
| B4 | an older app can erase the save | yes: §10.4 |
| B5 | nobody owns the changing things | yes: §10.1 b, `ids.parts` |
| B6 | the card of `r2` is lost | yes: `ch.cards`, §10.4 |
| B7 | bell scenes started by `area.enter` | yes: `section.enter`, flag `anchor_rung` |
| B8 | two sequences the runner cannot run | yes: split; `gotoArea` last |
| B9 | more than three shapes of a finished chapter 1 | yes: shape (d), `ev4_bell_waits` |
| B10 | the card already closes into play | yes: §10.4, 11.4 |
| B11 | every number predates the balance | part: nun 64, maid 130 (between the two readers); Elsebeth 3,600 and 105–125 s, not 4,500 and 2–2.5 min: the owner wants it brisk; the meter decides |
| B12 | calling and growth are not in the rules | yes: §10.3 |
| B13 | any boss is taken for the queen | yes: §10.4 |
| B14 | the stage camera | part: all of it, but the hundred years get a picture at four bells (P14), not only at the anchor |
| B15 | the chapel's light | yes: §4.2, 10.4 |
| B16 | bodies for the seven | yes: §5.6 |
| B17 | the world's sounds | yes: §8.6 |
| B18 | the map needs rows | yes: `ids.screens.map`, `ids.goals` |
| B19 | chronicle and item fields | yes, and checked |
| B20 | lessons cannot be finished | part: all of it; `knell2`, `anchor`, `play_sera` are gone (P11) |
| B21 | no room in 장면 고르기 | part: a second page; eight scenes with the story reader's names, not seven |
| B22 | section numbers taken | yes, and checked |
| B23 | lists that refuse the new names | yes: §10.1, `ids.standIns` |
| B24 | the mirror pictures | yes: §10.4 |
| B25 | the second hero | yes: §10.4 |
| B26 | two looks as two models, memory | yes: §10.4; the youngest sister's own body is one small model more (P22), inside the same 110 MB |
| B27 | triangles | yes: aim 60,000, never over 65,000 |
| B28 | app size | yes: §12 |
| B29 | two ship lists | yes: §12 |
| B30 | old proof numbers, missing tools | yes: §10.3, 12 |
| B31 | flags | yes: `ev4_prop_again` clears `prop_wood` |
| B32 | "or" in a condition | yes: `ifAny` |
| B33 | the check passes all of this | yes: nine new lines in the check |
| B34 | the owner's page | yes: rewritten |

**Play, pace, feel, look** (`read_play.md`)

| # | finding, short | answer |
|---|---|---|
| P1 | the lantern cannot be aimed at a mirror | yes: §7.1 |
| P2 | numbers from before BALANCE | part: Elsebeth as asked; nun 64 and maid 130, between the two readers |
| P3 | the candles as a game of luck | yes: §7.1 wind |
| P4 | the prop is no puzzle | yes: seen first through the bars; the card describes |
| P5 | the minute table measures nothing | part: the hand clock is a column and is checked; fighting comes to about 7 minutes, not 8–9: more needs another room, which is a question to the owner |
| P6 | groups too small | yes: §5.5 |
| P7 | the same corpse four times | yes: §2.1, 5.5 |
| P8 | the first new enemy comes late | yes: the maid at the well |
| P9 | the nun asks nothing new | yes: the veil |
| P10 | two lessons under pressure | yes: §8.1 rows 37–38, 52–54 |
| P11 | a tip with two buttons | yes: `sera_light`, `sera_staff` |
| P12 | Sera helpless between two domes | yes: candle circles |
| P13 | the wood branch is a walk | yes: `bell_chapel` beside the altar, the dead stay down |
| P14 | four crossings look alike | yes: §3, 8.4 |
| P15 | crossings 3 and 4 leave nothing | yes: the four names |
| P16 | waltz marks too short | yes: §6 |
| P17 | the lantern should break her | yes: §6; her fourth call is the notice `bride_aged` instead of 「넷!」 |
| P18 | the splendid moment of light | yes: §6, 10.6 |
| P19 | red on red | yes: black and bone-white floor |
| P20 | reads at 80 pixels | yes: §5.5 |
| P21 | chapter 1's stone with roses | yes: §4 |
| P22 | six sisters with one face | yes: `nun`, `nun_young` |
| P23 | the request file is lost | yes: `docs/v2/piece2/gen_requests.json` |
| P24 | the end is 38 pages | part: the inn is 14 pages; its line 「기도는 뒤에 올 사람한테…」 is not kept, it says the theme aloud (S-C1) |
| P25 | five errands from one mouth | yes: three speakers' beats, the prop is no request |
| P26 | the opening delays | part: trimmed and made to be felt; the forge stays the first objective, the owner asked for the tempering at the head |
| P27 | what the whip meets | yes: §10.7 |
| P28 | whip against whip | yes: §6 `lash` |
| P29 | the bind takes the end away | yes: §6 |
| P30 | the elite in half a screen | yes: one screen |
| P31 | budgets are old | yes: §10.1 |
| P32 | where can he stop | part: map goals and travel bells as asked; the scenes carry the story reader's names |
| P33 | a way to be lost | yes: `ev4_ring_line`, the pit's edge |
| P34 | falls at the bride | yes: §6 |
| P35 | the sound of the house | yes: §8.6 |
| P36 | Sera passes the hero's measure | yes: §7.3 |
| P37 | smaller things | yes: the notice within 1 s, at most 7 figures, the bread joke kept |
