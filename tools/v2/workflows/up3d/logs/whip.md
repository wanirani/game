22:06 WHIP lane start. Baseline on HEAD 55d6664: whip_check 82/0, play_rules 206/0, fuzz 23/0, hop_check ALL OK, hookpress caught 98.8/99.1 knocked 0, rollpress PASS, same ALL OK
22:13 H1 put-back in the air: collide.js wayOutS + sim.js _wayOut; new tool play_putback.mjs: 157,193 hops, put back in the air 40 -> 0, at rest inside 0; rules 206/0
22:17 H1 done: rules 208/0, hop_check ALL OK (puts 6 -> 0, nooks same), fuzz 23/0, docs PLAY_API 14
22:18 new tool play_presses.mjs: table = no press <= 0.15 s early lost (nearest loss 12 ticks); mash baseline: attack+roll toward him 68-75 % of plain combo, at rest 78-119 %
22:21 MASH rule in (sim.js rollN/_inReach, tune rollChain 1.2 rollCut 0.5): attack+roll 68-73 -> 85-98 % of plain combo, sweeps 14 -> 5 in 10 s, untouchable 53 -> 38 %; rules 211/0, docs 1.1. NEXT: page checks
22:28 MASH final form: chord = lunge+hit at 0.05 s, later press = from 80 % of the roll (never out of the tumble); chord inside a hit window no longer loses the attack; 86-105 % of combo, sweeps 5, untouchable 28-39 %; rules 212/0
22:29 MASH: time after a blow kept through a cut roll; rules 213/0; page checks running (whip_press first)
22:34 page: whip_press ALL OK, whip_feel ALL OK
22:44 page fold_open: whip_many, owner_fix, game_walk, break_check 18/0, game_check alloc all ok (standing 6449 over shell, fight 30353 of 32768). NEXT: chapter bot, rules' garbage in area fights (play_alloc 584->1201 B/tick), owner sheet
22:50 garbage: 4 MASH fields moved from hero to Sim (fight 1300 -> 700 B/tick as before)
22:50 chapter bot clean save -> ev_ending_home: 84 rows, beats failed 0, helps 0, page errors 0
23:00 DONE: final node suite green, alloc page fight 27521 (was 30353) over shell, sheet /tmp/claude-0/v3d/owner_whip.png. Left: whip_reach's 4 coil lines (not a lash fault), bat asleep vs plunge = owner's decision, W1b hook out of a jump
