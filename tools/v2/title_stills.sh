#!/bin/bash
# TITLE lane: the two stills of the title (assets/v2/portraits/title/still_tall.webp, still_wide.webp) = the living picture (src/v2/title/live.js) with
# its camera held at its first position, at the fold and phone presets. Run again after the camera, the square or the sky changed.   tools/v2/title_stills.sh [out]
cd "$(dirname "$0")/../.." || exit 1; O=${1:-/tmp/claude-0/v3d/title/stills}; mkdir -p "$O" assets/v2/portraits/title
for d in fold_open phone2; do timeout 170 node tools/v2/title_look.mjs --device $d --still 1 --at 1 --out "$O" || exit 1; done
python3 - "$O" <<'P'
import sys, os
from PIL import Image
for d, n, w in (('fold_open', 'tall', 1680), ('phone2', 'wide', 1600)):
    im = Image.open(f'{sys.argv[1]}/{d}_1.png').convert('RGB'); im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS); f = f'assets/v2/portraits/title/still_{n}.webp'
    q = 86
    while True:
        im.save(f, quality=q, method=6)
        if os.path.getsize(f) <= 125000 or q < 50: break
        q -= 4
    print(f, im.size, 'q', q, os.path.getsize(f))
P
