#!/usr/bin/env python3
"""crowd_pack.py - the rendered cells of crowd_figures.py -> the atlas of src/gfx/stage/crowd.js.

    /opt/hk-venv/bin/python tools/crowd/crowd_pack.py <work> [--preview <png>]
      -> assets/tex/crowd/fans.webp (one grey picture, planes skin | shirt over trim | dark) and src/gfx/stage/crowdatlas.js (places)

Cells: 7 bodies x 21 frames, then 4 views x 26 heads, then the lettered cloths. Every cell is cut to what is really drawn.
"""
import glob
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
W, H = 1536, 1024                # RGBA with mip maps = 8 MiB
LIFT, GAMMA = 0.40, 1.7
DENS = 108.0                     # of the renders
PAD = 3
QUALITY = 82
SIT_FLOOR, UP_FLOOR = 0.10, 0.40  # what the row in front hides anyway; crowd.js draws the legs on down to the floor
CLOTHS = ['끝까지 달려!', '승리는 우리 것', '필승', '이겨라!']


def resize(a, w, h):
    return np.stack([np.asarray(Image.fromarray(a[..., i].astype(np.float32), 'F').resize((w, h), Image.LANCZOS)) for i in range(a.shape[2])], 2)


def trim(a, box, floor=None):
    """cut to the drawn part; box = x0, x1, y0, y1 (metres)"""
    al = a[..., 5] > .04; ys = np.where(al.any(1))[0]; xs = np.where(al.any(0))[0]; h = a.shape[0]
    y0, y1, x0, x1 = ys[0], ys[-1] + 1, xs[0], xs[-1] + 1
    if floor is not None:
        y1 = min(y1, h - int(round((floor - box[2]) * DENS)))
    return a[y0:y1, x0:x1], [box[0] + x0 / DENS, box[0] + x1 / DENS, box[2] + (h - y1) / DENS, box[2] + (h - y0) / DENS]


def skyline(sizes):
    """places for (w, h) in W x H, or None"""
    sky = [(0, 0, W)]; out = [None] * len(sizes)
    for i in sorted(range(len(sizes)), key=lambda k: (-sizes[k][1], -sizes[k][0])):
        w, h = sizes[i]; best = None
        for k, (x, y, _) in enumerate(sky):
            if x + w > W:
                break
            yy = 0; r = x + w
            for (sx, sy, sw) in sky[k:]:
                if sx >= r:
                    break
                yy = max(yy, sy)
            waste = sum((yy - sy) * (min(sx + sw, r) - sx) for (sx, sy, sw) in sky[k:] if sx < r)
            if yy + h <= H and (best is None or (yy + h, waste) < best[0]):
                best = ((yy + h, waste), x, yy)
        if best is None:
            return None
        _, x, y = best; out[i] = (x, y); ns = []
        for (sx, sy, sw) in sky:
            if sx + sw <= x or sx >= x + w:
                ns.append((sx, sy, sw)); continue
            if sx < x:
                ns.append((sx, sy, x - sx))
            if sx + sw > x + w:
                ns.append((x + w, sy, sx + sw - x - w))
        ns.append((x, y + h, w)); ns.sort(); sky = []
        for q in ns:
            if sky and sky[-1][1] == q[1] and sky[-1][0] + sky[-1][2] == q[0]:
                sky[-1] = (sky[-1][0], q[1], sky[-1][2] + q[2])
            else:
                sky.append(q)
    return out


def blur(a, r=6):
    k = np.exp(-(np.arange(-r, r + 1) / 2.8) ** 2 / 2); k /= k.sum()
    for ax in (0, 1):
        a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, r), k, 'valid'), ax, a)
    return a


def planes(d):
    """premultiplied weights / light / alpha -> the four stored planes"""
    al = np.clip(d[..., 5:6], 0, 1); k = np.maximum(al, .02); L = np.clip(d[..., 4:5] / k, 0, 1.25)
    w = np.clip(d[..., :4] / k, 0, 1); w /= np.maximum(w.sum(2, keepdims=True), 1e-3)
    # a little local contrast: the picture is seen small
    m = al[..., 0]; g = L[..., 0]; b = blur(g * m) / np.maximum(blur(m), .05)
    L = np.clip(g + (g - b) * .55, 0, 1)[..., None]
    return w * al * (LIFT + (1 - LIFT) * L ** (1 / GAMMA))


def cloth(text, k):
    """a lettered cloth: letters = trim, cloth = shirt colour; 256 x 56"""
    w, h = 232, 50; f = ImageFont.truetype(os.path.join(ROOT, 'tools/stands/fonts', 'black-han-sans-korean-400-normal.woff2'), 40 if len(text) < 7 else 34)
    im = Image.new('L', (w * 4, h * 4), 0); g = ImageDraw.Draw(im); f4 = f.font_variant(size=f.size * 4); b = g.textbbox((0, 0), text, font=f4)
    g.text(((w * 4 - b[2] + b[0]) / 2 - b[0], (h * 4 - b[3] + b[1]) / 2 - b[1]), text, 255, font=f4)
    t = np.asarray(im.resize((w, h), Image.LANCZOS), float) / 255; y, x = np.mgrid[0:h, 0:w]
    light = .62 + .13 * np.sin(x * .085 + k * 2 + y * .03) + .06 * np.sin(x * .21 + y * .10 + k) - .10 * (y / h) ** 2
    edge = ((x > 1) & (x < w - 2) & (y > 1 + 1.6 * np.sin(x * .05 + k) ** 2) & (y < h - 2 - 1.6 * np.cos(x * .045) ** 2)).astype(float)
    frame = ((x < 5) | (x > w - 6) | (y < 6) | (y > h - 7)).astype(float) * .85; t = np.maximum(t, frame)
    d = np.zeros((h, w, 6)); d[..., 1] = (1 - t) * edge; d[..., 2] = t * edge; d[..., 4] = light * edge; d[..., 5] = edge
    return d


def main(argv):
    work = os.path.abspath(argv[0]); meta = json.load(open(os.path.join(work, 'meta.json'))); cells = os.path.join(work, 'cells'); nf = len(meta['frames']); nv = len(meta['views']); nh = len(meta['heads']) // nv
    src = []; nb = len(glob.glob(os.path.join(cells, 'b*_00.npy')))
    for b in range(nb):
        for f, fr in enumerate(meta['frames']):
            a, box = trim(np.load(os.path.join(cells, f'b{b}_{f:02d}.npy')), fr['box'], SIT_FLOOR if fr['name'].startswith('sit') or fr['name'] == 'rise' else UP_FLOOR); src.append((a, box, 'b'))
    for v in range(nv):
        for h in range(nh):
            a, box = trim(np.load(os.path.join(cells, f'h{h:02d}_{v}.npy')), meta['heads'][v * nh + h]['box']); src.append((a, box, 'h'))
    lit = np.concatenate([(a[..., 4] / np.maximum(a[..., 5], .02))[a[..., 5] > .9][::7] for a, _, _ in src]); top = np.percentile(lit, 98); print('light 98% =', round(float(top), 3))
    lo, hi, best = .5, 1.0, None
    def sizes(k):
        out = []
        for a, box, t in src:
            s = k if t == 'b' else min(1.0, k * 1.20); out.append((int(np.ceil(a.shape[1] * s)) + PAD, int(np.ceil(a.shape[0] * s)) + PAD))
        return out + [(232 + PAD, 50 + PAD)] * len(CLOTHS)
    for _ in range(9):
        k = (lo + hi) / 2; p = skyline(sizes(k))
        if p:
            best = (k, p); lo = k
        else:
            hi = k
    k, place = best; sz = sizes(k); print(f'scale {k:.3f} -> bodies {DENS * k:.0f} px/m, heads {DENS * min(1, k * 1.2):.0f} px/m, filled {sum(a * b for a, b in sz) / W / H:.0%}')
    out = np.zeros((H, W, 4)); C = []
    for i, ((x, y), (w, h)) in enumerate(zip(place, sz)):
        w -= PAD; h -= PAD
        if i < len(src):
            a, box, t = src[i]; a = a.copy(); a[..., 4] /= top; d = resize(a, w, h)
        else:
            d = cloth(CLOTHS[i - len(src)], i); box = [-1, 1, -.215, .215]
        out[y:y + h, x:x + w] = planes(d); C.append([x, y, w, h] + [round(v, 3) for v in box])
    grey = np.vstack([np.hstack([out[..., 0], out[..., 1]]), np.hstack([out[..., 2], out[..., 3]])]); im = Image.fromarray((np.clip(grey, 0, 1) * 255 + .5).astype(np.uint8), 'L')
    os.makedirs(os.path.join(ROOT, 'assets/tex/crowd'), exist_ok=True); fn = os.path.join(ROOT, 'assets/tex/crowd/fans.webp'); im.convert('RGB').save(fn, quality=QUALITY, method=6); print(fn, os.path.getsize(fn), 'bytes')
    np.save(os.path.join(work, 'atlas.npy'), out.astype(np.float32))
    F = [[*f['head'], f['roll'], f['behind'], *f['hand']] for f in meta['frames']]
    names = ', '.join(f"{f['name']}: {i}" for i, f in enumerate(meta['frames']))
    hn = ', '.join(f"{h['id']}: {i}" for i, h in enumerate(meta['heads'][:nh]))
    js = ['// src/gfx/stage/crowdatlas.js — written by tools/crowd/crowd_pack.py, do not edit. Places in assets/tex/crowd/fans.webp.',
          '// CELL = x, y, w, h (px, from the top left), then x0, x1, y0, y1 of the picture in metres (origin = floor under the seat; heads: the neck joint).',
          '// Order: bodies × frames, views × heads, lettered cloths. FRAME = head x, y, tilt (degrees), 1 = head behind the body picture, right hand x, y.',
          f'export const ATLAS = Object.freeze({{ w: {W}, h: {H}, lift: {LIFT}, gamma: {GAMMA}, bodies: {nb}, frames: {nf}, heads: {nh}, views: {nv}, cloths: {len(CLOTHS)} }});',
          f'export const FR = Object.freeze({{ {names} }});', f'export const HEAD = Object.freeze({{ {hn} }});',
          'export const FRAME = ' + json.dumps(F, separators=(',', ':')) + ';', 'export const CELL = ' + json.dumps([v for c in C for v in c], separators=(',', ':')) + ';', '']
    open(os.path.join(ROOT, 'src/gfx/stage/crowdatlas.js'), 'w').write('\n'.join(js))
    if '--preview' in argv:
        T = np.array([(.86, .62, .48), (.70, .07, .10), (.93, .92, .88), (.13, .10, .12)]) ** 2.2; s = out.sum(2, keepdims=True); base = out @ T / np.maximum(s, .02); L = np.clip((s - LIFT) / (1 - LIFT), 0, 1) ** GAMMA * 1.25
        a = np.clip((s - .22) / .12, 0, 1); bg = np.array((.38, .42, .47)) ** 2.2; Image.fromarray((np.clip(base * L * a + bg * (1 - a), 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(argv[argv.index('--preview') + 1])


if __name__ == '__main__':
    main(sys.argv[1:])
