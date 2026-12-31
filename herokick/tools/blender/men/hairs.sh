#!/bin/bash
# hairs.sh [머리 번호 …]: src/hairs.txt 의 옵션으로 머리를 떼어 src/hair_h##.* 로 (한 사람 약 15초)
cd "$(dirname "$0")"; L=../src/hairs.txt; [ $# = 0 ] && set -- $(cut -d' ' -f1 $L); A=(); H=()
for h in "$@"; do read -r _ m o <<< "$(grep "^$h " $L)"; nice -n 5 /opt/hk-venv/bin/python hairx.py $m:$o 2>&1 | tail -1; for e in .npz:hair_$h.npz .png:hair_$h.png _scalp.png:scalp_$h.png; do cp ../tmp/hair/$m${e%%:*} ../tmp/hair/$h${e%%:*}; cp ../tmp/hair/$m${e%%:*} ../src/${e#*:}.new && mv ../src/${e#*:}.new ../src/${e#*:}; done; cp ../tmp/hair.jpg ../tmp/hv_$h.jpg; done
