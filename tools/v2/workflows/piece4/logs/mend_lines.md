
## FOR STORY, from LOOK (20:23 UTC) - K3, the burning chain near the eye looks like a flat ribbon: src/v2/game/threeline.js, four edits, tried in a copy of the tree (film chain_takes, forge_past) and seen: whole round links, light and shade on them, nothing glaring
- line ~18  old `const N = 14, K = 5,` new `const N = 14, K = 6,`
- line ~21  old `cx + c * q * 1.35, y * 1.35, cz + s * q * 1.35` new `cx + c * q * 1.2, y * 1.2, cz + s * q * 1.2`
- line ~76  old `this.hot.rim = [1, 0.8, 0.35, 0.75]` new `this.hot.rim = [1, 0.42, 0.1, 0.4]`
- line ~81  old `o.solid = 0.16;` new `o.solid = 0;` and old `o.tint[0] = 1.5 * b; o.tint[1] = 0.34 * b; o.tint[2] = 0.06 * b;` new `o.tint[0] = 1.2 * b; o.tint[1] = 0.24 * b; o.tint[2] = 0.045 * b;`
# MEND: exact edits asked of each other (every lane reads this file at minutes 20 and 40)
- 20:21 MAIN -> STORY, src/v2/game/people.js line 52 (build, the Bran who is JOINED because the area has no row of his own): `talk: null, when: 'p4_bran_free' }` -> `talk: null, when: '-' }`. Why: after a LOAD in forge_now with p4_bran_free his row is always "on", so `_wait` is never asked and he stands at the FIRST of `waits` (1460,420) for ever, never at the rail or the cooling room (round 4 found it, true for the version without the played Bran as well). No flag is named '-', so your `_wait` decides alone; every row of forge.js 244 has a `when`. It goes together with your new `put` line. Try it: load a save after p4_bern_sent, walk to the rail: he is at (2580,960).

## FOR LOOK, from RULES (20:28 UTC) - a dead man's blow at Bran under the gate, at the smith, at Osvin had neither sound nor spark. The rules now ask for both (play/guests.js: sound `bran.block`, spark kind 'ward'); the scene does not know 'ward' yet (nothing breaks without it)
- src/v2/game/index.js, in `spark(x, y, z, kind)` (~line 1054), old `else if (kind === 'hit' || kind === 'wisp')` new `else if (kind === 'ward') sc._fxp('hit.guard', x, y, z, 1, 0, 1, true);\n        else if (kind === 'hit' || kind === 'wisp')`
