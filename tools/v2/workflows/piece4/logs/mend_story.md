# MEND, LANE STORY (started 20:11:34 UTC)
- 20:14 baseline: chapter5_beats whole, quick, --where 1: ALL OK, 79 rows; reproduced W2: page of ev6_relief_dit with no Bran within 420 px (Dit 1974,328, hunter 2001,489).
- 20:15 S2 cause: films4.js relief() sets `put = true` on the waiting Bran when his called body has already gone; people.js `_wait` returned false for whoever is `put` (Bran's own row in the forge ends with p4_bran_free, so only `_wait` keeps him there): gone in the next tick and for the rest of the area. Mended in people.js `_wait`: he stays where the picture put him while they talk, afterwards that spot is his waiting place until the hunter is far.
- 20:16 S1a: film `inn_five` (films4b.js), 5.8 s: the five bowls along the table with the fire, Sera, Elise and the hunter seated; the empty chair and Bran at the door. Looked at on the sheet of film_look.
- 20:21 S2 second half: with `put` handled, two more: a called body still "going" kept his place (now ended when the picture has put the waiting one down), and the waiting body came back beside the called one in the next talk (p.wait is cleared as soon as he is called). Proof: beats --from ev6_back_2 (same visit in which he is freed; that is why short runs never showed it): Dit: on true, give_rest, 2004,294; door of the scale: one Bran. NOTE for tools: reproduce from ev6_back_2, not from ev6_scale.
- 20:25 S1b: film `osvin_stone` (4.9 s): the stone and its letters; Bran goes down on one knee, the shield leans beside him, his palm on the letters (clips stone_palm / stone_rest made in films4b.js for his body, stance `lean` in oath.js). Page 1 of p4.anchor_home.1 on his knee, page 2 standing beside the stone, face to us. Looked at (os3, e2).
- 20:25 S1c: film `hammer_passed` 2.6 s: the corridor's fire, breathing now; the loan itself is on the talk's pages (looked at: the hunter holds it out, Bran weighs it, he has it).
- 20:26 S3: p4.road_dead (both faces to us, near), p4.answer (Osvin seen from the east door, no dead in the picture), the landlady stands still while another speaks (people.js talk3, piece 4 only).
- 20:27 taken over from mend_lines.md: LOOK K3 (threeline.js, five numbers); MAIN: the joined Bran's row `when: '-'` (people.js), so that `_wait` alone places him after a load.
- 20:29 S2 proof (whole beats w3, reading pace): Bran drawn in Rolf ×4, Dit, Loren, Markus ×3, Gareth's end ×4, loan ×4, corridor end, cool, captain: yes everywhere (looked at every relief picture). 79 rows, missing 0, failed 0, by hand 0; one speaker outside the picture: ev6_pot page 5 (Hadwin) -> own two-shot in films4.js.
- 20:29 S3: road_dead both pages looked at: Sera's face lit, near, the moon behind. answer: the id was wrong (osvin_forge), set right, to be looked at.
- 20:29 S4 started (scratch s4.mjs: play into the middle, close the app, open, lose, fight on); S5 started (scratch s5.mjs).
- 20:33 S4: gate (goal guard_bran, foes there, second wave comes after the fall, ev6_gate_clear true), door 1697 (hold_door, the dead stand awake after opening and after the fall, ev6_answer true): both good. story_check --piece 1, 2 OK.
- 20:36 S3 asleep: both pictures looked at (Bran asleep on the bed's edge by the candle; the hunter large, face to the night, fire and table behind): good as they stand now, nothing changed.
- 20:36 S5: from the second half, real pointer input, through shield_under and p4.handover_cut to ev6_gareth_kneel: the captain attacks again 0.4 s after the talk (charge, shoulder, cut, charge...), film distances: hunter 170, Bran 103 from him, 67 between the two; at the knee 101 / 74 / 175. Bran there all through.
- 20:36 from the code readers: [S-a] ev6_road_clear keeps the goal of one who has the hammer home already; [S-b] ev6_waits asks for !p4_open again when it runs. Sheet rows 3 and 87 and the flag table written, tables generated anew, --check ok.
- 20:38 S3 ev6_open: the landlady stands with her hands at rest through all six pages (w3 looked at). First picture of ev6_captain taken from the door side, past the end of the anvil (films4.js): his front, his axe, the fire. story_check --piece 4 OK.
- 20:38 seen in w3: the hunter still held the fire-pot at p4.captain and p4.post: that is the fault MAIN mended at 20:29 (undo pair); the last whole run must show empty hands.
- 20:40 from RULES: the words `arrive` of six enemy groups in the sheet (table and ids block); --check ok, sheet check OK.
- 20:43 S4 captain, parts I, II, III each: played into the middle, app closed and opened (same part, same goal open_collar, he stands awake, his health at the start of the lock at the most), lost (the hunter stands in the cooling room, he waits at the anvil, his health kept), fought on: part I -> II, part II -> III, part III -> three charges, he kneels, goal send_captain. All good.
- 20:43 S4 chain: after the fall all four wait at the doors with the full waves, goal guard_smith, all three waves won; the strokes after it are in run s4d. Road: the way to the first three goes through Sera's fog gate (740,480): run s4d.
- 20:48 whole beats w4 (final code of 20:42): 79 rows, missing 0, failed 0, but Bran not drawn from ev6_captain to ev6_gareth_sent: who runs straight on from the door of the cooling room leaves him standing at it (his called body), and he spoke from there, all through the fight. Mended: stagecam.js _bringBran (ev6_captain: the called body is let go, he stands beside the hunter) and films4b.js p4.captain page 3 (his place read when the page comes). Run x1 (ev6_cool .. ev6_anchor_past): ALL OK, Bran in every page.
- 20:52 S1c decided by looking: a film of the breathing fire showed a dark room with the ambush of the corridor standing in it, a film of the hunter alone said nothing: the camera step is OUT of ev6_loan (events and sheet row 59); the four pages of the talk show the hammer from hand to hand.
- 20:52 S3 ev6_answer: his line stands word for word in p4.slab too and was looked up there, so its own picture never came: films4b.js p4.slab gives the picture of p4.answer in the hall of 1697. Looked at (x2): Osvin alone, near, furnace behind, no dead in it.
- 20:52 whole beats w5 (before these two): 79 rows, ALL OK. S4 chain: fought to the end after a loss, the smith strikes three times, ev6_chain runs and the hold stands. S4 road: goal, foes, app closed and opened good; the end by hand still to be shown.
- 20:54 S4 road: lost in the middle, stood up on the road, opened the fog again with Sera and won by hand (ev6_road_clear, goal bring_hammer), run_road.

## REPORT
LANE STORY, 20:11-20:57 UTC. Log: /home/user/game/tools/v2/workflows/piece4/logs/mend_story.md

| what | state | proof |
|---|---|---|
| S1 inn_five, osvin_stone | mended | films looked at: steaming bowls, empty chair, Bran at the door; Bran kneels, palm on the letters |
| S1 hammer_passed | step taken out of ev6_loan (events + sheet row) | two films tried, both poor (dark corridor showing the ambush; hunter alone). The talk's 4 pages show the hammer change hands |
| S2 Bran in reliefs and talks | mended (people.js, stagecam.js, films4b.js) | last whole run: drawn in Rolf, Dit, Loren, Markus, Gareth, loan, captain. Bern: seen in a run of its own. Ian: by design his line is a notice while Dit fights; the called Bran was there by state, no picture taken |
| S2, new fault: running straight on from the cooling-room door left Bran out of the whole captain fight | mended | whole run before: missing; after: there |
| S3 ev6_answer, road_dead, landlady | mended | looked at. The answer's line also stands in p4.slab, so its own picture never came |
| S3 asleep, 2nd picture | already good, unchanged | looked at |
| S4 gate, chain, door 1697, captain I/II/III, road | nothing to mend | each: app closed and reopened, lost, fought on; goal and foes there. Gate, door, road won; chain to the hold; captain I to II, II to III, III to his knee |
| S5 captain through shield_under to the knee | good | he attacks again at once; in the film 170 / 103 / 67 px between the three |
| Asked by others: chain look (LOOK), joined Bran's row (MAIN), S-a, S-b, captain's first picture (PLACES), `arrive` words (RULES) | done | checks below; S-a, S-b and the chain's look not tried in play by me |

LAST PROOFS (20:52): chapter5_beats whole, 79 rows, missing 0, failed 0, page errors 0, ALL OK. story_check 1, 2, 4 OK. Sheet check OK. tables --check ok.

LIMITS: the S4/S5 bots had help: health held up (not in the last road fight), S5 also moon power. So this proves "not stuck", not "fair". S5 ran before the last stagecam.js edit (only ev6_captain's opening). In play, his charge ran over the hunter (9 px) and the called Bran came within 19 px of him. The road test also lost once, then won.

THE LAST CHECK MUST LOOK AT
1. Cooling-room door, then straight into the hall: Bran beside the hunter, one body only. His line there has a nearly black background.
2. Ian relieved while Dit fights: Bran in the picture, notice readable.
3. Road: passing Sera's fog took several tries (RULES' fog finding); foes wait behind it.
4. ev6_road_dead page 1: Sera is lit, but sometimes in profile.
5. S-a: hammer home first, road cleared later: the goal must stay. S-b: back into the inn during ev6_open.
6. The burning chain near the eye; the hunter's hands after the chain scene (MAIN's mend; empty in ev6_post).

브란이 형제들을 보내는 장면과 단장과 싸우는 장면에서 가끔 보이지 않던 문제를 고쳤고, 5장을 처음부터 끝까지 자동으로 돌려 보았을 때 빠지거나 멈춘 장면이 없었습니다.
싸움 도중에 앱을 껐다 켜거나 져도 목표와 적이 그대로 남아 이어서 싸울 수 있었지만, 시험에서는 체력을 채워 주며 싸웠으므로 난이도가 알맞은지는 따로 확인해야 합니다.
