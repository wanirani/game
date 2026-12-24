VERDICT: YES WITH THE LIST. No blocker, no crash, the chapter can be played on foot from card to card; the first ten below must go before the owner sees it.

VERIFY 3, PART A, joined by LOOK from verify3_look.md (W, U, E) and verify3_play.md (P). Tree checked: frozen copy of aecfc96. Whole texts, causes and edits stand there under the same letters.
READY-MADE: `verify3_look.patch` in this folder (14 files of src/v2; from the root `patch -p2 --dry-run < tools/v2/workflows/piece4/logs/verify3_look.patch`, then without `--dry-run`). It holds every LOOK edit marked (patch). Checked with it: whole chapter driven through once (before the last four edits: Dit, let_go, wall/star, shield_under), those parts again after them: missing 0, page errors 0; story_check 4 0 errors, play_rules 351, bran_rules 45, forge_rules 176. PLAY's two edits are not in it: whole files /tmp/claude-0/v4/verify3a/guests_new.js and lightables_new.js. By a diff at 19:57 the live tree already carries both edits.
Everything was seen at least twice unless "once" stands there.

## THE TEN (no BLOCKER; all WRONG)
1. **P2 · RULES** · Sera's light opens the fog only from its middle: from the outer thirds of the road (x 350–520, 980–1150) the cell is paid and the wall stays. First steps of the chapter, and in the fight before the village one is drawn just there. lightables.js 147.
2. **P1 · RULES** · The last foe of the chain walks INTO the smith and is hidden in him: 「남은 적 1」, the mark sits on the smith, the fight stands still (3 of 5). guests.js 15 and `visitN`; put the smith of forge_rules_test at 1388,2092.
3. **W7 + W8 · STORY (and LOOK, index.js 1463)** (patch) · The chapter's own picture: the opened fire-pot is see-through and holds no coals; the burning chain is gone as soon as the pot opens, the smith stands free and is not there a cut later.
4. **W6 + W2 · LOOK** (patch) · The bared captain speaks all six pages with his back to us (4 of 5 runs); at the relief of Dit 「교대요」 is said by a Bran who is not there. Both in stagecam.js `_bringBran`.
5. **W9 · STORY** (patch) · The shield under the axe is never shown: row 73 asks for a film that does not exist. After the patch PLAY should fight on from there once with the bots.
6. **W1 · RULES** (patch: cast, shadows, hands, index, films4) · Bran holds the hammer from the first minute; the hunter then "lends" it to him.
7. **P3 · STORY** · Two goals ask for what has just been done: after the lower bell 「난간 아래 종에서 그 밤으로 간다」 stands in that very night (one rings oneself home again); 「지하 대장간으로 내려간다」 inside the forge. p4_events.js, two rows `ev6_chain_there`/`ev6_chain_away` and one step.
8. **W5 + U4 · PLACES and STORY** (stones in the patch, words not) · The cart with the bridge stones is a hay wagon, and the carter speaks of a horse that is not there. Words: 「여기요! 수레를 두고는 못 갑니다!」 · 「이제야 숨을 돌립니다. 고맙습니다, 나리.」
9. **W4 · STORY** (patch) · First talk with Bran: the shield lies flat over his knees, he looks like a man at a table.
10. **W3 · PLACES** (patch) · After the three blows the collar on the anvil is a grey box with two slots, not the copper clasp.

## THE REST
WRONG
11. **P4 · STORY** · The anchor bell of 1697 says 「그 밤이 먼저입니다」 in that night. p4_events.js 486, 489.
UGLY
12. **U11 · LOOK** (patch) · Bran's great blow: six yellow outlines instead of shields (one of the three worst pictures, with 3 and 4). Blue fields and sun now; from the side still a bundle of spears: open.
13. **E1 · LOOK** (patch) · The last knell burns the picture white for 0.9 s (12–23 % pure white, 53–89 % burnt out) over the captain's last breath.
14. **U1 · LOOK** (patch) · A quick reader looks at the hunter while the other speaks.
15. **U7 · LOOK** (patch) · The star of the open collar covers the captain's head while he speaks.
16. **U2 · STORY** (patch, half) · 「열렸소! 지금이오!」 shows Bran alone. Mended when the captain is nearer than 460 px; farther off the way out has not been seen.
17. **U3 · STORY** (patch) · Relief of Markus: the kneeling brother hidden behind Bran.
18. **U5 · STORY** (patch) · Rolf's two pages: a torch burns on the hunter's head.
19. **U6 · STORY** (patch) · Alberto reads a line without a book.
20. **U8 · STORY** (patch) · Second picture of `last_stroke`: the great anvil is torn open.
21. **Word · STORY** · 「하얗게 단 쇠를 세 번 친다」 -> 「하얗게 달아오른 쇠를 세 번 친다」.
22. **P5 · RULES, note** · Captain on 보통: a beginner wins 20 % of single tries (이야기 80 %), usual hand 100 % in 160 s (aim 170–210): hard, not unfair. Dull because over too soon: the anvil dead, bats of the gap, Rolf, side dead, yard. Too long: Loren 39 s, armour on the stair 45 s (both once).
23. **NIT, LOOK/PLACES** · second picture of `asleep` (small hunter, bare wall) · the hearth's pot three times the size of "the same pot" in his hands · anvil across the captain's first picture · armour legs behind Osvin in ev6_answer · Elise not at the table · Sera grey in ev6_road_dead · the captain's body shaven, his portrait bearded · on phone2 the wedge 세라 lies over the pause button · the seven marks about 9 px.
Withdrawn: U9 (place name over the smith: only the tool).

## WHAT MAIN ASKED
(1) Card to card without being stuck: yes on foot (falls 6, one help, at number 1), but 1, 2 and 7 can each hold or mislead a first player. (2) Unfair: nothing; dull: see 22. (3) "Why is that so odd?": 3, 4, 6, 8, 9, 10, 12. The owner's four sentences: no floating body, no blow without an answer; light over a figure only in 13 and 15.
CLOCK: 45 min for a bot that taps all talk away, about 70 to 80 with reading and detours (an estimate); aim 90.
HOLD: seven thumbs, never the cut without the pot. OLD SAVES: 9 of 15 opened, all well; the six of apk14 and apk15 not.
TWELVE PICTURES for part B: /tmp/claude-0/v4/verify3a/twelve (01–12 before and after). Best: the hold (06), the gate (03), Rolf's relief (05). Worst: the pot (07), the wall (08), the captain from behind (10).
SHOW THE OWNER FIRST: the hold on the burning chain, rows 63 to 66.
NOT TESTED: a real thumb and device, sound, frame rate, other branches (16 of 95 rows), the fight after the new film.
