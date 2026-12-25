# FIXLIST: release audit, after the sceptic's pass

고침 상태 (2026-12-25): 스무 가지를 모두 고쳤다. 무엇이 어떻게 바뀌었고 무엇이 남았는지는 `docs/NEXT.md` 의 '시험판 7: 출시 고치기' 에 있다. 아래의 줄 번호는 고치기 전의 것이다.

Tree: `audit/tree/herokick`. Compared with the live repository only the props bundle differs, so the line numbers hold for live, but not always after the missions bundle is merged (noted where it matters).
Order = order of repair. Nothing is a blocker: no finding loses a career, and no match was found that cannot be finished.
"Proven" = I ran it with and without the repair in a browser (desktop Chromium, software rendering, repair patched in on the fly, files untouched). "Code" = read only.
Sceptic's scripts: `audit/scep/*.cjs|*.mjs` (`export NODE_PATH=$(npm root -g); nice -n 15 node <script>`), pictures in `audit/scep/shots/`.
Bundles: MIS missions, SND sound, CHR cheers and styles, PRP props.

Files that a bundle also changes: `src/gfx/chars.js` (CHR), `src/ui/index.js`, `css/career.css`, `css/match_menus.css`, `career_style.js`, `career_prematch.js` (MIS), `src/audio/*`, sound rows of `settings.js` (SND), `src/gfx/lookroom.js` (CHR). Do 1, 2, 3, 4 first: they touch files that no bundle touches (main.js, index.html, debug.js), except the audio twin in 1.

---------------------------------------------------------------- MAJOR

## 1. NEW-SOUND  The game stays silent for the whole visit when the first touch is a finger  (proven)
- Where: `src/main.js:17` and `188-207`; same pattern in `src/audio/index.js:27` and `180-190` (`_armGesture`).
- Cause: for a finger `pointerdown` is not a user gesture for the browser, `pointerup` and `touchend` are. The first event starts the sound too early, it is refused, and the listeners are already removed. Measured: sound engine still `suspended` after 5 taps, menu reached. With a mouse it runs. In a frame it also runs when the host page was touched before; that may be why the owner hears sound. Hiding and showing the tab also wakes it.
- Repair: add `'pointerup'` to `UNLOCK_EVENTS`; in `onFirst` do not `disarm()` first, but only when the unlock really returned true (then emit `audio:unlocked`). Same change in `_armGesture`.
- Test: `aud2.cjs now touch top` = suspended after 5 taps, `aud2.cjs fix touch top` = running after tap 1. A test must not call `page.evaluate` before the tap: Playwright grants a gesture with it and hides the fault.
- Bundle: main.js none; `src/audio/index.js` SND (tell that builder).

## 2. NEW-FULLSCREEN + FIRST-6  Full screen and landscape lock never happen with a finger; the upright screen gives no way out  (full screen proven, second line code)
- Where: `src/main.js:209-221` (`wireFullscreen`); `src/ui/text.js:7` (`system.rotate`), `src/main.js:173`.
- Cause: same as 1. The request on `pointerdown` is refused ("Permissions check failed") and the listener is gone. FIRST-6 assumed that one tap works; it does not. Upright with rotation lock the player sees one sentence and is stuck.
- Repair: use `'pointerup'` instead of `'pointerdown'` in add and remove. Then add a second line to the overlay: '화면을 한 번 눌러 보세요. 그대로면 화면 회전 잠금을 풀어 주세요'.
- Effect to announce: tablets and Android phones go full screen at the first tap, as ARCHITECTURE 17.5 already specifies. iPhones will not.
- Test: `fs2.cjs now` = false after three taps, `fs2.cjs fix` = true. Overlay: 390x780 touch, look at the picture, also `?textzoom=1.3`.
- Bundle: none.

## 3. ROB-1  Match freezes without a word after a touch outside the frame  (proven)
- Where: `src/main.js:155-158`; `src/ui/touch.js:420-422`.
- Cause: `blur` pauses, only `focus` resumes, and `touch.js` prevents the default action, so touching the game never brings the focus back.
- Repair: after main.js:158 `window.addEventListener('pointerdown', () => { if (sys.has('blur')) { window.focus(); sys.remove('blur', 'hidden'); } }, true);`
- Test: `ifr.cjs now` = tick 155, paused after 5 taps; `ifr.cjs fix` = 1 tap, pause menu, "계속", play goes on. Real host page not tried.
- Bundle: none.

## 4. ROB-2 + ROB-8  Black page, or one English line without a button, when a file is lost before the menus exist  (proven for a lost and a hanging module)
- Where: `index.html:12-24`; `src/core/debug.js:238-252` (`showError`); `src/scenes/boot.js:4-11`; `src/gfx/stage.js:38` (no WebGL); `src/main.js:239-253`.
- Cause: nothing is on the page until the UI module has loaded, and `showError` prints only the raw message when there is no UI. ROB-8: after a late return of the graphics context `data-hk` stays `error` (harmless today, but the new guard would read it).
- Repair:
  1. Static text '불러오는 중이에요' in `#hk-system`.
  2. A small classic script FILE before the module (inline is blocked by the host's rules; put it under `src/` so that `publish_tree.mjs` copies it). It listens for script errors and for "no new file for 25 s" while `data-hk` is `loading`, then shows '불러오지 못했어요. 인터넷 연결을 확인해 주세요' and the button '다시 불러오기'.
  3. `showError` without UI shows the same sentence and button, the technical text small below. No WebGL gets its own sentence: '이 기기나 브라우저에서는 3D 화면을 열 수 없어요. 다른 브라우저로 열어 주세요'.
  4. In `webglcontextrestored` set `data-hk` back to `ready` if this timer had set `error`.
- Test: `boot.cjs now dep` = empty page, 0 buttons; `boot.cjs fix dep|hang|ok` = sentence and 1 button / the same / normal start without leftovers (my guard text is in that script; its limit was 8 s, take 25 s). Then `rob/p1_boot.mjs roster`, `rob/p2_nogl.mjs`, `rob/p7_ctx.mjs` (these three not re-run by me).
- Bundle: none.

## 5. ROB-3 + ROB-4  Lost hero files turn heroes into dolls for the whole session; a file that never answers holds the loading screen at 99 % for ever  (proven)
- Where: `src/core/assets.js:47-72` (get, track, image); `src/gfx/gltf.js:88, 130, 177`; `src/gfx/chars.js` `_acquire` (about 285) and `ensureLib` (about 157-175).
- Cause: failures are kept as `null` in three places and there is no time limit. The auditor's repair (assets.js and gltf.js) is NOT enough: match 2 still showed 10 dolls, because `chars.js` takes the resting doll again and keeps the empty clip library.
- Repair:
  1. `assets.get()`: three tries (0.5 s, 2 s), `null` only for 4xx, otherwise throw; drop the cache key on failure. Abort when no data has arrived for 15 to 20 s (not a limit on the total time). The same limit in `image()`.
  2. `gltf.js`: when there is no source, delete the entry of `state.glb` / `state.tex`.
  3. `chars.js`: take a resting doll only when `ph` is set or the manifest has no `heroes/<id>.glb`; when the library is null, set `libPromise = null` (same for `partyPromise`, `moPromise`).
  `animlib.js` needs no change: its requests already go through `assets.js`.
- Test: `glb.cjs now|assets|full glb` = dolls in match 2: 10 / 10 / 0. `glb.cjs full clips` = library back in match 2. `hang.cjs 'heroes/.*glb'` = 99 % for 55 s; with `fix` the match runs.
- Bundle: `chars.js` CHR. Repair after that merge; the other two files belong to nobody.

## 6. ROB-5  One lost file in the menus throws the player out, or shows the career without its slots  (code; retry behaviour of Chromium proven)
- Where: `src/ui/flow.js:31-35` (`once`), `src/ui/screens/matchoptions.js:17` (raw import of `ballpick.js`: this one gave the auditor's error, not `once`), `src/ui/flow.js:193`, `src/ui/index.js:20, 97`, `src/core/sheets.js:46-56`.
- Cause: imports are never repeated and a lost style sheet is only logged.
- Repair: one shared helper that tries again after 0.6 s and 2 s, used at these five places; `sheets.js` inserts the link again up to twice. If all tries fail, keep today's behaviour.
- Test: `mod.cjs` (Chromium fetches a lost module again; a lost inner module needs up to two retries), `rob/p11_off2.mjs quick`, `rob/p13_css.mjs`. Safari and Firefox may remember a failed import: not known.
- Bundle: `src/ui/index.js` MIS (other lines).

## 7. FIRST-5  The player in the style shop is 64 x 64 px  (proven, looked at)
- Where: `src/ui/screens/career_style.js:60`; the rule exists at `css/career.css:613`.
- Cause: the canvas never gets its class.
- Repair: `r.el.className = 'cr-room3d';` directly before `box.prepend(r.el);`.
- Test: `ui.cjs shop now` = 64x64, `ui.cjs shop fix` = 480x355, picture `cmp_shop.png`. Also with `?textzoom=1.3` and 1600x900 (not looked at by me).
- Bundle: MIS (same file, other lines), CHR (`lookroom.js`). Do it after both merges and check that the line survived.

## 8. FIRST-1  The first quick match of a newcomer is a heavy defeat  (repeated in short)
- Where: `src/ui/flow.js:110-124` (`initialPick`), `src/ui/screens/cup.js:361-362`.
- Cause: without a saved choice the game takes 보통 and 2-minute halves.
- Evidence: beginner bot, not a person. Auditor: 0 wins in 24 on 보통. My short repeat: 0 of 6 (average 2.0 : 7.2) on 보통 / 2 min, 4 of 8 (2.5 : 2.3) on 쉬움 / 1 min.
- Repair: only where `last` has no valid value, use `'easy'` and `60` in these two files. Leave `balance.js:708` and `tournament.js:83-84` alone, so that rules and proofs keep their defaults. A saved choice stays.
- Test: empty storage, 빠른 대전 and 컵 대회 show 쉬움 and 1분; with a saved `last` nothing changes; `modes_proof.mjs`, `flow_proof.mjs`. The pictures of `uilab.js:100` change: expected.
- Bundle: none.

## 9. FIRST-2  First-match tips explain buttons that are not on the screen  (code)
- Where: `src/ui/hudhelp.js:983-1010` (`_tips`), order in `src/ui/cuelook_hud.js:24`, times in `src/data/balance_shot.js:83`.
- Cause: the tips follow a clock and ignore who has the ball. Auditor's count: own ball in 25 to 29 % of the time while 패스, 슛 and 크로스 are explained.
- Repair: do not start a line, and stop the clock, until it fits: pass, shoot, cross with the own ball, tackle and switch with the opponent's ball, longest wait about 12 s. `showTicks` 150 to about 240. The extra 궁극기 line is optional.
- Test: `first/tipwin.mjs` and `first/tips.cjs` before and after; all lines still come in one match. A comment asks for the sprint line within the first 10 s; I found no gate that checks it, today it already comes later.
- Bundle: none.

## 10. FIRST-3  On low phone screens the last menu rows lie under 설정 / 조작법 / 타이틀로  (proven, looked at)
- Where: `css/menu.css:34-41`.
- Cause: six rows of 44 px plus the tools need about 355 px. At 844x340 and 667x331 a tap on 관전 opens 설정; at 740x305 수련 opens 설정 and 관전 is outside.
- Repair: `@media (max-height: 380px)`: `.k2-main-tools { top: 4px; bottom: auto; left: calc(150px + var(--safe-l)) }`, list `top: 58px`, row height and line height `min(44px, calc((100dvh - 62px) / 6))`. Exact text in `ui.cjs` (`MENU`).
- Test: `ui.cjs menu now|fix`: with the repair all nine entries answer at 844x340, 740x305, 740x360 and 667x331. Picture `cmp_menu.png`.
- Bundle: none.

## 11. FIRST-4  Columns cover each other on small phones  (proven, looked at)
- Where: the divisor 880 in `css/k2.css:23` and `24`, `css/career.css:512`, `src/ui/stagekit.js:232`, `src/ui/hud.js:62`.
- Cause: the layouts need about 950 units of width. It is worse at 667x375 than the auditor saw at 740x360: the whole 승점 column of the league table is covered.
- Repair: 880 to 960 in all five places together.
- Test: `phone.cjs now|fix 740 360` and `667 375`: covered texts in hub, player, league, pre-match: 740x360 4 to 0 real ones, 667x375 10 to 0. Match display looked at (`cmp_hud.png`): fine, slightly smaller. The creation screens were not looked at. Reported leftovers "최태윤 x 9" (shirt) and "왼쪽 스틱" (practice, a line break inside one text) are not faults.
- Bundle: `css/career.css` MIS (other lines).

---------------------------------------------------------------- MINOR (cheap, in this order)

## 12. RIGHTS-1  No page says who made the game, how to reach them, that names are invented and pictures AI-made  (code; lowered from major)
- Where: `src/ui/screens/settings.js:34-39`.
- Why lowered: no broken duty is shown. The marking duties name a distributor of rated games and an 인공지능사업자; whether they bind the owner is open. But it is cheap and should be there before strangers get the link.
- Repair: a line '게임 정보' at the end of the 화면 tab opens one scrolling page, sizes through `fz()`: version; '구단, 선수, 대회 이름은 모두 지어낸 것입니다. 실제와 관계가 없습니다'; '그림, 3D 모델, 음악, 목소리는 생성형 인공지능으로 만들었습니다'; '기록과 선수 이름은 이 기기와 내 계정에 저장됩니다. 진짜 이름을 쓰지 않아도 됩니다'; '빛이 번쩍이면 어지러운 분은 번쩍임 줄이기를 켜 주세요'; three.js (MIT), Wanted Sans, East Sea Dokdo (SIL OFL 1.1). Maker and contact only when the owner has given them.
- Test: open it at 1000x609, with `?textzoom=1.3`, and at 1600x900. Check who can read `data/users/<id>` on the host before the storage sentence goes in: not verified by anybody.
- Bundle: `settings.js` SND (sound rows).

## 13. FIRST-8  경기 설정 cannot be scrolled on short screens  (proven, looked at)
- Where: `css/match_menus.css:156`.
- Repair: add `bottom: 4px;` to `.k2-opt-list` in the phone block; the kit then scrolls by itself.
- Test: `opt.cjs opt`: 740x360 and 740x305, after a swipe 관전 is fully visible; 844x390 unchanged.
- Bundle: MIS (same file).

## 14. FIRST-7  The loading screen explains 궁극기 and 필살 세이브 before a career match  (code)
- Where: `src/ui/screens/loading.js:14, 40`. Tip 5 (moon pitch) does not fit either.
- Repair: when `params.intent.context.mode === 'career'`, choose only from tips 0 to 2.
- Test: open a career kick-off three times. Bundle: none.

## 15. FIRST-9  종합 is lower than all four values below it  (measured)
- Where: `src/ui/screens/career_prematch.js:48`; line 67 in the missions bundle.
- Evidence: `ovr.mjs`: in 15 of 16 neighbourhood sides, for example 31 above 58, 49, 61, 56.
- Repair: leave the 종합 row out of this table (one line). No rule changes.
- Test: picture of the pre-match screen; no tool reads this row. Bundle: MIS, so after the merge.

## 16. FIRST-10  '다음 시험판부터' and '시험판 2026' in front of strangers  (code)
- Where: `src/data/career/text_career.js:71, 80`; `src/ui/text.js:33`.
- Repair: '준비 중' for `career.later` and `career.attr.soon`, '이 능력치는 아직 올릴 수 없습니다' for the note, `title.ver` without 시험판.
- Test: search `src` for 시험판 in player texts; title and creation picture. Bundle: none so far (MIS uses its own text file).

## 17. RIGHTS-4  '번쩍임 줄이기' does nothing to the pitch lights  (code; auditor's measurement)
- Where: `src/gfx/stage/ambient.js:312`, `src/gfx/stage/director.js:299`; also `src/gfx/fx/index.js:475, 485` for the device setting.
- Why minor: the largest repeated change was 0.072 of full brightness, below the 0.1 that counts as a flash.
- Repair: with the rule of `calmMode` (`src/ui/blades.js:27`) skip `cue('strobe')` and use the slow `pulse` instead of `strobe` on the boards.
- Test: `rights/flash.cjs` with the setting on and off. Bundle: none.

## 18. ROB-7  The back button leaves a running match without a question  (code)
- Where: `src/main.js`; no `popstate` in `src`.
- Why minor: the career is safe, a match closed early does not count (CAREER_SPEC 13.4); only the running match is lost.
- Repair: at the start of a match with a human `history.pushState` once, on `popstate` open the pause menu and push again, stop at the end; all inside `try`. About 10 lines.
- Test: `rob/p7_ctx.mjs`, last step. A real phone gesture was never tried. Bundle: none.

## 19. ROB-6  A cup in progress is not in the account save  (proven with a stand-in store; lowered from major)
- Where: `src/core/store_migrate.js:34`; `src/ui/tournament.js:497`; `src/core/store.js:537-546`.
- Why lowered: `docs/NEXT.md` shows that the browser store works for the owner on the host. Only a second device or a blocked store is affected.
- Repair: add `'cup'` to `PROFILE_KEYS`, and let `abandonCup` write `{ v: 1, kind: 'none' }` instead of removing the key, otherwise the old cup comes back. Drop the one-time copy in `store.js`, or `cup` appears twice in the migration list (`tools/career/store_proof.mjs:533` expects the present list: a changed expectation with this reason).
- Test: `cup.mjs now` = cup gone after a reload, `cup.mjs fix` = cup there, and gone after giving up. Then `store_proof.mjs`, `compat_proof.mjs`, `modes_proof.mjs` (not run by me with the repair).
- Bundle: none. If time is short, leave this one out.

## 20. FIRST-11  Some kits look alike to red-green blind players  (calculated)
- Where: `src/ui/hud.js` `_dot`; `src/gfx/chars/markers.js:166`.
- Evidence: 18 of 168 pairs closer than 20 (repeated). No colour-blind person has judged it; the own player and the receiver have their own marks.
- Repair: only the radar: squares for the opponents in `_dot` (about 3 lines). The dashed ring on the pitch changes the look for everybody and is not worth it now.
- Test: radar picture at 1000x609 and 740x360. Bundle: none.

---------------------------------------------------------------- THROWN OUT, MERGED, CORRECTED
- ROB-8: no effect for a player today. Merged into 4.
- FIRST-6 as reported: its premise (one tap asks for full screen) is wrong. Merged into 2.
- RIGHTS-2, RIGHTS-5: no fault in the code. Moved to the owner's list. Law texts read again: 게임산업진흥에 관한 법률 제21조 ① 제4호, 시행령 제11조의3 ② ③ say what the auditor wrote.
- RIGHTS-3: not a fault. The owner asked for exactly this kind of name and `docs/NEXT.md:745` records it. Moved to the owner's list; the milder names are ready (see below).
- ROB-3, the auditor's repair: insufficient, see 5. ROB-4, "animlib.js:213": wrong place, see 5. ROB-5, "once() lost ballpick.js": wrong place, see 6.
- FIRST-11, dashed rings: dropped, see 20.

Milder names for `src/data/career/wordplay.js` only (auditor ran `wordplay_check.mjs` with them: 0 failures; not repeated by me). Old saves keep working because names are looked up by id:
빨래시아 > 빨래널었샤, 바위에른 뭔데 > 바위야 뭔데, 수월 블루윙크 > 수월한 윙크, 비버풀 > 비버네 풀장, 세배야 > 세뱃돈이야, 알까드시야 > 알 까드려요, 레알 마들렌 > 진짜 마들렌, 포옹 스틸러 > 포옹 또 포옹, 인정 유나이팅 > 인정합니다, 묘한 크레이프 > 묘하네 크레페, 미안 햄 > 햄이 미안해, 파울 말되니 > 이게 파울이니, 헐링 놀란 > 허얼 놀랐네, 손흥부자 > 손뼉 흥부자, 이강심장 > 두근 강심장, 팀 케이오 > 탕탕 케이오, 메리 어퍼컷 > 번쩍 어퍼컷, 유로파전 리그 > 해물파전 리그.

---------------------------------------------------------------- NOT SEEN BY ANYBODY
No real phone or tablet, no Safari or Firefox, not the real host page, nothing was heard. Items 1 to 3 should be tried once on the owner's tablet after publishing.

---------------------------------------------------------------- 소유자가 정할 것 (엔지니어가 정할 수 없는 것)
답을 주지 않으셔도 작업은 계속합니다. 답이 없을 때 어떻게 할지도 함께 적었습니다.
1. 말장난 이름을 어디까지 쓸지 정해 주세요. '레알 마들렌', '손흥부자'처럼 진짜 이름과 아주 비슷한 이름이 열여덟 개쯤 있습니다. 답이 없으면 지금 이름을 그대로 둡니다. 모르는 사람들에게 공개하기 전에는 미리 준비한 순한 이름으로 바꾸는 편이 안전합니다.
2. 그림과 음악을 만든 서비스의 이용 조건을 공개하기 전에 확인해 주세요. 특히 음악 다섯 곡(메뉴, 경기, 승리, 패배, 골든골)은 요금제에 따라 쓸 수 있는 범위가 다를 수 있습니다.
3. 무료로, 광고 없이 공개할지 정해 주세요. 법에는 개인이 돈을 벌 목적 없이 공개하는 게임은 등급 심사를 받지 않아도 된다고 적혀 있습니다. 이 게임이 여기에 해당하는지는 게임물관리위원회에 미리 확인받을 수 있습니다. 답이 없으면 광고와 결제를 넣지 않습니다.
4. '게임 정보' 화면에 적을 만든 사람 이름과 문의 주소를 알려 주세요. 답이 없으면 그 두 줄은 빼고 나머지만 넣습니다.
