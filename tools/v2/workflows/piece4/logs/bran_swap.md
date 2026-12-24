- 19:00 UTC start. Reading common, round4, brief, logs, sheet.
- 19:01 read all. PLAN: LANDS.forge_now two rows (conditions may be `done:` or the running row); the ROW says who is played, not the save (a save of app 1, cut version, in the corridor must become Bran, his suns are off when he can be played); `keep` = the rooms he may not leave; the hunter as a person at the rail / at the pillar; rise by stretch; rays 3 after a fall in part III; kind hook onOath for the wall that meets the charge.
- 19:12 STEP 1 in: duo.js LANDS.forge_now (two rows, `always`, `keep`, `rise` as a list, `sit`, `mine`), placed(), carried(), _post(), _parts(); storyhost PLAY_BRAN + ?branplay=1; save gains `moon` (only as Bran). New tool tools/v2/bran_swap_states.mjs + fixtures/bran_loan_save.json: 31 of 33 (rays after a fall: rules edited since, runs again). Swap 0.42 s.
- 19:12 DEFECT FOUND, ALSO IN THE LIVE TREE (cut version): after a LOAD in forge_now Bran stands at the first of `waits` for ever (1460,420) and never at the rail or the cooling room: his joined row had `when: 'p4_bran_free'`, so he was always "on" and _wait() was never asked. people.js build(): `if (p !== null) p.when = '-'`.
- 19:14 STEP 3 rules in: gareth.js (mine, onOath, due, braced, RAYS 3), bran.js (up, e.def.onOath).

19:18 STEP 5 (first half) + STEP 2 by the rules: `branBot` in tools/v2/play_bot.mjs (usual | beginner | lost), tools/v2/bran_walk.mjs plays the REAL corridor and part III in Node.
  corridor, 24 seeds: usual 31.9 s, 0 falls, 16.6 of 200 health · beginner 37.2 s, 0 falls, 66 · lost (no shield at all until the line after the 2nd fall) 73.7 s, 2.0 falls, 24 of 24 through.
  part III, 12 seeds: usual 31.9 s · beginner 38.6 s · lost 46.5 s, no fall; 12 of 12 each; the same in story and red.
19:23 STEP 4 (rules): blow 2 of Bran 84/50/x1.0/push 420 -> 92/74/x1.4/push 240 (src/v2/play/moves.js). `balance3d.mjs --piece 4 --light 1 --mode fights --seeds 60`: 3 soldiers usual 9 -> 7 s (hunter 7), good 9 -> 8 (8); 5 soldiers 13 -> 11 (hunter 8); width alone gave under 1 s. Limit: the hunter's great blow ends five at once.
  bran_rules_test +6 cases of part III: 51 passed, 0 failed. Committed.
19:34 STEP 2+3 BY TOUCH: chapter5_play.mjs --bran 1 (branBot on the pad) from the loan to the long ring: every row ran, no page error, no fall, part III met 3 of 3, he kneels, the hunter is back, sent. First run /tmp/claude-0/v4/bran_swap/play1.
  DAWN's two lines in index.js and his wish (small foes carried by the seven) are in. Committed.
