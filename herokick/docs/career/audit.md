# 도전 모드 코드 감사 (career/audit.md)

> 2026-12-20 작성. 읽기만 했다(코드 · 데이터 · 도구는 건드리지 않음). 다른 작업자가 지금 같은 파일을 고치고 있으므로 줄 번호는 이날 기준이다. 함수 이름으로 다시 찾는 것이 정확하다.
> 목적: 도전 모드(커리어)와 모드 확장이 **무엇 위에 설 수 있고 무엇이 빠졌는지**를 파일 · 줄 · 함수 이름으로 적는다. 설계는 `docs/CAREER_SPEC.md` 가 한다.

## 0. 한 줄 요약

- 경기 하나를 여는 길(`Intent{match}` → `createMatch(config)`)은 깨끗하고, 모드를 더하는 틀(`flow.js` 의 `LAZY` + `runX` / `afterX`)도 있다. 컵 · 드림팀 · 수련 세 모드가 본보기다.
- 막는 것은 셋이다. (1) **선수 = 로스터 영웅**이다. 시뮬레이션 · 그림 · HUD · 소리가 모두 `getHero(heroId)` 로 선수를 찾는다. 만든 선수나 일반 선수가 들어갈 자리가 없다. (2) **나라 8개가 코드 곳곳에 박혀 있다**(검사기 · 컵 크기 · 기본값). (3) **타이틀까지 받는 양이 거의 꽉 찼다**(1.177 MB / 1.2 MB). 도전 모드의 코드와 데이터는 모두 나중에 받아야 한다.

---

## 1. 모드: 지금 어떻게 정의되고 시작되는가

### 1.1 흐름의 뼈대 (`src/ui/flow.js`)

| 무엇 | 어디 | 하는 일 |
|---|---|---|
| `LAZY` | `flow.js:23` | `cup` · `dream` · `practice` 화면 모듈을 처음 열 때 `import()` 로 받는다(타이틀 예산 때문) |
| `SCREENS` | `flow.js:30` | 바로 쓰는 화면 12개(title · menu · teamselect · pitchselect · matchoptions · vs · loading · halftime · result · pause · help · settings) |
| `runFlow(ui, start)` | `flow.js:189` | 메뉴 고리. 이름이 `cup`/`dream`/`practice` 이면 `modeModule(name)` 의 `runCup`/`runDream`/`runPractice` 를 불러 `Intent` 를 받는다(`flow.js:203-208`) |
| `pickMatch` | `flow.js:145` | 빠른 대전 5단계(내 팀 → 상대 → 경기장 → 설정 → VS) |
| `buildQuickIntent` | `flow.js:100` | 고르기 → `{ type:'match', config, context:{ mode, cup, lesson, watch } }` |
| `afterMatch(ui, summary, intent)` | `flow.js:243` | 경기 뒤. `context.mode === 'cup'` 이면 `afterCup`, `'practice'` 면 `afterPractice`, 나머지는 결과 화면 → 다시 하기 · 메뉴 |
| `recordResult` | `flow.js:224` | `herokick.records` 에 나라 팀 승 · 패 (빠른 대전 · 컵만) |

- 메뉴 줄은 `src/ui/screens/menu.js:45-54` 의 배열 `items` 에 손으로 적혀 있다(8줄). 줄마다 설명은 `t('menu.desc.' + value)`.
- 메뉴 장면(`src/scenes/menu.js:131-139`)이 `Intent.type` 으로 가른다: `match` · `menu` · `attract`.
- 경기 장면(`src/scenes/match.js:17` `loadSim`)이 시뮬레이션을 받고, 끝나면 `ui.after(summary, intent)` 로 돌아간다.

### 1.2 모드 셋의 모양

| 모드 | 로직 (화면 없음) | 화면 · 흐름 | 저장 열쇠 | `config.mode` |
|---|---|---|---|---|
| 컵 | `src/ui/tournament.js` — `createCup` (77), `cupIntent` (250), `recordHumanResult` (337), `createFixtureRunner` (364), `simulatePending` (398), `saveCup`/`loadCup` (410/467) | `src/ui/screens/cup.js` — `runCup` (304), `hub` (270), `simulate` (153), `afterCup` (332) | `cup`, `records` | `'cup'` |
| 드림팀 | `src/ui/dreamteam.js` — `newDream` (67), `validateDream` (85), `toTeam` (207), `saveDream` (242) | `src/ui/screens/dream.js` — `runDream` (216) | `dream.0..2` | `'quick'` (빠른 대전으로 넘김) |
| 수련 | `src/ui/practice.js` — `drillConfig` (105), `drillIntent` (125), `drillTick` (563) | `src/ui/screens/practice.js` — `runPractice` (283), `drillSession` (204) | `practice` | `'practice'` |

**컵의 다른 경기**는 화면 없는 진짜 시뮬레이션이다. `tournament.js` 는 시뮬레이션을 들여오지 않고 `ui.ctx.loadSim()` 으로 받은 이름공간을 인자로 받는다(`tournament.js:20-23` 주석, `cup.js:154`). 이유: 시뮬레이션 약 0.5 MB 를 타이틀 예산에 세지 않으려고.

### 1.3 새 모드가 내야 하는 것

1. `src/ui/screens/<mode>.js` 에 `runX(ui) → Intent|null` 과 `afterX(ui, summary, intent) → Intent`.
2. `flow.js` 의 `LAZY` 에 한 줄, `runFlow` 의 갈래(203-208줄은 이름 셋을 손으로 비교한다 — 표로 바꿔야 늘리기 쉽다), `afterMatch` 의 갈래(246-247줄).
3. `menu.js` 의 `items` 와 `menuRecords` 에 기록 줄. `text.js` 에 글자.
4. `src/core/params.js:14` 의 `SCREENS` 목록(주소 `?screen=` 과 `uilab`, `tools/shot.mjs --preset ui` 가 이 목록을 쓴다).
5. `tools/check.mjs:558` 의 화면 파일 목록(이정표 MISS 검사).
6. `config.mode` 는 `src/sim/match.js:32` 의 `MODES = ['quick','cup','practice','demo']` 안에서만 받는다. 시뮬레이션이 `mode` 를 읽는 곳은 `src/sim/switching.js:34` 하나(수련이면 옛 전환 방식)뿐이다. 도전 모드는 `'quick'` 으로 보내도 되고, 따로 값을 원하면 `MODES` 에 더한다.

### 1.4 `createMatch(config)` 이 받는 것 (`src/sim/match.js:132` `normalizeConfig`)

| 칸 | 값 | 비고 |
|---|---|---|
| `home`, `away` | 나라 id 또는 `CustomLineup` | `resolveTeam` (`src/data/index.js:285`) |
| `pitch` | 경기장 id | `getPitch` 로 있는지 확인. 경기장 **id 하나**뿐 — 등급(관중 · 간판) 칸이 없다 |
| `halfSeconds` | 10…600 초 | 기본 120, 화면의 고르기는 60 · 120 · 180 |
| `difficulty` | 하나 또는 `[팀0, 팀1]` | 넷 중 하나: easy · normal · hard · legend |
| `seed` | 정수 · 글자 | 32비트로 |
| `humans` | `[{ team, device }]` 0…2명 | 팀마다 한 명 |
| `options` | `hazards kiSpeed kiStartFull cutin autoSwitch golden intro replay` (`match.js:30`) | 모르는 열쇠는 던진다(`onlyKeys`) — 새 선택지는 여기에 더해야 한다 |
| `practice` | `{ infiniteKi, dummy, noClock }` | |

- 경기는 언제나 5 대 5 (`SLOTS = GK DF MF FW1 FW2`, `src/data/enums.js`). 칸이 역할을 정한다.
- 주장의 궁극기는 **그 영웅이 자기 나라에서도 주장일 때만** 붙는다(`ultimateOf`, `src/data/index.js:213`). 드림팀도 같다(`captainPerk`, `dreamteam.js:196`).

---

## 2. 선수 능력치: 어디서 무엇을 읽는가

### 2.1 로스터의 영웅 모양 (`src/data/roster.json`, 검사 `src/data/validate.js`)

`{ id, name, nameEn, team, role, era, title, bio, stats:{speed,power,shot,pass,defense,tech}, height, build, look, lookPrompt, voice, specials:{shot,dribble,defense,save,ultimate}, atkStyle }`

- 능력치 6개, 1…10 정수. 합은 38…44 (`validate.js:23 STAT_SUM`), 역할 핵심 능력치 8 이상.
- `height` 1.62…2.0 m, `build` slim 13 · normal 16 · big 11.
- 필살기 칸 다섯. 역할별로 가질 수 있는 칸이 정해져 있다(`validate.js:18 SLOTS_BY_ROLE`): GK 는 `save`, DF 는 `shot defense`, MF · FW 는 `shot dribble defense`, 주장만 `ultimate`. 지금 수: 슛 32 · 돌파 24 · 수비 32 · 세이브 8 · 궁극기 8.

### 2.2 시뮬레이션이 능력치를 읽는 곳

선수를 만들 때 `makePlayer` (`src/sim/players.js:252`)가 `getHero(heroId)` 로 영웅을 찾고 `stats` 를 복사하고, `derived` (`players.js:209-232`)가 미리 계산한 값(`p.d`)을 만든다.

| 능력치 | 미리 계산한 값 (`p.d`) · 직접 읽는 곳 | 뜻 |
|---|---|---|
| `speed` | `runSpeed`, `sprintSpeed` (`statLerp(P.speed.run/sprint)`) — 이동 · AI 전체가 씀 | 달리기 |
| `power` | `mass`, `poiseMax`, `powerScale` · `combat.js:224` (넉백), `combat.js:381` (몸싸움), `shoot.js:621` `duelScore` (**공중 경합 = 헤딩 다툼**), `defense.js:381` (필살 수비 버티기) | 몸싸움 · 헤딩 경합 |
| `shot` | `shotMax` (슛 최고 속도) · `shoot.js:208` `sweetWidth` (게이지의 퍼펙트 창 폭), `shoot.js:298` (조준 흔들림), `specials/shot.js:169`, `clash.js:437` (필살 슛 위력), `ai/field.js:459,723`, `ai/spuse.js:45` (AI 가 슛을 고를 때) | 슛 세기 · 정확도 · 필살 위력 |
| `pass` | `passMax`, `throughLead` · `actions.js:429,480` (패스 흔들림) | 패스 |
| `defense` | `catchSpeed`, `diveSpeed` (골키퍼), `cleanSteal` · `combat.js:354` (뺏기 다툼), `clash.js:210` (골키퍼 격돌), `ai/util.js:50` (골키퍼 반응 틱), `ai/spuse.js:59` | 수비 **와 골키퍼** |
| `tech` | `trapMax`, `turnBallRun`, `turnBallSprint` (공 몰고 도는 빠르기), `sideSpinMax` (감아차기) · `combat.js:354` (뺏기에 버팀) | 드리블 · 첫 터치 · 감아차기 |
| `height` | `p.d.height` — **그림 전용**. 판정은 모두 같은 캡슐(반지름 0.4, 높이 1.8). 읽는 곳은 `specials/shot.js` 두 곳(연출 높이)뿐 | 키 |
| `build` | `p.d.build` — 시뮬레이션 판정에 쓰지 않는다(그림 · 초상 · 목소리만) | 덩치 |
| `atkStyle` | `p.d.atkStyle` — 타격 클립 · 판정 묶음 | 공격 방식 |
| 스태미나 | `p.stamina` 0…100, **모든 선수가 같은 값**(`BALANCE.player.stamina`, `balance.js:136`). 능력치가 없다 | 지구력 |

### 2.3 소유자 8번(왼발 · 오른발 · 드리블 · 슛 강도 · 헤딩)과 그 밖의 능력치

| 원하는 능력치 | 지금 있는가 | 무엇이 필요한가 | 크기 |
|---|---|---|---|
| 주발(왼 · 오른) | **없다.** 어느 발로 차는지는 몸 방향과 공 방향으로만 정한다(`footFor`, `src/sim/acthelp.js:81`). 사건에 `foot: 'L'|'R'` 은 실려 있다(`shoot.js:387-393`) | `foot` 정하는 규칙을 "주발 쪽 우선"으로, 반대발이면 흔들림(`shoot.js:298`, `actions.js:429`) · 세기 · 퍼펙트 창에 벌점. 새 sim 읽기 | M |
| 약발 등급 | 없다 | 위와 같은 자리에 `weakFoot` 1…5 를 곱한다 | (위에 포함) |
| 드리블 | `tech` 에 섞여 있다(돌기 · 첫 터치 · 감아차기 · 뺏기 버팀) | `tech` 를 `dribble`(돌기 · 공 몰고 달리기 · 뺏기 버팀)과 `tech`(첫 터치 · 감아차기)로 나눈다. `derived` 한 곳 + `combat.js:354` | S–M |
| 슛 세기 | `shot` 에 섞여 있다(세기 · 정확도 · 필살 위력) | `shotPower`(→ `shotMax`, 필살 위력)와 `shot`(정확도 · 퍼펙트 창)로 나눈다 | S–M |
| 헤딩 | **따로 없다.** 공중 경합은 `power` 로(`duelScore`), 헤딩 방향 · 세기는 고정값(`shoot.js:671,689`) | `heading` 을 `duelScore` 와 헤딩 흔들림에 넣는다. 키를 판정에 넣을지는 결정 사항(지금은 "판정 캡슐은 모두 같다"가 규칙, ARCHITECTURE 4.3) | S |
| 지구력 | 없다(모두 100) | `staminaMax` 또는 소모 · 회복 배율. `acthelp.js:76 spendStamina` 와 회복 식 | S |
| 골키퍼 | `defense` 가 겸한다 | `keeper` 를 따로 두면 `catchSpeed` · `diveSpeed` · 반응 · 골키퍼 격돌 네 곳만 바꾼다 | S |
| 키 · 몸무게 | 키는 그림, 몸무게는 없음. `build` 셋 | 소유자 2번("키 · 몸무게에 따라 장점")은 **시뮬레이션이 아니라 만들 때 시작 능력치 보정**으로 하는 것이 안전하다(판정 캡슐 규칙을 지킴) | S |

- 눈금: 능력치는 1…10 이고 `statLerp(range, stat)` (`src/data/index.js:202`)는 실수도 받는다. 성장을 잘게 보이려면 화면은 1…99, 시뮬레이션에는 `/10` 한 실수를 주면 된다. 다만 `validate.js` 는 로스터 영웅에만 정수 · 합 범위를 요구한다. 만든 선수는 다른 검사기가 필요하다.
- 결정론: 능력치는 경기 시작 때 `p.stats` · `p.d` 로 복사되고 `match` 안에 있다. 경기 중 바뀌지 않으므로 성장은 경기 사이에만 적용하면 결정론 · 직렬화(ARCHITECTURE 8.3)를 깨지 않는다.

### 2.4 필살기: 붙이기 · 풀기 · 한도

- 붙는 곳: `derived` 가 `p.d.sp = { shot, dribble, defense, save, ultimate }` 를 **영웅 데이터에서 그대로** 만든다(`players.js:214-217`). 쓰는 쪽은 `specialIdOf(p, kind)` (`src/sim/specials/common.js:40`) 와 AI(`ai/field.js` 13곳, `ai/spuse.js`, `ai/gk.js`).
- **한 칸에 하나.** S 단추 하나가 상황(공 가짐 · 수비 · 골키퍼)으로 칸을 고르고(`team.hint.s` = `spShot|spDribble|spDefense|gkSave`, ARCHITECTURE 4.2), 그 칸의 필살기 하나가 나간다. 같은 종류 둘을 갖게 하려면 입력(길게 누름 · 방향)과 힌트가 바뀌어야 한다 — 큰 일.
- 비용: `costOf(sp)` (`common.js:34`) — 데이터의 `cost`(보통 1, 궁극기 3).
- 궁극기는 주장 하나에만, 나라 주장일 때만(1.4절).
- **"필살기를 배운다" · "등급이 오르면 필살기가 는다"를 표현하는 가장 작은 길**: 선수 정의에 `specials` 다섯 칸을 넣고, 등급 · 배움에 따라 **빈 칸이 차는 것**으로 한다(예: C 등급은 슛 칸만, A 는 돌파까지, SS 는 수비까지, SSS 는 궁극기 자격). 칸 수 한도 5 와 역할 규칙은 지금 그대로 쓸 수 있다. 같은 칸의 "강화판"은 `special.power` 를 올린 사본으로 표현할 수 있다(위력 식은 `specials/shot.js:169` `R.power * f + …`).
- 만든 선수가 쓸 필살기: 지금 104개는 모두 영웅 한 명에게 묶여 있다(`special.hero`, `validate.js` 가 짝을 검사). 일반 선수용 "공용 필살기" 묶음은 없다 — 데이터와 검사 규칙을 새로 둬야 한다. 컷인 그림(`portrait.js:176` `cutins/<heroId>.webp`)도 영웅 기준이다(없으면 그려 낸 것으로 대신하므로 막히지는 않는다).

### 2.5 AI 실력 · 난이도

- `BALANCE.ai.difficulty` 넷(`src/data/balance_ai.js:129-160`): 반응 · 결정 틱, 조준 · 패스 오차, 태클 확률, 회피, 필살기 쓰는 비율, 골키퍼 반응 등 20여 값. `aiDiff(match, p)` (`acthelp.js:35`)가 **팀 단위**로 고른다.
- 선수 단위 실력은 능력치뿐이다. 리그 수준(동네 → 월드컵)을 나타내려면 (1) 난이도 넷 사이를 잇는 수준 값(예: 0…1 사이 보간)을 `difficulty` 칸이 받게 하거나, (2) 넷 중 하나 + 상대 선수 능력치로 수준을 낸다. (2)는 코드 변경이 없다. 컵은 라운드마다 한 단계 올리는 방식을 쓴다(`BALANCE.modes.cup.difficultyStep`, `tournament.js` `stepDifficulty`).
- 사람 팀 AI 동료는 `BALANCE.ai.ally` 값을 쓴다(`balance_ai.js:128`).

---

## 3. 일반 선수: 몸 · 색 · 모델 규격

### 3.1 지금의 대역 인형 (`src/gfx/chars/placeholder.js`)

- `buildPlaceholder(hero, colors, slotRole)` (219줄): 내장 관절 표(`JOINTS`, 12줄)로 뼈 24개 → 뼈마다 도형 하나 → **스킨 메시 하나**(드로 콜 1, 삼각형 1,200 이하).
- 쓰는 영웅 값: `build`(굵기 `BUILD` 표 45줄: slim 0.88 · normal 1 · big 1.18 + 어깨 1.08), `atkStyle`(등의 칼집 · 어깨 갑옷 · 고깔 · 머리띠 · 붕대), `name` 의 첫 글자(가슴 · 등 판, `plateLetter` 144줄).
- 색: 윗옷 `colors.primary`, 바지 · 소매 끝 · **머리 반구(투구 모양)** `colors.secondary`, 살 **고정 `#E8B98F`** (`SKIN` 41줄), 신발 고정 `#22222A`. 골키퍼 칸은 위아래 색을 맞바꾼다(`kitColors` 33줄).
- 키: `Actor` 가 `root.scale = height / 1.8` (`actor.js:77,86`). 뼈대 비율은 그대로, 전체만 키운다.
- **없는 것**: 머리 모양(지금은 팀색 반구), 피부색 다양성, 얼굴, 등번호, 신발 색, 몸무게 · 팔다리 비율.

### 3.2 영웅 GLB 의 규격 (ARCHITECTURE 13.3, `tools/pipeline/README.md`)

- 스킨 메시 1 + Meshy 뼈 이름 24개, 서 있는 높이 1.8 m, A 자세, +Z, 삼각형 15,000 이하, 재질 1개(1024² WebP), 600 KB 이하.
- 필수 뼈가 하나라도 없으면 대역 인형으로(`buildModel`, `actor.js:46`). 클립은 모든 몸이 함께 쓰는 정규 클립 묶음(`assets/clips/*.glb` 12개 + `index.json`)을 리타깃한다(15장). 클립이 없으면 절차 자세(`procanim.js`).
- 영웅 모델의 옷 색은 바꾸지 않는다(ARCHITECTURE 3.3). 다만 `outline.js` 가 얹는 유니폼에 `uTint` · `uTintAmount` · `uRim` · `uRimColor` 가 있다 — 등급 색(소유자 6번)을 **색조 · 테두리 빛**으로 주는 데 쓸 수 있다. 옷만 골라 바꾸려면 질감에 옷 마스크가 필요하다(지금 없음).
- 지금 GLB 는 2개(`assets/heroes/gwanggaeto.glb`, `yi_sunsin.glb`). 나머지 38명은 대역 인형이다.

### 3.3 매개변수 일반 선수가 꽂힐 자리

| 항목 | 꽂을 곳 | 비고 |
|---|---|---|
| 키 · 덩치 | 이미 `hero.height` · `hero.build` 를 읽는다. `build` 를 셋에서 연속 값(굵기 · 어깨)으로 넓히면 됨 | S |
| 피부색 | `SKIN` 상수 → 선수 값. 꼭짓점 색이라 공짜 | S. 관중은 이미 6가지 피부색을 쓴다(`crowd.js` `skinCol()` GLSL) — 같은 표를 같이 쓰면 좋다 |
| 머리 모양 | 머리 뼈(`Head`)에 붙는 도형 몇 가지(짧은 · 긴 · 묶음 · 민머리 · 곱슬 덩어리). 지금 반구 자리 | M. 같은 스킨 메시에 합치면 드로 콜은 그대로 |
| 얼굴 | 지금 눈 상자 둘. 질감 칸(128×64 한 장, `TEX_W/TEX_H` 48줄)에 얼굴 몇 가지를 그려 고른다 | S–M |
| 등번호 · 이름 | 가슴 · 등 판이 이미 있다(첫 글자). 숫자로 바꾸면 됨 | S |
| 신발 · 유니폼 | `SHOE` 상수 · `kitColors` | S |
| 선수 정의 | `buildPlaceholder` 와 `Chars._acquire` (`chars.js:192`)가 `hero` 객체를 받는다 — **같은 모양의 객체**(id · name · height · build · atkStyle + 외형 칸)를 주면 그대로 돈다 | 단, `Chars.load` 는 `info.heroIds` 로 `getHero` 를 부른다(`chars.js:171-172`, `hero()` 157줄) — 여기를 "선수 정의 목록"으로 바꿔야 한다 |
| 풀(pool) 열쇠 | `_poolKey` (`chars.js:189`) = 영웅 id + 색. 일반 선수는 id 가 매번 다르므로 열쇠에 외형 해시를 넣어야 재사용된다 | S |

### 3.4 예산에 들어가는가

- 그리기 예산(ARCHITECTURE 17.2, `high`): 선수 10 + 외곽선 10 = 드로 콜 20, 삼각형 300 k(영웅 15 k 기준). 대역 인형은 1명 1,200 삼각형이라 일반 선수 10명은 **예산의 5% 아래**다.
- 질감: 대역 인형은 128×64 한 장씩(밉 없음). 10명이 서로 달라도 수십 KB.
- 경기마다 **선수 10명이 모두 달라도** 문제없다. 위험은 영웅 GLB 와 섞일 때(영웅 1명 450 KB · 질감 5.3 MB) — 지금 예산("영웅 10명 기준 12 MB")보다 작아진다.
- 대역 인형 생성은 경기 받기(`load`) 때 한 번. 경기 중 새로 받지 않는다는 규칙(17.4)과 맞다.

---

## 4. 경기장: 등급을 표현할 손잡이

### 4.1 지금 경기장 하나의 모양 (`src/data/pitches.js`)

8곳(grass · dirt · beach · moon · ice · volcano · palace · desert). 한 덩어리 = `physics` + `hazards` + `look{ sky, ground, lineColor, fog, lightColor, ambient, rim, propsTheme, props[], crowd(bool), weather, kickUp, surfaceSound }` + `ambience` + `music`. `createMatch` 는 id 하나만 받는다(1.4절).

### 4.2 등급(학교 운동장 → 월드컵 결승)에 쓸 수 있는 손잡이

| 손잡이 | 어디 | 지금 무엇으로 정하나 | 등급용으로 쓰려면 |
|---|---|---|---|
| 바닥 | `stage/pitch.js` `buildPitch`, `look.ground{type,colors,stripes,outer}` | 경기장 id | 흙 · 맨잔디 · 줄무늬 잔디 · 경기장 잔디를 `ground` 값으로. 물리도 `physics` 로 (흙마당 `dirt` 가 이미 "운동장"에 가깝다) |
| 관중 있음 | `look.crowd` (bool), `arena.js:37` | 경기장 id | 등급 칸 |
| 관중 수 | `buildCrowd({ density })` (`crowd.js:359`), `FAN_CAP = 680` × density | **화질 단계만**(`quality.js:17-38` `crowdDensity` 0.25…1) | 경기장 등급 배율 × 화질 배율. 빈 좌석 비율을 더한다 |
| 관중석 층 | `crowd.js:20` `STADIUM` 표 — `{ grass:{upper,corners}, ice:{upper}, palace:{upper}, dirt:{wallFans}, beach:{sandFans} }`, `look.stadium` 으로 덮어쓰기 | **경기장 id 로 찾는 표** | 등급 → `{ upper, corners, ends }` 표 |
| 소품 · 시설 | `props.js` `layoutFor` (166줄), 정본 `assets/props/layouts.json`(경기장 id 별), `look.props[]` | 경기장 id | 등급별 배치 묶음(벤치만 → 펜스 · 조명탑 · 전광판 · 끝 관중석 `addEndStands` 149줄) |
| 광고판 | `stage/boards.js` — 펜스 위 LED 띠, **글자 · 로고 없는 추상 무늬**(셰이더), 테마 표 `STYLE`(12줄, 경기장 id) · 글자 띠(`setTicker`, 1024×64 캔버스) | 경기장 id | 소유자 14번 "간판 스폰서": 지어낸 스폰서 이름을 글자 띠 캔버스에 그리는 칸. 낮은 등급은 손글씨 현수막(dirt 의 `painted cloth` 스타일이 있다) |
| 전광판 | `stage/jumbo.js`, `scoreboard.js` | grass 만 | 높은 등급만 켠다 |
| 조명 · 밤 | `lights.js`, `stage.js` 의 `night`(174줄 `_arenaFor(pitch, night)`) | 실험실에서만 켠다 | 높은 등급 밤 경기 |
| 연출 | `stage/director.js` `buildDirector` — 킥오프 · 골 · 하프 신호(불꽃 · LED · 카드 섹션) | 경기장 id · 관중 유무 | 등급으로 연출 묶음을 줄이고 늘린다 |
| 날씨 | `stage/weather.js`, `look.weather` 8가지 | 경기장 id | 그대로 |
| 소리 | `pitch.ambience`, `audio/crowd.js` | 경기장 id | 관중 수에 맞춘 함성 크기 |

### 4.3 막 끝난 관중 · 경기장 작업이 더한 것 (`tools/STADIUM_SPEC.md`, fix-stadium)

좌석 목록과 팀 구역(`seatList` 258줄, 자기 팀 구역이 공격하는 골문 뒤), 코드로 만든 3D 관중 + 카드 관중(조각 10개로 나눠 보이지 않으면 그리지 않음), 관중 기분(`crowdmood.js`), 깃발 · 현수막, 플래시, 연막 · 꽃가루, 킥오프 카드 섹션, LED 띠(`boards.js`), 경기장별 생기(`ambient*.js`), 조명 변조, 하늘 신호, 전광판(grass), 바닥 자국과 흙 튐. 검사기 `tools/stadium_check.mjs`(단계 · 경기장마다 몫 예산).

**문제**: 이 작업의 표가 거의 모두 **경기장 id 로 찾는다**(`crowd.js` `STADIUM`, `boards.js` `STYLE`, `layouts.json`, 생기 표). 등급을 더하려면 "경기장 = 테마 × 등급" 두 축으로 나누는 손질이 필요하다. 테마 쪽(바닥 · 하늘 · 소품 테마)은 그대로 두고, 등급 쪽(관중 수 · 층 · 시설 · 간판 · 연출 세기)을 새 칸(`look.tier` 또는 `config.venue`)으로 뺀다. 크기 M–L.

---

## 5. 저장

### 5.1 `src/core/save.js`

- `createSave(opts)` (126줄) → `{ get, set, update, remove, settings, setSetting, persistent, stored(key), attachBus }`.
- 열쇠 앞에 `herokick.`, 값은 `{ v: 1, … }` JSON. **판(v)이 다르면 버리고 기본값**(`get`, 148줄) — 옮겨 주는 길(이전 판 → 새 판)이 없다. 긴 커리어에는 판 올림 함수가 필요하다.
- localStorage 를 못 쓰면 메모리에만(`probeStorage` 33줄). 쓰기 실패(가득 참)면 그 열쇠만 이번 실행에서 메모리가 정본(`localOnly`, 132줄).
- **동기 API**다. 호스트의 사람별 저장소(`claude.use("db")`)는 비동기(get · set · update, 문서마다 쓰기 하나씩)라 지금 모양에 바로 끼울 수 없다. 코드 어디에도 `claude.use` 가 없다(grep 0건).
- 크기 한도 검사가 없다. localStorage 는 보통 출처당 약 5 MB(브라우저 값, 코드에 없음).

### 5.2 부르는 곳 (2026-12-20 grep)

| 열쇠 | 쓰는 곳 | 크기 감 |
|---|---|---|
| `settings` | `save.js` `setSetting` | < 1 KB |
| `last` | `flow.js:149,182`, `cup.js:308` | < 0.2 KB |
| `records` | `flow.js:234`, `tournament.js:501,516`, `menu.js:18` | < 1 KB |
| `cup` | `tournament.js:411,469,496` — 걸음마다 통째로 `set` | 약 2–3 KB (경기 7개) |
| `dream.0..2` | `dreamteam.js:228,247,254`, `params.js:350` | < 0.5 KB 씩 |
| `practice` | `practice.js:811,842` | < 0.5 KB |
| `autoTier` | `stage.js:289`, `quality.js:79` | < 0.1 KB |

- 컵은 `rev` 로 다른 창이 그사이 바꿨는지 본다(`isStale`, `tournament.js:483`) — 커리어도 같은 장치가 필요하다.
- 경기 **도중**은 저장하지 않는다. 새로 고치면 그 경기를 처음부터(`tournament.js:17-18` 주석). 커리어도 "경기 사이에만 저장"이 맞다.

### 5.3 크기 예산 (ARCHITECTURE 17.4, `tools/check.mjs` 663-770줄)

| 묶음 | 예산 | 2026-12-20 `node tools/check.mjs` |
|---|---|---|
| 타이틀까지 받는 `src/**` + `css/**` | 1.2 MB (FAIL) | **1.177 MB** — 남은 것 약 23 KB |
| 데이터 여섯 파일(`DATA_FILES`, check.mjs:270: roster.json · balance*.js · pitches.js) | 0.35 MB (FAIL) | **0.303 MB** — 남은 것 약 47 KB |
| 경기를 고른 뒤(시뮬레이션 · 경기 장면) | 따로 적음 | 0.672 MB |
| 화면을 열 때 받는 것(모드 화면 · 경기장 쇼) | 따로 적음 | 0.535 MB |
| 파일 하나 | 150 KB 넘으면 WARN | roster.json 192 KB 는 데이터라 뺌 |

규칙에서 나오는 것:
- 도전 모드 코드는 **글자 그대로의 동적 `import()`** 로만 닿아야 "화면을 열 때" 묶음에 들어간다(`lazyOnlySet`, check.mjs:713). 정적 import 하나가 타이틀 길에 닿으면 바로 FAIL 이다.
- `src/` 안의 파일 이름은 `[a-z0-9_]+.(js|css)` 만(check.mjs:743). **`src/` 에 `.json` 을 새로 두면 `names` FAIL**, 그리고 아무도 import 하지 않는 파일은 타이틀 예산에 센다(check.mjs:756 주석). 큰 커리어 데이터(나라 48 · 구단 · 이름표)는 (a) `src/` 의 `.js` 모듈로 동적 import 하거나 (b) `assets/` 아래 JSON 으로 두고 `fetch` 한다. 어느 쪽이든 `check.mjs` 의 예산 표에 새 줄이 필요하다(도구 담당).
- `text.js` (612줄, 열쇠 약 518)는 타이틀 길에 있다. 도전 모드 글자를 여기에 넣으면 23 KB 가 금방 찬다 → **도전 모드 전용 글자 표를 따로 두고 늦게 받는다**.
- roster.json 에 나라 40개를 더 넣으면 데이터 예산이 넘친다(지금 8팀 · 40명 = 192 KB). 월드컵 나라는 별도 파일로.

---

## 6. 화면(UI) 체계

### 6.1 화면 틀 (`src/ui/index.js`)

- `ui.show(name, params)` → `screenFn(name)` 의 화면 함수 → 보통 `ui.screen(spec)` (219줄) 한 번.
- `spec = { name, cls, step, title, sub, foot, back, silent, overlay, focus, focusKey, build(panel, kit), rows }`. `kit = { el, t, root, panel, item(node, opts), row(parent, r), close, focus, focused, sfx, alive }`.
- 고를 칸: `_addItem` (271줄) — `{ key, value, main, disabled, onFocus, onActivate, change(dir), tapFirst }`. 줄: `_row` (291줄) — `button` 과 좌우로 값을 바꾸는 `choice`.
- 이동: 키보드 · 패드는 bus `'menu:nav'` 의 `dir` = `up down left right ok back pause` (`index.js:374-380`, `core/input.js:137`). 칸 사이 이동은 화면 위치로 가장 가까운 칸(`spatialPick`, 24줄). 마우스 · 터치는 포인터.
- 확인 창 `ui.confirm` (156줄), 로딩 `ui.loading`, 알림 띠 `ui.banner`.
- 소리: bus `'ui:sfx'` `{ name }` — `ui_move` · `ui_ok` · `ui_back` 등.

### 6.2 다시 쓸 수 있는 것 · 없는 것

| 필요한 화면 | 쓸 것 | 없는 것 |
|---|---|---|
| 모드 목록 + 큰 그림 | `menu.js` 의 두 칸(`ui-cols`: 왼쪽 목록 · 오른쪽 설명), 배경 그림 `assets/ui/bg_<mode>.webp` 8장 | 고른 줄이 바뀔 때 오른쪽 그림이 바뀌는 것 |
| 목록 · 표(리그 순위, 선수 명단) | `ui-roster` 줄(`teamselect.js` `renderRoster` 47줄), 컵 대진표 상자(`cup.js` `fixtureBox` 23줄) | 줄이 많을 때 넘기기(스크롤 · 쪽), 열 정렬 표 |
| 능력치 막대 | 없음(진행 막대 `ui-bar` · `ui-bar-fill` 만, `cup.js:172`) | 막대 · 숫자 · 변화량(+2) 표시 |
| 양 팀 나란히 비교 | `vs.js` 의 양 팀 초상 줄 | 공격 · 수비 · 속도 · 기술 막대 비교 |
| 아래 단추 안내 줄 | `spec.foot` 칸은 있으나 **어느 화면도 쓰지 않는다**(수련 HUD 의 `ui-drill-foot` 하나뿐) | 장치별 글리프(키 · 패드 · 터치) 한 줄 |
| 탭 · 쪽 넘기기 | 없음. `menu:nav` 에 어깨 단추(L/R) · 보조 단추가 없다 | 새 방향 이름(`prev`/`next`/`alt`)과 `core/input.js` 의 패드 매핑 |
| 이름 입력 | 드림팀 이름(`dreamteam.js` `sanitizeName` 58줄, 글꼴 부분 집합 검사 `text.js` `clean`) | 패드로 쓰는 글자판 |
| 초상 | `ui.portrait(heroId, size)` — 그림 파일이 없으면 캔버스로 실루엣을 그린다(`portrait.js` `silhouette`, 체형별) | 영웅이 아닌 선수의 초상(지금은 `getHero` 로 찾는다, `portrait.js:29`) |

- 글자는 `t(key, vars)` (`text.js`). 없는 열쇠는 열쇠를 그대로 돌려준다. 글꼴 한글 부분 집합 밖의 기호는 쓰지 않는다(`text.js:3`).
- CSS 는 `css/ui.css` 하나에 판 · 단추. 색 토큰(CSS 변수)으로 다 빠져 있는지는 이 감사에서 세지 않았다 — 스킨 교체(소유자 12번 결정)를 하려면 확인이 필요하다.

---

## 7. 팀 데이터와 "8개" 가정

### 7.1 팀 모양

`{ id, name, nameEn, colors:{primary,secondary,accent}, flagDesc, motto, homePitch, captain, lineup:[5] }` — `validate.js:126` 이 열쇠를 정확히 이 아홉으로 요구한다(`sameKeys`). 구단 · 리그 · 연고지 · 수준 같은 칸은 없다.

### 7.2 박혀 있는 곳 (grep 결과)

| 어디 | 무엇 | 도전 모드에 끼치는 것 |
|---|---|---|
| `src/data/validate.js:14` · `tools/validate_roster.mjs:13` | `TEAM_IDS = [8개]`, 팀 수 8 · 영웅 수 40 · 팀마다 5명(122-143, 203줄) | 나라를 더하면 검사가 FAIL. 목록이 아니라 규칙으로 바꿔야 함 |
| `src/data/balance.js:589` · `tournament.js:81,91,434` | 컵 `teams: 8`, `createCup` 이 "데이터의 팀 수 = 8" 이 아니면 던짐 | 나라가 늘면 **지금 컵이 열리지 않는다**. 참가 팀을 고르는 단계가 필요 |
| `BALANCE.modes.cup.rounds = ['8강','4강','결승']`, `pitchPool` 8곳 | 대진 크기 고정 | 16 · 32강 월드컵은 새 로직 |
| `flow.js:76-77,152`, `params.js:32-33,384-385`, `practice.js:90`, `screens/practice.js:19,25,27,86`, `screens/cup.js:114,311`, `screens/vs.js:45`, `dreamteam.js:70`, `tournament.js:536`, `dev/mockmatch.js:16` | 기본값 `'kor'` · `'fra'` | 남아 있어도 깨지지 않음(있는 id). 나라가 바뀌면 손볼 것 |
| `teamselect.js` | 나라 카드 8 + 드림팀 3 + 무작위 한 화면 | 48개면 화면 하나에 안 들어감 → 대륙별 · 쪽 |
| `menu.js:16-23` `menuRecords` | 나라 id 만 센다 | 구단 기록은 따로 |
| `resolveTeam` · `resolveNational` (`data/index.js:222`) | 문자열은 로스터의 나라만 | 구단 · 리그 팀은 `CustomLineup` 꼴로 넘겨야 함 |
| 그림 이름 | `assets/ui/emblem_<id>.webp` · `emblem_<id>_s.webp` · `flag_<id>.webp` 8벌(manifest 에 있음, **지금 화면 코드는 쓰지 않음** — grep 0건), 초상 `portraits/<heroId>.webp`, 컷인 `cutins/<heroId>.webp` | 구단 문장은 독자 그림이 필요. 그리기 전까지는 색 · 모양으로 그려 내는 대체가 필요(초상처럼) |
| 짧은 이름 | 나라 = id 대문자(`KOR`), 드림팀 = 이름 앞 세 글자(`resolveCustom` 269줄) | 구단은 정해 줘야 함 |
| 색 충돌 | `resolveKits` (312줄): 거리 0.16 미만이면 원정이 보조색, 그래도 가까우면 흰 · 검정 | 그대로 쓸 수 있음 |

### 7.3 일반 선수가 팀에 들어가는 문제 (가장 큰 구조 문제)

`CustomLineup.lineup` 은 **로스터의 영웅 id 다섯**만 받는다(`checkCustomLineup`, `data/index.js:250-266`: 없는 id 면 던짐, 같은 영웅 둘 금지). 만든 선수 · 일반 선수 · 등급이 오른 영웅을 넣을 수 없다. 영웅을 찾는 곳은 시뮬레이션 밖에도 많다:

`players.js:253` (`makePlayer`), `chars.js:157,171` (모델), `placeholder.js` (외형), `hud.js:152,240,539` (이름 · 카드), `screens/result.js:85` (MVP), `screens/vs.js:35`, `screens/teamselect.js:36`, `portrait.js:29`, `audio/voice.js:280` (목소리), `stage/director.js:116` · `stage/jumbo.js:15` (전광판 이름), `tournament.js:556`, `practice.js:865`.

대부분 `try { getHero } catch` 로 감싸 있어 **던지지는 않고 빈 이름**이 된다. 고치는 길(설계서가 고른다):
- (가) 데이터 창구에 경기용 선수 목록을 등록하는 함수(`registerPlayers` 같은 것) — `getHero` 가 영웅과 등록된 선수를 같이 찾는다. 간단하지만 전역 상태라 `match` 직렬화(ARCHITECTURE 4장: "영웅은 heroId 로만 가리킨다")와 `deserialize` 에서 등록이 먼저 되어 있어야 한다.
- (나) `CustomLineup` 칸에 선수 정의를 통째로 싣고 `match.cfg` 에 남긴다 — `cfg` 가 직렬화되므로 다시 읽어도 같다. `makePlayer` 와 그림 · HUD 의 찾기 함수가 `cfg` 를 먼저 본다.
- 어느 쪽이든 sim · gfx · ui · audio 네 담당을 건드리는 L 크기 일이다.

---

## 8. 넓혀 쓸 시험 도구

| 도구 | 지금 하는 일 | 도전 모드가 더할 것 |
|---|---|---|
| `tools/simtest/modes_proof.mjs` (306줄) | 컵을 끝까지 자동으로, 걸음마다 저장 → 새 저장 객체로 다시 읽기(새로 고침 흉내), 같은 시드 → 같은 결과. 드림팀 규칙 · 저장. 수련 | 시즌 한 바퀴 · 이적 · 성장 · 상점 뽑기를 같은 꼴로: 저장 → 다시 읽기 → 같은 상태, 시드 → 같은 결과, 판 올림 |
| `tools/simtest.mjs` (스위트 14개, 32줄 `SUITES`) | data · matches · equiv · determinism · perf 등 | 만든 선수 · 일반 선수가 든 경기로 `determinism` · `equiv` (선수 정의가 `cfg` 에 실려 직렬화되는지) |
| `tools/simtest/difficulty.mjs` | 난이도 순서(쉬움 < … < 전설) | 리그 수준 사다리가 이기는 비율로 순서를 지키는지 |
| `tools/simtest/specials_proof.mjs` | 필살기 공식 | 강화판 필살기(위력 상향)의 식 |
| `tools/simtest/shots.mjs` · `controls_proof.mjs` | 슛 게이지 · 조작 | 주발 · 약발 벌점의 단위 검사 |
| `src/data/validate.js` · `tools/validate_roster.mjs` | 로스터 규칙 | 커리어 데이터(나라 · 리그 · 구단 · 이름표 · 공용 필살기)의 검사기 — 상표 · 실명 금지어 목록 포함 |
| `tools/check.mjs` | 크기 · 이름 · 층 규칙 | 커리어 묶음의 예산 줄, `claude.use` 쓰는 파일의 층 규칙 |
| `tools/shot.mjs` 프리셋 (`smoke pitches specials specials-all viewer labs ui mobile zero`) | `ui` 는 `params.js` 의 `SCREENS` 로 화면마다 한 장 | 새 화면들이 목록에 들어가면 저절로. 경기장 등급별 한 장씩 프리셋 |
| `tools/stadium_check.mjs` | 경기장 · 화질 단계마다 몫 예산 | 등급별(관중 수 · 층) 예산 |
| `src/scenes/viewer.js` (`?scene=viewer&ph=1`) · `stagelab.js` · `uilab.js` | 모델 · 경기장 · 화면 실험실 | 일반 선수 외형 고르기, 경기장 등급 바꾸기, 커리어 화면 미리보기 |

결정론 도구: `src/core/rng.js` 의 `makeRng(seed, salt)` · `rand` (mulberry32, 상태가 정수 하나 `{ s }`)는 그대로 저장할 수 있다 — 커리어의 뽑기 · 이름 생성 · 경기 결과에 같은 것을 쓰면 된다(ARCHITECTURE 11.5 "구현 고정").

빠른 결과 계산: 화면 없는 경기 한 판(전 · 후반 60초 = 7,200 틱)은 처리량 기준(15,000 틱/초, `simtest --min-tps`)으로 약 0.5초다. 12팀 리그의 한 라운드(다른 경기 5개)는 약 2.5초 — 컵처럼 진행 화면에서 나눠 돌리면 되지만, **아래 리그 여러 개를 동시에 돌리기에는 무겁다**. 내 리그 밖은 능력치로 점수를 뽑는 가벼운 식이 필요하다.

---

## 9. 소유자 요구 15개 → 있는 것 · 없는 것

크기: S = 하루 안, M = 며칠, L = 한 주 이상(지금 게임의 한 담당 묶음 규모). 위험은 지금 게임(타격감 · 예산 · 결정론)을 깨뜨릴 가능성과 모르는 것의 양.

| # | 요구 | 있는 것 | 없는 것 | 크기 | 위험 |
|---|---|---|---|---|---|
| 1 | 내 선수로 도전 모드 | 모드 틀(`flow.js` `LAZY` · `runX` · `afterX`), 컵의 저장 · 이어 하기 본보기 | 영웅이 아닌 선수가 경기에 들어갈 길(7.3절), 도전 모드 화면 · 저장 | L | 높음 — sim · gfx · ui · audio 네 담당의 찾기 함수를 바꾼다 |
| 2 | 국가 · 이름 · 외형 · 주발 · 포지션, 키 · 몸무게로 시작 장점, 포인트 배분 | 역할 칸(GK DF MF FW), 능력치 6개 · `statLerp`, 이름 거르기(`sanitizeName`), 체형 3 · 키 | 주발 · 몸무게 칸, 포인트 배분 화면, 능력치 막대, 외형 고르기 화면, 만든 선수 검사기 | M | 중간 — 키를 판정에 넣지 않는 규칙을 지키면 낮다 |
| 3 | 아마추어 → 프로 → 국가대표 → 월드컵 | 컵 대진 로직(8강 고정), 화면 없는 경기 러너(`createFixtureRunner`) | 리그(풀 리그 · 순위표 · 시즌), 리그 사다리, 국가대표 선발, 16 · 32강 월드컵 | L | 중간 — 경기 수가 많아 빠른 결과 식이 필요 |
| 4 | 미션 · 돈 · 상점에서 영웅 영입 | 시드 난수(`rng.js`), 경기 요약(`summarize` 8.7절 — 골 · 슛 · 패스 · 뺏기 · 회피 등 기록) | 미션 판정, 돈, 상점 화면, 영입한 영웅을 내 팀 칸에 넣는 길(드림팀 규칙 "나라 주장만 궁극기"와 충돌) | M | 낮음 |
| 5 | 낮은 확률, 영웅끼리 합성 | 없음 | 확률표 · 천장 · 중복 전환 · 합성 규칙, 확률을 화면에 밝히기 | M | 중간 — 아동 대상 표현(뽑기 → '스카우트') 규칙 |
| 6 | SSS 까지, 등급마다 옷 색 · 차별점 · 필살기 증가 | 필살기 칸 다섯(빈 칸이 차는 방식으로 표현 가능, 2.4절), `outline.js` 의 `uTint` · `uRim` | 등급 데이터, 등급별 능력치 보정, 영웅 옷 색 바꾸기(지금 금지 · 마스크 없음), 같은 칸 둘째 필살기(입력 변경 필요) | M (칸 차기) – L (같은 칸 여럿) | 중간 — 등급 능력치가 균형(`TEAM_BALANCE_MAX`)과 난이도를 흔든다 |
| 7 | 내 캐릭터 성장(훈련 · 경험치) | 수련 10과제(`practice.js`, 과제 판정 `drillTick`), 경기 기록 | 경험치 · 레벨, 훈련으로 능력치 오르기, 성장 곡선 | M | 낮음 — 경기 사이에만 바꾸면 결정론 그대로 |
| 8 | 필살기 배우기, 왼발 · 오른발 · 드리블 · 슛 세기 · 헤딩 | 필살기 칸, `tech` · `shot` · `power` 가 나눠 맡은 것(2.2절) | 주발 · 약발 sim 읽기(`footFor`), `dribble` · `shotPower` · `heading` 분리, 공용 필살기 묶음 | M | **높음** — 슛 · 헤딩 식은 지금 타격감 작업(FOOTBALL2 · FEEL)이 고치는 중인 바로 그 자리다 |
| 9 | 동네 → 조기축구 → 실업 → K3 · K2 · K1 → 주요 리그, 이적 조건 · 연봉 · 인기도, 실제 팀 | `CustomLineup` 꼴(이름 · 색 · 5명), `resolveKits` | 리그 · 구단 데이터(연고 도시 이름 · 독자 문장 · 지어낸 선수 이름), 이적 · 연봉 · 인기도 규칙, 에디트 모드(이름 바꾸기 · 파일 내보내기 / 들여오기) | L | 중간 — 이름 · 상표 규칙, 데이터 양(예산 5.3절) |
| 10 | 월드컵 나라 전부 | 나라 8 + 영웅 40, 문장 · 깃발 규칙(FABLE 2.3) | 나라 약 40개 더(영웅 없이 일반 선수 팀으로), 깃발 그리기, `TEAM_IDS` 8 고정 풀기, 컵이 "팀 = 8" 이 아니면 던지는 것 고치기 | M (데이터 · 검사) – L (그림) | 중간 — 검사기 · 컵이 지금 그대로면 깨진다 |
| 11 | 컵 · 월드컵 · 리그 모드 따로 | 컵(8강) | 리그 모드, 월드컵 모드(조별 + 토너먼트), 참가 팀 고르기 | M | 낮음 |
| 12 | 그 시절 콘솔 축구 메뉴 느낌 | 화면 틀 · `menu:nav` · 소리 이름, 배경 그림, FABLE 2.2 의 구성 규칙 | 아래 단추 안내 줄, 능력치 막대 비교, 고른 줄의 큰 그림, 어깨 단추 탭, 스킨 토큰 정리 | M | 낮음 — 타이틀 예산(23 KB 남음)이 실제 한계 |
| 13 | 일반 선수 머리 · 키 · 인종 · 덩치 차이 | 대역 인형(키 · 체형 3), 관중의 피부색 6가지 GLSL | 피부색 칸(지금 고정), 머리 도형, 얼굴 몇 가지, 등번호, 외형 생성기(나라는 가중치만) | M | 낮음 — 예산 여유 큼(3.4절) |
| 14 | 동네 운동장 → 간판 · 관중 · 경기장 품질 상승 | 관중 밀도 · 층 · 소품 배치 · LED 띠 · 전광판 · 밤 · 연출, `dirt` 경기장 | "테마 × 등급" 분리(표가 경기장 id 로 찾음), 등급별 관중 수, 지어낸 스폰서 간판 글자, 학교 운동장 바닥 | M–L | 중간 — 막 끝난 경기장 작업과 그 검사기(`stadium_check`)를 다시 연다 |
| 15 | 이적하면 서명, 환영 기사(동네 수준부터) | 확인 창 · 화면 틀, 글자 표 | 서명 화면, 신문 기사 틀(등급별 지면 크기 · 지어낸 신문 이름), 기사 글 생성(이름 · 구단 · 수치 끼우기) | S–M | 낮음 |

### 9.1 공통으로 먼저 풀어야 할 것 (모든 단계의 바닥)

1. **선수 정의를 경기에 싣는 길** (7.3절, L). 첫 단계(만든 선수 + 동네 리그)부터 필요하다.
2. **저장 인터페이스 하나 + 비동기 백엔드** (5.1절). 지금 `save.js` 는 동기 · 판 올림 없음 · 크기 검사 없음.
3. **늦게 받는 묶음 규칙** (5.3절): 커리어 코드 · 데이터 · 글자는 모두 동적 import, `check.mjs` 에 예산 줄.
4. **"8개" 가정 풀기** (7.2절): 검사기 · 컵 크기 · 팀 고르기 화면.
5. 능력치를 새로 나누는 sim 변경(2.3절)은 **타격감 · 축구 감각 작업이 끝난 뒤**에 한다. 지금 `shoot.js` · `actions.js` · `combat.js` 는 다른 작업자가 고치고 있다(이 감사 중에도 `balance.js` 가 바뀌었다).
