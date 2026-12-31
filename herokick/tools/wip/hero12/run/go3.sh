#!/bin/sh
P=/tmp/claude-0/s/784790624879/scratchpad/t12/plan/m; export TREE=$P/tree; cd $P/run
while pgrep -f "node arm.mjs --arm" > /dev/null; do sleep 2; done
A() { t=$1; a=$2; shift 2; F="8000 8025"; [ $t -ge 4 ] && F="8000 8016"; for r in FW MF DF GK; do for f in $F; do echo "arm.mjs --arm $a --tier $t --role $r --from $f --tag e $*"; done; done; }
{ A 3 e4zf --seed 1; A 5 e4zf --seed 1; A 1 e4zf --seed 1; A 4 e4zf --seed 1; A 2 ec,e4zf; echo "arm.mjs --arm ec --tier 4 --role MF --from 8016 --tag e"; for r in DF GK; do for f in 8000 8016; do echo "arm.mjs --arm ec --tier 4 --role $r --from $f --tag e"; done; done; A 4 ezm,e4dz --every 2; A 2 ezm --every 2; for t in 3 1 5 2 4; do A $t ezd,e4a --every 2; done; } | nice -n 10 xargs -P 3 -L 1 node > ../out/arm4.log 2>&1
date +%s > ../out/arm4.done
