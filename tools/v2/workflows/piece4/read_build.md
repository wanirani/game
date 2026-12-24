# READER: BUILD. docs/v2/PIECE4.md (12:47 UTC), PIECE4_OWNER.md, gen_requests.json. Read 2026-12-24, 12:48-12:52 UTC
Read in the code, no game run. `piece2_sheet_check --piece 4` says OK on every line: none of what follows is seen by it. [reasoned] = follows from the code, not played.

1. DEAD END IN X1. §9 exits `west_past/to_forge` ("locked": null, no shutIf). The slab carries in both nights at once, so after `ev6_slab` he can walk over it in 1697 and down the stair. In `forge_past` the stair up is shut (`!p4_clasp_set`), the hub bell too, the map obeys the same row (10.1), and `ev6_side_past` waits for `done:ev6_gate_clear`, which only tonight gives. Nothing starts, nothing lets him out, a fall keeps him there. [reasoned]
   CHANGE: `"shutIf": [["!done:ev6_gate_clear"]], "says": "stair_wait"`; toast `stair_wait`: 「오늘 밤의 요새를 먼저 살펴봐야 합니다.」 And a line in story_walk4: from every reached state at least one way on.

2. X3 CAN START BEFORE X2 IS OVER. `ev6_chain_talk` asks only `p4_clasp_set`, `!p4_chain_cut`. After the clasp one step out of `furnace` and back starts the chain scene: Bran not met, 롤프, twins and 베른 standing. Then `ev6_rail` (`!p4_chain_cut`) never wakes `post_bern`: his plate never turns, the strokes never reach 0, and `ev6_loan` makes him Bran without `p4_bran_free`. [reasoned]
   CHANGE: add `p4_bern_sent` to `ev6_chain_talk`; add `p4_bran_free` and `p4_bern_sent` to `ev6_loan`; drop `!p4_chain_cut` from `ev6_rail`.

3. THE HOLD CAN BE LOST. `ev6_chain` sets `p4_chain_cut`; `ev6_let_go` is a sequence of its own (8 s of film). run.js save() returns the state before the running sequence: a phone put away during the film keeps chain cut, pot not shown. `ev6_chain` is done, both ways out are shut by `!done:ev6_let_go`. §11.3 gives two different cures (hold again / host starts let_go) and no beat does either.
   CHANGE: last steps of `ev6_chain`: `['hold', ...], ['run', 'ev6_let_go']`; `p4_chain_cut` is set in `ev6_let_go`; it has no listener (`play.letGo` only ends the hold). §11.3: "before `done:ev6_let_go` always three waves again". Then the bad state does not exist.

4. THE CUT VERSION HAS NO SWITCH. §12: suns `cut_1`..`cut_3` "only while `can:playAs` is false". `cans.playAs` is TRUE since piece 2 (storyhost.js:55, :64: Sera), and an area knows flags, not `can:`. The cut branch would never be taken. The suns stand between the vents, where there is no fire: Bran shelters nobody.
   CHANGE: a new word `can:playAs.bran` (false until round 4) in `ev6_loan`, `ev6_loren`, `ev6_markus`, `ev6_corridor_end`, `ev6_handover`; FOUR suns AT the vents, in `suns` of §9 with `off` set by the scene (ally.js reads `m.off`); write the beats of the cut path as a table of §12: today nobody knows who wakes 로렌 and what `play.relief` looks like there.

5. LEVELS AND LIST OF CALLERS OVERWRITE SERA. run.js:364-365: `caller` replaces, `callLevel` is ONE number, and in the rules it is Sera's (`TUNE.callLevels`); piece 2 leaves it at 3. `callLevel 1` in `ev6_bran_seat` throws her back from 250 px / 7 s to 190 / 5. Bran's three levels have no reader: ally.js has constants (stay 4, rest 5, wave 180).
   CHANGE: 10.2: `['caller', 'sera+bran']` (ally.js takes that word, no new code); new step `['callLevel', n, 'bran']` -> `state.callLvs.bran`, written only when touched; two words = as today; 10.3: ally.js reads stay, rest, wave from a table by level. Owner: STORY and IRON-RULES, round 1.

6. TWO 롤프. `post_rolf` is never dead, so the night's memory (index.js `_keepNight`) forgets him; coming back from X2 the area is rebuilt, `_stirred()` (storyhost.js) wakes every group of a finished sequence by sight, and `rolf_again` stands on the same spot. Nor does the sheet say what draws an empty armour at a post (no row in `parts`).
   CHANGE: §5.5 gets a column "stands when": `post_rolf` `!p4_seat_stone`, `rolf_again` `p4_seat_stone & !p4_rolf_sent`, the other five `!p4_*_sent`; `ev6_rolf` gets `!p4_seat_stone`; `parts` gets six rows `empty_<id>` (IRON's armour stand, move none, flag `p4_<id>_sent`).

7. `group.clear` FOR ONE WHO KNEELS IS NOT A CONTRACT. It comes only from a kill (run.js `enemy.kill`; index.js:972). Relief and "turns back to his post" are not deaths.
   CHANGE 10.3: relieved = `state 'dead'`, `e.empty = true`, no death picture, event `kill` as usual (then memory, groupLeft and clear work as built); before `p4_bran_free` the kind sends `play.backToPost { id }` and `ev6_rolf_up` listens to that.

8. PRICE OF A RELIEF: §5.2 "costs a cell", ally.js: free beside a kneeling man. With an empty gauge and one brother left (kneels 8 s, rises with a third) the sheet's price can go round and round. CHANGE §5.2 and §7.1: free, no rest, as built.

9. FOES THAT GO FOR SOMEBODY ELSE. `gate_rush` ("2 of 12 always at Bran"), the smith ("a foe that reaches him stops him"), Osvin at the rope. The rules know the hunter and `sim.ally` only; no lane has it.
   CHANGE 10.3: `sim.guests [{ id, x, z, r, on }]`, spawn field `goes: '<id>'`: walks there, strikes without damage, event `guest { id }`, turns to the hunter when struck; no guest can fall. Owner IRON-RULES. Fallback: all go for the hunter, the smith's clock waits while one is within 120 of him.

10. THE SLAB SLIDES ALONG THE DITCH. `leans.slab` axis "x+", run 300; the ditch lies z 2400-2700 and the slab x 700-860. CHANGE: axis "z+", start z 2090-2390, run 310; `slab.near` and Osvin's place then stand south of it.

11. THROWING GARETH BACK is built otherwise: bran.js: a press of 「공격」, or 1.2 s of holding. Sheet: stick forward 0.8 s. CHANGE §6 ① to the built one; tip `bran_push`: 「돌진을 「막기」로 받고 「공격」으로 밀쳐 내세요.」

12. `duo.js` LANDS holds ONE row an area with ONE `until`; `forge_now` needs two (corridor until `p4_corridor_out`, arena until `p4_gareth_knelt`). With one row a load in part III begins as the hunter. CHANGE 10.4: a list of rows, the first whose `from` stands and `until` does not (`from`: `p4_hammer_lent` / `done:ev6_handover`).

13. FLAMES CONTRACT without numbers for the hit: rows of §9 have no x0, x1, depth, damage, push, no word on the shelter behind the called Bran. CHANGE 10.1/10.3: `x0 2700, x1 3100, d 120, dmg 14, push 60`; sheltered = box 110 wide, 200 long behind a planted shield; on Bran's held guard `gustPassed()` (exists).

14. NOBODY OWNS sim.js AND gareth.js IN ROUNDS 3 AND 4, though the hold, the cut corridor (3), part III played and the swap (4) need them. CHANGE: HOLD owns sim.js in 3; BRAN-SWAP owns sim.js and gareth.js in 4, DAWN keeps bran.js.

15. IRON-RULES IS TWO LANES: two kinds, six manners, relief, iron, leans, plates, grates, flames, white heat, strokes, guests, 21 groups in the meter. [estimate: twice any other lane]. CHANGE: round 1 iron, two kinds, relief, leans, plates, white heat (all that round 2 walks through); grates, flames, strokes, guests to round 2 beside GARETH, who then does not own sim.js alone: one-line hooks by report.

16. NO MENDING BEFORE APP 1. Over 40 % of piece 2 went into repairs after "finished" (ground_build §6). CHANGE: half a round after round 3: touch bot on foot, every fight saved, loaded and lost in its middle, a stranger ranks twelve pictures.

17. GENERATION LIST IS BEHIND. The ledger stands at 184.0 (12:50) and already holds firepot (9.5), furnace (9.75), the six weapons (3) and both busts (1): 23.25 to strike, or somebody buys twice. IRON has built `greatscales` by code: strike the balance (9.5). Left: about 46.5 with the allowance of 20; 184 + 46.5 + 40 kept = 270.5 of 360. The sum of the file itself is right (79.25). Nothing is missing.

18. DEAD BUTTON 「닻종」: `anchor.forge` before `p4_gareth_sent` (1697, X2 and X3) and after `p4_forge_rung` has a listener that does not match: `hears()` then keeps the scene's own line back, a press does nothing. CHANGE: beat `ev6_anchor_dull`, not once, `!p4_gareth_sent`: toast `anchor_mute`; hot spot off after `p4_forge_rung`. `ev6_anchor_cross` must be "not once": who leaves by the hub bell in the middle finds it dead.

19. SMALL. `roster_plates` is one part with six flags: all plates turn at the first relief (live.js flagOn = OR): six parts. `scale_e` stands in `plates`, has no row. `oath_answer` needs `done:` to appear, areas know flags only: say showActor / hideActor. Grates z 590-830 lie outside the box of `sidegate` (100-500): widen the section. Three grates and three stretches: say the passage is 300 wide, or "one lane free" cannot be checked.

SOUND: no id collides (257 checked); every flag has setter and reader; quiet flags: none rebuilds an area in the middle of a moment (`p4_open` after the talk, `p4_bran_joined` is overtaken by gotoArea). No two lanes of one round name the same file. Budgets hold on paper: Gareth 25,178 + Bran 22,771 + hunter 19,722 + helm, axe, shield = about 79,000 beside 46,000 of room (limit 290,000). Save: 25 flags and 87 names, about 2 KB more. [estimate]
LONGER THAN PLANNED: IRON-RULES, the hold with its film, FORGE-B (three rooms, the arena, cut suns), part III played.

MUST SURVIVE: (1) problem met tonight first, four deeds, each with one flag and one part; (2) the cut captain fight built first and always kept; (3) §2.2 sign, answer, trace and a proof named for every lane of §12.
FIT TO BUILD FROM: no, not before 1-7 are in the sheet; with them yes (they are lines, not a new design), and WEST could start today with 1 and 10.
