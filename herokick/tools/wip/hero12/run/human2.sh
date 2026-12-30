#!/bin/sh
P=/tmp/claude-0/s/784790624879/scratchpad/t12/plan/m; export TREE=$P/tree
while [ ! -f $P/out/human.done ]; do sleep 2; done
for q in "none 1 FW 7" "none 5 FW 7" "ea 1 FW 7" "ea 5 FW 7" "ez 1 FW 8" "ez 1 FW 9" "ez 5 FW 8" "ez 5 FW 9" "ezn 5 FW 8" "ezn 5 FW 9" "ez 1 MF 7" "ea 1 FW 8" "ea 5 FW 8" "ec 5 FW 7"; do set -- $q; echo "$P/tree/tools/simtest/humanplay.mjs --root $TREE --only MATCH --setup $P/run/human_hero.mjs --tier $2 --role $3 --n 1.5 --seed $4 --hero $1"; done | nice -n 10 xargs -P 2 -L 1 node > $P/out/human_all2.log 2>&1
date +%s > $P/out/human2.done
