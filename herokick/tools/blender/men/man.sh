#!/bin/bash
# man.sh <이름 …>: 받은 3D → 맞추기 → 감싸기 → 색 읽기 → 얼굴 재료 (한 사람 약 40초)
cd "$(dirname "$0")"; P=/opt/hk-venv/bin/python
for m in "$@"; do
  r=../models/$m/raw.glb; [ -f $r ] || r=../../cast/models/$m/raw.glb
  nice -n 5 python3 -I rawin.py $m $r | tail -1; nice -n 5 $P wrap2.py $m 2>&1 | grep -E "끝|오류|Error"; nice -n 5 $P bake0.py $m 2>&1 | tail -1
done
nice -n 5 python3 face2.py "$@" | tail -4
