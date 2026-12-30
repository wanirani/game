#!/bin/sh
P=/tmp/claude-0/s/784790624879/scratchpad/t12/plan/m; export TREE=$P/tree; cd $P/run
for r in FW MF DF GK; do node base0.mjs --tier 0 --role $r --careers 50 --from 8000 --tag w --lvl weak && node arm.mjs --arm ec --tier 0 --role $r --from 8000 --tag w; done > ../out/t0.log 2>&1
date +%s > ../out/t0.done
