#!/bin/sh
P=/tmp/claude-0/s/784790624879/scratchpad/t12/plan/m; cd $P/run
for r in FW MF DF GK; do for f in 8000 8016; do for q in "2 a" "3 b"; do set -- $q; echo "$P/tree$1 arm.mjs --arm e7$2ssf --tier 4 --role $r --from $f --tag e --seed 2"; echo "$P/tree$1 arm.mjs --arm e7$2zf --tier 5 --role $r --from $f --tag e --seed 1"; done; done; done | nice -n 10 xargs -P 3 -L 1 sh -c 'export TREE=$0; exec node "$@"' > ../out/arm9.log 2>&1
for q in "2 a 7" "3 b 7" "2 a 8" "3 b 8"; do set -- $q; TREE=$P/tree$1 nice -n 10 node $P/tree$1/tools/simtest/humanplay.mjs --root $P/tree$1 --only MATCH --setup $P/run/human_hero.mjs --tier 5 --role FW --n 1.5 --seed $3 --hero e7$2z > $P/out/human_all6.log 2>&1; done
date +%s > ../out/arm9.done
