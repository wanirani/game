WEST log. 13:15 UTC start; copy of the first tree in /tmp/claude-0/v4/west/tree0

13:25 step 1 west walkable: src/v2/world/west.js (both nights, 6 states, validateArea 0 errors), rows in world/index.js (kinds ember_knight, chain_smith, gareth; AREAS west_*; AREA_FLAGS; spawn rows hand on brother, goes, when). Static triangles of the whole area 48,400 tonight, 55,500 in 1697; 38 / 42 draws. reach.js: openFog(area, W): every flood walks through a fog bank.
13:25 step 2 Eshville: to_west / Edmund, Agnes and the third hunter gone / smith_son / no smithy_door from p4_open on. 85 states of the old areas are object-equal to the tree of 13:15.

CONTRACT (for IRON-RULES, HOST, STORY):
- SLAB west_past stage.leans[0] = { id 'slab', x 700, z 2050, w 160, d 400, y 120, h 48, axis 'z+', run 330, secs 0.6, when, flag, part 'slab', top 136 }. y = the ground it stands on, h = its height while it waits (solid, the changing row 'slab' brings the box, collideH 110), top = the height of its FLOOR once it lies. The changing row slides [0, -32, 330]: z +330 and 32 down, so its top ends 16 over both lips (a step, no jump).
- When the flag stands at the BUILD of the area (both nights) a floor part { state 'p4_slab_over', lean 'slab', x 700, z 2380, w 160, d 400, y 136 } is in the stage: it is floor. When the flag turns in the running area (1697, p4_slab_over is quiet) nothing is rebuilt: whoever moves the slab (play/movers.js) must then switch the box with part 'slab' to solid false and put { x0 700, x1 860, z0 2380, z1 2780, y0 102, y1 136, solid true, walk true } into W.boxes.
- Fog banks bring a stage blocker with part = their id, as thorns do.
- to_west with p4_open: locked is null (not 'story:westgate'): shutIf alone shuts it.
- Lists stand in area.stage: leans, suns, plates, grates, flames, stillFires (all six always, [] when empty).
- 13:35 FORGE: plan fixed, being written (src/v2/world/forge.js). REQUEST to HOST (game/index.js `_cull`, `_hidden`): AREA_FORMAT 18 brings `stage.hide: [{ x0, x1, z0, z1, chunks: ['furnace', ...] }]`: while the hero (x, z) stands in the first row that holds him, the chunks with these ids are not drawn (c.on = false) and their boxes hide nobody. src/v2/world/live.js exports `hiddenAt(stage, x, z) -> Set | null` for it. Without it R7 cannot be seen: the hub's floor stands between the camera and the arena.
- New pieces in env/iron.js: watchplate, emptyarmour, ironcollar, gatestone, scaleleaves.
- 13:39 FORGE stands bare in both nights (forge_now, forge_past in AREAS; 0 errors in 25 states). MOVED, FOR ALL: the forge's heights are 300 higher than the sheet's: hall and cooling room 0, upper rooms 300, rail 450 (sim.js counts everybody under y -170 as fallen). Forge.js writes the sheet's heights and lifts the area at its end; export LIFT. x and z are the sheet's.
- `area.waits` = where Bran waits by himself from p4_bran_free on ([{ x, z, face, when }], the nearest whose flag stands). `area.twinPart: true` on both nights: 1697 has only R1, R2, R3, R7.
- tools/v2/world2_shot.mjs draws stage.hide as the game will have it.
