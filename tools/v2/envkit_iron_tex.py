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
    if A.sheet:
        S = Image.new('RGB', (len(T) * 520, 520))
        for i, k in enumerate(T):
            for x in range(2):
                for y in range(2): S.paste(T[k].resize((256, 256), Image.LANCZOS), (i * 520 + x * 256, y * 256))
        S.save(A.sheet)
