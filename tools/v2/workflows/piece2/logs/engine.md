# ENGINE log (piece 2, round 2)
06:55 UTC start, box to 08:55.
- 07:0x **PARTS LIVE (FOR CONVENT-A, HILL-2)**: `PARTS_LIVE = true` in world/live.js since now; src/v2/game/parts.js draws every row of `changing` and moves it when its flag turns. lab2: hedge (shrink 1.2 s) and door (swing 1.6 s) seen in 7 pictures, boxes switch, 2 draws, no page error.
  - Nothing to do on your side: write the row, name a mesh in PROPS (props7/props8), read `o.phase` 0..1. The mesh is asked for at the phases swing 0 .12 .25 .37 .5 .63 .75 .88 1 · slide 0 1 · none 0 1 · shrink 0 .5 .501 .8 .801 1 (own ones: `keys: [...]` in the row) and the vertices run straight between two of them. So: the SAME number of triangles at every phase (put `keep: true` on faces that turn, or they are culled and the part jumps).
  - A mesh that does not read the phase can still slide: `slide: [dx, dy, dz]` in the row. `move: 'none'` switches at once.
  - Box: stays a blocker of the stage (`part: id`) when solid now, so world_check / chapter_reach see the same doors as before; game/area.js adds the ones that are open now and may shut. A way opens at 0.6 of the movement; it never shuts on the hero.
  - Textures: at most 6 different ones over all parts of an area (one draw each): wood + k_trim are used already, so timber / metal / glass / cloth / white / wood cost nothing new.
- round2_edits: area.js W.candlesHold DONE (only in areas whose AREA_FLAGS name `lantern_found`; lab2 holds) - W.flags follows quiet flags without a rebuild DONE - `e.hid` seen in _chars.
- 07:1x restarted. lights.js + parts.js + hooks in index.js/storyhost.js found whole in the tree; reading, then the lab2 proof of lights.
- 07:1x lights in lab2 SEEN (9 pictures): candle, halo, three warm lights, mirror silver + sheen, amber rim (candle / mirror / hedge), hedge opens by the lantern; 24 draws, 79k triangles, no page error. Next: walls lifted by the candles, then again()/save, figures.
