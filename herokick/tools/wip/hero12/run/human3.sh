#!/bin/sh
P=/tmp/claude-0/s/784790624879/scratchpad/t12/plan/m
for q in "ea 5 FW 7" "ea 1 FW 7" "ez 5 MF 7" "ezn 5 FW 7" "ez 1 FW 7" "ea 5 FW 8" "ea 1 FW 8" "ezn 5 FW 8" "ez 5 FW 7" "ez 1 FW 8"; do set -- $q; for v in 2 3; do echo "$P/tree$v $P/tree$v/tools/simtest/humanplay.mjs --root $P/tree$v --only MATCH --setup $P/run/human_hero.mjs --tier $2 --role $3 --n 1.5 --seed $4 --hero $1_$v"; done; done | nice -n 10 xargs -P 2 -L 1 sh -c 'export TREE=$0; exec node "$@"' > $P/out/human_all3.log 2>&1
date +%s > $P/out/human3.done
