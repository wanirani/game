"""build_a.py — 돌에 꽂힌 검 · 군단의 독수리 · 매듭 · 언월도. 쓰는 법: /opt/hk-venv/bin/python -I build_a.py [stone|eagle|knot|blade ...]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import relief as rl

def atlas(*rows):
    """[(그림, (x, y, w, h)), ...] → 한 장. 자리는 픽셀"""
    W = max(x + w for _, (x, y, w, h) in rows); H = max(y + h for _, (x, y, w, h) in rows); o = Image.new('RGB', (W, H), (90, 80, 70))
    for im, (x, y, w, h) in rows: o.paste(im.convert('RGB').resize((w, h), Image.LANCZOS), (x, y))
    return o, lambda r: (r[0] / W, r[1] / H, r[2] / W, r[3] / H)

def stone():
    s, im = raw('rock', 'x+', scale=2.3, tris=2200); s = move(s, t=(-.12, 0, .05)); sh = Image.open(f'{SRC}/stone.png').convert('RGB'); x0, y0, x1, y1 = 1650, 90, 2140, 1640; c = sh.crop((x0, y0, x1, y1)); bw = (x1 - x0)
    a = np.asarray(c, float)                                        # 뒤에 겹쳐 그려진 둘째 검을 지운다: 날 · 자루의 왼쪽 경계를 앞 검에 맞춘다
    f = np.zeros(a.shape[:2])
    from PIL import ImageDraw
    # 앞 검의 테두리 (그림의 픽셀, 눈으로 잰 값)
    gx = lambda x: x - x0; gy = lambda y: y - y0
    ring = lambda cx, cy, r, n=20: [(gx(cx + r * np.cos(t)), gy(cy + r * np.sin(t))) for t in np.linspace(0, 2 * np.pi, n, endpoint=False)]
    m = Image.new('L', (bw * 2, (y1 - y0) * 2), 0); d = ImageDraw.Draw(m); pl = lambda P: d.polygon([(2 * p[0], 2 * p[1]) for p in P], fill=255)
    pl(ring(1901, 163, 51)); pl(ring(1901, 110, 17))
    L = [(1868, 200), (1870, 226), (1866, 300), (1862, 452), (1850, 462), (1850, 478)]; pl([(gx(x), gy(y)) for x, y in L] + [(gx(3800 - x), gy(y)) for x, y in L[::-1]])
    pl([(gx(x), gy(y)) for x, y in [(1712, 505), (1700, 482), (1722, 482), (1748, 500), (1850, 492), (1880, 470), (1920, 470), (1950, 492), (2044, 496), (2060, 482), (2095, 480), (2126, 518), (2100, 552), (2060, 545), (2045, 526), (1960, 540), (1901, 608), (1845, 540), (1760, 530), (1745, 552), (1716, 548)]])
    B = [(1832, 540), (1815, 590), (1826, 650), (1828, 1000), (1838, 1440), (1901, 1628)]; pl([(gx(x), gy(y)) for x, y in B] + [(gx(x), gy(y)) for x, y in [(1964, 1438), (1974, 1000), (1976, 650), (1990, 590), (1970, 540)]])
    f = np.asarray(m.resize(c.size, Image.LANCZOS), float) / 255; k = 3.05 / (y1 - y0 - 12)
    at, uvr = atlas((im, (0, 0, 768, 768)), (c.rotate(90, expand=True), (0, 768, 768, 246)))
    X0, Y0, UW, UH = uvr((0, 768, 768, 246)); W, H = c.size
    uv = lambda X: np.stack([X0 + (X[:, 1] / H) * UW, Y0 + (1 - X[:, 0] / W) * UH], 1)
    th = lambda x, y: np.where(y > 2.28, .085, np.where(y > 2.0, .10, .055))
    sw = rl.relief(f, k, th, 46, tol=1.2, origin=(1901 - x0, 1628 - y0), prof='round', wide=60, uv=uv, deg=35)     # 원점 = 칼끝. 칼은 +y 로 선다
    s['U'] = s['U'] * [1, 768 / 1014]
    top = s['P'].reshape(-1, 3); print('rock', top.min(0).round(2), top.max(0).round(2))
    P = [part('rock', s), part('sword', sw, (0, 1.2, 0))]
    p = P[1]; p.P = [tuple(v + [0, 1.2, 0] for v in t) for t in p.P]              # 쉴 때: 칼끝이 바위 속 1.2 m 높이
    # 빛나는 틈: 바위 윗면 자리의 좁은 네모. 자리는 아래 slot 에서 잰다
    g = smesh.Part('glow'); sl = SLOT; g.quad((sl[0] - sl[2], sl[1], sl[3] + sl[4]), (sl[0] + sl[2], sl[1], sl[3] + sl[4]), (sl[0] + sl[2], sl[1], sl[3] - sl[4]), (sl[0] - sl[2], sl[1], sl[3] - sl[4]), mat='glow'); P.append(g)
    save('sword_in_stone', P, {**BODY, **GLOW}, at, 960, 68)
SLOT = (0, 1.99, .17, 0, .085)                                       # 바위 윗면의 구멍 (가운데 x · y · 반폭 x · z · 반폭 z)

def eagle():
    lo = -.47
    s, im = raw('eagle', 'x+', scale=1.62, tris=2900, drop=lambda c: (c[:, 1] < -.755) & (c[:, 0] < 0) & (c[:, 2] > .1) & False)
    c = ml.comps(s['P']); n = np.bincount(c); big = n.argmax(); s = ml.sub(s, c == big); s['P'][:, :, 1] -= s['P'][:, :, 1].min()
    sh = Image.open(f'{SRC}/eagle.png').convert('RGB')
    at, uvr = atlas((im, (0, 0, 768, 768)), (sh.crop((1632, 642, 1996, 984)), (0, 768, 243, 256)), (sh.crop((1785, 1070, 1840, 1370)).rotate(90, expand=True), (244, 768, 268, 48)), (sh.crop((1712, 395, 1890, 440)), (244, 818, 268, 62)), (sh.crop((1690, 135, 1930, 175)), (244, 882, 268, 60)), (sh.crop((1684, 562, 1766, 590)), (244, 944, 268, 40)), (sh.crop((1752, 250, 1868, 366)), (516, 768, 250, 250)))
    s['U'] = s['U'] * [1, 768 / 1024]
    # 날개: 어깨(|x| 0.12)를 겹쳐 자른다 → 돌려도 틈이 없다
    y0 = .74; reg = s['P'][:, :, 1].mean(1) > y0
    def side(sg):
        _, a = ml.split_plane(s, (sg, 0, 0), .10); a = ml.sub(a, a['P'][:, :, 1].min(1) > .52); return a
    wl, wr = side(1), side(-1)
    _, _b = None, None
    a, out = ml.split_plane(s, (1, 0, 0), .15); keep1 = ml.sub(out, out['P'][:, :, 1].min(1) <= .52); a = ml.cat(a, keep1)
    b, out = ml.split_plane(a, (-1, 0, 0), .15); keep2 = ml.sub(out, out['P'][:, :, 1].min(1) <= .52); body = ml.cat(b, keep2)
    e0 = np.array([0, 3.05, 0]); mv = lambda q: move(q, t=e0)
    # 군기: 장대 · 원반 셋 · 가로대 · 받침 (0..3.1 m)
    def band(r, prof, seg, turns=1., deg=40):
        x, y, w, h = uvr(r); n = len(prof) - 1
        return lathe(prof, seg, lambda t, i, k: (x + w * (.02 + .96 * abs((t * 2 * turns) % 2 - 1)), y + h * (1 - (i + k) / n)), deg=deg)
    wood = (246, 769, 264, 46); silver = (246, 820, 264, 58); gold = (246, 884, 264, 56); bar = (246, 946, 264, 36)
    flat = lambda r: (lambda t, i, k: (uvr(r)[0] + uvr(r)[2] * .3, uvr(r)[1] + uvr(r)[3] * .5))
    st = [band(gold, [(.005, 0), (.085, .34), (.10, .40), (.075, .46)], 8), ]
    x, y, w, h = uvr(wood); st.append(lathe([(.052, .44), (.050, 1.6), (.048, 2.45)], 8, lambda t, i, k: (x + w * (i + k) / 2, y + h * (.05 + .9 * abs((t * 2) % 2 - 1)))))
    def disc(yc, r, hh):
        q = [band(silver, [(r, yc - hh), (r, yc + hh)], 14, 2.)]
        dx, dy, dw, dh = uvr((518, 770, 246, 246))
        for sg in (1, -1):
            A = np.linspace(0, 2 * np.pi, 15); P, U = [], []
            for i in range(14):
                a_, b_ = (A[i], A[i + 1]) if sg > 0 else (A[i + 1], A[i]); u = lambda t: (dx + dw * (.5 + .46 * np.sin(t)), dy + dh * (.5 - .46 * np.cos(t)))
                P.append(((0, yc + sg * hh, 0), (r * np.sin(a_), yc + sg * hh, r * np.cos(a_)), (r * np.sin(b_), yc + sg * hh, r * np.cos(b_)))); U.append(((dx + dw / 2, dy + dh / 2), u(a_), u(b_)))
            q.append(tri_soup(P, U))
        return ml.cat(*q)
    for yc in (2.50, 2.70): st.append(disc(yc, .20, .055))
    st += [band(gold, [(.075, 2.555), (.095, 2.60), (.075, 2.645)], 8), band(gold, [(.075, 2.755), (.11, 2.80), (.10, 2.86), (.13, 2.90)], 8), band(gold, [(.30, 2.92), (.33, 2.96), (.33, 3.05), (.30, 3.08)], 16, 2.)]
    dx, dy, dw, dh = uvr((246, 884, 264, 56)); A = np.linspace(0, 2 * np.pi, 17)
    for yy, sg in ((3.08, 1), (2.92, -1)):
        P = [((0, yy, 0), (.30 * np.sin(A[i if sg > 0 else i + 1]), yy, .30 * np.cos(A[i if sg > 0 else i + 1])), (.30 * np.sin(A[i + 1 if sg > 0 else i]), yy, .30 * np.cos(A[i + 1 if sg > 0 else i]))) for i in range(16)]; st.append(tri_soup(P, [((dx + dw * .5, dy + dh * .45), (dx + dw * .4, dy + dh * .3), (dx + dw * .6, dy + dh * .3))] * 16))
    R = rot('z', -90); cb = [band(bar, [(.035, -.62), (.035, .62)], 6)] + [band(gold, [(.01, a - .07), (.06, a - .04), (.06, a + .04), (.01, a + .07)], 7) for a in (-.62, .62)] + [band(gold, [(.075, -.09), (.075, .09)], 8)]
    st += [move(q, R, (0, 2.34, 0)) for q in cb]
    # 깃발: 앞뒤 두 겹의 결, 뼈 셋(위 · 가운데 · 아래)으로 흔들린다
    bx, by, bw, bh = uvr((3, 770, 238, 252)); n, m = 6, 3; hh = .98; bn = []
    zz = lambda u, v: .075 + .045 * np.sin(u * np.pi * 3.2) * (.35 + .65 * v) + .02 * v
    for j in range(3):
        P, U = [], []; v0, v1 = j / 3, (j + 1) / 3
        for jj in range(2):
            va, vb = v0 + (v1 - v0) * jj / 2, v0 + (v1 - v0) * (jj + 1) / 2
            for i in range(n):
                ua, ub = i / n, (i + 1) / n; p = lambda u, v: (-.5 + u, 2.33 - hh * v, zz(u, v)); q = lambda u, v: (bx + bw * u, by + bh * v)
                a_, b_, c_, d_ = p(ua, vb), p(ub, vb), p(ub, va), p(ua, va); ua_, ub_, uc_, ud_ = q(ua, vb), q(ub, vb), q(ub, va), q(ua, va)
                P += [(a_, b_, c_), (a_, c_, d_), (a_, c_, b_), (a_, d_, c_)]; U += [(ua_, ub_, uc_), (ua_, uc_, ud_), (ua_, uc_, ub_), (ua_, ud_, uc_)]
        bn.append(tri_soup(P, U, deg=60))
    B0 = body['P'].reshape(-1, 3); print('eagle', B0.min(0).round(2), B0.max(0).round(2), len(body['P']), len(wl['P']))
    sho = np.array([.125, .72, -.12]) + e0
    parts = [part('standard', ml.cat(*st)), part('banner1', bn[0], (0, 2.33, .075), 'standard'), part('banner2', bn[1], (0, 2.33 - hh / 3, .09), 'banner1'), part('banner3', bn[2], (0, 2.33 - hh * 2 / 3, .10), 'banner2'),
             part('eagle', mv(body), e0 + [0, .75, 0]), part('wing_l', mv(wl), sho, 'eagle'), part('wing_r', mv(wr), sho * [-1, 1, 1], 'eagle')]
    save('legion_eagle', parts, BODY, at, 832, 68)

def knot():
    R = 1.12; s, im = raw('knot', 'x+', scale=4.3, tris=3300, floor=False)
    a, b = ml.split_plane(s, (1, 0, 0), 0.); H = 1.14                      # 공이 지나가는 앞뒤 면(x=0)에서 갈라진다
    q = s['P'].reshape(-1, 3); q = q[np.abs(q[:, 0]) < .12]; cy, cz = q[:, 1:].mean(0) * 0; r0 = np.linalg.norm(q[:, 1:], axis=1); print('knot cut r', np.percentile(r0, [50, 90, 100]).round(3))
    U = s['U'].reshape(-1, 2); T = np.asarray(im); i = np.nonzero((np.abs(s['P'].reshape(-1, 3)[:, 0]) < .3))[0]; col = T[(U[i, 1] * 2047).astype(int), (U[i, 0] * 2047).astype(int)].astype(float); j = i[np.argsort(col.sum(1))[int(len(i) * .82)]]; ub = U[j]   # 밝은 밧줄 색 한 점
    k = i[np.argsort(col.sum(1))[int(len(i) * .45)]]; ud = U[k]
    def face(sg):
        rr, g = .90, []
        A = np.linspace(0, 2 * np.pi, 25); P = []
        for t in range(24): a_, b_ = (A[t], A[t + 1]) if sg > 0 else (A[t + 1], A[t]); P.append(((0, 0, 0), (0, rr * np.cos(a_), rr * np.sin(a_)), (0, rr * np.cos(b_), rr * np.sin(b_))))
        gl = tri_soup(P, np.zeros((24, 3, 2)), 'glow'); P, U_ = [], []                                             # 잘린 밧줄의 단면: 빛 위에 둥근 밧줄 토막
        cs = [(0, 0)] + [(.34 * np.cos(t), .34 * np.sin(t)) for t in np.arange(6) * np.pi / 3 + .2] + [(.68 * np.cos(t), .68 * np.sin(t)) for t in np.arange(12) * np.pi / 6]
        for cy_, cz_ in cs:
            for t in range(8):
                a_, b_ = np.pi / 4 * t, np.pi / 4 * (t + 1)
                if sg < 0: a_, b_ = b_, a_
                P.append(((.03 * sg, cy_, cz_), (.012 * sg, cy_ + .135 * np.cos(a_), cz_ + .135 * np.sin(a_)), (.012 * sg, cy_ + .135 * np.cos(b_), cz_ + .135 * np.sin(b_)))); U_.append((ub, ud, ud))
        return gl, tri_soup(P, U_, 'body')
    # +x 쪽 반(b)의 잘린 면은 -x 를 본다
    ga, ra = face(1); gb, rb = face(-1); up = np.array([0, H, 0]); f = lambda q: move(q, t=up); sh_ = lambda q, d: move(q, t=(d, 0, 0))
    chk = np.cross(ga['P'][0, 1] - ga['P'][0, 0], ga['P'][0, 2] - ga['P'][0, 0]); print('face n', chk.round(3))
    A_ = part('half_a', f(a), (0, H, 0)); B_ = part('half_b', f(b), (0, H, 0))
    for P_, q in ((A_, (ga, ra)), (B_, (gb, rb))):
        for z in q: P_2 = part('x', f(z)); P_.P += P_2.P; P_.UV += P_2.UV; P_.M += P_2.M; P_.S += P_2.S; P_.N += P_2.N; P_.C += P_2.C
    save('gordian_knot', [A_, B_], {**BODY, 'glow': {'color': [.6, .85, 1, 1], 'emissive': [.6, .85, 1], 'rough': 1}}, im, 704, 68)

def blade():
    s, im = raw('blade', 'z-', height=8, tris=4300)
    q = s['P'].reshape(-1, 3); print('blade', q.min(0).round(2), q.max(0).round(2)); save('dragon_blade', [part('body', s, (0, 0, 0))], BODY, im, 768, 68)

J = dict(stone=stone, eagle=eagle, knot=knot, blade=blade)
for n in sys.argv[1:] or J: J[n]()
