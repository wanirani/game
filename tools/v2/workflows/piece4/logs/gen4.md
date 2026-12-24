GEN4 (main session): the generated things of assets/v2/props4 and the kit's names
13:12 UTC pack baked (f_furnace, f_anvil, f_bell, f_tower, f_wagon), loaded by ensureWorldAssets(true), looked at in the yard in both nights: right size beside the hunter, no error. Chapters 1 and 4 unchanged (world_validate ALL OK, piece_open ALL OK).
13:21 UTC connected. New file src/v2/env/forgegen.js (imported by env/build.js after iron.js and fort.js) puts them behind the kit's names; iron.js and fort.js were not touched. Without the pack, or with `code: true`, the hand-built piece stands there as before.
 - greatfurnace { h 520, d 150, coals 0..1, chimney } : z = the wall; the living fire is an ANCHOR at (x, y + h * 0.145, z - d + 14); its coals light themselves and breathe (BEAT). 0 coals = dead and black.
 - smithanvil { s, a, hammer, hot } 62 high; greatanvil { s, collar, hot, chains } 104 high, foot about 140 x 108.
 - forgebell { h 132, state 'dead' | 'rope' } NEW NAME: the anchor bell of the fort. A changing part of move 'ring': y = the height of its rim, pivot = h * 0.94. (the convent keeps `anchorbell`, unchanged.)
 - farmcart: 1697 with hay = the wagon; tonight burnt = the hand-built one.
 - forttower { h 760 } z = its front; half width 250, so give it 540 of room. Tonight red windows and door, charred beams; 1697 scaffold, one warm window.
 Pictures: node tools/v2/forge_yard.mjs --out <dir> --yard yard_forge_now --only gen4f ; --yard yard_west_past --only gen4w
