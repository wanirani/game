# low.sh: 성긴 색인을 만들어 men.bin 을 v3 으로 (make.sh 다음에, 네 코어에서 6분쯤).   bash low.sh <빈 일터> [게임 나무]
#   men_pack.py 가 낸 v2 men.bin 이 게임 나무에 있어야 한다. 목록만 다시 묶을 때는 일터의 low/ 를 두고 men_low.mjs 만 부른다
set -e; T="$(cd "$(dirname "$0")" && pwd)"; export W="$(cd "$1" && pwd)" HK="$(cd "${2:-$T/../../../..}" && pwd)"; M="$HK/assets/chars/men"; export MEN="$W/men2.bin"
g++ -O3 -march=native -ffast-math -std=c++17 -o "$W/simp" "$T/simp.cpp"; g++ -O3 -march=native -ffast-math -std=c++17 -o "$W/vis" "$T/vis.cpp"; cp "$M/men.bin" "$MEN"; mkdir -p "$W/tex"
python3 - "$M" "$W/tex" <<'P'
import sys, os, glob; from PIL import Image
for f in glob.glob(sys.argv[1] + '/hair_h*.webp'): im = Image.open(f).convert('L'); open(sys.argv[2] + '/' + os.path.basename(f)[5:8] + '.bin', 'wb').write(im.width.to_bytes(4, 'little') + im.height.to_bytes(4, 'little') + im.tobytes())
P
node "$T/low.mjs" head h00 h02 h06 h11 h14 h20 & node "$T/low.mjs" h03 h04 h05 h07 h08 h09 h21 h23 shirt shorts arms hands & node "$T/low.mjs" h10 h12 h13 h15 h17 h18 h19 legs socks boots gk_sleeves gk_gloves headband & wait
E=0.004 node "$T/low.mjs" h16; E=0.0038 node "$T/low.mjs" h22      # 이 둘은 4.5 로 하면 안 쓴 얼굴에서 5 mm 를 넘는다
SEE=-1 node "$T/low.mjs" h24      # 옆머리의 가는 세모는 거의 안 보여도 빼면 7 mm 가 빈다: 다 두고 접는다
node "$T/men_low.mjs" "$MEN" "$M/men.bin" "$W/low"; node "$HK/tools/manifest.mjs"; node "$HK/tools/career/men_check.mjs"
