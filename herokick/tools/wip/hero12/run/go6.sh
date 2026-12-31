#!/bin/sh
P=/tmp/claude-0/s/784790624879/scratchpad/t12/plan/m; export TREE=$P/tree; cd $P/run
{ echo "arm.mjs --arm ec,ezf --tier 4 --role MF --from 8016 --tag e --every 2 --at 1"; for r in DF GK; do for f in 8000 8016; do echo "arm.mjs --arm ec,ezf --tier 4 --role $r --from $f --tag e"; done; done; for r in FW MF DF GK; do for f in 8000 8025; do echo "arm.mjs --arm ec,ezf --tier 2 --role $r --from $f --tag e"; done; done; } | nice -n 10 xargs -P 3 -L 1 node > ../out/arm7.log 2>&1
date +%s > ../out/arm7.done
