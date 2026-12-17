#!/usr/bin/env python3
"""props_themes1_dirt.py — 흙 운동장(옛 마을 학교 마당 / 성곽 앞마당) 둘레 소품.

    /opt/hk-venv/bin/python herokick/tools/blender/props_themes1_dirt.py [prop_id ...]

Blender 좌표로 만든다: +Z 위, 앞 = -Y (내보내면 glTF +Z 가 앞).
"""
import math, random
import props_themes1_common as cm
from props_themes1_common import hp, Part, V, col

TILE = [col('#394150'), col('#4b5566')]
TILE_RIDGE = col('#66717f')
TILE_EAVE = col('#7a8696')
UNDER = [col('#6b4a33'), col('#553a29')]
WOOD_RED = col('#84352a')
WOOD_RED_D = col('#662920')
WOOD = hp.ramp(col('#8f5f38'), 3, 0.8, 1.1)
WOOD_D = col('#553a29')
PLASTER = col('#f0e7d3')
MUD = col('#cdb086')
STONE = hp.ramp(col('#9c978d'), 4, 0.78, 1.1)
STRAW = [col(c) for c in ('#a27a34', '#bf9443', '#d4ac55', '#e3c26f', '#efd78d')]
GOLD = col('#f0bf35')
AUT_RED = [col(c) for c in ('#8f1d1a', '#b8261c', '#d63a1f', '#ee5a24', '#f6832b')]
AUT_ORA = [col(c) for c in ('#b8441a', '#d9601c', '#ee7f1f', '#f6a02a', '#fbc341')]
AUT_YEL = [col(c) for c in ('#c9741c', '#e39422', '#f2b22c', '#f9cc45', '#fde27a')]
BARK = hp.ramp(col('#5f4030'), 4, 0.72, 1.12)


# ───────────────────────────── 기와지붕 ─────────────────────────────

def giwa_roof(L, hw, rise, ncol, segs=3, lift=0.3, wall_hw=0.3, th=0.13, gable=WOOD_RED_D):
    """기와 맞배지붕. 용마루는 X 방향, 처마 끝은 y=±hw·z=0 (양 끝으로 갈수록 lift 만큼 들린다).
    골마다 색을 번갈아 기왓골을 낸다. 처마 끝 띠·처마 밑·박공·용마루 포함."""
    p = Part()
    hl = L / 2

    def P(u, t, side):
        x = -hl + L * u
        e = abs(x) / hl
        y = hw * t * (1 + 0.05 * e * e * t)
        z = rise * (1 - t) ** 1.6 + lift * (e ** 2.4) * (0.35 + 0.65 * t)
        return V(x, side * y, z)

    z_under = rise * (1 - wall_hw / hw) ** 1.6 - 0.32
    for side in (-1, 1):
        top = hp.grid(ncol, segs, lambda u, v, s=side: P(u, v, s))
        for i in range(len(top.f)):
            top.c[i] = TILE[(i % ncol) % 2]
        p.add(top.orient((0, 0, 1)))
        fas, sof = Part(), Part()
        for i in range(ncol):
            a = P(i / ncol, 1, side)
            b = P((i + 1) / ncol, 1, side)
            a1, b1 = a - V(0, 0, th), b - V(0, 0, th)
            fas.add(hp.quad(a, b, b1, a1).paint(TILE_EAVE if i % 2 else hp.mul(TILE_EAVE, 0.88)))
            sof.add(hp.quad(a1, b1, V(b.x, side * wall_hw, z_under), V(a.x, side * wall_hw, z_under)).paint(UNDER[i % 2]))
        p.add(fas.orient((0, side, 0)), sof.orient((0, 0, -1)))
    for sx in (-1, 1):
        u = 0 if sx < 0 else 1
        x = sx * hl
        pts = [P(u, t / segs, -1) for t in range(segs, -1, -1)] + [P(u, t / segs, 1) for t in range(1, segs + 1)]
        pts += [pts[-1] - V(0, 0, th), V(x, wall_hw, z_under), V(x, -wall_hw, z_under), pts[0] - V(0, 0, th)]
        p.add(hp.poly(pts).paint(gable).orient((sx, 0, 0)))
    # 용마루 (끝이 살짝 들린다)
    us = [0.0, 0.2, 0.8, 1.0]
    rings = []
    for u in us:
        c = P(u, 0, 1)
        up = 0.24 + (0.1 if u in (0.0, 1.0) else 0.0)
        rings.append([V(c.x, -0.13, c.z - 0.04), V(c.x, -0.09, c.z + up), V(c.x, 0.09, c.z + up), V(c.x, 0.13, c.z - 0.04)])
    rd = hp.loft(rings, True, True, True).paint(TILE_RIDGE)
    rd.orient(lambda c: V(0, c.y, 0.3) if abs(c.x) < hl - 0.01 else V(c.x, 0, 0))
    p.add(rd)
    return p, z_under


def giwa_gate():
    """기와지붕 솟을대문, 붉은 문짝 (폭 약 9 m, 높이 약 5.3 m).

    아트 리뷰: 양옆 칸이 두께 0.2 m 판이라 옆에서 보면 기둥 하나에 지붕만 뜬 것처럼 보였다.
    양옆을 깊이 2 m 의 행랑채(방)로 만들고 문짝은 앞으로 0.6 m 당겨, 어느 쪽에서 봐도 집으로 읽힌다."""
    rng = random.Random(4)
    p = Part()
    ZB = 0.3
    RD = 2.0          # 행랑채 깊이
    DY = -0.6         # 문짝 면 (앞으로 당겼다)
    p.add(hp.box(9.0, 2.9, ZB, top=(0.985, 0.95)).tones(STONE, rng, 0.4))
    p.add(hp.box(3.1, 0.7, 0.15).move(0, -1.7, 0).tones(STONE, rng, 0.4))
    zc, zs = 3.85, 3.0
    rc, zu_c = giwa_roof(4.7, 1.8, 1.05, 8, 3, lift=0.34)
    p.add(rc.move(0, 0, zc))
    for sx in (-1, 1):
        rs, zu_s = giwa_roof(2.95, 1.45, 0.8, 5, 2, lift=0.24)
        p.add(rs.move(sx * 3.1, 0, zs))
    # 기둥 + 주춧돌
    posts = [(-1.48, DY, 0.36, zc + zu_c), (1.48, DY, 0.36, zc + zu_c)]
    posts += [(sx * 4.08, sy * RD / 2, 0.3, zs + zu_s) for sx in (-1, 1) for sy in (-1, 1)]
    for x, y, w, top in posts:
        p.add(hp.box(w + 0.2, w + 0.2, 0.2, top=(0.85, 0.85)).move(x, y, ZB).tones(STONE, rng, 0.3))
        p.add(hp.box(w, w, top - ZB - 0.2, top_cap=False).move(x, y, ZB + 0.2).paint(WOOD_RED))
    # 가운데: 창방 + 단청 띠 + 문
    p.add(hp.box(3.32, 0.32, 0.3, bottom=True).move(0, DY, zc + zu_c - 0.3).paint(WOOD_RED_D))
    teal = col('#2f8f7a')
    band_z0, band_z1 = 3.1, zc + zu_c - 0.3
    p.add(hp.box(2.6, 0.16, band_z1 - band_z0, top_cap=False).move(0, DY, band_z0).paint(teal))
    dc = [col('#e2b53c'), col('#c9402f'), col('#f1ead8'), col('#2c5fa8')]
    for sy in (-1, 1):
        for k in range(7):
            x = (k - 3) * 0.36
            q = hp.quad(V(x - 0.1, 0, band_z0 + 0.1), V(x + 0.1, 0, band_z0 + 0.1), V(x + 0.1, 0, band_z1 - 0.1), V(x - 0.1, 0, band_z1 - 0.1))
            p.add(q.move(0, DY + sy * 0.095, 0).orient((0, sy, 0)).paint(dc[k % 4]))
    p.add(hp.box(2.6, 0.3, 0.15, bottom=True).move(0, DY, 2.95).paint(WOOD_RED_D))   # 문 위 인방
    p.add(hp.box(2.6, 0.36, 0.15).move(0, DY, ZB).paint(WOOD_D))                      # 문지방
    red, red_d = col('#b8332b'), col('#8c2620')
    z0, dh = ZB + 0.15, 2.5
    for sx in (-1, 1):
        leaf = Part()
        leaf.add(hp.box(1.27, 0.1, dh, top_cap=False).paint(red).vary(rng, 0.03))
        for zz in (0.45, 1.25, 2.05):
            leaf.add(hp.box(1.27, 0.15, 0.12, bottom=True).move(0, 0, zz).paint(red_d))
            for k in range(3):
                st = hp.prism(4, 0.05, 0.0, 0.05, phase=math.pi / 4).rot('X', 90).move((k - 1) * 0.4, -0.075, zz + 0.06)
                leaf.add(st.paint(GOLD))
        hd = hp.prism(6, 0.11, 0.09, 0.04).rot('X', 90).move(-sx * 0.45, -0.05, 1.65)   # 문고리 판
        leaf.add(hd.paint(GOLD))
        p.add(leaf.move(sx * 0.645, DY, z0))
    # 양옆 칸: 아래 판벽, 위 회벽, 살창
    for sx in (-1, 1):
        cx = sx * 2.82
        wd = 2.36
        p.add(hp.box(wd, RD, 1.15, top_cap=False).move(cx, 0, ZB).stripes([WOOD[0], WOOD[1], WOOD[2], WOOD[1]], 0, 0.3, 0.07))
        p.add(hp.box(wd, RD - 0.04, zs + zu_s - 0.24 - (ZB + 1.15), top_cap=False).move(cx, 0, ZB + 1.15).paint(PLASTER))
        p.add(hp.box(wd + 0.5, RD + 0.12, 0.24, bottom=True).move(cx, 0, zs + zu_s - 0.24).paint(WOOD_RED_D))
        for sy in (-1, 1):
            w = Part()
            w.add(hp.quad(V(-0.5, 0, 1.75), V(0.5, 0, 1.75), V(0.5, 0, 2.35), V(-0.5, 0, 2.35)).paint(WOOD_RED_D))
            for k in range(4):
                xx = -0.39 + k * 0.26
                w.add(hp.quad(V(xx - 0.07, -0.012, 1.82), V(xx + 0.07, -0.012, 1.82), V(xx + 0.07, -0.012, 2.28), V(xx - 0.07, -0.012, 2.28)).paint(col('#2b2622')))
            w.move(0, -(RD / 2 - 0.02) - 0.012, 0)
            if sy > 0:
                w.rot('Z', 180)
            p.add(w.move(cx, 0, 0))
    return p


# ───────────────────────────── 초가집 ─────────────────────────────

def choga():
    """초가집: 돌 기단, 흙벽, 띠살문, 툇마루, 둥근 볏짚 지붕과 박 (폭 약 8.6 m)."""
    rng = random.Random(7)
    p = Part()
    HY = 0.25                      # 집 몸체 중심 y
    # 기단 + 디딤돌
    p.add(hp.box(7.8, 5.5, 0.35, top=(0.97, 0.96)).move(0, 0.0, 0).tones(STONE, rng, 0.5))
    p.add(hp.box(1.2, 0.5, 0.18, top=(0.9, 0.85)).move(-1.07, -3.0, 0).tones(STONE, rng, 0.4))
    Z0, WH = 0.35, 2.1
    # 벽 (아래 화방벽 + 위 회벽)
    p.add(hp.box(6.4, 3.4, 0.55, top_cap=False).move(0, HY, Z0).paint(MUD).vary(rng, 0.03))
    p.add(hp.box(6.4, 3.4, WH - 0.55, top_cap=False).move(0, HY, Z0 + 0.55).paint(PLASTER))
    # 기둥·도리
    fy = HY - 1.7
    for x in (-3.2, -1.07, 1.07, 3.2):
        p.add(hp.box(0.24, 0.24, WH, top_cap=False).move(x, fy, Z0).paint(WOOD[1]))
    for x in (-3.2, 3.2):
        p.add(hp.box(0.24, 0.24, WH, top_cap=False).move(x, HY + 1.7, Z0).paint(WOOD[0]))
    p.add(hp.box(6.7, 3.7, 0.2, top_cap=False, bottom=True).move(0, HY, Z0 + WH - 0.2).paint(WOOD[0]))
    # 띠살문 두 짝 (방) — 문틀, 창호지, 살
    paper = col('#f7efd9')

    def door(w, h, bars):
        d = Part()
        d.add(hp.quad(V(-w / 2, 0, 0), V(w / 2, 0, 0), V(w / 2, 0, h), V(-w / 2, 0, h)).paint(WOOD_D))
        d.add(hp.quad(V(-w / 2 + 0.07, -0.02, 0.07), V(w / 2 - 0.07, -0.02, 0.07), V(w / 2 - 0.07, -0.02, h - 0.07), V(-w / 2 + 0.07, -0.02, h - 0.07)).paint(paper))
        for zz in bars:
            d.add(hp.quad(V(-w / 2 + 0.07, -0.035, zz), V(w / 2 - 0.07, -0.035, zz), V(w / 2 - 0.07, -0.035, zz + 0.09), V(-w / 2 + 0.07, -0.035, zz + 0.09)).paint(WOOD[0]))
        d.add(hp.quad(V(-0.025, -0.035, 0.07), V(0.025, -0.035, 0.07), V(0.025, -0.035, h - 0.07), V(-0.025, -0.035, h - 0.07)).paint(WOOD[0]))
        return d
    p.add(door(1.0, 1.45, (0.3, 0.68, 1.06)).move(-2.13, fy - 0.03, 0.85))
    p.add(door(1.35, 1.45, (0.3, 0.68, 1.06)).move(0.0, fy - 0.03, 0.85))
    # 부엌 판문 + 살창
    kd = Part()
    kd.add(hp.quad(V(-0.5, 0, 0), V(0.5, 0, 0), V(0.5, 0, 1.7), V(-0.5, 0, 1.7)).paint(WOOD_D))
    for k in range(3):
        xx = -0.3 + k * 0.3
        kd.add(hp.quad(V(xx - 0.13, -0.02, 0.05), V(xx + 0.13, -0.02, 0.05), V(xx + 0.13, -0.02, 1.65), V(xx - 0.13, -0.02, 1.65)).paint(WOOD[k % 3]))
    p.add(kd.move(1.85, fy - 0.03, Z0 + 0.02))
    win = Part()
    win.add(hp.quad(V(-0.3, 0, 0), V(0.3, 0, 0), V(0.3, 0, 0.45), V(-0.3, 0, 0.45)).paint(col('#2e2622')))
    for k in range(3):
        xx = -0.18 + k * 0.18
        win.add(hp.quad(V(xx - 0.035, -0.02, 0), V(xx + 0.035, -0.02, 0), V(xx + 0.035, -0.02, 0.45), V(xx - 0.035, -0.02, 0.45)).paint(WOOD[1]))
    p.add(win.move(2.72, fy - 0.03, 1.55))
    # 툇마루
    my = fy - 0.12 - 0.42
    p.add(hp.box(4.5, 0.86, 0.12, bottom=True).move(-1.07, my, 0.62).stripes([WOOD[2], WOOD[1]], 0, 0.45, 0.1))
    for x in (-3.15, -1.07, 1.0):
        p.add(hp.box(0.14, 0.14, 0.27, top_cap=False).move(x, my - 0.3, Z0).paint(WOOD[0]))
    # 굴뚝
    ch = Part()
    ch.add(hp.box(0.55, 0.55, 1.5, top=(0.78, 0.78)).paint(col('#b58d60')).vary(rng, 0.04))
    ch.add(hp.box(0.5, 0.5, 0.12, bottom=True).move(0, 0, 1.5).paint(col('#6d5a48')))
    p.add(ch.move(3.55, HY + 1.2, Z0))
    # 볏짚 지붕
    a, b, zr, n = 4.3, 2.95, 2.25, 18
    spec = [(1.00, 1.00, 0.00, 3.6), (1.025, 1.035, 0.30, 3.6), (0.80, 0.74, 1.08, 3.0), (0.53, 0.42, 1.70, 2.6), (0.30, 0.14, 2.0, 2.2)]
    rings = [hp.superring(n, a * sa, b * sb, zr + z, e, 0, HY) for sa, sb, z, e in spec]
    r2 = random.Random(1)
    for ri, rg in enumerate(rings[2:]):
        for q in rg:
            q.x += r2.uniform(-0.07, 0.07)
            q.y += r2.uniform(-0.07, 0.07)
            q.z += r2.uniform(-0.06, 0.06)
    for q in rings[0] + rings[1]:
        q.z += 0.1 * math.sin(q.x * 2.3) * math.cos(q.y * 2.0)   # 살짝 울퉁불퉁한 처마
    roof = hp.loft(rings, True, False, True)
    nb = n

    def roofcol(i, c, nrm):
        band = i // nb
        if band == 0:
            return hp.vary(col('#8a6427'), r2, 0.07)
        if band >= 4:
            return hp.vary(STRAW[4], r2, 0.04)
        return hp.vary(STRAW[band + (1 if r2.random() < 0.3 else 0)], r2, 0.05)
    roof.paint_fn(roofcol)
    p.add(roof)
    inner = hp.superring(n, a * 0.76, b * 0.63, zr + 0.14, 3.6, 0, HY)
    p.add(hp.loft([inner, [q.copy() for q in rings[0]]]).orient((0, 0, -1)).paint(col('#6f5122')))
    # 용마름 (지붕 마루의 땋은 짚)
    zt = zr + 2.0
    rr = []
    for k in range(7):
        x = -1.2 + k * 0.4
        w = 0.2 if k % 2 == 0 else 0.13
        hgt = 0.2 if k % 2 == 0 else 0.13
        rr.append([V(x, HY - w, zt - 0.05), V(x, HY, zt + hgt), V(x, HY + w, zt - 0.05)])
    p.add(hp.loft(rr, True, True, True).orient(lambda c: V(c.x * 0.05, c.y - HY, 0.5)).paint(STRAW[1]).vary(r2, 0.08))
    # 지붕 위 박 + 넝쿨 잎 (지붕 면을 찾아 그 위에 얹는다)
    def on_roof(x, y):
        best = min((i for i in range(len(roof.f)) if roof.normal(i).z > 0.2),
                   key=lambda i: (roof.center(i).x - x) ** 2 + (roof.center(i).y - y) ** 2)
        return roof.center(best), roof.normal(best)
    for (x, y, s) in ((1.7, HY - 1.75, 1.0), (2.55, HY - 1.35, 0.72)):
        c, nrm = on_roof(x, y)
        g = hp.blob(r2, 0.36 * s, 0.36 * s, 0.29 * s, n=9, jit=0.08)
        g.tones([col('#c6d6a4'), col('#dbe7c0'), col('#eef4dc')], r2, 0.4)
        p.add(g.move(*(c + nrm * 0.2 * s)))
    leafc = [col('#3f8a36'), col('#57a843')]
    for k, (x, y, ang) in enumerate(((1.0, HY - 2.0, 20), (2.2, HY - 1.95, -30), (1.9, HY - 1.2, 70), (3.0, HY - 1.0, 10), (0.6, HY - 1.4, 50))):
        c, nrm = on_roof(x, y)
        lf = hp.quad(V(-0.26, -0.12, 0), V(0.0, -0.32, 0), V(0.26, -0.12, 0), V(0, 0.24, 0)).rot('Z', ang)
        tilt = hp.Matrix.Rotation(V(0, 0, 1).angle(nrm), 4, V(0, 0, 1).cross(nrm).normalized())
        lf.xf(tilt).move(*(c + nrm * 0.05))
        p.add(lf.orient(nrm).paint(leafc[k % 2]))
    return p.ground()


# ───────────────────────────── 장승 ─────────────────────────────

def _glyphs(x0, z0, z1, y, n=3):
    """한자처럼 보이는 짙은 획 (실제 글자는 아니다)."""
    g = Part()
    ink = col('#2a211c')
    step = (z1 - z0) / n

    def q(xa, za, xb, zb, xc, zc, xd, zd):
        g.add(hp.quad(V(x0 + xa, y, za), V(x0 + xb, y, zb), V(x0 + xc, y, zc), V(x0 + xd, y, zd)).orient((0, -1, 0)).paint(ink))
    for k in range(n):
        c = z1 - step * (k + 0.5)
        kind = k % 3
        if kind == 0:      # '大' 비슷: 가로획 + 삐침 둘
            q(-0.08, c + 0.03, 0.08, c + 0.03, 0.08, c + 0.065, -0.08, c + 0.065)
            q(-0.085, c - 0.1, -0.05, c - 0.1, 0.015, c + 0.1, -0.015, c + 0.1)
            q(0.05, c - 0.1, 0.085, c - 0.1, 0.015, c + 0.03, -0.005, c + 0.03)
        elif kind == 1:    # '下' 비슷: 가로획 + 세로획 + 점
            q(-0.08, c + 0.065, 0.08, c + 0.065, 0.08, c + 0.1, -0.08, c + 0.1)
            q(-0.018, c - 0.1, 0.018, c - 0.1, 0.018, c + 0.065, -0.018, c + 0.065)
            q(0.03, c - 0.03, 0.075, c - 0.05, 0.085, c - 0.02, 0.04, c + 0.0)
        else:              # '三' 비슷
            q(-0.06, c + 0.07, 0.06, c + 0.07, 0.06, c + 0.1, -0.06, c + 0.1)
            q(-0.05, c - 0.015, 0.05, c - 0.015, 0.05, c + 0.015, -0.05, c + 0.015)
            q(-0.085, c - 0.1, 0.085, c - 0.1, 0.085, c - 0.07, -0.085, c - 0.07)
    return g


def _jangseung(male, rng):
    q = Part()
    wood = [col('#7a5230'), col('#946840'), col('#ab7b4c')]
    carve = col('#d2a870')
    ph = math.radians(-67.5)
    H = 2.42 if male else 2.2
    zf0 = H - 0.95     # 얼굴 아래
    prof = [(0.29, 0.0), (0.25, zf0 - 0.15), (0.3, zf0 + 0.15), (0.3, H)]
    body = hp.lathe(prof, 8, phase=ph, cap_top=True)
    body.tones(wood, rng, 0.7)
    body.paint_fn(lambda i, c, n: carve if (c.z > zf0 and n.y < -0.55) else None)
    q.add(body)
    fy = -0.3 * math.cos(math.radians(22.5))     # 앞 평평한 면
    white, black, redc = col('#f5ecd8'), col('#1f1b1b'), col('#c9382c')
    ez = H - 0.34
    for sx in (-1, 1):
        eye = hp.box(0.15, 0.08, 0.13, top=(0.8, 0.8)).rot('X', 90).move(sx * 0.115, fy + 0.02, ez).paint(white)
        q.add(eye)
        q.add(hp.quad(V(-0.035, 0, -0.04), V(0.035, 0, -0.04), V(0.035, 0, 0.04), V(-0.035, 0, 0.04)).move(sx * 0.105, fy - 0.068, ez).paint(black))
        tilt = (0.07 if male else -0.03) * sx
        b0, b1 = V(sx * 0.03, fy - 0.03, ez + 0.11 - tilt), V(sx * 0.24, fy - 0.01, ez + 0.13 + tilt)
        br = hp.quad(b0, b1, b1 + V(0, 0, 0.06), b0 + V(0, 0, 0.06)).orient((0, -1, 0)).paint(black)
        q.add(br)
    # 코
    nt, nl, nr, tip = V(0, fy, ez + 0.02), V(-0.085, fy, ez - 0.27), V(0.085, fy, ez - 0.27), V(0, fy - 0.17, ez - 0.25)
    nose = Part().add(hp.tri(nt, nl, tip), hp.tri(nt, tip, nr), hp.tri(nl, nr, tip))
    nose.orient(lambda c: c - V(0, fy + 0.05, ez - 0.17)).paint(hp.mul(carve, 0.9))
    q.add(nose)
    # 입 + 이
    mz = ez - 0.45
    mw = 0.3 if male else 0.22
    q.add(hp.quad(V(-mw / 2, fy - 0.012, mz - 0.07), V(mw / 2, fy - 0.012, mz - 0.07), V(mw / 2 + 0.03, fy - 0.012, mz + 0.07), V(-mw / 2 - 0.03, fy - 0.012, mz + 0.07)).paint(redc))
    nt_ = 4 if male else 3
    for k in range(nt_):
        x = (k - (nt_ - 1) / 2) * (mw * 0.8 / nt_)
        q.add(hp.quad(V(x - 0.025, fy - 0.024, mz - 0.01), V(x + 0.025, fy - 0.024, mz - 0.01), V(x + 0.025, fy - 0.024, mz + 0.055), V(x - 0.025, fy - 0.024, mz + 0.055)).paint(white))
    if male:
        # 사모(관모) + 양 날개, 수염
        q.add(hp.prism(8, 0.34, 0.34, 0.1, phase=ph, cap_bottom=True).move(0, 0, H).paint(black))
        q.add(hp.box(0.4, 0.34, 0.26, top=(0.85, 0.85)).move(0, 0.02, H + 0.1).paint(col('#2b2523')))
        q.add(hp.box(0.3, 0.2, 0.16, top=(0.8, 0.8)).move(0, 0.1, H + 0.36).paint(col('#2b2523')))
        for sx in (-1, 1):
            q.add(hp.box(0.3, 0.05, 0.12, bottom=True, top=(1.0, 1.0)).move(sx * 0.36, 0.12, H + 0.16).paint(black))
        q.add(hp.tri(V(-0.07, fy - 0.012, mz - 0.1), V(0, fy - 0.03, mz - 0.4), V(0.07, fy - 0.012, mz - 0.1)).paint(black))
    else:
        # 둥근 머리 + 비녀, 붉은 연지
        q.add(hp.lathe([(0.3, 0.0), (0.24, 0.16), (0.0, 0.26)], 8, phase=ph).move(0, 0, H).tones(wood, rng, 0.5))
        q.add(hp.prism(6, 0.11, 0.08, 0.14).move(0, 0.05, H + 0.22).paint(black))
        q.add(hp.bar((-0.24, 0.05, H + 0.3), (0.24, 0.05, H + 0.3), 0.04, 0.04).paint(col('#f0bf35')))
        for sx in (-1, 1):
            q.add(hp.quad(V(-0.045, 0, -0.045), V(0.045, 0, -0.045), V(0.045, 0, 0.045), V(-0.045, 0, 0.045)).rot('Y', 45).move(sx * 0.17, fy - 0.012, ez - 0.2).orient((0, -1, 0)).paint(redc))
    # 몸통 글씨 판
    fy2 = -0.26 * math.cos(math.radians(22.5))
    pz0, pz1 = 0.35, zf0 - 0.3
    q.add(hp.quad(V(-0.1, fy2 - 0.03, pz0), V(0.1, fy2 - 0.03, pz0), V(0.1, fy2 - 0.012, pz1), V(-0.1, fy2 - 0.012, pz1)).paint(carve))
    q.add(_glyphs(0, pz0 + 0.04, pz1 - 0.04, fy2 - 0.045, 3))
    return q


def jangseung():
    """장승 한 쌍(천하대장군·지하여장군 느낌), 발치에 돌무더기."""
    rng = random.Random(9)
    p = Part()
    p.add(_jangseung(True, rng).rot('Z', 6).move(-0.55, 0, 0))
    p.add(_jangseung(False, rng).rot('Z', -8).move(0.55, 0.05, 0))
    for (x, y, r) in ((-0.98, -0.2, 0.22), (0.0, -0.3, 0.17), (0.98, -0.15, 0.2)):
        p.add(cm.rock(rng, (x, y, 0), (r, r * 0.9, r * 0.75), 7, STONE))
    return p


# ───────────────────────────── 돌담 ─────────────────────────────

def wall():
    """토석담 6 m (X 방향으로 이어 붙일 수 있다): 아래 막돌, 가운데 흙돌벽, 위 기와."""
    rng = random.Random(12)
    p = Part()
    T = 0.36           # 벽 반 두께
    # 아래 막돌 줄
    xs = [-3.0, -2.25, -1.4, -0.75, 0.1, 0.8, 1.55, 2.3, 3.0]
    end_h = {}
    for a, b in zip(xs[:-1], xs[1:]):
        h = rng.uniform(0.46, 0.62)
        if a < -2.99:
            end_h[-1] = h
        if b > 2.99:
            end_h[1] = h
        out = rng.uniform(0.03, 0.09)
        s = hp.box(b - a, 2 * (T + out), h, top=(1.0, 0.94))
        s.drop(lambda i, c, n, a=a, b=b: (n.x > 0.9 and b < 2.99) or (n.x < -0.9 and a > -2.99))   # 이웃 돌에 가려지는 옆면
        s.paint(rng.choice(STONE)).vary(rng, 0.06)
        p.add(s.move((a + b) / 2, 0, 0))
    # 가운데 흙벽: 돌 무늬(색)
    z0, z1, rows, cols_n = 0.45, 1.42, 2, 8
    mudc = [col('#c9a873'), col('#bb9762'), col('#d6b783')]
    for sy in (-1, 1):
        for r in range(rows):
            off = 0.0 if r % 2 == 0 else 0.375
            edges = sorted(set([-3.0, 3.0] + [max(-3.0, min(3.0, -3.0 + off + k * 0.75)) for k in range(cols_n + 1)]))
            for a, b in zip(edges[:-1], edges[1:]):
                za = z0 + (z1 - z0) * r / rows
                zb = z0 + (z1 - z0) * (r + 1) / rows
                c = rng.choice(STONE) if rng.random() < 0.5 else rng.choice(mudc)
                q = hp.quad(V(a, sy * T, za), V(b, sy * T, za), V(b, sy * T, zb), V(a, sy * T, zb)).orient((0, sy, 0))
                p.add(q.paint(hp.vary(c, rng, 0.04)))
    # 기와 지붕 (골 12개)
    hw, rise, zc, ncol = 0.6, 0.42, 1.42, 12
    for sy in (-1, 1):
        for k in range(ncol):
            a = -3.0 + 6.0 * k / ncol
            b = -3.0 + 6.0 * (k + 1) / ncol
            c = TILE[k % 2]
            p.add(hp.quad(V(a, sy * hw, zc), V(b, sy * hw, zc), V(b, 0, zc + rise), V(a, 0, zc + rise)).orient((0, sy, 1)).paint(c))
        p.add(hp.quad(V(-3, sy * hw, zc - 0.1), V(3, sy * hw, zc - 0.1), V(3, sy * hw, zc), V(-3, sy * hw, zc)).orient((0, sy, 0)).paint(TILE_EAVE))
        p.add(hp.quad(V(-3, sy * T, zc - 0.1), V(3, sy * T, zc - 0.1), V(3, sy * hw, zc - 0.1), V(-3, sy * hw, zc - 0.1)).orient((0, 0, -1)).paint(UNDER[1]))
    rd = hp.box(6.0, 0.2, 0.16, top=(1.0, 0.6)).move(0, 0, zc + rise - 0.06)
    p.add(rd.paint(TILE_RIDGE))
    # 양 끝 마구리 (혼자 서 있을 때 속이 보이지 않게). 끝 돌의 옆면과 겹치지 않도록 돌 위에서 시작하고,
    # 오목한 윤곽이라 볼록 조각 셋(몸통, 처마 띠, 박공 삼각형)으로 나눈다.
    for sx in (-1, 1):
        x = sx * 3.0
        zb = end_h[sx]
        d = (sx, 0, 0)
        p.add(hp.quad(V(x, -T, zb), V(x, T, zb), V(x, T, zc - 0.1), V(x, -T, zc - 0.1)).orient(d).paint(mudc[1]))
        p.add(hp.quad(V(x, -hw, zc - 0.1), V(x, hw, zc - 0.1), V(x, hw, zc), V(x, -hw, zc)).orient(d).paint(TILE_EAVE))
        p.add(hp.tri(V(x, -hw, zc), V(x, hw, zc), V(x, 0, zc + rise)).orient(d).paint(TILE[1]))
    return p


# ───────────────────────────── 단풍나무 ─────────────────────────────

def tree_autumn():
    """붉고 주황빛 단풍나무 (약 6 m), 바닥에 떨어진 잎."""
    rng = random.Random(31)
    p = Part()
    p.add(hp.tube([(0, 0, 0), (0.1, 0.0, 0.9), (-0.05, 0.05, 1.9), (0.05, 0, 2.6)], [0.44, 0.3, 0.25, 0.2], n=6, cap_end=False).floor().tones(BARK, rng, 0.5))
    for path, rad in (([(0.0, 0, 2.3), (-0.9, 0.1, 3.0), (-1.7, 0.1, 3.5)], [0.17, 0.12, 0.06]),
                      ([(0.05, 0, 2.5), (0.9, -0.2, 3.2), (1.6, -0.1, 3.9)], [0.16, 0.11, 0.06]),
                      ([(0.0, 0, 2.5), (0.15, 0.5, 3.4), (0.1, 0.7, 4.3)], [0.15, 0.1, 0.05])):
        p.add(hp.tube(path, rad, n=4, cap_end=False).tones(BARK, rng, 0.5))
    clumps = [((-1.9, 0.0, 3.7), (1.45, 1.3, 0.95), 15, AUT_ORA),
              ((1.75, -0.2, 4.0), (1.5, 1.35, 1.0), 15, AUT_RED),
              ((0.0, 0.3, 4.75), (1.9, 1.7, 1.2), 20, AUT_RED),
              ((0.2, -1.3, 3.7), (1.25, 1.05, 0.85), 13, AUT_YEL),
              ((-0.4, 1.3, 4.0), (1.3, 1.1, 0.9), 13, AUT_ORA),
              ((0.5, 0.0, 5.55), (1.2, 1.1, 0.75), 13, AUT_ORA)]
    for c, r, n, pal in clumps:
        p.add(cm.foliage(rng, c, r, n, pal))
    for k in range(9):
        a = rng.uniform(0, 6.28)
        d = rng.uniform(0.9, 2.6)
        s = rng.uniform(0.13, 0.2)
        lf = hp.quad(V(-s, 0, 0), V(0, -s * 0.7, 0), V(s, 0, 0), V(0, s * 0.7, 0)).rot('Z', rng.uniform(0, 180))
        lf.move(math.cos(a) * d, math.sin(a) * d, 0.02).orient((0, 0, 1))
        p.add(lf.paint(rng.choice(AUT_RED[2:] + AUT_YEL[2:])).bake_strength(0.3))
    return p


# ───────────────────────────── 청사초롱 기둥 ─────────────────────────────

def lantern_post():
    """나무 기둥에 청사초롱 두 개 (초롱 몸통은 발광)."""
    rng = random.Random(14)
    p = Part()
    p.add(hp.box(0.6, 0.6, 0.22, top=(0.8, 0.8)).tones(STONE, rng, 0.4))
    p.add(hp.box(0.18, 0.18, 3.25, top=(0.85, 0.85)).move(0, 0, 0.22).paint(WOOD[1]))
    az = 3.0
    p.add(hp.bar((-0.95, 0, az), (0.95, 0, az), 0.12, 0.1).paint(WOOD[0]))
    for sx in (-1, 1):   # 가새
        p.add(hp.bar((sx * 0.09, 0, az - 0.55), (sx * 0.6, 0, az - 0.06), 0.07, 0.07, cap0=False, cap1=False).paint(WOOD[0]))
    p.add(hp.box(0.36, 0.36, 0.08, top=(0.5, 0.5), bottom=True).move(0, 0, 3.47).paint(WOOD_D))
    red, blue, cream = col('#ff5238'), col('#3f86ff'), col('#fff1bd')
    for sx, drop in ((-1, 0.0), (1, 0.14)):
        x = sx * 0.78
        top = az - 0.26 - drop
        L = Part()
        L.add(hp.bar((0, 0, top + 0.02), (0, 0, az - 0.05), 0.025, 0.025, cap0=False, cap1=False).paint(WOOD_D))
        L.add(hp.prism(6, 0.13, 0.17, 0.05, cap_bottom=True).move(0, 0, top - 0.05).paint(WOOD_D))
        prof = [(0.14, 0.0), (0.24, 0.14), (0.25, 0.33), (0.25, 0.39), (0.24, 0.58), (0.14, 0.72)]
        body = hp.lathe(prof, 6, cap_top=False).move(0, 0, top - 0.05 - 0.72)
        bands = [blue, blue, cream, red, red]
        for i in range(len(body.f)):
            body.c[i] = bands[i // 6]
        L.add(body.emit())
        L.add(hp.prism(6, 0.17, 0.13, 0.05, cap_bottom=True, cap_top=False).move(0, 0, top - 0.05 - 0.72 - 0.05).paint(WOOD_D))
        L.add(hp.prism(4, 0.05, 0.0, 0.3).rot('X', 180).move(0, 0, top - 0.87).paint(col('#d9372b')))
        p.add(L.move(x, 0, 0))
    return p


# ───────────────────────────── 장독대 ─────────────────────────────

def onggi():
    """장독대: 크고 작은 옹기 항아리 여섯, 낮은 돌 단."""
    rng = random.Random(21)
    p = Part()
    p.add(hp.box(3.3, 2.3, 0.16, top=(0.96, 0.94)).tones(STONE, rng, 0.5))
    glaze = [col('#3f241b'), col('#573224'), col('#73452d'), col('#93603d')]
    jars = [(-0.95, 0.35, 0.52, 1.15, 6, True), (0.2, 0.45, 0.46, 1.0, 6, True), (1.05, 0.2, 0.36, 0.78, 6, True),
            (-0.35, -0.55, 0.3, 0.62, 5, True), (0.6, -0.6, 0.26, 0.5, 5, False), (-1.2, -0.6, 0.22, 0.42, 5, False)]
    for (x, y, r, h, n, lid) in jars:
        j = Part()
        prof = [(0.58 * r, 0.0), (1.0 * r, 0.42 * h), (0.92 * r, 0.74 * h), (0.6 * r, 0.93 * h), (0.66 * r, 1.0 * h)]
        body = hp.lathe(prof, n, phase=rng.uniform(0, 1), cap_top=not lid)
        body.tones(glaze, rng, 0.6)
        if not lid:
            body.paint_fn(lambda i, c, nn: col('#241511') if nn.z > 0.9 else None)
        j.add(body)
        if lid:
            lp = hp.lathe([(0.74 * r, 1.0 * h), (0.5 * r, 1.0 * h + 0.16 * r), (0.16 * r, 1.0 * h + 0.2 * r)], n, phase=rng.uniform(0, 1))
            j.add(lp.tones(glaze[1:], rng, 0.5))
        p.add(j.move(x, y, 0.16))
    return p


PROPS = [
    dict(id='dirt_choga', fn=choga, budget=1200, ao=(1.0, 0.2), desc='초가집: 돌 기단, 흙벽과 띠살문, 툇마루, 둥근 볏짚 지붕 위에 박 (폭 약 8.8 m)'),
    dict(id='dirt_giwa_gate', fn=giwa_gate, budget=1200, ao=(1.0, 0.2), desc='기와지붕 솟을대문: 붉은 문짝과 금빛 못, 단청 띠, 양옆은 깊이 2 m 의 행랑채 (폭 약 9 m, 깊이 약 3.6 m)'),
    dict(id='dirt_jangseung', fn=jangseung, budget=400, ao=(0.6, 0.25), desc='나무 장승 한 쌍(관모 쓴 대장군·비녀 꽂은 여장군), 발치에 돌무더기 (높이 약 2.9 m)'),
    dict(id='dirt_wall', fn=wall, budget=600, ao=(0.5, 0.22), desc='토석담 6 m 한 토막: 막돌 받침, 흙돌벽, 기와 지붕. X 방향으로 이어 붙인다'),
    dict(id='dirt_tree_autumn', fn=tree_autumn, budget=400, ao=(1.2, 0.22), desc='붉고 주황빛 단풍나무, 바닥에 떨어진 잎 (높이 약 6.3 m)'),
    dict(id='dirt_lantern_post', fn=lantern_post, budget=400, ao=(0.5, 0.2), emit_color=(0.36, 0.27, 0.24), desc='나무 기둥에 청사초롱 두 개, 초롱 몸통이 발광 (높이 약 3.6 m)'),
    dict(id='dirt_onggi', fn=onggi, budget=400, ao=(0.4, 0.22), desc='장독대: 크고 작은 옹기 항아리 여섯과 낮은 돌 단 (폭 약 3.3 m)'),
]

if __name__ == '__main__':
    cm.main('dirt', PROPS)
