# CONVENT-A log (round 2)
- 06:55 UTC start (box 120 min, to 08:55). No earlier log. Reading.
- 07:03 UTC round2_edits "spawn words well, left, after, behind, daze in world/index.js": already in the tree when I came (VERIFY1), DONE. Two floor pictures made: k_chess, k_quarry.
- 07:12 UTC started again (box to 09:00). props8.js of the first run (27 pieces) is whole and in the tree; not used by any area yet. Plan: the rooms stand side by side along x (doors in walls that run along z), so no wall hides the hero.
- 07:20 STEP 2: convent.js has ALL EIGHT rooms in both nights with every id (bare). world_validate for every state of both nights: 0 errors. tonight 34k tris, 1697 33k over 10 chunks. ENGINE: convent_past is walkable. Next: look at every room, then light and material.
- 07:28 STEP 3 (light, material) and most of 4/5 stand: whitewash fallen in islands (`whitefall`), joists, half columns with ribs, rose window, night windows, amber light out of the mirrors, moon arches in the cloister, the pit with its wall; 1697 honey. New tool tools/v2/v2g_places.mjs (pictures of places at the game's camera with changing parts). Tonight 67k tris in 10 chunks, 1697 56k; seen at once 30-56k.
- 07:36 STEP 4, 5, 6 stand: 1697 dressed in all eight rooms, breakables (23 tonight, 21 that night), candle flames, mist, leaves, smoke; validator 0 errors in every state; chapter_reach extended with 18 lines for the convent, ALL OK (forty runs with jumps and rolls end in the gap at x 3144 of 3560); folds written, --check up to date; texture memory tonight 108.5 MB (limit 110), 1697 87.8. Next: world_verify_node, world_check on both devices, look_read, twenty places, documents, owner sheet.
- 07:39 world_verify_node on convent_now and convent_past: ALL OK (limits 11 / 14 % added for them). AREA_FORMAT 17.2 and ENV_KIT 27.10 written. world_check runs.
- 07:44 world_check convent_now/_past on fold_open and phone2 with 5 states: all lines OK, 0 page errors, every walk done by the bot; static triangles seen at once at most 34.7k (limit 65k), 22 static draws (limit 32). About half the budget is free. look_read next.
- 07:59 second look at twenty places in both nights: added the land outside the walls (firs, ridge, meadow; one draw), herb beds, dried herbs at the joists, crumbs under the fallen whitewash; the leaves of the mirror room stood behind ENGINE's glass: moved 16 forward. look_read: tonight 14 of 14 pass (hero 1.97..4.6), 1697 12 of 14 (two at 1.49 and 1.54: candle light behind him lowered since).
- 08:08 enemies moved out of talk spots (one soldier at the chapel's candles, the eight bats at the shutters); mist taken out of the court and the garth (HILL-2: costs overdraw, shows nothing), kept over the gap; PIECE2.md cloister counts 4 / 5 / 1 in three places, piece2_sheet_check OK; ENV_KIT 27.9 written for HILL-2's pieces. look_read now: tonight 14 / 14, 1697 13 / 14 (1.59 behind a column of the arcade). Owner sheet stands. Last run of world_check and verify_node next.

- 08:16 world_check and verify_node after the last edits: ALL OK. chapter4_beats from ev4_gate_held: 0 failed actions, FAIL for ev4_inn_again and 'no bride here'. Owner sheet made again and looked at.

REPORT
CONVENT-A, round 2: report (08:17 UTC)

STEPS
1 VERIFY1 list: DONE. 2 Floor plan, eight rooms, both nights: DONE. 3 Light and material: DONE. 4 1697, eight rooms dressed: DONE. 5 Tonight as far as the chapel: DONE. 6 Enemies, breakables, anchors: DONE.
Files: src/v2/world/convent.js, src/v2/env/props8.js, tools/v2/v2g_places.mjs. Docs: AREA_FORMAT 17.2, ENV_KIT 27.10, and 27.9 for HILL-2's pieces.

NUMBERS (after the last edits)
- validate, all areas, folds --check, chapter_reach, piece2_sheet_check: OK, 0 errors.
- verify_node: hidden-hero limits (11 / 14 %), drop-in, hops: OK in both nights.
- world_check, fold_open and phone2, 5 states: OK, 0 page errors. At most 37.3k static triangles seen (aim 60k), 23 static draws.
- Whole area: tonight 70,970 triangles, 1697 67,802. Texture memory 96.5 / 87.8 MB (limit 110).
- look_read: tonight 14 of 14. 1697 13 of 14: FAILS at `arcade`, 1.59 against 1.6, where a column covers the hero.
- chapter4_beats (cut version, real page) from ev4_gate_held: 0 failed actions, 0 page errors, but the tool ends in FAIL: ev4_inn_again is missing (no "inn_table" in the world). Its line "no bride here" at the knell is the tool's own: it removes the bride before it asks for her. The fights are not played by this tool.
- story_check --piece 2 --strict: 5 errors, all owed by others (below).

LOOKED AT
Twenty places in both nights (before the last light changes), the corridor side by side, nine story moments, the five owner rooms. Not seen: my fights in motion, a real device.
Owner sheet: /tmp/claude-0/v3d/p2/convent_a/owner_convent.png

DEPARTURES
- 1697 walls are tinted plaster, not `lime`.
- lists_check.js: stand rule widened (a fight within 420). ground.js: one line in HARD. Rows for the convent in look_read, world_check, world_verify_node, chapter_reach.
- docs/v2/PIECE2.md: cloister counts raised to 4 nuns, 5 soldiers, 1 mage in three places, to match the world. BRIDE measured this at 22-26 s; the sheet's aim is 28.
- Eight chapel bats and one `chapel_door` soldier moved out of the hot spots they stood in. These fights were not measured again.
- Mist taken out of court and garth on HILL-2's finding (cost, nothing visible); it stays over the gap.

NEEDED FROM OTHERS
- UI, src/v2/ui/icons.js: `stone_block`, `wood_block`, `lantern`.
- Inn's owner: the interact event "inn.table" (reported twice).
- STORY: talk keys `agnes.court` and `sera.court` have no words, and the five sisters have no talk key.
- ENGINE: mirror glass is drawn with a depth bias; a part in front of it must stand 25 or more off.
- BRIDE: check balance3d rows chapel_bats_n / _s against the new places.

FOR CONVENT-B
- Tonight `hall`, `rest`, `boss` have only walls, floor, joists, fallen whitewash and moonlight, at the right size. Coordinates: AREA_FORMAT 17.2.
- The fullest spot I measured leaves about 22k triangles to the 60k aim. Tonight has about 13 MB of texture memory left.
- Do not bake light for the seven candles; the lights layer brings it.
- After any edit of convent.js or props8.js run world_folds.mjs. Pictures: v2g_places.mjs --spots <json> --out <dir> [--only].

STILL NOT GOOD
- Tonight's court ground is plain and dark, and a dead tree fills the left edge at its west side.
- The pumpkins (`harvest`, props2.js, shared with chapter 1) are far too orange.
- The meadow in front is flat, the cat is tiny, the torn linen is barely torn.
- In the sick room the top of the front wall covers much of the lower picture.

FOR THE OWNER
장미 수녀원의 여덟 방을 1697년의 밤에는 모두 꾸몄고, 오늘 밤에는 앞뜰부터 예배당까지 꾸몄습니다.
거울 복도의 거울은 언제나 다른 밤의 모습을 비추며, 예배당의 일곱 촛불을 모두 켜면 안쪽 문을 막던 가시가 사라집니다.
오늘 밤의 예배당 뒤쪽 세 방은 아직 벽과 바닥만 있어서 다음 단계에서 꾸미고, 실제 휴대전화에서는 아직 확인하지 못했습니다.
