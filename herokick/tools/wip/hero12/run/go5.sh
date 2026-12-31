#!/bin/sh
P=/tmp/claude-0/s/784790624879/scratchpad/t12/plan/m; export TREE=$P/tree; cd $P/run
while pgrep -f "node arm.mjs --arm" > /dev/null; do sleep 2; done
A() { t=$1; a=$2; shift 2; F="8000 8025"; [ $t -ge 4 ] && F="8000 8016"; for r in FW MF DF GK; do for f in $F; do echo "arm.mjs --arm $a --tier $t --role $r --from $f --tag e $*"; done; done; }
R4() { echo "arm.mjs --arm $1 --tier 4 --role MF --from 8016 --tag e $2 $3"; for r in DF GK; do for f in 8000 8016; do echo "arm.mjs --arm $1 --tier 4 --role $r --from $f --tag e $2 $3"; done; done; }
{ A 3 e1sf --seed 2; A 4 e1ssf --seed 2; R4 ec,ezf; A 2 ec,ezf; R4 ezm,edz --every 2; A 2 ezm --every 2; A 3 ezd,ea --every 2; A 5 ezd,ea --every 2; } | nice -n 10 xargs -P 3 -L 1 node > ../out/arm6.log 2>&1
date +%s > ../out/arm6.done
