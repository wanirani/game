#!/bin/sh
P=/tmp/claude-0/s/784790624879/scratchpad/t12/plan/m; export TREE=$P/tree; cd $P/run
while pgrep -f "node arm.mjs --arm" > /dev/null; do sleep 2; done
A() { t=$1; a=$2; shift 2; F="8000 8025"; [ $t -ge 4 ] && F="8000 8016"; for r in FW MF DF GK; do for f in $F; do echo "arm.mjs --arm $a --tier $t --role $r --from $f --tag e $*"; done; done; }
{ A 3 e5azf,e5bzf,e5czf --seed 2; A 4 e5azf,e5bzf,e5czf --seed 2; } | nice -n 10 xargs -P 3 -L 1 node > ../out/arm5.log 2>&1
date +%s > ../out/arm5.done
