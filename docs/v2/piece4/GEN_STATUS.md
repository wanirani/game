# 조각 4(브란 편) — 만들어 둔 것 (main session, 2026-12-24 13:06 UTC)

What exists, where it lies, how to use it. Money: 189.25 of 360 credits spent (`tools/higgsfield/manifest_piece4.json`, `python3 tools/v2/workflows/piece4/ledger.py sum`). Only the main session generates.

## Bodies
| id | state |
|---|---|
| `bran` 1.88 m, `gareth` 2.40 (+ `p_gareth_helm`, `p_gareth_clasp`), `osvin` 1.76, `ember_knight` 1.80 | in the game since round 0 (contract: `tools/v2/workflows/piece4/logs/bodies.md`) |
| `chain_smith` 2.05 m, `greta` 1.72 m | rigged models in `tools/v2/gen4/bodies/`; **LANE BODIES2 brings them into the game 13:15 – 15:25 UTC** (`tools/v2/workflows/piece4/r0b_bodies2.txt`, contract in `logs/bodies2.md`) together with the six brothers' holds, the captain's charge, the pot in the hands and the three posed clips |

## In the hands (`assets/v2/char3d/`, cm, +Y = the head, the origin lies in the fist)
`w_dawn_shield` `w_forge_hammer` `w_great_axe` · the six brothers: `w_watch_halberd` `w_scale_blade` `w_scale_shield` `w_coal_shovel` `w_long_spear` `w_flanged_mace` · `w_chain_hook` (0.36 m, +Y = the ring for the chain) · `w_hay_fork` 1.72 m · the fire-pot `p_ember_pot` + `p_ember_lid` (one frame, origin = middle of the wooden grip, +Z = front, 24 cm high; the lid opens about −x through (0, −8.7, −6.9): 0 shut, 70 good, 100 wide; coals inside).

## Scenery
- **`assets/v2/props4/`** = the third prop pack (props.bin + props_atlas.webp 1024×1024, 762 rows used). One thing so far: **`f_furnace`**, the great furnace: 460 units high, 7,600 triangles, foot 142 × 140, front to the camera (rotY 0), a sun-shaped mouth with dark red coals, two copper pipes, iron hoops. It is far finer than a furnace of tiles: use it as the body of `greatfurnace` (IRON's gantry, bellows, bell and floor grille stay round it) and, smaller, where a furnace is seen near. Its mouth needs light and living flames before it. Source `tools/v2/world_src/props4/`, bake line in its `meta.json`. **Not yet loaded by the game:** `src/v2/env/baked.js` knows two packs (`ensureProps2`, `PROP_ATLAS2`); a third one goes the same way (`props4`, only with an area of this chapter that uses one of its things, hand-built shape as fallback).
- **Skies** `assets/v2/env/sky_west_now.webp`, `sky_west_past.webp` (2048 × 820, the whole picture is meant to be seen: snow mountains, two wooded ridges, haze below; no moon in them: the moon is the area's own). Now `W.sky.img` loads only `bg/…` of the 2D game: the field needs a second way to name a file of `assets/v2/env/` (crop 1, own `tint` none).
- **`assets/v2/env/k_coals.webp`** 512, tileable: living coals from above (furnace beds, the glowing grilles, the hearth of 1697).
- IRON's textures: `k_iron k_ironfloor k_soot k_fort k_forgeart`.
- **Flames** are never polygons: the red paper-like tongues in IRON's first pictures are place holders. The game has a painted flame sheet with living motion (`src/v2/fx/flamebook.js`, fires of an area in `src/v2/game/anchors.js`); standing red fire („still like glass") is the same sheet with its clock stopped and a red tone.

## Pictures
- Busts in `assets/v2/portraits/`: `bran` `bran__grim` `bran__moved` `gareth` (helm) `gareth__bare` `osvin` `osvin__moved` `greta` `hadwin1__laugh`. Moods to enter: `hadwin1.moods.laugh`, `osvin.moods.moved`.
- Chapter painting (title, 장면 고르기) and the still of `ember_shown`: made, in `tools/v2/gen4/paint/title_ch5.webp` and `still_pot.webp` (2048 wide, sources); the lane that needs them cuts them to size.

## Cannot be bought
The motion service has a library of 678 named motions and none on order. There is no laugh, no holding of a weight, no tug of war in it: `hold_gate`, `laugh`, `hauled_line` are posed by hand (BODIES2, step 6).

## Still open, only if the sheet or a verdict asks for it
`p_balance` (9.5; the kit's own balance stands already), a horse (about 10), an anvil (9.5), `ranch_far` (0.75), second tries. Every new wish goes to the main session through a report.
