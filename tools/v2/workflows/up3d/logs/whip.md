22:06 WHIP lane start. Baseline on HEAD 55d6664: whip_check 82/0, play_rules 206/0, fuzz 23/0, hop_check ALL OK, hookpress caught 98.8/99.1 knocked 0, rollpress PASS, same ALL OK
22:13 H1 put-back in the air: collide.js wayOutS + sim.js _wayOut; new tool play_putback.mjs: 157,193 hops, put back in the air 40 -> 0, at rest inside 0; rules 206/0
22:17 H1 done: rules 208/0, hop_check ALL OK (puts 6 -> 0, nooks same), fuzz 23/0, docs PLAY_API 14
22:18 new tool play_presses.mjs: table = no press <= 0.15 s early lost (nearest loss 12 ticks); mash baseline: attack+roll toward him 68-75 % of plain combo, at rest 78-119 %
22:21 MASH rule in (sim.js rollN/_inReach, tune rollChain 1.2 rollCut 0.5): attack+roll 68-73 -> 85-98 % of plain combo, sweeps 14 -> 5 in 10 s, untouchable 53 -> 38 %; rules 211/0, docs 1.1. NEXT: page checks
