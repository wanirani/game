#!/bin/sh
P=/tmp/claude-0/s/784790624879/scratchpad/t12/plan/m; export TREE=$P/tree; cd $P/run
E="$*"
{ for q in "1 fzf 1" "2 fzf 1" "4 fdz 2" "5 fdz 2" "3 fdz 2" "1 fa 2"; do set -- $q; F="8000 8025"; [ $1 -ge 4 ] && F="8000 8016"; for r in FW MF DF GK; do for f in $F; do echo "arm.mjs --arm $2 --tier $1 --role $r --from $f --tag e --every $3"; done; done; done; } | nice -n 10 xargs -P 3 -L 1 node > ../out/arm10.log 2>&1
date +%s > ../out/arm10.done
