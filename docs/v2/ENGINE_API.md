# ENGINE_API — 본 게임 장면 `v2g` 의 규약 (ENGINE 구역)

2026-11-18 · 셋째 판 (실제 지역 · 사람 · 새 인터페이스 기본값 · 그리는 해상도). 장면 코드는 `src/v2/game/`, 열기 `index.html?scene=v2g`(고르기 화면 첫 줄 = 에슈빌 오늘 밤), 검사 `node tools/v2/game_check.mjs`(시범 구간) · `node tools/v2/game_walk.mjs`(실제 지역을 새 단추로 걷기).
이 문서는 다른 구역(PLAY · WORLD · UI · STORY)이 **이 문서만 보고** 맞출 수 있게 적는다. 바꾸면 아래 "바뀐 것"에 한 줄.

## 바뀐 것

- 12-24 **ENGINE (5장 2차)** — §16 고침: `reliefTell` 이 센다 · `host.grip` = HOLD 자리 하나 · 떨어지는 쇠창살을 그린다 · 대화 그림을 정해 두는 `PAGES4` · 몸이 있는 손님 `sim.guests` · `duo.js` 한 곳에 여러 줄 · 도구 셋(`chapter5_beats` `chapter5_states` `chapter5_refs`).
- 12-24 **PIECE 4, HOST** (§16, 영어): 조건을 읽는 하나의 함수 `scene.conds` · `shutIf` / `says` · 움직이는 돌과 발판 · 안개와 멈춘 불(`src/v2/game/movers.js`) · `play.ally` 의 새 모양 · 기다리는 브란(`area.waits`) · 5장의 터치 봇(`tools/v2/chapter5_play.mjs`).
- 12-23 **STAGE, 4차** — 2장의 영화와 앉는 자리(§14.9): `src/v2/game/films2.js`(`FILMS2` · `PAGES`), `stagecam.js` 의 `sit · seatFor · getUp · hold · beside · _bring`, `storyhost.js` 의 `_turn`(알림이 하나씩 차례로 나온다, 2장만) · `SHOTS[…].built`(한 일을 먼저 지어 놓고 찍는다), 사람 줄의 `until: 깃발`, `tools/v2/stage_check.mjs --piece 2`.- 12-23 **ENGINE, piece 2 round 2 — the changing world** (section 15, English; find the places in `index.js` by `PIECE 2`). New: `parts.js`, `lights.js`, `stilled.js`, `mirrors.js`, tools `chapter4_beats.mjs`, `chapter4_states.mjs` (both on `chapter4_page.mjs`). Chapter 1 is drawn as before, with one line changed: a dark sky keeps its own colour (no difference seen in the ossuary).
- 12-23 **STAGE — 이야기 장면의 카메라** (section 14; find the places in `index.js`, `people.js`, `storyhost.js` by `STAGE`). ① **`src/v2/game/stagecam.js`** `StageCam(host)` = `host.dir`: directs every dialogue by itself, plays the films, leans to the first of each kind of enemy. ② **`src/v2/game/films.js`** `FILMS`: the great moments. ③ `tools/v2/stage_check.mjs` measures every page. The save is untouched (its own key `bn.v2.met` for the kinds he has met).
- 12-23 **LOOK2 — second look** (find the places by `LOOK2`): ① `charr.js`: a soft shoulder over `cr.knee` (0.6; the hero 0.92; hue kept) before flash / fog, so white cloth keeps its folds; `people.js` `LIT` 0.82 = the townspeople's share of the light where they stand. ② `index.js` `_occ` (who hides the hero): only what is DRAWN counts - not blockers, railings, candles, the cemetery gate; walls, stairs and tall-collision props up to their drawn height. ③ the queen has `RIM_QUEEN`, a brighter tint and a cold light on the floor; the plague corpse a dead-flesh tint. ④ `glr.wind(t)` before the area's static meshes, `glr.wind(0)` after. ⑤ `worldrings.js`: on a wall the ring is a wide faint wash, the thin line stays on floors. ⑥ the sky's haze reaches as high as the far bank of land. ⑦ `_attach`: the shell's canvas keeps its own `position` (`relative` on a placed canvas counted the notch twice).
- 12-23 **LIGHT — 그림자 · 등불 · 창빛 · 하늘빛** (영어; `index.js` 에 고친 자리는 `LIGHT` 로 찾는다). ① **`src/v2/game/shadows.js`** `Shadows(glr, cr, low)`: true silhouettes of the hero, the enemies and the people. One 1024² R8 atlas (RGBA on WebGL1), 16 body cells 256×128 + 32 cells for things; a body is drawn from a coarse index list (`charr.js shadowIndex`, about a thirtieth of its triangles) as seen from the light, with MAX blending, then ONE draw lays all shadows on the walkable boxes and up the walls. `build(W, parts, stage)` at load, `frame(sc, a, dt)`, `draw(vp, fog, A)`. The direction is `stage.light.shade [dx, dz]` (away from the painted moon; default: from `moonDir`); a near lamp swings it. Low tier or no buffer: `null`, the contact blob alone. ② **`drawOpts().lamp`** (8 numbers: direction to the lamp, colour) and uniforms `uLD / uLK` in `charr.js`: the side of a body towards the lamp is lit (`_bodyTint(x, y, z, o)`). ③ **`src/v2/game/windows.js`**: lit windows and open lit doors of the wall parts lay light on the ground, a shaft in the air and a deep glass - quads in the scene's own batches, no draw. ④ New optional stage fields: `light.shade`, `sky.tint [r, g, b, share]` (the painted sky takes this hue, its light and dark stay), `shafts { c, at: [[x, z, half width, height, strength]] }` (light from above). ⑤ **Hurt**: `fx.feel.hurt(a)` draws a thin rim (`screen.edge`), `fx.feel.low` = the slow pulse at low health.
- 12-22 **FX3 — 고리의 겹 표본 사본 · 맞은 몸이 가려지지 않는다** (영어; `index.js` 에 고친 자리는 `FX3` · `FX:` 로 찾는다). ① `fx.rings.target(w, h, multi)` takes the owner's switch (`scene.perf.ringaa`, address `v2ringaa=0 | 1`, kept in `bn.v2.ringaa`): it answers the multisampled frame buffer where the screen is antialiased and the post pass is off, today's plain copy otherwise; `compose()` resolves. ② `Magic.death(e, beat, dx, dz)` answers true when a kind has its own death (else the scene plays the ash) · `Magic.summon(queen, ghost)` for the rules' event `summon` · `shotElement(sim, x, y, z)` tells which bolt has just ended. ③ `hurtFlash` is full for the tick of the contact only; a struck body wears `RIM_HIT` for `HURT_RIM_T` (docs/v2/FX.md 17.8).
- 11-19 14:05 **SCREENS-VERIFY — 종 건너기 중의 뒤로 가기** (`index.js` 메뉴 키를 읽는 한 줄). 건너기가 도는 동안 ESC / 뒤로 가기는 아무 일도 하지 않는다. 전에는 건너편을 짓는 몇 초(`ready` 가 거짓) 동안 누르면 묻지 않고 게임을 나갔다(APK 13 도 같았다; 저장은 건너기 전 자리로 온전했다). 건너편 짓기가 실패한 때(`glError`)에는 전처럼 나갈 수 있다. 검사: `node tools/v2/screens_verify.mjs --out <폴더> --only cross` (화면들을 손가락으로 괴롭히는 검사 전체는 `--only` 없이; 영어 머리말 참고).
- 11-19 13:00 **SCREENS — 화면들이 장면에 닿는 자리** (영어; `index.js` 는 한 줄: `createHud` 의 `model`). ① **`host.model`** (`src/v2/ui/model.js`, made in `storyhost.js`): what the chronicle book, the bag, Rook's shop, the cards and the HUD's small marks show; the HUD reads it through `createHud(g, { model: () => this.host?.model ?? null })` (UI_API §10). ② **The story api** (`storyhost.js`): `chronicle(e)` → the card 「연대기에 적혔다 — …」, the book chip and `book.chime`; `onItem(id, count, change)` → the card 「얻었다 — …」 (it answers `true`: the runner adds no notice) or 「<gone> — …」 for a thing taken; `shop(id, done)` → `hud.openScreen('shop', …)`, the step goes on when the screen is closed; a choice with the old pad's HUD is asked on the same cards. ③ **Save field `scr`** (§12.2). ④ **The draught in the rules** (`src/v2/play/sim.js` `_die`): `hero.draughts` (set by the host after every new Sim from `model.dr`, like the silver); when the hero would fall with one or more, one is used - `hp` = a third of `TUNE.heroHp` (one candle of three; at least 1, at most `hpMax`), `ifr` at least 1.2 s, event `draught` (→ `play.draught`: `model.draughtUsed()`, the card, the sound `draught.use`) - and **it is no fall**: no `heroDie`, `sim.deaths` does not count it, the queen's stretch does not start over, `scene.ch` is told nothing. Tests in `node tools/v2/play_rules_test.mjs` (168 / 0). ⑤ **The ending's way out** (`chapter.js` `_book()`, §12.4): the ending card's `onDone` opens the chronicle once at the chapter's last entry; closing it is `ch.leave()` exactly as before. Nothing is saved between the card and the closing of the book: a reload with the book open brings the card up again and then the book - never a free hero at the bell. Where the book cannot open (the old pad's HUD, nothing written, a failure) the card leaves as it always did. ⑥ **The pause button during a crossing** (`src/v2/ui/pad.js` `setBack`): gone at once for the crossing's seconds (the scene refuses the pause while a crossing runs), back with the other buttons; `tools/v2/p0_entry_check.mjs` passes unchanged. ⑦ The silver gets a use: `model.buy` takes it through `setCoins` (`brk.coins`, `state.coins`, `hero.coins`). Check: `node tools/v2/screens_check.mjs` (fold_open 122 / 0, phone2 122 / 0).
- 11-19 08:20 **STORY2 — 맺음을 제자리에** (영어; `index.js` 에 고친 자리는 `STORY2` 로 찾는다, 모두 한 줄). ① **The hero walks for the story** (`storyhost.js` `api.moveHero`, step `moveHero` — DATA_FORMAT §5): while `host.walk` is set, `update()` takes the stick of the tick from it (`host.walk.mx / mz`) and hands it to the rules as any stick; nothing moves him behind their back. The host works out a way round walls, props and people first (`_route`: 20 px grid, breadth first, corners cut), a time cap sets him on the mark - the nearest free spot of it - when the walk fails (`scene._enterAt`). `api.putActor` sets a person down somewhere at once; `moveActor` has `wait: false` and `speed`; people's feet follow the floor. ② **`state.cut` and the pause button**: during a camera cut or a `lockInput` step the pad's stick and action buttons are off, the pause button stays and works (UI_API); `state.story` = a story sequence is running (the HUD's place-name rule reads it). ③ **Rebuild in place** (`rebuildArea`): the controls step aside as the veil rises (`state.loading`), and while the area is built the screen keeps the veil - no 「불러오는 중…」, no HUD (`render`, the `_quiet` branch). The host asks for it only when a world flag really changed its value, never for a flag marked `quiet` in `FLAGS`, drops the request on arriving in another area, and never rebuilds between the story's `end` step and its card. ④ **Camera shots**: `cut: true` (cut to and from the shot: `cam.snap`), `groundY` (the floor `lookY` counts from; `_camera`, one line). New shot `inn_window`; `ring_widen` reframed. `camera 'years'` calls `cx.prebuild()` (the twin is built from the flags and from where the hero stands now, before the crossing begins). ⑤ **`api.bellCross` answers `false`** when refused (no throw, no entry in `host.warnings`); at the held bell `host._dull()` plays the dull toll (`cross.dull` sound + effect at the bell) and the notice every time. ⑥ **Busts ahead**: the scene hands the list of the speakers' busts (`STORY.PEOPLE` portraits and moods) to `hud.preloadPortraits` when the story and the HUD are both there (`_preBusts`); the first load waits for them before `ready` - 0 ms as a rule, 1.2 s at most (`scene.bustsWaitMs`; measured here: 13 busts decoded in 293 ms beside a 1.9 s area load, wait 0 ms).
- 11-19 06:10 **STORY — 장면(컷)을 그림으로** (§12.4 끝에 영어 문단). ① 이야기 카메라 컷 `SHOTS` 가 `at: [x, z]`(영웅 대신 그 자리를 본다 — 구역의 좌우 한계는 그동안 쓰지 않는다) · `yaw`(옆에서) · `tallK` 를 가질 수 있다(`_camera` 의 STORY HOOK 네 줄). ② **컷 동안의 한 가지 규칙**: 이야기의 카메라 · `lockInput` 이 영웅을 붙드는 동안 `state.cut = true` — 사람 · 자리 알약도, 이야기 안내 알약도 없고(`people.tick` 의 busy, `_state`), HUD 는 패드를 물린다(UI_API). 이야기가 놓는 틱에 돌아온다. ③ 사람의 `look`(지역 자료 `look: [x, z]`, 이야기의 `moveActor` `opts.face`): 그 자리를 보고 선다. ④ `scene.ch.bellHeld()`: 오늘 밤 여왕의 첫 막에는 그 방의 종으로 건너지 못한다(`api.bellCross` 가 거절하고 `bell.held` 를 올린다). ⑤ 맺음 카드가 떠 있을 때 다시 불러오면 카드가 다시 뜬다(`save.ch.card`, `ch.pend`). 도구: `node tools/v2/chapter_cuts.mjs --saves <봇 저장> --out <폴더>` → `python3 tools/v2/chapter_cuts_sheet.py <폴더>`.
- 11-19 **WHIP2** — 장면 쪽 바뀐 것(작은 것 넷, `src/v2/game/index.js`): ① 봉인된 종에서 길게 울리면 `cx.refuse(true)`(닫힌 종 연출 — `crossing.js`), 이야기가 스스로 둔한 종을 울릴 때는 `feel.tap('cross.dull')` 이 같은 연출을 붙인다 ② 방금 닫혀 있던 종(`cx.shutNow()`)에는 긴 울림의 금빛 종소리 · 빛을 내지 않는다(`hooks.fx` 의 `holy.bell`, `hooks.sound` 의 `bell.toll`) ③ `wp.update(pdt, H, dt)` — 셋째 인자는 실제 틱 시간(타격 멈춤 동안 옆 타격의 그림이 돌아 들어가는 데만 쓴다) ④ 채찍 메시는 `whip.drawn` 으로 짠다. 소리: 한 틱에 여럿이 맞으면 한 무리(`src/v2/feel/sound.js FLURRY` — SOUND_FEEL §17). **§7 의 쓰레기(프레임당 할당)는 이번에 손대지 않았다** — 재는 법도 숫자도 아래 WHIP 줄 그대로다(서 있을 때 프레임당 39.9 KB · 여섯과 싸울 때 60.4 · 항아리 46.7, WHIP-VERIFY 가 잰 아래 한계값). 남은 일: 소유자별(src/v2 · src/core) 나눠 재기, `_decals` · `writeWhipMesh` · `_glows` · 채찍 `_step` 순으로 줄이기, `game_check --only alloc` 의 서 있는 값이 문턱 가까이에서 흔들리는 것.
- 11-19 **WHIP** — ① 입력: 점프도 「눌린 틱」만 규칙에 준다(셸의 0.12초 기억 대신 규칙의 입력 기억 `TUNE.bufT` — PLAY_API §1.1). 영웅을 붙드는 동안(대화 · 건넘 · 이동 · 일시정지) 틱마다 `scene._dropPresses()`(= 장면의 걸쇠 + `sim.dropPresses()`): 그 전에 누른 것이 뒤늦게 나가지 않는다(§12.3). ② 맞는 틱의 프레임은 보간 없이 그 틱을 그린다(`scene._hitSnap`, 맞힘 훅에서 켜고 다음 틱에 끈다) — SOUND_FEEL §16. ③ §7 의 프레임 쓰레기: 채찍 코드에서 `Math.hypot` 을 없애고 장면의 바꿔 끼우기(`HYP3`)를 지웠다. 표본 프로파일(`coreverify_break --only alloc`, 이 컨테이너) 서 있을 때 54 KB/프레임(힙 증가 13 KB; 전 77 KB) · 싸울 때 38 KB(전 45 KB). 남은 것: `_decals` 6.8–7.5 KB · `writeWhipMesh` 4.1–8.8 KB · `_glows` 2.6–3.4 KB · `_step` 3.0 KB(싸울 때) · `src/core/input.js` 1.5–2.2 KB(2D 셸 것) · `charr.draw` 1.8 KB · `_camera` 0.8–1.5 KB — **1 KB 목표에는 닿지 못했다**.
- 11-19 02:30 **CHAPTER — 1장을 처음부터 끝까지** (§12.4 새 절, 영어). 새 파일 `src/v2/game/chapter.js`(`scene.ch`): 마지막 쉼터(와 마지막으로 건너온 종)가 새 `Sim` · 불러오기 · 저장을 넘어 남는다 · 밴시 여왕의 달아남 · 추격 · 돌아옴을 장면이 연출한다(절반에서 방 안의 종으로 찢고 나가 **오늘 밤에서 사라진다** → 그 밤에서 떠날 때의 체력으로 2막 → 4분의 1에서 쫓겨난다 → 오늘 밤에서 그 체력으로 무릎 · 조종까지) · 맺음 카드 뒤 3D 고르기 화면. `index.js` 에 고친 자리는 `CHAPTER` 로 찾는다(열한 군데, 모두 한두 줄). 저장에 `ch` 칸. **이야기가 영웅을 붙드는 동안 적은 기다린다**(`sim.hold` — PLAY_API). 새 HUD 함수 `hud.showEnd(o)` · `hud.tapEnd()`, `hud.modal === 'end'`(`src/v2/ui/endcard.js`).
- 11-18 17:20 **BREAK — 깨지는 것 · 줍는 것 · 은화** (§13, §12.2 에 두 줄). 새 파일 `src/v2/game/breakables.js`(`scene.brk`), 그림 `src/v2/env/breakables.js`. `index.js` 에 고친 자리는 `BREAK` 로 찾는다(불러오기 · 틱 · 그리기 세 줄 · 저장 · 다시 시작 · `_spotOk` · 가림 상자). 새 상태 `state.coins`, 새 저장 칸 `coins` · `broken`, `stats().breakables`. **저장을 불러온 뒤 2초 동안 영웅은 다치지 않는다**(규칙의 무적 시간 `hero.ifr`, 깜빡임 없음 — 첫 공격 · 모으기에 끝난다; `scene._graceT`): 저장한 자리 곁의 적이 「이어 하기」 직후 바로 때리던 것(INTEGRATE-VERIFY)의 고침.
- 11-18 15:20 **INTEGRATE-VERIFY (검증 구역의 작은 고침)**: ① 저장에서 온 자리 · 같은 지역 다시 짓기의 자리(`_enterAt` 의 `keep`)는 이제 `_spotOk(p)` 로 본다 — 발밑에 바닥이 없거나 단단한 상자 안이면 그 자리를 버리고 지역의 스폰에 세운다(깨진 저장 · 지역이 바뀐 뒤의 옛 저장에서 영웅이 지도 밖 · 집 안 바닥 아래에 서던 것). ② `hasArea(id)` 는 `AREAS` 의 자기 열쇠만 본다(`__proto__` 같은 이름은 지역이 아니다) · 시범 구간(`slice0`)은 저장된 자리가 될 수 없다. ③ 이야기 없이(`?area=…`) 종 곁에서 길게 울리면 이제 이야기와 **같은 건넘**(`scene.cross()` — 장막 · 종소리 · 건너편의 가장 가까운 빈자리 · 깨끗한 거절)이다. 예전의 어두워지기만 하는 길은 없앴다(같은 x, z 에 그대로 세워 단단한 것 안에 설 수 있었다). ④ 옛 단추(v1 패드)에서 `skill1`(솜씨 — 채찍 걸기 · 부름) 과 `ult`(종) 단추를 숨기지 않는다(`HIDE_BTNS`) — 숨겨 두면 옛 단추로는 종도 고리도 쓸 수 없어 이야기가 막혔다. 그림은 2D 게임 것 그대로다(솜씨 = 자물쇠, 종 = 「필살」). ⑤ 새 도구 `tools/v2/game_iverify.mjs`(신뢰 터치 실시간 놀이 · 깨진 저장 · 50번 건넘 · 적 일곱 종 · 옛 단추 · 고리 · 구르기 · 컨텍스트 잃기 · 크기 바꾸기 · 무작위 입력), `game_spots.mjs` 는 모든 지역(스폰 자리) + 지역의 적을 깨운 줄 + 그리는 크기, `game_walk.mjs` 는 고리 던지기가 12번 안 되면 상태를 적고 멈춘다.
- 11-18 13:40 **다섯째 판 (INTEGRATE-B2) — 이야기 · 저장 · 건넘**: 「본 게임」은 이제 진짜 이야기(`src/v2/data`)로 돈다(`seams.js` `STORY_LOADER`, 끄기 `?v2story=0`; 주소에 `area=` 가 있으면 `v2story=1` 을 줘야 켜진다 — 검사 도구들은 그대로 이야기 없이 돈다). 새 파일 `src/v2/game/storyhost.js`(DATA_FORMAT §5 의 api 전부 · 저장 `bn.v2.save`), 장면의 고리는 `index.js` 에서 `STORY HOOK` 으로 찾는다. 자세한 것은 **§12**. §6 의 「아직 없는 api」 줄과 §11 의 6번은 옛 이야기다.
- 11-18 11:55 **SPEED-FIRE** — `TURN_RUN` 15 → 17.5 rad/s (규칙의 turnRate/pivotRate 17.4 를 따른다) · 카메라가 영웅을 따라붙는 빠르기 kt 5.5 → 8.5 (달리기 410 px/s 에서 처지는 거리 48 px — 예전 275 px/s 의 50 px 와 같다) · 앞쪽 여백 kf 1.5 → 2. 불: 효과 닻(`src/v2/game/anchors.js`)의 fire 가 이제 **유일한 불길**이다(세계는 불 잎을 굽지 않는다 — ENV_KIT §20): 크기 세 갈래(화로 · 집 불 · 담 위/잔해 불), 넓은 불(닻의 `w`)은 너비를 따라 최대 네 점에서, 혀 · 속은 효과 governor 가 솎지 않는 우선 입자(낮은 단계는 0.7배), 빛 반지름 300×size → 200+180×size.
- 11-18 03:10 **넷째 판 (INTEGRATE-B1) — 채찍 · 보스 · 새 지역**
  - **채찍 비질리아가 장면에 들어왔다**(`src/v2/whip/`, `docs/v2/WHIP.md` §7 그대로). 영웅은 검을 들지 않는다(WebGL2: `cast.actor('kael', null)` · 불러오는 무기 목록에 `blade` 없음. WebGL1 에는 채찍 그리기가 없어 상자 검이 남는다). 틱마다 `_sync` 에서 손(뼈대의 `weaponMatrix`) → `driveWhip(whip, hero, TUNE, pull)` → `whip.update(pdt, hand)`(`pdt` = 놀이 dt, 타격 멈춤 중 0 → 끈이 세계와 함께 언다). 그리기는 `_gl` 의 `cr.end()` 바로 뒤 `wr.draw(whip, env, a)`(`env.viewport` = 실제 그리기 크기, `env.lightPos/lightCol` = 효과 점광). 장면의 칸: `scene.whip` · `scene.wr` · `scene.whipLink` · `scene.whipHand` · `scene.whipPullE`.
  - 훅: `hit` → 무기 `'whip'` 일 때 `whip.set('crack', { x, y, z, strength })` 뒤에 `_strike('whip', …)`(끝이 맞은 점에 닿은 채 멈춘다 — 검사에서 0–0.1 px) · `pull(e)` → 휘감긴 적을 `driveWhip` 의 `pull` 로 · `sfx('slash')` → `feel.swing('whip', …)` · 막기 / 튕겨내기도 무기 `'whip'`. 규칙의 기술표(`src/v2/play/moves.js` 의 `M()`)는 이제 모든 기술에 `weapon: 'whip'` 을 준다. 채찍의 종 울림 사건(`ring`)은 그림만 쓰고 소리는 규칙(`holy.bell` · `bell.toll`)에 맡긴다.
  - **지운 것**: 칼 궤적 띠(`_rb` · `TRAIL.blade/bladeHeavy`) · 베기 초승달(`swing.light/heavy`) · `hero.whipOn` 의 빛줄(`WHIP_CORD`). 구르기 띠는 그대로.
  - 다시 시작: 지역을 새로 부르거나(`_makeFxHandles`) 되살아나면 `whip.reset(hand)` · 컨텍스트를 되찾으면 `wr.restore()` · 성능 단계는 `createWhip({ tier: perf.tier })`(`_makeWhip`).
  - **보스**: `state.boss` = `sim.bossState()` 를 그대로 옮긴 한 객체 `{ id, name, hp, hpMax, sub, stagger, phase, kneel, fled, staggered }`(없으면 `null`). `sub` = 예고 중인 공격 이름 · 무릎 꿇으면 「종을 길게 울려라」 · 달아나면 「그 밤으로 달아났다」. 예고 모양은 효과 엔진의 바닥 문양으로 예고가 시작될 때 한 번 깔고 끝나면 지운다(`_warn`): `atk.arc` = 부채꼴 · `atk.mark.box × fan` = 탄의 길 · `atk.mark.radius`(+`ring`) = 원(부를 자리) · `atk.air` = 가슴 높이의 고리 · `guard:'break'` 는 보라. 노래(`atk.pulse`)의 원은 부르는 동안 남는다. 상자 · 원 하나짜리 예고는 예전의 빛 원 그대로.
  - 보스가 부르는 종류(`attacks[].summon.kind`)는 지역과 함께 불러온다. 지역이 적지 않은 종류가 놀이 중에 생기면(`sim.addEnemy`) `_take` 가 그 모델을 한 번 불러와 도착하면 그린다.
  - 이야기가 꽂히지 않았을 때: `kneel` · `bossFlee` · `bossReturn` · `bossDown` 에 한 줄 알림. 새 사건 `boss.down { boss, knelled }`.
  - 새 지역은 주소로 열린다: `?area=ossuary_now`(밴시 여왕) · `?area=belltower_now`(층마다 카메라가 따라 오르고, 떨어지면 아래층에 선다 — 구덩이 없음) · `?area=ossuary_past`. 채찍 고리(`W.hookPoints`)는 어디서나 솜씨 단추로 건다.
  - **할당(아는 문제)**: 채찍 모듈이 페이지 안에서 프레임마다 쓰레기를 만든다(`writeWhipMesh` · `sim.js _step` · 그 안의 `Math.hypot` — 서 있을 때 프레임당 약 30 KB, 채찍 전 1.6–1.8 KB). 장면은 채찍의 코드가 도는 동안만 `Math.hypot` 을 제곱근 판(`HYP3`)으로 바꿔 끼웠다가 되돌린다 → 서 있을 때 13.8–14.2 KB(데워진 뒤) · 싸울 때 2.4–3.1 KB. `game_check` 의 할당 단계는 phone2 에서 아직 약 1 KB 차이로 실패한다(fold_open 전체 실행은 바꿔 끼우기 전의 것으로 실패). 고칠 자리는 `src/v2/whip/`(requests.md "INTEGRATE-B1, addition").
  - 종탑 문(`eshville_now` 의 `to_belltower`)은 지역 깃발이 아니라 이야기 자물쇠(`story:belltower`)다 — `scene.unlockExit('to_belltower')` 로 연다. 납골당 문(`graveyard_now` 의 `to_ossuary`)은 지역 깃발 `ossuary_open` 으로 열린다(`setWorldFlags`).
  - 검사 도구 `node tools/v2/game_shot.mjs --plan street｜facings｜ring｜bell｜boss｜tower｜past｜exits｜dbg`: 규칙 입력을 직접 넣어 장면을 몰고 이름 붙인 순간을 찍는다(끝–맞은 점 거리, 모드, 보스 값이 한 줄씩 나온다).
- 11-18 01:45 **셋째 판 보탬 (INTEGRATE-A 이어 하기)**: ① 지역은 이야기 깃발로 지어진다 — `scene.worldFlags` 를 `AREAS[id](flags)` 에 넘긴다. `scene.setWorldFlags({ gate_open: true })`(이야기 `api.setFlags`)는 지금 선 지역을 **그 자리에서 다시 짓는다**(짧게 어두워짐 · 같은 자리 · 쓰러진 적은 쓰러진 채 · 체력 그대로)(§3) ② 채찍 고리(`interact` kind `ring`)가 규칙의 `W.hookPoints` 로 들어간다 — 고리 곁에서 솜씨 단추(또는 알약 「채찍 걸기」) = 채찍 걸기(§3.1) ③ 쉬는 자리(kind `rest`)가 임시 규칙에서 체력을 채우고 다시 서는 자리가 된다(`sim.heal` · `sim.respawnAt`), `api.heal(n)` · `api.restAt(x, z, y)` ④ HUD 에 `pad.attack.charge` · `pad.roll.cd` ⑤ `tools/v2/p0_entry_check.mjs` 를 새 일시정지 흐름으로 고쳤다(멈춤 단추 → 일시정지 판 → 「나가기」, Esc → 판 → ↓ → Enter).
- 11-18 01:00 **셋째 판 (INTEGRATE-A)**: ① 지역은 모두 `src/v2/world` 의 `AREAS` 에서 온다(`WORLD_LOADER` 켬). 「본 게임」 = `eshville_now`, 주소 `?area=<id>&spawn=<이름>`, 시범 구간은 `?area=slice0`(§3) ② 나가는 곳: 들어서면 어두워짐 → 불러오기 → 밝아짐. 잠긴 곳은 벽이고 다가서면 까닭을 한 번 말한다. `scene.unlockExit(id, area)` · `lockExit`(§3) ③ 사람(`actors`)이 입체 모델로 서 있고 가까이 가면 「말을 건다」 알약 → 사건 `talk`. 누르는 자리(`interact`) → 사건 `interact`(§3.1) ④ 불 · 불씨 · 연기 · 안개 자리(`anchors`)에 효과 엔진의 입자와 흔들리는 빛(§3.2) ⑤ 바닥 스티커 여덟 가지, 하늘 그림과 안개 색은 지역 · 밤마다(§3) ⑥ 새 인터페이스(`src/v2/ui`)가 기본값. ESC/START = 일시정지. 일시정지 줄 「옛 단추로 바꾸기 ↔ 새 단추로 바꾸기」(`localStorage['bn.v2.ui']`)(§4) ⑦ 솜씨 · 종 단추: 규칙이 아직 못 쓰면 흐리게 그리고 누르면 알림(§5) ⑧ 입체 화면의 해상도는 기기 픽셀 비율에서 정한다 + 등급별 상한 + 느리면 저절로 한 단계 낮춤(§7) ⑨ 지역을 옮기면 안 쓰는 캐릭터 모델을 GPU 에서 내린다 ⑩ 이야기 꽂는 자리가 늘었다(§6, §11).
- 15:25 첫 판 (자리·이름을 먼저 정함).
- 22:20 둘째 판: 장면이 실제로 돈다(검사 `node tools/v2/game_check.mjs`). 바뀐 것 — ① 타격은 소리 다리(`src/v2/feel/fxbridge.js`)의 `strike` 한 번으로 효과·소리·진동을 내고, 화면 연출값은 `feel/table.js` 의 값을 **한 번만** 건다(§1) ② `hooks.event` 는 `play.<이름>` 으로 이야기 쪽에 넘긴다(§2, §6) ③ 영웅 회전은 장면이 빠르기를 묶는다(§2 「돌기」) ④ 지역: `docs/v2/AREA_FORMAT.md` 의 `spawns · exits · triggers(wake) · rooms · era` 를 읽는다(§3) ⑤ HUD: `docs/v2/UI_API.md` 의 `hud.modal · resize · release` 를 따른다(§4) ⑥ `input.touchStick` 이 생겼다(§8).

## 0. 한눈에

```
src/v2/game/
  index.js    장면 (Scene 하위 클래스, export default). 들어오기·나가기, 입력, 60 Hz 틱, 보간 그리기, 이음매(지역·HUD·사건), window.__v2
  glr.js      세계 그리기 (시범판 B 의 glr.js 를 옮겨 와 키운 것: 셰이더 1개, 정적 메시 + 동적 스티커)
  charr.js    캐릭터 그리기 (char3d/render.js 를 옮겨 와 키운 것: 맞음 번쩍임 · 재로 흩어짐 · 효과의 빛 받기 · 옵션 객체 재사용)
  cast.js     캐릭터 창고: 종류별 GPU 모델 1개(공유) + 개체마다 뼈대·애니메이터 1벌(Actor3D), 무기 소품과 쥐는 자세, 공용 클립 묶음 읽기
  animlib.js  공용 클립 라이브러리 읽기 (tools/v2/animlib_load.js 를 옮긴 것)
  anim.js     PoseAnimator = char3d 의 Animator 와 같은 것, 자세를 입히는 단계만 할당 없이 (char3d 의 applyPose 는 부를 때마다 1.5 KB 를 만든다)
  area.js     지역 불러오기 (모두 src/v2/world 의 AREAS — 시범 구간도) + 잠긴 나가는 곳 · 사람의 충돌 상자
  magic.js    적의 탄 = 입체 마법 효과 (빛 띠 꼬리 · 빛 덩이 · 움직이는 빛 · 떨어지는 입자 · 터짐) — 규칙의 탄을 따라다닌다
  hud.js      내장 HUD (옛 단추로 돌 때 쓴다: 체력 · 구역 이름 · 알약 · 대화 상자 · 일시정지 판)
  perf.js     localStorage['bn.v2.perf'] 읽기
  people.js   사람(area.actors)과 누르는 자리(area.interact): 모델 · 자세 · 영웅 보기 · 알약 하나
  anchors.js  효과 자리(area.anchors): 불 · 불씨 · 연기 · 안개 입자와 흔들리는 빛
  res.js      입체 화면의 픽셀 크기(기기 픽셀 비율 · 등급 상한) + 저절로 낮추기
  seams.js    다른 구역을 꽂는 스위치: WORLD_LOADER(켜짐) · UI_LOADER(켜짐) · UI_DEFAULT(true)
```

놀이 규칙은 **`src/v2/play/index.js` 에서만** 가져온다: `Sim` · `TUNE` · `KINDS` · `driveHero` · `driveActor`.

## 1. 틱과 시간 — 누가 시간을 쥐는가

- 게임 루프는 60 Hz 고정 틱(`update(dt)`, dt = 1/60)이다. **그리기는 화면이 갱신될 때마다**(120 Hz 화면이면 120번) 하고, 틱 사이는 위치·카메라를 보간한다(`game.alpha` = 틱 사이 0..1).
- **타격 멈춤 · 느린 화면은 ENGINE 이 쥔다.** 값은 `src/v2/feel/table.js`(`feel.hit(…)` 이 돌려주는 `stop · shake · kick · zoom · slow`)에서만 나온다. 타격 한 번 = `bridge.strike(fx, 무기, 재질, 세기, flags, …)` 한 번(효과 그림 + 소리 + 진동). 그때 효과 프리셋 자체의 연출값은 끄고(`fx.feelOn = false`) 표의 값을 `fx.feel` 에 한 번만 건다 — 흔들림이 두 번 걸리지 않는다(검사가 확인: 화면 멈춤 = 표의 값, 흔들림 = 표의 값).
- `hooks.fx(name, …)` 로 낸 마법 프리셋은 프리셋이 가진 연출값과 소리 사건을 그대로 쓴다(다리의 `onEvent`). 장면은 `fx.update(1/60)` 이 돌려준 놀이용 dt 로 `sim.update(dt, inp)` 를 부르고, 멈춤 중(dt = 0)에는 **부르지 않는다**.
- 그래서 **`Sim` 은 자기 타격 멈춤을 갖지 않아도 된다.** `sim.stop` 이 있으면 장면이 틱마다 0 으로 지운다(시범판 B 의 규칙과 겹치지 않게). `mv.hitstop` 같은 값은 무시된다.
- `sim.update` 에 0 보다 작거나 같은 dt 는 오지 않는다. 느린 화면 중에는 1/60 보다 작은 dt 가 온다.

## 2. 개체 규약 (PLAY ↔ ENGINE)

장면이 **읽는** 칸 (없으면 괄호 안 기본값). 좌표는 헌장 §4: x 오른쪽 · y 위 · z 화면 안쪽, 단위 = 논리 px (사람 키 ≈ 104).

| 칸 | 뜻 |
|---|---|
| `x, y, z` | 발밑 위치 |
| `dirX, dirZ` | 보는 방향 단위 벡터, 360° (없으면 `facing`(±1), 그것도 없으면 +x) |
| `anim, animT` | 상태 이름과 그 상태에서 흐른 초 — `driveHero`/`driveActor` 가 클립으로 바꾼다 |
| `hp, hpMax` | 체력 (영웅의 `hpMax` 가 없으면 `TUNE.heroHp`) |
| `h, r` | 맞는 상자 높이 · 반지름 (체력 막대 · 효과 높이에 쓴다) |
| `kind` | 적·인물 종류 → `KINDS[kind]` |
| `id` | 적마다 다른 값 (장면이 `Map` 열쇠로 쓴다) |
| `dead` | true = 사라짐. `state === 'dead'` 인 동안은 "쓰러지는 중": 그 종류의 쓰러지는 시간(`e.dying`, 없으면 0.9초) 가운데 **마지막 0.9초**를 장면이 재로 흩는다(앞부분은 죽는 클립이 보인다). `dead` 가 먼저 와도 흩어짐은 끝까지 그린다 |
| `alpha` | (선택) 0..1 — 유령처럼 흐려지는 적. 0.12 아래로는 그리지 않게 묶는다 |
| `hover` | (선택) 떠 있는 높이 px — `y` 에 이미 들어 있다고 본다(그림자와 바닥 예고만 `y − hover` 에 그린다) |
| `tele` · `atk` | (선택) 예고 0..1 과 지금 공격 한 줄 — 바닥 예고 빛을 `atk.box{f0,f1,side}` 또는 `atk.radius{r,fwd}` 자리에 그린다(`atk.shot` 은 그리지 않는다). 없으면 옛 방식(`TUNE[kind].windup`) |
| 영웅 `lock` | 락온한 적 id — 내장 HUD 는 그 적 위에 금빛 세모를 그린다 |
| `flashT` / `flash` | 맞은 직후 > 0 (적 0.13초 · 영웅 1 → 0). 장면은 맞은 순간만 쓰고 번쩍임 곡선은 `fx` 의 `hurtFlash` 를 쓴다 |
| `ifr, hurtT, dashT, move, moveT, combo, onGround, vy, landT` | 영웅: 깜박임 · 칼 궤적 · 잔상 · 먼지에 쓴다 (`move.hit[0..1]` = 판정 구간, `move.id`) |
| `stateT, state, active, yard` | 적: 예고 표시(공격 준비) · 마당 적 세기 |
| 탄 `sim.shots[]` | `x, y, z, vx, vz, dead, t` + 선택 `element`('fire'·'ice'·'lightning'·'holy'·'blood' — 없으면 'blood') |

장면이 개체에 **쓰는** 칸은 밑줄로 시작하는 것뿐이다(`_px,_py,_pz` 직전 틱 위치, `_a3` 그리기 개체, `_k` 종류 번호). PLAY 는 밑줄 칸을 건드리지 않는다.

### `new Sim(W, hooks)` — 장면이 주는 훅

시범판 B 의 훅을 그대로 받고(이름·인자 같음), 몇 개를 더 받는다. 모두 없어도 되는 선택 호출이다.

| 훅 | 장면이 하는 일 |
|---|---|
| `hit(e, dmg, mv, x, y, z, info?)` | 타격 한 번 → `bridge.strike(…)`(효과 + 소리 + 진동) + 표의 멈춤·흔들림·밀림·줌·느린 화면 + 맞은 번쩍임 + 피해 숫자. **돌려주는 값 = 소리 표의 레시피**(`r.stop` …) — 규칙이 읽어도 된다. 세기: `mv.strength ?? mv.str`('L'·'M'·'H'·'F'), 없으면 `mv.finisher`/`mv.id === 'sw3'` → 'H', 그 밖 'M'. 재질: `info.material ?? KINDS[e.kind].material`. `info.blocked` → 막힘 연출(`FLAG.guard`), `info.dirX/dirZ` → 치는 방향. `e.hp <= 0` 이면 `FLAG.kill`, 마당의 마지막 적이면 `FLAG.finisher` |
| `kill(e)` | 재로 흩어짐(0.9초 분해) + 뼈 흩어짐 효과 + 사건 `enemy.kill` |
| `heroHurt(dmg, pit)` | `feel.play('hero.hurt')` + 가장자리 붉은 빛 + 흔들림 + 짧은 멈춤 |
| `sfx(name)` | `'dash'`·`'jump'`·`'land'` → 효과 프리셋 `move.*`(소리는 프리셋의 사건으로 한 번) · `'slash'`(또는 `mv.sfx`) → `feel.swing('sword', 세기, hero)`(초승달 그림은 판정이 시작될 때 장면이 낸다) · `'swing'` → 적 휘두름 · `'cast'` → `enemy.mage.chant` · `'parry'` → 튕겨냄 타격(`FLAG.parry`) · `'guard'` → 막음 타격(`FLAG.guard`) · `'die'` → 사건 `hero.dead` |
| `spark(x, y, z, kind)` | `'shot'` 탄 터짐(원소 효과 + 소리) · `'hit'`·`'wisp'` 불티 · `'slam'` 땅 찍기 먼지 + 흔들림. `'dust'`·`'parry'`·`'guard'` 는 `sfx` 쪽에서 이미 냈으므로 아무것도 하지 않는다 |
| `number(x, y, z, text, color)` | 피해 숫자 (HUD 가 그린다) |
| `shake(px)` | 흔들림 (px ÷ 40 을 trauma 로, 0.6 까지) |
| `done()` | 지역 정리 끝 → 종 가락 + 사건 `area.clear` |
| `step(side, speed, who)` | (새 규칙) 영웅의 발 닿는 순간 → 먼지 + 발소리. 이 훅이 한 번이라도 불리면 장면은 자기 보폭 계산을 끈다 |
| `enemySwing(e, atk)` · `cast(e, phase)` | (새 규칙) 적 휘두름·주문 소리를 그 적의 자리에서 낸다. `cast` 의 `'charge'` → 원소의 모으는 소리 |
| `fx(name, x, y, z, dx, dz, pow, tx, ty, tz)` | `docs/v2/FX.md` §8 의 프리셋을 그대로 낸다(마법 · 보호막 · 줍기 …) — 소리 사건과 화면 연출은 프리셋의 것. 이름이 없으면 무시 |
| `event(name, a, b, c, d)` | 이야기 쪽으로 `play.<name>` 사건을 올린다(§6) — 이야기 함수가 꽂혀 있을 때만 |
| `sound(name, pos)` | `feel.play(name, pos)` (`docs/v2/SOUND_FEEL.md` §6 의 사건 이름) |

장면이 쓰지 않는 새 훅(`swing · attack · parry · guard · land · roll · jump · tell · shot · lock · wake · whiff · stagger …`)은 같은 순간에 옛 이름(`sfx`·`spark`)이 함께 불리므로 받지 않는다 — **옛 이름을 계속 불러 달라.** 옛 이름 없이 새 이름만 부르게 되면 알려 달라.

### `KINDS[kind]`

`{ model, weapon, height, material }` + 선택: `grip`(`{pos:[x,y,z], rotX, rotY, rotZ}` — 없으면 무기별 기본값: 검 `rotX:-80`, 지팡이 `rotX:100`, 삽창 `pos:[0,9,4]`), `scale`(기본 = 58 × height ÷ 모델 키), `death`(`'bone'`｜`'ash'`, 기본은 material 이 bone 이면 bone), `element`(탄의 원소), `float`(떠 있는 높이 px).
모델은 `assets/v2/char3d/<model>.glb`, 무기는 `assets/v2/char3d/<weapon>.glb`. **지역에 나오는 종류만** 받는다.

### `driveHero(ch, hero, dt, TUNE)` · `driveActor(ch, actor, dt)`

`ch` 는 장면의 `Actor3D`(char3d 의 `Char3D` 와 같은 공개 칸): `ch.dx, ch.dz`(그리는 방향 — drive 가 정한다), `ch.anim`(`Animator`: `play(name, {fade, time, speed, restart})` · `update(dt)` · `cur` · `t`), `ch.asset.clips`(이름 → 클립), `ch.rig`, 그리고 drive 가 마음대로 쓰는 칸(`kbT, kbSp, wasDead` …).

- **클립 묶음**: `ch.asset.clips` 에는 공용 라이브러리(`assets/v2/char3d/clips/`, 71개 — `docs/v2/ANIM_LIBRARY.md`)가 이름 그대로 들어 있다. 클립마다 `clip.meta`(`strike`·`ev`·`speed`·`travel`…)가 붙는다. 영웅 = 이동 · 전투 · 피격 · 마법, 적 = 이동 · 전투 · 피격 · 마법 · 적 묶음.
- 자리 채우기(시범판 B 의 `driveHero`)가 쓰이는 동안에는 영웅만 손으로 쓴 옛 클립이 같은 이름을 덮는다(`idle · run · atk1–3 · jump · land …`). PLAY 가 `driveHero` 를 바꾸면(= `src/v2/char3d/hero3d.js` 의 것과 다른 함수면) 라이브러리 클립이 이긴다. 손으로 쓴 것은 `hand_<이름>` 으로 남는다.
- 적의 옛 상태 이름을 위한 별칭: `attack` → `atk2_fore`, `cast` → `cast_quick`, `hurt` → `hit_light`, `death` → `death_back` (같은 이름의 클립이 이미 있으면 덮지 않는다).
- drive 는 **화면 안의 개체만** 불린다. 가까운 개체는 틱마다, 먼 개체는 2–4틱에 한 번 쌓인 `dt`(최대 1/15초쯤)로 불린다(§7) — `driveActor` 는 `dt` 가 틱마다 같다고 믿지 말 것. 방향은 drive 가 정한다(장면은 `ch.dx, ch.dz` 를 그린다).
- **돌기(영웅)**: drive 가 낸 방향을 장면이 한 번 다듬는다 — 한 틱에 도는 각을 묶고(달릴 때 15 rad/s ≈ 뒤로 돌기 0.21초, 공격·구르기·피격 중 34 rad/s ≈ 0.09초: 몸이 판정 상자를 따라가야 하므로), 115° 넘게 도는 동안은 도는 쪽을 0.2초 붙든다(스틱이 정반대 근처에서 떨려도 몸이 왔다 갔다 하지 않는다). drive 가 이미 이보다 느리게 돌리면 아무 일도 하지 않는다. `sim.hero.dirX/dirZ` 가 "가려는 방향"으로 읽힌다.
- 적은 `e.dirX` 가 없으면(옛 규칙) 깨어 있는 동안 영웅 쪽을 보게 장면이 돌린다.

## 3. 지역 (WORLD ↔ ENGINE)

- 모든 지역은 `src/v2/world/index.js` 의 `AREAS[id]()`(`docs/v2/AREA_FORMAT.md`)에서 온다 — 시범 구간도 `AREAS.slice0`(석상이 구운 소품 묶음에서 나온다). `src/v2/game/area.js` `loadArea(id)` → `{ id, name, era, twin, W, def, test, rooms, room, music, spawns, exits, triggers, interact, actors, anchors, flatProps, fromWorld }`. `test` = 시범 구간인가. 모르는 id · 불러오기 실패는 경고를 남기고 시범 구간으로 돈다.
- 열기: 고르기 화면 「본 게임」 = `eshville_now` 의 `default` 자리. 주소 `index.html?scene=v2g&area=graveyard_now&spawn=gate`. 코드 `game.go('v2g', { area, spawn, story })`. **시범 구간은 주소로만**: `?scene=v2g&area=slice0`(고르기 화면의 줄 차림은 `tools/v2/p0_entry_check.mjs` 가 여섯 줄로 못 박고 있어 줄을 더하지 않았다).
- `W` 는 `compileEnv` 결과 그대로다. 텍스처 이름 → 파일: v1 타일 5종 아니면 `KIT_TEX[n].file` 또는 `assets/v2/env/<n>.webp`(`'../props/props_atlas'` → `assets/v2/props/props_atlas.webp`).
- **빛 · 안개 · 하늘은 지역과 밤마다**: 안개 `W.fog`, 하늘 맨 위 색 `W.sky.top`, 하늘 그림 `W.sky.img`(지역이 바뀌면 같은 캔버스 · 같은 텍스처에 다시 그린다 — 아래쪽은 그 지역 안개 색으로 녹인다), 캐릭터 색조는 `W.light`(구운 빛 + 점광)에서 틱마다.
- **바닥 스티커 여덟 가지**(`moss puddle stain crack scorch ash leaves straw`): 환경 키트의 `drawDecalSprites` · `DECAL_ALPHA`(`src/v2/env/decals.js`)를 그대로 쓴다.
- **지역의 상태(이야기 깃발)**: WORLD 의 지역은 깃발의 함수다(`AREAS[id](flags)`, AREA_FORMAT §13 · `AREA_FLAGS[id]`) — 닫힌 묘지 문 · 고쳐진 계단 · 누가 어디 서 있는가. 장면은 `scene.worldFlags`(장면이 살아 있는 동안 기억, 모든 지역에 같은 것을 넘긴다)를 쥔다.
  - `scene.setWorldFlags(obj, { reload })`(이야기 `api.setFlags(obj)`; `setStory(fn, { flags })` 로 처음 값): 값이 바뀌면 **지금 선 지역을 그 상태로 다시 짓는다** — 0.28초 어두워짐 → 불러오기 → 밝아짐. 영웅은 같은 `x, z`, 쓰러진 적은 쓰러진 채(종류 + 태어난 자리로 맞춘다), 체력 · 울림 그대로, 마당이 정리돼 있었으면 정리된 채(종 가락 · `area.clear` 가 다시 나지 않는다). `reload: false` 면 값만 바꾼다(다음에 지역을 불러올 때 쓰인다). 시범 구간은 다시 짓지 않는다.
  - `scene.flag(name)`(사람의 `when`)은 내장 깃발에 더해 `worldFlags` 도 본다(이야기 함수의 `flag` 가 꽂히면 그것만).
  - **임시 규칙(이야기가 없을 때)**: 마당을 정리하면 열쇠로 잠긴 나가는 곳마다 「그 나가는 곳을 여는 깃발 하나」를 WORLD 의 상태 목록에서 찾아(`area.js flagsThatOpen` — `AREA_FLAGS[id]` 를 하나씩 켜 보고 `exit.locked` 가 풀리는 것) 켠다 → 에슈빌 광장을 정리하면 `gate_open` 상태로 다시 지어져 묘지 문짝이 실제로 열린다. 그런 깃발이 없으면 예전처럼 나가는 곳의 벽만 치운다.
- 들어오는 자리: `spawns[name] = {x, z, face, y?}`. 이름이 없으면 `default`. `gotoArea(id, spawn, { keepPosition: true })` 는 지금 선 `x, z` 그대로 선다(쌍둥이 지역 — 종을 건널 때).
- **나가는 곳** `exits[i]`: 영웅의 발이 상자에 들어서면 사건 `exit {id, to, spawn}` → 화면이 어두워지고(0.28초, 영웅 입력 잠금) → `gotoArea(to, spawn)` → 밝아진다(0.5초). `to` 가 `AREAS` 에 없으면 「<이름> — 아직 갈 수 없는 곳이다」 + 사건 `exit.missing`.
  - **잠긴 곳(`locked` 가 글자)은 벽이다**: `area.js` 가 상자 자리에 충돌 상자를 넣는다(`W.boxes[i].gate === exit.id`, `solid` 를 켜고 끈다). 영웅이 36 px 안으로 다가서면 한 번(96 px 밖으로 나갔다 오면 다시) 사건 `exit.locked {id, locked, exit}`, `locked === 'not_built'` 면 `exit.missing {id, to, exit}` + 알림.
  - 여닫기: `scene.unlockExit(id, areaId?)` · `scene.lockExit(id, areaId?, key?)`(이야기 `api` 에도 있다). 바꾼 값은 장면이 살아 있는 동안 기억한다(다른 지역 것도 — `scene.lockOv`).
  - **이야기가 꽂히지 않았을 때의 임시 규칙**: 열쇠로 잠긴 곳(`'not_built'` · `'story:…'` 가 아닌 것)은 그 지역의 마당 적(`yard`)을 모두 쓰러뜨리면 열린다(「<이름> — 길이 열렸다」). 다가서면 「잠겨 있다. 이곳의 적을 모두 쓰러뜨리면 열린다」. 이야기 함수가 꽂히면 이 규칙과 잠김 알림은 꺼지고 사건만 간다.
- 사건 상자 `triggers[i]`: 처음 들어서면 사건 `trigger {id, event, data, trigger}`. `wake: group` 이면 그 묶음을 깨운다(`scene.wakeGroup(group)` — 규칙의 `sim.wake(e)` 를 쓴다). `once: false` 면 나갔다 들어올 때마다.
- 적: 지역에 나오는 종류만 받는다(모델 · 무기는 `KINDS`). 여섯 종 모두 실제 지역에서 돈다 — 유령은 비치는 동안 불투명한 것들 **뒤에** 그리고(`e.alpha`), 박쥐는 `e.y` 에 뜬 높이가 들어 있고 그림자 · 바닥 예고는 `e.gy` 높이에, 공격마다 바닥 예고(`e.tele` · `e.atk.box｜radius`; 막을 수 없는 공격 `atk.guard === 'break'` 은 보라색). 묘지 문의 정예(`gravekeeper_armor`)는 사건 상자 `gate_keeper` 가 깨운다.
- 구역 이름 · 방 울림: 실제 지역에서는 장면이 영웅 발밑의 구역을 스스로 읽는다(규칙은 마당을 정리하면 `sim.section` 을 `'done'` 에 묶어 둔다 — 시범 구간에서만 그 값을 쓴다). 방 울림: `area.rooms[sectionId]` > `section.room` > `area.room` > 내장 표.
- 넘어가기: 옛 지역의 정적 메시를 버리고, **새 지역이 쓰지 않는 캐릭터 · 무기 모델을 GPU 에서 내리고**, 새 지역을 받아 데운 뒤 연다. 그동안 HUD 는 `state.loading`.

### 3.1 사람과 누르는 자리 (`src/v2/game/people.js`)

- `actors[i]` 마다 입체 모델 1벌(`assets/v2/char3d/<model>.glb`, 텍스처는 512² 까지), 공용 클립 묶음의 `story` 묶음으로 선다: `pose` → `idle｜talk2｜kneel_down(끝 자세)｜sit_idle｜lantern_look`(`work` 는 지금 `idle`, `cower` 는 `kneel_down`). 영웅이 250 px 안에 오면 몸을 돌려 본다(앉거나 무릎 꿇은 사람은 돌지 않는다). 말하는 동안 `talk1`. 화면 밖이면 자세도 그리기도 건너뛴다.
- `solid`(기본 true)인 사람은 세계의 충돌 상자다(`W.boxes[i].actor === id`) — 영웅도 적도 규칙의 충돌로 비켜 간다. `when: '깃발'` 은 `scene.flag(name)` 이 참일 때만 서 있다. `tint` 는 색조에 곱한다. `scene.hideActor(id)` · `showActor(id)`.
- **알약은 한 번에 하나**: 닿는 거리(사람 92 px + `r`, 자리는 그 `r`) 안의 가장 가까운 것. **깨어 있는 적이 560 px 안에 있으면 알약은 없다**(싸움을 막지 않는다). 대화 · 일시정지 · 넘어가는 중에도 없다. 글자는 사람 `label ?? '말을 건다'`, 자리는 그 `label`.
- **채찍 고리**(`interact` kind `ring`, `landing {x, y, z}`): `area.js` 가 `W.hookPoints = stage.hookPoints` 로 규칙에 넘긴다(WORLD 가 `finishArea` 에서 만든다). 고리가 닿는 거리(330 px, 높이 차 280 px) 안이면 규칙이 `hero.hookId` 를 켜고 솜씨 단추가 채찍 걸기가 된다(`pad.skill.mode = 'hook'`) — 안개의 묘지에서 납골당 앞 단(140 px 위)으로 오르는 길이다. 알약 「채찍 걸기」를 눌러도 같은 일을 한다(닿지 않으면 「채찍이 닿지 않는다」).
- **쉬는 자리**(kind `rest`): 이야기가 없을 때 체력을 모두 채우고(`sim.heal('full')`) 쓰러진 뒤 다시 서는 자리로 삼는다(`sim.respawnAt(x, z, y)`) + 알림. 이야기가 꽂히면 사건만 가고 `api.heal(n)` · `api.restAt(x, z, y)` 를 이야기가 부른다.
- 쓰기: 터치로 알약을 누르거나 `confirm` 키. 사람 → 사건 `talk {id, talk, actor}`, 자리 → 사건 `interact {id, kind, event, data, locked, spot}`(잠긴 자리도 사건은 간다).
- 이야기가 꽂히지 않았을 때: 사람은 저마다 한 줄(`people.js` 의 `LINES`)을 대화 창(초상 `assets/v2/portraits/<model>.webp`)으로 말하고, 자리는 이름을 알림으로 띄운다. 내장 깃발: `<구역 id 또는 묶음 이름>_clear`(그 구역에서 태어난 적 · 그 묶음이 모두 쓰러짐 — `street_clear` · `square_clear` …), `door.pull` 자리를 쓰면 `door_pulled`.

### 3.2 효과 자리 (`src/v2/game/anchors.js`)

`anchors[i].kind`: `fire`(불길 두 겹 + 불씨 + 옅은 연기 + **흔들리는 점광**) · `embers` · `smoke` · `mist`/`fog_bank` · `candle` · `glow_red` · `leaves`. 화면 밖이거나 카메라가 보는 자리에서 2,100 px 넘으면 입자를 내지 않는다(1,200 px 넘으면 절반). 빛은 가까운 불 1 / 2 / 3개까지(효과 등급 low / mid / high — 엔진의 빛은 3 / 5 / 8개뿐이라 나머지는 타격 · 탄이 쓴다). 구운 빛과 번짐 그림은 스테이지에 이미 있다.

## 4. HUD (UI ↔ ENGINE)

장면은 HUD 객체 하나만 부른다. `src/v2/ui/index.js` 가 `createHud(game)` 을 내보내면 그것을, 없으면 내장 `hud.js` 를 쓴다.

```js
hud.update(dt, state)        // 틱마다
hud.draw(ctx, state)         // 그릴 때마다. ctx 는 논리 좌표(가로 state.viewW × 세로 state.viewH)로 맞춰 준 2D 컨텍스트. 바탕은 투명 — 지우지 말 것
hud.resize?.()               // 화면 크기가 바뀌면
hud.release?.()              // 장면을 떠날 때 (없으면 hud.dispose?.())
hud.modal                    // (선택) 'pause' 면 장면이 규칙·효과를 멈추고 hud.update 만 부른다 · 'dialog' 면 영웅 입력을 잠근다 (UI_API §2)
hud.padHideButtons           // (선택) 숨길 v1 패드 단추 id 배열 · hud.hidePad = true 면 v1 가상 패드를 통째로 숨긴다 (UI 가 자기 단추를 그릴 때)
```

`state` (장면이 한 객체를 다시 쓴다 — 붙들어 두지 말고 그때그때 읽는다):

| 칸 | 뜻 |
|---|---|
| `viewW, viewH, safe{l,t,r,b}, scale` | 논리 화면 · 안전 영역 · 논리 px 당 기기 px |
| `time` | 지역에서 흐른 놀이 시간(초) |
| `hero` | `sim.hero` 그대로 (`hp`, `dead` …) · `heroHpMax` |
| `area{id, name, era}` · `night` · `section{id, label}` | 지금 지역 · 밤(`'now'｜'past'`) · 구역 |
| `enemies` | `sim.enemies` 그대로 · `enemiesLeft` · `yardLeft` |
| `numbers[]` | 피해 숫자 풀(16칸, 다시 쓴다): `{on, x, y, z, str, color, t, big}` — `on` 인 것만 그린다. `t` = 뜬 뒤 흐른 초(0.8초에 꺼진다) |
| `project(x, y, z, out)` | 세계 점 → 논리 화면 `{x, y, w}` (w ≤ 1 이면 화면 뒤) |
| `done, doneT` | 지역 정리 끝 |
| `loading, message` | 불러오는 중 · 오류 글 |
| `debug` · `debugLine()` · `stats()` | 개발 정보 줄을 보일지 (`?v2dbg=1`) · 그 글 · 숫자 묶음 |
| `dialog` | 장면이 `scene.ui.dialog = {…}` 를 그대로 넘긴다(대화는 보통 `scene.hud.showDialog(d)` 로 연다) |
| `candles{lit, max}` | 촛불 = 체력(`max` 5, `lit` = hp ÷ hpMax × 5) |
| `resonance{value, cells}` | 울림 눈금 = 규칙의 `hero.reso / resoMax` |
| `left` | 지금 깨어 있는 적 수(실제 지역). 시범 구간에서는 0 → HUD 가 마당의 `yardLeft` 를 쓴다 |
| `prompts[]` | 알약 0–1개 `{action:'confirm', label, x, y, z, icon, onTap}` — 사람 · 누르는 자리(§3.1). 싸움 중에는 빈 배열 |
| `pad{skill{mode, cd, disabled}, bell{mode, charge, cd, disabled}, roll, attack, jump, lock}` | 단추 상태. 솜씨 · 종은 규칙이 그 기능을 가졌을 때만 켜진다(§5) |

- 그리기 순서: WebGL(세계 · 캐릭터 · 효과) → 그 위에 게임 캔버스(HUD · 넘어갈 때의 검은 막) → v1 의 번쩍임 · 페이드. **HUD 용 캔버스를 따로 만들지 않는다.**
- **기본 인터페이스는 「세공한 유리」(`src/v2/ui`)다**: `seams.js` `UI_DEFAULT = true`. 그 모듈의 `createHud(game, { onPause, onDisabledPress })` 가 HUD 와 터치 단추 층(`#v2pad`)을 맡고 v1 가상 패드는 숨는다. `__v2.stats.hud` = `'ui'｜'builtin'`.
  - 끄기: 주소 `?v2ui=0` · `localStorage['bn.v2.ui'] = '0'` · **일시정지의 줄 「옛 단추로 바꾸기」**(놀이 중에 바로 바뀌고 기억한다). 옛 단추에서는 v1 패드의 일시정지 단추(또는 ESC/START) → 내장 일시정지 판 → 「새 단추로 바꾸기」. 코드: `scene.setUi(true｜false)`.
  - 모듈을 못 받거나 `update`/`draw` 가 예외를 던지면 경고 한 줄을 남기고 내장 HUD 와 v1 패드로 돌아간다(놀이는 멈추지 않는다).
- **ESC / START(`menu`) = 일시정지**(나가기는 그 안의 줄). 「이어 하기 · 설정 · 옛/새 단추로 바꾸기 · 나가기」. `hud.modal === 'pause'` 인 동안 규칙 · 효과가 멈춘다. 불러오는 중에는 `menu` 가 바로 나간다.
- 장면이 HUD 에 거는 사건: 튕겨냄 `hud.callout(x, y, z, '튕겨냄', 'parry')` · 막음 `'막음', 'guard'` · 알림은 `hud.toast(text, {kind})`(v1 토스트를 쓰지 않는다) · 대사 `hud.showDialog({speaker, portrait, text, onDone})` · 종으로 건넌 뒤 `hud.banner('night')`. 지역 · 구역 이름 띠는 HUD 가 `state.area.id` · `state.section.id` 가 바뀌는 것을 보고 스스로 띄운다.
- 내장 HUD(`hud.js`)도 같은 면을 갖는다(`openPause · showDialog · toast · modal · metrics`) — 옛 단추로 돌 때 알약 · 대화 · 일시정지가 그대로 된다(모양은 단순하다).

## 5. 입력 → `sim.update(dt, inp)`

`inp = { mx, mz, jump, jumpHeld, attack, attackHeld, dash, guard, lockNext, jumpUsed, skill, skillHeld, bell, bellHeld }` — 장면이 한 객체를 다시 쓴다. `guard` = `guard` 동작 **또는 구르기 단추(`dash`)를 누르고 있는 동안**. `attack · dash · lockNext · skill · bell` 은 눌린 틱에 켜지고, 타격 멈춤으로 규칙이 쉬는 동안에는 다음 규칙 틱까지 남는다. `mx, mz` 는 −1..1, 터치 스틱은 360° 값.

- **솜씨 = 입력 동작 `skill1` → `inp.skill` / `inp.skillHeld`, 종 = `ult` → `inp.bell` / `inp.bellHeld`**(PLAY 의 `_tools`: 짧게 = 메아리, 길게 = 울림).
- 규칙이 그 기능을 가졌는지는 들어올 때 본다: `sim.caps?.skill ?? (hero.callCd !== undefined …)`, `sim.caps?.bell ?? (hero.bellCd !== undefined …)`. **없으면 그 단추는 흐리게(`pad.*.disabled`) 그려지고, 누르면 「솜씨는 아직 배우지 못했다」 / 「종은 아직 울릴 수 없다」 알림이 뜬다**(1.5초에 한 번). 있으면 `hero.skillMode · callCd · bellCharge · bellCd · reso` 가 단추와 울림 눈금에 그대로 비친다. 규칙이 거절하면(사건 `deny`) 까닭을 알린다(「울림이 모자라다」 …).
- 규칙의 사건 `bell`(메아리) → 이야기 사건 `bell.echo {r}`. `ringLong`(길게 다 참) → 사건 `bell.long {boss, spot, twin}`; **이야기가 없고 지역의 종(`interact` kind `bell`) 곁이면 쌍둥이 지역으로 건넌다**(같은 `x, z`, 「오늘 밤이 달라졌다」 띠). 채찍이 나가 있는 동안(`hero.whipOn`) 손에서 `whipX/Y/Z` 까지 빛 줄을 그린다.
- 알약이 떠 있을 때 `confirm` 은 그것을 쓰고 그 틱의 공격은 삼킨다.

## 6. 이야기 · 사건 (STORY ↔ ENGINE)

장면은 사건이 날 때 함수 하나를 부른다: `story(name, data, api)`.

- 꽂는 법: `game.go('v2g', { area, spawn, story })` 또는 `scene.setStory(fn, { flag })` — `flag(name)` 을 주면 사람의 `when` 이 그 함수에 묻는다(없으면 내장 깃발 §3.1). 없으면 장면이 임시 규칙으로 돈다(사람의 한 줄 · 잠김 알림 · 마당을 정리하면 열쇠 문이 열림 · 종 곁에서 길게 울리면 건넘).
- 사건: `area.enter {area, era}` · `section.enter {id, from}` · `enemy.kill {enemy}` · `group.clear {group}` · `area.clear {area}` · `hero.dead {}` · `hero.respawn {}` · `trigger {id, event, data, trigger}` · `exit {id, to, spawn}` · `exit.locked {id, locked, exit}` · `exit.missing {id, to}` · **`talk {id, talk, actor}`** · **`interact {id, kind, event, data, locked, spot}`** · **`bell.echo {r}`** · **`bell.long {boss, spot, twin}`** · PLAY 의 모든 사건 `play.<name>`(`data` = `[a, b, c, d]`).
- `api`: `{ scene, sim, lock(on), toast(text, kind), teleport(sectionId), setFlags(obj, {reload}), heal(n), restAt(x, z, y), gotoArea(id, spawn, {keepPosition}), fx(name, o), sound(name, pos), setDialog(obj｜null), unlockExit(id, area), lockExit(id, area, key), hideActor(id), showActor(id), wakeGroup(group), groupLeft(group), bellCross() }`. 그 밖에 `scene.hud`(`banner · toast · showDialog · callout …`) · `scene.area` · `scene.people`(`byId(id)` · `talking`) · `scene.flags`(내장 깃발 Set).
- **아직 없는 `api`(DATA_FORMAT §6 이 바라는 것)**: `prompt · objective · camera · wait · music · candle · moon · ring · save · chronicle · end · spawn · moveActor · onFlag · onItem` — 이야기 실행기는 없는 것을 경고 한 줄로 건너뛴다. `boss.phase` 사건도 아직 없다(보스 규칙이 오면).
- 이야기 함수가 예외를 던지면 콘솔에 남기고 놀이는 계속된다.

## 7. 성능 약속과 잰 값

- **입체 화면의 해상도**(`src/v2/game/res.js`)는 2D 게임 캔버스를 따르지 않고 스스로 정한다: `CSS 크기 × min(기기 픽셀 비율, 등급 상한, √(등급 픽셀 예산 ÷ CSS 넓이)) × 저장된 배율(resK) × 조절 단계`.

  | 등급 (`bn.v2.perf` 의 `tier`, 기본 mid) | 픽셀 비율 상한 | 픽셀 예산 | 가장자리 다듬기(MSAA) | 폴드 편 화면(CSS 1000×756, 2.6배) | 휴대폰(CSS 740×360, 3배) |
  |---|---|---|---|---|---|
  | low | 1.25 | 1.1 MP | 끔 | 1206×912 = 1.10 MP | 925×450 = 0.42 MP |
  | **mid** | 2.0 | 2.4 MP | 켬 | **1782×1347 = 2.40 MP** (전에는 1000×756 = 0.76 MP, 다듬기 없음) | 1480×720 = 1.07 MP |
  | high | 3.0 | 4.2 MP | 켬 | 2357×1782 = 4.20 MP | 2220×1080 = 2.40 MP |

  - **저절로 낮추기**: 그린 프레임 사이의 실제 시간을 잰다. 1초 동안 프레임의 80 % 이상이 예산(화면 주기 × 1.25 — 60 Hz 면 20.8 ms)을 넘으면 한 단계 낮춘다(크기 × 1 → 0.85 → 0.72 → 0.6). 다시 올리는 것은 조용한 1초가 12번 이어진 뒤 한 단계씩이고, 올린 지 8초 안에 다시 내려야 했으면 다음 기다림을 두 배로 한다(12초 → 24초 → … → 5분) — 오르내리며 떨지 않는다. 일시정지 · 불러오기 · 250 ms 넘는 끊김은 재지 않는다. 끄기 `?v2auto=0`(검사 · 캡처는 이렇게 연다). 다듬기 끄기 `?v2aa=0`.
  - `__v2.stats.res` = `{tier, aa, dpr, w, h, px, level, scale, auto, budgetMs, downs, ups, waitS}`.
- 그 밖의 주소 옵션: `?v2res=0.75`(저장된 배율) · `?v2cap=60` · `?v2post=1` · `?v2tier=low|mid|high`(효과 양 + 해상도 등급) · `?v2tex=512` · `?v2ui=0` · `?v2dbg=1` · `?area=` · `?spawn=`.
- 겹치기: 게임 캔버스가 alpha 로 만들어졌으면 WebGL 캔버스를 **그 아래**에 깐다(`mode: 'under'`). 아니면 시범판 B 의 층 방식(`'layer'`).
- 틱은 60 Hz, 그리기는 화면이 갱신될 때마다(영웅 · 적 · 탄 · 카메라를 보간). 자세(뼈)는 틱마다 한 번.
- 불러오기 화면 뒤에서 세계 · 그 지역의 모든 캐릭터 모델(사람 포함, 분해 · 반투명 경로까지) · 무기 · 효과 프리셋 · 탄 터짐 · 칼 궤적을 한 번 그리고 `gl.readPixels` 로 기다린 뒤 연다(지역을 옮길 때도).
- 캐릭터: 종류마다 GPU 모델 1개, 개체마다 뼈대 1벌. 화면 밖 · 안개 너머는 애니메이션도 그리기도 건너뛴다. 멀면 자세를 덜 자주 계산한다(900 px 넘으면 2틱에 한 번, 1,700 px 넘으면 4틱에 한 번; 사람은 700 px 넘으면 3틱에 한 번). **사람은 카메라가 보는 자리에서 1,700 px 넘으면 그리지 않고 1,500–1,700 px 에서 서서히 나타난다.** 지역을 옮기면 새 지역이 쓰지 않는 모델을 GPU 에서 내린다. 사람의 텍스처는 512² 까지.
- **영웅이 벽 · 문기둥 · 큰 비석 뒤에 가리면** 가린 부분이 옅은 푸른 실루엣으로 비친다. 틱마다 카메라 → 발 · 가슴 · 머리 세 선을 세계의 충돌 상자와 대 보고(할당 없음) 둘 이상 막혔을 때만 영웅을 한 번 더 그린다(그런 프레임에만 그리기 호출 +4 · 삼각형 +19,578). `tier: low` 에서는 끈다.
- **남은 프레임 쓰레기(장면 몫, 11-18 01:23 힙 표본)**: 서 있을 때 프레임마다 표본 39.4 KB(힙 증가 11.4 KB; 고치기 전 65.4 / 23.9). 그 가운데 장면 것: `_decals` 6.9 KB · `_glows` 3.5 KB · `_camera` 1.7 KB · `charr.draw` 1.7 KB · `_shadow` 1.0 KB — 모두 `b.quad(…)` 같은 호출에 소수 인자를 여러 개 넘겨서 생긴다(V8 이 인라인하지 못한 호출의 소수 인자를 16바이트씩 상자에 담는다). 고치는 법: 값을 미리 만든 `Float32Array` 에 적고 인자 없이 부른다.
- 틱 · 그리기 경로에서 장면 코드는 새 객체 · 배열을 만들지 않는다. 이번에 없앤 것: `Math.hypot`(V8 이 부를 때마다 임시 배열을 만든다) 8곳 → 제곱근 식, 그림자 · 바닥 예고의 발밑 높이를 프레임마다가 아니라 틱마다 한 번 재서 개체에 적는다(`e._gy`, 규칙이 `e.gy` 를 주면 그것). 

**아래 표는 11-18 00:55 에 잰 것이다 — 그 뒤 WORLD-2 · PROPS 가 지역(소품 · 단 · 문)을 바꿨고 다시 재지 못했다(`node tools/v2/game_spots.mjs` 로 다시 잴 것).** 잰 값 (`node tools/v2/game_spots.mjs`, 헤드리스 소프트웨어 렌더러, 폴드 편 화면 — **프레임 시간은 기기 값이 아니라 적지 않는다**; 개수 · 메모리는 기기에서도 같다). 사람을 모두 세우고(`when` 깃발 모두 참) 적은 지역이 놓은 자리에 둔 값이다:

**에슈빌 오늘 밤 (`eshville_now`)** — 텍스처 64.1 MB(세계 32.8 + 캐릭터 28.1 + 효과) · 정점 버퍼 7.9 MB · 캐릭터 모델 10개

| 자리 | 그리기 호출 | 삼각형 (세계 + 캐릭터) | 그린 캐릭터 / 건너뛴 캐릭터 | 그린 사람 | 불(빛) | 입자 |
|---|---|---|---|---|---|---|
| outskirts start (160, 150) | 19 | 52,429 (5,877 + 46,442) | 3 / 21 | 0 | 6 (2) | 258 |
| outskirts (900, 150) | 36 | 99,794 (13,000 + 86,648) | 6 / 18 | 0 | 6 (2) | 430 |
| street by the inn (1800, 200) | 48 | 138,210 (34,430 + 103,600) | 7 / 17 | 2 | 0 (0) | 352 |
| street by the smithy (2600, 200) | 41 | 164,749 (28,553 + 135,944) | 9 / 16 | 3 | 0 (0) | 279 |
| square entrance (3400, 200) | 43 | 182,367 (28,553 + 153,526) | 10 / 15 | 3 | 0 (0) | 49 |
| square (well) (3900, 330) | 43 | 200,064 (21,430 + 171,249) | 11 / 13 | 5 | 1 (0) | 49 |
| square east (4350, 700) | 29 | 162,083 (21,430 + 140,413) | 9 / 16 | 4 | 2 (1) | 46 |
| church front (3900, 1320) | 19 | 74,584 (21,430 + 52,996) | 3 / 21 | 2 | 0 (0) | 63 |
| grave road (4590, 1120) | 18 | 56,940 (21,430 + 35,352) | 2 / 22 | 1 | 1 (0) | 76 |
| square fight (arena awake around the hero) (3900, 330) | 49 | 241,618 (21,430 + 212,797) | 14 / 11 | 5 | 1 (0) | 112 |

**안개의 묘지 오늘 밤 (`graveyard_now`)** — 텍스처 60.1 MB(세계 31.5 + 캐릭터 25.5 + 효과) · 정점 버퍼 4 MB · 캐릭터 모델 5개

| 자리 | 그리기 호출 | 삼각형 (세계 + 캐릭터) | 그린 캐릭터 / 건너뛴 캐릭터 | 그린 사람 | 불(빛) | 입자 |
|---|---|---|---|---|---|---|
| road (600, 250) | 38 | 155,678 (21,588 + 133,818) | 11 / 0 | 0 | 10 (0) | 30 |
| road (bats) (600, 560) | 38 | 155,674 (21,588 + 133,818) | 11 / 0 | 0 | 10 (0) | 49 |
| gate (600, 940) | 38 | 155,658 (21,588 + 133,818) | 11 / 0 | 0 | 9 (0) | 60 |
| field (600, 1300) | 34 | 128,812 (21,588 + 107,014) | 9 / 2 | 0 | 8 (0) | 71 |
| mausoleum (600, 1860) | 22 | 93,360 (14,266 + 78,944) | 5 / 6 | 0 | 5 (0) | 74 |

**에슈빌 그 밤 (`eshville_past`)** — 텍스처 56.1 MB(세계 34.1 + 캐릭터 18.8 + 효과) · 정점 버퍼 6.8 MB · 캐릭터 모델 8개

| 자리 | 그리기 호출 | 삼각형 (세계 + 캐릭터) | 그린 캐릭터 / 건너뛴 캐릭터 | 그린 사람 | 불(빛) | 입자 |
|---|---|---|---|---|---|---|
| outskirts start (160, 150) | 18 | 57,217 (6,067 + 51,072) | 2 / 16 | 0 | 1 (0) | 15 |
| street by the tavern (1800, 200) | 45 | 134,498 (34,706 + 99,624) | 5 / 14 | 1 | 0 (0) | 19 |
| square (well) (3900, 330) | 37 | 159,832 (21,585 + 130,917) | 8 / 10 | 4 | 2 (0) | 38 |
| church front (3900, 1320) | 19 | 76,279 (21,585 + 54,516) | 2 / 16 | 1 | 0 (0) | 50 |

- **삼각형의 80–90 % 가 캐릭터다**(모델: 카엘 19,578 · 해골 병사 11,976 · 해골 술사 11,900 · 사람 11,000–20,000). 광장에서 마당 적 다섯과 사람들이 한 화면에 들어오면 20만을 넘는다. 화면 밖 · 먼 것을 건너뛰는 것만으로는 더 줄지 않는다 — **가벼운 판(LOD) 모델이 여전히 폴드에서 가장 큰 숙제**다(requests.md).
- 그리기 호출은 큰길에서 40–50(정적 조각 × 재질이 28–34) — WORLD-VERIFY 가 미리 적은 대로 40 예산을 넘는다(조각마다 재질 수를 줄이는 것은 WORLD 의 일).
- 시범 구간(`?area=slice0`)의 값은 `node tools/v2/game_check.mjs` 가 낸다.

## 8. v1 셸에 넣은 것 (`src/core/game.js`, 깃발이 없으면 v1 그대로)

- `Scene.everyFrame = true` → 화면이 갱신될 때마다 그린다. 그리기 직전 `game.alpha = acc / STEP`.
- `input.touchStick` (읽기 전용 getter) = 터치 스틱의 360° 값 `{x, y, mag, raw}`.
- `Scene.glUnder = true` 이고 `game.canvasAlpha` 면 검은 바탕 대신 `clearRect`. `game.canvasAlpha` 는 부팅 때 한 번 정한다: 주소가 `?scene=v2…` 이거나 `localStorage['bn.v2.under'] === '1'`(장면 `v2g` 가 처음 들어올 때 적어 둔다 → 다음 실행부터 아래 깔기).

## 9. `window.__v2` (검사용)

`{ id:'g', ready, error, hero{…}, enemies[{id,kind,x,y,z,hp,state,active,yard,model,clip,drawn,group,solid,alpha,tele}], shots[], cam{…}, section(실제 지역에서는 영웅 발밑의 구역), area, people[{id,model,x,y,z,on,drawn,clip,solid}], prompt({id,label,person}｜null), exits[{id,to,locked,x0,x1,z0,z1}], use()(지금 뜬 알약을 쓴다), stats{frameMs, gl{…,canvas}, world{…}, chars{…}, fx{…}, res{…}, area, people{n,drawn,spots}, anchors{n,live,lit}, mode, hud, resK, everyFrame, perfSaved, loadMs, canvases, assets[]}, teleport(section), project(x,y,z), loseContext(), scene }`

- `stats.assets` = 이 장면이 실제로 받은 `assets/v2/` 파일 목록(배포 목록용). 인터페이스 그림(`assets/v2/ui/gem/atlas.webp`)과 초상(`assets/v2/portraits/<id>.webp`)은 UI 모듈이 받아서 이 목록에 없다.
- 검사:
  - `node tools/v2/game_check.mjs [--devices fold_open,phone2] [--quick 1] [--only …]` — 시범 구간(`area=slice0`)에서 장면 전체. 터치 단계는 **새 단추**를 누른다(자리는 `scene.hud.metrics().pad.buttons`). 마지막 단계는 `v2ui=0`(내장 HUD + 옛 단추)과 일시정지 줄로 오가는 길.
  - `node tools/v2/game_walk.mjs [--devices fold_open,phone2] [--verbose 1]` — 실제 지역: 에슈빌 첫 자리 → 광장 정리(지역이 `gate_open` 상태로 다시 지어진다) → 묘지 문 → 안개의 묘지 → 채찍 고리 곁에서 솜씨 단추 → 납골당 앞 단(잠긴 문 알림)까지 새 단추로 걷고 싸운다 + 사람 알약 · 대화.
  - `node tools/v2/game_assets.mjs` — 모든 지역을 한 번씩 열고 사람마다 대화 창을 띄워, 장면이 실제로 받은 `assets/v2/` 파일을 모두 적는다(배포 목록 `tools/deploy/v2_ship.txt` 용; 404 는 따로).
  - `node tools/v2/game_spots.mjs [--areas …]` — 자리마다 그리기 호출 · 삼각형 · 메모리. `node tools/v2/game_owner.mjs` — 소유자 그림용 연출 캡처. `node tools/v2/game_probe.mjs` — 빨리 열어 보기. `tools/v2/game_bot.mjs` — 검사들이 같이 쓰는 봇.

## 10. 아직 안 된 것 · 알아 둘 것

- **이야기는 아직 꽂히지 않았다**(§11). 지금은 임시 규칙으로 돈다: 사람마다 한 줄, 마당을 정리하면 열쇠 문이 열림, 종 곁에서 길게 울리면 쌍둥이 지역으로 건넘, 잠긴 문 알림.
- 음악(`area.music`)은 아직 틀지 않는다. 저장도 없다 — 쓰러지면 규칙(`Sim`)이 그 지역의 처음으로 되돌린다(적도 다시 선다; 연 문은 열린 채).
- 쉬는 자리는 임시 규칙에서 체력을 채운다(§3.1). 보스(`sim.bossState()` → `state.boss`) · 세라의 빛(`sim.lights`) · 고리를 밝게 그리기 · 채찍 모형(`src/v2/whip`, docs/v2/WHIP.md §7 — 지금은 임시 칼 + 빛 줄)은 아직 붙이지 않았다.
- 사람의 `pose: 'work'` 는 서 있는 자세다(맞는 클립이 없다). `cower` 는 무릎 꿇은 자세.
- 영웅 칼은 아직 상자로 만든 임시 칼(`blade`)이다. 적 무기는 모델.
- 캐릭터 모델이 무겁다(§7) — LOD 가 오면 `cast.js` 에서 거리로 바꿔 그린다.
- 캐릭터 그림자는 둥근 얼룩이다. 세계의 빛은 꼭짓점에 구운 것이고, 효과의 빛(불 · 탄 · 타격)은 캐릭터와 바닥 빛 웅덩이로만 비친다.
- 스테이지의 정적 불꽃 메시(`mesh:'fire'`)는 그대로 그려진다 — 그 위에 입자 불이 탄다. 납작해 보이는 잎 모양은 PROPS 구역에 알렸다.
- WebGL1 만 되는 기기: 효과 엔진이 없어 세계 · 캐릭터 · 소리만 나온다(불 · 안개 입자도 없다).
- 묘지처럼 카메라와 놀이터 사이에 키 큰 소품이 있는 곳에서는 소품이 카메라 가까운 면에 잘려 보일 수 있다(WORLD 의 배치).
- `tools/v2/p0_entry_check.mjs` 는 새 일시정지 흐름으로 고쳤다(터치: 새 단추의 「멈춤」 → 일시정지 판 → 「나가기」 줄 / 키보드: Esc → 판 → Esc 로 이어 하기, 다시 Esc → ↓ 로 「나가기」 → Enter).
- 지역을 깃발로 다시 지을 때(§3) 화면이 한 번 어두워졌다 밝아진다(0.3초 + 불러오기). 문짝만 바꿔 끼우는 길은 없다 — 정적 메시가 조각으로 구워져 있어서다.

## 11. 통합 B(이야기)가 꽂는 자리 — 요약

1. `import { STORY, createStory } from '../data/index.js'; const st = createStory(STORY, { warn }); scene.setStory(st.story, { flag: (n) => st.flag(n) });` — `game.go('v2g', { story })` 로 넘겨도 된다. 꽂는 순간 임시 규칙(§10 첫 줄)은 모두 꺼진다.
2. 받는 사건: §6 의 목록. 사람에게 말 걸기 = `talk {id, talk}`, 자리 = `interact {id, kind, event, data, locked}`, 묶음 정리 = `group.clear {group}`, 메아리 = `bell.echo`, 길게 = `bell.long {spot, twin}`, 잠긴 문 = `exit.locked` / `exit.missing`, 지역 = `area.enter {area, era}`.
3. 깃발: 이야기의 깃발이 바뀔 때마다 `api.setFlags({ gate_open: true, … })`(지역을 짓는 깃발만 — `AREA_FLAGS`; 다른 이름을 넘겨도 해롭지 않다). 지금 선 지역이 그 깃발로 달라지면 그 자리에서 다시 지어진다.
4. 부르는 것: 대사 `scene.hud.showDialog({speaker, portrait, side, text, choices, onDone, onChoice})`(초상은 `assets/v2/portraits/<id>.webp`), 알림 `api.toast(text, kind)`, 띠 `scene.hud.banner(kind, title, sub)`, 문 `api.unlockExit(id, area)` · `lockExit`, 사람 `api.hideActor(id)` · `showActor(id)`, 건넘 `api.bellCross()`(어두워짐 → 쌍둥이 지역 같은 자리 → 「오늘 밤이 달라졌다」), 입력 잠금 `api.lock(on)`, 묶음 깨우기 `api.wakeGroup(group)` · 남은 수 `api.groupLeft(group)`, 지역 `api.gotoArea(id, spawn)`.
5. 말하는 동안 그 사람이 `talk1` 을 틀게 하려면 `scene.people.talking = scene.people.byId(id)`(대화 창이 닫히면 장면이 지운다). 장면이 `talk` 사건을 올릴 때는 이미 그렇게 해 둔다.
6. 아직 없는 `api`(§6)는 통합 B 가 `src/v2/game/index.js` 의 `emit()` 안 `_sapi` 에 더한다 — HUD 쪽 자리는 `state.candles · resonance · moon · boss · prompts` 와 `hud.banner · toast` 가 이미 받는다.

## 12. 이야기 · 저장 · 건넘 (다섯째 판, INTEGRATE-B2)

코드: `src/v2/game/storyhost.js`(이야기 주인 `StoryHost` · 저장 읽고 쓰기) + `src/v2/game/index.js` 의 `STORY HOOK` 표시 자리. 검사: `node tools/v2/game_story.mjs --plan boot|first15|saves|cross30|edges`.

### 12.1 이야기 꽂기
- `seams.js` `STORY_LOADER = () => import('../data/index.js')`. 장면은 들어올 때 `_boot()` 에서 이야기와 `AREA_FLAGS` 를 받아 `StoryHost` 를 만들고(`scene.host`), `scene.story = host.story`, 사람의 `when` 은 `host.flag(name)` 에 묻는다. 이야기를 못 받으면 경고 한 줄 뒤 이야기 없이 돈다(임시 규칙 §10).
- **켜지는 때**: 주소에 `area=` 가 없을 때(= 「본 게임」), 또는 `v2story=1`. `v2story=0` 이면 꺼진다. `game.go('v2g', { story })` 로 다른 이야기 함수를 주면 그것을 쓴다(주인 없음). `game.go('v2g', { fresh: true })` = 저장을 읽지 않고 새로.
- `host.api` = DATA_FORMAT §5 의 함수 전부: `showDialog`(HUD 대화 창, 닫히면 다음 쪽) · `banner` · `toast` · `lock`(주인의 잠금 — 장면의 여행 잠금과 따로) · `gotoArea`(`scene.travelTo`) · `bellCross`(`scene.cross`) · `sound`(feel 사건 이름이 있을 때만) · `fx` · `music`(v1 곡으로 잇는 표 `MUSIC`) · `wakeGroup` · `groupLeft` · `unlockExit` · `lockExit` · `hideActor` · `showActor`(`scene.setActor(id, area, v)`) · `prompt`(아래 가운데 알약 하나, 20초) · `objective`(`state.objective`) · `onFlag`(지역을 짓는 깃발이면 장면에 넘김) · `onItem` · `moveActor`(초당 130 으로 걸어간다) · `camera`(`SHOTS` 표: 구역 카메라의 기울기 · 거리 · 높이를 그 값으로, 그동안 입력 잠금) · `wait` · `candle` · `moon`(`state.moon`) · `ring` · `chronicle`(알림 한 줄) · `save` · `end`(띠 → 6초 뒤 저장하고 나감). `spawn` 은 규칙에 없어 경고만 한다.
- **깃발 → 지역**: `FLAGS` 에서 `world: true` 인 것과 `AREA_FLAGS` 에 있으면서 이야기가 선언한 이름만 `scene.worldFlags` 로 넘긴다(이야기에 없는 `past_street_clear` 는 넘기지 않는다 → 그 밤의 에드문트는 `street_clear` 로 선다). 지금 선 지역을 짓는 깃발이 바뀌면 이야기 장면이 끝난 뒤(`st.busy` 가 아니고 대화가 닫힌 뒤) 그 자리에서 다시 짓는다(`scene.rebuildArea()` — 다시 지은 것은 `area.enter` 를 올리지 않는다).
- **올리는 사건**(§6 에 더해): `interact` 는 잠긴 자리도, 종 앞에서 「종」을 길게 누른 것도(`ring: true`) 올린다 · `boss.phase {boss, phase: 'kneel'｜'flee'｜'driven'｜'sent'｜'down'}`(규칙의 kneel · bossFlee · bossReturn · bossDown 에서) · `boss.down {boss, knelled}`.
- **임시 줄이 물러나는 법**: 사람의 `talk` 열쇠가 이야기에 있으면(`host.hasTalk`) 진짜 대사, 없으면 그 사람의 임시 한 줄(`people.js` `LINES`). 누르는 자리 · 잠긴 문은 듣는 장면이 하나도 없을 때만(`host.hears(name, data)`) 장면이 이름표 알림을 띄운다.
- **이야기가 영웅을 붙드는 동안**(대화 창 · 카메라 컷 · 건넘 · 맺음 카드) 영웅은 다치지 않는다: 장면이 규칙의 무적 시간(`hero.ifr`)을 0.4초로 채워 둔다(깜빡임은 끈다). **적은 기다린다**(11-18 CHAPTER): 장면이 틱마다 `sim.hold` 를 켜 두면 규칙이 예고를 거두고, 공격 · 탄을 시작하지 않고, 걷는 적은 150 px 안으로 들어오지 않는다(120 px 안이면 물러선다). 이야기가 놓으면 0.8초 뒤부터 다시 싸운다.
- 지역마다의 곡: `area.music`(`village_burning · village_past · graveyard_mist · ossuary_now · ossuary_past`)을 들어설 때 v1 곡으로 튼다(`storyhost.js` `MUSIC` 표; 빌드에 없는 곡은 `audio.music` 이 건너뛴다). 장면을 떠나면 멈춘다.
- `host.seen` = 플레이어가 본 것의 차례(`['banner'｜'line'｜'notice'｜'objective'｜'prompt'｜'choice'｜'goto'｜'cross'｜'end', a, b]`, 4000개까지) — 검사 도구가 읽는다. `host.warnings` = 실행기의 경고.

### 12.2 저장 (`localStorage['bn.v2.save']`)
- 모양: `{ v: 1, t, why, story: storyObj.save(), area, era, spawn, pos: {x, z, y, face}｜null, hp｜null, reso, nights: { <areaId>: { dead: [...], done } } }`.
- **쓰는 때**: 이야기의 `save` 단계(`why: 'story'`), 장면을 떠날 때(`exit()` — 일시정지의 「나가기」 포함, `why: 'leave'`), 화면이 가려질 때(`visibilitychange`, `why: 'hidden'`). 시험 길(`slice0`)과 끝난 뒤에는 쓰지 않는다. 이야기 장면이 도는 중이면 `story` 는 그 장면이 시작되기 전 모습이다(DATA_FORMAT §10).
- **읽는 때**: 들어올 때. 깨졌거나 판이 다르거나 이야기 상태에 지역이 없으면 버리고 새 게임. 영웅은 **이야기의 지역**에 선다: 저장의 `area` 가 이야기의 지역과 같으면 `pos` 자리, 다르면(지역을 옮기던 중에 끊김) 이야기의 `spawn`. 체력 · 울림 · 밤마다의 기억도 돌아온다.
- **끊긴 장면이 다시 나오게**: 이야기 장면이 도는 중에 저장되면 그 장면은 불러온 뒤 처음부터 다시 나와야 한다. 그래서 ① 울린 트리거는 저장하지 않는다(불러오면 다시 울린다 — 끝난 장면은 실행기가 무시), ② 불러온 첫 지역에서 이미 다 쓰러진 묶음은 `group.clear {group, again: true}` 를, 쓰러진 보스는 `boss.phase {phase: 'sent', again: true}` 를 한 번 다시 올린다(`_raiseCleared`).
- **처음부터**: 일시정지 판의 「처음부터 다시」 → 확인(새 인터페이스: 「그만둔다 / 처음부터」 고르기, 기본은 그만둔다; 옛 HUD: 6초 안에 한 번 더 고르기) → `scene.restart()` 가 저장 · 이야기 · 밤의 기억 · 문 · 깃발을 지우고 첫 지역을 연다.
- **은화와 깨진 것 (BREAK)**: 저장에 `coins`(은화 수 — 이 칸이 없는 옛 저장은 0) 와 `broken`(지금 선 지역에서 깨진 것의 열쇠 `kind@x,z` 목록)이 더해졌다. 은화는 지역 · 건넘 · 불러오기를 넘어 이어지고 `scene.restart()` 가 지운다. **깨진 것의 규칙(이 장르의 옛 약속)**: 영웅이 그 지역에 머무는 동안은 깨진 채다 — 같은 지역을 깃발로 다시 지어도(`scene.rebuildArea()`), 쓰러져 지역을 처음부터 다시 해도, 그 지역에서 저장하고 불러와도. **지역에 새로 들어서면(나가는 곳 · 종의 건넘 · 이야기의 `gotoArea`) 모두 다시 서 있다.** 저장된 자리가 다시 선 것과 겹치면(옛 저장 · 다른 판) 그 하나는 깨진 채로 시작한다 — 영웅이 항아리 때문에 스폰으로 되돌려지거나 갇히지 않는다(`_spotOk` 는 깨지는 것의 상자를 보지 않는다).
- **화면들 (SCREENS, 11-19)**: 저장에 `scr: { read: [줄 열쇠…], chip: 불리언, dr: 0–9, guide: <고장 이름>｜null }` 이 더해졌다(= `host.model.out()`, UI_API §10.0) — 연대기에서 이미 화면에 나왔던 줄(열쇠 = 항목 id, 반만 채워진 줄은 `id + '~'`), 책 조각이 떠 있는가, 가진 성수, 길잡이 초가 켜진 고장(두 밤이 한 이름). `scr` 이 없는 옛 저장(지난 판 모두): 성수 0 · 초 없음, 연대기에 적힌 것이 하나라도 있으면 책 조각이 뜨고 적힌 줄은 모두 새 줄로 빛난다. `scene.restart()` 가 지운다(`model.reset()`). 성수는 규칙의 `hero.draughts` 로 새 `Sim` 마다 다시 건네진다(은화처럼). 맺음 카드와 그 뒤의 연대기 사이에는 저장하지 않는다(§12.4).
- **불러온 직후 2초**: 영웅은 다치지 않는다(깜빡임 없음, 첫 공격에 끝남) — 위 「바뀐 것」.
- 촛불: 이야기의 촛불 수(처음 3, `candle +1` 마다 하나) = `state.candles.max`, 영웅의 최대 체력 = `TUNE.heroHp × 촛불 / 3`(`scene.applyCandles()`). `candle 0` = 가득 + 눌린 쉼터가 다시 일어서는 자리.

### 12.3 건넘 (`scene.cross(opts)` — 이야기의 `bellCross`)
- 되는 때: 쌍둥이 지역이 있고(`area.twin` 또는 `opts.to`), 영웅이 살아 있고, 여행 · 건넘 중이 아니고, 대화 · 일시정지가 닫혀 있을 때. 아니면 `false`(아무것도 바뀌지 않는다; 이야기 쪽은 「종이 둔하게 울린다」).
- 차례: ① 그 순간 — 종의 빛(`holy.bell`) · 종소리와 떨림(`feel.play('bell.toll')`) · 느린 시간 0.8초 · 화면 당김, 옅은 장막이 0.7초 동안 오른다(1697 쪽은 따뜻한 빛, 오늘 밤 쪽은 찬 빛). ② 장막 뒤에서 쌍둥이를 먼저 짓고(`loadArea`), 같은 `x, z` 에 설 수 없으면 `nearestFreeSpot` 자리로 옮긴다. 가까이에 바닥이 없으면 **아무것도 버리지 않고** 거절한다(둔한 종 알림 + 기다리던 이야기 장면을 풀어 주는 `area.enter {refused: true}`). ③ 옛 지역을 버리고 새 지역을 데운다(`_warm`). ④ 건너편: 장막이 1.1초 동안 HUD **아래에서** 걷힌다 — 밤 표시가 먼저 바뀌어 보이고, 밤 띠(「1697 · 그 밤」/「1797 · 오늘 밤」; `years: true` 면 이야기의 「오늘 밤이 달라졌다」), 두 번째 종소리와 빛.
- **2026-11-18 CROSSING — 건넘은 이제 한 장면이다 (`src/v2/game/crossing.js`, `scene.cx`).** 위 「차례」의 옅은 장막은 WebGL1 에서만 남는다. WebGL2 에서는 종마다 · 양쪽 방향 모두 같은 틀:
  - `gather`(0.1초 이상) 종빛이 모이는 동안 쌍둥이를 짓는다(`loadArea(id, flags, breath)` — 정의 | 컴파일 | 빈자리 찾기를 따로따로 태스크로). 종 앞에서 길게 울리기를 시작하면(규칙의 `act` 사건) 미리 짓는다(`cx.prebuild()`) → 답이 종소리보다 먼저 와 있다. 답이 「설 곳 없음」이면 `dull`(0.5초): 둔한 종 `cross.dull`, 1–2 m 에서 꺼지는 고리, 잿빛 연기, 그 뒤 알림 + `area.enter {refused: true}` — 통로는 시작하지 않고 아무것도 바뀌지 않는다.
  - `ring`(0.5초) 종소리 `bell.toll` · 느린 시간 · 종빛 고리: 그 프레임을 사본(색 + 깊이 텍스처)에 그리고 한 번의 화면 패스가 **깊이에서 구한 세계 위치**로 종에서 거리 R 인 곳에 가는 빛 띠를 그린다(땅 · 벽 · 사람 위를 지난다; 뒤따르는 고리 둘). 단추는 물러난다(`state.cross.back` → 패드 0.24초 흐려짐 · 새 손길을 받지 않음, HUD 는 `state.cross.k` 로 흐려지고 밤 표시만 남는다).
  - `passage`(1.2초 이상, `years` 는 3초) 떠나는 밤의 마지막 그림(고리를 그리던 사본을 그대로 맞바꿔 쓴다 — 다시 그리지 않는다)이 얼어붙은 채 시간이 흐른다: 건너갈 밤의 안개 색으로 물들고, 그림자가 쓸고 지나가고, 구름 · 비 · 먼지, 가장자리 침식, 종에서 심장 박동처럼 번지는 고리. 1/4 크기의 「시간 장」 한 장 + 전체 화면 패스 한 번(세계는 그리지 않는다). 그동안 옛 지역을 버리고 새 지역을 올린다 — `_load` 는 `cx.breath()` 로 22 ms 마다 한 프레임을 보내 주고(메시지 태스크), 모델은 하나씩 제 태스크에서 올리고, 데우기는 한 장만 그린다. `years` 면 밤 표시 구석에 해가 달린다(1697 ↔ 1797, `state.cross.year`).
  - `reveal`(0.9초) 새 밤이 종에서 열리는 고리로 드러난다(고리 밖 = 얼어붙은 옛 그림, 안 = 살아 있는 새 밤, 가는 밝은 테와 불티). 고리가 화면을 떠나면 둘째 종 `cross.arrive.past｜now`, 밤 표시가 뒤집히고(`state.cross.turn`), 밤 띠(전과 같다), 단추가 돌아오고 `xing = null`. `glow`(1.1초) 영웅과 종에 남는 빛.
  - 자원: 프로그램 3개는 첫 로딩 화면 뒤에서 컴파일(`cx.prepare()`), 프레임 사본(색 2 + 깊이 1 + 시간 장 2)은 건넘 동안만 있다(그림 크기 0.5 에서 7 MB, 1.0 에서 약 30 MB) — `stats.cross`. 컨텍스트를 잃으면 사본은 버리고 안개 색 바탕으로 통로를 이어 간다. 장면을 떠나면 `cx.release()`.
  - 도구: `tools/v2/cross_shot.mjs`(장면별 프레임) · `cross_measure.mjs`(실시간: 걸린 시간 · 멈춤 · 프레임) · `cross_edge.mjs`(거절 · 컨텍스트 잃음 · 도중에 떠남 · 등급 · 할당) · `cross_owner.mjs`. 새 상태: `state.cross = { on, k, back, turn, year, from, to, beat } | null`, `scene.cx.phase`.
- **밤마다의 기억** `scene.nights`: 지역을 떠날 때 쓰러진 적(`kind@집 자리`) · 마당 끝남 · 울린 트리거를 적어 두고, 다시 오면 되살린다(같은 지역을 다시 지을 때와 같다). 이야기가 꽂혀 있으면 체력 · 울림은 영웅과 함께 건넌다. 저장에 들어간다(§12.2).
- 그 밤에 바꾼 것이 오늘 밤에 보이는 길: 이야기 깃발 → `scene.worldFlags` → 쌍둥이를 그 깃발로 짓는다(`AREAS[id](flags)`).
- 이야기 없이: 예전처럼 종 곁에서 길게 울리면 어두워졌다가 쌍둥이의 같은 자리(이제 `nearestFreeSpot` 을 거치지 않는 옛 길 그대로).
- 새 장면 함수: `travelTo(id, spawn)` · `cross(opts)` · `rebuildArea()` · `setActor(id, area, 'hide'｜'show')` · `nightsOut()` / `nightsIn(obj)` · `applyCandles()` · `restart()`. 새 상태: `state.objective`(구역 이름 아래 금빛 한 줄 — UI_API), `scene.xing`(건너는 중), `scene.veil`(장막 색).


### 12.4 Chapter 1 from its start to its end (CHAPTER, 2026-11-18) — `src/v2/game/chapter.js`

(English.) `scene.ch = new Chapter(scene)`. The scene calls `ch.enter()` after every `new Sim` (right after `_applyNight()`), `ch.tick(dt)` every tick in the story block of `update()`, `ch.phase(name, e, b)` for the rules' boss events, `ch.arrived()` on the far side of a crossing, `ch.revived()` when the hero has stood up after a fall, `ch.out()` / `ch.load(o)` for the save (`save.ch`), `ch.reset()` on `restart()`. Without a story host nothing in it acts (the rules' own four-second flight stays).

- **Where the hero stands up** (`sim.respawnAt` lives in the rules object, and every crossing, journey, rebuild and load makes a new one). `ch.rest = { area, x, z, y }` is the rest spot he last used (`ch.restAt(def)` - called by the story's `candle` step with the spot whose `interact` raised the sequence); `ch.bell = { area, x, z, y }` is where he last arrived by a crossing. After every new Sim: the rest spot when its area is this one **or its twin** (the same x, z - both nights have their candle there), otherwise the bell he arrived at in this very area, otherwise as before (the area starts over at its default spawn). So a fall at the queen - tonight or in 1697 - stands the hero up at the bread before her door, in the night he fell in; a fall elsewhere in the dungeon stands him up at the last bell he crossed at (it used to be the entry, with tonight's corridor shut). Unchanged: a fall in an area where he neither rested nor arrived by a bell.
- **The queen** (GDD 9.1 minutes 104-114). Which stretch is on is read from the story's flags; her health is kept in `ch.q = { hp (at the start of the stretch), cur (now) }` and in the save.
  1. `!queen_fled` - tonight, first act, as the rules make her. At half health the rules raise `bossFlee`: `ch` holds her (`e.fleeHold`), takes the ghosts she called with her and stages the **tear** (0.9 s: slow motion, she streaks to the crossing bell of her hall, the bell tolls with the crossing's ring, she is gone - the crossing's own effect presets `cross.lift / cross.ring / cross.glow` and sound `cross.rush`; no second crossing system). Then `boss.phase {phase: 'flee'}` is raised (→ `ev_boss_flee`: her line, `queen_fled`, the prompt and the objective that send the hero to that bell, a save).
  2. `queen_fled && !queen_driven` - she is **gone from tonight** (inactive, not drawn, not struck, not locked on, out of her wake group, no boss bar; nothing brings her back, so she cannot be finished without crossing). In `ossuary_past` the area has her in her second act, asleep in her hall (`phase: 2`); `ch` sets her health to what she left with and wakes her when the hero is in the hall. When he has brought her down to `DRIVE_K` (a quarter) the tear runs the other way and `boss.phase {phase: 'driven'}` is raised (→ `ev_boss_driven`). She is gone from 1697 - also from the bell the prompt points to.
  3. `queen_driven && !queen_sent` - back tonight in her second act with the health she was driven out with, asleep until the hero is in her hall (set down there by the arena bell: at once), down to the kneel and the knell (the rules).
  4. A **fall** starts the stretch that is on again (her health as at its start; the rules alone would put her back to full health and her first act). **Leaving, crossing at any bell, a load**: she goes on from the health she had (`q.cur`). A save cut off between the tear and the story's flag loads as the stretch before.
- **No bell sets the hero down behind her entrance**: trigger `boss.enter` is the whole hall and fires on every entry (`once: false`), and in 1697 the arena bell answers dull until she has fled through it (the world gives it `event: 'bell.sealed'`, the story `ev_bell_sealed`).
- **The ending**: the story's `end` step → `ch.end(id)`: the closing banner, after 1.6 s the ending card `hud.showEnd({ title, head, sub, home, far, cont, hint, onDone })` (`src/v2/ui/endcard.js`: the title, the bell-sound circle growing by one ring until it reaches the two places beyond the village - GDD 9.2 cut 8 as far as it can be shown without the valley map - and "to be continued"; `hud.modal === 'end'`, the pad steps back, enemies wait). A tap (or confirm / attack) after 5.6 s → `ch.leave()`: the save, then scene `v2pick` - registered there when the game was opened straight into `v2g` - never the 2D title. The built-in HUD has no card: banner, 7 s, the same way out.
- **Save**: `save.ch = { rest, bell, queen: { hp, cur } }` (an old save has none: no rest spot, the stretches start at a half / a quarter).
- **Rules touched** (PLAY_API): `sim.hold` (enemies wait while the story holds the hero), `hero.bellWait` (a long press that began while the bell was not ready), a held boss fades out completely.
- **Cuts (STORY, 2026-11-19).** `storyhost.js` `SHOTS[name] = { pitch, dist, lookY, shake?, flash?, at?: [x, z], yaw?, tallK? }`: with `at` the camera looks at that place instead of the hero and is not held by the section's `minX / maxX`; `yaw` replaces the section's yaw; `tallK: 0` gives the Fold and a phone the same look point. `host.locks()` (a camera step or `lockInput`) → `state.cut`: no prompt (people / spots), no tutorial pill, no pad (the HUD treats it like a dialogue); enemies wait and presses are dropped as before. People: `p.look = { x, z } | { hero: true } | null` (area `look`, or the story's `moveActor(id, to, { face })`). The queen holds the bell of her hall in her first act: `ch.bellHeld()` (tonight, stage 0, she is awake, the hero in her hall) → `api.bellCross` shows the dull-bell notice, raises the story event `bell.held` and refuses. The ending card after a load: `host.restore()` finds a finished sequence with an `end` step in a save whose card was never dismissed (`save.ch.card` false and `why !== 'end'`) → `ch.pend` → `api.end(id)` once the area stands; `ch.leave()` sets `ch.seen` (saved as `ch.card`). Check: `node tools/v2/chapter_cuts.mjs --saves <dir> --out <dir> [--devices fold_open,phone2] [--only chain,…]` (27+ stills per device; per person: `frame` = share of the body box inside the picture, `seen` = share of the person's own pixels not covered - three renders of the same frame: as it is, without the person, with the person drawn in front of everything; WEAK = one of the people the cut is about under 0.98 / 0.75, under 46 px, the head under the dialogue box, or a pad / pill on screen while the story holds the hero), `python3 tools/v2/chapter_cuts_sheet.py <dir>` (one sheet per device).
- Tools: `node tools/v2/chapter_reach.mjs` (static and rule proofs, exit 1 on a failure) · `node tools/v2/chapter_states.mjs --save <a bot save written after ev_boss_flee> [--root <tree>]` (28 scripted state checks: a load, crossings at the riddle-room bell and the hall's bell in both directions, leaving the dungeon and coming back, a fall in each night, the story's save after `driven` - exit 1 on a failure) · `node tools/v2/chapter_audit.mjs --out <dir> [--die tonight|past] [--crate 1] [--door-past 1] [--root <tree>]` (the bot; since 11-19 it measures the pad's buttons again at every stretch of play - a run resumed into an open dialogue used to find them at (0,0) and lose every fight) · `node tools/v2/chapter_report.mjs --out <dir> --md <file>`.

## 13. 깨지는 것 · 줍는 것 (BREAK, 2026-11-18) — `src/v2/game/breakables.js`

(English.) `scene.brk = new Breakables(scene)`. Rules: PLAY_API 13. Area field: AREA_FORMAT 15. Sounds: SOUND_FEEL 14.

- **Loading**: `area.js` hands `def.breakables` to the rules as `W.breakables` and makes one collision box per thing (`b.brk = index`; left out of `_spotOk` and of the hero-hidden boxes). After `new Sim(...)` and `_enterAt`, `brk.enter(area, same)` seeds the drop generator (`Date.now() ^ area ^ visit`, or `?v2seed=N`), re-breaks what this visit had broken (`same` = rebuilt in place, or the first load of a save made here), breaks silently whatever overlaps the hero's body, and bakes the whole ones.
- **Picture**: one atlas for everything (512 x 512, painted at run time: `paintBreakAtlas` - two glazes with runs and an incised band, raw clay, linen, crate boards with nails, staves, iron, rope, a barrel head, a coin face), one static buffer per area for the whole things (lit vertex by vertex with the kit's own `lightAt`, lifted like the kit's props; a broken one's vertices are folded away with one `bufferSubData`), one dynamic buffer for pieces and pickups. Draw calls: **1** while anything is whole, **+1** while pieces or pickups are live, **+1** while pieces fade (blended). Contact shadows go into the scene's ground batch and glints / glows into its glow batch (no draw call of their own).
- **Pieces** (`pieceModels(kind, variant)`): 9-14 curved clay shards per jar - each a patch of the jar's own wall with the glaze outside, raw clay inside and a raw edge 1.9 thick, corners pulled in - plus the foot, which stays where it stood; a crate gives 12 side boards, 3 lid boards, 4 corner posts and 6 splinters; a barrel 8 bowed staves, 3 hoops and the head in two halves. Each piece starts exactly where it sat, lit as the whole thing was on that side, leaves along the hit, outward and up, tumbles (quaternion), bounces off the floor up to twice and off walls, comes to rest on its flat side, lies 1.0-2.5 s and fades in 0.5 s. Pool of 128 (the oldest is reused). Frozen while the hit-stop holds the world.
- **Pickups**: the rules' pool drawn as a spinning silver coin with a struck bell (a glint when a face turns to the camera), a red cut stone, and the resonance piece as an upright six-sided shard of the bell's blue with a blue glow, leaning 17° and turning about the vertical (until 2026-11-18 a pale octahedron tumbling on two axes: from the game camera it read as a flat white square on the floor); they blink faster and faster in their last 3 s. A piece the hero has no use for (full health / full resonance) is taken like any other and arrives here as `pickup('coin', 2, p)` (PLAY_API 13).
- **Feel**: `feel.play('break.clay'｜'break.clay.b'｜'break.clay.c'｜'break.crate'｜'break.barrel', b, vol, pitch)` - the scene never plays the same clay set twice in a row, pitch 0.9-1.14 times the kind's size (urn 1.2, jar 0.9), level 0.9-1.1. The recipe's `stop` (0.03-0.04 s, below an L blow's 0.045) and `shake` (0.07-0.11) are applied once; **a roll takes no hit-stop** (0.7 of the shake). Haptic `breakL` (phone 6 ms; pad 45 ms weak motor). Dust: effect preset `break.puff` (pow 1 clay, 0.7 urn, 2 crate, 3 barrel). Picking up: preset `pickup` (pow 1 / 2 / 3) with its `pickup.coin / heal / mana` sound; coins taken within 0.09 s share one ring of light, every coin is heard; a dropped coin's bounce plays `pickup.clink`.
- **Coins**: `scene.brk.coins` is the count (the rules' `hero.coins` is set from it every tick, so a new `Sim` or a revived hero keeps it); `state.coins` for the HUD (UI_API).
- **Numbers**: `__v2.stats.breakables = { draws, tris, whole, shards, pickups, peak, coins }`.
- Tools: `node tools/v2/break_shot.mjs --plan jar｜crate｜barrel｜drops｜roll｜five｜areas｜hud`, `node tools/v2/break_check.mjs` (memory across rebuild / save / travel, the saved spot beside a jar, numbers), `node tools/v2/break_dump.mjs <area>`.

## 14. STAGE (2026-12-23): the camera of the story — `src/v2/game/stagecam.js`, `films.js`
Written by the main session from the source and the lane's log (the lane was cut before it could write this). The lane's brief: `tools/v2/workflows/up3d/stage.txt`; its log: `up3d/logs/stage.md`.

**What a new scene has to do: nothing.** A dialogue in `data/dialogs.js` is directed by itself: when a page opens (`index.js _say` → `host.dir.line(d)`), the director finds the speaker and the listener among those who say something in that dialogue set (`_castOf`), lets them turn to each other (feet, body, head), gives the speaker his hands (`TALK`: clips of the shared library, the first the model has), lets the listener nod, and searches a place for the camera (`_search`, `_blocked`): a two-shot from the side the play camera is on, then over the listener's shoulder or close, sizes in turn; at least 2.5 s between cuts, none for a very short page, a slow push-in while a page is read. A place is refused when a box of the world, a post, another person or the floor stands in it or between it and the faces; no place free = the picture that is up stays. Everything looks NORTH: world and sky are built to be seen from the south.
- **People of a new chapter**: give each a row in `TALK` (hands) and, if he is to stand in a way of his own, his clip in `people.js`. A person must exist in `sc.people` (or be the boss) to be filmed; a speaker without a body (a voice in a glass) gets the listener's face (`side`) — that is meant.
- **Room for the camera**: a talk needs about 260 world px of free floor south of the two, no post or burning lamp between them and it. `_marks` puts the hero beside her instead of in front of her, never near a door (it sent the bot astray once). Set talk spots with that in mind.
- **Light**: `dir.light(body, opt)` puts the strongest lamp a little round to the front and adds a soft key while a talk is filmed; halos of lamps near the speaker shrink; the area's own mist lies further forward behind a face.
- **Around it**: `storyhost.js tick → dir.tick(dt)`; `index.js _camera`: `dir.give(c)` first (the play camera goes on in its own state), `dir.take(c, camP, dt)` last; `index.js render → dir.hud(...)`: bars, the HUD's pieces step back, the dialogue box, cards (`dir.card(sec)`) and banners stay. A fault in a picture is caught and gives the picture back to the play camera (`_fail`): it never stops the game.

**A film** (a great moment, 4 to 12 s, at least three pictures) hangs on a `camera` step of `data/events.js`: `['camera', '<shot>', seconds]` plays `FILMS['<shot>:<seconds>']`, else `FILMS['<shot>']`, else the old fixed rig of `SHOTS`. An entry is `(dir, hero) => [[seconds, eye from, eye to, look from, look to, { on, per, end, hero, act }], …]` in world px (+x east, +y up, +z north), or `null` when it cannot be made here (then the rig). `on` runs when a picture begins, `per(dir, 0..1, dt)` every tick, `end` when it is over; `list.fin` when the film is over **or ended by a touch** — so nothing the story needs may live in a film. The last picture goes on, slower and slower, under the lines that follow, and a talk may begin in it without a cut (`_holds`). `snd(d, name)` and `shake(d, k)` for sound and trauma; `pin(q)` keeps a drifting boss in place; `d.name(text, sub, seconds)` writes a name low on the left.
**The first sight of a kind of enemy**: 1.2 s, the camera leans, its name; once per kind and save place; never while he is being hit or busy (`_calm`); off with the shake setting. A new kind needs only its name in `TEXT`.
**Checks**: `node tools/v2/stage_check.mjs --saves <chapter bot saves> --out <dir> [--devices fold_open,phone2] [--only a,b] [--strip 12] [--fast n] [--skip n]`: per page the speaker's height (aim: a third of the picture), the head's place, seen or covered, under the box; add a row per scene to its table. Chapter 1 on the Fold: 118 of 120 speakers a third or taller, none covered; on phone2 114 of 115, two under the box, two outside (Edmund when he steps out of the dark: the listener is shown).
**Known gaps**: faces do not move (no blend shapes); the first talk of a session costs about 20 ms when its box is first drawn, under the cut.

**14.9 Chapter 2 (round 4).** `films2.js`: `FILMS2` has the same shape as `FILMS`; `PAGES[<talk key>] = (dir, hero) -> [ [eye, eyeTo, look, lookTo, opts] | 'keep' | null, … ]` sets the picture of a talk page by page (null = the director's own choice, 'keep' = go on with the last). Every film name has a row in `SHOTS` (storyhost.js), the rig that stands in when the film cannot be made. A film may say `hush` (0..1: the beams and the knell's glow go down while it runs, `nightfx.js hush`).
- **Seats.** `dir.sit(x, z, dx, dz)` seats the hero (no whip while he sits), `dir.seatFor(id, x, z, dx, dz, kind)` a person: `kind` is `'board'`, `'bowl'`, `'eat'`, `'hands'`, `'talk'`, `'cup'` (`src/v2/char3d/seats.js`, ANIM_LIBRARY 14). Give the bench's middle: hips, soles and hands are measured on each body. Everybody gets up under the next cut that is not theirs (`getUp`, `camera null`).
- **The bell's rope.** `dir.ring(id, x, z, dx, dz, 'rope' | 'whip')` puts a person at the rail and hangs a rope, or his whip, between her fists and the bell's iron eye (`src/v2/game/rope.js`: drawn by a second whip renderer made on demand; `pullOf(body)` makes the clip of the pull for that body; every pull calls `parts.strike`). `dir.getUp()` lets it go.
- **Held body.** `dir.hold()` keeps the fallen bride kneeling with her head lifted while she speaks, `free3()` lets her go.
- **Companion.** In `convent_now` Sera is put beside him under the first cut of a talk in which she speaks and he is more than 300 px from her place in the court; she stays until he walks on, then fades and is in the court again. `dir.beside(x, z)` finds the spot. (Sera as the hero: this must not run, see `_bring`.)
- **`until: 'flag'`** on a row of `actors`: the person is there only until the flag stands. `convent_past` has `leaves_1..6` (the six with their lamps, from `elsebeth_sent` until `anchor_past`), `convent_now` has `camilla` at the high window (from `elsebeth_knelt` until `elsebeth_sent`).
- **The glass that answers.** `assets/v2/env/glass_hill.webp` holds two pictures, made by `tools/v2/glass_bake.mjs` in the game's own renderer from the models of the game; `anchor_answer` hangs them into the glass `b3` and takes the other three out of the list meanwhile (one texture of glasses is drawn in a frame).
- **One thing after the other.** `host._turn(go, secs)`: in chapter 2 toasts, cards and banners wait for each other; the name of a place keeps the prompt away for 2.6 s (`host.placeT`).
- **`SHOTS[name].built`**: the area is built again with what he has just done before the picture is taken (`bell_post`: the bell hangs there).
- `sc.night.left(shot)` is called after the film has set his mark: the hundred years run over the thing he stands at.
- `dir.pin()` (index.js calls it after `sim.update`, chapter 2 only): the bride waits where she stands while a film or a talk is up (the rules let a boss come on while the story speaks). A film turns her with `d.pn.dx, d.pn.dz`.
- `_rise(p, x, z)` (storyhost): a person whose own pose is `kneel` and who is sent elsewhere by `moveActor` / `putActor` stands there; at her own place she kneels again when the area is built.
- `near(d, h, id, side)` in films2.js: two people wherever he stands (she is set 104 beside him) -> `{ two, her }` for a PAGES row.

## 15. PIECE 2 (2026-12-23): the piece, changing parts, the lights layer, the stopped, the mirrors — `src/v2/game/parts.js`, `lights.js`, `stilled.js`, `mirrors.js`

The rows an area gives (`lightables`, `stands`, `wind`, `stilled`, `mirrors`, `changing`) are described in AREA_FORMAT 17, the rules in PLAY_API 16 and 17. The scene **reads** `sim.lits`, `sim.still`, `sim.winds` and never writes them. An area without such rows makes nothing and draws nothing: chapter 1 pays one comparison a frame.

**15.1 The piece.** `?piece=2` in the address, else `localStorage['bn.v2.piece']`, else `PIECE` of `src/v2/data/index.js` (1). A save this app does not understand (unknown area; `ev4_open` done under piece 1) goes back to the title and is never written over.

**15.2 Changing parts** (`scene.parts`). A room asks for one with a row of `changing` (`{ id, mesh, x, y, z, w, h, d, flag, from, to, move: 'shrink' | 'swing' | 'slide' | 'none', secs, sound, solid: { from, to }, box }`); the piece itself is a function of `env/props7.js`, built once in both states. When the flag is set the part moves in place, its box opens or shuts, and **nothing is rebuilt**: all parts of an area together take one draw a texture (6 at most). Do not also bake the piece into the static parts. `scene.parts.get(id)` -> `{ id, t, done, c }` (t 0 = `from` .. 1 = `to`; c = its row: x, y, z, w, h) for a camera or an effect. A flag that only a changing part reads is *quiet*: `rebuildArea` is not called (seven candles lit with the story on: 0 rebuilds, the longest tick 23 ms on a busy box).

**15.3 Lights** (`scene.lights`). Nothing to ask for: every row of `lightables` is drawn (candle: flame, halo, pool; mirror: silver, a sheen, a pale patch on the floor; thorn: the amber rim while the call would reach it). Candles are cut into **three thirds** from west to east, one warm light each, on bodies (`W.lights`) and on the room itself (`uLit*` in `glr.js`, inside the section of the first candle only, off when nothing burns). Do not bake light for candles that can be lit. `scene.lights.at(id)` -> `{ x, y, z, k }`, k = how far it has risen.
**MAGIC may restyle** the table `LOOK` at the head of `lights.js` (colours, radii, times) and the effect recipes it names; the same with `STILL_LOOK` in `stilled.js`. Not the code under them.

**15.4 The stopped** (`scene.still`). `{ id, x, z, pose: 'sit' | 'cup' | 'bundle' | 'turn' | 'stand', face, group, box?, y?, to?: [x, z], model?: 'nun_young' }`. Dark red, held in the pose, no person row needed. The echo frees one: cloth and skin warm up, she takes a few steps (towards `to` when given), thins out and is gone; a load finds her gone. `sit` and `cup` hang 45 px over the floor: put a bench there.

**15.5 What a night remembers.** `nights[area].lit`, `.freed` (lists of ids, in the save only when not empty). `lights.seed(area)` writes them into the area's rows **before** parts are planned and the Sim is made. A group whose flag is set is complete whatever the list says. In an area that names `lantern_found` a candle is remembered only once that flag stands (`W.candlesHold`). The four mirrors of the bride are the chapter's (`ch.bossLit()`), so they outlive a fall.
After a load `_raiseCleared` + `lights.again()` say `group.clear`, `play.lightClear`, `play.stilledClear`, `boss.phase sent` again (`again: true`) for whatever is complete while its flag is missing: a sequence cut in the middle plays again.
A save written while a sequence's last step already leaves the area keeps the place where the sequence ran (`storyhost.js` `_where`, piece 2 only).

**15.6 Growth and caller.** `scene.grown()` after every new Sim and whenever a flag, the caller or the level changes: `sim.setGrowth(host.growth())`, `sim.setCaller(caller, level)`. With piece 1 it returns at once.

**15.7 Mirrors** (`scene.glass`), the plain way. `{ id, x, z, y, w, h, shows: 'twin' | 'face' }`; at most five different pictures an area (all faces share one). `twin`: painted once from the other night's **data** (`areaDef(id, flags)`, no meshes): whole floor or a torn black hole, a shut leaf with a ring or bare hinges and light behind, warm lamps or moonlight. It reads `parts` of kind `floor` (`walk`, `y`) and every mesh whose name says door, gate, grille or leaves (`bare`, `open: 1`, `phase: 1` = open). `face`: a pale young face that fades as the glass takes the light; with a bust in `assets/v2/portraits` add its name to `HAVE`. One canvas 1,024 x 512, one draw.
**The seam for round 5 (DRESS):** `scene.glass.picture(id, canvasOrImage)` puts a real picture into a glass, `scene.glass.clear()` goes back to the plain ones. The guard of a slow device belongs to the caller.

(The glass is drawn with a small bias towards the eye: a part that hangs in front of it stands 25 px or more off the wall's face, or the glass covers it.)

**15.8 Bodies** (CAST-A). The bride's second body `model2` is fetched at `door_guard` (`scene._age`) and changed in place when the rules say `bphase 2` (`_swapAge`). In `convent_now` soldiers, mages and the armour are drawn with 512 pictures. An enemy with `e.hid` has no body, no shadow, no warning, no plate. "남은 적" also counts waves of a woken group that are still to come.

**A whip ring's pill** (`people.js` ringServes, piece 2 only): offered only while `sim.hero.hookId` is set and the ring's `landing` is more than 160 px away or 40 px above or below him. The skill button is not changed.

**15.9 The two tools.** `chapter4_beats.mjs --out <dir> --cut 1`: the whole route of chapter 2 in the real page (118 actions, about 100 s), each row: ran, seconds, flags, next objective, page errors, real or by hand; a save after every row, `--from <row>` goes on from it; `--stray all` the ways off the route. The fights are felled, the bride's fight is told by hand (the bot plays it: `chapter2_play.mjs`).
`chapter4_states.mjs --saves <dir>/saves`: the app hidden inside six decisive rows at three moments, loaded, next objective; seven saves of the four shapes; a queen's save after a bride's in one page. Run it after every change of `storyhost.js`, `chapter.js`, `lights.js` or the order of steps in `p2_events.js`.

**Not built:** `host.cans.armour` is false (the played Sera: 15.10); the real mirror pictures.

### 15.10 Who is played — `src/v2/game/duo.js` (`sc.duo`, `sc.heroId`; SERA-SWAP, round 5)

The rules' half is `src/v2/play/heroes.js` (PLAY_API 19); this is the scene's. No place of the scene says `'kael'` for "the hero" any more: it asks `sc.heroId` (`'kael' | 'sera'`) or `sc.duo.kit` (`.whip .bell .guard .weapon .grip`).

- **Switches** (`storyhost.js`): `PLAY_SERA` → `host.cans.playAs` (the chapel, what the story asks with `can:playAs`), `PLAY_BRIDE` → `host.cans['playAs.bride']` (the bind; the story does not ask: the rules bind only with `new Sim(..., { bind: true })`, so without it `play.bossBind` never comes). Both are on. In the address: `v2play=0` the cut version, `v2play=chapel` the chapel alone, `v2play=bride`, `v2play=1` both.
- **Where**: tonight's convent only, while `candles_lit` is not set, and only if her body and `w_lantern_staff` are loaded (`duo.can(area)`). A save that says `state.hero = 'sera'` anywhere else, or with the switch off, begins with him; her lines of the objective become his (`sera_candles` → `kael_candles`, `sera_last` → `face_bride`).
- **`duo.play(id, done)`** = the step `playAs`. The SAME Sim goes on (`sim.setHero`): the dead stay dead, candles, health, silver, bottles are one. Veil 0.4 s (0.16 to black, the change, 0.24 back), the camera is cut under it (`dir.part()`), 1.2 s nothing hurts whoever took over. `-> false`: nothing to do (she is asked for and she is it), the story goes on by itself.
- **The other one** is a person: `people.join(...)` puts him at the west door (`p.duo`), shown while he is not played; her own person is hidden while she is. She does not leave the chapel by the west door and stands up in the chapel after a fall. After the seventh candle he takes over at (5890, 1140).
- **The bind**: no veil. `sim.swapHero('sera', gate)`; he is drawn at `sim.duo.away` inside the thorns (`nightfx.js _held`), the camera keeps 0.4 of him. The rules end it (`heroSwap` → `duo.swapped(to)`): second light or a fall. A second bind after a fall comes without the story.
- **White cloth**: `cast.js CLOTH[asset id] = [darker, folds]` → `drawOpts().wh, .fold` → `charr.js uWh`: only near-white texels, the side away from the light is darker. Everybody else 0.3, 0 (the picture as before).
- **Talks** (`stagecam.js`): `dir.aside(p)` hides people, and enemies that still sleep, far behind somebody's close picture; Sera, standing left of whom she speaks to, turns a quarter to the picture. `_late()`: a speaker whom a flag of the same row has just put there gets his picture as soon as he stands. Kind `far` (FAR_A, FAR_K, FAR_UP): the last resort when no near place is free, and the picture of one who kneels beside one who stands.
- **Fires after a cut** (`anchors.js`): a fire that a film or a talk cuts to burns at once.
- **The pad** says `state.pad.attack.mode = 'whip' | 'staff'`.
- **Bran played** (PIECE 4, ROUND 4; `cans['playAs.bran']`, in the address `branplay=1 | 0`). `LANDS[area]` may be a LIST of rows: the first whose `from` stands and whose `until` does not is the one. New words of a row, all optional:
  `piece` · `can` (the switch) · `always` (the row says who is played, not the save: a save of the version without him goes on as Bran) · `keep` [x0, x1, z0, z1] he does not leave it · `free` [..] where he may take over · `rise` one place or a list, the last whose `from` stands · `sit` the other one sits at `door` · `mine` goal lines of the hunter's -> his · `tell` the line of help after the second fall · `back` where the hunter takes over again.
  `forge_now` has two: the corridor (`p4_hammer_lent` .. `p4_corridor_out`) and the captain's third part (`done:ev6_handover` .. `p4_gareth_knelt`).
- **The save** of Bran: `hero 'bran'`, `reso` = his rays, and beside it `moon` = the hunter's cells (absent for everybody else; `v` stays 1). `duo.moon()` writes it, `duo.carried()` reads it.
- **Nobody twice**: while he is played his person and the called ally Bran are away; the hunter is the person at `door`.

## 16. PIECE 4 (2026-12-24, HOST): conditions, things that move, fog and still fire, Bran in the world — `src/v2/game/movers.js`, `index.js`, `parts.js`, `people.js`, `storyhost.js`

Everything here asks for `?piece=4` or for a row that only the areas of chapter 5 have. An area without such rows makes nothing and draws nothing. The rows themselves: AREA_FORMAT 18; the rules: PLAY_API (PIECE 4); test hall: `index.html?scene=v2g&piece=4&area=lab2` (`&callers=sera,bran`, `&v2story=1`).

**16.1 One reader of conditions.** `scene.conds(list)` → true when every word holds: `flag`, `!flag`, `done:<event>`, `!done:…`, `era:`, `area:`, `has:`, `seen:`, `can:`. It is the story runner's own (`host.st.test`), there is no second one.
- `scene.shut(row)`: `row.shutIf = [[cond, …], …]`, shut while all of one list hold. Read at the touch at exits (the wall of the exit's box stands), at hot spots, at bells (press and long ring) and at the map's travel. What it says: `row.says` = a word of `TEXT.toasts`; event `way.shut { id, says }`.
- `scene._whens()` runs after the build of the rules, after every flag, after every finished sequence: each row of `leans plates grates flames stillFires heats` with `when` gets `sim.setWhen(id, on)`; `W.sunMarks[i].off` is true or false from the sun's `off` / `when`. `scene._condN` counts these runs: whoever keeps an answer asks again when the number has changed.
- Hot spots: `when`, `until` (any condition) and the story's `hideActor` / `showActor` (these go first). Persons: `when`, `until` take one flag.

**16.2 What `movers.js` draws, and from what.** It reads `sim.mv` and `sim.lits`, writes nothing into the rules, makes no object in a frame.

| row | read | picture |
|---|---|---|
| lean | `sim.mv.leans[] .state .k .p`, the changing part `row.part ?? row.id` | the part itself moves (`parts.js` takes `k` from the row, so nothing changes at the flag); light on the side to push when he is near; dust, `lean.grind` rising with the push, `lean.home` and a small shake at home; the hunter's clip `push` with both hands on it while he leans and walks after it |
| plates | `sim.mv.plates[] .lit .state` | the disc or sun: dark, half lit, lit; one alone 3 s → toast `plate_shut` |
| still fire | every changing part with `mesh: 'stillfire'`, `k` of `sim.mv.still[]` | painted flame with its clock stopped and a red tone; at `thaw` red to gold, it burns down in 1.4 s, soot stays |
| fog | `sim.lits[]` of kind `fog` | a bank of ash violet; her light opens a round room (the light's own `r`) in 0.4 s, a thin rest at the knee; amber rim where a call would reach it now; thin once the hunter is through, so it never hides him |
| white heat | `sim.mv.heat[] .k .state` | the iron on the anvil (top of the box that stands under the row): dull red while its turn runs, white while a blow counts, sparks at `heat`, grit at `heatDull` |
| grate | `sim.mv.grates[] .state .k`, the part `grate_<id>` | `area.js` makes one changing part for every row of `stage.grates` (mesh `fallgrate`, only the leaf; the frame is the place's own deco); `movers.js` carries it by `k`, shakes it while it warns, grit from above, dust and a small shake when it is down |
| flames of the corridor, the smith's chain | `sim.mv.flames`, `sim.chain` | `src/v2/game/forgefx.js` |

- Every number of the picture stands in `LOOK` at the head of the file. Sounds by name (`lean.grind lean.home fire.thaw plate.on plate.half`), each with a sound of today as its stand-in.
- `stage.hide` (AREA_FORMAT 18.1) is obeyed by the static meshes, the changing parts, the still fire and the list of what may hide the hunter.
- `parts.js`: `p.mv` = a row of the rules that carries the part (instead of its own clock), `p.paint` = the mesh is not drawn, somebody else paints it. A part longer than 300 is asked for at its two ends as well.

**16.3 The story hears the rules.** `play.ally { who, how, id }` (`how`: `sign land relief go …`; `id` = the mark he stands on, at `relief` the brother). The other events of chapter 5 carry one plain object (`P4_PLAY_EVENTS`). `play.relief { id, n, again: true }` comes once more after a load that finds a brother relieved but `p4_<id>_sent` not set (a save in the middle of his sequence).
- `host.strokes()`: 7 less one for each of the six `p4_<brother>_sent`, 0 after `done:ev6_captain`.
- `can:playAs.bran` is false until SWITCH-2. `scene.grown()` hands on `state.callLvs` (`sim.setCallLevel`) and `p4_bran_free` (`sim.setReliefs`).
- A relieved brother (`e.empty`) stays standing as armour until his part `empty_<id>` is there; no ash, no reward. A brother who went back to his post (`backToPost`) is not woken by the story's stir. `a3.opt.heat = e.glow`.
- In `west_*` and `forge_*` the story's `banner night` is shown again when the crossing lands: the plain banner of the crossing comes first in the same tick and the story's stands over it (`host.nightB`, `nightT` help only when the order is the other way round).
- `reliefTell { id }`: the anvil counts what is left (`sc.amb.tell()` gives the seconds). The first relief waits until the last stroke has rung (one touch goes on after 1 s); a later one holds the scene at most `TELL` 1.6 s, and not at all while another foe still fights. The wait is on the scene's clock: a pause holds it, a load drops it.
- **THE HOLD (`src/v2/game/grip.js`, class `Grip`, `host.grip`; sheet 10.4).** The steps: `['heldBy', { by, who }]` the attack button belongs to the scene, `['hold', { max }]` from here on letting go is the deed and the step waits for it, `['heldBy', null]` over. `host.locks()` is true while `grip.st` stands: every press from before is dropped (`sc._dropPresses`), a thumb that already lies on the button holds. While the words are said (`ph 'lines'`): 1.5 s without a touch count as held; let go = the whip slips (`slips`, sparks, no end), press again = taut. While he may let go (`ph 'pot'`): a release is the deed; without one it comes by itself after `max` s. Then 0.34 s of the open hand (`ph 'open'`) and the story goes on. A thumb lifted while the game was paused is no deed. `play.letGo { by: 'whip', who, how: 'hand' | 'time' }`. `grip.st` = null or one object `{ k: 0..1, word }`, written in place, is `state.hold` for the HUD. `grip.log` = what happened, for tools. The numbers stand in `GRIP`. The picture is `host.dir.line3` (threeline.js): the grip writes `slack` and `slide`, nothing else.
- **The chain is one breath.** Until `done:ev6_let_go` no part of it is kept: `index.js _keepNight` leaves the dead of `chain_waves` out of the memory, `sim.smithAnew` (ch. forge.js) sets the smith back after a fall, and `storyhost.js _chainAnew` (asked twice a second, only before the furnace) wakes the waves again without a word when the story has already spoken. The flags of the chain and of the pot are set by one row, so "chain cut, pot not shown" cannot be saved.
- **`play.throwBack { id }`**: an enemy was thrown back by the great shield (`index.js`, from the rules' `shove` with `thrown`). **`sim.restK`** (written by `storyhost.js`): both callers are paid half as long between `ev6_road_dead` and `ev6_road_clear`, 1 everywhere else.
- **Where BRAN-SWAP hangs in** (round 4; until then `can:playAs.bran` stays false). `ev6_loan`: a step `['if', ['can:playAs.bran'], [...]]` inside the row takes him over; the cut version goes on with the hunter who carries the lent hammer · `ev6_dawn` (last fire) runs only when he can be played · `ev6_corridor_end`: one row for both, `playAs kael` in it does nothing today · `ev6_handover` (`if: ['can:playAs.bran']`, part III) against `ev6_handover_cut` (`['!can:playAs.bran']`, the film `shield_under` and the call without price) · `ev6_gareth_kneel` (its `playAs kael` is there already and does nothing today). The suns `cut_1` to `cut_4` exist in both versions; played, he stands on them himself.
- `state` for the HUD in chapter 5: `strokes` (null before `ev6_forge_enter`), `reliefNear`, `hold`, `boss.part`, `boss.clasp`, `boss.lock`.

**16.4 Bran in the world.** His body is loaded with every place as soon as he can be called. The story's Bran is hidden while the called one is on or he is played. `area.waits` (`people.js _wait`): free, not called, not played, he stands at the nearest row whose flag stands and changes it when the hunter is 500 away; no prompt there. When a talk begins while he is called, the rules let him go, and he stays where he stood until the talk is over; at `play.relief` with `again` he stands beside that brother (`people.standBy`).

**16.5 The touch bot.** `node tools/v2/chapter5_play.mjs --out <dir> --from tools/v2/fixtures/saves_p2/e_card_r2_open.json [--to <event>] [--max-seconds 500]`, then `--from last`. Real pointer events only; every help is written down with its reason. The beats stand in one table between the two lines `BEATS`; hands: `walk useSpot ring light lean bran plate groupBeat go`. `--lab 1` tries the hands in lab2. It knows every row of the sheet's 8.1 (rows 52 to 93 since HOLD, round 3).

**16.6 Films, set pictures, talks of chapter 5.** `films4.js`: `FILMS4` (films, as `films2.js`) and `PAGES4` (pictures of talks). `both(dir, a, b, o)` finds the place from which two people are free, side by side, with nothing near before the glass; `relief(id)` puts the hunter beside Bran, so that the kneeling man is seen. `dir.shows(kind, clip)`: while a film runs a foe who sleeps plays that clip over and over. The anvil and the great wheel are boxes for the director (`_world`). While people talk, foes whose fight has not begun are not drawn (a brother at his post is), and no pill stands while the bars stand.

**16.7 Guests.** A person who can be struck stands in `sim.guests` (`index.js _guests`): Bran under the gate, the smith at the chain. **`duo.js` LANDS** takes one row or a list of rows for an area, each with `from`, `until` (flags) and `can` (the word that must be true, else `playAs`); `duo.landsOf(area)`.

**Who waits for the story.** A group with `spawns[].yard` is woken by nearness (`index.js`, the scan of `WAKE_NEAR`). When only sequences of chapter 5 wake it and none of them may come yet (their `if` does not hold, none ran), `storyhost.js _notYet` takes it away: `e.early`, `hid`, no wall, `wakeBy 'trigger'`. It is there when the conditions hold (asked at every entrance, once a second while one is away) or when the story wakes it. So a row that wakes a group must carry the conditions that belong to it. **Bran in a talk** (`stagecam.js _bringBran`): whoever is written as a speaker and waits at his own place stands beside the hunter under the first cut; called by the rules he stays where he is.

**16.7b Three small things of round 3 (HOLD).** `host._feet()` (piece 4): when a picture has moved the hunter more than 40 px in one tick on to a stair higher than 30 px over his old feet, he is lifted on to it (he used to stand inside the step and fall for ever). `host.seraComes()`: the first fog of the west road opens and Sera stands in her light while she speaks (`p.visit = true` in people.js: a person who is there only while a talk is open). The rules' own `boss.phase` `{ boss, phase: 2 | 3 }` goes to the story under that name.

**16.8 Tools.** `chapter5_beats.mjs --out <dir> [--shots 1] [--from <row>] [--to <row>]`: every row in the real page, a save after each, and for every page of every talk whether the speaker stands in the free part of the picture (FAIL when not). `chapter5_states.mjs --saves <dir>/saves`: every save loaded, fights left, lost and loaded in the middle; `--only chain` (a fall and a load after each stroke), `captain` (a fall and a load in each of his three parts, and knelt but not sent), `end` (card open and closed). A row "by hand" on the main road is now a FAIL of the beats tool. `chapter5_hold.mjs --save <save before the third stroke> --out <dir> [--only down,up,slip,hammer,never,late,pause]`: seven kinds of thumb at the chain, real pointer events (no pictures in the same run: a slow picture makes the pad let go). `chapter5_refs.mjs` (also from `story_check --piece 4`): what the places say about the story (flags, rows, groups, events) exists. Round 5 (AUDIT): `chapter5_beats --odd pause|off` (the pause, or the dark screen, at ticks of every scene) · `--stray` walks use the map itself (`map:<bell>`) · `chapter5_states --only scene` (rows with a film, a swap or a hold and no save step, the app closed in them) and `--only app1` (saves of the cut version opened in the full one) · `chapter5_hands.mjs --out <dir> [--only pairs,held,oath,moon,left]`: two thumbs, a press held through a veil, the app closed in a great blow (the rays come back), the left-handed pad with large letters.
