# VERIFY1 log
06:12 UTC start, box to 07:02.
- 06:16 UTC Node checks run (story_check 1 and 2, sheet, fonts, folds, validate, whip, motion, rules, seedrun, chapter_reach, fx link, title_saves): exit 0 each. world_verify_node running. An honest touch bot for chapter 2 made out of chapter_audit.mjs (its page part, my own beats) is playing from b_dismissed with ?piece=2.
- 06:17 UTC FOUND + REPAIRED, src/v2/world/rosehill.js: the only stairs of the hill (up the bank, both nights) could not be walked: 12 px deep treads under a body of radius 14, he ran on the spot at z 570. Now 80 deep (treads of 20). src/v2/b/world.js validator: stairs with treads under 15 are an error (all areas pass). World_validate OK.
- 06:19 UTC chapter 1 bot from 013_ev_square_clear to ev_oss_enter: helps 0, failed beats 0, page errors 0. game_story boot and saves exit 0.
- 06:19 UTC REPAIRED (LANTERN's exact edits): game/index.js _chars (e.hid not drawn, no shadow; ghost_nun may fade to 0.04), game/area.js W.flags, world/index.js well / left / after / behind / daze handed on. candlesHold left to ENGINE.
- 06:20 UTC FOUND, A STOP ON THE MAIN WAY, both nights: after gate_held (1697) and sera_convent (tonight) the convent's gate stayed shut in front of him (the flags are `quiet`, the gate is a baked changing part, nobody rebuilt the area). STORY's page walk had travelled past it with go:. REPAIRED in game/storyhost.js _worldChanged: while PARTS_LIVE is false such a flag asks for a rebuild. Ends by itself when ENGINE turns PARTS_LIVE.
- 06:23 UTC Honest run b_dismissed -> tonight's gate (touch bot, no help): letter, 1697, st_deep, forge, tempering, side gate, hill, sign, crossing, sister, bridge, bell hung, gate held 78 s, home, wall_bones, Sera: helps 0, page errors 0; four beats failed at the two shut gates; after the repair the bot walks through both into the convent's stubs.
- 06:23 UTC game_story saves exit 0; three old saves (apk11:038, apk13:066, apk15:084): 3 ok, 0 helped, 0 failed.
- 06:25 UTC FOUND, A LOCK: a load (or fall, or journey) in the middle of the gate's fight: two of the second wave were awake but still `hid` - not drawn, not to be hit - so gate_corpses had no end and 1697's gate never opened. Cause: sim.js _come woke the first, wake() woke the neighbours, the loop then skipped them. REPAIRED in src/v2/play/sim.js _come; new line in play_rules_test.mjs (fails on the old rule, 52 ticks unseen); rules 262 of 262, seedrun 180 of 180 equal.
- 06:30 UTC REPAIRS IN THE PICTURE, src/v2/env/props7.js: moonpool (the puddle was a black plate with corners: rounder edge, wet rim, water the colour of the red sky); hillstump's rope ends (saturated yellow -> dull hemp); farconvent's rose window and lit windows of 1697 (flat lemon -> dark red and amber that grow lighter to the middle); crag (the gorge's wall goes black downward: the pit reads as a pit now). Looked at in fix.jpg, both nights.
- 06:30 UTC OFF THE ROUTE, honest bot, forge skipped + past the empty post + gate pushed + home before the gate is held + back by the ring + 1697 again: arrives in tonight's convent, helps 0, page errors 0, 1 honest death (five skeletons while the bot only walked). FOUND: walking past the empty post he can hold the gate BEFORE the bell hangs; then the bell's scene asked again for 'hold the gate' and that line stayed for the rest of 1697. REPAIRED in src/v2/data/p2_events.js rows 18 and 20: each asks for what is still missing. story_check 1 and 2: 0/0, sheet check OK.
- 06:30 UTC piece2_saves_check: 90 ok, PASS (four shapes with both pieces; a newer save in the three places and as a code: text byte-equal, notice, title does not open it).
- 06:35 UTC KOREAN IN ITS BOX: piece2_walk_page with a picture of every page on fold_open and phone2 (30 pages each: letter, forge, tempering, hill, sign, watching sister, Agnes, court, Sera), PASS, 0 page errors. No line leaves its box, none breaks badly; names and spelling right.
- 06:35 UTC FOUND on phone2: in the side view of a talk on the hill a black block with a ruler-straight edge stood in the sky (the three sky pictures end 70 degrees to the side and their corner lay behind the far plane). REPAIRED in src/v2/game/index.js _sky (two more pictures round the corner, distance 9000 -> 4000; same draw call). Looked at: gone. This is the engine of chapter 1 too: game_story boot, saves and game_check alloc run again after it.
- 06:38 UTC FOUND: a chapter-2 save under the old app: the notice on the first page was cut in the middle ('put a newer app on' was missing) and covered the card of 이어 하기, on both devices. REPAIRED in src/v2/title/pages.js: notes of the first page stand at the foot of the free side, one sentence a line. Looked at on both; title_saves_check PASS. 새로 시작 does not take that place (it takes an empty one, or asks which record to give up).
- 06:38 UTC world_check rosehill_now/_past, 4 states each, fold_open: ALL OK; static triangles 50,543 / 59,690 at most, 20 draws. world_verify_node: whole run exit 0 (before), hill again after the stairs: running through. world_validate, world_gorge_test, folds --check, chapter_reach, whip 82, motion 53: OK after the repairs.
- 06:46 UTC FOUND in the second honest run: he came home from 1697 with 28 health, fell at the rose wall and stood up at the candle of the near bank - tonight the bridge is broken, so the way back to the fight was two bells and a walk (the bot died 5 times and in the gorge). REPAIRED: rosehill.js says where the gorge parts the area (`banks`), game/area.js hands it on, game/chapter.js _rest: when the candle lies on the other bank he stands up where the bell last set him down; a rest taken later wins again. Tried in the page: tonight (876, 1393), 1697 at the candle as before. No other area has `banks`, so chapter 1 does the same as before.
- 06:46 UTC After the engine edits: game_story boot 0, saves 0 (ALL OK); garbage in the fight 17.1 KB a frame, 14.4 over the shell (limit 32.8); draws with bodies 34 to 40 (limit 42), 144,000 to 198,000 triangles, picture memory 66 to 79 MB. balance3d --piece 2 --diff normal agrees with LANTERN's table within 1 s.

## REPORT

VERIFY1, piece 2, round 1: 06:12 to 06:54 UTC (box to 07:02). PIECE is 1. Nothing committed.
VERDICT: YES WITH THE LIST. Round 2 may start.
Log: tools/v2/workflows/piece2/logs/verify1.md. The ten worst, with lane: logs/verify1_worst.md.

BY STEP
1 chapter 1 unhurt DONE. 2 chapter 2 as a player DONE. 3 newer save DONE. 4 look DONE (34 places on fold_open, 6 on phone2, some in motion). 5 numbers DONE. 6 repairs DONE.

FOUND AND REPAIRED (the lanes' reports had none of these)
- FULL STOP in both nights: after the gate was held (1697) and after Sera came (tonight) the convent gate stayed shut. STORY's walk had jumped over it. storyhost.js _worldChanged.
- LOCK: a load or fall inside the gate's fight left two enemies awake but unseen and out of reach; the fight had no end. sim.js _come, new test line (fails on the old rule).
- The hill's only stairs could not be climbed on foot. rosehill.js; now a validator error.
- After a fall at the rose wall he stood up on the wrong side of the broken bridge. New area word `banks`: rosehill.js, area.js, chapter.js.
- Gate held before the bell hangs: the goal line stayed wrong. p2_events.js rows 18, 20.
- Newer-save notice was cut in half and covered 이어 하기. title/pages.js.
- A black block in the sky in side views on the phone. index.js _sky.
- LANTERN's edits put in: hidden waves not drawn, nun's alpha, W.flags, wave words in st.spawns.
- Pictures, props7.js: puddle, rope ends, windows of 1697, gorge wall now dark downward.
Docs: AREA_FORMAT 17.V.

NUMBERS (after the repairs unless said)
- story_check 1 and 2: 0/0. Sheet check OK. world_validate, chapter_reach, gorge test OK. Rules 262, whip 82, motion 53, seedrun 180 of 180 equal. title_saves_check PASS. game_story boot, saves: exit 0.
- world_verify_node: whole run OK before the repairs; the hill again after the stairs: OK. world_check hill, 8 states: OK.
- Chapter 1 bot, before the graveyard to the ossuary: helps 0, page errors 0, before and after. Three old saves (APK 11, 13, 15), 45 s each: 3 ok (before).
- piece2_saves_check: 90 ok (four shapes; newer save in three places and as a code, text byte-equal).
- Hill: 50,543 / 59,690 static triangles (limit 65,000); up to 40 draws (42); up to 198,000 triangles with bodies (290,000); pictures 66 to 79 MB.
- Garbage in a fight: 17.1 KB a frame, 14.4 over the shell (aim 13 to 18).
- balance3d --piece 2, normal: agrees with LANTERN. door_guard wins 48 % beginner, 37 % usual.

CHAPTER 2 BY HONEST TOUCH BOT (letter to tonight's convent stub), page errors 0 in all
- First run stopped only at the two gates. Last full run: helps 1, one death, recovered by himself.
- That help: the talk with the watching sister. The bot missed it in 2 of 3 full runs, with bridge corpses after him. She is off the main way; her first lines play by themselves.
- Off the route (forge skipped, past the empty post, home before the gate is held, back by the ring): helps 0.
- Hero put by tool only after a load, for stills, and in the page walk of talks.
- Every page of talk from the letter to Sera read on both devices: all inside the box. Convent and inn lines beyond the first court: measured by the sheet check, not seen.

THE TEN WORST, short
1 first picture of chapter 2 behind the bell's fence, on the phone behind a branch (ENGINE). 2 corpses stand frozen behind the sister while she talks (CONVENT-A). 3 borrowed bodies: Agnes, sisters, nuns (ENGINE). 4 fights too short (BRIDE). 5 door_guard too hard for beginners (BRIDE). 6 trees, hedges, firs look cheap (CONVENT-A). 7 road like a carpet, kerbs like beads (CONVENT-A). 8 banners over talk (ENGINE). 9 world flags read once, parts baked (ENGINE). 10 the broken bridge hints too little (CONVENT-A, film ENGINE).

NEXT LANES MUST KNOW
- ENGINE: my gate repair rebuilds the area at a quiet flag while PARTS_LIVE is false; seven candles would hitch. W.candlesHold is set nowhere. HILL's sky line is NOT in: it changes the ossuary's sky.
- An area split by a gap needs `banks`. Stair treads at least 15 deep.
- Walk to every door by foot; a tool that travels hides shut doors.

DEPARTURES
I edited files of game, play and title myself, small, each with its check. No fight was looked at by a person's eye at full speed.

STILL NOT GOOD
Tonight's far meadow very dark. The cause of the missed talk with the sister is not found, only guessed.

FOR THE OWNER
2장은 종 편지부터 수녀원 문 앞까지 실제로 걸어서 갈 수 있고, 1장과 예전 저장은 그대로 잘 움직입니다.
수녀원 문이 열리지 않아 이야기가 멈추던 문제와 끝나지 않던 싸움을 찾아서 고쳤습니다.
수녀들은 아직 임시 모습이고 나무와 길은 더 다듬어야 해서, 다음 작업에서 할 일을 순서대로 적어 두었습니다.
