# READER, side PLAY - findings on docs/v2/PIECE4.md (md5 e9b29836, read 2026-12-24 12:48-12:55 UTC)
Read whole: sheet, owner page, frame, outline_play; in part: digests, gen_requests. Checked in play/ally.js, bran.js, sim.js, tune.js, ui/dialog.js. "Measured" = the real Sim in Node, a two-floor yard, 306 mixes of run, jump, roll per gap. "Estimate" = by hand. Nothing was played.

**1. X3 can begin before Bran is free (§8.1 row 51).** `ev6_chain_talk` asks only `p4_clasp_set, !p4_chain_cut`. After the clasp he is in that very hall: up the stair, one step back down, and the chain scene starts. Then `ev6_rail` (`!p4_chain_cut`) never runs, 베른 never wakes, his plate never turns, and the hammer can be lent before the first relief. -> add `p4_bern_sent` to `ev6_chain_talk`; add `p4_bran_free, p4_bern_sent` to `ev6_breathes` and `ev6_loan`.

**2. A trap after the slab (§9 exits, `west_past/to_forge`).** It has no `shutIf`. When the slab lies in 1697 he can walk over it and down. In `forge_past` both ways out are shut by `!p4_clasp_set`, and `ev6_side_past` waits for `done:ev6_gate_clear`, which he has not. If the seat can be leaned already (the lean row has no condition), Bran's gate scene is lost, `ev6_gate_clear` never comes, and tonight's hub bell stays shut for good. -> `shutIf: [["!done:ev6_gate_clear"]]`, says `fort_later` 「아직 이 문으로 내려갈 때가 아닙니다.」; lean `seat` gets `when: done:ev6_side_clear`, lean `slab` `when: done:ev6_slab_ready`.

**3. Three edges do not hold (§4.1, 4.2).** Measured: jump + air roll crosses the 300 ditch into the screen (7 of 306 tries, furthest 302; at 340 none). Sideways the 300 hole up to the rail at +60 is crossed in 44 of 306 (furthest 387; at 380 none). A 90 ledge is climbed by a plain jump (272 of 306); 125 is not. So before Bran he can reach the rail and skip R3 and R4. Also a plate cannot run DOWN from +60 and end 90 above the hub. -> ditch 360 (z 2370-2730), slab to match; rail floor +150, plate ends at +140; hole 440, or an unseen barrier until `p4_chain_cut` as at the convent's gorge (AREA_FORMAT:421); check the ring's landing (hook reach 330) again. The `reach.js` line must include the roll.

**4. The heart scene fights the thumb (rows 54-55, §10.4).** Words are turned by a PRESS of attack (ui/dialog.js:131); here attack is HELD and letting go ends the scene. He arrives hammering attack: the first release opens the pot before 「손자가 생기거든…」, or the held thumb leaves the words standing. -> contract: in `hold` the lines turn by themselves (about 1.8 s a page); presses from before the scene are dropped; a release counts only after 「…뭐라고 했소? 종이 울려서.」, earlier the whip only slips a hand's breadth and he may press again; only then does the button become the fire-pot and `let_go` appear; the 6 s start there.

**5. The splendid power comes at minute 286 of 300 (N9).** The owner: 「화려한 필살기는 나중에 습득하는거야?」. Four gusts and one block already fill the five rays in the corridor, so the button burns there unexplained, or he spends it by chance. -> teach it at the END OF THE CORRIDOR: the last fire does not stop, on the shield it gives a ray a second, 6 skeletons stand in it, lesson `dawn_wall`, the wall of six shields drives the fire home, then the valve. `ev6_dawn` on `fire.end`. In Gareth's third charge it is the second time, without a lesson. outline_play had this.

**6. Bran's lessons stand in the wrong order (rows 58-59).** The five skeletons in a row "ride the shield" at 271, but `bran_ram` comes at 272, on a spearman who charges. The hold-and-throw is taught nowhere before Gareth. -> `bran_ram` to `ev6_voice_1`; at 로렌 the charge is met and thrown back with `bran_push` (his run gets `charge: true`). Then the boss asks only what the corridor taught.

**7. The relief changes its button without a word.** For twenty minutes it is 「방패」 (skill); as Bran the same thumb plants the shield and 로렌 rises after 8 s, because the relief is the bell button; none of the 16 lessons says so. -> beside a kneeling brother Bran's skill button also relieves and shows 「교대」; a line in `KITS.bran`.

**8. Gareth looks as if blows did nothing (§6).** Shut 45 %, a dull sound, and a bar that STOPS at 60 % and 25 %: the owner's complaint 「적이 전혀 타격을 안받는데」 in its purest form. And the taught answer to `chop`, "strike him at the stuck axe", is paid 45 % too. -> stuck axe, and the knee after a hauled chain: 100 %; every third blow on shut iron: sparks, plates jump, half a step back; at the stop the bar's lock shakes and cracks with each blow, after six he charges at once, with the lane. Write his answer to a blow into §6 as §5.3 does for the knights.

**9. After a fall he has no cell for the shield (§6, 7.1).** `sim.js:118` starts the new life with 0 cells; a call costs 1, about ten blows. The first charge is the fourth attack. The half suns ARE free in the built rule (ally.js `freeFor`), but the sheet says "none on a sun mark for a door"; and it says a relief costs a cell while frame and ally.js make it free. -> write: free on every half sun and at every relief; he stands up at the R6 candle with 2 cells; the first charge comes when he has a cell or a sun within 230.

**10. The push is another act than the built one (§6 III ①, `bran_push`).** Sheet and lesson: stick forward 0.8 s. bran.js: a second press of attack, or 1.2 s of holding; early release throws him. The stick does nothing. -> keep the built rule; tip 「돌진을 「막기」로 받고 「공격」을 누르면 되밀어 냅니다.」

**11. Aim of the boss too long, and at odds with its numbers.** Aim 240-300 s; the bride has 105-125 "the owner wants it brisk" (PIECE2 B11). Estimate: 5,200 health, a third of the time open, gives about 110 s for I + II and 60-90 for III. A balance lane would raise the health to meet the aim. -> aim 170-210 s, beginner 270 with falls; health stays.

**12. The cut version contradicts itself (§12, §6).** (a) At 25 % Bran says 「카엘 공, 물러나 쉬시오. 여긴 내 근무요.」 and the hunter goes on fighting. -> cut line 「카엘 공, 내 뒤에 서시오. 돌진은 내가 받겠소.」 (b) objective `walk_fire` 「방패를 들고 불길을 지난다」 for a man without a shield -> 「브란의 방패 뒤로 불길을 지난다」. (c) no lesson tells him to call Bran onto the corridor suns -> `sun_mark` again there. (d) three suns for four vents -> four. As an ending it is good: relief, oath and inn are whole.

**13. The falling grates are walked five times tonight** (to Bran, to the bell, to Bran, to 롤프, to R4): from the third time a chore. -> they stop for good with `p4_seat_stone`; the banner 「쇠문이 더는 울지 않는다」 then has a trace he feels. The grates also need their row in §2.2.

**14. The first call falls into an empty room (row 41).** `bran_call` ends with any `play.ally`; nobody is there. The best new act of the chapter is first seen doing nothing. -> after 「교대부터 하겠소.」 four skeletons come out of the coal passage: one touch, all four fall.

**15. The wheel is taught where it is useless (row 50).** After 베른's fight, and in the forge nothing asks for Sera. -> lesson at `ev6_road_dead`, with a fog bank (Sera) and the fence gap `road_gate` (Bran) in one fight.

**16. The same foe again.** 34 plague dead in six groups; five of the seven fights of 1697 are nothing else (PIECE2's P7). -> `side_corpses`: 3 skeletons + 2 bats; `forge_corpses`: 2 corpses + 1 mage behind the fire; `door_dead`: the last wave 1 grave armour in the door.

**17. Bran is played far less than the sheet says.** "Corridor 5 min": it is 1,700 px, he walks 300 px/s, its three fights are aimed at 38 s. Estimate: 1.5-2 min, with Gareth 3 min of 45, for ten acts. -> with 5 and 6 about 3 min; say the true number in §7.3, §13.2 and to the owner (question 6: 「모두 합쳐 5분쯤입니다」, once measured).

**18. Where he is lost.** `chain_to_past` 「그 밤의 대장장이에게 간다」 is the only crossing without its bell, and the way (down the sloping plate) is new. -> 「난간 아래 종에서 그 밤으로」, and one look of the camera down the plate to the bell.

## Must survive
1. The relief: kneel, breath, name, 「교대요」, a plate turns, the anvil strikes once less. 2. The open pot and the laugh. 3. The shield under the axe in the same second, and 「교대다. 가서 자라.」 on Bran's own post.

## Fit to build from?
No, not yet: 1-4 break the order of play or the heart scene and must be written in first (about an hour of sheet work); 5-12 before rounds 2 and 4; the skeleton, the pace of the four crossings and the iron rule are good.
