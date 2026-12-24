# v2 타격감 — 소리·진동·연출 기준표 (SOUND_FEEL)

작성 2026-11-17 · 코드 `src/v2/feel/` · 새 소리 `assets/v2/audio/` · 시험 페이지 `tools/v2/sound_view.html` · 검사 `node tools/v2/sound_check.mjs`
소유자 지시(2026-11-17): "3d지만 타격감(효과, 음향 등) 최고로 살려줘, 마법 등도 3d로 화려하게. 최적화로 느리지 않고 경쾌한 움직임이 느껴지게" — 이 문서는 그 가운데 **소리와 진동**, 그리고 소리와 화면이 같이 읽는 **기준표**를 맡는다.

> 이 문서의 숫자 가운데 소리 크기·길이는 헤드리스 Chromium 의 **오프라인 렌더**(게임 엔진을 그대로 돌림)로 잰 것이다. 오프라인 렌더는 속도를 재지 않는다 — 기기 성능과 무관하다.
> 기기에 그대로 옮겨지는 숫자는 **층 수·노드 수·파일 바이트·풀린 메모리**다 (§9). 실제 스피커에서 어떻게 들리는지는 사람이 들어 봐야 한다 (§10).

> **2026-12-23 MAGIC — §21**: chapter 2's beds, music, new sounds by formula, three materials (`glass`, `gown`, `husk`), three grounds, and what the whip meets.

## 0. 한눈에

- **표 하나가 기준이다.** `src/v2/feel/table.js` 에 타격(무기 6 × 재질 7 × 세기 4 + 치명타·처치·막힘·받아치기·마무리 일격)마다 소리 층과 시각, 진동 무늬, 추천 경직·흔들림·밀림·줌·느린 화면·음악 낮춤이 들어 있다. 소리 코드는 이 표를 읽는다. **효과 코드(`src/v2/fx`)는 아직 이 표를 읽지 않는다** — 효과 프리셋이 자기 멈춤·흔들림 값을 따로 갖고 있고(값은 가깝지만 같지 않다), 효과가 내보내는 소리 사건 이름도 이 표의 이름과 달랐다. 검수에서 둘을 잇는 다리 `src/v2/feel/fxbridge.js` 를 넣었다(§12).
- **타격음은 네 겹이다:** 휘두름(닿기 전 바람 소리) → 순간음(날카로운 첫 소리) → 몸통(재질) → 꼬리(칼날 울림·뼈 덜그럭·천·돌 부스러기). 꼬리는 경직이 풀릴 즈음 피어나게 20–70 ms 늦춘다.
- **같은 소리가 두 번 나지 않는다:** 변형을 돌려 쓰고(바로 앞 변형은 피함) 층마다 피치 ±4.5 %·음량 ±8 %·시작 위치(천·돌·장비 0–12 ms)를 흔든다.
- **공간:** 화면 위치로 좌우, 카메라 거리로 음량과 고역, 구역별 방 울림 4종(거리·골목·마당·던전 큰 방). 느린 화면에서는 소리가 낮고 어두워진다. 센 타격은 음악을 잠깐 물린다.
- **종:** 이야기의 종 가락 다섯(새벽·황혼·붉은 달·돌아옴·멈춘 시간)과 깊은 종 하나. 종 음색 2개와 깊은 종 1개를 새로 합성했고 가락은 재생 속도로 음높이를 바꿔 친다.
- **두 번째 오디오 시스템이 아니다.** 모든 소리는 v1 엔진의 효과음 인스턴스로 울린다(`audio.sfx('f3_*')`) — 동시 발음 26개 상한, 체감 예산(0.1초에 10/8/6개), 음량 설정, 컴프레서·리미터, 휴대폰 풀기 rate(32 kHz·드문 소리 24 kHz)가 그대로 먹는다. v1 파일은 한 줄도 고치지 않았다.
- **새 소리 파일 24개 · 247 KB** (상한 1.5 MB). 타격·마법의 나머지 층은 v1 고급 효과음(`assets/audio/sfx_v2`) 152종 가운데 52종을 다시 쓴다. 유료 생성은 쓰지 않았다(0 크레딧, §10).

## 1. 파일

| 파일 | 내용 |
|---|---|
| `src/v2/feel/table.js` | **기준표.** 순수 데이터 + 순수 함수(`hitFeel`·`swingFeel`·`stepEvent`·`usedSources`). import 없음 — node 에서도 돈다 |
| `src/v2/feel/sound.js` | 표의 층을 v1 엔진 위에서 울리는 재생기 `FeelSound`: 층 재생·돌려 쓰기·공간·방 울림·느린 화면·고리·합성 층 |
| `src/v2/feel/haptics.js` | 표의 진동 무늬를 v1 진동 소유자(`src/core/haptics.js`)로 보낸다 |
| `src/v2/feel/index.js` | 한 창구 `feel` (소리 + 진동 + 추천 연출값 돌려주기) |
| `assets/v2/audio/` | 새 샘플 24개(.m4a) + `index.json`(v1 `V2Bank` 형식) + `LICENSE.txt` |
| `tools/v2/audio/build_feel_audio.py` | 새 샘플을 수식으로 합성해 v1 과 같은 그릇·크기 규칙으로 굽는다 |
| `tools/v2/sound_view.html` | 시험 페이지: 사건마다 단추, 타격 조합, 시연 5종, 종 가락, 고리, 레벨 미터 |
| `tools/v2/sound_demos.js` | 시연 대본 (시험 페이지와 검사가 같이 쓴다) |
| `tools/v2/sound_check.mjs` | 모든 사건을 오프라인 렌더해 피크·라우드니스·길이·클리핑을 재고, 클리핑·빠진 파일·빈 소리·고리 이음매 튐·기능 시험(고리 다시 켜기·느린 화면 필터·진동 무늬)에 실패 |
| `tools/v2/sound_tables.mjs` · `tools/v2/audio/spectro.py` | 이 문서의 표를 `table.js` 에서 다시 뽑기 · 시연 렌더의 스펙트로그램 그리기 |

## 2. 붙이는 법 (통합 계약)

```js
import { feel, FLAG } from '../feel/index.js';

// (1) 스테이지에 들어갈 때 한 번 (첫 사용자 입력 뒤 — 오디오 컨텍스트가 있어야 한다)
feel.preload();                       // 새 샘플 + 표가 쓰는 '드문' 옛 샘플을 미리 푼다. 안 불러도 첫 소리에서 알아서 받는다(그 한 번은 합성음으로 대신)
feel.setRoom('street');               // 구역이 바뀔 때마다: 'street' 거리 | 'alley' 골목 | 'courtyard' 마당 | 'hall' 던전 큰 방

// (2) 프레임마다 (숫자 대입 12번 — 객체를 만들지 않는다)
const c = scene.cam;                  // 시범판 B: { px, py, pz, fx, fy, fz, dist }
feel.setListener(c.px, c.py, c.pz, c.fx, c.fy, c.fz, c.dist, (game.viewW / 2) / F);
                                      // 7번째 = 기준 거리(카메라→주인공: 이 거리의 소리가 음량 1) · 8번째 = 화면 반폭의 탄젠트 (시범판 B: 반폭 ÷ 초점 거리 880 → 0.55–0.73, 생략하면 0.62)
feel.update();                        // 0.5초에 한 번만 일한다 (배경 고리 감시)

// (3) 사건
feel.swing('sword', 'M', hero);       // 휘두름 시작. 돌려준 r.lead(초) 뒤가 닿는 순간이 되게 애니메이션을 맞춘다 (표의 lead)
const r = feel.hit('sword', 'bone', 'H', FLAG.crit | FLAG.kill, enemy);   // 닿는 순간: 소리 + 진동
world.hitStop(r.stop); cam.addTrauma(r.shake); cam.kick(dirX * r.kick, dirZ * r.kick);
if (r.zoom > 1) cam.punchZoom(r.zoom, r.zoomT);
if (r.slow) world.slowmo(r.slow[0], r.slow[1]);     // [실시간 초, 배속] — 경직이 풀린 뒤에 시작
fx.spark(r.spark, x, y, z);                         // 'blood' | 'bone' | 'spark' | 'dust' | 'splinter' | 'wisp' | 'thread'

feel.step(speedXZ, hero);             // 발이 땅에 닿는 순간마다 (애니메이션 접지 사건). 속도 150 미만 걷기 · 300 미만 달리기 · 그 위 전력
feel.play('move.dash', hero);         // 사건 이름은 §6 표. 돌려주는 값에 추천 연출(stop·shake·zoom)이 있으면 같이 쓴다
feel.magic('fire', 'charge', hero);   // 'charge' | 'release' | 'impact'
const id = feel.loopStart('loop.magic.fire', shot);   // 날아가는 동안
feel.loopMove(id, shot);              // 프레임마다 (팬·음량이 따라간다)
feel.loopStop(id);                    // 맞았을 때 → feel.magic('fire', 'impact', shot)
feel.bell('bloodmoon');               // 종 가락 · feel.bell('toll') 깊은 종
feel.play('ui.ok');                   // 인터페이스 (공간 처리·방 울림 없음)

// (4) 느린 화면·일시정지
feel.setTimeScale(0.25);              // 느린 화면이 시작될 때. 끝나면 feel.setTimeScale(1)
// (5) 장면을 떠날 때
feel.release();                       // 고리 정지 + 엔진의 방 울림을 v1 것으로 돌려놓게 표시
```

- **pos** 는 `{x, y, z}` 를 가진 아무 객체다(월드 좌표, x 오른쪽 · y 위 · z 화면 안쪽 — 헌장 §4). 적·탄 객체를 그대로 넘긴다. 없으면(null) 화면 가운데·기준 거리로 울린다.
- **세기** 는 동작이 정한다: `L` 잔타 · `M` 기본 베기 · `H` 강공격·띄우기·대시 공격 · `F` 콤보 끝·모으기. **재질** 은 적 정의에 한 줄(`material: 'bone'`)로 둔다.
- **돌려주는 값은 추천이다.** 경직·흔들림은 효과 쪽이 품질·설정(화면 흔들림 세기)·1초 창 상한(합계 0.4초, v1 feel §4.1)을 걸어 쓴다. `hitFeel(…)` 만 불러 소리 없이 값을 읽을 수도 있다(같은 조합은 같은 객체 — 캐시).
- **같은 순간 여러 명을 치면** 3명까지 24 ms 씩 늦춰 겹쳐 울리고(뭉개지지 않게) 4명째부터는 소리를 내지 않는다. 경직·흔들림은 효과 쪽이 "최댓값 하나"만 쓴다.
- **진동** 은 `feel.hit`·`feel.play` 가 같이 낸다. 끄려면 `feel.vibrate = false`. 설정(진동 켬·세기, 패드 진동 세기)과 60 ms 제한, 일시정지 때 멈춤은 v1 `core/haptics.js` 가 맡는다.
- **품질** 은 엔진의 품질(`audio.quality` — 게임 품질 설정을 따른다)을 따른다: 낮음 = 층 수 최소·방 울림 없음, 보통 = 꼬리 층 추가, 높음 = 전부. `feel.setQuality('low'|'medium'|'high'|null)` 로 고정할 수 있다.
- **시범판 B (`src/v2/b/sim.js`) 훅과의 대응** (통합 단계에서 `index.js _hooks()` 를 이렇게 바꾼다):

| 지금 훅 | 바꿀 호출 |
|---|---|
| `sfx('dash')` · `sfx('jump')` · `sfx('land')` | `feel.play('move.dash'·'move.jump', hero)` · 낙하 속도가 크면 `'move.land_heavy'`, 아니면 `'move.land'` |
| `sfx(mv.sfx \|\| 'slash')` (공격 시작) | `feel.swing('sword', 세기, hero)` — 표의 `lead`(한손검 85 ms)가 동작의 판정 시작 시각과 맞는지 확인 |
| `hit(e, dmg, mv, x, y, z)` | `feel.hit('sword', e.material, 세기, flags, e)` → `r.stop`·`r.shake` 를 `shake` 훅 대신 쓴다 |
| `kill(e)` | 그 타격의 flags 에 `FLAG.kill` (방의 마지막 적·보스면 `FLAG.finisher` 도) |
| `heroHurt(dmg)` | `feel.play('hero.hurt', hero)` |
| `sfx('parry')` (탄 쳐내기) | `feel.parry('sword', hero)` |
| `sfx('swing')` (적 휘두름) · `sfx('cast')` | `feel.swing('blunt', 'M', e)` · `feel.play('enemy.mage.chant', e)` |
| (없음) 발소리 | 걷기·달리기 애니메이션의 접지 사건에서 `feel.step(speed, hero)` |

- **배포 묶음:** `assets/v2/audio/*.m4a` 와 `index.json` 을 웹 배포·APK 묶음과 서비스 워커 캐시 목록에 넣어야 한다 (v1 의 `assets/audio/sfx_v2` 와 같은 취급). 빠져도 게임은 돈다 — 새 샘플 층만 조용히 빠진다.
- **방 울림을 같이 쓴다:** v2 장면에서는 엔진의 방 컨볼버(`eng.room`)에 이 모듈의 임펄스를 넣는다. 그래서 v2 코드가 옛 이름을 직접 불러도(`audio.sfx('coin')`) 같은 방에서 울린다. `feel.release()` 를 부르면 v1 로 돌아갔을 때 엔진이 자기 임펄스를 다시 만든다.

## 3. 타격 표

세기 (닿는 순간의 기본값 — 무기·재질 배율과 덧붙임이 여기에 더해진다):

| 세기 | 경직 | 흔들림 | 밀림 | 줌 | 음악 낮춤 | 소리 크기 | 꼬리 늦춤 | 진동 |
|---|---|---|---|---|---|---|---|---|
| L | 45 ms | 0.1 | 3 | — | — | 1 | 20 ms | hitL |
| M | 67 ms | 0.16 | 5 | — | — | 1 | 30 ms | hitM |
| H | 100 ms | 0.26 | 9 | 1.02× / 0.14s | 0.3 / 0.35s | 1.04 | 50 ms | hitH |
| F | 133 ms | 0.36 | 13 | 1.035× / 0.18s | 0.45 / 0.5s | 0.98 | 70 ms | hitF |

- **경직** 은 초 단위다(60 Hz·120 Hz 공통). 최종 경직 = 세기 × 무기 배율 × 재질 배율 (+ 치명타 33 ms, 처치 50 ms), **상한 200 ms** (마무리 일격·받아치기만 250 ms). 길게 멈추면 움직임이 무거워지므로 상한을 낮게 잡았다.
- **흔들림** 은 카메라 트라우마(0–1)에 더하는 값, **밀림** 은 타격 방향으로 카메라를 미는 월드 단위, **줌** 은 배율과 돌아오는 시간이다.
- 막힘의 **밀림 −4** 는 공격자 쪽으로 튕기는 방향이다. 받아치기·마무리 일격의 **느린 화면** `[실시간 초, 배속]` 은 경직이 풀린 뒤에 시작한다.
- **음악 낮춤** `[양, 초]` 은 v1 `audio.duck` 그대로다 (엔진 상한 −6 dB, 들어가기 60 ms). 잰 값: H −3.1 dB, F −5.2 dB, 마무리 일격·종 −6 dB.

무기:

| 무기 | 이름 | 경직 배율 | 휘두름→닿음 | 베는 무기 | 휘두름 (H) | 순간음 (H) |
|---|---|---|---|---|---|---|
| `sword` | 한손검 | ×1 | 85 ms | 예 | slash + ~air | hit_heavy + ~snap |
| `great` | 대검 | ×1.25 | 140 ms | 예 | slash_heavy + ~air | hit_heavy + ~snap |
| `dagger` | 단검 | ×0.8 | 50 ms | 예 | dagger + ~air | hit + ~snap |
| `whip` | 채찍 | ×0.9 | 110 ms | 아니오 | whip + ~air | whip_crack + hit |
| `blunt` | 둔기 | ×1.3 | 150 ms | 아니오 | axe + ~air | hit_heavy + down_hit |
| `arrow` | 화살 | ×0.6 | 0 ms | 예 | dagger | hit + ~snap |

재질 (★ = 새 샘플, ~ = 합성 층, 표시 없음 = v1 고급 효과음):

| 재질 | 이름 | 경직 배율 | 불티 | 몸통 | 꼬리 | 죽을 때 |
|---|---|---|---|---|---|---|
| `flesh` | 살 | ×1 | blood | hit_flesh + ~thud | ★cloth | enemy_die |
| `bone` | 뼈 | ×1.05 | bone | hit_bone + ~knock | bone_rattle + bone_rattle | enemy_die_bone + bone_rattle + ★debris |
| `armor` | 갑옷 | ×1.2 | spark | clang + ~knock | ★ring + clang | enemy_die + clang + ★ring |
| `stone` | 돌 | ×1.25 | dust | hit_stone + ~thud | ★debris + ★debris | enemy_die_stone + ★debris |
| `wood` | 나무 | ×0.95 | splinter | step_wood + ~knock | ★debris | break_wall + ★debris |
| `ghost` | 영체 | ×0.7 | wisp | hit_ghost | ~wisp | enemy_die_ghost |
| `cloth` | 천 | ×0.9 | thread | ★cloth + hit_flesh + ~thud | ★cloth | enemy_die + ★cloth |

덧붙임 (`FLAG` 비트를 더해서 넘긴다):

| 덧붙임 | 비트 | 소리 | 경직 | 흔들림 | 줌 | 느린 화면 | 음악 낮춤 | 진동 |
|---|---|---|---|---|---|---|---|---|
| `crit` | 1 | crit + ~snap | +33 ms | +0.08 | 1.03× / 0.16s | — | — | crit |
| `kill` | 2 | — | +50 ms | +0.06 | — | — | — | — |
| `guard` | 4 | clang + knight_guard + ~knock + ★ring (몸통·꼬리 대신) | = 50 ms | = 0.12 | 1× / 0s | — | — | guard |
| `parry` | 8 | counter + clang + ★ring + impact_frame + ~snap (몸통·꼬리 대신) | = 120 ms | = 0.2 | 1.05× / 0.25s | 0.28s @ 0.35× | 0.5 / 0.7s | parry |
| `finisher` | 16 | ~drop + kill_slowmo + ★ring | = 180 ms | +0.2 | 1.08× / 0.4s | 0.36s @ 0.25× | 0.5 / 1s | finisher |

조합 예 (표에서 계산한 최종값):

| 예 | 경직 | 흔들림 | 줌 | 느린 화면 | 진동 | 층 수 (낮음/보통/높음) |
|---|---|---|---|---|---|---|
| 단검 · 살 · 약 | 36 ms | 0.1 | — | — | hitL | 2 / 4 / 4 |
| 한손검 · 뼈 · 중 | 70 ms | 0.16 | — | — | hitM | 3 / 5 / 6 |
| 한손검 · 갑옷 · 강 | 120 ms | 0.26 | 1.02×/0.14s | — | hitH | 5 / 6 / 7 |
| 한손검 · 뼈 · 강 + 치명타 | 138 ms | 0.34 | 1.03×/0.16s | — | crit | 6 / 8 / 9 |
| 대검 · 돌 · 끝 | 200 ms | 0.36 | 1.035×/0.18s | — | hitF | 6 / 7 / 8 |
| 둔기 · 갑옷 · 끝 + 치명타 + 처치 | 200 ms | 0.5 | 1.035×/0.18s | — | hitF | 8 / 12 / 13 |
| 대검 · 뼈 · 끝 + 마무리 일격 | 225 ms | 0.62 | 1.08×/0.4s | 0.36s @ 0.25× | finisher | 9 / 11 / 14 |
| 막힘 | 50 ms | 0.12 | — | — | guard | 2 / 4 / 4 |
| 받아치기 | 120 ms | 0.2 | 1.05×/0.25s | 0.28s @ 0.35× | parry | 4 / 5 / 5 |

## 4. 소리가 만들어지는 법

- **층** 한 줄 = `{ k, n, at, g, p, pv, gv, sv, q }`: 종류(`o` 옛 샘플 · `n` 새 샘플 · `s` 합성) · 이름 · 시작 시각(초, 닿는 순간 = 0) · 음량 · 피치 · 흔들림 · 최소 품질.
- **타격 조합 순서** (`hitFeel`): 무기의 순간음[세기] → 재질 몸통(세기에 따라 ×0.7–1.1) → (베는 무기면) 재질의 베는 층 → 세기 M 부터 재질 꼬리(`tailAt` 만큼 늦춤) → 세기 H 부터 낮은 쿵(`~sub`) → 치명타·마무리 층 → 처치면 재질의 죽음 층.
- **휘두름** 은 따로 부른다(`feel.swing`): 닿기 `lead` 초 전에 시작해야 바람 소리의 꼭대기가 타격에 온다. 세기 H 부터 `~air`(올라갔다 꺼지는 띠 잡음)가 붙는다.
- **변주:** 샘플 변형 3–5개를 돌려 쓰되 바로 앞 변형은 피한다. 층마다 피치 ±4.5 %, 음량 ±8 %. 천·돌·장비 층은 시작 위치를 0–12 ms 흔들고 4 ms 로 올린다(딸깍 방지). 종은 흔들지 않는다(음정).
- **합성 층** (`sound.js SYN`, 엔진 도우미 `H.T`·`H.N` — 노드 2–6개): `sub` 낮은 쿵(+ 휴대폰 스피커에 들리는 윗소리) · `thud` · `knock` · `snap` 날카로운 순간음 · `air` 바람 · `scuff` · `wisp` · `drop` 깊이 떨어지는 음 · `zap` · `shimmer` · `riser`(원소별 모으기).
- **샘플이 아직 없을 때:** 옛 샘플이 안 풀렸거나 브라우저가 m4a 를 못 풀면 같은 이름의 v1 합성음으로 대신한다(소리가 비지 않는다). 새 샘플 층은 조용히 빠진다.
- **고리** (횃불·밤거리·날아가는 마법 5종 — `loopStart`/`loopMove`/`loopStop`)는 파일이 아니라 **실행 중에 한 번 수식으로 만든 22 kHz 버퍼**다 — AAC 파일은 앞뒤 채움 때문에 고리가 튀고, 이쪽은 0바이트에 이음매가 없다 (종류당 88–350 KB PCM, 처음 쓸 때 한 번).
- **느린 화면:** `setTimeScale(s)` — 새 소리는 피치 ×(0.72 + 0.28·s), 저역 통과 600 + 9000·s² Hz (0.25배속 → 1.16 kHz). 울리고 있던 큰 소리(마무리 일격·받아치기·마법 맞음)와 고리는 필터가 50 ms 시상수로 따라 내려갔다 올라온다.

## 5. 공간

- **좌우:** 화면에서의 좌우 위치(카메라 오른쪽 벡터와의 내적 ÷ 깊이 ÷ 반폭 탄젠트 0.62) × 0.62 → 화면 가장자리에서 팬 ±0.62. 잰 값: 왼쪽 끝 타격의 좌우 에너지 차 +0.76 (−1 오른쪽만 … +1 왼쪽만).
- **거리 → 음량:** (기준 거리 ÷ 거리)^0.9, 0.22–1.12 로 자른다. 기준 거리 = 카메라→주인공(`cam.dist`).
- **거리 → 고역:** 기준의 1.2배보다 멀면 저역 통과 16 kHz × (1.2·기준/거리)^2.2, 최저 1.8 kHz. 기준의 3.3배 거리: 음량 이론값 −9.4 dB, 잰 값 -10.7 dB(샘플 변형에 따라 ±2 dB), 4 kHz 위 에너지 비율 -18.2 dB (가까이 -16.6 dB).
- **방 울림 4종** (엔진의 방 컨볼버 하나를 같이 쓰고 임펄스만 바꾼다 — 임펄스는 방마다 한 번 만들어 캐시, 품질 낮음에서는 끔):

| 방 | 이름 | 길이 | 초기 반사 | 첫 반사 | 밝기 | 보내는 양 | 잰 꼬리 길이 (같은 타격) |
|---|---|---|---|---|---|---|---|
| `street` | 거리 | 0.50 s | 5 | 45 ms | 0.50 | 0.08 | 0.44 s |
| `alley` | 골목 | 0.60 s | 14 | 16 ms | 0.60 | 0.13 | 0.55 s |
| `courtyard` | 마당 | 0.95 s | 7 | 70 ms | 0.42 | 0.10 | 0.78 s |
| `hall` | 던전 큰 방 | 1.70 s | 16 | 30 ms | 0.26 | 0.20 | 1.46 s |

- 종은 여기에 더해 엔진의 대성당 잔향(3.3 s, 음악이 쓰는 것)으로도 보낸다(`f3_bell` 묶음 rev 0.2).
- 인터페이스 소리와 밤거리 바탕은 공간 처리를 하지 않는다(`flat`).

## 6. 사건 이름 (효과·애니메이션 코드가 부르는 이름)

`feel.play(이름, pos)` · 고리는 `feel.loopStart(이름, pos)`. 묶음 = 엔진 효과음 묶음(동시 수 상한: hit 6 · swing 4 · step 3 · foley 4 · enemy 5 · magic 5 · big 3 · bell 3 · ui 2 · loop 5).

| 사건 이름 | 묶음 | 층 (★ 새 샘플 · ~ 합성) | 크기 | 진동 | 추천 연출 |
|---|---|---|---|---|---|
| `step.walk` | step | step_stone | 0.9 | — | — |
| `step.run` | step | step_stone + ~scuff | 1.5 | — | — |
| `step.sprint` | step | step_stone + ~scuff + ★gear | 1.6 | — | — |
| `move.dash` | foley | dash_burst + dash + ★cloth + ~air | 1 | dash | — |
| `move.jump` | foley | jump + ★cloth + ★gear | 1 | — | — |
| `move.land` | foley | land + step_stone + ★gear | 1.3 | land | — |
| `move.land_heavy` | foley | land_heavy + ~sub + ★debris + ★gear | 1 | landHeavy | 흔들림 0.14 |
| `foley.cloth` | foley | ★cloth | 0.6 | — | — |
| `foley.gear` | foley | ★gear | 0.5 | — | — |
| `weapon.draw` | foley | ★draw + ★gear + ★ring | 0.6 | — | — |
| `weapon.sheath` | foley | sheath + ★gear | 1 | — | — |
| `hero.hurt` | hit | hurt + hit_flesh + ~thud | 1.3 | hurt | 경직 50 ms · 흔들림 0.3 · 음악 0.3/0.4s |
| `enemy.skel.rattle` | enemy | bone_rattle + bone_rattle | 0.85 | — | — |
| `enemy.skel.collapse` | enemy | enemy_die_bone + bone_rattle + bone_rattle + ★debris + ~thud | 1 | — | — |
| `enemy.mage.chant` | enemy | ★chant + ~wisp | 0.6 | — | — |
| `enemy.bat.screech` | enemy | screech + bat | 1.1 | — | — |
| `enemy.bat.flap` | enemy | wing_flap | 1.2 | — | — |
| `world.torch.light` | enemy | candle + fire | 0.6 | — | — |
| `loop.torch` | loop | 고리 버퍼 `torch` | 0.3 | — | — |
| `loop.street` | loop | 고리 버퍼 `street` | 0.1 | — | — |
| `ui.move` | ui | ★ui_tick | 0.5 | — | — |
| `ui.tab` | ui | ★ui_tab | 0.55 | — | — |
| `ui.open` | ui | ★ui_open | 0.55 | — | — |
| `ui.close` | ui | ★ui_close | 0.55 | — | — |
| `ui.ok` | ui | ★ui_ok | 0.6 | — | — |
| `ui.deny` | ui | ★ui_deny | 0.6 | — | — |
| `bell.toll` | bell | ★bell_toll + ~drop + bell | 1 | toll | 흔들림 0.3 · 줌 1.04×/1.2s · 음악 0.5/2.4s |
| `magic.fire.charge` | magic | ~riser + fire_breath | 0.8 | — | — |
| `magic.fire.release` | magic | fire + ~air + ~sub | 0.95 | cast | — |
| `magic.fire.impact` | big | explode + fire + ~sub + ★debris | 0.95 | magicHit | 경직 90 ms · 흔들림 0.34 · 줌 1.03×/0.2s · 음악 0.4/0.5s |
| `loop.magic.fire` | loop | 고리 버퍼 `fire` | 0.55 | — | — |
| `magic.ice.charge` | magic | ~riser + ice | 0.8 | — | — |
| `magic.ice.release` | magic | ice + ~air + ~snap | 0.95 | cast | — |
| `magic.ice.impact` | big | ice + hit_stone + ★debris + ★ring | 0.95 | magicHit | 경직 100 ms · 흔들림 0.26 · 줌 1.025×/0.18s · 음악 0.35/0.45s |
| `loop.magic.ice` | loop | 고리 버퍼 `ice` | 0.32 | — | — |
| `magic.lightning.charge` | magic | ~riser + ~zap | 0.8 | — | — |
| `magic.lightning.release` | magic | thunder + ~zap + ~snap | 0.95 | cast | — |
| `magic.lightning.impact` | big | thunderclap + thunder + ~zap + ~sub | 0.95 | zap | 경직 70 ms · 흔들림 0.4 · 줌 1.04×/0.14s · 음악 0.45/0.5s |
| `loop.magic.lightning` | loop | 고리 버퍼 `lightning` | 0.85 | — | — |
| `magic.holy.charge` | magic | ~riser + ~shimmer | 0.8 | — | — |
| `magic.holy.release` | magic | holy + ★bell_high + ~air | 0.95 | cast | — |
| `magic.holy.impact` | big | holy + cross + ★bell_mid + ~sub + ~shimmer | 0.95 | magicHit | 경직 90 ms · 흔들림 0.24 · 줌 1.03×/0.25s · 음악 0.4/0.6s |
| `loop.magic.holy` | loop | 고리 버퍼 `holy` | 0.3 | — | — |
| `magic.blood.charge` | magic | ~riser + heartbeat | 0.8 | — | — |
| `magic.blood.release` | magic | dark + hit_flesh + ~air | 0.95 | cast | — |
| `magic.blood.impact` | big | dark + soul_reap + hit_flesh + ~drop + ~wisp | 0.95 | magicHit | 경직 110 ms · 흔들림 0.3 · 줌 1.035×/0.22s · 음악 0.45/0.6s |
| `loop.magic.blood` | loop | 고리 버퍼 `blood` | 0.55 | — | — |
| `bell.dawn` | bell | ★종 5음 | 0.72 | chime | 음악 0.5/2.6s |
| `bell.dusk` | bell | ★종 5음 | 0.72 | chime | 음악 0.5/2.6s |
| `bell.bloodmoon` | bell | ★종 6음 | 0.72 | chime | 음악 0.5/2.6s |
| `bell.return` | bell | ★종 6음 | 0.72 | chime | 음악 0.5/2.6s |
| `bell.still` | bell | ★종 5음 | 0.72 | chime | 음악 0.5/2.6s |

종 가락 (이 게임을 위해 새로 지은 것 — 라 단조/프리지안 색. 반음 +9 이상은 높은 종으로 친다):

| 가락 | 이름 | 뜻 | 음 (D4 기준 반음 @ 초) |
|---|---|---|---|
| `dawn` | 새벽의 종 | 날이 밝는다 | +0@0 +7@0.3 +12@0.6 +14@0.9 +12@1.5 |
| `dusk` | 황혼의 종 | 해가 진다 | +12@0 +10@0.32 +7@0.64 +3@0.96 +0@1.45 |
| `bloodmoon` | 붉은 달의 종 | 붉은 달의 밤으로 | +0@0 +1@0.36 +7@0.72 +6@1.08 +0@1.62 -12@1.62 |
| `return` | 돌아오는 종 | 지금으로 돌아온다 | +7@0 +3@0.26 +5@0.52 +12@0.78 +7@1.3 +0@1.3 |
| `still` | 멈춘 시간의 종 | 시간이 멎는다 | +12@0 +12@0.5 +7@0.75 +12@1.25 +0@1.25 |

## 7. 진동

| 진동 | 패드 (강 / 약 / ms) | 휴대폰 (ms) |
|---|---|---|
| `hitL` | 0 / 0.25 / 40 | 없음 |
| `hitM` | 0.1 / 0.4 / 60 | 8 |
| `hitH` | 0.35 / 0.6 / 90 | 15 |
| `hitF` | 0.6 / 0.8 / 140 | [18,22,30] |
| `crit` | 0.25 / 0.75 / 80 | [10,18,14] |
| `guard` | 0.5 / 0.15 / 55 | 10 |
| `parry` | 0.2 / 0.95 / 120 | [10,28,26] |
| `finisher` | 1 / 1 / 320 | [32,40,80] |
| `hurt` | 0.55 / 0.25 / 140 | 30 |
| `dash` | 0 / 0.2 / 35 | 없음 |
| `land` | 0.15 / 0.1 / 40 | 없음 |
| `landHeavy` | 0.45 / 0.2 / 100 | 14 |
| `cast` | 0.1 / 0.45 / 70 | 10 |
| `magicHit` | 0.7 / 0.6 / 180 | [24,20,36] |
| `zap` | 0.2 / 0.9 / 90 | [8,12,8,12,16] |
| `chime` | 0 / 0.3 / 50 | 8 |
| `toll` | 0.9 / 0.35 / 480 | [60,50,120] |
| `ui` | 0 / 0 / 0 | 없음 |

- 패드 = 듀얼 럼블(강 = 저음 모터, 약 = 고음 모터). 휴대폰 = `navigator.vibrate` 무늬(진동, 쉼, 진동 … ms) — 세기 설정(약 0.5 · 중 1 · 강 1.6)이 진동 칸 길이에 곱해진다.
- v1 은 휴대폰에서 세기 H 부터만 울렸다. v2 는 **M 부터 8 ms 틱**을 준다(선형 모터 기기 기준). 약(L)은 울리지 않는다 — 연타에서 손이 얼얼해지지 않게.
- 치명타는 "틱-틱" 두 번, 받아치기는 짧게-길게, 마무리 일격은 길게 두 번, 번개는 잘게 세 번이다. 무늬의 모양으로 사건을 구분하게 했다.

## 8. 무기·재질·사건을 더하는 법

1. **무기:** `table.js` `WEAPON` 에 한 항목 — `label`, `cut`(베는 무기인가), `stopK`(경직 배율), `lead`(휘두름→닿음 초), `whoosh{L,M,H,F}`, `trans{L,M,H,F}`. 층은 `o('옛 이름', 시각, 음량, 피치, 품질)` · `n('새 이름', …)` · `s('합성 이름', …)` 로 쓴다.
2. **재질:** `MATERIAL` 에 한 항목 — `stopK`, `spark`, `body`, `tail`, `cutx`, `die`.
3. **사건:** `EVENT` 에 `'묶음.이름': ev('f3_묶음', [층…], { gain, haptic, duck, stop, shake })`.
4. **새 샘플이 필요하면:** `tools/v2/audio/build_feel_audio.py` 의 `FILES`(만드는 함수)와 `SETS`(이름 → 파일들)에 넣고 `python3 tools/v2/audio/build_feel_audio.py --only 이름` → `index.json` 이 다시 써진다. 녹음 소재를 쓸 때는 v1 과 같이 CC0 만, 출처를 `assets/v2/audio/LICENSE.txt` 에 적는다.
5. `node tools/v2/sound_check.mjs` — 새 조합이 자동으로 렌더 목록에 들어간다. 클리핑·빠진 파일·빈 소리면 실패한다. 크기는 아래 §9 의 묶음별 범위에 들게 `gain` 을 맞춘다.
6. 시험 페이지(`tools/v2/sound_view.html`)에 단추가 자동으로 생긴다 — 들어 본다.
7. 이 문서의 표는 `node tools/v2/sound_tables.mjs` 로 다시 뽑아 붙인다.

## 9. 숫자

검사 `node tools/v2/sound_check.mjs` (2026-11-17 14:34 UTC): 렌더 298개, **클리핑 0 · 빠진 파일 0 · 빈 소리 0 · 샘플 없는 층 0 · 고리 이음매 튐 0** (휴대폰 풀기 rate 32/24 kHz 경로 `--phone` 도 통과).
기능 시험도 같이 돈다: 빼앗긴 배경 고리가 다시 켜지는가 · 날아가는 고리의 팬이 따라가는가(−0.40 → +0.54) · 느린 화면에서 울리던 마무리 일격의 필터가 내려갔다 돌아오는가(20 kHz → 1.17 kHz → 20 kHz) · 휴대폰 진동 무늬가 표대로 나가는가(약 = 없음, 강 = 15 ms, 마무리 = [32,40,80], 깊은 종 = [60,50,120]) · 옛 샘플이 없을 때 합성음 대체가 비지 않는가.
들어 볼 것: 시연 5종의 렌더가 `/tmp/claude-0/v2/soundfeel/demo_{combo,materials,spell,bells,world}.m4a` 에 있다(같은 이름의 `.png` 는 스펙트로그램). `--shot` 은 시험 페이지 화면도 찍는다.

묶음별 (엔진 출력 — 컴프레서·리미터 뒤. 음량 설정 기본값 음악 0.6 · 효과음 0.8):

| 묶음 | 렌더 수 | 피크 최대 (dBFS) | 마스터 앞 피크 최대 | 크기 LUFS-M (최소 ~ 최대) | 가장 긴 길이 |
|---|---|---|---|---|---|
| 타격 (무기 6 × 재질 7 × 세기 4) | 168 | -0.6 | -0.6 | -29.6 ~ -14.9 | 1.08 s |
| 덧붙임 (치명타·처치·마무리·막힘·받아치기) | 33 | -0.7 | -1.0 | -21.8 ~ -14.4 | 1.48 s |
| 휘두름 | 24 | -4.2 | -7.4 | -33.4 ~ -19.0 | 0.57 s |
| 발소리 | 3 | -15.1 | -18.7 | -40.2 ~ -32.9 | 0.25 s |
| 이동 | 4 | -3.6 | -6.7 | -28.2 ~ -20.9 | 0.44 s |
| 옷자락·장비 | 2 | -15.0 | -18.6 | -33.1 ~ -28.7 | 0.38 s |
| 칼 뽑기·칼집 | 2 | -13.8 | -17.4 | -27.8 ~ -23.0 | 0.99 s |
| 피격 | 1 | -3.2 | -6.3 | -23.2 ~ -23.2 | 0.38 s |
| 적 | 5 | -9.1 | -12.7 | -33.8 ~ -21.7 | 1.22 s |
| 세계 | 1 | -16.7 | -20.3 | -31.4 ~ -31.4 | 0.41 s |
| 고리 | 7 | -10.0 | -13.6 | -32.9 ~ -25.6 | 2.31 s |
| 인터페이스 | 6 | -13.9 | -17.5 | -33.0 ~ -24.8 | 0.35 s |
| 종 | 6 | -2.1 | -4.8 | -18.1 ~ -15.0 | 5.98 s |
| 마법 | 15 | -1.0 | -2.9 | -27.5 ~ -15.1 | 2.38 s |
| 공간·품질 비교 | 12 | -0.9 | -2.7 | -29.6 ~ -15.2 | 1.51 s |
| 대체 경로 (옛 샘플 없음 → 합성음) | 4 | -0.5 | 1.5 | -24.8 ~ -16.3 | 1.41 s |
| 시연 (여러 소리가 겹침) | 5 | -0.6 | -0.4 | -20.9 ~ -12.2 | 21.01 s |

- 세기별 타격 평균 크기(LUFS-M): L -24.8 · M -21.7 · H -18.6 · F -17.3 — L→M→H 는 약 3 dB 씩, H→F 는 1–2 dB 다 (끝 타격은 더 크게가 아니라 더 낮고 길게: 낮은 쿵·깨지는 소리·긴 꼬리로 구분한다). v1 의 `hit` −19.9 · `hit_heavy` −17.1 과 같은 자리다.
- "마스터 앞 피크"는 컴프레서 앞에서 잰 값이다. 이번 렌더에서 0 dBFS 를 넘는 사건은 없다(최대 -0.4 dBFS; 변형·음량 흔들림에 따라 ±1 dB 움직인다. 옛 샘플이 없을 때의 대체 경로만 마무리 일격이 +1.5 dBFS 까지 간다) — 리미터에 거의 기대지 않으므로 여러 소리가 겹쳐도 타격의 첫 순간이 눌리지 않는다.
- 같은 순간 3명 타격: -15.8 LUFS-M (한 명 -18.9), 층 21개 — 리미터 앞 피크 -4 dBFS.

기기에 그대로 옮겨지는 숫자:

| 항목 | 값 |
|---|---|
| 새 소리 파일 | 24개 · 247 KB (.m4a AAC-LC 44.1 kHz 모노, 사건 라우드니스 −16 LUFS, 파일 피크 ≤ −1 dBFS) |
| 새 샘플 풀린 메모리 | 48 kHz: 3.7 MB · 휴대폰(32/24 kHz): 2.2 MB |
| 옛 샘플 | 추가 0 (엔진이 이미 풀어 둔 버퍼를 그대로 쓴다) |
| 고리 버퍼 | 7종, 22.05 kHz 모노, 합계 약 1.1 MB PCM (쓰는 종류만, 처음 쓸 때 만든다) |
| 방 임펄스 | 4종 합계 약 1.4 MB @48 kHz (쓰는 방만) |
| 한 사건의 층 수 (최대 / 평균) | 낮음 10 / 3.3 · 보통 13 / 4.6 · 높음 14 / 5 |
| 한 사건의 WebAudio 노드 | 샘플 층 2개(소스 + 게인) · 합성 층 2–6개 · 인스턴스당 + 저역 통과 0–1 + 방 송신 0–1 + 엔진 2–3 → 보통 타격(M) 약 15–22개, 마무리 일격 약 45개 |
| 동시 발음 | v1 그대로: 인스턴스 26개 상한, 체감 예산 0.1초에 10(보통 8, 낮음 6)개 |
| 프레임마다 하는 일 | `setListener` 대입 12번, `update` 는 0.5초에 한 번 고리 감시. 할당 없음 |
| 재생 때 만드는 JS 객체 | WebAudio 노드뿐 (레시피는 정수 열쇠 캐시, 옵션·합성 층 인자는 모듈 상수 — v1 도우미 안의 작은 임시 객체 제외) |

## 10. 약한 점 (솔직하게)

1. **아무도 귀로 듣지 않았다.** 만든 환경에서는 소리를 들을 수 없어 크기·피크·스펙트럼만 재고 맞췄다. 층의 음량 균형과 "묵직함"은 폴드 스피커와 이어폰으로 들어 보고 고쳐야 한다 — 시험 페이지가 그 용도다. 가장 먼저 들어 볼 것: 마무리 일격, 받아치기, 종 가락 다섯, 마법사 주문.
2. **새 샘플은 전부 합성이다.** 종·칼날 울림·주문은 수식으로 만들어 깨끗하지만 녹음의 결(공기·잡음)이 없다. 특히 **마법사 주문**(포먼트 합성)과 **깊은 종**은 녹음·생성 소재로 바꾸면 가장 크게 좋아질 자리다. 유료 생성(Higgsfield 오디오)은 들어 볼 수 없는 상태에서 "기존보다 낫다"를 확인할 수 없어 쓰지 않았다(0 크레딧, `tools/higgsfield/manifest_soundfeel.json`).
3. **휴대폰 스피커는 300 Hz 아래가 거의 안 나온다.** 낮은 쿵(`sub`·`drop`)에 윗소리(삼각파)를 섞고 종에 윗부분음을 더했지만, 스피커에서 "묵직함"이 얼마나 남는지는 재지 못했다.
4. **발소리는 돌바닥 하나다.** 표면별(흙·나무·물)은 v1 샘플이 있으니 `step.*` 을 표면 인자로 넓히면 된다(다음 단계).
5. **진동 무늬는 기기에서 확인하지 못했다.** 8 ms 틱이 폴드 모터에서 느껴지는지, 60 ms 제한 때문에 연타에서 빠지는 틱이 어색하지 않은지 봐야 한다.
6. **배경 고리가 빼앗길 수 있다.** 동시 발음이 26개를 넘으면 엔진이 가장 오래된 인스턴스(밤거리 바탕)를 빼앗는다 — `update()` 가 0.5초 안에 다시 켠다(짧게 끊길 수 있다).
7. **적별 소리가 얕다.** 해골·마법사·박쥐의 대표 소리 한두 개뿐이다. 보스·적 5종이 정해지면 종류별 경고음(공격 예고)을 더해야 한다 — 타격감의 절반은 "맞기 전에 들리는 소리"다.
8. 방 울림은 생성 임펄스(잡음 + 초기 반사)다. 구역 4종의 차이는 길이와 밀도로만 냈다.

## 11. 다음 단계

1. 통합: `docs/v2/FX.md` §11 의 단계 그대로(효과 + 소리를 함께 꽂는 순서; 타격은 `bridge.strike(...)` 한 줄). 카메라마다 `setListener`, 구역 진입에 `setRoom`. 그다음에 효과 프리셋이 `hitFeel(...)` 의 값을 읽게 해서 두 표를 하나로 합친다(지금은 화면이 효과 프리셋의 값을 쓴다 — `r.stop`·`r.shake` 를 또 걸면 흔들림이 두 배가 된다).
2. 폴드에서 듣기: 시험 페이지를 폴드로 열어 §10-1 목록을 듣고 `table.js` 의 층 음량을 고친다(고친 뒤 검사 다시).
3. 애니메이션 접지 사건 → `feel.step`, 무기 궤적 시작 → `feel.swing` (표의 `lead` 와 동작의 판정 시각 맞추기).
4. 표면별 발소리, 적 종류별 예고음, 보스 전용 타격 층.
5. 종·주문을 녹음/생성 소재로 바꿔 비교(같은 이름으로 `assets/v2/audio` 에 넣으면 코드 변경 없음).
6. 배포: `assets/v2/audio` 를 웹·APK 묶음과 서비스 워커 캐시에 넣기, `assets/audio/LICENSE-CREDITS.txt` 에 v2 소리 절 추가(본문은 `assets/v2/audio/LICENSE.txt`).

## 12. 검수 (fxverify, 2026-11-17 15:10–15:55 UTC)

판정: **고쳐서 통과(PASS-WITH-FIXES)**. 검수 환경에서도 소리를 귀로 들을 수는 없었다 — 아래는 전부 숫자로 본 것이다.

다시 돌려 확인한 것:

- `node tools/v2/sound_check.mjs`: 렌더 298개 · 클리핑 0 · 빠진 파일 0 · 빈 소리 0 · 고리 이음매 튐 0 · 기능 시험 통과(보고와 같다). 세기별 타격 평균 L −24.8 · M −21.7 · H −18.6 · F −17.4 LUFS-M. 경고 1건은 보고에 적힌 그 경우(옛 샘플을 못 쓸 때의 마무리 일격이 리미터에 기댄다, 마스터 앞 +1.0 dBFS)다.
- **변형이 정말 달라진다**: 따로 돌린 두 번의 검사에서 타격 168가지의 피크가 하나도 같지 않았다(차이 중앙값 0.6 dB · 최대 4.0 dB). 시연 5종도 두 렌더의 차이가 신호 크기와 비슷한 수준이다(= 다른 변형 · 다른 높낮이가 뽑혔다).
- **새 파일**: 24개 · 253,275바이트(247 KiB) · 전부 AAC-LC 44.1 kHz 모노 · 풀었을 때 피크 최대 −1.0 dBFS · `LICENSE.txt` 있음(전부 수식 합성 원작). 색인의 해시와 맞는다.
- **2D 판 소리는 그대로다**: `src/core/audio.js` · `haptics.js` · `assets/audio` 의 마지막 변경은 이 작업이 시작되기 전이고, `node tools/test_sfx.mjs` 통과.
- 스펙트럼(ffmpeg 로 풀어 FFT): 3연타 시연은 에너지의 48 % 가 150 Hz 아래, 64 % 가 300 Hz 아래에 있다 → 휴대폰 스피커에서는 타격 무게의 큰 부분이 들리지 않는다(§10-3 이 적은 그대로이고, 숫자로는 "300 Hz 위에 36 % 만 남는다"). 종 가락은 67 % 가 300 Hz–2 kHz 라 스피커에서도 남는다.

찾은 것 · 고친 것:

1. **효과 쪽 사건 이름과 맞지 않았다.** 효과 엔진이 내보내는 소리 사건 53개 가운데 이 표(§6)에 있는 이름은 3개(`move.dash` · `move.jump` · `move.land`)뿐이었다 — 그대로 통합하면 효과 50종이 소리 없이 난다. 두 구역이 서로에게 "이름을 맞춰 달라"는 요청만 남긴 상태였다. → `src/v2/feel/fxbridge.js`(`bindFxSound(feel)` → `onEvent` · `strike` · `sync`)가 53개를 전부 소리 쪽 호출로 옮긴다. 20개는 표의 사건 그대로, 8개는 `feel.hit`, 4개는 v1 효과음(줍기 3 · 화염 숨결), 3개는 휘두름·발소리, 2개는 일부러 무음, **16개는 전용 소리가 없어 가까운 소리의 높낮이만 바꿔 빌려 쓴다**(재 죽음 · 숨결 시전 · 보호막 · 불기둥 · 운석 3 · 서리 폭발 2 · 낙뢰 2 · 종 시전 · 그림자 2 · 궁극기 빛창 · 궁극기 마무리). 검사 `node tools/v2/fx_sound_link.mjs`(표가 어긋나면 실패). 진짜 `feel` + 진짜 효과 엔진을 브라우저에서 이어 프리셋 32개와 난전 10초를 돌려 오류 0 을 확인했다(`node tools/v2/fx_verify.mjs bridge`) — 다만 헤드리스에서는 오디오 엔진이 켜지지 않아 **다리를 거친 소리가 실제로 울리는 것까지는 보지 못했다**.
2. **"소리와 화면이 같은 표를 읽는다"는 사실이 아니었다**(§0 을 고침). 효과 프리셋은 자기 값을 쓴다. 차이는 `docs/v2/FX.md` §11.3 의 표 — 예: 마무리 일격의 멈춤 0.133초(효과) vs 0.190초(이 표), 둔기 0.100 vs 0.137. 재질별 멈춤 배율은 화면에 반영되지 않는다.
3. 계약(§2)의 `feel.hit` 과 효과 프리셋을 같은 타격에 둘 다 부르면 소리는 한 번이지만 **흔들림이 두 번** 걸린다 → 통합은 `bridge.strike(...)` 한 줄로(FX.md §11.1).

보고가 실제와 달랐던 것 · 덧붙일 것:

- "마스터 앞 피크 최대 −0.4 dBFS" 는 돌릴 때마다 조금 다르다(이번에는 시연에서 −0.2, 대체 경로 +1.0). 무작위 변형 때문이다.
- **들어 보기용 `demo_*.m4a` 는 AAC 로 묶은 뒤 풀면 피크가 +0.9 ~ +1.7 dBFS** 다(엔진 출력은 −0.7). 재생기에 따라 시연 파일이 살짝 깨져 들릴 수 있다 — 게임 소리가 아니라 캡처 파일의 문제이니 귀로 판단할 때 감안할 것.
- **발소리가 아주 작다**: `step.*` 은 −41 ~ −31 LUFS-M 로 약한 타격(−24.8)보다 7–17 dB 작다. 폴드 스피커에서 안 들릴 수 있다 — 먼저 들어 볼 목록(§10-1)에 넣을 것.
- 날아가는 마법의 고리 소리(`loop.magic.*`)는 효과 엔진이 탄의 자리를 밖으로 내주지 않아 아직 붙일 수 없다. 적 정의에 `material` 이 없어 통합 초기에는 모든 적이 한 재질로 들린다.

## 14. 깨지는 것의 소리 (BREAK, 2026-11-18)

(English.) Events in `src/v2/feel/table.js` `EVENT` (made like the others: layers + recipe); samples synthesized by `python3 tools/v2/audio/build_break_audio.py` into `assets/v2/audio` (18 files, 128 KB, entries merged into `index.json` - the folder ships whole).

| event | layers | recipe |
|---|---|---|
| `break.clay` | `n clay_crash` 0.92 - `o candle` 0.5 p 1.12 (q1) - `n clay_tinkle` at 0.09 s, random start (q1) - `n debris` at 0.13 s p 1.5 (q2) | bus `f3_enemy`, gain 1.15, haptic `breakL`, stop 0.03, shake 0.07 |
| `break.clay.b` | `n clay_crash` p 1.08 - `o candle` p 0.9 (q1) - `n clay_tinkle` at 0.16 s p 1.12 | same |
| `break.clay.c` | `n clay_crash` p 0.94 - `o hit_stone` p 1.3 (q1) - `n clay_tinkle` at 0.05 s p 0.9 (q1) - `n debris` at 0.2 s (q2) | same |
| `break.crate` | `n wood_crack` - `o step_wood` p 0.8 - `s knock` (q1) - `n wood_clatter` at 0.07 s - `n debris` (q2) | gain 1.1, `breakL`, stop 0.035, shake 0.09 |
| `break.barrel` | `n wood_crack` p 0.78 - `s thud` - `n wood_clatter` p 0.82 at 0.08 s - `n hoop_ring` at 0.05 s - `o clang` p 0.7 (q2) | gain 1.15, `breakL`, stop 0.04, shake 0.11 |
| `pickup.clink` | `n coin_clink` | bus `f3_foley`, gain 0.7 |

- **Why it says clay**: `clay_crash` (4 variants, 0.55-0.66 s) = the snap of the wall + a dry band-passed clack + **the hollow knock of the vessel** (380-570 Hz, 24 ms - a pane of glass has none) + a short bright ring of six inharmonic partials (base 1.0-1.4 kHz, 50 ms) + big pieces landing (0.85-2.5 kHz) + small shards raining down with bounces (1.6-5.2 kHz). Measured spectrum of the four files: 17-21 % in 300 Hz-1 kHz, 57-66 % in 1-3 kHz, 13-19 % in 3-8 kHz (a struck glass sample of the old pack: 100 % in 1-3 kHz, no body, 0.05 s).
- **Never the same twice**: three layer sets (the scene never repeats one in a row) x 4 crash variants and 3 tinkle variants (the bank never repeats the last variant) x the scene's pitch 0.9-1.14 and level 0.9-1.1 x each layer's own +-4.5 % pitch, +-8 % level x a random start of the tinkle layer (0.08-0.14 s) x the kind's size (urn 1.2, pot 1.0, jar 0.9).
- Wood: `wood_crack` (two cracks 20-40 ms apart, a 140-230 Hz knock, splinters), `wood_clatter` (6-9 boards landing: free-bar modes 260-880 Hz), `hoop_ring` (an iron hoop: partials of 690 / 820 Hz, three bounces, a wobble that speeds up as it settles).
- Haptic `breakL`: pad weak motor 0.3 for 45 ms, phone 6 ms (the lightest enemy blow that vibrates a phone, `hitM`, is 8 ms).
- Honest: all of it is synthesis by formula, judged by spectrum and envelope in this container - nobody has heard it on a phone speaker yet.

## 15. 건넘의 소리와 진동 (CROSSING, 2026-11-18)

- Events (table.js, all `flat`): `cross.gather` (the bell's light gathers: shimmer + wisp) → first toll `bell.toll` (as before) → `cross.rush` under the passage (1.25 s climbing, cut at its top; `cross.rush.long` starts it 1.75 s into the three-second form) + the bed `loop.cross` (loop kind `holy`, stopped by the second toll with a 0.1 s fade) + one `cross.beat` per ring of the passage (first at 0 s, then 0.40 / 0.47 / 0.54 … s apart; level −6 % and pitch +3 % per beat) → second toll with its tail: `cross.arrive.past` (toll at 0.84 + `cross_tail_past`: warm, low) or `cross.arrive.now` (toll at 1.19 + `cross_tail_now`: cold, glassy). The refusal: `cross.dull`.
- Haptics: `crossBeat` (pad 0.22 / 0.1 for 60 ms, phone 8 ms), `crossArrive` (pad 0.8 / 0.5 for 320 ms, phone 40-40-90), `dull` (pad 0.3 / 0.05 for 80 ms, phone 14-40-10).
- New samples (`python3 tools/v2/audio/build_cross_audio.py`, synthesis by formula, 66.9 KB together): `cross_rush_1` 12.6 KB · `cross_swell_1` 5.8 KB · `cross_tail_past_1` 18.4 KB (lazy) · `cross_tail_now_1` 23.4 KB (lazy) · `bell_dull_1` 6.7 KB.
- Honest: judged by level and envelope only - nobody has heard them, in this container or on a phone. While the rules run slowed (the ring), sounds are low-passed and pitched down by the existing time-scale rule; the passage sets the time scale back to 1.

## 16. Hit feel end to end (WHIP, 2026-11-19) — `node tools/v2/whip_feel.mjs`

(English.) The tool plays every hero hit type on the pad's own pointer handlers against every enemy kind an area holds and against a breakable, at 60 Hz (one frame per tick) and 120 Hz (two frames per tick), and records the display frame of: the drawn lash touching the target, the picture freezing, the hit preset in the effect engine (and whether its point lies on the target's body), the hit flash, the hurt pose, the damage number, the request to the audio engine (its start is 4 ms later, plus the spread below) and the vibration request.

- **Measured (graveyard_now, phone-size screen; soldier, ghost, grave-keeper, bat, jar; 45 hits):** every one of those is on the contact frame itself at both rates (offset 0). Before this change the lash was drawn interpolated, one tick behind the rules: spark, number, flash and sound came one frame (60 Hz) or two frames (120 Hz) before the lash was seen on the enemy, and the freeze one tick later. Now the frames of a hit tick draw the tick itself (`scene._hitSnap`), and the freeze starts on that frame.
- **Light, medium, heavy** — the feel strength of a move is `MOVES[id].strength` (`feel` in `moves.js`; the rules' `str` is unchanged). Measured on a skeleton soldier (whip x0.9, bone x1.05):

| move | feel | frozen ticks | hit-stop | shake | kick | zoom | vibration (phone) | sound layers |
|---|---|---|---|---|---|---|---|---|
| hit 1 | L (was M) | 3 | 0.043 s | 0.10 | 3 | - | `hitL` 5 ms (was none) | 3 |
| hit 2 | M | 4 | 0.063 s | 0.16 | 5 | - | `hitM` 8 ms | 6 |
| sweep, plunge | H | 6 | 0.095 s | 0.26 | 9 | 1.02 | `hitH` 15 ms | 7 |
| hit 3, charged coil | F (coil was H) | 8 | 0.126 s | 0.36 | 13 | 1.035 | `hitF` 18-22-30 ms | 8 |

  A full combo freezes 0.232 s in all (was 0.252 s). The sweep was not measured against an enemy by the tool (its finger script does not land it); it uses the same code with strength H.
- **Several things struck in one tick sound like several**: hits - up to five starts 24 ms apart, level x0.8 each (was three, the fourth silent); events of the enemy bus (`break.*`, wake rattles) - up to five starts 28 ms apart, level x0.86 each, and the bus' same-name gap is 0 (was 0.03 s: the engine dropped the second and third jar of one blow unless their random level happened to be louder than the first). Measured: three soldiers in one third hit = 3 starts at 0 / 24 / 48 ms; three breakables in one tick = 3 starts at 0 / 28 / 56 ms. All inside the engine's budget (10 feel starts per 100 ms, six voices on the hit bus, five on the enemy bus).
- (The refusal of a crossing, `cross.dull`, was not touched by this pass - done by WHIP2: §17, which also replaces the bullet above.)


## 17. Many at once, and the bell that stays shut (WHIP2, 2026-11-19) — `node tools/v2/whip_many.mjs` · `node tools/v2/whip_bell.mjs`

(English. Supersedes the last two bullets of §16.)

- **A flurry** (`src/v2/feel/sound.js` `FLURRY`). Things struck in one rule tick are one flurry. Hits: up to **6 / 5 / 5** voices (quality high / medium / low - never fewer than the five it was) 24 ms apart, each x0.8 of the one before. One flurry = the asks within 12 ms of its first ask while a slot is still to come - so a tick that straddles a step of the audio clock is still one flurry (the old test, 4 ms from the first ask, split it into two full-level starts). The enemy bus (`break.*`, wake rattles, calls) is a **queue**: one start per 28 ms slot whatever the tick, at most 6 / 5 / 5 slots ahead, each x0.86 - jars broken over two ticks run on as one clatter. The bus holds six voices (was five).
- **Why the count was wrong before.** The engine's budget (10 / 8 / 6 feel starts per 100 ms) counts every ask of a tick at the instant of asking, although the flurry is spread over 120-140 ms. Six sleeping soldiers struck by the first hit asked for 6 hits + 6 rattles on one instant: 5 + 4 started at high, 4 + 3 at medium, 3 + 2 at low. Both buses are now `prio` (exempt from that count, still counted against steps and foley); their own limit is the flurry: one start per slot, 6 / 5 / 5 a flurry.
- **A finishing blow** (the big bus) is no member of the flurry: it sounds on its tick at full level wherever the rules struck it in the tick - it used to come as the sixth of six, 120 ms late at a third of its level - and the tick's other voices step under it (x0.6: the ones already started are turned down in 3 ms, the later ones start there). Without that the three full-level starts on one instant ran the mix 3 dB into the limiter.
- **Measured** (offline, the game's engine with the phone's sample rates; struck → started at high / medium / low):

  | one tick | before | after |
  |---|---|---|
  | first hit (light) through 6 soldiers | 5 / 5 / 5 | 6 / 5 / 5 |
  | the same, soldiers asleep (hit + rattle each) | hits 5 / 4 / 3 · rattles 4 / 3 / 2 | hits 6 / 5 / 5 · rattles 6 / 5 / 5 |
  | 7 breakables | 5 / 5 / 5 | 6 / 5 / 5 |
  | finishing third hit through 6 + 7 breakables (the loudest moment) | finisher at 120 ms x0.33 (struck last) · other hits 5 · breaks 3 / 1 / 0 | finisher at 0 ms x1 · other hits 5 / 5 / 5 · breaks 6 / 5 / 5 |
  | its peak after the limiter (before it), dBFS | -0.50 … -1.01 (+0.81 … -3.03) · 0 clipped samples | -0.47 … -0.87 (+0.78 … -2.14) · 0 clipped samples (three runs) |

  No quality starts fewer voices than before in any case measured.
- **The bell that stays shut** (`cross.dull`, `src/v2/game/crossing.js` phase dull and `refuse()`): on the big bus, flat, no room send (a refusal has no tail): `bell_dull` at pitch 0.8 + thud + sub + knock; haptic `dull` = the low motor alone 0.8 for 120 ms, one 36 ms pulse on a phone (it was a light double tick that read as a notification). With it: a thick grey ring from the foot of the bell that gutters at two metres (116 px), the colour drained inside it, the hero thrown back (`hero.recoil`, picture only), one thump of the camera straight down, the night badge beating twice; free again after 0.52 s. `feel.tap('cross.dull', fn)` lets the scene stage all of it whoever plays the sound (the story's own refusal at the hall's bell). At a sealed bell and in the queen's first act the long ring's golden toll and light are kept back (`cx.shutNow()`). `whip_bell`: 12-20 of 255 over 30-40 % of the picture (it was under 2), on fold_open and phone2, at a bell with nowhere to stand, the sealed bell of 1697 and the hall's bell.
- Honest: levels and counts only - nobody has heard a flurry of six or the dull toll on a phone speaker. `under: 0.6` and the two level factors are first guesses by measurement.

## 18. The chapter's magic (MAGIC, 2026-11-29) — `node tools/v2/magic_cost.mjs` (the flurry line) · `node tools/v2/fx_sound_link.mjs`

New entries at the END of the table (`table.js` `MGX`, spread into `EVENTS` after everything else; no entry before them was changed). Nothing was recorded or generated: every sound is layered from the packs (`bell_high`, `bell_mid`, `bell_toll`, `ring`, `cross_tail_*`, `clay_tinkle`, `cloth`, the v1 `screech` and `bell`) and the synth (`wisp`, `shimmer`, `drop`, `sub`, `air`, `snap`, `zap`). The effect presets ask for them by their own names (`fx.sfx('magic.echo')` ...) and the bridge (`fxbridge.js`) maps them.

| entry | bus | layers | when (preset event) |
|---|---|---|---|
| `echo.ring` | bell | `bell_high` 0.37 · `wisp` x1.4 (the rising, searching tail) · `shimmer` x1.5 (from medium quality) | the echo that found something (`magic.echo`) |
| `echo.none` | bell | `bell_high` 0.21 a fourth lower · `wisp` x0.8 · `air` | the echo that found nothing (`magic.echo.none`) |
| `echo.ping` | magic | `bell_high` x1.498 · `ring` x1.7 | one per ghost found, at most three: the bridge plays it at x1 / x1.122 / x1.26 and 1 / 0.95 / 0.9 (`magic.echo.ping1..3`), on the tick the ring reaches the ghost |
| `knell.toll` | bell | `bell_toll` x0.84 · `drop` · `sub` · v1 `bell` x0.42 · `cross_tail_past` | three times, a fourth apart: the bridge plays x1.19 / x0.891 / x0.667 (`magic.knell.toll1..3`), 0.05 / 1.0 / 1.95 s after the knell; haptic `toll` each (the long one); ducks the music 0.5 for 2.6 s |
| `knell.breath` | enemy | v1 `screech` x0.42 at 0.37 · `air` x0.45 · `wisp` x0.55 | her last breath, under the first toll |
| `knell.shimmer` | magic | `shimmer` x1.5 · `bell_high` x2 · `cross_tail_now` | the soft high end, with the third toll |
| `knell.small` | bell | `bell_mid` x0.749 · `drop` · `shimmer` | the knell on a lesser kneeling enemy; haptic `chime` |
| `knell.post` | bell | `bell_mid` · `bell_high` · `shimmer` | a knell hung on a bell post; haptic `chime` |
| `lantern.strike` | magic | `ring` x1.45 · `bell_high` x1.19 · `snap` · `wisp` | Sera's lantern is struck (a struck glass); haptic `cast` |
| `loop.lantern` | loop | the `holy` loop at 0.13 | the low warm drone while the light holds (the scene starts it at the cast and stops it when the rules' light ends) |
| `lantern.crack` | magic | `clay_tinkle` x1.5 · `snap` · `ring` x0.9 | the rim breaks, half a second before the light ends |
| `queen.sweep` | enemy | v1 `screech` x0.8 · `air` · `wisp` · `cloth` | 울음 물결, at the strike |
| `queen.scream` | big | v1 `screech` x0.62 and x0.93 · `zap` · `air` · `sub` | 비명, at the strike; haptic `hitH` |
| `queen.shatter` | enemy | `clay_tinkle` x1.7 · `ring` x1.9 · `snap` | her song is broken |

- **Levels (MAGICFIX, 2026-11-29).** The verifier measured every voice offline through the game's mix (`node tools/v2/sound_check.mjs --quick --no-demos`, `sound_check.json`): the echo and the queen's scream sat 8 to 10 dB under a hit, `knell.breath` was as good as silent. Raised in the table (every level is linear; the event gain is 1 now and the rest is in the layers). LUFS-M / peak before the master, before -> after: `echo.ring` -26.0 / -19.5 -> **-19.8 / -13.2** · `echo.ping` -25.5 / -18.9 -> **-19.8 / -14.0** · `echo.none` -31.5 / -25.6 -> **-24.8 / -18.7** (5 dB under the ring: "nothing here") · `queen.scream` -23.1 / -14.3 -> **-15.7 / -7.2** · `queen.sweep` -26.9 / -16.7 -> **-19.8 / -12.5** · `queen.shatter` -27.6 / -19.9 -> -20.4 / -9.1, then 0.8 dB down (aim -22; its glass has variants 1.6 dB apart) · `knell.breath` -38.7 / -30.7 -> **-26.8 / -21.3** · untouched: `knell.toll` -13.1 / -3.2, `lantern.strike` -22.2. The check itself: no clipping, no missing file, one warning as before (`fallback.finisher` leans on the limiter). The knell in real time with the hall's music (`magic_verify.mjs --set knellsound`, peak before the master per quarter second): tolls -8.3 / -3.5 / -2.7 dBFS (before -6.1 / -3.5 / -3.5; nothing that plays with toll 3 was changed - the 0.8 dB is the run), the quarter second after toll 1 rose from -12.3 to -10.1: that is the breath, heard now. NOT measured after the change: ten echoes in ten seconds, and the echo's ring counted through a flurry of six hits (`magic_cost.mjs`). Nobody has listened.
- **The night's pitch**: bell voices of the bridge (`EB`: the echo, its pings, `knell.small`, `knell.post`) are multiplied by `bridge.bellPitch` — 0.84 in 1697, 1 tonight, as the tolls of the crossing are (`Magic.tick` sets it when the area's era changes).
- **Living with the flurry rule (§17)**: the bell bus is `prio` (not counted by the engine's starts per 100 ms) and holds three voices — the echo's ring is on it; the pings and the knell's shimmer are on the magic bus (five voices, not budgeted) so that a ring, three pings and a toll never crowd one bus. `magic_cost.mjs`: six hit voices and an echo asked in ONE tick -> 6 asked, 6 started, on fold_open and phone2 at both tiers (after 2.5 s of real time: the tool's ticks run faster than the audio clock, so voices of earlier stretches must be let end first — measured without that pause the bell bus was full and the echo was refused, which is the bus doing its work, not the flurry).
- **The rules' own golden toll** (`bell.toll` asked by the rules on a full long ring) is kept back when another toll answers in the same moment: while a crossing waits for the other night (it tolls itself when the answer is yes; a refusal has the dull toll alone — the late case of §17) and when a knell follows (its first toll is the answer). A crossing that succeeds therefore has ONE toll as its ring leaves the bell (it had two, 0.1 s apart) and the second toll on the far side.
- Honest: nobody has heard any of these. `fx_sound_link.mjs` passes (every sound name of every preset is mapped).

## 19. Three sounds for three new pictures (FX3, 2026-11-29 / 2026-12-22) — `node tools/v2/fx_sound_link.mjs`

At the END of the table (`FX3X`), all on the magic bus, layered from the packs and the synth; nothing recorded or generated, no earlier entry changed.

| entry | layers | when |
|---|---|---|
| `cast.break` | `clay_tinkle` x2.2 · `ring` x2.5 · `snap` | the ring of a mage's cast shatters (echo, or a blow) |
| `death.armor` | `clang` x0.72 · `hoop_ring` x0.8 · `debris` | the keeper's plates are down, 0.3 s after the armour gives way |
| `ghost.rise` | `wisp` x0.62 · `air` · `bell_high` x0.5 (high quality) | a ghost the queen calls rises |

The other deaths, a ghost gathering or thinning and the posts' beat are silent on purpose. A bolt's burst now takes the sound of its own element (the mage's: `magic.blood.impact`; until 2026-12-22 every bolt used the scene's default, which is the same `blood` - so nothing changed to the ear there, only the queen's three cold shots now break as `ice`). Nobody has heard these.

## 20. The world sounds (AMBIENCE, 2026-12-23) — `node tools/v2/sound_bed_check.mjs [--files | --areas a,b | --states]`

`src/v2/game/ambience.js` — one object a scene (`sc.amb`), called once a frame at the top of `update` and released in `exit`. It reads the scene (area, crossing phase, `hud.modal`,
enemies) and asks nothing of it; the crossing has no hook. Its work is done eight times a second. Silent behind the title screen (`sc.owner`).

- **Voices**: its own WebAudio nodes into the effects bus (`eng.sfxG`, so the effects volume rules them). 2 bed loops, at most 6 placed loops (the nearest), at most 2 single sounds. They do
  not count among the engine's 26 places. No single sound starts in a fight, a dialogue, a pause, or while an old bed is leaving.
- **`BEDS`** in that file is the table: per area the loops (level, side, how the level moves along the street or into the depth), the single sounds (level, near and far distance, weight, place,
  pitch) and the seconds between them. `placesOf(area)` finds what sounds at a place: fire anchors (fires within 190 px are one; size 0.9 and up = `blaze`), the forge, the candles of 1697.
- **`LEVELS`**: bed / music by what goes on. walk 1 / 0.84 · fight (four awake, an elite or the queen) 0.8 / 1 · dialog 0.56 / 0.47 (-5 dB) · pause 0.4 / 0.6 · kneel 0.06 / 0 · great bell
  0.2 / 0.3 for its first second · passage 0.14 / 0.84. The music is moved at `eng.musicIn`, before the engine's own duck and volume, and goes back to 1 on leaving.
- **The tune of the other side** starts while the way there is still covered (in the passage, in the black of a door), so its decoding is hidden. The queen awake again tonight gets
  her own tune back; a save in the bell tower no longer wakes in silence.
- **Files**: `assets/v2/audio/bed/` (41 files, own `index.json`), built by `tools/v2/audio/build_bed_audio.py` from formulas. Read by a second `V2Bank` at 24 kHz, one file a pass, only what
  this area and its other night need. A loop file holds 0.15 s of its end before its start; `sealLoop` blends the loop's last 80 ms into it once, so the jump has no step.
- **Ground** (`src/v2/feel/ground.js`): `feel.sound.ground = (pos) => code`. Puddles, heaps of bones and moss or leaves win over the strips of a floor, strips over the floor. `GROUND_EVENT` in table.js
  turns `step.walk|run|sprint`, `move.land`, `move.land_heavy` and `move.dash` into the event of that ground; without a ground reader everything is stone, as before.
- **The others' steps**: bus `f3_foe` (three places of its own). Enemies by their gait (a foot at 0 and at 0.5), people the story walks by distance. `step.iron` · `step.bones` · `step.drag` · `step.sera` · `step.other`.
- **Heard before seen**: an enemy not yet awake, 240 to 820 px away, sounds once from its side (bones, a wing, a sob, iron).

## 21. PIECE 2: beds, sounds, what the whip meets (MAGIC, 2026-12-23) — `node tools/v2/sound_bed_check.mjs --piece 2 --areas convent_now,...` · `node tools/v2/fx_sound_link.mjs`
- **Beds** (`ambience.js` `BEDS`, `MUSIC_OF`): rosehill_now / past, convent_now / past, inn_now. Loops of their own: `held` (the stopped hall: one long tone, nothing else moves), `psalm` (1697); singles: broom, spoon, glass ticks, petals. In the hall of the stopped supper bed and steps sink and the fire makes no sound; when the last one is free the supper is heard for 2 s, then the house of tonight. At the gorge the wind takes the tune. The inn: music at .36 under the talk.
- **New sounds by formula** (`tools/v2/audio/piece2_sounds.py`, `build_bed_audio.py`): candle_catch, candle_note (one note, lifted by the code up the scale), rose_chord, glass_ring, glass_lid, thorn, gust, veil_breath. New rows stand in `P2X` at the end of `table.js`. New materials: `glass` (the maid), `gown` and `husk` (Elsebeth young and old).
- **Ground**: petal, shard and clay have steps of their own; `ground()` below 0 = no foot is heard there.

| thing | contact | row |
|---|---|---|
| thorns | a wet crack, petals, a red-brown spark; the hedge closes again | `thorn.hit` |
| mirror maid | porcelain: each blow chips silver, the third blow rings; death = twelve shards | material `glass`, `maid.ring` |
| hand mirrors, the tall cracked one | break | breakables |
| `m1`–`m4`, `b1`–`b4` | a dull ring, no crack | `mirror.dull` |
| linen, long curtains | tear | `cloth.tear` |
| stopped figure | **no sound at all**, the streak is lost inside it, a little dust falls | none |
| Elsebeth | heavy cloth and petals; old: dry cloth and plaster dust | `gown`, `husk` |
| the tempered whip | a lower iron ring under its crack | `whip.temper` |

The rules know nothing of glasses on the wall and of cloth: `NightFx._met` asks once in a swing, in its first striking tick, with the rules' own shape test.
- The stopped release: a breath, the clink of a cup, two steps — **no toll** (`still.free`). The anchor in 1697: `anchor.warm` (the toll at pitch 0.84); tonight `anchor.answer`. The story still plays `bell.toll` at both places until its two rows name them (`p2_events.js`, ev4_anchor_past and ev4_anchor_home).

## 22. PIECE 4: iron and fire (SOUND, 2026-12-24) — `node tools/v2/sound_anvil_check.mjs [--areas a,b] [--counts 7,1] [--rest] [--mix]` · `sound_check.mjs --rows "iron|ember|gust"` · `sound_bed_check.mjs --piece 4 --areas west_now,forge_now`

Nothing of this sounds before chapter 5: `host.piece >= 4` and its places (or the flag `p4_open` in the village and the inn). The older recipes are the same to the letter. 50 files, 373.5 KB, all by formula (`tools/v2/audio/piece4_sounds.py`, built by `build_bed_audio.py`); they stand in the bank's index marked `p4` but not in its `names`, so no other chapter fetches them. `feel.warm4()` asks for three of them a frame; the ambience does it as soon as the chapter has begun.

**The scale.** D minor without its sixth: `DAWN_SCALE` in `table.js` = D E F G A C D. The anvil rings in its last note. `feel.note('dawn_note' | 'ray_light', i, pos)` plays note i (0 to 6).

**The anvil** (`src/v2/feel/anvil.js`, `sc.amb.anvil`). One stroke every 1.1 s, as many as brothers still stand, then 3 s of silence. The strokes lie on the audio clock.
- `strokesLeft(sc)`: `host.strokes()` first; without it 7 less the `p4_*_sent` flags, 0 once `ev6_captain` is done. Asked again before every stroke, so a relief takes one away in that very round.
- Under each stroke lies the soft note of one brother (rolf ian dit bern loren markus = the first six); who has gone takes his note with him.
- `anvilPlace(area, h)`: Eshville's west gate -16.5 dB / 1000 Hz, falling to -22.5 at the far end (the sheet's -18 / 900 lay in the wind, 0.3 dB over it) · inn -25 / 620 · road and yard -16 to -9 / 1000 to 2200 · forge -3 dB less 2.6 a thousand px, a wall between 1.2 dB less and darker. Behind a wall it is quieter, not gone.
- `sc.amb.tell()`: the plate has turned, a new round begins two beats after the last stroke; returns the seconds until its last stroke has rung (for the story's step `reliefTell`).
- `sc.amb.anvil.onStroke = (who 0..6, n, level) => {}` is called on the frame a stroke sounds: dust from the beams.
- When n falls to 0: two seconds of `deep` alone, no tune. In 1697 a hammer of the common sort strikes at the anvil until `p4_chain_cut`; from then on forge_past has no hammer and no tune for the rest of the game.

**What a blow meets.** Material `iron` (black: 0.17 s, dead above 1.5 kHz, no spark, stillness 0.03 s) and `ember` (glowing: bright at 2.4 kHz, a sizzle, 0.06 s). New fields of a material: `stopTo` (the stillness itself, whatever strikes; times .8 / 1 / 1.15 / 1.4 by strength) and `mute` (how much of the weapon's own crack is left). New weapon `iron` = Bran's hammer and shield, with `stops` in seconds by strength (.05 / .06 / .09 / .11) where the others have a factor; `blunt` stays as Sera has it.

**Rows** (`P4X`): `iron_dull` `iron_glow` `heat_rise` `molten_drop` `plates_rattle` `quench` · `ember.kneel` `ember.rise` `ember.turned` · `hook_throw` `hook.out` `hook_shield` `hook.haul` `hook.reel` `hook.back` · `slab_slide` `lean.grind` `lean.home` `thaw_fire` `fire.thaw` `portcullis` `grate.warn` `grate_fall` `grate.up` `big_chain` `valve` `plate_turn` `plate.on` `plate.half` `plate.shut` · `gust_warn` `gust` `gust.split` `gust.held` · `shield_set` `shield_bash` `shield_ram` `axe_stick` `charge_scrape` `gareth.step` `gareth.swing` `gareth.kneel` · `clasp_open` `clasp_shut` `relief_note` `ray_light` · `dawn_line` `dawn_note` `dawn_wall` `dawn_fall` · `wood_crack_far` `iron_groan` `horse_breath` `anvil`. (`furnace`, `bellows` and `links` are loops of the bed, not rows.)

**Hush.** A row with `hush: seconds` stills every voice, the bed and the tune for that long and then stands alone: `clasp_open` (0.1 s, stop 0.14 s, one bell note A6).

**From the rules to the sound** (`src/v2/feel/iron.js`). `sc.amb.event(name, a, b)`: hook (by state), relief, kneels, risesAgain, shieldTurned, heat, heatDull, plateShut, gustHeld, rays, clasp { id, shut }, stroke. Read every frame because nobody announces them: `sim.mv.grates` (warn, down, up), `sim.mv.flames` (warn, on; `split` = two halves, 170 px to each side of him), `sim.mv.heat` (white), `e.glow` rising in a wind-up. The same row not twice within 0.07 s.

**Beds.** west_now `wind_grave` `blaze` · west_past `leaves` `crickets`, horses behind the stall doors · forge_now `deep` `links` · forge_past `furnace` `bellows` (louder as one comes nearer: `from: [x, z, reach]`). New in a BEDS row: bank `'n'` (the feel module's samples), `zs: [[z, k], ...]`, `until: flag`. forge_now's tune stands at half until the captain; at Eshville's west gate tune and wind (x 0.62) give way to the far hammer.
