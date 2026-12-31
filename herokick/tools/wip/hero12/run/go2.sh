#!/bin/sh
P=/tmp/claude-0/s/784790624879/scratchpad/t12/plan/m; export TREE=$P/tree; cd $P/run
for t in 3 5 1 4 2; do F="8000 8025"; [ $t -ge 4 ] && F="8000 8016"; for r in FW MF DF GK; do for f in $F; do echo "arm.mjs --arm base,e2zf,e3zf --seed 1 --tier $t --role $r --from $f --tag e"; done; done; done | nice -n 11 xargs -P 2 -L 1 node > ../out/arm3.log 2>&1
date +%s > ../out/arm3.done
