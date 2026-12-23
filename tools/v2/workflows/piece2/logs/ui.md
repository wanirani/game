# UI (round 4, lane UI)
- 12:36 UTC start; read brief, round4_edits, verify3 lines.
12:41 baseline of piece 1 (screens_check of tree 1d74889, saves /tmp/claude-0/v3d/verify3/chapter/saves) is running from /dev/shm/ui/base. Icons lantern, stone_block, wood_block drawn: story_check --piece 2 --strict 3 errors -> 0 (U1 done).
12:45 HUD: growing cell from hero.resoMax, caller's bust and pips (pad.js), four mirrors and two faces on the bride's bar, no count under a boss bar (U3), dark ground in the chapel and the mirror room (U5).

### HAND-OVER TO STAGE (exact edit, src/v2/game/index.js, `_state()`, the line `if (bs) { B.id = bs.id; ...`): the HUD draws the mirrors from state.boss
- after `B.staggered = bs.staggered;` add ` B.mirrors = bs.mirrors ?? null; B.look = bs.mirrors ? bs.look : 0; B.bound = !!bs.bound;`
  (`bs.mirrors` is the rules' own reused array [lit, all]: nothing is made per frame. Without the line the bar is as before.)
