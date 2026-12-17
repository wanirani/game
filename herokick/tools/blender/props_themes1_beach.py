#!/usr/bin/env python3
"""props_themes1_beach.py — 모래사장 구장 둘레 소품.

    /opt/hk-venv/bin/python herokick/tools/blender/props_themes1_beach.py [prop_id ...]

Blender 좌표로 만든다: +Z 위, 앞 = -Y (내보내면 glTF +Z 가 앞).
"""
import math, random
import props_themes1_common as cm
from props_themes1_common import hp, Part, V, col

FROND = [col(c) for c in ('#1c7a3e', '#2c9a49', '#4db84f', '#82d458')]
TRUNK = [col('#8a5e38'), col('#c39560')]
COCO = col('#5e3c20')
ROCK = [col(c) for c in ('#6f675b', '#8b8274', '#a89d8a', '#c6bba6')]
WHITE = col('#f7f2e6')
RED = col('#e5463a')
TEAL = col('#14b3ad')
NAVY = col('#2c3e5c')
WOOD = hp.ramp(col('#b98a56'), 3, 0.82, 1.1)
WOOD_D = col('#7a5636')


# ───────────────────────────── 야자수 ─────────────────────────────

def _frond(rng, origin, yaw, L, W, rise, droop, m=4):
    o = V(math.cos(yaw), math.sin(yaw), 0)
    up = V(0, 0, 1)
    side = up.cross(o)
    mids, lefts, rights = [], [], []
    for i in range(m + 1):
        s = i / m
        r = L * (s ** 0.9)
        z = rise * math.sin(min(1.0, s * 1.7) * math.pi / 2) - droop * s * s
        mid = origin + o * r + up * z
        w = W * (math.sin(math.pi * (0.14 + 0.86 * s)) ** 0.8) * (1.0 if i % 2 == 0 else 0.74)
        if i == m:
            w = 0.0
        mids.append(mid)
        lefts.append(mid + side * w - up * (0.5 * w))
        rights.append(mid - side * w - up * (0.5 * w))
    f = Part()
    for i in range(m):
        a = hp.quad(mids[i], mids[i + 1], lefts[i + 1], lefts[i]).paint(FROND[2 + (i % 2)])
        b = hp.quad(mids[i + 1], mids[i], rights[i], rights[i + 1]).paint(FROND[1 + (i % 2)])
        f.add(a, b)
    ctr = origin - up * 0.4
    f.orient(lambda c: (c - ctr) + up * (L * 0.9))
    return hp.double_sided(f, 0.008, FROND[0])


def _palm(seed, H, bend, lean_yaw, n_fr, L, coconuts=3):
    rng = random.Random(seed)
    p = Part()
    d = V(math.cos(lean_yaw), math.sin(lean_yaw), 0)
    segs = 5
    path, rad = [], []
    for i in range(segs + 1):
        t = i / segs
        path.append(d * (bend * t * t) + V(0, 0, H * t * (1 - 0.06 * t)))
        rad.append(0.36 if i == 0 else 0.27 - 0.11 * t)
    trunk = hp.tube(path, rad, n=6, cap_end=True).floor()
    for i in range(len(trunk.f)):
        trunk.c[i] = hp.vary(TRUNK[(i // 6) % 2], rng, 0.05)
    p.add(trunk)
    top = path[-1] + V(0, 0, 0.05)
    p.add(hp.blob(rng, 0.34, 0.34, 0.3, n=8, jit=0.1).tones([FROND[0], FROND[1]], rng, 0.4).move(*top))
    for k in range(n_fr):
        yaw = 2 * math.pi * k / n_fr + rng.uniform(-0.25, 0.25)
        hi = (k % 2 == 0)
        p.add(_frond(rng, top, yaw, L * rng.uniform(0.88, 1.08), 0.62 if hi else 0.56,
                     rise=(1.15 if hi else 0.55) * rng.uniform(0.85, 1.1), droop=(1.5 if hi else 2.0) * rng.uniform(0.9, 1.15)))
    for k in range(coconuts):
        a = lean_yaw + 2.1 * k + 0.5
        p.add(cm.octa(0.2, 0.22).rot('Z', 30 * k).move(top.x + math.cos(a) * 0.28, top.y + math.sin(a) * 0.28, top.z - 0.38).paint(COCO).vary(rng, 0.08))
    return p


def palm_a():
    """키 큰 야자수, 오른쪽으로 휘었다 (높이 약 7.6 m)."""
    return _palm(41, 6.6, 1.7, math.radians(-15), 8, 2.9, 3)


def palm_b():
    """작고 통통한 야자수, 왼쪽 앞으로 휘었다 (높이 약 5.4 m)."""
    return _palm(57, 4.4, 1.2, math.radians(205), 7, 2.5, 2)


# ───────────────────────────── 파라솔 ─────────────────────────────

def parasol():
    """줄무늬 파라솔, 줄무늬 수건, 비치볼 (폭 약 3.8 m)."""
    rng = random.Random(6)
    p = Part()
    # 파라솔 (기둥을 살짝 기울인다)
    u = Part()
    u.add(hp.prism(5, 0.045, 0.04, 2.45, cap_top=False).paint(col('#e9e4d8')))
    n = 8
    rim = hp.ring(n, 1.65, 1.86, phase=math.pi / n)
    mid = hp.ring(n, 0.95, 2.2, phase=math.pi / n)
    top = hp.loft([rim, mid, [V(0, 0, 2.38)]])
    cs = [RED, WHITE]
    for i in range(len(top.f)):
        top.c[i] = cs[(i % n) % 2]
    u.add(hp.double_sided(top, 0.03, 0.72))
    val = hp.loft([[q - V(0, 0, 0.2) for q in rim], rim])
    for i in range(len(val.f)):
        val.c[i] = cs[(i % n + 1) % 2]
    u.add(hp.double_sided(val, 0.008, 0.75))
    u.add(cm.octa(0.08, 0.12).move(0, 0, 2.5).paint(RED))
    u.rot('Y', 9).rot('X', -5)
    p.add(u.move(-0.35, 0.25, 0))
    # 수건
    t = Part()
    w, L, nst = 0.95, 1.95, 6
    tc = [TEAL, WHITE, col('#ffd23f'), WHITE]
    for k in range(nst):
        y0 = -L / 2 + L * k / nst
        y1 = y0 + L / nst
        t.add(hp.quad(V(-w / 2, y0, 0.04), V(w / 2, y0, 0.04), V(w / 2, y1, 0.04), V(-w / 2, y1, 0.04)).paint(tc[k % 4]))
    t.add(hp.box(w, L, 0.04, top_cap=False).paint(hp.mul(WHITE, 0.85)))
    p.add(t.rot('Z', 22).move(1.0, -0.55, 0))
    # 비치볼
    b = hp.icosphere(1, 0.3)
    bc = [RED, WHITE, col('#2f7fe0'), WHITE, col('#ffd23f'), WHITE]

    def ballcol(i, c, nrm):
        if abs(c.z) > 0.24:
            return WHITE
        return bc[int((math.atan2(c.y, c.x) + math.pi) / (2 * math.pi) * 6) % 6]
    b.paint_fn(ballcol)
    p.add(b.rot('X', 25).rot('Y', 15).move(-1.35, -0.95, 0.3))
    return p.ground()


# ───────────────────────────── 고깃배 ─────────────────────────────

def boat():
    """모래 위에 올려 둔 작은 나무 고깃배 (길이 약 5.2 m, 뱃머리 +X)."""
    rng = random.Random(17)
    b = Part()
    #        x     wg    zg    wc    zc    zk
    st = [(-2.3, 0.72, 0.78, 0.55, 0.30, 0.14),
          (-1.0, 0.96, 0.74, 0.72, 0.22, 0.03),
          (0.4, 0.93, 0.76, 0.64, 0.22, 0.00),
          (1.6, 0.62, 0.88, 0.34, 0.32, 0.08),
          (2.65, 0.05, 1.08, 0.03, 0.62, 0.44)]

    def ringo(s, inset=0.0):
        x, wg, zg, wc, zc, zk = s
        k = 1.0 - inset
        dz = inset * 0.75
        zs_ = zg - 0.14
        ws = wg - (wg - wc) * 0.14 / max(1e-6, zg - zc)
        return [V(x, -wg * k, zg), V(x, -ws * k, zs_), V(x, -wc * k, zc + dz), V(x, 0, zk + dz), V(x, wc * k, zc + dz), V(x, ws * k, zs_), V(x, wg * k, zg)]
    outer = [ringo(s) for s in st]
    inner = [ringo(s, 0.1) for s in st]
    inner[-1] = [q + V(-0.12, 0, 0) for q in inner[-1]]
    hull_c = [RED, WHITE, col('#1b8fb0'), col('#1b8fb0'), WHITE, RED]
    sk = hp.loft(outer, closed=False)
    for i in range(len(sk.f)):
        sk.c[i] = hp.vary(hull_c[i % 6], rng, 0.03)
    b.add(sk)
    ins = hp.loft(inner, closed=False).flip()
    for i in range(len(ins.f)):
        ins.c[i] = WOOD[(i // 6) % 2 + 1] if (i % 6) in (2, 3) else WOOD[(i // 6) % 2]
    b.add(ins)
    for i in range(len(st) - 1):     # 뱃전 테두리
        for j in (0, 6):
            b.add(hp.quad(outer[i][j], outer[i + 1][j], inner[i + 1][j], inner[i][j]).orient((0, 0, 1)).paint(WOOD_D))
    b.add(hp.poly(outer[-1]).orient((1, 0, 0)).paint(WOOD_D))                       # 이물 마구리
    b.add(hp.poly(inner[-1]).orient((-1, 0, 0)).paint(WOOD_D))
    b.add(hp.poly(outer[0]).orient((-1, 0, 0)).paint(hull_c[2]))                    # 고물판 바깥
    b.add(hp.poly([q + V(0.1, 0, 0) for q in inner[0]]).orient((1, 0, 0)).paint(WOOD[0]))
    b.add(hp.quad(outer[0][0], outer[0][6], inner[0][6] + V(0.1, 0, 0), inner[0][0] + V(0.1, 0, 0)).orient((0, 0, 1)).paint(WOOD_D))
    for x, w in ((-1.15, 0.86), (0.5, 0.82)):      # 가로 널(앉는 자리)
        b.add(hp.box(0.34, 2 * w, 0.06, bottom=True).move(x, 0, 0.5).paint(WOOD[2]))
    # 돛대 + 말아 둔 돛
    b.add(hp.prism(5, 0.07, 0.045, 2.9).move(0.55, 0, 0.3).paint(WOOD_D))
    b.add(hp.bar((-1.7, 0, 1.55), (0.5, 0, 1.75), 0.06, 0.06).paint(WOOD_D))
    sail = hp.tube([(-1.6, 0, 1.44), (-0.6, 0, 1.5), (0.4, 0, 1.62)], [0.1, 0.16, 0.12], n=5, cap_start=True)
    b.add(sail.tones([col('#d8cdb2'), col('#efe6cf'), col('#fbf5e4')], rng, 0.5))
    pen = hp.tri(V(0, 0, 0), V(-0.6, 0, -0.14), V(0, 0, -0.3)).paint(RED)
    b.add(hp.double_sided(pen, 0.008, 0.8).move(0.55, 0, 3.15))
    # 그물 더미 + 부표
    net = hp.blob(rng, 0.42, 0.5, 0.2, n=10, jit=0.15, flat_bottom=-0.3).tones([col('#2a7f86'), col('#3aa3a0'), col('#59c2b8')], rng, 0.5)
    b.add(net.move(1.5, 0, 0.42))
    for (x, y, c) in ((1.75, 0.2, col('#ff8a2a')), (1.3, -0.25, col('#ffd23f'))):
        b.add(cm.octa(0.13, 0.14).move(x, y, 0.62).paint(c))
    b.rot('X', 11)
    p = Part().add(b)
    # 받침 통나무 + 노
    p.add(hp.prism(6, 0.16, 0.16, 1.9, cap_bottom=True).rot('X', 90).move(-1.2, 0.95, 0.16).tones(WOOD, rng, 0.5))
    oar = Part()
    oar.add(hp.bar((0, 0, 0), (2.3, 0, 0), 0.05, 0.05).paint(WOOD[1]))
    oar.add(hp.box(0.6, 0.2, 0.03, bottom=True).move(2.6, 0, -0.015).paint(WOOD[2]))
    p.add(oar.rot('Y', -17).rot('Z', 8).move(-1.6, -1.25, 0.1))
    p.floor()
    return p.ground()


# ───────────────────────────── 등대 ─────────────────────────────

def lighthouse():
    """빨강·하양 줄무늬 등대 (높이 약 15 m), 등불과 창문이 발광."""
    rng = random.Random(19)
    p = Part()
    for (x, y, rx, ry, rz, n) in ((-2.6, -1.3, 1.5, 1.2, 1.0, 14), (2.4, -1.8, 1.3, 1.1, 0.8, 12), (3.0, 1.0, 1.4, 1.2, 1.1, 13),
                                  (-2.8, 1.6, 1.2, 1.3, 0.9, 12), (0.3, 3.0, 1.5, 1.0, 0.8, 12), (-0.6, -3.0, 1.0, 0.8, 0.5, 10)):
        p.add(cm.rock(rng, (x, y, 0), (rx, ry, rz), n, ROCK))
    ph = math.pi / 8
    p.add(hp.prism(8, 2.9, 2.5, 1.1, phase=ph).tones(ROCK[1:], rng, 0.5))
    zs = [1.1, 3.5, 5.9, 8.3, 10.7]

    def rad(z):
        return 2.0 - (z - 1.1) / 9.6 * 0.7
    tower = hp.lathe([(rad(z), z) for z in zs], 8, phase=ph, cap_top=False)
    band = [WHITE, RED, WHITE, RED]
    for i in range(len(tower.f)):
        tower.c[i] = hp.vary(band[i // 8], rng, 0.025)
    p.add(tower)
    # 회랑
    p.add(hp.lathe([(1.3, 10.7), (2.05, 11.0)], 8, phase=ph, cap_top=True).paint(NAVY))
    rail = hp.lathe([(2.05, 11.0), (2.05, 11.6), (2.08, 11.6), (2.08, 11.72), (1.9, 11.72), (1.93, 11.0)], 8, phase=ph, cap_top=False)
    rc = [col('#f0ebe0'), NAVY, NAVY, NAVY, col('#d9d3c6')]
    for i in range(len(rail.f)):
        rail.c[i] = rc[i // 8]
    p.add(rail)
    # 등실
    p.add(hp.prism(8, 1.1, 1.1, 0.3, phase=ph, cap_top=False).move(0, 0, 11.0).paint(NAVY))
    glass = hp.prism(8, 1.02, 1.02, 1.5, phase=ph, cap_top=False).move(0, 0, 11.3)
    for i in range(len(glass.f)):
        glass.c[i] = col('#fff3b0') if i % 2 == 0 else col('#ffd86a')
    p.add(glass.emit())
    p.add(hp.lathe([(1.45, 12.8), (0.0, 14.2)], 8, phase=ph, cap_bottom=True).tones(hp.ramp(col('#c23a2c'), 3, 0.8, 1.1), rng, 0.5))
    p.add(hp.prism(4, 0.05, 0.05, 0.6).move(0, 0, 14.15).paint(NAVY))
    p.add(cm.octa(0.2, 0.22).move(0, 0, 14.85).paint(col('#f0bf35')))
    # 문 + 계단
    ap = math.cos(ph)

    def fy(z):
        return -rad(z) * ap - 0.03
    door = Part()
    door.add(hp.quad(V(-0.55, fy(1.1) - 0.02, 1.1), V(0.55, fy(1.1) - 0.02, 1.1), V(0.55, fy(3.1) - 0.02, 3.1), V(-0.55, fy(3.1) - 0.02, 3.1)).paint(NAVY))
    door.add(hp.quad(V(-0.4, fy(1.1) - 0.05, 1.1), V(0.4, fy(1.1) - 0.05, 1.1), V(0.4, fy(2.85) - 0.05, 2.85), V(-0.4, fy(2.85) - 0.05, 2.85)).paint(col('#b5522f')))
    p.add(door)
    p.add(hp.box(1.6, 1.0, 0.55).move(0, -2.9, 0).tones(ROCK[2:], rng, 0.3))
    p.add(hp.box(1.6, 0.6, 1.1).move(0, -2.5, 0).tones(ROCK[2:], rng, 0.3))
    # 창문 (발광)
    for (z, ang) in ((5.0, -90), (8.9, -90), (6.9, 0), (6.9, 180), (4.2, 90), (8.4, 90)):
        w = Part()
        w.add(hp.quad(V(-0.32, fy(z - 0.45) - 0.0, z - 0.45), V(0.32, fy(z - 0.45), z - 0.45), V(0.32, fy(z + 0.45), z + 0.45), V(-0.32, fy(z + 0.45), z + 0.45)).paint(NAVY))
        w.add(hp.quad(V(-0.2, fy(z - 0.33) - 0.025, z - 0.33), V(0.2, fy(z - 0.33) - 0.025, z - 0.33), V(0.2, fy(z + 0.33) - 0.025, z + 0.33), V(-0.2, fy(z + 0.33) - 0.025, z + 0.33)).paint(col('#ffe08a')).emit())
        p.add(w.rot('Z', ang + 90))
    return p


# ───────────────────────────── 갯바위 ─────────────────────────────

def beach_rock():
    """갯바위 무더기: 젖은 밑동, 불가사리 (폭 약 4.5 m)."""
    rng = random.Random(27)
    p = Part()
    wet = col('#55665c')
    for (x, y, rx, ry, rz, n) in ((0.0, 0.2, 1.6, 1.3, 1.5, 22), (-1.5, -0.4, 1.0, 0.9, 0.8, 14), (1.5, -0.5, 1.1, 0.9, 0.95, 15),
                                  (0.5, -1.3, 0.7, 0.6, 0.45, 10), (-0.7, 1.3, 0.8, 0.7, 0.6, 11), (2.1, 0.7, 0.5, 0.45, 0.35, 8)):
        r = cm.rock(rng, (x, y, 0), (rx, ry, rz), n, ROCK)
        r.paint_fn(lambda i, c, nrm: hp.vary(wet, rng, 0.05) if (c.z < 0.22 and nrm.z < 0.6) else None)
        p.add(r)
    # 불가사리
    star = Part()
    for k in range(5):
        a0 = 2 * math.pi * k / 5
        a1 = a0 + math.pi / 5
        a2 = a0 - math.pi / 5
        star.add(hp.quad(V(0, 0, 0.05), V(math.cos(a2) * 0.1, math.sin(a2) * 0.1, 0.02), V(math.cos(a0) * 0.3, math.sin(a0) * 0.3, 0.0), V(math.cos(a1) * 0.1, math.sin(a1) * 0.1, 0.02)))
    star.orient((0, 0, 1)).paint(col('#ff7a3a')).bake_strength(0.5)
    p.add(star.rot('Z', 20).move(0.6, -2.0, 0.02))
    return p.ground()


# ───────────────────────────── 안전요원 망루 ─────────────────────────────

def hut():
    """기둥 위 안전요원 오두막: 줄무늬 차양 지붕, 구명튜브, 깃발, 경사로 (높이 약 5.6 m)."""
    rng = random.Random(33)
    p = Part()
    ZD = 2.3
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.add(hp.bar((sx * 1.98, sy * 1.98, -0.2), (sx * 1.65, sy * 1.65, ZD - 0.16), 0.2, 0.2, cap0=False, cap1=False, up=(0, 1, 0)).paint(WOOD[0]))
    for sx in (-1, 1):       # 옆 X 가새
        p.add(hp.bar((sx * 1.8, -1.75, 0.35), (sx * 1.7, 1.7, ZD - 0.3), 0.09, 0.09, cap0=False, cap1=False).paint(WOOD_D))
        p.add(hp.bar((sx * 1.8, 1.75, 0.35), (sx * 1.7, -1.7, ZD - 0.3), 0.09, 0.09, cap0=False, cap1=False).paint(WOOD_D))
    p.add(hp.bar((-1.75, 1.8, 0.35), (1.7, 1.7, ZD - 0.3), 0.09, 0.09, cap0=False, cap1=False).paint(WOOD_D))
    p.add(hp.bar((1.75, 1.8, 0.35), (-1.7, 1.7, ZD - 0.3), 0.09, 0.09, cap0=False, cap1=False).paint(WOOD_D))
    deck = hp.box(3.9, 3.9, 0.16, bottom=True).move(0, 0, ZD - 0.16)
    deck.paint_fn(lambda i, c, n: WOOD[2] if n.z > 0.5 else WOOD[0])
    p.add(deck)
    # 오두막
    CY = 0.6
    p.add(hp.box(2.9, 2.5, 0.75, top_cap=False).move(0, CY, ZD).paint(TEAL))
    p.add(hp.box(2.9, 2.5, 1.25, top_cap=False).move(0, CY, ZD + 0.75).paint(WHITE))
    fyw = CY - 1.25
    p.add(hp.quad(V(-0.95, fyw - 0.02, ZD), V(-0.15, fyw - 0.02, ZD), V(-0.15, fyw - 0.02, ZD + 1.65), V(-0.95, fyw - 0.02, ZD + 1.65)).paint(col('#0c8580')))
    p.add(hp.quad(V(-0.8, fyw - 0.035, ZD + 0.95), V(-0.3, fyw - 0.035, ZD + 0.95), V(-0.3, fyw - 0.035, ZD + 1.5), V(-0.8, fyw - 0.035, ZD + 1.5)).paint(col('#bfeaf2')))
    for sx in (-1, 1):       # 옆 창
        q = hp.quad(V(sx * 1.47, CY - 0.6, ZD + 0.9), V(sx * 1.47, CY + 0.6, ZD + 0.9), V(sx * 1.47, CY + 0.6, ZD + 1.6), V(sx * 1.47, CY - 0.6, ZD + 1.6))
        p.add(q.orient((sx, 0, 0)).paint(NAVY))
        q2 = hp.quad(V(sx * 1.485, CY - 0.5, ZD + 1.0), V(sx * 1.485, CY + 0.5, ZD + 1.0), V(sx * 1.485, CY + 0.5, ZD + 1.5), V(sx * 1.485, CY - 0.5, ZD + 1.5))
        p.add(q2.orient((sx, 0, 0)).paint(col('#bfeaf2')))
    # 구명튜브
    ring_ = Part()
    for k in range(8):
        a0, a1 = 2 * math.pi * k / 8, 2 * math.pi * (k + 1) / 8
        ring_.add(hp.quad(V(math.cos(a0) * 0.2, 0, math.sin(a0) * 0.2), V(math.cos(a0) * 0.42, 0, math.sin(a0) * 0.42),
                          V(math.cos(a1) * 0.42, 0, math.sin(a1) * 0.42), V(math.cos(a1) * 0.2, 0, math.sin(a1) * 0.2)).paint(RED if k % 2 == 0 else WHITE))
    p.add(ring_.orient((0, -1, 0)).move(0.75, fyw - 0.04, ZD + 1.15))
    # 지붕: 뒤로 기운 차양, 빨강·하양 줄무늬
    yf, yb, zf, zb, hx, th = CY - 2.2, CY + 1.6, ZD + 2.65, ZD + 2.05, 1.85, 0.14
    ncol = 7
    for k in range(ncol):
        xa = -hx + 2 * hx * k / ncol
        xb = xa + 2 * hx / ncol
        p.add(hp.quad(V(xa, yf, zf), V(xb, yf, zf), V(xb, yb, zb), V(xa, yb, zb)).paint(RED if k % 2 == 0 else WHITE))
    und = hp.quad(V(-hx, yf, zf - th), V(hx, yf, zf - th), V(hx, yb, zb - th), V(-hx, yb, zb - th)).orient((0, 0, -1)).paint(hp.mul(WOOD[1], 0.8))
    p.add(und)
    p.add(hp.quad(V(-hx, yf, zf - th), V(hx, yf, zf - th), V(hx, yf, zf), V(-hx, yf, zf)).orient((0, -1, 0)).paint(col('#c93a30')))
    p.add(hp.quad(V(-hx, yb, zb - th), V(hx, yb, zb - th), V(hx, yb, zb), V(-hx, yb, zb)).orient((0, 1, 0)).paint(col('#c93a30')))
    for sx in (-1, 1):
        p.add(hp.quad(V(sx * hx, yf, zf - th), V(sx * hx, yb, zb - th), V(sx * hx, yb, zb), V(sx * hx, yf, zf)).orient((sx, 0, 0)).paint(col('#c93a30')))
        # 벽 위 삼각 틈 메우기
        p.add(hp.poly([V(sx * 1.45, CY - 1.25, ZD + 2.0), V(sx * 1.45, CY + 1.25, ZD + 2.0), V(sx * 1.45, CY + 1.25, ZD + 2.0 + 0.0), V(sx * 1.45, CY - 1.25, ZD + 2.42)]).orient((sx, 0, 0)).paint(WHITE))
    p.add(hp.quad(V(-1.45, fyw, ZD + 2.0), V(1.45, fyw, ZD + 2.0), V(1.45, fyw, ZD + 2.42), V(-1.45, fyw, ZD + 2.42)).orient((0, -1, 0)).paint(WHITE))
    for sx in (-1, 1):       # 차양 받침 기둥
        p.add(hp.bar((sx * 1.75, -1.75, ZD), (sx * 1.75, -1.75, ZD + 2.46), 0.1, 0.1, cap0=False, cap1=False, up=(0, 1, 0)).paint(WHITE))
    # 난간
    zr = ZD + 0.95
    posts = [(-1.85, -1.85), (1.85, -1.85), (-0.65, -1.85), (0.65, -1.85), (-1.85, -0.7), (1.85, -0.7)]
    for (x, y) in posts[2:]:
        p.add(hp.bar((x, y, ZD), (x, y, zr), 0.09, 0.09, cap0=False, cap1=False, up=(0, 1, 0)).paint(WHITE))
    for a, b in (((-1.85, -1.85), (-0.65, -1.85)), ((0.65, -1.85), (1.85, -1.85)), ((-1.85, -1.85), (-1.85, -0.65)), ((1.85, -1.85), (1.85, -0.65))):
        p.add(hp.bar((a[0], a[1], zr), (b[0], b[1], zr), 0.1, 0.08).paint(TEAL))
        p.add(hp.bar((a[0], a[1], ZD + 0.48), (b[0], b[1], ZD + 0.48), 0.06, 0.06, cap0=False, cap1=False).paint(WHITE))
    # 경사로
    y0, y1 = -1.95, -4.5
    for sx in (-1, 1):
        p.add(hp.bar((sx * 0.5, y0, ZD - 0.08), (sx * 0.5, y1 - 0.2, -0.18), 0.1, 0.16, cap0=False).paint(WOOD[0]))
    for k in range(6):
        t = (k + 0.5) / 6
        y = y0 + (y1 - y0) * t
        z = (ZD - 0.08) * (1 - t) + 0.1
        p.add(hp.box(0.9, 0.2, 0.05, bottom=False).move(0, y, z).paint(WOOD[2]))
    # 깃발 (빨강·노랑)
    fx, fy_, fz = 1.55, CY + 1.3, zb + 0.05
    p.add(hp.prism(4, 0.035, 0.035, 1.5).move(fx, fy_, fz).paint(WHITE))
    fl = Part()
    fl.add(hp.quad(V(0, 0, 1.15), V(-0.85, 0.04, 1.15), V(-0.85, 0.04, 1.45), V(0, 0, 1.45)).paint(RED))
    fl.add(hp.quad(V(0, 0, 0.85), V(-0.85, -0.04, 0.85), V(-0.85, 0.04, 1.15), V(0, 0, 1.15)).paint(col('#ffd23f')))
    p.add(hp.double_sided(fl.orient((0, -1, 0)), 0.008, 0.82).move(fx, fy_, fz))
    p.floor()
    return p.ground()


PROPS = [
    dict(id='beach_palm_a', fn=palm_a, budget=400, ao=(1.0, 0.18), desc='키 큰 야자수, 오른쪽으로 휜 줄기와 코코넛 (높이 약 7.8 m)'),
    dict(id='beach_palm_b', fn=palm_b, budget=400, ao=(1.0, 0.18), desc='작고 통통한 야자수, 왼쪽으로 휜 줄기 (높이 약 5.5 m)'),
    dict(id='beach_parasol', fn=parasol, budget=400, ao=(0.3, 0.15), desc='빨강·하양 줄무늬 파라솔, 줄무늬 수건, 비치볼 (폭 약 3.5 m)'),
    dict(id='beach_boat', fn=boat, budget=600, ao=(0.5, 0.2), desc='모래 위에 올려 둔 작은 나무 고깃배: 돛대와 말아 둔 돛, 그물·부표, 노 (길이 약 5.3 m, 뱃머리 +X)'),
    dict(id='beach_lighthouse', fn=lighthouse, budget=1200, ao=(1.5, 0.2), desc='빨강·하양 줄무늬 등대와 갯바위 받침, 등불·창문 발광 (높이 약 15 m)'),
    dict(id='beach_rock', fn=beach_rock, budget=400, ao=(0.5, 0.2), desc='갯바위 무더기, 젖은 밑동과 불가사리 (폭 약 4.8 m)'),
    dict(id='beach_hut', fn=hut, budget=1200, ao=(0.8, 0.18), desc='기둥 위 안전요원 오두막: 줄무늬 차양 지붕, 구명튜브, 깃발, 경사로 (높이 약 5.8 m)'),
]

if __name__ == '__main__':
    cm.main('beach', PROPS)
