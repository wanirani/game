# BRIDE (piece 2, round 2) - log
- 06:55 start. Briefs, sheet 5-7, 8.1, 10.3, 10.4, PLAY_API 5-7, 15, 16, chapter.js, play/ read. Time box to 08:45.
- 07:00 play_seedrun 180/180 before I touch anything. rules 262, queen's meter kept for comparison.
- 07:00 DOOR_GUARD, the cause: not two maids - the group is one armour. The meter fought it with 100 health; at the end of chapter 1 every save has 5 candles = 167 (events.js 489, 565; index.js applyCandles; saves_p2). balance3d --piece 2 now takes 167 (--hp overrides). Then door_guard at normal: 100 / 97 / 100 % won in 31 / 30 / 26 s; red 86 / 85 / 99 %. Corridor on red 100 %. Nothing changed in the rules.
- 07:00 FOR HILL-2: with his real health the gate bears the longer fight easily: 3 more corpses as a LAST wave ([560,1880], [660,1850], [740,1884]) = 27 / 29 / 30 s, 100 % won by all three players at normal AND on red (lost 40 / 41 / 18 %). Please put them in. TUNE.waves needs nothing.
- 07:00 FOR CONVENT-A: cloister + 1 nun [820,200] + 1 soldier [1080,330] as wave 2 = 22 / 25 / 26 s, all won on red too. You can add one more mage or soldier to that wave.
- 07:04 helper: kneel and rise of the queen lifted into src/v2/play/bosskit.js kneels(); seedrun equal, meter of keeper + queen line for line equal.
- 07:09 started again; box to 08:50. Log and tree read, going on after the helper.
- 07:13 bride.js written (all blows, two ages, glass, tie, bind behind opts.bind), marks wired into sim.js; not measured yet
- 07:28 the bride measured and tuned (balance3d --piece 2 --fights bride, 60 seeds; falls = with --revive, until won; chapter mode in brackets). hp 5000, lash 13 (wind-up 0.7), waltz 13, bloom 8, drain 19, last waltz 24, slip 65, poiseHit .34, poiseParry 25:
  | difficulty | beginner s / lost % / won first try / falls | usual | good |
  | normal | 106 / 104 / 8 % / 2.2 (2.29) | 104 / 82 / 67 % / 0.4 (0.46) | 104 / 34 / 100 % / 0 (0) |
  | story | 117 / 64 / 100 % / 0 | 104 / 38 / 100 % / 0 | 103 / 17 / 100 % / 0 |
  | red | 69 (lost) / 106 / 0 % / 20 | 107 / 104 / 20 % / 2.0 | 106 / 48 / 98 % / 0.02 |
  from standing up to his first blow: 1.3 s at most. seedrun equal 180/180.
- 07:29 chapter.js: ch.boss memory, bossLit()/bossLight(id) (ENGINE's lights.js already calls bossLit), the room's boss wakes 0.7 s after he stands free in it; stagecam _body/boss by kind. Not yet proven.
- 07:33 play_rules_test 283 passed, 0 failed (22 new lines on the bride). brideBot 5 of 5 in 114-123 s; naiveBot stopped at 2525 of 5050. seedrun equal. src/v2/game/bossmarks.js draws the circles. Lash lane no longer turns after it is drawn. Final numbers: hp 5050, lash 14 (0.7 s), slip 65.
- 07:49 (a) real room: the four mirrors hang 170 px apart, a light is 220 wide: two calls lit all four. New rule in lightables.js castLight: one light, one mirror. (b) lash without turning, last waltz never two circles on one spot. (c) table again with the real room's mirrors, hp 4900, normal, 60 seeds: beginner 116 s / 104 % / 8 % / 1.9 falls · usual 108 / 82 / 67 % / 0.4 · good 106 / 37 / 100 % / 0. (d) rules test 283 passed. seedrun equal. chapter_states 28 of 28.
- 07:49 tools/v2/bride_page.mjs: lab2 with the bride put in, brideBot through the pad's pointer handlers: SENT after 128 s, 0 falls, 0 page errors; pictures in /tmp/claude-0/v3d/p2/bride/page and /fight.
- 07:53 tools/v2/bride_states.mjs (new; the memory in her own room with the story on): ALL OK (17). Wake: 0.7 s after he stands free in the room; before her entrance has played, 6 s (so the trigger at x 10330 comes first).
