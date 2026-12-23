# STORY lane, round 1
- 04:57 UTC start; no earlier log. Reading.
- 04:58 sheet: C1-C8 written in; piece2_sheet_check: chapter 1's names frozen (fixtures/piece1_ids.json), new line 'built things mean what the sheet says'. Baseline of the story tables: fixtures/story_piece1.json (md5 a1d8bdda). HILL and LANTERN may copy their contracts.
- 05:05 steps 1-4 first cut: PIECE=1, makeStory; p2_tables/p2_dialogs written by tools/v2/piece2_tables.mjs (65 talks, 138 pages), p2_events.js 86 rows; piece 1 dump byte-equal.
- 05:06 sheet check compares the 86 rows with p2_events.js too; five faults planted (chapter 1's id, area name, a row's condition, a spoken line, a taken section): each one FAILs. HILL's areas already in: owed 78.
- 05:08 steps 5, 6, 7, 9 written (run.js can/caller/callLevel/playAs/growth, host hold/cardClosed/until/_endOf, chapter cards, piece.js, newer save in boot, title, code; music rows). Not proven in the page yet. story_check piece 1 shows 7 errors only from HILL's new areas seen with chapter 1's tables: the tool learns the piece next.
- 05:14 story_check --piece 2 walks chapter 2 in Node (story_walk2.mjs): route A, wood, nine strays, wanderers. First run: route A reaches r2 at once, both ways; the model's triggers must re-arm, sheet's reader lists have 7 slips.
