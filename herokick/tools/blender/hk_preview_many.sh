#!/bin/sh
# 여러 소품을 preview_glb.py 로 찍어 한 장으로 붙인다 (검수용).
#   sh herokick/tools/blender/hk_preview_many.sh out.png size a.glb b.glb ...
OUT="$1"; SIZE="$2"; shift 2
DIR=$(dirname "$0")
TMP="${OUT%.png}"
LIST=""
for G in "$@"; do
  B=$(basename "$G" .glb)
  /opt/hk-venv/bin/python "$DIR/preview_glb.py" "$G" "$TMP.$B.png" --views 4 --size "$SIZE" 2>&1 | grep -E "^TRIS|rror" | sed "s/^/$B  /"
  LIST="$LIST $TMP.$B.png"
done
/opt/hk-venv/bin/python - "$OUT" $LIST <<'PY'
import sys, os
from PIL import Image
out = sys.argv[1]; ims = [Image.open(p).convert('RGB') for p in sys.argv[2:]]
W = max(i.width for i in ims); H = sum(i.height for i in ims)
sh = Image.new('RGB', (W, H), (40, 40, 44)); y = 0
for i in ims:
    sh.paste(i, (0, y)); y += i.height
sh.save(out)
for p in sys.argv[2:]:
    os.remove(p)
print('WROTE', out)
PY
