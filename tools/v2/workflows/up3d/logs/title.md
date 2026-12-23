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
