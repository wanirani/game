VERDICT: YES WITH THE LIST. Round 2 may go on building on round 1. No blocker: the way from the first bell to the forge can be walked without help, nothing locks after a fall or a closed app, and the old chapters are unchanged. Points 2 and 2a must be in before round 3 begins (point 1 is in since 15:34).

(joined 15:34 UTC from verify1_look.md = L and verify1_play.md = P; both looked at the frozen copy of 14:43. The exact edits stand there under the same number. "in" = read in the live tree at 15:33.)

## THE TEN WORST
1. **WRONG · STORY · L13 · in, 15:34 (engine).** Osvin is gone when he speaks the sentence of the whole chapter: the stone lies, and 「새벽이 오지 않는 밤은 없다.」 comes from an empty yard. `ev6_slab` sets `p4_slab_over` before it speaks and his `when` is `!p4_slab_over`; `ev6_seat` does the same at the side gate. Four lines in src/v2/data/p4_events.js (showActor before the flag, hideActor in ev6_yard_now and ev6_smith). Seen mended at the slab; the seat only by story_check.
2. **WRONG · FORGE-A / main session (west.js) · P0 · OPEN.** The dead round the cart stand like statues when he comes from the yard, the only way he comes. `cart_near` -> `rect(60, 940, 1380, 520)`. Walked in the real rules and seen in the page before the edit.
2a. **WRONG · UI (ui/model.js) + ENGINE (game/storyhost.js) · P8 · OPEN, added 15:38.** In the fort the map shows him at the ranch, and beside the awake yard bell all bells refuse: from the fort he can travel nowhere. Proved in the page; edits under P8.
2b. **WRONG · ENGINE (p4_events.js) · P9 · OPEN, added 15:38.** Who takes the ranch bell first saves the cart before Osvin asks for it: thanks first, then the order, then the carter calls for help among the fallen. Nothing locks; edits under P9.
3. **WRONG · CAST-FX · L6 · OPEN, planned.** The knight's and the chain's hook pulls him and nothing is drawn: no red line, no chain, while the lesson says 「붉은 줄이 보이면」. Before anybody judges the difficulty of these foes.
4. **WRONG · FORGE-A · P1 · in.** The ditch could be jumped tonight with two rolls in the air, and the first exchange of the chapter was skipped.
5. **WRONG · FIRE-RULES + FORGE-A · P2 · in.** Three of the five bats over the hole flew under the floor and could never be struck.
6. **WRONG · FORGE-A · L5, L5b · in.** The stone to push wore Bran's half sun and not the bell mark that the lesson names; the same at the seat stone.
7. **WRONG · ENGINE · P6 · in, not seen.** The three falling grates struck him and were not drawn. ENGINE did it its own way (15:24, a part per row): do NOT put P6's two edits in beside it, or each grate is there twice.
8. **UGLY · main session · L1 · in, in its own form.** The yard of tonight: toy blocks, a bare tower, a dark empty plain; the only section without one great thing.
9. **UGLY · ENGINE · L4 · in.** The fog a flat violet wall that ended in a straight cut and covered the hunter. Seen mended twice in a strip, also while he runs with the lantern.
10. **UGLY · CAST-FX · L7 · OPEN.** The chain smith is one flat salmon-pink shape. Proposal tint x 0.62, not tried.

## THE REST, SHORT
- UGLY, open: L8 the thought at the ditch says 「다리가 탔다」, which also reads "my leg is burnt": 「나무다리가 탔다.」 (main session decides) · L9 the area card says 「불탄 목장」 when he arrives in the fort yard: 「서쪽 들길」 as the area's name (main session decides) · L12 Hadwin gives the ember pot with an empty hand; the model exists (`p_ember_pot`) · Bran sat in the air on the seat stone, y 44 -> 0 (in, 15:33) · black iron needs its grey sparks (CAST-FX) before the captain, or the owner says again that blows do nothing.
- in: L2 the glass domes at the ranch · L3 the bell post before the hunter · L10 Hadwin I behind his anvil · P3 the proofs now read the conditions of the places (chapter5_refs.mjs) · P4 the plate test · P5 Rolf could be walked past. HOST mended the banner that came twice and the white heat on the anvil.
- **UGLY (weight), main session / FORGE-A, seen once, 15:33:** the ranch of tonight now costs 69,243 static triangles seen from 560,1500 (stop line 60,000, limit 76,000; 54,467 before the edits of round 2), whole frame 111,149, 47 draws. Yard 53,156. Take the torn walls out of the ranch's view or give them the far form there.
- Watch: L11 (rock stands there now, not looked at again by me) · draws 42 to 52 on road and ranch (asked: 42).

## WHAT IS GOOD
- The next step is readable at the fog, the ditch, the bell and the stone: aim line and lesson say it. No two sections have the same colour, light and great thing.
- 20 talk pages with a speaker: he fills 0.43 to 0.93 of the height, no face covered. Every Korean sentence of the chapter read once; only L8 and L9 found.
- Motion right: stone, knight's wind-up, kneel. Play proofs all pass (list in verify1_play.md).

## NOT TESTED
- The live tree after the edits only in seven still pictures of a copy taken 15:28 (look/h.jpg: yard of both nights, ranch, hub, hall, seat room: torn walls, bell mark on both stones and Hadwin before his anvil are right; no page error); everything else is judged on 14:43 and on scratch copies · talks behind the slab: Bran, the brothers, Hadwin I, the captain (no saves yet) · Osvin's first talk and the ditch thought as talk pictures (the tool rang them, no page came; seen only in the walk) · the seat scene · FROM PLAY, waiting for the load: cart from the south after the edit in the page, two old saves, piece2_saves_check, alloc in the forge · a real phone · times: the load was 9 to 23 all hour, so no time is a finding.
- in, 15:33, forge_a: ENGINE's request, Bran on the seat stone y 44 -> 0 (forge.js) · L11 the black hole left of the side gate: rock with a red foot stands there now (prop rockface, chunk sidegate); picture follows. Point 2 (P0, cart_near) is a line of west.js: the main session's file since 15:02, NOT touched by me.
