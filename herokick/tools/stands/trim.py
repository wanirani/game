#!/usr/bin/env python3
"""tools/stands/trim.py - painted trim sheets for the stands kit (one per hero ground, and the town stadium of the career).

    /opt/hk-venv/bin/python tools/stands/trim.py [ids...] [--sheet out.png]

Every sheet is 512 x 768 = 12 tiles of 256 x 128 (2 columns x 6 rows, read row by row). stands.js cuts it into a 12-layer
array texture, so each tile repeats on its own in both directions and never bleeds into its neighbour.
Tile order (TILES below, the same order as SLOTS in src/gfx/stage/stands.js):
  0 step   tread of a terrace           1 riser  face between two rows      2 seat   four seats, 2 m (v: lip > pan > back)
  3 para   parapet face (v 0..1 = foot..coping)  4 wall  back wall / towers  5 roof  roof skin (v = down the slope)
  6 wood   posts and beams (along u)    7 cap    coping, rails (along u)    8 aisle  stair flight (v = one tread)
  9 glow   lamps, windows (emissive)   10 banA / 11 banB  banner masks: R = first club colour, G = second, B = white/ink shade
All art is generated here (numpy): no photographs, no outside sources, no real marks.
Paint model: colour + height -> one light from the upper left, soft occlusion in the joints, a lit edge, then a brush pass.
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'assets', 'tex', 'stands')
W, H, SS = 256, 128, 4
SW, SH = W * SS, H * SS
TILES = ['step', 'riser', 'seat', 'para', 'wall', 'roof', 'wood', 'cap', 'aisle', 'glow', 'banA', 'banB']
yy, xx = np.mgrid[0:SH, 0:SW].astype(np.float32)
U, V = xx / SW, 1 - yy / SH                       # v runs up


def hx(s):
    s = s.lstrip('#')
    return np.array([int(s[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)


def rng(seed):
    return np.random.default_rng(seed)


_fx = np.fft.fftfreq(SW)[None, :]
_fy = np.fft.fftfreq(SH)[:, None]


def blur(a, sx, sy=None):
    sy = sx if sy is None else sy
    k = np.exp(-2 * np.pi ** 2 * ((_fx * sx) ** 2 + (_fy * sy) ** 2))
    if a.ndim == 3:
        return np.stack([np.fft.ifft2(np.fft.fft2(a[..., i]) * k).real for i in range(3)], -1).astype(np.float32)
    return np.fft.ifft2(np.fft.fft2(a) * k).real.astype(np.float32)


def noise(r, sx, sy=None):
    n = blur(r.standard_normal((SH, SW)).astype(np.float32), sx, sy)
    return n / (n.std() + 1e-6)


def fbm(r, s, stretch=1.0):
    return (noise(r, s * stretch, s) + 0.5 * noise(r, s * stretch / 2, s / 2) + 0.25 * noise(r, s * stretch / 4, s / 4)) / 1.75


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    t = np.asarray(t, np.float32)
    if t.ndim == 2:
        t = t[..., None]
    return a * (1 - t) + b * t


def flat(c):
    return np.broadcast_to(hx(c) if isinstance(c, str) else np.asarray(c, np.float32), (SH, SW, 3)).copy()


def lit(col, h, depth=1.0, ao=1.0, edge=1.0, ao_r=10, light=(-0.55, 0.85)):
    """paint a height field: directional light, joints, a bright upper-left edge"""
    gx = (np.roll(h, -2, 1) - np.roll(h, 2, 1)) * 0.25
    gy = (np.roll(h, 2, 0) - np.roll(h, -2, 0)) * 0.25     # + = rises upwards
    d = (gx * -light[0] * -1 + gy * -light[1])             # facing the light = surface falls towards it
    d = -(gx * light[0] + gy * light[1])
    s = np.tanh(d * depth * 14)
    occ = np.clip(blur(h, ao_r) - h, 0, None)
    occ = np.clip(occ * 2.6 * ao, 0, 0.75)
    e = np.clip(h - blur(h, 3), 0, None) * np.clip(s + 0.35, 0, 1)
    out = col * (1 + 0.34 * np.clip(s, -1, 1))[..., None]
    out = mix(out, out * np.array([0.32, 0.28, 0.36], np.float32), occ)
    out = out + (e * 1.5 * edge)[..., None] * np.array([1.0, 0.95, 0.85], np.float32)
    return out


def brush(img, r, n=2600, length=46, width=9, along=None, amt=0.55, jit=0.05):
    """re-lay the picture as strokes picked from itself"""
    src = np.clip(img, 0, 1)
    im = Image.fromarray((src * 255).astype(np.uint8))
    d = ImageDraw.Draw(im, 'RGBA')
    xs, ys = r.uniform(0, SW, n), r.uniform(0, SH, n)
    ang = r.uniform(-0.5, 0.5, n) + (0 if along is None else along)
    if along is None:
        ang = r.uniform(0, np.pi, n)
    for i in range(n):
        x, y = xs[i], ys[i]
        c = src[int(y) % SH, int(x) % SW] * (1 + r.normal(0, jit)) + r.normal(0, jit * 0.25, 3)
        c = tuple(int(v) for v in np.clip(c * 255, 0, 255)) + (int(255 * amt * r.uniform(0.35, 1)),)
        L, w = length * r.uniform(0.4, 1.2), width * r.uniform(0.4, 1.2)
        dx, dy = np.cos(ang[i]) * L / 2, np.sin(ang[i]) * L / 2
        for ox in (-SW, 0, SW):
            for oy in (-SH, 0, SH):
                if -60 < x + ox < SW + 60 and -60 < y + oy < SH + 60:
                    d.line((x + ox - dx, y + oy - dy, x + ox + dx, y + oy + dy), fill=c, width=max(1, int(w)))
    out = np.asarray(im, np.float32) / 255
    return mix(blur(out, 1.1), src, 0.42)


# -- structures: colour + height ------------------------------------------------------------------------------------------

def planks(r, cols, n=5, joints=2, gap=0.05, vertical=False, wob=0.0, grain=1.0, tone=0.16):
    """n boards; along u (or v when vertical)"""
    a, b = (V, U) if not vertical else (U, V)
    a = a + wob * 0.01 * noise(r, 60)
    k = np.floor(a * n).astype(int) % n
    f = a * n - np.floor(a * n)
    off = r.uniform(0, 1, n)[k]
    jn = r.integers(1, joints + 1, n)[k] if joints else np.ones_like(k)
    bb = b + off
    seg = np.floor(bb * jn).astype(int) % np.maximum(jn, 1)
    g = bb * jn - np.floor(bb * jn)
    pid = k * 7 + seg
    pal = np.array([hx(c) for c in cols])
    base = pal[r.integers(0, len(cols), 97)[pid % 97]] * (1 + tone * r.normal(0, 1, 97)[pid % 97])[..., None].astype(np.float32)
    gr = noise(r, 3, 46) if vertical else noise(r, 46, 3)
    gr2 = noise(r, 6, 90) if vertical else noise(r, 90, 6)
    base = base * (1 + grain * (0.075 * gr + 0.09 * gr2))[..., None]
    ed = np.minimum(f, 1 - f) / gap
    h = np.clip(ed, 0, 1) ** 0.6 * 0.5
    if joints:
        ej = np.minimum(g, 1 - g) / (0.006 * jn)
        h *= np.clip(ej, 0, 1) ** 0.7
        nail = np.minimum(np.abs(g - 0.03 * jn), np.abs(g - (1 - 0.03 * jn))) < 0.006 * jn
        base = mix(base, base * 0.3, nail & (np.abs(f - 0.5) < 0.12))
    return base.astype(np.float32), (h + 0.02 * gr2).astype(np.float32)


def blocks(r, cols, rows=3, n=4, gap=0.035, bevel=0.12, rough=0.05, tone=0.12, jitter=0.25):
    """staggered ashlar"""
    v = V + 0.004 * noise(r, 40)
    k = np.floor(v * rows).astype(int) % rows
    f = v * rows - np.floor(v * rows)
    off = (np.arange(rows) * 0.5 + r.uniform(-0.12, 0.12, rows))[k]
    u = U + off / n + 0.004 * noise(r, 40)
    # uneven widths: warp u inside the row
    ph = r.uniform(0, 6.28, rows)[k]
    u = u + jitter / n * 0.35 * np.sin(2 * np.pi * u * 1 + ph)
    c = np.floor(u * n).astype(int) % n
    g = u * n - np.floor(u * n)
    pid = k * 13 + c
    pal = np.array([hx(x) for x in cols])
    base = pal[r.integers(0, len(cols), 131)[pid % 131]] * (1 + tone * r.normal(0, 1, 131)[pid % 131])[..., None].astype(np.float32)
    asp = (SW / n) / (SH / rows)
    e = np.minimum(np.minimum(f, 1 - f), np.minimum(g, 1 - g) * asp)
    h = smooth(gap * 0.4, gap + bevel, e) * 0.62 + rough * fbm(r, 9) * (e > gap)
    base = base * (1 + 0.07 * fbm(r, 26) + 0.05 * fbm(r, 7))[..., None]
    chip = (noise(r, 7) > 1.9) & (e < gap + bevel * 1.6)
    h = np.where(chip, h * 0.55, h)
    return base.astype(np.float32), h.astype(np.float32)


def slab(r, col, n=2, line=0.006, spots=1.0):
    """poured concrete / smooth slabs with stains"""
    base = flat(col) * (1 + 0.05 * fbm(r, 40) + 0.03 * noise(r, 3))[..., None]
    st = smooth(0.7, 2.2, fbm(r, 34, 1.6)) * 0.35 * spots
    base = mix(base, base * np.array([0.62, 0.6, 0.66]), st)
    g = U * n - np.floor(U * n)
    h = 0.4 * smooth(line * n * 0.3, line * n * 1.5, np.minimum(g, 1 - g)) + 0.015 * fbm(r, 5)
    return base.astype(np.float32), h.astype(np.float32)


def rock(r, cols, s=36, cracks=1.0):
    """broken stone: ridged noise facets"""
    n1, n2 = fbm(r, s), fbm(r, s * 0.6)
    ridge = 1 - np.abs(n1) * 1.2
    fac = np.floor((n1 + 0.6 * n2) * 2.4) / 2.4
    pal = np.array([hx(c) for c in cols])
    idx = np.clip(((fac + 1.6) / 3.2 * len(cols)).astype(int), 0, len(cols) - 1)
    base = pal[idx] * (1 + 0.08 * n2)[..., None]
    crack = smooth(0.955, 1.0, ridge) * cracks
    h = 0.35 + 0.18 * fac + 0.05 * n2 - 0.4 * crack
    return base.astype(np.float32), h.astype(np.float32), crack.astype(np.float32)


def giwa(r, cols, n=6, rows=3):
    """Korean roof tiles: round cover tiles running down the slope between hollow pan tiles"""
    f = U * n - np.floor(U * n)
    k = np.floor(U * n).astype(int)
    rr = np.floor(V * rows + 0.5 * (f > 0.62)).astype(int)
    g = V * rows + 0.5 * (f > 0.62) - rr
    cover = f < 0.62
    x = np.where(cover, (f - 0.31) / 0.31, (f - 0.81) / 0.19)
    h = np.where(cover, 0.42 + 0.5 * np.sqrt(np.clip(1 - x * x, 0, 1)), 0.22 - 0.16 * np.sqrt(np.clip(1 - x * x, 0, 1)))
    h = h + 0.10 * (1 - g)
    pid = (k % n) * 7 + rr % rows
    pal = np.array([hx(c) for c in cols])
    base = pal[r.integers(0, len(cols), 97)[pid % 97]] * (1 + 0.11 * r.normal(0, 1, 97)[pid % 97])[..., None]
    base = base * (1 + 0.06 * fbm(r, 14))[..., None]
    base = np.where((g < 0.05)[..., None], base * 0.45, base)
    base = np.where((g > 0.9)[..., None] & cover[..., None], base * 1.22, base)
    return base.astype(np.float32), h.astype(np.float32)


def thatch(r, cols, rows=2):
    base = flat(cols[0])
    pal = np.array([hx(c) for c in cols])
    im = Image.fromarray((np.clip(base, 0, 1) * 255).astype(np.uint8))
    d = ImageDraw.Draw(im, 'RGBA')
    for row in range(rows * 2, -1, -1):
        y0 = SH - row * SH / (rows * 2)
        for i in range(900):
            x = r.uniform(0, SW)
            c = pal[r.integers(0, len(cols))] * r.uniform(0.7, 1.2) * 255
            L = r.uniform(50, 100)
            for ox in (-SW, 0, SW):
                for oy in (-SH, 0, SH):
                    d.line((x + ox, y0 + oy - L, x + ox + r.uniform(-8, 8), y0 + oy + r.uniform(-6, 12)), fill=tuple(int(np.clip(v, 0, 255)) for v in c) + (235,), width=int(r.uniform(2, 6)))
        for ox in (0,):
            for oy in (-SH, 0, SH):
                d.line((0, y0 + oy + 8, SW, y0 + oy + 8), fill=(40, 24, 10, 120), width=9)
    a = np.asarray(im, np.float32) / 255
    lum = a.mean(-1)
    return a, 0.5 * lum


def stripes(cols, n=4, axis='u'):
    t = (U if axis == 'u' else V) * n * len(cols)
    k = np.floor(t).astype(int) % len(cols)
    return np.array([hx(c) for c in cols])[k].astype(np.float32)


def cloth(col, r, folds=0.12, weave=0.05):
    f = blur(np.sin(2 * np.pi * (U * 3 + 0.12 * np.sin(2 * np.pi * V + 1))), 10) * folds
    w = weave * np.sin(U * SW * np.pi / 4) * np.sin(V * SH * np.pi / 4)
    return col * (1 + f + w + 0.04 * fbm(r, 20))[..., None]


def rect(u0, u1, v0, v1, soft=0.004):
    return smooth(u0 - soft, u0 + soft, U) * (1 - smooth(u1 - soft, u1 + soft, U)) * smooth(v0 - soft * 2, v0 + soft * 2, V) * (1 - smooth(v1 - soft * 2, v1 + soft * 2, V))


def seats(r, shell, dark, pan=None, n=4, kind='shell'):
    """2 m of seating. v 0-0.22 front lip, 0.22-0.62 pan seen from above, 0.62-1 back rest"""
    f = U * n - np.floor(U * n)
    k = np.floor(U * n).astype(int)
    c = np.array([hx(x) for x in shell])[k % len(shell)] * (1 + 0.06 * r.normal(0, 1, 8)[k % 8])[..., None]
    x = np.abs(f - 0.5) / 0.5
    body = 1 - smooth(0.84, 0.9, x)
    h = body * (0.55 + 0.2 * np.sqrt(np.clip(1 - (x / 0.9) ** 2, 0, 1)))
    col = mix(flat(dark), c, body)
    pv = (V - 0.22) / 0.40
    inpan = (V > 0.22) & (V < 0.62)
    col = np.where(inpan[..., None], col * (0.62 + 0.5 * np.clip(1 - pv, 0, 1) * (1 - 0.5 * x))[..., None], col)
    back = V > 0.62
    bv = (V - 0.62) / 0.38
    col = np.where(back[..., None], col * (0.72 + 0.45 * bv)[..., None], col)
    slot = back & (np.abs(bv - 0.62) < 0.1) & (x < 0.34)
    col = np.where(slot[..., None], col * 0.42, col)
    lip = V < 0.22
    col = np.where(lip[..., None], col * (0.5 + 1.6 * V)[..., None], col)
    h = h - 0.2 * (np.abs(V - 0.62) < 0.012) - 0.12 * (np.abs(V - 0.22) < 0.01)
    return col.astype(np.float32), h.astype(np.float32)


def bench(r, cols, dark, rug=None, rug2=None, n=2):
    """timber or stone bench, 2 m; optional woven cover"""
    pan = (V > 0.22) & (V < 0.62)
    b, h = planks(r, cols, n=9, joints=1, gap=0.07)
    col = b
    if rug:
        pat = flat(rug)
        z = np.abs(((U * 8) % 1) - 0.5) * 0.24
        for vv in (0.30, 0.42, 0.54):
            pat = mix(pat, flat(rug2 or '#F0E6D0'), (np.abs(V - vv - z + 0.06) < 0.014).astype(np.float32))
        pat = mix(pat, flat(rug2 or '#F0E6D0'), (np.abs(V - 0.245) < 0.012).astype(np.float32))
        pat = pat * (1 + 0.05 * np.sin(U * SW * np.pi / 5) + 0.05 * fbm(r, 10))[..., None]
        gap = np.abs((U * n) % 1 - 0.5) > 0.47
        m = ((V > 0.10) & (V < 0.60) & ~gap).astype(np.float32)
        m = np.clip(blur(m, 2), 0, 1)
        col = mix(b, pat, m)
        h = h * (1 - m) + (0.55 + 0.02 * noise(r, 4)) * m
    col = np.where((V < 0.22)[..., None], col * (0.45 + 1.7 * V)[..., None], col)
    col = np.where(pan[..., None], col * (1.12 - 0.5 * np.clip((V - 0.3) / 0.32, 0, 1))[..., None], col)
    col = np.where((V > 0.62)[..., None], col * (0.62 + 0.5 * (V - 0.62) / 0.38)[..., None], col)
    h = h - 0.25 * (np.abs(V - 0.62) < 0.012) - 0.15 * (np.abs(V - 0.22) < 0.012)
    return col.astype(np.float32), h.astype(np.float32)


def snow(col, h, r, top=0.2, wob=0.05, tone='#EAF4FF'):
    """a drift lying on the upper edge (v near 1)"""
    line = 1 - top + wob * 0.8 * noise(r, 26, 400)
    m = smooth(line - 0.015, line + 0.03, V)
    s = flat(tone) * (0.93 + 0.05 * fbm(r, 22))[..., None]
    under = smooth(line - 0.10, line, V) * (1 - m)
    col = mix(col, col * np.array([0.42, 0.5, 0.72]), under * 0.8)
    return mix(col, s, m), h * (1 - m) + (0.75 + 0.05 * fbm(r, 16)) * m


def snow_foot(col, h, r, up=0.2, tone='#E3EFFC'):
    line = up + 0.045 * noise(r, 34, 400)
    m = 1 - smooth(line - 0.03, line + 0.02, V)
    s = flat(tone) * (0.86 + 0.6 * V + 0.04 * fbm(r, 18))[..., None]
    return mix(col, s, m), h * (1 - m) + 0.7 * m


def grime(col, amt=0.5, h=0.32, tint=(0.4, 0.37, 0.42)):
    m = (1 - smooth(0, h, V)) * amt
    return mix(col, col * np.array(tint, np.float32), m)


def band(col, h, v0, v1, paint, hh=None):
    m = rect(-1, 2, v0, v1, 0.003)
    return mix(col, paint, m), (h if hh is None else h * (1 - m) + hh * m)


# -- patterns -------------------------------------------------------------------------------------------------------------

def zigzag(a, b, n=8, v0=0.0, v1=1.0):
    t = (V - v0) / (v1 - v0)
    z = np.abs((U * n) % 1 - 0.5) * 2
    return mix(flat(a), flat(b), (np.abs(t - 0.25 - 0.5 * z) < 0.13).astype(np.float32))


def nordic(a, b, c, v0, v1, n=8):
    t = (V - v0) / (v1 - v0)
    x = np.abs((U * n) % 1 - 0.5) * 2
    dia = np.abs(x) + np.abs(t - 0.5) * 2
    p = mix(flat(a), flat(b), (dia < 0.78).astype(np.float32))
    p = mix(p, flat(c), (dia < 0.42).astype(np.float32))
    p = mix(p, flat(b), (np.minimum(t, 1 - t) < 0.09).astype(np.float32))
    return p


def dancheong(v0, v1, n=4):
    """painted eaves band: layered petals in green, red, blue, ochre (own drawing)"""
    t = (V - v0) / (v1 - v0)
    x = (U * n) % 1 - 0.5
    y = (t - 0.5) * 0.62
    p = flat('#1F6B57')
    d = np.hypot(x, y)
    a = np.arctan2(y, x)
    pet = 0.30 + 0.05 * np.cos(a * 8)
    p = mix(p, flat('#F0E4C4'), (d < pet + 0.035).astype(np.float32))
    p = mix(p, flat('#B8372A'), (d < pet).astype(np.float32))
    p = mix(p, flat('#E9A83A'), (d < 0.19 + 0.03 * np.cos(a * 8)).astype(np.float32))
    p = mix(p, flat('#23488C'), (d < 0.115).astype(np.float32))
    p = mix(p, flat('#F0E4C4'), (d < 0.05).astype(np.float32))
    dd = np.hypot(np.abs(x) - 0.5, y)
    p = mix(p, flat('#F0E4C4'), (dd < 0.19).astype(np.float32))
    p = mix(p, flat('#23488C'), (dd < 0.155).astype(np.float32))
    p = mix(p, flat('#7FB7A0'), (dd < 0.08).astype(np.float32))
    e = np.minimum(t, 1 - t)
    p = mix(p, flat('#F0E4C4'), (e < 0.12).astype(np.float32))
    p = mix(p, flat('#8E2A22'), (e < 0.07).astype(np.float32))
    return p


def frieze(v0, v1, n=6):
    """desert painted band: lotus buds and steps (own drawing)"""
    t = (V - v0) / (v1 - v0)
    x = np.abs((U * n) % 1 - 0.5) * 2
    p = flat('#E8D3A2')
    bud = (x < 0.62 * np.sqrt(np.clip(1 - t, 0, 1)) + 0.05) & (t > 0.14) & (t < 0.9)
    p = mix(p, flat('#1E7F86'), bud.astype(np.float32))
    bud2 = (x < 0.36 * np.sqrt(np.clip(0.86 - t, 0, 1))) & (t > 0.14)
    p = mix(p, flat('#D9A032'), bud2.astype(np.float32))
    p = mix(p, flat('#B5452C'), ((x > 0.82) & (t > 0.14) & (t < 0.66)).astype(np.float32))
    p = mix(p, flat('#B5452C'), (t < 0.12).astype(np.float32))
    p = mix(p, flat('#1E4F72'), (t > 0.9).astype(np.float32))
    return p


def studs(col, h, n=8, v=(0.12, 0.88), rad=0.035, tone=1.15):
    for vv in v:
        x = ((U * n) % 1 - 0.5) / n * 2
        d = np.hypot(x, (V - vv))
        m = (d < rad).astype(np.float32)
        m = np.clip(blur(m, 1.2), 0, 1)
        col = mix(col, col * tone, m)
        h = h + m * 0.3
    return col, h


def ban_mask(kind, r):
    """banner masks: R first colour, G second colour, B ink/white shade (0.5 neutral)"""
    a = np.zeros((SH, SW), np.float32)
    if kind == 0:                                 # chevrons that run along the cloth between two edges (no stripes with stars: that is a flag of somebody)
        t = (U * 5 - np.abs(V - 0.5) * 0.9) % 1
        a = (t < 0.42).astype(np.float32)
        a = np.where(np.abs(V - 0.5) > 0.40, 0, a)
        a = np.maximum(a, (np.abs(V - 0.5) > 0.46).astype(np.float32))
    else:                                         # slanted halves with a bold edge
        t = (U * 2 + V * 0.5) % 1
        a = (t < 0.5).astype(np.float32)
        a = np.where((np.abs(t - 0.5) < 0.03) | (t < 0.03) | (t > 0.97), 0.5, a)
    a = np.clip(blur(a, 1.2), 0, 1)
    f = 0.5 + 0.30 * blur(np.sin(2 * np.pi * (U * 2 + 0.1 * np.sin(2 * np.pi * V))), 12) + 0.05 * noise(r, 14) + 0.10 * (V - 0.5)
    return np.stack([1 - a, a, np.clip(f, 0, 1)], -1).astype(np.float32)


# -- grounds --------------------------------------------------------------------------------------------------------------

def P(col, h, r, along=None, **k):
    keys = {x: k.pop(x) for x in ('depth', 'ao', 'edge', 'ao_r') if x in k}
    return brush(lit(col, h, **keys), r, along=along, **k)


def grass(r):
    t = {}
    c, h = slab(r, '#9FA3A6', 2); t['step'] = P(c, h, r)
    c, h = slab(r, '#6F757C', 2); c = grime(c, 0.35); t['riser'] = P(c, h, r)
    c, h = seats(r, ['#2C6BD2', '#2C6BD2', '#2461C4', '#2C6BD2'], '#10203F'); t['seat'] = P(c, h, r, n=1200, amt=0.3)
    c = flat('#16336B'); h = np.full((SH, SW), 0.5, np.float32)
    c = c * (0.86 + 0.3 * V + 0.04 * fbm(r, 30))[..., None]
    g = (U * 2) % 1; pan = rect(-1, 2, 0.2, 0.78) * (np.minimum(g, 1 - g) > 0.03)
    c = mix(c, c * 1.35, pan); h = h - 0.14 * np.clip(blur(pan.astype(np.float32), 3), 0, 1)
    sl = ((U * 6 + V * 1.0) % 1 < 0.16) & (pan > 0.5) & (g > 0.62); c = mix(c, flat('#3E78D8'), sl.astype(np.float32) * 0.8)
    c, h = band(c, h, 0.80, 0.86, flat('#E9C25A'), 0.6); c, h = band(c, h, 0.86, 1.0, flat('#EEF1F4'), 0.75)
    t['para'] = P(grime(c, 0.55, 0.2), h, r, n=1500, amt=0.35)
    c, h = slab(r, '#C9CED3', 4); vb = (np.abs(V - 0.5) < 0.02) | (np.abs((U * 4) % 1 - 0.5) < 0.01); h = np.where(vb, h * 0.5, h)
    t['wall'] = P(grime(c, 0.4), h, r)
    f = (U * 10) % 1; h = 0.4 + 0.4 * smooth(0.3, 0.42, f) * (1 - smooth(0.8, 0.92, f)); c = flat('#DDE3E8') * (0.95 + 0.04 * fbm(r, 40))[..., None]
    c = np.where((np.abs(V - 0.02) < 0.02)[..., None], c * 0.7, c); t['roof'] = P(c, h, r, along=np.pi / 2, depth=0.6)
    c = flat('#E8ECEF') * (0.95 + 0.05 * noise(r, 60, 6))[..., None]; h = 0.5 - 0.5 * np.abs(V - 0.5) ** 2 * 4; t['wood'] = P(c, h, r, along=0, depth=0.7, n=900)
    c = flat('#F4F6F7') * (0.97 + 0.03 * noise(r, 60, 6))[..., None]; h = 0.5 - 0.5 * np.abs(V - 0.5) ** 2 * 4; t['cap'] = P(c, h, r, along=0, depth=0.6, n=700)
    c, h = slab(r, '#A9ADB0', 1); c = mix(c, flat('#F0C52E'), rect(-1, 2, 0.0, 0.13)); c = c * (0.7 + 0.35 * smooth(1, 0.2, V))[..., None]; t['aisle'] = P(c, h, r)
    gx, gy = np.abs((U * 8) % 1 - 0.5), np.abs((V * 4) % 1 - 0.5); cell = np.clip(1.25 - 2.2 * np.maximum(gx, gy * 1.0) ** 1.6 * 2, 0, 1)
    t['glow'] = flat('#FFF6DE') * (0.35 + 0.75 * cell)[..., None]
    return t


def ice(r):
    t = {}
    W1, W2, W3 = '#7A5236', '#8E6242', '#6A4630'
    c, h = planks(r, ['#A98A6A', '#9A7B5C', '#B59775'], 5, 2); d = smooth(-0.1, 1.5, fbm(r, 46, 1.8)); c = mix(c, flat('#EAF3FD'), d * 0.8); h = h * (1 - d) + 0.6 * d
    t['step'] = P(c, h, r, along=0)
    c, h = planks(r, [W1, W3], 3, 2); c = c * 0.72; c, h = snow(c, h, r, 0.12, 0.05); t['riser'] = P(c, h, r, along=0)
    c, h = bench(r, ['#B07C4E', '#A06C42'], '#2B1B12', rug='#B23A32', rug2='#F2EDE2'); t['seat'] = P(c, h, r, n=1200, amt=0.3)
    c, h = planks(r, ['#6B4229', '#7B4E31', '#5E3A25'], 10, 0, vertical=True, gap=0.09); nb = nordic('#A8322C', '#F3EBDD', '#2A5C86', 0.42, 0.70, 8)
    c, h = band(c, h, 0.42, 0.70, nb, 0.62); c, h = band(c, h, 0.38, 0.42, flat('#4A2C1B'), 0.8); c, h = band(c, h, 0.70, 0.745, flat('#4A2C1B'), 0.8)
    c, h = snow_foot(c, h, r, 0.16); c, h = snow(c, h, r, 0.10, 0.03); t['para'] = P(c, h, r, n=1500, amt=0.35)
    f = (V * 5) % 1; k = np.floor(V * 5).astype(int); c = flat('#7E5638') * (1 + 0.1 * r.normal(0, 1, 6)[k % 6])[..., None] * (1 + 0.09 * noise(r, 70, 4))[..., None]
    h = 0.6 * np.sqrt(np.clip(1 - (2 * f - 1) ** 2, 0, 1)); c = np.where((f < 0.09)[..., None], flat('#DDE9F5'), c); t['wall'] = P(c, h, r, along=0)
    c, h = planks(r, ['#5B4A44', '#6B564C', '#4E403C'], 4, 6, gap=0.05); m = 0.55 + 0.45 * smooth(-1.9, -1.0, fbm(r, 60, 1.6)); drift = fbm(r, 44, 2.2); s = mix(flat('#F4F9FF'), flat('#BFD6EE'), 0.55 * (1 - smooth(-1.4, 0.5, drift))) * (0.97 + 0.03 * fbm(r, 20))[..., None]
    c, h = mix(c, s, m), h * (1 - m) + (0.75 + 0.06 * fbm(r, 20)) * m; t['roof'] = P(c, h, r, along=0)
    c, h = planks(r, [W1, W2], 1, 1, gap=0.18); t['wood'] = P(c * 0.95, h, r, along=0)
    c = flat('#F4F9FF') * (0.95 + 0.05 * fbm(r, 24))[..., None]; h = 0.5 + 0.10 * fbm(r, 22) - 1.2 * np.abs(V - 0.5) ** 2; c = mix(c, c * np.array([0.72, 0.82, 0.98]), 1 - smooth(0.05, 0.45, V)); t['cap'] = P(c, h, r, along=0, depth=0.6)
    c, h = planks(r, ['#A98A6A', '#9A7B5C'], 3, 1); c, h = snow(c, h, r, 0.3, 0.12); c = mix(c, c * 0.45, rect(-1, 2, 0, 0.09)); t['aisle'] = P(c, h, r, along=0)
    lat = (np.abs((U * 6) % 1 - 0.5) > 0.44) | (np.abs((V * 3) % 1 - 0.5) > 0.44); g = flat('#FFC46A') * (0.85 + 0.25 * np.exp(-((V - 0.45) / 0.3) ** 2))[..., None]
    t['glow'] = mix(g, flat('#6A3A1C'), lat.astype(np.float32) * 0.8)
    return t


def palace(r):
    t = {}
    c, h = blocks(r, ['#B9B3A6', '#ABA596', '#C4BEB1'], 2, 3, 0.02, 0.05); t['step'] = P(c, h, r, ao=0.7)
    c, h = blocks(r, ['#9E9788', '#8F897B', '#A9A294'], 1, 2, 0.05, 0.08); t['riser'] = P(grime(c, 0.4), h, r)
    c, h = bench(r, ['#C9A66B', '#BD995F', '#D2B27A'], '#4A3420', rug='#A62F2A', rug2='#E9C46A'); t['seat'] = P(c, h, r, n=1200, amt=0.3)
    # stone balustrade: footing course, carved cloud panel between posts, moulded rail
    c, h = blocks(r, ['#CFC8B8', '#C3BBA9', '#D6D0C2'], 1, 1, 0.0, 0.01, tone=0.03); g = (U * 2) % 1; e = np.minimum(g, 1 - g)
    pan = np.clip(blur((((V > 0.30) & (V < 0.76)) & (e > 0.085)).astype(np.float32), 3), 0, 1); h = h * 0 + 0.7 - 0.38 * pan
    x, y = (g - 0.5) * 2, (V - 0.53) * 2.2
    sw = np.zeros_like(U)
    for cx, cy, rr in ((-0.42, -0.10, 0.20), (-0.10, 0.12, 0.25), (0.26, -0.06, 0.22), (0.50, 0.14, 0.13)):
        d = np.hypot(x - cx, y - cy); an = np.arctan2(y - cy, x - cx); sp = np.abs(((d / rr) * 1.6 + an / 6.283) % 1 - 0.5); sw = np.maximum(sw, (d < rr) * smooth(0.12, 0.3, sp))
    h = h + 0.30 * blur(sw, 2) * pan; c = mix(c, c * np.array([0.72, 0.75, 0.74]), pan * 0.55)
    h = np.where((V > 0.80) & (V < 0.835), 0.42, h); h = np.where((V > 0.215) & (V < 0.245), 0.4, h); h = np.where((V < 0.215) & (np.abs((U * 3) % 1 - 0.5) > 0.492), 0.4, h)
    moss = smooth(0.6, 1.8, fbm(r, 20)) * (1 - smooth(0.05, 0.4, V)); c = mix(c, flat('#7C8A55'), moss * 0.5); t['para'] = P(grime(c, 0.4, 0.2), h, r, n=1500, amt=0.35)
    # flower wall: brick courses with a lit pattern panel
    c, h = blocks(r, ['#B4593B', '#A44F35', '#C06A48'], 8, 8, 0.10, 0.12, tone=0.08); g = (U * 1) % 1; pn = rect(0.12, 0.88, 0.2, 0.8)
    pp = flat('#EADFC6'); xx2, yy2 = (U * 6) % 1 - 0.5, (V * 3) % 1 - 0.5; k = np.abs(np.abs(xx2) + np.abs(yy2) - 0.36); pp = mix(pp, flat('#B4593B'), (k < 0.06).astype(np.float32)); dd = np.hypot(xx2, yy2); pp = mix(pp, flat('#3F7C6B'), (dd < 0.12).astype(np.float32))
    fr = rect(0.10, 0.90, 0.16, 0.84) - pn; c = mix(c, pp, pn); c = mix(c, flat('#6E6A66'), np.clip(fr, 0, 1)); h = h * (1 - pn) + 0.45 * pn + 0.2 * np.clip(fr, 0, 1); t['wall'] = P(c, h, r, n=1600, amt=0.3)
    c, h = giwa(r, ['#5A626B', '#4D555E', '#68717A'], 6, 3); t['roof'] = P(c, h, r, along=np.pi / 2, n=1400, amt=0.35, depth=0.8)
    c = flat('#A5322A') * (1 + 0.07 * noise(r, 80, 5))[..., None]; h = 0.6 * np.sqrt(np.clip(1 - (2 * V - 1) ** 2, 0, 1)); t['wood'] = P(c, h, r, along=0, depth=0.8)
    c = dancheong(0.0, 1.0, 4); h = 0.5 + 0.12 * c.mean(-1); t['cap'] = P(c, h, r, n=900, amt=0.25, depth=0.5)
    c, h = blocks(r, ['#B9B3A6', '#C4BEB1'], 1, 2, 0.02, 0.05); c = mix(c, c * 0.42, rect(-1, 2, 0, 0.10)); c = c * (1.1 - 0.3 * V)[..., None]; t['aisle'] = P(c, h, r)
    lat = np.minimum(np.abs((U * 8) % 1 - 0.5), np.abs((V * 4) % 1 - 0.5) * 1.0) ; bars = (np.abs((U * 8) % 1 - 0.5) > 0.42) | (np.abs((V * 4) % 1 - 0.5) > 0.42)
    t['glow'] = mix(flat('#FFD9A0'), flat('#7A3A22'), bars.astype(np.float32) * 0.85)
    return t


def dirt(r):
    t = {}
    c, h = planks(r, ['#B58A56', '#A67B49', '#C29A66'], 5, 2); t['step'] = P(c, h, r, along=0)
    c, h = planks(r, ['#7A5631', '#6B4A2A'], 3, 2); t['riser'] = P(c * 0.85, h, r, along=0)
    c, h = bench(r, ['#C7A15E', '#B78F4E', '#D3B073'], '#3E2A16', rug='#D8BC7C', rug2='#8E5A2A'); t['seat'] = P(c, h, r, n=1200, amt=0.3)
    # field-stone and clay wall
    vv = V * 4 + 0.05 * noise(r, 30); k = np.floor(vv).astype(int); f = vv - k
    uu = U * 7 + 0.5 * (k % 2) + 0.09 * noise(r, 26); j = np.floor(uu).astype(int) % 7; g = uu - np.floor(uu)
    d = ((g - 0.5) / 0.44) ** 4 + ((f - 0.5) / 0.40) ** 4; st = 1 - smooth(0.7, 1.05, d)
    pid = (k % 4) * 9 + j; pal = np.array([hx(x) for x in ('#8F8A80', '#A39A8A', '#7C7A76', '#B1A48C', '#98806A')]); sc = pal[r.integers(0, 5, 40)[pid % 40]] * (1 + 0.1 * r.normal(0, 1, 40)[pid % 40])[..., None]
    c = mix(flat('#B9854F') * (1 + 0.07 * fbm(r, 12))[..., None], sc * (1 + 0.07 * fbm(r, 8))[..., None], st); h = 0.18 + 0.55 * st * np.sqrt(np.clip(1.1 - 0.7 * d, 0, 1)); t['para'] = P(grime(c, 0.5, 0.25), h, r, n=1500, amt=0.35)
    c = flat('#E2D2AE') * (1 + 0.05 * fbm(r, 30))[..., None]; h = np.full((SH, SW), 0.4, np.float32); fr = (np.abs((U * 2) % 1 - 0.5) > 0.45) | (np.abs(V - 0.5) < 0.05) | (V > 0.92) | (V < 0.06)
    wd = flat('#6B4527') * (1 + 0.1 * noise(r, 20))[..., None]; c = mix(c, wd, fr.astype(np.float32)); h = h + 0.35 * np.clip(blur(fr.astype(np.float32), 2), 0, 1); st = smooth(0.8, 1.9, fbm(r, 24)); c = mix(c, flat('#C49C66'), st * 0.6 * ~fr); t['wall'] = P(c, h, r)
    c, h = thatch(r, ['#C9A052', '#B0873C', '#DDB968', '#8F6A2E']); t['roof'] = P(c, h, r, along=np.pi / 2, n=800, amt=0.3)
    c, h = planks(r, ['#8A5D35', '#7A5230'], 1, 1, gap=0.18); t['wood'] = P(c, h, r, along=0)
    c, h = giwa(r, ['#5F6468', '#53585C', '#6E7478'], 8, 1); t['cap'] = P(c, h, r, n=700, amt=0.3)
    c, h = planks(r, ['#B58A56', '#C29A66'], 3, 1); c = mix(c, c * 0.42, rect(-1, 2, 0, 0.09)); t['aisle'] = P(c, h, r, along=0)
    half = V > 0.5; g = np.where(half[..., None], flat('#E2503A'), flat('#3B63C8')); g = g * (0.75 + 0.6 * np.exp(-((V - 0.5) / 0.35) ** 2))[..., None]; rib = np.abs((U * 8) % 1 - 0.5) > 0.45; g = mix(g, g * 0.55, rib.astype(np.float32)); g = mix(g, flat('#FFE3A8'), (np.abs(V - 0.5) < 0.05).astype(np.float32)); t['glow'] = g
    return t


def beach(r):
    t = {}
    c, h = planks(r, ['#D8C19A', '#CBB189', '#E3CFAB'], 6, 2); t['step'] = P(c, h, r, along=0)
    c, h = planks(r, ['#A98C63', '#967B55'], 3, 2); t['riser'] = P(c * 0.8, h, r, along=0)
    c, h = seats(r, ['#F06A55', '#F3EBDC', '#2FA9A4', '#F2BE4A'], '#5B4630'); g, h2 = planks(r, ['#FFFFFF'], 12, 0, gap=0.09, tone=0.02); t['seat'] = P(c * (0.75 + 0.3 * g), h * 0.6 + h2 * 0.5, r, n=1200, amt=0.3)
    # painted driftwood boards with a wave band
    c, h = planks(r, ['#F2EAD8', '#E7DDC7', '#F7F1E3'], 9, 0, vertical=True, gap=0.08, tone=0.05); wv = 0.42 + 0.07 * np.sin(2 * np.pi * U * 3); wv2 = 0.30 + 0.06 * np.sin(2 * np.pi * U * 3 + 1.8)
    m1 = (V < wv).astype(np.float32); m2 = (V < wv2).astype(np.float32); tone = c.mean(-1)[..., None] / 0.9; c = mix(c, flat('#38B3B8') * tone, m1); c = mix(c, flat('#1E7E9A') * tone, m2); c = mix(c, flat('#FFFFFF') * tone, (np.abs(V - wv) < 0.018).astype(np.float32))
    c, h = band(c, h, 0.86, 1.0, flat('#E9604D') * (1 + 0.05 * noise(r, 50, 4))[..., None], 0.75); wear = smooth(1.2, 2.0, noise(r, 5, 16)); c = mix(c, flat('#B89B72'), wear * 0.7); t['para'] = P(grime(c, 0.45, 0.18, (0.6, 0.5, 0.4)), h, r, along=np.pi / 2, n=1500, amt=0.35)
    f = (U * 14) % 1; k = np.floor(U * 14).astype(int); c = np.array([hx(x) for x in ('#D9B86E', '#C7A258', '#E3C681')])[k % 3] * (1 + 0.07 * noise(r, 4, 40))[..., None]; h = 0.6 * np.sqrt(np.clip(1 - (2 * f - 1) ** 2, 0, 1)); nd = np.abs((V * 3 + 0.37 * (k % 5)) % 1 - 0.5) > 0.47; c = np.where(nd[..., None], c * 0.6, c); t['wall'] = P(c, h, r, along=np.pi / 2)
    c = stripes(['#F5EFE2', '#2FA9A4'], 4); c = cloth(c, r); h = 0.4 + 0.1 * np.sin(2 * np.pi * U * 4); t['roof'] = P(c, h, r, along=np.pi / 2, n=900, amt=0.3, depth=0.4)
    c, h = planks(r, ['#C2A27A', '#B1916A'], 1, 1, gap=0.18); t['wood'] = P(c, h, r, along=0)
    tw = (U * 12 + V * 1.0) % 1; h = 0.6 * np.sqrt(np.clip(1 - (2 * V - 1) ** 2, 0, 1)) * (0.6 + 0.4 * np.sqrt(np.clip(1 - (2 * tw - 1) ** 2, 0, 1))); c = flat('#E8D6AE') * (0.75 + 0.35 * np.sin(np.pi * tw))[..., None]; t['cap'] = P(c, h, r, n=700, amt=0.3)
    c, h = planks(r, ['#E3CFAB', '#D8C19A'], 3, 1); c = mix(c, c * 0.45, rect(-1, 2, 0, 0.09)); t['aisle'] = P(c, h, r, along=0)
    d = np.hypot(((U * 6) % 1 - 0.5) * 1.33, (V * 4 % 1 - 0.5)); t['glow'] = flat('#FFE2A0') * (0.3 + 0.9 * np.exp(-(d / 0.24) ** 2))[..., None]
    return t


def hull(r, col, n=4, m=2, line=0.02):
    u, v = (U * n) % 1, (V * m) % 1
    k = (np.floor(U * n) + 3 * np.floor(V * m)).astype(int)
    c = flat(col) * (1 + 0.06 * r.normal(0, 1, 16)[k % 16])[..., None] * (1 + 0.03 * fbm(r, 30))[..., None]
    e = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v))
    h = 0.55 * smooth(line * 0.5, line * 2, e)
    return c.astype(np.float32), h.astype(np.float32)


def moon(r):
    t = {}
    c, h = hull(r, '#8D95A3', 4, 2); dots = (np.hypot((U * 32) % 1 - 0.5, ((V * 16) % 1 - 0.5)) < 0.2); h = h + 0.15 * dots; t['step'] = P(c, h, r)
    c, h = hull(r, '#565F70', 2, 1); c = mix(c, flat('#58E1F0'), rect(-1, 2, 0.72, 0.80)); t['riser'] = P(c, h, r)
    c, h = seats(r, ['#DCE3EC', '#DCE3EC', '#3FA7C4', '#DCE3EC'], '#202838'); t['seat'] = P(c, h, r, n=1200, amt=0.3)
    c, h = hull(r, '#D3DAE3', 2, 1, 0.012); c, h = band(c, h, 0.0, 0.22, flat('#4A5364'), 0.4); hz = ((U * 8 + V * 1.2) % 1 < 0.5); c = mix(c, np.where(hz[..., None], flat('#F2B63C'), flat('#2B313D')), rect(-1, 2, 0.08, 0.17))
    c, h = band(c, h, 0.60, 0.70, flat('#5FE6F5'), 0.3); g = (U * 2) % 1; hp = rect(-1, 2, 0.28, 0.54) * ((g > 0.12) & (g < 0.5)); c = mix(c, flat('#3B475C'), hp); h = h - 0.2 * np.clip(blur(hp.astype(np.float32), 2), 0, 1); c, h = studs(c, h, 16, (0.78, 0.94), 0.02, 0.7); t['para'] = P(c, h, r, n=1300, amt=0.3)
    c, h = hull(r, '#A9B2C0', 3, 2); vent = ((V * 24) % 1 < 0.5) & (((U * 3) % 1 > 0.3) & ((U * 3) % 1 < 0.7)) & (V > 0.55) & (V < 0.92); h = np.where(vent, 0.2, h); c = np.where(vent[..., None], c * 0.6, c); t['wall'] = P(grime(c, 0.3), h, r)
    # glass cells of the dome: blue glass, bright frame
    gx, gy = np.abs((U * 2) % 1 - 0.5), np.abs((V * 2) % 1 - 0.5); fr = np.maximum(gx, gy) > 0.46; c = flat('#3E6FA8') * (0.7 + 0.5 * V + 0.12 * fbm(r, 60))[..., None]; gl = smooth(0.02, 0.0, np.abs((U * 2 - V * 1.0) % 1 - 0.4) - 0.05); c = mix(c, flat('#CFEBFF'), gl * 0.45); c = mix(c, flat('#DDE6EF'), fr.astype(np.float32)); t['roof'] = P(c, 0.4 + 0.3 * fr, r, n=900, amt=0.3)
    c = flat('#C9D1DB') * (0.95 + 0.04 * noise(r, 60, 6))[..., None]; h = 0.5 - 1.6 * np.abs(V - 0.5) ** 2; t['wood'] = P(c, h, r, along=0, n=700)
    c = flat('#E6EDF4') * (0.97 + 0.03 * noise(r, 60, 6))[..., None]; h = 0.5 - 1.6 * np.abs(V - 0.5) ** 2; c = mix(c, flat('#6BE9F7'), rect(-1, 2, 0.44, 0.56)); t['cap'] = P(c, h, r, along=0, n=700)
    c, h = hull(r, '#8D95A3', 2, 1); c = mix(c, flat('#67E8F6'), rect(-1, 2, 0.02, 0.11)); t['aisle'] = P(c, h, r)
    t['glow'] = flat('#9FF3FF') * (0.55 + 0.5 * np.exp(-((V - 0.5) / 0.3) ** 2))[..., None]
    return t


def volcano(r):
    t = {}
    c, h, k = rock(r, ['#3A3238', '#463C42', '#544850'], 40, 0.6); t['step'] = P(c * 1.1, h, r)
    c, h, k = rock(r, ['#2C262B', '#372F35', '#433A41'], 26); em = blur(k, 5) * 2.2; c = c + np.clip(em, 0, 1)[..., None] * hx('#E8561C') * 0.9; t['riser'] = P(c, h, r)
    c, h = bench(r, ['#4C3F42', '#5A4B4D'], '#1A1416', rug='#8E2F22', rug2='#E2A24A'); t['seat'] = P(c, h, r, n=1200, amt=0.3)
    # basalt columns with embers at the foot
    n = 9; e = np.cumsum(np.r_[0, r.uniform(0.7, 1.3, n)]); e /= e[-1]; idx = np.clip(np.searchsorted(e, U, side='right') - 1, 0, n - 1); f = (U - e[idx]) / (e[idx + 1] - e[idx])
    pal = np.array([hx(x) for x in ('#4B4149', '#5A4E57', '#3E363D')]); tone = np.where(f < 0.3, 1.18, np.where(f < 0.72, 0.98, 0.72)); c = pal[r.integers(0, 3, n)[idx]] * tone[..., None] * (1 + 0.06 * fbm(r, 9))[..., None]
    h = 0.5 * smooth(0.0, 0.08, np.minimum(f, 1 - f)); jt = np.abs((V * 2.3 + r.uniform(0, 1, n)[idx]) % 1 - 0.5) < 0.018; h = np.where(jt, h * 0.4, h); c = np.where(jt[..., None], c * 0.5, c)
    ember = (1 - smooth(0.0, 0.42, V)) * (1 - smooth(0.02, 0.22, np.minimum(f, 1 - f))) ; c = c + (ember * 1.0)[..., None] * hx('#FF6A1E') + ((1 - smooth(0, 0.16, V)) * 0.35)[..., None] * hx('#FF8A2E'); t['para'] = P(c, h, r, along=np.pi / 2, n=1500, amt=0.35)
    c, h, k = rock(r, ['#332B30', '#40363B', '#4F434A', '#5C4F56'], 52); c = c + np.clip(blur(k, 4) * 1.6, 0, 1)[..., None] * hx('#D6481A') * 0.6; t['wall'] = P(c, h, r)
    c = flat('#7C2D22'); c = mix(c, flat('#5A1F1A'), (((U * 4) % 1) < 0.5).astype(np.float32)); c = cloth(c, r, 0.18); z = np.abs((U * 8) % 1 - 0.5) * 0.2; c = mix(c, flat('#E0A04A'), (np.abs(V - 0.12 - z) < 0.025).astype(np.float32)); h = 0.4 + 0.1 * np.sin(2 * np.pi * U * 3); t['roof'] = P(c, h, r, along=np.pi / 2, n=900, amt=0.3, depth=0.5)
    c, h = planks(r, ['#3A2A26', '#46332D'], 1, 1, gap=0.18); t['wood'] = P(c, h, r, along=0)
    c = flat('#6A5B52') * (0.95 + 0.08 * fbm(r, 16))[..., None]; h = np.full((SH, SW), 0.45, np.float32) - 1.0 * np.abs(V - 0.5) ** 2; c, h = studs(c, h, 8, (0.5,), 0.10, 1.4); t['cap'] = P(c, h, r, along=0)
    c, h, k = rock(r, ['#554A50', '#62565C'], 44, 0.4); c = mix(c, c * 0.35, rect(-1, 2, 0, 0.10)); t['aisle'] = P(c, h, r)
    n1 = fbm(r, 26); c = mix(flat('#FF7A1E'), flat('#FFE27A'), smooth(0.0, 1.0, n1)); c = mix(c, flat('#8E2208'), smooth(0.3, 1.2, -n1)); t['glow'] = c
    return t


def desert(r):
    t = {}
    c, h = blocks(r, ['#D9BC84', '#CDAE75', '#E2C892'], 2, 3, 0.02, 0.05); t['step'] = P(c, h, r, ao=0.7)
    c, h = blocks(r, ['#B08E58', '#A3824E', '#BC9A64'], 1, 2, 0.05, 0.08); t['riser'] = P(grime(c, 0.4), h, r)
    c, h = bench(r, ['#D2B27A', '#C6A56B'], '#5B4323', rug='#1F7F8C', rug2='#F0D58C'); t['seat'] = P(c, h, r, n=1200, amt=0.3)
    c, h = blocks(r, ['#D6B77D', '#CAA96D', '#E0C48C'], 4, 4, 0.05, 0.08); c, h = band(c, h, 0.50, 0.84, frieze(0.50, 0.84, 6), 0.58); c, h = band(c, h, 0.84, 1.0, flat('#E5CB96') * (1 + 0.04 * fbm(r, 20))[..., None], 0.8); wear = smooth(1.1, 2.0, fbm(r, 9)); c = mix(c, flat('#CDAE75'), wear * 0.75)
    t['para'] = P(grime(c, 0.4, 0.2, (0.62, 0.5, 0.36)), h, r, n=1500, amt=0.35)
    c, h = blocks(r, ['#D0B075', '#C2A066', '#DBBE86'], 3, 3, 0.03, 0.06); t['wall'] = P(grime(c, 0.3, 0.3, (0.62, 0.5, 0.36)), h, r)
    c = stripes(['#EFE3C8', '#B5452C', '#EFE3C8', '#1E6F7C'], 2); c = cloth(c, r); h = 0.4 + 0.1 * np.sin(2 * np.pi * U * 3); t['roof'] = P(c, h, r, along=np.pi / 2, n=900, amt=0.3, depth=0.4)
    c = flat('#CDA766'); bnd = np.floor(U * 12).astype(int); pc = np.array([hx(x) for x in ('#D9BC84', '#1E7F86', '#D9BC84', '#B5452C', '#D9BC84', '#D9A032')])[bnd % 6]; c = pc * (1 + 0.05 * fbm(r, 12))[..., None]; h = 0.6 * np.sqrt(np.clip(1 - (2 * V - 1) ** 2, 0, 1)); t['wood'] = P(c, h, r, depth=0.8)
    f = (U * 12) % 1; c = np.where((f < 0.5)[..., None], flat('#1E7F86'), flat('#E4C27A')); c = np.where(((f > 0.5) & (np.floor(U * 12) % 2 == 0))[..., None], flat('#B5452C'), c); h = 0.3 + 0.4 * smooth(0.02, 0.12, np.minimum((f * 2) % 1, 1 - (f * 2) % 1)); c = np.where((V < 0.14)[..., None], flat('#E8D3A2'), c); t['cap'] = P(c, h, r, n=900, amt=0.25)
    c, h = blocks(r, ['#D9BC84', '#E2C892'], 1, 2, 0.02, 0.05); c = mix(c, c * 0.45, rect(-1, 2, 0, 0.10)); t['aisle'] = P(c, h, r)
    d = np.hypot(((U * 4) % 1 - 0.5) * 1.0, ((V * 2) % 1 - 0.45)); t['glow'] = flat('#FFC25A') * (0.35 + 0.95 * np.exp(-(d / 0.26) ** 2))[..., None]
    return t


def track(r):
    """the town stadium of the career (plan V3): a running track between the boards and the seats, weathered concrete, chairs in two worn colours.
    The track lies on the 'aisle' tile (plan: apron 'aisle'): one lane of 1 m per repeat with its white line at the foot; on the stairs the same line is the nosing"""
    t = {}
    c, h = slab(r, '#A8A69E', 2); c = grime(c, 0.3, 0.5); t['step'] = P(c, h, r)
    c, h = slab(r, '#7C7B76', 2); c = grime(c, 0.4); t['riser'] = P(c, h, r)
    c, h = seats(r, ['#2F7C8C', '#2F7C8C', '#D8CDB2', '#2A7080'], '#12303A'); t['seat'] = P(c, h, r, n=1200, amt=0.3)
    c, h = slab(r, '#CFC8B8', 2); c = c * (0.88 + 0.2 * V)[..., None]
    c, h = band(c, h, 0.50, 0.74, flat('#2F7C8C'), 0.52); c, h = band(c, h, 0.86, 1.0, flat('#E9E4D8'), 0.75)
    t['para'] = P(grime(c, 0.6, 0.24), h, r, n=1500, amt=0.35)
    c, h = blocks(r, ['#C9C0AC', '#C2B8A2', '#D0C8B6'], rows=4, n=6, tone=0.06, jitter=0.1); t['wall'] = P(grime(c, 0.4), h, r)
    f = (U * 10) % 1; h = 0.4 + 0.4 * smooth(0.3, 0.42, f) * (1 - smooth(0.8, 0.92, f)); c = flat('#C6D3D6') * (0.95 + 0.05 * fbm(r, 40))[..., None]
    c = mix(c, flat('#A87F62'), smooth(1.2, 2.4, fbm(r, 26, 0.5)) * 0.35); c = np.where((np.abs(V - 0.02) < 0.02)[..., None], c * 0.7, c); t['roof'] = P(c, h, r, along=np.pi / 2, depth=0.6)
    c = flat('#DCDFDC') * (0.95 + 0.05 * noise(r, 60, 6))[..., None]; h = 0.5 - 0.5 * np.abs(V - 0.5) ** 2 * 4; t['wood'] = P(c, h, r, along=0, depth=0.7, n=900)
    c = flat('#EFEBE0') * (0.96 + 0.04 * noise(r, 60, 6))[..., None]; h = 0.5 - 0.5 * np.abs(V - 0.5) ** 2 * 4; t['cap'] = P(c, h, r, along=0, depth=0.6, n=700)
    # the track: fine rubber grain, a little paler where the feet go, one white line a lane (5 cm of the metre)
    c = flat('#B4553C') * (1 + 0.05 * noise(r, 2.2) + 0.05 * fbm(r, 60, 3))[..., None]; c = c * (0.94 + 0.10 * np.exp(-((V - 0.52) / 0.24) ** 2))[..., None]
    ln = rect(-1, 2, 0.0, 0.06); wear = 0.86 + 0.14 * smooth(-1.6, 0.4, fbm(r, 18, 2)); c = mix(c, flat('#EFE9DC'), ln * wear)
    h = 0.45 + 0.05 * noise(r, 1.6); t['aisle'] = P(c, h, r, along=0, depth=0.45, n=700, amt=0.22)
    gx, gy = np.abs((U * 8) % 1 - 0.5), np.abs((V * 4) % 1 - 0.5); cell = np.clip(1.25 - 2.2 * np.maximum(gx, gy * 1.0) ** 1.6 * 2, 0, 1)
    t['glow'] = flat('#FFF1CC') * (0.35 + 0.75 * cell)[..., None]
    return t


GROUNDS = dict(grass=grass, dirt=dirt, beach=beach, moon=moon, ice=ice, volcano=volcano, palace=palace, desert=desert, track=track)


def sheet(pid):
    r = rng(sum(ord(c) * (i + 3) for i, c in enumerate(pid)))
    t = GROUNDS[pid](r)
    t['banA'], t['banB'] = ban_mask(0, r), ban_mask(1, r)
    out = Image.new('RGB', (W * 2, H * 6))
    for i, k in enumerate(TILES):
        im = Image.fromarray((np.clip(t[k], 0, 1) * 255).astype(np.uint8)).resize((W, H), Image.LANCZOS)
        out.paste(im, ((i % 2) * W, (i // 2) * H))
    return out


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    sheet_out = sys.argv[sys.argv.index('--sheet') + 1] if '--sheet' in sys.argv else None
    if sheet_out in args:
        args.remove(sheet_out)
    ids = args or list(GROUNDS)
    os.makedirs(OUT, exist_ok=True)
    ims = []
    for pid in ids:
        im = sheet(pid)
        p = os.path.join(OUT, pid + '.webp')
        im.save(p + '.tmp', 'WEBP', quality=84, method=6)      # a new file, then renamed over: copies of the game share these files by hard link
        os.replace(p + '.tmp', p)
        print(pid, os.path.getsize(p))
        ims.append(im)
    if sheet_out:
        S = Image.new('RGB', (512 * len(ims), 768))
        for i, im in enumerate(ims):
            S.paste(im, (i * 512, 0))
        S.save(sheet_out)
