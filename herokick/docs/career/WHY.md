# WHY: 도전 모드 코드의 까닭과 기록

도전 모드의 파일에서 옮긴 긴 주석입니다. 파일에는 첫 문장과 번호만 남아 있습니다: `(WHY 12)` 는 아래의 12번입니다. 옮긴 글은 그때 한 글자도 고치지 않았고, 시험판 10.0 이 고쳐 보낸 줄(3 · 13 · 78 · 79번)만 그 판의 말로 바꾸었습니다. 주석은 앱과 링크에 가지 않으므로 게임은 달라지지 않습니다(`tools/publish_tree.mjs` 의 결과가 옮기기 앞과 뒤에 글자까지 같습니다).

- 규칙을 고치면 여기의 글도 함께 고칩니다. 새 까닭은 끝에 새 번호로 더합니다. 번호는 다시 매기지 않습니다.
- 시험판 11 의 0단계가 만들었습니다(`docs/GROW_SPEC.md` 11.2).

## src/career/ability.js

### 1. 파일의 머리

````text
기술의 수와 값은 data/abilities.js, 수업과 첫 필살기의 표는 data/career/loop.js. 여기 어느 함수도 난수 흐름(state.rng)을 쓰지 않는다: 고르는 일은 모두 hash 다.

  state.me.abil = { own: { id: [단계 1 … 3, 성공한 횟수] }, wear: { shot, drib, play } 고른 기술의 id 또는 '', told: [열렸다고 알린 칸] }
  state.me.sp   = { slots: { first: 필살기 id, at: 처음 고른 시즌, turn: 그 뒤에 바꾼 시즌 }, known: { 'c_shot_curve': 쓴 횟수 } }
  state.teach   = { on 듣는 수업, n: { 수업: 센 수 }, done: [끝낸 수업], first: 아직 첫 수업인가 }      하는 일은 loop.js 에 있고, 값을 셈하는 데 쓰이는 것만 여기에 있다

  고치는 함수는 모두 새 state 를 돌려준다: { ok, code, state }.  code 'off' 이 판에 없다 | 'unknown' | 'have' | 'need' 레벨이나 경기 수가 모자람 | 'coin' | 'none' 가지지 않았다 | 'using' | 'done' 이번 시즌에는 이미 바꾸었다
  abilList(st, slot)       → [{ id, name, price, full, level, uses, state: 'worn'|'own'|'can'|'need'|'coin', need: { kind, n, v, ok }, lesson 수업 id | '' }]      price 는 수업으로 줄어든 값, full 은 정가
  slotOpen(st, slot)       → 칸이 열렸는가 ('shot' 'drib' 'play' 'sp')
  buyAbil(st, id)          산 것은 그 칸에 바로 고른다 → { …, cost }      wearAbil(st, slot, id)  id 가 '' 이면 빼 둔다
  abilDef(st)              → { abil: [[id, 단계] …] | null, hand: 같은 모양 | null }      내 선수의 def.abil, 내 팀 필드 동료의 def.abilHand
  foeAbil(st, clubId, ace) → 상대 다섯의 def.abil, 없으면 null. 내가 기술을 하나도 고르지 않았으면 모두 null: 그 경기는 기술이 없던 때와 한 틱도 다르지 않다
  foeSp(st, clubId, ace)   → 떡케이크 리그부터 상대 에이스의 { specials, spPow } | null. 이름이 정해진 선수가 있으면 그의 것이고 칸은 spSeat (TOP_SPEC 6.5)
  spChoices(st)            → [{ id, name, desc }] 셋        pickSp(st, id)        spDef(st) → { specials, spPow } | null (고르지 않았으면 맨 앞의 것을 빌려 준다)
  lessonOf · lessonNeed · lessonHave · lessonsFor · lessonKey   수업의 셈
  spMaster(st, id) → 1 … 5        spPend(st) → [종류]        buySp(st, id) · pickCry(st, n)        spChoices · pickSp 의 마지막 인자는 칸이다 (GROW_SPEC 3장)
  repairAbil(doc)          → 고쳤는가. 읽은 저장에 빠진 칸을 채운다 (제자리에서)
  _learn · _grow · _slots · _styleGift · _startLesson (제자리에서) 는 match.js · loop.js · style.js 만 부른다
````

## src/career/book.js

### 2. 파일의 머리

````text
  state.book = { best: { g, a, st, sv, rt }, big?: { last, line, lone, re }, vs: { 구단: [이김, 비김, 짐, 넣은 골, 내준 골, 마지막 경기('L1-2')] }, seasons: [{ s, tier, rank, champ, mvp, scorer, cup? 1 8강 · 2 4강 · 3 준우승 · 4 우승 }],
    cup: { w 우승, f 준우승, s 4강의 수, last 마지막 우승 시즌, raw: { m, g, a, st, sv } 컵에서 뛴 기록의 합 }, stars: [이긴 별의 구단], awards: { 상: [받은 시즌] }, top: { unbeaten, double, season: [골, 도움, 선방] } }   (TOP_SPEC 15.2. 0 인 칸은 적지 않는다)
  없어도 되는 칸이다. 뒤의 넷은 저장 버전 3 에서 생겼고, 이 판이 모르는 칸은 남긴다.
  late: true = 이미 경기를 뛴 저장에 나중에 만들어 준 책. 적혀 있지 않은 것(뺏기와 선방, 지난 시즌의 한 경기 최고)은 0 이 아니라 null(모름)이고,
  모르는 칸이 있으면 다음 한 경기가 조용히 채운다. 그 뒤로도 이 책으로는 '신기록' 을 말하지 않는다 (옛 경기가 더 나았을 수 있다): 골 · 도움 · 평점은 이번 시즌의 경기가 모두 적혀 있으니 '시즌 최고' 라 하고, 뺏기와 선방은 말하지 않는다. 채울 때 옛 기록이 말해 주는 가장 낮은 값(7경기 19골이면 한 경기 3골)보다 낮추지 않는다

  freshBook() · repairBook(doc) → 고쳤는가   새 저장 · 읽은 저장 (제자리에서. state.js 의 repair 가 다른 칸들과 함께 부른다). 칸이 없으면 저장에 이미 적혀 있는 것(지난 시즌의 순위, 이번 시즌에 뛴 경기)만 채우고, 나머지는 0 에서 시작한다
  bookMatch(doc, summary, foe, cup) → 이번에 넘은 최고 ['g', 'rt', …] (late 인 책에서는 이번 시즌의 최고)      뛴 경기마다 한 번 (제자리에서. match.js 의 finish, season.log 에 그 경기를 적은 뒤). foe = 상대 구단의 id. summary 가 없으면 기권: 0 대 3 으로 진 경기로 센다. 뛰지 않고 어림으로 마친 라운드는 부르지 않는다. cup = { res: 'W2-1g', rate } 는 컵 경기: 결과와 평점을 season.results · log 대신 여기서 읽는다
  bookSeason(doc)                    시즌을 닫을 때 한 번 (제자리에서. transfer.js 의 _closeSeason, season.end 를 적은 뒤)
  bookOf(doc) → 읽는 모습 | null      { best, seasons, games 센 경기 수, whole 뛴 경기를 모두 아는가 (옛 저장은 지난 시즌의 상대를 모른다), vs(구단) → { w, d, l, gf, ga, last: { res, gf, ga } } | null, late 옛 경기를 다 알지는 못하는 책인가, won · lost: 가장 많이 이긴 · 진 상대 { club, n } | null, awards: { champ, mvp, scorer } }
````

### 3. `export const SCENES = [['last', 't.g.last'], ['line', 'line'], ['lone', 'sv.lone'], ['re',`

````text
기억에 남는 장면 [칸, 셈의 이름(counter.js)]: 드물고 큰 것부터. 우리 팀이 마지막 공격에서 넣은 골 last · 내가 골라인에서 걷어낸 공 line · 내가 막은 1대1 lone · 내가 다시 차 넣은 튀어나온 공 re.
book.big 은 처음 해낸 날에 생긴다. 이번 시즌의 것은 season.big 에 같은 모양으로 적는다 (시즌이 끝날 때의 기사가 읽는다).
  bigOf(doc) → { last, line, lone, re } | null      storyOf(mis) → { key, n } | null 오늘의 장면 하나: 경기 기록의 아래 한 줄      sceneOf(season) → [news_text.js 의 SCENE 의 열쇠, 수, 상의 id] | null 기사가 떠올릴 그 시즌의 것 하나: 마친 시즌은 우승과 상이 먼저다. 세는 장면은 두 번부터
/
````

## src/career/counter.js

### 4. 파일의 머리

````text
sim 은 손대지 않는다: sim.step 뒤마다 그 틱의 사건(match.events)을 읽기만 한다. 난수 · 시계 · 화면을 쓰지 않으므로 같은 경기면 같은 수가 나온다.

  newCounter({ slot, half, star })   slot 내 선수의 칸(= 번호 0 … 4), half 반 길이(초), star 상대 에이스의 번호 또는 -1. 경기를 다시 시작하면 새로 만든다
  feed(c, match)                     sim.step 바로 뒤에 한 번. 같은 틱을 두 번 넣어도 한 번만 센다
  countsAt(c)                        지금까지의 수 (요약에 mis 로 붙는 값). 아래 KEYS 의 칸이 늘 모두 있다
  abAt(c)                            성공한 기술의 수 { ab_phantom: 2, … } (요약에 ab 로 붙는 값, SHOP_SPEC 4.8 · 8.5). 내 선수와 사람이 조종한 동료의 것을 함께 센다. 쓴 것이 없으면 {}
  spByAt(c)                          같은 것을 종류마다 { shot, dribble, defense, save } (요약의 spBy, GROW_SPEC 3.4)
  spAt(c)                            내 선수가 필살기를 쓴 횟수 (요약에 sp 로 붙는 값: 첫 필살기의 단계가 이 수로 오른다, SHOP_SPEC 4.10)
  liveOf(c, 칸)                     이어진 패스(t.run · p.run)가 지금 몇 번째인가: 공을 잃으면 0 이다. 수(countsAt)에는 가장 길게 이은 것이 남는다. 다른 칸이면 null
  countsFrom(summary, slot)          센 것이 없는 요약(결과 모델 · 옛 기록)에서 알 수 있는 칸만. 나머지는 0

세는 말: 앞 글자 없음 = 내 선수, t. = 우리 팀, o. = 상대 팀.
  골의 종류는 sim 의 골 기록(core.goals)과 같다. 자책골은 누구의 골도 아니고, 남의 몸에 맞고 들어간 공은 마지막에 닿은 사람의 골이다.
  kd(내 선수가 넘어뜨림)는 태클과 몸싸움만이다: 필살기 하나가 여럿을 날려 '넘어뜨리기' 를 한 번에 끝내지 않게 (시험판 8). 모자(cap)와 우리 팀의 수(t.kd · t.cap)는 필살기도 센다.
  골든골(period 3)은 전반도 후반도 아니다: 후반과 '막판' 의 칸은 오르지 않는다 (TOP_SPEC 12.3)
  패스는 동료가 받은 것만 센다(p.try 만 찬 것 모두). 크로스는 동료가 받거나 바로 슛으로 이은 것.
  골문 앞과 막판의 장면(POLISH_SPEC 2장 · 3장): line 골라인에서 걷어냄 · sv.lone 1대1을 막음 · sv.twice 연속 선방 · g.re 튀어나온 공을 다시 차 넣음 · t.g.last / o.g.last 시계가 0 이 된 뒤의 골 (.h1 = 그 가운데 전반의 것).
  near 와 near.<까닭> 만은 내 선수가 아니라 사람의 손을 센다: 사람이 조종해 찬 슛이 까닭 있게 골대에 맞거나 아깝게 빗나간 수. 코치의 한마디(ui/coach.js)가 읽는다.
````

## src/career/cup.js

### 5. 파일의 머리

````text
숫자는 season_balance.js 의 SB.cup(규칙)과 foe_balance.js 의 FB.cup(상대의 세기)에 있다. 난수는 hashRng 만 쓴다: 저장의 난수 흐름은 한 번도 더 뽑지 않는다.
부르는 차례(16.2): season · quest · gen 은 이 파일을 부르지 않는다. 이 파일은 그 셋과 quicksim 을 부르고, transfer · match · state · news 가 이 파일을 부른다.

  season.cup = null | { id: 'kr_cup', field: 구단 여덟(0번은 내 구단), due: [끝난 라운드 셋], at: 다음 단계 0 … 3, tries, res: 골 수 14개까지, win: 이긴 자리 7개까지, my: ['W2-1' | 'L0-1g' | 'W1-1j'], sp: 오늘의 스페셜 | '', end: null | 'win' | 'out' | 'rest', coin }
    8강 넷의 자리 0–1 2–3 4–5 6–7, 4강 둘, 결승 하나. win 은 그 차례로 이긴 구단의 자리(0 … 7)다: win[0 … 3] 8강 · win[4 … 5] 4강 · win[6] 결승. 내 경기는 언제나 단계마다 첫 경기다
````

## src/career/gear.js

### 6. 파일의 머리

````text
물건과 값은 data/career/gear.js, 무엇이 이번 판에 나오는지는 data/career/loop.js 의 SHIP. 꾸밈은 모습만 바꾼다: sim 은 def.gear 를 읽지 않고, 여기 어느 함수도 난수 흐름(state.rng)을 쓰지 않는다.

  state.gear = { own, wear, seen, fresh, open, want, sets, gift, first, n, last }
    own    가진 물건의 id (산 차례). 이 판이 모르는 id 도 지우지 않는다: 보이지만 않는다      wear  자리 → id, '' 이면 비어 있음
    seen   상대가 걸친 것을 경기에서 본 것      open  열렸다고 이미 알린 것
    fresh  새로 열렸거나 받았고 아직 보지 않은 것: 물건과 기술의 id, 새로 열린 기술 칸은 'slot.drib' 처럼 적는다 (상점의 '새로' 표시는 이 목록 하나로 센다. 스타일만 state.style.fresh)
    want   상점 전체의 목표 하나(물건이나 기술의 id). 스타일이 목표면 비어 있고 state.style.want 에 있다: 읽을 때는 wantAll
    unasked 옛 판이 저절로 적어 둔 스타일 목표. style.want 가 이것과 같으면 목표가 없는 것으로 본다. 목표를 고르면 비운다
    sets   상을 이미 받은 세트      gift  결과 화면에서 하나씩 알릴 선물      first  첫 모자를 골랐는가
    n      커리어를 통틀어 센 수 (7.4: 칭호와 선물이 함께 쓴다)      last  지난 다섯 경기의 [코인, { 센 칸: 수 }] (가장 가까운 목표가 남은 경기 수를 어림한다)

  고치는 함수는 모두 새 state 를 돌려준다: { ok, code, state }.  code 'off' 이 판에 없다 | 'unknown' | 'have' | 'need' 조건이 모자람 | 'coin' | 'gift' 파는 것이 아니다 | 'none' 가지지 않았다 | 'using' | 'place' 붙일 수 없는 자리
  goodsList(st, slot)      → [{ id, name, desc, brand, price 낼 값, full 정가, state: 'worn'|'own'|'can'|'need'|'coin'|'gift', need: { kind, n, v, ok } | null, gift: [{ key, n, v }] | null, fresh, seen, at 걸친 자리들 }]
  buyGear(st, id, cut, at)  산 것은 바로 걸친다. cut = 쓸 이용권의 자리(style.js priceOf 의 at). 없으면 가장 많이 깎이는 것, -1 이나 false 면 쓰지 않는다 → { …, cost, set: 이번에 모은 세트 }
  wearGear(st, id, at) · offGear(st, at)      문신은 at 'tR' 'tL' 'tG' 'tN' 가운데 물건이 허락하는 자리. 한 번 산 문신은 여러 자리에 함께 붙일 수 있다
  wantAny · sawAny(st, id)  물건 · 기술 · 스타일의 id 를 모두 받는다      pickFirst(st, id)  첫 손님의 모자
  setsOf(st)               → [{ id, brand, kind: 's'|'l', items, have, need, coin, paid }]
  gearDef(st)              → 선수 정의의 gear 칸(비어 있지 않은 자리만) | null
  foeGear(st, clubId, ace) → 상대 다섯의 gear 칸, 없으면 null. hash('gear', 씨앗, 시즌, 구단) 만으로 고른다. ace = 에이스의 칸(없으면 여기서 찾는다)
  owned(st, id)            → 물건 · 기술 · 신발 색(번호)을 가졌는가 (상을 줄 때도 이 하나로 본다)
  countOwn(st)             → [가진 수, 모두]          wantAll(st) → 상점 전체의 목표 id 하나 | ''
  repairGear(doc)          → 고쳤는가. 읽은 저장에 빠진 칸을 채운다 (제자리에서)
  _giveGear · _gifts · _sets · _wares · _tally · _champ (제자리에서) 는 match.js · quest.js · loop.js · style.js 만 부른다
````

## src/career/loop.js

### 7. 파일의 머리

````text
표와 글자는 data/career/loop.js. 수업의 필요한 수처럼 기술의 값에도 쓰이는 셈은 ability.js 에 있다. 난수 흐름(state.rng)은 쓰지 않는다.

  state.spon  = { id 상표 | '', since 계약한 시즌, got 첫 계약의 선물을 받았는가 }
  state.teach = { on 듣는 수업 | '', n: { 수업: 센 수 (공 몰기는 초) }, done: [끝낸 수업], first: 다음에 끝낼 것이 첫 수업인가 }

  고치는 함수는 모두 새 state 를 돌려준다: { ok, code, state }.  code 'off' 이 판에 없다 | 'unknown' | 'need' 레벨이 모자람 | 'have' 이미 배웠다 | 'using'
  sponList(st)                      → 내 포지션에 제안하는 상표들 [{ id, gift, key, coin 한 번, half 반을 골 없이, play 걸치고 뛴 값, cap, txt 글 열쇠, pre 경기 앞의 글 열쇠, on }]. 레벨 3 앞에는 []
  signSpon(st, id)                  → { …, gift 받은 물건 | '', coin 대신 받은 코인, set }
  sponRate(id, role, W)             → { key, coin, half, play, cap, txt, pre } | null       경기 화면이 "후원금 +11" 을 띄울 때도 이 수를 쓴다
  sponPay(ctx, mis, role, W)        → { coin, parts: [[까닭, 코인] …] }      ctx 는 킥오프 때 적은 경기 맥락이다. 저장을 보지 않는다
  lessonList(st)                    → [{ id, abil, a 센 수, b 필요한 수, done, best }]        lessonNow(st) → { id, a, b } | null        setLesson(st, id)
  nearest(st, report)               → { key, vars } | null           titleOf(st) → 글 열쇠 | null
  repairTeach · repairSpon · repairCall(doc) → 고쳤는가 (제자리에서)
  _teach (제자리에서) 는 match.js 만 부른다
````

## src/career/match.js

### 8. 파일의 머리

````text
  preview(state)                 경기 전 화면에 쓸 것 (상대 · 다섯 칸 · 막대 · 미션 셋 · 스페셜 · 구장 이름 · 구경꾼). 컵의 날에는 cup 칸, 컵케이크부터는 stage 칸(하늘 · 날씨 · 북)이 더 있다 (TOP_SPEC 16.2 S-2)
  setMission(state, i)           미션 고르기 (바꾸기는 quest.js 의 swapMission)
  kickoff(state, opts)           → { state, intent }   season.tries 를 1 올린다. 새 state 를 저장한 뒤 intent 를 연다 (13.4 의 8)
  applySummary(state, summary, ctx) → { ok, state, report }   ctx = intent.context.career
  applyForfeit(state, ctx)       → 같은 모양 (0 대 3)
  skipOf(state) · skipRound(state)   결과만 보기 (TOP_SPEC 4장): { left, why } · { ok, why, state, report }
  finishEarly(state)             → { ok, state, report }   초대장(season.js 의 callOf)을 받고 바로 간다: 남은 라운드를 어림 결과로 마치고 시즌을 닫는다

내 팀은 언제나 sim 의 0번 팀(왼쪽)이다. 일정의 홈 · 원정은 context.career.home 에만 있다.
요약은 지금의 summarize(match)(8.7절)를 그대로 받는다. S-14 의 goals[] 와 rec.spWins 는 있으면 쓰고 없으면 0 으로 센다.
내 차림과 기술, 상대의 것은 preview 의 선수단에 이미 실려 있다 (equip). 하나도 없으면 정의에 칸이 생기지 않고, 그 경기는 그것들이 없던 판과 한 틱도 다르지 않다.
후원 · 수업 · 기술은 저장이 아니라 킥오프 때 적은 맥락(ctx)으로 셈한다. 경기 뒤의 차례는 docs/SHOP_SPEC.md 8.5. 기술의 성공은 summary.ab = { id: 수 } 로 온다 (counter.js).
미션을 세는 수는 summary.mis (counter.js 의 countsAt): 경기 화면이 붙여 준다. 없으면 기록과 골 목록에서 아는 만큼만 센다 (countsFrom).
````

### 9. `export function kickoff(state, opts = {}) {`

````text
킥오프: tries 를 올린 새 state 와 경기 의도. opts = { device, cutin, autoSwitch, ball, intro, controlScheme } (설정에서 온 값, 없으면 뺀다)
opts.plain = 써 보기와 훈련이 빌려 쓰는 길 (TOP_SPEC 16.1): 컵의 날이어도 리그의 연습 설정을 내고 aiMix · stylePow · golden 을 넣지 않는다.
options 와 context 에는 값이 있을 때만 칸을 적는다: T0 ~ T3 의 리그 경기의 설정은 시험판 9 와 글자까지 같다.
config.lineup 에는 선수 정의 객체가 들어 있다 (S-1). options.mySlot = 내 선수의 칸: 킥오프를 내 선수로 시작한다. 조종을 붙들어 두는 lockSlot(S-11)은 CA2 의 일이다.
/
````

## src/career/missions.js

### 10. 파일의 머리

````text
  offerMissions({ seed, season, round, role, tier, past, off, on, weak })  이번 라운드의 셋 [쉬움, 보통, 도전]. 난수 흐름을 쓰지 않는다: 같은 값이면 늘 같은 셋. on = 이어지고 있는 스페셜의 줄: 같은 일을 시키지 않는다
  swapFor(ids, i, { seed, season, round, role, tier, past, off })  i 번째 칸을 바꿀 미션 하나 | null
  isMine(미션 줄)                  내 선수가 하는 일이 들어 있는가 (아니면 팀의 결과로만 정해진다)
  okMissions(ids, role) · levelOf(id, role) · isHard(id, role)
  missionInfo(id, role, half)      화면에 보일 것 → { id, key 긴 말, short 짧은 말, how 하는 법 | null, n, level, hard, show, run 이어진 패스의 칸 | null, star 상대 에이스를 말하는 미션인가 }
  statusOf(goal, view)             세는 값으로 본 지금 → { have, need, hold, state }      goal = goalOf(미션 줄, 포지션, 반 길이) — 스페셜(quest.js)도 같은 것을 쓴다
  judgeMission(id, view)           경기가 끝난 뒤 → { id, done, have, need }

past = 지난 라운드들의 셋(뒤가 바로 앞 라운드), off = 바꿔서 버린 [id, 몇 라운드 전]. 뽑힌 셋은 저장에 적히므로(match.js) 다시 열어도 그대로다.
````

## src/career/names.js

### 11. 파일의 머리

````text
  romanize(ko) → 'HANGYEOL'            backName(name) → 등 이름 제안(로마자 대문자 10자 이하)
  checkName(text) · checkBackName(text) → { ok, code, soft, name }   글자는 text_career.js 의 name.err.<code>
  genName(r, opts) → { name, nameEn, tries }                         회피 목록에 걸리면 다시 뽑는다
  inAvoid(text)                        블룸 필터 (avoid_hash.js, 평문은 저장소에 없다. tools/career/build_avoid.mjs)
````

## src/career/news.js

### 12. 파일의 머리

````text
기사는 값으로 저장한다: { fmt, kind, tpl, body, paper, side, s, issue(없어도 되는 칸), slots }. 글자는 renderArticle 이 news_text.js 의 틀로 그때그때 만든다.
slots 에는 구단 id 를 넣는다 — 편집으로 구단 이름이 바뀌면 옛 기사에도 새 이름이 보인다(의도한 것).
큰 무대의 칸 넷은 없어도 된다 (TOP_SPEC 10.4): foe 상대 구단 · foeL 그날의 상대 단계 · award 상의 id · say 회견장의 대답 0 … 2. 모르는 값이면 기사를 버리지 않고 그 칸만 쓰지 않는다.
맨 아래의 lineOf 는 구단 화면의 오늘의 한 줄이다: 저장하지 않고, 순위표와 기록에서 그때그때 다시 만든다.
````

### 13. `export function _makeArticle(state, kind, { from = null, stat = null, climb = false, sp = `

````text
기사 하나를 뽑는다 (news 흐름). state.club 은 이미 새 구단이어야 한다.
@param {'join'|'up'|'stay'|'champ'|'special'|'cupwin'|'double'|'award'|'upset'|'starcatch'|'cupfinal'} kind @param {{ from: string|null, stat: [string, number, number] | null }} info stat = [통계 열쇠, 경기 수, 횟수], climb = 윗단계로 옮겼다, sp = 해낸 스페셜 미션의 id, scene = 그 시즌의 장면 [이름, 수, 상의 id] (book.js 의 sceneOf), tally = 지난 시즌의 기록 (서명의 기사에만)
  foe 상대 구단 · foeL 그 구단의 단계 0 … 5 · award 받은 상의 id(wordplay.js): 컵과 시상식의 기사(TOP_SPEC 10장)에만. slots 에 그대로 적는다 (S-18)
  cup 컵의 날의 스페셜 기사다: 저장된 흐름을 뽑지 않는다
  시즌 상의 기사는 stat 을 주지 않아도 이번 시즌의 기록에서 그 상에 맞는 수를 고른다: 새 시즌을 열기 전에 불러야 한다
@returns 만든 기사 | null 이 신문에 그 갈래의 틀이 없다: 흐름도 뽑지 않고 아무것도 적지 않는다
/
````

## src/career/quest.js

### 14. 파일의 머리

````text
  state.quest = { past, off, next, on, seen, coupons, tally }      시즌과 이적을 넘어 이어진다. 시험판 6 까지의 저장에는 없다: state.js 의 repair 가 채운다
    past     지난 라운드들의 미션 셋 [[쉬움, 보통, 도전] …] 뒤가 가장 가까운 것, 넷까지        off  바꿔서 버린 [id, 라운드]
    next     다음 스페셜이 나올 라운드 (커리어를 통틀어 센 번호: clockOf)
    on       지금 걸린 스페셜 { id, from 시작한 라운드, step 지나온 경기 수, sum 모은 수 } | null
    seen     나온 스페셜의 id (뒤가 최근)        coupons  스타일 상점 이용권 [{ off: 50 | 100, max 이 값까지의 물건 }]        tally  [나온 수, 해낸 수]
  season.missions = { match, pick, swap, season }     swap = 이번 라운드에 바꾼 칸 | null

  freshQuest() · repairQuest(doc) → 고쳤는가 · renewOffer(doc) 시험판 6 까지의 저장에 새 셋을 바로
  _openRound(s)          이번 라운드의 셋과 스페셜을 정한다 (제자리에서). 정한 것은 저장되므로 껐다 켜도 같다
  _dropDaySpecial(s)     남은 라운드를 뛰지 않고 시즌을 마칠 때, 그날의 스페셜을 거둔다
  _turnRound(s, special)  방금 끝난 라운드의 셋을 past 에 적고 다음 라운드를 연다
  swapMission(st, i)     → { ok, code, state }     한 라운드에 한 번
  specialInfo(st, half) · specialLine(on, role, half) · specialStatus(on, view)        화면에 보일 것
  _judgeSpecial(s, mis, k, half) → report.special | null     상을 준다 (경기를 넣을 때 · 포기할 때 한 번)

난수 흐름(state.rng)은 쓰지 않는다: 씨앗 + 라운드 번호의 hash 로만 정한다. 상은 경기 결과와 함께 한 번에 들어가고, 못 해도 잃는 것은 없다.
````

## src/career/season.js

### 15. 파일의 머리

````text
이름이 _ 로 시작하는 함수는 주어진 state 를 고친다(career 안에서만 쓴다). 나머지는 읽기만 한다.

  season.round   마친 라운드 수 (0 … n)          season.tables[리그] = [[승, 무, 패, 득, 실] …]  leagues[리그].clubs 의 차례
  season.scores[리그] = [홈 골, 원정 골, …]      일정(fixtures.js)의 차례로 이어 붙인 결과. 맞대결과 결과 목록에 쓴다
  state.call = { tier, from } | null          윗리그의 초대장 (callOf). from = 받은 시즌. 새 리그가 열리기 전에 이미 조건을 채운 저장이 받는다 (transfer.js 의 _inviteNow)
````

### 16. `export function awardsOf(state) {`

````text
시즌 상 일곱을 저마다 누가 받는가, AWARDS(season_balance.js)의 차례로 → [{ id, me 내가 받는가, name 받는 선수, club 구단 id, n 견준 수(골 · 도움 · 실점) | null }] | [] 상이 없는 리그 (S-24, TOP_SPEC 5.3)
시즌을 닫을 때 me 인 것의 id 가 season.end.awards 에 적힌다. 시상식은 받지 못한 상의 주인을 여기서 읽는다. 저장하지 않는다. 시즌 도중에는 지금까지의 순위이고, 첫 라운드 앞에는 []
뛴 라운드가 지나온 라운드의 3분의 2(SB.award.play)에 못 미치면 받지 못한다. 발놀림도르(best_player)만은 지금의 isSeasonMvp 그대로다
/
````

## src/career/state.js

### 17. 파일의 머리

````text
문서는 평범한 JSON 객체다. 쓰고 읽는 일과 rev · updatedAt · sum 은 store.js 의 몫이다(여기는 0 · 0 · '' 로 둔다).

  defaultDraft() · presetDraft(id) · randomDraft(seed)      만들기 화면의 초안
  checkDraft(draft)   → { ok, errors: [{ step, code }] }
  createCareer(draft, seed, now) → state (아직 구단이 없다. transfer.js 의 joinClub 으로 들어간다). now = 만든 때(밀리초): 이 뒤에 딴 연습 메달만 센다 (loop.js 의 settleMedals)
  validateCareer(doc) → { ok, errors }     migrate(doc) → { ok, doc, from, code, fixed 고친 칸, opened 이번에 새로 열린 리그, note 컵의 알림 'cup' | 'cup.next' | null }
저장 칸 요약(profile.slots)은 core/store_migrate.js 의 slotSummary 가 문서에서 만든다
````

## src/career/style.js

### 18. 파일의 머리

````text
물건과 값은 data/career/styles.js. 스타일은 보이는 동작만 바꾼다: sim 은 def.style 을 읽지 않고, 여기 어느 함수도 난수 흐름(state.rng)을 쓰지 않는다.

  state.style = { own, wear: { cele: [셋], shot, drib }, seen, fresh, open, want, n: { st, sv, air, mis, hat, champ } }
    own    산 것과 받은 것 (처음부터 가진 다섯은 적지 않는다)      seen  경기에서 본 것        fresh  새로 열렸고 아직 보지 않은 것
    open   열렸다고 이미 알린 것      want  목표 하나 ('' 이면 없음. 처음에는 없다: 고른 적 없는 목표를 값이 모였다고 알리지 않는다)      n  닫힌 시즌까지의 공 뺏기 · 선방, 나머지는 통산

  freshStyle() · repairStyle(doc) → 고쳤는가          새 저장 · 읽은 저장 (제자리에서)
  ownsStyle · deedOf · playedOf · needOf · isOpen · priceOf · canBuy → { ok, code, miss }      code 'unknown' | 'have' | 'need' | 'coin'
  buyStyle(st, id, slot) · wearStyle(st, id, slot) · wantStyle(st, id) · sawStyle(st, id) → { ok, code, state }      st 는 바꾸지 않는다
  noteSeason(st, champ, raw) · noteMatch(st, report, summary) · giveGifts(st) → 받은 id 들      match.js · transfer.js 가 부른다 (제자리에서)
  styleDefOf(st) · starsOf(st) · dressSquads(st, mine, opp, oppId)      경기에 넣는 선수 정의의 style 칸
````

## src/career/transfer.js

### 19. `function recommend(state, offers, rank) {`

````text
추천 줄 (6.3): 바로 위의 리그(초대장이 있으면 초대한 리그)의 제안 가운데 수당이 가장 큰 것. 그런 제안이 없고 우리 팀이 올라가면 그 팀과 함께, 그것도 없으면 이 리그의 줄.
  두 단계 위의 제안은 저절로 골라지지 않는다: 새 리그를 모르고 건너뛰지 않게, 스스로 고르는 용감한 길로 둔다
  떡케이크(LOW.tier)부터는 끝에서 둘째(LOW.last) 안으로 마쳤으면 위의 제안이 있어도 이 리그의 줄이다: 위에서는 더 크게 진다. 초대장은 그보다 먼저다
/
````

### 20. `export function _inviteNow(d, opened) {`

````text
이미 조건을 보여 준 저장은 한 시즌을 더 기다리지 않는다 (제자리에서) → 초대장이나 제안을 주었는가. opened = 이번에 새로 열린 리그들: 바로 위의 리그가 새로 열렸을 때만이다
  보여 준 것: 인기도가 넉넉하고, 이 리그에서 우승했거나 문턱을 넘을 만한 시즌을 보냈거나, 이번 시즌의 평판이 지금 이미 문턱을 넘었다
  시즌 도중이면 초대장(state.call)을 준다. 시즌이 끝난 화면이면 제안만 다시 뽑는다: 상금 · 인기도 · 기록은 이미 들어 있으므로 건드리지 않는다
/
````

## src/data/career/career_balance.js

### 21. 파일의 머리

````text
src/career/** 에는 숫자를 적지 않는다. 고칠 일이 있으면 이 파일만 고치고 tools/career/econ_sim.mjs · career_bot.mjs 를 다시 돌린다.
칸 이름은 16.5 의 이름 그대로다.
````

### 22. `scale: { soft: true, softBase: 2, softMul: 0.08, by: { shot: [4.2, 0.058], pass: [4.2, 0.0`

````text
15.4 S-15 '눌러 쓰는 눈금' s = 2 + 0.08a. by = 따로 쓰는 눈금 [바탕, 기울기]: 슛과 패스는 낮은 능력치를 더 끌어올린다(능력치 30 에서 +1.5, 99 에서는 거의 같다) —
그래야 동네 경기에서도 골이 난다. PLAY3 의 sim 으로 잰 값(2026-12-23, tools/career/measure_matches.mjs --n 112 --from 20, 포지션 FW · GK): 한 판 슛이 영웅 경기(8.45)의
67% → 78%, 유효 슛이 영웅 경기(8.03)의 60% → 73%, 한 판 골 1.75 → 2.29. 내 선수에게도 같은 눈금이다. sim 이 바뀌면 다시 잰다.
````

### 23. `meScale: { from: 30, full: 60, top: 99, by: { speed: 1.8, power: 1.8, shot: 1.4, pass: 1.4`

````text
내 선수만 받는 덤 (M3 '크면 이긴다'): 접은 능력치가 from 이면 0, full 에서 가장 크고(by 의 값), 그 위로는 top 까지 다시 0 으로 줄어 99 는 누구에게나 같다.
포인트 하나의 값이 낮은 무대에서 거의 두 배가 되어 달리기 · 슛이 눈에 띄게 달라진다. 뒷 무대(CA4)를 만들 때 다시 본다.
````

### 24. `ace: { from: 0, full: 16, by: { speed: 2.2, shot: 1, pass: 1, tech: 1, defense: 1, power: `

````text
에이스 효과 (M3): 내 종합 능력이 그 리그의 가운데보다 높은 만큼(from 에서 0, full 에서 by 의 값) 동료 넷도 잘 뛴다. 다섯이 하는 경기라 내 선수 하나의 능력치만으로는 승률이 움직이지 않았다
(보통 사람 대신, 권역 168판씩: 포인트를 쓴 선수 90%, 하나도 안 쓴 선수 89%)
````

### 25. `tune: [`

````text
단계마다의 보정: tune[단계][포지션] = [평점 바탕에 더하기, 기여에 곱하기]. 능력치가 낮은 리그에서도 포지션 넷이 고르게. 값은 tools/career/real_sim.mjs --merge … --fit (HOOKUP.md '다시 재기'). 없는 단계는 [0, 1]
````

### 26. `quest: { first: [1, 2, 3], gap: [2, 3, 4], day: 2, fresh: 8, keep: 12, again: 3, step: 0.4`

````text
6.5 스페셜 미션 (career/quest.js). first 새 커리어에서 처음 나오는 라운드(0부터) · gap 끝난 뒤 쉬는 라운드 수 · day 맞수전이나 마지막 라운드가 닿을 때 그날을 고르는 무게 ·
fresh 이만큼은 같은 것이 돌아오지 않는다 · keep 적어 두는 수 · again 이미 가진 축구화 대신 주는 코인(수당의 배수) · step 이어지는 스페셜을 한 경기 해낼 때의 코인(수당의 배수) · coupons 갖고 있을 수 있는 이용권
````

## src/data/career/club_style.js

### 27. 파일의 머리

````text
색깔 = 컴퓨터가 모는 상대 팀의 버릇: press 들이대기 · counter 잠그고 역습 · short 짧은 패스 · long 먼 슛 · body 몸싸움 · trick 재주꾼 (enums.js 의 FOE_STYLES).
숫자는 sim 의 것(balance_ai.js)이고 여기는 짝만 있다. 경기 앞의 한 줄은 text_screens.js 의 'career.foe.<색깔>'. 한 리그 안에 같은 색깔은 둘까지다.
동네와 권역의 구단은 색깔이 없다: 첫 두 무대는 지금 그대로다. 표에 없는 구단은 null 이고, 경기 설정에 options.foeStyle 을 넣지 않는 것과 같다.
````

## src/data/career/clubs_top.js

### 28. 파일의 머리

````text
순수한 자료와 작은 함수뿐이다. 이름은 tools/career/wordplay_check.mjs 가 함께 본다(shown 에 더한다). 저장에는 구단의 id 만 있으므로 여기의 글은 언제 고쳐도 된다.
  ground 구장의 이름 · sky 홈 경기의 하늘 day 낮, dusk 노을, lit 조명을 켠 저녁 · fans [서포터스의 이름, 그 사람들의 한 줄]
  beat 북의 장단(audio/stands_table.js 의 BEATS) · call 가장 먼저 부르는 구호(1 … 6) · horn 골과 킥오프에 나팔이 나는 몫 0 … 1
  lore 구단의 이야기 셋: 제안 카드 · 서명 · 첫 만남에서 하나씩 · style 색깔 (club_style.js 에 옮긴다)
  star: 케이크에서는 '별', 컵케이크에서는 '간판 선수'. null 이면 별이 없는 구단(내가 가면 내가 별이다). tip 은 막는 법의 갈래(없으면 자리가 정한다)
  star { name, call, back, role, no, h, body, abil: [기술 둘], sp 필살기, line 경기 앞의 한 줄 }. id 가 있으면 wordplay.js 의 별이고 이름 · 키 · 덩치 · 번호는 그 표의 것이다
````

## src/data/career/gear.js

### 29. 파일의 머리

````text
꾸밈은 모습만 바꾼다. src/sim 은 이 파일도 def.gear 도 읽지 않는다. 값은 게임 안의 코인이고 이 파일에만 있다 (진짜 돈 · 무작위 상자 · 기간 한정은 없다).
사고 입는 규칙은 src/career/gear.js, 그리기는 src/gfx/chars/gear.js, 무엇이 이번 판에 나오는지는 data/career/loop.js 의 SHIP 이 정한다.
상표의 이름은 wordplay.js 의 WP_BOOTS 하나뿐이다. 여기에는 농담 · 구호 · 색 · 로고만 둔다. 세는 검사는 tools/career/goods_check.mjs.

  한 줄: { id, slot, brand, name, desc, price, need, gift, parts, tri, … }
  price  코인. 0 이면 팔지 않고 해내면 받는다
  need   살 수 있는 조건 null | ['lv' 레벨 | 'pop' 인기도 | 'm' 뛴 경기, 수]  (styles.js 와 같은 뜻)
  gift   값 없이 받는 길 null | [[세는 것, 수] …]. 하나만 채우면 된다. 세는 것: 누적 수(state.gear.n)의 champ · kd · sv · g · a · st,
         'first' 상점에 처음 들어감 · 'spon' 그 상표와 첫 계약 · 'S21' 모자 사냥
  parts  assets/chars/gear.glb 의 조각 이름. 비어 있으면 질감에 칠만 한다. tri 는 더해지는 삼각형
````

### 30. ``

````text
── 상표 ──────────────────────────────────────────────────────────────────────
logo: 24×24 칸의 그림. 그리는 차례 f 채우기 · s 선(굵기 w) · n 선(굵기 .9) · p 채우기 하나 더 · cut 바탕색으로 파내기 · dot 파낸 뒤 그림 색으로 다시 채우기.
신발에는 로고 하나만 놓는다. 나란한 줄 · 휘어진 갈고리 · 초승달 꼴 · 호랑이 줄무늬는 어디에도 쓰지 않는다 (2.2)
````

### 31. ``

````text
── 물건 ──────────────────────────────────────────────────────────────────────
````

### 32. `sk('sk_half', 'boot_d', '내려 신은 양말', '양말을 발목까지 내려 신습니다.', 60, null, null, [], 0, { bare: 0.`

````text
양말. 바탕은 언제나 구단 색이 60% 이상이다. bare 위에서 이만큼은 살색 · left 왼쪽에 곱하는 색 · dots 점의 지름과 수 · flame 불꽃의 갈래 수와 높이
````

### 33. ``

````text
── 상대의 차림 (career/gear.js foeGear): hash('gear', 씨앗, 시즌, 구단) 만으로 고른다. 단계 0 … 5, 그 위는 5 와 같다 ──
ace 에이스가 걸치는 자리(배열이면 그 가운데 하나) · more 더 걸치는 사람 수 · each 그 사람의 물건 수 · brands 고르는 상표. 문신에는 상표가 없다.
동료는 유니폼만 나와 함께 입는다. 상대 에이스는 내가 쓴 모자와 같은 것을 쓰지 않는다
````

### 34. ``

````text
── 그림의 수 ─────────────────────────────────────────────────────────────────
````

### 35. ``

````text
── 글자 ──────────────────────────────────────────────────────────────────────
````

## src/data/career/leagues.js

### 36. 파일의 머리

````text
리그를 하나 더 열 때: OPEN_TIER 를 올리고 career_balance.js 의 tiers[단계] 에 opp 를 맞춘다. 옛 저장에는 season.js 의 repairLeagues 가 빠진 리그를 채워 넣는다.
구단 = 연고 도시(또는 동네) + 지어낸 별명. 실제 구단의 이름 · 별명 · 문장 · 모기업과 겹치지 않는다(10.2).
숫자(수당 · 반 길이 · 상대 AI · OVR 범위)는 career_balance.js 의 tiers[tier] 가 정본이다.
  base  리그 안의 기본 세기 0 … 1    pattern 0 민무늬 · 1 세로 줄 · 2 가로 줄 · 3 어깨띠    crest.shape 0 … 5
  dong  전단에 쓰는 동네 이름         rival   맞수 구단 id
````

## src/data/career/leagues_later.js

### 37. 파일의 머리

````text
leagues.js 가 openLeagues(OPEN_TIER) 로 열린 단계까지만 들인다(지금은 떡케이크 T2 · 핫케이크 T3). 나머지는 아직 열지 않은 리그다.
저장 검사(state.js)는 LEAGUES 의 리그를 모두 요구한다: 새로 연 리그가 없는 옛 저장에는 season.js 의 repairLeagues 가 검사 앞에서 채워 넣는다.
  구단의 온 이름은 name 한 덩이다 (leagues.js 의 두 리그는 동네 + 별명). 화면과 기사는 언제나 leagues.js 의 clubName · clubLines · clubShort 로 읽는다.
````

## src/data/career/look_paint.js

### 38. `export const BOOTS = Object.freeze(['#20242C', '#F3F5F8', '#E2353B', '#2464E8', '#FFD21E',`

````text
축구화 0 … 5: 검정 · 하양 · 빨강 · 파랑 · 노랑 · 초록 (상점). 6 금빛 · 7 민트 · 8 보라는 스페셜 미션으로만 받는다 (specials.js 의 prize.boots)
````

## src/data/career/loop.js

### 39. 파일의 머리

````text
규칙은 src/career/loop.js(후원 · 수업 · 칭호 · 가장 가까운 목표)와 src/career/ability.js(기술 · 필살기)에 있다. 기술의 수는 data/abilities.js, 물건은 data/career/gear.js.
세는 칸의 이름은 career/counter.js 의 KEYS 다. 아직 없는 칸은 NEW_KEYS 에 적어 두었다.

── 내보내는 것 (10.1) ──
꺼진 것은 화면 어디에도 흔적이 없어야 한다: 빈 칸도, 준비한다는 글도 두지 않는다. 화면 · 규칙 · 경기 맥락은 모두 이 표를 먼저 본다.
껍데기(SHELL)로만 있는 파일의 것을 켜면 tools/career/goods_check.mjs 가 막는다.
````

### 40. ``

````text
── 후원 (6.2) ────────────────────────────────────────────────────────────────
한 상표와 계약하고, 그 상표의 물건을 하나라도 걸치고 나간 경기에서 받는다. 걸쳤는지는 킥오프 때 정해 경기 맥락에 적는다. 기권한 경기에는 없다.
한 번에 받는 코인은 Math.round(배수 × W), 한 경기의 합은 상한까지. W 는 그 리그의 한 경기 수당 (CB.tiers[].W)
````

### 41. ``

````text
── 수업 (4.12) ───────────────────────────────────────────────────────────────
한 번에 하나. 모든 도전 모드 경기에서 세고 실패도 기한도 없으며, 바꾸어도 센 것은 남는다. 다 차면 그 기술을 1단계로 배운다.
  key  세는 칸      keyOf  그 포지션만 다른 칸      n  포지션 → 필요한 수 (없으면 그 포지션에게 보이지 않는다)
글은 career.teach.<id>.who · .t · .story · .g (할 일) · .win. 할 일이 포지션마다 다르면 .g.<포지션> 이 먼저다
````

### 42. ``

````text
── 상대의 기술 (4.9): 내가 기술을 하나라도 고르고 나간 경기에서만. 단계 0 … 5, 그 위는 5 와 같다 ──
ace 에이스가 하나씩 고르는 갈래(배열 안의 하나) · max 고를 수 있는 기술의 값 · level 단계 · sp 필살기도 쓰는가 · more 그 밖에 하나씩 쓰는 사람 수와 단계
````

### 43. ``

````text
── 모자 사냥 (7.2): specials.js 의 S20 바로 뒤에 들어갈 한 줄. SHIP.hunt 를 켤 때 그 표로 옮긴다 ──
지금 넣으면 스페셜을 고르는 차례가 바뀌어, 있는 저장의 앞으로의 스페셜이 달라진다
````

### 44. ``

````text
── 글자 (4.12 · 4.14 · 7.2 · 7.5 · 7.7 · 7.8) ─────────────────────────────────
단추 이름이 든 글은 둘씩 있다: .h 는 터치, .k 는 키보드와 패드 (ui/missionkit.js howText 가 고르고 {B} {C} 따위를 채운다)
````

## src/data/career/missions.js

### 45. 파일의 머리

````text
한 라운드에 셋이 나온다: 쉬움 · 보통 · 도전에서 하나씩 (고르는 법은 career/missions.js 의 offerMissions).

한 줄: { id, kind, need, at, … }
  kind  어떤 놀이인가. 한 라운드의 셋은 kind 가 서로 다르고, 앞 라운드와도 되도록 겹치지 않는다
  need  셀 것 [[칸, 횟수], …] 모두 채워야 한다. 칸은 career/counter.js 의 KEYS, 'g+a' 처럼 더할 수 있다
        횟수 자리에 '=' 를 쓰면 at 의 횟수가 들어간다
  at    포지션 → [수준 1 쉬움 | 2 보통 | 3 도전, 횟수, 1.5배 길이의 횟수]. 없는 포지션에는 나오지 않는다. 횟수는 적지 않으면 1, 셋째 칸은 scale 의 셈(올림)이 맞지 않을 때만
  most  [칸, 많아야 몇 번]: 경기가 끝나야 정해진다          win  true = 이겨야 한다
  scale true = 반 길이가 길면 횟수를 늘린다 (MISSION_SCALE)
  long  [1.5배 길이의 횟수, 2배 길이의 횟수]: scale 의 셈이 맞지 않는 줄에 적는다. need 가 없는 줄이면 most 의 한도다
  wide  긴 경기(1.5배부터)에서 덮어쓸 칸 { most, win … }: '한 골도 안 먹기' 는 오래 뛰면 어려워지기만 해서 '한 골까지만' 으로 바꾼다. 글자 열쇠는 .l · .l.s
  how   true = 하는 법 한 줄이 있다 (글자 열쇠 .h): 단추를 알아야 하는 것
  hand  true = AI 와 사람이 크게 다르게 하는 동작: 달성률을 '사람 대신' 이 뛴 판에서 잰다 (tools/career/mission_sim.mjs. 골키퍼는 사람 대신이 없어 늘 AI 로). ['MF'] 처럼 적으면 그 포지션만
  from  이 단계부터 나온다          txt  다른 줄의 글자 열쇠를 함께 쓴다
  old   true = 새로 나오지 않는다. 시험판 6 까지의 저장에 남아 있는 미션이라 id 는 영원히 안다
화면 글자는 text_missions.js 의 mission.<id> (긴 말) · .s (경기 중의 짧은 말) · .h (하는 법). 옛 미션은 text_career.js 의 mission.<id>.<포지션 또는 team>

횟수와 수준은 진짜 시뮬레이션에서 잰 달성률로 골랐다: tools/career/mission_rates.json, 만드는 법은 docs/career/HOOKUP.md.
````

### 46. `{ id: 'M01', old: true, by: { FW: ['sh', 2], MF: ['p.try', 12], DF: ['p.try', 7], GK: ['sv`

````text
── 시험판 6 까지의 미션: 새로 나오지 않지만 저장에 남은 것은 그때와 같게 끝까지 센다 ──
수준은 그때의 '도전'(M02 · M10 · M21)만 3 이다. 그때는 이어지지 않은 패스도 셌다 (p.try)
````

## src/data/career/names.js

### 47. 파일의 머리

````text
  family  [성, 등 이름의 로마자, 무게]. 무게는 흔한 정도(어림)
  given   young 젊은 선수 · senior 동네 조기축구의 형님들. 띄어쓰기로 나눈 글자 한 줄
흔한 음절로 지어 실제 선수와 겹칠 수 있다. 생성기가 회피 해시(avoid_hash.js)로 거르고 다시 뽑는다(names.js genName).
````

## src/data/career/nations.js

### 48. 파일의 머리

````text
국기 · 경기복 · 문장 · 조 편성은 CA6 의 nations48.js 가 가진다. 여기는 이름 · 대륙 · 이름 풀 id · 등급뿐이다.
등급(1 … 5)은 소집 문턱을 정하는 속 숫자다. 화면에 보이지 않는다(9.2).
나라는 능력치에 아무 영향이 없다(3.2).
````

## src/data/career/news_text.js

### 49. 파일의 머리

````text
자리: {name} {club} {city} {nick} {dong} {pos} {age} {nation} {league} {from} {stat} {no} {wage} {rank} {m}
  {aka} 구단의 별칭: 이름이 한 덩이인 구단(leagues_later.js)에만 있다. 그런 구단의 {nick} 은 짧은 이름이고 {dong} 은 도시다
  {team} 구단의 이름 뒤에 '구단' 을 붙인 것. 이름이 이미 선수단 · 비빔단 · FC 로 끝나면 이름 그대로다 (leagues.js 의 teamName)
  {scene} 그 시즌의 장면 하나 ('1대1 선방 3번'). 장면이 있던 시즌에만 뽑힌다
  스페셜 미션(kind special)에만: {who} 부탁한 사람 {title} 그 미션의 제목 {win} 그 사람의 한마디
  컵과 시상식(TOP_SPEC 10장)에만: {cup} 골이야컵 {foe} 상대 구단 {foeLeague} 그 구단의 리그 {star} 그 구단의 별 {award} 상의 이름. {ground} 구장 {fans} 서포터스는 clubs_top.js 에 있는 구단에만
  서포터스와 별의 이름에는 news.js 가 작은따옴표를 두른다: '두 팔 벌려', '나만빼고' 처럼 낱말로 된 이름이라 따옴표가 없으면 문장으로 읽힌다
조사는 {name|을} 처럼 적는다. news.js 가 받침을 보고 을/를 · 이/가 · 은/는 · 과/와 · 으로/로 를 고른다.
칸: t 글 · roles 이 포지션만 · kin 'home'(한국 선수만) 'abroad'(다른 나라 선수만) · kind 쓰는 때(없으면 join: 새 구단에 들어감)
  climb: 아랫단계에서 올라온 이적에만 · award: 그 상에만 · vs: 상대의 별이 이 포지션일 때만
  kind: join 가입 · 이적 / up 승격 · 재계약 / stay 잔류 / champ 더 오를 곳이 없는 리그의 우승 / special 스페셜 미션을 해냈다
        cupwin 컵 우승 / double 리그와 컵 / award 시즌의 상 / upset 컵에서 윗리그 구단을 이김 / starcatch 상대의 별을 막고 이김 / cupfinal 컵 준우승
저장된 기사가 차례 번호로 가리킨다: HEADLINES · BODIES · SIDES · PAPERS 는 맨 뒤에 더하기만 한다. 고치는 것은 글자뿐이다.
````

### 50. `const tie = (s) => s.replace(/(^| )([골떡등새안첫한]) (?=[가-힣])/g, '$1$2\u00a0').replace(/ ([가-힣]`

````text
큰 글씨의 제목은 두세 줄로 꺾인다. 뒷말을 꾸미는 한 글자 낱말(골 · 새 · 첫 · 한 …)이 줄 끝에, 한 글자 끝말(더)이 끝줄에 홀로 남지 않게 떨어지지 않는 빈칸으로 잇는다
````

## src/data/career/specials.js

### 51. 파일의 머리

````text
네 라운드에 한 번쯤, 고른 미션에 더해서 걸린다. 누가 부탁하고 · 사연이 있고 · 상이 크다. 못 해도 잃는 것은 없다. 언제 나오는지는 career/quest.js.

한 줄: { id, tier: [낮은 단계, 높은 단계], need · most · win · even · gap(미션 표와 같은 뜻), n, by, when, len, sum, prize, hand }
  need  [[칸, 횟수 또는 '=' (n 의 값)] …]      even  지지 않는다      gap  몇 골 차 이상 ('=' 는 n)
  by    포지션 → 위의 칸을 덮어쓸 것 + txt(글자 열쇠의 끝). by 가 있으면 거기 적힌 포지션에만 나온다
  long · wide  긴 경기의 횟수 · 긴 경기에서 덮어쓸 칸 (missions.js 와 같다. wide 의 글자는 .g.l · .s.l)
  when  'rival' 맞수전 · 'last' 시즌의 마지막 라운드 · 'home' · 'away' · 'star' 별이 있는 구단을 만나는 날에만 걸린다. 'cup' 은 골이야컵의 날의 것: 리그의 라운드에는 나오지 않는다 (cup: { up: 윗리그 구단을 만날 때만, from: 이 단계부터 }, weight 뽑힐 무게)
  foe   상대 구단의 색깔이 이것일 때만 걸린다 (club_style.js)
  len   이어지는 경기 수: 잇달아 해내야 한다. 시즌이 바뀌거나 구단을 옮겨도 이어지고, 진 경기도 할 일을 했으면 센다. 한 번 못 하면 거기서 끝
  sum   [칸, 모을 수] len 경기 안에 모은다 (한 경기를 못 해도 이어진다)
  prize coin 수당의 몇 배 · pop 인기도 · train 훈련 횟수 · coupon { off 깎는 % , max 수당의 몇 배까지의 물건 } · boots 축구화 색 (look_paint.js 의 BOOTS 6 … 8: 상점에 없다) · gear 꾸밈의 물건
  hand  true = 달성률을 '사람 대신' 으로 잰다 (missions.js 와 같다). by 안에 적으면 그 포지션만
글자는 text_missions.js 의 special.<id>.*. 표의 뒤에 더하기만 한다: 저장의 quest 가 id 로 가리킨다. 프로 여덟의 달성률은 mission_sim.mjs --pro 로 잰다.
````

### 52. `export const SPECIAL_SKIP = Object.freeze({ 0: { FW: ['S15'], DF: ['S05', 'S15', 'S16'] },`

````text
새로 내지 않는 자리: 단계 → 포지션 → id 들. 그 리그에서 너무 쉬운 것이다 (missions.js 의 MISSION_SKIP 과 같다). 저장에 이미 걸린 것은 그대로 끝까지 센다
````

## src/data/career/styles.js

### 53. 파일의 머리

````text
스타일은 보이는 동작만 바꾼다. 능력치 · 판정 · 골이 들어갈 확률은 하나도 바꾸지 않는다: src/sim 은 이 파일을 모른다.
그림에 대한 것도 여기 적지 않는다. 동작은 src/gfx/chars/stylemove.js 가 같은 id 로 찾고, 그 파일은 이 파일을 들이지 않는다.
둘이 맞는지는 tools/career/style_proof.mjs 가 본다. 값은 이 파일에만 있다 (게임 안의 코인. 진짜 돈 · 무작위 상자 · 기간 한정은 없다).

  한 줄: { id, shelf, name, desc, star, price, need, gift }
  star  동작의 주인: 이름은 wordplay.js 의 wpStar(star).name
  need  살 수 있는 조건 null | ['lv' 레벨 | 'pop' 인기도 | 'deed' 활약 | 'm' 뛴 경기, 수]
  gift  해내면 값 없이 받는 일 null | ['champ' 우승 | 'hat' 한 경기 3골 | 'air' 머리 · 발리 골 | 'mis' 경기 미션, 수]
````

## src/data/career/text_career.js

### 54. 파일의 머리

````text
화면은 도전 모드를 열 때 addText(TEXT_CAREER) 로 얹고 t('career.…') 로 읽는다(src/ui/text.js 의 규칙 그대로: {자리}, 가운뎃점 없음).
규칙 모듈이 돌려주는 코드(name.err · note · offer 의 kind …)의 글자도 모두 여기에 있다.
````

## src/data/career/text_cup.js

### 55. 파일의 머리

````text
열쇠와 자리는 굳었다: 규칙은 열쇠를 돌려주고 화면이 여기의 글을 읽는다. 타이틀이 받는 파일은 이 파일을 부르지 않는다 (ui/career.js 의 open 이 addText 로 넣는다).
{club|이} 처럼 조사가 붙는 자리가 있는 글은 t(key, vars) 만으로는 채워지지 않는다: career/news.js 의 fill(t(key), vars) 으로 채운다. 오늘의 한 줄은 화면에 놓기 전에 text.js 의 clean 을 거친다(말줄임표와 가운뎃점은 글꼴에 없다).
````

## src/data/career/text_missions.js

### 56. 파일의 머리

````text
새 미션(N..)마다 셋: mission.<id> 긴 말(경기 전 · 경기 뒤) · mission.<id>.s 짧은 말(경기 화면의 작은 줄, 열 자 안팎) · mission.<id>.h · .k 하는 법(단추를 알아야 하는 것만).
스페셜(S.. · P..)마다: special.<id>.who 부탁한 사람 · .t 제목 · .story 사연 · .g 할 일 · .s 짧은 말 · .win 해냈을 때의 말. 포지션마다 할 일이 다르면 .g.<끝> · .s.<끝>
규칙책을 읽지 않은 열 살이 알아듣는 말로 쓴다. 글꼴에 없는 글자(가운뎃점 · 화살표 · 별 · 줄표 · 말줄임표)는 쓰지 않는다. 옛 미션(M..)의 글자는 text_career.js 에 있다.
````

## src/data/career/text_screens.js

### 57. 파일의 머리

````text
text_career.js 는 규칙 쪽의 글자다. 여기는 화면을 지으며 더 필요해진 것만 있다. 쓰는 법은 같다: addText(TEXT_SCREENS) 뒤에 t('career.…').
글꼴에 없는 글자(가운뎃점 · 화살표 · 별 · 줄표 · 말줄임표)는 쓰지 않는다. tools/career/flow_proof.mjs 가 글꼴 표와 견준다.
````

## src/data/career/venues.js

### 58. 파일의 머리

````text
줄 하나 = 단계 하나. V0(학교 운동장) · V1(지역 구장) · V2(시민 운동장 보조구장)이 있다. 나머지는 이 표에 줄을 더하면 되고,
줄이 없는 단계는 resolveVenue 가 null 을 돌려줘 지금의 경기장이 그대로 나온다.
칸의 뜻은 docs/career/TABLES.md 에 있다.
좌표: 카메라는 +z 쪽 위에서 −z 를 본다. 먼 줄 z = −15, 끝줄 x = ±24. 돌림각 0 은 +z(경기장 쪽)를 본다.
````

### 59. `...NEAR_HEDGE,`

````text
카메라 쪽(+z)과 두 끝: 낮은 울타리, 길 건너 나무와 마을. 축하 · 컷인 · 다시 보기의 카메라가 어느 쪽을 봐도 빈 땅이 아니다.
울타리는 넘어다볼 만큼 낮고, 나무는 경기 카메라(z 33 m 까지)보다 뒤에 있어 경기 화면에는 들지 않는다
````

### 60. `const V2 = {`

````text
시민 운동장의 보조구장 (떡케이크 리그). 소품은 모두 앞의 두 구장의 것이다: 관중석이 먼 쪽을 끝에서 끝까지 두 단으로 채우고 두 골문 뒤에도 하나씩 선다.
늦은 오후의 낮은 햇빛, 결이 보이는 잔디(골문 앞은 흙), 광고판 여섯, 조명탑 넷. 뒤의 네 칸은 앞 단의 등 뒤에 올려 앉힌다(y): 밑은 앞 단이 가린다
````

### 61. `export function venueName(tier, club) {`

````text
구장의 이름: '상계동 학교 운동장'. 큰 구장이면 구단이 지은 이름이 먼저다(clubs_top.js). club = 구장 주인 { city, dong }. 동네가 없는 구단(실업 리그부터)이 동네 리그까지 내려오면 도시를 적는다
````

### 62. `export function soundOf(context) {`

````text
경기의 맥락 → 관중 소리 { n, loud, bed, beat, who { 이웃: [x, z] }, speaker [x, z] } | null. audio/index.js 가 load 에서 읽는다. 구장의 줄이 없으면 null (지금 소리 그대로)
````

### 63. `export function stageOf(club, { tier, round, rounds, rival, last, cup }) {`

````text
오늘 홈 구장의 하늘 · 날씨 · 북 → { sky: false 낮 | 'dusk' 노을 | 'lit' 조명을 켠 저녁, air: null | 날씨의 갈래, voice: { beat, call, horn } } | {} 핫케이크 리그까지 (S-16). career/match.js 의 preview 가 stage 칸으로 내고 kickoff 가 context.venue 에 펼쳐 넣는다
club = 홈 구단(leagues.js 의 줄) | null 중립(컵의 결승), tier = 그 구장의 리그 단계, round 0 … rounds - 1, rival 맞수전, last 마지막 라운드, cup = 컵의 단계 0 … 2 | null
맞수전 · 마지막 라운드 · 컵의 날은 언제나 조명을 켠 저녁이다. 날씨는 보이기만 한다: 열한 라운드 리그의 꽃잎 → 낙엽 → 첫눈
/
````

## src/data/career/wordplay.js

### 64. 파일의 머리

````text
이름을 바꾸려면 이 파일만 고친다. 고친 뒤에는 tools/career/wordplay_check.mjs 를 돌린다 (진짜 이름과 겹침 · 길이 · 글꼴 · 색 · 맞수).
무엇을 떠올리게 하는 이름인지는 여기에 적지 않는다 (진짜 이름의 평문은 저장소에 넣지 않는다. build_avoid.mjs 와 같은 규칙).
동네 조기축구(kr_l6)와 생활축구 권역 리그(kr_l5)는 leagues.js 의 이름 그대로다.

  trick  말장난의 갈래. 화면에는 쓰지 않고 검사가 한 갈래로 쏠리지 않았는지 본다
         food 먹을거리 · talk 입말 한마디 · word 다른 낱말로 바꿔치기 · dial 사투리 · mime 흉내말 · ball 축구말 · ab 로마자나 외국말로 읽기 · mix 두 낱말 겹치기
````

### 65. ``

````text
── 리그 14 ───────────────────────────────────────────────────────────────────
  place  무대를 알려 주는 평이한 말. 이름만으로 어느 단계인지 모르는 화면에서 곁에 적는다
````

### 66. ``

````text
── 구단 120 ──────────────────────────────────────────────────────────────────
칸의 뜻은 docs/career/TABLES.md 에 있다.
````

### 67. ``

````text
── 별 같은 선수 36 ────────────────────────────────────────────────────────────
살빛 · 머리 · 얼굴은 적지 않는다. 생성기가 나라와 id 의 씨앗으로 고르는 평범한 얼굴을 쓴다 (누구의 얼굴도 흉내 내지 않는다).
````

### 68. ``

````text
── 대회 · 상 · 신문 · 축구화 ─────────────────────────────────────────────────────
  세계 대회(world)는 말장난을 하지 않는다. 나라의 이름도 그대로다.
````

### 69. ``

````text
── 찾기 ──────────────────────────────────────────────────────────────────────
````

## src/ui/career.js

### 70. 파일의 머리

````text
  runCareer(ui)                     메뉴의 '도전 모드' → 저장 칸 → (만들기 | 허브) → 경기 Intent | null(메뉴로)
  afterCareer(ui, summary, intent)  경기 뒤 → 저장 → 경기 기록 → 다음 경기 Intent. summary 가 null 이면 기권
규칙은 src/career/**, 화면은 screens/career_*.js, 저장은 core/store.js. 여기는 무엇 다음에 무엇이 오는지와 언제 저장하는지만 정한다.
결정 횟수(2.6): 경기 뒤 → 다음 킥오프 2번, 시즌 끝 → 새 시즌 킥오프 4번(제안 · 서명 · 기사 · 킥오프). 서명은 꾹 눌러서 하고 기사는 누를 때까지 있다.
저장하는 때: 도장이 찍힐 때(사본도), 경기 결과를 계산한 바로 뒤(화면보다 먼저), 킥오프 직전, 포인트 · 훈련 · 외형 · 선택지를 바꿀 때.
````

## src/ui/screens/career_file.js

### 71. 파일의 머리

````text
  keepFile(ui, box, { slot, doc, err })     저장하기: 지금 쓰고(쓰인 것을 보고서야 '저장했습니다'), 저장 파일을 내준다. 파일을 만들 수 없으면 코드를 복사하는 화면이 저절로 뜬다
  loadFile(ui, box, { slot })               불러오기: 파일 고르기 · 코드 붙여 넣기 → 무엇이 들어 있고 어떻게 되는지 → 넣기 → { n } | null(아무것도 바뀌지 않았다)
  ask · desk · parts · briefLine · whenText   저장 칸 돌보기(career_save.js)와 막혔을 때의 창(../career.js)도 같은 것을 쓴다
파일을 받는 길: 앱 안에서는 호스트의 내려받기(claude.use('downloads'))를 미리 물어 두고 누른 그 자리에서 부른다. 그 밖에서는 내려받기 링크다. 이때는 받았는지 알 길이 없어 확인해 달라고 말한다.
````

## src/ui/screens/career_gear.js

### 72. 파일의 머리

````text
줄을 고르면 오른쪽의 내 선수가 그 자리에서 입는다(사지 않은 것도). 아래의 결정 판 하나가 사기 · 입기 · 벗기 · 목표로 삼기다. 규칙은 career/gear.js, 물건은 data/career/gear.js.
화면은 닫히지 않는다: 바뀔 때마다 새 문서를 save(state) 로 넘기고 그 자리에서 다시 그린다. 처음 온 날에는 모자 셋 가운데 하나를 고른다.
params = { state, save(state), focus(먼저 보일 물건) } → 'back' | 'shop.abil' | 'shop.style' | 'shop.spon'
````

## src/ui/screens/career_hub.js

### 73. 파일의 머리

````text
스페셜 미션이 걸린 경기면 금색 띠와 일정의 금색 칸이 먼저 알린다. 컵의 날에는 큰 상대 칸이 컵의 상대를 보인다 (TOP_SPEC 11.1).
조용한 화면이다: 새로 읽을 것은 많아야 셋(신문의 한 줄 · 지금 걸린 것 · 할 일 하나). 일정 띠를 누르면 리그 탭의 일정, 띠의 컵 칸을 누르면 대진표가 이 화면 위에서 열린다.
뒤 그림이 우리 동네 운동장이고 리그가 오르면 자란다. 왼쪽에 다음 상대가 가장 크고, 가운데 내 유니폼, 오른쪽에 순위표. 들어오자마자 결정 한 번이면 경기 전 화면이다.
params = { state, memory(저장되지 않는 곳), level(난이도의 칸) → 새 state } → 'play' | 'end' | 'tab.player' | 'tab.league' | 'shop'(상점. 'shop.spon' · 'shop.abil' 은 그 자리로) | 'options' | 'news' | 'keep'(저장하기) | 'call'(초대장) | 'back'
````

## src/ui/screens/career_league.js

### 74. 파일의 머리

````text
첫 쪽에 순위표 전체와 득점 · 도움 셋, 이번 라운드가 함께 있다. 쪽 이름은 결정 판 옆 아래에 있고, 고르면 바로 바뀐다.
열두 구단의 리그에서는 표의 줄이 낮아지고, 일정이 길면 이 탭 안에서만 굴러간다. 일정 쪽에 골이야컵의 칸과 대진표로 가는 단추가 있다: 대진표는 이 화면 위에서 열고 닫으면 돌아온다 (TOP_SPEC 11.3).
params = { state, page } → 'back' | 'tab.*' | 'play' | 'end' | { act: 'news', index }
````

## src/ui/screens/career_news.js

### 75. 파일의 머리

````text
그 리그의 운동장 앞에 새 유니폼과 큰 제목. 동네 게시판(N0)은 게시판의 이름과 총무의 인사, 주간지(N1)는 호수와 선수 정보가 함께 있다.
지방 일간지(N2)는 컵케이크 리그에서 큰 판이 된다: 옷과 제목이 커지고 구단의 두 색 띠와 둘째 문단이 붙는다 (cr-news-big).
전국 신문(N3)은 1면 한 장이다 (TOP_SPEC 10.3): 크림색 종이에 사진 칸, 큰 제목, 내 대답, 숫자, 옆 칸 소식. 케이크 리그의 기사와 어느 리그든 컵 우승 · 2관왕. 처음 볼 때 한 바퀴 돌며 놓인다.
누를 때까지 그대로 있다. 처음 0.6초의 누름만 흘린다. 리그 탭에서 다시 볼 때(view)는 단추가 '뒤로' 다.
params = { article, me, view, next: 단추 글의 열쇠, spon: 지금 내 후원 상표의 id(없으면 사진의 뒤 벽이 빈다) } → 'ok'
````

## src/ui/screens/career_player.js

### 76. 파일의 머리

````text
포인트는 여기서 임시로 나누고 [이대로 올리기] 에서 한꺼번에 정한다. 문서를 바꾸는 것은 컨트롤러다.
올리거나 훈련하고 나면 이 화면에 머물며 무엇이 얼마나 올랐는지 하나씩 세어 보인다(told). 나눌 포인트가 없으면 결정 판이 앞으로 가는 길이다.
params = { state, focus, told: null | { was, bars } | { train }, next: 앞으로 가는 단추를 늘 보일까, onDrill(id): 훈련 종목은 화면을 닫지 않고 바로 저장한다 }
→ 'back' | 'tab.*' | { act: 'spend', pts } | { act: 'train' } | { act: 'reset' } | { act: 'look' } | { act: 'style' } | { act: 'name' } | { act: 'book' }(기록장) | { act: 'yard' }(훈련장) | { act: 'rebuild' }(몸 다시 정하기) | { act: 'onward' }
````

## src/ui/screens/career_post.js

### 77. 파일의 머리

````text
결과는 이미 저장돼 있다: 여기는 보여 주기만 한다. 왼쪽에 점수와 내 기록, 오른쪽에 자란 것들이 하나씩 차오른다. 레벨이 오르면 한 방이 지나간다.
숫자가 다 올라가기를 기다리지 않아도 결정 한 번에 다음 경기 전 화면으로 간다. 빈 곳을 누르면 숫자가 바로 끝까지 간다.
왼쪽 가운데에 다음 날 한 줄과 지금 걸린 것 한 줄. 컵의 날에는 순위와 다른 운동장 대신 대진표가 0.9초 동안 채워지고 내 문장이 다음 칸으로 옮겨 간다 (TOP_SPEC 11.6).
처음 0.4초의 누름은 흘린다(경기 끝에 연타하던 손). params = { state(적용 뒤), report, level(난이도의 칸) → 새 state,
  coach() → { text, drill } | null 진 까닭 한 줄(그 줄을 보일 차례일 때만 부른다), again: 해 보기에서 돌아와 다시 여는가(숫자를 세지 않는다) } → 'next' | 'hub' | 'end' | 'spend'(포인트 쓰러 가기) | 'news'(스페셜 미션의 기사) | 'abil'(배운 기술을 보러 상점으로) | { act: 'drill', id }(30초 해 보기)
````

### 78. `function footLine(st, r, said, big, coach) {`

````text
아래 한 줄 → [글, 눈에 띄게, 연습할 과제의 id]. 받은 것 → 감독님의 말씀 → 진 까닭(ui/coach.js) → 오늘 한 번뿐인 소식(기술의 단계 · 새 칭호 · 작은 세트 · 오늘 값이 모인 목표) → 오늘의 장면(career/book.js 의 storyOf) → 가장 가까운 목표 → 모아 둔 경험치 → 새로 열린 것 → 오늘 본 것 → 목표의 형편.
크게 말한 것(big)은 다시 적지 않는다. 남은 포인트는 옆 단추에 적혀 있다
/
````

## src/ui/screens/career_prematch.js

### 79. 파일의 머리

````text
왼쪽에 상대와 두 팀의 힘, 가운데 미션 셋, 오른쪽에 내 유니폼과 오늘의 다섯. 미션은 미리 골라져 있고 초점은 킥오프에 있다: 결정 한 번에 시작.
미션 줄은 머물면 골라지고, 누르면 초점을 킥오프로 돌려준다. '다른 미션으로' 는 고른 줄을 그 자리에서 바꾼다 (한 경기에 한 번).
스페셜 미션이 걸린 날은 미션 셋 위에 금색 띠를 두른 카드가 선다: 누가, 왜, 무엇을, 무엇을 주는가.
컵의 날(TOP_SPEC 11.2)에는 미션 셋의 자리에 컵 스페셜 하나가 크게 서고 고르는 칸이 없다. 우승 · 승격 · 잔류가 걸린 날에는 '지면 끝납니다' 의 자리에 그 말이 선다. '결과만 보기' 와 '이번 컵은 쉬기' 는 작은 글자 단추이고 한 번 더 묻는다.
params = { state, swap(칸) → 새 state | null, level(난이도의 칸) → 새 state } → { act: 'go' | 'back' | 'options' | 'board' | 'skip' | 'rest', mission }
````

## src/ui/screens/career_save.js

### 80. 파일의 머리

````text
  slotMenu(ui, box, n)     한 칸: 저장하기 · 불러오기 · 불러오기 전으로 되돌리기 · 칸 비우기 → 바뀌었으면 true
  saveTab(ui)              설정의 '저장' 탭이 쓰는 줄 { rows, keys, open(value) } | null (저장소가 아직 열리지 않았으면 null)
  loaded.slot              방금 불러온 선수의 칸: 도전 모드를 열면 그 칸에 선다 (../career.js 가 읽고 비운다)
저장하기와 불러오기의 화면은 career_file.js 에 있다.
````

## src/ui/screens/career_season_end.js

### 81. 파일의 머리

````text
최종 순위가 세어 내려가고, 우승이면 한 방, 그다음 들어온 제안이 하나씩 드러난다. 추천 제안이 골라져 있어 결정 한 번이면 서명으로 간다.
받은 시즌 상이 있으면 시상식 한 장이 먼저 나온다. 받은 상이 없으면 그 장 없이 옆줄에 누가 받았는지만 적는다. 지키지 못한 약속은 말하지 않는다 (TOP_SPEC 11.5).
손가락은 다른 제안을 고르기만 하고, 고른 제안을 한 번 더 누르거나 결정 판을 누르면 간다. params = { state, fresh(방금 끝났는가) } → { act: 'sign', index } | 'hub'
````

## src/ui/screens/career_sign.js

### 82. 파일의 머리

````text
책상 위의 계약서: 서명은 내가 한다. [꾹 눌러 서명] 을 0.8초 누르고 있는 동안 종이 위에 이름이 쓰이고, 다 쓰면 도장이 떨어진다. 놓으면 처음으로 돌아간다. 그때까지는 뒤로 갈 수 있다.
도장 뒤에는 새 유니폼이 날아 들어오고 기사로 간다(결정 = 바로). 저장은 도장이 찍힐 때 한 번: onStamp(). params = { me, sign, cards, wishes, prev, canBack, onStamp } → 'ok' | 'back'
리그가 오르면 서명도 자란다 (TOP_SPEC 10.1 · 10.2). 떡케이크부터는 이번 시즌의 약속을 고른다. 컵케이크는 계약서 밑에 구단의 깃발이 깔리고 계약 카드를 고르며 박수가 이어진다.
  케이크는 기자 회견장이다: 후원 상표의 벽, 구단의 색으로 덮은 탁자, 카메라의 불빛, 그리고 질문 하나. 대답할 때까지 저절로 넘어가지 않는다. 불빛은 1초에 세 번 아래이고 움직임 줄이기에서는 없다.
카드와 약속(TOP_SPEC 16.3)은 컵케이크와 케이크의 계약에만 있다: cards = ['pay', 'grow', 'fame'] | [], wishes = 약속의 id 셋 | [], prev = 지난번에 고른 카드 | null. 고르게 했으면 onStamp({ card, pick }) 으로 돌려준다. 케이크의 회견장까지 했으면 { v: 'ok', say: 0 | 1 | 2 }
````

## src/ui/screens/career_slots.js

### 83. 파일의 머리

````text
칸마다 그 선수의 유니폼이 걸려 있다. 칸을 누르면 바로 들어간다.
params = { slots: { 1: 요약 | null, … }, more: Promise<{ 1: { doc } , … }>(등 번호는 문서에만 있어 뒤에 온다), backend, focus, bad: { 1: err }, last: 마지막으로 저장한 때(초) }
저장하기와 불러오기가 결정 판 옆에 있고, 왼쪽 아래에 언제 어디에 저장됐는지 적는다. 저장되지 않는 곳(memory)이면 그 자리에서 파일을 받아 두라고 알린다.
→ { act: 'open' | 'new' | 'more'(그 칸의 저장 관리) | 'keep'(저장하기) | 'load'(불러오기), slot } | { act: 'back' }
````

## src/career/body.js

### 84. 몸의 셈에서 명세와 다르게 정한 것

````text
1. 몸을 다시 정해도 '능력치의 합 + 남은 포인트' 는 한 점도 바뀌지 않는다. 양발은 43 + 43 = 86 이고 한 발은 56 + 24 = 80 이라, 양발로 바꾸면 돌려받는 점이 6 적고(54) 양발에서 한 발로 바꾸면 6 많다(66).
2. 올려서 나빠지는 일이 없다. 힘과 헤딩을 함께 키운 저장은 옛 셈의 힘이 새 셈의 끝보다 셀 수 있다. 그때는 옛 값에 머문다.
3. 슛 정확도와 패스의 숫자는 상대가 붙었을 때의 폭이다. 공을 차는 순간에는 질주가 꺼지므로(actions.js 의 tickKick → hold) 달린 몫은 한 번도 더해지지 않는다. 붙은 상대의 몫이 똑같이 1.5도라 숫자는 맞다. 달린 몫을 살리면 모든 경기가 바뀐다.
4. feelOf 의 unit 과 text 는 글이 아니라 글의 이름이다 (src/career 는 화면의 글을 부르지 않는다). 넷째 값으로 곁에 보일 능력치를 주면 같아 보이는 두 수에 한 자리를 더 보인다.
5. 패스의 빠르기는 잔디에서 20 m 까지 누구나 같다: 닿을 만큼만 세게 차는 규칙이 먼저다. 능력치는 흙과 모래, 그리고 먼 패스에서 드러난다.
6. 화면의 숫자(feelOf)와 경기의 사건에 실리는 숫자(hitOf)는 두 발과 슛 강도에서 다르다. 꼬리표는 hitOf 로 견준다: 그러지 않으면 거짓으로 칭찬한다.
reader(다리)는 이어 온 선수의 몸을 셈한다. 11.1 로 옮긴 순간의 능력치 at 에서는 옛 셈의 값을 그대로 지나고, 거기서 올린 만큼만 새 셈으로 옮겨 간다. 그래서 첫날의 경기는 한 틱도 다르지 않다.
````

## 업데이트 소식과 첫 장면의 표 (시험판 11)

### 85. 화면의 까닭

````text
소식(career_hub.js 의 newsCards)은 단추 하나짜리 카드다. 사람이 닫는 순간에 gear.fresh 의 표시를 지운다. 앱이 꺼지면 다음에 다시 뜬다.
경기 앞의 안내(up.where)는 필살기 화면이 둘째 필살기를 끼는 순간에 적는다 (career_abil.js 의 markWhere).
꼬리표(ui/misline.js)는 sim 의 사건과 위치를 읽기만 한다. 숫자는 그 장면의 진짜 숫자이고, 올리기 전에 낼 수 있던 가장 큰 값을 넘지 못하면 뜨지 않는다. 흙 구장에서는 달리기가 3% 느려서 속도의 꼬리표는 6점쯤 넘게 올린 뒤에 뜬다.
'처음 쓰는 필살기' 표(ui/cutin_frame.js)는 띠 아래에 매달린다: 이름을 밀지 않는다. 격돌의 두 얼굴 그림에는 표도 금빛 테도 없다. 11.0 부터 첫 필살기에도 뜬다 (career/match.js 의 shopCtx 가 spNew 를 적는다).
한 경기의 컷인 그림은 많아야 넷이다 (내 것 셋, 상대의 하나: career/match.js 의 foeSp). 여덟 장의 한도(gfx/portrait.js 의 CUT_KEEP)로 넉넉하다.
````

# 이름표로 옮긴 글

여기부터의 글은 이름표가 숫자가 아니라 네 글자입니다: 파일의 `(WHY kbtq)` 는 아래의 kbtq 입니다. 이름표는 파일의 길과 글에서 셈하므로 차례가 없습니다. 만든 도구는 어느 나무에서 돌려도 같은 글에 같은 이름표를 답니다.

## src/career/ability.js

### tnhm. `export const lessonNeed = (st, L) => { const n = L.n[st.me.role] || 0; return !L.sp && isO`

````text
필요한 수: 첫 수업은 절반(올림), 필살기 수업은 언제나 다. 그 포지션에게 없으면 0
````

### yvkk. `export const ripe = (st, x) => { const n = needOf(st, x); return slotOpen(st, x.cat) && (!`

````text
그 기술을 다룰 때가 되었는가: 칸이 열려 있고 레벨이나 경기 수의 조건을 채웠다. 사는 일과 듣는 일이 같은 조건을 본다 (5.4)
````

### eftd. `const rare = (st, L) => (isObj(st.gear) && st.gear.last.length > 1 && !st.gear.last.some((`

````text
지난 경기들(두 경기부터)에서 한 번도 하지 않은 일이면 1: 그런 수업은 뒤로 미룬다. 좀처럼 하지 않는 일에 걸려 새 기술이 끊기지 않게 한다 (고르면 언제든 들을 수 있다)
````

### dpjm. `export function _learn(s, id, pick = 'empty') {`

````text
기술을 넣는다 (제자리에서). pick: 'now' 바로 고른다 | 'empty' 칸이 비었을 때만 고른다. 그 기술의 수업을 듣고 있었으면 거둔다 → 새로 가졌는가
````

### dapu. `export function _startLesson(s) {`

````text
듣는 수업이 없으면 권하는 것을 시작한다 → 시작한 수업의 id | ''. 닫힌 필살기 수업은 놓는다
````

### rmxf. `function poolOf(st, kind) {`

````text
그 종류의 다섯 (수업의 셋, 코인의 둘). 씨앗이 섞은 속성을 첫째 5 · 둘째 3 · 셋째 2 로 나눈다
````

### aakm. `export function spChoices(st, slot = 'first') {`

````text
그 칸에 낄 수 있는 것 [{ id, name, desc }]. 둘째 칸이 열리면 셋이 더 있다: how 'free' 처음 셋(spFree) | 'have' | 'pick' 지금 고르면 배운다 | 'coin', price, best 권하는 것
/
````

### fjfx. `export function pickSp(state, id, slot = 'first') {`

````text
고른다. 배울 차례(spPend)면 여기서 배우고, 둘째와 셋째 칸은 '' 로 비운다. code: 'off' | 'unknown' | 'need' 칸이 아직 | 'using' | 'done' 이번 시즌에 바꿨다 | 'none' 배우지 않았다 | 'same' 같은 종류 | 'locked' 수업이 아직
````

### dbwt. `export function buySp(state, id) {`

````text
코인으로 배워 바로 낀다 → + cost. code: 'off' | 'unknown' | 'have' | 'locked' 칸이나 종류가 아직 | 'coin'. id 에 속성이 없어도 된다
````

### hfkb. `export function spDef(st) {`

````text
낀 필살기 → { specials, spPow, cry? } | null. 첫째는 고르기 전에도 빌려 준다. 같은 종류가 둘이면 뒤의 칸은 싣지 않는다. cry 는 숙련 4 부터
````

### ejzq. `export function _grow(s, used, ab, sp = '', spUsed = 0, spBy = null) {`

````text
성공한 횟수를 더하고 단계를 올린다. used = 킥오프 때 고른 기술, ab = { id: 성공 }, sp = 킥오프 때의 필살기 id, spUsed = 쓴 횟수의 합, spBy = 종류마다 | null → [[id, 새 단계] …]
````

### tpsy. `export function _slots(s, from) {`

````text
이번에 열린 칸 → ['drib' …]. 이 경기의 레벨 오름으로 열린 것만 말하고(from = 경기 전의 레벨), 전부터 열려 있던 것은 조용히 적어 둔다
````

### byda. `export function _styleGift(s) {`

````text
스타일 '헛다리 짚기' 를 가진 저장에 번개 헛다리를 준다. 레벨이 모자라면 그 레벨이 되는 때에 (4.11) → 받은 기술 | ''
````

### kknm. `export function repairAbil(d) {`

````text
읽은 문서의 me.abil 과 me.sp 를 쓸 수 있게 만든다 (제자리에서) → 상한 것을 고쳤으면 true. 이 판이 모르는 기술은 지우지 않는다: 보이지 않고 경기에도 넣지 않는다
````

## src/career/attrs.js

### bakc. 파일의 머리

````text
능력치는 늘 ATTRS 순서의 정수 배열 13칸이다. 초안(Draft)은 만들기 화면이 들고 있는 평범한 객체다:
  Draft { nation, name, nameEn, no, role, foot: 'R'|'L'|'B', h, w, look: {…}, pts: [13칸] }
````

### caqh. `const newBody = ({ t2, rebuild }) => SHIP.body && (t2 === undefined ? rebuild === 2 : t2 =`

````text
1.5배 체격표로 세는 몸인가 (GROW_SPEC 2.6). t2 는 만들기와 몸 다시 정하기의 초안이 적는 칸이고, 저장의 선수(me)는 rebuild 가 2 일 때다
````

### tcwe. `export function attrSources(body) {`

````text
능력치마다 보정이 어디서 왔는지: [{ base, role, height, weight, foot }] 13칸 (만들기 화면의 출처 꼬리표)
````

### xeas. `export const attrOrder = () => ATTRS.map((_, i) => i).sort((a, b) => CB.soon.includes(ATTR`

````text
화면에 놓는 차례: 지금 경기에 다 들어가는 능력치 먼저, '곧 반영' 은 뒤에 → 칸 번호 13개
````

### rxmg. `export function spreadPoints(role, points, room) {`

````text
무게(OVR 가중치)대로 points 를 나눈다. room(i) = 그 칸에 더 줄 수 있는 양 → 더할 양 13칸
````

### nrbv. `export function fitPoints(draft, pts) {`

````text
정해 둔 배분을 이 몸에 맞춘다: 칸의 한도를 넘는 점은 그 배분에 든 다른 능력치로 돌린다. 1.5배 체격표에서 빠른 시작의 골키퍼가 한도를 1 넘는다 (GROW_SPEC 2.6)
````

### vgjf. `export function simScale(a, stat = '', me = false) {`

````text
능력치 1 … 99 → sim 의 1 … 10 (소수). stat = 접은 능력치의 이름: CB.scale.by 에 있으면 그 눈금 [바탕, 기울기] 를 쓴다. me = 내 선수의 덤까지
````

### btdv. `export function teamBars(defs, spPower) {`

````text
선수 정의 다섯(GK · DF · MF · FW · FW) → 막대 다섯 0 … 99 { attack, defense, speed, tech, special }.
def.stats(1 … 10)만 읽으므로 영웅에게도 쓴다. spPower(def) 는 가진 필살기 위력의 목록을 주는 함수(없으면 필살 0).
/
````

## src/career/body.js

### evbd. 파일의 머리

````text
이름과 뜻은 10.1 의 표. unit · text 는 글의 이름이다. BB 는 셈할 때마다 읽는다 (도구의 --set).
````

### jbwe. `export function foldBody(stats, ext) {`

````text
접은 막대로 셈한 몸 = 옛 값 (2.1): 붙여도 같은 틱이다. passMax · shotMax 는 공의 무게로 나누기 앞의 값
````

### arxn. `function reader(me) {`

````text
(이름, 능력치의 값 = 지금) → 숫자. 이어 온 저장(at)은 2.1 의 다리를 지나고, 옛 값이 99 의 새 값보다 좋으면 그 자리에 머문다.
골키퍼는 defense · cleanSteal 도 골키퍼 능력으로 셈한다
/
````

### tbcw. `const SHOW = {`

````text
[짧은 숫자의 소수 자리, 긴 숫자의 자리, (읽기, 값) → 숫자]. 두 흔들림은 상대가 붙었을 때의 것
````

### xuhk. `const cap = attrCap(me.lv), keep = me.attr.map((v, i) => clamp(v - take[i] + start[i] - wa`

````text
능력치의 합 + ap 는 그대로다: 한도를 넘은 점은 돌려받고, 1 아래로 잘린 점과 양발의 덤 6 은 돌려받는 데서 뺀다
````

## src/career/book.js

### zbqy. `const seasonLine = (h) => ({ s: h.s, tier: h.tier, rank: h.rank, champ: h.rank === 1, mvp:`

````text
지난 시즌 한 줄. 옛 저장은 우승만 안다 (최우수 선수와 득점왕은 적혀 있지 않다)
````

### gdhv. `function lowest(doc) {`

````text
저장에 남은 것으로 알 수 있는 한 경기 최고의 가장 낮은 값: 이번 시즌의 경기마다 적힌 골 · 도움 · 평점, 그리고 시즌의 합을 경기 수로 나눈 것
````

### mnna. `function seen(x, mis) {`

````text
그 경기의 장면을 센다 (book.big · season.big. 해낸 것이 없으면 만들지 않는다)
````

### ezcz. `const STORY = [['t.g.last', 'last'], ['line', 'line'], ['sv.lone', 'lone'], ['g.re', 're']`

````text
오늘의 장면: 큰 것부터 하나. 내가 한 것이 먼저, 그다음이 동료의 것이다. 코치가 할 말(아깝게 빗나간 까닭)은 ui/coach.js 가 진 날에 한다
````

### gkve. `export function sceneOf(season) {`

````text
기사가 떠올릴 그 시즌의 것 → [news_text.js 의 SCENE 의 열쇠, 수, 상의 id] | null. 마친 시즌은 우승과 상이 먼저다. 세는 장면은 두 번부터
````

### ygux. `export function bookCup(doc, raw, mark) {`

````text
컵의 경기 하나 (제자리에서. match.js, 진행을 적은 뒤): 내 기록 raw 를 더한다. 컵이 끝난 경기면 mark = 1 8강 · 2 4강 · 3 준우승 · 4 우승, 아니면 0
````

## src/career/counter.js

### amga. `const extra = me.rec.shots - c.shots - c.seen;`

````text
슛의 수는 sim 의 기록 그대로다: 필살 슛 · 되받아친 공 · 밀어 넣은 골은 'shot' 사건 없이 기록에만 오른다. sim 은 그런 슛을 모두 유효 슛으로 센다
````

## src/career/cup.js

### fefp. `const foeSeat = (cup, stage) => (stage === 0 ? 1 : cup.win[stage === 1 ? 1 : 5]);`

````text
이번 단계에서 만나는 구단의 자리: 8강은 1번, 4강은 둘째 경기의 이긴 쪽, 결승은 다른 쪽 4강의 이긴 쪽
````

### hwrb. `function atHome(state, stage, a, b, pair = 0) {`

````text
이 짝에서 구단 a 의 홈인가 (3.4): 낮은 리그 구단의 홈, 같은 리그면 씨앗이 정한다. 결승은 중립이라 null. pair 0 은 언제나 내 경기의 짝이다
````

### jzwa. `export function dayOf(state) {`

````text
오늘은 무슨 날인가 → null 시즌이 끝났거나 없음 | { kind: 'cup', stage: 0 | 1 | 2, opp 구단 id, lid 그 구단의 리그 id, home: true | false | null } | { kind: 'league', round }
어느 날인지는 이 함수 하나만 정한다. 화면과 흐름은 season.cup 을 바로 읽지 않는다 (S-1)
/
````

### kcza. `const pairsOf = (c, stage) => (stage === 0 ? [[0, 1], [2, 3], [4, 5], [6, 7]] : stage === `

````text
그 단계의 짝들 → [[자리, 자리] …]. 앞 단계의 이긴 자리가 다 적혀 있어야 한다
````

### svjk. `function _openStage(s) {`

````text
그 단계가 열렸다: 오늘의 스페셜을 정해 적는다. 뒤의 판에서 표가 바뀌어도 킥오프한 경기의 약속은 그대로다 (12.3)
````

### uneq. `export function _drawCup(s, due) {`

````text
대진을 뽑아 s.season.cup 에 넣는다 (제자리에서). due = 몇 라운드를 마친 뒤인가 셋. 단계가 SB.cup.from 보다 낮으면 null. 두 번 불러도 같다. 부르는 자리는 _openRound(s) 의 바로 앞이다: _startSeason 안에서는 s.club 이 아직 옛 구단이다
````

### tmvt. `export function cupFixture(state) {`

````text
오늘의 컵 경기 → null | { stage, opp, lid, home, tier 구장의 리그 단계, venue 구장 이름, crowd, boost 상대에게 더할 세기, up 윗리그 구단인가, say '' | 'big' | 'small' | 'final', sp 스페셜 id } (match.js 의 preview 와 kickoff)
````

### krqx. `function _play(s, c, stage, pair, [a, b]) {`

````text
내가 뛰지 않는 짝 하나를 정해 적는다. 비기면 골든골 하나를 더한다: 대진표에 점수가 같은 채로 이긴 구단이 생기지 않는다
````

### pzrb. `export function _cupTurn(s, mine) {`

````text
내 결과 { gf, ga, win, how } 를 적고 같은 단계의 나머지를 정한 뒤 다음 단계로 (제자리에서) → 상금(코인). 상금은 컵이 끝난 경기에서 하나만 준다 (3.6)
````

### gkwj. `export function _restCup(s, how) {`

````text
남은 컵을 모두 정하고 닫는다 (제자리에서). how = 'out' 졌다 | 'rest' 쉰다 · 시즌을 일찍 마친다. 쉬면 그 단계의 상대가 뛰지 않고 올라간다
````

### jczw. `export function cupBoard(state) {`

````text
화면이 그릴 대진표 → null 컵이 없는 시즌 | { cols: [8강 넷, 4강 둘, 결승 하나], my 내 구단이 선 칸 [열, 줄], next 다음에 결과가 열리는 날(끝난 라운드 수) | null }. 칸 = { home, away 구단 id | null, score: [골, 골] | null, win 구단 id | null, open 결과를 보여도 되는가, how: null | 'golden' | 'on' 판정 } (S-4). 뛰지 않고 넘긴 내 칸은 score 가 null 이다
````

### jhbq. `export function calendarOf(state) {`

````text
시즌의 날을 차례대로 → [{ kind: 'league', round, skip 결과만 보았는가 } | { kind: 'cup', stage, res 내 결과 글자 | null, rest 뛰지 않고 닫힌 날인가 }] (S-5)
````

### kxxn. `export function repairCup(d) {`

````text
읽은 문서의 컵이 상했으면 null 로 (제자리에서) → 고쳤는가. 칸이 없는 것(undefined)은 상한 것이 아니다: state.js 의 _cupNow 가 정한다
````

## src/career/fixtures.js

### nrar. `export function roundRobin(n, ...key) {`

````text
n 구단(짝수)의 한 번 돌아가기 일정 → rounds[라운드][경기] = [홈 칸, 원정 칸] (칸 = 구단 순서의 번호).
같은 key 면 언제나 같은 일정. 홈 · 원정은 구단마다 되도록 번갈아 온다.
/
````

## src/career/gear.js

### vhhs. `export function couponFor(st, full) {`

````text
가진 이용권 가운데 가장 많이 깎이는 것(같으면 작은 것부터)까지 넣은 값 → { full, cut 깎인 코인, price 낼 코인, at 쓸 이용권의 자리 | -1 }. 물건과 스타일이 함께 쓴다
````

### pfkh. `function placeFor(st, x) {`

````text
문신을 어디에 붙일까: 비어 있는 첫 자리, 없으면 첫 자리. 골키퍼는 긴 소매를 입으므로 다리와 목이 먼저다
````

### ckmx. `export function _giveGear(s, id, { wear: put = false, at = '', tell = false } = {}) {`

````text
넣는다 (제자리에서). wear: true 면 바로 걸친다, 'empty' 면 그 자리가 비었을 때만. tell: true 면 다음 결과 화면이 알린다 → 새로 가졌는가
````

### pjqt. `export function buyGear(state, id, cut = true, at = '') {`

````text
산다: 코인을 빼는 일과 넣는 일이 한 번에 되고, 산 것은 바로 걸친다. 안 되면 state 를 그대로 돌려준다
````

### vthd. `export function pickFirst(state, id) {`

````text
상점에 처음 들어온 손님: 모자 셋 가운데 하나와 번개 문신. 받자마자 걸친다. 이미 산 모자는 고를 수 없고, 셋을 다 가졌으면 문신만 받는다
````

### gfmh. `export function _gifts(s) {`

````text
조건을 채운 선물을 모두 넣는다 → 이번에 받은 id 들. 알리는 일은 결과 화면이 한 번에 하나씩 한다 (state.gear.gift)
````

### pujy. `export const starOf = (squad) => squad.reduce((best, d, i) => (i && (!best || d.ovr > squa`

````text
상대 에이스의 칸: 필드 선수 가운데 종합 능력이 가장 높은 선수 (같으면 앞 칸). 경기 앞 화면(match.js 의 preview)과 같은 선수단에서 고른다.
 '조금 쉽게' 는 보통의 선수단에서 고른다: 세기만 낮췄는데 반올림 때문에 에이스가 다른 사람으로 바뀌지 않게 (100번에 3번쯤, 종합 능력 1 – 2 의 차이)
````

### rdjn. `export function repairGear(d) {`

````text
읽은 문서의 gear 칸을 쓸 수 있게 만든다 (제자리에서) → 상한 것을 고쳤으면 true. 칸이 아예 없는 것(시험판 7 까지)은 상한 것이 아니다
````

### rvzz. `function upgrade(d) {`

````text
이 칸이 없던 저장: 남아 있는 기록에서 센다 (7.4). 이미 열려 있는 물건은 알린 것으로 적어 상점이 '새로' 로 가득하지 않게 하고,
이미 조건을 넘은 선물은 바로 넣되 경기 뒤의 화면에서 하나씩 알린다. 코인은 그대로다
/
````

## src/career/gen.js

### gqbf. 파일의 머리

````text
선수단은 저장하지 않는다: hash(커리어 시드, 구단 id, 시즌, 칸) 으로 언제나 똑같이 다시 만든다.
````

### ejju. `export function genPlayer(seed, { club = '', role, ovr, id = null, senior = 0, taken = nul`

````text
일반 선수 한 명 → PlayerDef (15.1). seed 는 씨앗(숫자나 글자), taken 은 이미 쓴 이름 · 번호 { names: Set, nos: Set }
````

### ddva. `export const boostOf = (state) => (isSoft(state) ? softOf(state).ovr : state.opts.difficul`

````text
도전 난이도가 상대 선수단의 종합 능력에 더하는 값 (squadOf 의 boost). match.js 와 gear.js 의 starSlot 이 함께 쓴다: 다르면 알리는 에이스와 가장 센 선수가 갈린다
````

### drnv. `export const isSoft = (state) => state.opts.soft === true && state.opts.difficulty === 0;`

````text
난이도의 네 칸: -1 쉬움 · 'soft' 조금 쉽게 · 0 보통 · 1 어려움. 저장에는 difficulty 0 에 soft: true 로 적는다: 그 칸을 모르는 옛 판은 '보통' 으로 읽는다
````

### efbn. `export function headOf(state, clubId) {`

````text
이름이 정해진 선수 → clubs_top.js 의 star 에 { slot, tip } 을 더한 것 | null. 나와 골키퍼끼리 겹치면 서지 않는다
````

### bhcy. `function leanOf(state, clubId, tier, head) {`

````text
다섯 칸에 더하는 세기(합 0): 별의 덤 | 색깔의 모양 | null. 내 구단이면 내 칸의 몫을 넷이 나눈다
````

### ujcq. `function seat(list, x) {`

````text
한 칸에 정해진 사람을 세운다. 이름이나 번호가 같은 동료는 밀려난 선수의 것을 받는다
````

### grgy. `function yearOf(state, clubId, n) {`

````text
그 시즌의 이 구단 { tier, mine 내가 뛰었는가 }. 내가 뛰지 않은 시즌은 처음 있던 리그로 본다: 승강이 있어도 남은 사람은 그 사람이다
````

### ztjc. `function arrive(seed, role, { pack, tier, mark, others, was, no }) {`

````text
온 사람 하나의 생김새와 몸 (6.8). 있던 동료(others) · 그 칸을 떠난 사람(was)과 머리 모양과 얼굴이 늘 다르다
````

### btdz. `export function dress(list, { state, clubId, v, head = null }) {`

````text
새 표의 이름과 생김새 (6.2 · 6.4): 다섯에 name · nameEn · no · look · height · build 만 덮어쓴다. v = 표의 판, head = 떠나지 않는 별
사람의 씨앗은 시즌이 아니라 그 칸의 몇 번째 사람인가다. 첫 시즌부터 온 차례대로 세우므로 있던 사람은 떠날 때까지 그대로다. 난수는 hashRng 로만 뽑는다
/
````

### cycq. `export function squadOf(state, clubId, boost = 0) {`

````text
구단의 일반 선수 다섯 (칸 순서). boost = 도전 난이도의 OVR 더하기.
이름 · 얼굴 · 번호는 boost 와 상관없이 같다(난수를 뽑는 차례가 같다).
/
````

### zxeh. `function shareOf(state, clubId, mid) {`

````text
── 섞은 세기와 별 (TOP_SPEC 6.1 · 6.5) ──
리그 안의 base 순위에 맞는 몫. 표가 없으면 가운데 몫
````

### adfa. `export function mixOf(state, clubId, day) {`

````text
섞을 어려움 줄의 몫 → [동료, 상대의 전반, 상대의 후반] 0 … 1 | null 섞지 않는다. day = cup.js 의 dayOf (S-13). 난이도는 상대의 몫만 바꾼다
````

### ugmv. `export function starOf(state, clubId) {`

````text
이 구단의 별 → { slot 0 … 4, name, no, role, abil, sp, tip } | null 이번 시즌에 케이크 리그가 아니거나 별이 없다 (S-15)
````

## src/career/growth.js

### rqzf. 파일의 머리

````text
이 파일에서 이름이 _ 로 시작하는 함수는 주어진 state 를 고친다(안에서만 쓴다). 나머지는 새 state 를 돌려준다.
````

### jnkv. `const FEEL = /^body\.([A-Za-z]+)_(\d{1,2})(_2)?$/;`

````text
꼬리표를 기다리는 능력치 (GROW_SPEC 2.4): gear.fresh 의 'body.<능력치>_<올리기 전의 값>'. 한 경기가 지나면 끝에 '_2' 가 붙고, 그 경기에도 오지 않으면 지운다
````

### wuau. `function _askFeel(state, pts) {`

````text
손으로 넣은 능력치마다 하나, 자동 배분(opts.autoAp)이면 가장 많이 오른 하나를 적는다. 이미 기다리면 올리기 전의 값은 앞의 것을 지키고 두 경기를 다시 센다 (제자리에서, 능력치를 올리기 앞에)
````

### yuue. `export function feelList(state) {`

````text
기다리는 꼬리표 셋까지 → [{ id 능력치, was 올리기 전의 숫자, now 지금의 숫자 }] (숫자는 hitOf: 그 장면의 사건에 실릴 값). match.js 의 kickoff 가 context.career.feel 에 적는다
````

### uhxu. `export function resetAp(state) {`

````text
AP 로 올린 것만 돌려받는다 (만들 때의 배분과 훈련으로 오른 것은 그대로)
````

### fxkm. `export function _grant(state, n, auto = true) {`

````text
훈련 기회를 준다. CA1 은 바로 자동 훈련이 된다(기회가 쌓이지 않는다). 직접 하는 훈련이 있는 CA2 는 auto = false 로 부른다
````

### geqs. `export function handUp(state, id) {`

````text
그 종목이 올리는 능력치 [큰 쪽, 작은 쪽]. 골키퍼에게 다른 종목이 있고, 'weak' 은 두 발 가운데 낮은 쪽이다
````

### rmxf. `export function handTrain(state, id, score) {`

````text
훈련장의 한 판이 끝났다 → { state, medal, best 새 기록인가, gain 이번에 받은 큰 쪽의 막대, coin 처음 딴 메달의 코인, train: _fill 의 줄들 }. 다음 경기까지 받는 막대는 모두 합쳐 CB.hand.cap: 더 좋은 메달을 따면 모자란 만큼만 더 준다
````

### ezkh. `export function buyTraining(state) {`

````text
특별 훈련: 코인으로 기회 한 번 더. 경기 사이에 한 번 → { ok, code: 'poor'|'done', state, train }
````

### edja. `export function buyBoots(state, color) {`

````text
축구화 색: 처음 사는 색은 코인, 가진 색은 그냥 갈아 신는다. 스페셜 미션으로만 받는 색(CB.create.look.boots 부터)은 살 수 없다 → { ok, code: 'poor'|'bad', state, cost }
````

## src/career/loop.js

### mtdn. `export function signSpon(state, id) {`

````text
계약한다. 첫 계약에만 그 상표의 팔 물건을 받아 바로 걸친다. 이미 가진 물건이면 대신 코인이다
````

### nayq. `export function sponPay(ctx, mis, role, W) {`

````text
경기 맥락에 적힌 후원으로 받는 코인. 그 상표의 물건을 걸치고 나갔을 때만, 한 경기의 상한까지
````

### rfng. `export function _teach(s, ctx, mis) {`

````text
이 경기에서 센 것을 더한다 → { id, abil, a, b, add, done 배운 기술 | '', next 이어서 듣는 수업 | '', sp? 막 끝낸 필살기의 종류 } | null. 맥락의 수업이 저장의 것과 같을 때만
````

### uxrz. `const RATE = { beat: [3.4, 2.5, 0.8, 0.1], 'sh.on': [1.7, 1.2, 0.3, 0], st: [0.9, 2, 1, 0.`

````text
기록이 없을 때 한 경기에 하는 만큼: 4.12 의 표(필요한 수 ÷ 처음 하는 사람의 경기 수)와 잰 기록에서. [공격수, 미드필더, 수비수, 골키퍼]
````

### gqqf. `export function settleMedals(state, records) {`

````text
메달의 상금을 준다 → { state, n 이번에 준 메달 수, coin }. records = { 연습 과제 id: { m: 메달 0 없음 … 3 금(ui/practice.js 의 medalOf), at: [동, 은, 금] 그 메달 이상을 마지막으로 딴 때(밀리초, 없으면 0) } }: ui/career.js 가 기록에서 만들어 넘긴다. 저장을 열 때와 연습장에서 돌아올 때 부른다 (S-20, TOP_SPEC 13.5). 메달이 오른 과제마다 그 차이를 한 번만 준다
````

## src/career/match.js

### sqxx. `export function aiOf(state, mix = null) {`

````text
상대 AI (난이도 선택지만큼 한 칸 옮긴다). mix = 섞은 세기가 있는 경기의 mixOf 값: 그때의 '어려움' 은 줄을 건너뛰지 않고 몫이 올린다 (6.1). sim 은 'normal' 인 팀만 섞는다
````

### wbdg. `const aceOf = (squad, star) => (star && star.slot) || squad.reduce((best, d, i) => (i && (`

````text
상대 에이스: 필드의 별이 있으면 그 칸, 없으면 필드 선수 가운데 종합 능력이 가장 높은 선수의 칸 (같으면 앞 칸). '에이스의 공 뺏기' 미션이 본다
````

### kxkm. `export function oppSquad(state, clubId, band = null) {`

````text
상대 선수단. 단계의 tiers[].opp 와 난이도의 몫('쉬움' 은 opts.easyOpp, '조금 쉽게' 는 opts.soft)만큼 sim 능력치를 옮긴다 — 종합 능력 숫자가 아니라 경기에 들어가는 값이라
경기 전 화면의 막대에도 그대로 보인다. 순위표를 굴리는 어림 계산(quicksim)은 종합 능력만 본다. band = 컵의 띠가 더하는 세기 (cup.js 의 cupFixture), null 이면 리그의 경기.
컵의 날에는 리그의 깎는 값을 걸지 않는다: 막대에 보이는 세기가 그대로 뛰는 세기이고, 띠의 숫자(FB.cup.band)도 그렇게 재서 맞췄다
/
````

### gytc. `export function setOption(state, key, value) {`

````text
난이도 · 길이 · 편의 선택지를 바꾼다. 모르는 값은 버린다. 난이도는 'level' 로 바꾼다: -1 | 'soft' | 0 | 1 (gen.js 의 diffOf 가 돌려주는 값 그대로, 되돌릴 때도 이 함수).
'difficulty' 는 옛 이름이다: 세 칸만 알고, 고르면 '조금 쉽게' 는 풀린다.
/
````

### kaaj. `function equip(state, mine, opp, oppId, ace) {`

````text
꾸밈 · 기술 · 필살기를 두 선수단에 싣는다 → [우리, 상대]. 동료는 유니폼만 함께 입고, 필드의 동료는 내가 조종할 때만 쓰는 기술(abilHand)을 받는다
````

### awmk. `export function preview(state, { plain: bare = false } = {}) {`

````text
경기 전 화면의 값. 시즌이 끝났으면 null. plain = 써 보기와 훈련: 컵의 날이어도 리그의 경기로 본다
````

### wfmg. `function shopCtx(s, p) {`

````text
경기 맥락에 더하는 것. 있는 것만 적는다: { wear: { brand: 걸친 상표들 }, spon 상표, W 그 리그의 수당 (후원금을 셈한다: loop.js 의 sponRate),
  teach: { id, abil, key 세는 칸, need, have }, abil: [고른 기술], sp 필살기 id (둘부터는 배열),
  master { 종류: 숙련 1 … 5 } (SHIP.sp3), grow 마디 정수 13개 · feel [{ id, was, now }] 기다리는 꼬리표 (SHIP.body) }      GROW_SPEC 10.3
/
````

### zjsr. `function strayCup(state, ctx) {`

````text
컵의 날에 온 리그의 결과, 리그의 날에 온 컵의 결과, 지난 단계나 앞의 킥오프의 결과는 물리친다 (3.9)
````

### nyvm. `export function rateAll(summary, half, tier, won = -1, myId = -1) {`

````text
열 명의 평점 [{ id, team, slot, rate }] 과 경기 최우수 선수의 id (평점이 같으면 이긴 팀, 그다음 앞 번호). won = 이긴 팀 0 | 1 (컵: 판정승은 점수가 같다). 없으면 점수로 본다. myId = 내 선수: 셈(summary.mis)에 적힌 큰 장면까지 넣는다
````

### hnjq. `function howOf(summary) {`

````text
컵의 경기를 어떻게 이기고 졌는가 → null 정규 시간 | 'golden' 골든골 | 'on' · 'shots' · 'poss' 판정: 유효 슈팅, 슈팅, 점유율의 차례 (sim 의 judgeWinner 와 같다)
````

### hpzg. `const fineOf = (mis, goals) => (mis['g.curl'] > 0 ? 1 : 0) | (mis['g.far'] > 0 ? 2 : 0) | `

````text
푸하하스상의 네 표시 (5.3): 감아 차기 1 · 먼 거리 2 · 공중 4 · 필살기 8. 리그와 컵의 골을 모두 센다
````

### ujhv. `function _cupDay(s, { gf, ga, win, how }, raw) {`

````text
컵의 날을 넣는다 (제자리에서): 대진 · 상금 · 우승과 준우승의 인기도 · 책 → { cup: report.cup, coin 상금 }. raw = 내 기록. next = 다음 단계 1 | 2 | null
````

### trhq. `export function applySummary(state, summary, ctx) {`

````text
경기 요약을 넣는다. 이미 넣은 경기거나 다른 저장의 경기면 { ok: false, state } — 두 번 불러도 안전하다
````

### estt. `function _countSeason(s, summary, { f, res, c, raw, rate, mvp, mission, back }) {`

````text
리그의 경기 하나를 시즌 기록에 더한다 (제자리에서). 컵의 경기는 지나지 않는다: book.cup.raw 에 모인다 (3.6)
````

### dvcm. `export function applyForfeit(state, ctx) {`

````text
경기 포기: 0 대 3. 경험치 · 수당 · 인기도 · 훈련 기회가 없고 평점은 바닥이다 (13.4 의 9). 컵이면 탈락이다: 거기까지 올라온 상금은 받는다
````

### uusz. `export function skipOf(state) {`

````text
이번 시즌에 몇 번 남았고 오늘 쓸 수 있는가 → { left, why: null 쓸 수 있다 | 'tier' | 'none' 다 썼다 | 'cup' | 'rival' | 'last' | 'tries' }. why 가 있으면 화면은 단추를 그리지 않는다 (S-7)
````

### jzsw. `function _passRound(s, weak = 0) {`

````text
라운드 하나를 동료들에게 맡긴다 (제자리에서): 결과 한 줄 · 동료의 골 · 기본 수당 · 순위표. 내 기록과 책에는 적지 않는다 (4.4). weak = 우리 구단의 세기를 낮추는 값
````

### bxed. `export function skipRound(state) {`

````text
이 라운드를 동료들에게 맡긴다 → { ok, why, state, report: { skip: true, season, round, home, opp, res, score, coin, xp, rank: { from, to }, others, ended } | null }. 화면보다 먼저 저장한다 (S-7)
````

### cvrj. `export function finishEarly(state) {`

````text
초대장의 '지금 가기': 남은 라운드를 동료들이 대신 뛴다. 내 선수의 기록 · 평점 · 경험치는 그대로이고, 한 경기에 기본 수당만큼 받는다.
시즌이 닫히면 보통의 시즌 끝과 같다(상금 · 기사 · 제안). 초대한 리그의 제안이 반드시 하나 있다 (transfer.js 의 calledOffer). 두 번 부르면 { ok: false }
/
````

### pqsz. `export function softWord(state) {`

````text
경기 앞에서 '다음 경기는 조금 쉽게' 단추를 권할 때의 말 → 글의 열쇠 | ''. 감독님의 말씀(season.tip)이 먼저고, 없으면 새 무대의 첫 경기 앞(그 단계를 뛴 시즌이 없고, 지난 시즌보다 위로 올라왔을 때).
이미 '조금 쉽게' 나 '쉬움' 이면 권하지 않는다: 더 쉬운 칸은 스스로 고르게 둔다. 너무 쉽다는 말씀이면 그 말이고, 단추는 한 칸 위를 권한다
/
````

### tvca. `function easierNow(s, report, mine) {`

````text
'조금 쉽게 해도 괜찮다' 를 말할 때인가. 두 번 잇달아 졌거나(기권도 센다), 뛴 경기 하나를 크게 졌을 때. 말한 뒤에는 그 뒤로 두 번 더 잇달아 져야 다시 말한다: 같은 말이 두 경기 이어서 나오지 않는다.
말한 라운드는 season.advisedAt 에 적는다(없으면 아직). season.advised 는 옛 판이 읽는 칸이라 함께 남긴다. 더 쉬운 칸(조금 쉽게 · 쉬움)에서는 말하지 않는다.
/
````

### yyks. `function _starDay(s, report, mis) {`

````text
케이크에서 별이 있는 구단을 이겼다 (6.5): 책의 stars 에 적고 → { club, name 그 별, held 골을 넣지 못하게 막았는가, first 처음 이겼는가 } | null
````

### adre. `function _tell(s, report, kinds) {`

````text
이 경기가 남기는 기사: 한 날에 하나, 앞의 것부터 (10.4). 틀이 아직 없는 갈래는 지나친다
````

### wsau. `function thin(was, s, report) {`

````text
알림 띠에 쓸 쪽지(코드)를 모으고, 마지막 라운드였으면 시즌을 닫는다. 컵의 날(report.cup)에는 조언 · 라운드 넘기기 · 시즌 닫기를 지나지 않는다 (3.9)
다음 경기에 스페셜을 앞당길까 (문 K5): 오늘 스페셜 · 레벨 · 별 · 약속의 진행이 모두 없었고, 다음 경기에 걸린 것도 오늘과 같은 말이거나 없다. 컵케이크 리그부터
````

### acee. `function _after(s, report, { summary, ctx, spUsed }) {`

````text
꾸밈과 기술의 뒷일 (8.5): 누적 → 단계 → 새로 열린 칸 → 선물 → 세트 → 새로 열린 물건과 오늘 본 물건. 기권한 경기는 뛴 수만 세고, 우승 선물만 준다.
  report.gear = { gift: 이번 화면이 알릴 선물 하나, open, seen, set: [{ id, brand, kind, coin }] }      세트의 상은 경기 수당(report.coin)에 넣지 않고 따로 적는다
  report.abil = { up: [[id, 새 단계]], open: [이번에 열린 칸], gift: 스타일과 함께 받은 기술 | '', lesson: 막 시작한 수업 | '' }
/
````

## src/career/missions.js

### xhmc. `export const asksOf = (m) => (!m ? [] : [...(m.need || []).map((x) => x[0]), ...(m.sum ? [`

````text
무엇을 시키는가: 세는 칸들. 두 줄이 하나라도 같으면 같은 일이다 (스페셜과 고른 미션이 겹치지 않게)
````

### mzjt. `const extraTeam = (list, role) => (role === 'GK' ? 0 : Math.max(0, list.filter((m) => !isM`

````text
필드 선수의 셋 가운데 팀의 결과로만 정해지는 것은 많아야 하나: 고르는 재미는 내 손으로 할 일에서 나온다 (골키퍼는 할 일이 적어 빼 둔다)
````

### rqwf. `function freeOf(role, level, tier, past, off, taken, windows = WINDOW) {`

````text
이 라운드에 뽑을 수 있는 것: 창 안에 나온 것과 바꿔서 버린 것을 뺀다. 버린 것은 모자랄 때만 돌아온다
````

### vgqu. `export function offerMissions({ seed = 0, season = 1, round = 0, role = 'FW', tier = 0, pa`

````text
셋을 고른다: 쉬움 · 보통 · 도전에서 하나씩. 차례는 섞되 규칙이 먼저다 — 셋의 kind 가 서로 다르고, 같은 칸의 kind 가 앞 라운드와 다르고,
앞 라운드에 있던 kind 는 되도록 피하고, 필드 선수는 셋 가운데 둘이 내 선수가 하는 일이다. 규칙을 가장 잘 지키는 조합 가운데 섞은 차례의 첫째를 준다.
/
````

### vjqc. `export function swapFor(ids, i, { seed = 0, season = 1, round = 0, role = 'FW', tier = 0, `

````text
한 라운드에 한 번, 고른 칸을 같은 수준의 다른 놀이로 바꾼다.
한 칸을 라운드마다 바꾸면 네 라운드 안에 안 나온 것이 팀의 일뿐일 때가 있다. 그때는 세 라운드까지만 보고 내 손으로 할 일을 찾는다
/
````

### cjhm. `export function okMissions(ids, role) {`

````text
저장된 셋이 쓸 만한가: 아는 미션이고 이 포지션이 할 수 있다. 시험판 6 까지의 셋은 가운데가 도전이다. 새 셋의 수준은 보지 않는다: 뒷 판이 수준을 고쳐도 하던 라운드는 그대로다
````

### urhh. `const grow = (m, n, role, half) => {`

````text
긴 경기의 횟수: 표에 적은 것(at 의 셋째 칸 = 1.5배, long)이 먼저고, 없으면 scale 의 셈
````

### vuxa. `export function goalOf(m, role, half) {`

````text
미션 한 줄 → 셀 것 { need: [[칸, 횟수] …], most: [칸, 한도] | null, win, even, gap, n: 화면의 숫자 } | null (이 포지션의 것이 아니다)
표의 '=' 는 n 이다. 스페셜(quest.js)도 같은 칸을 써서 여기로 온다
/
````

### qqjf. `export function statusOf(g, { mis, period = 1, over = false }) {`

````text
지금까지의 수로 본 형편. view = { mis: 칸 → 수(counter.js), period 1 | 2 | 3, over: 경기가 끝났는가 }
→ { have, need, hold: 끝나야 정해지는 것인가, state: 'run' 하는 중 | 'ok' 이대로 끝나면 성공 | 'done' | 'fail' }
have · need 는 셀 것이 하나면 그 횟수, 여럿이면 채운 가짓수, 막는 미션이면 지금까지 내준 수와 한도, 골 차면 지금의 골 차
/
````

### qqty. `export const showOf = (g) => (g.need.length ? (g.need.length === 1 && g.need[0][1] === 1 &`

````text
화면이 횟수를 보일 것인가('count' 헤딩 1/2 · 'most' 내준 슛 1/2) 형편만 말할 것인가('state')
````

### npzc. `export const runOf = (g) => (g.need.length === 1 && /^[tp]\.run$/.test(g.need[0][0]) ? g.n`

````text
'이어 가기' 하나만 세는 줄이면 그 칸: 화면은 가장 길게 이은 수가 아니라 지금 이어지고 있는 수를 크게 보인다 (counter.js 의 liveOf)
````

## src/career/names.js

### azky. `export function splitName(ko) {`

````text
한글 이름 → { family, given }. 성을 모르면 family 는 ''. 띄어 썼으면 띄어 쓴 대로 나눈다(김 하늘별빛)
````

### xvjd. `export function backName(name) {`

````text
등 이름 제안: 한글은 이름만(두 글자 이하는 전부), 로마자는 마지막 낱말. 10자까지
````

### xahz. `export function inAvoid(text) {`

````text
잘 알려진 실존 선수의 이름인가. 성과 이름이 모두 같을 때만 그렇다. 한 낱말로 통하는 외국 선수 몇은 그 낱말로 본다
````

### vkhu. `export function avoidForms(ko, romans = []) {`

````text
한 사람의 이름에서 필터에 넣을 꼴들: 성과 이름을 다 쓴 것만 (한글, 게임의 로마자, 흔한 로마자, 이름이 앞인 것)
````

### fduz. `export function checkName(text) {`

````text
화면 이름 검사. code: empty · chars · mixed · short · long · word · hero · real.
soft = true 는 한 번 알리고 다시 확인하면 받아 주는 것(실존 선수와 같은 이름).
/
````

### jxxm. `export function hasPool(id) { return Object.prototype.hasOwnProperty.call(POOLS, id) || (P`

````text
이 풀에서 이름을 지을 수 있는가: 한국, 그리고 사람 표의 판이 2 이상이면 다른 나라의 묶음 넷 (GROW_SPEC 6.6)
````

### zzrz. `export function genName(r, { senior = 0, taken = null, pack = 'ko', part = -1, wide = part`

````text
이름 하나. r = 난수 상태, senior = 어른 이름 묶음에서 뽑을 비율, taken = 이미 쓴 이름(Set), pack = 이름 묶음, part = 이름 목록을 열로 나눈 몫(한 팀의 이름이 겹치지 않는다).
회피 목록에 걸리면 다시 뽑는다(8번까지, 그래도 걸리면 차례로 훑는다). tries = 다시 뽑은 수
둘째 목록(STOP, 11.0): 묶음으로 지을 수 있는 이름의 반 가까이가 어느 축구인의 이름이었다(판정 NAME-1). 새 표의 사람(part >= 0)과 새 커리어에 권하는 이름만 이것까지 보고, 60번까지 다시 뽑는다. 옛 선수단은 능력치와 한 난수 줄기를 쓰므로 보지 않는다.
/
````

## src/career/news.js

### svxr. `function tailOf(word) {`

````text
마지막 글자의 받침: 0 없음 · 1 있음 · 2 ㄹ. 로마자는 소리로 어림한다: l · m · n · ng, 그리고 홀소리 뒤의 k · p · b · t · c
````

### kzgu. `export function fill(text, vars) {`

````text
'{name|을} …' 채우기. 이름이 '선수단' 으로 끝나는 구단 뒤에는 '구단' 을 겹쳐 쓰지 않는다
````

### pdtr. `export function issueNow(state) {`

````text
신문의 호수: 첫 시즌이 시작할 때 19호, 라운드가 하나 지날 때마다 한 호 (E-1). 옛 기사에는 적혀 있지 않다: renderArticle 이 그때의 셈(시즌 × 7 + 12)으로 보인다. 일곱 라운드짜리 시즌에서는 두 셈이 같다
````

### tadw. `export const formatOf = (tier, kind = '') => (kind === 'cupwin' || kind === 'double' || ti`

````text
쓰는 기사 틀: 동네 N0 · 권역 N1 · 떡케이크부터 컵케이크까지 N2 · 케이크 N3. 컵 우승과 2관왕은 어느 리그에서나 전국 신문(N3)의 1면이다
````

### dsgy. `const AWARD_STAT = { top_scorer: 'FW', best_goal: 'FW', best_assist: 'MF', best_defender: `

````text
상마다 기사에 적는 수: 득점 1위의 기사에 도움의 수가 나오지 않게 한다. 없는 상은 내 포지션의 수다
````

### gycr. `function bigVars(o) {`

````text
큰 무대의 자리 { ground, fans, cup, award, foe, foeLeague, star, vs 상대 별의 포지션 }. 쓸 수 없는 값은 빈 글이다
````

### fwmm. `const filled = (x, big) => (!x.vs || x.vs.includes(big.vs)) && [...x.t.matchAll(/\{(ground`

````text
큰 무대의 자리가 모두 찼는가. 옛 자리({from} · {stat} …)는 만들 때 이미 걸렀으므로 묻지 않는다
````

### wmtf. `export const usable = (list, { role, home, kind, from, stat, climb, aka, award = null, sce`

````text
이 때에 쓸 수 있는 줄의 번호들. big = bigVars 의 값(없으면 큰 무대의 자리가 든 줄은 쓰지 않는다)
````

### eumm. `const old = !cup && (FIRST.includes(kind) || (kind === 'double' && myLeague(state).up === `

````text
저장된 흐름은 시험판 9 가 뽑던 자리에서만 뽑는다(더 올라갈 곳이 없는 리그의 2관왕은 그때의 우승 기사 자리다). 시험판 10 의 새 기사는 씨앗에서 만든다: 옛 저장의 뒤의 기사가 달라지지 않는다
````

### hhuw. `function sideOf(fmt, kind, from, old) {`

````text
옆 칸의 두 소식(이 번호와 다음 번호): 뽑은 자리부터, 오늘에 맞고 이번 시즌에 가장 덜 쓴 둘
````

### akeu. `export function mendArticle(a, n) {`

````text
시즌이나 호수가 상한 기사는 버리지 않고 그 칸만 고친다(n = 지금의 시즌) → 고쳤는가 (state.js 의 고치기가 쓴다)
````

### zwtp. `function rowOf(list, i, kind, big, spare = []) {`

````text
저장된 번호의 줄. 큰 무대의 칸이 상해서 빈자리가 남을 줄이면, 같은 갈래에서 빈자리가 없는 줄로 바꾼다. 옛 기사는 언제나 제 줄이다
````

### wqjy. `export function renderArticle(a) {`

````text
기사 → 화면 글자 { fmt, kind, paper, head, body, side: [둘], club: 구단 id, season, issue 호수,
  more 둘째 문단 | '' (구장과 서포터스가 든 줄은 그것이 있는 구단에만), sub 회견장의 대답으로 만든 작은 제목 | '', stat 기록 한 줄 | '', ground 구장 | '', tally · cup 1면의 숫자 칸 | '' }
/
````

### wzdz. `const RIVAL = { gap: 4, every: 3 };`

````text
맞수의 소식: 승점 차이가 이만큼 안이고, 사흘에 한 번까지. 맞수는 거의 언제나 같은 리그에 있어서 이 문턱이 없으면 다른 소식이 나올 날이 없다
````

### gzsv. `function daysOf(S) {`

````text
시즌에 지나온 날들 → [{ r 마친 라운드 수, cup 컵의 단계 | -1, res 내 컵 결과의 글자 }]. 뛰지 않은 컵의 날은 없다
````

### ryxs. `export function lineOf(state) {`

````text
구단 화면의 오늘의 한 줄 → { id, text } | null 적을 것이 없다: 시즌의 첫 경기 전 · 컵 결승의 날 (S-19, TOP_SPEC 10.5). 글은 text_cup.js 의 career.daily.<id>.<0 … 3>. 저장하지 않는다.
줄의 차례는 시즌과 갈래마다 씨앗이 정하고 날마다 한 칸씩 돈다. 첫날부터 다시 만들어 오므로 저장된 것이 없어도 앞의 세 날이 쓴 줄을 피한다
/
````

## src/career/quest.js

### meja. `const weakOf = (s) => (s.club && s.club.tier >= 4 && !seasonOver(s) ? MISSION_WEAK[styleOf`

````text
이번 상대의 빈 곳에 맞는 미션들 (12.1): 컵케이크 리그부터. 그 아래는 null 이라 셋이 앞 판과 같다
````

### nvcj. `function drawSpecial(s, k) {`

````text
스페셜 하나를 고른다. 요즘 나온 것과 이번 라운드의 미션이 이미 시키는 것은 빼고, 맞수전 · 마지막 라운드에만 나오는 것은 그날 더 잘 뽑힌다
````

### rpmd. `function gapFrom(s, k) {`

````text
다음 스페셜까지 쉬는 라운드 수. 맞수전이나 마지막 라운드가 닿는 자리에 있으면 그날을 더 좋아한다
````

### awhn. `export function swapMission(state, i) {`

````text
셋 가운데 하나를 같은 수준의 다른 미션으로. 라운드마다 한 번이고, 무엇이 나올지는 씨앗이 정한다 → { ok, code: null | 'done' | 'none', state }
````

### czcg. `function prizeOf(st, m) {`

````text
상을 실제 수로 → { coin, pop, train, coupon: { off, max 코인 } | null, boots: 색 번호 | null, gear: 물건 id (물건을 주는 상일 때만) }. 이미 가진 축구화나 물건이면 그만큼 코인을 더 준다
````

### hapk. `export function specialLine(on, role, half) {`

````text
스페셜 한 줄의 글자 열쇠와 수 → { id, key 글자 열쇠의 앞, goal · short 할 일의 열쇠, n, show, goals 내준 골을 세는가, len, step, last 이번에 해내면 끝인가, want 모을 수(0 이면 모으는 것이 아니다) } | null
on = { id, sum, step } : 저장의 quest.on, 또는 경기의 intent 에 적힌 것 (경기 화면은 저장을 보지 않는다)
/
````

### jkaz. `export function specialInfo(st, half, on = st.quest && st.quest.on) {`

````text
이번 라운드에 걸린 스페셜 → { …specialLine, turn 몇 번째 경기인가(1부터), sum 모은 수, prize, stepCoin } | null. 컵의 날에는 on 에 그날의 것 { id, sum: 0, step: 0 } 을 준다
/
````

### rrmb. `export function specialStatus(on, { role, half, mis, period = 1, over = false }) {`

````text
경기 중의 형편 (missions.js 의 statusOf 와 같은 모양). on = { id, sum } 은 경기의 intent 에 적힌 것. 모으는 스페셜은 앞 경기에서 모은 수에 더한다
````

### wwev. `export function _judgeSpecial(s, mis, k, half) {`

````text
경기가 끝났다: 걸린 스페셜을 판정하고 상을 준다 (제자리에서, 경기마다 한 번). mis = null 이면 포기한 경기다: 실패로 끝난다. k = 그 경기의 라운드 번호(clockOf)
→ { id, state: 'done' 다 해냈다 | 'step' 다음 경기로 이어진다 | 'fail', have, need, step, len, want, coin, prize | null } | null. 코인(coin)과 훈련(prize.train)은 match.js 가 수당 · 훈련 기회와 함께 넣는다
/
````

### takk. `function _prize(s, m, out) {`

````text
해낸 스페셜의 상을 준다 (제자리에서). 코인과 훈련은 match.js 가 수당 · 훈련 기회와 함께 넣는다
````

### awpy. `function restSpecial(s) { const k = clockOf(s); s.quest.next = k + gapFrom(s, k); }`

````text
스페셜이 끝난 라운드 뒤에, 라운드와 시즌이 넘어간 다음 부른다: 다음 스페셜의 때를 정한다
````

### cssh. `export function _dropDaySpecial(s) {`

````text
내가 뛰지 않고 라운드를 넘길 때 (match.js 의 finishEarly · skipRound): 그날에만 뜻이 있는 스페셜은 없던 것으로 한다. 나머지는 다음 경기로 이어진다
````

### jrra. `export function _turnRound(s, special, soon = false) {`

````text
경기를 넣은 뒤 한 번 (match.js 의 finish, 시즌이 닫힌 뒤): 끝난 라운드의 셋을 past 에 적고 다음 라운드를 연다. special = _judgeSpecial 의 값
soon = 새것이 없던 경기였다: 다음 경기에 스페셜을 앞당긴다 (문 K5, 컵케이크 리그부터)
/
````

### nsqd. `export function repairQuest(d) {`

````text
읽은 문서의 quest 칸을 쓸 수 있게 만든다 (제자리에서) → 상한 것을 고쳤으면 true. 칸이 없는 것(시험판 6 까지)은 상한 것이 아니다: 다음 라운드에 첫 스페셜이 나온다
````

### yhyw. `export function renewOffer(d) {`

````text
시험판 6 까지의 저장을 처음 열 때 한 번 (quest 칸이 막 생겼을 때만): 이번 라운드를 아직 한 번도 뛰지 않았으면 옛 셋을 바로 새 셋으로 바꾼다.
킥오프한 적이 있으면(tries > 0) 고른 미션을 끝까지 둔다. 씨앗이 정하므로 몇 번을 열어도 같은 셋이고, 저장의 다른 칸은 건드리지 않는다. 첫 스페셜은 다음 라운드다.
/
````

### prfh. `export function cupSpecial(state, { stage, up }) {`

````text
오늘 컵 경기의 스페셜 id | '' 없음. stage 0 … 2, up = 윗리그 구단을 만나는가. 해시로 정하므로 다시 열어도 같다. 이번 시즌의 앞 단계에 나온 것은 빼고, 저장의 quest 는 읽지도 고치지도 않는다 (S-17)
````

### kyvy. `export function judgeCup(id, role, half, counts, result) {`

````text
컵의 스페셜을 해냈는가 → { ok, got 세어진 수, need, reward 표의 상 | null }. counts = null 이면 기권. result = 'W' | 'L': 점수가 같은 판정승도 이긴 것이다. 저장은 고치지 않는다 (S-17)
````

## src/career/quicksim.js

### hkzc. `export function goalRate(half, line) {`

````text
한 팀이 한 판에 넣는 골의 평균. line = 상대 AI 의 이름, 또는 단계의 줄 { ai, goals }: goals 가 있으면 그것이 곧 평균이다 (TOP_SPEC 6.6). 줄에 goals 가 없으면 이름만 준 것과 같다
````

### pgkr. `export function quickResult(r, ovrHome, ovrAway, half, line, neutral = false) {`

````text
두 팀의 골 → [홈, 원정]. r = 난수 상태, line = goalRate 의 것, neutral = 홈 이점 없음
````

## src/career/rating.js

### cves. 파일의 머리

````text
횟수 묶음 c = { g, a, p, st, kd, sv, cl, dodge, sh, conc, line, lone, start } 는 모두 60초 반으로 바꾼 값이다. 끝의 둘(골라인에서 걷어냄 · 1대1을 막음)은 내 선수만 센다.
````

### bzua. `const START = 0.2;`

````text
공격의 시작: 내 골키퍼의 손에서 시작한 공격이 10초 안에 골이 되면 하나에 이만큼 (GROW_SPEC 5.8)
````

### mqbd. `const tuneOf = (role, tier) => (A.tune[tier] && A.tune[tier][role]) || [0, 1];`

````text
단계마다의 보정 [평점 바탕에 더하기, 기여에 곱하기]. 낮은 단계의 경기는 골이 적고 포지션마다 기록이 다르다 (career_balance.js 의 rate.tune)
````

### qbrc. `export function countsOf(rec, conc, half, mis = null) {`

````text
sim 의 rec + 팀 실점 → 60초 반으로 바꾼 횟수. half = 반 길이(초). mis = 내 선수의 셈(counter.js) | null. 없는 칸은 0 으로 센다
````

## src/career/rng.js

### sbhq. 파일의 머리

````text
흐름 다섯(gen · sim · shop · offer · news)의 상태는 정수 하나씩이고 저장의 state.rng 에 들어 있다. 뽑으면 state 의 정수가 바뀐다.
"다시 만들 수 있어야 하는 것"(선수단, 일정, 관중 수 …)은 흐름을 쓰지 않고 hash(...) 로 그때그때 만든다.
규칙: 뽑기 → 저장 → 보여 주기.
````

### evvt. `export function gauss(r) {`

````text
표준 정규 난수 (합 12개 방식: 삼각 함수를 쓰지 않아 어디서나 같은 값)
````

### jekr. `export function poisson(r, lambda) {`

````text
Poisson (Knuth: 곱해 내려가기). exp 는 표준이 정밀도를 못박지 않아 아래에서 소수 12자리로 맞춘다
````

## src/career/season.js

### shte. `const HASHED = 2;`

````text
이 단계부터의 리그는 결과를 저장의 난수 흐름이 아니라 씨앗의 hash 로 셈한다: 리그를 열고 더해도 아래 리그의 결과가 달라지지 않는다
````

### tjvh. `export function initLeagues(seed) {`

````text
새 커리어의 리그 묶음. 첫 시즌의 '지난 순위' 는 기본 세기의 차례다
````

### nrem. `export function repairLeagues(d) {`

````text
이 판에서 새로 열린 리그가 없는 저장에 그 리그를 넣는다 (제자리에서, state.js 의 repair 가 맨 먼저 부른다) → 넣은 리그 id 들.
구단 · 흔들림 · 지난 순위는 initLeagues 와 같은 셈이고, 시즌 도중이면 내 리그를 따라 치른 라운드까지 순위표를 채운다.
단계 2 부터의 결과는 저장의 난수(state.rng)를 쓰지 않으므로(_playLeagueRound) 동네 · 권역 리그의 앞으로의 결과는 달라지지 않는다. 두 번 불러도 같다.
/
````

### hzts. `export function _startSeason(state, n) {`

````text
시즌을 새로 연다 (n 번째). 첫 라운드의 미션은 구단이 정해진 뒤 quest.js 의 _openRound 가 넣는다
````

### fcmr. `export function _planSeason(s) {`

````text
열두 구단 리그의 라운드 차례를 정해 season.plan 에 적는다 (제자리에서, TOP_SPEC 2.1). 두 번 불러도 같다. 부르는 자리는 _openRound(s) 의 바로 앞: 내 구단이 정해진 뒤다. null = 본래의 차례
맞수전을 7라운드에, 가장 강한 구단을 마지막 라운드에 둔다. 라운드를 통째로 바꾸므로 모두가 라운드마다 한 경기씩 한다. 같은 쪽이 네 번 이어지는 라운드는 홈과 원정을 뒤집는다(~번호)
/
````

### ewht. `export function _playRound(state, mine) {`

````text
한 라운드를 마친다: 내 경기의 점수 [내 골, 상대 골]을 넣고 같은 라운드의 다른 경기를 계산한다.
다른 리그는 floor(r × m / n) 라운드까지 따라간다 (5.2). → 내 리그의 다른 경기들
/
````

### qvzr. `export function swaps(state) {`

````text
시즌이 끝난 리그들의 자리바꿈 → [{ up, down, from, to }] (state 는 그대로). 아랫리그 1위 ↔ 윗리그 꼴찌, 두 구단을 바꾸는 사이(SB.moves)는 1위 ↔ 끝에서 둘째, 2위 ↔ 꼴찌
````

### uksk. `export function callOf(state) {`

````text
지금 받아 둔 초대장 → { tier, from } | null. 받은 시즌에만, 그 리그가 아직 내 위에 있을 때만 있다 (서명을 하면 transfer.js 가 지운다)
````

### pfjg. `export function earlyResult(state, k, cut = 0) {`

````text
내가 뛰지 않고 넘기는 라운드 k 의 어림 결과 [내 골, 상대 골] 과 우리 골을 나눈 칸들 (match.js 의 finishEarly · skipRound). cut = 우리 구단의 세기를 낮추는 값. 난수 흐름은 쓰지 않는다
````

### aupe. `function shareGoals(state, clubId, goals) {`

````text
다른 구단의 골과 도움을 칸마다 나눈다. 득점이 늘어도 앞의 골 임자는 바뀌지 않는다
````

### trfv. `export function crowdAt(state, k) {`

````text
예상 구경꾼 (라운드 k 의 내 경기): 두 팀의 순위가 높을수록, 맞수전일수록, 마지막 라운드일수록 많다
````

## src/career/stake.js

### vaum. 파일의 머리

````text
둘 다 읽기만 하고 저장하지 않는다. 이 파일은 season · cup · transfer 를 부르고, match.js 와 화면이 이 파일을 부른다 (16.2).
다른 구장의 결과는 씨앗이 이미 정해 두었지만 stakeOf 는 그것을 쓰지 않는다: 미리 아는 것처럼 말하면 긴장이 없어진다. 확정이라는 말은 다른 경기가 어떻게 끝나도 그럴 때만 한다.
````

### nnjj. `const WHAT = { V01: 'place', V02: 'win', V04: 'win', V05: 'place', V07: 'match', V10: 'pla`

````text
약속마다 남은 것을 말하는 낱말 (career.wish.what.*). 한 마디로 줄일 수 없는 약속은 여기에 없다
````

### susq. `function endings(state, table, got, fn) {`

````text
내가 이번 라운드를 이기거나(3) 비기거나(1) 졌을 때(0), 다른 경기들의 모든 결말을 늘어놓는다 → 결말마다 { up: 나보다 승점이 많은 구단 수, tie: 같은 구단 수 } 를 fn 에 준다
````

### mzdx. `const sure = (state, table, got, place) => { let worst = 0; endings(state, table, got, (up`

````text
어떤 결말에서도 이 순위 안인가. 승점이 같아 골 수로 갈리는 결말이 하나라도 있으면 아니다
````

### tbqj. `export function stakeOf(state) {`

````text
지금 걸린 것 → { id, vars } 글은 career.stake.<id> | null 걸린 것이 없다: 화면은 지금의 이적 문턱 문장(career_view.js 의 goalText)을 그대로 쓴다 (S-8). 위에서부터 처음 맞는 하나다
````

### hggj. `export function otherOf(state) {`

````text
마지막 라운드에 우승이나 승격을 다투는 다른 구단의 전반까지의 점수 → { club, gf, ga } | null (2.5). kickoff 가 context.career.other 에 적는다
````

## src/career/state.js

### qgjh. `export const LEVEL = 4;`

````text
이 판이 아는 가장 높은 단계: core/store_migrate.js 의 SCHEMA.career.level 과 같고 OPEN_TIER − 2 보다 작지 않다 (tools/check.mjs 가 셋을 견준다). 10.x 에서는 OPEN_TIER − 2 이고, 그 뒤로는 보낸 차례대로 1씩 올린다 (TOP_SPEC 15.4)
````

### qsbe. `export function checkDraft(d) {`

````text
초안 검사. step 은 만들기 화면의 걸음(1 … 6). 이름의 soft(실존 선수) 경고는 막지 않는다: 화면이 한 번 보여 준다
````

### rqhn. `export const MIGRATE = { 1: (d) => d, 2: (d) => d };`

````text
버전 v 의 문서를 v+1 로 올리는 함수들 (core/store_migrate.js 의 SCHEMA.career 와 나란하다).
1 → 2 (2026-12-26): 떡케이크 · 핫케이크 리그와 초대장 칸(call). 빠진 리그를 넣는 셈은 규칙이 필요해 repair 의 맨 앞(repairLeagues)에서 한다: 여기서는 옮길 칸이 없다.
2 → 3 (시험판 10, TOP_SPEC 15장): 컵 · 결과만 보기 · 약속 · 계약 카드 · 메달의 칸. 채우는 일은 여기에 넣지 않는다: 게임에서는 core/store.js 가 먼저 v 를 3 으로 적으므로
  이 함수가 돌지 않는다. 그래서 _fillV3 와 _cupNow 가 버전이 아니라 빠진 칸(undefined)을 보고 채운다. 두 길의 결과는 글자까지 같다 (compat_proof.mjs)
/
````

### vewz. `function _fillV3(d) {`

````text
버전 3 의 빈 칸 (제자리에서). 컵은 온전한 문서에서만 뽑고(_cupNow) 책의 새 칸은 repairBook 이 넣는다
````

### gbnk. `export function _fillV11(d, was, level = LEVEL) {`

````text
시험판 11 의 빈 칸 (제자리에서, GROW_SPEC 9.4). _fillV3 뒤, repair 앞에 부른다: at 은 repair 가 능력치를 고치기 앞의 것이다. was = 열 때의 need(없으면 1), level = 이 앱의 LEVEL (검사만 바꿔 부른다)
LEVEL 이 4 보다 작은 판에서는 아무 일도 하지 않는다. names 는 적지 않는다: 뛰고 있는 시즌의 동료가 바뀐다
/
````

### mxwq. `export function _newsV11(d, was, level = LEVEL) {`

````text
업데이트 소식 (8.7): 옮긴 저장의 gear.fresh 에 up.* 를 적는다 (제자리에서). 사람이 그 장을 닫을 때 sawAny 가 지운다. repair 뒤에 부른다: 시험판 7 까지의 저장에는 그 앞에 gear 가 없다
````

### wmek. `export function _mendV11(d, level = LEVEL) {`

````text
시험판 11 의 칸이 상했을 때 (9.3, 제자리에서) → 고친 칸의 이름들. 저장을 물리치지 않고 안전한 쪽으로 읽는다
````

### uejw. `function _cupNow(d) {`

````text
컵이 없던 판의 저장에 골이야컵을 넣는다 (제자리에서, 검사를 지난 문서에만. 15.3 의 표) → 'cup' 이번에 생겼다 | 'cup.next' 떡케이크 위인데 이번 시즌에는 없다 | null
k = 끝난 라운드 + 킥오프한 경기: 하던 리그 경기가 먼저다. 첫 날은 언제나 k 이거나 그 뒤라서 지나간 컵의 날이 생기지 않는다. 컵의 칸이 있으면(null 이어도) 아무 일도 하지 않으므로 두 번 불러도 같다
/
````

### cjyc. `export function migrate(doc) {`

````text
→ { ok, doc, from, code: null | 'format' | 'newer' | 'broken', opened: 이번에 새로 열린 리그 id 들, note: 'cup' 이번에 골이야컵이 생겼다 | 'cup.next' 다음 시즌부터 나간다 | null (저장하지 않는다) }. 새 버전의 문서는 고치지 않고 'newer' 를 돌려준다(읽기만)
````

### egwu. `function repair(d) {`

````text
곁가지 칸이 이상하면 저장을 물리치지 않고 처음 값으로 되돌린다: 훈련 종목 · 이번 라운드의 미션 · 스페셜 · 기사 · 스타일. 닫힌 능력치에 쓴 포인트는 돌려준다. → 고친 칸의 이름들 (제자리에서 고친다)
````

### pgsw. `for (const [k, mend] of [['gear', repairGear], ['abil', repairAbil], ['teach', repairTeach`

````text
상점 (SHOP_SPEC 8.3): 없는 칸은 채우고, 상한 칸은 읽을 수 있는 것만 남긴다. 스타일 뒤에 한다: '헛다리 짚기' 를 본다
````

### mhkm. `function repairSide(s) {`

````text
시즌의 곁가지 칸 (15.2): 상했으면 처음 값으로 → 고친 칸의 이름들. plan 은 비워 두면 migrate 가 다시 정한다
````

### btte. `const GOALS = 99, SUM = 999;`

````text
한 경기의 골과 한 시즌의 수가 이보다 크면 상한 값이다: 골마다 임자를 나누는 셈(shareGoals)이 화면을 세운다
````

### hasf. `function repairPlay(d) {`

````text
이번 시즌의 기록이 상했으면 읽을 수 있는 것만 남긴다: 그대로 두면 다음 경기를 마치는 순간에 멈춘다. 순위표는 그대로다
````

### tydy. `export function validateCareer(d) {`

````text
문서가 규칙 모듈이 다룰 수 있는 모양인가. season.cup 은 없어도(undefined) 된다: 대진은 이 검사를 지난 뒤에 뽑는다
````

### umzh. `export const nameOpen = (state) => !state.season || !!state.season.end || state.season.rou`

````text
이름을 고칠 수 있는 때인가 (3.1): 마지막 경기 뒤부터 다음 시즌의 첫 경기 앞까지
````

### hukp. `export function setName(state, name, nameEn) {`

````text
이름과 유니폼 이름을 고친다 → { ok, code: null | 'closed' | 이름 검사의 code, state }. 실존 선수와 같다는 알림(soft)은 화면이 물었으니 막지 않는다
````

## src/career/style.js

### vubk. `const liveRaw = (st) => (st.season && !st.season.end && isObj(st.season.my) && isObj(st.se`

````text
이번 시즌의 기록. 닫힌 시즌의 것은 이미 history 에 들어 있으므로 비운 값을 준다 (career_player.js 의 통산과 같은 규칙)
````

### cdpn. `export function deedOf(st) {`

````text
활약: 골 + 도움. 수비수는 공 뺏기, 골키퍼는 선방도 함께 센다
````

### geus. `export function priceOf(st, id) {`

````text
스페셜 미션에서 받은 이용권(state.quest.coupons)까지 넣은 값 → { full 원래 값, cut 깎인 코인, price 낼 코인, at 쓸 이용권의 자리 | -1 }. 스타일과 꾸밈의 물건이 함께 쓴다 (셈은 gear.js 의 couponFor)
가장 많이 깎이는 것을 쓰고, 같으면 작은 것부터 쓴다. 이미 가진 물건과 값이 없는 물건에는 쓰지 않는다
/
````

### zebh. `export function wantOf(st) {`

````text
허브의 작은 글 · 경기 뒤의 알림: 목표까지 → { id, left 모자란 코인, ready 지금 살 수 있는가 } | null
````

### yyxg. `export function wearStyle(state, id, slot = 0) {`

````text
가진 것을 쓴다. 세리머니는 slot(0 … 2) 자리에 넣고, 이미 다른 자리에 있으면 두 자리를 바꾼다
````

### auca. `export function buyStyle(state, id, slot = 0) {`

````text
산다: 코인을 빼는 일과 넣는 일이 한 번에 되고, 산 것은 바로 쓴다. 이용권이 있으면 한 장을 쓴다. 안 되면 state 를 그대로 돌려준다
````

### qzww. `export function wantStyle(state, id) {`

````text
목표로 삼는다. 이미 목표거나 가진 것이면 아무 일도 하지 않는다. 목표는 상점을 통틀어 하나라서 물건이나 기술의 목표는 비운다
````

### qjct. `function seenIn(summary) {`

````text
이 경기에서 다른 선수가 실제로 보여 준 스타일 → id 들. 세리머니는 골, 슛 폼은 슛, 드리블은 공을 다룬 기록으로 본다
````

### zuux. `export function noteMatch(s, report, summary) {`

````text
경기를 넣은 뒤 한 번 (match.js 의 finish, 시즌이 닫힌 뒤). 기권한 경기에는 부르지 않는다: 그때는 giveGifts 만
````

### hqmw. `export function starsOf(st) {`

````text
스타일을 쓰는 다른 선수들 → [{ club, slot, style }]. 내 구단에 한 명, 같은 리그의 다른 구단 네 곳에 한 명씩. 시즌마다 다시 정한다.
씨앗은 따로 만든 hash 라서 얼굴 · 이름 · 능력 · 경기 결과는 스타일이 없을 때와 같다. 한 리그 안에서 같은 세리머니는 나오지 않는다.
/
````

### zace. `export function repairStyle(d) {`

````text
읽은 문서의 style 칸을 쓸 수 있게 만든다 (제자리에서) → 상한 것을 고쳤으면 true. 칸이 아예 없는 것(시험판 6)은 상한 것이 아니다
````

### egkt. `function upgrade(d) {`

````text
시험판 6 의 저장: 코인은 그대로 두고, 남아 있는 기록에서 셀 수 있는 것만 센다. 이미 채운 조건은 알림 없이 열고 상점의 표시만 켠다
````

## src/career/table.js

### cjpy. 파일의 머리

````text
저장의 한 줄은 [승, 무, 패, 득점, 실점]. 순위: 승점 → 골득실 → 다득점 → 맞대결 → 시드 추첨.
````

### hzau. `export function rankTable(clubs, rows, games, ...key) {`

````text
순위대로 선 줄: [{ i, club, rank, p, w, d, l, gf, ga, gd, pts }]
@param {string[]} clubs 구단 id (줄의 순서) @param {number[][]} rows @param {number[][]} games [홈 칸, 원정 칸, 홈 골, 원정 골] @param key 추첨 씨앗
/
````

## src/career/transfer.js

### qmac. `const LOW = { tier: 2, last: 2 };`

````text
추천(recommend)이 보는 낮은 순위: 이 단계부터 끝에서 몇 자리까지인가. 경기를 정하지 않는 값이라 CB 가 아니라 여기 있다 (CB 가 바뀌면 진짜 경기를 다시 재야 한다)
````

### ujhx. `export function repOf(state) {`

````text
평판 0 … 100 (6.2). 시즌 도중에도 '지금까지의 평판' 으로 쓴다. 라운드가 많은 리그에서도 미션의 몫은 7라운드와 같고, 컵의 우승과 준우승이 더해진다 (TOP_SPEC 3.6, 5.4)
````

### thfc. `function _drawOffers(state, rep, mvp, own = null) {`

````text
제안을 뽑는다 (offer 흐름. own = 저장의 난수를 쓰지 않을 때의 난수 상태)
````

### yjxe. `const call = callOf(state), next = call ? call.tier : out.length ? tier + 1 : 0;`

````text
두 단계 위의 제안만 온 시즌에도 바로 위의 리그(초대장이 있으면 그 리그)의 제안이 하나 있다: 새 리그를 모르고 건너뛰는 일이 없다
````

### fdju. `function calledOffer(state, tier, goingUp, goingDown) {`

````text
초대한 리그(또는 건너뛸 뻔한 바로 위의 리그)의 제안 하나: 아래쪽 절반의 구단 가운데 하나. 난수 흐름은 쓰지 않는다 → [제안]
````

### bbyu. `export function _closeSeason(state, report = {}) {`

````text
마지막 경기 뒤: 순위 · 상금 · 약속 · 시즌 상 · 인기도 · 제안을 모두 정해 season.end 에 적는다. 결과는 여기서 저장되므로 다시 열어도 같다. report 를 주면 만든 기사의 갈래를 report.news 에 적는다
````

### htkb. `const stat = statOf(state.me.role, raw), award = awards.includes('best_player') ? 'best_pl`

````text
한 날에 기사 하나 (10.4): 2관왕, 더 올라갈 곳이 없는 우승(승격은 재계약 기사가 있다), 시즌 상
````

### vska. `const wasReady = (h, size) => h.rank === 1 || (h.rate - R.rateFrom) * R.rateMul + rankScor`

````text
옛 저장의 한 시즌이 지금의 문턱을 넘었을 만한가. 적어 둔 것은 순위와 평점뿐이라 기여와 미션은 CB.rep.past 로 어림한다
````

### ydsw. `export function setNumber(state, no) {`

````text
등 번호 바꾸기 → { ok, state }. 동료가 달고 있던 번호면 동료가 비켜 준다 (gen.js 의 mySquad)
````

### wkye. `export function wishesOf(state, offer) {`

````text
이 제안의 구단이 내미는 약속 셋 → [쉬움, 보통, 도전] 의 id | [] 약속이 없는 리그. 씨앗이 정하므로 다시 열어도 같다 (S-10)
````

### mvha. `export function wishOf(state) {`

````text
이번 시즌의 약속의 형편 → { id, need, now, left, state: 'on' | 'ok' | 'lost' } | null (S-9). 읽을 때마다 센다. now · left 는 순위의 약속이면 순위와 남은 계단이다
````

### ppxe. `export function joinClub(state, clubId) {`

````text
첫 구단에 들어간다 (선수 만들기 끝). 새 state 는 도장이 찍힐 때 저장한다.
→ { state, sign: { kind, club, tier, wage, games, no, fee }, article }
/
````

### xagr. `export function acceptOffer(state, index, { card = null, pick = null } = {}) {`

````text
시즌 끝의 제안을 받아들인다. index = season.end.offers 의 칸, card 고른 계약 카드 · pick 고른 약속(없으면 지금까지와 똑같다. 16.3) → joinClub 과 같은 모양
````

## src/data/career/avoid_hash.js

### vjdc. `export const AVOID = { m: 46632, k: 10, n: 3243, data: 'q8bz3PA8ryQh46GZvbQO7lkacsgavqdv36`

````text
블룸 필터 둘이다. 이름은 들어 있지 않고 되돌릴 수도 없다. m 칸 · k 번 · n 꼴, data 는 6칸씩 한 글자.
AVOID 는 사람이 적는 이름까지 보는 첫 목록, STOP 은 새 표의 사람만 보는 둘째 목록이다(4,540이름, 3% 는 우연히 걸린다). 평문은 둘 다 저장소 밖에 있다.
````

## src/data/career/body_balance.js

### pmsw. 파일의 머리

````text
셈은 src/career/body.js 가 한다. sim 에는 능력치도 곡선도 없으므로 여기 값을 고쳐도 sim 의 지문은 그대로다.
````

## src/data/career/career_balance.js

### nrgw. `export const ATTRS = Object.freeze(['footR', 'footL', 'dribble', 'shotPower', 'shotAcc', '`

````text
능력치 13개의 순서 (4.1 의 표 순서). 저장의 attr · gauge · apUsed 가 이 순서의 배열이다.
````

### ruht. `height2: [`

````text
1.5배 체격표 (GROW_SPEC 2.6, SHIP.body): 만들기와 몸 다시 정하기, me.rebuild 가 2 인 선수가 쓴다. 칸의 끝과 id 는 위의 두 표와 같고 줄마다 합이 0 이다. 옛 몸의 시작값은 언제나 위의 표로 센다
````

### dvph. `hand: {`

````text
훈련장의 상 (GROW_SPEC 4.3 · 4.14). growth.js 의 handTrain 과 ui/drills.js 가 함께 읽는다: 표는 이것 하나다
  gain 동 · 은 · 금의 막대(큰 쪽), sub 작은 쪽의 몫, cap 경기와 경기 사이에 받는 막대의 끝, coin 메달을 처음 딸 때마다
  drills 종목 → up [큰 쪽, 작은 쪽] ('weak' = 두 발 가운데 낮은 쪽), gk 골키퍼가 할 때의 up, medal 동 · 은 · 금의 점수 (drill_proof --medal), from 이 종목이 열리는 LEVEL (state.js)
````

### qhaq. `tiers: [`

````text
opp = 상대 다섯의 sim 능력치에 더하는 값(골키퍼는 defense 만). 종합 능력과 순위표에는 걸지 않고 컵의 상대는 받지 않는다. 빠르기가 가장 크게 듣는다: −2.5 는 달리기 6%쯤
  동네는 처음 하는 사람의 무대라 약하게 둔다. mix = 섞인 몫의 가운데, goals = 다른 구단끼리의 한 팀 한 경기의 골 (TOP_SPEC 6). 잰 값은 HOOKUP.md
5.1 + 6.1 + 6.3. n 리그 경기, cup 컵 평균 경기(어림), half 반 길이(초), W 수당, xf 경험치 배수, g · pcap 인기도, pneed 들어가는 인기도
````

### knaq. `crowd: { pull: 0.6, wobble: 0.15, rival: 0.15, last: 0.15 },`

````text
예상 관중: 두 팀의 순위(pull), 그날의 우연(wobble), 맞수전(rival), 마지막 라운드(last)를 더해 단계 범위 안에서 고른다. 1위끼리의 마지막 경기가 가장 많다
````

### qcyb. `gates: { abil: { up: 8, top: { gift: 80, light: 78, play: 80, full: 80 } }, min: 112, goal`

````text
15.4 의 문과 미션 달성률의 범위(쉬움 · 보통 · 도전, 스페셜 special). slack = 700판쯤 잴 때의 흔들림. human = AI 로 잰 줄이 사람 대신과 벌어져도 되는 %p. longEasy = 1.5배로 긴 경기에서 범위보다 쉬워도 되는 %p. winBy = 단계마다 따로 두는 승률. tools/career/real_sim.mjs --gate 가 진짜 시뮬레이션에서 잰 값(measured.json)을 여기에 댄다. 골은 60초 반 한 판에 두 팀을 더한 값, 나머지는 %
abil = 기술과 필살기를 든 선수의 문 (docs/SHOP_SPEC.md 10.4): up 은 기술 없이보다 오른 승률(%p), top 은 묶음마다의 천장(%)
````

## src/data/career/foe_balance.js

### nffx. 파일의 머리

````text
모두 제안이고 재어서 맞춘다 (17장). 시즌과 컵의 규칙 숫자는 season_balance.js 에 있다.
````

## src/data/career/gear.js

### rswp. `export const GEAR_SLOTS = Object.freeze(['hd', 'kt', 'ar', 'tt', 'sk', 'bt']);`

````text
상점의 자리 여섯과, 몸에 걸치는 칸 아홉 (state.gear.wear · def.gear). 문신만 칸이 넷이다: 오른팔 · 왼팔 · 다리 · 목
````

### dwsx. `hd('hd_rear', 'boot_e', '동네 모자', '골목 가게에서 가장 많이 팔린 초록 모자입니다.', 20, null, null, ['capA'], 2`

````text
머리. keepHair 머리카락을 누르지 않고 얹는다 · fringe 앞머리가 조금 보인다 · disc 원반처럼 난다 · clang 머리로 공을 맞히면 나는 소리와 높이
````

### rseu. `kt('kt_polo', 'boot_g', '깃 달린 유니폼', '구단의 색으로 깃과 단추를 달았습니다.', 220, null, null, ['collar'], `

````text
유니폼. 색은 구단의 것이고 우리 팀 다섯 명이 함께 입는다. shift 앞면의 평균색이 민무늬에서 움직이는 크기(kitDistance)
````

### vzcw. `tt('tt_bolt', '번개', '큰 번개가 한 줄기 내려옵니다.', 60, null, [['first', 1]], ANY, 'bolt'),`

````text
문신. 물로 붙이는 판박이라서 상표가 없다. 한 번 사면 맞는 자리 여러 곳에 함께 붙일 수 있다. art 는 TATTOOS 의 열쇠
````

### bxzt. `bt('bt_rear', 'boot_e', '시장 축구화', '왼쪽과 오른쪽의 색이 아주 조금 다릅니다.', 40, null, null, [], 0, { colo`

````text
신발. color 바탕 · left 왼쪽에 곱하는 색 · lace 끈의 색(false 면 끈이 없다) · logo 로고의 색 · mark 하나뿐인 덧그림
````

### nhwm. `export const gearName = (x) => (x.slot === 'tt' ? '${x.name} 문신' : x.name);`

````text
상점의 자리 밖에서 부르는 이름: '용 값이 모였습니다' 가 아니라 '용 문신 값이 모였습니다'
````

### nhhw. `export const SETS = deepFreeze([`

````text
kind 's' 작은 세트 | 'l' 전체 세트. 빨래날아가에는 작은 세트가 없다 (글 career.gear.set.lux)
````

### dynk. `export const KIT_LOOK = deepFreeze({ limit: 0.065, soft: 0.05, deep: 0.10, gold: '#C9A24A'`

````text
유니폼: 앞면의 평균색이 민무늬에서 limit 넘게 움직이면 깃과 로고만 바꾼다 (career.gear.kitLite). soft · deep 은 구단 첫 색에서 옮기는 몫
````

### syef. `export const TATTOO_INK = deepFreeze({ light: '#22304E', dark: '#120D18', contrast: 0.35, `

````text
문신: 색 하나. 밝은 살에는 light, 짙은 살에는 dark. 살과의 밝기 차이 · 테두리 · 가장 가는 선(픽셀)
````

### ydqq. `export const HAT_MOVE = deepFreeze({`

````text
모자가 움직이는 때 다섯 (3.5). 규칙은 모른다: 그림이 사건을 듣고, 시간은 worldDt 다. up m · tilt 도(뒤로는 음수) · ticks 다시 쓰는 때
````

### ehbf. `export const BOOT_FX = deepFreeze({`

````text
신발에서 튀는 조각 (3.6). 어떤 기술이 나와도 지우지 않는다. shape 는 gfx/fx/particles.js 의 모양, move 는 움직임의 이름, life 초
````

### fnss. `export const TATTOOS = deepFreeze({`

````text
문신의 그림: 38×62 칸. 그리는 차례 s 선(굵기 w) · f 채우기 · cut 살색으로 파내기 · dot 다시 채우기
````

### kxbk. `export const TEXT_GEAR = Object.freeze({`

````text
상점과 꾸미기의 글 (7.8). ui/career.js 가 addText 로 더한다. 스타일 탭의 이름은 있는 열쇠 career.style.entry 를 쓴다
````

## src/data/career/leagues.js

### jsgr. `export const teamName = (c) => (/(선수단|비빔단|구단|FC)$/.test(clubName(c)) ? clubName(c) : '${cl`

````text
기사의 {team}: 여쭤봐요 구단 · 계주 선수단 · 새총 FC. 이미 팀이라는 말로 끝나는 이름에는 덧붙이지 않는다
````

### eqyd. `export const leagueTag = (l) => (!l ? '' : l.place ? l.ko : l.short);`

````text
화면의 눈썹글 · 표 머리 · 제안 칸에 쓰는 리그 이름: '권역 리그' · '떡케이크 리그'. 뒤의 리그(place 가 있다)의 short 에는 '리그' 가 빠져 있어 온 이름을 쓴다
````

## src/data/career/leagues_later.js

### atdf. `const TIER = {`

````text
단계(CAREER_SPEC 5.1)와 나라. 해외 리그(6 – 8)는 승강이 아니라 제안으로 오간다: up · down 이 없다
````

### kwzn. `export const openLeagues = (tier) => {`

````text
이 단계까지의 리그와 구단 → { leagues, clubs }. 아직 열지 않은 리그로 올라가는 길(up)은 null 이다: 화면과 규칙은 up 이 없는 리그를 맨 위로 본다
````

## src/data/career/look_paint.js

### runa. 파일의 머리

````text
그림 코드(src/ui/career_art.js)에는 색을 적지 않는다. 3D 의 일반 선수도 이 표를 읽으면 그림과 경기의 색이 같다.
````

### pxwk. `export const SKIN_DRAWN = Object.freeze([null, '#E0B89F', '#D49F7A', '#BD815A', '#925D3E',`

````text
그려 낸 얼굴 · 고르는 칸의 살빛: 위의 색으로 칠한 3D 몸이 사진관의 빛에서 보이는 색
````

## src/data/career/loop.js

### vhyz. `yard: true,                                               // 선수 탭의 훈련장`

````text
시험판 11 (docs/GROW_SPEC.md 10.5). 켜는 판: yard · names 는 11.0(LEVEL 4), body · sp3 은 11.1(LEVEL 5), gk 는 11.2
````

### jthy. `const GOAL = { key: 'g', mul: 0.25, half: 0, txt: 'g' }, TEAM = { key: 't.g', mul: 0.07, h`

````text
gift 첫 계약에 주는 팔 물건. pay 포지션 → { key 세는 칸, mul 한 번의 배수, half 반을 골 없이 막은 값, txt 글 career.spon.pay.<txt> } | null 이면 제안하지 않는다
````

### pgxr. `export const NEW_KEYS = Object.freeze(['beat.spin', 'head', 'cap', 't.cap']);`

````text
counter.js 에 새로 더할 칸: 몸을 돌려 제치기 · 머리로 공 맞히기 · 모자 쓴 상대 넘어뜨리기 (내 선수 · 우리 팀)
````

### bsen. `export const STYLE_GIFT = deepFreeze({ style: 'dr_scissor', abil: 'ab_step' });`

````text
이 스타일을 가진 저장에는 이 기술을 값 없이 준다. 레벨이 모자라면 기술의 조건 레벨이 되는 때에 (4.11)
````

### xuzn. `export const SP_KINDS = deepFreeze({`

````text
종류마다 배울 수 있는 필살기: learn 수업에서 고르는 셋, shop 코인으로 더 파는 둘, best 포지션마다 처음 권하는 것. 첫째 종류의 learn 은 FIRST_SP.of 와 같다
````

### tmks. `export const SP_LESSONS = deepFreeze([`

````text
필살기 수업: LESSONS 와 같은 얼개이고 abil 대신 sp(종류)가 있다. LESSONS 에 섞지 않는다: 그 표를 읽는 곳(byAbil · priceNow · lessonsFor)은 줄마다 abil 이 있다고 본다
````

## src/data/career/missions.js

### ejja. `export const MISSION_RULE = Object.freeze({ far: 16, answer: 30, late: 20, quick: 10, chai`

````text
세는 곳(career/counter.js)이 쓰는 잣대: 중거리 슛(m) · 되갚는 골(초) · 막판(초) · 뺏고 바로(초) · 이어진 패스(번)
````

### ykwa. `export const MISSION_SKIP = Object.freeze({`

````text
리그에서 빼는 줄: 단계 → 포지션 → id 들. 너무 쉽거나 어려운 것 (mission_sim.mjs 로 잰다).
포지션과 수준마다 여덟 줄은 남긴다. 저장에 이미 걸린 셋은 그대로 끝까지 센다. 핫케이크부터는 늘 반 90초라 '도전' 을 50% 까지 받는다 (케이크는 40%)
/
````

### edut. `...(SHIP.gk ? [{ id: 'N80', kind: 'save', need: [['sv.fine', '=']], at: { GK: [2] }, hand:`

````text
골키퍼의 손 (GROW_SPEC 5.8). 등급은 잰 달성률대로다: 딱 맞는 때 1번은 능숙 27% · 가장 잘하는 손 67%, 2번은 5% · 33%.
내 손에서 시작한 골(N81 'sv.start', 7% 아래)과 나가서 덮치기(N82 'sv.out', 0%)는 거의 이룰 수 없어 내지 않는다. 글과 세는 칸은 있다
````

## src/data/career/name_rules.js

### wjsh. 파일의 머리

````text
부분 일치로 거른다. 멀쩡한 이름의 일부가 되는 낱말(노예림 · 장애리 · 홍어진 처럼)은 일부러 넣지 않았다.
````

## src/data/career/news_text.js

### bbcf. `export const MORE = {`

````text
둘째 문단 (T4 와 T5 의 구단: 구장과 서포터스가 있는 구단에만). 저장하지 않는다: 호수를 줄 수로 나눈 나머지가 고른다. 뒤에 더하면 옛 기사의 이 문단이 달라진다
````

### ygym. `export const SIDES = {`

````text
기사 옆에 붙는 작은 글 (지어낸 동네 이야기. 실제 상호 없음). {id} 는 wordplay.js 의 리그 · 구단 · 별의 이름이다. 저장된 기사가 차례 번호로 가리키므로 뒤에 더하기만 한다
````

### gydb. `export const SIDE_WHEN = { N1: { 8: 'run' }, N2: { 8: 'open' }, N3: { 0: 'open', 7: 'run' `

````text
아무 날에나 맞지 않는 소식 { 틀: { 번호: 'open' 시즌을 여는 기사에만 | 'run' 시즌이 가는 동안에만 } }
````

## src/data/career/people.js

### qfjy. 파일의 머리

````text
state.names(이 시즌의 사람을 만든 표의 판)가 1 이상인 저장에서만 career/gen.js 의 dress 가 읽는다. 옛 무게(CB.gen.look)와 옛 묶음(names.js)은 고치지 않는다: 있는 저장의 동료가 바뀐다.
한 번 보낸 판의 무게와 이름은 고치지 않는다. 고치면 v 를 하나 올린다. 이름의 뜻과 뺀 낱말의 까닭은 명세 6.5
````

### wcqj. `const look = (text) => { const [skin, hair, hairCol, beard] = text.split('|').map((x) => x`

````text
백 가운데 몇: 피부 톤 1 ~ 5 | 머리 모양 0 ~ 11 | 머리 색 0 ~ 7 | 수염 없음 · 덥수룩한 · 콧수염 · 까칠한
````

## src/data/career/season_balance.js

### wjnx. 파일의 머리

````text
재어서 맞추는 상대의 숫자는 foe_balance.js 에 있다. W = 그 리그의 수당 (career_balance.js 의 tiers[].W).
````

### wxgm. `export const SX = deepFreeze({`

````text
SB 의 칸은 18.5 에서 굳은 모양이라(tools/check.mjs 가 센다) 만들면서 더 필요해진 숫자는 따로 둔다
````

### vugh. `export const WISHES = deepFreeze([`

````text
이번 시즌의 약속 (5.2). lv 0 쉬움 · 1 보통 · 2 도전. n 단계 → 이룰 수(순위면 그 순위 안, 이기는 약속이면 경기 수), by 포지션 → 단계 → 이룰 수.
V01 과 V05 는 재고 나서 자리를 바꿨다: 여덟 구단의 4위 안은 92%, 3위 안은 86% 로 이뤄져서 3위 안이 쉬움, 2위 안(72%)이 보통이다. 수는 tools/career/career_sim.mjs --book 으로 맞췄다 (문 K3)
when: 'cup' 컵에 나가는 시즌에만 · 'rival' 맞수가 같은 리그에 있을 때만 · 'last' 지난 시즌에도 이 리그에 있던 구단이 나를 빼고 셋 이상일 때만
/
````

### fmjr. `export const AWARDS = deepFreeze(['top_scorer', 'best_assist', 'best_defender', 'best_keep`

````text
시즌 상의 id: 표의 차례다 (5.3). 신문은 받은 상 가운데 가장 위의 하나로 쓰되 best_player 가 있으면 언제나 그것이다
````

## src/data/career/specials.js

### fkyx. `{ id: 'P01', tier: PRO, win: true, gap: '=', n: 2, need: [['t.g.first', 1]], prize: { coin`

````text
프로 (떡케이크 리그부터. 핫케이크 리그의 경기는 반 90초라 long · wide 가 그 리그의 숫자다)
````

## src/data/career/text_career.js

### dpga. 파일의 머리

````text
화면은 도전 모드를 열 때 addText(TEXT_CAREER) 로 얹고 t('career.…') 로 읽는다(src/ui/text.js 의 규칙 그대로: {자리}, 가운뎃점 없음).
규칙 모듈이 돌려주는 코드(name.err · note · offer 의 kind …)의 글자도 모두 여기에 있다.
````

## src/data/career/text_missions.js

### mpwx. `'career.special.Q01a.who': '전력 분석관', 'career.special.Q01a.t': '약점 노트', 'career.special.Q01`

````text
── 컵케이크 · 케이크 리그와 골이야컵의 스페셜 (TOP_SPEC 14.4) ── Q01a … Q01f 상대의 색깔마다, Q02 · Q03 별, Q04 원정, Q05 이어 하기, Q06 새 시즌, K01 … K08 컵의 날에만
````

## src/data/career/text_screens.js

### wyyv. `'career.vs.lost': '지난번에 {a} 대 {b|으로} 진 상대입니다. 지금까지 {w}승 {d}무 {l}패.', 'career.vs.all': '지금까`

````text
상대와의 기록 · 상대의 색깔 (POLISH_SPEC 6.2 · 6.3. 구단과 색깔의 짝은 club_style.js)
````

### skpa. `'career.style.title': '스타일 상점', 'career.style.entry': '스타일', 'career.style.tab.cele': '세리머`

````text
스타일 상점 (물건의 이름과 설명은 styles.js, 별의 이름은 wordplay.js)
````

## src/data/career/text_top.js

### gvyd. 파일의 머리

````text
구장의 이름과 관중 수(career.stage.*)는 골이야컵에서도 쓴다. 타이틀은 이 파일을 받지 않는다 (ui/career.js 의 open 이 addText 로 넣는다).
````

## src/data/career/venues.js

### ttqx. `export const CROWD_PALETTE = Object.freeze({`

````text
구경꾼의 옷과 머리 색. 살색은 선수와 같은 다섯 가지(look_paint.js 의 SKIN)를 쓴다
````

### btek. `const NEAR_HEDGE = [-27, -19, -11, -3, 9, 17, 25].map((x, i) => ['venue_hedge', x, 21.6 + `

````text
카메라 쪽 울타리 (z 21.6, 드나드는 자리 하나를 비운다)와 두 끝의 모서리
````

### avsr. `const BIG_NAME = '{city} 종합 운동장';`

````text
줄이 없는 단계(핫케이크 리그부터)의 이름. 모습은 지금의 큰 경기장이고, 이름만 홈 구단의 도시를 단다
````

### gbcv. `export function crowdLoudness(n) {`

````text
관중 수 → 함성의 크기 0 … 1 (12명 0.17 · 30명 0.27 · 150명 0.49 · 300명 0.6 · 3천 명 1). 0명이면 0
````

## src/data/career/wordplay.js

### hweq. `export const WP_PAPERS = {`

````text
신문 이름. 칸은 news_text.js 의 PAPERS 와 같고 N0 · N1 은 거기에 있다. {city} 에는 구단의 town 을 넣는다
````

### gfwz. `export const WP_BOOTS = [`

````text
옷과 신발의 상표 (꾸미기 상점 · 후원). 농담 · 구호 · 색 · 로고는 gear.js 의 BRANDS 에 있다. id 는 저장에 남으므로 바꾸지 않고, 새 상표는 뒤에 더한다
````

## src/ui/career.js

### cacf. `const placeAt = (ui, env, place, result) => { const S = env.state; if (ui.ctx.bus) ui.ctx.`

````text
소리에게 지금 자리를 알린다 (audio/index.js _homeTrack): 동네와 지역의 화면에는 트로트가 흐른다. place 가 없으면 메뉴 곡으로
````

### vvkn. `async function save(ui, env, state, how = '') {`

````text
문서 하나를 쓴다. how: '' | 'season'(백업 먼저) | 'kickoff'. 막히면 묻고, 다른 기기의 것을 고르면 그 문서로 바꾼다
````

### zcpm. `function saveSoft(ui, env, state, o) { env.state = state; env.store.write(idOf(env.slot), `

````text
화면을 멈추지 않는 저장. 막히면 붉은 표시가 남고, 다음 저장 때 묻는다.
o = 저장소에 넘기는 것: 훈련장의 상은 경기 장면 위에서 적으므로 { kickoff: true } 로 경기 중의 멈춤을 지난다. 넘기지 않으면 저장소가 말없이 거절하고, 앱을 끄면 메달이 사라진다 (판정 SAVE-1)
````

### qgmd. `function veteran(ui, state) {`

````text
이미 세 경기를 뛴 사람에게는 첫 경기 안내를 하지 않는다 ('처음 안내 다시 보기' 를 누른 사람은 본다)
````

### hjvh. `async function load(ui, env, slot) {`

````text
칸을 연다 → state | null. 규칙이 열지 못하면 사본으로, 그것도 안 되면 지우지 않고 할 일을 묻는다
````

### numg. `async function firstClub(ui, env) {`

````text
선수는 있는데 구단이 없는 저장: 첫 팀 고르기부터 이어 간다 → 팀에 들어갔는가
````

### tbgp. `async function tryOut(ui, env, id) {`

````text
30초 써 보기 (SHOP_SPEC 4.13). 저장에는 적지 않고, 끝나면 afterTry 가 상점의 그 기술로 돌아온다
````

### wsay. `async function yard(ui, env, focus = '') {`

````text
훈련장 (GROW_SPEC 4장): 고른 종목의 Intent, 닫으면 null. 상은 screens/drill.js 가 save 로 적는다
````

### ehqg. `export async function afterYard(ui, intent, toMenu = () => runFlow(ui, 'menu')) {`

````text
훈련장의 경기가 끝났거나 그만두었다 (flow.afterMatch) → 카드로, 거기서 나가면 선수 탭으로
````

### afgq. `function coachOf(env, summary, c, { mission, special }) {`

````text
진 까닭 한 줄 (ui/coach.js): 보일 때 한 번만 고르고, 바로 전의 까닭은 이 시즌 동안만 기억한다 (저장하지 않는다)
````

### upar. `const setLevel = (ui, env) => (v) => { saveSoft(ui, env, setOption(env.state, 'level', v))`

````text
난이도의 칸을 바꾼다 (-1 | 'soft' | 0 | 1): 화면의 '다음 경기는 조금 쉽게' 와 '되돌리기' → 새 state
````

### zbcb. `async function play(ui, env, at, then = null) {`

````text
허브에서 경기까지. at = 'hub' | 'pre' | 'end' | 'player' | 'league', then = 포인트를 쓰고 갈 곳 → Intent | null(칸 고르기로)
````

### jdew. `async function autoAsk(ui, env) {`

````text
빠른 시작한 선수에게 한 번만 묻는다: 포인트를 직접 나눌까, 맡길까 → 맡겨서 다 썼는가
````

## src/ui/career_art.js

### vkkb. 파일의 머리

````text
사람은 여기서 그리지 않는다: 외형을 고르는 화면에는 경기의 그 몸이 선다 (src/gfx/lookroom.js).
색은 모두 데이터(src/data/career/look_paint.js · leagues.js)에서 오고 여기서는 섞기만 한다. 그림은 모두 SVG 라 어느 크기에서도 또렷하다.
````

### ncdc. `function dye(m, color, W, H) {`

````text
천의 밝기를 살려 색을 입힌다: 어두운 천이라 흰 옷이 잿빛이 되지 않게 색이 밝을수록 천을 먼저 밝힌다
````

### pjzu. `function weave(g, pattern, W, H) {`

````text
무늬의 길. 1 세로 줄 · 2 가로 줄 · 3 어깨띠. 줄은 몸을 따라 조금 휜다. 이름과 번호가 앉는 가운데는 비워 둔다(진짜 등판처럼 줄이 그 자리를 비켜 간다)
````

### dfgf. `function bought(id, W, H) {`

````text
산 유니폼의 무늬를 등판에 (SHOP_SPEC 3.3. 몸에 칠하는 것은 gfx/chars/gear.js 의 shirtPanel): 몸판을 너비 112 의 눈금으로 보고 [둘째 색의 자리, 옮긴 색의 자리] 의 길을 만든다. 줄은 이름과 번호의 자리를 비켜 간다
````

### xzxd. `export async function dressShirt(kit, m) {`

````text
구단의 등판을 칠한 캔버스. kit = kitOf(구단, 산 유니폼), m = 회색 천 그림. 큰 그림을 여러 번 겹쳐 칠하는 일이라 한 겹마다 자리를 내준다
````

### etfj. `export function cupMark(cls = '', small = false) {`

````text
골이야컵의 문장 (TOP_SPEC 8.7): 두 손잡이는 번쩍 든 두 팔, 몸통은 입을 벌려 외치는 축구공, 아래에 이름 리본. 금 · 짙은 남색 · 흰색 셋뿐이다.
대진표 · 경기 전 · 기사 · 기록실이 함께 쓴다. small = 일정 띠와 점수판처럼 작은 자리: 읽히지 않는 리본의 글을 빼고 굵게
/
````

### hjxq. `export function signature(name) {`

````text
이름을 펜으로 쓴 서명 → { svg, strokes: [길이 있는 <path>], text(영문이면 true) }. 획마다 pathLength 1 이라 CSS 로 차례차례 긋는다.
한글 이름은 획 글자, 그 밖의 이름은 기운 글자를 왼쪽부터 드러낸다.
/
````

### ncng. `export const clubArt = Object.freeze({`

````text
경기 쪽(로딩 화면 · HUD)이 구단의 문장을 그리는 이음매. career.js 가 ui.clubArt 로 건다 (docs/career/HOOKUP.md U절). 얼굴은 언제나 경기의 그 몸이다 (ctx.portraits)
/
````

### ptpc. `crest(id, parent, cls = 'cr-load-crest') {`

````text
구단 id → 문장을 부모의 맨 앞에 단다. 구단이 아니면 거짓. cls = 크기를 정하는 클래스 (로딩의 작은 문장, VS 의 큰 문장 cr-vsbig-crest)
````

## src/ui/career_keys.js

### qafe. 파일의 머리

````text
패드와 손가락으로 이름을 적는다. 한글 두벌식(낱자를 모아 음절로)과 영문. 키보드가 있으면 쓰지 않는다: 이름 칸에 바로 적는다.
compose 는 순수 함수라 노드에서 그대로 시험한다 (tools/career/flow_proof.mjs keys).
````

### hhse. `export function compose(list, fits = null) {`

````text
낱자 목록 → 글자. 낱자가 아닌 것(빈칸 · 영문)은 그대로. fits(글자) = 쓸 수 있는 음절인가: 겹받침이 쓸 수 없는 글자(갌 …)를 만들면 붙이지 않고 다음 글자로 넘긴다
````

### zxzh. `export function keysScreen(ui, { value = '', title, note = '', max = 8, latin = false, onl`

````text
글자판 화면 → Promise<적은 글 | null(취소)>. o = { value, title, note, max, latin(처음부터 영문), only: 'en'(대문자만), club(그 팀의 옷에 적힌다), no }
/
````

### zrty. `const key = (row, lab, cls, act, k) => {`

````text
글쇠 하나. 손가락은 닿는 순간 적힌다(두 엄지로 빠르게 쳐도 빠지지 않게), 패드 · 자판은 결정으로
````

## src/ui/career_view.js

### vusp. 파일의 머리

````text
규칙은 src/career/** 에 있다. 여기는 그 값을 화면의 말로 옮길 뿐이고 문서를 바꾸지 않는다.
````

### ysge. `export function needText(st, rep) {`

````text
위에서 제안이 오려면 무엇이 모자라는가 → 글 | null(위 무대가 없거나 이미 넉넉하다). rep = 시즌 끝의 평판
````

### wmsq. `export function vsText(st, foe, rival = false) {`

````text
올 사람의 수. 떡케이크 리그부터는 구경꾼이 아니라 관중이다
상대와의 지난 기록 한 줄 (POLISH_SPEC 6.2). 옛 저장은 지난 시즌의 상대를 모른다: 그때는 '처음 만나는 상대' 라고 말하지 않는다 → ''
````

### gwgh. `export const popText = (v) => (Math.floor(v * 10 + 1e-6) / 10).toFixed(1);`

````text
인기도의 글: 소수 한 자리까지, 늘 내림 (문턱에 닿기 전에 닿은 것처럼 보이지 않게). 어느 화면에서나 이것으로 적는다
````

### umrh. `export const scoutLine = (sc) => (sc.call ? t('career.scout.soon') : !sc.ready || sc.rep <`

````text
위 리그의 제안까지 남은 것 한 줄: 평판이 먼저, 그다음 인기도, 둘 다 찼으면 이대로 마치면 된다 (제안은 시즌이 끝나야 온다)
````

### zgap. `export function goalText(st) {`

````text
맨 위 리그에서의 목표 둘: 우승(지난 시즌까지 잇달아 우승했으면 'n년 연속 우승'), 그리고 내 포지션의 상
````

## src/ui/screens/career_abil.js

### umkk. 파일의 머리

````text
위의 칸 넷이 갈래, 그 아래가 기술, 맨 아래가 듣고 있는 수업이다. '바꾸기'를 누르면 목록 자리에 수업이 나온다. 규칙은 career/{ability,loop}.js.
필살기는 첫째 · 둘째 · 셋째가 먼저 서고, 하나를 누르면 그 종류의 목록이다. 첫 필살기를 고르기 전과 골키퍼는 바로 목록이다.
params = { state, save(state), focus(먼저 보일 기술, 필살기, 'sp', 필살기의 종류) } → 'back' | 'shop.gear' | 'shop.style' | { try: id }
````

### qnrx. `const markWhere = (was, now) => (kindsOn(was).length < 2 && kindsOn(now).length > 1 && !no`

````text
처음으로 둘을 함께 꼈다: 어디서 무엇이 나가는지를 다음 경기 앞에서 한 번 알린다 (career_prematch.js)
````

### bzbn. `function spotOf(k) {`

````text
필살기 칸 하나의 형편 → { id 칸, sp 낀 것, kind, is: 'shut' 레벨이 아직 | 'lesson' 수업부터 | 'pick' 셋 가운데 고를 차례 | 'on' | 'off' 비워 둔 칸 }
````

## src/ui/screens/career_body.js

### ppug. 파일의 머리

````text
셈은 career/body.js 의 rebuildPlan · applyRebuild 둘뿐이다. 저장은 부른 쪽(ui/career.js)이 한다. 마지막 걸음에서 확인하기 전에는 언제든 나갈 수 있고 권리(me.rebuild 1)는 남는다.
모양은 만들기의 넷째 · 여섯째 걸음(career_create.js)과 같다: 같은 클래스를 쓴다.
````

### rzfu. `export default async function careerBody(ui, { state: st }) {`

````text
→ { ok: true, state } | null(그만둠). 단추는 SHIP.body 이고 me.rebuild === 1 일 때만 보인다 (career_player.js)
````

### qtgk. `function bodyStep(ui, st, d) {`

````text
첫째: 키, 몸무게, 주발. 몸이 바뀌면 나눠 둔 점수는 추천대로 다시 나눈다
````

### pgde. `one();`

````text
방은 하나다: 앞의 몸을 다 그리면 새 손잡이를 열고, 앞의 캔버스에는 마지막 그림이 남는다 (gfx/lookroom.js open)
````

## src/ui/screens/career_book.js

### ktsy. 파일의 머리

````text
'선수' 탭의 '기록장' 에서 온다. 읽기만 한다: 적는 일은 career/book.js 가 경기와 시즌이 끝날 때 한다. params = { state } → 닫히면 끝
````

## src/ui/screens/career_create.js

### fgve. 파일의 머리

````text
걸음마다 화면 하나(ui.screen)다. 왼쪽에 걸음의 차례, 가운데에서 고르고, 오른쪽 그림이 고르는 대로 바뀐다.
다음 걸음은 결정 판 또는 next(E · RB), 앞 걸음은 뒤로 또는 prev(Q · LB). 첫 팀까지 고르면 초안을 돌려준다.
````

### enjs. `function step(ui, o, fill) {`

````text
걸음 하나의 틀. o = { step: 's1' …, quick, focus, check() → true | 막힘, alt(kit), solo: 단추 글(만들기 밖에서 이 걸음만), club, title }. fill(가운데 칸, kit, { go, s })
````

### hfdn. `const fault = () => {`

````text
지금 이름의 탈: null | { code, soft(한 번 묻고 받아 준다), back(유니폼 이름의 탈) }. 못 쓰는 것이 먼저, 실존 선수와 같은 것은 그다음
````

### hccb. `const ten = (k) => { const n = k > 0 ? Math.min(99, d.no + 10 - (d.no % 10)) : Math.max(1,`

````text
길게 누르는 동안: 처음 몇 번은 하나씩, 그다음은 10, 20, 30 … 으로 건너뛴다. 끝(1 · 99)에서 멈춘다
````

### wkts. `export async function careerName(ui, { state: st, club, open }) {`

````text
시작한 뒤에 이름과 등 번호를 고친다 (만들기의 둘째 걸음). 동료의 번호를 고르면 동료가 비켜 준다. open = 이름도 바꿀 수 있는 때인가 → { name, nameEn, no } | null
````

### tpqu. `function sizeOf({ h, w }) {`

````text
몸의 한 줄 (GROW_SPEC 8.5). 둘이 엇갈리면(작고 단단함, 크고 마름) 가운데다
````

### wtyr. `export function playerCard(ui, parent, p) {`

````text
선수 카드의 속: 종합 · 이름 · 몸 · 능력치. p = { ovr, role, foot, name, nameEn, nation, h, w, attr } → 종합 숫자 요소
````

### nxkt. `export function clubStep(ui, d, clubs, pick) {`

````text
첫 팀 고르기 → { go: 'next', club } | { go: 'back' }. 구단이 없는 저장을 열 때는 이 걸음만 쓴다 (../career.js 의 firstClub). d 에서는 이름과 등 번호만 본다
````

### uvhj. `export default async function careerCreate(ui, { seed, clubs = null, from = null }) {`

````text
만들기 전체 → { draft, club, quick(빠른 시작으로 골랐다) } | null(그만둠). params = { seed, clubs: [{ id, rank }] (지난 시즌 순위), from: 앞의 답 }
/
````

### zank. `const x = d.name || env.asked ? null : suggestName(d.nation, '${env.seed}.first');       /`

````text
추천 이름을 적어 두고 초점은 이름 칸에 둔다 (Enter 를 누르면 통째로 골라져 바로 자기 이름을 적는다)
````

## src/ui/screens/career_cup.js

### vpfb. 파일의 머리

````text
이 파일은 늦게 받는다: 흐름은 src/ui/career.js 의 cupScreens, 구단 화면과 리그 탭은 career_parts.js 의 openBoard 가 처음 열 때 받는다. 바로 들이는 화면은 없다.
왼쪽에서 오른쪽으로 8강 넷 · 4강 둘 · 결승 하나. 진 구단은 색이 빠지고 이긴 구단만 색이 남는다. 아직 오지 않은 날의 칸은 비어 있고 언제 열리는지만 적는다.
````

### mtgz. `function drawBoard(kit, parent, board, me, league) {`

````text
대진표를 그린다. league(id) → 다른 리그에서 온 구단의 리그 이름 | '' → { el, cols: 줄마다의 상자 }
````

### zdax. `export async function careerCupWin(ui, { state: st, report }) {`

````text
컵 우승의 장면: 우리 유니폼 앞에 우승컵(ui/trophy.webp)이 0.26초에 내려앉고 이긴 글이 지나간다. params = { state(적용 뒤), report } → 'next'.
저장은 이미 끝나 있다. 두드리면 넘어가고, 1면은 부른 쪽이 이어서 연다. 처음 0.5초의 누름은 흘린다
/
````

## src/ui/screens/career_file.js

### hmhd. `export function whenText(sec, full = false, now = new Date()) {`

````text
초 → '오늘 오후 3시 12분'. full = 언제 읽어도 되게 날짜까지 (저장 파일의 첫머리)
````

### rfbj. `export function ask(ui, { title, body, rows, back = null }) {`

````text
고를 것 몇 개로 묻는 창 → 고른 값. 방금 닫은 화면이 아직 떠 있으면 그 위에서 묻는다. rows = [[값, 글의 열쇠, 처음 고른 칸]]. 뒤로는 back 값(없으면 뒤로가 없다)
````

### mpwf. `export function askHost() {`

````text
앱에게 내려받기를 미리 물어 둔다. 기다리지 않는다. 안 된다던 것은 다음에 다시 묻는다
````

### emdv. `async function fileOf(box, extra) {`

````text
저장 파일의 글: 사람이 읽는 몇 줄과 코드들. 파일에 정말 든 선수만 센다: 칸 요약은 지금 읽히지 않는 선수도 알고 있다
````

### qkaz. `export async function keepFile(ui, box, { slot = 0, doc = null, err = null } = {}) {`

````text
slot · doc = 지금 하고 있는 선수(허브에서). err = 방금 막힌 저장(다시 쓰지 않고 파일만 내준다)
````

### avvy. `function hand(api, name = got.name) {`

````text
앱에 파일을 건넨다. 사람이 그만두면(declined) 아무 말도 하지 않는다
````

### nunr. `export function codeScreen(ui, text, sum = null, why = '') {`

````text
코드를 글 상자에 보인다: 복사하기 · 뒤로. why 'nofile' = 파일을 만들 수 없어 저절로 온 것
````

### vmmb. `function goneOf(text, { slots, torn }) {`

````text
파일에 있었는데 읽지 못한 선수들 → [이름 | '']. 첫머리의 줄('1번 칸: 이름, …')과, 코드가 깨진 칸의 번호로 안다
````

### jzec. `done = done.concat(r.done); all.push(...r.done);`

````text
가운데서 막혔다: 들어간 칸과 막힌 칸을 지금 모습대로 다시 놓고, 남은 선수만 다시 넣게 한다
````

### symf. `function placeScreen(ui, box, { file, rows, plan, seen, said, into, way }) {`

````text
파일에 든 선수마다 한 줄: 왼쪽에 그 선수, 오른쪽에 갈 곳. 고를 것이 있으면 나란히 놓고 하얀 칸이 고른 것이다 → { done } | null
said = 방금 막힌 까닭 (한 칸도 못 바꿨거나, 몇 명만 들어갔다). into = 이미 들어간 칸들. way = 'file' | 'paste'
````

## src/ui/screens/career_hub.js

### qtrp. `export function newsCards(ui, kit, list, saw) {`

````text
소식 한 장 (GROW_SPEC 8.7): 사람이 닫는 순간 그 표시를 지운다 (saw). 앱이 꺼지면 다음에 다시 뜬다.
list = [[지울 열쇠들, 글들, 훈련장으로 가는 값], …] 를 한 장씩. 한 번에 두 장을 넘기지 않는다. 셋째가 있으면 '훈련장 가기' 단추가 붙고, 누르면 그 값으로 화면을 닫는다
/
````

### kqmm. `function hubNews(st) {`

````text
허브가 알릴 것. 11.1 의 장이 있으면 훈련장 이야기(up.110)는 선수 탭으로 미룬다. 'up.rebuild' 도 그때까지 남는다
````

### cdcv. `function calendarStrip(ui, kit, parent, st) {`

````text
일정 띠: 지난 경기의 결과, 다음 경기, 컵의 날(금색 칸).
누르면 'tab.league', 컵의 칸이면 'board'. 컵에 나가지 않는 리그에는 끝에 잠긴 칸이 하나 있다
/
````

### gjeb. `function paperLines(st) {`

````text
오늘의 신문: 오늘 기사의 제목이 먼저, 한 줄은 그 아래에 (10.5) → [큰 줄, 작은 줄] | null
````

### swcm. `function shopCall(st, over) {`

````text
상점에서 지금 할 일 하나 (SHOP_SPEC 5.6): 후원 제안 → 비어 있는 필살기나 기술 칸 → 듣고 있는 수업.
→ { value 누르면 갈 곳, a 큰 글, b 작은 글, mark 상표, abil 배우는 기술, bar 0…1 } | null
/
````

### tmaj. `function medalCall(st) {`

````text
다른 할 일이 없는 날의 못 딴 연습 메달 하나, 라운드마다 다르게 (1.5) → { drill 과제, m 메달 1 … 3 } | null
````

### wbya. `const sp = pre && pre.special, tip = call && sp ? null : st.season.tip, todo = sp || call `

````text
감독님의 말씀 → 상점에서 지금 할 일 → 이번 시즌에 바라볼 것. 시즌이 끝났으면 기다리는 제안
````

### jgdf. `export function careerCall(ui, { state: st }) {`

````text
초대장의 창 (SHOP_SPEC 7.1). 고른 답을 한 번 더 누르거나 결정 판을 누르면 정해진다.
골라져 있는 것은 잃을 것이 없는 '다 뛰기' 다. → 'stay' | 'now'
/
````

## src/ui/screens/career_league.js

### drub. `tr[0].classList.add('cr-tr-top');`

````text
1위의 금색, 올라가는 자리 아래의 초록 선, 내려가는 자리 위의 붉은 선. 위나 아래의 리그가 없으면 그 선도 없다
````

### ydpm. `function fixturesPage(kit, box, st) {`

````text
일정: 라운드마다 한 칸, 마지막 칸은 골이야컵(내 경기와 대진표로 가는 단추) → 누르는 칸들
````

## src/ui/screens/career_parts.js

### cpnq. 파일의 머리

````text
틀과 고르기는 ../stagekit.js 의 것이고(docs/UI_KIT.md), 모양은 css/career.css 다. 여기의 클래스는 cr- 로 시작한다.
````

### bxuh. `export function tintOf(club) {`

````text
구단의 한 색과 그 위의 글자색. 흰 팀 · 검은 팀은 둘째 색을 쓰고, 글자가 4.6 배로 읽히지 않는 색은 조금 어둡게 한다
````

### rumm. `export const groundOf = (tier) => ['dawn', 'town', 'town', 'night', 'night'][tier] || 'tun`

````text
리그가 오르면 뒤 그림도 자란다: 흙 운동장(동네) → 작은 경기장(권역 · 떡케이크) → 밤의 큰 경기장(핫케이크 · 컵케이크) → 입장 통로(케이크부터)
````

### uepj. `export function stakeText(st) {`

````text
지금 걸린 것 한 줄 (S-8) → 글 | ''. 떡케이크 앞의 리그에서는 우승이 걸린 날에만
````

### crad. `export function shirtOf(kit, parent, o) {`

````text
등판. o = { club(없으면 흰 연습복), gear(입은 산 유니폼의 id), name, no, w(u) } → { el, set({ club, gear, name, no, w }) }. 무늬는 구단이나 산 유니폼의 것
````

### upbc. `export function careerBar(kit, st, o = {}) {`

````text
구단의 위 띠: 문장 · 구단 이름 · 이름표 셋(또는 덧말) · 레벨과 코인. o = { tab, note, memory, keep(저장하기 단추), back } → { bar, coin, lv }
````

### ccns. `export function tableRows(st, n = 8) {`

````text
구단 화면의 순위표에 보일 줄 → [줄들, 건너뛴 자리의 번호 | -1]. 열두 구단이어도 여덟 줄: 1위와, 내 줄을 낀 일곱 줄
````

### vnma. `export function leagueTable(kit, parent, st, rows, full) {`

````text
순위표. 우리 팀 줄만 구단 색이고, 팀 이름 위의 머리글이 리그의 이름이다. full = 승 무 패까지
````

### tahx. `export function softTip(kit, parent, { say, was, set, open = () => true, changed = null })`

````text
난이도의 제안 (POLISH_SPEC 6.1): 글과 단추 하나. 경기 기록 · 운동장 · 경기 앞이 함께 쓴다. 누르면 '되돌리기' 로 바뀌고, 초점은 결정 판에 남는다.
o = { say 글의 열쇠, was 지금의 난이도 칸, set(칸) → 새 state, open() 누름을 받을 때인가, changed(새 state) }
/
````

### abcn. `export function reel(kit) {`

````text
차례로 터지는 장면들. at(ms, fn(fast)) 로 걸고 skip() 이면 남은 것을 한꺼번에 끝까지 (fast = true).
count(요소, 처음, 끝, ms, { fmt, tick }) 도는 숫자, sweep(ms, fn(0 … 1)) 차오르는 막대. skip 이면 바로 끝
/
````

### qusz. `export function strike(kit, big, small, ms = 620, top = '') {`

````text
한 방: 화면을 가로지르는 색 띠에 큰 글. 눌러도 뒤 화면이 받는다. 움직임 줄이기면 잠깐 떴다 사라진다. top = 큰 글 위의 작은 글
````

### wmer. `export function holdOn(kit, node, o) {`

````text
결정 판을 꾹 누르는 판으로 만든다: ms 동안 눌러야 끝난다. 놓으면 네 배로 빨리 되돌아간다. 손가락 · Enter · 패드 A 모두.
o = { ms, ready() → 지금 누를 수 있는가, start(), step(0 … 1), done(), tap(): 짧게 눌렀다 뗐다 }. 판의 press 에 돌려주는 함수를 건다
/
````

### gdzc. `export function attrRow(kit, group, o) {`

````text
능력치 하나: 이름 · 막대 · 값. 고른 줄에서만 − + 가 나온다. o = { key, label, value, max, cap, locked, tag, step(±1) → 바뀌었는가 | null, onFocus }
→ { it, set(값, 늘어난 몫) }
/
````

### hbcs. `export function lookRows(kit, list, look, onChange, onView, own = []) {`

````text
own = 가진 축구화 색: 스페셜 미션으로만 받는 색은 받은 것만 보인다
look 을 그 자리에서 바꾸고 onChange(열쇠) 를, 줄을 고르면 onView(열쇠) 를 부른다. 색은 칸에서, 얼굴과 머리 모양은 화살표로 → 다시 그리는 함수(무작위로 바꾼 뒤)
````

### xmgm. `const LOOK_TABS = [['face', ['skin', 'face', 'brow', 'hair', 'hairCol', 'beard']], ['wear'`

````text
외형 방의 이름표 둘과 줄 (GROW_SPEC 6.10). 이름표는 위 띠에 선다. 염색 셋은 머리 색 줄의 끝 세 칸이고, 머리 색의 값은 그대로 남는다
````

### cmsf. `export const lookView = (key) => (['face', 'hair', 'hairCol', 'brow', 'beard'].includes(ke`

````text
외형의 줄 → 선수를 보는 자리: 얼굴과 머리는 가까이에서, 축구화는 발 앞에서
````

### uvqr. `export function spinRoom(kit, box, of, turned) {`

````text
옆으로 밀면 방의 선수가 돌고, 튕기듯 놓으면 조금 더 돈다. of() → 방(아직 없으면 null), turned() 는 돌 때마다
````

### hcgq. `export function bodyOf(ui, kit, parent, of, club, { ruler = false, cls = '' } = {}) {`

````text
오른쪽에 선 진짜 선수 (gfx/lookroom.js — 경기의 그 몸). of() → 지금의 선수. 돌려주는 함수에 보는 자리('body' · 'head' · 'feet' · 'tall')를 준다. 옆으로 밀면 돈다.
3D 가 없는 실행(시험대)에서는 빈 자리다. o = { ruler: 키 눈금, cls }
/
````

## src/ui/screens/career_player.js

### wmnv. `const R = kit.enter(el('div', 'cr-me-r', s), 'right');`

````text
오른쪽: 내 유니폼과 지금의 나 — 방금 무언가 했으면 그 결과가 그 자리에 선다
````

### bjme. `const numOf = (m, id, a, b) => { if (id === 'keeper' && m.role !== 'GK') return null; cons`

````text
이 값일 때의 경기 속 숫자 { n, unit, text } | null. b = 곁에 함께 보일 값. 필드 선수의 골키퍼에는 숫자가 없다 (2.4)
````

### adfu. `function gains(kit, rl, parent, told, m, role) {`

````text
방금 한 일의 결과: 포인트를 쓴 뒤에는 올린 능력치의 숫자(11.1 앞에는 값 넷)의 전과 뒤, 훈련한 뒤에는 능력치와 막대
````

### pfss. `const feel = (k, id, was, now) => {`

````text
능력치 하나가 제 단위로 얼마나 좋아졌는가: '왼발 100 → 102 km/h', 그 아래 작은 글로 무엇의 숫자인지
````

## src/ui/screens/career_post.js

### kcyt. `function bigOf(st, r) {`

````text
오늘 가장 크게 말할 하나 (SHOP_SPEC 7.6) → [갈래, 큰 글, 작은 글, 위의 글] | null: 컵 승리 → 리그 우승 → 배운 기술 → 열린 칸 → 받은 물건 → 해낸 스페셜 → 전체 세트 → 오른 레벨. 컵에서 진 날의 물건과 스페셜과 세트는 아래 한 줄에
````

### sqzd. `function nextText(st, cup) {`

````text
다음 날 한 줄: 다음은 골이야컵 4강입니다. · 다음에는 {구단}과 만납니다. 컵을 뛴 날에는 리그의 경기라고 말한다
````

### mqfc. `export function cupTree(kit, parent, st, c, rl) {`

````text
작은 대진표: 문장과 점수뿐이다(이름은 대진표 화면에). 처음에는 이 경기 앞의 모습이고, fill() 이 0.9초 동안 점수를 채우고 이긴 문장을 다음 칸에 앉힌다.
/
````

### czyn. `const cup = r.cup || null;`

````text
처음 레벨이 오른 날과 쌓아 두기만 할 때는 포인트 쓰기가, 그 밖에는 다음 경기가 먼저다 (2.6)
````

### ddrs. `export async function careerSkip(ui, { state: st, report: r }) {`

````text
결과만 본 경기의 한 장 (TOP_SPEC 4.5): 점수, 순위의 변화, 다른 구장. report = match.js 의 skipRound 가 준 것 → 'hub'. 저장은 이미 끝나 있다
````

## src/ui/screens/career_prematch.js

### hmpg. `const foeInfo = (st, p) => { const tier = p.cup ? getLeague(p.cup.lid).tier : st.club.tier`

````text
상대의 리그와, 그 구단의 별 또는 간판 선수. 컵에서 만난 구단은 제 리그의 규칙을 따른다
````

### dhep. `function firstCards(st, ctx) {`

````text
첫 경기 앞에 한 번 알릴 것 (GROW_SPEC 8.7): 필살기가 둘이 된 뒤('up.where'), 골키퍼로 뛰는 법 → [[지울 열쇠들, 글들], …]
````

### nhdv. `const rose = () => { const was = cup && cup.lid === myLeague(st).id ? teamBars(oppSquad(st`

````text
우리 리그의 구단이 컵의 날에 얼마나 강해졌는가: 컵에서는 상대를 깎지 않는다 (match.js 의 oppSquad)
````

## src/ui/screens/career_save.js

### eyug. `function undoText(now, old) {`

````text
무엇이 무엇으로 바뀌는가. 같은 선수의 두 기록이면 시즌과 라운드로, 그것도 같으면 저장한 때로 가린다
````

### ujmv. `function careScreen(ui, n, { sum: x, err, doc }, old, focus) {`

````text
한 칸의 관리 화면: 왼쪽에 그 선수, 오른쪽에 할 일 → 'keep' | 'load' | 'undo' | 'clear' | 'back'
````

### jkfy. `export async function saveTab(ui) {`

````text
설정의 '저장' 탭. 줄은 설정이 그리고, 고른 값은 open 이 받는다
````

## src/ui/screens/career_season_end.js

### tktx. `function endNews(st) {`

````text
시즌 끝의 새 칸 셋 { awards: 내가 받은 상의 id, list: 일곱 상의 줄, wish, cup }. 옛 저장에는 없고, 꼴이 다르면 없는 것으로 본다
````

### pjsx. `function ceremony(ui, st, N) {`

````text
시상식 한 장: 받은 상패가 0.35초 사이로 하나씩 올라오고, 다른 상은 누가 받았는지 작은 줄로. 한 번 두드리면 넘어간다
````

### ebep. `const tell = [[N.cup && t('career.cup.end.' + N.cup), ''], [N.wish && t('career.wish.ok', `

````text
이번 시즌의 소식: 컵이 어디에서 끝났는지, 지킨 약속. 시상식이 없던 시즌에는 누가 상을 받았는지도 작게
````

### fjkw. `kit.onLay(() => {`

````text
이름과 값이 한 줄에 다 들어가지 않으면(다섯 장) 그 줄은 모든 장에서 두 줄이다. 가장 작은 글자가 13px 로 그려지는 폭으로 잰다
````

## src/ui/screens/career_shop.js

### jfhg. 파일의 머리

````text
다른 탭을 고르면 'shop.<탭>' 으로 닫고 ui/career.js 의 shop() 이 다음 화면을 연다. SHIP 에 없는 것은 이름표에도 없다.
````

### fcjz. `export const teachText = (st, l) => t('career.teach.${l.id}.g${st.me.role === 'DF' && (l.i`

````text
수업에서 할 일 한 줄. l = { id, b }. 수비수에게는 두 수업의 할 일이 다르다
````

### vymn. `const waits = (st, tab) => tab === 'abil' && !!st.gear && ((!!spDef(st) && !(st.me.sp.slot`

````text
값 없이 고를 것(빌린 필살기, 수업을 마친 필살기, 수업)이 기다리는가: 이름표의 노란 점
````

### dthb. `export function wantInfo(st) {`

````text
상점 전체에 하나뿐인 목표의 형편 → { id, name, price, left 모자란 코인, ready 지금 살 수 있는가 } | null
````

### hvfz. `export const sponText = (x, kind = 'pay') => t('career.spon.${kind}.${String(x.txt).split(`

````text
후원의 글: 규칙이 준 이름('g')이나 열쇠('career.spon.pay.g') → 화면의 글. kind = 'pay'(고를 때) | 'pre'(경기 앞)
````

### rhyf. `export const GOODS_AT = Object.freeze(('hd_rear hd_visor hd_pot hd_straw hd_pop hd_nice hd`

````text
assets/ui/menu/goods.webp 의 칸 (128 씩 8칸 네 줄). 물건이 늘면 gear_shots.mjs --only thumbs 로 다시 그리고 이 차례를 고친다
````

### nqnq. `export function goodsPic(kit, x, parent, club) {`

````text
물건의 작은 그림과 상표. 유니폼은 구단의 색으로. 그림을 받지 못하면 상표를 크게
````

### zzsg. `export function meDef(st, gear = gearDef(st)) {`

````text
방에 세우는 선수의 정의. gear 는 그 자리에서 입어 본 차림(없으면 지금의 차림)
````

### brdd. `export function roomOf(ui, kit, parent, st) {`

````text
오른쪽에 선 내 선수 (gfx/lookroom.js — 경기의 그 몸). 방이 없으면(3D 가 꺼진 기기) 유니폼을 건다.
→ { show(def, view, side), play(o | null), again(), match(o | null), get canMatch }. 옆으로 밀면 돈다.
/
````

### uyfs. `export function sideways(kit, dir, of) {`

````text
목록에서 옆으로: 왼쪽은 자리, 오른쪽은 결정하는 단추. 없으면 맨 윗줄에서 옆을 눌렀을 때 탭이 바뀐다.
of = { list, left(), right(), more(dir) }. 화면의 onNav 가 부른다 → 했으면 true
/
````

## src/ui/screens/career_sign.js

### zueh. `export function wishText(id, { club, tier, three = [] }, role) {`

````text
약속 하나 → { id, lv 1 … 3, text, prize }. 다른 화면도 이 글을 쓴다. sign 에서 읽는 것은 club · tier · three(transfer.js 의 threeOf)뿐이다
````

### extb. `function choices(kit, T, { cards, wishes, prev, sign, role }) {`

````text
조건 아래의 두 묶음을 놓는다 → 지금 고른 것 { card, pick }. 처음부터 골라져 있어 바로 도장으로 갈 수 있다. 전화기에서는 이름표 둘로 한 쪽씩 본다
````

### fjrh. `const LENS = [[62, 62], [392, 70], [546, 56], [716, 68], [884, 60]];`

````text
뒤에서 본 사진 기자들 한 장: 어깨와 머리, 머리 위로 든 카메라. 뒷면의 작은 화면이 푸르게 켜져 있다. [가로, 머리의 높이] 가 불빛의 자리이고, 탁자의 문장 앞은 비워 둔다
````

### xhsb. `function flasher(s, kit, top, ms) {`

````text
번쩍임: 앞의 것과 0.34초 넘게 떨어져야 켜진다. 움직임 줄이기에서는 켜지지 않는다. top 가장 밝을 때 · ms 켜져 있는 때
````

### curw. `const W = s.clientWidth || innerWidth, H = s.clientHeight || innerHeight, S = rich ? Math.`

````text
고르는 칸이 있으면 종이는 오른쪽 판의 왼쪽에 다 들어간다: 그림의 오른쪽 끝은 판의 그늘 속이다
````

## src/ui/screens/career_slots.js

### ecma. `const m = el('span', 'cr-slot-more', c, t(x || shut ? 'career.slot.manage' : 'career.slot.`

````text
손가락은 칸마다의 '관리' 로 연다: 칸을 누르면 그 선수로 들어가므로 먼저 골라 둘 수가 없다
````

## src/ui/screens/career_spon.js

### pvpz. 파일의 머리

````text
꾸미기 탭의 '후원'이나 운동장의 줄에서 온다. 이름표는 상점과 같은 자리이고, 돌아가면 꾸미기 탭이다. 결정 판이 계약서처럼 꾹 누르는 판이라 제 화면을 가진다.
params = { state, save(state) } → 'shop.gear' | 'shop.abil' | 'shop.style'
````

## src/ui/screens/career_style.js

### qhxf. 파일의 머리

````text
왼쪽 목록에서 고르면 오른쪽에 내 선수가 서고, 아래의 결정 판 하나가 사기 · 쓰기 · 목표로 삼기가 된다. 규칙은 career/style.js, 물건은 data/career/styles.js.
화면은 닫히지 않는다: 사고 쓸 때마다 새 문서를 save(state) 로 넘기고 그 자리에서 다시 그린다. params = { state, save(state), focus(먼저 보일 것) } → 'back' | 'shop.gear' | 'shop.abil'
````
