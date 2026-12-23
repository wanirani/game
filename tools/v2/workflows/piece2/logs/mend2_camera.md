# MEND 2 - CAMERA
21:10 start. All 260 pages of before looked at on sheets (/tmp/claude-0/v3d/mend2/camera/sheets). Plan: src/v2/game/sight.js = the real triangles near a talk drawn into a small depth picture for each candidate place (counts fences, bells, wall tops), used once per cut in stagecam.js _search; what still covers = the near plane goes past it (dir.near, index.js _matrix one line).
21:17 item 1 works: asleep_04 and talk_elise_01 stand free of the fence, asleep_06/07/09 free of the bell's leg. stage_check counts bars (behind head/breast/hips/legs).
21:22 hang_01..03: Edmund stands beside Kael on the terrace (films2 PAGES grave.hang), faces seen; also counts other people in the way, back views, people cut by the edge.
21:31 temper_home_04 (Kael with the grip), bridge_sign_01, open_04 set by hand; full run of both chapters going (a1).
21:44 looked at 60 pages of chapter 1 in the new pictures: nobody covered; rook_01 (crate) tuned, over-shoulder edge cuts tuned.
21:52 all of chapter 1 looked at (128 pages): 0 heads outside, 0 covered. Chapter 2 running.
22:04 chapter 2 half looked at: nobody covered. The cover test made 3 times cheaper (sight.js, straight steps instead of divisions); warmed up on arrival in an area.
22:20 final pass (f1) of the named scenes and the rest of chapter 2 running; the machine is slow (load 30).
22:33 pairs made (ba_*.jpg) for asleep_04/06/09, keepers_03/06, hang_01/03, ending_05, temper_home_04, bridge_sign_01, talk_elise_01. Set pictures added for rook, the square, Edmund's coming.
22:44 rook and the square in set pictures: free; candles_lit now with her face; case_empty: the wider picture may now be taken for the hero alone too.
22:49 case_empty: he and the empty case, large (ba_case_empty_01). open_04: the fence out of the picture. story_check OK, play_seedrun 180 of 180.

## REPORT
CAMERA, 22:59 UTC. The tree loads; nothing half done.

1. General cure: DONE. New file src/v2/game/sight.js. At a cut, stagecam.js draws the real triangles near the pair into a tiny picture and counts how much of head, chest, hips and legs is covered, for speaker and listener; thin bars count. The freest of up to 16 places a kind wins. If a fence or beam still stands before them, the picture begins behind it (one line in index.js `_matrix`: near plane = `host.dir.near`). Nothing per frame. stage_check now prints "behind head/chest/hips/legs" and COVERED.

2. Named scenes: DONE, each looked at.
- asleep_04/06/07/09, keepers_03/04/06, ending_05, talk_elise_01: fence or beam gone.
- hang_01/03: Edmund now stands beside Kael.
- rook_01: set picture, crate off his body.
- temper_home_04: Kael with the grip. The page now places him at the bell itself; the real-play walk there I only read in the source, NOT played.
- bridge_sign_01: whole man, sign visible (he is seen from behind).
Also mended: square_01-03 (Sera's face free), open_04, case_empty_01, candles_lit_01, stclear_01.

3. All talks: PART.
- Chapter 1: all pages run and looked at (0 heads outside), but most with weights I tuned afterwards. Run again with later code: asleep, keepers, hang, ending, rook, square, stclear.
- Chapter 2: looked at, except the ones below. In the last runs heads outside 0, covered 0, but for: asleep_01/03 "covered" (sleeping child, tool's older count) and temper_home_02/03 "outside" (meant: close pictures of the chest).
- NOT looked at: inn_night_1, maid_refused, maid_past_clear, maids_clear, prop, table_past; order (numbers good, pictures not viewed).
- Tool could not play: ring_line, talk_edmund, and prop_again, bride_bind, retry_bride, inn_again (no save).
- phone2: only rook and square, good.

Pairs: /tmp/claude-0/v3d/mend2/camera/ba_<scene>.jpg (asleep_04/06/07/09, keepers_03/04/06, hang_01/03, ending_05, rook_01, square_01, stclear_01, temper_home_04, talk_elise_01, bridge_sign_01, open_04, case_empty_01, candles_lit_01). temper_home, bridge_sign and talk_elise pairs are from earlier runs; the last run looks the same.

Checks: story_check "OK: 0 errors, 0 warning(s)"; play_seedrun "180 of 180 runs equal to the base"; stage_check page errors 0. NOT run: game_check --only alloc, chapter_reach, world checks, play_motion_check.

Needed from others: no edits. VERIFY-LOOK: please run the scenes under NOT, a wider phone2 sample, and temper_home in real play.

Still not good:
- A cut costs time: dearest 80-300 ms here at load 30-40; not measured on a phone. If it shows, lower LOOKS (16) in stagecam.js.
- ward_burst_03: the sister's hand is cut at the right edge.
- sera_wall_01: Sera still looks away from him on the first page.
- rook_01: a crate corner stays at the left edge.
- Kael is moved under the cut in edmund.appears, rook.now, sera.square.first and stays there; I did not walk on from there.

이야기 장면에서 울타리나 기둥, 상자가 말하는 사람의 얼굴과 몸을 가리던 문제를 고쳤습니다. 이제 카메라가 장면이 바뀔 때마다 가장 잘 보이는 자리를 스스로 찾습니다. 2장의 몇몇 대화와 작은 휴대전화 화면은 아직 다 살펴보지 못해서, 다음 확인 때 마저 보아야 합니다.
