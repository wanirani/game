# VERIFY 2 PLAY log
- 17:18 UTC start. Frozen tree dca6847. Briefs and the REPORT parts read; Node proofs of point 1 running.

(17:24) So far no finding. PASS: play_seedrun 180 of 180 equal · story_check 1, 2 and 4: 0 errors, 0 warnings. The walk on foot runs (road, fog and first fight done, 0 helps).
verify1_worst, read in the frozen tree: in = P0 (cart_near 60,940,1380,520) · P8 all three parts (ui/model.js placeOf, storyhost section) · P9 both lines · L8 「나무다리가 탔다」 · L9 (area 「서쪽 들판」) · L12 (the pot on Hadwin's breast, films4.js:91) · P-G1. In the page still to be seen by me: P0, P8, P9.

(17:36) **POINT 2, THE WALK ON FOOT: PASS.** e_card_r2_open -> ev6_rail (minute 257), 70 beats, **0 helps, 0 page errors, 2 falls** (stair_armor / rail), 23 min of game clock, 170 saves. Folder /tmp/claude-0/v4/verify2/walk (table.md, state.json, saves).
Seconds by the game's clock (bot; talk is skipped at once, so only WALK and FIGHT can be judged) against the sheet's table:
| stretch | walk is / sheet | fight is / sheet | |
|---|---|---|---|
| 210-213 | 280 / 24 | - | 236 s of it are the bot's own test of the shut gate |
| 213-218 | 19 / 40 | 48 / 23 | second fog: the bot waits with ghosts awake |
| 218-222 | 34 / 62 | 16 / 16 | |
| 222-228 | 21 / 78 | 39 / 26 | over by half: 10 corpses |
| 228-231 | 9 / 34 | 40 / 26 | over by half: two smiths, he lost 116 of 200 there |
| 231-235 | 118 / 40 | 18 / 14 | bot's way at the still fire and the stair, to be looked at by hand |
| 235-239 | 22 / 46 | 21 / 45 | |
| 239-247 | 168 / 84 | 59 / 58 | the anvil: 31 + 31 + 62 s for three blows, to be looked at by hand |
| 247-251 | 20 / 52 | 24 / 17 | |
| 251-257 | 38 / 44 | 136 / 28 | Bern and the smith on the rail: 102 s with one fall; to be repeated |
Health: 186 at the yard, 70 after its two smiths, 58 after Rolf, 22 after gate_rush, 2 before the stair armour. The bot rests nowhere (hub_rest exists); a bad player comes to the gate with a third.
PASS in Node (frozen tree): story_walk4 · play_rules 350 · bran_rules 45 · call_rules 52 · forge_rules 173 · world_folds --check · world_gorge · marks_check · fog_free_test 24 ways with an empty moon (P10 of verify1).
world_validate: 4 errors in the frozen tree, all two foes: west_now ghost (840,640) in the wall of z 664, west_past corpse (1070,1300) in the blocker of z 1284. **In the LIVE tree both are already moved** (826,590 and 1080,1220): nothing to do.
POINT 5, Node, captain, 20 seeds: story 70 / 95 / 100 % won, 225 / 179 / 170 s · normal 5 / 80 / 80 %, 163 / 152 / 157 s · red 0 / 50 / 75 %. Same numbers as GARETH's. Aim 170-210 s and usual <= 95 %: he is 20 s short and hard for the beginner at normal (5 % a try, 129 % health lost). HOLD / tune.md.

(17:50) POINT 5 in the page, real touches, strike only (120 s, never a call): 251 swings, 232 answered (228 grey iron, 4 glow), bar stops at 2280 of 3800 (60 %), 3 cracks in 120 s when he runs after him, all others on black iron. From the stop on: charge after charge (17 s, 24 s, 30 s ...), hero falls after 18-55 s with his own health. RIGHT as the sheet says. He stands up at the hub bell above (1230,1278), not before the hall, unless he has pressed the candle of the cooling room.
POINT 7, the slow thumb (one deed a second, in the page, save's own difficulty 보통): Rolf 30 s, 0 falls, 104 of 200 left · ranch smith 43 s and 1 fall, won on the second try at 63 s · gate_rush 2 falls after 18 s and 19 s (still running). The bots of balance3d see 12 to 24 s and no falls there: they are quicker than a slow hand. gate_rush is the first wall of the chapter for a slow player (soldiers' stab 3.3 a fight): proposal for tune.md, not an error.

(17:57) **F1 (WRONG, near a blocker; being proved in the page) HOLD, src/v2/game/index.js line 1208: AFTER A FALL OR A CLOSED APP IN gate_rush THE NEXT WAVE DOES NOT COME WHILE HE STANDS IN THE GATEWAY.** Seen in two runs on two ways (save ev6_gate; fall; first four felled again; then nobody for 60 s and for 170 s, goal stays 「브란을 지킨다」, 12 still to come). Cause: after a load or fall `_stirred` lets the group wake by sight (wakeBy null); every sixth tick the scene finds a waiting one (wave 1, 2: asleep, hidden) within 200 px of the hero and calls wakeGroup again; that sets active + stateT 0 on all of them, and the rules' clock for the next wave (sim.js _waves: stateT >= TUNE.waveGap 0.35) begins anew every 0.1 s. He must walk 200 px away from every hidden one, which nobody tells him.
  OLD: `const e = E[j]; if (e.active || e.dead || e.state === 'dead') continue;`
  NEW: `const e = E[j]; if (e.active || e.dead || e.state === 'dead' || (e.wave > 0 && e.waveGo)) continue;`
  (whoever has been called and waits for his turn needs no second waking.) Touches also the waves of chapter 4 (yard groups after a fall): same good there. Proof with and without the edit follows.

(18:03) **F1 IS PROVED IN THE PAGE, both ways.** Save ev6_gate, fall, back at the gate, the first four felled, he stands still (1300,300 twice; 1262,420): without the edit all 12 stay hidden and asleep for 12 s and longer; 2 s after he goes back to the hub the second wave is there. With the one-line edit (scratch copy /tmp/claude-0/v4/verify2/fix) the second wave comes within 2 s, order of the waves unchanged, 0 page errors. **I rank it BLOCKER for a player: he stands in the gateway he was told to hold and nothing ever happens.** Same rule, same danger after a fall or load: cart_corpses, yard_smiths, post_bern (all groups with waves in the yard manner), and chapter 4's.
PASS point 3 and 4 so far (page): still fire cannot be pushed, jumped or rolled through · grates: standing under one 10 s costs one blow of 12 and he is thrown out, walking back in again for 30 s costs 96, never stuck · app closed in gate_rush: loads, fight goes on (but F1) · bell and map while Bran holds: pause and map open, bell not tried in the end · between the seat stone and the clasp: bell home and back works, notice 「이 밤에 할 일이 아직 남아 있습니다.」, nothing lost · app closed between two white heats: loads, the count begins again at 0 (one blow lost, UGLY at most), the clasp opens in the end · Rolf's app closed while he kneels: he stands and fights again with full health, nothing locks.

(18:09) F1's edit stands in the LIVE tree already (index.js 1208, read 18:03).
POINT 6, corridor and grates by real touches: straight on without knowing anything: 0, 1, 1 burn of 14 at the three fires, each crossed in 1.1 to 1.9 s; waiting for the pause: 0, 0, 1; Bran called into the first row: 0 burns, he passes beside him (picture /tmp/claude-0/v4/verify2/fire_bran_1000.png, clear and good looking). Nobody is stuck, nobody is thrown through. The three fires ask very little: who ignores them pays 28 of 200. Grates: straight on 4 passages 0 hits, known 1 hit in 4.

(18:13) POINTS 1b, 1c, 1d in the page: **1c PASS (P0 of verify1 gone):** from the yard to the cart: 7 corpses awake and coming, the carter has called; fall there, stands up at the yard bell, comes back, wins, goal 「마당의 오스빈에게 간다」. **1d PASS (P8 gone):** at the yard bell the map says fort, all five other bells `ok`; journey yard -> Eshville -> yard tonight, in 1697 and after the slab: three of three. **1b, road_bones, fall with moon 0:** her light is free at the stand by the gate, he gets through and wins; from between the two banks something held the bot (moon 0.96, stands at 508,300): being looked at. On the ranch road back from the yard with an empty moon: PASS.

(18:16) 1b closed: PASS. The bot's planner found no route out of (508,300); in the real Sim from five such places (fog_1 shut behind him, moon 0.96) he walks to the stand, her light comes free, he goes through.
POINT 5, calls by real touch (his health held up): called 0.1 s and 0.6 s after the scrape Bran stands and the collar opens (part I -> II -> bar goes on); called at 1.08 s Bran comes, too late, no clasp; at 1.43 s he is struck, nothing comes. Fall in part I/II: he stands up at the hub bell, walks down, the captain wakes at the door, bar 950 -> 1891 (two thirds kept), part II begins again. RIGHT. Still being looked at: with his back turned not one of several presses brought anybody.

(18:20) **F2 WRONG, near a blocker for a beginner (owner HOLD: src/v2/play/ally.js 169 and 106). In the captain's fight the call button shows 「등불」 instead of 「방패」, so the only answer to the charge calls Sera.** Seen 11 of 13 charges by real touches (picture /tmp/claude-0/v4/verify2/cap_mash_g6.png). A press on time then brings the lantern, takes a moon, and the charge strikes him; the collar never opens. Cause: `C.pick` is only set by the WHEEL (choose, line 134). A short press on Bran leaves pick = 0 = Sera, and the button falls back to her as soon as he stands 150 px from a half sun. The sheet (PIECE4.md 346) says "else the last one called". In part III callFree hides it. It is also why "strike only" bots never meet it and why round 2's tests are green (call_rules_test sets pick by hand).
NEW, tried in a scratch copy (call_rules 52, bran_rules 45, play_rules 350, all good):
 1. line 169 OLD `const w = bi >= 0 && S.callFree === true ? bi :` NEW `const cap = S.cap, g = cap !== undefined && cap !== null ? cap.e : null; const w = bi >= 0 && (S.callFree === true || (g !== null && g !== undefined && g.active && !g.dead && g.state !== 'dead')) ? bi :`  (while the captain is awake the button is Bran's)
 2. line 106 OLD `S._startAct(h, 'call'); S.emit('call', h, C.list[i], 'start'); return true;` NEW `C.pick = i; S._startAct(h, 'call'); S.emit('call', h, C.list[i], 'start'); return true;`  (the last one called, as the sheet says)
Add to forge_rules_test: 600 px from every half sun, captain awake, moon 1: `callWho === 'bran'`.
