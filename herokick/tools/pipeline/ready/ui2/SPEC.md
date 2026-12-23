# Menu and HUD redesign: build spec

Working prototype: open `final/index.html` (works over file://). `?s=<screen>&i=<choice>&still=1`.
Screens: main team1 team pitch options vs loading hud hud2 (`&goal=1`, `&keys=1`) pause result (`&lose=1`) cup dream practice settings help slots career league player (`&p=1`) create keys look sign news season post dialog.
The prototype is the reference: where this text and the running page differ, the page wins. Sources: `css/kit.css` (tokens, components), `css/screens.css`, `css/career.css`, `css/hud.css`, `src/kit.js`, `src/s_*.js`, `src/app.js`. Pictures: `final/NN_*.jpg` (1000 x 609, dpr 2), `final/x_*.jpg` (1280 x 720 and 844 x 390).

## 1. Four rules (they settle every doubt)

1. **White = what happens if you press now.** One white thing per group of choices: the chosen row, tile or cell, and the confirm plate at the bottom right. In menus nothing decorative is white-filled. (HUD exception: score boxes, own name tag, goal plate. There is nothing to choose there.)
2. **The slant (skew 16.699 deg, tan = 0.3) only cuts pictures**, plus three edges: right end of the main list slab, left edge of the confirm plate, the chosen tile of a strip. Tables, cells, tabs, meters, radar, score, notices: straight. Touch buttons: round. Text is never slanted.
3. **Only the chosen hero is in colour.** Everyone else is grey (`art/gray`) or two-tone in the team colour (`art/duo`). A screen has one accent, `--c`.
4. **No boxes round things.** No gold frames, bevels, gradients on buttons, glows, stripes, rounded cards, dot bullets. Groups are separated by 1 px hairlines and empty space.

## 2. Tokens (`:root` in kit.css)

| Token | Value | Use |
|---|---|---|
| `--u` | `min(100vw/1000, 100vh/609)`; at `max-height:480px`: `100vh/440` | every size is `calc(n * var(--u))` |
| `--ink` / `--plate` / `--plate2` / `--plate3` | `#0b0c10` / `#15171e` / `#262a35` / `#434958` | ground / panel / focused dense row / chosen cell in a resting row |
| `--paper` / `--soft` / `--dim` / `--mute` | `#fff` / `#dfe2ea` / `#b6bbc8` / `#8e94a3` | text: chosen, resting, label, loser |
| `--rule` | `rgba(255,255,255,.14)` | hairline |
| `--good` `--bad` `--gold` | `#58e08a` `#ff6b6b` `#ffc93c` | gain, loss, energy and trophies only |
| `--c` / `--on` | team or club colour / text on it | wedge, bar, own table row |
| `--c0` / `--c1` | left / right team | score, meters, radar |

Team colours (`SLAB` in kit.js): kor `#d6182c` jpn `#5a35e0` chn `#f2a900` (ink text) fra `#1c5ae6` eng `#d6277f` ita `#8f2fd0` gre `#0db4d0` (ink text) egy `#f2620f` (ink text) dream `#fff` (ink text). Club colour: `club.c[0]`; text is ink when its luma > 140.

Never tint a picture with `mix-blend-mode` or `filter` at run time: use the baked `night_<team>.webp` and `duo/<hero>.webp`. That is what removed the dirty mustard on China.

### Type
Two families, both cut from Wanted Sans (OFL): **HK Cut** (black, 72 KB) for names, choices and numbers (`.cut`, `.num` with tabular figures); **HK Text** (73 KB) for everything else. Upright always, letter-spacing -.025em on Cut.

| Step | u | Use |
|---|---|---|
| screen word | 88 – 104 | 승리!, VS, loading per cent |
| t1 / t2 / t3 | 58 / 46 / 32 | place or opponent name, hero name, team name |
| menu row | 35 (chosen 41) | main list |
| title | 27 | top bar |
| t4 | 23 | numbers in tables, small names |
| row | 19 | settings, training, help |
| t5 | 17, min 14 px | sentences |
| t6 | 14, min 13 px | labels, records |

Nothing is smaller than 13 px at any size. Names break only at the space (`twoLines`): never `overflow:hidden` or an ellipsis on a hero name. The subset holds every Hangul syllable in the strings of `src/**`, all single letters for the name keyboard, a list of syllables common in Korean names, and ASCII. Rebake with `work/fonts.py` (source TTFs in `../C/fonts_src`), then run `work/cover.py` (whole game) and `work/glyph.py` (what the screens showed); both need `PYTHONPATH=../C/work/pylib`. Player names are free text, so a rare syllable can be missing: the stack must end in `system-ui, sans-serif`, and the name step should be looked at once with such a name. Not in the font: the three Chinese characters in `notices.js`, which are drawn with the brush font today.

## 3. Components and their states

| Component | Rest | Chosen | Pressed | Disabled |
|---|---|---|---|---|
| **Main row** `.row` 64u | soft text 35u, record dim 14u beside it | one shared white slab `.cur` slides under it, ink text 41u, 13u wedge of `--c` at the slanted end | the hero strike (section 5) | text `--mute`; press plays `ui_error`, slab shakes 4u twice in 90 ms |
| **Pick row** `.line.pickrow` 44 px+ | hairline, soft text | white, straight ends, 5u bar of `--c` at the left | fill `--c` 60 ms, then the change | opacity .35 |
| **Setting row** `.line` 60u | hairline | `--plate2` + 5u bar | cell fills with `--c` | opacity .35, cells inert |
| **Cell** `.cell` min 72u x 44 | `rgba(38,42,53,.7)`, dim text | in the focused row white/ink; in other rows `--plate3`/white | `--c` | opacity .35 |
| **Stepper** `.stepper` | arrows 46 x 44, ticks for % | ticks white | arrow fills `--c`; hold repeats after 350 ms every 60 ms | end arrow opacity .25 |
| **Tab** `.tab` | dim | white text + 4u line of `--c` | 12 % white | hidden |
| **Tile** `.tile` (strip of nine) | plate, grey name | white, slanted both sides, 6u bar of `--c` below | 50 % white | own team: crest at 40 % |
| **Confirm** `.act` 212 x 64u, bottom right, flush to the edges | white, ink 27u, 9u wedge of `--c` | it is always "chosen" (Enter / A) | fills `--c` | opacity .35 |
| **Side choice** `.sub` | text only, 48 px wide min | (pad focus) 4u line | 14 % white | opacity .35 |
| **Table** `.tb` | 38u rows (50u on 리그), labels 14u, figures right-aligned tabular | own row `--c` | - | - |
| **Meter** `.meter` 8u | white on 18 % | gain part in `--c` | - | - |
| **Touch button** `.pad` | 52 % ink, 2u white ring | 슛 filled with team colour | white, ink text | label `--mute`, ring 30 % |
| **Key** `.key` (name keyboard) | plate2, white letter 23u | (pad focus) white | `--c` | hidden |
| **Dialog** `.dlg` 460u | plate, 5u line of `--c` on top, question 32u, one sentence, two cells of equal width | safe answer chosen first, white | `--c` | - |

Choices: **five or fewer → all cells visible, one tap sets**. Six or more, or a percentage → stepper. Left/right on the focused row moves the value; LB/RB or Q/E moves tabs; a tab name can always be tapped.
A list longer than its box scrolls: the chosen row is always scrolled into view (`block:'nearest'`), and there a row is chosen on click, not on press, so that a finger can scroll.
All targets are at least 44 x 44 CSS px, also on the phone.

## 4. Screens

Sizes: **T** 1000 x 609 (design size, 1u = 1 px), **D** 1280 x 720 (same layout, 1083 x 609u; extra width goes to the picture side), **P** 844 x 390 (952 x 440u, own numbers in the `max-height:480px` blocks).
Frame shared by all but main, vs, loading, result, HUD: top bar 62u (P 48 px): back 60u, title, note, tabs; right end records. Left edge 40u (P 28u). Confirm bottom right. The bottom 64u right of the middle belongs to `.act` and `.subs`: no content there.

| Screen | Layout at T | P differs |
|---|---|---|
| **main** | `key_night` full, light mast between logo and slab; approved gold logo 196u at (30,20); six rows from y=140; tools (설정 조작법 타이틀로) at the bottom left; slab 446u wide between five grey slices of 60u; hero seated by his focus point; title, name (two lines if needed), one short sentence; ball at the slab's lower right, last picture on top | logo 116 px, rows 44 px, name 31 px |
| **team1 / team** | stage 412u: two halves on `night_<team>`, four two-tone mates each side, captains 226u wide on a 7u white seam; score band 110u: crest, name, six abilities as two number rows (lower one `--mute`); strip 84u + 결정. `team1` = own team: right half dark, "상대 팀, 다음에 고릅니다" | stage = height - 160u, score 76u |
| **pitch** | pitch picture full; name 58u and one sentence bottom left; four facts 2 x 2 bottom right; strip with thumbnails and 무작위 | facts same |
| **options** | seven 64u rows at the left (580u); right: crests with VS, pitch picture, one sentence on the focused row | rows 47 px |
| **vs** | captains full height, VS 104u with a hard 4u outline on the seam; band 118u: crest, team, captain and title each side, pitch and rules between. 경기 시작 top right; any tap or 5 s starts | band 92u |
| **loading** | `key_tunnel`; crests top left; pitch name, one tip, per cent 86u; 12u bar on the bottom edge | |
| **pause** | the frozen match stays visible at the right; score stays; list of five 68u rows at the left, 시점 with cells. Halftime uses the same frame with 전반 종료 and the statistic rows of result | rows 50 px |
| **result** | 승리! / 패배 88u; crests and score; seven statistic rows with mirrored meters; winner's best player on his slab at the right with name, goals, one record in gold; 다시 하기, 메뉴로. Lost: same layout, foe's player, 한 판 더! | word 54u, rows 30u |
| **cup** | three straight columns 8강 4강 결승 joined by an SVG line (measured, not drawn by CSS), own line in `--c`, the next match outlined white, losers muted, 골든골 as a word in the row; trophy right | rows 31u |
| **dream** | five coloured portraits as slices on top (chosen slot: white line below); 20 x 2 wall of forty faces, picked ones in colour with a gold role plate; chosen hero's six numbers bottom left | 14 x 3 wall |
| **practice** | eleven rows (10 drills + 자유 연습) with best time and a square (filled green = passed); right: name, text with key caps, goals | list scrolls; focused row is scrolled into view |
| **settings** | five tabs; rows 592u; sentence for the focused row at the bottom; hero slab at the right, one hero per tab | sentence moves on to the slab's foot |
| **help** | five tabs; seven rows: name, key caps + words, short note; device switch bottom left; hero slab | switch bottom right |
| **slots** | three straight columns; used one shows the shirt | |
| **career** | hub: opponent in two big lines, calendar of seven at the bottom left, own shirt with live name and number in the middle, league table right, 준비하러 가기 bottom right. Ground picture grows: tier 0 `key_dawn`, tier 1 `key_town`, higher `key_night` | table rows 31u |
| **league** | full table (승 무 패), scorers, assists, other fixtures | fixtures hidden |
| **player** | thirteen abilities in two columns of seven; the focused row opens − value +; shirt, three figures, experience, points left in gold | rows 47 px |
| **create / look** | step rail left (7), controls centre, live shirt (name, number) or body (looks) right | |
| **keys** | the game's own name keyboard (`career_keys.js`, logic unchanged): name 50u in a field at the left, live shirt at the right, three rows of keys 90 x 62u, last row 한글/영문 and 띄어쓰기, 확인 as the confirm plate | keys 60 px high |
| **dialog** | over any screen, the screen behind at 26 % | |
| **sign** | desk picture; text, crest and the signature are placed on the paper with a 4-point `matrix3d` (`quad()`); terms at the right. Hold the plate: it fills in 0.9 s while the pen strokes draw (`signature()` in career_art.js, already there), release early runs back in 150 ms | |
| **news** | `key_town`, new shirt large at the right, headline 46u at the bottom left, body, two small items | |
| **season** | rank 190u, 우승! in gold, six figures; offers as three straight columns, chosen one white | |
| **post** | score, six figures left; growth meters right, counting up one after another, 90 ms apart | |
| **career_prematch** (not drawn) | hub frame with `key_locker`: opponent left, mission choice as three pick rows centre, reward right, 킥오프 | |

### Match HUD (nothing in the middle of the pitch)
Occupied at T: top strip y 0 – 60, bottom centre 330 x 86, plus the thumbs' corners.
- **Score** centre top 370 x 40u: team half in its colour (crest, name), score in a white 40u box, clock on ink with 전반/후반 below. Clock turns `--gold` at 60 s, pulses (scale 1 → 1.06) at 30 s.
- **Faces** left and right: five 37 x 32u pictures, three energy bars of 6u directly below each, 5u gap; own player ringed white. No names, no frames, no cost marks (the cost is on the button).
- **Pause** 48u top right.
- **Own player** 206 x 54u: face, name, three 9u energy bars, stamina 4u. **Radar** 122 x 76u, straight, 50 % ink. Both hide when the ball is within 90u of them (opacity .25, 120 ms).
- **Shot gauge** 92 x 13u under the ball carrier, white fill, gold zone, needle; no text.
- **Name tag** over the own player only. Other names never.
- **Notices**: praise at the left under the faces (own) or right (foe), 26u + 14u, at most two, 900 ms; one line under the score, 1.2 s; 연속 패스 above the radar from 3 on. Never two notices in one place: the newer replaces the older.
- **Goal**: straight white plate at the lower left, 92u high, 12u bar of the team colour at its right end: face, 골!, name, time, speed. Everything else but score and faces hides. It does not cover the scene and does not flash (the owner asked for calm goals).
- **Touch buttons**: positions and sizes from `touch.js` stay (`PAD`, `SCALE_FLOOR .72`, `MIN_PX 56`); only the look changes. Labels keep changing with the situation. 궁극기 full: gold with ink text.
- Keyboard: four key caps at the bottom right for 8 s after kick-off, then away.

## 5. Motion
Curve `cubic-bezier(.16,1,.3,1)`; blades `cubic-bezier(.5,0,.2,1)`. Transform and opacity only. Input is taken during entrances; only the 0.2 – 0.33 s change itself is locked, and one press made in it is kept and played afterwards.

| Move | What | ms | Sound |
|---|---|---|---|
| list move | slab slides 120; new slab flashes white 170; hero 120u from the right 240 (from 20); ball flies in 260 (from 60); text 180 (from 70) | 240 | `ui_move` |
| tile, tab | hero from outside 220, mates 190 staggered 20, seam flash 160 | 220 | `ui_switch` |
| cell, stepper | fill at once, no tween | 0 | `ui_move` |
| **main → mode: hero strike** | 0 – 80 band opens to 55 % height; hero from the right 105; name from the left 95; hold to 120; blades close to 223; new screen built; blades open to 322 | 322 | press: `ui_ok` + `cutin_in`; blade at 120: `whoosh` |
| forward | press flash 100, blade in 85 (+18), out 85 (+14) | 202 | `ui_ok` + `whoosh` at .5 |
| back | same blades from the left, no flash | 186 | `ui_back` |
| entrance | rows from the left 170, 9 apart; pictures 210; confirm from below 170 | < 260 | - |
| 경기 시작 | forward | 202 | `ui_start` |
| VS | captains 210 from both sides, seam flash, VS falls 2.6 → 1 in 170 from 120; then 6 px shake for 90 | 290 | `cutin_clash`, crowd `crowd_swell` |
| result | word 170 from 1.6; rows 14 apart; meters grow 300; best player 230 | 700 | won `ui_start`, lost `ui_back` |
| sign | hold 900, stamp | 900 | `ui_pen` while held, `ui_stamp`, then `ui_paper` |
| post | meters one by one 300 | 90 apart | `ki_bar`; level: `ui_levelup` |
| offers | columns 210, 40 apart | 290 | `ui_reveal` |
| refused | shake 4u twice | 90 | `ui_error` |

The back blade carries the team's night ground, so there is no empty black frame while the next screen is built. With 번쩍임 줄이기 on: no `.hit`, no `.flash`, no seam flash, the blade uses `key_night`, blades run 120 as a plain fade. Same for `prefers-reduced-motion`.
Build the new screen only after `await img.decode()` of its large pictures or 120 ms, whichever comes first.

**Finger on the main list**: press chooses, drag up or down scans, release on the chosen row enters, release outside only chooses. In all other lists: tap = choose; tap on the confirm plate = go.

## 6. Files to add and what loads when

| Group | Files | Weight | When |
|---|---|---|---|
| fonts | cut-black, cut-text | 145 KB | on the title path; not counted in the src+css budget. Replaces six files of 792 KB; `brush.woff2` (95 KB) stays |
| main | key_night 39, night_kor 25, gray x6 151, ball 124, logo 76, big yi_sunsin 311 | ~725 KB | `warmScreens()`, after the title answers a press |
| other main heroes | big x5, night x5 | ~1.15 MB | one after another when main is idle |
| team | duo 15 KB each, night 27 each, big captains | ~120 + 27 + 215 KB per team | own team with main; others on focus, neighbours ahead |
| screens | key_* 38 to 53 each, shirt 39, crests 1 each | ~300 KB | with the screen's own module |
| big in all | 8 captains + hua_mulan, elizabeth_i, leonardo_da_vinci, zhuge_liang, jeanne_darc = 13 | 2.7 MB | as above |

Best player on result and any other hero: use the shipped `assets/cutins/<hero>.webp` (1280 x 720) in the same `seat()`; do not ship 40 enlarged ones (8.7 MB). The dream wall: shipped portraits with a static `filter:grayscale(1) brightness(.8)`; `art/gray` only for the six main heroes.
**Title budget** (about 40 KB free of 1.2 MB of src+css): nothing from this work may be imported by index.html, boot.js, title.js. The new CSS is 65 KB in all, against 170 KB for the four files it replaces. `kit.css` (13.6 KB) goes into the `menu` group of `src/core/sheets.js`, `hud.css` into `match`; every new file must also stand in `ORDER`, or `tools/check.mjs` fails. The title keeps `fonts.css`, `base.css`, `intro.css`; only its @font-face lines change. **Keep the family names**: `HK Title` → cut-black, `HK UI` and `HK Body` → cut-text, `HK Brush` as it is. Canvas texts in `markers.js`, `scoreboard.js`, `venue.js`, `generic_paint.js`, `cutin_art.js`, `intro.js` and `hud.js` use these names, so they change with no code edit; look at the sponsor boards, the shirt numbers and the scoreboard once, because the new letters are narrower. Expected: src+css on the title path unchanged within 1 KB.
Colours of pictures are baked by `work/art.py` and `work/night.py`; move both to `tools/pipeline/ui/`.

## 7. What goes away
- `css/kit.css` (old), `css/ui.css`, `css/career.css`, `css/hud.css`, `css/hudhelp.css` are replaced; `css/notices.css`, `css/touch.css`, `css/resultfx.css` keep their positions and lose their looks (panels, gold, stripes).
- `src/ui/kitart.js` panel, ribbon and frame builders; `src/ui/backdrop.js` patterns; `src/ui/portrait.js` frames.
- font files black-han-sans, do-hyeon, gowun-dodum with their licences. `brush.woff2` and its licence stay (intro and cut-ins use it). Add `LICENSE-wanted-sans.txt`.
- old panel pictures in `assets/ui/` that no file names after the change (`tools/check.mjs` lists orphans).

## 8. Order of work
A must land first; B – G touch no common file and can run side by side; H last.

| # | Piece | Owns | Done when |
|---|---|---|---|
| A | Kit: tokens, fonts, components, `SLAB`, `bar act subs tabs choice lister seat heroSlab shirt`, blades and hero strike inside `UI.screen` | `css/kit.css`, `css/fonts.css`, `src/ui/kitx.js`, `kitart.js`, `index.js`, new `src/ui/stagekit.js`, `src/core/sheets.js`, `assets/ui/menu/**` | an empty screen with one of each component passes on keyboard, pad and touch |
| B | main, teamselect, vs | `screens/menu.js teamselect.js vs.js`, `css/menu.css` | drag rule, all nine teams, longest names |
| C | pitchselect, matchoptions, ballpick, loading, pause, halftime, result | those files, `resultfx.js`, `css/match_menus.css` | win, loss, draw, golden goal, cup result |
| D | cup, dream, practice, settings, help | those files, `help_body.js tabs.js`, `css/modes.css` | every option reachable by touch and pad |
| E | career, all screens | `screens/career*.js bodies.js`, `career_art.js`, `css/career.css` | whole season by touch |
| F | HUD | `hud.js hudhelp.js notices.js touch.js`, `css/hud.css touch.css notices.css` | 60 fps budget unchanged; nothing over the ball |
| G | pictures and bake tools | `tools/pipeline/ui/**`, manifest entries | manifest check green |
| H | clean-up, title budget, full walk at three sizes | deletes of section 7, `tools/check.mjs` | all checks green |

Keep the data side of every screen (what it reads, what it returns, its keys in `text.js`): only `build` and CSS change. New short texts are in `DESC` in `s_main.js`; add them as `menu.short.*`. `text.js`, `flow.js` and `sheets.js` belong to A alone; the others send A their new keys.
**Old and new side by side**: until H is done some screens are old. Put every new rule under a root class `.k2` on the screen element, and prefix each screen's own classes (`.k2-cup-…`). The prototype has short names (`.mid`, `.ck`, `.field`), and exactly those collided between files five times while it was made. Old `ui.css` stays loaded until H removes it.
CSP is `style-src 'self'`: no `<style>` and no `style="…"` in markup; `element.style.setProperty` is fine.

## 9. Acceptance
1. `work/audit.cjs t|d|p` rules on the real screens: no text under 13 px, no target under 44 px, contrast of at least 4.5 measured on the pixels behind the letters, nothing outside the window, no overlap.
2. `work/use.cjs` walk passes with 0 page errors; forward <= 210 ms, hero strike <= 350 ms on the tablet.
3. Pictures at 1000 x 609 dpr 2 next to the ones here.

## 10. Known weak points
- The big hero pictures are enlarged from 1280 x 720; at dpr 2 brush detail is soft on VS and team select. New renders at 2048 would fix it (13 pictures).
- The career player's body (look step) is the simple in-game model; it is kept to a third of the width and only shown there.
- The shirt back shows plain or two-striped cloth; hoops, checks and sashes need their masks from `career_art.js`.
- The ball on main is photographic beside painted heroes.
- `career_prematch`, `career_save`, `halftime` and the title's own start line are described or not covered; they are not drawn.
- On a phone the training list shows eight of eleven rows and scrolls.
- VS is white over bright pictures; it is readable because of its outline, not because of contrast.
- **Written here but not working in the prototype**: sound; pad input; keeping a press made during a change; hold-to-repeat on arrows; the `ui_error` shake; holding to sign and the drawn-in signature; counting meters; radar and own-player plate fading near the ball; clock pulse; 번쩍임 줄이기; waiting for `img.decode()`. All data is sample data.
- Times in section 5 are the designed ones. In a software-rendered browser on a busy machine the hero strike ended after 447 ms (designed 322) and the change to team select after 217 ms (designed 202). Measure both on the tablet; if the strike is over 350 ms there, build the next screen before the blade starts.
