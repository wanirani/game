#!/bin/bash
# 소환물 셋을 처음부터 다시 만든다: bash build_all.sh [작업 폴더] [turtle_ship grand_cannon war_horse ...]
H=$(cd "$(dirname "$0")" && pwd); P=$H/../../..; IN=$P/.work/inbox/stage2b/summons; OUT=$H/../assets/props; T=${1:-$P/.work/tmp/summons}; shift; mkdir -p "$T" "$OUT"; PY=/opt/hk-venv/bin/python
for k in ${@:-turtle_ship grand_cannon war_horse}; do case $k in
  turtle_ship) nice -n 19 $PY -I $H/build_ship.py $IN/turtle_ship_tripo.glb $T/$k.glb $T;; grand_cannon) nice -n 19 $PY -I $H/build_cannon.py $IN/grand_cannon_parts.png $T/$k.glb $T;; war_horse) nice -n 19 $PY -I $H/build_horse.py $IN/war_horse_tripo.glb $T/$k.glb $T;; esac 2>&1 | grep -E "TRIS|rror|Trace"
  $PY -I $H/pack_static.py $T/$k.glb $OUT/$k.glb --tex 1024 --q 82; done
