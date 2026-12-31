#!/usr/bin/env python3
"""crowd_figures.py - the spectators: our ordinary player's body (tools/blender/generic_player*.py) in civil clothes, posed, lit softly and
rendered (Cycles, CPU, free) into one atlas for src/gfx/stage/crowd.js.

    node tools/crowd/face_tex.cjs <work>/tex                                   # painted faces, hair, cloth (once)
    /opt/hk-venv/bin/python tools/crowd/crowd_figures.py <work> [--only body:3:11 | head:5] [--preview]
      -> <work>/cells/*.npy, then the atlas: assets/tex/crowd/fans.webp + src/gfx/stage/crowdatlas.js

A fan is two pictures: a body (7 bodies x 21 frames of movement, without a head) and a head (26 heads x 4: front, three-quarter, shouting,
looking down). Bodies share one skeleton, so one head place per frame fits all of them. The atlas holds no colours: every texel says how much
of it is skin / shirt / trim (scarf, hat, sleeves) / dark (hair, trousers), each times the painted light:
  R skin  G shirt  B trim  A dark      R+G+B+A = LIFT + (1 - LIFT) * light^(1/GAMMA) inside a figure, 0 outside
so crowd.js gives each person their own skin, hair, shirt, scarf and trousers, and linear filtering and mip maps stay right.
The file is one grey picture with the four planes side by side (2 x 2): lossy webp keeps grey sharp, colour it would smear.
GAME coordinates: +X = the person's left, +Y up, +Z front, metres. Origin of a figure = the floor under the middle of the seat (seat top 0.45).
"""
import json
import math
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'blender'))
import generic_player_mesh as G  # noqa: E402
import generic_player_hair as Q  # noqa: E402

EL = math.radians(17.0)          # the one viewing height: match views see the stands from 10 to 35 degrees, celebrations from 0 to 25
YAW_BODY = 16.0                  # a body is seen from here (and mirrored)
DENS = 108.0                     # atlas pixels per metre
SS = 2                           # supersampling
LIFT, GAMMA = 0.35, 1.8
HEAD_K = 1.17                    # heads a little large: the crowd is read by its faces (the heroes are drawn like that too)
SKIN, TOP, TRIM, DARK = 0, 1, 2, 3
SEAT = 0.45
J = G.J
BI = G.BONE_INDEX
NB = len(G.BONES)


# ------------------------------------------------------------------ small maths
def rot(axis, deg):
    a = math.radians(deg); c, s = math.cos(a), math.sin(a)
    return np.array({'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]], 'z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[axis], float)


def between(a, b):
    """smallest rotation that turns direction a into direction b"""
    a = G.unit(a); b = G.unit(b); v = np.cross(a, b); c = float(a @ b)
    if c < -0.9999:
        return rot('z', 180)
    k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + k + k @ k / (1 + c)


def V(*a):
    return np.array(a, float)


# ------------------------------------------------------------------ pieces of a figure
class Piece:
    """P (n,3) rest place, W (n,bones), T tris, UV (t,3,2) atlas pixels or None, ch channel per tri, sh own shade per tri"""

    def __init__(self, P, W, T, ch, UV=None, sh=1.0):
        self.P = np.asarray(P, float); self.W = np.asarray(W, float); self.T = np.asarray(T, int)
        self.UV = UV; self.ch = np.full(len(self.T), ch) if np.isscalar(ch) else np.asarray(ch)
        self.sh = np.full(len(self.T), sh, float) if np.isscalar(sh) else np.asarray(sh, float)

    def normals(self, P=None):
        P = self.P if P is None else P
        fn = np.cross(P[self.T[:, 1]] - P[self.T[:, 0]], P[self.T[:, 2]] - P[self.T[:, 0]]); N = np.zeros_like(P)
        for i in range(3):
            np.add.at(N, self.T[:, i], fn)
        return N / (np.linalg.norm(N, axis=1)[:, None] + 1e-12)

    def finer(self):
        """every triangle into four, corners rounded a little towards the smooth surface"""
        E = {}; P = list(self.P); W = list(self.W); T = []; UV = []; ch = []; sh = []; N = self.normals(); use = {}
        for t in self.T:
            for i in range(3):
                k = (min(t[i], t[i - 1]), max(t[i], t[i - 1])); use[k] = use.get(k, 0) + 1

        def mid(a, b):
            k = (min(a, b), max(a, b))
            if k not in E:
                e = self.P[b] - self.P[a]; m = (self.P[a] + self.P[b]) / 2
                m = m + (N[a] * (e @ N[a]) - N[b] * (e @ N[b])) * (0.125 if use[k] == 2 else 0)          # an open edge stays as it is
                E[k] = len(P); P.append(m); W.append((self.W[a] + self.W[b]) / 2)
            return E[k]
        for i, (a, b, c) in enumerate(self.T):
            ab, bc, ca = mid(a, b), mid(b, c), mid(c, a)
            T += [(a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca)]; ch += [self.ch[i]] * 4; sh += [self.sh[i]] * 4
            if self.UV is not None:
                u = self.UV[i]; m0, m1, m2 = (u[0] + u[1]) / 2, (u[1] + u[2]) / 2, (u[2] + u[0]) / 2
                UV += [(u[0], m0, m2), (m0, u[1], m1), (m2, m1, u[2]), (m0, m1, m2)]
        return Piece(P, W, T, np.array(ch), np.array(UV) if self.UV is not None else None, np.array(sh))


def wmat(ws):
    W = np.zeros((len(ws), NB))
    for i, w in enumerate(ws):
        for k, v in w.items():
            W[i, BI[k]] = v
    return W


REGION_CH = {'shirt_front': TOP, 'shirt_back': TOP, 'sleeve': TOP, 'collar': TRIM, 'lining': TOP, 'shorts': DARK, 'sock': DARK, 'boot': DARK, 'sole': DARK, 'hair': DARK, 'lock': DARK,
             'beard': DARK, 'headband': TRIM, 'tie': TRIM}


def region(uv):
    for k, (x, y, w, h) in G.R.items():
        if x <= uv[0] <= x + w and y <= uv[1] <= y + h:
            return k
    return 'spare'


def from_mesh(m, b=0.0, ch=None, keep=None):
    """a mesh of the ordinary player at build b (-1 slim .. 1 big)"""
    P3 = np.array(m.pos); P = P3[:, 0] + (P3[:, 2] - P3[:, 0]) * max(b, 0) + (P3[:, 1] - P3[:, 0]) * max(-b, 0)
    T = m.tris(); tri = np.array([[c[0] for c in t] for t in T]); uv = np.array([[c[1] for c in t] for t in T], float)
    c = np.array([REGION_CH.get(region(u.mean(0)), SKIN) for u in uv]) if ch is None else np.full(len(tri), ch)
    pc = Piece(P, wmat(m.w), tri, c, uv)
    if keep is not None:
        ok = np.array([keep(P[t].mean(0)) for t in tri]); pc = Piece(P, pc.W, tri[ok], c[ok], uv[ok])
    return pc


def swell(p, d, only=None):
    N = p.normals(); k = np.full(len(p.P), d) if not callable(d) else np.array([d(q) for q in p.P])
    return Piece(p.P + N * k[:, None], p.W, p.T, p.ch, p.UV, p.sh)


def grid(rows, ws, ch, closed=True, uvflip=False, sh=1.0, caps=False):
    """rows of points (k, n, 3) with weights per point -> tris"""
    k, n = len(rows), len(rows[0]); P = np.array(rows, float).reshape(-1, 3); T = []
    for r in range(k - 1):
        for i in range(n if closed else n - 1):
            j = (i + 1) % n; a, b, c, d = r * n + i, r * n + j, (r + 1) * n + j, (r + 1) * n + i
            T += [(a, b, c), (a, c, d)]
    W = [w for row in ws for w in row]
    if caps:
        for r in (0, k - 1):
            P = np.vstack([P, P[r * n:(r + 1) * n].mean(0)]); W.append(ws[r][0]); c = len(P) - 1
            for i in range(n):
                q = (r * n + i, r * n + (i + 1) % n, c); T.append(q if r else q[::-1])
    p = Piece(P, wmat(W), T, ch, None, sh)
    C = P.mean(0); vol = sum(float(np.dot(P[a] - C, np.cross(P[b] - C, P[c] - C))) for a, b, c in p.T)
    if vol < 0:
        p.T = p.T[:, ::-1]
    return p


def ell(c, ax, ay, rx, ry, n, ph=0.0):
    return [c + ax * rx * math.cos(2 * math.pi * i / n + ph) + ay * ry * math.sin(2 * math.pi * i / n + ph) for i in range(n)]


# ------------------------------------------------------------------ clothes
def trousers(b, k=1.0):
    out = []
    for s in (1, -1):
        side = 'Left' if s > 0 else 'Right'; rows = []; ws = []
        for t, r in ((0.20, .078), (0.34, .088), (0.60, .089), (0.80, .080), (1.0, .074), (1.25, .070), (1.6, .067), (1.9, .066), (2.06, .068)):
            q = G.on_thigh(t) if t <= 1 else G.on_shin(t - 1); d = G.D_THIGH if t < 0.9 else G.D_KNEE if t < 1.1 else G.D_SHIN
            f, o = G.frame(d); g = k * (1 + 0.2 * max(b, 0) - 0.12 * max(-b, 0))
            rows.append([p * V(s, 1, 1) for p in ell(q, o, f, r * g, r * g * 1.06, 12)])
            w = G.leg_w(q) if t > 0.3 else {'LeftUpLeg': 0.75, 'Hips': 0.25}
            ws.append([{(side + kk[4:] if kk.startswith('Left') else kk): v for kk, v in w.items()}] * 12)
        out.append(grid(rows, ws, DARK))
    return out


def neck_ring(r, tube, y0, dz, ch, n=20, m=8, lump=0.0, z0=-0.005, sag=0.03, wide=1.0):
    """a ring of cloth round the neck: scarf, hood, stand-up collar"""
    rows = []; ws = []
    for i in range(n):
        a = 2 * math.pi * i / n; front = 0.5 + 0.5 * math.cos(a)
        c = V(math.sin(a) * r * wide, y0 - sag * front + 0.02 * (1 - front), z0 + math.cos(a) * r + dz * front); u = V(math.sin(a), 0, math.cos(a))
        k = 1 + lump * (math.sin(i * 2.4) * .5 + math.sin(i * 5.1 + 1) * .5)
        rows.append([c + u * tube * k * math.cos(2 * math.pi * j / m) + V(0, 1, 0) * tube * 1.15 * k * math.sin(2 * math.pi * j / m) for j in range(m)])
        ws.append([{'Spine': .75, 'neck': .25}] * m)
    rows.append(rows[0]); ws.append(ws[0])
    return grid(rows, ws, ch)


def front_z(P, x, y):
    """how far the clothes stand out at that place of the chest"""
    k = (np.abs(P[:, 0] - x) < .05) & (np.abs(P[:, 1] - y) < .05); return float(P[k, 2].max()) if k.any() else .12


def tails(ch, P, x0=0.062, length=0.42):
    """the two ends of a scarf hanging down the chest"""
    out = []
    for s, L in ((1, length), (-1, length * 0.80)):
        rows = []; ws = []
        for k in range(8):
            t = k / 7; y = 1.440 - L * t; x = s * (x0 + 0.014 * math.sin(t * 5 + s)); z = front_z(P, x, y) + .004
            w = 0.043 + 0.006 * t
            rows.append([V(x - w, y, z - .004), V(x - w * .3, y, z + .018), V(x + w * .4, y, z + .015), V(x + w, y, z - .006), V(x, y, z - .014)]); ws.append([G.spine_w(y)] * 5)
        out.append(grid(rows, ws, ch, caps=True))
        for k in range(5):                                                        # the fringe
            x1 = x + (k - 2) * .019; rows = [[V(x1 - .006, y - .004, z), V(x1 + .006, y - .004, z + .006), V(x1, y - .055 - .006 * (k % 2), z)]] ; out.append(Piece(rows[0], wmat([G.spine_w(y)] * 3), [(0, 2, 1), (0, 1, 2)], ch, None, .8))
    return out


def folds(p, amp=.0045, n=2):
    """soft creases of cloth: at the waist, from the armpits, across the back"""
    for _ in range(n):
        p = p.finer()

    def d(q):
        x, y, z = q; low = G.sstep(1.24, 1.02, y); up = G.sstep(1.20, 1.36, y) * G.sstep(.05, .16, abs(x))
        return amp * float(low * math.sin(46 * y + 16 * abs(x) + 3.0 * math.sin(11 * x + 5 * z)) + up * .9 * math.sin(40 * abs(x) - 34 * y + 2 * math.sin(20 * y)) + .30 * math.sin(23 * x + 31 * y + 9 * z))
    return swell(p, d)


def arm_t(q):
    q = V(abs(q[0]), q[1], q[2]); return float((q - J['LeftArm']) @ G.D_UARM)


def on_sleeve(q):
    return abs(q[0]) > .165 and arm_t(q) > .012


def torso(parts, b, ch=TOP, grow=.006, long=False):
    """the shirt; long = its short sleeves are cut off, a long one takes over"""
    p = from_mesh(parts['shirt'], b)
    if ch != TOP:
        p.ch[p.ch == TOP] = ch
    if long:
        ok = np.array([not (abs(p.P[t].mean(0)[0]) > .19 and arm_t(p.P[t].mean(0)) > .055) for t in p.T]); p = Piece(p.P, p.W, p.T[ok], p.ch[ok], p.UV[ok])
    return swell(p, grow)


def sleeves(b, ch, r=1.0, puff=0.0, crease=.004, cuff=None):
    """long sleeves from the shoulder to the wrist"""
    out = []; g = 1 + .27 * max(b, 0) - .15 * max(-b, 0); L = G.L_UARM + G.L_FARM; n = 26
    for s in (1, -1):
        rows = []; ws = []; side = 'Left' if s > 0 else 'Right'
        for k in range(n):
            t = .012 + (L - .020) * k / (n - 1); q = G.on_uarm(t) if t < G.L_UARM else G.on_farm(t - G.L_UARM); d = G.D_UARM if t < G.L_UARM - .02 else G.D_ELB if t < G.L_UARM + .02 else G.D_FARM
            f, o = G.frame(d); a = float(np.interp(t, (0, .07, .20, .28, .36, .46, .55), (.064, .069, .060, .057, .054, .043, .037))) * r * g
            q = q + V(.023 * max(b, 0) - .012 * max(-b, 0), 0, 0) * (1 - min(1, t / .2))
            bump = puff * (abs(math.sin(math.pi * t / .078)) ** .55 - .5) if puff else 0.0
            ring = []
            for i in range(14):
                an = 2 * math.pi * i / 14; e = crease * math.sin(t * 95 + 2.2 * math.sin(an * 2 + s) + s) * (.4 + .6 * math.exp(-((t - G.L_UARM) / .09) ** 2) + .5 * (t > L - .12)) + bump
                ring.append((q + o * (a + e) * math.cos(an) + f * (a * 1.04 + e) * math.sin(an)) * V(s, 1, 1))
            rows.append(ring); w = G.arm_w(q); w = {(side + kk[4:]): v for kk, v in w.items()}
            if t < .09:
                m = .55 + .45 * t / .09; w = {kk: v * m for kk, v in w.items()}; w[side + 'Shoulder'] = w.get(side + 'Shoulder', 0) + (1 - m) * .8; w['Spine'] = (1 - m) * .2
            ws.append([w] * 14)
        p = grid(rows, ws, ch)
        if puff:
            tt = np.array([arm_t(p.P[t].mean(0)) for t in p.T])
            p.sh = np.where(np.abs(np.sin(np.pi * np.array([.012 + (L - .020) * (t.min() // 14 + .5) / (n - 1) for t in p.T]) / .078)) < .30, .72, 1.0)
        if cuff is not None:
            p.ch[[t.min() // 14 >= n - 3 for t in p.T]] = cuff
        out.append(p)
    return out


def bodies(parts):
    """7 bodies -> list of pieces (rest pose, no head)"""
    neck = lambda b: from_mesh(parts['head'], b, SKIN, keep=lambda q: q[1] < 1.548 and abs(q[0]) < .075)
    hands = lambda b: from_mesh(parts['hands'], b, SKIN); arms = lambda b: from_mesh(parts['arms'], b, SKIN, keep=lambda q: arm_t(q) > .118)
    low = lambda b, k=1.0: trousers(b, k) + [swell(from_mesh(parts['shorts'], b, DARK, keep=lambda q: q[1] > .80), -.007), from_mesh(parts['boots'], b, DARK)]
    out = []

    # 0 the shirt of the team with a band across the chest, bare arms
    b = 0.05; sh = folds(torso(parts, b)); c = np.array([sh.P[t].mean(0) for t in sh.T]); sh.ch[(np.abs(c[:, 1] - 1.275) < .036) & (sh.ch == TOP) & ~np.array([on_sleeve(q) for q in c])] = TRIM
    out.append([neck(b), sh, arms(b), hands(b)] + low(b))
    # 1 a big man with a belly: sweater, scarf
    b = 0.95; sh = folds(torso(parts, b, grow=.012, long=True)); out.append([neck(b), sh] + sleeves(b, TOP, .98) + [hands(b), neck_ring(.085, .038, 1.487, .036, TRIM, lump=.10)] + tails(TRIM, sh.P) + low(b))
    # 2 a woman in a fitted shirt
    b = -1.0; sh = folds(torso(parts, b), .003); q = sh.P
    q[:, 0] *= 1 - .13 * np.exp(-((q[:, 1] - 1.13) / .07) ** 2) - .04 * (q[:, 1] > 1.3)
    for s in (1, -1):
        q[:, 2] += .036 * np.exp(-(((q[:, 0] - s * .065) / .055) ** 2 + ((q[:, 1] - 1.305) / .055) ** 2)) * (q[:, 2] > 0)
    out.append([neck(b), sh, arms(b), hands(b)] + low(b, .92))
    # 3 a padded winter jacket with a scarf
    b = 0.35; quilt = lambda y: abs(math.sin((y - .93) * math.pi / .082)); body = torso(parts, b, long=True).finer().finer(); body = swell(body, lambda q: (.020 + .022 * quilt(q[1]) ** .6) * (1.0 if q[1] < 1.40 else .6))
    body.sh = np.array([.70 if quilt(body.P[t][:, 1].mean()) < .24 else 1.0 for t in body.T]); zipper = [[V(x, y, front_z(body.P, 0, y) + .002) for x in (-.008, .008)] for y in np.linspace(.94, 1.42, 9)]
    out.append([neck(b), body, grid(zipper, [[G.spine_w(r[0][1])] * 2 for r in zipper], DARK, closed=False)] + sleeves(b, TOP, 1.16, puff=.016, crease=.002) + [hands(b), neck_ring(.092, .046, 1.492, .040, TRIM, lump=.14)] + low(b))
    # 4 a hooded sweater
    b = 0.15; hood = neck_ring(.104, .050, 1.478, .020, TOP, lump=.06, sag=.058, z0=-.030)
    hood.P[:, 2] -= .030 * (hood.P[:, 2] < -.05); hood.P[:, 1] -= .012 * (hood.P[:, 2] < -.05); sh = folds(torso(parts, b, grow=.017, long=True), .006)
    rows = [[V(x, y, front_z(sh.P, x, y) + .008) for x in (-.13, -.06, 0, .06, .13)] for y in (1.00, 1.06, 1.12, 1.17)]; rows[0][0][0] = -.15; rows[0][-1][0] = .15; rows[-1][0][0] = -.09; rows[-1][-1][0] = .09
    pocket = grid(rows, [[G.spine_w(r[0][1])] * 5 for r in rows], TOP, closed=False, sh=1.12)
    cords = [grid([[V(s * .034 + dx, 1.41 - .17 * t, front_z(sh.P, s * .034, 1.41 - .17 * t) + .006) for dx in (-.008, .008)] for t in (0, .33, .66, 1)], [[G.spine_w(1.36)] * 2] * 4, TRIM, closed=False) for s in (1, -1)]
    out.append([neck(b), sh] + sleeves(b, TOP, 1.06, crease=.006) + [hands(b), hood, pocket] + cords + low(b))
    # 5 an open jacket over the shirt
    b = 0.25; under = folds(torso(parts, b, long=True)); shell = folds(torso(parts, b, TRIM, .026, long=True), .006); shell.ch[:] = TRIM
    ok = np.array([not (shell.P[t][:, 2].mean() > .03 and abs(shell.P[t][:, 0].mean()) < .056 + .05 * (1.45 - shell.P[t][:, 1].mean())) for t in shell.T]); shell = Piece(shell.P, shell.W, shell.T[ok], shell.ch[ok], shell.UV[ok])
    out.append([neck(b), under, shell] + sleeves(b, TRIM, 1.08, crease=.006) + [hands(b), neck_ring(.088, .021, 1.480, .020, TRIM, sag=.045)] + low(b))
    # 6 a slim fan: stripes and sleeves of the second colour
    b = -.50; sh = folds(torso(parts, b, grow=.008), .004, 2); cx = np.array([sh.P[t].mean(0)[0] for t in sh.T]); at = np.array([on_sleeve(sh.P[t].mean(0)) for t in sh.T])
    sh.ch[(np.abs((cx + .5) % .092 - .046) < .0215) & ~at & (sh.ch == TOP)] = TRIM
    out.append([neck(b), sh] + [swell(from_mesh(parts['gk_sleeves'], b, TRIM, keep=lambda q: arm_t(q) > .12).finer(), .006), hands(b)] + low(b, .95))
    return out


# ------------------------------------------------------------------ heads (rest pose; pivot = the Head joint)
def dome(cy, r, top, y_edge, ch, n=24, m=8, back=0.0, squash=1.0, z0=-.012):
    rows = []
    for k in range(m + 1):
        a = k / m * math.pi / 2; rr = r * math.cos(a) ** .82; y = y_edge + (top - y_edge) * math.sin(a)
        rows.append([V(math.sin(t) * rr * .93, y - back * max(0, -math.cos(t)) * (1 - k / m), z0 + math.cos(t) * rr * 1.10 * squash) for t in [2 * math.pi * i / n for i in range(n)]])
    return grid(rows, [[{'Head': 1}] * n] * (m + 1), ch)


def head_pieces(parts, h):
    keep = lambda q: q[1] > 1.515 or q[2] > .03
    hat = h.get('hat'); out = [from_mesh(parts['head'], 0.0, None, keep=lambda q: q[1] > 1.508)]
    hair = from_mesh(parts['hair_%02d' % h['hair']])
    if hat in ('cap', 'capback', 'beanie', 'pompom', 'bucket', 'sun', 'hood'):      # under a hat only the hair below its edge is left
        edge = {'cap': 1.705, 'capback': 1.70, 'beanie': 1.70, 'pompom': 1.70, 'bucket': 1.70, 'sun': 1.71, 'hood': 1.72}[hat]
        q = hair.P; up = q[:, 1] > edge - .01
        c = V(0, 1.68, -.012); d = q - c; ln = np.linalg.norm(d, axis=1); lim = .098
        k = np.where(up & (ln > lim), lim / ln, 1.0); hair.P = c + d * k[:, None]
    out.append(hair)
    if h['beard']:
        out.append(from_mesh(parts['beard_%d' % h['beard']]))
    if hat == 'band':
        out.append(swell(from_mesh(parts['headband'], 0, TRIM), .004))
    ring = lambda y0, y1, r, ch, bulge=.008, n=24: grid([[V(math.sin(t) * (r + e) * .93, y + tilt * math.cos(t), -.012 + math.cos(t) * (r + e) * 1.10) for t in [2 * math.pi * i / n for i in range(n)]]
                                                         for y, e, tilt in ((y0, 0, .006), (y0 + .004, bulge, .006), ((y0 + y1) / 2, bulge * 1.3, .006), (y1 - .004, bulge, .006), (y1, 0, .006))], [[{'Head': 1}] * n] * 5, ch)
    if hat in ('cap', 'capback'):
        s = 1 if hat == 'cap' else -1
        out.append(dome(0, .104, 1.803, 1.690, TRIM, back=.006))
        rows = []
        for k in range(5):
            t = k / 4; rows.append([V(math.sin(a) * (.092 + .030 * t) * (1 - .10 * t), 1.697 - .010 * t - .016 * t * t - .020 * abs(math.sin(a)) ** 2 * t, s * (.010 + math.cos(a) * (.090 + .085 * t))) for a in np.linspace(-1.15, 1.15, 13)])
        out.append(grid(rows, [[{'Head': 1}] * 13] * 5, TRIM, closed=False, sh=.72))
        out.append(grid([[V(math.sin(a) * .010, 1.803 + .006 * e, -.012 + math.cos(a) * .010) for a in np.linspace(0, 2 * math.pi, 7)[:-1]] for e in (0, 1)], [[{'Head': 1}] * 6] * 2, TRIM, caps=True))
    if hat in ('beanie', 'pompom'):
        out.append(dome(0, .107, 1.822, 1.715, TRIM)); out.append(ring(1.688, 1.732, .105, TRIM if hat == 'beanie' else TOP, .012))
        if hat == 'pompom':
            c = V(0, 1.852, -.012); rows = [[c + V(math.sin(p) * math.cos(t), math.cos(p), math.sin(p) * math.sin(t)) * .038 * (1 + .12 * math.sin(7 * t + 5 * p)) for t in [2 * math.pi * i / 14 for i in range(14)]] for p in np.linspace(.05, math.pi - .05, 9)]
            out.append(grid(rows, [[{'Head': 1}] * 14] * 9, TOP))
    if hat == 'bucket':
        out.append(dome(0, .106, 1.797, 1.700, TRIM))
        out.append(grid([[V(math.sin(t) * r * .95, y, -.012 + math.cos(t) * r * 1.08) for t in [2 * math.pi * i / 24 for i in range(24)]] for y, r in ((1.712, .104), (1.690, .124), (1.668, .148), (1.664, .146))], [[{'Head': 1}] * 24] * 4, TRIM, sh=.85))
    if hat == 'sun':
        out.append(dome(0, .106, 1.812, 1.712, TRIM)); out.append(ring(1.708, 1.730, .105, DARK, .006))
        out.append(grid([[V(math.sin(t) * r, y + .012 * math.sin(2 * t + 1) * (r - .1) * 8, -.012 + math.cos(t) * r * 1.04) for t in [2 * math.pi * i / 28 for i in range(28)]] for y, r in ((1.712, .102), (1.708, .150), (1.690, .205), (1.686, .203))], [[{'Head': 1}] * 28] * 4, TRIM, sh=.92))
    if hat == 'hood':
        rows = []
        for k in range(9):                                                         # an open shell round the head, fur at its edge
            t = k / 8; a = -.35 + 2.2 * t; r = .128 + .012 * math.sin(t * math.pi)
            rows.append([V(math.sin(p) * r * .98, 1.665 + math.cos(p) * r * 1.08 + .010, .072 - .155 * t - .02 * math.sin(p) ** 2) if t < .78 else V(math.sin(p) * r * (1 - (t - .78) * 3.2), 1.665 + math.cos(p) * r * (1 - (t - .78) * 3.2), .072 - .155 * t - .01) for p in np.linspace(-2.75, 2.75, 21)])
        out.append(grid(rows, [[{'Head': 1}] * 21] * 9, TOP, closed=False))
        fur = []
        for p in np.linspace(-2.75, 2.75, 27):
            c = V(math.sin(p) * .128, 1.672 + math.cos(p) * .136, .078 - .02 * math.sin(p) ** 2); u = V(math.sin(p), math.cos(p), 0); kk = .024 * (1 + .22 * math.sin(p * 17))
            fur.append([c + (u * math.cos(q) + V(0, 0, 1) * math.sin(q)) * kk for q in [2 * math.pi * i / 7 for i in range(7)]])
        out.append(grid(fur, [[{'Head': 1}] * 7] * 27, TRIM))
    if h.get('glasses'):
        for s in (1, -1):
            c = V(s * .0325, 1.6605, .108); rows = [[c + V(math.cos(t) * r, math.sin(t) * r * .86, dz - abs(math.cos(t) * r + (s * .0325)) * .10) for t in [2 * math.pi * i / 16 for i in range(16)]] for r, dz in ((.0205, 0), (.0225, .004), (.0252, 0))]
            out.append(grid(rows, [[{'Head': 1}] * 16] * 3, DARK, sh=.35))
            out.append(grid([[V(s * .057, y, .098), V(s * .077, y, .02)] for y in (1.660, 1.6665)], [[{'Head': 1}] * 2] * 2, DARK, closed=False, sh=.35))
        out.append(grid([[V(x, y, .110) for x in (-.012, .012)] for y in (1.661, 1.6665)], [[{'Head': 1}] * 2] * 2, DARK, closed=False, sh=.35))
    return out


# ------------------------------------------------------------------ poses
def chest(p):
    return p['P']['Spine'] + p['R']['Spine'] @ V(0, 0, 0)


def pose(hips, lean=(0, 0, 0), bend=(0, 0, 0), look=(0, 0), hl=None, hr=None, pl=(.6, -.6, -.5), pr=None, feet=None, shrug=0.0, turn=0.0, head_rel=False):
    """hips = place of the Hips joint; lean = pitch / yaw / roll of the pelvis, bend = the same added over the spine (degrees, + pitch = forward);
    look = pitch, yaw of the neck; hl / hr = place of the left / right wrist (world, or relative to the head with head_rel); pl / pr = where the elbows point"""
    R = {}; P = {}
    e = lambda q: rot('y', q[1]) @ rot('x', q[0]) @ rot('z', q[2])
    R['Hips'] = e(lean); P['Hips'] = V(*hips)
    third = e(tuple(v / 3 for v in bend)); prev = 'Hips'
    for n in ('Spine02', 'Spine01', 'Spine'):
        P[n] = P[prev] + R[prev] @ (J[n] - J[prev]); R[n] = R[prev] @ third; prev = n
    P['neck'] = P['Spine'] + R['Spine'] @ (J['neck'] - J['Spine']); R['neck'] = R['Spine'] @ rot('x', look[0] / 2) @ rot('y', look[1] / 2)
    P['Head'] = P['neck'] + R['neck'] @ (J['Head'] - J['neck']); R['Head'] = R['neck'] @ rot('x', look[0] / 2) @ rot('y', look[1] / 2)
    for s, side, h, pole in ((1, 'Left', hl, pl), (-1, 'Right', hr, pr or (pl[0] * -1, pl[1], pl[2]))):
        S = side + 'Shoulder'; A = side + 'Arm'; F = side + 'ForeArm'; H = side + 'Hand'
        P[S] = P['Spine'] + R['Spine'] @ (J[S] - J['Spine'])
        t = V(*h)
        if head_rel:
            t = P['Head'] + R['Head'] @ t
        up = max(0.0, min(1.0, (t[1] - P[S][1] + .1) / .5)); R[S] = R['Spine'] @ rot('z', s * (shrug + 26 * up))
        P[A] = P[S] + R[S] @ (J[A] - J[S]); a, b = G.L_UARM, G.L_FARM
        d = t - P[A]; L = np.linalg.norm(d); L2 = min(max(L, abs(a - b) + .02), (a + b) * .996); u = d / L; t = P[A] + u * L2
        k = (a * a + L2 * L2 - b * b) / (2 * a * L2); po = V(*pole); po = G.unit(po - u * (po @ u)); el = P[A] + u * a * k + po * a * math.sqrt(max(0, 1 - k * k))
        d0 = J[F] - J[A]; d1 = J[H] - J[F]
        R[A] = between(R[S] @ d0, el - P[A]) @ R[S]; P[F] = P[A] + R[A] @ d0; R[F] = between(R[A] @ d1, t - P[F]) @ R[A]; P[H] = P[F] + R[F] @ d1; R[H] = R[F]
    for s, side in ((1, 'Left'), (-1, 'Right')):
        U = side + 'UpLeg'; K = side + 'Leg'; F = side + 'Foot'; T = side + 'ToeBase'
        P[U] = P['Hips'] + R['Hips'] @ (J[U] - J['Hips']); f = feet[0 if s > 0 else 1]; t = V(*f)
        a, b = G.L_THIGH, G.L_SHIN; d = t - P[U]; L = np.linalg.norm(d); L2 = min(max(L, .12), (a + b) * .998); u = d / L; t = P[U] + u * L2
        k = (a * a + L2 * L2 - b * b) / (2 * a * L2); po = V(s * .22, .15, 1); po = G.unit(po - u * (po @ u)); kn = P[U] + u * a * k + po * a * math.sqrt(max(0, 1 - k * k))
        d0 = J[K] - J[U]; d1 = J[F] - J[K]
        R[U] = between(d0, kn - P[U]); P[K] = P[U] + R[U] @ d0; R[K] = between(R[U] @ d1, t - P[K]) @ R[U]; P[F] = P[K] + R[K] @ d1; R[F] = rot('y', s * 8); P[T] = P[F] + R[F] @ (J[T] - J[F]); R[T] = R[F]
    return {'P': P, 'R': R}


def skin(piece, ps):
    out = np.zeros_like(piece.P)
    for n, i in BI.items():
        w = piece.W[:, i]
        if w.any():
            out += w[:, None] * ((piece.P - J[n]) @ ps['R'][n].T + ps['P'][n])
    return out


SITF = ((.17, .13, .40), (-.17, .13, .40)); STF = ((.15, .13, .20), (-.15, .13, .20)); Z = .17
# name, pose, flags: behind = the head is drawn behind the body picture (hands over it)
FRAMES = [
    ('sit_rest', pose((0, .640, -.05), (-14, 0, 0), (16, 0, 0), (2, 0), (.15, .655, .24), (-.14, .655, .25), feet=SITF), {}),
    ('sit_lean', pose((0, .640, -.02), (16, 0, 0), (30, 0, 0), (-22, 0), (.05, .66, .44), (-.035, .655, .45), pl=(.8, -.5, .1), feet=SITF), {}),
    ('sit_fold', pose((0, .640, -.05), (-12, 0, 0), (12, 0, 0), (2, 0), (.012, .955, .205), (.000, .905, .165), pl=(.9, -.55, .05), feet=SITF), {}),
    ('sit_clap0', pose((0, .640, -.03), (-4, 0, 0), (10, 0, 0), (-2, 0), (.155, 1.02, .27), (-.155, 1.00, .27), pl=(.7, -.8, -.1), feet=SITF), {}),
    ('sit_clap1', pose((0, .640, -.03), (-4, 0, 0), (10, 0, 0), (-2, 0), (.030, 1.045, .285), (-.030, 1.03, .285), pl=(.7, -.8, -.1), feet=SITF), {}),
    ('sit_sad', pose((0, .640, -.02), (14, 0, 0), (38, 0, 0), (6, 0), (.062, .035, .150), (-.062, .030, .150), pl=(.55, -1, .3), feet=SITF, head_rel=True), {}),
    ('rise', pose((0, .80, .02), (30, 0, 0), (14, 0, 0), (-26, 0), (.20, .78, .30), (-.20, .78, .30), pl=(.8, .2, -.6), feet=((.16, .13, .22), (-.16, .13, .22))), {}),
    ('up_rest', pose((0, 1.035, Z - .02), (-2, 0, 0), (6, 0, 2), (3, 0), (.255, .98, Z + .10), (-.25, .97, Z + .09), pl=(.8, -.1, -.8), feet=STF), {}),
    ('up_shout', pose((0, 1.02, Z), (4, 0, 0), (8, 12, 0), (-4, -8), (.055, -.045, .165), (-.34, 1.42, Z + .36), pl=(.9, -.7, 0), feet=STF), {'mix': 1}),
    ('up_clap0', pose((0, 1.03, Z), (0, 0, 0), (2, 0, 0), (-6, 0), (.17, 1.47, Z + .27), (-.17, 1.45, Z + .27), pl=(.8, -.8, .0), feet=STF), {}),
    ('up_clap1', pose((0, 1.03, Z), (0, 0, 0), (2, 0, 0), (-6, 0), (.030, 1.51, Z + .29), (-.030, 1.49, Z + .29), pl=(.8, -.8, .0), feet=STF), {}),
    ('up_v', pose((0, 1.035, Z), (-3, 0, 0), (-7, 0, 0), (-10, 0), (.37, 1.86, Z + .06), (-.37, 1.84, Z + .06), pl=(.8, .2, -.2), feet=STF), {}),
    ('up_y', pose((0, 1.0, Z), (2, 0, 0), (-4, 0, 3), (-8, 0), (.215, 1.80, Z + .14), (-.27, 1.76, Z + .12), pl=(1, -.2, .1), feet=((.20, .13, .22), (-.20, .13, .22))), {}),
    ('up_fist', pose((0, 1.03, Z), (0, 0, 0), (-2, 8, -5), (-6, 0), (.27, 1.16, Z + .20), (-.215, 1.93, Z + .10), pl=(.9, -.3, -.5), pr=(-1, .1, .1), feet=STF), {}),
    ('up_pump', pose((0, 1.0, Z), (6, 0, 0), (6, 10, 0), (-6, 0), (.25, 1.18, Z + .22), (-.24, 1.55, Z + .24), pl=(.9, -.4, -.5), pr=(-1, -.5, 0), feet=((.18, .13, .24), (-.18, .13, .16))), {}),
    ('up_head', pose((0, 1.02, Z), (-2, 0, 0), (0, 0, 0), (2, 0), (.095, .205, .050), (-.095, .200, .050), pl=(1, .1, .25), feet=STF, head_rel=True), {'behind': 1}),
    ('up_scarf', pose((0, 1.035, Z), (-2, 0, 0), (-4, 0, 0), (-6, 0), (.355, 1.86, Z + .08), (-.355, 1.86, Z + .08), pl=(.9, .2, -.2), feet=STF), {'scarf': 1}),
    ('up_what', pose((0, 1.025, Z), (6, 0, 0), (4, 0, 0), (-8, 0), (.43, 1.27, Z + .27), (-.43, 1.25, Z + .27), pl=(.5, -1, -.4), feet=STF), {}),
    ('up_phone', pose((0, 1.03, Z), (0, 0, 0), (0, 0, 0), (-3, 0), (.20, 1.13, Z + .17), (-.17, 1.93, Z + .20), pl=(.9, -.3, -.5), pr=(-.9, -.5, .3), feet=STF), {}),
    ('sit_cam', pose((0, .640, -.03), (0, 0, 0), (16, 0, 0), (0, 0), (.070, -.085, .215), (-.075, -.035, .175), pl=(.75, -.9, .1), feet=SITF, head_rel=True), {}),
    ('sit_talk', pose((0, .640, -.05), (-8, 0, 0), (12, 26, 3), (2, 20), (.17, .66, .26), (-.20, 1.10, .24), pl=(.7, -.6, -.5), pr=(-.6, -1, .1), feet=SITF), {}),
]
# up_shout: the left hand is at the mouth (relative to the head), the right one points
def _shout():
    base = pose((0, 1.02, Z), (4, 0, 0), (8, 12, 0), (-4, -8), (.3, 1.2, Z), (-.34, 1.42, Z + .36), pl=(.9, -.7, 0), feet=STF)
    t = base['P']['Head'] + base['R']['Head'] @ V(.075, -.005, .165)
    return pose((0, 1.02, Z), (4, 0, 0), (8, 12, 0), (-4, -8), tuple(t), (-.36, 1.40, Z + .34), pl=(.9, -.6, .1), feet=STF)
FRAMES[8] = ('up_shout', _shout(), {})
HEAD_VIEWS = [('front', 8.0, 0.0, 0), ('side', 42.0, 0.0, 0), ('shout', 15.0, -12.0, 1), ('down', 12.0, 34.0, 0)]     # name, yaw, pitch, shouting texture


def held_scarf(ps):
    """scarf stretched between the two raised hands"""
    a = ps['P']['LeftHand'] + ps['R']['LeftHand'] @ (G.FINGER_TIP - J['LeftHand']) * .55; b = ps['P']['RightHand'] + ps['R']['RightHand'] @ ((G.FINGER_TIP - J['LeftHand']) * V(-1, 1, 1)) * .55
    rows = []
    for t in np.linspace(-.13, 1.13, 19):
        out = max(0, -t, t - 1); c = b + (a - b) * np.clip(t, 0, 1) + V((t - np.clip(t, 0, 1)) * .3, -.034 * math.sin(math.pi * np.clip(t, 0, 1)) - out * 1.5, .02 + .012 * math.sin(t * 14))
        w = .085 if out == 0 else .080
        rows.append([c + V(0, w * e, .014 * f) for e, f in ((1, -.6), (1, .6), (.35, 1.2), (-.35, .8), (-1, .6), (-1, -.6))])
    return np.array(rows)


# ------------------------------------------------------------------ painted light: the ordinary player's texture as "how much lighter or darker than its colour"
def tone_image(path):
    from PIL import Image
    a = np.asarray(Image.open(path).convert('RGB'), float) / 255.0; lum = a @ V(.2126, .7152, .0722)
    out = np.zeros((*lum.shape, 3)); out[..., 0] = .8
    for k, (x, y, w, h) in G.R.items():
        q = lum[y:y + h, x:x + w]; base = np.median(q); r = q / max(base, .02)
        if k in ('face', 'ear', 'neck', 'arm', 'hand', 'leg', 'scalp'):
            dark = np.clip((.70 - r) / .26, 0, 1) if k in ('face', 'scalp') else 0 * r; r = np.clip(r, .30, 1.35)
            out[y:y + h, x:x + w, 1] = dark
        elif k in ('hair', 'lock', 'beard'):
            r = np.clip(r, .45, 2.0) ** .75
        else:
            r = np.clip(r, .4, 1.5) ** 1.25
        out[y:y + h, x:x + w, 0] = np.clip(r * .74, 0, 1)
    return out


# ------------------------------------------------------------------ Blender
class Studio:
    def __init__(self, tex):
        import bpy
        self.bpy = bpy; self.tex = tex
        bpy.ops.wm.read_factory_settings(use_empty=True)
        sc = self.sc = bpy.context.scene; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']
        # sky light: strong from above, weak from below
        tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = -.6; mr.inputs[2].default_value = .9; mr.inputs[3].default_value = .10; mr.inputs[4].default_value = .82
        nt.links.new(tc.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs[2], mr.inputs[0]); nt.links.new(mr.outputs[0], bg.inputs[1]); bg.inputs[0].default_value = (1, 1, 1, 1)
        for e, d, ang in ((2.9, (-.55, .80, .62), .5), (1.7, (.55, .75, -.70), .35)):       # key from the upper left in front, a rim from behind on the right
            li = bpy.data.lights.new('s', 'SUN'); li.energy = e; li.angle = ang; o = bpy.data.objects.new('s', li); sc.collection.objects.link(o)
            from mathutils import Vector
            o.rotation_euler = Vector((-d[0], d[2], -d[1])).to_track_quat('-Z', 'Y').to_euler()
        cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; self.co = bpy.data.objects.new('c', cam); sc.collection.objects.link(self.co); sc.camera = self.co
        sc.render.engine = 'CYCLES'; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 2; sc.cycles.seed = 1; sc.render.film_transparent = True; sc.render.threads_mode = 'FIXED'; sc.render.threads = 3
        sc.cycles.pixel_filter_type = 'BLACKMAN_HARRIS'; sc.cycles.filter_width = 1.5; sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.color_depth = '16'
        sc.render.use_persistent_data = False
        self.objs = []; self.imgs = {}; self.mats = {}
        self.tmp = os.path.join(tex, '..', '_r.png')

    def image(self, name):
        if name not in self.imgs:
            a = tone_image(os.path.join(self.tex, name + '.png')); im = self.bpy.data.images.new('tone_' + name, 512, 256, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
            im.pixels = np.concatenate([a[::-1], np.ones((256, 512, 1))], 2).astype(np.float32).ravel(); self.imgs[name] = im
        return self.imgs[name]

    def mat(self, kind, ch, img, sh):
        key = (kind, ch, img, round(float(sh), 3))
        if key in self.mats:
            return self.mats[key]
        m = self.bpy.data.materials.new('m'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial')
        if kind == 'clay':
            s = nt.nodes.new('ShaderNodeBsdfDiffuse'); s.inputs[0].default_value = (.72, .72, .72, 1)
        else:
            s = nt.nodes.new('ShaderNodeEmission')
            if kind == 'part':
                s.inputs[0].default_value = (ch == 0, ch == 1, ch == 2, 1)
            elif img:
                t = nt.nodes.new('ShaderNodeTexImage'); t.image = self.image(img); t.interpolation = 'Linear'; nt.links.new(t.outputs[0], s.inputs[0]); s.inputs[1].default_value = sh
            else:
                s.inputs[0].default_value = (.74 * sh, 0, 0, 1)
        nt.links.new(s.outputs[0], out.inputs[0]); self.mats[key] = m
        return m

    def clear(self):
        for o in self.objs:
            me = o.data; self.bpy.data.objects.remove(o); self.bpy.data.meshes.remove(me)
        self.objs = []

    def add(self, piece, P, img=None, ghost=False):
        me = self.bpy.data.meshes.new('p'); me.from_pydata([(p[0], -p[2], p[1]) for p in P], [], [tuple(int(i) for i in t) for t in piece.T])
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); keys = []; idx = []
        for c, s in zip(piece.ch, piece.sh):
            k = (int(c), float(s))
            if k not in keys:
                keys.append(k)
            idx.append(keys.index(k))
        if piece.UV is not None:
            uv = me.uv_layers.new(name='u'); uv.data.foreach_set('uv', (piece.UV.reshape(-1, 2) * V(1 / 512, -1 / 256) + V(0, 1)).ravel())
        for _ in keys:
            me.materials.append(None)
        me.polygons.foreach_set('material_index', idx); me.update()
        o = self.bpy.data.objects.new('p', me); self.sc.collection.objects.link(o); o.visible_camera = not ghost
        o['keys'] = json.dumps(keys); o['img'] = img if (img and piece.UV is not None) else ''; self.objs.append(o)

    def shoot(self, box, dens, samples=(22, 10)):
        """box = x0, x1, Y0, Y1 in figure metres (Y measured on the upright card) -> (h, w, 4) weights and light"""
        from mathutils import Vector
        x0, x1, y0, y1 = box; w = int(round((x1 - x0) * dens)); h = int(round((y1 - y0) * dens)); sc = self.sc; sc.render.resolution_x = w * SS; sc.render.resolution_y = h * SS
        ce, se = math.cos(EL), math.sin(EL)
        # card height Y is seen as Y * cos(el): stretch the picture back with the pixel aspect
        sc.render.pixel_aspect_x = 1.0; sc.render.pixel_aspect_y = ce
        self.co.data.ortho_scale = max(x1 - x0, (y1 - y0) * ce) if False else (x1 - x0) if (x1 - x0) >= (y1 - y0) * ce else (y1 - y0) * ce
        up = V(0, ce, -se); back = V(0, se, ce); c = V((x0 + x1) / 2, 0, 0) + up * ((y0 + y1) / 2 * ce) + back * 6
        self.co.location = Vector((c[0], -c[2], c[1])); self.co.rotation_euler = (math.pi / 2 - EL, 0, 0)
        res = []
        for kind, spp in (('clay', samples[0]), ('part', samples[1]), ('tone', samples[1])):
            for o in self.objs:
                for i, (ch, sh) in enumerate(json.loads(o['keys'])):
                    o.material_slots[i].material = self.mat(kind, ch, o['img'], sh)
            sc.cycles.samples = spp; sc.render.filepath = self.tmp; self.bpy.ops.render.render(write_still=True)
            im = self.bpy.data.images.load(self.tmp, check_existing=False); im.colorspace_settings.name = 'Non-Color'
            a = np.array(im.pixels[:], np.float32).reshape(h * SS, w * SS, 4)[::-1]; self.bpy.data.images.remove(im); res.append(a)
        clay, part, tone = res; al = part[..., 3:4]
        clay = clay[..., :3].mean(2, keepdims=True); w3 = part[..., :3]; tone = tone[..., :2]              # png: colours are not multiplied with the alpha
        dark = tone[..., 1:2] * w3[..., 0:1]; w4 = np.concatenate([w3[..., 0:1] - dark, w3[..., 1:3], np.clip(1 - w3.sum(2, keepdims=True), 0, 1) + dark], 2)
        light = clay * (tone[..., 0:1] / .74) ** (1 + .3 * w4[..., 0:1])
        d = np.concatenate([w4 * al, light * al, al], 2).reshape(h, SS, w, SS, 6).mean((1, 3))     # premultiplied average
        return d


def project(P, yaw):
    q = P @ rot('y', yaw).T; return np.stack([q[:, 0], q[:, 1] - q[:, 2] * math.tan(EL)], 1), q


def turned(P, yaw):
    return P @ rot('y', yaw).T


def main(argv):
    work = os.path.abspath(argv[0]); only = argv[argv.index('--only') + 1] if '--only' in argv else None; tex = os.path.join(work, 'tex'); cells = os.path.join(work, 'cells'); os.makedirs(cells, exist_ok=True)
    heads = json.load(open(os.path.join(HERE, 'heads.json')))['heads']
    parts = G.body_parts(); parts.update(Q.hair_parts(parts['head'])); B = bodies(parts)
    m = 1.6 / DENS; st = Studio(tex); meta = {'frames': [], 'heads': [], 'views': [v[0] for v in HEAD_VIEWS]}
    proxy = [from_mesh(parts['head'], 0, SKIN, keep=lambda q: q[1] > 1.55), from_mesh(parts['hair_00'])]
    def head_place(pc, ps, k=HEAD_K):
        q = Piece(J['Head'] + (pc.P - J['Head']) * k, pc.W, pc.T, pc.ch, pc.UV, pc.sh); return skin(q, ps)
    for fi, (name, ps, fl) in enumerate(FRAMES):
        pts = [[turned(skin(pc, ps), YAW_BODY) for pc in b] for b in B]
        extra = None
        if fl.get('scarf'):
            rows = held_scarf(ps); extra = grid(rows, [[{'Hips': 1}] * 6] * len(rows), TRIM); extra.P = rows.reshape(-1, 3); extra.ch[[(t.min() // 6) % 4 == 1 for t in extra.T]] = TOP; ex = turned(extra.P, YAW_BODY)
        allp = np.vstack([p for b in pts for p in b] + ([ex] if extra is not None else [])); X = allp[:, 0]; Y = allp[:, 1] - allp[:, 2] * math.tan(EL)
        lo = -.06 if name.startswith('sit') or name == 'rise' else .22                                    # below that the row in front hides everybody
        box = [X.min() - m, X.max() + m, max(lo, Y.min() - m), Y.max() + m]; w = math.ceil((box[1] - box[0]) * DENS / 2) * 2; h = math.ceil((box[3] - box[2]) * DENS / 2) * 2
        cx = (box[0] + box[1]) / 2; box = [cx - w / 2 / DENS, cx + w / 2 / DENS, box[2], box[2] + h / DENS]
        at = lambda q: (lambda t: [round(float(t[0]), 4), round(float(t[1] - t[2] * math.tan(EL)), 4)])(turned(q[None], YAW_BODY)[0])
        hand = ps['P']['RightHand'] + ps['R']['RightHand'] @ ((G.FINGER_TIP - J['LeftHand']) * V(-1, 1, 1)) * .5
        fwd = ps['R']['Head'] @ V(0, 1, 0); tl = turned(fwd[None], YAW_BODY)[0]
        meta['frames'].append({'name': name, 'box': [round(v, 4) for v in box], 'px': [w, h], 'head': at(ps['P']['Head']), 'hand': at(hand), 'roll': round(math.degrees(math.atan2(-tl[0], tl[1])), 1), 'behind': 1 if fl.get('behind') else 0})
        for bi, b in enumerate(B):
            if only and not any(o == 'body' or (o.split(':')[0] == 'body' and o.split(':')[1] in ('*', str(bi)) and o.split(':')[2] in ('*', str(fi))) for o in only.split(',')):
                continue
            f = os.path.join(cells, f'b{bi}_{fi:02d}.npy'); st.clear()
            for pi, (pc, P) in enumerate(zip(b, pts[bi])):
                st.add(pc, P, 'side_part', ghost=pi == 0 and bool(fl.get('behind')))     # no neck over the chin when the hands lie over the head
            if extra is not None:
                st.add(extra, ex)
            for pc in proxy:
                st.add(pc, turned(head_place(pc, ps), YAW_BODY), None, ghost=True)
            np.save(f, st.shoot(box, DENS))
        print('frame', fi, name, w, h, flush=True)
    rest = pose((0, 1.05, 0), hl=(.52, 1.113, .044), hr=(-.52, 1.113, .044), pl=(.3, -.2, -1), feet=((.235, .168, -.023), (-.235, .168, -.023)))
    for vi, (vn, yaw, pitch, shout) in enumerate(HEAD_VIEWS):
        R = rot('y', yaw) @ rot('x', pitch); H = J['Head']; lots = []
        for h in heads:
            pcs = head_pieces(parts, h); lots.append([(pc, (pc.P - H) * HEAD_K @ R.T) for pc in pcs])
        for hi, (h, lot) in enumerate(zip(heads, lots)):
            allp = np.vstack([p for _, p in lot]); Y = allp[:, 1] - allp[:, 2] * math.tan(EL); X = allp[:, 0]
            box = [X.min() - m, X.max() + m, max(Y.min() - m, -.30), Y.max() + m]; w = math.ceil((box[1] - box[0]) * DENS / 2) * 2; hh = math.ceil((box[3] - box[2]) * DENS / 2) * 2; cx = (box[0] + box[1]) / 2; box = [cx - w / 2 / DENS, cx + w / 2 / DENS, box[2], box[2] + hh / DENS]
            meta['heads'].append({'id': h['id'], 'view': vn, 'box': [round(v, 4) for v in box], 'px': [w, hh]})
            if only and not any(o == 'head' or (o.split(':')[0] == 'head' and o.split(':')[1] in ('*', str(hi)) and o.split(':')[2] in ('*', str(vi))) for o in only.split(',')):
                continue
            st.clear()
            for pc, P in lot:
                q = pc
                if h.get('paint') and (pc.ch == SKIN).any():                      # two short stripes in the team colours on each cheek
                    q = pc.finer().finer().finer(); P = (q.P - H) * HEAD_K @ R.T; c = np.array([q.P[t].mean(0) for t in q.T]); on = (q.ch == SKIN) & (c[:, 2] > .02) & (np.abs(c[:, 0]) > .034) & (np.abs(c[:, 0]) < .062); ch = q.ch.copy()
                    ch[on & (np.abs(c[:, 1] - 1.6390) < .0050)] = TOP; ch[on & (np.abs(c[:, 1] - 1.6270) < .0050)] = TRIM; q.ch = ch
                st.add(q, P, h['id'] + ('_shout' if shout else ''))
            np.save(os.path.join(cells, f'h{hi:02d}_{vi}.npy'), st.shoot(box, DENS))
        print('heads', vn, flush=True)
    json.dump(meta, open(os.path.join(work, 'meta.json'), 'w'))


if __name__ == '__main__':
    main(sys.argv[1:])
