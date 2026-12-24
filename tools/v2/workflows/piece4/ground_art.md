# GROUND: art and sound for piece 4 (「브란 편」)
[proposal] = mine. No audio was heard: music is judged from its score.

## 1. How a body comes into the game
| step | tool, numbers |
|---|---|
| 1 sheet | `gpt_image_2_5`, 3:4, 2k, medium, reference KAEL_APOSE (id in `docs/v2/piece2/gen_requests.json`). Paid 0.75; plan 1. Objects 1:1, 1k, 0.5 |
| 2 model | `tripo_h3_1_image_to_3d`, pbr off, `texture_alignment: original_image`. Standard 9: face_limit 12-14k (objects 2.5-6k). Detailed texture + geometry 18: 20k talking hero, 26k boss |
| 3 turn | `tools/v2/char3d_orient.mjs` ALWAYS: models face +X, the rigger expects +Z (8 credits lost once) |
| 4-5 rig | look at 6 sides first (`cast_shot.mjs`); `meshy_rigging`, height in m, one library motion inside: 8. 24 bones, two legs only; motions are shared |
| 6 pack | `char3d_pack.mjs in out --tex=1024` (2048 hero, 512 plain enemy) |
| 7 hands | `hands_bake.py`: a row in SPEC (`kind:'glove'` for gauntlets) gives fingers, +6 joints. Joint limit 40. Iron fists may stay |
| 8 cloth | `cloth_bake.py` puts bones into cloth/hair in the mesh; `char3d/cloth.js` swings it |
| 9 use | READY (`char3d/standins.js`), `CARRIES` (`game/cast.js`: R/L), `KITS` (`play/heroes.js`) |
| 10 check | `castenemy_check.mjs`, `body3d_check.mjs`, a still: does it read at 80 px? |

Card memory: 2048 = 22 MB, 1024 = 5.4, 512 = 1.3. Limits: 110 MB (convent: 104), 290,000 triangles a frame, 76,000 static.

**Good at once:** knee-length or front-split clothes; separate weapons; the 18 grade for near faces (9 looks waxy).
**Done twice, or cured by hand:**
- Faces: Sera drawn 3 times (doll, too old, right); wrong eye colour cost 3 busts. Talks show the bust. (Sunk eyes: no written cure found.)
- White cloth burns flat beside lamps (eased in `charr.js`): avoid large pale areas.
- Capes, veils: the back is INVENTED. Sera's veil came to the waist twice (19 credits). No cape in a sheet.
- Skirts tear between the legs: knee-length or split in front. Ankle robes: code (`cast2_habit.py`).
- Rigid plates bend with the arm: small shoulder plates; big rigid pieces as own models.
- First plague corpse looked like a villager: 18 lost. Dark iron sinks into the night: lit points, rim light.
- Bought motions went unused in piece 2 (hand-written: `clips2.js`). Owned: block, block_hit, parry, push, heavy, atk3 (axe spin), ground_slam, brute_walk, guard_walk, kneel, stagger. MISSING: `Shield_Push_Left` (220), work at an anvil. Never buy 464 (fails).
- Floating/sitting: `seats.js`, `people_ground.mjs`. The glass case came torn: chains, grates by code.

**Three prompts whole.** Body (`agnes_design`; swap CHARACTER and OUTFIT only):
> Character model reference sheet for a 3D game character. CHARACTER: a nun and leader of seven sisters in the late seventeenth century, about forty, straight back, calm exact bearing; a clear intelligent oval face, grey-blue eyes, fine lines at the eyes, a few strands of dark blond hair at the temple under the veil. OUTFIT (colour identity: charcoal blue, white linen, silver): a fine charcoal-blue wool habit OPEN at the front from the waist and ending at MID-CALF, over grey riding trousers and sturdy laced boots so that both lower legs are fully visible and separate; a crisp white linen veil to the shoulder blades with a narrow silver band; a white collar with small embroidered roses; a broad leather travelling belt with keys, a small prayer book and a silver bell; leather wrist guards. POSE AND FRAMING: one single full-body figure seen STRAIGHT FROM THE FRONT, standing upright and symmetrical in a neutral A-POSE for 3D rigging: both arms straight and stretched out to the sides, lowered about 35 degrees below horizontal, far away from the body with clear empty background between the arms and the torso; both hands are closed fists, nothing held; legs straight and clearly apart with a visible gap of background between the legs; feet flat, toes pointing forward; head upright facing the viewer. The whole body inside the frame with a margin. STYLE: the same art finish as the reference character sheet - semi-realistic, high-fidelity CG character illustration with the polish of character art for a big-budget fantasy hunting-action game; realistic proportions; lifelike, attractive, likeable face; crisp believable hand-crafted materials with stitching, embroidery, tooling and wear; rich clear colours. Even flat soft front lighting, NO cast shadows, no floor shadow. Plain flat light grey background. No text, no labels, no border, no frame, no extra views, no props, no cape, no cloak. NOT anime, NOT cel-shaded, not a photograph of a real person. Use the reference image ONLY for the art finish, lighting, camera, pose and body scale - do NOT copy that man's face, hair or clothes.

Object (`w_lantern_staff_design`):
> One single object for a 3D game, lying upright, seen straight from the side, centred, the whole object inside the frame with a margin: a straight walking staff of pale ash wood, as tall as a person's chin, brass bands, at its top a hooked iron arm from which a small six-sided brass lantern with clear glass hangs close to the wood; the lantern is empty and unlit. Semi-realistic, high-fidelity CG object illustration, crisp believable hand-crafted materials with wear, rich clear colours. Even flat soft lighting, NO cast shadow, no floor. Plain flat light grey background. No text, no labels, no people, no hands, no other objects.

Bust (`agnes_bust`; references: the sheet, then KAEL_BUST):
> Bust portrait for a game dialogue box. Two reference images: the FIRST (a full-body character sheet on a grey background) shows the character to draw - keep exactly this person: the nun with the white veil, charcoal-blue habit and silver bell. The SECOND (a bust of a young man on a green background) shows ONLY the finish, framing, crop size, lighting and head angle to match - do not copy that man. Draw the character as a bust: head, shoulders and upper chest, three-quarter view turned slightly toward the viewer's right, eyes looking at the viewer, arms down at the sides. EXPRESSION: neutral and calm, mouth closed. Semi-realistic, high-fidelity CG character illustration, crisp believable materials, NOT anime, NOT cel-shaded. Plain flat solid #00FF00 green background, no text, no border, no frame.

## 2. What exists
**Bodies** `assets/v2/char3d` (triangles/joints): kael 19.7k/34, sera 20.1k/32 (played) · **hadwin1 17.2k/30, smith of 1697, ready, with bust** · hadwin 17.1k/30, smith tonight · villager_m 11.9k/30, villager_f 12.3k/30 (dyeable: fortress servants) · village: edmund 20.0k, alberto 17.8k, rook 17.9k, marta 17.5k, elise 16.0k, lotte 15.6k, camilla 14.2k, all /30 · convent: agnes 12.7k, nun, nun_old 8.4k, nun_young 8.2k, all /34 · bosses: elsebeth 25.2k/30, elsebeth_old 24.2k/30, banshee_queen 26.9k/24.
Enemies: skeleton_soldier 12.0k, skeleton_mage 11.9k, plague_corpse 11.9k, grave_ghost 9.9k, gravekeeper_armor 11.3k (wide hat, 2.35 m), mirror_maid 13.9k, all /24 · ghost_nun 9.8k/30 · bat 4.8k/5.
**Hand things:** w_rusty_sword, w_crystal_staff, w_grave_spade, w_thorn_whip, w_gold_cup, w_hand_lantern, w_lantern_staff.
**Props** `props/` (2048²): stall2 cart goods well trough bench anvil grindstone woodpile wheelbarrow hayrick scarecrow brazier wreck2 bell lanternpost fingerpost stairs deadtree chandelier candelabrum; rest church and graves. Free: about 235x370 px, top right. `props2/` (1024x512): r_well _arbour _saint _gate _bed _pew _lectern; free about 240x120. New models = a third pack (1024x512, 2.8 MB).
**v1 pictures (looked at):**
- `assets/portraits/bran.webp`: short bright red hair, full red beard, green eyes, about thirty; dented grey plate, blue scarf. `assets/cg/keyart_bran.webp`: glowing greatsword, blue cape.
- **`assets/v2/pilot/hero_bran_side.webp`: the 3D edition's own Bran.** Copper undercut, beard, steel scale armour, bone spikes, grey fur collar, cobalt tabard with silver embroidery.
- `assets/puppets/bran/bran_guardian`: golden SUN = the order's emblem.
- `assets/portraits/b_crimson.webp`, `assets/painted/bosses/b_crimson/atlas.webp` (Gareth): crimson plate with glowing cracks, two tall horns, slit helm, spiked shoulders; double axe, molten edge.
- `assets/portraits/npc_greta.webp`: about sixty, blue eyes, thick silver-blond braid, wide torn brown hat, rust scarf, cream blouse, leather bodice.
- `assets/portraits/cmp_mt_morgen.webp` (Bran's horse): WHITE, pale gold mane, brown bridle, golden sun on the chest strap.
- `assets/portraits/cmp_g_knight.webp`: pale blue ghost knight, slit helm, kite shield.
- Forge: `assets/bg/s15_forge.webp`, `assets/tex/tex_forge.webp` (iron plates, molten seams): too hellish, colour only. `assets/painted/enemies/chain_warden`: pale brute, caged helm, tan apron, chains.

## 3. Price list (credits)
| MUST | | |
|---|---|---|
| Bran, playable | sheet 1, model 18, rig + `Shield_Push_Left` 8, busts calm/angry/moved 1.5 | 28.5 |
| tower shield, sword | 0.5 + 9 each | 19 |
| Gareth | sheet 1, model 18, rig + motion 8, one more 8, bust 0.5 | 35.5 |
| Gareth's axe | | 9.5 |
| ember knight | 1 + 9 + 8; w_rusty_sword, glowing edge | 18 |
| chain smith | 1 + 9 + 8; his chain is code | 18 |
| old knight of 1697 | 1 + 9 + 8, bust 0.5 | 18.5 |
| 8 wall/floor pictures | at 0.5 | 4 |
| **SUM** / SHOULD: | | **151** |
| Greta | 1 + 9 + 8 + 0.5 | 18.5 |
| Morgen | sheet 1, model 9, bones by code | 10 |
| Gareth's helm as own model, bare-faced bust | body = the BARE sheet | 10 |
| furnace front · anvil with bellows · Hadwin I's hammer | 9.5 each | 28.5 |
| **SUM / with must**; NICE: | | **67 / 218** |
| two more motions (Bran, Gareth) | | 16 |
| burnt gate · frame of the anchor bell | 9.5 each | 19 |
| a young knight of the order | | 18 |
| **SUM / all** | | **53 / 271** |

271 + 40 kept back = **311 of 360**. Already paid at 12:07 UTC: 9 sheets of Bran and Gareth, 6.75 (my line: 2). Falls first: nice; hammer, anvil, furnace (code can do them); Greta (bust only). Helm as own model: head slot in `CARRIES` = new code, but it stays rigid and can fall at his end.

**Looks at 80 px**
- **Bran** 1.90 m, broad: copper-red hair and beard, bare head; worn steel, LEFT shoulder plate scorched black, COBALT tabard to mid-thigh, open at the sides, pale gold half sun.
- **Shield** 1.35 x 0.7 m, curved, dark oak, steel rim, cobalt field, golden half sun, one deep dent. **Sword** broad, one-handed, 0.95 m, sun pommel.
- **Gareth** 2.45 m: dark CRIMSON plate, two tall black horns, ember cracks; the throat clasp alone white-hot; great axe. The only red, the only horned. His huge shoulder plates will bend with the arm: weight them stiffly.
- **Ember knight** 1.80 m, narrow: soot-BLACK burnt plate, round visorless helm with an orange glow for a face, ash-grey rags.
- **Chain smith** 2.05 m, stooped, huge bare PALE arms, bucket helm, tan split apron, whirling glowing chain.
- **Old knight** 1.76 m: bald, long white beard, faded sky-blue surcoat to the knee, light mail, leans on his sword.
- **Greta**: as her picture, split riding skirt.

**The horse.** The rigger takes two legs only. Cheapest way [proposal]: Morgen drawn standing, side view, legs apart; about 14 bones by a script like `castenemy_bat_rig.mjs`; breath, head toss by code. Near, she only STANDS. Gallop = far silhouette or ghost of light: same model, additive, hooves lost in mist. No riding.

## 4. Without generation
| thing | maker |
|---|---|
| fire, sparks | `game/anchors.js` fire, embers, smoke, glow_red; `env/props2.js` flames, coalHeap; `fx/presets.js` |
| furnace | `hearth` (props10) enlarged, `emis` mouth; fire bowl `ironfire` (props6) |
| glowing iron | `emis` faces (`geo.js`) + glow_red + light |
| great chain | thin: `rope {chain:true}` (props3). Big links NEW: tubes, swinging as a changing part |
| grate | `irondoor`, `barwindow` (props8), railing (`kit.js`). Portcullis NEW, `changing` move 'slide' |
| anchor bell, frame | `anchorbell` (props8:370), states dead/rope/hung |
| burnt timber | material `charred`, `rafters` (props5), `wreck` (props13), `beam` (props3) |
| ranch, smithy | `stall hay cart trough grindstone` (props13), `hayrick`, `anvil` (props6), `smithchest` (props10), fences (`kit.js`) |
| banners | `gen.js`; the sun = one 0.5 picture |
| heat haze | no picture bending; warm glow (HEAT in anchors) |
| ash | NEW: grey `leaves` flakes |

## 5. Sound
**Exists** (`assets/audio/sfx_v2`, `o()` in `feel/table.js`): iron clang x5, knight_guard, counter, step_metal x5, sheath · enhance_hit (hammer) · fire x4, fire_breath, explode x3 · break_wall, wall_bounce, land_heavy, impact_crack x3 each · gallop x4, hoof_land, neigh · step_push x3.
`assets/v2/audio`: ring, plates, gear, debris, wood_crack, gust, bells. `bed/`: hammer (on anvil), chain x2, blaze and fire (loops), deep, winds, crickets.
Rows ready: `guard`, `parry`, `armor`, `step.iron`, `death.armor`. Shield bash = NEW ROW, no file: clang at 0.7 + `sub` + `thud` + land_heavy.
**Music** (`assets/audio/music`; add to MUSIC in `game/storyhost.js` and to the ship list):
| place | track | why |
|---|---|---|
| ranch, night | `sad` (piano, pads, 60 bpm); or `worldmap2` (bells, celesta) | quiet, new to 3D |
| burnt fortress tonight | `s05` (108, plucked strings) | march for the dead |
| fortress 1697 | `prologue` (piano, strings, 66) | before the fall |
| forge 1697 | `smith` (brass, timpani, 100) | written for a smithy, anvil strokes |
| forge tonight | `s15` (anvil strokes, brass, organ, 168) | written for a furnace |
| Gareth | `boss4` 「폭주하는 닻」 (guitars, brass, strings, 186) | boss, boss2 are used; name: "runaway anchor" |

**Missing; by formula** (as `tools/v2/audio/piece2_sounds.py`): bellows (noise 200-900 Hz); furnace (`blaze` at 0.7 + 60 Hz hum); loaded chain (chain at 0.45 + creak); portcullis (gear + chain + low stop); quench hiss (noise 6k to 1k); horse breath; shield set down (land_heavy + plates); throat clasp giving way (crack, then a clear high ring).
