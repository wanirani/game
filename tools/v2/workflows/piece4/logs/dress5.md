LANE DRESS, round 5. Start 23:15:53 UTC, end by 00:45. Scratch: /tmp/claude-0/v4/dress (shot.mjs = pictures of the game at fold size, spots.json, src_before = the tree at 23:18).
23:23 step 1: 13 pictures (a0/) taken and ranked BEFORE any list was read. "Would a stranger believe this place?", worst first:
 1 corridor (fire cut off straight on the floor, dead straight neon lines, black step edges) · 2 rail (behind it a black field of mossy floor slabs standing upright; pale smudges on the iron) · 3 guard room (a pale pink smudge lies OVER the burnt boards; the same smudge on the hub and the rail) · 4 cooling room (three stone basins hang without a hand's breadth of support; the slab field again over the wall) · 5 side gate (the patch of moonlight ends in ruler lines) · 6 forge 1697 (a bench with a flat blue block in the near corner; one brick over half the picture) · 7 yard (the far side of the ditch is a flat brown stripe) · 8 ranch tonight (candles in the open, cart ok) · 9 scale room · 10 road · 11 hub · 12 ranch 1697 · 13 hall of the anchor (the best).
23:25 compared with verify3_worst / 3b: their list is people, films and words; what both name: the black boxes at the rail (forge_b) = my 2. MY EIGHT: 1 corridor fire, 2 rock behind the rooms, 3 ash decal, 4 moon patch of the gate, 5 bench in the 1697 forge, 6 brick floor of 1697, 7 ditch wall, 8 open. Item b (burning chain): looked at chain_takes now: whole round links with light and shade: mended already on 24 Dec 20:40, struck.
23:25 edited: fx/engine.js (floor 3 of a flame sprite = soft foot), game/forgefx.js (_seam instead of ruler lines; TONGUE, TONGUE_S, JET floor 3), env/forgeroom.js rockface + env/forgelow.js rockground (sootstone, not mossy slabs), env/decals.js ash, world/forge_dress.js (lightpatch out, three soft lights), mugbench's coat.
23:26 looked: guard room (no smudge over the boards), gate (moonlight without ruler edges, same draws 48, tris 84640 -> 84520). HAND's lines in fx/presets.js hitBlunt done.
23:31 forge.js: two walls got their missing south end (834,500 and 1170,540: a roof of stone stood in the air), tunnelrib at the rail's east end from both sides, west.js + fort.js: far lip of the ditch torn (brokenedge), the square stones in its wall out; marks on the bricks of the 1697 forge; _seam thinner between embers. Numbers: 03_yard env 57536 -> 58226, rail 40045 -> 40301, way 39507 -> 39775, forge 1697 27281 -> 27342; draws equal or one less.
23:36 looked at everything again (a2, p2, fc): arch, wall ends, ditch lip, warn lanes good; phone2 4 pictures no page errors. world_validate ALL OK. world_folds was stale by my wall ends: run again.

EVERY ROOM IN ONE SENTENCE (one colour, one light, one great thing) and the grey test (a0 in grey, fold_open)
- road tonight: blue-grey mist, the street lamps, the burnt ranch behind it. Grey: lamps brightest, hunter reads. ok
- ranch tonight: charred black on brown grass, the still fire at the left, the wreck of the stable. Grey: fire brightest, hunter reads. ok
- ranch 1697: moonlit green, the stable lamps, the white cart of stones. Grey: the cart is the brightest large thing. ok
- yard: brown earth, the red mouth of the stair, the pale slab over the black ditch. Grey: slab brightest, ditch darkest: the clearest picture of the chapter
- guard room tonight: black bricks, two red braziers, the stone of the seven names. Grey: plates brightest. The soldier in front of it is the weakest figure of the chapter (dark on dark, held by his outline)
- guard room 1697: wood, yellow lamps, the same stone. ok
- hub: brown iron, the grates, the bell post before the hall. Grey: grates brightest, no one great thing; it is a way, not a room. ok
- side gate: moon blue, the moon, the man who holds the gate. Grey: moon patch + Bran brightest. ok (after: patch without ruler lines, so he is now the only edge in it)
- scale room: green bronze, two lamps, the scale with the sun door. Grey: sun door reads, two pans dark rings. ok
- rail: rust, the grates, the great bellows. Grey BEFORE: the brightest large thing was the mossy field behind, not the bellows; AFTER: rock stays under the figures. mended
- hall 1697: brick red, the furnace, the anvil on its ring. ok
- corridor: black iron, the fire, the wheel. Grey: fire brightest; hunter's white sleeves read before it. ok
- cooling room: blue, the water, three troughs. Grey: water brightest. ok
- hall tonight: cold iron, the furnace fire, the anvil. Captain stands on the pale ring: reads. kept as it is
