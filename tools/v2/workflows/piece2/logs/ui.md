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

## DEPARTURES and REPORT (14:01)
UI, round 4 (12:35 - 14:02 UTC, box to 14:15). Everything below appears only in a game of piece 2, except the lines under "chapter 1".

STEPS
1 DONE. 2 HUD DONE. 3 MAP DONE. 4 CARD, book, letters, items, icons DONE. 5 SCENES DONE. 6 TITLE and SAVES DONE. 7 BELL BUTTON DONE as a state (`pad.bell.none`); SERA-SWAP must set it.
U1 DONE. U2 DONE (cured by round 3's line; 4 loads and all fixtures name the right room). U3 DONE. U4 DONE (STAGE has put my edit in). U5 DONE. U6 DONE: 35 objectives, all with a goal, STAGE's new ones too; those in the convent also have a room on its plan.

CHAPTER 1 (left_ch1): name of the night waits for the talk DONE; hard band edge DONE; "더 새로운 판의 기록" DONE; line after the second fall DONE; tap guard by the clock DONE (not tried on a slowed page); lesson 다음 적 ends with the fight DONE (not seen running); enemy's name card on the section's name LOOKED, LEFT: I found no such card in the code and no picture is named.

NUMBERS
- screens_check node2 9/9; p2 on phone2 and fold_open, all passed at the end (36/0 per device, node2 counted in).
- Piece 1: phone2 117/0. fold_open 164/1; the one is the byte sampler in the open bag (limit about 64 B/frame): five fold runs on the new tree gave 12, 12, 87, 141, 274; two on the old tree gave 12 and 13, and its one phone2 run 115. screens.js itself is unchanged, so I take it for sampler noise, but it is not proved.
- Pictures of piece 1 against the old tree are equal but for the place name that now waits for a talk, and moments of fades and flames (I looked at 11 of the 19 that differ by more than 0.3 %; the other 8 by number only).
- title_saves_check PASS. game_check alloc ALL OK (fight 17.2 - 17.7 KB). fonts, story_check 1 and 2 --strict, piece2_tables --check: clean. New files 165 KB.

LOOKED AT MYSELF: fold_open: HUD in chapel and boss room, both maps before and after the anchor, bell of a room, bag, chronicle, shop, card, title, saves, scenes. phone2: HUD, bride's bar, maps, bag, chronicle, card, title pages. Sheet: /tmp/claude-0/v3d/p2/ui/owner_screens.png

DEPARTURES
- The dark ground behind the HUD goes by a table of rooms (BRIGHT in hud.js), not by reading pixels.
- The hill is drawn at another point than the sheet's 196,-66: it lay on the graveyard.
- Four mirrors stand in place of the two phase marks on the bride's bar.
- Scene pages are named 「서막 ~ 3장」 and 「4장」, as the game's own banner counts, not 1장 / 2장.
- Four bells stand two by two in the map's column on a low screen.
- In screens_check the greyed bell button is measured by its touch area (50 px drawn + 8 px each side = 66), not by its drawn size.

EXACT EDITS NEEDED
- SERA-SWAP, src/v2/game/index.js `_state()`, after `bl.disabled = !this._caps.bell;` add `bl.none = this.heroId === 'sera';` and keep `_caps.bell` true.

NEXT LANES MUST KNOW
- A new objective in the convent needs a row in `HOUSE.goal` (src/v2/ui/model.js); `screens_check --only node2` names a missing one.
- The scene stills were shot before this round's rooms and films. Shoot again at the end: `node tools/v2/title_scenes.mjs shoot --chapter 2`, then title_scenes.py with --chapter2.
- A new bright room needs its name in BRIGHT. Fields: docs/v2/UI_API.md section 11.

STILL NOT GOOD
- MEASURE MISSED on phone2: rows of the title's first page are 41 px high, of the settings 33 - 36 px (under 56, as in chapter 1; the screen is 360 px high). Not covered by the p2 check.
- The inn's list of nights is not built; Marta's line stands in.
- phone2, map after the anchor: names stand close together.
- The bust on the skill button is small on a phone.

세 문장:
이제 화면 왼쪽 위에서 울림이 얼마나 자랐는지 볼 수 있고, 솜씨 단추에서 누가 부름에 답하는지 얼굴로 볼 수 있습니다.
지도에는 수녀원의 방과 가야 할 곳이 모두 표시되고, 닻종을 울린 뒤에는 넓어진 땅과 새로 닿는 두 곳이 나타납니다.
첫 화면의 「장면 고르기」에 4장의 여덟 장면이 생겼고, 직접 닿은 장면만 열립니다.
