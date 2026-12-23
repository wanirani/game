# STAGE log
12:35 start (box to 14:35); briefs read
12:49 S0/S3 built and seen on fold: bride's end = window film 6.6 s, three set pages (Camilla 0.51, Elsebeth 0.64, two-shot 0.58/0.46, beams at 0.36), Camilla stands at the high window in play. New files2 `films2.js` (FILMS2, PAGES), seats and held bodies in stagecam. Supper/stilled in work.
13:03 six films made and seen on fold (glass_case, flame_waited, rose_wakes, bride_mirror, supper, stilled_table); Sera now stands beside him in all her convent talks (she was filmed in the court 0.02 tall); anchor both nights, seven_go, inn with seats in work
13:16 step 4 made: bridge_gap 7.4 s, bell_post 5.6 s (the bell now hangs in the picture: SHOTS row `built` rebuilds the place first, 3 ticks), agnes_gate 7.8 s; the hundred years now start after his mark, so they run over the thing he stands at; glasses of the anchor drawn from one texture during the answer
13:20 step 7/S5-S7 in: notices, cards and banners take turns in chapter 2 (host._turn), the place name keeps the prompt away 2.6 s, new goals to_side_gate / corridor_bell / light_glass / past_table, ev4_grille waits for the sick room, side gate's hill exit shut during the fight (ev4_side_clear opens it), UI's two hand-overs in index.js; story_check 1 and 2 --strict 0 errors; stage_check --piece 2 has every row; first 8 scenes on fold: 17 pages, 16 over a third, 0 covered
13:30 stage_check ch. 2 fold: 117 pages, 113 with a body: 111 a third or taller, 1 outside (maid_past_clear 2), 1 covered (stilled_free, put at the door by the tool); looked at all; mended after it: Sera's hands (talk2 turns her back to the camera), Sera's own face for 「그럼 저네요」, Agnes at the altar / mirror room instead of the court, a nameless sister now has a body, Marta keeps her face. chapter4_beats --cut 1: 77 rows, 0 missing, 0 page errors
13:45 --stray: 8 of 9 ways whole, 0 failed, 0 page errors (ev4_door_wood runs inside one tick, the tool cannot see it: its goal came); every film skipped at each tenth: 17 films, 9/9 each, nobody left seated or locked
13:55 the bride no longer walks out of her own film and talk (stagecam pin(), after the rules' update; chapter 2 only): bride_ages + her line looked at in the real fight; pictures by hand for the chapter's first talk, Agnes's call, the maid's end; the smith's first word 2.08 -> 0.0 s; lessons thorn/candle/stilled close with the deed
14:00 who knelt at her place and is sent elsewhere stands there (Sera at the bell: left_ch1 row, both chapters); the case film no longer cuts his arm at the lens; supper / stilled_table laid over each other: same frame, picture 1 and 2 match; phone2 run started
14:05 stage_check ch. 2 phone2: 115 pages, 110 with a body, 110 a third or taller, 0 outside, 0 under the box, 1 covered, 0 page errors; owner sheet made
14:15 states: all OK; new rows for the glass case (both nights), the supper, the stopped table, the bride's entrance, both anchor bells, the inn up to its card: one hole found and closed - the app closed during the supper left him past its trigger, the supper never came and the prop at the mirror waits for it (trigger boxes table_past and stilled_enter are longer now, same ids)
14:23 whole route again after the last edits: 0 missing, 0 page errors; story_check both pieces 0/0, tables and fonts pass; chapter 1: 33 pages, 28 of 28 a third or taller, nothing covered; the red table seen falling in play (3.2 s, no reload)

## REPORT (STAGE, round 4, 12:35-14:30 UTC)

**Steps.** 1 DONE: S0-S9 DONE, side-gate exit, UI's two hand-overs. 2 DONE: six films, with stilled_table and flame_waited in the same frames. 3 DONE: anchor both nights, answer, widen, inn, card. 4 DONE: bridge_gap, bell_post, agnes_gate, the hundred years. 5 PART: bride_ages, mirror_bars; forge_chest NOT made. 6 DONE. 7 PART: anchor_back not timed.

**Numbers**
- stage_check ch. 2, phone2, whole: 115 pages, 110 with a body, 110 a third or taller, 0 outside, 0 under the box, 1 covered (stilled_free: the tool stands him behind a pillar), 0 page errors.
- fold_open, whole, BEFORE the last mending: 117 pages, 111 of 113 a third or taller, 1 outside, 1 covered. Changed scenes were run again and mended; the whole fold set was not run again in one go.
- chapter4_beats route A after nearly all edits: 77 rows, 0 missing, 0 page errors. Strays: 8 of 9 walked. In one of them the tool reports ev4_door_wood missing; its goal came, so I read it as too short to be seen, not proven. The ninth (app closed after every room) I stopped at action 77 of 198, no failure till then.
- chapter4_states ALL OK, plus new rows: case, supper, stopped table, bride's entrance, anchor, inn to its card.
- 17 films skipped at each tenth: 9/9 (anchor_two got one more small edit after that).
- First word 0.0 s after the touch in the plain talks timed (smith was 2.1). Rows that open with a film: picture at 0.0 s, word at 6.4-8.0 s, one touch skips.
- Lessons thorn, mirror, candle, stopped: close with the deed (event given by the tool).
- Ch. 1: 33 pages, 28 of 28 a third or taller. story_check both pieces 0/0, tables and fonts pass.
- A talk allocates less than standing (2.7 against 3.9 KB a tick, sampling profiler, tool included): not zero.
- Bride's room, phone2 at half resolution: 90.5 MB textures + 15.9 MB buffers.

**Bugs found on the way, mended**
- App closed during the supper: he loaded past its trigger, the supper never came, and the mirror's prop waits for it. Boxes table_past, stilled_enter are longer (same ids).
- The bride walked out of her own film and talk: `dir.pin()`.
- Sera spoke at the bell on her knees: `_rise`, both chapters (left_ch1 row).
- First talk was seen through the iron fence: own pictures (left_ch1 row).

**Looked at**: every page on both devices; strips of 12 ticks only for supper (phone2) and anchor (fold), other films at 0.4-1 s; supper and stilled_table laid over each other: pictures 1 and 2 match; the red table falling in play. Owner sheet: /tmp/claude-0/v3d/p2/stage/owner_films.png

**Departures**: two trigger boxes longer. The case film shows the lantern alone (his arm was cut by the lens).

**Edits needed from others**
- ROOMS: mesh `glasscase` has a flat orange panel behind the lit lantern, seen in glass_case and case_past.
- SERA-KIT (wish): sim.js `_wait` lets a boss come on while the story holds; pin() covers only elsebeth.
- UI: goals to_side_gate, corridor_bell, light_glass, past_table are in PIECE2.md.

**TELL SERA-SWAP (who the hero is)**
- stagecam.js: `HERO = 'kael'` (36), `_body(HERO)` (208, 334, 434), TALK rows `kael`, `sera2`; `_bring`, `beside`, `comp` (Sera as companion must not run while she is played).
- index.js: `HERO_MODEL = 'kael'` (57, 526-529, 544).
- films2.js: `d.mark`, `d.sit`, `hero:` clips, every PAGES row that frames "him"; `put('sera')` in open.2, case_now, inn.
- stage_check.mjs: the name map.
- From UI: in index.js `_state()` after `bl.disabled = !this._caps.bell;` add `bl.none = this.heroId === 'sera';`, keep `_caps.bell` true.

**Next lanes**: ENGINE_API 14.9. A film's last mark is where he stands after it: keep it inside the row's trigger.

**Not done / not good**: play_seedrun not run by me. Sera, left of him, often shows more veil than face in the two-shots. The red table's last step is a small jump. left_ch1 rows not touched: Edmund hidden, opening fires late, flat lantern slab, door_02 head, "앉아라". A stage_lab started 14:14 (pid 11722, not in my pid file) still runs; I left it.

2장의 주요 장면을 영화처럼 보여 주는 화면 열일곱 개를 만들었고, 한 번 누르면 언제든지 건너뛸 수 있습니다.
2장의 모든 대화를 펼친 폴드와 휴대전화 화면에서 살펴보고, 말하는 사람이 가려지거나 등을 돌린 곳을 대부분 고쳤습니다.
저녁 식사 장면에서 앱을 끄면 이야기가 더 나아가지 못하던 문제를 찾아서 고쳤습니다.
