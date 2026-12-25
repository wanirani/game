# TITLE lane: the nine small pictures of 「장면 고르기」 in one 3 x 3 webp.   python3 tools/v2/title_scenes.py <dir of title_scenes.mjs shoot> [--chapter2]
import json, os, sys
from PIL import Image, ImageEnhance
N = '4' if '--chapter5' in sys.argv else '2' if '--chapter2' in sys.argv else ''   # PIECE 4: --chapter5, nine cards, scenes4; PIECE 2: the eight cards of the second page, their own atlas
D, W, H, F = sys.argv[1], 344, 196, f'assets/v2/portraits/title/scenes{N}.webp'
CROP = {'opening': (0.18, 0.2, 0.8), 'tower': (0.2, 0.12, 0.6), 'past': (0.24, 0.1, 0.62), 'home': (0.2, 0.2, 0.62), 'grave': (0.22, 0.12, 0.6), 'keeper': (0.24, 0.05, 0.62), 'ossuary': (0.2, 0.12, 0.62), 'queen': (0.36, 0.02, 0.56), 'after': (0.36, 0.18, 0.5),
        'p2_forge': (0.32, 0.12, 0.44), 'p2_bridge': (0.3, 0.02, 0.6), 'p2_gate': (0.24, 0.0, 0.6), 'p2_corridor': (0.26, 0.08, 0.58), 'p2_candles': (0.38, 0.1, 0.58), 'p2_supper': (0.12, 0.0, 0.6), 'p2_bride': (0.2, 0.04, 0.58), 'p2_inn': (0.36, 0.06, 0.56),
        # chapter 5: photographs of its films and places (film_look.mjs --film ditch_gap | gate_held_up | chain_takes, --talk p4.relief_dit; the talks ev6_rolf and ev6_hammer; the captain by the fire; the corridor: Bran down behind his shield in the first fire, the camera before him), not of the moment where the scene begins: two of those showed the same stair
        'p4_open': (0.02, 0.03, 0.98), 'p4_ditch': (0.0, 0.05, 0.94), 'p4_watch': (0.13, 0.075, 0.87), 'p4_gate': (0.1, 0.33, 0.8), 'p4_relief': (0.0, 0.075, 0.84), 'p4_chain': (0.0, 0.12, 0.95), 'p4_fire': (0.17, 0.03, 0.68), 'p4_captain': (0.12, 0.085, 0.84), 'p4_home': (0.16, 0.075, 0.8)}  # left, top, width (parts of the picture)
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
