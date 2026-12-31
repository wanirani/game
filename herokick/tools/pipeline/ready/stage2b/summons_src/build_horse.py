#!/usr/bin/env python3
"""build_horse.py — war_horse: Tripo 메시 하나를 노드 12개(몸 · 머리 · 꼬리 · 다리 4 + 아랫다리 4)와 재질 3개(coat · gear · team)로.
    python3 -I build_horse.py <tripo.glb> <out.glb> <작업 폴더>"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import rawglb, meshlib as ml, smesh
src, out, tmp = sys.argv[1:4]; K = .97                                 # 어깨(기갑) 1.70 m
d = rawglb.load(src); T = lambda A: np.stack([-A[:, 2], A[:, 1], A[:, 0]], 1)
X = T(d['P']); X[:, 1] -= X[:, 1].min(); X *= 2.75; X[:, 0] -= (X[:, 0].min() + X[:, 0].max()) / 2; F = d['F']
cloth = lambda v: (np.abs(v[:, 0]) > .28) & (v[:, 2] > -.56) & (v[:, 2] < .40) & (v[:, 1] < 1.5) & (v[:, 1] > .7)
s = ml.simplify(X, d['UV'], F, .76, lambda v: np.where(cloth(v), .92, np.where((v[:, 2] > .8) & (v[:, 1] > 1.5), .9, np.where(v[:, 1] < .9, .45, 0))), T(d['N']))
print('simplified', len(F), '->', len(s['P']))

# 1) 노드로 자르기
nk = np.array([0, .798, .602]); nk /= np.linalg.norm(nk); dk = float(nk @ [0, 1.355, .93])
head, s = ml.cut(s, -nk, -dk, lambda p: p[..., 2].max() > 1.2, lambda c: c[:, 2] > .1)
tail, s = ml.cut(s, [0, 0, 1], -1.05, lambda p: p[..., 1].min() < .6 and p[..., 1].max() > 1.2)
LEG = {'fl': (1, .82, 'f'), 'fr': (-1, .82, 'f'), 'bl': (1, .86, 'b'), 'br': (-1, .86, 'b')}
PIV = {'f': (1.10, .47), 'b': (1.12, -.70)}                           # 어깨 · 엉덩이 (y, z)
KNEE = {'f': (np.array([0, .985, -.17]), np.array([.545, .43])), 'b': (np.array([0, .97, .24]), np.array([.60, -.955]))}   # 무릎 · 뒷무릎: 자르는 면의 방향 · (y, z)
legs = {}
for k, (sx, y, fb) in LEG.items():
    legs[k], s = ml.cut(s, [0, 1, 0], y, lambda p: p[..., 1].min() < .05 and p[..., 0].mean() * sx > 0, lambda c, sx=sx, fb=fb: (c[:, 0] * sx > -.02) & ((c[:, 2] > .1) if fb == 'f' else (c[:, 2] < -.1)) & (c[:, 1] < 1.0))
body = s
print('tris', {k: len(v['P']) for k, v in dict(body=body, head=head, tail=tail, **legs).items()})

# 2) 색 갈래: 그림의 색 + 부위
im = d['im']; TS = im.size[0]; med = np.asarray(im.filter(ImageFilter.MedianFilter(9)).filter(ImageFilter.GaussianBlur(2))).astype(float) / 255
def tex(uv): return med[np.clip((uv[:, 1] * TS).astype(int), 0, TS - 1), np.clip((uv[:, 0] * TS).astype(int), 0, TS - 1)]
def hsv(c):
    mx = c.max(1); mn = c.min(1); df = np.maximum(mx - mn, 1e-6); r, g, b = c.T; h = np.where(mx == r, ((g - b) / df) % 6, np.where(mx == g, (b - r) / df + 2, (r - g) / df + 4)) * 60; return h, df / np.maximum(mx, 1e-6), mx
COAT, GEAR, TEAM = 0, 1, 2
def inpoly(q, poly):
    x, y = q.T; o = np.zeros(len(q), bool); n = len(poly)
    for i in range(n):
        (x0, y0), (x1, y1) = poly[i], poly[(i + 1) % n]; c = (y0 > y) != (y1 > y); o ^= c & (x < (x1 - x0) * (y - y0) / ((y1 - y0) or 1e-9) + x0)
    return o
def cls_body(uv, p):
    c = tex(uv); h, sa, v = hsv(c); o = np.full(len(c), GEAR); x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; rb = c[:, 0] - c[:, 2]; gold = (sa > .42) & (h > 14) & (h < 60)
    taupe = (sa < .42) & ((h < 38) | (h > 330)) & (rb > .066); o[taupe & ((y < 1.08) & ((z < .30) | (x < .255)) | (x < .30) & (z > .30) & (y < 1.62))] = COAT
    o[(z < -.80) & (x < .205) & (y < 1.40) & ~gold & (rb > .02)] = COAT; o[(z < -.965) & (x < .085) & (y > 1.40) & ~gold] = COAT                                  # 꼬리 밑 엉덩이
    o[(z > .42) & (z < .66) & (p @ nk > dk - .05) & ~gold & (sa < .40)] = COAT                          # 목테 위로 나온 갈기 끝
    red = (c[:, 0] > 3.2 * c[:, 1]) & (c[:, 0] > .22); o[red & (z < .42) & (z > -.56)] = TEAM; return o
CORE = [(1.40, 1.72), (1.25, 1.775), (1.14, 1.845), (1.075, 1.915), (1.02, 1.885), (.945, 1.925), (.905, 2.03), (.885, 2.09), (.915, 2.155), (.985, 2.165), (1.05, 2.21), (1.12, 2.175), (1.20, 2.165), (1.33, 1.98)]   # 얼굴 가리개 (z, y): 눈구멍까지 통째로
def cls_head(uv, p):
    c = tex(uv); h, sa, v = hsv(c); o = np.full(len(c), COAT); front = (p[:, 2] > .86) & (p[:, 1] > 1.60)
    gold = (sa > .42) & (h > 14) & (h < 60); lea = (sa > .42) & ((h <= 24) | (h > 340)); o[(gold | lea) & front] = GEAR
    o[inpoly(p[:, [2, 1]], CORE)] = GEAR; return o
def label(q, cls, isl=(), passes=2):
    n0 = len(q['P']); q, lab = ml.color_split(q, cls, passes, .026); print('split', n0, '->', len(q['P'])); lab = ml.smooth_labels(q['P'], lab.copy(), 3)
    for k, a in isl: lab = ml.drop_islands(q['P'], lab, k, a)
    q['M'] = np.array(['coat', 'gear', 'team'], object)[lab]; return q
body = label(body, cls_body, ((TEAM, .012), (COAT, .02), (GEAR, .012))); head = label(head, cls_head, ((GEAR, .003), (COAT, .006)))
tail['M'][:] = 'coat'
for k in legs: legs[k]['M'][:] = 'coat'

# 3) 자른 구멍 막기 + 관절 마개
def big(q, n, dd): L = ml.loops(q, n, dd); assert L, 'no loop'; return L[0]
parts = {}
L = big(head, nk, dk); c = np.mean([x[0] for x in L], 0); NP = np.array([0, 1.50, .52]); head = ml.cat(head, ml.plug(L, [(c - nk * .10, .93), (c - nk * .20, .78), (c - nk * .27, 0)], 'coat'))
for L in ml.loops(body, nk, dk)[:1]: body = ml.cat(body, ml.flat_cap(L, nk, 'coat'))
L = big(tail, [0, 0, 1], -1.05); c = np.mean([x[0] for x in L], 0); TP = np.array([0, 1.53, -1.02]); tail = ml.cat(tail, ml.plug(L, [(c + [0, -.02, .05], .8), (c + [0, -.03, .09], 0)], 'coat'))
for L in ml.loops(body, [0, 0, 1], -1.05)[:1]: body = ml.cat(body, ml.flat_cap(L, [0, 0, -1], 'coat'))
kn = {}
for k, (sx, y, fb) in LEG.items():
    q = legs[k]; L = big(q, [0, 1, 0], y); c = np.mean([x[0] for x in L], 0); py, pz = PIV[fb]; px = c[0] + sx * .01; P0 = np.array([px, py, pz])
    f = lambda t: c + (P0 - c) * t
    q = ml.cat(q, ml.plug(L, [(f(.55), .98), (f(1), .88), (P0 + [0, .09, 0], .55), (P0 + [0, .13, 0], 0)], 'coat'))
    for L2 in [l for l in ml.loops(body, [0, 1, 0], y) if np.mean([x[0][0] for x in l]) * sx > 0 and (np.mean([x[0][2] for x in l]) > 0) == (fb == 'f')][:1]: body = ml.cat(body, ml.flat_cap(L2, [0, -1, 0], 'coat'))
    n, yz = KNEE[fb]; n = n / np.linalg.norm(n); dd = n[1] * yz[0] + n[2] * yz[1]
    low, up = ml.split_plane(q, n, dd); L = big(low, n, dd); ck = np.mean([x[0] for x in L], 0); r = np.mean([np.linalg.norm(x[0] - ck) for x in L])
    low = ml.cat(low, ml.plug(L, [(ck + n * r * .5, .87), (ck + n * r * .86, .5), (ck + n * r, 0)], 'coat'))
    L = big(up, n, dd); up = ml.cat(up, ml.plug(L, [(ck - n * r * .5, .87), (ck - n * r * .86, .5), (ck - n * r, 0)], 'coat'))
    parts['leg_' + k] = (up, P0, None); parts['shin_' + k] = (low, ck, 'leg_' + k); kn[k] = (ck.round(3).tolist(), round(float(r), 3))
vis = ml.hidden(body['P']); hid = vis < .02; print('vis hist', [int((vis < x).sum()) for x in (.001, .01, .02, .04, .08)]); print('body hidden', int(hid.sum()), 'of', len(hid)); body = ml.sub(body, ~hid)
print('knees', kn)
parts = {'body': (body, np.zeros(3), None), 'head': (head, NP, None), 'tail': (tail, TP, None), **parts}

# 4) 그림: 재질이 차지하는 텍셀만 다시 칠한다 (coat → 흰 회색 바탕, team → 밝은 무채색 천, gear 는 그대로)
mk = {m: Image.new('L', (TS, TS), 0) for m in ('coat', 'gear', 'team')}; hemz = Image.new('L', (TS, TS), 0); dr = {m: ImageDraw.Draw(v) for m, v in mk.items()}; dm = ImageDraw.Draw(hemz)
for n, (q, *_r) in parts.items():
    for t in range(len(q['P'])):
        uv = [tuple(x) for x in (q['U'][t] * TS)]; dr[q['M'][t]].polygon(uv, fill=255, outline=255); c = q['P'][t].mean(0)
        if n == 'body' and q['M'][t] == 'gear' and c[1] < .92 and abs(c[0]) > .30 and -.6 < c[2] < .40: dm.polygon(uv, fill=255, outline=255)
a = np.asarray(im).astype(float) / 255; g = {m: np.asarray(v.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(1.2))).astype(float)[..., None] / 255 for m, v in mk.items()}
core = {m: np.asarray(v).astype(float)[..., None] / 255 for m, v in mk.items()}
lum = (a @ [.35, .45, .2])[..., None]; r_ = a[..., :1]
med_l = float(np.median(lum[core['coat'][..., 0] > .5])); warm = np.array([1.012, 1.0, .985])
coat = np.clip(.74 * (lum / med_l) ** .92, .30, .95) * warm                      # 흰 회색: 가운데 0.80, 그늘과 갈기 결은 남는다
red = (a[..., 0] > 2.6 * a[..., 1])[..., None]; med_r = float(np.median(r_[(core['team'][..., 0] > .5) & red[..., 0]]))
clo = np.where(red, .80 * (r_ / med_r) ** 1.05, .97); clo = np.asarray(Image.fromarray((np.clip(clo, .3, .98)[..., 0] * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.8))).astype(float)[..., None] / 255 * np.ones(3)
o = a.copy(); hem = np.asarray(Image.fromarray(((a[..., 0] > 3.0 * a[..., 1]) & (a[..., 0] > .2)).astype(np.uint8) * 255).filter(ImageFilter.GaussianBlur(1.5))).astype(float)[..., None] / 255
hem = hem * (np.asarray(hemz.filter(ImageFilter.MaxFilter(3))).astype(float)[..., None] / 255); o = o * (1 - hem) + np.array([.60, .42, .20]) * np.clip(r_ / med_r, .5, 1.3) * hem;      # gear 에 남은 천의 빨강 → 금색 단
mt = np.clip(g['team'] - core['gear'], 0, 1); o = o * (1 - mt) + clo * mt; mc = np.clip(g['coat'] - core['gear'] - core['team'], 0, 1); o = o * (1 - mc) + coat * mc
Image.fromarray((np.clip(o, 0, 1) * 255).round().astype(np.uint8)).save(tmp + '/h_paint.png')
print('texels', {m: round(float((v > .5).mean()), 3) for m, v in core.items()}, 'coat med', round(med_l, 3), 'red med', round(med_r, 3))

# 5) GLB
ps = []
for n, (q, pv, par) in parts.items():
    p = smesh.Part(n, np.asarray(pv) * K, par)
    for t in range(len(q['P'])): p.tri(*(q['P'][t] * K), *q['U'][t], mat=q['M'][t], n=q['N'][t] / np.maximum(np.linalg.norm(q['N'][t], axis=1, keepdims=True), 1e-9))
    ps.append(p)
st = body['P'].reshape(-1, 3); st = st[(np.abs(st[:, 0]) < .10) & (st[:, 2] > -.20) & (st[:, 2] < .02)]; seat = smesh.Part('seat', np.array([0, float(np.median(np.sort(st[:, 1])[-6:])), -.09]) * K, 'body'); ps.append(seat)      # 빈 노드: 기수의 엉덩이 자리
MATS = {'coat': {'tex': True, 'rough': .8, 'color': [1, 1, 1, 1]}, 'gear': {'tex': True, 'rough': .55}, 'team': {'tex': True, 'rough': .9, 'color': [1, 1, 1, 1]}}
print('TRIS', smesh.write_glb(out, ps, MATS, tmp + '/h_paint.png'), 'pivots', {p.name: p.pivot.round(3).tolist() for p in ps})
