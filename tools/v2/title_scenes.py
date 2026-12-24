# TITLE lane: the nine small pictures of 「장면 고르기」 in one 3 x 3 webp.   python3 tools/v2/title_scenes.py <dir of title_scenes.mjs shoot> [--chapter2]
import json, os, sys
from PIL import Image, ImageEnhance
N = '4' if '--chapter5' in sys.argv else '2' if '--chapter2' in sys.argv else ''   # PIECE 4: --chapter5, nine cards, scenes4; PIECE 2: the eight cards of the second page, their own atlas
D, W, H, F = sys.argv[1], 344, 196, f'assets/v2/portraits/title/scenes{N}.webp'
CROP = {'opening': (0.18, 0.2, 0.8), 'tower': (0.2, 0.12, 0.6), 'past': (0.24, 0.1, 0.62), 'home': (0.2, 0.2, 0.62), 'grave': (0.22, 0.12, 0.6), 'keeper': (0.24, 0.05, 0.62), 'ossuary': (0.2, 0.12, 0.62), 'queen': (0.36, 0.02, 0.56), 'after': (0.36, 0.18, 0.5),
        'p2_forge': (0.32, 0.12, 0.44), 'p2_bridge': (0.3, 0.02, 0.6), 'p2_gate': (0.24, 0.0, 0.6), 'p2_corridor': (0.26, 0.08, 0.58), 'p2_candles': (0.38, 0.1, 0.58), 'p2_supper': (0.12, 0.0, 0.6), 'p2_bride': (0.2, 0.04, 0.58), 'p2_inn': (0.36, 0.06, 0.56),
        'p4_west': (0.2, 0.2, 0.44), 'p4_ditch': (0.25, 0.22, 0.5), 'p4_watch': (0.26, 0.3, 0.5), 'p4_gate': (0.26, 0.22, 0.52), 'p4_relief': (0.2, 0.22, 0.62), 'p4_chain': (0.3, 0.26, 0.5), 'p4_fire': (0.26, 0.24, 0.5), 'p4_captain': (0.28, 0.34, 0.46), 'p4_home': (0.28, 0.1, 0.6)}  # left, top, width (parts of the picture)
a = Image.new('RGB', (W * 3, H * 3))
for i, s in enumerate(json.load(open(f'assets/v2/portraits/title/scenes{N}.json'))['scenes']):
    im = Image.open(f"{D}/{s['id']}.png").convert('RGB'); x, y, w = CROP.get(s['id'], (0.2, 0.1, 0.62)); w = int(w * im.width); h = int(w * H / W); x = min(int(x * im.width), im.width - w); y = min(int(y * im.height), im.height - h)
    a.paste(ImageEnhance.Brightness(im.crop((x, y, x + w, y + h)).resize((W, H), Image.LANCZOS)).enhance(1.12), ((i % 3) * W, i // 3 * H))
q = 84
while True:
    a.save(F, quality=q, method=6)
    if os.path.getsize(F) < 200000 or q < 50: break
    q -= 4
print(F, a.size, 'q', q, os.path.getsize(F))
