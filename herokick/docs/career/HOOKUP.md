# 도전 모드 잇기 (HOOKUP)

도전 모드의 새 파일은 지금 있는 파일을 고치지 않고 만들었다. 지금 있는 파일에 넣어야 할 것을 여기 모은다. 절마다 담당이 따로 쓴다. 다른 절을 덮지 말고 자기 절만 더하거나 고친다.

토막의 꼴: `### <이름> \`<파일>\` <자리>` 아래에 까닭과 시험, 그리고 `지금` · `바꿈` 코드 한 쌍. `node tools/career/hookup_check.mjs` 가 '지금' 의 글이 그 파일에 꼭 한 번 나오는지 본다.

넣는 차례: S-1 → S-14 → S0-01 → M → I → V → U. 새 파일은 모두 있으므로 아래 '한 번에 넣기' 로 한꺼번에 넣어도 된다.

## 한 번에 넣기 (경기 작업 PLAY3 이 들어온 뒤)

모든 명령은 `herokick/` 에서 돌린다.

1. **맞는지 본다.** `node tools/career/hookup_check.mjs` → `어긋남 0`. 어긋난 토막이 나오면 PLAY3 이 그 줄을 고친 것이다. 토막의 '왜' 를 읽고, 같은 함수에서 같은 뜻의 줄을 찾아 이 문서의 '지금' 과 '바꿈' 을 함께 고친 다음 다시 본다. 소스를 먼저 손으로 고치지 않는다. 문서를 고쳐야 다음 사람도 같은 명령을 쓸 수 있다.
2. **넣기 전의 값을 적어 둔다.** `node tools/career/playerdef_proof.mjs hash --n 24`, `node tools/simtest.mjs determinism equiv`, `node tools/simtest/modes_proof.mjs`, `node tools/simtest/specials_proof.mjs`, `node tools/simtest/controls_proof.mjs`, `node tools/check.mjs`(타이틀까지의 바이트).
3. **넣는다.** `node tools/career/hookup_check.mjs --root . --apply` → `넣음 97 · 어긋남 0`.
4. **영웅 경기가 그대로인지 본다.** 2번의 명령을 다시 돌린다. 세계 해시와 FAIL 수가 같아야 한다. `summaryHash` 만 S-14 때문에 바뀐다.
5. **이은 것을 본다.** `node tools/career/playerdef_proof.mjs`, `node tools/career/career_sim.mjs --careers 2`, `node tools/career/hooked_proof.mjs`, `node tools/career/generic_shots.mjs`, `node tools/career/flow_proof.mjs`(한 묶음씩).
6. **다시 잰다.** 아래 '다시 재기'. PLAY3 도 이 문서의 토막도 sim 을 바꾸므로 `measured.json` 은 반드시 낡는다. 이 일을 하기 전에는 `econ_sim` 과 `career_bot` 이 "다시 재야 한다" 며 실패한다. 일부러 그렇게 해 두었다.
7. **문을 연다.** M 의 메뉴 줄이 들어간 순간부터 사람이 도전 모드를 볼 수 있다. G6 · G7 이 통과하지 않으면 M-05(메뉴 줄)만 빼 두고 나머지를 넣는다. `?screen=career` 로는 열린다.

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
  'menu.desc.career': '내 선수를 만들어 동네 조기축구부터 한 단계씩 올라갑니다. 선수는 셋까지 저장할 수 있습니다.',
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

경기의 `config.options.mySlot` 과 `lockSlot`(S-11)은 CA2 의 일이다. 그때까지 `kickoff` 는 넣지 않는다. S-11 이 들어오면 `kickoff(state, { …, withSlot: true })` 로 켠다.

### 미션과 화면이 읽는 값

`preview(state).missions[i]` 는 `{ id, key, n, hard, reward: { xp, coin } }` 다. 상은 미션마다 다르다('도전' 은 코인이 `CB.pay.hard` 배). 전의 `preview().reward` 는 없앴다.

`CB.soon` 은 경기에 아직 다 들어가지 않는 능력치, `CB.locked` 는 그 가운데 전혀 들어가지 않아 포인트를 못 넣게 막은 것(오른발 · 왼발)이다. **CA2 에서 S-4(두 발)가 들어오면 `CB.locked` 를 비우고**, 헤딩 · 지구력까지 들어오면 `CB.soon` 도 비운다. 화면은 따로 고칠 것이 없다.

## 다시 재기

동네 리그가 재미있는 세기인지는 결과 모델이 아니라 진짜 시뮬레이션으로 잰다. 사람 대신 AI(`normal`)가 내 팀을 몰고, 규칙은 게임과 같은 코드다. **PLAY3 이 들어온 뒤 한 번, 이 문서의 토막을 넣은 뒤 한 번** 잰다(두 번째는 해시가 같으면 첫 번째의 기록을 다시 합치기만 해도 된다).

```
D=/tmp/career_tape; mkdir -p $D
for r in FW MF DF GK; do nice -n 10 node tools/career/real_sim.mjs --role $r --careers 24 --tier 0 --out $D/t0.$r.jsonl; done    # 네 포지션 672판, 차례로 5분쯤
for r in FW MF DF GK; do nice -n 10 node tools/career/real_sim.mjs --role $r --careers 16 --tier 1 --out $D/t1.$r.jsonl; done    # 448판, 3분쯤
node tools/career/real_sim.mjs --merge $D/t0.*.jsonl $D/t1.*.jsonl --fit --gate-now     # 문을 보고, rate.tune 과 미션 횟수의 추천 값을 본다
#   career_balance.js 의 rate.tune · missions.js 의 n 을 고치고 위 줄을 다시 돌린다. 경기를 다시 뛰지 않는다
node tools/career/real_sim.mjs --merge $D/t0.*.jsonl $D/t1.*.jsonl --save               # 마지막에 한 번: tools/career/measured.json
node tools/career/real_sim.mjs --gate; node tools/career/econ_sim.mjs; node tools/career/career_bot.mjs
```

순서가 중요하다. 먼저 골과 승률(G6 · G7)을 맞추고, 그다음에 `--fit` 으로 포지션 사이(G8)와 미션을 맞춘다. 골이 늘면 기록이 모두 달라지기 때문이다. `measured.json` 에는 잰 sim 과 숫자의 지문이 들어 있고, 하나라도 바뀌면 `--gate` 가 실패한다.

**지금의 값** (2026-12-22, PLAY3 이 들어오기 **앞의** sim, 동네 672판 · 권역 448판. 02:24 부터 `src/sim` 이 바뀌기 시작했으므로 이 값은 이미 낡았다)

| 문 | 바라는 값 | 동네 | 권역 | |
|---|---|---|---|---|
| G6 한 판 골(두 팀 합, 60초 반) | 2–5 | 0.91 | 1.00 | 실패 |
| G6 무승부 | 35% 이하 | 41.5% | 45.1% | 실패 |
| G6 유효 슛 | 70% 이상 | 82.4% | 83.5% | 통과 |
| G7 승률 | 55–75% | 44.5% | (동네만 본다) | 실패 |
| G7 평균 골 차 | 2 이하 | 0.7 | 0.7 | 통과 |
| G8 시즌 평판의 포지션 차 | 15% 이하 | 7% | 6% | 통과 |
| G8 인기도 · 경험치의 포지션 차 | 15% 이하 | 6% · 1% | 6% · 2% | 통과 |
| 미션 달성률 | 20–85% | 29.8–70.2% | 30.4–65.2% | 통과 |
| 첫 시즌 뒤 위에서 온 제안(24명 가운데) | | FW 20 · MF 22 · DF 20 · GK 21 | | |

G8 은 `rate.tune` 을 **이 기록에 맞춘 뒤** 같은 기록으로 센 값이다. 새 시드로 재면 표본 오차만큼 벌어진다(포지션마다 112판이면 평판의 차가 20%대까지 나온 적이 있다). 다시 잴 때 포지션마다 160판 이상을 쓴다.

**무엇을 돌리면 얼마나 움직이는가** (같은 sim, `--set` 으로 하나씩, 56–224판. 표본이 작으니 방향만 본다)

| 돌린 것 | 승 · 무 · 패 | 골 | 0 대 0 |
|---|---|---|---|
| 그대로 | 43 · 43 · 13 | 0.63 대 0.22 | 40% |
| 상대 선수의 OVR 을 8 낮춤 | 52 · 46 · 2 | 0.77 대 0.09 | 41% |
| 12 낮춤 | 49 · 42 · 9 | 0.72 대 0.18 | 38% |
| 20 낮춤, 골키퍼 바닥 10 | 52 · 42 · 7 | 0.78 대 0.17 | 34% |
| 골키퍼 바닥 35 → 5 | 45 · 50 · 5 | 0.61 대 0.16 | 41% |
| 능력치를 막대로 바꾸는 식을 곧게(`scale.soft=false`) | 48 · 41 · 11 | 0.79 대 0.18 | 36% |
| 상대 AI `normal` | 23 · 55 · 21 | 0.36 대 0.34 | 45% |
| 반 길이 90초(`tiers.0.half=90`) | 54 · 38 · 9 | 60초로 고쳐 0.75 대 0.20 | 27% |
| 반 길이 90초 + 상대 OVR 8 낮춤 | 57 · 27 · 16 | 60초로 고쳐 0.80 대 0.26 | 16% |

읽는 법: 도전 모드의 숫자만으로는 한 판 골이 1골 안팎에서 움직이지 않는다. 능력치가 낮은 선수끼리는 슛 자체가 적기 때문이다(한 판 3.05 대 1.74). 그래서 PLAY3 이 슛과 득점을 늘린 뒤에 다시 재고, 그래도 모자라면 이 표에서 가장 잘 듣는 **반 길이 90초**부터 쓴다. 승 · 무는 그것만으로 문에 든다. 다만 한 판이 1분 길어지므로 소유자에게 먼저 묻는다.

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
const all = await store.survey();                      // 세 문서를 모두 읽어 확인한다. 저장 관리(내보내기 · 가져오기 · 비우기)와 설정의 '저장' 탭이 쓴다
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
| `timeout` `read` | 읽지 못함 | 저장을 불러오지 못했습니다. 저장한 것은 그대로 있습니다. | 다시 시도 → `read(id)` / 코드로 내보내기 → `exportText(id)`(빈 글이면 단추를 숨긴다) / 이 기기에만 저장 → `keepLocal(id)` |
| `write` `timeout` | 쓰지 못함 | 저장하지 못했습니다. 인터넷 연결을 확인해 주세요. | 다시 시도 → `write(id, state)` / 코드로 내보내기 |
| `space` | 저장 공간 부족 | 이 기기에 저장할 자리가 없습니다. 코드로 내보내 두면 이어서 할 수 있습니다. | 코드로 내보내기 / 다시 시도 |
| `choose` | 이 기기의 저장이 더 앞섬 | 이 기기에 더 최근 기록이 있습니다. 어느 쪽으로 이어 할까요? | 이 기기 → `resolve(id, 'mine')` / 서버 → `resolve(id, 'theirs')` |
| `conflict` | 그 사이 다른 곳에서 씀 | 다른 기기에서도 이 선수를 키웠습니다. 어느 쪽으로 이어 할까요? | 같음. 두 요약은 답의 `mine` · `theirs` 다 |
| `broken` `migrate` | 살릴 수 없음 | 이 칸의 저장이 깨져 열 수 없습니다. | 코드로 가져오기 → `takeIn(ui, store, n)`(`career_save.js`) / 칸 비우기 → `remove(id)`(한 번 더 묻는다) / 나중에 |
| `newer` | 게임보다 새 문서 | 더 새로운 게임에서 저장한 기록입니다. 게임을 새로 고치면 열 수 있습니다. | 확인. 이때 `ok` 는 참이고 문서도 오지만 쓰기는 거절된다 |
| `nolocal` | 이 기기의 저장소가 없음 | 이 기기에는 저장할 수 없습니다. | 코드로 내보내기 |

`read` 의 답에 `recovered` 가 있으면 한 번 알린다. `'mirror'` 는 "저장이 깨져 있어 이 기기에 있던 사본으로 되살렸습니다.", `'bak'` 은 "저장이 깨져 있어 남겨 둔 사본으로 되돌렸습니다. 최근 몇 경기는 다시 뛰어야 합니다." 이다. `unread` · `match` · `id` · `json` 은 화면의 잘못이니 사람에게 보이지 않고 콘솔에 남긴다.

설정의 '저장' 탭에는 네 가지를 둔다.

| 줄 | 내용 |
|---|---|
| 저장하는 곳 | `store.backend`: `db` 는 "내 계정", `local` 은 "이 기기", `memory` 는 "저장되지 않음(창을 닫으면 사라집니다)" |
| 칸 셋 | `store.survey()` 의 요약. 확인을 누르면 그 칸의 창(코드로 내보내기 · 코드로 가져오기 · 칸 비우기) |
| 코드로 내보내기 | `await store.read(id)` 다음에 `store.exportText(id)`. 글 상자에 보이고 복사 단추를 둔다. 클립보드가 막혀 있을 수 있으니 글을 고를 수 있게 둔다 |
| 코드로 들여오기 | `store.importText(글)` 은 풀기만 하고 쓰지 않는다. 담을 칸을 고르게 하고, 칸이 차 있으면 두 요약을 보여 주고 한 번 더 묻고, `read(칸)` 다음에 `write(칸, 답.doc)` 를 부른다. 답의 `err` 가 `cut` · `sum` · `shape` 면 "코드가 잘렸거나 틀립니다. 처음부터 끝까지 다시 복사해 주세요.", `empty` · `format` 이면 "이 게임의 코드가 아닙니다.", `newer` 면 "더 새로운 게임에서 만든 코드입니다." 를 보인다 |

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
// 영웅 id 자리에 선수 정의도 온다 (playerdef.js. 공용 필살기 표도 거기서 건다)
const isDef = (v) => v !== null && typeof v === 'object';
let common = null;
export function linkSpecials(fn) { common = fn; }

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
    const key = heroId + '|' + (team && team.colors ? team.colors.primary + team.colors.secondary : '') + '|' + size + '|' + role;
```

```js 바꿈
    const id = heroId.id || heroId;
    const key = id + '|' + (team && team.colors ? team.colors.primary + team.colors.secondary : '') + '|' + size + '|' + role;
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

왜: 격돌 막대의 두 얼굴과 이름.
시험: 위와 같다.

```js 지금
    const key = p.heroId + '|' + (colors ? colors.primary + colors.secondary : '');
```

```js 바꿈
    const who = this.ctx.data.whoOf(m, p);
    const key = (p.heroId || who.id) + '|' + (colors ? colors.primary + colors.secondary : '');
```

### S1-44 `src/ui/cutin_gauges.js` `_clashFace` 의 그리기

왜: 위와 같다.
시험: 위와 같다.

```js 지금
    side.face.appendChild(portraitCanvas(this.ctx, p.heroId, 96, colors ? { colors } : null));
    const hero = this._data('getHero', p.heroId);
```

```js 바꿈
    side.face.appendChild(portraitCanvas(this.ctx, who, 96, colors ? { colors } : null));
    const hero = this._data('getHero', who);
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
    return this.voice.hero(whoOf(m, p), kind, { key: playerId, delay, specialId });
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
}
```

```js 바꿈
  match.teams[gk.team].stats.saves += 1;
  gk.rec.saves += 1;
  if (S) match.core.spWins[gk.id] += 1;
}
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
      if (art) art.paint(c, heroId, look.team);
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

### U-04 `src/audio/sfx.js` `RECIPES` 의 `ui_switch` 뒤

왜: 지금은 있는 소리를 빌려 쓴다(펜은 `swing_light`, 도장은 `land_hard`, 종이는 `whiff`). 경기의 소리라 조금 거칠다. 전용 소리 다섯을 넣고 U-05 로 표를 바꾼다. 파일은 늘지 않는다.
시험: `hooked_proof.mjs` 의 소리(다섯 모두 소리가 나고 꼭대기 값이 1 아래). 귀로는 아직 듣지 않았다.

```js 지금
  ui_switch: (ac, out, t, k) => arp(ac, out, t, { notes: [1100, 1650], gap: 0.03, decay: 0.05, gain: 0.16, pitch: P(k) }),
```

```js 바꿈
  ui_switch: (ac, out, t, k) => arp(ac, out, t, { notes: [1100, 1650], gap: 0.03, decay: 0.05, gain: 0.16, pitch: P(k) }),
  // 도전 모드: 펜 획 · 도장 · 종이 · 레벨 · 등장
  ui_pen: (ac, out, t, k) => noise(ac, out, t, { filter: 'bandpass', f0: 3200, f1: 2400, q: 2.5, attack: 0.02, hold: 0.05, decay: 0.09, gain: 0.12, pitch: P(k) }),
  ui_stamp: (ac, out, t, k) => Math.max(tone(ac, out, t, { f0: 130, f1: 55, decay: 0.16, gain: 0.55, pitch: P(k) }), noise(ac, out, t, { filter: 'lowpass', f0: 900, attack: 0.001, decay: 0.07, gain: 0.4, pitch: P(k) })),
  ui_paper: (ac, out, t, k) => noise(ac, out, t, { filter: 'highpass', f0: 2200, f1: 4200, attack: 0.05, hold: 0.04, decay: 0.16, gain: 0.16, pitch: P(k) }),
  ui_levelup: (ac, out, t, k) => arp(ac, out, t, { notes: [784, 988, 1175, 1568], gap: 0.06, decay: 0.3, gain: 0.2, pitch: P(k) }),
  ui_reveal: (ac, out, t, k) => arp(ac, out, t, { notes: [587, 880], gap: 0.05, decay: 0.16, gain: 0.18, pitch: P(k) }),
```

### U-05 `src/ui/kitx.js` `CUES`

왜: U-04 의 소리를 쓴다. U-04 와 함께 넣는다.
시험: 위와 같다.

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
- **구경꾼 수**(CA1, 11.1 의 `crowdScale`): 아직 없다. 경기 앞 화면은 '예상 구경꾼 18명' 이라고 하는데 지금의 흙 구장은 담장까지 구경꾼이 찬 채로 나온다. 수는 `intent.context.venue.crowd` 에 이미 들어 있다. 넣을 자리는 `src/gfx/stage/arena.js` `buildArena` 가 `buildCrowd` 에 주는 `density` 와 `src/gfx/stage.js` `_arenaFor` 의 `key`(구장 id 로 캐시하므로 구경꾼 수도 열쇠에 넣어야 한다)이고, 관중 소리의 크기(`src/audio/crowd.js`)도 같은 값으로 줄인다. 경기 작업과 같은 파일이라 토막으로 적지 않았다.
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

담당: ui. 탭의 내용은 새 파일 `src/ui/screens/career_save.js` 가 만든다: 저장하는 곳 한 줄, 칸 셋. 칸을 고르면 코드로 내보내기 · 코드로 가져오기 · 칸 비우기가 뜬다. 같은 창을 도전 모드의 칸 화면(Tab · Y)도 쓴다. 다섯 토막을 **함께** 넣는다.

- 경기를 멈추고 연 설정에는 이 탭이 없다. 경기 중에는 저장소가 쉬고, 지금 뛰는 칸을 바꾸면 경기 결과가 갈 곳을 잃는다.
- 저장소가 0.7초 안에 열리지 않으면 탭 없이 뜬다. 다음에 열 때 다시 본다.
- 설정을 처음 열 때 받는 글이 약 110 KB 늘어난다. 타이틀 길에는 들지 않는다.
- 파일로 내려받기는 없다(호스트의 `downloads` 기능. CA4).

### V-01 `src/ui/screens/settings.js` 돌기의 첫머리

왜: 탭을 그릴 때마다 칸의 요약을 새로 읽는다. 탭이 사라졌는데 그 번호에 머물러 있으면 빈 판이 되므로 처음으로 돌린다.
시험: `hooked_proof.mjs` 의 설정.

```js 지금
  for (;;) {
    const S = ctx.settings || {};
```

```js 바꿈
  for (;;) {
    // 도전 모드의 저장 칸. 경기를 멈추고 연 설정에는 두지 않는다 (경기 중에는 저장소가 쉰다)
    const saves = ctx.match ? null : await import('./career_save.js').then((m) => m.saveTab(ui)).catch(() => null);
    const groups = saves ? [...GROUPS, ['save', saves.keys]] : GROUPS;
    if (tab >= groups.length) { tab = 0; focusKey = 'scheme'; }
    const S = ctx.settings || {};
```

### V-02 `src/ui/screens/settings.js` `rows` 의 끝

왜: 탭의 줄. 고르면 탭 줄에서 내려오고 아래에 설명이 나온다(다른 줄과 같다).
시험: 위와 같다.

```js 지금
      onOff('commentary', S.commentary === true),
    ];
```

```js 바꿈
      onOff('commentary', S.commentary === true),
      ...(saves ? saves.rows.map((r) => ({ ...r, onFocus: () => { if (bar) bar.leave(); describe(r.key); } })) : []),
    ];
```

### V-03 `src/ui/screens/settings.js` 탭 줄

왜: 탭 이름은 `set.tab.save`(`text_screens.js`) 다.
시험: 위와 같다.

```js 지금
          tabs: GROUPS.map(([id]) => ({ id, label: t('set.tab.' + id) })),
```

```js 바꿈
          tabs: groups.map(([id]) => ({ id, label: t('set.tab.' + id) })),
```

### V-04 `src/ui/screens/settings.js` 묶음 그리기

왜: 위와 같다.
시험: 위와 같다.

```js 지금
        for (const [, keys] of GROUPS) {
```

```js 바꿈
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
| `assets/chars/generic.glb` | 조각 25개, 뼈 22개, 셰이프 키 `slim` · `big`. 텍스처는 없다. 293,912 B |
| `assets/chars/generic_uv.json` | 512×256 아틀라스의 칸, 번호 · 이름 · 문장 · 스폰서 자리, 눈 · 눈썹 · 코 · 입의 좌표, 조각 이름, 몸 너비 식 |
| `tools/blender/generic_player.py` | 둘을 다시 만든다(약 25초). `--out <폴더>` 는 다른 곳에, `--sheet <폴더>` 는 돌려 본 그림까지 |
| `tools/blender/generic_view/run.mjs` | 게임의 `loadGLB` · `Chars` · `Actor` 로 세워 재고 찍는다 |
| `tools/blender/generic_view/view.js` `buildBody` · `paint.js` `paint` | 합치기와 칠하기의 본보기. 게임은 읽지 않는다 |

지킬 것:

1. 조각은 `parts.field` 또는 `parts.keeper` + `parts.hair[look.hair]` + `parts.beard[look.beard]` + (있으면) `parts.headband`. **머리 조각은 꼭 하나를 쓴다.** 빡빡머리도 1번 조각이다. 정수리의 살은 어느 조각에나 가려지므로 잘라 두었고, 조각이 없으면 구멍이 보인다.
2. 몸 너비는 `build` < 1 이면 `slim` = (1 − build) / 0.14, > 1 이면 `big` = (build − 1) / 0.22. 위치와 법선을 함께 섞고 법선은 다시 길이 1 로 만든다. CPU 에서 한 번 섞어 메시 하나로 합치면 그리기 호출이 1(+ 외곽선 1)이다. 셰이프 키를 켠 채로 두면 조각마다 호출이 든다.
3. 정점 색 `COLOR_0` 은 옷 주름과 턱 밑의 그늘이다. 재질에 `vertexColors: true` 가 있어야 한다. 텍스처는 `canvasTexture`(flipY 없음)라서 JSON 의 px 자리에 그대로 그린다.
4. `mirrored: true` 인 칸은 좌우 몸이 나눠 쓴다. 글자와 숫자는 `areas` 의 자리(앞판 · 뒤판)에만 그린다.
5. 골키퍼의 긴 소매는 `arm` 칸을 옷 색으로 칠한 `gk_sleeves`, 장갑은 `glove` 칸의 `gk_gloves` 다.
6. 짧은 수염은 입 둘레의 `face` 칸에도 머리 색을 옅게 깔아야 살과 이어진다(`paint.js` 의 `beard === 1`).
7. 뼈의 이름 · 차례 · 자리는 `buildPlaceholder` 와 같다. 키는 지금처럼 `Actor` 의 배율(키 / 1.8)이 맡는다.

설계와 다른 점: 8.2 의 1,600 삼각형 대신 3,500 이하(가장 무거운 선수 3,327), 8.5 의 250 KB 대신 300 KB 이하, 텍스처는 256×128 대신 512×256. 텍스처 20장이면 GPU 에서 약 14 MB(밉맵 포함)로 8.2 의 셈(2.6 MB)보다 크다.

시험: `NODE_PATH=$(npm root -g) node tools/blender/generic_view/run.mjs` → `PASS`. 그림은 `.work/generic_body` 에 나온다.
