#!/usr/bin/env python3
"""stage2b effects: chosen GIF -> prepared PNG frames -> img_finish.py flipbook (0 credits, repeatable).
Steps per frame: (1) black floor: values under FLOOR go to pure black, hue kept; (2) round fade: full inside r 0.88 of the half width, 0 at r 1.0
(the game turns every burst by a random angle, so a round fade never shows a straight cut); (3) grey: one channel for the tinted sheets;
optional bolt (px body, px rim), lift (gamma), sat;
(4) matte (earth_burst, imp_crack): alpha from the closed silhouette, so that rock is solid and keeps its ink lines (blend normal).
usage: build_flipbooks.py ASSETS_DIR [name ...]"""
import sys, os, glob, json, subprocess, tempfile, shutil
import numpy as np
from PIL import Image, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); HK = os.path.abspath(HERE + '/../../../../..')
RAW = HK + '/tools/pipeline/.work/inbox/stage2b/effects'      # the received GIFs (git ignores this folder; job ids are in effects.json)
CHOICE = json.load(open(HERE + '/choice.json'))

def frames(gif, tmp):
    subprocess.run(['nice', '-n', '19', 'convert', gif, '-coalesce', tmp + '/r_%04d.png'], check=True, stderr=subprocess.DEVNULL)
    return [np.asarray(Image.open(f).convert('RGB')).astype(np.float32) for f in sorted(glob.glob(tmp + '/r_*.png'))]

def disc_max(a, r):
    H, W = a.shape; p = np.pad(a, r, constant_values=0); out = np.zeros_like(a)
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            if dx * dx + dy * dy <= r * r: np.maximum(out, p[r + dy:r + dy + H, r + dx:r + dx + W], out=out)
    return out

def blur(a, r):
    return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255

def main():
    assets = os.path.abspath(sys.argv[1]); only = sys.argv[2:]
    for name, c in CHOICE.items():
        if only and name not in only: continue
        with tempfile.TemporaryDirectory(prefix='hkfx-') as t:
            fs = frames(RAW + '/' + c['gif'], t)
            if c.get('order'): fs = [np.zeros_like(fs[0]) if k < 0 else fs[k] if isinstance(k, int) else fs[int(k)] * (1 - k % 1) + fs[int(k) + 1] * (k % 1) for k in c['order']]   # cell order: raw frame numbers, k.5 = half way between two, -1 = black (review FX-1: bloom inside the hit stop)
            elif c.get('keep'): fs = fs[:c['keep'] - 1] + [np.zeros_like(fs[0])]   # cut the nearly black tail: 4x3 cells instead of 4x4
            N = fs[0].shape[0]; yy, xx = np.mgrid[0:N, 0:N] - (N - 1) / 2
            r = np.hypot(xx, yy) / (N / 2); r0, r1 = c.get('fade', [0.88, 1.0])
            m = np.clip((r1 - r) / (r1 - r0), 0, 1); m = m * m * (3 - 2 * m)
            out = t + '/' + name; os.makedirs(out)
            floor = c.get('floor', 12)
            for i, a in enumerate(fs):
                if c.get('median'):                                    # GIF dither noise costs bytes, not looks
                    a = np.asarray(Image.fromarray(a.astype(np.uint8)).filter(ImageFilter.MedianFilter(c['median']))).astype(np.float32)
                L = a.max(2, keepdims=True)
                b = a * np.clip((L - floor) / (255 - floor), 0, 1) * 255 / np.maximum(L, 1e-3)
                if c.get('bolt'):                                      # thunder: thicker yellow body + violet rim around the drawn bolts
                    r1_, r2_ = c['bolt']; q = b / 255; st = lambda v, x, y: (lambda u: u * u * (3 - 2 * u))(np.clip((v - x) / (y - x), 0, 1))
                    Y = st(np.minimum(q[..., 0], q[..., 1]), .35, .7); W = st(q.min(2), .6, .95)[..., None]
                    Yd = blur(disc_max(Y, r1_), .8)[..., None]; Vd = blur(disc_max(Y, r2_), 1.2)[..., None]
                    yc, vc = np.array([1, .9, .05]), np.array([.55, .30, 1.])
                    o = (vc * Vd * (1 - Yd) + yc * Yd) * (1 - W) + W
                    b = np.maximum(o, q * (1 - Yd)) * 255
                if c.get('lift') or c.get('sat'):                     # brighter mid tones, purer colour (green on green grass)
                    V = b.max(2, keepdims=True); mean = b.mean(2, keepdims=True)
                    b = np.clip(mean + (b - mean) * c.get('sat', 1), 0, 255)
                    b = b * (np.maximum(V, 1e-3) / 255) ** (c.get('lift', 1) - 1)
                    b = np.clip(b, 0, 255)
                if c.get('toward'):                                    # colour baked in: mid tones move towards a colour, white stays (flipbooks.json "tint" is only true / false)
                    col, k = np.array(c['toward'][0], np.float32) / 255, c['toward'][1]; V = b.max(2, keepdims=True)
                    b = b * (1 - k) + V * col * k
                if c.get('grey'): b = np.repeat(b.max(2, keepdims=True), 3, 2)
                if c.get('matte'):
                    g = b.max(2) / 255; R = 5
                    cl = 1 - disc_max(1 - disc_max(g, R), R)          # disc closing: ink lines inside a slab stay solid
                    al = blur(np.clip((cl - .04) * c['matte'], 0, 1), 1.2) * m; al = np.round(al * 15) / 15; b = np.where(al[..., None] < .02, 0, b)
                    Image.fromarray(np.dstack([np.clip(b, 0, 255), al * 255]).astype(np.uint8), 'RGBA').save('%s/f_%02d.png' % (out, i))
                else:
                    Image.fromarray(np.clip(b * m[..., None], 0, 255).astype(np.uint8)).save('%s/f_%02d.png' % (out, i))
            cmd = ['nice', '-n', '19', 'python3', HK + '/tools/pipeline/img_finish.py', 'flipbook', out, '--name', name, '--grid', '4x%d' % ((len(fs) + 3) // 4), '--frames', str(len(fs)), '--fps', str(c.get('fps', 25)), '--no-loop', '--assets', assets]
            if c.get('matte'): cmd.append('--no-additive')
            p = subprocess.run(cmd, capture_output=True, text=True); print(p.stdout.strip() or p.stderr.strip())
            if c.get('entry'):                                         # hand values that img_finish keeps on a later re-pack
                f = assets + '/tex/fx/flipbooks.json'; j = json.load(open(f, encoding='utf-8')); j['flipbooks'][name].update(c['entry'])
                open(f, 'w', encoding='utf-8').write(json.dumps(j, ensure_ascii=False, indent=1) + '\n')
main()
