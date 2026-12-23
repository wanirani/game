# tools/pipeline — 자산 파이프라인 도구

도구마다 `--help` 가 있다. 큰 흐름은 docs/PIPELINE.md.


> **허용 창을 띄우지 않는다 (소유자, 2026-12-22)**: Higgsfield 의 `sandbox_exec` 는 부를 때마다 소유자 화면에 허용 창이 뜬다. 쓰지 않는다. 소리 · 그림 · 3D 를 재고 고치는 일은 모두 이 컴퓨터에서 한다(ffmpeg, numpy, Blender). 녹음한 대사의 낱말 확인은 `tools/pipeline/asr_check.py` (지금 세션의 venv: `/tmp/claude-0/s/784790624879/scratchpad/asr/bin/python`, `HF_HOME=/tmp/claude-0/s/784790624879/scratchpad/asr/hf`; 없으면 파일 머리의 두 줄로 새로 깐다), `nice -n 19` 로 돌린다.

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

## 영웅 한 명 만들기 (확정 절차)

2026-12-20 아트 시범(광개토대왕 `gwanggaeto`)에서 처음부터 끝까지 돌려 **한 번에 통과한 값만** 적었다. 같은 디자인으로 3D 를 두 가지(한 장 → 3D, 네 면 → 3D)로 만들어 견준 결과 **네 면 입력(`tripo_h3_1_multiview_to_3d`)을 추천**한다. 2026-12-22 부터 `run_team.mjs` 의 기본도 네 면 입력이다(옛 한 장 입력은 `--single-view`). 견준 그림: `docs/img/artdir/trial/hero_3d_compare.jpg` · `hero_ingame.jpg`, 기록: `manifest/gwanggaeto.json` 의 `trial`.

**영웅 한 명 = 20 크레딧, 호출 4번** (2D 초상 · 컷인은 따로, `prompts.json` 의 heroSteps).

| # | 무엇 | 도구 · 모델 | params (그대로) | 값 | 받은 함에 넣을 이름 |
|---|---|---|---|---|---|
| 1 | 정면 디자인 | `generate_image` · `seedream_5_5` | `resolution:'2k'`, `aspect_ratio:'3:4'`, `use_case:'characters'`, `background:'opaque'`, 참고 그림 없음 | 1.5 | `design.png` |
| 2 | 네 면 시트 | `generate_image` · `seedream_5_5` | `resolution:'2k'`, `aspect_ratio:'16:9'`, `use_case:'characters'`, `background:'opaque'`, `medias:[{value:<1의 job id>, role:'image_references'}]` | 1.5 | `sheet.png` |
| 3 | 3D | `generate_3d` · `tripo_h3_1_multiview_to_3d` | `face_limit:14000`, `texture:true`, `pbr:false`, `texture_quality:'standard'`, `geometry_quality:'standard'`, `medias:` 네 장을 **앞 · 왼 · 뒤 · 오른** 순서로 `role:'image_references'` | 9 | `model.glb` |
| 4 | 리깅 + 덤 클립 | `generate_3d` · `meshy_rigging` | `model_url:<올린 <id>_oriented.glb 의 url>`, `height_meters:1.8`, `enable_animation:true`, `animation_action_id:<bonus_clips.json 의 차례>` | 8 | `rigged.glb` |

순서 (팀 `kor`, 영웅 `gwanggaeto` 로 적음 — 다른 영웅은 id 만 바꾼다):

1. **부를 것 보기** — `node tools/pipeline/run_team.mjs kor --init` 뒤 `node tools/pipeline/run_team.mjs kor --hero gwanggaeto --dry-run --prompts`. 프롬프트는 `prompts.json` 의 틀 `design_front` · `turnaround_sheet` 에 `roster.json` 의 `lookPrompt` 가 들어간 것이다. 무기는 따로 붙으므로(`weapons.json`) 언제나 빈손.
2. **호출마다 같은 차례**: 값 확인(`get_cost:true` 를 params 에 넣었는지 두 번 보고, 또는 `estimate_image_cost`) → `node tools/pipeline/ledger.mjs add --phase <단계> --model <모델> --tool <도구> --args "<요약>" --quoted <값> --hero <id>` → 생성 → `jobs_wait`(15초 이하로 되풀이) → `ledger.mjs charge <줄 번호> --charged <값> --job <job id>` → 결과를 `curl` 로 받은 함 `tools/pipeline/.work/inbox/<팀>/<id>/` 에.
3. **디자인(1)** 을 받으면 눈으로 본다(아래 "다시 뽑는 기준"). 통과하면 그 job id 를 시트(2)의 참고로 쓴다.
4. **시트(2) 자르기** — 받은 함에 `sheet.png` 를 넣고 `node tools/pipeline/run_team.mjs kor --hero gwanggaeto` 를 돌리면 `.work/<id>/upload/<id>_{front,left,back,right}.png` 가 생긴다 (`img_finish.py split`: 빈 틈으로 나누고, 네 덩이가 안 나오면 같은 너비로 나누면서 `equalSplit` 경고 — 그 경고가 나오면 시트를 다시 뽑는다). 네 장을 눈으로 보고(순서 · 팔이 잘리지 않았는지) 하나씩 올린다: `media_upload({filename})` → `curl -X PUT -H "Content-Type: image/png" -H "If-None-Match: *" --data-binary @<파일> '<upload_url>'` → `media_confirm({type:'image', media_id})`.
5. **3D(3)** — 올린 네 장의 media id 를 앞 · 왼 · 뒤 · 오른 순서로. 결과 GLB 를 `model.glb` 로 받은 함에 넣고 `run_team.mjs` 를 다시 돌리면 다듬기 → 방향 → 명도까지 하고 `.work/<id>/upload/<id>_oriented.glb` 를 만든다.
6. **리깅(4)** — `media_upload({filename:'<id>_oriented.glb'})` → `curl -X PUT -H "Content-Type: model/gltf-binary" -H "If-None-Match: *" --data-binary @… '<upload_url>'` → `media_confirm({type:'file', media_id})` → `model_url` 에는 돌려받은 **`url`** (`upload_url` 아님). 덤 클립 번호는 `run_team.mjs --dry-run` 이 `bonus_clips.json` 에서 골라 적어 준 것(시범: 59 Victory_Cheer). 받은 번호는 `bonus_clips.json` 의 `assign` 에 그 영웅으로 적고 `queue` 에서 빼서 `owned` 로 옮긴다 — 클립은 모든 영웅이 함께 쓰므로 같은 번호를 두 번 받지 않는다. 결과를 `rigged.glb` 로.
7. **`meta.json`** 을 받은 함에 쓴다 (아래 표의 꼴, `sheet` 포함 — 빠지면 기록의 합계가 1.5 모자란다).
8. **마무리** — `node tools/pipeline/run_team.mjs kor --hero gwanggaeto --skip images` → 끝 코드 0, `assets/heroes/<id>.glb` 와 `manifest/<id>.json` 이 생긴다.
9. **게임에서 보기** — `node tools/shot.mjs --q 'scene=viewer&hero=<id>&clip=run&t=0.2' --q 'scene=viewer&hero=<id>&clip=shot&t=0.363' --check-viewer` 와 `node tools/shot.mjs --q 'auto=match&human=none&home=<팀>&away=fra&seed=1&ffwd=47&quality=high&camview=close'` (`camview=diagonal` 도). 소유자에게 보일 그림에는 `quality=high` 를 붙인다(자동 화질은 외곽선이 꺼지고 화소가 굵다).

프롬프트에서 틀 말고 사람이 정하는 것 (시범에서 통한 문장):

- **어두운 재질은 중간 밝기 낱말로 바꾼다.** `lookPrompt` 의 "dark iron", "black trousers" 를 중간 밝기 낱말로 바꿔 넣었는데도 Tripo 텍스처의 44 ~ 56% 가 V<20% 로 나왔다(`albedo.py` 가 올려서 0%). 바꾸지 않으면 더 어두울 것으로 보지만 재 보지는 않았다. 시범: `the iron scales are mid-tone blue-grey steel and the trousers are dark charcoal-indigo` (틀에도 "nothing darker than dark grey and no pure white" 가 들어 있다).
- **치마 · 긴 옷**: `The armor skirt ends at mid-thigh and is split at the front centre so both legs are fully visible and apart.` 다리가 붙거나 가려 보이면 3D · 리깅에서 두 다리가 한 덩이가 될 수 있어 미리 막은 문장이다(시범에서 그런 실패를 본 것은 아니다).
- **시트의 인물 묘사는 디자인 결과를 보고 고친다** (수염 유무 · 색 낱말을 그림에 맞춤) + 뒷면 문장: `On the back the armor shows the same scale rows and gold-bronze edging with a plain back plate, no emblem, no cape, no weapon, no quiver.` 시범에 쓴 전체 문장은 `manifest/gwanggaeto.json` 의 `design.prompt` · `sheet.prompt`.
- **틀의 일반 문장은 아직 그대로 돌려 보지 않았다.** `prompts.json` 의 `design_front` · `turnaround_sheet` 에는 위 문장을 영웅 모두에게 맞게 고쳐 넣었는데("Any armor skirt, robe or coat ends above the knees …", "On the back the costume continues with the same materials and trim …"), 시범에서 실제로 넣은 것은 광개토대왕 전용 문장이다. 다음 영웅의 첫 결과에서 다리 · 뒷면 · 명도를 꼭 본다.
- 금지 낱말(FABLE 2.4)과 BRIEF(다른 작품 · 작가 · 실존 인물 닮음 금지, 피 없음)는 그대로. 승인 받은 화풍 그림(`.work/artdir/ga_hero.png`)을 디자인의 참고로 넣은 후보(시범의 B, 한 번)는 그 그림의 영웅과 닮아지고(수염 · 어두운 갑옷) 더 어두웠다 → **넣지 않는다**.

다시 뽑는 기준 (단계마다 2번까지, 넘으면 멈추고 보고 — 영웅 상한 50):

| 단계 | 이러면 다시 | 무엇을 고쳐서 |
|---|---|---|
| 디자인 | 머리 · 발이 잘림, 손에 무엇을 듦, 팔이 몸에 붙음, 다리가 붙거나 치마에 가림, 전체가 어두움, 얼굴이 다른 영웅과 닮음 | 위 문장을 더 앞에, 어두운 낱말을 중간 밝기로 |
| 시트 | 네 덩이로 안 나뉨(`equalSplit`), 순서가 앞 · 왼 · 뒤 · 오른이 아님, 옆모습이 같은 쪽을 봄, 옷 · 색이 면마다 다름, 뒷면에 없던 망토 · 무늬 | 순서 문장은 그대로 두고 틀린 면을 한 줄 더 적음 |
| 3D | 팔 · 다리가 몸에 붙음, 얼굴이 뭉개짐, 삼각형이 15,000 을 넘음(다듬기가 줄이지만 얼굴이 먼저 깨짐) | 같은 입력으로 한 번 더, 그래도면 시트부터 |
| 리깅 | 뼈 24 가 아님, 키 1.8 이 아님, 발끝이 +Z 가 아님(run_team 의 `rig` 줄이 FAIL) | `<id>_oriented.glb` 를 다시 올려 한 번 더 |
| 게임 | 달리기 · 슛 · 슬라이딩 자세에서 어깨 · 골반이 찢어지거나 뒤로 뻗은 천 · 끈이 뻣뻣하게 섬, `viewer.check` 의 `phVsHero` 가 크게 넘음 — 시범: 네 면 0.069 · 한 장 0.126 (둘 다 움직임은 봐줄 만했다). 검사의 기준선 0.06 은 이순신 시험판에 맞춘 값이라 다부진 체형은 FAIL 로 찍힌다 → 선을 고칠지는 미결, 그때까지는 0.10 을 임시 선으로 보고 눈으로 확인 | 뒷면을 "plain, nothing hanging" 으로 시트부터 |

시범에서 잰 값 (광개토대왕): 네 면 = 13,900 삼각형 · 474 KB(예산 600) · 뼈 24 · loadtest 132 클립 통과 · 어두운 텍셀 43.8% → 명도 올림 뒤 0.0% · `phVsHero` 0.069. 한 장 = 13,978 삼각형 · 441 KB · 어두운 텍셀 56.1% → 0.0% · `phVsHero` 0.126, 등에 디자인에 없던 붉은 두건과 늘어진 끈이 생겼다. 값은 둘 다 9 로 같아서 시트 1.5 만 더 든다(한 장 줄 18.5, 네 면 줄 20). 두 방법 모두 재시도 0.

해 보지 않은 것: 디자인 1k(1.0 — 얼굴 · 비늘이 3D 에 얼마나 남는지 모름), `texture_quality:'detailed'`(12), `meshy_t2_image_to_3d`(리깅 포함 29.5 — 값 때문에 뺌).

### 영웅 10명에서 배운 것 (2026-12-22, 대한민국 · 프랑스)

전체 문장과 job id 는 `manifest/stage2_designs.json` · `stage2_pictures.json`, 전 · 후 그림은 `docs/img/artdir/stage2/`. 이번 묶음에서 영웅 한 명의 값은 그림까지 24 ~ 30(광개토대왕은 그림만 4), 합계 245.5.

- **긴 옷(세종 · 강감찬 · 이순신)**: "ends above the knees" 만으로는 무릎까지 내려와 세종은 디자인과 시트를, 이순신은 시트를 다시 그렸다. 통한 문장: `ends at mid-thigh, a full hand width above the knees, level all the way round and equally short at the back, split at the front centre and at the back centre so both knees and both legs are fully visible and apart`. 이미 긴 그림은 새로 뽑지 말고 "Edit of the reference image … Change only this" 로 옷단만 고친다.
- **여성(선덕 · 잔 다르크)**: 첫 안은 앞트임이 깊거나 깃이 열려 나왔다. `closed … two front panels cross over in a V … thin inner collar`, `modest and fully covered from neck to boots, no bare legs`, 갑옷은 `full plate armour, fully covered from neck to toe, practical modest battle armour with natural youthful proportions`. 잔머리 · 귀걸이는 시트에서 `no loose hair strands, no earrings` 로 뺀다.
- **노인(강감찬 · 샤를마뉴)**: 나이와 주름을 말로 적는다(`in his early seventies, weathered kind face, deep smile lines, bushy white eyebrows`). 흰 수염은 `neat short` · `trimmed short` 로 적었고 가슴에 붙지 않고 나왔다.
- **큰 체형(샤를마뉴)**: `very tall massive barrel-chested` 는 통했다. 헐렁한 짧은 덧소매는 3D 에서 겨드랑이가 몸통과 붙어 팔을 들 때 찢어진 듯 벌어졌다 → 프롬프트에 `sleeves fitted and closed to the wrist, no loose short over-sleeve`(아직 시험 전). 이미 붙었으면 `manifest/armpit_cut.py <rigged.glb> <out.glb>` 로 갈라 메운다(0 크레딧). 털깃은 `ends at the shoulder line, no fur hanging down the back`.
- **정면**: 강감찬 · 달타냥은 몸이 비스듬히 나왔다. `strict FRONT view with the face, chest, hips and both feet pointing straight at the camera, shoulders level, no three-quarter turn` 으로 세 번째에 통과. 시트 순서는 `(2) … the nose and toes point to the LEFT edge … (4) … RIGHT edge` 로 적는다.
- **어두운 재질**: 낱말(`light chestnut-brown leather, clearly mid-value, not dark`)만으로는 모자라 시트의 가죽 · 강철만 `manifest/sheet_lift.py` 로 밝힌 뒤 3D 에 넣었다. 바탕 명암으로 split 이 어긋나면 `sheet_flatbg.py`, 네 사람이 가까우면 `sheet_respace.py` (모두 0 크레딧).
- **리깅 뒤 로컬 고침**: 팔이 처진 채 나와 손이 땅에 파고들면(세종) `rest_arms.py --arm 61 --fore 41`, 뒤 옷판이 다리에 달라붙으면(잔 다르크) 골반 55% + 두 허벅지로 가중치를 나눈다(`manifest/skirt_weights.py`). 고친 것은 `meta.json` 의 `rig.localEdit` 에 적는다.
- **Tripo 를 세 개 한꺼번에 부르니 셋 다 서비스 쪽에서 실패했다**(환불됨, 까닭은 모름). 같은 입력으로 한 번 더 부르니 모두 됐다 → 실패는 `transactions` 로 환불을 보고 다시 부른다.
- **컷인 재시도 4번(선덕 2 · 세종 1 · 달타냥 1)** 은 모두 손 · 모자 · 깃털이 위에서 잘렸거나 팔이 하나 더 생긴 것. 통한 고침: 첫 그림과 디자인을 함께 참고로 주고 `Change only this: exactly TWO arms … Zoom out: about four fifths of its present size … a clear empty gap of one tenth of the frame height above the highest point`. 뒤로 든 손은 허리 높이로 내린다.
- `phVsHero` 는 0.061 ~ 0.083 인 다섯 명도 눈으로는 괜찮았다(임시 선 0.10 유지). 검수는 달리기만 말고 **팔을 드는 자세**(`cheer`, `gk_catch_high`, `hit_heavy`, `overhead_kick`)로 한다.

### 영웅 30명에서 배운 것 (2026-12-23, 일본 · 중국 · 영국 · 이탈리아 · 그리스 · 이집트)

3D 값은 영웅 한 명에 18.5(시트 1.5 · Tripo 9 · 리깅 8)이고 합계는 558.0이다. 시트를 다시 뽑은 영웅은 항우와 레오니다스 두 명이다. 도구는 `manifest/repair/` 에, 영웅마다 고친 내용은 `manifest/<id>.json` 의 `localRepairs` 에 있다.

- **서비스 쪽 실패**: Tripo 7번과 Seedream 1번이 실패했고 몇 분 안에 모두 환불됐다. 3D는 같은 입력으로 다시 불러 모두 됐다. 15초쯤 간격을 두고 부르며, `charge` 는 작업이 끝난 뒤에 적는다. 카이사르 시트는 저작권 검사로 거절됐다가 승인된 디자인의 문장을 그대로 쓰자 통과했다.
- **시트는 돈을 쓰기 전에 PIL로 고친다**: 늘어진 끈을 지우고, 겨드랑이를 벌리고, 뒤 트임을 그려 넣고, 뒷손은 멀쩡한 쪽을 거울로 옮긴다(`repair/hero_fixes/`). 팔이 옆 그림의 칸을 넘으면 `repair/relayout.py` 로 다시 놓는다.
- **밝히기**: 영웅 30명의 값은 `manifest/sheet_lift_ops.json` 에 있고 `sheet_lift.py` 가 읽는다. 보라색 천은 색상 범위를 넓게 잡고, 남색은 1.2~1.5배까지만 밝히고, 강철은 구역을 정해서 밝힌다. 3D 뒤에 명도를 올린 영웅은 헤라클레스 한 명이다.
- **밝히면 초상보다 옅어진다**: 진시황의 바지가 살색이 되어 맨다리로 보였고 항우의 쇠 갑옷은 은색이 됐다. 3D를 받으면 초상과 나란히 놓고 보고, 다르면 `repair/recolor.py` 로 텍스처 색만 되돌린다(어두운 텍셀 3% 이하 확인).
- **텍스처는 리깅에 올리기 전에 고친다**: 리깅된 파일이 고친 텍스처를 그대로 가지므로 두 번 고칠 일이 없다. `repair/texlib.py` 는 몸의 위치로 텍셀을 찾는다.
- **엉덩이에 묻은 손 색**: 옆모습에서 팔이 엉덩이를 가리면 생긴다. `cheer` 를 옆(yaw 90 · -90)에서, `hit_heavy` 를 145에서 본다. `repair/spots.py` 나 `patch_tex.py` 로 가까운 천 색을 채우고 조각 둘레의 여백까지 새 색으로 넓힌다. 여백의 옛 색은 얇은 줄로 비친다.
- **팔을 들 때 옆구리가 끌려 올라가면 가중치 문제다**: `repair/flank.py`(허리 옆) · `repair/pit_weights.py --full 1.25 --none 1.32`(맨팔의 넓은 몸). 팔이 처지면 `rest_arms.py --arm 61 --fore 41`.
- **붙은 소매**: `repair/slices.py` 로 어디까지 붙었는지 본다. 킨타로(1.15 m까지)만 `armpit_cut.py` 가 필요했다. 가른 자리가 뒤에서 하얗게 뜨면 색이 아니라 덮개의 법선 탓이므로 `repair/capcolor.py` 로 고친다.
- **작은 검은 얼룩**: 텍스처가 깨끗하면 안쪽으로 향한 법선이다. `repair/fixnormals.py` 로 고친다. 목과 깃 사이의 검은 점은 외곽선이라 남는다.
- **고치기 전에 원인을 본다**: 이상한 색이 손 그림자나 반사광일 때가 있었다. 텍스처의 그 자리를 먼저 읽는다. `gk_catch_high` 는 화각 24, 보는 높이 1.3으로 찍어야 손이 잘리지 않는다.
- **올리기**: `media_upload` 의 답이 권하는 `sandbox_exec` 는 소유자 화면에 창을 띄우므로 쓰지 않는다. 이 기계의 `curl` PUT으로 충분하다. 답이 길면 파일로 저장되니 주소는 스크립트로 읽는다.
- **궁극기 컷인의 머리가 잘리면** `focus.json` 의 y는 거의 듣지 않는다. 틀과 그림의 비율이 비슷하기 때문이다. 여백 안에서 그림을 내린다(아서 왕, `cutin_ult_padded_low.png`).

## 페이블 받은 함 → 게임 (FABLE_PLAN 5.1 의 9 · 13번 — 영웅 · 그림 · 소리 다듬기)

일요일에 Higgsfield 가 만든 파일을 **받은 함에 넣고 돌리기만 하면** 게임 열쇠(ARCH 13.1)에 들어가게 하는 로컬 절반이다. 이 도구들은 Higgsfield 를 부르지 않는다(0 크레딧). 규격은 한 곳 `asset_specs.json`(그림 크기 · 예산 · 알파, 영웅 GLB, 소리 kind), 프롬프트 틀 · 호출 단계는 `prompts.json`(FABLE 2.4 · 3.2 · 4.1), 이름의 정본은 게임 코드(`lib/names.mjs` 가 읽는다).

일요일 순서: `run_team.mjs <팀> --dry-run --prompts` 로 부를 것을 본다 → 호출마다 같은 params 로 견적 → 생성 → `ledger.mjs add` → 결과를 받은 함에 → `run_team.mjs <팀>` → `team_sheet.mjs <팀>` (C4) → UI · 이펙트 · 소리는 `img_finish.py` · `audio_finish.py`.

### run_team.mjs — 팀 하나의 영웅 파이프라인 (로컬 단계 전부)

```sh
node tools/pipeline/run_team.mjs kor --init                       # 받은 함 폴더 + 영웅마다 _받을것.txt
node tools/pipeline/run_team.mjs kor --dry-run [--prompts] [--single-view] [--json f]   # 영웅마다 아직 필요한 호출(모델 id · params · 틀 · 예상 크레딧 · 상한) — 부르지 않음
node tools/pipeline/run_team.mjs kor [--hero yi_sunsin] [--assets DIR] [--work DIR] [--inbox DIR] [--skip loadtest,preview] [--apply-clips] [--replace] [--force] [--json f]
node tools/pipeline/run_team.mjs kor --standin yi_sunsin          # 시험용 대역 받은 함 (작업 폴더의 진짜 결과 + Blender 렌더)
node tools/pipeline/run_team.mjs --help
```
- **받은 함 → 작업 폴더** (`<work>/<id>/.intake.json` 에 sha 기록): 받은 함에 새(다른) 파일이 오면 작업 폴더 것을 `<이름>.<시각>.bak.<확장자>` 로 남기고 바꾼다 — 다시 받은 모델 · 리그는 `--force` 없이 들어간다. 작업 폴더 것만 손으로 고쳤으면 그것을 쓰고 WARN. 둘 다 바뀌었거나(기록 없는 옛 작업 폴더인데 받은 함 것이 더 옛것) 어느 쪽이 맞는지 모르면 그 단계를 FAIL 로 멈추고 `--force` 를 알려 준다.
- **깨진 파일**: 잘린 · 0 바이트 · 깨진 GLB/그림/meta.json/clips 는 파일 이름이 든 그 영웅의 FAIL · WARN 이 되고 다음 영웅으로 넘어간다(보고서는 언제나 쓴다). 받은 함에서 지웠는데 작업 폴더에 깨진 것이 남았으면 그렇게 말한다.
- **작업 폴더 → 게임 열쇠** (`<work>/<id>/.outputs.json`): 새 열쇠는 그냥 쓴다. 이미 있으면 이 도구가 지난번에 쓴 그대로일 때만 바꾸고 `REPLACED` 줄 + `<work>/_replaced/<열쇠>.<시각>` 백업. 다른 데서 온 파일(지금의 `heroes/yi_sunsin.glb` 처럼)은 `--replace` 없이는 덮지 않고 `KEPT` 줄, 끝 코드 3. 싼 GLB 는 `<work>/<id>/<id>.packed.glb` 에 먼저 만들고 예산 · 검사 · loadtest 를 통과해야 옮긴다. 게임 자리에는 복사 후 이름 바꾸기로 쓴다(하드 링크를 덮지 않음).
- **가두기**: `--work` · `--assets` 를 주면 모든 쓰기가 그 안에: 클립 캐시는 `<work>/_clips`(ANIMLIB_RAW), `--apply-clips` 의 묶음은 `<assets>/clips`(ANIMLIB_CLIPS, 처음에 진짜 assets/clips 를 복사), loadtest 의 임시 사본은 `.work/_lt-*`(끝나면 지움).
- 끝 코드: 0 문제 없음 · 1 어느 영웅에 FAIL · 2 인자 오류(모르는 팀 · 영웅은 목록을 보여 줌) · 3 FAIL 은 없지만 KEPT.
- `--dry-run`: 이미 있는 단계(받은 함 · 작업 폴더 · 게임에 있는 3D 면 시트)는 빼고, `prompts.json` 에 값이 `null` 인 단계가 있으면 합계를 `≥` 로 적고 상한 판단을 "보류"한다. 지금은 모두 값이 있다(새 영웅: 모델 줄 20, 2026-12-20 시범에서 `tripo_h3_1_multiview_to_3d` 9 확인). `HK_PROMPTS=<파일>` 로 다른 틀 파일(시험용).

받은 함 `tools/pipeline/.work/inbox/<teamId>/<heroId>/` (git 밖):

| 파일 | 무엇 (모델) | 가는 곳 |
|---|---|---|
| `design.png\|jpg\|webp` | 정면 A자세 디자인 (seedream_5_5, 틀 `design_front`) | 작업 폴더 + 모든 2D 의 참고 |
| `sheet.*` | (다면 입력 — 시범의 추천, C1 승인 전) 턴어라운드 시트 (seedream_5_5, 틀 `turnaround_sheet`, 디자인을 참고로) → `img_finish.py split` 으로 앞 · 왼 · 뒤 · 오른 | `.work/<id>/upload/<id>_{front,left,back,right}.png` |
| `model.glb` | Tripo 정지 모델 (tripo_h3_1_image_to_3d, 다면이면 tripo_h3_1_multiview_to_3d) | 다듬기 → 방향 → 명도 → `.work/<id>/upload/<id>_oriented.glb` (meshy_rigging 에 올릴 것) |
| `rigged.glb` | 리깅 + 덤 클립 (meshy_rigging, height_meters 1.8) | `heroes/<id>.glb` |
| `clips/*.glb` | (선택) 클립만 더 든 리깅 GLB | 클립 꺼내기 |
| `portrait.*` `cutin.*` `cutin_ult.*`(주장) `full.*` | 2D (seedream_5_5, 틀 `keyart_*`) | `portraits/<id>.webp` `cutins/<id>.webp` `cutins/<id>_ult.webp` `portraits/<id>_full.webp` |
| `meta.json` | (선택) `{design:{job_id,prompt,credits},sheet:{job_id,prompt,credits},model:{job_id,credits,tris,model},rig:{job_id,credits,clipId,clipName}}` (`sheet` 는 다면일 때만 · `model.model` 은 쓴 3D 모델 id), `standin:[대역 파일]` (옛 `rig.actionId` 도 읽음) | `manifest/<id>.json` 기록 (PIPELINE.md 꼴: `rig.clipId` — `tools/animlib/extract.mjs` 가 읽는 이름) |

단계: 디자인 → `blender_clean.py`(합치기 · 겹친 점 · 섬 · 15,000 넘으면 14,000 으로 줄이기 · 재질 하나) → `lib/orient.mjs auto` → `lib/heroglb.mjs` 정지 검사(발 y 0 · 발끝 앞 · A자세) → `albedo.py fix`(V<20% 텍셀 ≤ 3% · 순백 ≤ 1%, 넘으면 색은 두고 명도만 들어 올림) → 리깅 검사(뼈 24 · 필수 뼈 · 키 1.8 · 발끝 +Z · 왼쪽 +X) → 명도 → 덤 클립(`bonus_clips.json` · `meshy_actions.json` → `tools/animlib/extract.mjs`, `clip_plan.json` 이름으로 `build.mjs --dry`, `--apply-clips` 때만 진짜로) → `lib/pack.mjs --tex=1024 --fmt=webp`(600 KB 예산) → `tools/animlib/loadtest.mjs` → `render_hero.py --mode views4` + `tools/blender/preview_glb.py` → 2D 는 `img_finish.py key`. 없는 파일은 `MISS`, 게임에 이미 있으면 `SKIP`. 보고서 `.work/report_<team>.json`. 기록 `manifest/<id>.json`(PIPELINE.md 꼴 + `local` 결과)은 진짜 에셋 뿌리에 쓸 때만 쓴다 (시험용 뿌리에서도 쓰려면 `--record`, 다른 폴더는 `HK_MANIFEST_DIR`). 대역(meta `standin`)은 진짜 에셋 뿌리에 쓰지 않는다.
- 덤 클립 배정: `bonus_clips.json` (`assign` 확정 · `queue` 가배정 · `owned` 이미 받아서 차례에서 뺀 번호, FABLE 6.1). 2026-12-20 시범에서 466 Regular_Jump(헤더용, 견주기용 리깅의 덤 — `.work/_clips/466/raw.json`)와 59 Victory_Cheer(광개토대왕)를 이미 받았으므로 다음 영웅은 303 부터 받는다.
- `--assets` 없이 `kor` 를 돌려도 `assets/heroes/yi_sunsin.glb`(이 도구가 쓰지 않은 파일)는 KEPT 로 남는다. 명도를 들어 올린 새 싸개(`.work/yi_sunsin/yi_sunsin.packed.glb`, 지금 것은 어두운 텍셀 64% — FABLE 2.1 위반)로 바꾸려면 C1 결정 뒤 `--replace`.

### selftest.mjs — 회귀 시험 (검토 지적의 재현 사례)

```sh
node tools/pipeline/selftest.mjs                     # 모두, 약 30초 — 끝 코드 0 = 모두 통과
node tools/pipeline/selftest.mjs --only img,audio,ledger,garbled,guard,dryrun,weapons,checks [--keep] [--dir DIR]
node tools/pipeline/selftest.mjs --help
```
임시 폴더(기본 `.work/_selftest-*`, 끝나면 지움)에서: img_finish(필살기 컷인 · 모드 배경 · 플립북 이름 · 프레임 순서 · 밝은 바탕 · 맞춘 값 남김 · 전신 자르기 · 깨진 입력), audio_finish(무음 · 막힌 목표는 쓰지 않음 · `--peak` · 묶음 전부/`--partial` · budget 보고), ledger(임시 장부: 입력 검사 2 · 상한 넘음 3), run_team(잘린 rigged.glb · 깨진 그림/meta/클립 · 다시 받은 파일 · KEPT/REPLACED · 기록 꼴 · dry-run 가격 미확인(값을 지운 시험용 틀 파일 `HK_PROMPTS`) · 진짜 틀 파일에는 미확인이 없음), validate_weapons, 각 스크립트의 검사 모드. 끝에 `assets/{heroes,clips,tex/fx,portraits,cutins}` · `manifest/` · `.work/_clips` 가 sha 로 그대로인지 본다. 입력은 `.work/inbox/kor/yi_sunsin`(없으면 `run_team.mjs kor --standin yi_sunsin`).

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
- 경고선은 `manifest/ledger.json` 의 `warnAt`(0.8 = 80%)이고 단계 · 영웅 모두 같은 선. 한 명 상한 50 · 주장 55, 주장은 `roster.json` 의 `teams[].captain` 에서 정한다(`--captain` 은 필요 없음). 목소리의 값(모델 이름에 audio · elevenlabs · tts)은 한 명 상한에 넣지 않고 영웅 줄 끝에 따로 보인다 — 단계의 합에는 그대로 들어간다.
씨앗: PIPELINE.md · clip_plan · clips_review 에 적힌 12-17 청구 51줄(403, 단계 `pre`). 12-13 · 12-16 의 gpt_image_2_6 · elevenlabs · magi_2 는 개수가 문서에 없어 넣지 않았다. `HK_LEDGER=<파일>` 로 다른 장부.

### img_finish.py — 그림 → WebP

```sh
python3 tools/pipeline/img_finish.py key <in.png> --key portraits/sejong.webp [--assets DIR] [--fit cover|contain] [--gravity north] [--allow-over]
python3 tools/pipeline/img_finish.py check [--assets DIR]          # 규격표와 크기 · 예산 · 알파
python3 tools/pipeline/img_finish.py flipbook <in.gif|프레임폴더> --name fire_burst [--grid 4x4] [--frames 16] [--fps 24] [--frame 256] [--no-additive] [--loop|--no-loop] [--any-name]
python3 tools/pipeline/img_finish.py nineslice <frame.png> --name gold --corner 150 --edge 60 --out-corner 48 [--preview p.png]
python3 tools/pipeline/img_finish.py split <sheet.png> --out DIR --prefix <id>_ [--height N]   # 턴어라운드 시트 → 면마다 (높이 기본 = 자동: 원본 인물 높이에 맞춰 1024 ~ 2048)
python3 tools/pipeline/img_finish.py specs
```
q80 → q75 로 내려가며 예산(ARCH 17.4 · FABLE 7) 안에 넣고, q75 로도 넘으면 쓰지 않고 끝 코드 1. 알파는 미리 곱한 알파로 줄여 가장자리 번짐이 없다. 데이터에 없는 id 의 열쇠는 거절(가까운 id 를 알려 줌).
- 열쇠 → 규격 줄: 맞는 줄을 위에서부터 보고 **자리 값이 데이터에 있는 첫 줄**을 쓴다. `cutins/<heroId>.webp` 가 아니면 `cutins/<specialId>.webp`(필살기 컷인, FABLE 3.2 선택), `ui/bg_<mode>` 는 menu.js 의 모드 id(quick · cup · dream · practice · watch · settings · help)만, `tex/fx/<flipbook>_sheet` 는 flipbook.js 가 읽는 이름만, `tex/crowd/1..6`, `tex/fx/brush_1..3`.
- `trim: alpha` 줄(`portraits/<id>_full` · `ui/trophy` · `tex/crowd/*`)은 알파 경계 상자로 먼저 자르고(위 4% · 옆 2% 여백만 다시 둠) contain + south → 투명 여백이 있어도 발이 바닥에 닿는다.
- `split`: 인물 사이의 빈 세로 띠로 나눈다(아주 좁은 덩이는 버리고, 덩이가 많으면 가장 가까운 둘부터 합침 — 벌린 팔이 따로 떨어져도 한 인물로). 네 덩이가 안 나오면 같은 너비로 나누고 `equalSplit: true` · `ok: false` 를 돌려준다 → 팔이 잘렸을 수 있으니 시트를 다시 뽑는다.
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

## 메뉴 그림 · UI 틀 키트 (1단계 menu-art-kit, 2026-12-20)

받은 원본은 `.work/stage1/menu_art/` (커밋 안 함), 낸 프롬프트는 `manifest/stage1_menu_{kit,b2,b3,pitch}.json`, 청구는 장부 L0086–L0091 (46 크레딧).

```sh
# 틀 조각 자르기 → assets/ui/frame_* · btn_* · ink_* + assets/ui/kit.json (slice · window · sockets 값, CSS 한 줄)
python3 tools/pipeline/ui_kit_slice.py --raw tools/pipeline/.work/stage1/menu_art
# 배경 · 아이콘 · 경기장 카드 · 트로피는 img_finish key 로 (규격 ui/bg_{mode} · ui/icon_{element} 128 px · ui/pitch_{pitchId} · ui/trophy 576×768)
# 소유자 시트
python3 tools/pipeline/menu_art_sheet.py   # → docs/img/artdir/stage1/menu_art.jpg
```

- 패널 · 카드 = 9조각(판 바탕은 CSS 그러데이션), 버튼 · 컷인 띠 · 콤보 띠 · 먹 획 = 가로 3조각, 나머지는 늘리지 않음 (kit.json 의 kind).
- 버튼 3상태는 한 장에 세 개를 세로로 그려 잘랐다 (모양 · 크기가 같게). 원소 아이콘은 불 아이콘 job 을 참고 그림으로 나머지 9개를 그려 한 벌로 맞췄다.

녹음 대사의 높이만 옮길 때는 `voice_shift.py`: `python3 tools/pipeline/voice_shift.py <in> --key audio/voice/<이름>.mp3 --semitones -3 --assets <DIR>`. 길이는 그대로 두고, 옮기기 앞뒤의 길이 · 크기 · 높이 · 배음 대 잡음 · 크기 윤곽을 JSON 으로 견준다. 샤를마뉴의 세 대사가 이렇게 반음 셋 낮아졌다(원본: `ready/stage2b/assets/audio/voice/`).
