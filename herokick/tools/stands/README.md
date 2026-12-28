# 관중석 조립 (stands kit)

경기장 한 곳은 **부품 한 벌 + 칠판 한 장 + 설계 한 줄**로 선다.

| 무엇 | 파일 | 만드는 법 |
|---|---|---|
| 부품 44개 (줄, 계단, 난간, 벽, 지붕 7종, 벤치 지붕, 선수 통로, 전광판, 조명탑, 현수막, 사진 기자 …) | `assets/props/stands_kit.glb`, 목록 `index.stands.json` | `/opt/hk-venv/bin/python tools/stands/kit.py` (Blender, 5초) |
| 구장별 손그림 칠판 (512 × 768, 12칸) | `assets/tex/stands/<구장>.webp` (`track` = 핫케이크 리그의 구장) | `/opt/hk-venv/bin/python tools/stands/trim.py [구장 …] [--sheet 확인.png]` |
| 광고 (지어낸 스폰서, 전광판용 · 천막용) | `assets/tex/stands/ads_led.webp`, `ads_cloth.webp`, `ads_town.webp`(컵케이크), `ads_nation.webp`(케이크) | `node tools/stands/ads.mjs` |
| 설계 | `src/gfx/stage/standplans.js` | 손으로 쓴다. 낱말 풀이는 파일 머리에 있다 |
| 쌓는 코드 | `src/gfx/stage/stands.js` | `buildStands({ pitch, plan, quality, night, assets })` |
| 검사 | `tools/stands/sight_check.mjs` | 설계가 맞물리는지, 어느 카메라에서도 공과 운동장을 가리지 않는지 |

만든 뒤에는 `node tools/manifest.mjs` 를 돌린다.

광고와 응원 천의 글씨는 `tools/stands/fonts/` 의 두 글꼴로 굽는다(검은고딕과 도현, SIL OFL 1.1). 메뉴가 쓰던 글꼴이었는데 메뉴에서 빠지면서 이리로 옮겼다. 게임은 이 파일을 받지 않는다.

## 규칙

- 앞줄 선은 `front { x, z, r }` 이다. 긴 쪽 관중석은 `±(x − r)` 에서 모서리와 만나고, 양 끝 관중석의 길이는 `2 × (z − r)` 이다. 맞지 않으면 틈이 생긴다(검사가 잡는다).
- 줄 수(`rows`)는 긴 쪽 · 모서리 · 끝이 같아야 한다. 위층은 달라도 된다.
- 글자 하나가 한 칸이다: `S` 자리 2 m, `s` 자리 1 m, `A` 계단 1 m, `T` 관중 출입구 2 m, `D` 벤치 지붕 4 m, `P` 선수 통로 4 m.
- 운동장에서 26 m(옆) · 16.5 m(위아래) 안에는 관중석을 세우지 않는다.
- 카메라가 관중석 안 · 아래 · 뒤에 있고 그 너머로 운동장이 다 보이지 않으면 그 면은 사람과 함께 사라진다(`stands.update`). 지붕만 막으면 지붕만 사라지고 자리와 사람은 남는다. 가까운 쪽은 카메라가 반대로 볼 때만 나온다. 새 부품을 더해도 이 규칙이 옆모습을 다시 재므로 손댈 것이 없다.
- 부품은 한 면이 한 덩어리로 합쳐진다. 부품을 더해도 그리기 횟수는 늘지 않고 삼각형만 는다.

## 도전 모드 구장 V2–V7 (CAREER_SPEC 11장)

설계는 `venuePlan('V2' … 'V7')` 에 있다. **V3 은 핫케이크, V4 는 컵케이크, V5 는 케이크 리그의 구장으로 이어져 있다** (아래 '이어진 길'). 나머지는 화면으로 확인만 했고 아직 경기에 잇지 않았다.

| 등급 | 설계 | 자리 수(그림) |
|---|---|---|
| V2 | 한쪽에 세 줄 나무 의자, 조명 기둥 4 | 159 |
| V3 | 앞줄을 23 m 까지 물려 트랙을 깔았다(`front.apron` 7 m), 본부석만 지붕 | 1,696 |
| V4 | 사방 한 층 8줄, 본부석 지붕 끝의 빛 띠, 조명탑 4 | 1,808 |
| V5 | 두 층(끝 위층 5줄) + 지붕, 위층 끝 LED 띠, 모서리 전광판 | 2,768 |
| V6 | `upper` 를 두 개 쓴 세 층, LED 두 단 | 3,317 |
| V7 | V6 + 모든 칸 현수막, 깃발 띠, 금빛 간판 틀 | 3,317 |

잇는 법(`src/gfx/stage/arena.js` 와 `venue.js`):

1. `context.venue.tier` 가 V2 이상이면 `planOf(pitch)` 대신 `venuePlan(tier)` 를 쓴다. 지금은 `dress`(V0 · V1 의 꾸밈)가 있으면 관중석을 아예 부르지 않으므로 그 조건을 `dress && !venuePlan(tier)` 로 바꾼다.
2. 사람 수는 `style.fill` 과 각 면의 `fill`(0–1)로 정한다: `resolveVenue().crowd.fill` 을 곱한 사본을 넘긴다. 구단마다 다르게 하려면 시드로 `cloth.seq` · `board` · `glow` 와 `far[0].cols` 의 순서를 바꾼 사본을 넘긴다. 설계는 얼어 있으니(`Object.freeze`) 펼쳐서 새로 만든다.
3. 간판: `boards.js` 는 구장 종류로 광고 판을 고른다. 동네 · 지역 이름(V2 · V3)은 `ads_cloth`, V4 는 `ads_town`, V5 는 `ads_nation` 을 쓴다. 컵의 결승은 어느 구장이든 금빛 전광이다. 간판 수(V2 6–8개)는 울타리 조각을 덜 세워 줄인다.

### 이어진 길 (V3, POLISH_SPEC 6.4)

- `src/gfx/stage/venue.js` 의 `groundPlan(context)` 가 핫케이크의 경기에만 `{ key, plan, share }` 를 준다. `plan` 은 V3 의 사본이고, 현수막의 차례(`cloth.seq`)와 간판의 틀(`board`)은 구장 주인의 이름이 고른다. `stage.js` 가 `buildArena({ …, ground })` 로 넘기고 `arena.js` 는 `planOf(pitch)` 자리에 이 설계를 쓴다. 조명, 골 장면, 관중 소리, 전광판의 연출은 영웅 경기의 길 그대로다. `src/data/career/venues.js` 의 표에는 V3 의 줄을 더하지 않는다: 줄이 생기면 그 셋이 함께 바뀐다.
- 사람 수: `share = min(1, 0.96 × 말한 수 / 2500)`. `seatShares()` 가 지은 관중석의 자리를 세어 덩이마다 `fill` 을 적는다. 합은 `share` 그대로이고, 사람은 본부석 가운데부터 모이고 모서리가 늦게 찬다. 화질이 낮아도 같은 몫이 찬다.
- 간판: 설계의 `ads: 'cloth'` 가 `boards.js` 에서 천 간판(`ads_cloth`)을 고른다.
- 바닥: `track.webp` 의 `aisle` 칸이 트랙이다(`style.apron: 'aisle'`). 한 장이 1 m 이고 아랫변의 흰 줄이 레인의 금이다. 계단도 같은 칸을 쓰므로 흰 줄이 계단코가 된다.
- 검사와 사진: `node tools/career/venue_check.mjs --pure --ground` (브라우저, 1–2분).

## 운동장 둘레에서 일하는 사람

`plan.loose` 의 사람 낱말(사진 기자, 볼 보이, 안전 요원, 감독, 후보 선수)은 `anchors.staff` 로 나가고 `crowd.js` 가 관중과 같은 그림 사람으로 그린다. 옷과 하는 일은 `crowd.js` 의 `JOBS` 표에 있다. 중계 카메라는 물건만 여기서 세우고, 뒤에 서는 사람은 `camop` 이다. 낮은 화질에서는 중계 카메라와 그 사람이 없다.

깃발 무늬는 `trim.py` 의 `ban_mask` 에 있다. 줄무늬 위에 별을 얹으면 진짜 나라의 국기처럼 보여서 쓰지 않는다.
