# SERA-KIT log (round 4, box 12:35 to 14:15 UTC, 2026-12-23)
- 12:37 started; read the brief, round4_edits, verify3_worst.
- 12:40 all read; base of play_seedrun written from the tree as found (/dev/shm/sera/base.json). redK 0.9 on lash and drain is already in the tree: to be measured only.
- PLAN: heroes.js (kit = data + hands(sim,dt,inp) filter), sim.js 3 places: constructor/methods, update line, _startMove.
- 12:43 heroes.js written (KITS, setHero, swapHero, hands: dome, third blow, noBell, bind), SERA_MOVES in moves.js, 3 places in sim.js (constructor 1 word, update 1 line + 1 condition, _startMove 1 line); play_seedrun --against: 180 of 180 equal
- 12:52 chapel as Sera measured in the real place (balance3d --piece 2 --fights chapel_sera, new row; model players get a hand for the dome)
