#!/usr/bin/env python3
"""gear_parts.py - the hats, collar, wrist rings and boot shafts of the dress-up shop, made by script (docs/SHOP_SPEC.md 3.1, 3.5, 3.7).

    /opt/hk-venv/bin/python tools/blender/gear_parts.py            writes assets/chars/gear.glb
    ... --out <dir>                                                write somewhere else

Same input, same bytes. Same skeleton, attributes and packing as generic.glb (generic_player.py), so the game joins these parts to the
body of one player: no extra draw call, no extra picture. Hats hang on the Head bone here; the game moves them to a bone of their own.
A hat sits on the hat line: 1.665 m at the back of the head, 1.715 m at the brow. The game cuts the hair along the same line and tucks
its edge under the hat (src/gfx/chars/gear.js). Every hat carries its own floor, so no view from below shows a hole.
'popband' is the exception: it is stored as directions and heights over a ball of 0.10 m and the game lays it on the hair.

Places in the 512 x 256 picture (the game paints them):
  HAT 408,224 64x32 outside, u = 0.5 is the front and the front is wider than the back   BRIM 472,224 34x16   SPOT 506,224 6x16 accent
  INN 472,240 40x16 inside and under the brim   RING 484,160 28x22   collar and headband: the places the body has   cuffs: the sock
"""
import argparse
import hashlib
import math
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import generic_player as GP           # noqa: E402
import generic_player_hair as Q       # noqa: E402
import generic_player_mesh as G       # noqa: E402

MAX_BYTES = 90 * 1024
W = {'Head': 1.0}
ZC = -0.012
HAT = (408, 224, 64, 32); BRIM = (472, 224, 34, 16); SPOT = (506, 224, 6, 16); INN = (472, 240, 40, 16); RING = (484, 160, 28, 22)
COLS = 16
same = Q.same


def cell(r, u, v, pad=1.2):
    return (r[0] + pad + u * (r[2] - 2 * pad), r[1] + pad + v * (r[3] - 2 * pad))


def line_y(z):
    """The hat line: 1.715 at the brow (z 0.104), 1.665 at the back of the head (z -0.120)."""
    return 1.715 + (z - 0.104) * (0.050 / 0.224)


def oval(a, hx, zf, zb):
    """Point of a head-shaped ring; a = 0 is the front, a = 90 degrees the wearer's left (+x)."""
    c = math.cos(a); s = math.sin(a); e = 2 / 2.25
    return np.array([hx * math.copysign(abs(s) ** e, s), 0.0, ZC + (zf if c >= 0 else zb) * math.copysign(abs(c) ** e, c)])


def angles(turn=0.0):
    """Columns from the back over the right side, the front and the left side to the back again, and their u: the front gets more of the picture."""
    out = []
    for i in range(COLS + 1):
        t = i / COLS * 2 - 1
        out.append((t * math.pi + turn, 0.5 + 0.5 * math.copysign(abs(t) ** 0.66, t)))
    return out


def crown(m, rows, top, turn=0.0, arch=None, cap_v=0.0, region=HAT, tilt=True):
    """rows from the base upwards: (share of the way from the line to the top, hx, zf, zb, v). Closed by a point at `top`."""
    A = angles(turn); ids = []; uvs = []
    for f, hx, zf, zb, v in rows:
        r = []
        for a, u in A[:-1]:
            p = oval(a, hx, zf, zb); y0 = line_y(p[2]) if tilt else line_y(ZC)
            p[1] = y0 + (top - y0) * f
            if arch and f <= rows[1][0]:
                p[1] += arch(a) * (1.0 if f <= rows[0][0] else 0.35)
            r.append(m.add(same(p), W))
        ids.append(r); uvs.append([cell(region, u, v) for _, u in A])
    for k in range(len(rows) - 1):
        m.strip(ids[k], uvs[k], ids[k + 1], uvs[k + 1], wrap=True)
    t = m.add(same(np.array([0, top, ZC])), W)
    for i in range(COLS):
        j = (i + 1) % COLS; um = (A[i][1] + A[i + 1][1]) / 2
        m.face((ids[-1][i], uvs[-1][i]), (ids[-1][j], uvs[-1][i + 1]), (t, cell(region, um, cap_v)))
    return ids


def floor(m, hx, zf, zb, up=0.012, n=10):
    """The floor that closes a hat from below. Looks down."""
    r = []
    for i in range(n):
        p = oval(2 * math.pi * i / n, hx, zf, zb); p[1] = line_y(p[2]) + up
        r.append(m.add(same(p), W))
    c = m.add(same(np.array([0, line_y(ZC) + up + 0.030, ZC])), W)
    for i in range(n):
        j = (i + 1) % n
        m.face((r[j], cell(INN, (i + 1) / n, 0.35)), (r[i], cell(INN, i / n, 0.35)), (c, cell(INN, (i + 0.5) / n, 0.1)))
    for v in r + [c]:
        m.line[v] = 0.0
        m.inner.add(v)


def bill(m, base, length, wide, drop, curl, back=False, n=8, thick=0.0045, keep=0.0):
    """A peak: s runs over it from the wearer's right to his left."""
    hx, zf, zb = base; top_in = []; top_out = []; low_in = []; low_out = []; sg = -1.0 if back else 1.0
    for i in range(n + 1):
        s = i / n * 2 - 1; a = s * wide
        p = oval(a, hx, zf, zb) if not back else oval(math.pi - a, hx, zf, zb)
        p[1] = line_y(p[2]) + 0.004
        k = 1 - abs(s) ** 3.0
        q = p + np.array([math.copysign(0.010, s) * (abs(s) ** 1.5) * k, -drop * k - curl * s * s * (0.35 + 0.65 * k), sg * (length * k + keep)])
        p = p + np.array([0, -curl * 0.35 * s * s, 0]) * 1.0
        inner = p * np.array([0.965, 1, 1]); inner[2] = ZC + (p[2] - ZC) * 0.965
        dn = np.array([0, -thick, 0])
        top_in.append(m.add(same(inner), W)); top_out.append(m.add(same(q), W))
        low_in.append(m.add(same(inner + dn), W)); low_out.append(m.add(same(q + dn - np.array([0, 0, sg * 0.002])), W))
    U = [i / n for i in range(n + 1)]
    f = not back
    m.strip(top_in, [cell(BRIM, u, 0) for u in U], top_out, [cell(BRIM, u, 0.86) for u in U], flip=f)
    m.strip(top_out, [cell(BRIM, u, 0.9) for u in U], low_out, [cell(BRIM, u, 1) for u in U], flip=f)
    m.strip(low_out, [cell(INN, u, 1) for u in U], low_in, [cell(INN, u, 0.5) for u in U], flip=f)
    for v in low_in + top_in:
        m.line[v] = 0.0


CAP = [(0.00, 0.1000, 0.1210, 0.1220, 1.0), (0.20, 0.1050, 0.1265, 0.1270, 0.80), (0.52, 0.1010, 0.1225, 0.1180, 0.47), (0.80, 0.0740, 0.0900, 0.0860, 0.18)]
CAP_TOP = 1.843


def button(m, y, z=ZC, r=0.011, h=0.008):
    ids = [m.add(same(np.array([r * math.sin(a), y, z + r * math.cos(a)])), W) for a in (2 * math.pi * i / 5 for i in range(5))]
    c = m.add(same(np.array([0, y + h, z])), W)
    for i in range(5):
        m.face((ids[i], cell(BRIM, 0.1, 0.5)), (ids[(i + 1) % 5], cell(BRIM, 0.2, 0.5)), (c, cell(BRIM, 0.15, 0.4)))


def cap_a():
    m = G.Mesh('capA')
    crown(m, CAP, CAP_TOP); bill(m, CAP[0][1:4], 0.092, math.radians(66), 0.012, 0.020); floor(m, 0.097, 0.117, 0.118); button(m, CAP_TOP - 0.003)
    return m


def cap_b():
    """The same cap turned round: the peak hangs over the neck, the half-moon opening shows the owner's own hair above a strap."""
    m = G.Mesh('capB')
    def arch(a):
        d = abs(math.degrees(math.atan2(math.sin(a), math.cos(a))))
        return 0.040 if d < 5 else 0.028 if d < 28 else 0.0
    rows = [(f, hx, zb, zf, v) for f, hx, zf, zb, v in CAP]
    crown(m, rows, CAP_TOP, turn=math.pi, arch=arch)
    bill(m, rows[0][1:4], 0.080, math.radians(62), 0.020, 0.014, back=True)
    # the strap over the opening: outside and lower edge
    up = []; lo = []; n = 6
    for i in range(n + 1):
        a = math.radians(-46 + 92 * i / n); p = oval(a, 0.1015, 0.1235, 0.122); y = line_y(p[2])
        up.append(m.add(same(p + np.array([0, y + 0.0105, 0])), W)); lo.append(m.add(same(p + np.array([0, y - 0.0015, 0])), W))
    m.strip(lo, [cell(INN, i / n, 0.95) for i in range(n + 1)], up, [cell(INN, i / n, 0.7) for i in range(n + 1)])
    floor(m, 0.097, 0.098, 0.118); button(m, CAP_TOP - 0.003)
    return m


def visor():
    """Walker's visor: a band and one large peak, open on top. The hair stays as it is."""
    m = G.Mesh('visor'); rows = []; n = 14
    for dy, off in ((-0.016, 0.000), (-0.014, 0.0100), (0.016, 0.0085), (0.018, 0.000)):
        ids = []
        for i in range(n):
            a = 2 * math.pi * i / n - math.pi; p = oval(a, 0.0875 + off, 0.1160 + off, 0.1120 + off); p[1] = 1.7190 + 0.006 * math.cos(a) + dy
            ids.append(m.add(same(p), W))
        rows.append(ids)
    U = [0.5 + 0.5 * math.copysign(abs(t) ** 0.66, t) for t in (i / n * 2 - 1 for i in range(n + 1))]
    for k in range(3):
        v = (1.0, 0.85, 0.15, 0.0)
        m.strip(rows[k], [cell(HAT, u, v[k]) for u in U], rows[k + 1], [cell(HAT, u, v[k + 1]) for u in U], wrap=True)
    bill(m, (0.0955, 0.1240, 0.1200), 0.128, math.radians(84), 0.034, 0.030, n=8)
    return m


def pot():
    """The old brass-coloured pot, upside down, with its two handles."""
    m = G.Mesh('pot'); T = 1.838
    rows = [(0.00, 0.1200, 0.1370, 0.1340, 1.0), (0.055, 0.1200, 0.1370, 0.1340, 0.93), (0.075, 0.1120, 0.1290, 0.1260, 0.88), (0.86, 0.1090, 0.1260, 0.1230, 0.36), (0.985, 0.0980, 0.1140, 0.1110, 0.27)]
    A = angles(); ids = []
    for f, hx, zf, zb, v in rows:
        r = []
        for a, u in A[:-1]:
            p = oval(a, hx, zf, zb); y0 = line_y(p[2]) - 0.004; y1 = T + (p[2] - ZC) * 0.12; p[1] = y0 + (y1 - y0) * f; r.append(m.add(same(p), W))
        ids.append(r)
    for k in range(len(rows) - 1):
        m.strip(ids[k], [cell(HAT, u, rows[k][4]) for _, u in A], ids[k + 1], [cell(HAT, u, rows[k + 1][4]) for _, u in A], wrap=True)
    c = m.add(same(np.array([0, T + 0.0015, ZC])), W)
    for i in range(COLS):                                                 # the flat bottom: seen from above it is a round plate, painted at the top of the cell
        j = (i + 1) % COLS; m.face((ids[-1][i], cell(HAT, A[i][1], 0.24)), (ids[-1][j], cell(HAT, A[i + 1][1], 0.24)), (c, cell(HAT, (A[i][1] + A[i + 1][1]) / 2, 0.0)))
    floor(m, 0.110, 0.126, 0.123, up=0.004)
    for s in (1, -1):                                                     # handles: a bent strap, four sides
        path = [(-0.034, 0.000), (-0.027, 0.030), (0.000, 0.036), (0.027, 0.030), (0.034, 0.000)]; prev = None
        for z, o in path:
            base = np.array([s * (0.111 + o), 1.752, ZC + z]); q = []
            for du, dv in ((-0.0052, -0.0085), (0.0052, -0.0085), (0.0052, 0.0085), (-0.0052, 0.0085)):
                d = np.array([s * du, dv, 0]) if abs(z) < 0.03 else np.array([0, dv, math.copysign(du, z) if z else du]) * np.array([1, 1, 1.0 if z > 0 else -1.0])
                q.append(m.add(same(base + d), W))
            if prev:
                m.strip(prev, [cell(SPOT, k / 4, 0.1, 0.8) for k in range(5)], q, [cell(SPOT, k / 4, 0.4, 0.8) for k in range(5)], wrap=True, flip=s < 0)
            prev = q
    return m


def wide_brim(m, base, out, sag, wave, rows=2, lift=0.0):
    """A round brim: upper side in `rows` rings, under side in one."""
    hx, zf, zb = base; A = angles(); up = []
    for k in range(rows + 1):
        t = k / rows; r = []
        for a, _ in A[:-1]:
            p = oval(a, hx + out * t, zf + out * t, zb + out * t)
            z0 = oval(a, hx, zf, zb)[2]
            p[1] = line_y(z0) + lift + (p[2] - z0) * 0.10 - sag * t * t + wave * t * t * math.cos(2 * a)
            r.append(m.add(same(p), W))
        up.append(r)
    U = [i / COLS for i in range(COLS + 1)]
    for k in range(rows):
        m.strip(up[k + 1], [cell(BRIM, u, (k + 1) / rows) for u in U], up[k], [cell(BRIM, u, k / rows) for u in U], wrap=True)
    lo_out = []; lo_in = []
    for i in range(COLS):
        d = np.array([0, -0.0035, 0]); lo_out.append(m.add(same(m.pos[up[-1][i]][0] * np.array([0.995, 1, 0.995]) + d), W)); lo_in.append(m.add(same(m.pos[up[0][i]][0] * np.array([0.97, 1, 0.97]) + d), W))
    m.strip(lo_in, [cell(INN, u, 0.45) for u in U], lo_out, [cell(INN, u, 1) for u in U], wrap=True)
    for v in lo_in + up[0]:
        m.line[v] = 0.0
    return up


def straw():
    m = G.Mesh('straw')
    crown(m, [(0.00, 0.1030, 0.1230, 0.1240, 1.0), (0.42, 0.1000, 0.1200, 0.1190, 0.56), (0.84, 0.0760, 0.0920, 0.0900, 0.20)], 1.868)
    wide_brim(m, (0.1030, 0.1230, 0.1240), 0.125, 0.034, 0.010); floor(m, 0.098, 0.117, 0.118)
    return m


def gat():
    """The scholar's hat: a dark band round the head, a flat wide brim, a narrow high crown, two strings of beads."""
    m = G.Mesh('gat'); A = angles(); ids = []
    for f, hx, zf, zb, v in ((0.0, 0.0985, 0.1190, 0.1200, 1.0), (1.0, 0.0920, 0.1130, 0.1120, 0.82)):
        r = []
        for a, _ in A[:-1]:
            p = oval(a, hx, zf, zb); p[1] = line_y(p[2]) - 0.003 + 0.034 * f; r.append(m.add(same(p), W))
        ids.append(r)
    m.strip(ids[0], [cell(HAT, u, 1.0) for _, u in A], ids[1], [cell(HAT, u, 0.82) for _, u in A], wrap=True)
    wide_brim(m, (0.0900, 0.1110, 0.1100), 0.150, 0.016, 0.0, lift=0.030)
    rows = [(0.0, 0.0890, 0.1100, 0.1090, 0.76), (1.0, 0.0750, 0.0930, 0.0920, 0.16)]; T = 1.872; cr = []
    for f, hx, zf, zb, v in rows:
        r = []
        for a, _ in A[:-1]:
            p = oval(a, hx, zf, zb); y0 = line_y(p[2]) + 0.028; y1 = T + (p[2] - ZC) * 0.12; p[1] = y0 + (y1 - y0) * f; r.append(m.add(same(p), W))
        cr.append(r)
    m.strip(cr[0], [cell(HAT, u, 0.76) for _, u in A], cr[1], [cell(HAT, u, 0.16) for _, u in A], wrap=True)
    c = m.add(same(np.array([0, T + 0.002, ZC])), W)
    for i in range(COLS):
        m.face((cr[1][i], cell(HAT, A[i][1], 0.13)), (cr[1][(i + 1) % COLS], cell(HAT, A[i + 1][1], 0.13)), (c, cell(HAT, (A[i][1] + A[i + 1][1]) / 2, 0.0)))
    floor(m, 0.094, 0.114, 0.115)
    for s in (1, -1):                                                     # beads: three facets round, from the brim past the ear to the jaw
        prev = None
        for x, y, z, r in ((0.099, 1.735, 0.022, 0.0035), (0.104, 1.660, 0.040, 0.0060), (0.086, 1.590, 0.062, 0.0060), (0.062, 1.535, 0.078, 0.0035)):
            q = [m.add(same(np.array([s * (x + r * math.cos(t)), y, z + r * math.sin(t)])), W) for t in (0.5, 0.5 + 2.094, 0.5 + 4.189)]
            if prev:
                m.strip(prev, [cell(SPOT, k / 3, 0.55, 0.8) for k in range(4)], q, [cell(SPOT, k / 3, 0.95, 0.8) for k in range(4)], wrap=True, flip=s < 0)
            prev = q
    return m


def popband():
    """An arc over the head from ear to ear and six pieces of popcorn on it, written as heights over a ball of 0.10 m round Q.O."""
    m = G.Mesh('popband'); n = 10; rows = []
    d = lambda e, z: G.unit(np.array([math.sin(e), math.cos(e), z]))
    for dz, off in ((-0.21, -0.004), (-0.17, 0.0050), (0.03, 0.0050), (0.07, -0.004)):
        rows.append([m.add(same(Q.O + d(math.radians(-104 + 208 * i / n), dz) * (0.10 + off)), W) for i in range(n + 1)])
    for k in range(3):
        v = (1.0, 0.85, 0.15, 0.0)
        m.strip(rows[k], [G.uvr('headband', i / n, v[k], 1.0) for i in range(n + 1)], rows[k + 1], [G.uvr('headband', i / n, v[k + 1], 1.0) for i in range(n + 1)], flip=True)
    phi = (1 + 5 ** 0.5) / 2
    ico = [G.unit(np.array(p, float)) for p in ((-1, phi, 0), (1, phi, 0), (-1, -phi, 0), (1, -phi, 0), (0, -1, phi), (0, 1, phi), (0, -1, -phi), (0, 1, -phi), (phi, 0, -1), (phi, 0, 1), (-phi, 0, -1), (-phi, 0, 1))]
    tri = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    seeds = [(-62, 0.02, 0.031, 1), (-36, -0.16, 0.036, 2), (-11, 0.06, 0.039, 3), (14, -0.18, 0.037, 4), (38, 0.02, 0.036, 5), (63, -0.12, 0.031, 6)]
    for e, z, r, k in seeds:
        c = Q.O + d(math.radians(e), z) * (0.10 + r * 0.62); t = k * 1.13; R = np.array([[math.cos(t), 0, math.sin(t)], [0, 1, 0], [-math.sin(t), 0, math.cos(t)]])
        ids = []
        for i, q in enumerate(ico):
            puff = (1.20, 0.86, 0.90, 1.16, 1.08, 0.84, 1.18, 0.92, 0.85, 1.14, 1.12, 0.88)[(i * 5 + k * 3) % 12]
            ids.append(m.add(same(c + R @ q * r * puff), W))
        for a, b, g in tri:
            P = [np.array(m.pos[ids[x]][0]) for x in (a, b, g)]; q = [(P[j] - c) / r for j in range(3)]
            uv = [cell(HAT, ((k - 1) + 0.5 + 0.40 * w[0]) / 6, 0.5 - 0.42 * w[1]) for w in q]
            f = list(zip((ids[a], ids[b], ids[g]), uv))
            m.face(*(f if np.cross(P[1] - P[0], P[2] - P[0]) @ (P[0] + P[1] + P[2] - 3 * c) > 0 else f[::-1]))
    return m


def antenna():
    m = G.Mesh('antenna'); prev = None
    for x, y, z, r in ((0.030, 1.822, -0.018, 0.0060), (0.043, 1.880, -0.022, 0.0045), (0.052, 1.935, -0.026, 0.0045)):
        q = [m.add(same(np.array([x + r * math.sin(t), y, z + r * math.cos(t)])), W) for t in (0, 2.094, 4.189)]
        if prev:
            m.strip(prev, [cell(SPOT, k / 3, 0.05, 0.8) for k in range(4)], q, [cell(SPOT, k / 3, 0.4, 0.8) for k in range(4)], wrap=True)
        prev = q
    c = np.array([0.0555, 1.952, -0.0275]); r = 0.0205
    P = [c + np.array(v, float) * r for v in ((0, 1, 0), (0, 0, 1), (0.866, 0, -0.5), (-0.866, 0, -0.5), (0, -1, 0))]
    for i in range(3):                                                    # a ball of six corners: ring of six would cost more than it shows
        P.append(c + G.unit(np.array([math.sin(math.radians(60 + 120 * i)), 0, math.cos(math.radians(60 + 120 * i))])) * r)
    ids = [m.add(same(p), W) for p in P]; ring = [1, 5, 2, 6, 3, 7]
    for i in range(6):
        a, b = ids[ring[i]], ids[ring[(i + 1) % 6]]
        m.face((a, cell(SPOT, 0.3, 0.75, 0.8)), (b, cell(SPOT, 0.7, 0.75, 0.8)), (ids[0], cell(SPOT, 0.5, 0.6, 0.8)))
        m.face((b, cell(SPOT, 0.3, 0.75, 0.8)), (a, cell(SPOT, 0.7, 0.75, 0.8)), (ids[4], cell(SPOT, 0.5, 0.95, 0.8)))
    return m


def near_shirt(shirt):
    P = np.array(shirt.pos)
    def at(p):
        i = int(np.argmin(((P[:, 0] - p) ** 2).sum(1)))
        return shirt.w[i], P[i, 1] - P[i, 0], P[i, 2] - P[i, 0]
    return at


def collar(shirt, body):
    """A polo collar: stands up behind, falls over the shoulders and leaves a V in front. Follows the build of the shirt under it."""
    import bpy                                                            # noqa: F401
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    F = shirt.tris(); tree = BVHTree.FromPolygons([Vector(p[0]) for p in shirt.pos], [[c[0] for c in t] for t in F], all_triangles=True)
    m = G.Mesh('collar'); at = near_shirt(shirt); n = 12; stand = []; mid = []; fall = []; under = []
    def add(p, q):
        w, ds, db = at(q); return m.add([p, p + ds, p + db], w)
    for i in range(n + 1):
        a = math.radians(20 + 320 * i / n); s = math.sin(a); c = math.cos(a); front = max(0.0, c)
        top = np.array([0.0735 * s, 1.5400 - 0.020 * front ** 2, -0.018 + (0.080 if c > 0 else 0.074) * c])
        grow = 1.50 + 0.24 * front
        out = np.array([top[0] * grow, 0, -0.018 + (top[2] + 0.018) * grow])
        if i in (0, n):
            out = np.array([math.copysign(0.052, s), 0, 0.104])
        hit = tree.ray_cast(Vector((out[0], 1.75, out[2])), Vector((0, -1, 0)), 0.5)[0]
        y = (hit.y if hit is not None else 1.47) + 0.0085
        if i in (0, n):
            y = min(y, 1.462)
            h = tree.ray_cast(Vector((out[0], y, 0.4)), Vector((0, 0, -1)), 0.6)[0]; out[2] = (h.z if h is not None else 0.10) + 0.006
        low = np.array([out[0], y, out[2]])
        stand.append(add(top, low))
        c1 = top * 0.42 + low * 0.58 + np.array([0, 0.007, 0]); hit = tree.ray_cast(Vector((c1[0], 1.75, c1[2])), Vector((0, -1, 0)), 0.5)[0]      # the fold lies on the shoulder, never in it
        if hit is not None:
            c1[1] = max(c1[1], hit.y + 0.0095)
        mid.append(add(c1, low)); fall.append(add(low, low)); under.append(add(low + np.array([0, -0.005, 0]) - G.unit(np.array([s, 0, c])) * 0.012, low))
    U = [i / n for i in range(n + 1)]
    uv = lambda v: [G.uvr('collar', u, v, 1.0) for u in U]
    m.strip(fall, uv(0.80), mid, uv(0.42), flip=True); m.strip(mid, uv(0.42), stand, uv(0.05), flip=True); m.strip(under, uv(0.98), fall, uv(0.9), flip=True)
    m.line.update({v: 0.0 for v in under}); m.line.update({v: 0.3 for v in stand}); m.inner |= set(under)
    return G.fix_winding(m)


def rings():
    """Towelling bands on both wrists, over the skin and over a goalkeeper's long sleeve."""
    m = G.Mesh('rings'); g = lambda b: G.lerp(G.bw(b, 0.28, 0.16), 1.0, 0.5)
    K = [(0.168, 0.0005, 0.0), (0.170, 0.0100, 0.10), (0.200, 0.0125, 0.5), (0.226, 0.0105, 0.90), (0.229, 0.0005, 1.0)]
    base = lambda t: np.array((0.0460, 0.0425, 0.0435, 0.0390)) + (np.array((0.0340, 0.0320, 0.0285, 0.0265)) - np.array((0.0460, 0.0425, 0.0435, 0.0390))) * min(1.0, max(0.0, (t - 0.125) / 0.080))
    st = [lambda b, t=t, o=o: (G.on_farm(t), G.D_FARM, tuple(x * g(b) + o for x in base(t)), 2.1, None) for t, o, v in K[1:4]]
    ids = []
    n = 8
    for k, (t, o, v) in enumerate(K):
        r = []
        for i in range(n):
            a = math.pi - 2 * math.pi * i / n; p3 = []
            for b in G.BUILDS:
                f, u = G.frame(G.D_FARM, (0, 0, 1)); p3.append(G.ringpt(G.on_farm(t), f, u, a, tuple(x * g(b) + o for x in base(t)), 2.1))
            r.append(m.add(p3, G.arm_w(p3[0])))
        ids.append(r)
    for k in (1, 2):
        m.strip(ids[k], [cell(RING, i / n, K[k][2]) for i in range(n + 1)], ids[k + 1], [cell(RING, i / n, K[k + 1][2]) for i in range(n + 1)], wrap=True)
    # the lower rim turns in; the upper one is hidden by the sleeve of the skin
    m.strip(ids[3], [cell(RING, i / n, 0.9) for i in range(n + 1)], ids[4], [cell(RING, i / n, 1.0) for i in range(n + 1)], wrap=True)
    del st
    m = G.fix_winding(m); m.mirror()
    return m


def cuffs():
    """The shafts of the rain boots: from the shoe to the middle of the shin, wider at the top. They take the colour of the sock below them."""
    m = G.Mesh('cuffs'); n = 10; g = lambda b: G.bw(b, 0.18, 0.13)
    S = [(0.600, (0.0455, 0.0590, 0.0505, 0.0495)), (0.810, (0.0395, 0.0440, 0.0400, 0.0390)), (1.000, (0.0400, 0.0480, 0.0385, 0.0385))]
    K = [(0.640, 0.0040, 0.665), (0.625, 0.0150, 0.645), (0.665, 0.0165, 0.70), (0.990, 0.0110, 0.91), (1.130, 0.0070, 0.985)]      # the last ring dips into the shoe
    def base(t):
        for (t0, r0), (t1, r1) in zip(S, S[1:]):
            if t <= t1:
                k = max(0.0, (t - t0) / (t1 - t0)); return tuple(x + (y - x) * k for x, y in zip(r0, r1))
        return S[-1][1]
    ids = []
    for t, o, v in K:
        r = []
        for i in range(n):
            a = math.pi - 2 * math.pi * i / n; p3 = []
            for b in G.BUILDS:
                w = 1.0 - float(G.sstep(0.55, 0.95, t)); f, u = G.frame(G.D_SHIN, (0, 0, 1))
                p3.append(G.ringpt(G.on_shin(t) + np.array([0, 0, 0.018 * float(G.sstep(0.9, 1.2, t))]), f, u, a, tuple(x * G.lerp(1.0, g(b), w) + o for x in base(t)), 2.15))
            r.append(m.add(p3, G.leg_w(p3[0])))
        ids.append(r)
    for k in range(len(K) - 1):
        m.strip(ids[k], [G.uvr('sock', i / n, K[k][2]) for i in range(n + 1)], ids[k + 1], [G.uvr('sock', i / n, K[k + 1][2]) for i in range(n + 1)], wrap=True)
    m.inner |= set(ids[0]); m.line.update({v: 0.0 for v in ids[0]})
    m = G.fix_winding(m); m.mirror()
    return m


def bake(parts, body, hair):
    """Openness of every corner: each part against the head, the shirt and itself."""
    import bpy                                                            # noqa: F401
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    D = GP.sphere_dirs(); out = {}
    for name, m in parts.items():
        V = []; F = []
        near = {'rings': ['arms', 'hands'], 'cuffs': ['socks', 'boots'], 'collar': ['shirt', 'head']}.get(name, ['head', 'shirt'])
        for o in [m] + [body[k] for k in near] + ([hair] if name == 'popband' else []):
            n0 = len(V); V += [Vector(p[0]) for p in o.pos]; F += [[c[0] + n0 for c in t] for t in o.tris()]
        t = BVHTree.FromPolygons(V, F, all_triangles=True); N = m.normals()[:, 0]; P = np.array(m.pos)[:, 0]; a = np.ones(len(P)); reach = 0.16
        for i in sorted({c[0] for f in m.faces for c in f}):
            c = D @ N[i]; hit = 0.0; tot = 0.0
            for k in np.where(c > 0.08)[0]:
                w = float(c[k]); tot += w; dist = t.ray_cast(Vector(P[i] + N[i] * 0.003), Vector(D[k]), reach)[3]
                if dist is not None:
                    hit += w * (1 - (dist / reach) ** 0.5 * 0.6)
            a[i] = 1 - hit / tot
        out[name] = a
    return out


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--out', default=os.path.join(HERE, '..', '..', 'assets', 'chars'))
    a = ap.parse_args(); out = os.path.abspath(a.out)
    body = G.body_parts(); hair = Q.hair_parts(body['head'])
    parts = {}
    for fn in (cap_a, cap_b, visor, pot, straw, popband, gat, antenna, rings, cuffs):
        m = fn(); parts[m.name] = m
    parts['collar'] = collar(body['shirt'], body)
    shade = bake(parts, body, hair['hair_01']); packs = {k: GP.pack(m, shade[k]) for k, m in parts.items()}
    err = [e for e in GP.verify({**body, **hair, **parts}, {**{k: GP.pack(m, np.ones(len(m.pos))) for k, m in {**body, **hair}.items()}, **packs})[0] if e.split(':')[0].split(' ')[0] in parts]
    glb = os.path.join(out, 'gear.glb'); GP.write_glb(glb + '.new', packs, {'atlas': 'chars/generic_uv.json'}); os.replace(glb + '.new', glb)
    size = os.path.getsize(glb); total = sum(len(p['idx']) for p in packs.values())
    if size > MAX_BYTES:
        err.append(f'{size} bytes')
    for k, p in packs.items():
        q = p['pos']; print(f"{k:9s} {len(p['idx']):4d} tris {len(q):4d} verts  y {q[:, 1].min():.3f}..{q[:, 1].max():.3f}")
    print(f"{total} tris, {size} bytes, sha {hashlib.sha256(open(glb, 'rb').read()).hexdigest()[:16]}")
    for e in err:
        print('FAIL', e)
    print('PASS' if not err else f'{len(err)} problems')
    return 1 if err else 0


if __name__ == '__main__':
    sys.exit(main())
