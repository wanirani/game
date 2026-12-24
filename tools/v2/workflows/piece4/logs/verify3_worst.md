VERDICT: YES WITH THE LIST. No blocker, no crash, the chapter can be played on foot from card to card; the ten below (0 to 9) must go before the owner sees it.

VERIFY 3, PART A, joined by LOOK from verify3_look.md (W, U, E) and verify3_play.md (P). Tree checked: frozen copy of aecfc96. Whole texts, causes and edits stand there under the same letters.
READY-MADE: `verify3_look.patch` in this folder (14 files of src/v2; made against aecfc96, on that tree `patch -p2 --dry-run < tools/v2/workflows/piece4/logs/verify3_look.patch`, then without `--dry-run`). It holds every LOOK edit marked (patch). **20:09: the live tree is being mended while I write and already carries many of these edits, some in its own words (P0, P1, P2, P4, W1, W3 to W9, U1, the word): so do NOT apply the patch as a whole there, take only what is missing. Not found in src/v2 at 20:09: E1 (magic.js 125), U7 and U11 (forgefx.js), P3a. The line `A.state === 'go'` in the live stagecam.js 277 does no harm but does not mend W2.** Checked with it: whole chapter driven through with it and PLAY's two files together (20:05; 79 rows): missing 0, failed 0, page errors 0; story_check 4 0 errors, play_rules 351, bran_rules 45, forge_rules 176. PLAY's two edits are not in the patch: whole files /tmp/claude-0/v4/verify3a/guests_new.js and lightables_new.js. By a diff at 19:57 the live tree already carries both edits. With guests_new.js one row of forge_rules_test ("goes: two of the three …", counts 6 blows and wants more) fails until its number is changed.
Everything was seen at least twice unless "once" stands there.

## THE TEN, 0 to 9 (no BLOCKER; all WRONG)
0. **P0 · PLACES** (added by PLAY 20:09, found after the joining; goes before all others) · The last stand at the door in 1697 has 2 foes instead of 7: five of the six plague dead stand on the very spots where the dead of the chain stood, and the night takes them for fallen (index.js 701, kind@x,z). forge.js 139: x 950 -> 956, x 2040 -> 2034; the same once at forge.js 125: [950, 330] -> [956, 330]. Tried: node fx_keys: 6 double keys -> 0. Whole text: verify3_play.md P0.
1. **P2 · RULES** · Sera's light opens the fog only from its middle: from the outer thirds of the road (x 350–520, 980–1150) the cell is paid and the wall stays. First steps of the chapter, and in the fight before the village one is drawn just there. lightables.js 147.
2. **P1 · RULES** · The last foe of the chain walks INTO the smith and is hidden in him: 「남은 적 1」, the mark sits on the smith, the fight stands still (3 of 5). guests.js 15 and `visitN`; put the smith of forge_rules_test at 1388,2092.
3. **W7 + W8 · STORY (and LOOK, index.js 1463)** (patch) · The chapter's own picture: the opened fire-pot is see-through and holds no coals; the burning chain is gone as soon as the pot opens, the smith stands free and is not there a cut later.
4. **W6 · LOOK** (patch) · The bared captain speaks all six pages with his back to us (4 of 5 runs). stagecam.js `_bringBran`.
5. **W9 · STORY** (patch) · The shield under the axe is never shown: row 73 asks for a film that does not exist. After the patch PLAY should fight on from there once with the bots.
6. **W1 · RULES** (patch: cast, shadows, hands, index, films4) · Bran holds the hammer from the first minute; the hunter then "lends" it to him.
7. **P3 · STORY** · Two goals ask for what has just been done: after the lower bell 「난간 아래 종에서 그 밤으로 간다」 stands in that very night (one rings oneself home again); 「지하 대장간으로 내려간다」 inside the forge. p4_events.js, two rows `ev6_chain_there`/`ev6_chain_away` and one step.
8. **W5 + U4 · PLACES and STORY** (stones in the patch, words not) · The cart with the bridge stones is a hay wagon, and the carter speaks of a horse that is not there. Words: 「여기요! 수레를 두고는 못 갑니다!」 · 「이제야 숨을 돌립니다. 고맙습니다, 나리.」
9. **W4 · STORY** (patch) · First talk with Bran: the shield lies flat over his knees, he looks like a man at a table.

## THE REST
WRONG
10. **W3 · PLACES** (patch) · After the three blows the collar on the anvil is a grey box with two slots, not the copper clasp.
11. **P4 · STORY** · The anchor bell of 1697 says 「그 밤이 먼저입니다」 in that night. p4_events.js 486, 489.
12. **W2 · STORY, OPEN, no edit** · Relief of Dit: 「디트. 형을 따라가시오. 교대요.」 is said while Bran is not there (3 whole quick runs; in 3 short runs and the slow run he was there). Hunter then at 2012,488, his place in the scale room. Cause not found; two edits tried and taken out again.
UGLY
13. **U11 · LOOK** (patch) · Bran's great blow: six yellow outlines instead of shields (one of the three worst pictures, with 3 and 4). Blue fields and sun now; from the side still a bundle of spears: open.
14. **E1 · LOOK** (patch) · The last knell burns the picture white for 0.9 s (12–23 % pure white, 53–89 % burnt out) over the captain's last breath.
15. **U1 · LOOK** (patch) · A quick reader looks at the hunter while the other speaks.
16. **U7 · LOOK** (patch) · The star of the open collar covers the captain's head while he speaks.
17. **U2 · STORY** (patch) · 「열렸소! 지금이오!」 shows Bran alone. With the captain nearer than 460 px all three are in the picture; farther off one sees the captain with his open collar while Bran calls.
18. **U3 · STORY** (patch) · Relief of Markus: the kneeling brother hidden behind Bran.
19. **U5 · STORY** (patch) · Rolf's two pages: a torch burns on the hunter's head.
20. **U6 · STORY** (patch) · Alberto reads a line without a book.
21. **U8 · STORY** (patch) · Second picture of `last_stroke`: the great anvil is torn open.
22. **Word · STORY** · 「하얗게 단 쇠를 세 번 친다」 -> 「하얗게 달아오른 쇠를 세 번 친다」.
23. **P5 · RULES, note** · Captain on 보통: a beginner wins 20 % of single tries (이야기 80 %), usual hand 100 % in 160 s (aim 170–210): hard, not unfair. Dull because over too soon: the anvil dead, bats of the gap, Rolf, side dead, yard. Too long: Loren 39 s, armour on the stair 45 s (both once).
24. **NIT, LOOK/PLACES** · second picture of `asleep` (small hunter, bare wall) · the hearth's pot three times the size of "the same pot" in his hands · anvil across the captain's first picture · armour legs behind Osvin in ev6_answer · Elise not at the table · Sera grey in ev6_road_dead · the captain's body shaven, his portrait bearded · on phone2 the wedge 세라 lies over the pause button · the seven marks about 9 px.
Withdrawn: U9 (place name over the smith: only the tool).

## WHAT MAIN ASKED
(1) Card to card without being stuck: yes on foot (falls 6, one help, at number 1), but 1, 2 and 7 (and 0: the last stand is over before it begins) can each hold or mislead a first player. (2) Unfair: nothing; dull: see 23. (3) "Why is that so odd?": 3, 4, 6, 8, 9, 10, 13. The owner's four sentences: no floating body, no blow without an answer; light over a figure only in 14 and 16.
CLOCK: 45 min for a bot that taps all talk away, about 70 to 80 with reading and detours (an estimate); aim 90.
HOLD: seven thumbs, never the cut without the pot. OLD SAVES: 9 of 15 opened, all well; the three of apk15 and one of apk14 not (11 of 15 well by 20:07).
TWELVE PICTURES for part B: /tmp/claude-0/v4/verify3a/twelve (01–12 before and after). Best: the hold (06), the gate (03), Rolf's relief (05). Worst: the pot (07), the wall (08), the captain from behind (10).
SHOW THE OWNER FIRST: the hold on the burning chain, rows 63 to 66.
NOT TESTED: a real thumb and device, sound, frame rate, other branches (16 of 95 rows), the fight after the new film.
