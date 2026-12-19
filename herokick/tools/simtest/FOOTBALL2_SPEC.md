# FOOTBALL2_SPEC — 축구 감각 2 (football bundle 2) 설계서

이 문서는 축구 감각 2 제작(2부)이 구현할 **유일한 설계서**다. 제작 작업은 이 문서의 숫자, 키 이름, 파일 담당, 검사 기준을 그대로 따른다. 숫자를 바꿔야 하면 이 문서를 먼저 고치고(검수 단계 소유), 그다음 코드를 고친다.

- **근거**: 공·슛 점검 BS-01..BS-13(지표 A–I), 뺏기·경기장 점검 SP-01..SP-10, `docs/FEEL_SPEC.md` 3.1절 S0–S5와 F-항목, `docs/NEXT.md` '축구 감각 2로 넘김' 목록, GDD 5장·6.5–6.7장, 2026-12-19 오전 트리의 코드.
- **소유자 요청** (이 문서가 답하는 것):
  - (a) 공이 실제 축구처럼 굴러가야 한다. 슛 게이지 임팩트에 정확히 맞으면 강슛. 경기장이 더 넓어야 하는가? 공을 너무 쉽게 뺏고 빼앗겨서 패스·슛이 어렵다.
  - (b) 축구 지능(사람 팀, 컴퓨터 팀 모두)을 높여 멍청한 축구를 없앤다. 오버헤드킥, 헤딩 슛, 감아차기, 무회전 슛을 멋있게. 역대 월드컵 공인구 느낌의 공을 넣는다.
  - (c) 그래픽보다 타격감, 박진감, 아케이드 느낌이 중요하다. 소유자가 예로 든 옛 축구 게임 두 편은 **느낌의 기준일 뿐**이다. 이름, 그림, 모드, 고유 기술은 하나도 가져오지 않는다. 이 문서의 기술은 모두 일반적인 축구 기술(감아차기, 칩슛, 무회전, 오버헤드, 다이빙 헤딩)이다.
  - 계속 지켜야 하는 앞선 요청: 선수 전환 수동/반자동/자동, 패스·크로스 방향 보조(측면 크로스 → 문전 헤딩), 방향 슬라이딩과 어깨치기, 양 팀 모두 실제 축구 같은 AI.
- **공 디자인 규칙**: `src/data/balls.js` 의 공은 시대 느낌만 빌린 **창작 디자인**이다. 공식 이름, 로고, 무늬 그림을 쓰지 않는다. UI 글자에도 '공인구', 대회 이름, 제조사 이름을 쓰지 않는다(8장 문구 참고).

## 0. 공통 규칙

### 0.1 단위와 이름
- 1틱 = 1/60초(`BALANCE.tickRate` 60). 길이는 m, 속도는 m/s, 각속도는 rad/s.
- '분당'은 `simtest` 와 같이 **플레이 분**이다. `phase === 'play'` 인 틱 수 ÷ 3600.
- '경기당'은 `simtest` 기본 경기(`--half` 기본값, 전후반) 한 판이다.
- 좌표: +X 는 팀 0 이 공격하는 쪽, Z 는 터치라인 방향, Y 는 위. `L = BALANCE.field.halfLength`, `W = BALANCE.field.halfWidth`.
- 각도 θ(태클 각도): 공 가진 선수의 몸 방향(빠르기가 2 m/s 넘으면 달리는 방향)과 '공 가진 선수 → 수비' 벡터 사이의 각. 0° 는 정면, 180° 는 바로 뒤.

### 0.2 공 주인 바뀜 지표 (P1) 정의
- **공식 지표** `possessionChangesPerMin`: `possession` 사건 중 `prevTeam !== -1 && team !== prevTeam && how !== 'kickoff' && how !== 'drop'` 인 것의 수 ÷ 플레이 분. 골 뒤 킥오프는 공을 '뺏은' 것이 아니므로 세지 않는다.
- **보조 지표** `possessionChangesRawPerMin`: 지금 `simtest` 방식(킥오프 포함). 기록만 하고 판정하지 않는다.
- 지금 값: 공식 10.23, 보조 12.05(SP 점검, 44×28, AI 대 AI).
- `tools/simtest.mjs` 의 `possChanges` 계산(233행 부근)을 공식 정의로 바꾸고, 보조 값을 같이 출력한다(0단계).

### 0.3 결정론과 순수성
- 새 난수는 모두 `match.rng.sim`(물리·판정) 또는 `match.rng.ai`(AI 결정)에서 뽑는다. `Math.random`, `Date` 금지.
- 무회전 흔들림처럼 공 상태에 붙는 새 칸은 `physics.copyBall` 이 복사해야 한다. 예측(`predictBall`, `predictPath`, `simulateLaunch`)이 실제와 같은 길을 그려야 한다.
- 같은 시드, 같은 설정(공 id 포함), 같은 입력 기록이면 같은 경기다.
- `src/sim/actions.js` 의 `aimLatched` 매개변수 이름 `windowTicks` 는 바꾸지 않는다(sim-pure 검사). 파일을 나눌 때(9장 0단계)도 이 이름을 그대로 옮긴다.
- 해시 기준값은 9장에 적힌 단계 끝에서만 다시 만든다.

### 0.4 이 문서의 키 표기
- `BALANCE.x.y` 는 `src/data/balance.js` 의 값이다. 9장 0단계에서 `shot`, `aerial`, `gk`, `input` 은 `src/data/balance_shot.js` 로, `ai`, `special` 은 `src/data/balance_ai.js` 로 옮긴다. 옮긴 뒤에도 `BALANCE.shot` 처럼 같은 경로로 읽는다.
- '새' 는 새로 만드는 키, '바꿈' 은 값만 바꾸는 키, '지움' 은 없애는 키다.

---

## 1. 경기장 크기

### 1.1 결정: 48 × 30 m (`halfLength 24`, `halfWidth 15`)

| 크기 | 넓이 | 끝에서 끝 달리는 시간 | 공식 바뀜/분 | 경기당 슛 | 경기당 골 | 필살 골 비중 | realism FAIL |
|---|---|---|---|---|---|---|---|
| 44×28 (지금) | 1.00 | 1.00 | 10.23 | 12.6 | 5.63 | 86.7% | 5 (R4, R10a, R10b, R14, R16) |
| **48×30 (늘이기만)** | **1.17** | **1.09** | **9.91** | **10.0** | **3.96** | **84.2%** | **4** (R4, R10a, R10b, R16; R14 통과 9.5%) |
| 48×30 (배치도 비례) | 1.17 | 1.09 | 9.28 | 9.8 | 4.83 | 86.2% | 6 (+R7a, R23) |
| 50×31 | 1.26 | 1.14 | 9.65 / 9.40 | 10.2 / 9.4 | 4.50 / 4.83 | 90.7% / 80.2% | 4 / 7 (+R19, R23) |
| 52×32 | 1.35 | 1.18 | 9.46 / 9.29 | 10.4 / 9.8 | 3.96 / 4.29 | 91.6% / 79.6% | 4 / 8 (+R19, R23, R27a) |

(SP 점검, 크기마다 AI 대 AI 24경기. '늘이기만' 은 `BALANCE.field` 만 바꾼 것, '비례' 는 선 기준 규칙 없이 배치를 비율로 늘인 것이다. 각 칸의 '/' 는 늘이기만 / 비례 순서다.)

**왜 48×30 인가**
1. 넓이만으로는 바뀜이 3–9% 줄 뿐이다. 바뀜 목표 4–7(2장)은 넓이가 아니라 받기·가로채기 규칙으로 맞춘다. 경기장은 '패스할 틈'을 조금 주는 보조 수단이다.
2. 48×30 은 R10a·R10b(문전 인원)와 R14(빈 골문)가 좋아지고 R14 가 통과한다. 사람이 패스 길을 볼 여유(압박자와의 거리)도 조금 는다.
3. 더 크게 하면 손해가 커진다.
   - 끝에서 끝 시간이 늘어 슛·골이 준다(52×32 에서 골 3.96). 슛 사이 긴 공백(FEEL C10 p90 ≤ 30초)을 지키기 어렵다.
   - 스프린트 비율 R19(12–22%), 대형 이탈 R23, 전설 난이도 공 쫓기 R27a 가 비례 배치에서 깨진다.
   - 카메라가 같은 시야각으로 더 많이 따라다녀야 하고, 휴대폰 화면에서 선수가 작아진다.
   - 스태미나(스프린트 소모 20/초)가 같은 전술에서 더 빨리 바닥난다.
4. 48×30 에서 준 슛과 골(경기당 슛 12.6 → 10.0)은 4·5장(게이지, 중거리, 감아차기, 무회전)과 7장(AI 중거리 슛)으로 되찾는다. 목표는 FEEL C1(플레이 분당 슛 3–4)과 C4(16 m 밖 슛 경기당 1–2.5)다.

### 1.2 중력 20 유지
- GDD 5.1 은 중력 20 을 44 m 경기장(실제의 0.42배)에 맞췄다. 48 m 는 실제의 0.457배라 비례로는 21.8 이 된다.
- 바꾸지 않는다. 차이 9% 는 눈에 보이지 않는다. 반면 로빙·크로스·공중 창(`aerial.windowTicks` 20), GK 다이빙 시간, 모션 클립 박자, `simulateLaunch` 로 푸는 모든 각도가 다 바뀐다. 달의 7 도 그대로 둔다.

### 1.3 좌표를 옮기는 규칙 (데이터로)
44×28 기준으로 쓴 좌표를 세 종류로 나눈다. 0단계(9장)에서 코드의 숫자 상수를 아래 식으로 바꾸어 두면, P 단계는 `BALANCE.field` 와 중원 값만 바꾸면 된다.

| 종류 | 규칙 | 해당 |
|---|---|---|
| **선 기준** (골·박스 주변) | 골라인까지의 거리를 지킨다. `x' = sign(x)·(L − d)`, `d = 22 − |x|` | 골문, 골 에어리어, 박스 안 AI 자리, 크로스 목표, GK 구역, 슛 거리 기준 |
| **중원 비례** | `|x| ≤ 14` 는 `x' = x·kMid`, `kMid = (L − 8)/14` (48 m 에서 1.1429). 14 넘으면 선 기준 | 출발 자리, 대형 칸, 압박선, 침투 한계 |
| **폭 비례** | `|z| ≤ 5.5` 는 그대로, 넘으면 `z' = sign(z)·(5.5 + (|z| − 5.5)·kW)`, `kW = (W − 5.5)/8.5` (30 m 에서 1.1176) | 측면 폭, 크로스 구역 폭, 터치라인 가까운 자리 |

- 새 파일 `src/data/fieldmap.js`(0단계): `export const BASE = { L: 22, W: 14 }`, `fromLine(d)`, `midX(x)`, `wideZ(z)`, `fieldBox()`(박스 사각형). `BALANCE.field` 를 읽는다. sim·gfx·도구가 같이 쓴다.
- `balance.js` 맨 위에 `const FL = 24, FW = 15;` 를 두고 `field.halfLength: FL` 처럼 쓴다. 선 기준 값은 `FL - 10` 처럼 식으로 쓴다(예: `boxGuardX: FL - 10`). 크기를 다시 바꿀 때 한 줄만 고치면 된다.

### 1.4 바꿀 곳 전체 목록

**BALANCE (P 담당, 48×30 값)**

| 키 | 지금 | 48×30 | 규칙 |
|---|---|---|---|
| `field.halfLength` / `halfWidth` | 22 / 14 | **24 / 15** | — |
| `field.goal`(halfWidth 2.75, height 2.4), `field.goalArea`(depth 7, halfWidth 6) | | 그대로 | 선 기준(크기 불변) |
| `field.spawn.GK.x` | −20.5 | −22.5 | 선 기준 |
| `field.spawn.DF.x` / `MF.x` | −11 / −3.5 | −12.6 / −4.0 | 중원 비례 |
| `field.spawn.FW1`, `FW2` | (−1.2, ∓6.5) | (−1.37, ∓6.62) | 중원·폭 비례 |
| `ai.formation.attack.*`, `ai.formation.defend.*` 의 `xMin`, `xMax` / `zMax`, `zWide`, `zTuck`, `zBase`, `switchAbsZ` / `behind`, `ahead` | | 규칙대로 | x: 중원·선 / z: 폭 / 거리: ×kMid |
| `ai.formation.attack.tuckFromX`, `tuckBallZ` | | 규칙대로 | |
| `ai.box.triggerX`, `anyX`, `goX`, `keepX`, `near.x`, `far.x`, `edge.x` / `triggerAbsZ` | | 선 기준 / 폭 | |
| `ai.run.maxX` | | 선 기준 | |
| `ai.utility.shoot.minX`, `dribble.dfMaxX`, `dribble.cornerX`, `dribble.cornerAbsZ`, `cross.deepX`, `cross.minAbsZ`, `cross.waitAbsZ`, `cross.waitBoxX`, `cross.minX`, `clear.ownZoneX` | | 규칙대로 | |
| `ai.utility.shoot.maxDist` 24 | | 26 | 7장(중거리) |
| `ai.defend.dfMaxX`, `lastX[]`, `lastTriggerX`, `lastBoxX`, `lastBoxZ`, `lastMaxX`, `markFarX`, `dfWideZ`, `boxGuardX`, `boxGuardZ` | | 규칙대로 | |
| `pass.cross.zone.minX`, `zone.minAbsZ`, `boxCentre.x`, `boxReceiver.minX`, `boxReceiver.maxAbsZ`, `targets.near/far/spot.x`, `clamp.minX/maxX` | | 선 기준 / 폭 | |
| `camera.views.diagonal.clampX` own 15.5 / attack 14.5, `clampZ` 6.5 | | 17.5 / 16.5, 7.5 | `L − 6.5`, `L − 7.5`, `W − 7.5` |
| `camera.views.broadcast.clampX/Z` 15 / 7 | | 17 / 8 | `L − 7`, `W − 7` |
| `camera.views.close.clampX` 16 / 15, `clampZ` 7 / 6 | | 18 / 17, 8 / 7 | 같은 차이 |
| `camera.target.clampX/Z` 15 / 7 (`sim/time.js` 도 읽음) | | 17 / 8 | `L − 7`, `W − 7` |

**코드 상수 (0단계가 식으로 바꾸고 값은 그대로 둔다)**

| 파일 | 지금 | 바꿀 식 |
|---|---|---|
| `src/sim/time.js` 58행 화면 밖 판정 `|dx| > 17`, `|dz| > 11` | 숫자 | `L − 5`, `W − 3` (48×30: 19, 12) |
| `src/sim/fallback.js` `SHOT_RANGE = 14` | 골까지 거리 | 그대로(거리는 크기와 무관). 주석에 '거리' 라고 적는다 |
| `src/sim/actions.js` 1714행 `>= 20`(긴 패스 정의) | 거리 | 그대로 |
| `src/sim/ai/field.js` `LOB_MAX_X 12`, `ASSIST_ZONE_X 8` | 숫자 | `L − 10`, `L − 14` |
| `src/sim/ai/team.js`, `gk.js`, `util.js`, `keeper.js`, `combat.js`, `switching.js`, `specials/*.js`, `players.js`, `debug.js` 의 좌표 숫자 | 숫자 | 규칙표대로. 0단계가 `grep -nE '\b(1[0-9]|2[0-2])(\.[0-9])?\b'` 로 찾고 하나씩 판단해 목록을 커밋 메시지에 남긴다 |
| `src/ui/practice.js` `PARK0`, `PARK1`, `GK0`, `GK1`(±20.5), 드릴 공 자리(예 406행 `x: 11.4, z: -9`) | 숫자 | `fromLine`, `midX`, `wideZ` |
| `tools/simtest/controls_proof.mjs`, `specials_proof.mjs`, `modes_proof.mjs`, `realism.mjs`, `realism_probe.mjs` 의 고정 자리 | 숫자 | 같은 식(박스 기준 자리는 `fromLine`) |

**경기장 위험 요소 (`src/data/pitches.js`, P 담당)**: 비율·선 기준 칸으로 바꾸고 경기 시작 때 실제 좌표로 푼다(`src/sim/hazards.js` 가 푼다).

| 요소 | 지금 | 새 데이터 | 48×30 값 |
|---|---|---|---|
| beach `tide.zone` z −14..−9.5 | 좌표 | `fromTouch: [0, 4.5]`(터치라인에서 안쪽 거리) | z −15..−10.5 |
| moon `meteor.area` xMax 17, zMax 11 | 좌표 | `inset: { x: 5, z: 3 }` | 19, 12 |
| volcano `vent` (±9, ±6) r 1.6 | 좌표 | `fx: 9/22, fz: 6/14` | (±9.82, ±6.43) |
| palace `bumper` (±11, ±12.6) r .5 | 좌표 | `fx: 0.5`, `fromTouch: 1.4` | (±12, ±13.6) |
| desert `gust`, beach/desert `softSand` | 전역 | 그대로 | — |

**그림·소리 (경기장 작업과 겹침)**
- 이미 `BALANCE.field` 를 읽는 파일(그대로 따라온다): `src/gfx/stage/pitch.js`, `goals.js`, `props.js`, `hazards.js`, `director.js`, `crowdfx.js`, `crowdmood.js`, `src/gfx/fx/hazardfx.js`, `src/gfx/camera.js`, `camera/director.js`, `camera/follow.js`, `camera/shots.js`, `src/audio/crowd.js`, `src/ui/hud.js`(미니맵), `src/scenes/simview.js`, `stagelab.js`.
- 숫자로 박힌 곳(P 가 고친다. **경기장(stadium) 작업이 끝난 뒤에만**): `src/gfx/stage/boards.js` 141–144행, `src/gfx/stage/crowd.js` 29행·443행, `src/gfx/stage/ambient.js` 56행 `R(-24, 24)`·`R(-15.5, 15.5)`(이미 넓어 그대로 둘 수 있음, 확인만), `assets/props/layouts.json` 의 자리. 경기장 작업이 아직 돌고 있으면 P 는 크기 변경(P1)을 P 단계 마지막으로 미루고 그 전까지 44×28 에서 일한다.
- 광고판·관중석 고리는 `W + 1.5` 보다 바깥, 골 뒤 소품은 `L + 2` 보다 바깥이어야 한다.

### 1.5 아무것도 경기장 밖에 남지 않았는지 확인
- **새 검사 묶음 `pitchfit`**(`tools/simtest/pitchfit.mjs`, `node tools/simtest.mjs pitchfit`): 같은 프로세스에서 `BALANCE.field` 를 44×28, 48×30, 52×32 로 바꾸어(검사 안에서만) 세 번 돈다. 각 크기에서:
  1. 출발 자리, 킥오프 자리, 크로스 목표, AI 대형 칸(공격·수비 모든 칸의 min/max), `boxGuard`, `lastX`, 연습 모드 자리 전부가 `|x| ≤ L − 0.5`, `|z| ≤ W − 0.5`.
  2. 위험 요소의 중심 ± 반지름이 `|x| ≤ L − 0.3`, `|z| ≤ W − 0.3`(밀물만 터치라인에 붙어도 됨).
  3. 카메라: 각 시점의 `clampX + 6 ≤ L + 2`, `clampZ + 6 ≤ W + 1.5`(화면 가운데가 경기장 밖을 오래 비추지 않음). `camera.target.clamp` 도 같다.
  4. 박스 기준 값: `L − boxGuardX`, `L − cross.targets.*.x` 등이 44×28 과 같은 값(±0.01).
  5. 2분 경기 1판(AI 대 AI, 8개 경기장): `bounds` 0, 공이 아닌 선수가 `out` 상태가 아닌데 `|x| > L + 1.5` 또는 `|z| > W + 1.5` 인 틱 0.
- **그림 확인**: `node tools/shot.mjs --preset pitches` 에서 8개 경기장 모두 선·골·광고판·소품이 겹치지 않음을 사람 눈으로 본다. `stagelab` 에 크기 표시를 켜서 광고판 고리가 `W + 1.5` 바깥인지 숫자로 찍는다(`tools/stadium_check.mjs` 에 `boardsOutside` 검사 추가, 경기장 작업 끝난 뒤).
- **통과 기준**: `pitchfit` FAIL 0. 세 크기 모두 통과해야 한다(다음 크기 변경이 숫자 하나로 끝나는지의 증명).

---

## 2. 공 주인 바뀜 균형

### 2.1 목표
- 공식 바뀜(0.2절) **분당 4–7, 가운데 5.3**. `BALANCE.match.targets.possessionChangesPerMin` 을 `[8, 12]` → **`[4, 7]`** 로 바꾼다(바꿈).
- 넉다운 **분당 4–6 유지**(`knockdownsPerMin [4, 6]` 그대로). 싸움은 줄이지 않는다. 싸움에서 진 쪽이 시간이나 자리를 잃게 한다(2.9절).
- 패스: 전체 성공률 `passCompletion [0.62, 0.8]` → **`[0.72, 0.86]`**. AI 팀 75–86%, 사람 팀(똑똑한 봇, 반자동) 72–84%, 두 팀 차이 ≤ 8%p.
- 공 가진 동안 패스 수: AI 2.2–3.8, 사람 봇 1.8–3.5. 3번 넘게 이어진 패스 비율 ≥ 30%(FEEL P2). realism `W2a` ≥ 1.6, `W2b` ≤ 0.38.
- 사람 소유 시간 p50 ≥ 3초(FEEL P6), 한 팀의 공 소유 구간 p50 ≥ 5초.

### 2.2 원인별 예산 (공식 바뀜, 분당)

| 원인 | 지금 (44×28) | 목표 | 주된 수단 |
|---|---|---|---|
| 날아가는 패스 가로채기(땅볼 4.02 · 공중 .32 · 빗나감 .19 · 굴절 .18) | 4.71 | **≤ 1.7** | 2.6 가로채기 반경, 2.7 패스 속도, 2.10 사람 패스, 7장 AI 패스 거르기 |
| 노출된 공 찌르기(poke) | 1.23 | **≤ 0.35** | 2.3 받기 보호, 3.5 드리블 터치, 2.5 각도 |
| 몸싸움(제자리 다툼 .15 · 슬라이딩 .56 · 어깨 .25 · 잽 .27) | 1.23 | **0.8–1.1** | 2.5 각도, 2.9 싸움 비용(넉다운은 유지) |
| 공격 끝(GK 잡기 1.02 · 블록 .55 · 클리어 .55 · 리바운드 .14) | 2.26 | **1.6–2.0** | 슛이 늘어 GK 잡기는 조금 늘 수 있다. 블록은 2.6 높이 규칙 |
| 필살기 | .72 | **≤ 0.5** | 7장 필살 횟수 8–12 |
| **합계** | **10.15** | **4.5–6.0** | |

BALANCE 값만 바꾼 시험(받기 노출 2틱, 스프린트 노출 2틱, 땅볼 도착 10/12, 받기 반경 .7, 다툼 .05/.25 를 모두 합침)의 최저가 8.86 이었다. 그래서 아래의 **규칙 변경**이 필요하다.

### 2.3 받기 보호 창 (새)
- `BALANCE.dribble.protect = { ticks: 18, interceptTicks: 12, survivedTicks: 12, frontArc: 1.0472 }` (새)
- 깨끗한 받기 뒤 `ticks` 동안 공 가진 선수에게 보호(`p.protect` 틱 수, 상태 칸, `copy`·해시에 포함)를 준다. 깨끗한 받기의 조건: 받는 선수가 패스 대상이고(`b.pass.to === p.id`) 상대 빠르기 `rel ≤ 0.8·p.d.trapMax`. 패스 대상이 아니면서 받으면(가로채기) `interceptTicks`.
- 보호 중에는:
  - 상대의 찌르기(poke)와 제자리 다툼 굴림(`combat.js pokes()`)을 하지 않는다.
  - 슬라이딩과 어깨치기는 공 가진 선수의 몸 방향 ±60°(`frontArc`) 안에서 들어온 것만 공을 따낼 수 있다. 밖에서 들어온 슬라이딩이 몸에 맞으면 지금처럼 넘어뜨리지만(넉다운) 공은 깨끗한 탈취가 아니라 흘러나간다.
  - 타격(잽·훅 등)은 그대로 된다. 싸움은 막지 않는다.
- 나쁜 받기(`rel > 0.8·trapMax`, 또는 방향 퍼스트터치가 아닌데 공이 1 m 넘게 튐)는 보호가 없다. 노출 6틱은 지금처럼 남는다.
- 보호는 드리블 노출(3.5절)보다 우선하지 않는다. 스스로 길게 치고 나간 공(노출)은 보호가 끝난다.

### 2.4 몸으로 지키기 (shielding, 바꿈·새)
- `BALANCE.dribble.shieldArc` 2.0944(120°)는 `BALANCE.dribble.shield.arc` 로 옮긴다(옛 키는 0단계에서 별칭으로 남기고 P 단계 끝에 지움).
- `BALANCE.dribble.shield = { arc: 2.0944, stanceArc: 3.1416, stanceMaxSpeed: 3.0, contestScale: 0.5, stanceContestScale: 0.3, bargeScale: 0.8 }` (새)
- 공 가진 선수가 수비를 등지면(수비가 뒤쪽 `arc` 안) 찌르기 불가(지금 규칙), 제자리 다툼 확률 ×0.5.
- **버티기 자세**: 빠르기 ≤ 3.0 m/s, 스프린트·차지 아님 → 뒤쪽 막는 호가 180°로 넓어지고 다툼 확률 ×0.3, 어깨치기 포이즈 피해 ×0.8. 그림은 `p.shield = 1` 상태 칸을 모션이 읽어 몸을 기울인다(모션 작업에 요청, 없으면 지금 자세).
- 버티기는 멈춰 있는 것이 이득이 되지 않도록 2.8절(가만히 선 공 압박 강화)과 짝이다.
- AI 공 가진 선수: 2 m 안에 상대가 있고 패스·슛 길이 없을 때 버티기를 최대 60틱 쓰고, 그 뒤 반드시 패스·돌기·드리블을 한다(A 단계).

### 2.5 태클 각도별 성공 (바꿈)

| 동작 | 정면 θ ≤ 60° | 옆 60–120° | 뒤 > 120° | 비고 |
|---|---|---|---|---|
| 제자리 다툼(10틱마다 굴림) | `p = clamp(0.08 + 0.035·(수비 − 기술), 0.02, 0.30)` | p × 0.7 | 0 (막는 호) | `combat.steal.contestBase` .1 → **.08**, `perStat` .04 → **.035**, `max` .4 → **.30** |
| 노출된 공 찌르기 | 자동(지금처럼 `pokeRange` + 반지름 = .95 m 안) | 자동 | 0 | AI 는 공이 노출된 지 `ceil(reactionTicks/3)` 틱 뒤에만(쉬움 8, 보통 5, 어려움 3, 전설 2). 사람은 바로 |
| 슬라이딩 깨끗한 탈취 | `cleanSteal`(수비 스탯 .3–.75) × 1.0 (θ ≤ 45°) | × 0.85 (45–110°) | × 0 (110° 넘음: 공은 흘러나가고 공 가진 선수는 넘어짐) | 새 `combat.slide.angleScale: [[0.7854, 1.0], [1.9199, 0.85], [3.1416, 0]]` |
| 어깨치기 | 넉백·포이즈 피해 × 0.8 | × 1.15 | 지금처럼 불가(`bargeBehindDot`) | 새 `combat.barge.angleScale: { front: 0.8, side: 1.15 }`. 결과는 지금의 포이즈 규칙 그대로(새 확률식 없음) |

### 2.6 가로채기 반경: 공 빠르기와 높이 (새)
- `BALANCE.trap.intercept = { radiusSlow: 0.9, radiusFast: 0.55, speedSlow: 9, speedFast: 20, fastFootMaxY: 0.55, fastFrom: 14, trapScale: 0.8, nearKicker: { radius: 2.8, ticks: 5 } }` (새)
- 패스 대상이 아닌 선수(가로채는 쪽, 같은 팀 다른 선수 포함)의 받기 반경: `r = lerp(0.9, 0.55, clamp((v − 9)/11, 0, 1))`, 받을 수 있는 상대 빠르기 `p.d.trapMax × 0.8`. 패스 대상은 지금처럼 `radiusTarget` 1.25.
- 공이 14 m/s 이상이면 가로채는 쪽은 공 높이 ≤ 0.55 m(발)에서만 받는다. 그보다 높으면 몸에 맞아 굴절(`bodies()`, 지금 규칙)만 된다.
- 찬 순간 차는 선수에게서 2.8 m 안에 있던 상대는 처음 5틱 동안 받을 수 없다(다리가 나가는 시간). 몸에 맞는 굴절은 된다. 점검에서 가로채기의 63–67% 가 차는 선수 3 m 안에서 났다.
- 구현: `actions.js capture()` 의 반경·빠르기 판정과 `trapBall` 직전 조건. `b.pass.kickX/kickZ/kickTick` 를 공 상태에 둔다(`copyBall` 포함).

### 2.7 패스 빠르기 (바꿈)
- `pass.ground.arriveSpeed` 7.5 → **9.0**, `firmArriveSpeed` 9.5 → **11.0**. `speedMin` 8, `speedMax [15.5, 21]` 그대로.
- `groundPassSpeed` 는 3장 새 굴림 물리(미끄럼 → 구름)로 다시 푼다. 같은 식이 `ai/field.js` 에서도 쓰이므로 이름과 인자는 그대로 둔다.

### 2.8 AI 압박 세기와 가만히 선 공 (바꿈·새, A 단계)
- 난이도별 새 칸 `ai.difficulty.<d>.press`:

| | 쉬움 | 보통 | 어려움 | 전설 |
|---|---|---|---|---|
| `contain` (m, 지금 `CONTAIN_DIST` 2.6) | 3.2 | 2.8 | 2.5 | 2.3 |
| `lungePerSec` (지금 `LUNGE_CHANCE` .35/판단) | 0.15 | 0.25 | 0.35 | 0.45 |
| `escalateTicks` | 120 | 75 | 60 | 48 |
| `pressers` (그대로) | 1 | 1 | 2 | 2 |

- `field.js` 의 `CONTAIN_DIST`, `LUNGE_CHANCE` 상수는 위 값을 읽게 바꾼다. 판단 주기가 n틱이면 한 번의 확률은 `1 − (1 − lungePerSec)^(n/60)`.
- **가만히 선 공 압박 강화** `ai.press.escalate = { slowSpeed: 1.5, shrinkTo: 1.1, shrinkTicks: 30, lungeMul: 2.5, secondAfter: 150, stallTicks: 240, stallGain: 5 }` (새):
  - 공 가진 상대가 1.5 m/s 아래로 `escalateTicks` 넘게 있거나, 240틱 동안 5 m 넘게 앞으로 가지 못하면 압박자가 30틱에 걸쳐 거리 1.1 m 까지 붙고 달려들기 확률 ×2.5.
  - 150틱이 더 지나면 `pressers` 가 1 이어도 두 번째 압박자가 붙는다.
  - 지금 문제: 사람이 공을 잡고 서 있으면 컴퓨터가 거의 오지 않는다(공 보유 중앙값 22초, 점유율 약 94%, 입력 없는 팀도 81%).
- 목표: 입력 없는 사람 팀의 공을 잃기까지 중앙값 ≤ 6초, p90 ≤ 10초. 입력 없는 팀 점유율 ≤ 40%. 공을 잡고 서 있기만 하는 봇의 점유율 ≤ 45%.

### 2.9 싸움에서 진 쪽의 비용 (새)
- `combat.steal.beaten = { ticks: 24, speedScale: 0.85, slowTicks: 20 }`: 다툼 굴림에 실패한 수비(또는 2.5절의 0 확률 구역에서 찌르려 한 수비)는 24틱 동안 다시 다투거나 찌를 수 없고 20틱 동안 최고 빠르기 ×0.85. 공 가진 선수가 2.2 m 안의 수비를 지나 0.5 m 넘게 앞서면 `beat{by, victim, how}`(FEEL F-21).
- 슬라이딩 빗나감: 지금 `whiffRecovery` 24 + 새 `combat.slide.whiffLockTicks: 30`(그동안 다시 슬라이딩 불가).
- 어깨치기 빗나감: 새 `combat.barge.whiffRecovery: 20`, `whiffSlow: { scale: 0.8, ticks: 30 }`.
- 타격 빗나감: 새 `combat.strike.whiffExtra: 8`(지금 회복 + 8틱).
- 어깨치기·슬라이딩·다툼을 버텨 낸 공 가진 선수에게 `dribble.protect.survivedTicks`(12틱) 보호.
- 넉다운 값은 FEEL F-25(최소 60, 최대 96, 띄우기 72, 필살 84, 기상 18틱)를 P 단계가 넣는다. 넉다운 수는 4–6/분을 지킨다.

### 2.10 사람 팀 패스 손실 고치기 (바꿈·새, P 단계)
점검: 사람 봇 패스 성공 42–48%, CPU 75–79%, 패스만 하는 봇은 95%. 사람이 스틱 방향(대개 압박자 쪽)으로 차고, 압박자가 2.4 m 앞에서 발을 댄다.
1. **받는 사람 고르기**(`actions.js pickReceiver`): `pass.target` 에 새 `reachWeight: 1.2`, `safeMargin: 0.25`(초), `widenCone: 0.9599`(±55°), `widenRisk: [0.5, 0.25]`. 스틱 ±35° 안 최선 후보의 길 위험이 0.5 넘고, ±55° 안에 위험 0.25 아래이면서 6 m 넘는 후보가 있으면 그쪽을 고른다. `laneWeight` .8 → **1.4**. 상대 도착 시간 − 공 도착 시간 < 0.25초인 후보는 감점.
2. **띄워 넘기는 패스**(새 `pass.dink = { pressRadius: 3.5, laneHalf: 1.0, clearY: 1.75, maxDist: 22 }`): 사람이 땅볼 패스를 했는데 3.5 m 안의 상대가 패스 줄 1.0 m 안에 서 있으면, 패스를 그 상대 위를 1.75 m 넘게 지나는 낮은 로빙으로 바꾼다(`pass.kind 'lob'`, `pass.style 'dink'`). 22 m 넘는 패스는 바꾸지 않는다. AI 도 같은 규칙을 쓴다.
3. 2.6절 가로채기 반경과 2.7절 패스 빠르기.
4. 크로스로 하려던 입력이 땅볼 스루로 나가는 결함(FEEL F-14)을 고친다: 크로스 구역(`pass.cross.zone`)에서 A 를 12틱 넘게 누르면 스틱이 골문 쪽 ±70° 안일 때 언제나 크로스. 스루는 스틱이 골라인과 나란할 때만.
5. FEEL F-14 의 선택 항목(12–30틱 홀드로 목표 거리 ×0.9–1.1)은 **스루와 로빙에만 넣는다**. 땅볼은 넣지 않는다. 키 `pass.holdDistScale: { from: 12, to: 30, min: 0.9, max: 1.1 }`.

### 2.11 받기 이후: 방향 퍼스트터치와 완벽 원터치 (FEEL F-22, P 단계)
- 받는 순간 스틱 ≥ 0.5 이면 공을 그 방향 0.6 m 로 받는다. 노출 6틱 → 4틱(`trap.firstTouch = { stickMin: 0.5, dist: 0.6, exposed: 4 }`, 새). 3.6절의 첫 터치 물리를 쓴다.
- 완벽 원터치: 공이 닿기 4틱 전부터 닿는 틱 사이에 누르면 속도 ×1.1, 오차 ×0.6(`pass.oneTouch.perfect = { window: 4, speed: 1.1, error: 0.6 }`, 새).
- 완벽 태클: 슬라이딩이 노출 중인 공에 닿으면 공이 바로 그 선수에게(`tackle_clean`).

### 2.12 검사 (2장)
- `node tools/simtest.mjs possession --matches 24` (새 묶음, `tools/simtest/possession.mjs`): AI 대 AI 24경기 + 사람 봇 경기(봇 `smart`, `calm`, `gate`, `idle`, `none` × 전환 `assist`, 난이도 normal, 각 8경기).
  - 공식 바뀜 4–7(가운데 목표 4.5–6.0 은 경고), 원인별 예산 표의 목표(넘으면 경고), 넉다운 4–6, 패스 성공(전체 / AI / 사람 smart) 위 목표, 두 팀 차이 ≤ 8%p, `idle` 봇 점유율 ≤ 45%, `none` 팀 점유율 ≤ 40%, 입력 없는 팀의 공 잃기 중앙값 ≤ 6초.
  - 출력에 원인별 표(2.2절 칸 이름 그대로)를 찍는다.
- `node tools/simtest.mjs matches --matches 40 --targets fail`: 새 `possessionChangesPerMin [4, 7]`, `knockdownsPerMin [4, 6]`, `passCompletion [0.72, 0.86]` 통과.
- `controls_proof` 새 경우: PR1 받기 보호 중 뒤에서 온 찌르기 실패, PR2 보호 중 정면 슬라이딩 성공, PR3 띄워 넘기는 패스가 3 m 앞 수비 위로 지나감, PR4 크로스 구역 길게 누름 → 크로스, PR5 버티기 자세에서 뒤 수비 다툼 0.

---

## 3. 공 굴림 사실감

### 3.1 지금 문제 (BS 점검)
- 미끄럼 단계가 없다. `groundStep` 이 매 틱 `wx = vz/r`, `wz = −vx/r` 로 바로 '구름'을 만든다. 공중에서 `spinMax` 80 으로 잘려서 8.8 m/s(= 80 × 0.11) 위에서는 착지 순간 회전이 맞지 않는다.
- 슛은 회전 0 으로 날아간다(`releaseShot` 의 `spin null`). 휘는 양은 22 m 에서 1–3 m 뿐이고 무회전은 없다.
- 드리블은 용수철(`followGain` 16)이다. 발과 공 거리 p50 이 달리기 0.63 m, 스프린트 0.82 m 로 거의 일정해서 '붙어 다니는' 공으로 보인다.
- 받기가 자석 같다. 9.08 → 2.9 → 15.0 m/s 로 한 틱에 꺾이고, 가슴 받기는 한 틱에 1.5 m 떨어진다.
- 그림의 공 회전이 3.6 m/s 위에서 겹쳐 보인다(오각형 무늬가 한 프레임에 36° 넘게 돔).

### 3.2 미끄럼 → 구름 (P 단계, `src/sim/physics.js groundStep`)
공은 속 빈 껍질로 본다. 관성 계수 `kI = I/(m r²) = 2/3`.
- 접점 미끄럼 속도: `ux = vx + wz·r`, `uz = vz − wx·r` (Y 위, 0.3절 좌표, 지금 구름 조건 `wx = vz/r`, `wz = −vx/r` 과 같은 부호).
- `|u| > slipEps`(0.05 m/s)이면 **미끄럼**: 
  - `a = slideDecel`(경기장 표, m/s²), 방향 `−û`.
  - `vx −= a·ûx·h`, `vz −= a·ûz·h`
  - `wz −= (a/(kI·r))·ûx·h`, `wx += (a/(kI·r))·ûz·h` (접점 미끄럼을 줄이는 쪽으로 회전이 붙음)
  - 미끄럼 속도는 `a·(1 + 1/kI) = 2.5·a` 로 준다. 이번 틱에 0 을 넘으면 정확히 구름 조건으로 맞춘다.
- `|u| ≤ slipEps` 이면 **구름**: 지금처럼 `ballFriction`(구름 감속) + `k·v²`, 그리고 `wx = vz/r`, `wz = −vx/r`.
- 옆 스핀 `wy` 는 지금처럼 `spinDecayGround` 4/s 로 준다. 구르는 동안 옆 스핀이 남아 있으면 땅에서도 살짝 휜다: `a_side = groundCurl · wy × v`(새 `ball.groundCurl: 0.0015`).
- `spinMax` 80 은 공중 회전에만 쓴다. 구를 때 `|w|` 는 `v/r` 그대로(최대 `maxSpeed/r`).
- 새 키: `BALANCE.ball.slipEps: 0.05`, `ball.inertia: 0.6667`, `ball.groundCurl: 0.0015`, 경기장마다 `physics.slideDecel`, `physics.ballGrip` (아래 표).
- 공을 찰 때 땅볼 종류별 첫 회전(`ballKick` 의 spin 인자): 땅볼 패스·스루 `앞구름 0.5·v/r`, 클리어 `0.2·v/r`. 그래서 땅볼 15 m/s 는 약 30틱(0.5초, 약 6.7 m) 미끄러진 뒤 12 m/s 로 구르기 시작한다(잔디). `groundPassSpeed` 는 이 물리로 다시 푼다(2.7절).

### 3.3 바운스에 회전 넣기 (P 단계, `physics.js bounce`)
- 수직: `vy' = e_eff·|vy|`, `e_eff = surface.ballBounce × ballPhys.bounce × (1 − 0.15·min(1, |vy|/15))`. 부드러운 모래 박힘(`softSand.plugVy`)과 울퉁불퉁 흔들림(`bumpy`)은 지금 그대로.
- 수평(충격량 방식): 접점 미끄럼 `u`(3.2절 식). `J = −min(μb·(1 + e_eff)·|vy|, |u|·kI/(1 + kI)) · û`.
  - `vx += Jx`, `vz += Jz`
  - `wx −= Jz/(kI·r)`, `wz += Jx/(kI·r)`
  - `μb = surface.ballGrip`(새, 표). 지금의 `frictionBase + frictionPerRoll·ballFriction`, `gripKeep`, `gripSpin`, `spinKeepTop` 은 지운다(지움, P 단계 끝).
- 결과: 앞구름(톱스핀)이 많은 공은 튄 뒤 앞으로 '차고 나가고', 백스핀(칩슛)은 튄 뒤 멈칫한다. 옆 스핀은 `spinKeepSide` 0.6 만큼 남긴다(그대로).
- `minVy` 0.9 아래면 구르기로 넘어간다(그대로). 넘어가는 순간 3.2절 미끄럼부터 시작한다(회전과 속도가 안 맞으면 짧게 미끄러짐).

### 3.4 경기장별 표 (P 단계, `src/data/pitches.js` 의 `physics`)

| 경기장 | 중력 | `slideDecel` (새, m/s²) | `ballFriction` 구름 감속 (지금) | `ballGrip` μb (새) | `ballBounce` (지금) | `airDrag` (지금) | 성격 |
|---|---|---|---|---|---|---|---|
| grass 잔디 | 20 | 6.0 | 3.2 | 0.45 | 0.58 | 0.012 | 기준 |
| dirt 흙 | 20 | 7.6 | 5.0 | 0.50 | 0.50 | 0.012 | 울퉁불퉁 그대로 |
| beach 모래 | 20 | 11.0 | 9.5 | 0.60 | 0.22 | 0.012 | 박힘 그대로, 공이 빨리 섬 |
| moon 달 | 7 | 2.1 | 2.0 | 0.40 | 0.70 | 0.001 | 거의 안 휨(공기 옅음) |
| ice 얼음 | 20 | 1.2 | 0.8 | 0.08 | 0.62 | 0.012 | 오래 미끄러지고 회전이 늦게 붙음 |
| volcano 화산 | 20 | 6.6 | 3.6 | 0.45 | 0.78 | 0.011 | 높이 튐 |
| palace 궁전 | 20 | 2.8 | 1.9 | 0.20 | 0.72 | 0.012 | 매끈한 바닥, 미끄럼 김 |
| desert 사막 | 20 | 9.0 | 6.0 | 0.55 | 0.35 | 0.012 | 박힘·돌풍 그대로 |

- 공기 저항은 지금처럼 `a = −k·|v|·v`, `k = airDrag × ballPhys.drag`(6장). 마그누스는 `a = mk·(ω × v)`, `mk = BALANCE.ball.magnus × ballPhys.magnus × (airDrag / airDragStd)`.
- 공중 회전 감쇠 `spinDecayAir` 0.6/s 그대로.
- 표의 값은 시작값이다. 3.8절 검사 범위 안에 들도록 P 가 조정할 수 있고, 조정하면 이 표를 고친다.

### 3.5 드리블은 '터치' 로 (P 단계, `physics.js dribble`)
용수철을 없애고 공을 발로 툭툭 차 놓는 방식으로 바꾼다. 공은 `owned` 그대로다(다른 선수가 '받기' 로 가져갈 수 없음).
- **터치 틱**에 공 속도를 정한다: 다음 터치 때 발이 있을 자리 `P = 선수 자리 + 선수 속도·T + 몸 방향·offset` 에 공이 닿도록, 구름 감속 `a` 를 넣어 `v = (d + ½·a·T²)/T`(방향은 P 쪽). `offset` 은 지금 `offsetRun` 0.55 / `offsetSprint` 0.8 / `offsetCharge` 0.45.
- **터치 사이**에는 공이 혼자 구른다(3.2절 구름, `y = r`, 회전 `v/r`). 용수철 끌림 없음.
- 터치 주기와 거리 (새 `BALANCE.dribble.touch`):

| 칸 | 값 | 뜻 |
|---|---|---|
| `periodRun` | `round(clamp(22 − 1.2·v, 12, 20))` 틱 | v = 선수 빠르기 m/s |
| `periodSprint` | `round(clamp(18 − 0.8·v, 10, 14))` 틱 | |
| `leadRun` | `clamp(0.35 + 0.09·v, 0.35, 1.1)` m | 터치 직후 발보다 앞서는 최대 거리 |
| `leadSprint` | `clamp(0.6 + 0.11·v, 0.6, 1.6)` m | |
| `turnAngle` | 0.5236 (30°) | 스틱이 달리는 방향과 이만큼 넘게 다르면 '돌기 터치' |
| `turnLead` | 0.3–0.5 m (`0.3 + 0.2·(1 − 돌기각/π)`) | 돌기 터치는 짧게 |
| `turnPeriod` | 8 틱 | 돌기 터치는 다음 터치를 당긴다 |
| `earlyReach` | 0.7 m | 스틱이 45° 넘게 바뀌고 공이 0.7 m 안이면 바로 터치 |
| `stopTouch` | 스틱을 놓으면 공 속도 → 선수 속도(발바닥 멈춤) | 공은 0.6 m 안에서 선다 |
| `exposeLead` | 0.9 m | 공이 발보다 0.9 m 넘게 앞서면 `b.exposed` 를 남은 거리만큼 켬 |

- 노출(찌르기 가능)은 **길게 친 스프린트 터치**에서만 생긴다. 지금의 `exposed.sprintTouch` 5틱 고정은 지운다. 보통 달리기 터치(앞섬 ≤ 0.9 m)는 노출이 없어 2장의 보호가 무너지지 않는다.
- 터치마다 `touch{by, x, z, sprint}` 사건(FEEL F-31). 모션은 이 사건에 발 동작을 맞춘다.
- 치고 달리기(FEEL F-21): `cmd.sprint` 올라가는 가장자리 두 번(12틱 안, 첫 가장자리 전 6틱 이상 꺼짐)이면 공을 4.5 m 앞으로 친다(노출 켬, 30틱 스프린트 ×1.15). 접기: 6틱 안에 스틱 120° 넘게 반전하면 돌기 터치 + 노출 10틱(속임 성공이면 6틱, 그 수비 12틱 이동 ×0.5).
- 차지(슛 모으기) 중에는 터치 주기를 멈추고 공을 디딤발 앞 `offsetCharge` 에 둔다(지금처럼).
- 지금의 `touchPeriodRun`, `touchPeriodSprint`, `touchPushRun`, `touchPushSprint`, `followGain` 은 지운다(P 단계 끝). `controlRadius` 1.35, `lostTicks` 6 은 그대로(공이 1.35 m 넘게 멀어지면 6틱 뒤 놓침).

### 3.6 받기: 조절된 첫 터치 (P 단계, `actions.js trapBall`)
- 공을 순간이동시키지 않는다. 받는 틱에 공 속도를 정한다: `v_공 = v_선수 + d̂·s`.
  - `d̂` = 스틱 방향(≥ 0.5, F-22) 아니면 몸 방향. AI 는 가장 가까운 상대 반대쪽과 공격 방향을 섞은 방향.
  - `s = clamp(0.25·|rel|, 0.8, 3.0)` m/s(완충). 나쁜 받기(`rel > 0.8·trapMax`)는 `s × 1.8` + 노출 6틱.
  - 방향 퍼스트터치(F-22)는 `s` 를 공이 0.6 m 가서 서도록 맞춘다.
- 공 자리는 받는 틱의 실제 자리에서 시작한다. 발 앞 자리로 끌어오는 것은 다음 터치(3.5절)가 한다.
- **가슴·허벅지 받기**: 공 높이 > `trap.footMaxY` 1.0 이면 `b.settle` 틱 동안 공이 그 높이에서 떨어진다(`vy = 0` 에서 시작, 중력, 가슴 1.3 m 면 약 22틱). `settle` 동안 공은 `owned` 지만 `dribble` 은 위치를 끌지 않고 공중 물리로 떨어뜨린다. 그동안 패스·슛은 발리 규칙(5장)으로만 된다. 땅에 닿으면 첫 터치로 넘어간다.
- 새 키: `trap.cushion = { k: 0.25, min: 0.8, max: 3.0, heavyScale: 1.8, heavyRel: 0.8 }`.

### 3.7 그림의 공 회전 (P 단계, `src/gfx/chars/ball.js`, `src/gfx/chars.js`)
sim 의 회전이 이제 실제(구를 때 `v/r`)이므로 그림은 그것을 따르되, 눈에 겹쳐 보이지 않게 한다.
- `ball.js sync()` 에서 그대로 `b.wx/wy/wz` 를 세계 시간으로 적분한다. 바꾸는 것은 세 가지:
  1. **보이는 각속도 상한**: 한 프레임 회전각 `φ = |ω|·wdt` 를 `VIS_STEP = 0.55` rad(약 31°, 오각형 대칭 72° 의 절반보다 작게)로 자른다. `const step = Math.min(w * wdt, VIS_STEP)`.
  2. **흐림 껍질**: 같은 공 위에 무늬가 없는 흐린 껍질 메시(반지름 ×1.01, 공 색 평균)를 두고 불투명도를 `smoothstep(25, 70, |ω|) × 0.55` 로 올린다. 빠르게 구르는 공은 무늬가 흐려 보이고 겹침이 숨는다.
  3. **회전 이음**: 그림 쪽 각속도 `this._w` 를 sim 값으로 `τ = 0.05`초에 걸쳐 따라가게 한다(`1 − exp(−wdt/τ)`). 단, 그 프레임에 `kick`·`ballBounce`·`touch` 사건이 있으면 바로 맞춘다(찬 순간은 즉시). 그래서 주인이 바뀔 때(`ballGive` 가 회전을 0 으로 만든 한 틱)도 공이 멈칫하지 않는다.
- 방향(쿼터니언)은 언제나 적분이라 '튀는' 일이 없다. 받기·터치에서 자리 튐은 3.5·3.6절로 sim 에서 없어지므로 `chars.js _smoothBall`(551행)의 끌어당김 보정은 `owned` 때 폭을 지금의 절반으로 줄이고, 0.15 m 넘는 차이만 6프레임에 걸쳐 메운다.
- `ballskin.js` 꼬리는 sim 이 채우는 칸을 읽는다: `b.shot.style`('curl' 은 휘는 꼬리, 'knuckle' 은 흔들림 꼬리), `b.shot.knuckle`(= style 이 'knuckle'), `b.shot.wobble`(0..1, 지금 흔들림 세기 / 최대). FEEL 의 `'curve'` 라는 이름은 이 문서의 **`'curl'`** 이다.

### 3.8 검사 (3장)
- `node tools/simtest.mjs physics` (기존 묶음에 경우 추가, P 단계):
  - BP1 잔디 땅볼 15 m/s(앞구름 0.5·v/r): 미끄럼 25–35틱, 구름 시작 빠르기 11.5–12.5 m/s, 구름 중 `|w·r − v| < 1e-3`.
  - BP2 회전 없는 땅볼 15 m/s: 구름 시작 8.6–9.4 m/s(이론 9.0).
  - BP3 얼음 땅볼: 미끄럼 ≥ 120틱. 모래 땅볼: 미끄럼 ≤ 15틱.
  - BP4 칩슛(백스핀 −16 rad/s) 첫 바운스 뒤 수평 빠르기가 바운스 전의 ≤ 55%. 드라이브(앞구름 15 rad/s) 첫 바운스 뒤 ≥ 80%.
  - BP5 8개 경기장 × 땅볼 12 m/s 정지 거리 표를 출력하고 순서(얼음 > 궁전 > 달 > 잔디 > 화산 > 흙 > 사막 > 모래)를 확인.
  - BP6 드리블 10초(달리기 직선): 발–공 거리 p10 ≤ 0.35 m, p90 ≥ 0.75 m(움직이는 공), 터치 사건 주기가 표와 ±1틱. 스프린트: 노출이 생긴 터치 비율 30–70%.
  - BP7 받기: 9 m/s 패스를 받을 때 공 빠르기의 틱 사이 최대 변화가 첫 틱 외에는 ≤ 3 m/s, 공 자리의 틱 사이 이동 ≤ `v·dt + 0.05` m(순간이동 없음). 가슴 받기 착지까지 18–26틱.
- `node tools/simtest.mjs equiv determinism`: 통과(새 상태 칸 포함).
- 그림: `node tools/shot.mjs --q 'scene=match&pitch=grass&_ball=classic&...'`(드리블 장면)으로 3장 연속 스크린샷, 공 무늬가 거꾸로 도는 것처럼 보이지 않는지 사람 눈 확인. `--preset smoke` 통과.

---

## 4. 슛 게이지 임팩트

### 4.1 게이지 곡선 (S 단계, `src/sim/shoot.js`)
- 막대 범위 0–66틱(`shot.autoReleaseTicks` 66 에서 자동 발사). HUD 는 `p.stateTick / 66` 으로 채운다(지금 `/48` 은 오버차지를 못 보여 줌, FEEL F-04).
- 힘 `c = min(1, t/48)`(`chargeMaxTicks` 48), 기본 빠르기 `v(t) = speedMin + (speedMax − speedMin)·c^0.75`(지금 식 그대로, `curveExp` 0.75). `speedMax` 는 슛 스탯으로 `[25, 34]`, 공 질량으로 `÷√mass`(6장).
- 단계(FEEL F-03, `kick.band`): 탭 6–15 / 반 16–35 / 풀 36–53 / 오버 54–66. 스윗스팟 창은 풀 구간 안에 있고 **풀보다 먼저** 판정한다.

### 4.2 스윗스팟 (S 단계)
- 가운데 43틱. 폭 `w = 5 + round(4·(슛 − 1)/9)`(슛 1 → 5, 5 → 7, 10 → 9).
- 차지 시작 틱에 1.5 m 안에 상대가 있으면 −2(압박). 스태미나가 30 미만이거나 `exhausted` 이면 −1(피로). 최소 4.
- 창: `pf = 43 − floor((w − 1)/2)`, `pt = pf + w − 1`. 예: w 7 → 40–46(지금 `perfectFrom` 40, `perfectTo` 46 과 같음), w 9 → 39–47, w 5 → 41–45, w 4 → 42–45.
- 폭은 **차지 시작 틱에 정하고 바꾸지 않는다**(막대의 금색 칸이 도중에 줄지 않음). 차지 중 압박은 지금처럼 오차 +1.5° 로만 반영된다.
- `p.pf`, `p.pt` 를 선수 상태 칸으로 둔다(`copy`·해시 포함). `shotCharged{stage:'start', by, pf, pt}` 로 HUD 에 보낸다.
- 키: `shot.sweet = { centre: 43, base: 5, perStat: 4, pressRadius: 1.5, pressCut: 2, tiredStamina: 30, tiredCut: 1, min: 4 }` (새). `shot.perfectFrom`, `perfectTo` 는 S 단계 끝에 지운다(그때까지 `shot.sweet` 와 같은 값의 별칭).

### 4.3 등급과 효과

| 등급 `grade` | 단계 `band` | 빠르기 | 좌우 오차 | 회전 (공 반지름 r 0.11) | 높이 |
|---|---|---|---|---|---|
| `weak` 약 | tap 6–15 | `v(t)` (약 15–21 m/s) | ×0.8 (갖다 놓는 슛) | 앞구름 0.06·v/r | 낮게(목표 높이 0.3–0.6 m) |
| `good` 좋음(낮게) | half 16–35 | `v(t)` | ×1.0 | 앞구름 0.08·v/r | **깔아차기**(목표 높이 0.25–0.45 m), `style 'low'` |
| `good` 좋음 | full 36–53(창 밖) | `v(t)` | ×1.0 | 앞구름 0.06·v/r | 지금 높이식 `height {min .3, range 1.75, exp 1.5}` |
| `perfect` 퍼펙트 | 창 pf–pt | `min(v(t)·1.12, speedMax·1.08)` | ×0.4 | 16 m 밖이면 **무회전**(5장), 안이면 앞구름 0.08·v/r | 목표 높이 ≤ 1.9 m(크로스바 아래로 떨어지는 강슛) |
| `over` 오버 | 54–66 | `speedMax` | ×1.6 | 백스핀 −0.10·v/r | +0.6 m (지금 `overHeightAdd`), 크로스바 위로 자주 감 |

- 키: `shot.perfectSpeedScale` 1.08 → **1.12**, `perfectErrorScale` 0.5 → **0.4**(바꿈, FEEL F-04), 새 `shot.perfectSpeedCap: 1.08`(× `speedMax`), 새 `shot.spin = { weak: 0.06, low: 0.08, full: 0.06, perfect: 0.08, over: -0.10 }`, 새 `shot.lowHeight: [0.25, 0.45]`, `shot.perfectMaxHeight: 1.9`.
- **분명히 세지만 막을 수 있는 퍼펙트**: 슛 스탯 10 의 퍼펙트는 36.4 m/s(풀 최대 34 보다 7% 빠름), 스탯 5 는 31.2 m/s(풀 최대 29 보다 8%), 스탯 1 은 27.0 m/s(25 보다 8%). 같은 틱의 풀보다는 12% 빠르고 오차는 0.4배, 크로스바 아래로 떨어진다. 막을 여지는 두 가지로 남긴다. (1) 상한 `speedMax × 1.08` 이라 18 m 에서 GK 가 반응(`reactionTicks [18, 9]`) 뒤 다이빙(`diveSpeed [5.6, 8.6]`)으로 구석 1.4 m 를 닿을 시간이 0.05–0.15초 남는다. (2) 잡기 대신 쳐내기 규칙(아래)으로 막힌 공이 리바운드가 된다. 4.8절의 '퍼펙트 막힘 35–55%' 를 벗어나면 `perfectSpeedCap` 을 1.04–1.10 안에서 조정한다.
- **GK 캐치 규칙**(S 단계, `src/sim/keeper.js keeperCapture`, FEEL F-04): 퍼펙트 슛과 27 m/s 이상 슛은 GK 캐치 가능 빠르기를 `catchSpeed − 3` 으로 본다. 그래서 잡기가 쳐내기로 바뀌어 리바운드가 생긴다(정해진 규칙, 확률 아님). 키 `gk.hardShot = { speed: 27, catchCut: 3 }` (새).
- **조준 결함 고치기**(S 단계, `shotAim`): 지금은 스틱을 골문 정면으로 밀면 가운데(GK 정면)를 노린다. 새 규칙: 골문 방향과 스틱의 각 φ 가 |φ| < 12° 면 스틱 중립과 같이 GK 반대쪽 자동 조준(`aim.autoSide` 1.9). |φ| ≥ 12° 면 `tz = sign(φ)·(0.55 + 0.45·min(1, (|φ| − 12°)/48°))·goalHalf`(`goalHalf` 2.3). 새 키 `shot.aim.straightDeg: 12`, `shot.aim.innerFrac: 0.55`.
- **애프터터치**(S 단계, `aftertouch`): 일반 슛이 넓게 휘어 나가던 결함(BS)을 고친다. 옆 애프터터치는 `style 'curl'` 슛에만(감는 양 ±25% 조절), 다른 슛은 `top`(뜨기·떨어뜨리기)만 남긴다. `shot.aftertouch.sideMax [33, 60]` → **`[0, 0]`**(일반), 새 `shot.aftertouch.curlSideScale: 0.25`, `top` 1.5/틱, `max` 20 → **12**.
- **유효 슛 판정 결함**(S 단계, `finishShot`): 지금 `onTarget` 은 `T = dist/(v·cosθ) + 1` 로 공기 저항을 빼고 계산한다. `physics.predictPath`(저항·마그누스·흔들림 포함)로 골라인을 지나는 자리를 구해 `|z| ≤ goal.halfWidth − r`, `y ≤ goal.height − r` 이면 유효. realism `W5` 가 이 값을 쓰므로 고친 뒤 다시 잰다.
- 모든 슛의 발사 각도는 `physics.simulateLaunch`(저항·마그누스, 흔들림 제외)로 할선법 3번 안에 푼다. 지금 `launchAngle` 의 닫힌 식은 지운다.

### 4.4 사건 (S0 계약, 0단계가 칸을 만들고 S 가 채움)
- `shotCharged{stage, by, pf, pt}`: `stage` 는 `'start' | 'perfect' | 'over' | 'auto' | 'cancel'`. `'perfect'` 는 **창에 들어선 순간**의 알림(소리 '칭'용)이지 결과가 아니다. 결과는 아래 칸으로만 읽는다.
- `kick{..., band}`(FEEL S0): `'tap' | 'half' | 'perfect' | 'full' | 'over'`.
- `shot{by, team, kind, style, grade, band, t, pf, pt, power, speed, dist, onTarget, x, z}`(칸 추가):
  - `kind` 지금 그대로(`'shot'`, `'volley'`, `'header'`, `'overhead'`, 새 `'scissor'`, `'diving'`).
  - `style`: 땅 슛 `'drive' | 'low' | 'curl' | 'knuckle' | 'chip'`, 공중 슛 `null`.
  - `grade`: `'perfect' | 'good' | 'weak' | 'over'`(공중 슛은 타이밍 `'perfect' | 'ok' | 'sloppy'` 를 같은 칸에).
  - `power`: `speed / speedMax(슛 스탯)` 0..1.12.
- 이 칸들은 fx(퍼펙트 섬광·고리), 카메라(줌), 소리(퍼펙트 '쾅', 오버 '긁힘'), HUD(뗀 자리 표시)가 읽는다. 따로 `shotStrike` 사건은 만들지 않는다(`kick.band` + `shot.grade` 로 충분, 같은 틱에 나감).
- cls(FEEL F-15): 퍼펙트 땅 슛 `kick_perfect`, 오버헤드 `overhead`, 헤딩 슛·다이빙 헤딩 `header_shot`, 나머지 슛 `kick_shot`.

### 4.5 HUD 막대 (S 단계 기능, 느낌 제작이 소리·빛을 더함)
FEEL F-04 의 배치를 그대로 따른다. 이 문서는 기능을 정하고, 소리·번쩍·금빛 테는 feel-build(FEEL 3.2 B3)가 더한다.
- 자리: 슈터 머리 위 8 px. 폭 `max(72 px, 선수 화면 키 × 0.8)`, 높이 10 px(720p 기준, 화면 높이에 비례). 화면 가장자리에서 8 px 안으로 밀어 넣는다.
- 터치(휴대폰): 폭 최소 96 px, 높이 12 px. 그리고 **B 단추 둘레 고리**가 같이 찬다(엄지가 막대를 가려도 보이게). 고리의 금색 호 = 창.
- 색: 0–35 흰색 → 노랑, 36–53 주황, 54–66 빨강. **금색 칸(pf–pt)은 처음부터 보인다**. 뗀 자리를 10틱 표시하고 15틱에 걸쳐 사라진다.
- 같은 막대를 키보드·패드·터치 모두 쓴다. 패드가 진동을 지원하면 창에 들어설 때 20 ms 진동(설정 '진동' 켬일 때).
- 지금 두 개 그려지는 막대(BS: 중복) 가운데 `hud.js _charge` 하나만 남기고 다른 하나(chars 쪽 발밑 막대)는 지운다. 발밑 고리(지금 있음)는 남긴다.
- 상대(AI) 차지 경고는 FEEL F-04 대로 feel-build 가 한다(금색 칸은 보여 주지 않음).
- 첫 경기의 첫 차지 때 막대 위에 '금색에서 떼면 강슛' 한 줄(설정 `tips.gauge` 에 저장, 한 번만).

### 4.6 AI 의 게이지 (A 단계, `ai/field.js shotHold`)
- 난이도별 퍼펙트 비율(FEEL F-30): 새 `ai.difficulty.<d>.perfectRate` 쉬움 0.05, 보통 0.15, 어려움 0.30, 전설 0.45.
- 차지 시작 틱에 `rng.ai` 로 목표 뗄 틱 `t*` 를 하나 정한다.
  - 확률 `perfectRate`(자유 반경 `chargeFreeRadius` 3.0 m 안에 상대가 있으면 ×0.5)로 `t* ∈ [pf, pt]` 고르게.
  - 아니면 14 m 안이거나 압박 중이면 45% 로 반 단계(깔아차기) `t* ∈ [18, 33]`, 나머지는 풀 `t* ∈ [36, 53]` 중 창 밖.
  - 오버 실수: 쉬움 4%, 보통 2%, 어려움·전설 0% 로 `t* ∈ [55, 60]`.
- 지금의 `chargeSkill`(.1/.3/.55/.8)은 '완전히 모을 여유가 있을 때 모으려는 정도'로 남긴다(퍼펙트 확률에는 쓰지 않음).
- 차지 중 맞으면 끊긴다(GDD 6.5, 지금 규칙).

### 4.7 패스 타이밍
- 패스에는 게이지 스윗스팟을 넣지 않는다. FEEL 이 요구한 것은 완벽 원터치(F-22, 2.11절)와 스루·로빙 홀드 거리(F-14 선택, 2.10절 5번)뿐이고, 둘 다 넣는다.

### 4.8 검사 (4장)
- `node tools/simtest.mjs shots --matches 24` (새 묶음 `tools/simtest/shots.mjs`, S 단계가 만들고 A 단계가 목표를 켬):
  - 게이지 단위 검사: 슛 스탯 1·5·10 × 압박 유무 × 피로 유무로 `pf, pt` 표가 4.2절과 같음. 0–66 모든 틱의 `band` 가 빈칸·겹침 없음.
  - 같은 자리(골문 18 m, 정면 20°)에서 사람 입력으로 t = 12, 30, 44(창), 50, 58 을 각 50번: 퍼펙트 평균 빠르기가 같은 틱 풀의 1.10–1.14배, 퍼펙트 유효 슛 비율 ≥ 80%, 오버 크로스바 위 ≥ 50%.
  - 퍼펙트 슛이 GK 에게 막히는 비율(잡기 + 쳐내기 + 블록) 35–55%(16–20 m, 구석 조준, GK 수비 5). 퍼펙트 잡기 0%(쳐내기로만).
  - 경기 지표(AI 대 AI, 보통): 퍼펙트 일반 슛 경기당 1.5–3(FEEL C6), 유효 슛 55–70%(C2, realism W5 같은 값), 16 m 밖 슛 1–2.5(C4).
- `controls_proof` 새 경우: SG1 창 안에서 떼면 `grade 'perfect'`, SG2 창 들어서기 한 틱 전 떼면 `'good'`, SG3 압박 시작 시 폭 −2, SG4 '정면 스틱' 조준이 GK 반대쪽, SG5 일반 슛 애프터터치 옆 0.
- 브라우저: `node tools/shot.mjs --preset ui` 와 `--preset mobile` 에 차지 장면 한 장씩(창이 보이는지, 휴대폰에서 96 px 이상인지 숫자로 찍음).

---

## 5. 슛 종류

### 5.1 원칙
- 단추를 새로 만들지 않는다. 지금 단추(J 패스·타격, K 슛·태클, L 회피, Shift 달리기, U 필살, O 궁극기, E 전환, 터치 A/B/C/S, 패드 A/X/B/Y) 위에 얹는다.
- **공중 슛은 B 하나**다. 공 높이, 몸 방향, 달리는 빠르기, 공이 오는 방향으로 가장 알맞은(그리고 가장 멋있는) 기술을 sim 이 고른다. 사람이 일부러 고르는 것은 '스틱을 골문 반대로 당겨 오버헤드' 하나뿐이다.
- **땅 슛은 B 를 모으는 동안** A(칩슛)·C(감아차기)로 바꾼다. 깔아차기는 짧게 모으기, 무회전은 먼 거리 퍼펙트로 저절로 나온다.
- 모두 일반적인 축구 기술이다. 어떤 게임의 고유 기술(특정 이름이 붙은 필살 슛, 특정 게임의 단추 조합 이름)도 따라 하지 않는다. 필살기(S)는 지금 그대로 따로 있다.

### 5.2 땅 슛

| 종류 | `style` | 입력 (키보드 / 패드 / 터치) | 조건 | 물리 |
|---|---|---|---|---|
| 강슛(드라이브) | `'drive'` | K 를 모았다 뗌 / X / B | 기본 | 4.3절 등급. 앞구름 0.06–0.08·v/r |
| 깔아차기 | `'low'` | K 를 16–35틱(노랑 칸) 모았다 뗌 | 반 단계 | 목표 높이 0.25–0.45 m, 앞구름 0.08·v/r. 땅에 맞으면 앞으로 미끄러져 나감(3.3절) |
| 감아차기 | `'curl'` | K 를 모으는 중 **L** / X 를 모으는 중 **B** / **B 를 누른 채 옆으로 밀기**(28 px) | 차지 10틱 이후. 10틱 안의 L 은 지금처럼 차지 취소 → 스핀 무브 | 아래 5.2.1 |
| 칩슛 | `'chip'` | K 를 모으는 중 **J** / X 를 모으는 중 **A** / **B 를 누른 채 위로 밀기**(28 px) | 차지 6틱 이후(탭보다 늦게) | 아래 5.2.2 |
| 무회전 | `'knuckle'` | 따로 없음 | 퍼펙트 + 골까지 ≥ 16 m + `drive` | 아래 5.2.3 |

- 감아차기·칩슛은 **그 단추를 누른 틱에 바로 찬다**. 등급은 그 틱의 게이지로 정한다(누른 틱 = 뗀 틱). 그래서 감아차기·칩슛도 금색 칸에서 누르면 퍼펙트다.
- sim 입력(`src/sim/input.js`): 차지 중에는 A 의 궁극기 조합 지연(`chord()` 의 4틱)을 하지 않는다. 차지 중 C 는 `stateTick < 10` 이면 지금처럼 취소 → 스핀(`tickCharge`), `≥ 10` 이면 감아차기 발사. 새 키 `shot.curl.minTicks: 10`, `shot.chip.minTicks: 6`.
- 터치(`src/core/input.js` + `src/ui/touch.js`): B 를 누른 손가락이 28 px 넘게 움직이면 방향을 본다. 위쪽(±40°)이면 칩, 옆(±50°)이면 감아차기(옆 방향이 감는 쪽), 아래쪽은 무시. 손가락을 떼지 않아도 그 순간 찬다. 장치 입력 칸에 `c`·`a` 를 한 틱 켜서 sim 에 보낸다(sim 은 장치를 모른다). 키 `input.touch.swipePx: 28`.
- 차지 중에는 단추 안내가 바뀐다: A 자리에 '칩슛', C 자리에 '감아차기'(`hint.chip`, `hint.curl`, 8장). 터치는 B 단추 위아래·양옆에 작은 화살표 표시.

#### 5.2.1 감아차기
- 감는 쪽: 스틱이 골문 기준 왼쪽이면 오른쪽에서 왼쪽으로 휘어 들어가게(먼 포스트), 스틱 중립이면 GK 반대쪽 구석. 터치는 미는 방향.
- 옆 회전 `wy = ±(38 + 12·(기술 − 1)/9)` rad/s(기술 1 → 38, 10 → 50). 퍼펙트 ×1.15, 오버 ×0.7. 공 `magnus` 배율(6장)이 그대로 곱해진다.
- 빠르기 = 그 틱의 `v(t)` × 0.92(감는 슛은 덜 세다). 오차 ×0.8(퍼펙트면 4.3절 ×0.4 와 곱함).
- 처음 방향: 공이 골문 밖(포스트 바깥 0.6–1.2 m)으로 출발해 목표 자리로 휘어 들어오도록, `simulateLaunch`(마그누스 포함)로 좌우 각을 할선법 3번 안에 푼다. 휘는 양 목표: 20 m 에서 옆으로 2.5–4.0 m.
- 그림: 꼬리 'curl'(9 rad/s 넘으면 `ballskin` 이 이미 그림), 모션 `curlShot`.
- 키: `shot.curl = { minTicks: 10, spinBase: 38, spinPerStat: 12, perfectSpin: 1.15, overSpin: 0.7, speedScale: 0.92, errorScale: 0.8, startOutside: [0.6, 1.2] }` (새).

#### 5.2.2 칩슛
- 목표: GK 머리 위를 넘어 골라인 앞 0.5–2 m 에 떨어지는 공. 정점 높이 `max(2.6, GK 키 + 팔 + 0.6)`, 크로스바(2.4) 아래로 골라인을 지나게.
- 빠르기 ≤ 18 m/s(높이·거리로 풀고 이 값에서 자름). 백스핀 −0.12·v/r(바운스 뒤 멈칫, 3.3절). 공 `drag` 배율이 그대로 곱해진다.
- 등급은 정확도만 바꾼다: 떨어지는 자리 오차(m) 퍼펙트 ±0.3, 좋음 ±0.8, 약 ±1.4, 오버 +2.5(길게 넘어감).
- 킥 상태 `sub 'chip'`(지금 `STATE_SUBS.kick` 에 있으나 쓰이지 않음), `act.style 'chip'`. 모션 `KICK_SUB.chip → 'chip'` 클립.
- 키: `shot.chip = { minTicks: 6, maxSpeed: 18, apexMin: 2.6, apexOverGK: 0.6, landBefore: [0.5, 2.0], backspin: -0.12, landErr: { perfect: 0.3, good: 0.8, weak: 1.4, over: 2.5 } }` (새).

#### 5.2.3 무회전
- 조건: 등급 퍼펙트, `style 'drive'`(감아차기·칩슛 아님), 골까지 ≥ 16 m, 땅 슛.
- 회전 `|w| ≤ 3` rad/s(거의 0). 빠르기·오차는 퍼펙트 그대로.
- **흔들림**(P 단계가 `physics.js` 에 만들고 S 가 켬): 공기 중이고 `|w| < 8` rad/s, `v > 18` m/s 일 때 옆·위 가속
  - `a_옆 = A·(sin(2π·f1·τ + φ1) + 0.6·sin(2π·f2·τ + φ2))`, `a_위 = 0.6·A·sin(2π·f2·τ + φ3)`
  - `A = knuckle.amp × ballPhys.knuckle × clamp((v − 18)/10, 0, 1)`, `amp` 6 m/s², `f1` 2.2 Hz, `f2` 3.7 Hz, τ = 찬 뒤 지난 시간.
  - φ1, φ2, φ3 은 찰 때 `rand(match.rng.sim)` 세 번(무회전 슛마다 언제나 세 번 뽑음).
  - 상태 `b.wob = { t0, A0, p1, p2, p3 }` 를 공에 두고 `copyBall` 이 복사한다. 그래서 `predictPath`·`simulateLaunch`(흔들림 켬)가 실제 길과 같다.
  - 결과: 25 m 에서 옆으로 ±0.4–0.8 m, 위아래 ±0.3 m 흔들린다.
- 슛 각도를 풀 때는 흔들림을 끈 길(`simulateLaunch(..., { wobble: false })`)을 쓴다. 슈터도 흔들림을 모른다.
- GK 는 지금처럼 매 틱 현재 속도로 직선 + 중력 예측을 하고(`keeper.js shotOnGoal`) 반응 지연이 있으므로, 흔들림이 자연스럽게 늦은 반응을 만든다. 무회전 슛은 잡기 가능 빠르기에서 −3 m/s(`gk.hardShot` 과 같은 규칙, 겹치면 한 번만).
- 그림: `b.shot.knuckle = true`, `b.shot.wobble = A/amp` → `ballskin` 흔들림 꼬리, 모션 `knuckleShot`.
- 키: `shot.knuckle = { minDist: 16, spinMax: 3, amp: 6, f1: 2.2, f2: 3.7, vMin: 18, vFull: 28, wMax: 8, upScale: 0.6 }` (새).

### 5.3 공중 슛 (B, 공중 창 `aerial.windowTicks` 20 안)
sim 이 위에서부터 차례로 조건을 보고 처음 맞는 것을 고른다(`shoot.js startAerial`).

| 순서 | 종류 | 상태 `aerial` sub | 조건 | 빠르기 / 오차 배율 | 연출 |
|---|---|---|---|---|---|
| 1 | 오버헤드킥 | `'overhead'` | 공 높이 0.9–2.2 m, 그리고 (골문을 등짐 ≥ 100°(지금 `facingAway`) 또는 스틱을 골문 반대로 당김 ≥ 120° 이면서 등짐 ≥ 70°) | ×1.12 / ×1.8 (지금) | 접촉 10틱 전부터 0.35× 18틱 슬로(태그 `aerial`), 꼬리 'power', cls `overhead` |
| 2 | 다이빙 헤딩 | `'diving'` (새) | 공 높이 0.4–1.0 m, 만나는 자리까지 수평 1.2–2.4 m, 선수 빠르기 ≥ 4 m/s, 몸 방향과 공 쪽 ±60° | ×0.95 / ×1.3 | 접촉 전 0.5× 10틱 슬로, 착지 먼지, cls `header_shot`. 선수는 40틱 엎드렸다 18틱 일어남(넉다운 아님, 맞지 않음) |
| 3 | 가위차기(옆 발리) | `'scissor'` (새) | 공 높이 0.6–1.4 m, 공이 오는 길과 몸 방향의 각 ≥ 60°(옆에서 옴), 만나는 거리 ≤ 1.4 m | ×1.05 / ×1.5 | 0.5× 12틱 슬로, cls `kick_shot` |
| 4 | 헤딩 슛 | `'header'` | 공 높이 1.2–2.5 m(지금) | ×0.85 / ×1.2 (지금) | 정확 타이밍이면 G6(FEEL), cls `header_shot` |
| 5 | 발리 | `'volley'` | 공 높이 0.4–1.2 m, 만나는 거리 ≤ 1.2 m(지금) | ×1.08 / ×1.4 (지금) | 유효 발리 G6 + '발리!' |

- A 는 지금처럼 헤딩 패스·발리 패스(`'headerPass'`).
- 공중 타이밍 등급(`aerial.timing`: 정확 ±4틱 ×1.1 / 보통 / 늦음 ×0.8·×2.0)은 그대로이고 `shot.grade` 칸에 넣는다.
- 공중 슛도 4.3절 조준 규칙(정면 스틱 = GK 반대쪽)을 쓴다.
- 새 키: `aerial.overhead.yMax` 2.0 → **2.2**, 새 `aerial.overhead.pullAway: 2.0944`, `aerial.overhead.minAway: 1.2217`; 새 `aerial.diving = { yMin: 0.4, yMax: 1.0, reachMin: 1.2, reachMax: 2.4, minSpeed: 4, cone: 1.0472, speedScale: 0.95, errorScale: 1.3, downTicks: 40, getupTicks: 18 }`; 새 `aerial.scissor = { yMin: 0.6, yMax: 1.4, sideAngle: 1.0472, reach: 1.4, speedScale: 1.05, errorScale: 1.5 }`; `aerial.volley.reach: 1.2` (새, 지금은 `reach` 1.8 공통).
- `src/data/enums.js STATE_SUBS.aerial` 끝에 `'diving'`, `'scissor'` 를 **덧붙인다**(0단계). `tools/schema.mjs` 는 여기서 이름을 읽는다.
- 슬로는 FEEL 1.3절 규칙(한 슛에 예고 슬로 하나, 우선순위 `aerial` > `save` > `edge`)을 따른다. sim 은 `src/sim/time.js` 의 지금 슬로 요청 함수를 태그와 함께 부른다(태그 칸이 없으면 0단계가 만든다).

### 5.4 그림 쪽 이름 (모션 작업이 이미 만든 칸)
sim 은 아래 이름만 내면 된다. `src/gfx/chars/animmap.js ACTION_SLOTS` 와 `KICK_SUB`, `KICK_MOD`(93행)가 이미 받는다. 새 클립을 요청하지 않는다.

| 기술 | sim 이 내는 것 | 모션 칸 (`ACTION_SLOTS`) | 클립 |
|---|---|---|---|
| 오버헤드킥 | `state 'aerial'`, `sub 'overhead'` | `overheadKick` | `overhead_kick` (대체 `sp_overhead`) |
| 헤딩 슛 | `sub 'header'` | `headerShot` | `header` |
| 다이빙 헤딩 | `sub 'diving'` | `divingHeader` | `sp_header` (대체 `roll`) |
| 발리 | `sub 'volley'` | `volley` | `volley` / `volley_l` |
| 가위차기 | `sub 'scissor'` | `scissorVolley` | `sp_scissor` |
| 감아차기 | `state 'kick'`, `sub 'shot'`, `act.style 'curl'` | `curlShot` | `shot` + mod `curl` |
| 무회전 | `sub 'shot'`, `act.style 'knuckle'` | `knuckleShot` | `shot` + mod `knuckle` |
| 칩슛 | `sub 'chip'`, `act.style 'chip'` | (`KICK_SUB.chip`) | `chip` |
| 깔아차기·강슛 | `sub 'shot'`, `act.style 'low'`·`'drive'` | (기본) | `shot` |
| 크로스 | `sub 'lob'`, `act.cross true` | `cross` | `chip` + mod `cross` |
| 어깨치기 · 방향 슬라이딩 | 지금 그대로 | `shoulderCharge`, `slideDir` | `shoulder`, `slide_tackle` |

- 모션 파일(`animmap.js`, `animator.js`, `motion.js`)은 이 작업에서 고치지 않는다. 이름이 안 맞으면 모션 작업에 요청한다.

### 5.5 AI 가 쓰는 때 (A 단계, `ai/field.js`)

| 종류 | AI 가 쓰는 상황 | 경기당 목표(두 팀 합, 보통) |
|---|---|---|
| 강슛 | 기본 | 10–16 |
| 깔아차기 | 골까지 ≤ 14 m 이거나 압박 중(4.6절) | 3–6 |
| 감아차기 | 골라인에서 9–22 m, `|z| ≥ 3`, GK 가 가까운 포스트 쪽 1.2 m 안이거나 직선 길이 4 m 안 수비에게 막힘, 먼 포스트 길이 열림 | 1.5–4 |
| 칩슛 | GK 가 골라인에서 3.5 m 넘게 나와 있고 8–20 m, 또는 1대1 에서 GK 가 6 m 안으로 달려옴(3 m/s 넘게) | 0.3–1.0 |
| 무회전 | 16–24 m 중거리 퍼펙트(FEEL F-23, F-30)에서 저절로 | 0.2–0.8 |
| 헤딩 슛 | 크로스를 문전에서 | ≥ 2 |
| 발리 | 떨어지는 크로스·클리어 공 | ≥ 1.5 |
| 오버헤드킥 | 골문 등진 채 0.9–2.2 m 공, 더 좋은 동료가 없을 때 | 0.5–1.5 (FEEL C7 ≥ 0.5) |
| 가위차기 | 옆에서 오는 크로스 0.6–1.4 m | 0.3–1.0 |
| 다이빙 헤딩 | 낮은 크로스(0.4–1.0 m)에 달려드는 공격수 | 0.2–0.8 |

- 공중 합계(헤딩 + 발리 + 오버헤드 + 가위 + 다이빙) ≥ 3(realism R13) 이고 ≤ 9.
- 각 종류의 슛 가치(`shotValue`)에 종류별 성공 확률 표를 곱해 비교한다. 표는 `shots` 묶음 결과로 맞춘다.

### 5.6 연출 고리 (S 단계가 사건을 내고 feel-build 가 그림·소리)
- 슬로: 오버헤드 0.35× 18틱(접촉 10틱 전부터), 다이빙 헤딩 0.5× 10틱, 가위차기 0.5× 12틱. 땅 슛은 슬로 없음(빠름이 맛).
- 꼬리 종류(`shot.style`·`grade` 로 gfx-fx 가 고름): 퍼펙트 강슛 `'power'`(금빛), 감아차기 `'curl'`, 무회전 `'knuckle'`, 칩슛 `'arc'`(F-31 카메라 살짝 위로), 오버헤드 `'power'`.
- 팝업 글자: '오버헤드!', '다이빙 헤딩!', '감아차기!', '무회전!', '칩슛!' (8장). 양 팀 모두 띄운다. 골이 아니어도 유효 슛이면 띄운다.
- `edge`(골대 테두리 예고), `nearMiss`(골대 밖 0.3 m 안으로 지나감), `save{kind:'block'}`, `save.super` 는 FEEL F-08·F-09 대로 S 가 낸다.

### 5.7 검사 (5장)
- `controls_proof` 새 경우(S 단계): ST1 K 모으기 중 J → `style 'chip'` 이고 그 틱 등급, ST2 K 모으기 9틱에 L → 차지 취소 + 스핀, 12틱에 L → `'curl'`, ST3 터치 B 위로 밀기 → 칩, 옆 → 감아차기, ST4 18 m 퍼펙트 → `'knuckle'`, 14 m 퍼펙트 → `'drive'`, ST5 공 높이 1.5 m · 등짐 120° → `'overhead'`, ST6 스틱 당김 130° · 등짐 80° → `'overhead'`, ST7 공 0.7 m · 거리 2 m · 빠르기 6 → `'diving'`, ST8 옆에서 오는 1.0 m 공 → `'scissor'`, ST9 차지 중 A 가 궁극기 조합으로 4틱 늦지 않음, ST10 같은 입력 기록 두 번 → 같은 흔들림 길(결정론).
- `node tools/simtest.mjs shots --matches 24`: 5.5절 경기당 목표(A 단계가 판정을 켬), 감아차기 20 m 옆 휨 2.5–4.0 m, 무회전 25 m 흔들림 ±0.4–0.8 m, 칩슛이 골라인 앞 0.5–2 m 에 떨어지는 비율(퍼펙트) ≥ 70%.
- `node tools/simtest/specials_proof.mjs`: FAIL 0(필살 슛은 이 장과 따로).
- 브라우저: `__hk.scenario` 로 오버헤드·다이빙 헤딩·감아차기·무회전 장면을 만들어 각 3장 스크린샷(.work/shots/fb2_*), 모션 클립이 맞게 나오는지 사람 눈 확인.

---

## 6. 역대 공 연결

`src/data/balls.js` 머리글의 연결 요청 (1)–(7)을 그대로 한다. 공 디자인(시대 느낌의 창작, 13종: `classic` + 12)은 공 작업이 만든 것을 쓰고 고치지 않는다.

### 6.1 경기 설정과 결정론 (P 단계)
- `src/sim/match.js`: `TOP_KEYS` 에 `'ball'` 를 더한다. `normalize` 에서 `cfg.ball = hasBall(src.ball) ? src.ball : BALL_DEFAULT`(모르는 id 는 실패가 아니라 기본값, 옛 저장값 때문). 정규화된 id 가 설정의 일부다.
- `match.core.ballPhys = Object.freeze({ ...getBall(cfg.ball).phys })` 를 경기 시작 때 한 번 담는다.
- 리플레이 머리글, `__hk` 진단, `simtest determinism` 이 `cfg.ball` 을 기록·비교한다. 같은 시드 + 같은 공 = 같은 경기.
- `balls.js` 의 `SIM_READS_BALL_PHYS` 를 `true` 로 바꾼다(이 한 줄만 고침).

### 6.2 물리 연결 (P 단계, `src/sim/physics.js`)
| 성격 | 어디에 | 식 |
|---|---|---|
| `drag` | `envOf()` 의 `k` | `k = pitch.airDrag × P.drag` (k 에만) |
| `magnus` | `envOf()` 의 `mk` | `mk = BALANCE.ball.magnus × P.magnus × (pitch.airDrag / BALANCE.ball.airDragStd)` |
| `bounce` | `bounce()` | `e × P.bounce` (3.3절 `e_eff` 안) |
| `knuckle` | 무회전 흔들림 | `A × P.knuckle` (5.2.3절) |
| `mass` | 차는 힘의 상한 | `speedMax`, `pass.ground.speedMax`, `clearance`, `gkPunt` 의 상한을 `÷ √P.mass`. 목표 자리에 맞춰 푸는 패스·크로스는 상한 안에서 그대로 맞춘다(무거운 공도 패스가 짧게 떨어지지 않음). 몸에 맞고 튀는 힘 `÷ √P.mass` |

- 예측(`predictBall`, `predictPath`, `simulateLaunch`, `ballLanding`)은 같은 `envOf` 를 쓰므로 AI·GK 예측이 공마다 맞는다.

### 6.3 설정·화면 (P 단계)
- 저장 키 `settings.ball` 은 이미 있다(`src/core/save.js` 23행, 검증 65행). 그대로 쓴다.
- `src/ui/flow.js buildMatch`(118행 부근 `config`)에 `ball: hasBall(pick.ball) ? pick.ball : (hasBall(ctx.settings.ball) ? ctx.settings.ball : BALL_DEFAULT)` 를 넣는다. `save.set('last', …)`(182행)에 `ball` 을 더한다. 컵·연습·관전 모드도 같은 규칙(관전 데모는 `classic`).
- `src/ui/screens/matchoptions.js`: '경기 공' 줄(`kit.row` 의 `choice`)을 위험 요소 줄 위에 더한다. 각 항목: 아이콘(`ballIcon(id)`), 이름(`b.name`), 시대 글(`b.era`, `year` 가 0 이면 '기본'). `kit.row` 에 아이콘 칸이 없으면 matchoptions 안에서 고른 공의 아이콘 한 장(64 px)과 설명 한 줄(`b.desc`)을 줄 아래에 그린다. 고르면 `settings.ball` 에도 저장한다.
- 그림 `src/gfx/chars/ball.js` 의 디자인 고르기 순서: `?_ball` → **`match.config.ball`** → `params.ball` → `settings.ball`. 리플레이·관전에서 경기 공이 그대로 보이게 경기 설정을 앞에 둔다.
- 글자(8장): `opt.ball` '경기 공', `opt.desc.ball`.

### 6.4 ±12% 한계 검사 (P 단계, 새 묶음 `ballphys`)
`node tools/simtest.mjs ballphys` (`tools/simtest/ballphys.mjs`):
1. 모든 공의 `phys` 다섯 칸이 `[1 − BALL_PHYS_RANGE, 1 + BALL_PHYS_RANGE]` = [0.88, 1.12] 안.
2. 잔디에서 공마다 같은 발길질 세 가지를 `simulateLaunch` 로 쏜다: (a) 강슛 28 m/s·12°(드래그·질량), (b) 20 m 로빙 패스(최대 상한 안), (c) 감아차기 24 m/s·옆 회전 44 rad/s.
3. `classic` 대비 사거리(첫 착지까지 수평 거리)와 체공 시간이 각각 **±12% 안**. 감아차기는 20 m 지점의 옆 휨도 ±12% 안.
4. 달(공기 0.001)에서 감아차기 휨이 잔디의 ≤ 15%(공기가 옅으면 덜 휨).
5. 넘는 공이 있으면 FAIL 이고, 공 작업 규칙대로 그 공의 표 값을 줄인다(balls.js 머리글).
- 그리고 `node tools/simtest.mjs determinism` 에 `ball: 'classic'` 과 다른 공 하나(목록 두 번째)로 같은 시드 두 번씩.
- 브라우저: 경기 설정 화면에서 공을 바꾸고 경기에 들어가 공 디자인이 바뀌는지 `node tools/shot.mjs --preset ui` 에 한 장.
