# 풍운축구: 영웅 격투 리그 — 아키텍처 (ARCHITECTURE)

이 문서는 **구속력 있는 계약**이다. 열 명 남짓의 구현자가 서로 묻지 않고 동시에 만들 수 있도록 파일 경로, 담당, 함수 서명, 상태·사건·명령의 모양, 시간 규칙, 에셋 이름, 디버그 훅, 성능 예산, 제작 순서를 정한다.

- **우선순위**: 소유자 요청 원문 > `BRIEF.md` > 이 문서 > `GDD.md` > `ANIM.md` · `ROSTER.md` · `PIPELINE.md`. 문서끼리 어긋나면 위쪽이 이긴다. GDD · ANIM.md · ROSTER.md · 데이터 파일의 설명을 바로잡은 곳은 19장에, 검수에서 메운 빈 곳은 20장에 모았다.
- **숫자의 정본**은 `src/data/balance.js` · `src/data/pitches.js` · `src/data/roster.json` 이다. 이 문서는 숫자를 다시 정하지 않는다. 이 문서에 적힌 숫자는 (가) 데이터 파일에 없는 구현 상수이거나 (나) 설명용 인용이다. (나)가 데이터 파일과 다르면 데이터 파일이 맞다.
- **정하는 것**: 모듈 사이의 경계. **정하지 않는 것**: 모듈 안쪽의 구현 방법.
- 이 문서의 이름·서명을 바꿔야 하면 코드를 먼저 바꾸지 말고 보고서에 "요청"으로 적는다. 계약에 없는 공개 함수를 더하는 것은 자유지만, 다른 모듈은 계약에 있는 것만 믿는다.
- **장 차례**: 0 용어 · 1 모듈 지도 · 2 공통 규약 · 3 데이터 창구 · 4 시뮬레이션 상태 · 5 선수 상태 기계 · 6 입력 명령 · 7 한 틱의 순서 · 8 시뮬레이션 공개 API · 9 사건 · 10 시간 제어 계약 · 11 core 의 API · 12 렌더 쪽 API · 13 에셋 · 14 애니메이션 · 15 정규 클립의 리타깃 · 16 테스트 · 디버그 계약 · 17 성능 예산과 모바일 · 18 제작 순서 · 19 GDD · ANIM 를 바로잡은 곳과 남은 문제 · 20 검수 — 빈 곳을 메운 결정(마지막 절 20.14 가 검수 기록).

## 0. 용어

| 말 | 뜻 |
|---|---|
| 틱 | `step()` 한 번. 실시간으로 1/60초. `match.tick` 이 센다 |
| 세계 틱 | 세계(선수·공·시계)가 실제로 나아간 틱. `match.simTick` 이 센다. 컷인 정지·전체 히트스톱 동안은 늘지 않는다 |
| 개체 시간 | 선수·공·개체마다의 시간 배율 `ts` (0…1). 그 개체의 타이머와 물리는 틱마다 `ts` 만큼만 나아간다 (10장) |
| 연출 정지(cine) | 컷인·격돌·시간 정지처럼 세계가 멈추고 화면 연출만 흐르는 구간. `match.cine` 이 알린다 |
| 팀 좌표 | `x′ = x · dir`, `z′ = z · dir`. `dir` 은 팀 0 이 +1, 팀 1 이 −1. 팀 좌표에서는 언제나 +x′ 가 공격 방향 |
| 사건 | 시뮬레이션이 틱마다 `match.events` 에 넣는 기록 (9장) |
| 명령 | 선수 한 명의 한 틱 입력 `{mx,mz,a,b,c,s,ult,sprint,switch}` (6장) |
| 담당 | 모듈의 주인. 1장의 표에 있는 이름으로 부른다 |

---

## 1. 모듈 지도

담당 이름은 `core` `data` `sim-core` `sim-ai` `sim-specials` `gfx-stage` `gfx-chars` `gfx-fx` `gfx-camera` `ui` `audio` `tools` 열둘이다. 이미 일하고 있는 세 담당 `design`(기획) · `anim`(공용 클립) · `asset`(모델·그림·소품·글꼴)의 파일은 **읽기만** 한다.

**파일은 자기 담당 칸에 적힌 경로에만 만든다.** 표에 없는 파일이 더 필요하면 자기 폴더 안에 자유롭게 만든다. 다른 담당의 파일은 고치지 않는다.

### 1.1 core — 담당 `core`

| 파일 | 내용 |
|---|---|
| `index.html` | 2.6절의 뼈대 그대로. 인라인 스크립트 없음(import map 한 개 예외) |
| `css/base.css` | 초기화, 캔버스, 층(z-index), 가로 전용 덮개, 로딩·오류 화면 |
| `src/main.js` | 부팅: 매개변수 → 설정·데이터 읽기 → 서비스 만들기 → 장면 진입 → `window.__hk` |
| `src/core/params.js` | URL 매개변수 읽기·검증 (16장) |
| `src/core/loop.js` | 고정 60Hz 누적기 + 렌더 프레임 (11.1절) |
| `src/core/input.js` | 키보드·터치·게임패드 → 명령, 메뉴 이동, 진동 (11.2절) |
| `src/core/bus.js` | 앱 수준 알림 (11.3절). 시뮬레이션 사건은 여기로 보내지 않는다 |
| `src/core/save.js` | localStorage `herokick.*` (11.4절) |
| `src/core/rng.js` | 시드 난수 (11.5절). **순수 JS** — sim 이 들여온다 |
| `src/core/math.js` | `clamp` `lerp` `wrapAngle` 등 (11.6절). **순수 JS** — sim 이 들여온다 |
| `src/core/assets.js` | 목록(manifest)·캐시·받기. three 를 모른다 (11.7절) |
| `src/core/scenes.js` | 장면 관리자 (11.8절) |
| `src/core/debug.js` | `window.__hk`, 디버그 덮개, 오류 모으기 (16.3절) |
| `src/core/textzoom.js` | 기기의 글자 크기 설정(안드로이드 앱 안 브라우저)을 재서 시트의 글자를 나누어 되돌린다. 스크립트가 글자 크기를 적는 곳은 모두 `fz(px)` 를 거친다 (20.21절). 시험은 `?textzoom=1.3` |
| `src/core/sheets.js` | 스타일시트 묶음 `menu` · `match` · `career` 를 타이틀 뒤에 붙인다 |
| `src/core/bootguard.js` | 첫 화면이 뜨기 전의 고장을 한국어로 알린다. 모듈이 아니고 다른 파일을 하나도 부르지 않는다 (17.4절) |
| `src/core/retry.js` | `again(run, waits)`: 뒤에 받는 모듈 · 스타일시트를 끊기면 다시 받는다 (13.1절) |
| `src/core/slice.js` | `breathe(budget)`: 긴 일을 몇 ms 짜리 토막으로 나누어 그 사이에 그림과 누름이 지나가게 한다 (17.3절) |
| `src/core/perfnote.js` | 끊김 기록: 늦은 그림마다 때와 까닭을 적는다 (17.6절). 보는 화면은 `src/ui/screens/perf.js` |
| `src/core/calm.js` | `calmMode(ctx)` · `stillMode()`: 번쩍임과 움직임을 줄이는가 (17.4절) |
| `src/core/store.js` · `store_wire.js` · `store_migrate.js` · `store_code.js` · `store_file.js` · `store_carry.js` | 저장소와 뒷단 셋, 게임에 잇는 줄, 옛 문서 고치기, 글자 코드, 저장 파일(CAREER_SPEC 13장 · 13.8), 한 파일 게임에 담아 온 저장. 타이틀 뒤에 받는다 |
| `src/scenes/boot.js` `menu.js` `match.js` | 부팅 장면, 메뉴 장면(ui 의 흐름을 부른다), 경기 장면(12.8절의 배선) |
| `src/scenes/late.js` · `warm.js` | 이펙트 · 카메라 · HUD 를 타이틀 뒤에 만든다 · 메뉴에서 쉬는 동안 다음 경기의 것을 받아 둔다 (20.21절). ui 는 장면을 들여오지 않으므로 `ctx.loadLate` · `ctx.warmMatch` 로만 부른다 |
| `src/scenes/shapes.js` | `settleShapes(ctx, match)`: 경기가 시작되기 앞에 물건의 모양을 굳힌다 (17.8절) |
| `src/dev/mockmatch.js` | **계약 견본**: 이 문서의 상태 모양을 지키는 가짜 경기와 모든 사건을 차례로 내는 회전목마 (18.3절) |
| `src/dev/nullmods.js` | 렌더 모듈의 빈 구현 여섯 개 (18.3절) |

### 1.2 data — 담당 `data`

| 파일 | 내용 |
|---|---|
| `src/data/index.js` | 유일한 데이터 창구: `loadData` `getTeam` `getHero` `getSpecial` `getSummon` `getPitch` … (3장) |
| `src/data/enums.js` | 상태·단계·사건·원형·원소 이름 상수 (3.4절). 이 문서의 이름표를 그대로 옮긴 것 |
| `src/data/validate.js` | `validateData()` — 명단·경기장·밸런스 교차 검사 |
| `src/data/roster.json` `balance.js` `pitches.js` | **담당 `design`. 읽기만.** `index.js` 를 거치지 않고 직접 읽지 않는다 (`BALANCE` 는 `index.js` 가 다시 내보낸다) |

### 1.3 sim-core — 담당 `sim-core`

| 파일 | 내용 |
|---|---|
| `src/sim/index.js` | 공개 창구: `createMatch` `step` `serialize` `deserialize` `hashMatch` `summarize` `createRunner` `debugScenario` `neutralInput` (8장) |
| `src/sim/core.js` | `makeSim({ ai, specials })` — AI 와 필살기 구현을 주입받아 위 함수들을 만든다 (18.2절) |
| `src/sim/match.js` | 상태 만들기, 직렬화, 해시 |
| `src/sim/step.js` | 한 틱의 순서 (7장) |
| `src/sim/time.js` | 히트스톱·슬로모션·연출 정지·`applyFeel` (10장) |
| `src/sim/events.js` | `emit` 과 사건 이름 |
| `src/sim/input.js` | 명령 해석: 눌림·뗌·선입력·동시 누름·연타 (6장) |
| `src/sim/players.js` | 선수 운동, 상태 기계, 스태미나, 균형, 기력 |
| `src/sim/physics.js` | 공 물리, 벽·골대·그물·몸 충돌, 예측 |
| `src/sim/actions.js` | 드리블·받기·패스·슛·감아차기·발리·헤딩·선수 전환 |
| `src/sim/combat.js` | 타격·어깨치기·태클·회피·절묘한 회피·넉다운·탈취 |
| `src/sim/keeper.js` | 골키퍼의 **실행**: 다이빙 운동, 잡기·쳐내기 판정, 들고 있기, 던지기·차기 |
| `src/sim/rules.js` | 단계, 시계, 골, 킥오프, 골든골, 교착, 기록, 버튼 안내(`hint`) |
| `src/sim/drama.js` | 골문 앞과 막판의 규칙이 함께 쓰는 도우미: `dramaOf`(켜진 토막), `watchDrama`(살아 있는 공 · 리바운드 · 골라인), 숫자는 `src/data/balance_drama.js` (POLISH_SPEC 9.3) |
| `src/sim/hazards.js` | 경기장 해저드 |
| `src/sim/fallback.js` | `FallbackAI` `FallbackSpecials` — 다른 담당의 구현 없이 sim-core 를 돌리는 최소 구현 |
| `src/sim/debug.js` | 디버그 시나리오, 불변식 검사 |

### 1.4 sim-ai — 담당 `sim-ai`

| 파일 | 내용 |
|---|---|
| `src/sim/ai/index.js` | 창구: `initAI` `thinkAI` `aiClashMash` `aiGkSpecial` (8.5절) |
| `src/sim/ai/team.js` `field.js` `gk.js` `util.js` | 팀 대형·지원, 필드 선수 결정, 골키퍼의 **판단**, 공용 계산 |

### 1.5 sim-specials — 담당 `sim-specials`

| 파일 | 내용 |
|---|---|
| `src/sim/specials/index.js` | 창구: `initSpecials` `specialKindFor` `canUseSpecial` `requestSpecial` `commitSpecialRequests` `interruptSpecial` `updateSpecials` `onCineStart` `onCineTick` `onCineEnd` `promptPress` (8.6절) |
| `src/sim/specials/choreo.js` | 발동 동작 표 `CHOREO` (공 띄우기·준비 동작 길이, 14.5절) |
| `src/sim/specials/shot.js` | 필살 슛 공통(위력 S, 조준, 판정면) + 원형 여덟 |
| `src/sim/specials/dribble.js` `defense.js` `save.js` | 돌파 다섯, 수비 다섯(힘겨루기 포함), 세이브 넷 |
| `src/sim/specials/clash.js` `prompt.js` `ultimate.js` | 격돌, 골키퍼 타이밍 버튼, 궁극기 덧붙임과 소환물 휩쓸기 |

### 1.6 gfx-stage — 담당 `gfx-stage`

| 파일 | 내용 |
|---|---|
| `src/gfx/three.js` | **three 를 들여오는 유일한 곳** (2.2절) |
| `src/gfx/gltf.js` | `loadGLB` `loadTexture` — 없으면 `null` 을 주는 받기 (13.2절) |
| `src/gfx/quality.js` | 품질 단계 표와 자동 조절 (17장) |
| `src/gfx/warmup.js` | `warmUp(stage)` · `drawn(stage)`: 로딩 화면을 걷기 전에 셰이더와 그림을 칩에 다 올린다 (17.3절) |
| `src/gfx/stage.js` | `Stage` — 렌더러·장면·카메라 객체·조명·그리기 (12.2절) |
| `src/gfx/stage/pitch.js` `sky.js` `lights.js` `goals.js` `props.js` `stands.js` `standplans.js` `crowd.js` `crowdpeople.js` `crowdatlas.js` `weather.js` `hazards.js` | 바닥과 선(테마 8종), 하늘, 조명, 골대와 그물, 소품 배치, 관중석(20.18절), 관중(20.18절), 날씨 입자, 해저드의 **붙박이** 모습(분출구·석등·물결) |
| `src/gfx/post.js` | 후처리: 블룸·색 보정·비네트·FXAA |
| `src/scenes/stagelab.js` | `?scene=stagelab` 경기장 보기 |

### 1.7 gfx-chars — 담당 `gfx-chars`

| 파일 | 내용 |
|---|---|
| `src/gfx/chars.js` | `Chars` — 배우 10명 + 공 (12.3절) |
| `src/gfx/chars/actor.js` | 영웅 GLB 읽기·복제·키 맞추기, 없으면 대역 인형 |
| `src/gfx/chars/animator.js` | 시뮬레이션 상태 → 클립과 시각 (14장) |
| `src/gfx/chars/animmap.js` | 14장의 표를 옮긴 데이터 |
| `src/gfx/chars/procanim.js` | 절차 자세 — 클립이 없거나 대체 클립이 어색할 때 (14.7절, 15.5절) |
| `src/gfx/chars/placeholder.js` | 대역 인형(기준 뼈대 + 도형 몸) (13.3절) |
| `src/gfx/chars/outline.js` | 외곽선·림라이트·번쩍임·색조 |
| `src/gfx/chars/stock.js` `lightact.js` `idle.js` | 이 경기에서 틀 수 있는 클립의 목록, 가벼운 action 과 이어 담은 클립, 메뉴에서 쉬는 동안의 준비 (17.7절) |
| `src/gfx/chars/markers.js` `markbatch.js` | 발밑 고리, 머리 위 화살표·갈매기 표시, 이름표, 충전 막대. 고리와 화살표는 묶음 둘로 그린다 (17.7절) |
| `src/gfx/chars/batch.js` `rigfast.js` `posemix.js` | 배우 열 명을 한 번에 그리기, 뼈 행렬의 빠른 셈, 클립의 자세를 뼈에 쓰기 (17.7절) |
| `src/gfx/matrix.js` `src/gfx/stage/onedraw.js` `src/gfx/dissolve.js` | 그리기 직전의 행렬 셈, 서 있는 것들을 한 번에 그리기, 장면이 바뀔 때의 겹침 (17.7절) |
| `src/gfx/fastdraw.js` `src/gfx/unseen.js` | 이미 그려 본 물체를 다시 그리는 짧은 길, 화면에 한 점도 남기지 않는 것을 빼기 (17.7절) |
| `src/gfx/shell.js` | `Shell`: 골 장면 · 다시 보기 · 경기의 끝이 그리는 '보기 전용 경기' 의 껍데기 (17.8절) |
| `src/gfx/flat.js` `src/gfx/skindepth.js` | 표시들이 나눠 쓰는 재질, 몸의 그림자가 나눠 쓰는 재질 (17.7절) |
| `src/gfx/chars/ball.js` | 공 모델·회전·찌그러짐, 그림자 점 |
| `src/gfx/chars/motion.js` · `football.js` · `procparty.js` | 몸에 얹는 동작, 축구 동작의 표(공 보기 · 뛰어넘기 · 꺾는 발 · 공 달라는 손), 절차 축하 |
| `src/gfx/chars/kicks.js` · `contact.js` | 땅의 공을 어떻게 차는가(각 · 세기 · 센 발 → 클립) · 닿는 면을 공에 맞추고 디딤발을 놓는 하나뿐인 해결사 (ANIM.md 14장) |
| `src/gfx/chars/airmap.js` · `gait.js` · `soft.js` | 공중 · 받기 · 태클 · 골키퍼의 클립과 때 · 걸음의 몸가짐과 드리블의 발 · 팔다리의 튐 막이 |
| `src/gfx/chars/shoulder.js` | 어깨: 위팔의 3/4 만 도는 절반 관절(`tieHalf` · `halfTurn`, 일반 선수)과 팔을 따라가는 어깨뼈 · 팔의 끝(`Girdle`, 모든 배우). ANIM.md 14.8, CAREER_SPEC 8.5 |
| `src/gfx/chars/embrace.js` | 두 사람이 안을 때 손을 상대 등의 겉면에 대는 해결사 (ANIM.md 14.6) |
| `src/gfx/chars/joy.js` · `joywear.js` | 세리머니의 길(달려 들어와 서기)과 몸마다 입히기 |
| `src/gfx/chars/party.js` | 누가 어떻게 기뻐하고 아쉬워하는가 (`PARTY` · `POOL` · `MATE` · `SAD`) |
| `src/gfx/chars/stylemove.js` · `stylecele.js` · `styleform.js` | 스타일 상점의 세리머니 · 슛 폼 · 드리블 (CAREER_SPEC 22장) |
| `src/gfx/chars/generic.js` · `dolls.js` · `lite.js` | 도전 모드의 일반 선수, 대역, 가장 낮은 화질의 영웅 |
| `src/gfx/chars/men.js` · `casting.js` | 일반 선수의 두상 묶음(`assets/chars/men`) 열기 · 합치기 · 칠하기, 선수마다의 배역 (CAREER_SPEC 8.1.1) |
| `src/gfx/chars/weapons.js` · `weapon_data.js` · `weapon_fit.js` | 등과 허리에 멘 무기 (영웅마다 파일 하나) |
| `src/gfx/lookroom.js` | 외형 고르기와 스타일 상점에 서는 진짜 선수. ui 는 `ctx.portraits.lookRoom()` 으로 부르고, 캔버스가 든 칸에 `cr-room3d` 를 붙여야 크기가 잡힌다. 그린 것을 캔버스로 옮길 때는 `readRenderTargetPixelsAsync` 로 받아 주 스레드가 칩을 기다리지 않는다(안 되는 기기에서만 바로 읽는다). 한 장을 받는 동안에는 다음 장을 그리지 않는다 |
| `src/gfx/replay.js` · `goalplan.js` · `goalview.js` · `endview.js` | 다시 보기, 골 장면의 자리와 보기 전용 경기, 이긴 경기의 끝 (20.21절) |
| `src/gfx/animlib.js` | **담당 `anim`. 읽기만.** 정규 클립 → `THREE.AnimationClip` (15장). 다시 구현하지 않고 이것을 쓴다 |
| `src/scenes/viewer.js` | `?scene=viewer` 캐릭터 보기 |

### 1.8 gfx-fx — 담당 `gfx-fx`

| 파일 | 내용 |
|---|---|
| `src/gfx/fx/index.js` | `Fx` (12.4절) |
| `src/gfx/fx/particles.js` `trails.js` `shock.js` `decals.js` | 입자 풀, 꼬리, 충격파·고리, 바닥 자국 |
| `src/gfx/fx/elements.js` `archetypes.js` `impacts.js` `summons.js` | 원소 10종, 원형별 모습, 임팩트 5종, 소환물 |
| `src/gfx/fx/summonstage.js` · `summonskin.js` | 무대에 서는 소환물 열하나의 표 `STAGE[id]`(prop · sweep · mount · run, 바닥 표시, 빛줄기, 칼끝, 그늘, 단단함, 공 쫓기, 속 빔), 소환물 GLB 를 재질마다 한 `SkinnedMesh` 로 (이름 붙은 노드가 뼈가 된다) |
| `src/gfx/fx/wake.js` · `walls.js` · `ship.js` | 맞은 뒤의 몇 걸음(발자국 · 먼지 · 뺏은 공의 꼬리), 방벽, 거북선 |
| `src/gfx/fx/summonrig.js` · `src/gfx/ride.js` | 소환물 모델의 움직임, 말에 앉아 타는 자세의 수와 곡선 (20.19절) |
| `src/gfx/fx/feel.js` | **타격감 다리**: `cls` 가 붙은 사건 → 불꽃·번쩍임·흔들림·의성어·진동 |
| `src/gfx/fx/ents.js` `ballfx.js` `hazardfx.js` | 시뮬레이션 개체의 모습, 공 꼬리·낙하지점 고리, 해저드의 **순간** 이펙트 |
| `src/gfx/fx/screen.js` + `css/fx2d.css` | 화면 2D 층: 번쩍임, 집중선, 위아래 검은 띠 |
| `src/scenes/fxlab.js` | `?scene=fxlab` 이펙트 실험실 |

### 1.9 gfx-camera — 담당 `gfx-camera`

| 파일 | 내용 |
|---|---|
| `src/gfx/camera.js` | `CameraDirector` (12.5절) |
| `src/gfx/camera/follow.js` `director.js` `shots.js` `shake.js` | 중계 추적, 연출 감독, 샷 목록, 흔들림 |
| `src/scenes/camlab.js` | `?scene=camlab` 샷 보기 |

### 1.10 ui — 담당 `ui`

모양과 부품은 `docs/UI_KIT.md` 가, 왜 이 모양인지와 지켜야 할 약속은 20.20절이 정본이다.

| 파일 | 내용 |
|---|---|
| `src/ui/index.js` | `UI` — 화면 하나를 띄우고 닫는다, 로딩 · 오류 · 하프타임과 과제 판 (12.6절). HUD 는 들여오지 않는다: `loadHud()` 가 타이틀 뒤에 받는다 |
| `src/ui/matchhud.js` · `dom.js` | `MatchHud`(HUD 와 경기 위의 판을 잇는다: `hud` `cutin` `touch`, 미션 줄, 세리머니 단추) · 칸 하나를 만드는 `el()` (타이틀도 쓴다) |
| `src/ui/coach.js` · `text_coach.js` | 진 까닭 한 줄 (POLISH_SPEC 7.2). 화면이 없는 순수 함수 |
| `src/ui/misline.js` · `missionkit.js` · `celepick.js` · `rarefont.js` | 도전 모드의 미션 줄, 미션의 글자, 골 뒤의 세리머니 단추 셋, 드문 음절의 글꼴 |
| `src/ui/stylename.js` | 산 슛 폼을 쓰거나 공격에서 산 드리블을 처음 쓸 때 내 선수 위에 그 스타일의 이름을 48틱 띄운다. 타격 글자나 알림, 화면 끝에 걸리면 물러난다 |
| `src/ui/flow.js` | 메뉴 흐름: 타이틀 → 모드 → 팀 → 경기장 → 옵션 → VS → (경기) → 결과. 화면 모듈은 처음 쓸 때 받는다 |
| `src/ui/stagekit.js` · `blades.js` · `menupics.js` · `css/k2.css` | 메뉴의 한 벌: 틀 셋(`picture` `dense` `dialog`) · 부품 · 화면 바꾸기 · 그림. 타이틀 뒤에 받는다 |
| `src/ui/clash.js` | 두 팀의 충돌 화면(팀 고르기 · VS)과 팀의 색을 정하는 `faceOf` `facesOf` `markOf` |
| `src/ui/screens/*.js` | `title` `menu` `teamselect` `pitchselect` `matchoptions` `ballpick` `vs` `loading` `pause` `halftime` `result` `cup` `dream` `practice` `settings` `about`(게임 정보) `help`(`help_body`), 도전 모드의 `career*` |
| `src/ui/hud.js` | 점수판, 팀 초상 줄, 조종 선수 카드, 레이더(우리 편은 동그라미, 상대는 네모), 알림 띠, 연타 수, 버튼 안내, 화면 밖 공 화살표. 팀 판의 색은 `plateOf(색)` 이 정한다 |
| `src/ui/hudhelp.js` · `keycaps.js` · `cuelook.js` · `cuelook_hud.js` | 경기 중의 안내와 글쇠 그림 |
| `src/ui/notices.js` · `resultfx.js` · `subtitle.js` · `toast.js` | 특별 알림과 해설 줄, 경기 끝의 박자, 영웅 대사의 자막, 위에서 내려오는 알림과 저장 표시 |
| `src/ui/cutin.js` · `cutin_art.js` · `cutin_frame.js` · `cutin_gauges.js` | 필살기 컷인, 골키퍼 타이밍 고리, 격돌 막대 |
| `src/ui/touch.js` | 터치 패드 |
| `src/ui/portrait.js` | 초상 파일이 없을 때 그려 내는 작은 초상과 영웅의 색 묶음 (13.4절) |
| `src/ui/tournament.js` `dreamteam.js` `practice.js` | 8강 컵, 드림팀, 수련 과제의 규칙 |
| `src/ui/career.js` · `career_view.js` · `career_art.js` · `career_keys.js` | 도전 모드의 흐름과 그림 |
| `src/ui/text.js` + `text_menu.js` `text_front.js` `text_modes.js` `text_hud.js` | **모든 화면 글자**(한국어). 다른 모듈은 글자를 직접 쓰지 않고 `t(열쇠)` 로 받는다. `text.js` 는 타이틀이 받으므로 화면의 글은 나머지 넷에 쓴다 |
| `css/fonts.css` `base.css` `intro.css` | 타이틀까지 받는 것 (`index.html`) |
| `css/k2.css` `menu.css` `match_menus.css` `modes.css` `career.css` | 메뉴 (`src/core/sheets.js` 의 `menu` · `career` 묶음) |
| `css/hud.css` `hudhelp.css` `notices.css` `touch.css` `cutin.css` `resultfx.css` `subtitle.css` `fx2d.css` | 경기 (`match` 묶음) |
| `src/scenes/uilab.js` | `?scene=uilab` 화면·HUD 보기 |

### 1.11 audio — 담당 `audio`

| 파일 | 내용 |
|---|---|
| `src/audio/index.js` | `AudioSys` (12.7절) |
| `src/audio/synth.js` `sfx.js` `music.js` `crowd.js` `voice.js` `mixer.js` | 합성기, 효과음 조리법, 음악(파일 + 합성 순서기), 관중, 음성, 버스·음량 |
| `src/audio/files.js` `stands.js` `stands_table.js` `calls.js` `layers.js` `matchfx.js` | 소리 파일(묶음 `assets/audio/packs.json` + `pack/*.mp3`), 리그마다의 응원석(13.7절), 사람의 부름, 겹치는 층, 경기 소리 |
| `src/scenes/audiolab.js` | `?scene=audiolab` 소리 듣기 |

### 1.12 tools — 담당 `tools`

| 파일 | 내용 |
|---|---|
| `tools/serve.mjs` | 정적 서버 + CSP 머리말 + manifest 즉석 생성 (16.4절) |
| `tools/shot.mjs` | Playwright 스크린샷 (16.5절) |
| `tools/simtest.mjs` | AI 대 AI 대량 검사 (16.6절) |
| `tools/check.mjs` | 정적 검사: 들여오기 규칙, 금지 함수, 외부 주소 (16.7절) |
| `tools/manifest.mjs` | `assets/manifest.json` 만들기 (13.1절) |
| `tools/schema.mjs` | 상태·사건 모양 검사기. simtest 와 mockmatch 검사가 같이 쓴다 |
| `src/scenes/simview.js` | `?scene=simview` — three 없이 2D 캔버스로 시뮬레이션을 내려다본다. sim 담당들의 눈 |

### 1.13 이미 있는 것 (읽기만)

| 경로 | 담당 | 쓰는 쪽 |
|---|---|---|
| `src/gfx/animlib.js`, `assets/clips/index.json` + 묶음 GLB, `tools/animlib/**`, `tools/pipeline/clip_plan.json`, `docs/ANIM.md` | `anim` | gfx-chars |
| `assets/heroes/` `assets/portraits/` `assets/cutins/` `assets/props/` `assets/tex/` `assets/audio/` `assets/ui/` `assets/fonts/`, `css/fonts.css`, `tools/pipeline/**`, `tools/blender/**`, `docs/PIPELINE.md` | `asset` | gfx-*, ui, audio |
| `src/data/roster.json` `balance.js` `pitches.js`, `docs/GDD.md` `docs/ROSTER.md`, `tools/validate_roster.mjs` | `design` | data |
| `vendor/three/**` | (벤더) | `src/gfx/three.js` 만 |

---

## 2. 공통 규약

### 2.1 실행 환경

- 빌드 없음. 정적 서버로 `herokick/index.html` 을 연다. 모든 코드는 ES 모듈(`.js`), 도구는 node 22 의 `.mjs`.
- 외부 요청 없음. 주소에 `http://` `https://` 가 들어가는 코드·CSS 를 쓰지 않는다.
- CSP `script-src 'self'` 에서 돈다: `eval` · `new Function` · 인라인 스크립트 · 인라인 이벤트 속성 금지. `<style>` 요소와 `style="…"` 속성도 쓰지 않는다(자바스크립트의 `el.style.x = …` 는 된다). 동적 `import()` 는 같은 출처 파일에만 쓴다.
- import map 은 `index.html` 의 `<script type="importmap">` 한 개뿐이다. `tools/serve.mjs` 가 그 내용의 sha256 을 CSP 에 넣어 준다 (16.4절).
- 지원 브라우저: Chromium 115+, Safari 16.4+ (iOS 포함), Firefox 115+. WebGL2 필수. 최상위 `await` 와 동적 `import()` 를 쓴다.

### 2.2 들여오기 규칙 (층)

```
src/data/**      →  src/data/** 만. (node 에서 roster.json 을 읽을 때만 동적 import('node:fs/promises'))
src/sim/**       →  src/sim/**, src/data/**, src/core/rng.js, src/core/math.js 만.   three · DOM · window · performance · Date · Math.random 금지
src/core/**      →  src/core/**, src/data/** 만.   three 금지
src/gfx/**       →  src/gfx/**, src/core/**, src/data/** 만.   three 는 './three.js' (또는 '../three.js') 에서만
src/ui/**        →  src/ui/**, src/core/**, src/data/** 만.   three 금지. 예외: tournament.js · practice.js 는 src/sim/index.js 를 들여온다
src/audio/**     →  src/audio/**, src/core/**, src/data/** 만
src/scenes/**, src/main.js, src/dev/**  →  무엇이든
```

- **렌더 쪽 모듈(gfx · ui · audio)은 서로를 들여오지 않는다.** 서로의 기능은 `ctx.stage` · `ctx.chars` · `ctx.fx` · `ctx.camera` · `ctx.ui` · `ctx.audio` 로 부른다 (12.1절). 그래서 어느 하나가 빈 구현이어도 나머지가 돈다.
- 렌더 쪽 모듈은 `src/sim/**` 을 들여오지 않는다. 경기 상태는 **평범한 데이터**로만 읽는다. 이름 상수는 `src/data/enums.js` 에서 받는다.
- `three` 를 직접 들여오는 파일은 `src/gfx/three.js` 하나다. 내용은 아래로 고정한다. 애드온이 더 필요하면 gfx-stage 에게 "요청"한다 (필요한 파일이 `vendor/three/addons/` 에 없으면 `npm pack three@0.187.0` 에서 복사하는 것까지 gfx-stage 의 일).

```js
// src/gfx/three.js — three 를 들여오는 유일한 곳
export * from 'three';
export { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
export * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
export { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
export { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
export { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
export { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
export { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
export { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
export { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
```

  쓰는 쪽: `import * as THREE from './three.js';` 또는 `import { Vector3, GLTFLoader } from '../three.js';`

### 2.3 좌표·단위·각도 (BRIEF 3장 그대로)

- 오른손 좌표, +Y 위. 경기장은 XZ 평면, 원점이 센터 서클. m · 초 · 라디안. 시뮬레이션의 시간 단위는 틱(1/60초).
- 골라인 `x = ±22`, 터치라인 `z = ±14`. 골문 `z ∈ [−2.75, 2.75]`, 높이 2.4, 깊이 2. 값은 `BALANCE.field` 에서 읽는다.
- 팀 0(홈)은 +X 로 공격하고 골문은 `x = −22`. 팀 1 은 −X 로 공격하고 골문은 `x = +22`. 진영 교대 없음. "골 `g`" 라고 쓰면 **팀 g 가 지키는 골문**이다.
- `yaw`: Y 축 회전. 0 이면 +Z 를 본다. 바라보는 방향 벡터 = `(sin yaw, 0, cos yaw)`. three 에서는 `object.rotation.y = yaw` 그대로다.
- 기본 카메라는 +Z 쪽 높은 곳에서 −Z 를 본다. 화면 오른쪽 = +X, 화면 위쪽 = −Z.
- 선수의 `y` 는 발 높이, 공의 `y` 는 중심 높이(반지름 `BALANCE.ball.radius`).
- 캐릭터 모델 공간: +Z 를 보고 섬, 발 높이 0, +X 가 캐릭터의 **왼쪽**.

### 2.4 이름

- 선수 번호 `id` 는 0…9 로 고정이다. 팀 0 이 0–4, 팀 1 이 5–9. 팀 안의 순서는 `GK, DF, MF, FW1, FW2`. 그러니 `team = id < 5 ? 0 : 1`, 골키퍼는 0 과 5.
- 영웅·팀·필살기·소환물·경기장의 id 는 데이터 파일의 문자열 그대로 쓴다 (`yi_sunsin`, `kor`, `turtle_ship_charge`, `turtle_ship`, `moon`).
- 코드의 식별자는 영어, 주석과 화면 글자는 한국어. 화면 글자는 `src/ui/text.js` 한 곳에 둔다.
- CSS 클래스 머리말: core `hk-`, ui 화면 `ui-`, HUD `hud-`, 터치 `tp-`, 컷인 `ci-`, 화면 이펙트 `fx2d-`.
- 색은 `'#RRGGBB'` 문자열로 주고받는다.

### 2.5 코드 규칙

- 모듈은 부작용 없이 들여와져야 한다(들여오는 것만으로 DOM 을 만들거나 소리를 내지 않는다). 예외는 `src/main.js`.
- 매 프레임 불리는 함수(`sync` `update` `step`)에서 객체·배열·클로저를 새로 만들지 않는다. 벡터는 모듈 안에 미리 만들어 둔 것을 다시 쓴다. 사건 객체는 예외다.
- 에셋이 없어서 생기는 일은 **오류가 아니다**. 받기 함수는 던지지 않고 `null` 을 준다 (13장). 계약 위반(없는 id, 잘못된 설정)은 `Error` 를 던진다.
- `console.log` 는 남기지 않는다. 알림은 `console.warn('[hk:<담당>] …')`, 디버그는 `ctx.params.debug` 일 때만.
- 시뮬레이션의 결정론 규칙은 8.3절.

### 2.6 `index.html` 뼈대와 화면 층

```html
<!doctype html>
<html lang="ko" data-hk="loading">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no">
  <title>풍운축구: 영웅 격투 리그</title>
  <link rel="stylesheet" href="css/fonts.css">
  <link rel="stylesheet" href="css/base.css">
  <link rel="stylesheet" href="css/intro.css">
  <script type="importmap">{"imports":{"three":"./vendor/three/three.module.js","three/addons/":"./vendor/three/addons/"}}</script>
  <script type="module" src="src/main.js"></script>
</head>
<body>
  <div id="hk-root">
    <canvas id="hk-canvas"></canvas>
    <div id="hk-fx2d"></div>
    <div id="hk-hud"></div>
    <div id="hk-cutin"></div>
    <div id="hk-touch"></div>
    <div id="hk-screens"></div>
    <div id="hk-system"></div>
  </div>
</body>
</html>
```

| 층 | id | z-index | 주인 | 내용 |
|---|---|---|---|---|
| 캔버스 | `hk-canvas` | 0 | gfx-stage | WebGL |
| 화면 이펙트 | `hk-fx2d` | 10 | gfx-fx | 번쩍임·집중선·검은 띠. `pointer-events: none` |
| HUD | `hk-hud` | 20 | ui | `pointer-events: none` (일시정지 단추만 받음) |
| 컷인 | `hk-cutin` | 30 | ui | `pointer-events: none` |
| 터치 | `hk-touch` | 40 | ui | |
| 화면 | `hk-screens` | 50 | ui | 메뉴·일시정지·결과 |
| 시스템 | `hk-system` | 100 | core | 가로 돌리기 덮개, 로딩, 오류, 디버그 |

- `#hk-root` 는 `position: fixed; inset: 0; width: 100vw; height: 100dvh; overflow: hidden; touch-action: none; user-select: none`.
- CSS 파일이 아직 없어도 게임은 돈다(`tools/serve.mjs` 는 없는 `css/*.css` 에 빈 CSS 를 준다 — 16.4절. 다른 서버에서는 404 가 날 뿐이다). 각 담당은 자기 CSS 를 빈 파일로라도 먼저 만든다.
- `<html data-hk>` 는 `loading` → `ready` (또는 `error`) 로 바뀐다. 자동화가 이것을 기다린다.
- 나머지 스타일시트는 `src/core/sheets.js` 가 쓰기 직전에 받는다(`loadSheets('menu' | 'career' | 'match')`). 받는 때가 달라도 겹치는 차례는 늘 그 파일의 `ORDER` 다. 새 시트를 더하면 `ORDER` 와 묶음에 함께 적는다. `career.css` 는 `match` 묶음에 넣지 않는다: 도전 모드의 경기는 이미 받은 뒤에 시작하고, 영웅만 나오는 경기는 일반 선수의 파일을 하나도 받지 않아야 한다(`tools/career/generic_shots.mjs` 의 hero).
- 글꼴은 `css/fonts.css` 가 정한 변수만 쓴다: `--font-title`(굵은 제목 글꼴 'HK Title') · `--font-ui`(화면 글자 'HK UI') · `--font-brush`(붓글씨, 타이틀과 컷인에만). 파일은 게임에 나오는 글자만 추려 구웠다. 글을 더해 새 글자가 생기면 `tools/pipeline/ui/fonts.py` 로 다시 굽고 `cover.py` 로 빠진 글자가 없는지 본다.

---

## 3. data — 데이터 창구 (`src/data/index.js`)

기획 담당이 넘긴 데이터는 `roster.json`(팀 8 · 영웅 40 · 필살기 104 · 소환물 14) · `balance.js` · `pitches.js` 세 파일이다. BRIEF 3장의 `teams.js heroes.js specials.js` 는 `roster.json` 한 파일로 왔다. **누구도 이 세 파일을 직접 읽지 않고 `src/data/index.js` 를 거친다.**

### 3.1 읽기

```js
export { BALANCE } from './balance.js';
export { PITCHES, PITCH_DEFAULT } from './pitches.js';

export async function loadData(opts = {})   // 한 번만 읽는다. 다시 부르면 같은 Promise. opts.roster 로 이미 읽은 객체를 줄 수 있다(테스트)
export function dataReady()                 // → boolean
```

- 브라우저: `fetch(new URL('./roster.json', import.meta.url))`. node: `import('node:fs/promises')` 로 같은 파일을 읽는다(`typeof window === 'undefined'` 일 때만 동적으로 들여온다).
- `loadData()` 가 끝나기 전에 아래 조회 함수를 부르면 `Error('data: loadData() first')`.
- `main.js` 와 모든 도구는 맨 먼저 `await loadData()` 를 한다. 그 뒤로는 전부 동기 함수다. **시뮬레이션은 비동기를 모른다.**
- 돌려주는 객체는 얼려 둔다(`Object.freeze`, 깊게). 받은 쪽이 고치지 못한다.

### 3.2 조회

```js
export function listTeams()                 // → Team[]  (roster 순서 = 화면 순서)
export function getTeam(id)                 // → Team.     없으면 Error('data: unknown team <id>')
export function listHeroes(filter)          // → Hero[].   filter = { team?, role? }
export function getHero(id)                 // → Hero
export function getSpecial(id)              // → Special
export function heroSpecials(heroId)        // → { shot, dribble, defense, save, ultimate }  각각 Special | null
export function getSummon(id)               // → Summon
export function listPitches()               // → Pitch[]
export function getPitch(id)                // → Pitch (3.3절의 평평한 별칭이 붙은 것)
export function getDifficulty(id)           // → BALANCE.ai.difficulty[id]   id: 'easy'|'normal'|'hard'|'legend'
export function elementInfo(element)        // → BALANCE.fx.elements[element]  { name, primary, secondary, glow, motif, sound }
export function statLerp(range, stat)       // range 가 [a,b] 면 a + (b−a)·(stat−1)/9, 숫자면 그대로.  stat 은 1…10
export function resolveTeam(side)           // 'kor' 또는 CustomLineup → ResolvedTeam (3.3절). 규칙 위반은 Error
export function resolveKits(home, away)     // ResolvedTeam 둘 → [colors0, colors1]  (색이 비슷하면 원정이 보조색을 입는다)
// validateData() 는 src/data/validate.js 에 있다 (도구만 부른다. 타이틀의 바이트에 넣지 않는다) → { ok, errors: string[], warnings: string[] }
```

모양 (데이터 파일 그대로):

```
Team    { id, name, nameEn, colors:{primary,secondary,accent}, flagDesc, motto, homePitch, captain, lineup:[5 heroId — GK,DF,MF,FW,FW 순] }
Hero    { id, name, nameEn, team, role:'GK'|'DF'|'MF'|'FW', era, title, bio, stats:{speed,power,shot,pass,defense,tech}(1…10),
          height(m), build:'slim'|'normal'|'big', look, voice:{shout,goal,hit},
          specials:{shot,dribble,defense,save,ultimate}(id|null), atkStyle:'fist'|'kick'|'sword'|'heavy'|'magic' }
Special { id, hero, name, nameEn, kind:'shot'|'dribble'|'defense'|'save'|'ultimate', archetype, element, cost, power, quote, summon(id|null), desc,
          fx:{color,color2,motif}, choreo:{ launch?|guard?, impact, camera, beat } }
Summon  { id, name, usedBy:[specialId], modelDesc }
Pitch   { id, name, nameEn, surface, desc, tip, physics:{gravity,ballFriction,ballBounce,airDrag,traction,moveScale,jumpScale},
          hazards:[{type, optional, …}], look:{sky,ground,lineColor,fog,lightColor,ambient,rim,propsTheme,props[],crowd,weather,kickUp,surfaceSound}, ambience, music }
```

- 소환물은 궁극기에만 붙지 않는다. 세이브(`great_wall_save`) · 수비(`queens_chariot`) · 슛(`trojan_horse_gift`) 에도 있다. `special.summon` 이 `null` 이 아니면 종류와 상관없이 소환물이 나온다.
- 궁극기의 `archetype` 은 슛 원형 여덟 중 하나다.

### 3.3 `getPitch` 의 평평한 별칭, 팀 풀기

BRIEF 7장은 경기장 값을 평평하게(`gravity`, `ballFriction` …) 적었고 실제 파일은 `physics` · `hazards` · `look` 으로 묶여 있다. `getPitch()` 는 원래 모양에 더해 BRIEF 의 이름을 **별칭으로 붙여** 돌려준다:

```
pitch.gravity = physics.gravity      pitch.ballFriction  pitch.ballBounce  pitch.airDrag  pitch.traction  pitch.moveScale  pitch.jumpScale
pitch.sky = look.sky    pitch.ground = look.ground    pitch.props = look.props    pitch.crowd = look.crowd
```

```
CustomLineup  { id:'dream0', name, colors:{primary,secondary,accent}, captain: heroId, lineup:[heroId ×5 — GK,DF,MF,FW,FW 칸 순] }

ResolvedTeam  { id, name, short, colors, homePitch|null, custom: bool,
                captain: heroId|null,          // 주장
                ultimate: specialId|null,      // 주장이 자기 나라에서도 주장일 때만. 아니면 null
                slots: [ { slot:'GK'|'DF'|'MF'|'FW1'|'FW2', role:'GK'|'DF'|'MF'|'FW', heroId } ×5 ] }
```

- `short`: 나라 팀은 id 의 대문자(`KOR`), 드림팀은 이름의 앞 세 글자.
- 드림팀 규칙(GDD 16.1): GK 칸에는 `role === 'GK'` 인 영웅만, 필드 칸에는 필드 영웅 누구나. **칸이 역할을 정한다** — `slots[i].role` 은 칸의 역할이고 영웅의 원래 `role` 과 다를 수 있다. 필살기는 영웅이 원래 가진 것만 쓴다(돌파 기술이 없는 영웅은 어느 칸에서도 없다). 한 팀에 같은 영웅 둘은 안 된다. 양 팀에 같은 영웅이 있는 것은 된다(선수 `id` 로 구분하므로).
- `resolveKits`: 두 `primary` 의 RGB 거리(0…1 로 정규화한 유클리드 거리 ÷ √3)가 `KIT_MIN_DIST`(0.173) 미만이면 원정 팀의 `primary` 와 `secondary` 를 맞바꾼다. 그래도 가까우면 원정 `primary` 를 `'#F2F2F2'` 와 `'#20242C'` 중 홈 색에서 먼 쪽으로 한다. 영웅 모델의 옷 색은 바꾸지 않는다 — 팀 구분은 발밑 고리·이름표·화살표의 색이 맡는다.

### 3.4 이름 상수 (`src/data/enums.js`)

```js
export const SLOTS = ['GK', 'DF', 'MF', 'FW1', 'FW2'];
export const ROLES = ['GK', 'DF', 'MF', 'FW'];
export const PHASES = ['intro', 'kickoff', 'play', 'goal', 'halftime', 'fulltime', 'ended'];
export const STATES = ['idle', 'move', 'charge', 'kick', 'aerial', 'strike', 'barge', 'slide', 'dodge', 'spin',
                       'stagger', 'launched', 'down', 'getup', 'stun', 'special', 'gkDive', 'gkHold', 'emote', 'out'];
export const KINDS = ['shot', 'dribble', 'defense', 'save', 'ultimate'];
export const ARCHETYPES = {
  shot: ['blast', 'curve', 'drop', 'split', 'ground', 'zigzag', 'giant', 'vanish'],
  dribble: ['dash', 'whirl', 'blink', 'ride', 'clone'],
  defense: ['shock', 'rush', 'pull', 'wall', 'freeze'],
  save: ['wall', 'catch', 'punch', 'time'],
};
export const ELEMENTS = ['fire', 'water', 'wind', 'earth', 'thunder', 'light', 'dark', 'ice', 'steel', 'spirit'];
export const LAUNCHES = ['overhead', 'volley', 'spin', 'stomp', 'charge', 'heel', 'flying', 'header', 'skyfall', 'rapid', 'summon'];
export const GUARDS = ['palm', 'rampart', 'slash', 'vortex', 'roar', 'timestop'];
export const IMPACTS = ['flash', 'shock', 'crack', 'burst', 'freeze'];
export const CAMERAS = ['orbit', 'low', 'top', 'side', 'dolly'];
export const ATK_STYLES = ['fist', 'kick', 'sword', 'heavy', 'magic'];
export const DIFFICULTIES = ['easy', 'normal', 'hard', 'legend'];
export const QUALITIES = ['low', 'mid', 'high', 'ultra', 'auto'];     // 17.1절. 'ultra' 는 GDD 16.3 에 없던 단계 (19장)
export const DEVICES = ['kb', 'pad0', 'pad1', 'pad2', 'pad3', 'touch', 'script'];
export const EVENTS = [ /* 9장의 사건 이름 전부, 9장에 적힌 순서대로 */ ];
```

타격감 등급 이름은 `Object.keys(BALANCE.feel.classes)` 다(24개). 따로 적지 않는다.

### 3.5 `validateData()` 가 보는 것

`tools/validate_roster.mjs` 의 규칙 전부에 더해: 팀의 `homePitch` 가 있는 경기장인가 · 주장이 그 팀 선수이고 궁극기를 가졌는가 · 모든 `special.hero` 와 `hero.specials` 가 서로 맞는가 · `special.summon` 이 있는 소환물인가 · `archetype` 이 `ARCHETYPES[kind]` 에 있는가(궁극기는 `shot` 의 것) · `BALANCE.special.shot|dribble|defense|save` 에 모든 원형의 값이 있는가 · 경기장 해저드 `type` 이 `bumpy softSand tide lowGravity meteor slide vent bumper gust` 중 하나인가 · `BALANCE.feel.classes` 의 `sound` 이름이 비어 있지 않은가. 오류가 하나라도 있으면 `ok: false`. `?debug=1` 과 `tools/simtest.mjs` 가 시작할 때 부른다.

---

## 4. 시뮬레이션 상태

경기 한 판의 모든 것이 `match` 객체 하나에 있다. **숫자 · 문자열 · 불리언 · `null` · 배열 · 평범한 객체만** 담는다. 함수 · 클래스 인스턴스 · `Map` · `Set` · 형식 배열 · `undefined` · `NaN` · `Infinity` · 데이터 객체의 참조는 담지 않는다(영웅은 `heroId` 로만 가리킨다). 그래서 `JSON.stringify(match)` 가 곧 저장이다.

아래 표기에서 `int` 는 정수, `number` 는 실수, 길이는 m, 속도는 m/s, 각은 rad, "틱"은 그 개체의 시간(10장)으로 센 틱이다.

### 4.1 `match`

```
Match {
  v: 1                       상태 모양의 판 번호
  cfg: MatchConfig           정규화된 설정 (8.1절). 만든 뒤에는 바뀌지 않는다
  tick: int                  step() 을 부른 횟수
  simTick: int               세계 틱 수 (연출 정지 · 전체 히트스톱 동안은 늘지 않는다)
  phase: 'intro'|'kickoff'|'play'|'goal'|'halftime'|'fulltime'|'ended'
  phaseTick: int             이 단계에 들어온 뒤의 틱. 연출 정지 동안만 서 있다
  phaseLen: int              이 단계의 예정 길이(틱). 정해지지 않았으면 −1
  period: 1|2|3              전반 · 후반 · 골든골
  clock: {
    ticks: number            이번 피리어드에 흐른 경기 시간(틱). 슬로모션에서는 느리게 는다
    limit: int               전 · 후반 길이(틱). 골든골은 0 (올라가는 시계)
    running: bool            지금 시계가 가는가
    buzzer: int              버저비터로 늘려 준 틱 (0…BALANCE.match.buzzer.maxExtendTicks)
  }
  score: [int, int]          팀 0, 팀 1
  kickoffTeam: 0|1           다음(또는 지금) 킥오프를 하는 팀
  teams: [Team, Team]        4.2절
  players: Player[10]        4.3절. 배열 번호 = 선수 id
  ball: Ball                 4.4절
  ents: Ent[]                4.5절. 필살기가 만든 개체들
  entSeq: int                다음에 줄 개체 번호
  hazards: Hazard[]          4.6절. 경기장 해저드의 진행 상태
  time: Time                 10장
  cine: Cine|null            지금의 연출 정지 (10.3절)
  cineQ: Cine[]              기다리는 연출 정지
  cutinSeen: string[]        이 경기에서 이미 컷인을 본 필살기 id ("처음" 과 "두 번째부터" 를 가른다)
  prompt: Prompt|null        골키퍼 타이밍 버튼 (4.7절)
  clash: Clash|null          격돌 (4.7절)
  golden: { ticks: int, stage: 0|1|2|3|4, judged: bool, winner: 0|1|−1 }  골든골 경과와 단계 (1 기력 폭주, 2 골키퍼 약화, 3 골키퍼 탈진, 4 판정)
  goal: GoalInfo|null        마지막 골. 다음 킥오프 휘슬에 null 이 된다
  protect: { team: 0|1, t: number, taker: int } | null    킥오프 보호 구역 — 수비 팀 · 남은 세계 틱 · 킥오프 선수 (20.2절)
  result: Result|null        경기가 끝나면 채워진다
  rng: { sim:{s:int}, ai:{s:int}, cos:{s:int} }   난수 줄기 셋 (8.3절)
  events: Event[]            이번 틱의 사건 (9장). step() 이 시작할 때 비운다
}

GoalInfo { team, scorer, assist, own: bool, special: specialId|null, tick: int, x, y, z }
Result   { winner: 0|1|−1, score:[int,int], golden: bool, judged: bool, mvp: playerId, ticks: int }
```

단계의 뜻:

| `phase` | 들어오는 때 | 길이 | 시계 | 세계 |
|---|---|---|---|---|
| `intro` | 경기 시작 (`cfg.options.intro` 가 참일 때만) | `match.intro.ticks`. `skipAfter` 뒤 사람이 아무 버튼이나 누르면 끝 | 멈춤 | 선수들은 `emote` |
| `kickoff` | 경기 시작, 골 뒤, 하프타임 뒤, 골든골 시작 | 정렬 `kickoff.setupTicks` + 휘슬 `kickoff.whistleTicks` | 멈춤 | 정렬 동안 선수는 `scripted` 로 제자리에 뛰어가고, 정렬이 끝나는 틱에 **정확한 자리로 맞춰 놓는다**(속도 0, 스태미나·균형 가득). 휘슬이 끝나면 `play` |
| `play` | 휘슬 끝 | 시계가 다할 때까지 | 흐름 | 조작을 받는다 |
| `goal` | 공이 골문 안으로 | `goal.netCamTicks`(104, 공이 든 그물) `+ goal.celebrateTicks`(160, 넣은 선수) `+ goal.replayTicks`(170, 설정 `replay` 가 끔이면 0). 골 뒤 `goal.skipAfter`(75)부터 **새로 누른** 단추가 다음 토막으로 넘긴다. 한 번에 한 토막이고, 넣은 선수의 토막은 시작한 뒤 `goal.celebSkipAfter`(100), 다시 보기는 `goal.partSkipAfter`(40)가 지나야 넘길 수 있다(`rules.goalSkipFrom`). 그물 안의 공은 되튀어도 줄 밖으로 나오지 않는다(`goal.rest`, `physics.restInNet` — 화면 있는 경기의 골 단계에서만). 화면 없는 경기는 1 틱 | 멈춤 | 넣은 팀 `emote`(세리머니), 먹은 팀 `emote`(낙담). 끝나면 실점 팀 킥오프. 골든골이면 `fulltime`. 시간이 다 된 뒤의 골이면 킥오프 대형을 2 틱만 지나 종료 휘슬. 사람이 하는 경기는 남은 시간이 `goal.lastTicks`(60) 안일 때의 골도 같다 |
| `halftime` | 전반 종료 | `halftime.cardTicks`. `skipAfter` 뒤 건너뛸 수 있다 | 멈춤 | 전원 기력 `+ki.halftimeBonus`. 끝나면 `period = 2`, 팀 1 킥오프 |
| `fulltime` | 후반 종료에 승부가 났을 때, 골든골의 골 뒤, 무승부 허용일 때 후반 종료 | `fulltime.whistleTicks` | 멈춤 | 끝나면 `result` 를 채우고 `ended` |
| `ended` | | — | 멈춤 | `step()` 은 `tick` 만 올린다 |

- 후반이 동점으로 끝나고 `cfg.options.golden` 이 참이면 `fulltime` 을 거치지 않고 `period = 3`, 팀 0 킥오프.
- 버저비터: 시계가 다했을 때 `ball.shot` 이나 `ball.sp` 가 살아 있으면 그것이 결판날 때까지 `play` 를 잇는다(`clock.buzzer` 가 한도까지).
- 화면 없는 실행(`cfg.headless`)은 `intro` 를 건너뛰고, 정렬을 1틱으로, `goal` · `halftime` · `fulltime` 을 1틱으로 줄인다. 세계의 결과는 같다 (8.3절).
- **결과를 남기는 값은 `play` 에서만 나아간다.** 위처럼 단계의 길이가 실행마다 달라지므로, `play` 가 아닌 단계에서는 기력의 자연 회복 · 해저드의 타이머(7장 8단계) · AI 의 결정 주기 · 개체(`ents`)의 남은 틱 · 교착 타이머를 세지 않는다. 그동안 움직이는 것은 연출(정렬의 `scripted` 이동, `emote`, 그물 안 공의 물리)뿐이다. 그리고 **정렬이 끝나는 틱**에 선수(자리 · 방향 · 속도 0 · 스태미나 · 균형 가득 · `hitStop` 0 · 상태 `idle`)와 공(`placed`, 속도 · 회전 · `hitStop` 0)에 더해 시간(`time.hitStop = 0`, `time.slows = []`, `time.heavySlowCd = 0`)과 개체(남은 것을 모두 `entEnd{reason:'cancel'}` 로 끝낸다)를 맞춰 놓는다. 골의 슬로모션(`goal.slowmoTicks`)이 화면 없는 실행에서 다음 `play` 로 새어 들지 않게 하는 규칙이다 (16.6절의 `--equiv` 가 확인한다).

### 4.2 `Team`

```
Team {
  id: string                 'kor' 또는 드림팀 id
  name: string, short: string
  colors: { primary, secondary, accent }     resolveKits 를 거친 색
  dir: +1|−1                 공격 방향 (팀 0 은 +1)
  captain: int               주장의 선수 id. 없으면 −1
  ultimate: specialId|null   쓸 수 있는 궁극기
  human: int                 이 팀을 조종하는 사람의 번호(cfg.humans 의 순번). AI 팀이면 −1
  ctrl: int                  사람이 지금 조종하는 선수 id. AI 팀이면 −1. 골키퍼는 되지 않는다
  switchCd: int              수동 전환 재사용 대기 (틱)
  autoSwitchCd: int          자동 전환 재사용 대기
  hint: Hint|null            사람 팀만: 지금 버튼이 하는 일 (아래)
  hasBall: bool              이 팀 선수가 공을 가졌는가
  lastHadBall: bool          마지막으로 공을 가졌던 팀인가 (점유율 · AI 의 공격/수비 판단)
  stats: { goals, shots, onTarget, passes, passesDone, steals, hits, knockdowns, specials, saves, perfectDodges, clashWins, possessionTicks }   전부 int
  ai: object                 sim-ai 전용 기억. 모양은 sim-ai 의 재량 (4장 첫머리의 직렬화 규칙은 지킨다)
}

Hint { a: 'pass'|'strike'|'barge'|'headerPass'|'gkThrow'|'mash'|'none',
       b: 'shoot'|'tackle'|'volley'|'header'|'gkPunt'|'none',
       c: 'spin'|'dodge'|'tech'|'none'|'ab',
       ab: abilityId           // c 가 'ab' 일 때만 있다: 이 드리블 기술의 이름표를 단추에 쓴다 (9.10절). 그 밖에는 칸이 없다
       s: 'spShot'|'spDribble'|'spDefense'|'gkSave'|'mash'|'none',     // 'none' = 지금은 못 쓴다 (기력 부족 포함)
       ult: bool,              // 지금 궁극기를 쓸 수 있다
       sw: bool,               // 지금 전환할 수 있다
       sId: specialId|null }   // s 를 누르면 나갈 필살기
```

`hint` 는 rules.js 가 세계 틱마다 다시 계산한다 — 연출 정지 · 전체 히트스톱으로 끝나는 틱에도 `updateHints(match)` 로 다시 계산한다(정지 중의 `'mash'` 안내, 20.8절). 터치 버튼의 글자, 버튼 안내, S 버튼의 원소 색이 이것만 본다.

### 4.3 `Player`

```
Player {
  ── 신원 (경기 중 바뀌지 않는다) ──
  id: int 0…9, team: 0|1
  slot: 'GK'|'DF'|'MF'|'FW1'|'FW2', role: 'GK'|'DF'|'MF'|'FW'      칸과 칸의 역할
  heroId: string, isGK: bool, isCaptain: bool
  stats: { speed, power, shot, pass, defense, tech }                영웅 능력치 사본 (1…10)
  d: {                        능력치에서 미리 계산해 둔 값. 아래 여섯은 반드시 있고, 나머지는 sim-core 의 재량
    height: number            영웅의 키(m). **그림 전용** — 판정은 BALANCE.player 의 캡슐(반지름 0.4, 높이 1.8)을 모두 같이 쓴다
    build: 'slim'|'normal'|'big'
    atkStyle: 'fist'|'kick'|'sword'|'heavy'|'magic'
    runSpeed: number, sprintSpeed: number
    sp: { shot, dribble, defense, save, ultimate }                  필살기 id | null. ultimate 는 팀이 쓸 수 있을 때만
  }

  ── 운동 ──
  x, y, z: number             발밑 위치. y 는 발 높이 (땅 = 0)
  vx, vy, vz: number
  yaw: number                 몸이 보는 방향
  px, py, pz, pyaw: number    직전 틱의 값 (렌더 보간용). 순간이동한 틱에는 지금 값과 같게 맞춘다
  tp: bool                    이번 틱에 순간이동했다 (킥오프 정렬, 순간이동 필살기)
  grounded: bool
  speed: number               수평 속력
  moveX, moveZ: number        이번 틱에 가려던 방향 (단위 벡터 또는 0,0)
  sprinting: bool
  stride: number              걸음 위상 0…1. 0 에서 왼발, 0.5 에서 오른발이 땅에 닿는다 (9.4절 step)
  cutback: number             급한 방향 전환의 남은 틱 (0 이면 아님)
  scripted: bool              규칙이 몰고 가는 중 (킥오프 정렬 등). 명령을 받지 않는다

  ── 상태 기계 (5장) ──
  state: State                STATES 중 하나
  sub: string|null            상태 안의 갈래 (5.2절의 표)
  stateTick: number           이 상태에 들어온 뒤의 틱 (개체 시간)
  stateLen: number            예정 길이. 0 이면 정해지지 않음
  act: object|null            상태별 세부 (5.2절)

  ── 시간 ──
  ts: number                  이번 틱의 시간 배율 0…1
  hitStop: int                남은 국소 히트스톱 (실제 틱)
  inv: bool                   지금 무적인가 (상태의 무적 구간 + invuln + 공을 든 골키퍼)
  invuln: number              남은 덧무적 틱 (기상 무적 등)

  ── 격투 ──
  poise: number, poiseDelay: number          균형과 회복이 시작되기까지 남은 틱
  chain: int 0…3, chainExpire: number        3연타의 다음 단계와 유효 시간
  combo: int, comboTarget: int, comboExpire: number     이 선수가 잇고 있는 연타 수 · 대상 · 유효 시간
  juggle: int                 떠 있는 동안 맞은 횟수
  counter: number             반격 창의 남은 틱
  burst: number               스핀 절묘한 회피 뒤 가속의 남은 틱
  cdDodge, cdSpin: number     재사용 대기
  lastHitBy: int, lastHitTick: int           마지막으로 때린 선수 (없으면 −1)

  ── 자원 ──
  ki: number 0…3
  stamina: number 0…100, staminaDelay: number, exhausted: bool

  ── 공 ──
  hasBall: bool               ball.owner === id
  reacq: number               공을 다시 건드릴 수 있을 때까지 남은 틱

  ── 입력 ──
  ctrl: int                   조종하는 사람 번호. AI 면 −1
  cmd: Command                이번 틱의 명령 (6장). AI 선수는 sim-ai 가 채운다
  prev: int                   직전 틱의 버튼 비트 (a=1 b=2 c=4 s=8 ult=16 sprint=32 switch=64)
  hold: { a, b, c, s }        누르고 있은 틱 (떼면 0)
  buf: { a, b, c, s, ult }    선입력의 남은 틱 (0 이면 없음)
  aimX, aimZ: number          마지막으로 스틱이 가리킨 방향 (단위 벡터)

  ── 기록 · 기억 ──
  rec: { goals, assists, shots, passes, steals, hits, knockdowns, saves, perfectDodges, clashWins }    전부 int
  ai: object                  sim-ai 전용 기억
}
```

### 4.4 `Ball`

```
Ball {
  x, y, z: number             중심 위치
  vx, vy, vz: number
  wx, wy, wz: number          회전 (rad/s). wy > 0 은 위에서 보아 반시계
  px, py, pz: number          직전 틱의 위치
  tp: bool                    이번 틱에 순간이동했다
  r: number                   반지름 (BALANCE.ball.radius)
  scale: number               보이는 크기와 판정 반경의 배율. 보통 1, giant 는 커진다
  hidden: bool                vanish 로 사라져 있는 동안 참. 렌더는 공을 그리지 않고 희미한 일렁임만 그린다
  mode: 'free'|'owned'|'held'|'special'|'placed'
                              free 물리 · owned 발밑 드리블 · held 골키퍼 손 · special 필살기 궤적(물리 꺼짐) · placed 킥오프 전 놓인 공
  owner: int                  가진 선수. 없으면 −1  (owned · held 일 때)
  lastTouch: int, lastTouchTeam: int, lastTouchTick: int      마지막으로 건드린 선수 · 팀 · 세계 틱 (없으면 −1)
  pass: { from, to, kind, tick } | null       날아가는 패스. to 는 받을 선수(없으면 −1). 누가 잡거나 멈추면 null
  shot: Shot | null           날아가는 일반 슛
  sp: SpecialBall | null      필살 슛 (mode === 'special' 인 동안)
  grounded: bool, rolling: bool, bounces: int
  exposed: number             드리블 중 공이 노출된 남은 틱 (0 이면 아님)
  ts: number, hitStop: int
  noTouch: number             아무도 건드리지 못한 틱 (교착 판정)
  inGoal: int                 그물 안에 있으면 그 골문의 팀 번호, 아니면 −1
}

Shot { by, team, kind:'normal'|'volley'|'header'|'overhead', charge: 0…1, perfect: bool, over: bool,
       speed: number, onTarget: bool, tick: int, after: number }      after = 감아차기를 받을 남은 틱

SpecialBall {
  id: specialId, by: int, team: 0|1, archetype, element, ultimate: bool
  stage: 'launch'|'fly'|'clash'       launch 준비 동작 중 띄운 공 · fly 날아가는 중 · clash 판정면에서 멈춤
  t: number, dur: number, s: number   stage 안에서 흐른 틱 · 예정 길이 · 진행률 0…1
  power: number, power0: number       지금 위력 S 와 발사 때의 S
  p0: {x,y,z}, target: {x,y,z}        발사 위치와 골문 안의 목표점
  aux: object                         원형별 진행 값 (drop 의 phase:'rise'|'hang'|'dive', zigzag 의 seg · pause 등). 모양은 sim-specials 의 재량
}
```

### 4.5 `Ent` — 필살기가 만든 개체

```
Ent {
  id: int                     match.entSeq 에서 받은 번호. 경기 안에서 다시 쓰지 않는다
  type: string                아래 표
  owner: int, team: 0|1       만든 선수와 팀
  specialId: string|null, element: string|null, summon: string|null
  x, y, z, px, py, pz, yaw: number
  sx, sy, sz: number          크기 (폭 x · 높이 y · 두께 z, 모델 공간). 원형이면 sx 가 반경
  t: number, life: number     나이와 수명 (틱). life 가 0 이면 주인이 끝낼 때까지
  data: object                type 별 값
}
```

| `type` | 만드는 것 | `data` | 렌더가 그리는 것 |
|---|---|---|---|
| `wall` | 수비 `wall` | `{ power }` | 원소의 방벽. 부서지면 `entEnd{reason:'broken'}` |
| `saveWall` | 세이브 `wall` | `{}` | 골문을 덮는 성벽 |
| `shock` | 수비 `shock` | `{ rMax }` — `sx` 가 지금 반경 | 퍼지는 지면 충격파 |
| `pull` | 수비 `pull` | `{ target: 'ball'|playerId, tx, ty, tz }` | 시전자와 대상을 잇는 줄기 |
| `freeze` | 수비 `freeze` | `{ armed: bool }` — 예고 원이었다가 발동 | 예고 원 → 속박 장 |
| `clone` | 돌파 `clone` | `{ heroId, vx, vz }` | 공을 모는 분신 (반투명하지 않게 — 속여야 한다) |
| `decoy` | 돌파 `blink` | `{ heroId }` | 출발점에 남은 잔상 |
| `mount` | 돌파 `ride` | `{ rider }` | 소환한 탈것. `rider` 의 발밑에 붙는다 |
| `splitBall` | 슛 `split` | `{ real: bool, tell: 0…1 }` | 공과 똑같이 그린다. `tell` 이 0 보다 커지면 그만큼 진짜가 더 빛난다 |
| `fissure` | 슛 `ground` | `{ x0, z0, x1, z1 }` | 땅의 균열 |
| `sweeper` | 궁극기의 소환물 휩쓸기 | `{ vx, vz }` | 경로를 쓸고 가는 소환물 |
| `summonProp` | 그 밖의 소환물 (제자리에 서는 것) | `{ pose: string }` | 소환물 모델 |

- 개체는 `entSpawn` 으로 생기고 `entEnd` 로 사라진다 (9.6절). 그러나 렌더는 **`match.ents` 의 목록만으로도** 모습을 맞출 수 있어야 한다(빨리 감기 뒤에는 사건이 없다 — 12.1절).
- 새 `type` 이 필요하면 sim-specials 가 더하고 보고서에 적는다. 렌더는 모르는 `type` 을 원소 색의 빛나는 공으로 그린다.

### 4.6 `Hazard` — 해저드의 진행 상태

`getPitch(cfg.pitch).hazards` 의 항목마다 하나씩, 같은 순서로 `match.hazards` 에 있다. `cfg.options.hazards` 가 거짓이면 `optional: true` 인 것은 `stage: 'off'` 로 둔다.

```
Hazard {
  type: string, idx: int      pitches.js 의 type 과 그 경기장 hazards 배열에서의 순번
  stage: 'off'|'idle'|'warn'|'active'|'after'
  t: number, next: number     이 stage 에 들어온 뒤의 틱 · 다음 stage 까지 남은 틱
  x, z, r: number             지금(또는 다음) 벌어지는 자리와 반경 (meteor · vent). 없으면 0
  dx, dz: number              방향 (gust · tide). 없으면 0
  n: int                      지금 몇 번째 것인가 (vent 의 분출구 번호 등)
}
```

늘 켜져 있는 것(`bumpy softSand lowGravity slide bumper`)은 `stage: 'active'` 로 고정이고 물리에만 쓰인다. `bumper` 의 자리는 `pitches.js` 의 `items` 에 있다.

### 4.7 `Prompt` · `Clash`

```
Prompt {                      사람 팀 골키퍼의 타이밍 버튼 (GDD 9.9)
  team: 0|1, gk: int
  kind: 'special'|'normal'    필살 슛에 맞서는가, 빠른 일반 슛에 뜬 "!" 인가
  by: int, shotId: specialId|null
  start: int, ideal: int      나타난 세계 틱과 이상적인 세계 틱
  pressed: int                누른 세계 틱. 아직이면 −1
  grade: 'perfect'|'good'|'ok'|'miss'|null
  slow: bool                  마지막 구간의 슬로모션이 걸려 있는가
}

Clash {                       격돌 (GDD 9.7)
  stage: 'struggle'|'quick'|'result'
  shooter: int, gk: int, shotId: specialId, saveId: specialId|null
  t: int, len: int            진행 틱 (실제 틱)
  mash: [int, int]            [쏜 쪽, 막는 쪽] 연타 수 0…BALANCE.special.clash.mashMax
  bar: number                 −1(막는 쪽 우세)…+1(쏜 쪽 우세). 화면의 막대가 이것을 그린다. 힘겨루기에서는 이 값의 부호가 곧 결과다 (specials/tug.js)
  start?: number, end?: int   힘겨루기만: 만난 순간의 막대 · 두드리기가 끝나 막대가 멈추는 틱(t). 그 뒤 len 까지(settleTicks) 막대는 서 있다
  worn?: int                  힘겨루기만: 이 골키퍼가 요즘 치른 힘겨루기 수 (지친 만큼 밀린 채 시작한다)
  result: 'goal'|'parry'|'catch'|'deadDrop'|'reflect'|'perfectReflect'|null
  delta: number|null          맨손이면 Δ = S − G, 힘겨루기면 bar × clash.tug.toDelta. result 가 정해진 뒤에만 채운다 (그 전에는 화면이 알면 안 된다)
}
```

### 4.8 그 밖의 작은 모양

```
Time  { hitStop: int, scale: number, vis: number, slows: Slow[], heavySlowCd: int }       10.2절
Slow  { scale: number, ticks: int, tag: string, except: int }                             except = 느려지지 않는 선수 id, 없으면 −1
Cine  { kind: 'cutin'|'clash'|'timestop', t: int, len: int, by: int, team: 0|1, specialId: string|null,
        order: int, chainLen: int, aimX: number, aimZ: number, data: object }             10.3절
```

---

## 5. 선수 상태 기계

선수는 언제나 `STATES` 의 스무 상태 중 하나에 있다. 상태는 **`players.setState(match, p, state, { sub, len, act })` 만** 바꾼다. 이 함수는 `stateTick = 0` 으로 되돌리고 `sub` · `stateLen` · `act` 를 갈아 끼운다. 사건은 내지 않는다(부른 쪽이 낸다).

### 5.1 상태 표

"끊기" = 선수 자신의 입력으로 그 상태를 도중에 벗어나는 방법. "맞는가" = 타격·태클·필살기·해저드 판정을 받는가. 틱 수는 `BALANCE` 의 값이다(괄호 안은 지금 값).

| 상태 | 뜻 | 길이 | 끊기 | 맞는가 | 무적 | 공 |
|---|---|---|---|---|---|---|
| `idle` | 서 있음 | — | 무엇으로든 | 예 | — | 가질 수 있음 |
| `move` | 걷기·달리기·스프린트·드리블 (`sprinting` · `hasBall` 로 가른다) | — | 무엇으로든 | 예 | — | 가질 수 있음 |
| `charge` | 버튼을 누르고 모으는 중. 이동은 느려진 채 계속된다 | 뗄 때까지 (슛은 `shot.autoReleaseTicks`, 필살기는 `special.power.chargeMaxTicks` 에 저절로) | 떼면 `kick` / `special`. C 로 취소(→ `spin` 또는 `dodge`) | 예 — 맞으면 끊긴다(기력은 그대로) | — | 슛·필살 슛·돌파는 가짐 |
| `kick` | 패스·슛·골키퍼 배급의 발동과 회복 | 발동 + 회복 (패스 3+8, 슛 5+14) | 없음(선입력만 받는다) | 예 — 접촉 전에 맞으면 공이 나가지 않는다 | — | 접촉 틱에 공이 떠난다 |
| `aerial` | 발리·헤딩·오버헤드킥 | 접촉까지 `aerial.windowTicks` 이내 + 착지 뒤 `aerial.recoveryTicks` | 없음 | 예 | — | 접촉 틱에 공을 찬다 |
| `strike` | 타격 한 번 (잽·훅·돌려차기·공중 추가타) | 발동 + 지속 + 회복 | `cancelFrom` 틱부터 다음 타격. **맞혔다면** 언제든 S 로 필살 수비 (`special.hitCancel`) | 예 (맞교환) | — | 없음 |
| `barge` | 어깨치기 | 3 + 10 + 14 | 없음 | 예 | — | 없음 |
| `slide` | 슬라이딩 태클 | 5 + 24 + 18 (헛치면 회복 24) | 없음 | 예 | — | 깔끔한 탈취면 끝에 소유 |
| `dodge` | 구르기 회피 | `combat.dodge.total` (28) | `cancelFrom`(22)부터 타격 | 무적 구간 밖에서 예 | `iStart`–`iEnd` (2–14) | 없음 |
| `spin` | 스핀 무브 | `combat.spin.total` (22) | 없음 | 무적 구간 밖에서 예 | 2–12. 상태 내내 공은 뺏기지 않는다 | 가짐 |
| `stagger` | 휘청 | 그 기술의 경직 틱 | 없음(선입력만) | 예 (연타가 이어진다) | — | 잃는다 |
| `launched` | 떠 있음 | 땅에 닿을 때까지 | 착지 `techWindowTicks` 안의 C → 낙법 | 예 (`juggle.maxAirHits` 까지) | 내려찍힌 뒤 | 없음 |
| `down` | 누워 있음 | 넉다운 길이 − `getupTicks` | 버튼 연타로 줄인다 | 아니오 | 내내 | 없음 |
| `getup` | 일어남 | `knockdown.getupTicks` (24) | 없음 | 아니오 | 내내. 끝나면 `invuln = wakeInvulnTicks` | 없음 |
| `stun` | 속박·기절·감전·화상 | 속박 틱 | `freeze` 는 연타로 줄인다 | 예 — 맞으면 풀리고 `stagger` | — | 잃는다 |
| `special` | 필살기 동작. `act.stage` 가 `windup` → `active` → `recovery` | 원형별 | 없음 | `act.inv` 가 거짓일 때만 | `windup` 내내. `active` 는 원형별(`act.inv`) | 원형별 |
| `gkDive` | 골키퍼 다이빙 | `gk.diveMaxTicks` 이내 + `gk.diveRecoverTicks` | 없음 | 예 (자기 구역에서는 균형 피해 절반) | — | 잡으면 `gkHold` |
| `gkHold` | 골키퍼가 공을 들고 있음 | `gk.hold.hardMaxTicks` 이내 | 던지기·차기 | 아니오 | 내내 | 손에 듦 (`ball.mode = 'held'`) |
| `emote` | 입장 자세·세리머니·낙담·승리 | 단계가 정한다 | 없음 | 아니오 | 내내 | — |
| `out` | 골든골 3단계의 탈진한 골키퍼. 골문 옆에 앉아 있다 | 경기 끝까지 | 없음 | 아니오 (충돌도 없다) | 내내 | — |

`p.inv` 는 틱마다 `상태의 무적 구간 || invuln > 0 || (state === 'special' && act.inv)` 로 다시 계산한다. 렌더는 `inv` 만 보고 깜박임을 그린다.

### 5.2 `sub` 와 `act`

| 상태 | `sub` | `act` |
|---|---|---|
| `idle` `move` | `null` | `null` |
| `charge` | `'shot'` \| `'special'` | `{ max, perfectFrom, perfectTo, over, kind }` — 모은 틱은 `stateTick`. `kind` 는 `'special'` 일 때 필살기 종류. 슛의 `perfectFrom/To/over` 는 `BALANCE.shot` 의 값 |
| `kick` | `'ground'` `'firm'` `'through'` `'lob'` `'chip'` `'shot'` `'clear'` `'kickoff'` `'gkThrow'` `'gkPunt'` | `{ foot: 'L'\|'R'\|'hand', contact, done, charge, perfect, to, tx, ty, tz }` — `contact` 는 공이 떠나는 틱, `done` 은 이미 떠났는가, `to` 는 받을 선수(없으면 −1), `t*` 는 겨냥한 점 |
| `aerial` | `'volley'` `'header'` `'overhead'` `'headerPass'` | `{ foot, contact, done, timing: 'perfect'\|'ok'\|'sloppy', jump: bool }` |
| `strike` | `'jab'` `'hook'` `'roundhouse'` `'airJab'` `'airHook'` `'spike'` | `{ chain: 1\|2\|3, startup, active, recovery, cancelFrom, hit: bool, counter: bool, target, hits: int[] }` — `target` 은 자동 조준한 상대(없으면 −1), `hits` 는 이번 타격에 이미 맞은 선수 |
| `barge` | `null` | `{ startup, active, recovery, hit, hits, dx, dz }` |
| `slide` | `null` | `{ startup, active, recovery, dx, dz, got: 'none'\|'ball'\|'clean'\|'player' }` |
| `dodge` | `'roll'` | `{ dx, dz, iStart, iEnd, perfect: bool }` |
| `spin` | `'L'` \| `'R'` (도는 방향) | `{ dx, dz, iStart, iEnd, perfect }` |
| `stagger` | `'light'` `'heavy'` `'stumble'` | `{ by, from: 'front'\|'back'\|'left'\|'right' }` — `stumble` 은 달리다 등 뒤에서 맞았을 때 |
| `launched` | `'launch'` `'blown'` `'spiked'` | `{ by, tech: bool }` — `blown` 은 필살기·해저드에 크게 날아갈 때 |
| `down` | `'normal'` `'tech'` `'gk'` | `{ by, cause, total, mash }` — `total` 은 넉다운 전체 길이 |
| `getup` | `null` | `null` |
| `stun` | `'freeze'` `'dizzy'` `'shock'` `'burn'` | `{ by, mash }` |
| `special` | `'shot'` `'dribble'` `'defense'` `'save'` `'ultimate'` | `{ id, archetype, element, stage, windup, active, recovery, inv, launch, guard, slow, pre, ultPre, data }` — `windup/active/recovery` 는 길이(틱), `launch` · `guard` 는 `choreo` 의 이름(없으면 `null`), `slow` 는 준비 동작의 슬로 배율(10.2절), `pre` 는 발동 동작 가운데 앞 동작이 차지하는 비율(0…1, `CHOREO.launch[이름].pre`), `ultPre` 는 궁극기의 준비 동작 가운데 소환 준비가 차지하는 비율(궁극기가 아니면 0) — 둘 다 애니메이터가 읽는다(14.5절). `data` 는 원형별 |
| `gkDive` | `'L'` `'R'` `'C'` | `{ h: 'low'\|'mid'\|'high', ty, tz, result: 'pending'\|'catch'\|'parry'\|'fingertip'\|'miss', punch: bool }` — `L` 은 골키퍼의 왼쪽 |
| `gkHold` | `null` | `{ max, backPass: bool, calm?: int }` — `calm` 은 필살 슛을 잡았을 때만: 이만큼은(결과를 보여 주는 동안에도) 사람의 던지기 · 차기를 받지 않는다 (`gk.hold.calmTicks`) |
| `emote` | `'intro'` `'celebrate1'`…`'celebrate4'` `'defeat1'`…`'defeat3'` `'victory'` `'lose'` `'wait'` | `{ lead: bool }` — `lead` 는 그 장면의 주인공(골 넣은 선수, 주장) |
| `out` | `null` | `null` |

`stateTick` 과 길이 값의 관계는 언제나 "넘었는가"로 본다: 개체 시간이 실수로 흐르므로 `stateTick === contact` 같은 비교는 쓰지 않고 `prev < contact && stateTick >= contact` 로 판정한다 (10.2절).

### 5.3 허용되는 전이

```
idle ⇄ move
idle | move      → charge · kick · aerial · strike · barge(스프린트 중, 공 없음) · slide · dodge · spin(공 있음) · special · gkDive(골키퍼) · gkHold(골키퍼가 잡음)
charge           → kick(뗌) · special(뗌) · spin | dodge(C 로 취소) · idle(공을 잃음)
kick | aerial    → idle | move
strike           → strike(이어 치기) · special(맞힌 뒤 S) · idle | move
barge | slide    → idle | move
dodge            → strike(cancelFrom 뒤) · idle | move
spin             → idle | move
(무적이 아닌 모든 상태) → stagger · launched · down · stun          맞았을 때. combat.applyHit 만 한다
stagger          → idle | move · stagger · launched · down
launched         → down                                              땅에 닿는 틱. 이때 knockdown 사건
down             → getup → idle (invuln = wakeInvulnTicks, 균형 가득)
stun             → idle · stagger
special          → idle | move · stagger(힘겨루기에서 짐) · gkHold(필살 세이브가 잡음) · launched | down(필살 세이브가 짐 — 14.5절 (라))
gkDive           → gkHold(잡음) · down:'gk'(쳐낸 뒤 눕기) · idle
gkHold           → kick:'gkThrow' | kick:'gkPunt'
(모든 상태)       → emote · idle(scripted)                             단계가 play 를 벗어날 때 rules.js 가 강제한다
(골키퍼의 모든 상태) → out                                          골든골 3단계가 되는 틱. 들고 있던 공은 그 자리에 놓인다 (20.7절)
```

표에 없는 전이는 버그다. `cfg.debug` 일 때 `setState` 가 검사하고 던진다.

---

## 6. 입력 명령

### 6.1 모양

시뮬레이션은 조종받는 선수마다 틱마다 명령 하나를 먹는다.

```
Command {
  mx: number, mz: number      스틱. **세계 좌표**: +mx = +X (화면 오른쪽), +mz = +Z (화면 아래쪽). 길이 0…1
  a: bool, b: bool, c: bool, s: bool      지금 눌려 있는가 (수준값)
  ult: bool                   궁극기 전용 버튼 (O 키 · 터치의 궁 버튼)
  sprint: bool
  switch: bool
  passTo?: int                AI 전용. 패스를 받을 선수 id (스틱 원뿔로 고르는 대신)
  gk?: GkCommand | null       AI 전용. 골키퍼의 판단 (6.4절)
}
```

- `step(match, inputs)` 의 `inputs[i]` 는 `cfg.humans[i]` 의 명령이다. 없거나 `null` 이면 중립(`neutralInput()`)으로 본다.
- 사람이 조종하지 않는 선수의 `p.cmd` 는 sim-ai 가 **같은 모양으로** 채운다. AI 도 버튼을 누르고 있는 틱 수로 슛을 충전한다. 사람과 AI 는 같은 규칙을 지난다.
- 스틱을 세계 좌표로 바꾸는 것은 입력기(core)의 일이다. 중계 카메라는 돌지 않으므로 화면 위 = `mz −1`, 화면 오른쪽 = `mx +1` 로 고정이다. 연출 카메라가 돌아도 바꾸지 않는다.

### 6.2 누름 · 누르고 있음 · 뗌

| 말 | 판정 |
|---|---|
| 누름 | 이번 틱 참, 직전 틱 거짓 (`p.prev` 의 비트와 견준다) |
| 누르고 있음 | `p.hold.x` = 이어서 눌려 있은 틱 수. 누른 틱이 1 |
| 뗌 | 이번 틱 거짓, 직전 틱 참. 이때의 `hold.x` 가 "누른 길이" |
| 선입력 | 누름이 바로 쓰이지 못하면 `p.buf.x = input.bufferTicks` (10). 틱마다 줄고, 쓸 수 있게 된 첫 틱에 쓰인다 |

- 시뮬레이션은 수준값만 받고 가장자리는 스스로 찾는다. 입력기는 **한 틱보다 짧은 탭을 잃지 않게** 한다: 두 표본 사이에 눌렸다 떼인 버튼은 다음 한 틱 동안 참으로 보고한다 (11.2절).
- 스틱: 길이가 `input.stickDeadzone` (0.18) 미만이면 0 으로 본다. 1 을 넘으면 1 로 줄인다. `input.walkThreshold` (0.55) 미만이면 걷기. 조준에서는 `input.aimNeutral` (0.3) 미만이 중립.
- **자동 스프린트는 시뮬레이션이 하지 않는다.** 터치 입력기가 스틱이 `input.autoSprintThreshold` (0.92) 이상일 때 `sprint: true` 로 채운다. 키보드는 스틱 길이가 늘 1 이므로 Shift 만 본다.
- 히트스톱·연출 정지 동안에도 누름은 선입력으로 쌓이고 `prev` · `hold` 는 갱신된다. 선입력의 남은 틱은 **실제 틱**으로 준다.

### 6.3 버튼이 하는 일

| 버튼 | 공을 가졌을 때 | 공이 없을 때 | 그 밖 |
|---|---|---|---|
| 스틱 | 드리블 방향, 패스·슛 조준 | 이동 | 컷인 정지 중: 필살 슛 조준 (`cine.aimX/aimZ`) |
| `a` | **뗌**에 패스. 누른 길이가 `input.passHoldTicks` (12) 미만이면 땅볼, 이상이면 로빙·스루(자동 판단, GDD 6.4). 12틱을 넘겨 누르고 있어도 뗄 때 나간다. 30틱이 되면 저절로 나간다 | **누름**에 타격(3연타). 공 없이 `combat.barge.minSpeed` 이상으로 스프린트 중이면 어깨치기 | 공중 공 근처: 헤딩 패스 · 누워 있을 때: 연타 · 격돌에서 쏜 쪽: 연타 · 우리 골키퍼가 공을 들었을 때: 조종 선수에게 던지기 |
| `b` | **누름**에 `charge:'shot'` 시작, **뗌**에 슛. `shot.tapTicks` 이하면 빠른 낮은 슛. 떠난 뒤 `shot.aftertouch.ticks` 동안 스틱이 감아차기 | **누름**에 슬라이딩 태클 | 공중 공 근처: 발리·헤딩 슛·오버헤드킥 (GDD 6.7) · 누워 있을 때: 연타 · 우리 골키퍼가 공을 들었을 때: 길게 차기 |
| `c` | **누름**에 스핀 무브 (충전 중이면 충전을 버리고) | **누름**에 구르기 회피 | 떠 있다 떨어지기 직전: 낙법 · 누워 있을 때: 연타 |
| `s` | 상대 진영(x′ > `special.shotZoneMinX`): **누름**에 `charge:'special'`, **뗌**에 필살 슛. 자기 진영: **누름**에 바로 필살 돌파 (돌파 기술이 없으면 필살 슛) | **누름**에 필살 수비 | 타이밍 버튼이 떠 있으면: **누름**이 그리로 간다 · 격돌에서 막는 쪽: 연타 · 누워 있을 때: 연타 |
| `ult` | 주장, 기력 3칸, x′ > `special.ultimateMinX`: **누름**에 궁극기 | — | |
| `switch` | — | **누름**에 조종 선수 전환 (공 도착 시간이 짧은 순서로 돈다. `input.switchCooldownTicks` 에 한 번) | |
| `sprint` | 누르고 있는 동안 스프린트 (스태미나) | 같음 | |

**동시 누름 (S + A = 궁극기).** `ult` 버튼이 없는 조작을 위해 `s` 와 `a` 의 누름이 `input.ultimateChordTicks` (4) 틱 안에 겹치면 궁극기로 본다. 그러려면 먼저 온 누름을 잠깐 붙들어야 한다. 규칙: **그 선수가 지금 궁극기를 쓸 수 있을 때에만**(`team.hint.ult` 가 참) `a` 나 `s` 의 누름을 최대 4틱 미룬다. 그 안에 짝이 오면 궁극기, 안 오면 원래 행동이 4틱 늦게 나간다. 궁극기를 쓸 수 없을 때는 미루지 않는다.

**누가 받는가.** 사람 `i` 의 명령은 그 팀의 `ctrl` 선수에게 간다. 아래는 예외이고 위에서부터 먼저 본다.

1. `phase` 가 `intro` · `goal` · `halftime` 이고 건너뛸 수 있는 틱이면: 아무 버튼의 누름이 그 단계를 끝낸다(`skip` 사건).
2. `match.cine` 가 있으면: 선수는 아무도 움직이지 않는다. 시전자가 사람의 선수면 스틱이 `cine.aimX/aimZ` 를 바꾼다. 격돌 `struggle` 이면 쏜 쪽 사람의 `a` 누름과 막는 쪽 사람의 `s` 누름이 연타로 세진다.
3. `match.prompt` 가 그 사람의 팀 것이고 아직 누르지 않았으면: `s` 누름은 타이밍 버튼으로 간다 (`ctrl` 선수의 필살기로 가지 않는다).
4. 그 팀 골키퍼가 `gkHold` 면: `a` 누름과 `b` 누름은 골키퍼의 배급으로 간다.
5. `phase` 가 `play` 가 아니면: 명령은 버려진다(선입력도 쌓이지 않는다). 킥오프는 휘슬이 끝난 틱부터 받는다.
6. 그 밖에는 `ctrl` 선수의 상태 기계로 간다.

### 6.4 골키퍼 명령 (AI 전용)

골키퍼는 언제나 AI 다. sim-ai 의 `gk.js` 가 **판단**하고 sim-core 의 `keeper.js` 가 **실행**한다. 이동은 보통 명령(`mx`, `mz`, `sprint`)으로, 나머지는 `cmd.gk` 로 한다.

```
GkCommand =
  | { act: 'dive', y: number, z: number }      골라인 면의 (y, z) 를 향해 지금 몸을 던진다
  | { act: 'smother' }                         발밑의 공을 덮친다 (나오기)
  | { act: 'throw', to: int }                  들고 있는 공을 그 선수에게 던진다
  | { act: 'punt', x: number, z: number }      들고 있는 공을 그 지점으로 길게 찬다
  | null
```

- `dive` 를 받으면 keeper.js 는 `gkDive` 로 바꾸고, 다이빙 속도·팔 길이·잡기 한계(`BALANCE.gk`)로 공과의 접촉을 판정해 `catch` · `parry` · `fingertip` · `miss` 를 낸다 (GDD 10.2–10.3).
- 반응 지연(`gk.reactionTicks` + 난이도)은 sim-ai 가 `dive` 를 **늦게 내는 것**으로 구현한다. keeper.js 는 받은 틱에 바로 실행한다.
- 필살 세이브는 `cmd.gk` 로 하지 않는다. sim-specials 가 `aiGkSpecial()` 을 물어서 건다 (8.5절).
- 사람 팀의 골키퍼가 공을 들면 `gk.hold.minTicks` 동안은 사람의 `a` · `b` 를 기다리고, 그 뒤에는 sim-ai 가 `throw` · `punt` 를 낸다.

---

## 7. 한 틱의 순서

`step(match, inputs, opts)` 는 아래 순서를 **정확히** 지킨다. 각 단계의 주인은 괄호 안 파일이다.

```
 0. 시작            events 를 비운다. tick += 1. 모든 선수·공·개체의 px,py,pz(,pyaw) = 지금 값, tp = false.
 1. 입력 (input.js)   사람의 명령을 6.3절의 "누가 받는가" 대로 나눠 준다. 모든 선수의 prev · hold · buf 를 갱신한다.
 2. 연출 정지 (time.js)
                    match.cine 가 있으면: cine.t += 1.
                    cine.t <= cine.len 이면 (아직 정지 중): specials.onCineTick(match, cine), time.vis = 0, 모든 ts = 0 으로 하고 **여기서 끝낸다**.
                    cine.t >  cine.len 이면 (정지가 다했다): cine = null, specials.onCineEnd(match, 끝난 cine).
                        cineQ 에 다음 것이 있으면 꺼내 cine 로 삼고(t = 0) specials.onCineStart(match, cine) 를 부른 뒤 이 단계를 처음부터 다시 본다
                        (길이 0 인 것은 곧바로 또 끝난다).
                        남은 cine 가 없으면 이 틱은 3 으로 **이어진다** — 세계가 움직인다.
                    정지 중이라 여기서 끝나는 틱은 끝나기 직전에 rules.updateHints(match) 를 부른다 (20.8절).
 3. 시간 (time.js)    전체 히트스톱이 남았으면: hitStop −= 1, time.vis = 0, 모든 ts = 0, phaseTick += 1 하고 **여기서 끝낸다**.
                    아니면: slows 의 ticks 를 1씩 줄이고 다한 것을 지운다. time.scale = 남은 것 중 가장 작은 scale (없으면 1).
                    개체마다 ts 를 정한다 (10.2절). 국소 히트스톱이 남은 개체는 hitStop −= 1, ts = 0.
                    simTick += 1. phaseTick += 1. time.vis = time.scale.
 4. 규칙 앞 (rules.js) 단계 타이머와 전이, 킥오프 정렬, 시계(clock.ticks += time.scale), 골든골 단계, 교착(드롭볼), 버저비터.
                    phase 가 play 가 아니면 5–6 을 건너뛴다 (연출용 scripted 이동과 emote 는 7 에서 움직인다).
 5. AI (ai/)         ai.thinkAI(match) — ctrl === −1 인 선수의 cmd 를 채운다.
 6. 행동 (actions.js · combat.js · keeper.js · specials/)
                    선수 id 순서로: 선입력과 명령을 보고 새 행동을 시작하거나 잇는다 (charge · kick · strike · slide · dodge · special 요청 …).
                    stateTick += ts. 접촉 틱을 넘은 kick · aerial 은 이때 공을 찬다.
                    끝에 specials.commitSpecialRequests(match) — 이 틱에 받아들인 필살기 요청을 늘어세워 컷인을 건다 (20.4절).
 7. 선수 운동 (players.js)
                    가속·회전·스태미나·넉백·중력·착지, 선수끼리 밀어내기, 경기장 경계(20.1절), 킥오프 보호 구역(20.2절), 석등(bumper), 걸음 위상.
 8. 필살기 · 해저드 (specials/ · hazards.js)
                    specials.updateSpecials(match): 필살기 상태, 개체(ents), 필살 슛의 궤적, 판정면 → 격돌 요청.
                    hazards: 예고 → 발동 → 영향 (phase 가 play 일 때만 — 4.1절).
 9. 격투 (combat.js)  이번 틱에 판정이 나와 있는 모든 공격을 **모은 다음 한꺼번에** 적용한다 (맞교환). 발 뻗기 탈취, 절묘한 회피.
10. 공 (physics.js · actions.js · keeper.js)
                    owned: 드리블 모델. held: 손에 붙인다. special: 8 에서 이미 옮겼다. free: 물리 부분 스텝, 벽·골대·그물·몸.
                    받기·가로채기·골키퍼의 잡기와 쳐내기.
11. 규칙 뒤 (rules.js) 골 판정, 소유·점유율·기록, 기력(자연 회복·역전 장치), 자동 전환, 버튼 안내(hint), 타이밍 버튼의 생성.
12. 마무리 (time.js)  이번 틱에 요청된 히트스톱·슬로모션을 합쳐 match.time 에 넣는다 (10.2절). 
                    cfg.debug 면 불변식 검사 (NaN, 경계 밖, 표에 없는 전이).
```

- **순서에 기대지 않는다.** 6 · 9 · 10 에서 두 선수가 같은 틱에 다투면(같은 공에 닿음, 서로 때림) 먼저 모으고 나서 가린다: 공은 가까운 쪽, 같으면 `rand(match.rng.sim)`. 선수 id 가 작다는 이유로 이기는 일이 없어야 한다.
- 2 와 3 에서 끝난 틱에는 세계가 움직이지 않는다. 그 틱에 나올 수 있는 사건은 `special` (컷인의 시작·끝) · `clash` · `clashMash` · `gkPrompt` · `skip` 뿐이다.
- 연출 정지는 요청한 틱의 **다음 틱부터** 선다(요청한 틱의 나머지 단계는 끝까지 돈다). 길이 `L` 인 정지는 그 뒤 정확히 `L` 틱을 2 에서 끝내고, `L + 1` 번째 틱에 `onCineEnd` 가 불린 다음 **같은 틱에** 세계가 움직인다. `L = 0` 이면 한 틱도 서지 않는다(10.3절). 그래서 `onCineEnd` 가 내는 `special{phase:'windup'}` · `clash{stage:'result'}` 는 세계가 다시 도는 첫 틱의 맨 앞 사건이다.

---

## 8. 시뮬레이션 공개 API (`src/sim/index.js`)

```js
export const SIM_VERSION = 1;
export function createMatch(config)             // → match.  loadData() 뒤에만. 잘못된 설정은 Error
export function step(match, inputs = [], opts = {})   // → match (같은 객체를 고친다)
export function neutralInput()                  // → { mx:0, mz:0, a:false, b:false, c:false, s:false, ult:false, sprint:false, switch:false }
export function serialize(match)                // → string (JSON)
export function deserialize(json)               // → match.  v 가 다르면 Error
export function hashMatch(match)                // → 8자리 16진 문자열 (8.3절)
export function summarize(match)                // → Summary (8.7절)
export function createRunner(config)            // → Runner (8.7절) — 화면 없는 경기를 시간을 쪼개 돌린다
export function debugScenario(match, scenario)  // → bool (8.7절)
```

### 8.1 `createMatch(config)`

```js
createMatch({
  home: 'kor',                  // 팀 id 또는 CustomLineup (3.3절).                            필수
  away: 'fra',                  // 팀 id 또는 CustomLineup.                                    필수
  pitch: 'grass',               // 경기장 id.                                                  기본 PITCH_DEFAULT
  halfSeconds: 120,             // 전·후반 길이(초), 10…600.                                   기본 BALANCE.match.halfSeconds
  difficulty: 'normal',         // 'easy'|'normal'|'hard'|'legend', 또는 [팀0, 팀1].           기본 'normal'
  seed: 1,                      // 정수 또는 문자열.                                           기본 1
  humans: [{ team: 0, device: 'kb' }],    // 사람 0…2명, 팀마다 한 명까지. [] 이면 AI 대 AI.    기본 []
  mode: 'quick',                // 'quick'|'cup'|'practice'|'demo'.                            기본 'quick'
  options: {
    hazards: true,              // 선택 해저드(optional: true)를 켠다
    kiSpeed: 'normal',          // 'normal'|'fast'  (BALANCE.modes.options.kiSpeed 의 배율)
    kiStartFull: false,
    cutin: 'full',              // 'full'|'short'|'off'  — 컷인 정지의 길이 (BALANCE.special.cutin)
    autoSwitch: 'assist',       // 'always'|'assist'|'off'
    golden: true,               // 거짓이면 동점으로 끝난다 (winner = −1)
    intro: true,                // 입장 단계를 넣는다
  },
  practice: null,               // { infiniteKi: true, dummy: 'still'|'defend'|'attack', noClock: true }
  headless: false,              // 참이면 연출 정지 0틱, 연출 단계 1틱, intro 없음
  debug: false,                 // 참이면 틱마다 불변식 검사
})
```

- 빠진 칸은 기본값으로 채운다. 모르는 칸은 `Error`.
- `match.cfg` 에는 정규화한 것이 들어간다: `home` · `away` 는 `ResolvedTeam`, `halfTicks = halfSeconds × 60`, `difficulty` 는 길이 2 배열, `seed` 는 32비트 정수, `options.kiSpeed` 는 숫자.
- `device` 는 `DEVICES` 중 하나이고 시뮬레이션은 뜻을 보지 않는다(입력기와 HUD 가 쓴다).
- `options.autoSwitch` 의 `'on'` 은 `'always'` 의 다른 이름으로 받는다(`BALANCE.modes.options` 의 주석이 그렇게 적었다 — 19장).
- 만든 직후의 `match`: `tick = 0`, `phase` 는 `intro`(또는 `kickoff`), 선수는 킥오프 자리(`BALANCE.field.spawn`, 팀 좌표), 기력은 `ki.start` · `ki.startCaptain` (또는 가득), `events = []`.
- `practice.noClock` 이면 시계가 가지 않고 `halftime` · `fulltime` 이 없다. `infiniteKi` 면 기력이 줄지 않는다. `dummy` 는 팀 1 의 AI 를 정지·수비만·공격만으로 바꾼다(sim-ai 가 본다).

### 8.2 `step(match, inputs, opts)`

- `inputs`: 6.1절. `opts.skipCine`: 참이면 이 틱에 **시작되는** 연출 정지의 길이를 0 으로 한다(빨리 감기용).
- 한 번 부르면 정확히 한 틱이다. 실시간과의 관계(1/60초에 한 번)는 부르는 쪽(`core/loop.js`)이 지킨다.
- `step` 은 던지지 않는다. `cfg.debug` 의 불변식 위반만 던진다.

### 8.3 결정론 · 직렬화

1. 같은 `config`, 같은 `inputs` 열 → 같은 JS 엔진에서 **비트까지 같은** 상태 열. `hashMatch` 로 확인한다.
2. 시뮬레이션 안에서 금지: `Math.random` · `Date` · `performance` · 전역 변수에 든 경기 상태 · 객체 열쇠의 순회 순서에 기댄 로직 · `Array.prototype.sort` 의 불안정한 비교(같으면 id 로 가른다). `tools/check.mjs` 가 앞의 셋을 잡는다.
3. 난수는 `match.rng` 의 세 줄기만 쓴다. `sim` — 물리·격투·필살기의 흔들림. `ai` — AI 의 결정. `cos` — 결과에 영향이 없는 고르기(세리머니 종류 등). **연출 정지 동안과 `play` 가 아닌 단계에서는 `sim` · `ai` 줄기를 쓰지 않는다.**
4. 그래서 사람이 없는 경기는 `headless` · `options.cutin` · `options.intro` · `opts.skipCine` 가 달라도 **`play` 단계의 세계 틱으로 맞춘 세계의 상태 열이 같다.** `tools/simtest.mjs --equiv` 가 킥오프 정렬 틱과 피리어드가 끝날 때마다의 `worldHash` 로 확인한다(16.6절). 이를 위해: 킥오프 정렬이 끝나는 틱에 선수 · 공 · 시간 · 개체를 맞춰 놓고(4.1절), AI 쪽의 격돌 연타 수와 골키퍼 타이밍은 격돌·타이밍이 **시작될 때** 한 번에 뽑는다.
5. `match` 는 4장의 직렬화 규칙을 지킨다. `deserialize(serialize(m))` 뒤에 이어 돌린 결과는 그냥 돌린 결과와 같다 (`simtest --determinism` 이 경기 중간에 한 번 갈아 끼워 확인한다).
6. `hashMatch`: `tick`, `simTick`, `phase`, `score`, 선수 10명의 `x z y state ki`(소수 넷째 자리 반올림), 공의 `x y z`(같음), `rng` 의 세 값을 이 순서로 이어 붙인 문자열의 FNV-1a 32비트.
7. 모듈 수준의 캐시는 **경기 상태가 아닌 것만** 둔다(데이터에서 미리 계산한 표 등). 한 프로세스에서 여러 경기를 번갈아 `step` 해도 섞이지 않아야 한다(대진표가 그렇게 돌린다).

### 8.4 sim-core 가 내보내는 안쪽 API (sim-ai · sim-specials 가 쓴다)

sim-ai 와 sim-specials 는 상태를 직접 읽되, **아래 표의 일은 반드시 이 함수로** 한다(사건·기록·타격감이 한 곳에서 붙게).

```js
// events.js
export function emit(match, type, payload)          // → ev. { type, tick, simTick, ...payload } 를 events 에 넣는다

// time.js
export function requestHitStop(match, ticks, scope, ids)   // scope 'global' | 'local'. local 이면 ids = 선수 id 배열, 공은 −1 로 적는다
export function requestSlow(match, scale, ticks, tag, except = -1)   // tag 가 같은 것이 있으면 갈아 끼운다
export function clearSlow(match, tag)
export function applyFeel(match, cls, ctx)          // BALANCE.feel.classes[cls] 의 히트스톱·슬로모션을 건다 (10.2절). ctx = { attacker, victim, ball: bool, hadBall: bool, mag: 0…1 }
export function startCine(match, cine)              // 연출 정지를 건다. 지금 정지가 없으면 match.cine 로 삼고 바로 specials.onCineStart 를 부른다.
                                                    //   이미 있으면 cineQ 에 줄을 세운다 (10.3절). cfg.headless · opts.skipCine 이면 cine.len = 0 으로 고쳐 넣는다

// players.js
export function setState(match, p, state, opts)     // 5장
export function canAct(match, p)                    // → bool. idle | move 이고 scripted 가 아니고 phase 가 play
export function isHittable(match, p)                // → bool
export function teamX(team, x)                      // → x′ (z 도 같은 식)
export function addKi(match, p, amount, reason)     // 난이도·옵션 배율과 상한을 적용하고 gauge 사건을 낸다
export function spendKi(match, p, amount, reason)   // → bool
export function stagger(match, p, { ticks, kx, kz, by, sub })
export function launch(match, p, { vx, vy, vz, by, sub })
export function knockdown(match, p, { ticks, by, cause })     // 땅 위에서 바로 쓰러뜨린다
export function stun(match, p, { ticks, by, sub })
export function playersInRadius(match, x, z, r, team, out)    // team: 0|1|−1(모두). out 배열에 id 를 채우고 개수를 돌려준다

// combat.js
export function applyHit(match, hit)                // → HitResult. 무적·절묘한 회피·균형·넉백·공 튐·기력·기록·hit 사건·타격감을 모두 처리한다

// physics.js
export function ballGive(match, p, how)             // 소유를 준다. possession (· steal) 사건
export function ballKick(match, p, vel, spin, meta) // 가진 공을 찬다. kick 사건.  vel · spin = {x,y,z}
export function ballFree(match, state, by)          // 공을 물리로 풀어 놓는다. state = { x,y,z,vx,vy,vz,wx,wy,wz }
export function ballSpecial(match, sp)              // ball.mode = 'special', ball.sp = sp
export function predictBall(match, ticks, out)      // ticks 뒤의 공 위치를 out{x,y,z} 에 (상태를 고치지 않는다)
export function ballLanding(match, out)             // 다음에 땅에 닿는 자리와 남은 틱 out{x,z,t}. 굴러가는 중이면 false

// keeper.js
export function gkCatch(match, gk, from)            // 공을 손에. catch · save 사건, 타격감 gk_catch
export function gkParry(match, gk, vel)             // 공을 쳐낸다. parry · save 사건, 타격감 gk_parry
```

```
Hit {
  attacker: int (없으면 −1), victim: int
  source: 'strike'|'barge'|'slide'|'special'|'hazard'|'ball'
  kind: string                 'jab' 'hook' 'roundhouse' 'airJab' 'airHook' 'spike' 'barge' 'slide' 또는 필살기 원형 · 해저드 type
  cls: string                  타격감 등급 (BALANCE.feel.classes 의 열쇠)
  poise: number                균형 피해 (공격자의 힘 배율을 이미 곱한 값)
  hitstun: number              균형이 남았을 때의 경직 틱
  knock: { x, z } | null       수평 넉백 속도
  launch: { x, y, z } | null   있으면 균형과 상관없이 띄운다
  downTicks: number            넉다운될 때의 길이. 0 이면 GDD 7.8 의 식
  point: { x, y, z }, dir: { x, z }      접촉점과 때린 방향
  pop: { speed, up } | null    맞은 선수가 공을 가졌을 때 공이 튀는 속도. null 이면 튀지 않는다
  steal: 'pop'|'attach'|'none' attach 면 공이 공격자에게 바로 붙는다 (반격)
  specialId: string|null, element: string|null
}
HitResult { hit: bool, dodged: bool, perfect: bool, down: bool, launched: bool, hadBall: bool }
```

### 8.5 sim-ai 가 내보내는 것 (`src/sim/ai/index.js`)

```js
export function initAI(match)               // createMatch 의 끝에 한 번. teams[t].ai 와 players[i].ai 를 채운다
export function thinkAI(match)              // 세계 틱마다 한 번 (7장 5단계). ctrl === −1 인 모든 선수의 p.cmd 를 채운다 (골키퍼 포함, 사람 팀의 동료 포함)
export function aiClashMash(match, team)    // → int 0…clash.mashMax. 격돌이 시작될 때 그 팀이 AI 면 받는 연타 수
export function aiGkSpecial(match, gkId, ctx)   // → { use: bool, grade: 'perfect'|'good'|'ok' }
                                                //   ctx = { kind: 'special'|'normal', shotId, ultimate: bool }. GDD 9.9 의 확률과 분포
```

- `thinkAI` 는 `p.cmd` 를 **매 틱 완전히** 채운다(이전 값이 남지 않게). 결정은 난이도의 `decisionTicks` 마다 하고 그 사이에는 `p.ai` 에 적어 둔 것을 되풀이한다.
- 쓸 수 있는 난수는 `match.rng.ai` 뿐이다. 상태를 고쳐도 되는 곳은 `teams[t].ai` · `players[i].ai` · `players[i].cmd` 뿐이다.
- `cfg.practice.dummy`: `still` 이면 팀 1 의 명령을 전부 중립으로, `defend` 면 공격 행동(패스·슛·필살 슛)을 하지 않고, `attack` 이면 수비 행동(타격·태클·필살 수비)을 하지 않는다.
- 성능: 평균 `thinkAI` 한 번 10 µs 이하(17.3절).

### 8.6 sim-specials 가 내보내는 것 (`src/sim/specials/index.js`)

```js
export function initSpecials(match)                 // createMatch 의 끝에 한 번
export function specialKindFor(match, p, wantUlt)   // → 'shot'|'dribble'|'defense'|'ultimate'|null.  GDD 9.1 의 표 (공·진영·주장). hint 도 이것을 쓴다
export function canUseSpecial(match, p, kind)       // → { ok: bool, id: specialId|null, reason: 'ok'|'ki'|'state'|'zone'|'busy'|'none' }
export function requestSpecial(match, p, kind, chargeTicks)   // → bool. 받아들일지 가리고 기력을 쓴 뒤 이 틱의 목록에 넣는다. 실패하면 specialDenied 사건
export function commitSpecialRequests(match)       // 7장 6단계의 끝에 한 번. 이 틱의 목록을 20.4절의 순서로 늘어세워 startCine 한다
export function interruptSpecial(match, p, reason)  // 모으는 중이나 요청 뒤 컷인 전에 맞았을 때. 기력은 돌려준다 — 정지 지우기 · 사건은 20.3절
export function updateSpecials(match)               // 세계 틱마다 (7장 8단계)
export function onCineStart(match, cine)            // 연출 정지가 실제로 시작되는 틱 (바로 시작했든 줄을 섰다 차례가 왔든). special{phase:'cutin'} · clash{stage:'start'} 를 여기서 낸다
export function onCineTick(match, cine)             // 연출 정지 중 매 틱 (조준, 격돌의 연타·막대). 길이 0 이면 한 번도 불리지 않는다
export function onCineEnd(match, cine)              // 연출 정지가 끝난 틱 (세계가 다시 도는 첫 틱의 맨 앞). special{phase:'windup'} · clash{stage:'result'} 를 여기서 낸다
export function promptPress(match, team)            // 사람의 S 가 타이밍 버튼으로 갔을 때
```

- 필살기의 흐름: `requestSpecial` → `commitSpecialRequests` → `startCine` → `onCineStart` 에서 `special{phase:'cutin'}` → (정지) → `onCineEnd` 에서 `setState(p, 'special', …)` + `special{phase:'windup'}` → `updateSpecials` 가 준비 동작을 세고 → `special{phase:'release'}` → 원형의 진행 → `special{phase:'impact'}` (맞을 때마다) → `special{phase:'end'}`.
- 같은 틱에 여러 필살기가 걸리면 `commitSpecialRequests` 가 `special.queuePriority` (세이브 → 수비 → 슛 → 궁극기 → 돌파) 순, 같은 종류는 공에 가까운 쪽, 그래도 같으면 `rng.sim` 으로 늘어세우고 그 순서로 `startCine` 한다 (20.4절). 도중에 끝날 때의 공 · 개체 · 기력은 20.3절, 소환물의 등장 · 퇴장은 20.6절.
- 판정은 `combat.applyHit` 로, 공은 `physics.ball*` 로, 골키퍼의 결과는 `keeper.gkCatch` · `gkParry` 로 한다.
- 타이밍 버튼(`match.prompt`)과 격돌(`match.clash`)의 주인이다. AI 쪽 값은 `ai.aiGkSpecial` · `ai.aiClashMash` 에 묻는다.
- 쓸 수 있는 난수는 `match.rng.sim` (결과) 과 `match.rng.cos` (꾸밈) 이다.

### 8.7 요약 · 러너 · 디버그 시나리오

```
Summary {
  home: { id, name, short }, away: { id, name, short }, pitch, seed
  score: [int, int], winner: 0|1|−1, golden: bool, ticks: int
  teams: [Team.stats, Team.stats]            possession 은 possessionTicks 의 비율(0…1)로 더한다
  players: [{ id, heroId, team, rec, mvp: number }]     mvp = BALANCE.match.mvp 의 가중합
  mvp: int                                             이긴 팀에서 players[].mvp 가 가장 높은 선수. 비기면 두 팀에서 고른다
}

Runner {                       // 대진표의 다른 경기, simtest
  match
  run(budgetMs = 8, maxTicks = BALANCE.modes.cup.simTicksPerFrame)   // 예산이나 틱 수가 다할 때까지 step. 경기가 끝났으면 true
  summary()                    // 끝난 뒤 Summary
}
```

`createRunner(config)` 는 `config.headless = true`, `humans = []` 로 고쳐서 만든다. 브라우저에서는 프레임마다 `run()` 을 한 번 부른다.

`debugScenario(match, scenario)` — 실험실·스크린샷·연습 모드가 원하는 장면을 바로 만든다. 다음 `step` 부터 효과가 난다. 할 수 없으면 `false`.

| `scenario` | 하는 일 |
|---|---|
| `{ type: 'special', id }` | 그 필살기의 주인(이 경기에 없으면 `false`)의 기력을 가득 채우고, 종류에 맞는 자리(슛은 상대 진영 14 m, 돌파는 중앙선 뒤, 수비는 공 가진 상대 앞 3 m)와 공을 주고, 다음 틱에 발동시킨다. `save` 는 상대 공격수가 자기 필살 슛을 쏘게 하고 그 골키퍼가 반드시 맞서게 한다 |
| `{ type: 'ki', team, value }` | 팀(생략하면 모두)의 기력을 `value` 로 |
| `{ type: 'ball', x, y, z, vx, vy, vz, pass? }` | 공을 그 상태로 풀어 놓는다. `pass: { kind: 'cross', from, to, tx, tz, ty?, ticks }` 를 주면 동료가 올린 크로스로 친다(헤딩 고리와 누르는 창이 경기와 같다) |
| `{ type: 'give', player }` | 공을 그 선수에게 |
| `{ type: 'place', player, x, z, yaw, glide? }` | 선수를 옮긴다 (`tp = true`). `glide: true` 면 `tp` 없이 앞 틱의 자리에서 이어지고 그만큼의 속도를 갖는다 (연습의 물러서기) |
| `{ type: 'hit', attacker, victim, kind }` | `kind` 는 `'jab'|'hook'|'roundhouse'|'barge'|'slide'`. 둘을 마주 세우고 그 타격을 넣는다 |
| `{ type: 'knockdown', player }` | 바로 쓰러뜨린다 |
| `{ type: 'shot', player, charge }` | 공을 주고 `charge`(0…1) 만큼 모은 슛을 쏘게 한다 |
| `{ type: 'goal', team }` | 그 팀의 골이 되도록 공을 골문 안으로 쏜다 |
| `{ type: 'clock', secondsLeft }` | 이번 피리어드의 남은 시간을 맞춘다 |
| `{ type: 'hazard', idx }` | 그 해저드를 지금 예고 단계로 |
| `{ type: 'phase', phase }` | `'halftime'|'fulltime'|'golden'` 으로 넘긴다 |

---

## 9. 사건 (`match.events`)

시뮬레이션은 틱마다 일어난 일을 `match.events` 에 **일어난 순서대로** 넣는다. `step()` 이 시작할 때 비운다. 화면·소리·UI·카메라의 모든 반응은 **사건과 상태만으로** 만들 수 있어야 한다 — 렌더 쪽이 시뮬레이션의 속을 들여다보거나 "아마 이런 일이 있었겠지" 하고 상태 차이로 짐작하는 일이 없게, 빠진 사건이 있으면 sim 담당에게 요청한다.

### 9.1 공통 모양과 규칙

```
Event { type: string, tick: int, simTick: int, …type 별 칸 }
```

- 선수는 언제나 id(int)로 적는다. 없으면 −1. 자리는 `x, y, z`, 방향은 `dx, dz`(단위 벡터), 속도는 `vx, vy, vz`, 빠르기는 `speed` (m/s).
- **`cls`** 칸이 있으면 그 사건은 타격감 등급을 갖는다(`BALANCE.feel.classes` 의 열쇠). `mag` (0…1) 가 같이 있으면 세기다(슛의 충전 등). 히트스톱과 슬로모션은 **시뮬레이션이 이미 걸었다.** 렌더는 흔들림·번쩍임·불꽃·소리·진동만 낸다 (10장, 12.4절).
- 한 가지 일에 `cls` 는 한 번만 붙는다(9.9절). 같은 틱에 같은 `cls` 가 여러 사건에 붙으면(필살기 한 방에 셋이 맞음) 화면 전체의 반응은 한 번만, 대상별 반응은 각각 낸다.
- 받는 쪽은 모르는 `type` 과 모르는 칸을 무시한다. 칸을 더하는 것은 계약 위반이 아니고, 빼거나 뜻을 바꾸는 것은 위반이다.
- 사건은 상태를 대신하지 않는다. 빨리 감기·불러오기 뒤에는 지난 사건이 없다. 계속 보여야 하는 것(개체, 타이밍 고리, 격돌 막대, 해저드 예고)은 **상태에서** 다시 그릴 수 있어야 한다.

### 9.2 경기 흐름

| `type` | 칸 | 언제 |
|---|---|---|
| `phase` | `phase, prev, period` | 단계가 바뀐 틱 |
| `whistle` | `kind: 'kickoff'\|'goal'\|'half'\|'full'\|'drop'` | 킥오프 정렬이 끝난 틱(휘슬 시작), 골, 전반 끝, 경기 끝, 드롭볼 |
| `kickoff` | `team, period` | 휘슬이 끝나 `play` 가 시작된 틱 |
| `clock` | `kind: 'count'\|'zero'\|'buzzer', secondsLeft` | 남은 10초부터 초마다 `count`. 0:00 에 `zero`. 버저비터로 이어지면 `buzzer` |
| `golden` | `stage: 0\|1\|2\|3\|4` | 골든골 시작(0), 기력 폭주(1), 골키퍼 약화(2), 골키퍼 탈진(3), 판정(4) |
| `dropBall` | `x, y, z` | 교착으로 공을 떨어뜨릴 때 |
| `skip` | `phase` | 사람이 연출 단계를 건너뛰었을 때 |
| `matchEnd` | `winner, score, golden, judged, mvp` | `ended` 로 넘어간 틱 |

### 9.3 공

| `type` | 칸 | 언제 |
|---|---|---|
| `kick` | `by, team, kind, foot, x, y, z, vx, vy, vz, speed, cls, mag` | **발·머리·손이 공을 쳐 보낸 모든 순간.** `kind` 는 `kick` · `aerial` 의 `sub` 이름 또는 `'slide'`(태클로 차 냄). `cls`: 패스·던지기 `kick_pass`, 슛·걷어내기·길게 차기 `kick_shot`(`mag` = 충전), 완벽한 슛 `kick_perfect`, 발리·오버헤드 `volley`, 헤딩 `header` |
| `pass` | `by, to, kind, x, y, z, tx, tz, speed, oneTouch` | 패스를 찬 틱 (`kick` 바로 뒤). `to` 는 받을 선수 |
| `passDone` | `by, to, kind, long, oneTouch, x, y, z` | 동료가 그 패스를 받았을 때 |
| `shot` | `by, team, kind, charge, perfect, over, speed, x, y, z, tx, ty, tz, onTarget, dist` | 슛을 찬 틱 (`kick` 바로 뒤). `kind: 'normal'\|'volley'\|'header'\|'overhead'` |
| `shotCharged` | `by, stage: 'start'\|'perfect'\|'over'\|'auto'\|'cancel'` | 충전 시작, 완벽 구간에 들어섬, 넘침, 저절로 나감, 취소 |
| `curve` | `by, side, top` | 감아차기가 처음 눈에 띄게 걸렸을 때(슛 한 번에 한 번). `side` 는 +1 왼쪽으로 휨 / −1 |
| `trap` | `by, kind: 'foot'\|'chest', x, y, z, speed, cls: 'trap'` | 공을 받아 세웠을 때 |
| `possession` | `team, player, prevTeam, prevPlayer, how` | 공의 주인이 바뀐 틱. `how: 'trap'\|'steal'\|'intercept'\|'loose'\|'kickoff'\|'gk'\|'special'\|'drop'`. 주인이 없어진 것은 `loose` 로 따로 낸다 |
| `loose` | `by, cause: 'hit'\|'tackle'\|'lost'\|'special'\|'hazard', x, y, z` | 가진 공을 놓쳤을 때 |
| `ballBounce` | `x, y, z, speed, surface, n, plug, cls: 'bounce', mag` | 땅에 튄 틱. `speed` 는 내려오던 빠르기, `surface` 는 `pitch.look.surfaceSound`, `n` 은 몇 번째 바운스, `plug` 는 모래에 박혔는가 |
| `ballWall` | `x, y, z, nx, nz, speed, part: 'fence'\|'upper'\|'roof', cls: 'fence'` | 펜스·보이지 않는 벽·골문 지붕에 맞음 |
| `ballPost` | `x, y, z, goal, part: 'post'\|'bar', speed, cls: 'post'` | 골대·크로스바에 맞음 |
| `ballBody` | `victim, by, x, y, z, speed, block, cls` | 날아가던 공이 몸에 맞음. `block` 이 참이면 슛을 막은 것이고 `cls: 'body_block'`, 아니면 `cls: null` |
| `shotThrough` | `by, body, x, y, z, speed, cls` | 퍼펙트 게이지 슛이 길을 막은 필드 선수 `body` 를 휘청이게 하고 그대로 날아감 (20.16절). `speed` 는 뚫고 난 뒤의 공 빠르기, `cls: 'body_block'`. 그 틱에 `ballBody` · `hit` 는 나지 않고 `ball.shot` 은 살아 있다. 한 슛에 두 번까지 |
| `net` | `goal, x, y, z, vx, vy, vz, speed` | 공이 그물에 닿은 틱 (그물이 출렁인다) |
| `goal` | `team, scorer, assist, own, special, score, golden, period, x, y, z, speed, cls: 'goal'` | 골. `team` 은 넣은 팀, `special` 은 필살기 id 또는 `null` |

### 9.4 이동

| `type` | 칸 | 언제 |
|---|---|---|
| `step` | `by, foot: 'L'\|'R', x, z, speed, sprint, surface` | 발이 땅에 닿는 틱. `p.stride` 가 0(왼발)과 0.5(오른발)를 넘을 때. 땅 위, `idle` · `move`, 속력 0.8 이상일 때만 |
| `cutback` | `by, x, z` | 급한 방향 전환을 시작한 틱 (먼지) |
| `jump` | `by, kind: 'aerial'\|'special', x, z` | 뛰어오른 틱 |
| `land` | `by, x, z, speed, hard` | 스스로 뛰었다가 땅에 닿은 틱 (쓰러져 떨어진 것은 `knockdown`) |
| `exhausted` | `by` | 스태미나가 바닥난 틱 |
| `switchPlayer` | `team, human, from, to, auto` | 조종 선수가 바뀐 틱 |

걸음 위상: 한 바퀴(왼발 → 오른발 → 다시 왼발)에 가는 거리는 `clamp(0.5 + 0.62 · speed, 1.2, 5.2)` m 이고, `stride += (speed · ts / 60) ÷ 그 거리` 다. 애니메이터는 이동 클립의 시각을 `stride` 에 묶는다(14.2절) — 그래서 발 디딤과 먼지·소리가 맞는다.

### 9.5 격투

| `type` | 칸 | 언제 |
|---|---|---|
| `swing` | `by, kind, chain, counter, x, y, z, dx, dz` | 타격·어깨치기·태클을 **시작한** 틱. `kind` 는 `strike` 의 `sub` 또는 `'barge'` `'slide'` |
| `hit` | `attacker, victim, source, kind, cls, x, y, z, dx, dz, poise, poiseLeft, launched, down, counter, air, back, combo, hadBall, specialId, element` | 판정이 맞은 틱. `x,y,z` 는 접촉점, `dx,dz` 는 때린 방향. `launched` 띄웠는가, `down` 이 타격으로 쓰러지는가, `air` 떠 있는 상대였는가, `back` 등 뒤였는가, `combo` 이 상대에게 이어진 타수 |
| `whiff` | `by, kind, x, y, z` | 판정이 아무에게도 닿지 않고 끝난 틱 |
| `tackle` | `by, result: 'clean'\|'ball'\|'player'\|'whiff', victim, x, z` | 슬라이딩 태클의 결과가 정해진 틱. `clean` 깔끔한 탈취, `ball` 공을 차 냄 |
| `steal` | `by, from, how: 'poke'\|'contest'\|'slide'\|'counter'\|'intercept'\|'special'\|'gk', x, y, z, cls: 'steal'` | 상대의 공을 빼앗은 틱 |
| `dodge` | `by, kind: 'roll'\|'spin'\|'tech', dx, dz, x, z` | 구르기·스핀 무브·낙법을 시작한 틱 |
| `perfectDodge` | `by, against, source, x, y, z, ticks, cls: 'perfect_dodge'` | 절묘한 회피가 성립한 틱. `ticks` 는 슬로모션 길이 |
| `combo` | `by, victim, count` | 연타 수가 2 이상으로 오른 틱 (화면에는 3부터) |
| `knockdown` | `victim, by, cause: 'poise'\|'launcher'\|'spike'\|'special'\|'hazard'\|'slide', ticks, x, z, cls: 'knockdown'` | **몸이 땅에 닿은** 틱. `ticks` 는 조작이 돌아오기까지 |
| `getup` | `by, mashed` | `getup` 상태에 들어간 틱 |
| `stun` | `victim, by, kind: 'freeze'\|'dizzy'\|'shock'\|'burn', ticks` | 속박·기절이 걸린 틱 |
| `stunEnd` | `victim, broken` | 풀린 틱. `broken` 은 맞아서 풀렸는가 |
| `jostle` | `a, b, x, z` | 공 가진 선수와 수비가 어깨를 부딪칠 때 (30틱에 한 번까지) |

### 9.6 기력 · 필살기 · 개체

| `type` | 칸 | 언제 |
|---|---|---|
| `gauge` | `player, team, ki, delta, reason, bar, spent` | 기력이 **정수 칸을 넘어 찼을 때**(`bar` = 1·2·3)와 **썼을 때**(`spent: true`)만. 그 밖의 잔 변화는 `p.ki` 를 읽는다 |
| `special` | `phase, id, by, team, kind, archetype, element, ultimate, summon, launch, guard, impact, camera, …` | 아래 표 |
| `specialDenied` | `by, kind, reason: 'ki'\|'state'\|'zone'\|'busy'\|'none'` | S 를 눌렀지만 나가지 못했을 때. 궁극기를 눌렀는데 그 선수에게 궁극기가 없으면 `kind: 'ultimate', reason: 'none'` 이고, 화면은 '궁극기는 주장이 공을 잡았을 때 써요' 라고 말한다(`hudhelp.js`) |
| `summon` | `by, specialId, summon, stage: 'appear'\|'act'\|'leave', x, y, z, yaw, ent` | 소환물이 나타남 · 제 할 일을 하는 순간(쏜다, 돌진한다, 솟는다) · 사라짐. `ent` 는 그 개체 번호(없으면 −1) |
| `duel` | `stage: 'start'\|'result', atk, def, atkId, defId, winner: 'atk'\|'def'\|null, len, split, x, z` | 필살 돌파와 필살 수비가 부딪친 틱(`start`, 멈춤이 `len` 틱, 그 앞 `split` 틱은 두 영웅의 반반 그림)과 멈춤이 끝나 이긴 쪽이 정해지는 틱(`result`) (GDD 9.6, PLAY3 2.7) |
| `gkPrompt` | `stage: 'show'\|'press'\|'expire', team, gk, kind, by, ideal, grade` | 타이밍 버튼이 뜸 · 눌림(`grade` 가 정해짐) · 안 누르고 지나감 |
| `clash` | `stage: 'start'\|'result', shooter, gk, shotId, saveId, struggle, len, split, result, delta, mash, x, y, z, cls` | 격돌의 시작과 결과. `split` 은 두 영웅의 반반 그림이 먼저 서는 틱(0 이면 없음, 뒤이어 연타가 `len` 까지). `struggle` 은 연타 격돌인가. `result` · `delta` · `cls: 'clash'` 는 `stage: 'result'` 에만 |
| `clashMash` | `side: 'atk'\|'def', count, bar` | 격돌 중 연타가 한 번 세질 때마다 |
| `entSpawn` | `ent, type, owner, team, specialId, element, summon, x, y, z, yaw` | 개체가 생긴 틱 |
| `entEnd` | `ent, type, reason: 'expire'\|'broken'\|'cancel'\|'done', x, y, z` | 개체가 사라진 틱 |

`special` 의 `phase` 다섯과 덧붙는 칸. 공통 칸(`id … camera`)은 다섯 모두에 같다. `launch` · `guard` · `impact` · `camera` 는 그 필살기 `choreo` 의 값(없으면 `null`)이다.

| `phase` | 언제 | 덧붙는 칸 | 타격감 |
|---|---|---|---|
| `'cutin'` | 요청이 받아들여져 컷인 정지가 **시작된** 틱 (줄을 섰다면 자기 차례가 온 틱) | `len` (정지 틱, 0 이면 멈추지 않는다), `band` (멈추지 않고 가장자리 띠로 알리는 틱, 0 이면 없음. PLAY3 2.7), `first` (이 경기에서 처음인가), `order`, `chainLen` (연달아 뜨는 컷인 중 몇 번째 / 모두 몇), `quote` 는 싣지 않는다(데이터에서 찾는다) | — |
| `'windup'` | 정지가 끝나 준비 동작이 시작된 틱 | `ticks` (준비 동작의 길이, 개체 시간), `slow` (슬로 배율), `tx, ty, tz` (목표점. 없으면 시전자 앞 5 m) | — |
| `'release'` | **임팩트 박자**: 발이 공에 닿는 순간, 또는 돌파·수비·세이브가 발동하는 순간 | `x, y, z` (접촉점 또는 시전자 자리), `dx, dz`, `power` (슛이면 위력 S, 아니면 데이터의 `power`) | `cls: 'special_release'` |
| `'impact'` | 발동한 필살기가 **무언가에 닿을 때마다**: 선수, 방벽, 땅, 골키퍼, 공 | `what: 'player'\|'wall'\|'ground'\|'gk'\|'ball'`, `victims: int[]`, `x, y, z`, `powerLeft` | `cls` 없음 — 선수가 맞은 것은 같은 틱의 `hit` (`cls: 'special_hit'`) 이 맡는다. `victims` 가 비었을 때만 타격감 다리가 `special_hit` 의 모습을 낸다 |
| `'end'` | 필살기가 끝난 틱 | `reason: 'goal'\|'catch'\|'parry'\|'blocked'\|'dead'\|'expired'\|'done'\|'duel'\|'interrupted'`, `x, y, z` | — |

`'release'` 가 BRIEF 5.1 의 3박자(임팩트)이고 `choreo.impact` 의 다섯 연출이 여기에 걸린다. `'impact'` 는 날아간 뒤의 맞음이다. 이름이 헷갈리기 쉬우니 주의.

### 9.7 골키퍼

| `type` | 칸 | 언제 |
|---|---|---|
| `gkDive` | `gk, side: 'L'\|'R'\|'C', h: 'low'\|'mid'\|'high', ty, tz` | 몸을 던진 틱 |
| `save` | `gk, kind: 'catch'\|'parry'\|'fingertip'\|'smother'\|'special', by, special, x, y, z, speed` | 골문으로 오던 공을 막은 틱 (기록용. `catch` · `parry` 와 같은 틱에 뒤따라 난다). `special` 은 막은 필살 슛의 id 또는 `null` |
| `catch` | `gk, from: 'shot'\|'pass'\|'loose'\|'special', x, y, z, speed, cls: 'gk_catch'` | 공을 손에 잡은 틱 |
| `parry` | `gk, x, y, z, vx, vy, vz, speed, cls: 'gk_parry'` | 공을 쳐낸 틱. 손끝으로 스친 것도 이것(`save.kind` 가 `fingertip`) |

골키퍼가 공을 던지거나 차는 것은 `kick` (`kind: 'gkThrow' | 'gkPunt'`) 이다.

### 9.8 해저드

| `type` | 칸 | 언제 |
|---|---|---|
| `hazard` | `kind, idx, stage: 'warn'\|'start'\|'hit'\|'end', x, z, r, dx, dz, ticks, victims, ball, cls` | `warn` 예고 시작(`ticks` 뒤에 벌어진다) · `start` 벌어짐 · `hit` 선수나 공이 맞음(`victims`, `ball`) · `end` 끝. `kind` 는 `pitches.js` 의 해저드 `type`. `cls: 'hazard'` 는 `stage: 'hit'` 에만 |

- 늘 켜져 있는 것(`bumpy softSand lowGravity slide`)은 사건을 내지 않는다. 그 결과는 `ballBounce.plug` 같은 다른 사건의 칸으로 드러난다.
- `bumper`(석등)에 공이 튀면 `hazard{kind:'bumper', stage:'hit', ball:true}`.
- 해저드에 맞은 선수의 `hit` 사건(`source: 'hazard'`)에는 `cls` 를 붙이지 않는다(`hazard{stage:'hit'}` 이 맡는다).

### 9.9 `cls` 가 붙는 곳 한눈에

| `cls` | 붙는 사건 |
|---|---|
| `light` `medium` `heavy` `counter` | `hit` (`source` 가 `strike` · `barge` · `slide`) |
| `special_hit` | `hit` (`source: 'special'`) |
| `kick_pass` `kick_shot` `kick_perfect` `volley` `header` | `kick` |
| `trap` | `trap` |
| `steal` | `steal` |
| `body_block` | `ballBody` (`block: true`) · `shotThrough` |
| `post` · `fence` · `bounce` | `ballPost` · `ballWall` · `ballBounce` |
| `gk_catch` · `gk_parry` | `catch` · `parry` |
| `knockdown` | `knockdown` |
| `perfect_dodge` | `perfectDodge` |
| `special_release` | `special` (`phase: 'release'`) |
| `clash` | `clash` (`stage: 'result'`) |
| `goal` | `goal` |
| `hazard` | `hazard` (`stage: 'hit'`) |

### 9.10 도전 모드의 기술 · 꾸밈 (SHOP_SPEC, 시험판 8)

| `type` | 칸 | 언제 |
|---|---|---|
| `ability` | `by, id, stage: 'start'\|'hit'\|'end', victim, grade: 'perfect'\|'good'\|'plain'\|'', ok, hum, x, z` | 기술(`src/data/abilities.js`)을 쓴 틱. 한 번에 `start` 하나, 판정이 난 상대마다(등급이 없는 기술은 효과가 난 틱에) `hit` 하나, `end` 하나. `start` 의 `grade` 는 언제나 `''`. `ok` 는 `end` 에서만 참이고 세는 쪽은 그것만 센다. `hum` 은 사람이 움직이는 선수. 그림 · 소리 · 글자는 이 사건만 듣는다 |

- 만드는 곳은 `sim/events.js` 의 `emitAbility(match, p, id, stage, …)` 하나이고, 모양은 `tools/schema.mjs` 가 본다. 느린 장면의 이름은 `sim/time.js` 의 `SLOW_TAG.ability` 다(길이의 표는 `feel.slowRamp.ability`).
- 선수 정의(`data/playerdef.js`)의 새 칸 셋은 없어도 되고, 있으면 비어 있지 않아야 하며, 영웅에게는 없다(내 선수와 상대 에이스의 첫 필살기는 있던 칸 `specials` · `spPow` 를 쓴다): `abil` `[[id, 1–3] …]` 갈래마다 하나, `abilHand` 같은 모양이고 슛과 드리블의 1단계만, `gear` `{ 자리: 물건 id }`. **`gear` 는 sim 이 읽지 않는다.**
- 무엇이 이번 판에 나오는지는 `data/career/loop.js` 의 `SHIP` 하나가 정한다. 꺼진 것은 화면에 흔적이 없어야 한다. `SHELL = true` 를 내보내는 파일은 이름과 돌려주는 모양만 있는 껍데기이고, 껍데기의 것을 켜거나 껍데기를 들이면 `tools/career/goods_check.mjs` 가 FAIL 이다.
- 받는 길: `data/abilities.js` 는 sim 이 읽는 표라서 데이터 예산(17.4절)에 세고, `data/career/gear.js` 와 `data/career/loop.js` 는 도전 모드만 받으며 둘을 합쳐 64 KB 이하다(`tools/check.mjs` `SHOP_FILES`). 물건의 이름만 `playerdef.js` 의 `GEAR_IDS` 에 따로 있고, 둘이 같은지는 `goods_check.mjs` 가 본다.

---

## 10. 시간 제어 계약

### 10.1 누가 무엇을 가지는가

| 시간 | 주인 | 어디에 있나 | 결정론 |
|---|---|---|---|
| 히트스톱 (국소·전체) | **시뮬레이션** | `p.hitStop`, `ball.hitStop`, `match.time.hitStop` | 예 |
| 슬로모션 | **시뮬레이션** | `match.time.slows`, `match.time.scale`, 개체의 `ts` | 예 |
| 연출 정지 (컷인·격돌·시간 정지) | **시뮬레이션** | `match.cine`, `match.cineQ` | 예 |
| 1/60초마다 `step` 을 부르는 일, 일시정지, 배속, 빨리 감기 | `core/loop.js` | 상태 밖 | — |
| 연출의 흐름 (입자, 카메라 움직임, 컷인 그림, 소리) | 렌더 모듈 각자 | 상태 밖. 실제 시간으로 흐른다 | 아니오 |

**렌더 쪽은 경기 시간을 늦추거나 멈추지 않는다.** 루프는 언제나 실제 시간 1/60초에 `step` 을 한 번 부른다. "느려짐"과 "멈춤"은 그 `step` 안에서 세계가 덜 나아가는 것으로 일어나고, 렌더는 상태의 `match.time.vis` 와 `match.cine` 를 보고 자기 연출의 시간을 고른다.

### 10.2 히트스톱과 슬로모션 (시뮬레이션 안)

**개체 시간.** 선수·공·개체·해저드는 틱마다 `ts` (0…1) 만큼만 나아간다. 타이머는 `+= ts`, 물리는 `dt = ts / 60`. 그래서 타이머는 실수이고, 틱 표시(발동 4틱 등)는 **넘었는가**로 판정한다(5.2절). 판정(타격·공 접촉)은 실제 틱마다 본다 — 느릴수록 더 촘촘히 본다.

```
match.time.scale = min( slows[].scale )              없으면 1
p.ts   = 0                                           p.hitStop > 0 일 때
       = min( slows[] 중 except !== p.id 인 것의 scale )   없으면 1
공 · 개체 · 해저드 · 시계의 배율 = match.time.scale    (공은 ball.hitStop > 0 이면 0)
match.time.vis = 연출 정지 또는 전체 히트스톱이면 0, 아니면 match.time.scale
```

**히트스톱.** 실제 틱으로 센다.

- 국소: `p.hitStop = max(p.hitStop, n)`. 때린 쪽·맞은 쪽(·공)에 건다.
- 전체: `time.hitStop = min(feel.globalHitStopMax, max(time.hitStop, n))`. 걸려 있는 동안 7장의 3단계에서 틱이 끝난다.
- 요청한 틱의 **다음 틱부터** 선다. 넉백 속도는 맞은 틱에 넣어 두므로, 풀리는 순간 날아간다("멈췄다가 터진다").
- **화면 밖의 국소 히트스톱은 절반**(GDD 13.2)인데, 시뮬레이션은 진짜 카메라를 모른다. 그래서 "화면 밖"을 이렇게 정한다: GDD 12.1 의 식으로 계산한 **명목 카메라 목표점**(공 × `camera.target.ballWeight` + 팀 0 의 조종 선수(없으면 공) × `playerWeight`, `clampX/Z` 적용)에서 `|Δx| > 17` 또는 `|Δz| > 11` 이면 화면 밖이다.

**슬로모션.** `slows` 의 `ticks` 도 실제 틱으로 준다. 겹치면 가장 느린 값. 같은 `tag` 는 갈아 끼운다.

| `tag` | 언제 | 배율 | 길이 (실제 틱) | 거는 곳 |
|---|---|---|---|---|
| `heavy` | `heavy` 타격이 공 가진 선수에게 맞음. `feel.slowmoCooldownTicks` (120) 에 한 번 (`time.heavySlowCd`) | `feel.classes.heavy.slowmo` | 같은 곳 | `applyFeel` |
| `counter` | 반격 적중 | `feel.classes.counter.slowmo` | 〃 | `applyFeel` |
| `dodge` | 절묘한 회피. `except` = 회피한 선수 | `combat.perfectDodge.slowScale` | `slowTicks` | combat.js |
| `clash` | 격돌 결과 | `feel.classes.clash.slowmo` | 〃 | `applyFeel` |
| `goal` | 골 | `feel.classes.goal.slowmo` | 〃 | `applyFeel` |
| `prompt` | 타이밍 버튼의 마지막 구간 | `special.gkPrompt.slowScale` | `slowLastTicks` (최소 창을 채우려 늘어날 수 있다) | specials |
| `launch` | 필살 슛·궁극기의 **준비 동작** (BRIEF 5.1 의 2박자 — 발동 동작) | `clamp(W / L, 0.25, 1)` | 준비 동작이 끝날 때 `clearSlow` | specials |

`launch` 의 `W` 는 그 원형의 준비 동작 길이(`special.shot.<원형>.windup`, 궁극기는 × `ultimate.windupScale`), `L` 은 발동 동작이 화면에서 걸려야 하는 실제 틱(`CHOREO.launch[이름].lead`, 궁극기는 여기에 `CHOREO.ultPre` 를 더한다 — 14.5절)이다. 세계의 틱 수는 그대로 `W` 이므로 수비가 자리 잡을 시간은 GDD 와 같고, 화면에서는 0.6–1.0초(궁극기 1.4–1.8초)의 느린 동작으로 보인다. 필살 세이브의 방어 동작은 슬로모션이 아니라 격돌 정지 안에서 실제 시간으로 보인다(14.5절).

**`applyFeel(match, cls, ctx)`** 가 타격감 표의 시간 부분을 건다: `classes[cls].hitStop` 을 `scope` 대로(국소면 `ctx.attacker` · `ctx.victim` · `ctx.ball`), `classes[cls].slowmo` 를 위 표대로. `kick_shot` 처럼 범위로 적힌 값은 `ctx.mag` 로 보간한다. 타격감 표의 나머지(흔들림·번쩍임·소리·진동)는 렌더가 사건의 `cls` 로 낸다.

### 10.3 연출 정지 (`match.cine`)

세계와 시계가 **완전히** 서는 구간이다. 그동안에도 루프는 `step` 을 틱마다 부르고, 시뮬레이션은 `tick` 과 `cine.t` 만 올리며 입력을 읽는다(조준·연타).

| `kind` | 언제 | `len` | `data` |
|---|---|---|---|
| `'cutin'` | 필살기 요청이 받아들여졌을 때 | `special.cutin[종류].first` 또는 `.repeat` (`cutinSeen` 에 있으면). `options.cutin` 이 `'short'` 면 `cutin.short`, `'off'` 면 `cutin.off` | `{ kind, first, full }` — `full` 은 궁극기의 풀 컷인 |
| `'clash'` | 필살 슛이 판정면에 닿았을 때 | 필살 세이브와 맞붙으면 `clash.struggleTicks`, 아니면 `clash.quickTicks` | `{ struggle }` — 진행은 `match.clash` |
| `'timestop'` | 세이브 원형 `time` 의 캐치 | `special.save.time.stopTicks` | `{ fromX, fromZ, toX, toY, toZ }` — 골키퍼가 걸어가는 길 |

- 길이 `L` 인 정지는 세계를 정확히 `L` 틱 세운다. `cfg.headless` 이거나 `opts.skipCine` 이면 `L = 0` 이고 한 틱도 서지 않는다. 어느 쪽이든 `onCineEnd` 는 다음 세계 틱이 돌기 직전에 불린다 — 그래서 결과가 같다(8.3절).
- 이미 정지 중일 때 새 요청이 오면 `cineQ` 에 선다. 같은 틱의 요청들은 `special.queuePriority` 순으로 선다. 필살 슛과 필살 세이브가 맞서면 슛 컷인 → (준비·비행) → 세이브 컷인 → 격돌 순으로 이어진다.
- 정지 중에 흐르는 것: UI(컷인 그림·격돌 막대), 카메라, 실제 시간으로 도는 이펙트, 소리, 그리고 **연출 배우**(컷인의 시전자, 시간 정지 속을 걷는 골키퍼 — 12.3절의 `playCine`). 서는 것: 선수·공의 상태, 세계 시간으로 도는 이펙트.
- 정지가 시작되는 틱에 `special{phase:'cutin'}` 또는 `clash{stage:'start'}` 가 난다. 끝나는 틱에 `special{phase:'windup'}` 또는 `clash{stage:'result'}` 가 난다.

### 10.4 렌더 프레임의 시간

루프는 렌더 프레임마다 모든 렌더 모듈에 같은 `frame` 을 준다.

```
frame {
  now: number        performance.now() (ms)
  rawDt: number      지난 프레임부터의 실제 초 (0.1 로 자른다). 일시정지 중에도 흐른다 — 메뉴 애니메이션용
  dt: number         일시정지가 아니면 rawDt, 일시정지면 0.            "연출 시간"
  worldDt: number    dt × match.time.vis  (경기가 없으면 dt).            "세계 시간"
  alpha: number      0…1. 마지막 step 과 다음 step 사이의 어디인가
  steps: int         이 프레임에 돌린 step 수
  paused: bool
}
```

| 무엇 | 어떤 시간으로 |
|---|---|
| 선수·공·개체의 자리 | `lerp(px, x, alpha)` — `tp` 가 참이면 보간하지 않는다. 서 있는 틱에는 `px === x` 라 저절로 선다 |
| 동작 클립의 시각 | **상태에서 계산한다**: `s = stateTick − (1 − alpha) × ts` (14.2절 — 자리의 보간과 같은 만큼 뒤따른다). dt 로 흘리지 않는다 → 히트스톱에 정확히 멈추고 접촉 순간이 맞는다 |
| 이동 클립(걷기·달리기) | `p.stride` 에 묶는다. 서 있기·준비 자세는 `worldDt` |
| 공 꼬리, 먼지, 필살 슛의 비행 이펙트, 그물 출렁임, 개체의 모습 | `worldDt` |
| 타격 불꽃, 번쩍임, 의성어, 충격파 고리, 컷인 연출, 화면 이펙트 | `dt` — 히트스톱 동안 터져야 한다 |
| 카메라의 이동·흔들림 | `dt` |
| UI | `rawDt` (HUD 의 값은 상태에서). 다만 컷인 · 격돌 막대 · 타이밍 고리는 진행을 상태에서 읽고 잔움직임은 `dt` — 일시정지에 멈춘다 (20.8절) |
| 소리 | 오디오 시계. 슬로모션 동안 세계 소리의 높낮이를 내리는 것은 audio 의 재량 (`match.time.vis` 를 본다) |
| 날씨·관중 | `dt`. `cine.kind === 'timestop'` 인 동안은 서고 색이 빠진다 |

### 10.5 일시정지 · 배속 · 빨리 감기

- **일시정지**: 루프가 `step` 을 부르지 않는다. `frame.dt = worldDt = 0`, `rawDt` 만 흐른다. 일시정지 메뉴, 탭이 가려짐, 기기를 세로로 듦, WebGL 컨텍스트를 잃음이 모두 이것이다 (17.5절).
- **배속** (`?speed=`, `__hk.loop.setSpeed`): 실제 1초에 `60 × k` 번 `step` 한다. 디버그 전용.
- **빨리 감기** (`?ffwd=초`): 첫 프레임을 그리기 전에 `round(초 × 60)` 번 `step(match, [], { skipCine: true })` 를 동기로 돌린다. 그동안의 사건은 **버린다.** 끝나면 모든 렌더 모듈의 `resync(match)` 를 부른다(12.1절). 틱 수가 정해져 있고 입력이 없으므로 결과는 시드마다 같다.
- 한 프레임에 밀린 `step` 은 5개까지만 돌리고 나머지는 버린다(느린 기기에서는 경기가 느려질 뿐 멈추지 않는다).

---

## 11. core 의 API

### 11.1 루프 (`src/core/loop.js`)

```js
export function createLoop({ tick, frame, hz = 60, maxSteps = 5, fps = 60, pace = false, from = 0, fromWork = 0, screen = 0, note = null, onError })
// tick()   : step 한 번에 해당하는 일 (경기 장면이 sim.step 과 사건 배달을 넣는다)
// frame(f) : 렌더 프레임마다 한 번. f 는 10.4절의 frame (worldDt 는 장면이 채운다)
// → { start(), stop(), running, paused, setPaused(bool), speed, setSpeed(k), calm, setCalm(bool), setQuiet(bool), lock(n), pace, stepOnce(n), renderOnce(), frameNo }
export function createPace({ touch, from, fromWork, screen })   // 박자 고르기 (셈만. 시험: tools/simtest/pace_proof.mjs)
export function createClock()                                   // 보여 줄 시간
```

- `requestAnimationFrame` 으로 돈다. 누적기에 `보여 줄 시간 × speed` 를 더하고 `1/hz` 마다 `tick()`. 한 프레임에 `maxSteps` 까지. `alpha = 누적기 × hz`.
- `setCalm(true)` 인 동안(필살기가 날아가고 만나고 결과가 나는 동안, `data/cutin_rule.js` 의 `onStage`)에는 한 프레임에 2틱까지만 돌고 밀린 시간은 버린다: 기기가 느리면 공이 뛰는 대신 그만큼 천천히 흐른다. sim 의 틱은 그대로다.
- 탭이 가려졌다 돌아온 첫 프레임은 `rawDt = 0` 으로 친다(밀린 시간을 따라잡지 않는다).
- **박자** (`createPace`): 높은 숫자보다 고른 박자가 중요하다. 화면 간격(V)의 배수로만 그린다: 120 Hz 화면은 60 · 40 · 30, 60 Hz 화면은 60 · 30. 손으로 만지는 기기(`pace: true`)는 60 에 가장 가까운 박자에서 시작한다. 1.5초 묶음마다 늦은 그림의 몫을 세어 34 % 를 넘으면 2점, 12 % 를 넘으면 1점, 3점이 되면 한 단계 느린 박자로 간다. 바꾸기는 조용한 때(`setQuiet`: 컷인도 필살기 공도 없을 때)를 기다리되, 내리기는 1.5초까지만 기다린다. 다시 올리기는 늦은 그림이 거의 없고 일이 분명히 가벼워진 묶음이 여덟 번(12초) 이어질 때만 하고, 올린 지 30초 안에 또 내리면 그 경기에서는 더 올리지 않는다.
  - **지켜 낸 박자로 돌아온다**: 이 경기에서 12초 넘게 늦은 그림 없이 지킨 박자가 있으면(`HELD_WINS`), 필살기 하나에 내려왔더라도 12초 조용하면 그 박자로 곧장 돌아간다. 돌아가기는 한 경기에 세 번까지이고, 그때마다 기다리는 시간이 두 배다. 처음부터 버거운 기기는 지켜 낸 박자가 없으므로 느린 박자에 그대로 머문다. 돌아가 볼 틈이 없이 끝난 경기는 `memory.work` 를 0 으로 넘겨 다음 경기가 다시 해 본다. 이 규칙이 없을 때는 180초 경기의 160초를 30 으로 보내던 기기가 이제 41초만 보낸다.
- 박자가 둘에 한 번 이상 건너 그릴 때는 일을 rAF 안이 아니라 바로 뒤(`MessageChannel`)에 한다. 일의 길이가 화면 간격의 경계를 넘나들어도 늘 같은 신호에 나타난다.
- **보여 줄 시간** (`createClock`): 한 장이 늦으면 그 밀린 시간을 다음 장 하나에 몰지 않고 여러 장에 나눠 갚는다(한 장에 절반까지). 두 틱 넘게 밀린 시간은 버린다. 그래서 공과 카메라가 늦은 그림 뒤에 튀지 않는다. 경기의 빠르기와 규칙은 그대로다.
- `stepOnce(n = 1)` 은 일시정지 중에 `tick()` n 번 + `frame()` 한 번. `renderOnce()` 는 `frame()` 만. 자동화가 쓴다(16.3절의 `__hk.step`).
- `tick` 이나 `frame` 이 던지면 루프를 세우고 `ctx.ui.error()` 와 `__hk.errors` 로 보낸다.

### 11.2 입력 (`src/core/input.js`)

```js
export function createInput(ctx)   // → Input
Input {
  attach(), detach()
  sample(device)             // → Command. step 직전에 장치마다 한 번. 6.2절의 "짧은 탭 걸쇠"를 여기서 푼다
  devices()                  // → 지금 쓸 수 있는 장치 이름들: 'kb', 'touch'(터치 화면일 때), 'pad0'…'pad3'
  lastDevice                 // 'kb'|'pad'|'touch' — 마지막으로 만진 것. 바뀌면 bus 'input:device'
  setTouch(state)            // ui/touch.js 가 매 프레임 넣는다: { mx, mz, a, b, c, s, ult, switch }  (mx 오른쪽 +, mz 아래 +, 길이 0…1)
  setScript(fn)              // 'script' 장치: fn(tick) → Command | null.  자동화·수련 과제의 시범
  rumble(pattern, strong)    // pattern: ms 또는 [ms, 쉼, ms, …]. 폰은 navigator.vibrate, 게임패드는 약한 모터 × 0.6 · 강한 모터 × 1.0. 설정의 진동이 꺼져 있으면 아무 일도 하지 않는다
  bindings, setBindings(b)   // 키·게임패드 배치. 설정에 저장된다
}
```

- 기본 배치(BRIEF 4장): 이동 WASD · 방향키, `a` = J, `b` = K, `c` = L · Space, `s` = U · I, `ult` = O, `switch` = E · Q, `sprint` = Shift, 일시정지 = Esc · P. 게임패드(standard 배치): `a` = A(0), `b` = X(2), `c` = B(1), `s` = Y(3), `switch` = LB(4), `ult` = RB(5), `sprint` = RT(7), 일시정지 = Start(9), 이동 = 왼쪽 스틱 · 십자키.
- 키보드의 스틱은 대각선을 길이 1 로 맞춘다. 화면 위 = `mz −1`.
- 터치의 자동 스프린트: `setTouch` 로 받은 스틱 길이가 `BALANCE.input.autoSprintThreshold` 이상이면 `sample('touch').sprint = true`.
- 메뉴 이동은 bus `'menu:nav'` `{ dir: 'up'|'down'|'left'|'right'|'ok'|'back'|'pause' }` 로 낸다(키 반복 포함). 화면의 단추는 ui 가 포인터로 직접 받는다.
- 키 입력의 기본 동작(스크롤·찾기)은 경기 중에 막는다. 포커스가 입력 칸에 있으면 막지 않는다.

### 11.3 버스 (`src/core/bus.js`)

```js
export function createBus()   // → { on(type, fn) → off(), once(type, fn), emit(type, payload) }
```

앱 수준 알림만 다닌다. **시뮬레이션 사건은 버스로 보내지 않는다**(순서와 성능 때문에 경기 장면이 직접 `onEvent` 를 부른다).

| 주제 | 실어 보내는 것 | 내는 쪽 |
|---|---|---|
| `'settings'` | `{ key, value, settings }` | save (설정이 바뀔 때) |
| `'quality'` | `ctx.quality` | gfx-stage |
| `'resize'` | `{ w, h, dpr, portrait }` | main |
| `'pause'` | `{ paused, reason: 'menu'\|'hidden'\|'portrait'\|'context' }` | main · ui |
| `'input:device'` | `{ device }` | input |
| `'menu:nav'` | `{ dir }` | input |
| `'scene'` | `{ id, phase: 'enter'\|'exit' }` | scenes |
| `'audio:unlocked'` | — | audio |
| `'context'` | `{ lost: bool }` | gfx-stage |
| `'match'` | `{ phase: 'load'\|'begin'\|'end', match, summary }`, 그 앞에 `{ phase: 'prepare', intent }` | 경기 장면. `prepare` 는 메뉴 장면이 경기의 시작을 누른 때 낸다: 화면의 노래가 이때부터 잦아든다(13.6절). 타이틀의 시연은 `prepare` 를 내지 않는다 |

### 11.4 저장 (`src/core/save.js`)

```js
export function createSave()   // → { get(key, fallback), set(key, value), update(key, fn), remove(key), settings, setSetting(key, value) }
```

- 열쇠에는 자동으로 `herokick.` 이 붙는다. 값은 JSON. localStorage 를 쓸 수 없으면(사생활 모드) 메모리에만 둔다. 던지지 않는다.
- 모든 값은 `{ v: 1, … }` 로 판 번호를 가진다. 판이 다르면 버리고 기본값.

| 열쇠 | 내용 | 주인 |
|---|---|---|
| `herokick.settings` | `{ v, cutin, shakeScale, haptics, quality, volume:{music,sfx,crowd,voice}, autoSwitch, radar, camera, touch:{size,opacity}, keys, pad, ball, ballTrail }` — 기본값은 `BALANCE.modes.options` (`ball: 'classic'` · `ballTrail: 'auto'` 는 `save.js` 의 `defaultSettings`). `ball` = 공 도감 id(`/^[a-z0-9_]{1,32}$/` 만 받는다 — 모르는 id 는 그림에서 기본 공), `ballTrail` = `'auto' \| 'off'` (12.3절) | core (화면은 ui) |
| `herokick.last` | 빠른 대전에서 마지막으로 고른 팀·경기장·옵션 | ui |
| `herokick.cup` | 대진표 진행 (시드, 대진, 라운드, 결과) | ui |
| `herokick.dream.0` `.1` `.2` | `CustomLineup` | ui |
| `herokick.records` | 팀별 승·패·우승 수 | ui |
| `herokick.practice` | 수련 과제 완료 표시 | ui |
| `herokick.autoTier` | `{ v: 1, rule: 2, at, tier, step, fell, falls, good, beat, gpu }` — 품질 `auto` 의 기억: 마지막 한 걸음과 지난 경기가 머문 박자, 그때의 GPU 이름의 해시. `rule` 이 2 가 아닌 것(시험판 7 까지의 저장)은 읽지 않는다: 그때 화질이 내려간 기기도 온전한 그림에서 다시 시작한다. 걸음과 박자는 12시간 뒤에 잊는다. 손으로 만지는 기기에서는 걸음을 읽지도 쓰지도 않는다 (17.1절) | gfx-stage |

`save.settings` 는 살아 있는 객체다(읽기 전용으로 쓴다). `setSetting` 이 값을 바꾸고 저장하고 bus `'settings'` 를 낸다.

이 열쇠들은 저장소(`store_wire.js`)가 `profile` 문서로 함께 지니고, 저장하기로 받는 파일에도 들어간다(CAREER_SPEC 13.7 · 13.8). 열쇠를 더할 때는 `store_migrate.js` 의 `profileFromSave` 와 `store_file.js` 의 `mergeProfile`(어느 쪽을 남길지)에도 더한다.

### 11.5 난수 (`src/core/rng.js`) — 구현 고정

```js
export function hashSeed(seed) {            // 정수 또는 문자열 → 32비트 정수
  let h = 2166136261 >>> 0;
  const s = String(seed);
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h >>> 0;
}
export function makeRng(seed, salt = '') { return { s: hashSeed(String(seed) + '/' + salt) }; }
export function rand(r) {                   // [0, 1).  mulberry32
  r.s = (r.s + 0x6D2B79F5) >>> 0;
  let t = r.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const randRange = (r, a, b) => a + (b - a) * rand(r);
export const randInt = (r, a, b) => a + Math.floor(rand(r) * (b - a + 1));     // a…b (둘 다 포함)
export const randSign = (r) => (rand(r) < 0.5 ? -1 : 1);
export const randPick = (r, arr) => arr[Math.floor(rand(r) * arr.length)];
export const chance = (r, p) => rand(r) < p;
```

`match.rng = { sim: makeRng(seed, 'sim'), ai: makeRng(seed, 'ai'), cos: makeRng(seed, 'cos') }`. 렌더 쪽의 꾸밈 난수는 `Math.random` 을 써도 된다(경기 결과와 무관).

### 11.6 수학 (`src/core/math.js`)

`clamp(v, a, b)` · `clamp01` · `lerp(a, b, t)` · `invLerp(a, b, v)` · `remap(v, a, b, c, d)` · `smoothstep(a, b, v)` · `wrapAngle(a)` (−π…π) · `angleDiff(a, b)` (b − a 의 가장 짧은 쪽) · `approach(v, target, maxStep)` · `approachAngle(a, target, maxStep)` · `damp(v, target, halfLife, dt)` · `hypot2(x, z)` · `dist2(ax, az, bx, bz)` · `crossed(prev, now, mark)` (`prev < mark && now >= mark`). 전부 순수 함수, 할당 없음.

### 11.7 에셋 (`src/core/assets.js`)

```js
export function createAssets({ base = 'assets/' })   // → Assets
Assets {
  async init()               // assets/manifest.json 을 받는다 (13.1절). 없으면 "모름" 모드
  has(path)                  // → true | false | null(목록이 없어 모른다).  path 는 assets/ 아래 상대 경로: 'heroes/yi_sunsin.glb'
  url(path)                  // → 받을 주소
  async json(path)           // → 값 | null
  async buffer(path)         // → ArrayBuffer | null
  async image(path)          // → HTMLImageElement | null  (decode 까지 끝난 것)
  async locate(path)         // → 바로 쓸 수 있는 주소.  CSS · FontFace · <video> 처럼 주소를 스스로 여는 곳은 url() 대신 이것을 쓴다 (한 파일 판에서는 풀릴 때까지 기다린다)
  missing                    // Set<string> — 찾았지만 없던 것
  progress                   // { total, done } — 로딩 화면이 읽는다
}
```

- **던지지 않는다.** `has(path) === false` 면 네트워크에 가지 않고 `null`. `null`(모름)이면 받아 보고, 실패하면 `null` 을 주고 `missing` 에 적는다.
- 같은 경로는 한 번만 받는다(Promise 를 캐시한다).
- three 에 대한 것(GLB 풀기, 텍스처 만들기)은 `src/gfx/gltf.js` 가 이 위에 얹는다 (13.2절).

### 11.8 장면 (`src/core/scenes.js`)

```js
export function createScenes(ctx)   // → { go(id, params) → Promise<result>, current }
// 장면 모듈:  export default { id, async enter(ctx, params), async exit(ctx) }
```

- 장면은 `import('../scenes/' + id + '.js')` 로 **그때 받는다.** 허용 id: `boot menu match viewer fxlab stagelab camlab uilab audiolab simview`. 없는 장면 파일은 그 장면을 열 때만 오류가 난다 — 남의 실험실 장면이 아직 없어도 게임은 뜬다.
- `go` 는 지금 장면의 `exit` 를 기다린 뒤 다음 장면의 `enter` 를 부른다. `enter` 가 돌려준 값이 `go` 의 결과다(경기 장면은 `Summary`).
- 흐름: `boot`(데이터·설정·서비스) → URL 에 `scene=` 이 있으면 그 장면, `auto=match` 면 `match`, 아니면 `menu`. `menu` 는 `ui.flow()` 가 준 `Intent` 가 `match` 면 `scenes.go('match', intent)` 를 하고, 끝나면 `ui.after(summary, intent)` 로 다음 `Intent` 를 받는다.

---

## 12. 렌더 쪽 API

### 12.1 공통: `ctx` 와 생명 주기

`main.js` 가 `ctx` 하나를 만들어 모든 모듈의 생성자에 준다. 모듈은 서로를 `ctx` 로만 부른다.

```
ctx = {
  params                     URL 매개변수 (16.1절)
  settings                   save.settings (살아 있는 객체) 위에 URL 값을 덮은 보기 (16.1절의 withOverrides)
  bus, save, assets, input, scenes
  loop                       지금 도는 루프 (경기 장면이 채운다)
  data                       src/data/index.js 의 이름공간 (ctx.data.getHero(…))
  dom: { root, canvas, fx2d, hud, cutin, touch, screens, system }
  quality                    지금의 품질 값 (17.1절). gfx-stage 가 채운다
  debug                      디버그 도우미 { warn, error, panel, register, markReady } (16.3절). installDebug 가 채운다
  stage, chars, fx, camera, ui, audio      모듈 인스턴스. boot 가 이 순서로 만든다. 빈 구현일 수 있다 (18.3절)
  match                      지금 경기. 없으면 null
}
```

여섯 모듈(`Stage` `Chars` `Fx` `CameraDirector` `UI.hud` `AudioSys`)은 같은 생명 주기를 가진다. 쓰지 않는 메서드도 **빈 함수로 둔다**(부르는 쪽이 있는지 묻지 않는다).

```js
class Module {
  constructor(ctx)            // 가볍게. 에셋을 받지 않고 기다리지 않는다. 앱이 켜질 때 한 번
  async load(info)            // 이 경기에 쓸 에셋을 받는다. 에셋이 하나도 없어도 반드시 끝난다 (던지지 않는다)
  begin(match)                // 경기 시작. 경기용 객체를 만든다
  resync(match)               // 상태가 건너뛰었다 (빨리 감기 · 불러오기 · 연습의 되돌리기). 사건 없이 상태만 보고 모습을 다시 맞춘다
  onEvent(ev, match)          // 사건 하나. step 직후에 사건이 난 순서대로 불린다
  sync(match, alpha, frame)   // 렌더 프레임마다. 상태를 읽어 모습에 옮긴다
  update(dt, frame)           // 렌더 프레임마다, 모든 sync 뒤. 자기 시간으로 흐르는 것을 흘린다 (dt = frame.dt)
  end()                       // 경기 끝. 경기용 객체를 치운다
  dispose()                   // 전부 치운다 (GPU · DOM · 오디오)
  setQuality(q)               // 품질이 바뀌었다
  resize(w, h, dpr)           // 화면 크기가 바뀌었다
}

info = { home: ResolvedTeam, away: ResolvedTeam, pitch: Pitch, heroIds: string[10], specials: Special[], summons: string[] }
       // specials = 열 명이 가진 모든 필살기, summons = 그 필살기들의 소환물 id (중복 없음)
```

- **순서.** 사건 배달: `camera → stage → chars → fx → ui.hud → audio`. 프레임: `stage → chars → fx → camera → ui.hud → audio` 순으로 `sync`, 같은 순으로 `update`, 마지막에 `stage.render(frame)`. (chars 가 뼈를 움직인 뒤에 fx 가 뼈에 붙고, 카메라가 정해진 뒤에 ui 가 화면 좌표를 구한다.)
- **상태만으로 다시 그릴 수 있어야 한다.** `resync` 뒤의 화면은 사건을 다 받아 온 화면과 "계속 보이는 것"이 같아야 한다: 선수의 자세, 공, 개체(`match.ents`), 해저드의 단계, 타이밍 고리, 격돌 막대, 점수판. 이미 지나간 순간 이펙트(불꽃·번쩍임)는 되살리지 않는다.
- `sync` 는 상태를 **읽기만** 한다. 렌더 모듈이 `match` 를 고치면 계약 위반이다.
- 한 프레임에 `step` 이 여러 번 돌면 `onEvent` 가 그만큼 여러 묶음 온 뒤에 `sync` 가 한 번 온다.

### 12.2 `Stage` (`src/gfx/stage.js`)

```js
export class Stage {
  constructor(ctx)                  // ctx.dom.canvas 에 WebGLRenderer, Scene, PerspectiveCamera 를 만든다. ctx.quality 를 채운다
  renderer, scene, camera           // three 객체. camera 는 CameraDirector 가 몬다 (기본 fov BALANCE.camera.fovDeg, near 0.3, far 400)
  groups: { world, chars, fx, markers }     // THREE.Group 넷. 경기장은 world, 배우·공은 chars, 이펙트는 fx, 고리·화살표는 markers 에 붙인다
  lighting: { sunDir, sunColor, sunIntensity, ambientSky, ambientGround, ambientIntensity, rimColor, rimIntensity, fogColor }
                                    // 지금 경기장의 빛 (Vector3 · Color · number). chars 의 림라이트와 fx 가 읽는다
  render(frame)                     // 그린다 (후처리 포함). 프레임에 한 번
  worldToScreen(v, out)             // v{x,y,z} → out{x,y} (CSS 픽셀, #hk-root 기준). 카메라 앞이고 화면 안이면 true
  setGrade(grade, seconds)          // 색 보정을 seconds 에 걸쳐 바꾼다. grade = { saturation, tint, tintAmount, vignette, exposure } 중 일부. 되돌리려면 setGrade(null, s)
  setBackdrop(pitchId)              // 경기 없이 경기장만 세운다 (메뉴·보기 장면의 배경). null 이면 치운다
  info()                            // → { drawCalls, triangles, textures, geometries, programs }  (마지막 프레임)
  // + 생명 주기
}
```

- 렌더러: `outputColorSpace = SRGBColorSpace`, `toneMapping = ACESFilmicToneMapping`, 그림자는 `ctx.quality.shadows` 가 참일 때만. 캔버스 크기와 픽셀비는 Stage 가 정한다(`resize`).
- **빛나는 것의 약속**: 블룸의 문턱은 1.0 이다. 빛나야 하는 이펙트는 색 세기를 1 보다 크게(HDR) 주고 `toneMapped = false` 로 그린다. 보통 물체는 1 을 넘기지 않는다.
- 후처리(`post.js`): `RenderPass → UnrealBloomPass → 색 보정(비네트·채도·색조) → OutputPass → FXAA`. `low` 단계는 후처리 없이 바로 그린다. 이때 `setGrade` 는 `#hk-fx2d` 에 반투명 색 판을 까는 것으로 흉내 낸다.
- 경기장: `pitch.look` 으로 바닥(줄무늬·질감은 절차 생성, `assets/tex/pitch/<id>.webp` 가 있으면 그것)·선(`lineColor`)·하늘·안개·조명을 만든다. 골대는 `props/goal.glb`(없으면 원기둥 셋), 그물은 Stage 가 만든 격자 천이고 `net` · `goal` 사건에 출렁인다. 펜스·관중석·소품은 13.5절.
- Stage 가 반응하는 사건: `net` `goal`(그물, 관중 환호) · `ballPost`(골대 떨림) · `hazard`(분출구·물결·모래바람의 붙박이 모습) · `phase` · `golden`. 상태에서 읽는 것: `match.hazards`(밀물의 젖은 띠), 점수(전광판).
- 컨텍스트를 잃으면 bus `'context' {lost:true}`, 되찾으면 렌더 타깃·후처리를 다시 만들고 `{lost:false}` (17.5절).

### 12.3 `Chars` (`src/gfx/chars.js`)

```js
export class Chars {
  constructor(ctx)
  actors                            // Actor[10]. begin 뒤에. 번호 = 선수 id
  ball                              // Object3D — 공
  getAnchor(id, name, out)          // → out (Vector3, 세계 좌표). name: 'root'|'hips'|'chest'|'head'|'top'|'handL'|'handR'|'footL'|'footR'. id 가 'ball' 이면 공의 중심.
                                    //   이번 프레임의 자세 기준이므로 chars.sync 뒤에 부른다
  getBone(id, key)                  // → Object3D | null. 정규 뼈 이름 (15.2절). 이펙트를 뼈에 붙일 때
  flash(id, color, alpha, frames)   // 번쩍임. id 는 선수 id 또는 'ball'
  setTint(id, color, amount)        // 색조 (얼음·감전·화상). color 가 null 이면 푼다
  setGhost(id, alpha)               // 투명도 (순간이동·사라짐). 1 이 보통
  ghostOf(id)                       // → Object3D. 그 선수의 지금 자세를 굳힌 복제 (잔상·분신용). 받은 쪽이 치운다
  playCine(id, clip, opts)          // 연출 정지 중의 연기. opts = { loop: false, speed: 1, fade: 0.1, moveTo: {x,z}|null }. 실제 시간으로 흐른다
  stopCine(id)                      // 세계가 다시 움직이면 저절로도 풀린다
  async createActor(heroId, opts)   // → Actor. 경기 밖에서 한 명 (보기 장면 · VS · 결과 화면). opts = { placeholder: false, colors }
  // + 생명 주기
}
Actor { id, heroId, root, placeholder: bool, height, lib 의 클립을 트는 play(name, opts) · pose(name, t) · dispose() }
```

- `load`: `heroIds` 의 GLB(없으면 대역 인형 — 13.3절), 클립 묶음(`lib.load()`), 공 모델을 받는다.
- 배우는 `stage.groups.chars` 에 붙는다. `root.position = lerp(p.px…, p.x…, alpha)`, `root.rotation.y = lerpAngle(p.pyaw, p.yaw, alpha)`, `root.scale = p.d.height / 1.8` (영웅 GLB 는 키 1.8 m 로 맞춰져 있다).
- 자세는 14장의 표대로 `p.state` · `p.sub` · `p.act` · `p.stateTick` 에서 정한다. 발동 동작의 높이 띄우기(`rootLift`)와 공에 발을 맞추는 미세 이동은 **그림에서만** 한다(14.5절) — `p.x/y/z` 는 건드리지 않는다.
- 외곽선·림·번쩍임(`outline.js`): 외곽선은 뒤집은 껍데기(두께 0.012 m × 키 비율, 색 `#101018`), 림은 `stage.lighting.rimColor`. `p.inv` 인 동안 림이 15 Hz 로 깜박인다. `ctx.quality.outline` 이 거짓이면 껍데기를 만들지 않는다.
- 그림자: `ctx.quality.shadows` 가 참이면 배우와 공이 그림자를 드리우고, 거짓이면 발밑에 어두운 원판을 깐다.
- 표시(`markers.js`, GDD 17.1 의 "경기장 위 표시"): 발밑 고리(조종 선수는 굵게, `hud.controlRing`), 머리 위 화살표, 패스 받을 선수의 갈매기 표시(`team.ctrl` 선수의 `aimX/aimZ` 와 `ball.pass`), 슛 충전 막대(`charge:'shot'` 의 `stateTick` 과 `act`), 이름표(전환 뒤 90틱, 그리고 `intro` · `kickoff` 동안 전원. 오른쪽 아래 터치 단추 묶음에 걸치는 이름표는 감춘다), 넉다운의 별 셋, 기력이 찬 순간의 고리 번쩍임(`gauge`). 색은 `team.colors.primary`.
- 공(`ball.js`): `props/ball_classic.glb`(없으면 오각형 무늬를 그린 공). 회전은 `wx, wy, wz` 를 `worldDt` 로 적분. 찌그러짐은 `kick` · `ballBounce` 사건에서(`feel.ballSquash`). `ball.scale` · `ball.hidden` 을 따른다. 필살 슛 동안에는 원소에 맞는 공(`ball_fire` `ball_ice` `ball_thunder` `ball_spirit`, 그 밖의 원소는 `ball_classic` 에 원소 색 발광)으로 바꾼다. 땅의 그림자 점과 높이 선(`hud.ballMarker`)도 여기서 그린다.
- 공 도감(`src/data/balls.js`, 순수 자료 · 담당 gfx-chars): `BALLS`(기본 `classic` + 시대 공 12, 차례 = 보여 줄 차례) · `getBall(id)`(모르면 기본) · `hasBall` · `listBalls` · `ballIcon(id)`(`balls/<id>_icon.webp`, 128 px) · `BALL_DEFAULT` · `BALL_PHYS_RANGE`(0.12) · `SIM_READS_BALL_PHYS`(지금 `false`). 각 공은 `{ id, name, year, era, desc, look, phys }` — 이름 · 설명은 한국어, 실제 공인구의 이름 · 회사 · 로고 · 무늬는 쓰지 않는다. 그림은 `assets/balls/<id>.webp` · `<id>_h.webp` (`tools/blender/balls.py` 가 굽는다).
- 고른 공: `ball.js` 의 `load` 가 `?_ball=`(개발) → `params.ball` → 설정 `ball` → `classic` 순으로 정해 `ballskin.js`(늦게 읽음)의 `createDesignBall` 로 입힌다. **설정을 바꾸면 다음 경기의 `load` 부터** — 경기 중(일시정지 화면 포함)에는 그림을 받거나 셰이더를 새로 만들지 않는다(17장). 바로 바꾸는 `Chars.setBallDesign(id)` 는 보기 · 개발용(그 자리에서 받고 컴파일한다). 공 테두리 색은 경기장 바닥 밝기로 고른다(어두운 바닥이면 밝은 테).
- 회전 꼬리(`SpinTrail`, `ballskin.js`): 떠 있는 공의 옆회전이 크면 감기는 실(감기는 쪽 = 옆회전 부호), 무회전 신호(`b.shot.knuckle` · `b.shot.wobble` · `b.knuckle` — sim 이 아직 주지 않음)면 떨리는 띠. 세계 시간 0.5 초 길이(슬로 · 높은 주사율에서도 같다). 설정 `ballTrail: 'off'` 면 그리지 않는다. 필살 슛 · 숨은 공에는 없다.
- `phys`(질량 · 공기 저항 · 휘는 힘 · 무회전 흔들림 · 반발 배율, 모두 1 ± 0.12)는 **sim 이 읽기 전까지 그림만 바뀐다**. 연결 식(sim 담당): `k = pitch.airDrag × P.drag` (drag 는 k 에만), `mk = BALANCE.ball.magnus × P.magnus × (pitch.airDrag / airDragStd)`, 바운스 `e × P.bounce`, 차는 초속도 `÷ √P.mass`; 같은 슛의 사거리 · 체공 시간이 classic 대비 ±12 % 안인지 simtest 로 잰다. 공 id 는 경기 설정의 일부(같은 시드 + 같은 공 = 같은 경기).

### 12.4 `Fx` (`src/gfx/fx/index.js`)

```js
export class Fx {
  constructor(ctx)
  spawn(name, at, opts)             // → handle. 미리 만든 이펙트 하나를 낸다.
                                    //   at: {x,y,z} 또는 Object3D(따라다닌다).  opts = { color, color2, scale, dir:{x,y,z}, element, time: 'real'|'world', life }
  stop(handle, fade)                // 이어지는 이펙트를 끈다
  flash(color, alpha, frames)       // 화면 번쩍임 (#hk-fx2d)
  speedLines(on, opts)              // 집중선. opts = { color, x, y }
  letterbox(on, seconds)            // 위아래 검은 띠
  onomatopoeia(text, at, opts)      // 붓글씨 의성어. opts = { color, scale }
  presets()                         // → spawn 에 쓸 수 있는 이름들
  count()                           // → { particles, emitters, trails, decals }
  // + 생명 주기
}
```

- 이펙트는 `stage.groups.fx` 에 붙는다. 입자 수는 `ctx.quality.particleScale` 을 곱하고 `ctx.quality.maxParticles` 를 넘지 않는다(넘으면 오래된 것부터 버린다).
- **타격감 다리 (`feel.js`)** — `cls` 가 있는 사건마다 `c = BALANCE.feel.classes[ev.cls]` 를 읽어 한 묶음으로 낸다:

| 표의 칸 | 하는 일 |
|---|---|
| `shake`, `shakeSec` | `ctx.camera.shake(shake × settings.shakeScale, shakeSec, 사건의 자리)` |
| `flash.target` | `'victim'` → `ctx.chars.flash(ev.victim, …)` · `'ball'` → `ctx.chars.flash('ball', …)` · `'screen'` → `fx.flash(…)`. 색: `flash.color` 가 `'team'` 이면 그 팀의 `primary`, 원소가 있는 사건이면 원소의 `primary`, `perfect_dodge` 는 푸른색, 그 밖은 흰색 |
| `haptic` | `ctx.input.rumble(haptic)` — 사람이 조종하는 선수가 낀 일이거나 전체 등급일 때만 |
| 불꽃 | 접촉점에 별 섬광(`feel.spark` 의 크기) + 때린 방향의 속도선 + 발밑 먼지 고리 |
| 의성어 | `feel.popupFrom` 등급부터 `fx.onomatopoeia(ctx.ui.t('ono.' + cls), 접촉점)`. 필살 수비는 결과판이 뜻('공 탈취!')을 말하므로 접촉점에는 소리만 적는다(`fx/feel.js` `DEF_SOUND`: 퍽! 쿵! 쾅! 휘청!) |
| `hitStop` · `slowmo` | **아무것도 하지 않는다** — 시뮬레이션이 이미 걸었다 |
| `sound` | 아무것도 하지 않는다 — audio 가 같은 사건에서 스스로 낸다 |

- 필살기(GDD 14장): `special` 의 `release` 에 `choreo.impact` 다섯 연출(값은 20.9절) × 원소 열 가지, 비행 중에는 원형의 모습(`archetypes.js`) × 원소, `impact` 와 `hit` 에 원소의 맞음 이펙트. 색은 `special.fx.color/color2` 가 먼저고 없으면 `elementInfo(element)`.
- 개체(`ents.js`): `sync` 에서 `match.ents` 를 훑어 처음 보는 `id` 의 모습을 만들고, 없어진 `id` 의 모습을 치운다. `entSpawn` · `entEnd` 사건은 등장·퇴장의 **순간 이펙트**에만 쓴다.
- 소환물(`summons.js`): `props/<summonId>.glb` (없으면 13.5절의 대역 도형). `summon` 사건의 `appear` · `act` · `leave` 에 등장·행동·퇴장을 연출한다.
- 공 이펙트(`ballfx.js`): 차는 종류마다 꼬리와 지나간 길이 다르다(값은 `gfx/flightlook.js`). 공중 공의 낙하지점 고리(`ballLanding` 과 같은 계산을 렌더 쪽에서 — 공의 속도와 중력으로).
- 해저드(`hazardfx.js`): `hazard` 의 `warn` 에 바닥 예고 원, `start` 에 분출·낙하·돌풍, `hit` 에 타격감.
- 읽기 쉬움(GDD 14.4): 선수를 가리는 이펙트의 불투명도는 `fx.readability.fxAlphaOverPlayers` 까지, 발밑 고리는 언제나 이펙트 위에(markers 가 나중에 그려진다).

### 12.5 `CameraDirector` (`src/gfx/camera.js`)

```js
export class CameraDirector {
  constructor(ctx)                  // ctx.stage.camera 를 몬다
  shake(amp, seconds, at)           // amp: m. at{x,y,z} 가 있으면 카메라 목표점과의 거리로 줄인다 (camera.shake.falloffDist)
  setPreset(name)                   // 'near'|'normal'|'far' — 설정의 카메라 거리 (추적 시점은 frame.zoom · least). 바꾸면 0.5초에 걸쳐 옮겨 가고, 일시정지 중에도 뒤의 화면이 바로 따라온다
  setMode(mode, arg)                // 'broadcast'(기본)|'top'|'side'|'goal0'|'goal1'|'free'|'fixed' — 디버그 (?cam=). 'fixed' 의 arg = [x,y,z, tx,ty,tz]
  cut(shot, opts)                   // 연출 샷을 직접 건다 (실험실용)
  shot                              // 지금 샷의 이름
  target                            // Vector3 — 지금 보는 점 (오디오의 정위와 HUD 가 읽는다)
  // + 생명 주기
}
```

- 기본은 GDD 12.1 의 중계 추적(`BALANCE.camera`). 목표점은 `lerp` 한 공과 조종 선수의 자리로 계산한다.
- 샷은 사건으로 갈아탄다: `special{cutin}` → 시전자에게 다가감(`camera.special.dollyTicks`) · `special{windup}` → `ev.camera` 의 다섯 가지(`orbit` 시전자 둘레를 돈다 · `low` 발밑에서 올려다본다 · `top` 머리 위 · `side` 옆에서 수평 · `dolly` 뒤에서 밀고 들어간다 — 자리 · 보는 점 · 시야각은 20.10절) · `special{release}` 뒤 비행이 `chaseMinFlightTicks` 이상 남았으면 공 뒤를 쫓는다 · `clash{start}` → 옆에서 기울여(`camera.clash`) · `goal` → 골망 카메라 → 넣은 선수 둘레(`camera.goal`) · `perfectDodge` → fov 를 좁힌다(`camera.perfectDodge`) · `phase` 가 `intro` 면 경기장을 훑고, `halftime` · `fulltime` 은 넓게. 끝나면 `returnTicks` 에 걸쳐 중계로 돌아온다.
- 필살 돌파 · 필살 수비(`kind` 가 `dribble` · `defense`)는 `ev.camera` 대신 GDD 12.2 의 다가간 추적 시점을 쓴다: 시전자를 목표점에 70% 넣고 `views.<시점>.casterDistance` 까지 다가간다(거리 설정과 화면 모양의 몫은 제곱근만큼만). 그동안(약 0.5초) `frame.least` · 골문 · 동료는 거리를 밀지 않고, 공과 시전자의 온몸만 꼭 담는다. 기다리지 않고 바로 다가가며(`camera.special.pull…`) 컷인 뒤에서는 미리 다가가 있다가 섞여 나온다. 시전자가 패스하면 곧바로 물러난다. 준비 동작이 6–16틱(`special.dribble` · `special.defense` 의 `windup`, 0.1–0.27초)이라 다섯 샷이 읽히기 전에 끝나기 때문이다 (19장).
- 연출 샷은 실제 시간(`frame.dt`)으로 흐르므로 연출 정지 중에도 움직인다. 샷의 길이는 `match.cine.len − match.cine.t` 와 사건의 `ticks` 로 맞춘다.
- 스틱의 방향은 카메라가 어디를 보든 바뀌지 않는다(6.1절).

### 12.6 `UI` (`src/ui/index.js`)

```js
export class UI {
  constructor(ctx)
  t(key, vars)                      // → string. text.js 의 글자. 다른 모듈이 글자가 필요할 때
  async flow(start)                 // → Intent. 메뉴를 돌려 다음에 할 일을 준다. start 기본 'title'
  async after(summary, intent)      // → Intent. 경기 뒤: 결과 화면 → (대진표 진행) → 다음 일
  show(screen, params)              // → Promise<any>. 화면 하나를 띄우고 닫힐 때 값을 준다
  hide(screen)
  loading(progress, label)          // 로딩 화면. progress 0…1, 끝나면 loading(null)
  error(message)                    // 오류 화면
  async pauseMenu()                 // → 'resume'|'restart'|'quit'
  screen(spec)                      // → Promise<닫힐 때의 값>. spec.k2 = 'picture'|'dense'|'dialog' (docs/UI_KIT.md)
  confirm({ title, body, yes, no }) // → Promise<bool>. 처음 고른 답은 "아니요"
  async k2()                        // → stagekit. 메뉴의 한 벌(모듈 · 스타일시트 · 얼굴 자리)을 한 번 받는다
  banner(text, opts)                // 알림 띠. opts = { color, ticks }
  hud                               // 생명 주기를 가진 HUD 모듈
  cutin                             // { show(ev, match), hide() } — hud.onEvent 가 부른다
  touch                             // { setVisible(bool), relayout() }
}
Intent = { type: 'match', config, context: { mode, cup, lesson } } | { type: 'menu' } | { type: 'quit' }
```

- **HUD 는 상태를 읽는다.** 점수·시계(`match.score`, `match.clock`, `match.period`), 팀 초상 줄(`p.ki`, `p.state === 'down'`), 조종 선수 카드(`team.ctrl` 의 선수), 레이더(자리), 버튼 안내와 터치 버튼의 글자(`team.hint`), 타이밍 고리(`match.prompt` — 고리의 크기는 `(prompt.ideal − match.simTick)` 에서), 격돌 막대(`match.clash.bar`), 화면 밖 공 화살표(`ctx.stage.worldToScreen`).
- **알림은 사건에서 낸다**:

| 사건 | 알림 띠 (`text.js` 의 열쇠) |
|---|---|
| `kickoff` | `banner.kickoff` "킥오프!" |
| `steal` | `banner.steal` "탈취!" |
| `perfectDodge` | `banner.perfectDodge` "절묘한 회피!" |
| `combo` (`count ≥ 3`) | 연타 수 표시 "N 연타!" (알림 띠가 아니라 오른쪽 가운데) |
| `clash{start}` | `banner.clash` "격돌!" |
| `clash{result}` | `catch` "막았다!" · `parry` "쳐냈다!" · `reflect` "반사!" · `perfectReflect` "완벽 반사!" · `goal` 은 골 알림에 맡긴다 |
| `goal` | `banner.goal` "골!!" (자책골이면 "자책골…"). 글자는 팀 색 · 먹 테두리 · 크림색 바깥 테의 세 겹이다 (20.17 '골 장면 — 글자') |
| `golden` | 0 "골든골!" · 1 "기력 폭주!" · 2 "골키퍼가 지쳤다!" · 3 "골문이 비었다!" · 4 "판정으로 결판!" |
| `clock{buzzer}` | 글이 없다 (버저 소리와 관중만). "버저비터!" 는 시계가 0:00 이 된 뒤에 **들어간** 골의 아래 줄이고(`tiers.js` 의 `isBuzzer`), 외침도 그때 한다 |
| `gkPrompt{show}` | "S 막아라!" (타이밍 고리와 함께) · `press` 에 등급 "완벽!" "좋아!" "보통", 헛누름은 일렀는지 늦었는지를 말한다(`cuelook.js` `gradeKey`) |
| `hazard{warn}` | `meteor` "운석 주의!" · `vent` "분출 주의!" · `tide` "밀물이 든다!" · `gust` "모래바람!" |
| `specialDenied` (사람의 선수) | `ki` "기력 부족" · `zone` "여기서는 쓸 수 없다" |
| `whistle{half}` · `whistle{full}` | "전반 종료" · "경기 종료" |

- **컷인(`cutin.js`)**: `special{phase:'cutin'}` 에 뜬다. 그림은 13.4절, 이름은 `special.name`(붓글씨), 대사는 `special.quote`. 길이는 사건의 `len` 틱이고 진행은 `match.cine.t / match.cine.len` 에서 읽는다(프레임이 밀려도 맞는다). `len` 이 `cutin.short` 이하면 그림 없이 이름 띠만. `ultimate` 는 화면 전체 그림. `chainLen > 1` 이면 두 번째 컷인이 반대쪽에서 들어온다.
- **터치(`touch.js`)**: `BALANCE.touch` 의 배치. 포인터 사건으로 받고 매 프레임 `ctx.input.setTouch()` 를 부른다. 버튼의 글자와 빛은 `team.hint` 에서. `ctx.input.lastDevice === 'touch'` 일 때만 보인다(`?touch=1` 이면 늘).
- 메뉴 화면은 모두 `ui.screen({ k2 … })` 다. 타이틀만 `k2` 없이 제 그림을 그린다(타이틀까지 받는 양에 한 벌이 들지 않게).
- 화면 흐름과 대진표·드림팀·연습은 ui 의 재량이되, 경기를 시작할 때는 8.1절의 `config` 를 만들어 `Intent` 로 돌려준다. 대진표의 다른 경기는 `createRunner` 로 프레임마다 조금씩 돌린다.

### 12.7 `AudioSys` (`src/audio/index.js`)

```js
export class AudioSys {
  constructor(ctx)
  async unlock()                    // → bool. 사용자 동작(pointerdown · keydown) 안에서 부른다. AudioContext 를 만들고 resume
  unlocked
  play(name, opts)                  // → voice | null. 효과음 하나. opts = { x, z, gain: 1, pitch: 1, delay: 0 }. x,z 가 있으면 카메라 목표점 기준으로 좌우에 놓는다
  music(id, opts)                   // 노래를 튼다. id: 'menu'|'town'|'town_b'|'victory'|'defeat'|null. opts = { fade: 1 }. 경기가 열려 있는 동안에는 무엇을 불러도 조용하다 (13.6절)
  ambience(id)                      // 경기장 배경음 (pitch.ambience). null 이면 끈다
  duck(db, seconds)                 // 음악을 잠깐 줄인다
  setVolumes(v)                     // { music, sfx, crowd, voice } 0…1
  setMuted(bool)                    // ?mute=1
  suspend(), resume()               // 일시정지·탭 가림
  names()                           // → play 에 쓸 수 있는 이름들 (13.6절)
  // + 생명 주기
}
```

- 사건 → 소리: `cls` 가 있는 사건은 `BALANCE.feel.classes[cls].sound` 를 낸다(`special_release` · `special_hit` 는 원소별 변주 `sp_launch_<element>` · `sp_hit_<element>`, `bounce` 는 `bounce_<surface>`). 그 밖의 사건의 소리는 13.6절의 표. GDD 13.2 의 규칙(세 겹, 높낮이 ±6%, 3타째 한 음 낮게, `heavy` 이상에 관중 "오오!")은 audio 가 구현한다.
- 관중(`crowd.js`)은 상태에서: 공이 골문에 가까울수록, 슛이 날아가는 동안, 필살기 동안 긴장이 오른다. `pitch.look.crowd` 가 거짓인 경기장(달·화산·사막)의 합성음은 관중 소리 대신 배경음과 그곳의 대신 소리(`alt`)만 낸다. 이곳에도 이제 관중석과 관중이 보이므로, 녹음이 풀리면 다른 경기장과 똑같이 응원석(`stands.js`, 13.7절)이 이어받는다.
- 잠금이 풀리기 전의 `play` 는 조용히 버린다. 합성음이 기본이고 파일이 있으면 그것을 쓴다(13.6절).

### 12.8 `main.js` 와 경기 장면의 배선

```js
// src/main.js (요지)
import { loadData } from './data/index.js';
const params = parseParams(location.search);                 // core/params.js
await loadData();
const ctx = makeContext(params);                             // bus, save, assets, input, scenes, dom, settings
await ctx.assets.init();
installDebug(ctx);                                           // window.__hk (16.3절)
await ctx.scenes.go('boot');                                 // 모듈 여섯을 만든다 → ctx.stage … ctx.audio
await ctx.scenes.go(params.scene ?? (params.auto === 'match' ? 'match' : 'menu'), params);
```

```js
// src/scenes/boot.js (요지) — 모듈을 "그때 받아" 만든다. 없으면 dev 에서만 빈 구현
const SLOTS = [
  ['stage',  '../gfx/stage.js',     'Stage'],
  ['chars',  '../gfx/chars.js',     'Chars'],
  ['fx',     '../gfx/fx/index.js',  'Fx'],
  ['camera', '../gfx/camera.js',    'CameraDirector'],
  ['ui',     '../ui/index.js',      'UI'],
  ['audio',  '../audio/index.js',   'AudioSys'],
];
for (const [key, path, name] of SLOTS) {
  let Cls;
  try { Cls = (await import(path))[name]; if (!Cls) throw new Error(name + ' not exported'); }
  catch (err) {
    if (!ctx.params.dev) throw err;                          // 보통은 오류 화면
    console.warn('[hk:core] 빈 구현으로 대신함:', key, err); // ?dev=1 일 때만
    Cls = (await import('../dev/nullmods.js')).NULLS[key];   // 18.3절. 빈 구현은 이때만 받는다
    __hk.stubs.push(key);
  }
  ctx[key] = new Cls(ctx);
}
```

```js
// src/scenes/match.js (요지)
import * as sim from '../sim/index.js';
export default {
  id: 'match',
  async enter(ctx, arg) {
    const { config, context } = arg?.config ? arg : matchIntentFromParams(ctx.params, ctx.settings);   // ?auto=match 는 주소로 설정을 만든다 (16.1절)
    const { stage, chars, fx, camera, ui, audio, data, input, params } = ctx;
    const frameOrder = [stage, chars, fx, camera, ui.hud, audio];
    const eventOrder = [camera, stage, chars, fx, ui.hud, audio];

    const match = sim.createMatch(config);
    ctx.match = match;
    const specials = match.players.flatMap((p) => Object.values(p.d.sp).filter(Boolean).map(data.getSpecial));
    const info = { home: match.cfg.home, away: match.cfg.away, pitch: data.getPitch(match.cfg.pitch),
                   heroIds: match.players.map((p) => p.heroId), specials,
                   summons: [...new Set(specials.map((s) => s.summon).filter(Boolean))] };

    ui.loading(0, ui.t('loading.match'));
    await Promise.all(frameOrder.map((m) => m.load(info)));
    ui.loading(null);
    for (const m of frameOrder) m.begin(match);

    for (let i = Math.round((params.ffwd ?? 0) * 60); i > 0; i--) sim.step(match, [], { skipCine: true });
    for (const d of params.do ?? []) sim.debugScenario(match, d);   // ?do= · ?special= (16.1절)
    for (const m of frameOrder) m.resync(match);

    return new Promise((resolve) => {
      const loop = ctx.loop = createLoop({
        tick() {
          const inputs = match.cfg.humans.map((h) => input.sample(h.device));
          sim.step(match, inputs);
          const evs = match.events;
          for (let i = 0; i < evs.length; i++) for (const m of eventOrder) m.onEvent(evs[i], match);
          if (match.phase === 'ended') { loop.stop(); for (const m of frameOrder) m.end(); ctx.match = null; resolve(sim.summarize(match)); }
        },
        frame(f) {
          f.worldDt = f.dt * match.time.vis;
          for (const m of frameOrder) m.sync(match, f.alpha, f);
          for (const m of frameOrder) m.update(f.dt, f);
          stage.render(f);
        },
      });
      loop.start();          // 첫 프레임을 그린 뒤 __hk.ready 가 풀린다. ?freeze=1 이면 그 뒤 loop.setPaused(true)
    });
  },
  async exit(ctx) { ctx.loop?.stop(); ctx.loop = null; },
};
```

- **막**: 위의 요지와 달리 로딩 화면은 `begin` 이 끝난 뒤에도 그대로 있다. 차례는 `load`(여섯이 함께) → 모듈마다 `prepare(match)`(있으면) · `begin(match)` · `ready(match)`(있으면) → `resync` → `lift()` 이고, `lift()` 가 셰이더와 그림을 칩에 올리고 안 보이는 그림 두 장을 그려 본 다음에 `ui.loading(null)` 로 걷는다(17.3절). 막이 걷힌 뒤에 루프가 돌기 시작한다. `prepare(match)` 는 약속을 주는 함수이고 `begin` 이 쓸 무거운 것(환호 클립 · 소환물 · 카드의 얼굴 · 컷인 글자의 크기)을 토막 내어 만든다. 경기를 처음 열 때 HUD 의 `prepare` 는 제 `load` 바로 뒤에, 다른 모듈의 파일이 오는 동안 한다. `ready(match)` 는 `begin` 뒤에 할 일(걸음 클립을 걸고 발을 재기)이다. 로딩 막대는 파일 받기가 80%, 나머지가 20% 다.
- 일시정지: 경기 장면이 bus `'menu:nav' {dir:'pause'}` 와 HUD 의 단추를 받아 `loop.setPaused(true)` → `ui.pauseMenu()` → 결과에 따라 이어 하기 · 다시 하기(`createMatch` 부터) · 나가기(`resolve(null)`).
- 경기 장면은 `match` 를 고치지 않는다. 연습 모드의 되돌리기·기력 채우기는 `sim.debugScenario` 로 하고 그 뒤 `resync` 를 부른다.

---

## 13. 에셋 경로 · 이름 · 대체

**원칙: 만들어 넣은 에셋이 하나도 없어도 게임은 처음부터 끝까지 플레이된다.** `assets/` 가 통째로 비어 있어도(글꼴 포함) 메뉴 → 경기 → 결과가 돌고, 영웅은 대역 인형으로, 경기장은 절차 생성 바닥과 도형 소품으로, 초상과 컷인은 그려 낸 그림으로, 소리는 합성음으로 나온다. 에셋이 생기면 **코드를 고치지 않고** 파일만 넣어도 그 자리에 들어간다 — 그래서 경로와 이름이 계약이다.

- 없는 에셋은 오류가 아니다. `ctx.assets.missing` 과 `__hk.warnings` 에 한 줄 남을 뿐이고, `console.error` 를 내지 않는다(`tools/shot.mjs` 는 콘솔 오류가 하나라도 있으면 실패한다 — 16.5절).
- 받기에 실패해도 `load()` 는 끝난다. 어떤 `load()` 도 던지지 않는다(12.1절).
- 에셋 폴더(`assets/**`)는 담당 `asset`(클립은 `anim`)의 것이다. 코드 담당은 여기에 파일을 만들지 않는다. 필요한 것은 보고에 "요청"으로 적는다.

### 13.1 폴더와 이름, `assets/manifest.json`

경로는 모두 `herokick/assets/` 아래다. 코드에서는 `assets/` 를 뺀 상대 경로로 부른다(`ctx.assets.has('heroes/yi_sunsin.glb')`).

| 종류 | 경로 | 규격 | 없을 때 | 읽는 쪽 |
|---|---|---|---|---|
| 영웅 모델 | `heroes/<heroId>.glb` | 13.3절 | 대역 인형 (13.3절) | gfx-chars |
| 일반 선수의 몸 | `chars/generic.glb` · `chars/generic_uv.json`, 꾸밈의 조각 `chars/gear.glb` | CAREER_SPEC 8.5 · SHOP_SPEC 3장. 일반 선수가 나오는 화면과 경기에서만 받는다 | 대역 인형 (13.3절) | gfx-chars (`generic.js` · `gear.js`) |
| 일반 선수의 두상 | `chars/men/men.bin`(HKMN v3: 도형 · 자리표 · 성긴 색인) 과 `skin_` `brow_` `eye_` `scalp_` `hair_` `beard_` `mark_` 의 `.webp` 149장 | CAREER_SPEC 8.1.1. `chars/men/*` 과 위의 몸을 모두 더해 2.5 MB 이하(`tools/career/men_check.mjs`). 고른 번호의 그림만 받는다. 바탕 자료의 권리: CC0 | `generic.glb` 의 옛 머리 | gfx-chars (`men.js` · `casting.js`) |
| 초상 | `portraits/<heroId>.webp` | 512×512, 얼굴·어깨, 팀 색 배경 | 그려 낸 초상 (13.4절) | ui |
| 컷인 | `cutins/<heroId>.webp` | 1280×720, 얼굴이 한쪽 1/3 에 | 초상 → 그려 낸 컷인 (13.4절) | ui |
| 궁극기 컷인 | `cutins/<heroId>_ult.webp` | 1920×1080, 화면 전체 | `cutins/<heroId>.webp` → 위와 같음 | ui |
| 필살기 컷인 (새, 선택) | `cutins/<specialId>.webp` — `roster.json` 의 `specials[].id` | 1280×720, 투명 배경 인물 + 기술 자세, 150 KB 이하 (FABLE_PLAN 3.2 선택 항목). `img_finish.py key` 는 `cutins/<heroId>` 가 아닌 이름을 필살기 id 로 맞춰 본다 | `cutins/<heroId>.webp` → 위와 같음 (읽는 코드 아직 없음 — 5.1-7 컷인 겹 단계가 `portrait.js` 에서 `cutins/<heroId>.webp` 보다 먼저 찾게 한다, HUD · 컷인 쪽) | ui |
| 소품 | `props/<id>.glb`, 목록 `props/index.*.json` | 13.5절 | 도형 대역 (13.5절) | gfx-stage |
| 소환물 | `props/<summonId>.glb` — 열네 가지. 움직이는 조각은 이름 붙은 노드로 나눈다(20.19 · 20.21절) | `roster.json` 의 `summons[].modelDesc` 치수, 원점 = 바닥 가운데, 앞 = +Z | 도형 대역 (13.5절) | gfx-fx |
| 공 | `props/ball_classic.glb` `ball_fire.glb` `ball_ice.glb` `ball_thunder.glb` `ball_spirit.glb` | 지름 0.22 m, 원점 = 중심 | 무늬를 그린 공 | gfx-chars |
| 무기 · 상징 소품 | `props/weapon_<heroId>.glb` — 영웅마다 하나(38개, 모두 0.44 MB). 노드 `half`(앞쪽 반, 뒤쪽은 읽을 때 거울로 만든다)와 `tie`(팀 색 술) | 파일의 삼각형 400 이하, 긴 축 +Y · 넓은 면 +Z · 원점 = 가운데 · 몸에 닿는 면 z = 0, 재질 `wpn_base` · `wpn_tint`(팀 색을 곱한다). 자리 · 뼈 · 색은 `chars/weapon_data.js`(`tools/pipeline/weapons.json` 에서 뽑는다), 만드는 길은 `docs/PIPELINE.md` '소환물 · 무기' | 무기 없음 | gfx-chars (`chars/weapons.js`) |
| 클립 | `clips/index.json`, `clips/<묶음>.glb` | `tools/animlib/README.md` | 다른 클립 → 절차 자세 (14.6 · 14.7절) | gfx-chars (`animlib.js`) |
| 바닥 질감 | `tex/pitch/<pitchId>.webp` | 1024×1024, 이어 붙는 무늬, sRGB | `pitch.look.ground` 로 그린 캔버스 질감 | gfx-stage |
| 하늘 | `tex/sky/<pitchId>.webp` | 21:9 띠 2048×878, sRGB, 알파 선택 (알파 자리는 셰이더 하늘). 가로 = 앞쪽 180°(뒤쪽은 거울로 이어 이음매 없음), 지평선은 아래에서 32%(`look.skyBand.horizonV`), 위 18% 는 그라데이션으로 녹는다. 읽는 코드 `stage/sky.js` `loadBand` (예전의 2048×1024 등장방형은 쓰지 않는다 — FABLE_PLAN 3장의 21:9 원통 띠) | `pitch.look.sky` 의 그라데이션 셰이더 | gfx-stage |
| 관중 그림 | `tex/crowd/fans.webp` | 1536×1024 RGBA, 몸짓 21 칸 · 얼굴 26 가지(네 방향) · 천 4 칸의 채색 그림(칸의 자리는 `stage/crowdatlas.js`). 기준판은 `tools/crowd/` 가 만든다. 그림 메모리 8 MB | 단색 실루엣 | gfx-stage (`stage/crowd.js` 가 읽음) |
| 관중석 무늬 | `tex/stands/<id>.webp` 여덟 · `ads_led.webp` `ads_cloth.webp` | 열두 칸짜리 무늬 띠(바닥 · 의자 · 난간 · 벽 · 지붕 …)와 둘레 광고판 그림 | 정점 색 | gfx-stage (`stage/stands.js` · `boards.js`) |
| 이펙트 질감 | `tex/fx/<name>.webp` — `spark` `flare` `smoke` `ring` `streak` `crack` `glyph_<element>` | 256–512 정사각, 흑백 + 알파 | 캔버스에 그린 것 (gfx-fx 가 가진 그리기 함수 — 파일을 읽는 코드 아직 없음, `particles.js` · `impacts.js` 의 정지 질감 단계, fx 쪽) | gfx-fx |
| 붓 획 질감 (새) | `tex/fx/brush_1.webp` `brush_2.webp` `brush_3.webp` | 1024 이하 투명 먹 붓 획, 80 KB 이하 (FABLE_PLAN 3.3 "붓 획 3") — 의성어 · 콤보 띠의 먹 번짐 판, 컷인 띠 | 없음 (CSS · 캔버스 그대로 — 읽는 코드 아직 없음, 5.1-7 컷인 겹 · 콤보 띠 단계, HUD · 컷인 쪽) | gfx-fx · ui |
| 이펙트 플립북 (새) | `tex/fx/<name>_sheet.webp`, 목록 `tex/fx/flipbooks.json` | 한 장 아틀라스 cols×rows 칸(기본 칸 256, 2048 이하, 200 KB 이하), 칸은 왼쪽 위부터 오른쪽 · 아래로. 목록 항목 `{ file, cols, rows, frames, fps, frame:[w,h], additive, blend, loop }` (+ 고를 것 `size` m · `orient:"ground"` · `tint` · `alpha` · `life` · `grow` · `psize` · `occlude`) — additive 면 검은 바탕을 미리 곱한 더하기(검정 = 안 보임). 읽는 이름: `<원소>_burst`(없으면 `burst`) · `imp_<임팩트>` 는 필살기 임팩트에 덧얹는 그림판(이름 하나 = 그리기 하나, 뜬 동안만), `hit_spark` · `dust` · `smoke` · `splash` · `debris` 는 빛 · 먼지 풀의 입자 칸(그리기 늘지 않음). 읽는 코드 `src/gfx/fx/flipbook.js` (impacts.js · particles.js 가 부름, 경기 시작 첫 프레임에 그 경기 필살기의 그림을 미리 받음). `tools/pipeline/img_finish.py flipbook` 이 GIF 에서 만들고 항목을 넣는다(위의 읽는 이름만 받고, 다시 묶어도 손으로 맞춘 값은 남긴다), 대역은 `fx_standin.py` (형식 · 이름 `tools/pipeline/README.md`) | 목록 · 그 이름이 없으면 지금의 입자 그대로 | gfx-fx |
| UI 그림 | `ui/<name>.webp` — `bg_title` `trophy` `emblem_<teamId>` `emblem_<teamId>_s` `icon_<element>` | 크기 · 예산은 `tools/pipeline/asset_specs.json` | 팀 색과 글자로 그린 표식 | ui |
| 메뉴 그림 | `ui/menu/` — `key_<바탕>` 여덟 · `night_<teamId>` 아홉 · `big/<heroId>` 열셋 · `duo/<heroId>` 마흔 · `gray/<heroId>` 여섯 · `logo` `ball` | 굽는 도구와 크기는 `tools/pipeline/ui/README.md` | 어두운 바탕, `cutins/` 의 그림 (`docs/UI_KIT.md` 6장) | ui |
| 경기장 그림 | `ui/pitch_<pitchId>.webp` · `pitch_<pitchId>_s.webp` | 큰 것은 1280×720, 작은 것은 고르는 띠와 레이더 옆에 쓴다 | 어두운 바탕 | ui |
| 효과음 | `audio/sfx/<name>.mp3` | 44.1 kHz 모노, 2초 이하 | 합성음 (13.6절) | audio |
| 음악 | `audio/music/<id>.mp3` — `menu` `match_a` `match_b` `match_c` `match_d` `golden` `victory` `defeat`, 동네의 트로트 `town` `town_b`. 응원가의 파일 셋은 시험판 8 에서 지웠다: 아무도 부르지 않았다 (13.7절) | 스테레오, 순환점 = 파일 끝 (`victory` `defeat` 는 한 번). 경기는 끝난 뒤의 곡만 받는다: `victory` `defeat`, 동네와 지역은 `town`. `match_*` 와 `golden` 은 경기에 나오지 않고 소리 시험 화면(`audiolab`)만 쓴다 | 합성 순서기 (13.6절) | audio |
| 배경음 | `audio/amb/<id>.mp3` — `pitch.ambience` 의 값 (`stadium` `village` `waves` `space` `wind_cold` `lava` `court` `desert_wind`) | 스테레오, 순환 | 걸러 낸 잡음 합성 | audio |
| 음성 | `audio/voice/<heroId>_<shout\|goal\|hit>.mp3` | 모노, 1.5초 이하 | `hero.voice` 로 정한 합성 기합 | audio |
| 필살기 이름 외침 | `audio/voice/sp_<specialId>.mp3` (그 경기 영웅들의 필살기만 받는다) | 모노, 2초 이하 (이미 읽음: `src/audio/index.js` 받기 · `voice.js`) | `<heroId>_shout` → 필살기 이름의 합성 기합 | audio |
| 해설 | `audio/voice/ann_<key>.mp3` — `voice.js` 의 `ANNOUNCER_KEYS` 16개, 묶음 `pack/voice_ann.mp3` | 모노 (`files.js` 받기 · `voice.js`) | 말소리 합성 (`babble`) | audio |
| 응원석 · 이웃 · 선수의 부름 | `audio/stands/<name>.mp3` 의 이름으로 부르고 파일은 묶음뿐이다: `pack/town` `town_more` `calls` `region` `pa` `crowd_s` `crowd_m` `crowd_l` `support` | 모노 40·48 kbps, 첫 박은 0.1초 자리 (13.7절). 원본은 `tools/audio/src/stands/<묶음>/`, 글은 `tools/audio/src/lines.json` | 합성 관중 (`crowd.js` · `crowd_few.js`) | audio |
| 글꼴 | `fonts/cut-black.woff2`(제목 · 숫자) · `fonts/cut-text.woff2`(나머지) — `css/fonts.css` 가 부른다. `fonts/cut-*-more.woff2` 는 사람이 지은 이름의 드문 음절(`src/ui/rarefont.js` 가 필요할 때만) | Wanted Sans(SIL OFL 1.1) 부분 집합. 글이 늘어 음절이 모자라면 `tools/pipeline/menu_fonts.py` 로 다시 굽는다 | CSS 변수 `--font-title` `--font-ui` `--font-body` 의 뒤쪽 시스템 글꼴 | ui |
| 붓글씨 글꼴 | `fonts/brush.woff2`, 라이선스 `fonts/LICENSE-east-sea-dokdo.txt` | East Sea Dokdo(SIL OFL 1.1) 부분 집합, 100 KB 이하: 데이터 · `text.js` 의 이름 · 외침 · 의성어 · 대사에 쓰는 글자 + 자주 쓰는 한글 200자. 이름이 바뀌면 `tools/pipeline/brush_font.mjs` 로 다시 만든다 | `--font-title` (CSS 글꼴 목록의 뒤쪽 — 부르는 코드 아직 없음: 5.1-10 의 `css/fonts.css` `@font-face` + 경기 받기, ui css · HUD 쪽) | ui · gfx-fx (컷인 · 콤보 · 의성어) |

- 이름은 **데이터의 id 그대로**다(`roster.json` 의 `heroes[].id` · `teams[].id` · `summons[].id`, `pitches.js` 의 `id`). 소문자 · 숫자 · 밑줄만 쓴다. 그림은 WebP, 소리는 MP3 만 받는다(iOS Safari 까지 한 가지로 된다).
- 영웅 GLB 에 든 클립(리깅할 때 딸려 온 한 개)은 **쓰지 않는다.** 동작은 모두 공용 클립 묶음에서 온다.
- 받은 파일을 이 표의 열쇠로 다듬는 도구(크기 · 예산 · 알파 · 크기 맞추기 · 순환)는 `tools/pipeline/README.md` 의 "페이블 받은 함 → 게임": 영웅 `run_team.mjs`, 그림 `img_finish.py`, 소리 `audio_finish.py`. 규격의 한 곳은 `tools/pipeline/asset_specs.json` 이다.
- 지금 파일을 읽는 열쇠: 영웅 모델 · 초상 · 컷인(`<heroId>` · `_ult`) · 소품 · 공 · 클립 · 바닥 · 하늘 띠 · 관중 카드 · 플립북 · 소리 전부(효과음 · 음악 · 배경음 · 음성 · `sp_` · `ann_`) · 글꼴(`fonts.css` 의 것). 표에서 "읽는 코드 아직 없음" 인 열쇠(`ui/*` 전부, `portraits/<id>_full`, `cutins/<specialId>`, `tex/fx/<name>` 정지 질감 · `brush_*`, `props/weapon_*`, `fonts/brush.woff2`)는 파일을 넣어도 아직 바뀌지 않는다 — 괄호 안의 FABLE_PLAN 5.1 단계가 읽는 곳을 더한다.

**`assets/manifest.json`** — 있는 파일의 목록. 없는 파일을 찔러 보느라 404 가 쏟아지는 것을 막는다.

```json
{ "v": 1, "files": { "heroes/yi_sunsin.glb": 450576, "props/goal.glb": 23104, "clips/index.json": 48600 } }
```

- 열쇠는 `assets/` 아래 상대 경로(슬래시), 값은 바이트 수. `manifest.json` 자신은 넣지 않는다.
- `node tools/manifest.mjs` 가 `assets/` 를 훑어 쓴다(13.1절의 표에 없는 폴더도 다 넣는다). `tools/serve.mjs` 는 디스크의 파일을 무시하고 **요청 때마다 새로 만들어** 준다 — 개발 중에는 파일을 넣기만 하면 된다. 정적 호스팅에 올릴 때는 `manifest.mjs` 를 한 번 돌린다.
- `ctx.assets.init()` 이 받는다. 받지 못하면 "모름" 모드다: `has()` 가 `null` 을 주고, 받는 쪽은 한 번 받아 본 뒤 실패를 `missing` 에 적는다(11.7절). 이때 브라우저가 찍는 404 줄은 `console.error` 가 아니므로 검사에 걸리지 않는다.
- `progress.total` 은 `load()` 들이 실제로 부른 받기의 수다. 로딩 화면은 `done / total` 을 그린다.

**끊기고 매달린 받기** (`src/core/assets.js` · `src/core/retry.js`)

- 파일 하나를 세 번까지 받는다(0.5초, 2초 쉬고). 없다는 대답(4xx)은 그 자리에서 `missing` 에 적고 다시 묻지 않는다. 408 과 429 는 끊긴 것으로 본다.
- 받는 파일이 있는데 15초 동안 한 조각도 오지 않으면 매달린 것을 끊고 다시 받는다(파일마다 두 번까지). 느려도 오고 있는 파일은 끊지 않는다.
- 세 번에 못 받은 파일은 `null` 이고 `ctx.assets.givenUp` 이 하나 오른다. 그 뒤 8초 동안은 한 번씩만 묻는다. 못 받은 것은 4초 뒤에 다시 부르면 다시 받는다.
- 못 받아서 생긴 `null` 을 오래 쥐지 않는다: `gltf.js` 는 실패한 약속을 버리고, `chars.js` 는 대역 인형이 된 영웅을 다음 경기에 다시 짓고, `stage.js` 는 파일이 빠진 채 지은 경기장을 다음 경기에 다시 짓는다. 그래서 한 번 끊긴 것이 그 방문 내내 남지 않는다.
- 뒤에 받는 모듈은 `again(() => import('…'))` 으로 감싼다(0.6초, 2초 쉬고 두 번 더). 새 `import()` 를 더할 때도 감싼다. 미리 받기(`warm`)와 없어도 되는 것은 감싸지 않는다. 스타일시트(`sheets.js`)도 두 번 더 건다.
- 증명: `node tools/simtest/release_proof.mjs lost blip hang menus`.

### 13.2 받기 도우미 (`src/gfx/gltf.js`)

three 가 필요한 받기는 모두 이 파일을 거친다. 담당은 gfx-stage, 쓰는 쪽은 gfx-stage · gfx-chars · gfx-fx.

```js
export function initGltf(ctx)                      // boot 가 Stage 를 만든 직후 한 번. ctx.assets 와 renderer 를 잡는다
export async function loadGLB(path)                // → { scene, animations } | null.   path 는 assets/ 아래 상대 경로
export async function loadTexture(path, opts)      // → THREE.Texture | null.  opts = { srgb: true, repeat: false, flipY: false, mips: true, aniso: 4 }
export function canvasTexture(w, h, draw, opts)    // → THREE.CanvasTexture.  draw(ctx2d, w, h). 대역 질감을 그리는 공용 도우미. opts 는 loadTexture 와 같다
export function disposeObject(obj)                 // obj 아래의 geometry · material · texture 를 치운다. 캐시가 나눠 준 것은 참조 수가 0 이 될 때
```

- `loadGLB` 는 `ctx.assets.buffer(path)` 로 받은 것을 `GLTFLoader.parseAsync` 로 푼다. 없으면 `null`, **풀다가 실패해도 `null`** (`__hk.warnings` 에 까닭을 적는다). 같은 경로는 한 번만 풀고, 부를 때마다 `scene` 의 **복제**를 준다(스킨이 있으면 `SkeletonUtils.clone`, 없으면 `clone(true)`). geometry · material · texture 는 복제끼리 나눠 쓴다 — 받은 쪽이 재질을 바꾸려면 먼저 `material.clone()` 한다.
- 벤더에 DRACO · KTX2 · Meshopt 디코더가 없다. GLB 는 `KHR_mesh_quantization` 과 `EXT_texture_webp` 까지만 쓴다(three 가 그대로 읽는다). 그 밖의 확장이 `extensionsRequired` 에 있으면 `null` 을 주고 경고한다.
- GLB 안의 그림은 three 가 `blob:` 주소로 풀기 때문에 CSP 의 `img-src` · `connect-src` 에 `blob:` 이 있어야 한다(16.4절의 머리말에 들어 있다).
- `loadTexture` 는 `ctx.assets.image(path)` 로 받아 `Texture` 를 만든다. `srgb` 면 `colorSpace = SRGBColorSpace`. `aniso` 는 `renderer.capabilities.getMaxAnisotropy()` 로 자른다.
- 좌표 약속(모든 GLB): 미터, +Y 위. 영웅은 +Z 를 보고 발밑이 원점. 소품은 목록의 `anchor` 가 `'ground-centre'` 면 바닥 가운데, `'centre'` 면 중심이 원점이다.

### 13.3 영웅 모델과 대역 인형 (`src/gfx/chars/actor.js` · `placeholder.js`)

**영웅 GLB 의 규격** (`tools/pipeline/lib/pack.mjs` 가 만든다. 시범: `heroes/yi_sunsin.glb`, 450 KB):

| 항목 | 값 |
|---|---|
| 구성 | 스킨 메시 1개 + `Armature` 노드(크기 0.01) 아래 관절 24개. 재질 1개(`body`, `baseColorTexture` WebP 1024², 금속 0, 거칠기 0.9) |
| 뼈 이름 | Meshy 규칙: `Hips` `Spine02` `Spine01` `Spine` `neck` `Head` (`head_end` `headfront`) `LeftShoulder` `LeftArm` `LeftForeArm` `LeftHand` `LeftUpLeg` `LeftLeg` `LeftFoot` `LeftToeBase` + `Right…` (15.2절) |
| 크기 · 자세 | 서 있는 높이 **1.8 m**(모든 영웅이 같다), 발밑 y = 0, +Z 를 본다, 쉬는 자세는 A 자세 |
| 삼각형 | 15,000 이하 (시범 13,940) |
| 확장 | `KHR_mesh_quantization`, `EXT_texture_webp` 만 |

읽은 뒤 배우를 만드는 순서(`actor.js`):

1. `loadGLB('heroes/' + heroId + '.glb')`. `null` 이면 대역 인형으로 간다.
2. 검사: 스킨 메시가 있고, 15.2절의 정규 뼈 가운데 **필수 뼈** — `hips` `spine` `head` `armL` `forearmL` `armR` `forearmR` `uplegL` `legL` `footL` `uplegR` `legR` `footR`, 그리고 `spine2` 나 `spine1` 중 하나 — 가 모두 있어야 한다. 하나라도 없으면 경고하고 대역 인형으로 간다. 나머지 정규 뼈(`neck` `shoulderL/R` `handL/R` `toeL/R`)는 없어도 된다(그 뼈의 트랙만 빠진다).
3. 재질을 게임용으로 바꾼다: 받은 `baseColorTexture` 를 그대로 쓰는 `MeshStandardMaterial`(금속 0, 거칠기 0.85) 하나에 림라이트 · 번쩍임 · 색조 · 투명도를 얹는다(`outline.js` — `onBeforeCompile` 로 덧붙이며, 얹는 유니폼은 `uRim` `uRimColor` `uFlash` `uFlashColor` `uTint` `uTintAmount` `uGhost`). `skinnedMesh.frustumCulled = false` (뼈가 움직여 경계 상자가 틀어진다). `castShadow` 는 `ctx.quality.shadows` 를 따른다.
4. `root`(빈 `Group`) 아래에 모델을 넣고 `root.scale.setScalar(hero.height / 1.8)`.
5. 팀 구분: 영웅의 옷 색은 바꾸지 않는다. 팀은 발밑 고리 · 머리 위 표시 · 이름표의 `team.colors.primary` 로 구분한다(같은 영웅이 양 팀에 있어도 구분된다).

**대역 인형 (`placeholder.js`)** — 영웅 GLB 가 없을 때의 몸. 진짜 영웅과 **같은 뼈 이름 · 같은 A 자세 · 같은 크기**라서 애니메이터 · 이펙트 · 카메라가 둘을 구별하지 않는다.

```js
export function buildPlaceholder(hero, colors, slotRole)   // → { scene, skinned: SkinnedMesh, bones: Map<정규 이름, Bone> }.  scene 의 로컬 공간 = 모델 공간
```

- 뼈대: 언제나 아래 **내장 관절 표**로 만든다(공용 클립 묶음의 기준 뼈대를 좌우 대칭으로 다듬은 값이다. 클립 파일에 기대지 않으므로 에셋이 하나도 없어도 선다). 뼈 이름은 Meshy 이름, 쉬는 회전은 전부 단위 회전(뼈의 로컬 축 = 모델 축 — 그래서 15.3절의 되돌리기 식이 `L = D` 로 줄어든다), 뼈의 `position` 은 표의 모델 공간 좌표에서 부모의 좌표를 뺀 값이다. `Armature` 같은 크기 노드는 두지 않는다. 뼈를 다 만든 뒤 `updateMatrixWorld(true)` 하고 `new Skeleton(bones)` 로 묶는다(역바인드 행렬은 three 가 지금 자세에서 계산한다).

| 뼈 (부모) | 모델 공간 위치 x, y, z (m) — 왼쪽이 +x. 오른쪽 뼈는 x 의 부호만 바꾼다 |
|---|---|
| `Hips` (—) | 0, 1.050, 0 |
| `Spine02` (Hips) | 0, 1.167, 0 |
| `Spine01` (Spine02) | 0, 1.283, 0 |
| `Spine` (Spine01) | 0, 1.403, 0 |
| `neck` (Spine) | 0, 1.483, 0 |
| `Head` (neck) | 0, 1.555, 0 — 머리 꼭대기 1.786 |
| `LeftShoulder` (Spine) | 0.040, 1.447, 0 |
| `LeftArm` (LeftShoulder) | 0.196, 1.447, −0.043 |
| `LeftForeArm` (LeftArm) | 0.336, 1.271, −0.047 |
| `LeftHand` (LeftForeArm) | 0.520, 1.113, 0.044 — 손끝 0.60, 1.03, 0.06 |
| `LeftUpLeg` (Hips) | 0.118, 0.959, 0 |
| `LeftLeg` (LeftUpLeg) | 0.177, 0.595, 0.062 |
| `LeftFoot` (LeftLeg) | 0.235, 0.168, −0.023 |
| `LeftToeBase` (LeftFoot) | 0.275, 0.042, 0.079 — 발끝 0.29, 0.02, 0.17 |

- 몸: 뼈마다 도형 하나를 붙여 **스킨 메시 하나**로 합친다(`BufferGeometryUtils.mergeGeometries`, 각 도형의 모든 꼭짓점은 그 뼈에 가중치 1). 드로 콜 1, 삼각형 1,200 이하. 몸통 = 위가 넓은 상자(spine–spine2), 골반 = 상자, 머리 = 구(반지름 0.115) + 투구 모양 반구, 팔다리 = 양 끝이 둥근 기둥(위팔 반지름 0.05, 아래팔 0.042, 허벅지 0.075, 정강이 0.055), 손 = 작은 상자, 발 = 앞으로 긴 상자. 뼈 길이는 자식 뼈까지의 거리다.
- 색(꼭짓점 색): 윗옷 = `colors.primary`, 바지와 소매 끝 = `colors.secondary`, 살 = `#E8B98F`, 신발 = `#22222A`. 골키퍼 칸은 윗옷과 바지 색을 맞바꾼다. 가슴 앞과 등에 영웅 이름의 첫 글자를 `canvasTexture` 로 그린 판(0.22 m)을 붙인다 — 누가 누구인지 읽힌다.
- 체형(`hero.build`): `slim` 은 몸통 · 팔다리 굵기 × 0.88, `normal` × 1, `big` × 1.18 이고 어깨 폭 × 1.08. 키는 진짜 영웅처럼 `root.scale` 로 맞춘다.
- `atkStyle` 표시: `sword` 는 등에 칼집 모양 상자, `heavy` 는 어깨 갑옷 구 둘, `magic` 은 머리 위 고깔, `kick` 은 머리띠, `fist` 는 주먹에 붕대 색 — 도형 하나씩이다(실루엣으로 구별되게).
- 재질과 외곽선 · 림 · 번쩍임은 진짜 영웅과 같은 길을 탄다(3번).
- `Actor.placeholder === true`. `?scene=viewer&ph=1` 은 GLB 가 있어도 대역 인형을 보여 준다.

**클립 묶음이 없을 때**: `lib.init()` 이 실패하면(`clips/index.json` 없음) `Chars` 는 `procanim.js` 만으로 모든 상태를 움직인다(14.7절). 절차 자세는 정규 회전으로 적혀 있어서 대역 인형에도 진짜 영웅 뼈대에도 15.3절의 식으로 똑같이 맞는다.

### 13.4 초상과 컷인 (`src/ui/portrait.js` · `menupics.js` · `cutin_art.js`)

```js
export function drawPortrait(canvas, hero, team, elementColor)   // 그려 낸 초상
export function portraitCanvas(ctx, heroId, size, team)          // → canvas. HUD 와 컷인의 작은 칸
export function heroLook(data, heroId, team)                     // → { hero, team, element, elementColor }
```

- 초상 파일은 `portraits/<heroId>.webp`(512×512)다. 메뉴는 `menupics.js` 와 `stagekit.js` 의 `kit.pic` 으로 받고, HUD 와 컷인은 `cutin_art.js` 로 받는다. 만든 선수(ext)의 얼굴은 사진관(`ctx.portraits`)이 준다.
- 파일이 없으면 `drawPortrait` 가 그린다 — 팀 색 대각선 배경, 원소 색 테두리, 가운데에 이름 첫 글자, 아래 띠에 역할, 체형별 어깨 실루엣. 같은 영웅은 언제나 같은 그림이다(무작위 없음).
- 메뉴의 큰 그림: `ui/menu/big/<heroId>.webp` → 없으면 `cutins/<heroId>.webp`. 두 색조는 `duo/`, 흑백은 `gray/` 다. 얼굴의 자리는 표(`stagekit.js` 의 `ready`)가 알려 주고 `kit.seat` 가 그 자리에 앉힌다.
- 컷인(일반): `cutins/<heroId>.webp` → 없으면 `portraits/<heroId>.webp` 를 크게(얼굴이 화면 오른쪽 1/3 에 오도록 `object-position`) + 뒤에 원소 색 속도선 → 그것도 없으면 `drawCutin`: 원소 색 방사형 속도선 배경, 오른쪽에 `drawPortrait` 와 같은 실루엣을 크게, 왼쪽에 기술 이름 자리. `generated: true`.
- 컷인(궁극기): `cutins/<heroId>_ult.webp` → 일반 컷인의 차례를 그대로 따르되 화면 전체로 깐다.
- 받은 그림은 `heroId` 로 캐시한다. 경기의 `load(info)` 에서 열 명의 초상과 컷인을 미리 받아 둔다(컷인이 뜨는 틱에 디코딩으로 멈칫하지 않게 `image.decode()` 까지).
- 컷인 뒤로 흐르는 빛줄기(`streaks`)는 704×576, 띠의 줄무늬는 512×160 캔버스 한 장씩이고 색이 바뀔 때만 다시 그린다. 그림의 먹 그림자(`inkGhost`)도 받을 때 한 번 굽는다. CSS 의 그라디언트 · 마스크 · 필터로 되돌리면 컷인이 뜰 때마다 끊긴다(17.3절).
- 컷인의 글자(기술 이름 · 대사 · 영웅 이름)는 그림이 아니라 DOM 이다(`css/cutin.css`). 그림에는 글자를 넣지 않는다(`asset` 담당에게: 컷인 그림에 글자 금지).

### 13.5 소품 · 관중석 · 소환물

**배치의 정본은 `assets/props/layouts.json` 이다 (20.11절).** 아래의 맞춤표와 시드 배치는 그 파일이 없거나 그 경기장이 빠졌을 때의 대체다.

**소품 목록.** `props/index.kit.json` · `index.themes1.json` · `index.themes2.json` · `index.backdrops.json` (앞으로 늘면 `index.<이름>.json`) 이 `{ set, props: [{ id, file, tris, size:[x,y,z], theme, desc, anchor, emissive, … }] }` 모양으로 있다. gfx-stage 의 `props.js` 는 manifest 에서 `props/index.*.json` 을 모두 찾아 읽고 `id → 항목` 표를 만든다. `file` 은 목록마다 적는 법이 다르므로(`assets/props/goal.glb` / `goal.glb`) **마지막 조각만 떼어** `props/<그것>` 으로 읽는다. 목록이 하나도 없으면 manifest 의 `props/*.glb` 이름만으로 표를 만든다(크기는 받은 뒤 경계 상자에서).

**공통 시설(kit)** — 모든 경기장:

| id | 놓는 자리 | 없을 때 |
|---|---|---|
| `goal` | 골라인 가운데 둘(x = ±22). 입구가 경기장 안쪽을 보게 돌린다. 그물은 Stage 가 만든다 | 흰 원기둥 셋(기둥 둘 + 가로대, 굵기 0.12) |
| `fence` | 판의 앞면이 충돌 면(z = ±14, 골문 밖의 x = ±22)에 오도록 터치라인과 골라인(골문 폭 제외)을 따라 이어 붙인다 — 자리는 20.1절. `pitch.look.propsTheme` 에 따라 색만 바꾼다 | 높이 1.0 m(`field.fenceHeight`)의 얇은 상자 띠 |
| `cornerflag` | 네 모서리 | 가는 원기둥 + 삼각 판 |
| `stands_kit` | 소품으로 놓지 않는다. `stands.js` 가 이 GLB 한 벌의 부품을 `standplans.js` 의 배치대로 이어 붙여 관중석을 짓는다 (20.18절). 옛 `stand` `stand_upper` `stand_corner` `crowd_a/b/c` `scoreboard` `dugout` 은 지웠다 | 관중석과 관중이 없는 경기장 |
| `floodlight` | 네 귀퉁이 바깥. 밤 · 저녁 하늘이거나 `look.props` 에 조명 이름이 있을 때 | 긴 원기둥 + 빛나는 상자 |
| `trophy` | 우승 화면과 `fulltime` 의 우승팀 앞 | 금색 원뿔 + 구 |

**테마 소품.** `pitch.look.props` 의 이름은 설계 쪽 이름이고 GLB 의 id 와 다르다. `props.js` 는 이름 하나를 다음 차례로 푼다: ① 아래 **맞춤표** → ② `<pitchId>_<이름>` → ③ `<이름>` → ④ 도형 대역. 그리고 `look.props` 가 가리키지 않았더라도 목록에서 `theme === pitch.id` 인 소품은 **모두** 배경에 쓴다(덤).

| 경기장 | `look.props` 의 이름 → GLB id (여럿이면 번갈아) | 덤으로 놓는 것 | 도형 대역으로 남는 것 |
|---|---|---|---|
| `grass` | `floodlight` → `floodlight` · 나머지(관중석 · 깃발 · 벤치 · 전광판)는 `stands.js` 가 짓는다 | `grass_tree_a` `grass_tree_b` `grass_bush` `grass_hill` `grass_gate` | — |
| `dirt` | `wood_fence` → `dirt_wall` · `thatched_house` → `dirt_choga` · `big_tree` → `dirt_tree_autumn` · `guardian_post` → `dirt_jangseung` · `drum_stand` → `palace_drum` | `dirt_giwa_gate` `dirt_lantern_post` `dirt_onggi` | `market_stall` (천막 지붕 + 상자) · `straw_bale` (누운 원기둥) |
| `beach` | `pine_tree` → `beach_palm_a` `beach_palm_b` · `lighthouse` → `beach_lighthouse` · `fishing_boat` → `beach_boat` · `parasol` → `beach_parasol` · `rock_pile` → `beach_rock` | `beach_hut` | `net_rack` (막대 틀 + 그물 판) · `sea_plane` (소품이 아니다 — +Z 밖의 물 평면을 `sky.js` 가 만든다) |
| `moon` | `crater_rim` → `moon_crater` · `dome_habitat` → `moon_dome` · `antenna_dish` → `moon_antenna` · `rover` → `moon_lander` · `light_pylon` → `floodlight` · `boulder` → `moon_rock_a` `moon_rock_b` | `moon_earth` (하늘에. `look.sky.earth.dir` 방향 먼 곳) | `solar_panel` (기울인 판 + 기둥) |
| `ice` | `snow_pine` → `ice_pine_a` `ice_pine_b` · `ice_hut` → `ice_igloo` · `bonfire_barrel` → `ice_lamp` · `snow_mountain` → `ice_mountain` | `ice_snowman` `ice_spikes` | `snow_bank` (납작한 반구) · `sled` (상자 + 날 둘) |
| `volcano` | `lava_river` → `volcano_lava_pool` · `basalt_column` → `volcano_spire_a` `volcano_spire_b` · `vent_cone` → `volcano_vent` · `crater_wall` → `volcano_cone` | — | `ember_rock` (빛나는 이십면체) · `chain_bridge` (판 줄 + 가는 원기둥) |
| `palace` | `throne_hall` → `palace_hall` · `gate_pavilion` → `palace_corridor` · `stone_lantern` → `palace_stone_lantern` · `silk_lantern_row` → `palace_banner` · `court_drum` → `palace_drum` · `pine_old` → `palace_pine` | `palace_haetae` | `stone_stair` (계단 상자 셋) |
| `desert` | `broken_column` → `desert_ruin_columns` · `obelisk` → `desert_obelisk` · `pyramid_far` → `desert_pyramid` `desert_pyramid_small` · `lion_statue` → `desert_statue` · `palm_tree` → `desert_palm` | `desert_dune` | `cloth_awning` (기둥 넷 + 처진 천 판) · `wind_flag` (긴 깃대 + 깃발 판) |

- 맞춤표는 `src/gfx/stage/props.js` 의 `PROP_ALIAS` 상수다. 새 GLB 가 `<pitchId>_<이름>` 으로 들어오면 표를 고치지 않아도 ②에서 잡힌다.
- **놓는 규칙**: 경기장 안(|x| ≤ 22, |z| ≤ 14)과 그 둘레 3 m 에는 테마 소품을 놓지 않는다. 카메라 쪽(+Z)은 z ≥ 19 에 높이 2.5 m 이하의 것만, 맞은편(−Z)과 양 끝에는 크기 순으로 멀리(큰 건물 z ≤ −26, 나무 · 기둥 −18 … −24). 자리는 `makeRng(hashSeed('props:' + pitch.id))` 로 뽑아 **경기장마다 언제나 같다**(경기 시드와 무관 — 스크린샷이 흔들리지 않는다). 배경이라 판정이 없다.
- **판정이 있는 붙박이**는 해저드의 자리를 그대로 쓴다: `bumper` 의 `items[]` 자리에 `hazard.prop`(`stone_lantern`)을, `vent` 의 `vents[]` 자리에 `volcano_vent` 를(없으면 낮은 원뿔대), `tide` 의 `zone` 에 젖은 띠를 놓는다(`stage/hazards.js`).
- 같은 GLB 를 여러 번 놓을 때는 `InstancedMesh` 로 묶는다(17.2절의 드로 콜 예산).
- 도형 대역의 색은 `pitch.look.ground.outer` 와 `look.lightColor` 에서 뽑아 그 경기장에 어울리게 한다. `emissive: true` 인 소품의 빛나는 부분은 HDR 색(1 초과)으로 그려 블룸에 걸리게 한다.

**소환물 (`src/gfx/fx/summons.js`).** `props/<summonId>.glb` 를 쓰고, 없으면 아래 도형 대역을 쓴다. 대역도 진짜와 같은 크기 · 같은 원점(바닥 가운데, 앞 = +Z)이라 연출 코드가 구별하지 않는다. 색은 그 필살기의 `fx.color` · `fx.color2`, 빛나는 부분은 HDR.

| `summonId` | 대역 도형 (가로 × 높이 × 길이 m) |
|---|---|
| `turtle_ship` | (대역) `src/gfx/fx/ship.js` 가 따로 짓는다(경기와 함께 받는 파일): 뾰족한 배 바닥 + 못이 박힌 둥근 지붕 + 뱃머리의 금빛 용머리 + 붉은 노와 깃발. 첫 틱부터 배로 보인다 (20.17절) |
| `oar_sword` | 납작한 긴 상자 0.9 × 0.25 × 9 + 둥근 손잡이, 가장자리 발광 |
| `dragon_blade` | 원기둥 자루 5.5 + 초승달 판 날 2.5 × 1.1 (전체 8) |
| `grand_cannon` | 원뿔대 포신(길이 3.2) + 원통 바퀴 둘(지름 1.5), 포구 발광 |
| `sword_in_stone` | 이십면체 바위(지름 2.4, 높이 1.6) + 십자 모양 칼(길이 3) |
| `legion_eagle` | 가는 원기둥 4.5 + 꼭대기에 날개 판 둘(폭 1.4) + 네모 깃발 |
| `gordian_knot` | 토러스 매듭 셋을 겹친 덩어리(지름 2.2) |
| `ramesses_colossus` | 앉은 사람 모양 상자 쌓기 3.5 × 8 × 3 + 뒤 벽 판 |
| `great_wall` | 상자 벽 7 × 3.2 × 1.4 + 성가퀴 상자 줄 + 망루 상자(높이 4.6) |
| `great_pyramid` | 사각뿔(밑변 6.5, 높이 4.2), 반투명 면 + 발광 꼭대기 |
| `trojan_horse` | 원통 몸통 + 상자 목 · 머리 + 원기둥 다리 넷 + 바퀴 넷 (3.6 길이, 4.2 높이) |
| `war_horse` | 상자 몸통 2.5 길이 + 목 · 머리 상자 + 다리 넷(어깨 높이 1.7) |
| `war_chariot` | 반원통 수레 칸 + 바퀴 둘(지름 1.1) + 끌채(3.4 × 1.5 × 1.8) + 발광 판 말 둘 |
| `ornithopter` | 삼각 판 날개 둘(폭 5) + 가운데 막대 틀(길이 2.8) |

### 13.6 소리의 이름과 합성 대역 (`src/audio/sfx.js`)

**소리 파일 (2026-12-23)** — 파일의 코드는 `src/audio/files.js` 한 곳에 있고 타이틀이 뜬 뒤(`data-hk` 가 `loading` 을 벗어난 뒤)에만 받는다. 타이틀 예산에는 들어가지 않는다.

- **경기에는 노래가 없다 (2026-12-25)**: 경기가 열리면 끝날 때까지 어떤 노래도 배경 음악도 나오지 않는다. 모든 방식 · 연장 · 골든골 · 하프타임 · 골 다시보기 · 관전이 같다. 문은 `AudioSys._noSong` 하나다. 닫혀 있으면 `music(id)` 가 어떤 이름이든 `null` 로 바꾼다.
  - 닫힘(`_closeSongs`): bus `'match'` 의 `prepare` · `load`, `begin()`, `resync()`. 화면의 노래는 0.6초에 잦아들고 `begin()` 이 남은 것을 끊으므로 경기의 첫 그림에는 노래가 없다.
  - 열림: 사건 `matchEnd`(승리 · 패배의 곡이 나온다), `end()`, bus `'match'` 의 `end`, 메뉴 장면이 열릴 때. 동네와 지역의 도전 모드는 `matchEnd` 에 열지 않는다. 사람들의 환호가 경기를 끝내고 기록 화면(`'audio:place'`)이 트로트를 부른다.
  - 타이틀의 시연(`cfg.mode === 'demo'`)은 타이틀의 것이라 문이 없다. 타이틀의 노래가 그대로 이어진다.
  - 노래가 하던 일은 이렇게 나눴다. 골든골의 긴장은 심장 박동과 낮은 북(`_heart` — 서포터스의 북이 돌면 그 박에, 아니면 단계마다 빨라진다), 한 골 차 안의 마지막 10초는 시계의 똑딱마다 낮은 북(`_lastBeat`), 마지막 60초는 박자 박수(`_watchLate`). 크기는 `BALANCE.feel.musicFx` 의 `drumDb` `heartbeatDb`.
  - 스팅어(1.2초 이하의 짧은 한 마디)는 효과음이다: `sfx` 버스로 나가고 조는 `STING_KEY`(라장조, 메뉴 곡과 승리 곡의 조)로 정해 두었다. 노래가 울리는 곳에서 나면 그 노래의 조를 따른다.
- 받는 때: 소리의 잠금이 풀린 뒤. 메뉴는 `music/menu` 하나, 경기는 `load(info)` 가 세운 목록을 네 줄로 받는다. 차례는 자주 나는 타격 · 킥 → 그 경기 영웅의 대사 → 나머지. `load` 는 파일을 기다리지 않는다. 받지 못한 파일은 한 번만 적고 합성음으로 계속한다.
- 없거나 아직 안 온 소리는 합성음이다. 파일이 있는 것: 효과음 150개(같은 소리의 여러 녹음 포함), 음악 열, 대한민국과 프랑스 영웅의 대사 40줄, 아나운서 16줄, 응원석과 이웃과 선수의 부름 220개(13.7절). 다른 나라 영웅의 목소리와 경기 곡 B · C · D 는 합성음 그대로다.
- **여러 녹음 (2026-12-25)**: `<이름>.mp3` 옆에 `<이름>_2.mp3` … `_4.mp3` 가 있으면 섞은 주머니에서 하나씩 꺼낸다. 주머니를 새로 채울 때 방금 낸 것은 맨 앞에 오지 않으므로 같은 녹음이 잇달아 나지 않는다(`files.js` `_findVariants` · `_file`). 묶음의 원본 폴더에 파일을 더 넣고 다시 묶으면 코드는 고칠 것이 없다.
- **같은 틱에 겹칠 때 (2026-12-25)**: 센 타격(`heavy` · `counter`)과 같은 틱의 `tackle_*` 는 6 dB 작고 0.04초 늦다. 중간 타격과 태클이 겹치면 `hit_mid` 는 1.5 dB, `tackle_*` 는 4 dB 작다(`matchfx.js` `_stack`). 겹쳐서 중간과 센 타격이 똑같이 커지던 것을 막는다.
- **소리 맥락이 닫히면 (2026-12-25)**: 다음 손짓의 `unlock()` 이 그래프를 새로 짓고(`_drop`) 하던 곡 · 관중 · 응원석을 잇는다(경기 중이면 노래는 되살아나지 않는다). 풀어 둔 소리는 그대로 쓴다.
- 음악 넘기기: 합성 곡이 도는 동안 파일이 오면 다음 반 마디에서 엇갈려 넘긴다. 끝난 뒤의 곡(승리 · 패배, 동네와 지역은 기록 화면의 트로트 하나)은 받아만 두고 경기 막판 40초에 푼다(`_endFiles`, 메모리). 승리 · 패배 곡은 기록 화면이 떠 있는 동안 끝까지 흐르고, 끝나거나 그 화면을 떠나면 그 자리의 노래로 넘어간다(`_jingle` · `_goHome`).
- 파일의 세기: 맞는 소리 · 차는 소리 · 필살기의 터짐은 `FRONT_GAIN` 1.2배. 큰 타격(A · S)이 터지면 울리던 대사가 0.26초 동안 6 dB 물러난다(`Voice.dip`). 필살기 대사는 컷인의 첫 '쿵' 바로 뒤에 시작한다. 휘슬은 0.6배.
- 대사가 나면 bus `'voice:line'` `{ player, heroId, kind, specialId, text, at, end }` 가 나간다. **자막** `src/ui/subtitle.js` + `css/subtitle.css`(`.hk-sub`, 경기 묶음과 함께 받음)가 그동안 이름과 대사를 보인다. 글은 명단의 것(필살기 `quote`, 나머지 `hero.voice`) 그대로다. 설정 `voiceSubtitle` (기본 `true`)로 끈다.
- 시험: `tools/simtest/audio_files_test.mjs`, `tools/simtest/audio_smoke.mjs`('경기에는 노래가 없다': 열여섯 가지 경기를 모든 때와 손짓으로 걸으며 원하는 곡 · 울리는 곡 · 음악 버스에 이어진 소리가 하나라도 있으면 실패), 소리 실험실의 `check()`(목록의 파일을 모두 풀어 NaN · 넘침 · 늦은 첫 소리를 본다). 대사의 높이를 바꾸는 도구는 `tools/pipeline/voice_shift.py`.

`audio.play(name)` 의 이름표다. 이름마다 **합성 조리법이 반드시 있고**, `audio/sfx/<name>.mp3` 가 있으면 그 파일이 이긴다. `names()` 는 이 표 전체를 준다. 모르는 이름의 `play` 는 조용히 `null`.

타격감 표의 소리(`BALANCE.feel.classes[cls].sound`):

| 이름 | 무엇 | 합성의 뼈대 (세 겹: 몸통 + 날 + 꼬리 — GDD 13.2) |
|---|---|---|
| `hit_light` `hit_mid` `hit_heavy` `hit_counter` | 타격 (약 · 중 · 강 · 반격) | 낮은 사인 퍽(90 → 50 Hz) + 짧은 잡음 탁 + (강 이상) 60 Hz 꼬리. `hit_counter` 는 여기에 쇠 울림(1.2 kHz 종) |
| `kick_soft` `kick_hard` `kick_perfect` `kick_volley` `head` `trap` | 공을 참 · 받음 | 가죽 퍽(180 → 70 Hz, 길이 40–90 ms) + 잡음 탁. `kick_perfect` 는 맑은 고음 핑(2.4 kHz), `head` 는 둔한 톡, `trap` 은 작은 툭 |
| `steal` | 탈취 | 짧은 휙 + 탁 |
| `block_thud` `body_fall` | 몸에 맞음 · 쓰러짐 | 낮은 쿵(60 Hz) + 옷 스치는 잡음 |
| `post_clang` `fence` | 골대 · 펜스 | 어긋난 배음의 종(520 · 1,310 · 2,180 Hz, 0.8초) / 철망 떨림(걸러 낸 잡음 0.3초) |
| `bounce_grass` `bounce_dirt` `bounce_sand` `bounce_dust` `bounce_ice` `bounce_rock` `bounce_stone` | 공이 튐 (`bounce` + `_` + `pitch.look.surfaceSound`) | 표면마다 퍽의 높이와 잡음의 색이 다르다. `sand` · `dust` 는 푹, `ice` · `stone` 은 딱 |
| `catch_thump` `parry_slap` | 골키퍼가 잡음 · 쳐냄 | 장갑 퍽 / 찰싹 |
| `whoosh_time` | 절묘한 회피 | 아래로 훑는 필터 잡음 + 낮아지는 음(슬로모션 느낌) |
| `sp_launch_<element>` `sp_hit_<element>` | 필살기 임팩트 · 적중 (`sp_launch` / `sp_hit` + `_` + 원소 열 가지) | 공통 굉음(40 Hz 붐 + 넓은 잡음 폭발) 위에 원소의 색: `fire` 타닥 잡음, `water` 물결 필터, `wind` 높은 휘파람, `earth` 낮은 우르릉, `thunder` 찢는 방전, `light` 맑은 화음, `dark` 거꾸로 부푸는 낮은 음, `ice` 유리 깨짐, `steel` 쇠 종, `spirit` 떨리는 합창 음 |
| `sp_imp_flash` `sp_imp_shock` `sp_imp_crack` `sp_imp_burst` `sp_imp_freeze` | `special{release}` 의 `choreo.impact` (BRIEF 5.1 의 임팩트 다섯) — `sp_launch_<element>` 에 겹친다 | 20.9절의 조리법 |
| `clash` | 격돌 결과 | 두 굉음이 부딪치는 긴 폭발(1.2초) |
| `goal_net` | 골 | 그물 스침 + 낮은 붐 |
| `hazard` | 해저드에 맞음 | 폭발 퍽 |

화면이 이름으로 부르는 소리: `mission.done`(미션을 이룸) · `mission.special`(스페셜 미션이 나왔거나 이룸). `ctx.audio.play('mission.done', { ui: true })` 또는 bus `'ui:sfx'`. 녹음이 있고 합성 조리법도 있다(`sfx_career.js`).

그 밖의 사건의 소리(audio 가 `onEvent` 에서 낸다):

| 이름 | 언제 (사건) |
|---|---|
| `whistle_start` `whistle_goal` `whistle_half` `whistle_full` | `whistle` 의 `kind` (`kickoff` · `drop` → `whistle_start`) |
| `count_tick` `count_zero` `buzzer` | `clock` 의 `count` · `zero` · `buzzer` |
| `swing_light` `swing_heavy` `swing_slide` | `swing` (잽 · 훅 → light, 돌려차기 · 어깨치기 → heavy, 태클 → slide) |
| `whiff` | `whiff` |
| `step_<surface>` | `step` — 조종 선수와 공 가진 선수만, `sprint` 면 조금 크게. 표면 일곱 가지 |
| `cutback` `jump` `land` `land_hard` | `cutback` · `jump` · `land` (`hard` 면 `land_hard`) |
| `dodge` `spin` | `dodge` 의 `kind` (`roll` · `tech` → `dodge`) |
| `combo_3` `combo_5` | `combo` 의 `count` 가 3 · 5 이상이 된 순간 |
| `stun_freeze` `stun_shock` `stun_burn` `stun_dizzy` `stun_break` | `stun` 의 `kind`, `stunEnd` (`broken`) |
| `ki_bar` `ki_full` `ki_spend` `denied` | `gauge` (`bar` 1 · 2 → `ki_bar`, 3 → `ki_full`, `spent` → `ki_spend`), `specialDenied` |
| `cutin_in` `cutin_ult` `sp_windup` | `special` 의 `cutin`(궁극기는 `cutin_ult`) · `windup` |
| `summon_appear` `summon_act` `summon_leave` | `summon` 의 `stage` |
| `clash_start` `clash_mash` `prompt_show` `prompt_perfect` `prompt_good` `prompt_ok` `prompt_miss` | `clash{start}` · `clashMash` · `gkPrompt` |
| `duel` | `duel` |
| `ent_wall` `ent_freeze` `ent_shock` `ent_break` | `entSpawn` 의 `type` (그 밖은 소리 없음), `entEnd` (`broken`) |
| `hazard_warn` `hazard_meteor` `hazard_vent` `hazard_tide` `hazard_gust` `hazard_bumper` | `hazard` 의 `warn`, 그리고 `start` 의 `kind` (`bumper` 는 `hit`) |
| `crowd_cheer` `crowd_ooh` `crowd_gasp` `crowd_boo` | `goal`(홈팀이 넣으면 cheer, 아니면 gasp) · `heavy` 이상의 타격감(`feel.sound.crowdReactFrom`) · 골대 맞음 · — (`look.crowd` 가 거짓이면 내지 않는다) |
| `ui_move` `ui_ok` `ui_back` `ui_start` `ui_error` `ui_switch` | 메뉴(bus `'ui:sfx'`), `switchPlayer` (사람의 전환만) |

- `crowd_*` 는 합성 관중이 설 때만 난다. 녹음된 응원석이 서면(13.7절) `crowd.js` 가 그쪽에 넘기고 스스로는 쉰다.
- 원소 · 표면이 붙는 이름은 `names()` 에 풀어서 넣는다(`sp_launch_fire` … `step_stone`).
- 음성: `special{cutin}` 에 `voice/<heroId>_shout`, `goal` 의 `scorer` 에 `_goal`, `knockdown` 의 `victim` 에 `_hit`. 파일이 없으면 `hero.voice`(roster 의 값)로 높낮이와 길이를 정한 짧은 합성 기합 — 낱말은 말하지 않는다.
- 음악: 파일이 없으면 `music.js` 의 순서기가 낸다. 다섯 음 음계의 16마디 순환, `menu` 느리게 · `match_a…d` 는 빠르기와 음색만 다르게 · `victory` · `defeat` 는 4마디 한 번. `match_*` 와 `golden` 은 소리 시험 화면에만 남아 있다.

### 13.7 응원석: 리그마다의 소리 세계 (`src/audio/stands.js` · `stands_table.js` · `calls.js`)

동네 공터에서는 이웃이 말하고 물병과 장구를 치며, 리그가 올라가면 서포터스가 북과 외치는 구호와 박수로 채운다. 응원가는 어디에도 없다: 경기에는 노래가 없다(소유자, 2026-12-25). 지휘는 `stands.js` 한 곳, 표는 `stands_table.js` 의 `TIERS` 한 곳이다. 소리를 고칠 때는 표의 숫자부터 본다.

경기에는 노래가 없으므로(13.6절) 사람과 아침의 소리와 공이 경기를 채운다. 흥겨운 트로트는 구단 화면과 기록 화면에 있다.

| 열쇠 | 누가 | 방송 | 관중의 바탕 | 구단 화면의 노래 |
|---|---|---|---|---|
| 0 동네 | 이웃 열 명(관중 수만큼만), 떼 소리, 징 · 장구 · 물병 | 확성기를 든 총무 | 아침 새소리와 바람 (`amb` −36 dB) | 트로트 `town` · `town_b` |
| 1 지역 | 이웃 아홉 명, 작은 북, 짧은 떼 함성 | 낡은 장내 스피커 | 웅성거림, 그 뒤에 아침의 소리 | 트로트 |
| 2 직장 | 서포터스의 북 · 구호, 이웃 몇 마디 | 장내 방송 | `crowd_s` | 메뉴 곡 |
| 3 · 4 · 5 프로 | 북 · 구호 여섯 · 골 뒤에는 '한 번 더' 를 두 번 · 원정석의 답 | 장내 방송, 큰 울림 | `crowd_s` → `m` → `l` (관중 수로, `bedSize`) | 메뉴 곡 |
| 6 해외 | 북 네 마디와 박수(`_drumline`, 낱말이 없다), 따라온 이웃 셋 | 큰 울림 | `crowd_l` | 메뉴 곡 |
| hero | 서포터스 (울림 1.8초) | 없음 (아나운서가 말한다) | `crowd_l` | 메뉴 곡 |

**규칙**

- 읽기만 한다. sim 의 사건(`onEvent`)과 상태(`sync`)를 보고, 난수는 제 것이다. 같은 씨앗의 경기라도 이웃의 말은 다를 수 있다.
- 시계는 소리 시계(`ac.currentTime`) 하나다. 일시정지로 소리가 자면 지휘도 자고, 깨면 이어진다. 골 장면의 다시보기는 화면만 되감으므로 새 말을 만들지 않는다.
- **둘이 함께 나지 않는다**: 녹음의 뼈대(`town_go_1` 또는 그 크기의 깔개)가 풀려 있을 때만 `live` 이고, 그동안 합성 관중(`crowd.js` · `crowd_few.js`)은 쉰다. 녹음이 늦으면 합성이 먼저 내고 넘겨준다. 묶음 하나가 없으면 그 소리만 빠진다.
- 말의 규칙: 같은 말은 60초와 열네 마디 뒤에, 한 사람은 7초 뒤에, 말의 시작 사이는 단계마다의 `gap`(가장 짧아도 1.6초, 주고받는 말만 1.0초), 떼로 외치는 '힘내라'(`town_cheer`)도 같은 차례를 기다리고 25초에 한 번, 겹치는 말은 둘까지, 응원석의 소리는 한꺼번에 여덟까지(깔개 · 북 빼고).
- **말의 자리 (2026-12-25)**: 급하지 않은 말은 공과 몸이 부딪는 소리가 0.45초 없고 모은 슛이 없을 때, 앞말이 끝나고 0.4초 뒤에 꺼낸다(`CALM` · `ROOM`). 말이 나는 동안 자잘한 경기 소리의 1 ~ 4 kHz 가 물러선다(`mix.room`, `input.soft`). 강한 타격은 그대로다.
- **강한 타격이 이긴다**: 세기 B 이상이거나 `hit_mid` 인 접촉이 터지면 0.32초 동안 새 말이 없고(`Stands.hold`) 응원석이 물러나며(`mix.give`), 영웅의 외침도 8 dB 물러난다(`voice.dip`). 그 위에서 시작하려던 구호는 다음 마디로 미룬다. 선수의 부름도 같은 문을 쓴다(`Calls.hit`).
- **말이 들리게**: 동네와 지역에서 이웃이 말하는 동안 시작하는 발소리 · 볼 터치 · 트래핑 · 바운드(`HUSH`)는 6 dB 작다(`Stands.under`, `AudioSys.play` 가 묻는다). 끊임없이 나는 이 소리들이 말을 덮기 때문이다. 타격 · 킥 · 패스는 그대로다.
- 큰 순간의 차례: 우리 골 → 0.12초에 떼 소리, 징, 확성기의 "골!", 이웃의 답. 실점은 탄식이고 징이 없다. 슛이 아깝게 빗나가면 0.5초 안에 탄식, 우리 선수가 넘어지면 0.3 ~ 0.9초에 걱정하는 말.
- **끝난 뒤 6초 (2026-12-25)**: 경기 장면은 종료 휘슬 2초 뒤에 닫히지만 끝까지 간 경기의 응원석은 기록 화면 아래에서 6초 더 난다(`_standDown(true)` → `Stands.linger`, 끝 1.6초는 잦아든다). 그동안 화면의 트로트는 8 dB 뒤에 있다. 플레이어가 그 화면을 떠나면 0.35초 만에 멎는다(`_tailPump`). 그만둔 경기에는 여운이 없다.
- 방송은 어느 쪽 구장인지 안다: 홈이면 우리 골에 "골입니다! 우리 팀의 골!", 원정이면 우리 골에 `pa_11`("원정 팀, 골입니다."), 그쪽 골에 `pa_12`. 이웃과 확성기의 총무는 어디서나 우리 편이다.
- 되풀이: 물병 박수는 경기 시간의 25 % 를 넘지 않고(`BOTTLE`), 녹음이 하나나 둘인 떼 소리는 높낮이 ±3.5 % 와 시작 자리를 흔든다(`_shade`). 녹음이 둘뿐인 "오오"는 7.5초에 한 번이다. 골이 나면 울리던 탄식은 곧 끊는다.
- 북은 깔개보다 늦게 올 수 있다: 온 때부터 마디의 줄(`g0`)이 선다(`_drumUp`). 그전의 `_barLine` 은 받은 시각을 그대로 준다.
- **빈틈을 채운다 (2026-12-25)**: 스피커의 노래가 없어진 동네와 지역에서는 사람 소리가 2.6 ~ 4.2초(여섯 명 아래는 3.8 ~ 5.4초) 없으면 하나를 낸다. 열에 넷은 말이고 나머지는 박수 · 물병 · 장구 · 웅성거림이라, 1분에 말하는 줄 수는 늘지 않는다. 물병과 장구는 저희끼리의 박(126 bpm, `_beat`)을 탄다. 아무것도 나지 않는 틈은 가장 길어도 2초 안이다.
- 자리: 이웃마다 관중석의 왼쪽과 오른쪽에 자리가 있고(`venues.js` 의 `sound.who`, 없으면 기본 자리) 카메라가 보는 곳에 따라 좌우가 움직인다. 확성기의 자리는 `sound.speaker`.
- 박자: 북 · 구호는 `g0`(첫 마디의 시각)에서 두 초마다 마디가 온다. 파일의 첫 박은 모두 0.1초 자리에 있으므로 마디보다 0.1초 앞에 건다.
- 버스: 응원석 · 방송 · 이웃은 `crowd`, 선수의 부름은 `voice`, 호루라기와 스팅어는 `sfx`, `music` 은 경기 밖의 노래만. 네 음량 막대의 뜻이 그대로다. 설정 `crowdVoice`('응원 목소리', 기본 켬)를 끄면 낱말이 든 소리(이웃 · 방송 · 구호)가 나지 않고 떼 함성 · 북 · 박수는 남는다. 구호의 자리는 북 네 마디와 박수가 채운다.

**트로트** — 경기에는 나오지 않는다. 도전 모드의 화면(`src/ui/career.js` 가 bus `'audio:place'` `{ place, tier, result }` 를 낸다)은 동네와 지역에서 곡 전체를 스테레오로 튼다: 허브 `town`, 상점과 이긴 날 `town_b`. 둘째 곡은 첫 경기 뒤의 구단 화면이 6초 동안 조용하면 그때 받는다(`_secondSong`). 아직 받지 못한 첫 승리에는 `town` 을 후렴부터 튼다. 화면의 두 곡은 24,000 Hz 로 푼다(파일에 12 kHz 위의 소리가 없고 메모리는 26 MB 에서 14 MB 로 준다).

**받기** — 동네의 첫 경기는 `sfx_play` `town` `calls` 묶음과 `music/town` 을 받고, `town_more` 는 맨 뒤다. 도전 모드에서 필살기를 든 선수가 없는 경기(레벨 5 앞)는 `sfx_special` 을 받지 않는다(`ONLY_SPECIAL` — 그 안의 `stun_*` 는 합성음). `music/town` 은 끝난 뒤의 기록 화면에 쓸 것이라 바이트만 받아 두었다가 막판에 푼다. 쓰지 않는 `victory` `defeat` 와 위 리그의 묶음은 받지 않고, `golden` 과 `match_*` 는 어느 경기도 받지 않는다. `support` 묶음 안의 `chant_*`(응원가의 토막)는 어느 경기도 풀지 않는다. `crowd_*` `support` `voice_ann` 는 그 단계나 영웅 경기를 처음 할 때만 온다. 응원석의 묶음은 낮은 표본율로 푼다(말 32,000, 관중 24,000 Hz): 파일에 그 위의 소리가 거의 없고 메모리는 절반이다. 타격음은 제 표본율 그대로다. 자르기는 열두 개마다 쉬어 화면이 끊기지 않는다. 끝난 뒤의 여운까지 지나면 `town_more` 의 푼 소리는 놓는다(`_dropLate`): 구단 화면의 스테레오 트로트와 함께 두면 메모리가 넘친다.

**선수의 부름** (`calls.js`, 도전 모드만) — 우리 팀의 "여기!" · "패스!" · "뒤에 붙었어!" 와 골키퍼의 "내 공이야!", 두 팀의 신음. 우리 필드 선수들에게 남자 목소리 셋을 차례로 나누고(여자 선수는 넷째) 한 경기 동안 한 선수는 늘 같은 목소리다. 낱말이 든 부름은 6초에 하나(급한 `뒤에` · 골키퍼 · 골은 3초), 같은 녹음은 30초에 한 번, 센 타격 뒤 0.32초와 이웃의 말 위에는 시작하지 않는다. "앞으로!" 는 공을 빼앗고 0.55초 뒤, 앞 7 m 가 비었을 때만.

**새 단계나 새 말을 넣을 때**: 원본을 `tools/audio/src/stands/<묶음>/` 에, 글을 `lines.json` 에 넣고 `node tools/audio/pack.mjs` → `node tools/manifest.mjs`, 그리고 `stands_table.js` 의 `SAY` 나 `TIERS`. 시험 `tools/simtest/audio_files_test.mjs` 가 열 가지 경우를 한 판씩 돌며 위 규칙을 모두 센다.

---

## 14. 애니메이션: 상태 → 클립

배우의 자세는 **시뮬레이션 상태만으로** 정해진다. 애니메이터(`src/gfx/chars/animator.js`)는 틀 클립과 그 시각을 매 프레임 `p.state` · `p.sub` · `p.act` · `p.stateTick` · `p.stride` 에서 다시 계산한다 — 그래서 히트스톱에 정확히 멈추고, 슬로모션에 정확히 느려지고, 빨리 감기나 불러오기 뒤에도(`resync`) 같은 자세가 나온다. 클립은 담당 `anim` 의 공용 묶음(`assets/clips/`, 132줄 = 진짜 클립 123 + 다른 이름 1 + 거울상 8. 검수(ANIM.md 12장) 뒤 대신 트는 줄은 없다)을 `src/gfx/animlib.js` 로 읽는다. 표는 `src/gfx/chars/animmap.js` 에 데이터로 옮긴다.

클립 이름의 출처와 품질 판정은 `docs/ANIM.md` 11장과 `assets/clips/index.json` 이 정본이다. 이 장은 **어느 상태에 어느 이름을 어떻게 트는가**를 정한다. ANIM.md 3–4장의 표와 다른 곳은 이 장이 이긴다(19장에 적었다).

### 14.1 애니메이터의 구조

```js
// animmap.js
export function resolveAnim(p, match, view)     // → AnimSpec.  view = { hero, lib, ball: {x,y,z}(배우 기준), prev: AnimSpec|null }
AnimSpec {
  clip: string            클립 이름. 'proc:<이름>' 이면 절차 자세 (14.7절)
  mode: 'stride'|'loop'|'state'|'sync'|'seg'|'hold'|'free'      시각을 구하는 방법 (14.2절)
  ev: string              sync: 맞출 이벤트 ('contact'|'hit'|'release'|'land')
  sEv, sEnd: number       sync: 그 이벤트가 와야 하는 stateTick, 상태가 끝나는 stateTick
  marks: number[], seg: number[]     seg: stateTick 의 마디들과 그에 대응하는 클립 시각(초)의 마디들 (길이가 같다)
  at: number              hold · state: 멈출 / 시작할 클립 시각(초). −1 은 클립의 끝
  rate: number            loop · state: 권장 배속(meta.speed)에 곱하는 값. 기본 1
  fade: number            이 클립으로 넘어올 때 섞는 시간(실제 초). 기본 0.12
  overlay: string|null    덧입히는 절차 동작 (14.7절)
  yawOffset: number       그림에서만 더하는 몸 방향(라디안). 기본 0
  lift: number            그림에서만 더하는 높이(m). 기본 0
}
```

- 경기에서는 `chars/posemix.js` 가 아래와 같은 섞기를 뼈에 바로 쓴다(17.7절). `AnimationMixer` 는 클립과 몫을 정하는 곳으로만 남고, 묶음을 쓰지 않는 곳(뷰어 · 메뉴)에서는 예전처럼 자세까지 쓴다.
- 배우마다 `AnimationMixer` 하나. 클립은 `lib.clip(이름, 배우의 모델)` 로 얻고(뼈대별로 캐시된다) `mixer.clipAction` 으로 튼다. **믹서의 시간을 dt 로 흘리지 않는다**: 프레임마다 `action.time = τ` 를 넣고 `mixer.update(0)` 을 부른다(`free` 모드만 예외).
- 층은 둘이다. ① 바탕 — 지금 클립과 직전 클립 둘의 가중치를 `fade` 동안 섞는다(가중치는 실제 시간 `frame.dt` 로 움직인다. 히트스톱 중에도 섞임은 끝난다). ② 덧입힘 — 믹서가 뼈를 움직인 **뒤에** 절차 동작이 몇 개 뼈에 회전을 곱한다(머리가 공을 본다, 헤더의 윗몸, 골키퍼의 뻗는 팔).
- 섞는 시간: 기본 0.12초. 타격 · 킥으로 들어갈 때 0.04, 피격으로 들어갈 때 0.03, 서 있기 · 준비 자세로 돌아올 때 0.2. 끝 자세가 서 있지 않은 클립(`power_up` `defeat_tantrum` `blown_away` `dash_strike` `slide_tackle`)에서 나올 때는 0.2.
- `p.tp` 가 참인 틱(순간이동)과 `resync` 에는 섞지 않고 바로 바꾼다.
- 배우 시간: `adt = frame.dt × p.ts`. `p.ts` 는 히트스톱과 연출 정지에 0, 슬로모션에 그 배율이다(10.2절).
- 상태 시각: `s = p.stateTick − (1 − frame.alpha) × p.ts` (틱). 자리의 보간(`lerp(px, x, alpha)`)과 같은 만큼 뒤따르므로 발이 닿는 그림과 공이 떠나는 그림이 같은 프레임에 온다.

### 14.2 클립의 시각을 구하는 일곱 가지 방법

`m = lib.meta(clip)`, `D = m.dur` (초), `r = m.speed` (권장 배속), `tOf(ev)` = 그 이벤트의 클립 시각(`lib.point(clip, ev)?.t`, 없으면 `m.ev` 에서 찾고, 그것도 없으면 `0.4 × D`).

| `mode` | 클립 시각 τ (초) | 쓰는 곳 |
|---|---|---|
| `stride` | `τ = (tOf('footL') + φ × D) mod D`, `φ = p.stride` 를 직전 프레임 값에서 `alpha` 로 보간한 것(1 → 0 넘어감을 풀어서). 시뮬레이션의 걸음 위상 0 이 왼발 디딤이다(9.4절) | 걷기 · 달리기 · 드리블 · 옆걸음 · 뒷걸음 |
| `loop` | `τ += adt × r × rate`, `mod D` | 서 있기, 준비 자세, 순환하는 필살 동작, 기절 |
| `state` | `τ = min(D, at + (s / 60) × r × rate)` | 피격, 구르기, 세리머니처럼 상태가 시작될 때 처음부터 한 번 트는 것 |
| `sync` | 아래 식 — 클립의 이벤트가 `s = sEv` 에 정확히 온다 | 킥, 타격, 어깨치기, 공중 동작, 준비 동작이 짧은 필살기 |
| `seg` | `marks` 사이에서 `seg` 를 직선 보간. 범위 밖은 끝값 | 슬라이딩, 스핀 무브, 일어나기, 다이빙, 필살 준비 동작 |
| `hold` | `τ = at` (−1 이면 `D`) | 누운 자세, 얼어붙음, 무릎 꿇음 |
| `free` | `τ += frame.dt × r × rate` — 세계가 멈춰도 흐른다 | 연출 정지 중의 연기(`playCine`), 경기 밖의 배우 |

**`sync` 의 식.** 접촉 앞과 뒤를 따로 늘이고 줄이되 배속을 자른다(자르지 않은 것이 `animlib.js` 의 `timeForImpact` 다).

```
tEv = tOf(ev)
앞 (s < sEv):   have = sEv / 60                     놀이가 준 시간(초)
                k    = clamp((tEv / r) / have, 0.5, 2.5)      권장 배속의 몇 배로 틀 것인가
                τ    = max(0, tEv − (sEv − s) / 60 × r × k)
                 → k 가 2.5 에 걸리면 클립의 앞머리를 건너뛰고 중간부터 시작한다 (발동 3틱짜리 패스가 그렇다)
                 → k 가 0.5 에 걸리면 τ = 0 에서 기다렸다가 제때 출발한다
뒤 (s ≥ sEv):   have = (sEnd − sEv) / 60
                k    = clamp(((D − tEv) / r) / have, 0.6, 2.0)
                τ    = min(D, tEv + (s − sEv) / 60 × r × k)
                 → 상태가 먼저 끝나면 클립의 꼬리는 버려지고 다음 자세로 섞인다
```

**높이는 누가 주는가.** 클립에는 수평 이동이 없고(만들 때 뺐다 — 캐릭터는 시뮬레이션이 옮긴다) **뜨는 높이는 들어 있다**(`m.air`). 두 번 뜨지 않게:

- `root.position.y = lerp(p.py, p.y, alpha) + spec.lift`. 
- 골반의 세로 값은 `h = lerp(hClip, min(hClip, hRest), w)`, `w = clamp(p.y / 0.25, 0, 1)` 로 쓴다(`hRest` = 그 뼈대의 쉬는 골반 높이). 곧 **시뮬레이션이 몸을 띄우는 동안(`p.y > 0`)에는 클립의 뜀을 버리고 웅크림만 살린다.** 시뮬레이션이 `p.y = 0` 으로 두는 동작(필살 준비 동작, 세리머니의 공중제비, 골키퍼 다이빙을 땅에서 처리한 경우)은 클립의 높이가 그대로 보인다.
- `spec.lift`(`rootLift`)는 필살 준비 동작에서만 쓰고 시뮬레이션은 모른다(14.5절).

**몸의 방향.** `root.rotation.y = lerpAngle(p.pyaw, p.yaw, alpha) + spec.yawOffset`. 클립 안에 회전이 든 동작(`spin_move` 360°, `gk_dive` −50°, `sp_spin`)은 클립이 돌린다 — 그래서 **시뮬레이션은 `spin` 상태에서 `p.yaw` 를 한 바퀴 돌리지 않고 나아가는 방향에 둔다.**

**클립의 이벤트로 하는 일.** 발 디딤 · 타격 순간은 시뮬레이션 사건(`step` `hit` `kick`)이 정본이다. 클립의 이벤트(`eventsBetween(m, τ0, τ1)`)는 시뮬레이션에 없는 **꾸밈**에만 쓴다: `sp_rapid` 의 주먹 두 번(`hit`)에 작은 불꽃, `body`(몸이 땅에 닿음)에 먼지, `takeoff` · `land` 에 발밑 먼지.

### 14.3 상태 → 클립 표

조건은 위에서부터 보고 처음 맞는 줄을 쓴다. "발"은 `act.foot` (`'R'` 이 기본 이름, `'L'` 이 `_l` 이 붙은 거울상)이다. 골키퍼는 `p.isGK`.

**서 있기 · 이동**

| 상태 | 조건 | 클립 | 방법 | 메모 |
|---|---|---|---|---|
| `idle` | 골키퍼 | `gk_ready` | `loop` | 덧입힘 `look_ball` |
| `idle` | `p.exhausted` | `idle` | `loop` | 덧입힘 `pant` (숨 고르기) |
| `idle` | 단계가 `play` 이고 상대 선수가 6 m 안, 또는 `kickoff` 단계 | `ready` | `loop` | 덧입힘 `look_ball` |
| `idle` | 그 밖 | `idle` | `loop` | 덧입힘 `look_ball` |
| `idle` `move` | `!p.grounded` (달의 점프, 밀려 뜸) | `p.vy > 0` 이면 `jump` 의 끝 자세(`hold`, −1), 아니면 `air` (`loop`). 땅에 닿은 프레임부터 `land` (`state`) 18틱 | — | `land` 사건으로 시작한다 |
| `move` | `p.cutback > 0` | `run_stop` | `state` (`at` 0.05) | 급한 방향 전환. 끝나면 아래로 |
| `move` | 속도의 방향이 몸 방향과 120° 넘게 어긋나고 `speed < 4.5` | `backpedal` | `stride` | 공을 보며 물러나는 수비 · 골키퍼 |
| `move` | 60°–120° 어긋나고 `speed < 4.5` | 왼쪽으로 가면 `strafe_l`, 오른쪽이면 `strafe_r` | `stride` | 골키퍼의 자리 잡기, 수비의 견제 |
| `move` | `speed < 2.2` | `walk` | `stride` | |
| `move` | `p.sprinting` | `sprint` | `stride` | 공이 있어도 `sprint` (스프린트 드리블) |
| `move` | `p.hasBall` | `dribble` | `stride` | |
| `move` | 그 밖 | `run` | `stride` | |
| `charge` | `sub: 'shot'` | 위 `move` 의 줄 그대로 | `stride` | 덧입힘 `charge_lean` — 세기 = `stateTick / act.max` |
| `charge` | `sub: 'special'` | 위 `move` 의 줄 그대로 | `stride` | 덧입힘 `charge_ki` (낮은 자세로 두 팔을 벌림. 기의 빛은 fx) |

- 이동 클립끼리는 0.15초에 섞는다. 둘 다 `stride` 에 묶여 있어 발이 엇갈리지 않는다.
- 속력이 0.3 아래로 떨어진 `move` 는 `idle` 의 줄을 쓴다(상태 이름이 한 틱 늦게 바뀌어도 발이 헛돌지 않게).

**공 다루기**

| 상태 · `sub` | 클립 | 방법 | 메모 |
|---|---|---|---|
| `kick` · `ground` `through` `kickoff` | `pass` / `pass_l` | `sync` `contact`, `sEv = act.contact`, `sEnd = stateLen` | 발동이 3틱이라 클립의 앞머리는 건너뛴다 |
| `kick` · `firm` `shot` `clear` `gkPunt` | `shot` / `shot_l` | 같음 | 강한 패스도 슛 동작이다 |
| `kick` · `lob` `chip` | `chip` | 같음 | 거울상이 없다 — 어느 발이든 `chip` |
| `kick` · `gkThrow` | `gk_throw` | `sync` `release` | 공은 접촉 전까지 `getAnchor(id, 'handR')` 에 붙여 그린다 |
| `aerial` · `volley` | `volley` / `volley_l` | `sync` `contact`, `sEv = act.contact` | |
| `aerial` · `header` `headerPass` | `header` | 같음 | 진짜 클립이다(156 을 가공, `aim` −51° — ANIM.md 12장). 이름을 푸는 차례(14.6절)에서 `jump` 로 떨어졌을 때만 덧입힘 `header_nod` 를 건다 |
| `aerial` · `overhead` | `overhead_kick` | `seg`: `[0, act.contact, stateLen]` ↔ `[0.30, tOf('contact'), tOf('land')]` (지금 값 0.30 · 0.70 · 1.00초), `yawOffset = π` | 클립은 돌아서는 반 바퀴를 구워 넣어(`aim` −167°) 발이 모델의 앞(+Z)으로 지나간다(ANIM.md 12.3절). 시뮬레이션은 골문을 등진 선수에게만 허락하므로(`aerial.overhead.facingAway`) 그림에서만 모델을 반 바퀴 돌려 세우고, 클립의 돌아서는 앞 0.30초와 되돌아서는 꼬리는 틀지 않는다 — 처음과 끝의 몸은 `p.yaw`(등진 쪽)를 보고, 발은 골 쪽으로 지나간다 |
| (사건 `trap`, `kind: 'chest'`) | `block_hit` 의 0.03–0.38초 | 바탕 위에 0.35초 동안 윗몸만(`spine` 위쪽 뼈) | 상태가 아니라 사건으로 건다 |

**격투 · 회피**

| 상태 · `sub` | 클립 | 방법 | 메모 |
|---|---|---|---|
| `strike` · 모든 `sub` | 14.4절의 표 (`d.atkStyle` × `sub` × `act.counter`) | `sync` `hit`, `sEv = act.startup`, `sEnd = act.startup + act.active + act.recovery` | 이어 치기(`cancelFrom`)로 다음 타격에 들어가면 0.04초에 섞는다 |
| `barge` | 노린 상대(`act` 의 방향에서 가장 가까운 상대)가 몸의 왼쪽이면 `shoulder`, 오른쪽이면 `shoulder_r` | `sync` `hit`, `sEv = act.startup` | 상대가 없으면 `shoulder_r` |
| `slide` | 상태에 들어올 때 공이 몸의 왼쪽이면 `slide_tackle_l`, 아니면 `slide_tackle` | `seg` — `marks [0, startup, startup + active, 끝]` ↔ `seg [0, 0.43, 1.10, 1.63]` | 몸이 눕는 순간(`body` 0.43초)이 판정 시작이다 |
| `dodge` · `roll` | `roll` | `seg` — `[0, dodge.total]` ↔ `[0.05, 1.20]` | |
| `spin` · `L` | `spin_move` | `seg` — `[0, spin.total]` ↔ `[0, 1.03]` | 왼쪽으로 한 바퀴. 회전은 클립에 있다 |
| `spin` · `R` | `spin_move_l` | 같음 | 오른쪽으로 한 바퀴 (이름의 `_l` 은 "거울상"이라는 뜻이다) |

**피격 · 쓰러짐**

| 상태 · `sub` | 조건 | 클립 | 방법 |
|---|---|---|---|
| `stagger` · `light` | | `hit_light` | `state` (`at` 0.02) |
| `stagger` · `heavy` | `act.from` 이 `'left'` | `stagger` | `state` (`at` 0.02) |
| `stagger` · `heavy` | `act.from` 이 `'right'` | `stagger_r` | 같음 |
| `stagger` · `heavy` | 그 밖 | `hit_heavy` | `state` (`at` 0.08) |
| `stagger` · `stumble` | | `stumble` | `state` (`at` 0.02, `rate` 1.2) |
| `launched` · `launch` `spiked` | | `launched` | `state` (`at` 0.02), 단 `tOf('body') − 0.05` 를 넘지 않는다(떨어지는 자세에서 기다린다). `spiked` 는 `rate` 1.6 |
| `launched` · `blown` | | `blown_away` | 같음 (`tOf('body')` = 0.47초) |
| `down` · `normal` | 직전 상태가 `launched` | `getup` | `hold` (`at` 0) — 등으로 누운 자세 |
| `down` · `normal` | 땅에서 바로 쓰러짐 | `knockdown` → `getup` | `knockdown` 을 `state` (`rate` 2)로 `tOf('body')` 까지 튼 뒤 `getup` 의 `hold` 0 으로 0.15초에 섞는다 |
| `down` · `tech` | | `roll` | `state` (`at` 0.3) — 낙법 |
| `down` · `gk` | | `rise` | `hold` (`at` 0) — 엎드려 누운 자세 |
| `down` → `getup` | `down` 의 남은 틱이 36 이하가 된 때부터 `getup` 상태의 끝까지 | `getup` (골키퍼가 `down:'gk'` 였으면 `rise`) | `seg` — `x` 의 마디 `[0, 36 + getupTicks]` ↔ `[0, D]`. `x` 는 `down` 중에는 `36 − 남은 틱`(남은 틱 = `act.total − knockdown.getupTicks − stateTick`), `getup` 중에는 `36 + stateTick`. 연타로 남은 틱이 줄어들면 그만큼 앞으로 건너뛴다 |
| `stun` · `freeze` | | `block` | `hold` (`at` 0.4). 얼음 색조는 `setTint` (fx 가 건다) |
| `stun` · `dizzy` | | `stun` | `loop` |
| `stun` · `shock` | | `shocked` | `loop` |
| `stun` · `burn` | | `burn_hop` | `loop` (`rate` 1.4) |

**골키퍼**

| 상태 · `sub` | 조건 | 클립 | 방법 | 메모 |
|---|---|---|---|---|
| `gkDive` · `L` | | `gk_dive_l` | `seg` — `[0, stateLen − gk.diveRecoverTicks, stateLen]` ↔ `[0.17, 0.97, 1.33]` | 덧입힘 `reach_ball` (두 팔이 공을 향한다). `L` 은 골키퍼의 왼쪽(+X 쪽) |
| `gkDive` · `R` | | `gk_dive_r` | 같음 | |
| `gkDive` · `C` | `act.punch` | `gk_punch` | `sync` `contact`, `sEv = stateLen − gk.diveRecoverTicks` | |
| `gkDive` · `C` | `act.h: 'high'` | `gk_catch_high` | 같음 | |
| `gkDive` · `C` | `act.h: 'low'` | `gk_scoop` | 같음 | 굴러온 공 줍기 · 덮치기 |
| `gkDive` · `C` | `act.h: 'mid'` | `block_hit` | `state` (`at` 0.03) | 가슴으로 받는다 |
| `gkHold` | | `carry` | `loop` (`rate` 0.3) | 공은 `getAnchor` 의 두 손 가운데에 그린다 |

**연출**

| 상태 · `sub` | `act.lead` | 클립 | 방법 |
|---|---|---|---|
| `emote` · `intro` | 참 (주장) | `wave` | `state` 한 번, 그 뒤 `idle` |
| `emote` · `intro` | 거짓 | `ready` | `loop` |
| `emote` · `celebrate1` … `celebrate4` | 참 (넣은 선수) | `celebrate_backflip` · `flex` · `cheer` · `celebrate_slide` | `state` 한 번(`cheer` 는 `loop`), 끝나면 `cheer` `loop` |
| 같음 | 거짓 (동료) | `cheer` | `loop` — 선수마다 시작 시각을 `id × 0.37` 초 어긋나게 |
| `emote` · `defeat1` · `defeat2` · `defeat3` | 참 | `kneel_down` (`state` 뒤 끝에서 멈춤) · `stun` (`loop`) · `defeat_tantrum` (`state` 뒤 끝에서 멈춤) | |
| 같음 | 거짓 | `idle` | `loop` + 덧입힘 `head_down` |
| `emote` · `victory` | 참 / 거짓 | `victory` / `cheer` | `loop` |
| `emote` · `lose` | 참 / 거짓 | `kneel_down` (끝에서 멈춤) / `idle` + `head_down` | |
| `emote` · `wait` | | `idle` | `loop` |
| `out` | | `sit_down` → `sit_idle` | `state` 한 번 뒤 `loop` |
| `special` | | 14.5절 | |

경기 밖(VS 화면 · 결과 · 캐릭터 보기)의 배우는 `Actor.play(name, opts)` 로 직접 튼다: 입장 `wave` · `bow`, 도발 `taunt`, 지시 `point`, 승리 `victory`, 패배 `kneel_down`.

### 14.4 공격 방식(`atkStyle`)별 타격 클립

영웅의 `atkStyle` 다섯 가지가 3연타 · 반격 · 공중 추가타의 **몸 동작**을 가른다. 판정 · 프레임 · 넉백은 모두 같다(`BALANCE.combat.strikes`) — 달라지는 것은 그림과 이펙트뿐이다.

| `atkStyle` | `jab` (1타) | `hook` (2타) | `roundhouse` (3타 · 띄우기) | 반격 (`act.counter`) | `airJab` | `airHook` | `spike` (내려찍기) | 손발 이펙트 (gfx-fx, `swing` 사건에서) |
|---|---|---|---|---|---|---|---|---|
| `fist` | `punch1` | `punch2` | `kick_high` | `punch3` | `punch1` | `punch2` | `heavy` | 주먹 끝의 흰 잔상 |
| `kick` | `chip` | `tackle_stand` | `kick_high` | `volley` | `chip` | `kick_high` | `heavy` | 발끝의 팀 색 잔상 |
| `sword` | `atk1` | `atk2` | `atk3` | `launcher` | `combo_a1` | `combo_a2` | `plunge` | 오른손에서 뻗는 기의 칼날(길이 1.1 m)과 그 궤적 |
| `heavy` | `thrust` | `combo_a3` | `heavy` | `launcher` | `stab` | `thrust` | `plunge` | 두 손의 기의 망치 머리 + 적중에 짧은 땅 울림 |
| `magic` | `cast_quick` | `parry` | `gk_punch` | `cast_raise` | `cast_quick` | `parry` | `heavy` | 손바닥 앞의 원소 색 장풍(그 영웅의 첫 필살기 원소) |

- 맞출 이벤트는 `hit`. 그 이름이 없는 클립은 `contact`(`chip` `tackle_stand` `volley` `gk_punch`) 또는 `release`(`cast_quick` `cast_raise`)에 맞춘다 — `tOf` 는 `hit` → `contact` → `release` 순으로 찾는다.
- 타격의 발동은 4–7틱(0.07–0.12초)이라 `sync` 가 클립의 앞머리를 건너뛰고 휘두르는 구간부터 튼다. 회복이 긴 클립(`atk3` `heavy` `cast_raise`)은 꼬리가 잘린다. 의도한 것이다.
- `punch1` · `punch2` 는 검수에서 새로 산 191 · 193 의 진짜 클립이 되었다(ANIM.md 12장). 앞으로 어떤 줄이 다시 대신 트는 줄(`fallback` · `bad`)이 되면 **대신 트는 줄에 절차 자세가 있으면 절차 자세가 이긴다**(14.6절의 규칙)는 차례가 그대로 걸린다 — 그때 `fist` 의 1 · 2타는 `proc:jab` · `proc:hook` 으로 나간다.
- 기의 무기는 **이펙트**다. 영웅 모델은 빈손이고(PIPELINE.md), 무기 메시를 손에 붙이지 않는다.
- 접촉점 · 방향은 시뮬레이션의 `hit` 사건(`x, y, z, dx, dz`)을 쓴다. 클립의 `pts` 는 잔상의 방향을 잡는 데만 쓴다.

### 14.5 필살기의 몸 동작과 공 띄우기

BRIEF 5.1 의 네 박자 가운데 **2박자(발동 동작)**를 시뮬레이션과 그림이 나눠 맡는다. 시뮬레이션은 공과 선수의 **자리**(공이 어떤 길로 떠서 어디서 차이는가, 선수가 몇 m 나아가는가)를 정하고, 그림은 **몸**(어느 클립을 어느 시각에, 얼마나 높이 띄워서)을 정한다. 둘을 잇는 값은 `p.act` 의 `windup` · `pre` · `ultPre` · `launch` 와 공의 자리뿐이다.

**(가) 시뮬레이션 쪽 — `CHOREO` (`src/sim/specials/choreo.js`)**

```js
// 정본은 BALANCE.special.choreo 다(2026-12-18 에 balance.js 로 옮겼다 — 20.14절).  export const CHOREO = BALANCE.special.choreo  로 쓴다.
// 아래는 balance.js 에 든 값을 읽기 쉽게 옮긴 것이다. 다르면 balance.js 가 맞다.
export const CHOREO = {
  ultPre: 48,           // 궁극기: 발동 동작 앞에 붙는 소환 준비의 실제 틱
  launch: {             // lead = 발동 동작이 화면에서 걸리는 실제 틱 (BRIEF 5.1: 0.6–1.2초 = 36–72)
    //                    at = 차는 점: 선수의 마지막 자리에서 [왼쪽(+) · 위 · 앞] m.   advance = 선수가 앞으로 나아가는 거리 m
    overhead: { lead: 42, at: [ 0.32, 2.02, -0.28], advance: 0,   pre: 0,   pop: 'lob'    },
    volley:   { lead: 42, at: [-0.45, 1.50,  0.65], advance: 0,   pre: 0,   pop: 'lob'    },
    spin:     { lead: 44, at: [ 0.78, 0.95,  0.80], advance: 0,   pre: 0,   pop: 'spiral' },
    stomp:    { lead: 60, at: [ 0.10, 1.07,  0.72], advance: 0,   pre: 0.4, pop: 'bounce' },
    charge:   { lead: 60, at: [-0.26, 1.37,  1.05], advance: 0,   pre: 0.5, pop: 'hover'  },
    heel:     { lead: 38, at: [-0.56, 1.46,  0.78], advance: 0,   pre: 0,   pop: 'lob'    },
    flying:   { lead: 40, at: [-0.09, 1.55,  1.22], advance: 1.6, pre: 0.3, pop: 'lob'    },
    header:   { lead: 36, at: [-0.20, 1.63,  0.79], advance: 1.8, pre: 0,   pop: 'lob'    },
    skyfall:  { lead: 54, at: [ 0.30, 3.20,  0.79], advance: 0.8, pre: 0,   pop: 'high'   },
    rapid:    { lead: 60, at: [ 0.66, 1.12,  0.79], advance: 0.6, pre: 0,   pop: 'pin'    },
    summon:   { lead: 60, at: [ 0.00, 2.00,  1.60], advance: 0,   pre: 0.4, pop: 'high'   },
  },
};
```

`at` 은 산 클립의 접촉점(`index.json` 의 `pts`, 키 1.8 m 기준)에 그림의 `lift` 를 더한 값이다 — 그래서 공이 가는 자리와 발이 가는 자리가 처음부터 가깝다. `lead` 는 그 클립이 권장 배속으로 접촉까지 가는 시간에 맞췄다.

준비 동작 동안의 규칙(필살 슛과 궁극기. `f` = 준비 동작이 시작될 때 목표를 향한 단위 벡터, `l = (f.z, 0, −f.x)` = 그 왼쪽):

```
W = round(special.shot[원형].windup × (궁극기 ? ultimate.windupScale : 1))       준비 동작의 세계 틱 (act.windup)
L = launch.lead + (궁극기 ? CHOREO.ultPre : 0)                                화면에서 걸릴 실제 틱
act.slow = clamp(W / L, 0.25, 1)      requestSlow(match, act.slow, 9999, 'launch') … 끝나면 clearSlow(match, 'launch')
act.pre = launch.pre,   act.ultPre = 궁극기 ? CHOREO.ultPre / L : 0

u = stateTick / W                                          준비 동작의 진행 0…1
v = clamp((u − act.ultPre) / (1 − act.ultPre), 0, 1)       발동 동작의 진행 (궁극기는 소환 준비가 끝난 뒤부터 오른다)

선수:  자리(v) = 자리0 + f × advance × smoothstep(pre, 1, v)      (경기장 경계로 자른다.  p.y = 0,  p.yaw 는 f 쪽으로 고정,  상태는 무적)
차는 점:  Pc = 자리(1) + l × at[0] + ŷ × at[1] + f × at[2]
공:  ball.mode = 'special', ball.sp.stage = 'launch', P0 = 준비 동작이 시작될 때의 공 자리.  pop 에 따라:
  'lob'     w = smoothstep(0.15, 1, v)            P = lerp(P0, Pc, w) + ŷ × h × 4w(1 − w),   h = max(0.3, 0.25 × at[1])
  'high'    w = smoothstep(0.10, 1, v)            같은 식,  h = 0.6 × at[1]                  (차는 점보다 높이 떴다가 내려온다)
  'bounce'  w = clamp((v − pre) / (1 − pre), 0, 1)   같은 식,  h = 0.5                       (발을 구르는 순간 pre 에 튀어 오른다)
  'hover'   w = smoothstep(0.1, 0.5, v)           P = lerp(P0, Pc, w) + ŷ × 0.05 × sin(6πv) × w      (떠서 맴돈다)
  'spiral'  w = smoothstep(0.1, 1, v)             P = lerp(P0, Pc, w) + (l × cos 3πw + f × sin 3πw) × 0.35 × sin πw
  'pin'     Ph = 자리(v) + f × 0.6 + ŷ × 1.1
            v < 0.2:  lerp(P0, Ph, smoothstep(0, 0.2, v))      0.2 ≤ v < 0.85:  Ph + ŷ × 0.06 × sin(8π (v − 0.2) / 0.65)
            v ≥ 0.85: lerp(Ph, Pc, smoothstep(0.85, 1, v))                                   (가슴 앞에 붙잡혀 떨다가 차는 점으로)
  공의 속도 = 이번 틱에 옮겨진 거리 × 60 (꼬리 이펙트용),  회전 0.
u 가 1 을 넘는 틱:  공을 정확히 Pc 에 놓고 special{phase:'release', x,y,z = Pc} → 원형의 비행(ball.sp.stage = 'fly')이 Pc 에서 시작한다.
궁극기:  준비 동작이 시작되는 틱에 summon{stage:'appear'}, release 틱에 summon{stage:'act'}.  u < act.ultPre 인 동안 공은 P0 에 있다.
```

- 난수를 쓰지 않는다. 같은 필살기는 언제나 같은 길로 뜬다.
- `launch` 가 `summon` 인 슛은 몸이 공에 닿지 않는다. 차는 점은 소환물의 포구 앞이고 `release` 에 소환물이 쏜다.
- 돌파 · 수비 · 세이브에는 공 띄우기가 없다.
- 띄우는 동안 공은 아무것도 건드리지 못하고 아무것도 공을 건드리지 못한다. 옆에 선 상대, `Pc` 의 상대, 해저드, 시전자 밀어내기는 20.5절. 소환물의 등장 · 행동 · 퇴장은 종류마다 20.6절.

**(나) 그림 쪽 — 발동 동작의 클립 (`animmap.js` 의 `LAUNCH_ANIM`)**

| `launch` | 앞 동작 (`v < act.pre`) | 본 동작 (`v ≥ act.pre`) 클립 [시작 → 이벤트, 초] | 맞출 이벤트 | `yawOffset` | `lift` (m) | 본 동작 클립이 없을 때 |
|---|---|---|---|---|---|---|
| `overhead` | — | `sp_overhead` [0 → 0.77] | `contact` | 0 | 0.6 | `overhead_kick` |
| `volley` | — | `sp_volley` [0 → 0.79] | `contact` | 0 | 0 | `volley` |
| `spin` | — | `sp_spin` [0 → 0.88] | `contact` | 0 | 0 | `atk3` |
| `stomp` | `sp_stomp` [0 → 0.40 = `land`] | `sp_axe` [0 → 0.75] | `contact` | 0 | 0 | `ground_slam` 뒤 `heavy` |
| `charge` | `power_up` [0 → 0.80] | `sp_charge` [0 → 0.53] | `contact` | 0 | 0 | `cast_big` 뒤 `shot` |
| `heel` | — | `sp_heel` [0 → 0.76] | `contact` | 0 | 0 | `shot` |
| `flying` | `sprint` 두 바퀴(순환) | `sp_flying` [0 → 0.45] | `contact` | 0 | 0 | `volley` |
| `header` | — | `sp_header` [0 → 0.50] | `contact` | 0 | 0 | `roll` |
| `skyfall` | — | `sp_skyfall` [0 → 0.85] | `contact` | 0 | 1.2 | `plunge` |
| `rapid` | — | `sp_rapid` [0 → 1.40] | `contact` (앞의 `hit` 둘은 꾸밈 불꽃) | 0 | 0 | `kick_high` |
| `summon` | `cast_raise` [0 → 0.50 = `release`] | `point` [0 → 0.67] | `release` | 0 | 0 | — (둘 다 옛 묶음) |

- 시각: `seg` 방식으로 `v` 를 클립 시각에 잇는다. 앞 동작은 `v` 의 `[0, act.pre]` ↔ 표의 구간, 본 동작은 `[act.pre, 1]` ↔ `[0, tOf(이벤트)]`. 표의 초는 지금 `index.json` 의 값이고 코드는 `tOf` 로 읽는다. **`v = 1` (= `release` 사건의 틱)에 클립의 접촉 순간이 온다.**
- 궁극기: `u < act.ultPre` 인 동안 `cast_big` 의 `[0.57 → 1.70]` (기를 모아 소환물을 부른다)을 틀고, 그 뒤 위 표로 넘어간다(0.1초에 섞는다).
- `release` 뒤(`act.stage` 가 `active` · `recovery`): 본 동작 클립을 접촉 시각부터 `state` 방식으로 끝까지 튼다. 상태가 먼저 끝나면 다음 자세로 섞는다.
- **`yawOffset`**: 발동 클립은 검수에서 접촉 순간의 발이 모델의 앞(+Z)으로 지나가게 구워졌다(`aim`, ANIM.md 12.3절) — `sp_overhead` 는 클립 안에서 돌아서서 뒤공중제비를 하고 다시 앞을 본다. 그래서 표의 값은 모두 0 이고 모델은 `p.yaw`(목표 쪽)를 본다. 칸은 남겨 둔다: 0 이 아닌 값을 주면 그림에서만 그만큼 몸을 돌리고(준비 동작의 첫 6틱에 돌아서고, 끝난 뒤 10틱에 되돌린다) `p.yaw` 는 그대로다. 대체 클립 `overhead_kick` 으로 떨어졌을 때도 `aim` 이 구워져 있으므로 0 이다.
- **`lift`** (`rootLift`): 그림에서만 몸을 더 띄운다. `spec.lift = lift × smoothstep(tTakeoff, tApex, τ)` (접촉 전), `lift × (1 − smoothstep(tEv, tLand, τ))` (접촉 뒤). `tTakeoff` · `tLand` = `m.air.t`, `tApex` = `m.air.tApex`. `air` 가 없는 대체 클립이면 `lift × smoothstep(0.2, 0.9, v)` 로 올리고 접촉 뒤 12틱에 내린다.
- **발을 공에 맞추기**: `C` = 접촉 순간 그 부위의 세계 자리(`lib.pointOn(모델, 클립, 이벤트).p` 에 배우의 크기 · 방향(+ `yawOffset`) · 자리(+ `lift`)를 입힌 것), `B` = 지금 프레임의 공 자리(준비 동작의 끝에서는 `Pc`). 배우의 그림 자리에 `(Pc − C) × smoothstep(0.5, 1, v)` 를 더하고, `release` 뒤 10틱에 걸쳐 0 으로 되돌린다. 크기가 0.6 m 를 넘으면 0.6 으로 자르고 `__hk.warnings` 에 한 번 적는다(표의 `at` 이 클립과 어긋났다는 뜻이다). 영웅의 키가 1.8 m 가 아니어서 생기는 차이(최대 0.2 m)가 여기서 흡수된다.
- 본 동작 클립이 없을 때는 표의 마지막 칸으로, 그것도 없으면 `proc:` 자세로 간다(14.6절). 어느 경우에도 공의 길과 `release` 의 틱은 달라지지 않는다.

**(다) 연출 정지 중의 연기** — `Chars` 가 사건을 받아 스스로 한다(다른 모듈이 `playCine` 을 부를 필요가 없다. `playCine` 은 실험실 장면과 경기 밖 연출용으로 열어 둔다).

| 사건 / 상태 | 누가 | 무엇을 (`free` 방식 — 실제 시간으로 흐른다) |
|---|---|---|
| `special{phase:'cutin'}` | 시전자(`by`) | `power_up` 을 한 번 틀고 끝 자세에서 멈춘다(궁극기는 `roar`). `special{phase:'windup'}` 에 풀리고 상태 기반으로 돌아간다 |
| `clash{stage:'start'}`, `struggle` 참 | 골키퍼(`gk`) | 방어 동작(아래 표)의 이벤트 자세에서 버티며 덧입힘 `strain` (떨림의 세기 = `match.clash.bar` 가 밀리는 정도) |
| `match.cine.kind === 'timestop'` | 골키퍼 | `cine.data` 의 `from → to` 를 `cine.t / cine.len` 에 맞춰 **그림에서만** 걸어간다: 앞 70% 는 `walk`(걸음은 간 거리에 묶는다), 뒤 30% 는 `open_door` 의 `[0 → grab]` 로 손을 뻗어 공을 집는다. 정지가 끝나는 틱에 시뮬레이션이 골키퍼를 `to` 로 옮겨 놓으므로(`tp`) 이어진다 |

**(라) 필살 세이브의 방어 동작 (`GUARD_ANIM`)** — `p.state === 'special'`, `sub: 'save'`, `act.guard`:

| `guard` | 클립 [시작 → 이벤트, 초] | 이벤트 | 이벤트 뒤 | 이펙트가 붙는 곳 (gfx-fx 가 `getAnchor` · `getBone` 으로) |
|---|---|---|---|---|
| `palm` | `cast_channel` [0 → 0.17] | `release` | 끝 자세에서 멈춤 → 상태가 끝날 때 `cast_channel_end` | 두 손의 가운데에서 앞으로 1.2 m — 기의 손바닥 |
| `rampart` | `ground_slam` [0.90 → 1.57] | `hit` | 끝까지 | 발 앞 1.5 m 의 땅 — 솟는 성벽 (`saveWall` 개체) |
| `slash` | `atk1` [0 → 0.33] | `hit` | 끝까지 | `handR` 의 궤적 — 기의 무기 |
| `vortex` | `sp_twister` [0.30 → 0.77] | `contact` | 끝까지 | 몸 둘레 — 회오리 |
| `roar` | `roar` [0.20 → 0.80] | `release` | 끝 자세에서 멈춤 | 가슴 앞 — 충격파 |
| `timestop` | (다)의 걷기 → `open_door` [0 → `grab`] | `grab` (없으면 `0.6 × D`) | `gkHold` 의 `carry` | 손 — 색이 빠진 세계 |

- `act.stage: 'windup'`: `seg` — `[0, act.windup]` ↔ `[시작, 이벤트]`. 세이브의 준비 동작은 공이 판정면에 닿는 틱에 끝나도록 시뮬레이션이 길이를 정하므로, **공이 닿는 순간에 방어 동작의 이벤트가 온다.**
- 격돌 정지 동안: (다)의 표. 결과가 난 뒤(`active` · `recovery`): 표의 "이벤트 뒤". 결과에 따라 시뮬레이션이 상태를 바꾸면(잡음 → `gkHold`, 짐 → `stagger` · `launched`) 그 상태의 클립으로 섞는다.
- 필살 세이브가 아닌 보통 세이브는 14.3절의 `gkDive` 다.

**(마) 필살 돌파 · 필살 수비 (`DRIBBLE_ANIM` · `DEFENSE_ANIM`)** — `act.archetype` 과 `act.stage`:

| 원형 | `windup` | `active` | `recovery` |
|---|---|---|---|
| `dash` | `charge_run` 으로 0.08초에 섞어 들어간다 | `charge_run` (`loop`) | `run_stop` (`state`, `at` 0.05) |
| `whirl` | `whirl` 로 섞어 들어간다 | `whirl` (`loop`) | 0.2초에 다음 자세로 |
| `blink` | 덧입힘 `charge_ki` (웅크림). 사라지는 것은 fx 가 `setGhost` 로 | 보이지 않는다(`travelTicks`) | `run_stop` (`state`, `at` 0.05) — 도착점에서 미끄러지며 선다 |
| `ride` | `jump` (`state`) — 탈것에 올라탄다 | `ride` (`loop`). `spec.lift` = 탈것의 올라서는 높이(`war_chariot` 0.6 · `ornithopter` 1.4 · 그 밖 1.2 m). `war_horse` 는 서지 않고 앉는다: `spec.ride` · `gfx/ride.js` (20.19절) | `land` (`state`) |
| `clone` | `cast_quick` — `sync` `release`, `sEv = act.windup` | (상태가 곧 `move` 로 돌아간다 — `dribble`) | — |
| `shock` | 앞 40%: `jump` (`state`) → 나머지: `plunge` — `sync` `hit`, `sEv = act.windup` (ANIM.md 12.2절. `sp_stomp` 은 발동 `stomp` 의 앞 동작으로만 쓴다) | 이어서 | 이어서 끝까지 |
| `rush` | `dash_strike` — `seg`: `windup` ↔ `[0, 0.74]` | `active` ↔ `[0.74, 0.95]` | `recovery` ↔ `[0.95, 1.33]` |
| `pull` | `cast_raise` 의 `[0 → 0.50]` | `pull_rope` (`loop`) | 0.2초에 다음 자세로 |
| `wall` | `cast_raise` — `sync` `release`, `sEv = act.windup` | — | 이어서 |
| `freeze` | `cast_sweep` — `sync` `release`, `sEv = act.windup` (앞머리는 건너뛴다) | — | 이어서 |

### 14.6 클립 이름: 있는 것 · 대신하는 것 · 더 구할 것

**있는 것 (132줄, 2026-12-17).** 이름으로 부른다. 무엇이 어느 Meshy 원본에서 왔고 판정이 어떤지는 ANIM.md 11.4절의 표가 정본이다.

| 묶음 | 클립 |
|---|---|
| `locomotion` (옛 13) | `idle` `idle_combat` `walk` `run` `sprint` `guard_walk` `run_stop` `backstep` `jump` `air` `land` `roll` `backhop` |
| `combat` (옛 17) | `atk1` `atk2` `atk2_fore` `atk3` `combo_a1` `combo_a2` `combo_a3` `heavy` `thrust` `stab` `launcher` `charged` `whip_lash` `plunge` `block` `block_hit` `parry` |
| `reactions` (옛 10) | `hit_light` `hit_heavy` `stagger` `stagger_r` `stun` `launched` `knockdown` `getup` `death_front` `death_back` |
| `magic` (옛 7) | `cast_quick` `cast_channel` `cast_channel_end` `cast_big` `cast_raise` `point` `cast_sweep` |
| `story` (옛 18) | `talk1` `talk2` `talk3` `nod` `kneel_down` `kneel_up` `pickup` `pull_rope` `push` `open_door` `sit_down` `sit_idle` `cheer` `look_around` `carry` `wave` `bow` `lantern_look` |
| `enemy` (옛 6) | `shamble` `limp` `scream` `rise` `brute_walk` `ground_slam` |
| `soccer` (새 11 + 다른 이름 · 거울상) | `shot` (410 Kick_a_Soccer_Ball) `volley` (218) `slide_tackle` (517) `spin_move` (384) `strafe_l` (525) `dribble` (536) `overhead_kick` (452) `header` (156) `tackle_stand` (213) `chip` (209) `backpedal` (544) · `pass` = `shot` · 거울상 `shot_l` `pass_l` `volley_l` `slide_tackle_l` `spin_move_l` `strafe_r` |
| `fight` (새 6 + 거울상) | `punch1` (191) `punch2` (193) `punch3` (198) `kick_high` (218) `shoulder` (220) `ready` (245) · 거울상 `shoulder_r` |
| `keeper` (새 6 + 거울상) | `gk_dive_r` (465 를 옆으로 눕혀 다시 만듦) `gk_catch_high` (465) `gk_punch` (214) `gk_scoop` `gk_throw` (280) `gk_ready` (250) · 거울상 `gk_dive_l` |
| `special` (새 19) | `sp_overhead` (413) `sp_volley` (207) `sp_flying` (422) `sp_header` (463) `sp_skyfall` (457) `sp_spin` (216) `sp_stomp` (257) `sp_axe` (215) `sp_charge` (206) `sp_heel` (399) `sp_rapid` (202) `sp_twister` (397) `sp_scissor` (456) `power_up` (17) `roar` (51) `whirl` (395) `charge_run` (512) `dash_strike` (19) `ride` (390) |
| `emote` (새 6) | `celebrate_backflip` (452) `flex` (388) `celebrate_slide` (516) `victory` (412) `taunt` (88) `defeat_tantrum` (368) |
| `react` (새 4) | `blown_away` (182) `shocked` (172) `stumble` (416) `burn_hop` (326) |
| 대신 트는 줄 (`fallback` · `bad`) | 없음 — 처음의 셋(`punch1` → `atk1` · `punch2` → `atk2` · `header` → `jump`)은 검수(ANIM.md 12장)에서 진짜 클립이 되었다. 아래 3번 규칙은 앞으로 생길 줄을 위해 남겨 둔다 |

**이름을 푸는 차례** (`animator.js` 의 `pick(name)`). 게임 코드는 언제나 14.3–14.5절의 이름으로 부르고, 이 함수가 실제로 틀 것을 정한다.

```
1. 클립 묶음이 아예 없다 (lib.init 실패)               → 'proc:' + PROC_OF[name]
2. lib.has(name) 이 거짓 (그 줄이 index.json 에 없다)   → CLIP_FALLBACK[name] 으로 바꿔 2 를 다시 (세 번까지). 끝까지 없으면 'proc:' + PROC_OF[처음 이름]
3. lib.meta(name).fallback && .bad 이고 PROC_PREFER[name] 이 있다   → 'proc:' + PROC_PREFER[name]
4. 그 밖                                               → name
거울상 이름(_l · _r)이 없으면 먼저 짝 이름(붙임을 뗀 것)으로 바꿔서 본다.
```

`CLIP_FALLBACK` — 새 묶음의 이름이 없을 때 대신 틀 옛 클립(옛 묶음 여섯 개만 있는 저장소에서도 모든 상태가 클립으로 돈다):

| 없는 이름 | 대신 | 없는 이름 | 대신 | 없는 이름 | 대신 |
|---|---|---|---|---|---|
| `shot` | `atk3` | `pass` | `shot` | `chip` | `pass` |
| `volley` | `shot` | `overhead_kick` | `sp_overhead` | `dribble` | `run` |
| `backpedal` `strafe_l` | `guard_walk` | `slide_tackle` | `roll` | `tackle_stand` | `pass` |
| `spin_move` | `atk3` | `header` | `jump` | `ready` `gk_ready` | `idle_combat` |
| `punch1` | `atk1` | `punch2` | `atk2` | `punch3` | `launcher` |
| `kick_high` | `atk3` | `shoulder` | `thrust` | `gk_dive_r` | `roll` |
| `gk_catch_high` | `jump` | `gk_punch` | `cast_channel` | `gk_scoop` | `pickup` |
| `gk_throw` | `cast_quick` | `power_up` | `cast_big` | `roar` | `scream` |
| `charge_run` | `sprint` | `dash_strike` | `thrust` | `ride` | `idle_combat` |
| `whirl` `sp_spin` `sp_twister` | `atk3` | `sp_overhead` `sp_charge` `sp_heel` | `shot` | `sp_volley` `sp_flying` | `volley` |
| `sp_scissor` | `sp_volley` | `sp_header` | `roll` | `sp_skyfall` | `plunge` |
| `sp_stomp` | `ground_slam` | `sp_axe` | `heavy` | `sp_rapid` | `kick_high` |
| `celebrate_backflip` `flex` `victory` | `cheer` | `celebrate_slide` `defeat_tantrum` | `kneel_down` | `taunt` | `roar` |
| `blown_away` | `launched` | `shocked` | `stun` | `stumble` | `stagger` |
| `burn_hop` | `backhop` | | | | |

`PROC_PREFER` — 대신 트는 줄보다 절차 자세가 나은 것: `punch1` → `jab`, `punch2` → `hook`. 지금은 대신 트는 줄이 없어 걸리지 않는다. (`header` 가 2번 규칙으로 `jump` 에 떨어지면 덧입힘 `header_nod` 를 건다 — 14.3절.)

**더 구할 것 (2차 구매 요청 — 담당 `anim` · `asset` 에게).** 없어도 게임은 위의 차례로 돈다. 영웅을 더 리깅할 때 한 개씩 끼워 살 수 있다(PIPELINE.md ⑤). 이름은 그대로 `index.json` 에 넣으면 코드 변경 없이 쓰인다.

| 순위 | 바라는 클립 이름 | Meshy 후보 (`tools/pipeline/meshy_actions.json` 의 번호) | 쓰임 | 그때까지 |
|---|---|---|---|---|
| 2 | `knee` | 211 Boxing_Guard_Step_Knee_Strike | `kick` 의 2타 (지금 `tackle_stand`) | `tackle_stand` |
| 2 | `elbow` | 212 Elbow_Strike | `heavy` 의 1타 (지금 `thrust`) | `thrust` |
| 3 | `hammer` | 128 Heavy_Hammer_Swing (또는 237 Charged_Axe_Chop) | `heavy` 의 3타 (지금 `heavy` — 공중 내려찍기와 겹친다) | `heavy` |
| 3 | `kip_up` | 406 Thomas_Flair_to_Jump_Up | 낙법 뒤 일어나기 (지금 `roll`) | `roll` |
| — | `chip_l` `tackle_stand_l` | 사지 않는다 — `index.json` 에 거울상 줄만 더한다 | 왼발 칩 · 반대쪽 쓸어차기 | 오른발 것 |
| — | `pass` | 사지 않는다 — 410 을 짧게 다시 잘라 따로 굽는다 (ANIM.md 8장) | 짧은 패스 | `shot` 을 1.6배속 |

- 처음 요청의 1순위였던 `punch1` · `punch2` 와 헤더(`header`)는 검수(ANIM.md 12장)에서 진짜 클립으로 들어와 이 표에서 뺐다.
- `knee` `elbow` `hammer` `kip_up` 이 들어오면 `animmap.js` 의 14.4절 표에서 그 칸만 바꾼다(`lib.has('knee') ? 'knee' : 'tackle_stand'` 처럼 **있으면 쓰도록 미리 적어 둔다**).
- 골키퍼 옆 다이빙 `gk_dive_r` 는 465 Leap_Right_and_Catch 를 옆으로 눕혀 다시 만든 것이다(ANIM.md 12장). 손이 공에 꼭 닿지는 않으므로 덧입힘 `reach_ball` 로 팔을 공 쪽으로 뻗게 해서 맞춘다.

### 14.7 절차 자세 (`src/gfx/chars/procanim.js`)

클립이 없을 때의 몸, 그리고 클립 위에 덧입히는 작은 동작이다. 모두 **정규 회전**(15장)으로 적는다 — 그래서 대역 인형에도 진짜 영웅에도 같은 표가 맞는다.

```js
export function createProcAnim(THREE)          // → proc
proc.clip(name, model)                         // → THREE.AnimationClip ('proc:' 을 뗀 이름. 뼈대별로 캐시). userData.meta = { n, dur, speed: 1, loop, ev: [[초, 이름]] }
proc.meta(name)                                // → 위의 meta (애니메이터가 lib.meta 처럼 쓴다)
proc.has(name)
proc.overlay(name, actor, weight, args)        // 믹서 뒤에 부른다. 몇 개 뼈의 quaternion 에 곱한다
proc.locomotion(actor, gait, phase)            // 순환 이동 자세를 뼈에 바로 쓴다 (gait: 'walk'|'run'|'sprint'|'dribble'|'backpedal'|'strafe_l'|'strafe_r')
```

**적는 법.** 뼈 하나의 값 `(rx, ry, rz)` 는 도(°) 단위의 오일러 각이고 `D = qY(ry) · qX(rx) · qZ(rz)` (three 의 `Euler(rx, ry, rz, 'YXZ')`)다. 축은 모델 축이다: X = 캐릭터의 왼쪽, Y = 위, Z = 앞. 전부 0 이면 쉬는 자세(A 자세). 부모가 돌면 자식은 따라 돈다(계층). 손으로 적을 때의 길잡이:

- 위로 뻗은 뼈(척추 · 목 · 머리): `rx > 0` 앞으로 숙임, `ry > 0` 왼쪽으로 돌림, `rz > 0` 오른쪽으로 기울임.
- 아래로 뻗은 뼈(다리, A 자세의 팔): `rx < 0` 앞으로 듦, `rx > 0` 뒤로 뺌. 무릎은 `leg` 의 `rx > 0`, 팔꿈치는 `forearm` 의 `rx < 0` 로 굽는다.
- 팔을 옆으로 들기: 왼팔 `rz > 0`, 오른팔 `rz < 0`.
- `chest` 는 `spine` · `spine1` · `spine2` 에 3분의 1씩 나눠 준다. `dy` 는 골반의 높이 변화(골반 높이의 배수 — 정규 클립의 골반 이동과 같은 단위).
- 거울상: 좌우 뼈를 맞바꾸고 `ry` · `rz` 의 부호를 뒤집는다.

**바탕 자세** (적지 않은 칸은 0):

| 자세 | `hips` (rx, ry, rz) · `dy` | `chest` | `head` | `armL` / `forearmL` | `armR` / `forearmR` | `uplegL` / `legL` | `uplegR` / `legR` |
|---|---|---|---|---|---|---|---|
| `stand` | — | — | — | — | — | — | — |
| `ready` | `dy` −0.06 | 10, 0, 0 | −6, 0, 0 | −15, 0, 0 / −55 | −15, 0, 0 / −55 | −18, 0, 4 / 30 | −14, 0, −4 / 26 |
| `crouch` | `dy` −0.18 | 18, 0, 0 | −10, 0, 0 | 10, 0, 25 / −70 | 10, 0, −25 / −70 | −45, 0, 10 / 75 | −45, 0, −10 / 75 |
| `kick_back` | 0, −12, 0 | −6, −18, 0 | — | −20, 0, 45 / −20 | 30, 0, −10 / −30 | −8, 0, 0 / 12 | 38, 0, 0 / 75 |
| `kick_thru` | 0, 14, 0 · `dy` −0.02 | 10, 16, 0 | — | 25, 0, 20 / 0 | −35, 0, −15 / −30 | 6, 0, 0 / 8 | −72, 0, 0 / 8 |
| `jab_out` | 0, 18, 0 | 4, 22, 0 | — | −25, 0, 5 / −115 | −84, 0, 8 / −4 | −16, 0, 0 / 24 | 6, 0, 0 / 14 |
| `hook_out` | 0, −28, 0 | 6, −40, 0 | — | −78, −35, 28 / −85 | −25, 0, −5 / −115 | 4, 0, 0 / 16 | −14, 0, 0 / 26 |
| `hikick` | −8, −35, −12 | −18, −10, −10 | — | −20, 0, 50 / 0 | 25, 0, −35 / 0 | −100, 0, 35 / 6 | 4, 0, 0 / 10 |
| `upper` | 0, 24, 0 · `dy` 0.04 | −12, 26, 0 | −8, 0, 0 | −20, 0, 0 / −110 | −150, 0, −8 / −35 | −6, 0, 0 / 6 | 8, 0, 0 / 6 |
| `smash_up` | `dy` 0.03 | −18, 0, 0 | −10, 0, 0 | −165, 0, 10 / −20 | −165, 0, −10 / −20 | — | — |
| `smash_down` | `dy` −0.12 | 35, 0, 0 | 10, 0, 0 | −60, 0, −8 / −10 | −60, 0, 8 / −10 | −30, 0, 6 / 50 | −30, 0, −6 / 50 |
| `shoulder` | 0, 35, 0 · `dy` −0.10 | 28, 30, −8 | — | −35, 0, 8 / −120 | 20, 0, −20 / 0 | −40, 0, 0 / 50 | 20, 0, 0 / 30 |
| `slide` | −62, 0, 0 · `dy` −0.76 | 40, 0, 0 | 15, 0, 0 | 30, 0, 40 / 0 | 30, 0, −40 / 0 | −30, 0, 8 / 95 | −20, 0, 0 / 4 |
| `tuck` | `dy` −0.55 | 45, 0, 0 | 30, 0, 0 | −70, 0, 0 / −100 | −70, 0, 0 / −100 | −110, 0, 0 / 125 | −110, 0, 0 / 125 |
| `hit_back` | — | −22, 0, 0 | −18, 0, 0 | −10, 0, 35 / 0 | −10, 0, −35 / 0 | −8, 0, 0 / 14 | 10, 0, 0 / 6 |
| `hit_side` | 0, 0, 6 | 0, 0, 22 | 0, 0, 14 | 0, 0, 30 / 0 | 0, 0, −10 / 0 | — | 0, 0, −8 / 10 |
| `flail` | −38, 0, 0 | −14, 0, 0 | −20, 0, 0 | −30, 0, 95 / −30 | −30, 0, −95 / −30 | −40, 0, 12 / 55 | −12, 0, −12 / 35 |
| `lying` | −90, 0, 0 · `dy` −0.90 | — | — | 0, 0, 35 / 0 | 0, 0, −35 / 0 | 0, 0, 6 / 0 | 0, 0, −6 / 0 |
| `prone` | 90, 0, 0 · `dy` −0.90 | — | −25, 0, 0 | −160, 0, 20 / 0 | −160, 0, −20 / 0 | — | — |
| `kneel` | `dy` −0.50 | 14, 0, 0 | 22, 0, 0 | 0, 0, 8 / 0 | 0, 0, −8 / 0 | −95, 0, 0 / 95 | 5, 0, 0 / 100 |
| `sit` | −15, 0, 0 · `dy` −0.88 | 25, 0, 0 | 15, 0, 0 | −30, 0, 0 / 0 | −30, 0, 0 / 0 | −95, 0, 14 / 60 | −95, 0, −14 / 60 |
| `cheer` | — | −8, 0, 0 | −10, 0, 0 | −10, 0, 120 / −20 | −10, 0, −120 / −20 | — | — |
| `dive_l` | 0, 0, −78 · `dy` −0.15 | — | — | −10, 0, 150 / 0 | −10, 0, −150 / 0 | 0, 0, 10 / 0 | 0, 0, −20 / 25 |
| `catch` | — | 8, 0, 0 | — | −55, 0, −15 / −95 | −55, 0, 15 / −95 | — | — |
| `cast` | — | −8, 10, 0 | −6, 0, 0 | −10, 0, 20 / 0 | −160, 0, −10 / −10 | — | — |
| `palms` | — | 12, 0, 0 | — | −85, 0, −12 / −8 | −85, 0, 12 / −8 | −20, 0, 0 / 30 | 14, 0, 0 / 18 |
| `point` | — | 0, 12, 0 | 0, 8, 0 | — | −88, 0, 5 / 0 | — | — |
| `stunned` | — | 18, 0, 6 | 26, 0, 10 | 0, 0, −4 / 0 | 0, 0, 4 / 0 | −4, 0, 0 / 10 | −4, 0, 0 / 10 |
| `fly` | 70, 0, 0 · `dy` 0.20 | −20, 0, 0 | −35, 0, 0 | −150, 0, 10 / 0 | −150, 0, −10 / 0 | 10, 0, 4 / 10 | 10, 0, −4 / 10 |

**절차 클립** — 자세를 시각에 늘어놓은 것(사이는 구면 보간, 가속은 `smoothstep`). `@` 뒤는 이벤트. `(거울)` 은 `_l` / `_r` 이름에 거울상을 쓴다는 뜻.

| `proc:` 이름 | 길이 (초) · 이벤트 | 열쇠 자세 (초: 자세) | `PROC_OF` — 이 이름으로 대신하는 클립들 |
|---|---|---|---|
| `stand` | 2.0 순환 | `stand` + 숨쉬기(`chest` rx ±1.5°, 0.25 Hz) | `idle` 과 표에 없는 모든 이름 |
| `ready` | 1.6 순환 | `ready` + 숨쉬기 | `ready` `idle_combat` `gk_ready` `ride` |
| `kick` (거울) | 0.60 · `contact`@0.25 | 0: `ready` · 0.12: `kick_back` · 0.25: `kick_back` 과 `kick_thru` 의 60% · 0.34: `kick_thru` · 0.60: `ready` | `shot` `pass` `chip` `volley` `tackle_stand` `sp_charge` `sp_heel` `sp_volley` `sp_spin` `sp_axe` `sp_rapid` |
| `jab` | 0.45 · `hit`@0.10 | 0: `ready` · 0.10: `jab_out` · 0.22: `ready` | `punch1` `atk1` `stab` `thrust` `combo_a1` `cast_quick` `parry` |
| `hook` | 0.50 · `hit`@0.13 | 0: `ready` · 0.05: `jab_out` 의 20% · 0.13: `hook_out` · 0.50: `ready` | `punch2` `atk2` `atk2_fore` `combo_a2` `combo_a3` `dash_strike` |
| `hikick` | 0.70 · `hit`@0.20 | 0: `ready` · 0.08: `crouch` 의 40% · 0.20: `hikick` · 0.70: `ready` | `kick_high` `atk3` `whip_lash` `sp_twister` |
| `upper` | 0.60 · `hit`@0.15 | 0: `crouch` 의 60% · 0.15: `upper` · 0.60: `ready` | `punch3` `launcher` `cast_raise` |
| `smash` | 0.70 · `hit`@0.30 | 0: `ready` · 0.15: `smash_up` · 0.30: `smash_down` · 0.70: `ready` | `heavy` `plunge` `charged` `ground_slam` `sp_stomp` `sp_skyfall` |
| `shoulder` (거울) | 0.55 · `hit`@0.12 | 0: `ready` · 0.12: `shoulder` · 0.30: `shoulder` · 0.55: `ready` | `shoulder` |
| `slide` (거울) | 1.00 · `body`@0.12 · `contact`@0.30 | 0: `ready` · 0.12: `slide` · 0.75: `slide` · 1.00: `crouch` | `slide_tackle` |
| `roll` | 0.80 | `tuck` 에 `hips` rx 를 0 · 90 · 180 · 270 · 360° 로 더한 다섯 자세를 0 · 0.2 · 0.4 · 0.6 · 0.8초에, 처음과 끝은 `crouch` 와 반반 | `roll` `backhop` `backstep` `sp_header` 의 뒷부분 |
| `spin` (거울) | 0.70 | `ready` 에 `hips` ry 를 0 · 90 · 180 · 270 · 360° 로 더한 다섯 자세 | `spin_move` `whirl` |
| `hit` | 0.50 | 0: `hit_back` · 0.50: `ready` | `hit_light` `hit_heavy` `block_hit` |
| `hit_side` (거울) | 0.60 | 0: `hit_side` · 0.60: `ready` | `stagger` (`stagger_r` 은 거울) `stumble` |
| `flail` | 0.50 순환 | `flail` + 두 팔 `rz` ±15° (3 Hz) | `launched` `blown_away` `air` |
| `fall` | 0.60 · `body`@0.45 | 0: `hit_back` · 0.45: `lying` | `knockdown` `death_back` `death_front` |
| `getup` | 1.00 | 0: `lying` · 0.40: `sit` · 0.70: `kneel` · 1.00: `ready` | `getup` `kneel_up` |
| `rise` | 1.00 | 0: `prone` · 0.55: `kneel` · 1.00: `ready` | `rise` |
| `dive` (거울) | 1.00 · `takeoff`@0.15 · `contact`@0.40 · `land`@0.80 | 0: `ready` · 0.15: `crouch` · 0.40: `dive_l` (`dy` +0.10) · 0.80: `dive_l` 에 `hips` rz −90°, `dy` −0.80 · 1.00: 그대로 | `gk_dive_l` (`gk_dive_r` 은 거울) |
| `catch_high` | 0.90 · `contact`@0.45 | 0: `crouch` · 0.45: `cheer` (`dy` +0.30) · 0.90: `catch` | `gk_catch_high` `jump` `header` |
| `scoop` | 0.80 · `contact`@0.35 | 0: `ready` · 0.35: `crouch` + `palms` 의 팔 · 0.80: `catch` | `gk_scoop` `pickup` |
| `palms` | 0.60 · `contact`@0.20 · `release`@0.20 | 0: `ready` · 0.20: `palms` · 0.60: `ready` | `gk_punch` `cast_channel` `cast_channel_end` `push` `roar` `scream` |
| `cast` | 0.80 · `release`@0.30 | 0: `ready` · 0.30: `cast` · 0.80: `ready` | `cast_big` `cast_sweep` `gk_throw` `wave` `open_door` |
| `point` | 0.80 · `release`@0.30 | 0: `ready` · 0.30: `point` · 0.80: `point` | `point` `taunt` |
| `carry` | 1.0 순환 | `catch` | `carry` `pull_rope` |
| `charge` | 0.60 · `release`@0.25 | 0: `ready` · 0.25: `crouch` · 0.60: `crouch` (떨림 ±1°, 12 Hz) | `power_up` |
| `flip` | 1.00 · `takeoff`@0.20 · `contact`@0.55 · `land`@0.90 | `hips` rx 를 0: 0° (`crouch`) · 0.30: −45°, `dy` +0.25 · 0.55: −135°, `dy` +0.50, `uplegR` −60 / `legR` 10, `uplegL` 20 / `legL` 70 · 0.75: −250°, `dy` +0.30 · 1.00: −360° (`crouch`) | `overhead_kick` `sp_overhead` `celebrate_backflip` `sp_scissor` |
| `fly` | 0.90 · `takeoff`@0.10 · `contact`@0.45 · `land`@0.80 | 0: `crouch` · 0.45: `fly` · 0.80: `tuck` · 0.90: `crouch` | `sp_flying` `sp_header` |
| `cheer` | 1.0 순환 | `cheer` + `dy` ±0.04 (2 Hz) | `cheer` `victory` `flex` `celebrate_slide` `burn_hop` |
| `kneel` | 0.80 (끝에서 멈춤) | 0: `ready` · 0.80: `kneel` | `kneel_down` `defeat_tantrum` `bow` |
| `sit` | 0.80 (끝에서 멈춤) | 0: `ready` · 0.80: `sit` | `sit_down` `sit_idle` |
| `stunned` | 1.6 순환 | `stunned` + `chest` rz ±6° (0.6 Hz) | `stun` `block` |
| `shocked` | 0.4 순환 | `stunned` + 팔다리 전부 `rx` ±8° (14 Hz, 뼈마다 위상을 달리) | `shocked` |

순환 이동은 클립이 아니라 식으로 쓴다(`proc.locomotion`). `φ` = 걸음 위상(0 = 왼발 디딤), `θ = 2πφ`:

```
uplegL.rx = −A × cos θ + B        uplegR.rx = +A × cos θ + B          (왼발 디딤 φ = 0 에서 왼다리가 앞)
legL.rx   = K × max(0, sin θ)     legR.rx   = K × max(0, −sin θ)      (뒤로 넘어가는 다리의 무릎이 굽는다)
armL.rx   = +S × cos θ            armR.rx   = −S × cos θ              (팔은 다리와 반대)
forearmL.rx = forearmR.rx = −E    chest.rx = lean,  chest.ry = 6° × cos θ,   hips.dy = −bob × |sin θ| − sink

gait        A    B    K    S    E    lean  bob    sink
walk        22   −4   30   18   20   3     0.010  0
run         38   −8   65   35   75   10    0.020  0.02
sprint      50   −12  85   50   88   18    0.025  0.03
dribble     34   −8   60   30   70   14    0.020  0.03
backpedal   −20  −4   30   14   40   −4    0.010  0.03      (A 가 음수 — 다리가 거꾸로 돈다)
strafe_l/r  uplegL.rz = +14 × cos θ, uplegR.rz = +14 × cos θ, 무릎 K 25, 그 밖은 ready 자세   (strafe_r 은 θ 에 π 를 더한다)
```

**덧입힘** (`proc.overlay`) — 클립이 있든 없든 건다. 믹서가 뼈를 움직인 뒤 해당 뼈의 `quaternion` 에 정규 회전을 곱한다(15.3절의 식으로 로컬로 바꿔서).

| 이름 | 하는 일 |
|---|---|
| `look_ball` | 머리가 공을 본다. 몸 기준 좌우 ±60° · 위아래 ±25° 로 자르고 `head` 60% · `neck` 25% · `spine2` 15% 로 나눈다. 세기 0.7, 10 Hz 로 뒤따른다. 공이 등 뒤(100° 넘게)면 0 으로 |
| `header_nod` | 접촉 6틱 전 `chest` rx −22° · `head` rx −16° (젖힘) → 접촉 틱에 `chest` +32° · `head` +24° (내려찍음) → 8틱에 걸쳐 0 |
| `reach_ball` | 두 팔(`armL` `armR`)을 어깨 → 공 방향으로 돌리고 `forearm` 을 80% 편다. 세기는 다이빙의 앞 60% 동안 0 → 1 |
| `charge_lean` | 세기 `k`: `chest` (−8°, −12°, 0) × k, `armL` rz +20° × k — 슛을 모으며 몸을 젖힌다 |
| `charge_ki` | 세기 `k`: `hips.dy` −0.10 × k, `chest` rx +10° × k, `armL` rz +18° × k, `armR` rz −18° × k, 두 `forearm` rx −60° × k |
| `pant` | `chest` rx 14° + 3° × sin(2π × 1.6t), `head` rx 10° |
| `head_down` | `head` rx 28°, `chest` rx 10° |
| `strain` | 세기 `k`: `chest` rz ±1.5° × k 의 떨림(18 Hz), `hips.dy` −0.03 × k |

- 절차 클립도 `meta` 를 가지므로 14.2절의 일곱 방법이 그대로 적용된다(`sync` 는 `ev` 에, `stride` 는 `proc.locomotion` 에).
- 수치는 출발점이다. `?scene=viewer&ph=1&clip=proc:<이름>` 으로 보며 다듬되 **이름과 이벤트는 바꾸지 않는다.**

---

### 14.8 동작 층 (`src/gfx/chars/motion.js`)

`Animator` 위에 붙는 층이다 (`animator.mo`). 있으면 `Animator.sync` · `tick` 이 그쪽으로 가고, 없으면(읽지 못함) 14.1–14.2 의 두 층 섞기가 그대로 그린다. `chars.js` 는 `ensureLib` 에서 글자 그대로의 `import('./chars/motion.js')` 로 늦게 읽고, 선수마다 `new Motion(animator, { quality })` 를 붙인다.

- `_syncActor`: `yaw = mo.yaw(p, yaw, frame, tp, alpha)`(보이는 방향 용수철) → 뿌리를 놓은 뒤 `mo.lean(root)`(기울임 · 디딤발 축의 뿌리 옮김) → 자세(`sync`) → 다시 뿌리 · `mo.lean(root)` → 보이면 `mo.post()`(발 IK · 디딤발 기록) → `updateMatrixWorld`.
- 바탕 층 하나 + 관성 섞기(5차 곡선, 섞는 시간은 `MOTION.blend` 표), 걸음 섞임(속도 · 방향 · 위상; 서기 ↔ 걸음 무게와 사슬 속도는 2차 임계 감쇠 용수철), 이어지는 덧입힘(바라보기 · 맞은 흔들림 · 버둥 · 발 IK — IK 는 높음 · 최고 품질만). 프레임마다 새 객체를 만들지 않는다.
- **접촉 프레임 약속**: `kick` · `strike` 에 들어갈 때의 섞임은 sim 의 상태 시계(`stateTick`)로 진행하고 시간은 접촉까지 남은 틱 × 0.85 이하 — 다리 · 골반 · 몸통은 접촉 틱 앞에서 섞임이 끝나 그 프레임은 클립 그대로다(팔 · 손만 `armT` 0.1 s). 차는 발은 animmap `kickFoot` 이 sim `footFor` 와 같은 식으로 들어올 때 고른다.
- 동작 상태(킥 · 공중 · 타격 · 밀치기 · 슬라이딩 · 필살기 · GK 다이빙 · 회피 · 돌기)에서는 보이는 방향의 차 · 기울임 · 뿌리 옮김 · 아래몸 비틀기가 접촉(시작) 틱까지 0 이 된다 — 그 프레임의 방향 · 자리는 sim 그대로. 보이는 방향은 sim 방향을 넘어서지 않는다(넘침 없음); 앞먹임은 보간한 sim 방향의 프레임 미분이라 느린 선수(`p.ts`) · 슬로에도 맞다.
- 디딤발 잡기(`MOTION.pivot`): 몸(sim)이 거의 서 있을 때 자세가 바뀌며 디딘 발이 움직이는 몫을 보이는 뿌리 쪽으로 지우고(최대 0.4 m, `vmax` 로 되돌림), 멈춤 · 출발 섞임 동안 옮겨 가는 발을 두 뼈 IK 로 들어 한 걸음 딛게 한다. 걸음 클립의 발이 서기보다 높으면 골반을 내린다(`ground`, 최대 0.09 m).
- probe 가 읽는 칸: `animator.layerW`(바탕 층이 다 들어온 몫), `locoDomW`(걸음 섞임의 으뜸 클립 무게), `fadeLen`, `cur.name` · `cur.tau`.
- 수치 · 전후 측정 · 다음 팀을 위한 동작 칸: ANIM 13장.

## 15. 정규 클립의 리타깃 (three.js)

공용 클립은 어느 뼈대의 것도 아닌 **정규 클립**으로 저장되어 있다: 뼈마다 "쉬는 자세에서 모델 축 기준으로 얼마나 돌았나"(`D`)와 골반의 이동(골반 높이의 배수). 이것을 영웅마다의 뼈대에 맞는 `THREE.AnimationClip` 으로 굽는 일은 `src/gfx/animlib.js` (담당 `anim`)가 이미 한다. **gfx-chars 는 다시 구현하지 않고 `lib.clip()` · `lib.action()` 을 쓴다.** 이 장은 그 계산을 못 박아 두는 것이고, `procanim.js` 는 절차 자세를 같은 식으로 굽는다.

### 15.1 낱말

- **모델 공간**: 영웅 모델 뿌리(`Object3D`)의 로컬 공간. +Y 위, +Z 앞, +X 캐릭터의 왼쪽, 발밑이 원점, 단위 m.
- **쉬는 자세**: 스킨의 바인드 자세(A 자세). 영웅 GLB 는 `skeleton.boneInverses` 에서 얻는다 — 지금 어떤 자세로 움직이고 있어도 된다.
- 뼈 `b` 에 대해: `L_b` = 로컬 회전, `L_b(rest)` = 쉬는 자세의 로컬 회전, `W_b(rest)` = 쉬는 자세의 모델 공간 회전, `P_b` = **부모의 쉬는 자세 모델 공간 회전** (부모가 뼈가 아니면 — `Armature` 노드 등 — 모델 뿌리까지의 로컬 회전을 곱한 것). `W_b(rest) = P_b · L_b(rest)`. 쿼터니언은 `(x, y, z, w)`, 곱 `a · b` 는 "b 를 먼저, a 를 나중에"다(three 의 `a.multiply(b)`).

### 15.2 뼈 이름의 정규화

정규 이름 22개(이 순서가 `KEYS`):

```
hips  spine  spine1  spine2  neck  head
shoulderL  armL  forearmL  handL      shoulderR  armR  forearmR  handR
uplegL  legL  footL  toeL             uplegR  legR  footR  toeR
```

`boneKey(name)` (`animlib.js` 가 내보낸다) 의 규칙:

1. 이름에서 `:` 나 `|` 앞을 떼고(`mixamorig:` 등) 소문자로 바꾼 뒤 영문자 · 숫자만 남긴다.
2. 좌우: `left` / `right` 가 있으면 `L` / `R`. 그 낱말을 지운 나머지로 부위를 본다.
3. `end` · `front` · `top` 으로 끝나면 정규 뼈가 아니다(`head_end` `headfront`) — 소문자 이름 그대로 둔다.
4. 부위: `hips|pelvis` → `hips` · `spine` + 끝의 숫자(없거나 0 → `spine`, 1 → `spine1`, 2 이상 → `spine2`) · `chest` → `spine2` · `neck` → `neck` · `head…` → `head` · `shoulder|clavicle` → `shoulder` · `forearm|lowerarm` → `forearm` · `hand` → `hand` (손가락 이름이 섞이면 제외) · `arm` → `arm` · `upleg|thigh|upperleg` → `upleg` · `toe` → `toe` · `foot` → `foot` · `leg|calf|shin` → `leg`. 위에서부터 보고 처음 맞는 것. 좌우가 있는 부위에 좌우가 없으면 정규 뼈가 아니다.
5. **척추는 이름이 아니라 순서로 다시 붙인다**: 골반에서 자식 쪽으로 `spine*` 를 따라가며 가까운 순으로 `spine` · `spine1` · `spine2` (둘뿐이면 `spine` · `spine2`, 하나면 `spine`). Meshy 뼈대는 번호가 거꾸로라서(`Spine02` 가 골반 바로 위) 이렇게 한다.

Meshy 뼈대의 대응: `Hips`→`hips` · `Spine02`→`spine` · `Spine01`→`spine1` · `Spine`→`spine2` · `neck`→`neck` · `Head`→`head` · `LeftShoulder`→`shoulderL` · `LeftArm`→`armL` · `LeftForeArm`→`forearmL` · `LeftHand`→`handL` · `LeftUpLeg`→`uplegL` · `LeftLeg`→`legL` · `LeftFoot`→`footL` · `LeftToeBase`→`toeL` (오른쪽도 같다). 같은 정규 이름이 둘이면 먼저 나온 뼈가 이긴다.

`Chars.getBone(id, key)` 의 `key` 가 이 정규 이름이다. `getAnchor` 의 이름은 뼈로 이렇게 푼다: `hips`→`hips` · `chest`→`spine2` · `head`→`head` · `top`→`head` 위로 0.25 m × 키 비율 · `handL/R`→`handL/R` · `footL/R`→`footL/R` 과 `toeL/R` 의 가운데 · `root`→배우의 뿌리.

### 15.3 식

**꺼내기** (묶음 GLB → 정규 클립. `animlib.js` 의 `canonFromGroup`): 묶음에 든 기준 뼈대의 쉬는 자세는 노드의 값이다.

```
D_b(t) = P_b · L_b(t) · L_b(rest)⁻¹ · P_b⁻¹
```

- 뜻: 뼈의 로컬 회전 변화 `L(t) · L(rest)⁻¹` 를 모델 축으로 옮긴 것. 부모가 쉬는 자세일 때 이 뼈가 모델 축 기준으로 `D` 만큼 돈다.
- 이웃한 키끼리 내적이 음수면 부호를 뒤집어 이어지게 한다(보간이 먼 길로 돌지 않게).

**되돌리기** (정규 클립 → 어떤 뼈대의 로컬 회전. `animlib.js` 의 `build`):

```
L_b(t) = P_b⁻¹ · D_b(t) · P_b · L_b(rest)  =  P_b⁻¹ · D_b(t) · W_b(rest)
```

- `P_b` · `W_b(rest)` 는 **대상 뼈대의** 것이다: `W_b(rest)` = `boneInverses[b]` 의 역행렬에서 떼어 낸 회전, `P_b` = 부모 뼈의 그것(부모가 뼈가 아니면 모델 뿌리까지 노드의 로컬 행렬을 곱한 것의 회전).
- 정규 클립에 그 뼈의 트랙이 없으면 `D = 단위` 곧 `L_b = L_b(rest)` 로 **못 박는다** — 22개 뼈 모두에 트랙이 있어야 앞 클립의 자세가 남지 않는다.
- 대상 뼈대에 없는 정규 뼈는 건너뛴다. 정규 뼈가 아닌 뼈(손가락 · `head_end`)는 건드리지 않는다.
- 쉬는 회전이 모두 단위인 뼈대(13.3절의 대역 인형)에서는 `P = W(rest) = 단위` 라서 `L_b = D_b` 다.

### 15.4 골반의 이동

수평 이동은 클립을 만들 때 이미 뺐다(`index.json` 의 `travel` · `mps` 에 적혀 있고 캐릭터는 시뮬레이션이 옮긴다). 남은 것은 골반의 위아래와 작은 흔들림이다.

```
꺼내기:    m(t) = P_h ⊗ ( T_h(t) − T_h(rest) ) × ( S_h / hipY_src )
되돌리기:  pos_h(t) = M_h⁻¹ ⊗ ( restPos_h + m(t) × hipY_rig )
```

- `T_h` = 골반 노드의 로컬 이동, `P_h` = 그 부모의 쉬는 모델 공간 회전, `S_h` = 부모까지의 크기(Meshy 의 `Armature` 는 0.01), `hipY_src` = 기준 뼈대의 쉬는 골반 높이(1.05 m). 곧 `m` 은 **모델 축 기준, 골반 높이의 배수**다.
- `restPos_h` = 대상 뼈대의 쉬는 골반 자리(모델 공간), `hipY_rig` = 그 y 값, `M_h` = 골반의 부모의 쉬는 모델 공간 **행렬**(크기 포함 — 그래서 `Armature` 가 0.01 이어도 맞는 로컬 단위가 나온다).
- 다리가 긴 영웅은 그만큼 크게, 짧은 영웅은 작게 움직인다. 발이 땅에 붙는 정도가 뼈대마다 같아진다.
- 14.2절의 "높이는 누가 주는가"는 이 트랙이 만든 골반의 y 를 프레임마다 고쳐 쓰는 것이다(믹서 뒤에 `hips.position.y` 를 다시 쓴다).

### 15.5 굽기 · 캐시 · 거울상 · 절차 자세

- 뼈마다 `new QuaternionKeyframeTrack(bone.name + '.quaternion', times, values)` — 정규 클립의 키 시각을 그대로 쓴다(다시 샘플링하지 않는다). 골반에 `new VectorKeyframeTrack(hips.name + '.position', times, values)`. 이것들로 `new AnimationClip(name, meta.dur, tracks)`, `clip.userData.meta = lib.meta(name)`.
- 트랙은 뼈의 **이름**으로 묶인다. 한 모델 안에서 뼈 이름이 겹치지 않아야 하고(영웅 GLB · 대역 인형 모두 그렇다), `AnimationMixer` 의 뿌리는 그 모델이어야 한다. `SkeletonUtils.clone` 으로 복제한 모델도 이름이 같으므로 같은 클립을 쓴다.
- **캐시**: 뼈대의 서명(뼈 수 + 뼈 이름과 `boneInverses` 값의 FNV-1a 해시)마다 `이름 → AnimationClip`. 같은 영웅의 복제들, 같은 체형의 대역 인형들은 한 번만 굽는다. 한 클립을 굽는 값은 0.2 ms 안팎이라 처음 쓸 때 구워도 되지만, `Chars.load` 가 14.3–14.5절의 이름 가운데 그 경기에 쓸 것을 미리 구워 둔다(첫 필살기에서 멈칫하지 않게).
- **`lib.action(mixer, name, model)`** 은 순환 여부(`meta.loop` → `LoopRepeat`, 아니면 `LoopOnce` + `clampWhenFinished`)와 권장 배속을 넣어 준다. 애니메이터는 `action.time` 을 직접 넣으므로(14.1절) `action.paused = true`, `timeScale` 은 쓰지 않는다.
- **거울상**: 정규 클립에서 좌우 뼈의 트랙을 맞바꾸고 회전을 `(x, y, z, w) → (x, −y, −z, w)`, 골반 이동의 `x → −x`. `index.json` 의 `{ n, mirror }` 줄은 `animlib` 이 읽을 때 뒤집는다(메타의 `pts` · `travel` 은 이미 뒤집어 적혀 있다).
- **받기**: `createAnimLib(THREE, { base: 'assets/clips/', fetch })` 의 `fetch` 에 `ctx.assets` 를 감싼 함수를 준다(`{ ok, json(), arrayBuffer() }` 를 흉내 낸다) — manifest 로 없는 파일을 거르고 로딩 진행률에 잡힌다. `lib.init()` 은 `index.json` 이 없으면 던지므로 `Chars.load` 가 잡아서 "클립 없음" 모드(절차 자세만)로 간다. 있으면 `lib.load()` 로 묶음 열두 개(1.6 MB)를 모두 받는다.
- **절차 자세의 굽기** (`procanim.js`): 14.7절의 표를 정규 클립과 같은 모양 `{ dur, rot: Map<정규 이름, { times: Float32Array, q: Float32Array }>, root: { times, p } | null }` 으로 만들고(열쇠 자세 사이를 1/30초 간격으로 미리 샘플링한다), 15.3 · 15.4절의 되돌리기 식으로 굽는다. 뼈대 읽기(쉬는 자세 · `P` · `W` · `hipY`)는 `animlib` 과 같은 방법으로 `procanim.js` 안에 따로 둔다(클립 묶음이 없어도 돌아야 하므로 `lib` 에 기대지 않는다).
- **검증** (`?scene=viewer` 가 `__hk.viewer.check()` 로 낸다): 영웅 한 명에 `shot` 을 접촉 시각에 세웠을 때 오른발 등(`footR` 과 `toeR` 의 가운데)의 모델 공간 자리가 `lib.pointOn(model, 'shot', 'contact').p` 와 3 cm 안에서 같고, `idle` 의 0초에 두 발의 y 가 ±2 cm 안이며, 대역 인형과 진짜 영웅에 같은 클립을 틀었을 때 손 · 발의 자리 차이가 키의 6% 안이다.

> 요청(담당 `anim`): `animlib.js` 에 `lib.addCanonical(name, canonClip, meta)` 를 더해 주면 절차 자세도 같은 캐시 · 같은 `lib.clip()` 으로 쓸 수 있다. 없어도 위 방법으로 돈다.

---

## 16. 테스트 · 디버그 계약

자동화(도구 넷, 스크린샷, 남의 실험실 장면)가 믿고 쓰는 것을 정한다. URL 매개변수(16.1절), 실험실 장면(16.2절), `window.__hk`(16.3절), 그리고 `tools/` 의 네 도구(16.4–16.7절)다.

- 빌드가 없으므로 디버그 기능은 배포본에도 그대로 들어 있다. 대신 **매개변수가 없으면 아무 일도 하지 않고**, 디버그로 바꾼 값은 저장하지 않는다.
- 도구가 만드는 것(스크린샷 · 보고서 · 실패한 경기)은 모두 `herokick/.work/` 아래에 둔다(`.gitignore` 에 이미 있다). 소스 폴더에 쓰지 않는다.
- 도구의 끝 코드는 넷 모두 같다: `0` 통과(경고는 있어도 된다) · `1` 검사 실패 · `2` 쓰는 법이 틀렸거나 돌릴 수 없음(인자 오류, Playwright · Chromium 없음, 서버를 못 띄움).

### 16.1 URL 매개변수 (`src/core/params.js`)

```js
export const PARAM_SPEC                               // { [name]: { type, values?, min?, max?, def } } — 아래 표를 옮긴 것. 표의 순서 = 열쇠 순서
export function parseParams(search)                   // → Params (깊게 얼린 객체). 던지지 않는다
export function matchIntentFromParams(params, settings)   // → { type: 'match', config, context }   loadData() 뒤에만. config 는 8.1절의 모양
export function withOverrides(settings, params, bus)  // → 설정 보기. 읽기는 URL 값이 먼저, setSetting 이 그 열쇠를 바꾸면 URL 값을 버린다
export function paramsToSearch(obj)                   // → '?scene=match&home=kor…'  PARAM_SPEC 순서로 쓴다. 도구 · 실험실이 주소를 만들 때
```

```
Params {
  …표의 이름: 읽은 값 (주소에 없으면 undefined — 쓰는 쪽이 `?? 기본값` 으로 읽는다. 12.8절의 params.ffwd ?? 0)
  camArg: number[6] | undefined      cam=fixed:… 의 여섯 수
  do: Scenario[] | undefined         8.7절의 시나리오 객체로 푼 것 (special= 은 끝에 덧붙는다)
  raw: { [name]: string }            주소에 적힌 그대로
  warnings: string[]                 무시하거나 고친 매개변수의 까닭
}
```

**읽는 규칙.**

- 형: `bool` 은 `1 true on yes` → 참, `0 false off no` → 거짓, 값 없이 이름만 있으면(`?mute`) 참. `int` · `num` 은 수로 읽고 `min`–`max` 밖이면 **잘라 넣는다**. `enum` 은 표의 값 가운데 하나. `id` 는 모양(`/^[a-z0-9_]+$/`)만 보고, 데이터에 있는지는 `loadData()` 뒤에 쓰는 쪽(`matchIntentFromParams`, 실험실 장면)이 본다. `str` 은 그대로.
- 틀린 값은 버리고(`undefined`), 잘라 넣은 값은 고친 값을 쓴다. 어느 쪽이든 `params.warnings` 에 한 줄을 넣고 `console.warn('[hk:core] 매개변수 <이름>=<값>: <까닭>')` 을 낸다. **`console.error` 는 내지 않는다** — 틀린 주소 때문에 스크린샷이 실패하지 않게 하고, 엄격하게 보고 싶으면 `shot.mjs --strict-warn` 을 쓴다(16.5절).
- 모르는 이름도 경고한다(오타를 잡으려고). `_` 로 시작하는 이름(`?_=123` 같은 캐시 깨기)은 조용히 무시한다.
- 데이터에 없는 id(`home=xyz`)는 `matchIntentFromParams` 가 기본값으로 바꾸고 같은 방식으로 경고한다.
- 매개변수는 **이번 실행에만** 쓰인다. `quality` · `cutin` · `camdist` · `autoswitch` 는 `withOverrides` 가 `ctx.settings` 위에 덮을 뿐 `herokick.settings` 에 쓰지 않는다(12.1절의 `ctx.settings`). 설정 화면에서 그 값을 바꾸면 덮개가 벗겨지고 바꾼 값이 저장된다.

**(가) 장면 고르기**

| 이름 | 형 · 값 | 없을 때 | 뜻 |
|---|---|---|---|
| `scene` | enum `title` `menu` `match` `viewer` `fxlab` `stagelab` `camlab` `uilab` `audiolab` `simview` | `auto=match` 면 `match`, 아니면 `menu` | 처음 들어갈 장면(11.8절). `title` 은 `scene=menu&screen=title` 의 줄임이다 — `parseParams` 가 `scene: 'menu'`, `screen: 'title'` 로 바꿔 넣는다. `boot` 는 고를 수 없다 |
| `screen` | enum — 1.10절의 화면 15개 이름 | `'title'` | 메뉴 장면은 `ui.flow(params.screen ?? 'title')` 로 시작한다. 흐름이 시작할 수 없는 화면(`vs` `loading` `pause` `halftime` `result`)이면 경고하고 `title`. `uilab` 은 15개 모두를 받는다 |
| `auto` | enum `match` | — | 메뉴 없이 바로 경기 (BRIEF 9장의 `?auto=match&home=kor&away=fra&pitch=moon&seed=1&ffwd=12`) |
| `demo` | bool | 거짓 | 메뉴 장면이 흐름을 건너뛰고 AI 대 AI 관전 경기를 끝없이 잇는다. `i` 번째 경기의 시드는 `seed + i`, 팀 둘과 경기장은 `makeRng(seed + i, 'demo')` 로 고른다(`mode: 'demo'`). 아무 키나 화면을 누르면 `ui.flow('title')` 로 간다. 오래 돌리기 시험에도 쓴다 |
| `mock` | bool | 거짓 | 경기 장면이 `sim` 대신 `src/dev/mockmatch.js` 의 회전목마(18.3절)로 상태와 사건을 만든다. 시뮬레이션 없이 렌더 모듈 여섯을 12.8절의 배선 그대로 돌리는 받침 |
| `stub` | str — `ai` · `specials` 를 쉼표로 | — | 경기 장면이 `sim` 대신 `makeSim({ ai, specials })`(18.2절)로 만든 시뮬레이션을 쓰되, 고른 쪽을 `FallbackAI` · `FallbackSpecials` 로 바꾼다. `dev=1` 일 때만 듣는다 |
| `load` | str — `.work/` 아래 경로 | — | `simview` 가 `simtest` 가 남긴 실패한 경기(`.work/simtest/fail-<seed>.json`, `serialize` 의 결과)를 `deserialize` 해서 그 틱부터 보여 준다. `.work/` 밖의 경로는 거절한다 |

**(나) 경기 설정** — `auto=match` · `scene=match` · `demo` · `fxlab` 의 실제 경기가 읽는다. `matchIntentFromParams` 가 8.1절의 `config` 로 옮긴다.

| 이름 | 형 · 값 | 없을 때 | `config` 의 칸 · 뜻 |
|---|---|---|---|
| `home` | id — 팀 id 또는 `dream0` `dream1` `dream2` | `'kor'` | `home`. `dreamN` 은 저장된 `herokick.dream.N` 의 `CustomLineup` (없으면 경고하고 기본값) |
| `away` | id — 같음 | `'fra'` | `away`. `home` 과 같으면 roster 순서의 다음 팀 |
| `pitch` | id — 경기장 id 또는 `random` | `PITCH_DEFAULT` | `pitch`. `random` 은 `makeRng(seed, 'pitch')` 로 고른다 |
| `seed` | int 또는 str | `1` | `seed` (11.5절의 `hashSeed` 가 문자열도 받는다) |
| `half` | int 10…600 (초) | `BALANCE.match.halfSeconds` | `halfSeconds` |
| `diff` | enum `easy` `normal` `hard` `legend`, 또는 `<팀0>,<팀1>` | `'normal'` | `difficulty` |
| `human` | enum `none` `0` `1` `both` | `auto=match` · `scene=match` 는 `0`, `demo` · `fxlab` 은 `none` | `humans` — 사람이 조종하는 팀. 스크린샷 도구는 언제나 `human=none` 을 붙인다(16.5절) |
| `device` | enum — `DEVICES` 에서 `script` 를 뺀 것 | 터치 화면이면 `touch`, 아니면 `kb` | `humans[0].device`. 두 번째 사람은 `pad0` (첫 사람이 `pad0` 이면 `pad1`) |
| `mode` | enum `quick` `practice` `demo` | `'quick'` | `mode`. 컵은 메뉴에서만 시작한다 |
| `dummy` | enum `still` `defend` `attack` | `'still'` | `mode=practice` 일 때 `practice = { infiniteKi: true, dummy, noClock: true }` |
| `hazards` | bool | `BALANCE.modes.options.hazards` | `options.hazards` |
| `cutin` | enum `full` `short` `off` | `ctx.settings.cutin` | `options.cutin` |
| `intro` | bool | **거짓** | `options.intro`. 주소로 여는 경기는 입장을 건너뛰어 `ffwd` 의 초가 킥오프 정렬부터 센다 |
| `golden` | bool | 참 | `options.golden` |
| `kispeed` | enum `normal` `fast` | `'normal'` | `options.kiSpeed` |
| `kifull` | bool | `BALANCE.modes.options.kiStartFull` | `options.kiStartFull` |
| `autoswitch` | enum `always` `assist` `off` (`on` = `always`) | `ctx.settings.autoSwitch` | `options.autoSwitch` |
| `debug` | bool | 거짓 | `debug` (틱마다 불변식 검사) — 아래 (바)에도 있다 |

`context` 는 `{ mode, cup: null, lesson: null, fromParams: true }` 다. 주소로 연 경기가 끝나면 경기 장면이 돌려준 `Summary` 로 `ui.after(summary, intent)` 를 불러 결과 화면을 거쳐 메뉴로 간다.

`special=<id>` 가 있으면 `matchIntentFromParams` 는 그 필살기의 주인이 경기에 들어오게 팀을 고친다: 주인의 팀이 `home` 도 `away` 도 아니면, `home` 이 주소에 없을 때는 `home` 을, 있을 때는 `away` 를 주인의 팀으로 바꾼다.

**(다) 진행 조작**

| 이름 | 형 · 값 | 없을 때 | 뜻 |
|---|---|---|---|
| `ffwd` | num 0…3600 (초) | `0` | 첫 프레임 전에 `round(초 × 60)` 틱을 사건 없이 돌린다 (10.5절) |
| `do` | str — 아래 짧은 문법 | — | 빨리 감기 뒤, 첫 프레임 전에 차례로 `sim.debugScenario` (12.8절) |
| `special` | id — 필살기 id | — | `do` 의 끝에 `{ type: 'special', id }` 를 덧붙인다. 위의 팀 고치기도 한다 |
| `speed` | num 0.1…8 | `1` | `loop.setSpeed` (10.5절). 디버그 전용 |
| `freeze` | bool | 거짓 | 첫 프레임을 그린 뒤 `loop.setPaused(true)`. 그 뒤로는 `__hk.step(n)` 으로만 나아간다 (16.3절) |
| `fps` | enum `30` `60` | `60` | 렌더 프레임의 상한. `30` 이면 `requestAnimationFrame` 두 번에 한 번 그린다. 시뮬레이션은 언제나 60Hz 다 (17.5절) |

`do` 의 짧은 문법 — 항목을 `;` 로 잇는다. 수는 `Number()` 로 읽고, 틀린 항목은 경고하고 건너뛴다. `{` 로 시작하는 항목은 JSON 그대로의 시나리오다(주소에서는 `encodeURIComponent` 한다).

```
special:<id>                         → { type: 'special', id }
ki:<v>   ki:<team>:<v>   ki:max      → { type: 'ki', team?, value }        max = BALANCE.ki.max
ball:<x>:<y>:<z>[:<vx>:<vy>:<vz>]    → { type: 'ball', x, y, z, vx, vy, vz }   (속도를 빼면 0)
give:<player>                        → { type: 'give', player }
place:<player>:<x>:<z>[:<yaw>]       → { type: 'place', player, x, z, yaw }
hit:<attacker>:<victim>:<kind>       → { type: 'hit', attacker, victim, kind }
knockdown:<player>                   → { type: 'knockdown', player }
shot:<player>:<charge>               → { type: 'shot', player, charge }
goal:<team>                          → { type: 'goal', team }
clock:<secondsLeft>                  → { type: 'clock', secondsLeft }
hazard:<idx>                         → { type: 'hazard', idx }
phase:<halftime|fulltime|golden>     → { type: 'phase', phase }
```

예: `?auto=match&human=none&seed=3&ffwd=20&do=ki:max;give:3;shot:3:0.95&freeze=1`.

**(라) 화면 · 소리**

| 이름 | 형 · 값 | 없을 때 | 뜻 |
|---|---|---|---|
| `cam` | enum `broadcast` `top` `side` `goal0` `goal1` `free` `fixed:<x>,<y>,<z>,<tx>,<ty>,<tz>` | `'broadcast'` | `camera.setMode(mode, arg)` (12.5절). `fixed:…` 는 `cam: 'fixed'`, `camArg: [6 수]` 로 푼다 |
| `camdist` | enum `near` `normal` `far` | `ctx.settings.camera` | `camera.setPreset` |
| `quality` | enum `low` `mid` `high` `ultra` `auto` | `ctx.settings.quality` | 품질 단계 (17.1절) |
| `mute` | bool | 거짓 | `audio.setMuted(true)`. 잠금 풀기는 그대로 한다(17.5절의 길을 시험하려고) |
| `touch` | bool | — | 참이면 터치 패드를 늘 보인다(12.6절). 거짓이면 터치 화면에서도 숨긴다 |
| `hud` | bool | 참 | 거짓이면 `#hk-root` 에 `hk-nohud` 를 붙여 HUD · 터치 · 컷인 층을 숨긴다(깨끗한 스크린샷용). 화면 이펙트 층은 그대로 |
| `assets` | bool | 참 | 거짓이면 `ctx.assets` 가 빈 목록(`{ v:1, files:{} }`)으로 시작한다 — 브라우저에서 "에셋 0개" 길을 시험한다(13장) |
| `ph` | bool | 거짓 | 참이면 영웅 GLB 를 무시하고 모두 대역 인형으로 만든다(경기 · 보기 장면 모두) |
| `lang` | enum `ko` | `'ko'` | 화면 글자는 한국어 하나뿐이다. 다른 값은 경고하고 `ko` |

**(마) 실험실** (16.2절)

| 이름 | 형 · 값 | 없을 때 | 쓰는 장면 |
|---|---|---|---|
| `hero` | id — 영웅 id | `'yi_sunsin'` | `viewer` (보일 영웅), `fxlab` (원소 · 기의 시전자) |
| `clip` | str — 클립 이름 또는 `proc:<이름>` | `'idle'` | `viewer` |
| `t` | num 0… (초) | — | `viewer`: 그 시각에 멈춘다. 없으면 돈다 |
| `fx` | str — `fx.presets()` 의 이름 | — | `fxlab`: 그 이펙트를 1.5초마다 경기장 가운데에 낸다 |
| `element` | enum — `ELEMENTS` | `'fire'` | `fxlab` |
| `item` | str | 그 실험실의 첫 항목 | `stagelab` `camlab` `audiolab` 의 항목 id (16.2절 표) |

**(바) 디버그**

| 이름 | 형 · 값 | 없을 때 | 뜻 |
|---|---|---|---|
| `debug` | bool | 거짓 | `config.debug`(불변식 검사) + 디버그 덮개를 켠 채로 시작 + `[hk:…]` 디버그 줄(2.5절) |
| `perf` | bool | 거짓 | 덮개의 성능 판을 펴고 `__hk.perf.start()` 를 첫 프레임부터 (17.3절) |
| `dev` | bool | 거짓 | 없는 렌더 모듈을 빈 구현으로 대신한다(12.8절). `stub` 을 듣는다 |

### 16.2 실험실 장면 (`viewer` · `fxlab` 과 그 밖)

실험실은 담당마다 자기 것을 혼자 확인하는 장면이다. 메뉴에는 나오지 않고 주소(`?scene=…`)로만 연다. 모두 11.8절의 장면 모양(`{ id, enter, exit }`)에 아래 `Lab` 을 더한다.

```js
// 실험실 장면이 enter 에서 만들어 ctx.debug.register 로 __hk.lab 과 __hk.<id> 에 건다 (16.3절)
Lab {
  id                          // 'viewer' | 'fxlab' | 'stagelab' | 'camlab' | 'uilab' | 'audiolab' | 'simview'
  items()                     // → [{ id, label }]  고를 수 있는 항목
  current                     // 지금 항목 id
  async show(id, opts)        // 그 항목을 띄운다. 첫 프레임까지 그린 뒤 풀린다
  pause(on), seek(seconds)    // 시간이 흐르는 항목만. 아니면 빈 함수
  async check()               // → LabCheck.  자동 검사. 검사할 것이 없으면 { ok: true, items: [] }
}
LabCheck { ok: bool, items: [{ name, ok: bool, value, limit, skipped: bool, note }] }    // ok = skipped 가 아닌 항목이 모두 ok
```

- `enter` 는 주소의 항목(아래 표)을 `show` 하고 `ctx.debug.markReady('lab')` 를 부른다 — 그때 `__hk.ready` 가 풀린다.
- 조작판은 `ctx.debug.panel(id, spec)` (16.3절)으로 `#hk-system` 오른쪽에 붙인다. 공통 키: `[` · `]` 앞 · 뒤 항목, `Space` 멈춤, `,` · `.` 한 프레임 뒤 · 앞(멈춘 동안), `Esc` 메뉴로.
- 실험실의 조작판 글자는 만드는 사람용이라 그 파일 안에 한국어로 직접 쓴다(2.4절의 "화면 글자는 `text.js`" 의 예외). 게임 화면을 보여 주는 부분(HUD · 컷인 · 화면)은 진짜 `text.js` 를 쓴다.
- 실험실은 경기의 결과에 기대지 않는다. 시뮬레이션이 아직 없으면 회전목마(18.3절)로 대신한다.

| 장면 | 담당 | 읽는 매개변수 | 항목 (`items()`) | 하는 일 | `check()` |
|---|---|---|---|---|---|
| `viewer` | gfx-chars | `hero` `clip` `t` `ph` `quality` | `lib` 의 클립 이름 전부 + `proc:` 자세 (14.7절) | 대역 인형과 영웅을 나란히 세워 같은 클립을 튼다(영웅 GLB 가 없으면 대역만). 뼈 · 접촉점 · 발밑 격자를 겹쳐 그린다 | 아래 `ViewerCheck` |
| `fxlab` | gfx-fx | `special` `fx` `element` `pitch` `hero` | 필살기 104 + `fx.presets()` | `special=` 이면 진짜 경기로 그 필살기를 되풀이한다(아래). `fx=` 이면 그 이펙트만 낸다 | `fx.count().particles ≤ ctx.quality.maxParticles`, 되풀이 한 바퀴에 `special` 의 다섯 단계가 모두 났는가 |
| `stagelab` | gfx-stage | `pitch` `quality` `cam` `item` | 경기장 8곳. `item` 은 `day` `night` (조명). 조명을 켠 저녁 `lit` 은 핫케이크 리그의 경기만 쓴다(`stage/venue.js` `litNight`) | 경기 없이 `stage.setBackdrop(pitch)` + 카메라를 천천히 돌린다. 해저드의 붙박이 모습과 예고를 차례로 켠다 | `stage.info()` 가 17.2절의 그 단계 예산 안인가(드로 콜 · 삼각형 · 질감 메모리), 없어서 도형으로 대신한 소품 수(경고만) |
| `camlab` | gfx-camera | `item` `special` | 샷 이름: `broadcast` + `CAMERAS` 다섯 + `chase` `clash` `goalNet` `goalOrbit` `perfectDodge` `intro` `wide` | 회전목마의 해당 장면(18.3절)을 돌리며 그 샷을 건다(`camera.cut`) | 샷 동안 공과 조종 선수가 화면 안에 있었는가(GDD 12.2) — `stage.worldToScreen` 으로 프레임마다 |
| `uilab` | ui | `screen` `item` `touch` | 화면 15개 + `hud:<회전목마 장면>` + `cutin:<영웅 id>` | 화면은 `mockSummary` · 가짜 대진표로 채워 띄운다. HUD 는 회전목마로 돌린다 | 글자 넘침: `ui-` `hud-` `ci-` `tp-` 클래스 요소 가운데 `scrollWidth > clientWidth + 1` 인 것, `t()` 가 열쇠를 그대로 돌려준 것(없는 글자) |
| `audiolab` | audio | `item` `mute` | `audio.names()` + 음악 id | 누르면 튼다. 화면을 처음 누를 때 잠금을 푼다 | 합성 조리법마다 `OfflineAudioContext` 로 0.5초를 그려 NaN · 무음(최대 진폭 < 0.001) · 넘침(최대 진폭 > 1.0)을 찾는다. 잠금 없이 돈다 |
| `simview` | tools | (나) 의 경기 매개변수 · `speed` `load` | 없음 (경기 하나) | three 없이 2D 캔버스로 경기를 내려다본다: 선수 원 · 방향 · 상태 이름, 공과 예측 궤적, 개체, 해저드, 사건 글줄 | `cfg.debug` 의 불변식 위반이 없었는가 |

**`viewer` 의 검사** (`__hk.viewer.check()`, 15.5절의 검증):

| `name` | 무엇 | 한도 | 영웅 GLB 가 없을 때 |
|---|---|---|---|
| `shotContact` | `shot` 을 접촉 시각에 세웠을 때 오른발 등(`footR` 과 `toeR` 의 가운데)과 `lib.pointOn(model, 'shot', 'contact').p` 의 거리 | 0.03 m | `skipped` |
| `idleFeet` | `idle` 0초의 두 발 높이 차 | 0.02 m | 대역 인형으로 잰다 |
| `phVsHero` | 같은 클립(`shot` `run` `atk1` `sp_overhead`)의 같은 시각에 대역과 영웅의 손 · 발 자리 차의 최댓값 ÷ 키 | 0.06 | `skipped` |
| `bones` | 13.3절의 필수 뼈 가운데 없는 것의 수 | 0 | `skipped` |
| `tris` | 영웅 메시의 삼각형 수 | 15,000 | `skipped` |
| `clips` | `lib.names()` 가운데 이 모델에 굽기를 실패한 것의 수 | 0 | 대역 인형으로 잰다 |

`__hk.viewer` 는 `Lab` 에 더해 `{ hero, clip, time, placeholder, setHero(id), setClip(name), setTime(seconds) }` 를 가진다. `setHero` · `setClip` 은 Promise 이고 다 그린 뒤 풀린다.

**`fxlab` 의 되풀이.** `special=<id>` 면 `matchIntentFromParams` 로 경기를 만들고(그 필살기의 주인이 홈 팀이 되게 — 16.1절, `human=none`, `cutin` 은 주소대로) `debugScenario({ type: 'special', id })` 를 건다. `special{phase:'end'}` 뒤 90틱이 지나면 **같은 시드로 `createMatch` 를 다시 하고** 렌더 모듈의 `end()` → `begin(새 match)` 를 부른 뒤(영웅이 같으니 `load` 는 다시 하지 않는다) 다시 건다. 시뮬레이션이 그 필살기를 아직 못 하면(`debugScenario` 가 `false`, 또는 300틱 안에 `special{phase:'cutin'}` 이 없음) 경고 한 줄을 남기고 회전목마의 `special:<kind>:<archetype>` 장면으로 대신한다(18.3절). `fx=<preset>` 은 `stage.setBackdrop(pitch)` 위에 그 이펙트를 1.5초마다 `fx.spawn(preset, {x:0,y:0,z:0}, { element })` 한다.

### 16.3 `window.__hk` · 디버그 덮개 · 오류 모으기 (`src/core/debug.js`)

```js
export function installDebug(ctx)     // main.js 가 boot 전에 한 번 (12.8절). window.__hk 와 ctx.debug 를 만들고 오류 듣기를 건다
```

```
ctx.debug = {
  warn(tag, msg, data)        // __hk.warnings 에 넣고 console.warn('[hk:<tag>] <msg>'). 같은 tag + msg 는 한 번만 찍고 count 만 올린다
  error(tag, err)             // __hk.errors 에 넣고 console.error. 오류 화면은 띄우지 않는다(띄우는 것은 부른 쪽)
  panel(id, spec)             // 디버그 조작판. spec = { title, rows: [{ id, label, kind: 'button'|'toggle'|'slider'|'select'|'text', value, min, max, options, onChange }] }
                              //   → { set(rowId, value), remove() }.  #hk-system 오른쪽에 쌓인다. 덮개를 숨기면 같이 숨는다
  register(name, value)       // __hk[name] 을 건다. value 가 함수면 getter 로 건다. 장면이 바뀌면 그 장면이 건 이름은 풀린다
  markReady(what)             // 장면이 "다 그렸다"고 알린다 → __hk.ready 가 풀리고, 처음이면 <html data-hk="ready">
}
```

**`window.__hk` 의 모양** — 이름과 뜻이 계약이다. 도구는 여기에 적힌 것만 쓴다.

```
__hk = {
  v: 1                                    이 모양의 판 번호
  ready: Promise<void>                    지금 장면이 첫 프레임(실험실은 첫 항목)을 그리면 풀린다. 장면이 바뀌면 새 Promise 로 갈아 끼운다
  readyState: 'loading'|'ready'|'error'   <html data-hk> 와 같다 (2.6절)
  nextReady(): Promise<void>              다음 장면 전환 뒤의 ready
  scene: string                           지금 장면 id
  params: Params                          16.1절
  ctx                                     12.1절의 ctx (콘솔에서 들여다보기용. 도구는 아래 이름을 쓴다)
  match · stage · chars · fx · camera · ui · audio · loop     getter — ctx 의 같은 이름 (없으면 null)
  stubs: string[]                         빈 구현으로 대신한 모듈 이름 (12.8절)
  warnings: Entry[]                       최대 500 (넘으면 앞에서 버린다)
  errors: Entry[]                         최대 200
  timings: { boot, data, assetsInit, firstScene, firstFrame }    performance.now() 의 ms — 17.4절의 예산과 견준다
  info()                                  → Info (아래)
  setQuality(name)                        'low'|'mid'|'high'|'ultra'|'auto'.  withOverrides 처럼 저장하지 않는다
  loseContext(ms = 500)                   WEBGL_lose_context 로 컨텍스트를 잃었다가 ms 뒤 되찾는다 (17.5절의 시험)
  perf: { start(), stop() → PerfReport, last: PerfReport|null }     17.3절
  overlay: { show(), hide(), toggle(), visible }
  shot: { async prepare(opts), done(), stats() → { colors, mean } }  스크린샷 앞뒤 정리 (아래)
  async capture() → string                캔버스만 PNG data URL 로 (그 자리에서 render 한 번 뒤 toDataURL)

  ── 경기 장면이 있는 동안 (경기 장면이 register 로 건다. 없을 때 부르면 Error('__hk: no match')) ──
  async step(n = 1)                       멈추고(멈춰 있지 않으면) tick n 번 + frame 한 번 (11.1절의 stepOnce). → { tick, simTick, phase }
  async stepUntil(pred, maxTicks = 1800)  pred(match, events) 가 참이 될 때까지 한 틱씩(그리기는 끝에 한 번). → 쓴 틱 수, 못 찾으면 −1
  async ffwd(seconds)                     경기 중간의 빨리 감기: 멈추고 step(match, [], { skipCine: true }) 을 사건을 버리며 돌린 뒤
                                          모든 렌더 모듈 resync + 그리기 한 번. → hashMatch
  scenario(s)                             s = 16.1절의 짧은 문법 문자열 또는 8.7절의 객체. debugScenario 뒤 resync. → bool
  resume()                                loop.setPaused(false)
  hash() → string                         sim.hashMatch(match)
  summary() → Summary                     sim.summarize(match)
  async restart(seed?)                    같은 config(시드만 바꿀 수 있다)로 경기 장면을 다시 연다. → nextReady
  events: Event[]                         마지막 600개 사건 (참조를 담는 고리 버퍼)

  ── 실험실 장면이 있는 동안 (16.2절) ──
  lab: Lab,  viewer · fxlab · stagelab · camlab · uilab · audiolab · simview: 그 장면의 Lab
}

Entry  { t: ms, tag, msg, stack: string|null, count: int }
Info   { renderer: stage.info(), quality: ctx.quality, fx: fx.count(),
         assets: { mode: 'manifest'|'unknown'|'empty', requested: int, missing: string[], bytes: int },
         memory: { textureMB, geometryMB }, fps: { avg, p90 }, steps: { avgUs } }
```

- `__hk.step` 이 있어서 `?freeze=1` 과 함께 쓰면 "N 틱 뒤의 한 장"을 정확히 찍을 수 있다. 렌더 프레임의 `alpha` 는 `step` 뒤 언제나 1 이다(보간 없이 그 틱의 상태).
- `shot.prepare(opts)` — `opts = { hideHud: false, settle: 2 }`. 덮개 · 조작판을 숨기고(스크린샷에 들어가면 안 된다), 루프를 멈추고, `settle` 프레임을 그린 뒤 풀린다. `hideHud` 면 `hk-nohud` 를 붙인다. `done()` 이 되돌린다(멈춘 것은 `prepare` 가 멈췄을 때만 푼다).
- `shot.stats()` — 캔버스를 64 × 36 으로 줄여 그린 뒤 색을 채널마다 4비트로 줄여 센 **서로 다른 색의 수**와 밝기 평균. 빈 화면 검사에 쓴다(16.5절).
- `info().memory.textureMB` 는 올라간 질감마다 `너비 × 높이 × 4 × (밉맵이면 4/3)` 의 합이다(압축 질감이 없으므로 이것이 맞다). `geometryMB` 는 `BufferAttribute` 바이트의 합.

**오류 모으기.**

| 무엇 | 어디로 | `<html data-hk>` |
|---|---|---|
| `window` 의 `error`, `unhandledrejection` | `errors` (`tag: 'window'`) | 그대로 |
| `document` 의 `securitypolicyviolation` (CSP 위반) | `errors` (`tag: 'csp'`, `msg` = 막힌 지시어와 주소) | 그대로 |
| `console.error(…)` (누가 불렀든) | 원래대로 찍고 `errors` 에도 (`tag` 는 `[hk:<tag>]` 머리말이 있으면 그것, 없으면 `'console'`) | 그대로 |
| `console.warn(…)` | 원래대로 찍고 `warnings` 에도 (같은 규칙) | 그대로 |
| 부팅 실패 · 장면 `enter` 의 예외 · 루프의 예외 (11.1절) | `errors` + 오류 화면 (`ctx.ui.error(msg)`, ui 가 없으면 core 가 `#hk-system` 에 글자로) | `error` |

- `console.error` 는 **진짜 고장**에만 쓴다. 없는 에셋 · 틀린 매개변수 · 못 푼 GLB 는 경고다(13장, 16.1절). 이 규칙 덕에 "콘솔 오류 0" 이 통과 조건이 될 수 있다(16.5절).
- `debug.js` 는 다른 모든 모듈보다 먼저 듣기를 건다(`main.js` 의 맨 앞, `loadData` 보다 앞에서 `installDebug` 의 듣기 부분만 먼저 거는 것도 된다).

**디버그 덮개.** `#hk-system` 안의 `hk-debug` 상자. `` ` `` (Backquote) 키로, 터치 화면에서는 세 손가락으로 두 번 두드려 켜고 끈다. `debug=1` · `perf=1` 이면 켠 채로 시작한다. 보이는 것:

- 프레임: 마지막 120 프레임의 ms 막대그래프, 평균 · p90, 지금 품질 단계와 자동 조절의 마지막 결정(17.1절).
- 그리기: `stage.info()` 의 드로 콜 · 삼각형 · 질감 · 프로그램 수, `fx.count()`, `info().memory`.
- 경기: `tick` / `simTick`, `phase` · `phaseTick`, 시계, 점수, `cine` (`kind` `t/len`), `time.scale` · `time.vis` · `hitStop`, `cineQ` 길이.
- 살펴보는 선수(처음엔 팀 0 의 조종 선수): `state` · `sub` · `stateTick/stateLen` · `act` (JSON 한 줄) · `ki` · `poise` · `stamina` · `hitStop` · `ts` · `inv`.
- 공: `mode` · `owner` · 자리 · 빠르기 · `sp` 의 `stage`.
- 경고 수 · 오류 수(0 이 아니면 빨갛게), `stubs`.

덮개가 보일 때만 듣는 키 (경기 키와 겹치지 않게 `Alt` 를 누른 채로):

| 키 | 하는 일 |
|---|---|
| `` ` `` | 덮개 켜고 끄기 (`Alt` 없이) |
| `Alt`+`1`…`5` | 선수 0–4 를 살펴본다. `Shift` 를 더하면 5–9 |
| `Alt`+`P` | 멈춤 · 이어 하기 (일시정지 메뉴 없이) |
| `Alt`+`.` | 한 틱 나아가기 (`__hk.step(1)`) |
| `Alt`+`[` · `Alt`+`]` | 배속 ½ · ×2 (0.125…8, `loop.setSpeed`) |
| `Alt`+`F` | 10초 빨리 감기 (`__hk.ffwd(10)`) |
| `Alt`+`K` | 모두의 기력을 가득 (`scenario('ki:max')`) |
| `Alt`+`S` | 살펴보는 선수의 필살 슛(없으면 그 선수의 첫 필살기)을 지금 (`scenario('special:<id>')`) |
| `Alt`+`G` | 팀 0 의 골 (`scenario('goal:0')`) |
| `Alt`+`C` | 카메라 모드를 차례로: `broadcast` → `top` → `side` → `goal0` → `goal1` → `free` → `broadcast` |
| `Alt`+`Q` | 품질을 차례로: `low` → `mid` → `high` → `ultra` → `auto` (`__hk.setQuality`) |
| `Alt`+`M` | 소리 끄기 · 켜기 |
| `Alt`+`H` | HUD 숨기기 · 보이기 (`hk-nohud`) |
| `Alt`+`R` | 같은 설정으로 다시 시작 (`__hk.restart()`) |
| `Alt`+`L` | 마지막 오류의 stack 을 덮개에 펼치기 |

### 16.4 `tools/serve.mjs` — 정적 서버

```
node tools/serve.mjs [port] [--host 127.0.0.1] [--root <dir>] [--no-assets] [--quiet]
```

```js
export async function startServer({ port = 8765, host = '127.0.0.1', root, assets = true, quiet = false } = {})
// → { url: 'http://127.0.0.1:8765/', port, close(): Promise<void> }.   root 기본값 = 이 파일의 한 칸 위 (herokick/)
```

- 기본 포트 8765. `0` 이면 빈 포트를 고른다. 표준 출력의 **첫 줄은 언제나 주소 하나**다(`http://127.0.0.1:8765/`) — 다른 도구가 그 줄을 읽는다. node 22 의 `node:http` · `node:fs` · `node:crypto` 만 쓴다(설치할 것 없음).
- 받는 것: `GET` · `HEAD` 만(그 밖은 405). `/` 는 `/index.html`. 폴더 목록은 보여 주지 않는다(404).
- 경로 지키기: 주소를 풀고(`decodeURIComponent`, 실패하면 400) NUL · `..` 조각이 있으면 400, `realpath` 가 `root` 밖이면 403.
- 압축하지 않는다(로컬). 한 구간의 `Range: bytes=a-b` 는 206 으로 준다(소리 파일). 여러 구간이면 전체를 200 으로.
- 요청마다 한 줄(`GET 200 3ms /src/main.js`)을 찍는다. `--quiet` 면 4xx · 5xx 만 표준 오류로.

**MIME.**

| 확장자 | `Content-Type` |
|---|---|
| `.html` | `text/html; charset=utf-8` |
| `.js` `.mjs` | `text/javascript; charset=utf-8` |
| `.css` | `text/css; charset=utf-8` |
| `.json` | `application/json; charset=utf-8` |
| `.glb` | `model/gltf-binary` |
| `.gltf` | `model/gltf+json` |
| `.bin` | `application/octet-stream` |
| `.webp` `.png` `.jpg` `.jpeg` | `image/webp` `image/png` `image/jpeg` |
| `.svg` | `image/svg+xml` |
| `.ico` | `image/x-icon` |
| `.woff2` `.woff` `.ttf` | `font/woff2` `font/woff` `font/ttf` |
| `.mp3` `.ogg` `.wav` | `audio/mpeg` `audio/ogg` `audio/wav` |
| `.txt` `.md` | `text/plain; charset=utf-8` |
| 그 밖 | `application/octet-stream` |

**모든 응답의 머리말.** `Cache-Control: no-store` (고친 파일이 바로 보이게), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cross-Origin-Opener-Policy: same-origin`.

**HTML 응답의 CSP** — 한 줄, 이 순서 그대로:

```
Content-Security-Policy: default-src 'self'; script-src 'self' 'sha256-<H>'; style-src 'self'; img-src 'self' blob: data:; connect-src 'self' blob: data:; font-src 'self'; media-src 'self' blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
```

- `<H>` 는 그 HTML 안의 **유일한** `<script type="importmap">` 의 내용(여는 태그의 `>` 바로 뒤부터 `</script>` 바로 앞까지, 공백을 자르지 않은 바이트 그대로)의 SHA-256 을 base64 로 쓴 것이다. 파일을 고칠 때마다 다시 계산한다. 2.6절의 뼈대 그대로면 `'sha256-gh7NRJ7MEWdYUGMcXx0SUMJY93gUi2UqlztG1amlvwA='` 다.
- import map 이 없거나 둘 이상이거나, `src` 없는 다른 `<script>` 가 있으면 그 HTML 을 주지 않고 **500** 과 까닭 한 줄(`index.html: import map 이 2개 — 1개여야 한다`)을 준다. 2.1절의 규칙을 서버가 먼저 지킨다.
- `blob:` 은 GLB 안의 그림을 three 가 `blob:` 주소로 풀기 때문에 `img-src` · `connect-src` 에 있다(13.2절). `data:` 는 그려 낸 초상 · 컷인(`canvas.toDataURL`, 13.4절)과 GLB 안의 data URI 버퍼 때문이다. `style-src 'self'` 이므로 `<style>` · `style="…"` · `setAttribute('style', …)` 는 막히고 `el.style.x = …` 는 된다(2.1절).

**특별한 길.**

| 요청 | 응답 |
|---|---|
| `/assets/manifest.json` | 디스크의 파일을 무시하고 **요청마다** `buildManifest()` (`tools/manifest.mjs` 가 내보낸다)로 만든 것. 머리말 `X-HK-Manifest: generated` (13.1절) |
| `/assets/**` (`--no-assets`) | 목록은 `{ "v": 1, "files": {} }`, 그 밖의 `assets/` 파일은 모두 404 — "에셋 0개" 시험 |
| 디스크에 없는 `/css/*.css` | 200, 빈 본문, `text/css`, 머리말 `X-HK-Missing: 1` (2.6절 — 아직 안 만든 CSS 때문에 16.5절의 네트워크 규칙이 깨지지 않게) |
| 디스크에 없는 `/favicon.ico` | 204 |
| 그 밖에 없는 파일 | 404 |

```js
// tools/manifest.mjs
export async function buildManifest(assetsDir)     // → { v: 1, files: { '<assets/ 아래 상대 경로>': bytes } }  열쇠는 사전순. manifest.json 자신은 뺀다
// node tools/manifest.mjs  → herokick/assets/manifest.json 을 쓴다 (정적 호스팅에 올리기 전에 한 번)
```

### 16.5 `tools/shot.mjs` — 스크린샷

```
node tools/shot.mjs [--q '<주소의 ?뒤>']… [--preset <이름>] [--out .work/shots] [--name <파일 이름>]
                    [--size 1280x720] [--dpr 1] [--mobile] [--timeout 30000]
                    [--steps N] [--until '<식>'] [--max-ticks 1800] [--check-viewer] [--strict-warn]
                    [--no-assets] [--port 0] [--url <주소>] [--headed] [--keep] [--perf] [--context-loss]
```

- Playwright 는 `createRequire(import.meta.url)('playwright')` 로 받는다(이 기기에는 전역으로 깔려 있다. `tools/animlib/shot.mjs` 와 같은 길). 없으면 끝 코드 2.
- `--q` 하나가 PNG 한 장이다. 여러 번 줄 수 있다. `--q` 도 `--preset` 도 없으면 `--preset smoke`. 주소에 `mute` 가 없으면 `mute=1` 을 붙인다.
- 서버: `--url` 이 없으면 `startServer({ port, assets: !noAssets, quiet: true })` 를 같은 프로세스에서 띄운다(16.4절).
- 브라우저: `chromium.launch({ headless: !headed, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] })`. 컨텍스트: `viewport` = `--size`, `deviceScaleFactor` = `--dpr`, `locale: 'ko-KR'`, **`bypassCSP: false`** (진짜 CSP 로 시험한다). `--mobile` 이면 812 × 375, `dpr` 3, `isMobile: true`, `hasTouch: true`.
- 파일 이름: `--name` 이 있으면 그것, 없으면 주소를 `이름-값` 으로 바꿔 `_` 로 이은 것(120자에서 자름). `--out` 기본값은 `herokick/.work/shots/`. 같은 폴더에 `report.json` 을 쓴다.

**한 장을 찍는 차례.**

1. `page.on('console' | 'pageerror' | 'requestfailed' | 'response')` 를 건다.
2. `<base>index.html?<q>` 로 간다.
3. `document.documentElement.dataset.hk` 가 `loading` 이 아니게 될 때까지 기다린다(`--timeout`). `ready` 가 아니면 실패. 이어서 `await __hk.ready`.
4. `--steps N` 이면 `await __hk.step(N)`. `--until '<식>'` 이면 식을 그대로 문자열로 이어 붙여 `page.evaluate('__hk.stepUntil((m, ev) => (' + 식 + '), ' + maxTicks + ')')` — 페이지 안에서 `new Function` 을 쓰지 않는다(CSP). 결과가 −1 이면 실패. 식에서는 `m`(match) 과 `ev`(그 틱의 사건)를 쓴다. 예: `ev.some(e => e.type === 'special' && e.phase === 'release')`.
5. `await __hk.shot.prepare({ hideHud: 주소에 hud=0 })` → `requestAnimationFrame` 두 번 → `page.screenshot({ path })` (캔버스와 DOM 층 모두) → `__hk.shot.done()`.
6. `--check-viewer` 면 `await __hk.viewer.check()` 를 보고서에 넣는다.
7. `--context-loss` 면 `__hk.loseContext(500)` → 1.5초 → `__hk.step(30)` → `<이름>_restored.png` 를 한 장 더 찍는다.
8. `--perf` 면 멈추지 않은 채 300 프레임 동안 `__hk.perf.start()` / `stop()` 을 재어 보고서에 넣는다. **판정하지 않는다** — 소프트웨어 렌더러(SwiftShader)의 숫자는 기기의 숫자가 아니다. 17장의 예산은 진짜 기기에서 `?perf=1` 로 본다.

**실패 규칙** — 하나라도 걸리면 그 장은 FAIL 이다.

| # | 조건 |
|---|---|
| 1 | 콘솔 메시지의 형이 `error` 인 것이 하나라도 있다. 단 `Failed to load resource:` 로 시작하는 줄은 브라우저가 네트워크 실패를 찍은 것이므로 이 규칙 대신 4번으로 판정한다 |
| 2 | `pageerror` (잡히지 않은 예외) |
| 3 | 끝났을 때 `__hk.errors.length > 0` (CSP 위반 `tag: 'csp'` 포함 — 16.3절) |
| 4 | 같은 출처의 요청이 400 이상으로 끝났거나 `requestfailed`. 예외: `__hk.info().assets.mode === 'unknown'`(목록 없는 다른 서버를 `--url` 로 쓸 때만 생긴다)인 실행에서 `assets/**` 의 404 는 경고(13.1절) |
| 5 | 다른 출처로 나간 요청이 하나라도 있다(성공했어도) — 2.1절 |
| 6 | 시간 안에 `data-hk="ready"` 가 안 되거나 `error` 가 됐다 |
| 7 | 주소에 `dev=1` 이 없는데 `__hk.stubs` 가 비어 있지 않다 (`dev=1` 이면 경고) |
| 8 | 캔버스가 있는 장면(`match` `viewer` `fxlab` `stagelab` `camlab` `simview`)에서 `__hk.shot.stats().colors < 8` — 빈 화면. 다른 장면은 경고 |
| 9 | `--check-viewer` 의 `ok` 가 거짓 |
| 10 | `--until` 이 `maxTicks` 안에 참이 되지 않았다 |
| 11 | `--strict-warn` 인데 `__hk.warnings` 가 비어 있지 않다. 없으면 경고는 앞의 20줄만 찍고 통과한다 |

**프리셋.**

| `--preset` | 찍는 것 |
|---|---|
| `smoke` | `scene=title` · `auto=match&human=none&seed=1&ffwd=12` · `auto=match&human=none&home=kor&away=fra&pitch=moon&seed=1&ffwd=12` (BRIEF 9장) |
| `pitches` | 경기장 8곳: `auto=match&human=none&pitch=<id>&seed=1&ffwd=20&hud=0` |
| `specials` | 원형 22 + 궁극기: 원형마다 roster 순서로 첫 필살기, 궁극기는 첫 궁극기. 한 필살기에 두 장 — 컷인 한가운데(`--until 'm.cine && m.cine.kind === "cutin" && m.cine.t >= m.cine.len / 2'`), 임팩트 박자(`--until` 사건 `special{phase:'release'}`). 주소는 `auto=match&human=none&cutin=full&special=<id>` |
| `specials-all` | 필살기 104 를 `scene=fxlab&special=<id>` 로, 임팩트 박자에 한 장씩 |
| `viewer` | `scene=viewer&hero=yi_sunsin&clip=shot&t=<접촉 시각>` 과 같은 것에 `ph=1`. `--check-viewer` 를 켠다 |
| `labs` | 실험실 일곱의 기본 항목 |
| `ui` | `scene=uilab&screen=<이름>` — 화면 15개 |
| `mobile` | `--mobile` 로 `smoke` 의 경기 두 장 + `touch=1`, 그리고 세로(375 × 812)로 연 경기 한 장 — 가로 돌리기 덮개가 보여야 한다 |
| `zero` | `--no-assets` 로 `smoke` 의 경기 두 장 — 에셋 0개 |

**출력.** 한 장마다 한 줄: `PASS  auto-match_human-none_seed-1_ffwd-12.png  2.1s  dc=143 tri=212k warn=2` 또는 `FAIL  … 까닭`. 끝에 `shots 3 · pass 3 · fail 0`. `report.json`:

```
{ v: 1, started, base, chromium, shots: [{ name, query, file, ok, ms, reasons: string[], warnings: Entry[], errors: Entry[],
  console: [{ type, text }], network: [{ url, status, failure }], info: Info, timings, viewer: LabCheck|null, perf: PerfReport|null }] }
```

**PASS 는 "깨지지 않았다"는 뜻일 뿐이다.** 찍은 사람이 PNG 를 직접 열어 눈으로 본다(BRIEF 9장). 이 도구는 그 앞의 거름망이다.

### 16.6 `tools/simtest.mjs` — 화면 없는 대량 검사

node 에서만 돈다(브라우저 없음). `src/data/index.js` · `src/sim/index.js` · `src/sim/core.js` · `src/sim/fallback.js` · `src/sim/debug.js` · `tools/schema.mjs` 를 들여온다.

```
node tools/simtest.mjs [suite…] [--matches 40] [--seed 1] [--half 120] [--teams all|kor,fra,…] [--pitch all|<id>,…]
                       [--diff normal|all|<팀0>,<팀1>] [--no-hazards] [--equiv 6] [--determinism 4] [--debug]
                       [--stub ai,specials] [--min-tps 15000] [--targets warn|fail] [--profile] [--json <파일>] [--quiet]
```

| suite | 하는 일 |
|---|---|
| `data` | `validateData()` — 오류 0 이어야 한다. 경고는 찍는다 |
| `matches` | AI 대 AI 경기 `--matches` 판을 끝까지 돌리며 틱마다 아래 검사. 기본 |
| `specials` | 필살기 104 를 하나씩 `debugScenario` 로 걸어 흐름을 본다 |
| `inputs` | 사람 입력을 흉내 낸 경기와 버튼 계약(6장) 검사 |
| `equiv` | 8.3절 4번의 같음 — 화면 없는 실행 · 컷인 길이 · 빨리 감기가 달라도 세계가 같은가 |
| `determinism` | 8.3절 1 · 5 · 7번 — 같은 시드 같은 결과, 직렬화를 거쳐도, 번갈아 돌려도 |
| `physics` | GDD 18장의 계산 표를 시뮬레이션으로 재현해 견준다 |
| `perf` | 처리량과 한 틱의 시간 (17.3절) |
| `all` | 모두 |

suite 를 적지 않으면 `data matches equiv determinism`.

**`matches` 의 짝짓기.** `i` 번째 경기(0부터): `home = teams[i % 8]`, `away = teams[(3i + 1) % 8]` (같으면 다음 팀), `pitch = pitches[i % 8]` (`--pitch` 로 좁힐 수 있다), `seed = --seed + i`, `difficulty` 는 `--diff` (`all` 이면 네 단계를 돌아가며), `halfSeconds = --half`, `headless: true`, `humans: []`, `debug: --debug`. `teams` · `pitches` 는 roster · `pitches.js` 의 순서.

**틱마다 보는 것** (실패하면 그 경기를 멈추고 FAIL 한 줄, `serialize(match)` 를 `.work/simtest/fail-<seed>.json` 에 남긴다 — `?scene=simview&load=…` 로 연다):

| 검사 | 조건 |
|---|---|
| `finite` | 선수의 `x y z vx vy vz yaw ki stamina poise`, 공의 `x y z vx vy vz wx wy wz`, `time.scale`, `clock.ticks` 가 모두 유한한 수. 600틱마다 `match` 전체를 훑어 `NaN` · `Infinity` · `undefined` · 함수가 없는지(4장의 직렬화 규칙) |
| `bounds` | 공: `|x| ≤ field.halfLength + goal.depth + 0.5` (24.5), `|z| ≤ field.halfWidth + 0.5` (14.5), `−0.05 ≤ y ≤ 120`. 선수: `|x| ≤ field.halfLength − player.radius + 0.001` (21.6), `|z| ≤ field.halfWidth − player.radius + 0.001` (13.6), `−0.05 ≤ y ≤ 30` — 20.1절의 경계. `out` 골키퍼도 이 안이다 |
| `shape` | `tools/schema.mjs` 의 `checkMatch` (4장의 칸 · 형 · 범위: `state ∈ STATES`, `0 ≤ ki ≤ ki.max`, `0 ≤ stamina ≤ 100`, `ball.owner` 와 `p.hasBall` 이 맞음 — 가진 선수가 정확히 0 또는 1 명)와 그 틱 사건마다 `checkEvent` (9장의 `type` · 칸, `ev.tick === match.tick`) |
| `stuck` | 한 선수가 같은 `state` 에 600 세계 틱 넘게 (`idle` `move` `emote` `out` 은 빼고) · `charge` 가 `max(shot.autoReleaseTicks, special.power.chargeMaxTicks) + 10` 넘게 · `gkHold` 가 `gk.hold.hardMaxTicks + 10` 넘게 · `special` 이 900 넘게 |
| `stall` | `play` 에서 공에 아무도 닿지 않은(`kick` `trap` `possession` `ballBody` `catch` `parry` 사건이 없는) 틱이 `match.stall.noTouchTicks + 60` 넘게 — 드롭볼이 났어야 한다 |
| `phase` | 화면 없는 실행에서 `play` 가 아닌 단계가 `phaseLen + 5` 틱 넘게, `match.cine` 의 `len > 0`, `cineQ.length > 8` |
| `end` | `play` 틱이 `2 × halfTicks + golden.noGkAtTicks + 3600` 을 넘도록 `ended` 가 안 됨 — 끝나지 않는 경기 |
| `goal` | `goal` 사건의 틱이나 그 앞 틱에 공이 골라인을 넘어 골문 안(`|z| ≤ field.goal.halfWidth`, `y ≤ field.goal.height`)에 있었다 — 아니면 유령 골 |
| `score` | 점수가 줄지 않고, 늘 때마다 `goal` 사건이 있다 |

**경기 묶음의 지표** — 경기마다 `summarize` 와 사건에서 센다. 분당 값은 `play` 단계의 틱 ÷ 3600 으로 나눈다.

| 지표 | 세는 법 | 목표 (`BALANCE.match.targets`) |
|---|---|---|
| `goalsPerMatch` | `score[0] + score[1]` | `[4, 7]` × `half / 120` |
| `specialsPerTeam` | `Team.stats.specials` | `[10, 14]` × `half / 120` |
| `possessionChangesPerMin` | `possession` 사건 가운데 `prevTeam ≠ −1` 이고 `team ≠ prevTeam` 인 것 | `[8, 12]` |
| `knockdownsPerMin` | `knockdown` 사건 | `[4, 6]` |
| `passCompletion` | `Σ passesDone ÷ Σ passes` | `[0.62, 0.8]` |

- 묶음의 **평균**을 목표와 견준다. 목표는 전 · 후반 120초 기준이라 경기당 값은 `half / 120` 으로 늘이고 줄인다. 벗어나면 `--targets warn`(기본)은 WARN, `fail` 이면 FAIL. 목표가 맞는지는 아직 아무도 재 보지 않았다(19장).
- 정규 시간 0 : 0 인 경기의 비율도 찍는다(BRIEF 9장의 "무득점 교착"). 25% 를 넘으면 WARN.
- **원형 덮기**: `special{phase:'release'}` 를 `kind:archetype` (궁극기는 `ultimate:<archetype>`)으로 센다. 묶음에서 한 번도 안 나온 원형은 WARN — AI 가 안 썼을 수도 있으므로 여기서는 실패가 아니다. 반드시 나야 하는 것은 `specials` suite 가 본다.

**`specials`.** 필살기마다 한 경기: 주인의 팀을 홈, roster 순서의 다음 팀을 원정, `seed = --seed`, `headless: true`, `debug: true`. `debugScenario({ type: 'special', id })` 가 `true` 이고, 900틱 안에 그 `id` 로 `special` 의 `cutin` → `windup` → `release` → (`impact` 0번 이상) → `end` 가 이 순서로 나고, `specialDenied` 가 없고, `end.reason` 이 9.6절의 값이어야 한다. 덧붙여 슛 · 궁극기는 `release` 와 `end` 사이에 `ball.mode === 'special'` 인 틱이 있고, 세이브는 `clash` 의 `start` · `result` 가 나고, `summon` 이 있는 필살기는 `summon` 의 `appear` · `leave` 가 나고, 모든 `entSpawn` 이 `end` 뒤 300틱 안에 `entEnd` 로 짝지어져야 한다. 같은 필살기를 `headless: false, options.cutin: 'full'` 로 한 번 더 돌려 `special{phase:'cutin'}.len` 이 `BALANCE.special.cutin` 의 값이고 정확히 그 틱 수 뒤에 `windup` 이 나는지 본다. 22 원형 + 궁극기 8 이 **모두** 통과해야 PASS.

**`inputs`.** (가) 흔들기: 두 팀 모두 사람(`humans` 둘)으로 놓고 `makeRng(seed, 'fuzz')` 로 만든 명령(누르는 길이 1–70틱, 연타, 스틱 아무 방향)을 넣으며 20판, 틱마다 위의 검사. (나) 버튼 계약 — 한 장면씩 세우고(`debugScenario`) 명령 열을 넣어 결과 사건을 본다:

| 장면 | 넣는 것 | 기대 |
|---|---|---|
| 공을 가짐 | `a` 를 1틱 | 10틱 안에 `pass{kind:'ground'}` |
| 공을 가짐 | `a` 를 `input.passHoldTicks` 틱 | 로빙 · 스루(`kind` 가 `lob` 또는 `through`) |
| 공을 가짐, 상대 진영 | `b` 를 30틱 누르고 뗌 | `shot`, `charge` 가 `30 / shot.chargeMaxTicks` ± 0.05 |
| 공을 가짐 | `b` 를 떼지 않음 | `shotCharged{stage:'auto'}` 가 `shot.autoReleaseTicks` 째에 |
| 공 없음, 상대 2 m 앞 | `a` 를 세 번(각 1틱, 사이 8틱) | `swing` 셋, `chain` 0 · 1 · 2 |
| 공 없음 | `c` 를 1틱 | `dodge{kind:'roll'}` |
| 기력 1 이상, 공을 가짐, 상대 진영 | `s` 를 1틱 | `special{phase:'cutin'}` (진짜 specials 일 때. `--stub specials` 면 `specialDenied{reason:'none'}`) |
| 사람 팀, 공이 동료에게 | `switch` 를 1틱 | `switchPlayer{auto:false}` |

**`equiv`.** 시드 `--equiv` 개마다 같은 AI 대 AI 설정을 네 가지로 돌린다: ① `headless: true` ② `headless: false`, `options.cutin: 'full'`, `options.intro: true` ③ `headless: false`, `cutin: 'short'` ④ `headless: false`, `cutin: 'off'`, 그리고 틱마다 `step(m, [], { skipCine: true })`. **확인점**은 킥오프 정렬이 끝나는 틱(`whistle{kind:'kickoff'}`)과 `play` 를 떠나는 `phase` 사건의 틱이고, 그때마다 `worldHash(match)` 를 적는다. 네 열이 모두 같아야 한다. 다르면 처음 갈라진 확인점의 번호 · 변형 · 두 해시와 그 순간 두 상태의 다른 칸(`tools/schema.mjs` 의 `diffMatch`)을 찍는다.

```js
// src/sim/debug.js (sim-core) — 8.3절 4번의 "세계"만 해시한다
export function worldHash(match)   // → 8자리 16진. hashMatch 의 재료에서 tick · simTick · phase 와 rng.cos 를 뺀 것 (score · 선수 · 공 · rng.sim · rng.ai)
```

**`determinism`.** 시드 `--determinism` 개마다: A 를 끝까지 돌리며 600틱마다 `hashMatch` 를 적는다. B 를 같은 설정으로 다시 → 같은 열. C 는 `tick = halfTicks` 에서 `deserialize(serialize(m))` 로 갈아 끼우고 이어 간다 → 같은 열. D 는 같은 프로세스에서 다른 시드의 경기와 한 틱씩 번갈아 `step` 한다 → 같은 열. 끝으로 `summaryHash = FNV-1a 32(JSON.stringify(summarize(m)))` 가 넷 모두 같아야 하고, 그 값을 찍는다(코드를 바꾼 뒤 결과가 바뀌었는지 사람이 비교하는 지문).

**`physics`.** GDD 18.1–18.3 의 표를 `tools/simtest/gdd18.json` (tools 가 GDD 에서 옮겨 적은 수)으로 두고, 경기장마다 같은 상황을 `debugScenario`(`ball` · `place` · `shot` · `special`)로 세워 잰다. 거리 ±5% 또는 ±0.15 m 중 큰 쪽, 시간 ±3틱 안이면 PASS, 아니면 **WARN** — GDD 18장 스스로 "시뮬레이션의 결과가 아니라 계산"이라고 적었다. 차이는 design 이 보고 둘 중 하나를 고친다.

**`perf`.** 처리량: `matches` 와 같은 경기 4판을 돌린 틱 ÷ 걸린 초가 `--min-tps` (기본 15,000) 이상이어야 한다. `--profile` 이면 `makeSim({ ai: 잰다(ai), specials: 잰다(specials) })` 로 주입된 함수마다 `process.hrtime.bigint()` 를 감싸 `thinkAI` · `updateSpecials` · `onCine*` 의 평균 · p99 · 최대(µs)와 `step` 전체의 평균을 찍고 17.3절의 한도로 판정한다.

**`--stub ai,specials`** 는 고른 쪽을 `FallbackAI` · `FallbackSpecials` 로 바꿔 돌린다(18.2절). 남의 구현이 아직 없거나, 실패가 sim-core 의 것인지 가를 때 쓴다.

**출력.**

```
simtest  seed=1 matches=40 half=120 suites=data,matches,equiv,determinism  stub=-
[data]         PASS  validateData — 오류 0, 경고 2
[matches]      PASS  40/40 끝남 · NaN 0 · 경계 0 · 끼임 0 · 교착 0 · 유령 골 0
[matches]      WARN  goalsPerMatch 3.6 (목표 4–7)
[matches]      PASS  specialsPerTeam 11.2 (10–14)
[matches]      PASS  possessionChangesPerMin 9.4 (8–12) · knockdownsPerMin 4.8 (4–6) · passCompletion 0.71 (0.62–0.8)
[coverage]     WARN  원형 20/22 · 궁극기 6/8 — 안 나옴: save:time dribble:clone ultimate:vanish ultimate:giant
[equiv]        PASS  시드 6 × 변형 4 · 확인점 14
[determinism]  PASS  시드 4 · summaryHash 1:3f9a01c2 2:9c04e1aa 3:51d0b7e3 4:e2a7c019
result PASS (warn 2)  12.4s
```

- FAIL 줄에는 `seed= tick= player= state=` 와 다시 돌리는 명령(`node tools/simtest.mjs matches --matches 1 --seed 17 --debug`)을 붙인다.
- `--json <파일>`: `{ v: 1, args, suites: { <이름>: { status, checks: [{ name, status, value, target, detail }] } }, matches: [{ seed, home, away, pitch, score, ticks, summaryHash, metrics }], perf }`.
- `--quiet` 면 WARN · FAIL 줄과 마지막 줄만.

### 16.7 `tools/check.mjs` — 정적 검사

```
node tools/check.mjs [--require M0|M1|M2|M3|M4|M5] [--json <파일>]
```

파일을 읽기만 하고 고치지 않는다. 바깥 패키지 없이 돈다: 주석 · 문자열 · 템플릿 글자를 걷어 낸 사본에서 토큰을 찾고, `import … from '…'` · `export … from '…'` · `import('…')` 를 정규식으로 뽑아 상대 경로를 푼다. 보는 곳은 `index.html` · `css/**` · `src/**` 이고, `vendor/**` 와 `assets/**`(아래 `json` · `size` 규칙 빼고)는 보지 않는다.

| 규칙 | 대상 | 위반 | 등급 |
|---|---|---|---|
| `layer` | `src/**` | 2.2절의 들여오기 표를 어김. 맨 이름 `three` · `three/addons/…` 는 `src/gfx/three.js` 에서만. `src/sim/` 의 `index.js` 가 아닌 파일이 `./ai/` · `./specials/` 를 들여옴, `src/sim/ai/**` · `src/sim/specials/**` 가 `index.js` · `core.js` 를 들여옴 (18.2절) | FAIL |
| `dynamic-import` | `src/**` | 글자 그대로가 아닌 `import(…)`. 허용: `src/core/scenes.js` (11.8절의 허용 id 목록), `src/scenes/boot.js` (12.8절의 `SLOTS`), `src/data/index.js` (`node:fs/promises`) | FAIL |
| `sim-pure` | `src/sim/**` `src/core/rng.js` `src/core/math.js` | `Math.random` `Date` `performance` `window` `document` `globalThis` `self` `navigator` `localStorage` `setTimeout` `setInterval` `requestAnimationFrame` `fetch` `async` `await` `import(` (8.3절, 3.1절) | FAIL |
| `sim-order` | `src/sim/**` | 인자 없는 `.sort()` 는 FAIL. `for (… in …)`, `Object.keys` · `values` · `entries` 를 상태에 쓴 곳은 WARN — 순서에 기대지 않는지 사람이 본다 (8.3절 2번) | FAIL · WARN |
| `ext-url` | `src/**` `css/**` `index.html` | `http://` · `https://` · 프로토콜 없는 `//host` 가 주소로 쓰임. 예외: XML 이름공간 `http://www.w3.org/2000/svg` · `http://www.w3.org/1999/xhtml` · `http://www.w3.org/1999/xlink` (2.1절) | FAIL |
| `csp` | `src/**` `index.html` | `eval(` · `new Function` · `Function(` · 문자열을 받은 `setTimeout('…')` · `document.write` · `javascript:` · HTML 글자 속의 `<script` · `<style` · `style="` · ` on<이름>=` · `setAttribute('style'` (2.1절). `innerHTML =` 자체는 WARN — 바뀌지 않는 틀에만 쓰고 주소의 값을 넣지 않는다 | FAIL · WARN |
| `html` | `index.html` | 2.6절과 다름: `<html lang="ko" data-hk="loading">`, import map 정확히 하나이고 그 JSON 이 2.6절과 같음, `<script type="module" src="src/main.js">` 하나, 다른 `<script>` 없음, `hk-root` … `hk-system` 일곱 id, CSS 링크 일곱이 2.6절의 순서 | FAIL |
| `console` | `src/**` | `console.log` · `console.debug` · `console.info` · `debugger` 는 FAIL. 첫 인자가 `'[hk:` 로 시작하는 글자가 아닌 `console.warn` 은 WARN (2.5절) | FAIL · WARN |
| `exports` | 18.4절의 이정표 파일 | `--require Mx` 면 그 이정표까지의 파일이 모두 있고 표에 적힌 이름을 내보내야 한다(`export function|class|const NAME`, `export { … }`, `export default`). `--require` 가 없으면 있는 것 · 없는 것의 표만 찍는다 | FAIL · 정보 |
| `node-load` | `src/data/index.js` `src/sim/index.js` `src/core/rng.js` `src/core/math.js` | node 에서 실제로 `import()` 해 본다. 던지면 FAIL — 시뮬레이션은 DOM 없이 떠야 한다(BRIEF 3장) | FAIL |
| `names` | `src/**` `css/**` | 파일 이름이 `[a-z0-9_]+\.(js|css)` 가 아님. CSS 클래스 머리말(2.4절)이 파일의 주인과 다름 — `base.css` `hk-`, `intro.css` `ti-`, `k2.css` `menu.css` `match_menus.css` `modes.css` `k2-`, `hud.css` `hud-`, `touch.css` `tp-`, `cutin.css` `ci-`, `fx2d.css` `fx2d-` | FAIL · WARN |
| `text` | `src/**` (`src/ui/text.js` · `src/data/**` · `src/dev/**` · 실험실 장면 빼고) | 문자열 글자 안의 한글(`/[가-힣]/`). 주석과 `console.warn` 의 글자는 괜찮다 (2.4절) | WARN |
| `size` | `src/**` · `css/**` · `assets/heroes/*.glb` | 파일 하나가 150 KB 넘음은 WARN, `src/**` + `css/**` 합이 17.4절의 예산을 넘음은 FAIL, 영웅 GLB 가 600 KB 넘음은 WARN | FAIL · WARN |
| `render-ro` | `src/gfx/**` `src/ui/**` `src/audio/**` | `match.` 으로 시작하는 왼쪽 값에 `=` · `+=` · `-=` · `*=` · `/=` · `++` · `--` (렌더는 상태를 읽기만 한다 — 20.13절) | FAIL |
| `json` | `src/data/roster.json`, `assets/**/index*.json`, `assets/props/layouts.json` | `JSON.parse` 실패 | FAIL |
| `choreo` | `roster.json` · `balance.js` · `assets/clips/index.json` · 이 문서 | roster 가 쓰는 `kind/archetype` · `choreo.launch` · `guard` · `impact` · `camera` · 원소 · 소환물 가운데 명세 표(14.5절 (가)–(마), 20.6 · 20.9 · 20.10절, 13.5절의 소환물 표, `BALANCE.special.*` · `BALANCE.special.choreo.launch` · `BALANCE.fx.elements`)에 줄이 없는 것. 14장 표의 클립 칸 이름이 `index.json` 에 없는 것(14.6절의 2차 구매 · 만들 거울상 이름은 뺀다) (20.14절) | FAIL |

출력은 한 줄에 하나: `FAIL layer  src/gfx/fx/feel.js:3  '../../ui/text.js' 를 들여옴 — gfx 는 ui 를 들여오지 않는다 (2.2절)`. 끝에 규칙별 개수. `--json` 이면 `{ v: 1, files, results: [{ rule, level, file, line, msg }] }`.

`tools/schema.mjs` 가 내보내는 것 — simtest · `checkMock` (18.3절) · 실험실이 같이 쓴다:

```js
export const EVENT_FIELDS        // { [type]: string[] }  9장의 표를 옮긴 사건별 필수 칸
export function checkMatch(match)        // → string[]  4장의 칸 · 형 · 범위 위반 (비면 정상)
export function checkEvent(ev, match)    // → string[]  9장의 type · 필수 칸 · cls 가 9.9절의 자리에 붙었는가
export function diffMatch(a, b, limit = 20)   // → [{ path, a, b }]  두 상태의 다른 칸 (equiv · determinism 의 보고용)
```

---

## 17. 성능 예산과 모바일

목표는 BRIEF 3장 그대로다: **데스크톱 60 fps, 태블릿 · 폰 30 fps 이상.** 이 장의 숫자는 그 목표를 담당별로 나눈 예산이고, 첫 측정(M2 · M5, 18.4절) 뒤에 "요청"으로 고칠 수 있다.

### 17.1 품질 단계 (`src/gfx/quality.js`)

```js
export const TIERS = ['low', 'mid', 'high', 'ultra'];
export const QUALITY                                   // { low: {…}, mid: {…}, high: {…}, ultra: {…} } — 아래 표
export function detectTier(renderer, env)              // → 첫 단계.  env = { touch, dpr, cores, memoryGB, gpu }
export function resolveQuality(name, renderer, env)    // name = 'low'|'mid'|'high'|'ultra'|'auto' → ctx.quality
export function savedAuto(saved, gpu, touch, at)       // 저장된 herokick.autoTier 가운데 지금도 맞는 것 (11.4절)
export function createAutoQuality({ initial, step, fell, falls, good, touch })   // → { sample(gapMs, f), settle(), tier, step, memory, history, seen, reset() }
```

```
ctx.quality = {
  name: 'low'|'mid'|'high'|'ultra', auto: bool,
  step, bloomOff,                              자동 화질의 마지막 한 걸음이 정하는 것 (아래). 손으로 고른 화질과 손으로 만지는 기기에서는 '' · 거짓
  pixelRatio, renderScale,                     renderScale 는 그 걸음에서만 1 보다 작다 (0.85)
  shadows: bool, shadowMapSize, shadowCasters: 'none'|'players'|'near'|'all',
  outline: bool,
  post: { bloom: 0|0.5|1, grade: bool, fxaa: bool, msaa: 0|4 },
  particleScale, maxParticles, maxTrails, maxDecals,
  crowdDensity, propDensity, propMaxTris, textureMaxSize, anisotropy, netSegments: [u, v], weatherScale,
  frameTargetMs
}
```

| 값 | `low` | `mid` | `high` | `ultra` | 쓰는 곳 |
|---|---|---|---|---|---|
| `pixelRatio` | `min(dpr, 1.0)` | `min(dpr, 1.25)` | `min(dpr, 1.5)` | `min(dpr, 2.0)` | `Stage.resize` |
| `shadows` · `shadowCasters` | 끔 — 발밑 어두운 원판 (12.3절) | 선수 · 공 | 선수 · 공 · 골대 · 카메라 25 m 안의 소품 | 모두 | stage · chars |
| `shadowMapSize` · 방식 | — | 1024 · `PCFShadowMap` | 2048 · `PCFSoftShadowMap` | 4096 · `PCFSoftShadowMap` | `stage/lights.js` |
| `outline` | 끔 | 켬 | 켬 | 켬 | `chars/outline.js` |
| `post.bloom` | 0 (후처리 없음) | 0.5 (절반 해상도) | 0.5 | 1 (전체 해상도) | `post.js` |
| `post.grade` | `#hk-fx2d` 의 색 판으로 흉내 (12.2절) | 켬 | 켬 | 켬 | `post.js` |
| 계단 없애기 | 없음 | FXAA | FXAA | MSAA 4× (렌더 타깃 `samples: 4`), FXAA 끔 | `post.js`. 렌더러는 언제나 `antialias: false` |
| `particleScale` | 0.35 | 0.7 | 1.0 | 1.0 | fx — `BALANCE.fx.particleScale` 의 값 (`ultra` 도 balance.js 에 있다 — 20.14절) |
| `maxParticles` | 600 | 1,500 | 3,000 | 5,000 | fx |
| `maxTrails` · `maxDecals` | 8 · 16 | 16 · 32 | 32 · 64 | 48 · 96 | fx |
| `crowdDensity` | 0.25 | 0.5 | 1.0 | 1.0 | `stage/crowd.js` — 채운 자리의 몫을 정하는 값 (낮음에서도 열에 여덟쯤은 찬다: `crowd.js` `takenShare`) |
| `propDensity` | 0.4 | 0.7 | 1.0 | 1.0 | `stage/props.js` — **덤** 소품(13.5절의 `theme === pitch.id` 이지만 `look.props` 에 없는 것)을 놓는 비율. kit 과 `look.props` 의 소품은 언제나 놓는다 |
| `propMaxTris` | 1,500 | 3,000 | ∞ | ∞ | 덤 소품 가운데 이보다 무거운 것은 놓지 않는다 |
| `textureMaxSize` | 512 | 1024 | 2048 | 2048 | `gltf.js` — 받을 때 큰 그림을 캔버스로 줄여 올린다 |
| `anisotropy` | 1 | 2 | 4 | 8 | `loadTexture` (GPU 한도로 자른다) |
| `netSegments` | 12 × 6 | 20 × 10 | 28 × 14 | 36 × 18 | `stage/goals.js` — 그물 격자 |
| `weatherScale` | 0.3 | 0.6 | 1.0 | 1.0 | `stage/weather.js` |
| `frameTargetMs` | 33.3 | 터치 33.3 · 그 밖 16.7 | 16.7 | 16.7 | 자동 조절 |

- **판정을 알리는 그림**(해저드 예고 원, 조준 고리, 타이밍 고리, 낙하지점 고리, 발밑 고리)은 단계와 상관없이 언제나 그린다(GDD 14.4).
- 단계가 바뀌면 Stage 가 `ctx.quality` 를 새 객체로 갈아 끼우고 bus `'quality'` 를 낸 뒤 여섯 모듈의 `setQuality(q)` 를 부른다. 단계가 바뀌면 경기장 · 재질 · 셰이더를 새로 만들어 수백 ms 가 멈춘다. 그래서 자동 조절은 **경기 중에 그림을 바꾸지 않는다**: 경기 중에 늦으면 박자(11.1절)만 내려가고, 단계와 마지막 한 걸음은 경기와 경기 사이에 바꾼다. 핸드폰과 태블릿에서는 그것도 하지 않는다: 그림은 언제나 온전한 `mid` 다.

**첫 단계** (`detectTier`, 설정이 `auto` 일 때):

1. WebGL2 가 없으면 단계를 고르지 않고 오류 화면(2.1절).
2. `WEBGL_debug_renderer_info` 의 GPU 이름에 `SwiftShader` · `llvmpipe` · `Software` · `Basic Render` 가 들어 있으면 `low`.
3. 데스크톱: `herokick.autoTier` 가 맞으면(`savedAuto`) 그 단계(11.4절).
4. `navigator.deviceMemory ≤ 2` 이면 `low` (질감이 들어가지 않는다).
5. 주 포인터가 거친(`matchMedia('(pointer: coarse)')`) 기기는 **언제나 `mid`**. 코어 수와 지난 기록으로 내리지 않는다.
6. 그 밖(데스크톱)은 `high`. `ultra` 는 처음부터 고르지 않고 자동 조절이 올라가서만 닿는다.

**자동 조절** (`createAutoQuality`, 설정 또는 `?quality=` 가 `auto` 일 때만). 소유자의 조건은 '화질을 낮추지 말고 최적화만' 이다. 그래서 순서는 언제나 이렇다: 보이지 않는 절약 → 고른 느린 박자(60 → 40 → 30) → 그래도 안 되는 **데스크톱**에서만, 경기와 경기 사이에, 작은 한 걸음. **손으로 만지는 기기(핸드폰 · 태블릿)에서는 걸음이 없다**: 그림을 줄이는 것은 설정에서 사람이 고를 때뿐이다. 아래 표의 걸음은 모두 데스크톱의 것이다.

| 항목 | 규칙 |
|---|---|
| 재는 것 | 경기 장면이 돌고 장면에 들어온 지 2초가 지난 그림의 사이. 400 ms 를 넘는 한 장(탭 전환)과 컷인이 떠서 세계가 선 동안은 세지 않는다. 재기만 하고 경기 중에는 아무것도 바꾸지 않는다 |
| 버거운 경기 | 가장 느린 박자에서, 그림의 20 % 넘게 늦은 3초 묶음이 셋(9초) 이상이고 그 박자의 묶음 열에 넷을 넘을 때 |
| 누구의 것인가 | 늦은 그림마다 우리가 일한 ms 를 그림 사이의 시간으로 나눈다. 25 % 를 넘으면 처리기의 것이다. 잰 값은 처리기가 버거울 때 0.32 · 0.44 · 0.66(10 % · 가운데 · 90 %), 칩이 버거울 때 0.02 · 0.04 · 0.06 이다. 처리기의 것이 셋에 하나도 안 될 때만 칩의 탓으로 본다: 모르겠으면 해상도를 건드리지 않는 쪽으로 틀린다. 신호에서 밀린 시간과 울타리는 두 경우를 가르지 못해 쓰지 않는다 |
| 한 걸음 (`STEPS`) | 칩: 해상도 0.85. 처리기: 빛 번짐 끔(그리기 12번). **처리기가 버거울 때 해상도를 내리지 않는다**: 가벼워지지 않고 흐려지기만 한다. 해상도는 캔버스와 표적을 그대로 두고 한 부분에만 그려서 바꾸므로 새 메모리도 셰이더도 없다 (`post.setScale`) |
| 언제 | 경기가 끝날 때 `settle()` 이 한 번 정하고, 다음 경기의 로딩 화면 뒤에서 바뀐다 |
| 돌아오기 | 늦지 않은 경기가 셋 이어지면 온전한 그림을 다시 해 본다. 또 버거우면 그 수를 두 배로(6 · 12 · 24). 실행을 새로 해도 12시간이 지나면 걸음을 잊는다 |
| 단계 | `high` 에서 시작하므로 걸음 다음에 한 단계 아래로도 간다. 가벼운 경기가 이어지면 되돌아온다 |
| 손으로 만지는 기기 | 재기만 한다. `settle()` 은 언제나 `''` 이고, 옛 저장에 걸음이 남아 있어도 읽지 않는다 |

### 17.2 그리기 예산 (GPU)

경기 중(선수 10 · 필살기 하나가 날아가는 순간 포함)의 p95 값이다. `stage.info()` 와 `__hk.info().memory` 로 잰다.

| | `low` | `mid` | `high` | `ultra` |
|---|---|---|---|---|
| 드로 콜 | 120 | 200 | 300 | 400 |
| 삼각형 | 250 k | 600 k | 1.0 M | 1.5 M |
| 질감 메모리 | 64 MB | 128 MB | 192 MB | 256 MB |
| 셰이더 프로그램 | 40 | 60 | 70 | 70 |

`high` 의 드로 콜을 담당별로 나누면:

| 묶음 | 드로 콜 | 삼각형 | 담당 |
|---|---|---|---|
| 바닥 · 선 · 하늘 | 4 | 5 k | gfx-stage |
| 골대 둘 + 그물 둘 | 6 | 10 k | gfx-stage |
| 펜스 · 코너 깃발 · 벤치 · 전광판 (같은 GLB 는 `InstancedMesh` 하나 — 13.5절) | 8 | 20 k | gfx-stage |
| 관중석 + 관중 (인스턴스) | 6 | 60 k | gfx-stage |
| 테마 소품 | 40 | 60 k | gfx-stage |
| 선수 10 + 외곽선 10 | 20 | 300 k (영웅 15 k × 10 × 2) | gfx-chars |
| 공 · 그림자 점 · 높이 선 | 4 | 3 k | gfx-chars |
| 발밑 고리 · 화살표 · 이름표 · 충전 막대 | 30 | 2 k | gfx-chars |
| 이펙트 (입자 풀 · 꼬리 · 충격파 · 자국) | 60 | 80 k | gfx-fx |
| 소환물 · 개체 | 20 | 60 k | gfx-fx |
| 그림자 패스 | 40 | (위의 일부를 다시) | gfx-stage |
| 후처리 (블룸 밉 · 색 보정 · 출력 · FXAA) | 12 | — | gfx-stage |
| **합** | **250** | **약 600 k** | |

- 입자는 풀마다 재질 하나 · 그리기 하나다(인스턴스 또는 `Points`). 원소마다 따로 풀을 두어도 열 개를 넘지 않는다.
- 영웅 질감: 1024² 하나가 밉맵까지 5.3 MB, 열 명이면 53 MB. `low` 는 512² 로 줄여 13 MB.
- 대역 인형은 1명에 드로 콜 1 · 삼각형 1,200 이하(13.3절)라 영웅 모델이 없는 지금은 위 표보다 훨씬 가볍다.
- `stagelab` 의 `check()` 가 경기장 8곳을 단계마다 이 표와 견준다(16.2절).

### 17.3 CPU 예산

**시뮬레이션** (node 22, 데스크톱급 CPU 한 코어. 폰은 3–4배 느리다고 본다):

| 일 | 평균 | 한 틱의 최악 | 재는 곳 |
|---|---|---|---|
| `step` 전체 (사람 0, AI · 필살기 포함) | ≤ 60 µs | ≤ 1.5 ms | `simtest perf --profile` |
| `thinkAI` | ≤ 10 µs | ≤ 200 µs | 같음 (8.5절) |
| `updateSpecials` + `onCine*` | ≤ 8 µs | ≤ 300 µs | 같음 |
| 물리 · 격투 · 규칙 (나머지) | ≤ 40 µs | — | 같음 |
| 화면 없는 처리량 | ≥ 15,000 틱/초 | — | `simtest perf` |

대진표의 다른 경기는 `Runner.run(budgetMs = 8)` 의 예산으로 돈다(8.7절). `BALANCE.modes.cup.simTicksPerFrame` (600)은 상한일 뿐이고, 평균 60 µs 면 한 프레임에 약 130틱 — 60초 반 두 개짜리 경기 하나가 1초 남짓에 끝난다.

**렌더 프레임** (한 프레임의 CPU, 경기 중 평균):

| 일 | 데스크톱 `high` (16.7 ms 프레임) | 폰 `mid` (33.3 ms 프레임) |
|---|---|---|
| 경기 장면의 `tick` (한 프레임에 `step` 1–2 번 + 사건 배달) | ≤ 0.3 ms | ≤ 1.0 ms |
| stage (`sync` + `update`: 그물 · 관중 · 날씨) | ≤ 0.8 ms | ≤ 2.0 ms |
| chars (애니메이터 10명 · 뼈 · 표시) | ≤ 2.0 ms | ≤ 5.0 ms |
| fx | ≤ 1.5 ms | ≤ 3.5 ms |
| camera | ≤ 0.2 ms | ≤ 0.5 ms |
| ui.hud (바뀐 값만 DOM 에 쓴다) | ≤ 0.8 ms | ≤ 2.0 ms |
| audio | ≤ 0.3 ms | ≤ 0.8 ms |
| `stage.render` 의 CPU 쪽 (행렬 · 컬링 · 그리기 명령) | ≤ 3.0 ms | ≤ 8.0 ms |
| **합** | **≤ 8.9 ms** | **≤ 22.8 ms** |

- 나머지는 브라우저 · GPU 몫이다.
- **할당**: 매 프레임 함수에서 새 객체를 만들지 않는다(2.5절). 몸풀기(첫 30초) 뒤 경기 중의 힙 증가는 분당 1 MB 이하(`__hk.perf` 의 `heapMB`, Chromium 만).
- **긴 일**: 첫 킥오프 휘슬 뒤로는 50 ms 넘는 일(`PerformanceObserver('longtask')`)이 없어야 한다. 막이 걷힌 뒤에는 셰이더 0 개, 256×256 보다 넓은 그림 0 장(전광판의 다시 그리기만 빼고)이 목표다. 재는 도구는 `node tools/hitch.mjs --gate` 이고, 처음 쓰는 필살기에서 끊기면 이 규칙을 어긴 것이다.
  - 도전 모드 구장의 기둥 전광판(`stage/venue.js` `buildPost`)은 시계 토막(152×60)과 바뀐 숫자판(112×150)만 `copyTextureToTexture` 로 올린다. 시험판 7.1 까지는 권역 리그에서 초마다 512×274 를 통째로 올렸다(`career` 길이 전광판 없는 동네 경기만 걸어서 드러나지 않았다). 길 `civic` · `lit` 이 이것을 지킨다.
- **느린 기계의 한도** (`node tools/hitch.mjs quick --cpu 3 --gate`): 위의 한도는 이 서버의 빠르기로 재서 태블릿의 끊김을 놓쳤다(시험판 7). 둘째 한도 `LIMIT_SLOW` 는 세 배 느리게 하고, 벽시계 대신 **주 스레드가 실제로 돈 시간**으로 잰다. 다른 일이 도는 기계에서도 값이 덜 흔들린다.
  - `late` 10 %: 일이 그 순간의 박자를 넘긴 그림의 몫(마디마다). 루프가 '이 박자는 버티지 못한다' 고 보는 12 % 바로 아래다.
  - `longMs` 60 ms 를 넘는 일 0: 30 의 박자의 1.8배, 곧 끊김 기록(17.6절)이 늦은 그림이라 부르는 길이다.
  - `steps` 0: 경기 중에 화질이 바뀌지 않는다. 셰이더와 큰 그림의 수는 빠른 기계와 같은 한도다.
  - 시험판 7 은 경기의 마디 열셋에서 모두 넘었다(14 - 72 %, 경기 중 화질이 다섯 번 바뀜). 시험판 7.1 은 모두 지킨다(1.7 - 8.3 %, 가장 긴 일 59 ms, 바뀐 화질 없음).
- **늘 드는 일** (`node tools/steady.mjs --gate`): 그림 하나에 주 스레드가 일한 ms 를 갈래로 나눈다. 태블릿과 폰은 이 서버보다 2 - 4배 느리다. 두 배의 60, 세 배의 40, 네 배의 30 이 모두 8.33 ms 를 준다. 거기서 다섯에 하나를 브라우저와 칩에 남겨 p95 ≤ 6.7 ms, 다시 넷에 하나를 뜨거워진 기기에 남겨 가운데 ≤ 5.3 ms. `--cpu 3` 이면 p99 ≤ 33.3 ms. 그리기 · 유니폼 · DOM 쓰기 · 버린 메모리의 수는 시험판 7.1 의 값에 열에 하나쯤 얹은 것을 넘지 않아야 한다. `--root` 를 둘 주면 A B A B 로 견준다. `--detail` 은 느린 5 % 가 어디에 더 썼는지 적고, 재는 도구가 스스로 쓴 시간은 빼 준다. 장면 `again` 은 같은 자리에서 이어 하는 둘째 경기다. 막 뒤의 준비를 건너뛴 판은 실패로 친다.
- **막 뒤의 준비** (`scenes/match.js` `lift()` · `gfx/warmup.js`): 셰이더를 물체마다 모두 걸어 둔다(드라이버가 따로 짠다) → 다 짜진 것부터 이름표를 읽는다(기다리지 않고 물어본다) → 그림을 하나씩 올린다 → 안 보이는 그림을 그린다. 이것을 두 번 하고 칩이 다 그렸는지 울타리(`fenceSync`)로 확인한 뒤 로딩 화면을 걷는다. 처음부터 장면에 있지만 나중에야 보이는 물체는 `userData.prewarm = true` 를 단다. 늦게 만드는 물체는 이 표시가 있는 견본을 장면에 넣어 두어야 한다.
  - '한 번 방문에 한 번만' 짜 둔 셰이더도 이 표시가 있어야 한다. 화질 단계가 경기 사이에서 바뀌면(그림자 지도 · 거친 결이 꺼지거나 켜지면) 셰이더의 열쇠가 모두 달라져서, 표시가 없는 것은 다음 경기 중에 다시 짜인다. `node tools/hitch.mjs drop` 이 이 경우를 걷는다.
  - 붓으로 그린 그림은 `fx/walls.js` `uploadPaint(renderer)` 가 막 뒤에서 하나씩 올린다. 새 그림을 `paintTexture()` 로 만들면 저절로 들어간다.
  - 뼈대가 있는 몸은 만들 때 `chars/outline.js` `restSphere(geometry)` 로 `boundingSphere` 를 넣어 준다. 비워 두면 three 가 첫 그림에서 꼭짓점마다 뼈를 곱해 잰다(×4 에서 384 ms).
- **몸풀기 경기** (`scenes/match.js` `warm()`): 첫 경기의 파일을 받는 동안 같은 설정의 다른 경기를 600 틱 굴려 버린다. 규칙과 컴퓨터의 생각은 처음 도는 몇 초가 몇 배 느려서 킥오프 휘슬 둘레가 끊겼다. 경기의 상태는 모두 `match` 안에 있으므로 진짜 경기는 한 틱도 달라지지 않는다(`smooth_proof warm`).
- **토막 내기** (`core/slice.js` `breathe()`): 막 뒤와 메뉴에서 긴 일은 6 ms 마다 자리를 내준다. 경기 중에 꼭 해야 하는 만들기(늦게 받은 환호 클립)는 조용한 때에 한 번에 하나씩 하고, 컷인 · 필살기 · 골 장면에서는 하지 않는다.
- **글자와 그림의 층**: 컷인 · 메뉴의 움직임은 `transform` 과 `opacity` 만 쓴다. 화면보다 훨씬 큰 층(무늬를 흘리는 띠)에 `mask` · `filter` 를 걸지 않는다. 층 하나가 수십 MB 가 되어 뜨는 순간마다 새로 칠한다. 무늬는 작은 캔버스에 한 번 그려 늘인다(`ui/cutin_art.js` `streaks`).
- **DOM**: HUD 는 값이 바뀐 요소만 쓴다. 매 프레임 레이아웃을 읽지 않는다(`getBoundingClientRect` 는 `resize` 때 한 번 재어 둔다).
  - 쓰는 도우미는 `src/ui/domset.js` 하나다(`setText` · `setStyle` · `setVar` · `toggle` · `moveTo`): 앞서 쓴 값을 요소에 적어 두고 같으면 쓰지 않는다. 움직이는 이름표는 `moveTo` 로 옮긴다. `transform` 만 쓰고 기기의 점에 맞춘다.
  - **2D 캔버스는 하나가 층 하나다.** 굳은 얼굴은 한 번 그려 `<img>` 로 바꿔 놓는다(`hud.js` `_face`). 화면을 덮는 층은 쓰지 않을 때 `visibility: hidden` 으로 끈다: `opacity: 0` 은 층이 남아 칩이 매 그림 섞는다. 떠 있는 작은 것(이름표 · 단추 · 막대)은 저마다 작은 층(`will-change: transform`)을 가져, 하나가 바뀌어도 큰 층을 다시 칠하지 않는다.
- **처음 도는 함수** (`//# allFunctionsCalledOnLoad`): V8 은 함수를 처음 부를 때 그 함수를 번역한다. 첫 경기 35초 동안 938번, 느린 기기(×3)에서 194 ms 가 경기 중에 흩어져 나왔다. 파일 둘째 줄의 이 주석이 있으면 파일을 읽을 때 뒤에서 모두 번역해 둔다(크롬 136 부터, 다른 브라우저에는 그냥 주석). 경기에서 도는 파일에는 이 줄을 둔다. 한 파일 판은 `tools/onefile.mjs` 가 만들 때 모든 모듈에 넣는다.
- **물건의 모양**: 틱마다 만지는 물건(`core.pl[i]` · `cmd` · `ai`)은 칸을 처음부터 모두 가진다. 나중에 하나씩 붙이면 열 명의 모양이 여섯 가지로 갈라져, 읽을 때마다 길을 찾고 소수를 상자에 담는다. 오래 사는 `Set` · `Map` 을 화면마다 비우지 않는다(비었으면 그대로 둔다): 비울 때마다 표를 새로 만들고, 헌 표가 새 표를 붙들어 큰 쓰레기 치우기까지 줄줄이 남는다.
- **막 뒤에서 미리 만드는 판**: 하프타임 판은 로딩 화면 뒤에서 숨긴 채 만들어 두고(`ui/index.js` `_overlayReady`), 휘슬에는 켜기만 한다. 그림이 없는 선수의 컷인 실루엣도 그때 그린다(`cutin_frame.js` `ready`). 경기가 끝난 뒤의 셈과 결과 화면은 `breathe(0)` 로 그림마다 나누어 한다.

```
PerfReport {
  frames, fps: { avg, p50, p90, p99 }, frameMs: { avg, p90, max },
  modules: { stage: { sync, update }, chars: {…}, fx: {…}, camera: {…}, hud: {…}, audio: {…}, render, tick },   // 평균 ms
  steps: { count, avgUs, maxUs }, longTasks: int, heapMB: { start, end } | null, quality: 이름, autoChanges: int
}
```

`perf.start()` 는 기록하는 동안에만 여섯 모듈의 `sync` · `update` 와 `stage.render` · 경기 장면의 `tick` 을 `performance.now()` 로 감싼다. 끝나면 원래대로 돌려놓는다.

### 17.4 받기 예산

바이트는 압축하지 않은 크기다(`tools/serve.mjs` 는 압축하지 않는다).

| 묶음 | 예산 | 지금 (2026-12-18) |
|---|---|---|
| three (`three.module.js` + `three.core.js` + 2.2절의 애드온과 그것이 부르는 파일) | ≤ 2.5 MB | 2.13 MB + 애드온 약 0.25 MB |
| 타이틀까지의 `src/**` + `css/**` | ≤ 1.2 MB | 0.94 MB, 64개 (시험판 7. 합친 직후에는 1.28 MB 였다: 20.21절). `check.mjs` 가 정적으로, `static_check.mjs` 가 진짜 받은 것으로 잰다 |
| 데이터 (`roster.json` · `balance*.js` · `pitches.js` · `abilities.js`) | ≤ 0.35 MB | 0.345 MB (시험판 8 의 바탕) |
| 글꼴 (`assets/fonts`, 한글 세 벌) | ≤ 1.0 MB | 0.83 MB |
| **타이틀까지의 합** | **≤ 5.0 MB** | |
| 클립 묶음 12개 (한 번 받으면 끝까지 쓴다) | ≤ 2.5 MB | 1.64 MB |
| 영웅 GLB 하나 | ≤ 600 KB | 450 KB (`yi_sunsin`) |
| 소품: kit + 그 경기장 테마 | ≤ 1.0 MB | 0.40 MB + 0.19–0.45 MB |
| 바닥 · 하늘 질감 | ≤ 1.0 MB | 없음 (그려 낸다) |
| 소리 (한 경기에 쓰는 것, 경기가 기다리지 않는다) | ≤ 3.0 MB | 대한민국 대 프랑스 133개 2.2 MB, 다른 나라 93개 1.8 MB |
| **경기 하나를 시작하는 데 더 받는 합** (영웅 10명) | **≤ 12 MB** | |
| 초상 · 컷인 · 궁극기 컷인 하나 | ≤ 60 KB · ≤ 150 KB · ≤ 300 KB | 없음 |

| 시간 (캐시 없음) | 데스크톱 (로컬 서버) | 폰 (Wi-Fi 20 Mbps, 중급기) |
|---|---|---|
| `index.html` → `data-hk="ready"` (타이틀) | ≤ 2 s | ≤ 6 s |
| 경기를 고름 → 첫 프레임 | ≤ 3 s | ≤ 8 s |
| 같은 것, 영웅 모델 0개 (지금) | ≤ 1.5 s | ≤ 4 s |

- `__hk.timings` 로 잰다. `shot.mjs` 의 보고서에 남지만 판정하지 않는다(소프트웨어 렌더러 · 로컬 서버라서).
- 타이틀은 경기용 에셋을 기다리지 않는다. 메뉴는 글꼴과 UI 그림만 받는다. 경기용 에셋은 경기 장면의 `load` 가 로딩 화면(`ui.loading`)과 함께 받는다.
- 경기 중에는 아무것도 새로 받지 않는다: 그 경기의 소환물(`info.summons`), 원소 공, 셰이더를 모두 `load` 에서 끝낸다(17.3절). **소리 파일만 다르다**(13.6절): 경기는 소리를 기다리지 않는다. 파일은 뒤에서 네 줄로 받고, 온 것부터 파일로 난다.
- 타이틀은 `document.fonts.ready` 를 1.5초까지만 기다린다(그 뒤는 시스템 글꼴로 먼저 그린다).
- **한 파일 판** (`tools/onefile.mjs`): 에셋은 글자(base64, 글 파일은 gzip 까지)로 `<script type="text/plain">` 안에 있다. 푸는 일은 blob 으로 만든 일꾼(worker)이 한다. 본 스레드는 글자를 건네고 Blob 의 주소를 받기만 한다. 넘긴 글자는 그 자리에서 버린다(표도 문서에서 뗀다). 화면이 부른 것부터 풀고, 나머지는 열린 지 1.5초 뒤부터 한가한 때에 하나씩 푼다. 열린 지 12초쯤이면 모두 끝나 경기 중에는 풀 것이 없다. 일꾼을 만들 수 없거나 3초 동안 답이 없으면 전처럼 본 스레드에서 푼다. 이 판의 목록(manifest)에는 `ready(path)` 가 있고 `core/assets.js` 의 `buffer` · `image` · `json` · `locate` 가 그것을 기다린다.
- 게임의 첫 화면이 뜨기 전에 파일을 잃어도 검은 화면으로 남지 않는다: `index.html` 의 `#hk-boot` 가 '불러오는 중이에요' 를 보이고, `src/core/bootguard.js`(모듈이 아닌 작은 스크립트, 가장 먼저)가 모듈 · 스타일시트의 실패와 3D 를 못 여는 기기를 한국어 창과 '다시 불러오기' 로 알린다. 25초 동안 새 파일이 오지 않으면 '오래 걸리고 있어요' 를 띄우고, 다시 오기 시작하면 걷는다. 다른 파일이 하나도 없어도 떠야 하므로 글을 스스로 가진다(`check` 의 `text` 규칙에서 이 파일만 뺀다). 증명: `release_proof.mjs boot`.
- '번쩍임 줄이기'(설정)와 기기의 '동작 줄이기' 는 `src/core/calm.js` 한 곳이 답한다. 화면의 번쩍임 · 골의 조명 깜빡임 · 광고판의 깜빡임이 모두 이 답을 따른다.

### 17.5 모바일 · 터치

| 일 | 규칙 | 담당 |
|---|---|---|
| 탭이 가려짐 | `visibilitychange` 가 `hidden` (또는 `pagehide`) → `loop.setPaused(true)`, `audio.suspend()`, bus `'pause' {paused:true, reason:'hidden'}`. 돌아오면: 사람이 조종하는 경기(`cfg.humans.length > 0`)는 멈춘 채 `ui.pauseMenu()` 를 띄우고, AI 대 AI · 관전 · 실험실은 저절로 잇는다. 돌아온 첫 프레임은 `rawDt = 0` (11.1절) | core (main) |
| 창이 포커스를 잃음 | `blur` 는 사람이 조종하는 경기가 `play` 단계일 때만 위와 같이 멈춘다 | core |
| 세로로 듦 | 터치 기기에서 `matchMedia('(orientation: portrait)')` 가 참이면 `#hk-system` 에 가로 돌리기 덮개(`ctx.ui.t('system.rotate')` — "기기를 가로로 돌려 주세요", GDD 17장)를 띄우고 `reason:'portrait'` 로 멈춘다. 가로로 돌아오면 위의 "돌아오면" 규칙. 데스크톱의 세로로 긴 창에는 덮개를 띄우지 않는다 | core (글자는 ui 의 `text.js`) |
| 가로 고정 · 전체 화면 | 손가락은 뗄 때(`pointerup`)만 사용자 동작으로 친다. 그래서 터치 기기의 첫 `pointerup` 에 한 번만 `requestFullscreen` → `screen.orientation.lock('landscape')` 을 묻는다. 사람이 뛰는 경기 중에는 묻지 않고, 거절된 뒤와 사람이 전체 화면을 나간 뒤(저장 `fullscreen.left`)에는 다시 묻지 않는다. 그 때문에 멈추거나 누름을 잃지 않는다. 틀이 막았으면(`fullscreenEnabled === false`) 아예 묻지 않는다. 뒤에는 설정의 '전체 화면' 으로 켜고 끈다(`ctx.fullscreen`). 세로 덮개의 둘째 줄은 물을 수 있을 때 '화면을 한 번 눌러 보세요', 아니면 회전 잠금을 풀라는 말이다. 증명: `release_proof.mjs full upright` | core |
| 뒤로 가기 | 사람이 뛰는 경기가 시작되면 `history.pushState` 로 자리를 하나 끼운다. 뒤로 가기는 페이지를 떠나는 대신 일시정지 창을 연다. 경기가 끝나면 자리를 거둔다. 방문 기록을 막은 틀에서는 아무 일도 하지 않는다. 증명: `release_proof.mjs back` | core |
| WebGL 컨텍스트를 잃음 | 캔버스의 `webglcontextlost` 에서 `ev.preventDefault()` (되찾으려면 반드시), `reason:'context'` 로 멈춤, bus `'context' {lost:true}`, 덮개 `system.contextLost` ("화면을 다시 준비하는 중…"). `webglcontextrestored` 에서 Stage 가 렌더 타깃 · 후처리 · 그림자 지도를 다시 만들고 bus `{lost:false}` → 여섯 모듈 `resync(match)` → 멈추기 전 상태로(사람 경기면 일시정지 메뉴). 5초 안에 못 되찾으면 오류 화면과 "다시 불러오기" 단추(`location.reload()`). 시험: `__hk.loseContext()` · `shot.mjs --context-loss` | gfx-stage · core |
| 소리 잠금 | iOS · Chrome 은 사용자 동작 안에서만 `AudioContext` 를 연다. core 가 `window` 에 `pointerdown` · `keydown` · `touchend` 를 한 번만 듣는 손잡이(capture)를 걸어 첫 동작에서 `ctx.audio.unlock()` 을 부른다. 성공하면 bus `'audio:unlocked'`. 탭에서 돌아온 뒤 `resume()` 해도 `suspended` 로 남으면 손잡이를 다시 건다 | core · audio |
| 안전 영역 | `css/base.css` 가 `--safe-l: env(safe-area-inset-left)` · `--safe-r` · `--safe-t` · `--safe-b` 를 정한다. 캔버스는 화면 끝까지(노치 밑까지) 깔고, `#hk-hud` · `#hk-touch` · `#hk-screens` 는 이 값만큼 안으로 들인다. GDD 17.2 의 버튼 여백(오른쪽 · 아래)은 안전 영역의 가장자리에서 잰다 (2.6절의 `viewport-fit=cover`) | core · ui |
| 크기 | `--hk-scale = innerHeight / 720` (GDD 17장 — 720 기준 CSS 픽셀). `resize` · `orientationchange` · `visualViewport` 의 `resize` 를 100 ms 로 모아 bus `'resize' {w, h, dpr, portrait}` → 여섯 모듈 `resize(w, h, dpr)` | core |
| 손가락 | `#hk-root` 는 `touch-action: none` (2.6절), `-webkit-touch-callout: none`. iOS 의 `gesturestart` 와 `#hk-touch` 의 `contextmenu` 를 `preventDefault`. 입력은 Pointer Events 로만 받는다 | core · ui |
| 진동 | `input.rumble` 은 `navigator.vibrate` 가 있을 때만(안드로이드). iOS 에서는 아무 일도 하지 않는다. 설정에서 끌 수 있다(GDD 16.3) | core |
| 전력 | `?fps=30` 이면 렌더를 30 으로. 그 밖에는 루프가 스스로 고른 박자로 그린다 (11.1절). 시뮬레이션은 언제나 60Hz (누적기가 한 프레임에 `step` 둘을 돈다) | core (loop) · gfx-stage |
| 메모리 | `navigator.deviceMemory ≤ 2` 면 `low` 로 시작한다(17.1절) — 질감이 512² 로 줄어든다 | gfx-stage |

- 화면 글자 열쇠 `system.rotate` · `system.contextLost` · `system.reload` · `system.error` 는 ui 의 `text.js` 에 둔다. core 는 `ctx.ui.t()` 로 받고, ui 가 빈 구현이면 열쇠를 그대로 찍는다(18.3절의 `NullUI.t`).
- 지원 브라우저(2.1절)의 iOS Safari 16.4+ 는 이 기기에서 시험할 수 없다(Playwright 의 Chromium 만 있다). M4 에서 진짜 기기로 본다(18.4절, 19장).

### 17.6 끊김 기록 (`src/core/perfnote.js`)

우리는 소유자의 태블릿에서 잴 수 없다. 그래서 게임이 스스로 적는다.

- 박자의 1.8배보다 늦은 그림마다: 경기의 몇 초 · 사이 ms · 우리가 일한 ms(tick · chars · render · HUD · 나머지) · 밀린 ms · 칩이 바빴나 · 그 앞 0.2초의 일 셋(사건의 종류, 처음 쓰는 필살기, 소리, 질감, 셰이더, 화질 걸음).
- 경기마다: 사이의 분포, 일한 ms 의 가운데 · p95 · 최대, 박자와 바뀐 수, 화면 Hz, 단계와 걸음, 칩 이름, 코어, 메모리, dpr, 크기, 한 파일인가, 길이.
- 마지막 여섯 경기, 8 KB 까지. **경기가 끝난 뒤에만** 저장소의 따로 된 문서 `perf` 에 쓴다. 이름 · 팀 · 점수 · 날짜는 적지 않고 어디로도 보내지 않는다.
- `perf` 는 `DOC_IDS` 에 **없다**: 저장 파일에 담지 않는다. 옛 판은 모르는 문서가 든 저장 파일을 통째로 돌려보낸다.
- 설정 → 화면 → '끊김 기록' (`ui/screens/perf.js`): 쉬운 말 요약과 글로 복사하는 단추. 경기 중의 설정에는 나오지 않는다.
- 증명: `node tools/simtest/perf_proof.mjs` (그림마다의 값 · 크기 · 다른 문서가 그대로인가 · 화면 둘).

### 17.7 같은 그림을 적은 일로 (`src/gfx/**`)

소유자의 조건은 '퀄리티를 낮추지 말고 최적화만' 이다(2026-12-26). 이 절의 것은 모두 그림이 그대로인 절약이다. 고칠 때도 그림을 먼저 견준다: 같은 틱의 그림을 앞뒤로 뽑아 차이가 256 가운데 평균 0.1 아래여야 한다.

| 일 | 파일 | 하는 것 |
|---|---|---|
| 배우 열 명 | `chars/batch.js` `CharBatch` | 몸 · 외곽선 · 무기를 한 번에, 그 그림자를 한 번에 그린다. 꼭짓점마다 몇째 배우인지 적어 두고 뼈 행렬은 그림 한 장(질감)에 모두 담는다 |
| 막 뒤의 준비 | `chars/stock.js` `chars.js` `prepare` | 그 배우가 이 경기에서 틀 수 있는 클립만 고르고(골키퍼 · 때리기 갈래 · 가진 필살기 · 고른 세리머니) 막 뒤에서 모두 마련한다. 축하 묶음은 시간을 정하지 않고 올 때까지 기다린다. 킥오프 뒤에는 클립을 풀거나 굽거나 묶는 일이 없다. 고르는 표(`animmap` · `airmap` · `kicks` · `party`)에 동작을 더하면 저절로 들어오고, 표 밖에서 이름을 바로 부르면 `stock.js` 의 목록에도 적는다. 섞는 차례(`_cacheIndex`)는 처음 틀 때 정한다 |
| 가벼운 action | `chars/lightact.js` `Act` `packOf` | three 의 `AnimationAction` 은 줄마다 보간기와 묶음을 둔다(열 사람에 삼만 개). 경기의 배우는 시각 · 몫 · 차례만 둔 `Act` 를 쓴다. 클립의 값은 뼈대마다 한 번 이어 담아 나눠 쓰고, 뼈마다의 배열은 놓는다(물으면 되살린다) |
| 클립 풀기 | `animlib.js` `openGroup` | 묶음을 통째로 풀지 않고 처음 쓰는 클립만 푼다. 구운 뒤에는 `lib.rest()` 로 목차와 정규 클립을 놓는다. 값은 한 자리도 다르지 않다 |
| 메뉴에서 쉬는 동안 | `scenes/warm.js` `idle` → `chars/idle.js` `ahead(chars, gap, squads)` · `fx/marks.js` `atlasAhead` | 그림 사이에 남는 틈(`requestIdleCallback`)에만: 다음 경기의 열 사람이 쓸 클립을 빈 몸(`generic.js` `bareMan`: 일반 선수는 모두 한 뼈대다)에 굽고, 얼굴 그림의 바이트와 번호마다의 도형을 마련하고, 바닥 자국의 질감을 한 줄씩 칠한다. 경기를 열기 시작하면 그 자리에서 멈추고 남은 것은 막 뒤에서 한다 |
| 뼈 행렬 | `chars/rigfast.js` `FastRig` | 뼈마다 `Object3D` 를 돌지 않고 배열로 셈한다. 자리와 크기가 늘 같은 뼈는 한 번만 읽는다. three 의 값과 끝자리까지 같다 |
| 자세 | `chars/posemix.js` | 클립의 열쇠를 자세마다 이어 담고, 몫이 0 인 클립은 셈하지 않는다. `AnimationMixer` 와 차이가 1e-6 아래다. 켜고 끄는 값(`.visible`, 찻잔과 사진기)은 숫자가 아니라 참 · 거짓으로 쓴다: 빠뜨리면 손에 든 것이 보이지 않는다 (`tools/career/style_proof.mjs`) |
| 작게 보이는 배우 | `chars/batch.js` `NEAR` · `SUN` ← `men.bin` v3 의 성긴 색인 둘 | 같은 꼭짓점을 더 적은 세모로 잇는다. 어긋남(5 mm)이 기기의 한 점보다 작을 때만, 그리고 그림자에만 쓴다. 가까이 온 배우는 온전한 색인 그대로다. 도전 모드의 삼각형이 한 그림에 18만 9천에서 13만 6천이 된다(같은 장면에서 11.1 은 11만 6천) |
| 바닥 고리 · 화살표 | `chars/markbatch.js` | 스물일곱 번이던 그리기를 둘로. 호는 셰이더가 그린다. 겹치는 차례는 three 와 같게 먼 것부터, 검은 테를 모두 그린 뒤에 색을 그린다 |
| 표시들의 셰이더 | `flat.js` `flatMat` | 호 · 화살표 · 공의 꼬리 · 발밑 그늘 · 공의 표시 · 분신의 빛 · 용암 기둥이 프로그램 하나를 나눠 쓴다. 무엇인지는 도형에 든 꼭짓점 값이 정한다 |
| 몸의 그림자 | `skindepth.js` | 배우 묶음과 소환물이 그림자 프로그램 하나를 나눠 쓴다 |
| 소품 | `stage/onedraw.js` | 서 있는 소품은 경기장마다 그리기 하나. 움직이는 것은 `userData.live = true` 로 빠진다. 원래의 메시는 보이지 않는 `stash` 에 남는다(`sight.js` 와 검사가 읽는다). 그릴 일이 없으므로 막 뒤의 몸풀기도 건너뛴다 |
| 관중석 · 관중 | `stage/stands.js` · `crowd.js` | 저마다 그리기 하나. 보이지 않는 구역은 셰이더에서 끈다 |
| 자리 셈 | `matrix.js` `placeAll` | three 는 그림마다 600개 남짓의 행렬을 새로 짓는다. `placeAll` 은 보이는 것 가운데 달라진 것과 그 아래만 셈한다. `scene.matrixWorldAutoUpdate` 는 꺼 둔다 |
| 그릴 것의 목록 | `matrix.js` `placeAll` · `stage.js` `render` | 같은 순회가 그릴 것만 한 줄로 적어 돌려준다. 그리는 동안만 `scene.children` 을 그 목록으로 바꿔 three 가 빈 묶음을 다시 돌지 않게 한다. 차례(`renderOrder` 가 있는 묶음)는 그대로다 |
| 화면 밖의 배우 | `chars/batch.js` `Runs` | 뼈마다 그 뼈가 끄는 가장 먼 꼭짓점까지를 외워 두고 배우의 상자를 짓는다. 상자가 화면에 닿는 배우의 색인 구간만 그린다. 그림자는 해의 상자로 따로 고른다. 영웅 경기의 삼각형이 넷에 하나쯤 준다. 모두 그린 그림과 한 점도 다르지 않다(60번 견줌) |
| 화면 밖 배우의 마무리 | `chars.js` `_cone` · `_outside` · `_late` | 경기 중에 화면에서 2.2 m 넘게 벗어난 몸은 자세만 셈하고 발 · 공 맞추기, 시선, 튐 막이는 쉰다. 카메라가 자리를 잡은 뒤 다시 보고, 화면에 든 몸은 그때 마무리한다. 재는 도구는 `chars.all = true` 로 모두 하게 한다 |
| 입자 | `fx/particles.js` | 산 점만 앞으로 모아 그 몫만 올린다. 빈 풀은 보이지 않는 물체다. 모으기는 **그리기 직전**(`points.updateMatrixWorld`)이다: `update()` 뒤에 난 점(공의 기운)도 그 그림에 나와야 한다 |
| 다시보기 | `replay.js` | 장면을 미리 잡아 둔 배열에 적는다. 카메라 자리를 고를 때 이미 진 자리는 끝까지 세지 않는다. 고르는 자리는 같다 |
| 장면의 겹침 | `dissolve.js` | 떠나는 그림을 칩 안에서 베껴(`copyFramebufferToTexture`) 네모 하나로 덮는다. 캔버스로 읽어 오던 때는 한 번에 9~12 ms 가 걸렸다. `stage.over` 에 걸리고 `stage.render` 의 끝에서 그린다 |
| 전광판 | `stage/scoreboard.js` | 큰 그림을 세 조각으로 나눠 뒤쪽 질감에 올리고 다 되면 바꾼다. 판에는 0.03초 늦게 나타난다 |

지킬 것:

- **막 뒤에서 모두 올린다** (`warmup.js` `fill`): 숨어 있는 물체의 버퍼까지 막 뒤에서 칩에 올린다. 경기 중에 만드는 모양은 그 경기의 것을 미리 만들어 숨은 선반에 둔다(`fx/ents.js` `defensefx.js`). 킥오프 뒤에 새 버퍼 · 셰이더 · 큰 그림이 하나도 생기지 않아야 한다. 드물게 나오는 필살기에서 새기 쉽다: 분신을 부르는 드리블 둘의 셰이더와 군마의 고삐가 그랬다. 필살기를 모두 한 번씩 쏘아 확인한다.
- **`Object3D.updateMatrixWorld` 를 덮어쓴 물체**는 `placeAll` 이 그 함수를 부른다. 그리기 직전에 할 일은 거기에 둔다. three 는 `onBeforeRender` 보다 먼저 버퍼를 올리므로 `onBeforeRender` 에서 고친 버퍼는 한 그림 늦는다.
- **새로 놓는 소품이 경기 중에 움직이면** `userData.live = true` 를 단다. 빠뜨리면 선 채로 굳는다.
- **셰이더 프로그램의 수**를 늘리지 않는다: 하나마다 로딩이 길어진다. `tools/stadium_check.mjs --match` 가 낮은 화질 34개, 높은 화질 60개에서 막는다. 묶음을 새로 만들면 있는 프로그램을 나눠 쓸 길(`flat.js`)부터 찾는다.
- **메뉴도 토막으로 나눈다** (`core/slice.js` `breathe`): 화면을 여는 순간에 몸 짓기 · 셰이더 · 클립 묶기가 한 덩이로 걸리지 않게 한다. 스타일 상점의 선수(`lookroom.js`)는 물체 하나, 셰이더 하나, 그림 하나, 클립 하나마다 자리를 내준다. 팀 고르기는 글자를 다 적은 뒤에 한 번만 잰다. 캔버스에 오려 그리는 큰 그림은 `menupics.js` `fetchBits` 로 받는다: `<img>` 는 미리 풀어 두어도 캔버스에 그리는 순간 화면의 실에서 다시 풀린다. 관중의 그림(`crowdpeople.js` `atlasPicture`)도 같은 까닭으로 바이트에서 비트맵을 만든다.
- **화면 밖의 배우도 제 박자로 움직인다**. 다시보기가 그 자세를 적고 다른 자리의 카메라로 보여 주기 때문이다. 절반의 박자로 줄이면 다시보기에서 뚝뚝 끊긴다.

**잰 값** (2026-12-26, 화질 mid, 1000x609 dpr 2.45, `tools/steady.mjs` 로 시험판 7 과 번갈아 세 번씩. 그림 하나에 주 스레드가 일한 시간의 가운데 값):

| 장면 | 가운데 ms (시험판 7 → 7.1) | p95 | p99 | 그리기 | 유니폼 | 삼각형 | 버린 KB |
|---|---|---|---|---|---|---|---|
| 영웅 경기 | 5.96 → 3.97 (67 %) | 10.6 → 6.3 | 14.3 → 8.7 | 99 → 41 | 346 → 154 | 458천 → 378천 | 193 → 115 |
| 소환물이 나오는 필살기 | 6.36 → 4.59 (72 %) | 9.5 → 6.3 | 12.7 → 8.8 | 100 → 51 | 353 → 180 | 458천 → 295천 | 183 → 132 |
| 골 장면 | 5.06 → 3.07 (61 %) | 7.8 → 5.0 | 10.6 → 7.6 | 92 → 39 | 320 → 132 | 460천 → 351천 | 91 → 59 |
| 같은 자리의 둘째 경기 | 5.57 → 3.72 (67 %) | 9.6 → 5.5 | 13.9 → 7.6 | 98 → 41 | 342 → 148 | 462천 → 359천 | 128 → 82 |
| 동네 리그 | 5.62 → 3.81 (68 %) | 8.1 → 5.9 | 9.9 → 8.7 | 110 → 42 | 352 → 149 | 125천 → 115천 | 147 → 69 |
| 지역 리그 | 5.45 → 3.79 (70 %) | 8.2 → 5.6 | 10.5 → 7.1 | 101 → 41 | 311 → 139 | 112천 → 97천 | 164 → 98 |

세 배 느린 기계(`--cpu 3`)에서는 이렇다. '넘긴' 은 60 의 한 박자(16.7 ms)를 넘긴 그림의 몫이다.

| 장면 | 가운데 ms | p99 | 넘긴 % |
|---|---|---|---|
| 영웅 경기, 태블릿 1000x609 | 21.6 → 13.3 | 43.7 → 31.3 | 87 → 21 |
| 영웅 경기, 전화 844x390 dpr 3 | 21.1 → 13.0 | 39.4 → 28.9 | 85 → 10 |
| 골 장면 | 17.9 → 10.5 | 32.6 → 20.7 | 63 → 5 |
| 동네 리그, 태블릿 | 19.2 → 13.1 | 30.9 → 23.3 | 86 → 9 |
| 동네 리그, 전화 844x390 dpr 3 | 20.8 → 13.0 | 33.2 → 24.0 | 94 → 9 |
| 소환물이 나오는 필살기 | 23.2 → 15.7 | 51.8 → 27.1 | 99 → 34 |

- 목표는 가운데 값을 절반으로 줄이는 것이었고 **61 ~ 72 % 에서 멈췄다**. 그리기 · 배우 · 유니폼은 절반 아래지만, 남은 일은 고르게 퍼져 있다. 가장 큰 함수도 그림 한 장의 2 % 남짓이라 한 곳을 고쳐 크게 줄일 곳이 없다. 가운데 값의 다섯에 하나 남짓은 브라우저의 몫(모양 셈 · 층 나누기 · 일의 시작과 끝)이고, HUD 를 통째로 꺼도 0.6 ms 만 준다.
- 튀는 그림(p95 · p99)은 더 많이 줄었다. 느껴지는 끊김은 이쪽이다.
- 한 번에 가장 긴 그림(이 서버에서 15 ~ 30 ms)은 거의 언제나 큰 쓰레기 치우기의 끝이다. 시험판 7 에도 똑같이 있다. V8 밖의 기억(HUD 의 모양 셈)이 20 MB 남짓 늘 때마다, 재는 판에서는 15초쯤에 한 번(재기 앞에 `gc()` 를 불러 한도가 낮다), 진짜 경기에서는 한 경기에 0 ~ 2번 온다. 세 배 느린 기계에서 20 ~ 75 ms 를 멈춘다.
- `node tools/hitch.mjs quick --cpu 3 --gate` 는 여섯 번에 0 · 1 · 1 · 1 · 4 · 4줄 실패한다(시험판 7 은 17줄). 넘는 것은 늦은 그림의 몫(11 ~ 13 %, 한계 10 %)과 61 ~ 85 ms 의 일 한두 개다. 고친 뒤 견줄 때는 앞뒤를 번갈아 두 번 넘게 돌린다.

장면을 잴 때는 재는 동안의 `match.phase` 를 함께 적는다. 씨앗 5 의 영웅 경기는 740틱 무렵 저절로 골이 나서, 경기를 잰다고 하고 골 장면을 잰 적이 있다.

칩에 올리는 꼭짓점은 늘었다: 영웅 경기 7.1 → 12.5 MB, 동네 리그 2.0 → 4.8 MB. 킥오프 뒤에 새로 올리는 것은 소환물의 뼈 행렬을 담는 16x16 이하의 그림뿐이다. 열 팀의 필살기를 모두 쏘아 확인했다(mid 와 low).

**다시 그리는 짧은 길 (시험판 8).** `Stage.render` 안에서는 three 의 `renderBufferDirect` 를 `fastdraw.js` 가 감싼다. 물체와 재질마다 쪽지(셰이더, 꼭짓점 묶음, 값의 자리)를 한 번 적고, 다음부터는 바뀐 값만 보낸다. 쪽지와 다른 것이 하나라도 있으면(재질의 `version`, 바뀐 그림 · 도형 · 표적, 화면 크기, 되찾은 칩) three 의 길로 그리고 다시 적는다. `unseen.js` 는 하늘 · 새 떼 · 먼지 기둥 · 골대 뒤 그물을 자리의 셈으로 확인해서 절대로 보이지 않을 때만 뺀다. 한 번도 그린 적이 없는 것은 빼지 않는다.
- 새 코드의 규칙: `stage.render` 안에서 칩을 직접 부르지 않는다(부르면 `stage.fast.drop()`). 재질의 셰이더가 바뀌는 값을 고치면 `needsUpdate` 를 켠다. `onBeforeRender` 에서 바꾸는 값은 `uniforms` 에 둔다.
- 확인: 같은 상태를 두 길로 그려 `readPixels` 로 견준다. 화면 크기를 바꾼 뒤와 칩을 잃었다 되찾은 뒤도 본다.
- 끄기: 설정 `safeDraw` (설정 → 화면 → 끊김 기록 → '예전 방식으로 그리기'). 경기 도중에 바뀌어도 된다.

### 17.8 모양을 경기 앞에 굳힌다 (`src/scenes/shapes.js` · `src/gfx/shell.js` · `core/math.js` `real`)

V8 은 물건의 **모양**(칸의 이름과 차례, 칸에 든 것이 정수인가 소수인가, 한 번도 안 바뀐 칸인가)을 믿고 빠른 코드를 짠다. 그 믿음이 경기 중에 깨지면 그 모양을 쓰던 함수가 한꺼번에 버려지고, 느린 길로 돌다가 다시 짜인다. 시험판 7 에서는 골이나 첫 필살기처럼 **가장 볼 만한 순간**에 그 일이 몰렸다. 묶음 셋을 합친 판에서 세어 보니 보통으로 뛰는 25초에 버려진 함수가 1,047번이었고, 고친 뒤 58번이다.

| 규칙 | 까닭 | 어디 |
|---|---|---|
| 칸은 만들 때 모두 적는다 | 나중에 붙인 칸 하나가 새 모양을 만든다 | 생성자, `sim/players.js` · `sim/match.js` |
| 소수가 될 칸은 막 뒤에서 한 번 소수로 만든다 | `0` 으로 시작한 칸은 정수 칸이다. 첫 `0.37` 이 들어오는 순간 모양이 바뀐다. `real(o, 'a b')` 은 0.5 를 적었다가 본래 값을 되돌려 놓는다 | 표는 `scenes/shapes.js`, 규칙의 물건은 `sim/match.js` `REAL` |
| 진짜 위에 `Object.create(진짜)` 를 씌우지 않는다 | 원형이 된 물건은 저마다 모양이 갈라진다. 첫 골 뒤로 경기가 끝날 때까지 모든 함수가 느린 길로 돌았다 | `gfx/shell.js` `Shell`: 베낀 껍데기를 그림마다 `renew()` |
| 껍데기는 막 뒤에서 한 번 만들고 모든 칸을 고쳐 본다 | 처음 고치는 칸도 믿음을 깬다 | `primeShells(match)` |

- **첫 골의 연습**: `lift()` 는 첫 그림 앞에서 `camera.rehearse(match)`(`camera/goalseq.js`)를 토막으로 돌린다. 껍데기 카메라에 골을 여섯 번 걸어 자리 고르기(`goalplan.js` · `stage/venuecam.js`)와 앞을 막는 소품 찾기(`stage/sight.js`)의 코드를 데운다. 난수를 쓰지 않고, 감춘 소품은 바로 되돌리며, 경기와 카메라에 아무것도 남기지 않는다. 연습이 있는 판과 없는 판의 그림은 한 점도 다르지 않다(다섯 장면 41장). 골 순간의 새 셈을 넣을 때는 이 길로도 불려도 되는 순수한 셈인지 본다.
- `lift()`(`scenes/match.js`)가 몸풀기 앞에서 `settleShapes(ctx, match)` 를 부른다. 표에 없는 칸이 경기 중에 바뀌어도 그림과 규칙은 틀리지 않는다. 그때 한 번 느릴 뿐이다.
- 표에 읽기만 되는 칸(getter)을 적으면 `real` 은 건너뛴다. 처음에는 던졌고, 막 뒤의 준비가 통째로 건너뛰어진 채 조용히 지나갔다. 이제 `tools/steady.mjs` 는 콘솔의 '몸풀기 경기 · 막 뒤의 준비 · 골 장면의 연습을 건너뜀' 을 실패로 친다.
- 값은 어느 것도 바뀌지 않는다. `simtest determinism` 의 네 값이 증명이다.

---

## 18. 제작 순서

열두 담당이 **같은 날 시작**한다. 서로를 기다리지 않도록 이 문서의 모양을 지키는 받침(18.2 · 18.3절)이 먼저 있고, 진짜 구현은 받침을 갈아 끼우며 들어온다.

### 18.1 의존 관계

```
                     data ───────────────────────────────┐
                       │                                 │
  core/rng · math ─────┼──► sim-core ──┬──► sim-ai       │   (sim-ai · sim-specials 는 sim-core 의 안쪽 API 8.4절 위에)
                       │       │       └──► sim-specials │
                       │       ▼                         │
                       │     tools (simtest · schema · simview)
                       ▼                                 ▼
  core (params · loop · input · bus · save · assets · scenes · debug · main · 장면 셋)
       │        └── dev/mockmatch · dev/nullmods ── 렌더 담당 모두의 받침
       ├──► gfx-stage (three.js · gltf · quality · stage) ──► gfx-chars ─┐
       │                                             ├──► gfx-fx         │
       │                                             └──► gfx-camera     ├──► 경기 장면에서 만남 (12.8절)
       ├──► ui ──────────────────────────────────────────────────────────┤
       └──► audio ───────────────────────────────────────────────────────┘
```

화살표는 "들여온다"가 아니라 "진짜가 있어야 끝까지 확인할 수 있다"이다. 들여오기는 2.2절의 층만 따른다.

| 담당 | 이 문서만 보고 첫날부터 만드는 것 | 남의 것 대신 쓰는 받침 | 진짜가 필요해지는 때 |
|---|---|---|---|
| `data` | `src/data/index.js` · `enums.js` · `validate.js` (3장) | 없음 — 데이터 파일이 이미 있다 | — |
| `core` | 1.1절의 파일 전부: `index.html` · `css/base.css` · `main.js` · `core/*` · `scenes/boot` `menu` `match` · `dev/mockmatch` · `dev/nullmods` | `?dev=1` 의 빈 구현(18.3절), `?mock=1` 의 회전목마 | M2 (진짜 모듈과 경기 장면의 배선) |
| `sim-core` | 1.3절의 파일 전부와 `fallback.js` | `FallbackAI` · `FallbackSpecials` (18.2절) | M1 끝 (진짜 AI), M3 (진짜 필살기) |
| `sim-ai` | `src/sim/ai/*` — 판단은 상태만 읽는 순수 함수로 짠다 | sim-core 가 없을 때는 `createMockMatch()` 의 상태로 판단 함수를 시험한다 | M1 (sim-core 의 `createMatch` · `step`) |
| `sim-specials` | `src/sim/specials/*`, `choreo.js` 의 표 (14.5절) | 같음 | M1 (sim-core 의 8.4절 API) |
| `gfx-stage` | `three.js` (내용은 2.2절에 고정 — **첫날 맨 먼저**), `gltf.js` · `quality.js` · `stage.js` · `stage/*` · `post.js` · `stagelab` | `NullChars` 등, 회전목마의 `hazards` 장면 | M2 |
| `gfx-chars` | `chars.js` · `chars/*` · `viewer` | `animlib.js` · 클립 · `yi_sunsin.glb` 는 이미 있다. 상태는 회전목마 | M2 |
| `gfx-fx` | `fx/*` · `fxlab` | 회전목마가 모든 사건과 모든 `cls` 를 낸다, `NullChars.getAnchor` | M2 (타격감), M3 (필살기) |
| `gfx-camera` | `camera.js` · `camera/*` · `camlab` | 회전목마 | M2, M3 (연출 샷) |
| `ui` | `ui/*` · 1.10절의 `css/*` · `uilab` | `mockSummary`, 회전목마, `NullAudio` | M2 (HUD), M4 (흐름 · 컵 · 터치) |
| `audio` | `audio/*` · `audiolab` | 회전목마 | M2 (타격음), M4 (음악 · 관중 · 음성) |
| `tools` | `serve` · `check` · `schema` · `manifest` (첫날), `simtest` · `simview` · `shot` | `--stub`, 회전목마로 `schema` 를 스스로 시험 | M1 (simtest), M2 (shot) |

### 18.2 `makeSim({ ai, specials })` — 시뮬레이션의 주입

```js
// src/sim/core.js (sim-core)
export function makeSim({ ai, specials })
//   ai       = { initAI, thinkAI, aiClashMash, aiGkSpecial }                                   8.5절
//   specials = { initSpecials, specialKindFor, canUseSpecial, requestSpecial, commitSpecialRequests, interruptSpecial,
//                updateSpecials, onCineStart, onCineTick, onCineEnd, promptPress }               8.6절
//   → { SIM_VERSION, createMatch, step, neutralInput, serialize, deserialize, hashMatch, summarize, createRunner, debugScenario }
```

```js
// src/sim/index.js (sim-core) — 이 내용으로 고정
import { makeSim } from './core.js';
import * as ai from './ai/index.js';
import * as specials from './specials/index.js';
export const { SIM_VERSION, createMatch, step, neutralInput, serialize, deserialize,
               hashMatch, summarize, createRunner, debugScenario } = makeSim({ ai, specials });
```

- `makeSim` 은 받은 두 객체의 함수가 모두 있는지 보고, 없으면 `Error('sim: ai.thinkAI missing')` 처럼 던진다.
- sim-core 의 파일은 `./ai/**` · `./specials/**` 를 **직접 들여오지 않고** 주입받은 객체로만 부른다. 거꾸로 sim-ai · sim-specials 는 sim-core 의 안쪽 모듈(8.4절)을 들여오되 `index.js` · `core.js` 는 들여오지 않는다(돌고 도는 들여오기를 막는다). `check.mjs` 의 `layer` 규칙이 본다(16.7절).
- 주입받는 함수는 상태를 `match` 에만 둔다. 그래서 같은 객체가 여러 경기를 동시에 섬긴다(8.3절 7번).
- 경기 장면 · `simtest` · 실험실은 필요하면 `makeSim` 을 직접 불러 한쪽만 갈아 끼운 시뮬레이션을 만든다(`?stub=` · `--stub`, 16.1 · 16.6절).

**첫날의 자리 표시.** `src/sim/index.js` 가 들여올 파일이 있어야 하므로 sim-core 가 첫날 아래 두 파일을 만든다. 파일의 주인은 처음부터 sim-ai · sim-specials 이고(1.4 · 1.5절), 그 담당이 처음 넣을 때 통째로 바꾼다.

```js
// src/sim/ai/index.js — 첫날 자리 표시
import { FallbackAI } from '../fallback.js';
export const { initAI, thinkAI, aiClashMash, aiGkSpecial } = FallbackAI;
```

```js
// src/sim/specials/index.js — 첫날 자리 표시
import { FallbackSpecials } from '../fallback.js';
export const { initSpecials, specialKindFor, canUseSpecial, requestSpecial, commitSpecialRequests, interruptSpecial,
               updateSpecials, onCineStart, onCineTick, onCineEnd, promptPress } = FallbackSpecials;
```

**`src/sim/fallback.js` 의 동작** — 결정론적이고 난수를 쓰지 않는다. 이것만으로 축구와 격투가 끝까지 돈다(필살기만 없다).

| 함수 | 하는 일 |
|---|---|
| `FallbackAI.initAI` | `teams[t].ai = {}`, `players[i].ai = {}` |
| `FallbackAI.thinkAI` | `ctrl === −1` 인 선수마다 `p.cmd` 를 중립으로 채운 뒤: 골키퍼는 자기 골문 앞 1.5 m (`z = clamp(ball.z, −2, 2)`)로 걷는다 · 각 팀에서 공에 가장 가까운 필드 선수는 공으로 달린다 · 나머지는 `BALANCE.field.spawn` 의 자리(팀 좌표)를 `ball.x × 0.3` 만큼 공 쪽으로 옮긴 곳에 선다 · 공을 가진 선수는 상대 골문으로 드리블하고, 골문까지 14 m 안이면 `b` 를 20틱 누르고 뗀다 · 상대 공 가진 선수가 1.5 m 안이면 `a` 를 누른다(타격) |
| `FallbackAI.aiClashMash` | `Math.floor(BALANCE.special.clash.mashMax / 2)` |
| `FallbackAI.aiGkSpecial` | `{ use: false, grade: 'ok' }` |
| `FallbackSpecials.initSpecials` · `commitSpecialRequests` · `interruptSpecial` · `updateSpecials` · `onCineStart` · `onCineTick` · `onCineEnd` · `promptPress` | 아무 일도 하지 않는다 |
| `FallbackSpecials.specialKindFor` | `null` (그래서 `hint.s` 는 `'none'`) |
| `FallbackSpecials.canUseSpecial` | `{ ok: false, id: null, reason: 'none' }` |
| `FallbackSpecials.requestSpecial` | `specialDenied{ reason: 'none' }` 를 내고 `false` |

**sim-ai · sim-specials 가 없을 때 sim-core 를 시험하는 법.** `node tools/simtest.mjs --stub ai,specials` (16.6절)가 `data` · `matches` · `equiv` · `determinism` · `inputs` · `physics` · `perf` 를 모두 돌린다. 원형 덮기와 `specials` suite 는 건너뛴다고 찍는다. 브라우저에서는 `?scene=simview&stub=ai,specials&dev=1`.

**sim-core 가 없을 때 sim-ai · sim-specials 를 시험하는 법.** 판단 · 궤적 함수를 `match` 만 받는 순수 함수로 짜고, `createMockMatch()` (18.3절 — 4장의 모양을 모두 채운 상태)를 입력으로 단위 시험한다. 상태를 고치는 일은 8.4절의 함수로만 하므로, 그 함수들이 들어오면 그대로 이어진다.

### 18.3 받침 (`src/dev/mockmatch.js` · `src/dev/nullmods.js`)

둘 다 담당 `core` 의 것이고, `src/dev/**` 는 무엇이든 들여올 수 있지만(2.2절) **`src/sim/**` 은 들여오지 않는다** — 시뮬레이션이 없는 날에도 돌아야 하기 때문이다.

```js
// src/dev/mockmatch.js
export function createMockMatch(opts = {})   // → Match. 4장의 모든 칸을 채운 가짜 경기. opts = { home: 'kor', away: 'fra', pitch: 'grass', seed: 1, phase: 'play' }
                                             //   loadData() 뒤에만. 선수 · 필살기 · 경기장은 진짜 데이터의 id
export function mockSummary(match)            // → Summary (8.7절의 모양). 결과 화면 · uilab
export function mockInfo(match)               // → info (12.1절) — 렌더 모듈의 load(info) 에 그대로 준다
export const CAROUSEL_SCENES                  // 장면 id 의 배열 (아래 표의 순서)
export function createCarousel(opts = {})     // → Carousel.  opts = { loop: true, scenes: CAROUSEL_SCENES, seed: 1, special: null }
export function checkMock()                   // → string[]. createMockMatch 와 회전목마 한 바퀴의 모든 틱을 tools/schema.mjs 로 검사한 오류 (비면 정상)
```

```
Carousel {
  match                       지금 가짜 경기. 장면이 다른 영웅 · 경기장을 필요로 하면 새 객체로 바뀐다
  changed: bool               이번 next() 에서 match 가 바뀌었다 → 렌더 모듈의 end() → load(mockInfo(match)) → begin(match)
  next()                      한 틱: match 를 고치고 match.events 를 채운다 (sim.step 처럼. tick · simTick · px… · stride 도 올린다)
  scene, scenes, t            지금 장면 id, 장면 id 들, 그 장면 안의 틱
  jump(id)                    그 장면의 첫 틱으로. 끝나면 렌더 모듈에 resync(match) (match 가 바뀌었으면 위의 changed 처리)
  done: bool                  loop 가 거짓이고 끝까지 갔다
}
```

- 움직임은 정해진 길(자리 둘레의 원, 정해진 패스 길)을 따른다. 흔들림은 `makeRng(seed, 'mock')` 로만. 그래서 같은 장면은 언제나 같은 그림이다.
- `special: '<id>'` 를 주면 회전목마는 그 필살기 한 장면만 되풀이한다(`fxlab` 의 대신하기 — 16.2절).
- 쓰는 법 — 12.8절의 배선에서 `sim.step(match, inputs)` 자리에 `carousel.next()` 를 넣는다. `?scene=match&mock=1` 이 바로 그것이다.

```js
const car = createCarousel();
let match = car.match;
await Promise.all(frameOrder.map((m) => m.load(mockInfo(match))));
for (const m of frameOrder) m.begin(match);
// tick():
car.next();
if (car.changed) { for (const m of frameOrder) m.end(); match = car.match;
                   await Promise.all(frameOrder.map((m) => m.load(mockInfo(match)))); for (const m of frameOrder) m.begin(match); }
for (const ev of match.events) for (const m of eventOrder) m.onEvent(ev, match);
```

**회전목마의 장면** — 한 바퀴에 9장의 사건 이름이 **모두** 한 번 이상, 9.9절의 `cls` 가 **모두** 한 번 이상 나온다(`checkMock` 이 `EVENTS` 와 `BALANCE.feel.classes` 로 확인한다).

| # | 장면 id | 틱 | 내는 사건 (차례대로) | 상태 |
|---|---|---|---|---|
| 1 | `intro` | 120 | `phase{intro}` | 전원 `emote · intro` (주장 `lead`) |
| 2 | `kickoff` | 120 | `phase{kickoff}` · 90틱에 `whistle{kickoff}` (`tp`) · 120틱에 `kickoff` · `phase{play}` | 정렬 `scripted` |
| 3 | `move` | 180 | `step` (발마다) · `cutback` · `jump{aerial}` · `land` · `exhausted` · `switchPlayer` | `move` 의 걷기 · 달리기 · 스프린트 · 물러서기 · 옆걸음 |
| 4 | `pass` | 120 | `kick{kick_pass}` · `pass` · `curve` · `trap{trap}` · `possession` · `passDone` | `kick · ground`, 받는 선수 |
| 5 | `shot` | 180 | `shotCharged{start}` · `shotCharged{perfect}` · `kick{kick_shot, mag}` · `shot` · `ballPost{post}` · `ballBounce{bounce}` · `ballWall{fence}` · `kick{kick_perfect}` · `ballBody{body_block}` · `loose` | `charge · shot` → `kick · shot` |
| 6 | `aerial` | 120 | `jump{aerial}` · `kick{volley}` · `shot{volley}` · `kick{header}` · `land` | `aerial · volley` · `header` |
| 7 | `combat` | 300 | `swing` × 3 · `hit{light}` · `hit{medium}` · `hit{heavy}` · `combo` 2 · 3 · `whiff` · `knockdown{knockdown}` · `getup` · `steal{steal}` · `tackle` · `dodge` · `perfectDodge{perfect_dodge}` · `hit{counter}` · `stun` · `stunEnd` · `jostle` · `possession` | `strike` · `stagger` · `launched` · `down` · `getup` · `slide` · `dodge` · `stun` |
| 8 | `gauge` | 60 | `gauge{bar 1}` · `gauge{bar 2}` · `gauge{bar 3}` · `specialDenied{ki}` · `gauge{spent}` | `ki` 0 → 3 → 2 |
| 9–30 | `special:<kind>:<archetype>` (22) | 원형마다 200–320 | `gauge{spent}` · `special{cutin}` (`match.cine`, `len` = 그 종류의 `cutin.first`) · `special{windup}` · `special{release}{special_release}` · (`summon{appear · act · leave}`) · (`entSpawn` · `entEnd`) · `special{impact}` · `hit{special_hit}` · (돌파 · 수비는 `duel`) · (슛은 `gkPrompt{show · press}` 와 `clash{start}` · `clashMash` · `clash{result}{clash}`) · `special{end}` | 시전자 `special` (`act` 는 5.2절), 공 `mode: 'special'` · `sp`, `match.prompt` · `match.clash`, `match.ents` |
| 31 | `special:ultimate` | 360 | 위와 같고 `full` 컷인(`cutin.first` 의 궁극기 값), 소환물 | 주장 |
| 32 | `hazards` | 300 | 경기장을 바꿔 가며 해저드 종류마다 `hazard{warn}` · `{start}` · `{hit}{hazard}` · `{end}` | `match.hazards`, 이때마다 `changed` |
| 33 | `goal` | 300 | `net` · `goal{goal}` · `whistle{goal}` · `phase{goal}` · `skip` | 넣은 팀 `emote · celebrate1`, 먹은 팀 `defeat1`, `match.goal` |
| 34 | `clock` | 240 | `clock{count}` × 10 · `clock{zero}` · `clock{buzzer}` · `golden{0 … 3}` · `dropBall` · `whistle{drop}` | `golden.stage`, 골키퍼 `out` |
| 35 | `end` | 240 | `whistle{half}` · `phase{halftime}` · `whistle{full}` · `phase{fulltime}` · `matchEnd` · `phase{ended}` | `match.result` |

- 필살기 장면은 roster 순서로 그 원형의 **첫** 필살기를 쓴다. 그 주인이 지금 경기에 없으면 주인의 팀을 홈으로 하는 새 가짜 경기로 바꾼다(`changed`).
- 사건의 칸은 9장의 표를 모두 채운다(값은 그럴듯한 고정값). 상태와 사건이 서로 맞는다 — 예: `special{release}` 의 `x, y, z` 는 그 틱의 공 자리다.

```js
// src/dev/nullmods.js — 12.1절의 생명 주기와 12.2–12.7절의 공개 이름을 모두 갖춘 빈 구현
import * as THREE from '../gfx/three.js';
export class NullModule {               // load · begin · resync · onEvent · sync · update · end · dispose · setQuality · resize — 모두 빈 함수 (load 는 바로 풀리는 Promise)
  constructor(ctx)
}
export class NullStage extends NullModule {
  // WebGL 을 만들지 않는다. scene = new THREE.Scene(), camera = PerspectiveCamera(BALANCE.camera.fovDeg, 16/9, 0.3, 400),
  // groups = { world, chars, fx, markers } (Group 넷), lighting = 기본값, renderer = null.
  // render(frame): #hk-canvas 에 2D 컨텍스트로 경기장을 위에서 그린다(선 · 선수 점 · 공) — 빈 화면이 아니게 (16.5절의 8번 규칙)
  // worldToScreen(v, out): camera 로 투영.  setGrade · setBackdrop: 빈 함수.  info(): 모두 0
}
export class NullChars extends NullModule {
  // actors = [], ball = new THREE.Object3D()
  // getAnchor(id, name, out): 선수 자리 + 이름별 높이 (root 0 · hips 0.95 · chest 1.35 · head 1.65 · top 1.85 · handL/R 1.1 에 옆으로 ±0.35 · footL/R 0.05 에 옆으로 ±0.15), id 가 'ball' 이면 공의 중심
  // getBone → null.  ghostOf → new THREE.Object3D().  flash · setTint · setGhost · playCine · stopCine: 빈 함수
  // createActor(heroId) → { id: -1, heroId, root: new THREE.Object3D(), placeholder: true, height: 1.8, play() {}, pose() {}, dispose() {} }
}
export class NullFx extends NullModule {
  // spawn → 0.  stop · flash · speedLines · letterbox · onomatopoeia: 빈 함수.  presets() → [].  count() → { particles: 0, emitters: 0, trails: 0, decals: 0 }
}
export class NullCamera extends NullModule {
  // sync 에서 ctx.stage.camera 를 공 위치 + (0, 14, 18) 에 두고 공을 본다. target = 공 자리 (Vector3)
  // shot = 'broadcast'.  shake · setPreset · setMode · cut: 빈 함수
}
export class NullUI {
  // constructor(ctx).  hud = new NullModule(ctx).  cutin = { show() {}, hide() {} }.  touch = { setVisible() {}, relayout() {} }
  // t(key, vars) → key (vars 가 있으면 뒤에 ' ' + JSON.stringify(vars))
  // flow(start) → matchIntentFromParams(ctx.params, ctx.settings)  — 메뉴 없이 주소의 경기를 끝없이 (16.1절)
  // after(summary, intent) → { type: 'menu' }.   show() → Promise.resolve(null).   hide · loading · banner: 빈 함수
  // error(msg): #hk-system 에 글자로.   pauseMenu() → 'resume'.   portrait(heroId) → 빈 div
}
export class NullAudio extends NullModule {
  // unlock() → true.  unlocked = false.  play() → null.  music · ambience · duck · setVolumes · setMuted · suspend · resume: 빈 함수.  names() → []
}
export const NULLS = { stage: NullStage, chars: NullChars, fx: NullFx, camera: NullCamera, ui: NullUI, audio: NullAudio };
export function isStub(mod)             // → bool.  mod instanceof NullModule || mod instanceof NullUI
```

- `NullStage` 가 2D 컨텍스트를 쓰는 것은 진짜 `Stage` 가 없을 때뿐이다(한 캔버스에 2D 와 WebGL 을 같이 쓸 수 없다).
- 빈 구현은 `?dev=1` 일 때 boot 가 진짜 모듈을 받지 못한 자리에만 들어간다(12.8절). 들어간 이름은 `__hk.stubs` 에 남고, `shot.mjs` 는 `dev=1` 이 없으면 실패로 본다(16.5절).

### 18.4 합치는 차례와 이정표

이정표마다 **있어야 할 파일과 내보낼 이름**(`check.mjs --require` 가 본다 — 16.7절)과 **받아들이는 검사**가 있다. 검사는 명령으로 돌리는 것과 사람이 눈으로 보는 것 둘 다다. 이정표는 앞의 것을 모두 포함한다.

**M0 — 첫날: 계약의 뼈대**

| 파일 | 내보낼 이름 |
|---|---|
| `index.html` · `css/base.css` · 각 담당의 빈 CSS (`fx2d` `ui` `hud` `touch` `cutin`) | — |
| `src/data/index.js` | 3.1 · 3.2절의 이름 전부 (`BALANCE` `PITCHES` `PITCH_DEFAULT` `loadData` `dataReady` `listTeams` …). `validateData` 는 `src/data/validate.js` |
| `src/data/enums.js` · `validate.js` | 3.4절의 상수 전부 · `validateData` |
| `src/core/params.js` · `loop.js` · `input.js` · `bus.js` · `save.js` · `rng.js` · `math.js` · `assets.js` · `scenes.js` · `debug.js` | `PARAM_SPEC` `parseParams` `matchIntentFromParams` `withOverrides` `paramsToSearch` · `createLoop` · `createInput` · `createBus` · `createSave` · 11.5절의 여덟 · 11.6절의 열넷 · `createAssets` · `createScenes` · `installDebug` |
| `src/main.js` · `src/scenes/boot.js` `menu.js` `match.js` | 장면은 `default` |
| `src/dev/mockmatch.js` · `nullmods.js` | `createMockMatch` `mockSummary` `mockInfo` `CAROUSEL_SCENES` `createCarousel` `checkMock` · `NullModule` `NullStage` `NullChars` `NullFx` `NullCamera` `NullUI` `NullAudio` `NULLS` `isStub` |
| `src/gfx/three.js` | 2.2절의 내용 그대로 |
| `src/sim/index.js` · `core.js` · `fallback.js` · `ai/index.js` · `specials/index.js` | 8장 첫머리의 열 · `makeSim` · `FallbackAI` `FallbackSpecials` · 8.5절의 넷 · 8.6절의 열 |
| `tools/serve.mjs` · `check.mjs` · `schema.mjs` · `manifest.mjs` | `startServer` · — · `EVENT_FIELDS` `checkMatch` `checkEvent` `diffMatch` · `buildManifest` |

받아들이는 검사:

- `node tools/check.mjs --require M0` — FAIL 0.
- `node tools/serve.mjs` 로 `?scene=match&mock=1&dev=1` 을 열면 빈 구현 여섯(`__hk.stubs` 여섯)과 회전목마가 콘솔 오류 없이 돈다. `checkMock()` 이 `[]`.
- `node tools/shot.mjs --q 'scene=match&mock=1&dev=1'` — PASS (`NullStage` 의 2D 그림이 빈 화면 검사를 넘는다).

**M1 — 화면 없이 도는 시뮬레이션** (sim-core · data · tools, 끝에 sim-ai)

| 파일 | 내보낼 이름 |
|---|---|
| `src/sim/match.js` `step.js` `events.js` `time.js` `input.js` `players.js` `physics.js` `actions.js` `combat.js` `keeper.js` `rules.js` `hazards.js` | 8.4절에 적힌 것: `events.js` `emit` · `time.js` `requestHitStop` `requestSlow` `clearSlow` `applyFeel` `startCine` · `players.js` `setState` `canAct` `isHittable` `teamX` `addKi` `spendKi` `stagger` `launch` `knockdown` `stun` `playersInRadius` · `combat.js` `applyHit` · `physics.js` `ballGive` `ballKick` `ballFree` `ballSpecial` `predictBall` `ballLanding` · `keeper.js` `gkCatch` `gkParry` |
| `src/sim/debug.js` | `worldHash` (16.6절) |
| `src/sim/ai/*` (진짜) | 8.5절의 넷 |
| `tools/simtest.mjs` · `tools/simtest/gdd18.json` · `src/scenes/simview.js` | — · — · `default` |

받아들이는 검사:

- `node tools/simtest.mjs data matches inputs equiv determinism --matches 40 --stub specials` — PASS (목표 지표의 WARN 은 된다).
- `node tools/simtest.mjs perf --profile --stub specials` — 15,000 틱/초 이상, `step` 평균 60 µs 이하.
- `node tools/simtest.mjs physics` — 결과를 design 에게 넘긴다(WARN 은 실패가 아니다).
- `node tools/check.mjs --require M1` — FAIL 0 (`sim-pure` · `node-load` 포함).
- `node tools/shot.mjs --q 'scene=simview&seed=1&speed=4&dev=1'` — PASS, 그리고 눈으로: 열 명이 공을 다투고 골이 난다.
- sim-ai 가 들어온 뒤: `--stub` 없이 `simtest matches` 40/40 끝남, `--profile` 로 `thinkAI` 평균 10 µs 이하.

**M2 — 대역으로 그리는 경기** (gfx-stage · gfx-chars · gfx-camera · gfx-fx 의 타격감 · ui 의 HUD · audio 의 타격음)

| 파일 | 내보낼 이름 |
|---|---|
| `src/gfx/gltf.js` · `quality.js` · `stage.js` · `post.js` · `stage/*` | `initGltf` `loadGLB` `loadTexture` `canvasTexture` `disposeObject` · `TIERS` `QUALITY` `detectTier` `resolveQuality` `createAutoQuality` · `Stage` |
| `src/gfx/chars.js` · `chars/actor.js` `animator.js` `animmap.js` `procanim.js` `placeholder.js` `outline.js` `markers.js` `markbatch.js` `batch.js` `rigfast.js` `posemix.js` `ball.js` | `Chars` · (`animmap.js` 는 `LAUNCH_ANIM` `GUARD_ANIM` `DRIBBLE_ANIM` `DEFENSE_ANIM` — 14.5절) |
| `src/gfx/camera.js` · `camera/follow.js` `shake.js` | `CameraDirector` |
| `src/gfx/fx/index.js` · `fx/feel.js` `particles.js` | `Fx` |
| `src/ui/index.js` · `hud.js` · `text.js` | `UI` |
| `src/audio/index.js` · `synth.js` `sfx.js` | `AudioSys` |
| `src/scenes/viewer.js` · `stagelab.js` · `tools/shot.mjs` | `default` |

받아들이는 검사:

- `node tools/shot.mjs --preset smoke` — PASS, `dev=1` 없이(빈 구현 없음). 눈으로: BRIEF 9장의 달 경기 한 장에 경기장 · 골대 · 열 명(대역 인형, 이순신만 모델) · 공 · 점수판 · 시계가 보인다.
- `--preset pitches` 의 8개 모두 PASS, 그리고 경기장마다 눈으로.
- `--preset zero` PASS — 에셋 0개로 같은 경기가 돈다. `?ph=1` 도.
- `--preset viewer` PASS — `yi_sunsin` 의 `ViewerCheck` 가 모두 ok.
- `stagelab` 의 `check()` 가 경기장 8곳 × `high` 에서 17.2절의 예산 안.
- 사람이 키보드로 한 판: 이동 · 패스 · 슛 충전 · 타격 3연타 · 태클 · 회피 · 전환이 된다. 타격에 불꽃 · 흔들림 · 소리가 난다.
- 데스크톱에서 `?perf=1` 로 `high` 의 p90 이 16.7 ms 안.

**M3 — 필살기 · 격돌을 끝에서 끝까지** (sim-specials · gfx-fx · gfx-camera 의 연출 · ui 의 컷인 · gfx-chars 의 14.5절 · audio 의 필살기 소리)

| 파일 | 내보낼 이름 |
|---|---|
| `src/sim/specials/*` (진짜) · `choreo.js` | 8.6절의 열 · `CHOREO` |
| `src/gfx/fx/elements.js` `archetypes.js` `impacts.js` `summons.js` `ents.js` `ballfx.js` `hazardfx.js` `screen.js` `trails.js` `shock.js` `decals.js` | — |
| `src/gfx/camera/director.js` `shots.js` | — |
| `src/ui/cutin.js` · `src/ui/portrait.js` | — |
| `src/scenes/fxlab.js` · `camlab.js` | `default` |

받아들이는 검사:

- `node tools/simtest.mjs specials` — 104/104 PASS (원형 22 + 궁극기 8 모두).
- `node tools/simtest.mjs matches equiv determinism --matches 40` (`--stub` 없이) — PASS. 원형 덮기의 WARN 은 두 개까지.
- `node tools/shot.mjs --preset specials` — 46개 모두 PASS. 눈으로: BRIEF 5.1 의 세 박자(컷인 → 발동 동작 → 임팩트)가 보이고, 공이 발에 닿는 순간에 임팩트가 터진다.
- `--preset specials-all` — 104개 모두 PASS.
- 사람 골키퍼로 필살 슛을 받는 경기(`?auto=match&human=0&special=<팀 1 선수의 필살 슛>`): 타이밍 고리와 격돌 막대가 보이고 누를 수 있다.
- 첫 번째로 쓰는 필살기에서 끊김이 없다(`?perf=1` 의 `longTasks` 0 — 17.3절).

**M4 — 메뉴 · 토너먼트 · 터치 · 소리**

| 파일 | 내보낼 이름 |
|---|---|
| `src/ui/flow.js` · `screens/*.js` (15) · `tournament.js` `dreamteam.js` `practice.js` · `touch.js` | — |
| `src/audio/music.js` `crowd.js` `voice.js` `mixer.js` | — |
| `src/scenes/uilab.js` · `audiolab.js` | `default` |

받아들이는 검사:

- `node tools/shot.mjs --preset ui` 의 15개 모두 PASS, `uilab` 의 `check()` 가 넘치는 글자 0 · 없는 글자 0. 눈으로 화면마다.
- `--preset mobile` PASS — 터치 패드가 보이고, 세로 화면에 가로 돌리기 덮개.
- `node tools/shot.mjs --context-loss` — PASS, 되찾은 뒤의 한 장이 앞의 한 장과 같은 장면.
- `audiolab` 의 `check()` — NaN · 무음 · 넘침 0.
- 사람이 메뉴에서: 빠른 대전 한 판 → 결과 → 메뉴. 컵을 처음부터 우승까지(`?speed=8` 를 써도 된다), 중간에 새로 고쳐도 `herokick.cup` 으로 이어진다. 드림팀을 만들어 저장하고 그 팀으로 한 판. 수련 과제 10개를 끝낸다.
- 진짜 기기에서: iOS Safari 와 안드로이드 Chrome 에서 첫 누름에 소리가 나고, 탭을 바꿨다 오면 멈춰 있고, 세로로 들면 덮개가 뜬다. 게임패드로 한 판.

**M5 — 다듬기**

받아들이는 검사 (새 파일은 없다):

- `node tools/check.mjs --require M5` — FAIL 0, `sim-order` · `console` · `text` 의 WARN 0.
- `node tools/simtest.mjs all --matches 200 --targets fail` — PASS. 목표 지표가 모두 `BALANCE.match.targets` 안.
- 17장의 예산을 진짜 기기에서: 데스크톱 `high` p90 ≤ 16.7 ms, 중급 폰 `auto` 로 30 fps 이상, 첫 킥오프 뒤 긴 일 0, 17.4절의 받기 시간.
- 들어온 영웅 GLB 마다 `viewer` 의 검사가 ok. 그래도 `--preset zero` 는 여전히 PASS.
- 전체 스크린샷(`smoke` `pitches` `specials` `ui` `mobile`)을 사람이 한 번에 넘겨 보며 어색한 곳을 고친다.

---

## 19. GDD · ANIM 를 바로잡은 곳과 남은 문제

우선순위(머리말)에 따라 이 문서가 GDD · ANIM.md · ROSTER.md · 데이터 파일의 설명보다 위다. 아래는 이 문서가 그것들과 **다르게 정한 곳**을 한곳에 모은 것이다. 구현은 이 문서를 따르고, 아래 문서들의 주인은 다음에 고칠 때 이 표를 보고 맞춘다. 숫자의 정본은 여전히 데이터 파일이다(머리말).

### 19.1 BRIEF · 데이터 파일과 모양이 다른 곳

| # | 원래 | 이 문서 | 절 |
|---|---|---|---|
| 1 | BRIEF 3장: 데이터를 `teams.js` · `heroes.js` · `specials.js` 로 나눈다 | 실제로 온 `roster.json` 한 파일(팀 8 · 영웅 40 · 필살기 104 · 소환물 14)을 `src/data/index.js` 로만 읽는다 | 3장 |
| 2 | BRIEF 7장: 경기장 값이 평평하다(`gravity`, `ballFriction` …) | 파일은 `physics` · `hazards` · `look` 으로 묶여 있다. `getPitch()` 가 BRIEF 의 이름을 별칭으로 붙인다 | 3.3절 |
| 3 | 팀 색이 겹칠 때의 규칙이 어디에도 없다 (ROSTER.md 는 나라 팀끼리 20° 떨어뜨렸을 뿐 — 드림팀은 겹칠 수 있다) | `resolveKits`: 거리 0.173 미만이면 원정의 주 · 보조색을 맞바꾸고, 그래도 가까우면 흰색 · 짙은 회색 중 먼 쪽 | 3.3절 |
| 4 | `roster.json` 의 영웅 `height` | **그림 전용**. 판정은 `BALANCE.player` 의 캡슐 하나를 모두 같이 쓴다 | 4.3절 |
| 5 | BRIEF 8장: "공용 클립 71개" | 검수 뒤 `assets/clips/index.json` 132줄 = 진짜 123 + 다른 이름 1 + 거울상 8 | 14장 |
| 6 | GDD 16.3 · `BALANCE.modes.options.quality` 의 주석: 낮음 · 중간 · 높음 · 자동 | `ultra` 를 더한다(데스크톱이 남는 힘을 쓰게). 자동 조절이 올라가서만 닿는다. 검수(20.14절)에서 `balance.js` 에 `fx.particleScale.ultra = 1.0` 과 주석을 더했다 | 3.4 · 17.1절 |
| 7 | `BALANCE.modes.options.autoSwitch` 의 주석: `'on'` · `'assist'` · `'off'` | GDD 16.3 의 "항상" 을 따라 `'always'`. `createMatch` 와 `?autoswitch=` 는 `'on'` 을 `'always'` 의 다른 이름으로 받는다. 검수(20.14절)에서 `balance.js` 의 주석도 이렇게 고쳤다 | 8.1 · 16.1절 |
| 8 | ROSTER.md | 다른 곳 없음 — ROSTER.md 는 `roster.json` 을 사람이 읽게 옮긴 것이고 이 문서도 `roster.json` 을 정본으로 읽는다 | — |

### 19.2 GDD 를 바로잡거나 좁힌 곳

| # | GDD | 원래 | 이 문서 | 절 |
|---|---|---|---|---|
| 1 | 9.1 시간표 | "준비 동작 동안 세상은 다시 움직인다" — 보통 빠르기 | 필살 슛 · 궁극기의 준비 동작에 슬로모션 `launch` = `clamp(W / L, 0.25, 1)` 를 건다. 세계의 틱 수는 그대로 `W` 라 수비의 시간은 GDD 와 같고, 화면에서만 0.6–1.0초(궁극기 1.4–1.8초)의 발동 동작으로 보인다 — BRIEF 5.1 이 GDD 보다 위다 | 10.2 · 14.5절 |
| 2 | 9.1 | "화면 없는 시뮬은 컷인 정지를 0틱으로. 결과는 같다" | 무엇이 같은지를 정했다: 화면 없는 실행은 `intro` 를 건너뛰고 연출 단계를 1틱으로 줄인다. 결과를 남기는 값은 `play` 에서만 나아가고, 킥오프 정렬이 끝나는 틱에 선수 · 공 · 시간 · 개체를 맞춰 놓는다. 같음은 `play` 의 세계 틱으로 맞춘 `worldHash` 열로 확인한다 | 4.1 · 8.3 · 16.6절 |
| 3 | 9.7 · 9.9 | AI 의 격돌 연타와 골키퍼 타이밍이 언제 정해지는지 없음 | 격돌 · 타이밍 버튼이 **시작될 때** 한 번에 뽑는다(`aiClashMash` · `aiGkSpecial`). 연출 정지 중과 `play` 가 아닌 단계에서는 `sim` · `ai` 난수를 쓰지 않는다 | 8.3 · 8.5절 |
| 4 | 9.1 | "발동" | 사건 `special{phase:'release'}` 가 GDD 의 발동이자 BRIEF 5.1 의 3박자(임팩트)다. `special{phase:'impact'}` 는 날아간 뒤 무언가에 닿는 것 | 9.6절 |
| 5 | 13.2 | "화면 밖의 국소 히트스톱은 절반" — 시뮬레이션은 카메라를 모른다 | "화면 밖" = GDD 12.1 의 식으로 계산한 명목 카메라 목표점에서 `|Δx| > 17` 또는 `|Δz| > 11` | 10.2절 |
| 6 | 12.2 | 필살 슛 준비 동작: "12틱에 걸쳐 쏘는 선수 뒤 4 m · 높이 1.2 m" | 그 필살기의 `choreo.camera`(`orbit` `low` `top` `side` `dolly`)로 고른다(BRIEF 5.1). 필살 돌파 · 수비는 GDD 그대로 당긴 중계 시점 — 준비 동작이 6–16틱이라 다섯 샷이 읽히지 않는다 | 12.5절 |
| 7 | 17.3 | 게임패드에 궁극기 · 일시정지가 없다 | RB(5) = 궁극기, Start(9) = 일시정지 (BRIEF 4장의 키보드 배치와 짝) | 11.2절 |
| 8 | 16.3 | 품질 "자동" 이 무엇을 보는지 없음 | 첫 단계 고르기와 p90 프레임 시간으로 오르내리는 규칙, 단계별 값 | 17.1절 |
| 9 | 16.1 | 컵의 다른 경기는 "프레임당 600틱" | 600 은 상한이고 `Runner.run(budgetMs = 8)` 의 시간 예산이 먼저다 | 8.7 · 17.3절 |
| 10 | 17 (HUD 와 터치) | 세로 화면 덮개 | 덮개는 core 가 `#hk-system` 에 띄우고 글자는 `text.js` 의 `system.rotate`. 데스크톱의 세로로 긴 창에는 띄우지 않는다 | 17.5절 |
| 11 | 18 (계산으로 확인한 숫자) | 계산으로 낸 공 · 슛 · 필살 슛의 숫자 | 시뮬레이션과 다르면 `simtest physics` 가 WARN 으로 알릴 뿐 실패로 보지 않는다(GDD 스스로 "계산"이라 적었다) | 16.6절 |

### 19.3 ANIM.md 3–4장과 다른 곳 (14장이 이긴다)

ANIM.md 3–4장은 클립을 사기 **전의** 계획표다. 산 뒤의 결과는 ANIM.md 11 · 12장과 `assets/clips/index.json` 이 정본이고(14장 들머리), 이 문서는 그것에 맞춰 상태 → 클립을 정했다.

| # | ANIM.md | 원래 | 이 문서 | 절 |
|---|---|---|---|---|
| 1 | 3 · 이동 | `jog` = `run` 을 0.7–0.8배속 | `jog` 는 없다. 2.2 m/s 아래는 `walk`, 그 위는 `run` · `sprint` · `dribble`, 모두 `stride` 에 묶는다 | 14.3절 |
| 2 | 3 · 공 다루기 | `pass_long` · `cross` = `shot` 을 재생 배속 1.0–1.15 로 | 상태 `kick` 의 `sub` 로 고른다: `lob` `chip` → `chip`, `firm` `shot` `clear` `gkPunt` → `shot`, `ground` `through` `kickoff` → `pass`. 시각은 배속이 아니라 `sync contact` | 14.3절 |
| 3 | 3 · 공 다루기 | 헤더 = `jump` + 덧입힘 `header_nod` | 진짜 클립 `header` (156, `aim` −51°, ANIM.md 12장). `header_nod` 는 이름 풀기에서 `jump` 로 떨어졌을 때만 | 14.3 · 14.6절 |
| 4 | 3 · 격투 | 타격 종류마다 클립 하나, `punch1` · `punch2` 는 대신 트는 줄 | `atkStyle` × `sub` × `counter` 의 표. `punch1` · `punch2` 는 진짜 클립(191 · 193) | 14.4 · 14.6절 |
| 5 | 3 · 격투 | 상태 `stand_tackle` → 클립 `tackle_stand` | 시뮬레이션에 서서 하는 태클 상태는 없다(5.1절). `tackle_stand` 는 `kick` 공격 방식의 2타 등에 쓴다 | 14.4절 |
| 6 | 3 · 골키퍼 | `gk_ready` = 245 Idle_5, `ready` = 250 Idle_10 | 원본을 맞바꾼 `index.json` 의 이름을 그대로 쓴다 (ANIM.md 11.2) | 14.3절 |
| 7 | 3 · 필살기 공통 | `power_up`: "컷인 정지 직전 0.3초 + 정지 동안의 자세" | 컷인 정지는 요청한 틱에 바로 시작하므로 "직전" 이 없다. `special{phase:'cutin'}` 에 한 번 틀고 끝 자세로 멈춘다. 궁극기는 `roar` | 14.5절 (다) |
| 8 | 4.1 | 궁극기: `ult_windup`(`cast_big`)으로 소환물을 부른 뒤 launch | 컷인 정지 중에는 `roar`, 준비 동작의 앞 `ultPre` 구간에 `cast_big` 의 `[0.57 → 1.70]`, 그 뒤 launch | 14.5절 (나) |
| 9 | 4.1 | "띄우기 시작" · "접촉 높이" 의 계획값 | `CHOREO.launch` 의 `lead` · `at` — 산 클립의 접촉점(`pts`)에서 낸 값 | 14.5절 (가) |
| 10 | 4.1 | `skyfall` 의 `rootLift` 2.2 m | `lift` 1.2 m (ANIM.md 12.2 가 고친 값) | 14.5절 |
| 11 | 4.1 | `rapid`: 주먹 `hit` 세 번 | 꾸밈 `hit` 둘 + 판정 `contact` (ANIM.md 12.2) | 14.5절 |
| 12 | 4.4 | `shock` = `sp_stomp`, 판정 이벤트 `land` | 앞 40% `jump` → 나머지 `plunge`, `sync` `hit` (ANIM.md 12.2). `sp_stomp` 은 발동 `stomp` 의 앞 동작으로만 | 14.5절 (마) |
| 13 | 4.4 | `pull` = `pull_rope` (순환) 만 | 준비 동작에 `cast_raise` 의 `[0 → 0.50]` 을 더하고 `active` 에 `pull_rope` | 14.5절 (마) |
| 14 | 12.3 (`aim`) | 클립에 접촉 방향을 구워 넣음 | 발동 클립의 `yawOffset` 은 모두 0. 보통 오버헤드킥(`aerial · overhead`)만 `seg` 로 돌아서는 앞뒤를 자르고 `yawOffset = π` | 14.3 · 14.5절 |
| 15 | 12 · 검수 | `gk_dive_r` 를 465 에서 다시 만듦 — 손이 공에 꼭 닿지 않는다 | 덧입힘 `reach_ball` 로 팔을 공 쪽으로 뻗는다 | 14.3 · 14.6절 |

### 19.4 이 문서를 마무리하며 앞 장에서 고친 곳

16–19장을 쓰면서 앞 장의 이름 · 서명을 맞췄다. 구현은 고친 쪽을 따른다.

| 절 | 고친 것 |
|---|---|
| 1.4 | sim-ai 창구의 이름 `aiGkSpecialDecision` → `aiGkSpecial` (8.5절과 같게) |
| 2.6 | 없는 CSS 는 `serve.mjs` 가 빈 CSS 로 준다 (16.4절) |
| 3.4 | `QUALITIES` 에 `ultra` 와 그 주석 |
| 4.1 · 7장 8단계 · 8.3 4번 | 결과를 남기는 값은 `play` 에서만, 킥오프 정렬의 맞춤, `worldHash` 로 확인 |
| 8.1 | `autoSwitch` 의 `'on'` 을 `'always'` 로 받는다 |
| 11.1 | 루프가 `stepOnce(n)` 을 내보낸다 (`__hk.step`) |
| 11.4 | 저장 열쇠 `herokick.autoTier` |
| 12.1 | `ctx.debug`, `ctx.settings` 는 URL 덮개를 씌운 보기 |
| 12.5 | 돌파 · 수비의 준비 동작 카메라 |
| 12.8 | `matchIntentFromParams(ctx.params, ctx.settings)`, `params.do` 는 배열이라 차례로 건다, 빈 구현은 `NULLS[key]` |
| 14장 들머리 · 14.3–14.6 | ANIM.md 12장의 검수 결과(`header` · `punch1/2` 진짜, 오버헤드킥의 `seg`, `yawOffset` 0, `shock` 의 `plunge`, `gk_dive_r`) |

### 19.5 남은 문제

| # | 문제 | 누가 | 언제까지 | 그동안 |
|---|---|---|---|---|
| 1 | `animlib.js` 에 `lib.addCanonical(name, canonClip, meta)` 가 없다 (15.5절의 요청) | `anim` | M2 | gfx-chars 가 절차 자세를 자기 캐시로 굽는다 |
| 2 | ~~발동 동작의 숫자(`CHOREO`)가 `balance.js` 에 없다~~ — **풀림**(20.14절): `BALANCE.special.choreo` 로 옮겼고 `choreo.js` 는 그것을 읽는다 | — | — | — |
| 3 | `BALANCE.match.targets` 를 아무도 재 보지 않았다 | `design` · `sim-ai` | M1 · M3 의 `simtest` | WARN 으로만 본다. M5 에 `--targets fail` |
| 4 | ~~`BALANCE.fx.particleScale.ultra` 가 없고 `modes.options` 의 주석이 어긋났다~~ — **풀림**(20.14절): `balance.js` 를 고쳤다 | — | — | — |
| 5 | 돌파 · 수비의 준비 동작 카메라를 GDD 의 당긴 중계로 둔 것이 BRIEF 5.1 의 "연출"에 모자라지 않은가 | `gfx-camera` · `design` | M3 의 눈 검토 | 12.5절의 임시 규칙 |
| 6 | 보통 오버헤드킥의 그림이 `aerial.overhead.facingAway` 와 맞게 도는가 (14.3절의 `yawOffset = π`) | `gfx-chars` | M3 (`viewer` · `fxlab`) | 14.3절대로 |
| 7 | GDD 18장의 계산과 시뮬레이션의 차이 | `design` | M1 뒤 `simtest physics` | WARN |
| 8 | iOS Safari · WebKit 을 이 기기에서 시험할 수 없다(Playwright 의 Chromium 만 있다) | `core` · `ui` · `audio` | M4 진짜 기기 | Chromium 으로 본다 |
| 9 | 영웅 모델이 40 가운데 1 (`yi_sunsin`) | `asset` | 계속 | 대역 인형. `--preset zero` 와 `?ph=1` 을 늘 통과시킨다 |
| 10 | 소리 파일 · 초상 · 컷인 그림 · 바닥 · 하늘 질감이 없다 | `asset` | M4 | 합성음 · 그려 낸 그림 · 절차 바닥 (13장) |
| 11 | 17장의 예산은 어림값이다 | 렌더 담당 모두 | M2 · M5 의 측정 | 측정 뒤 "요청"으로 고친다 |
| 12 | 2차 구매 클립(`knee` `elbow` `hammer` `kip_up`)이 없다 | `anim` · `asset` | 영웅을 더 리깅할 때 | 대체 클립 (14.6절) |
| 13 | BRIEF 5.1 의 "`guard` 6종이 각각 두 번 이상" 은 세이브가 8개(골키퍼 8명)라 지킬 수 없다(6 × 2 = 12). `validate_roster.mjs` 는 "최소 1회" 로 보고 통과시킨다 — 지금 `palm` `slash` `vortex` `roar` 가 1회 | 소유자 · `design` | M3 전 | 1회 허용(검수기의 규칙). 세이브를 늘리거나 BRIEF 를 고칠지는 소유자가 정한다 |
| 14 | 20.9 · 20.10절의 임팩트 · 카메라 숫자는 눈으로 맞춘 첫 값이다 | `gfx-fx` · `gfx-camera` | M3 의 `fxlab` 눈 검토 (고품질 다듬기는 다음 모델 차례 — `docs/NEXT.md`) | 표의 값 |
| 15 | `layouts.json` 의 `_meta.fields.prop` 이 없는 파일 `assets/props/index.json` 을 가리킨다(실제는 `index.*.json` 넷) | `tools/blender` 의 주인 | 다음에 만들 때 | 20.11절대로 넷을 합친 표로 읽는다 |
| 16 | `animlib.js` 머리 주석의 "index.json 만 받는다 (22 KB)" — 지금 50 KB | `anim` | 아무 때나 | 17.4절의 클립 묶음 1.64 MB 는 실제 크기(`index.json` 50 KB 포함)로 셈했다 |
| 17 | 리플레이 · `hashMatch` 의 일치는 V8(node · Chromium)에서만 약속한다(20.13절). Firefox · Safari 에서 같은 시드의 경기가 마지막 자리까지 같다는 보장이 없다 | `sim-core` | 필요해지면(온라인 대전 등) | 같은 엔진 안에서만 비교한다 |
| 18 | 스틱이 월드 축이다(`digitalStick` D = +x). 기본 시점 `diagonal` 은 요 26° 라 패스 · 크로스 · 태클 방향이 화면에서 26–32° 어긋난다 (20.15절) | `core`(input) · `gfx-camera` | 다음 입력 손질 | `broadcast` 시점(요 0)에서는 맞다 |
| 19 | 선수 전환 · 어깨치기 · 크로스의 안내 글이 옛 동작 그대로다(`set.autoSwitch` 항상/보조/끔, `help.b` "태클", `help.tip` "공을 가진 선수로 자동으로") (20.15절) | `ui`(text.js · help.js) | 다음 메뉴 손질 | GDD 16.3 · 17.3 이 정본 |
| 20 | 필살 슛이 기력 있는 골키퍼를 상대로도 79% (26/33) 들어가고 골의 86%가 필살 슛이다(GDD 8.4 · 9.7 의 목표와 다름). `realism` 의 R4 · R10a · R10b · R14 · R16 이 FAIL (20.15절) | `sim-specials`(clash.js) · `sim-ai` | 다음 균형 손질 | `realism` 은 `all` 에만 있고 기본 묶음에는 없다 |

---

## 20. 검수 — 빈 곳을 메운 결정

2026-12-18 의 적대적 검수에서 모듈마다 "이 문서만 보고 구현한다면 어디서 짐작해야 하는가"를 찾았고, 찾은 곳마다 아래처럼 정했다. 앞 장의 해당 자리에는 이 장을 가리키는 한 줄을 넣었다. 앞 장과 이 장이 어긋나 보이면 **이 장이 이긴다**(이 장이 더 늦게, 더 좁게 정한 것이다). 숫자의 정본이 데이터 파일이라는 머리말의 규칙은 그대로다 — 이 장에 새로 적힌 숫자는 머리말의 (가) 구현 상수다.

### 20.1 경기장 경계 — 공 · 선수 · 골문 지붕 · 펜스

**공이 있을 수 있는 곳** (`r = BALANCE.ball.radius × ball.scale`, `L = field.halfLength` 22, `W = field.halfWidth` 14, 골문 `gw = goal.halfWidth` 2.75 · `gh = goal.height` 2.4 · `gd = goal.depth` 2):

```
|z| ≤ W − r                                          (어디서나)
|x| ≤ L − r                                          (골문 입구 기둥 밖, 또는 y > gh)
|x| ≤ L + gd − r    단, |z| ≤ gw − r 이고 y ≤ gh − r 일 때만 (그물 안)
y ≥ r                                                (위쪽 끝은 없다 — 보이지 않는 벽은 위로 끝없이 선다)
```

- 면과 `ballWall.part`: `|z| = W` 와 골문 밖의 `|x| = L` 은 `y ≤ field.fenceHeight` 에서 `'fence'`(반발 `ball.wall.fenceRestitution`), 그 위에서 `'upper'`(반발 `upperRestitution`). 크로스바 위의 `|x| = L` 면도 `'upper'` 다(GDD 5.6). 그물의 뒤(`|x| = L + gd`) · 옆(`|z| = gw`) · 지붕(`y = gh`)은 **안쪽 면만** 있고 `net` 사건과 그물 반발(`ball.net`)을 쓴다. 지붕 안쪽에 맞으면 `net` 과 함께 `ballWall{part:'roof'}` 를 낸다.
- **골문 지붕 위에 얹힌 공은 생기지 않는다.** 지붕 위로 가는 길은 크로스바 위의 `'upper'` 면이 막는다. GDD 2.4 의 "지붕 경사로 굴러 내려온다" 는 이 규칙으로 바꿨다(GDD 도 고쳤다).
- **안전 투영.** 물리의 부분 스텝이 끝난 뒤에도 공의 중심이 위 영역 밖이면(순간이동 `tp`, 필살 궤적의 끝, 해저드 · 소환물의 충격처럼 물리를 거치지 않은 이동에서만 생긴다) 가장 가까운 면 안쪽으로 옮기고, 그 면을 향한 속도 성분을 `−0.4 ×` 로 뒤집는다. 속력이 1 m/s 를 넘었으면 `ballWall{part:'upper'}` 를 낸다. `cfg.debug` 의 불변식 검사(7장 12단계)는 투영 **뒤**를 본다.
- **펜스에 기대어 선 공.** 벽에 닿은 순간 벽을 향한 속도 성분이 `ball.bounce.minVy` (0.9 m/s) 보다 작으면 튀기지 않고 0 으로 둔다(벽에 붙어 떨리지 않게). 그 밖에는 보통 공이다 — 드리블의 기준점(GDD 6.1)은 위 영역을 `r` 만큼 더 줄인 곳으로 자르므로, 펜스나 모서리를 보고 선 선수는 공을 펜스에 붙인 채 몬다. 모서리 공 `(±21.89, ±13.89)` 도 선수 경계(아래)에서 0.41 m 라 `dribble.controlRadius` (1.35) 안이다. 아무도 건드리지 않으면 교착 규칙(`match.stall.noTouchTicks`)이 드롭볼로 푼다.

**선수가 있을 수 있는 곳**: 캡슐 중심이 `|x| ≤ L − player.radius` (21.6), `|z| ≤ W − player.radius` (13.6). 골키퍼도 같고, **누구도 그물 안에 들어가지 않는다.** 모든 상태(`launched` 의 비행, 필살 준비 동작의 `advance`, `blink` 의 도착점, `scripted` 이동, 격돌의 `goalCarryGkSpeed`)에 7장 7단계에서 똑같이 자른다. 잘린 축의 속도와 넉백 성분은 0 이 된다(튀지 않는다). 예외는 골든골 3단계의 `out` 골키퍼 하나: 팀 좌표 `(−21.6, ±4.3)` (그 틱의 공과 반대쪽 z, 공이 `z = 0` 이면 `+4.3`)에 앉고 충돌이 없다.

`simtest` 의 `bounds` 검사(16.6절)는 선수를 이 값 + 0.001 로 본다.

**펜스 그림.** `layouts.json` 의 `fence` 는 판의 앞면이 `bbox.max[2]` (0.18 m) 앞에 있다. Stage 는 kit 의 `fence` 를 놓을 때 판의 앞면이 충돌 면에 오도록 옮긴다: `rotationY` 가 0 · π 인 조각은 `z = ±(W + 0.18)` (= ±14.18), ±π/2 인 조각은 `x = ±(L + 0.18)` (= ±22.18). 길이 방향 자리(x 또는 z)와 골문 입구의 빈틈은 `layouts.json` 그대로다. 그래서 공은 판에 닿아 보이는 자리에서 튄다.

### 20.2 킥오프 — 자리 · 공 · 보호 구역

GDD 2.2 의 "상대는 첫 터치 또는 90틱이 지날 때까지 센터 서클 밖" 을 이렇게 정한다.

**자리** (팀 좌표 — `teamX` 로 x · z 를 함께 뒤집는다. `createMatch` 직후와 정렬이 끝나는 틱에 같은 규칙):

| 누구 | 자리 | 방향 |
|---|---|---|
| 킥오프 팀의 `MF` 칸 선수 | `BALANCE.field.spawn.kickoffTaker` (−0.6, 0) | 상대 골문 쪽(+x′) |
| 킥오프 팀의 나머지 | `field.spawn[칸]` | +x′ |
| 수비 팀 | `field.spawn[칸]`. 다만 센터에서 `R = match.kickoff.protectRadius + player.radius` (5.4 m) 안이면 센터에서 바깥으로 `R` 까지 민다 — 지금 값으로는 `MF` 가 (−3.5, 0) → (−5.4, 0) | +x′ |
| 공 | `(0, r, 0)`, `mode: 'placed'`, `owner: −1` | — |

- 정렬(`kickoff.setupTicks`) 동안 선수는 `scripted` 로 이 자리로 뛰어가고, 정렬이 끝나는 틱에 정확히 놓인다(4.1절).
- **휘슬이 끝나 `play` 가 되는 틱**(7장 4단계): `ballGive(match, 킥오프 선수, 'kickoff')` → 공 `owned`, `possession{how:'kickoff'}` · `kickoff` 사건. 그리고 `match.protect = { team: 수비 팀, t: match.kickoff.protectTicks, taker: 킥오프 선수 id }`.

**보호 구역** (`match.protect`, 4.1절에 더한 칸):

- 있는 동안 7장 7단계에서 수비 팀 선수의 중심이 센터에서 `R` 안이면 반지름 방향으로 `R` 까지 민다(넉백 없음, 속도의 안쪽 성분 0).
- 있는 동안 수비 팀의 필살 수비 요청은 `specialDenied{reason:'state'}` 로 거절된다(끌어당김의 부채꼴 12 m 가 서클 안까지 닿기 때문). 세이브는 막지 않는다 — 킥오프 선수가 필살 슛을 걸면 공이 발을 떠나는 순간 보호가 끝나므로 세이브의 차례에는 이미 없다. 타격 · 태클도 막지 않는다 — 서클 밖에서는 닿지 않는다.
- `t -= time.scale` (세계 틱). 다음 중 하나가 되는 틱에 `match.protect = null`: `t ≤ 0` · 공이 `owned` 가 아니거나 주인이 `taker` 가 아님(패스 · 슛 · 뺏김) · `taker` 가 센터에서 `kickoff.protectRadius` 밖으로 나감.
- 사건은 따로 없다. HUD 는 `match.protect` 가 있는 동안 센터 서클을 수비 팀 색으로 옅게 칠한다.

### 20.3 필살기가 도중에 끝날 때 — 공 · 개체 · 기력

`special{phase:'end'}` 의 `reason` 마다 공과 개체와 기력이 어떻게 되는지:

| `reason` | 언제 | 공 | 그 필살기의 개체 | 기력 |
|---|---|---|---|---|
| `interrupted` ① | **요청이 받아들여진 틱의 9단계**에서 시전자가 맞음(아직 정지가 서기 전 — 7장) | 맞음의 규칙대로(`Hit.pop` → `loose`) | 아직 없다 | 돌려준다(아래) |
| `interrupted` ② | `act.inv` 가 거짓인 `active` 동안 맞아 `stagger` · `launched` · `down` · `stun` 이 됨 — `pull` 의 등 뒤 타격(GDD 9.5), `clone` 의 본체(GDD 9.4) | 가진 공은 맞음의 규칙대로. `pull` 로 끌려오던 공은 그 틱의 속도 그대로 `free` | `pull` · `clone` · `mount` 는 `entEnd{reason:'cancel'}`. `wall` · `shock` · `freeze`(이미 `armed`) · `decoy` 는 제 수명대로 남는다 | 돌려주지 않는다 |
| `interrupted` ③ | 단계가 `play` 를 벗어남 (골 · 피리어드 끝 · 골든골) | 단계의 규칙대로 (골 뒤 그물 안 물리 → 정렬에서 `placed`) | **모든** 개체를 그 틱에 끝낸다: 골을 낳은 필살기의 것은 `done`, 나머지는 `cancel` | 돌려주지 않는다 |
| `goal` | 그 필살 슛 · 궁극기가 골이 됨 | — | `done` | — |
| `catch` · `parry` | 격돌 결과 (슛 쪽) | 골키퍼 손 · 쳐낸 방향 | `done` | — |
| `blocked` | 필살 돌파가 방벽에 막힘 (GDD 9.4 `dash`) | 흘러나옴 — 돌파 방향 반대로 3 m/s | `done` | — |
| `dead` | 필살 슛의 S 가 `power.stopBelow` 아래 | 그 자리에서 진행 속도 × `power.stopSpeedKeep` 으로 `free` | 가짜 공(`splitBall`)은 `cancel` | — |
| `duel` | 힘겨루기에서 짐 (GDD 9.6) | 수비 원형의 규칙대로 | 진 쪽의 것은 `cancel` | — |
| `expired` ① | 버저비터가 `match.buzzer.maxExtendTicks` 에 닿을 때까지 결판이 안 남 | 그 틱의 속도로 `free`, 단계가 넘어간다 | `cancel` | — |
| `expired` ② | 필살 세이브를 걸었는데 맞설 필살 슛이 판정면에 닿기 전에 끝남(`dead` · `blocked` · 방벽 등) | — | `cancel` | **돌려준다** |
| `done` | 원형의 흐름이 끝까지 감 | 원형의 규칙대로 | 제 수명대로 | — |

- **돌려주기**(①과 `expired` ②): `p.ki = min(3, p.ki + cost)` — `addKi` 의 배율을 거치지 않는다. `gauge{ reason: 'refund', delta: cost, spent: false }` 를 낸다(정수 칸을 넘지 않아도 낸다).
- ① 의 정지 지우기: `interruptSpecial` 은 `match.cine` 가 그 시전자의 것이고 `cine.t === 0` 이면 그것을 버리고 `cineQ` 의 다음 것을 꺼내 곧바로 `onCineStart` 를 부른다. 줄에 선 것이면 줄에서 뺀다. `special{phase:'cutin'}` 이 이미 났으므로 같은 틱에 `special{phase:'end', reason:'interrupted'}` 를 낸다 — UI 는 이 사건에 `cutin.hide()`, Chars 는 `power_up` 을 풀고 맞음의 클립으로 간다.
- **`release` 뒤의 공은 시전자와 끊어진다.** 필살 슛이 떠난 뒤 시전자가 맞든 넘어지든 `ball.sp` 의 비행은 그대로다.
- 끝나는 모든 경우에 sim-specials 는 같은 틱에 `clearSlow(match, 'launch')` 를 부르고, 그 필살기가 건 `prompt` 가 남아 있으면 `gkPrompt{stage:'expire'}` 와 함께 지운다.

### 20.4 같은 틱의 필살기 요청 · 줄 · 거절

선수 id 순서로 도는 7장 6단계에서 먼저 처리된 선수가 이기지 않도록:

1. 6단계 동안 `requestSpecial` 은 받아들일지만 가리고 받아들인 것을 그 틱의 목록에 넣는다. 기력은 이때 쓴다(`gauge{spent}`). 가리는 값(그 선수 자신의 기력 · 상태 · 구역, 날아가는 필살 슛이 있는가)은 같은 6단계의 다른 선수가 바꿀 수 없는 것들이라 id 순서가 받아들임을 바꾸지 않는다(맞음은 9단계에서 난다). 줄의 상한은 `cineQ` 와 이 틱의 목록을 합쳐 센다.
2. 6단계의 끝에 sim-core 의 `actions.js` 가 `commitSpecialRequests(match)` (8.6절에 더한 창구)를 부른다. 목록을 다음 순서로 늘어세우고 그 순서대로 `startCine` 한다: ① `BALANCE.special.queuePriority` 의 종류 순(`save` `defense` `shot` `ultimate` `dribble`) ② 같은 종류면 공까지의 거리가 가까운 쪽 ③ 그래도 같으면(1e-6 안) 그 묶음을 `match.rng.sim` 으로 섞는다(피셔–예이츠, 묶음마다 `rand` 를 묶음 크기 − 1 번).
3. `special{phase:'cutin'}` 의 `order` · `chainLen` 은 그 컷인이 시작될 때의 값이다: `chainLen = 1 + cineQ.length` (지금 줄에 선 것까지), 뒤에 더 선 것 때문에 앞의 값을 고치지 않는다.

거절(`specialDenied`)의 `reason`:

| `reason` | 언제 |
|---|---|
| `ki` | 기력이 `cost` 보다 적다 |
| `state` | `canAct` 가 거짓(맞는 중 · 쓰러짐 · `scripted`), 킥오프 보호 구역의 수비 팀이 거는 필살 수비(20.2절), 골든골 2단계 뒤 골키퍼의 세이브 |
| `zone` | 필살 슛 · 궁극기의 구역(`shotZoneMinX` · `ultimateMinX`)이 아니다 |
| `busy` | 그 선수가 이미 줄에 서 있거나 `special` 상태다 · 필살 슛이 날아가는 동안 새 필살 슛 · 궁극기(GDD 9.1) · `cineQ` 가 8개로 찼다 |
| `none` | 그 종류의 필살기가 없다 |

- 줄에 선 시전자는 차례가 올 때까지 상태가 바뀌지 않는다 — 줄이 이어지는 동안 세계가 서 있기 때문이다(7장 2단계: 끝난 정지와 다음 정지 사이에 세계 틱이 없다). 그래서 "줄에 선 채 쓰러진 시전자" 는 없다.
- 컷인 정지 중의 S 누름은 선입력으로 쌓였다가(6.2절) 세계가 다시 도는 첫 틱에 위 1의 규칙으로 처리된다.

### 20.5 발동 동작 중의 공 (`ball.sp.stage === 'launch'`) — 상대가 바로 옆에 있을 때

14.5절 (가)의 공 띄우기 동안 공은 **아무것도 건드리지 못하고 아무것도 공을 건드리지 못한다.**

- `ball.mode = 'special'`, `ball.owner = −1`, `ball.sp.by` = 시전자, `lastTouch` = 시전자(요청이 받아들여진 틱에 적는다). "공 가진 선수" 를 찾는 모든 규칙(돌진 태클의 자동 겨냥, 끌어당김의 빼앗기, AI 의 압박 대상, `team.hasBall`)은 `ball.owner` 만 보므로 이 동안 공 가진 선수는 없다. AI 는 위협을 `ball.sp.by` 로 읽는다.
- 끄는 판정: 몸에 맞음(`ballBody`) · 받기 · 가로채기 · 골키퍼의 잡기와 다이빙 · 발 뻗기 탈취 · 필살 수비(`shock` 의 공 끌어오기, `pull`, `wall`, `freeze`) · 세이브의 `saveWall` · 모든 해저드(`meteor` `vent` `gust` `tide` `bumper`)의 공 힘. 해저드의 공 힘은 공이 `free` 일 때만 걸린다(`owned` 공은 가진 선수가 날아가면 그 선수의 `pop` 으로 튄다).
- 시전자는 준비 동작 내내 무적이라(5.1절) 옆의 상대가 때려도 헛손질(`whiff`)이다. 시전자의 자리는 14.5절의 식이 정하고 **선수끼리 밀어내기(7장 7단계)가 시전자를 움직이지 않는다** — 시전자를 질량이 끝없는 몸으로 보고 다른 선수만 민다. `advance` 가 석등(`bumper`)이나 경계에 막히면 거기서 멈추고, 차는 점 `Pc` 는 실제로 멈춘 `자리(1)` 에서 다시 잰다.
- `Pc` 는 20.1절의 공 영역 안으로 자른다(터치라인에 붙어 선 시전자의 `at[0]` 이 펜스 밖을 가리킬 때).
- 상대가 `Pc` 에 서 있으면 공은 그 몸을 지나 `Pc` 에 간다. **`release` 다음 틱부터** 원형의 비행 판정이 돌므로, 그 상대는 원형의 "경로 위의 상대" 규칙(`blast` 의 튕김, `curve` 의 S −10 …)을 그대로 받는다 — 막아선 수비가 대가를 치르고 슛을 깎는 것은 의도된 결과다.

### 20.6 소환물의 등장 · 행동 · 퇴장 (종류별)

14.5절은 궁극기만 적었다. `special.summon` 이 있는 필살기 전부(궁극기 8 · 돌파 `ride` 6 · 슛 1 · 수비 2 · 세이브 2)를 이렇게 한다. 자리는 시전자의 준비 동작이 시작될 때의 자리 `C` · 목표 쪽 `f` · 왼쪽 `l` 로 적는다.

| 필살기 | `summon{appear}` 와 개체 | `summon{act}` | `summon{leave}` |
|---|---|---|---|
| 궁극기 (`launch` 가 `summon`: 거북선 · 대포) | 준비 동작이 시작되는 틱. `summonProp` 을 포구가 `Pc` 앞 0.5 m 에 오도록 `Pc − f × (소환물 길이 / 2 + 0.5)`, `yaw` = f | `release` 틱 — 이 개체를 `entEnd{done}` 하고 같은 틱에 같은 `summon` 의 `sweeper` 를 낸다 | `sweeper` 가 판정면을 지나거나 90틱이 되면 |
| 궁극기 (그 밖의 `launch`) | 같은 틱. `summonProp` 을 `C − f × 3.5`, `yaw` = f | `release` 틱 — `sweeper` 로 갈아 낸다(같은 규칙) | 같음 |
| 필살 슛 (`trojan_horse_gift`) | 같은 틱. `summonProp` 을 `C − f × 3.5` | `release` 틱 (그림만 — 판정 없음) | `special{end}` 틱 |
| 돌파 `ride` | 준비 동작 첫 틱. `mount` 개체(`data.rider`) | `active` 첫 틱 | `active` 가 끝나는 틱(내림) 또는 `end` |
| 수비 (`rush` · `shock` 에 붙은 것) | 준비 동작 첫 틱. `summonProp` 을 `C + l × 1.5` | `active` 첫 틱 (돌진에 나란히 · 내리찍기) | `special{end}` 틱 |
| 세이브 `wall` (`great_wall_save`) | 준비 동작 첫 틱. `saveWall` 개체에 `summon` 을 채운다 — 그림이 성벽 모델이 된다 | `clash{start}` 틱 | `saveWall` 이 끝나는 틱 |
| 세이브 `time` (`eternal_pyramid`) | 준비 동작 첫 틱. `summonProp` 을 자기 골문 가운데 뒤 1 m | `timestop` 정지가 시작되는 틱(없으면 `clash{start}`) | `special{end}` 틱 |

- 어떤 `reason` 으로 끝나든 그 필살기의 소환물 개체는 `special{end}` 와 같은 틱에 끝나고(`done` 또는 20.3절의 `cancel`) `summon{leave}` 가 난다. 렌더는 `leave` 의 퇴장 연출을 실제 시간 0.6초 동안 이어 그린다(개체는 이미 없다).
- `sweeper` 는 공 경로를 공 속도 × 0.8 로 쓸고, `ultimate.summonSweepHalfWidth` 안의 상대에 GDD 9.10 의 휩쓸기를 건다.

### 20.7 골키퍼가 공을 들고 있을 때 · 공 가진 선수가 쓰러질 때

**골키퍼의 `gkHold`.**

- 단계가 `play` 를 벗어나는 틱(피리어드 끝 · 골든골 단계): 골키퍼는 5.3절대로 `emote` · `idle` 로 가고, 공은 그 손 자리에서 속도 0 으로 `ballFree` 된다(`owner: −1`). `gkHold` 는 버저비터를 늘리지 않는다.
- 들고 있는 공은 골 판정을 받지 않는다(`mode === 'held'`). 골키퍼도 20.1절의 경계 때문에 그물에 들어가지 않으므로 "공을 든 채 골라인을 넘는" 일은 없다.
- 골든골 3단계가 되는 틱에 골키퍼가 무엇을 하든: 들고 있던 공은 위처럼 놓이고, 골키퍼는 `out` 이 된다(5.3절에 "골키퍼의 모든 상태 → `out`" 을 더했다).
- 격돌의 `catch` · 시간 정지의 잡기로 필살 세이브가 끝나면 `special → gkHold` (5.3절에 더했다).

**공 가진 선수가 쓰러질 때.** 맞음이 `stagger` · `launched` · `down` · `stun` 중 무엇이든 `applyHit` 의 `Hit.pop` 이 공을 튀기고 `loose{cause:'hit'}` 를 낸다. 예외는 `stun:'freeze'` 하나 — 공은 발밑에 `owned` 로 남고 `ball.exposed` 가 속박의 남은 틱이 된다(GDD 9.5: "속박된 선수의 공은 노출"). 튄 뒤 다시 잡는 것: 맞은 선수는 `dribble.reacquire.victimTicks`, 때린 선수는 `attackerTicks` 동안 공을 잡지 못한다. `launched` · `down` · `getup` 인 선수의 몸은 공과 부딪치지 않는다(누운 몸에 공이 걸려 멈추지 않게). 해저드에 날아간 선수의 공도 같다(`loose{cause:'hazard'}`).

### 20.8 연출 정지 · 일시정지 · 버튼 안내

- **정지 중의 버튼 안내.** `team.hint` 는 rules.js 가 세계 틱의 11단계에서 고치는데, 컷인 · 격돌 정지 동안은 11단계가 돌지 않는다. 그래서 7장 2단계가 그 틱을 끝내기 직전에 `updateHints(match)` 를 한 번 더 부른다. 정지 중의 안내: 격돌 `struggle` 이면 쏜 쪽 사람 팀 `a: 'mash'`, 막는 쪽 사람 팀 `s: 'mash'`, 나머지 칸은 `'none'` · `ult: false` · `sw: false`. 컷인 정지면 모든 칸 `'none'`(조준 스틱만 산다). 전체 히트스톱으로 끝나는 틱(3단계)도 같은 함수를 부른다.
- **일시정지 중의 컷인 · 격돌 막대 · 타이밍 고리.** 10.4절의 "UI 는 `rawDt`" 에서 이 셋은 뺀다. 진행은 상태에서 — 컷인은 `clamp((cine.t − 1 + frame.alpha) / cine.len, 0, 1)`, 격돌 막대는 `match.clash.bar`, 고리는 `prompt.ideal − simTick` — 읽고, 그 밖의 잔움직임(붓글씨가 그려지는 획, 속도선의 흐름, 막대의 떨림)은 `frame.dt` 로 흘린다. CSS 애니메이션을 쓰는 것은 bus `'pause'` 를 받아 `#hk-hud` · `#hk-cutin` 에 `animation-play-state: paused` 를 건다. 그래서 일시정지 메뉴 뒤의 컷인은 그 자리에서 멈췄다가 이어진다.
- **일시정지와 소리.** bus `'pause' {paused:true}` 는 이유와 상관없이(메뉴 · 탭 가림 · 세로 · 컨텍스트) `audio.suspend()`, `{paused:false}` 는 `audio.resume()`. 일시정지 메뉴의 단추 소리는 내지 않는다.
- **일시정지 메뉴의 "다시 하기"** 는 정지 중이어도 `createMatch` 부터 새로 한다(12.8절). 지금의 `cine` 를 마저 끝내지 않는다.
- 빨리 감기(`?ffwd`)는 `skipCine` 이라 정지가 0틱이다 — 위 규칙이 걸릴 일이 없다.

**시간 배율의 주인 (10장에 더함).** `launch` 슬로모션은 `except = −1` 이라 **시전자도 느려진다** — 시전자의 `stateTick` 이 `act.slow` 씩 늘어 정확히 `L` 실제 틱 뒤에 `u = 1` 이 된다(세계 틱은 `W`). 겹친 슬로모션(`prompt` 등)은 10.2절대로 가장 느린 값이다. 슬로모션을 거는 곳과 지우는 곳은 언제나 같은 모듈이다: `launch` · `prompt` 는 sim-specials, `dodge` 는 combat.js, 나머지는 `applyFeel`. 단계가 `play` 를 벗어나는 틱에 rules.js 가 `time.slows` 에서 `launch` · `prompt` · `dodge` 를 지운다(`goal` 의 것은 남긴다 — 4.1절의 정렬에서 비워진다).

### 20.9 BRIEF 5.1 의 임팩트 다섯 (`src/gfx/fx/impacts.js` · 담당 `gfx-fx`)

`special{phase:'release'}` (3박자) 에 타격감 다리(12.4절)가 `feel.classes.special_release` 의 공통 몫(전체 히트스톱 · 흔들림 · 화면 번쩍임 · `sp_launch_<element>` · 진동)을 내고, 그 위에 `ev.impact` 의 연출 하나를 **덧얹는다.** 시뮬레이션은 다섯을 구별하지 않는다(히트스톱 길이도 같다) — 그림 · 소리만 다르다. 모두 `frame.dt` 로 흐른다(전체 히트스톱 동안 터져야 한다). 색 `c1` = `special.fx.color`, `c2` = `special.fx.color2` (없으면 `elementInfo(element)` 의 `primary` · `secondary`). `P` = 사건의 `x, y, z`, `G` = `P` 를 땅에 내린 점, `d` = `(ev.dx, ev.dz)`.

| `impact` | 그림 (입자 수는 `× ctx.quality.particleScale`) | 화면 · 카메라 | 소리 |
|---|---|---|---|
| `flash` 섬광 | `P` 에 흰 → `c1` 로 식는 구형 빛 덩이(반지름 0 → 2.5 m, 0.12초) + 방사형 빛살 12줄(길이 6 m, 0.25초) + `c2` 불티 60개(초속 8–14 m, 0.5초) | 공통 번쩍임 대신 흰색 `alpha 1.0` 6프레임 → `c1` `alpha 0.4` 6프레임. 블룸 세기 ×2 를 0.15초 | `sp_imp_flash` |
| `shock` 충격파 | `G` 에서 퍼지는 고리 둘: 땅 고리(반지름 0 → 7 m, 0.35초, 두께 0.4 → 0.05) + `P` 높이의 세로 고리(`d` 를 보는 원판, 0 → 4 m, 0.25초). 고리 안쪽에 먼지 기둥 24개(높이 1.5 m) | 흔들림 +0.2 (공통에 더해 0.6). 시야각 −4° 를 0.1초에 넣고 0.3초에 되돌림 | `sp_imp_shock` |
| `crack` 땅 갈라짐 | `G` 에서 `d` 쪽으로 넓게 퍼지는 금 자국 8갈래(길이 3–5 m, 바닥 자국 — `fx.decalSeconds` 동안 남는다) + 금 사이에서 솟는 파편 24개(위로 초속 4–7 m, 원소 재질: 바위 · 얼음 · 쇳조각 · 불씨 …) + 금 틈의 `c1` 발광 0.6초 | 흔들림 +0.3 (주파수를 절반으로 — 묵직하게). 화면 아래쪽 1/3 에 짧은 세로 떨림 | `sp_imp_crack` |
| `burst` 원소 폭발 | `P` 에서 원소 무늬(`BALANCE.fx.elements[element].motif`) 입자 80개를 공 모양으로(초속 6–12 m, 0.7초) + `c2` 핵(반지름 1.2 m, 0.15초) + 연기 고리 하나(`c1` 어둡게, 1초) | 공통 번쩍임을 `c1` 로. 집중선(`fx.speedLines`) 0.3초 | `sp_imp_burst` |
| `freeze` 정지 화면 | 히트스톱 동안 화면 전체를 흑백으로 바꾸고 시전자 · 공 · 원소 이펙트만 색을 남긴다(후처리 채도 0, 마스크는 그 셋의 렌더 층). 시전자 뒤로 `c1` 붓 획 한 줄(화면 2D, `#hk-fx2d`). 히트스톱이 끝나는 프레임에 `P` 에서 바깥으로 색이 돌아오는 원형 쓸기(0.2초) | 공통 흔들림을 히트스톱이 끝날 때까지 미룬다(멈춘 화면은 떨리지 않는다). 검은 띠(`letterbox`) 0.4초 | `sp_imp_freeze` (0.15초 무음 뒤 굉음) |

- 다섯 모두 **원소 열 가지와 곱해진다**(BRIEF 5.1 의 "5 × 10"): 입자의 모양 · 재질은 원소의 `motif`, 색은 `c1` · `c2` 다.
- `quality` 가 `low` 면 `freeze` 의 흑백 후처리 대신 화면 전체에 회색 반투명 판(`alpha 0.6`)을 깔고 시전자 · 공에 림라이트를 올린다(후처리를 끈 단계 — 17.1절).
- 세이브(`kind: 'save'`)의 `impact` 는 `release` 대신 **`clash{stage:'result'}` 틱에** 골키퍼의 이펙트 기준점(14.5절 (라) 표의 "이펙트가 붙는 곳")에서 낸다. 돌파 · 수비는 `release` 에서 시전자 자리에 낸다.
- `fxlab` 의 `fx=imp_<impact>` 프리셋 다섯이 이 표를 하나씩 보인다(`fx.presets()` 에 넣는다).

소리 다섯(13.6절의 타격감 표에 더하는 이름): `sp_imp_flash` 높은 금속성 핑(3 kHz, 0.4초) + 흰 잡음 폭발 · `sp_imp_shock` 아래로 훑는 사인(120 → 35 Hz, 0.5초) + 공기 터짐 · `sp_imp_crack` 바위 갈라짐(띠 거른 잡음 3번, 40 ms 간격) + 낮은 쿵 · `sp_imp_burst` 원소 `sp_hit_<element>` 의 몸통을 1.5배 길게 + 넓은 잔향 · `sp_imp_freeze` 무음 0.15초 → 유리 깨짐(고음 잡음) + 40 Hz 붐. `sp_launch_<element>` 와 함께 낸다(겹쳐서 −3 dB).

### 20.10 BRIEF 5.1 의 카메라 다섯 (`src/gfx/camera.js` 의 `SHOTS` · 담당 `gfx-camera`)

`special{phase:'windup'}` 에 `ev.camera` 의 샷을 건다(필살 슛 · 궁극기). 길이는 실제 틱 `T = ev.ticks / ev.slow` (= 14.5절의 `L`), 진행 `k = 지난 실제 시간 / T` (0…1, `frame.dt` 로 센다). 기호: `C` = 준비 동작이 시작될 때 시전자의 자리, `f` = 목표 쪽 단위 벡터, `l` = 그 왼쪽, `ŷ` = 위, `Pc` = 14.5절의 차는 점, `s(k) = smoothstep(0, 1, k)`.

| `camera` | 카메라 자리 | 보는 점 | 시야각 |
|---|---|---|---|
| `orbit` | `C + ŷ × 1.6 + R(θ) × 4.5`, `R(θ)` = 수평 단위 벡터 `−f` 를 `l` 쪽으로 `θ = 120° × s(k)` 돌린 것 | `C + ŷ × 1.2` → (마지막 20%) `Pc` | 40° |
| `low` | `C + f × 2.6 + l × 0.8 + ŷ × 0.35` | `C + ŷ × 1.6` → `Pc` 로 `s(k)` | 50° |
| `top` | `C − f × 1.5 + ŷ × 9`, 수평으로 `30° × s(k)` 돈다 | `C` → `Pc` 로 `s(k)` | 45° |
| `side` | `C + l × 6 + ŷ × 1.3 + f × advance × s(k)` (시전자의 나아감을 따라간다) | `(C + Pc) / 2` | 36° |
| `dolly` | `lerp(C − f × 7 + ŷ × 2.2, C − f × 3 + ŷ × 1.4, s(k))` | `C + f × 2 + ŷ × 1.2` | 50° → 42° |

- 들어갈 때 앞 샷에서 `camera.special.dollyTicks` (12) 실제 틱에 걸쳐 섞는다. `release` 에서 그 프레임 자세로 6프레임 멈췄다가 12.5절의 비행 추적(또는 중계 복귀)으로 간다.
- 카메라는 언제나 `y ≥ 0.3` 이고 `|z| ≤ 30` · `|x| ≤ 40` 안으로 자른다. 카메라와 보는 점 사이를 가리는 것은 따지지 않는다(소품은 경기장 밖 3 m 너머에만 있다 — 13.5절).
- 궁극기는 `T` 의 앞 `act.ultPre` 몫 동안 소환물을 보는 `dolly`(`C` 대신 소환물 개체의 자리)를 쓰고, 그 뒤 `ev.camera` 의 샷을 남은 길이로 건다.
- 세이브(`kind: 'save'`)의 `camera` 는 격돌 정지(`clash{start}`)의 앞 40% 동안 골키퍼를 `C` 로, 공이 오는 쪽을 `−f` 로 보고 위 표대로 쓰고, 나머지 60% 는 12.5절의 `camera.clash` 옆 샷이다. 빠른 격돌(`quickTicks`)은 옆 샷만.
- 돌파 · 수비는 12.5절대로 당긴 중계 시점이다(`camera` 값은 읽지 않는다).

### 20.11 소품 배치 — `assets/props/layouts.json` 이 정본

13.5절은 `layouts.json` 을 쓰지 않고 시드로 자리를 뽑았다. 그런데 `layouts.json` 은 Blender 에서 경기장 여덟 곳을 실제로 배치한 결과(`_meta.coords`: 게임 좌표, +Y 위, 카메라는 +Z)이고 그 `prop` 은 모두 `index.kit.json` · `index.themes1.json` · `index.themes2.json` · `index.backdrops.json` 에 있다(검수에서 확인 — 빠진 id 0). 그래서:

1. `props.js` 는 `layouts[pitch.id]` 가 있으면 **그 목록만으로** 놓는다: `position` · `rotationY` · `scale` 그대로. `_meta.fields.prop` 의 "`assets/props/index.json`" 은 위 네 목록을 합친 표를 말한다.
2. `group` 별: `kit` 은 늘(`fence` 는 20.1절대로 옮긴다) · `stadium` 은 `look.crowd` 가 참일 때(목록이 이미 그렇게 되어 있다 — 어긋나면 `look.crowd` 가 이긴다) · `theme` · `backdrop` · `sky` 는 그대로 · `hazard` 는 **놓지 않는다** — `stage/hazards.js` 가 `pitches.js` 의 `items` · `vents` 자리에 놓고, 해저드가 꺼진 경기(`stage: 'off'`)에는 놓지 않는다. 석등은 `2 × hazard.radius / size[0]` 배(지금 0.73 — `layouts.json` 의 0.75 와 지름 2 cm 차이)로 줄이며, 그 높이 2.1 m 가 `pitches.js` 의 `bumper.height` 와 같다(검수에서 1.6 → 2.1 로 고쳤다 — 보이는 석등 위쪽을 공이 뚫고 지나가지 않게).
3. 목록의 GLB 가 manifest 에 없으면 그 항목의 `size` 를 그대로 쓴 상자(13.5절의 도형 대역 색)로 놓는다.
4. `layouts.json` 이 없거나 그 경기장이 없으면 13.5절의 시드 배치(맞춤표 `PROP_ALIAS` → `<pitchId>_<이름>` → `<이름>` → 도형 대역)로 간다. 이때도 `index.backdrops.json` 을 읽는다(13.5절의 목록 셋에 더해 넷).
5. `pitch.look.props` 의 설계 이름은 4의 경우에만 쓴다.

### 20.12 모바일 · 터치에서 빈 곳

| 일 | 정한 것 |
|---|---|
| 연출 단계 건너뛰기 | `intro` · `goal` · `halftime` 에서 건너뛸 수 있는 틱이면, 터치 층(`#hk-touch`)의 버튼 밖 아무 곳이나 누른 것을 그 틱의 `a` 누름으로 넣는다(`input.setTouch`). 6.3절 "누가 받는가" 1번이 그것을 받는다 |
| 타이밍 버튼 | `match.prompt` 가 그 사람의 팀 것이면 HUD 의 고리를 화면 가운데가 아니라 **S 버튼 위에** 같은 크기 비율로 겹쳐 그린다(`lastDevice === 'touch'` 일 때) |
| 격돌 연타 | 20.8절의 `hint` 가 `'mash'` 인 버튼(쏜 쪽 A, 막는 쪽 S)이 `touch.pressScale` 로 맥박치고 나머지는 흐려진다. 연타는 누름마다 센다 — 손가락을 떼지 않으면 세지 않는다 |
| 컷인 중 조준 | 떠 있는 스틱(`touch.stick.floating`)이 정지 중에도 산다. 정지가 시작될 때 손가락이 스틱 구역에 있으면 그 자리에서 이어 받는다 |
| 손가락 수 | 포인터 넷까지 따로 센다(스틱 하나 + 버튼 셋). 다섯째부터는 버린다. 한 손가락이 버튼에서 다른 버튼으로 미끄러지면 앞 버튼은 뗌, 새 버튼은 누름이다 |
| 동시 누름(S + A) | 궁극기 버튼(`ui/touch.js` 의 PAD)이 있으므로 터치에서는 두 손가락 동시 누름을 궁극기로 보지 않는다(`input.ultimateChordTicks` 의 미루기를 터치 입력에는 걸지 않는다) |
| 일시정지 | 오른쪽 위 44 px 단추는 HUD 가 그린다(`#hk-hud` 에서 포인터를 받는 유일한 것 — 2.6절) |

### 20.13 결정론 · 렌더는 읽기만

- 8.3절의 "같은 JS 엔진" 은 V8(node 와 Chromium)을 말한다. `--equiv` · `--determinism` 은 node 에서, 브라우저 쪽 확인(`__hk.hash()`)은 Chromium 에서만 한다. Firefox · Safari 의 리플레이 일치는 약속하지 않는다(`Math.sin` 등의 마지막 자리가 다를 수 있다).
- **렌더 · UI · 소리는 `match` 에 쓰지 않는다.** 모든 값은 읽기만 하고, 자기 기억은 자기 객체에 둔다. `tools/check.mjs` 에 규칙 `render-ro` 를 더한다: `src/gfx/**` · `src/ui/**` · `src/audio/**` 에서 `match.` 으로 시작하는 왼쪽 값에 `=` · `+=` · `-=` · `++` · `--` 를 쓰면 FAIL (16.7절의 표에 더한 줄).
- 같은 틱의 필살기 요청(20.4절)과 킥오프 보호(20.2절)는 `rng.sim` 을 `play` 단계에서만 쓴다 — 8.3절 3번을 지킨다.

### 20.14 검수 기록

**어떻게 봤나.** 1장의 모듈 열세 개를 하나씩, 이 문서 · GDD · BRIEF · ANIM.md 11–12장 · 데이터 파일(`balance.js` `pitches.js` `roster.json` `clips/index.json` `props/index.*.json` `props/layouts.json`) · `animlib.js` 만 보고 머릿속으로 구현하면서 "여기서는 짐작해야 한다" 는 곳을 모았다. 그리고 node 로 세 가지를 쟀다(아래 "확인").

**메운 빈 곳**

| # | 모듈 | 짐작해야 했던 곳 | 정한 것 | 고친 곳 |
|---|---|---|---|---|
| 1 | sim-core | 골문 지붕에 얹힌 공 — GDD 2.4 는 "굴러 내려온다", GDD 5.6 은 크로스바 위의 벽 때문에 갈 수 없다 | 지붕 위로는 못 간다. 지붕은 그물 안쪽 면만. 물리 밖 이동 뒤의 안전 투영 | 20.1 · GDD 2.4 |
| 2 | sim-core · gfx-stage | 선수의 경계가 숫자로 없었다(`simtest` 만 15.5 m 로 느슨하게). 펜스 그림이 충돌 면보다 0.8 m 밖 | 선수 21.6 × 13.6, 그물 안 금지, `out` 골키퍼 자리. 펜스 앞면을 충돌 면에 | 20.1 · 13.5 · 16.6 |
| 3 | sim-core | 펜스 · 모서리에 기대어 선 공이 떨리거나 못 잡힘 | 벽 쪽 속도가 0.9 m/s 미만이면 0. 드리블 기준점을 영역 안으로 자름. 모서리 공도 손이 닿음을 계산으로 확인 | 20.1 |
| 4 | sim-core | 킥오프 자리 — `kickoffTaker` 를 누가 쓰는지, 수비 팀 `MF` (−3.5, 0) 가 서클 반경 5 m 안에 놓이는 문제, "첫 터치" 의 뜻, 보호를 어떻게 지키는지 | 자리 표, 수비 팀은 5.4 m 로 밀기, `match.protect` 와 끝나는 조건, 보호 중 수비 팀 필살기 거절 | 20.2 · 4.1 · 7장 · GDD 2.2 |
| 5 | sim-specials | 필살기가 끊기거나 일찍 끝날 때 공 · 개체 · 기력이 어떻게 되는가 (`interrupted` 의 세 경우, `expired`, 맞설 슛이 사라진 세이브) | `reason` 마다의 표, 돌려주기 규칙, `release` 뒤의 공은 시전자와 끊김, `launch` 슬로 · 타이밍 버튼 정리 | 20.3 · 8.6 |
| 6 | sim-specials · sim-core | 두 선수가 같은 틱에 S — 선수 id 순서로 먼저 처리된 쪽이 이김. `queuePriority` 에 `ultimate` 가 없음. 줄의 상한 | `commitSpecialRequests` 로 모아서 종류 → 공까지 거리 → `rng.sim`. `queuePriority` 에 `ultimate`. 줄 8개, `specialDenied` 의 이유 표 | 20.4 · 7장 · 8.6 · 18.2 · `balance.js` |
| 7 | sim-specials | 발동 동작이 공을 띄울 때 바로 옆의 상대 · 해저드 · 방벽 · 밀어내기 | 띄우는 공은 아무것과도 닿지 않는다. 시전자는 밀리지 않는다. `Pc` 를 영역 안으로. `Pc` 의 상대는 `release` 다음 틱부터 원형의 판정 | 20.5 · 14.5 |
| 8 | sim-specials · gfx-fx | 궁극기가 아닌 필살기(돌파 6 · 슛 1 · 수비 2 · 세이브 2)의 소환물이 언제 나오고 들어가는가 | 종류별 `appear` · `act` · `leave` 와 개체 표 | 20.6 |
| 9 | sim-core | 골키퍼가 공을 든 채 단계가 바뀜 · 골든골 3단계 · 필살 세이브가 잡음 — 5.3절의 전이 표에 없었다 | 손에서 속도 0 으로 놓음, "골키퍼의 모든 상태 → `out`", `special → gkHold · launched · down` | 20.7 · 5.3 |
| 10 | sim-core | 공 가진 선수가 쓰러질 때 — 속박만 다르다는 것, 누운 몸과 공의 충돌 | `stun:'freeze'` 만 `exposed` 로 남김. 누운 몸은 공과 닿지 않음 | 20.7 |
| 11 | ui · sim-core | 정지 중에는 `hint` 가 고쳐지지 않아 격돌의 "연타" 안내가 안 뜸 | 정지 · 전체 히트스톱의 틱에도 `updateHints` | 20.8 · 4.2 · 7장 |
| 12 | ui · audio · core | 일시정지 중 컷인 — 10.4절의 "UI 는 `rawDt`" 와 "컷인 연출은 `dt`" 가 어긋남. 메뉴 일시정지의 소리 | 컷인 · 막대 · 고리는 상태 + `dt`, CSS 애니메이션 멈춤. 모든 일시정지에 `audio.suspend()` | 20.8 · 10.4 |
| 13 | sim-specials | 시간 배율의 주인 — `launch` 슬로가 시전자에게도 걸리는가, 누가 지우는가 | 시전자도 느려진다(그래서 정확히 `L` 실제 틱). 거는 모듈이 지운다. 단계가 바뀌면 rules.js 가 지운다 | 20.8 |
| 14 | gfx-fx · audio | BRIEF 5.1 의 임팩트 다섯(`flash` `shock` `crack` `burst` `freeze`)이 이름뿐이고 그림 · 소리가 없었다 (roster 104개가 모두 쓴다) | 임팩트마다 그림 · 화면 · 소리, `low` 품질의 `freeze`, 세이브는 격돌 결과에 | 20.9 · 12.4 · 13.6 · GDD 14.2 |
| 15 | gfx-camera | 카메라 다섯(`orbit` `low` `top` `side` `dolly`)이 한 줄 설명뿐. 세이브의 `camera` 는 쓰이는 곳이 없었다 | 샷마다 자리 · 보는 점 · 시야각과 길이, 궁극기의 앞부분, 세이브는 격돌의 앞 40% | 20.10 · 12.5 |
| 16 | gfx-stage | `layouts.json` (Blender 로 배치한 여덟 경기장, 86개 남짓씩)을 계약이 쓰지 않고 시드로 다시 뽑았다. `index.backdrops.json` 이 목록에서 빠짐 | `layouts.json` 이 정본, 시드 배치는 대체. `hazard` 무리는 hazards.js 가. 빠진 GLB 는 `size` 상자 | 20.11 · 13.5 |
| 17 | gfx-stage · sim-core | 석등의 판정 높이 1.6 m 가 그림(2.1 m)보다 낮아 공이 석등 윗부분을 뚫고 지나감 | `pitches.js` 의 `bumper.height` 를 2.1 로 | 20.11 · `pitches.js` |
| 18 | ui · core | 터치에서 연출 건너뛰기, 타이밍 고리의 자리, 연타 안내, 정지 중 조준, 손가락 수, S + A 와 궁극기 버튼 | 20.12절의 표 | 20.12 |
| 19 | 모두 | 렌더가 `match` 에 쓰면 화면 있는 실행과 없는 실행이 갈린다 — 막는 규칙이 없었다. "같은 JS 엔진" 의 범위 | `check.mjs` 의 `render-ro`. V8(node · Chromium)만 약속 | 20.13 · 16.7 |
| 20 | data | `BALANCE.special.choreo` · `fx.particleScale.ultra` 가 없고 `modes.options` 의 주석이 계약과 다름 (19.5절 2 · 4번) | `balance.js` 에 더하고 고침. 14.5절의 `CHOREO` 는 그것을 읽는다 | `balance.js` · 14.5 · 17.1 · 19.1 · 19.5 |

**확인 (node, 2026-12-18)**

- 데이터 모듈: `src/data/balance.js` (`BALANCE`, 열쇠 24) · `src/data/pitches.js` (`PITCHES` 8 · `PITCH_DEFAULT` `'grass'`) 가 node 에서 그대로 `import` 된다(고친 뒤에도). `tools/validate_roster.mjs` 통과.
- roster 의 값마다 명세가 있는가 — 모두 있다:
  - 원형 30쌍(슛 8 · 돌파 5 · 수비 5 · 세이브 4 · 궁극기 8): 시뮬레이션 = GDD 9.3–9.5 · 9.8 · 9.10 과 `BALANCE.special.<kind>.<원형>`, 몸 = 슛 · 궁극기는 `launch` 를 거쳐 14.5절 (나), 돌파 · 수비는 (마), 세이브는 `guard` 를 거쳐 (라), 이펙트 = GDD 14.3 의 원형 표.
  - `launch` 11종: `CHOREO` (14.5절 (가)) · `BALANCE.special.choreo.launch` · `LAUNCH_ANIM` (나).
  - `guard` 6종: 쓰는 세이브의 원형(GDD 9.8 — `rampart` 는 `wall`, `palm` `roar` 는 `punch`, `vortex` `slash` 는 `catch`, `timestop` 은 `time` 에만 쓰여 판정과 그림이 맞는다) · `GUARD_ANIM` (라)의 클립과 이펙트 자리.
  - `impact` 5종: 시뮬레이션은 `special{release}` 의 `special_release`, 그림 · 소리는 20.9절, 소리 이름은 13.6절.
  - `camera` 5종: 20.10절과 `CAMERAS`.
  - 원소 10종: `BALANCE.fx.elements` 와 GDD 14.1. 소환물 14종: 13.5절의 대역 도형과 20.6절의 종류별 규칙.
- 클립 이름: `index.json` 132줄이 모두 이 문서에 이름으로 나오고, 14장 표의 클립 칸에 적힌 이름 가운데 `index.json` 에 없는 것은 2차 구매 목록(`knee` `elbow` `hammer` `kip_up`)과 만들 거울상(`chip_l` `tackle_stand_l`)뿐이다 — 둘 다 14.6절이 "없을 때" 를 정해 둔 이름이다. `CLIP_FALLBACK` 표의 이름도 모두 있다.
- 장 · 절 참조: 고친 뒤 이 문서의 "N장" · "N.M절" 참조가 모두 있는 제목을 가리킨다.
- 이 점검(roster 값 ↔ 계약 표, 클립 칸 ↔ `index.json`)은 `tools/check.mjs` 의 규칙 `choreo` 로 옮긴다(16.7절의 표에 더한 줄) — 데이터나 표가 바뀌어도 늘 돈다.

**남은 것**은 19.5절의 13–17번에 더했다.

### 20.15 조작 · 크로스 · 태클 · 팀 AI (2026-12-19, GAMEPLAY_SPEC)

소유자의 네 요청(선수 전환 수동 · 반자동, 패스 · 크로스 방향 보조와 헤딩, 방향을 따르는 슬라이딩 · 어깨치기, 축구다운 AI)을 넣으며 바뀐 계약. 모두 **더하기만** 했다 — 옛 필드 · 사건 · 열쇠는 그대로 읽힌다. 설계는 `tools/simtest/GAMEPLAY_SPEC.md`, 규칙과 숫자는 GDD 6.4 · 6.7 · 7.4 · 11 · 16.3 · 17.3.

**상태 (직렬화된다)**

| 자리 | 필드 | 뜻 |
|---|---|---|
| `teams[t]` | `swOrder` `swAt` `swNext` `swCd` `lockCarrier` `swBest` `swPrev` `swPrevAt` `swReq` `swPass` `swHoldUntil` | 선수 전환(`sim/switching.js`): 얼린 순환 순서와 그 틱, 다음 평가 틱, 자동 전환 쉼, 공 가진 선수 잠금, 1순위 후보(HUD 미리보기용), 되돌림 막기, 맡아 둔 버튼(`input.switchBufferTicks`), 사람이 찬 패스 · 크로스와 받는 선수를 지키는 끝 틱 |
| `teams[t].ai` | `supId` … `bxE` · `humSlack` · `mkAt` · `prId` `prC` · `lastId` | 팀 AI 기억: 받아 주기 · 침투 · 상자 달리기 배정, 사람이 압박하지 않은 틱, 대인 · 압박 · 상자 지키기 이력 (`ai/team.js initTeamMemory`) |
| `core.pl[i]` | `aerArm` `aerArmT` `aerX` `aerZ` `aerOff` | 동료 크로스에 미리 누른 "준비" (GDD 6.7) |
| `core.pl[i]` | `aimT` | 스틱을 마지막으로 민 틱 — 패스 · 크로스 · 태클 조준을 8틱 붙잡는다(`input.aimLatchTicks`). `clearPlayerInput` 이 지운다 |
| `core.pl[i]` | `aerSeen` | 사람에게 헤딩 · 발리 안내(`hint.a === 'headerPass'`)를 마지막으로 보인 틱 — 안내가 꺼진 뒤 8틱 안의 A · B 는 버린다(`aerial.lateTicks`) |
| `player.act` (`slide`) | `phase` (`'windup'`·`'slide'`·`'down'`·`'rise'`) · `aimed` · `turn` · `yaw0` · `lunge` | 그림은 `phase` 로 클립을 나눌 수 있다. 단계 길이의 합 = 상태 길이 |
| `player.act` (`barge`) | `pivot` · `turn` · `yaw0` · `dash` · `aimed` | 크게 돈 만큼 늘어난 준비 틱(`pivot`), 돌진 거리 |
| `player.act` (`kick`) | `cross` · `zone` (`'near'`·`'far'`·`'spot'`·`''`) · `ax` `az` | 크로스의 킥과 고른 구역, 붙잡은 조준 |
| `ball.pass` | `kind: 'cross'` · `tx` `tz` `ty` · `arrive` | 크로스의 떨어질 자리 · 머리 높이 · 닿는 틱 |

**사건 · 안내 (더한 필드)**

- `switchPlayer.why`: `'button'` · `'owner'` · `'pass'` · `'defence'` · `'intercept'` · `'loose'`.
- `pass.kind` 에 `'cross'`, 그때 `tx` · `tz`.
- `swing` (슬라이딩 · 어깨치기)에 `aimed` · `dx` · `dz`.
- `hint.a = 'barge'` 는 달리기 버튼을 누른 첫 틱부터. 동료 크로스가 날아오는 동안 받는 선수는 `hint.a = 'headerPass'`, `hint.b = 'header' | 'volley'`.

**옵션 · 데이터**

- `options.autoSwitch`: `'always'` · `'assist'` · `'off'` 에 별칭 `on` · `auto` → `always`, `semi` → `assist`, `manual` → `off`. 시뮬레이션의 방식(`switching.modeOf`): `off` = 수동, `assist` = 반자동(수련 모드는 `legacy`), `always` = 자동. 기본은 `assist`.
- `BALANCE` 에 더한 열쇠: `input.switchBufferTicks` · `input.switch.*` · `input.aimLatchTicks`, `pass.target.snapAngle` · `snapDistWeight`, `pass.space`, `pass.cross.*`(`targets` · `flight` · `arm` · `pick` · `lift`), `pass.through.minForward` · `runMinSpeed` · `runMinDot`, `pass.lob.clear*` · `angleMax`, `aerial.lateTicks` · `duel` · `headerPass` · `clear`, `combat.barge.staminaMin` · `dashScaleMin` · `aim` · `maxTurnFromVel` · `turn`, `combat.slide.stickMin` · `aim` · `turn` · `lunge` · `phase`, `ai.formation.attack` · `defend`, `ai.move` · `support` · `box` · `run`, `ai.utility.cross` · `calmMargin` · `pressEta`, `ai.defend.*`, `ai.gk`. `aerial.header.speedScale` 0.72 → 0.85. 옛 열쇠(`ai.formation.roles`, `input.autoSwitchAdvantage`, `pass.lob.blockerDist`)는 읽지 않지만 남겨 둔다.
- AI 쪽 열거에 더함: `ROLE.OUTLET 9 · BOX 10 · LAST 11 · AIR 12 · SECOND 13`, `PLAN.CROSS 10` (`ai/util.js`).
- 골키퍼의 쳐내기 각(`keeper.js parryVelocity`, `specials/clash.js`)이 우리 골라인 쪽으로 가지 않게 고쳤고, 필살 슛은 유효 슈팅으로 센다.

**테스트 (16장에 더함)**

| 묶음 | 파일 | 무엇 | 기본 묶음 |
|---|---|---|---|
| `controls` | `tools/simtest/controls_proof.mjs` | 전환 방식(C-SW-0…7), 받는 선수 · 빈 곳 · 로빙(C-PA), 크로스 · 헤딩(C-CR), 슬라이딩 · 어깨치기(C-TK) — 28개 | 아니오 (`all` 에 있음) |
| `realism` | `tools/simtest/realism.mjs` (+ `realism_probe.mjs`) | AI 대 AI 40판의 축구다움: 대형 폭 · 받아 주기 · 남는 수비 · 상자 달리기 · 크로스 · 헤딩 · 상자 지키기 · 대인 · 뒤에서 태클 · 자책골 · 정체 · 엉뚱한 슛 등 R1–R27 (FAIL) · W1–W6 (WARN) | 아니오 (`all` 에 있음) |

**남은 것** (19.5절의 18–20번)

- 스틱 회전(18번). 요청 그대로: core input 의 `sample()` 이 시뮬레이션에 넘기기 전에 θ = `camera.view.yawDeg`(`diagonal` 26, `broadcast` 0) × 쪽 만큼 `(mx, mz)` 를 돌린다 — 화면의 위가 월드에서 위로 보이는 쪽이 되게 부호를 고른다. 아니면 `modes.options.cameraView` 기본을 `broadcast` 로. 시뮬레이션의 `sanitize()` 는 월드 축 그대로 둔다.
- 안내 글(19번). 키 · 문구는 ui 담당 요청에 적었다(조작 표는 GDD 17.3).
- `realism` 의 FAIL 다섯(R4 공격 폭 12.8 m · R10a 상자 안 공격수 0.88 · R10b 상자 빈 비율 39% · R14 우리 상자 빈 비율 12% · R16 대인 없는 상대 46%)과 필살 슛 균형(20번). `thinkAI` 평균 8.4–8.9 µs (한도 10, 부하 4–5 에서 잰 값)로 여유가 적다.

### 20.16 PLAY3 검수 뒤의 규칙 고침 (2026-12)

규칙의 설명은 GDD 19장에 있다. 여기는 코드의 자리다. PLAY3 의 본 계약은 `tools/simtest/PLAY3_SPEC.md` 2장이다.

| 무엇 | 자리 | 계약 |
|---|---|---|
| 묶인 동안의 패스 | `sim/input.js holdRequest()` · `core.pl[i]` 의 `fbN` `rqA` `lkA` `lkB` · `actions.startFromFree` | 공을 가진 채 `slide` · `strike` · `barge` · `special` · `spin` · `stagger` 인 동안 전용 패스의 요청(`fbK` · `fbH` · `fbT`)과 스틱의 기억(`aimT`)이 늙지 않는다. `classic` 의 A 는 누른 길이를 `rqA` 에 맡긴다. 뒤에 누른 B · C · S · 궁극기가 지운다. 공을 잃으면 다 지운다 |
| 퍼펙트 슛의 뚫기 | `sim/actions.js shotThrough()` · `BALANCE.shot.through` · `ball.shot.thru`(뚫은 몸의 비트) · `thruN` | `band === 'perfect'` 이고 골대를 맞지 않은(`posted` 가 거짓) 슛만. `isGK`, `special` 상태, `isHittable` 이 아닌 몸은 옛 규칙 그대로 막는다 |
| 가까운 퍼펙트의 읽기 | `sim/keeper.js readFrac()` · `BALANCE.gk.readNear` | 사람이 있는 경기의 `band === 'perfect'` 만: 찬 거리 `shot.dist` 가 `from` 안이면 `gk.read.perfect − cut`, `to` 부터는 그대로 |
| 상대 슛의 헤딩 | `sim/ai/field.js tryAerial()` | 땅에서 찬 상대의 게이지 슛(`shot.band` 가 있고 칩이 아님)에는 공중 동작을 시작하지 않는다 |
| 끝난 크로스 | `sim/shoot.js mateCross()` · `releaseAerial()` · `sim/specials/defense.js` 의 벽 | `ball.lastTouch !== ball.pass.from` 이면 동료의 크로스로 보지 않는다. 공중 슛과 방벽에 튄 공은 `ball.pass` 를 비운다 |
| 이른 헤딩 누름 | `sim/shoot.js armable()` · `armLife()` | 우리 크로스의 받을 선수는 비행 내내 `hint.a` · `hint.b` 가 헤딩의 글자이고 누름이 준비가 된다. 고리(`hint.hd`)는 지금처럼 닿기 40틱 앞부터 |
| 얕은 측면의 크로스 | `sim/shoot.js planButtonPass()` · `sim/actions.js crossPlan()` | 크로스 자리에서 앞으로 누른 로빙은 상자에 동료가 없어도 크로스 |
| 컴퓨터의 마무리 | `sim/ai/field.js finishOf()` · `BALANCE.ai.difficulty.*.finish` · `BALANCE.ai.finishOnly` | `perfect` 퍼펙트를 노리는 비율 · `corner` 구석을 지키는 비율 · `free` 퍼펙트를 모으는 빈 거리(m) · `range` 보통 슛을 차는 거리(m). 사람이 없는 경기는 `finishOnly` 와 `chargeSkill`. 퍼펙트를 모을 틈이 있으면 `shotValue()` 의 열린 골문 비율 바닥이 `perfect × utility.shoot.pierce` 로 오른다 |
| 서서 뺏기의 정지 | `sim/physics.js ballGive()` · `BALANCE.combat.deliberate.strikeStop` | 사람이 누른 서서 뺏기(`how: 'strike'`, `deliberate`)가 성공한 틱에 전체 정지 6틱 (예전 4틱. 슬라이딩은 5틱, 어깨치기와 몸에 닿은 슬라이딩은 8틱). 컴퓨터끼리의 경기는 바뀌지 않는다 |
| 골 뒤의 정지 | `sim/rules.js leavePlay()` · `acthelp.hold()` | 축하 자세로 바뀔 때 `core.pl[i].tvx` · `tvz` 를 비운다. 선수가 축하하는 동안 달려가지 않는다 |
| 골대를 맞은 슛 | `sim/physics.js postEvent()` | `ballPost` 를 낼 때 `shot.posted` 를 먼저 적는다. 같은 틱에 골키퍼가 잡은 공을 슈퍼세이브로 세지 않는다 |

검사: `controls_proof` 의 C-CR-1c · C-CR-2c · C-CR-2d · P3-7 · P3-7b · P3-8, `humanplay` 의 G-P6 · G-P6n · G-S7 · G-C6. `shots` 와 `possession` 은 씨앗 셋을 모아 판정한다.

### 20.17 PLAY3 검수 뒤의 그림 · 화면 · 소리 고침 (2026-12)

| 무엇 | 자리 | 계약 |
|---|---|---|
| 격돌 동안의 길 | `gfx/fx/flightpath.js` `HELD` · `Path.held`, `fx/ents.js` `fissure` | 카메라가 길 바로 옆에 붙으므로 꼬리, 지나온 줄, 땅 자국이 8틱에 걸쳐 옅고 가늘어지고, 땅이 갈라진 줄의 빛은 꺼진다(땅의 금은 남는다). 격돌이 끝나도 되살리지 않는다. 골대에 맞거나 몸에 막혀 끝난 비행의 길은 그대로 남는다 |
| 지나온 길은 하나 | `gfx/fx/flightpath.js` `sync()` · `rid` | 필살 슛의 길은 `phase === 'play'` 일 때, 필살 하나에 한 번만 연다. 골 뒤에 공에 남은 필살 상태로 다시 열지 않는다 |
| 흙 · 빛 필살의 공 | `flightpath.js` `furrow()` · `headStar()` · `shed.out`, `chars/ball.js` `INK_WIDE` | 흙은 파편과 흙기둥을 길의 양옆으로 보내고 공 뒤에 흙 물결을 세운다. 빛은 공 뒤에 짙은 테의 금빛 별을 단다. 두 원소의 공은 짙은 테가 더 두껍다 |
| 카메라 앞의 벽 | `gfx/fx/ents.js` `WALL_CLEAR` · `_wallWant()` | 벽이 카메라에서 8 m 안이거나 비행 시점에서 공보다 앞에 있으면 진하기 0.13, 공 · 조종 선수를 가리면 0.4. 공이 2.2 m 안에 들면(막는 순간) 온전한 벽 |
| 큰 수비 소품 | `gfx/fx/defensefx.js` `LOOK.clear` · `_hides()` · `_clear()` | 맞은 뒤에는 옅어지고, 공이나 조종 선수를 가리는 동안에도 옅다. 격돌의 가까운 화면에서는 골키퍼의 가슴 아래로 내려간다 |
| 거북선 | `gfx/fx/ship.js` · `camera/shots.js` `SHIP_BACK` · `EXTRA_SHOTS.ship` | 배를 시전자의 뒤로 `SHIP_BACK` 만큼 물리고 준비 동작을 제 카메라로 잡는다. 돌진하는 배가 공을 가리면 대역은 0.35, 모델은 0.5 로 비친다 (20.19절) |
| 몸을 뚫은 퍼펙트 슛 | 사건 `shotThrough` → `BALANCE.feel.shotThrough` · `fx/feel.js` · `shotfx.js` `shot_through` · `audio/matchfx.js` `_through()` | 등급표(`feel.classes`, 31줄)의 밖에 있는 조리표다. 정지는 sim 이 `body_block` 으로 건다. 줌이 없고(슛의 줌이 공을 타고 있다) 꼬리 · 길 · 관중의 기대를 끊지 않는다. 글자 '뚫었다!'는 사람 팀의 슛에만 |
| 서서 뺏기 | `fx/feel.js` `strikeEv` · `feel.audio.stealUnder` | `steal` 의 `how` 가 `strike` 면 `heavy` 의 그림 · 글자 · 흔들림과 `hit_heavy` 소리를 한 번 더 낸다. 규칙의 등급은 그대로다 |
| 골 장면 — 카메라 | `camera/goalseq.js` `goalWatch` → `goalCeleb` · `feel.goalSeq.watch` · `change` | 골이 먼저다. 플레이어가 보던 쪽 그대로 36 틱에 한 번 다가가 그물 · 공 · 골키퍼를 잡고 1.7초까지 끊지 않는다. 공이 기둥 · 골키퍼에 가릴 때만 26° 안에서 돈다(`clearView`). 눈이 골라인 뒤 1.2 m + 눈높이의 0.55배를 넘는 각은 피한다(`EYE_OUT`): 끝 관중석 안에 서면 `stands.js` 가 그 관중석을 통째로 감추고, 감추기 시작하는 자리는 눈이 낮을수록 가깝다(1.5 m + 0.57배, 여덟 구장이 같다). 낮은 화면(격돌)에서 온 골은 27° 까지 올려다 놓는 각도 견준다. 넣은 선수가 화면 가장자리에 잘려 서면 눈은 그대로 두고 고개만 그쪽으로 조금 돌린다(`lean`). 카메라 앞을 크게 막는 경기장 소품(궁궐의 큰 깃발)은 이 화면 동안만 감춘다(`stage/sight.js` `clearSight`, 다음 화면에서 되돌린다). 그 뒤 화면은 한 번만 바뀐다: 넣은 선수가 이미 화면 안이고 갈 길이 7 m 안이면 48 틱에 걸쳐 옮겨 가고, 아니면 22 틱 동안 겹쳐 넘긴다(`gfx/dissolve.js`). 끊는 화면은 없다 |
| 골 장면 — 사람 | `gfx/goalplan.js`(자리, 골의 순간에 한 번) · `gfx/goalview.js`(보기 전용 경기) | sim 은 골 단계에 선수의 시계를 멈춘다. 렌더가 선수마다 껍데기를 씌워 축하 동작을 처음부터 흘리고, 무적 깜빡임과 발밑의 고리를 걷고, 상대를 화면 밖으로 내보내고, 동료 둘을 옆 뒤에 세운다. 골키퍼는 1부 내내 골문 앞에 있다가 화면이 넘어갈 때 비킨다. sim 의 값은 고치지 않는다 |
| 골 장면 — 글자 · 축포 | `ui/hud.js` `_goalSide()` · `match.goal.bannerDelay` · `stage/arena.js` `held` · `fx/index.js` `goalPaper()` | '골!!' 은 공이 그물에 닿을 때(28 틱) 공의 반대쪽에 뜨고, 경기 중의 글자와 슛 막대는 골과 함께 걷힌다. 넣은 선수나 골키퍼가 글자 자리에 서 있으면 위로 올리고(`hud-side-up`), 그래도 넣은 선수와 겹치면 옆으로 화면 폭의 8% 까지 비킨다(`_goalNudge()` — 카메라가 다 다가선 자리에서 그가 보일 곳 `goalPlan.seen` 으로 잰다). 글자는 세 겹이다: 팀 색(`litColor()` 가 남색 · 보라처럼 어두운 색만 밝힌다) → 먹 테두리 → 크림색 바깥 테(`css/hud.css` 의 `::before`). 바닥과 닿는 것은 바깥 테뿐이라 모래 위의 노랑도 읽힌다. '경기 종료' 도 같은 테를 쓴다. 슛의 충격 고리 · 불꽃은 느린 화면을 타지 않고 `goalSeq.clearSec`(0.25초) 안에 사라진다(`hurry()`). 축포 · 색종이 · 전광판은 화면이 넣은 선수에게 넘어갈 때 시작한다. 그의 뒤로도 팀색 색종이가 내린다 |
| 골 장면 — 다시 보기 | `gfx/replay.js` · `feel.replay.one` | 겹쳐 들어와 각도 하나로 킥부터 그물까지 2.8초. 카메라는 이 골을 만든 선수의 뒤에서 떠난다: 찬 골이면 `mark.kickBy`, 필살 골이면 `mark.spBy` (앞서 슛한 다른 선수의 자리에서 떠나면 놓는 순간 튄다). 서는 자리는 멎은 공이 골키퍼 · 기둥에 가리지 않는 쪽(`restWeight`). 이름표와 발밑의 고리는 걷는다. 적힌 빠르기는 찬 순간의 값이다. 위아래 띠와 이름 판은 골 장면의 판과 같은 모양이고(먹색 띠, 흰 판과 팀 색 쐐기), 손가락이면 '화면을 눌러 넘기기' 라고 적는다. 나갈 때도 겹쳐 넘긴다. 골든골로 끝나면 '경기 종료' 와 이긴 팀이 뜨고, 끝난 화면에는 터치 단추가 없다 |
| 골 장면 — 도전 모드의 구장 | `stage/venuecam.js`(`arena.goalCam`) | 차례 · 길이는 같다. 그물을 다 본 뒤 늘 겹쳐 넘기고, 카메라는 사람 · 관중석 · 학교가 뒤에 오는 쪽에 선다. 상대는 화면 밖으로 비킨다. 검사는 `tools/career/venue_check.mjs --pure --goals` |
| 골 장면 — 검사 | `tools/simtest/goal_scene_proof.mjs` | 화면 바뀜 수 · 공이 보이는 시간 · 그물 속 공이 남는가(여덟 구장) · 골 뒤의 관중석이 사라지지 않는가 · 넣은 선수의 시간 · 건너뛰기(터치 · 키보드 · 패드) · 골든골과 종료 직전 골의 차례 · 자책골 · 먹힌 골 · 필살 골의 다시 보기(카메라가 튀는가) · '골!!' 의 색 24가지와 넣은 선수를 덮는 몫을 틱마다 잰다 |
| 다시 보기의 이름 | `replay.js` `spBy` · `_dropSpecial()` | 필살기를 낸 선수가 아닌 선수가 차면 필살기 이름을 버린다 |
| 터치 단추의 자리 | `ui/touch.js` `corner()` · `camera/follow.js` `clearCorner()` · `feel.touchCorner` | 단추 묶음(화면의 몫)에 공 · 조종 선수 · 크로스를 받을 선수가 들면 보는 점을 옆이나 앞으로 5.5 m 까지 옮긴다. 지금 고른 동료(패스가 떠 있으면 받을 동료)가 들면 `mate` 3 m 까지만. 우리가 크로스 자리에 서면 먼 쪽 골대 앞을 미리 비운다. 터치가 아니면 아무 일도 없다 |
| 터치 단추의 글자 | `ui/touch.js` `_acts()` · `_offName()` · `.tp-btn-up` | 넘어졌거나 떠 있는 동안에도 A 는 슬라이딩, B 는 타격 · 어깨치기. 공을 가지면 A 위에 '▲ 스루' |
| 컷인 띠 | `ui/cutin_frame.js` | 터치에서는 좁은 띠를 늘 위에 둔다. 누를 때를 알리는 안내가 뜨면 아래의 띠는 물러난다 |
| 뚫린 세이브의 알림 | `ui/notices.js` `_yieldGoal()` · `.nt-under` | 골이 나면 작아져 득점자 이름 아래로 내려가고 곧 사라진다 |
| 골키퍼의 방패 | `tools/pipeline/weapons.json` · `gfx/chars/weapons.js` | 작고 어두운 민무늬. 경기 카메라에서 공으로 보이지 않는다 |
| 정적 검사의 복사본 | `tools/static_check.mjs` `makeCopy()` | 링크를 풀어 내용만 베끼고 `--out` 안에만 쓴다. 저장소의 `assets/manifest.json` 은 건드리지 않는다 |

### 20.18 관중석과 관중 (2026-12-23)

소유자의 말 "관중석 진짜 허접, 관중 퀄리티 최악" 에 답한 새 판이다. 만드는 도구와 배치의 말은 `tools/stands/README.md`, 관중의 자세한 설명은 `tools/STADIUM_SPEC.md` 4.10절에 있다.

| 무엇 | 자리 | 계약 |
|---|---|---|
| 배치 | `stage/standplans.js` `PLANS` · `planOf(pitch)` · `venuePlan('V2'…'V7')` | 자료만 있다. 경기장마다 앞줄의 선 · 줄 수 · 위층 · 지붕 · 출입구 · 응원 천 · 둘레의 사람을 적는다. 앞줄은 \|x\| ≥ 26, \|z\| ≥ 16.5. 도전 모드의 V2–V7 은 적혀 있을 뿐 아직 경기에 잇지 않았다 |
| 짓기 | `stage/stands.js` `buildStands()` · `applyPlan()` | `props/stands_kit.glb` 의 부품을 면마다 한 메시로 합친다. 재질 하나, 그림 하나(열두 층). `applyPlan` 은 `layouts.json` 의 소품 가운데 관중석 자리에 드는 것을 빼고 옮길 것을 옮긴다 |
| 앞을 비우기 | `stands.update(camera, crowd)` | 카메라가 들어서거나 밑에 서거나 뒤에 선 면은 사람까지 감춘다. 지붕만 걸리면 지붕만 감춘다 (`setDrawRange`). 소품은 골 장면에서 `stage/sight.js` 가 감춘다 |
| 골문 뒤 | `standplans.js` `PRESS` | 골문 가운데에서 6 m 안에는 사진 기자를 앉히지 않는다. 그물 속의 공이 빈 바닥을 배경으로 보여야 한다 |
| 누가 앉는가 | `stage/crowd.js` `seatList()` · `buildCrowd()` | 골대 뒤는 한 팀이 94 %, 옆은 82 %, 가운데는 섞인다. 응원단은 자리의 7 %. 도전 모드의 V0 · V1 은 `venue.js` 가 정한 사람을 `given` 으로 넘긴다 (한 사람도 더하거나 빼지 않는다) |
| 사람 그리기 | `stage/crowdpeople.js` · `crowdatlas.js` · `tex/crowd/fans.webp` | 한 사람은 그림 판 셋, 삼각형 여섯이다. 앉기 · 일어서기 · 뛰기 · 머리 감싸기 · 깃발 · 목도리는 정점 셰이더가 움직인다. 파일이 없으면 단색 실루엣 |
| 기분 | `stage/crowdmood.js` | `match.events` 에서 읽는다. 태클의 충격은 맞은 자리에서 번지고, 필살기에는 휴대폰 불빛이 켜지고, 골이면 한쪽이 뛰고 다른 쪽은 굳었다가 앉는다 |
| 그리는 차례 | `renderOrder` 관중석 0.5 · 하늘 0.6 (`sky.js`) | 하늘을 맨 뒤에 그려 가린 점을 칠하지 않는다. 관중석이 늘어난 몫을 이것으로 갚으므로 되돌리지 않는다 |
| 검사 | `tools/stands/sight_check.mjs` · `tools/simtest/goal_scene_proof.mjs --cases palace,sights` · `tools/stadium_check.mjs` | 경기 카메라에서 공을 가리는 관중석 0 · 여덟 구장의 진짜 골 64개에서 카메라와 그물 사이에 아무것도 없음 · 예산 |

### 20.19 움직이는 소환물 · 앉아 타는 말 · 새 이펙트 그림 (2026-12-23)

거북선 · 대포 · 군마가 진짜 모델(`props/<id>.glb`)로 들어왔다. 경기 결과를 정하는 값(`src/sim`, `src/data`)은 하나도 바꾸지 않았다.

| 무엇 | 자리 | 계약 |
|---|---|---|
| 모델의 움직임 | `gfx/fx/summonrig.js` `rigSummon()` · `SUMMON_ACT` | 노드 이름(`leg_*` · `barrel` · `wheel_*` · `oar_*` · `head` …)으로 움직인다. 재질은 개체마다 제 것이고 처음부터 `transparent: true` + `depthWrite: true` 다(나중에 바꾸면 경기 중에 셰이더를 다시 만든다). `SUMMON_ACT` 는 행동 때의 앞으로 튀어 나감 · 부풀기를 소환물마다 정한다 |
| 두 시계 | `EntViews.tick(rdt, wdt)` | 퇴장 · 진하기는 실제 시간, 말이 내린 뒤 달려 나가는 것은 세계 시간으로 흐른다. 사람이 탄 말은 시간이 아니라 **탄 선수의 상태 시계**로 걷는다(`rig.gait(u)`) |
| 앉아 타기 | `gfx/ride.js`(수와 곡선, three 를 읽지 않는다) · `chars/motion.js` `_ride()` · `fx/ents.js` `_ridden()` · `_runOn()` | 말과 탄 사람이 `ride.js` 의 같은 함수에 같은 시계를 넣는다. 엉덩이는 안장에, 발목은 배 옆에, 손은 고삐에 두 뼈 IK 로 붙어 키가 다른 영웅도 맞게 앉는다. 준비 16 틱: 말이 카메라에서 먼 옆줄로 달려 들어오고 선수가 뛰어올라 앉는다. 끝: 선수가 뛰어내리고 말은 0.55초 더 달려 나가며 사라진다. 슛으로 내리면 발이 공에 닿는 틱에 꼭 땅에 있다 |
| 누가 어떻게 타는가 | `RIDE_POINT` | 두 손으로 고삐를 쥔다. `alps_crossing` 만 오른손으로 앞을 가리킨다. 무기는 등에 멘 채다 |
| 거북선 | `fx/ship.js` `SHIP_BACK` · `SHIP_BOXES` · `summonrig.js` `surge()` | sim 의 배는 4 m, 그림의 배는 7 m 다. 그림을 `SHIP_BACK` 만큼 물려 용머리가 늘 공의 뒤에 있다. 쏠 때 앞으로 튀지 않고 이물을 7.5° 든다 |
| 대포 | `ents.js` `FIRES` · 이펙트 `cannon_fire` | 대포(`summonProp`)는 `act` 뒤에도 제자리에 남아 뒤로 밀린다. 쓸고 가는 `sweeper` 는 불꼬리를 단 쇠공으로 그린다. 포구의 불 · 연기 · 바퀴 먼지는 쏘는 틱에 한 번 |
| 등장 먼지 | `ents.js` `HULL_PUFF` · `hullOf()` · `fx/index.js` `_hullPuff()` | 모델이 있는 배와 대포는 한 자리에 뭉치지 않고 몸 둘레 바닥을 따라 열 곳에서 물보라 · 먼지가 인다. 모델이 없거나 말이면 예전의 `summon_puff` 다 |
| 비치기 | `ents.js` `SOLID` · `_shipWant()` | 배와 대포는 실제 몸에 맞춘 상자로 잰다. 공이 정말 뒤에 숨거나 카메라가 0.8 m 안에 들 때만 비치고, 비치는 동안에도 깊이를 적는다(속이 겹쳐 보이지 않게) |
| 원소 폭발 | `tex/fx/<원소>_burst_sheet.webp` · `flipbook.js` | 열두 장이 늘었다. 한꺼번에 드는 그림판은 13장까지다(`MAX_SHEETS`). 어둠(`dark`)은 제 그림이 없어 바람 그림을 보라로 물들인다(`core`). 필살기에 맞은 자리에도 `flipBurst` 로 작게 한 장 뜬다 |
| 공은 늘 보인다 | `flipbook.js` `BALL` · `WIDE` · `openBall()` | 히트스톱이 풀리면 공 둘레 0.42 m 에서 그림판이 0.07초에 걸쳐 옅어진다. 히트스톱 동안은 온 그림이 터진다 |
| 질감 메모리 | `flipbook.js` `sheetMax()` · `_tex()` · `summons.js` `fitSummons()` · `stage/util.js` `textureBytes()` | 검은 바탕 그림은 알파가 없으므로 RGB565(한 점 2바이트)로 올리고 셰이더가 감마를 펴며 5비트 계단을 잡음으로 흩는다. 그림판은 밉맵이 없다(입자 칸만 있다). 한 칸은 높음 256 · 보통 192 · 낮음 128 px. 소환물 그림은 높음 1024, 그 밑은 512. 잔디 경기에서 소환물 셋이 다 선 때: 높음 145.5 MB, 보통 106.1 MB, 낮음 31.5 MB |
| 미리 올리기 | `ents.js` `prepare()` → `warm()` | 막 뒤에서 소환물의 그림을 올리고 셰이더를 짠다. 모든 화질에서, 이 경기에 나올 것을 모두. 필살기 도중에 프로그램이 늘지 않는다. 재질의 조건을 남들과 맞춰 프로그램을 나눠 쓴다: 고삐는 흰 무늬를 받아 공의 줄무늬 껍질과, 빛나는 조각은 흰 꼭짓점 색을 받아 물보라와, 골대는 '비치는 것' 줄에 서서 공과, 공의 짙은 테는 도형을 뒤집어 바닥 그늘과. 소환물의 빛을 받는 조각은 모두 하나를 나눠 쓴다: 꼭짓점 색이 없으면 흰색을, `emissiveMap` 이 없으면 제 그림을 검은 빛으로 받고, 두 면이 보이는 조각은 `weld` 가 뒤집은 면을 앞에 넣는다(three 가 두 번에 나눠 그리지 않는다). 새 재질을 넣을 때도 이 짝을 깨지 않는다(낮은 화질의 한도 34개. `stadium_check --match` 는 대한민국과 프랑스만 재므로 소환물이 많은 이집트 · 영국도 따로 센다) |
| 밝은 바닥 | `flipbook.js` `EDGE` · `edgeOf()` | 모래 · 얼음 · 박석에서는 그림의 옅은 가장자리가 바닥을 더 가려 어두운 테가 생긴다. 잔디 · 용암 · 달은 0, 흙은 0.07 이라 예전과 같다 |
| 불꽃 | `elements.js` `star()` · `STAR` · `ParticlePool.starFlip` · `turn()` · `brush.hold` | `hit_spark` 그림이 있으면 모든 별 불꽃이 붓 그림이 된다: 먼지 풀에 진한 테두리 한 겹, 빛 풀에 밝은 속 한 겹(같은 각). 그리기는 늘지 않는다. 그림이 없으면 예전의 십자 별 |
| 때리기 | `fx/index.js` `HIT` · `hit()` | 약 · 중 · 강 · 반격이 크기만이 아니라 겹의 수로 갈린다(고리 · 조각 · 속 불꽃 · 먼지) |
| 받는 때 | `fx/index.js` `load()` | `summons.js` · `summonrig.js` · `ride.js` 는 경기에서만 받는다. 타이틀까지의 받기에 들지 않게 정적 import 로 바꾸지 않는다 |
| 검사 | `tools/simtest/summon_test.mjs` | 노드 이름 · 색 · 진하기 · 대포가 제자리에서 쏘는가 · 말이 탄 선수를 따르는가. 브라우저 없이 돈다 |

### 20.20 새 메뉴와 경기 화면 (2026-12-23)

소유자의 말 "메뉴 밤티 너무 촌스러움" 과 "클로드 느낌이 너무 강해. 전부 고급스럽게 진짜 게임 메뉴처럼" 에 답한 새 판이다. 옛 메뉴의 스타일시트(`ui.css` `kit.css`), 부품(`kitx.js` `kitart.js` `backdrop.js`), 글꼴 셋, 테두리와 단추 그림은 지웠다. 디자인 정본은 `tools/pipeline/ready/ui2/SPEC.md`, 쓰는 법은 `docs/UI_KIT.md` 다.

| 무엇 | 자리 | 계약 |
|---|---|---|
| 네 가지 규칙 | `docs/UI_KIT.md` 1장 | 하얀 판은 지금 누르면 되는 것에만 쓴다. 기울기는 그림을 자르는 선에만 쓴다. 고른 영웅만 제 색이다. 상자 · 둥근 모서리 · 빛 번짐을 쓰지 않는다 |
| 크기의 단위 | `--u` (메뉴 `k2.css`) · `--hu` (HUD 와 덮개) · `--ci-u` (컷인) | 1u 는 1000×609 화면의 1 px. 글자는 13 px, 누르는 자리는 44 px 밑으로 내려가지 않는다 |
| 화면 바꾸기 | `blades.js` 의 상태 `idle` → `armed` → `in`(덮는 중) → `shut` → `out`(여는 중), 그리고 `held` | 누름에 바로 칼날이 나가고, 덮인 뒤에 새 화면을 짓는다. 새 그림이 풀리거나 120 ms 가 지나면 연다. 묻는 창이 떠 있는 동안의 밑 화면은 `held` 로 붙잡아 두고, 새 화면은 그 위에 놓는다(`place()` 의 이 조건을 지우지 않는다). 바뀌는 동안의 누름은 하나만 남긴다 |
| 두 팀의 색 | `clash.js` `faceOf` `facesOf` | 두 팀이 비슷한 색이면 뒤에 정한 쪽이 다른 색을 쓴다. 흰 판과 어두운 바탕 둘 다에서 읽히는 색만 쓴다. HUD 는 `hud.js` `plateOf`, 도전 모드는 `screens/career_parts.js` `tintOf` 가 같은 일을 한다 |
| 결과의 표 | `screens/result.js` `scoreLine` `statTable` | 결과와 하프타임이 함께 쓴다 |
| 경기 위의 화면 | `screens/pause.js` `keepScore` · `k2-pause-on` · `k2-half-on` | 일시정지와 하프타임은 점수판을 남기고 나머지 HUD 를 감춘다. 일시정지의 '설정' 은 소리 묶음부터 열리고, 닫으면 일시정지로 돌아온다 |
| 슛 게이지 | `cuelook_hud.js` `gauge` | 1000×609 에서 폭 140u, 금빛 구간은 24u 밑으로 내려가지 않는다. 디자인(SPEC 의 92u)보다 크다: 시험판 5 와 같은 크기여야 놀이에서 읽힌다 |
| 거리 표시 (12.1) | `cuelook_hud.js` `range` · `hudhelp.js` `_range` · `_ghost` | 슛을 모으는 동안만 게이지 곁에(필살 슛은 발밑에) 갈래(가까워요 · 중거리 · 멀어요)와 필살 슛에 남는 힘(열 단위 %)을 보인다. 셈은 규칙과 같은 `sim/range.js` `shotRange` 이고 `scenes/match.js` 가 `ctx.shotRange` 로 넣어 준다. 멀어서 좁아진 금색 칸의 몫은 옅은 줄무늬다. 칸은 킥오프 앞에 만들어 두고 글은 갈래나 % 가 바뀔 때만 바꾼다. 검사: `tools/simtest/range_cue.mjs` |
| 퍼펙트 | `notices.js` `_popNear` | 찬 선수 곁에 56u 로 크게 찍힌다. 공이 갈 길 · 선수 · 골문을 덮지 않는 자리만 쓰고, 그런 자리가 없으면 왼쪽 위의 칭찬 자리에 뜬다 |
| 이름을 나누는 법 | `stagekit.js` `nameLines()` · `k2-nth` | 긴 이름은 두 줄이다. "1세" "2세" 는 다음 줄로 내리지 않고 이름 옆에 작게 붙인다 |
| 유니폼의 이름과 등번호 | `kit.shirt` · `career_art.js` `dressShirt` | 무늬가 있는 옷에서는 글자에 바탕색 테두리를 두른다. 네모 판을 깔지 않는다 |
| 되돌릴 수 없는 말 | `base.css` `.hk-overlay` `.hk-error` | 오류 · 화면을 되살리는 중 · 가로로 돌리기. 메뉴의 시트가 오기 전에도 떠야 하므로 `base.css` 가 제 모양을 가진다 |
| 자막 | `subtitle.js` · `css/subtitle.css` · 저장 열쇠 `voiceSubtitle` | 영웅의 외침을 글로 보인다. 설정의 '소리' 에서 끈다. 이름표와 겹치면 자막이 위로 비킨다 |
| 그대로 둔 것 | 타이틀의 그림과 로고 · 컷인의 붓과 금박 틀 | 소유자가 승인했고, 필살기의 박력이 여기서 나온다. 컷인 안의 격돌 막대와 글쇠만 점수판의 곧은 판으로 바꿨다 |
| 검사 | `tools/check.mjs`(클래스 머리말 · 타이틀 예산) · `tools/static_check.mjs` · `tools/shot.mjs --preset ui`, `menus` · `tools/career/flow_proof.mjs` | 화면마다 넘친 글자 0 · 콘솔 오류 0 |

### 20.21 시험판 7: 카메라 · 타격감 · 동작 · 상점 · 미션 · 소리 · 받기를 한 나무로 (2026-12-25)

소유자의 여덟 가지 말(환호하는 관절 · 끊김 · 포인트로 사는 세리머니와 폼 · 말장난 이름 · 저장 · 바뀌는 미션 · 소리 · 출시 수준)에 답한 판이다. 상점 · 이름 · 미션 · 저장의 규칙은 `docs/CAREER_SPEC.md`(6.5 · 10.2 · 13 · 22장), 소리는 13.6 · 13.7절, 잰 값은 `docs/NEXT.md` '시험판 7' 에 있다. 여기는 코드의 자리와 약속이다.

| 무엇 | 자리 | 계약 |
|---|---|---|
| 타이틀까지의 받기 | `core/scenes.js` `LIGHT` · `scenes/late.js` · `ui/matchhud.js` · `ui/dom.js` | 타이틀과 메뉴는 이펙트 · 카메라 · HUD 없이 돈다: 그동안 `ctx.fx` · `ctx.camera` · `ctx.ui.hud` 는 `null` 이고, 쓰는 쪽은 있는지 보고 쓴다. 메뉴가 쉬는 동안 `ctx.loadLate()` 로 받고, 메뉴가 아닌 장면은 `scenes.go()` 가 기다린 뒤에 연다. 타이틀이 닿는 파일에서 HUD 를 정적으로 들여오면 예산(17.4절)이 바로 넘친다: 칸을 만들 때는 `hud.js` 말고 `dom.js` 를 쓴다 |
| 쉬는 동안 받기 | `scenes/warm.js` ← `ctx.warmMatch({ tier, special, squads })`(special = 필살기를 쓰는 도전 모드의 경기: `sfx_special` 도. squads = 다음 경기의 두 팀: 그 사람들의 동작과 얼굴을 틈틈이, 17.7절) ← `ui.warmMatch()` | 팀 고르기 · 경기장 고르기 · 도전 모드의 허브와 경기 전 화면이 잠깐 쉬면 부른다. 경기가 스스로도 받는 것만 두 줄로 하나씩 받고, 경기가 시작되면 멈춘다. 부르지 않아도, 실패해도 경기는 그대로다. 받는 양은 줄지 않고 기다리는 때가 옮겨 간다 |
| 셰이더 · 메모리 | `stage/util.js` `whiteDot` · `gltf.js` `forgetGLB` `sweepGLB` · `chars.js` `_evict` · `stage.js` `_arenas` | 그림이 없는 재질은 1×1 흰 그림을 나눠 써서 셰이더의 가짓수를 늘리지 않는다. 앞 경기의 영웅과 구장은 놓아준다. 궁극기 컷인은 쓸 수 있게 되기 한 칸 앞에서 받는다. 메뉴의 그림은 다 풀린 뒤에만 보인다 |
| 글자 크기 | `core/textzoom.js` `fz()` | 기기의 글자 크기 설정이 px 글자에 곱해지는 브라우저가 있다. 시트는 저절로 고쳐진다. **스크립트가 `style.fontSize` 를 적는 곳은 모두 `fz(px)`** 를 거친다(캔버스의 글꼴은 상관없다) |
| 카메라 거리 셋 | `BALANCE.camera.views.<시점>.frame.zoom` · `.least` · `camera/follow.js` `sizeZoom` · `shapeZoom` | 설정과 일시정지 메뉴의 '카메라 거리'(저장 열쇠 `camera`). `zoom` 이 가까이 0.78 · 기본 1 · 멀리 1.2 배로 거리 전부(near · mid · far · setup · cap… · distanceMax)를 키운다. `least` 는 공이 있는 곳에서 보이는 너비의 아래 끝(m)이라 몸싸움에서도 이보다 다가가지 않는다. 표의 거리는 16:9 화면의 값이고, 16:9 보다 네모난 화면은 (16/9) ÷ 화면비만큼 더 물러나(1 … 1.7) 같은 너비를 보고, 16:9 보다 긴 화면(전화)은 다가가지 않고 그만큼 더 넓게 본다. 대각 시점의 너비 중앙값은 태블릿(1000x755 · 1000x609)에서 약 20 · 25 · 29 m, 전화(844x390)에서 약 24 · 30 · 34 m 다. 멀리 설수록 조금 더 내려다보고(`pitchFrom` … `pitchTo`), 골 장면은 다가가며 그만큼을 되돌린다(`follow.steep` → `goalseq.js`: 그물의 뒤 가로대가 공을 가리지 않게). 멈춘 경기 뒤에서도 실제 시간으로 옮겨 간다(`camera.js` `_refit`) |
| 시점의 짜임 | `BALANCE.camera.views.<시점>.fit` · `.frame` · `camera/follow.js` | 공 · 공이 갈 자리(`leadSec`) · 조종 선수(`fit.ctrlRange` 22 m 안) · 가까운 골문이 다 담기는 가장 가까운 거리에 선다. 고른 동료와 둘레의 동료는 `capPass` · `capLong` · `capMate` · `capHeld` 까지만 더 물러나 담는다. 다가갈 때는 천천히, 물러날 때는 빨리. 눈은 골문 뒤 관중석 안으로 들어가지 않는다 담는 골문은 하나다: 슛이면 찬 팀이 노리는 쪽, 아니면 공이 있는 쪽이고, 쪽이 바뀌면 옛 골문을 곧 놓는다 (`mem.side`) |
| 소환물의 무대 | `gfx/fx/summonstage.js` `STAGE[id]` · `summonskin.js` | 소환물 열하나는 다가감 → 소환(앞에서) → 자름 → 돌기 또는 낮은 자리 → 비행으로 잡는다. 공을 쫓는 소환물(`sweep`)은 제 상자(0.5 m 넓힌 것)가 카메라와 공 사이에 들면 0.3 으로 비친다. 나는 몸이 서 있는 몸과 다르면 `chase` 상자를 준다 |
| 맞은 뒤 | `gfx/fx/wake.js` · `BALANCE.feel.wake` | 밀려나는 몸의 먼지와 자국(`knock`), 뺏은 공의 팀 색 줄(`thread`), 때린 끝마디의 획(`limb`), 골키퍼의 되밀림(`recoil`). sim 이 정한 움직임을 땅에 적기만 한다 |
| 느린 화면 | `sim/time.js` · `feel.slowRamp` | 느려짐 한 줄은 길이 · 들어가고 나오는 틱 · 시작 빠르기를 함께 갖는다. 한꺼번에 느려지거나 풀리지 않는다 |
| 태클 · 몸싸움 | `sim/combat.js` · `physics.js` · `act.hitAt` `near` `wonAt` `from` `loose` | 슬라이딩은 몸에 걸리면 느려지고(`bodyBrake`), 흘린 공은 미는 쪽으로 구르고(`looseKnock`), 걸어 넘기기와 뺏기가 갈린다. 서서 뺏기와 어깨치기도 맞은 틱에 제 몸이 멎는다(`hitBrake`) |
| 축구 동작 | `chars/football.js` `FOOT` · `motion.js` | 달리며 공을 본다, 쓰러진 사람을 뛰어넘는다, 방향을 꺾는 발을 딛는다, 공을 달라고 손을 든다, 던질 곳을 본다 |
| 환호 | `chars/party.js` · `stylemove.js` `styleMove(id, 'cele' · 'shot' · 'drib', has)` | 넣은 사람의 환호는 영웅이 정하고, 도전 모드의 내 선수는 산 세리머니다. 클립은 `clips/joy2.glb`(메뉴에서 쉬는 동안, 늦어도 막 뒤에서 받는다), 달려 들어오는 길은 `joy.js`. 경기 밖에서 쓰면 먼저 `chars.loadParty()` 를 기다린다. 스타일은 그림만 바꾼다: sim 의 해시가 같아야 한다 |
| 이긴 경기의 끝 | `gfx/endview.js` · `camera/goalseq.js` `onWin()` · `fx/index.js` `endHold` `endTick` · `scenes/match.js` `skipEnd()` | 우리 편이 이기면 휘슬 56 틱 뒤에 한 번 겹쳐 넘어가 160 틱(2.7초) 동안 우리 선수와 동료의 환호를 본다. 도전 모드는 내 선수(산 세리머니), 영웅들의 경기는 골 · 도움이 가장 많은 사람. 진짜 경기 위에 골 단계인 척하는 껍데기를 씌운 것이라 sim 의 값과 틱은 그대로다. 넘어간 뒤 40 틱부터 단추나 화면을 새로 누르면 넘긴다. 진 경기 · 비긴 경기 · 관전 · 수련에는 없다 |
| 미션 줄 | `ui/misline.js` · `career/counter.js` | 매 틱의 사건을 읽어 세기만 한다. 같은 경기면 화면이 있든 없든 같은 수다. 해낸 순간의 소리는 `mission.done` · `mission.special` |
| 슛 막대 | `ui/cuelook_hud.js` `releaseHold` 8 · `releaseFade` 4 | 뗀 자리를 8 틱 보이고 4 틱에 걷는다(예전 18 + 8). 가까워진 카메라에서는 막대가 날아가는 공의 길에 남아 있었다 |
| 끊김 | `tools/hitch.mjs` · `tools/simtest/smooth_proof.mjs` · `gfx/quality.js` · `core/loop.js` `createPace` | 막이 걷힌 뒤에는 셰이더도 큰 그림도 새로 올리지 않는다. 경기 중에는 화질이 바뀌지 않고 박자만 내려간다. 늘 드는 일은 `tools/steady.mjs`, 박자는 `pace_proof` · `pace_view`, 기기의 기록은 `perf_proof`. 11.1 · 17.1 · 17.3 · 17.6절 |
| 검사 | `tools/simtest/win_scene_proof.mjs` · `touch_start_proof.mjs` · `tools/career/style_proof.mjs` · `compat_proof.mjs` · `hooked_proof.mjs shop` · `tools/career/mission_sim.mjs` | 이긴 경기의 끝(여덟 구장 · 넘기기 · 이른 누름 · 진 경기 · 비긴 경기 · 관전), 첫 손가락의 소리와 멈춤, 상점의 규칙, 옛 저장, 상점 무대의 크기와 사기, 미션이 바뀌는 빈도 |
| 저장하기 · 불러오기 | `core/store_file.js` · `ui/screens/career_file.js` · `store.replace` `oldOf` | 저장이 파일로 옮겨 다닌다: 새 버전이나 다른 기기에서도 열린다. 말없이 덮지 않고, 바뀐 칸은 한 번 되돌린다 (CAREER_SPEC 13.8). 검사 `tools/career/file_proof.mjs` · `flow_proof.mjs save` |

### 20.22 필살기를 읽히게: 그림과 소리 (2026-12-25)

규칙과 까닭은 `tools/simtest/PLAY3_SPEC.md` 2.7 에 있다. 여기는 코드의 자리와 계약만 적는다. 모두 보기 전용이고 `src/sim` 은 읽기만 한다(결과 건너뛰기의 누름만 sim 이 적는다: `input.js` 의 `match.spx.show.tap`).

| 무엇 | 자리 | 계약 |
|---|---|---|
| 카메라 하나 | `gfx/camera/way.js` `makeWay` · `rePick` · `stepWay` · `glide` · `resultWay` | 장면 값 `s.age`(발사 뒤) · `s.meet`(만남 뒤) · `s.res`(결과 뒤, 없으면 −1)는 실제 틱이다. 밖에서는 `ctx.camera.way` 로 읽는다. 경기와 함께 `CameraDirector.load()` 가 받는다(타이틀 예산에 들지 않는다). 차는 순간은 뒤 4.0 m · 옆 4.2 m 에서 본다: 바로 뒤에서 보면 차는 선수의 몸이 공을 가린다. 골문이 놓일 쪽은 컷인이 끝나기 전에 고르고 공이 다시 살 때까지 바꾸지 않는다. 느린 결과의 마지막 30틱에 경기 카메라로 돌아온다. 거대한 공(`WAY.big`)의 만남은 옆(`meetSide` 9.4 m)에서 봐서 공과 골키퍼가 나란히 선다 |
| 골문이 화면 안에 | `gfx/camera/way.js` `keepGoal` · `keepFoot` · `glide` (`WAY.spread` · `WAY.lean`), `camera.js` `_applyZoom` | 비행 틱의 95% 이상에서 골문 네 모서리가 다 보인다(`feelprobe flight` F6). `keepGoal` 은 좌우, `keepFoot` 은 가까운 기둥의 발치를 맡고, 굽이치는 공을 따라 돌다 기둥을 놓치면 화각을 8도까지 연다. 준비 동작에서 미리 25% 만 골문 쪽으로 돈다. `glide` 의 빠르기 한계는 차는 첫 프레임부터 걸린다: 그때 그림이 튀지 않는다. 찰 때의 줌이 풀리는 동안 화각이 다시 넓어지지 않는다(`_fovHeld`, R7) |
| 카메라 파일의 받기 | `camera.js` `load()` | `way.js` 는 `goalseq.js` 와 함께 경기가 시작되기 전에 `again()` 으로 받는다(타이틀의 예산에 들지 않는다). 못 받으면 `_wayMod` 가 `null` 이고 필살 슛은 보통 시점으로 보인다. `tools/onefile.mjs` 는 따옴표 안의 경로를 모으므로 한 파일 판에도 들어간다 |
| 결과와 다시 보기 넘기기 | `sim/input.js` `SKIP_BITS` → `match.spx.show.tap` · `c.data.tap`, `specials/saveview.js` | 조작 방식이 바꾸기 전의 누름을 적는다(축구 방식은 A · B 를 바꾸기와 태클로 풀어 `hold` 가 0 이다). `skipAfter` 틱부터 새로 누른 것만 듣는다. 다시 보기를 넘긴 누름으로 우리 골키퍼가 공을 던지지 않는다 |
| 누가 카메라를 갖는가 | `camera/director.js` `onSpecial` · `onDuel` | 필살 슛이 나온 뒤에는 다른 필살기가 빼앗지 못한다. 차기 전에 끊기면(`special{end}`) 돌려준다. 필드의 맞대결은 `duel{start}` 에서 다가가고 `spx.show` 가 끝나면 돌려준다 |
| 카메라가 보는 공 | `camera.js` `_stepWay` | `chars` 가 먼저 sync 한 그려진 공. 8 m 넘게 다르거나 숨은 공이면 sim 의 자리. 경기 카메라는 결과가 난 뒤 공을 잡고 있는 동안 11 m 더 물러난다(`camera/follow.js` `FAR_CTRL`): 내 선수가 멀어도 함께 담는다 |
| 공 | `gfx/chars.js` `_smoothBall`(BALL_SNAP.judged) · `_ballBehind` · `_ballClear`, `chars/ball.js` `seeThrough` · `rim` · `ghost` | 판정 때 0.55초에 걸쳐 미끄러진다. 선수가 가리면 맨 앞에 그린다. 차는 발밑 · 떠난 뒤 18틱 · 공을 뒤쫓는 소환물이 있는 동안도 맨 앞이다. 거대한 공은 만남에서 골키퍼의 손 앞에 서고(`_bigStop`), 그래도 덮으면 0.4 로 비친다. 갈라진 가짜 공은 작고 흐리다(`fx/ents.js` `FAKE_BALL`) |
| 앞을 막는 선수 | `gfx/chars.js` `VEIL` · `_veil` · `WAY_NEAR` · `_warmVeil` | 준비 동작 동안 카메라와 차는 선수(공) 사이에 선 선수는 22% 로 비치고 찬 뒤 18틱에 돌아온다. 카메라 3.2 m 안의 다른 선수는 그리지 않는다. 비치는 재질의 셰이더는 경기 첫머리에 미리 짓는다(도전 모드 경기에는 필살기가 없어 짓지 않는다). 낮은 화질에서는 비치지 않고 아예 그리지 않는다: 셰이더 하나를 아낀다(해변 34개가 한도, `stadium_check --match`) |
| 길 | `gfx/fx/flightpath.js` `HELD` · `TRAIL_OUT` · `STAR_PX` | 만남부터 얇은 줄로 남아 결과까지 간다. 공의 별은 46 px 까지. 만난 뒤에는 알갱이를 새로 떨구지 않는다. 꼬리는 공에 붙지 않고 0.9 m 에 걸쳐 진해진다(`HEAD_GAP`) |
| 만남과 판정 | `gfx/fx/index.js` `MEET` · `_meetWatch`, 입자 묶음의 `hurry(sec)` | 한 방은 `clash{start}.split` 틱 뒤에 한 번. `hurry` 는 느린 세계와 상관없이 실제 초 안에 끝낸다. 연타로 밀린 골키퍼와 공은 판정 뒤에 천천히 돌아온다(`fx/wake.js` `lean`): 한 프레임에 되돌리면 공이 0.25 m 튄다 |
| 벽과 소환물 | `gfx/fx/ents.js` `SAVE_WALL_BACK` · `_wallWant` · `_shipWant`, `defensefx.js` `LOOK.clear` | 세이브의 벽은 골키퍼 뒤 1.7 m. 골키퍼나 공을 가리면 0.13, 만남과 결과에서 가리면 0. 피라미드처럼 속이 빈 소환물도 같다(`_hollowWant`). 공을 뒤쫓는 용과 독수리는 만남부터 사라진다 |
| 띠와 반반 그림 | `ui/cutin_frame.js` `_bandEdge` | 띠는 공이 없는 쪽 가장자리. 상대가 차는 동작을 하는 동안은 위쪽. **터치에서는 늘 위쪽**(아래는 단추 · 스틱 · 내 선수 카드의 자리다)이고, 날아가는 필살 슛의 공이나 골키퍼가 그 띠 밑에 들 때만 가운데다 |
| 글자 | `ui/cuelook.js` · `ui/tiers.js` · `ui/notices.js` · `data/text_notices.js` | 판정 한 마디는 한 자리. `duel{start}.split > 0` 이면 HUD 는 '맞대결!' 을 따로 쓰지 않는다(반반 그림이 '격돌!' 을 쓴다) |
| 소리 | `audio/matchfx.js` `FLY` · `VERDICT` · `_flightEv` · `_meet` · `_watchFlight`, `sfx_match.js` `sp_rise` | 새 파일은 없다. `sp_rise` 만 새 합성음이고 길이는 `flight{start}.ticks` 에 맞춘다 |

확인하는 법: `node tools/feelprobe.mjs --only flight`(실제 카메라로 투영), `node tools/simtest/flight_ticks.mjs`(틱).

### 20.23 시험판 8: 꾸미기 · 기술 · 후원 · 수업 (2026-12-27)

규칙은 `docs/CAREER_SPEC.md` 23장, 값과 글의 표는 `docs/SHOP_SPEC.md`, 잰 값은 `docs/NEXT.md` '시험판 8' 에 있다. 여기는 코드의 자리와 계약만 적는다.

| 무엇 | 자리 | 계약 |
|---|---|---|
| 스위치 | `data/career/loop.js` `SHIP` · `tools/career/ship_all.mjs` | 나오는 것은 이 표 하나가 정한다(지금은 모두 참). 시험은 `SHIP_ALL=on\|off\|on-hunt node --import ./tools/career/ship_all.mjs <도구>` 로 메모리에서만 바꾼다. 껍데기(`SHELL`)는 하나도 남지 않았다 |
| 기술의 판정 | `sim/ability.js` `pickMove` `startMove` `tickMove` `abOf` `shotMods` | 기술을 가진 선수가 없는 경기에서는 새 칸도 새 난수도 없다: 결정성 해시와 틱마다의 `worldHash` 가 앞 판과 같다(`ability_same.mjs`). AI 의 굴림은 `rng.ai` 만 쓴다. 깨끗한 태클에 진 사람은 넘어지지 않고 휘청인다(`combat.js` 의 `noDown`) |
| 단추의 이름 | `teams[0].hint.c === 'ab'` · `hint.ab` | 새 단추는 없다. 기술이 맞는 틱에만 이름표가 바뀐다. HUD 는 바뀔 때만 적는다 |
| 보이는 것 | `data/ability_show.js`(표) · `gfx/fx/abilityfx.js` · `audio/matchfx.js` · `ui/notices.js` | `ability` 사건(9.10절)만 듣는다. 기술마다 넷까지(몸 · 자국 · 글자 · 소리). 글자는 한 번에 하나다: 붓글씨가 떠 있는 동안 연속 패스의 칩과 회피의 말은 물러난다. 자국은 있는 묶음(흔적 · 띠 · 땅의 표시)에 들고 새 셰이더와 버퍼가 없다. 가로채인 상대는 고개를 떨군다(`chars/motion.js` `rue`) |
| 꾸밈의 몸 | `gfx/chars/gear.js` `fuseGear` `paintGear` · `kitlook.js` · `capfly.js` · `assets/chars/gear.glb`(85 KB) | 일반 선수의 몸 하나에 합쳐 굽는다: 그리기가 늘지 않는다. 문신과 유니폼의 무늬는 제 512×256 한 장에 칠한다. 날아가는 모자는 셋까지이고 막 뒤에서 만들어 둔다. 같은 몸인지는 `genericKey` 와 `_poolKey` 가 함께 `gear` 를 넣어 가른다 |
| 차림의 규칙 | `career/gear.js` · `career/ability.js` · `career/loop.js` | 모두 새 state 를 돌려주는 순수 함수(`{ ok, code, state }`). `_` 로 시작하는 것은 `match.js applySummary` 안에서만 부른다. `state.rng` 를 쓰지 않는다 |
| 경기의 셈 | `career/counter.js` `abAt` `spAt` · `ui/misline.js` `summary` | 요약에 `ab`(기술마다 성공한 횟수)와 `sp`(내가 필살기를 쓴 횟수)가 붙는다. sim 의 `rec` 에는 필살기의 횟수가 없으므로 사건 `specialResult` 를 센다. **빠지면 아무 오류 없이 단계가 오르지 않는다**: `tools/career/join_proof.mjs` 가 지킨다 |
| 화면 | `ui/screens/career_{shop,gear,abil,spon}.js` · `ui/text_shop.js` · `css/career.css` | 이름표 셋은 `shop.<탭>` 으로 닫고 `ui/career.js` 의 `shop()` 이 다음 화면을 연다. 입어 보기는 `gfx/lookroom.js` 의 한 방이고 산 물건은 다시 굽기 한 번으로 나온다. '써 보기' 는 `practice` 화면이다 |
| 소리의 받기 | `audio/files.js` `plain` | 필살기를 든 선수가 있는 도전 모드의 경기는 영웅 경기처럼 `sfx_special` 도 받는다 |
| 검사 | `tools/career/` 의 `gear_proof` `ability_proof` `ability_same` `ability_feel` `kit_check` `gear_shots` `join_proof`, `flow_proof shop young news reach tries`, `real_sim --abil` | 앞의 것들은 묶음마다의 증거이고 `join_proof` 는 이어진 것의 증거다 |
