# LANE IRON-RULES log (round 1)
- 13:32 UTC start (container clock). Read common, round1, brief, sheet 2.2 5 6 7 10.3, logs of round 0, sim/enemies/ally/bran/bosskit/lightables, WEST's rows (west.js, forge.js already there). seedrun 180/180 before my first line.
- 13:46 UTC first ten minutes + first writing: kinds ember_knight (six forms), chain_smith, gareth (body only) registered; play/iron.js, play/forge.js, play/movers.js new; hooks armor, onWall, onFall, onHurt, tick, again in sim.js; Bran's levels; ally cleared in reset/_revive. seedrun 180/180, play_rules 350/0, call_rules 52/0, bran_rules 45/0, marks OK.
- 13:52 UTC steps 1-8 written: forge_rules_test 120/0, STEPS4 (22 fights) in balance3d (20 seeds, 20 s), bots call Bran and go to a kneeling brother; VERIFY0 E1 in (touch 46/36/40, c3 strike 1.14). seedrun 180/180, play_rules 350/0, call 52/0, bran 45/0, motion 53/0, whip 89/0, marks OK.
- 13:56 UTC PLAY_API 21 written; the four areas load and run 15 s in Node with all foes awake, slab and seat slide home by hand (1.6 s); strips of the yard running.
- 13:59 UTC FOR HOST (three words, the white heat has no list yet): game/area.js:86 `['leans', 'plates', 'grates', 'flames', 'stillFires']` -> add `'heats'` · game/index.js:77 WHENS the same. Without them the anvil never glows.
  FOR WEST (world/forge.js, forge_past only): beside `stillFires:` add `heats: now ? [] : [{ id: 'clasp', x: 1425, z: 2025, w: 150, d: 90, y: 0, when: 'done:ev6_smith', flag: 'p4_clasp_set' }],` and line 228 `['parts', 'leans', 'flames', 'stillFires']` -> add `'heats'`.
- 14:10 UTC. LOOKED (strips of 0.1-0.2 s, lab2 yard, real things in the hands): the seam and the slit are bright from the first third of the wind-up, black before it; black and glowing blow look different (white sparks, no give / orange sparks). Kneel is quiet and long enough. FOUND AND MENDED: the blow counted 0.05-0.1 s before the picture's stroke (Rolf's point still at his hip, the smith's hammer over his head when the hunter reeled): new field `snap` in the attack row (motion.js warpAttackPO starts the stroke so much earlier), 0.08 for the brothers and the smith's hammer, 0.06 for the stamp. Seen again: point and hammer are at him at the tick. VERIFY0 E3 in (ram 1.6, +6 % a ray, held walk +15 a ray); bran_rules' wall line now asks 1.2 of the ram. seedrun 180/180, play_rules 350, call_rules 52, bran_rules 45, forge_rules 120, motion 53, whip 89, marks OK.
- For CAST-FX: the smith's chain and the red lane of the hook are not drawn yet (only the hook in his hand and a red glow at the hunter's foot); fields: e.hook = 'tell' | 'haul' | 'held' | 'floor' ... (PLAY_API 21.4).
- 14:27 UTC. VERIFY0 E4 in. difficulty.js: a forge row is not shortened under 0.45 s on a red night. Last proof after the last edit: seedrun 180/180, play_rules 350/0, call_rules 52/0, bran_rules 45/0, forge_rules 120/0, motion 53/0, whip 89/0, marks OK. logs/tune.md written. No browser of mine is running.

## REPORT
IRON-RULES, piece 4 round 1, 13:32 to 14:28 UTC.

STEPS
- First ten minutes DONE: kinds ember_knight, chain_smith, plain gareth (registerKind; 5,200 health, never strikes); the ally is cleared by a fall.
- 1 IRON DONE. 2 RELIEF DONE. 3 SIX MANNERS DONE (twins' cover and coals too). 4 CHAIN SMITH DONE. 5 LEANS, PLATES, STILL FIRE, HEAT DONE in the rules; the anvil's heat has no list row yet (edits below). 6 BRAN'S LEVELS DONE. 7 HOOKS FOR THE CAPTAIN DONE, one test each. 8 METER DONE (STEPS4, 22 groups).
- VERIFY0 E1 (Bran's blows touch), E3 (ram 1.6, +6 % a ray, held walk +15 a ray) and E4 (his landing blow; I did not look at it again) are in.

MEASURES
- play_seedrun --against seedrun_ch1.json: 180 of 180 equal, last run after the last edit.
- play_rules_test 350/0; call_rules_test 52/0; bran_rules_test 45/0; forge_rules_test (new; --expose-gc adds the garbage line) 120/0, with 1,000 blows on each foe in each state and an answer to every one; play_motion_check 53/0.
- whip_check 89/0, marks_check OK, 19 places: also after the last edit. bran_fit all within 6 px.
- balance3d --piece 4 --mode fights --seeds 20, also --diff story and red: 95 to 100 % won, red road 90 % (story and red ran before the last small edit of the red wind-ups). Most fights are SHORTER than the sheet's aims (gate 19 s for 45, twins 19 for 28, two smiths 14 for 26, chain of 1697 22 for 55). Nothing turned; table in logs/tune.md.
- Bran played against light foes, 40 seeds: 3 soldiers 8 s (the hunter 7), 5 soldiers 12 s (8).

LOOKED AT (strips in the lab yard, brothers with their things, figure about 180 px; six frames of the real forge at game size)
- The seam is seen: black before, slit and seams bright from the first third of the wind-up. He feels heavy, not slow.
- Black and glowing blows differ a little (grey or orange sparks); it needs the sound and effect of ironHit and glowHit.
- FOUND AND MENDED: the blow counted 0.05 to 0.1 s before the picture's stroke. New field `snap` in attack rows; halberd and hammer now touch at the hit.
- Kneel and relief are quiet and readable. The hook is NOT readable yet: no chain and no red line is drawn.
- Real forge_now: twins and Bern fought, no page error.

DEPARTURES
- Black iron gives way by `give: 0.92` (about 14 px), not by weight.
- On a red night no forge row is shortened under 0.45 s; second blows that are shorter keep their time (Ian 0.34).
- bran_rules_test: a crush must now be 1.2 times the ram (before 1.6), as the sheet's 1.6 and 2.4 ask. call_rules_test: garbage is the least of three measures; run it without --expose-gc, or it starts without its large heap and fails by chance.

EDITS NEEDED (without them play.heat never comes and ev6_heat_1, ev6_clasp cannot happen)
- HOST src/v2/game/area.js:86 and src/v2/game/index.js:77: add 'heats' behind 'stillFires' in both lists.
- WEST src/v2/world/forge.js: beside `stillFires:` add `heats: now ? [] : [{ id: 'clasp', x: 1425, z: 2025, w: 150, d: 90, y: 0, when: 'done:ev6_smith', flag: 'p4_clasp_set' }],` and in line 229 add 'heats' behind 'stillFires'.
- CAST-FX: chain and red lane from event `hook`; sparks for ironHit and glowHit. SOUND: the same three.

CONTRACT (docs/v2/PLAY_API.md section 21)
- sim.mv { leans, plates, grates, flames, still, heat } or null. Calls: setReliefs, setCallLevel('bran', n), setWhen(id, conds), setHeat, relief, toPost.
- Events: ironHit, glowHit { id, glow, low }; backToPost; relief { id, n }; lean; plates; plateShut; thaw; heat { id, n }; hook.
- GARETH may answer in his row: armor, floor, onGuard, onHurt, onHaul, onWall, onFall, tick, again, give, snap; tickIron and heatUp are exported.

STILL NOT GOOD
- Most fights too short and mild; Bran slow against many light foes; the picture of the hook.
NOT MEASURED
- Phone frame time; a played chapter with the anvil; strips at 80 px (seen at about 180 px and at game size); Loren, Markus and the smith in the real forge.

주인께:
검은 갑옷의 기사들은 이제 공격하기 직전에 틈새가 붉게 달아오르고, 그때 때리면 훨씬 크게 다칩니다.
쓰러진 기사는 죽지 않고 무릎을 꿇으며, 브란을 옆에 부르면 임무를 넘기고 편히 쉬게 됩니다.
아직 사슬 대장장이가 던지는 사슬이 화면에 그려지지 않고 싸움이 계획보다 빨리 끝나서, 다음 차례에 고쳐야 합니다.
