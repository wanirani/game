# pictures

All thirteen big hero pictures are now sharp at tablet resolution, and nothing was spent. The project's own originals (2720x1536) of every hero were still in the pipeline inbox, so I used those pixels instead of an upscaler. The thirteen together weigh 2.83 MB (limit 3.0), with the same names and exactly the same framing as before. Faces are unchanged, because it is the same painting.

I made no paid upscaling test. The originals already match the tablet's pixels on the main menu (1534 px needed, 1530 available). Only the VS screen still enlarges them, by about 1.2 times, and it looks sharp there.

The main-menu ball is repainted by script from our own ball: brush-smoothed surfaces, the heroes' colours, ink lines, sky-blue water. It is clearly better beside the heroes, so it is saved as assets/ui/menu/ball.webp (79 KB instead of 125).

The bake tools are in tools/pipeline/ui with a short README. One call bakes a new hero or a whole new team. All 105 portraits, grounds, pitch pictures and the shirt that I baked again came out byte-identical to the prototype's files.

The captains are yi_sunsin, miyamoto_musashi, guan_yu, napoleon, king_arthur, julius_caesar, alexander and ramesses_ii (so not cleopatra).

## handover
For the integrator and the kit agent:
1. Run `node tools/manifest.mjs` after merging. Until then the game does not know the new files under assets/ui/menu. I did not touch the manifest because others are writing in the tree.
2. assets/ui/menu/ball.webp replaces the photographic ball the kit agent had copied in. Same pixel size and position, so no CSS change. Do not copy the prototype's ball over it again.
3. src/ui/menupics.js already lists the same 13 heroes and the same focus points, so nothing needs changing there.
4. Each big picture takes 16.6 MB of memory once decoded. Decode the next one ahead of time, but do not keep all 13 decoded on the tablet.
5. RECOMMENDED: sharper team mates and grey slices. Beside the sharp captains, the 384 px duo and 512 px gray pictures look soft on the tablet. Finished versions are in /tmp/claude-0/s/784790624879/scratchpad/t6/fine/duo (40 files, 768 px, 1.77 MB instead of 0.63) and /tmp/claude-0/s/784790624879/scratchpad/t6/fine/gray (6 files, 1024 px, 0.42 MB instead of 0.15). Same names and framing: copy them over assets/ui/menu/duo and gray. The comparison is fine_cmp.jpg. I left this to you because those folders belong to the kit agent.
6. The raw PNGs of the grounds, shirt and ball exist only in the scratchpad. Copy night, dawn, town, desk, locker, training, tunnel, shirt and ball .png from /tmp/claude-0/s/784790624879/scratchpad/look/final/work/raw/ to tools/pipeline/.work/inbox/menu/ of the main repo (git ignores it). They can also be downloaded again with the job ids in ledger entries L0595 and L0596.
7. Fonts: the kit agent's tools/pipeline/menu_fonts.py does everything the prototype's fonts.py did and more, so tools/pipeline/ui/fonts.py only finds the sources and calls it. Bake the fonts once more at the very end, when all texts are final, then run cover.py.
8. In this tree the tools need HK_INBOX=/home/user/game/herokick/tools/pipeline/.work/inbox. After the merge the default path is right. The font tools also need HK_WANTED and HK_PYLIB, or the folders named in the README.
9. For the main menu agent: on the 844x390 phone the one-line sentence of 컵 대회 (여덟 나라의 단판 승부입니다.) runs into the ball. The prototype has this too. Narrow the text or move the ball there.

## kept functions
No screen was replaced in this stage. Kept: all 13 picture names, 16:9 framing, transparency and focus points; the ball's file name, pixel size and position; every bake step of art.py, night.py, cover.py and glyph.py with identical output. fonts.py now calls the kit agent's menu_fonts.py. The dream ground, pitch pictures and grey portraits, which came from separate scripts before, are in the same tool.

## open issues
- The VS screen still enlarges the pictures about 1.2 times on the tablet. It looks sharp, but it is not 1:1.
- I did not run a paid upscaler, so there is no side-by-side test of one.
- Heroes without a big picture (27 of 40) still use the 1280x720 cut-in on the result screen, so a best player such as 광개토대왕 is soft there on the tablet. Sharp versions of all 27 at 2048 px would add about 3.7 MB; `art.py big <id>` bakes them, but it stops above the 3.0 MB limit.
- Team mates and grey slices stay soft until the files in t6/fine are copied in.
- The new pictures were checked inside the prototype, not on the real game screens, because those are not built yet. The keyboard and pad walk does not apply to this stage.
- Decoding is about 20 ms slower per picture here. I could not measure it on the owner's tablet.
- On the ball, a few mud spots read as black ink rather than brown when enlarged. At menu size this is not noticeable.
- For a team that is not in the colour table, the ramps are derived from its colour. Yellow and orange teams should be looked at once by eye.

## checks not met
- {"id": "source height against the device pixels needed (tablet, dpr 2)", "value": "1530 px available; main 1534, team 1400, settings 1462, VS 1828", "target": "1:1 or better; VS is enlarged 1.2 times", "pass": false}

## files
/tmp/claude-0/s/784790624879/scratchpad/t6/tree/assets/ui/menu/big/yi_sunsin.webp, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/assets/ui/menu/big/miyamoto_musashi.webp, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/assets/ui/menu/big/guan_yu.webp, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/assets/ui/menu/big/napoleon.webp, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/assets/ui/menu/big/king_arthur.webp, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/assets/ui/menu/big/julius_caesar.webp, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/assets/ui/menu/big/alexander.webp, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/assets/ui/menu/big/ramesses_ii.webp, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/assets/ui/menu/big/hua_mulan.webp, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/assets/ui/menu/big/elizabeth_i.webp, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/assets/ui/menu/big/leonardo_da_vinci.webp, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/assets/ui/menu/big/zhuge_liang.webp, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/assets/ui/menu/big/jeanne_darc.webp, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/assets/ui/menu/ball.webp, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/tools/pipeline/ui/README.md, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/tools/pipeline/ui/common.py, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/tools/pipeline/ui/art.py, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/tools/pipeline/ui/ball.py, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/tools/pipeline/ui/fontlib.py, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/tools/pipeline/ui/fonts.py, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/tools/pipeline/ui/cover.py, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/tools/pipeline/ui/glyph.py

## pictures
/tmp/claude-0/s/784790624879/scratchpad/t6/big_before_after.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/faces_a.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/faces_b.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/all13.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/others.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/fine_cmp.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/shots/main_i_0_1000_new.png, /tmp/claude-0/s/784790624879/scratchpad/t6/shots/vs_1000_new.png

---

# kit

Piece A is done: the kit, screen changes, wiring, pictures, fonts, the converted main menu and docs/UI_KIT.md. Main menu, both templates and the guide's two examples run on keyboard, stubbed pad and touch with 0 console errors. check.mjs has 0 FAIL and the twin's 11 warnings; static_check and smoke pass. Designed times are inside the limits, but in this software-rendered browser real times are about 80-130 ms longer, and the first entry into career took 622 ms. Nothing was tried on a real tablet or a real pad. All other screens still have the old look.

## handover
READ docs/UI_KIT.md FIRST. Worked example: src/ui/screens/menu.js + css/menu.css.

BUILD: ui.screen({ k2:'picture'|'dense', name, cls:'k2-<screen>', tint, back, build(s, kit){...} }). Keep the old `name` and the old return values, then flow.js needs no change. Parts: kit.bg bar coin tabs act subs list row(choice) strip table meter hero seat shirt key ask group item. press(): value = close, undefined = stay, false = refuse (shake + sound). OK runs the focused item's own action, else the confirm plate.

DO NOT EDIT: index.js flow.js sheets.js text.js stagekit.js k2.css. If the kit lacks something, solve it in your own file and report it.

SHEETS (registered and loaded): menu.css, match_menus.css, modes.css, career.css, hud.css. Every class starts with k2- and every rule sits under your screen class; check.mjs warns otherwise. In career, hud, hudhelp, notices, touch and resultfx the old prefix is also accepted.

TEXTS: import '../text_front.js' | '../text_modes.js' | '../text_hud.js' at the top of the module; new keys in NEW, changed old keys in OVER. No Korean in screen code.

PICTURES: use kit.bg('desk'), kit.pic, nightPath, duoPath, bigPath, grayPath. After adding or removing files run node tools/manifest.mjs.

PER BUILDER
- front: teamScreen, pitchScreen and vsScreen still live in bodies.js; write yours in your own files. Team names, colours and lineups: sidesOf in src/ui/sides.js. warmTeams(ctx, ids) preloads neighbour teams. Pause: overlay:true, silent:true and kit.bg(null) for shade (tested over a live match, with kit.ask on top). Halftime is not a ui.screen: put class k2-vars on its root.
- modes: help_body, tabs and keycaps are still old. For the hero wall and bracket use kit.group(axis:'free') + kit.item with class k2-item.
- career: career.css holds four small padding fixes for the new font; they go when you rewrite it. flow_proof measures font boxes, and the new title font's box is taller than the old: leave room above and below big numbers. Run its groups separately, the full run takes about 14 minutes.
- hud: canvas text already uses the new fonts. Use k2-vars for tokens.

TRAPS: use kit.after, not setTimeout. Never call ui._close, use kit.close. A tab's first content is not drawn for you, call your fill once. Player-made names need rareFont(ctx, name); kit.shirt does it itself. A match opened with ?auto=match returns to the title on quit, as before. Saves need v:1.

TEST SCRIPTS to copy, in /tmp/claude-0/s/784790624879/scratchpad/t6/kit_work: lib.cjs (server, three devices, pad stub), audit.cjs, walk.cjs, kit.cjs, calm.cjs, docs.cjs. TREE=<path> runs them on the twin.

## kept functions
Main menu, all kept: nine destinations with the same return values, focus on the last visited mode, up/down with wrap, left/right in the bottom three, Enter/A, Escape/B to the title, mouse hover and click, move/confirm/back sounds, records for quick match, cup, dream team and training, cup resume text. New: career record, press-drag-release, hero strike.

## open issues
- Real times exceed the limits in software rendering; measure on the owner's tablet. If the strike is over 350 ms there, build the next screen before the blade starts.
- First entry into career is slow (622 ms) although its modules are preloaded; cause not found.
- Touch and pad were only simulated.
- Until the other screens are converted, a blade opens onto the old blue look. Old screens leave without a blade.
- I changed the gates: check.mjs now accepts .k2/k2- names and Korean in src/ui/text_*.js; static_check.mjs finds the cup row by its fixed label; flow_proof.mjs and harness.js use the new font names. A stray class was tested and still warns.
- The menu row no longer says '컵 대회 이어 하기'; the record '4강 진행 중' and the sentence under the hero say it instead.
- Shirts have four patterns only (plain, vertical, horizontal, sash); hoops and checks are missing.
- Shirt numbers on 3D players were not checked close up.
- Name break '엘리자베스 / 1세' leaves a short second line.
- tree/.work/shots and static_shots are not from my logged runs, so I left them (git-ignored).

## checks not met
- {"id": "measured time, software rendering", "value": "forward 294-332, strike 400-430, first career entry 622 ms", "target": "forward <= 210, strike <= 350", "pass": false}

## files
/tmp/claude-0/s/784790624879/scratchpad/t6/tree/docs/UI_KIT.md, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/stagekit.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/blades.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/menupics.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/sides.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/menu.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/css/k2.css, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/css/menu.css, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/css/fonts.css, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/core/sheets.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/index.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/flow.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/tools/check.mjs, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/tools/static_check.mjs

## pictures
/tmp/claude-0/s/784790624879/scratchpad/t6/kit_work/a_t.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/kit_work/a_p.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/kit_work/w_menu_d.png, /tmp/claude-0/s/784790624879/scratchpad/t6/kit_work/frames.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/kit_work/k_all.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/kit_work/doc.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/kit_work/cc.jpg

---

# modes

Piece D is built: settings, help, cup, dream team and practice, including the panel shown during a drill, are in the new look with real data. I walked all five on tablet touch, keyboard, a stubbed pad and phone touch with 0 failures and 0 console errors at the end. check.mjs has 0 FAIL and 11 warnings, the same count as the kit maker's twin. static_check, shot smoke, shot menus and modes_proof pass. hooked_proof has 1 failure of 37, in the career pre-match check, not in my files.

Settings: all 23 changeable options are there, plus the language line, 조작법 보기 and the save tab. F4 is solved: the line under the control scheme names screen buttons to a touch player and pad buttons to a pad player.

The HUD builder removed the letters A and B from the touch buttons while I was working. Help, practice and settings now use the words that are on those buttons (패스, 슛, 타격, 슬라이딩).

Cup: the other matches of a round now run live on the bracket itself. The golden goal is marked in the bracket, and the champion screen shows the trophy.

Dream team: one screen with five portrait slices and the 40-hero wall. Save slot, name, uniform and captain open as small sheets.

Practice: the drill panel stays at the top centre, with nothing in the middle of the pitch.

What the tests do not prove: cup results and drill goals were set by script, not won by playing. Pad and touch were simulated in a software-rendered browser, and nothing was tried on a real tablet.

## handover
EDITS OUTSIDE MY FILES (both small, both because the old tab class is gone)
- tools/shot.mjs: openTab now looks for .k2-tab and .k2-on.
- tools/career/hooked_proof.mjs: its settings() helper uses .k2-tab and .k2-set-list.

DELETED: src/ui/screens/tabs.js. Nothing imports it. Its old rules are still in css/ui.css and can go with the rest of that file.

NOT CHANGED: src/data/text_help.js, src/ui/keycaps.js and the logic files src/ui/tournament.js, dreamteam.js and practice.js. The F4 texts are in text_modes.js under OVER, so there is no merge conflict with trial 5.

FOR WHOEVER CHANGES THE TOUCH BUTTONS: the names in help and in the drill texts come from hint.* and hud.* through capTable() in help_body.js. Rename a button there and help and the drills follow. Two sentences in text_modes.js (set.desc.scheme.*.touch) and help.d.clash.touch name the buttons in plain words.

FOR THE CAREER BUILDER: hooked_proof.mjs line 183 reads the pitch name from '.ui-scr-body *' and '[class^=cr-]' on the pre-match screen. It finds nothing now, so its loading-screen check fails. The proof needs your new class.

A TRAP IN THE KIT: root.dataset.dev is written again on every press, even with the same value. A MutationObserver on it fires each time. Remember the last value and compare, as help.js and practice.js do.

WORTH MOVING INTO THE KIT LATER: slanted portrait slices and the hero wall (dream.js), small sheets that close with Esc, B, X or a touch outside (dream.js), bracket lines (cup.js), and hiding the HUD under a full overlay (one line in help.js and settings.js).

TEST SCRIPTS in /tmp/claude-0/s/784790624879/scratchpad/t6/modes_work: walk_set.cjs, walk_cup.cjs, walk_final.cjs, walk_dream.cjs, walk_prac.cjs (argument touch, kb, pad or phone), drill.cjs <t|d|p> <drill> [demo], many.cjs with the *_states.cjs files, calm.cjs.

## kept functions
Settings: 23 changeable options, language line, 조작법 보기 and the way back to its row, five tabs by touch, Q/E and LB/RB, save tab with three career slots (hidden during a match), instant saving, one line of explanation per option.

Help: five pages, three devices, two control schemes, following the device in the hand, rebound keys, rows left out when a pad has no such button, 처음 안내 다시 보기, overlay over a paused match. Looking at another device changes no setting.

Cup: team choice, difficulty, half length, hazards, resume, save and leave, give up with a question, forfeit, other matches of the round, golden goal, judged and forfeited marks, being knocked out and playing the rest, champion, titles counted, bracket redrawn when the cup changed elsewhere.

Dream team: 40 heroes, five slots, automatic place by role, swap, three saves, preset and own names, eight uniforms, captain and ultimate, save, delete, play with this team, question about unsaved changes, error messages, pick mode for other screens.

Practice: ten drills and free practice, team including saved dream teams, ball, dummy, endless energy, demonstration, passed marks and best times, next, again, list, try it yourself, remembered choices, live goal counters and time, first touch looks and second touch starts.

Deliberately different: the dream team opens on the captain's slot instead of the first, and the rest of a cup round runs on the bracket instead of a separate screen.

## open issues
- Nothing was tried on a real tablet or a real pad; speed and touch feel are unmeasured there.
- Cup results and drill goals were set by script. No cup was played through by hand, and no drill was passed by real play in my tests.
- Three drills (pass's neighbours aerial, combo and dodge) were not opened in a real match with the new panel; they share the same panel code.
- The dream team wall loads 40 portraits on first opening. I did not measure how long that takes on a slow device.
- On the phone the dream team wall leaves two empty cells at the end, and practice needs a swipe to reach the last drills.
- Typing a free team name needs a keyboard. A pad-only player can choose only from the preset names, as before.
- Settings can also open as an overlay over a match, but the game has no way to it from the pause menu, before or now. I checked it with one picture only.
- Labels in settings say '터치 버튼' while other texts say '단추'. I left the old labels.
- With the mouse on the back arrow, the kit's hover square touches the first letter of the title on desktop.
- On the uniform sheet the kit's sash runs through the number 10; it is readable but not pretty.

## checks not met
- {"id": "career/hooked_proof.mjs", "value": "36 of 37. The failure is '로딩 화면의 구장 이름이 경기 앞 화면과 같다': the proof reads old class names on the pre-match screen, which the career builder is rewriting", "target": "0 FAIL", "pass": false}

## files
/tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/settings.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/help.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/help_body.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/cup.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/dream.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/practice.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/text_modes.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/css/modes.css, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/tools/shot.mjs, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/tools/career/hooked_proof.mjs

## pictures
/tmp/claude-0/s/784790624879/scratchpad/t6/modes_work/vs.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/modes_work/last.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/modes_work/sh_t.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/modes_work/sh_p.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/modes_work/sh_d.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/modes_work/wc_t.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/modes_work/wf.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/modes_work/cup_p.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/modes_work/dream_all.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/modes_work/dream_p.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/modes_work/wp_t.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/modes_work/wp_p.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/modes_work/dr.jpg

---

# front

Pieces B and C are built: team select, VS, pitch, match options with ball picker, loading, pause, halftime and result all have the new look with real data. They were checked on tablet, desktop and phone sizes.

**Gates:** all pass on the final code. check.mjs has 0 FAIL and the twin's 11 warnings. static_check passes, smoke is 3/3, menus 56/56 and --gamepad 1/1. Keyboard, pad, touch and phone walks have 0 failures and 0 console errors.

**One fault is still open, and it is not on my screens: about half of all cup matches can show the error box '문제가 생겼습니다'.** The commentary in src/ui/notices.js breaks when the match seed is 2^31 or higher. The untouched twin has the same fault, and so does the line in /home/user/game/herokick, so trial 5 is affected. The fix is one token. I tested it only in my browser and left the file alone, because the HUD builder owns it.

**I repaired one fault in the kit (src/ui/flow.js):** every screen change re-imported a module that was already loaded, which cost several frames while a match was drawing. With the repair, calling pause directly takes about 5 ms instead of about 900.

**Weakest points:**
- All timing comes from a software-rendered browser at about 5 frames per second.
- Touch and pad were simulated; nothing was tried on a real tablet or pad.
- China against Egypt on the VS screen is still yellow beside orange.
- VS now shows the two captains instead of all ten heroes, as in the design.

## handover
DO FIRST
1. src/ui/notices.js, in the line `this.lineSeed = (match && match.cfg && match.cfg.seed) | 0;`: change `| 0` to `>>> 0`. The same line is in /home/user/game/herokick/src/ui/notices.js (trial 5). Cup fixtures use a full 32-bit seed, so about half of them are exposed; quick matches stay below 2^31.
2. tools/career/hooked_proof.mjs line 183: add `, .k2-note` to the selector list.

REPAIRED IN THE KIT: src/ui/flow.js. LAZY is wrapped in `once(load)`, which keeps the promise of a loaded screen module. Repeating import() cost several frames per screen change. This may also explain the slow first career entry (622 ms) that the kit's maker reported; I did not measure that.

THE KIT SHOULD TAKE OVER
- src/ui/clash.js: facesOf (both teams' colours and pictures, also for a running match), markOf, dreamMark, fitText, plainId, class Clash.
- result.js: scoreLine and statTable, already shared with halftime.
- pause.js: keepScore, which leaves the score bar visible, and the classes k2-pause-on and k2-half-on that hide the HUD and touch pad.

DEAD CODE FOR THE MERGE: teamScreen, pitchScreen, vsScreen and matchupEl in bodies.js; the `result` values in balance_hud.js, because resultfx.js now has its own times.

CHANGED OUTSIDE MY FILES
- Old class names replaced by new ones: src/scenes/uilab.js line 263, tools/feelprobe/browser.mjs, tools/career/hooked_proof.mjs (loading lines only).
- tools/career/generic_shots.mjs: new names, and the VS checks now expect two clubs and two captains. The check for ten faces is gone, because the design has no ten faces.
- tools/shot.mjs still looks for '.ui-btn-go' and falls back without harm; I did not edit it.

TRAPS
- In a running match cfg.home and cfg.away are resolved team objects, not ids.
- A shirt pattern is a number; a string gives a sash.

TEST SCRIPTS in /tmp/claude-0/s/784790624879/scratchpad/t6/front_work: snap.cjs (pictures and audit), live.cjs, walk.cjs, cup.cjs cup|watch|dream, calm.cjs, seed.cjs, pausems.cjs. TREE=<path> runs those that use lib.cjs on the twin.

## kept functions
**Team select:** own team, opponent and both teams when watching; eight nations, dream teams and random; six real numbers; last choice remembered; back one step.

**Pitch:** eight pitches and random, with texts and properties.

**Options:** match time, difficulty, ball, hazards, ki speed, full ki at the start, watching; same saves.

**VS:** start and back, same return values.

**Loading:** the bar never runs backwards; tips name the buttons of the device in use (checked after a tap).

**Pause:** resume, restart, view saved at once, help, quit. In cup and career there is no restart, and a forfeit question appears instead. Focus returns to the same row after help or after answering No. No menu sounds.

**Halftime:** any key, button or tap starts the second half; the pause button stays usable.

**Result:** win, loss, draw, golden goal, decision, cup and watched match; rematch, menu or bracket; new records; best player; the first press skips the beats.

**Changed on purpose:** VS shows two captains instead of ten heroes.

## open issues
- The cup error box is not fixed in the tree; see the first point of the handover.
- All times come from software rendering at about 5 frames per second. Pause, screen changes and result beats should be felt on the owner's tablet.
- Touch and pad were only simulated.
- China against Egypt on VS: yellow and orange, both on amber ground. The white cut and the crests separate them, but it is the weakest pair.
- VS shows only the two captains. The old screen showed all five heroes of each side; they now appear on team select.
- A career player as best player gets his shirt with name and number, because there is no large picture of him.
- The real career flow uses its own pre-match and post-match screens. My VS and result screens for career matches were reached only through the test scripts.
- A dream team with a black kit has a black plate on the HUD score bar, but its trim colour (red) on my screens, because black cannot be seen on the dark menus.
- Dream team names that are too long for the team strip are shown there as '드림팀 2'. The full name stands in the large team line.
- The result has eight statistic rows instead of the prototype's seven, because I kept 타격. The four arcade records stand in a row at the bottom left instead of one gold line under the best player.
- '엘리자베스 / 1세' still leaves a short second line.

## checks not met
- {"id": "cup flow through the real menus", "value": "my screens 6/6, but 1 console error and the game's error box in 1 of 2 runs, caused by src/ui/notices.js", "target": "0 console errors", "pass": false}
- {"id": "career hooked_proof", "value": "36 PASS, 1 FAIL: its old selector does not find the pitch name on the rewritten pre-match screen. The name is there; with the selector corrected in a copy the play group is 6/6. Run before the flow.js repair", "target": "0 FAIL", "pass": false}

## files
/tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/teamselect.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/vs.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/pitchselect.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/matchoptions.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/ballpick.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/loading.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/pause.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/halftime.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/result.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/resultfx.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/clash.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/text_front.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/css/match_menus.css, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/css/resultfx.css, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/flow.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/scenes/uilab.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/tools/feelprobe/browser.mjs, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/tools/career/hooked_proof.mjs, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/tools/career/generic_shots.mjs

## pictures
/tmp/claude-0/s/784790624879/scratchpad/t6/front_work/final_t.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/front_work/final_d.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/front_work/final_p.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/front_work/t_dreams.png, /tmp/claude-0/s/784790624879/scratchpad/t6/front_work/t_vs_chn_egy.png, /tmp/claude-0/s/784790624879/scratchpad/t6/front_work/d_half.png, /tmp/claude-0/s/784790624879/scratchpad/t6/front_work/c_cup_result.png, /tmp/claude-0/s/784790624879/scratchpad/t6/front_work/c_watch_result.png, /tmp/claude-0/s/784790624879/scratchpad/t6/front_work/c_dream_pause.png

---

# career

Piece E is done. The whole career mode now has the new look: slots, create in seven steps with the own Korean keyboard, look, hub, player, league, prematch, post, season end, sign, news, options, save and load by code.

I played a whole season by touch in the real game at 1000x609, from the title to season 2. That is 7 real matches wound forward by script, with 0 console errors. The same walk ran on the phone size, and a stubbed Xbox pad played a shorter round. I looked at every screen on the way.

The final flow_proof run (all groups except the picture group 'shots') has 0 FAIL on 1000x609, 844x390 and 1280x720. hooked_proof is 37/37. check.mjs has 0 FAIL and the same 11 warnings as the start. static_check and smoke pass.

What a player notices:
- The ground picture behind hub, prematch and news grows with the league.
- The shirt has the club's real pattern, with name and number.
- Experience, training, popularity and money count up one after another with sound. A level-up is a short strike across the screen ('레벨 2, 포인트 4개를 얻었습니다').
- At season end the rank counts down from 8th, a title win strikes, then the offers appear.
- Signing needs a 0.8 s hold and draws the name; releasing early runs it back.

Weak points: nothing was tried on a real tablet or a real pad. The scripted player stands idle and loses every match, so title and transfer offers were only seen with generated seasons, not in a season played for real. Striped shirts have a plain rectangle behind name and number that looks a little cut out.

## handover
STRUCTURE. Shared parts of the career are in the new src/ui/screens/career_parts.js: shirtOf (dressed shirt with name and number), bodyOf (3D body and face), careerBar, leagueTable, reel, pop, strike, holdOn, tintOf, groundOf. It is loaded only with the career.

bodies.js: teamScreen, pitchScreen and vsScreen had no caller left, so I removed them. The file now only re-exports kitart.js, because index.js, flow.js and career.js still load it as ui.kx.

CHANGES OUTSIDE MY FILES
1. src/ui/blades.js, place(): one added condition (the 'held' state and the same parent). Before, ui.confirm opened over a held screen was mounted under it and could not be seen. Keep this when merging.
2. tools/career/flow_proof.mjs: only 'post.auto' now waits 2600 ms instead of 900, because the level-up strike covers the list at 900 ms. No expectation and no selector changed by me.
3. tools/career/hooked_proof.mjs line 183: selector '.ui-scr-body *' became '.k2-bar *'. The other changed selectors there (loading, settings) are from other builders.

FOR THE KIT TO TAKE OVER
- kit.shirt has only four patterns and the wrong ones for clubs; dressShirt in career_art.js plus shirtOf do hoops, stripes and sash.
- The kit's rule for text on the accent colour can fall under 4.5 contrast; tintOf in career_parts.js guarantees it.
- list.choose during build takes the focus, so focusKey is ignored; use list.mark when Enter should fire the plate.
- '.k2-item.k2-focus' turns text white on keyboard and pad. An own white tile needs a stronger rule (see .cr-slot).
- No style for a dangerous choice in dialogs, no Tab/Y key cap, no 'trophy' ground.

CLEAN-UP AFTER THE MERGE: src/ui/kitx.js is mostly dead. Only careerSheet, toast, saveSign and clearLayer are still imported.

MERGING css/career.css: take the whole file, the old one is fully replaced.

TEST SCRIPTS in /tmp/claude-0/s/784790624879/scratchpad/t6/e:
- seas.cjs t|p plays a season by touch in the real game.
- pad.cjs is the pad round.
- pic.cjs <scenes> t,d,p makes pictures with measuring; scene names are in scenes.cjs.
- burst.cjs takes picture series of the rewards.

## kept functions
All kept, on keys, pad and touch, unless named:
- Slots: continue, start new, load by code, manage, warning when nothing can be saved, broken save shown as such.
- Save care: export code with copy, paste code with error text, empty a slot with a question first; also the 'save' tab in settings.
- Create: own player or six presets, random player, nation by continent, Korean and Latin name, suggested names, number 1 to 99 with hold for tens, role and foot, height and weight with their effects, look with random, points with recommended and reset, card, first club, step back and jump by the rail. Goalkeeper stays locked as before.
- Own keyboard: composing Korean, English, shift, delete, length limit, bad names refused.
- Hub: next match, table, calendar, season goal, coach's advice on difficulty, last news, options (difficulty, match length, automatic points), season end entry.
- Player: spend and take back points, recommended, reset for coins, extra training, automatic training choice, look change with boots price, rename, unsaved-points question, gains shown after spending.
- League: table, fixtures and results, scorers and assists, scout report, old news.
- Prematch: comparison, three missions to choose, reward line, line-up, kickoff, back.
- Post: counting rewards, first press skips and second goes on, forfeit, to hub, to points, automatic points question.
- Season end: rank, prizes, promotion and relegation, offers with a recommended one, no-offer case, top-of-game case.
- Sign: hold 0.8 s, early release runs back, think again, renewal.
- News: board and weekly paper, first news and re-reading.
- Q/E and LB/RB between tabs, back order, focus memory, return values, saves and sounds are as before.
Dropped: one notice text, see openIssues.

## open issues
- Not tried on a real tablet or a real pad; touch and pad are simulated.
- Real season walks were played by an idle player who loses all matches. Winning seasons, transfer offers and the second league were only seen with generated seasons in the harness.
- Striped and hooped shirts leave a plain rectangle behind name and number; the edge is hard.
- Body step shows a white silhouette with a ruler, where the old screen drew a full figure. The 3D body is only in the look step and look room, as ordered.
- The sentence '영웅 영입 상점은 준비하고 있습니다' is no longer shown on the player screen; its text key still exists.
- The paper on the sign screen is a drawing: club name and '입단 계약서' stand close together, and the measuring script reports 5 to 14 px overlap of their boxes. I looked at it and the letters do not touch.
- League page '지난 기사' and the options screen are rather empty on the right side, especially early in a career.
- Two clubs of the first league are yellow (골목대장, 번개), so their accent colour looks alike. 번개 was grey before.
- The slots screen reads the save files in the background to show the right shirt number, because the save summary does not contain it.
- I did not measure the first entry into career (the kit maker saw 622 ms).
- flow_proof group 'shots' was not run; I made my own pictures instead.

## checks not met


## files
/tmp/claude-0/s/784790624879/scratchpad/t6/tree/css/career.css, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/data/career/text_career.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/career.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/career_view.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/career_keys.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/career_art.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/career_parts.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/career_slots.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/career_create.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/career_hub.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/career_player.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/career_league.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/career_prematch.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/career_post.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/career_season_end.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/career_sign.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/career_news.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/career_save.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/screens/bodies.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/blades.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/tools/career/flow_proof.mjs, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/tools/career/hooked_proof.mjs

## pictures
/tmp/claude-0/s/784790624879/scratchpad/t6/e/out/season_t.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/e/out/season_p.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/e/out/pad_d.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/e/out/rewards_t.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/e/out/screens_t.jpg

---

# hud

The match HUD is rebuilt in the new design and works by touch, keyboard and simulated pad. That covers the score bar, faces with energy bars, own-player plate, straight radar, gauge at the feet, name tag, notices, touch buttons at their old places and sizes, and key caps for 8 seconds.

**Goal scene:** I kept the approved outlined '골!!'. In a mock-up, the design's goal plate covered the scorer in near goals on grass and ice. The scorer's name now sits in a small white plate with a team bar. In the near and far goals I looked at on ice, sand, palace and grass, ball and scorer stay visible.

**Trial 5 list:**
- '완벽!' now ends when the clash cut-in starts. The old tree still showed both; the new one does not.
- '관전 중' stands under the score when nobody plays.
- The touch buttons are there from the first moment of a match started by finger, and after a restart.

**Ball never covered:** the first whole touch match found one notice over the ball during a goal scene, and a phone match found the small pass label over it. I fixed both, then played one more whole match each on tablet and phone size (30-second halves): no notice over the ball.

**Hits:** frames of a strike, slide, PERFECT shot, special and clash looked equally strong before and after.

**Cost per frame:** slightly below the old HUD, with about 30% fewer style recalculations.

Everything ran in a software-rendered browser with simulated touch and pad. Nothing was tried on the owner's tablet.

## handover
MERGE
- All changes are in the files of piece F, plus one small repair in a kit file, src/ui/text.js. Its touch button names were still letters; KEY_NAMES.touch now holds the button names and the {HIT} / {SLIDE} texts are filled.
- New and changed HUD texts are in src/ui/text_hud.js.
- Cut-ins (cutin*.js, cutin.css) are untouched.

HOW IT WORKS
- Sizes: .hud-root carries k2-vars and its own --u (1000x609 based; phone 880x440 based). In code it is hud.u. #hk-hud and #hk-cutin keep the old 720-based --u for the cut-ins.
- hud._toScreen projects with the camera matrices and a cached canvas size. It matched stage.worldToScreen exactly in 511 samples. The old call read the page layout about 20 times a frame.
- Movable labels (hudhelp._place) hide while every place they could take is on the ball. Centre notices fade to 0.1 while the ball passes behind them.
- Practice: notices and praise words sit lower (class hud-practice), below the drill panel of the modes builder.
- touch.js _follow switches a single human between keyboard and touch by the last device used. It stays off with two humans or when the address fixes the device.

WHAT THE KIT SHOULD TAKE OVER
- unit(), plateOf() and emOf() from hud.js: HUD unit, readable team plate colours, text width estimate.

TEST SCRIPTS in /tmp/claude-0/s/784790624879/scratchpad/t6/hud_work (sh new.sh node ... for the tree, sh twin.sh node ... for the twin)
- tmatch.cjs: whole match by touch with ball coverage
- cost2.cjs: cost per frame
- finger.cjs: title to match by taps
- grade.cjs: save word against clash
- prac.cjs, pad.cjs, con.cjs + con.py (contrast), audit.cjs, goals.cjs, hits.cjs

## kept functions
KEPT
- Score bar: score, clock, period, late-clock colours, golden goal badge, '관전 중' tag.
- Faces: energy, knocked-down state, controlled player, star of the own career player, teams without specials.
- Own plate: number, name, captain, energy, stamina, tired state. Radar with its setting. Pause button.
- Notices: banner ranks and priorities, goal word with side choice, praise words, combo counter, special and defence results, PERFECT words, chain notes, alerts, commentary line with its setting, view toast, edge darkening, tension sounds.
- Help: practice tips and counters, first-match tips, gauge with avoidance and release mark, pass name, receiver mark, edge arrow with distance, header ring, tackle chip, special ready / refused / too far, stamina bar, save prompt and clash fallback, off-screen arrow, press flash in the freeze.
- Boards and hiding: intro board, hiding at half time and in goal scenes, score hidden in practice.
- Touch: all zones, slides, holds, sizes and places of the seven buttons and the stick.

NEW
- Name tag over the controlled player.
- Captain's energy as a ring on the 궁극기 button.
- Automatic change between keyboard and touch.

REMOVED BY THE DESIGN
- Position letters and captain caps on the faces, energy cost notches, hanja icons, letters on the touch buttons.
- Key caps no longer stay for the whole match: 8 seconds after each kickoff or device change, then only for a ready special or ultimate, mashing and the goalkeeper's throw. In practice they always stay.

## open issues
- Nothing was tried on a real tablet, phone or pad. Touch, pad and frame times come from a software-rendered browser on a busy machine.
- The design's goal plate is not used, on purpose: it covered the scorer in near goals.
- controls_proof, feelprobe and goal_scene_proof ran before the last small edits (labels hiding on the ball, distance plate beside the edge arrow, colours of disabled buttons and keys). After those I re-ran check, static_check, smoke, the clash test, the career play and quit proof, the cost measurement and new pictures.
- A lob flying high can pass behind the score bar: 7 samples in one phone match, 0 in the last two matches. The bar is a fixed part, so I left it.
- The ring, the arrow over the player and the star tag of the career player are drawn by src/gfx/chars/markers.js and keep their old style. The dark star tag next to my white name tag looks slightly different.
- With a match forced to the pad by address, the key caps show keyboard letters until the first pad input. I did not check this in a normal start with a pad.
- Drill panel against notices was checked by picture on tablet and phone, not on desktop.
- On the phone the right-hand face strip stands close to the score bar, about 5 px, because the pause button needs its place.

## checks not met
- {"id": "DOM changes per frame, tablet", "value": "new 3.9, old 2.9; the extra one is the moving name tag. Measured before the last speed work", "target": "not above old", "pass": false}

## files
/tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/hud.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/hudhelp.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/notices.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/touch.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/tiers.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/cuelook_hud.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/text_hud.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/src/ui/text.js, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/css/hud.css, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/css/hudhelp.css, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/css/notices.css, /tmp/claude-0/s/784790624879/scratchpad/t6/tree/css/touch.css

## pictures
/tmp/claude-0/s/784790624879/scratchpad/t6/hud_work/s_fin.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/hud_work/s_f.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/hud_work/s_nc.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/hud_work/s_nn.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/hud_work/s_ng.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/hud_work/s_ng2.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/hud_work/goal_plate_vs_word.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/hud_work/s_oldhits.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/hud_work/s_nh.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/hud_work/s_nh2.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/hud_work/s_pad.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/hud_work/s_prac.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/hud_work/s_gen.jpg, /tmp/claude-0/s/784790624879/scratchpad/t6/hud_work/s_au.jpg