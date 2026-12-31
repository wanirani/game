# crop4.py <이름 …>: 네 면 그림(2×2) → up/<이름>_{front,left,back,right}.jpg (머리를 가운데로, 같은 크기)
import sys, numpy as np, os
from PIL import Image
B = '../'; os.makedirs(B + 'up', exist_ok=True)
for n in sys.argv[1:]:
    im = Image.open(B + 'pics/%s.png' % n).convert('RGB'); W, H = im.size; w, h = W // 2, H // 2; R = {}
    for k, (i, j) in {'front': (0, 0), 'left': (1, 0), 'back': (0, 1), 'right': (1, 1)}.items():
        c = im.crop((i * w, j * h, i * w + w, j * h + h)); a = np.asarray(c).astype(int); bg = np.median(np.concatenate([a[:20].reshape(-1, 3), a[:, :12].reshape(-1, 3)]), 0); m = np.abs(a - bg).max(2) > 26; m[:, :3] = m[:, -3:] = 0; m[:3] = 0; ys = np.where(m.sum(1) > 6)[0]; xs = np.where(m.sum(0) > 6)[0]; R[k] = (c, xs[0], xs[-1], ys[0], ys[-1], tuple(int(v) for v in bg))
    top = min(r[3] for r in R.values()); S = int(max(max(r[2] - r[1], r[4] - r[3]) for r in R.values()) * 1.08); print(n, {k: tuple(int(v) for v in r[1:5]) for k, r in R.items()}, S)
    for k, (c, x0, x1, y0, y1, bg) in R.items(): o = Image.new('RGB', (S, S), bg); o.paste(c, ((S - x0 - x1) // 2, int(S * .04) - y0)); o.resize((1024, 1024), Image.LANCZOS).save(B + 'up/%s_%s.jpg' % (n, k), quality=95)
