# 도전 모드 잇기 (HOOKUP)

도전 모드의 새 파일은 지금 있는 파일을 고치지 않고 만들었다. 지금 있는 파일에 넣어야 할 것을 여기 모은다. 절마다 담당이 따로 쓴다. 다른 절을 덮지 말고 자기 절만 더하거나 고친다.

토막의 꼴: `### <이름> \`<파일>\` <자리>` 아래에 까닭과 시험, 그리고 `지금` · `바꿈` 코드 한 쌍. `node tools/career/hookup_check.mjs` 가 '지금' 의 글이 그 파일에 꼭 한 번 나오는지 본다.

넣는 차례: S-1 → S-14 → S0-01 → M → I → V → U → G → F. 새 파일은 모두 있으므로 아래 '한 번에 넣기' 로 한꺼번에 넣어도 된다.

## 시험판 6 에서 새로 쓴 화면 (2026-12-23)

메뉴, 도전 모드의 화면, HUD 를 새로 썼다. 그래서 아래 토막은 고칠 자리가 없어졌고, 하던 일은 새 코드가 처음부터 한다. 줄마다 그 일이 지금 어디에 있는지와, 그것을 알아보는 글을 적는다. `hookup_check.mjs` 는 이 글이 그 파일에 정말 있는지 본다. 글이 없으면 '어긋남' 이다. 이 줄에 없는 토막은 전처럼 '이미 들어감' 이어야 한다.

- 새로 씀: M-02 M-03 S0-01 → `src/ui/flow.js` 의 `mod.runCareer` `afterCareer(ui, summary, intent)` `import('../core/store_wire.js')).then((m) => m.gameStore(ui.ctx))`
- 새로 씀: M-05 → `src/ui/screens/menu.js` 의 `['career', 'menu.career'`
- 새로 씀: M-07 → `src/ui/text_menu.js` 의 `'menu.short.career'`
- 새로 씀: M-10 U-06 → `src/ui/screens/pause.js` 의 `'pause.forfeitBodyCareer'` `career ? 'career.forfeit'`
- 새로 씀: S1-51 S1-52 S1-48 S1-49 → `src/ui/screens/vs.js` 의 `captain: c || sides[i].lineup[0]` `x.title ? t('vs.captain'`
- 새로 씀: G5-05 → `src/ui/screens/vs.js` 의 `intent.context && intent.context.venue`
- 새로 씀: G3-10 G3-11 G3-12 G3-13 G3-14 → `src/ui/sides.js` 의 `data.resolveKits(data.resolveTeam(cfg.home), data.resolveTeam(cfg.away))`
- 새로 씀: G5-06 G5-07 U-03 → `src/ui/clash.js` 의 `ui.clubArt.crest(v.id, parent`
- 새로 씀: S1-50 → `src/ui/sides.js` 의 `m.kind === 'custom'` `lineup[3]`
- 새로 씀: S1-23 S1-24 → `src/ui/cutin_art.js` 의 `heroId.ext && ctx.portraits && ctx.portraits.cutNow(` `ctx.portraits.faceNow(heroId)`
- 새로 씀: S1-25 G-14 S1-53 → `src/ui/screens/result.js` 의 `p.def ? p.def.name + (p.def.no` `d = mvp && mvp.def`
- 새로 씀: G-15 → `src/ui/portrait.js` 의 `look.hero.ext && ctx.portraits) ctx.portraits.paint(`
- 새로 씀: S1-29 S1-30 S1-31 → `src/ui/hud.js` 의 `who.kind === 'custom') { el('i', 'hud-mini-me', box, '★')` `h.no + ' '`
- 새로 씀: S1-33 → `css/hud.css` 의 `.hud-mini-me`
- 새로 씀: U-01 → `src/ui/hud.js` 의 `this.ui.clubArt) { this.portraitCache.clear(); this.faceCache.clear(); }`
- 새로 씀: F-10 F-11 → `src/ui/hud.js` 의 `toggle(this.cardEl, 'hud-noki', this._plain(m, p.team))` `F.plainTeam(m, ti)`
- 새로 씀: F-27 → `src/ui/hud.js` 의 `if (p.id === this.meId) for (let i = 0; i < 10; i++)`
- 새로 씀: F-03 F-04 → `src/ui/hudhelp.js` 의 `plain && h.s !== 'gkSave' ? ''` `plain ? '' : t('hint.ultReady')`
- 새로 씀: F-08 → `src/ui/touch.js` 의 `B.key === 's' && plain && !(hint && hint.s === 'gkSave')`
- 새로 씀: F-16 F-17 → `src/ui/screens/halftime.js` 의 `F.plainTeam(match, 0) && F.plainTeam(match, 1)`
- 새로 씀: G5-04 G6-01 → `src/ui/screens/loading.js` 의 `(venue && venue.name) ||` `? 'town' : 'tunnel'`
- 새로 씀: U-04 → `src/audio/index.js` 의 `import('./sfx_career.js')`
- 새로 씀: U-05 → `src/ui/screens/career_parts.js` 의 `pen: 'ui_pen', stamp: 'ui_stamp', paper: 'ui_paper'`
- 새로 씀: V-01 V-02 V-03 V-04 V-05 V-06 V-07 → `src/ui/screens/settings.js` 의 `await saves.open(v)` `await openSaves(ui)` `if (!saves) {`
- 새로 씀: G-06 → `src/gfx/chars.js` 의 `function portraitDoor(ctx)`
- 새로 씀: U-02 → `src/ui/hud.js` 의 `this.ctx.portraits.paint(c, heroId, team, () => this._faceCame(c))`
- 새로 씀: G3-21 G3-22 G3-23 G3-24 G3-25 G3-26 G3-27 G3-28 G3-29 G3-31 G3-32 G3-33 G3-35 G3-36 G3-37 G3-38 G3-39 G3-40 G3-41 G3-42 G3-43 G3-44 G3-45 G3-46 G3-47 G3-48 G3-49 G3-50 G3-51 G3-53 G3-54 G3-57 G3-64 G3-66 G3-67 G3-68 G3-69 G3-70 G3-72 → `src/ui/screens/career_parts.js` 의 `ctx.portraits` `lookRoom`
- 새로 씀: G3-34 → `src/ui/screens/career_hub.js` 의 `ui.warmMatch({ tier: st.club.tier, special: !!spDef(st) })`
- 새로 씀: G-12 → `src/gfx/chars.js` 의 `(e.actor.generic || e.lost ? 1 : POOL_KEEP_LOADS)`
- 새로 씀: G5-03 → `src/gfx/replay.js` 의 `arena ? arena.goalCam : null`
- 새로 씀: G2-16 → `src/audio/crowd.js` 의 `setPitch(pitch, sound = null)`
- 새로 씀: G2-19 → `src/audio/index.js` 의 `import('./crowd_few.js'))).soundFor(info.context)`
- 새로 씀: G3-58 G3-59 G3-60 G3-61 → `src/ui/screens/career_parts.js` 의 `row('hair', n(CB.create.look.hair)`
- 새로 씀: G3-62 G3-63 → `src/ui/screens/career_parts.js` 의 `el('span', 'cr-tag', n, o.tag)`
- 새로 씀: F-44 → `src/ui/screens/menu.js` 의 `strike:`
- 새로 씀: G2-01 → `src/gfx/stage/arena.js` 의 `mood: moodIn = null, venue = null` `import('./venue.js'))).applyVenue({ venue, pitch, catalog, quality, assets })` `if (dress) { pitch = dress.pitch; catalog = dress.catalog; }`
- 새로 씀: G2-04 G2-05 → `src/gfx/stage/arena.js` 의 `if (!dress || dress.show.crowdfx) try { cfx =` `if (!dress || dress.show.director) try { dir =`
- 새로 씀: G2-11 G2-13 → `src/gfx/stage.js` 의 `text: this._text, mood, venue, calm:` `import('./stage/venue.js')) : null, venue = V ? V.resolveVenue(info.context)` `venue ? false : this.night || (V && V.litNight(info.context) ? 'lit' : false), null, venue)`
- 새로 씀: F-06 F-07 → `src/ui/hudhelp.js` 의 `plainTeam(m, humans[0].team) ? TIP.order.filter((id) => id !== 'special')` `setText(this.tipText, this._tipText(T.now))`
- 새로 씀: F-05 → `src/ui/hudhelp.js` 의 `T.left = humans.length && plainTeam(m, humans[0].team)`
- 새로 씀: G-01 → `src/gfx/chars/actor.js` 의 `genericModel(hero, opts)` `if (hero && hero.ext && !opts.placeholder)`
- 새로 씀: S1-47 → `src/ui/tiers.js` 의 `import { BALANCE, getSpecial, whoOf } from '../data/index.js';`
- 새로 씀: F-19 F-21 F-23 → `src/gfx/chars/markers.js` 의 `constructor(geos, team, name, colorHex, me = false, meHex = GOLD)` `this.meRing = arcMesh(this.meGeo, meHex, 3, 0.026)` `!!who && who.kind === 'custom', meHex)`

세 토막(S1-54 · G2-03 · G2-19)은 소리와 관중석이 그 줄을 이어 고쳤으므로 '바꿈' 의 글을 지금의 것으로 맞췄다. M-11 과 G-09 는 시험판 8 의 '써 보기' 와 차림이 이어 고쳐서 같은 일을 했다.

## 한 번에 넣기 (경기 작업 PLAY3 이 들어온 뒤)

모든 명령은 `herokick/` 에서 돌린다.

1. **맞는지 본다.** `node tools/career/hookup_check.mjs` → `어긋남 0`. 어긋난 토막이 나오면 PLAY3 이 그 줄을 고친 것이다. 토막의 '왜' 를 읽고, 같은 함수에서 같은 뜻의 줄을 찾아 이 문서의 '지금' 과 '바꿈' 을 함께 고친 다음 다시 본다. 소스를 먼저 손으로 고치지 않는다. 문서를 고쳐야 다음 사람도 같은 명령을 쓸 수 있다.
2. **넣기 전의 값을 적어 둔다.** `node tools/career/playerdef_proof.mjs hash --n 24`, `node tools/simtest.mjs determinism equiv`, `node tools/simtest/modes_proof.mjs`, `node tools/simtest/specials_proof.mjs`, `node tools/simtest/controls_proof.mjs`, `node tools/check.mjs`(타이틀까지의 바이트).
3. **넣는다.** `node tools/career/hookup_check.mjs --root . --apply` → `넣음 277 · 어긋남 0`. 하나라도 어긋나면 아무것도 쓰지 않는다. 절반 넘게 이미 들어간 나무에는 넣지 않는다(종료 코드 2). 넣다 만 나무를 마저 채울 때만 `--rest` 를 붙인다. 넣은 뒤에 `--apply` 없이 다시 돌리면 `이미 들어감 276 · 어긋남 0` 이다.
4. **영웅 경기가 그대로인지 본다.** 2번의 명령을 다시 돌린다. 세계 해시와 FAIL 수가 같아야 한다. `summaryHash` 만 S-14 때문에 바뀐다.
5. **이은 것을 본다.** `node tools/career/playerdef_proof.mjs`, `node tools/career/career_sim.mjs --careers 2`, `node tools/career/hooked_proof.mjs`, `node tools/career/kit_check.mjs`, `node tools/career/generic_shots.mjs`, `node tools/career/flow_proof.mjs`(한 묶음씩).
6. **다시 잰다.** 아래 '다시 재기'. PLAY3 도 이 문서의 토막도 sim 을 바꾸므로 `measured.json` 은 반드시 낡는다(2026-12-23 에 다시 재고 맞췄다). 이 일을 하기 전에는 `econ_sim` 과 `career_bot` 이 "다시 재야 한다" 며 실패한다. 일부러 그렇게 해 두었다.
7. **문을 연다.** M 의 메뉴 줄이 들어간 순간부터 사람이 도전 모드를 볼 수 있다. G6 · G7 이 통과하지 않으면 M-05(메뉴 줄)만 빼 두고 나머지를 넣는다. `?screen=career` 로는 열린다.

8. **소품 목록을 새로 만든다.** 배포판을 만들기 전에 `node tools/manifest.mjs` 를 한 번 돌린다. `venue_*.glb` 와 `generic.glb` 가 새 파일이다.

### 넣은 날의 기록 (2026-12-23)

PLAY3 뒤의 소스에 토막을 모두 넣었다. 이 나무에서 `hookup_check.mjs` 는 `이미 들어감 231 · 어긋남 0` 이다. PLAY3 때문에 어긋난 토막은 없었다(처음 227개가 그대로 들어갔다). 넣은 뒤에 찾은 넷은 이 문서를 먼저 고치고 같은 글을 소스에 넣었다.

- V 절: 설정이 저장소를 기다리느라 늦게 떴다. 저장 칸은 그 탭을 고를 때 받는다. 탭 다섯은 넷의 너비에 넣었다.
- G3-63: 마우스로 쓰는 16:10 안팎의 창에서 '선수' 탭의 능력치 이름이 넘쳤다.
- M-11: `?scene=uilab&screen=career` 가 떨어졌다.
- M-12: `static_check` 가 도전 모드도 연다.

같은 날 두 시즌을 손가락으로 뛰어 본 검토를 받아 F 절의 45개를 더했다(모두 276개). 아래의 표는 F 절을 넣기 전의 기록이다. 넣은 뒤의 값은 F 절의 끝에 있다.

| 무엇 | 넣기 전 | 넣은 뒤 |
|---|---|---|
| `playerdef_proof hash --n 24` (24판, 196,638틱) | `7e065bdf` · 요약 `9d9d064f` | 같다 |
| `simtest determinism equiv data inputs` | PASS, 경고 0 | PASS, 경고 0. `summaryHash` 넷만 다르다(S-14 가 요약에 칸을 더한다) |
| `specials_proof` · `modes_proof` · `controls_proof` | 90 · 79 · 94 통과 | 같다. 실패 0 |
| `venue_check --hero` (영웅 구장 여덟 × 두 품질) | 넣기 전의 지문 | 16 통과, 같다 |
| 영웅 경기 규칙의 시간 (48,844틱 일곱 번의 가운데 값) | 틱마다 33.5 µs | 32.7 µs |
| 메뉴가 뜨는 시간 (왕복 60 ms, 다섯 번의 가운데 값) | 3,027 ms, 요청 118 | 3,028 ms, 요청 118 |
| 설정을 처음 여는 시간 (같은 조건) | 13 ms (10–34) | 33 ms (11–40). 고치기 전의 V 토막은 474 ms |
| 타이틀까지의 바이트 | 1,201,734 (여유 55.2 KB) | 1,212,689 (여유 44.5 KB). 한도 1.2 MB 안이지만 **비워 둘 50 KB 에 5.5 KB 모자란다** |
| 타이틀 뒤에 더 받는 것 (영웅만 하는 사람) | - | 저장소 넷 42 KB. 타이틀에서 누른 뒤에 뒤에서 받고 기다리지 않는다(S0-01) |
| `check.mjs --require M4` | FAIL 0 · WARN 11 | FAIL 0 · WARN 11 |
| `assets/manifest.json` | 293개 | 317개 (구장 소품 24) |

이은 것: `playerdef_proof` 실패 0, `career_sim --careers 2` 16판 0 failed, `hooked_proof` 19, `kit_check` 실패 0, `store_proof` 152, `career_proof` 3,753, `generic_shots` 60, `venue_check` 나머지 69, `flow_proof` 의 모든 묶음이 1280×720 과 844×390 에서 통과(1000×609 는 `touch manual save tabs` 만 돌렸다). `shot` 은 smoke 3 · ui 16 · mobile 3 · menus 56 · labs 7 장 모두 통과.

바뀐 기댓값 셋: `summaryHash`(S-14), `shot --preset ui` 15 → 16장(M-04 로 화면 이름이 하나 늘었다), `static_check` 12 → 13장(M-12).

다시 재기(6번): 같은 날에 했다. G6 · G7 · G8 과 미션이 새 시드에서 모두 통과한다(아래 '다시 재기'의 표). `econ_sim` 150/150, `career_bot` 통과. 그래서 메뉴 줄(M-05)은 그대로 둔다. 이때 고친 것은 도전 모드의 파일뿐이라 토막 231개는 그대로다.

2026-12-22 에 PLAY3 앞의 소스를 복사한 나무에서 1–5 를 그대로 해 보았다. 값은 S-1 절과 '다시 재기' 에 있다.

## M. 규칙을 메뉴와 경기 흐름에 잇기

담당: ui. 규칙(`src/career/**`), 데이터(`src/data/career/**`), 화면(`src/ui/screens/career.js` 가 `runCareer` · `afterCareer` 를 내보낸다)은 이미 있다. 이 절의 토막은 S-1 과 함께 넣는다. S-1 이 없으면 경기가 열리지 않는다.

토막 확인과 넣기는 S-1 절과 같다: `node tools/career/hookup_check.mjs --only M`, `node tools/career/hookup_check.mjs --root . --only M --apply`.

**증명**

| 무엇 | 명령 | 통과 |
|---|---|---|
| 규칙 전체, 저장과 이어 하기, 기권, 글자 | `node tools/career/career_proof.mjs` | `0 failed` |
| 진짜 시뮬레이션으로 한 시즌과 다음 시즌 첫 경기 | `node tools/career/career_sim.mjs --careers 2` | `0 failed` (S-1 전에는 SKIP) |
| 지금의 컵 · 수련 · 빠른 대전이 그대로다 | `node tools/simtest/modes_proof.mjs` | FAIL 수가 넣기 전과 같다 |
| 타이틀 길 증가 | `node tools/check.mjs` | FAIL 0. 이 절의 몫은 538바이트다(2026-12-21 사본에서 잼) |
| 메뉴 → 도전 모드 → 경기 → 기권 → 결과가 규칙에 들어간다 | Playwright: 메뉴에서 도전 모드, 경기에서 Esc, 기권하기 | `season.results[0] === 'L0-3'` |

마지막 줄은 `node tools/career/hooked_proof.mjs --root <폴더>` 가 진짜 화면으로 한다. 2026-12-22 에 토막을 모두 넣은 사본에서 통과했다.

### M-01 `src/ui/flow.js` `LAZY`

왜: 도전 모드의 화면과 규칙 묶음을 처음 열 때만 받는다. 타이틀 길에는 이 한 줄만 더해진다.
시험: `check.mjs`.

```js 지금
  practice: () => import('./screens/practice.js'),
  teamselect: () => import('./screens/teamselect.js'),
```

```js 바꿈
  practice: () => import('./screens/practice.js'),
  career: () => import('./screens/career.js'),
  teamselect: () => import('./screens/teamselect.js'),
```

### M-02 `src/ui/flow.js` `runFlow`

왜: 메뉴에서 고른 `career` 가 자기 흐름을 가진다. 컵 · 드림팀 · 수련과 같은 약속이다: 의도를 돌려주면 경기, `null` 이면 메뉴.
시험: 메뉴 흐름 Playwright.

```js 지금
    } else if (next === 'cup' || next === 'dream' || next === 'practice') {
      const mod = await modeModule(next);
      const run = next === 'cup' ? mod.runCup : next === 'dream' ? mod.runDream : mod.runPractice;
```

```js 바꿈
    } else if (next === 'cup' || next === 'dream' || next === 'practice' || next === 'career') {
      const mod = await modeModule(next);
      const run = next === 'cup' ? mod.runCup : next === 'dream' ? mod.runDream : next === 'career' ? mod.runCareer : mod.runPractice;
```

### M-03 `src/ui/flow.js` `afterMatch`

왜: 경기 요약을 규칙에 넣는 일은 도전 모드가 한다. `summary` 가 `null` 이면 기권이다. `recordResult` 는 `quick` 과 `cup` 만 세므로 고치지 않는다.
시험: 메뉴 흐름 Playwright, `career_proof`(기권).

```js 지금
  if (mode === 'practice') return withReplay(ui, await (await modeModule('practice')).afterPractice(ui, summary, intent));
```

```js 바꿈
  if (mode === 'practice') return withReplay(ui, await (await modeModule('practice')).afterPractice(ui, summary, intent));
  if (mode === 'career') return withReplay(ui, await (await modeModule('career')).afterCareer(ui, summary, intent));
```

### M-04 `src/core/params.js` `SCREENS`

왜: `?screen=career` 로 바로 열 수 있어야 화면 시험을 짧게 돌린다.
시험: `check.mjs`, 주소 `?screen=career`.

```js 지금
  'result', 'cup', 'dream', 'practice', 'settings', 'help'];
```

```js 바꿈
  'result', 'cup', 'dream', 'practice', 'career', 'settings', 'help'];
```

### M-11 `src/ui/screens/career.js` 실험실에서 여는 문

왜: M-04 로 `career` 가 화면 이름이 되면 화면 실험실(`?scene=uilab&screen=career`)과 `shot.mjs --preset ui` · `menus` 도 이 화면을 연다. 실험실은 화면 파일의 `default` 를 부르는데 이 파일에는 없어서 `fn is not a function` 으로 떨어졌다(2026-12-23 에 넣은 뒤 찾음). 게임은 `runCareer` 를 곧바로 부르므로 달라지지 않는다.
시험: `node tools/shot.mjs --preset ui` 16장(전에는 15장).

```js 지금
export { runCareer, afterCareer } from '../career.js';
```

```js 바꿈
import { runCareer } from '../career.js';
export { runCareer, afterCareer, afterTry } from '../career.js';
/** 화면 실험실의 screen=career: 저장 칸부터 시작하는 흐름 그대로 */
export default (ui) => runCareer(ui);
```

### M-12 `tools/static_check.mjs` 메뉴를 도는 차례

왜: 이 검사는 복사본에서 메뉴의 화면을 모두 열고 한 판을 돌린 뒤 '받지 않은 스타일시트' 를 찾는다. 도전 모드를 열지 않으면 `css/career.css` 가 걸린다. 도전 모드의 저장 칸도 연다. 검사가 더 엄해진다: 복사본에 도전 모드의 파일이 빠지면 이제 여기서 걸린다.
시험: `node tools/static_check.mjs` 화면 13장(전에는 12장), 문제 0개.

```js 지금
      ['practice', 'menu.practice', 'practice'], ['watch',
```

```js 바꿈
      ['career', 'menu.career', 'career_slots'],
      ['practice', 'menu.practice', 'practice'], ['watch',
```

### M-05 `src/ui/screens/bodies.js` `menuScreen` 의 줄

왜: 메인 메뉴의 도전 모드 줄. 자리는 2.2 의 차례대로 컵과 드림팀 사이다. 큰 그림 `ui/bg_career.webp` 는 이미 있다.
시험: 메뉴 흐름 Playwright.

```js 지금
    ['dream', 'menu.dream'],
    ['practice', 'menu.practice'],
```

```js 바꿈
    ['career', 'menu.career'],
    ['dream', 'menu.dream'],
    ['practice', 'menu.practice'],
```

### M-06 `src/ui/text.js` 메뉴 이름

왜: 줄 이름. 도전 모드 안의 글자는 여기 두지 않는다(`TEXT_CAREER`).
시험: 메뉴 흐름 Playwright.

```js 지금
  'menu.dream': '드림팀',
```

```js 바꿈
  'menu.career': '도전 모드',
  'menu.dream': '드림팀',
```

### M-07 `src/ui/text.js` 메뉴 설명

왜: 줄 오른쪽의 설명.
시험: 메뉴 흐름 Playwright.

```js 지금
  'menu.desc.dream': '영웅 40명 가운데 다섯을 골라 나만의 팀을 만듭니다. 세 팀까지 저장하고 그 팀으로 경기합니다.',
```

```js 바꿈
  'menu.desc.career': '내 선수를 만들어 동네 조기축구에서 권역 리그까지 올라갑니다. 다음 리그는 준비하고 있습니다. 선수는 셋까지 저장할 수 있습니다.',
  'menu.desc.dream': '영웅 40명 가운데 다섯을 골라 나만의 팀을 만듭니다. 세 팀까지 저장하고 그 팀으로 경기합니다.',
```

### M-08 `src/ui/text.js` 기권 안내

왜: 컵의 안내는 "대회에서 탈락합니다" 라서 도전 모드에 맞지 않는다.
시험: 메뉴 흐름 Playwright.

```js 지금
  'pause.forfeitYes': '기권하기',
```

```js 바꿈
  'pause.forfeitBodyCareer': '이 경기는 0 : 3 기권패로 기록됩니다. 경험치와 수당은 없습니다.',
  'pause.forfeitYes': '기권하기',
```

### M-09 `src/ui/screens/pause.js` `cupMatch`

왜: 도전 모드도 "처음부터" 가 없고 나가면 기권이다(13.4 의 9).
시험: 메뉴 흐름 Playwright.

```js 지금
  return !!cfg && cfg.mode === 'cup' && Array.isArray(cfg.humans) && cfg.humans.length > 0;
```

```js 바꿈
  return !!cfg && (cfg.mode === 'cup' || cfg.mode === 'career') && Array.isArray(cfg.humans) && cfg.humans.length > 0;
```

### M-10 `src/ui/screens/pause.js` 기권을 묻는 글

왜: M-08 의 글을 쓴다.
시험: 메뉴 흐름 Playwright.

```js 지금
body: t('pause.forfeitBody'), yes:
```

```js 바꿈
body: t(ctx.match.cfg.mode === 'career' ? 'pause.forfeitBodyCareer' : 'pause.forfeitBody'), yes:
```

### 화면이 규칙을 부르는 법

규칙 함수는 받은 `state` 를 고치지 않고 새 `state` 를 돌려준다. 이름이 `_` 로 시작하는 함수는 규칙 안에서만 쓴다. 화면은 돌려받은 `state` 를 `store.write('career.N', state)` 로 쓴 **다음에** 그 결과를 보여 준다(뽑기 → 저장 → 보여 주기).

| 때 | 부르는 것 | 돌려받는 것 |
|---|---|---|
| 글자 등록 (한 번) | `addText(TEXT_CAREER)` | 열쇠는 모두 `career.` 으로 시작한다 |
| 저장 문서를 읽은 뒤 | `migrate(doc)` | `{ ok, doc, code, fixed }`. `ok` 가 거짓이면 그 칸을 열지 않는다. 훈련 종목 · 이번 미션 · 기사 칸만 이상하면 처음 값으로 고치고 `fixed` 에 이름을 적는다 |
| 만들기: 초안 | `defaultDraft()` `presetIds()` `presetDraft(id)` `randomDraft(seed)` `suggestName(nation, seed)` | 초안 `{ nation, name, nameEn, no, role, foot, h, w, look, pts }` |
| 만들기: 능력치 단계 | `attrSources(draft)` `startAttrs(draft)` `roomFor(start, i)` `checkPoints(draft)` `recommendPoints(draft)` | 줄마다 값과 까닭(포지션 · 키 · 몸무게), 남은 포인트 |
| 만들기: 확인 | `checkDraft(draft)` | `{ ok, errors: [{ step, code }] }`. `code` 의 글은 `career.name.err.<code>`. `real` 은 한 번 알리고 그대로 쓸 수 있다(`soft`) |
| 만들기: 끝 | `createCareer(draft, seed)` → 구단을 고르면 `joinClub(state, clubId)` | `{ state, sign, article }`. `sign` 은 서명 화면, `article` 은 `renderArticle(article)` 로 그린다 |
| 허브 | `preview(state)` `standings(state)` `calendar(state)` `leaders(state, 'g')` `scheduleOf` | 시즌이 끝났으면 `preview` 는 `null` 이고 `state.season.end` 가 있다 |
| 미션 · 난이도 | `setMission(state, i)` `setOption(state, key, value)` | 새 `state` |
| 이름과 등 번호 | `nameOpen(state)` `setName(state, name, nameEn)` `setNumber(state, no)` `takenNumbers(state)` | 이름은 시즌과 시즌 사이(마지막 경기 뒤부터 다음 시즌 첫 경기 앞까지), 등 번호는 언제든. 닫혀 있으면 `code: 'closed'` |
| 성장 | `recommendAp` `spendAp(state, list)` `resetAp` `setDrill(state, id)` `buyTraining` `buyBoots(state, color)` | `{ ok, code, cost, state }`. 코인이 모자라면 `code: 'poor'` |
| 킥오프 | `kickoff(state, { ...matchPrefs(settings), device, ball, controlScheme })` | `{ state, intent }`. 새 `state` 를 `store.write(id, state, { kickoff: true })` 로 쓴 뒤 `intent` 를 돌려준다. `tries` 가 올라 있으므로 창을 닫았다 열면 다른 시드로 다시 한다 |
| 경기 뒤 | `applySummary(state, summary, intent.context.career)` | `{ ok, state, report }`. 같은 경기를 두 번 넣으면 `ok: false` 이고 아무것도 바뀌지 않는다 |
| 기권 | `applyForfeit(state, intent.context.career)` | 같은 모양 |
| 시즌 끝 | `state.season.end.offers`, 추천 줄은 `end.pick` | `acceptOffer(state, index)` → `{ state, sign, article, bank }`. 새 시즌이 바로 시작된다. 이때는 `store.writeSeason` 으로 쓴다 |

`report` 의 칸: `res score rate contrib mvp players[] rec mission xp train coin pop rank others goals notes ended`. `notes` 는 알림 띠의 차례이고 `{ key, vars }` 를 그대로 `t(key, vars)` 에 넣는다(`attr` 는 능력치 id 이니 `career.attr.<id>` 로 먼저 푼다). `goals` 는 S-14 전에는 `null` 이다.

경기의 `config.options.mySlot`(내 선수의 칸)은 이제 `kickoff` 가 늘 넣는다(F-29 – F-33): 첫 킥오프에 내 선수를 잡고, 내 선수가 공격수면 킥오프를 직접 찬다. 조종을 내 선수에게 고정하는 `lockSlot`(S-11)은 CA2 의 일이다. 그때까지 새 선수는 골키퍼를 고를 수 없고 '다음 시험판부터' 라고 적혀 있다. 전에 만든 골키퍼는 그대로 이어 할 수 있다.

### 미션과 화면이 읽는 값

`preview(state).missions[i]` 는 `{ id, key 긴 말, short 짧은 말, how 하는 법 | null, n, level 1|2|3, hard, show, run, star, reward: { xp, coin } }` 다(2026-12-24, CAREER_SPEC 6.5). `run` 은 '이어 가기' 하나만 세는 줄의 칸(`t.run` · `p.run`): 화면은 `liveOf(counter, run)` 의 지금 이어진 수를 크게, `have` 를 '최고 n' 으로 작게 보인다. `star` 는 상대 에이스를 말하는 미션이다. 코인은 수준마다 다르다: `CB.pay.mission = [쉬움, 보통, 도전]`. 전의 `CB.pay.hard` 는 없앴다. 곁에 `pick`, `swap`(바꿀 수 있는가), `swapped`(바꾼 칸 | null), `special`(스페셜 | null)이 있다.

- 킥오프의 `intent.context.career` 에 `mission`(id), `special { id, sum, step } | null`, `ace`(상대 에이스의 sim 번호), `aceWho { no, name }`, `pay`(고른 미션을 해내면 들어올 코인: 경기 중의 알림이 이 수를 쓴다. 단계의 기본 수당으로 다시 셈하지 않는다), `half`, `mySlot`, `role` 이 실린다. 경기 화면은 저장을 보지 않고 이것만 본다.
- 경기 장면: `simDriver(ctx, sim, intent, hook)` 의 `hook` 이 `src/ui/misline.js` 의 `missionSession` 이다. `begin` 마다 새로 세고 `step` 마다 `counter.js` 의 `feed` 를 부르고 `summary(s)` 가 요약에 `mis` 칸을 붙인다. 이 칸이 없으면 `applySummary` 가 `countsFrom` 으로 아는 것만 센다.
- `report.mission { id, done, have, need }`, `report.special { id, state: 'done' | 'step' | 'fail', have, need, step, len, want, coin, prize } | null`. 코인 줄 `report.coin.parts` 에 `special` 이 더해진다.
- `swapMission(state, i)` → `{ ok, code, state }`. 라운드마다 한 번.
- 소리는 이름으로만 부른다: `ctx.audio.play('mission.done' | 'mission.special', { ui: true })`. 소리 표에 그 이름이 없으면(null) `src/ui/missionkit.js` 가 있는 소리(`ui_stamp`, `ui_levelup`)로 대신한다.

`CB.soon` 은 경기에 아직 다 들어가지 않는 능력치(화면에서 맨 뒤에 놓인다), `CB.locked` 는 포인트를 못 넣고 추천에서도 빠지는 능력치다. 지금은 둘 다 헤딩과 지구력이고 화면에 '다음 시험판부터' 가 붙는다. 전에 넣은 포인트는 저장을 열 때 돌려준다. 오른발과 왼발은 S-4 의 가벼운 판(F-34 – F-43)이 들어와 풀렸다. **S-5 · S-6 이 들어오면(CA2) 두 목록을 비운다.** 화면은 따로 고칠 것이 없다.

## 다시 재기

동네 리그가 재미있는 세기인지는 결과 모델이 아니라 진짜 시뮬레이션으로 잰다. 사람 대신 AI(`normal`)가 내 팀을 몰고, 규칙은 게임과 같은 코드다. **PLAY3 이 들어온 뒤 한 번, 이 문서의 토막을 넣은 뒤 한 번** 잰다(두 번째는 해시가 같으면 첫 번째의 기록을 다시 합치기만 해도 된다).

```
D=/tmp/career_tape; mkdir -p $D
for r in FW MF DF GK; do nice -n 10 node tools/career/real_sim.mjs --role $r --careers 48 --from 0 --tier 0 --out $D/t0.$r.jsonl; done    # 네 포지션 1,344판, 차례로 3분쯤 (둘씩 함께 돌리면 1분 반)
for r in FW MF DF GK; do nice -n 10 node tools/career/real_sim.mjs --role $r --careers 48 --from 0 --tier 1 --out $D/t1.$r.jsonl; done
node tools/career/real_sim.mjs --merge $D/t0.*.jsonl $D/t1.*.jsonl --fit --gate-now     # 문을 보고, rate.tune 과 미션 횟수의 추천 값을 본다
#   career_balance.js 의 rate.tune · missions.js 의 n 을 고치고 위 줄을 다시 돌린다. 경기를 다시 뛰지 않는다. 미션을 고치면 rate.tune 도 다시 맞춘다(미션이 평판에 들어간다)
#   맞춘 뒤에는 --from 1000 처럼 쓰지 않은 커리어로 한 번 더 뛰어 본다. 그 기록을 저장한다
node tools/career/real_sim.mjs --merge $D/t0.*.jsonl $D/t1.*.jsonl --save               # 마지막에 한 번: tools/career/measured.json
# 미션마다의 달성률: 같은 테이프와 사람 대신의 기록에서 센다. AI 가 누르지 않는 단추(감아차기 · 스루 · 미끄러지기 · 어깨치기 …)는 그 동작을 노리고 뛴 사람 대신(--try)으로 잰다
for r in FW MF DF; do for t in 0 1; do for m in plain weak; do nice -n 10 node tools/simtest/humanplay.mjs --only MATCH --setup tools/career/human_setup.mjs --n 0.94 --seed 31 --role $r --tier $t --model $m --json $D/hum/$r.$t.$m.json; done; done; done
# 경기 길이를 '길게' 로 둔 사람의 달성률: 위의 세 가지(테이프 · 사람 대신 · 노린 것)를 --set tiers.0.half=90,tiers.1.half=90 으로 한 번 더 뛰어 폴더를 쉼표로 더한다. 반 길이는 기록에 적혀 있다. 문은 '더 어려워지지 않는다' 이다
#   --try thr|slide|barge|curl|far|one 을 더하고 $D/try/<동작>.<포지션>.<단계>.<plain|weak>.json 에 쓴다 (--n 0.94 = 56판). 사람 대신은 --seed 31 32 33 을 모아 168판으로, 노린 것은 31 과 32 의 112판으로 센다
node tools/career/mission_sim.mjs --ai $D --human $D/hum --try $D/try [--all] [--save]      # --save 는 tools/career/mission_rates.json 에 쓴다. 이 값이 real_sim 에도 들어가니 measured.json 을 다시 쓰기 전에 먼저 저장한다
# 떡케이크 · 핫케이크 리그(단계 2 · 3): 위의 세 가지를 --tier 2 와 --tier 3 으로 뛰고(핫케이크는 늘 반 90초) --pro 로 센다. 결과는 같은 파일의 pro 칸에만 들어간다
node tools/career/mission_sim.mjs --pro --ai $D --human $D/hum --try $D/try [--all] [--save]   # 범위를 벗어난 줄은 data/career/missions.js 의 MISSION_SKIP 에 단계와 포지션으로 적어 뺀다. 수준마다 여덟 줄은 남긴다. 표의 hand 는 true 이거나 사람 대신으로 잴 포지션의 목록이다
# 기술을 든 선수: --abil none|gift|light|play|full 로 포지션 넷 × 단계 넷을 뛰고 나란히 놓는다 (docs/SHOP_SPEC.md 10.4 의 문 G9). 큰 기록은 늘 none 으로 저장한다
node tools/career/real_sim.mjs --abil-table $D/none.*.jsonl $D/gift.*.jsonl $D/light.*.jsonl $D/play.*.jsonl $D/full.*.jsonl [--save]
#   사람 대신이 기술을 들고 노린다: humanplay … --try ability --abil ab_phantom:1,ab_cannon:1,ab_cut:2
node tools/career/mission_sim.mjs --gate                                                 # 표의 모든 줄이 재어졌고 범위 안인가 (표를 고치면 다시 재라고 한다). AI 로 잰 줄이 사람 대신과 25%p 넘게 다르면 hand 를 달고 횟수를 다시 맞춘다
node tools/career/real_sim.mjs --gate; node tools/career/econ_sim.mjs; node tools/career/career_bot.mjs
# 사람이 손쓸 수 있는지: 진짜 입력 코드로 뛰는 '사람 대신'. --n 1 = 60판. 포지션마다 한 번, model 은 plain(보통)과 weak(서툼) 둘 다
nice -n 10 node tools/simtest/humanplay.mjs --only MATCH --setup tools/career/human_setup.mjs --n 0.94 --seed 31 --role FW --tier 0 --model weak [--level -1]
```

순서가 중요하다. 먼저 골과 승률(G6 · G7)을 맞추고, 그다음에 `--fit` 으로 포지션 사이(G8)와 미션을 맞춘다. 골이 늘면 기록이 모두 달라지기 때문이다. `measured.json` 에는 잰 sim 과 숫자의 지문이 들어 있고, 하나라도 바뀌면 `--gate` 가 실패한다.

재면서 지킬 것 셋. `measured.json` 에는 동네와 권역만 넣는다(`econ_sim` 의 A 표가 T2 를 영웅 경기의 기록으로 셈한다). 테이프를 이어 재려면 `--from 48` 처럼 번호를 이어 쓰고 함께 `--merge` 한다. 가장자리에 걸린 줄을 초록으로 만들려고 표본을 고르지 않는다.

**떡케이크 · 핫케이크의 `rate.tune`** (2026-12-27 18:00 넣음). 리그 묶음이 나중에 맞춘 값을 넣었다: `tune[2]` = FW [0.39, 1.09], MF [0.36, 1.3], DF [0.58, 1.42], GK [-0.36, 1.04], `tune[3]` = FW [0.3, 1.04], MF [0.4, 1.29], DF [0.54, 1.33], GK [-0.36, 1.02]. 새 미션 표로 잰 인기도의 포지션 차가 19% · 14% 에서 9% · 7% 가 되었다. 동네와 권역의 테이프로 `real_sim --merge … --save` 를 한 번 돌려 지문을 새로 썼고(sim 이 다른 나무에서는 `print.sim` 만 그 나무의 것으로 되돌린다), `real_sim --gate` 254/254, `econ_sim` 435/435, `mission_sim --gate` 1993/1993, `career_proof` 0 실패다.

**지금의 값** (2026-12-28, 시험판 9: 도전 모드에서도 골문 앞과 막판의 규칙이 모두 켜져 있다. 기술 없는 선수. 동네는 커리어 1000–1047 과 2000–2047 번 2,688판, 권역은 3000–3047 번까지 4,032판. '앞' 은 시험판 8 의 값이다)

| 문 | 바라는 값 | 동네: 앞 → 지금 | 권역: 앞 → 지금 | |
|---|---|---|---|---|
| G6 한 판 골(두 팀 합, 60초 반) | 2–5 | 2.55 → **2.60** | 2.54 → **2.60** | 통과 |
| G6 무승부 | 35% 이하 | 18.2% → 18.4% | 23.6% → 22.7% | 통과 |
| G6 유효 슛(슛 가운데) | 70% 이상 | 88.9% → 82.1% | 94.0% → 86.3% | 통과. 급하게 찬 슛이 빗나간다. 슛은 두 팀 합쳐 7.5 → 9.0, 7.4 → 8.6 번으로 늘었다 |
| G7 승률 | 55–75% | 74.5% → **73.7%** | 62.3% → 62.3% (동네만 본다) | 통과(여유 1.3%p) |
| G7 평균 골 차 | 2 이하 | 1.46 → 1.52 | 1.27 → 1.28 | 통과 |
| G8 시즌 평판의 포지션 차 | 15% 이하 | 12% → 9% | 10% → 10% | 통과(동네는 공격수, 권역은 골키퍼가 가장 낮다) |
| G8 인기도의 포지션 차 | 15% 이하 | 10% → 7% | 1% → 7% | 통과(여유 8%p). `rate.tune` 은 그대로다 |
| G8 경험치의 포지션 차 | 15% 이하 | 4% → 4% | 4% → 3% | 통과 |
| 미션 달성률(AI 가 모는 것) | 쉬움 55–85 · 보통 35–60 · 도전 20–40%, 흔들림 3 | 미션마다. 가장 낮은 것 21.4% | 가장 낮은 것 22.2% | 통과. 스페셜과 사람 대신으로 잰 것까지는 `mission_sim --gate`(네 리그, 2,017가지) |
| M3 포인트를 쓴 선수와 안 쓴 선수의 승률 차(사람 대신 '보통', 권역) | 15%p 이상 | | 16.0%p | **이번에는 다시 재지 않았다**(능력치와 포인트의 규칙이 그대로다) |
| 첫 시즌 뒤 위에서 온 제안 | | 384명에 362 → 384명에 361 | 576명에 504 → 576명에 506 | |

시험판 9 에서 도전 모드에 새 규칙을 켜며 바꾼 경기 숫자는 없다: 상대의 세기(`opp`)도 `rate.tune` 도 그대로다. 미션의 표만 고쳤다. 흘린 공을 다시 차는 슛이 생겨 상대의 슛이 늘었으므로 '상대 슛 {n}번까지' 를 묻는 줄은 한 번 더 봐주고(N45 · N56 은 긴 경기에서만, S13 은 늘), N48 은 긴 경기에서 한 번까지로 바꿨다. 너무 쉽거나 어려워진 줄은 `MISSION_SKIP` 과 새 표 `SPECIAL_SKIP`(`specials.js`)에 적어 그 리그에서 새로 내지 않는다. 저장에 이미 걸린 미션이 어려워지는 일은 없다. 새 줄은 둘이다: N70(튀어나온 공으로 우리 팀이 골 넣기), N71(골키퍼의 선방 {n}번).

시험판 8 에서 바꾼 경기 숫자는 없다. 고른 미션이 AI 가 누르지 않는 단추의 것이면(`hand`) 되고 안 되고를 `mission_rates.json` 의 달성률로 정하게 했다(`real_sim.mjs` `play`). 필살기가 생긴 뒤 미드필더의 쉬운 줄에 그런 것이 셋 늘어, AI 의 손으로만 세면 동네 인기도의 차가 16% 로 나왔다.

시험판 7 에서 바뀐 숫자: `tiers[0].opp.speed` −1 → −0.7, `rate.tune` 두 단계 모두, `pay.mission` [0.25, 0.4, 0.7]. 까닭: 앞에서 잰 뒤로 sim 이 바뀌어(타격감과 속도 손질) 미션을 고치기 **전의** 나무도 오늘의 sim 에서 문 둘을 넘었다(동네 승률 75.3%, 동네 인기도의 포지션 차 18%. 포지션마다 336판). 그래서 여기서 정한 차례대로 승률을 먼저, 포지션을 다음에 맞췄다. 검토 뒤에 미션을 고치고 새 규칙으로 다시 뛰니 동네 인기도의 차가 15%를 살짝 넘어서, 동네의 `rate.tune` 가운데 미드필더 [0.18, 1.3] → [0.29, 1.4], 골키퍼 [−0.5, 1.02] → [−0.55, 1] 만 옮겼다(다른 표본에서도 9%).

- **권역의 기록은 같은 시드로도 똑같이 나오지 않는다.** 권역까지 올려 주는 결과 모델 봇이 `measured.json` 의 동네 값을 읽기 때문에, 그 파일을 새로 쓰면 출발하는 선수의 능력치가 조금 달라진다. 같은 sim 인지는 동네의 기록으로 견준다. 재는 동안에는 `--save` 를 하지 않는다.
- **M3 은 표본에 민감하다.** 시드 하나(168판씩)의 차는 4–25%p 로 흩어지고, 앞에서 쓴 시드 271 · 371 만 보면 이번에는 13.1%p 였다. 여덟 시드(271 · 371 · … · 971)를 모아서 본다. `--spend yes` 와 `--spend no` 를 FW · MF · DF 로 `--tier 1 --n 0.94` 씩 돌린다. 한 번에 15초쯤, 모두 48번이다.

PLAY3 앞의 sim 에서는 골 0.91, 승률 44.5% 였고, PLAY3 뒤에 12월 22일의 숫자를 그대로 쓰면 1.86골, 54.9% 였다.

G8 은 표본에 민감하다. 포지션마다 168판이면 같은 숫자로도 권역의 평판 차가 8%와 22%로 갈렸고, 336판이면 13%와 4%로 갈렸다. 48명보다 적게 쓰지 않고, 되도록 96명을 쓴다.

**사람 대신** (진짜 입력 코드. 12–18틱 늦게 보고 8방향으로만 민다. '서툼' 은 20–32틱 늦고 게이지를 크게 틀린다. 둘 다 가정이고 사람을 재지는 않았다. FW · MF · DF, 시드 271 과 371, 336판씩. 골키퍼는 잠겨 있어 뺐다. '조언' 은 시즌 48번 가운데 난이도를 바꾸라는 말이 나온 시즌이다)

| | 승 · 무 · 패 | 골 | 조언 (2026-12-23 밤) | 골 장면을 합치기 전의 승 · 무 · 패 |
|---|---|---|---|---|
| 동네, 보통 | 96 · 4 · 0 | 3.03 대 0.13 | '올려 보자' 44 | 96 · 4 · 0 |
| 동네, 보통, 난이도 어려움 | 72 · 17 · 11 | 2.02 대 0.77 | 0 | 72 · 17 · 11 |
| 동네, 서툼 | 다시 재지 않았다 | | | 38 · 29 · 33 |
| 동네, 서툼, 난이도 쉬움 | 다시 재지 않았다 | | | 61 · 25 · 14 |
| 권역, 보통 (포인트를 씀. 1,344판) | 77 · 16 · 7 | 2.26 대 0.65 | '올려 보자' 192번에 70 | 79 · 15 · 6 |
| 권역, 보통, 난이도 어려움 | 다시 재지 않았다 | | | 39 · 27 · 34 |
| 권역, 서툼 | 11 · 14 · 74 | 1.06 대 2.60 | '낮춰도 괜찮아' 40 | 12 · 14 · 74 |
| 권역, 서툼, 난이도 쉬움 | 64 · 22 · 14 | 1.74 대 0.72 | '올려 보자' 13 | 63 · 24 · 13 |

서툰 사람은 권역에서 거의 진다. 세 판 내리 지면 게임이 '쉬움' 을 권하고, 그때는 64% 를 이긴다. 반대로 두 골 넘는 차로 세 판 내리 이기면 '어려움' 을 권한다. 두 조언이 진짜 게임에서 뜨고 따르면 다음 경기가 바뀌는 것은 `hooked_proof easier harder` 가 본다.

**골키퍼로 만든 옛 저장**은 이어 할 수 있지만 재미는 그대로 얇다: 공을 한 번도 못 만지는 판이 보통 82% · 서툼 52% 였다(F 절 앞, 동네 56판씩). 골키퍼는 AI 가 움직이고 사람은 앞의 넷을 조종하기 때문이다. S-11(내 선수 고정, CA2) 뒤에 연다.

**무엇을 돌리면 얼마나 움직이는가** (PLAY3 뒤의 sim, 12월 22일의 숫자에서 하나씩. AI 는 168–672판, 사람 대신은 56–112판. 작은 차이는 읽지 않는다)

| 돌린 것 | AI 가 몰 때 승 · 무 · 패 | 골 | 서툰 사람의 승 · 패 |
|---|---|---|---|
| 그대로 (새 시드) | 47 · 35 · 18 | 1.94 | 14 · 50 |
| 동네의 OVR 을 4 / 8 낮춤 | 47 · 34 · 19 / 53 · 31 · 16 | 1.73 / 1.88 | 21 · 45 / 20 · 61 |
| 골키퍼의 눈금만 바탕 2 → 0 | 55 · 27 · 19 | 2.06 | 25 · 46 |
| 눈금의 바탕 2 → 3 (모든 능력치) | 50 · 30 · 21 | 2.14 | 16 · 66 |
| 상대 `speed` −3 | 71 · 21 · 8 | 2.17 | 32 · 34 |
| 상대 `shot` −3 | 51 · 33 · 17 | 1.57 | 23 · 38 |
| 상대 `pass` −3 | 51 · 32 · 17 | 1.64 | 20 · 57 |
| 상대 `defense` −3 (필드 / 골키퍼) | 48 · 35 · 17 / 55 · 29 · 16 | 1.80 / 2.00 | 11 · 46 / 21 · 45 |
| 상대의 모든 능력치 −1 / −2 | 61 · 28 · 11 / 73 · 21 · 6 | 2.02 / 2.00 | 32 · 41 / 36 · 26 |
| 상대 AI `normal` | 38 · 31 · 31 | 2.06 | 4 · 88 |
| 반 길이 90초 | 59 · 25 · 16 | 60초로 고쳐 1.96 | 18 · 66 |

읽는 법: OVR 을 몇 점 옮기는 것은 거의 듣지 않는다(능력치 1점이 sim 의 0.08 이다). 듣는 것은 **상대의 달리는 빠르기**와 **슛 · 패스의 눈금**이다. 그래서 `scale.by`(슛과 패스를 낮은 능력치에서 끌어올린다. 두 팀과 내 선수 모두)로 골을, `tiers[].opp`(상대만 받는 값)로 승률을 맞췄다. 그다음에 포인트를 쓴 보람(M3)은 `meScale`(내 능력치 한 점의 값)과 `ace`(내 종합 능력이 리그의 가운데보다 높은 만큼 동료도 잘 뛴다), 권역의 상대 AI `normal` 로 맞췄다. 그 전에는 포인트를 모두 쓴 선수와 하나도 안 쓴 선수의 승률이 1.2%p 밖에 다르지 않았다. 반 길이 90초는 골을 늘리지 못하고 서툰 사람에게는 더 불리해서 쓰지 않았다. 60초 그대로다.

## S-0. 저장소를 게임에 잇기

담당: core · ui. `src/core/store.js`(저장소)와 `src/core/store_wire.js`(게임에 잇는 줄)는 이미 있다. 지금 있는 파일에 넣을 것은 S0-01 하나다. S-1 · S-14 · M 과 상관없이 아무 때나 넣을 수 있다.

`gameStore(ctx)` 가 하는 일은 다음과 같다.

- 뒷단을 고른다. 호스트의 개인 저장(`db`), 이 기기의 localStorage, 메모리의 차례다.
- `save.js` 의 설정 · 기록 · 드림팀 · 수련 · 컵을 문서로 한 번만 옮긴다(13.7 절). `save.js` 의 열쇠는 지우지 않는다. 타이틀은 앞으로도 `save.js` 를 동기로 읽는다.
- 다른 기기에서 쓴 `profile` 이 더 새것이면 설정과 기록을 `save.js` 에 되돌린다. localStorage 가 막힌 호스트에서도 기록이 남는 것은 이 일 덕분이다. 여는 동안 사람이 바꾼 설정은 덮지 않는다.
- 그 뒤로는 `save.js` 에서 바뀐 열쇠만 `profile` 로 보낸다. 설정을 바꾼 때는 0.4초 모아서 쓰고, 기록은 장면이 바뀔 때와 창이 가려질 때 쓴다.
- 경기가 시작되면 쓰기를 멈추고, 경기가 끝나거나 경기 장면을 떠나면 다시 쓴다(13.4 의 8).

증명: `node tools/career/store_proof.mjs`(묶음 아홉, FAIL 0). 호스트의 `db` 는 가짜로 시험했다.

### S0-01 `src/ui/flow.js` `runFlow` 의 타이틀

왜: 저장소는 타이틀이 뜬 뒤에 연다. 늦게 받는 `import()` 라 타이틀까지 받는 양에는 이 두 줄만 더해진다. 도전 모드의 화면도 `gameStore(ui.ctx)` 를 부르면 같은 저장소를 받는다.
시험: `store_proof.mjs wire`, `check.mjs`.

```js 지금
      if ((await ui.show('title', { onReady: warmScreens })) === 'attract') return { type: 'attract' };
```

```js 바꿈
      const picked = await ui.show('title', { onReady: warmScreens });
      import('../core/store_wire.js').then((m) => m.gameStore(ui.ctx)).catch(() => {});   // 설정과 기록을 저장소에 잇는다
      if (picked === 'attract') return { type: 'attract' };
```

### 도전 모드의 화면이 저장소를 쓰는 법

화면(`src/ui/career.js`)과 설정의 '저장' 탭(`src/ui/screens/career_save.js`)은 이미 이렇게 쓴다. 뒤에 화면을 더할 때도 아래를 따른다.

```js 예
const { store } = await gameStore(ui.ctx);
const seen = await store.survey({ quick: true });      // 저장 칸 셋 { 1: { sum, doc, err }, … }. 요약이 온전하면 요약만, 없거나 모자라면 문서를 읽는다. 칸 화면은 이것으로 그린다
const all = await store.survey();                      // 세 문서를 모두 읽어 확인한다. 저장 관리와 저장하기 · 불러오기, 설정의 '저장' 탭이 쓴다
store.slots();                                         // profile 에 적힌 요약만 { 1: {…}|null, … }. 빠르지만 profile 이 깨지면 비어 보인다
const got = await store.read('career.1');              // 읽은 뒤에만 쓸 수 있다
const w = await store.write('career.1', state);        // 결과 계산 → 쓰기 → 화면. w.ok 가 거짓이면 아래 표의 대화 상자
await store.write('career.1', state, { kickoff: true });   // 경기 의도를 돌려주기 바로 전
await store.writeSeason('career.1', state);            // 첫 서명 · 세 경기마다 · 시즌을 넘길 때: '.bak' 을 먼저 쓴다
```

- `rev` · `updatedAt` · `sum` 은 저장소가 넣는다. `state` 를 고치지 않는다.
- **칸이 비었는지는 `survey()` 로만 정한다.** 문서가 있는데 `profile` 이 없거나 깨진 때 빈 칸으로 보이면 새 선수가 옛 선수를 덮는다. `gameStore` 는 깨진 `profile` 을 만나면 남은 문서로 다시 짓는다(`gameStore(ctx).linked.repaired`). 새로 만들기 앞에서도 `read(id)` 의 `doc` 이 있으면 덮지 않고 묻는다.
- 칸 요약(`profile.slots`)은 `career.N` 을 쓰거나 읽을 때 저장소가 맞춘다. 칸 화면이 얼굴까지 그릴 수 있게 `look` · `h` · `w` 도 들어 있다. 화면은 `profile` 의 `slots` 를 고치지 않는다. 요약이 문서보다 뒤처졌으면 칸을 여는 때 문서가 이긴다.
- 진행 문서를 경기 도중에 다시 읽지 않는다. 다른 탭이 쓴 것은 다음 `write` 가 알아낸다.
- 오른쪽 위의 저장 표시는 `store.on('status', fn)` 이다. `saving` 은 디스크, `saved` 는 체크, `blocked` 와 `conflict` 는 남는 빨간 표시다. 두 번째 인자에 `docId` 와 `err` 가 온다.

| `err` | 언제 | 대화 상자의 글 | 단추 → 부르는 것 |
|---|---|---|---|
| `timeout` `read` | 읽지 못함 | 저장을 불러오지 못했습니다. 저장한 것은 그대로 있습니다. | 다시 시도 → `read(id)` / 저장 파일 받기 → `keepFile`(`career_file.js`) / 이 기기에만 저장 → `keepLocal(id)` |
| `write` `timeout` | 쓰지 못함 | 저장하지 못했습니다. 인터넷 연결을 확인해 주세요. | 다시 시도 → `write(id, state)` / 저장 파일 받기 → `keepFile(ui, box, { slot, doc: state, err })`(쓰지 못한 진행이 담긴다) |
| `space` | 저장 공간 부족 | 이 기기에 저장할 자리가 없습니다. 저장 파일을 받아 두면 이어서 할 수 있습니다. | 저장 파일 받기 / 다시 시도 |
| `choose` | 이 기기의 저장이 더 앞섬 | 이 기기에 더 최근 기록이 있습니다. 어느 쪽으로 이어 할까요? | 이 기기 → `resolve(id, 'mine')` / 서버 → `resolve(id, 'theirs')` |
| `conflict` | 그 사이 다른 곳에서 씀 | 다른 기기에서도 이 선수를 키웠습니다. 어느 쪽으로 이어 할까요? | 같음. 두 요약은 답의 `mine` · `theirs` 다 |
| `broken` `migrate` | 살릴 수 없음 | 이 칸의 저장이 깨져 열 수 없습니다. | 불러오기 → `loadFile(ui, box, { slot })`(`career_file.js`) / 칸 비우기 → `remove(id)`(한 번 더 묻는다) / 나중에 |
| `newer` | 게임보다 새 문서 | 더 새로운 게임에서 저장한 기록입니다. 게임을 새로 고치면 열 수 있습니다. | 확인. 이때 `ok` 는 참이고 문서도 오지만 쓰기는 거절된다 |
| `nolocal` | 이 기기의 저장소가 없음 | 이 기기에는 저장할 수 없습니다. | 저장 파일 받기 |

`read` 의 답에 `recovered` 가 있으면 한 번 알린다. `'mirror'` 는 "저장이 깨져 있어 이 기기에 있던 사본으로 되살렸습니다.", `'bak'` 은 "저장이 깨져 있어 남겨 둔 사본으로 되돌렸습니다. 최근 몇 경기는 다시 뛰어야 합니다." 이다. `unread` · `match` · `id` · `json` 은 화면의 잘못이니 사람에게 보이지 않고 콘솔에 남긴다.

설정의 '저장' 탭에는 네 가지를 둔다.

| 줄 | 내용 |
|---|---|
| 저장하는 곳 | `store.backend`: `db` 는 "내 계정", `local` 은 "이 기기", `memory` 는 "저장되지 않음(창을 닫으면 사라집니다)" |
| 칸 셋 | `store.survey()` 의 요약. 확인을 누르면 그 칸의 저장 관리(저장하기 · 불러오기 · 되돌리기 · 칸 비우기) |
| 저장하기 | `box.saveNow(id, doc)` 다음에 `box.pack()` 의 코드들을 파일로 내준다. 두 번째 길은 같은 글을 글 상자에 보이고 복사하는 것이다. 클립보드가 막혀 있을 수 있으니 글을 고를 수 있게 둔다 (CAREER_SPEC 13.8) |
| 불러오기 | `readSave(글)` 은 풀기만 하고 쓰지 않는다. `planLoad` 로 놓을 자리를 정해 보여 주고, 누르면 `box.bring(rows, file, plan)` 이 쓴다. 파일과 코드의 틀린 말은 `career.load.err.*` · `career.paste.err.*` 에 있다 |

**배포 담당이 확인할 것**: 진짜 호스트에서 `claude.use('db')` 의 `get` 이 없는 문서에 무엇을 돌려주는지, `set` 한 번의 크기 상한이 얼마인지는 여기서 알 수 없었다. 저장소는 여러 모양(값 그대로, `{ exists, data }`, `{ value }`, 없음 오류)을 받지만 진짜 호스트에서 `store_proof` 의 `backends` 와 같은 일을 한 번 해 봐야 한다.

## S-1. 선수 정의를 경기에 싣기

담당: data · sim · gfx-chars · gfx-stage · ui · audio · scenes · tools. 토막마다 파일 하나, 고치는 자리 하나다. 자리는 함수 이름과 코드 글로 찾는다. 줄 번호는 적지 않는다.

`src/data/playerdef.js` 는 이미 있다. 여기 적은 것은 지금 있는 파일에 넣을 줄이다. 모두 한 번에 넣는다. 반만 넣으면 영웅 경기는 그대로 돌지만 일반 선수 경기가 열리지 않는다.

**바탕 규칙 세 가지**

1. 영웅의 길은 한 글자도 다르게 돌지 않는다. 영웅은 `p.heroId` 가 있고, 화면과 소리는 지금처럼 그 id 로 찾는다.
2. 영웅이 아닌 선수는 `p.heroId === null` 이다. 화면과 소리는 `whoOf(match, p)` 로 그 선수의 정의 객체를 얻는다. `getHero(정의)` 는 그 정의를 그대로 돌려주고 `heroSpecials(정의)` 는 필살기 다섯 칸을 푼다. 그래서 `getHero(...).name` 같은 식은 인자만 바꾸면 된다.
3. `playerdef.js` 는 경기 길(`sim/players.js` · `sim/match.js`)에서만 정적으로 들인다. 타이틀 길의 파일(`data/index.js` · `gfx` · `ui` · `audio`)은 `data/index.js` 의 작은 이음매만 쓴다. 타이틀까지 받는 양이 22 KB 늘지 않게 하려는 것이다.

**넣는 차례**: `node tools/career/hookup_check.mjs --only S1` 로 토막이 지금 소스에 맞는지 먼저 본다. '어긋남' 이 나온 토막은 경기 작업이 그 줄을 고친 것이니, 함수 안에서 같은 뜻의 줄을 찾아 손으로 넣는다. 다 맞으면 `node tools/career/hookup_check.mjs --root . --only S1 --apply` 로 한 번에 넣을 수 있다.

**증명**

| 무엇 | 명령 | 통과 |
|---|---|---|
| 영웅 경기의 세계 해시가 그대로다 (G1) | 넣기 전과 뒤에 `node tools/career/playerdef_proof.mjs hash` | 두 번 찍힌 `영웅 경기 묶음 해시` 가 같다 |
| 지금의 시험이 그대로 통과한다 (G1) | `node tools/simtest.mjs` · `tools/simtest/modes_proof.mjs` · `specials_proof.mjs` · `controls_proof.mjs` | FAIL 수가 넣기 전과 같다 |
| 정의의 값 = `getHero` 의 값 (영웅 40명) | `node tools/career/playerdef_proof.mjs fields sim` | FAIL 0 |
| 정의가 든 설정의 결정론과 직렬화 (G2 · G3) | `node tools/career/playerdef_proof.mjs generic` | FAIL 0 (넣기 전에는 SKIP) |
| 타이틀 길 증가 2 KB 이하 | `node tools/check.mjs` | FAIL 0, `타이틀까지` 바이트의 차이 |
| 빈 이름 · 빈 그림 0 | `node tools/career/generic_shots.mjs` | FAIL 0, 그리고 `.work/generic/` 의 그림 일곱 장을 눈으로 확인 (넣기 전에는 SKIP) |

아래에서 '일반 선수 화면 묶음' 은 마지막 줄의 `generic_shots.mjs` 다.

2026-12-22 에 PLAY3 앞의 소스를 사본에 옮겨 토막 97개를 모두 넣고 잰 값은 다음과 같다. 진짜 소스에는 아직 넣지 않았다.

- `playerdef_proof hash --n 24`(영웅 경기 24판, 218,956틱, 견준 자리 376곳): 넣기 전과 뒤가 모두 `7fb3462f` 다.
- `playerdef_proof` 전체: PASS 4617 FAIL 0. 넣기 전에도 도는 묶음은 PASS 4525 FAIL 0 이다.
- `simtest determinism equiv` 의 세계 해시 넷이 넣기 전과 같고 통과한다. `modes_proof` 79 · 0, `specials_proof` 63 · 0, `controls_proof` 81 · 0 도 넣기 전과 뒤가 같다(통과 · 실패).
- `simtest determinism` 이 찍는 `summaryHash` 는 S-14 가 요약에 칸을 더하므로 바뀐다. 세계 해시는 바뀌지 않는다.
- 타이틀까지 받는 양은 이 절(S-1)만 넣으면 2,030바이트, 토막 97개를 모두 넣으면 4,327바이트(1,167,878 → 1,172,205) 늘었다. **설계서 18장 CA0 의 상한 2 KB(2,048)를 모두 넣은 값은 넘는다.** 전체 예산 1.2 MB 까지는 84.1 KB 남아 `check.mjs` 는 FAIL 0 이다. 상한을 4.5 KB 로 고칠지, 타이틀 길의 몫을 더 늦게 받을지는 넣는 사람이 소유자와 정한다. 경기를 고른 뒤 받는 양은 약 23 KB 늘었다(`playerdef.js`).
- 네 대진(40명)에서 영웅의 몸 삼각형 수가 넣기 전과 같다. 영웅의 3D 가 그대로 나온다는 뜻이다.

### S1-01 `src/data/index.js` `getHero` · `getSpecial` · `heroSpecials`

왜: 화면과 소리가 영웅 id 와 정의 객체를 같은 함수로 읽게 한다. 공용 필살기 id 는 `playerdef.js` 가 불려 있을 때만 풀린다(경기 길). 영웅 id 와 로스터 필살기 id 의 결과는 지금과 같은 객체다.
시험: `playerdef_proof fields`, `simtest data`.

```js 지금
export function getHero(id) { return lookup(need().heroes, 'hero', id); }

export function getSpecial(id) { return lookup(need().specials, 'special', id); }

/** → { shot, dribble, defense, save, ultimate } 각각 Special | null */
export function heroSpecials(heroId) { return lookup(need().heroSp, 'hero', heroId); }
```

```js 바꿈
// 영웅 id 자리에 선수 정의도 온다 (playerdef.js. 공용 필살기 표와 골키퍼의 색도 거기서 건다)
const isDef = (v) => v !== null && typeof v === 'object';
let common = null, keeper = null;
export function linkSpecials(fn, keeperFn) { common = fn; keeper = keeperFn; }

export function getHero(id) { return isDef(id) ? id : lookup(need().heroes, 'hero', id); }

export function getSpecial(id) { return need().specials.get(id) || (common && common(id)) || lookup(need().specials, 'special', id); }

/** → { shot, dribble, defense, save, ultimate } 각각 Special | null */
export function heroSpecials(id) {
  if (!isDef(id)) return lookup(need().heroSp, 'hero', id);
  return Object.fromEntries(Object.entries(id.specials).map(([k, sp]) => [k, sp && getSpecial(sp)]));
}

/** 경기의 그 선수: 영웅은 id, 아니면 정의 */
export function whoOf(match, p) { return p.heroId || match.cfg[p.id < 5 ? 'home' : 'away'].slots[p.id % 5].def; }
```

### S1-02 `src/data/index.js` `slotsOf` · `ultimateOf`

왜: 팀 칸에 정의를 싣는다. 정의는 사본을 담는다. 풀린 팀은 깊게 얼리는데, 부른 쪽(커리어 문서)의 객체까지 얼면 안 된다. 영웅 칸의 모양 `{ slot, role, heroId }` 는 그대로다.
시험: `playerdef_proof hash generic`.

```js 지금
function slotsOf(lineup) {
  return SLOTS.map((slot, i) => ({ slot, role: SLOT_ROLE[slot], heroId: lineup[i] }));
}

function ultimateOf(captainId) {
  if (captainId === null) return null;
```

```js 바꿈
function slotsOf(lineup) {
  return SLOTS.map((slot, i) => {
    const m = lineup[i];
    const at = { slot, role: SLOT_ROLE[slot] };
    return isDef(m) ? { ...at, heroId: m.heroId, def: JSON.parse(JSON.stringify(m)) } : { ...at, heroId: m };
  });
}

function ultimateOf(captainId, lineup = []) {
  if (captainId === null) return null;
  const def = lineup.find((m) => m.id === captainId);
  if (def) return (def.ult && def.specials.ultimate) || null;
```

### S1-03 `src/data/index.js` `checkCustomLineup`

왜: `CustomLineup.lineup[i]` 가 정의 객체여도 받는다. 여기서는 이 파일이 아는 것(같은 선수 둘, 골키퍼 칸)만 본다. 정의의 속은 경기 길의 `normalizeConfig` 가 `validateLineup` 으로 다 본다(S1-07). 영웅 id 의 오류 글은 지금 그대로다.
시험: `playerdef_proof generic`, `modes_proof` 의 드림팀 거절 시험.

```js 지금
  c.lineup.forEach((heroId, i) => {
    if (!need().heroes.has(heroId)) throw new Error(`data: unknown hero ${heroId}`);
```

```js 바꿈
  c.lineup.forEach((m, i) => {
    const heroId = isDef(m) ? m.id : m;
    if (isDef(m) ? !m.stats || !m.specials : !need().heroes.has(heroId)) throw new Error(`data: unknown hero ${heroId}`);
```

### S1-04 `src/data/index.js` `checkCustomLineup` 의 역할

왜: 위와 같다. 정의의 역할은 정의에서 읽는다.
시험: 위와 같다.

```js 지금
    const role = getHero(heroId).role;
```

```js 바꿈
    const role = getHero(m).role;
```

### S1-05 `src/data/index.js` `resolveCustom`

왜: 구단은 짧은 이름(`short`)을 스스로 준다. 없으면 지금처럼 이름의 앞 세 글자다(드림팀은 바뀌지 않는다). 완장은 정의에서 읽는다.
시험: `playerdef_proof hash generic`.

```js 지금
    short: Array.from(c.name.replace(/\s+/g, '')).slice(0, 3).join(''),   // 이름의 앞 세 글자 (띄어쓰기는 세지 않는다)
```

```js 바꿈
    short: c.short || Array.from(c.name.replace(/\s+/g, '')).slice(0, 3).join(''),   // 이름의 앞 세 글자 (띄어쓰기는 세지 않는다)
```

### S1-06 `src/data/index.js` `resolveCustom` 의 궁극기

왜: 완장 찬 선수가 정의일 때 그 정의의 궁극기를 쓴다. 영웅 주장은 지금 규칙 그대로다.
시험: 위와 같다.

```js 지금
    ultimate: ultimateOf(captain),
```

```js 바꿈
    ultimate: ultimateOf(captain, c.lineup),
```

### S1-07 `src/sim/match.js` `import` 와 `normalizeConfig`

왜: 정의가 든 설정은 경기를 만들기 전에 속까지 검사한다. 깨진 저장에서 온 값으로 경기를 열지 않는다. 영웅 id 만 든 설정은 이 검사를 지나지 않는다.
시험: `playerdef_proof generic` 의 거절 시험.

```js 지금
  const home = resolveTeam(config.home);
  const away = resolveTeam(config.away);
```

```js 바꿈
  for (const side of ['home', 'away']) {
    const list = isPlain(config[side]) ? config[side].lineup : null;
    if (!Array.isArray(list) || list.every((m) => typeof m === 'string')) continue;
    const v = validateLineup(list);
    if (!v.ok) fail(`config.${side} ${v.errors.slice(0, 3).join(' / ')}`);
  }
  const home = resolveTeam(config.home);
  const away = resolveTeam(config.away);
```

### S1-08 `src/sim/match.js` `import`

왜: S1-07 이 쓰는 검사와 S1-11 이 쓰는 찾기. 경기 길이라 `playerdef.js` 를 정적으로 들여도 된다.
시험: `check.mjs layer`(sim → data).

```js 지금
import { getBall, hasBall, BALL_DEFAULT } from '../data/balls.js';
```

```js 바꿈
import { getBall, hasBall, BALL_DEFAULT } from '../data/balls.js';
import { playerDefOf, validateLineup } from '../data/playerdef.js';
```

### S1-09 `src/sim/match.js` `MODES`

왜: 커리어의 경기 의도는 `mode: 'career'` 로 온다. 뒤의 둘은 CA4 · CA6 이 쓴다. sim 은 이 값으로 갈라지지 않는다.
시험: `playerdef_proof generic`.

```js 지금
const MODES = ['quick', 'cup', 'practice', 'demo'];
```

```js 바꿈
const MODES = ['quick', 'cup', 'practice', 'demo', 'career', 'league', 'worldcup'];
```

### S1-10 `src/sim/match.js` `captainIndex`

왜: **그대로 두면 틀린다.** 영웅이 아닌 선수는 `heroId` 가 null 이고 주장 없는 팀은 `captain` 이 null 이라, 지금 식은 `null === null` 로 골키퍼를 주장으로 만든다.
시험: `playerdef_proof generic`(주장 없는 구단의 `teams[t].captain === -1`), `playerdef_proof hash`.

```js 지금
  for (let i = 0; i < 5; i++) if (resolved.slots[i].heroId === resolved.captain) return i;
```

```js 바꿈
  if (resolved.captain === null) return -1;
  for (let i = 0; i < 5; i++) { const s = resolved.slots[i]; if ((s.def ? s.def.id : s.heroId) === resolved.captain) return i; }
```

### S1-11 `src/sim/match.js` `summarize`

왜: 결과 화면이 이름 · 등 번호 · 초상을 그릴 수 있게 영웅이 아닌 선수의 줄에 정의를 단다. 영웅의 줄은 모양이 그대로다.
시험: `playerdef_proof generic hash`(요약의 해시도 견준다).

```js 지금
      id: p.id, heroId: p.heroId, team: p.team,
```

```js 바꿈
      id: p.id, heroId: p.heroId, ...(p.heroId === null ? { def: playerDefOf(match, p) } : null), team: p.team,
```

### S1-12 `src/sim/players.js` `import`

왜: 이 파일은 이제 `getHero` 를 쓰지 않는다. 남겨 두면 `check.mjs` 는 통과하지만 다음 사람이 다시 쓰게 된다.
시험: `playerdef_proof sim`.

```js 지금
import { BALANCE, getHero, statLerp } from '../data/index.js';
```

```js 바꿈
import { BALANCE, statLerp } from '../data/index.js';
import { defOfSlot } from '../data/playerdef.js';
```

### S1-13 `src/sim/players.js` `makePlayer`

왜: 능력치 · 키 · 몸집 · 싸움새 · 필살기를 정의에서 읽는다. 영웅의 정의는 로스터의 `stats` · `specials` 객체를 그대로 가리키므로 `derived(hero, …)` 가 읽는 값이 모두 같다. `derived` 는 고치지 않는다(S-2 – S-9 는 CA2).
시험: `playerdef_proof fields sim hash`.

```js 지금
  const hero = getHero(heroId);
```

```js 바꿈
  const hero = defOfSlot(slot);
```

### S1-14 `src/scenes/match.js` `infoOf`

왜: 몸을 만드는 쪽(`chars.load`)은 자리마다 누구인지 알아야 한다. `heroIds` 는 그림과 목소리 파일을 미리 받는 목록이라 영웅만 담는다(영웅 경기에서는 지금과 같은 열 개다).
시험: `shot.mjs` 의 지금 프리셋, 일반 선수 화면 묶음.

```js 지금
    heroIds: match.players.map((p) => p.heroId), specials: unique,
```

```js 바꿈
    who: match.players.map((p) => data.whoOf(match, p)), heroIds: match.players.map((p) => p.heroId).filter(Boolean), specials: unique,
```

### S1-15 `src/gfx/chars.js` `load`

왜: 열 자리의 몸을 만들 때 영웅 id 대신 `who`(id 또는 정의)를 쓴다. 바로 아래의 `this.hero(id)` 는 정의를 그대로 돌려받는다. `heroIds` 는 `who` 가 없는 실험실 장면을 위해 남긴다.
보이는 것: 일반 선수의 몸. 생김새를 그리는 `buildGeneric(def.look, kit, role)` 이 들어오기 전에는 지금의 인형(`buildPlaceholder`)이 선다. 빈 자리는 없다.
시험: 일반 선수 화면 묶음.

```js 지금
      const ids = (info && info.heroIds) || [];
```

```js 바꿈
      const ids = (info && (info.who || info.heroIds)) || [];
```

### S1-16 `src/gfx/chars.js` `_poolKey`

왜: 몸은 다음 경기에도 다시 쓴다. 내 선수의 id 는 늘 `me` 라, 머리를 바꾸고 다시 들어오면 옛 몸이 나온다. 생김새와 몸 너비를 열쇠에 넣는다. 영웅의 열쇠는 그대로다.
시험: 일반 선수 화면 묶음에서 외형을 바꾼 두 번째 경기.

```js 지금
  _poolKey(hero, colors, role, ph) { return (hero && hero.id) + '|' +
```

```js 바꿈
  _poolKey(hero, colors, role, ph) { return (hero && hero.id) + (hero && hero.ext ? JSON.stringify([hero.look, hero.build]) : '') + '|' +
```

### S1-17 `src/gfx/chars.js` `begin`

왜: 미리 만든 몸이 그 자리의 선수 것인지 id 로 견준다. `heroId` 가 null 이면 지금 식은 늘 다르다고 여겨 경기마다 몸을 다시 만든다.
시험: 일반 선수 화면 묶음(콘솔에 `late` 인형이 없음).

```js 지금
      const hero = this.hero(p.heroId) || { id: p.heroId };
      if (!a || a.heroId !== p.heroId) {
```

```js 바꿈
      const hero = this.hero(this.ctx.data.whoOf(match, p)) || { id: p.heroId };
      if (!a || a.heroId !== hero.id) {
```

### S1-18 `src/gfx/chars/actor.js` `buildModel`

왜: 일반 선수는 `heroes/<id>.glb` 가 없다. 로스터의 영웅에게도 `look` 칸(생김새를 적은 글)이 있으므로 `hero.look` 으로 가르면 영웅의 3D 가 모두 사라진다. 영웅에게는 없는 `ext` 로 가른다. 없는 파일을 달라고 하지 않는다. `buildGeneric` 이 들어오면 그 함수를 부르는 자리도 여기다(8.4 절, gfx-chars 담당).
시험: 일반 선수 화면 묶음에서 `heroes/` 404 가 0.

```js 지금
  if (!opts.placeholder && hero) {
```

```js 바꿈
  if (!opts.placeholder && hero && !hero.ext) {
```

### S1-19 `src/gfx/replay.js` `_labels`

왜: 다시보기의 넣은 선수 이름. 영웅이 아니면 `def.name` 이다.
시험: 일반 선수 화면 묶음의 골 장면.

```js 지금
    if (sc) { try { who = this.ctx.data.getHero(sc.heroId).name; } catch { who = ''; } }
```

```js 바꿈
    if (sc) { try { who = this.ctx.data.getHero(this.ctx.data.whoOf(match, sc)).name; } catch { who = ''; } }
```

### S1-20 `src/gfx/stage/director.js` `nameOf`

왜: 전광판과 띠 전광판의 이름. 영웅이 아니면 이름 뒤에 등 번호를 붙인다. `jumbo.js` 는 고치지 않는다: `heroId` 가 null 이면 초상 파일을 찾지 않고 이름의 첫 글자를 둥근 판에 그린다.
시험: 일반 선수 화면 묶음의 전광판, `stadium_check.mjs`.

```js 지금
    try { const h = getHero(p.heroId); n = (h && h.name) || ''; } catch { n = ''; }
```

```js 바꿈
    try { const h = getHero(whoOf(m, p)); n = (h && h.name) || ''; if (n && h.no) n += ' ' + h.no; } catch { n = ''; }
```

### S1-21 `src/gfx/stage/director.js` `import`

왜: S1-20 이 쓴다.
시험: 위와 같다.

```js 지금
import { BALANCE, getHero, getSpecial, elementInfo } from '../../data/index.js';
```

```js 바꿈
import { BALANCE, getHero, getSpecial, elementInfo, whoOf } from '../../data/index.js';
```

### S1-22 `src/ui/portrait.js` `heroLook` 위

왜: 초상을 만드는 함수들이 영웅 id 자리에 정의 객체를 받게 한다. `faceOf` 는 그릴 때 쓰는 객체, `idOf` 는 캐시 열쇠다. 진짜 얼굴 그림(`src/gfx/portrait.js`, 8.5 절)이 들어올 때까지는 지금의 그려 낸 초상(팀 색 바탕 + 이름 첫 글자 + 역할 띠)이 나온다. 빈 칸은 없다.
시험: 일반 선수 화면 묶음.

```js 지금
/** 영웅 · 팀 · 원소 색 묶음 (데이터가 없으면 빈 값). team 을 주면 그 색을 쓴다(드림팀은 소속이 아니라 뛰는 팀의 색) */
```

```js 바꿈
/** 영웅 id 또는 정의 → 캐시 열쇠 · 그릴 객체 */
export const idOf = (who) => (who && who.id) || who;
export const faceOf = (look, who) => (look.hero ? { ...look.hero, id: idOf(who) } : { id: idOf(who), name: '?' });

/** 영웅 · 팀 · 원소 색 묶음 (데이터가 없으면 빈 값). team 을 주면 그 색을 쓴다(드림팀은 소속이 아니라 뛰는 팀의 색) */
```

### S1-23 `src/ui/portrait.js` `cutinPaths`

왜: 영웅이 아닌 선수에게는 그림 파일이 없다. 찾지 않고 바로 그려 낸다.
시험: 일반 선수 화면 묶음에서 `cutins/` · `portraits/` 404 가 0.

```js 지금
function cutinPaths(heroId, ultimate) {
  const paths = [];
```

```js 바꿈
function cutinPaths(heroId, ultimate) {
  const paths = [];
  if (typeof heroId !== 'string') return paths;
```

### S1-24 `src/ui/portrait.js` `generatedArt`

왜: S1-22 의 `faceOf` 를 쓴다.
시험: 위와 같다.

```js 지금
  drawCutin(c, look.hero ? { ...look.hero, id: heroId } : { id: heroId, name: '?' }, look.team, special, info);
```

```js 바꿈
  drawCutin(c, faceOf(look, heroId), look.team, special, info);
```

### S1-25 `src/ui/portrait.js` `portraitEl`

왜: `ui.portrait(정의, …)` 가 된다. VS · 결과 화면이 이 길로 그린다.
시험: 위와 같다.

```js 지금
  const hero = look.hero ? { ...look.hero, id: heroId } : { id: heroId, name: '?' };
  if (role) hero.role = role;
  drawPortrait(c, hero, look.team, look.elementColor);
```

```js 바꿈
  const hero = faceOf(look, heroId);
  if (role) hero.role = role;
  drawPortrait(c, hero, look.team, look.elementColor);
  if (typeof heroId !== 'string') return box;
```

### S1-26 `src/ui/portrait.js` `portraitCanvas`

왜: 격돌 막대의 얼굴.
시험: 위와 같다.

```js 지금
  drawPortrait(c, look.hero ? { ...look.hero, id: heroId } : { id: heroId, name: '?' }, look.team, look.elementColor);
```

```js 바꿈
  drawPortrait(c, faceOf(look, heroId), look.team, look.elementColor);
```

### S1-27 `src/ui/hud.js` `_portrait`

왜: 팀 초상 줄과 조종 선수 카드의 얼굴. `heroId` 자리에 정의가 올 수 있다. 캐시 열쇠는 정의의 id 다.
시험: 일반 선수 화면 묶음의 HUD.

```js 지금
    const key = heroId + '|' + (team && team.colors ? team.colors.primary + team.colors.secondary : '') + '|' + size + '|' + role + (face ? '|img' : '');
```

```js 바꿈
    const id = heroId.id || heroId;
    const key = id + '|' + (team && team.colors ? team.colors.primary + team.colors.secondary : '') + '|' + size + '|' + role + (face ? '|img' : '');
```

### S1-28 `src/ui/hud.js` `_portrait` 의 그리기

왜: 위와 같다.
시험: 위와 같다.

```js 지금
      drawPortrait(c, look.hero ? { ...look.hero, id: heroId, role } : { id: heroId, name: '?', role }, look.team, look.elementColor);
```

```js 바꿈
      drawPortrait(c, look.hero ? { ...look.hero, id, role } : { id, name: '?', role }, look.team, look.elementColor);
```

### S1-29 `src/ui/hud.js` `_fillTeams`

왜: 다섯 얼굴 줄. 내 선수(`kind: 'custom'`)의 얼굴에는 노란 별을 단다. 영웅 경기에는 별이 없다.
시험: 위와 같다.

```js 지금
        const src = this._portrait(p.heroId, look, 80, '');
```

```js 바꿈
        const who = this.ctx.data.whoOf(match, p);
        if (who.kind === 'custom') el('i', 'hud-mini-me', box, '★');
        const src = this._portrait(who, look, 80, '');
```

### S1-30 `src/ui/hud.js` `_card`

왜: 조종 선수 카드의 큰 얼굴과 이름. 영웅이 아니면 이름 앞에 등 번호를 붙이고, 글꼴은 본문 글꼴로 바꾼다(사람이 지은 이름은 붓글씨 · 제목 글꼴로 쓰지 않는다).
시험: 위와 같다.

```js 지금
      const src = this._portrait(p.heroId, this._teamLook(m, p.team), 192, p.role || '');
```

```js 바꿈
      const who = this.ctx.data.whoOf(m, p);
      const src = this._portrait(who, this._teamLook(m, p.team), 192, p.role || '');
```

### S1-31 `src/ui/hud.js` `_card` 의 이름

왜: 위와 같다. `hud-plain` 의 모양은 S1-33.
시험: 위와 같다.

```js 지금
      try { name = this.ctx.data.getHero(p.heroId).name; } catch { name = p.heroId; }
      setText(this.cardName, name);
```

```js 바꿈
      try { const h = this.ctx.data.getHero(who); name = p.heroId || !h.no ? h.name : h.no + ' ' + h.name; } catch { name = p.heroId || ''; }
      setText(this.cardName, name);
      toggle(this.cardName, 'hud-plain', !p.heroId);
```

### S1-32 `src/ui/hud.js` `onEvent` 의 `goal`

왜: 골 알림 띠의 넣은 선수.
시험: 일반 선수 화면 묶음의 골 장면.

```js 지금
        if (scorer) { try { name = this.ctx.data.getHero(scorer.heroId).name; } catch { name = ''; } }
```

```js 바꿈
        if (scorer) { try { name = this.ctx.data.getHero(this.ctx.data.whoOf(match, scorer)).name; } catch { name = ''; } }
```

### S1-33 `css/hud.css` `.hud-card-role` 앞

왜: S1-29 의 별과 S1-31 의 글꼴. 경기를 고른 뒤에 받는 스타일시트라 타이틀 예산에 들지 않는다.
시험: 위와 같다.

```css 지금
.hud-card-role { font-size: max(11px, calc(14 * var(--u))); opacity: 0.7; }
```

```css 바꿈
.hud-card-name.hud-plain { font-family: var(--font-ui); font-weight: 700; }
.hud-mini-me { position: absolute; right: calc(-4 * var(--u)); top: calc(-7 * var(--u)); font-size: max(12px, calc(15 * var(--u))); line-height: 1; font-style: normal; color: #ffd23c; text-shadow: 0 0 calc(2 * var(--u)) #000, 0 calc(1 * var(--u)) calc(2 * var(--u)) #000; }
.hud-card-role { font-size: max(11px, calc(14 * var(--u))); opacity: 0.7; }
```

### S1-34 `src/ui/cutin_frame.js` `_look`

왜: 컷인의 주인. 영웅이 아니면 그림은 실루엣(지금 그림 없는 영웅과 같은 것)이고 이름은 `def.name`, 기술 이름은 공용 이름이다. 길이 · 멈춤 · 흔들림 · 소리는 영웅과 같다.
남는 일(CA2): 자세 그림 512×512, 스포츠 띠, 내 선수의 구호 한 줄.
시험: 일반 선수 화면 묶음의 컷인 한 장.

```js 지금
    const heroId = p ? p.heroId : sp && sp.hero;
```

```js 바꿈
    const heroId = p ? this._data('whoOf', match, p) : sp && sp.hero;
```

### S1-35 `src/ui/cutin_frame.js` `_look` 의 대사

왜: 영웅의 대사는 필살기에 있다(`sp.quote`). 공용 필살기에는 대사가 없으니 내 선수의 구호를 쓴다. 구호가 없으면 지금처럼 빈 줄이다.
시험: 위와 같다.

```js 지금
      quote: cleanText(sp ? sp.quote : ''),
```

```js 바꿈
      quote: cleanText((sp && sp.quote) || (hero && hero.cry && hero.cry[kind]) || ''),
```

### S1-36 `src/ui/cutin_frame.js` `sync` 의 미리 그리기

왜: 그림 없는 선수의 실루엣을 경기 첫머리에 한 프레임에 하나씩 그려 두는 일을 일반 선수에게도 한다. 필살기 순간에 끊기지 않게.
시험: 위와 같다.

```js 지금
        warmSilhouette(this.ctx, p.heroId, tm ?
```

```js 바꿈
        warmSilhouette(this.ctx, this._data('whoOf', match, p), tm ?
```

### S1-37 `src/ui/cutin_frame.js` 컷인을 여는 함수의 글꼴 표시

왜: 붓글씨 글꼴은 영웅 이름과 영웅 필살기에 쓰는 글자만 담은 부분 글꼴이다. 사람이 지은 이름과 공용 필살기 이름은 글꼴이 섞이므로 제목 글꼴로 쓴다. 공용 필살기 이름까지 붓글씨로 쓰려면 `tools/pipeline/brush_font.mjs` 의 글자 목록에 `playerdef.js` 의 이름을 더하고 이 토막을 되돌린다(CA2).
시험: 일반 선수 화면 묶음의 컷인 한 장.

```js 지금
(this.brush ? '' : ' ci-f-nobrush')
```

```js 바꿈
(this.brush && typeof L.heroId === 'string' ? '' : ' ci-f-nobrush')
```

### S1-38 `src/ui/cutin_art.js` `artCandidates`

왜: 영웅이 아닌 선수에게는 찾을 파일이 없다.
시험: 위와 같다(404 없음).

```js 지금
  if (!heroId) return out;
```

```js 바꿈
  if (!heroId || typeof heroId !== 'string') return out;
```

### S1-39 `src/ui/cutin_art.js` `silhouetteArt`

왜: 캐시 열쇠와 그릴 객체를 S1-22 의 도우미로 만든다.
시험: 위와 같다.

```js 지금
function silhouetteArt(ctx, heroId, colors, mirror) {
  const key = `${heroId}|
```

```js 바꿈
function silhouetteArt(ctx, heroId, colors, mirror) {
  const key = `${idOf(heroId)}|
```

### S1-40 `src/ui/cutin_art.js` `silhouetteArt` 의 그릴 객체

왜: 위와 같다.
시험: 위와 같다.

```js 지금
  const hero = look.hero ? { ...look.hero, id: heroId } : { id: heroId, name: '?' };
```

```js 바꿈
  const hero = faceOf(look, heroId);
```

### S1-41 `src/ui/cutin_art.js` `warmSilhouette`

왜: 위와 같은 열쇠를 써야 미리 그린 것을 다시 그리지 않는다.
시험: 위와 같다.

```js 지금
null, false)) if (readyPath.get(c.path)) return false;
  const key = `${heroId}|
```

```js 바꿈
null, false)) if (readyPath.get(c.path)) return false;
  const key = `${idOf(heroId)}|
```

### S1-42 `src/ui/cutin_art.js` `import`

왜: S1-39 – S1-41 이 쓴다.
시험: 위와 같다.

```js 지금
import { heroLook } from './portrait.js';
```

```js 바꿈
import { heroLook, faceOf, idOf } from './portrait.js';
```

### S1-43 `src/ui/cutin_gauges.js` `_clashFace`

왜: 격돌 막대의 두 얼굴과 이름. 얼굴 그림의 열쇠는 id 로 만든다(정의는 객체다).
시험: `generic_shots.mjs --only match` 의 격돌 얼굴.

```js 지금
    const key = p.heroId + '|' + (colors ? colors.primary + colors.secondary : '');
```

```js 바꿈
    const key = (p.heroId.id || p.heroId) + '|' + (colors ? colors.primary + colors.secondary : '');
```

### S1-44 `src/ui/cutin_gauges.js` `_clashFace` 의 첫 줄

왜: 위와 같다. 그 아래의 그리는 줄은 PLAY3 가 세 번 바꾸었다. 그래서 그 줄을 고치지 않고, 함수가 읽는 `p.heroId` 에 정의를 넣어 준다. 영웅이면 `whoOf` 가 같은 id 를 준다.
시험: 위와 같다.

```js 지금
    const p = m.players[pid];
    if (!p) return;
```

```js 바꿈
    const man = m.players[pid];
    if (!man) return;
    const p = { team: man.team, heroId: this.ctx.data.whoOf(m, man) };     // 일반 선수는 정의, 영웅은 id
```

### S1-45 `src/ui/notices.js` `_center`

왜: 골 띠의 넣은 선수.
시험: 일반 선수 화면 묶음의 골 장면.

```js 지금
      if (p) { try { name = this.ctx.data.getHero(p.heroId).name; } catch { name = ''; } }
```

```js 바꿈
      if (p) { try { name = this.ctx.data.getHero(this.ctx.data.whoOf(match, p)).name; } catch { name = ''; } }
```

### S1-46 `src/ui/tiers.js` `commentaryPick` 의 `special`

왜: 해설의 첫 필살기 줄. 지금 식은 `heroId` 가 null 인 선수를 모두 한 사람으로 여긴다. 정의를 그대로 넘긴다.
시험: `playerdef_proof generic` 은 해설을 보지 않는다. 일반 선수 화면 묶음의 콘솔 오류 0 으로 본다.

```js 지금
      if (st.spSeen[p.heroId]) return null;
      st.spSeen[p.heroId] = true;
      return cand('firstSpecial', { heroId: p.heroId });
```

```js 바꿈
      const who = whoOf(match, p);
      const seen = p.heroId || (who && who.id);
      if (st.spSeen[seen]) return null;
      st.spSeen[seen] = true;
      return cand('firstSpecial', { heroId: who });
```

### S1-47 `src/ui/tiers.js` `import`

왜: S1-46 이 쓴다. 받는 쪽 `notices.js` 의 `_say` 는 고치지 않는다: `getHero(c.vars.heroId).name` 이 정의에도 듣는다.
시험: 위와 같다.

```js 지금
import { BALANCE } from '../data/index.js';
```

```js 바꿈
import { BALANCE, whoOf } from '../data/index.js';
```

### S1-48 `src/ui/kitart.js` `bust`

왜: VS 화면의 큰 칸. 정의에는 전신 그림 파일이 없으니 바로 초상을 넣는다.
시험: 일반 선수 화면 묶음의 VS.

```js 지금
  if (heroId && !img(ui.ctx,
```

```js 바꿈
  if (heroId && (typeof heroId !== 'string' || !img(ui.ctx,
```

### S1-49 `src/ui/kitart.js` `bust` 의 괄호

왜: S1-48 의 닫는 괄호.
시험: 위와 같다.

```js 지금
'ui-bust-img', win)) win.appendChild(
```

```js 바꿈
'ui-bust-img', win))) win.appendChild(
```

### S1-50 `src/ui/screens/vs.js` `sideOf`

왜: VS 와 로딩 화면의 다섯 얼굴. 큰 칸에는 내 선수가 있으면 내 선수, 없으면 주장, 둘 다 없는 구단이면 첫 공격수를 세운다(지금 식이면 물음표 칸이 나온다). 문장 자리에는 `kitart.crest` 가 팀 색의 둥근 판을 그린다. 구단 문장 그림은 CA1 의 화면 담당이 만든다.
시험: 위와 같다. 나라 팀과 드림팀의 VS 는 그대로다.

```js 지금
    return { name: cleanText(r.name), colors: r.colors, lineup: r.slots.map((s) => s.heroId), captain: r.captain };
```

```js 바꿈
    const lineup = r.slots.map((s) => s.def || s.heroId);
    const lead = lineup.find((m) => m.kind === 'custom') || lineup.find((m) => (m.id || m) === r.captain) || (r.slots.some((s) => s.def) ? lineup[3] : null);
    return { name: cleanText(r.name), colors: r.colors, lineup, captain: lead };
```

### S1-51 `src/ui/screens/bodies.js` `teamPanel` 의 큰 이름

왜: 이 칸의 붓글씨 글꼴(`brush.woff2`)은 영웅 이름에 쓰는 글자만 담은 부분 글꼴이다. 사람이 지은 이름은 어떤 글자든 올 수 있어 한 이름 안에서 글꼴이 섞인다(사본에서 '김영찬' 의 '김' 만 다른 글꼴로 나오는 것을 확인했다). 영웅이 아니면 화면 글꼴로 쓴다.
시험: 일반 선수 화면 묶음의 VS.

```js 지금
  if (info.captain) kit.el('div', 'ui-vs-cap', idBox, nameOf(info.captain));
```

```js 바꿈
  if (info.captain) {
    const cap = kit.el('div', 'ui-vs-cap', idBox, nameOf(info.captain));
    if (typeof info.captain !== 'string') cap.style.fontFamily = 'var(--font-ui)';
  }
```

### S1-52 `src/ui/screens/bodies.js` 다섯 얼굴의 완장 꼬리표

왜: S1-50 이 큰 칸에 세운 선수가 늘 주장은 아니다. 완장 꼬리표는 진짜 주장(영웅 id)에게만 단다.
시험: 위와 같다.

```js 지금
    if (hid === info.captain) kit.el('span',
```

```js 바꿈
    if (hid === info.captain && typeof hid === 'string') kit.el('span',
```

### S1-53 `src/ui/screens/result.js` MVP 줄

왜: 결과 화면의 최우수 선수. S1-11 이 단 `def` 로 초상과 이름을 그리고 이름 뒤에 등 번호를 붙인다.
시험: 일반 선수 화면 묶음의 결과.

```js 지금
        row.appendChild(ui.portrait(mvp.heroId, 64, undefined, SLOT_ROLES[mvp.id % 5]));
        let name = mvp.heroId;
        try { name = ui.ctx.data.getHero(mvp.heroId).name; } catch { name = mvp.heroId; }
```

```js 바꿈
        const d = mvp.def || null;
        row.appendChild(ui.portrait(d || mvp.heroId, 64, d ? { colors: { primary: teamColor(ui, s, intent, mvp.team), secondary: '#22252C' } } : undefined, SLOT_ROLES[mvp.id % 5]));
        let name = mvp.heroId;
        try { name = d ? d.name + (d.no ? ' ' + d.no : '') : ui.ctx.data.getHero(mvp.heroId).name; } catch { name = mvp.heroId; }
```

### S1-54 `src/audio/matchfx.js` `_voice`

왜: 슛 · 필살기 · 골 · 맞는 소리의 목소리. 정의를 넘기면 S1-56 가 기합 셋 가운데 하나로 낸다.
시험: `node tools/simtest/audio_smoke.mjs`, 일반 선수 경기의 콘솔 오류 0.

```js 지금
    return this.voice.hero(p.heroId, kind, { key: playerId, delay, specialId });
```

```js 바꿈
    const end = this.voice.hero(whoOf(m, p), kind, { key: playerId, delay, specialId });
```

### S1-55 `src/audio/matchfx.js` `import`

왜: S1-54 이 쓴다.
시험: 위와 같다.

```js 지금
import { BALANCE, getSpecial } from '../data/index.js';
```

```js 바꿈
import { BALANCE, getSpecial, whoOf } from '../data/index.js';
```

### S1-56 `src/audio/voice.js` `heroVoice`

왜: 일반 선수의 목소리 높이. `def.voice` 0 높은 · 1 보통 · 2 낮은. 같은 높이라도 사람마다 조금씩 다르게 id 로 흔든다. 영웅의 `voice` 는 대사 묶음(객체)이라 이 줄을 지나지 않는다.
시험: 위와 같다.

```js 지금
  const base = { big: 112, normal: 138, slim: 168 }[hero && hero.build] || 138;
```

```js 바꿈
  const base = (hero && [172, 140, 110][hero.voice]) || { big: 112, normal: 138, slim: 168 }[hero && hero.build] || 138;
```

### S1-57 `src/audio/voice.js` `Voice.hero` 의 파일

왜: 정의에는 녹음 파일이 없다. 파일 이름에 객체가 들어가지 않게 한다.
시험: 위와 같다.

```js 지금
    if (!this._gap('hero:' + (opts.key ?? heroId) + ':' + kind, HERO_GAP)) return null;
```

```js 바꿈
    if (!this._gap('hero:' + (opts.key ?? (heroId.id || heroId)) + ':' + kind, HERO_GAP)) return null;
```

### S1-58 `src/audio/voice.js` `Voice.hero` 의 녹음 파일

왜: 위와 같다. 필살기 이름의 녹음(`voice/sp_<id>`)은 공용 필살기에도 있으면 쓴다.
시험: 위와 같다.

```js 지금
|| this.file('voice/' + heroId + '_' + kind);
```

```js 바꿈
|| this.file('voice/' + (heroId.id || heroId) + '_' + kind);
```

### S1-59 `src/audio/voice.js` `Voice.hero` 의 대사

왜: 영웅은 대사의 음절을 따라 소리 낸다. 일반 선수는 필살기 이름 대신 구호, 구호가 없으면 짧은 기합("핫!") 하나다. 빈 글자를 받은 `babble` 이 그 기합을 낸다.
시험: 위와 같다.

```js 지금
    const line = kind === 'shout' && sp ? sp.name : hero && hero.voice ? hero.voice[kind] : '';
```

```js 바꿈
    const line = hero && hero.ext ? (sp && hero.cry && hero.cry[sp.kind]) || '' : kind === 'shout' && sp ? sp.name : hero && hero.voice ? hero.voice[kind] : '';
```

### S1-60 `tools/schema.mjs` `checkCfg`

왜: 경기 상태 검사기가 `heroId: null` 인 칸을 받게 한다. 정의가 있을 때만 null 을 허락한다.
시험: `playerdef_proof generic`(상태 검사 0건), `node tools/simtest.mjs`.

```js 지금
|| s.role !== SLOT_ROLE[SLOTS[i]] || typeof s.heroId !== 'string')
```

```js 바꿈
|| s.role !== SLOT_ROLE[SLOTS[i]] || (typeof s.heroId !== 'string' && !(s.heroId === null && isObj(s.def))))
```

### S1-61 `tools/schema.mjs` `checkPlayerIdentity`

왜: 위와 같다.
시험: 위와 같다.

```js 지금
  if (K.str(`${path}.heroId`, p.heroId) && dataReady()) {
```

```js 바꿈
  const def = m.cfg && isObj(m.cfg[team === 0 ? 'home' : 'away']) && (m.cfg[team === 0 ? 'home' : 'away'].slots || [])[i % 5] ? m.cfg[team === 0 ? 'home' : 'away'].slots[i % 5].def : null;
  if (!def && K.str(`${path}.heroId`, p.heroId) && dataReady()) {
```

### S1-62 `tools/schema.mjs` `checkPlayerIdentity` 의 능력치

왜: 일반 선수의 능력치는 1 – 10 의 소수다(능력치 1 – 99 를 접은 값). 영웅은 지금처럼 정수여야 한다.
시험: 위와 같다.

```js 지금
for (const k of PLAYER_STATS) K.int(`${path}.stats.${k}`, p.stats[k], 1, 10);
```

```js 바꿈
for (const k of PLAYER_STATS) (def ? K.range : K.int)(`${path}.stats.${k}`, p.stats[k], 1, 10);
```

### S1-63 `tools/schema.mjs` `checkPlayerIdentity` 의 몸집

왜: 일반 선수의 몸집은 너비 0.86 – 1.22 의 수다(3.6 절). sim 은 이 값을 계산에 쓰지 않는다.
시험: 위와 같다.

```js 지금
    K.oneOf(`${path}.d.build`, d.build, BUILDS);
```

```js 바꿈
    if (def && isNum(d.build)) K.range(`${path}.d.build`, d.build, 0.8, 1.3); else K.oneOf(`${path}.d.build`, d.build, BUILDS);
```

### S-1 에서 고치지 않는 곳

`getHero` · 로스터를 찾는 나머지 자리와, 그대로 두어도 되는 까닭이다.

| 자리 | 까닭 |
|---|---|
| `sim/ai/field.js` · `ai/spuse.js` · `sim/debug.js` · `sim/specials/common.js` · `request.js` 의 `getSpecial` | id 로 찾는다. 공용 id 도 S1-01 의 이음매로 풀린다 |
| `sim/specials/dribble.js` `release` 의 `data: { heroId: p.heroId, …, of: p.id }` | 잔상 · 분신의 `heroId` 는 아무도 읽지 않는다. 그림은 `of` 로 배우를 찾는다 |
| `gfx/chars.js` `createActor(heroId)` | `this.hero(정의)` 가 정의를 돌려주므로 정의를 줘도 된다. 팀 색은 `opts.colors` 로 준다(정의에는 나라 팀이 없다) |
| `gfx/chars/markers.js` `begin` | 이름은 `chars.begin` 이 넘긴 `names[p.id]` 다 |
| `gfx/chars/weapons.js` `arm` · `chars/dolls.js` `lookOf` | 표에 없는 id 는 맨손과 보통 얼굴이다. 생김새는 `buildGeneric` 이 맡는다 |
| `gfx/stage/jumbo.js` | S1-20 이 이름을 채워 준다. `heroId` 가 null 이면 이름 첫 글자를 그린다 |
| `ui/hud.js` 의 `heroLook` · `portraitEl` 내보내기 | `data.getHero(정의)` 가 듣는다. 부르는 곳은 S1-27 – S1-30 이다 |
| `ui/notices.js` `_say` | S1-47 의 까닭 |
| `ui/cutin.js` `show` · `ui/cutin_art.js` `preloadArt` · `audio/index.js` `load` | 미리 받을 영웅의 목록이다. S1-14 가 영웅만 담는다. `cutin.show` 의 `heroIds` 에는 null 이 섞일 수 있지만 `preloadArt` 가 거른다 |
| `ui/kitart.js` `teamStats` · 흉상 이름 | `getHero(정의).stats` · `.name` 이 듣는다 |
| `ui/screens/teamselect.js` · `dream.js` · `practice.js` · `ui/dreamteam.js` · `practice.js` · `tournament.js` | 영웅만 고르는 화면이다. 15.4 의 표는 여기도 `playerDefOf` 로 맞추라고 했지만, 영웅 id 로 `getHero` 를 부르는 결과가 같아 고치지 않는다 |
| `core/params.js` `teamHasHero` · 주소의 `hero=` | 영웅 id 만 받는다. 칸의 `heroId` 가 null 이면 맞지 않을 뿐이다 |
| `core/debug.js` `matchLines` | 개발용 글자판이다. 일반 선수는 `null` 로 찍힌다. 타이틀 길의 파일이라 바이트를 아끼려고 그대로 둔다 |
| `scenes/audiolab.js` · `fxlab.js` · `camlab.js` · `uilab.js` · `viewer.js` · `dev/mockmatch.js` | 실험실. 영웅만 다룬다 |
| `tools/simtest/*.mjs` · `tools/shot.mjs` · `animprobe.mjs` | 영웅 경기만 돌린다 |

### 일반 선수가 자리마다 보이고 들려주는 것 (S-1 을 넣은 바로 뒤)

| 자리 | 영웅 (그대로) | 일반 선수 · 내 선수 | 남는 일 |
|---|---|---|---|
| 몸 | GLB, 없으면 인형 | 인형: 팀 색 옷, 보통 얼굴, 키는 정의대로 | `buildGeneric`(CA1): 얼굴 · 머리 · 피부 · 등 번호 |
| HUD 초상 줄 | 그려 낸 초상 | 같은 초상. 이름 첫 글자. 내 선수는 노란 별 | `gfx/portrait.js`(CA1) 의 얼굴 |
| HUD 카드 | 붓글씨 · 제목 글꼴 이름 | 본문 글꼴 '10 한결' | 번호를 배지 모양으로 |
| 골 띠 · 다시보기 | 영웅 이름 | `def.name` | 없음 |
| 전광판 | 초상 또는 첫 글자, 이름 | 첫 글자, '한결 10' | 없음 |
| 컷인 | 그림 + 금박 띠 + 붓글씨 이름 + 대사 | 실루엣 + 같은 띠 + 제목 글꼴의 이름과 공용 기술 이름 + 구호 | 자세 그림과 스포츠 띠(CA2) |
| 목소리 | 대사를 따르는 합성 | 높낮이 셋의 기합, 구호가 있으면 그 음절 | 만들기 화면에서 들려주기(CA2) |
| VS · 로딩 | 주장 흉상, 나라 문장, 다섯 얼굴 | 내 선수 흉상(없으면 첫 공격수), 팀 색의 둥근 판, 다섯 얼굴 | 구단 문장(CA1 화면) |
| 결과 MVP | 초상, 이름 | 초상, '한결 10' | 없음 |
| 세리머니 · 등장 | 지금 동작 | 지금 동작 | 고른 세리머니(CA2) |

## S-14. 골 기록과 필살기 성공 수

왜: 미션(M04 · M06 · M07 · M08 · M09 · M17 · S09)과 기사, 인기도의 '필살기 성공'이 경기 요약만 보고 판정한다. `src/career/match.js` 의 `applySummary` 는 `summary.goals` 와 `rec.spWins` 가 있으면 쓰고 없으면 0 으로 센다. 그래서 S-14 는 S-1 뒤 아무 때나 넣어도 된다.

모양:

```
summary.goals[] = { team, by, assist, own, kind, foot, half, sec, tick }
  team   점수를 얻은 팀 0 | 1
  by     넣은 선수 0 … 9. 자책골이면 −1 (넣은 사람을 이름으로 부르지 않는다)
  assist 도운 선수 0 … 9 또는 −1
  own    자책골인가
  kind   'normal' | 'special' | 'header' | 'volley' | 'onetouch'   (8.3 의 다섯 가지. 바이시클 · 시저스는 volley, 다이빙 헤딩은 header)
  foot   'R' | 'L' | 'head' | 'hand' | null   마지막으로 찬 발. 필살 슛과 몸에 맞고 들어간 골은 null
  half   1 전반 · 2 후반 · 3 골든골
  sec    그 반이 시작된 뒤 흐른 초
  tick   경기 전체의 simTick. 골의 차례를 가릴 때 쓴다
summary.players[i].rec.spWins = 필살기로 넣은 골 + 필살기로 뺏은 공 + 필살기로 막은 슛
```

담는 곳은 `match.core` 다. `worldHash` · `stateHash` 는 점수 · 선수의 자리와 상태 · 공 · 난수만 재므로 해시가 바뀌지 않는다. `p.rec` 에 칸을 더하지 않는 것은 상태 검사기(`tools/schema.mjs` 의 `PLAYER_REC`)와 받침 경기(`dev/mockmatch.js`)를 그대로 두기 위해서다. `spWins` 는 요약에서만 `rec` 에 붙는다.

증명: `node tools/career/playerdef_proof.mjs hash`(영웅 경기의 세계 해시가 그대로) 와 `node tools/career/playerdef_proof.mjs goals`(요약의 골 수 = 점수, 사건 기록과 하나하나 견줌. 넣기 전에는 SKIP).

### S14-01 `src/sim/match.js` `makeCore`

왜: 골 목록, 선수마다의 필살기 성공 수, 마지막으로 찬 사람과 발.
시험: `playerdef_proof goals hash`.

```js 지금
    playTick: 0,
    lastSec: -1,
```

```js 바꿈
    playTick: 0,
    goals: [], spWins: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], kickBy: -1, kickFoot: null, kickOne: false,   // 경기 요약의 골 기록 (S-14). 판정에는 쓰지 않는다
    lastSec: -1,
```

### S14-02 `src/sim/physics.js` `ballKick`

왜: 찬 발과 원터치인지는 공을 차는 그 틱에만 알 수 있다. 슛 기록(`b.shot`)은 중간에 지워질 수 있다.
시험: 위와 같다.

```js 지금
  const b = match.ball;
  releaseOwner(match);
  b.mode = 'free'; b.owner = -1; b.sp = null; b.hidden = false;
  b.vx = vel.x; b.vy = vel.y; b.vz = vel.z;
```

```js 바꿈
  const b = match.ball;
  match.core.kickBy = p.id; match.core.kickFoot = (meta && meta.foot) || null; match.core.kickOne = !!(p.act && p.act.oneTouch);
  releaseOwner(match);
  b.mode = 'free'; b.owner = -1; b.sp = null; b.hidden = false;
  b.vx = vel.x; b.vy = vel.y; b.vz = vel.z;
```

### S14-03 `src/sim/physics.js` `ballGive`

왜: 필살기로 뺏은 공. 수비 필살기와 다툼에서 이긴 수비가 모두 `ballGive(match, p, 'steal', 'special')` 로 온다.
시험: 위와 같다.

```js 지금
    match.teams[p.team].stats.steals += 1;
    p.rec.steals += 1;
```

```js 바꿈
    match.teams[p.team].stats.steals += 1;
    p.rec.steals += 1;
    if (sHow === 'special') match.core.spWins[p.id] += 1;
```

### S14-04 `src/sim/rules.js` `scoreGoal`

왜: 골 하나를 적는다. 필살 슛으로 넣은 골이면 넣은 선수의 성공 수도 올린다.
시험: 위와 같다.

```js 지금
  const speed = Math.hypot(b.vx, b.vy, b.vz);
  const replayTicks = goalReplayTicks(match);
```

```js 바꿈
  const mine = !own && !special && core.kickBy === scorer;
  const how = b.shot && b.shot.by === scorer ? b.shot.kind : 'normal';
  core.goals.push({
    team, by: own ? -1 : scorer, assist, own,
    kind: special ? 'special' : own ? 'normal' : how === 'header' || how === 'diving' ? 'header' : how !== 'normal' ? 'volley' : mine && core.kickOne ? 'onetouch' : 'normal',
    foot: mine ? core.kickFoot : null, half: match.period, sec: Math.floor(match.clock.ticks / 60), tick: match.simTick,
  });
  if (special && !own && scorer >= 0) core.spWins[scorer] += 1;
  const speed = Math.hypot(b.vx, b.vy, b.vz);
  const replayTicks = goalReplayTicks(match);
```

### S14-05 `src/sim/specials/clash.js` `saveEvent`

왜: 세이브 필살기로 막은 필살 슛. `S` 는 골키퍼가 쓴 세이브 필살기고, 없으면 보통 선방이다.
시험: 위와 같다.

```js 지금
  match.teams[gk.team].stats.saves += 1;
  gk.rec.saves += 1;
  markSuperSave(match, gk);
```

```js 바꿈
  match.teams[gk.team].stats.saves += 1;
  gk.rec.saves += 1;
  if (S) match.core.spWins[gk.id] += 1;
  markSuperSave(match, gk);
```

### S14-06 `src/sim/specials/save.js` `tickNormalSave`

왜: 세이브 필살기로 막은 보통 슛.
시험: 위와 같다.

```js 지금
  gk.rec.saves += 1;
  if (!shot.onTarget)
```

```js 바꿈
  gk.rec.saves += 1;
  match.core.spWins[gk.id] += 1;
  if (!shot.onTarget)
```

### S14-07 `src/sim/match.js` `summarize` 의 선수 줄

왜: 요약에서만 `rec` 에 붙인다.
시험: 위와 같다.

```js 지금
rec: { ...p.rec },
```

```js 바꿈
rec: { ...p.rec, spWins: match.core.spWins[p.id] },
```

### S14-08 `src/sim/match.js` `summarize` 의 골 목록

왜: 위와 같다.
시험: 위와 같다.

```js 지금
    mvp: r ? r.mvp : pickMvp(match, winner),
```

```js 바꿈
    goals: match.core.goals.map((g) => ({ ...g })),
    mvp: r ? r.mvp : pickMvp(match, winner),
```

---

## U. 도전 모드의 화면을 잇기

담당: ui. 도전 모드의 화면은 이미 있다. 여는 문은 `src/ui/screens/career.js` 하나이고 흐름은 `src/ui/career.js`, 화면은 `src/ui/screens/career_*.js`, 키트는 `src/ui/kitx.js`, 그림은 `src/ui/career_art.js`, 글자는 `src/data/career/text_screens.js`, 모양은 `css/career.css` 다. `flow.js` 의 모드 표와 메뉴 줄은 **M 절**(M-01 – M-10)에 있으니 여기서 다시 적지 않는다. M 절이 기다리던 `career.js` 는 이제 있다.

**넣는 차례**: S-1 → S-14 → S0-01 → M → I → V → U. I · V · U 는 M 없이 먼저 넣어도 게임이 그대로 돈다.

**`career.js` 와의 약속**

| 부르는 곳 | 하는 일 | 돌려주는 것 |
|---|---|---|
| `runFlow` 의 `next === 'career'` | `runCareer(ui)` | 경기 Intent, 또는 `null`(메뉴로) |
| `afterMatch` 의 `mode === 'career'` | `afterCareer(ui, summary, intent)`. `summary` 가 `null` 이면 기권(0:3 패) | 늘 Intent. 도전 모드를 떠나면 안에서 `runFlow(ui, 'menu')` 로 넘어가 그 답을 준다 |

- `afterCareer` 는 결과를 저장한 다음에 화면을 띄운다. 경기 장면은 요약을 넘기기만 한다.
- `summary` 는 `mode: 'career'` 의 `summarize()` 값이고, S-14 의 `goals` 와 선수의 `spWins` 가 있으면 쓴다. 없어도 돈다(골 넣은 시간만 빠진다).
- 다시 하기는 없다. M-09 · M-10 이 일시정지의 줄과 기권 글을 바꾼다.
- 결정 횟수: 경기 뒤 → 다음 킥오프 2번, 시즌 끝 → 새 시즌 킥오프 2번. `flow_proof.mjs` 가 센다. 다만 첫 레벨이 오른 경기와, 쓰지 않은 포인트가 8개를 넘긴 채 또 오른 경기에서는 초점이 '포인트 쓰기' 에 있다(설계 2.6 과 다른 점. 포인트를 나누는 것이 이 모드의 핵심이라 그냥 지나치지 않게 했다). 다음 경기 단추는 바로 옆이고 자동으로 쓰기를 켜면 나오지 않는다. VS 화면은 없다: 컵과 마찬가지로 Intent 가 나가면 바로 로딩 화면과 입장 연출이다.

**증명**

| 무엇 | 명령 | 통과 |
|---|---|---|
| 새 선수 → 킥오프 9번 이하, 한 시즌, 이적, 기사, 다음 리그 첫 경기, 닫고 다시 열기, 저장 칸 | `node tools/career/flow_proof.mjs --size 1280x720`, 같은 것을 `--size 844x390` | `실패 0`. 한 묶음씩 돌리면 저마다 1분 안에 끝난다 |
| 사람이 눌러 보기 | `node tools/serve.mjs 8123` 다음 `http://127.0.0.1:8123/tools/career/harness.html` | 경기는 결과 모델이 대신한다 |
| 이 문서의 토막을 모두 넣은 나무에서 메뉴 → 도전 모드 → 진짜 경기 → 기록, 기권 → 기록 → 허브 → 메뉴, 설정의 '저장' 탭, 새 소리 다섯 | `node tools/career/hooked_proof.mjs --root <폴더>` | `실패 0`. 토막이 없는 나무에서는 SKIP |
| 떡케이크 · 핫케이크 리그: 옛 저장 → 초대장 → 두 가지 답 → 서명 → 기사 → 첫 경기, 시즌 끝(승격 · 잔류 · 꼴찌 · 맨 위) | `node tools/career/league_proof.mjs`, `node tools/career/flow_proof.mjs call ladder --size 1000x609 --zoom 1.3 --pics <폴더>` | 실패 0 |
| 같은 길을 진짜 경기로: 손가락으로 종료 휘슬까지 뛰고, 닫았다 두 번 다시 연다 | `node tools/career/hooked_proof.mjs league --real --zoom 1.3 --size 1000x609` (4분쯤) | 실패 0 |
| 타이틀 길 | `node tools/check.mjs` | FAIL 이 늘지 않는다 |

**스타일시트는 잇지 않아도 된다.** `kitx.js` 의 `careerSheet()` 가 도전 모드를 처음 열 때 `css/career.css` 를 스스로 건다(`cr-style`). `core/sheets.js` 는 자기 표에 없는 시트를 늘 맨 뒤로 치므로, 나중에 경기의 시트를 받아도 겹침의 차례가 그대로다. `ORDER` 에만 적으면 `check.mjs` 가 묶음에도 넣으라고 막는다.

### U-01 `src/ui/hud.js` `begin`

왜: HUD 의 초상 캐시는 게임을 켠 동안 남는다. 구단 선수의 id 는 자리 번호(`kr6_mangwon.1`)라 시즌이 바뀌면 같은 id 에 다른 사람이 온다. 도전 모드를 연 뒤에는 경기마다 비운다. 영웅만 뛰는 실행에서는 아무 일도 없다.
시험: `hooked_proof.mjs` 의 HUD 얼굴.

```js 지금
  begin(match) {
    this.match = match;
    this._build(match);
```

```js 바꿈
  begin(match) {
    this.match = match;
    if (this.ui && this.ui.clubArt) this.portraitCache.clear();
    this._build(match);
```

### U-02 `src/ui/hud.js` `_portrait`

왜: 경기의 얼굴 칸에 이름 첫 글자 대신 만든 외형의 흉상이 나온다. `career.js` 가 킥오프 때 열 사람의 흉상을 구워 두고 `ui.clubArt` 로 건다. 그 전에는 없으므로 영웅 경기의 HUD 는 그대로다. `heroId` 자리에 정의가 와야 하니 S1-27 · S1-28 과 함께 일한다.
시험: `hooked_proof.mjs` 의 HUD 얼굴.

```js 지금
      this.portraitCache.set(key, c);
```

```js 바꿈
      const art = this.ui && this.ui.clubArt;       // 도전 모드: 구워 둔 얼굴
      if (art) art.paint(c, heroId, team);
      this.portraitCache.set(key, c);
```

### U-03 `src/ui/screens/loading.js` `build`

왜: 로딩 화면의 팀 이름 앞에 구단 문장을 그린다. 도전 모드는 VS 화면을 거치지 않으므로(경기 전 화면이 그 일을 한다) 경기 앞에서 구단이 보이는 곳은 여기뿐이다.
시험: `hooked_proof.mjs` 의 로딩.

```js 지금
      if (K) chip.prepend(K.crest(ui.ctx, typeof side === 'string' ? side : null, info.colors, null));
```

```js 바꿈
      if (!(ui.clubArt && side && ui.clubArt.crest(side.id, chip)) && K) chip.prepend(K.crest(ui.ctx, typeof side === 'string' ? side : null, info.colors, null));
```

### U-04 `src/audio/index.js` `constructor` 의 `ui:sfx`

왜: 도전 모드의 소리 다섯(`ui_pen` · `ui_stamp` · `ui_paper` · `ui_levelup` · `ui_reveal`)을 처음 불릴 때 들인다. 타이틀까지의 길에 있는 `sfx.js` 에 넣으면 타이틀의 받기가 864 바이트 는다. 화면(ui)은 소리(audio)를 들여올 수 없어서(2.2절) 소리 쪽에서 들인다. 첫 소리는 파일을 받는 만큼 늦는다.
시험: `hooked_proof.mjs` 의 소리.

```js 지금
      this._offs.push(bus.on('ui:sfx', (ev) => { if (ev && ev.name) this.play(ev.name, { ui: true }); }));
```

```js 바꿈
      this._offs.push(bus.on('ui:sfx', (ev) => {
        const go = () => this.play(ev.name, { ui: true });
        if (ev && ev.name) { if (RECIPES[ev.name]) go(); else import('./sfx_career.js').then(go, () => {}); }
      }));
```

### U-05 `src/ui/kitx.js` `CUES`

왜: 지금은 있는 소리를 빌려 쓴다(펜은 `swing_light`, 도장은 `land_hard`, 종이는 `whiff`). 경기의 소리라 조금 거칠다. 전용 소리 다섯은 새 파일 `src/audio/sfx_career.js` 에 있다. U-04 와 함께 넣는다.
시험: `hooked_proof.mjs` 의 소리(다섯 모두 소리가 나고 꼭대기 값이 1 아래). 귀로는 아직 듣지 않았다.

```js 지금
  tick: 'count_tick', total: 'count_zero', level: 'ki_full', reveal: 'summon_appear', pen: 'swing_light', stamp: 'land_hard', paper: 'whiff',
```

```js 바꿈
  tick: 'count_tick', total: 'count_zero', level: 'ui_levelup', reveal: 'ui_reveal', pen: 'ui_pen', stamp: 'ui_stamp', paper: 'ui_paper',
```

### U-06 `src/ui/screens/pause.js` 기권 줄의 이름

왜: 지금 이름은 "기권하고 메뉴로" 인데 도전 모드의 기권은 메뉴가 아니라 경기 기록으로 간다. 글자는 `text_screens.js` 에 있다. M-09 와 함께 넣는다.
시험: `hooked_proof.mjs quit`.

```js 지금
label: t(cup ? 'pause.forfeit' : 'pause.quit'), value: 'quit'
```

```js 바꿈
label: t(cup ? (ctx.match.cfg.mode === 'career' ? 'career.forfeit' : 'pause.forfeit') : 'pause.quit'), value: 'quit'
```

### 경기 안의 몸과 얼굴 (남은 일)

- **3D 몸** `buildGeneric`(CA1, `src/gfx/chars/**`): 색은 `src/data/career/look_paint.js` 의 `SKIN[look.skin]` · `HAIR[look.hairCol]` · `BOOTS[look.boots]` 를, 옷은 `getClub(def.club)` 의 `colors` 와 `pattern`(0 민무늬 · 1 세로줄 · 2 가로줄 · 3 어깨띠)을 그대로 읽는다. 같은 표를 읽어야 화면의 흉상과 경기의 선수가 같은 사람으로 보인다. 머리 모양의 번호는 `career_art.js` 의 흉상이 쓰는 차례와 같다.
- **3D 초상** `src/gfx/portrait.js`(CA1): 생기면 `career_art.js` 의 `bust()` 안을 `<img>` 로 바꾼다. 부르는 쪽은 모두 `bust(look, kitOf(club), { build })` 꼴이고 크기는 CSS 가 정한다(그림 비율 200:220, 가슴 위). HUD 는 `clubArt.warm` 이 굽는 그림을 3D 초상으로 바꾸면 된다.
- **컷인 · 전광판 · 격돌 막대의 얼굴**: S-1 이 정한 대로 실루엣과 이름 첫 글자다. 3D 초상이 생길 때 함께 바꾼다.
- **구경꾼 수**(CA1): 되었다. 경기 앞 화면이 말한 수만큼 구장에 사람이 서고 소리도 그 수를 따른다(G2 절).
- **결과 화면**: 도전 모드는 `result` 대신 자기 기록 화면(`career_post`)을 띄운다. 결과 박자(`resultfx`)와 골 다시 보기는 경기 장면의 것이라 그대로 나온다.

### 첫 조각에서 하지 않은 것

| 무엇 | 설계 | 언제 |
|---|---|---|
| 시즌 끝의 포지션 바꾸기 | 3.1 · 4.7 | CA2. 규칙 함수도 화면도 없다. 지금 화면의 글은 이것을 약속하지 않는다 |
| 몸 다시 정하기 | 4.2 | CA2 |
| 발 · 헤딩 · 지구력이 경기에 다 들어가기 | 4.2 의 B | CA2. 발은 포인트를 받지 않고, 헤딩 · 지구력은 '조금만 반영' 이라고 적혀 있다 |
| 내 선수 고정 | S-11 | CA2 |
| 권역 리그 위의 무대 | 5장 | CA4. 권역의 시즌 끝에는 "지금 열린 무대의 끝까지 왔습니다" 가 나온다 |
| 일반 선수의 3D 얼굴과 등 번호 | 8장 | 위의 `buildGeneric` |

## V. 설정의 '저장' 탭

담당: ui. 탭의 내용은 새 파일 `src/ui/screens/career_save.js` 가 만든다: 저장하는 곳 한 줄, 칸 셋. 칸을 고르면 저장 관리가 뜬다. 2026-12-25 부터 맨 위에 저장하기 · 불러오기가 있다. 같은 창을 도전 모드의 칸 화면(Tab · Y)도 쓴다. 일곱 토막을 **함께** 넣는다.

- 경기를 멈추고 연 설정에는 이 탭이 없다. 경기 중에는 저장소가 쉬고, 지금 뛰는 칸을 바꾸면 경기 결과가 갈 곳을 잃는다.
- 탭의 이름은 늘 보이고, 줄은 그 탭을 처음 고를 때 받는다(약 110 KB). 받는 동안에는 '불러오는 중' 한 줄이 있다. 저장소가 늦으면 그 줄이 남은 채로 다시 본다.
- **보통 게임의 설정은 도전 모드의 파일을 하나도 받지 않는다.** 2026-12-22 까지의 토막은 설정을 띄우기 전에 저장소를 기다려서, 왕복 60 ms 의 망에서 처음 여는 시간이 14 ms 에서 474 ms 로 늘었다(2026-12-23, 다섯 번씩). 그래서 다시 썼다.
- 저장 파일은 `career_file.js` 가 내주고 읽는다(CAREER_SPEC 13.8). 불러온 뒤에는 `{ to: 'career' }` 로 도전 모드의 칸 화면에 간다: V 의 토막 뒤에 넣은 것이라 토막에는 없다.

### V-01 `src/ui/screens/settings.js` 돌기의 첫머리

왜: 칸의 창을 닫고 돌아올 때만 저장소를 기다린다. 그래야 같은 줄에 초점이 있다. 탭이 사라졌는데 그 번호에 머물러 있으면 빈 판이 되므로 처음으로 돌린다.
시험: `hooked_proof.mjs` 의 설정.

```js 지금
  for (;;) {
    const S = ctx.settings || {};
```

```js 바꿈
  for (;;) {
    // 도전 모드의 저장 칸은 그 탭을 고를 때 받는다: 설정은 기다리지 않고 뜬다. 경기를 멈추고 연 설정에는 두지 않는다 (경기 중에는 저장소가 쉰다)
    const groups = ctx.match ? GROUPS : [...GROUPS, ['save', ['save.wait']]];
    if (tab >= groups.length) { tab = 0; focusKey = 'scheme'; }
    const openSaves = () => import('./career_save.js').then((m) => m.saveTab(ui)).catch(() => null);
    let saves = tab === GROUPS.length ? await openSaves() : null;
    const S = ctx.settings || {};
```

### V-02 `src/ui/screens/settings.js` `rows` 의 끝

왜: 저장소가 열릴 때까지 그 탭에 있는 한 줄.
시험: 위와 같다.

```js 지금
      onOff('commentary', S.commentary === true),
    ];
```

```js 바꿈
      onOff('commentary', S.commentary === true),
      { kind: 'button', key: 'save.wait', label: t('loading.boot'), disabled: true, onFocus: () => { if (bar) bar.leave(); describe(null); } },
    ];
```

### V-03 `src/ui/screens/settings.js` 탭 줄

왜: 탭 이름은 드림팀의 '저장' 과 같은 글자다. 도전 모드의 글자(`text_screens.js`)는 아직 받지 않았다.
시험: 위와 같다.

```js 지금
          tabs: GROUPS.map(([id]) => ({ id, label: t('set.tab.' + id) })),
```

```js 바꿈
          tabs: groups.map(([id]) => ({ id, label: t(id === 'save' ? 'dream.save' : 'set.tab.' + id) })),
```

### V-04 `src/ui/screens/settings.js` 묶음 그리기

왜: 다섯째 탭이 들어오면 탭 줄이 왼쪽으로 길어져 그 가운데가 '돌아가기' 바로 위에 온다. 그러면 단추에서 위로 눌렀을 때 마지막 줄이 아니라 탭 줄로 튄다(1000×609 · 1280×720 · 844×390 모두). 다섯을 넷의 너비에 넣어 전과 같이 움직이게 한다. 탭 하나의 너비는 가장 작은 화면에서도 56 px 이다.
시험: 위와 같다.

```js 지금
        for (const [, keys] of GROUPS) {
```

```js 바꿈
        if (groups.length > GROUPS.length) for (const b of panel.querySelectorAll('.ui-tab')) b.style.minWidth = 'calc(82 * var(--u))';     // 다섯이 넷의 너비에 든다
        for (const [, keys] of groups) {
```

### V-05 `src/ui/screens/settings.js` 고른 값

왜: 칸의 창을 닫으면 같은 탭의 같은 줄로 돌아온다.
시험: 위와 같다.

```js 지금
    if (v !== 'help') return 'back';
```

```js 바꿈
    if (saves && await saves.open(v)) { focusKey = v; continue; }
    if (v !== 'help') return 'back';
```

### V-06 `src/ui/screens/settings.js` `onTab`

왜: 그 탭을 처음 고른 때다. 이미 받았으면 아무 일도 하지 않는다. 나중에 들어온 줄은 아래 단추 둘보다 번호가 크므로 '아래 단추에 있는가' 를 그 둘의 번호로만 본다. 그러지 않으면 저장 칸에서 Q · E 로 넘길 때 초점이 가려진 줄에 남는다.
시험: 위와 같다. `settings` 묶음이 칸에서 E 로 넘긴 뒤의 초점도 본다.

```js 지금
            if (!onStrip && !(kit.focused() >= foot)) kit.focus(first[i]);     // 가려진 줄에 머물면 위아래가 움직이지 않는다
```

```js 바꿈
            if (!onStrip && kit.focused() !== foot && kit.focused() !== foot + 1) kit.focus(first[i]);     // 가려진 줄에 머물면 위아래가 움직이지 않는다
            if (i === GROUPS.length) fillSaves();
```

### V-07 `src/ui/screens/settings.js` 저장 칸의 줄

왜: '불러오는 중' 자리에 진짜 줄을 넣는다. 줄은 나중에 들어와도 된다. 위아래 이동은 화면의 자리로 고르고, 떼어 낸 줄은 자리가 없어서 건너뛴다. 초점은 그 줄에 있을 때만 옮긴다.
시험: 위와 같다.

```js 지금
        descEl = kit.el('div', 'ui-set-desc', panel, '');
```

```js 바꿈
        const at = GROUPS.length;
        const put = () => {
          const here = kit.focused() === first[at];
          lists[at].textContent = '';
          saves.rows.forEach((r, n) => { const i = kit.row(lists[at], { ...r, onFocus: () => { if (bar) bar.leave(); describe(r.key); } }); if (!n) first[at] = i; });
          if (here) kit.focus(first[at]);
        };
        let asked = false;
        const fillSaves = () => {
          if (saves || asked) return;
          asked = true;
          openSaves().then((s) => {
            asked = false;
            if (!kit.alive()) return;
            if (s) { saves = s; put(); } else setTimeout(() => { if (kit.alive()) fillSaves(); }, 500);     // 저장소가 늦다: 이 화면에 있는 동안 다시 본다
          });
        };
        if (saves) put(); else if (tab === at) fillSaves();
        descEl = kit.el('div', 'ui-set-desc', panel, '');
```

## I. 입력: `prev` · `next` · `alt`

담당: core. 도전 모드의 화면은 `menu:nav` 의 `prev` · `next`(탭 · 앞뒤 걸음 · 구단 넘기기)와 `alt`(화면마다 다른 보조 기능: 다른 이름, 추천대로 나누기, 선택지, 저장 관리)를 듣는다. 모두 화면 안의 단추로도 할 수 있으므로 이 절이 없어도 막히는 곳은 없다. 다만 안내 띠가 Q · E · Tab 을 보여 주므로 M 과 함께 넣는다.

| 방향 | 키보드 | 패드 |
|---|---|---|
| `prev` | Q, PageUp | LB (4) |
| `next` | E, PageDown | RB (5) |
| `alt` | Tab | Y (3) |

- 두 조작 방식(축구게임식 · WASD 이동식)이 같다. 경기 중에는 내지 않는다(`matchRunning`). Q · E 는 경기에서 지금 하던 일을 그대로 한다.
- 되풀이하지 않는다: 누르고 있어도 한 번이다.
- `ui/index.js` 의 `_nav` 는 모르는 방향을 버리므로 다른 화면에는 아무 일도 없다. 설정과 조작법의 탭(`tabs.js`)은 Q · E 와 LB · RB 를 스스로 듣는다. 그 길은 그대로 두어도 두 번 넘어가지 않는다(`menu:nav` 의 `prev` · `next` 를 듣지 않는다).
- 글 상자에 쓰는 동안에는 `onKeyDown` 이 앞에서 돌아가므로 Tab 도 글 상자의 것이다. 도전 모드의 글 상자는 Tab 으로 다음 칸에 간다.
- 타이틀의 "아무 단추나" 는 LB · RB · Y 에도 넘어간다. 지금은 A · B · 십자 단추만 듣는다.
- 시험대(`tools/career/harness.js`)는 `NAV_DIRS` 가 있으면 자기 다리를 놓지 않는다. 이 절을 넣은 뒤 `flow_proof.mjs pad` 와 `manual` 이 그대로 통과하면 이어진 것이다.

### I-01 `src/core/input.js` `NAV_KEYS_CLASSIC`

왜: 두 방식이 함께 쓰는 표와, 새 방향이 있다는 표시.
시험: `flow_proof.mjs manual pad`, `controls_proof.mjs --quick`.

```js 지금
const NAV_KEYS_CLASSIC = Object.freeze({
```

```js 바꿈
/** 이동 · 정하기 · 뒤로 말고 화면이 골라 듣는 방향: 앞 · 뒤로 넘기기와 보조 기능 */
export const NAV_DIRS = Object.freeze(['prev', 'next', 'alt']);
const NAV_MORE = Object.freeze({ KeyQ: 'prev', PageUp: 'prev', KeyE: 'next', PageDown: 'next', Tab: 'alt' });
const NAV_KEYS_CLASSIC = Object.freeze({
  ...NAV_MORE,
```

### I-02 `src/core/input.js` `NAV_KEYS_FOOTBALL`

왜: 위와 같다.
시험: 위와 같다.

```js 지금
const NAV_KEYS_FOOTBALL = Object.freeze({
```

```js 바꿈
const NAV_KEYS_FOOTBALL = Object.freeze({
  ...NAV_MORE,
```

### I-03 `src/core/input.js` `PAD_NAV`

왜: 어깨 단추와 Y.
시험: `flow_proof.mjs pad`.

```js 지금
const PAD_NAV = { 12: 'up', 13: 'down', 14: 'left', 15: 'right', 0: 'ok', 1: 'back', 8: 'back', 9: 'pause' };
```

```js 바꿈
const PAD_NAV = { 12: 'up', 13: 'down', 14: 'left', 15: 'right', 0: 'ok', 1: 'back', 3: 'alt', 4: 'prev', 5: 'next', 8: 'back', 9: 'pause' };
```

### I-04 `src/core/input.js` `onKeyDown`

왜: 메뉴에서 Tab 이 브라우저의 초점을 옮기지 않게 한다. Ctrl · Alt · Cmd 와 함께 누른 것은 브라우저의 단축키이므로 건드리지 않는다.
시험: `flow_proof.mjs manual`.

```js 지금
    const dir = navKeys[ev.code];
    if (dir && (!ev.repeat || ['up', 'down', 'left', 'right'].includes(dir))) nav(dir);
```

```js 바꿈
    const dir = navKeys[ev.code];
    if (NAV_MORE[ev.code]) {
      if (ev.ctrlKey || ev.altKey || ev.metaKey) return;
      ev.preventDefault();
    }
    if (dir && (!ev.repeat || ['up', 'down', 'left', 'right'].includes(dir))) nav(dir);
```

## G. 일반 선수의 3D 몸

### 몸 에셋 (토막 없음)

담당: generic-body. 새 파일만 더했다. 지금 있는 파일에서 바꿀 것은 없다. `buildGeneric` 을 만드는 사람이 읽는 약속이다.

| 파일 | 무엇 |
|---|---|
| `assets/chars/generic.glb` | 조각 25개, 뼈 22개, 셰이프 키 `slim` · `big`. 텍스처는 없다. 298,376 B |
| `assets/chars/generic_uv.json` | 512×256 아틀라스의 칸, 번호 · 이름 · 문장 · 스폰서 자리, 눈 · 눈썹 · 코 · 입의 좌표, 조각 이름, 몸 너비 식 |
| `tools/blender/generic_player.py` | 둘을 다시 만든다(약 35초). `--out <폴더>` 는 다른 곳에, `--sheet <폴더>` 는 돌려 본 그림까지 |
| `tools/blender/generic_view/run.mjs` | 게임의 `loadGLB` · `Chars` · `Actor` 로 세워 재고 찍는다 |
| `tools/blender/generic_view/view.js` `buildBody` · `paint.js` `paint` | 합치기와 칠하기의 본보기. 게임은 읽지 않는다 |

지킬 것:

1. 조각은 `parts.field` 또는 `parts.keeper` + `parts.hair[look.hair]` + `parts.beard[look.beard]` + (있으면) `parts.headband`. **머리 조각은 꼭 하나를 쓴다.** 빡빡머리도 1번 조각이다. 정수리의 살은 어느 조각에나 가려지므로 잘라 두었고, 조각이 없으면 구멍이 보인다.
2. 몸 너비는 `build` < 1 이면 `slim` = (1 − build) / 0.14, > 1 이면 `big` = (build − 1) / 0.22. 위치와 법선을 함께 섞고 법선은 다시 길이 1 로 만든다. CPU 에서 한 번 섞어 메시 하나로 합치면 그리기 호출이 1(+ 외곽선 1)이다. 셰이프 키를 켠 채로 두면 조각마다 호출이 든다.
3. 정점 색 `COLOR_0` 은 옷 주름과 턱 밑의 그늘이고, 알파는 외곽선의 굵기(0 – 1)다. 눈 · 코 옆 · 입 · 수염 가장자리는 0 이고, 겨드랑이 · 턱선 · 오금 · 머리 가닥은 얇다. 소매와 바지의 안감은 1 로 둔다(0 이면 소매 끝의 띠 위로 선이 들쭉날쭉 올라온다). 재질에 `vertexColors: true` 가 있어야 하고, 투명도로 쓰지 않는다. 텍스처는 `canvasTexture`(flipY 없음)라서 JSON 의 px 자리에 그대로 그린다.
4. `mirrored: true` 인 칸은 좌우 몸이 나눠 쓴다. 글자와 숫자는 `areas` 의 자리(앞판 · 뒤판)에만 그린다.
5. 골키퍼의 긴 소매는 `arm` 칸을 옷 색으로 칠한 `gk_sleeves`, 장갑은 `glove` 칸의 `gk_gloves` 다.
6. 짧은 수염은 입 둘레의 `face` 칸에도 머리 색을 옅게 깔아야 살과 이어진다(`paint.js` 의 `beard === 1`).
7. 뼈의 이름 · 차례 · 자리는 `buildPlaceholder` 와 같다. 키는 지금처럼 `Actor` 의 배율(키 / 1.8)이 맡는다.

설계와 다른 점: 8.2 의 1,600 삼각형 대신 3,500 이하(가장 무거운 선수 3,370), 8.5 의 250 KB 대신 300 KB 이하, 텍스처는 256×128 대신 512×256. 텍스처 20장이면 GPU 에서 약 14 MB(밉맵 포함)다. 설계서 8.2 의 표를 이 값으로 고쳤다.

시험: `NODE_PATH=$(npm root -g) node tools/blender/generic_view/run.mjs` → `PASS`. 그림은 `.work/generic_body` 에 나온다.

### 경기에 세우기 · 초상 · 컷인 (토막)

담당: generic-code. 새 파일 셋이 일을 다 한다. 아래 토막은 그 파일을 부르는 자리뿐이다. **S-1 이 먼저 들어가 있어야 한다**(`def.ext` · `data.whoOf`). 문서의 차례대로 넣으면 그렇게 된다.

| 새 파일 | 무엇 |
|---|---|
| `src/gfx/chars/generic.js` | `generic.glb` 를 앱에 한 번 받아 두고, 선수마다 조각을 합쳐 메시 하나로 만든다. `buildGeneric` · `genericModel` · `genericKey` |
| `src/gfx/chars/generic_paint.js` | 512×256 캔버스 한 장에 살 · 얼굴 여섯 · 머리 · 수염 · 유니폼(무늬 넷) · 번호 · 이름 · 문장 · 축구화를 칠한다 |
| `src/gfx/portrait.js` | 경기의 그 몸을 경기의 렌더러로 화면 밖에 찍는다. 초상 256×256(12장까지), 컷인 512×512(8장까지), 커리어 화면의 큰 사진(12장까지) |

세 파일 모두 `ext` 를 가진 선수가 나올 때 `import()` 로 들어온다. 영웅만 나오는 경기는 이 파일들도, `generic.glb` 도 받지 않는다.
화면(`src/ui`)은 `src/gfx` 를 들일 수 없으므로 `ctx.portraits` 라는 문으로 부른다. `paint(canvas, def, team, then)` 은 찍어 둔 것이면 바로 그리고, 없으면 찍는 대로 덮어 그린 뒤 `then` 을 부른다. 커리어 화면의 큰 사진은 `still(def, 'bust' | 'body')` 이 구단의 첫째 옷으로 찍는다(12장까지). 부르는 자리는 G3 에 있다.

### G-01 `src/gfx/chars/actor.js` `buildModel`

왜: 일반 선수는 `generic.js` 의 몸으로 세운다. 파일이 없거나 만들다 실패하면 지금의 대역 인형으로 간다.
시험: `generic_shots.mjs` 의 몸 검사와, `generic.glb` 를 막은 경기(인형 열, 콘솔 오류 0).

```js 지금
  await loadLooks();
```

```js 바꿈
  if (hero && hero.ext && !opts.placeholder) {      // 일반 선수의 몸 (generic.js 는 여기서 처음 들어온다). 못 만들면 아래의 대역 인형
    try {
      const body = await (await import('./generic.js')).genericModel(hero, opts);
      if (body) return body;
    } catch (e) { warn('generic body failed - using placeholder: ' + (e && e.message ? e.message : e)); }
    reason = 'missing';
  }
  await loadLooks();
```

### G-02 `src/gfx/chars/actor.js` `constructor`

왜: 일반 선수의 몸은 대역 인형처럼 다룬다(`placeholder` 참: 밝기 들어올리기와 팀 색 물들임이 없다). 외곽선과 림 빛만 영웅 쪽에 맞추려면 둘을 가르는 표시가 있어야 한다.
시험: `generic_shots.mjs` 의 몸 검사(`actor.generic`).

```js 지금
    this.placeholder = built.placeholder;
```

```js 바꿈
    this.placeholder = built.placeholder;
    this.generic = !!built.generic;      // 일반 선수의 몸 (generic.js)
```

### G-03 `src/gfx/chars/actor.js` `_addOutline`

왜: 얼굴의 코와 귀가 영웅보다 단순해서 외곽선이 같은 굵기이면 가까운 화면에서 검은 금이 간다. 0.65 배로 얇게 하고, 눈 · 코 · 입 · 수염 가장자리에는 선을 긋지 않는다(정점 색의 알파가 선의 굵기다. G3-01 – G3-04).
시험: 다시 보기와 컷인의 가까운 그림, 머리를 −45 · 0 · +45도에서 본 그림.

```js 지금
    this.outline = addOutline(this.skinned, this.model, this.uniforms);
```

```js 바꿈
    this.outline = addOutline(this.skinned, this.model, this.uniforms, this.generic);
    if (this.generic) this.outline.material.userData.uThick.value *= 0.65;
```

### G-04 `src/gfx/chars/actor.js` `_lineColor`

왜: 외곽선을 영웅처럼 어두운 팀 색으로 한다. 인형의 검은 선은 옆에 선 영웅과 달라 보인다. 밝은 옷(노랑 · 하양)에서 선이 묻히지 않게 영웅보다 한 단 더 어둡게 한다.
시험: 영웅과 일반 선수가 함께 선 그림.

```js 지금
    if (!this.outline || this.placeholder || !this.teamColor) return;
    const c = this.outline.material.color.copy(this.teamColor).multiplyScalar(HERO_LOOK.line);
```

```js 바꿈
    if (!this.outline || (this.placeholder && !this.generic) || !this.teamColor) return;
    const c = this.outline.material.color.copy(this.teamColor).multiplyScalar(this.generic ? HERO_LOOK.line / 2 : HERO_LOOK.line);
```

### G-05 `src/gfx/chars/actor.js` `setLighting`

왜: 경기장의 하늘색 림 빛이 머리카락 옆을 파랗게 물들인다. 영웅처럼 흰빛 쪽으로 당기고, 칠한 그림이 이미 밝으므로 세기는 영웅의 절반으로 한다.
시험: 낮 · 밤 경기의 그림.

```js 지금
    if (!this.placeholder) {
      this.uniforms.uRimColor.value.lerp(new THREE.Color(1, 1, 1), HERO_LOOK.neutral);
      this.rimBase = HERO_LOOK.rim;
```

```js 바꿈
    if (!this.placeholder || this.generic) {
      this.uniforms.uRimColor.value.lerp(new THREE.Color(1, 1, 1), HERO_LOOK.neutral);
      this.rimBase = this.generic ? HERO_LOOK.rim / 2 : HERO_LOOK.rim;
```

### G-06 `src/gfx/chars.js` `Chars` 의 위

왜: `portrait.js` 를 늦게 들이는 문이다. HUD · VS · 결과 · 컷인이 `ctx.portraits` 로 쓴다.
시험: `generic_shots.mjs` 의 초상 검사, 영웅 경기의 받은 파일 목록에 `portrait.js` 가 없음.

```js 지금
export class Chars {
```

```js 바꿈
const FACE_WAIT_MS = 6000;             // 읽어 들이는 화면에서 초상 열 장을 기다리는 한도. 넘기면 그려 낸 초상으로 시작한다

/**
 * 일반 선수의 초상 · 컷인으로 가는 문 (ctx.portraits). portrait.js 는 `ext` 를 가진 선수를 처음 그릴 때에만 들어온다
 * paint(canvas, def, team, then): 찍어 둔 것이면 바로 그리고 참. 아니면 거짓을 주고, 찍는 대로 덮어 그린 뒤 then 을 한 번 부른다
 */
function portraitDoor(ctx) {
  let P = null, wait = null;
  const open = () => (wait = wait || import('./portrait.js').then((m) => (P = m.createPortraits(ctx)), () => null));
  return {
    open,
    paint(canvas, def, team, then) {
      if (P && P.paintNow(canvas, def, team)) return true;
      open().then((p) => p && p.paint(canvas, def, team)).then((done) => { if (done && then) then(); });
      return false;
    },
    cutNow: (def, special, team, mirror) => (P ? P.cutNow(def, special, team, mirror) : null),
    faceNow: (def, team) => (P ? P.faceNow(def, team) : null),
    still: (def, what, wanted) => open().then((p) => p && p.still(def, what, wanted)),     // 커리어 화면의 큰 사진 → { href, box } | null
    stillNow: (def, what) => (P ? P.stillNow(def, what) : null),
  };
}

export class Chars {
```

### G-07 `src/gfx/chars.js` `constructor`

왜: 문을 건다. VS 화면은 경기를 읽어 들이기 전에 뜨므로 `load` 에서 걸면 늦다. `?ph=1`(인형으로 보기)에서는 걸지 않는다.
시험: `generic_shots.mjs` 의 VS 초상.

```js 지금
    this.ctx = ctx;
```

```js 바꿈
    this.ctx = ctx;
    if (!this.forcePlaceholder()) ctx.portraits = portraitDoor(ctx);
```

### G-08 `src/gfx/chars.js` `load`

왜: 경기에 나갈 배우 열 명으로 초상과 컷인을 미리 찍는다. 차례는 초상 열 장(내 선수부터), 내 선수의 컷인, 다른 선수의 컷인이다(2026-12-27. 앞에는 컷인이 남은 초상보다 먼저라, 느린 기계에서 6초를 넘기면 HUD 에 글자가 남았다). 한도를 넘겨 늦게 찍힌 초상은 HUD 의 글자를 그 자리에서 바꾼다(`hud.js` `_faceCame`). `begin` 이 배우를 가져가면(`prepared` 가 비면) 멈추고, 못 찍은 컷인은 공이 멈춘 때마다 한 장씩 잇는다(`portrait.js` `rest`).
시험: `generic_shots.mjs`: 첫 HUD 에 3D 얼굴 열, 컷인에 3D 그림.

```js 지금
      this._evict();
```

```js 바꿈
      this._evict();
      const list = this.prepared, men = list.map((actor, i) => ({ actor, def: heroes[i], colors: kits[i < 5 ? 0 : 1], role: i % 5 === 0 ? 'GK' : 'FIELD', team: i < 5 ? 0 : 1 }));
      if (this.ctx.portraits && men.some((m) => m.actor && m.actor.generic)) {
        const P = await this.ctx.portraits.open();
        if (P) await Promise.race([P.warm(men, () => this.prepared === list), new Promise((r) => { setTimeout(r, FACE_WAIT_MS); })]);
      }
```

### G-09 `src/gfx/chars.js` `_acquire` 의 열쇠

왜: 몸의 질감에는 번호 · 이름 · 구단 문장이 칠해져 있다. 이적하거나 번호를 바꾸면 새로 만들어야 한다. 급히 만든 대역 인형(`_placeholderNow`)이 다음 경기에 다시 쓰이는 일도 막는다. 영웅의 열쇠는 그대로다.
시험: `generic_shots.mjs` 의 몸 다시 쓰기(같은 외형 · 바꾼 머리 · 바꾼 번호).

```js 지금
    const keyPh = this._poolKey(hero, colors, role, true), keyGlb
```

```js 바꿈
    const body = hero && hero.ext && !ph ? '|3d' + JSON.stringify([hero.no, hero.nameEn, hero.club, role === 'GK' ? colors.keeper : 0, ...(hero.gear ? [hero.gear] : [])]) : '';
    const keyPh = this._poolKey(hero, colors, role, true) + body, keyGlb
```

### G-10 `src/gfx/chars.js` `_acquire` 의 `buildModel`

왜: 몸의 파일을 게임의 자산 창고로 받는다(목록을 보고 없는 파일은 달라고 하지 않는다).
시험: `generic_shots.mjs` 의 못 찾은 파일 0.

```js 지금
      const built = await buildModel(hero, { placeholder: ph, colors,
```

```js 바꿈
      const built = await buildModel(hero, { placeholder: ph, assets: this.ctx.assets, colors,
```

### G-11 `src/gfx/chars.js` `createActor`

왜: 경기 밖에서 한 명씩 세우는 길도 같다.
시험: 뷰어에서 정의 객체로 `createActor`.

```js 지금
    const built = await buildModel(hero, { placeholder: !!opts.placeholder, colors,
```

```js 바꿈
    const built = await buildModel(hero, { placeholder: !!opts.placeholder, assets: this.ctx.assets, colors,
```

### G-12 `src/gfx/chars.js` `_evict`

왜: 리그의 상대는 경기마다 다르다. 세 경기 동안 들고 있으면 질감이 서른 장까지 쌓인다. 일반 선수는 이번 경기에 나오지 않으면 바로 치운다. 우리 팀의 몸은 그대로 다시 쓴다.
시험: `generic_shots.mjs --only memory` (상대가 바뀌는 네 경기).

```js 지금
      if (!e.busy && this.loads - e.used >= POOL_KEEP_LOADS) e.actor.dispose();
```

```js 바꿈
      if (!e.busy && this.loads - e.used >= (e.actor.generic ? 1 : POOL_KEEP_LOADS)) e.actor.dispose();
```

### G-13 `src/ui/hud.js` `_portrait`

왜: HUD 의 얼굴 칸. 그려 낸 초상이나 흉상 위에 3D 초상을 덮어 그린다. `Chars.load` 가 HUD 보다 먼저 끝나므로 첫 화면부터 나온다.
시험: `generic_shots.mjs` 의 HUD 얼굴 열.

```js 지금
      this.portraitCache.set(key, c);
```

```js 바꿈
      if (heroId.ext && this.ctx.portraits && !this.ctx.portraits.paint(c, heroId, team, () => this._faceCame(c))) c.hkLate = [];   // 일반 선수: 경기의 그 몸. 아직 못 찍었으면 글자를 두었다가 찍히는 대로 바꾼다
      this.portraitCache.set(key, c);
```

### G-14 `src/ui/portrait.js` `portraitEl`

왜: VS 의 열 얼굴과 주장, 결과 화면의 최우수 선수. 찍어 둔 것이 없으면(VS) 한 명씩 찍는 대로 바뀐다.
시험: `generic_shots.mjs` 의 VS · 결과.

```js 지금
  drawPortrait(c, hero, look.team, look.elementColor);
```

```js 바꿈
  drawPortrait(c, hero, look.team, look.elementColor);
  if (hero.ext && ctx.portraits) ctx.portraits.paint(c, look.hero, look.team);
```

### G-15 `src/ui/portrait.js` `portraitCanvas`

왜: 격돌 막대와 방어 카드의 얼굴.
시험: `generic_shots.mjs` 의 격돌.

```js 지금
  return c;
}

/**
 * → { el, generated }.
```

```js 바꿈
  if (look.hero && look.hero.ext && ctx.portraits) ctx.portraits.paint(c, look.hero, look.team);
  return c;
}

/**
 * → { el, generated }.
```

### G-16 `src/ui/cutin_art.js` `artNow`

왜: 공용 필살기의 컷인. 실루엣 대신 그 선수가 자기 유니폼을 입고 차는(막는 · 달리는) 그림이 나온다. 그 자세를 아직 못 찍었으면 초상을 크게 놓고, 초상도 없을 때에만 지금처럼 실루엣이다.
시험: `generic_shots.mjs` 의 컷인.

```js 지금
  return silhouetteArt(ctx, heroId, colors, mirror);
```

```js 바꿈
  const body = heroId && heroId.ext && ctx.portraits && ctx.portraits.cutNow(heroId, specialId, colors && { colors }, mirror);
  return body || silhouetteArt(ctx, heroId, colors, mirror);
```

### G-17 `src/ui/cutin_art.js` `warmSilhouette`

왜: 3D 그림이 있는 선수의 실루엣(700×630)을 열 장 그려 두지 않는다. 약 17 MB 를 아낀다.
시험: `generic_shots.mjs` 의 컷인(실루엣이 아님).

```js 지금
  if (!heroId) return false;
```

```js 바꿈
  if (!heroId || (heroId.ext && ctx.portraits && ctx.portraits.faceNow(heroId))) return false;
```

### G-18 `src/gfx/stage/director.js` `nameOf`

왜: 일반 선수는 `p.heroId` 가 null 이다. 전광판이 얼굴을 찾을 수 있게 정의 객체를 준다. 영웅은 지금처럼 id 다.
시험: `generic_shots.mjs` 의 전광판.

```js 지금
    return { name: n, heroId: p.heroId };
```

```js 바꿈
    return { name: n, heroId: whoOf(m, p) };
```

### G-19 `src/gfx/stage/jumbo.js` `portrait`

왜: 골과 선방의 둥근 판에 이름 첫 글자 대신 얼굴을 넣는다. `portrait.js` 는 이미 들어와 있으므로 `import()` 는 새로 받는 것이 없다.
시험: `generic_shots.mjs` 의 전광판.

```js 지금
  function portrait(id) {
```

```js 바꿈
  let faces = null;                     // portrait.js: 일반 선수의 찍어 둔 초상
  function portrait(id) {
    if (id && id.ext) {
      if (!faces) import('../portrait.js').then((f) => { faces = f; dirty = true; }, () => {});
      return faces && faces.faceNow(id);
    }
```

### G-20 `src/gfx/stage/jumbo.js` `import`

왜: G-21 이 쓴다.
시험: 위와 같다.

```js 지금
import { getHero } from '../../data/index.js';
```

```js 바꿈
import { getHero, whoOf } from '../../data/index.js';
```

### G-21 `src/gfx/stage/jumbo.js` `setMatch`

왜: 킥오프 때 얼굴의 문을 열어 둔다. 첫 골의 첫 장면부터 얼굴이 나온다.
시험: 위와 같다.

```js 지금
for (const p of m.players) portrait(p.heroId);
```

```js 바꿈
for (const p of m.players) portrait(p.heroId || whoOf(m, p));
```

### 넣은 뒤에 보는 것 (G)

`hookup_check.mjs --apply` 의 수는 지금 모두 **231** 이다(2026-12-23 에 V 절을 다시 써서 둘, M-11 · M-12 로 둘이 늘었다. G6 까지는 227. 아래 표들의 118 · 139 · 211 · 217 · 225 는 그때그때의 수다). 아래 값은 G3 앞(139개)에서 잰 것이고, 지금 값은 G3 과 G4 의 표에 있다.
`generic_shots.mjs` 는 이제 열 부분이다. 한 번에 다 돌리면 소프트웨어 렌더링으로 6 – 8분이 걸리므로 `--only vs,match` 처럼 나누어 돌린다.

| 무엇 | 명령 | 사본에서 잰 값 |
|---|---|---|
| 영웅 경기의 규칙이 그대로 | `playerdef_proof.mjs hash --n 24` 를 넣기 전과 뒤에 | `a3af733b` · `a4e521e9` 로 같다 (24판, 196,450틱) |
| 영웅 경기의 그림이 그대로 | 같은 씨앗 · 같은 틱의 그리기 호출과 삼각형 | 다섯 자리 모두 같다 (99 – 113회). 더 받는 파일 0개. 고친 일곱 파일이 길어진 만큼 원본 글자로 3.2 KB 늘었다(타이틀까지는 2.7 KB) |
| 몸의 값 | `generic_shots.mjs --only match` | 열 명 2,908 – 3,090 삼각형, 한 명에 메시 둘(몸 · 외곽선), 512×256 질감 한 장. 그림자까지 치면 한 명에 호출 셋 |
| 인형과 견준 시간 | `… --only perf` | 카메라 앞에 열 명: 네 번 재어 인형보다 1 – 9% 느리다 (마지막 값 595 ms 와 547 ms, 소프트웨어 렌더링). **기기에서는 재지 않았다** |
| 메모리 | `… --only memory` | 상대가 바뀌는 네 경기에서 도형 57 · 질감 37 · 셰이더 28 · 배우 10 으로 고정 |
| 몸 파일이 없을 때 | `… --only missing` | 인형 열로 돈다. 예외 0 |
| 그림 | `.work/generic/` 의 `vs` `hud` `cutin` `cutin_away` `goal` `jumbo` `replay` `result` `clash` `faces` `kits` `cuts` | 눈으로 연다 |

알아 둘 것:

- 바지의 허리춤은 `generic.js` 의 `tuck` 이 받아들일 때 2 cm 안으로 들인다. 골키퍼 준비 자세에서 바지가 윗옷의 등을 뚫고 나왔다. 몸 에셋을 다시 만들 때 원본에서 고치면 `tuck` 을 지운다.
- 살빛 1 – 3 은 표(`look_paint.js` 의 `SKIN`)보다 붉고 짙게 칠한다. 경기의 해와 톤 매핑이 잿빛으로 날리기 때문이다. 표는 그대로다.
- 외형 값에서 온 머리띠는 땋은 머리(10번)에 씌우지 않는다. 땋은 가닥이 띠를 덮어 고르지 않게 보인다.
- 컷인은 필살기를 가진 선수만 미리 찍는다(8장까지). 나머지는 지금처럼 실루엣이다.
- 커리어 화면은 G3 의 토막이 들어가면 3D 사진을 쓴다. 그려 낸 `bust()` 는 사진이 올 때까지 서 있고, 외형을 고르는 작은 칸과 빈 칸의 그림자에는 그대로 남는다.
- 8.6 의 장식 가운데 염색 셋(머리 색 8 – 10)과 축구화 6 – 11 은 `look_paint.js` 에 아직 색이 없어 기본 색으로 나온다.

<!-- generic-code 끝 -->

## G2. 동네 구장과 구경꾼 (V0 · V1)

담당: generic-venue. 새 파일이 일을 다 한다. 아래 토막 21개는 그 파일을 부르는 자리뿐이다. S-1 · U · G 와 겹치는 줄이 없어서 차례는 상관없다. U 의 '화면이 기다리는 다른 일' 에 적힌 **구경꾼 수**가 이것으로 풀린다.

| 새 파일 | 무엇 |
|---|---|
| `src/data/career/venues.js` | 구장 표. 줄 하나가 단계 하나다. `venueRow` · `crowdLoudness` · `soundOf` |
| `src/gfx/stage/venue.js` | `resolveVenue(context)` 는 맥락을 구장으로, `applyVenue(…)` 는 구장을 배치 · 바닥 · 사람 · 글씨로 바꾼다 |
| `assets/props/venue_*.glb` 21개 · `index.venue.json` | 소품. 구경꾼은 시험판 6 부터 경기장 관중과 같은 그림 사람이다(`src/gfx/stage/crowdpeople.js`, 그림은 `tools/crowd`) |
| `tools/blender/props_venue.py` | 위의 것을 다시 만든다. `--out <폴더>`, 소품 이름을 주면 그것만 |
| `tools/career/venue_check.mjs` | 시험. `--pure` `--sound` `--hero` `--shots` |

`context.venue` 가 없는 경기(대전 · 드림팀 · 대회 · 연습)는 `venue.js` 도 소품도 받지 않고, 바뀐 줄은 모두 지금 길로 간다.

어떻게 보이나:

- **V0 학교 운동장** (0–30명): 모래 섞인 맨땅, 삐뚤고 군데군데 지워진 석회 줄, 파이프 골대, 반쯤 묻은 타이어. 말한 수만큼만 사람이 선다. 둘셋씩 모여 서거나 긴 의자와 바닥에 앉는다. 가방, 자전거, 물통을 얹은 접이식 탁자, 손 글씨 현수막, 조회대, 철봉, 학교 건물.
- **V1 지역 구장** (80–300명): 고운 흙, 둘레 풀밭과 난간. 먼 쪽에만 네 줄짜리 낮은 관중석(100명부터 넷, 그 밑은 둘). 가게 광고판 둘, 점수와 시계가 따라가는 기둥 전광판, 천막.
- 둘 다 없는 것: 펜스의 LED 띠, 큰 화면, 불꽃 · 꽃가루 · 섬광 · 빛줄기, 장터 소품과 북. 늘 낮이다.

V2 – V7 을 더하는 법: `venues.js` 의 `VENUES` 에 줄을 더한다. 줄의 칸은 그 파일 머리에 모두 적혀 있다. 줄이 없는 단계는 `resolveVenue` 가 null 을 돌려줘 그 경기의 구장(`config.pitch`)이 그대로 나온다. V2 시민 운동장은 소품을 새로 만들지 않고 있는 것으로 지었다. 핫케이크 리그(T3)는 줄이 없고 `grass` 큰 경기장이다. 그려지는 관중은 그 경기장과 화질이 정하고('중간' 에서 2,367명) `context.venue.crowd` 의 말한 수(800 ~ 2,500)를 따라가지 않는다. 관중 소리도 큰 경기장의 것이다(`soundOf` 가 null). 말한 수는 화면의 글자에만 나온다. 새 소품은 `props_venue.py` 에 함수로 더한다. `show.director` 를 켜면 지금의 LED 띠 · 큰 화면 · 불꽃이 돌아오므로 V4 부터 그것을 쓰면 된다. 줄이 있는 구장의 밤 경기는 G2-13 이 막고 있다. 줄이 없는 T3 부터는 `litNight` 가 조명을 켠 저녁(`night: 'lit'`)을 고른다.

정한 것 (리드): 권역 리그의 구경꾼은 80–300명이다(`career_balance.js` 에 넣었다). 11.1 의 표는 만든 V1 대로 고쳤다. V2 는 아직 만들지 않는다. 아래 표의 150명 · 400명은 그 결정 앞에 잰 값이고, 새로 잰 값은 G5 에 있다.

넣은 뒤 할 일: 배포판은 소품 목록을 `assets/manifest.json` 에서 읽는다. `node tools/manifest.mjs` 를 한 번 돌린다. 개발 서버는 그때그때 만든다.

사람을 그리는 수: 40명까지는 어느 품질에서나 말한 수와 같다. 그 위로는 mid · high · ultra 가 말한 수대로, low 는 65% 다(400명이면 260명).

잰 것 (다른 토막 118개와 이 토막을 모두 넣은 사본):

| 명령 | 결과 |
|---|---|
| `hookup_check.mjs --apply` | 139개 넣음, 어긋남 0. G2 만 따로 넣어도 21개 모두 들어간다 |
| `venue_check.mjs --pure` | 15 통과. 같은 맥락이면 같은 사람. V0 은 0 – 30명 열 가지, V1 은 0 – 400명 열 가지로 여섯 라운드씩, 모두 말한 수만큼 선다 |
| `venue_check.mjs --hero --against <넣기 전>` | 16 통과. 여덟 경기장 × high · low 의 지문(정점 · 자리 · 색 · 바닥 그림의 점)이 넣기 전과 같다. V0 과 V1 을 먼저 지은 뒤에 쟀다 |
| `stadium_check.mjs --fit --mood` | 넣기 전후 모두 0 fail. 분위기 지문 셋이 같다 |
| `stadium_check.mjs --lab --tiers high --pitches dirt,grass` | 넣기 전후의 수가 같다: 흙 60 dc · 59,332 삼각형(가장 많을 때 65,046), 잔디 71 dc · 92,777(95,736) |
| `venue_check.mjs --sound` | 4 통과. 관중 소리 0명 0, 12명 0.12, 30명 0.19, 150명 0.34, 400명 0.45. 영웅 경기의 흙 구장은 0.70 그대로 |
| `venue_check.mjs --shots` | V0 0 · 12 · 30명, V1 150 · 400명. 말한 수 = 그린 수, 콘솔 오류 0 |
| `check.mjs` | 넣기 전후 모두 FAIL 0. G2 만 넣으면 타이틀까지 2,640 바이트가 는다. 토막을 모두 넣으면 타이틀 예산의 여유가 60.8 KB 에서 51.2 KB 로 줄어 WARN 이 하나 늘어난다 |

경기장의 몫(그리기 / 삼각형, 괄호는 8.1 의 한도):

| 구장 | low (48 / 62,000) | mid (80 / 115,000) | high (96 / 155,000) |
|---|---|---|---|
| V0 0명 | – | – | 39 / 33,963 |
| V0 30명 | 29 / 41,269 | – | 48 / 83,133 |
| V1 150명 | – | – | 50 / 121,242 |
| V1 400명 | 29 / 59,616 | 30 / 81,466 | 52 / 116,134 |

하지 않은 것: V2 – V7 의 줄, 밤 경기, 새소리 · 호루라기 · 가족 응원 소리(11.1 의 소리 칸), 실제 태블릿에서 잰 초당 화면 수. `stadium_check` 의 `--match` · `--alloc` 과 나머지 여섯 경기장의 `--lab` 은 돌리지 않았고 그 자리는 지문으로 견줬다.

### G2-01 `src/gfx/stage/arena.js` `buildArena`

왜: 도전 모드의 구장(`venue`)을 받는다. 없으면 null 이고 아래의 모든 토막이 지금 길로 간다.
시험: `venue_check.mjs --hero`.

```js 지금
export async function buildArena({ pitch, catalog, layouts, quality, night = false, assets = null, text = null, mood: moodIn = null }) {
```

```js 바꿈
export async function buildArena({ pitch, catalog, layouts, quality, night = false, assets = null, text = null, mood: moodIn = null, venue = null }) {
  // 도전 모드의 구장 (CAREER_SPEC 11장): 색 · 배치 · 소품 목록 · 관중을 바꾼다. 영웅 경기는 venue 가 null 이라 받지도 않는다 (R11)
  const dress = venue ? await (await import('./venue.js')).applyVenue({ venue, pitch, catalog, quality, assets }) : null;
  if (dress) { pitch = dress.pitch; catalog = dress.catalog; }
```

### G2-02 `src/gfx/stage/arena.js` `layout`

왜: 구장의 배치에는 펜스 띠 · 장터 소품 · 큰 관중석 · 전광판이 없다. V0 · V1 에서 사라져야 할 것은 여기서 모두 빠진다. LED 띠는 펜스가 놓여야 생기고, 큰 화면은 전광판이 놓여야 생긴다.
시험: `venue_check.mjs --shots` 의 `gone`.

```js 지금
  const layout = layoutFor(pitch, layouts, catalog);
```

```js 바꿈
  const layout = dress ? { entries: dress.entries, source: 'venue' } : layoutFor(pitch, layouts, catalog);
```

### G2-03 `src/gfx/stage/arena.js` `crowd`

왜: 관중의 수. 구장이 있으면 `intent.context.venue.crowd` 만큼 세운다. 없으면 지금의 `buildCrowd` 와 `crowdDensity` 그대로다.
시험: `venue_check.mjs --shots` 의 `count`.

```js 지금
  const crowd = pitch.look.crowd && props.anchors.stand.length
```

```js 바꿈
  const crowd = dress ? await dress.people({ mood }) : (pitch.look.crowd || stands) && props.anchors.stand.length
```

### G2-04 `src/gfx/stage/arena.js` `cfx`

왜: 꽃가루 · 홍염 · 사진 섬광은 동네 구장에 없다.
시험: `venue_check.mjs --shots` 의 `gone`.

```js 지금
  try { cfx = (await import('./crowdfx.js')).buildCrowdFx({ crowd, quality, pitch, mood }); } catch (e) { cfx = null; }
```

```js 바꿈
  if (!dress || dress.show.crowdfx) try { cfx = (await import('./crowdfx.js')).buildCrowdFx({ crowd, quality, pitch, mood }); } catch (e) { cfx = null; }
```

### G2-05 `src/gfx/stage/arena.js` `dir`

왜: 불꽃놀이 · LED 띠 · 큰 화면의 연출자를 짓지 않는다. `dir` 이 null 인 길은 이미 있다(연출자가 실패했을 때).
시험: `venue_check.mjs --shots` 의 `gone`.

```js 지금
  try { dir = (await import('./director.js')).buildDirector({ pitch, quality, night, show, props, crowd, board, text, assets }); } catch (e)
```

```js 바꿈
  if (!dress || dress.show.director) try { dir = (await import('./director.js')).buildDirector({ pitch, quality, night, show, props, crowd, board, text, assets }); } catch (e)
```

### G2-06 `src/gfx/stage/arena.js` `root.add`

왜: 석회 줄, 파이프 골대, 발밑 그늘, 현수막 · 가게 광고판 · 기둥 전광판을 붙인다. `root` 아래라 `disposeObject(root)` 가 함께 치운다.
시험: `venue_check.mjs --shots`.

```js 지금
  if (dir) root.add(dir.group);
```

```js 바꿈
  if (dir) root.add(dir.group);
  if (dress) { await dress.dress({ ground, goals, crowd }); root.add(dress.group); }
```

### G2-07 `src/gfx/stage/arena.js` `key`

왜: `Stage._trimCache` 와 `_rebuildForQuality` 는 `arena.key` 를 캐시 열쇠와 견준다. 두 열쇠를 같게 둔다(G2-10). `venue` 는 품질이 바뀌어 다시 지을 때 쓴다(G2-11).
시험: `venue_check.mjs --shots` 의 `rebuild`.

```js 지금
    key: pitch.id + (night ? ':night' : ''),
    pitch, night, root, stats,
```

```js 바꿈
    key: pitch.id + (night ? (night === 'lit' ? ':lit' : ':night') : '') + (venue ? ':' + venue.key : ''),
    venue, pitch, night, root, stats,
```

### G2-08 `src/gfx/stage/arena.js` `sync`

왜: V1 의 기둥 전광판이 점수와 시계를 따라간다. 바뀐 때만 다시 그린다.
시험: `venue_check.mjs --shots` 의 V1 그림.

```js 지금
      board.sync(match);
      hazards.sync(match, time);
```

```js 바꿈
      board.sync(match);
      if (dress) dress.sync(match);
      hazards.sync(match, time);
```

### G2-09 `src/gfx/stage/arena.js` `onEvent`

왜: 골 폭죽 · 화면 번쩍임 · 킥오프 빛줄기는 동네 구장에 없다. 새와 낙엽과 필살기의 빛은 남는다.
시험: `venue_check.mjs --shots` 의 골 장면.

```js 지금
if (cfx) cfx.onEvent(ev, match); if (show) show.onEvent(ev, match);
```

```js 바꿈
if (cfx) cfx.onEvent(ev, match); if (show && !(dress && dress.mutes(ev))) show.onEvent(ev, match);
```

### G2-10 `src/gfx/stage.js` `_arenaFor`

왜: 구장은 구장 id 로 캐시한다. 구단과 사람 수가 다르면 다른 구장이므로 열쇠에 넣는다. 없으면 열쇠가 지금과 같다.
시험: `venue_check.mjs --shots` 의 `cache`.

```js 지금
  _arenaFor(pitch, night = false, mood = null) {
    const key = pitch.id + (night ? ':night' : '');
```

```js 바꿈
  _arenaFor(pitch, night = false, mood = null, venue = null) {
    const key = pitch.id + (night ? (night === 'lit' ? ':lit' : ':night') : '') + (venue ? ':' + venue.key : '');
```

### G2-11 `src/gfx/stage.js` `_arenaFor` 의 `buildArena`

왜: G2-10 의 구장을 넘긴다.
시험: `venue_check.mjs --shots`.

```js 지금
night, assets: this.ctx.assets, text: this._text, mood }));
```

```js 바꿈
night, assets: this.ctx.assets, text: this._text, mood, venue }));
```

### G2-12 `src/gfx/stage.js` `_rebuildForQuality`

왜: 경기 가운데 품질이 바뀌면 같은 구장으로 다시 짓는다.
시험: `venue_check.mjs --shots` 의 `rebuild`.

```js 지금
      this._arenaFor(pitch, night, keep.crowdMood).then((a) => {
```

```js 바꿈
      this._arenaFor(pitch, night, keep.crowdMood, keep.venue).then((a) => {
```

### G2-13 `src/gfx/stage.js` `load`

왜: 경기의 맥락에서 구장을 정한다. 구장이 있는 경기만 `venue.js` 를 받는다. 동네 구장에는 조명이 없으므로 늘 낮이다. 밤 경기는 조명이 있는 단계(V3 부터)의 줄이 생길 때 연다.
시험: `venue_check.mjs --shots`, `check.mjs`(타이틀까지의 바이트).

```js 지금
      const pitch = this._pitchOf(info);
      this._loaded = await this._arenaFor(pitch, this.night);
```

```js 바꿈
      const pitch = this._pitchOf(info);
      const venue = info && info.context && info.context.venue ? (await import('./stage/venue.js')).resolveVenue(info.context) : null;
      this._loaded = await this._arenaFor(pitch, venue ? false : this.night, null, venue);
```

### G2-14 `src/scenes/match.js` `simDriver` 의 `info`

왜: `Stage.load` 와 `Audio.load` 는 의도를 보지 못한다. 맥락을 함께 준다. 영웅 경기의 맥락에는 `venue` 가 없다.
시험: `venue_check.mjs --shots`.

```js 지금
    info() { return infoOf(match, ctx.data); },
```

```js 바꿈
    info() { return { ...infoOf(match, ctx.data), context: intent.context || null }; },
```

### G2-15 `src/audio/crowd.js` `constructor`

왜: 관중 반응 소리(환호 · 탄식 · 박수)의 크기도 사람 수를 따라간다. `level` 이 1 이면 받은 값을 그대로 넘긴다.
시험: `venue_check.mjs --sound`.

```js 지금
    this.play = opts.play || (() => null);
```

```js 바꿈
    const play = opts.play || (() => null);
    this.level = 1;          // 도전 모드 구장의 함성 크기 0…1 (data/career/venues.js crowdLoudness). 영웅 경기는 1
    this.few = 0;            // 웅성거림을 깔기에는 적은 사람 수
    this.play = (name, o) => play(name, this.level === 1 ? o : { ...o, gain: ((o && o.gain) ?? 1) * this.level });
```

### G2-16 `src/audio/crowd.js` `setPitch`

왜: 화면이 말한 구경꾼 수로 관중 바닥의 크기를 정한다. 0명이면 관중 소리가 없고, 마흔 명이 안 되면 웅성거림 대신 몇 사람의 박수만 낸다. 장터의 북과 징도 치지 않는다.
시험: `venue_check.mjs --sound`.

```js 지금
  setPitch(pitch) {
    this.pitchId = pitch ? pitch.id : null;
    this.flavor = pitch ? flavorOf(pitch) : { ...FLAVOR_DEFAULT, crowd: 0 };
    this.ambience(pitch ? pitch.ambience : null);
    this._setBed(this.crowdOn);
```

```js 바꿈
  setPitch(pitch, sound = null) {
    this.pitchId = pitch ? pitch.id : null;
    this.flavor = pitch ? flavorOf(pitch) : { ...FLAVOR_DEFAULT, crowd: 0 };
    const at = pitch && sound ? sound : null;     // 도전 모드의 구장 { n, loud, bed, beat }
    this.level = at ? at.loud : 1;
    this.few = at && at.n < at.bed ? at.n : 0;
    this.hands = at && at.hands;
    if (at) { this.flavor.crowd *= at.loud; if (!at.beat) this.flavor.beat = null; }
    this.ambience(pitch ? pitch.ambience : null);
    if (at && this._bed) this._setBed(false);     // 바닥의 처음 크기는 지을 때 정해진다
    this._setBed(this.crowdOn && !this.few);
```

### G2-17 `src/audio/crowd.js` `react`

왜: 구경꾼이 마흔 명이 안 되면 사람마다 자기 박자로 치는 박수를 낸다. 박수는 새 파일 `src/audio/crowd_few.js` 에 있고 G2-19 가 구경꾼 수와 함께 넘긴다.
시험: `venue_check.mjs --sound`.

```js 지금
    if (!this.crowdOn) return this._alt(kind, level);
    const now = this.ac.currentTime;
```

```js 바꿈
    if (!this.crowdOn) return this._alt(kind, level);
    const now = this.ac.currentTime;
    if (this.few && this.hands) this.hands(this.ac, this.out, now, kind, this.few);
```

### G2-18 `src/audio/crowd.js` `_clap`

왜: 막판의 박자 박수도 사람 수만큼만 크다.
시험: `venue_check.mjs --sound`.

```js 지금
  _clap(t, v) {
```

```js 바꿈
  _clap(t, v) {
    if (this.level !== 1) v *= Math.min(1, this.level * 1.6);
```

### G2-19 `src/audio/index.js` `load`

왜: 경기의 맥락에서 관중 수를 읽어 둔다. 영웅 경기에서는 null 로 돌아간다.
시험: `venue_check.mjs --sound`.

```js 지금
    await loadMatchAudio();
    const assets = this.ctx.assets;
```

```js 바꿈
    await loadMatchAudio();
    this._want.sound = info && info.context && info.context.venue ? (await import('./crowd_few.js')).soundFor(info.context) : null;

```

### G2-20 `src/audio/index.js` `begin`

왜: 구경꾼 수를 관중 소리에 넘긴다.
시험: `venue_check.mjs --sound`.

```js 지금
    if (this._ready) this.crowd.setPitch(pitch);
```

```js 바꿈
    if (this._ready) this.crowd.setPitch(pitch, this._want.sound);
```

### G2-21 `src/audio/index.js` `_applyWants`

왜: 소리는 첫 손길 뒤에야 열린다. 그 길에도 같은 수를 넘긴다.
시험: `venue_check.mjs --sound`.

```js 지금
    if (w.pitch) this.crowd.setPitch(w.pitch);
```

```js 바꿈
    if (w.pitch) this.crowd.setPitch(w.pitch, w.sound);
```

<!-- generic-venue 끝 -->

<!-- generic-fix 시작 -->

## G3. 검수에서 나온 것 고치기 (GR-01 – GR-11)

담당: generic-fix. G 와 G2 다음에 넣는다. G-03 · G-06 · G-08 · G-09 의 '바꿈' 도 함께 고쳤으니 그 위에서 맞는다. 토막 73개.

| 검수 | 무엇이 바뀌나 | 토막 |
|---|---|---|
| GR-01 | 구단끼리는 윗옷이 0.21 보다 가까우면 원정이 둘째 옷을 입는다. 고리 · 미니맵 · HUD · VS 가 같은 색을 쓴다 | 옷 색 |
| GR-02 | 일반 골키퍼는 두 필드 윗옷과 상대 골키퍼에서 모두 먼 제 색을 입는다 | 옷 색 |
| GR-03 | 머리 열두 가지가 모두 나온다. 한 팀에 같은 머리 모양과 색이 둘 없다. 만들기 화면에서도 열두 가지를 고른다 | 머리 열둘 |
| GR-07 | 커리어 화면의 흉상과 온몸이 경기의 그 3D 몸이다. 그려 낸 얼굴과 고르는 칸의 살빛도 3D 에 맞췄다 | 커리어 화면의 사진, `SKIN_DRAWN` |
| GR-08 | 얼굴에 외곽선이 비치지 않는다 | 외곽선 |
| GR-10 | 컷인을 내 선수부터 찍고, 못 찍은 것은 경기가 쉬는 때에 잇는다 | G-06 · G-08 의 `portrait.js` |

GR-04 · GR-05 · GR-06 · GR-09 · GR-11 은 몸과 칠에서 고쳤으므로(`generic_player*.py`, `generic_paint.js`, `generic.js`) 토막이 없다.

### G3-01 `src/gfx/chars/outline.js` `makeOutlineMaterial`

왜: 일반 선수의 몸은 정점 색의 알파에 선의 굵기(0 – 1)를 담았다. 눈 · 코 옆 · 입 · 콧수염은 0 이라서 얼굴에 선이 비치지 않는다. 영웅은 셋째 값을 주지 않으므로 셰이더 글까지 그대로다.
시험: `generic_shots.mjs --only sheet` 와 머리를 −45 · 0 · +45도에서 본 그림, 영웅 경기의 화면이 넣기 전과 같음.

```js 지금
export function makeOutlineMaterial(thickLocal, uniforms) {
```

```js 바꿈
export function makeOutlineMaterial(thickLocal, uniforms, byAlpha = false) {      // byAlpha: 정점 색의 알파가 선의 굵기다 (일반 선수의 몸)
```

### G3-02 `src/gfx/chars/outline.js` `makeOutlineMaterial` 의 셰이더

왜: 위와 같다.
시험: `generic_shots.mjs --only sheet` 와 머리를 −45 · 0 · +45도에서 본 그림, 영웅 경기의 화면이 넣기 전과 같음.

```js 지금
    shader.vertexShader = 'uniform float uThick;\n' + shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = vec3( position ) + normalize( normal ) * uThick;')
```

```js 바꿈
    shader.vertexShader = 'uniform float uThick;\n' + (byAlpha ? 'attribute vec4 color;\n' : '') + shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = vec3( position ) + normalize( normal ) * uThick' + (byAlpha ? ' * color.a;' : ';'))
```

### G3-03 `src/gfx/chars/outline.js` `makeOutlineMaterial` 의 열쇠

왜: 두 셰이더가 한 프로그램으로 묶이지 않게 한다.
시험: `generic_shots.mjs --only sheet` 와 머리를 −45 · 0 · +45도에서 본 그림, 영웅 경기의 화면이 넣기 전과 같음.

```js 지금
  mat.customProgramCacheKey = () => PROGRAM_KEY + '-outline';
```

```js 바꿈
  mat.customProgramCacheKey = () => PROGRAM_KEY + (byAlpha ? '-outline-a' : '-outline');
```

### G3-04 `src/gfx/chars/outline.js` `addOutline`

왜: G-03 이 넷째 값을 준다.
시험: `generic_shots.mjs --only sheet` 와 머리를 −45 · 0 · +45도에서 본 그림, 영웅 경기의 화면이 넣기 전과 같음.

```js 지금
export function addOutline(skinned, model, uniforms) {
  const s = localToModelScale(skinned, model);
  const mat = makeOutlineMaterial(OUTLINE_THICK / s, uniforms);
```

```js 바꿈
export function addOutline(skinned, model, uniforms, byAlpha = false) {
  const s = localToModelScale(skinned, model);
  const mat = makeOutlineMaterial(OUTLINE_THICK / s, uniforms, byAlpha);
```

### G3-05 `src/data/index.js` `KIT_DARK`

왜: 일반 구단끼리의 자와 골키퍼 색. 옛 자(0.16)로는 주말전사(#FF7043)와 통닭(#D84315)이 0.170 으로 빠져나가 두 팀이 같은 옷을 입는다. 골키퍼는 늘 구단의 둘째 색을 입어서 상대 필드의 윗옷과 같아질 수 있었다.
시험: `node tools/career/kit_check.mjs` (구단 쌍 모두, 홈과 원정 두 차례).

```js 지금
const KIT_DARK = '#20242C';
```

```js 바꿈
const KIT_DARK = '#20242C';
const CLUB_MIN_DIST = 0.21;             // 일반 구단끼리의 윗옷. 영웅 팀이 낀 경기는 위의 값이다
```

### G3-06 `src/data/index.js` `resolveKits`

왜: 자를 고른다.
시험: `node tools/career/kit_check.mjs` (구단 쌍 모두, 홈과 원정 두 차례).

```js 지금
export function resolveKits(home, away) {
  const h = { ...home.colors };
  let a = { ...away.colors };
  if (kitDistance(h.primary, a.primary) < KIT_MIN_DIST) {
    a = { ...a, primary: a.secondary, secondary: a.primary };
    if (kitDistance(h.primary, a.primary) < KIT_MIN_DIST) {
```

```js 바꿈
export function resolveKits(home, away) {
  const h = { ...home.colors };
  let a = { ...away.colors };
  const min = isClub(home) && isClub(away) ? CLUB_MIN_DIST : KIT_MIN_DIST;
  if (kitDistance(h.primary, a.primary) < min) {
    a = { ...a, primary: a.secondary, secondary: a.primary };
    if (kitDistance(h.primary, a.primary) < min) {
```

### G3-07 `src/data/index.js` `resolveKits` 의 끝

왜: 일반 골키퍼의 색을 옷과 함께 돌려준다(`colors.keeper`). 몸 · 초상 · HUD 가 모두 이 값을 쓴다. 영웅 골키퍼에게는 칸이 생기지 않는다.
시험: `node tools/career/kit_check.mjs` (구단 쌍 모두, 홈과 원정 두 차례).

```js 지금
  return [Object.freeze(h), Object.freeze(a)];
}
```

```js 바꿈
  const plain = (t) => !!t.slots && !!t.slots[0].def && t.slots[0].def.kind !== 'hero';      // 일반 골키퍼인가
  if (plain(home)) h.keeper = keeperColor(home.id, [h.primary, a.primary], [h.secondary, a.secondary]);
  if (plain(away)) a.keeper = keeperColor(away.id, [h.primary, a.primary, h.keeper], [h.secondary, a.secondary]);
  return [Object.freeze(h), Object.freeze(a)];
}
const isClub = (t) => !!t.slots && t.slots.some((s) => s.def && s.def.club);

/** 일반 골키퍼의 옷 (playerdef.js 의 keeperColor. 일반 선수가 있는 경기에는 늘 들어와 있다) */
export function keeperColor(clubId, avoid, trims) { return keeper ? keeper(clubId, avoid, trims) : null; }
```

### G3-73 `src/data/playerdef.js` `linkSpecials` 의 자리

왜: 골키퍼의 색을 고르는 일은 일반 선수가 있는 경기에만 필요하다. `index.js` 는 타이틀까지의 길에 있으므로 여기에 두고 걸어 준다.
시험: `node tools/career/kit_check.mjs`.

```js 지금
if (typeof DATA.linkSpecials === 'function') DATA.linkSpecials(commonSpecial);
```

```js 바꿈
if (typeof DATA.linkSpecials === 'function') DATA.linkSpecials(commonSpecial, keeperColor);

const KEEPER_MIN_DIST = 0.22;           // 일반 골키퍼의 옷: 두 필드 윗옷 · 상대 골키퍼와 이만큼은 멀다
const KEEPER_COLORS = ['#B4DC3A', '#8E56CC', '#E8488A', '#12B5C4', '#20242C'];

/** 일반 골키퍼의 옷: avoid 의 색 모두와 먼 첫 색. 될 수 있으면 두 팀의 둘째 색(trims)과도 멀다. 구단마다 고르기 시작하는 자리가 달라서 제 색이 있다 */
export function keeperColor(clubId, avoid, trims = []) {
  const n = KEEPER_COLORS.length;
  let at = 0;
  for (const ch of String(clubId)) at = (at * 7 + ch.charCodeAt(0)) % n;
  const list = KEEPER_COLORS.map((_, i) => KEEPER_COLORS[(at + i) % n]);
  const gap = (c, from = avoid) => Math.min(9, ...from.filter(Boolean).map((o) => DATA.kitDistance(c, o)));
  const far = list.filter((c) => gap(c) >= KEEPER_MIN_DIST);
  return far.find((c) => gap(c, trims) >= 0.16) || far[0] || list.reduce((x, y) => (gap(y) > gap(x) ? y : x));
}
```

### G3-08 `src/sim/match.js` `makeTeam`

왜: 경기 상태의 팀 색에 골키퍼 색을 싣는다. 그림과 HUD 는 `match.teams[i].colors` 를 읽는다. 영웅 팀에는 칸이 생기지 않으므로 상태와 해시가 그대로다.
시험: `playerdef_proof.mjs hash` 가 넣기 전과 같음.

```js 지금
    colors: { primary: colors.primary, secondary: colors.secondary, accent: colors.accent },
```

```js 바꿈
    colors: { primary: colors.primary, secondary: colors.secondary, accent: colors.accent, ...(colors.keeper ? { keeper: colors.keeper } : null) },
```

### G3-09 `src/gfx/chars/placeholder.js` `kitColors`

왜: 몸 파일이 없을 때 서는 대역 인형의 골키퍼도 같은 색을 입는다.
시험: `generic_shots.mjs --only missing`.

```js 지금
  return slotRole === 'GK' ? { primary: c.secondary, secondary: c.primary, accent: c.accent } : c;
```

```js 바꿈
  if (slotRole === 'GK' && c.keeper) return { primary: c.keeper, secondary: kitDistance(c.keeper, '#20242C') < 0.1 ? '#A3ABB6' : '#20242C', accent: c.accent };
  return slotRole === 'GK' ? { primary: c.secondary, secondary: c.primary, accent: c.accent } : c;
```

### G3-10 `src/ui/screens/vs.js` `sideOf` 의 아래

왜: VS 와 로딩 화면이 경기에서 실제로 입는 옷을 보인다. 지금은 늘 첫째 옷이라서, 원정이 둘째 옷으로 갈아입는 경기에서는 VS 의 얼굴과 경기의 선수가 다른 옷이다. 영웅 팀이 낀 경기는 그대로다.
시험: `generic_shots.mjs --only vs`, 주말전사 대 통닭의 VS 그림.

```js 지금
export default function vs(
```

```js 바꿈
/** 경기 설정의 [홈, 원정]. 구단끼리면 경기에서 실제로 입는 옷으로 */
export function sidesOf(data, cfg) {
  const two = [cfg.home, cfg.away].map((s) => sideOf(data, s));
  if (two.every((x) => x.lineup.some((m) => m && m.club))) {
    try { data.resolveKits(data.resolveTeam(cfg.home), data.resolveTeam(cfg.away)).forEach((c, i) => { two[i].colors = c; }); } catch { /* 첫째 옷 그대로 */ }
  }
  return two;
}

export default function vs(
```

### G3-11 `src/ui/screens/bodies.js` `vsScreen`

왜: 위의 것을 쓴다.
시험: 위와 같다.

```js 지금
  const home = sideOf(data, cfg.home);
  const away = sideOf(data, cfg.away);
```

```js 바꿈
  const [home, away] = sidesOf(data, cfg);
```

### G3-12 `src/ui/screens/bodies.js` `import`

왜: 위와 같다.
시험: 위와 같다.

```js 지금
import { sideOf } from './vs.js';
```

```js 바꿈
import { sidesOf } from './vs.js';
```

### G3-13 `src/ui/screens/loading.js` `import`

왜: 위와 같다.
시험: 위와 같다.

```js 지금
import { sideOf } from './vs.js';
```

```js 바꿈
import { sidesOf } from './vs.js';
```

### G3-14 `src/ui/screens/loading.js` `build` 의 두 팀

왜: 위와 같다.
시험: 위와 같다.

```js 지금
    for (const [i, side] of [cfg.home, cfg.away].entries()) {
      const info = sideOf(data, side);
```

```js 바꿈
    const sides = sidesOf(data, cfg);
    for (const [i, side] of [cfg.home, cfg.away].entries()) {
      const info = sides[i];
```

### G3-15 `src/data/career/career_balance.js` `create.look`

왜: 만들기에서 머리 열두 가지를 모두 고를 수 있다. 3D 조각은 이미 열둘이다.
시험: `career_proof.mjs`, 만들기 화면의 그림.

```js 지금
    look: { skin: [1, 5], hair: 6, hairCol: 8,
```

```js 바꿈
    look: { skin: [1, 5], hair: 12, hairCol: 8,
```

### G3-16 `src/data/career/career_balance.js` `gen.look.hair`

왜: 일반 선수도 열두 가지에서 뽑는다. 어느 칸도 0 이 아니다.
시험: `node tools/career/gen_proof.mjs` (머리 열두 가지가 모두 2% 이상, 한 팀에 같은 머리 모양과 색이 둘 없음).

```js 지금
hair: [34, 10, 24, 8, 12, 12],
```

```js 바꿈
hair: [16, 8, 12, 6, 8, 8, 7, 6, 8, 8, 6, 7],
```

### G3-17 `src/career/gen.js` `genPlayer`

왜: 한 팀에 머리 모양과 머리 색이 모두 같은 둘이 없게 한다. 난수는 더 뽑지 않으므로 이름 · 키 · 번호 · 능력치는 그대로다.
시험: `node tools/career/gen_proof.mjs` (머리 열두 가지가 모두 2% 이상, 한 팀에 같은 머리 모양과 색이 둘 없음).

```js 지금
  const look = genLook(r);
  const H = G.height;
```

```js 바꿈
  const look = genLook(r);
  if (taken && taken.hairs) {                   // 같은 팀의 앞 선수와 머리 모양 · 색이 모두 같으면 다음 모양으로 (난수는 더 뽑지 않는다)
    const key = () => look.hair + '.' + look.hairCol;
    for (let i = 0; i < L.hair.length && taken.hairs.has(key()); i++) look.hair = (look.hair + 5) % L.hair.length;
    taken.hairs.add(key());
  }
  const H = G.height;
```

### G3-18 `src/career/gen.js` `squadOf`

왜: 위와 같다.
시험: `node tools/career/gen_proof.mjs` (머리 열두 가지가 모두 2% 이상, 한 팀에 같은 머리 모양과 색이 둘 없음).

```js 지금
  const taken = { names: new Set(state.me ? [state.me.name] : []), nos: new Set() };
```

```js 바꿈
  const taken = { names: new Set(state.me ? [state.me.name] : []), nos: new Set(), hairs: new Set() };
```

### G3-19 `tools/career/gen_proof.mjs` `hair`

왜: 시험이 여섯 가지를 바라고 있었다.
시험: `gen_proof.mjs` 스스로.

```js 지금
ok(Object.keys(look.hair).length === 6 &&
```

```js 바꿈
ok(Object.keys(look.hair).length === 12 &&
```

### G3-20 `src/data/career/text_career.js` `career.look.hair`

왜: 새 여섯 가지의 이름.
시험: 만들기 화면의 그림.

```js 지금
'career.look.hair.4': '뾰족 세운 머리', 'career.look.hair.5': '바가지 머리',
```

```js 바꿈
'career.look.hair.4': '뾰족 세운 머리', 'career.look.hair.5': '바가지 머리',
  'career.look.hair.6': '묶은 머리', 'career.look.hair.7': '올림 머리', 'career.look.hair.8': '긴 머리', 'career.look.hair.9': '곱슬 둥근 머리',
  'career.look.hair.10': '땋은 머리', 'career.look.hair.11': '옆을 민 긴 머리',
```

### G3-21 `src/ui/career_art.js` `HAIRS`

왜: 그려 낸 그림에도 같은 여섯 가지를 더한다.
시험: 만들기 화면의 그림.

```js 지금
    shine: 'M76 44C86 34 110 32 124 42',
  },
];
```

```js 바꿈
    shine: 'M76 44C86 34 110 32 124 42',
  },
  { // 묶은 머리: 매끈하게 넘겨 뒤에서 묶었다
    back: 'M128 46C146 40 158 58 155 84C153 104 147 116 138 122C141 104 140 88 130 74Z',
    top: 'M65 75C60 48 74 26 100 26C126 26 140 48 135 75C133 63 127 54 119 50C108 45 92 45 81 50C73 54 67 63 65 75Z',
    shine: 'M80 42C90 32 110 31 122 41 M88 46C94 40 104 39 111 43',
  },
  { // 올림 머리: 정수리에 동그랗게 말아 올렸다
    back: 'M82 18C82 5 90 -2 100 -2C110 -2 118 5 118 18C118 28 110 34 100 34C90 34 82 28 82 18Z',
    top: 'M65 75C60 48 74 26 100 26C126 26 140 48 135 75C133 63 127 54 119 50C108 45 92 45 81 50C73 54 67 63 65 75Z',
    shine: 'M80 42C90 32 110 31 122 41 M91 14C95 9 104 8 109 13',
  },
  { // 긴 머리: 가운데 가르마, 어깨까지
    back: 'M61 80C56 44 74 23 100 23C126 23 144 44 139 80C143 106 147 128 143 152C134 157 125 154 121 148L121 108L79 108L79 148C75 154 66 157 57 152C53 128 57 106 61 80Z',
    top: 'M62 94C55 50 72 23 100 23C128 23 145 50 138 94C135 78 130 66 120 56C112 50 103 47 100 39C97 47 88 50 80 56C70 66 65 78 62 94Z',
    shine: 'M74 48C80 38 88 32 95 30 M126 48C121 40 114 34 107 31',
  },
  { // 곱슬 둥근 머리
    back: 'M58 90C46 84 42 68 48 56C44 40 54 24 68 20C76 6 94 3 102 6C116 1 132 9 136 21C151 27 158 42 153 56C160 70 154 85 142 90Z',
    top: 'M61 82C52 72 53 54 61 45C63 30 78 21 90 24C100 17 117 20 124 28C139 31 148 48 141 62C143 70 141 77 139 82C136 71 132 63 126 59C118 62 112 55 104 57C94 60 86 55 77 61C70 65 64 73 61 82Z',
    shine: 'M74 40C78 34 84 31 90 31 M104 28C111 27 118 29 122 34',
  },
  { // 땋은 머리: 앞에서 뒤로 촘촘한 줄, 목 뒤로 짧은 끝
    back: 'M70 98C64 112 62 126 66 142L73 142C75 126 76 112 79 102Z M130 98C136 112 138 126 134 142L127 142C125 126 124 112 121 102Z M62 88C56 102 55 114 58 128L64 128C65 114 67 102 71 94Z M138 88C144 102 145 114 142 128L136 128C135 114 133 102 129 94Z',
    top: 'M66 71C64 44 78 30 100 30C122 30 136 44 134 71C132 61 128 54 122 51C114 48 86 48 78 51C72 54 68 61 66 71Z', thin: 0.45,
    rows: 'M69 62C68 48 76 37 88 32 M79 50C80 42 86 35 94 31 M90 47C91 40 95 34 99 30 M100 47C101 40 102 34 103 30 M110 47C110 40 108 34 106 31 M121 50C121 42 116 36 110 32 M131 62C132 49 125 38 114 33',
  },
  { // 옆을 민 긴 머리: 위를 한쪽으로 넘겼다
    under: 'M66 72C64 46 78 32 100 32C122 32 136 46 134 72C131 60 127 54 121 51C113 48 87 48 79 51C73 54 69 60 66 72Z',
    top: 'M72 56C64 40 76 18 104 18C128 18 142 34 138 60C134 52 128 48 118 48C104 49 90 50 83 58C80 62 75 61 72 56Z',
    shine: 'M80 40C90 28 110 25 126 35 M86 48C96 40 110 38 122 42',
  },
];
```

### G3-22 `src/ui/career_art.js` `drawHead` 의 머리카락

왜: 땋은 머리의 줄(`rows`).
시험: 만들기 화면의 그림.

```js 지금
  if (h.fade) path(h.fade, mix(hair, skin, 0.42), g);
```

```js 바꿈
  if (h.fade) path(h.fade, mix(hair, skin, 0.42), g);
  if (h.rows) line(h.rows, hair, 4.6, g);
```

### G3-23 `src/ui/career_art.js` `import`

왜: 아래의 `face` 가 쓴다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
import { getClub } from '../data/career/leagues.js';
```

```js 바꿈
import { getClub } from '../data/career/leagues.js';
import { buildOf } from '../career/attrs.js';
```

### G3-24 `src/ui/career_art.js` `figure` 의 몸

왜: 사진을 앉힐 자리에 이름을 단다. 키 눈금과 그림자는 남는다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
  const g = s('g', { transform: `translate(104 400) scale(${k}) translate(-104 -400)` }, svg);
```

```js 바꿈
  const g = s('g', { class: 'cr-art-body', transform: `translate(104 400) scale(${k}) translate(-104 -400)` }, svg);
```

### G3-25 `src/ui/career_art.js` `face` · `person`

왜: 커리어 화면의 선수와 경기의 선수가 같은 사람으로 보이게 한다. 경기에 나오는 바로 그 3D 몸을 찍은 사진(`portrait.js` `still`)을 그려 낸 그림의 자리에 앉힌다. 사진이 될 때까지, 또 3D 를 쓸 수 없는 곳(`?ph=1`, 파일 없음)에서는 그려 낸 그림이 그대로 보인다. SVG 는 남기고 속만 바꾸므로 CSS 는 손대지 않는다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
// ── 서명: 한 획으로 긋는 낱자
```

```js 바꿈
// ── 경기의 그 몸 ──────────────────────────────────────────────────────────────────
/** 사진을 그려 낸 그림의 자리에 앉힌다 (온몸은 키 180 의 사진 한 장을 키에 맞춰 늘인다) */
function seat(svg, shot, h) {
  const old = svg.querySelector('.cr-art-body');
  if (old) old.remove(); else svg.textContent = '';
  const [x, y, w, high] = shot.box;
  s('image', { class: 'cr-art-body cr-art-shot', href: shot.href, x, y, width: w, height: high, transform: old ? `translate(104 400) scale(${h / 180}) translate(-104 -400)` : null }, svg);
}
function live(ui, svg, p, club, what, build, prev) {
  const P = ui && ui.ctx && ui.ctx.portraits;
  if (!P || !P.still || !p.look) return svg;
  const h = p.h || Math.round((p.height || 1.8) * 100);
  const def = p.ext ? p : { id: 'me', kind: 'custom', ext: {}, look: p.look, build, height: h / 100, role: p.role || 'FW', no: p.no, name: p.name, nameEn: p.nameEn, club: club ? club.id : '' };
  const now = P.stillNow(def, what);
  if (now) { seat(svg, now, h); return svg; }
  const was = prev && prev.querySelector('.cr-art-shot');                // 고르는 동안에는 앞의 사진을 새 사진이 될 때까지 둔다 (그린 그림과 번갈아 깜박이지 않게)
  if (was) seat(svg, { href: was.getAttribute('href'), box: ['x', 'y', 'width', 'height'].map((k) => was.getAttribute(k)) }, h);
  P.still(def, what, () => svg.isConnected).then((shot) => { if (shot) seat(svg, shot, h); }, () => {});
  return svg;
}
const buildFor = (p) => p.build || buildOf(p.h, p.w);
/** 선수의 흉상: 경기의 그 몸으로. p = { look, h, w, role, no, name, nameEn } 또는 PlayerDef, club = 구단 | null, prev = 앞에 있던 흉상 */
export function face(ui, p, club, { prev = null } = {}) { const b = buildFor(p); return live(ui, bust(p.look, kitOf(club), { build: b }), p, club, 'bust', b, prev); }
/** 선수의 온몸. opts = { ruler, prev: 앞에 있던 그림 } */
export function person(ui, p, club, { ruler = true, prev = null } = {}) { const b = buildFor(p); return live(ui, figure(p.look, kitOf(club), { h: p.h, build: b, ruler }), p, club, 'body', b, prev); }

// ── 서명: 한 획으로 긋는 낱자
```

### G3-26 `src/ui/screens/career_sign.js` `import`

왜: 사진이 앉는 흉상으로 바꾼다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
import { bust, crest, kitOf, shirt, signature, s } from '../career_art.js';
import { getClub, leagueOfTier } from '../../data/career/leagues.js';
import { buildOf } from '../../career/attrs.js';
```

```js 바꿈
import { face, crest, kitOf, shirt, signature, s } from '../career_art.js';
import { getClub, leagueOfTier } from '../../data/career/leagues.js';
```

### G3-27 `src/ui/screens/career_sign.js` `build` 의 계약서 사진

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
      pic.appendChild(bust(me.look, kitOf(null), { build: buildOf(me.h, me.w) }));
```

```js 바꿈
      pic.appendChild(face(ui, me, null));
```

### G3-28 `src/ui/screens/career_sign.js` `build` 의 환영

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
      fig.appendChild(bust(me.look, kitOf(null), { build: buildOf(me.h, me.w) }));
```

```js 바꿈
      fig.appendChild(face(ui, me, null));
```

### G3-29 `src/ui/screens/career_player.js` `import`

왜: 사진이 앉는 흉상으로 바꾼다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
import { bust, kitOf, figure } from '../career_art.js';
```

```js 바꿈
import { face as faceOf, person } from '../career_art.js';
```

### G3-30 `src/ui/screens/career_player.js` `import` 의 `buildOf`

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
import { ATTRS, attrOrder, isLocked, buildOf, ovrOf } from '../../career/attrs.js';
```

```js 바꿈
import { ATTRS, attrOrder, isLocked, ovrOf } from '../../career/attrs.js';
```

### G3-31 `src/ui/screens/career_player.js` `build` 의 얼굴

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
      face.appendChild(bust(p.look, kitOf(club), { build: buildOf(p.h, p.w) }));
```

```js 바꿈
      face.appendChild(faceOf(ui, p, club));
```

### G3-32 `src/ui/screens/career_player.js` `careerLook`

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
        fig.textContent = '';
        fig.appendChild(figure(look, kitOf(myClub(st)), { h: m.h, build: buildOf(m.h, m.w), ruler: false }));
```

```js 바꿈
        fig.replaceChildren(person(ui, { ...m, look: { ...look } }, myClub(st), { ruler: false, prev: fig.firstChild }));
```

### G3-33 `src/ui/screens/career_hub.js` `import`

왜: 사진이 앉는 흉상으로 바꾼다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
import { bust, crest, kitOf } from '../career_art.js';
```

```js 바꿈
import { face as faceOf, crest } from '../career_art.js';
```

### G3-34 `src/ui/screens/career_hub.js` `import` 의 `buildOf`

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
import { getClub } from '../../data/career/leagues.js';
import { buildOf } from '../../career/attrs.js';
```

```js 바꿈
import { getClub } from '../../data/career/leagues.js';
```

### G3-35 `src/ui/screens/career_hub.js` `build` 의 내 선수

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
      face.appendChild(bust(p.look, kitOf(me), { build: buildOf(p.h, p.w) }));
```

```js 바꿈
      face.appendChild(faceOf(ui, p, me));
```

### G3-36 `src/ui/screens/career_news.js` `import`

왜: 사진이 앉는 흉상으로 바꾼다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
import { bust, crest, kitOf } from '../career_art.js';
```

```js 바꿈
import { face, crest } from '../career_art.js';
```

### G3-37 `src/ui/screens/career_news.js` `photo`

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
import { buildOf } from '../../career/attrs.js';

const SHOW_MS = 4000;

function photo(parent, me, club, cls) {
  const p = paintClub(el('div', 'cr-photo ' + cls, parent), club);
  p.appendChild(bust(me.look, kitOf(club), { build: buildOf(me.h, me.w) }));
```

```js 바꿈
function photo(ui, parent, me, club, cls) {
  const p = paintClub(el('div', 'cr-photo ' + cls, parent), club);
  p.appendChild(face(ui, me, club));
```

### G3-38 `src/ui/screens/career_news.js` `flyer`

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
function flyer(host, a, me, club) {
```

```js 바꿈
function flyer(ui, host, a, me, club) {
```

### G3-39 `src/ui/screens/career_news.js` `flyer` 의 사진

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
  photo(mid, me, club, 'cr-photo-copy');
```

```js 바꿈
  photo(ui, mid, me, club, 'cr-photo-copy');
```

### G3-40 `src/ui/screens/career_news.js` `weekly`

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
function weekly(host, a, me, club) {
```

```js 바꿈
function weekly(ui, host, a, me, club) {
```

### G3-41 `src/ui/screens/career_news.js` `weekly` 의 사진

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
  photo(fig, me, club, 'cr-photo-dots');
```

```js 바꿈
  photo(ui, fig, me, club, 'cr-photo-dots');
```

### G3-42 `src/ui/screens/career_news.js` `build`

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
      (a.fmt === 'N0' ? flyer : weekly)(desk, a, who, club);
```

```js 바꿈
      (a.fmt === 'N0' ? flyer : weekly)(ui, desk, a, who, club);
```

### G3-43 `src/ui/screens/career_prematch.js` `import`

왜: 사진이 앉는 흉상으로 바꾼다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
import { bust, crest, kitOf, luma } from '../career_art.js';
```

```js 바꿈
import { face, crest, luma } from '../career_art.js';
```

### G3-44 `src/ui/screens/career_prematch.js` `build` 의 다섯 얼굴

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
        c.appendChild(bust(d.look, kitOf(me), { build: d.build }));
```

```js 바꿈
        c.appendChild(face(ui, d, me));
```

### G3-45 `src/ui/screens/career_create.js` `import`

왜: 사진이 앉는 흉상으로 바꾼다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
import { bust, figure, kitOf, crest, swatch, shirt, s } from '../career_art.js';
```

```js 바꿈
import { bust, face as faceOf, person, kitOf, crest, swatch, shirt, s } from '../career_art.js';
```

### G3-46 `src/ui/screens/career_create.js` `import` 의 `buildOf`

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
bodyId, buildOf, attrSources,
```

```js 바꿈
bodyId, attrSources,
```

### G3-47 `src/ui/screens/career_create.js` `stage`

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
function stage(parent, d, club) {
```

```js 바꿈
function stage(ui, parent, d, club) {
```

### G3-48 `src/ui/screens/career_create.js` `stage` 의 `draw`

왜: 위와 같다. 외형을 고르는 걸음에서는 얼굴과 머리가 보이게 흉상으로 당겨 세운다(`near`). 온몸에서는 얼굴이 손톱만 해서 무엇이 바뀌었는지 보이지 않았다. 축구화를 고르면 온몸으로 돌아온다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
  const draw = (x, c = club) => {
    fig.textContent = '';
    fig.appendChild(figure(x.look, kitOf(c), { h: x.h, build: buildOf(x.h, x.w) }));
```

```js 바꿈
  const draw = (x, c = club, near = false) => {
    const me = { ...x, look: { ...x.look } }, prev = fig.classList.contains('cr-stage-near') === near ? fig.firstChild : null;
    fig.classList.toggle('cr-stage-near', near);
    fig.replaceChildren(near ? faceOf(ui, me, c, { prev }) : person(ui, me, c, { prev }));
    if (near) fig.firstChild.setAttribute('preserveAspectRatio', 'xMidYMax meet');
```

### G3-49 `src/ui/screens/career_create.js` `step`

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
      const draw = stage(body, d, opts.club);
```

```js 바꿈
      const draw = stage(ui, body, d, opts.club);
```

### G3-50 `src/ui/screens/career_create.js` `startScreen` 의 세 사람

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
        row.appendChild(figure(x.look, kitOf(null), { h: x.h, build: buildOf(x.h, x.w), ruler: false }));
```

```js 바꿈
        row.appendChild(person(ui, x, null, { ruler: false }));
```

### G3-51 `src/ui/screens/career_create.js` `startScreen` 의 빠른 시작

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
        c.appendChild(bust(p.look, kitOf(null), { build: buildOf(p.h, p.w) }));
```

```js 바꿈
        c.appendChild(faceOf(ui, p, null));
```

### G3-52 `src/ui/screens/career_create.js` `playerCard`

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
export function playerCard(parent, p) {
```

```js 바꿈
export function playerCard(ui, parent, p) {
```

### G3-53 `src/ui/screens/career_create.js` `playerCard` 의 얼굴

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
  face.appendChild(bust(p.look, kitOf(p.club), { build: buildOf(p.h, p.w) }));
```

```js 바꿈
  face.appendChild(faceOf(ui, p, p.club));
```

### G3-54 `src/ui/screens/career_create.js` `cardStep`

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
      playerCard(body, { ...d, attr,
```

```js 바꿈
      playerCard(ui, body, { ...d, attr,
```

### G3-55 `src/data/career/look_paint.js` `SKIN`

왜: 그려 낸 얼굴과 고르는 칸의 살빛을 3D 사진에 맞춘다. 3D 의 바탕색 `SKIN` 은 그대로 두고, 사진관의 빛에서 잰 색에 가까운 표를 하나 더 둔다. 그대로면 칸에서 고른 색보다 옆에 선 선수가 어둡다.
시험: `generic_shots.mjs --only career` 의 `career_look`.

```js 지금
export const SKIN = Object.freeze([null, '#F6D7C3', '#E8B896', '#C68B62', '#8D5A3B', '#5A3825']);
```

```js 바꿈
export const SKIN = Object.freeze([null, '#F6D7C3', '#E8B896', '#C68B62', '#8D5A3B', '#5A3825']);
/** 그려 낸 얼굴 · 고르는 칸의 살빛: 위의 색으로 칠한 3D 몸이 사진관의 빛에서 보이는 색 */
export const SKIN_DRAWN = Object.freeze([null, '#E0B89F', '#D49F7A', '#BD815A', '#925D3E', '#6C4630']);
```

### G3-56 `src/ui/career_art.js` `import` 의 `SKIN`

왜: 위와 같다.
시험: 위와 같다.

```js 지금
import { SKIN, HAIR, BOOTS, PAINT, CREST_ICONS, CREST_SHAPES } from '../data/career/look_paint.js';
```

```js 바꿈
import { SKIN_DRAWN as SKIN, HAIR, BOOTS, PAINT, CREST_ICONS, CREST_SHAPES } from '../data/career/look_paint.js';
```

### G3-57 `src/ui/screens/career_create.js` `clubStep` 의 `stage`

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
      const draw = stage(body, d, getClub(pick));
```

```js 바꿈
      const draw = stage(ui, body, d, getClub(pick));
```

### G3-58 `src/ui/screens/career_create.js` `lookRows` 의 머리

왜: 고를 수 있는 머리가 열둘이다. 수는 표(create.look.hair)에서 읽는다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
  row('hair', t('career.look.hair'), list(6).map(
```

```js 바꿈
  row('hair', t('career.look.hair'), list(CB.create.look.hair).map(
```

### G3-59 `src/ui/kitx.js` `swatches`

왜: 고르는 칸이 아홉을 넘으면 두 줄로 놓는다. 한 줄에 열둘이면 태블릿에서 칸의 폭이 33 px 이라 손가락으로 누르기 좁다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
  const list = el('div', 'cr-sw-list', row);
```

```js 바꿈
  if (options.length > 9) row.classList.add('cr-sw-two');
  const list = el('div', 'cr-sw-list', row);
```

### G3-60 `css/career.css` `두 줄로 놓는 견본`

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```css 지금
.cr-sw-face svg { width: auto; height: 100%; flex: 0 0 auto; }
```

```css 바꿈
.cr-sw-face svg { width: auto; height: 100%; flex: 0 0 auto; }
.cr-sw-two { flex-grow: 1.75; }
.cr-sw-two .cr-sw-list { display: grid; grid-template-columns: repeat(6, minmax(0, calc(86 * var(--u)))); gap: var(--s6) var(--s8); }
.cr-sw-two .cr-sw-cell { height: calc(50 * var(--u)); }
```

### G3-61 `css/career.css` `두 줄로 놓는 견본 (손가락)`

왜: 칸의 높이 42 px 규칙이 뒤에 있어서 두 줄이 넘친다. 폭이 60 px 을 넘으므로 높이를 조금 줄여도 누르기 쉽다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```css 지금
  .cr-sw-cell, .cr-sw-color { height: 42px; }
```

```css 바꿈
  .cr-sw-cell, .cr-sw-color { height: 42px; }
  .cr-sw-two { padding-block: 0; }
  .cr-sw-two .cr-sw-list { row-gap: var(--s2); }
  .cr-sw-two .cr-sw-cell { height: clamp(30px, 6.6vh, 42px); }
```

### G3-62 `css/career.css` `능력치 줄 (손가락)`

왜: 1000×609 의 태블릿에서 능력치 이름과 숫자가 겹쳤다. 비어 있는 더하기 칸이 이름의 자리를 먹기 때문이다. 더하기를 막대 옆으로 내린다.
시험: `flow_proof.mjs touch points`.

```css 지금
  .cr-me-stats .cr-stat-step { grid-template-columns: minmax(0, 1fr) auto auto 44px 44px; column-gap: 4px; }
```

```css 바꿈
  .cr-me-stats .cr-stat-step { grid-template-columns: minmax(0, 1fr) auto 44px 44px; grid-template-areas: "n v m p" "b a m p"; column-gap: clamp(4px, calc(1.2vw - 8px), 10px); padding: 0 var(--s4) 0 var(--s8); }
  .cr-me-stats .cr-stat-step .cr-stat-add { min-width: 0; font-size: var(--s16); line-height: 0; text-align: right; }
```

### G3-63 `css/career.css` `능력치 줄의 표 (좁은 태블릿)`

왜: 위와 같다. (2026-12-23: 꼬리표를 감추던 줄은 뺐다. 올릴 수 없는 까닭이 보여야 한다, M7.) 마우스와 키보드로 쓰는 16:10 안팎의 창에서도 같은 일이 있어서(1000×609 에서 이름이 7–33 px 넘쳤다) 손가락 화면과 같은 놓임새를 쓴다. 16:9 는 그대로다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```css 지금
@media (pointer: coarse) and (max-height: 500px) {
  .cr-hello
```

```css 바꿈
@media (pointer: fine) and (max-aspect-ratio: 17/10) {
  .cr-me-stats .cr-stat-step { grid-template-columns: minmax(0, 1fr) auto var(--s30) var(--s30); grid-template-areas: "n v m p" "b a m p"; column-gap: var(--s6); padding: 0 var(--s4) 0 var(--s8); }
  .cr-me-stats .cr-stat-step .cr-stat-add { min-width: 0; font-size: var(--s16); line-height: 0; text-align: right; }
}
@media (pointer: coarse) and (max-height: 500px) {
  .cr-hello
```

### G3-64 `src/ui/screens/career_post.js` `import`

왜: 사진이 앉는 흉상으로 바꾼다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
import { bust, crest, kitOf } from '../career_art.js';
```

```js 바꿈
import { face as faceOf, crest } from '../career_art.js';
```

### G3-65 `src/ui/screens/career_post.js` `import` 의 `buildOf`

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
import { buildOf } from '../../career/attrs.js';
import { need } from
```

```js 바꿈
import { need } from
```

### G3-66 `src/ui/screens/career_post.js` `build` 의 얼굴

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
      face.appendChild(bust(st.me.look, kitOf(me), { build: buildOf(st.me.h, st.me.w) }));
```

```js 바꿈
      face.appendChild(faceOf(ui, st.me, me));
```

### G3-67 `src/ui/screens/career_slots.js` `import`

왜: 사진이 앉는 흉상으로 바꾼다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
import { bust, kitOf, crest, figure } from '../career_art.js';
```

```js 바꿈
import { face, kitOf, crest, figure } from '../career_art.js';
```

### G3-68 `src/ui/screens/career_slots.js` `import` 의 `buildOf`

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
import { buildOf } from '../../career/attrs.js';
import { defaultDraft }
```

```js 바꿈
import { defaultDraft }
```

### G3-69 `src/ui/screens/career_slots.js` `build` 의 얼굴

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
          if (k) pic.appendChild(bust(k.look, kitOf(club), { build: buildOf(k.h, k.w) }));
```

```js 바꿈
          if (k) pic.appendChild(face(ui, k, club));
```

### G3-70 `src/ui/screens/career_season_end.js` `import`

왜: 사진이 앉는 흉상으로 바꾼다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
import { bust, crest, kitOf, PAINT, s } from '../career_art.js';
```

```js 바꿈
import { face, crest, PAINT, s } from '../career_art.js';
```

### G3-71 `src/ui/screens/career_season_end.js` `import` 의 `buildOf`

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
import { buildOf } from '../../career/attrs.js';
import { standings,
```

```js 바꿈
import { standings,
```

### G3-72 `src/ui/screens/career_season_end.js` `build` 의 얼굴

왜: 위와 같다.
시험: `generic_shots.mjs --only career`, `flow_proof.mjs`.

```js 지금
      hero.appendChild(bust(st.me.look, kitOf(me), { build: buildOf(st.me.h, st.me.w) }));
```

```js 바꿈
      hero.appendChild(face(ui, st.me, me));
```

### 넣은 뒤에 보는 것 (G3)

토막을 모두 넣은 새 사본에서 2026-12-22 에 쟀다. `playerdef_proof` · `hooked_proof` · 영웅 경기 한 장과 `flow_proof` 의 start · names · manual · season 은 207개일 때의 값이다. 그 뒤에 더한 넷은 그려 낸 살빛의 표와 능력치 줄의 CSS 라서 sim 과 경기에 닿지 않는다. 나머지는 211개에서 쟀다. 그림은 소프트웨어 렌더링이고 태블릿에서는 재지 않았다.

| 명령 | 결과 |
|---|---|
| `hookup_check.mjs` | 211개, 어긋남 0 |
| `kit_check.mjs` | 실패 0. 같은 리그 112쌍의 윗옷은 RGB 0.238 · OKLab 0.160 이상, 다른 리그 128쌍은 0.216 · 0.142 이상. 골키퍼의 옷은 두 윗옷과 상대 골키퍼에서 0.247 · 0.131 이상. 영웅 팀끼리는 240쌍 모두 옛 규칙 그대로 |
| `gen_proof.mjs` | 모두 통과. 머리 열두 가지가 저마다 5.4 – 16 % 나온다 |
| `playerdef_proof.mjs hash --n 24` | 넣기 전과 뒤가 같다(981cf682 · 9a93e687). 이 값은 sim 이 바뀌면 달라진다. 늘 같은 때의 두 사본을 견준다 |
| `playerdef_proof.mjs fields sim common validate generic goals` | PASS 4613, FAIL 0 |
| 영웅 경기 한 장 | 넣기 전과 뒤의 그림이 점 하나까지 같다. 받는 파일은 하나(`playerdef.js`), 바이트는 38 KB 늘어난다 |
| `generic_shots.mjs` | 열 부분을 한 번에 돌려 PASS 54, FAIL 0. `late` 는 기다리는 한도를 0초로 줄인 경기다. 못 찍은 컷인이 공이 멈출 때마다 한 장씩 이어져 다섯 장이 된다. 격돌 막대는 이 시드에서 격돌이 나지 않아 보지 못했다(SKIP) |
| `hooked_proof.mjs` | 18 통과 |
| `flow_proof.mjs` | 844×390 과 1280×720 에서 돌린 묶음 모두 통과. 머리 칸을 두 줄로 놓은 뒤 844×390 에서 2 px 넘친 것은 고쳤다 |
| `venue_check.mjs --pure` · `--sound` · `--hero` | 15 · 4 · 16 통과. 여덟 경기장 × high · low 의 지문이 넣기 전과 같다 |
| `check.mjs` | FAIL 0. 타이틀까지 12.4 KB 늘어 여유가 25.0 KB 다. 60 KB 를 비워 두라는 WARN 은 넣기 전에도 있다(37.4 KB) |

한 번은 기계가 바쁠 때 `reuse` 가 같은 외형의 몸을 새로 만들었다고 FAIL 을 냈다. 까닭은 찾지 못했다. 그 뒤 다섯 번은 모두 통과했다(같은 차례로 돌린 것 포함). 틀려도 몸을 한 번 더 만들 뿐 그림은 같다.

알아 둘 것:

- 골키퍼 색은 연두 · 보라 · 분홍 · 청록 · 검정이다. 회색은 새벽회와 새벽이슬의 경기에서 눈에 가까운 자(OKLab)로 0.109 까지 붙어서 분홍으로 바꿨다.
- 만들기 화면의 작은 칸은 그려 낸 그림이다. 살빛은 `SKIN_DRAWN` 으로 3D 에 맞췄지만 이목구비는 그림마다 다르다. 옆의 온몸은 3D 다.
- 선수 화면을 손가락으로 열면 1000×609 에서 능력치 이름과 숫자가 13줄 가운데 9줄에서 겹쳤다. 전부터 있던 것이고, 능력치 줄의 토막 둘이 고친다. `generic_shots.mjs --only career` 가 이제 이것도 본다.
- 영웅 가운데 아직 제 모델이 없는 사람은 인형(약 1,400 삼각형)으로 나와서, 그 옆에서는 일반 선수가 더 좋아 보인다.

<!-- generic-fix 끝 -->

## G4. 몸의 마지막 손질 (GR-12 – GR-14)

담당: finish-body. G3 다음에 넣는다. 토막 5개다. 넷은 `src/gfx/chars/outline.js`, 하나는 `actor.js` 다. 무광 천의 셰이더 글(`matteFrag`)은 `generic.js` 에 있어서 타이틀까지의 받기에 들지 않는다. 영웅의 재질은 `userData.matte` 가 없으므로 셰이더 글과 거칠기가 그대로다.

| 검수 | 무엇이 바뀌나 | 어디 |
|---|---|---|
| GR-12 | 한낮에 밝은 천이 타지 않는다. 달리는 선수의 뒷다리 양말이 앞다리와 같은 색이고, 흰 옷 둘레의 빛무리가 없다 | 아래 토막 4개, `generic.js`(`matteFrag`), `generic_paint.js` `cloth` |
| GR-13 | 겨드랑이의 검은 쐐기와 옅은 조각이 없다 | `generic_player_mesh.py` `HOLE_LINE` · `FOLD_TURN` · `armhole_pt`, `generic_paint.js` 의 솔기 그늘 |
| GR-14 | 무릎의 띠가 없다. 앞에만 부드럽게 붉고 무릎뼈가 보인다 | `generic_paint.js` 의 `leg` |
| 턱과 목, 묶은 머리, 굽힌 무릎 | 턱선이 귀 쪽으로 올라가고 목의 그늘과 이어진다. 뒤에서 머리끈이 보인다. 굽힌 무릎의 조각이 머리카락 굵기의 접힌 선으로 줄었다 | `generic_player_mesh.py` `LINE` · `JAW_LIFT` · `leg_mesh`, `generic_player_hair.py` `h_pony` |

까닭(GR-12): 검수 때의 테두리 빛은 `pow(1 - |N·V|, 3)` 로 흰빛을 그대로 더했다. 뒤로 접힌 정강이는 온 면이 카메라에서 돌아서 있어서 온 면이 테두리가 되었다. 그 뒤에 PLAY3 가 `outline.js` 를 고쳐서 테두리 빛이 위를 보는 모서리에만 얹히고 옷의 색이 60% 섞인다. 그래서 색 있는 양말은 이 토막이 없어도 제 색이다. 이 토막은 남은 것을 맡는다. 흰 천이 해를 받아 빛번짐의 문턱(1.0)을 넘는 것과, 검은 천의 모서리에 뜨는 잿빛이다.

### G4-02 `src/gfx/chars/outline.js` `makeCharMaterial`

왜: `generic.js` 가 재질에 붙인 `userData.matte` 를 읽는다. 무광 천의 셰이더 글을 만드는 함수다(`matteFrag`): 테두리 빛에 남은 흰빛 40% 도 천의 색으로 바꾸고, 밝기 0.6 위는 0.94 까지 부드럽게 눌러 빛번짐이 생기지 않는다. `FRAG_OUT` 의 `outgoingLight = mix(outgoingLight, uFlashColor` 앞에 끼우므로 그 글이 바뀌면 `matteFrag` 도 고쳐야 한다(글이 없으면 조용히 영웅과 같은 셰이더가 된다). 무적 깜박임(`setInvBlink`, 테두리 빛 네 배)은 검은 옷에서도 보여야 하므로 그때는 둘 다 풀린다(`hkCalm`).
시험: `generic_shots.mjs --only match` 의 그림(새벽회의 흰 옷), 무적 깜박임을 검은 바지에서 본 그림, 영웅 경기의 화면이 넣기 전과 같음.

```js 지금
export function makeCharMaterial(src, uniforms) {
```

```js 바꿈
export function makeCharMaterial(src, uniforms) {
  const matte = (src && src.userData && src.userData.matte) || null;
```

### G4-03 `src/gfx/chars/outline.js` `makeCharMaterial` 의 거칠기

왜: 천에는 반짝임이 없다.
시험: 위와 같다.

```js 지금
    roughness: 0.85,
```

```js 바꿈
    roughness: matte ? 1 : 0.85,
```

### G4-04 `src/gfx/chars/outline.js` `makeCharMaterial` 의 셰이더

왜: 영웅은 지금의 글을 그대로 쓴다.
시험: 위와 같다.

```js 지금
      .replace('#include <opaque_fragment>', FRAG_OUT);
```

```js 바꿈
      .replace('#include <opaque_fragment>', matte ? matte(FRAG_OUT) : FRAG_OUT);
```

### G4-05 `src/gfx/chars/outline.js` `makeCharMaterial` 의 열쇠

왜: 두 셰이더가 한 프로그램으로 묶이지 않게 한다. 재질을 다시 만들 때 표시가 이어진다.
시험: 위와 같다.

```js 지금
  mat.customProgramCacheKey = () => PROGRAM_KEY;
  mat.userData.hk = uniforms;
```

```js 바꿈
  mat.customProgramCacheKey = () => (matte ? PROGRAM_KEY + '-matte' : PROGRAM_KEY);
  mat.userData.hk = uniforms; mat.userData.matte = matte;
```

### G4-06 `src/gfx/chars/actor.js` `setInvBlink`

왜: G-05 가 일반 선수의 테두리 빛을 영웅의 절반으로 두므로 깜박임도 절반이 되어 잘 보이지 않는다. 켜진 때의 세기를 영웅과 같게 한다(0.17 × 8 = 0.34 × 4).
시험: 같은 자세에서 켜짐과 꺼짐을 나란히 본 그림. 영웅의 값은 그대로다.

```js 지금
    this.uniforms.uRim.value = on ? (blink ? this.rimBase * 4 : this.rimBase * 0.5) : this.rimBase;
```

```js 바꿈
    this.uniforms.uRim.value = on ? (blink ? this.rimBase * (this.generic ? 8 : 4) : this.rimBase * 0.5) : this.rimBase;
```

### 넣은 뒤에 본 것 (G4)

토막 217개를 모두 넣은 새 사본에서 2026-12-22 에 쟀다. 전과 뒤는 같은 자세, 같은 빛, 같은 카메라의 그림으로 견줬다. '전' 은 토막은 모두 넣고 몸과 그림만 옛것인 나무다.

| 명령이나 그림 | 결과 |
|---|---|
| `hookup_check.mjs` | 217개, 어긋남 0. PLAY3 가 줄을 바꿔서 G-04 와 G3-02 의 '지금' 을 새로 적었다. S1-44 의 줄은 바뀌었다가 되돌아왔다 |
| `generic_player.py` 의 검사 | PASS. 필드 2,648, 골키퍼 2,712, 가장 무거운 선수 3,370 삼각형, 298,376 B |
| `generic_shots.mjs` | `match` 21, `sheet` 와 `vs` 7, `reuse` · `memory` · `missing` · `hero` · `late` 16, `perf` 3, `career` 13 통과, FAIL 0. 격돌은 이 시드에서 나지 않으므로 막대의 함수만 불러 두 얼굴을 보았다 |
| `gen_proof.mjs` | 모두 통과. 알려진 이름과 견주는 부분은 목록이 저장소 밖에 있어 건너뛰었다 |
| `check.mjs` | FAIL 0, WARN 11 |
| 흰 옷 둘레의 빛무리(윤곽 바깥의 밝아진 평균, 두 자리) | 5.88 · 3.94 에서 1.61 · 0.09 로 줄었다 |
| 달리는 선수의 양말 | 주황은 토막 없이도 앞뒤가 (237,148,94) · (228,110,57) 로 제 색이다. 흰 양말은 (239,238,235) 에서 (217,215,210) 이 되었다 |
| 영웅 열 명, 보통과 무적 깜박임 | 뼈를 기본자세로 두고 배우만 그리면 토막을 넣기 전과 뒤의 그림 20장이 점 하나까지 같다. 서 있는 자세에서는 실행마다 자세가 조금 달라져 이렇게 견줄 수 없다 |

`match` 는 이제 초상을 기다리는 한도(`FACE_WAIT_MS` 6초)를 60초로 늘리고 돈다. 다른 일이 함께 도는 기계의 소프트웨어 렌더링에서 두 번 6초를 넘겨 '초상 열 장은 경기 전에 찍혔다' 가 FAIL 이었다. 열 장과 컷인을 찍는 데 옛 몸은 5.6초와 5.8초, 새 몸은 6.0초와 6.8초가 걸렸다. 두 번씩만 쟀으므로 새 몸이 느린지는 말할 수 없다. 태블릿에서는 재지 않았다. 한도를 넘기면 경기가 먼저 시작하고 공이 멈출 때마다 이어서 찍는다(`late` 가 본다).

아직 보이는 것: 겨드랑이가 접힌 곳 맨 위의 아주 가는 선 한 토막, 턱 모서리의 머리카락 굵기 선, 덩치 큰 선수가 무릎을 많이 굽힐 때의 가는 접힌 선. 셋 다 확대한 그림에서 보았고, 이번에 뜬 경기 화면에서는 눈에 띄지 않았다.

테두리 빛의 값은 검수가 권한 대로 다시 절반으로 낮추지 않았다. 값은 G-05 의 `HERO_LOOK.rim / 2` 그대로 두고 빛의 색을 천의 색으로 바꿨다. 어두운 옷의 윤곽이 남고 흰 옷만 가라앉는다.

<!-- finish-body 끝 -->

<!-- generic-ground 시작 -->

## G5. 구장과 흐름의 마무리 (GR-15 – GR-20)

담당: finish-venue. G4 다음에 넣는다. 토막 8개다. G5-07 은 G3-10 이 만든 함수를 고치므로 G3 보다 뒤여야 한다.

| 검수 | 무엇이 바뀌나 | 어디 |
|---|---|---|
| GR-15 | 구장이 있는 경기의 골 장면은 먼저 플레이어가 보던 쪽에서 그물 속 공을 보고, 한 번 겹쳐 넘어가 관중석 · 학교 · 나무가 뒤에 오는 쪽에서 넣은 선수를 잡는다. 넣은 선수는 제자리에서 축하하고, 가까운 동료 둘이 옆 뒤에서 달려오고, 앞을 가리던 사람은 뒤로 물러난다. 두 구장의 카메라 쪽과 두 끝에 낮은 울타리 · 나무 · 마을을 더했다 | 새 파일 `src/gfx/stage/venuecam.js`, `venues.js`, `venue_hedge.glb`, G5-01 – G5-03 |
| GR-16 | 권역 리그의 구경꾼은 80–300명이다. 순위가 높을수록 늘고, 맞수전과 마지막 라운드에 더 온다. 동네는 0–30명 그대로다 | `career_balance.js`, `season.js` `crowdAt` |
| GR-17 | PLAY3 가 `hud.js` 에서 영웅의 초상 그림을 직접 받는다. 도전 모드의 `hud.js` 토막은 그 위에 그대로 들어가고, 일반 선수의 칸은 3D 얼굴이다 | 고친 것 없음 |
| GR-18 | 로딩 · VS · 경기 앞 화면이 '상계동 학교 운동장', '노원 지역 구장' 이라고 적는다 | `venues.js` `venueName`, `match.js`, `career_prematch.js`, G5-04 · G5-05 |
| GR-19 | VS 화면의 큰 문장이 구단의 문장이다 | `career_art.js` `crest`, `career.css`, G5-06 · G5-07 |
| GR-20 | 다시 돌려도 모두 '이미 들어감' 이고, 다 들어간 나무에는 다시 넣지 않는다 | `hookup_check.mjs` |

타이틀까지의 받기를 줄이려고 앞 절의 토막 넷이 하던 일을 늦게 받는 파일로 옮겼다. 도전 모드의 소리 다섯(U-04 → `src/audio/sfx_career.js`), 몇 사람의 박수(G2-18 → `src/audio/crowd_few.js`), 골키퍼의 색(G3-07 → `playerdef.js`, G3-73), 무광 천의 셰이더 글(G4-01 → `generic.js` 의 `matteFrag`, G4-01 은 없어졌다)이다. 격돌 막대(S1-43 · S1-44)는 PLAY3 가 자주 바꾸는 줄을 건드리지 않게 다시 썼다.

### G5-01 `src/gfx/stage/arena.js` 돌려주는 값의 `goalCam`

왜: 구장의 골 장면(카메라의 쪽과 사람들의 자리)을 카메라와 다시 보기가 읽는다. 영웅 경기의 경기장은 `dress` 가 null 이라 null 이고, 아래의 두 토막이 지금 길로 간다.
시험: `venue_check.mjs --goals`, `venue_check.mjs --hero`.

```js 지금
    show,
    /** the stage light rig, so
```

```js 바꿈
    show,
    get goalCam() { return dress ? dress.goalCam : null; },   // 도전 모드 구장의 골 장면 (venuecam.js)
    /** the stage light rig, so
```

### G5-02 `src/gfx/camera/goalseq.js` `onGoal`

왜: 동네 구장은 한쪽에만 사람과 관중석이 있다. 골 장면의 두 번째 토막(넣은 선수)이 플레이어가 보던 쪽만 따라가면 빈 땅을 본다(GR-15). 구장이 있으면 `stage/venuecam.js` 가 뒤에 사람과 관중석이 오는 쪽을 골라 축하 샷을 건다. 차례(골 → 한 번 겹쳐 넘기기 → 넣은 선수 → 다시 보기) · 샷의 식 · 거리 · 길이는 영웅 경기와 같다.
시험: `venue_check.mjs --goals`.

```js 지금
  const who = match.players[plan.star];
```

```js 바꿈
  // 도전 모드의 구장: 사람과 관중석이 뒤에 오는 쪽에서 잡는다 (stage/venuecam.js). 영웅 경기의 경기장에는 goalCam 이 없다
  const arena = cam.ctx.stage && cam.ctx.stage.active;
  if (arena && arena.goalCam && arena.goalCam.shoot(cam, match, GOAL_FNS, plan)) return;
  const who = match.players[plan.star];
```

### G5-03 `src/gfx/replay.js` `view`

왜: 골 뒤에도 AI 선수는 계속 걷거나 뛴다. 그래서 넣은 선수가 화면 밖으로 나가거나 상대가 카메라 앞을 막는다(GR-15). 구장이 있으면 축하하는 토막 동안만 넣은 선수를 세워 두고, 카메라와 그 사이에 있던 사람을 뒤로 물린 '보기 전용 경기' 를 그린다. 시뮬레이션은 그대로다. `view` 가 null 이면 영웅 경기의 `goalView.frame` 으로 간다.
시험: `venue_check.mjs --goals`.

```js 지금
    const out = this.goalView.frame(match, frame);
```

```js 바꿈
    const arena = this.ctx.stage && this.ctx.stage.active, gc = pt >= NET && arena ? arena.goalCam : null;   // 도전 모드 구장의 골 장면 (stage/venuecam.js)
    const out = (gc && gc.view(match, frame, pt, plan)) || this.goalView.frame(match, frame);
```

### G5-04 `src/ui/screens/loading.js` `build` 의 경기장 이름

왜: 도전 모드의 경기는 `dirt` 규칙으로 돌지만 구장은 학교 운동장이나 지역 구장이다. 로딩 화면이 '장터 흙마당' 이라고 알리면 틀린 말이 된다(GR-18). 이름은 `career/match.js` 의 `kickoff` 가 `context.venue.name` 에 적는다(글은 `venues.js` 의 `name`). 줄이 없는 단계와 영웅 경기는 지금처럼 경기장 표의 이름이다.
시험: `hooked_proof.mjs` 의 로딩, 로딩 그림.

```js 지금
    try { pitch = cleanText(data.getPitch(cfg.pitch).name); } catch { pitch = ''; }
```

```js 바꿈
    const ground = params.intent.context && params.intent.context.venue;     // 도전 모드의 구장 이름
    try { pitch = (ground && ground.name) || cleanText(data.getPitch(cfg.pitch).name); } catch { pitch = ''; }
```

### G5-05 `src/ui/screens/bodies.js` `vsScreen` 의 경기장 이름

왜: 위와 같다. 지금 도전 모드는 VS 화면을 거치지 않지만, 거치게 되면 같은 이름이 나와야 한다.
시험: `generic_shots.mjs --only vs`.

```js 지금
  try { pitchName = clean(data.getPitch(cfg.pitch).name); } catch { pitchName = String(cfg.pitch); }
```

```js 바꿈
  const ground = params.intent && params.intent.context && params.intent.context.venue;     // 도전 모드의 구장 이름
  try { pitchName = (ground && ground.name) || clean(data.getPitch(cfg.pitch).name); } catch { pitchName = String(cfg.pitch); }
```

### G5-06 `src/ui/screens/bodies.js` `teamPanel` 의 문장

왜: VS 화면이 구단의 자리에 팀 색의 둥근 판을 그렸다(GR-19). 로딩 화면처럼 `ui.clubArt` 가 구단 문장을 그린다. 구단이 아니면(나라, 드림팀) 지금 그대로다.
시험: `generic_shots.mjs --only vs`.

```js 지금
  K.crest(ui.ctx, id, info.colors, idBox, true);
```

```js 바꿈
  if (!(ui.clubArt && info.club && ui.clubArt.crest(info.club, idBox, 'cr-vsbig-crest'))) K.crest(ui.ctx, id, info.colors, idBox, true);
```

### G5-07 `src/ui/screens/vs.js` `sidesOf`

왜: 위의 `info.club`. 구단의 id 를 화면에 넘긴다. G3-10 이 만든 함수를 고치므로 G3 뒤에 넣는다.
시험: 위와 같다.

```js 지금
  const two = [cfg.home, cfg.away].map((s) => sideOf(data, s));
```

```js 바꿈
  const two = [cfg.home, cfg.away].map((s) => ({ ...sideOf(data, s), club: s && typeof s === 'object' ? s.id : null }));
```

### G5-08 `tools/check.mjs` `MARGIN_CODE`

왜: 리드의 결정이다. 도전 모드를 이은 뒤에는 타이틀까지의 받기 예산에서 50 KB 를 비워 둔다(전에는 60 KB).
시험: `node tools/check.mjs` 의 `size` 줄.

```js 지금
const MARGIN_CODE = 60 * KB;
```

```js 바꿈
const MARGIN_CODE = 50 * KB;
```

### 넣은 뒤에 본 것 (G5)

토막 225개를 모두 넣은 새 사본에서 2026-12-22 에 쟀다. 그림은 `docs/img/career/venue_goal.jpg` 다.

| 명령이나 그림 | 결과 |
|---|---|
| `hookup_check.mjs` | 225개, 어긋남 0. 두 번째에는 모두 '이미 들어감' 이고, 다 들어간 나무와 하나만 빠진 나무에는 넣지 않는다(종료 코드 2). 파일마다 앞의 몇 개만 들어간 나무를 모두 만들어 마저 넣어도 같은 글이 된다 |
| `venue_check.mjs --pure` | 20 통과. 골 장면은 구장 넷 × 200번에서 앞을 가리는 사람, 울타리 밖의 카메라, 바뀐 시뮬레이션이 0 이다. 뒤에 보이는 것은 가장 좋은 쪽의 평균 98–99%, 가장 나쁜 경우 77% |
| `venue_check.mjs --goals` | 21 통과. 다섯 골에서 넣은 선수가 화면의 가운데에 있고 앞을 가리는 사람이 없고 축하 동작이 흐른다. 끝나면 진짜 자리로 돌아간다 |
| `venue_check.mjs --shots` | V0 0 · 12 · 30명, V1 80 · 300명. 말한 수 = 그린 수, 콘솔 오류 0 |
| `venue_check.mjs --hero` | 16 통과. 여덟 경기장 × high · low 의 지문이 넣기 전과 같다 |
| `venue_check.mjs --sound` | 4 통과. 관중 소리 0명 0, 300명 0.42. 영웅 경기의 흙 구장은 0.70 그대로 |
| `career_proof.mjs` | 3,746 통과. 구경꾼(시드 24 × 세 시즌, 가장 적게 / 평균 / 가장 많이): 동네 3 / 16 / 27명, 권역 93 / 190 / 276명. 권역에서 위쪽 순위끼리 222명, 아래쪽 134명, 마지막 라운드 219명, 맞수전 219명 |
| `hooked_proof.mjs play sound` | 8 통과. 로딩 화면이 경기 앞 화면과 같은 '신림동 학교 운동장' 이고, HUD 의 얼굴 열이 저마다 다르다 |
| `generic_shots.mjs --only vs` | 5 통과. 구단 문장 둘, 둥근 판 0, '상계동 학교 운동장' |
| `generic_shots.mjs --only match` | 21 통과. HUD 의 얼굴 열, 격돌 막대의 두 얼굴, 무광 천이 모두 산다 |
| `generic_shots.mjs --only career,late,missing` | 20 가운데 19 통과. 하나는 시험이 줄이 서기 전에 쟀기 때문이라 기다리게 고쳤고, `--only late` 를 다시 돌려 5 통과 |
| `flow_proof.mjs start season manual shots` | 두 크기 모두 통과. 길어진 구장 이름이 넘치지 않는다 |
| 영웅 경기의 골 장면(잔디 · 흙, 330틱) | 넣기 전과 뒤에 단계 · 카메라의 종류 · 배우의 자리가 같다. 카메라의 자리는 골 뒤 0.4초 동안 최대 0.25 다른 실행이 있는데, 같은 나무를 두 번 돌려도 똑같이 난다 |
| `playerdef_proof.mjs hash --n 12` | 넣기 전과 뒤가 `8be5d250` 로 같다 |
| `check.mjs` | FAIL 0. 타이틀까지의 여유는 넣기 전 62.5 KB, 넣은 뒤 52.0 KB 다. 늦게 받는 파일로 옮기기 전의 토막은 13,560 바이트를 더했으므로 같은 소스에서 49.3 KB 였을 것이다 |

경기장의 몫(그리기 / 삼각형, 괄호는 한도):

| 구장 | low (48 / 62,000) | mid (80 / 115,000) | high (96 / 155,000) |
|---|---|---|---|
| V0 30명 | 30 / 44,074 | 29 / 51,386 | 50 / 88,353 |
| V1 80명 | – | – | 50 / 103,270 |
| V1 300명 | 30 / 55,419 | 32 / 79,017 | 54 / 140,021 |

알아 둘 것 (이 절을 넣을 때 영웅 경기에 있던 일. 2026-12-23 에 골 장면을 합치며 둘 다 풀렸다):

- 골 단계에서도 AI 의 생각은 돈다. 전에는 사람이 조종하지 않은 넣은 선수가 축하하는 동안에도 달려서 카메라의 가운데를 벗어났다. 이제 `rules.js` `leavePlay` 가 골의 순간에 모두를 세우고(`hold`), 그림은 보기 전용 경기(`gfx/goalview.js`)가 자리를 정한다.
- 시뮬레이션은 경기 중에만 `stateTick` 을 센다. 골 단계 내내 0 이라서 `animmap.js` 의 축하 동작이 시작되지 않았다. 이제 영웅 경기도 보기 전용 경기가 이 시계를 채운다.

하지 않은 것: V2 – V7. 줄이 없는 단계는 지금의 흙 구장이다. T2 의 구경꾼(50–500명)은 아래쪽이 T1 보다 적다. V2 를 만들 때 다시 정한다. 태블릿에서 초당 화면 수는 재지 않았다.

<!-- generic-ground 끝 -->

<!-- finish-look 시작 -->

## G6. 손가락으로 끝까지 돌며 고친 것

담당: finish-look. G5 다음에 넣는다. 토막 2개다. 나머지는 도전 모드의 파일을 바로 고쳤거나 앞 절의 토막(G3-25 · G3-48)을 다시 썼다.

| 1000×609 에서 손가락으로 해 보니 | 고친 것 | 어디 |
|---|---|---|
| 능력치 줄을 누르면 − · + 단추가 부풀어 막대와 숫자를 덮었다 | 초점의 색만 바꾼다 | `css/career.css` |
| '하나하나 직접 만들기' 카드에서 왼쪽 선수가 잘렸다 | 세 사람이 카드의 너비에 맞춰 줄어든다 | `css/career.css`, `career_create.js` |
| 외형을 고르는 걸음에 온몸만 나와 얼굴과 머리의 차이가 보이지 않았다 | 흉상으로 당겨 보이고, 축구화를 고르면 온몸으로 돌아온다 | `career_create.js`, `css/career.css`, G3-25 · G3-48 |
| 첫 팀 카드를 한 번 누르면 바로 계약으로 넘어가 그 팀의 옷을 볼 수 없었다 | 첫 누름은 입어 보기, 두 번째 누름이나 '이 팀으로 시작' 이 결정이다. 키보드와 패드는 그대로 한 번이다 | `career_create.js`, `text_career.js` |
| 학교 운동장을 여는데 로딩 그림이 만원 경기장이었다 | 동네 운동장 그림 | G6-01, `css/career.css` |
| 골 장면에서 열 명이 깜박이고 흰 옷에 빛무리가 졌다 | 일반 선수는 골 장면에서 깜박이지 않는다 | G6-02 |
| 흰 윗옷의 가슴에 옅은 십자 자국이 있었다 | 가슴의 그늘 두 개를 옅게 하고 떼어 놓았다 | `generic_paint.js` |

### G6-01 `src/ui/screens/loading.js` `build` 의 배경 그림

왜: '둔산동 학교 운동장' 이라고 적힌 로딩 화면 뒤에 조명이 켜진 만원 경기장 그림이 있었다. 구장에 줄이 있는 도전 모드 경기는 동네 운동장 그림(`ui/bg_career.webp`)을 쓴다. 허브와 경기 앞 화면이 이미 쓰는 그림이라 더 받지 않는다. 영웅 경기는 지금 그대로다.
시험: 로딩 그림, `hooked_proof.mjs play`.

```js 지금
  if (K) K.art(ui.ctx, root, cfg ? 'hero_walkout' : '');
```

```js 바꿈
  const at = cfg && params.intent.context && params.intent.context.venue;
  if (K) K.art(ui.ctx, root, !cfg ? '' : at && at.name ? 'career' : 'hero_walkout');
```

### G6-02 `src/gfx/chars.js` 배우에게 넘기는 무적 깜박임

왜: 골 장면의 상태 `emote` 는 규칙에서 무적이다. 그래서 골이 나면 열 명이 모두 1초에 15번 테두리 빛으로 깜박였고, 그 순간에는 밝은 천의 상한(G4-02)도 풀려 흰 옷과 흰 축구화에 빛무리가 졌다(GR-12 의 남은 자리). 일반 선수는 골 장면과 축하하는 동안 깜박이지 않는다. 구장의 골 장면은 달려오는 동료에게 `move` 를 씌운 사본을 주므로 단계도 함께 본다. 영웅은 지금 그대로다.
시험: 흰 새벽회의 골 장면을 높음 품질로 찍는다. 배우의 `uRim` 이 0.17 이다.

```js 지금
    a.setInvBlink(!!p.inv, this.time);
```

```js 바꿈
    a.setInvBlink(!!p.inv && !(a.generic && (p.state === 'emote' || match.phase === 'goal')), this.time);
```

### 넣은 뒤에 본 것 (G6)

토막 227개를 모두 넣은 새 사본에서 2026-12-22 에 쟀다. 그림은 `docs/img/career/generic_players.jpg` 와 `venues_v0_v1.jpg` 다.

| 명령이나 그림 | 결과 |
|---|---|
| `hookup_check.mjs` | 227개, 어긋남 0. 두 번째에는 모두 '이미 들어감' |
| 흰 새벽회의 골 장면 (높음, V0) | 열 명의 `uRim` 이 1.36 에서 0.17 로. 어깨와 흰 축구화의 빛무리가 없다 |
| `flow_proof.mjs` | `start manual touch shots` 32 통과(두 크기), `auto` 4 통과, `points names tabs pad season reopen` 44 통과(844×390) |
| `hooked_proof.mjs play` | 6 통과 |
| `generic_shots.mjs --only vs` · `--only match` | 5 통과 · 21 통과 |
| `career_proof` · `store_proof` · `kit_check` · `venue_check --pure` · `gen_proof` | 실패 0. `gen_proof` 의 실제 선수 이름 부분은 저장소 밖의 목록이 없어 건너뛰었다 |
| `playerdef_proof.mjs hash --n 24` | 넣기 전과 뒤가 `84148945` 로 같다 |
| 영웅 열 명 × 보통 · 깜박임의 정지 화면 | 스무 장의 화소가 넣기 전과 같다. 가장 큰 차이 0 |
| `check.mjs` | FAIL 0. 타이틀까지의 여유 62.2 → 51.5 KB |

알아 둘 것: 영웅은 골 장면에서 지금도 깜박인다(`emote` 가 무적이기 때문이다). 고치려면 G6-02 의 조건에서 `a.generic` 을 빼면 된다. 영웅 경기의 그림이 바뀌므로 여기서는 하지 않았다.

<!-- finish-look 끝 -->

## F. 해 보고 고친 것 (F-01 – F-45)

담당: fix. G6 다음에 넣는다. 1000×609 에서 두 시즌을 뛰어 본 검토(큰 것 13, 작은 것 16)를 받아 고친 것 가운데 **원래 있던 파일**을 바꾸는 토막이다. 도전 모드의 파일(`src/career`, `src/data/career`, `src/ui/screens/career_*.js`, `css/career.css`)은 바로 고쳤다.

| 해 보니 | 고친 것 | 토막 |
|---|---|---|
| M1 일반 선수에게 없는 필살기를 화면이 약속했다 | 배운 필살기가 하나도 없는 팀이면 S 단추, 기력 칸과 막대, 필살기 안내, 하프타임의 필살기 줄이 없다 | F-01 – F-17, F-24 |
| M2 내 선수를 찾기 어려웠다 | 금빛 별과 이름표가 늘 보이고 발밑에 고리가 있다. 작은 지도에도 별이다. 첫 킥오프는 내 선수를 잡고 시작한다 | F-18 – F-33 |
| M7 주발이 경기에 쓰이지 않았다 | 약한 발로 찬 슛과 패스는 덜 정확하고, 슛은 조금 느리다. 몸 정면의 공은 센 발로 찬다. 영웅은 읽지 않는다 | F-34 – F-43 |
| N16 메뉴 그림의 왼쪽 아래에 세로 금이 있었다 | 왼쪽 가장자리를 한 번 더 녹인다 | F-44 |
| N11 경기 시작 4초가 멈춘 그림이었다 | 도전 모드의 시즌 첫 경기는 구장을 훑으며 시작한다. 영웅 경기의 시작은 그대로다 | F-45 |

M6 의 메뉴 설명은 M-07 의 글을 바로 고쳤다. 앞 절의 토막을 다시 쓴 것은 M-07 과 G3-37(기사의 4초 타이머가 없어졌다) 둘이다.

### F-01 `src/ui/cuelook_hud.js` `humanTeam` 뒤

왜: 배운 필살기가 하나도 없는 팀인지 묻는 셈 하나. 경기 화면의 조각들이 함께 쓴다.
시험: 1000×609 의 경기 그림, `shot --preset ui`.

```js 지금
/** 사람 팀의 조종 선수 (없으면 null) */
export function humanPlayer(m) {
```

```js 바꿈
const PLAIN = new WeakMap();           // match → 팀마다 [필살기를 배운 선수가 하나도 없는가]
/** 이 팀의 누구도 필살기를 배우지 않았는가 (도전 모드의 일반 선수들). 그때는 필살기의 단추 · 안내 · 기력을 보이지 않는다 */
export function plainTeam(m, ti) {
  let a = PLAIN.get(m);
  if (!a) { a = [0, 1].map((t) => m.players.every((p) => p.team !== t || !!(p.d && p.d.sp && !Object.values(p.d.sp).some(Boolean)))); PLAIN.set(m, a); }
  return a[ti] === true;
}

/** 사람 팀의 조종 선수 (없으면 null) */
export function humanPlayer(m) {
```

### F-02 `src/ui/hudhelp.js` 첫 줄의 들여오기

왜: F-01 을 받는다.
시험: 1000×609 의 경기 그림, `shot --preset ui`.

```js 지금
import { CUE_HUD, Glide, humanPlayer, notePassAim, noteTouchPass, passCue, pressedPass, tackleCue, humanRec } from './cuelook_hud.js';
```

```js 바꿈
import { CUE_HUD, Glide, humanPlayer, notePassAim, noteTouchPass, passCue, plainTeam, pressedPass, tackleCue, humanRec } from './cuelook_hud.js';
```

### F-03 `src/ui/hudhelp.js` `_hints` 의 필살기 · 궁극기 칸

왜: 일반 선수뿐인 팀에는 쓸 수 없는 단추를 적지 않는다. 상대의 필살 슛을 막는 때(gkSave)는 그대로 보인다.
시험: 1000×609 의 경기 그림, `shot --preset ui`.

```js 지금
    this._slot('s', K.s, lab(h.s) || t('hint.special'), pad, h.s === 'none', false, this.sp.ready, h.s === 'mash');
```

```js 바꿈
    const plain = plainTeam(m, m.teams.indexOf(team));       // 필살기를 배운 선수가 없으면 두 칸을 비운다
    this._slot('s', K.s, plain && h.s !== 'gkSave' ? null : lab(h.s) || t('hint.special'), pad, h.s === 'none', false, this.sp.ready, h.s === 'mash');
```

### F-04 `src/ui/hudhelp.js` `_hints` 의 궁극기 칸

왜: 위와 같다.
시험: 1000×609 의 경기 그림, `shot --preset ui`.

```js 지금
    this._slot('ult', K.ult, t('hint.ultReady'), pad, !h.ult, false, !!h.ult, false);
```

```js 바꿈
    this._slot('ult', K.ult, plain ? null : t('hint.ultReady'), pad, !h.ult, false, !!h.ult, false);
```

### F-05 `src/ui/hudhelp.js` `_tipsBegin`

왜: 첫 경기 안내에서 필살기 줄을 뺀다.
시험: 1000×609 의 경기 그림, `shot --preset ui`.

```js 지금
    if (!m || !m.cfg || p.tips === false) return;
    const humans = Array.isArray(m.cfg.humans) ? m.cfg.humans : [];
```

```js 바꿈
    if (!m || !m.cfg || p.tips === false) return;
    const humans = Array.isArray(m.cfg.humans) ? m.cfg.humans : [];
    T.order = humans.length && plainTeam(m, humans[0].team) ? C.tips.order.filter((id) => id !== 'special') : C.tips.order;
```

### F-06 `src/ui/hudhelp.js` `_tips` 의 끝 판정

왜: 위와 같다.
시험: 1000×609 의 경기 그림, `shot --preset ui`.

```js 지금
    if (idx >= C.tips.order.length) {
```

```js 바꿈
    if (idx >= T.order.length) {
```

### F-07 `src/ui/hudhelp.js` `_tips` 의 글

왜: 위와 같다.
시험: 1000×609 의 경기 그림, `shot --preset ui`.

```js 지금
      setText(this.tipText, this._tipText(C.tips.order[idx]));
      this.tipEl.dataset.tip = C.tips.order[idx];
```

```js 바꿈
      setText(this.tipText, this._tipText(T.order[idx]));
      this.tipEl.dataset.tip = T.order[idx];
```

### F-08 `src/ui/touch.js` `_frame` 의 단추

왜: 일반 선수뿐인 팀이면 S 단추를 치운다(누를 자리도 함께 사라진다).
시험: 1000×609 의 경기 그림, `shot --preset ui`.

```js 지금
        gone = !(hint && hint.ult);                     // 주장이 3칸일 때만 나타난다 (GDD 17.2)
        label = t('hud.ult');
```

```js 바꿈
        gone = !(hint && hint.ult);                     // 주장이 3칸일 때만 나타난다 (GDD 17.2)
        label = t('hud.ult');
      } else if (B.key === 's' && ti >= 0 && this.ctx.cueHud && this.ctx.cueHud.plainTeam(m, ti) && !(hint && hint.s === 'gkSave')) {
        gone = true; label = '';                        // 필살기를 배운 선수가 없는 팀 (도전 모드)
```

### F-09 `src/ui/hud.js` `_fillTeams` 의 팀

왜: 일반 선수뿐인 팀은 초상 밑의 기력 칸을 숨긴다.
시험: 1000×609 의 경기 그림, `shot --preset ui`.

```js 지금
      panel.textContent = '';
      this.minis[ti] = [];
```

```js 바꿈
      panel.textContent = '';
      this.minis[ti] = [];
      toggle(panel, 'hud-noki', this._plain(match, ti));
```

### F-10 `src/ui/hud.js` `_card` 의 새 선수

왜: 선수 카드의 기력 막대도 숨긴다.
시험: 1000×609 의 경기 그림, `shot --preset ui`.

```js 지금
      setText(this.cardRole, t('role.' + p.role));
```

```js 바꿈
      setText(this.cardRole, t('role.' + p.role));
      toggle(this.cardEl, 'hud-noki', this._plain(m, p.team));
```

### F-11 `src/ui/hud.js` `_cost` 앞

왜: F-09 · F-10 이 쓴다.
시험: 1000×609 의 경기 그림, `shot --preset ui`.

```js 지금
  /** 필살 수비에 드는 기력 (hint.dCost — 규칙이 정한 값. 안내가 없으면 표의 값) */
```

```js 바꿈
  /** 필살기를 배운 선수가 없는 팀인가 (도전 모드) */
  _plain(m, ti) { const F = this.ctx.cueHud; return !!F && F.plainTeam(m, ti); }

  /** 필살 수비에 드는 기력 (hint.dCost — 규칙이 정한 값. 안내가 없으면 표의 값) */
```

### F-12 `css/hud.css` `.hud-mini-ki` 뒤

왜: F-09 · F-10 의 모양.
시험: 1000×609 의 경기 그림, `shot --preset ui`.

```css 지금
.hud-mini-ki { display: flex; gap: calc(2 * var(--u)); margin-top: calc(3 * var(--u)); }
```

```css 바꿈
.hud-mini-ki { display: flex; gap: calc(2 * var(--u)); margin-top: calc(3 * var(--u)); }
.hud-noki .hud-mini-ki, .hud-noki .hud-card-ki { display: none; }
```

### F-13 `src/ui/screens/result.js` `statRows`

왜: 두 팀 모두 필살기가 없으면 그 줄을 뺀다(하프타임 판).
시험: 1000×609 의 경기 그림, `shot --preset ui`.

```js 지금
    ['stat.possession', pct(st(0).possession), pct(st(1).possession)],
  ].map(
```

```js 바꿈
    ['stat.possession', pct(st(0).possession), pct(st(1).possession)],
  ].filter(([k]) => !(s.plain && k === 'stat.specials')).map(
```

### F-14 `src/ui/screens/halftime.js` `halfSummary`

왜: F-13 의 표시를 넣는다.
시험: 1000×609 의 경기 그림, `shot --preset ui`.

```js 지금
export function halfSummary(match) {
```

```js 바꿈
export function halfSummary(match, plain = false) {
```

### F-15 `src/ui/screens/halftime.js` `halfSummary` 의 끝

왜: 위와 같다.
시험: 1000×609 의 경기 그림, `shot --preset ui`.

```js 지금
    score: match.score.slice(), teams: [team(0), team(1)],
  };
```

```js 바꿈
    score: match.score.slice(), teams: [team(0), team(1)], plain,
  };
```

### F-16 `src/ui/screens/halftime.js` `mountHalftime`

왜: 위와 같다.
시험: 1000×609 의 경기 그림, `shot --preset ui`.

```js 지금
  const v = build(root, halfSummary(match));
  const skipAfter
```

```js 바꿈
  const F = ui.ctx.cueHud, plain = !!F && F.plainTeam(match, 0) && F.plainTeam(match, 1);
  const v = build(root, halfSummary(match, plain));
  const skipAfter
```

### F-17 `src/ui/screens/halftime.js` `update`

왜: 위와 같다.
시험: 1000×609 의 경기 그림, `shot --preset ui`.

```js 지금
      const s = halfSummary(m);
      const humans
```

```js 바꿈
      const s = halfSummary(m, plain);
      const humans
```

### F-18 `src/gfx/chars/markers.js` `nameTexture` 뒤

왜: 내가 만든 선수의 이름표: 금빛 별과 이름. 화면에서 늘 읽히는 크기로 띄운다.
시험: `hooked_proof play`, 1000×609 의 경기 그림. 영웅 경기의 그림은 `shot --preset smoke`.

```js 지금
/** 공용 지오메트리 (모든 선수가 나눠 쓴다) */
function sharedGeos() {
```

```js 바꿈
// 도전 모드의 내 선수: 하얀 판에 별을 단 이름표(늘 보인다 — 높이 px)와 발밑의 금빛 바깥 고리(두께 px).
// 화면 위 topPx(720 기준: 점수판 자리) 안으로 들어가면 발밑으로 옮기고, 거기서 backPx 만큼 더 내려와야 머리 위로 되돌린다 (깜박이지 않게)
const MARK = Object.freeze({ y: 2.35, px: 21 });      // 받을 동료 표시의 자리와 높이: ui/cuelook_hud.js 의 markY · markStrong 과 같게
const ME = Object.freeze({ tagPx: 30, ringPx: 3, ringOut: 0.2, lift: 0.34, overBall: 0.25, topPx: 78, backPx: 26 });

function meTexture(text) {
  const w = 256, h = 64, gold = '#FFC21A', ink = '#0b0c10';
  return canvasTexture(w, h, (g) => {
    g.font = '400 38px "HK UI", "Noto Sans KR", sans-serif';
    const tw = Math.min(168, g.measureText(text).width), top = 6, box = h - 12, all = box + tw + 24, x0 = (w - all) / 2;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    g.fillRect(x0, top, all, box);
    g.fillStyle = ink;
    g.fillRect(x0, top, box, box);
    g.fillStyle = gold;
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i / 5 - 0.5) * Math.PI, r = i % 2 ? 7.5 : 17; g.lineTo(x0 + box / 2 + Math.cos(a) * r, h / 2 + 1 + Math.sin(a) * r); }
    g.fill();
    g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = ink;
    g.fillText(text, x0 + box + 12, h / 2 + 2, 168);
  }, { flipY: true, mips: false, aniso: 1 });
}

/** 공용 지오메트리 (모든 선수가 나눠 쓴다) */
function sharedGeos() {
```

### F-19 `src/gfx/chars/markers.js` `PlayerMarker` 의 이름표

왜: 내 선수만 새 이름표와 고리를 받는다. 영웅 경기에서는 만들지도 그리지도 않는다.
시험: `hooked_proof play`, 1000×609 의 경기 그림. 영웅 경기의 그림은 `shot --preset smoke`.

```js 지금
  constructor(geos, team, name, colorHex) {
    this.color = new THREE.Color(colorHex);
```

```js 바꿈
  constructor(geos, team, name, colorHex, me = false) {
    this.color = new THREE.Color(colorHex);
    this.me = me;
    this.tagUp = 0;
```

### F-20 `src/gfx/chars/markers.js` `PlayerMarker` 의 이름표 그림

왜: 위와 같다.
시험: `hooked_proof play`, 1000×609 의 경기 그림. 영웅 경기의 그림은 `shot --preset smoke`.

```js 지금
    this.nameTex = nameTexture(name, '#' + this.color.getHexString());
```

```js 바꿈
    this.nameTex = me ? meTexture(name) : nameTexture(name, '#' + this.color.getHexString());
```

### F-21 `src/gfx/chars/markers.js` `PlayerMarker` 의 별 앞

왜: 위와 같다.
시험: `hooked_proof play`, 1000×609 의 경기 그림. 영웅 경기의 그림은 `shot --preset smoke`.

```js 지금
    this.group.add(this.tag);
    this.stars = [];
```

```js 바꿈
    this.group.add(this.tag);
    if (me) { this.meGeo = arcGeo(FULL, 48); this.meRing = arcMesh(this.meGeo, GOLD, 3, 0.026); this.group.add(this.meRing); }
    this.stars = [];
```

### F-22 `src/gfx/chars/markers.js` `PlayerMarker.dispose`

왜: 위와 같다.
시험: `hooked_proof play`, 1000×609 의 경기 그림. 영웅 경기의 그림은 `shot --preset smoke`.

```js 지금
    if (this.nameTex) this.nameTex.dispose();
    if (this.group.parent)
```

```js 바꿈
    if (this.nameTex) this.nameTex.dispose();
    if (this.meGeo) this.meGeo.dispose();
    if (this.group.parent)
```

### F-23 `src/gfx/chars/markers.js` `Markers.begin`

왜: 정의의 kind 가 custom 인 선수가 내 선수다.
시험: `hooked_proof play`, 1000×609 의 경기 그림. 영웅 경기의 그림은 `shot --preset smoke`.

```js 지금
      const m = new PlayerMarker(this.geos, p.team, names[p.id] || p.heroId, (t.colors && t.colors.primary) || '#ffffff');
```

```js 바꿈
      const who = this.ctx.data && this.ctx.data.whoOf ? this.ctx.data.whoOf(match, p) : null;
      const m = new PlayerMarker(this.geos, p.team, names[p.id] || p.heroId, (t.colors && t.colors.primary) || '#ffffff', !!who && who.kind === 'custom');
```

### F-24 `src/gfx/chars/markers.js` `sync` 의 기력 칸

왜: 필살기를 배운 선수가 없는 팀은 발밑의 기력 칸도 없다.
시험: `hooked_proof play`, 1000×609 의 경기 그림. 영웅 경기의 그림은 `shot --preset smoke`.

```js 지금
      const ki = Math.floor(p.ki + 1e-6);
      for (let i = 0; i < 3; i++) {
        m.pips[i].visible = visible && (ctrl || ki > 0);
```

```js 바꿈
      const ki = Math.floor(p.ki + 1e-6), noKi = !!this.ctx.cueHud && this.ctx.cueHud.plainTeam(match, p.team);
      for (let i = 0; i < 3; i++) {
        m.pips[i].visible = visible && !noKi && (ctrl || ki > 0);
```

### F-25 `src/gfx/chars/markers.js` `sync` 의 이름표

왜: 내 이름표는 골 장면과 연출만 빼고 늘 보이고, 멀리 있어도 같은 크기로 읽힌다. 공과 겹치면 옅어진다.
시험: `hooked_proof play`, 1000×609 의 경기 그림. 영웅 경기의 그림은 `shot --preset smoke`.

```js 지금
      m.tag.position.set(0, top + (m.arrow.visible ? 0.85 : 0.42), 0);
```

```js 바꿈
      m.tag.position.set(0, top + (m.arrow.visible ? 0.85 : 0.42), 0);
      if (m.me) {
        const px = Math.max(1, S.H / REF_H), s = (ME.tagPx * px) / S.ppm, on = !out && match.phase !== 'goal' && match.phase !== 'halftime' && !match.goalScene && !match.cine;
        m.tag.visible = on;
        m.meRing.visible = on && visible;
        if (on) {
          m.tag.scale.set(s * 4, s, 1);
          const low = m.arrow.visible ? m.arrow.position.y + (CTRL.arrowPx[1] * px) / S.ppm + s * 0.6 : top + ME.lift + s * 0.5;
          m.tagUp += ((U.pass.to === p.id && !m.arrow.visible ? 1 : 0) - m.tagUp) * Math.min(1, frame.dt * 14);      // 받을 동료의 파란 표시(ui/hudhelp.js) 위로 비켜 선다
          m.tag.position.y = low + Math.max(0, MARK.y + (MARK.px * px) / S.ppm + s * 0.6 - low) * m.tagUp;
          if (cam) {
            const v = (this._v1 || (this._v1 = new THREE.Vector3())).set(at.x, m.tag.position.y + s / 2, at.z).project(cam);
            m.tagLow = (1 - v.y) * 0.5 * S.H < (ME.topPx + (m.tagLow ? ME.backPx : 0)) * px;
            if (m.tagLow) m.tag.position.y = -((RING.radius + ME.ringOut) * S.tilt + s * 0.6) / Math.max(0.35, Math.sqrt(1 - S.tilt * S.tilt));
          }
          m.tag.material.opacity = cam && ball && !ball.hidden && this._overBall(cam, S, at.x, m.tag.position.y - s / 2, at.z, 110 * px, ME.tagPx * px, ball) ? ME.overBall : 1;
          const r = RING.radius + ME.ringOut;
          setArcs(m.meGeo, r - this._width(ME.ringPx, S), r);
        }
      }
```

### F-26 `src/ui/hud.js` `_fillTeams` 의 별

왜: 작은 지도에도 내 선수를 별로 그린다.
시험: 1000×609 의 경기 그림, `shot --preset ui`.

```js 지금
        if (who.kind === 'custom') el('i', 'hud-mini-me', box, '★');
```

```js 바꿈
        if (who.kind === 'custom') { el('i', 'hud-mini-me', box, '★'); this.meId = p.id; }
```

### F-27 `src/ui/hud.js` `_radar` 의 선수

왜: 위와 같다.
시험: 1000×609 의 경기 그림, `shot --preset ui`.

```js 지금
      g.arc(sx(p.x), sz(p.z), p.ctrl >= 0 ? 7 : 5, 0, Math.PI * 2);
      g.fill();
```

```js 바꿈
      if (p.id === this.meId) {
        g.fillStyle = '#FFD23F';
        for (let i = 0; i < 10; i++) { const a = (i / 5 - 0.5) * Math.PI, r = i % 2 ? 5 : 11; g.lineTo(sx(p.x) + Math.cos(a) * r, sz(p.z) + Math.sin(a) * r); }
        g.closePath();
      } else g.arc(sx(p.x), sz(p.z), p.ctrl >= 0 ? 7 : 5, 0, Math.PI * 2);
      g.fill();
```

### F-28 `src/ui/hud.js` `_fillTeams` 의 처음

왜: 앞 경기의 내 선수를 잊는다.
시험: 1000×609 의 경기 그림, `shot --preset ui`.

```js 지금
    for (let ti = 0; ti < 2; ti++) {
      const panel = this.panels[ti];
```

```js 바꿈
    this.meId = -1;
    for (let ti = 0; ti < 2; ti++) {
      const panel = this.panels[ti];
```

### F-29 `src/sim/match.js` `normOptions`

왜: `options.mySlot`(S-11 의 앞부분) — 내 선수의 칸. 넣지 않은 경기에는 열쇠도 생기지 않는다.
시험: `simtest determinism equiv`, `playerdef_proof hash --n 24`(영웅 경기의 해시가 그대로).

```js 지금
    intro: bool(src.intro, true, 'options.intro'),
```

```js 바꿈
    intro: bool(src.intro, true, 'options.intro'),
    ...(src.mySlot === undefined ? null : { mySlot: Number.isInteger(src.mySlot) && src.mySlot >= 0 && src.mySlot < 5 ? src.mySlot : fail(`bad options.mySlot '${src.mySlot}'`) }),   // 도전 모드: 홈 팀에서 내 선수의 칸
```

### F-30 `src/sim/match.js` `OPT_KEYS`

왜: 위와 같다.
시험: `simtest determinism equiv`, `playerdef_proof hash --n 24`(영웅 경기의 해시가 그대로).

```js 지금
'recvAssist', 'flightSlow', 'saveReplay'];
```

```js 바꿈
'recvAssist', 'flightSlow', 'saveReplay', 'mySlot'];
```

### F-31 `src/sim/match.js` `makeTeam` 의 조종 선수

왜: 도전 모드의 첫 킥오프는 내 선수를 잡고 시작한다(골키퍼는 AI 가 움직이므로 지금처럼 미드필더).
시험: `simtest determinism equiv`, `playerdef_proof hash --n 24`(영웅 경기의 해시가 그대로).

```js 지금
    ctrl: humanIdx >= 0 ? t * 5 + 2 : -1,
```

```js 바꿈
    ctrl: humanIdx >= 0 ? t * 5 + (t === 0 && cfg.options.mySlot > 0 ? cfg.options.mySlot : 2) : -1,
```

### F-32 `src/sim/players.js` `kickoffSpot`

왜: 내 선수가 공격수면 킥오프를 내 선수가 찬다. 미드필더와 자리를 맞바꾼다.
시험: `simtest determinism equiv`, `playerdef_proof hash --n 24`(영웅 경기의 해시가 그대로).

```js 지금
  if (p.team === match.kickoffTeam) {
    if (p.slot === 'MF') { x = spawn.kickoffTaker.x; z = spawn.kickoffTaker.z; }
  } else {
```

```js 바꿈
  if (p.team === match.kickoffTeam) {
    const k = kickoffTaker(match);
    if (p.id === k) { x = spawn.kickoffTaker.x; z = spawn.kickoffTaker.z; }
    else if (p.slot === 'MF') { const s = spawn[match.players[k].slot]; x = s.x; z = s.z; }      // 차는 선수가 미드필더가 아니면 자리를 맞바꾼다
  } else {
```

### F-33 `src/sim/players.js` `kickoffTaker`

왜: 위와 같다.
시험: `simtest determinism equiv`, `playerdef_proof hash --n 24`(영웅 경기의 해시가 그대로).

```js 지금
/** 이 선수의 킥오프 선수 id (킥오프 팀의 MF). */
export function kickoffTaker(match) {
  return match.kickoffTeam * 5 + 2;
}
```

```js 바꿈
/** 이 선수의 킥오프 선수 id (킥오프 팀의 MF. 도전 모드에서 내 선수가 공격수면 홈 팀은 내 선수 — options.mySlot). */
export function kickoffTaker(match) {
  const my = match.cfg.options.mySlot;
  return match.kickoffTeam * 5 + (match.kickoffTeam === 0 && my > 2 ? my : 2);
}
```

### F-34 `src/data/balance.js` `player.stamina` 앞

왜: 주발(CAREER_SPEC 4.2 S-4 의 가벼운 판). `def.ext` 가 있는 선수, 곧 도전 모드의 일반 선수만 읽는다. 영웅은 읽지 않는다.
시험: `simtest data`, `playerdef_proof hash --n 24`.

```js 지금
      cutbackSpeedScale: 0.3,
    },
    stamina: {
```

```js 바꿈
      cutbackSpeedScale: 0.3,
    },
    // 주발 (CAREER_SPEC 4.2 S-4): 발 능력치 a(0–99)가 있는 선수만. 차는 세기 × clamp(min + gain × (a − from) / span, min, max), 오차 × (2 − 그 값).
    // 공이 몸 정면 ±frontDeg 안이면 센 발로 찬다. 영웅에게는 이 능력치가 없다
    foot: { min: 0.8, gain: 0.2, from: 20, span: 40, max: 1.05, frontDeg: 10 },
    stamina: {
```

### F-35 `src/sim/players.js` `derived` 의 끝

왜: 위와 같다. 영웅의 `p.d` 에는 열쇠도 생기지 않는다.
시험: `simtest determinism equiv`, `playerdef_proof hash --n 24`(영웅 경기의 해시가 그대로).

```js 지금
    cleanSteal: statLerp(BALANCE.combat.slide.cleanSteal, s.defense),
  };
}
```

```js 바꿈
    cleanSteal: statLerp(BALANCE.combat.slide.cleanSteal, s.defense),
    ...(hero.ext ? { foot: feet(hero.ext) } : null),
  };
}

/** 두 발의 세기 배수와 센 발 (도전 모드의 일반 선수. balance.player.foot) */
function feet(ext) {
  const F = P.foot;
  const mul = (a) => clamp(F.min + (F.gain * (a - F.from)) / F.span, F.min, F.max);
  return { R: mul(ext.footR), L: mul(ext.footL), main: ext.footL > ext.footR ? 'L' : 'R', both: ext.footL === ext.footR };
}
```

### F-36 `src/sim/acthelp.js` `footFor`

왜: 차는 발 고르기: 발 능력치가 있는 선수는 몸 정면의 공을 센 발로 찬다. `footScale` 은 그 발의 세기 배수(영웅은 늘 1).
시험: `simtest determinism equiv`, `playerdef_proof hash --n 24`(영웅 경기의 해시가 그대로).

```js 지금
export function footFor(p, ux, uz) {
  return Math.sin(p.yaw) * uz - Math.cos(p.yaw) * ux > 0 ? 'L' : 'R';
}
```

```js 바꿈
export function footFor(p, ux, uz) {
  const side = Math.sin(p.yaw) * uz - Math.cos(p.yaw) * ux;
  const F = p.d.foot;
  if (F && !F.both && Math.abs(side) < FRONT && Math.sin(p.yaw) * ux + Math.cos(p.yaw) * uz > 0) return F.main;
  return side > 0 ? 'L' : 'R';
}
const FRONT = Math.sin((PL.foot.frontDeg * Math.PI) / 180);

/** 그쪽으로 찰 때의 세기 배수 (주발 — 발 능력치가 없는 영웅은 1) */
export function footScale(p, ux, uz) { return p.d.foot ? p.d.foot[footFor(p, ux, uz)] : 1; }
```

### F-37 `src/sim/acthelp.js` 머리말

왜: 내보내는 이름과 뒤에 바뀐 것을 적는다.
시험: `simtest determinism equiv`, `playerdef_proof hash --n 24`(영웅 경기의 해시가 그대로).

```js 지금
spendStamina · footFor · drive · hold · setVel · toFree · cineFor
// 함수 몸통은 옮기기 전과 한 글자도 다르지 않다 (결과가 바뀌지 않는 순수 이동).
```

```js 바꿈
spendStamina · footFor · footScale · drive · hold · setVel · toFree · cineFor
// 함수 몸통은 옮기기 전과 한 글자도 다르지 않다 (결과가 바뀌지 않는 순수 이동). 뒤에 더한 것: 주발(footFor 의 센 발 · footScale) — 도전 모드의 일반 선수만 쓰고 영웅은 그대로다.
```

### F-38 `src/sim/shoot.js` `acthelp.js` 가져오기

왜: 주발: 약한 발로 찬 슛은 느리고 덜 정확하다.
시험: `simtest determinism equiv`, `playerdef_proof hash --n 24`(영웅 경기의 해시가 그대로).

```js 지금
aimDir, footFor, drive, setVel, toFree, cineFor, aimLatched }
```

```js 바꿈
aimDir, footFor, footScale, drive, setVel, toFree, cineFor, aimLatched }
```

### F-39 `src/sim/shoot.js` `releaseShot` 의 빠르기와 오차

왜: 위와 같다. 영웅은 배수가 1 이라 값이 그대로다.
시험: `simtest determinism equiv`, `playerdef_proof hash --n 24`(영웅 경기의 해시가 그대로).

```js 지금
  let v = g.v; let h = g.h; let errScale = g.err;
  let top = style
```

```js 바꿈
  const fs = footScale(p, ux, uz);
  let v = g.v * fs; let h = g.h; let errScale = g.err * (2 - fs);
  let top = style
```

### F-40 `src/sim/shoot.js` `releaseShot` 의 감아차기

왜: 위와 같다.
시험: `simtest determinism equiv`, `playerdef_proof hash --n 24`(영웅 경기의 해시가 그대로).

```js 지금
Math.pow(a.charge, SH.curveExp)) * CU.speedScale;
    top =
```

```js 바꿈
Math.pow(a.charge, SH.curveExp)) * CU.speedScale * fs;
    top =
```

### F-41 `src/sim/shoot.js` `releaseChip` 의 오차

왜: 위와 같다.
시험: `simtest determinism equiv`, `playerdef_proof hash --n 24`(영웅 경기의 해시가 그대로).

```js 지금
  solveChip(match, b.x, y0, b.z, ux, uz, R, H, vMax);
  const err = shotError(match, p, ux, uz, a.perfect, a.over, errScale);
```

```js 바꿈
  solveChip(match, b.x, y0, b.z, ux, uz, R, H, vMax);
  const err = shotError(match, p, ux, uz, a.perfect, a.over, errScale * (2 - footScale(p, ux, uz)));
```

### F-42 `src/sim/actions.js` `acthelp.js` 가져오기

왜: 주발: 약한 발로 준 패스는 덜 정확하다.
시험: `simtest determinism equiv`, `playerdef_proof hash --n 24`(영웅 경기의 해시가 그대로).

```js 지금
spendStamina, footFor, drive,
```

```js 바꿈
spendStamina, footFor, footScale, drive,
```

### F-43 `src/sim/actions.js` `passError`

왜: 위와 같다. 난수를 뽑는 차례는 그대로다.
시험: `simtest determinism equiv`, `playerdef_proof hash --n 24`(영웅 경기의 해시가 그대로).

```js 지금
  if (isAiControlled(match, p)) sd *= aiDiff(match, p).passError;
  return gauss(match.rng.sim) * sd;
```

```js 바꿈
  if (isAiControlled(match, p)) sd *= aiDiff(match, p).passError;
  return gauss(match.rng.sim) * sd * (2 - footScale(p, ux, uz));
```

### F-44 `css/ui.css` .ui-art 다음

왜: 메뉴 그림의 왼쪽 아래에 세로로 잘린 자리가 보였다(N16, 1000x609). 비스듬한 녹임은 그대로 두고 왼쪽 가장자리만 한 번 더 녹인다.
시험: `shot --preset menus`, 1000×609 의 메뉴 그림.

```css 지금
.ui-art-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
```

```css 바꿈
@supports (mask-composite: intersect) { .ui-art { mask: var(--kit-art-mask), linear-gradient(90deg, transparent, #000 16%); mask-composite: intersect; } }      /* 왼쪽 아래 모서리의 세로 금을 지운다 */
.ui-art-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
```

### F-45 `src/gfx/camera.js` resync

왜: 경기 시작 4초가 멈춘 그림이었다(N11). 구장을 훑는 입장 샷은 있는데, 경기가 intro 단계로 태어나서 phase 신호가 없다. 도전 모드의 경기에서만 튼다(영웅 경기의 시작은 그대로).
시험: `hooked_proof play`, 1000×609 의 경기 그림. 영웅 경기의 그림은 `shot --preset smoke`.

```js 지금
  resync(match) {
    this._match = match;
    this._cur = null;
    this._queue.length = 0;
    this._pulled = null;
    this._blend.t = 1;
    this.shot = this.mode === 'broadcast' ? 'broadcast' : this.mode;
    this._follow.snap(match, this._followOpts());
  }

```

```js 바꿈
  resync(match) {
    this._match = match;
    this._cur = null;
    this._queue.length = 0;
    this._pulled = null;
    this._blend.t = 1;
    this.shot = this.mode === 'broadcast' ? 'broadcast' : this.mode;
    this._follow.snap(match, this._followOpts());
    // 도전 모드: 경기는 intro 단계로 태어나 phase 신호가 없다 → 구장을 훑는 입장 샷을 첫 틱에 여기서 튼다 (begin 다음에 늘 resync 가 온다)
    if (this.mode === 'broadcast' && match.phase === 'intro' && match.tick === 0 && match.cfg && match.cfg.options && match.cfg.options.mySlot !== undefined) this._onPhase({ phase: 'intro' }, match);
  }

```

**넣은 뒤에 본 것 (F)**

- `playerdef_proof hash --n 24` 는 그대로 `7e065bdf` 다. 영웅 경기는 틱 하나도 달라지지 않는다. 발(F-34 – F-43)과 첫 조종(F-29 – F-33)은 도전 모드의 선수와 `options.mySlot` 이 있을 때만 일한다.
- 다시 재기: 위의 '지금의 값' 이 F 절까지 넣고 잰 값이다. `measured.json` 의 지문도 이때 것이다.
- 약한 발(동네 40판): 슛의 17.6%, 패스의 43.5%를 약한 발로 찼다. 유효 슛은 약한 발 102/132, 센 발 142/157.
- 경기 시작의 카메라 비행(F-45)은 `resync()` 에 있다. `begin()` 에 넣으면 바로 뒤의 `resyncAll()` 이 지운다.
- F-44 의 `mask-composite` 를 모르는 브라우저는 옛 모습(세로 금)이 남는다.
- 서명을 꾹 누르게 바꾸면서 시험 도구 둘(`hooked_proof`, `generic_shots`)의 걸음도 바꿨다. `playerdef_proof` 는 sim 이 `ext` 를 읽는 것을 알고, 영웅에게 `ext` 와 `d.foot` 이 없는지 본다.
- 고친 뒤의 셈: `playerdef_proof` 4,697, `career_proof` 3,804, `store_proof` 152, `hooked_proof` 19, `generic_shots` 57(네 번에 나눠 돌리면 60), `venue_check` 20 · 4 · 16 · 24 · 21, `flow_proof` 87 · 86 · 86, 실패 0.

<!-- fix 끝 -->

<!-- goal-merge 시작 -->

## 차분한 골 장면을 합친 뒤 (2026-12-23)

도전 모드의 골도 영웅 경기와 차례와 길이가 같다: 그물 속 공 1.73초 → 한 번 겹쳐 넘어가 넣은 선수 2.67초 → 각도 하나의 다시 보기 2.83초. 새로 누른 단추만 한 토막씩 넘긴다. 도전 모드가 따로 정하는 것은 넣은 선수를 잡는 카메라의 쪽뿐이다(`arena.goalCam`, `stage/venuecam.js`). 설명은 ARCHITECTURE 20.17 '골 장면'.

이 문서의 토막 가운데 바뀐 것은 G2-09, G5-02, G5-03, F-25 이고 위의 글이 지금의 코드와 같다(`hookup_check` 276개 '이미 들어감', 어긋남 0). 토막 밖에서 도전 모드의 화면이 달라진 곳:

| 무엇 | 어디 | 까닭 |
|---|---|---|
| '골!!' 과 '경기 종료' 에 두꺼운 먹 테두리와 크림색 바깥 테 | `css/hud.css` `.hud-banner-goal` · `.hud-banner-big`, `hud.js` `litColor()` | 노란 구단의 글자가 모래 위에서 묻혔다. 어두운 구단 색(수성 · 분당)은 먹 테두리와 갈리게 조금 밝힌다. 새 구단을 더하면 `goal_scene_proof --cases word` 가 색을 본다 |
| '골!!' 이 넣은 선수를 비켜선다 | `hud.js` `_goalNudge()`, `goalseq.js` `plan.seen` | 가까이서 먹힌 골에서 글자가 넣은 선수를 덮었다 |
| 기력 칸이 없는 팀은 발밑의 '기력이 찼다' 번쩍임도 없다 | `markers.js` `sync` (F-24 의 바로 뒤) | 골이 들어간 뒤 0.45초 동안 상대의 발밑에 흰 고리가 떴다 |

시험에서 바꾼 기대값 하나: `generic_shots --only match` 는 전광판의 얼굴을 골 뒤 45틱이 아니라 144틱에 본다. 전광판과 축포가 화면이 넣은 선수에게 넘어갈 때(104틱) 시작하기 때문이다. 넘어야 할 값(색 24가지 초과)은 그대로다.

`src/sim` 의 골 단계(`rules.js` · `physics.js` · `input.js`)가 바뀌었으므로 `measured.json` 의 지문은 낡았다. 화면 없는 경기의 결과는 같다(`playerdef_proof hash` 가 그대로 `7e065bdf`). 같은 날 밤에 다시 쟀고 `real_sim --gate` 38 / 38, `econ_sim` 150 / 150, `career_bot` 통과다(위의 '지금의 값').

<!-- goal-merge 끝 -->

<!-- trial5-numbers 시작 -->

## 시험판 5: 타이틀의 무게, 유니폼의 자, 난이도 조언 (2026-12-23)

- **명단의 검사는 도구만 부른다.** `src/data/index.js` 가 `validate.js`(36.9 KB)를 내보내지 않는다. `tools/check.mjs` 와 `tools/simtest.mjs` 가 `src/data/validate.js` 의 `validateData` 를 바로 부른다. 타이틀까지의 여유가 33.2 KB 에서 68.8 KB 가 되었다(브라우저가 받은 것으로 잰 값). `check` 는 이제 검사의 결과를 늘 한 줄로 찍고, 결과가 나오지 않으면 FAIL 이다. 누가 다시 `src` 에서 들이면 그 묶음의 바이트에 들어간다.
- **`KIT_MIN_DIST` 0.16 → 0.173.** 일본(#6647EA)과 이탈리아(#B03AE0)가 0.172 라 두 팀이 비슷한 보라색이었다. 이제 원정 이탈리아는 금색, 원정 일본은 미색을 입는다. 나라 56쌍 가운데 바뀐 것은 이 둘뿐이고 가장 가까운 쌍은 한국과 이집트의 0.175 다. 구단끼리의 자(0.21)는 그대로다. G3-05 의 글을 지금의 코드에 맞췄다. `kit_check` 가 56쌍과 둘째 옷을 입는 쌍의 이름까지 본다.
- **난이도 조언.** `hooked_proof` 에 `easier`(권역, 1000×609, 손가락)와 `harder`(동네, 1280×720, 자판)를 더했다. 세 판을 진짜로 뛰고 점수만 정해 둔 뒤, 조언이 셋째 경기 뒤에만 뜨는지, 설정에서 따르면 바로 다음 경기의 AI 와 상대 능력치가 한 칸 바뀌는지를 시작한 경기의 값으로 본다.
- 그때 남긴 흠 둘(조언이 늦게 뜬다, 띠가 점수를 가린다)은 아래 '시험판 5 의 고치기' 에서 고쳤다.

<!-- trial5-numbers 끝 -->

<!-- trial5-fix 시작 -->

## 시험판 5 의 고치기 (2026-12-23)

- **난이도 조언은 띠가 아니라 줄이다.** 기록 화면이 열리자마자 맨 아래에 나오고, 허브와 경기 전 화면에도 단추와 함께 남는다(`kitx.js` `tipLine`, 저장은 `season.tip`). 다음 경기를 하거나 설정을 바꾸면 사라진다. 그래서 일찍 눌러도 놓치지 않는다. 그 밖의 알림 띠는 자리를 그대로 두고, 경기 전 화면에서만 위로 올렸다(`.cr-toasts`: VS 와 팀 이름을 덮지 않게).
- **미션이 라운드마다 바뀐다.** 첫째는 늘 포지션 기본, 뒤의 둘은 셋 가운데서 돌아간다(`src/career/missions.js` `offerMissions`). 더한 넷의 달성률은 `src/data/career/missions.js` 의 주석과 `measured.json` 에 있다. `real_sim --gate` 의 문은 38 → 64개다.
- **스카우트의 말**: 평판이 이미 찼으면 '시즌이 끝나면 위 리그에서 제안이 옵니다' 라고 한다(`career_view.js` `scoutLine`).
- **통닭의 둘째 옷**: `#FFE0B2` → `#3E2723`(짙은 갈색). 모래 바닥에서 크림색이 보이지 않았다.
- **내 이름표**: 점수판 뒤로 들어갈 자리면 발밑으로 내려간다(`gfx/chars/markers.js` `ME.topPx`).
- 바꾼 시험: `hooked_proof` 의 `easier` · `harder` 는 조언을 줄에서 찾고, 화면이 다 들어온 뒤에 재며, `--early` 도 판정한다. `career_proof` 에 스카우트의 말(4)과 새 미션의 글을 더했다.

<!-- trial5-fix 끝 -->

<!-- trial9-zero 시작 -->

## 시험판 9 의 0단계 (2026-12-27)

F-30 이 넣은 줄의 끝에 이름 둘을 더했다. 뜻과 받는 값은 `docs/POLISH_SPEC.md` 2.1 · 3.5 · 9.1 에 있다.

### P0-01 `src/sim/match.js` `OPT_KEYS`

왜: 골문 앞과 막판의 규칙을 켜고 끄는 `drama` 와 상대의 색깔 `foeStyle` 을 경기 설정이 받는다. 받기만 하고 아직 읽는 곳은 없다.
시험: `simtest data determinism`, `ability_same --base <앞 판의 나무>`(38경기가 틱마다 그대로).

```js 지금
'saveReplay', 'mySlot'];
```

```js 바꿈
'saveReplay', 'mySlot', 'drama', 'foeStyle'];
```

<!-- trial9-zero 끝 -->
