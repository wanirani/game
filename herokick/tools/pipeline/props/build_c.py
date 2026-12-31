"""build_c.py — 손으로 만든 셋: 노 검 · 장성 · 피라미드 (그림은 재질 판 tex_*.png). 쓰는 법: /opt/hk-venv/bin/python -I build_c.py [oar|wall|pyramid ...]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from PIL import ImageDraw
RNG = np.random.default_rng(7)

def atlas(sheet, rows, W):
    """rows = [(이름, 원본 상자(px) 또는 그림, 높이 px)] → 위에서 아래로 쌓은 한 장과 자리 {이름: (x, y, w, h) 0..1}"""
    H = sum(h for _, _, h in rows); o = Image.new('RGB', (W, H)); R = {}; y = 0
    for n, b, h in rows: im = b if isinstance(b, Image.Image) else sheet.crop(b); o.paste(im.resize((W, h), Image.LANCZOS), (0, y)); R[n] = (0, (y + 1) / H, 1, (h - 2) / H); y += h
    return o, R

class B:
    """네모를 모으는 통 (uv 는 자리 (x, y, w, h) 안의 0..1)"""
    def __init__(s, R): s.R, s.P, s.U = R, [], []
    def q(s, a, b, c, d, r, uv=((0, 1), (1, 1), (1, 0), (0, 0)), out=None):
        """a b c d = 왼아래 · 오른아래 · 오른위 · 왼위 (밖에서 볼 때). out 을 주면 그쪽을 보게 뒤집는다"""
        x, y, w, h = s.R[r]; u = [(x + w * p, y + h * v) for p, v in uv]; p = [np.array(v, float) for v in (a, b, c, d)]
        n = np.cross(p[1] - p[0], p[2] - p[0]); n = n if np.linalg.norm(n) > 1e-9 else np.cross(p[2] - p[0], p[3] - p[0])
        i = ((0, 1, 2), (0, 2, 3)) if out is None or n @ np.asarray(out, float) >= 0 else ((2, 1, 0), (3, 2, 0))
        for t in i: s.P.append([p[k] for k in t]); s.U.append([u[k] for k in t])
    def box(s, lo, hi, r, uv, skip='', top=None):
        """uv(축, 가로 m, 세로 m) → (0..1, 0..1): 면마다 실제 자리로 그림을 정한다"""
        (x0, y0, z0), (x1, y1, z1) = lo, hi; F = {'+z': ((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)), '-z': ((x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)), '+x': ((x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)), '-x': ((x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)), '+y': ((x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)), '-y': ((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1))}
        N = {'x': 0, 'y': 1, 'z': 2}
        for k, f in F.items():
            if k in skip: continue
            n = np.zeros(3); n[N[k[1]]] = 1 if k[0] == '+' else -1; rr = top if top and k == '+y' else r; s.q(*f, rr, [uv(k, p) for p in f], n)
    def soup(s, deg=25): return tri_soup(s.P, s.U, 'body', deg)

def oar():
    sh = Image.open(f'{SRC}/tex_oar.png').convert('RGB'); at, R = atlas(sh, [('wood', (0, 30, 2048, 990), 320), ('grip', (0, 1036, 2048, 1524), 144), ('steel', (0, 1540, 2048, 2048), 96)], 832)
    bend = lambda y: -.34 * (np.clip(y, 0, 9) / 9) ** 2 + .10                              # 칼등 쪽으로 살짝 휜 노
    S = [(0.0, .20, .13, 'g'), (.05, .34, .25, 'g'), (1.0, .32, .24, 'g'), (2.0, .34, .25, 'g')]; b = B(R)
    def ring(y, w, t): A = np.linspace(0, 2 * np.pi, 9); return [np.array([t / 2 * np.sin(a), y, w / 2 * np.cos(a) + bend(y)]) for a in A]
    for (y0, w0, t0, _), (y1, w1, t1, _) in zip(S, S[1:]):
        r0, r1 = ring(y0, w0, t0), ring(y1, w1, t1)
        for i in range(8): v = lambda j: .5 - .46 * np.cos(np.pi * (j / 4 if j <= 4 else 2 - j / 4)); b.q(r0[i], r0[i + 1], r1[i + 1], r1[i], 'grip', [(y0 / 2, v(i)), (y0 / 2, v(i + 1)), (y1 / 2, v(i + 1)), (y1 / 2, v(i))])
    c0 = ring(0, .20, .13)
    for i in range(8): b.q(np.array([0, -.04, bend(0)]), c0[i + 1], c0[i], np.array([0, -.04, bend(0)]), 'steel', [(.45, .7)] * 4, (0, -1, 0))
    for y0, y1, w0, w1, t0, t1 in ((2.0, 2.02, .34, .52, .25, .40), (2.02, 2.20, .52, .52, .40, .40), (2.20, 2.24, .52, .44, .40, .30)):        # 쇠 고리(손막이)
        r0, r1 = ring(y0, w0, t0), ring(y1, w1, t1)
        for i in range(8): b.q(r0[i], r0[i + 1], r1[i + 1], r1[i], 'steel', [(i / 8 + .1, .5), (i / 8 + .2, .5), (i / 8 + .2, .1), (i / 8 + .1, .1)])
    g = b.soup(50)
    # 노 날: 등(-z) 둥글게, 볼록한 배, 은빛 날(+z). 넓이는 노처럼 끝으로 갈수록 넓다
    Y = [2.22, 2.7, 3.4, 4.2, 5.0, 5.8, 6.6, 7.3, 7.9, 8.35]; Wd = [.40, .42, .48, .58, .70, .79, .87, .93, .95, .95]; T = [.28, .27, .25, .24, .23, .22, .21, .20, .19, .17]; b = B(R); u = lambda y: abs(((y - 2.2) / 3.4) % 2 - 1) * .98 + .01
    def sec(y, w, t, tip=0.):
        z0 = bend(y) - .20 - .27 * float(np.clip((y - 2.2) / 2.2, 0, 1)) ** 1.5; ze = z0 + w * (1 - tip); bz = z0 + min(w * .70, w * (1 - tip) * .82)                  # 등선은 곧고 날 쪽이 넓어진다
        return [np.array(p, float) for p in ((0, y, z0), (t * .42, y, z0 + .05), (t / 2, y, z0 + (bz - z0) * .5), (t * .44, y, bz), (0, y, ze), (-t * .44, y, bz), (-t / 2, y, z0 + (bz - z0) * .5), (-t * .42, y, z0 + .05), (0, y, z0))]
    L = [(y, sec(y, w, t)) for y, w, t in zip(Y, Wd, T)] + [(8.62, sec(8.62, .95, .14, .12)), (8.82, sec(8.82, .95, .10, .32)), (8.94, sec(8.94, .95, .06, .60)), (9.0, sec(9.0, .95, .01, .93))]
    V = [.02, .08, .25, .46]
    for (y0, a), (y1, c) in zip(L, L[1:]):
        for i in range(8):
            if i in (3, 4):                                                                                  # 날
                v = (.30, .02) if i == 3 else (.02, .30); f = lambda y: np.clip((y - 2.2) / 6.8, 0, 1); b.q(a[i + 1], a[i], c[i], c[i + 1], 'steel', [(f(y0), v[1]), (f(y0), v[0]), (f(y1), v[0]), (f(y1), v[1])])
            else: k = [V[0], V[1], V[2], V[3], None, V[3], V[2], V[1], V[0]]; o = 0 if i < 3 else .5; b.q(a[i + 1], a[i], c[i], c[i + 1], 'wood', [(u(y0), o + k[i + 1]), (u(y0), o + k[i]), (u(y1), o + k[i]), (u(y1), o + k[i + 1])])
    s = ml.cat(g, b.soup(38)); vol = np.einsum('ij,ij->i', s['P'][:, 0], np.cross(s['P'][:, 1], s['P'][:, 2])).sum(); print('oar vol', round(vol / 6, 2))
    save('oar_sword', [part('body', s)], BODY, at, 768, 68)

def vol(s): return float(np.einsum('ij,ij->i', s['P'][:, 0], np.cross(s['P'][:, 1], s['P'][:, 2])).sum() / 6)

def lump(c, r, reg, R, n=7, h=.6):
    """울퉁불퉁한 덩이 (바닥에 놓인 흙 · 돌)"""
    A = np.linspace(0, 2 * np.pi, n + 1)[:-1] + RNG.uniform(0, 1); x, y, w, hh = R[reg]; c = np.array(c, float); r0 = [c + [r * k * np.sin(a), -.02, r * k * np.cos(a)] for a, k in zip(A, RNG.uniform(.85, 1.15, n))]; r1 = [c + [r * k * np.sin(a), r * h * q, r * k * np.cos(a)] for a, k, q in zip(A, RNG.uniform(.5, .8, n), RNG.uniform(.7, 1.1, n))]; t = c + [0, r * h * 1.25, 0]
    o = RNG.uniform(.1, .8, 2); uv = lambda p: (x + w * np.clip(o[0] + (p[0] - c[0]) * .12, .01, .99), y + hh * np.clip(o[1] * .6 + (p[1] - c[1] + p[2] - c[2]) * .4 + .2, .02, .98)); P = []
    for i in range(n): j = (i + 1) % n; P += [(r0[i], r0[j], r1[j]), (r0[i], r1[j], r1[i]), (r1[i], r1[j], t)]
    return tri_soup(P, [[uv(p) for p in q] for q in P], deg=20)

def wall():
    sh = Image.open(f'{SRC}/tex_wall.png').convert('RGB'); fl = Image.new('RGB', (1024, 96), (226, 170, 52)); d = ImageDraw.Draw(fl)
    for i in range(0, 1024, 4): k = .86 + .14 * np.sin(i / 1024 * np.pi * 5); d.rectangle((i, 0, i + 4, 96), fill=(int(230 * k), int(172 * k), int(52 * k)))
    d.rectangle((0, 0, 1024, 12), fill=(158, 36, 28)); d.rectangle((0, 84, 1024, 96), fill=(158, 36, 28)); d.rectangle((960, 0, 1024, 96), fill=(158, 36, 28))
    at, R = atlas(sh, [('brick', (0, 0, 2048, 1010), 400), ('stone', (0, 1016, 2048, 1296), 124), ('tile', (0, 1312, 2048, 1590), 124), ('wood', (0, 1612, 1010, 2040), 120), ('earth', (1036, 1612, 2040, 2040), 120), ('flag', fl, 40)], 832)
    bu = lambda k, p: (np.clip(((p[0] if k[1] != 'x' else p[2] + 1.0) + 3.6) / 7.2 % 1.0001, 0, 1), np.clip(1 - (p[1] - .4) / 3.55, 0, 1)); su = lambda k, p: (np.clip(((p[0] if k[1] != 'x' else p[2] + 1.0) + 3.6) / 7.2, 0, 1), np.clip(1 - (p[1] if k[1] != 'y' else p[2] + .8) / 1.05, .02, 1))
    cap = lambda k, p: (np.clip((p[0] + 3.6) / 7.2, 0, 1), .30 if p[2] > 0 else .12) if k[1] == 'y' else (np.clip((p[0] + p[2] + 3.6) / 7.2, 0, 1), .30 - .2 * (p[1] % .13) / .13)
    parts = []; W = 1.4
    for i in range(5):
        x0 = -3.5 + i * W; x1 = x0 + W; b = B(R); xm = (x0 + x1) / 2; tower = i == 4
        b.box((x0, -.05, -.78), (x1, .50, .78), 'stone', su, '-y')
        for sg in (1, -1):                                                                                  # 비탈진 벽돌 벽
            f = [(x0, .5, sg * .72), (x1, .5, sg * .72), (x1, 2.35, sg * .62), (x0, 2.35, sg * .62)]; b.q(*f, 'brick', [bu('+z', p) for p in f], (0, 0, sg))
        for x, sg in ((x0, -1), (x1, 1)): f = [(x, .5, -.72), (x, .5, .72), (x, 2.35, .62), (x, 2.35, -.62)]; b.q(*f, 'brick', [bu('+x', p) for p in f], (sg, 0, 0))
        b.box((x0, 2.35, -.72), (x1, 2.48, .72), 'stone', cap, '')
        if not tower:
            for sg in (1, -1):
                z0, z1 = sorted((sg * .44, sg * .68)); b.box((x0, 2.48, z0), (x1, 2.74, z1), 'brick', bu, '-y')
                b.box((xm - .42, 2.74, z0), (xm + .42, 3.10, z1), 'brick', bu, '-y+y'); b.box((xm - .46, 3.10, z0 - .04), (xm + .46, 3.20, z1 + .04), 'stone', cap, '')
        P = [part(f'seg_{i}', b.soup(20), (xm, 0, 0))]
        if tower:                                                                                          # 망루: 벽돌 몸 · 창 · 처마 · 녹색 기와지붕
            c = B(R); hw = .82; c.box((xm - hw, .0, -.92), (xm + hw, 3.34, .92), 'brick', bu, '-y+y'); c.box((xm - hw - .08, 2.50, -1.0), (xm + hw + .08, 2.64, 1.0), 'stone', cap, ''); c.box((xm - hw - .10, 3.34, -1.02), (xm + hw + .10, 3.48, 1.02), 'wood', lambda k, p: (.05 + .9 * ((p[0] - xm + 1) / 2 if k[1] == 'z' else (p[2] + 1.02) / 2.04), .3 + (p[1] - 3.34) * 2), '')
            for sg in (1, -1):
                for wx in (-.40, .40): z = sg * .935; f = [(xm + wx - .17, 2.74, z), (xm + wx + .17, 2.74, z), (xm + wx + .17, 3.22, z), (xm + wx - .17, 3.22, z)]; c.q(*f, 'wood', ((.62, .98), (.80, .98), (.80, .1), (.62, .1)), (0, 0, sg))
            e = [(-1.22, -1.36), (1.22, -1.36), (1.22, 1.36), (-1.22, 1.36)]; m = [(-.66, -.74), (.66, -.74), (.66, .74), (-.66, .74)]; r = [(-.10, -.34), (.10, -.34), (.10, .34), (-.10, .34)]     # 처마(들린 귀) · 허리 · 용마루
            for j in range(4):
                k = (j + 1) % 4; o = np.array([(e[j][0] + e[k][0]) / 2, 1.0, (e[j][1] + e[k][1]) / 2]); pe = lambda q, y: (xm + q[0], y, q[1]); mid = ((e[j][0] + e[k][0]) / 2 * .97, (e[j][1] + e[k][1]) / 2 * .97)
                for a, bb, ma, mb, u0, u1 in ((e[j], mid, m[j], ((m[j][0] + m[k][0]) / 2, (m[j][1] + m[k][1]) / 2), 0, .22), (mid, e[k], ((m[j][0] + m[k][0]) / 2, (m[j][1] + m[k][1]) / 2), m[k], .22, .44)):
                    ya, yb = (3.60, 3.46) if u0 == 0 else (3.46, 3.60); c.q(pe(a, ya), pe(bb, yb), pe(mb, 3.94), pe(ma, 3.94), 'tile', ((u0, .98), (u1, .98), (u1, .40), (u0, .40)), o); c.q(pe(a, ya - .02), pe(bb, yb - .02), (xm + mb[0], 3.48, mb[1]), (xm + ma[0], 3.48, ma[1]), 'wood', ((.1, .2), (.3, .2), (.3, .8), (.1, .8)), (0, -1, 0))
                c.q(pe(m[j], 3.94), pe(m[k], 3.94), pe(r[k], 4.42), pe(r[j], 4.42), 'tile', ((0, .52), (.30, .52), (.25, .02), (.05, .02)), o)
            c.box((xm - .13, 4.38, -.46), (xm + .13, 4.54, .46), 'tile', lambda k, p: (.5 + p[2] * .1, .9 - (p[1] - 4.38)), '-y')
            c.box((xm - .025, 4.5, -.025), (xm + .025, 5.35, .025), 'wood', lambda k, p: (.35, (p[1] - 4.5) / .9), '-y'); P.append(part('tower', c.soup(20), (xm, 0, 0), f'seg_{i}'))
            v = B(R)
            for a in range(4):
                x_, y_ = a * .24, .02 * np.sin(a * 1.6); X_, Y_ = (a + 1) * .24, .02 * np.sin((a + 1) * 1.6); f = [(xm - x_, 4.86, y_ * 2), (xm - X_, 4.86, Y_ * 2), (xm - X_, 5.32, Y_ * 2), (xm - x_, 5.32, y_ * 2)]
                for o in ((0, 0, 1), (0, 0, -1)): v.q(*f, 'flag', ((a / 4, 1), ((a + 1) / 4, 1), ((a + 1) / 4, 0), (a / 4, 0)), o)
            P.append(part('flag', v.soup(60), (xm, 5.1, 0), f'seg_{i}')); g = []
            for sg in (1, -1):
                for wx in (-.40, .40): z = sg * .95; f = [np.array(p, float) for p in ((xm + wx - .11, 2.80, z), (xm + wx + .11, 2.80, z), (xm + wx + .11, 3.16, z), (xm + wx - .11, 3.16, z))]; f = f if sg > 0 else f[::-1]; g += [(f[0], f[1], f[2]), (f[0], f[2], f[3])]
            P.append(part('beacon', tri_soup(g, np.zeros((len(g), 3, 2)), 'glow'), (xm, 3, 0), f'seg_{i}'))
        parts += P
    parts.append(part('earth', ml.cat(*[lump((-3.6 + 7.2 * (j + RNG.uniform(.2, .8)) / 9, 0, sg * RNG.uniform(.82, 1.05)), RNG.uniform(.26, .46), 'earth', R, 6) for j in range(9) for sg in (1, -1)])))
    save('great_wall', parts, {**BODY, **GLOW}, at, 768, 68)

def pyramid():
    sh = Image.open(f'{SRC}/tex_pyramid.png').convert('RGB'); C = [(8, 6, 498, 236), (514, 6, 1018, 236), (1036, 6, 1540, 236), (1556, 6, 2040, 236)] + [(268, 256, 754, 506), (776, 256, 1274, 506), (1292, 256, 1784, 506)] + [(6, 524, 498, 762), (516, 524, 1018, 762), (1038, 524, 1540, 762), (1558, 524, 2040, 762)] + [(268, 784, 754, 1014), (776, 784, 1274, 1014), (1292, 784, 1784, 1014)]
    at, R = atlas(sh, [('stone', (0, 0, 2048, 1020), 382), ('gold', (0, 1030, 2048, 1560), 130), ('sand', (0, 1600, 2048, 2040), 128)], 768); SX, SY, SW, SH = R['stone']; cell = [(SX + SW * a / 2048, SY + SH * b / 1020, SW * (c - a) / 2048, SH * (d - b) / 1020) for a, b, c, d in C]
    N = 7; H = .52; b0 = 3.25; step = (b0 - .42) / N; faces = []; G = []
    for f in range(4):
        M = rot('y', 90 * f); b = B(R); pt = lambda x, y, z: M @ np.array([x, y, z])
        for k in range(N):
            r = b0 - step * k; y0, y1 = H * k, H * (k + 1); n = max(2, int(round(2 * r / 1.02))); ed = np.linspace(-r, r, n + 1); r2 = b0 - step * (k + 1)
            for i in range(n):
                d = RNG.uniform(-.05, .05) if 0 < i < n - 1 else 0.; x0, x1 = ed[i], ed[i + 1]; c = cell[(RNG.integers(0, 14))]; yt = y1 + (RNG.uniform(-.03, .03) if 0 < i < n - 1 else 0); R['c'] = c; g_ = .014; bv = .035; z = r + d; J = (0, 0, 1)
                b.q(pt(x0 + g_ + bv, y0 + bv * .5, z), pt(x1 - g_ - bv, y0 + bv * .5, z), pt(x1 - g_ - bv, yt - bv, z), pt(x0 + g_ + bv, yt - bv, z), 'c', ((.05, .94), (.95, .94), (.95, .09), (.05, .09)), M @ np.array(J))
                b.q(pt(x0 + g_ + bv, yt - bv, z), pt(x1 - g_ - bv, yt - bv, z), pt(x1 - g_, yt, z - bv * 1.4), pt(x0 + g_, yt, z - bv * 1.4), 'c', ((.05, .09), (.95, .09), (.95, .01), (.05, .01)), M @ np.array((0, 1, 1)))       # 모서리 깎임
                b.q(pt(x0 + g_, yt, z - bv * 1.4), pt(x1 - g_, yt, z - bv * 1.4), pt(np.clip(x1, -r2, r2), yt, r2 - .06), pt(np.clip(x0, -r2, r2), yt, r2 - .06), 'c', ((.1, .5), (.9, .5), (.9, .12), (.1, .12)), (0, 1, 0))
                for xx, sg in ((x0 + g_ + bv, -1), (x1 - g_ - bv, 1)): b.q(pt(xx, y0, z), pt(xx + sg * bv, y0, z - bv * 1.6), pt(xx + sg * bv, yt, z - bv * 1.6), pt(xx, yt - bv, z), 'c', ((.02, .97), (.0, .97), (.0, .05), (.02, .05)), M @ np.array((sg, 0, 1)))
        s = b.soup(20); faces.append(part(f'face_{f}', s, pt(0, 0, b0)))
    # 관석: 금 띠 + 빛나는 꼭대기
    y = H * N; c = B(R); a = .52; t = .40
    for f in range(4):
        M = rot('y', 90 * f); pt = lambda x, y_, z: M @ np.array([x, y_, z]); q = [pt(-a, y - .02, a), pt(a, y - .02, a), pt(t, y + .16, t), pt(-t, y + .16, t)]; c.q(*q, 'gold', ((.30, .52), (.62, .52), (.60, .12), (.32, .12)), M @ np.array((0, .3, 1))); G.append((pt(-t * .97, y + .16, t * .97), pt(t * .97, y + .16, t * .97), pt(0, y + .72, 0)))
        c.q(pt(-t, y + .16, t), pt(t, y + .16, t), pt(0, y + .16, 0), pt(0, y + .16, 0), 'gold', ((.3, .5), (.6, .5), (.45, .4), (.45, .4)), (0, 1, 0))
    cp = [part('cap', ml.cat(c.soup(20)), (0, y, 0)), part('spark', tri_soup(G, np.zeros((4, 3, 2)), 'glow'), (0, y + .1, 0), 'cap')]
    # 모래 둔덕: 바깥 가장자리는 땅속으로 잠긴다
    sd = B(R); n = 28; A = np.linspace(0, 2 * np.pi, n + 1); sq = lambda a_: 1 / max(abs(np.cos(a_)), abs(np.sin(a_))); j = RNG.uniform(-1, 1, n); j = np.append(j, j[0]); ri = lambda i: 3.0 * min(sq(A[i]), 1.32); rm = lambda i: 3.55 * min(sq(A[i]), 1.25) + .12 * j[i]; ro = lambda i: 4.25 * min(sq(A[i]), 1.16) + .28 * j[(i * 5) % n]
    p = lambda r, i, h: (r * np.sin(A[i]), h, r * np.cos(A[i])); hm = lambda i: .20 + .10 * j[(i * 3) % n]
    for i in range(n):
        k = i + 1; u0, u1 = abs(((i / n) * 4) % 2 - 1), abs(((k / n) * 4) % 2 - 1); sd.q(p(rm(i), i, hm(i)), p(rm(k), k, hm(k)), p(ri(k), k, .34), p(ri(i), i, .34), 'sand', ((u0, .45), (u1, .45), (u1, .05), (u0, .05)), (0, 1, 0)); sd.q(p(ro(i), i, -.05), p(ro(k), k, -.05), p(rm(k), k, hm(k)), p(rm(i), i, hm(i)), 'sand', ((u0, .98), (u1, .98), (u1, .45), (u0, .45)), (0, 1, 0))
    R['c'] = cell[5]; bl = []
    for a_, r_ in zip((.6, 1.3, 2.4, 3.6, 4.5, 5.6), (4.35, 4.0, 4.3, 4.2, 4.0, 4.4)): b = B(R); R['c'] = cell[int(RNG.integers(0, 14))]; s_ = RNG.uniform(.26, .40); uu = lambda k, q_: (np.clip(.5 + (q_[0] if k[1] != 'x' else q_[2]) / 1.4, .05, .95), np.clip(.55 - q_[1] / 1.2, .05, .95)); b.box((-s_, -.1, -s_ * .7), (s_, s_ * 1.0, s_ * .7), 'c', uu, '-y'); bl.append(move(b.soup(20), rot('y', float(RNG.uniform(0, 180))) @ rot('z', float(RNG.uniform(-14, 14))), (r_ * np.sin(a_), 0, r_ * np.cos(a_))))
    save('great_pyramid', faces + cp + [part('sand', ml.cat(sd.soup(50), *bl))], {**BODY, **GLOW}, at, 704, 68)

J = dict(oar=oar, wall=wall, pyramid=pyramid)
for n in sys.argv[1:] or J: J[n]()
