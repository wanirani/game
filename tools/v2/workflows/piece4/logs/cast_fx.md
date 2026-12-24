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
- 15:38 docs/v2/FX.md 20 written; proofs running
- 15:39 fx_check first run: 2 failures, NOT yet read (I cut the log to its tail; second run was cut off by my own 100 s limit). To be read before anything is called passed. fx_sound_link passed. magic_cost running. L6, L7 marked in verify1_look.md. (WRONG, corrected 15:44: charge_scrape in motion.js is the name of the CLIP, the sound row was never asked for)
- 15:41 FOUND while reading fx_check: 'claspShut' of the rules had no sound (feel/iron.js hears 'clasp' + shut, nobody sends that): forgefx now plays clasp_shut on the frame of the picture. iron.dull and bran.bell listed in SILENT of fx_check with the line that sounds them; the failing text itself still to be READ in a full run
- 15:42 sounds nobody asked for, now on the frame of the picture (forgefx): charge_scrape, axe_stick, gareth.swing, gareth.kneel, clasp_shut. NOT added: shield_ram (bran.js sounds the whole ram by bran.* rows), molten_drop (free row). To hear them asked for: a spy on feel.play in the next captain run
- 15:47 spy on feel.play: charge_scrape, axe_stick, gareth.swing, gareth.kneel, clasp_shut each asked for once in its scene. magic_cost: 3 FAILED lines (known: low tier ring fill 0.888 / 0.873 > 0.85; third not read yet). Running the tree of before my lane (cd55c41) against the tree of now: logs cost_base.log, cost_now.log, fx_check.log in /tmp/claude-0/v4/cast_fx
- 15:47 FOUND in cap_kneel: the banshee queen's ice shards and white ring burst round the kneeling captain (magic.js event: every boss that kneels). Mended: not for gareth; dust and embers instead. His kneel as a body: GOOD. Cracks of his plates: heat floor 0.2/0.3/0.4 by part (never 0.5: from there a blow counts)
- 15:53 magic_cost on the tree of before my lane: the SAME two low-tier lines fail (0.884 fold_open, 0.901 phone2): not mine. In my run there was a THIRD failed line that I have not read: run again with the whole log. Smith seen again after ENGINE's darkening (15:23) on top of mine: dark red-brown, slit, readable: GOOD. Ian/Dit/Bern struck black: grey, clear against Loren's gold: GOOD. Ian on his knee: sword point DOWN: GOOD. Markus NOT seen (my tool put the hunter off the floor; tool mended). The spy on feel.play is blind for the rows of feel/iron.js (they wait for a running audio engine)
- 15:55 Markus seen: GOOD. Gareth's kneel without the queen's ice: GOOD. ENGINE has put in the rim x0.4 himself (15:49). Wall: my arc was worse, taken back, edge-on brightness 0.38. Running: oath, fx_check, magic_cost whole logs
- 15:57 fx_check exit 0 (whole log read), fx_sound_link passed (before the last edits), body3d_check 271 rows met, castenemy_check chain_smith OK, play_motion_check 53/0. Next: scenes wall_front, cap_p1/p3/open, still_thaw, still_fog, little_pot, little_dark
- 16:04 magic_cost EXIT 1 on now and on the tree of before my lane. Low tier ring fill: base 0.884/0.901, now 0.857/0.878 (limit 0.85): old. Now also phone2/low 'pools': 469 -> 613 (allowed +120); the end lies in the old tree's own range (541..637), the start was low: chance of the fight as far as one run a tree can say. First run's third line never read.
- 16:07 Looked at large: wall_front (six shields a row), cap_open (clasp flare, his fire calms), thaw GOOD, fog_wall GOOD (white, the lamp shows it gold). cap_p1 / cap_p3 look THE SAME from the game's camera (heat 0.25 / 0.41) -> embers leave him now, 0 / 9 / 18 a second by part (NOT SEEN YET). forge_out TAKEN OUT (dimming the lamps changes nothing seen: the light is baked); FX.md and tool follow. little_pot scene stopped (no sim when asked): tool to mend.
- 16:10 Looked at large (GARETH's tool gareth_look: walk, chop, charge, open, lock): axe trails and hangs away from the helm in the stagger, embers leave him in part 2/3 and are seen, clasp is the brightest spot, blows on the shut captain answer. wall_front: six shields as one wall, GOOD, no part white. Next: people strip (greta, osvin, hadwin1, pot, smith struck), then proofs.
- 16:11 People looked at large in their real rooms: Hadwin I with the pot (both hands on it), Greta with the fork, Osvin, the smith struck: hands, feet, proportions GOOD. For FORGE-A: the hot coals on the bench beside the anvil of forge_past (about 1330,2090) are big flat facets. Now: gust particle count, proofs people_ground, alloc, fx_check again, load of piece 1/2/4.
- 16:24 people_ground 78 people 0 wrong. alloc (fold_open) running, its line says 29827 of 32768 in a yard fight. Gust: at most 190 tongues a second x 0.46 s = 87 alive (by arithmetic). To do: fx_check2 (runs after alloc by proof3.sh), heap of forgefx.js in forge_now (fx_forge_look --heap), piece 1/2/4 load, REPORT.
- 16:41 forgefx.js allocates (number boxes, --heap): hook 74, hook_past 56, breathing fire 513 bytes a frame; no object. fx_check2 + sound_link exit 0 on today's end state (before the pot fix of 16:30: pot light goes by pieceOf(), a test page has no host: so little_pot of 16:11 did NOT show the light). Seedrun 180/180. Piece 1/2/4 load, no page error. Running: heap cap_p3, then phone2 strips; then little_pot again, REPORT.
- 16:45 phone2 strips looked at (hook, fire_split, cap_charge, oath): all read on the small screen. One breath of fire MEASURED: at most 77 particles of 90. FORGE-A's bench has round coals now: my finding about facets is void. Last: pot light as a number, load of 1/2/4 again after the 16:30 edit, REPORT.
- 16:52 Pot light mended: its place was 0,0 until the body had been drawn once; now off until then (measured in forge_past). fx_check exit 0, pieces 1/2/4 load after it. Scratch trees removed.

REPORT CAST-FX (15:12 to 16:52 UTC)
All pictures are from the running game on the software renderer, with the hunter set down by a tool. NOT honest play. Nothing was seen on a real phone.

BY STEP
1 Every blow answered: DONE. Black iron: grey streaks back at the striker, soot, small shake, no star. Glowing iron: drops that lie 4 s. New preset iron.dull.
2 Red lanes: DONE. Lane, flying hook, chain, slack chain, anvil rings, burning line.
4 Relief, clasp flare, bronze bell: DONE. The captain's kneel no longer shows the queen's ice.
3 Breathing fire: DONE. Low in front of bodies, parts at the shield, lamps sink, floor glows.
7 Bodies: PART. Looked at: Gareth (walk, chop, charge, open, part end), five brothers struck, Ian relieved, the smith, Greta, Osvin, Hadwin I with the pot. Smith darkened (chain_smith.glb). NOT gone through one by one: the "not good yet" lists of bodies.md and bodies2.md.
5 Fog, still fire, thaw: DONE.
6 Little light: PART. The pot carries a light r 120 (Hadwin's red light +19 %, read as a number); in the bright hall one hardly sees it, the dark story scene was not looked at. forge_out NOT built: tried, lamps down changes nothing, the light is baked.
8 Wall of six shields: DONE. From the front it reads as one wall; from its edge it is still a bright gold spear.
Captain's colour: least heat of the cracks grows by part, but from the game's camera parts 1 and 3 looked the same; so embers now leave him in parts 2 and 3. Clasp is the brightest spot.
Sounds asked for on the picture's frame: gareth.swing, gareth.kneel, charge_scrape, axe_stick, clasp_shut, shield and dawn rows. Seen as calls, not listened to.

NUMBERS (tools/v2)
magic_cost: EXIT 1, 3 lines. Low tier particle ring 0.857 (fold_open) and 0.878 (phone2), limit 0.85; the tree of before my lane fails the same two (0.884, 0.901). Third, phone2/low: particles after the minute 469 -> 613 (+144, allowed +120); not in the one old run. I take it for chance of the fight, not proven. Run before my last edits.
fx_check exit 0 on the end state. fx_sound_link exit 0. body3d_check 271 rows met. oath_check good. castenemy_check chain_smith OK. play_motion_check 53/0. people_ground 78 people, 0 wrong. seedrun 180/180. Pieces 1, 2, 4 load, no page error.
game_check --only alloc, fold_open: OK, 29,827 of 32,768 bytes; that yard fight has no piece 4 foes.
fx_forge_look --heap: forgefx.js hook 74, breathing fire 513 bytes a frame (I take them for number boxes; not broken down). Gareth's hall not measured: that run hit its time limit.
One breath of fire: at most 77 particles of 90. Most triangles seen 227,540 of 290,000; Gareth, Bran, lane and fire all at once were never in one measured picture.
Bodies and clips against the commit of 15:08: only chain_smith.glb differs.

DEPARTURES
The SILENT list of fx_check has two more names (bran.bell, iron.dull; their sound comes from the rules). shield_ram not played by me: bran.* rows sound the ram. valve and portcullis are asked for by FORGE's rows and the story.

EDITS NEEDED
ENGINE, game/index.js line 1014: old `blocked ? '#9fb4d8' : ally` new `blocked ? '#9fb4d8' : skinOf(e) === 'iron' ? '#8a8f9a' : ally` (a blow that does not count gets a grey number). Not tried.
Main session: the charge lane is violet (rule colour "cannot be guarded"), the sheet says red. Left violet.

FOR DAWN AND STAGE (docs/v2/FX.md 20)
sc.mg.p4(name, {x,y,z,...}): relief, clasp, thaw, handover, wall (k seconds), hold until letGo. Wall grows by WALL.n and WALL.w. Look tool: tools/v2/fx_forge_look.mjs --list. Keep the camera off the smith's apron (tear, bodies2.md) and Gareth's shoulders (plates bend).

STILL NOT GOOD
Dawn wall from its edge; thick rings at the end of the oath; the clasp flare hides Gareth's face for about half a second.

이제 검은 갑옷을 때리면 회색 불티가 튀고, 달아오른 갑옷을 때리면 쇳물이 튀어서 그 공격이 통했는지 그림만 보고도 알 수 있습니다.
대장장이가 던지는 갈고리와 사슬, 불길 회랑의 불, 가레스 목의 불꽃, 여섯 방패의 벽이 모두 화면에 그려집니다.
아직 실제 휴대폰에서 직접 싸워 보며 확인하지는 않았고, 방패의 벽은 옆에서 보면 지나치게 밝은 금빛 줄로 보입니다.
