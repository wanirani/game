#!/usr/bin/env python3
"""props_themes2_desert.py — 사막 유적 구장 둘레 소품 (피라미드·오벨리스크·거상·대추야자·무너진 기둥 줄·모래 언덕).

    /opt/hk-venv/bin/python herokick/tools/blender/props_themes2_desert.py [prop_id ...]

Blender 좌표로 만든다: +Z 위, 앞 = -Y (내보내면 glTF +Z 가 앞).
"""
import math, random
import props_themes2_common as cm
from props_themes2_common import hp, Part, V, col

SAND = cm.pal('#b27f44', '#cc9a58', '#e0b470', '#eecb8b', '#f8e0ab')      # 모래 (어두움 → 밝음)
SAND_LEE = cm.pal('#b06a36', '#c47f43', '#d59653')                        # 바람 그늘 쪽 모래 (붉은 기)
STONE = cm.pal('#8a6640', '#a67d4d', '#c0975f', '#d6b074', '#e8c98f')     # 사암
STONE_C = cm.pal('#d8bd8a', '#e8d2a4', '#f4e4c0')                         # 밝은 겉돌 (석회암 화장석)
SHADE = col('#55392a')                                                    # 새김·문 속 어둠
GOLD = cm.pal('#c48a1c', '#e9b32e', '#ffd75a')
TURQ = col('#2f9f9a')
LAPIS = col('#2450b4')
LAPIS_F = col('#4266b6')                                                  # 바랜 청금석 칠 (돌 색과 섞으면 보라로 죽어서 따로 둔다)
OCHRE = col('#b24a2c')
FROND = cm.pal('#24592f', '#30753a', '#449143', '#63a94d', '#8bc05c')
TRUNK = cm.pal('#5a3f28', '#775333', '#946d3e', '#ae8750')
DATE = col('#dd7a26')

SIDE_N = [V(0, -1, 0), V(1, 0, 0), V(0, 1, 0), V(-1, 0, 0)]


def _rp(side, u, hx, hy, z):
    """직사각형(±hx, ±hy) 둘레의 점. side 0 앞(-Y) 1 오른쪽(+X) 2 뒤(+Y) 3 왼쪽(-X), u = -1..1."""
    if side == 0:
        return V(u * hx, -hy, z)
    if side == 1:
        return V(hx, u * hy, z)
    if side == 2:
        return V(-u * hx, hy, z)
    return V(-hx, -u * hy, z)


def _faded(c, k=0.5, base=None):
    """바랜 칠: 돌 색과 섞는다."""
    return hp.mix(base if base is not None else STONE[3], c, k)


def _block(rng, sx, sy, sz, pal_=None, tilt=8.0):
    """굴러떨어진 돌덩이 (살짝 기울고 모서리가 닳았다)."""
    b = hp.box(sx, sy, sz, top=(rng.uniform(0.82, 0.95), rng.uniform(0.82, 0.95)))
    b.tones(pal_ or STONE, rng, 0.6)
    return b.rot('Z', rng.uniform(0, 90)).rot('X', rng.uniform(-tilt, tilt))


# ───────────────────────────── 대피라미드 ─────────────────────────────

def pyramid():
    """대피라미드: 아래는 겉돌이 벗겨져 층층이 드러난 단, 위는 매끈한 겉돌, 꼭대기에 금빛 관석 (폭 50 m, 높이 31 m)."""
    rng = random.Random(2560)
    p = Part()
    W, H = 25.0, 31.0
    N = 9
    ZS, ZC = 0.72 * H, 0.9 * H                     # 단이 끝나는 높이, 관석 밑
    hc = ZS / N

    def w(z):
        return W * (1 - z / H)
    step = 0.42
    for k in range(N):
        z0, z1 = k * hc, (k + 1) * hc
        a = w(z0)
        b = w(z1) + step * (w(z0) - w(z1))
        n = max(3, int(round(2 * a / 6.4)))
        for side in range(4):
            us = [-1.0] + sorted(-1 + 2 * (i + rng.uniform(-0.2, 0.2)) / n for i in range(1, n)) + [1.0]
            for i in range(n):
                q = hp.quad(_rp(side, us[i], a, a, z0), _rp(side, us[i + 1], a, a, z0),
                            _rp(side, us[i + 1], b, b, z1), _rp(side, us[i], b, b, z1)).orient(SIDE_N[side] + V(0, 0, 0.4))
                t = 2 + (k % 2) + (1 if rng.random() < 0.22 else 0) - (1 if rng.random() < 0.2 else 0)
                c = STONE[max(1, min(4, t))]
                if k == 0:
                    c = hp.mix(c, SAND[3], 0.45)          # 맨 아랫단은 모래에 반쯤 묻혀 밝다
                p.add(q.paint(hp.vary(c, rng, 0.04, 0.006)))
        if k < N - 1:
            a2 = w(z1)
            for side in range(4):                         # 단 위 턱 (모래가 얹혀 밝다)
                p.add(hp.quad(_rp(side, -1, b, b, z1), _rp(side, 1, b, b, z1), _rp(side, 1, a2, a2, z1), _rp(side, -1, a2, a2, z1))
                      .orient((0, 0, 1)).paint(hp.mix(STONE[4], SAND[4], 0.5)))
        else:
            b_top = b
    # 매끈한 겉돌 (위 1/5) — 아래 가장자리가 들쭉날쭉 남았다
    wc = w(ZC)
    for side in range(4):
        for i in range(2):
            u0, u1 = -1 + i, i
            q = hp.quad(_rp(side, u0, b_top, b_top, ZS), _rp(side, u1, b_top, b_top, ZS), _rp(side, u1, wc, wc, ZC), _rp(side, u0, wc, wc, ZC))
            p.add(q.orient(SIDE_N[side] + V(0, 0, 0.4)).paint(STONE_C[1 + (i + side) % 2]))
    # 금빛 관석
    cap = hp.loft([[V(-wc, -wc, ZC), V(wc, -wc, ZC), V(wc, wc, ZC), V(-wc, wc, ZC)], [V(0, 0, H)]])
    for i in range(len(cap.f)):
        n_ = cap.normal(i)
        cap.c[i] = GOLD[2] if n_.y < -0.3 else (GOLD[1] if n_.x > 0.3 else GOLD[0] if n_.y > 0.3 else GOLD[1])
    p.add(cap.bake_strength(0.5))
    # 앞면 입구: 돌 문틀 + 어두운 문 + 문 위 금빛 원반
    zf = 0.0
    yf = -W + 0.9
    gate = Part()
    gate.add(hp.box(7.0, 4.0, 5.4, top=(0.86, 0.9)).tones(STONE_C, rng, 0.5))
    gate.add(hp.box(8.0, 4.4, 0.9, top=(1.04, 1.0)).move(0, 0, 5.4).tones(STONE[2:], rng, 0.5))
    gate.add(hp.quad(V(-1.5, -2.02, 0), V(1.5, -2.02, 0), V(1.25, -1.9, 4.0), V(-1.25, -1.9, 4.0)).orient((0, -1, 0)).paint(SHADE).bake_strength(0.3))
    gate.add(hp.quad(V(-2.4, -2.22, 5.55), V(2.4, -2.22, 5.55), V(2.4, -2.22, 6.15), V(-2.4, -2.22, 6.15)).orient((0, -1, 0)).paint(LAPIS_F).bake_strength(0.4))
    gate.add(cm.octa(0.42, 0.42).scale(1.0, 0.25, 1.0).move(0, -2.3, 5.85).paint(GOLD[1]))
    p.add(gate.move(0, yf - 1.6, zf))
    # 모래 더미 (모서리와 옆면에 쌓였다) + 굴러떨어진 돌
    p.add(cm.mound(rng, 10.0, 7.0, 4.6, n=7, palette=SAND[1:], cx=-W + 2.5, cy=-W + 1.0, peak=(2.0, 3.0)))
    p.add(cm.mound(rng, 8.0, 11.0, 5.2, n=7, palette=SAND[1:], cx=W - 0.5, cy=4.0, peak=(-2.5, 0.0)))
    p.add(cm.mound(rng, 9.0, 5.0, 2.6, n=7, palette=SAND[1:], cx=10.0, cy=-W - 0.5, peak=(0.0, 1.5)))
    for (x, y, s) in ((-9.0, -W - 2.2, 1.7), (-12.5, -W - 1.0, 1.2), (16.5, -W - 2.6, 1.4)):
        p.add(_block(rng, s * 1.3, s, s * 0.8).move(x, y, -0.1).floor(0.0))
    return p


# ───────────────────────────── 작은 계단식 피라미드 ─────────────────────────────

def pyramid_small():
    """무너져 가는 계단식 피라미드: 비스듬한 다섯 단, 앞에 가파른 계단과 문, 한쪽 모서리가 허물어져 돌무더기 (몸체 24 × 20 m, 높이 약 15 m)."""
    rng = random.Random(27)
    p = Part()
    tiers = [(12.0, 10.0, 3.3), (9.9, 8.0, 2.9), (7.9, 6.1, 2.6), (6.0, 4.3, 2.3), (4.2, 2.7, 2.0)]
    cells = [(4, 3), (4, 3), (3, 2), (3, 2), (2, 2)]
    z = 0.0
    bat = 0.5                                   # 단마다 안으로 기우는 양
    for k, ((hx, hy, th), (nl, ns)) in enumerate(zip(tiers, cells)):
        tx, ty = hx - bat, hy - bat
        for side in range(4):
            n = nl if side % 2 == 0 else ns
            us = [-1.0] + sorted(-1 + 2 * (i + rng.uniform(-0.18, 0.18)) / n for i in range(1, n)) + [1.0]
            for i in range(n):
                q = hp.quad(_rp(side, us[i], hx, hy, z), _rp(side, us[i + 1], hx, hy, z),
                            _rp(side, us[i + 1], tx, ty, z + th), _rp(side, us[i], tx, ty, z + th)).orient(SIDE_N[side] + V(0, 0, 0.2))
                t = 2 + (1 if rng.random() < 0.3 else 0) - (1 if rng.random() < 0.3 else 0) - (1 if k == 0 and rng.random() < 0.4 else 0)
                p.add(q.paint(hp.vary(hp.mix(STONE[max(0, min(4, t))], OCHRE, 0.1), rng, 0.05, 0.006)))
        if k + 1 < len(tiers):
            nx_, ny_ = tiers[k + 1][0], tiers[k + 1][1]
            for side in range(4):
                p.add(hp.quad(_rp(side, -1, tx, ty, z + th), _rp(side, 1, tx, ty, z + th), _rp(side, 1, nx_, ny_, z + th), _rp(side, -1, nx_, ny_, z + th))
                      .orient((0, 0, 1)).paint(hp.mix(STONE[4], SAND[4], 0.5 if k % 2 else 0.25)))
        else:
            p.add(hp.quad(V(-tx, -ty, z + th), V(tx, -ty, z + th), V(tx, ty, z + th), V(-tx, ty, z + th)).orient((0, 0, 1)).paint(STONE[4]))
        z += th
    # 꼭대기의 작은 사당 (지붕돌이 얹힌 문)
    top = Part()
    top.add(hp.box(3.2, 2.4, 1.7, top=(0.9, 0.9)).tones(STONE[1:], rng, 0.5))
    top.add(hp.box(3.7, 2.8, 0.42).move(0, 0, 1.7).tones(STONE[2:], rng, 0.4))
    top.add(hp.quad(V(-0.55, -1.22, 0), V(0.55, -1.22, 0), V(0.5, -1.14, 1.3), V(-0.5, -1.14, 1.3)).orient((0, -1, 0)).paint(SHADE).bake_strength(0.3))
    p.add(top.move(0, 0.2, z))
    # 앞 가운데 계단 (아래 세 단을 오른다): 비탈 판 + 디딤 줄무늬 + 양옆 난간돌
    zt = tiers[0][2] + tiers[1][2] + tiers[2][2]
    y_top = -(tiers[3][1])
    y_bot = -(tiers[0][1]) - 2.6
    sw = 1.7
    nst = 7
    for i in range(nst):
        t0, t1 = i / nst, (i + 1) / nst
        ya, yb = y_bot + (y_top - y_bot) * t0, y_bot + (y_top - y_bot) * t1
        za, zb = zt * t0, zt * t1
        q = hp.quad(V(-sw, ya, za), V(sw, ya, za), V(sw, yb, zb), V(-sw, yb, zb)).orient((0, -0.5, 1))
        p.add(q.paint(STONE_C[2 if i % 2 else 0]).bake_strength(0.7))
    for sx in (-1, 1):
        x0, x1 = sx * sw, sx * (sw + 0.75)
        a_, b_ = V(x0, y_bot - 0.3, 0), V(x1, y_bot - 0.3, 0)
        top_pts = [V(x0, y_bot - 0.3, 0.7), V(x1, y_bot - 0.3, 0.7), V(x1, y_top, zt + 0.7), V(x0, y_top, zt + 0.7)]
        p.add(hp.poly(top_pts).orient((0, -0.5, 1)).paint(STONE[4]))
        p.add(hp.poly([V(x1, y_bot - 0.3, 0), V(x1, y_bot - 0.3, 0.7), V(x1, y_top, zt + 0.7), V(x1, y_top, 0)]).orient((sx, 0, 0)).paint(STONE[2]))
        p.add(hp.poly([V(x0, y_bot - 0.3, 0), V(x0, y_bot - 0.3, 0.7), V(x0, y_top, zt + 0.7), V(x0, y_top, 0)]).orient((-sx, 0, 0)).paint(STONE[1]))
        p.add(hp.quad(a_, b_, V(x1, y_bot - 0.3, 0.7), V(x0, y_bot - 0.3, 0.7)).orient((0, -1, 0)).paint(STONE[3]))
    # 허물어진 오른쪽 앞 모서리: 돌무더기 + 흩어진 돌
    p.add(cm.mound(rng, 5.6, 5.0, 5.4, n=7, palette=STONE[:4], cx=11.2, cy=-9.2, jit=0.16, peak=(-1.6, 1.4), power=1.0))
    for (x, y, s) in ((14.6, -11.8, 1.5), (9.6, -13.6, 1.1), (15.4, -7.4, 1.0), (12.4, -14.2, 0.8)):
        p.add(_block(rng, s * 1.25, s, s * 0.8, tilt=14).move(x, y, -0.08).floor(0.0))
    # 왼쪽·뒤에 쌓인 모래
    p.add(cm.mound(rng, 7.0, 9.0, 3.4, n=7, palette=SAND[1:], cx=-12.4, cy=1.0, peak=(1.8, 0.0)))
    p.add(cm.mound(rng, 8.0, 4.5, 2.2, n=7, palette=SAND[1:], cx=-3.0, cy=10.8, peak=(0.0, -1.4)))
    return p


# ───────────────────────────── 오벨리스크 ─────────────────────────────

def obelisk():
    """오벨리스크: 새김 띠로 나뉜 네모 기둥에 상형문자 자국, 금빛 꼭지(발광), 두 단 받침 (높이 약 12 m)."""
    rng = random.Random(1479)
    p = Part()
    p.add(hp.box(3.0, 3.0, 0.6, top=(0.95, 0.95)).tones(STONE[1:], rng, 0.5))
    p.add(hp.box(2.3, 2.3, 0.55, top=(0.93, 0.93)).move(0, 0, 0.6).tones(STONE_C, rng, 0.5))
    Z0, Z1 = 1.15, 10.4
    R0, R1 = 0.8, 0.52

    def hw(z):
        return R0 + (R1 - R0) * (z - Z0) / (Z1 - Z0)
    bounds = [Z0]
    seg, gap = 2.02, 0.26
    z = Z0
    for k in range(4):
        z += seg
        bounds.append(z)
        if k < 3:
            z += gap
            bounds.append(z)
    bounds.append(Z1)
    band_cols = [_faded(TURQ, 0.75), _faded(OCHRE, 0.75), LAPIS_F]
    for i, (za, zb) in enumerate(zip(bounds[:-1], bounds[1:])):
        thin = (i % 2 == 1) and i < 7
        ha, hb = hw(za), hw(zb)
        if thin:
            ha, hb = ha - 0.035, hb - 0.035                # 새김 띠는 살짝 들어갔다
        for side in range(4):
            q = hp.quad(_rp(side, -1, ha, ha, za), _rp(side, 1, ha, ha, za), _rp(side, 1, hb, hb, zb), _rp(side, -1, hb, hb, zb)).orient(SIDE_N[side])
            if thin:
                c = band_cols[(i // 2) % 3]
            else:
                c = hp.vary(STONE_C[min(2, (i // 2) % 2 + (1 if i >= 6 else 0))] if i < 8 else STONE_C[2], rng, 0.03)
            p.add(q.paint(c))
        if thin:                                         # 들어간 띠 위아래 턱
            for (zz, h_in, h_out, up) in ((za, ha, hw(za), 1), (zb, hb, hw(zb), -1)):
                for side in range(4):
                    p.add(hp.quad(_rp(side, -1, h_out, h_out, zz), _rp(side, 1, h_out, h_out, zz), _rp(side, 1, h_in, h_in, zz), _rp(side, -1, h_in, h_in, zz))
                          .orient((0, 0, up)).paint(STONE[1]).bake_strength(0.4))
    # 상형문자 자국 (큰 칸마다 세로 한 줄)
    glyphs = [((0.5, 0.14),), ((0.16, 0.42),), ((0.34, 0.34),), ((0.5, 0.12), (0.5, 0.12)), ((0.14, 0.4), (0.14, 0.4)), ((0.42, 0.2),)]
    k = 0
    for i in range(0, len(bounds) - 2, 2):
        za, zb = bounds[i], bounds[i + 1]
        for side in range(4):
            d = SIDE_N[side]
            t = V(-d.y, d.x, 0)
            for j in range(3):
                zc = za + (zb - za) * (0.2 + 0.3 * j)
                g = glyphs[(k * 5 + j * 2 + side) % len(glyphs)]
                k += 1
                cg = SHADE if (k % 4) else _faded(TURQ, 0.85)
                for m, (gw, gh) in enumerate(g):
                    off = (m - (len(g) - 1) / 2) * (0.24 if gw < 0.3 else 0.0)
                    dz = (m - (len(g) - 1) / 2) * (0.2 if gw >= 0.3 else 0.0)
                    zz = zc + dz
                    sc = hw(zz) / R0
                    c0 = d * (hw(zz) + 0.012) + t * off * sc + V(0, 0, zz)
                    q = hp.quad(c0 - t * gw * sc / 2 - V(0, 0, gh / 2), c0 + t * gw * sc / 2 - V(0, 0, gh / 2),
                                c0 + t * gw * sc / 2 + V(0, 0, gh / 2), c0 - t * gw * sc / 2 + V(0, 0, gh / 2))
                    p.add(q.orient(d).paint(cg).bake_strength(0.5))
    # 금빛 띠 + 꼭지 (꼭지는 발광)
    hb = hw(Z1)
    p.add(hp.box(2 * hb + 0.14, 2 * hb + 0.14, 0.26, top_cap=True).move(0, 0, Z1 - 0.02).paint(GOLD[0]))
    zt0, zt1 = Z1 + 0.24, Z1 + 1.55
    tip = hp.loft([[V(-hb, -hb, zt0), V(hb, -hb, zt0), V(hb, hb, zt0), V(-hb, hb, zt0)], [V(0, 0, zt1)]])
    for i in range(len(tip.f)):
        n_ = tip.normal(i)
        tip.c[i] = GOLD[2] if (n_.y < -0.3 or n_.x > 0.3) else GOLD[1]
    p.add(tip.emit())
    # 발치의 모래와 부서진 돌
    p.add(cm.mound(rng, 2.3, 1.6, 0.75, n=6, palette=SAND[1:], cx=1.3, cy=-1.0, rings=(1.0, 0.5)))
    p.add(_block(rng, 0.8, 0.6, 0.45).move(-1.9, -1.3, -0.04).floor(0.0))
    return p


# ───────────────────────────── 앉은 거상 ─────────────────────────────

def statue():
    """옥좌에 앉은 파라오 거상: 줄무늬 두건(네메스)과 턱수염, 무릎에 올린 두 손. 칠이 바래고 금이 갔으며 발치에 모래가 쌓였다 (높이 약 11.4 m)."""
    rng = random.Random(1213)
    b = Part()                                   # 돌 몸 (한꺼번에 풍화 칠을 한다)
    st = STONE

    def blk(sx, sy, sz, at, top=(1.0, 1.0), jit=0.5, pal_=None, bottom=False):
        q = hp.box(sx, sy, sz, top=top, bottom=bottom)
        q.tones(pal_ or st, rng, jit)
        return q.move(*at)
    # 받침 + 옥좌
    b.add(blk(6.6, 9.4, 1.0, (0, -0.3, 0), top=(0.97, 0.98)))
    b.add(blk(4.8, 4.4, 3.4, (0, 1.9, 1.0)))
    b.add(blk(3.4, 1.2, 5.6, (0, 3.6, 4.4), top=(0.92, 0.9)))                # 등받이 기둥
    ZS = 4.4                                     # 앉은 자리 높이
    for sx in (-1, 1):
        # 넓적다리 → 무릎 → 정강이 → 발
        b.add(blk(1.4, 3.5, 1.3, (sx * 1.08, 0.2, ZS), top=(0.9, 1.0)))
        b.add(blk(1.1, 1.15, 4.75, (sx * 1.08, -1.55, 1.0), top=(1.22, 1.2)))
        b.add(blk(1.2, 2.2, 0.62, (sx * 1.08, -2.5, 1.0), top=(0.86, 0.7)))
        # 위팔 → 아래팔 → 손
        b.add(blk(1.0, 1.15, 3.0, (sx * 2.28, 1.6, 5.3), top=(1.08, 1.0)))
        b.add(blk(0.86, 2.9, 0.8, (sx * 1.95, 0.25, 5.62), top=(0.9, 1.0)))
        b.add(blk(0.9, 1.0, 0.42, (sx * 1.5, -1.25, 5.7), top=(0.9, 0.85)))
    # 치마 앞자락 (두 무릎 사이)
    b.add(blk(0.8, 0.5, 2.6, (0, -1.3, 2.9), top=(0.45, 1.0), pal_=STONE_C))
    # 몸통: 허리 → 가슴 → 어깨 → 목
    cy = 1.75
    rings = [hp.superring(8, 1.55, 1.0, ZS, 4.0, 0, cy), hp.superring(8, 1.75, 1.08, ZS + 1.5, 4.0, 0, cy - 0.05),
             hp.superring(8, 2.3, 1.12, ZS + 3.2, 4.0, 0, cy - 0.1), hp.superring(8, 2.2, 1.0, ZS + 3.85, 4.0, 0, cy - 0.05),
             hp.superring(8, 0.72, 0.66, ZS + 4.3, 4.0, 0, cy - 0.12)]
    torso = hp.loft(rings, True, False, True)
    torso.tones(st, rng, 0.5)
    b.add(torso)
    # 머리
    hy0 = cy - 0.3
    HZ = ZS + 4.3                                # 턱 밑 높이 (8.7)
    head = hp.loft([hp.superring(8, 0.5, 0.55, HZ + 0.0, 3.0, 0, hy0 - 0.1), hp.superring(8, 0.82, 0.86, HZ + 0.55, 3.0, 0, hy0),
                    hp.superring(8, 0.9, 0.95, HZ + 1.4, 3.0, 0, hy0), hp.superring(8, 0.8, 0.88, HZ + 2.1, 3.0, 0, hy0 + 0.05)], True, False, True)
    head.tones(st[1:], rng, 0.5)
    b.add(head)
    yface = hy0 - 0.95
    # 풍화: 군데군데 어두운 얼룩, 아래쪽은 모래에 깎여 밝다
    for i in range(len(b.f)):
        zc_ = b.center(i).z
        if rng.random() < 0.12:
            b.c[i] = hp.mul(b.c[i], 0.84)
        if zc_ < 2.2:
            b.c[i] = hp.mix(b.c[i], SAND[3], 0.4)
    p = Part().add(b)
    # 네메스 (줄무늬 두건): 정수리에서 어깨로 벌어진다. 바랜 청금석 줄과 금빛 줄
    nz = [HZ + 0.15, HZ + 0.75, HZ + 1.35, HZ + 1.95, HZ + 2.4, HZ + 2.72]
    nx = [2.05, 1.8, 1.55, 1.3, 1.05, 0.62]
    yf_, yb_ = hy0 - 0.38, hy0 + 1.15
    nrings = [[V(-x, yf_, z), V(x, yf_, z), V(x, yb_ - (0.25 if k >= 4 else 0.0), z), V(-x, yb_ - (0.25 if k >= 4 else 0.0), z)] for k, (x, z) in enumerate(zip(nx, nz))]
    nem = hp.loft(nrings, True, False, True)
    stripe = [LAPIS_F, _faded(GOLD[1], 0.7, STONE[4])]
    for i in range(len(nem.f)):
        nem.c[i] = hp.vary(stripe[(i // 4) % 2], rng, 0.03) if i < 20 else stripe[1]
    p.add(nem)
    for sx in (-1, 1):                           # 가슴으로 내려온 두건 자락
        lap = hp.box(0.85, 0.34, 1.75, top=(1.1, 1.0), bottom=True).move(sx * 1.22, cy - 1.22, HZ - 1.55)
        lap.paint(stripe[0])
        p.add(lap)
        yl = cy - 1.22 - 0.17 - 0.012
        for z0 in (HZ - 1.2, HZ - 0.55):          # 자락 앞면의 금빛 줄
            w0 = 0.425 * (1 + 0.1 * (z0 - (HZ - 1.55)) / 1.75)
            p.add(hp.quad(V(sx * 1.22 - w0, yl, z0), V(sx * 1.22 + w0, yl, z0), V(sx * 1.22 + w0 * 1.02, yl, z0 + 0.3), V(sx * 1.22 - w0 * 1.02, yl, z0 + 0.3))
                  .orient((0, -1, 0)).paint(stripe[1]).bake_strength(0.6))
    # 얼굴: 눈썹뼈, 코, 눈, 입, 턱수염, 이마의 금빛 뱀 장식
    p.add(hp.box(1.5, 0.3, 0.2, top=(0.96, 0.7)).move(0, yface + 0.14, HZ + 1.5).tones(st[2:], rng, 0.3))
    p.add(hp.box(0.36, 0.42, 0.72, top=(0.6, 0.35)).move(0, yface + 0.02, HZ + 0.86).tones(st[2:], rng, 0.4))
    dark = hp.mul(SHADE, 0.9)
    for sx in (-1, 1):
        p.add(hp.quad(V(sx * 0.2, yface + 0.03, HZ + 1.24), V(sx * 0.66, yface + 0.1, HZ + 1.24), V(sx * 0.66, yface + 0.1, HZ + 1.43), V(sx * 0.2, yface + 0.03, HZ + 1.43))
              .orient((0, -1, 0)).paint(dark).bake_strength(0.3))
    p.add(hp.quad(V(-0.34, yface + 0.04, HZ + 0.52), V(0.34, yface + 0.04, HZ + 0.52), V(0.34, yface + 0.04, HZ + 0.62), V(-0.34, yface + 0.04, HZ + 0.62))
          .orient((0, -1, 0)).paint(dark).bake_strength(0.3))
    p.add(hp.box(0.42, 0.42, 1.2, top=(1.5, 1.3), bottom=True).move(0, yface + 0.4, HZ - 1.15).paint(LAPIS_F))
    p.add(hp.box(0.3, 0.3, 0.62, top=(0.6, 0.6)).move(0, yf_ - 0.1, HZ + 1.95).paint(GOLD[1]))
    # 넓은 목걸이 (바랜 채색 칸)
    ycol = cy - 1.14
    cells = [_faded(TURQ, 0.7), _faded(OCHRE, 0.7), _faded(GOLD[1], 0.75), LAPIS_F, _faded(GOLD[1], 0.75), _faded(OCHRE, 0.7), _faded(TURQ, 0.7)]
    for k, c in enumerate(cells):
        x0, x1 = -1.75 + 0.5 * k, -1.25 + 0.5 * k
        if abs((x0 + x1) / 2) < 0.3:
            continue                              # 턱수염 뒤는 뺀다
        dip0, dip1 = 0.3 * (1 - (abs(x0) / 1.75) ** 2), 0.3 * (1 - (abs(x1) / 1.75) ** 2)
        p.add(hp.quad(V(x0, ycol, ZS + 2.75 - dip0), V(x1, ycol, ZS + 2.75 - dip1), V(x1, ycol + 0.06, ZS + 3.3 - dip1 * 0.4), V(x0, ycol + 0.06, ZS + 3.3 - dip0 * 0.4))
              .orient((0, -1, 0)).paint(c).bake_strength(0.5))
    # 옥좌 옆면의 채색 새김 판 + 금
    for sx in (-1, 1):
        x = sx * 2.42
        for k, c in enumerate((LAPIS_F, _faded(OCHRE, 0.6), _faded(TURQ, 0.6))):
            z0 = 1.5 + k * 0.85
            p.add(hp.quad(V(x, 0.3, z0), V(x, 3.6, z0), V(x, 3.6, z0 + 0.6), V(x, 0.3, z0 + 0.6)).orient((sx, 0, 0)).paint(c).bake_strength(0.5))
    crack = hp.mul(STONE[0], 0.7)
    for path in ([(-0.9, 5.3), (-0.6, 6.2), (-1.0, 7.0), (-0.7, 7.7)], [(1.5, 5.0), (1.2, 5.9), (1.45, 6.6)]):
        for (xa, za), (xb, zb) in zip(path[:-1], path[1:]):
            ya = cy - 1.0 - 0.1 - 0.02 * (za - ZS)
            p.add(hp.quad(V(xa - 0.07, ya, za), V(xa + 0.07, ya, za), V(xb + 0.07, ya, zb), V(xb - 0.07, ya, zb)).orient((0, -1, 0)).paint(crack).bake_strength(0.3))
    # 발치의 모래 더미, 떨어져 나온 돌
    p.add(cm.mound(rng, 4.2, 3.2, 1.9, n=7, palette=SAND[1:], cx=3.3, cy=-3.6, peak=(-0.8, 0.8)))
    p.add(cm.mound(rng, 3.4, 4.4, 1.5, n=7, palette=SAND[1:], cx=-3.6, cy=2.4, peak=(0.9, 0.0)))
    p.add(_block(rng, 1.5, 1.1, 0.9).move(-4.3, -4.2, -0.08).floor(0.0))
    p.add(_block(rng, 0.9, 0.8, 0.6).move(-2.9, -5.3, -0.05).floor(0.0))
    return p


# ───────────────────────────── 대추야자 ─────────────────────────────

def _blade(rng, origin, yaw, L, W, rise, droop, m=3, pal_=FROND):
    """깃꼴 잎 한 장: 닫힌 세모 단면(등 두 면 + 밑면)이라 어느 쪽에서 보아도 뒤집힌 면이 없다."""
    o = V(math.cos(yaw), math.sin(yaw), 0)
    up = V(0, 0, 1)
    side = up.cross(o)
    rings = []
    for i in range(m):
        s = i / m
        r = L * s
        z = rise * math.sin(min(1.0, s * 1.5) * math.pi / 2) - droop * s * s
        mid = origin + o * r + up * z
        w = W * (0.35 + 0.65 * math.sin(math.pi * min(1.0, 0.25 + 0.75 * s)))
        rings.append([mid + up * (0.22 * w), mid + side * w - up * (0.3 * w), mid - side * w - up * (0.3 * w)])
    tip = origin + o * L + up * (rise - droop)
    f = hp.loft(rings + [[tip]], True, True, False)
    ctr = origin
    # 바깥을 보게 뒤집는다 (첫 등 면이 위를 보아야 한다)
    if f.normal(0).z < 0:
        f.flip()
    for i in range(len(f.f)):
        n_ = f.normal(i)
        if n_.z < -0.55:
            f.c[i] = pal_[0]
        else:
            f.c[i] = hp.vary(pal_[2 + (1 if n_.dot(side) > 0 else 0) + ((i // 3) % 2)], rng, 0.04)
    return f


def palm():
    """대추야자: 잎자루 자국이 층층이 남은 곧은 줄기, 빽빽한 깃꼴 잎 열 장, 주황빛 대추 송이, 발치의 어린 포기 (높이 약 8 m)."""
    rng = random.Random(88)
    p = Part()
    Ht = 5.9
    n = 5
    prof = []
    cups = 6
    for k in range(cups):
        z0, z1 = Ht * k / cups, Ht * (k + 1) / cups
        r = 0.4 - 0.1 * (k / cups)
        prof.append((r, z0))
        prof.append((r * 1.3, z1))
    prof.append((0.34, Ht))
    trunk = hp.lathe(prof, n, cap_top=False)
    for q in trunk.v:                            # 살짝 휘어 선다 + 층마다 조금씩 틀어진다
        q.x += 0.03 * q.z * q.z
    for i in range(len(trunk.f)):
        nz_ = trunk.normal(i).z
        band = i // n
        trunk.c[i] = TRUNK[0] if nz_ > 0.6 else hp.vary(TRUNK[1 + (band // 2 + i) % 3], rng, 0.05)
    p.add(trunk)
    top = V(0.03 * Ht * Ht, 0, Ht)
    # 잎 밑동 뭉치
    p.add(hp.lathe([(0.34, 0.0), (0.56, 0.35), (0.3, 0.8)], 6, cap_top=True).tones([TRUNK[1], TRUNK[2], FROND[1]], rng, 0.5).move(top.x, top.y, top.z - 0.02))
    crown = top + V(0, 0, 0.55)
    for k in range(5):                           # 위 잎: 솟았다 휘어 내린다
        yaw = 2 * math.pi * k / 5 + 0.3 + rng.uniform(-0.15, 0.15)
        p.add(_blade(rng, crown, yaw, 3.5 * rng.uniform(0.92, 1.06), 0.42, rise=1.9 * rng.uniform(0.9, 1.1), droop=1.7))
    for k in range(5):                           # 아래 잎: 옆으로 뻗어 늘어진다
        yaw = 2 * math.pi * (k + 0.5) / 5 + 0.3 + rng.uniform(-0.15, 0.15)
        p.add(_blade(rng, crown - V(0, 0, 0.2), yaw, 3.3 * rng.uniform(0.92, 1.06), 0.4, rise=0.8, droop=2.5 * rng.uniform(0.9, 1.1), pal_=FROND[:4] + [FROND[3]]))
    # 대추 송이
    for a in (0.9, 3.0, 5.0):
        q = cm.octa(0.24, 0.42).rot('Z', a * 40).move(top.x + math.cos(a) * 0.42, top.y + math.sin(a) * 0.42, top.z - 0.2)
        p.add(q.paint(DATE).vary(rng, 0.08))
    # 발치: 모래 둔덕 + 어린 포기
    p.add(cm.mound(rng, 1.3, 1.1, 0.34, n=6, palette=SAND[1:], rings=(1.0, 0.5)))
    base = V(0.85, -0.5, 0.1)
    for k in range(4):
        yaw = 2 * math.pi * k / 4 + 0.6
        p.add(_blade(rng, base, yaw, 1.25 * rng.uniform(0.85, 1.1), 0.24, rise=0.95, droop=0.5, m=2))
    return p


# ───────────────────────────── 무너진 기둥 줄 ─────────────────────────────

def _col_profile(r, H, upto=None):
    zb = H * 0.5
    prof = [(r * 1.32, 0.0), (r * 1.32, 0.3), (r, 0.38), (r * 0.98, zb), (r * 0.98, zb + 0.36), (r * 0.96, zb + 0.72),
            (r * 0.84, H - 1.5), (r * 1.5, H - 0.22), (r * 1.5, H)]
    return prof if upto is None else prof[:upto]


def _column(rng, r, H, n=8, upto=None, jag=0.0):
    """파피루스 기둥: 둥근 받침, 채색 띠 두 줄, 벌어진 기둥머리. upto 로 중간에서 자르면 jag 만큼 들쭉날쭉 부러진 윗면."""
    prof = _col_profile(r, H, upto)
    ph = math.pi / n
    rings = [hp.ring(n, rr, zz, phase=ph) for rr, zz in prof]
    if upto is not None and jag:
        for q in rings[-1]:
            q.z += rng.uniform(-jag, jag)
    c = hp.loft(rings, True, False, True)
    for i in range(len(c.f)):
        band = i // n
        lit = c.normal(i).x * 0.5 - c.normal(i).y * 0.6
        base = STONE_C if band >= 2 else STONE[2:]
        tone = base[max(0, min(len(base) - 1, 1 + (1 if lit > 0.35 else 0) - (1 if lit < -0.35 else 0)))]
        if band == 3:
            tone = _faded(TURQ, 0.75)
        elif band == 4:
            tone = _faded(OCHRE, 0.75)
        elif band == 7:
            tone = _faded(TURQ if (i % 2) else GOLD[1], 0.7)
        elif band == 6:
            tone = hp.mix(tone, LAPIS_F, 0.6 if (i % 2) else 0.0)
        if i >= len(c.f) - 1 and upto is not None:
            tone = STONE[4]
        c.c[i] = hp.vary(tone, rng, 0.035)
    return c


def ruin_columns():
    """무너진 신전 기둥 줄: 온전한 기둥 둘과 그 위 채색 들보, 부러진 기둥과 밑동, 쓰러진 기둥 토막, 돌 부스러기와 모래 (길이 약 15 m)."""
    rng = random.Random(332)
    p = Part()
    # 두 단 기단 (오른쪽 끝이 모래에 묻혔다)
    p.add(hp.box(15.0, 4.2, 0.3, top=(0.99, 0.97)).tones(STONE[1:], rng, 0.4))
    p.add(hp.box(14.2, 3.3, 0.34, top=(0.99, 0.97)).move(0, 0, 0.3).tones(STONE_C, rng, 0.4))
    Z0 = 0.64
    R, H = 0.62, 6.9
    xs = (-5.3, -1.75, 1.8, 5.35)
    for x in xs[:2]:
        p.add(_column(rng, R, H).move(x, 0, Z0))
        p.add(hp.box(1.7, 1.7, 0.34).move(x, 0, Z0 + H).tones(STONE_C, rng, 0.4))
    p.add(_column(rng, R, H, upto=6, jag=0.3).move(xs[2], 0, Z0))
    p.add(_column(rng, R, H, upto=4, jag=0.22).scale(1.0, 1.0, 0.42).move(xs[3], 0, Z0))
    # 들보 (아키트레이브) + 채색 띠 + 날개 달린 해 원반
    ZA = Z0 + H + 0.34
    x0, x1 = xs[0] - 1.15, xs[1] + 1.0
    arch = hp.box(x1 - x0, 1.55, 1.0).move((x0 + x1) / 2, 0, ZA)
    arch.tones(STONE_C, rng, 0.4)
    p.add(arch)
    corn = hp.box(x1 - x0 + 0.3, 1.9, 0.4, top=(1.04, 1.12), bottom=True).move((x0 + x1) / 2 - 0.05, 0, ZA + 1.0)
    corn.tones(STONE[2:], rng, 0.4)
    p.add(corn)
    cells = [LAPIS_F, _faded(GOLD[1], 0.8), _faded(OCHRE, 0.75), _faded(GOLD[1], 0.8), _faded(TURQ, 0.75)]
    nc = 7
    for sy in (-1, 1):
        for k in range(nc):
            xa, xb = x0 + 0.2 + (x1 - x0 - 0.4) * k / nc, x0 + 0.2 + (x1 - x0 - 0.4) * (k + 1) / nc - 0.12
            if sy == 1 and k % 2:
                continue
            p.add(hp.quad(V(xa, sy * 0.785, ZA + 0.28), V(xb, sy * 0.785, ZA + 0.28), V(xb, sy * 0.785, ZA + 0.78), V(xa, sy * 0.785, ZA + 0.78))
                  .orient((0, sy, 0)).paint(cells[k % len(cells)]).bake_strength(0.5))
    # 들보의 부러진 끝 (오른쪽): 비스듬히 깨진 덩어리가 조금 더 나와 있다
    brk = hp.box(0.9, 1.5, 0.95, top=(0.45, 0.9)).move(x1 + 0.3, 0, ZA)
    brk.tones(STONE[1:], rng, 0.6)
    p.add(brk)
    # 쓰러진 기둥 토막과 기둥머리
    d1 = hp.prism(8, R, R * 0.97, 2.3, cap_top=True, cap_bottom=True)
    d1.tones(STONE_C, rng, 0.5)
    p.add(d1.rot('Y', 90).rot('Z', 24).move(1.6, -3.3, R * 0.94).floor(0.0))
    d2 = hp.lathe([(R * 0.84, 0.0), (R * 1.5, 1.28), (R * 1.5, 1.5)], 8, cap_top=True, cap_bottom=True)
    for i in range(len(d2.f)):
        d2.c[i] = hp.vary(_faded(TURQ if (i % 2) else GOLD[1], 0.7) if i < 8 else STONE_C[1], rng, 0.04)
    p.add(d2.rot('X', 100).rot('Z', -35).move(5.9, -3.0, 0.8).floor(0.0))
    for (x, y, s) in ((3.6, -2.5, 0.9), (7.4, -1.2, 0.7), (-7.6, -2.6, 1.0), (4.6, 2.4, 0.8)):
        p.add(_block(rng, s * 1.3, s, s * 0.75, tilt=12).move(x, y, -0.06).floor(0.0))
    # 모래 더미
    p.add(cm.mound(rng, 4.2, 3.4, 1.7, n=7, palette=SAND[1:], cx=6.6, cy=0.6, peak=(-0.8, 0.0)))
    p.add(cm.mound(rng, 3.0, 2.2, 0.9, n=7, palette=SAND[1:], cx=-6.9, cy=1.6, peak=(0.6, -0.3)))
    return p


# ───────────────────────────── 모래 언덕 ─────────────────────────────

def _ridge(rng, crest, side=1, lee_k=1.55, wind_k=2.3, pal_w=None, pal_l=None):
    """모래 언덕 한 줄기. crest = [(x, y, h)] 마루 선. side: 마루 진행 방향의 왼쪽(+1)/오른쪽(-1)이 바람 그늘(가파른 쪽).
    바람받이는 완만하고 볼록, 바람 그늘은 가파르고 마루가 날카롭다."""
    pal_w = pal_w or SAND
    pal_l = pal_l or SAND_LEE
    n = len(crest)
    rows = []
    for i in range(n):
        c = V(crest[i][0], crest[i][1], 0)
        h = crest[i][2]
        a = V(crest[max(i - 1, 0)][0], crest[max(i - 1, 0)][1], 0)
        b = V(crest[min(i + 1, n - 1)][0], crest[min(i + 1, n - 1)][1], 0)
        t = (b - a).normalized()
        nl = V(-t.y, t.x, 0) * side
        lw = max(0.5, h * lee_k)
        ww = max(1.0, h * wind_k)
        pts = [c - nl * ww]
        for f in (0.36, 0.72):
            pts.append(c - nl * ww * (1 - f) + V(0, 0, h * (1 - (1 - f) ** 1.75)))
        pts.append(c + V(0, 0, h))
        pts.append(c + nl * lw * 0.5 + V(0, 0, h * 0.44))
        pts.append(c + nl * lw)
        rows.append(pts)
    part = Part()
    for i in range(n - 1):
        for j in range(5):
            q = hp.quad(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1])
            if q.normal(0).z < 0:
                q.flip()
            if j < 3:                                    # 바람받이: 발치에서 마루로 갈수록 밝다 (잔물결은 아주 옅게)
                c_ = hp.vary(hp.mul(pal_w[2 + j], 0.975 if (i + j) % 2 else 1.0), rng, 0.02, 0.003)
            else:                                        # 바람 그늘: 붉고 어둡다
                c_ = hp.vary(pal_l[0 if j == 3 else 1], rng, 0.025, 0.003)
            part.add(q.paint(c_))
    return part


def dune():
    """모래 언덕 무리(배경): 구장 쪽으로 뻗어 내려오는 큰 마루 셋과 작은 마루 둘. 마루가 날카롭고 오른쪽은 완만한 밝은 바람받이, 왼쪽은 가파르고 붉은 바람 그늘 (폭 약 65 m, 높이 약 8 m)."""
    rng = random.Random(64)
    p = Part()
    # 바닥의 너른 모래 둔덕 (마루들을 한 덩어리로 묶는다)
    p.add(cm.mound(rng, 29.0, 14.5, 2.3, n=10, palette=SAND[2:4], rings=(1.0, 0.66, 0.3), jit=0.06, cy=0.5))
    #          뒤 끝 x, 앞으로 오며 x 이동, 앞 y, 뒤 y, 높이, 휨, 마디 수
    ridges = [(-16.0, 2.5, -12.5, 13.0, 6.6, 3.2, 9), (1.5, -1.5, -15.0, 14.5, 8.3, -3.4, 9), (17.5, 2.5, -11.5, 12.5, 6.2, 2.6, 9),
              (-7.0, 1.5, -15.5, -1.0, 3.3, 1.2, 6), (10.0, -1.0, 3.0, 15.5, 4.2, -1.2, 6)]
    for (xb, dx, yf, yb, H, bow, N) in ridges:
        crest = []
        for i in range(N + 1):
            s_ = i / N                               # 0 = 앞 끝, 1 = 뒤 끝
            x = xb + dx * (1 - s_) + bow * math.sin(math.pi * s_ * 1.15)
            y = yf + (yb - yf) * s_
            h = H * max(0.0, math.sin(math.pi * s_ ** 1.25)) ** 1.1
            crest.append((x, y, h))
        # 앞 → 뒤로 가는 마루의 왼쪽(-X)이 바람 그늘
        p.add(_ridge(rng, crest, side=1, lee_k=1.6, wind_k=2.5 if H > 5 else 2.2))
    # 앞자락의 바위와 마른 덤불
    for (x, y, r) in ((-26.0, -11.0, 1.4), (-24.0, -12.6, 0.8), (27.0, -10.0, 1.1)):
        p.add(cm.rock(rng, (x, y, 0), (r * 1.3, r, r * 0.8), 9, STONE[:4]))
    for (x, y) in ((-21.5, -12.5), (24.0, -11.6), (9.0, -15.5)):
        for k in range(3):
            a = 2.1 * k + x
            sh = hp.prism(3, 0.3, 0.0, 0.9 + 0.2 * k, phase=a).rot('X', 22).rot('Z', math.degrees(a))
            p.add(sh.move(x + math.cos(a) * 0.25, y + math.sin(a) * 0.25, 0.0).paint(col('#8f8c4a') if k % 2 else col('#727340')))
    return p.ground()


PROPS = [
    dict(id='desert_pyramid', fn=pyramid, budget=700, ao=(4.0, 0.1),
         desc='대피라미드(배경): 아래는 층층이 드러난 단, 위는 매끈한 겉돌, 꼭대기에 금빛 관석. 앞에 돌 문, 모서리에 모래 더미 (몸체 50 × 50 m, 모래 더미까지 약 64 m, 높이 31 m)'),
    dict(id='desert_pyramid_small', fn=pyramid_small, budget=700, ao=(2.5, 0.1),
         desc='무너져 가는 계단식 피라미드(배경): 비스듬한 다섯 단과 꼭대기 사당, 앞 계단, 한쪽 모서리의 돌무더기 (몸체 24 × 20 m, 모래·돌무더기까지 약 36 m, 높이 약 15 m)'),
    dict(id='desert_obelisk', fn=obelisk, budget=400, ao=(0.8, 0.12), emit_color=(0.72, 0.5, 0.14),
         desc='오벨리스크: 채색 새김 띠로 나뉜 기둥과 상형문자 자국, 금빛 꼭지가 발광, 두 단 받침 (높이 약 12 m)'),
    dict(id='desert_statue', fn=statue, budget=1500, ao=(1.2, 0.12),
         desc='옥좌에 앉은 파라오 거상: 줄무늬 두건과 턱수염, 무릎에 올린 손, 바랜 채색과 금, 발치의 모래 (높이 약 11.5 m)'),
    dict(id='desert_palm', fn=palm, budget=400, ao=(0.8, 0.14),
         desc='대추야자: 잎자루 자국이 층진 줄기, 깃꼴 잎 열 장, 주황 대추 송이, 발치의 어린 포기 (높이 약 8 m)'),
    dict(id='desert_ruin_columns', fn=ruin_columns, budget=1500, ao=(0.8, 0.12),
         desc='무너진 신전 기둥 줄: 온전한 기둥 둘과 채색 들보, 부러진 기둥과 밑동, 쓰러진 토막, 모래 더미 (기단 15 m, 모래 더미까지 약 21 m, 높이 약 9 m)'),
    dict(id='desert_dune', fn=dune, budget=700, ao=None,
         desc='모래 언덕 무리(배경): 구장 쪽으로 뻗어 내려오는 날카로운 큰 마루 셋과 작은 마루 둘, 오른쪽은 밝은 바람받이·왼쪽은 붉은 바람 그늘 (폭 약 65 m, 깊이 약 32 m, 높이 약 8 m)'),
]

if __name__ == '__main__':
    cm.main('desert', PROPS)
