# 다음에 이어 할 일 (2026-12-17 중단, 12-20 재개 예정)

진행 그림: `docs/img/progress_1217.png` · 경기장 8종: `docs/img/theme_<id>.webp` · 필살기 동작: `docs/img/anim_special.webp`

## 된 것
- 지침서 `BRIEF.md`(5.1 필살기 연출 포함), 에셋 절차 `PIPELINE.md`
- 영웅 40명·필살기 104개·소환물 14개: `src/data/roster.json` (`node tools/validate_roster.mjs` 통과), 개요 `ROSTER.md`
- 게임 설계 `GDD.md`, 밸런스 `src/data/balance.js`, 경기장 데이터 `src/data/pitches.js`
- Blender 소품 70종 `assets/props/` + 배치 `layouts.json` (빌드 스크립트 `tools/blender/`)
- 동작 클립 132개 `assets/clips/` (Meshy 46+2개 구매분 가공), 도구 `tools/animlib/`, 기록 `ANIM.md`
- 시범 영웅 3D 1명: `assets/heroes/yi_sunsin.glb`
- Higgsfield 사용: 약 403 크레딧 (시범 19 + 클립 384)

## 사용 한도로 중간에 멈춘 것 (다시 돌려야 함)
- 구조 문서 `ARCHITECTURE.md`: 작성 중 멈춤 → 끝까지 쓰였는지 확인 후 마무리
- 명단 검수(roster-critic), 구조 검수(architecture-critic): 미실행
- 소품·배치 검수(props-review): 미실행 (경기장 합성 그림은 12-17 저녁 따로 렌더함)

## 남은 순서
1. ARCHITECTURE 마무리 + 명단·구조 검수
2. 영웅 39명 3D (PIPELINE.md, 1명 약 19 크레딧) + 초상·컷인 그림 + 소환물 소품
3. 게임 코드: 뼈대 → 시뮬(물리·AI·필살기) / 그래픽(경기장·캐릭터·이펙트·카메라) / 화면·소리 → 통합 → 실제 플레이 검수
4. 비공개 아티팩트로 올려 확인
