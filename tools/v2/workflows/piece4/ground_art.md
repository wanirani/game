# GROUND: art and sound for piece 4 (「브란 편」)
Read 2026-12-24. [proposal] = mine, not in a file. No audio was heard: music is judged from its score.

## 1. How a body comes into the game
| step | tool, numbers |
|---|---|
| 1 sheet | `gpt_image_2_5`, 3:4, 2k, medium, reference KAEL_APOSE (media id: `docs/v2/piece2/gen_requests.json`). Paid 0.75; plan 1. Objects 1:1, 1k, 0.5, no reference |
| 2 model | `tripo_h3_1_image_to_3d`, pbr off, `texture_alignment: original_image`. Standard 9: face_limit 12-14k (objects 2.5-6k). Detailed texture + geometry 18: 20k talking hero, 26k boss |
| 3 turn | `tools/v2/char3d_orient.mjs` ALWAYS: models face +X, the rigger expects +Z (8 credits lost once). No feet: give `+x` by hand |
| 4 look | `cast_shot.mjs`, 6 sides, BEFORE paying the rig |
| 5 rig | `meshy_rigging`, height in m, one library motion inside: 8. 24 bones, two-legged only. All humans share motions |
| 6 pack | `char3d_pack.mjs in out --tex=1024` (2048 hero, 512 plain enemy) |
| 7 hands | `hands_bake.py`: a row in SPEC (`kind:'glove'` for gauntlets) gives fingers, +6 joints. Joint limit 40. Iron fists may stay |
| 8 cloth | `cloth_bake.py` puts bones into cloth/hair that EXISTS in the mesh; `char3d/cloth.js` swings it (tail, veil, sash) |
| 9 use | READY (`char3d/standins.js`); `CARRIES` (`game/cast.js`) for R/L things; `KITS` (`play/heroes.js`) if played |
| 10 check | `castenemy_check.mjs`, `body3d_check.mjs`, a still at the game camera on the Fold: does it read at 80 px? |

Card memory of a picture: 2048 = 22 MB, 1024 = 5.4, 512 = 1.3. Limits: 110 MB an area (convent: 104), 290,000 triangles a frame, 76,000 static.

**Good at once:** people in knee-length or front-split clothes; separate weapons; the 18 grade for near faces (the 9 looks waxy).
**Done twice, or cured by hand:**
- Faces: Sera drawn 3 times (doll, too old, right); wrong eye colour cost 3 busts. Talks show the bust; no film close on a 3D face. (Found no written cure for sunk eyes.)
- White cloth burns flat beside lamps: shader shoulder in `charr.js`, grey tints. Avoid large pale areas.
- Capes, veils: the back is INVENTED from the front. Sera's veil came to the waist twice (19 credits). No cape in a sheet.
- Skirts tear between the legs: knee-length, split in front, or floating with leg bones held. Ankle robes: code (`cast2_habit.py`).
- Rigid plates bend with the arm (gravekeeper): small close shoulder plates; big rigid pieces as own models.
- The first plague corpse looked like a villager: 18 lost. Dark iron sinks into the night: lit points, rim light.
- Bought motions of bride and maid went unused (half turns); hand-written in `clips2.js`. The library holds block, block_hit, parry, push, heavy, atk3 (axe spin), ground_slam, brute_walk, guard_walk, kneel, stagger. MISSING: `Shield_Push_Left` (220), hammering at an anvil. Never buy 464 (failed twice).
- Floating/sitting: `seats.js`, `people_ground.mjs`. The glass case came with holes; build chains and grates by code [proposal].

**Three prompts whole.** Body (`agnes_design`; swap CHARACTER and OUTFIT, keep the rest word for word):
> Character model reference sheet for a 3D game character. CHARACTER: a nun and leader of seven sisters in the late seventeenth century, about forty, straight back, calm exact bearing; a clear intelligent oval face, grey-blue eyes, fine lines at the eyes, a few strands of dark blond hair at the temple under the veil. OUTFIT (colour identity: charcoal blue, white linen, silver): a fine charcoal-blue wool habit OPEN at the front from the waist and ending at MID-CALF, over grey riding trousers and sturdy laced boots so that both lower legs are fully visible and separate; a crisp white linen veil to the shoulder blades with a narrow silver band; a white collar with small embroidered roses; a broad leather travelling belt with keys, a small prayer book and a silver bell; leather wrist guards. POSE AND FRAMING: one single full-body figure seen STRAIGHT FROM THE FRONT, standing upright and symmetrical in a neutral A-POSE for 3D rigging: both arms straight and stretched out to the sides, lowered about 35 degrees below horizontal, far away from the body with clear empty background between the arms and the torso; both hands are closed fists, nothing held; legs straight and clearly apart with a visible gap of background between the legs; feet flat, toes pointing forward; head upright facing the viewer. The whole body inside the frame with a margin. STYLE: the same art finish as the reference character sheet - semi-realistic, high-fidelity CG character illustration with the polish of character art for a big-budget fantasy hunting-action game; realistic proportions; lifelike, attractive, likeable face; crisp believable hand-crafted materials with stitching, embroidery, tooling and wear; rich clear colours. Even flat soft front lighting, NO cast shadows, no floor shadow. Plain flat light grey background. No text, no labels, no border, no frame, no extra views, no props, no cape, no cloak. NOT anime, NOT cel-shaded, not a photograph of a real person. Use the reference image ONLY for the art finish, lighting, camera, pose and body scale - do NOT copy that man's face, hair or clothes.

Object (`w_lantern_staff_design`):
> One single object for a 3D game, lying upright, seen straight from the side, centred, the whole object inside the frame with a margin: a straight walking staff of pale ash wood, as tall as a person's chin, brass bands, at its top a hooked iron arm from which a small six-sided brass lantern with clear glass hangs close to the wood; the lantern is empty and unlit. Semi-realistic, high-fidelity CG object illustration, crisp believable hand-crafted materials with wear, rich clear colours. Even flat soft lighting, NO cast shadow, no floor. Plain flat light grey background. No text, no labels, no people, no hands, no other objects.

Bust (`agnes_bust`; references: the sheet, then KAEL_BUST):
> Bust portrait for a game dialogue box. Two reference images: the FIRST (a full-body character sheet on a grey background) shows the character to draw - keep exactly this person: the nun with the white veil, charcoal-blue habit and silver bell. The SECOND (a bust of a young man on a green background) shows ONLY the finish, framing, crop size, lighting and head angle to match - do not copy that man. Draw the character as a bust: head, shoulders and upper chest, three-quarter view turned slightly toward the viewer's right, eyes looking at the viewer, arms down at the sides. EXPRESSION: neutral and calm, mouth closed. Semi-realistic, high-fidelity CG character illustration, crisp believable materials, NOT anime, NOT cel-shaded. Plain flat solid #00FF00 green background, no text, no border, no frame.

## 2. What exists
**Bodies** `assets/v2/char3d` (triangles/joints): kael 19.7k/34, sera 20.1k/32 (played) · **hadwin1 17.2k/30, smith of 1697, ready, with bust** · hadwin 17.1k/30, smith tonight · edmund 20.0k/30 · alberto 17.8k/30 · rook 17.9k/30 · marta 17.5k/30 · elise 16.0k/30 · lotte 15.6k/30 · agnes 12.7k/34 · nun, nun_old 8.4k/34 · nun_young 8.2k/34 · camilla 14.2k/30 · villager_m 11.9k/30, villager_f 12.3k/30 (dyeable: fortress servants). Bosses: elsebeth 25.2k/30, elsebeth_old 24.2k/30, banshee_queen 26.9k/24.
Enemies: skeleton_soldier 12.0k, skeleton_mage 11.9k, plague_corpse 11.9k, grave_ghost 9.9k, gravekeeper_armor 11.3k (iron, wide hat, 2.35 m), mirror_maid 13.9k, all /24 · ghost_nun 9.8k/30 · bat 4.8k/5.
**Hand things:** w_rusty_sword, w_crystal_staff, w_grave_spade, w_thorn_whip, w_gold_cup, w_hand_lantern, w_lantern_staff.
**Props** `props/` (2048²): stall2 cart goods well trough bench anvil grindstone woodpile wheelbarrow hayrick scarecrow brazier wreck2 bell lanternpost fingerpost stairs shrine fountain deadtree chandelier candelabrum altar gargoyle, 17 of graveyard and crypt. Free: about 235x370 px, top right. `props2/` (1024x512): r_well _arbour _saint _gate _bed _pew _lectern; free about 240x120. New models = a third pack, 1024x512, 2.8 MB.
**v1 pictures (looked at):**
- `assets/portraits/bran.webp`: short bright red hair, full red beard, green eyes, about thirty; dented grey plate, blue scarf, gold hilt at his back.
- `assets/cg/keyart_bran.webp`, `cutin_bran.webp`: glowing two-handed greatsword, blue cape (red in the cut-in); the cut-in has an undercut and a realistic face.
- **`assets/v2/pilot/hero_bran_side.webp`: the 3D edition's own Bran.** Copper undercut, short beard, steel scale armour with bone spikes, grey fur collar, cobalt tabard with silver embroidery, sword on the back.
- `assets/puppets/bran/bran_guardian`: white-gold armour with a golden SUN: the order's emblem.
- `assets/portraits/b_crimson.webp`, `assets/painted/bosses/b_crimson/atlas.webp` (Gareth): crimson plate with glowing cracks, two tall horns, slit helm, spiked shoulders; great double axe, one edge molten; a heart inside the chest.
- `assets/portraits/npc_greta.webp`: about sixty, blue eyes, one thick silver-blond braid, wide torn brown hat, rust scarf, cream blouse, laced leather bodice; black horse behind her.
- `assets/portraits/cmp_mt_morgen.webp` (Bran's horse): WHITE, pale gold mane, brown bridle, golden sunburst on the chest strap.
- `assets/portraits/cmp_g_knight.webp` (Gawain, Gareth's lieutenant): pale blue ghost, slit helm, kite shield: a look for spirits of the order.
- Forge: `assets/bg/s15_forge.webp`, `assets/tex/tex_forge.webp` (iron plates, molten seams), `assets/cg/cg_forge_idol.webp`: colour only, too hellish for a smithy. `assets/painted/enemies/chain_warden`: pale brute, caged helm, long tan apron, chains.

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
| **sum** | | **151** |
| SHOULD | | |
| Greta | 1 + 9 + 8 + 0.5 | 18.5 |
| Morgen | sheet 1, model 9, bones by code | 10 |
| Gareth's helm as own model + bare-faced bust | then his sheet is drawn BAREHEADED | 10 |
| furnace front · anvil with bellows · Hadwin I's hammer | 9.5 each | 28.5 |
| **sum / with must** | | **67 / 218** |
| NICE | | |
| two more motions (Bran, Gareth) | | 16 |
| burnt gate · frame of the anchor bell | 9.5 each | 19 |
| a young brother knight of the order | | 18 |
| **sum / all** | | **53 / 271** |

271 + 40 kept back = **311 of 360**. Falls first: nice; then hammer, anvil, furnace (code can do them); then Greta (sheet and bust, 1.5). Decide the helm BEFORE Gareth's sheet: a head slot in `CARRIES` is new code, but the helm stays rigid and can fall at his end.

**Looks at 80 px**
- **Bran** 1.88 m, broad: copper undercut and short beard, bare head; dull steel, COBALT tabard split front and back to mid-thigh, grey fur collar. A blue block behind a man-high shield.
- **Shield**: 1.35 m x 0.7, curved, dark oak and steel rim, cobalt field, golden half sun, one deep dent. **Sword**: broad, straight, one-handed, 0.95 m, sun pommel.
- **Gareth** 2.35 m: saturated CRIMSON plate, two tall black horns, white-hot line only at the throat clasp; great axe. The only red and only horned one.
- **Ember knight** 1.80 m, narrow: soot-BLACK burnt plate, round visorless helm with an orange glow for a face, ash-grey rags. No red, no horns.
- **Chain smith** 2.05 m, stooped, huge bare PALE arms, bucket helm without horns, tan split apron; a glowing chain whirls.
- **Old knight** 1.76 m: long white beard, bald, faded sky-blue surcoat to the knee, light mail, leans on a sheathed sword.
- **Greta** 1.70 m: wide hat, braid, rust scarf, split brown riding skirt.
- No gravekeeper_armor in Gareth's fight.

**The horse.** The rigger takes two legs only. Cheapest right way [proposal]: Morgen modelled standing square, side view, legs apart; about 14 bones set by a script like `castenemy_bat_rig.mjs`; breath, head toss, pawing by code. Near, she only STANDS. Gallop = far silhouette or ghost of light: same model, additive, cold rim, hooves lost in mist, which hides leg faults. No riding. 10 credits; without a model even a head over a stable door is missing.

## 4. Without generation (`src/v2/`)
| thing | maker |
|---|---|
| fire, embers, smoke | `game/anchors.js` kinds fire, embers, smoke, glow_red; `env/props2.js` flames, coalHeap |
| fire bowl, hearth | `ironfire` (props6), `hearth` (props10); furnace = hearth's plan, larger, `emis` mouth |
| glowing iron | `emis` faces of `geo.js` + glow_red + light; a changing part for hot/cold |
| great chain | thin one: `rope {chain:true}` (props3:199). Big links NEW: two tubes a link, swing as changing part |
| grate, bars | `irondoor`, `barwindow` (props8), iron railing (`kit.js`). Portcullis NEW, `changing` move 'slide' |
| anchor bell and frame | `anchorbell` (props8:370), states dead/rope/hung; iron/brick frame for the forge |
| burnt timber | material `charred`, `rafters`, `soot` (props5), `wreck` (props13), `beam` (props3) |
| ranch | `stall hay cart trough goods` (props13), `hayrick` (props6), `rick` (props7), fences (`kit.js`), `sod` |
| 1697 smithy | `anvil`, `grindstone`, `smithchest` (props10) |
| banners | `gen.js` banner; order's sun = one 0.5 picture |
| heat haze | no bending of the picture found; warm glow (HEAT in anchors) and `gorgemist` do |
| ash | NEW small preset: grey `leaves` flakes |
| shield blow, slam, fire | `fx/presets.js` hit.guard, hit.blunt, fire.pillar; `worldrings.js` |

## 5. Sound
**Exists** (`assets/audio/sfx_v2`, `o()` in `feel/table.js`): iron clang x5, knight_guard, counter, step_metal x5, sheath · smith enhance_hit · fire x4, fire_breath, explode x3 · stone break_wall, wall_bounce, land_heavy, impact_crack x3 each · horse gallop x4, hoof_land, neigh, mount_up · step_push x3.
`assets/v2/audio`: ring, plates, hoop_ring, gear, debris, wood_crack, gust, bells. `bed/`: hammer (on anvil), chain x2, blaze and fire (loops), deep, wind_roofs, wind_slats, crickets, door.
Rows ready: `guard`, `parry`, material `armor`, `step.iron`, `death.armor`. Shield bash = NEW ROW, no file: clang at 0.7 + `sub` + `thud` + land_heavy.
**Music** (`assets/audio/music`; add to MUSIC in `game/storyhost.js` and to the ship list):
| place | track | why |
|---|---|---|
| ranch, night | `sad` (piano, pads, 60 bpm); or `worldmap2` (bells, celesta, no drums) | quiet, new to 3D |
| burnt fortress tonight | `s05` (procession, 108, plucked strings) | march for the dead; `s04`, his v1 stage, is a minuet: too courtly |
| fortress 1697 | `prologue` (piano, strings, 66) | before the fall |
| forge 1697 | `smith` (brass, timpani, 100) | written for a smithy, anvil strokes |
| forge tonight, fire corridor | `s15` (anvil strokes, brass, organ, 168) | written for a furnace |
| Gareth | `boss4` 「폭주하는 닻」 (guitars, brass, strings, 186) | boss, boss2 are used; the name ("runaway anchor") fits |

**Missing; by formula** (`tools/v2/audio/`, pattern `piece2_sounds.py`): bellows (noise 200-900 Hz, in 0.9 s, out 0.6 s); furnace loop (`blaze` at 0.7 + 60 Hz hum); loaded chain (chain at 0.45 + creak); portcullis (gear + chain + low stop); quench hiss (noise 6k to 1k); horse breath; shield set on stone (land_heavy + plates); throat clasp giving way (crack, then a clear high ring, heard over the fight).
