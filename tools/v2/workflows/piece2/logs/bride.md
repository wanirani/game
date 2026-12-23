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
- 08:02 mirror room through the pad: SENT after 123 s, 0 page errors. ENGINE's chapter4_beats bride rows ALL OK with one light, one mirror. PLAY_API 17 written. Queen, usual, 200 seeds: 71 + 40 + 38 = 149 s. /dev/shm/bride deleted.

## REPORT
BRIDE, round 2: REPORT (08:02 UTC)

FINISHED
1 VERIFY1's door_guard: DONE. No rule was wrong: the meter fought it with 100 health, every save of chapter 2 has 167. With 167: 97-100 % won at normal.
2 Helper (kneel, rise, knell) in play/bosskit.js, both bosses use it: DONE.
3 Elsebeth, cut version, play/bride.js: DONE, the tie too.
4 bossState (mirrors, look, bound), sub-lines, events: DONE.
5 Bots and meter: DONE, with two misses below.
6 Memory (ch.boss, bossLit, bossLight), stagecam by def.boss: DONE.
7 The bind behind opts.bind: DONE as rules with a scripted light. Never seen in the page.

NUMBERS (60 seeds, health 4900; seconds are of one try, falls until she is sent)
- normal: beginner 116 s, 1.9 falls; usual 108 s, 0.4 (asked 0.5-1: a little under); good 106 s, 0. Asked 105-125 s: met.
- story: 120 / 108 / 104 s, no falls (good is 1 s under).
- red: beginner 15.8 falls and only 53 % ever send her; usual 2.0 falls; good 105 s, 0. TOO HARD for a beginner on red.
- brideBot 5 of 5 (119-124 s). naiveBot stops at exactly half in 120 s.
- play_rules_test 283 passed. seedrun 180 of 180 equal, so the queen is unchanged; her meter for the usual player: 149 s (200 seeds; asked 145-149).
- chapter_states 28 of 28. New bride_states.mjs 17 of 17: fall, load, crossing, kneel, knell in her own room with the story on. ENGINE's chapter4_beats, bride rows: ALL OK.
- From standing up to her waking: about 6 s (way at a run counted), then at most 1.3 s to her first blow (limit 12).
- play_alloc 866 young / 598 old bytes a tick (queen 785), measured before the last small changes.

LOOKED AT MYSELF
Every blow but the bind in lab2, five of them in the mirror room; six pictures also at 160 pixels wide: circles and rings read as marks. A bot fought through the pad: lab2 sent after 128 s, mirror room after 123 s, 0 falls, 0 page errors. One run each that counts; three lab2 runs before were lost or cut short because the tool pressed badly and let go of the stick at each picture (I repaired the tool, not the rules). Both fights ran WITHOUT the story; with the story on, bride_states sets her health and the mirrors itself, so nobody has yet fought her honestly from door to knell inside the story.

DEPARTURES
- ONE LIGHT, ONE MIRROR (lightables.js castLight). The mirrors hang 170 apart, a light is 220 wide: two calls lit all four. Candles as before.
- Health 4900, the sheet says 3600.
- Usual player's falls left at 0.4: more damage would make red worse.
- She wakes 0.7 s after he stands free in the room; 6 s while ev4_bride_intro has not played, so its trigger comes first.

EXACT EDITS NEEDED
- Sheet: docs/v2/PIECE2.md line 909, elsebeth hp 3600 -> 4900; sheet 7.1: one light, one mirror.
- ENGINE, small: index.js calls ch.tick only with a story host, so without a story her circles are not drawn. In the tick, beside `if (host !== null) {`: `else this.ch.marks.tick();`. The game itself is not affected; bride_page.mjs does it itself and must then drop its own call.
- ENGINE, small: index.js _bossNote (234-237) says "여왕이" for any boss when no story is plugged in: ask e.kid === 'banshee_queen'.

FOR THE NEXT LANES (all in PLAY_API.md 17)
- CAST: states sink, gone, tied, age. Clips float_idle, hit_light, stun, bride_lash, _cup, _waltz, _drain, _bind, _kneel, _rise, _age: all exist.
- MAGIC: moments that want an effect: mark (print, on, burst, off), tie, pull 'in', glassIn, glassOut, refused, bossAge, bossClamp, bossBind, bindBurn (1 to 0), bossUnbind. Today only the plain floor marks of game/bossmarks.js are there.
- STAGE: a mirror lit: event light (as LANTERN), near her also `refused`; the last one `bossAge`, 1.2 s in which her bar runs down to half. Mirrors stay lit after a fall.
- SERA-KIT / SERA-SWAP: new Sim(world, hero, {bind: true}); two lights standing on her free him.
- HILL-2 and CONVENT-A: gate +3 corpses and cloister +1 nun +1 soldier are measured in my log at 07:00.

STILL NOT GOOD
- Red for beginners. First thing to try: drain and lash 10 % lower on red only.
- The usual player at normal falls a little too seldom.
- In the light of four mirrors the violet ring of the drain is washed out to pink.
- No sound or effect for the tie, the glass and her ageing yet. Not tried on a phone.

세 문장:
장미 수녀원의 신부 엘제베트와 처음부터 끝까지 싸울 수 있고, 거울 네 개를 등불로 비추면 신부가 늙은 모습으로 바뀝니다.
보통 난이도에서는 한 번 싸우는 데 2분쯤 걸리고, 쓰러져도 비춰 둔 거울은 그대로 남습니다.
가장 어려운 난이도는 처음 하는 분에게 아직 지나치게 어렵고, 신부의 기술에 맞춘 소리와 화려한 효과는 다음 단계에서 넣습니다.
