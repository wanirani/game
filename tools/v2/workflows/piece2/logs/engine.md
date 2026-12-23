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
- 07:12 THE ROOM LIFTS OUT OF THE DARK: glr.js has up to three warm lights in the world's own shader (uLit, on only while a candle of the area burns; off = the picture of before, bit for bit), one for each third, kept inside the candles' section; walls, floor, parts and jars take it. Looked at in lab2.
  - **FOR CONVENT-A / B**: do NOT bake a light for the seven candles when `candles_lit` stands: the lights layer shows a finished group burning by itself. Build the chapel nearly black (ambient about 0.12-0.16) and only list the candles; the light comes with them. What may be tuned: LOOK.wall in src/v2/game/lights.js.
- 07:22 THE STOPPED FIGURES stand: src/v2/game/stilled.js (new; the scene's `still`), body `nun` (row.model 'nun_young' for the youngest). Seven looked at in lab2, near and far: dark red with a red edge, held in one pose (skinned once), freed one after the other: red -> candle colour, gesture ends, about 100 px on the floor toward the far door, thinned out. No shadow, no light on them while held.
  - **FOR CONVENT-B**: a row may add `to: [x, z]` = where the far door is (else they walk the way they look, away from him), `model: 'nun_young'`, `y`. The pose `sit` / `cup` hangs 45 px over the floor as a chair would hold it: put a bench under it. LOOK in stilled.js STILL_LOOK.
  - lights.seed() now runs before the parts and models are planned: a hedge lit earlier stands open at once, a freed row loads no body.
- 07:27 chapter4_page.mjs + chapter4_beats.mjs stand (route and strays of story_walk2.mjs done in the real page; one save after every row, --from <row> goes on). First walk: ev4_open .. ev4_gate_held real, 17 rows; stopped at the convent, which CONVENT-A is building (convent.js: "unknown part: undefined" at 07:19).
- 07:27 round2_edits: e.hid (bodies, contact spots, body shadows; plates and the lock already leave them out) DONE · "남은 적" counts the woken group's waves still to come DONE · forge of 1697 DONE (ev4_order: he steps to the lamp's side of Hadwin I first; looked at from the west, the east and from inside the basin's box: free picture each time. Only a hero SET DOWN behind the basin stood in it, by the collision boxes there is no way to it on foot - reckoned, not walked).
- 07:29 sky line DONE: a dark sky keeps its own colour (index.js). Chapter 1's ossuary looked at in both nights, six places each, before and after: no difference at the play camera.
- 07:32 LOAD proof, lab2: nothing lit -> all lit/freed/open -> new page takes it in -> empty again -> half (one candle, hedge open, one freed): figures, flames and parts right in each (r1.mjs, looked at).
- 07:34 chapter4_beats, cut version, real page: from ev4_deep_street to the END OF THE ROUTE (118 actions) with CONVENT-A's house of 07:35: 71 rows asked and run, 0 failed actions, 0 page errors, missing 3: ev4_blown, ev4_stilled_hit, ev4_inn_again (looking).
- 07:37 chapter4_beats, cut version, whole route from ev4_open: ev4_blown (the draught takes the candle) and ev4_stilled_hit (a real blow of the whip) now run; ev4_open .. ev4_candles_lit 0 missing, 0 failed, 0 page errors. NOTE for BRIDE: from (10340,1190) one call lights b1 AND b2 (170 px apart): count 1 and count 2 run together; b3 and b4 the same.
- 07:43 chapter4_states.mjs stands (six rows cut at the first tick, the middle, the last; four shapes; queen and convent). FOUND: a save written while ev4_anchor_home's last step (gotoArea) had already left the convent put him at the convent's gate, seven rooms from the anchor. REPAIRED in storyhost.js (piece 2 only): such a save keeps the place where the sequence ran.
- 07:49 MIRRORS, the plain way, DONE (src/v2/game/mirrors.js): one canvas per area, one draw, painted from the other night's data in 43 ms (2 ms of it the data). Looked at in both nights of the convent: m1 whole floor / torn black hole, m2 shut oak leaf with a ring / bare hinges and light behind; b1-b4 a pale young face, dim, that pales away as the glass takes the light. Seam for DRESS: scene.glass.picture(id, canvas or image).
- 07:49 CAST-A's four edits are in (sisters' cloth, Camilla turns to nobody, the bride's second body fetched at door_guard and changed at bphase 2, bodies of the convent at 512): looked at, young -> old in the mirror room. gl memory of tonight's convent 91.3 MB (stats.gl.texMB, res 1) with all of them.
- 07:49 context lost and back in the convent with parts, flames, glasses, the old bride: everything drawn again, 0 page errors.
- 07:52 shape a (card open) needs the card AND the book it opens put away: tool repaired, all seven saves of the four shapes reach ev4_open. WebGL1 (?v2gl=1) opens lab2, everything lit, open, frozen and mirrored: 19 draws, 53.7k triangles, 0 page errors (no effect engine there, as in chapter 1; looked at).
- 07:53 chapter4_states: six rows at three moments each, seven saves of the four shapes, queen after bride in one page and in a new one: ALL OK (the anchor's last cut was the repair above).
- 07:55 chapter_states (chapter 1, save after ev_boss_flee): ALL OK (28 checks), 0 page errors. NO REBUILD at quiet flags proven: seven candles with the story on: rebuildArea 0, loads 0, the longest tick 22.6 ms (first candle, load 15 on the box), middle 0.1-0.6 ms.
- 07:57 docs/v2/ENGINE_API.md section 15 written (15.1-15.9).
- 08:07 game_check fold_open: turn, interp OK; alloc OK: 13.8 KB a frame over the shell in the yard fight (measure 13-18), 0.3 KB standing still.
- 08:09 CHAPTER 1 SAME PICTURES: today's tree against 04:31 (before chapter 2) at seven places of five areas, piece 1: mean difference 0.02-0.5 of 255 where nobody fights; the rest is moving fighters. Looked at side by side.
- 08:10 left_ch1, black squares in the ossuary's walls: not seams, the burial niches (46 x 26) were one flat face at a tenth of the light. src/v2/env/wear.js: shadow under the lintel, back wall, lit ledge (two more quads each). Looked at in both nights: they read as niches.
- 08:20 chapter4_beats --stray all: seven walks off the path (forge late, home early, no prop, door first, both nights twice...) 116-149 actions each: 0 failed, 0 page errors; missing only ev4_inn_again (inn table not built). ev4_door_wood once not noted by the tool though its goal came. An eighth (app closed after every room) is running.
- 08:20 HILL-2 / BRIDE / CAST-A asks: people.js a whip ring's pill only where the whip reaches it and its landing is more than 160 px away (piece 2 only); index.js _bossNote speaks only for the queen; POSE pack.
- 08:28 all eight strays done (the app closed and opened after every room: 189 actions): 0 failed, 0 page errors; the tool says FAIL only for ev4_inn_again (owed by the world). ev4_anchor_home cut and loaded at tick 1, 45 and the last: ALL OK (seen, 08:27). Ring pill looked up on both banks: near bank none, far bank yes. lab2 load both ways again right. seedrun 180/180. story_check 1 and 2: 0/0. sheet check OK.
- 08:30 game_check ctx: context lost and back, 0 page errors.

REPORT
ENGINE, piece 2, round 2 (08:35 UTC)

FINISHED BY STEP
1 changing parts DONE. 2 lights DONE. 3 save cut in the middle DONE. 4 growth and caller DONE. 5 stopped figures DONE. 6 mirrors PART: the plain way, one flat painting per glass (the cut the brief allows). 7 stand/tempo rows: done by CAST-A. 8 chapter4_beats.mjs and chapter4_states.mjs DONE.
Extras DONE: "enemies left" count, forge talk of 1697, sky line indoors, no rebuild at quiet flags, black squares in the ossuary, whip ring pill, queen's lines only for the queen, pose `pack`.

NUMBERS
- chapter4_beats, whole route in the real page: 118 actions, 0 failed, 0 page errors, 75 of 86 rows run. Eight walks off the path (forge late, no prop, app closed after every room...): 0 failed, 0 page errors. The tool still ends in FAIL: ev4_inn_again cannot run, the world has no `inn_table`. In one walk ev4_door_wood was also not noted, though its goal appeared; cause not looked for.
- NOT played by this tool: the bride's fight (clamp, tie, kneel, knell are sent by hand).
- chapter4_states: six sequences cut at three moments and loaded, old saves a-d, the chain: OK. ev4_anchor_home failed at first, repaired, seen OK at 08:27.
- Load both ways in lab2: right. The hill was only reloaded forwards, inside the walks.
- Chapter 1: seedrun 180/180 equal; chapter_states 28 checks OK (07:55, before the last small edits); seven places compared with the tree of 04:31: same where nobody fights.
- Draws and triangles in a frame: convent at most 34 / 120k, hill 32 / 123k, each at a few places without a large fight. Limits 42 / 290k.
- Garbage in chapter 1's yard fight: 13.8 KB a frame (measure 13-18), fold_open only. phone2 and chapter 2's fights not measured. The first run died (browser closed); this is the second.
- Longest tick when a candle catches 22.6 ms with load 15 on the box. Mirror painting about 10 ms per area.
- Context lost and back, and WebGL1 in lab2: 0 page errors. story_check 1 and 2: 0 / 0.

LOOKED AT MYSELF
lab2 in every state, mirrors in both nights of the dressed convent, forge talk from three places, bride young to old, ossuary walls, chapter 1 side by side. Not seen: a real phone.

DEPARTURES
- storyhost.js: a save made while a sequence changes the area keeps the place where the sequence began.
- p2_events.js row 8: one moveHero step added before the forge talk; no words changed.
- src/v2/env/wear.js (nobody's file): burial niches get shadow, back wall and ledge. This changes chapter 1's ossuary picture on purpose.
- Ring pill rule holds only with piece 2.

NEEDED FROM OTHERS
- Inn's owner: an interact `inn_table`, event `inn.table`.
- BRIDE: one ring lights b1 and b2 together (170 px apart), also b3 and b4. Say if that is wanted.
- Round 5: a portrait `elsebeth.webp`; then add its name to HAVE in mirrors.js.

NEXT LANES (docs/v2/ENGINE_API.md 15)
- A room asks with rows: `changing` (parts), `lightables` (flames), `stilled`, `mirrors`.
- STAGE may hang a camera on `scene.lights.at(id)` and `scene.parts.get(id)`.
- MAGIC may restyle LOOK (lights.js) and STILL_LOOK (stilled.js).
- CONVENT-B: a part before a glass stands 25 px or more off the wall.
- Real mirror pictures go in by `scene.glass.picture(id, source)`.

STILL NOT GOOD
- The faces in the bride's mirrors look like cut paper.
- The corridor mirrors show the right floor and door, but are plainly painted.
- The pill of chapter 1's `depths_ring` does not show from the ground below it (it was so before); the skill button works there.

FOR THE OWNER
2장에서는 촛불을 켜거나 문을 열면 그 자리에서 바로 바뀌고, 저장했다가 다시 시작해도 바뀐 모습이 그대로 남습니다.
2장을 처음부터 끝까지 자동으로 여러 번 지나가 보았을 때 멈추는 곳은 없었지만, 신부와의 싸움은 이 점검에 들어 있지 않고 여관 탁자는 아직 만들지 않았습니다.
신부의 방 거울에 비치는 얼굴은 아직 종이를 오려 붙인 것처럼 보여서 나중에 제대로 된 그림으로 바꿔야 하고, 실제 휴대전화에서는 아직 확인하지 못했습니다.
