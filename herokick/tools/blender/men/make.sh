#!/bin/bash
# make.sh: 일반 선수의 얼굴 26 · 머리 26 · 수염 · 표시를 다시 묶는다 → assets/chars/men/
#   일터 W 를 하나 만들고 이 폴더를 W/tools 로 복사해서 돌린다 (모든 길은 ../ 로 적혀 있다). HK = 게임 나무 (없으면 ../herokick).
#     W/base   바탕 자료: targets.npz · body/ (사람 몸의 셰이프, CC0) · facegrid.data (얼굴 그물 점 찾기, Apache-2.0. 자료로만 읽고 게임에는 안 들어간다)
#     W/pics   지어낸 사람의 정면 · 옆 · 뒤 그림, W/models/<이름>/raw.glb  그 그림으로 만든 두상
#     W/src    common.npz (공통 두상: 세모 · uv · 뼈 무게 · 평균 · 막대 여덟), marks.json 과 mark_freckles · mole* · eyebag.png, 나머지는 여기서 만들어진다
#     W/tmp    base · canon · g0 · b_mean.npz (공통 두상의 겉면 자리), face/ · hair/ · beard0/ (사람마다의 재료). 이것만 있으면 make.sh 가 같은 파일을 다시 낸다
#   처음부터: base2 → canon · canon2 → wrap2 의 g0 · EARM 을 tmp/g0.npz 로 (공통 두상과 얼굴 그물의 자리) → man.sh <이름 …> → allfaces.sh → make.sh all
#   얼굴 표 faces.txt: 번호 사람[*무게+사람*무게][/살/눈썹/눈] 나이 막대=값 … ,  머리 표 hairs.txt: 번호 사람 옵션
#   외곽선 굵기(alphafix.py, 6분)는 공통 두상이 바뀔 때만 다시.
cd "$(dirname "$0")"; P=/opt/hk-venv/bin/python; set -e
mkdir -p ../lib ../tmp ../src ../out; [ -f ../lib/libfast.so ] || gcc -O3 -march=x86-64-v2 -shared -fPIC -o ../lib/libfast.so fast.c -lm
cp faces.txt hairs.txt ../src/
python3 putface.py; mkdir -p ../src0; cp ../src/face_f*.npz ../src/skin_f*.png ../src/eye_f*.png ../src0/; $P facefix.py ../src0      # 받은 얼굴은 src0 에 그대로 두고, 손질한 것만 src 에
[ "$1" = all ] && bash hairs.sh; python3 scalpfix.py; $P scalps.py; $P hairfix.py; python3 beards.py; python3 marks.py
python3 men_pack.py "${2:-x}"; python3 manifest.py
mkdir -p ../low; bash low/low.sh ../low "${HK:-../herokick}"      # 성긴 색인을 만들어 men.bin 을 v3 으로. 끝에 men_check 를 부른다
