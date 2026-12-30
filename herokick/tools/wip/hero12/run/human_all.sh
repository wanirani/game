#!/bin/sh
P=/tmp/claude-0/s/784790624879/scratchpad/t12/plan/m; export TREE=$P/tree
for q in "ez 5 FW" "ec 1 FW" "ezn 5 FW" "ez 1 FW" "ez 3 FW" "ez 5 MF"; do set -- $q; echo "$P/tree/tools/simtest/humanplay.mjs --root $TREE --only MATCH --setup $P/run/human_hero.mjs --tier $2 --role $3 --n 1.5 --seed 7 --hero $1"; done | nice -n 10 xargs -P 2 -L 1 node > $P/out/human_all.log 2>&1
date +%s > $P/out/human.done
