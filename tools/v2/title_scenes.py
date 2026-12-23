# TITLE lane: the nine small pictures of 「장면 고르기」 in one 3 x 3 webp.   python3 tools/v2/title_scenes.py <dir of title_scenes.mjs shoot>
import json, os, sys
from PIL import Image, ImageEnhance
D, W, H, F = sys.argv[1], 344, 196, 'assets/v2/portraits/title/scenes.webp'
CROP = {'opening': (0.18, 0.2, 0.8), 'tower': (0.2, 0.12, 0.6), 'past': (0.24, 0.1, 0.62), 'home': (0.2, 0.2, 0.62), 'grave': (0.22, 0.12, 0.6), 'keeper': (0.24, 0.05, 0.62), 'ossuary': (0.2, 0.12, 0.62), 'queen': (0.36, 0.02, 0.56), 'after': (0.36, 0.18, 0.5)}  # left, top, width (parts of the picture)
a = Image.new('RGB', (W * 3, H * 3))
for i, s in enumerate(json.load(open('assets/v2/portraits/title/scenes.json'))['scenes']):
    im = Image.open(f"{D}/{s['id']}.png").convert('RGB'); x, y, w = CROP[s['id']]; w = int(w * im.width); h = int(w * H / W); x = min(int(x * im.width), im.width - w); y = min(int(y * im.height), im.height - h)
    a.paste(ImageEnhance.Brightness(im.crop((x, y, x + w, y + h)).resize((W, H), Image.LANCZOS)).enhance(1.12), ((i % 3) * W, i // 3 * H))
q = 84
while True:
    a.save(F, quality=q, method=6)
    if os.path.getsize(F) < 200000 or q < 50: break
    q -= 4
print(F, a.size, 'q', q, os.path.getsize(F))
