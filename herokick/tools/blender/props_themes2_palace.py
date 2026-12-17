#!/usr/bin/env python3
"""props_themes2_palace.py — 궁궐 돌마당 구장 둘레 소품 (조선 궁궐 조정 마당).

    /opt/hk-venv/bin/python herokick/tools/blender/props_themes2_palace.py [prop_id ...]

Blender 좌표로 만든다: +Z 위, 앞 = -Y (내보내면 glTF +Z 가 앞).
"""
import math, random
import props_themes2_common as cm
from props_themes2_common import hp, Part, V, col

TILE = cm.pal('#2b323e', '#3a4352', '#495465')          # 기와 (골마다 번갈아)
TILE_EAVE = col('#7b8794')                              # 막새 띠
RAFTER = [col('#3fae92'), col('#dfe6cf')]                # 처마 끝 서까래 마구리 (뇌록 / 흰 마구리)
RIDGE = cm.pal('#cfc9ba', '#e6e1d4', '#f4f0e6')         # 회를 바른 흰 마루
RED = cm.pal('#6e251f', '#8f3027', '#ad3b2f', '#c5493a')  # 석간주 기둥·문
RED_D = col('#521c18')
TEAL = cm.pal('#17594d', '#207565', '#2d917c', '#45ad94')  # 뇌록
BLUE = col('#2c5fa8')
GOLD = col('#e8b93e')
WHITE = col('#f1ead8')
PINK = col('#e2806e')
LATTICE = cm.pal('#b98f52', '#d6b174', '#e6c98f')       # 창호 (살 사이로 비치는 한지)
STONE = hp.ramp(col('#b9b3a5'), 5, 0.74, 1.12)
STONE_W = hp.ramp(col('#cfcabd'), 4, 0.8, 1.1)
WOOD = hp.ramp(col('#8a5a36'), 3, 0.8, 1.1)
BARK_RED = cm.pal('#5c3226', '#7d4130', '#a3553a', '#c4714a', '#dd8f62')
NEEDLE = cm.pal('#173f33', '#1f5540', '#2b6e4c', '#3f8a59', '#62a868')

SIDE_N = [V(0, -1, 0), V(1, 0, 0), V(0, 1, 0), V(-1, 0, 0)]


def rect_pt(side, u, hx, hy, z):
    """직사각형(±hx, ±hy) 둘레의 점. side 0 앞(-Y) 1 오른쪽(+X) 2 뒤(+Y) 3 왼쪽(-X), u = -1..1 (위에서 보아 반시계)."""
    if side == 0:
        return V(u * hx, -hy, z)
    if side == 1:
        return V(hx, u * hy, z)
    if side == 2:
        return V(-u * hx, hy, z)
    return V(-hx, -u * hy, z)


def _zc(t):
    """지붕 곡선: t=0 꼭대기(1) → t=1 처마(0). 처마 쪽으로 갈수록 눕는다."""
    return 0.38 * (1 - t) + 0.62 * (1 - t) ** 1.9


def _tile_paint(g, n, rng):
    for i in range(len(g.f)):
        g.c[i] = hp.vary(TILE[(i % n) % 2 + (1 if rng.random() < 0.06 else 0)], rng, 0.04, 0.004)
    return g


def _eaves(P, side, n, th, wall, rng):
    """처마 끝 막새 띠 + 처마 밑(서까래: 뇌록 두 색). P(side, u, 1) = 처마 끝 점."""
    wx, wy, zw = wall
    fas, sof = Part(), Part()
    for i in range(n):
        u0, u1 = -1 + 2 * i / n, -1 + 2 * (i + 1) / n
        a, b = P(side, u0, 1.0), P(side, u1, 1.0)
        a1, b1 = a - V(0, 0, th), b - V(0, 0, th)
        fas.add(hp.quad(a, b, b1, a1).paint(RAFTER[i % 2]))
        sof.add(hp.quad(a1, b1, rect_pt(side, u1, wx, wy, zw), rect_pt(side, u0, wx, wy, zw)).paint(TEAL[i % 2]))
    return Part().add(fas.orient(SIDE_N[side]), sof.orient((0, 0, -1)).bake_strength(0.5))


def _maru(path, r=0.17, lift_end=0.0, n=4):
    """흰 마루(내림마루·추녀마루): 점들을 잇는 네모 대롱. 끝을 살짝 들어 올린다."""
    pts = [V(*q) for q in path]
    if lift_end:
        pts[-1] = pts[-1] + V(0, 0, lift_end)
    t = hp.tube(pts, r, n=n, cap_start=True, cap_end=True, phase=math.pi / 4)
    for i in range(len(t.f)):
        t.c[i] = RIDGE[2] if t.normal(i).z > 0.3 else (RIDGE[1] if t.normal(i).z > -0.3 else RIDGE[0])
    return t


def skirt_roof(ex, ey, tx, ty, rise, nx, ny, wall, rng, rows=(0.0, 0.38, 0.72, 1.0), lift=0.6, flare=0.04, th=0.22):
    """아래층 지붕: 처마 직사각형(±ex, ±ey, z=0)에서 위층 벽(±tx, ±ty, z=rise)까지 오르는 사방 지붕.
    모서리는 들리고(lift) 평면에서도 살짝 벌어진다(flare). (Part, P) 를 돌려준다."""
    def P(side, u, t):
        hx = tx + (ex - tx) * t
        hy = ty + (ey - ty) * t
        F = 1.0 + flare * abs(u) ** 3 * t * t
        z = rise * _zc(t) + lift * abs(u) ** 2.6 * t ** 1.5
        return rect_pt(side, u, hx * F, hy * F, z)
    p = Part()
    nv = len(rows) - 1
    for side in range(4):
        n = nx if side % 2 == 0 else ny
        g = hp.grid(n, nv, lambda a, b, s=side: P(s, -1 + 2 * a, rows[int(round(b * nv))]))
        p.add(_tile_paint(g.orient((0, 0, 1)), n, rng))
        p.add(_eaves(P, side, n, th, wall, rng))
    for side in range(4):                               # 추녀마루
        pts = [P(side, 1.0, t) + V(0, 0, 0.1) for t in rows]
        p.add(_maru(pts, 0.17, lift_end=0.16))
    return p, P


def paljak_roof(ex, ey, gx, tg, Hr, nx, ny, wall, rng, lift=0.6, flare=0.045, th=0.22):
    """팔작지붕: 처마(±ex, ±ey, z=0), 용마루는 X 방향(±gx, z=Hr). 처마에서 tg 까지는 사방으로 내려오는 지붕,
    그 위는 양옆이 합각(삼각 벽)인 맞배. (Part, P) 를 돌려준다."""
    def hw(t):
        return gx + (ex - gx) * max(0.0, (t - tg) / (1 - tg))

    def P(side, u, t):
        tt = max(0.0, (t - tg) / (1 - tg))
        F = 1.0 + flare * abs(u) ** 3 * tt * tt
        z = Hr * _zc(t) + lift * abs(u) ** 2.6 * tt ** 1.5
        return rect_pt(side, u, hw(t) * F, ey * t * F, z)
    p = Part()
    rows_f = (0.0, tg, tg + (1 - tg) * 0.5, 1.0)
    rows_e = (tg, tg + (1 - tg) * 0.5, 1.0)
    for side in range(4):
        rows = rows_f if side % 2 == 0 else rows_e
        n = nx if side % 2 == 0 else ny
        nv = len(rows) - 1
        g = hp.grid(n, nv, lambda a, b, s=side, r=rows, m=nv: P(s, -1 + 2 * a, r[int(round(b * m))]))
        p.add(_tile_paint(g.orient((0, 0, 1)), n, rng))
        p.add(_eaves(P, side, n, th, wall, rng))
    # 합각 + 박공
    for sx in (-1, 1):
        ts = (tg, 0.0)
        left = [P(0, sx, t) for t in ts]                       # 앞쪽 비탈 끝 (y<0)
        right = [P(2, -sx, t) for t in reversed(ts)][1:]       # 뒤쪽 비탈 끝 (y>0)
        pts = left + right
        p.add(hp.poly(pts).orient((sx, 0, 0)).paint(RED[1]))
        edge = left + right
        bar = Part()
        for a, b in zip(edge[:-1], edge[1:]):
            o = V(sx * 0.05, 0, 0)
            bar.add(hp.quad(a + o, b + o, b + o - V(0, 0, 0.34), a + o - V(0, 0, 0.34)).paint(RED_D))
        p.add(bar.orient((sx, 0, 0)))
        zc_ = (left[0].z + Hr) / 2
        d = hp.quad(V(sx * (gx + 0.07), -0.32, zc_ - 0.1), V(sx * (gx + 0.07), 0, zc_ - 0.55), V(sx * (gx + 0.07), 0.32, zc_ - 0.1), V(sx * (gx + 0.07), 0, zc_ + 0.4))
        p.add(d.orient((sx, 0, 0)).paint(GOLD))
    # 내림마루 + 추녀마루 (용마루 끝에서 처마 모서리까지)
    for side, u in ((0, 1.0), (0, -1.0), (2, 1.0), (2, -1.0)):
        pts = [P(side, u, t) + V(0, 0, 0.1) for t in (0.03, tg, tg + (1 - tg) * 0.5, 1.0)]
        p.add(_maru(pts, 0.17, lift_end=0.16))
    # 용마루 + 취두
    rd = hp.box(2 * gx + 0.3, 0.4, 0.55, bottom=False).move(0, 0, Hr - 0.05)
    for i in range(len(rd.f)):
        rd.c[i] = RIDGE[2] if rd.normal(i).z > 0.5 else RIDGE[1]
    p.add(rd)
    for sx in (-1, 1):
        e = hp.box(0.62, 0.5, 1.0, top=(0.35, 0.7)).move(sx * (gx + 0.05), 0, Hr - 0.05)
        for q in e.v:
            if q.z > Hr + 0.5:
                q.x += sx * 0.22                               # 바깥으로 치켜든 부리
        p.add(e.tones(TILE, rng, 0.5))
    return p, P


def _japsang(P, side, u, ts, rng):
    """추녀마루 위 잡상 (작은 조각상 줄)."""
    out = Part()
    for t in ts:
        q = P(side, u, t) + V(0, 0, 0.24)
        out.add(hp.prism(4, 0.15, 0.0, 0.42, phase=rng.uniform(0, 1)).move(q.x, q.y, q.z).paint(RIDGE[0]))
    return out


def _band(hx, hy, z0, z1, flare, cells, rng, accents=None):
    """단청 띠(공포대): 위로 갈수록 벌어지는 띠를 칸으로 나누어 뇌록 바탕에 금·적·청·백을 번갈아 넣는다."""
    accents = accents or [GOLD, RED[3], WHITE, BLUE, PINK]
    p = Part()
    k = 0
    for side in range(4):
        n = cells[side % 2]
        for i in range(n):
            u0, u1 = -1 + 2 * i / n, -1 + 2 * (i + 1) / n
            q = hp.quad(rect_pt(side, u0, hx, hy, z0), rect_pt(side, u1, hx, hy, z0),
                        rect_pt(side, u1, hx + flare, hy + flare, z1), rect_pt(side, u0, hx + flare, hy + flare, z1))
            if i % 2 == 1:
                c = accents[k % len(accents)]
                k += 1
            else:
                c = TEAL[1 + (i // 2) % 2]
            p.add(q.orient(SIDE_N[side]).paint(c))
    p.bake_strength(0.6)
    return p


def _storey(hx, hy, z0, h, bays, rng, col_w=0.5, detail=(2, 1, 1, 1), plinth=True):
    """한 층의 몸체: 어두운 벽 상자 + 붉은 기둥 + 칸마다 창호. bays = (앞뒤 칸 수, 옆 칸 수)."""
    p = Part()
    p.add(hp.box(2 * hx, 2 * hy, h, top_cap=False).move(0, 0, z0).paint(RED_D))
    for side in range(4):
        nb = bays[side % 2]
        d = SIDE_N[side]
        lv = detail[side]
        for k in range(nb + 1):
            if side % 2 == 1 and k in (0, nb):
                continue                                  # 모서리 기둥은 앞·뒤 면에서 한 번만
            q = rect_pt(side, -1 + 2 * k / nb, hx, hy, z0)
            c = hp.box(col_w, col_w, h, top_cap=False).move(q.x, q.y, q.z)
            for i in range(len(c.f)):
                c.c[i] = RED[2] if c.normal(i).dot(d) > 0.5 else RED[1]
            p.add(c)
        cw = col_w / (2 * (hx if side % 2 == 0 else hy))   # 기둥 폭 (u 단위)
        for k in range(nb):
            ua, ub = -1 + 2 * k / nb + cw * 1.15, -1 + 2 * (k + 1) / nb - cw * 1.15

            def Q(u, z, off=0.035):
                return rect_pt(side, u, hx + off, hy + off, z0 + z)

            def rect(u0_, u1_, za, zb, c, off=0.035):
                p.add(hp.quad(Q(u0_, za, off), Q(u1_, za, off), Q(u1_, zb, off), Q(u0_, zb, off)).orient(d).paint(c))
            if h > 3.0:                                   # 아래층: 궁창 + 살문 + 광창
                rect(ua, ub, 0.22, 1.05, RED[1])
                rect(ua, ub, 1.2, h - 0.95, LATTICE[1])
                rect(ua, ub, h - 0.8, h - 0.22, LATTICE[0] if lv else LATTICE[1])
                if lv >= 1:
                    um = (ua + ub) / 2
                    w = (ub - ua)
                    rect(um - w * 0.022, um + w * 0.022, 1.2, h - 0.95, RED[0], 0.05)
                if lv >= 2:
                    for f in (0.25, 0.75):
                        uu = ua + (ub - ua) * f
                        rect(uu - w * 0.016, uu + w * 0.016, 1.2, h - 0.95, RED[0], 0.05)
                    zmid = (1.2 + h - 0.95) / 2
                    rect(ua, ub, zmid - 0.045, zmid + 0.045, RED[0], 0.05)
            else:                                         # 위층: 낮은 살창
                rect(ua, ub, 0.2, h - 0.2, LATTICE[1] if (k + side) % 2 else LATTICE[2])
                if lv >= 2:
                    um = (ua + ub) / 2
                    w = (ub - ua)
                    rect(um - w * 0.02, um + w * 0.02, 0.2, h - 0.2, RED[0], 0.05)
    if plinth:
        p.add(hp.box(2 * hx + 0.5, 2 * hy + 0.5, 0.2).move(0, 0, z0).tones(STONE, rng, 0.4))
    return p


def _stairs(w, steps, run, rise, wing=0.36):
    """앞(-Y)으로 내려가는 돌계단. 원점 = 맨 윗단 뒤 가운데 바닥(z = 0 이 계단 아래). 양옆에 소맷돌."""
    p = Part()
    n = steps
    for k in range(n):
        z1 = rise * (n - k)
        y0 = -run * (k + 1)
        y1 = -run * k
        # 디딤판 + 챌판 (옆면은 소맷돌에 가린다)
        p.add(hp.quad(V(-w / 2, y0, z1), V(w / 2, y0, z1), V(w / 2, y1, z1), V(-w / 2, y1, z1)).orient((0, 0, 1)).paint(STONE_W[3 if k % 2 else 2]))
        p.add(hp.quad(V(-w / 2, y0, z1 - rise), V(w / 2, y0, z1 - rise), V(w / 2, y0, z1), V(-w / 2, y0, z1)).orient((0, -1, 0)).paint(STONE[2]))
        # 가운데 어도 (밝은 띠)
        p.add(hp.quad(V(-w * 0.16, y0, z1 + 0.012), V(w * 0.16, y0, z1 + 0.012), V(w * 0.16, y1, z1 + 0.012), V(-w * 0.16, y1, z1 + 0.012)).orient((0, 0, 1)).paint(STONE_W[3]).bake_strength(0.4))
    H, L = rise * n, run * n
    for sx in (-1, 1):
        x0, x1 = sx * w / 2, sx * (w / 2 + wing)
        top = [V(x0, 0, H + 0.28), V(x1, 0, H + 0.28), V(x1, -L - 0.25, 0.3), V(x0, -L - 0.25, 0.3)]
        p.add(hp.poly(top).orient((0, 0.3, 1)).paint(STONE_W[2]))
        for xx, dd in ((x0, -sx), (x1, sx)):
            side = [V(xx, 0, 0), V(xx, 0, H + 0.28), V(xx, -L - 0.25, 0.3), V(xx, -L - 0.25, 0)]
            p.add(hp.poly(side).orient((dd, 0, 0)).paint(STONE[2] if dd == sx else STONE[1]))
        p.add(hp.quad(V(x0, -L - 0.25, 0), V(x1, -L - 0.25, 0), V(x1, -L - 0.25, 0.3), V(x0, -L - 0.25, 0.3)).orient((0, -1, 0)).paint(STONE[3]))
        p.add(hp.quad(V(x0, 0, H - 0.02), V(x1, 0, H - 0.02), V(x1, 0, H + 0.28), V(x0, 0, H + 0.28)).orient((0, 1, 0)).paint(STONE[1]))   # 월대 위로 솟은 뒷면
    return p


def _rail(a, b, z, rng, posts=3, h=0.85, end_posts=(True, True)):
    """돌난간 한 토막: a→b (xy), 바닥 높이 z. 난간대 + 동자기둥."""
    a = V(a[0], a[1], z)
    b = V(b[0], b[1], z)
    p = Part()
    p.add(hp.bar(a + V(0, 0, h - 0.08), b + V(0, 0, h - 0.08), 0.2, 0.14, cap0=False, cap1=False).paint(STONE_W[2]))
    p.add(hp.bar(a + V(0, 0, 0.3), b + V(0, 0, 0.3), 0.12, 0.34, cap0=False, cap1=False).paint(STONE[2]))
    for k in range(posts + 1):
        if (k == 0 and not end_posts[0]) or (k == posts and not end_posts[1]):
            continue
        q = a + (b - a) * (k / posts)
        p.add(hp.box(0.3, 0.3, h + 0.24, top=(0.55, 0.55)).move(q.x, q.y, z).tones(STONE_W, rng, 0.4))
    return p


# ───────────────────────────── 정전 ─────────────────────────────

def hall():
    """이층 팔작지붕 정전: 두 단 월대와 돌계단·돌난간, 붉은 기둥과 살문, 단청 띠, 흰 마루와 잡상, 현판 (폭 약 27 m)."""
    rng = random.Random(1395)
    p = Part()
    CY = 0.9                                   # 건물 중심 y (앞에 계단 자리를 둔다)
    # 월대 두 단
    T1, T2 = (13.2, 8.3, 0.9), (11.4, 6.7, 0.9)
    z = 0.0
    for k, (hx, hy, th) in enumerate((T1, T2)):
        b = hp.box(2 * hx, 2 * hy, th - 0.08, top_cap=False).move(0, CY, z)
        for i in range(len(b.f)):
            b.c[i] = hp.vary(STONE[2 + (i % 2)], rng, 0.03)
        p.add(b)
        cap = hp.box(2 * hx + 0.16, 2 * hy + 0.16, 0.16, top_cap=True).move(0, CY, z + th - 0.16)      # 갑석: 윗면이 곧 월대 바닥
        for i in range(len(cap.f)):
            cap.c[i] = STONE_W[2] if cap.normal(i).z > 0.5 else STONE_W[3]
        p.add(cap)
        z += th
    ZF = z                                     # 건물 바닥 높이 (1.8)
    # 계단: 아래 단(마당 → 1단), 위 단(1단 → 2단)
    p.add(_stairs(5.2, 4, 0.42, 0.225).move(0, CY - T1[1], 0))
    p.add(_stairs(5.2, 4, 0.36, 0.225).move(0, CY - T2[1], T1[2]))
    # 돌난간
    for (hx, hy, zz, gap, n_f, n_s) in ((T1[0], T1[1], T1[2], 3.0, 2, 4), (T2[0], T2[1], T1[2] + T2[2], 3.0, 2, 3)):
        e = 0.22
        yf, yb = CY - hy + e, CY + hy - e
        for sx in (-1, 1):
            p.add(_rail((sx * (hx - e), yf), (sx * gap, yf), zz, rng, posts=n_f))
            p.add(_rail((sx * (hx - e), yf), (sx * (hx - e), yb), zz, rng, posts=n_s, end_posts=(False, True)))
        p.add(_rail((-(hx - e), yb), ((hx - e), yb), zz, rng, posts=4, end_posts=(False, False)))
    # 아래층
    W1, H1 = (8.6, 4.6), 4.0
    low = _storey(W1[0], W1[1], ZF, H1, (7, 4), rng, col_w=0.52, detail=(2, 1, 0, 1))
    p.add(low.move(0, CY, 0))
    zb1 = ZF + H1
    p.add(hp.box(2 * W1[0] + 0.2, 2 * W1[1] + 0.2, 0.3, top_cap=False).move(0, CY, zb1 - 0.3).paint(RED[0]))       # 창방
    p.add(_band(W1[0] + 0.12, W1[1] + 0.12, zb1, zb1 + 0.75, 0.42, (14, 8), rng).move(0, CY, 0))
    # 아래층 지붕
    ZE1 = zb1 + 0.45
    W2 = (6.2, 2.9)
    RISE1 = 2.45
    r1, P1 = skirt_roof(11.2, 7.2, W2[0], W2[1], RISE1, 16, 10, (W1[0] + 0.5, W1[1] + 0.5, 0.32), rng)
    p.add(r1.move(0, CY, ZE1))
    for side in range(4):
        p.add(_japsang(P1, side, 1.0, (0.8, 0.88, 0.955), rng).move(0, CY, ZE1))
    # 위층
    ZF2 = ZE1 + RISE1 - 0.05
    H2 = 1.5
    up = _storey(W2[0], W2[1], ZF2, H2, (5, 2), rng, col_w=0.42, detail=(2, 1, 0, 1), plinth=False)
    p.add(up.move(0, CY, 0))
    zb2 = ZF2 + H2
    p.add(_band(W2[0] + 0.1, W2[1] + 0.1, zb2, zb2 + 0.7, 0.4, (10, 6), rng).move(0, CY, 0))
    # 위층 팔작지붕
    ZE2 = zb2 + 0.42
    GX, HR = 4.7, 3.9
    r2, P2 = paljak_roof(9.3, 5.6, GX, 0.5, HR, 14, 8, (W2[0] + 0.48, W2[1] + 0.48, 0.3), rng)
    p.add(r2.move(0, CY, ZE2))
    for side, u in ((0, 1.0), (0, -1.0), (2, 1.0), (2, -1.0)):
        p.add(_japsang(P2, side, u, (0.8, 0.88, 0.955), rng).move(0, CY, ZE2))
    # 현판 (위층 처마 밑 가운데, 앞으로 살짝 숙였다) — 글자는 금빛 획으로 흉내만
    pl = Part()
    pl.add(hp.box(2.3, 0.1, 1.05, bottom=True).paint(GOLD))
    pl.add(hp.quad(V(-1.03, -0.06, 0.12), V(1.03, -0.06, 0.12), V(1.03, -0.06, 0.93), V(-1.03, -0.06, 0.93)).orient((0, -1, 0)).paint(col('#1b2540')))
    for k in range(3):
        x = (k - 1) * 0.62
        pl.add(hp.quad(V(x - 0.2, -0.075, 0.32), V(x + 0.2, -0.075, 0.32), V(x + 0.2, -0.075, 0.43), V(x - 0.2, -0.075, 0.43)).orient((0, -1, 0)).paint(GOLD))
        pl.add(hp.quad(V(x - 0.06, -0.075, 0.26), V(x + 0.06, -0.075, 0.26), V(x + 0.06, -0.075, 0.8), V(x - 0.06, -0.075, 0.8)).orient((0, -1, 0)).paint(GOLD))
        pl.add(hp.quad(V(x - 0.17, -0.075, 0.62), V(x + 0.17, -0.075, 0.62), V(x + 0.17, -0.075, 0.71), V(x - 0.17, -0.075, 0.71)).orient((0, -1, 0)).paint(GOLD))
    p.add(pl.rot('X', -14).move(0, CY - W2[1] - 0.62, zb2 - 0.25))
    # 월대 모서리의 청동 향로(정)
    for sx in (-1, 1):
        d = Part()
        bronze = cm.pal('#2f4a43', '#3e6258', '#52806f')
        d.add(hp.box(0.9, 0.9, 0.3, top=(0.85, 0.85)).tones(STONE, rng, 0.4))
        d.add(hp.lathe([(0.22, 0.3), (0.46, 0.72), (0.46, 1.02), (0.36, 1.16)], 5, cap_top=True).tones(bronze, rng, 0.5))
        p.add(d.move(sx * 7.2, CY - T2[1] + 1.1, T1[2] + T2[2]))
    return p.ground()


# ───────────────────────────── 행각 (회랑) ─────────────────────────────

def corridor():
    """기와지붕 행각 한 토막 (길이 8 m, X 방향으로 이어 붙인다): 앞은 열린 기둥 줄, 뒤는 회벽과 살창."""
    rng = random.Random(21)
    p = Part()
    L, HL = 8.0, 4.0
    D = 1.7                                    # 기둥 줄 y = -D (앞), 벽 y = +D (뒤)
    # 기단 + 앞 디딤단
    b = hp.box(L, 2 * D + 1.5, 0.42).move(0, 0, 0)
    for i in range(len(b.f)):
        b.c[i] = hp.vary(STONE_W[2] if b.normal(i).z > 0.5 else STONE[2], rng, 0.03)
    p.add(b)                                   # 양 끝 면은 남긴다: 이어 붙이면 이웃 토막 속에 숨고, 혼자 서면 막혀 보인다
    st = hp.box(L, 0.5, 0.2).move(0, -D - 1.0, 0).paint(STONE[3])
    p.add(st)
    Z0, HC = 0.42, 3.0
    # 앞 기둥 (원기둥 + 주춧돌) — x = ±2 (4 m 간격이라 이어 붙여도 고르다)
    for x in (-2.0, 2.0):
        p.add(hp.box(0.62, 0.62, 0.16, top=(0.8, 0.8)).move(x, -D, Z0).tones(STONE_W, rng, 0.3))
        c = hp.prism(8, 0.2, 0.18, HC - 0.16, cap_top=False, phase=math.pi / 8).move(x, -D, Z0 + 0.16)
        for i in range(len(c.f)):
            c.c[i] = RED[1 + (1 if c.normal(i).y < -0.3 else 0) + (1 if c.normal(i).x > 0.6 else 0)]
        p.add(c)
        # 기둥머리 익공 (단청)
        p.add(hp.box(0.9, 0.3, 0.3, top=(1.25, 1.0), bottom=True).move(x, -D, Z0 + HC - 0.34).paint(TEAL[2]))
    # 뒷벽: 아래 사고석, 위 회벽, 붉은 기둥과 인방, 살창
    wall_y = D
    lower = hp.box(L, 0.36, 1.1, top_cap=True).move(0, wall_y, Z0)
    lower.stripes([STONE[1], STONE[2], STONE[3], STONE[2]], 0, 0.8, 0.1)
    p.add(lower)
    upper = hp.box(L, 0.24, HC - 1.1, top_cap=False).move(0, wall_y, Z0 + 1.1).paint(WHITE)
    p.add(upper)
    for x in (-2.0, 2.0):
        c = hp.box(0.36, 0.4, HC, top_cap=False).move(x, wall_y, Z0)
        p.add(c.paint(RED[1]))
    for sy in (-1, 1):
        for xc in (-4.0, 0.0, 4.0):            # 칸 가운데마다 살창 (양 끝 칸은 반쪽씩 → 이어 붙이면 온전한 창)
            x0, x1 = max(-L / 2, xc - 1.0), min(L / 2, xc + 1.0)
            yy = wall_y + sy * 0.13
            w_ = Part()
            w_.add(hp.quad(V(x0, yy, Z0 + 1.45), V(x1, yy, Z0 + 1.45), V(x1, yy, Z0 + 2.55), V(x0, yy, Z0 + 2.55)).paint(RED[0]))
            yy2 = wall_y + sy * 0.145
            xa, xb = (x0 + 0.1 if x0 > -L / 2 else x0), (x1 - 0.1 if x1 < L / 2 else x1)
            w_.add(hp.quad(V(xa, yy2, Z0 + 1.55), V(xb, yy2, Z0 + 1.55), V(xb, yy2, Z0 + 2.45), V(xa, yy2, Z0 + 2.45)).paint(TEAL[1]))
            k = 0
            xs = xc - 0.72
            while xs < xc + 0.75:
                if x0 <= xs - 0.07 and xs + 0.07 <= x1:
                    yy3 = wall_y + sy * 0.16
                    w_.add(hp.quad(V(xs - 0.07, yy3, Z0 + 1.55), V(xs + 0.07, yy3, Z0 + 1.55), V(xs + 0.07, yy3, Z0 + 2.45), V(xs - 0.07, yy3, Z0 + 2.45)).paint(col('#1c2a2a') if k % 2 == 0 else TEAL[3]))
                xs += 0.36
                k += 1
            p.add(w_.orient((0, sy, 0)))
    # 창방 + 단청 띠 (앞 기둥 줄 위, 뒷벽 위)
    ZB = Z0 + HC
    for yy, sy in ((-D, -1), (wall_y, 1)):
        beam = hp.box(L, 0.3, 0.34, top_cap=False, bottom=True).move(0, yy, ZB - 0.34).paint(RED[0])
        beam.drop(lambda i, c, n: abs(n.x) > 0.9)      # 끝 면은 아래 박공 쪽 판이 가린다 (겹치면 깜박인다)
        p.add(beam)
        n = 16
        acc = [GOLD, RED[3], WHITE, BLUE]
        for i in range(n):
            x0, x1 = -L / 2 + L * i / n, -L / 2 + L * (i + 1) / n
            for s2 in (-1, 1):
                if yy == wall_y and s2 == -1:
                    continue
                y0_, y1_ = yy + s2 * 0.16, yy + s2 * 0.34
                c = acc[(i // 2) % 4] if i % 2 else TEAL[1 + (i // 2) % 2]
                p.add(hp.quad(V(x0, y0_, ZB), V(x1, y0_, ZB), V(x1, y1_, ZB + 0.5), V(x0, y1_, ZB + 0.5)).orient((0, s2, 0.2)).paint(c).bake_strength(0.6))
    # 대들보 (칸마다, 안쪽에 보인다)
    for x in (-2.0, 2.0):
        p.add(hp.bar((x, -D, ZB - 0.2), (x, wall_y, ZB - 0.2), 0.26, 0.3, cap0=False, cap1=False).paint(RED[1]))
    # 맞배지붕 (용마루 X 방향, 처마는 곧다 — 이어 붙이려고 양 끝을 들지 않는다)
    HW, RISE, ZE = D + 1.35, 1.75, ZB + 0.38
    ncol, rows = 16, (0.0, 0.4, 0.75, 1.0)

    def P(sy, u, t):
        return V(u * L / 2, sy * HW * t, ZE + RISE * _zc(t))
    nv = len(rows) - 1
    for sy in (-1, 1):
        g = hp.grid(ncol, nv, lambda a, b_, s=sy: P(s, -1 + 2 * a, rows[int(round(b_ * nv))]))
        p.add(_tile_paint(g.orient((0, 0, 1)), ncol, rng))
        fas, sof = Part(), Part()
        for i in range(ncol):
            u0, u1 = -1 + 2 * i / ncol, -1 + 2 * (i + 1) / ncol
            a, b_ = P(sy, u0, 1), P(sy, u1, 1)
            a1, b1 = a - V(0, 0, 0.2), b_ - V(0, 0, 0.2)
            fas.add(hp.quad(a, b_, b1, a1).paint(RAFTER[i % 2]))
            yw = (-D - 0.34) if sy < 0 else (wall_y + 0.34)
            sof.add(hp.quad(a1, b1, V(b1.x, yw, ZB + 0.5), V(a1.x, yw, ZB + 0.5)).paint(TEAL[i % 2]))
        p.add(fas.orient((0, sy, 0)), sof.orient((0, 0, -1)).bake_strength(0.5))
    # 지붕 속(뒤집어 본 서까래 면): 열린 앞쪽에서 올려다보면 보인다
    ceil = hp.quad(V(-L / 2, -D - 0.34, ZB + 0.5), V(L / 2, -D - 0.34, ZB + 0.5), V(L / 2, wall_y + 0.34, ZB + 0.5), V(-L / 2, wall_y + 0.34, ZB + 0.5))
    p.add(ceil.orient((0, 0, -1)).paint(TEAL[0]).bake_strength(0.4))
    # 용마루 (흰 회마루)
    rd = hp.box(L, 0.36, 0.42).move(0, 0, ZE + RISE - 0.06)
    for i in range(len(rd.f)):
        rd.c[i] = RIDGE[2] if rd.normal(i).z > 0.5 else RIDGE[1]
    p.add(rd)
    # 양 끝 박공 면 (혼자 세워도 속이 비어 보이지 않게)
    #   회벽 합각 + 붉은 박공널 + 대공·보 (지붕·기단·마루가 정확히 x = ±L/2, 이 판들은 1~3 cm 안쪽).
    YW = D + 0.34

    def roof_z(ya):                              # 지붕 격자(rows)를 그대로 따라가는 지붕선 높이
        t = min(1.0, ya / HW)
        for r0, r1 in zip(rows[:-1], rows[1:]):
            if t <= r1 + 1e-9:
                f_ = (t - r0) / (r1 - r0)
                return ZE + RISE * (_zc(r0) * (1 - f_) + _zc(r1) * f_)
        return ZE

    def under_z(ya):                             # 처마 밑(서까래 면)·천장선 높이
        if ya <= YW:
            return ZB + 0.5
        f_ = (ya - YW) / (HW - YW)
        return (ZB + 0.5) * (1 - f_) + (ZE - 0.2) * f_
    ys = sorted(set([round(sg * HW * t, 4) for t in rows for sg in (-1, 1)] + [-YW, YW]))
    for sx in (-1, 1):
        x = sx * (L / 2 - 0.01)                    # 박공널·보 판: 마루 끝 면과 겹치지 않게 1 cm 안쪽
        xi = sx * (L / 2 - 0.03)
        wl = Part()
        for y0_, y1_ in zip(ys[:-1], ys[1:]):
            wl.add(hp.quad(V(xi, y0_, under_z(abs(y0_))), V(xi, y1_, under_z(abs(y1_))), V(xi, y1_, roof_z(abs(y1_))), V(xi, y0_, roof_z(abs(y0_)))))
        p.add(wl.orient((sx, 0, 0)).paint(WHITE))
        bw = 0.3
        edge = [V(x, sg * HW * t, roof_z(HW * t)) for sg, tt in ((-1, tuple(reversed(rows))), (1, rows[1:])) for t in tt]
        for a_, b_ in zip(edge[:-1], edge[1:]):
            lo_a = max(a_.z - bw, under_z(abs(a_.y)))
            lo_b = max(b_.z - bw, under_z(abs(b_.y)))
            p.add(hp.quad(a_, b_, V(x, b_.y, lo_b), V(x, a_.y, lo_a)).orient((sx, 0, 0)).paint(RED[1]))
        zt = ZE + RISE - bw
        p.add(hp.quad(V(x, -0.13, ZB + 0.62), V(x, 0.13, ZB + 0.62), V(x, 0.13, zt), V(x, -0.13, zt)).orient((sx, 0, 0)).paint(RED[1]))     # 대공
        p.add(hp.quad(V(x, -YW, ZB + 0.38), V(x, YW, ZB + 0.38), V(x, YW, ZB + 0.62), V(x, -YW, ZB + 0.62)).orient((sx, 0, 0)).paint(TEAL[2]))   # 단청 도리
        p.add(hp.quad(V(x, -D - 0.16, ZB - 0.34), V(x, wall_y + 0.16, ZB - 0.34), V(x, YW, ZB + 0.38), V(x, -YW, ZB + 0.38)).orient((sx, 0, 0)).paint(RED[0]))
    return p


# ───────────────────────────── 석등 ─────────────────────────────

def stone_lantern():
    """팔각 석등: 연꽃 받침, 기둥, 불 켜진 화사석(창 넷이 발광), 지붕돌과 보주 (약 2.7 m)."""
    rng = random.Random(4)
    p = Part()
    ph = math.pi / 8
    p.add(hp.box(1.3, 1.3, 0.16, top=(0.94, 0.94)).tones(STONE, rng, 0.4))
    p.add(hp.lathe([(0.58, 0.16), (0.56, 0.3), (0.34, 0.46), (0.22, 0.5)], 8, phase=ph, cap_top=True).tones(STONE, rng, 0.6))
    p.add(hp.lathe([(0.17, 0.5), (0.15, 1.28)], 8, phase=ph, cap_top=False).tones(STONE[1:], rng, 0.5))
    p.add(hp.lathe([(0.15, 1.28), (0.38, 1.44), (0.46, 1.56), (0.46, 1.64)], 8, phase=ph, cap_top=True).tones(STONE, rng, 0.6))
    # 화사석
    z0, z1, r = 1.64, 2.16, 0.33
    body = hp.lathe([(r, z0), (r, z1)], 8, phase=ph, cap_top=False)
    body.tones(STONE[1:], rng, 0.4)
    p.add(body)
    k = r * math.cos(math.pi / 8)                 # 면까지 거리
    half = r * math.sin(math.pi / 8)
    for side in range(4):
        d = SIDE_N[side]
        t = V(-d.y, d.x, 0)
        c = d * (k + 0.012)
        fr = hp.quad(c - t * (half * 0.86) + V(0, 0, z0 + 0.07), c + t * (half * 0.86) + V(0, 0, z0 + 0.07),
                     c + t * (half * 0.86) + V(0, 0, z1 - 0.07), c - t * (half * 0.86) + V(0, 0, z1 - 0.07)).orient(d).paint(STONE[0])
        p.add(fr)
        c2 = d * (k + 0.024)
        win = Part()
        zm = (z0 + z1) / 2
        win.add(hp.quad(c2 - t * (half * 0.66) + V(0, 0, z0 + 0.11), c2 + t * (half * 0.66) + V(0, 0, z0 + 0.11),
                        c2 + t * (half * 0.66) + V(0, 0, zm), c2 - t * (half * 0.66) + V(0, 0, zm)).orient(d).paint(col('#fff0b4')))
        win.add(hp.quad(c2 - t * (half * 0.66) + V(0, 0, zm), c2 + t * (half * 0.66) + V(0, 0, zm),
                        c2 + t * (half * 0.66) + V(0, 0, z1 - 0.11), c2 - t * (half * 0.66) + V(0, 0, z1 - 0.11)).orient(d).paint(col('#ffc45e')))
        p.add(win.emit())
    # 지붕돌 (모서리가 살짝 들렸다) + 보주
    eave, mid_, top = hp.ring(8, 0.74, z1 + 0.06, phase=ph), hp.ring(8, 0.36, z1 + 0.3, phase=ph), hp.ring(8, 0.12, z1 + 0.42, phase=ph)
    under = hp.ring(8, 0.36, z1, phase=ph)
    for q in eave:
        q.z += 0.05
    roof = hp.loft([eave, mid_, top], True, False, True).tones(STONE[1:], rng, 0.5)
    p.add(roof)
    p.add(hp.loft([under, eave]).orient((0, 0, -1)).paint(STONE[0]))
    p.add(hp.lathe([(0.09, z1 + 0.42), (0.15, z1 + 0.52), (0.1, z1 + 0.62), (0.0, z1 + 0.72)], 6, cap_top=False).tones(STONE[2:], rng, 0.4))
    # 이끼
    moss = col('#7d8f5a')
    p.paint_fn(lambda i, c, n: hp.mix(p.c[i], moss, 0.45) if (p.m[i] == 0 and c.z < 0.5 and n.z > 0.2 and rng.random() < 0.5) else None)
    return p


# ───────────────────────────── 해태 ─────────────────────────────

def haetae():
    """돌 받침 위에 앉은 해태 석상: 큰 머리와 갈기, 외뿔, 부릅뜬 눈과 드러낸 이, 방울 목걸이 (약 3 m)."""
    rng = random.Random(77)
    p = Part()
    st = STONE_W
    # 받침
    p.add(hp.box(1.9, 2.5, 0.22, top=(0.96, 0.97)).tones(STONE, rng, 0.4))
    p.add(hp.box(1.6, 2.2, 0.5, top=(0.94, 0.95)).move(0, 0, 0.22).tones(STONE, rng, 0.4))
    p.add(hp.box(1.75, 2.35, 0.12, bottom=True).move(0, 0, 0.72).tones(STONE_W, rng, 0.4))
    Z = 0.84
    body = Part()

    def lump(c, r, n, flat=None, jit=0.5, pal_=st):
        b = hp.blob(rng, r[0], r[1], r[2], n=n, radial=(0.94, 1.06), jit=0.1, flat_bottom=flat)
        b.tones(pal_, rng, jit)
        return b.move(*c)
    # 몸통: 엉덩이(뒤·낮다)에서 가슴(앞·높다)으로 비스듬히 오르는 한 덩어리 — 옆에서 보아 등이 한 줄로 흐른다
    torso = hp.tube([(0, 0.82, 0.3), (0, 0.52, 0.62), (0, 0.14, 1.04), (0, -0.1, 1.46)], [0.5, 0.64, 0.58, 0.42], n=7,
                    cap_start=True, cap_end=True)
    torso.tones(st, rng, 0.5)
    body.add(torso)
    for sx in (-1, 1):
        # 뒷다리(허벅지)와 뒷발
        body.add(lump((sx * 0.54, 0.42, 0.34), (0.3, 0.54, 0.4), 8, flat=-0.85))
        body.add(hp.box(0.3, 0.52, 0.17, top=(0.85, 0.9)).move(sx * 0.58, -0.14, 0).tones(st[1:], rng, 0.4))
        # 앞다리: 가슴에서 곧게 내려온 기둥 (어깨 쪽이 굵다) + 앞발
        leg = hp.box(0.25, 0.27, 1.22, top=(1.25, 1.55))
        for q in leg.v:
            q.y += -0.2 * (1 - q.z / 1.22)            # 발 쪽이 앞으로 나간다
        leg.move(sx * 0.3, -0.3, 0.1)
        for i in range(len(leg.f)):
            n_ = leg.normal(i)
            leg.c[i] = st[3] if n_.y < -0.5 else (st[1] if n_.x * sx > 0.5 else st[0])
        body.add(leg)
        body.add(hp.box(0.36, 0.44, 0.2, top=(0.85, 0.85)).move(sx * 0.3, -0.56, 0).tones(st[1:], rng, 0.4))
    # 꼬리 (불꽃 모양으로 치솟았다)
    tail = hp.loft([hp.ring(5, 0.2, 0.0), hp.ring(5, 0.3, 0.38, phase=0.5), [V(0.06, 0.12, 0.98)]]).tones(st, rng, 0.6)
    body.add(tail.rot('X', -18).move(0, 1.12, 0.52))
    # 머리
    hz = 1.86
    body.add(lump((0, -0.3, hz), (0.56, 0.54, 0.5), 14))
    # 갈기 (머리 뒤·옆의 곱슬 덩어리)
    for (x, y, z, r) in ((0.52, -0.05, hz - 0.2, 0.27), (-0.52, -0.05, hz - 0.2, 0.27), (0.4, 0.14, hz + 0.26, 0.26), (-0.4, 0.14, hz + 0.26, 0.26),
                         (0.0, 0.26, hz + 0.02, 0.34), (0.0, 0.2, hz - 0.46, 0.3)):
        body.add(lump((x, y, z), (r, r, r), 7, jit=0.7, pal_=st[:3]))
    # 주둥이·코·눈썹뼈
    body.add(hp.box(0.52, 0.34, 0.34, top=(0.86, 0.9)).move(0, -0.84, hz - 0.36).tones(st[1:], rng, 0.4))
    body.add(hp.box(0.2, 0.1, 0.12, top=(0.8, 0.8)).move(0, -1.02, hz - 0.1).paint(STONE[0]))
    body.add(hp.box(0.74, 0.16, 0.13, top=(0.9, 0.7)).rot('X', 12).move(0, -0.76, hz + 0.1).tones(st[2:], rng, 0.3))
    dark = hp.mul(STONE[0], 0.62)
    for sx in (-1, 1):
        # 부릅뜬 눈 (머리에 박힌 작은 덩어리 + 눈동자)
        body.add(hp.box(0.21, 0.16, 0.15).rot('Z', sx * 12).move(sx * 0.25, -0.775, hz - 0.085).paint(STONE_W[3]).bake_strength(0.3))
        e2 = hp.quad(V(-0.045, -0.084, 0.03), V(0.045, -0.084, 0.03), V(0.045, -0.084, 0.12), V(-0.045, -0.084, 0.12)).rot('Z', sx * 12).move(sx * 0.25, -0.775, hz - 0.085)
        body.add(e2.orient((0, -1, 0)).paint(dark).bake_strength(0.3))
        # 귀
        body.add(hp.prism(3, 0.14, 0.0, 0.26, phase=0.5).move(sx * 0.4, -0.3, hz + 0.36).tones(st, rng, 0.4))
    # 입 (어두운 틈 + 흰 이)
    body.add(hp.quad(V(-0.24, -1.015, hz - 0.33), V(0.24, -1.015, hz - 0.33), V(0.24, -1.015, hz - 0.2), V(-0.24, -1.015, hz - 0.2)).orient((0, -1, 0)).paint(dark).bake_strength(0.3))
    for k in range(4):
        x = -0.165 + k * 0.11
        body.add(hp.quad(V(x - 0.04, -1.022, hz - 0.3), V(x + 0.04, -1.022, hz - 0.3), V(x + 0.04, -1.022, hz - 0.215), V(x - 0.04, -1.022, hz - 0.215)).orient((0, -1, 0)).paint(STONE_W[3]).bake_strength(0.2))
    # 외뿔
    body.add(hp.prism(4, 0.09, 0.0, 0.34).rot('X', 12).move(0, -0.4, hz + 0.44).paint(STONE_W[3]))
    # 방울 목걸이
    body.add(hp.lathe([(0.4, 0.0), (0.47, 0.06), (0.4, 0.12)], 6, cap_top=True, cap_bottom=True).rot('X', -20).move(0, -0.2, hz - 0.62).paint(STONE[1]))
    body.add(cm.octa(0.13, 0.15).move(0, -0.66, hz - 0.72).paint(col('#d9b24a')))
    p.add(body.move(0, 0.1, Z))
    return p


# ───────────────────────────── 금강송 ─────────────────────────────

def pine():
    """휘어 오른 붉은 소나무: 붉은 줄기, 층층이 납작한 솔잎 구름 (높이 약 7 m)."""
    rng = random.Random(15)
    p = Part()
    path = [(0, 0, 0), (0.42, 0.05, 1.1), (0.2, 0.1, 2.3), (-0.55, 0.0, 3.3), (-0.5, -0.1, 4.4), (0.2, -0.05, 5.3), (0.85, 0.0, 6.0)]
    rad = [0.46, 0.36, 0.31, 0.27, 0.22, 0.16, 0.1]
    trunk = hp.tube(path, rad, n=6, cap_end=False).floor()
    for i in range(len(trunk.f)):
        zc_ = trunk.center(i).z
        t = min(1.0, zc_ / 3.0)                       # 아래는 거무스름한 껍질, 위로 갈수록 붉다
        lit = trunk.normal(i).x * 0.4 - trunk.normal(i).y * 0.5 + 0.2
        k = 1 + (1 if lit > 0.1 else 0) + (1 if lit > 0.5 else 0) + (1 if rng.random() < 0.25 else 0)
        base = BARK_RED[min(4, k)]
        trunk.c[i] = hp.vary(hp.mix(hp.mul(base, 0.7), base, t), rng, 0.05, 0.006)
    p.add(trunk)
    branches = [
        ([(0.25, 0.1, 2.4), (1.2, 0.3, 2.9), (2.1, 0.4, 3.0)], [0.15, 0.1, 0.05]),
        ([(-0.5, 0.0, 3.4), (-1.5, -0.3, 3.9), (-2.4, -0.4, 3.95)], [0.14, 0.09, 0.05]),
        ([(-0.5, -0.1, 4.5), (-0.3, 0.9, 5.0), (-0.2, 1.7, 5.1)], [0.11, 0.08, 0.04]),
        ([(0.2, -0.05, 5.3), (1.3, -0.5, 5.5), (2.0, -0.7, 5.45)], [0.11, 0.07, 0.04]),
        ([(0.1, 0.05, 1.6), (-0.5, -0.5, 1.9), (-0.9, -0.9, 1.75)], [0.09, 0.06, 0.0]),    # 부러진 삭정이
    ]
    for pth, rr in branches:
        b = hp.tube(pth, rr, n=4, cap_end=True)
        b.tones(BARK_RED[1:], rng, 0.6)
        p.add(b)
    clouds = [((2.2, 0.4, 3.25), (1.45, 1.15, 0.42), 13), ((-2.5, -0.4, 4.2), (1.5, 1.2, 0.44), 13), ((-0.2, 1.8, 5.35), (1.25, 1.05, 0.4), 12),
              ((2.1, -0.75, 5.7), (1.35, 1.1, 0.42), 12), ((0.9, 0.0, 6.45), (1.7, 1.4, 0.55), 15), ((-0.6, -0.2, 6.9), (1.1, 0.95, 0.42), 11)]
    for c, r, n in clouds:
        b = hp.blob(rng, r[0], r[1], r[2], n=n, jit=0.16, flat_bottom=-0.45)
        b.tones(NEEDLE, rng, 0.7)
        b.paint_fn(lambda i, cc, nn: NEEDLE[0] if nn.z < -0.6 else None)
        p.add(b.rot('Y', rng.uniform(-7, 7)).move(*c))
    return p


# ───────────────────────────── 북 ─────────────────────────────

def drum():
    """붉은 틀에 건 큰 북: 북면에 삼태극, 금빛 못 띠와 틀 장식 (높이 약 3.4 m)."""
    rng = random.Random(8)
    p = Part()
    R, Dp, ZC = 0.98, 1.15, 1.72
    n = 12
    # 북통 (축 = Y)
    prof = [(R * 0.9, -Dp / 2), (R * 1.02, -Dp / 4), (R * 1.02, Dp / 4), (R * 0.9, Dp / 2)]
    body = hp.lathe(prof, n, cap_top=False)
    reds = cm.pal('#8e2a22', '#ad362b', '#c84434')
    for i in range(len(body.f)):
        body.c[i] = hp.vary(reds[1 + (i % 2) if (i // n) == 1 else 0], rng, 0.04)
    dr = Part().add(body)
    hide, hide_d = col('#f0e0b8'), col('#dcc594')
    tg = [col('#d3382e'), col('#2c5fa8'), col('#e8b93e')]
    for sz in (-1, 1):
        z = sz * Dp / 2
        rim = hp.ring(n, R * 0.9, z)
        inn = hp.ring(n, R * 0.6, z + sz * 0.015)
        head = hp.loft([rim, inn]).orient((0, 0, sz))
        for i in range(len(head.f)):
            head.c[i] = hide if i % 2 else hide_d
        dr.add(head)
        # 삼태극: 세 색 바람개비 (가운데 점을 조금 비켜 소용돌이처럼)
        fan = Part()
        for i in range(n):
            a, b = inn[i], inn[(i + 1) % n]
            k = (i * 3) // n
            ang = 2 * math.pi * (k + 0.5) / 3 + 0.9
            c_ = V(math.cos(ang) * 0.1, math.sin(ang) * 0.1, z + sz * 0.015)
            fan.add(hp.tri(a, b, c_).paint(tg[k]))
        cs = [V(math.cos(2 * math.pi * (k + 0.5) / 3 + 0.9) * 0.1, math.sin(2 * math.pi * (k + 0.5) / 3 + 0.9) * 0.1, z + sz * 0.015) for k in range(3)]
        for k in range(3):                              # 색 사이 틈을 다음 색의 꼬리로 메운다 (태극의 소용돌이 꼬리)
            fan.add(hp.tri(inn[((k + 1) * n // 3) % n], cs[k], cs[(k + 1) % 3]).paint(tg[(k + 1) % 3]))
        fan.add(hp.tri(cs[0], cs[1], cs[2]).paint(hide))
        dr.add(fan.orient((0, 0, sz)).bake_strength(0.5))
        # 못 띠
        band = hp.lathe([(R * 0.915, -0.05), (R * 0.955, 0.0), (R * 0.915, 0.05)], n, cap_top=False).move(0, 0, sz * (Dp / 2 - 0.12))
        for i in range(len(band.f)):
            band.c[i] = GOLD if (i % n) % 2 == 0 else col('#7a5a1c')
        dr.add(band)
    p.add(dr.rot('X', 90).move(0, 0, ZC))
    # 틀
    fx = 1.36
    lac = RED
    for sx in (-1, 1):
        p.add(hp.box(0.34, 1.9, 0.2, top=(0.8, 0.94)).move(sx * fx, 0, 0).paint(lac[1]))
        p.add(hp.box(0.2, 0.22, 3.14, top_cap=False).move(sx * fx, 0, 0.2).paint(lac[2]))
        for sy in (-1, 1):
            p.add(hp.bar((sx * fx, sy * 0.8, 0.2), (sx * fx, sy * 0.02, 1.3), 0.12, 0.12, cap0=False, cap1=False).paint(lac[1]))
        # 북을 거는 고리
        p.add(hp.bar((sx * (fx - 0.1), 0, ZC), (sx * (R * 1.0), 0, ZC), 0.1, 0.1, cap0=False, cap1=False).paint(GOLD))
        p.add(cm.octa(0.13).move(sx * fx, -0.13, ZC).paint(GOLD))
    p.add(hp.bar((-fx, 0, 0.42), (fx, 0, 0.42), 0.14, 0.16, cap0=False, cap1=False).paint(lac[1]))
    # 윗보: 끝이 들린 단청 보 + 금빛 마구리
    top = hp.box(2 * fx + 1.0, 0.26, 0.26, bottom=True).move(0, 0, 3.12)
    for q in top.v:
        q.z += 0.16 * (abs(q.x) / (fx + 0.5)) ** 2
    top.stripes([TEAL[1], lac[2], TEAL[2], lac[2]], 0, 0.62, 0.31)
    p.add(top)
    for sx in (-1, 1):
        p.add(hp.box(0.14, 0.32, 0.32).move(sx * (fx + 0.5), 0, 3.25).paint(GOLD))
    p.add(hp.prism(4, 0.14, 0.0, 0.3, phase=math.pi / 4).move(0, 0, 3.38).paint(GOLD))
    return p


# ───────────────────────────── 깃대 ─────────────────────────────

def banner():
    """돌 지주 사이에 세운 높은 깃대와 길게 드리운 오방색 의장기 (노란 바탕·붉은 가선·푸른 제비꼬리, 높이 약 8 m)."""
    rng = random.Random(12)
    p = Part()
    p.add(hp.box(1.5, 1.1, 0.2, top=(0.94, 0.92)).tones(STONE, rng, 0.4))
    for sx in (-1, 1):
        post = hp.box(0.3, 0.46, 1.5, top=(0.86, 0.9)).move(sx * 0.3, 0, 0.2)
        post.tones(STONE_W, rng, 0.5)
        p.add(post)
        p.add(hp.prism(4, 0.2, 0.0, 0.16, phase=math.pi / 4).scale(1.0, 1.4, 1.0).move(sx * 0.3, 0, 1.7).paint(STONE_W[3]))
    H = 7.4
    pole = hp.lathe([(0.1, 0.2), (0.085, 3.5), (0.06, H)], 6, cap_top=True)
    for i in range(len(pole.f)):
        pole.c[i] = RED[1 + (i % 2)]
    p.add(pole)
    for z in (1.1, 1.45):
        p.add(hp.bar((-0.36, 0, z), (0.36, 0, z), 0.1, 0.1).paint(col('#3a3d44')))       # 지주를 꿰는 쇠 비녀
    # 꼭대기: 금빛 보주와 창끝
    p.add(hp.lathe([(0.06, H), (0.15, H + 0.12), (0.1, H + 0.26), (0.04, H + 0.3)], 6, cap_top=True).paint(GOLD).vary(rng, 0.05))
    p.add(cm.octa(0.1, 0.34).scale(1.0, 0.35, 1.0).move(0, 0, H + 0.62).paint(GOLD))
    # 가로대 (용머리 대신 금빛 마구리)
    ZA = H - 0.55
    p.add(hp.bar((-0.2, 0, ZA), (1.5, 0, ZA), 0.08, 0.08).paint(RED[1]))
    p.add(hp.prism(4, 0.09, 0.0, 0.22, phase=math.pi / 4).rot('Y', 90).move(1.5, 0, ZA).paint(GOLD))
    # 깃발: 가로 1.1 × 세로 4.4, 아래로 갈수록 살짝 나부낀다. 가운데 = 밝은 중간색, 가장자리 = 조금 짙은 중간색
    x0, x1, zt, zb = 0.22, 1.34, ZA - 0.06, ZA - 4.4
    cols_x = [x0, x0 + 0.14, x1 - 0.14, x1]
    rows = 7

    def F(i, j):
        x = cols_x[i]
        t = j / rows
        z = zt + (zb - zt) * t
        y = -0.16 * t * math.sin(t * 5.2 + (x - x0) * 1.6) - 0.1 * t * t
        return V(x + 0.05 * t * math.sin(t * 3.0), y, z)
    # 아트 리뷰: 흰 중간색 깃발은 돌마당에서 밋밋해 오방색 의장기로 구웠다 (노란 바탕, 붉은 가선, 푸른 머리띠·제비꼬리).
    f_y, f_y2, f_r, f_b = col('#f4b834'), col('#e6a326'), col('#c5322c'), col('#2b4da0')
    flag = Part()
    for j in range(rows):
        for i in range(3):
            if j == 0:
                c = f_b
            elif i != 1:
                c = f_r if j % 2 else hp.mul(f_r, 0.9)
            else:
                c = f_y if j % 2 else f_y2
            flag.add(hp.quad(F(i, j), F(i + 1, j), F(i + 1, j + 1), F(i, j + 1)).paint(c))
    # 제비꼬리
    a, b, c_, d = F(0, rows), F(1, rows), F(2, rows), F(3, rows)
    m = (b + c_) / 2 + V(0, 0, 0.1)
    flag.add(hp.poly([a, a + V(0.05, -0.05, -0.75), m]).paint(f_b))
    flag.add(hp.poly([m, d + V(-0.05, -0.05, -0.75), d]).paint(hp.mul(f_b, 0.88)))
    flag.orient((0, -1, 0))
    p.add(hp.double_sided(flag, 0.012, under=0.9))
    # 깃발을 매단 고리와 술
    for x in (x0 + 0.05, (x0 + x1) / 2, x1 - 0.05):
        p.add(hp.bar((x, 0, ZA), (x, 0, zt - 0.02), 0.03, 0.03, cap0=False, cap1=False).paint(GOLD))
    for x in (1.5, -0.2):
        p.add(hp.prism(4, 0.05, 0.0, 0.42).rot('X', 180).move(x, 0, ZA - 0.05).paint(col('#d3382e')))
    return p


PROPS = [
    dict(id='palace_hall', fn=hall, budget=3000, ao=(1.2, 0.14),
         desc='이층 팔작지붕 정전(중심 건물): 두 단 월대와 돌계단·돌난간, 붉은 기둥과 살문, 단청 띠, 흰 마루와 잡상, 금빛 현판, 청동 향로 (폭 약 27 m, 높이 약 16 m)'),
    dict(id='palace_corridor', fn=corridor, budget=1500, ao=(0.8, 0.12),
         desc='기와지붕 행각 한 토막: 길이 정확히 8 m(x = ±4), X 방향으로 이어 붙인다. 앞(+Z)은 열린 붉은 기둥 줄, 뒤는 사고석·회벽·살창, 양 끝은 회벽 합각과 붉은 박공'),
    dict(id='palace_stone_lantern', fn=stone_lantern, budget=400, ao=(0.5, 0.16), emit_color=(0.8, 0.6, 0.3),
         desc='팔각 석등: 연꽃 받침과 기둥, 화사석의 창 넷이 발광, 지붕돌과 보주 (높이 약 2.9 m)'),
    dict(id='palace_haetae', fn=haetae, budget=400, ao=(0.5, 0.14),
         desc='돌 받침 위에 앉은 해태 석상: 큰 머리와 갈기, 외뿔, 드러낸 이, 금빛 방울 (높이 약 3.5 m)'),
    dict(id='palace_pine', fn=pine, budget=400, ao=(1.0, 0.18),
         desc='휘어 오른 붉은 소나무(금강송): 붉은 줄기, 층층이 납작한 솔잎 구름 (높이 약 7.3 m)'),
    dict(id='palace_drum', fn=drum, budget=400, ao=(0.5, 0.14),
         desc='붉은 틀에 건 큰 북: 북면(앞뒤)에 삼태극, 금빛 못 띠, 단청 윗보 (높이 약 3.7 m)'),
    dict(id='palace_banner', fn=banner, budget=400, ao=(0.5, 0.14),
         desc='돌 지주 사이에 세운 붉은 깃대와 길게 드리운 깃발. 깃발은 밝은 중간색(#f3efe6 / 가장자리 #d8d2c4)이라 팀 색으로 물들일 수 있다 (높이 약 8.4 m)'),
]

if __name__ == '__main__':
    cm.main('palace', PROPS)
