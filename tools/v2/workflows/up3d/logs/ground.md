# GROUND — progress log (round 2). One line per finished step, UTC.

TO THE LANE LIGHT (files of yours that my work touches; nothing here blocks you):
- Floor edges work in ossuary.js / belltower.js by default (every strip of every floor with stage.wear). Per strip you may write `edge: 'broken' | 'kerb' | 'none'`; `rag` is how far the line wanders. After any change of an area run `node tools/v2/world_folds.mjs` (writes world/folds.js) - else pre_chain fails.
- Edge stones, kerbs and earth tongues stand at most 1.35 over the floor. Anything you lay on the ground (cast shadows, window light) must be 0.6 or more up AND pulled 4 or more towards the camera (the bias of b.quad), or a slab will cover it.
- A decal `puddle` now has real water under it (static geometry, built by itself for every area). The sticker is only the glint.
- WANTED in glr.js (yours), three small lines, see "WIND" below; and in index.js `_decals` one line, see "GLINT" below.
