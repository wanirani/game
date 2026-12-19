# 다음에 이어 할 일 (2026-12-17 중단, 12-20 재개 예정)

진행 그림: `docs/img/progress_1217.png` · 경기장 8종: `docs/img/theme_<id>.webp` · 필살기 동작: `docs/img/anim_special.webp`

## 모델 나눠 쓰기 (소유자 결정, 2026-12-18)
> "일단 오퍼스 5.5로 기본적인 것은 계속 이어나가면서 고퀄리티가 필요한 부분은 페이블 5.2가 되면 그때 하자"

| 지금(Opus 5.5) — 기본 | 나중(Fable 5.2) — 고퀄리티 |
|---|---|
| ARCHITECTURE 마무리, 명단·구조 검수 | 필살기 이펙트·컷인·연출 카메라 (임팩트 5 × 원소 10) |
| 게임 코드 골격: core · data · 시뮬(공 물리·이동·패스·슛·태클·격투·규칙) · AI | 타격감 최종 조율 (히트스톱·흔들림·슬로모션 손맛) |
| 필살기 **로직**(발동·기력·격돌 판정·공 궤적)과 단순한 임시 효과 | 영웅 39명 디자인 그림·3D 제작, 초상·컷인 일러스트, 소환물 모델, 타이틀 그림 |
| 경기장 렌더(소품 배치), 캐릭터 렌더(대역 인형 + 이순신 모델 공용), 기본 카메라 | 음악·효과음 디자인 |
| 메뉴·HUD·터치·패드, 합성 임시 소리, 테스트 도구, AI 대 AI 검사 | 최종 아트 디렉션·플레이 감각 검수 |

Higgsfield 크레딧은 Fable 단계에서 쓴다(지금 단계는 0 크레딧).

## 된 것
- 지침서 `BRIEF.md`(5.1 필살기 연출 포함), 에셋 절차 `PIPELINE.md`
- 영웅 40명·필살기 104개·소환물 14개: `src/data/roster.json` (`node tools/validate_roster.mjs` 통과), 개요 `ROSTER.md`
- 게임 설계 `GDD.md`, 밸런스 `src/data/balance.js`, 경기장 데이터 `src/data/pitches.js`
- Blender 소품 70종 `assets/props/` + 배치 `layouts.json` (빌드 스크립트 `tools/blender/`)
- 동작 클립 132개 `assets/clips/` (Meshy 46+2개 구매분 가공), 도구 `tools/animlib/`, 기록 `ANIM.md`
- 시범 영웅 3D 1명: `assets/heroes/yi_sunsin.glb`
- Higgsfield 사용: 약 403 크레딧 (시범 19 + 클립 384)
- 구조 문서 `ARCHITECTURE.md` 0~20장 완성, 명단·구조 검수 반영 (e2ca0c3, 사카모토 료마 → 가쓰시카 호쿠사이)
- 게임 첫 버전 M0~M2 (f26c681): 메뉴 → 팀·경기장 선택 → 경기 → 결과. 실제 시뮬·AI·경기장 8종·대역 인형·HUD·합성 소리. 필살기는 대역(없음)
  - 실행: `node tools/serve.mjs` 후 브라우저로 첫 화면. 검사: `node tools/check.mjs --require M2`, `node tools/simtest.mjs matches --stub specials`, `node tools/shot.mjs --preset smoke`
- M3 기본 (073c0a3 · 5383896): 필살기 104개 실제 로직(4박자 연출·골키퍼 격돌·소환물) + 임시 효과·컷인·카메라, AI 필살기 사용·골 수 조정, 휴대폰 조작 패드, 검수 결함 5건 수정, 골든골 200초 판정 단계
  - 검사 결과: `check --require M3` FAIL 0 · `simtest data specials matches inputs equiv determinism --matches 40` 경고 0 (경기당 골 5.15, 팀당 필살기 12.99, 원형 22/22, 궁극기 8/8) · `shot` smoke·pitches·zero·mobile·specials 46/46 통과
- 비공개 아티팩트 "풍운축구: 영웅 격투 리그" (slug `47c97793-28c6-49fd-acbf-7fef2e764f1e`)
  - 올리는 방법: 정적 파일(index.html·src·css·쓰는 three.js 17개·assets 중 glb 제외)은 publish_files, glb 87개는 assets 기능(upload_asset)으로 따로 올리고 `assets/manifest.json` 의 `urls` 에 `/_blob/<id>` 로 연결 (`src/core/assets.js` 가 읽음)
  - 올린 glb 의 sha256 → id 목록: `tools/artifact_blobs.txt`. glb 가 바뀌면 그 파일만 다시 올리고 manifest 의 urls 갱신

## 아직 안 한 검수
- 소품·배치 검수(props-review): 미실행 → Fable 단계의 아트 검수에 포함

## 남은 순서
1. (완료) M3 기본, 비공개 아티팩트
2. (Fable) 필살기 이펙트·컷인·연출 카메라 고퀄리티, 영웅 39명 3D (PIPELINE.md, 1명 약 19 크레딧) + 초상·컷인 그림 + 소환물, 음악·효과음, 아트·플레이 감각 최종 검수
3. M4 나머지(컵·드림팀·수련), M5 다듬기
