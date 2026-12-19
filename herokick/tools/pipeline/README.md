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
node tools/pipeline/run_team.mjs kor [--hero yi_sunsin] [--assets DIR] [--skip loadtest,preview] [--apply-clips] [--force] [--json f]
node tools/pipeline/run_team.mjs kor --standin yi_sunsin          # 시험용 대역 받은 함 (작업 폴더의 진짜 결과 + Blender 렌더)
```

받은 함 `tools/pipeline/.work/inbox/<teamId>/<heroId>/` (git 밖):

| 파일 | 무엇 (모델) | 가는 곳 |
|---|---|---|
| `design.png\|jpg\|webp` | 정면 A자세 디자인 (seedream_5_5, 틀 `design_front`) | 작업 폴더 + 모든 2D 의 참고 |
| `sheet.*` | (C1 에서 다면 입력을 고르면) 턴어라운드 시트 → `img_finish.py split` 으로 앞 · 왼 · 뒤 · 오른 | `.work/<id>/upload/` |
| `model.glb` | Tripo 정지 모델 (tripo_h3_1_image_to_3d) | 다듬기 → 방향 → 명도 → `.work/<id>/upload/<id>_oriented.glb` (meshy_rigging 에 올릴 것) |
| `rigged.glb` | 리깅 + 덤 클립 (meshy_rigging, height_meters 1.8) | `heroes/<id>.glb` |
| `clips/*.glb` | (선택) 클립만 더 든 리깅 GLB | 클립 꺼내기 |
| `portrait.*` `cutin.*` `cutin_ult.*`(주장) `full.*` | 2D (seedream_5_5, 틀 `keyart_*`) | `portraits/<id>.webp` `cutins/<id>.webp` `cutins/<id>_ult.webp` `portraits/<id>_full.webp` |
| `meta.json` | (선택) `{design,model,rig:{job_id,credits,actionId,clipName}}`, `standin:[대역 파일]` | `manifest/<id>.json` 기록 |

단계: 디자인 → `blender_clean.py`(합치기 · 겹친 점 · 섬 · 15,000 넘으면 14,000 으로 줄이기 · 재질 하나) → `lib/orient.mjs auto` → `lib/heroglb.mjs` 정지 검사(발 y 0 · 발끝 앞 · A자세) → `albedo.py fix`(V<20% 텍셀 ≤ 3% · 순백 ≤ 1%, 넘으면 색은 두고 명도만 들어 올림) → 리깅 검사(뼈 24 · 필수 뼈 · 키 1.8 · 발끝 +Z · 왼쪽 +X) → 명도 → 덤 클립(`bonus_clips.json` · `meshy_actions.json` → `tools/animlib/extract.mjs`, `clip_plan.json` 이름으로 `build.mjs --dry`, `--apply-clips` 때만 진짜로) → `lib/pack.mjs --tex=1024 --fmt=webp`(600 KB 예산) → `tools/animlib/loadtest.mjs` → `render_hero.py --mode views4` + `tools/blender/preview_glb.py` → 2D 는 `img_finish.py key`. 없는 파일은 `MISS`, 게임에 이미 있으면 `SKIP`. 보고서 `.work/report_<team>.json`. 기록 `manifest/<id>.json`(PIPELINE.md 꼴 + `local` 결과)은 진짜 에셋 뿌리에 쓸 때만 쓴다 (시험용 뿌리에서도 쓰려면 `--record`, 다른 폴더는 `HK_MANIFEST_DIR`). 대역(meta `standin`)은 진짜 에셋 뿌리에 쓰지 않는다.
- 덤 클립 배정: `bonus_clips.json` (`assign` 확정 · `queue` 가배정, 첫째 466 Regular_Jump → 헤더, FABLE 6.1).
- 주의: `--assets` 없이 `kor` 를 돌리면 `assets/heroes/yi_sunsin.glb` 가 명도를 들어 올린 새 싸개로 바뀐다 (지금 것은 어두운 텍셀 64% — FABLE 2.1 위반).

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
```
씨앗: PIPELINE.md · clip_plan · clips_review 에 적힌 12-17 청구 51줄(403, 단계 `pre`). 12-13 · 12-16 의 gpt_image_2_6 · elevenlabs · magi_2 는 개수가 문서에 없어 넣지 않았다. `HK_LEDGER=<파일>` 로 다른 장부.

### img_finish.py — 그림 → WebP

```sh
python3 tools/pipeline/img_finish.py key <in.png> --key portraits/sejong.webp [--assets DIR] [--fit cover|contain] [--gravity north] [--allow-over]
python3 tools/pipeline/img_finish.py check [--assets DIR]          # 규격표와 크기 · 예산 · 알파
python3 tools/pipeline/img_finish.py flipbook <in.gif|프레임폴더> --name fire_burst [--grid 4x4] [--frames 16] [--fps 24] [--frame 256] [--no-additive] [--loop]
python3 tools/pipeline/img_finish.py nineslice <frame.png> --name gold --corner 150 --edge 60 --out-corner 48 [--preview p.png]
python3 tools/pipeline/img_finish.py split <sheet.png> --out DIR --prefix <id>_      # 턴어라운드 시트 → 면마다
python3 tools/pipeline/img_finish.py specs
```
q80 → q75 로 내려가며 예산(ARCH 17.4 · FABLE 7) 안에 넣고, q75 로도 넘으면 쓰지 않고 끝 코드 1. 알파는 미리 곱한 알파로 줄여 가장자리 번짐이 없다. 데이터에 없는 id 의 열쇠는 거절.
`tex/fx/flipbooks.json` 형식 (img_finish 가 항목을 넣거나 고친다):
```json
{ "v": 1, "flipbooks": { "test_burst": { "file": "tex/fx/test_burst_sheet.webp", "cols": 4, "rows": 4, "frames": 16, "fps": 16.67,
  "frame": [256, 256], "additive": true, "blend": "additive", "loop": false, "src": "test_burst.gif", "srcFrames": 24, "srcFps": 25, "bytes": 20090 } } }
```
칸은 왼쪽 위부터 오른쪽 · 아래로, 칸 i 의 uv = (col/cols, 1 − (row+1)/rows), additive 면 검은 바탕(검정 = 안 보임). 원본 GIF 길이를 지키게 fps 를 맞춘다. 지금 `assets/tex/fx/test_burst_*` 가 시험 항목이다.

### audio_finish.py · synth_render.mjs — 소리 → MP3

```sh
python3 tools/pipeline/audio_finish.py one <in> --key audio/sfx/hit_heavy.mp3 [--assets DIR] [--target LUFS] [--kbps N]
python3 tools/pipeline/audio_finish.py batch <폴더> --kind sfx|voice|music|amb          # <이름>.wav|mp3|ogg → audio/<kind>/<이름>.mp3
python3 tools/pipeline/audio_finish.py loop <in> --key audio/music/match_a.mp3 [--bpm 140 --bars 16 | --loop-sec S] [--xfade 0.4]
python3 tools/pipeline/audio_finish.py layers --body a --blade b --tail c [--elem d] --gains 0,-2,-6 --offsets 0,0,0.015 --key audio/sfx/hit_heavy.mp3
python3 tools/pipeline/audio_finish.py recipes --materials <재료 폴더> [--only a,b]       # sfx_layers.json: 재료 36 → 세 겹 효과음 43
python3 tools/pipeline/audio_finish.py measure <파일…> · measure-synth <폴더> [--write] · budget [--assets A,B] [--teams kor,fra] [--pitch palace] [--solve]
node tools/pipeline/synth_render.mjs --out tools/pipeline/.work/_synth --sfx all --music all --amb all --voice yi_sunsin --layers   # 게임 합성음 → WAV (기준 · 대역)
node tools/pipeline/synth_render.mjs --decode a.mp3,b.mp3                                  # Chromium 으로 풀어 길이 · 순환 이음매
```
- 크기 목표 = **그 이름의 게임 합성음과 같은 크기** (`audio_ref.json`, 2026-12-19 측정: 효과음 LUFS-M 최대, 음악 · 배경음 LUFS-I, 재생 이득 0.72 · 0.6 보정). 이름이 없으면 kind 기본값(효과음 −27.1, 관중 −28.1, 음성 · 외침 −25.6, 해설 −22.5 LUFS-M, 음악 −17.4, 배경음 −37.2 LUFS-I). 합성 효과음의 꼭짓점은 중앙 −8.8 dBFS(10 ~ 90%: −16.9 ~ −4.5)로 FABLE 3.4 의 효과음 −10 ~ −12 dBFS 근처이고, 음악 −17.4 는 FABLE 의 −18 ~ −20 바로 위다. 음성은 FABLE 이 −6 dBFS 로 더 크게 적었다 → 원하면 `--target`. `measure-synth --write` 는 이름별 목표를 섞어 쓰고(이번에 재지 않은 이름은 그대로), 지난번보다 적은 수를 잰 kind 의 기본값은 건드리지 않는다.
- 꼭짓점 −3 dBFS (지연 없는 앞보기 리미터), 효과음 · 음성 44.1 kHz 모노 48 kbps, 음악 · 배경음 스테레오 64 kbps: `budget --solve` 가 한 경기 묶음(`src/audio/index.js` load: 효과음 124 + 음성 30 + 외침 26 + 해설 16 + 음악 4 + 배경음 1)을 3.0 MB(ARCH 17.4) 안에 넣도록 고른 값(추정 2,881 KB). FABLE 3.4 의 96 kbps 스테레오로는 약 4.1 MB 로 넘는다.
- 순환: 마디 경계에서 자르고 넘친 꼬리를 머리에 등전력 겹치기. 박자를 모르면 처음과 가장 닮은 곳을 찾는다. Chromium decodeAudioData 가 LAME 앞 지연을 지워 길이가 표본 단위로 맞는다(match_a 1,209,600 표본 = 16마디).
