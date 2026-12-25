00:42 start rules review
00:44 read bran, heroes, tune, sim, gareth, forge, movers, guests, iron; nothing proven yet
00:47 own random hands (scratchpad fuzz.mjs): Bran + swaps + holds against brothers, chain smith, captain III
- 00:47 STOPPED BY THE OWNER'S WORD. Nothing proven.
- 00:59 second start; reading whole part again (frozen tree)
- 01:00 read bran, bran_yard, heroes, guests, sim, gareth, forge, tune, moves, iron; no finding yet
- 01:01 read ult, bosskit, difficulty, ally, movers, game/duo.js; suspicion list: captain missed count on a met charge; fire rays; to test with node
- 01:06 candidate (captain: a met charge counts as missed, 'braced' said while the shield holds) proved with a script, but what the player sees is the right lesson for 0.45 s: dropped
- 01:08 FOUND: the refusal of Bran's great blow says the hunter's line (strike foes and the moon fills); checking the way
- 01:09 proved: 5 s of blows give 0 rays; the toast tells him to strike
- end: one finding (level 3, src/v2/game/index.js 250). Fuzz of Bran against the captain, 60 seeds of 150 s, 71 falls: no NaN, no freeze or shove that stays. Unread: animlib, nav, rest of collide and lightables, unchanged parts of motion and branposes, bride beyond its diff, the docs, audit5, dress5

## THE REFUTER of RULES (01:06 - 01:10, frozen tree, node only)
- RULES-1 CONFIRMED (level 3), edit CORRECTED. Way followed: pad burst (dim, not `disabled`, so the press goes through) -> index.js 1151 inp.ult (kit bran has bell) -> bran.js 83 deny 'ult','reso' -> index.js 1084 -> _deny 250 -> text.js 44, the hunter's sentence. Own script: press at 0 rays = deny ult/reso; 195 damage by blows = still 0 rays, deny again; with 5 rays the oath starts. addRays is called only by block, parry and gust. The live tree has the same line. Toast itself not seen in a browser.
  The proposed sentence is too long: a toast is one line (hud.js bakeToast: at most 36 % of the width / 330 px, shrinks to 0.85, then cut with '..'). Measured with the game's font: 32.3 em against 19.9 em of the hunter's; cut to 87-89 % at normal text size, to 64 % at the largest, so "쓸 수 있습니다" would be lost. Shorter one, no wider than the hunter's: 「막으면 빛살이 모이고, 다섯이면 쓸 수 있습니다.」
