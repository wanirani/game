# LANE BALANCE, round 5 (box 23:15 to 00:45 UTC)
- 23:17 UTC started. Read common, round5, brief, tune, gareth, bran, bran_swap, verify3b.
- 23:19 balance3d.mjs: with `--cut 0` the captain's third part is now Bran's (branBot), as the story does it. New in his row: who opened the collar (Bran / stone / parry), cells at the start of III, share of the charges of I, II that found the hunter without a cell and without a sun within 230, where his health goes. gareth.js: event `clasp` says `by` (nothing else changed).
  Before any change, normal, 40 seeds, full version: beginner 55 % a try, 158 s · usual 85 %, 146 s (I 63, II 52, III 31), loses 98 % over three parts · good 95 %, 151 s. Hardest blow 11 %. Collar opened by Bran 5.3, stone 0.3, parry 0.1. 18 % of the charges find the usual player without cell or sun.
- 23:21 FOUND: the fights of chapter 5 before the captain cost the usual hand 3 to 12 % of his 200 health in 13 of 22 cases (aim 15 to 45), 0.1 falls in the chapter (aim 1 to 3). Reason: the common dead still strike for 100 health. DONE: difficulty.js WEIGHT, a factor on damage by the group of the foe (chapter 5's groups only; rows of chapters 1 and 4 are the same objects as before), sim.js startAttack passes e.group. seedrun 180/180. Being measured.
- 23:24 the model players (balance3d_players.mjs) know the three answers to the captain's charge now: a stone behind them in the lane, Bran, the parry. The meter's half suns carry `does: 'charge'` as the real hall's do.
- 23:24 FOUND in play/ally.js, both real for a player: (1) the captain at arm's length: Bran came down BEHIND the captain's back, cell gone, charge hit. (2) a charge that began more than 420 px away: Bran stepped onto the stone of the sun instead of into the lane. MENDED: he lands in the lane of him who runs (place, lane, far). "called and hit all the same" of the usual hand 0.57 -> 0.23 a fight, good 0.40 -> 0.17.
- old tree for comparisons: /dev/shm/bal (src and tools of 23:19; run its own tools there).
- 23:31 sim.js + ally.js: while somebody runs at the hunter (`runs`), a strike pressed after the press for Bran no longer takes that press back (the usual hand lost the call this way). seedrun 180 of 180, call_rules_test 53/0. "called and opened" usual 0.83 -> 1.27 a fight, good 1.30 -> 1.70. forge_rules_test: Bern's coal is 8 x WEIGHT now (188/0).
- 23:31 meter: `rest: 1` after EVERY fight of chapter 5 is not the game: rests stand at the ranch, the hub and the cooling hall only. To be corrected in STEPS4 (health carried on otherwise).
- 23:31 normal, first WEIGHT, usual hand: 9 fights still under 15 % (road 10, ghosts 12, Rolf 8, side 12, coal 6, Rolf again 10, corridor 9, Loren 10, fire 12). Next numbers go up.
- 23:33 meter rests corrected; gareth.js: III three then four blows between two charges, wallOpen 2 -> 2.6, parryOpen 1.5 -> 2.2; WEIGHT second numbers. normal, 20 seeds: every group 12-46 % (usual), falls in the chapter beginner 1.5 / usual 0.7 / good 0.3, captain usual 147 s 95 % won. Next: a little more weight on the captain and the three long holds, red and story.
- 23:40 WEIGHT third numbers, WEIGHT_RED 1.35 (red moon, chapter 5 only); p4_events.js: `candle 0` (full health) when Bran takes over at the fire (four fights, no candle). Captain at 1.15 (1.35 was too much: beginner 25 % of single tries). Captain now, 40 seeds normal: beginner 181 s with 0.55 falls, usual 152 s 0.05 falls, good 149 s; III 37-42 s (was 31). Red, 30 seeds: falls beginner 8.6, usual 3.5, good 1.0.
- 23:40 next: each way of opening the clasp ALONE (only Bran, only stones, only the parry).
- 23:41 meter option `--only stone|parry|bran` (one answer to the captain's charge). Each alone carries the fight, 24 seeds, normal, usual hand: stone 168 s, parry 151 s, Bran 155 s; falls 0.13 in all three; beginner 182-187 s, 0.6-0.75 falls. So none of the three is needed; Bran is the one the model uses most (3.3 of 4.1 openings in I and II).
- 23:47 chapter 2 measured again (piece 2, 20 seeds, usual): every fight as before the contact rule within 2 points, 0.1 falls. Brothers alone against the hunter (`--solo 1`, 40 seeds): 9-11 s each, usual loses Rolf 14, Ian 18, Dit 13, Bern 4, Loren 15, Markus 4 %.
- 23:47 tune.js `bran.hide` 0.75 (sim.js _hurt): what goes past his shield costs him a quarter less. Captain weight 1.25. All rules tests green, seedrun 180/180, gareth_soak 200 seeds ALL OK. Final tables running (60 seeds, three difficulties). Page walk by touch started: /tmp/claude-0/v4/balance/walk.
- 23:53 final weights: chain_waves 1.15, road_dead 1.1, door_dead 1.05 (they were at 48-50 %). Captain, 60 seeds, normal, until won (`--revive`): beginner falls 0: 26, 1: 24, 2: 9, 3: 1 (all within four tries, 182 s in all); usual 0: 48, 1: 12, 156 s.
- 23:53 chapter 1 with / without the great blow (20 seeds, usual): keeper elite 22 s and 85 % won / 31 s and 40 %; queen 57+33+33 s, first part 90 % won / 71+40+38 s and 35 %; corpses of the street 45 % lost / 63 %. Proposal: leave it as it is (slamMv 13).
- 23:53 page walk goes on: west road, ghosts, ranch, yard passed.
- 00:10 PAGE, whole chapter on foot by touch, Bran played, normal: card -> end card, 106 beats, helps 0, failed 0, page errors 0; 38 min of the game's clock with every talk tapped away. The words the events say: 4,005 signs on 188 pages = about 13 min at an easy pace: 51 min before detours, falls, map and shop. Under the 75-95 asked for.
- 00:10 captain by captainBot in the page: 115 s with the first numbers (he met every charge); after `due` 4 / 3 / 4: 145 s, no fall, from 72 health, after a corridor walked at 57-98 health. Seed: gareth_soak 200 ALL OK, seedrun 180/180, forge 188/0, bran 57/0, call 53/0, play 356/0, blow_check 25/25, story_check 0 errors.
- 00:10 captain weight back to 1.15 with the new `due`. Final tables running (end_*.txt).

## REPORT
REPORT, lane BALANCE, round 5 (23:16-00:25 UTC)

DONE (60 seeds, 200 health, Bran played)
- New WEIGHT in difficulty.js: damage by the foe's group, chapter 5 only; WEIGHT_RED 1.35 on top under the red moon. Usual player, normal: mean loss a fight 16 -> about 22 % (range 7-47), hardest blow 14 -> 17 %, longest time without control 0.62 s.
- Falls in the chapter, beginner/usual/good: normal 0.7/0.2/0 -> 1.2/0.2/0; red 1.8/0.5/0 -> 7.2/2.6/0.3; story 0.
- Captain, health untouched (3,800): usual 143 -> 152 s a won try. Beginner wins 48 % of single tries; 40 of 40 within three. More of his blows between charges (parts I/II/III: 4/3/4, was 3/2/2); stone opens 2.6 s (2), parry 2.2 s (1.5).
- Two real faults mended (ally.js, sim.js): called against the charge, Bran could land behind the captain or on the sun's stone, and a strike pressed after the call cancelled it. Called and struck all the same: 0.57 -> 0.27 a fight.
- Each answer alone wins (24 seeds): stone 168 s, parry 151, Bran 155.
- Bran takes a quarter less past his shield (tune.js bran.hide 0.75) and starts the corridor whole (p4_events.js, candle 0).
- Cells when part III begins: 1.5 on average; the call is free there, so he never stands without one. In I and II 12-17 % of charges find him with no cell and no sun near.
- Great blow, chapter 1, with/without (20 seeds): grave-keeper 85/40 % won, queen's first part 90/35 %. Proposal: leave slamMv 13.
- Brothers alone 9-11 s each. Chapter 2 (20 seeds): 0.1 falls, no fight out of line.
- Meter: candles only where they stand; new --only, --solo.

PROOF: seedrun 180/180, forge 188, bran 57, both on the last numbers. Before the last seven weights: play 356, call 53, blow_check 25/25, gareth_soak 200 seeds, gareth_states 28, marks and story checks, all OK. Page by touch: whole chapter with earlier numbers, corridor to captain with the last ones; 0 helps, 0 errors.

NOT GOOD
- Usual player falls 0.2 times at normal, not 1-3: against 15-45 % a fight and full candles both aims cannot hold. Good player at red 0.3, not 2-6; beginner at red falls 7 times, half of it at the captain.
- Captain 18 s short of 170; in the page the bot's counted part of the fight was 145 and 95 s in two runs, begun at 84 and 66 % of his health. Only a harder shut clasp helped (166 s); taken back, it is health by another name.
- Bran opens the clasp about 3 times in I and II, stone 0.4, parry 0.2: none is needed, but the "twice as often" aim is missed.
- Bran against 5-6 foes is slower than the hunter (11 to 8 s, 12 to 8 s; aim +20 %) and loses more against Markus (15 to 4 %) and in the last fire (15 to 7 %); less against the five and Loren.
- Under 15 %: he falls among them 7, corridor 10, Rolf 13, Loren 13, bats 14.
- Chapter length: bot 38 min with talk tapped away, plus about 13 min reading (estimate) = 51, not 75-95.

Cut version, 30 seeds, normal: falls 1.1/0.1/0.
NOT TESTED: a human hand; the last weights of the fog road and Rolf in the page.

EDITS NEEDED FROM OTHERS: none. Wish for HAND: Bran's speed against five and more.

FOR THE OWNER
브란 편의 적들이 전보다 아프게 때려서, 막거나 구르지 않으면 체력이 눈에 띄게 줄어듭니다.
대장이 달려들 때 브란을 부르면 이제 브란이 대장 앞을 제대로 막아 섭니다.
브란으로 싸우는 불길 회랑은 체력이 가득 찬 채로 시작하고, 브란은 방패를 뚫고 들어온 공격에 전보다 덜 다칩니다.
