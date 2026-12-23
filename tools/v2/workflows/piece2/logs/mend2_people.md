# MEND 2 · PEOPLE
21:12 read the brief, the critics, the pictures of before; look tool in the scratchpad (look.mjs: a person from any side)
21:13 (1) char3d/held.js: a blanket let fall as real cloth over the posed body; seats.js nap / wake; Elise at the inn and in the crypt sits ON the settle / the sill, knees together, under it. Six sides looked at in both places: nothing of legs or skirt's inside
21:14 (1) crouching women: seats.js FLOOR cower (both knees down, the skirt falls to the ground). (2) wounded man sits on the stones, one hand behind him, his arm held out; Sera kneels before him with both hands at it (FLOOR hurt, tend). No static triangle
21:22 (4) suppers: seats.js NEAR (0.1 m nearer to the board), BENT; bowl: left hand round the bowl, right forearm on the board's edge; hands in the lap instead of crossed on wood. stage_check table_past, inn_night_1: 21 pages, 0 outside, 0 covered, page errors 0
21:27 (1) blanket: brown-red wool, softer folds, boots under the hem; twelve sides looked at again
21:32 (3) bride: clips2.js CHEEK: she looks at the back of her hand at her side, the handle no longer near her face (intro_03/04, face_01, sent_02 looked at). The whip as a vine: nightfx.js is FIGHT's -> tested in a private tree, exact edit in logs/mend2_people_nightfx.patch (patch -p1; dry run ok on the tree of 21:31)
21:45 (5) held.js HANDED + people.js _handed/_drawHeld: Lotte holds the loaf out on both palms (bellfirst_02), Hadwin the silver key and the slip of 1697 (smithnow_03), Sera the bread (door_rest_01): only on that page. Kael's hand to Elise needs one word in stagecam.js (CAMERA): `this._heroClip(this.sc.people?.hand?.hero ?? hs)` in _bodies
21:46 (6) held.js sash: a sash of blue wool with a knot and two ends, skinned to the nearest points of Agnes's own cloth; looked at from six sides
22:01 stage_check over all touched talks (private tree with the two edits asked for below): crack, asleep, stall, door, wounded, sera 24 pages; bellfirst, crack, smithnow 21; anchor_cross, case_past, table_past, door_rest 22; bride 10: page errors 0, 0 heads outside. play_motion_check 53 passed 0 failed; body3d_check ALL AIMS MET (118 rows); castenemy_check ALL OK
22:02 (4) NEAR 0.14 (0.10 left a strip of lap before the board)
22:25 suppers again with NEAR 0.14 (laps under the board): 21 pages, 21 with a body, 0 covered, page errors 0. The coloured strip in the board (inn_night_1_07, table_past_05) is Kael's knee seen through a real gap between two planks; it was there before
22:25 people.js: the page with a thing in the hand starts in that gesture (no blend from the talk gesture, the bread was hanging at her waist in the first ticks). docs/v2/ANIM_LIBRARY.md section 16
22:25 world_validate ALL OK. world_check over all areas was cut by my 15 minute limit on a loaded machine (136 lines passed, none failed); again for ossuary_now, ossuary_past, eshville_now

REPORT
PEOPLE, MEND 2 (22:55 UTC). Two things are NOT in the game until others put in the edits below: the bride's vine and Kael's held-out hand.

1 DONE. Elise sits with knees together under a wool blanket that falls to the floor, inn and crypt, asleep and awake; looked at from twelve sides. The crouching women kneel, skirt to the ground. ba_elise_inn, ba_elise_wakes, ba_crouch_stall, ba_crouch_door
2 DONE. The wounded man sits on the stones (no crate, nothing added), heads well apart, his arm held out, her hands on it. ba_wounded
3 PART, needs FIGHT. The vine is made and looked at in all four pages: dark, curved, trailing, handle away from her face. NOT seen in a fight (lash, bind): the save I tried does not start it. ba_bride_whip, ba_bride_vine_near, ba_bride_handle, ba_bride_face
4 DONE. Elbows bent, a hand at the bowl or in the lap, laps under the board, a sip or a look up now and then. ba_supper, ba_supper_inn
5 PART, needs CAMERA for the hand. Bread (Lotte, Sera), silver key and slip (Hadwin) are in the hand on that page only. ba_bread_lotte, ba_bread_sera, ba_key, ba_reach
6 DONE. Agnes wears a blue sash with knot and two ends, closed on every side I looked at, standing and sitting. ba_agnes_waist
Pairs: /tmp/claude-0/v3d/mend2/people/

EXACT EDITS NEEDED
FIGHT: cd /home/user/game && patch -p1 < tools/v2/workflows/piece2/logs/mend2_people_nightfx.patch (src/v2/game/nightfx.js; dry run clean at 22:52).
CAMERA: src/v2/game/stagecam.js, _bodies, line 429: `this._heroClip(hs); const o = this.sh` becomes `this._heroClip(this.sc.people?.hand?.hero ?? hs); const o = this.sh`
The bride pairs and ba_reach were taken in a private copy with these two edits.

CHECKS
play_motion_check: 53 passed, 0 failed. body3d_check: ALL AIMS MET (118 rows). castenemy_check: ALL OK. world_validate: ALL OK.
world_check ossuary_now, ossuary_past, eshville_now: ALL OK. The run over all areas was cut by my time limit.
stage_check, last runs: 24 pages (crack, asleep, stall, door, wounded, sera): 0 heads outside, 2 covered, page errors 0. 21 (crack, smithnow, bellfirst), 22 (anchor_cross, case_past, table_past, door_rest), 21 (table_past, inn_night_1): 0 covered, page errors 0. Bride: 10 and 9 pages, page errors 0.
game_check --only alloc: NO RESULT. It ended "FAIL 2", browser closed (time limit). Please run it again: people.js draws new things each frame.

STILL NOT GOOD
- asleep_01, asleep_03: the tool counts Elise as covered (seen 0.65); probably her own blanket.
- wounded_01, 02: a lamp post stands before the man's hand (CAMERA).
- Kael's knee shows through a real gap in the table planks (inn_night_1_07, table_past_05); it did before.
- No cord in the young nun's hands on the knot page. Elise is not in the picture of crack_02.

DEPARTURES: the man sits on the ground, not on a crate. `trapped` in eshville.js moved 12 px off the kerb. New: src/v2/char3d/held.js, section 16 in docs/v2/ANIM_LIBRARY.md.

앉아서 자는 엘리제에게 무릎과 다리를 모두 덮는 담요를 덮어 주었고, 다친 남자와 세라는 머리가 겹치지 않게 떨어뜨려 앉혔습니다. 빵과 은 열쇠는 이제 건네는 사람의 손에 보이고, 식탁에 앉은 사람들은 팔을 굽혀 그릇을 잡으며, 아그네스 수녀의 허리에는 파란 띠를 둘렀습니다. 신부의 가시 덩굴 채찍과 엘리제에게 내미는 카엘의 손은 만들어 두었지만, 다른 담당자가 마지막 수정을 넣어야 게임에 나타납니다.
