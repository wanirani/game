#!/usr/bin/env python3
"""build_cannon.py — grand_cannon: 납작한 부품 그림(포신 옆 · 포가 옆 · 바퀴 정면)을 그대로 입힌 모형. 3D 생성 없음.
    python3 -I build_cannon.py <grand_cannon_parts.png> <out.glb> <작업 폴더>"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import smesh
src, out, tmp = sys.argv[1:4]; im = Image.open(src).convert('RGB'); SC = im.width / 2212          # 아래 좌표는 2212 px 폭 그림 기준
crop = lambda x0, y0, x1, y1: im.crop([int(round(v * SC)) for v in (x0, y0, x1, y1)])
TS = 2048; at = Image.new('RGB', (TS, TS), (120, 86, 40))
# 1) 그림판: 포신 위 · 포가 왼쪽 · 바퀴 오른쪽 · 색 견본 아래
BX = (118, 170, 2092, 526); CX = (100, 880, 1292, 1455); WC = (1713, 1067, 398)
at.paste(crop(*BX).resize((2048, 370), Image.LANCZOS), (0, 0)); at.paste(crop(*CX).resize((1236, 596), Image.LANCZOS), (0, 384))
w = crop(WC[0] - WC[2], WC[1] - WC[2], WC[0] + WC[2], WC[1] + WC[2]).resize((780, 780), Image.LANCZOS); at.paste(w, (1260, 384))
ub = lambda x, y: ((x - BX[0]) / (BX[2] - BX[0]) * 2048 / TS, (y - BX[1]) / (BX[3] - BX[1]) * 370 / TS)
uc = lambda x, y: ((x - CX[0]) / (CX[2] - CX[0]) * 1236 / TS, (384 + (y - CX[1]) / (CX[3] - CX[1]) * 596) / TS)
uw = lambda dx, dy: ((1260 + 390 + dx / WC[2] * 390) / TS, (384 + 390 + dy / WC[2] * 390) / TS)
D = ImageDraw.Draw(at); lerp = lambda a, b, t: tuple(int(round(p + (q - p) * t)) for p, q in zip(a, b)); SW = {}; rng = np.random.default_rng(7)
def sw(k, y, c0, c1, h=60):                                           # 가로 띠: 위 c0 → 아래 c1
    for i in range(h): D.line((0, y + i, 1236, y + i), fill=lerp(c0, c1, i / (h - 1)))
    for q in range(26):                                                # 나뭇결 · 붓 자국
        yy = y + int(rng.integers(4, h - 4)); x0 = int(rng.integers(0, 1100)); D.line((x0, yy, x0 + int(rng.integers(60, 420)), yy + int(rng.integers(-2, 3))), fill=lerp(lerp(c0, c1, (yy - y) / h), (30, 26, 20) if q % 3 else (255, 240, 190), .16), width=2)
    SW[k] = (y + 5, h - 10)
sw('green', 1000, (98, 116, 56), (56, 72, 34)); sw('brown', 1070, (150, 98, 58), (96, 58, 36)); sw('bronze', 1140, (196, 130, 58), (104, 62, 34)); sw('gold', 1210, (246, 204, 96), (158, 98, 28)); sw('dark', 1280, (104, 66, 34), (62, 42, 30))
S = lambda k, v, u=.3: (u * 1200 / TS, (SW[k][0] + np.clip(v, 0, 1) * SW[k][1]) / TS)
# 배경 회색이 가장자리로 새지 않게: 회색 자리는 가까운 물체 색으로 메운다
a = np.asarray(at).astype(float); bg = (np.ptp(a, axis=2) < 16) & (a.mean(2) > 150); bg[990:] = False
bgm = np.asarray(Image.fromarray(bg.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(7))) > 0; bgm[990:1400, :1240] = False
fill = a.copy(); W = (~bgm).astype(float); A_ = Image.fromarray((fill * W[..., None]).astype(np.uint8))
for r in (4, 10, 24, 60, 140):
    n = np.asarray(Image.fromarray((fill * W[..., None]).clip(0, 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(r))).astype(float); q = np.asarray(Image.fromarray((W * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(r))).astype(float) / 255; ok = (W == 0) & (q > .04); fill[ok] = (n[ok] / q[ok][:, None]).clip(0, 255); W[ok] = 1
v_ = fill.max(2, keepdims=True); up = np.where(v_ < 92, 92 * (np.maximum(v_, 1) / 92) ** .45, v_); fill = fill * up / np.maximum(v_, 1)      # 그늘을 살짝 든다 (V 0.2 밑이 3 % 를 넘지 않게)
at = Image.fromarray(fill.clip(0, 255).astype(np.uint8)); at.save(tmp + '/c_paint.png')

KB, KC = 611.0, 422.0                                                  # px/m: 포신 · 포가
ZT, YT = .26, (1445 - 905) / KC; EL = np.radians(8); RK = 1.13          # 포이(축)의 자리 · 고각 · 굵기 배율
XT, AX = 1180, 347
# 2) 포신: 옆그림의 윤곽을 읽어 돌린다
g = np.asarray(crop(*BX)).astype(float); obj = ~((np.ptp(g, axis=2) < 22) & (g.mean(2) > 150)); H_, W_ = obj.shape
def rad(x):
    c = int(np.clip((x - BX[0]) * SC, 0, W_ - 1)); y = np.nonzero(obj[:, max(0, c - 2):c + 3].sum(1) >= 3)[0]; return (y.max() - y.min()) / 2 / SC if len(y) else 0
ST = [131, 150, 166, 196, 212, 240, 290, 345, 362, 378, 404, 420, 980, 992, 1015, 1035, 1047, 1362, 1378, 1395, 1412, 1428, 1718, 1728, 1742, 1755, 1766, 1836, 1862, 1890, 1925, 1945, 1968, 1996, 2012, 2036, 2060, 2076]
prof = [(x, (rad(x) - 2.0) / KB * RK) for x in ST]; print('barrel r', [(x, round(r, 3)) for x, r in prof[:4] + prof[-9:]])
BP = np.array([0, YT, ZT]); barrel = smesh.Part('barrel', BP); NS = 18
def brl(x, r, t):                                                      # 그림 x · 반지름 · 각(위=0) → 자리
    z = (XT - x) / KB; y = r * np.cos(t); return BP + np.array([r * np.sin(t), y * np.cos(EL) + z * np.sin(EL), z * np.cos(EL) - y * np.sin(EL)])
def bv(x, r0, t): f = abs(((t / np.pi + 1) % 2) - 1); h = rad(x); return ub(x, AX - h * .80 + f * h * 1.60)       # 위에서 아래로 그림의 높이를 훑는다
for (x0, r0), (x1, r1) in zip(prof[:-1], prof[1:]):
    for i in range(NS):
        t0, t1 = 2 * np.pi * i / NS, 2 * np.pi * (i + 1) / NS; f = [brl(x0, r0, t0), brl(x1, r1, t0), brl(x1, r1, t1), brl(x0, r0, t1)]; uv = [bv(x0, r0, t0), bv(x1, r1, t0), bv(x1, r1, t1), bv(x0, r0, t1)]
        if np.cross(f[1] - f[0], f[2] - f[0]) @ (np.mean(f, 0) - brl((x0 + x1) / 2, 0, 0)) < 0: f = f[::-1]; uv = uv[::-1]
        barrel.quad(*f, *uv, mat='body', smooth=42)
fan = lambda x, r, i: brl(x, r, 2 * np.pi * i / NS)
def ringface(xa, ra, xb, rb, mat, va, vb, key='gold'):
    for i in range(NS):
        f = [fan(xa, ra, i), fan(xb, rb, i), fan(xb, rb, i + 1), fan(xa, ra, i + 1)]; uv = [S(key, va), S(key, vb), S(key, vb), S(key, va)]
        n = np.cross(f[1] - f[0], f[2] - f[0]); c = np.mean(f, 0); want = brl(xa - 200, 0, 0) - c if abs(ra - rb) > 1e-6 and abs(xa - xb) < 40 else brl((xa + xb) / 2, 0, 0) - c
        if n @ want < 0: f = f[::-1]; uv = uv[::-1]
        barrel.quad(*f, *uv, mat=mat, smooth=35)
def disc(x, r, mat, dirx):
    c = brl(x, 0, 0)
    for i in range(NS):
        f = [c, fan(x, r, i), fan(x, r, i + 1)]; f = f if np.cross(f[1] - f[0], f[2] - f[0]) @ (brl(x + dirx, 0, 0) - c) > 0 else [f[0], f[2], f[1]]; barrel.tri(*f, *[S('gold', .5)] * 3, mat=mat, smooth=60)
x0, r0 = prof[0]; BR = .150; ringface(x0, r0, x0 - 10, r0 * .90, 'body', .5, .15); ringface(x0 - 10, r0 * .90, x0 - 10, BR + .022, 'body', .15, .45); ringface(x0 - 10, BR + .022, x0 - 4, BR, 'glow', 0, 0); ringface(x0 - 4, BR, x0 + 62, BR * .97, 'body', .3, 1, 'dark'); disc(x0 + 40, BR * .985, 'glow', -50)
disc(prof[-1][0], prof[-1][1], 'body', 50)
def cyl(part, P0, P1, r, n, key, vv=(0, 1), cap=True, smooth=50, r1=None):
    P0, P1 = np.array(P0, float), np.array(P1, float); r1 = r if r1 is None else r1; ax = (P1 - P0) / np.linalg.norm(P1 - P0); a = np.cross(ax, [0, 0, 1.0]); a /= np.linalg.norm(a); b = np.cross(ax, a); V = lambda t, P, q: P + (a * np.cos(t) + b * np.sin(t)) * q
    for i in range(n):
        t0, t1 = 2 * np.pi * i / n, 2 * np.pi * (i + 1) / n; f = [V(t0, P0, r), V(t1, P0, r), V(t1, P1, r1), V(t0, P1, r1)]; sh = lambda p, P: .5 - .5 * (p - P)[1] / max(r, 1e-6); uv = [S(key, sh(f[0], P0)), S(key, sh(f[1], P0)), S(key, sh(f[2], P1)), S(key, sh(f[3], P1))]
        if np.cross(f[1] - f[0], f[2] - f[0]) @ (f[0] - P0) < 0: f = f[::-1]; uv = uv[::-1]
        part.quad(*f, *uv, mat='body', smooth=smooth)
        if cap: q = [P1, V(t0, P1, r1), V(t1, P1, r1)]; q = q if np.cross(q[1] - q[0], q[2] - q[0]) @ ax > 0 else [q[0], q[2], q[1]]; part.tri(*q, *[S(key, .25)] * 3, mat='body')
for sg in (1, -1): cyl(barrel, BP + [sg * .22, 0, 0], BP + [sg * .51, 0, 0], .088, 12, 'gold')

# 3) 포가: 두 옆판 + 하나로 모인 다리. 옆그림을 그대로 입힌다
CONT = [(152, 908), (292, 903), (302, 922), (320, 940), (338, 945), (356, 937), (372, 903), (792, 913), (826, 945), (829, 998), (1090, 1290), (1246, 1289), (1274, 1314), (1274, 1382), (1222, 1438), (988, 1438), (815, 1296), (700, 1205), (640, 1186), (355, 1180), (138, 1177), (116, 1156)]
zc = lambda x: ZT + (335 - x) / KC; yc = lambda y: (1438 - y) / KC; YT2 = yc(905)
def inset(P, d):
    P = np.array(P, float); O = []; n = len(P); ar = sum(P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1] for i in range(n)); s = 1 if ar > 0 else -1
    for i in range(n):
        a, b, c = P[i - 1], P[i], P[(i + 1) % n]; e0 = (b - a) / np.linalg.norm(b - a); e1 = (c - b) / np.linalg.norm(c - b); n0 = np.array([-e0[1], e0[0]]) * s; n1 = np.array([-e1[1], e1[0]]) * s; m = n0 + n1; m /= np.linalg.norm(m); O.append(b + m * d / max(.45, m @ n0))
    return np.array(O)
def ears(P):
    P = np.array(P, float); idx = list(range(len(P))); ar = sum(P[i][0] * P[(i + 1) % len(P)][1] - P[(i + 1) % len(P)][0] * P[i][1] for i in range(len(P))); s = 1 if ar > 0 else -1; T = []; cr = lambda a, b, c: ((b - a)[0] * (c - a)[1] - (b - a)[1] * (c - a)[0]) * s
    while len(idx) > 3:
        for k in range(len(idx)):
            i, j, l = idx[k - 1], idx[k], idx[(k + 1) % len(idx)]
            if cr(P[i], P[j], P[l]) <= 1e-9: continue
            if any(cr(P[i], P[j], P[m]) >= 0 and cr(P[j], P[l], P[m]) >= 0 and cr(P[l], P[i], P[m]) >= 0 for m in idx if m not in (i, j, l)): continue
            T.append((i, j, l)); idx.pop(k); break
        else: break
    T.append(tuple(idx)); return T
car = smesh.Part('carriage')
def slab(P, xo, xi, bevel=.022, inner=True, edge='green'):
    """그림 윤곽 P 를 x = xi..xo 두께로. 바깥 면에 옆그림. xo 는 함수(그림 x → m)여도 된다"""
    fo = xo if callable(xo) else (lambda x: xo); fi = xi if callable(xi) else (lambda x: xi); Q = inset(P, bevel * KC); n = len(P); T = ears(Q); sg = 1 if fo(P[0][0]) > fi(P[0][0]) else -1; cen = np.mean(P, 0)
    V = lambda p, x: np.array([x, yc(p[1]), zc(p[0])])
    for t in T:
        f = [V(Q[i], fo(Q[i][0])) for i in t]; uv = [uc(*Q[i]) for i in t]
        if np.cross(f[1] - f[0], f[2] - f[0])[0] * sg < 0: f = f[::-1]; uv = uv[::-1]
        car.tri(*f, *uv, mat='body', smooth=5)
    if inner:
        for t in T:
            f = [V(P[i], fi(P[i][0])) for i in t]; uv = [uc(*Q[i]) for i in t]
            if np.cross(f[1] - f[0], f[2] - f[0])[0] * sg > 0: f = f[::-1]; uv = uv[::-1]
            car.tri(*f, *uv, mat='body', smooth=5)
    P2 = np.array(P, float)
    for i in range(n):
        j = (i + 1) % n; mid = (P2[i] + P2[j]) / 2; e = P2[j] - P2[i]; nn = np.array([e[1], -e[0]]); cc = (Q[i] + Q[j]) / 2; nn = nn if nn @ (mid - cc) > 0 else -nn; N3 = np.array([0, -nn[1], -nn[0]]); N3 = N3 / np.linalg.norm(N3); lit = .45 - .42 * N3[1]
        a0, a1 = V(P2[i], fo(P2[i][0]) - sg * bevel), V(P2[j], fo(P2[j][0]) - sg * bevel); q0, q1 = V(Q[i], fo(Q[i][0])), V(Q[j], fo(Q[j][0])); b0, b1 = V(P2[i], fi(P2[i][0])), V(P2[j], fi(P2[j][0]))
        for f, uv, want in (([q0, q1, a1, a0], [uc(*(Q[i] * .5 + P2[i] * .5)), uc(*(Q[j] * .5 + P2[j] * .5)), uc(*P2[j]), uc(*P2[i])], N3 + [sg, 0, 0]), ([a0, a1, b1, b0], [S(edge, lit), S(edge, lit), S(edge, lit + .18), S(edge, lit + .18)], N3)):
            if np.cross(f[1] - f[0], f[2] - f[0]) @ want < 0: f = f[::-1]; uv = uv[::-1]
            car.quad(*f, *uv, mat='body', smooth=5)
GAP, TH = .335, .15; XC = 1000                                        # 포신이 들어갈 반폭 · 판 두께 · 다리가 하나로 모이는 그림 x
xo = lambda x: (GAP + TH) if x < 860 else (GAP + TH) + (.24 - GAP - TH) * np.clip((x - 860) / 300, 0, 1)
xi = lambda x: GAP if x < 860 else GAP * (1 - np.clip((x - 860) / 90, 0, 1))
CONT = CONT[:10] + [(930, 1111)] + CONT[10:16] + [(905, 1370)] + CONT[16:]
for sg in (1, -1): slab(CONT, lambda x: sg * xo(x), lambda x: sg * xi(x), inner=True)
bx = lambda lo, hi, k, v0=.1, v1=.8, **kw: car.box(lo, hi, (*S(k, v0, .1), *S(k, v1, .6)), mat='body', smooth=5, **kw)
bx((-GAP, yc(1150), zc(170)), (GAP, yc(960), zc(130)), 'green'); bx((-GAP, yc(1165), zc(820)), (GAP, yc(1120), zc(170)), 'brown')      # 앞 가로판 · 바닥 널
bx((-GAP, yc(1105), zc(800)), (GAP, yc(1075), zc(700)), 'bronze')                                                                 # 포미 받침
AY, AZ = .75, zc(320); bx((-.60, AY - .075, AZ - .075), (.60, AY + .075, AZ + .075), 'brown')
# 월계 고리: 판 바깥, 그림의 고리 자리. 독수리 · 왕관 · 글자 없음
LX, LY, LR = 716, 1040, .165; leaves = 0
for sg in (1, -1):
    c = np.array([sg * (GAP + TH), yc(LY), zc(LX)]); ez = np.array([0, 0, 1.0]); ey = np.array([0, 1.0, 0]); ex = np.array([sg, 0, 0.0]); V = lambda r, t, h: c + (ez * np.sin(t) + ey * np.cos(t)) * r + ex * h; n = 20
    def q(f, uv, want):
        if np.cross(f[1] - f[0], f[2] - f[0]) @ want < 0: f = f[::-1]; uv = uv[::-1]
        car.quad(*f, *uv, mat='body', smooth=40)
    for i in range(n):
        t0, t1 = 2 * np.pi * i / n, 2 * np.pi * (i + 1) / n
        for (ra, ha, va), (rb, hb, vb) in (((LR - .030, .0, .9), (LR - .012, .030, .25)), ((LR - .012, .030, .25), (LR + .012, .030, .05)), ((LR + .012, .030, .05), (LR + .030, .0, .8))):
            rad3 = (V(1, (t0 + t1) / 2, 0) - c); q([V(ra, t0, ha), V(rb, t0, hb), V(rb, t1, hb), V(ra, t1, ha)], [S('gold', va), S('gold', vb), S('gold', vb), S('gold', va)], ex + rad3 * (1 if rb > LR else -1 if ra < LR - .02 else 0) * .8)
    for side in (1, -1):                                               # 아래에서 갈라져 위로 오르는 두 가지
        for k in range(8):
            t = np.pi - side * (np.pi - .35) * (k + .5) / 8
            for io in (1, -1):
                o = V(LR, t, .034); tan = (V(LR, t - side * .02, 0) - V(LR, t, 0)); tan /= np.linalg.norm(tan); rd = (V(1, t, 0) - c) * io; dr = tan * .80 + rd * .75; dr /= np.linalg.norm(dr); wd = np.cross(dr, ex); L, WW = .105, .030; tip, mid = o + dr * L + ex * .004, o + dr * L * .45
                for w_, v in ((1, .02), (-1, .62)):
                    f = [o, mid + wd * WW * w_ - ex * .012, tip]; g_ = [o, mid + ex * .022, tip]; tri = [g_[0], f[1], g_[1]], [g_[1], f[1], g_[2]]
                    for t3 in tri: t3 = t3 if np.cross(t3[1] - t3[0], t3[2] - t3[0]) @ ex > 0 else t3[::-1]; car.tri(*t3, *[S('gold', v)] * 3, mat='body', smooth=5)
                leaves += 1
print('leaves', leaves)

# 4) 바퀴: 정면 그림, 살 12. 안팎이 같은 모양이라 메시 하나를 둘이 쓴다
WX, R = .635, .75; PX = R / 385; whl = smesh.Part('wheel_l', [WX, AY, AZ]); wr = smesh.Part('wheel_r', [-WX, AY, AZ], share='wheel_l'); C = whl.pivot; NW = 24
def wp(r, t, x): return C + np.array([x, r * np.cos(t), -r * np.sin(t)])               # t: 위에서 오른쪽(그림)으로 — 왼쪽에서 볼 때 그림의 오른쪽 = 뒤(-Z)
def wq(f, uv, want, sm=30):
    if np.cross(f[1] - f[0], f[2] - f[0]) @ want < 0: f = f[::-1]; uv = uv[::-1]
    whl.quad(*f, *uv, mat='body', smooth=sm)
wuv = lambda r, t: uw(r / PX * np.sin(t), -r / PX * np.cos(t)); hw = .075
RO, RI = 380 * PX, 311 * PX
for i in range(NW):
    t0, t1 = 2 * np.pi * (i - .5) / NW, 2 * np.pi * (i + .5) / NW; tm = (t0 + t1) / 2; rd = wp(1, tm, 0) - C
    for sg in (1, -1):
        wq([wp(RI, t0, sg * hw), wp(RO - .02, t0, sg * hw), wp(RO - .02, t1, sg * hw), wp(RI, t1, sg * hw)], [wuv(RI + .006, t0), wuv(RO - .02, t0), wuv(RO - .02, t1), wuv(RI + .006, t1)], np.array([sg, 0, 0]))
        wq([wp(RO - .02, t0, sg * hw), wp(R, t0, sg * (hw - .022)), wp(R, t1, sg * (hw - .022)), wp(RO - .02, t1, sg * hw)], [S('bronze', .15), S('bronze', .05), S('bronze', .05), S('bronze', .15)], np.array([sg, 0, 0]) + rd)
    wq([wp(R, t0, hw - .022), wp(R, t0, -hw + .022), wp(R, t1, -hw + .022), wp(R, t1, hw - .022)], [S('bronze', .75), S('bronze', .75), S('bronze', .75), S('bronze', .75)], rd)
    wq([wp(RI, t0, hw), wp(RI, t0, -hw), wp(RI, t1, -hw), wp(RI, t1, hw)], [S('brown', .7)] * 4, -rd)
for k in range(12):
    t = 2 * np.pi * k / 12; dr = wp(1, t, 0) - C; sd = np.array([0, -np.sin(t), -np.cos(t)]); r0_, r1_ = .17, RI + .02; w0, w1, h_ = .062, .050, .040
    P = lambda r, w_, x: C + dr * r + sd * w_ + np.array([x, 0, 0]); Uv = lambda r, w_: uw(*(np.array([r * np.sin(t) + w_ * np.cos(t), -r * np.cos(t) + w_ * np.sin(t)]) / PX)); k_ = .62
    for sg in (1, -1): wq([P(r0_, -w0, sg * h_), P(r1_, -w1, sg * h_), P(r1_, w1, sg * h_), P(r0_, w0, sg * h_)], [Uv(max(r0_, .225), -w0 * k_), Uv(RI - .01, -w1 * k_), Uv(RI - .01, w1 * k_), Uv(max(r0_, .225), w0 * k_)], np.array([sg, 0, 0]))
    for s_, v in ((-1, .35), (1, .75)): wq([P(r0_, s_ * w0, h_), P(r1_, s_ * w1, h_), P(r1_, s_ * w1, -h_), P(r0_, s_ * w0, -h_)], [S('green', v)] * 4, sd * s_)
HB = [(106 * PX, .078, .094), (100 * PX, .118, .100), (62 * PX, .128, 60 * PX), (56 * PX, .165, 56 * PX), (30 * PX, .172, 30 * PX), (26 * PX, .190, 26 * PX), (0, .194, 0)]; NH = 16
for sg in (1, -1):
    pr = [(106 * PX, .0)] + [(r, x) for r, x, _ in HB]
    for (ra, xa), (rb, xb) in zip(pr[:-1], pr[1:]):
        for i in range(NH):
            t0, t1 = 2 * np.pi * i / NH, 2 * np.pi * (i + 1) / NH; rd = wp(1, (t0 + t1) / 2, 0) - C; want = rd * max(xb - xa, 1e-4) + np.array([sg, 0, 0]) * max(ra - rb, 1e-4)
            if rb == 0: f = [wp(ra, t0, sg * xa), wp(ra, t1, sg * xa), wp(0, 0, sg * xb)]; uv = [wuv(ra, t0), wuv(ra, t1), wuv(0, 0)]; f, uv = (f, uv) if np.cross(f[1] - f[0], f[2] - f[0]) @ want > 0 else (f[::-1], uv[::-1]); whl.tri(*f, *uv, mat='body', smooth=30)
            else: u0, u1 = (ra - .004, rb - .004) if ra != rb and xa > 0 else (rb - .006, rb - .006); wq([wp(ra, t0, sg * xa), wp(rb, t0, sg * xb), wp(rb, t1, sg * xb), wp(ra, t1, sg * xa)], [wuv(u0, t0), wuv(u1, t0), wuv(u1, t1), wuv(u0, t1)], want, 30)
MATS = {'body': {'tex': True, 'rough': .6}, 'glow': {'color': [1, .42, .10, 1], 'emissive': [1, .36, .06], 'rough': 1}}
muz = smesh.Part('muzzle', brl(118, 0, 0), 'barrel')                   # 빈 노드: 불꽃 · 포탄이 나오는 자리
print('TRIS', smesh.write_glb(out, [car, barrel, muz, whl, wr], MATS, tmp + '/c_paint.png'), {p.name: (p.ntri(), p.pivot.round(3).tolist()) for p in (car, barrel, muz, whl, wr)})
