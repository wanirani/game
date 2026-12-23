# UI (round 4, lane UI)
- 12:36 UTC start; read brief, round4_edits, verify3 lines.
12:41 baseline of piece 1 (screens_check of tree 1d74889, saves /tmp/claude-0/v3d/verify3/chapter/saves) is running from /dev/shm/ui/base. Icons lantern, stone_block, wood_block drawn: story_check --piece 2 --strict 3 errors -> 0 (U1 done).
12:45 HUD: growing cell from hero.resoMax, caller's bust and pips (pad.js), four mirrors and two faces on the bride's bar, no count under a boss bar (U3), dark ground in the chapel and the mirror room (U5).

### HAND-OVER TO STAGE (exact edit, src/v2/game/index.js, `_state()`, the line `if (bs) { B.id = bs.id; ...`): the HUD draws the mirrors from state.boss
- after `B.staggered = bs.staggered;` add ` B.mirrors = bs.mirrors ?? null; B.look = bs.mirrors ? bs.look : 0; B.bound = !!bs.bound;`
  (`bs.mirrors` is the rules' own reused array [lit, all]: nothing is made per frame. Without the line the bar is as before.)
12:48 map (wide sheet after the anchor, hill, ranch, fort, plan of the convent), title: page 2 of 장면 고르기, locked cards, pictures on save cards, 더 새로운 판의 기록 written; scenes2.json built (65 KB). Not yet looked at: base run still holds the browser.
12:50 base (old tree, piece 1): fold 165/0, phone2 164/1 (bag alloc sampler, old tree). Browser free: first look.
12:58 seen on fold: HUD chapel/boss, map before/after the anchor in both nights, plan of the convent, card r2. Skill button shows the lantern now; the growing cell is only a rim. U2: four loads (102 108 112 114) say the right room at once - cured by round 3's storyhost line. Scenes of 4장 shot and packed (scenes2.webp).
12:59 title seen on both devices: pages 서막~3장 / 4장, locked cards, newer-save notice in a game of chapter 1, cards with pictures, 4장 under the lettering. Next: bag, book, letters with chapter-2 saves on both devices; dialog band; bell button; screens_check.
