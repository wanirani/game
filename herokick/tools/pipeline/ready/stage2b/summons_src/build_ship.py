#!/usr/bin/env python3
"""build_ship.py — turtle_ship: Tripo 메시를 선체 · 용머리로 가르고 노 10 · 깃발 · 쇠못 · 물보라 띠를 더한다.
    /opt/hk-venv/bin/python -I build_ship.py <tripo.glb> <out.glb> <작업 폴더>"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import bpy
from mathutils.bvhtree import BVHTree
from mathutils import Vector
import rawglb, meshlib as ml, smesh
src, out, tmp = sys.argv[1:4]
d = rawglb.load(src); T = lambda A: np.stack([-A[:, 2], A[:, 1], A[:, 0]], 1); X = T(d['P']); X[:, 1] -= X[:, 1].min(); X *= 7; X[:, 2] -= (X[:, 2].min() + X[:, 2].max()) / 2; F = d['F']
s = ml.simplify(X, d['UV'], F, .92, lambda v: np.where((v[:, 2] > 2.2) & (np.abs(v[:, 0]) < .6) & (v[:, 1] > .9), .55, 0), T(d['N'])); print('simplified', len(F), '->', len(s['P']))
im = d['im']; TS = im.size[0]; med = np.asarray(im.filter(ImageFilter.MedianFilter(7)).filter(ImageFilter.GaussianBlur(1.5))).astype(float) / 255
def tex(uv): return med[np.clip((uv[:, 1] * TS).astype(int), 0, TS - 1), np.clip((uv[:, 0] * TS).astype(int), 0, TS - 1)]
def hsv(c):
    mx = c.max(1); mn = c.min(1); df = np.maximum(mx - mn, 1e-6); r, g, b = c.T; h = np.where(mx == r, ((g - b) / df) % 6, np.where(mx == g, (b - r) / df + 2, (r - g) / df + 4)) * 60; return h, df / np.maximum(mx, 1e-6), mx

# 1) 용머리: 목 앞은 자리로, 목 뒤와 뿔은 금색으로
def cls_dragon(uv, p):
    h, sa, v = hsv(tex(uv)); gold = (h > 27) & (h < 60) & (sa > .42); x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
    return ((z > 2.70) | (gold & (x < .60) & (z > 2.12) & (y > .80))).astype(int)
s, lab = ml.color_split(s, cls_dragon, 2, .03); lab = ml.smooth_labels(s['P'], lab.copy(), 3); lab = ml.drop_islands(s['P'], lab, 0, .02)
sel = np.nonzero(lab == 1)[0]; c = ml.comps(s['P'][sel]); a = np.array([np.linalg.norm(np.cross(*(s['P'][sel][c == k][:, i] - s['P'][sel][c == k][:, 0] for i in (1, 2))), axis=1).sum() / 2 for k in range(c.max() + 1)]); main = [k for k in range(len(a)) if a[k] > .02 and s['P'][sel][c == k][..., 2].max() > 2.3]
is_head = np.zeros(len(s['P']), bool); is_head[sel[np.isin(c, main)]] = True; head, hull = ml.sub(s, is_head), ml.sub(s, ~is_head); print('head', len(head['P']), 'hull', len(hull['P']), 'pieces', [round(float(a[k]), 3) for k in main])
def open_loops(q):
    w = ml.ids(q['P']); E = {}
    for t in w:
        for i in range(3): e = (t[i], t[(i + 1) % 3]); E[e] = E.get(e, 0) + 1
    nxt = {}
    for t in range(len(w)):
        for i in range(3):
            j = (i + 1) % 3; e = (w[t][i], w[t][j])
            if (e[1], e[0]) not in E: nxt.setdefault(e[1], []).append((e[0], (q['P'][t][j], q['U'][t][j], q['N'][t][j], q['P'][t][i], q['U'][t][i], q['N'][t][i])))
    out = []
    while nxt:
        k0 = next(iter(nxt)); k = k0; L = []
        while k in nxt:
            to, seg = nxt[k].pop(); 
            if not nxt[k]: del nxt[k]
            L.append(seg); k = to
            if k == k0: break
        if len(L) > 2: out.append(L)
    return out
for L in open_loops(head): c0 = np.mean([x[0] for x in L], 0); head = ml.cat(head, ml.plug(L, [(c0 + [0, 0, -.03], .55), (c0 + [0, 0, -.05], 0)], 'x', 8))
for L in open_loops(hull): c0 = np.mean([x[0] for x in L], 0); hull = ml.cat(hull, ml.flat_cap(L, [0, .2, 1], 'x'))
head['M'][:] = 'ship'; hull['M'][:] = 'ship'
def cls_mouth(uv, p):
    h, sa, v = hsv(tex(uv)); return ((h < 27) & (sa > .62) & (v > .30) & (np.abs(p[:, 0]) < .36) & (p[:, 2] > 2.70) & (p[:, 2] < 3.30) & (p[:, 1] > 1.18) & (p[:, 1] < 1.76)).astype(int)
head, lab = ml.color_split(head, cls_mouth, 2, .03); lab = ml.drop_islands(head['P'], ml.smooth_labels(head['P'], lab.copy(), 2), 1, .004)
_n = np.cross(head['P'][:, 1] - head['P'][:, 0], head['P'][:, 2] - head['P'][:, 0]); _n /= np.maximum(np.linalg.norm(_n, axis=1, keepdims=True), 1e-9); _c = head['P'].mean(1)      # 턱 바깥으로 삐져나온 불빛은 뺀다: 옆 · 아래를 보는 면 (검수 SUM-2)
lab[((_n[:, 0] * np.sign(_c[:, 0]) > .30) & (np.abs(_c[:, 0]) > .12)) | ((_n[:, 1] < -.35) & (_c[:, 1] < 1.26))] = 0
_g = np.nonzero(lab == 1)[0]; _k = ml.comps(head['P'][_g]); _a = np.linalg.norm(np.cross(head['P'][_g][:, 1] - head['P'][_g][:, 0], head['P'][_g][:, 2] - head['P'][_g][:, 0]), axis=1); lab[_g[_k != np.argmax(np.bincount(_k, weights=_a))]] = 0      # 가장 큰 덩이 = 입속만 남긴다 (목 앞의 조각은 입이 아니다)
head['M'] = np.array(['ship', 'glow'], object)[lab]; print('mouth tris', int(lab.sum()))

# 2) 크기: 길이 7 · 너비 2.6 · 높이 2.4. 용머리는 너비를 덜 줄인다
SX, SY, HX = 2.6 / 3.33, 2.4 / 2.519, .90
def scale(q, k):
    k = np.array(k); q['P'] = q['P'] * k; n = q['N'] / k; q['N'] = n / np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-9); return q
hull = scale(hull, [SX, SY, 1]); head = scale(head, [HX, SY, 1]); HP = np.array([0, 1.12, 2.46])
V = hull['P'].reshape(-1, 3); bv = BVHTree.FromPolygons([tuple(v) for v in V], [(3 * i, 3 * i + 1, 3 * i + 2) for i in range(len(hull['P']))])
def ray(o, dr): r = bv.ray_cast(Vector(o), Vector(dr)); return (np.array(r[0]), np.array(r[1]), r[2]) if r[0] is not None else None
def uv_at(hit):
    p, _, t = hit; a, b, c_ = hull['P'][t]; A = np.linalg.lstsq(np.stack([a - c_, b - c_], 1), p - c_, rcond=None)[0]; return hull['U'][t][0] * A[0] + hull['U'][t][1] * A[1] + hull['U'][t][2] * (1 - A.sum())

# 3) 더할 부품의 색 견본: 그림의 빈 자리 (2048 기준 x, y, w, h)
im2 = im.copy(); D = ImageDraw.Draw(im2); R = {'spike': (600, 704, 80, 248), 'oar': (1212, 468, 260, 48), 'blade': (1212, 520, 124, 52), 'pole': (1344, 520, 128, 52), 'flag': (632, 588, 128, 108)}
def lerp(c0, c1, t): return tuple(int(round(a + (b - a) * t)) for a, b in zip(c0, c1))
x, y, w, h = R['spike']
for i in range(h): t = i / (h - 1); D.line((x, y + i, x + w, y + i), fill=lerp((236, 240, 244), (92, 108, 128), t ** .8))
x, y, w, h = R['oar']
for i in range(h): D.line((x, y + i, x + w, y + i), fill=lerp((214, 62, 44), (140, 32, 30), i / h))
x, y, w, h = R['blade']
for i in range(w): D.line((x + i, y, x + i, y + h), fill=(238, 214, 150) if i > w * .80 else lerp((186, 44, 36), (224, 70, 48), i / w))
x, y, w, h = R['pole']
for i in range(h): D.line((x, y + i, x + w, y + i), fill=lerp((206, 158, 74), (128, 82, 38), i / h))
x, y, w, h = R['flag']
for i in range(w): D.line((x + i, y, x + i, y + h), fill=lerp((214, 40, 40), (168, 24, 30), .5 + .5 * np.sin(i / w * 9)))
D.rectangle((x, y, x + w - 1, y + 7), fill=(226, 176, 78)); D.rectangle((x, y + h - 8, x + w - 1, y + h - 1), fill=(226, 176, 78)); D.rectangle((x + w - 8, y, x + w - 1, y + h - 1), fill=(226, 176, 78))
im2.save(tmp + '/t_paint.png')
def U(k, u, v): x, y, w, h = R[k]; return ((x + 5 + u * (w - 10)) / TS, (y + 4 + v * (h - 8)) / TS)

# 4) 쇠못: 육각 판의 한가운데 (금색 이음매에서 가장 먼 자리)
gx = np.arange(-1.14, 1.15, .03); gz = np.arange(-2.5, 2.25, .03); B = np.zeros((len(gz), len(gx)), np.uint8); H = {}
for i, z in enumerate(gz):
    for j, xx in enumerate(gx):
        r = ray((xx, 4, z), (0, -1, 0))
        if r is None or r[1][1] < .15: continue
        u = uv_at(r); cc = tex(u[None])[0]
        if cc[2] > cc[0] * 1.12 and cc[2] > .30: B[i, j] = 1; H[i, j] = r
dist = np.zeros(B.shape); cur = B.astype(bool); k = 0
while cur.any():
    dist += cur; p_ = np.pad(cur, 1); cur = cur & p_[:-2, 1:-1] & p_[2:, 1:-1] & p_[1:-1, :-2] & p_[1:-1, 2:]
dist = np.asarray(Image.fromarray((dist * 20).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6))).astype(float); cand = sorted(((dist[i, j], i, j) for (i, j) in H if dist[i, j] > 38), reverse=True); pick = []
for v, i, j in cand:
    p = H[i, j][0]
    if all(np.linalg.norm(p - q[0]) > .30 for q in pick): pick.append(H[i, j])
print('spikes', len(pick))
rock = smesh.Part('rock', [0, .35, 0]); hp = smesh.Part('hull', parent='rock')          # rock = 물결에 흔들리는 전부(물보라 띠만 빼고)
def addsoup(part, q):
    for t in range(len(q['P'])): part.tri(*q['P'][t], *q['U'][t], mat=q['M'][t], n=q['N'][t])
addsoup(hp, hull)
for p, n, _ in pick:
    n = n / np.linalg.norm(n); a = np.cross(n, [0, 0, 1.0]); a /= np.linalg.norm(a); b = np.cross(n, a); h_ = .25; r_ = .076; ring = [p - n * .015 + (a * np.cos(t) + b * np.sin(t)) * r_ for t in np.arange(5) * 2 * np.pi / 5]; tip = p + n * h_
    for i in range(5):
        q, w_ = ring[i], ring[(i + 1) % 5]; tri = (q, w_, tip) if np.cross(w_ - q, tip - q) @ (q - p) > 0 else (w_, q, tip); hp.tri(*tri, U('spike', .2, 1), U('spike', .8, 1), U('spike', .5, 0), mat='ship', smooth=20)
def tube(part, P0, P1, r0, r1, n, key, cap=True, smooth=70):
    P0, P1 = np.array(P0, float), np.array(P1, float); ax = P1 - P0; ax /= np.linalg.norm(ax); a = np.cross(ax, [0, 1, 0] if abs(ax[1]) < .9 else [1, 0, 0]); a /= np.linalg.norm(a); b = np.cross(ax, a); ang = np.arange(n) * 2 * np.pi / n
    A = [P0 + (a * np.cos(t) + b * np.sin(t)) * r0 for t in ang]; Bq = [P1 + (a * np.cos(t) + b * np.sin(t)) * r1 for t in ang]
    for i in range(n):
        j = (i + 1) % n; f = [A[i], A[j], Bq[j], Bq[i]]; v0, v1 = abs((i / n) * 2 - 1), abs(((i + 1) / n) * 2 - 1); uv = [U(key, 0, v0), U(key, 0, v1), U(key, 1, v1), U(key, 1, v0)]
        if np.cross(f[1] - f[0], f[2] - f[0]) @ (f[0] - P0) < 0: f = f[::-1]; uv = uv[::-1]
        part.quad(*f, *uv, mat='ship', smooth=smooth)
        if cap: t = (Bq[i], Bq[j], P1); t = t if np.cross(t[1] - t[0], t[2] - t[0]) @ ax > 0 else t[::-1]; part.tri(*t, *[U(key, .95, .3)] * 3, mat='ship')

# 5) 깃대 · 깃발 (뒤로 나부낀다)
top = ray((0, 4, -3.05), (0, -1, 0)); base = top[0] if top else np.array([0, 1.6, -3.05]); FP = np.array([0, base[1] - .05, base[2]]); FH = 3.45
tube(hp, FP, [0, FH, base[2] - .10], .055, .040, 6, 'pole'); flag = smesh.Part('flag', [0, (FH + FH - .86) / 2, base[2] - .085], 'rock'); n = 7; W, HH = 1.35, .86
wv = lambda t: np.array([.11 * np.sin(t * 6.3) * t ** .6, -.10 * t * t, 0]); L_ = [np.array([0, FH - .04, base[2] - .10 - .02]) + wv(i / n) + [0, -.06 * i / n, -W * i / n] for i in range(n + 1)]; Lb = [p - [0, HH * (1 - .16 * i / n), 0] for i, p in enumerate(L_)]
for i in range(n):
    f = [L_[i], L_[i + 1], Lb[i + 1], Lb[i]]; uv = [U('flag', i / n, 0), U('flag', (i + 1) / n, 0), U('flag', (i + 1) / n, 1), U('flag', i / n, 1)]
    for g, v in ((f, uv), (f[::-1], uv[::-1])): off = np.cross(g[1] - g[0], g[2] - g[0]); off = off / np.linalg.norm(off) * .004; flag.quad(*[q + off for q in g], *v, mat='ship', smooth=60)

# 6) 노: 한쪽 다섯, 젓는 축은 노마다 따로
OZ = [1.47, .77, .07, -.61, -1.31]; OY = .70 * SY; parts = [hp]; lock = []
for z in OZ: r = ray((4, OY, z), (-1, 0, 0)); lock.append(r[0][0] - .03)
mx = float(np.mean(lock)); LEN, DROP = 1.42, np.radians(26)
def oar(part, o, sg):
    dr = np.array([sg * np.cos(DROP), -np.sin(DROP), 0]); o = np.asarray(o, float); tube(part, o - dr * .10, o + dr * (LEN - .44), .056, .044, 6, 'oar', cap=False)
    up = np.array([sg * np.sin(DROP), np.cos(DROP), 0]); zz = np.array([0, 0, 1.0]); st = [(LEN - .50, .048, .042), (LEN - .36, .145, .030), (LEN, .170, .022)]
    for i in range(2):
        (a0, w0, h0), (a1, w1, h1) = st[i], st[i + 1]; q = lambda a, w, h, sz, su: o + dr * a + zz * w * sz + up * h * su; u0, u1 = i / 2 * .8, (i + 1) / 2 * (.8 if i == 0 else 1.0)
        for (s0, t0), (s1, t1) in (((-1, 1), (1, 1)), ((1, 1), (1, -1)), ((1, -1), (-1, -1)), ((-1, -1), (-1, 1))):
            f = [q(a0, w0, h0, s0, t0), q(a0, w0, h0, s1, t1), q(a1, w1, h1, s1, t1), q(a1, w1, h1, s0, t0)]; uv = [U('blade', u0, 0), U('blade', u0, 1), U('blade', u1, 1), U('blade', u1, 0)]; ctr = o + dr * (a0 + a1) / 2
            if np.cross(f[1] - f[0], f[2] - f[0]) @ (np.mean(f, 0) - ctr) < 0: f = f[::-1]; uv = uv[::-1]
            part.quad(*f, *uv, mat='ship', smooth=20)
    a, w_, h_ = st[2]; f = [o + dr * a + zz * w_ * sz + up * h_ * su for sz, su in ((-1, 1), (1, 1), (1, -1), (-1, -1))]; f = f if np.cross(f[1] - f[0], f[2] - f[0]) @ dr > 0 else f[::-1]; part.quad(*f, *[U('blade', .95, .5)] * 4, mat='ship', smooth=20)
for sd, sg in (('l', 1), ('r', -1)):
    parts.append(smesh.Part('oars_' + sd, [sg * mx, OY, 0], 'rock'))
    for i, z in enumerate(OZ):
        o = [sg * lock[i], OY, z]; q = smesh.Part(f'oar_{sd}{i + 1}', o, 'oars_' + sd, None if i == 0 else f'oar_{sd}1'); parts.append(q)
        if i == 0: oar(q, o, sg)

# 7) 물보라 띠: 선체 바닥 둘레
low = hull['P'].reshape(-1, 3); low = low[low[:, 1] < .42]; N_ = 44; ring = []
for k in range(N_):
    t = 2 * np.pi * k / N_; dr = np.array([np.sin(t) * .55, np.cos(t)]); dr /= np.linalg.norm(dr); m = (low[:, [0, 2]] @ dr).max(); ring.append((t, dr, m))
sup = np.array([[dr[0], dr[1], m] for _, dr, m in ring]); wake = smesh.Part('wake'); A = []
for k in range(N_):                                                    # 지지선 → 볼록 테두리의 점
    a1, b1, m1 = sup[k]; a2, b2, m2 = sup[(k + 1) % N_]; q = np.linalg.solve([[a1, b1], [a2, b2]], [m1, m2]) if abs(a1 * b2 - a2 * b1) > 1e-6 else np.array([a1, b1]) * m1; A.append(q)
A = np.array(A); A = np.array([(A[k - 1] + A[k] + A[(k + 1) % N_]) / 3 for k in range(N_)]); nr = A / np.linalg.norm(A * [1, .4], axis=1, keepdims=True) * [1, .4]; nr /= np.linalg.norm(nr, axis=1, keepdims=True)
lay = [(-.10, .15), (.10, .19), (.30, .07), (.0, .015)]; V_ = []; AL = (1, .85, .45, 0)      # AL = 투명도: 선체 쪽 1 → 바깥 가장자리 0 (검수 SUM-2)
for li, (o, yv) in enumerate(lay):
    row = []
    for k in range(N_):
        g = o if li < 3 else .62 + .07 * np.sin(k * 2.1) + .05 * np.sin(k * 5.3) + .22 * max(0, A[k][1] / 3)      # 들쭉날쭉한 별 모양 대신 부드러운 물결
        p = A[k] + nr[k] * g; row.append(np.array([p[0], yv, p[1]]))
    V_.append(row)
for li in range(3):
    for k in range(N_):
        j = (k + 1) % N_; f = [V_[li][k], V_[li][j], V_[li + 1][j], V_[li + 1][k]]; al = [AL[li], AL[li], AL[li + 1], AL[li + 1]]; up = np.cross(f[1] - f[0], f[2] - f[0])[1] > 0; wake.quad(*(f if up else f[::-1]), mat='foam', smooth=80, al=al if up else al[::-1])

# 8) 포문 속 불빛: 켜고 끄는 노드
ports = smesh.Part('ports', parent='rock'); PZ = [1.82, 1.125, .41, -.27, -.95, -1.68]; np_ = 0
for sg in (1, -1):
    for z in PZ:
        c_ = None
        for y_ in (1.075, 1.09, 1.12):
            r = ray((sg * 4, y_ * SY, z), (-sg, 0, 0)); g = [ray((sg * 4, y_ * SY, z + dz), (-sg, 0, 0)) for dz in (-.2, .2)]
            if r is not None and all(g): c_ = (r[0], np.array([sg, 0, -sg * (abs(g[1][0][0]) - abs(g[0][0][0])) / .4])); break
        if c_ is None: continue
        o, n_ = c_; n_ /= np.linalg.norm(n_); tz = np.cross([0, 1, 0], n_); o = o + n_ * .055; f = [o + tz * a * .088 + np.array([0, b * .088, 0]) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; f = f if np.cross(f[1] - f[0], f[2] - f[0]) @ n_ > 0 else f[::-1]; ports.quad(*f, mat='glow'); np_ += 1
dp = smesh.Part('head', HP, 'rock'); addsoup(dp, head); g_ = head['P'][head['M'] == 'glow'].reshape(-1, 3); mouth = smesh.Part('mouth', [0, float(np.median(g_[:, 1])), float(g_[:, 2].max()) + .05], 'head'); parts = [rock] + parts + [dp, mouth, flag, wake, ports]; print('ports', np_, 'lock x', [round(float(v), 2) for v in lock], 'flag base', base.round(2).tolist())
MATS = {'ship': {'tex': True, 'rough': .7}, 'glow': {'color': [1, .42, .10, 1], 'emissive': [1, .36, .06], 'rough': 1}, 'foam': {'color': [.52, .79, .91, .45], 'emissive': [.10, .16, .20], 'rough': 1, 'blend': True}}
print('TRIS', smesh.write_glb(out, parts, MATS, tmp + '/t_paint.png'), 'pivots', {p.name: p.pivot.round(3).tolist() for p in parts if p.name[:4] != 'oar_'})
