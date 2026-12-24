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

## REPORT
LANE IRON, 12:32-13:27 UTC. The kit and yard are finished; two effects wait for the edits below.

BY STEP
1 Materials DONE: ironwall, ironfloor, sootstone, fortstone, fortburnt, copper, coalbed, slag, forgeart; 5 webp of 62-86 KB (in ship_add.txt); grounds west_now / west_past.
2 Great things DONE, one for every room and the west list, but smaller than asked: 1,100-3,000 triangles each, not 6,000-12,000.
3 Things DONE: 71 pieces, price in every head line.
4 Fire PART: still fire (161) works. Still turning to living, and the breathing, need the edits.
5 Changing parts DONE as pieces. No row field delays a part, so grates in a row need one flag each or your grates rule.
6 Yard DONE: tools/v2/forge_yard.html, .mjs; 20 bays, both nights. Sheet tools/v2/gen4/iron_sheet.jpg, 263 KB.
NOT built: running chains (nothing in the kit loops a motion).

NUMBERS
- look_read, 48 yard spots: 45 pass. Tonight 24/24. 1697 fails: basins 1.59, tower 1.51 (aim 1.6), ranch edge 1.14 (aim 1.15).
- Fullest yard view: world 28,500 triangles, 20 draws; whole frame 60,200, 27 draws; textures 84 MB. No real room is measured yet.
- 85 area states of pieces 1 and 2 compile the same as before my work. world_validate ALL OK, fonts pass, game opens plain and with ?piece=4 without page errors.
- envkit_check: 1 failure, k_art.webp 166 KB > 150. File of 12-23, not mine.
- NOT run: magic_cost, piece_open.

LOOKED AT: all bays on the open Fold in both nights, 6 on the phone; scale door, slab and gate leaves in motion. Grates: up, half and down as stills only. Bell swing not seen.

EDITS NEEDED
src/v2/game/anchors.js
- 69: `until: a.until ?? null };` -> `until: a.until ?? null, when: a.when ?? null };`
- 105: `(a.until && sc.worldFlags?.[a.until])) continue;` -> `(a.until && sc.worldFlags?.[a.until]) || (a.when && !sc.worldFlags?.[a.when])) continue;`
- 146: after `!a.vis ||` add `(a.when && !sc.worldFlags?.[a.when]) ||`
src/v2/game/index.js
- 1661: `const k = s.flicker ?` -> `const k = s.breath ? 0.74 + 0.26 * Math.sin(t * s.breath + s.x * 0.02) : s.flicker ?`
- 1622: `const f = p.flicker ?` -> `const f = p.breath ? 0.8 + 0.2 * Math.sin(t * p.breath + p.x * 0.02) : p.flicker ?`
In a copy, 69 + 105 worked in pictures; 1661 ran without error but I did not judge the breathing. 146 and 1622 are untested.

CONTRACT
- src/v2/env/iron.js, fort.js, imported in env/build.js. Place { t:'deco', mesh, x, y, z, ...options }. The night comes from the stage; `old` overrides.
- `rot` in radians: 1.5708 on a west wall, -1.5708 on an east wall.
- Moving pieces read `phase` 0..1: fallgate, fallgrate, scaledoor (side), sunplate, greatscales, stillfire, stilljet, valvewheel, rollslab, fortleaves, sunmark, sunniche. Row examples: tools/v2/forge_yard_area.js.
- Living fire: row `stillfire` (move 'none', flag F) plus anchor { kind:'fire', when:F }.
- Ditch: w, d 300, dep 260; leave the floor out. Slab 160 x 340.
- Vertex colour ends at 2: bright gold on `metal` turns green, use `white`.
- env/forgegen.js (main session) puts generated models behind greatfurnace, smithanvil, greatanvil, farmcart, forttower; `code: true` gives mine.

STILL NOT GOOD
- 1697 forge is more brown than copper: use copperboiler, wallpipes, steam anchors.
- The generated 1697 hay wagon looks grey.
- On the sheet the lit niche sun is greenish; fixed since.
- ENV_KIT.md has no section 28, which my head lines name.

불탄 요새와 그 아래 대장간을 지을 벽과 바닥, 용광로와 저울과 문 같은 물건 71가지를 오늘 밤과 1697년의 두 모습으로 만들었습니다.
멈춰 있던 불이 다시 타오르는 모습은 시험용 사본에서 확인했으며, 게임에 넣으려면 다른 담당자가 코드 몇 줄을 고쳐야 합니다.
