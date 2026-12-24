# 조각 4(브란 편) — 만들어 둔 것 (main session, 2026-12-24 13:20 UTC)

What exists, where it lies, how to use it. Money: 227.25 of 360 credits spent (`tools/higgsfield/manifest_piece4.json`, `python3 tools/v2/workflows/piece4/ledger.py sum`). Only the main session generates.

## Bodies
| id | state |
|---|---|
| `bran` 1.88 m, `gareth` 2.40 (+ `p_gareth_helm`, `p_gareth_clasp`), `osvin` 1.76, `ember_knight` 1.80 | in the game since round 0 (contract: `tools/v2/workflows/piece4/logs/bodies.md`) |
| `chain_smith` 2.05 m, `greta` 1.72 m | rigged models in `tools/v2/gen4/bodies/`; **LANE BODIES2 brings them into the game 13:15 – 15:25 UTC** (`tools/v2/workflows/piece4/r0b_bodies2.txt`, contract in `logs/bodies2.md`) together with the six brothers' holds, the captain's charge, the pot in the hands and the three posed clips |

## In the hands (`assets/v2/char3d/`, cm, +Y = the head, the origin lies in the fist)
`w_dawn_shield` `w_forge_hammer` `w_great_axe` · the six brothers: `w_watch_halberd` `w_scale_blade` `w_scale_shield` `w_coal_shovel` `w_long_spear` `w_flanged_mace` · `w_chain_hook` (0.36 m, +Y = the ring for the chain) · `w_hay_fork` 1.72 m · the fire-pot `p_ember_pot` + `p_ember_lid` (one frame, origin = middle of the wooden grip, +Z = front, 24 cm high; the lid opens about −x through (0, −8.7, −6.9): 0 shut, 70 good, 100 wide; coals inside).

## Scenery
- **`assets/v2/props4/`** = the third prop pack (props.bin 510 KB + props_atlas.webp 2048 × 1024, one texture for all). **It is loaded by the game**: an area asks for it by its row in `src/v2/world/index.js`: `west_now: make((f) => west('now', f), true)` (the `true`; chapters 1 and 4 never load it); Node tools load it through `tools/v2/world_node.mjs`; the yard shows it (`forge_yard.mjs --only gen4f` and `gen4w`). Every thing is one deco like any baked prop: `{ t: 'deco', mesh: 'f_anvil', x, y, z, h, rot, tint }`, front to the camera at rot 0, and it costs triangles, no draw of its own beyond the atlas:
  | mesh | height | half foot x, z | triangles | what it is |
  |---|---|---|---|---|
  | `f_furnace` | 460 | 142, 140 | 7,600 | the great furnace: sooty stone, three iron hoops, a half sun over the mouth, dark red coals, two copper pipes. Its mouth needs a light and living flames in front (fire anchors), it does not glow by itself |
  | `f_anvil` | 66 | 44, 34 | 2,200 | an anvil with the half sun, on an oak block with hoops and a stone ring; the horn points to −x. The captain's great anvil is the same thing at h 100 to 110 |
  | `f_bell` | 132 with its iron yoke | 50, 40 | 2,400 | the anchor bell: green bronze, the half sun. It hangs in the frame, or lies and stands anywhere |
  | `f_tower` | 800 | 250, 200 | 5,200 | the broken keep: round, two rings, buttresses, a door with the half sun, three arrow slits, the top broken off in steps. Neutral stone: tint [0.5, 0.46, 0.46] for the burnt fort tonight; that night [0.96, 0.94, 0.9] and the kit's scaffold round its top |
  | `f_wagon` | 165 | 120, 56 (the shaft reaches 170 to −x) | 4,200 | the loaded hay wagon with four spoked wheels and a rope over the hay |
  **Write the kit's names, not the f_ names**: `greatfurnace`, `smithanvil`, `greatanvil`, `forgebell` (new: the anchor bell), `farmcart` (1697), `forttower` stand with these things since 13:21 UTC and add what a model cannot give: breathing coals, a glowing bar or collar on the anvil, lit windows, scaffold, chains (`src/v2/env/forgegen.js`; options and the place of the fire anchor in `tools/v2/workflows/piece4/logs/gen4.md`).
- **What the first pack already has and a farm or a forge needs** (finer than anything of tiles): `hayrick` `cart` `wheelbarrow` `trough` `woodpile` `grindstone` `scarecrow` `fingerpost` `bench` `shrine` `well` `barrel` `crate`. Take them before you build one.
- **What is weak in IRON's kit near the camera** (looked at large, 12:58): hay as yellow blobs and thatch far too yellow (take `hayrick`, tint the thatch down to old straw); chain links are flat bands (round links near the camera, flat ones only far away); still flames of polygons (see Flames). Good as they are: fire corridor, side gate, cooling room, scale room, roster stone with its readable plates.
- **Skies** `assets/v2/env/sky_west_now.webp`, `sky_west_past.webp` (2048 × 820, the whole picture is meant to be seen: snow mountains, two wooded ridges, haze below; no moon in them: the moon is the area's own). Now `W.sky.img` loads only `bg/…` of the 2D game: the field needs a second way to name a file of `assets/v2/env/` (crop 1, own `tint` none).
- **`assets/v2/env/k_coals.webp`** 512, tileable: living coals from above (furnace beds, the glowing grilles, the hearth of 1697).
- IRON's textures: `k_iron k_ironfloor k_soot k_fort k_forgeart`.
- **Flames** are never polygons: the red paper-like tongues in IRON's first pictures are place holders. The game has a painted flame sheet with living motion (`src/v2/fx/flamebook.js`, fires of an area in `src/v2/game/anchors.js`); standing red fire („still like glass") is the same sheet with its clock stopped and a red tone.

## Scenery 2 (24 Dec, 14:47 to 15:00 UTC): six more things in the same third pack
The pack `assets/v2/props4/` now holds eleven things (props.bin 956 KB, props_atlas.webp 401 KB, 2048 x 2048; about 11 MB more on the graphics card in every area of the chapter). Sources and rows: `tools/v2/world_src/props4/` + `meta.json`; baked with `node tools/v2/world_props_bake.mjs --glb tools/v2/world_src/props4 --out <trial folder> --atlas 2048 --maxh 2048 --nosculpt 1 --tmp <scratch>`. The kit names stand in `src/v2/env/forgegen2.js`; `code: true` = the hand-built one.
  | kit name (mesh) | size at the usual height | solid | triangles | what it is |
  |---|---|---|---|---|
  | `fortwall`, tonight (`f_wall`) | best at w : h = 1.5; z = its face, flat to 2 units; rubble at its foot reaches 44 before the face, 26 high; a charred beam sticks out about 100 at height 130 | w x 38 before the face, 24 high | 2,190 | a torn curtain wall with an arrow slit, moss, a glowing beam. `ember: false` = no glow. That night and with `mode: 'building'` the hand-built wall of new stone stays |
  | `fortrubble` (`f_rubble`) | h 84 = 219 wide, 126 deep | about two thirds of that | 1,710 | fallen squared stones, charred beams, a dented half-sun shield, a helmet |
  | `smithbench` (`f_bench`) | h 132 = 205 wide, 130 deep | 190 x 96 | 2,360 | the smith's bench: vise, tongs, helmet, apron |
  | `armsrack` (`f_arms`) | h 150 = 126 wide, 53 deep | 126 x 44 | 2,060 | halberds, great swords, war hammer, two shields |
  | `copperboiler` (`f_boiler`) | r 46 = 270 high | r 46 | 1,750 | the copper boiler with its pipe; bright that night, dull tonight |
  | `coalcart`, standing (`f_tub`) | l 84 | 84 x 48 | 1,830 | the coal tub on its four wheels; tipped or empty = FORGE-A's hand-built one |
- **Copper and brass** (`metal: 1` in a row of meta.json, `tools/v2/world_glb_prep.py`): a bright band, a second reflection, dark flanks and hammered dents are painted into the copper texels only; without it a round copper thing looks like orange plastic.
- **In the game**: the fort's yard tonight (`src/v2/world/west.js`: three walls that touch the keep, a second ring behind the haze in a chunk `ring` that road and ranch do not draw). Pictures of the bay: `node tools/v2/forge_yard.mjs --out <dir> --yard yard_forge_now,yard_forge_past --only gen4b`.
- **Price of the models**: all seven first tries failed at the service (the refunds of six were seen); it works WITHOUT `texture_alignment` and with `face_limit` 10000.

## Pictures
- Busts in `assets/v2/portraits/`: `bran` `bran__grim` `bran__moved` `gareth` (helm) `gareth__bare` `osvin` `osvin__moved` `greta` `hadwin1__laugh`. Moods to enter: `hadwin1.moods.laugh`, `osvin.moods.moved`.
- Chapter painting (title, 장면 고르기) and the still of `ember_shown`: made, in `tools/v2/gen4/paint/title_ch5.webp` and `still_pot.webp` (2048 wide, sources); the lane that needs them cuts them to size.

## Cannot be bought
The motion service has a library of 678 named motions and none on order. There is no laugh, no holding of a weight, no tug of war in it: `hold_gate`, `laugh`, `hauled_line` are posed by hand (BODIES2, step 6).

## Still open, only if the sheet or a verdict asks for it
`p_balance` (9.5; the kit's own balance stands already), a horse (about 10), `ranch_far` (0.75), second tries. Every new wish goes to the main session through a report.
- `f_armour` (15:25 UTC): the empty armour of a relieved brother on its oak post, 186 cm, 2,600 triangles, cell 353 x 398 of `assets/v2/props4`; behind the names `armourstand` (all kinds but 'bare') and `emptyarmour` (env/forgegen2.js). Picture 0.5, model 9.
