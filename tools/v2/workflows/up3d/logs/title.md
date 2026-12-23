# TITLE lane log
2026-12-22 23:56 UTC started; brief read
- 00:14 item 1 in: src/v2/title/ (index, pages, live, cover, codebox, settings), two stills 117 + 103 KB; the app starts in v2title (main.js, reg_v2.js); title stands after about 0.5 s in the test browser, living picture after 12-14 s (software renderer)
- 00:15 item 2 in: src/v2/game/saveslots.js (three places, codes), pages 기록 보관 / code / questions
- 00:17 items 4, 5 in: settings page (title + pause panel), end card with two rows, leaving goes to the title
- 00:22 item 3: scenes.json (9 prepared saves, 27 KB) from the bot's clean run; pictures being taken
- 00:33 p0_entry_check --app-only: all rows of the touch part ok (title, pages, places, codes, scenes, settings from the pause panel)
- 00:39 first screen up / boot screen gone, unbundled tree, 30 MB/s: before (list) 2.1-3.5 s, now (title) 0.9-1.4 / 1.1-1.6 s
- 00:46 safe area: the canvas slid 47->94 px on a notched phone when the living picture started; fixed for the title (live.js). The GAME has had the same fault since 2026-11-29 (index.js _attach): reported, not touched
- 00:49 first bot pass over the scenes was void (saves passed in the wrong wrapper, the bot played a new game); rerun with the right wrapper, summary now checks area and beat
- 01:01 scenes proven with the bot (right wrapper): tower past home grave keeper ossuary queen each open in the saved area and run 4-15 further beats, 0 helps / errors / lost; "after" has no beats left, the bot walked it to the graveyard. (3 first failed on LIGHT's half-saved shadows.js 00:52-00:55: rerun from a frozen copy)
- 01:01 own regression found and fixed: leaving the end card in the dev tree (?scene=v2g) fell to the 2D title; chapter.js leave()
- 01:02 new game filmed (10 shots over 24 s): cover -> opening, title once, no black
- 01:19 full p0_entry_check 111 rows ok exit 0 (also proven to fail on a tree with a broken title); game_story boot, saves ALL OK; old saves 4/4 OK (apk11:074 apk13:046 apk15:066 apk15:082); story_check, chapter_reach, fonts ok
- 01:24 pad/keyboard: one short press counted 2-8 times while the living picture loads (auto-repeat over long frames); first fix never ran (wrong object), second proven at CPU/5: 7 of 7 runs wrong -> 6 of 6 right
- 01:41 a touch on a title row is sometimes LOST while the living picture loads (1 of 3 phone2 runs): looking
