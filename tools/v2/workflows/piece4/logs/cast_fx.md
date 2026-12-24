# CAST-FX log
- 15:12 UTC start. Read common, round2, round3 (p4 contract), brief, verify1 logs, REPORTs.
- 15:17 written: src/v2/game/forgefx.js (new, mine; NightFx.forge owns it): iron struck, hook+chain+lane, captain's rings/fires/rim/collar, breathing fire, relief, wall of shields. NOT seen yet. Next: Magic.p4, preset bran.bell, strip tool.
- 15:20 first strips (tools/v2/fx_forge_look.mjs, new): hook, lane, chain, dull and glow blows draw without errors. TO FIX: black iron still gets the golden star and golden rim of a common blow; hot knight is pale pink; smith still salmon.
- 15:24 dull blow is grey now (presets.js dull(), fx.iron), smith's skin darkened (body4_soot.py stage 2), hot knight tinted orange
- 15:26 seen large: relief (too faint, fixed), fire (too much: rates cut, low sheets before the hero), captain's charge lane GOOD. Next: clasp, anvil, oath, bronze pictures
- 15:27 bronze ring GOOD, clasp flare GOOD (made smaller), anvil rings GOOD. running second strips
- 15:31 fire GOOD, relief GOOD, oath: wall was seen from its edge when he looks along the picture: shields now turn to the eye
- 15:35 captain: charge lane, line of fire, anvil rings, rim, sparks of the scrape GOOD. HE is one red shape in every wind-up (the warning rim lies on every small plate). REQUEST to ENGINE, src/v2/game/index.js line 96, warnRim: `if (e.kind === 'ghost_nun') RIM_W[3] *= 0.32;` -> `if (e.kind === 'ghost_nun') RIM_W[3] *= 0.32; else if (e.kind === 'gareth') RIM_W[3] *= 0.4;`
- 15:35 in forgefx: the fire-pot's light (Actor3D.pot), p4 'forge_out', 'hold', 'letGo', 'wall', 'thaw', 'handover', 'relief', 'clasp'.
