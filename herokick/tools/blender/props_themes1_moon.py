#!/usr/bin/env python3
"""props_themes1_moon.py — 달 표면 구장 둘레 소품.

    /opt/hk-venv/bin/python herokick/tools/blender/props_themes1_moon.py [prop_id ...]

Blender 좌표로 만든다: +Z 위, 앞 = -Y (내보내면 glTF +Z 가 앞).
착륙선·기지는 어느 실제 기체도 본뜨지 않은 일반적인 복고풍 디자인이다.
"""
import math, random
import props_themes1_common as cm
from props_themes1_common import hp, Part, V, col
from mathutils import noise as mnoise   # (bpy 를 먼저 불러야 mathutils 가 잡힌다)

# 아트 리뷰: 그늘은 푸른 남빛으로 내리고 밝은 면은 따뜻한 흰빛으로 올려 한 해 아래에서 덩어리가 또렷이 읽히게 했다.
MOON = [col(c) for c in ('#474b64', '#6f7289', '#a3a5b4', '#d9d8d6')]
FOIL = [col(c) for c in ('#a87508', '#cf9a17', '#eebf3a', '#ffe07a')]
HULL = [col(c) for c in ('#aab0bb', '#ccd1d9', '#eceff3')]
DARK = col('#343844')
ORANGE = col('#f26a2e')
CYAN = col('#8aeaff')
BEACON = col('#ff5040')
SOLAR = [col('#22408f'), col('#2f58b8')]


def _foilpaint(part, rng):
    for i in range(len(part.f)):
        part.c[i] = rng.choice(FOIL)
    return part


def _dish(r, depth, n, rng):
    """접시 안테나 (축 +Z, 오목한 쪽이 +Z). 앞면은 밝게, 뒷면은 회색."""
    prof = [(r * 0.1, 0.0), (r * 0.58, depth * 0.33), (r, depth)]
    back = hp.lathe(prof, n, cap_top=False, cap_bottom=True).paint(HULL[0])
    t = 0.03
    front = hp.lathe(prof, n, cap_top=False, cap_bottom=True).flip().move(0, 0, t)
    for i in range(len(front.f)):
        front.c[i] = HULL[2] if (i % n) % 2 == 0 else HULL[1]
    rim = hp.lathe([(r, depth), (r, depth + t)], n, cap_top=False, cap_bottom=False).paint(HULL[1])
    return Part().add(back, front, rim)


# ───────────────────────────── 착륙선 ─────────────────────────────

def lander():
    """복고풍 뭉툭한 달 착륙선: 금박 하강단과 다리, 흰 선실, 빛나는 창 (폭 약 8.4 m, 높이 약 6.6 m)."""
    rng = random.Random(51)
    p = Part()
    ph = math.pi / 8
    # 하강단 (구겨진 금박)
    z0, z1 = 1.55, 2.75
    rings = [hp.ring(8, 1.9, z0, ph), hp.ring(8, 1.98, (z0 + z1) / 2, ph), hp.ring(8, 1.9, z1, ph)]
    for q in rings[1]:
        q.x += rng.uniform(-0.06, 0.06)
        q.y += rng.uniform(-0.06, 0.06)
        q.z += rng.uniform(-0.15, 0.15)
    stage = hp.loft(rings, True, True, True)
    p.add(_foilpaint(stage, rng))
    # 엔진 노즐
    p.add(hp.lathe([(0.86, 0.8), (0.58, 1.15), (0.34, 1.56)], 8, cap_top=False).paint(DARK).vary(rng, 0.08))
    p.add(hp.poly(list(reversed(hp.ring(8, 0.86, 0.8)))).paint(col('#1c1e26')))
    # 다리 넷 (앞·뒤·좌·우)
    ap = 1.9 * math.cos(ph)
    for k in range(4):
        az = math.radians(-90 + 90 * k)
        d = V(math.cos(az), math.sin(az), 0)
        s = V(-math.sin(az), math.cos(az), 0)
        foot = d * 3.55 + V(0, 0, 0.2)
        hip = d * (ap - 0.05) + V(0, 0, 2.45)
        knee = hip + (foot - hip) * 0.72
        leg = Part()
        leg.add(_foilpaint(hp.bar(hip, foot, 0.17, 0.17, cap0=False, cap1=False), rng))
        for sgn in (-1, 1):
            a = d * (ap * 0.96) + s * (sgn * 0.72) + V(0, 0, 1.62)
            leg.add(hp.bar(a, knee, 0.09, 0.09, cap0=False, cap1=False).paint(HULL[0]))
        leg.add(hp.lathe([(0.5, 0.0), (0.64, 0.1), (0.42, 0.22)], 7, phase=k).move(foot.x, foot.y, 0).paint(FOIL[1]).vary(rng, 0.1))
        p.add(leg)
    # 선실 (흰 판, 주황 띠)
    cz = z1
    cab = hp.lathe([(1.3, cz), (1.5, cz + 0.5), (1.5, cz + 0.7), (1.5, cz + 1.4), (1.02, cz + 2.0)], 8, phase=ph, cap_top=True)
    cc = [HULL[1], ORANGE, HULL[2], HULL[1]]
    for i in range(len(cab.f)):
        b = i // 8
        cab.c[i] = hp.vary(cc[b], rng, 0.035) if b < 4 else HULL[1]
    p.add(cab)
    capo = 1.5 * math.cos(ph)
    # 출입문(앞) + 발판 + 사다리
    fy = -capo - 0.02
    p.add(hp.quad(V(-0.45, fy, cz + 0.72), V(0.45, fy, cz + 0.72), V(0.45, fy, cz + 1.36), V(-0.45, fy, cz + 1.36)).paint(DARK))
    p.add(hp.quad(V(-0.33, fy - 0.02, cz + 0.8), V(0.33, fy - 0.02, cz + 0.8), V(0.33, fy - 0.02, cz + 1.28), V(-0.33, fy - 0.02, cz + 1.28)).paint(col('#59606f')))
    p.add(hp.quad(V(-0.2, fy - 0.04, cz + 1.08), V(0.2, fy - 0.04, cz + 1.08), V(0.2, fy - 0.04, cz + 1.2), V(-0.2, fy - 0.04, cz + 1.2)).paint(CYAN).emit())
    p.add(hp.box(1.0, 0.8, 0.08, bottom=True).move(0, -ap - 0.3, z1 - 0.02).paint(HULL[0]))
    top_l, bot_l = V(0, -ap - 0.68, z1 - 0.02), V(0, -3.25, 0.62)
    for sx in (-1, 1):
        p.add(hp.bar(top_l + V(sx * 0.28, 0, 0), bot_l + V(sx * 0.28, 0, 0), 0.05, 0.05, cap0=False).paint(HULL[1]))
    for k in range(5):
        t = (k + 0.5) / 5
        c = top_l + (bot_l - top_l) * t
        p.add(hp.bar(c + V(-0.28, 0, 0), c + V(0.28, 0, 0), 0.04, 0.04, cap0=False, cap1=False).paint(HULL[2]))
    # 눈처럼 보이는 세모 창 둘 (앞 대각 면, 발광)
    for sx in (-1, 1):
        az = math.radians(-90 + sx * 45)
        d = V(math.cos(az), math.sin(az), 0)
        s = V(-math.sin(az), math.cos(az), 0)
        c = d * (capo + 0.02) + V(0, 0, cz + 1.05)
        frame = hp.poly([c - s * 0.5 * sx + V(0, 0, 0.3), c + s * 0.42 * sx + V(0, 0, 0.3), c + s * 0.42 * sx - V(0, 0, 0.12), c - s * 0.2 * sx - V(0, 0, 0.3)]).orient(d).paint(DARK)
        c2 = c + d * 0.02
        glass = hp.poly([c2 - s * 0.4 * sx + V(0, 0, 0.23), c2 + s * 0.34 * sx + V(0, 0, 0.23), c2 + s * 0.34 * sx - V(0, 0, 0.07), c2 - s * 0.15 * sx - V(0, 0, 0.21)]).orient(d).paint(CYAN).emit()
        p.add(frame, glass)
    # 옆 연료통 (둥근 통 둘)
    for sx in (-1, 1):
        tank = hp.lathe([(0.0, -0.62), (0.44, -0.36), (0.44, 0.36), (0.0, 0.62)], 6, cap_top=False).rot('X', 90)
        tank.tones([HULL[0], HULL[1], HULL[2]], rng, 0.5)
        p.add(tank.move(sx * 1.72, 0.25, cz + 0.62))
        # 자세 제어 분사기
        r = Part()
        r.add(hp.box(0.3, 0.3, 0.26, bottom=True).paint(DARK))
        nz = col('#5b6070')
        r.add(hp.prism(4, 0.06, 0.13, 0.2).move(0, 0, 0.26).paint(nz))
        r.add(hp.prism(4, 0.06, 0.13, 0.2).rot('Y', sx * 90).move(sx * 0.15, 0, 0.13).paint(nz))
        p.add(r.move(sx * 1.42, -0.75, cz + 1.3))
    # 꼭대기: 도킹 고리, 접시 안테나, 채찍 안테나, 표지등
    tz = cz + 2.0
    p.add(hp.prism(8, 0.5, 0.44, 0.22, phase=ph).move(0, 0.1, tz).paint(DARK))
    p.add(hp.bar((0.62, 0.35, tz - 0.2), (0.95, 0.5, tz + 0.95), 0.07, 0.07, cap0=False).paint(HULL[0]))
    dish = _dish(0.78, 0.34, 8, rng)
    dish.add(hp.bar((0, 0, 0.05), (0, 0, 0.6), 0.04, 0.04, cap0=False).paint(HULL[0]))
    dish.add(cm.octa(0.07, 0.09).move(0, 0, 0.66).paint(BEACON).emit())
    p.add(dish.rot('X', 52).rot('Z', -28).move(0.98, 0.5, tz + 1.0))
    for (x, y, h, lean) in ((-0.7, 0.45, 1.5, -8), (-0.25, 0.75, 1.15, 5)):
        p.add(hp.prism(3, 0.025, 0.012, h).rot('Y', lean).move(x, y, tz - 0.15).paint(HULL[2]))
    p.add(cm.octa(0.1, 0.12).move(-0.7 - 0.2, 0.45, tz + 1.36).paint(BEACON).emit())
    return p


# ───────────────────────────── 바위 ─────────────────────────────

def rock_a():
    """분화구 가장자리의 큰 둥근 바위 무더기 (폭 약 4.6 m)."""
    rng = random.Random(61)
    p = Part()
    for (x, y, rx, ry, rz, n) in ((0.0, 0.1, 1.75, 1.5, 1.7, 30), (-1.55, -0.5, 0.95, 0.85, 0.8, 16), (1.5, -0.55, 0.8, 0.75, 0.6, 13),
                                  (0.9, 1.25, 0.9, 0.7, 0.75, 13), (-0.5, -1.45, 0.45, 0.4, 0.3, 9), (2.0, 0.6, 0.35, 0.3, 0.25, 8)):
        p.add(cm.rock(rng, (x, y, 0), (rx, ry, rz), n, MOON, jit=0.55))
    return p.ground()


def _shard(rng, h, r, lean, yaw, pal):
    """기울어진 뾰족 바위: 밑동 고리 → 가운데 고리 → 어깨 고리 → 꼭짓점의 볼록 껍질."""
    pts = []
    for (n, rr, zf, off, lf) in ((6, 1.0, 0.0, 0.0, 0.0), (6, 0.82, 0.42, 0.5, 0.4), (4, 0.42, 0.78, 0.2, 0.78)):
        for i in range(n):
            a = 2 * math.pi * i / n + off + rng.uniform(-0.25, 0.25)
            q = r * rr * rng.uniform(0.82, 1.15)
            pts.append(V(math.cos(a) * q + lean * lf, math.sin(a) * q, h * zf * (rng.uniform(0.9, 1.1) if zf else 0.0)))
    pts.append(V(lean + rng.uniform(-0.08, 0.08), rng.uniform(-0.1, 0.1), h))
    s = hp.hull(pts)
    s.tones(pal, rng, 0.6)
    s.drop(lambda i, c, nn: nn.z < -0.95 and c.z < 0.02)
    return s.rot('Z', yaw)


def rock_b():
    """뾰족하게 솟은 바위 조각들 (높이 약 3.6 m)."""
    rng = random.Random(67)
    p = Part()
    p.add(_shard(rng, 3.6, 1.05, 0.7, 10, MOON).move(0.0, 0.2, 0))
    p.add(_shard(rng, 2.4, 0.8, -0.6, 160, MOON).move(-1.1, -0.3, 0))
    p.add(_shard(rng, 1.6, 0.65, 0.5, -60, MOON).move(1.15, -0.5, 0))
    for (x, y, r) in ((-0.4, -1.2, 0.4), (1.7, 0.6, 0.35), (-1.7, 0.8, 0.3)):
        p.add(cm.rock(rng, (x, y, 0), (r, r * 0.9, r * 0.7), 8, MOON))
    return p.ground()


# ───────────────────────────── 분화구 ─────────────────────────────

def crater():
    """얕은 분화구 고리 (지름 약 8.4 m). 경기장 바깥 땅 위에 그대로 얹는다."""
    rng = random.Random(71)
    p = Part()
    n = 20
    spec = [(4.15, 0.0), (3.5, 0.26), (2.95, 0.62), (2.55, 0.46), (1.9, 0.1)]
    rings = []
    amp = [rng.uniform(0.75, 1.3) for _ in range(n)]
    rj = [rng.uniform(0.94, 1.07) for _ in range(n)]
    for k, (r, z) in enumerate(spec):
        rg = hp.ring(n, r, 0.0, phase=0.1)
        out = []
        for j, q in enumerate(rg):
            f = rj[j] * (1.0 + (rng.uniform(-0.03, 0.03) if k else 0.0))
            zz = z * amp[j] + (rng.uniform(-0.04, 0.04) if 0 < k < 4 else 0.0)
            out.append(V(q.x * f, q.y * f, max(0.0, zz) if k else 0.0))
        rings.append(out)
    rings.append([V(0.15, -0.1, 0.07)])
    cr = hp.loft(rings)
    bandc = [MOON[2], MOON[3], MOON[0], MOON[1], hp.mix(MOON[1], MOON[2], 0.4)]
    for i in range(len(cr.f)):
        cr.c[i] = hp.vary(bandc[min(4, i // n)], rng, 0.06)
    p.add(cr)
    for k in range(7):
        a = rng.uniform(0, 6.28)
        d = rng.choice([3.1, 3.6, 4.3, 4.6])
        r = rng.uniform(0.16, 0.34)
        zb = 0.5 if d < 3.3 else (0.2 if d < 3.8 else 0.0)
        p.add(cm.rock(rng, (math.cos(a) * d, math.sin(a) * d, zb), (r, r * 0.85, r * 0.7), 7, MOON))
    return p.ground()


# ───────────────────────────── 안테나 ─────────────────────────────

def antenna():
    """접시 안테나 기지: 삼각 받침, 장비함, 태양 전지판, 끝에 붉은 표지등 (높이 약 5 m)."""
    rng = random.Random(77)
    p = Part()
    # 삼각 받침
    for k in range(3):
        a = math.radians(90 + 120 * k)
        foot = V(math.cos(a) * 1.55, math.sin(a) * 1.55, 0)
        p.add(hp.bar(foot + V(0, 0, 0.06), V(0, 0, 1.7), 0.12, 0.12, cap0=False, cap1=False).paint(HULL[0]))
        p.add(hp.prism(6, 0.3, 0.24, 0.12).move(foot.x, foot.y, 0).paint(FOIL[1]).vary(rng, 0.08))
    p.add(hp.prism(6, 0.24, 0.17, 2.9, cap_top=True).paint(HULL[1]).vary(rng, 0.04))
    p.add(hp.prism(6, 0.3, 0.3, 0.16, cap_bottom=True).move(0, 0, 1.62).paint(ORANGE))
    # 장비함 (발광 표시등)
    bx = Part()
    bx.add(hp.box(0.8, 0.5, 0.7).paint(HULL[1]))
    bx.add(hp.quad(V(-0.3, -0.26, 0.42), V(-0.12, -0.26, 0.42), V(-0.12, -0.26, 0.56), V(-0.3, -0.26, 0.56)).paint(CYAN).emit())
    bx.add(hp.quad(V(-0.04, -0.26, 0.42), V(0.14, -0.26, 0.42), V(0.14, -0.26, 0.56), V(-0.04, -0.26, 0.56)).paint(col('#7dff9a')).emit())
    bx.add(hp.quad(V(-0.3, -0.26, 0.12), V(0.3, -0.26, 0.12), V(0.3, -0.26, 0.3), V(-0.3, -0.26, 0.3)).paint(DARK))
    p.add(bx.rot('Z', -20).move(1.0, -0.75, 0))
    # 접시 (앞-오른쪽 위를 본다)
    d = _dish(1.8, 0.72, 10, rng)
    focus = V(0, 0, 1.75)
    for k in range(3):
        a = math.radians(30 + 120 * k)
        d.add(hp.bar(V(math.cos(a) * 1.72, math.sin(a) * 1.72, 0.7), focus, 0.05, 0.05, cap0=False, cap1=False).paint(HULL[0]))
    d.add(hp.prism(6, 0.16, 0.1, 0.26, cap_bottom=True).move(0, 0, 1.62).paint(DARK))
    d.add(cm.octa(0.13, 0.17).move(0, 0, 2.02).paint(BEACON).emit())
    d.add(hp.box(0.5, 0.5, 0.4, bottom=True).move(0, 0, -0.38).paint(DARK))
    p.add(d.rot('X', 48).rot('Z', 24).move(0, 0, 3.25))
    # 작은 태양 전지판
    sp = Part()
    for i in range(3):
        for j in range(2):
            x0, y0 = -0.9 + i * 0.6, -0.4 + j * 0.4
            sp.add(hp.quad(V(x0 + 0.03, y0 + 0.03, 0.02), V(x0 + 0.57, y0 + 0.03, 0.02), V(x0 + 0.57, y0 + 0.37, 0.02), V(x0 + 0.03, y0 + 0.37, 0.02)).paint(SOLAR[(i + j) % 2]))
    sp.add(hp.box(1.8, 0.8, 0.04, bottom=True).move(0, 0, -0.03).paint(HULL[2]))
    sp.rot('X', 38).move(0, 0, 1.25)
    sp.add(hp.bar((0, 0.05, 0), (0, 0.05, 1.2), 0.08, 0.08, cap0=False, cap1=False, up=(0, 1, 0)).paint(HULL[0]))
    p.add(sp.rot('Z', 150).move(-1.55, -1.0, 0))
    return p.ground()


# ───────────────────────────── 지구 ─────────────────────────────

# 10도 칸 세계 지도 (위도 75N → 65S, 경도 -180 → 170). '#' = 땅.
WORLD = [
    "......####..####...........##.......",   # 75N
    ".########.##.##.#..#################",   # 65N
    "..#..#######.....###############..#.",   # 55N
    "......######.....################...",   # 45N
    "......#####......##..###########....",   # 35N
    ".......##.......########.#####......",   # 25N
    "........##......#######..#.##.#.....",   # 15N
    "..........###....######....###......",   # 5N
    "..........#####....###......#####...",   # 5S
    "..........####.....####.......###...",   # 15S
    "...........###.....###.......#####..",   # 25S
    "...........##.......#........#.###.#",   # 35S
    "...........#....................#..#",   # 45S
    "...........#........................",   # 55S
    "...........##.......................",   # 65S
]


def _is_land(lat, lon):
    lon = (lon + 180.0) % 360.0 - 180.0
    r = int((80.0 - lat) // 10)
    if r < 0 or r >= len(WORLD):
        return False
    c = int((lon + 180.0) // 10) % 36
    return WORLD[r][c] == '#'


def earth():
    """하늘에 거는 각진 지구 (반지름 6 m, 원점 = 중심). 앞(+Z)에 동아시아·태평양이 보인다."""
    rng = random.Random(81)
    g = hp.geodesic(5, 6.0)
    ocean = [col('#15479f'), col('#1c5fc0'), col('#2a79d6')]
    shallow = col('#45a3e6')
    green = [col('#2f8f3e'), col('#4fae4a'), col('#79c257')]
    sand, tundra, ice, cloud = col('#dcc47c'), col('#8fb07a'), col('#f3f8fc'), col('#ffffff')

    def paint(i, c, nrm):
        n = c.normalized()
        lat = math.degrees(math.asin(max(-1.0, min(1.0, n.z))))
        lon = math.degrees(math.atan2(n.x, -n.y)) + 127.0
        lon = (lon + 180.0) % 360.0 - 180.0
        if lat > 79 or lat < -69:
            return hp.vary(ice, rng, 0.02, 0.0)
        cl = mnoise.noise(V(n.x * 2.4 + 7.3, n.y * 2.4 - 1.7, n.z * 4.2 + 2.2))
        if cl > 0.56:          # 아트 리뷰: 구름을 줄여 대륙 모양이 읽히게 했다
            return hp.vary(cloud, rng, 0.03, 0.0)
        if _is_land(lat, lon):
            if lat > 60:
                base = tundra
            elif (14 < lat < 33 and -18 < lon < 62) or (-32 < lat < -18 and 118 < lon < 143) or (36 < lat < 49 and 55 < lon < 112):
                base = sand
            elif abs(lat) < 12:
                base = green[0]
            else:
                base = rng.choice(green[1:])
            return hp.vary(base, rng, 0.05)
        near = any(_is_land(lat + dy, lon + dx) for dy, dx in ((7, 0), (-7, 0), (0, 9), (0, -9)))
        if near:
            return hp.vary(shallow, rng, 0.04)
        return hp.vary(rng.choice(ocean), rng, 0.04)
    g.paint_fn(paint)
    g.rot('X', 20)      # 북반구가 조금 더 보이게 기울인다
    return g


# ───────────────────────────── 거주 돔 ─────────────────────────────

def dome():
    """작은 유리 거주 돔: 흰 받침 고리와 빛나는 창, 앞쪽 에어록, 연료통, 태양 전지판 (지름 약 7 m)."""
    rng = random.Random(91)
    p = Part()
    n = 12
    ph = math.pi / n
    R = 3.05
    # 받침 고리
    base = hp.lathe([(3.6, 0.0), (3.55, 0.28), (3.3, 0.28), (3.3, 1.02), (3.36, 1.02), (3.36, 1.2), (3.05, 1.2)], n, phase=ph, cap_top=False)
    bc = [HULL[0], HULL[1], HULL[2], ORANGE, ORANGE, HULL[1]]
    for i in range(len(base.f)):
        base.c[i] = hp.vary(bc[i // n], rng, 0.03)
    p.add(base)
    # 고리 벽의 창 (발광)
    apo = 3.3 * math.cos(ph)
    for k in range(n):
        az = math.radians(360.0 * k / n)
        if abs(((math.degrees(az) + 90) + 180) % 360 - 180) < 20:
            continue                                   # 앞쪽은 에어록 자리
        d = V(math.cos(az), math.sin(az), 0)
        s = V(-math.sin(az), math.cos(az), 0)
        c = d * (apo + 0.02) + V(0, 0, 0.66)
        w = hp.poly([c - s * 0.5 - V(0, 0, 0.17), c + s * 0.5 - V(0, 0, 0.17), c + s * 0.5 + V(0, 0, 0.17), c - s * 0.5 + V(0, 0, 0.17)]).orient(d)
        p.add(w.paint(col('#ffe9a8') if k % 3 else CYAN).emit())
    # 유리 돔 (세모 판)
    rings = []
    for k, el in enumerate((0, 24, 47, 69)):
        e = math.radians(el)
        rings.append(hp.ring(n, R * math.cos(e), 1.2 + R * math.sin(e), phase=ph + (math.pi / n) * k))
    rings.append([V(0, 0, 1.2 + R)])
    gl = hp.loft(rings)
    glass = [col('#4fb7d6'), col('#7dd3e8'), col('#aee9f4'), col('#e1fafd')]
    plant = [col('#3f9a55'), col('#5fb86a')]
    gt = gl.triangulated()
    gt.tones(glass, rng, 0.9)
    for i in range(len(gt.f)):
        c = gt.center(i)
        if c.z < 1.2 + R * 0.36 and rng.random() < 0.45:
            gt.c[i] = hp.mix(rng.choice(plant), glass[1], 0.25)     # 안쪽 식물이 비친다
    p.add(gt)
    # 에어록 (앞)
    al = hp.extrude([(-0.8, 0.0), (0.8, 0.0), (0.8, 1.35), (0.42, 1.8), (-0.42, 1.8), (-0.8, 1.35)], 1.9, y0=-4.75)
    al.drop(lambda i, c, nn: nn.y > 0.9 or nn.z < -0.9)
    al.paint_fn(lambda i, c, nn: HULL[2] if nn.z > 0.3 else HULL[1])
    p.add(al)
    fy = -4.77
    p.add(hp.poly([V(-0.55, fy, 0.12), V(0.55, fy, 0.12), V(0.55, fy, 1.25), V(0.3, fy, 1.55), V(-0.3, fy, 1.55), V(-0.55, fy, 1.25)]).paint(ORANGE))
    p.add(hp.quad(V(-0.42, fy - 0.02, 0.12), V(0.42, fy - 0.02, 0.12), V(0.42, fy - 0.02, 1.2), V(-0.42, fy - 0.02, 1.2)).paint(DARK))
    p.add(hp.quad(V(-0.28, fy - 0.04, 0.78), V(0.28, fy - 0.04, 0.78), V(0.28, fy - 0.04, 1.06), V(-0.28, fy - 0.04, 1.06)).paint(CYAN).emit())
    p.add(hp.box(1.5, 0.7, 0.12).move(0, -5.1, 0).paint(HULL[0]))
    for sx in (-1, 1):
        p.add(hp.box(0.14, 0.1, 0.2, bottom=True).move(sx * 0.68, fy - 0.05, 1.5).paint(col('#ffe9a8')).emit())
    # 연료통 둘 (오른쪽)
    for k, (x, y) in enumerate(((4.1, -1.2), (4.25, 0.0))):
        t = hp.lathe([(0.0, -1.0), (0.48, -0.8), (0.48, 0.8), (0.0, 1.0)], 6, cap_top=False).rot('X', 90)
        t.tones([HULL[0], HULL[1], HULL[2]], rng, 0.5)
        t.paint_fn(lambda i, c, nn: ORANGE if abs(c.y) > 0.82 else None)
        p.add(t.rot('Z', 15 - 30 * k).move(x, y, 0.62))
        p.add(hp.box(0.7, 0.5, 0.3).move(x, y, 0).paint(DARK))
    # 태양 전지판 (왼쪽)
    sp = Part()
    for i in range(4):
        for j in range(2):
            x0, y0 = -1.2 + i * 0.6, -0.5 + j * 0.5
            sp.add(hp.quad(V(x0 + 0.03, y0 + 0.03, 0.02), V(x0 + 0.57, y0 + 0.03, 0.02), V(x0 + 0.57, y0 + 0.47, 0.02), V(x0 + 0.03, y0 + 0.47, 0.02)).paint(SOLAR[(i + j) % 2]))
    sp.add(hp.box(2.4, 1.0, 0.05, bottom=True).move(0, 0, -0.04).paint(HULL[2]))
    sp.rot('X', 40).move(0, 0, 1.3)
    sp.add(hp.bar((0, 0.08, 0), (0, 0.08, 1.25), 0.1, 0.1, cap0=False, cap1=False, up=(0, 1, 0)).paint(HULL[0]))
    p.add(sp.rot('Z', -70).move(-4.3, -0.9, 0))
    # 안테나 기둥 + 표지등 (뒤 왼쪽)
    p.add(hp.prism(4, 0.06, 0.035, 3.6).move(-2.9, 2.5, 0.2).paint(HULL[1]))
    p.add(hp.bar((-3.3, 2.5, 3.1), (-2.5, 2.5, 3.1), 0.04, 0.04).paint(HULL[1]))
    p.add(cm.octa(0.12, 0.15).move(-2.9, 2.5, 3.95).paint(BEACON).emit())
    p.add(hp.box(0.5, 0.5, 0.25).move(-2.9, 2.5, 0).paint(DARK))
    return p.ground()


PROPS = [
    dict(id='moon_lander', fn=lander, budget=1200, ao=(0.5, 0.15), desc='복고풍 뭉툭한 달 착륙선(일반적인 디자인): 금박 하강단과 다리, 흰 선실, 창·표지등 발광 (폭 약 8.4 m)'),
    dict(id='moon_rock_a', fn=rock_a, budget=400, ao=(0.6, 0.22), desc='분화구 가장자리의 큰 둥근 바위 무더기 (폭 약 4.6 m)'),
    dict(id='moon_rock_b', fn=rock_b, budget=400, ao=(0.6, 0.22), desc='뾰족하게 솟은 바위 조각들 (높이 약 3.6 m)'),
    dict(id='moon_crater', fn=crater, budget=600, desc='얕은 분화구 고리, 땅 위에 그대로 얹는다 (지름 약 8.6 m, 테두리 높이 약 0.7 m)'),
    dict(id='moon_antenna', fn=antenna, budget=1200, ao=(0.4, 0.15), desc='접시 안테나 기지: 삼각 받침, 장비함, 태양 전지판, 끝의 붉은 표지등 발광 (높이 약 5 m)'),
    dict(id='moon_earth', fn=earth, budget=600, anchor='centre', desc='하늘에 거는 각진 지구, 반지름 6 m, 원점이 중심. 앞(+Z)에 동아시아·태평양'),
    dict(id='moon_dome', fn=dome, budget=1200, ao=(0.5, 0.15), desc='작은 유리 거주 돔: 흰 받침 고리의 빛나는 창, 앞쪽 에어록, 연료통, 태양 전지판 (폭 약 9.5 m)'),
]

if __name__ == '__main__':
    cm.main('moon', PROPS)
