# PIECE 2: the pictures of the convent's rooms -> what the game loads. python3 -I tools/v2/convent_art.py [--check]
#   sources  tools/v2/gen2/tex/art/*.webp (generated 2026-12-23, tools/higgsfield/manifest_piece2.json jobs 54..; kept at their own size)
#   out      assets/v2/env/k_art.webp      1024 x 512, one sheet of pictures that do not repeat (regions = CELLS below = ART in src/v2/env/props9.js; every picture has 4 px of its own rim round it)
#            assets/v2/env/k_wall97.webp   512  the quiet lime wall of 1697 (repeats)
#            assets/v2/env/k_rosetile.webp 512  the chapel's inlaid clay floor (repeats; 8 x 8 tiles)
#            assets/v2/env/k_oldbrick.webp 256  thin old bricks under fallen plaster (repeats)
#            assets/v2/portraits/mirror_faces.webp  4 x (192 x 336): Elsebeth in the glass - young, young (hand at her cheek), young (over her shoulder), her true age in the lantern's light
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
SRC, ENV, POR = ROOT / 'tools/v2/gen2/tex/art', ROOT / 'assets/v2/env', ROOT / 'assets/v2/portraits'
W, H, RIM = 1024, 512, 4
# name: (x, y, w, h) of the cell with its rim
CELLS = {
    'rose': (0, 0, 320, 320), 'fresco': (320, 0, 480, 320), 'tapestry': (800, 0, 216, 320),
    'window97': (0, 320, 130, 192), 'window_now': (130, 320, 130, 192), 'oak': (260, 320, 130, 192),
    'carpet': (390, 320, 160, 96), 'shelf': (390, 416, 160, 96),
    'frieze': (550, 320, 360, 104), 'altar': (550, 424, 360, 88), 'icon': (910, 320, 114, 192),
}
load = lambda n: np.asarray(Image.open(SRC / (n + '.webp')).convert('RGB')).astype(np.float64)
img = lambda a: Image.fromarray(np.clip(np.rint(a), 0, 255).astype(np.uint8))


def loop(a, axis, x0, per, blend):
    """a strip of `per` pixels from x0 that runs on into itself: its last `blend` pixels melt into what stood before x0"""
    a = np.moveaxis(a, axis, 0)
    o = a[x0:x0 + per].copy()
    k = ((np.arange(blend) + 1) / (blend + 1)).reshape((-1,) + (1,) * (a.ndim - 1))
    o[per - blend:] = o[per - blend:] * (1 - k) + a[x0 - blend:x0] * k
    return np.moveaxis(o, 0, axis)


def square(a, blend=40):
    """close a nearly seamless square: melt a rim of it into its own other side (a shifted copy), both ways"""
    n = a.shape[0]
    for ax in (0, 1):
        b = np.moveaxis(a, ax, 0).copy()
        first, last = b[0].copy(), b[-1].copy()
        mid = (first + last) / 2
        for i in range(blend):
            k = (1 - i / blend) ** 2
            b[i] += (mid - first) * k
            b[n - 1 - i] += (mid - last) * k
        a = np.moveaxis(b, 0, ax)
    return a


def soft(a, contrast=1.0, bright=1.0, sat=1.0):
    m = a.mean((0, 1))
    a = (a - m) * contrast + m
    g = a.mean(2, keepdims=True)
    return ((a - g) * sat + g) * bright


# her hair in m_old (752 x 1344), traced by hand: the left fall with the parting, the right fall
HAIR = [[(330, 200), (262, 256), (206, 330), (160, 400), (120, 520), (96, 640), (100, 704), (190, 716), (280, 716), (318, 640), (300, 560), (282, 500), (300, 420), (330, 330), (400, 268), (470, 236), (470, 196), (400, 186)],
        [(456, 194), (456, 236), (520, 276), (548, 350), (552, 440), (530, 520), (490, 590), (470, 640), (500, 720), (560, 770), (640, 780), (640, 640), (620, 520), (606, 400), (590, 320), (560, 250), (520, 206)]]


def silver(a):
    """her true age: the picture was painted all in amber, so her white hair read as BLONDE and the lit glass showed another woman than the dark one. The hair goes to silver with dark strands left in it (it was black),
    half of the amber is taken back from skin, dress and smoke: the lantern's own light warms the glass in the game anyway"""
    m = Image.new('L', (a.shape[1], a.shape[0]), 0)
    d = ImageDraw.Draw(m)
    for p in HAIR:
        d.polygon(p, fill=255)
    k = np.asarray(m.filter(ImageFilter.GaussianBlur(16))).astype(np.float64)[..., None] / 255 * 0.94
    lum = (a @ np.array([0.34, 0.54, 0.12]))[..., None]
    grey = 255 * (lum / 255) ** 1.22 * 1.24 * np.array([1.03, 1.02, 1.0])
    return a * np.array([0.985, 1.08, 1.27]) * (1 - k) + grey * k


def pictures():
    P = {}
    P['rose'] = load('rose')
    P['fresco'] = load('fresco')
    P['tapestry'] = load('tapestry')
    win = load('window97')
    P['window97'] = win
    # tonight the moon is red: the same view with its light turned (what was blue is a dull wine red, the moon a pale rose)
    b = win[..., 2:3] * 0.62 + win.mean(2, keepdims=True) * 0.55
    P['window_now'] = np.concatenate([b * 1.12, b * 0.40 + win[..., 1:2] * 0.10, b * 0.46 + win[..., 2:3] * 0.06], 2)
    P['oak'] = load('oakpanel')[:, 8:680]                          # two panels (336 px each)
    P['carpet'] = loop(load('carpet'), 0, 200, 452, 26)            # two roses = three knots of its border
    P['shelf'] = load('shelf')
    P['frieze'] = loop(load('frieze')[100:452], 1, 24, 1311, 22)   # three waves of the vine (437 px each)
    alt = load('altar')
    h = alt.shape[1] * 80 / 352
    y0 = (alt.shape[0] - h) / 2
    P['altar'] = alt[int(y0):int(y0 + h)] if h < alt.shape[0] else alt
    P['icon'] = load('icon')
    return P


def build():
    sheet = np.zeros((H, W, 3))
    for n, a in pictures().items():
        x, y, w, h = CELLS[n]
        iw, ih = w - 2 * RIM, h - 2 * RIM
        s = np.asarray(img(a).resize((iw, ih), Image.LANCZOS)).astype(np.float64)
        sheet[y:y + h, x:x + w] = np.pad(s, ((RIM, RIM), (RIM, RIM), (0, 0)), mode='edge')
    out = {ENV / 'k_art.webp': (img(sheet), 88)}
    out[ENV / 'k_wall97.webp'] = (img(square(soft(load('wall97'), 1.15, 0.86, 0.9))).resize((512, 512), Image.LANCZOS), 86)
    out[ENV / 'k_rosetile.webp'] = (img(square(soft(load('rosetile'), 0.8, 0.94, 0.86), 14)).resize((512, 512), Image.LANCZOS), 86)
    out[ENV / 'k_oldbrick.webp'] = (img(square(soft(load('oldbrick'), 1.0, 0.8, 0.85), 10)).resize((256, 256), Image.LANCZOS), 88)
    faces = Image.new('RGB', (768, 336))
    for i, n in enumerate(('m_young1', 'm_young2', 'm_young3', 'm_old')):
        a = img(load(n) * 1.45 if n != 'm_old' else silver(load(n)))         # a glass two steps away: her face has to read
        faces.paste(a.resize((192, 343), Image.LANCZOS).crop((0, 3, 192, 339)), (i * 192, 0))
    out[POR / 'mirror_faces.webp'] = (faces, 90)
    return out


if __name__ == '__main__':
    bad = 0
    for p, (im, q) in build().items():
        if '--check' in sys.argv:
            a, b = np.asarray(Image.open(p).convert('RGB')).astype(int), np.asarray(im.convert('RGB')).astype(int)
            d = np.abs(a - b).mean() if a.shape == b.shape else 99
            print(f'{p.relative_to(ROOT)} {im.size} mean difference {d:.2f}')
            bad += d > 4
        else:
            im.save(p, quality=q, method=6)
            print(f'{p.relative_to(ROOT)} {im.size} {p.stat().st_size // 1024} KB, on the card {im.size[0] * im.size[1] * 4 * 1.34 / 1048576:.1f} MB, mean colour {[round(v / 255, 3) for v in np.asarray(im).reshape(-1, 3).mean(0)]}')
    sys.exit(1 if bad else 0)
