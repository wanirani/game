# 도전 모드 자료 표의 칸

받는 크기를 줄이려고 `src/data/career/` 의 머리말에서 옮긴 설명입니다 (TOP_SPEC 18.1 의 상한 352 KB). 표를 고치는 사람은 여기를 먼저 봅니다.

## 구장 `venues.js`

```
   tier · id        단계 번호와 이름표 (캐시 열쇠에 들어간다)
   name             화면에 적는 이름. {dong} · {city} 는 구장 주인의 동네와 도시 (venueName)
   crowd            max 그릴 수 있는 가장 많은 사람 · exact 품질과 상관없이 말한 수만큼 그린다 · home/away 응원하는 쪽의 비율 · wear 구단 색 윗옷을 입은 비율
   show             지금 경기장의 연출 가운데 남길 것 { director 불꽃 · LED 띠 · 큰 화면, crowdfx 꽃가루 · 섬광, goal 골 폭죽 · 번쩍임, sweep 킥오프 빛줄기 }
   sound            { bed 웅성거림을 까는 가장 적은 사람 수(그보다 적으면 몇 사람의 박수만), beat 장터의 북과 골 징,
                      horn 트로트가 나오는 스피커의 [x, z], who 이웃(audio/stands_table.js PEOPLE)이 서 있는 사람 자리의 id 또는 [x, z] }
   ground.yard      { mottle 얼룩, wear 닳은 자리, rake 비질 자국 수, stones 잔돌 수, edge 줄 밖 'sand' | 'grass',
                      turf 듬성듬성한 잔디 { stripe 결의 밝기, band 결 하나의 너비 m, blades 풀포기 수, bare 벗겨진 자리 수, soil 드러난 흙의 색 } }. 없으면 pitch.js 가 그린 바닥
   ground.lines     { wobble 휘는 크기 m, gap 끊긴 비율, width m }   손으로 그은 석회 줄. 없으면 지금의 곧은 줄
   look             pitch.look 위에 덮는 값 (객체는 안쪽까지 섞고 배열은 통째로 바꾼다. 곱하지 않으므로 두 번 덮어도 같다)
   goal             골대 틀 소품
   edge             { prop, step } 경기장 둘레를 두르는 소품. 보이지 않는 벽(펜스 충돌 면)이 여기 있다는 것을 눈으로 알려 준다
   props            [소품, x, z, 돌림각, 옵션]  옵션 = { s 크기, y 높이, g 묶음, min/max 이 관중 수일 때만, soft 성능이 낮으면 뺀다, blob 바닥 그늘 반지름 }
   cloth · boards · post   손 글씨 현수막 · 가게 광고판 · 기둥 전광판 자리
   people           사람 자리. kind = stand 서서 · bench 긴 의자 · floor 바닥 · seats 관중석. w 는 먼저 차는 차례, cap 은 가장 많은 사람 수
```

## 구단 `wordplay.js` 의 WP_CLUBS

```
   name   점수판의 이름. 띄어쓰기까지 10자 이하     short  순위표 · 좁은 칸, 6자 이하     code  세 글자
   nick   기사에서 달리 부르는 말                  town   기사의 {city} 자리. 땅 이름일 뿐 구단의 이름이 아니다
   colors [윗옷, 둘째 색]    pattern 0 민무늬 · 1 세로 줄 · 2 가로 줄 · 3 어깨띠    crest  look_paint.js 의 모양 0 … 5 와 무늬. 무늬는 한 리그 안에서 겹치지 않는다
   base   리그 안의 기본 세기 0 … 1               rival  맞수 (서로 가리킨다)
 colors · pattern · crest · base · rival 은 leagues.js 의 구단과 뜻이 같다. dong 은 없다 (아래 두 리그의 전단에만 쓴다).
```

## 별 같은 선수 `wordplay.js` 의 WP_STARS

```
   id     대표 동작의 이름 (상점의 물건과 짝을 지을 때 쓴다). 이름을 바꿔도 id 는 그대로 둔다
   name   온 이름, 띄어쓰기까지 9자 이하     call  짧게 부르는 이름, 5자 이하     back  등 이름, 로마자 대문자 10자 이하
   h      키 cm (160 … 200)    body  thin · slim · normal · solid · big (career.body.*)    no  등 번호. 널리 알려진 번호는 일부러 피했다
   women  여자 선수           moves [갈래, 글] 갈래 = cele 세리머니 · shot 슛 · drib 드리블 · defend 수비 · save 선방. 첫 줄이 대표 동작
```
