#!/bin/sh
P=/tmp/claude-0/s/784790624879/scratchpad/t12/plan/m; export TREE=$P/tree; cd $P/run
{ for t in 3 5 1 4 2; do F="8000 8025"; N=25; [ $t -ge 4 ] && F="8000 8016" && N=16; for r in FW MF DF GK; do for f in $F; do echo "base.mjs --tier $t --role $r --careers $N --from $f --tag e"; done; done; done; for r in FW MF DF GK; do echo "base.mjs --tier 0 --role $r --careers 40 --from 8000 --tag e"; done; } | nice -n 10 xargs -P 3 -L 1 node > ../out/base.log 2>&1
date +%s > ../out/base.done
{ for t in 3 5 1 4 2; do F="8000 8025"; [ $t -ge 4 ] && F="8000 8016"; for r in FW MF DF GK; do for f in $F; do A="ezf,ec,ezm"; [ $t -ge 3 ] && A="$A,edz"; echo "arm.mjs --arm $A --tier $t --role $r --from $f --tag e"; done; done; done; for r in FW MF DF GK; do echo "arm.mjs --arm ec --tier 0 --role $r --from 8000 --tag e"; done; } | nice -n 10 xargs -P 3 -L 1 node > ../out/arm1.log 2>&1
date +%s > ../out/arm1.done
{ for t in 3 5 1 4 2; do F="8000 8025"; [ $t -ge 4 ] && F="8000 8016"; for r in FW MF DF GK; do for f in $F; do echo "arm.mjs --arm ea,ezd --every 2 --tier $t --role $r --from $f --tag e"; done; done; done; } | nice -n 10 xargs -P 3 -L 1 node > ../out/arm2.log 2>&1
date +%s > ../out/arm2.done
