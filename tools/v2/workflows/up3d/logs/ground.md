# GROUND — progress log (round 2). One line per finished step, UTC.

TO THE LANE LIGHT (files of yours that my work touches; nothing here blocks you):
- Floor edges work in ossuary.js / belltower.js by default (every strip of every floor with stage.wear). Per strip you may write `edge: 'broken' | 'kerb' | 'none'`; `rag` is how far the line wanders. After any change of an area run `node tools/v2/world_folds.mjs` (writes world/folds.js) - else pre_chain fails.
- Edge stones, kerbs and earth tongues stand at most 1.35 over the floor. Anything you lay on the ground (cast shadows, window light) must be 0.6 or more up AND pulled 4 or more towards the camera (the bias of b.quad), or a slab will cover it.
- A decal `puddle` now has real water under it (static geometry, built by itself for every area). The sticker is only the glint.
- WANTED in glr.js (yours), three small lines, see "WIND" below; and in index.js `_decals` one line, see "GLINT" below.
- 00:11 UTC step 1+2 in: ground.js (contour + whole stones + kerbs + grit), puddles are wet stones + a sheet of sky. Static triangles now: see world_check line below.
- 00:13 UTC step 3 in: lathes take the sides their size needs (geo.js, only stages with wear), jars/pots/urns/barrels 20 sides with foot, lip, standing hoops; shards on 16. Static triangles: eshville_now 41,890 -> 54,743, past 42,780 -> 53,381, graveyard_now 28,379 -> 34,886, past 27,724 -> 33,666, belltower 13,145 -> 15,458, ossuary_now 36,291 -> 44,902, past 28,851 -> 35,725.
