# tools/pipeline — 자산 파이프라인 도구

도구마다 `--help` 가 있다. 큰 흐름은 docs/PIPELINE.md.

## 무기 · 상징 소품 (FABLE_PLAN 5.1 의 12번 — 모델 + 데이터)

8종: sword(칼집 든 칼) · spear(언월도형 창) · bow(활 + 화살통) · fan(쥘부채) · staff(고리 지팡이) · brush(큰 붓) · axe(큰 도끼) · shield(둥근 방패).
영웅 40명의 배정(종류 · 자리 · 크기 · 물들이기 · 고른 까닭)은 `tools/pipeline/weapons.json` (게임에 넣을 때 `src/data/weapons.json`).

```sh
# 굽기 (Blender 모듈, 0 크레딧) → assets/props/weapon_<kind>.glb, 종류마다 삼각형 · 재질 · 가장 어두운 색 검사
/opt/hk-venv/bin/python herokick/tools/blender/props_weapons.py            # 전부
/opt/hk-venv/bin/python herokick/tools/blender/props_weapons.py fan shield # 몇 개만
/opt/hk-venv/bin/python herokick/tools/blender/preview_glb.py herokick/assets/props/weapon_fan.glb /tmp/fan.png --views 4

# 데이터 + GLB 검사 (40명 · 값 범위 · GLB 규칙 · 이순신 GLB 에 실제로 붙여 본 높이와 파고듦)
node tools/pipeline/validate_weapons.mjs [--file <json>] [--quiet]
node tools/pipeline/validate_weapons.mjs --install   # check.mjs DATA_FILES 에 src/data/weapons.json 을 넣은 뒤에만 복사

# 경기 카메라 크기로 보기 (검수 페이지 → PNG)
node tools/pipeline/proof_shot.mjs --page weapons.html --q 'mode=lineup&team=jpn' --out /tmp/lineup.png
node tools/pipeline/proof_shot.mjs --page weapons.html --q 'mode=team&team=kor' --q 'mode=team&team=kor&cam=near' --out /tmp/kor.png
node tools/pipeline/proof_shot.mjs --page weapons.html --q 'mode=rig&heroes=guan_yu,zhuge_liang&pose=1&cam=near' --out /tmp/rig.png
```

- GLB 약속: 긴 축 +Y, 넓은 면 +Z, 원점 = 메는 점, 몸에 닿는 면 z = 0(소품은 z ≥ 0), 삼각형 800 이하, 재질 `wpn_base` · `wpn_metal` · `wpn_tint`(팀 색을 곱하는 밝은 중성색). 질감 그림 없음(꼭짓점 색).
- 붙이는 계산은 `lib/weapon_attach.js` (three 를 인자로 받는 순수 함수: `attachWeapon` · `tintWeapon` · `tintColor` · `sampleSurface`). 게임에 넣을 때 그대로 `src/gfx/chars/` 로 옮긴다.
- 일요일(프리미엄)에 바꾸기: 같은 이름 `assets/props/weapon_<kind>.glb` 로 덮어쓰고(위 약속만 지키면 데이터는 그대로) `validate_weapons.mjs` → 검수 페이지.

## 붓글씨 글꼴 (FABLE_PLAN 5.1 의 10번 — 글꼴 파일)

`assets/fonts/brush.woff2` = East Sea Dokdo(SIL OFL 1.1, @fontsource/east-sea-dokdo 5.3.1)에서 게임에 쓰는 글자 605자만 남긴 것. 라이선스 `assets/fonts/LICENSE-east-sea-dokdo.txt`.
글자는 그때그때 모은다: roster.json(영웅 · 칭호 · 팀 · 구호 · 필살기 · 궁극기 · 대사 · 소환물), text.js(banner · ono · cutin · mash), fx · 컷인 코드 안 한글, 숫자 · 라틴 · 문장부호, 자주 쓰는 한글 200자.

```sh
# fontTools 는 프로젝트 밖 임시 venv 에
python3 -m venv /tmp/hk-ftvenv && /tmp/hk-ftvenv/bin/pip install fonttools brotli
node tools/pipeline/brush_font.mjs --pkg east-sea-dokdo --python /tmp/hk-ftvenv/bin/python      # 받기 + 자르기 + 라이선스
node tools/pipeline/brush_font.mjs --src <글꼴.woff2> --license <LICENSE> --python ... --dry      # 빠진 글자만 보기
node tools/pipeline/brush_font.mjs --text                                                         # 모은 글자만
node tools/pipeline/proof_shot.mjs --page brush.html --size 1280x900 --out /tmp/brush.png          # 필살기 이름 20개 등
node tools/pipeline/proof_shot.mjs --page brush.html --q 'font=/cand/x.woff2' --map /cand/x.woff2=/tmp/x.woff2 --size 1280x900 --out /tmp/x.png
```

- 이름 · 대사를 고치거나 영웅을 늘리면 다시 돌리기만 하면 된다. 100 KB 를 넘으면 FAIL (`--no-common` 으로 200자를 빼면 조금 준다).

## proof_shot.mjs

`tools/pipeline/proof/<page>.html` 검수 페이지를 Playwright(deviceScaleFactor 1)로 찍는다. 페이지가 `window.__proofReady` 를 세우면 찍고 `window.__proofInfo` 를 JSON 한 줄로 적는다. 콘솔 오류가 있으면 끝 코드 1.
`--page` `--q`(여러 번) `--out` `--size WxH` `--timeout` `--map /주소=파일` — `node tools/pipeline/proof_shot.mjs --help`.

## 페이블 받은 함 → 게임 (FABLE_PLAN 5.1 의 9 · 13번 — 영웅 · 그림 · 소리 다듬기)

일요일에 Higgsfield 가 만든 파일을 **받은 함에 넣고 돌리기만 하면** 게임 열쇠(ARCH 13.1)에 들어가게 하는 로컬 절반이다. 이 도구들은 Higgsfield 를 부르지 않는다(0 크레딧). 규격은 한 곳 `asset_specs.json`(그림 크기 · 예산 · 알파, 영웅 GLB, 소리 kind), 프롬프트 틀 · 호출 단계는 `prompts.json`(FABLE 2.4 · 3.2 · 4.1), 이름의 정본은 게임 코드(`lib/names.mjs` 가 읽는다).

일요일 순서: `run_team.mjs <팀> --dry-run --prompts` 로 부를 것을 본다 → 호출마다 같은 params 로 견적 → 생성 → `ledger.mjs add` → 결과를 받은 함에 → `run_team.mjs <팀>` → `team_sheet.mjs <팀>` (C4) → UI · 이펙트 · 소리는 `img_finish.py` · `audio_finish.py`.

### run_team.mjs — 팀 하나의 영웅 파이프라인 (로컬 단계 전부)

```sh
node tools/pipeline/run_team.mjs kor --init                       # 받은 함 폴더 + 영웅마다 _받을것.txt
node tools/pipeline/run_team.mjs kor --dry-run [--prompts] [--multiview] [--json f]   # 영웅마다 아직 필요한 호출(모델 id · params · 틀 · 예상 크레딧 · 상한) — 부르지 않음
node tools/pipeline/run_team.mjs kor [--hero yi_sunsin] [--assets DIR] [--work DIR] [--inbox DIR] [--skip loadtest,preview] [--apply-clips] [--replace] [--force] [--json f]
node tools/pipeline/run_team.mjs kor --standin yi_sunsin          # 시험용 대역 받은 함 (작업 폴더의 진짜 결과 + Blender 렌더)
node tools/pipeline/run_team.mjs --help
```
- **받은 함 → 작업 폴더** (`<work>/<id>/.intake.json` 에 sha 기록): 받은 함에 새(다른) 파일이 오면 작업 폴더 것을 `<이름>.<시각>.bak.<확장자>` 로 남기고 바꾼다 — 다시 받은 모델 · 리그는 `--force` 없이 들어간다. 작업 폴더 것만 손으로 고쳤으면 그것을 쓰고 WARN. 둘 다 바뀌었거나(기록 없는 옛 작업 폴더인데 받은 함 것이 더 옛것) 어느 쪽이 맞는지 모르면 그 단계를 FAIL 로 멈추고 `--force` 를 알려 준다.
- **깨진 파일**: 잘린 · 0 바이트 · 깨진 GLB/그림/meta.json/clips 는 파일 이름이 든 그 영웅의 FAIL · WARN 이 되고 다음 영웅으로 넘어간다(보고서는 언제나 쓴다). 받은 함에서 지웠는데 작업 폴더에 깨진 것이 남았으면 그렇게 말한다.
- **작업 폴더 → 게임 열쇠** (`<work>/<id>/.outputs.json`): 새 열쇠는 그냥 쓴다. 이미 있으면 이 도구가 지난번에 쓴 그대로일 때만 바꾸고 `REPLACED` 줄 + `<work>/_replaced/<열쇠>.<시각>` 백업. 다른 데서 온 파일(지금의 `heroes/yi_sunsin.glb` 처럼)은 `--replace` 없이는 덮지 않고 `KEPT` 줄, 끝 코드 3. 싼 GLB 는 `<work>/<id>/<id>.packed.glb` 에 먼저 만들고 예산 · 검사 · loadtest 를 통과해야 옮긴다. 게임 자리에는 복사 후 이름 바꾸기로 쓴다(하드 링크를 덮지 않음).
- **가두기**: `--work` · `--assets` 를 주면 모든 쓰기가 그 안에: 클립 캐시는 `<work>/_clips`(ANIMLIB_RAW), `--apply-clips` 의 묶음은 `<assets>/clips`(ANIMLIB_CLIPS, 처음에 진짜 assets/clips 를 복사), loadtest 의 임시 사본은 `.work/_lt-*`(끝나면 지움).
- 끝 코드: 0 문제 없음 · 1 어느 영웅에 FAIL · 2 인자 오류(모르는 팀 · 영웅은 목록을 보여 줌) · 3 FAIL 은 없지만 KEPT.
- `--dry-run`: 이미 있는 단계(받은 함 · 작업 폴더 · 게임에 있는 3D 면 시트)는 빼고, 가격 미확인(`tripo_h3_1_multiview_to_3d`)이 있으면 합계를 `≥` 로 적고 상한 판단을 "보류"한다.

받은 함 `tools/pipeline/.work/inbox/<teamId>/<heroId>/` (git 밖):

| 파일 | 무엇 (모델) | 가는 곳 |
|---|---|---|
| `design.png\|jpg\|webp` | 정면 A자세 디자인 (seedream_5_5, 틀 `design_front`) | 작업 폴더 + 모든 2D 의 참고 |
| `sheet.*` | (C1 에서 다면 입력을 고르면) 턴어라운드 시트 → `img_finish.py split` 으로 앞 · 왼 · 뒤 · 오른 | `.work/<id>/upload/` |
| `model.glb` | Tripo 정지 모델 (tripo_h3_1_image_to_3d) | 다듬기 → 방향 → 명도 → `.work/<id>/upload/<id>_oriented.glb` (meshy_rigging 에 올릴 것) |
| `rigged.glb` | 리깅 + 덤 클립 (meshy_rigging, height_meters 1.8) | `heroes/<id>.glb` |
| `clips/*.glb` | (선택) 클립만 더 든 리깅 GLB | 클립 꺼내기 |
| `portrait.*` `cutin.*` `cutin_ult.*`(주장) `full.*` | 2D (seedream_5_5, 틀 `keyart_*`) | `portraits/<id>.webp` `cutins/<id>.webp` `cutins/<id>_ult.webp` `portraits/<id>_full.webp` |
| `meta.json` | (선택) `{design:{job_id,prompt,credits},model:{job_id,credits,tris},rig:{job_id,credits,clipId,clipName}}`, `standin:[대역 파일]` (옛 `rig.actionId` 도 읽음) | `manifest/<id>.json` 기록 (PIPELINE.md 꼴: `rig.clipId` — `tools/animlib/extract.mjs` 가 읽는 이름) |

단계: 디자인 → `blender_clean.py`(합치기 · 겹친 점 · 섬 · 15,000 넘으면 14,000 으로 줄이기 · 재질 하나) → `lib/orient.mjs auto` → `lib/heroglb.mjs` 정지 검사(발 y 0 · 발끝 앞 · A자세) → `albedo.py fix`(V<20% 텍셀 ≤ 3% · 순백 ≤ 1%, 넘으면 색은 두고 명도만 들어 올림) → 리깅 검사(뼈 24 · 필수 뼈 · 키 1.8 · 발끝 +Z · 왼쪽 +X) → 명도 → 덤 클립(`bonus_clips.json` · `meshy_actions.json` → `tools/animlib/extract.mjs`, `clip_plan.json` 이름으로 `build.mjs --dry`, `--apply-clips` 때만 진짜로) → `lib/pack.mjs --tex=1024 --fmt=webp`(600 KB 예산) → `tools/animlib/loadtest.mjs` → `render_hero.py --mode views4` + `tools/blender/preview_glb.py` → 2D 는 `img_finish.py key`. 없는 파일은 `MISS`, 게임에 이미 있으면 `SKIP`. 보고서 `.work/report_<team>.json`. 기록 `manifest/<id>.json`(PIPELINE.md 꼴 + `local` 결과)은 진짜 에셋 뿌리에 쓸 때만 쓴다 (시험용 뿌리에서도 쓰려면 `--record`, 다른 폴더는 `HK_MANIFEST_DIR`). 대역(meta `standin`)은 진짜 에셋 뿌리에 쓰지 않는다.
- 덤 클립 배정: `bonus_clips.json` (`assign` 확정 · `queue` 가배정, 첫째 466 Regular_Jump → 헤더, FABLE 6.1).
- `--assets` 없이 `kor` 를 돌려도 `assets/heroes/yi_sunsin.glb`(이 도구가 쓰지 않은 파일)는 KEPT 로 남는다. 명도를 들어 올린 새 싸개(`.work/yi_sunsin/yi_sunsin.packed.glb`, 지금 것은 어두운 텍셀 64% — FABLE 2.1 위반)로 바꾸려면 C1 결정 뒤 `--replace`.

### selftest.mjs — 회귀 시험 (검토 지적의 재현 사례)

```sh
node tools/pipeline/selftest.mjs                     # 모두, 약 30초 — 끝 코드 0 = 모두 통과
node tools/pipeline/selftest.mjs --only img,audio,ledger,garbled,guard,dryrun,weapons,checks [--keep] [--dir DIR]
node tools/pipeline/selftest.mjs --help
```
임시 폴더(기본 `.work/_selftest-*`, 끝나면 지움)에서: img_finish(필살기 컷인 · 모드 배경 · 플립북 이름 · 프레임 순서 · 밝은 바탕 · 맞춘 값 남김 · 전신 자르기 · 깨진 입력), audio_finish(무음 · 막힌 목표는 쓰지 않음 · `--peak` · 묶음 전부/`--partial` · budget 보고), ledger(임시 장부: 입력 검사 2 · 상한 넘음 3), run_team(잘린 rigged.glb · 깨진 그림/meta/클립 · 다시 받은 파일 · KEPT/REPLACED · 기록 꼴 · dry-run 가격 미확인), validate_weapons, 각 스크립트의 검사 모드. 끝에 `assets/{heroes,clips,tex/fx,portraits,cutins}` · `manifest/` · `.work/_clips` 가 sha 로 그대로인지 본다. 입력은 `.work/inbox/kor/yi_sunsin`(없으면 `run_team.mjs kor --standin yi_sunsin`).

### team_sheet.mjs — 팀 확인 그림 (C4)

```sh
node tools/pipeline/team_sheet.mjs kor [--out f.png] [--assets A,B] [--no-render] [--json]   # → .work/_sheets/team_kor.png
```
5명 × 디자인 · 3D 4방향 · 초상 · 컷인 · 전신. 없는 칸은 받을 파일 · 모델을 적은 점선 자리표, 딱지 `대역` `시험용` `받은 함`. 4방향이 없고 GLB 가 있으면 Blender 로 그린다.

### ledger.mjs — 크레딧 장부 (`manifest/ledger.json`)

```sh
node tools/pipeline/ledger.mjs add --phase 2 --model seedream_5_5 --tool generate_image --args "gwanggaeto design 1k 3:4" --quoted 1 --hero gwanggaeto --keys heroes/gwanggaeto.glb
node tools/pipeline/ledger.mjs charge L0052 --charged 1 --job <job_id>
node tools/pipeline/ledger.mjs list [--phase 2] [--hero id] [--model m]
node tools/pipeline/ledger.mjs summary        # 단계마다 청구 · 청구 전 견적 · 상한(FABLE 4) · 남은 것, 모델 · 영웅별
node tools/pipeline/ledger.mjs check          # 상한 80% 경고, 넘으면 끝 코드 1 (멈추고 보고)
node tools/pipeline/ledger.mjs --help
```
- 끝 코드: 0 · 2 = 입력 오류로 **적지 않음**(모르는 단계 · `--quoted`/`--charged` 가 0 이상의 수가 아님 · roster 에 없는 `--hero`, 비슷한 id 를 알려 줌) · 3 = add/charge 가 적었지만 그 줄의 단계나 영웅이 상한을 넘음 → `ledger.mjs charge … && 다음 호출` 이 멈춘다. `check` 는 어디든 넘으면 1.
- 경고선은 `manifest/ledger.json` 의 `warnAt`(0.8 = 80%)이고 단계 · 영웅 모두 같은 선. 한 명 상한 50 · 주장 55, 주장은 `roster.json` 의 `teams[].captain` 에서 정한다(`--captain` 은 필요 없음).
씨앗: PIPELINE.md · clip_plan · clips_review 에 적힌 12-17 청구 51줄(403, 단계 `pre`). 12-13 · 12-16 의 gpt_image_2_6 · elevenlabs · magi_2 는 개수가 문서에 없어 넣지 않았다. `HK_LEDGER=<파일>` 로 다른 장부.

### img_finish.py — 그림 → WebP

```sh
python3 tools/pipeline/img_finish.py key <in.png> --key portraits/sejong.webp [--assets DIR] [--fit cover|contain] [--gravity north] [--allow-over]
python3 tools/pipeline/img_finish.py check [--assets DIR]          # 규격표와 크기 · 예산 · 알파
python3 tools/pipeline/img_finish.py flipbook <in.gif|프레임폴더> --name fire_burst [--grid 4x4] [--frames 16] [--fps 24] [--frame 256] [--no-additive] [--loop|--no-loop] [--any-name]
python3 tools/pipeline/img_finish.py nineslice <frame.png> --name gold --corner 150 --edge 60 --out-corner 48 [--preview p.png]
python3 tools/pipeline/img_finish.py split <sheet.png> --out DIR --prefix <id>_      # 턴어라운드 시트 → 면마다
python3 tools/pipeline/img_finish.py specs
```
q80 → q75 로 내려가며 예산(ARCH 17.4 · FABLE 7) 안에 넣고, q75 로도 넘으면 쓰지 않고 끝 코드 1. 알파는 미리 곱한 알파로 줄여 가장자리 번짐이 없다. 데이터에 없는 id 의 열쇠는 거절(가까운 id 를 알려 줌).
- 열쇠 → 규격 줄: 맞는 줄을 위에서부터 보고 **자리 값이 데이터에 있는 첫 줄**을 쓴다. `cutins/<heroId>.webp` 가 아니면 `cutins/<specialId>.webp`(필살기 컷인, FABLE 3.2 선택), `ui/bg_<mode>` 는 menu.js 의 모드 id(quick · cup · dream · practice · watch · settings · help)만, `tex/fx/<flipbook>_sheet` 는 flipbook.js 가 읽는 이름만, `tex/crowd/1..6`, `tex/fx/brush_1..3`.
- `trim: alpha` 줄(`portraits/<id>_full` · `ui/trophy` · `tex/crowd/*`)은 알파 경계 상자로 먼저 자르고(위 4% · 옆 2% 여백만 다시 둠) contain + south → 투명 여백이 있어도 발이 바닥에 닿는다.
- 못 읽는 입력(0 바이트 · 잘림 · 그림이 아닌 파일)은 파일 이름이 든 한 줄 오류, `--json` 이면 `{"ok": false, "error": …}` (끝 코드 1).
- `tex/sky/<pitchId>.webp` 는 **21:9 띠 2048×878** (sky.js loadBand: 앞쪽 180° 를 가로로, 뒤는 거울, 지평선은 아래에서 32%, 위 18% 는 그러데이션으로 녹음, 알파 선택). FABLE 3.x 의 21:9 원통 띠와 같은 꼴이다.
`tex/fx/flipbooks.json` 형식 (img_finish 가 항목을 넣거나 고친다):
```json
{ "v": 1, "flipbooks": { "fire_burst": { "file": "tex/fx/fire_burst_sheet.webp", "cols": 4, "rows": 4, "frames": 16, "fps": 24,
  "frame": [256, 256], "additive": true, "blend": "additive", "loop": false, "src": "fire_burst", "srcFrames": 16, "srcFps": null, "bytes": 77310,
  "size": 4.5, "occlude": 0.5 } } }
```
칸은 왼쪽 위부터 오른쪽 · 아래로, 칸 i 의 uv = (col/cols, 1 − (row+1)/rows), additive 면 검은 바탕(검정 = 안 보임). 원본 GIF 길이를 지키게 fps 를 맞춘다(`--fps` 가 이긴다).
- `--name` 은 flipbook.js 가 읽는 이름만(오타면 가까운 이름을 알려 주고 멈춤 — 새 읽는 곳을 만들 참이면 `--any-name`). 틀린 모양(`../x` 등)은 깔끔한 오류.
- 프레임 폴더는 이름 속 수 순서(f2 < f10). additive 인데 칸 가장자리가 밝으면(흰 바탕 GIF) 경고.
- 다시 묶어도(일요일 재포장) 손으로 맞춘 값 `size · orient · tint · alpha · life · grow · psize · occlude` 와 모르는 칸은 남고, `loop` 는 `--loop/--no-loop` 를 줄 때만 바뀐다.
- 시험 묶음은 `--assets tools/pipeline/.work/_stage/assets` 같은 작업 뿌리에 만든다 — 게임의 `assets/tex/fx` 에는 게임이 읽는 이름만 둔다(옛 `test_burst` 시험 항목은 `.work/fx/` 로 옮겼다).

### 플립북 → 게임 (FABLE_PLAN 5.1 의 5번) — fx_standin.py · fx_proof.mjs

읽는 코드는 `src/gfx/fx/flipbook.js`. **이름이 맞는 항목을 flipbooks.json 에 넣으면 바로 바뀌고, 없으면 아무것도 바뀌지 않는다.**

| 이름 (flipbooks.json) | 언제 · 어떻게 |
|---|---|
| `<원소>_burst` (fire_burst · water_burst · wind_burst · thunder_burst · earth_burst · ice_burst · light_burst · dark_burst · steel_burst · spirit_burst), 없으면 `burst` | 필살기 임팩트 다섯(flash · shock · crack · burst · freeze)마다 그 필살기 원소의 폭발. 카메라를 보는 판, 크기 4.5 m × 임팩트 배율(burst 1.25, crack 0.75 …), 그림 색 그대로 |
| `imp_flash` · `imp_shock` · `imp_crack` · `imp_burst` · `imp_freeze` | 같은 임팩트에 덧얹음. shock · crack · freeze 는 땅에 눕고(14 · 8 · 9 m), 필살기 색을 곱한다(흰 핵은 남김) |
| `hit_spark` | 빛 풀의 별 모양 입자 전부(타격 불꽃 · 원소 불티)가 그 칸을 그린다 |
| `dust` · `smoke` · `splash` · `debris` | 먼지 풀: 땅 먼지 점 · 오르는 연기 점(중력 > 0.75) · 떨어지는 물보라 점(중력 < −1) · 조각. dust ↔ smoke 는 서로 대신, splash · debris 는 제 그림만 |

입자 칸은 그리기를 늘리지 않는다(같은 Points 안에서 점마다 수명으로 칸을 고름). 그림판은 이름 하나 = 그리기 하나(뜬 동안만). 항목에 더 줄 수 있는 것: `size`(m) · `orient: "ground"` · `tint` · `alpha` · `life` · `grow` · `psize`(입자 칸 점 배율) · `occlude`(0 = 순수 더하기, 기본 0.65). 검사: `__hk.ctx.fx.glow.flipbooks.stats()`.

```sh
/opt/hk-venv/bin/python tools/pipeline/fx_standin.py --kind all --out tools/pipeline/.work/fx --finish   # 대역 셋을 그려 아틀라스 + 목록까지 (CPU 약 8분)
/opt/hk-venv/bin/python tools/pipeline/fx_standin.py --kind imp_shock --out tools/pipeline/.work/fx      # 프레임만 (out/<이름>/f_00.png …)
/opt/hk-venv/bin/python tools/pipeline/fx_standin.py --list
node tools/pipeline/fx_proof.mjs --q 'scene=fxlab&fx=imp_burst&element=fire' --shots 1,8,18,30,50 --name fire
node tools/pipeline/fx_proof.mjs --q 'auto=match&human=none&cutin=full&special=toulon_cannonade' --release toulon_cannonade --shots 0,9,16,26,45
node tools/pipeline/fx_proof.mjs --q 'scene=fxlab&fx=imp_burst&element=fire' --no-flip --bench 270   # tex/fx 를 목록에서 뺀 실행과 견주기
```
- 대역(지금 게임에 들어 있음): `fire_burst`(부피 발광 불덩이 + 불티, 24 fps), `dust`(부피 산란 흙먼지, 입자 칸), `imp_shock`(위에서 본 땅 고리, 20 fps). 모두 4×4 · 256 px · 검은 바탕 · 31 ~ 76 KB. 일요일에 받은 GIF 를 같은 이름으로 `img_finish.py flipbook` 하면 덮인다. 대역을 빼려면 flipbooks.json 에서 그 항목을 지운다(파일은 남아도 안 읽힘).
- fx_proof: 열기 → 멈춤 → 목록의 그림을 모두 받음 → 시작점(--release 의 release 틱, 아니면 그림판이 처음 뜬 틱) → `--shots` 틱마다 PNG(`.work/fx_proof/`) + 한 줄 JSON(live · drawCalls · particles). 콘솔 오류 · /assets/ 404 면 끝 코드 1.

### audio_finish.py · synth_render.mjs — 소리 → MP3

```sh
python3 tools/pipeline/audio_finish.py one <in> --key audio/sfx/hit_heavy.mp3 [--assets DIR] [--target LUFS | --peak dBFS] [--kbps N] [--allow-bad]
python3 tools/pipeline/audio_finish.py batch <폴더> --kind sfx|voice|music|amb [--partial] [--allow-bad]   # <이름>.wav|mp3|ogg → audio/<kind>/<이름>.mp3
python3 tools/pipeline/audio_finish.py loop <in> --key audio/music/match_a.mp3 [--bpm 140 --bars 16 | --loop-sec S] [--xfade 0.4]
python3 tools/pipeline/audio_finish.py layers --body a --blade b --tail c [--elem d] --gains 0,-2,-6 --offsets 0,0,0.015 --key audio/sfx/hit_heavy.mp3
python3 tools/pipeline/audio_finish.py recipes --materials <재료 폴더> [--only a,b]       # sfx_layers.json: 재료 36 → 세 겹 효과음 43
python3 tools/pipeline/audio_finish.py measure <파일…> · measure-synth <폴더> [--write] · budget [--assets A,B] [--teams kor,fra] [--pitch palace] [--solve] [--lengths <받은 원본 폴더>] [--sfx-sec 1.2]
node tools/pipeline/synth_render.mjs --out tools/pipeline/.work/_synth --sfx all --music all --amb all --voice yi_sunsin --layers   # 게임 합성음 → WAV (기준 · 대역)
node tools/pipeline/synth_render.mjs --decode a.mp3,b.mp3                                  # Chromium 으로 풀어 길이 · 순환 이음매
```
- **검사를 통과한 것만 쓴다**: 다듬은 MP3 는 임시 폴더에 먼저 만들고 다시 풀어 잰 뒤, OK 일 때만 열쇠 자리로 옮긴다. 무음 · 빈 입력(꼭짓점 < −60 dBFS)은 BAD. BAD 는 쓰지 않으므로 그 열쇠의 합성음(ARCH 13.1 "없을 때 합성음")이 그대로 산다. `batch` · `recipes` 는 하나라도 BAD 면 아무것도 쓰지 않는다(`--partial` = 통과한 것만, `--allow-bad` = BAD 도).
- `--target` 은 **LUFS**(효과음 · 음성 LUFS-M 최대, 음악 · 배경음 LUFS-I)이지 dBFS 가 아니다. FABLE 3.4 의 "음성 ~−6 dBFS 꼭짓점" 은 `--peak -6` (참꼭짓점, 상한 −3 dBFS 위는 거절). 합성 음성 대역(yi_sunsin_shout)으로 재면 `--peak -6` → LUFS-M 약 −18.6, 즉 `--target -18.5` 근처가 −6 dBFS 꼭짓점이고, 합성 음성 기본(−25.6)보다 약 7 dB 크다(경고가 나옴) — 그 크기로 갈 거면 음성 버스를 내린다.
- 크기 목표 = **그 이름의 게임 합성음과 같은 크기** (`audio_ref.json`, 2026-12-19 측정: 효과음 LUFS-M 최대, 음악 · 배경음 LUFS-I, 재생 이득 0.72 · 0.6 보정). 이름이 없으면 kind 기본값(효과음 −27.1, 관중 −28.1, 음성 · 외침 −25.6, 해설 −22.5 LUFS-M, 음악 −17.4, 배경음 −37.2 LUFS-I). 합성 효과음의 꼭짓점은 중앙 −8.8 dBFS(10 ~ 90%: −16.9 ~ −4.5)로 FABLE 3.4 의 효과음 −10 ~ −12 dBFS 근처이고, 음악 −17.4 는 FABLE 의 −18 ~ −20 바로 위다. 음성은 FABLE 이 −6 dBFS 꼭짓점으로 더 크게 적었다 → 원하면 `--peak -6` (위). `measure-synth --write` 는 이름별 목표를 섞어 쓰고(이번에 재지 않은 이름은 그대로), 지난번보다 적은 수를 잰 kind 의 기본값은 건드리지 않는다.
- 꼭짓점 −3 dBFS (지연 없는 앞보기 리미터), 효과음 · 음성 44.1 kHz 모노 48 kbps, 음악 · 배경음 스테레오 64 kbps: `budget --solve` 가 한 경기 묶음(`src/audio/index.js` load: 효과음 124 + 음성 30 + 외침 26 + 해설 16 + 음악 4 + 배경음 1)을 3.0 MB(ARCH 17.4) 안에 넣도록 고른 값(추정 2,881 KB). FABLE 3.4 의 96 kbps 스테레오로는 약 4.1 MB 로 넘는다.
- **이 결정의 값** (소유자 확인 필요): libmp3lame 의 저역 통과 때문에 모노 48k 는 약 11.2 kHz, 스테레오 64k 는 약 9.1 kHz 위가 없다(흰 소음으로 잼: 모노 56k 15.2 · 64k 16.6 kHz, 스테레오 96k 14.3 · 128k 16.6 kHz). 효과음의 쇳소리 · 바람 · 반짝임이 둔해진다. 그리고 2,881 KB 는 **가정한 길이**(효과음 0.8초 × 120 ≈ 96초, 음악 루프 90초) 위의 값이다 — FABLE 3.4 의 효과음 1.2초면 약 3,162 KB, 2.0초면 약 3,725 KB 로 3.0 MB 를 넘는다(`budget` 이 함께 찍음). 진짜 파일이 오면 `budget --solve --lengths <받은 폴더>` 로 그 길이(있는 MP3 는 실제 길이)로 다시 풀고 kbps 를 고친다. 합성음 길이(`--lengths tools/pipeline/.work/_synth`)로는 1,804 KB → 모노 80k · 스테레오 96k 가 들어간다.
- 순환: 마디 경계에서 자르고 넘친 꼬리를 머리에 등전력 겹치기. 박자를 모르면 처음과 가장 닮은 곳을 찾는다. Chromium decodeAudioData 가 LAME 앞 지연을 지워 길이가 표본 단위로 맞는다(match_a 1,209,600 표본 = 16마디).
