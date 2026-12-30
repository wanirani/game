#!/bin/sh
P=/tmp/claude-0/s/784790624879/scratchpad/t12/plan/m; export TREE=$P/tree; cd $P/run
for r in FW MF DF GK; do for f in 8000 8025; do echo "arm.mjs --arm e6sf --tier 3 --role $r --from $f --tag e --seed 2"; echo "arm.mjs --arm e6a --tier 3 --role $r --from $f --tag e --every 2"; done; for f in 8000 8016; do echo "arm.mjs --arm e6a --tier 5 --role $r --from $f --tag e --every 2"; done; done | nice -n 10 xargs -P 2 -L 1 node > ../out/arm8.log 2>&1
date +%s > ../out/arm8.done
