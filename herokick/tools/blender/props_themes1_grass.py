#!/usr/bin/env python3
"""props_themes1_grass.py — 잔디 구장(햇살 좋은 경기장 공원) 둘레 소품.

    /opt/hk-venv/bin/python herokick/tools/blender/props_themes1_grass.py [prop_id ...]

Blender 좌표로 만든다: +Z 위, 앞 = -Y (내보내면 glTF +Z 가 앞).
"""
import math, random
import props_themes1_common as cm
from props_themes1_common import hp, Part, V, col

GREEN_A = [col(c) for c in ('#1f6b3a', '#2f8f3f', '#4caf45', '#78c648', '#a9d957')]
GREEN_B = [col(c) for c in ('#14503a', '#1c6a47', '#278752', '#3ea763', '#74cc7c')]
GREEN_BUSH = [col(c) for c in ('#2a7a3a', '#3c9a40', '#5cb848', '#8fd455', '#c3e86a')]
BARK = hp.ramp(col('#7a5230'), 4, 0.72, 1.12)
NEUTRAL = col('#f3efe6')      # 게임이 팀 색으로 물들이는 밝은 중간색
NEUTRAL_D = col('#d8d2c4')


def tree_a():
    """넓게 퍼진 활엽수 (약 6.8 m)."""
    rng = random.Random(11)
    p = Part()
    trunk = hp.tube([(0, 0, 0), (0.06, 0, 1.1), (-0.08, 0.04, 2.3), (0.0, 0, 3.6)], [0.48, 0.31, 0.26, 0.16], n=6, cap_end=False)
    p.add(trunk.floor().tones(BARK, rng, 0.5))
    for path, rad in (([(-0.05, 0, 2.0), (-0.85, 0.1, 2.8), (-1.5, 0.15, 3.5)], [0.15, 0.11, 0.06]),
                      ([(0.0, 0, 2.3), (0.8, -0.15, 3.0), (1.4, -0.1, 3.7)], [0.14, 0.1, 0.06]),
                      ([(0.0, 0, 2.5), (0.1, 0.7, 3.2), (0.1, 1.2, 3.8)], [0.12, 0.09, 0.05])):
        p.add(hp.tube(path, rad, n=4, cap_end=False).tones(BARK, rng, 0.5))
    clumps = [((0.0, 0.1, 4.95), (2.35, 2.1, 1.55), 24),
              ((-1.75, -0.2, 3.95), (1.55, 1.4, 1.1), 16),
              ((1.6, -0.3, 4.1), (1.6, 1.45, 1.15), 16),
              ((0.1, -1.45, 3.75), (1.35, 1.15, 0.95), 14),
              ((0.2, 1.4, 4.2), (1.5, 1.2, 1.05), 14),
              ((0.5, 0.0, 6.0), (1.35, 1.25, 0.85), 14)]
    for c, r, n in clumps:
        p.add(cm.foliage(rng, c, r, n, GREEN_A))
    return p


def _tier(rng, z, r, h, n, pal, lean=0.0):
    """원뿔 층 하나: 지그재그 치맛자락 + 안으로 접힌 아랫면."""
    ph = rng.uniform(0, 6.28)
    rim = []
    for i in range(2 * n):
        a = ph + math.pi * i / n
        rr = r * (1.0 if i % 2 == 0 else 0.72) * rng.uniform(0.94, 1.06)
        rim.append(V(math.cos(a) * rr, math.sin(a) * rr, z + (0.0 if i % 2 == 0 else 0.16 * h) + rng.uniform(-0.04, 0.04)))
    apex = V(lean + rng.uniform(-0.06, 0.06), rng.uniform(-0.06, 0.06), z + h)
    top = hp.loft([rim, [apex]])
    top.tones(pal[1:], rng, 0.8)
    under = hp.loft([[V(0, 0, z + 0.22 * h)], rim]).paint(pal[0])
    return Part().add(top, under)


def tree_b():
    """층층이 쌓인 침엽수 (약 7 m)."""
    rng = random.Random(23)
    p = Part()
    p.add(hp.tube([(0, 0, 0), (0.02, 0, 1.0), (0, 0, 2.2)], [0.36, 0.24, 0.18], n=6, cap_end=False).floor().tones(BARK, rng, 0.5))
    z = 1.25
    for i in range(5):
        r = 2.15 - i * 0.4
        h = 2.0 - i * 0.12
        p.add(_tier(rng, z, r, h, 7 if i < 3 else 6, GREEN_B if i < 4 else GREEN_B[1:] + [col('#9be08c')], lean=0.03 * i))
        z += h * 0.56
    return p


def bush():
    """꽃 핀 덤불 (폭 약 2.8 m)."""
    rng = random.Random(5)
    p = Part()
    specs = [((0.0, 0.05), (1.05, 0.9, 1.25), 22), ((-0.95, 0.2), (0.75, 0.68, 0.9), 15), ((0.9, -0.15), (0.8, 0.7, 1.0), 15),
             ((0.1, -0.7), (0.6, 0.5, 0.7), 11)]
    blobs = []
    for (x, y), r, n in specs:
        b = cm.foliage(rng, (x, y, 0.3 * r[2]), r, n, GREEN_BUSH, flat=-0.3)
        b.drop(lambda i, c, nn: nn.z < -0.9 and c.z < 0.1)
        blobs.append(b)
        p.add(b)
    flowers = [col('#ff6fa3'), col('#fff4e0'), col('#ffd23f'), col('#ff8fb8')]
    spots = []
    for b in blobs:
        for i in range(len(b.f)):
            n = b.normal(i)
            if n.z > 0.2 and n.y < 0.6:
                spots.append((b.center(i), n))
    rng.shuffle(spots)
    for k, (c, n) in enumerate(spots[:10]):
        f = cm.octa(0.15, 0.1).rot('Z', rng.uniform(0, 90)).paint(flowers[k % len(flowers)]).bake_strength(0.4)
        p.add(f.move(*(c + n * 0.06)))
    return p


def hill():
    """멀리 보이는 부드러운 언덕 (폭 약 40 m)."""
    rng = random.Random(3)
    p = Part()
    # 아트 리뷰: 옅고 납작한 한 가지 초록이라 띠처럼 보였다. 발치는 짙게, 능선은 밝은 연두로 벌리고
    # 해를 받는 면/등진 면을 나눠 칠했으며, 능선의 나무를 키우고 둥근 활엽수 덩이를 섞었다.
    c_lo, c_hi = col('#2c8a45'), col('#bfe862')
    c_shade = col('#23755a')

    def mound(n, sx, sy, H, cx, cy, seed):
        r2 = random.Random(seed)
        rings = []
        for rf in (1.0, 0.8, 0.52, 0.26):
            hgt = H * (1 - rf * rf) ** 1.25
            rg = hp.ring(n, rf, hgt, phase=0.2)
            rings.append([V(q.x * sx * r2.uniform(0.93, 1.07) + cx, q.y * sy * r2.uniform(0.93, 1.07) + cy,
                            q.z * (r2.uniform(0.9, 1.1) if rf < 1.0 else 0.0)) for q in rg])
        rings.append([V(cx + r2.uniform(-0.6, 0.6), cy + r2.uniform(-0.4, 0.4), H)])
        m = hp.loft(rings)
        m.grad(c_lo, c_hi, 2, 0.0, 7.6, steps=5).vary(r2, 0.05, 0.01)
        for i in range(len(m.f)):
            nn = m.normal(i)
            lit = nn.x * 0.55 - nn.y * 0.45
            if lit < -0.12:
                m.c[i] = hp.mix(m.c[i], c_shade, 0.42)
            elif lit > 0.3:
                m.c[i] = hp.mix(m.c[i], col('#d8f07a'), 0.25)
        return m

    p.add(mound(18, 20.0, 7.5, 7.4, 0.0, 0.0, 1))
    p.add(mound(12, 11.0, 6.0, 5.3, 10.5, 1.5, 2))
    p.add(mound(12, 9.5, 5.5, 4.2, -12.0, 1.0, 4))
    # 능선 위 작은 나무들
    spots = [(-14.5, 1.0, 3.3), (-11.0, 1.8, 3.9), (-6.5, 1.2, 5.6), (-3.0, 2.2, 6.6), (2.5, 1.6, 6.9), (6.0, 2.4, 6.3),
             (9.5, 2.6, 5.4), (13.0, 2.4, 4.5), (16.0, 1.6, 2.6), (-0.5, -1.5, 6.6), (-8.5, -1.8, 4.4)]
    for (x, y, z) in spots:
        s = rng.uniform(2.0, 3.0)
        t = Part()
        t.add(hp.prism(5, 0.75 * s, 0, 1.5 * s, phase=rng.uniform(0, 6)).move(0, 0, 0.0).tones(GREEN_B[:4], rng, 0.6))
        t.add(hp.prism(5, 0.52 * s, 0, 1.2 * s, phase=rng.uniform(0, 6)).move(0, 0, 0.8 * s).tones(GREEN_B[1:], rng, 0.6))
        p.add(t.move(x, y, z - 0.7))
    for (x, y, z, r) in ((-9.0, -0.6, 4.6, 1.9), (4.2, -1.2, 6.2, 2.2), (11.5, -0.4, 4.6, 1.8), (-16.5, -0.5, 2.2, 1.6), (17.5, 0.2, 2.0, 1.5),
                         (-4.8, -2.6, 5.0, 1.7)):
        p.add(cm.foliage(rng, (x, y, z + r * 0.35), (r * 1.25, r, r * 0.9), 10, GREEN_A, flat=-0.4))
    return p


def flagpole_row():
    """깃대 다섯 개 한 줄 (가로 약 11 m).

    아트 리뷰: 흰 중간색 깃발은 잔디 위에서 창백했다. 축제 깃발 다섯 색(빨강·노랑·흰 바탕 파랑 띠·청록·파랑)으로 구웠다.
    소품 전체를 곱해 물들이면 깃대까지 물들어, 팀 색은 관중·광고판 쪽에 맡긴다."""
    rng = random.Random(8)
    p = Part()
    stone = hp.ramp(col('#8f9198'), 3, 0.82, 1.08)
    steel = col('#c9ced6')
    gold = col('#f2c230')
    heights = [6.4, 7.0, 7.6, 7.0, 6.4]
    fest = [(col('#e23b2e'), col('#ffd84a')), (col('#ffb627'), col('#e23b2e')), (col('#f7f4ec'), col('#2f66c8')),
            (col('#1fa6a0'), col('#ffd84a')), (col('#2f66c8'), col('#f7f4ec'))]            # (바탕, 띠)
    for k, H in enumerate(heights):
        body, stripe = fest[k]
        x = (k - 2) * 2.5
        q = Part()
        q.add(hp.box(0.56, 0.56, 0.24).tones(stone, rng, 0.3))
        q.add(hp.box(0.36, 0.36, 0.2, top=(0.8, 0.8)).move(0, 0, 0.24).tones(stone, rng, 0.3))
        q.add(hp.prism(6, 0.075, 0.05, H - 0.44, cap_top=False).move(0, 0, 0.44).paint(steel))
        q.add(cm.octa(0.13, 0.17).move(0, 0, H + 0.12).paint(gold))
        az = H - 0.45
        q.add(hp.bar((0, 0, az), (1.08, 0, az), 0.05, 0.05, cap0=False).paint(steel))
        # 세로 깃발: 살짝 물결, 끝은 제비꼬리
        x0, x1, zt, L = 0.14, 1.02, az - 0.06, 3.1
        ph = k * 1.3
        seg = 5

        def wave(t):
            return 0.09 * math.sin(ph + t * 4.2) * (0.3 + t)
        rows = [(zt - L * j / seg, wave(j / seg)) for j in range(seg + 1)]
        ban = Part()
        for j in range(seg):
            (za, ya), (zb, yb) = rows[j], rows[j + 1]
            c = stripe if j == 1 else (body if j % 2 == 0 else hp.mul(body, 0.92))
            ban.add(hp.quad(V(x0, ya, za), V(x0, yb, zb), V(x1, yb, zb), V(x1, ya, za)).paint(c))
        zb, yb = rows[-1]
        xm = (x0 + x1) / 2
        ban.add(hp.tri(V(x0, yb, zb), V(x0, yb + 0.03, zb - 0.5), V(xm, yb, zb)).paint(hp.mul(body, 0.84)))
        ban.add(hp.tri(V(xm, yb, zb), V(x1, yb + 0.03, zb - 0.5), V(x1, yb, zb)).paint(hp.mul(body, 0.84)))
        q.add(hp.double_sided(ban, under=0.86))
        p.add(q.move(x, 0, 0))
    return p


def _arch_face(a_in, b_in, a_out, b_out, zs, hw, zt, n, c_wall, c_v1, c_v2, y):
    """아치 앞면(-Y 를 본다): 홍예석 띠 + 그 위 벽."""
    inner = [(-a_in * math.cos(math.pi * i / n), zs + b_in * math.sin(math.pi * i / n)) for i in range(n + 1)]
    outer = [(-a_out * math.cos(math.pi * i / n), zs + b_out * math.sin(math.pi * i / n)) for i in range(n + 1)]
    f = Part()
    for i in range(n):
        f.add(hp.quad(V(inner[i][0], y, inner[i][1]), V(inner[i + 1][0], y, inner[i + 1][1]),
                      V(outer[i + 1][0], y, outer[i + 1][1]), V(outer[i][0], y, outer[i][1])).paint(c_v1 if i % 2 else c_v2))
    pts = [V(x, y, z) for x, z in outer] + [V(hw, y, zt), V(-hw, y, zt)]
    f.add(hp.poly(pts).paint(c_wall))
    return f, inner


def gate():
    """경기장 입구 아치문 (폭 약 9.8 m, 높이 약 8 m)."""
    rng = random.Random(2)
    p = Part()
    cream, cream_d, trim = col('#f3e1b8'), col('#e2c88f'), col('#d9b676')
    stone = hp.ramp(col('#a8937a'), 3, 0.85, 1.08)
    roof = hp.ramp(col('#d8523a'), 4, 0.8, 1.12)
    navy = col('#33415c')
    gold = col('#f2c230')
    D = 1.5  # 아치 두께
    # 아트 리뷰: 밝은 중간색(흰) 깃발·현판이 크림색 벽에 묻혔다. 두 맞수 팀을 뜻하는 빨강·파랑 깃발과 금빛 현판으로 구웠다.
    team = {-1: (col('#e23b2e'), col('#b3261f')), 1: (col('#2f66c8'), col('#1f4691'))}
    amber = col('#ffc23a')
    # 바닥 단
    p.add(hp.box(10.2, 3.4, 0.16).paint(col('#b9aa92')))
    p.add(hp.box(5.2, 1.0, 0.1).move(0, -2.0, 0).paint(col('#c7b9a2')))
    # 탑 두 개
    for sx in (-1, 1):
        t = Part()
        t.add(hp.box(2.6, 2.6, 0.75, top=(0.94, 0.94)).move(0, 0, 0.16).tones(stone, rng, 0.3))
        t.add(hp.box(2.2, 2.2, 5.1, top=(0.95, 0.95), top_cap=False).move(0, 0, 0.91).paint(cream))
        t.add(hp.box(2.5, 2.5, 0.32, bottom=True).move(0, 0, 6.01).paint(trim))
        t.add(hp.prism(4, 2.5 / math.sqrt(2) + 0.18, 0.0, 1.55, phase=math.pi / 4).move(0, 0, 6.33).tones(roof, rng, 0.5))
        t.add(hp.prism(4, 0.06, 0.06, 0.5, phase=math.pi / 4).move(0, 0, 7.8).paint(gold))
        t.add(cm.octa(0.16, 0.2).move(0, 0, 8.4).paint(gold))
        # 앞·뒤 깃발 (팀 색으로 물들 밝은 색)
        for sy in (-1, 1):
            b = Part()
            b.add(hp.quad(V(-0.5, 0, 3.75), V(0.5, 0, 3.75), V(0.5, 0, 5.5), V(-0.5, 0, 5.5)).paint(team[sx][0]))
            b.add(hp.quad(V(-0.5, 0, 3.52), V(0.5, 0, 3.52), V(0.5, 0, 3.75), V(-0.5, 0, 3.75)).paint(amber))
            b.add(hp.quad(V(-0.5, 0, 3.3), V(0.5, 0, 3.3), V(0.5, 0, 3.52), V(-0.5, 0, 3.52)).paint(team[sx][0]))
            b.add(hp.tri(V(-0.5, 0, 3.3), V(0, 0, 2.85), V(0.5, 0, 3.3)).paint(team[sx][1]))
            b.add(hp.quad(V(-0.6, -0.03, 5.5), V(0.6, -0.03, 5.5), V(0.6, -0.03, 5.62), V(-0.6, -0.03, 5.62)).paint(navy))
            b = hp.double_sided(b, under=0.8)
            b.move(0, -1.17, 0)
            if sy > 0:
                b.rot('Z', 180)
            t.add(b)
        # 앞 등불
        lamp = Part()
        lamp.add(hp.box(0.3, 0.26, 0.42, bottom=True).move(0, 0, 0).paint(col('#ffe08a')).emit())
        lamp.add(hp.box(0.4, 0.34, 0.08, bottom=True).move(0, 0, 0.42).paint(navy))
        lamp.add(hp.box(0.2, 0.3, 0.07).move(0, 0.1, -0.07).paint(navy))
        t.add(lamp.move(0, -1.3, 2.05))
        # 바깥 옆면 좁은 창
        t.add(hp.quad(V(0, -0.22, 3.2), V(0, 0.22, 3.2), V(0, 0.22, 4.6), V(0, -0.22, 4.6)).move(1.165, 0, 0).paint(navy)
              if sx > 0 else
              hp.quad(V(0, 0.22, 3.2), V(0, -0.22, 3.2), V(0, -0.22, 4.6), V(0, 0.22, 4.6)).move(-1.165, 0, 0).paint(navy))
        p.add(t.move(sx * 3.6, 0, 0))
    # 아치
    zs, zt, hw = 3.5, 6.55, 2.55
    front, inner = _arch_face(2.1, 1.75, 2.55, 2.25, zs, hw, zt, 10, cream, cream_d, col('#f8ecd0'), -D / 2)
    p.add(front, front.mirrored('Y'))
    for i in range(len(inner) - 1):  # 아치 안쪽 면
        (xa, za), (xb, zb) = inner[i], inner[i + 1]
        p.add(hp.quad(V(xa, -D / 2, za), V(xa, D / 2, za), V(xb, D / 2, zb), V(xb, -D / 2, zb)).paint(hp.mul(cream_d, 0.9)))
    p.add(hp.quad(V(-hw, -D / 2, zt), V(hw, -D / 2, zt), V(hw, D / 2, zt), V(-hw, D / 2, zt)).paint(trim))
    for sx in (-1, 1):  # 아치 받침 기둥
        p.add(hp.box(0.45, D, zs - 0.16, top_cap=False).move(sx * 2.325, 0, 0.16).paint(cream_d))
    # 난간 띠 + 현판(밝은 색 = 팀 색)
    p.add(hp.box(5.3, D + 0.2, 0.22, bottom=True).move(0, 0, zt).paint(trim))
    for sy in (-1, 1):
        s = Part()
        s.add(hp.box(3.9, 0.1, 0.86, bottom=True).move(0, 0, 0).paint(navy))
        s.add(hp.quad(V(-1.8, -0.07, 0.1), V(1.8, -0.07, 0.1), V(1.8, -0.07, 0.76), V(-1.8, -0.07, 0.76)).paint(amber))
        for kx in (-1.2, -0.4, 0.4, 1.2):                 # 현판의 글자 자리 (짙은 네모 넷)
            s.add(hp.quad(V(kx - 0.24, -0.085, 0.24), V(kx + 0.24, -0.085, 0.24), V(kx + 0.24, -0.085, 0.62), V(kx - 0.24, -0.085, 0.62))
                  .paint(navy).bake_strength(0.3))
        s.move(0, -D / 2 - 0.05, 5.58)
        if sy > 0:
            s.rot('Z', 180)
        p.add(s)
    # 꼭대기 축구공 장식
    p.add(hp.box(1.0, 1.0, 0.3, top=(0.7, 0.7)).move(0, 0, zt + 0.22).paint(trim))
    ball = cm.soccer_ball(0.62, col('#2b3142'), col('#f7f4ec')).rot('X', 20).rot('Z', 15)
    p.add(ball.move(0, 0, zt + 0.52 + 0.58))
    # 난간 위 세모 깃발
    for x in (-2.1, 2.1):
        p.add(hp.prism(4, 0.035, 0.035, 1.3).move(x, 0, zt + 0.22).paint(col('#c9ced6')))
        pen = hp.tri(V(0, 0, 1.25), V(0, 0, 0.75), V(0.75 * (1 if x < 0 else -1), 0.05, 1.0))
        if x > 0:
            pen.flip()
        p.add(hp.double_sided(pen.paint(team[-1 if x < 0 else 1][0]), under=0.86).move(x, 0, zt + 0.22))
    # 탑 발치의 꽃 핀 생울타리 (앞·뒤)
    r2 = random.Random(77)
    flowers = [col('#ff6fa3'), col('#ffd23f'), col('#fff4e0')]
    for sx in (-1, 1):
        for sy in (-1, 1):
            hx = sx * 3.6
            h1 = cm.foliage(r2, (hx - sx * 0.25, sy * 1.75, 0.38), (1.35, 0.62, 0.85), 14, GREEN_BUSH, flat=-0.3)
            h1.drop(lambda i, c, nn: nn.z < -0.9 and c.z < 0.2)
            p.add(h1)
            for k in range(3):
                fx = hx - sx * 0.25 + (k - 1) * 0.7 + r2.uniform(-0.15, 0.15)
                p.add(cm.octa(0.15, 0.1).rot('Z', r2.uniform(0, 90)).move(fx, sy * (1.75 + 0.42), 0.72 + r2.uniform(-0.12, 0.12))
                      .paint(flowers[(k + (sx > 0)) % 3]).bake_strength(0.4))
    return p


PROPS = [
    dict(id='grass_tree_a', fn=tree_a, budget=400, ao=(1.2, 0.22), desc='넓게 퍼진 활엽수, 종이접기 같은 잎 덩어리 (높이 약 6.8 m)'),
    dict(id='grass_tree_b', fn=tree_b, budget=400, ao=(1.2, 0.22), desc='층층이 쌓인 침엽수 (높이 약 7 m)'),
    dict(id='grass_bush', fn=bush, budget=400, ao=(0.5, 0.25), desc='분홍·노랑 꽃이 핀 덤불 (폭 약 2.6 m)'),
    dict(id='grass_hill', fn=hill, budget=600, ao=(2.5, 0.18), desc='멀리 놓는 부드러운 언덕 배경, 능선에 작은 나무 (폭 약 40 m)'),
    dict(id='grass_flagpole_row', fn=flagpole_row, budget=600, ao=(0.5, 0.2), desc='깃대 5개 한 줄, 축제 깃발 다섯 색(빨강·노랑·흰 바탕 파랑 띠·청록·파랑)을 구웠다 (폭 약 11 m)'),
    dict(id='grass_gate', fn=gate, budget=1200, ao=(1.4, 0.2), desc='경기장 입구 아치문: 붉은 지붕 탑 2개, 빨강(왼쪽)·파랑(오른쪽) 맞수 깃발, 금빛 현판, 꼭대기 축구공, 발치 꽃 울타리, 등불은 발광 (폭 약 10 m)'),
]

if __name__ == '__main__':
    cm.main('grass', PROPS)
