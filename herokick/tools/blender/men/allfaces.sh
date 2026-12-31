#!/bin/bash
# allfaces.sh: 산 사람 모두의 정면 그림을 두상에 비추고 얼굴 재료를 다시 뽑는다
cd "$(dirname "$0")"
for m in n00 n01 n03 n04 n05 n06 n08 n10 n14 n15 n16 n19 n22 n23 n24 c1 n07 n09:n09b a1:a1b n12:n12b; do a=${m%%:*}; p=${m##*:}; [ $p = $a ] && p=${a}_front; nice -n 5 python3 picfront.py $a ../pics/$p.png all; done
nice -n 5 python3 face2.py n00 n01 n03 n04 n05 n06 n07 n08 n09 n10 n12 n14 n15 n16 n19 n22 n23 n24 a1 c1
