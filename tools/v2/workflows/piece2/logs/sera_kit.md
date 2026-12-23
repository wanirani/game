# SERA-KIT log (round 4, box 12:35 to 14:15 UTC, 2026-12-23)
- 12:37 started; read the brief, round4_edits, verify3_worst.
- 12:37 all read; base of play_seedrun written from the tree as found (/dev/shm/sera/base.json). redK 0.9 on lash and drain is already in the tree: to be measured only.
- PLAN: heroes.js (kit = data + hands(sim,dt,inp) filter), sim.js 3 places: constructor/methods, update line, _startMove.
- 12:41 heroes.js written (KITS, setHero, swapHero, hands: dome, third blow, noBell, bind), SERA_MOVES in moves.js, 3 places in sim.js (constructor 1 word, update 1 line + 1 condition, _startMove 1 line); play_seedrun --against: 180 of 180 equal
- 12:46 chapel as Sera measured in the real place (balance3d --piece 2 --fights chapel_sera, new row; model players get a hand for the dome)
- 12:46 steps 3 and 4 by numbers: chapel as Sera 60 s (usual) 93 s (beginner), 0 falls in 300 tries, three difficulties; bind by the bot 60 of 60, 11.3 to 13.9 s, 0 falls, the hunter's ground kept 60 of 60 (seraBot in play_bot.mjs)
- 12:50 rules test 300 lines, 18 new for Sera; whip_check 82/82, play_motion_check 53/53; bride on red with redK 0.9 (240 seeds): beginner 12.5 falls (15.6), 70 % send her (52 %)
- 12:52 play_alloc: level with the tree before (fight 1262-1279 against 1359-1383 bytes a tick)
- 12:52 staff installed (w_lantern_staff.glb 130 KB, 3776 triangles, ship_add), body3d_check --only sera (17 rows) and view rows 'serahero:'; first numbers: 5 aims missed by little
