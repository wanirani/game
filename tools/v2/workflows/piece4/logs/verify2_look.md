# VERIFY 2, LOOK. Log (frozen copy verify2_tree; start 17:17 UTC, load 7).
- 17:22 chapter5_beats rows 1-51 on the frozen copy, a picture of every page (--shots 1): 45 rows, missing 0, page errors 0. Pictures /tmp/claude-0/v4/verify2/look/bs1..bs4.jpg.

- **V1 (WRONG, HOLD / STAGE: src/v2/game/stagecam.js) BRAN LETS GO OF THE GATE TO CHAT.** `ev6_gate_clear`: the fight at the gate is over, the hunter stands more than 240 px from him (the usual case), and Bran is suddenly beside him, upright, shield and hammer in his hands, the gate held by nobody, saying 「받칠 돌 하나만 있으면….」. It takes the reason away from the whole next exchange (the stone). Picture: look/beats/031_ev6_gate_clear_052.png. Cause: `_bringBran` says "nor before he is free" in its comment and does not ask for it; since the forge has `waits`, `p.waits` is true from the start. Edit, tried in a scratch copy (he hangs under the gate on all four pages, look/bt.jpg):
  src/v2/game/stagecam.js, _bringBran OLD: `p = sc.people.byId('bran'), A = sc.sim.ally; if (p === null || p.waits !== true ||`
  NEW: `p = sc.people.byId('bran'), A = sc.sim.ally; if (p === null || p.waits !== true || !sc._flagFn('p4_bran_free') ||`
