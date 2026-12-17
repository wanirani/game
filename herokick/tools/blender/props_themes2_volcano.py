#!/usr/bin/env python3
"""props_themes2_volcano.py — 화산 구장 둘레 소품 (검은 현무암 + 빛나는 용암).

    /opt/hk-venv/bin/python herokick/tools/blender/props_themes2_volcano.py [prop_id ...]

Blender 좌표로 만든다: +Z 위, 앞 = -Y (내보내면 glTF +Z 가 앞).
빛나는 곳(용암·균열)은 모두 'hk_emit' 머티리얼로 들어간다.
"""
import math, random
import props_themes2_common as cm
from props_themes2_common import hp, Part, V, col

# 아트 리뷰: 바닥(#2B2529~#3A3238)·둘레(#1E1A1D)보다 밝은 면이 또렷이 뜨도록 밝은 단계를 올리고 따뜻하게 했다.
BASALT = cm.pal('#1f1820', '#31252f', '#493644', '#694a55', '#906660')
ASH = cm.pal('#3b2c30', '#563a3b', '#754f48', '#986d5e')
LAVA = cm.pal('#b81a08', '#f03c0c', '#ff6a14', '#ff9a22', '#ffc940', '#fff0a0')     # 식은 붉은빛 → 흰빛
CRUST = cm.pal('#170f13', '#24161a', '#36201f', '#4a2a25')
CHAR = cm.pal('#1a1517', '#2a2225', '#3f3437', '#5e4d4e', '#8a756f')
SMOKE = cm.pal('#3a3038', '#52444b', '#705c60', '#917877')
EMBER_TINT = col('#8a2a14')
LIMB_FAT = 1.45


def _lava_paint(part, lo, hi, rng=None, pair=1):
    """띠의 면을 차례로 lo → hi 용암 색으로 칠한다. pair: 한 마디에 든 면 수(cm.seam 은 2)."""
    n = len(part.f)
    steps = max(1, (n + pair - 1) // pair)
    for i in range(n):
        t = (i // pair) / max(1, steps - 1)
        k = lo + (hi - lo) * t
        k0 = max(0, min(len(LAVA) - 1, int(math.floor(k))))
        k1 = max(0, min(len(LAVA) - 1, k0 + 1))
        c = hp.mix(LAVA[k0], LAVA[k1], k - math.floor(k))
        part.c[i] = hp.vary(c, rng, 0.04, 0.004) if rng else c
    return part.emit()


# ───────────────────────────── 화산 (배경) ─────────────────────────────

def cone():
    """멀리 놓는 활화산 배경: 빛나는 분화구와 용암 분수, 산비탈을 타고 흐르는 용암 줄기, 연기 (폭 약 60 m, 높이 약 30 m)."""
    rng = random.Random(202)
    p = Part()
    n = 16
    RX, RY, H = 30.0, 13.0, 25.0
    prof = [(1.0, 0.0), (0.77, 0.13), (0.54, 0.35), (0.35, 0.61), (0.225, 0.85), (0.17, 1.0)]
    star = [1.0 + (-0.07 if i % 2 == 0 else 0.075) + rng.uniform(-0.03, 0.03) for i in range(n)]      # 짝수 = 골, 홀수 = 능선
    ang = [-math.pi / 2 + 2 * math.pi * (i + rng.uniform(-0.18, 0.18)) / n for i in range(n)]
    notch = [0.0] * n
    for i, d in ((0, 0.085), (2, 0.05), (4, 0.06), (10, 0.075), (8, 0.05)):
        notch[i] = d
    rings = []
    for k, (rf, hf) in enumerate(prof):
        rg = []
        for i in range(n):
            s_ = 1.0 + (star[i] - 1.0) * (0.55 if k == 0 else (1.0 if k < 5 else 0.5))
            z = H * hf
            if 0 < k < 5:
                z *= 1.0 + rng.uniform(-0.03, 0.03) + (-0.035 if i % 2 == 0 else 0.03)
            if k == 5:
                z = H * (1.0 - notch[i] + rng.uniform(-0.012, 0.02))
            rg.append(V(math.cos(ang[i]) * RX * rf * s_, math.sin(ang[i]) * RY * rf * s_, z))
        rings.append(rg)
    body = hp.loft(rings)

    def paint(i, c, nrm):
        band, j = i // n, i % n
        lit = nrm.x * 0.5 - nrm.y * 0.5 + nrm.z * 0.4
        base = BASALT[1 + (1 if lit > 0.25 else 0) + (1 if lit > 0.6 else 0) + (1 if rng.random() < 0.18 else 0)]
        if band == 0:
            base = hp.mix(base, ASH[1], 0.5)
        heat = max(0.0, (c.z / H - 0.55)) * 1.1                 # 꼭대기로 갈수록 달아오른 붉은 기
        return hp.vary(hp.mix(base, EMBER_TINT, min(0.55, heat)), rng, 0.05, 0.006)
    body.paint_fn(paint).bake_strength(0.9)
    p.add(body)
    # 분화구 안쪽 + 용암 호수 (발광)
    zl = H * 0.83
    inner = [V(q.x * 0.6, q.y * 0.6, zl) for q in rings[5]]
    wall = hp.loft([rings[5], inner]).orient(lambda c: V(-c.x, -c.y, 30.0))
    for i in range(len(wall.f)):
        wall.c[i] = hp.vary(LAVA[1 + (i % 2)], rng, 0.05)
    p.add(wall.emit())
    lake = hp.loft([inner, [V(0, 0, zl)]]).orient((0, 0, 1))
    for i in range(len(lake.f)):
        lake.c[i] = hp.vary(LAVA[3 + (i % 2)], rng, 0.04)
    p.add(lake.emit())
    # 용암 분수 + 튀어 오르는 불덩이
    jet = hp.loft([hp.ring(5, 2.1, zl), hp.ring(5, 1.5, H + 1.2, phase=0.5), hp.ring(5, 0.75, H + 3.4, phase=0.2), [V(0.4, 0, H + 5.6)]])
    _lava_paint(jet, 5.0, 2.6)
    for i in range(len(jet.f)):
        jet.c[i] = LAVA[5 - min(3, i // 5)] if i < 15 else LAVA[2]
    p.add(jet)
    for (x, y, z, s_, k) in ((-3.4, -0.5, H + 2.6, 0.55, 3), (3.0, -0.8, H + 3.8, 0.5, 4), (1.2, 0.5, H + 6.9, 0.42, 4),
                             (-1.6, -0.6, H + 5.2, 0.4, 5), (5.2, 0.0, H + 1.2, 0.45, 2), (-5.6, 0.2, H + 0.4, 0.4, 2)):
        p.add(cm.octa(s_, s_ * 1.5).rot('X', rng.uniform(-40, 40)).rot('Y', rng.uniform(-40, 40)).move(x, y, z).paint(LAVA[k]).emit())
    # 용암 줄기: 테의 낮은 곳에서 넘쳐 비탈의 골을 따라 내려간다
    streams = [
        ([(5, 0.0), (4, 0.14), (3, -0.16), (2, 0.18), (1, -0.12), (0, 0.15)], 2.0, 5.0, 0.6),
        ([(3, -0.16), (2, -0.5), (1, -0.8)], 1.4, 3.2, 0.8),
        ([(5, 10.0), (4, 10.18), (3, 9.84), (2, 10.15), (1, 9.8)], 1.8, 5.0, 1.0),
        ([(2, 10.15), (1, 10.5), (0, 10.3)], 1.3, 2.6, 0.5),
        ([(5, 4.0), (4, 3.86), (3, 4.18), (2, 3.84), (1, 4.2)], 1.7, 5.0, 1.0),
        ([(5, 2.0), (4, 2.16), (3, 1.84), (2, 2.14)], 1.3, 4.2, 1.6),
        ([(5, 8.0), (4, 8.16), (3, 7.84), (2, 8.2)], 1.5, 4.6, 1.4),
    ]
    for path, w, hi, lo in streams:
        ws = [w * (1.0 - 0.45 * i / (len(path) - 1)) for i in range(len(path))]
        rb = cm.seam(rings, path, ws, eps=0.22, taper=(1.0, 0.25))
        p.add(_lava_paint(rb, hi, lo, pair=2))
    # 연기 기둥: 서로 겹친 덩이가 위로 갈수록 커지며 한쪽으로 흐른다 (아래는 용암빛에 물든다)
    plume = [(0.6, 0.3, H + 6.6, 2.3), (2.2, 0.6, H + 9.4, 3.0), (4.6, 0.9, H + 12.4, 3.8), (8.2, 1.2, H + 14.8, 4.6), (12.6, 1.5, H + 16.0, 4.0)]
    for k, (x, y, z, r) in enumerate(plume):
        b = hp.blob(rng, r * 1.2, r * 0.95, r * 0.85, n=10, radial=(0.92, 1.08), jit=0.12)
        b.tones(SMOKE[min(2, k // 2):], rng, 0.5)
        glow_t = max(0.0, 0.6 - 0.16 * k)
        b.paint_fn(lambda i, c, nrm, g=glow_t: hp.mix(SMOKE[1], col('#b4481a'), g) if nrm.z < -0.35 and g > 0 else None)
        p.add(b.move(x, y, z))
    # 발치의 바위 언덕
    for (x, y, rx, ry, h, seed) in ((-22.0, -8.5, 6.5, 3.4, 3.6, 1), (17.5, -9.5, 7.5, 3.2, 3.0, 2), (-3.0, -11.8, 5.0, 2.4, 1.8, 3)):
        r2 = random.Random(seed)
        m = cm.mound(r2, rx, ry, h, n=7, palette=None, rings=(1.0, 0.6, 0.25), power=0.9, jit=0.16, cx=x, cy=y)
        m.tones(BASALT[:4], r2, 0.6)
        p.add(m)
    return p


# ───────────────────────────── 현무암 기둥 ─────────────────────────────

def _column(rng, x, y, r, h, tilt, yaw):
    """육각 주상절리 기둥 하나: 비스듬히 잘린 윗면, 키 큰 기둥은 가운데에 마디가 있다.
    (Part, [밑 고리, 윗 고리]) 를 돌려준다."""
    ph = rng.uniform(0, 1.0)
    a = hp.ring(6, r, 0.0, phase=ph)
    b = hp.ring(6, r * rng.uniform(0.86, 0.96), h, phase=ph)
    d = V(math.cos(yaw), math.sin(yaw), 0)
    for q in b:
        q.z += tilt * (q.x * d.x + q.y * d.y)
    rings = [a, b]
    if h > 5.0:                                         # 마디: 위쪽 토막이 살짝 틀어져 얹혔다
        zm = h * rng.uniform(0.42, 0.6)
        m0 = hp.ring(6, r * 0.97, zm, phase=ph)
        m1 = hp.ring(6, r * 0.9, zm + 0.02, phase=ph + 0.16)
        for q in m0 + m1:
            q.z += 0.12 * (q.x * d.y - q.y * d.x)
        b2 = hp.ring(6, r * rng.uniform(0.8, 0.88), h, phase=ph + 0.16)
        for q0, q in zip(b, b2):
            q.z += tilt * (q.x * d.x + q.y * d.y)
        rings = [a, m0, m1, b2]
    c = hp.loft(rings, True, False, True)
    for i in range(len(c.f)):
        nrm = c.normal(i)
        if nrm.z > 0.5:
            c.c[i] = hp.vary(BASALT[4], rng, 0.05)                      # 윗면은 밝다
        else:
            lit = nrm.x * 0.35 - nrm.y * 0.6
            up = 1 if (len(rings) == 4 and c.center(i).z > rings[1][0].z) else 0
            c.c[i] = hp.vary(BASALT[min(4, 1 + (1 if lit > 0.1 else 0) + (1 if lit > 0.55 else 0) + up)], rng, 0.05, 0.006)
    off = V(x, y, 0)
    return c.move(x, y, 0), [[q + off for q in rings[0]], [q + off for q in rings[1]]], (rings[1][0].z if len(rings) == 4 else h)


def spire_a():
    """현무암 주상절리 기둥 무더기: 기둥 사이 틈과 금에서 용암빛이 샌다 (높이 약 7.5 m)."""
    rng = random.Random(31)
    p = Part()
    spec = [  # x, y, r, h
        (0.0, 0.25, 0.78, 7.4), (-1.15, -0.2, 0.7, 5.6), (1.1, -0.05, 0.72, 4.9), (0.1, -1.0, 0.66, 3.7),
        (-0.75, 0.95, 0.66, 6.3), (0.9, 1.0, 0.64, 3.2), (-2.05, 0.5, 0.58, 2.6), (2.1, 0.55, 0.56, 1.9),
        (-1.2, -1.25, 0.56, 1.7), (1.25, -1.2, 0.54, 2.4), (2.0, -0.7, 0.46, 0.9), (0.1, 1.45, 0.64, 4.4),
    ]
    cols_ = []
    for (x, y, r, h) in spec:
        c, rg, hseg = _column(rng, x, y, r, h, rng.uniform(0.25, 0.6), rng.uniform(0, 6.28))
        p.add(c)
        cols_.append((x, y, r, hseg, rg))
    # 기둥 사이 틈에서 올라오는 불빛: 가운데 숨은 발광 심지
    core = hp.loft([hp.ring(6, 1.25, 0.02), hp.ring(6, 0.9, 1.7, phase=0.4), hp.ring(6, 0.5, 3.3)], True, False, True)
    _lava_paint(core, 2.0, 4.0)
    p.add(core.move(-0.05, 0.0, 0))
    # 기둥 면의 금 (지그재그). 높이는 기둥 아래 토막 높이에 대한 비율
    cracks = ((0, 4.0, (0.25, 0.55, 0.8, 0.98), 0.16), (1, 4.1, (0.15, 0.45, 0.75, 0.97), 0.14), (2, 4.2, (0.15, 0.5, 0.8, 0.97), 0.14),
              (3, 4.0, (0.1, 0.4, 0.7, 0.92), 0.13), (4, 2.9, (0.3, 0.6, 0.85, 0.98), 0.12), (9, 4.3, (0.15, 0.5, 0.85), 0.1),
              (11, 1.2, (0.12, 0.4, 0.68, 0.9), 0.13), (4, 1.0, (0.2, 0.5, 0.8), 0.12), (5, 1.4, (0.15, 0.5, 0.85), 0.11), (2, 0.2, (0.3, 0.6, 0.9), 0.11))
    for ci, f0, ts, w in cracks:
        x, y, r, h, rg = cols_[ci]
        pts, nrms = [], []
        for k, t in enumerate(ts):
            f = f0 + (0.44 if k % 2 else 0.16) + rng.uniform(-0.04, 0.04)
            a = cm.ring_point(rg[0], f)
            b = cm.ring_point(rg[1], f)
            q = a * (1 - t) + b * t
            pts.append(q)
            fi = int(math.floor(f)) % 6                       # 금이 놓인 면의 법선
            e0, e1 = rg[0][fi], rg[0][(fi + 1) % 6]
            nn = V(e1.y - e0.y, -(e1.x - e0.x), 0)
            if nn.dot(V(q.x - x, q.y - y, 0)) < 0:
                nn = -nn
            nrms.append(nn)
        rb = cm.ribbon(pts, nrms, w, eps=0.02, taper=(0.3, 0.2))
        p.add(_lava_paint(rb, 4.2, 1.6))
    # 발치의 돌무더기
    for (x, y, s_) in ((-2.6, -0.9, 0.5), (2.7, -0.2, 0.42), (0.7, -1.9, 0.36), (-0.4, -1.85, 0.3)):
        p.add(cm.rock(rng, (x, y, 0), (s_ * 1.2, s_, s_ * 0.8), 8, BASALT[:4]))
    return p


def _horn(rng, path, radii, n, jit=0.1):
    """휘어진 뿔 모양 바위. (Part, rings) 를 돌려준다 — rings 로 균열 띠를 얹는다."""
    path = [V(*q) for q in path]
    rings = []
    nrm = None
    ph = rng.uniform(0, 6.28)
    for i, q in enumerate(path):
        t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        if nrm is None:
            ref = V(1, 0, 0) if abs(t.x) < 0.9 else V(0, 1, 0)
            nrm = (ref - t * ref.dot(t)).normalized()
        else:
            nrm = (nrm - t * nrm.dot(t)).normalized()
        bi = t.cross(nrm)
        r = radii[i]
        if r <= 1e-6:
            rings.append([q.copy()])
            continue
        rg = []
        for j in range(n):
            a = ph + 2 * math.pi * j / n + i * 0.35             # 층마다 조금씩 비틀린다
            rr = r * (1.0 + rng.uniform(-jit, jit) + (0.1 if j % 2 == 0 else -0.08))
            rg.append(q + (nrm * math.cos(a) + bi * math.sin(a)) * rr)
        rings.append(rg)
    return hp.loft(rings), rings


def spire_b():
    """휘어진 흑요석 송곳니 바위 셋: 모서리를 따라 빛나는 용암 금 (높이 약 6.5 m)."""
    rng = random.Random(47)
    p = Part()
    obs = cm.pal('#1b1526', '#2b223b', '#413454', '#5e486c', '#866485')

    def fang(path, radii, n, seams, seed):
        r2 = random.Random(seed)
        h, rings = _horn(r2, path, radii, n)
        h.tones(obs, r2, 0.7)
        for i in range(len(h.f)):
            t_ = max(0.0, 1.0 - h.center(i).z / 1.6)
            h.c[i] = hp.mix(h.c[i], EMBER_TINT, 0.3 * t_)      # 발치는 달아올랐다
        out = Part().add(h)
        for (pth, w, hi, lo) in seams:
            rb = cm.seam(rings, pth, w, eps=0.03, taper=(0.5, 0.15), centres=path[:len(rings)])
            out.add(_lava_paint(rb, hi, lo, pair=2))
        return out.floor(0.0)

    p.add(fang([(0, 0.2, -0.2), (0.15, 0.2, 1.4), (0.55, 0.1, 3.0), (1.2, -0.05, 4.5), (2.0, -0.2, 5.6), (2.9, -0.3, 6.4)],
               [1.45, 1.2, 0.95, 0.66, 0.36, 0.0], 6,
               [([(0, 4.35), (1, 4.65), (2, 4.35), (3, 4.65), (4, 4.4)], 0.2, 4.6, 1.8),
                ([(0, 2.6), (1, 2.35), (2, 2.65), (3, 2.4)], 0.17, 4.2, 1.6),
                ([(1, 5.4), (2, 5.65), (3, 5.4)], 0.14, 3.6, 1.6),
                ([(0, 0.6), (1, 0.35), (2, 0.6)], 0.14, 3.6, 1.6)], 1))
    p.add(fang([(-1.9, -0.5, -0.2), (-2.1, -0.55, 1.1), (-2.6, -0.6, 2.3), (-3.3, -0.6, 3.2), (-4.0, -0.55, 3.7)],
               [0.95, 0.76, 0.52, 0.28, 0.0], 5,
               [([(0, 3.35), (1, 3.65), (2, 3.4), (3, 3.6)], 0.15, 4.4, 1.8),
                ([(0, 0.6), (1, 0.35), (2, 0.6)], 0.13, 3.8, 1.6)], 2))
    p.add(fang([(1.4, -1.5, -0.15), (1.5, -1.7, 0.9), (1.45, -2.0, 1.8), (1.3, -2.4, 2.5)],
               [0.72, 0.52, 0.3, 0.0], 5,
               [([(0, 3.4), (1, 3.65), (2, 3.4)], 0.12, 4.2, 1.8)], 3))
    for (x, y, s_) in ((-0.6, -1.7, 0.5), (2.6, 0.6, 0.55), (-3.0, 0.7, 0.42), (0.2, 1.7, 0.5)):
        p.add(cm.rock(rng, (x, y, 0), (s_ * 1.25, s_, s_ * 0.75), 8, obs[:4]))
    return p


# ───────────────────────────── 분출구 (경기장 위 위험 표시) ─────────────────────────────

def vent():
    """경기장 바닥에 까는 분출구 표시: 반지름 약 1.55 m(1.6 m 이내), 높이 5.6 cm 의 갈라진 현무암 테와 빛나는 속."""
    rng = random.Random(8)
    p = Part()
    n = 14
    ph = 0.2
    jr = [rng.uniform(0.9, 1.0) for _ in range(n)]
    outer = [V(math.cos(ph + 2 * math.pi * i / n) * 1.6 * jr[i], math.sin(ph + 2 * math.pi * i / n) * 1.6 * jr[i], 0.0) for i in range(n)]
    crest = [V(math.cos(ph + 2 * math.pi * (i + rng.uniform(-0.15, 0.15)) / n) * 1.24 * rng.uniform(0.93, 1.05),
               math.sin(ph + 2 * math.pi * (i + rng.uniform(-0.15, 0.15)) / n) * 1.24 * rng.uniform(0.93, 1.05),
               rng.uniform(0.04, 0.056)) for i in range(n)]
    lip = [V(math.cos(ph + 2 * math.pi * i / n) * 1.0 * rng.uniform(0.94, 1.04), math.sin(ph + 2 * math.pi * i / n) * 1.0 * rng.uniform(0.94, 1.04), 0.024)
           for i in range(n)]
    rim_o = hp.loft([outer, crest]).orient((0, 0, 1))
    for i in range(len(rim_o.f)):
        rim_o.c[i] = hp.vary(BASALT[2 + (i % 2)], rng, 0.07, 0.006)
    rim_i = hp.loft([crest, lip]).orient((0, 0, 1))
    for i in range(len(rim_i.f)):
        rim_i.c[i] = hp.vary(hp.mix(CRUST[2], LAVA[0], 0.45 if i % 2 else 0.25), rng, 0.06)
    p.add(rim_o.bake_strength(0.6), rim_i.bake_strength(0.3))
    # 빛나는 속: 바깥은 붉고 가운데는 흰빛
    mid = [V(q.x * 0.58, q.y * 0.58, 0.02) for q in lip]
    core = Part()
    a = hp.loft([lip, mid]).orient((0, 0, 1))
    for i in range(len(a.f)):
        a.c[i] = hp.vary(LAVA[1 + (i % 2)], rng, 0.05)
    b = hp.loft([mid, [V(0, 0, 0.02)]]).orient((0, 0, 1))
    for i in range(len(b.f)):
        b.c[i] = hp.vary(LAVA[4 if i % 2 else 3], rng, 0.04)
    hot = hp.poly([V(math.cos(t * 1.2566 + 0.5) * 0.24, math.sin(t * 1.2566 + 0.5) * 0.24, 0.024) for t in range(5)]).orient((0, 0, 1)).paint(LAVA[5])
    core.add(a, b, hot)
    p.add(core.emit())
    # 테를 가르는 빛나는 금
    for f0 in (0.4, 3.2, 5.7, 8.5, 11.3):
        path = [(2, f0), (1, f0 + rng.uniform(-0.3, 0.3)), (0, f0 + rng.uniform(-0.45, 0.45))]
        rb = cm.ribbon([cm.ring_point((lip, crest, outer)[k], f) for (k, f) in [(0, path[0][1]), (1, path[1][1]), (2, path[2][1])]],
                       [V(0, 0, 1)] * 3, [0.14, 0.1, 0.05], eps=0.004, taper=(1.0, 0.4))
        p.add(_lava_paint(rb, 3.0, 1.0))
    return p


# ───────────────────────────── 불탄 나무 ─────────────────────────────

def deadtree():
    """숯이 된 죽은 나무: 뒤틀린 줄기와 앙상한 가지, 줄기 틈에 남은 불씨 (높이 약 5.6 m)."""
    rng = random.Random(66)
    p = Part()

    def limb(path, radii, n, seed):
        r2 = random.Random(seed)
        radii = [r * LIMB_FAT for r in radii]           # 아트 리뷰: 멀리서도 읽히도록 줄기·가지를 굵혔다
        h, rings = _horn(r2, path, radii, n, jit=0.06)
        for i in range(len(h.f)):
            nz = h.normal(i).z
            h.c[i] = hp.vary(CHAR[4] if nz > 0.45 else CHAR[1 + (i % 2) + (1 if nz > 0.1 else 0)], r2, 0.05, 0.004)   # 위쪽은 재가 앉아 희다
        return h, rings

    trunk, tr = limb([(0, 0, -0.1), (0.12, 0.0, 0.9), (-0.1, 0.06, 1.9), (0.12, -0.05, 2.9), (0.32, 0.0, 3.7), (0.38, 0.02, 4.25)],
                     [0.52, 0.36, 0.3, 0.25, 0.17, 0.1], 6, 1)
    p.add(trunk.floor(0.0))
    p.add(hp.poly(list(reversed(tr[-1]))).orient((0, 0, 1)).paint(CHAR[0]))       # 부러진 꼭대기
    branches = [
        ([(-0.05, 0.05, 2.0), (-0.85, 0.15, 2.7), (-1.55, 0.1, 3.7), (-1.75, 0.0, 4.7)], [0.19, 0.14, 0.09, 0.0], 4),
        ([(0.1, -0.03, 2.8), (0.95, -0.2, 3.4), (1.7, -0.25, 4.3), (2.3, -0.2, 4.5)], [0.17, 0.12, 0.07, 0.0], 4),
        ([(0.3, 0.0, 3.6), (0.2, 0.6, 4.4), (0.5, 0.9, 5.3), (0.45, 1.0, 5.6)], [0.13, 0.09, 0.05, 0.0], 4),
        ([(0.0, 0.0, 1.5), (0.5, -0.7, 2.0), (0.7, -1.3, 2.7)], [0.13, 0.09, 0.0], 4),
        ([(-1.55, 0.1, 3.7), (-2.3, 0.0, 4.0), (-2.7, -0.1, 4.6)], [0.07, 0.05, 0.0], 3),
        ([(1.7, -0.25, 4.3), (1.8, -0.3, 5.0), (2.1, -0.4, 5.4)], [0.06, 0.04, 0.0], 3),
        ([(-0.85, 0.15, 2.7), (-1.2, -0.5, 3.1), (-1.3, -0.9, 3.7)], [0.08, 0.05, 0.0], 3),
        ([(0.95, -0.2, 3.4), (1.2, 0.4, 3.8), (1.25, 0.8, 4.4)], [0.07, 0.045, 0.0], 3),
    ]
    for k, (path, radii, n) in enumerate(branches):
        b, _ = limb(path, radii, n, 10 + k)
        p.add(b)
        tip = path[-1]                                   # 가지 끝에 남은 불씨 (발광)
        if k < 6:
            s_ = 0.2 if k < 3 else 0.15
            p.add(cm.octa(s_, s_ * 1.5).rot('X', rng.uniform(-25, 25)).rot('Y', rng.uniform(-25, 25))
                  .move(tip[0], tip[1], tip[2] + s_ * 0.4).paint(LAVA[4 if k % 2 else 3]).emit())
    # 뿌리
    for k, a in enumerate((0.4, 2.3, 4.3)):
        d = V(math.cos(a), math.sin(a), 0)
        r, _ = limb([tuple(d * 0.25 + V(0, 0, 0.5)), tuple(d * 0.75 + V(0, 0, 0.16)), tuple(d * 1.25 + V(0, 0, -0.04))], [0.17, 0.12, 0.0], 3, 30 + k)
        p.add(r.floor(0.0))
    # 불씨: 줄기 틈
    for pth, w in (([(0, 4.4), (1, 4.62), (2, 4.38), (3, 4.6)], 0.11), ([(1, 1.4), (2, 1.62), (3, 1.4), (4, 1.6)], 0.09), ([(0, 0.4), (1, 0.62)], 0.1)):
        rb = cm.seam(tr, pth, w, eps=0.02, taper=(0.4, 0.2),
                     centres=[(0, 0, -0.1), (0.12, 0.0, 0.9), (-0.1, 0.06, 1.9), (0.12, -0.05, 2.9), (0.32, 0.0, 3.7), (0.38, 0.02, 4.25)])
        p.add(_lava_paint(rb, 3.8, 1.4, pair=2).floor(0.02))
    # 발치의 재 더미와 불씨
    p.add(cm.mound(rng, 1.25, 1.1, 0.12, n=8, palette=ASH[:3], rings=(1.0, 0.55), power=0.9, jit=0.14))
    for (x, y, s_) in ((0.75, -0.6, 0.07), (-0.6, -0.75, 0.06), (-0.9, 0.3, 0.055)):
        p.add(cm.octa(s_, s_ * 0.8).move(x, y, 0.13).paint(LAVA[3]).emit())
    return p


# ───────────────────────────── 용암 웅덩이 ─────────────────────────────

def lava_pool():
    """납작한 용암 웅덩이: 검은 굳은 테두리, 가운데로 갈수록 흰빛, 떠다니는 굳은 껍질 (폭 약 7.6 m)."""
    rng = random.Random(19)
    p = Part()
    n = 14

    def rad(a):
        return 2.55 + 0.42 * math.sin(a * 2 + 0.6) + 0.26 * math.sin(a * 3 + 2.0) + 0.12 * math.sin(a * 5 + 1.0)
    angs = [2 * math.pi * i / n + rng.uniform(-0.08, 0.08) for i in range(n)]
    lip = [V(math.cos(a) * rad(a), math.sin(a) * rad(a) * 0.86, 0.1) for a in angs]
    crest = [V(q.x * rng.uniform(1.08, 1.16), q.y * rng.uniform(1.08, 1.16), rng.uniform(0.2, 0.42)) for q in lip]
    outer = [V(q.x * rng.uniform(1.26, 1.4), q.y * rng.uniform(1.26, 1.4), 0.0) for q in lip]
    a_ = hp.loft([outer, crest]).orient(lambda c: V(c.x, c.y, 3.0))
    for i in range(len(a_.f)):
        a_.c[i] = hp.vary(BASALT[1 + (i % 3)], rng, 0.07, 0.006)
    b_ = hp.loft([crest, lip]).orient(lambda c: V(-c.x, -c.y, 3.0))
    for i in range(len(b_.f)):
        b_.c[i] = hp.vary(hp.mix(CRUST[1], LAVA[0], 0.5 if i % 2 else 0.3), rng, 0.06)
    p.add(a_, b_.bake_strength(0.3))
    # 용암 면
    mid = [V(q.x * 0.6 + 0.15, q.y * 0.6, 0.1) for q in lip]
    lava = Part()
    l1 = hp.loft([lip, mid]).orient((0, 0, 1))
    for i in range(len(l1.f)):
        l1.c[i] = hp.vary(LAVA[1 + (1 if (i * 7) % 3 == 0 else 0) + (i % 2)], rng, 0.05)
    l2 = hp.loft([mid, [V(0.2, 0.0, 0.1)]]).orient((0, 0, 1))
    for i in range(len(l2.f)):
        l2.c[i] = hp.vary(LAVA[4 if i % 3 else 5], rng, 0.04)
    lava.add(l1, l2)
    # 끓어오르는 방울
    for (x, y, r, k) in ((0.5, 0.3, 0.3, 5), (-0.9, -0.7, 0.22, 4), (1.3, -0.9, 0.18, 4)):
        lava.add(hp.loft([hp.ring(5, r, 0.1, phase=rng.uniform(0, 1)), [V(0, 0, 0.1 + r * 0.55)]]).move(x, y, 0).paint(LAVA[k]))
    p.add(lava.emit())
    # 떠다니는 굳은 껍질
    for (x, y, r, m, yaw) in ((-1.25, 0.7, 0.55, 5, 0.3), (1.55, 0.75, 0.42, 4, 1.0), (0.1, -1.35, 0.5, 5, 2.0), (-1.9, -0.55, 0.3, 4, 0.2), (2.1, -0.25, 0.26, 3, 0.7)):
        pts = [V(x + math.cos(yaw + 2 * math.pi * k / m) * r * rng.uniform(0.75, 1.15), y + math.sin(yaw + 2 * math.pi * k / m) * r * 0.8 * rng.uniform(0.75, 1.15), 0.125)
               for k in range(m)]
        p.add(hp.poly(pts).orient((0, 0, 1)).paint(hp.vary(CRUST[1], rng, 0.1)).bake_strength(0.3))
    # 테두리의 바위
    for (ang_, s_) in ((0.7, 0.55), (2.6, 0.7), (4.1, 0.48), (5.5, 0.6)):
        r_ = rad(ang_) * 1.2
        p.add(cm.rock(rng, (math.cos(ang_) * r_, math.sin(ang_) * r_ * 0.86, 0.0), (s_ * 1.2, s_, s_ * 0.8), 8, BASALT[:4]))
    return p


PROPS = [
    dict(id='volcano_cone', fn=cone, budget=700, emit_color=(0.78, 0.4, 0.14),
         desc='멀리 놓는 활화산 배경: 분화구와 용암 분수·불덩이, 비탈을 타고 흐르는 용암 줄기가 발광, 피어오르는 연기 기둥 (폭 약 59 m, 연기까지 높이 약 44 m)'),
    dict(id='volcano_spire_a', fn=spire_a, budget=400, ao=(0.8, 0.12), emit_color=(0.78, 0.4, 0.14),
         desc='현무암 주상절리 기둥 무더기: 기둥 틈의 심지와 앞면 금이 발광 (높이 약 7.5 m)'),
    dict(id='volcano_spire_b', fn=spire_b, budget=400, ao=(0.8, 0.12), emit_color=(0.78, 0.4, 0.14),
         desc='휘어진 흑요석 송곳니 바위 셋: 모서리를 따라 빛나는 용암 금 (높이 약 6.4 m)'),
    dict(id='volcano_vent', fn=vent, budget=400, emit_color=(0.78, 0.4, 0.14),
         desc='경기장 바닥에 놓는 분출구(위험 표시): 반지름 약 1.55 m(1.6 m 이내), 높이 5.6 cm 의 갈라진 현무암 테, 속과 금이 발광'),
    dict(id='volcano_deadtree', fn=deadtree, budget=400, ao=(0.8, 0.12), emit_color=(0.78, 0.4, 0.14),
         desc='숯이 된 죽은 나무: 뒤틀린 줄기와 앙상한 가지, 줄기 틈과 발치의 불씨가 발광 (높이 약 5.6 m)'),
    dict(id='volcano_lava_pool', fn=lava_pool, budget=400, emit_color=(0.78, 0.4, 0.14),
         desc='납작한 용암 웅덩이: 검게 굳은 테두리와 바위, 가운데로 갈수록 흰빛인 발광 용암, 떠다니는 굳은 껍질 (폭 약 7.6 m)'),
]

if __name__ == '__main__':
    cm.main('volcano', PROPS)
