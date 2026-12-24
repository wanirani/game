# LANE IRON log
- 12:32 started; read round0, frame, brief, ground_art
12:37 pictures baked (tools/v2/envkit_iron_tex.py): k_iron 76 KB, k_ironfloor 83, k_soot 81, k_fort 62, pack k_forgeart 512x1024 86 KB (banner, half sun, the seven names); new rows in mats.js (KIT_TEX, KMATS, TEX_AVG); ship_add.txt
12:40 src/v2/env/iron.js begun and registered in env/build.js: helpers (frame, box, bar, rivet, link, vein, coals, glass flame), 9 things (chain, hook, coal, tools, armour stand, ingots, bucket, seven bowls, anvil)
12:42 yard page tools/v2/forge_yard.html + forge_yard_area.js + forge_yard.mjs (--count, pictures) runs in the real game; R1 rosterstone 1,527 tris, R2 deepgallery 2,606, firecup, stillfire, ironrail
12:46 R3 gatehouse/fallgate/stoneseat, R4 greatscales/sunplate, R5 firetunnel/firenozzle/pipelamp/stilljet, R6 coolrack/forgeshop written; bays with rows of changing in the yard
12:48 R7 greatfurnace 1,803, greatbellows 461, bellframe 1,446, ironround 517, forgepillar 714; seen in the game (hall view 34.9 k with the hero, 15 draws)
12:52 src/v2/env/fort.js: sunbanner, scaffold, fortwall, watchwall, charposts, ditch, rollslab, stonehoist, blockstack, burntbarn, fortgate, fortleaves, fortlamp, sunmark, farfort (72 to 1,000 tris each)
12:53 WEST bays (gate, building, ditch, ranch) in the yard, both nights seen; GROUNDS west_now / west_past in skins.js; ditch has end walls
12:56 look fixes: round floor of bent plates (413), sun plates, anvil in the deep, veins; pictures with the test flags
12:57 CHECK: 85 area states of pieces 1 and 2 compile bit for bit as before my work (md5 of the whole world object against 12:30)
12:57 CHECK: envkit_check: no page error, bot walks through; its one failure is the old k_art.webp (167 KB > 150, of 12-23), none of my files
12:58 look_read in the yards (26 spots): tonight 13 of 13 pass (hero 1.64..7.4), 1697 9 of 13; round floor and yard lights of 1697 to come down
12:59 read docs/v2/PIECE4.md 4.1/4.2 (new): adding what its lists name and my kit lacks (rot for side walls, grate, scale door, valve, vents, basins, swords, niche, bunk, table, plate, tunnel rib, palisade, cart, stable, tower, milestone ...)
13:05 second set of the kit written after PIECE4.md 4.1/4.2: 17 pieces in iron.js, 8 in fort.js, rot on every piece; 6 forge bays + 2 west bays run without page errors
13:07 looked at both nights of the new bays; fixed: hot chains red tonight, embers stay inside the beams, tower steps, ditch 300 wide 260 deep with slab 160x340 sliding on p4_yard_a
13:08 look_read in the yards: 32 of 35 spots pass (tonight 14/14, 1697 forge 12/14 worst 1.59, 1697 west 6/7: tower 1.28, being darkened); breath/still fields on the glows
13:11 copperboiler (922) added, furnace bands of copper in 1697, brass no longer green
13:15 still fire -> living fire tested in a copy with the two edits asked for in anchors.js (when) and game/index.js (breath): works; green gold fixed (vertex colour ends at 2)
13:18 71 pieces, prices written into every head line; parts seen moving (door, slab, gate leaves)
