#!/usr/bin/env python3
"""props_themes2_ice.py — 빙판 구장(해 질 녘 얼어붙은 호수) 둘레 소품.

    /opt/hk-venv/bin/python herokick/tools/blender/props_themes2_ice.py [prop_id ...]

Blender 좌표로 만든다: +Z 위, 앞 = -Y (내보내면 glTF +Z 가 앞).
"""
import math, random
import props_themes2_common as cm
from props_themes2_common import hp, Part, V, col

SNOW = cm.pal('#8ea6d4', '#b4c8ea', '#dbe6f7', '#f4f8ff', '#ffffff')       # 그늘(푸른 보라) → 밝은 눈
SNOW_WARM = cm.pal('#f0a58c', '#ffc3a4', '#ffdcc6', '#fff0e4')             # 노을을 받는 눈
PINE = cm.pal('#0c3034', '#12443e', '#19594b', '#216e58', '#2c8666')
PINE_UNDER = col('#0b2c30')
BARK = hp.ramp(col('#5a4034'), 4, 0.72, 1.12)
ICE = cm.pal('#1d6fb8', '#2f93d6', '#57b9ec', '#8fdcf8', '#c9f3ff', '#f2fdff')
IRON = cm.pal('#1c2029', '#272d3a', '#343c4c', '#465064')
GLOW = cm.pal('#ff9a2e', '#ffc04d', '#ffe08a', '#fff6c8')
ROCK = cm.pal('#39456b', '#4a5884', '#5f6fa0', '#7b8bb8')


# ───────────────────────────── 눈 덮인 소나무 ─────────────────────────────

def _snow_tier(rng, z, r, h, n, wind=0.0, snow=0.56, lean=(0.0, 0.0), droop=0.2):
    """가지 층 하나: 아래로 처진 톱니 치맛자락(초록) + 위에 쌓인 눈(바람 쪽이 더 두껍다) + 어두운 아랫면."""
    ph = rng.uniform(0, 6.28)
    rim, mid = [], []
    for i in range(2 * n):
        a = ph + math.pi * i / n
        tip = (i % 2 == 0)
        rr = r * (1.0 if tip else 0.7) * rng.uniform(0.93, 1.07)
        zz = z + (0.0 if tip else droop * h) + rng.uniform(-0.04, 0.04)
        rim.append(V(math.cos(a) * rr, math.sin(a) * rr, zz))
        f = snow + 0.2 * math.cos(a - wind) + rng.uniform(-0.05, 0.05)
        rm = r * f * (1.0 if tip else 0.8)
        zm = z + h * (0.52 - 0.4 * f) + droop * h * 0.6 + (0.0 if tip else 0.05 * h)
        mid.append(V(math.cos(a) * rm + lean[0] * 0.4, math.sin(a) * rm + lean[1] * 0.4, zm))
    apex = V(lean[0] + rng.uniform(-0.05, 0.05), lean[1] + rng.uniform(-0.05, 0.05), z + h)
    skirt = hp.loft([rim, mid]).tones(PINE[1:], rng, 0.8)
    cap = hp.loft([mid, [apex]]).tones(SNOW[1:], rng, 0.6)
    under = hp.loft([[V(0, 0, z + 0.3 * h)], rim]).paint(PINE_UNDER)
    return Part().add(skirt, cap, under)


def _snow_base(rng, r, h=0.28, n=8):
    return cm.mound(rng, r, r * 0.9, h, n=n, palette=SNOW[1:4], rings=(1.0, 0.55), power=1.0, jit=0.12)


def pine_a():
    """키 크고 홀쭉한 눈 덮인 전나무 (약 8.6 m)."""
    rng = random.Random(101)
    p = Part()
    p.add(hp.tube([(0, 0, 0), (0.03, 0, 1.1), (0, 0, 2.4)], [0.34, 0.24, 0.17], n=6, cap_end=False).floor().tones(BARK, rng, 0.5))
    p.add(_snow_base(rng, 1.25))
    z = 1.35
    wind = math.radians(200)
    for i in range(6):
        r = 2.05 - i * 0.3
        h = 2.05 - i * 0.13
        p.add(_snow_tier(rng, z, r, h, 6 if i < 4 else 5, wind=wind, snow=0.5 + 0.03 * i, lean=(0.02 * i, 0.0)))
        z += h * 0.56
    return p


def pine_b():
    """낮고 풍성한 눈 덮인 소나무와 눈에 반쯤 묻힌 어린 나무 (약 5.6 m)."""
    rng = random.Random(137)
    p = Part()
    p.add(hp.tube([(0, 0, 0), (-0.04, 0, 0.8), (0.02, 0, 1.7)], [0.42, 0.3, 0.22], n=6, cap_end=False).floor().tones(BARK, rng, 0.5))
    z = 0.85
    wind = math.radians(160)
    for i in range(4):
        r = 2.55 - i * 0.55
        h = 2.0 - i * 0.16
        p.add(_snow_tier(rng, z, r, h, 7 if i < 2 else 6, wind=wind, snow=0.62, lean=(-0.05 * i, 0.02 * i), droop=0.24))
        z += h * 0.6
    # 어린 나무 (오른쪽 앞)
    s = Part()
    zz = 0.25
    for i in range(3):
        s.add(_snow_tier(rng, zz, 1.0 - i * 0.26, 1.05 - i * 0.1, 5, wind=wind, snow=0.66, droop=0.18))
        zz += 0.56
    p.add(s.move(2.2, -1.15, 0))
    p.add(_snow_base(rng, 1.5, 0.3).move(0.0, 0.0, 0))
    p.add(_snow_base(rng, 0.95, 0.34, n=7).move(2.2, -1.15, 0))
    return p


# ───────────────────────────── 이글루 ─────────────────────────────

def igloo():
    """얼음 벽돌 이글루: 엇갈려 쌓은 벽돌, 앞으로 난 아치 굴, 안에서 새어 나오는 따뜻한 불빛, 둘레의 눈 더미 (지름 약 6 m)."""
    rng = random.Random(7)
    p = Part()
    R, H, n = 2.3, 2.55, 12
    blocks = cm.pal('#9dbde8', '#bcd5f3', '#d9e8fa', '#f3f9ff')
    joint = col('#86a3d6')
    lat = (0, 20, 39, 57, 73)

    def P(a, deg, rad=1.0):
        t = math.radians(deg)
        return V(math.cos(a) * R * math.cos(t) * rad, math.sin(a) * R * math.cos(t) * rad, H * math.sin(t) * rad)
    # 안쪽 껍질 = 줄눈 색. 층마다 벽돌과 같은 위상으로 따로 만들고 위아래로 조금 겹친다
    for row in range(4):
        d0, d1 = lat[row] - (2.5 if row else 0), lat[row + 1] + 2.5
        ph = (0.5 * (row % 2)) * 2 * math.pi / n
        band = hp.loft([hp.ring(n, R * 0.991 * math.cos(math.radians(d)), H * 0.991 * math.sin(math.radians(d)), phase=ph) for d in (d0, d1)])
        p.add(band.paint(joint).bake_strength(0.5))
    # 벽돌: 층마다 반 칸씩 엇갈린다, 벽돌 사이는 줄눈이 보이게 조금 띄운다
    da = 2 * math.pi / n
    for row in range(4):
        d0, d1 = lat[row], lat[row + 1]
        for j in range(n):
            a0 = (j + 0.5 * (row % 2)) * da
            g = 0.035 / (R * math.cos(math.radians((d0 + d1) / 2)))     # 줄눈 폭(각도)
            q = hp.quad(P(a0 + g, d0 + 0.9), P(a0 + da - g, d0 + 0.9), P(a0 + da - g, d1 - 0.9), P(a0 + g, d1 - 0.9))
            tone_i = (1, 2, 3, 2, 1, 3)[(j * 5 + row * 3 + rng.randrange(2)) % 6]
            p.add(q.paint(hp.vary(blocks[tone_i], rng, 0.03, 0.004)))
    cap = hp.loft([hp.ring(n, R * math.cos(math.radians(lat[4] + 1)), H * math.sin(math.radians(lat[4] + 1))), [V(0, 0, H)]])
    p.add(cap.tones(blocks[2:], rng, 0.5))
    # 입구 굴 (앞 = -Y)
    yo, yi = -R - 0.95, -R - 0.05
    outer = [(-0.92, 0.0), (-0.92, 0.6), (-0.62, 1.16), (0.0, 1.4), (0.62, 1.16), (0.92, 0.6), (0.92, 0.0)]
    inner = [(-0.56, 0.0), (-0.56, 0.42), (-0.38, 0.8), (0.0, 0.96), (0.38, 0.8), (0.56, 0.42), (0.56, 0.0)]
    m = len(outer)
    ax = V(0, 0, 0.45)
    tun = Part()
    for i in range(m - 1):
        (xa, za), (xb, zb) = outer[i], outer[i + 1]
        (ua, wa), (ub, wb) = inner[i], inner[i + 1]
        mid = V((xa + xb) / 2, 0, (za + zb) / 2) - ax
        tun.add(hp.quad(V(xa, yo, za), V(xb, yo, zb), V(xb, yi + 0.7, zb), V(xa, yi + 0.7, za)).orient(mid).paint(blocks[1 + i % 2]))
        tun.add(hp.quad(V(xa, yo, za), V(xb, yo, zb), V(ub, yo, wb), V(ua, yo, wa)).orient((0, -1, 0)).paint(blocks[3] if i % 2 else blocks[2]))
        tun.add(hp.quad(V(ua, yo, wa), V(ub, yo, wb), V(ub, yi, wb), V(ua, yi, wa)).orient(-mid).paint(col('#8a5f6e') if i in (2, 3) else col('#5f5788')))
    p.add(tun)
    # 불빛 (발광)
    glow = Part()
    glow.add(hp.poly([V(x, yi, z) for (x, z) in inner]).orient((0, -1, 0)).paint(GLOW[0]))
    core = [(x * 0.62, 0.02 + z * 0.66) for (x, z) in inner]
    glow.add(hp.poly([V(x, yi - 0.012, z) for (x, z) in core]).orient((0, -1, 0)).paint(GLOW[2]))
    p.add(glow.emit())
    # 둘레 눈 더미
    sk0 = hp.ring(n, R + 0.55, 0.0, phase=0.1)
    sk1 = hp.ring(n, R * 0.99, 0.34, phase=0.1)
    for q0, q1 in zip(sk0, sk1):
        f = rng.uniform(0.9, 1.12)
        q0.x *= f
        q0.y *= f
        q1.z *= rng.uniform(0.6, 1.3)
    skirt = hp.loft([sk0, sk1]).tones(SNOW[1:4], rng, 0.6)
    skirt.drop(lambda i, c, nrm: abs(c.x) < 1.15 and c.y < 0)      # 입구 앞은 눈을 치웠다
    p.add(skirt)
    for sx in (-1, 1):
        p.add(cm.mound(rng, 0.62, 0.85, 0.46, n=6, palette=SNOW[1:4], rings=(1.0, 0.5), jit=0.1).move(sx * 1.5, -R - 0.5, 0))
    # 돔 위에 얹힌 눈
    p.add(cm.mound(rng, 1.0, 0.95, 0.24, n=8, palette=SNOW[2:], rings=(1.0, 0.55), power=0.8, jit=0.1).move(0.08, 0.12, H - 0.2))
    return p


# ───────────────────────────── 얼음 가시 ─────────────────────────────

def _shard(rng, h, r, main, lean, yaw, sx=1.0, sy=0.8):
    c, kinds = cm.crystal(h, r, main=main, chamfer=0.2, shoulder=rng.uniform(0.62, 0.74), r_top=rng.uniform(0.7, 0.86),
                          sx=sx, sy=sy, tip=(rng.uniform(-0.2, 0.2) * r, rng.uniform(-0.2, 0.2) * r), phase=rng.uniform(0, 1.5))
    for i, (kind, band) in enumerate(kinds):
        nz = c.normal(i)
        side = 0 if (nz.x - nz.y) < 0 else 1          # 빛을 받는 쪽은 한 단계 밝게
        if kind == 'edge':
            c.c[i] = ICE[5] if band else ICE[4]       # 밝은 모서리
        else:
            c.c[i] = ICE[(2 if band else 0) + side + (1 if band and side else 0)]
        c.c[i] = hp.vary(c.c[i], rng, 0.03, 0.004)
    c.bake_strength(0.45)
    c.rot('X', lean)
    c.rot('Z', yaw)
    return c


def spikes():
    """푸른 얼음 가시 무더기: 깎인 모서리가 밝게 빛나 속이 비쳐 보이는 느낌 (높이 약 4.6 m)."""
    rng = random.Random(55)
    p = Part()
    spec = [  # (x, y, h, r, main, lean, yaw)
        (0.0, 0.1, 4.6, 0.62, 4, 4, 20),
        (-0.85, -0.25, 3.2, 0.5, 4, 17, 75),
        (0.95, -0.1, 2.7, 0.46, 4, 20, -70),
        (0.3, 0.8, 2.3, 0.42, 3, 22, 190),
        (-0.55, -0.95, 1.5, 0.34, 3, 30, 20),
        (0.7, -0.95, 1.25, 0.3, 3, 34, -30),
        (-1.45, 0.45, 1.3, 0.3, 3, 36, 110),
        (1.55, 0.55, 1.0, 0.26, 3, 40, -115),
    ]
    for (x, y, h, r, main, lean, yaw) in spec:
        p.add(_shard(rng, h, r, main, lean, yaw).move(x, y, -0.08))
    p.floor(0.0)
    base = cm.mound(rng, 2.25, 1.9, 0.36, n=10, palette=SNOW[1:], rings=(1.0, 0.6, 0.3), power=0.9, jit=0.12)
    p.add(base)
    # 떨어져 나온 얼음 조각
    for (x, y, s) in ((-1.9, -0.9, 0.2), (1.7, -1.15, 0.24), (0.1, -1.75, 0.18)):
        p.add(cm.octa(s, s * 1.4).rot('X', 50).rot('Z', rng.uniform(0, 180)).move(x, y, s * 1.2).paint(ICE[3]).vary(rng, 0.06).bake_strength(0.5))
    return p


# ───────────────────────────── 눈사람 ─────────────────────────────

def _snowball(rng, r, n, lats=(-62, -22, 20, 58), top=False, squash=0.94):
    """둥근 눈덩이: 위도 고리를 이어 만든다 (밑은 뚫려 있고, top=False 면 위도 뚫린다 — 다른 덩이에 가려지는 곳)."""
    ph = rng.uniform(0, 6.28)
    rings = []
    for d in lats:
        t = math.radians(d)
        rg = hp.ring(n, r * math.cos(t), r * squash * math.sin(t), phase=ph)
        for q in rg:
            f = rng.uniform(0.97, 1.03)
            q.x *= f
            q.y *= f
        rings.append(rg)
    if top:
        rings.append([V(0, 0, r * squash)])
    return hp.loft(rings).tones(SNOW[1:], rng, 0.4)


def snowman():
    """웃는 눈사람: 당근 코, 번쩍 든 나뭇가지 팔, 실크해트, 빨강 줄무늬 목도리, 발치에 눈 축구공 (약 3 m)."""
    rng = random.Random(9)
    p = Part()
    p.add(_snowball(rng, 0.8, 8, lats=(-50, -18, 22, 60)).move(0, 0, 0.6))
    p.add(_snowball(rng, 0.57, 7).move(0, 0, 1.5))
    hz, hr = 2.2, 0.41
    p.add(_snowball(rng, hr, 7, lats=(-60, -20, 22, 62)).move(0, -0.02, hz))
    fy = -0.02 - hr            # 얼굴 앞면
    # 코·눈·입
    p.add(hp.prism(5, 0.075, 0.0, 0.42).rot('X', 90).rot('X', -6).move(0, fy + 0.06, hz).paint(col('#ff8a1f')).vary(rng, 0.06))
    coal = col('#23242c')
    for sx in (-1, 1):
        p.add(cm.octa(0.052, 0.035).rot('X', 90).move(sx * 0.15, fy + 0.035, hz + 0.13).paint(coal))
    for k in range(5):
        a = math.radians(-44 + 22 * k)
        x = math.sin(a) * 0.2
        z = hz - 0.02 - math.cos(a) * 0.15
        y = -0.02 - math.sqrt(max(0.01, (hr * 0.97) ** 2 - x * x - ((z - hz) / 0.94) ** 2)) - 0.012
        p.add(hp.quad(V(-0.03, 0, 0), V(0, 0, -0.03), V(0.03, 0, 0), V(0, 0, 0.03)).orient((0, -1, 0)).move(x, y, z).paint(coal).bake_strength(0.3))
    # 단추
    for z in (1.4, 1.66):
        y = -math.sqrt(max(0.01, 0.56 ** 2 - ((z - 1.5) / 0.94) ** 2)) - 0.015
        p.add(hp.quad(V(-0.05, 0, 0), V(0, 0, -0.05), V(0.05, 0, 0), V(0, 0, 0.05)).orient((0, -1, 0)).move(0, y, z).paint(coal).bake_strength(0.3))
    # 팔 (나뭇가지, 번쩍 들었다)
    twig = col('#5a3d2b')
    for sx in (-1, 1):
        a0 = V(sx * 0.42, 0, 1.68)
        a1 = V(sx * 1.05, -0.05, 2.25 if sx > 0 else 2.05)
        a2 = a1 + V(sx * 0.3, 0.0, 0.34)
        p.add(hp.tube([a0, a1, a2], [0.04, 0.032, 0.014], n=3, cap_end=False).paint(twig).vary(rng, 0.08))
        p.add(hp.tube([a1 - V(sx * 0.12, 0, 0.1), a1 + V(sx * 0.02, 0.05, 0.38)], [0.026, 0.012], n=3, cap_end=False).paint(hp.mul(twig, 1.15)))
    # 목도리: 아트 리뷰 — 흰 눈 위의 흰 목도리는 읽히지 않아 빨강·크림 줄무늬로 구웠다
    # (소품 전체를 곱해 물들이는 방식으로는 목도리만 팀 색으로 바꿀 수 없다).
    nz = 1.9
    sc_r, sc_d, sc_w = col('#e2483d'), col('#bb2f2b'), col('#fff1d6')
    sc = hp.lathe([(0.39, nz - 0.12), (0.52, nz - 0.04), (0.52, nz + 0.08), (0.36, nz + 0.15)], 6, phase=0.3, cap_top=True)
    for i in range(len(sc.f)):
        sc.c[i] = sc_r if (i % 6) % 2 == 0 else sc_d
    p.add(sc)
    for (w, L, ry, x, y, z, f) in ((0.24, 0.62, 12, 0.29, -0.52, nz - 0.66, 1.0), (0.21, 0.44, -8, 0.1, -0.55, nz - 0.47, 0.9)):
        t_ = Part()
        t_.add(hp.box(w, 0.07, L).paint(hp.mul(sc_r, f)))
        for (z0, z1, cc) in ((0.03, 0.12, sc_w), (0.2, 0.27, sc_w)):         # 끝의 크림색 줄
            t_.add(hp.quad(V(-w / 2, -0.04, z0 - L / 2 + 0.02), V(w / 2, -0.04, z0 - L / 2 + 0.02), V(w / 2, -0.04, z1 - L / 2 + 0.02), V(-w / 2, -0.04, z1 - L / 2 + 0.02))
                   .orient((0, -1, 0)).paint(cc).bake_strength(0.3))
        p.add(t_.rot('Y', ry).move(x, y, z))
    # 실크해트 (살짝 삐딱하게)
    hat = Part()
    felt, band = col('#2a2f45'), col('#e2483d')
    hat.add(hp.lathe([(0.41, 0.0), (0.41, 0.045)], 6, cap_top=True, cap_bottom=True).paint(felt))
    hat.add(hp.lathe([(0.255, 0.045), (0.255, 0.16)], 6, cap_top=False).paint(band))
    hat.add(hp.lathe([(0.255, 0.16), (0.29, 0.47)], 6, cap_top=True).paint(felt).vary(rng, 0.05))
    p.add(hat.rot('Y', 9).rot('X', 5).move(0.03, 0.0, hz + hr * 0.7))
    # 발치의 눈 축구공
    ball = hp.icosphere(0, 0.25)
    for i in range(len(ball.f)):
        ball.c[i] = col('#2b3350') if i in (0, 6, 11, 13, 17) else SNOW[3]
    p.add(ball.rot('X', 20).move(0.9, -0.66, 0.25))
    p.add(cm.mound(rng, 1.35, 1.2, 0.13, n=9, palette=SNOW[1:4], rings=(1.0, 0.6), power=0.9, jit=0.1))
    return p


# ───────────────────────────── 눈 덮인 봉우리 (배경) ─────────────────────────────

def mountain():
    """멀리 놓는 뾰족한 설산 배경: 능선과 골이 번갈아 내려오고, 해 지는 쪽 면은 분홍빛, 반대쪽은 푸른 그늘 (폭 약 53 m, 높이 22 m)."""
    p = Part()
    sun = V(0.74, -0.5, 0.45).normalized()          # 노을: 오른쪽 앞 낮은 곳에서
    rock_lit, rock_mid, rock_dark = col('#62629e'), col('#3f4479'), col('#282c5a')
    haze = col('#7d8cc4')

    def peak(cx, cy, H, rx, ry, n, seed, levels=(0.3, 0.62), snowline=0.4, tip=(0.0, 0.0)):
        r2 = random.Random(seed)
        ph = r2.uniform(0, 6.28)
        spur = [(i % 2 == 0) for i in range(n)]
        amp = [r2.uniform(0.2, 0.36) if spur[i] else -r2.uniform(0.14, 0.26) for i in range(n)]
        ang = [ph + 2 * math.pi * (i + r2.uniform(-0.2, 0.2)) / n for i in range(n)]
        zs = (0.0,) + tuple(levels)
        rings = []
        for k, lv in enumerate(zs):
            f = (1 - lv) ** 1.08
            rg = []
            for i in range(n):
                s_ = 1.0 + amp[i] * (0.5 if k == 0 else 1.0)
                zz = H * lv * (1.0 + (0.17 if spur[i] else -0.15) + r2.uniform(-0.05, 0.05)) if k else 0.0
                rg.append(V(cx + math.cos(ang[i]) * rx * f * s_ + tip[0] * lv, cy + math.sin(ang[i]) * ry * f * s_ + tip[1] * lv, zz))
            rings.append(rg)
        rings.append([V(cx + tip[0], cy + tip[1], H)])
        m = hp.loft(rings)

        def paint(i, c, nrm):
            lit = nrm.dot(sun)
            snowy = c.z > H * snowline + r2.uniform(-0.05, 0.05) * H or (nrm.z > 0.55 and c.z > H * 0.2)
            if snowy:
                if lit > 0.45:
                    cc = SNOW_WARM[3] if nrm.z > 0.5 else SNOW_WARM[2]
                elif lit > 0.12:
                    cc = SNOW_WARM[1] if r2.random() < 0.35 else SNOW[4]
                elif lit > -0.25:
                    cc = SNOW[2]
                else:
                    cc = SNOW[0] if lit < -0.55 else SNOW[1]
                return hp.vary(cc, r2, 0.025, 0.004)
            cc = rock_lit if lit > 0.3 else (rock_mid if lit > -0.2 else rock_dark)
            t = max(0.0, 0.42 - c.z / 22.0 * 2.0)              # 발치는 안개에 잠긴다
            return hp.vary(hp.mix(cc, haze, t), r2, 0.04, 0.006)
        m.paint_fn(paint)
        m.bake_strength(0.35)
        return m

    p.add(peak(-4.0, 1.5, 22.0, 12.5, 6.5, 12, 1, levels=(0.26, 0.52, 0.74), tip=(2.0, -0.5)))
    p.add(peak(10.5, 2.0, 17.0, 10.5, 6.0, 10, 2, levels=(0.3, 0.64), tip=(-1.5, 0.0)))
    p.add(peak(-16.5, 1.0, 13.5, 8.5, 5.5, 10, 3, levels=(0.32, 0.66), tip=(1.5, 0.0)))
    p.add(peak(19.5, 0.5, 11.0, 6.5, 5.0, 8, 4, levels=(0.36, 0.7), tip=(-0.8, 0.0)))
    p.add(peak(3.2, -2.6, 10.0, 6.5, 4.2, 8, 5, levels=(0.38, 0.72), snowline=0.5, tip=(0.8, 0.0)))
    p.add(peak(-10.0, -3.0, 7.5, 6.0, 3.6, 8, 6, levels=(0.45,), snowline=0.58))
    p.add(peak(14.0, -3.0, 6.5, 5.5, 3.4, 8, 7, levels=(0.45,), snowline=0.6))
    p.add(peak(-21.5, -1.5, 6.0, 4.2, 3.4, 6, 8, levels=(0.5,), snowline=0.58))
    p.add(peak(4.0, 3.5, 14.0, 5.0, 4.0, 6, 9, levels=(0.5,), snowline=0.45, tip=(0.5, 0.0)))
    return p.ground()


# ───────────────────────────── 가스등 ─────────────────────────────

def lamp():
    """오래된 무쇠 가스등: 눈 쌓인 지붕, 따뜻하게 빛나는 등 (약 4.4 m)."""
    rng = random.Random(3)
    p = Part()
    iron = IRON
    p.add(hp.lathe([(0.36, 0.0), (0.34, 0.14), (0.24, 0.2), (0.2, 0.52), (0.11, 0.7)], 8, cap_top=True).tones(iron, rng, 0.5))
    p.add(hp.lathe([(0.085, 0.7), (0.06, 3.02)], 6, cap_top=False).tones(iron[1:], rng, 0.4))
    for z, r in ((1.2, 0.12), (2.72, 0.1)):
        p.add(hp.lathe([(r * 0.7, z - 0.06), (r, z), (r * 0.7, z + 0.06)], 6, cap_top=False).paint(iron[3]))
    # 사다리 걸이
    p.add(hp.bar((-0.42, 0, 2.86), (0.42, 0, 2.86), 0.045, 0.045).paint(iron[2]))
    for sx in (-1, 1):
        p.add(cm.octa(0.055).move(sx * 0.44, 0, 2.86).paint(iron[3]))
    # 등 받침
    p.add(hp.lathe([(0.06, 3.02), (0.2, 3.16), (0.2, 3.2)], 4, phase=math.pi / 4, cap_top=True).tones(iron[1:], rng, 0.3))
    # 유리 (발광) — 아래가 좁고 위가 넓은 사각 등
    z0, z1, zm = 3.2, 3.82, 3.48
    b0, b1 = 0.15, 0.27
    bm = b0 + (b1 - b0) * (zm - z0) / (z1 - z0)
    k = math.sqrt(2)
    g = Part()
    lo_ring = hp.ring(4, b0 * k, z0, phase=math.pi / 4)
    mid_ring = hp.ring(4, bm * k, zm, phase=math.pi / 4)
    hi_ring = hp.ring(4, b1 * k, z1, phase=math.pi / 4)
    g.add(hp.loft([lo_ring, mid_ring]).paint(GLOW[3]))
    g.add(hp.loft([mid_ring, hi_ring]).paint(GLOW[1]))
    p.add(g.emit())
    # 무쇠 살 (모서리)
    for i in range(4):
        a = lo_ring[i] * 1.03
        b = hi_ring[i] * 1.03
        a.z, b.z = z0, z1
        p.add(hp.bar(a, b, 0.035, 0.035, cap0=False, cap1=False).paint(iron[1]))
    # 지붕 + 꼭지
    p.add(hp.lathe([(0.3 * k, z1 - 0.01), (0.34 * k, z1 + 0.04), (0.17 * k, z1 + 0.2), (0.07 * k, z1 + 0.36)], 4,
                   phase=math.pi / 4, cap_top=True, cap_bottom=True).tones(iron[1:], rng, 0.4))
    p.add(hp.prism(4, 0.03, 0.0, 0.2).move(0, 0, z1 + 0.42).paint(iron[3]))
    p.add(cm.octa(0.055).move(0, 0, z1 + 0.4).paint(iron[2]))
    # 지붕 위 눈, 받침에 쌓인 눈
    sn = hp.blob(rng, 0.32, 0.3, 0.13, n=10, jit=0.1, flat_bottom=-0.3).tones(SNOW[2:], rng, 0.4)
    p.add(sn.move(0.02, 0.0, z1 + 0.2))
    p.add(cm.mound(rng, 0.72, 0.66, 0.2, n=8, palette=SNOW[1:4], rings=(1.0, 0.55), power=0.9, jit=0.12))
    p.add(hp.blob(rng, 0.16, 0.12, 0.05, n=7, jit=0.1, flat_bottom=-0.3).tones(SNOW[2:], rng, 0.4).move(0.0, 0, 2.9))
    return p


PROPS = [
    dict(id='ice_pine_a', fn=pine_a, budget=400, ao=(1.2, 0.2), desc='키 크고 홀쭉한 눈 덮인 전나무, 층마다 눈이 쌓였다 (높이 약 7.8 m)'),
    dict(id='ice_pine_b', fn=pine_b, budget=400, ao=(1.0, 0.2), desc='낮고 풍성한 눈 덮인 소나무와 눈에 반쯤 묻힌 어린 나무 (높이 약 5.6 m)'),
    dict(id='ice_igloo', fn=igloo, budget=1500, ao=(0.8, 0.16), emit_color=(0.8, 0.5, 0.22),
         desc='얼음 벽돌 이글루: 앞(+Z)으로 난 아치 굴 안쪽에서 따뜻한 불빛이 새어 나온다(발광), 둘레에 눈 더미 (지름 약 6 m)'),
    dict(id='ice_spikes', fn=spikes, budget=400, ao=(0.7, 0.14), desc='푸른 얼음 가시 무더기: 깎인 모서리가 밝아 속이 비쳐 보이는 느낌 (높이 약 4.6 m)'),
    dict(id='ice_snowman', fn=snowman, budget=400, ao=(0.5, 0.14),
         desc='웃는 눈사람: 당근 코, 번쩍 든 나뭇가지 팔, 실크해트, 발치에 눈 축구공. 목도리는 밝은 중간색(#f3efe6)이라 팀 색으로 물들일 수 있다 (높이 약 2.9 m)'),
    dict(id='ice_mountain', fn=mountain, budget=700, desc='멀리 놓는 뾰족한 설산 배경: 오른쪽 면은 노을빛, 왼쪽은 푸른 그늘, 발치는 안개빛 (폭 약 53 m, 높이 22 m)'),
    dict(id='ice_lamp', fn=lamp, budget=400, ao=(0.5, 0.14), emit_color=(0.82, 0.62, 0.34),
         desc='오래된 무쇠 가스등: 눈 쌓인 지붕, 유리 등이 따뜻하게 발광 (높이 약 4.4 m)'),
]

if __name__ == '__main__':
    cm.main('ice', PROPS)
