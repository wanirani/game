# 브란 편(조각 4)의 인물·물건 원본 (게임에 싣지 않는 중간 파일)

- `bodies/`: 뼈대를 넣고 줄인 인물 네 벌(`bran` 1.88 m, `gareth` 2.40, `osvin` 1.76, `ember_knight` 1.80, `chain_smith` 2.05, `greta` 1.72; 동작 하나씩 들어 있음), 손에 드는 납작한 것 세 점(`w_*`, cm, +Y 가 머리 쪽, 원점이 주먹; 만든 도구 `tools/v2/flat_bake.py`), 뿔투구 원본 `helm_raw.glb`(앞이 +X, 아직 돌리지도 맞추지도 않음).
- `sheets/`: 만든 바탕 그림(줄인 것). `tex/`: 벽 · 바닥 · 깃발 그림.
- 줄이기 전 뼈대 파일(동작 원본)은 `/tmp/claude-0/v4/raw/{bran,gareth,osvin,ember}_rig.glb` 에 있다. 없어졌으면 다시 받는다:
  - bran: https://d8j0ntlcm91z4.cloudfront.net/user_3Geg4BBD4M8Me0fkcBculWJElI3/hf_20261224_122325_eba1f808-b9f1-4793-9ec6-2ff181dcf41c.glb
  - gareth: https://d8j0ntlcm91z4.cloudfront.net/user_3Geg4BBD4M8Me0fkcBculWJElI3/hf_20261224_122326_0704cba0-e1c3-45c1-be92-1c19f62d2a71.glb
  - osvin: https://d8j0ntlcm91z4.cloudfront.net/user_3Geg4BBD4M8Me0fkcBculWJElI3/hf_20261224_122327_bf55c29b-8a0c-4766-9918-058061b6012c.glb
  - ember: https://d8j0ntlcm91z4.cloudfront.net/user_3Geg4BBD4M8Me0fkcBculWJElI3/hf_20261224_122341_6cfc5253-e2d3-48ea-9fb0-703c9afea5f9.glb
  - smith: https://d8j0ntlcm91z4.cloudfront.net/user_3Geg4BBD4M8Me0fkcBculWJElI3/hf_20261224_124025_f31fdcee-fc86-4a65-8987-6e9e858ec05e.glb (동작 Crouch_Pull_and_Throw 5.80 s: 무릎을 꿇고 바닥에서 집어 머리 위로 던진다)
  - greta: https://d8j0ntlcm91z4.cloudfront.net/user_3Geg4BBD4M8Me0fkcBculWJElI3/hf_20261224_124238_65e7bd91-e5d8-4eb0-afbe-8b31974403cf.glb (동작 Male_Head_Down_Charge 0.50 s 되풀이: 머리를 숙이고 내달린다 = 가레스의 돌진)
- 만든 말과 값: `tools/higgsfield/manifest_piece4.json`.
