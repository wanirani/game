#!/bin/sh
P=/tmp/claude-0/s/784790624879/scratchpad/t12/plan/m; export TREE=$P/tree
for q in "e6a 5 FW 7" "e6a 1 FW 7" "e6a 5 FW 8" "e6a 1 FW 8" "es 5 FW 7" "e6s 5 FW 7" "es 5 FW 8" "e6s 5 FW 8" "e6z 1 FW 7" "e6z 1 FW 8" "e6zn 5 FW 7" "e6zn 5 FW 8"; do set -- $q; echo "$P/tree/tools/simtest/humanplay.mjs --root $TREE --only MATCH --setup $P/run/human_hero.mjs --tier $2 --role $3 --n 1.5 --seed $4 --hero $1"; done | nice -n 10 xargs -P 2 -L 1 node > $P/out/human_all5.log 2>&1
date +%s > $P/out/human5.done
