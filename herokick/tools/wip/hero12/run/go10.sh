#!/bin/sh
P=/tmp/claude-0/s/784790624879/scratchpad/t12/plan/m; export TREE=$P/tree; cd $P/run
while [ ! -f ../out/arm10.done ]; do sleep 1; done
{ for q in "3 ezd 2 1" "5 ezd 2 1" "3 e8zd 1 0" "5 e8zd 1 0" "4 e8zd 1 0"; do set -- $q; F="8000 8025"; [ $1 -ge 4 ] && F="8000 8016"; for r in FW MF DF GK; do for f in $F; do echo "arm.mjs --arm $2 --tier $1 --role $r --from $f --tag e --every $3 --at $4"; done; done; done; } | nice -n 10 xargs -P 3 -L 1 node > ../out/arm11.log 2>&1
date +%s > ../out/arm11.done
