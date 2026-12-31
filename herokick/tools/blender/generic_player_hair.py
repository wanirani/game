#!/usr/bin/env python3
"""generic_player_hair.py - twelve hair pieces, two beards and a headband for the ordinary footballer (numpy only).

Order of the hair pieces = docs/CAREER_SPEC.md 8.1 and the busts of src/ui/career_art.js:
 0 short with a side part, 1 shaved, 2 crew cut, 3 mohawk, 4 spiky, 5 bowl cut,
 6 ponytail, 7 top bun, 8 long, 9 round curls, 10 braided rows, 11 undercut.
Every piece is a shell shot from the middle of the skull (generic_player_sculpt.head), so its edge lies 4 mm under the
skin and nothing can gap. Locks, spikes, tails and rows are tapered bars rooted under that shell.
All of it hangs on the Head bone. The skull does not change with the build, so hair has no shape keys; beards do.
"""
import math

import numpy as np

import generic_player_mesh as G
import generic_player_sculpt as S

W = {'Head': 1.0}
O = np.array([0.0, 1.7000, -0.0120])
PHI = [0, 22, 42, 58, 73, 92, 114, 144, 180]
EDGE = [27, 26, 20, 3, -33, -9, -30, -60, -64]                         # natural hairline: elevation seen from O; level() sets the last three below


def vec(phi, el):
    a = math.radians(phi); e = math.radians(el)
    return np.array([math.cos(e) * math.sin(a), math.sin(e), math.cos(e) * math.cos(a)])


def surf(dirs):
    dirs = np.asarray(dirs, float)
    return S.shoot(S.head, O + dirs * 0.34, -dirs)


def same(p):
    return [p, p, p]


def cap(m, thick, edge=EDGE, ts=(0.0, 0.22, 0.45, 0.67, 0.86), shape=None, lip=0.35, tuck=0.0045, line=0.0, bare=False):
    """Shell over the skull. thick(phi, t) in metres, t = 0 at the hairline .. 1 at the crown. phi runs -180 .. 180.
    shape(p, phi, t) may move a point. lip = part of the thickness that the cut edge already has. line = outline weight of the
    cut edge: 0 lets the hair run out on the skin, more draws a cut edge. bare = cropped to the skin: no baked shade at the edge."""
    cols = PHI + [-p for p in PHI[-2:0:-1]]; n = len(cols)
    el = lambda phi, t: G.lerp(edge[PHI.index(abs(phi))], 90.0, t)
    rows = []; uvs = []
    U = lambda i: 0.02 + 0.96 * abs(((i / n) * 2) - 0 if i <= n / 2 else 2 - (i / n) * 2)
    def row(t, off, v):
        d = np.array([vec(c, el(c, t)) for c in cols]); q = surf(d); ids = []
        for i, c in enumerate(cols):
            p = q[i] + d[i] * off(c)
            if shape and off(c) > 0:
                p = shape(p, c, t)
            ids.append(m.add(same(p), W))
        rows.append(ids); uvs.append([G.uvr('hair', U(i), v) for i in range(n + 1)])
    row(0.0, lambda c: -tuck, 1.0)
    row(0.012, lambda c: thick(c, 0.0) * lip + 0.0008, 0.94)
    for t in ts[1:]:
        row(t, lambda c, t=t: thick(c, t), 0.90 * (1 - t) + 0.02)
    # the cut edge lifts straight off the skull: its outline must not lean forward over the skin as a loose black line
    m.inner |= set(rows[0])
    for v in rows[0] + rows[1]:
        m.line[v] = line
    m.like.update({v: rows[2 if bare else 1][i] for r in ((0, 1) if bare else (0,)) for i, v in enumerate(rows[r])})
    for c, v in zip(cols, rows[0]):
        m.nor[v] = np.array(same(vec(c, el(c, 0.0))))
    for a in range(len(rows) - 1):
        m.strip(rows[a], uvs[a], rows[a + 1], uvs[a + 1], wrap=True)
    p = surf([[0, 1, 0]])[0] + np.array([0, thick(0, 1.0), 0])
    if shape:
        p = shape(p, 0, 1.0)
    top = m.add(same(p), W)
    m.fan(rows[-1], uvs[-1], top, G.uvr('hair', 0.5, 0.0))
    return rows, top


def bar(m, pts, half, flat=0.6, up=None, sides=4, tip=True, region='lock', v0=0.0, v1=1.0, root_cap=False, line=0.8, lean=0.35):
    """Tapered bar through pts. half = half width at each point (the last one is the tip if tip). up = the outside of the head there.
    line = outline weight, lean = how much it is shaded like the round of the head instead of like a stick."""
    pts = [np.asarray(p, float) for p in pts]; rows = []; uvs = []; first = len(m.pos)
    n = len(pts) - (1 if tip else 0)
    for k in range(n):
        d = G.unit(pts[min(k + 1, len(pts) - 1)] - pts[max(k - 1, 0)])
        nrm = up if up is not None else pts[k] - O
        if callable(nrm):
            nrm = nrm(k)
        nrm = np.asarray(nrm, float); nrm = G.unit(nrm - d * (nrm @ d)); x = np.cross(nrm, d)
        ids = []
        for i in range(sides):
            a = 2 * math.pi * i / sides
            ids.append(m.add(same(pts[k] + x * math.cos(a) * half[k] + nrm * math.sin(a) * half[k] * flat), W))
        rows.append(ids)
        v = G.lerp(v0, v1, k / (len(pts) - 1))
        uvs.append([G.uvr(region, i / sides, v) for i in range(sides + 1)])
    for k in range(n - 1):
        m.strip(rows[k], uvs[k], rows[k + 1], uvs[k + 1], wrap=True)
    if tip:
        m.fan(rows[-1], uvs[-1], m.add(same(pts[-1]), W), G.uvr(region, 0.5, v1))
    elif True:
        c = m.add(same(pts[-1] + G.unit(pts[-1] - pts[-2]) * half[-1] * 0.35), W)
        m.fan(rows[-1], uvs[-1], c, G.uvr(region, 0.5, v1))
    if root_cap:
        c = m.add(same(pts[0]), W); m.fan(rows[0], uvs[0], c, G.uvr(region, 0.5, v0), flip=True)
    for i in range(first, len(m.pos)):
        m.line[i] = line
        if lean:
            m.lean[i] = (G.unit(m.pos[i][0] - O), lean)
    return rows


def ball(m, c, r, seg=8, rings=4, region='hair', squash=(1, 1, 1), axis=(0, 1, 0), v0=0.1, v1=0.9):
    """Closed ball; axis = its pole."""
    c = np.asarray(c, float); ax = G.unit(axis); x = G.unit(np.cross(ax, [0.0, 0.0, 1.0]) if abs(ax[2]) < 0.9 else np.cross(ax, [1.0, 0, 0])); y = np.cross(x, ax)
    rows = []; uvs = []; sq = np.asarray(squash, float)
    for k in range(1, rings):
        a = math.pi * k / rings
        rows.append([m.add(same(c + (ax * math.cos(a) + (x * math.cos(b) + y * math.sin(b)) * math.sin(a)) * r * sq), W) for b in (2 * math.pi * i / seg for i in range(seg))])
        uvs.append([G.uvr(region, i / seg, G.lerp(v0, v1, k / rings)) for i in range(seg + 1)])
    for k in range(len(rows) - 1):
        m.strip(rows[k], uvs[k], rows[k + 1], uvs[k + 1], wrap=True)
    m.fan(rows[0], uvs[0], m.add(same(c + ax * r * sq), W), G.uvr(region, 0.5, v0), flip=True)
    m.fan(rows[-1], uvs[-1], m.add(same(c - ax * r * sq), W), G.uvr(region, 0.5, v1))


def orient(m):
    """Every separate piece of a hair mesh must face outwards."""
    par = list(range(len(m.pos)))
    def find(a):
        while par[a] != a:
            par[a] = par[par[a]]; a = par[a]
        return a
    for f in m.faces:
        for v, _ in f[1:]:
            par[find(v)] = find(f[0][0])
    P = np.array(m.pos)[:, 0]; groups = {}
    for i, f in enumerate(m.faces):
        groups.setdefault(find(f[0][0]), []).append(i)
    for idx in groups.values():
        c = np.mean([P[v] for i in idx for v, _ in m.faces[i]], 0); vol = 0.0
        for i in idx:
            f = m.faces[i]
            for j in range(1, len(f) - 1):
                vol += float(np.dot(P[f[0][0]] - c, np.cross(P[f[j][0]] - c, P[f[j + 1][0]] - c)))
        if vol < 0:
            for i in idx:
                m.faces[i] = m.faces[i][::-1]
    return m


def level(phi, y):
    """Elevation at which the skull has the height y."""
    lo, hi = -76.0, 0.0
    for _ in range(26):
        mid = (lo + hi) / 2
        if surf([vec(phi, mid)])[0][1] < y:
            lo = mid
        else:
            hi = mid
    return hi


EDGE[6:] = [level(114, 1.6480), level(144, 1.5930), level(180, 1.5860)]


def rim(phi, el, off):
    d = vec(phi, el)
    return surf([d])[0] + d * off


ss = G.sstep


# ---------------------------------------------------------------- the twelve
def h_short(m):
    """0: natural short hair, parted on the left, combed over to the right."""
    def th(phi, t):
        a = abs(phi)
        return G.lerp(0.0100 - 0.0030 * float(ss(120, 180, a)), 0.0170, float(ss(0.0, 0.55, t)))
    cap(m, th, lip=0.75)
    #  wide locks from the parting across the top; the front ones fall over the forehead
    for z, x0, x1, y1, w, lift in ((0.0660, 0.0400, -0.0470, 1.7370, 0.0215, 0.0120), (0.0440, 0.0460, -0.0640, 1.7420, 0.0240, 0.0165), (0.0140, 0.0480, -0.0740, 1.7440, 0.0250, 0.0165), (-0.0200, 0.0470, -0.0760, 1.7430, 0.0250, 0.0140), (-0.0540, 0.0420, -0.0680, 1.7400, 0.0240, 0.0110)):
        pts = []
        for k in range(5):
            u = k / 4; x = G.lerp(x0, x1, u); d = G.unit(np.array([x * 1.05, 0.0790 - 0.0290 * max(0, u - 0.45) ** 1.0 * 1.6 - 0.35 * x * x * 40 * 0.079, z + 0.012]))
            q = surf([d])[0]; pts.append(q + d * (lift * math.sin(math.pi * min(1, 0.22 + 0.74 * u)) + 0.004) + np.array([0, 0, 0.012 * u * u if z > 0.06 else 0.004 * u]))
        pts[-1] = G.lerp(pts[-1], np.array([x1, y1, pts[-1][2]]), 0.7)
        bar(m, pts, [w * 0.55, w * 0.95, w, w * 0.80, 0], 0.50, sides=4)
    r = [rim(-6, 38, 0.012), rim(14, 30, 0.021), rim(30, 21, 0.018), rim(40, 13, 0.010)]
    bar(m, r, [0.012, 0.016, 0.012, 0], 0.5)                           # the short side of the parting
    #  two staggered layers of tufts at the back and over the ears
    for el0, el1, lift, w, row in ((40, -20, 0.0125, 0.0300, (-180, -143, -106, 106, 143)), (6, -57, 0.0095, 0.0270, (-162, -124, 124, 162))):
        for i, phi in enumerate(row):
            e = el1 + (22 if abs(phi) < 110 else 14 if abs(phi) < 130 else 0) + (3 if i % 2 else -3)
            bar(m, [rim(phi, el0, lift - 0.008), rim(phi * 0.992, G.lerp(el0, e, 0.5), lift), rim(phi * 0.955, e, 0.0040)], [w * 0.70, w, 0], 0.28, line=0.0, lean=0.45)


def h_shaved(m):
    """1: shaved: a skin-tight shell, only the hairline and a slight nap."""
    cap(m, lambda phi, t: G.lerp(0.0042, 0.0050, float(ss(0.0, 0.22, t))), lip=0.5, tuck=0.003, bare=True)


def h_crew(m):
    """2: crew cut: tight sides, a short brushed-up top that is almost flat."""
    def th(phi, t):
        return G.lerp(0.0050, 0.0210, float(ss(0.10, 0.42, t)) * G.lerp(1.0, 0.70, float(ss(100, 180, abs(phi)))))
    def sh(p, phi, t):
        q = p.copy(); f = float(1 - ss(25, 66, abs(phi)))
        if t < 0.35:
            q[2] += 0.006 * f; q[1] += 0.012 * f * (1 - t / 0.35 * 0.4)
        lim = 1.8070 + 0.10 * (q[2] + 0.01)
        q[1] = lim + 0.25 * (q[1] - lim) if q[1] > lim else q[1]
        return q
    cap(m, th, shape=sh, lip=0.9)
    for i, x in enumerate((-0.0470, -0.0240, 0.0, 0.0240, 0.0470)):     # the brushed-up front edge, broad blunt tufts
        z = 0.0830 - abs(x) * 0.45
        bar(m, [np.array([x * 0.98, 1.7440, z - 0.012]), np.array([x, 1.7700, z + 0.007]), np.array([x * 1.04, 1.7950 - abs(x) * 0.10, z + 0.004]), np.array([x * 1.06 + 0.004 * (1 if i % 2 else -1), 1.8110 - abs(x) * 0.22, z - 0.016])], [0.0140, 0.0155, 0.0130, 0], 0.62, up=[0, 0.1, 1])


def h_mohawk(m):
    """3: shaved sides and a crest of broad tufts from the forehead to the nape."""
    cap(m, lambda phi, t: G.lerp(0.0040, 0.0044, float(ss(0.0, 0.22, t))), lip=0.5, tuck=0.003, bare=True)
    for i, (el, h, w) in enumerate(((30, 0.040, 0.0230), (47, 0.050, 0.0260), (66, 0.054, 0.0280), (86, 0.052, 0.0280), (106, 0.047, 0.0270), (127, 0.040, 0.0250), (148, 0.032, 0.0220), (168, 0.022, 0.0180))):
        a = math.radians(el); d = np.array([0, math.sin(a), math.cos(a)]); s0 = surf([d])[0]
        tan = np.array([0, math.cos(a), -math.sin(a)]); up = G.unit(d + tan * 0.42)
        # flat side to side, broad front to back: up of the bar = +x
        bar(m, [s0 - d * 0.004, s0 + d * 0.006 + up * h * 0.38, s0 + up * h * 0.78 + tan * 0.004, s0 + up * h * 1.12 + tan * 0.014], [w * 0.92, w, w * 0.66, 0], 0.62 if i < 6 else 0.75, up=[1.0, 0, 0], sides=4)


def h_spiky(m):
    """4: short sides, thick spikes that stand up and lean out from the crown."""
    cap(m, lambda phi, t: G.lerp(0.0065, 0.0150, float(ss(0.05, 0.5, t))), lip=0.8, ts=(0.0, 0.26, 0.55, 0.80))
    S1 = [(-30, 31, 0.036, 0.8), (-6, 35, 0.043, 0.9), (20, 32, 0.040, 0.8), (46, 34, 0.034, 0.6), (-56, 38, 0.034, 0.6), (-34, 58, 0.046, 0.35), (12, 60, 0.050, 0.35), (62, 56, 0.042, 0.35),
          (-92, 46, 0.032, 0.5), (92, 42, 0.030, 0.5), (-100, 72, 0.044, 0.2), (110, 74, 0.044, 0.2), (-138, 48, 0.032, 0.5), (138, 46, 0.032, 0.5), (180, 58, 0.038, 0.4)]
    for i, (phi, el, h, out) in enumerate(S1):
        d = vec(phi, el); s0 = surf([d])[0]
        up = G.unit(d * (0.55 + out) + np.array([0, 0.75, 0.0]))
        side = np.cross(up, [0, 0, 1.0]) * 0.007 * (1 if i % 2 else -1)
        bar(m, [s0 - d * 0.003, s0 + d * 0.010 + up * h * 0.34, s0 + d * 0.008 + up * h + side], [0.0255, 0.0195, 0], 0.78, sides=4)


def h_bowl(m):
    """5: bowl cut: one smooth helmet of hair with a straight edge just over the eyebrows and over the ears."""
    edge = [7, 7, 5, -4, -21, level(92, 1.6520), level(114, 1.6200), level(144, 1.5990), level(180, 1.5960)]   # over the ears, then level all the way round the back
    def th(phi, t):
        return G.lerp(0.0150, 0.0225, float(ss(0.0, 0.45, t))) + 0.004 * float(ss(60, 100, abs(phi))) * (1 - t)
    def sh(p, phi, t):
        q = p.copy(); i = PHI.index(abs(phi))
        if t < 0.3:
            q += (0.0030 * (1 - t / 0.3)) * np.array([math.sin(math.radians(phi)), 0, math.cos(math.radians(phi))]) + np.array([0, 0.0030 * (1 if i % 2 else -1) * (1 - t / 0.3), 0])
        return q
    cap(m, th, edge=edge, shape=sh, lip=0.94, tuck=0.002, line=0.55)
    # three broad locks give the fringe some thickness
    for a0, a1, w in ((-44, -26, 0.0190), (-16, 4, 0.0210), (24, 36, 0.0200)):
        bar(m, [rim(a0 * 0.5, 62, 0.0185), rim(G.lerp(a0, a1, 0.4), 40, 0.0265), rim(G.lerp(a0, a1, 0.75), 22, 0.0245), rim(a1, 5, 0.0165)], [w * 0.5, w, w, w * 0.8], 0.30, tip=False)


def tie(m, c, d, r, h=0.010):
    d = G.unit(d); x = G.unit(np.cross(d, [1.0, 0.0, 0.0])); y = np.cross(d, x); rows = []
    for s, k in ((-h, 0.86), (0.0, 1.08), (h, 0.86)):
        rows.append([m.add(same(np.asarray(c) + d * s + (x * math.cos(a) + y * math.sin(a)) * r * k), W) for a in (2 * math.pi * i / 8 for i in range(8))])
    m.line.update({v: 0.2 for q in rows for v in q})                   # it lies on hair all round
    for k in range(2):
        m.strip(rows[k], [G.uvr('tie', i / 8, k / 2) for i in range(9)], rows[k + 1], [G.uvr('tie', i / 8, (k + 1) / 2) for i in range(9)], wrap=True)


def pulled(m, top=0.0105):
    """Hair combed tight to the back: base of the ponytail and the bun."""
    cap(m, lambda phi, t: G.lerp(0.0070, top, float(ss(0.0, 0.4, t))), lip=0.7)
    for sx in (1, -1):
        bar(m, [np.array([sx * 0.073, 1.694, 0.016]), np.array([sx * 0.0750, 1.676, 0.018]), np.array([sx * 0.0715, 1.652, 0.021])], [0.009, 0.007, 0], 0.35, up=[sx, 0, 0])


def h_pony(m):
    """6: ponytail."""
    pulled(m)
    # the knot points back and a little down, so that the tie sits on top of the tail and is seen from behind too
    r = np.array([0, 1.7470, -0.1010])
    tie(m, r + np.array([0, -0.0050, -0.0225]), [0, -0.62, -1.0], 0.0230, 0.0095)
    up = lambda k: np.array([0, 1.0, -0.5]) if k < 2 else np.array([0, 0.25, -1.0])
    p = [r, r + np.array([0, -0.0160, -0.0400]), r + np.array([0, -0.0470, -0.0590]), r + np.array([0.0015, -0.1000, -0.0600]), r + np.array([0.0030, -0.1500, -0.0470]), r + np.array([0.0090, -0.2020, -0.0300])]
    bar(m, p, [0.0150, 0.0170, 0.0300, 0.0310, 0.0225, 0], 0.80, up=up, sides=7, v0=0.02, line=0.4)
    #  one lock comes loose at the side: the end of the tail is not a single leaf
    q = [r + np.array([-0.0110, -0.0560, -0.0640]), r + np.array([-0.0190, -0.1080, -0.0660]), r + np.array([-0.0170, -0.1500, -0.0520]), r + np.array([-0.0190, -0.1830, -0.0400])]
    bar(m, q, [0.0110, 0.0150, 0.0120, 0], 0.80, up=up, sides=4, v0=0.2, line=0.4)


def h_bun(m):
    """7: hair gathered into a bun high at the back."""
    pulled(m)
    c = np.array([0, 1.8010, -0.0640])
    tie(m, c + np.array([0, -0.0220, 0.0140]), [0, 1.0, -0.62], 0.0240, 0.009)
    ball(m, c + np.array([0, 0.0090, -0.0060]), 0.0370, seg=9, rings=5, region='lock', squash=(1.06, 0.92, 1.06), axis=(0, 1.0, -0.62))


def h_long(m):
    """8: long hair with a middle parting, tucked behind the cheeks, one shell from the crown to the collar."""
    edge = [28, 25, 16, -4, -24, -20, -30, -50, -55]
    def th(phi, t):
        part = math.exp(-(phi / 13.0) ** 2) * float(ss(0.0, 0.35, t)) * 0.010 if abs(phi) < 60 else 0.0
        return G.lerp(0.0110 if abs(phi) < 58 else 0.0170, 0.0205, float(ss(0.0, 0.5, t))) - part
    def sh(p, phi, t):
        q = p.copy(); q[2] += 0.004 * float(1 - ss(20, 60, abs(phi))) * (1 - t); return q
    rows, _ = cap(m, th, edge=edge, shape=sh, lip=0.95)
    # the curtain hangs from inside the shell: temple -> behind -> temple
    A = [60, 78, 98, 120, 148, 180]; A = A + [-a for a in A[-2::-1]]; n = len(A)
    H = [(1.7100, 0.0880, 0.1130), (1.6500, 0.0965, 0.1220), (1.5850, 0.0945, 0.1130), (1.5080, 0.0800, 0.0940)]
    def pt(k, i, inset=0.0, dy=0.0):
        y, rx, rz = H[k]; a = math.radians(A[i]); odd = i % 2
        rx = rx - inset; rz = rz - inset; wob = (0.0030 + 0.0010 * k) * (1 if odd else -1) if k else 0.0
        x = math.sin(a) * (rx + wob); z = -0.0140 + math.cos(a) * (rz + wob)
        e = min(i, n - 1 - i)
        if e < 2:
            z = min(z, (0.0300, 0.0200, 0.0120, 0.0080)[k] - 0.020 * e)
        return np.array([x, y + dy + ((0.014 if odd else 0.0) + (0.020 if e == 0 else 0.0) if k == 3 else 0.0), z])
    uv = lambda i, v: G.uvr('lock', i / (n - 1), v)
    out = [[m.add(same(pt(k, i)), W) for i in range(n)] for k in range(4)]
    inn = [[m.add(same(pt(k, i, 0.0200, 0.010 if k == 3 else 0.0)), W) for i in range(n)] for k in (1, 3)]
    m.line.update({v: 0.4 for v in out[3]}); m.line.update({v: 0.0 for q in inn for v in q}); m.line.update({q[e]: 0.4 for q in out for e in (0, n - 1)})   # where the ends touch the collar the line broke into spikes
    vs = (0.05, 0.35, 0.65, 0.98)
    for k in range(3):
        m.strip(out[k], [uv(i, vs[k]) for i in range(n)], out[k + 1], [uv(i, vs[k + 1]) for i in range(n)])
    m.strip(out[3], [uv(i, vs[3]) for i in range(n)], inn[1], [uv(i, 0.90) for i in range(n)]); m.strip(inn[1], [uv(i, 0.90) for i in range(n)], inn[0], [uv(i, 0.35) for i in range(n)])
    for e in (0, n - 1):                                               # close the two front edges
        o = [(out[k][e], uv(e, vs[k])) for k in range(4)]; a0 = (inn[0][e], uv(e, 0.35)); a1 = (inn[1][e], uv(e, 0.90))
        for f in ([o[0], a0, o[1]], [o[1], a0, o[2]], [o[2], a0, a1], [o[2], a1, o[3]]):
            m.face(*(f[::-1] if e == 0 else f))


def h_curls(m):
    """9: round curls: an even ball of hair with a bumpy outline."""
    cols = 20; ts = (0.0, 0.13, 0.27, 0.42, 0.58, 0.76); rows = []; uvs = []
    e_at = lambda a: float(np.interp(a, PHI, [27, 26, 20, 4, -20, -10, -22, -46, -52]))
    def row(t, off, v, shift):
        ids = []
        for i in range(cols):
            phi = ((i + shift) / cols * 360 + 180) % 360 - 180
            d = vec(phi, G.lerp(e_at(abs(phi)), 90, t)); q = surf([d])[0] + d * off(phi, i)
            ids.append(m.add(same(q), W))
        rows.append(ids); uvs.append([G.uvr('hair', 0.02 + 0.96 * ((i * 2 / cols) % 1.0 if i < cols else 1.0), v) for i in range(cols + 1)])
    row(0.0, lambda p, i: -0.0045, 1.0, 0); row(0.015, lambda p, i: 0.0170, 0.95, 0)
    for k, t in enumerate(ts[1:]):
        base = (0.0370, 0.0470, 0.0500, 0.0500, 0.0480)[k]
        row(t, lambda p, i, base=base, k=k: base + 0.0062 * (1 if (i + k) % 2 else -1), 0.88 * (1 - t) + 0.02, 0)
    for a in range(len(rows) - 1):
        m.strip(rows[a], uvs[a], rows[a + 1], uvs[a + 1], wrap=True)
    m.fan(rows[-1], uvs[-1], m.add(same(surf([[0, 1, 0]])[0] + np.array([0, 0.0500, 0])), W), G.uvr('hair', 0.5, 0.0))


def h_braids(m):
    """10: braided rows from the forehead to the nape, their ends hanging behind."""
    cap(m, lambda phi, t: G.lerp(0.0038, 0.0040, float(ss(0.0, 0.28, t))), lip=0.5, ts=(0.0, 0.30, 0.62), tuck=0.003, bare=True)
    for i, x in enumerate((-0.0640, -0.0430, -0.0215, 0.0, 0.0215, 0.0430, 0.0640)):
        k = abs(x) / 0.0640; a0 = G.lerp(29, 26, k); a1 = G.lerp(205, 196, k); pts = []; wd = []
        N = 6
        for j in range(N):
            a = math.radians(G.lerp(a0, a1, j / (N - 1)))
            c = np.array([x * (0.62 + 0.38 * math.sin(math.pi * min(1, (j + 0.6) / (N - 0.4)))), 1.7000, -0.0120]); d = np.array([x * 2.0, math.sin(a), math.cos(a)]); d = G.unit(d)
            q = S.shoot(S.head, [c + d * 0.3], [-d])[0]
            pts.append(q + d * 0.0045); wd.append(0.0088 + 0.0014 * (j % 2))
        dn = np.array([x * 0.10, -1.0, -0.10])
        q = pts[-1]; pts += [q + dn * 0.030 + np.array([0, 0, -0.008]), q + dn * (0.062 + 0.010 * (i % 2)) + np.array([0, 0, -0.006])]; wd += [0.0098, 0.0]
        bar(m, pts, wd, 0.80, up=lambda j, p=pts: (p[j] - O) if j < N else np.array([0, 0.0, -1.0]), sides=3, line=0.22)       # row beside row: a full line would paint the head in the colour of the team


def h_under(m):
    """11: undercut: shaved sides, long top combed back over a lifted front."""
    cap(m, lambda phi, t: G.lerp(0.0040, 0.0044, float(ss(0.0, 0.22, t))), lip=0.5, tuck=0.003, bare=True)
    #  five long locks side by side from the forehead over the crown
    for x, w, h in ((-0.047, 0.0190, 0.000), (-0.0245, 0.0205, 0.006), (0.0, 0.0215, 0.009), (0.0245, 0.0205, 0.006), (0.047, 0.0190, 0.000)):
        z = -abs(x) * 0.34
        p = [np.array([x * 0.96, 1.7420 - abs(x) * 0.08, 0.0740 + z * 1.1]), np.array([x, 1.7780 + h * 0.8 - abs(x) * 0.12, 0.0880 + z]), np.array([x * 1.03, 1.8060 + h - abs(x) * 0.30, 0.0520 + z * 0.4]), np.array([x * 1.04, 1.8080 + h * 0.6 - abs(x) * 0.36, -0.0080]),
             np.array([x * 1.00, 1.7880 - abs(x) * 0.36, -0.0720]), np.array([x * 0.80, 1.7360 - abs(x) * 0.10, -0.1180 + abs(x) * 0.3])]
        bar(m, p, [w * 0.70, w * 0.98, w * 1.08, w * 1.05, w * 0.86, 0], 0.72, up=lambda k, x=x: np.array([x * 5, 0.9, 0.9]) if k < 2 else np.array([x * 5, 1.0, -0.2 * k + 0.3]), sides=5, line=0.4)


HAIR = [h_short, h_shaved, h_crew, h_mohawk, h_spiky, h_bowl, h_pony, h_bun, h_long, h_curls, h_braids, h_under]
HAIR_KEYS = ['short', 'shaved', 'crew', 'mohawk', 'spiky', 'bowl', 'pony', 'bun', 'long', 'curls', 'braids', 'under']


# ---------------------------------------------------------------- beards and headband
def beard_short(head):
    """1: a short beard: the low part of the head grid, lifted 4 mm, its rim tucked back into the skin. Follows the build."""
    m = G.Mesh('beard_1'); names = [r[0] for r in G.HEAD_ROWS]; ncol = 16
    cols = [0, 1, 2, 3, 4, 5, 6, 7, 8, -7, -6, -5, -4, -3, -2, -1]
    P = np.array(head.pos); N = head.normals(); made = {}
    # height above the skin at (row, |column|); a missing pair is not covered; 0 = rim
    H = {'j0': (3, 3, 3, 2.4, 1.6, 0.6, -0.6), 'j1': (5.5, 5.2, 4.6, 4, 3.4, 2.8, 0.2), 'm0': (0.4, 0.8, 3.2, 3.8, 3.4, 2.8, 0.8), 'm1': (None, None, 0.4, 3.0, 2.6, 2.4, 1.2), 'm2': (3.0, 3.0, 2.6, 1.6, 0.2, 1.6, 1.2), 'b0': (0.0, 0.0, 0.0, -0.4, None, 0.2, 1.0), 'b1': (None, None, None, None, None, None, 0.2)}
    def vid(rn, c):
        k = abs(c); h = H.get(rn)
        if h is None or k > 6 or h[k] is None:
            return None
        if (rn, c) not in made:
            i = names.index(rn) * ncol + cols.index(c); up = h[k] * 0.001 if h[k] > 0 else -0.0012
            made[rn, c] = m.add([P[i, b] + N[i, b] * up for b in range(3)], W); m.line[made[rn, c]] = 0.5 if rn == 'j1' and k >= 5 else 0.15 if rn in ('j0', 'j1') and k < 3 else 0.0
        return made[rn, c]
    seq = [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6]; rn = ['j0', 'j1', 'm0', 'm1', 'm2', 'b0', 'b1']
    uv = lambda r, c: G.uvr('beard', 0.5 + c / 12.5, 1 - r / 6)
    for r in range(len(rn) - 1):
        for i in range(12):
            q = [(vid(rn[r], seq[i]), uv(r, seq[i])), (vid(rn[r], seq[i + 1]), uv(r, seq[i + 1])), (vid(rn[r + 1], seq[i + 1]), uv(r + 1, seq[i + 1])), (vid(rn[r + 1], seq[i]), uv(r + 1, seq[i]))]
            q = [x for x in q if x[0] is not None]
            if len(q) >= 3:
                m.face(*q)
    f = m.faces[0]; a, b, c = (np.array(m.pos[f[i][0]][0]) for i in range(3))
    if np.cross(b - a, c - a) @ (a - O) < 0:                          # an open shell: turn it by its place on the head
        m.faces = [g[::-1] for g in m.faces]
    return m


def moustache(head):
    """2: a moustache: two tapered wings over the upper lip."""
    m = G.Mesh('beard_2')
    for sx in (1, -1):
        pts = [(0.0, 1.5985, 0.1010), (0.0110, 1.5985, 0.1005), (0.0215, 1.5950, 0.0935), (0.0330, 1.5905, 0.0810)]
        bar(m, [np.array([sx * p[0], p[1], p[2]]) for p in pts], [0.0042, 0.0058, 0.0050, 0], 0.62, up=[sx * 0.35, 0.1, 1.0], sides=6, region='beard', v0=0.2, v1=0.95, root_cap=True)
    for i in range(len(m.pos)):                                        # flat, painted: no lit edges, no outline
        m.line[i] = 0.0; m.lean[i] = (G.unit([0.55 * math.copysign(1, m.pos[i][0][0]), 0.05, 1.0]), 0.8)
    return m


def headband(_=None):
    """Sports band round the forehead, above the ears."""
    m = G.Mesh('headband'); n = 18; rows = []
    for dy, off in ((-0.0115, -0.002), (-0.0095, 0.0068), (0.0095, 0.0068), (0.0115, -0.002)):
        ids = []
        for i in range(n):
            a = 2 * math.pi * i / n; d = np.array([math.sin(a), 0, math.cos(a)])
            y = 1.7190 + 0.0060 * math.cos(a) + dy
            q = S.shoot(S.head, [np.array([0, y, -0.012]) + d * 0.3], [-d])[0]
            ids.append(m.add(same(q + d * off), W))
        rows.append(ids)
    for k in range(3):
        m.strip(rows[k], [G.uvr('headband', i / n, (1.0, 0.85, 0.15, 0.0)[k], 1.0) for i in range(n + 1)], rows[k + 1], [G.uvr('headband', i / n, (1.0, 0.85, 0.15, 0.0)[k + 1], 1.0) for i in range(n + 1)], wrap=True)
    return m


def clear_skin(m, head, gap=0.0018, rounds=14, under=None):
    """Push shell points out until no bit of the low-poly head stands closer than `gap` to the outside of the hair above it.
    under = points of something worn below the hair (the headband behind the temples)."""
    P = np.array(m.pos); H = np.array(head.pos)[:, 0]
    probe = []
    for t in head.tris():
        a, b, c = (H[v[0]] for v in t)
        if min(a[1], b[1], c[1]) > 1.62:
            probe += [a, b, c, (a + b) / 2, (b + c) / 2, (c + a) / 2, (a + b + c) / 3]
    if under is not None:
        probe += list(under)
    probe = np.unique(np.round(np.array(probe), 6), axis=0); d = probe - O; r = np.linalg.norm(d, axis=1); d /= r[:, None]
    T = np.array([[v[0] for v in t] for t in m.tris()]); fixed = np.array([k in m.edge for k in range(len(P))]); worst = 0.0
    for _ in range(rounds):
        A = P[T[:, 0], 0] - O; e1 = P[T[:, 1], 0] - O - A; e2 = P[T[:, 2], 0] - O - A
        h = np.cross(d[:, None, :], e2[None]); det = (e1[None] * h).sum(2); ok = np.abs(det) > 1e-14; f = np.where(ok, 1 / np.where(ok, det, 1), 0)
        u = f * (-A[None] * h).sum(2); q = np.cross(-A, e1); v = f * (d @ q.T); t = f * (e2 * q).sum(1)[None]
        hit = ok & (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (t > 0.02)
        t = np.where(hit, t, -1.0); who = t.argmax(1); far = t.max(1); push = np.zeros(len(P)); worst = 0.0
        for i in np.where(far > 0)[0]:
            lack = r[i] + gap - far[i]
            if 0 < lack < 0.012:
                k = who[i]; w = np.array([1 - u[i, k] - v[i, k], u[i, k], v[i, k]]); free = ~fixed[T[k]]
                if not free.any():
                    continue
                w = np.where(free, w, 0); s = float(w @ w)
                if s < 0.02:
                    continue
                worst = max(worst, lack); np.maximum.at(push, T[k], lack * w / s)
        push = np.minimum(push, 0.006)
        if worst < 2e-5:
            break
        for k in np.where((push > 0) & ~fixed)[0]:
            P[k] += G.unit(P[k, 0] - O) * push[k]
    m.pos = [p for p in P]; m.clear = round(worst * 1000, 3)
    return m


def loosen(band, caps, gap=0.0012, rounds=12):
    """Widen the outer face of the headband until no cropped hair pokes through it."""
    P = np.array(band.pos); outer = [i for i in range(len(P)) if len(P) // 4 <= i < 3 * len(P) // 4]; low = P[outer, 0, 1].min() - 0.002; high = P[outer, 0, 1].max() + 0.002
    probe = []
    for m in caps:
        H = np.array(m.pos)[:, 0]
        for t in m.tris():
            q = H[[v[0] for v in t]]
            if q[:, 1].max() > low and q[:, 1].min() < high:
                probe += [w @ q for w in ((1, 0, 0), (0, 1, 0), (0, 0, 1), (.5, .5, 0), (0, .5, .5), (.5, 0, .5), (.75, .25, 0), (.25, .75, 0), (0, .75, .25), (0, .25, .75), (.75, 0, .25), (.25, 0, .75), (1 / 3, 1 / 3, 1 / 3))]
    probe = np.array(probe); probe = probe[(probe[:, 1] > low) & (probe[:, 1] < high) & (probe[:, 2] < 0.045)]
    T = [t for t in ([v[0] for v in f] for f in band.tris()) if all(v in outer for v in t)]; worst = 0.0
    for _ in range(rounds):
        worst = 0.0; push = np.zeros(len(P))
        for q in probe:
            d = np.array([q[0], 0, q[2] + 0.012]); r = np.linalg.norm(d); d /= r; o = np.array([0, q[1], -0.012])
            for t in T:
                a, b, c = P[t, 0]; e1 = b - a; e2 = c - a; h = np.cross(d, e2); det = e1 @ h
                if abs(det) < 1e-12:
                    continue
                f = 1 / det; g = o - a; u = f * (g @ h); k = np.cross(g, e1); v = f * (d @ k); far = f * (e2 @ k)
                if u < 0 or v < 0 or u + v > 1 or far < 0.02:
                    continue
                lack = r + gap - far
                if 0 < lack < 0.012:
                    worst = max(worst, lack); w = np.array([1 - u - v, u, v]); np.maximum.at(push, t, lack * w / (w @ w))
                break
        if worst < 2e-5:
            break
        for i in np.where(push > 0)[0]:
            d = np.array([P[i, 0, 0], 0, P[i, 0, 2] + 0.012]); P[i] += d / np.linalg.norm(d) * push[i]
    band.pos = [p for p in P]; band.clear = round(worst * 1000, 3)
    return band


def hair_parts(head):
    def piece(i, under=None):
        m = G.Mesh('hair_%02d' % i); HAIR[i](m); m.edge = set(range(16 if i != 9 else 20))
        return clear_skin(orient(m), head, under=under)
    # the shaved cap sets the width of the headband; then every fuller cut is laid over that band behind the temples
    band = loosen(orient(headband()), [piece(1)]); B = np.array(band.pos)[:, 0]
    tied = [q for t in band.tris() for q in (lambda a, b, c: (a, b, c, (a + b) / 2, (b + c) / 2, (c + a) / 2, (a + b + c) / 3))(*(B[v[0]] for v in t)) if q[2] < 0.012]
    out = {}
    for i in range(len(HAIR)):                                         # 1, 3, 10, 11: cropped sides, the band is worn on the outside
        m = piece(i, None if i in (1, 3, 10, 11) else tied); out[m.name] = m
    for m in (beard_short(head), orient(moustache(head)), band):
        out[m.name] = m
    return out
