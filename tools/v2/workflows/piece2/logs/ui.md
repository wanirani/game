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
13:04 screens_check has parts node2 (9/9) and p2; fold p2 seen; a bell row without its place on the sheet stopped the map (d_eshville_past) - cured in model.js. Bell place 'none' built. Now: p2 on phone2, then piece 1 on both devices against base1.

13:12 phone2: four bells did not fit the column (row on letters button): two by two now. UI_API section 11 written.

### HAND-OVER TO STAGE 2 (src/v2/game/index.js) - U4
In `_deny(what, why)` replace
    this._toast(why === 'reso' ? '울림이 모자라다' : why === 'cd' ? '아직 쓸 수 없다' : '지금은 쓸 수 없다', 'info');
by
    const dark = why === 'reso' && !!this.sim.stands?.length && this.sim.lits.some((l) => !l.lit);   // (a room with something to light and a lantern stand: say where the fire is)
    this._toast(dark ? '울림이 모자라다. 등불대 곁에서는 거저 켠다' : why === 'reso' ? '울림이 모자라다' : why === 'cd' ? '아직 쓸 수 없다' : '지금은 쓸 수 없다', 'info');
### HAND-OVER TO SERA-SWAP (src/v2/game/index.js `_state()`, after `bl.disabled = !this._caps.bell;`)
    bl.none = this.heroId === 'sera';
and keep `_caps.bell` true while she is played: the button is greyed and her kit answers the press with noBell.
13:11 left_ch1: band's hard edge cured (1 px wide picture at a broken scale), lesson 다음 적 ends with the fight, second-fall line, tap guard by the clock, night's name waits for the talk: DONE. Enemy's name card on the section's name: LOOKED, no such card in hud.js/cards.js any more and no picture named: LEFT. Inn's list: LEFT (Marta's line stands in, 8.x row 84; one talk only).
13:17 piece 1 fold_open 164/1 (the one: 87 B/frame sampler in the open bag; the old tree gave 13 fold / 115 phone2 = noise, seen again below). Pictures against the old tree: only the name of the place that now waits for the end of a talk, and moments of a fade.
13:26 p2 both devices 62/63 -> 63/63 after rooms for STAGE's new goals (corridor_bell, light_glass, past_table). phone2 piece 1: 117/0. STAGE has taken both hand-overs.
13:49 second-fall line seen working (two falls in one room, 보통). title_saves PASS, game_check alloc ALL OK (still 3.1-3.6 KB, fight 17.2-17.7 KB with the engine's share). Bag sampler: 3 of 5 runs 12 B, else 87-274: JIT noise, screens.js is the old file, the old tree gave 115 on phone2. Last p2 run on both.
