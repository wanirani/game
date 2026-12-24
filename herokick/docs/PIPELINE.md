# 에셋 파이프라인 — Higgsfield → 3D → 리깅 → Blender 검수

2026-12-17 시범(이순신)으로 처음부터 끝까지 확인한 절차다. 영웅 한 명에 **약 18–19 크레딧, 8–10분**.

| 단계 | 도구 | 값 |
|---|---|---|
| ① 디자인 그림 (정면 A자세) | Higgsfield `generate_image` `model:'auto'` (seedream_5_5), `aspect_ratio:'3:4'`, `use_case:'characters'` | 1 크레딧/장 |
| ② 이미지 → 3D | `generate_3d` `model:'tripo_h3_1_image_to_3d'`, `face_limit:14000`, `texture:true`, `pbr:false`, `texture_quality:'standard'`, `geometry_quality:'standard'`, `medias:[{value:<그림 job_id>, role:'image_references'}]` | 9 크레딧, 약 2분 |
| ③ 방향 맞추기 | `node herokick/tools/pipeline/lib/orient.mjs raw.glb oriented.glb auto` (Tripo 는 +X 를 보는 모델을 준다 → +Z, 발 높이 0) | — |
| ④ 올리기 | `media_upload({filename:'<id>_oriented.glb'})` → `curl -X PUT -H "Content-Type: model/gltf-binary" -H "If-None-Match: *" --data-binary @oriented.glb '<upload_url>'` (200) → `media_confirm({type:'file', media_id})` | — |
| ⑤ 자동 리깅 + 클립 1개 | `generate_3d` `model:'meshy_rigging'`, `model_url:<④의 url (upload_url 아님)>`, `height_meters:<키>`, `enable_animation:true`, `animation_action_id:<배정받은 번호>` | 8 크레딧, 약 1분 |
| ⑥ 게임용으로 다시 싸기 | `node herokick/tools/pipeline/lib/pack.mjs rigged.glb herokick/assets/heroes/<id>.glb --tex=1024 --fmt=webp` | 약 440 KB |
| ⑦ Blender 검수 렌더 | `/opt/hk-venv/bin/python herokick/tools/blender/preview_glb.py <glb> <out.png> --views 4 [--frame N]` → **PNG 를 직접 열어 본다** | — |

작업 폴더: `herokick/tools/pipeline/.work/<heroId>/` (`design.png`, `raw.glb`, `oriented.glb`, `rigged.glb`, 검수 그림). git 에는 안 올라간다.
기록: `herokick/tools/pipeline/manifest/<heroId>.json` — `{ id, design:{job_id, prompt, credits}, model:{job_id, credits, tris}, rig:{job_id, credits, clipId, clipName}, files:{glb, bytes}, notes, creditsTotal }`.

## ① 디자인 그림 프롬프트 틀 (시범에서 그대로 통했다)

```
Game character design sheet image of ONE character, full body from head to feet fully inside the frame, strict FRONT view,
standing in a relaxed A-pose with both arms straight and held about 40 degrees away from the body, legs slightly apart,
empty open hands, neutral calm heroic expression. Character: <roster.json 의 lookPrompt>. Nothing held in the hands,
no weapon, no cape, nothing hanging below the knees. Style: stylized semi-realistic Korean webtoon hero design rendered as
a clean hand-painted 3D game character, bold readable shapes, slightly heroic proportions, crisp colours. Even soft studio
lighting with no cast shadows, plain flat light grey background, no text, no border, no extra views, no props.
```

고르는 기준: 팔이 몸에서 떨어져 있고(겨드랑이가 보임), 다리 사이가 벌어져 있고, 발끝까지 화면 안, 손에 든 것 없음, 옷자락이 무릎 위. 어긋나면 다시 뽑는다(한 영웅 3장까지).

## ②–⑦ 검수 기준

- ② 뒤 8방향 중 4방향 렌더에서: 팔·다리가 몸통에 붙지 않았나, 얼굴이 뭉개지지 않았나, 삼각형 수가 15,000 이하인가.
- ③ 은 **반드시** 리깅 전에. 건너뛰면 좌우가 뒤섞인 뼈대가 나온다(예전에 8 크레딧 버림). `auto` 가 고른 앞 방향이 렌더의 0번(정면)과 맞는지 그림으로 확인.
- ⑤ 뒤: 뼈 24개, 클립 1개가 들었는지(`preview_glb.py` 출력의 ARMATURE/ACTIONS), `--frame` 을 바꿔 가며 팔다리가 찢어지거나 뒤집히지 않는지 확인.
- 실패하면 같은 입력으로 한 번만 다시 하고, 또 실패하면 그림(①)부터 다시. 영웅 한 명에 40 크레딧을 넘기지 않는다.

## 클립

- 공용 클립 71개가 `herokick/assets/clips/` 에 있다(`index.json` 참고, 출처 `docs/v2/ANIM_LIBRARY.md`). 뼈 이름으로 리타깃하므로 모든 영웅이 나눠 쓴다.
- 축구·격투 전용 클립은 영웅을 리깅할 때 한 개씩 끼워 산다(⑤의 `animation_action_id`). 배정표: `herokick/tools/pipeline/clip_plan.json`.
- Meshy 라이브러리 찾기: `animation_actions({query|group|category})`. 미리보기 GIF 를 받아 프레임을 뽑아 보고 고른다.

## 초상·컷인 그림

- 초상(정사각): 얼굴·어깨 클로즈업, 팀 색 배경. 컷인(16:9): 필살기 순간의 역동적 구도, 얼굴이 한쪽 1/3 에. 둘 다 ①의 디자인 그림을 참고 그림으로 넣어 같은 인물로 만든다.
- 저장: `assets/portraits/<id>.webp` (512²), `assets/cutins/<id>.webp` (1280×720, q80).

## Blender 소품

- `/opt/hk-venv/bin/python herokick/tools/blender/<script>.py` (bpy 5.3.1 모듈, 헤드리스). 로우폴리, 버텍스 컬러 또는 단색 머티리얼, +Y 위/-Z 앞 주의(glTF 내보내기 `export_yup=True`), 단위 m.
- 결과는 `assets/props/<id>.glb`, 스크립트는 `tools/blender/` 에 남긴다. 검수는 `preview_glb.py`.

## 소환물 · 무기 (2026-12)

- 소환물 열하나와 무기 38개는 그린 그림에서 도형을 만든다: 그림 → 물건 오리기 → 두께 주기(`relief.py`) 또는 그림에서 만든 3D 모델 다듬기 → `tools/pipeline/props/build_a.py` `build_b.py` `build_c.py`(소환물) · `build_w.py`(무기) → `assets/props/<id>.glb`. 쓰는 법은 저마다의 머리말에 있다. 바탕 그림은 저장소에 없다.
- 소환물: 원점은 바닥 가운데, 앞은 +Z, 단위 m. 움직일 조각은 이름 붙은 노드로 둔다. `src/gfx/fx/summonskin.js` 가 재질마다 한 몸으로 묶고 노드를 뼈로 바꾼다. 연출은 `src/gfx/fx/summonstage.js` 의 표 한 줄이다.
- 무기: 영웅마다 파일 하나(`weapon_<heroId>.glb`)에 앞쪽 반만 넣는다. 뒤쪽과 법선은 게임이 만든다. 자리는 `tools/pipeline/weapons.json` 에 적고 `validate_weapons.mjs` 로 검사한다.
- 파일을 바꿀 때는 새 이름으로 다 쓴 뒤 이름을 바꿔 넣는다(`os.replace`). 살아 있는 에셋은 다른 사본과 하드 링크로 이어져 있을 수 있어서, 그 자리에 쓰면 사본까지 바뀐다. `menu_fonts.py` 도 그렇게 한다.
