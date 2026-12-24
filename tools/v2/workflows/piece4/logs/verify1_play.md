# VERIFY 1 PLAY log
- 14:46 UTC start. Frozen tree 4f07106. Briefs, sheet, logs of round 1 read; Node proofs running.

## FINDINGS AND EXACT EDITS (worst first inside each class; new ones are added as they come)
- **P1 (WRONG) FORGE-A, src/v2/world/west.js: THE DITCH CAN BE JUMPED TONIGHT.** A jump from the lip with TWO rolls in the air (press 1 about 0.15 s after the jump, press 2 0.3 s later, as soon as rolling is allowed again) carries 365 of 360. Real Sim, `west_now` {}: 34 of 3,960 jumps land beyond; a random hand with all buttons 16 of 110,000. world_gorge_test only tries ONE roll (303). Who gets over has the forge without the slab: no ev6_yard_now, the two smiths never wake, X1 is skipped. (The gorge of chapter 4 holds: 236 of 270 with two rolls.)
  Edit, before the line `  if (over) add('ditch', { t: 'floor', x: SL.x, z: SL.z + SL.run, ...`:
  `  if (now && !over) add('ditch', shut(-60, ZF - 4, 1620, 8));   // a jump with two rolls in the air carries 365 of 360: the far lip is shut until the slab lies`
  Tried in a copy: 0 of 3,960 land beyond, world_gorge_test all ok, with the slab he walks over as before (the wall is only there tonight without the flag; that night the stair is shut anyway).
  And in tools/v2/world_gorge_test.mjs (ditch loop) a second roll: the `roll` list alone does not see it.
