#!/usr/bin/env python3
"""PIECE 4 (lane IRON): the four wall/floor pictures of the forge and the fort, and the chapter's one picture pack. Written to assets/v2/env/.
   python3 tools/v2/envkit_iron_tex.py [--only k_iron,k_soot,k_forgeart] [--sheet out.jpg]
 Source: tools/v2/gen4/tex/*.jpg (1024 px, not seamless). A picture of courses must not be cross-faded (double joints): here the square is cut to the
 length at which its courses meet again (the overlap with the smallest cut), and the two ends are joined along the line of least difference.
 k_forgeart (512 x 1024, does not repeat): the banner of the half sun (whole), the seven silver plates of the roster, the half sun in brass, the bowls' marks.
"""
import argparse, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
SRC, OUT, N = 'tools/v2/gen4/tex', 'assets/v2/env', 512
# mean colour asked for (r, g, b), saturation, local contrast; ov = the range of overlaps tried per axis (x, y)
ROWS = {
    'k_iron': dict(ref=(84, 78, 76), sat=0.8, con=0.95, ov=((60, 330), (60, 330))),
    'k_ironfloor': dict(ref=(96, 91, 88), sat=0.7, con=0.9, ov=((4, 12), (4, 12)), joint=True),
    'k_soot': dict(ref=(80, 78, 80), sat=0.6, con=1.05, ov=((60, 330), (40, 330))),
    'k_fort': dict(ref=(188, 180, 164), sat=0.55, con=1.0, ov=((30, 230), (30, 200)), calm=0.5),
}


def cut(A, B):
    """A, B: h x o x 3 (the end and the start laid over each other) -> (cost, the column of the cut in each row)"""
    e = ((A - B) ** 2).sum(2); h, o = e.shape; c = e.copy()
    for i in range(1, h):
        p = c[i - 1]; q = np.minimum(p, np.minimum(np.r_[1e12, p[:-1]], np.r_[p[1:], 1e12])); c[i] += q
    path = np.zeros(h, int); path[-1] = int(c[-1].argmin())
    for i in range(h - 2, -1, -1):
        j = path[i + 1]; lo = max(0, j - 1); path[i] = lo + int(c[i, lo:min(o, j + 2)].argmin())
    return c[-1].min() / h, path


def loop_x(a, lo, hi):
    s = np.array(Image.fromarray(a.astype(np.uint8)).resize((a.shape[1] // 2, a.shape[0] // 2), Image.LANCZOS)).astype(np.float32); best = None
    for o in range(lo // 2, hi // 2, 2):
        k = cut(s[:, -o:], s[:, :o])[0]
        if best is None or k < best[0]: best = (k, o * 2)
    # exact to the pixel round the best one
    b2 = None
    for o in range(max(4, best[1] - 3), best[1] + 4):
        k, p = cut(a[:, -o:], a[:, :o])
        if b2 is None or k < b2[0]: b2 = (k, o, p)
    k, o, p = b2; w = a.shape[1] - o; r = a[:, :w].copy(); x = np.arange(o)[None, :]; m = np.clip((x - p[:, None]) / 5 + 0.5, 0, 1)[:, :, None]   # left of the cut: the END of the picture, right of it: its start
    r[:, :o] = a[:, w:w + o] * (1 - m) + a[:, :o] * m
    return r, o, k


def bake(name):
    q = ROWS[name]; a = np.array(Image.open(f'{SRC}/{name}.jpg').convert('RGB')).astype(np.float32)
    low = np.array(Image.fromarray(a.astype(np.uint8)).filter(ImageFilter.GaussianBlur(230))).astype(np.float32); a = np.clip(a - low + low.mean((0, 1)), 0, 255)
    a, ox, kx = loop_x(a, *q['ov'][0]); a, oy, ky = loop_x(a.transpose(1, 0, 2), *q['ov'][1]); a = a.transpose(1, 0, 2)
    print(f'{name}: {a.shape[1]} x {a.shape[0]} after the cuts (overlap {ox}, {oy}; cost {kx:.0f}, {ky:.0f})')
    a = np.array(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).resize((N, N), Image.LANCZOS)).astype(np.float32)
    if q.get('joint'):   # plates in rows of three whose joint lies on the picture's edge: the middle one of the other two joints is laid there again
        for ax in (0, 1):
            b = a if ax == 0 else a.transpose(1, 0, 2); lo = np.array(Image.fromarray(np.clip(b, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(12))).astype(np.float32) + 1
            pr = b.mean((1, 2)); r = [int(pr[n - 20:n + 20].argmin()) + n - 20 for n in (N // 3, 2 * N // 3)]; w = 13; f = np.clip(1.5 - np.abs(np.arange(-w, w + 1)) / w * 1.5, 0, 1); e = r[0]
            for i, y in enumerate(range(-w, w + 1)): b[y % N] = b[y % N] * (1 - f[i]) + b[e + y] / lo[e + y] * lo[y % N] * f[i]
            a = b if ax == 0 else b.transpose(1, 0, 2)
    if q.get('calm'):   # single stones of another colour show the repeat: their mean moves towards the wall's
        lo = np.array(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(16))).astype(np.float32); a = a - (lo - lo.mean((0, 1))) * q['calm']
    g = a.mean(2, keepdims=True); a = g + (a - g) * q['sat']; m = a.mean((0, 1)); ref = np.array(q['ref'], np.float32)
    return np.clip((a - m) * q['con'] * min(1.35, max(0.9, ref.mean() / m.mean())) + ref, 0, 255).astype(np.uint8)


# ---------- the pack ----------
RECT = {'banner': (8, 8, 248, 748), 'sun': (8, 764, 256, 1012), 'cloth': (264, 700, 504, 1012), **{f'name{i + 1}': (264, 8 + i * 97, 504, 96 + i * 97) for i in range(7)}}   # the same numbers stand in src/v2/env/iron.js (ART)
NAMES = ['롤프', '이안', '디트', '베른', '로렌', '마커스', '브란']   # the watch in the order of the stone; the last is he who was told to sleep


def half_sun(S, C, cx, cy, r, L):
    """the brotherhood's half sun into the drawing L (mode L): a half disc on its line, nine rays"""
    d = ImageDraw.Draw(L); d.pieslice([cx - r * 0.4, cy - r * 0.4, cx + r * 0.4, cy + r * 0.4], 180, 360, fill=C)
    d.rounded_rectangle([cx - r * 0.98, cy + r * 0.035, cx + r * 0.98, cy + r * 0.095], r * 0.03, fill=C)
    for i in range(9):
        a = np.pi * (i + 0.5) / 9 if False else np.pi * (0.055 + 0.89 * i / 8); l = r * (0.98 if i % 2 == 0 else 0.76); w = 0.075; q = lambda rr, t: (cx - np.cos(a + t) * rr, cy - np.sin(a + t) * rr)
        d.polygon([q(r * 0.46, -w), q(r * 0.46, w), q(l, 0)], fill=C)


def relief(base, mask, hi, lo, k=1.0):
    """light from above left on a raised mask (0..1) over the picture base"""
    m = np.array(mask.filter(ImageFilter.GaussianBlur(1.1))).astype(np.float32) / 255; g = np.roll(m, -1, 0) - np.roll(m, 1, 0) + 0.6 * (np.roll(m, -1, 1) - np.roll(m, 1, 1)); return base + (np.clip(g, 0, 1)[:, :, None] * hi - np.clip(-g, 0, 1)[:, :, None] * lo) * k


def pack():
    im = Image.new('RGB', (512, 1024), (70, 66, 64)); rng = np.random.default_rng(7)
    b = Image.open(f'{SRC}/banner_sun.jpg').convert('RGB').crop((263, 33, 617, 1133)); x0, y0, x1, y1 = RECT['banner']; b = b.resize((x1 - x0 + 8, y1 - y0 + 8), Image.LANCZOS); a = np.array(b).astype(np.float32)
    bg = (np.abs(a - a.mean(2, keepdims=True)).sum(2) < 30) & (a.mean(2) > 150); bg = np.array(Image.fromarray((bg * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(7))) > 0; bg[:int(a.shape[0] * 0.85)] = False; a[bg] = (84, 116, 140); im.paste(Image.fromarray(a.astype(np.uint8)), (x0 - 4, y0 - 4))   # (the tails are cut in the mesh; the ground of the photograph must not show at their edge)
    x0, y0, x1, y1 = RECT['cloth']; im.paste(b.crop((14, 330, 234, 560)).resize((x1 - x0 + 8, y1 - y0 + 8), Image.LANCZOS), (x0 - 4, y0 - 4))
    F = ImageFont.truetype('assets/fonts/hahmlet.woff2', 176)
    try: F.set_variation_by_axes([700])
    except Exception: pass
    for i, n in enumerate(NAMES):
        x0, y0, x1, y1 = RECT[f'name{i + 1}']; W, H = (x1 - x0 + 4) * 3, (y1 - y0 + 4) * 3
        n1 = np.array(Image.fromarray((rng.random((H, 40)) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)).astype(np.float32) / 255; yy, xx = np.mgrid[0:H, 0:W]; blot = np.array(Image.fromarray((rng.random((5, 14)) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)).astype(np.float32) / 255
        v = 150 + 42 * np.sin(xx / W * 3.1 + i) * (1 - yy / H * 0.5) + 16 * (n1 - 0.5) + 34 * (blot - 0.5); a = np.stack([v * 0.98, v, v * 1.07], 2)
        r = Image.new('L', (W, H), 0); ImageDraw.Draw(r).rounded_rectangle([14, 14, W - 14, H - 14], 16, fill=255); a = relief(a, r, 170, 170)
        m = Image.new('L', (W, H), 0); d = ImageDraw.Draw(m); t = '  '.join(n) if len(n) == 2 else ' '.join(n); q = d.textbbox((0, 0), t, font=F); d.text(((W - q[0] - q[2]) / 2, (H - q[1] - q[3]) / 2), t, font=F, fill=255); f = np.array(m.filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32)[:, :, None] / 255
        a = relief(a * (1 - f) + a * f * 0.24, m, -110, -190); rv = Image.new('L', (W, H), 0); d = ImageDraw.Draw(rv)
        for cx in (44, W - 44): d.ellipse([cx - 15, H / 2 - 15, cx + 15, H / 2 + 15], fill=255)
        a = relief(a, rv, 150, 230); im.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).resize((x1 - x0 + 4, y1 - y0 + 4), Image.LANCZOS), (x0 - 2, y0 - 2))
    x0, y0, x1, y1 = RECT['sun']; S = (x1 - x0) * 3; iron = np.array(Image.open(f'{SRC}/k_ironfloor.jpg').convert('L').crop((370, 370, 660, 660)).resize((S, S), Image.LANCZOS)).astype(np.float32)[:, :, None] / 100; a = iron * np.array((74, 70, 70), np.float32)
    c = S / 2; ring = Image.new('L', (S, S), 0); d = ImageDraw.Draw(ring); d.ellipse([6, 6, S - 6, S - 6], fill=255); d.ellipse([44, 44, S - 44, S - 44], fill=0); a = relief(a, ring, 120, 90)
    m = Image.new('L', (S, S), 0); half_sun(S, 255, c, c * 1.32, S * 0.4, m); f = np.array(m.filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32)[:, :, None] / 255; a = relief(a * (1 - f) + iron * np.array((178, 134, 66), np.float32) * f, m, 130, 120)
    for i in range(12):
        t = i / 12 * 2 * np.pi; rv = Image.new('L', (S, S), 0); ImageDraw.Draw(rv).ellipse([c + np.cos(t) * (c - 25) - 9, c + np.sin(t) * (c - 25) - 9, c + np.cos(t) * (c - 25) + 9, c + np.sin(t) * (c - 25) + 9], fill=255); a = relief(a, rv, 140, 200)
    im.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).resize((x1 - x0, y1 - y0), Image.LANCZOS), (x0, y0))
    return im


def save(name, im, top=88):
    p = f'{OUT}/{name}.webp'; q = 84
    while True:
        im.save(p, 'WEBP', quality=q, method=6)
        if os.path.getsize(p) <= top * 1024 or q <= 40: break
        q -= 4
    print(f'{p}: {os.path.getsize(p) // 1024} KB (q{q})')


if __name__ == '__main__':
    A = argparse.ArgumentParser(); A.add_argument('--only'); A.add_argument('--sheet'); A = A.parse_args(); T = {}
    for k in ROWS:
        if A.only and k not in A.only.split(','): continue
        T[k] = Image.fromarray(bake(k)); save(k, T[k])
    if not A.only or 'k_forgeart' in A.only: P = pack(); save('k_forgeart', P)
    if A.sheet and T:
        S = Image.new('RGB', (len(T) * 520, 520))
        for i, k in enumerate(T):
            for x in range(2):
                for y in range(2): S.paste(T[k].resize((256, 256), Image.LANCZOS), (i * 520 + x * 256, y * 256))
        S.save(A.sheet)
