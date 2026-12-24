# VERIFY 0 log
- 13:33 UTC start. Frozen tree /tmp/claude-0/v4/verify0_tree at 0b61597.
- 13:39 Bran by touch: 10/10 on fold_open, 9/10 on phone2 (the one miss = attack pressed 24 ticks into a hold, after the yard's soldier had been parried: he answers with blow 1, which is right). Contact slides of his feet in the running game 1-3 px in run, surge, guard walk, turn.

## EXACT EDITS, worst first (each tried in a copy of the frozen tree; the file names its lane)
E1 (IRON-RULES, src/v2/play) BRAN'S BLOWS LAND IN THE AIR, his third stops at chest height. Measured in the game: at the tick of hit his hammer's head stands 52 px, the shield's face 32 px before him, but he steps only up to 0.62 of the rule's reach
   (60 and 52 px from the foe's skin): 10 to 20 px of air between. And blow 3: rule strikes at 0.200 s, the hammer is then 95 px over the floor and comes down 0.08 s later, so the still of 0.11 s freezes a hammer in the air while the ring is already on the floor.
   moves.js c1: `step: [0.016, 0.125, 24], str` -> `step: [0.016, 0.125, 24], touch: 46, str` · c2: `step: [0.0, 0.1, 22], str` -> `step: [0.0, 0.1, 22], touch: 36, str` · c3: `step: [0.031, 0.18, 26], str` -> `step: [0.031, 0.18, 26], touch: 40, str`
   moves.js c3: `strike: [1.05, 1.16]` -> `strike: [1.14, 1.2]`, `lead: 0.5, tail: 0.75` -> `lead: 0.59, tail: 0.71`
   sim.js _startMove: `sd = clamp(d - tgt.r - reach * 0.62, 0, TUNE.lungeMax);` -> `sd = clamp(d - tgt.r - (mv.touch ?? reach * 0.62), 0, TUNE.lungeMax);`   (nobody else has `touch`)
   Seen in strips before and after: the hammer now touches the soldier, and is down at the tick of the ring (16 px over the floor, before 95).
- 13:45 THE OLD GAME, rules: my own comparison of the tree of 12:30 (a24925c) with the frozen one, both with everything on (great blow, bell's blow, apart, bat): 300 seeds each for the hunter AND Sera, 25 s of every button against 1-4 of 14 kinds: 600 runs, no number different. seedrun 180/180, rules 350/0, motion, whip, corners, reach, story 1 and 2, sheet, tables, fonts, title_saves, ult_places, marks, verify_node: OK. folds.js is stale because `west_now`/`west_past` are being built (WEST: run node tools/v2/world_folds.mjs at the end).
