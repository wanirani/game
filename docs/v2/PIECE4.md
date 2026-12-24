# 블러드 녹턴 3D — piece 4 「5장 — 새벽의 서약」: the build sheet

Written 2026-12-24. Law: `tools/v2/workflows/piece4/frame.md`; story: `docs/v2/STORY_CANON.md` and the GDD, chapter 6. Where this sheet and the frame differ, §13.3 says why. A builder reads §1, §2, his own rows of §12 and the sections those rows name. All numbers marked *first guess* are to be measured; numbers without that mark are decided. Words: **tonight** = 1797, `now`, T · **that night** = 1697, `past`, P · 58 px = 1 m · "a screen" = 900 × 620 px of floor on the Fold.

The names of rooms, foes and people are the player's words; every line a player reads is in Korean and stands here.

---

## 1. What piece 4 is

1. From the west comes the sound of an anvil: seven strokes, a pause, seven again. The fortress of the order 「새벽 서약」 burned ten years ago.
2. The chronicle holds one line of 1697: the smith Hadwin was taken by a burning chain in the forge under that fortress. The cause is not written.
3. Tonight six burnt suits of armour still stand their watch. Struck down, they rise and go back to their posts. Nobody has relieved them.
4. Bran, the boy who was sent out by the side gate, has come back. He alone may say 「교대요」. With every brother relieved the anvil strikes once less.
5. At the anvil stands their captain, Gareth, inside an armour that no man can open from within.
6. That night the hunter lays a stone over a ditch, sets a stone under a gate, forges a clasp into the captain's collar, and guards the smith who cuts the count's chain off the anchor bell.
7. The chain takes the smith. The bell covers every warning. The hunter opens the fire-pot and shows him his own fire, still burning after a hundred years. The smith laughs.
8. Tonight Bran carries that smith's hammer through the burning corridor, relieves the last two, and the seventh stroke stops when he walks in.
9. His shield takes the captain's charge, the clasp gives, and he relieves him.
10. That night old Osvin hears the second half of the oath for the first time in ten years and rings. Tonight Bran answers with the hammer. At the inn the hunter takes Bran's post: 「교대다. 가서 자라.」

**Sizes.** Story clock 210 → 300 (chapter minute = clock − 210). About 45 minutes for one who knows the way, about 70 the first time. Two new areas in two nights, one new played person, one called ally, three new foes, one boss.

| in this piece | blank until a later piece |
|---|---|
| `west` and `forge` in both nights; the way out of Eshville's west gate | the pass 「늑대 고개」 (a far name on the map), the locked sluice |
| Bran called, Bran played (corridor, boss), the wheel, his great blow | Bran played anywhere else; an echo of his; a horse to ride |
| six brothers, chain smith, Gareth | Gawain and the northern watch; where the burning chain went |
| four deeds of 1697, each answering a problem of tonight | whether Hadwin I lives (his end stays open on purpose) |
| Hadwin's fire-pot, the old hammer, two altar candles | a third tempering of the whip; Bran's own armour from the smith |
| the inn with five at the table | the reason of the count, Lia, Edmund (gone; his lanterns on the ridge) |

**Three pictures to be remembered:** the smith laughing over the open pot · the hunter standing on Bran's post while Bran sleeps · the wall of six shields with the sun rising on it. When time runs out, these three are finished first.

---

## 2. The minute table (story clock 210 → 300)

A fight is written `@from–to`. The last column is the hand clock in seconds: w = walking, t = talk and film, F = fight (the sum of the aims in §9). Rules: no five minutes without a fight; about one new thing in ten minutes, never two at once.

| min | place · night | the player does | new (N#) | fight | story beats | flags set | hand (s) |
|---|---|---|---|---|---|---|---|
| 210–213 | 에슈빌 · tonight | seven far strokes; the book; Hadwin gives the fire-pot; the west gate opens | — | — | `ev6_open` `ev6_open_card` `ev6_pot` | `p4_open` `p4_pot_given` | w24 t40 F0 |
| 213–218 | 서쪽 들길 · tonight | the road ends in violet fog; Sera opens it; bones stand up in the light, ghosts circle outside it | N1: 안개가 걷힌다 (the lantern parts fog) (@214) | @214–215 `road_bones` 4 skeleton · @216–217 `road_ghosts` 3 grave ghost | `ev6_road` `ev6_fog` `ev6_road_ghosts` | — | w40 t8 F23 |
| 218–222 | 불탄 목장 → 요새 마당 · tonight | Greta over the embers; the first chain smith; up the slope; the ditch: the bridge has burnt twice | N2: 사슬 갈고리 (guard it, or fly along it) (@219.5) | @219.5–220.5 `ranch_chain` 1 사슬 대장장이 | `ev6_greta` `ev6_chain_first` `ev6_chain_clear` `ev6_ditch` | — | w62 t30 F16 |
| 222–228 | 요새 마당 · 목장 · 1697 | **X1**: one lamp in the great yard, Osvin; down to the ranch for the stone; the dead round the cart; back; the slab goes over | N3: 민다 (lean on a marked stone) (@226) | @223.2–225 `cart_corpses` 7 plague dead | `ev6_osvin` `ev6_cart` `ev6_cart_clear` `ev6_slab_ready` `ev6_slab` | `p4_slab_over` | w78 t44 F26 |
| 228–231 | 요새 마당 · tonight | over the mossy slab; two smiths, one hook in the air at a time; the letter on the wall | — | @228.5–230.5 `yard_smiths` 2 사슬 대장장이 | `ev6_yard_now` `ev6_yard_clear` `ev6_wall_letter` | — | w34 t14 F26 |
| 231–235 | 당번방 · tonight | the first burnt brother: black iron, glowing iron; he rises and walks back to his post; the roster stone; the still fire in the door | N4: 검은 쇠, 달아오른 쇠 (@232) | @232–233.5 `post_rolf` 1 불씨 기사 | `ev6_forge_enter` `ev6_rolf` `ev6_rolf_up` `ev6_roster` `ev6_still_near` `ev6_thaw` | `p4_hall_thaw` | w40 t26 F14 |
| 235–239 | 위층 · 샛문 · tonight | the look down on the captain; falling grates; Bran under the gate; a minute with his back to ours | — | @236.5–238.5 `gate_rush` 7 skeleton + 1 mage + 4 bat | `ev6_hub` `ev6_gate` `ev6_gate_clear` | — | w46 t43 F45 |
| 239–247 | 샛문 · 큰 대장간 · 1697 | **X2**: the stone under the gate; down the great stair; three blows at white heat: the clasp | — | @240–241 `side_corpses` 4 plague dead · @242–243.3 `stair_armor` 1 grave armour · @244–245.5 `forge_corpses` 5 plague dead | `ev6_side_past` `ev6_side_clear` `ev6_seat` `ev6_stair` `ev6_smith` `ev6_heat_1` `ev6_clasp` `ev6_back_2` | `p4_seat_stone` `p4_clasp_set` | w84 t59 F60 |
| 247–251 | 샛문 · 당번방 · tonight | Bran sits on the stone. He comes when called. Back to 롤프: the first relief, six strokes | N5: 브란을 부른다, 교대 (@247) | @249–250 `rolf_again` 1 불씨 기사 | `ev6_bran_seat` `ev6_rolf_2` `ev6_relief_rolf` | `p4_bran_free` `p4_rolf_sent` | w52 t31 F9 |
| 251–257 | 저울방 · tonight | the twins cover one another; two plates: Bran on one, the hunter on the other | N6: 해 무늬 (Bran stands where he is put) (@254.5) | @252–254.5 `post_twins` 2 불씨 기사 | `ev6_scale` `ev6_relief_ian` `ev6_relief_dit` `ev6_scale_clear` `ev6_scale_door` | `p4_ian_sent` `p4_dit_sent` `p4_scale_open` | w44 t14 F28 |
| 257–260 | 위층 동쪽 · tonight | fire without a pause; the red still chain; 베른 throws coals; the choice whom to call; the drop to the bell | — | @257.5–259 `post_bern` 1 불씨 기사 + 1 사슬 대장장이 | `ev6_rail` `ev6_relief_bern` | `p4_bern_sent` | w38 t15 F26 |
| 260–268 | 큰 대장간 · 1697 | **X3**: three strokes to guard; the chain; the whip holds him; the open pot | — | @260.8–264.8 `chain_waves` 6 plague dead + 2 사슬 대장장이 | `ev6_chain_talk` `ev6_stroke_1` `ev6_stroke_2` `ev6_chain` `ev6_let_go` | `p4_chain_cut` | w56 t64 F55 |
| 268–276 | 위층 · 불길 회랑 · tonight — **Bran** | the whip on the cut chain, over the hole; the hammer is lent; **the player is Bran**: through the fire, 로렌, 마커스 | N7: 브란으로 걷는다 (@270) | @268.3–269 `gap_bats` 5 bat · @271–271.7 `corridor_bones` 5 skeleton · @272–273 `post_loren` 1 불씨 기사 · @274–275 `post_markus` 1 불씨 기사 | `ev6_breathes` `ev6_loan` `ev6_voice_1` `ev6_loren` `ev6_relief_loren` `ev6_markus` `ev6_relief_markus` `ev6_corridor_end` | `p4_hammer_lent` `p4_loren_sent` `p4_markus_sent` `p4_corridor_out` | w76 t40 F46 |
| 276–278 | 식힘방 · tonight | candle, Rook, the fallen door: the way back up stays open | — | — | `ev6_cool` `ev6_cool_door` | `p4_cool_open` | w30 t5 F0 |
| 278–288 | 용광로의 닻 · tonight — **Bran** at the end | the seventh stroke does not fall; the clasp opens when a shield takes the charge; the handover; three charges; the bare face | N8: 돌진과 목가리개 (@278.5) · N9: 새벽 서약 (@286) | @278.5–287 `captain` 1 가레스 | `ev6_captain` `ev6_clasp_open` `ev6_captain_2` `ev6_handover` `ev6_dawn` `ev6_gareth_kneel` | `p4_gareth_knelt` | w20 t55 F270 |
| 288–293 | 용광로의 닻 · 1697 → tonight | **X4**: Osvin alone at the rope; the door; the player answers the oath; tonight Bran answers with the hammer | — | @288.8–290.5 `door_dead` 8 plague dead | `ev6_gareth_sent` `ev6_anchor_cross` `ev6_anchor_past` `ev6_answer` `ev6_oath` `ev6_anchor_back` `ev6_anchor_home` | `p4_gareth_sent` `p4_osvin_rung` `p4_forge_rung` `p4_bran_joined` | w24 t68 F38 |
| 293–296 | 서쪽 들길 · tonight | both callers, the great blow full, the dead on their way to the village | — | @293.5–295.5 `road_dead` 6 skeleton + 4 plague dead + 1 grave armour | `ev6_road_dead` `ev6_road_clear` | — | w22 t12 F34 |
| 296–300 | 대장간 · 흑묘 여관 · tonight | the hammer comes home and rings once; five bowls; the player stands on Bran's post; the card | — | — | `ev6_hammer` `ev6_inn_door` `ev6_inn_night` `ev6_post` | `p4_hammer_home` `p4_inn_night_2` | w40 t76 F0 |

Sum by hand: walking 810 s, talk and film 644 s, fights 716 s = **36 minutes** at best speed; with looking about, falls and the candle about 45; a first visit about 70. (The table is written by adding up lines, films and aims; to be measured in round 5.)

### 2.1 How the table passes

- Nine new things in 90 minutes: 안개가 걷힌다 · 사슬 갈고리 · 민다 · 검은 쇠, 달아오른 쇠 · 브란을 부른다, 교대 · 해 무늬 · 브란으로 걷는다 · 돌진과 목가리개 · 새벽 서약. The nearest two lie 5.5 minutes apart and in different places. The beating of hot iron (@244), the letting go (@266), the grates and the still fire are one-time acts with a button the player already knows; none of them comes back as a rule he must keep.
- The longest stretch without a fight is the last one, 4.5 story minutes (smithy, inn). Inside the fortress the only silence is 266–268, after the chain is gone: on purpose.
- Every problem is met tonight first: the ditch (221) → the slab (226); the gate that nothing holds (236) → the seat (241); the captain's shut armour (seen 235, told 243) → the clasp (246); the fire that never stops for breath (257) → the chain (265); the mute anchor bell (288) → Osvin's ring (291).

### 2.2 Sign, answer, trace

| rule | SIGN before it | ANSWER while it acts | TRACE after it |
|---|---|---|---|
| fog that parts | violet fog stands like a wall across the road; its rim turns amber when the lantern would reach it | her light pushes a round room of clear air r 260 open in 0.4 s; the fog rolls at the rim | the bank stays thin at knee height; the road behind him stays open |
| the lean on the slab | bell mark on the side to push; fresh drag marks point to the ditch; when he touches it the hands go up | 0.6 s of leaning with a grinding that rises, then it slides by itself 0.9 s | tonight: the same slab, moss, a crack, a worn path over it |
| black and glowing iron | the iron is black; a red seam runs along the plates 0.6 s before a strike | black: dull clang, sparks, plates shake, 40 %. Glowing: bright ring, drops of iron fly, 130 % | glowing iron fades over 0.9 s; drops cool on the floor for 4 s |
| the still fire | red flame that does not flicker, no sound near it, no heat haze | a short ring: colour runs from red to gold, it moves, burns down in 1.4 s | black soot in the shape of the flame |
| the chain hook | a whistle, then a thin red line on the floor 0.8 s, the smith's arm draws back | on the guard: clang, chain falls slack, the smith is empty-handed 2 s. On a blow: he flies in with his own blow. On the hunter: hauled 160 px | the hook lies on the floor until he has reeled it in (1.4 s) |
| the relief | the felled brother kneels, both hands on his weapon, embers low; the button shows Bran and 「교대」 | Bran lays a fist on the breast, says the name; the embers go out from the feet up | the armour stands empty at the post; one silver plate turns; the anvil strikes one less, from that very round on |
| the sun marks | a half sun inlaid in the floor, dull; it glows when Bran could reach it | he stands on it, shield down, and the thing it moves moves | it stays warm gold while he stands; a latched thing stays open for good |
| the wheel | a small second face at the button's rim | held 0.3 s: two half discs, the world at 0.35 speed | the chosen face stays on the button |
| the breathing fire | the wall lamps go flat and thin 0.5 s before, a low breath in | 1.6 s of fire across the corridor; on a shield it splits left and right of the man | 1.4 s of dark smoke; the floor glows where it was |
| the charge | the captain scrapes the axe on the floor twice; a red lane lies on the floor 1.1 s | shield and shoulder meet, both slide, a held note rises | two grooves in the floor for the rest of the fight |
| the clasp | a black square on the breast of the collar; tonight a hair of light runs round it when a charge has begun | it springs open: a clear high bell note, fire shines out of the collar, 150 % | shuts with a click; a red mark on his bar shows how much was won |
| the dawn wall | five rays on the shield burn, the sun on the pad is whole | §7.4 | a gold line stays in the floor 8 s |

---

## 3. The crossings

Keeping rules (GDD): iron rusts unless it is oiled · wood burns, and this fortress has burnt twice · stone keeps · what a man says can be lost, what is written in stone or done with the hands stays · nobody can be told his future; a thing may be **shown**.

| | where, bell | why he must | what he does that night | what stands there a hundred years later | cost |
|---|---|---|---|---|---|
| **X1** 212 → | yard bell, `west` | the bridge over the ditch was timber and has burnt twice; a running jump carries 250, the ditch is 300 | saves the cart with the bridge stone at the ranch, leans the slab over the ditch with Osvin | the slab, mossy and cracked, still carries | 230 s |
| **X2** | upper bell, `forge` | Bran holds the side gate with his back; if he lets go, he is outside again. And the captain's armour opens nowhere | kills what keeps Osvin from his work, leans the squared stone under the gate; beats the new clasp into the collar | the gate rests on the stone: Bran's hands are free, and he **sat there as a squire**. The collar opens from the front | 245 s |
| **X3** | upper bell | the red still chain keeps the bellows open: fire without a pause; nobody can cut what stands still | guards Hadwin I for three strokes; holds him on the whip; lets go; opens the pot | the cut chain hangs over the fallen floor (a whip ring); the fire breathes and can be walked; the hammer is in his belt | 260 s |
| **X4** | anchor bell | tonight's bell is mute: nobody rang it that night | holds the door, answers the oath; Osvin rings | the rope still swings when he is back; a stone: 「오스빈. 교대가 올 때까지.」 | 110 s |

**Checked for paradox.** (1) The book already says "taken by a burning chain" before he crosses: the line is written at 210, his deed gives its cause, not its fact. (2) The hammer leaves 1697 in his belt and is the same iron tonight: it never aged, so it shines; Hadwin sees that. (3) The pot shown in 1697 is tonight's pot; Hadwin I's **own** new pot stands on the hearth in 1697 with a sharp stamp; Osvin sends that one to the son: so it is the pot Hadwin has. (4) Bran does not remember the talk under the gate: tonight changed, and he greets a stranger (「처음 뵙겠소.」). The hunter alone remembers. (5) The captains hand the armour down; the clasp was in it when Gareth took it over. He never knew what it was for, and the thing would not open for himself: it opens only from the front, by a blow. (6) The iron clasp did not rust because Osvin wrote down that every captain oils it. (7) The chain was cut that night in every version of tonight **after** X3; before X3 the player has only seen the fortress in which the smith died before the third stroke. (8) Gareth, Loren and the others are never seen in 1697; Osvin's burnt brothers of 1687 are not named.

---

## 4. The places

### 4.1 `west` — 「불탄 목장」 tonight, 「서쪽 목장」 that night (room `field`, 1500 × 2900, 7 screens)

```
 z 2900 ┌───────────────────────────────┐
        │  burnt keep (backdrop)  ▓▓▓▓  │  stair ↓ to forge (x 1180, z 2820)
        │  YARD, far side   [l15 wall]  │  floor +120
 z 2700 │═══════ ditch 300 wide ════════│  slab lies x 700–860
 z 2400 │  YARD, near side  ♪yard_bell  │  fence stones, hoist
 z 2000 └──────┐  SLOPE  ┌─────────────┘  x 500–1000, 0 → +120
 z 1500 ┌──────┘         └─────────────┐
        │  RANCH: stalls W · yard · Greta's gate E · ♪ranch_bell · † candle │
 z  700 └──────┐  ROAD   ┌─────────────┘  x 350–1150, two fog banks z 260, z 480
 z    0        └── to Eshville ─┘
```

| section | size (x, z) | tonight: colour · light · great thing | that night: colour · light · great thing |
|---|---|---|---|
| `road` | 350–1150 × 0–700 | ash violet · the lantern and nothing else · the fog wall | wheat gold · low sun lamps on posts · a milestone with the half sun |
| `ranch` | 0–1500 × 700–1500 | ash grey · embers inside black beams · the stable's bare ribs against the moon | honey · six stable lamps · the long roof with forty stalls |
| `slope` | 500–1000 × 1500–2000 | soot · red moon · burnt palisade like teeth | pale stone dust · lamps on ropes · carts on the way up |
| `yard` | 0–1500 × 2000–2900 | cold blue-black · the glow out of the forge stair · the broken tower | pale new stone · one lamp for one man · the half-built tower, scaffold |

- **Walls.** The west and east sides are hedge and stone wall 90 high; the north ends at the keep (backdrop fold). The camera looks north; nothing taller than 120 stands south of a talk spot. The ranch opens to the road in the south at x 600–850 and to the slope in the north at x 620–880. The yard opens to the slope in the south (gate without doors) and to the forge in the north-east (stair).
- **The ditch** z 2400–2700 is a drop: a fall costs 8 and puts him back on the near edge (hunter's rule for pits). Deep enough to be black (−260). **The only way over is the slab.** The jump must fail by at least 40 px in every state: a line in `reach.js`.
- **Where foes wake.** `road_bones` in the first bank z 260 · `road_ghosts` z 480 · `ranch_chain` out of the burnt stable x 420 z 1300 · `cart_corpses` round the cart x 720 z 1050 · `yard_smiths` x 420 z 2790 and x 1050 z 2830 · `road_dead` z 200–500 (tonight, after `p4_bran_joined`; the fence gap has the sun mark `road_gate`, x 1010 z 330).
- **Talk spots** (260 free floor south of each): Greta x 980 z 1180 · carter x 780 z 1080 · Osvin at the ditch x 620 z 2340 · Sera and Bran on the road x 740 z 420.
- **Candle** ranch x 430 z 860, both nights. **Way bells** ranch x 300 z 900, yard x 300 z 2180: both also travel.
- **Props, rough triangles.** Tonight: charred stable ribs 6 × 900 · burnt cart 1,400 · trough 220 · wire fence 40 posts × 60 · hayricks as ash heaps 3 × 180 · broken tower 5,200 · palisade 24 × 90 · hoist wreck 1,100 · cobbles and tufts (baked). That night: stable with roof 7,400 · six stalls 6 × 420 · two horses from `beam` and cloth are **not** built: horses are heard behind stall doors · hay cart 1,900 · stone blocks 20 × 60 · scaffold 2,600 · hoist 1,300. Aim 52,000 a view, stop at 60,000.

### 4.2 `forge` — 「지하 대장간」 (room `hall`, chunks; 11 screens tonight, 6 that night)

```
            x100      800 900        1600 1900   2600 2700  3100
 z 2700                  ┌──────────────────┐     ┌────┐ │  │
                         │  R7 용광로의 닻     │door │ R6 │←┤R5│ z 2400
                         │  floor −300       │◄────┤−300│ │↑ │
                         │  anvil · furnace  │     └─┬──┘ │↑ │ fire vents at
 z 1500                  └───────rail────────┘  stair│up  │↑ │ z 900 1250 1700 2150
 z 1400 ┌──────────┐still┌──────────┐ hole ┌────┴─────┐   │↑ │
        │R1 당번방   │fire │R2 위층 서쪽│ 300  │R2 위층 동쪽│──►│  │
 z  900 │roster    ├─────┤♪hub_bell │ ring │ rail +60  │   └──┘ z 700
 z  750 └──┬stair──┘     └──┬───────┘      └────▲─────┘
                            │ passage            │
 z  500          ┌──────────┴──┐ ▣gate  ┌────────┴──────┐
                 │ R3 샛문       │──────►│ R4 저울방       │
 z  100          └─────────────┘       └───────────────┘
```

| room | box (x, z), floor | doors, and what opens them | tonight: colour · light · great thing | that night |
|---|---|---|---|---|
| **R1** 당번방 `guard` | 100–800 × 750–1400, 0 | S stair from the yard · E to R2: the still fire (short bell) | rust brown · the red still fire · the roster stone, seven silver plates | bunks, a table for forty, one cup |
| **R2** 위층 서쪽 `hub` | 900–1600 × 900–1400, 0 | W R1 · S passage to R3 · E the hole, 300 wide (a fall costs 8 and puts him back; whip ring over its middle after X3) · N rail, view down into R7 | black iron · red light from below on the ceiling · the captain at the anvil | copper light · the great stair down to R7 (x 900–1100, fallen tonight) |
| **R3** 샛문 `sidegate` | 900–1550 × 100–500, 0 | N passage to R2 · N-E the falling gate (x 1250–1500, facing the camera) → passage → R4 | cold grey stone · moon through a shaft · the gate on a man's back | whitewashed · one lantern · the new gate, the squared stone |
| **R4** 저울방 `scale` | 1650–2350 × 100–800, 0 | W from R3: locked, 롤프's key (`p4_rolf_sent`) · N the scale door: both sun plates | verdigris · two lamps on the beams · an iron balance as wide as the room | not entered |
| **R2** 위층 동쪽 `rail` | 1900–2600 × 900–1400, +60 | S from R4 · W a fallen floor plate slopes over the hole's south edge (z 920–1040) and ends 90 above `hub`: he runs down and drops, nobody climbs it · E mouth of R5 · N stair down to R6 (its door) | soot · the corridor's glare · the red still chain on the bellows | not entered |
| **R5** 불길 회랑 `corridor` | 2700–3100 × 700–2400, 0 → −300 | W from the rail · N-W to R6 | orange on black · the fire itself · the end valve, a wheel as high as a man | not entered |
| **R6** 식힘방 `cooling` | 2200–2650 × 1700–2400, −300 | E from R5 · S fallen door → stair → rail (Bran's sun mark) · W to R7 | blue steam · quench basins that shine from below · forty swords hung to cool | not entered |
| **R7** 용광로의 닻 `furnace` | 900–2100 × 1500–2700, −300 | E from R6 (shuts behind him until the captain is sent) | black and one red · the furnace mouth · the anchor bell over the anvil in chains | orange and loud · the furnace · the anchor bell, taut with the count's chain |

- **Heights.** Three levels: +60 rail, 0, −300. The view from `hub` over the rail needs R7 drawn from above at 30°: its foreground chunk stands in the same picture. That view gets a list of its own (floor, anvil, bell, captain; no small props) of at most 14,000.
- **Openings to the camera.** Every room has its south wall cut to 40 px. The falling gate, the scale door, R6's door and the furnace mouth face south.
- **R2's falling grates** stand one behind the other in the passage between hub and R3 (`grates` in §9): up 1.6 s, warning 0.8 s (dust, a groan), down 1.2 s; one under the grate takes 12 and is set back. One lane beside each is free: they are a rhythm, never a wall. That night they hang still.
- **R7, the arena.** 1000 × 900 free floor round the anvil (150 × 90, breaks a charge like the pillars). Four pillars at x 1080 and 1920, z 1680 and 2480 (r 46). Half suns `arena_n` (1500, 2380) and `arena_s` (1500, 1760). In part II the rim (90 px all round) burns: 6 a second, a gold edge 1 s before.
- **Where foes wake.** `post_rolf` before the roster x 450 z 1180 · `gate_rush` out of the passage, 2 of 12 always at Bran · `post_twins` x 1900 and 2100 z 430 · `post_bern` at the rail x 2300 z 1330 (smith x 2080 z 960) · `post_loren` corridor z 1500 · `post_markus` niche z 1930 · that night: `side_corpses` round Osvin · `stair_armor` landing x 1000 z 1430 · `forge_corpses` and `chain_waves` doors x 900 z 2300, x 2100 z 2000 · `door_dead` door x 2100 z 2000.
- **Talk spots:** R3 before the gate x 1370 z 230 · rail x 2480 z 1000 · R6 shop x 2320 z 1960 · R7 anvil south x 1500 z 1840, anchor rope x 1700 z 2300.
- **Candles:** R2 hub (both nights) and R6. **Shop:** Rook in R6, goods and prices as in piece 2, nothing new. **Bells:** hub bell (crosses), anchor bell.
- **Props, rough triangles.** Roster stone 900 · seven plates 7 × 24 · bunks 8 × 160 · table 300 · grates 3 × 340 · side gate 1,100 · squared stone 60 · balance 2,400 · sun plates 2 × 220 · rail 60 posts × 40 · bellows 1,600 · vents 8 × 180 · valve 700 · basins 3 × 260 · hanging swords 40 × 34 · anvil 420 · furnace 4,800 · anchor bell 1,900 · count's chain (rope kind `chain`) 40 links × 48 · pillars 4 × 380 · niches with half suns 6 × 260. Aim 50,000 a view, R7 at most 46,000 (Gareth 2.4 m, Bran, the hunter and the great blow stand in it).

### 4.3 Eshville and the inn

`stable_now` / `stable_past` behind the west exit are not used any more: the exit row `to_west` (x −60…−10, z 110…240) leads to `west_now` / `west_past` once `p4_open` stands; without it, it stays as it is (`not_built`, 「성문 밖」). It is shut until `p4_pot_given` (`shutIf`, notice `pot_first`). In 1697 from `p4_open` on Hadwin I is not at his street forge: his row and the hot spot `smithy_door` stand only while `!p4_open`; his son stands there (talk `smith_son.smithy`) and no hammer is heard. If the errand of the grip (`whip_left`) was never done, the son takes it (`ev6_son_order`), so chapter 4 stays open. The inn gets a fifth bowl and a fifth chair, empty: its man stands inside by the door, and his place is a box 90 × 60 (trigger `bran_post`).

### 4.4 Bell marks (5 of at most 8)

| mark | verb | sees tonight |
|---|---|---|
| `slab` | 민다 | the stone bridge |
| `seat` | 받친다 | the gate on its stone, Bran sitting |
| `clasp` | 벼린다 | the clasp on Gareth's collar |
| `count_chain` | 끊는다 | the hanging chain, the breathing fire |
| `anchor_forge` | 답한다 | Osvin's stone, the bell that rings |

---

## 5. The people and the foes

### 5.1 People

| who | height, look at 80 px | where | voice |
|---|---|---|---|
| **브란** `bran`, 26 | 1.88 m; bare head, copper beard, cobalt with a half sun, big closed steel fists; the shield is as wide as he is | gate, sun marks, corridor, arena, inn door | 하오체, short, low. 합쇼체 only to his captain. A long breath before every 「교대요」 |
| **가레스** `gareth` | 2.40 m; horned helm, crimson over black, an axe as long as the hunter | R7 | 해라체, slow. Bare-faced he is an old tired man and speaks softly |
| **오스빈** `osvin`, 70 | 1.76 m; bald, long white beard, faded blue, keys, one steel knee | yard and forge, that night | 하게체, dry and kind |
| **하드윈 1세** `hadwin1` | as built; the hammer never leaves his hand | R7, that night | 하오체, 「허,」, bills in advance |
| **하드윈** `hadwin` | as built | his forge | 하오체, 「…」 first |
| **그레타** `greta`, 60 | 1.72 m; wide torn hat, silver braid, rust scarf, split skirt; a hay fork as a staff | ranch gate, tonight | brisk 반말 |
| 수레꾼 / 하드윈의 아들 | the built townsman in two tints | ranch / street forge, that night | polite |
| 세라, 마르타, 엘리제, 알베르토, 로크 | as built | — | as built |

Greta says one line about ten years ago and none about her horse. Nobody explains the hunter's wound, the reaper or the count.

### 5.2 The six brothers (`KINDS.ember_knight`, one body, six things in the hand)

Roster stone: name, post, and the one line under it.

| flag, order | name | in the hand | his manner | the line on the roster | relieved |
|---|---|---|---|---|---|
| `p4_rolf_sent` · 6 left | **롤프** | halberd `w_watch_halberd` 1.9 m | keeps facing his wall; long straight thrust, turns slowly | 「졸면 노래를 부른다.」 | R1 |
| `p4_ian_sent` · 5 | **이안** | straight blade `w_scale_blade` | strikes only while 디트 covers | 「동생보다 일각 먼저 온다.」 | R4 |
| `p4_dit_sent` · 4 | **디트** | tower shield `w_scale_shield` | covers 이안, pushes; **cannot be brought to his knees while 이안 stands**; alone he goes mad with blows | 「형보다 늦게 간 적이 없다.」 | R4 |
| `p4_bern_sent` · 3 | **베른** | coal shovel `w_coal_shovel` | throws coals from the rail (two marks r 60, 0.7 s), then the shovel's edge | 「불을 재우는 법을 안다.」 | rail |
| `p4_loren_sent` · 2 | **로렌** | long spear `w_long_spear` | charges first, thinks later | 「늘 먼저 뛴다.」 | R5 |
| `p4_markus_sent` · 1 | **마커스** | flanged mace `w_flanged_mace` | does not move until Bran is near; three slow blows | 「꼬마를 업고 다닌다.」 | R5 |
| (the anvil itself) | **브란** | — | — | 「샛문. 가장 어리다.」 | R7 |

The lines under the names are read one by one on the stone (`ev6_roster` reads the names; the seven lines are the page of the stone in the chronicle screen, talk `roster.lines`).

**The relief as a rule.** At 0 health a brother kneels for 8 s (`kneelRelief`). Bran called within 200 of him goes to him, costs a cell but no rest, and says it: 1.6 s, foes near him stand off, he cannot be struck. Missed: the brother rises with a third of his health and will kneel again. **A brother counts as beaten for `group.clear` only when he is relieved** (before `p4_bran_free`: when he turns back to his post); `post_bern` is clear when the smith has fallen too. Before `p4_bran_free` he rises after 3 s, walks back to his post, faces his wall and lets the hunter pass. Relieved armours stay standing, empty, in every later state.

### 5.3 Foe numbers (at 보통; *first guess*, to be measured)

| foe | health | speed | attack | wind-up → strike → recover | reach | damage · guard | answer |
|---|---|---|---|---|---|---|---|
| **불씨 기사** | 150; black iron takes 40 %, glowing 130 % | 95 | blow | 0.60 (the seam runs red) → 0.12 → 0.90 (still glowing) | 100 (halberd, spear 150) | 12 · block, parry | parry or step aside, then strike while he glows |
| | | | push (디트) | 0.45 → 0.12 → 0.6 | 70 | 6, thrown 120 · block | go round; the bell turns him |
| | | | coals (베른) | 0.70 → burst → 0.8 | mark r 60 × 2, to 420 | 8 · no guard | step out; the shield stops them |
| | | | run (로렌) | 0.70 → 0.5 s at 520 → 0.9 | 380 | 14 · block, Bran breaks it | aside; Bran in the way |
| | | | also glows 2.0 s from: a parry, a ring of the bell, Bran's landing, a run into a wall | | | | |
| **사슬 대장장이** | 320 | 70 | hook (his bought throw, `chain_throw`) | 0.80 (red line on the floor) → 0.18 → 1.4 | 300 × 36 | 10 and hauled 160 · block, parry, Bran hauls **him** | §2.2 |
| | | | hammer | 0.70 → 0.14 → 0.7 | 90 | 15 · block, parry | parry |
| | | | stamp (only if he has been empty-handed) | 0.55 → 0.1 → 0.6 | mark r 80 | 8 · jump | jump |
| skeleton_soldier 110 · plague_corpse 112 · skeleton_mage 42 · grave_ghost 46 · bat · gravekeeper_armor 520 | as built | | | | | | |

Two smiths never have both hooks in the air (a shared token). A brother struck on black iron always answers on the screen: sparks, clang, the plates shake, a small step back. **Never nothing.** No floor mark under 0.45 s after the difficulty's factor.

### 5.4 Looks in play

The brothers have no face, only embers behind the nasal. When relieved the light goes out from feet to helm and the armour settles 2 cm: one clear sigh. They do not fall apart. Corpses of 1697 come only from outside the walls; Osvin's own dead are never fought.

### 5.5 The fights

| group | where · when | who | how they come | aim (s) |
|---|---|---|---|---|
| `road_bones` | `west_now` · 214 | 4 skeleton | they stand up in the cleared fog, 2 and 2 | 12 |
| `road_ghosts` | `west_now` · 216 | 3 grave ghost | from outside the light, one by one | 11 |
| `ranch_chain` | `west_now` · 219.5 | 1 사슬 대장장이 | whistle, red line, then he walks out of the smoke | 16 |
| `cart_corpses` | `west_past` · 223.2 | 7 plague dead | 4 round the cart; 3 over the fence when two are left | 26 |
| `yard_smiths` | `west_now` · 228.5 | 2 사슬 대장장이 | one before him, one from the wall 4 s later; never two hooks in the air | 26 |
| `post_rolf` | `forge_now` · 232 | 1 불씨 기사 | turns his head from the wall; kneels at 0 and goes back to his post | 14 |
| `gate_rush` | `forge_now` · 236.5 | 7 skeleton + 1 mage + 4 bat | 3; then 2 and 4 bats; then 2 and the mage; one of each wave goes for Bran | 45 |
| `side_corpses` | `forge_past` · 240 | 4 plague dead | 2 out of the coal passage, 2 behind | 14 |
| `stair_armor` | `forge_past` · 242 | 1 grave armour | stands on the landing | 28 |
| `forge_corpses` | `forge_past` · 244 | 5 plague dead | 2 after the first blow, 3 after the second; the fire waits while he fights | 18 |
| `rolf_again` | `forge_now` · 249 | 1 불씨 기사 | at his post, awake at once | 9 |
| `post_twins` | `forge_now` · 252 | 2 불씨 기사 | back to back; one strikes, the other covers | 28 |
| `post_bern` | `forge_now` · 257.5 | 1 불씨 기사 + 1 사슬 대장장이 | he throws coals from the rail; the smith comes when he is hit first | 26 |
| `chain_waves` | `forge_past` · 260.8 | 6 plague dead + 2 사슬 대장장이 | 4 corpses; 2 and a smith; the second smith; each wave ends with a stroke | 55 |
| `gap_bats` | `forge_now` · 268.3 | 5 bat | out of the hole under the hanging chain | 8 |
| `corridor_bones` | `forge_now` · 271 | 5 skeleton | in a row before the shield: they ride it to the wall | 10 |
| `post_loren` | `forge_now` · 272 | 1 불씨 기사 | charges at first sight | 14 |
| `post_markus` | `forge_now` · 274 | 1 불씨 기사 | stands still in the deepest niche until Bran is 260 px away | 14 |
| `captain` | `forge_now` · 278.5 | 1 가레스 | the boss (section 6) | 270 |
| `door_dead` | `forge_past` · 288.8 | 8 plague dead | 3, 3, 2 through one door while Osvin frees the rope | 38 |
| `road_dead` | `west_now` · 293.5 | 6 skeleton + 4 plague dead + 1 grave armour | 6 on the road; 4 through the fence; the armour last | 34 |

Aims over the chapter at 보통: beginner falls 3–8 times, usual 0–3, good 0–1. The aims of the groups with 26 s and more are holds or waves (`balance.hold`).

### 5.6 Who stands where, and when

| person | area, place | from → until |
|---|---|---|
| 알베르토 with the book | `eshville_now`, inn door | only in `ev6_open` |
| 그레타 | `west_now`, ranch gate; `eshville_now`, by the west gate | from the start; at the gate from `p4_bran_joined` on |
| 수레꾼 | `west_past`, by the cart; at the hoist | until `ev6_cart_clear`; then the yard |
| 오스빈 | `west_past` ditch → `forge_past` gate → `forge_past` anvil → anchor rope | `p4_slab_over` · `p4_seat_stone` · `p4_gareth_sent`; he is seen in one place only |
| 하드윈 1세 | `forge_past`, anvil (never in the street from `p4_open`) | until `p4_chain_cut` |
| 하드윈의 아들 | `eshville_past`, street forge | `p4_open` → `p4_chain_cut` |
| 브란, holding the gate | `forge_now` R3 | until `p4_seat_stone` |
| 브란, seated | `forge_now` R3 | `p4_seat_stone` → end of `ev6_bran_seat` |
| 브란, walking with him | not drawn as a person; he waits by the doors: R4 north door, corridor mouth (from `p4_bern_sent`), R6 door to R7 | he is hidden while called or played, and steps back to the nearest of these when his time is over and the hunter is within 500 |
| 브란 | `west_now` road, `eshville_now` smithy, `inn_now` door | `p4_bran_joined` → `p4_inn_night_2`; afterwards by day-to-day place: before the inn door, `eshville_now` |
| 세라 | as in piece 2; on the road of `west_now` she steps out of the light when called | — |
| 로크 | `forge_now` R6 | from `p4_corridor_out` |

---

## 6. The boss sheet — 가레스 (`KINDS.gareth`, `AI.gareth`, new file `src/v2/play/gareth.js`; the shape of PLAY_API §7)

GDD chapter 6, dungeon ③: the captain takes three charges on the shield and is relieved. He is not a beast. He counts, he waits, and he is glad.

**Health 5,200 (*first guess*), aim 240–300 s at 보통** (beginner about 330 with falls, good player 230). He wears the captains' armour: **clasp shut: every blow counts 45 %; clasp open: 150 %.** No blow fills his clasp; only a met charge opens it. Kneel and knell as the two queens.

| attack (`atk.id` · label) | clip | wind-up → strike → recover (s) | shape · floor mark | damage · guard | the player's answer |
|---|---|---|---|---|---|
| `cut` 큰 베기 | `shield_combo_a`, slowed | 0.65 → 0.16 → 0.60 | arc r 170, 200° | 16 · block, **parry** (reels 0.8) | parry, or step **in** behind the blade |
| `chop` 내려찍기 | `axe_chop` | 0.95 → 0.16 → **1.0, the axe sticks** | line 70 wide × 420, burns 1.2 s | 22, the fire 10 · breaks a guard | step aside, strike him at the stuck axe |
| `shoulder` 어깨치기 | `shield_push` | 0.45 → 0.14 → 0.55 | box 90 × 100 | 12, thrown 140 · block | one step back, or guard |
| `charge` 돌진 | `head_down_charge` (bought with Greta's skeleton) | **scrapes the axe twice: 1.10** → 760 px/s, to 900 → 0.9 | red lane 120 wide | 26 · breaks the hunter's guard · **parry** | below |
| `chain` 닻사슬 (II) | throw | 0.80 → 0.25 → 0.9 | red line 460 × 40 | 14 and hauled in front of a `cut` · block | guard, jump, or **Bran hauls**: Gareth falls to one knee 1.5 s |
| `anvil` 모루 치기 (II) | `axe_chop` on the anvil | 1.0 → two rings, 0.5 s apart → 0.7 | rings to r 420, 60 thick | 14 each · no guard | jump, jump; near the anvil there is no ring |

- **How the clasp opens** (`play.clasp`): Bran in the lane, called or on `arena_n` / `arena_s`: **open 4 s**; the captain run into a pillar or the anvil: 2 s; the hunter's parry of the charge (window 0.2 s): 1.5 s. While open, fire shines out of the collar, he staggers on the spot, blows ring bright. It snaps shut by itself. First blow on the shut iron: toast `clasp_shut`, once.
- **A part ends only after an opening.** His bar cannot pass 60 % and 25 % while no clasp has opened in that part; it stops there with a dull sound and he charges next.
- **Part I, 100–60 %:** `cut`, `chop`, `shoulder`, `charge` every fourth attack. Pauses 0.9 s. **Part II, 60–25 %:** first act is always `anvil`, alone; then `chain`; the rim burns; `charge` every third attack; pauses 0.7 s.
- **The handover, 25 %.** Films nothing away: `chop` begins, the hunter is knocked to a knee by the ring (no damage), the axe comes down, **a shield slides in under it**. 「카엘 공, 물러나 쉬시오. 여긴 내 근무요.」 The player is Bran in the same fight, the same second. The hunter sits against `arena_s`'s pillar and breathes.
- **Part III, Bran, three charges.** Between charges `cut` and `shoulder` at 0.85 pace, not more than two; every blocked blow gives a ray. ① **Hold and push back:** 「막기」 held in the lane; both slide 260 px and slow; the stick forward for 0.8 s and he throws him back: open 4 s. ② **Parry** 「맞받기」 or hold again: hammer on the back of the shield, the axe flies up: open 4 s. ③ **The dawn wall** when five rays burn (they do by now: block 1, parry 2; short of five, the third charge comes one round later); a held shield does it as well. A charge that hits him costs 26 and comes again; nothing is lost. Before the third charge is met his bar cannot pass 4 %.
- **The end.** At 4 % he kneels (`boss.phase kneel`); the film `bare_face`; the player is the hunter again; a long ring within 220 px sends him (`sent`). Left alone 12 s he only bows his head deeper: he does not rise again. Objective `send_captain` stands.
- **A fall.** After the first meeting the fight is not started by a beat: `ch.boss` holds it, and he wakes when the player steps through the door (as the bride). In I and II he keeps two thirds of what was taken (as the bride, `keep` 0.67, red 0.5). A fall in III starts III again at 25 % with three rays already on the shield. At the candle in R6 one line of Bran's (`ev6_retry`), the door is open, first blow within 12 s, no film twice.
- **What a beginner needs:** the red lane on the floor for 1.1 s, always; the button that shows 「방패」 glowing while the lane lies; if two charges were missed, Bran calls 「해 무늬요!」 (bubble, `talk:bran.sun`), and `arena_n` glows.
- **HUD.** `bossState()` gains `clasp: 0…1` (time left open), `part`, `rays`. The bar has a small square lock at its left end that opens.
- **The version without Bran played** (cut version, built first and always kept): at 25 % the same handover film, but the player stays the hunter; three charges, each to be met by Bran called (no cell needed, no rest): open 4 s each; the third time the wall of shields plays as a picture, 2.4 s. Banner `play_bran_boss`, lessons `bran_push` and `dawn_wall`, objective `bran_captain` are not shown.
- **Bots** (`play_bot`): `captainBot` calls Bran into the lane, wins 5 of 5 seeds inside the aim; `naiveBot` never gets under 60 % in 120 s; `branBot` ends III in 60–90 s.

---

## 7. Bran, the wheel, growth

### 7.1 Bran called

He lands **0.32 s after the touch**, shield first, between the hunter and the nearest foe that strikes, else the nearest foe within 260. Small foes within 150 fall, others stagger. He costs one cell (none on a sun mark for a door, none at a relief he was called to from a mark).

| level | from | stays | rests | the great blow he returns |
|---|---|---|---|---|
| 1 | `p4_bran_free` | 4.0 s | 5.0 s | wave r 180, the foe reels 2 s |
| 2 | `p4_bran_joined` | 4.5 | 4.5 | r 200 |
| 3 | `p4_inn_night_2` | 5.0 | 4.0 | r 220 |

While he stands he is solid for foes and shots, takes **one** great blow and gives it back; a chain that catches him is hauled in. On a half sun he stands without a clock until he is called elsewhere. Not in 1697 (toast `bran_past`: the button shows only what can be called). Fine points and the pick of the target: lane CALL's `play/ally.js` and round 0.

### 7.2 The wheel

A press acts at once on the face the button shows. **The button chooses by itself:** near a sun mark or a kneeling brother Bran, near fog, thorn, candle or glass Sera; a hook in reach goes first; else the last one called. Held to 0.3 s with two callers known: two half discs, Sera above, Bran left, the world at 0.35 for at most 1.6 s; slide, let go. Middle = cancel; the cell comes back. One caller: no wheel.

### 7.3 Bran played (corridor 5 min, Gareth's third part 1–2 min)

Runs 390 (the hunter 410). Damage as a share of the hunter's first blow (11).

| button | act | time, hit, next (s) | reach | damage |
|---|---|---|---|---|
| 공격 1 | hammer, short and hard | 0.38 · 0.11 · 0.25 | 96 | 1.25 |
| 공격 2 | the shield's edge, pushes | 0.36 · 0.09 · 0.23 | 84 | 1.0, push 90 |
| 공격 3 | hammer overhead, ring | 0.62 · 0.20 · free 0.48 | r 125 | 2.1 |
| 막기, a touch | shield up in 0.05; with the stick a surge | 150 px in 0.26 | front | first 0.2 = 맞받기, two rays |
| 막기, held | walks with the shield, no push-back | 300 px/s | front 150° | block: one ray |
| 막기 + 공격 | the ram: carries small foes to the wall | 330 px in 0.46 | 70 wide | 1.6, at a wall 2.4 |
| 점프 + 공격 | lands on the shield | hit at landing, 0.24 | r 130 | 1.7 |
| 버팀 (방패 단추) | plants the shield, foes turn to him | 0.25 + 1.5 | r 260 | — |
| 교대 (종 단추) | beside a kneeling brother: the relief; else hammer on shield | 0.35 | ring r 300 | 0.4, staggers |
| 필살기 | 새벽 서약 | 2.4 | 600 × 460 | §7.4 |

**Five rays** on the shield are his gauge: block 1, parry 2, a gust walked through 1; each ray +15 px/s held walk and +6 % ram. **Is he fun?** Three things carry it: the held walk through fire that breaks left and right of him; the ram with five skeletons on the shield; the hammer on the shield's back that throws a weapon up. If one of them does not make a tester smile in the hall, it is worked on before any room is dressed.

**The corridor.** One gust each 3 s (1.6 on, 1.4 off), lamps flat 0.5 s before. On the shield it costs nothing and lights a ray; he walks on at 170 inside it. Without the shield 14 a gust and he is pushed back 60. Four vents, three stretches of floor between them, one fight in each.

### 7.4 His great blow 「새벽 서약」, second by second

| s | picture | sound |
|---|---|---|
| 0.00 | every lamp in the view dies; only the embers in the foes stay. The camera drops to his hip, behind the shield | all beds stop |
| 0.20 | he sets the shield down. From its foot a thin gold line runs along the floor to left and right, 460 wide | the line: a drawn low string |
| 0.45–1.05 | six shields of light come down on the line one after another, each a little older in shape, each with a small half sun | six bell notes, rising, the last one missing its seventh |
| 1.10 | he leans. The seven go forward together, 600 px in 0.5 s, everything small is carried along | steps of many men, one step |
| 1.60 | behind the wall a half sun rises out of the floor, the first warm light of the chapter, long shadows run toward us | the held note opens to a chord |
| 1.95 | he is in the air with the hammer | silence 0.10 |
| 2.05 | the hammer falls: 0.12 s still, a ring of gold along the floor | the seventh note |
| 2.40 | the lamps come back one by one from the wall outward; the line stays 8 s | the beds return |

The white part may never cover more than a fifth of the picture; no flash over 0.08 s. **Fallback** (weak card, or the picture is not ready): the plant, one amber ring r 260, the bell chord.

### 7.5 Growth in this chapter

- **Altar candles:** +1 for the anchor bell (`p4_forge_rung`), +1 for the hammer brought home (`p4_hammer_home`).
- **Cells:** 4 now, cap 5 as in piece 2; this chapter adds none (its two way bells travel; they are not counted in `roadBells`).
- **Temper:** nothing new; `whip_tempered` can still be earned at the street forge.
- **Bran:** level 2 at the anchor, level 3 at the inn night.
- **Shop:** Rook in R6: 치료제 20, 종 기름 12, 길잡이 초 8, words as built.

---

## 8. The story beats

### 8.1 The sequences (87; ids `ev6_*`)

Forms as in PIECE2 §8.1. `on` uses the names of DATA_FORMAT; `play.<x>` are the rules' events with one plain object. Once each unless the row says "not once". `gotoArea` and `bellCross` are always last. A scene at a bell starts on `section.enter`. "wakes" = the group stands up after the last line. Films and camera wishes: §8.4 and `shots`. Objectives, notices, lessons by id: §9.

| # | id | min | on · condition | where | who speaks | what happens | flags |
|---|---|---|---|---|---|---|---|
| 1 | `ev6_open` | 210 | `area.enter` `{ area: 'eshville_now' }` · `inn_night_1`, `!p4_open` | the inn door, tonight | Alberto, the hunter | strip `ch5`; before a word: seven far anvil strokes, a pause, seven again; Alberto stands there with the open book (put down for the scene); chronicle `chained_smith` (its upper half, the written line); objective `see_hadwin`; save | `p4_open` |
| 2 | `ev6_open_card` | 210 | `card.closed` `{ id: 'r2' }` · `!p4_open` | inn | — | objective `leave_inn` | — |
| 3 | `ev6_waits` | any | `area.enter` · `inn_night_1`, `!p4_open`, `!area:eshville_now` · not once | wherever he saved | — | toast `anvil_far`; objective `leave_inn` | — |
| 4 | `ev6_pot` | 212 | `interact` `{ event: 'shop.smithy' }` · `era:now`, `p4_open`, `!p4_pot_given` | the forge, tonight | Hadwin, the hunter | gives `ember_pot`; close picture: a worn stamp on the lid, coals through the slits; objective `to_west`; the west gate opens; save | `p4_pot_given` |
| 5 | `ev6_talk_elise` | any | `talk` `{ talk: 'elise.promise' }` · `p4_open`, `!p4_bran_joined` | Eshville tonight | Elise | the bell's letter `ditch` (list of the map) | — |
| 6 | `ev6_talk_alberto` | any | `talk` `{ talk: 'alberto.church' }` · `p4_open`, `!p4_bran_joined` | the church | Alberto | one look away | — |
| 7 | `ev6_son_order` | any | `talk` `{ talk: 'smith_son.smithy' }` · `p4_open`, `!whip_left` | the forge, 1697 | the smith's son | the grip errand of chapter 4, taken by the son (Hadwin I is at the fort from `p4_open` on); toast `order_left` (exists) | `whip_left` |
| 8 | `ev6_road` | 213 | `area.enter` `{ area: 'west_now' }` · `!done:ev6_road` | the fog road | the hunter (inner) | area banner; the road ends in a wall of violet fog; lesson `fog_part`; objective `to_ranch` | — |
| 9 | `ev6_fog` | 214 | `play.light` `{ kind: 'fog', group: 'road' }` | the fog road | Sera | a room of clear air opens round her light; bones stand up in it; wakes `road_bones` | — |
| 10 | `ev6_road_ghosts` | 216 | `trigger` `{ event: 'road.ghosts' }` | the second bank of fog | — | they circle outside the light and come in one by one; wakes `road_ghosts` | — |
| 11 | `ev6_greta` | 218 | `section.enter` `{ id: 'ranch' }` · `era:now` | the burnt ranch | Greta, the hunter | iron groans far off, once every breath (Bran's gate); objective `to_fort`; save | — |
| 12 | `ev6_chain_first` | 219.5 | `trigger` `{ event: 'ranch.chain' }` | the ranch yard | — | a chain whistles before he is seen; a red line on the ground; lesson `chain_hook`; wakes `ranch_chain` | — |
| 13 | `ev6_chain_clear` | 220.5 | `group.clear` `{ group: 'ranch_chain' }` | the ranch yard | Greta | the slope is free | — |
| 14 | `ev6_ditch` | 221.5 | `trigger` `{ event: 'yard.ditch' }` · `era:now`, `!p4_slab_over` | the fort yard, near side | the hunter (inner) | *film* `ditch_gap`; objective `yard_to_past`; save | — |
| 15 | `ev6_osvin` | 222 | `section.enter` `{ id: 'yard' }` · `era:past`, `!p4_slab_over` | the fort yard, 1697 | Osvin, the hunter | one lamp in a yard built for forty; objective `save_cart` | — |
| 16 | `ev6_cart` | 223 | `trigger` `{ event: 'cart.near' }` · `era:past`, `done:ev6_osvin`, `!p4_slab_over` | the ranch, 1697 | the carter | honey lamps, horses pull at their ropes; wakes `cart_corpses` | — |
| 17 | `ev6_cart_clear` | 225 | `group.clear` `{ group: 'cart_corpses' }` | the ranch, 1697 | the carter | the cart rolls up the slope behind the cut; objective `back_to_osvin` | — |
| 18 | `ev6_slab_ready` | 226 | `trigger` `{ event: 'slab.near' }` · `done:ev6_cart_clear`, `!p4_slab_over` | the ditch, 1697 | Osvin | lesson `lean`; objective `lean_slab` | — |
| 19 | `ev6_slab` | 226.6 | `play.lean` `{ id: 'slab' }` | the ditch, 1697 | Osvin, the hunter | the slab drops home: thud, dust; toast `slab_home`; chronicle `ditch_stone`; objective `yard_back`; save | `p4_slab_over` |
| 20 | `ev6_yard_now` | 228 | `section.enter` `{ id: 'yard' }` · `era:now`, `p4_slab_over` | the fort yard, tonight | — | banner `slab_changed`; two whistles in the smoke; wakes `yard_smiths`; objective `to_forge` | — |
| 21 | `ev6_yard_clear` | 230.5 | `group.clear` `{ group: 'yard_smiths' }` | the fort yard, tonight | — | the wall beside the stair lights up under the falling ash (the letter); save | — |
| 22 | `ev6_wall_letter` | 230.6 | `interact` `{ event: 'sign.wall' }` | the fort wall | the wall | chronicle `last_watch` | — |
| 23 | `ev6_forge_enter` | 231 | `area.enter` `{ area: 'forge_now' }` · `!done:ev6_forge_enter` | the stair down | — | area banner; the seven strokes are near now: dust jumps from the beams with each | — |
| 24 | `ev6_rolf` | 232 | `trigger` `{ event: 'post.rolf' }` | 당번방 | the hunter (inner) | he turns his head first; the iron is black; lesson `iron_glow`; wakes `post_rolf` | — |
| 25 | `ev6_rolf_up` | 233.5 | `group.clear` `{ group: 'post_rolf' }` | 당번방 | the hunter (inner) | he kneels, rises, goes back to his post, faces the wall again and lets him pass | — |
| 26 | `ev6_roster` | 234 | `interact` `{ event: 'sign.roster' }` | the roster stone | the stone, the hunter (inner) | seven silver plates; chronicle `dawn_order` | — |
| 27 | `ev6_roster_again` | any | `interact` `{ event: 'sign.roster' }` · `done:ev6_roster` · not once | the roster stone | the stone | the small line under each name; a relieved brother's plate shows its blank side | — |
| 28 | `ev6_still_near` | 234.2 | `trigger` `{ event: 'fire.still' }` · `!p4_hall_thaw` | the door from 당번방 up to 위층 | the hunter (inner) | fire stands in the door, red and still like glass; lesson `still_fire` | — |
| 29 | `ev6_thaw` | 234.6 | `play.thaw` `{ id: 'r1' }` | the door from 당번방 up to 위층 | — | the flame moves on, burns down and is out; toast `thawed`; objective `find_groan` | `p4_hall_thaw` |
| 30 | `ev6_hub` | 235 | `section.enter` `{ id: 'hub' }` · `era:now`, `!done:ev6_hub` | 위층, west | the hunter (inner) | *film* `captain_anvil`; the floor to the east has fallen in; the falling grates groan with the iron; save | — |
| 31 | `ev6_gate` | 236 | `section.enter` `{ id: 'sidegate' }` · `era:now`, `!p4_seat_stone`, `!done:ev6_gate` | 샛문 | Bran, the hunter | *film* `gate_held_up`; objective `guard_bran`; wakes `gate_rush` | — |
| 32 | `ev6_gate_clear` | 238.5 | `group.clear` `{ group: 'gate_rush' }` | 샛문 | Bran, the hunter (inner) | he growls the oath against the weight; objective `gate_to_past`; save | — |
| 33 | `ev6_side_past` | 240 | `section.enter` `{ id: 'sidegate' }` · `era:past`, `done:ev6_gate_clear`, `!p4_seat_stone` | 샛문, 1697 | Osvin | a new gate, a squared stone beside it; wakes `side_corpses` | — |
| 34 | `ev6_side_clear` | 241 | `group.clear` `{ group: 'side_corpses' }` | 샛문, 1697 | — | the stone wears a bell mark; objective `lean_seat` | — |
| 35 | `ev6_seat` | 241.5 | `play.lean` `{ id: 'seat' }` | 샛문, 1697 | Osvin, the hunter | the stone goes home under the gate; toast `seat_home`; chronicle `side_gate_stone`; objective `to_smith_past`; save | `p4_seat_stone` |
| 36 | `ev6_stair` | 242 | `trigger` `{ event: 'stair.down' }` · `era:past`, `p4_seat_stone` | the great stair, 1697 | — | an armour of the castle stands on the landing; wakes `stair_armor` | — |
| 37 | `ev6_smith` | 243.5 | `section.enter` `{ id: 'furnace' }` · `era:past`, `p4_seat_stone`, `!p4_clasp_set` | the great forge, 1697 | Hadwin I, Osvin | the forge at full work; *film* `collar_told`; lesson `white_heat`; objective `beat_clasp` | — |
| 38 | `ev6_heat_1` | 244 | `play.heat` `{ id: 'clasp', n: 1 }` | the anvil, 1697 | Hadwin I | white sparks to the roof; wakes `forge_corpses` | — |
| 39 | `ev6_clasp` | 246 | `play.heat` `{ id: 'clasp', n: 3 }` | the anvil, 1697 | Hadwin I, Osvin | a square clasp sits in the collar, white, then dark; toast `clasp_home`; chronicle `captain_collar`; objective `hub_back`; save | `p4_clasp_set` |
| 40 | `ev6_back_2` | 246.8 | `section.enter` `{ id: 'hub' }` · `era:now`, `p4_clasp_set`, `!p4_bran_free` | 위층, west | — | the iron does not groan any more; banner `gate_changed`; objective `see_bran`; save | — |
| 41 | `ev6_bran_seat` | 247 | `section.enter` `{ id: 'sidegate' }` · `era:now`, `p4_seat_stone`, `p4_clasp_set`, `!p4_bran_free` | 샛문, tonight | Bran, the hunter | the gate rests on the stone and he SITS on it; shot `bran_sits`; `caller` bran, `callLevel` 1; lesson `bran_call`; objective `relieve_rolf`; save | `p4_bran_free` |
| 42 | `ev6_rolf_2` | 249 | `trigger` `{ event: 'post.rolf' }` · `p4_bran_free`, `!p4_rolf_sent` | 당번방 | — | lesson `relief`; wakes `rolf_again` | — |
| 43 | `ev6_relief_rolf` | 250 | `play.relief` `{ id: 'rolf' }` | 당번방 | Bran | a long breath before the word; shot `plate_turns`: the armour stands empty, one silver plate turns; the anvil: SIX strokes; he takes the key from its belt: the door of 저울방 is open; toast `plate_one`; objective `to_scale`; save | `p4_rolf_sent` |
| 44 | `ev6_scale` | 252 | `section.enter` `{ id: 'scale' }` · `era:now`, `!done:ev6_scale` | 저울방 | Bran's voice | two sun plates, a door on two chains; the brothers stand back to back; wakes `post_twins` | — |
| 45 | `ev6_relief_ian` | 253.5 | `play.relief` `{ id: 'ian' }` | 저울방 | Bran | plate; five strokes | `p4_ian_sent` |
| 46 | `ev6_relief_dit` | 254 | `play.relief` `{ id: 'dit' }` | 저울방 | Bran | plate; one stroke less | `p4_dit_sent` |
| 47 | `ev6_scale_clear` | 254.5 | `group.clear` `{ group: 'post_twins' }` | 저울방 | — | the west plate glows; lesson `sun_mark`; objective `hold_plates` | — |
| 48 | `ev6_scale_door` | 256 | `play.plates` `{ id: 'scale' }` | 저울방 | Bran | both held one second: the chains run, the door latches open for good; objective `to_rail`; save | `p4_scale_open` |
| 49 | `ev6_rail` | 257 | `section.enter` `{ id: 'rail' }` · `era:now`, `!p4_chain_cut`, `!done:ev6_rail` | 위층, east | the hunter (inner) | the corridor's mouth: fire without a pause, a red still chain on the bellows; wakes `post_bern` | — |
| 50 | `ev6_relief_bern` | 259 | `play.relief` `{ id: 'bern' }` | 위층, east | Bran, the hunter (inner) | plate; THREE strokes; lesson `wheel`; objective `chain_to_past`; save | `p4_bern_sent` |
| 51 | `ev6_chain_talk` | 260.5 | `section.enter` `{ id: 'furnace' }` · `era:past`, `p4_clasp_set`, `!p4_chain_cut` | the great forge, 1697 | Hadwin I, the hunter | the count's chain hangs from the bell to the furnace; the bell covers his warning; objective `guard_smith`; wakes `chain_waves` | — |
| 52 | `ev6_stroke_1` | 262.5 | `play.stroke` `{ id: 'chain', n: 1 }` | the great forge, 1697 | Hadwin I | the first link opens a hand wide | — |
| 53 | `ev6_stroke_2` | 263.8 | `play.stroke` `{ id: 'chain', n: 2 }` | the great forge, 1697 | Hadwin I | the furnace behind him draws breath | — |
| 54 | `ev6_chain` | 265 | `play.stroke` `{ id: 'chain', n: 3 }` | the great forge, 1697 | Hadwin I, the hunter | *film* `chain_takes`: the count's chain falls, a burning one comes out of the furnace and has his waist; `hold` : the player's 「공격」 is the whip round his wrist, both slide, Osvin grips the hunter's belt; the hammer flies; lesson `let_go` | `p4_chain_cut` |
| 55 | `ev6_let_go` | 266 | `play.letGo` `{ id: 'hadwin1' }` | the great forge, 1697 | Hadwin I, Osvin, the hunter | *film* `ember_shown`: the sound goes out; the lid opens; he sees his own stamp worn smooth and the coals alive; he laughs and is gone; gives `old_hammer`; chronicle `chained_smith`; objective `carry_hammer`; no music until the next bell; save | — |
| 56 | `ev6_breathes` | 268 | `section.enter` `{ id: 'hub' }` · `era:now`, `p4_chain_cut` | 위층, west | — | banner `fire_changed`; the cut chain's end hangs over the fallen floor: a whip ring; wakes `gap_bats`; objective `swing_gap`; save | — |
| 57 | `ev6_loan` | 270 | `section.enter` `{ id: 'rail' }` · `era:now`, `p4_chain_cut`, `!p4_hammer_lent` | 위층, east | Bran, the hunter | he lends `old_hammer`; shot `hammer_passed`; `playAs` bran; banner `play_bran`; lesson `bran_guard`; objective `walk_fire`; save | `p4_hammer_lent` |
| 58 | `ev6_voice_1` | 271 | `trigger` `{ event: 'fire.voice1' }` | 불길 회랑 — Bran | a voice in the fire | that night comes backwards; wakes `corridor_bones` | — |
| 59 | `ev6_loren` | 272 | `trigger` `{ event: 'post.loren' }` | 불길 회랑 — Bran | Bran | he charges: shield against shield; lesson `bran_ram`; wakes `post_loren` | — |
| 60 | `ev6_relief_loren` | 273 | `play.relief` `{ id: 'loren' }` | 불길 회랑 — Bran | Bran | plate; two strokes | `p4_loren_sent` |
| 61 | `ev6_markus` | 274 | `trigger` `{ event: 'post.markus' }` | 불길 회랑 — Bran | voices in the fire | wakes `post_markus` | — |
| 62 | `ev6_relief_markus` | 275 | `play.relief` `{ id: 'markus' }` | 불길 회랑 — Bran | a voice in the fire, Bran | the fire is quite calm for this one line; plate; ONE stroke | `p4_markus_sent` |
| 63 | `ev6_corridor_end` | 275.5 | `trigger` `{ event: 'fire.end' }` · `p4_markus_sent` | the end of the corridor | Bran, the hunter | he shuts the valve with the hammer: the corridor goes dark and is only a corridor; `playAs` kael; objective `to_cool`; save | `p4_corridor_out` |
| 64 | `ev6_cool` | 276 | `section.enter` `{ id: 'cooling' }` · `era:now`, `!done:ev6_cool` | 식힘방 | Rook | candle and shop; objective `to_captain`; save | — |
| 65 | `ev6_cool_door` | 277 | `play.ally` `{ id: 'cool_door' }` | 식힘방 | — | called onto the half sun he lifts the fallen door; it stays: the way up to 위층; toast `door_up` | `p4_cool_open` |
| 66 | `ev6_captain` | 278 | `section.enter` `{ id: 'furnace' }` · `era:now`, `p4_corridor_out`, `!p4_gareth_knelt` | 용광로의 닻 | Gareth, Bran, the hunter | *film* `last_stroke` (once): Bran walks in and the hammer stops in the air; plate 「가레스」; lesson `clasp`; objective `open_collar`; wakes `captain`; music `boss_captain` | — |
| 67 | `ev6_clasp_open` | 279.5 | `play.clasp` `{ id: 'gareth', n: 1 }` | the arena | Bran | the first time only | — |
| 68 | `ev6_captain_2` | 282 | `boss.phase` `{ boss: 'gareth', phase: 2 }` | the arena | Gareth | the still furnace wakes; the rim of the floor burns | — |
| 69 | `ev6_handover` | 285 | `boss.phase` `{ boss: 'gareth', phase: 3 }` | the arena | Bran | the hunter lies under the falling axe: a shield is there; shot `shield_under`; `playAs` bran; banner `play_bran_boss`; lesson `bran_push`; objective `bran_captain` | — |
| 70 | `ev6_dawn` | 286 | `play.rays` `{ n: 5 }` · `done:ev6_handover` | the arena | — | five rays burn on the shield; lesson `dawn_wall` | — |
| 71 | `ev6_gareth_kneel` | 287 | `boss.phase` `{ boss: 'gareth', phase: 'kneel' }` | the arena | Gareth, Bran | *film* `bare_face`: Bran lifts the horned helm off with both hands; an old scarred face; `playAs` kael; objective `send_captain` | `p4_gareth_knelt` |
| 72 | `ev6_gareth_sent` | 288 | `boss.phase` `{ boss: 'gareth', phase: 'sent' }` | the arena | Gareth, Bran | *film* `captain_rests`: the fire goes out from the feet up; chronicle `captain_gareth`; objective `anchor_to_past`; save | `p4_gareth_sent` |
| 73 | `ev6_retry` | any | `hero.respawn` · `done:ev6_captain`, `!p4_gareth_knelt` · not once | 식힘방 | Bran | one line, then he is back in the arena within 12 s | — |
| 74 | `ev6_anchor_cross` | 288.3 | `interact` `{ event: 'anchor.forge' }` · `era:now`, `p4_gareth_sent`, `!p4_osvin_rung` | the anchor bell, tonight | — | toast `anchor_mute` (exists); `bellCross` | — |
| 75 | `ev6_anchor_past` | 288.6 | `section.enter` `{ id: 'furnace' }` · `era:past`, `p4_gareth_sent`, `!p4_osvin_rung` | the anchor bell, 1697 | Osvin, the hunter | he stands alone at the rope; objective `hold_door`; wakes `door_dead` | — |
| 76 | `ev6_answer` | 290.5 | `group.clear` `{ group: 'door_dead' }` | the anchor bell, 1697 | Osvin | he says his half out of habit and waits, his back to us; objective `answer_oath` | — |
| 77 | `ev6_oath` | 291 | `interact` `{ event: 'oath.answer' }` | the anchor bell, 1697 | the hunter, Osvin | the player's press 「답한다」; *film* `osvin_rings`; objective `anchor_to_now`; save | `p4_osvin_rung` |
| 78 | `ev6_anchor_back` | 291.5 | `interact` `{ event: 'anchor.forge' }` · `era:past`, `p4_osvin_rung`, `!p4_forge_rung` | the anchor bell, 1697 | — | `bellCross` | — |
| 79 | `ev6_anchor_home` | 292 | `section.enter` `{ id: 'furnace' }` · `era:now`, `p4_osvin_rung`, `!p4_forge_rung` | the anchor bell, tonight | Bran, the hunter | shot `osvin_stone`: the stone by the rope reads 「오스빈. 교대가 올 때까지.」; *film* `anchor_hammer`: three strokes, the still fire moves, turns gold and goes out; `ring` 3, `moon` 3, `candle` 1, `caller` bran, `callLevel` 2; toast `bran_with`; toast `ring_pass`; chronicle `forge_anchor`; `gotoArea` west_now | `p4_forge_rung` `p4_bran_joined` |
| 80 | `ev6_osvin_stone` | any | `interact` `{ event: 'sign.osvin' }` | the stone by the anchor bell | the stone | can be read again on any later visit | — |
| 81 | `ev6_road_dead` | 293.5 | `area.enter` `{ area: 'west_now' }` · `p4_bran_joined` | the road before the village | Sera, Bran | the great blow is full, both callers rest half as long here; music `dawn_road`; objective `clear_road`; wakes `road_dead` | — |
| 82 | `ev6_road_clear` | 295.5 | `group.clear` `{ group: 'road_dead' }` | the road before the village | Sera, Bran | objective `bring_hammer`; the map opens the way back; save | — |
| 83 | `ev6_hammer` | 297 | `interact` `{ event: 'shop.smithy' }` · `era:now`, `p4_bran_joined`, `!p4_hammer_home` | the forge, tonight | the hunter, Bran, Hadwin | takes `old_hammer`; *film* `hammer_rings`: he lets the old hammer fall once on the old anvil, a deeper note than the seven; without a word he takes one of his own from the wall and lays it in Bran's hand (his from now on); `candle` 1; toast `candle_smith`; objective `to_inn` (exists); save | `p4_hammer_home` |
| 84 | `ev6_inn_door` | 298 | `area.enter` `{ area: 'inn_now' }` · `p4_hammer_home`, `!p4_inn_night_2` | 흑묘 여관 | — | objective `sit_table` (exists); five bowls; Bran stands at the door | — |
| 85 | `ev6_inn_night` | 298.2 | `interact` `{ event: 'inn.table' }` · `p4_hammer_home`, `!p4_inn_night_2` | 흑묘 여관 | all five | shot `inn_five`; then six lines at the door between Bran and the hunter; objective `take_post` | — |
| 86 | `ev6_post` | 299 | `trigger` `{ event: 'inn.post' }` · `done:ev6_inn_night`, `!p4_inn_night_2` | the inn door | the hunter, Bran | the player walks to Bran's post and STANDS on it; *film* `asleep`; `callLevel` 3; toast `shield_grown`; banner `end4`; objective `r4_end`; a gale from the north-west; `end r4`; save | `p4_inn_night_2` |
| 87 | `ev6_inn_again` | any | `interact` `{ event: 'inn.table' }` · `p4_inn_night_2` · not once | 흑묘 여관 | Marta | — | — |

### 8.2 The words, whole

`｜` breaks the line inside one page. 카엘 in round brackets = his thought. Nothing here is a sample: these are the lines.

```ko
[ev6_open]
알베르토 신부: 들리는가.｜서쪽에서 누가 모루를 치네.
카엘: 일곱 번 치고, 한 번 쉽니다.
알베르토 신부: 십 년 전에 불탄 요새일세.｜새벽 서약 기사단이 지키던 곳이지.
알베르토 신부: 여기 한 줄이 있네.｜백 년 전 오늘 밤 일이야.
알베르토 신부: 「대장장이 하드윈, 요새에서｜불타는 사슬에 끌려감.」
알베르토 신부: 까닭은 적혀 있지 않네.

[ev6_pot]
카엘: 요새로 갑니다.
하드윈: …가신 날은 다들 아오.｜어디로 가셨는지를 모를 뿐이오.
하드윈: 이걸 가져가시오. 불씨통이오.｜할아버지 때부터 안 꺼뜨렸소.
카엘: 왜 지키십니까.
하드윈: 까닭은 나도 모르오.｜꺼뜨리지 말라는 것만 아오.

[ev6_talk_elise]
엘리제: 종 편지요, 아저씨!｜로테 언니가 그러는데요,
엘리제: 요새는 두 번 탔대요.｜그래서 돌만 남는대요.

[ev6_talk_alberto]
알베르토 신부: 십 년 전 그들이 무너졌을 때,｜나는… 아무것도 하지 못했네.

[ev6_son_order]
하드윈의 아들: 아버지는 요새에 불려 가셨습니다.
하드윈의 아들: 채찍 손잡이에 감을 쇠라고요?｜기름에 재워 두겠습니다.

[ev6_road]
카엘: (안개가 길을 먹었다.｜등불 없이는 못 지나간다.)

[ev6_fog]
세라: 제 뒤로 오세요.｜빛이 닿는 데까지는 길이에요!

[ev6_greta]
그레타: 거기 서. 산 사람이야?
카엘: 살아 있습니다.
그레타: 그럼 됐어. 그레타야, 여기 주인.｜이제 울타리뿐이지만.
그레타: 수염 난 덩치 하나가 요새로 갔어.｜방패 하나 메고.
그레타: 십 년 전엔 울면서 나왔는데,｜오늘은 제 발로 들어가데.

[ev6_chain_clear]
그레타: 백작네 대장장이야.｜한 놈이면 둘도 온다. 조심해.

[ev6_ditch]
카엘: (다리가 탔다. 뛰기엔 넓다.｜걸 고리도 없다.)

[ev6_osvin]
오스빈: 성에서 왔으면 돌아가게.｜벽 쌓는 중일세.
카엘: 성에서 온 사람이 아닙니다.｜…혼자 쌓으십니까.
오스빈: 혼자 남았으니까. 오스빈일세.
오스빈: 십 년 전에 다 탔네.｜사람도, 나무다리도.
오스빈: 다릿돌 실은 수레가 목장에 섰네.｜죽은 것들이 에워쌌네.

[ev6_cart]
수레꾼: 여기요! 말이 겁을 먹었습니다!

[ev6_cart_clear]
수레꾼: 살았습니다. 돌은 올려다 두지요.｜영감님이 기다리십니다.

[ev6_slab_ready]
오스빈: 나무로 놓은 건 두 번 탔네.｜이번엔 돌로 하세.
오스빈: 등을 대게.｜버티는 건 등이 하는 걸세.

[ev6_slab]
오스빈: 됐네. 이건 백 년도 가겠어.
오스빈: 새벽이 오지 않는 밤은 없다.
카엘: ….
오스빈: …됐네. 답하는 사람 없은 지｜십 년일세.

[ev6_wall_letter]
해설: 「사신이 온다. 요새는 불탔고｜단장님은 끌려가셨다.」
해설: 「살아남은 종자 브란을 샛길로 보냈다.｜녀석은 울면서 싫다고 했다.」
해설: 「부디 녀석이 자라서 새벽을 보기를.｜로렌, 마커스, 그리고 형제들.」

[ev6_rolf]
카엘: (안에 아무도 없다.｜불씨만 갑옷을 입고 서 있다.)

[ev6_rolf_up]
카엘: (다시 일어나 제자리로 간다.｜막는 게 아니다. 지키는 거다.)

[ev6_roster]
해설: 「당번. 당번방에 롤프,｜저울방에 이안과 디트.」
해설: 「난간에 베른,｜불길 회랑에 로렌과 마커스.」
해설: 「샛문에 브란.」
카엘: (일곱 자리다.｜…모루도 일곱 번 친다.)

[ev6_roster_again]
해설: 「롤프. 졸면 노래를 부른다.」
해설: 「이안. 동생보다 일각 먼저 온다.」｜「디트. 형보다 늦게 간 적이 없다.」
해설: 「베른. 불을 재우는 법을 안다.」｜「로렌. 늘 먼저 뛴다.」
해설: 「마커스. 꼬마를 업고 다닌다.」｜「브란. 가장 어리다.」

[ev6_still_near]
카엘: (불이 멈춰 있다. 수녀원의｜그 식탁과 같은 빛이다.)

[ev6_hub]
카엘: (저 사람이 치는 소리였다.)

[ev6_gate]
브란: 지나가시오. 오래는 못 버티오.
카엘: 같이 나가시죠.
브란: 놓으면 또 밖이오.｜십 년 전에도 밖이었소.
브란: 새벽 서약의 마지막 기사,｜브란이오.
카엘: 카엘 발크레인입니다.｜…뒤에서 옵니다.

[ev6_gate_clear]
브란: 새벽이 오지 않는 밤은 없다.
브란: 오지 않는다면, 우리가 가져간다.
카엘: (뒷줄이 있었다.)
브란: 받칠 돌 하나만 있으면….｜여긴 맨바닥이오.

[ev6_side_past]
오스빈: 자네로군. 이 문이 자꾸 내려앉네.｜돌은 다듬어 뒀는데,
오스빈: 오늘 밤은 죽은 것들이｜쉴 틈을 안 주는군.

[ev6_seat]
오스빈: 이만하면 앉아도 되겠네.｜버티는 놈도 앉을 데는 있어야지.
카엘: …앉을 사람이 있을 겁니다.
오스빈: 있으면 좋지. 아래로 가 보세.｜대장장이가 와 있네.

[ev6_smith]
하드윈 1세: 허, 여기까지 오셨소?｜열쇠는 아들놈이 마저 식히오.
오스빈: 단장들이 물려 입는 갑옷일세.｜안에서는 못 여는 물건이지.
오스빈: 십 년 전 형제가 그 안에서 탔네.｜나는 밖에서도 못 열었고.
하드윈 1세: 앞에서 세게 치면 열리게 하겠소.
하드윈 1세: 쇠는 달았을 때 치는 거요.｜자, 망치를 드시오.

[ev6_heat_1]
하드윈 1세: 하나! 허, 제법이시오.

[ev6_clasp]
하드윈 1세: 셋! 이제 다시는｜안에 갇히지 않소.
오스빈: 기름은 내가 치겠네.｜단장마다 물려주라고 적어 두지.
하드윈 1세: 손이 좋소. 대장장이 하시겠소?｜선불이오, 허!

[ev6_bran_seat]
브란: 왔소? 처음 뵙겠소. 브란이오.
카엘: (처음…. 그렇지.｜기억하는 건 나뿐이다.)
브란: 종자 때부터 여기가 내 자리였소.｜이 돌 덕에 문이 안 내려앉소.
브란: 누가 놓았는지, 고마운 양반이오.
카엘: 아래에 단장님이 계십니다.
브란: …아오. 형제들도 아직 서 있소.｜교대부터 하겠소.

[ev6_relief_rolf]
브란: ….
브란: 롤프. …교대요.
브란: …여섯 번. 단장님이 세고 계시오.
브란: 저울방 열쇠요.｜롤프가 늘 챙겼소.

[ev6_scale]
브란: 이안과 디트의 자리요.｜둘은 늘 등을 맞대고 섰소.

[ev6_relief_ian]
브란: 이안. 저울은 내가 보겠소. 교대요.

[ev6_relief_dit]
브란: 디트. 형을 따라가시오. 교대요.

[ev6_scale_door]
브란: 혼자서는 못 여는 문이오.｜…오랜만에 여는구려.

[ev6_rail]
카엘: (불이 숨을 쉬지 않는다.｜지나갈 틈이 없다.)

[ev6_relief_bern]
브란: 베른. 불은 이제 내가 보오. 교대요.
브란: 저 붉은 사슬이 풀무를 붙들었소.｜오늘 밤에는 아무도 못 끊소.
카엘: (그 밤에는 끊을 사람이 있다.)

[ev6_chain_talk]
하드윈 1세: 성에서 이으라는 사슬이 이거요.｜종을 묶어 둔 사슬이더구려.
하드윈 1세: 쇠를 이런 데 쓰라고｜배우진 않았소. 끊을 거요.
카엘: 그 사슬을 치시면….
하드윈 1세: …뭐라고 했소? 종이 울려서.
하드윈 1세: 얼굴에 다 쓰여 있소.｜그래도 쇠는 식기 전에 치는 거요.
하드윈 1세: 세 번이면 되오.｜세 번만 막아 주시오.

[ev6_stroke_1]
하드윈 1세: 하나!

[ev6_stroke_2]
하드윈 1세: 둘! 하나 남았소!

[ev6_chain]
하드윈 1세: 놓으시오. 셋 다 가오!
하드윈 1세: 손자가 생기거든 전해 주시오.｜불 꺼뜨리지 말라고.
카엘: 그 불은….
하드윈 1세: …뭐라고 했소? 종이 울려서.

[ev6_let_go]
하드윈 1세: 허. …농이 아니었구려.
오스빈: …망치만 남았군.
카엘: 제가 전하겠습니다.

[ev6_loan]
브란: 칼은 두고 왔소.｜형제를 벨 수가 있어야지.
카엘: 이걸 쓰십시오. 빌려드리는 겁니다.｜임자가 있습니다.
브란: 그럼 살아서 돌려줘야겠소.
브란: 십 년 전에 달아난 길이오.｜이번엔 앞으로 가겠소.

[ev6_voice_1]
불 속의 목소리: 뒤돌아보지 마라, 꼬마야!

[ev6_loren]
브란: 로렌. 뛰어드는 버릇은 여전하구려.

[ev6_relief_loren]
브란: 로렌. 이번엔 내가 남겠소. 교대요.

[ev6_markus]
어린 브란: 싫습니다! 저도 남겠습니다!

[ev6_relief_markus]
불 속의 목소리: 교대다. 가서 자라.
브란: ….
브란: 마커스. 푹 자고 왔소. …교대요.

[ev6_corridor_end]
카엘: …이제 한 번만 칩니다.
브란: 그건 내 몫이오.

[ev6_cool]
로크: 헤헤. 불난 집이라 자리가 났습죠.｜은화는 안 탑니다요, 나리.

[ev6_captain]
가레스: 일곱을 셌다.｜하나가 늘 비더군.
가레스: 브란… 종자 꼬마로군. 새벽 서약은｜죽었다. 나는 이제 백작의 창이다.
브란: 교대하러 왔습니다, 단장님.
카엘: 목가리개는 밖에서 열립니다.｜앞에서 받으십시오.

[ev6_clasp_open]
브란: 열렸소! 지금이오!

[ev6_captain_2]
가레스: 물러서지 않는구나.｜…누구에게 배웠느냐.

[ev6_handover]
브란: 카엘 공, 물러나 쉬시오.｜여긴 내 근무요.

[ev6_gareth_kneel]
가레스: …샛길로 보냈더니.｜왜 돌아왔느냐.
브란: 교대하러 왔다고 했습니다.
가레스: 울보 종자가… 많이 컸구나.
브란: 새벽이 오지 않는 밤은 없다.
가레스: 오지 않는다면… 우리가….

[ev6_gareth_sent]
가레스: 크윽… 서약을… 새벽의 서약을…｜잊지 마라…
브란: 잊지 않겠습니다, 단장님.
브란: 이번엔… 제가｜새벽을 가져오겠습니다.

[ev6_retry]
브란: 일어나시오. 문은 열려 있소.

[ev6_anchor_past]
오스빈: 자네로군. 종은 풀렸는데,｜죽은 것들이 문 앞까지 왔네.
카엘: 종을 잡으십시오.｜문은 제가 맡겠습니다.

[ev6_answer]
오스빈: 새벽이 오지 않는 밤은 없다.

[ev6_oath]
카엘: 오지 않는다면, 우리가 가져간다.
오스빈: ….
오스빈: …한 번만 더 해 주겠나.
카엘: 오지 않는다면, 우리가 가져간다.
오스빈: 불씨통은 대장장이 아들에게 보내겠네.｜…고맙네.

[ev6_anchor_home]
브란: 오스빈 어른. 교대가 늦었습니다.
브란: 오지 않는다면, 우리가 가져간다.
카엘: 함께 가시겠습니까.
브란: 등은 내가 맡겠소.

[ev6_osvin_stone]
해설: 「오스빈. 교대가 올 때까지.」

[ev6_road_dead]
세라: 사냥꾼님! 죽은 사람들이｜마을로 내려와요!
브란: 문은 내가 막겠소.

[ev6_road_clear]
세라: 처음 인사드려요. 세라예요.
브란: 브란이오, 수녀님.｜등불 덕에 길이 보였소.

[ev6_hammer]
카엘: 할아버님의 망치입니다.
브란: 빌려 썼소. 임자가 있다기에.
하드윈: …자루가 닳았구려. 잘 쓰셨소.
카엘: 불 꺼뜨리지 말라고 하셨습니다.
하드윈: …안 꺼뜨렸소.｜그걸 아셨으면 좋았을 텐데.
카엘: 보고 가셨습니다.

[ev6_inn_night]
마르타: 수프 다섯 그릇!｜큰 그릇은 저 양반 거야.
브란: 고맙소. …서서 먹겠소.
마르타: 서서 먹는 손님은 처음 보네, 하하!
세라: 누구 이름을 부르고 계세요?
브란: 형제들이오. 롤프, 이안, 디트….｜부르다 보면 날이 새오.
세라: 그럼 오늘은 제가 반을 맡을게요.
브란: 베른, 로렌, 마커스….｜고맙소, 수녀님.
브란: 카엘 공, 그대 가문은｜몇 대째 백작과 싸웠소?
카엘: 이번이 다섯 번째 붉은 달입니다.｜비석은 넷입니다.
브란: 우리 기사단도｜백 년마다 무너졌소.
카엘: 이번에는 둘 다 버티면 됩니다.｜비석은 지겹습니다.

[ev6_post]
카엘: 교대다. 가서 자라.
브란: ….
브란: …고맙소.

[ev6_inn_again]
마르타: 그 양반 아직 자! 깨우지 마, 하하!
```

### 8.3 Standing talk (people of the areas spoken to again; the lines above are said once by their scenes)

```ko
[talk:greta.ranch]
그레타: 불씨 조심해. 울타리는 새로 치면 돼.

[talk:carter.ranch]
수레꾼: 말이 겨우 가라앉았습니다.｜고맙습니다, 나리.

[talk:osvin.yard]
오스빈: 돌은 서두르면 깨지네.｜사람도 그렇고.

[talk:osvin.gate]
오스빈: 문은 이제 됐네.｜아래로 내려가 보게.

[talk:osvin.forge]
오스빈: 기름은 사흘에 한 번일세.｜내 뒤에 올 사람도 그래야 하네.

[talk:hadwin1.forge]
하드윈 1세: 쇠가 식소.｜말은 치면서 합시다.

[talk:bran.gate]
브란: 먼저 가시오. 뒤는 내가 보겠소.

[talk:bran.cooling]
브란: 단장님은 검은 쇠를 입으셨소.｜돌진하실 때만 틈이 보이오.
브란: 받는 건 내가 하겠소.

[talk:bran.sun]
브란: 해 무늬요! 거기 세워 주시오!

[talk:bran.village]
브란: 마을이 조용하오.｜…좋은 소리요.

[talk:bran.inn]
브란: 앉으면 잠이 올 것 같소.｜그래서 서 있소.

[talk:smith_son.smithy]
하드윈의 아들: 불은 제가 보고 있습니다.｜아버지는 내일이면 오십니다.

[talk:sera.road]
세라: 안개는 제가 걷을게요!｜발밑만 조심하세요.
```

After `ev6_let_go` nobody stands at the street forge of 1697 any more: door shut, no hammer, no word (`talk:smith_son.smithy` only while `!p4_chain_cut`).

### 8.4 The films (3–8 s; each has a fallback; a touch skips)

| id | s | what is seen | fallback |
|---|---|---|---|
| `ditch_gap` | 5 | `shots.ditch_gap` in §9 | rig |
| years over `yard_bell` | 3 | the built film: leaves, snow, moss, the bell stays | the old picture |
| `captain_anvil` | 7 | `shots.captain_anvil` in §9 | rig |
| `gate_held_up` | 6 | `shots.gate_held_up` in §9 | rig |
| `collar_told` | 4 | `shots.collar_told` in §9 | rig |
| `chain_takes` | 8 | `shots.chain_takes` in §9 | rig, the hold still works |
| `ember_shown` | 8 | `shots.ember_shown` in §9 | one still picture of the open pot |
| `last_stroke` | 8 | `shots.last_stroke` in §9 | rig |
| `bare_face` | 8 | `shots.bare_face` in §9 | rig |
| `captain_rests` | 7 | `shots.captain_rests` in §9 | rig |
| `osvin_rings` | 7 | `shots.osvin_rings` in §9 | rig |
| years over `anchor_forge` | 3 | the built film: leaves, snow, moss, the bell stays | the old picture |
| `anchor_hammer` | 8 | `shots.anchor_hammer` in §9 | rig |
| `hammer_rings` | 6 | `shots.hammer_rings` in §9 | rig |
| `asleep` | 8 | `shots.asleep` in §9 | rig |

`years over \`bell\`` stays the same three seconds for every crossing. `chain_takes` and the hold are one shot: the camera stays behind the hunter's shoulder, the player holds 「공격」; it ends when he lets go (6 s: by itself).

### 8.5 The lessons (one a time, gone with the first success; whole sentences)

Id, title, sentence, the button they point at and the event that ends them: `prompts` in §9. Sixteen, never two in one minute; `clasp` comes back once in every part of Gareth if no charge was met.

The pad while Bran is played: 공격 · 점프 · 막기 · 버팀 · 교대 · 필살기. As the hunter the skill button is called 「등불」 or 「방패」, whichever face it shows; during the hold the attack button shows the fire-pot and the word 「불씨통」.

### 8.6 Notices, plates, objectives, chronicle, map, 장면 고르기

All in the ids block (§9): `toasts`, `banners`, `objectives`, `chronicle`, `screens`. When a notice shows that no beat names: `pot_first` pushing at the west gate before the pot; `plate_shut` one sun plate alone held for 3 s; `clasp_shut` first blow at Gareth's shut iron; `bran_past` holding the button for Bran in 1697; `no_echo` pressing the great blow as Bran without five rays. Rook's words, the candle's and the bell's are the built ones.

### 8.7 Sounds the beats need

All by formula (no file is bought). `wood_crack_far` dry crack, low pass 1.8 kHz, long room · `iron_groan` two detuned low saws bending down 6 %, 1.4 s · `horse_breath` noise through 300–900 Hz, two puffs · `furnace` brown noise loop, slow swell 0.3 Hz · `bellows` noise swell in 0.9, out 1.3, leather creak · `quench` white hiss 1.2 s falling from 6 to 1.5 kHz · `plates_rattle` five short tin clicks, random · `slab_slide` grain noise 120–700 Hz rising, end thud 60 Hz · `thaw_fire` reversed flame, then a soft burst · `portcullis` chain clicks at 14 a second, end clang · `grate_fall` chain run 0.3 s, iron clang 220 Hz · `big_chain` link row at 9 a second, pitch 0.6 · `valve` long squeal, then the fire falls in pitch · `plate_turn` one small silver ring 1.9 kHz, 0.5 s · `hook_throw` whistle rising 0.7 s, chain run · `hook_shield` clang and slack chain · `iron_dull` clang low passed at 700 Hz, 0.12 s · `iron_glow` bright clang 2.4 kHz with sizzle · `molten_drop` three tiny hisses · `heat_rise` thin rising tone 0.6 s · `shield_set` thud 55 Hz, iron ring 180 Hz · `shield_bash` clang 0.7, sub, thud · `shield_ram` steps, then the bash row with rubble · `ray_light` five notes of one scale, by count · `gust_warn` breath in, 0.5 s · `gust` flame roar 1.6 s, splits left and right on the shield · `clasp_open` one clear high bell note over a spring · `clasp_shut` dry click · `axe_stick` deep chop into stone, shaking iron · `charge_scrape` iron on stone, twice · `dawn_line` drawn low string · `dawn_note` six bell notes · `dawn_wall` many feet, one step · `dawn_fall` anvil stroke with the seventh note, long room · `relief_note` low bronze note and a breath out. Seven dawn notes and the seven strokes use one scale: whoever listens hears the brothers in both.

---

## 9. The ids

The tables are written from this block (`node tools/v2/piece2_tables.mjs --piece 4`), never typed. Extra keys of this piece: `shutIf` / `says` on exits and hot spots (§10.1), `knights`, `stillFires`, `suns`, `leans`, `plates`, `grates`, `flames` (the world and the rules read them), `changedExits` (rows of piece 1 that get a new goal), `modelsNamed` (new bodies whose names already stand in `char3d/standins.js`), `tables`, `check` (what the two tools need).

```json ids
{
  "piece": 4,
  "end": "r4",
  "guard": "done:ev4_inn_night_1",
  "dialogPrefix": "p4.",
  "seqPrefix": "ev6_",
  "tablePrefix": "p4_",
  "areas": {
    "west_now": {"name": "불탄 목장", "sub": "안개 낀 서쪽 길과 요새 마당", "era": "now", "twin": "west_past", "room": "field", "music": "west_now"},
    "west_past": {"name": "서쪽 목장", "sub": "다시 쌓는 요새", "era": "past", "twin": "west_now", "room": "field", "music": "west_past"},
    "forge_now": {"name": "지하 대장간", "sub": "멈춘 불과 검은 쇠", "era": "now", "twin": "forge_past", "room": "hall", "music": "forge_now"},
    "forge_past": {"name": "지하 대장간", "sub": "불이 살아 있는 밤", "era": "past", "twin": "forge_now", "room": "hall", "music": "forge_past"}
  },
  "areaFlags": {
    "eshville_now": ["p4_open", "p4_bran_joined"],
    "eshville_past": ["p4_open"],
    "inn_now": ["p4_bran_joined"],
    "west_now": ["p4_slab_over", "p4_bran_joined"],
    "west_past": ["p4_slab_over"],
    "forge_now": ["p4_hall_thaw", "p4_seat_stone", "p4_bran_free", "p4_rolf_sent", "p4_ian_sent", "p4_dit_sent", "p4_bern_sent", "p4_loren_sent", "p4_markus_sent", "p4_scale_open", "p4_chain_cut", "p4_corridor_out", "p4_cool_open", "p4_gareth_sent", "p4_osvin_rung", "p4_forge_rung", "p4_bran_joined"],
    "forge_past": ["p4_seat_stone", "p4_clasp_set", "p4_chain_cut", "p4_gareth_sent", "p4_osvin_rung"]
  },
  "sections": {
    "west": {"road": "서쪽 들길", "ranch": "목장", "slope": "요새 비탈", "yard": "요새 마당"},
    "forge": {"guard": "당번방", "hub": "위층 서쪽", "sidegate": "샛문", "scale": "저울방", "rail": "위층 동쪽", "corridor": "불길 회랑", "cooling": "식힘방", "furnace": "용광로의 닻"}
  },
  "spawns": {
    "west_now": ["default", "from_eshville", "bell", "yard", "from_forge"],
    "west_past": ["default", "from_eshville", "bell", "yard", "from_forge"],
    "forge_now": ["default", "stair", "bell", "rail", "cooling", "anchor"],
    "forge_past": ["default", "stair", "bell", "anchor"]
  },
  "addToExisting": {},
  "changedExits": ["eshville_now/to_west", "eshville_past/to_west"],
  "exits": [
    {"area": "eshville_now", "id": "to_west", "to": "west_now", "spawn": "from_eshville", "label": "성문 밖", "locked": "story:westgate", "if": "p4_open", "shutIf": [["p4_open", "!p4_pot_given"]], "says": "pot_first"},
    {"area": "eshville_past", "id": "to_west", "to": "west_past", "spawn": "from_eshville", "label": "성문 밖", "locked": "story:westgate", "if": "p4_open", "shutIf": [["p4_open", "!p4_pot_given"]], "says": "pot_first"},
    {"area": "west_now", "id": "to_eshville", "to": "eshville_now", "spawn": "from_west", "label": "에슈빌", "locked": null},
    {"area": "west_past", "id": "to_eshville", "to": "eshville_past", "spawn": "from_west", "label": "에슈빌", "locked": null},
    {"area": "west_now", "id": "to_forge", "to": "forge_now", "spawn": "stair", "label": "지하 대장간", "locked": null},
    {"area": "west_past", "id": "to_forge", "to": "forge_past", "spawn": "stair", "label": "지하 대장간", "locked": null},
    {"area": "forge_now", "id": "to_yard", "to": "west_now", "spawn": "from_forge", "label": "요새 마당", "locked": null},
    {"area": "forge_past", "id": "to_yard", "to": "west_past", "spawn": "from_forge", "label": "요새 마당", "locked": null, "shutIf": [["!p4_clasp_set"], ["done:ev6_chain_talk", "!done:ev6_let_go"]], "says": "bell_unfinished"}
  ],
  "sharedEvents": ["bell.ring", "rest", "ring.hook", "shop.rook"],
  "hotspots": [
    {"area": "west_now", "id": "ranch_bell", "kind": "bell", "event": "bell.ring", "label": "종 치기"},
    {"area": "west_now", "id": "yard_bell", "kind": "bell", "event": "bell.ring", "label": "종 치기"},
    {"area": "west_now", "id": "ranch_rest", "kind": "rest", "event": "rest", "label": "촛불"},
    {"area": "west_past", "id": "ranch_bell", "kind": "bell", "event": "bell.ring", "label": "종 치기"},
    {"area": "west_past", "id": "yard_bell", "kind": "bell", "event": "bell.ring", "label": "종 치기"},
    {"area": "west_past", "id": "ranch_rest", "kind": "rest", "event": "rest", "label": "촛불"},
    {"area": "west_now", "id": "fort_wall", "kind": "sign", "event": "sign.wall", "label": "벽의 글"},
    {"area": "forge_now", "id": "hub_bell", "kind": "bell", "event": "bell.ring", "label": "종 치기", "shutIf": [["!done:ev6_gate_clear"]], "says": "hub_bell_wait"},
    {"area": "forge_now", "id": "hub_rest", "kind": "rest", "event": "rest", "label": "촛불"},
    {"area": "forge_now", "id": "anchor_forge", "kind": "bell", "event": "anchor.forge", "label": "닻종"},
    {"area": "forge_past", "id": "hub_bell", "kind": "bell", "event": "bell.ring", "label": "종 치기", "shutIf": [["!p4_clasp_set"], ["done:ev6_chain_talk", "!done:ev6_let_go"]], "says": "bell_unfinished"},
    {"area": "forge_past", "id": "hub_rest", "kind": "rest", "event": "rest", "label": "촛불"},
    {"area": "forge_past", "id": "anchor_forge", "kind": "bell", "event": "anchor.forge", "label": "닻종"},
    {"area": "forge_now", "id": "roster", "kind": "sign", "event": "sign.roster", "label": "당번 돌"},
    {"area": "forge_now", "id": "gap_ring", "kind": "ring", "event": "ring.hook", "label": "채찍 걸기", "state": "p4_chain_cut"},
    {"area": "forge_now", "id": "cool_rest", "kind": "rest", "event": "rest", "label": "촛불"},
    {"area": "forge_now", "id": "rook_forge", "kind": "shop", "event": "shop.rook", "label": "로크의 보따리"},
    {"area": "forge_now", "id": "osvin_stone", "kind": "sign", "event": "sign.osvin", "label": "종 곁의 돌"},
    {"area": "forge_past", "id": "oath_answer", "kind": "sign", "event": "oath.answer", "label": "답한다", "note": "stands only while ev6_answer is done and p4_osvin_rung is not"}
  ],
  "triggers": [
    {"area": "west_now", "id": "ghosts_near", "event": "road.ghosts", "once": false},
    {"area": "west_now", "id": "chain_near", "event": "ranch.chain", "once": false},
    {"area": "west_now", "id": "ditch_near", "event": "yard.ditch", "once": false},
    {"area": "west_past", "id": "cart_near", "event": "cart.near", "once": false},
    {"area": "west_past", "id": "slab_near", "event": "slab.near", "once": false},
    {"area": "forge_now", "id": "rolf_near", "event": "post.rolf", "once": false},
    {"area": "forge_now", "id": "fire_near", "event": "fire.still", "once": false},
    {"area": "forge_past", "id": "stair_top", "event": "stair.down", "once": false},
    {"area": "forge_now", "id": "voice_1", "event": "fire.voice1", "once": false},
    {"area": "forge_now", "id": "loren_near", "event": "post.loren", "once": false},
    {"area": "forge_now", "id": "markus_near", "event": "post.markus", "once": false},
    {"area": "forge_now", "id": "fire_end", "event": "fire.end", "once": false},
    {"area": "inn_now", "id": "bran_post", "event": "inn.post", "once": false}
  ],
  "enemyGroups": [
    {"area": "west_now", "id": "road_bones", "kinds": {"skeleton_soldier": 4}, "arrive": "they stand up in the cleared fog, 2 and 2", "aim": 12},
    {"area": "west_now", "id": "road_ghosts", "kinds": {"grave_ghost": 3}, "arrive": "from outside the light, one by one", "aim": 11},
    {"area": "west_now", "id": "ranch_chain", "kinds": {"chain_smith": 1}, "arrive": "whistle, red line, then he walks out of the smoke", "aim": 16},
    {"area": "west_past", "id": "cart_corpses", "kinds": {"plague_corpse": 7}, "arrive": "4 round the cart; 3 over the fence when two are left", "aim": 26, "yard": true},
    {"area": "west_now", "id": "yard_smiths", "kinds": {"chain_smith": 2}, "arrive": "one before him, one from the wall 4 s later; never two hooks in the air", "aim": 26, "yard": true},
    {"area": "forge_now", "id": "post_rolf", "kinds": {"ember_knight": 1}, "arrive": "turns his head from the wall; kneels at 0 and goes back to his post", "aim": 14},
    {"area": "forge_now", "id": "gate_rush", "kinds": {"skeleton_soldier": 7, "skeleton_mage": 1, "bat": 4}, "arrive": "3; then 2 and 4 bats; then 2 and the mage; one of each wave goes for Bran", "aim": 45, "yard": true},
    {"area": "forge_past", "id": "side_corpses", "kinds": {"plague_corpse": 4}, "arrive": "2 out of the coal passage, 2 behind", "aim": 14},
    {"area": "forge_past", "id": "stair_armor", "kinds": {"gravekeeper_armor": 1}, "arrive": "stands on the landing", "aim": 28, "yard": true},
    {"area": "forge_past", "id": "forge_corpses", "kinds": {"plague_corpse": 5}, "arrive": "2 after the first blow, 3 after the second; the fire waits while he fights", "aim": 18},
    {"area": "forge_now", "id": "rolf_again", "kinds": {"ember_knight": 1}, "arrive": "at his post, awake at once", "aim": 9},
    {"area": "forge_now", "id": "post_twins", "kinds": {"ember_knight": 2}, "arrive": "back to back; one strikes, the other covers", "aim": 28, "yard": true},
    {"area": "forge_now", "id": "post_bern", "kinds": {"ember_knight": 1, "chain_smith": 1}, "arrive": "he throws coals from the rail; the smith comes when he is hit first", "aim": 26, "yard": true},
    {"area": "forge_past", "id": "chain_waves", "kinds": {"plague_corpse": 6, "chain_smith": 2}, "arrive": "4 corpses; 2 and a smith; the second smith; each wave ends with a stroke", "aim": 55, "yard": true},
    {"area": "forge_now", "id": "gap_bats", "kinds": {"bat": 5}, "arrive": "out of the hole under the hanging chain", "aim": 8},
    {"area": "forge_now", "id": "corridor_bones", "kinds": {"skeleton_soldier": 5}, "arrive": "in a row before the shield: they ride it to the wall", "aim": 10},
    {"area": "forge_now", "id": "post_loren", "kinds": {"ember_knight": 1}, "arrive": "charges at first sight", "aim": 14},
    {"area": "forge_now", "id": "post_markus", "kinds": {"ember_knight": 1}, "arrive": "stands still in the deepest niche until Bran is 260 px away", "aim": 14},
    {"area": "forge_now", "id": "captain", "kinds": {"gareth": 1}, "arrive": "the boss (section 6)", "aim": 270},
    {"area": "forge_past", "id": "door_dead", "kinds": {"plague_corpse": 8}, "arrive": "3, 3, 2 through one door while Osvin frees the rope", "aim": 38, "yard": true},
    {"area": "west_now", "id": "road_dead", "kinds": {"skeleton_soldier": 6, "plague_corpse": 4, "gravekeeper_armor": 1}, "arrive": "6 on the road; 4 through the fence; the armour last", "aim": 34, "yard": true}
  ],
  "kinds": {
    "ember_knight": {"name": "불씨 기사", "model": "ember_knight", "standIn": "gravekeeper_armor", "ai": "ember_knight", "hp": 150},
    "chain_smith": {"name": "사슬 대장장이", "model": "chain_smith", "standIn": "gravekeeper_armor", "ai": "chain_smith", "hp": 320},
    "gareth": {"name": "가레스", "model": "gareth", "standIn": "gravekeeper_armor", "ai": "gareth", "boss": true, "hp": 5200}
  },
  "models": ["bran", "gareth", "p_gareth_helm", "osvin", "ember_knight"],
  "modelsNamed": ["chain_smith", "greta"],
  "handProps": ["w_dawn_shield", "w_great_axe", "w_forge_hammer", "w_watch_halberd", "w_scale_blade", "w_scale_shield", "w_coal_shovel", "w_long_spear", "w_flanged_mace", "p_ember_pot"],
  "people": {"bran": "브란", "gareth": "가레스", "osvin": "오스빈", "greta": "그레타", "carter": "수레꾼", "smith_son": "하드윈의 아들", "fire_voice": "불 속의 목소리", "bran_young": "어린 브란"},
  "knights": [
    {"id": "rolf", "name": "롤프", "prop": "w_watch_halberd", "flag": "p4_rolf_sent", "post": "guard", "left": 6},
    {"id": "ian", "name": "이안", "prop": "w_scale_blade", "flag": "p4_ian_sent", "post": "scale", "left": 5},
    {"id": "dit", "name": "디트", "prop": "w_scale_shield", "flag": "p4_dit_sent", "post": "scale", "left": 4},
    {"id": "bern", "name": "베른", "prop": "w_coal_shovel", "flag": "p4_bern_sent", "post": "rail", "left": 3},
    {"id": "loren", "name": "로렌", "prop": "w_long_spear", "flag": "p4_loren_sent", "post": "corridor", "left": 2},
    {"id": "markus", "name": "마커스", "prop": "w_flanged_mace", "flag": "p4_markus_sent", "post": "corridor", "left": 1}
  ],
  "bells": [
    {"id": "ranch_bell", "area": "west", "place": "ranch", "nights": "both", "event": "bell.ring", "travel": true, "name": "목장 길종", "spawn": "bell", "awake": ["done:ev6_greta"]},
    {"id": "yard_bell", "area": "west", "place": "fort", "nights": "both", "event": "bell.ring", "travel": true, "name": "요새 마당의 종", "spawn": "yard", "awake": ["done:ev6_osvin"]},
    {"id": "hub_bell", "area": "forge", "place": "fort", "nights": "both", "event": "bell.ring", "travel": false},
    {"id": "anchor_forge", "area": "forge", "place": "fort", "nights": "both", "event": "anchor.forge", "travel": false}
  ],
  "bellMarks": [
    {"id": "slab", "area": "west_past", "verb": "민다", "flag": "p4_slab_over"},
    {"id": "seat", "area": "forge_past", "verb": "받친다", "flag": "p4_seat_stone"},
    {"id": "clasp", "area": "forge_past", "verb": "벼린다", "flag": "p4_clasp_set"},
    {"id": "count_chain", "area": "forge_past", "verb": "끊는다", "flag": "p4_chain_cut"},
    {"id": "anchor_forge", "area": "forge_past", "verb": "답한다", "flag": "p4_osvin_rung"}
  ],
  "lightables": [
    {"area": "west_now", "id": "fog_1", "kind": "fog", "group": "road"},
    {"area": "west_now", "id": "fog_2", "kind": "fog", "group": "road"}
  ],
  "mirrors": [],
  "stands": ["stand_road"],
  "wind": [],
  "stillFires": [
    {"id": "r1", "area": "forge_now", "flag": "p4_hall_thaw"}
  ],
  "suns": [
    {"id": "scale_w", "area": "forge_now", "section": "scale", "r": 70, "does": "holds the west plate"},
    {"id": "cool_door", "area": "forge_now", "section": "cooling", "r": 70, "does": "lifts the fallen door"},
    {"id": "arena_n", "area": "forge_now", "section": "furnace", "r": 70, "does": "faces the charge"},
    {"id": "arena_s", "area": "forge_now", "section": "furnace", "r": 70, "does": "faces the charge"},
    {"id": "road_gate", "area": "west_now", "section": "road", "r": 70, "does": "plugs the gap in the fence"}
  ],
  "leans": [
    {"id": "slab", "area": "west_past", "secs": 0.6, "run": 300, "axis": "x+", "flag": "p4_slab_over"},
    {"id": "seat", "area": "forge_past", "secs": 0.6, "run": 120, "axis": "x+", "flag": "p4_seat_stone"}
  ],
  "plates": [
    {"id": "scale", "area": "forge_now", "ids": ["scale_w", "scale_e"], "hold": 1.0, "when": "done:ev6_scale_clear", "flag": "p4_scale_open"}
  ],
  "grates": [
    {"id": "g1", "area": "forge_now", "section": "sidegate", "x": 1020, "z": 590, "w": 180, "up": 1.6, "down": 1.2, "warn": 0.8, "dmg": 12},
    {"id": "g2", "area": "forge_now", "section": "sidegate", "x": 1020, "z": 710, "w": 180, "up": 1.6, "down": 1.2, "warn": 0.8, "dmg": 12},
    {"id": "g3", "area": "forge_now", "section": "sidegate", "x": 1020, "z": 830, "w": 180, "up": 1.6, "down": 1.2, "warn": 0.8, "dmg": 12}
  ],
  "flames": [
    {"id": "f1", "area": "forge_now", "section": "corridor", "z": 900, "on": 1.6, "off": 1.4, "warn": 0.5},
    {"id": "f2", "area": "forge_now", "section": "corridor", "z": 1250, "on": 1.6, "off": 1.4, "warn": 0.5},
    {"id": "f3", "area": "forge_now", "section": "corridor", "z": 1700, "on": 1.6, "off": 1.4, "warn": 0.5},
    {"id": "f4", "area": "forge_now", "section": "corridor", "z": 2150, "on": 1.6, "off": 1.4, "warn": 0.5}
  ],
  "flags": {
    "p4_open": {"means": "조각 4가 열렸다 (서쪽에서 모루 소리가 나고, 그 밤의 대장간은 아들이 지킨다)", "world": true, "quiet": false, "set": ["ev6_open"], "read": ["area:eshville_now/to_west", "area:eshville_past/to_west", "area:eshville_past/smith_son", "ev6_open_card", "ev6_waits", "ev6_pot", "ev6_talk_elise", "ev6_talk_alberto", "ev6_son_order"]},
    "p4_pot_given": {"means": "하드윈의 불씨통을 받았다", "world": false, "quiet": false, "set": ["ev6_pot"], "read": ["ev6_pot", "rules:exit to_west (shutIf)"]},
    "p4_slab_over": {"means": "그 밤에 다릿돌을 밀어 도랑에 걸었다", "world": true, "quiet": true, "set": ["ev6_slab"], "read": ["area:west_past/slab", "area:west_now/slab", "ev6_ditch", "ev6_osvin", "ev6_cart", "ev6_slab_ready", "ev6_yard_now", "chronicle:ditch_stone"]},
    "p4_hall_thaw": {"means": "당번방 문에 멈춰 있던 불이 풀렸다", "world": true, "quiet": true, "set": ["ev6_thaw"], "read": ["area:forge_now/still_fire", "ev6_still_near"]},
    "p4_seat_stone": {"means": "그 밤에 샛문 밑에 받침돌을 밀어 넣었다", "world": true, "quiet": true, "set": ["ev6_seat"], "read": ["area:forge_past/seat", "area:forge_now/seat", "ev6_gate", "ev6_side_past", "ev6_stair", "ev6_smith", "ev6_bran_seat", "chronicle:side_gate_stone"]},
    "p4_clasp_set": {"means": "단장의 목가리개에 밖에서 열리는 조임쇠를 달았다", "world": true, "quiet": true, "set": ["ev6_clasp"], "read": ["area:forge_past/collar", "ev6_smith", "ev6_chain_talk", "ev6_back_2", "ev6_bran_seat", "rules:shutIf forge_past", "rules:gareth clasp", "chronicle:captain_collar"]},
    "p4_bran_free": {"means": "브란이 샛문에서 풀려났다 (부르면 온다, 1단계)", "world": true, "quiet": true, "set": ["ev6_bran_seat"], "read": ["area:forge_now/bran", "ev6_back_2", "ev6_bran_seat", "ev6_rolf_2", "rules:callers"]},
    "p4_rolf_sent": {"means": "롤프의 자리를 교대했다 (은패 하나가 뒤집히고 모루가 한 번 덜 친다)", "world": true, "quiet": true, "set": ["ev6_relief_rolf"], "read": ["area:forge_now/roster_plates", "rules:strokes", "ev6_rolf_2", "area:forge_now/scale_in"]},
    "p4_ian_sent": {"means": "이안의 자리를 교대했다 (은패 하나가 뒤집히고 모루가 한 번 덜 친다)", "world": true, "quiet": true, "set": ["ev6_relief_ian"], "read": ["area:forge_now/roster_plates", "rules:strokes"]},
    "p4_dit_sent": {"means": "디트의 자리를 교대했다 (은패 하나가 뒤집히고 모루가 한 번 덜 친다)", "world": true, "quiet": true, "set": ["ev6_relief_dit"], "read": ["area:forge_now/roster_plates", "rules:strokes"]},
    "p4_bern_sent": {"means": "베른의 자리를 교대했다 (은패 하나가 뒤집히고 모루가 한 번 덜 친다)", "world": true, "quiet": true, "set": ["ev6_relief_bern"], "read": ["area:forge_now/roster_plates", "rules:strokes"]},
    "p4_loren_sent": {"means": "로렌의 자리를 교대했다 (은패 하나가 뒤집히고 모루가 한 번 덜 친다)", "world": true, "quiet": true, "set": ["ev6_relief_loren"], "read": ["area:forge_now/roster_plates", "rules:strokes"]},
    "p4_markus_sent": {"means": "마커스의 자리를 교대했다 (은패 하나가 뒤집히고 모루가 한 번 덜 친다)", "world": true, "quiet": true, "set": ["ev6_relief_markus"], "read": ["area:forge_now/roster_plates", "rules:strokes", "ev6_corridor_end"]},
    "p4_scale_open": {"means": "저울방의 문이 열려 있다", "world": true, "quiet": true, "set": ["ev6_scale_door"], "read": ["area:forge_now/scale_door"]},
    "p4_chain_cut": {"means": "그 밤에 하드윈 1세가 닻을 묶은 백작의 사슬을 끊었다", "world": true, "quiet": true, "set": ["ev6_chain"], "read": ["area:forge_past/count_chain", "area:forge_now/count_chain", "ev6_rail", "ev6_chain_talk", "ev6_breathes", "ev6_loan", "rules:flames", "chronicle:chained_smith"]},
    "p4_hammer_lent": {"means": "브란에게 하드윈 1세의 망치를 빌려주었다", "world": false, "quiet": false, "set": ["ev6_loan"], "read": ["ev6_loan", "rules:KITS.bran weapon"]},
    "p4_corridor_out": {"means": "불길 회랑의 불이 꺼졌다", "world": true, "quiet": true, "set": ["ev6_corridor_end"], "read": ["area:forge_now/corridor_fire", "ev6_captain"]},
    "p4_cool_open": {"means": "식힘방의 무너진 문이 열려 있다 (위층으로 가는 지름길)", "world": true, "quiet": true, "set": ["ev6_cool_door"], "read": ["area:forge_now/cool_door"]},
    "p4_gareth_knelt": {"means": "가레스가 무릎을 꿇었다", "world": false, "quiet": false, "set": ["ev6_gareth_kneel"], "read": ["ev6_captain", "ev6_retry"]},
    "p4_gareth_sent": {"means": "가레스를 조종으로 보냈다", "world": true, "quiet": true, "set": ["ev6_gareth_sent"], "read": ["area:forge_now/arena_fire", "area:forge_past/osvin", "ev6_anchor_cross", "ev6_anchor_past", "chronicle:captain_gareth"]},
    "p4_osvin_rung": {"means": "그 밤에 오스빈이 닻종을 쳤다", "world": true, "quiet": true, "set": ["ev6_oath"], "read": ["area:forge_past/anchor_rope", "area:forge_now/anchor_rope", "ev6_anchor_cross", "ev6_anchor_past", "ev6_anchor_back", "ev6_anchor_home", "chronicle:forge_anchor"]},
    "p4_forge_rung": {"means": "오늘 밤 브란이 닻종으로 답했다 (멈춘 불이 모두 풀렸다)", "world": true, "quiet": true, "set": ["ev6_anchor_home"], "read": ["area:forge_now/still_red", "ev6_anchor_back", "ev6_anchor_home", "chronicle:forge_anchor"]},
    "p4_bran_joined": {"means": "브란이 합류했다 (방패 2단계)", "world": true, "quiet": false, "set": ["ev6_anchor_home"], "read": ["area:eshville_now/bran", "area:inn_now/bran", "area:west_now/road_dead", "area:forge_now/bran", "ev6_talk_elise", "ev6_talk_alberto", "ev6_road_dead", "ev6_hammer", "rules:callLevel"]},
    "p4_hammer_home": {"means": "하드윈에게 할아버지의 망치와 마지막 말을 전했다", "world": false, "quiet": false, "set": ["ev6_hammer"], "read": ["ev6_hammer", "ev6_inn_door", "ev6_inn_night", "chronicle:chained_smith"]},
    "p4_inn_night_2": {"means": "브란이 온 여관의 밤을 보았다 (방패 3단계)", "world": false, "quiet": false, "set": ["ev6_post"], "read": ["ev6_inn_door", "ev6_inn_night", "ev6_post", "ev6_inn_again", "rules:callLevel", "ui:innList"]}
  },
  "reusedFlags": ["pending_change", "never", "whip_left", "inn_night_1"],
  "check": {
    "bossGroups": ["captain"],
    "freeGroups": [],
    "wokenElsewhere": [],
    "shownBy": ["p4_bran_free"],
    "buttons": ["막기", "방패", "필살기"]
  },
  "tables": {
    "who": {"bran": {"title": "새벽 서약의 마지막 기사", "eras": ["now"], "model": "bran", "voice": "하오체(~소, ~오). 단장에게만 합쇼체. 짧고 낮다.", "portrait": "bran", "moods": {"grim": "bran__grim", "moved": "bran__moved"}}, "gareth": {"title": "진홍의 갑주군주", "eras": ["now"], "model": "gareth", "voice": "해라체(~느냐, ~구나). 느리고 무겁다.", "portrait": "gareth", "moods": {"bare": "gareth__bare"}}, "osvin": {"title": "요새에 혼자 남은 늙은 기사", "eras": ["past"], "model": "osvin", "voice": "하게체(~네, ~게). 마르고 다정하다.", "portrait": "osvin"}, "greta": {"title": "불탄 목장의 주인", "eras": ["now"], "model": "greta", "voice": "씩씩한 반말(~야, ~어).", "portrait": "greta"}, "carter": {"title": "목장의 수레꾼", "eras": ["past"], "model": "villager_m", "voice": "해요체에 가까운 합쇼체. 숨이 차다."}, "smith_son": {"title": "하드윈 1세의 아들", "eras": ["past"], "model": "villager_m", "voice": "합쇼체(~습니다). 공손하다."}, "fire_voice": {"title": "그 밤에 남은 목소리", "eras": ["now"], "voice": "해라체. 불 너머에서 들린다."}, "bran_young": {"title": "열여섯 살의 종자", "eras": ["now"], "voice": "합쇼체. 울음을 참는다."}},
    "unlock": {"chained_smith": ["p4_hammer_home"], "ditch_stone": ["done:ev6_yard_now"], "side_gate_stone": ["p4_bran_free"], "captain_collar": ["done:ev6_clasp_open"], "forge_anchor": ["p4_forge_rung"], "last_watch": ["done:ev6_wall_letter"], "dawn_order": ["done:ev6_roster"], "captain_gareth": ["p4_gareth_sent"]},
    "show": {"chained_smith": ["p4_open"]},
    "moods": {"ev6_gate": {"0": ["bran", "grim"], "2": ["bran", "grim"]}, "ev6_loren": {"0": ["bran", "grim"]}, "ev6_handover": {"0": ["bran", "grim"]}, "ev6_loan": {"2": ["bran", "moved"]}, "ev6_relief_markus": {"2": ["bran", "moved"]}, "ev6_gareth_kneel": {"0": ["gareth", "bare"], "2": ["gareth", "bare"], "4": ["gareth", "bare"], "3": ["bran", "moved"]}, "ev6_gareth_sent": {"0": ["gareth", "bare"], "2": ["bran", "moved"]}, "ev6_post": {"1": ["bran", "moved"], "2": ["bran", "moved"]}, "ev6_fog": {"0": ["sera", "brave"]}, "ev6_road_dead": {"0": ["sera", "brave"]}},
    "split": {"ev6_inn_night": [7, 4], "ev6_oath": [3, 2]}
  },
  "items": {
    "ember_pot": {"name": "불씨통", "kind": "key", "icon": "firepot", "desc": "대장간의 불씨가 담긴 쇠통. 뚜껑의 도장이 닳아 있다."},
    "old_hammer": {"name": "하드윈 1세의 망치", "kind": "key", "icon": "hammer", "desc": "백 년 전의 대장장이가 던져 준 망치. 임자가 있다.", "gone": "하드윈에게 돌려주었습니다."}
  },
  "reusedItems": [],
  "choices": {},
  "chronicle": {
    "chained_smith": {"order": 18, "kind": "blank", "title": "끌려간 대장장이", "text": "1697년, 대장장이 하드윈이 요새에서 불타는 사슬에 끌려갔다. 까닭은 적혀 있지 않다.", "past": "그 밤 — 하드윈 1세가 닻종을 묶은 백작의 사슬을 끊었다.", "now": "오늘 밤 — 망치와 마지막 말이 손자에게 닿았다. 불은 꺼지지 않았다.", "pastTitle": "끊어 낸 사슬", "nowTitle": "돌아온 망치", "did": ["p4_chain_cut"], "place": {"area": "forge_past", "at": "count_chain", "if": ["p4_clasp_set"]}},
    "ditch_stone": {"order": 19, "kind": "blank", "title": "요새 마당의 도랑", "text": "요새의 다리는 두 번 탔다. 도랑은 비어 있다.", "past": "그 밤 — 오스빈과 함께 다릿돌을 걸었다.", "now": "오늘 밤 — 이끼 낀 돌이 백 년째 걸려 있다.", "pastTitle": "도랑에 건 돌", "nowTitle": "백 년 된 돌다리", "did": ["p4_slab_over"], "place": {"area": "west_past", "at": "slab", "if": ["done:ev6_ditch"]}},
    "side_gate_stone": {"order": 26, "kind": "blank", "title": "샛문의 돌", "text": "요새의 샛문은 받칠 것이 없어 자꾸 내려앉는다.", "past": "그 밤 — 문 밑에 받침돌을 밀어 넣었다.", "now": "오늘 밤 — 브란이 그 돌에 앉아 있었다.", "pastTitle": "문을 받친 돌", "nowTitle": "브란이 앉은 돌", "did": ["p4_seat_stone"], "place": {"area": "forge_past", "at": "seat", "if": ["done:ev6_gate_clear"]}},
    "captain_collar": {"order": 27, "kind": "blank", "title": "단장의 목가리개", "text": "단장의 갑옷은 안에서 열 수 없다. 십 년 전에도 열리지 않았다.", "past": "그 밤 — 앞에서 세게 치면 열리는 조임쇠를 달았다.", "now": "오늘 밤 — 브란의 방패가 돌진을 받자 조임쇠가 열렸다.", "pastTitle": "새로 단 조임쇠", "nowTitle": "열린 목가리개", "did": ["p4_clasp_set"], "place": {"area": "forge_past", "at": "collar", "if": ["p4_seat_stone"]}},
    "last_watch": {"order": 28, "kind": "line", "title": "벽에 남은 글", "text": "요새가 불탄 밤에 로렌과 마커스가 벽에 글을 남겼다. 가장 어린 종자는 샛길로 살아 나갔다.", "era": "now"},
    "dawn_order": {"order": 29, "kind": "line", "title": "새벽 서약 기사단", "text": "백 년마다 붉은 달보다 십 년 먼저 무너지고, 다시 섰다. 마지막 당번은 일곱 명이다.", "era": "now"},
    "captain_gareth": {"order": 30, "kind": "line", "title": "진홍의 갑주군주", "text": "새벽 서약의 마지막 단장 가레스는 형제들을 살리려고 무릎을 꿇었다. 백작은 약속을 지키지 않았다. 1797년, 브란이 그의 자리를 교대했다.", "era": "now"},
    "forge_anchor": {"order": 31, "kind": "blank", "title": "용광로의 닻", "text": "지하 대장간의 닻종은 붉은 사슬에 묶여 있다.", "past": "그 밤 — 오스빈이 풀려난 닻종을 쳤다.", "now": "오늘 밤 — 브란이 망치로 답했다. 멈춘 불이 모두 꺼졌다.", "pastTitle": "오스빈이 울린 종", "nowTitle": "브란이 답한 종", "did": ["p4_osvin_rung"], "place": {"area": "forge_past", "at": "anchor_forge", "if": ["p4_gareth_sent"]}}
  },
  "objectives": {
    "leave_inn": "여관 밖으로 나간다",
    "see_hadwin": "대장간의 하드윈을 만난다",
    "to_west": "서쪽 성문으로 나간다",
    "to_ranch": "안개를 걷고 목장으로 간다",
    "to_fort": "비탈을 올라 요새로 간다",
    "yard_to_past": "마당의 종에서 그 밤으로",
    "save_cart": "목장의 돌 수레를 지킨다",
    "back_to_osvin": "마당의 오스빈에게 간다",
    "lean_slab": "다릿돌을 도랑에 밀어 건다",
    "yard_back": "마당의 종에서 오늘 밤으로",
    "to_forge": "지하 대장간으로 내려간다",
    "find_groan": "쇠가 우는 곳을 찾는다",
    "guard_bran": "문을 받친 기사를 지킨다",
    "gate_to_past": "위층의 종에서 그 밤으로",
    "lean_seat": "받침돌을 문 밑에 민다",
    "to_smith_past": "아래층 대장장이에게 간다",
    "beat_clasp": "하얗게 단 쇠를 세 번 친다",
    "hub_back": "위층의 종에서 오늘 밤으로",
    "see_bran": "샛문의 기사에게 간다",
    "relieve_rolf": "당번방의 롤프를 교대한다",
    "to_scale": "샛문 너머 저울방으로 간다",
    "hold_plates": "두 저울판을 함께 누른다",
    "to_rail": "위층 동쪽으로 나간다",
    "chain_to_past": "그 밤의 대장장이에게 간다",
    "guard_smith": "대장장이를 지킨다",
    "carry_hammer": "망치를 들고 위층의 종으로",
    "swing_gap": "끊긴 사슬에 채찍을 건다",
    "walk_fire": "방패를 들고 불길을 지난다",
    "to_cool": "식힘방으로 간다",
    "to_captain": "용광로의 닻으로 간다",
    "open_collar": "가레스의 목가리개를 연다",
    "bran_captain": "브란 — 단장의 돌진을 받는다",
    "send_captain": "조종으로 가레스를 보낸다",
    "anchor_to_past": "닻종에서 그 밤으로 건넌다",
    "hold_door": "종을 칠 때까지 문을 지킨다",
    "answer_oath": "오스빈의 말에 답한다",
    "anchor_to_now": "닻종에서 오늘 밤으로",
    "clear_road": "마을로 가는 길을 지킨다",
    "bring_hammer": "하드윈에게 망치를 전한다",
    "take_post": "문 앞의 브란에게 간다",
    "r4_end": "이야기는 다음 편에서 이어진다"
  },
  "reusedObjectives": ["to_inn", "sit_table"],
  "prompts": {
    "fog_part": {"action": "skill1", "until": "play.light:fog", "label": "안개", "tip": "「등불」을 누르면 세라의 빛이 안개를 걷습니다."},
    "chain_hook": {"action": "dash", "until": "play.hookHeld", "label": "사슬 갈고리", "tip": "붉은 줄이 보이면 멈춰 서서 「구르기」로 막으세요."},
    "lean": {"action": null, "until": "play.lean", "label": "밀기", "tip": "종 무늬가 있는 돌에 몸을 대고 밀면 미끄러집니다."},
    "iron_glow": {"action": "attack", "until": "play.glowHit", "label": "달아오른 쇠", "tip": "쇠가 붉게 달아올랐을 때 치면 더 크게 다칩니다."},
    "still_fire": {"action": "ult", "until": "play.thaw", "label": "멈춘 불", "tip": "멈춘 불 앞에서 「종」을 짧게 누르면 불이 풀립니다."},
    "white_heat": {"action": "attack", "until": "play.heat", "label": "벼리기", "tip": "쇠가 하얗게 빛날 때 「공격」을 누르세요."},
    "bran_call": {"action": "skill1", "until": "play.ally", "label": "브란의 방패", "tip": "「방패」를 누르면 브란이 앞으로 뛰어들어 막아 줍니다."},
    "relief": {"action": "skill1", "until": "play.relief", "label": "교대", "tip": "무릎 꿇은 기사 곁에서 「방패」를 누르면 교대합니다."},
    "sun_mark": {"action": "skill1", "until": "play.ally", "label": "해 무늬", "tip": "해 무늬 곁에서 「방패」를 누르면 브란이 버텨 섭니다."},
    "wheel": {"action": "skill1", "until": "play.wheel", "label": "누구를 부를까", "tip": "「방패」를 길게 누르면 부를 사람을 고를 수 있습니다."},
    "let_go": {"action": "attack", "until": "play.letGo", "label": "불씨통", "tip": "「공격」에서 손을 떼면 불씨통의 뚜껑이 열립니다."},
    "bran_guard": {"action": "dash", "until": "play.gustHeld", "label": "방패", "tip": "「막기」를 누른 채 걸으면 불길 속을 지나갑니다."},
    "bran_ram": {"action": "dash", "until": "play.ram", "label": "들이받기", "tip": "「막기」를 누른 채로 치면 앞으로 들이받습니다."},
    "clasp": {"action": "skill1", "until": "play.clasp", "label": "목가리개", "tip": "바닥이 붉게 빛나면 「방패」로 돌진을 받으세요."},
    "bran_push": {"action": "dash", "until": "play.clasp", "label": "되밀기", "tip": "돌진을 「막기」로 받은 채 앞으로 밀어붙이세요."},
    "dawn_wall": {"action": "skill2", "until": "play.rays", "label": "새벽 서약", "tip": "빛살 다섯이 모이면 「필살기」를 누르세요."}
  },
  "toasts": {
    "anvil_far": "서쪽에서 모루 소리가 들려옵니다.",
    "pot_first": "먼저 대장간의 하드윈을 만나야 합니다.",
    "slab_home": "다릿돌이 도랑에 걸렸습니다.",
    "thawed": "멈춰 있던 불이 다 타고 꺼졌습니다.",
    "seat_home": "받침돌이 샛문 밑에 자리를 잡았습니다.",
    "clasp_home": "목가리개에 새 조임쇠를 달았습니다.",
    "plate_one": "당번 돌의 은패 하나가 뒤집혔습니다.",
    "hub_bell_wait": "먼저 쇠가 우는 소리를 따라가야 합니다.",
    "bell_unfinished": "이 밤에 할 일이 아직 남아 있습니다.",
    "scale_shut": "저울방의 문이 잠겨 있습니다.",
    "plate_shut": "저울판 하나만으로는 문이 열리지 않습니다.",
    "door_up": "위층으로 올라가는 길이 열렸습니다.",
    "clasp_shut": "목가리개가 닫혀 있어 깊이 다치지 않습니다.",
    "bran_past": "그 밤에는 브란을 부를 수 없습니다.",
    "bran_with": "브란이 함께합니다. 방패가 더 오래 버팁니다.",
    "ring_pass": "종소리가 늑대 고개까지 닿습니다.",
    "candle_smith": "제단의 촛불이 한 자루 늘었습니다.",
    "shield_grown": "브란의 방패가 더 오래, 더 자주 막아 줍니다.",
    "no_echo": "브란에게는 종 조각이 없습니다."
  },
  "banners": {
    "ch5": {"title": "5장 — 새벽의 서약", "sub": "일곱 번 치고, 한 번 쉰다"},
    "end4": {"title": "달이 세 칸 기울었다", "sub": "종소리가 고개까지 닿는다"},
    "slab_changed": {"title": "오늘 밤이 달라졌다", "sub": "도랑에 돌다리가 걸려 있다"},
    "gate_changed": {"title": "오늘 밤이 달라졌다", "sub": "쇠문이 더는 울지 않는다"},
    "fire_changed": {"title": "오늘 밤이 달라졌다", "sub": "불길이 숨을 쉰다"},
    "play_bran": {"title": "브란 — 불길 회랑", "sub": "이번엔 앞으로"},
    "play_bran_boss": {"title": "브란 — 용광로의 닻", "sub": "여긴 내 근무요"}
  },
  "strips": ["ch5", "end4"],
  "boss": {
    "gareth": {"name": "진홍의 갑주군주 가레스", "sub": "새벽 서약의 마지막 단장"},
    "attacks": {"gareth": ["큰 베기", "내려찍기", "어깨치기", "돌진", "닻사슬", "모루 치기"]}
  },
  "endings": {
    "r4": {"title": "블러드 녹턴", "sub": "종소리가 고개까지 닿는다", "home": "에슈빌", "far": ["늑대 고개"], "cont": "이야기는 다음 종소리로 이어진다", "rows": ["이 밤에 남아 계속한다", "처음 화면으로 나간다"]}
  },
  "screens": {
    "map": {"rings": [250, 370, 500], "places": [{"id": "ranch", "name": "불탄 목장", "x": -330, "y": -190, "art": "ranch", "replaces": "ranch", "open": ["p4_open"], "seen": {"now": ["done:ev6_greta"], "past": ["done:ev6_cart"]}}, {"id": "fort", "name": "요새 터", "x": -150, "y": -420, "art": "fort", "replaces": "fort", "open": ["p4_open"], "seen": {"now": ["done:ev6_ditch"], "past": ["done:ev6_osvin"]}}, {"id": "pass", "name": "늑대 고개", "x": -430, "y": -400, "art": "pass", "ring": 3, "far": true}], "areas": {"west": "ranch", "west/slope": "fort", "west/yard": "fort", "forge": "fort"}, "roads": [["fort", "pass"]]},
    "callers": {"sera": {"name": "세라", "button": "등불"}, "bran": {"name": "브란", "button": "방패"}},
    "inn": {"night2": "교대"},
    "played": {"bran": {"attack": "공격", "jump": "점프", "dash": "막기", "skill1": "버팀", "ult": "교대", "skill2": "필살기"}},
    "letters": [{"id": "ditch", "title": "두 번 탄 요새", "text": "요새는 두 번 탔고 돌만 남았다."}, {"id": "collar", "title": "단장의 갑옷", "text": "단장의 목가리개는 앞에서 열린다."}, {"id": "still", "title": "멈춘 불", "text": "멈춘 불은 종소리에 다시 흐른다."}],
    "scenes": [{"id": "p4_west", "name": "서쪽 들길", "after": "ev6_pot", "min": 213}, {"id": "p4_ditch", "name": "요새 마당의 도랑", "after": "ev6_ditch", "min": 222}, {"id": "p4_watch", "name": "당번방", "after": "ev6_yard_clear", "min": 231}, {"id": "p4_gate", "name": "문을 받친 기사", "after": "ev6_hub", "min": 235}, {"id": "p4_relief", "name": "첫 교대", "after": "ev6_clasp", "min": 247}, {"id": "p4_chain", "name": "세 번만", "after": "ev6_relief_bern", "min": 260}, {"id": "p4_fire", "name": "불길 회랑", "after": "ev6_breathes", "min": 268}, {"id": "p4_captain", "name": "진홍의 갑주군주", "after": "ev6_cool", "min": 277}, {"id": "p4_home", "name": "돌아온 망치", "after": "ev6_road_clear", "min": 296}]
  },
  "shots": {
    "ditch_gap": "low over the black ditch: two charred beam ends, his boots at the edge, the fort's broken tooth before the red moon",
    "captain_anvil": "over the rail and down: red dark, one horned giant at an anvil, his back to us; the hammer falls seven times and waits",
    "gate_held_up": "a man under a falling iron gate, arms spread, sparks where it rubs; pull back until he is small",
    "collar_told": "the iron collar on the anvil between three pairs of hands, no seam in it",
    "bran_sits": "the gate rests on a mossy stone; Bran sits on it like a man on a bench, shield across his knees",
    "plate_turns": "seven silver plates in the stone; one turns its blank side out",
    "chain_takes": "the furnace mouth opens white; a burning chain round the smith's waist; three men in one line, sliding",
    "ember_shown": "no sound: the open pot in his hands, coals; his thumb on the worn stamp; he looks up and laughs",
    "hammer_passed": "the hammer passes from hand to hand before the breathing fire",
    "last_stroke": "the hammer hangs in the air and does not fall; behind him in the door a half sun of cobalt and gold",
    "shield_under": "from the floor: the axe comes down, a shield slides in under it, sparks; Bran's back fills the picture",
    "bare_face": "two hands lift the horned helm; a tired old man looks up at the boy he sent away",
    "captain_rests": "the glow goes out from the feet up to the open clasp; ash falls; the helm rocks and is still",
    "osvin_rings": "the old man's hands on the rope, his face turned from us, shoulders shaking once; the bell swings",
    "osvin_stone": "moss, letters: 「오스빈. 교대가 올 때까지.」; Bran's palm covers them",
    "anchor_hammer": "the hammer strikes the anchor bell three times; the red still fire wakes, turns gold, goes out in rings; the camera rises to the pass",
    "hammer_rings": "the old hammer falls once on the old anvil; the grandson keeps his back to us",
    "inn_five": "five bowls steam on the long table; one chair is empty: its man stands at the door",
    "asleep": "through the half open door: Bran asleep on the edge of a bed, one boot off; the hunter alone at the post, wind"
  },
  "reusedShots": ["years", "table", "beside"],
  "music": {
    "west_now": "v1 track sad",
    "west_past": "v1 track prologue",
    "forge_now": "v1 track s15 at half volume until the captain",
    "forge_past": "v1 track smith",
    "boss_captain": "v1 track boss4",
    "dawn_road": "v1 track s05"
  },
  "reusedMusic": ["table_warm", "dawn_bell", "quiet"],
  "steps": ["hold", "heldBy", "reliefTell"],
  "playEvents": {
    "light": ["id", "kind", "group"],
    "lean": ["id"],
    "thaw": ["id"],
    "hookHeld": ["id"],
    "glowHit": ["id"],
    "heat": ["id", "n"],
    "ally": ["who", "how", "id"],
    "relief": ["id", "n"],
    "plates": ["id"],
    "wheel": ["who"],
    "stroke": ["id", "n"],
    "letGo": ["id"],
    "gustHeld": ["id", "n"],
    "ram": ["n"],
    "clasp": ["id", "n"],
    "rays": ["n"]
  },
  "hostEvents": ["card.closed"],
  "growth": {
    "roadBells": ["bell_hung", "bridge_bell"],
    "resoPerBell": 0.5,
    "resoBase": 3,
    "resoCap": 5,
    "temper": ["whip_tempered"],
    "temperMul": [1, 1.15],
    "candles": ["p4_forge_rung", "p4_hammer_home"]
  },
  "callLevels": [
    {"who": "bran", "level": 1, "stay": 4, "rest": 5, "wave": 180, "flag": "p4_bran_free"},
    {"who": "bran", "level": 2, "stay": 4.5, "rest": 4.5, "wave": 200, "flag": "p4_bran_joined"},
    {"who": "bran", "level": 3, "stay": 5, "rest": 4, "wave": 220, "flag": "p4_inn_night_2"}
  ],
  "balance": {
    "diff": ["story", "normal", "red"],
    "falls": {"beginner": [3, 8], "usual": [0, 3], "good": [0, 1]},
    "bossSeconds": [240, 300],
    "bossFalls": {"beginner": [1, 3], "usual": [0.5, 1.5], "good": [0, 0.3]},
    "markFloor": 0.45,
    "commonSeconds": [8, 18],
    "holdSeconds": [22, 55],
    "hold": ["cart_corpses", "yard_smiths", "gate_rush", "stair_armor", "post_twins", "post_bern", "chain_waves", "door_dead", "road_dead"]
  },
  "standIns": {"bran": "edmund", "gareth": "gravekeeper_armor", "p_gareth_helm": "gravekeeper_armor", "osvin": "alberto", "ember_knight": "gravekeeper_armor", "chain_smith": "gravekeeper_armor", "greta": "marta"},
  "parts": [
    {"id": "scale_in", "areas": ["forge_now"], "flags": {"forge_now": "p4_rolf_sent"}, "from": "locked", "to": "open inward", "move": "swing", "secs": 0.8, "sound": "portcullis", "solid": [true, false]},
    {"id": "slab", "areas": ["west_past", "west_now"], "flags": {"west_past": "p4_slab_over", "west_now": "p4_slab_over"}, "from": "beside the ditch (tonight: nothing)", "to": "across the ditch", "move": "slide", "secs": 0.9, "sound": "slab_slide", "solid": [true, true]},
    {"id": "still_fire", "areas": ["forge_now"], "flags": {"forge_now": "p4_hall_thaw"}, "from": "red, still, solid", "to": "burnt out", "move": "shrink", "secs": 1.4, "sound": "thaw_fire", "solid": [true, false]},
    {"id": "seat", "areas": ["forge_past", "forge_now"], "flags": {"forge_past": "p4_seat_stone", "forge_now": "p4_seat_stone"}, "from": "beside the gate (tonight: nothing)", "to": "under the gate", "move": "slide", "secs": 0.7, "sound": "slab_slide", "solid": [true, true]},
    {"id": "collar", "areas": ["forge_past"], "flags": {"forge_past": "p4_clasp_set"}, "from": "no seam", "to": "the square clasp", "move": "none", "secs": 0, "sound": null, "solid": [false, false]},
    {"id": "roster_plates", "areas": ["forge_now"], "flags": {"forge_now": "p4_rolf_sent|p4_ian_sent|p4_dit_sent|p4_bern_sent|p4_loren_sent|p4_markus_sent"}, "from": "name side out", "to": "blank side out, one plate a flag", "move": "swing", "secs": 0.6, "sound": "plate_turn", "solid": [false, false]},
    {"id": "scale_door", "areas": ["forge_now"], "flags": {"forge_now": "p4_scale_open"}, "from": "shut", "to": "up on its chains", "move": "slide", "secs": 1.2, "sound": "portcullis", "solid": [true, false]},
    {"id": "count_chain", "areas": ["forge_past", "forge_now"], "flags": {"forge_past": "p4_chain_cut", "forge_now": "p4_chain_cut"}, "from": "taut from bell to furnace (tonight red and still)", "to": "cut; tonight its end hangs over the fallen floor", "move": "slide", "secs": 0.8, "sound": "big_chain", "solid": [false, false]},
    {"id": "corridor_fire", "areas": ["forge_now"], "flags": {"forge_now": "p4_corridor_out"}, "from": "breathing fire", "to": "dark", "move": "shrink", "secs": 1.6, "sound": "valve", "solid": [false, false]},
    {"id": "cool_door", "areas": ["forge_now"], "flags": {"forge_now": "p4_cool_open"}, "from": "fallen", "to": "up", "move": "slide", "secs": 1.0, "sound": "portcullis", "solid": [true, false]},
    {"id": "arena_fire", "areas": ["forge_now"], "flags": {"forge_now": "p4_gareth_sent"}, "from": "the rim burns", "to": "embers", "move": "shrink", "secs": 2.4, "sound": "quench", "solid": [false, false]},
    {"id": "anchor_rope", "areas": ["forge_past", "forge_now"], "flags": {"forge_past": "p4_osvin_rung", "forge_now": "p4_osvin_rung"}, "from": "at rest", "to": "it swings and dies away; tonight the stone of Osvin stands beside it", "move": "ring", "secs": 9, "sound": null, "solid": [false, false]},
    {"id": "still_red", "areas": ["forge_now"], "flags": {"forge_now": "p4_forge_rung"}, "from": "every still flame of the house", "to": "gone", "move": "shrink", "secs": 2.0, "sound": "thaw_fire", "solid": [false, false]}
  ],
  "newIcons": ["firepot", "hammer", "shield_sun"],
  "goals": {
    "leave_inn": ["eshville", "now"],
    "see_hadwin": ["eshville", "now"],
    "to_west": ["eshville", "now"],
    "to_ranch": ["ranch", "now"],
    "to_fort": ["fort", "now"],
    "yard_to_past": ["fort", "past"],
    "save_cart": ["ranch", "past"],
    "back_to_osvin": ["fort", "past"],
    "lean_slab": ["fort", "past"],
    "yard_back": ["fort", "past"],
    "to_forge": ["fort", "now"],
    "find_groan": ["fort", "now"],
    "guard_bran": ["fort", "now"],
    "gate_to_past": ["fort", "past"],
    "lean_seat": ["fort", "past"],
    "to_smith_past": ["fort", "past"],
    "beat_clasp": ["fort", "past"],
    "hub_back": ["fort", "past"],
    "see_bran": ["fort", "now"],
    "relieve_rolf": ["fort", "now"],
    "to_scale": ["fort", "now"],
    "hold_plates": ["fort", "now"],
    "to_rail": ["fort", "now"],
    "chain_to_past": ["fort", "past"],
    "guard_smith": ["fort", "past"],
    "carry_hammer": ["fort", "past"],
    "swing_gap": ["fort", "now"],
    "walk_fire": ["fort", "now"],
    "to_cool": ["fort", "now"],
    "to_captain": ["fort", "now"],
    "open_collar": ["fort", "now"],
    "bran_captain": ["fort", "now"],
    "send_captain": ["fort", "now"],
    "anchor_to_past": ["fort", "past"],
    "hold_door": ["fort", "past"],
    "answer_oath": ["fort", "past"],
    "anchor_to_now": ["fort", "past"],
    "clear_road": ["eshville", "now"],
    "bring_hammer": ["eshville", "now"],
    "take_post": ["eshville", "now"],
    "r4_end": ["eshville", "now", "big_bell"]
  },
  "system": {},
  "films": [
    {"id": "ditch_gap", "secs": 5, "on": "ev6_ditch", "falls": "rig"},
    {"id": "years@yard_bell", "secs": 3, "on": "ev_bell_cross", "falls": "the old picture"},
    {"id": "captain_anvil", "secs": 7, "on": "ev6_hub", "falls": "rig"},
    {"id": "gate_held_up", "secs": 6, "on": "ev6_gate", "falls": "rig"},
    {"id": "collar_told", "secs": 4, "on": "ev6_smith", "falls": "rig"},
    {"id": "chain_takes", "secs": 8, "on": "ev6_chain", "falls": "rig, the hold still works"},
    {"id": "ember_shown", "secs": 8, "on": "ev6_let_go", "falls": "one still picture of the open pot"},
    {"id": "last_stroke", "secs": 8, "on": "ev6_captain", "falls": "rig"},
    {"id": "bare_face", "secs": 8, "on": "ev6_gareth_kneel", "falls": "rig"},
    {"id": "captain_rests", "secs": 7, "on": "ev6_gareth_sent", "falls": "rig"},
    {"id": "osvin_rings", "secs": 7, "on": "ev6_oath", "falls": "rig"},
    {"id": "years@anchor_forge", "secs": 3, "on": "ev6_anchor_back", "falls": "the old picture"},
    {"id": "anchor_hammer", "secs": 8, "on": "ev6_anchor_home", "falls": "rig"},
    {"id": "hammer_rings", "secs": 6, "on": "ev6_hammer", "falls": "rig"},
    {"id": "asleep", "secs": 8, "on": "ev6_post", "falls": "rig"}
  ],
  "beds": {
    "west_now": {"loops": ["wind_grave", "blaze"], "once": ["wood_crack_far", "iron_groan", "branch"], "note": "ash; the anvil far off, as many strokes as brothers stand"},
    "west_past": {"loops": ["leaves", "crickets"], "once": ["horse_breath", "chain", "dog"], "note": "warm; one hoist creaks"},
    "forge_now": {"loops": ["deep", "chain"], "once": ["settle", "iron_groan", "plates_rattle"], "note": "the strokes, near; when Gareth stops, nothing"},
    "forge_past": {"loops": ["furnace", "bellows"], "once": ["hammer", "quench", "chain"], "note": "loud and alive; after ev6_let_go the hammer never falls again"}
  },
  "newSounds": ["wood_crack_far", "iron_groan", "horse_breath", "furnace", "bellows", "quench", "plates_rattle", "slab_slide", "thaw_fire", "portcullis", "grate_fall", "big_chain", "valve", "plate_turn", "hook_throw", "hook_shield", "iron_dull", "iron_glow", "molten_drop", "heat_rise", "shield_set", "shield_bash", "shield_ram", "ray_light", "gust_warn", "gust", "clasp_open", "clasp_shut", "axe_stick", "charge_scrape", "dawn_line", "dawn_note", "dawn_wall", "dawn_fall", "relief_note"],
  "sequences": ["ev6_open", "ev6_open_card", "ev6_waits", "ev6_pot", "ev6_talk_elise", "ev6_talk_alberto", "ev6_son_order", "ev6_road", "ev6_fog", "ev6_road_ghosts", "ev6_greta", "ev6_chain_first", "ev6_chain_clear", "ev6_ditch", "ev6_osvin", "ev6_cart", "ev6_cart_clear", "ev6_slab_ready", "ev6_slab", "ev6_yard_now", "ev6_yard_clear", "ev6_wall_letter", "ev6_forge_enter", "ev6_rolf", "ev6_rolf_up", "ev6_roster", "ev6_roster_again", "ev6_still_near", "ev6_thaw", "ev6_hub", "ev6_gate", "ev6_gate_clear", "ev6_side_past", "ev6_side_clear", "ev6_seat", "ev6_stair", "ev6_smith", "ev6_heat_1", "ev6_clasp", "ev6_back_2", "ev6_bran_seat", "ev6_rolf_2", "ev6_relief_rolf", "ev6_scale", "ev6_relief_ian", "ev6_relief_dit", "ev6_scale_clear", "ev6_scale_door", "ev6_rail", "ev6_relief_bern", "ev6_chain_talk", "ev6_stroke_1", "ev6_stroke_2", "ev6_chain", "ev6_let_go", "ev6_breathes", "ev6_loan", "ev6_voice_1", "ev6_loren", "ev6_relief_loren", "ev6_markus", "ev6_relief_markus", "ev6_corridor_end", "ev6_cool", "ev6_cool_door", "ev6_captain", "ev6_clasp_open", "ev6_captain_2", "ev6_handover", "ev6_dawn", "ev6_gareth_kneel", "ev6_gareth_sent", "ev6_retry", "ev6_anchor_cross", "ev6_anchor_past", "ev6_answer", "ev6_oath", "ev6_anchor_back", "ev6_anchor_home", "ev6_osvin_stone", "ev6_road_dead", "ev6_road_clear", "ev6_hammer", "ev6_inn_door", "ev6_inn_night", "ev6_post", "ev6_inn_again"]
}
```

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
| 1 | **STORY** | `data/p4_*.js`, `data/run.js`, `story_check`, `story_walk4` | §3, 8, 9, 10.2 | `story_check --piece 4` 0 errors; pieces 1 and 2 equal to their fixtures; all 87 sequences walked in Node |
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
