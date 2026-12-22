#!/usr/bin/env python3
"""prep_views.py — 소환물의 세 면 시트(앞 · 왼 · 뒤)를 다면 3D 입력 네 장으로: 덩이 찾기 → 어두운 곳 밝히기(색 유지) → 같은 배율의 정사각 판 → 오른 면 = 왼 면 거울.
    python3 -I prep_views.py <sheet.png> <outDir> <prefix> --order left,front,back [--knee .5 --floor .24] [--size 1280]"""
import argparse, numpy as np
from PIL import Image, ImageDraw, ImageFilter
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('out'); ap.add_argument('pre')
ap.add_argument('--order', default='left,front,back'); ap.add_argument('--knee', type=float, default=.5); ap.add_argument('--floor', type=float, default=.24)
ap.add_argument('--size', type=int, default=1280); ap.add_argument('--thr', type=float, default=.07); ap.add_argument('--nomirror', action='store_true')
a = ap.parse_args()
im = np.asarray(Image.open(a.src).convert('RGB')).astype(np.float32) / 255
H, W, _ = im.shape
bg = np.median(np.concatenate([im[:20].reshape(-1, 3), im[-20:].reshape(-1, 3), im[:, :20].reshape(-1, 3), im[:, -20:].reshape(-1, 3)]), 0)
mask = np.abs(im - bg).max(2) > a.thr
MI = Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(7))
ImageDraw.floodfill(MI, (0, 0), 128); mask = np.asarray(MI) != 128                      # 바깥 바탕만 빼고 (안의 구멍은 채움)
LI = Image.fromarray((mask * 255).astype(np.uint8)).resize((W // 4, H // 4), Image.NEAREST); L = np.asarray(LI).astype(int); found = []; tag = 1
while (L == 255).any() and tag < 200:                                                   # 덩이 번호 매기기 (1/4 크기에서)
    y, x = np.argwhere(L == 255)[0]; J = Image.fromarray(L.astype(np.int32), 'I'); ImageDraw.floodfill(J, (int(x), int(y)), 1000 + tag); L = np.asarray(J).astype(int).copy()
    found.append((int((L == 1000 + tag).sum()), 1000 + tag)); tag += 1
keep = [t for _, t in sorted(found, reverse=True)[:3]]; lab = np.zeros((H, W), int); box = {}
for t in keep:
    m = np.asarray(Image.fromarray(((L == t) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).resize((W, H), Image.NEAREST)) > 0
    lab[m & mask] = t; yy, xx = np.where(lab == t); box[t] = (slice(int(yy.min()), int(yy.max()) + 1), slice(int(xx.min()), int(xx.max()) + 1))
names = a.order.split(',')
# 차례: 위 → 아래, 같은 줄이면 왼 → 오른
rows = sorted(keep, key=lambda k: (round((box[k][0].start + box[k][0].stop) / 2 / H * 2.2), box[k][1].start))
print('bg', bg.round(3), 'blobs', [(names[i], box[k][1].start, box[k][0].start, box[k][1].stop - box[k][1].start, box[k][0].stop - box[k][0].start) for i, k in enumerate(rows)])
v = im.max(2); k = a.knee; f = a.floor
nv = np.where(v < k, f + (k - f) * (v / k) ** 1.15, v)          # V 0..knee → floor..knee (단조)
gain = nv / np.maximum(v, .02); lo = np.clip((k - v) / k, 0, 1)
lift = np.clip(im * gain[..., None], 0, 1)
big = max(max(s.stop - s.start for s in box[k]) for k in rows); S = round(big * 1.10)
soft = np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1))).astype(np.float32)[..., None] / 255
out = {}
for i, kk in enumerate(rows):
    b = box[kk]; w = b[1].stop - b[1].start; h = b[0].stop - b[0].start
    m = np.asarray(Image.fromarray(((lab == kk) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1))).astype(np.float32)[..., None] / 255
    crop = lift[b] * m[b] + bg * (1 - m[b])
    cv = np.ones((S, S, 3), np.float32) * bg; x = (S - w) // 2; y = (S - h) // 2 if names[i] else 0
    cv[y:y + h, x:x + w] = crop; out[names[i]] = cv
if not a.nomirror: out['right'] = out['left'][:, ::-1]
for nm, cv in out.items():
    Image.fromarray((cv * 255 + .5).astype(np.uint8)).resize((a.size, a.size), Image.LANCZOS).save(f'{a.out}/{a.pre}_{nm}.png')
for nm in out:
    m = np.abs(out[nm] - bg).max(2) > .05; vv = out[nm].max(2)[m]; print(nm, 'V<.2 %.3f  V med %.3f' % ((vv < .2).mean(), np.median(vv)))
