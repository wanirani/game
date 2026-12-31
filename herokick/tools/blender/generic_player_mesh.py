#!/usr/bin/env python3
"""generic_player_mesh.py - the low-poly body of the ordinary footballer: topology, UV, weights (numpy only).

Every vertex knows three places: normal, slim and big build. So the two shape keys are not a scale of the body but
the same shape rules asked three times. The builds move shoulders, chest, belly, arms, thighs, calves, neck and jaw.
UV are written in pixels of the 512 x 256 atlas (origin top left, x right, y down).
GAME coordinates: +X = the player's left, +Y up, +Z front, metres.
"""
import math

import numpy as np

import generic_player_sculpt as S
import generic_player_shoulder as SHOULDER

BUILDS = (0.0, -1.0, 1.0)            # normal, slim, big

# ---------------------------------------------------------------- skeleton: src/gfx/chars/placeholder.js JOINTS
JOINTS = [
    ('Hips', None, 0, 1.050, 0),
    ('Spine02', 'Hips', 0, 1.167, 0),
    ('Spine01', 'Spine02', 0, 1.283, 0),
    ('Spine', 'Spine01', 0, 1.403, 0),
    ('neck', 'Spine', 0, 1.483, 0),
    ('Head', 'neck', 0, 1.555, 0),
    ('LeftShoulder', 'Spine', 0.040, 1.447, 0),
    ('LeftArm', 'LeftShoulder', 0.196, 1.447, -0.043),
    ('LeftForeArm', 'LeftArm', 0.336, 1.271, -0.047),
    ('LeftHand', 'LeftForeArm', 0.520, 1.113, 0.044),
    ('LeftUpLeg', 'Hips', 0.118, 0.959, 0),
    ('LeftLeg', 'LeftUpLeg', 0.177, 0.595, 0.062),
    ('LeftFoot', 'LeftLeg', 0.235, 0.168, -0.023),
    ('LeftToeBase', 'LeftFoot', 0.275, 0.042, 0.079),
]
FINGER_TIP = np.array([0.60, 1.03, 0.06])
TOE_TIP = np.array([0.29, 0.02, 0.17])


def bone_table():
    """[(name, parent, xyz)] in the order placeholder.js builds them (each Left bone is followed by its Right twin)."""
    out = []
    for n, par, x, y, z in JOINTS:
        out.append((n, par, (x, y, z)))
        if n.startswith('Left'):
            rp = 'Right' + par[4:] if par and par.startswith('Left') else par
            out.append(('Right' + n[4:], rp, (-x, y, z)))
    return out


#   Two joints more than the clips know: each sits in the shoulder and turns half as far as the upper arm (src/gfx/chars/shoulder.js sets
#   it, no clip carries it). The round of the shoulder and the armpit follow it: between two bones that stand 130 degrees apart the
#   cloth folded flat, now no two neighbours are more than half of that apart.
HALF = [(s + 'ArmHalf', s + 'Shoulder', s + 'Arm') for s in ('Left', 'Right')]
BONES = bone_table()
BONES += [(n, par, dict((b[0], b[2]) for b in BONES)[at]) for n, par, at in HALF]
BONE_INDEX = {b[0]: i for i, b in enumerate(BONES)}
J = {b[0]: np.array(b[2], float) for b in BONES}

# ---------------------------------------------------------------- atlas, pixels: x, y, w, h
ATLAS = (512, 256)
R = {
    'face': (0, 0, 136, 160),
    'shirt_front': (136, 0, 112, 160),
    'shirt_back': (248, 0, 112, 160),
    'sleeve': (360, 0, 76, 44),
    'arm': (360, 44, 76, 68),
    'hand': (360, 112, 76, 48),
    'hair': (436, 0, 76, 64),
    'lock': (436, 64, 76, 48),
    'beard': (436, 112, 76, 32),
    'headband': (436, 144, 76, 8),
    'lining': (436, 152, 76, 8),
    'shorts': (0, 160, 128, 64),
    'scalp': (0, 224, 64, 32),
    'neck': (64, 224, 64, 32),
    'sock': (128, 160, 88, 96),
    'leg': (216, 160, 64, 56),
    'ear': (216, 216, 28, 40),
    'tie': (244, 216, 36, 40),
    'boot': (280, 160, 128, 64),
    'collar': (280, 224, 128, 10),
    'sole': (280, 234, 128, 22),
    'glove': (408, 160, 104, 64),
    'spare': (408, 224, 104, 32),
}
PAD = 2.0


def uvr(region, u, v, pad=PAD):
    """0..1 inside a region -> atlas pixels, kept PAD pixels away from the edge."""
    x, y, w, h = R[region]
    return (x + pad + u * (w - 2 * pad), y + pad + v * (h - 2 * pad))


# ---------------------------------------------------------------- small maths
def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def unit(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v)


def lerp(a, b, t):
    return a + (b - a) * t


def spow(c, e):
    return math.copysign(abs(c) ** e, c)


def bw(b, big, slim):
    """1 + big*b for heavy, 1 - slim*|b| for slim."""
    return 1 + big * max(b, 0) - slim * max(-b, 0)


# ---------------------------------------------------------------- mesh container
class Mesh:
    """verts: [ (3 builds, 3) ], faces: [ [(vertex, (u, v)), ...] ], weights per vertex, normals computed at the end."""

    def __init__(self, name):
        self.name = name
        self.pos = []; self.w = []; self.nor = {}; self.faces = []; self.inner = set()
        self.lean = {}                                                 # vertex -> (direction, 0..1): shade it that much as if it faced there (locks lie on the round of the head)
        self.like = {}                                                 # vertex -> vertex whose baked shade it takes over
        self.line = {}                                                 # vertex -> 0..1, how far the outline copy stands off there (1 where nothing is said)

    def add(self, p3, w):
        self.pos.append(np.array(p3, float)); self.w.append(w)
        return len(self.pos) - 1

    def face(self, *corners):
        ids = [c[0] for c in corners]
        keep = [c for i, c in enumerate(corners) if ids[i] != ids[i - 1]]
        if len(set(c[0] for c in keep)) >= 3:
            self.faces.append(keep)

    def strip(self, a, ua, b, ub, wrap=False, flip=False):
        """Quads between two rows of vertices with their uv rows. wrap: uv rows have one entry more than the vertices."""
        n = len(a)
        for i in range(n if wrap else n - 1):
            j = (i + 1) % n
            q = [(a[i], ua[i]), (a[j], ua[i + 1]), (b[j], ub[i + 1]), (b[i], ub[i])]
            self.face(*(q[::-1] if flip else q))

    def fan(self, ring, uring, c, uc, wrap=True, flip=False):
        n = len(ring)
        for i in range(n if wrap else n - 1):
            j = (i + 1) % n
            q = [(ring[i], uring[i]), (ring[j], uring[i + 1]), (c, uc)]
            self.face(*(q[::-1] if flip else q))

    def mirror(self):
        """The right side from the left side: x -> -x, Left <-> Right, uv shared, winding turned."""
        n0 = len(self.pos)
        swap = lambda k: 'Right' + k[4:] if k.startswith('Left') else 'Left' + k[5:] if k.startswith('Right') else k
        for i in range(n0):
            self.pos.append(self.pos[i] * np.array([-1, 1, 1])); self.w.append({swap(k): v for k, v in self.w[i].items()})
            if i in self.nor:
                self.nor[i + n0] = self.nor[i] * np.array([-1, 1, 1])
            if i in self.inner:
                self.inner.add(i + n0)
            if i in self.line:
                self.line[i + n0] = self.line[i]
            assert i not in self.lean and i not in self.like
        self.faces += [[(v + n0, uv) for v, uv in f][::-1] for f in list(self.faces)]

    def merge(self, o):
        n0 = len(self.pos)
        self.pos += o.pos; self.w += o.w
        self.nor.update({i + n0: v for i, v in o.nor.items()}); self.line.update({i + n0: v for i, v in o.line.items()})
        assert not o.lean and not o.like
        self.inner |= {i + n0 for i in o.inner}
        self.faces += [[(v + n0, uv) for v, uv in f] for f in o.faces]

    def tris(self):
        """Triangles; quads are cut along the diagonal that bends less (same cut for every build)."""
        P = np.array(self.pos)[:, 0]
        out = []
        for f in self.faces:
            if len(f) == 3:
                out.append(f); continue
            a, b, c, d = (P[v[0]] for v in f)
            n1 = np.cross(b - a, c - a); n2 = np.cross(c - a, d - a)
            m1 = np.cross(b - a, d - a); m2 = np.cross(c - b, d - b)
            k = lambda x, y: float(x @ y) / (np.linalg.norm(x) * np.linalg.norm(y) + 1e-12)
            if k(n1, n2) >= k(m1, m2) - 1e-9:
                out += [[f[0], f[1], f[2]], [f[0], f[2], f[3]]]
            else:
                out += [[f[0], f[1], f[3]], [f[1], f[2], f[3]]]
        return out

    def normals(self, pos=None):
        """(n, 3 builds, 3): angle-weighted over all faces of a vertex, seams included; sculpted ones win.
        A hem does not look at its own lining: otherwise the edge of the cloth would shade as if it were rolled in. pos = the points elsewhere (a pose)"""
        P = np.array(self.pos) if pos is None else pos; N = np.zeros_like(P)
        T = np.array([[c[0] for c in t] for t in self.tris()]); inner = np.array([i in self.inner for i in range(len(P))])
        lining = inner[T].any(1)
        for b in range(P.shape[1]):
            A = P[T[:, 0], b]; B = P[T[:, 1], b]; C = P[T[:, 2], b]
            fn = np.cross(B - A, C - A); fn /= np.linalg.norm(fn, axis=1)[:, None] + 1e-12
            for i, (o, p, q) in enumerate(((A, B, C), (B, C, A), (C, A, B))):
                e = p - o; g = q - o
                ang = np.arccos(np.clip((e * g).sum(1) / (np.linalg.norm(e, axis=1) * np.linalg.norm(g, axis=1) + 1e-12), -1, 1))
                np.add.at(N[:, b], T[:, i], fn * (ang * (~lining | inner[T[:, i]]))[:, None])
        N /= np.linalg.norm(N, axis=2)[:, :, None] + 1e-12
        for i, v in self.nor.items():
            N[i] = v
        for i, (d, k) in self.lean.items():
            q = N[i] * (1 - k) + np.asarray(d) * k; N[i] = q / (np.linalg.norm(q, axis=1)[:, None] + 1e-12)
        return N


# ---------------------------------------------------------------- skin weights
def norm_w(w, keep=4):
    items = sorted(((k, float(v)) for k, v in w.items() if v > 0.004), key=lambda t: (-t[1], t[0]))[:keep]
    s = sum(v for _, v in items)
    return {k: v / s for k, v in items}


def spine_w(y):
    """Partition along the back by height."""
    piv = [('Hips', None), ('Spine02', 1.167), ('Spine01', 1.283), ('Spine', 1.403), ('neck', 1.500)]
    half = [0, 0.055, 0.055, 0.055, 0.030]
    out = {}; left = 1.0
    for i in range(len(piv) - 1, 0, -1):
        t = float(sstep(piv[i][1] - half[i], piv[i][1] + half[i], y))
        out[piv[i][0]] = left * t; left *= 1 - t
    out['Hips'] = left
    return out


D_THIGH = unit(J['LeftLeg'] - J['LeftUpLeg']); D_SHIN = unit(J['LeftFoot'] - J['LeftLeg'])
D_UARM = unit(J['LeftForeArm'] - J['LeftArm']); D_FARM = unit(J['LeftHand'] - J['LeftForeArm'])
L_THIGH = np.linalg.norm(J['LeftLeg'] - J['LeftUpLeg']); L_SHIN = np.linalg.norm(J['LeftFoot'] - J['LeftLeg'])
L_UARM = np.linalg.norm(J['LeftForeArm'] - J['LeftArm']); L_FARM = np.linalg.norm(J['LeftHand'] - J['LeftForeArm'])


def hip_w(p):
    """Shirt hem and shorts use the same rule, so the shorts never come through the shirt."""
    q = np.array([abs(p[0]), p[1], p[2]])
    s = float((q - J['LeftUpLeg']) @ unit(D_THIGH * np.array([0.4, 1, 1])))
    leg = float(sstep(-0.045, 0.110, s))
    left = float(sstep(-0.045, 0.045, p[0]))
    w = {k: v * (1 - leg) for k, v in spine_w(p[1]).items()}
    w['LeftUpLeg'] = leg * left; w['RightUpLeg'] = leg * (1 - left)
    return norm_w(w)


def torso_w(p):
    """Shirt below the chest: spine by height, a little of the collar bone and the arm towards the shoulder (the shoulder itself: shirt_w)."""
    if p[1] < 1.02:
        return hip_w(p)
    q = np.array([abs(p[0]), p[1], p[2]])
    side = 'Left' if p[0] >= 0 else 'Right'
    arm = 0.50 * float(sstep(0.075, 0.185, q[0])) * float(sstep(1.105, 1.350, p[1])) * (1 - 0.72 * float(sstep(1.400, 1.480, p[1])))
    sh = float(sstep(0.050, 0.165, q[0])) * float(sstep(1.335, 1.440, p[1])) * 0.80
    w = {k: v * (1 - arm) * (1 - sh) for k, v in spine_w(p[1]).items()}
    w[side + 'Shoulder'] = sh * (1 - arm); w[side + 'ArmHalf'] = arm
    return norm_w(w)


def arm_w(p):
    e = float((p - J['LeftForeArm']) @ unit(D_UARM + D_FARM)); h = float((p - J['LeftHand']) @ D_FARM)
    fore = float(sstep(-0.038, 0.038, e)); hand = float(sstep(-0.022, 0.018, h))
    return norm_w({'LeftArm': 1 - fore, 'LeftForeArm': fore * (1 - hand), 'LeftHand': fore * hand})


def leg_w(p):
    k = float((p - J['LeftLeg']) @ unit(D_THIGH + D_SHIN)); a = float((p - J['LeftFoot']) @ unit(D_SHIN + np.array([0, -0.2, 0.0])))
    low = float(sstep(-0.050, 0.050, k)); foot = float(sstep(-0.030, 0.045, a))
    return norm_w({'LeftUpLeg': 1 - low, 'LeftLeg': low * (1 - foot), 'LeftFoot': low * foot})


# ---------------------------------------------------------------- tubes
def frame(d, ref=(0, 0, 1)):
    """Axis d -> (front, outer): front is ref made square to d, outer points away from the middle of the body (left side)."""
    d = unit(d); f = np.asarray(ref, float); f = unit(f - d * (f @ d))
    o = np.cross(f, d); o = o if o[0] > 0 else -o
    return f, unit(o)


def ringpt(c, f, o, a, r, n=2.0):
    """Point at angle a (0 = outer, 90 = front, 180 = inner, 270 = back); r = (front, back, outer, inner)."""
    e = 2.0 / n; ca = spow(math.cos(a), e); sa = spow(math.sin(a), e)
    return c + o * ca * (r[2] if ca >= 0 else r[3]) + f * sa * (r[0] if sa >= 0 else r[1])


def tube(m, stations, segs, a0, region, vs, weight, order=1, seam=True, ref=(0, 0, 1), close=False):
    """stations: [ fn(b) -> (centre, axis dir, radii, n, bump(i)) ]. Rows of `segs` vertices, uv around x along."""
    rows = []; uvs = []
    for k, st in enumerate(stations):
        ids = []
        for i in range(segs):
            a = a0 + order * 2 * math.pi * i / segs
            p3 = []
            for b in BUILDS:
                c, d, r, n, bump = st(b)
                f, o = frame(d, ref)
                p = ringpt(c, f, o, a, r, n)
                if bump:
                    q = p - c; p = c + q * (1 + bump(i) / np.linalg.norm(q))
                p3.append(p)
            ids.append(m.add(p3, weight(p3[0])))
        rows.append(ids)
        uvs.append([uvr(region, i / segs, vs[k]) for i in range(segs + 1)])
    for k in range(len(rows) - 1):
        m.strip(rows[k], uvs[k], rows[k + 1], uvs[k + 1], wrap=True)
    return rows, uvs


# ---------------------------------------------------------------- head
FRONT = [0, 1, 2, 3, 4]              # columns shot straight from the front, by x
AZ = {5: 62.0, 6: 90.0, 7: 126.0, 8: 180.0}
HEAD_ROWS = [
    # name, kind, y (front), x of columns 1-4, y of columns 5-8, v of the face region (None = scalp / neck)
    ('n0', 'rad', 1.4600), ('n1', 'rad', 1.5030), ('n2', 'rad', 1.5325),
    ('j0', 'tilt', (1.5800, 0.0120, -43.0)),
    ('j1', 'plan', 1.5535, (0.0100, 0.0200, 0.0320, 0.0430), (1.5760, 1.5905, 1.5980, 1.6000)),
    ('m0', 'plan', 1.5685, (0.0090, 0.0190, 0.0330, 0.0465), (1.5890, 1.6055, 1.6160, 1.6170)),
    ('m1', 'plan', 1.5846, (0.0085, 0.0225, 0.0365, 0.0500), (1.6010, 1.6200, 1.6320, 1.6340)),
    ('m2', 'plan', 1.5970, (0.0060, 0.0185, 0.0370, 0.0525), (1.6130, 1.6330, 1.6470, 1.6500)),
    ('b0', 'plan', 1.6078, (0.0125, 0.0225, 0.0385, 0.0540), (1.6250, 1.6450, 1.6620, 1.6660)),
    ('b1', 'plan', 1.6200, (0.0158, 0.0250, 0.0400, 0.0555), (1.6370, 1.6550, 1.6720, 1.6760)),
    ('e0', 'plan', 1.6490, (0.0095, 0.0205, 0.0345, 0.0490), (1.6520, 1.6660, 1.6830, 1.6880)),
    ('e1', 'plan', 1.6700, (0.0088, 0.0195, 0.0340, 0.0505), (1.6720, 1.6780, 1.6980, 1.7030)),
    ('br', 'plan', 1.6855, (0.0090, 0.0210, 0.0370, 0.0540), (1.6900, 1.6960, 1.7150, 1.7200)),
    ('f0', 'plan', 1.7150, (0.0120, 0.0250, 0.0410, 0.0560), (1.7170, 1.7200, 1.7340, 1.7380)),
    ('f1', 'tilt', (1.7000, -0.0100, 27.0)), ('t0', 'tilt', (1.7000, -0.0100, 50.0)), ('t1', 'tilt', (1.7000, -0.0100, 71.0)),
]
#   outline weight in columns 0-6: nothing beside the nose, in the eye sockets and round the mouth, full on the outer line of the head
_IN = (0, 0, 0, 0, 0.3, 1, 1)
#   thin where chin and neck meet: the two outline copies stood out of each other there as spikes beside the neck
LINE = {'n2': (0.6, 0.6, 0.6, 0.4, 0.45, 0.6, 0.85), 'j0': (0.2, 0.2, 0.15, 0.0, 0.05, 0.4, 0.8), 'j1': (0.45, 0.35, 0.25, 0.1, 0.15, 0.55, 1), 'm0': _IN, 'm1': _IN, 'm2': _IN, 'b0': (0.2, 0, 0, 0, 0.3, 1, 1), 'b1': _IN, 'e0': _IN, 'e1': _IN, 'br': (0.4, 0.2, 0.2, 0.3, 0.5, 1, 1)}
JAW_LIFT = {'j1': (0, 0.0002, 0.0024, 0.0078, 0.0150), 'm0': (0, 0, 0.0006, 0.0034, 0.0076), 'j0': (0,) * 5}         # the jaw line rises towards the ear
FACE_K = 770.0                       # face pixels per metre across the front
FACE_Y = (1.7620, 1.5300)            # heights at the top and the bottom of the face region
FACE_U = {5: 56.5, 6: 66.0}


def face_px(x, y):
    """Where a point of the face front (x, y metres, straight from the front) lands in the atlas (pixels)."""
    X, Y, W, H = R['face']
    return (X + W / 2 + x * FACE_K, Y + (FACE_Y[0] - y) / (FACE_Y[0] - FACE_Y[1]) * H)


def head_mesh():
    m = Mesh('head')
    ncol = 8
    cols = [0] + [c for c in range(1, ncol)] + [ncol] + [-c for c in range(ncol - 1, 0, -1)]   # around, front -> left -> back -> right
    rays = []
    for row in HEAD_ROWS:
        for c in cols:
            k = abs(c); sx = 1 if c >= 0 else -1
            if row[1] == 'plan' and k <= 4:
                x = 0.0 if k == 0 else row[3][k - 1] * sx
                rays.append(((x, row[2] + JAW_LIFT.get(row[0], (0,) * 5)[k], 0.30), (0, 0, -1)))
            else:
                az = math.radians(AZ[k] if k >= 5 else (0, 13, 27, 40, 52)[k]) * sx
                if row[1] == 'tilt' and not (row[0] == 'j0' and k >= 6):
                    y0, z0, el = row[2]; el = math.radians(el)
                elif row[0] == 'j0':
                    y0, z0, el = 1.5660, -0.010, 0.0
                else:
                    y0, z0, el = (row[4][k - 5] if row[1] == 'plan' else row[2]), -0.010, 0.0
                d = np.array([math.cos(el) * math.sin(az), math.sin(el), math.cos(el) * math.cos(az)])
                o = np.array([0, y0, z0]) + d * 0.30
                rays.append((o, -d))
    o = np.array([r[0] for r in rays], float); d = np.array([r[1] for r in rays], float)
    P = []; N = []
    for b in BUILDS:
        f = lambda p, b=b: S.head(p, b)
        q = S.shoot(f, o, d); P.append(q); N.append(S.normal(f, q, 0.0055))
    P = np.stack(P, 1); N = np.stack(N, 1)
    calm = {'j0': 0.35, 'j1': 0.45, 'm0': 0.6, 'm1': 0.6, 'm2': 0.45, 'b0': 0.25, 'b1': 0.7}
    for r, row in enumerate(HEAD_ROWS):
        for i, c in enumerate(cols):
            if row[0] in calm and abs(c) <= 5:
                q = N[r * len(cols) + i]; q[:, 1] *= calm[row[0]]; q /= np.linalg.norm(q, axis=1)[:, None]
    for i in range(4 * len(cols)):                                     # the neck stays round and hides in the collar
        lim = (0.0560, 0.0590, 0.0585, 0.0620)[i // len(cols)]
        if i // len(cols) == 3 and (cols[i % len(cols)] in range(-5, 6)):
            continue
        for b in range(3):
            g = (1.0, 0.95, 1.10)[b]; q = P[i, b]; k = math.hypot(q[0] / (lim * g), (q[2] + 0.012) / ((0.0530 if i < 48 else 0.0590) * g))
            if k > 1:
                P[i, b] = [q[0] / k, q[1], (q[2] + 0.012) / k - 0.012]
    n = len(cols); rows = []; uvs = []; hrow = []
    r0 = [r[0] for r in HEAD_ROWS].index('j0')
    for i, c in enumerate(cols):
        if abs(c) <= 5:
            P[r0 * n + i, :, 1] = np.maximum(P[r0 * n + i, :, 1], P[(r0 + 1) * n + i, :, 1] + (0.0015, 0.0015, 0.0015, 0.0, -0.004, -0.010)[abs(c)])
    head_w = {'n0': {'Spine': 0.55, 'neck': 0.45}, 'n1': {'Spine': 0.12, 'neck': 0.80, 'Head': 0.08}, 'n2': {'neck': 0.55, 'Head': 0.45}}
    for r, row in enumerate(HEAD_ROWS):
        ids = []
        for i, c in enumerate(cols):
            k = r * n + i
            w = head_w.get(row[0], {'Head': 1.0})
            if row[0] == 'n2':                                        # the throat stays, the nape goes with the skull
                t = float(sstep(-0.05, 0.04, P[k, 0, 2])); w = {'neck': 0.45 + 0.2 * t, 'Head': 0.55 - 0.2 * t}
            if row[0] == 'j0' and abs(c) >= 7:
                w = {'neck': 0.25, 'Head': 0.75}
            v = m.add(P[k], norm_w(w)); m.nor[v] = N[k]; ids.append(v)
        rows.append(ids)
    names = [r[0] for r in HEAD_ROWS]
    # uv. Face region: columns -6 .. 6, rows j0 .. f1. Neck region: rows n0 .. j0 all around. Scalp: the rest.
    def face_uv(r, c):
        k = abs(c); sx = 1 if c >= 0 else -1; y = P[r * n + cols.index(c), 0, 1]
        if k <= 4:
            x = P[r * n + cols.index(c), 0, 0]
            u = face_px(x, 0)[0]
        else:
            u = R['face'][0] + R['face'][2] / 2 + sx * FACE_U[k]
        vv = max(R['face'][1] + PAD, min(R['face'][1] + R['face'][3] - PAD, face_px(0, y)[1]))
        return (u, vv)
    ij0 = names.index('j0'); if1 = names.index('f1')
    front = [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6]
    back = [6, 7, 8, -7, -6]
    gid = lambda r, c: rows[r][cols.index(c)]
    for r in range(ij0, if1):
        m.strip([gid(r, c) for c in front], [face_uv(r, c) for c in front], [gid(r + 1, c) for c in front], [face_uv(r + 1, c) for c in front])
    ys = lambda r: (r - ij0) / (len(rows) - ij0)
    for r in range(ij0, if1):
        ua = [uvr('scalp', i / 4, 1 - ys(r)) for i in range(5)]; ub = [uvr('scalp', i / 4, 1 - ys(r + 1)) for i in range(5)]
        m.strip([gid(r, c) for c in back], ua, [gid(r + 1, c) for c in back], ub)
    allc = front + [7, 8, -7]
    pole = S.shoot(S.head, [[0, 2.0, -0.010]], [[0, -1, 0]])[0]
    top = m.add([pole] * 3, {'Head': 1.0}); m.nor[top] = np.array([[0, 1, 0]] * 3, float)
    wrap = lambda r, reg, v: [uvr(reg, i / len(allc), v) for i in range(len(allc) + 1)]
    for r in range(if1, len(rows) - 1):
        m.strip([gid(r, c) for c in allc], wrap(r, 'scalp', 1 - ys(r)), [gid(r + 1, c) for c in allc], wrap(r + 1, 'scalp', 1 - ys(r + 1)), wrap=True)
    m.fan([gid(len(rows) - 1, c) for c in allc], wrap(0, 'scalp', 1 - ys(len(rows) - 1)), top, uvr('scalp', 0.5, 0.0))
    # the crown under every hair piece is cut away: nobody goes on the pitch without a hair piece (1 = shaved)
    it0 = names.index('t0'); if0 = names.index('f0'); ie0 = names.index('e0')
    def hidden(v):
        if v == top:
            return True
        r, c = divmod(v, n); k = abs(cols[c])
        return r >= it0 or (r >= if1 and k >= 4) or (r >= if0 and k >= 6) or (r >= ie0 and k >= 7)
    m.under = [f for f in m.faces if all(hidden(v) for v, _ in f)]
    m.faces = [f for f in m.faces if not all(hidden(v) for v, _ in f)]
    for r in range(0, ij0):
        m.strip([gid(r, c) for c in allc], wrap(r, 'neck', 1 - r / ij0), [gid(r + 1, c) for c in allc], wrap(r + 1, 'neck', 1 - (r + 1) / ij0), wrap=True)
    for i, c in enumerate(cols):                                       # the notch between chin and throat looks at the viewer, not back into the head
        if abs(c) <= 4:
            q = m.nor[gid(ij0, c)]; q[:] = [unit([0.6 * v[0], -0.35, 0.85]) for v in q]
    settle(m, {gid(r, c) for r in range(ij0 + 1, names.index('br')) for c in range(-4, 5)})
    for r, name in enumerate(names):                                   # no outline inside the face: it showed as a tear beside the nose
        for c in range(-6, 7):
            m.line[gid(r, c)] = LINE.get(name, (1,) * 7)[abs(c)]
    return m


def settle(m, ids, thick=0.012, rounds=40):
    """Even out normals on the face until no face of the outline copy (the mesh pushed `thick` out along its normals) folds over."""
    T = [[v for v, _ in f] for f in m.faces]; T = [(f[0], f[k], f[k + 1]) for f in T for k in range(1, len(f) - 1)]
    T = [t for t in T if all(v in ids for v in t)]
    face = lambda q: np.cross(q[1] - q[0], q[2] - q[0])
    for _ in range(rounds):
        bad = 0
        for t in T:
            for b in range(3):
                p = np.array([m.pos[v][b] for v in t]); q = np.array([m.nor[v][b] for v in t])
                if unit(face(p)) @ unit(face(p + q * thick)) > 0.30:
                    continue
                bad += 1; mean = unit(q.sum(0))
                for v in t:
                    m.nor[v][b] = unit(0.75 * m.nor[v][b] + 0.25 * mean)
        if not bad:
            break
    m.folds = bad
    return m


def ear_mesh():
    """Left ear: a rim of eight points, a hollow in front, closed at the back. Its root sits inside the head."""
    m = Mesh('ear')
    c = np.array([0.0705, 1.6440, -0.0060]); up = unit([0.05, 1.0, -0.22]); out = unit([0.62, 0.0, -0.78]); nrm = unit(np.cross(up, out)); nrm = nrm if nrm[0] > 0 else -nrm
    rim = [(-0.004, 0.024), (0.012, 0.031), (0.024, 0.024), (0.0275, 0.008), (0.021, -0.010), (0.013, -0.024), (0.003, -0.030), (-0.007, -0.020)]
    W = {'Head': 1.0}
    grow = lambda b: 1.0
    P = lambda u, v, t: [c + out * u + up * v + nrm * t + np.array([0.0035 * max(b, 0) - 0.001 * max(-b, 0), 0, 0]) for b in BUILDS]
    r1 = [m.add(P(u, v, 0.0045), W) for u, v in rim]
    r0 = [m.add(P(u * 0.80 - 0.002, v * 0.86, -0.0075), W) for u, v in rim]
    hole = m.add(P(0.007, 0.001, -0.0035), W)
    U = lambda u, v: uvr('ear', 0.12 + 0.76 * (u + 0.007) / 0.0345, 0.06 + 0.60 * (0.031 - v) / 0.061)
    u1 = [U(*q) for q in rim]; u1.append(u1[0])
    m.fan(r1, u1, hole, U(0.007, 0.001))
    ub = [uvr('ear', i / 8, 0.76) for i in range(9)]; uc = [uvr('ear', i / 8, 0.99) for i in range(9)]
    m.strip(r0, uc, r1, ub, wrap=True)
    m.line = {i: 0.35 for i in range(len(m.pos))}
    return m


# ---------------------------------------------------------------- shirt
#        y side, front, back   half width  front z  back z   n
TORSO = [
    (0.9240, 0.9080, 0.9120, 0.1740, 0.1110, -0.1270, 2.35),
    (0.9860, 0.9800, 0.9820, 0.1660, 0.1050, -0.1210, 2.35),
    (1.0600, 1.0580, 1.0580, 0.1545, 0.0980, -0.1040, 2.35),
    (1.1400, 1.1400, 1.1400, 0.1500, 0.0985, -0.0930, 2.35),
    (1.2250, 1.2250, 1.2250, 0.1610, 0.1090, -0.1030, 2.40),
    (1.3040, 1.3060, 1.3060, 0.1760, 0.1210, -0.1200, 2.45),
    (1.3600, 1.3640, 1.3640, 0.1850, 0.1220, -0.1290, 2.45),
    (1.4180, 1.4160, 1.4240, 0.1800, 0.1070, -0.1300, 2.35),
    (1.4745, 1.4520, 1.4740, 0.1480, 0.0850, -0.1170, 2.15),
    (1.5030, 1.4690, 1.5060, 0.1030, 0.0680, -0.0980, 2.05),
    (1.5190, 1.4780, 1.5230, 0.0700, 0.0530, -0.0770, 2.00),
]
TC = 20
HOLE = {(5, 4), (5, 5), (5, 6), (6, 6), (7, 6), (8, 6), (8, 5), (8, 4), (7, 4), (6, 4)}
LOOP = [(5, 5), (5, 4), (6, 4), (7, 4), (8, 4), (8, 5), (8, 6), (7, 6), (6, 6), (5, 6)]   # bottom, front, top, back


#   the hem hangs unevenly: metres down (+) at columns 0 (front middle) .. 10 (back middle)
SAG = (0.000, 0.001, 0.004, 0.003, -0.004, -0.009, -0.004, 0.003, 0.005, 0.002, -0.001)


def muscle(ys, th):
    """Chest, shoulder blades and spine under the cloth: metres out along z (front +, back -)."""
    a = abs(math.degrees(math.atan2(math.sin(th), math.cos(th)))); g = lambda v, c, w: math.exp(-((v - c) / w) ** 2)
    front = 0.0085 * g(a, 33, 17) * g(ys, 1.335, 0.055) - 0.0050 * g(a, 0, 12) * g(ys, 1.320, 0.080)
    back = 0.0075 * g(a, 145, 17) * g(ys, 1.370, 0.060) - 0.0080 * g(a, 180, 13) * g(ys, 1.260, 0.130)
    return front - back


def torso_pt(row, th, b, grow=0.0):
    ys, yf, yb, wx, zf, zb, n = TORSO[row]
    w = max(b, 0); s = max(-b, 0)
    chest = float(sstep(1.10, 1.32, ys)) * float(1 - sstep(1.44, 1.50, ys)); belly = math.exp(-((ys - 1.075) / 0.115) ** 2); neck = float(sstep(1.46, 1.50, ys))
    wx = wx * (1 + (0.165 + 0.085 * belly) * w - 0.100 * s) + grow
    zf = zf * (1 + 0.13 * w - 0.09 * s) + 0.018 * chest * w - 0.008 * chest * s + 0.060 * belly * w - 0.008 * belly * s + grow
    zb = zb * (1 + 0.13 * w - 0.08 * s) - 0.012 * chest * w - 0.008 * belly * w - grow
    if neck > 0:
        # the head and its neck are the same size in every build, so the collar is too
        wx *= lerp(1.0, (1 + 0.03 * w) / (1 + 0.165 * w - 0.100 * s), neck); zf *= lerp(1.0, (1 + 0.03 * w) / (1 + 0.13 * w - 0.09 * s), neck); zb *= lerp(1.0, (1 + 0.03 * w) / (1 + 0.13 * w - 0.08 * s), neck)
    e = 2.0 / n; sx = spow(math.sin(th), e); cz = spow(math.cos(th), e)
    y = ys + (yf - ys) * max(math.cos(th), 0) ** 1.5 + (yb - ys) * max(-math.cos(th), 0) ** 1.5
    z = -0.006 + (zf + 0.006) * cz if cz >= 0 else -0.006 - (zb + 0.006) * cz
    #   the shoulder blade: the back stays flat out to the arm, so the shoulder has flesh behind its joint when the arm goes forward
    blade = 0.027 * math.exp(-((abs(math.degrees(math.atan2(math.sin(th), math.cos(th)))) - 124) / 23) ** 2) * float(sstep(1.17, 1.34, ys)) * float(1 - sstep(1.45, 1.51, ys))
    #   the slope from the neck to the shoulder, fuller behind: the spine of the shoulder blade and the muscle over it
    trap = math.exp(-((abs(math.degrees(math.atan2(math.sin(th), math.cos(th)))) - 118) / 26) ** 2) * float(sstep(1.44, 1.475, ys)) * float(1 - sstep(1.500, 1.521, ys))
    return np.array([wx * sx, y + 0.010 * trap, z + muscle(ys, th) - blade - 0.006 * trap])


#   The shoulder, left side, in the plane seen from the front (x, y): the line over the top of the shoulder and down the outside of
#   the arm, and the line under it from the armpit down the inside. A ring hangs between each pair: 0 is the seam of the armhole on
#   the point of the shoulder, 1-3 turn over the round deltoid, 4 and 5 are the straight sleeve. Third pair: how deep the ring goes
#   to the front and to the back of its middle line, then the squareness.
SLEEVE = [
    ((0.1720, 1.4835), (0.1780, 1.3350), (0.0755, 0.0795), 2.20),
    ((0.2045, 1.4735), (0.1880, 1.3365), (0.0760, 0.0800), 2.20),
    ((0.2380, 1.4620), (0.1980, 1.3370), (0.0725, 0.0755), 2.15),
    ((0.2660, 1.4420), (0.2080, 1.3360), (0.0690, 0.0705), 2.15),
    ((0.2960, 1.4120), (0.2230, 1.3270), (0.0660, 0.0660), 2.15),
    ((0.3335, 1.3720), (0.2430, 1.3010), (0.0670, 0.0670), 2.15),
]
SLEEVE_Z = (-0.0380, -0.0450, -0.0475, -0.0470, -0.0460, -0.0455)


def sleeve_pt(k, i, b, shrink=0.0):
    """Point i of ring k: 0 = armpit side, 1-4 front, 5 = top / outside, 6-9 back."""
    w = max(b, 0); s = max(-b, 0); (tx, ty), (bx, by), (rf, rb), n = SLEEVE[k]
    push = (0.0300 * w - 0.0150 * s) * (1.0, 0.95, 0.85, 0.65, 0.35, 0.10)[k]; g = (1 + 0.13 * w - 0.09 * s, 1 + 0.15 * w - 0.10 * s, 1 + 0.17 * w - 0.11 * s, 1 + 0.21 * w - 0.12 * s, 1 + 0.27 * w - 0.13 * s, 1 + 0.29 * w - 0.14 * s)[k]; deep = g + (0.12, 0.11, 0.09, 0.05, 0.0, 0.0)[k] * w; drop = (0.004, 0.010, 0.009, 0.004, 0.0, 0.0)[k] * w      # a heavy arm fills its sleeve, but the shoulder of a heavy man slopes too
    T = np.array([tx, ty, 0.0]); B = np.array([bx, by, 0.0]); c = (T + B) / 2; h = np.linalg.norm(T - B) / 2; up = (T - B) / (2 * h)
    a = 2 * math.pi * i / 10; e = 2.0 / n; ca = spow(-math.cos(a), e); sa = spow(math.sin(a), e)
    #   the back of the shoulder is a round muscle too: fuller up and behind on the first three rings, so an arm held forward still has flesh behind its joint
    rear = (0.006, 0.008, 0.006, 0.003, 0.0, 0.0)[k] * (0.0, 0.0, 0.0, 0.0, 0.0, 0.25, 0.9, 1.0, 0.6, 0.0)[i] * (1 + w)
    return c + np.array([push, -drop, SLEEVE_Z[k] - 0.006 * w * (k == 0)]) + up * ca * (h * g - shrink) + np.array([0, 0, 1.0]) * sa * ((rf if sa > 0 else rb) * deep - shrink) + np.array([0.25, 0.65, -0.72]) * rear


CUFF = (0.1200, (0.0490, 0.0455, 0.0410, 0.0418))                      # how far down the upper arm, radii front back outer inner: just inside the skin, so no gap is left


def cuff_pt(i, b):
    """The hem turned in: the lining closes round the arm just above the hem, so nobody looks up into an empty sleeve."""
    f, o = frame(D_UARM); return ringpt(J['LeftArm'] + D_UARM * CUFF[0], f, o, math.pi - 2 * math.pi * i / 10, tuple(x * bw(b, 0.20, 0.165) for x in CUFF[1]), 2.1)


def armhole_pt(i, b):
    return sleeve_pt(0, i, b)


def hole_k(i):
    """0 at the armpit, 1 on top of the shoulder."""
    return (1 - math.cos(2 * math.pi * i / 10)) / 2


def shares_w(p, s):
    """Shares of (chest, collar bone, half joint, arm) -> weights. The chest is the spine at this height."""
    side = 'Left' if p[0] >= 0 else 'Right'; w = {n: v * s[0] for n, v in spine_w(p[1]).items()}
    w[side + 'Shoulder'] = s[1]; w[side + 'ArmHalf'] = s[2]; w[side + 'Arm'] = s[3]
    return norm_w(w)


def sleeve_w(k, i, p):
    return shares_w(p, SHOULDER.SLEEVE[k][i])


def shirt_w(r, jj, p):
    """Point of row r, column jj (0 = front middle, 10 = back middle, the same on both sides)."""
    return shares_w(p, SHOULDER.shirt(r, jj)) if r in SHOULDER.SHIRT and 1 <= jj <= 9 else torso_w(p)


#   outline weight round the armhole, 0 = armpit, forward and up: none in the fold (the copy of the sleeve stood out of the chest as dark wedges)
HOLE_LINE = (0.0, 0.0, 0.0, 0.1, 0.6, 1.0, 0.6, 0.1, 0.0, 0.0)


def shirt_mesh():
    m = Mesh('shirt'); ids = {}
    wave = lambda r, j: {0: 0.0062, 1: 0.0044, 2: 0.0020}.get(r, 0.0) * (1 if j % 2 else -1)
    for r in range(len(TORSO)):
        for j in range(TC):
            jj = j if j <= 10 else 20 - j; sx = 1 if j <= 10 else -1
            if (r, jj) in HOLE:
                p3 = [armhole_pt(LOOP.index((r, jj)), b) for b in BUILDS]
            else:
                p3 = [torso_pt(r, 2 * math.pi * jj / TC, b, wave(r, jj)) - np.array([0, SAG[jj] * (1.0, 0.45)[r] if r < 2 else 0.0, 0]) for b in BUILDS]
            p3 = [p * np.array([sx, 1, 1]) for p in p3]
            ids[r, j] = m.add(p3, sleeve_w(0, LOOP.index((r, jj)), p3[0]) if (r, jj) in HOLE else shirt_w(r, jj, p3[0]))
    # uv: front = columns -5 .. 5, back = 5 .. 15, by the way around at a middle row, height by y
    def uv(r, j, back):
        jj = ((j + 10) % 20) - 10
        ref = lambda k: torso_pt(3, 2 * math.pi * k / TC, 0.0)
        k = jj if not back else (jj - 10 if jj > 0 else jj + 10)       # columns from the middle line, front or back
        arc = 0.0; stepn = abs(k)
        base = 0 if not back else 10
        for q in range(stepn):
            arc += np.linalg.norm(ref(base + q + 1) - ref(base + q))
        full = sum(np.linalg.norm(ref(base + q + 1) - ref(base + q)) for q in range(5))
        x = m.pos[ids[r, j]][0][0]
        u = arc / full * (1 if k >= 0 else -1)
        if r >= 8:                                                     # the yoke: keep true widths near the neck
            u = lerp(u, x / 0.205 * (1 if not back else -1), 0.75 if r == 8 else 1.0)
        y = m.pos[ids[r, j]][0][1]
        return uvr('shirt_back' if back else 'shirt_front', 0.5 + 0.5 * u, max(0.0, (1.5100 - y) / (1.5100 - 0.9080)))
    for r in range(len(TORSO) - 1):
        for j in range(TC):
            jj = j if j < 10 else 19 - j
            if 5 <= r < 8 and jj in (4, 5):
                continue
            back = 5 <= j < 15
            j2 = (j + 1) % TC
            m.face((ids[r, j], uv(r, j, back)), (ids[r, j2], uv(r, j2 if j2 else 0, back)), (ids[r + 1, j2], uv(r + 1, j2, back)), (ids[r + 1, j], uv(r + 1, j, back)))
    ring = lambda r: [ids[r, j] for j in range(TC)]
    # collar: a band that stands up a little and folds in
    top = len(TORSO) - 1
    def coll(j, out, dy, b):
        p = torso_pt(top, 2 * math.pi * j / TC, b); q = np.array([p[0], 0, p[2] + 0.012]); k = np.linalg.norm(q)
        return np.array([p[0], p[1], p[2]]) + q / k * out + np.array([0, dy, 0])
    c1 = [m.add([coll(j, 0.0008, 0.0125, b) for b in BUILDS], shirt_w(top, min(j, 20 - j), coll(j, 0, 0.0, 0))) for j in range(TC)]
    c2 = [m.add([coll(j, -0.0085, 0.0010, b) for b in BUILDS], shirt_w(top, min(j, 20 - j), coll(j, 0, 0.0, 0))) for j in range(TC)]
    cu = lambda v: [uvr('collar', j / TC, v, 1.0) for j in range(TC + 1)]
    m.strip(ring(top), cu(1.0), c1, cu(0.35), wrap=True); m.strip(c1, cu(0.35), c2, cu(0.0), wrap=True)
    # hem: the cloth turns in
    h = []
    for j in range(TC):
        jj = j if j <= 10 else 20 - j; sx = 1 if j <= 10 else -1
        p3 = [torso_pt(1, 2 * math.pi * jj / TC, b, wave(0, jj) - 0.013) * np.array([sx, 1, 1]) - np.array([0, 0.022 + SAG[jj] * 0.8, 0]) for b in BUILDS]
        h.append(m.add(p3, torso_w(p3[0])))
    lu = lambda v: [uvr('lining', 0.44 * j / TC, v, 1.0) for j in range(TC + 1)]            # left half of the strip = shirt, right half = shorts
    m.strip(h, lu(0.0), ring(0), lu(1.0), wrap=True); m.inner |= set(h)
    for (r, jj), f in {(4, 4): 0.4, (4, 5): 0.35, (4, 6): 0.4, (5, 3): 0.5, (5, 7): 0.5, (6, 3): 0.6, (7, 3): 0.6, (6, 7): 0.6, (7, 7): 0.6}.items():
        m.line[ids[r, jj]] = m.line[ids[r, 20 - jj]] = f            # the cloth beside the armhole folds when the arm goes up
    # sleeves: the armhole loop goes on as a tube of ten
    seam = []
    for side in (1, -1):
        loop = [ids[r, j if side > 0 else (20 - j) % 20] for r, j in LOOP]
        rows = [loop]
        for k in (1, 2, 3, 4, 5, 6):                                   # 6 = the hem turned in
            row = []
            for i in range(10):
                fl = (0.0, 0.0, 0.0, 0.0010, 0.0022, 0.0036, 0.0)[k] * (1 if i % 2 else -1)
                p3 = [(sleeve_pt(k, i, b, -fl) if k < 6 else cuff_pt(i, b)) * np.array([side, 1, 1]) for b in BUILDS]
                w = sleeve_w(k, i, p3[0]) if k < 6 else {('Left' if side > 0 else 'Right') + 'Arm': 1.0}
                row.append(m.add(p3, w))
            rows.append(row)
        for k in (0, 1, 2):
            for i, v in enumerate(rows[k]):
                m.line[v] = HOLE_LINE[i]
        seam.append(rows)
        for i, v in enumerate(rows[3]):                                # half way down the sleeve the line is back, on the inner side it stays thin
            m.line[v] = 0.35 + 0.65 * float(sstep(0.1, 0.6, hole_k(i)))
        vs = (0.0, 0.16, 0.34, 0.58, 0.78, 1.0)
        su = lambda v: [uvr('sleeve', i / 10, v) for i in range(11)]
        for k in range(5):
            m.strip(rows[k], su(vs[k]), rows[k + 1], su(vs[k + 1]), wrap=True, flip=side > 0)
        m.strip(rows[5], su(1.0), rows[6], su(0.94), wrap=True, flip=side > 0); m.inner |= set(rows[6])      # its own cloth, not the dark lining: that drew a black line round the arm
    settle_normals(m)
    return m


def settle_normals(m):
    """The normals round the shoulder stay right when the arm goes up (generic_player_shoulder.py settle)."""
    P = np.array(m.pos); N = m.normals(); joints = [J['Left' + k] for k in ('Shoulder', 'Arm', 'ForeArm')]; to = {}
    for b in range(3):
        for i, n in SHOULDER.settle(P[:, b], m.w, N[:, b], lambda p: m.normals(p[:, None])[:, 0], joints).items(): to.setdefault(i, [None] * 3)[b] = n
    twin = {tuple(np.round(p[0], 6)): i for i, p in enumerate(m.pos)}
    for i, n in to.items():
        m.nor[i] = np.array(n); j = twin.get(tuple(np.round(P[i, 0] * (-1, 1, 1), 6)))
        if j is not None and j != i: m.nor[j] = np.array(n) * (-1, 1, 1)


# ---------------------------------------------------------------- arms and hands (left; mirrored later)
def on_uarm(t):
    return J['LeftArm'] + D_UARM * t


def on_farm(t):
    return J['LeftForeArm'] + D_FARM * t


D_ELB = unit(D_UARM + D_FARM)


def arm_mesh():
    """Bare arm: biceps in front, triceps behind, the long bulge of the forearm outside below the elbow, a flat wrist.
    Three rings within 2 cm of the elbow, so it folds round at 130 degrees."""
    m = Mesh('arms')
    g = lambda b: bw(b, 0.28, 0.16)
    K = [  # centre, direction, radii front back outer inner, v
        (on_uarm(0.117), D_UARM, (0.0505, 0.0472, 0.0427, 0.0434), 0.091),      # it starts inside the lining of the sleeve (cuff_pt) and turns with it
        (on_uarm(0.140), D_UARM, (0.0555, 0.0515, 0.0468, 0.0465), 0.17),
        (on_uarm(L_UARM - 0.046), D_UARM, (0.0490, 0.0485, 0.0435, 0.0425), 0.26),
        (on_uarm(L_UARM - 0.020), unit(D_UARM * 2 + D_FARM), (0.0425, 0.0465, 0.0425, 0.0410), 0.33),
        (on_uarm(L_UARM), D_ELB, (0.0400, 0.0475, 0.0435, 0.0415), 0.39),
        (on_farm(0.020), unit(D_FARM * 2 + D_UARM), (0.0440, 0.0460, 0.0475, 0.0425), 0.45),
        (on_farm(0.055), D_FARM, (0.0500, 0.0445, 0.0520, 0.0440), 0.55),
        (on_farm(0.100), D_FARM, (0.0480, 0.0410, 0.0475, 0.0400), 0.66),
        (on_farm(0.155), D_FARM, (0.0395, 0.0345, 0.0365, 0.0320), 0.80),
        (on_farm(0.208), D_FARM, (0.0320, 0.0295, 0.0275, 0.0250), 0.92),
        (on_farm(L_FARM + 0.004), D_FARM, (0.0295, 0.0275, 0.0225, 0.0218), 1.00),
    ]
    st = [lambda b, c=c, d=d, r=r, k=k: (c, d, tuple(x * (bw(b, 0.21, 0.16) if k < 2 else g(b) if k < 8 else lerp(g(b), 1.0, 0.5)) for x in r), 2.1, None) for k, (c, d, r, v) in enumerate(K)]
    tube(m, st, 10, math.pi, 'arm', [k[3] for k in K], arm_w, order=-1)
    return m


def hand_frame():
    W = J['LeftHand']; f = unit(FINGER_TIP - W + D_FARM * 0.06)
    palm = np.array([-0.70, -0.70, -0.05]); palm = unit(palm - f * (palm @ f))
    th = np.cross(palm, f); th = th if th[2] > 0 else -th
    return W, f, palm, unit(th)


#   finger: place across the hand, how far it starts, length, radius, bend at the knuckle and at the two joints (deg), spread
FINGERS = (
    (0.76, 0.0835, 0.0700, 0.0092, 14, 26, 16, 0.075), (0.26, 0.0875, 0.0785, 0.0095, 17, 30, 18, 0.018),
    (-0.25, 0.0850, 0.0735, 0.0090, 22, 34, 20, -0.040), (-0.73, 0.0790, 0.0590, 0.0080, 27, 36, 22, -0.105),
)


def hand_mesh(name='hands', region='hand', fat=0.0, cuff=False):
    """A relaxed hand: a palm of ten points around, four fingers of three joints that bend a little more towards the little one, a thumb.
    The left half of the region is the back (one strip per finger), the right half the palm side."""
    m = Mesh(name); W, f, palm, th = hand_frame(); w = {'LeftHand': 1.0}
    #  along, half width, half thickness, curl (deg), arch of the back
    ST = [(-0.010, 0.0258, 0.0185, 0, 0.0), (0.026, 0.0325, 0.0180, 2, 0.003), (0.060, 0.0375, 0.0155, 6, 0.004), (0.088, 0.0378, 0.0118, 12, 0.004)]
    rows = []; path = []; prev = -0.010; p = W - f * 0.010
    for s, hw, ht, cur, arch in ST:
        a = math.radians(cur); d = f * math.cos(a) + palm * math.sin(a)
        p = p + d * (s - prev); prev = s; path.append((p.copy(), d))
    grow = lambda b: 1.05 * bw(b, 0.10, 0.06)
    across = (1.0, 0.52, 0.0, -0.52, -1.0)
    for k, (s, hw, ht, cur, arch) in enumerate(ST):
        c, d = path[k]; nb = np.cross(d, th); nb = nb if nb @ palm < 0 else -nb        # out of the back of the hand
        row = []
        for side, seq in ((1, across), (-1, across[::-1])):
            for x in seq:
                t = ht * (0.62 if abs(x) == 1 else 1.0) + (arch * (1 - x * x) if side > 0 else 0) + fat * (0.8 if side > 0 else 0.6)
                q3 = [c + d * (-0.007 * x * x if k == 3 and x < 0 else 0) + th * x * (hw + fat * 0.7) * grow(b) + nb * side * t * grow(b) for b in BUILDS]
                row.append(m.add(q3, norm_w({'LeftForeArm': 0.35, 'LeftHand': 0.65}) if k == 0 else w))
        rows.append(row)
    vs = (0.02, 0.18, 0.40, 0.56)
    def uv(k, i):
        if i < 5:
            return uvr(region, 0.02 + 0.46 * i / 4, vs[k])
        return uvr(region, 0.52 + 0.46 * (9 - i) / 4, vs[k])
    for k in range(3):
        for i in range(10):
            j = (i + 1) % 10
            ua = uv(k, i); ub = uv(k, j) if i not in (4, 9) else None
            if ub is None:                                             # the two edges of the hand: stay on the back side of the sheet
                e = 4 if i == 4 else 0
                ex = 0.03 if i == 4 else -0.02
                x = lambda kk, extra: uvr(region, 0.02 + 0.46 * e / 4 + extra, vs[kk])
                q = [(rows[k][i], x(k, 0 if i == 4 else ex)), (rows[k][j], x(k, ex if i == 4 else 0)), (rows[k + 1][j], x(k + 1, ex if i == 4 else 0)), (rows[k + 1][i], x(k + 1, 0 if i == 4 else ex))]
            else:
                q = [(rows[k][i], ua), (rows[k][j], ub), (rows[k + 1][j], uv(k + 1, j)), (rows[k + 1][i], uv(k + 1, i))]
            m.face(*q)
    kn = rows[3]                                                       # the end of the palm, between the roots of the fingers
    for i in range(4):
        m.face((kn[i], uv(3, i)), (kn[i + 1], uv(3, i + 1)), (kn[8 - i], uv(3, i + 1)), (kn[9 - i], uv(3, i)))
    # fingers: rings of six, 0 = thumb side, over the back to the little side, then the palm side
    c0, d0 = path[3]
    for n, (x, s0, ln, r, a0, a1, a2, sp) in enumerate(FINGERS):
        u0 = 0.02 + 0.115 * n + 0.012; u1 = 0.02 + 0.115 * (n + 1) - 0.012; steps = ((0.0, a0, 1.02), (0.46, a0 + a1 * 0.5, 0.97), (0.74, a0 + a1 + a2 * 0.5, 0.88), (0.94, a0 + a1 + a2, 0.66)); fv = (0.58, 0.74, 0.86, 0.95)
        ax = unit(f + th * sp); c3 = [c0 - d0 * (0.0880 - s0 + 0.006) + th * x * (0.0378 + fat * 0.7) * grow(b) for b in BUILDS]; prev = 0.0; rg = []
        bend = lambda deg: ax * math.cos(math.radians(deg)) + palm * math.sin(math.radians(deg))
        seg = ((0.0, 0), (0.46, a0), (0.74, a0 + a1), (0.94, a0 + a1 + a2), (1.0, a0 + a1 + a2))
        for k, (t, deg, k_) in enumerate(steps):
            d = bend(deg); run = bend(seg[k][1]) * (seg[k][0] - prev) * (ln + 0.006 + fat); prev = seg[k][0]; c3 = [c + run for c in c3]; nb = np.cross(d, th); nb = unit(nb if nb @ palm < 0 else -nb); sd = unit(np.cross(nb, d)); sd = sd if sd @ th > 0 else -sd; rr = r * k_ + fat * 0.62
            rg.append([m.add([c3[bi] + (sd * math.cos(q) * rr + nb * math.sin(q) * rr * (0.94 if math.sin(q) > 0 else 1.0)) * grow(b) for bi, b in enumerate(BUILDS)], w) for q in (2 * math.pi * i / 6 for i in range(6))])
        run = bend(a0 + a1 + a2) * 0.06 * (ln + 0.006 + fat) + bend(a0 + a1 + a2) * (0.0015 + fat * 0.3); tip = m.add([c + run for c in c3], w)
        lo = 0.52 - 0.02
        def fu(k, i, palmside):                                        # i = 0..3 across the strip
            q = u0 + (u1 - u0) * i / 3
            return uvr(region, q + (lo if palmside else 0), fv[k])
        for k in range(3):
            for i in range(6):
                j = (i + 1) % 6; ps = i >= 3; ia = (6 - i) if ps else i; ib = (6 - i - 1) if ps else i + 1
                m.face((rg[k][i], fu(k, ia, ps)), (rg[k][j], fu(k, ib, ps)), (rg[k + 1][j], fu(k + 1, ib, ps)), (rg[k + 1][i], fu(k + 1, ia, ps)))
        for i in range(6):
            j = (i + 1) % 6; ps = i >= 3; ia = (6 - i) if ps else i; ib = (6 - i - 1) if ps else i + 1
            m.face((rg[3][i], fu(3, ia, ps)), (rg[3][j], fu(3, ib, ps)), (tip, uvr(region, (u0 + u1) / 2 + (lo if ps else 0), 0.985)))
        for k in range(4):                                             # between two fingers there is no room for a line
            for i in range(6): m.line[rg[k][i]] = (0.25, 0.45, 0.65, 0.8)[k] if i in (0, 3) else (0.5, 0.8, 0.9, 0.9)[k]
        m.line[tip] = 0.9
    # thumb: three rings of six and a tip, rooted inside the palm
    c1, d1 = path[1]
    base = c1 + th * 0.0150 - f * 0.010 + palm * 0.005
    dirs = [unit(f * 0.62 + th * 0.62 + palm * 0.42), unit(f * 0.80 + th * 0.40 + palm * 0.42), unit(f * 0.95 + th * 0.10 + palm * 0.36), unit(f * 0.97 + th * 0.02 + palm * 0.34)]
    pts = [base, base + dirs[0] * 0.040]; pts += [pts[1] + dirs[1] * 0.030]; pts += [pts[2] + dirs[2] * 0.021]; pts += [pts[3] + dirs[2] * 0.006]
    rad = (0.0165, 0.0122, 0.0112, 0.0080); tr = []
    for k in range(4):
        d = dirs[min(k, 2)]; x = unit(np.cross(d, palm)); y = np.cross(x, d)
        tr.append([m.add([pts[k] + (x * math.cos(a) + y * math.sin(a)) * (rad[k] + fat * 0.7) * grow(b) for b in BUILDS], w) for a in (2 * math.pi * i / 6 for i in range(6))])
    tip = m.add([pts[4] + dirs[2] * fat] * 3, w)
    tu = lambda v: [uvr(region, 0.03 + 0.42 * i / 6, v) for i in range(7)]
    tv = (0.20, 0.33, 0.44, 0.52)
    for k in range(3):
        m.strip(tr[k], tu(tv[k]), tr[k + 1], tu(tv[k + 1]), wrap=True)
    m.fan(tr[3], tu(tv[3]), tip, uvr(region, 0.24, 0.55))
    for i in range(6):
        m.line[tr[0][i]] = 0.2
    if cuff:                                                           # glove cuff over the sleeve end
        K = [(on_farm(L_FARM - 0.034), (0.0400, 0.0390, 0.0330, 0.0330)), (on_farm(L_FARM - 0.004), (0.0385, 0.0375, 0.0305, 0.0305)), (W + f * 0.018, (0.0400, 0.0390, 0.0285, 0.0285))]
        st = [lambda b, c=c, r=r: (c, D_FARM, tuple(x * grow(b) for x in r), 2.2, None) for c, r in K]
        tube(m, st, 8, math.pi, region, (0.0, 0.10, 0.18), arm_w, order=-1)
    return m


def long_sleeve_mesh():
    """Keeper: the cloth goes on from inside the short sleeve to the wrist, with a few soft folds."""
    m = Mesh('gk_sleeves'); g = lambda b: bw(b, 0.27, 0.15)
    K = [
        (on_uarm(0.117), D_UARM, (0.0515, 0.0485, 0.0437, 0.0450), 0.0010, 0.089),
        (on_uarm(0.145), D_UARM, (0.0575, 0.0545, 0.0490, 0.0500), 0.0018, 0.18),
        (on_uarm(L_UARM - 0.024), unit(D_UARM * 2 + D_FARM), (0.0490, 0.0520, 0.0485, 0.0470), 0.0030, 0.32),
        (on_uarm(L_UARM), D_ELB, (0.0465, 0.0530, 0.0495, 0.0475), 0.0030, 0.39),
        (on_farm(0.024), unit(D_FARM * 2 + D_UARM), (0.0495, 0.0515, 0.0525, 0.0480), 0.0026, 0.46),
        (on_farm(0.062), D_FARM, (0.0540, 0.0490, 0.0550, 0.0480), 0.0024, 0.57),
        (on_farm(0.130), D_FARM, (0.0475, 0.0430, 0.0450, 0.0405), 0.0024, 0.73),
        (on_farm(0.205), D_FARM, (0.0375, 0.0355, 0.0320, 0.0310), 0.0010, 0.91),
        (on_farm(L_FARM - 0.012), D_FARM, (0.0335, 0.0320, 0.0270, 0.0265), 0.0, 1.00),
    ]
    st = [lambda b, c=c, d=d, r=r, k=k, f=f: (c, d, tuple(x * (bw(b, 0.21, 0.15) if k < 2 else g(b)) for x in r), 2.1, lambda i: f * (1 if (i + k) % 2 else -1)) for k, (c, d, r, f, v) in enumerate(K)]
    tube(m, st, 10, math.pi, 'arm', [k[4] for k in K], arm_w, order=-1)
    return m


# ---------------------------------------------------------------- shorts, legs, socks, boots
#        y, half width, front z, back z, n
PELVIS = [(1.0050, 0.1430, 0.0860, -0.1030, 2.3), (0.9440, 0.1580, 0.0940, -0.1160, 2.35), (0.8860, 0.1720, 0.1010, -0.1220, 2.4)]


def pelvis_pt(k, th, b):
    y, wx, zf, zb, n = PELVIS[k]; w = max(b, 0); s = max(-b, 0)
    wx *= 1 + 0.175 * w - 0.100 * s; zf = zf * (1 + 0.14 * w - 0.09 * s) + (0.034 if k == 0 else 0.022 if k == 1 else 0.006) * w; zb *= 1 + 0.15 * w - 0.08 * s
    e = 2.0 / n; sx = spow(math.sin(th), e); cz = spow(math.cos(th), e)
    dip = 0.012 * max(0.0, abs(math.cos(th)) ** 6) if k == 2 else 0.0
    return np.array([wx * sx, y - dip, -0.006 + (zf + 0.006) * cz if cz >= 0 else -0.006 - (zb + 0.006) * cz])


def on_thigh(t):
    return J['LeftUpLeg'] + (J['LeftLeg'] - J['LeftUpLeg']) * t


def on_shin(t):
    return J['LeftLeg'] + (J['LeftFoot'] - J['LeftLeg']) * t


def shorts_mesh():
    m = Mesh('shorts'); ids = {}
    for k in range(3):
        for j in range(TC):
            jj = j if j <= 10 else 20 - j; sx = 1 if j <= 10 else -1
            p3 = [pelvis_pt(k, 2 * math.pi * jj / TC, b) * np.array([sx, 1, 1]) for b in BUILDS]
            ids[k, j] = m.add(p3, hip_w(p3[0]))
    crotch = m.add([(0, 0.8420, -0.006)] * 3, norm_w({'Hips': 0.30, 'LeftUpLeg': 0.35, 'RightUpLeg': 0.35}))
    # uv: half a pair of shorts (front middle -> side -> back middle), both halves share it
    col = lambda j: (j if j <= 10 else 20 - j)
    uq = lambda c: 0.06 + 0.88 * c / 10
    vrow = lambda y: (1.0050 - y) / (1.0050 - 0.6760)
    for k in range(2):
        for j in range(TC):
            j2 = (j + 1) % TC
            a, b2 = (col(j), col(j2))
            m.face((ids[k + 1, j], uvr('shorts', uq(a), vrow(PELVIS[k + 1][0]))), (ids[k + 1, j2], uvr('shorts', uq(b2), vrow(PELVIS[k + 1][0]))),
                   (ids[k, j2], uvr('shorts', uq(b2), vrow(PELVIS[k][0]))), (ids[k, j], uvr('shorts', uq(a), vrow(PELVIS[k][0]))))
    for side in (1, -1):
        loop = [ids[2, j if side > 0 else (20 - j) % 20] for j in range(11)] + [crotch]
        rows = [loop]
        K = [(0.380, (0.0990, 0.1080, 0.0610, 0.1380), 0.0010), (0.560, (0.0940, 0.0990, 0.0680, 0.1180), 0.0026), (0.745, (0.0920, 0.0940, 0.0760, 0.1000), 0.0046), (0.670, (0.0790, 0.0810, 0.0640, 0.0820), 0.0)]
        for t, rad, fl in K:
            row = []
            for i in range(12):
                a = math.radians(150 - 30 * i)
                p3 = []
                for b in BUILDS:
                    f, o = frame(D_THIGH * np.array([0.7, 1, 0.6])); g = bw(b, 0.24, 0.14)
                    c = on_thigh(t) + np.array([0.012 * max(b, 0), 0, -0.004])
                    q = ringpt(c, f, o, a, tuple(x * g + fl * (1 if i % 2 else -1) for x in rad), 2.15)
                    q[0] = max(q[0], 0.0035)                          # the two legs touch but do not cross
                    p3.append(q * np.array([side, 1, 1]))
                w = hip_w(p3[0]) if t < 0.5 else {('LeftUpLeg' if side > 0 else 'RightUpLeg'): 1.0}
                row.append(m.add(p3, w))
            rows.append(row)
        us = [uq(i) for i in range(11)] + [1.0]
        def lu(k):
            out = []
            for i in range(13):
                y = 0.0
                if k == 0:
                    y = m.pos[loop[min(i, 11)]][0][1] if i < 12 else m.pos[crotch][0][1]
                    if i == 12: return out + [uvr('shorts', uq(0), vrow(m.pos[loop[0]][0][1]))]
                else:
                    y = on_thigh(K[k - 1][0])[1]
                out.append(uvr('shorts', us[i] if i < 12 else 0.0, vrow(y)))
            return out
        for k in range(3):
            ua = lu(k); ub = lu(k + 1)
            # the inside of the leg: the back half ends at u = 1, the front half starts at u = 0
            ua[12] = uvr('shorts', 0.0, vrow(m.pos[loop[0]][0][1] if k == 0 else on_thigh(K[k - 1][0])[1])); ub[12] = uvr('shorts', 0.0, vrow(on_thigh(K[k][0])[1]))
            for i in range(12):
                j = (i + 1) % 12
                if i == 11:                                            # last panel: from the inner seam to the front middle
                    q = [(rows[k][11], ua[12]), (rows[k][0], ua[0]), (rows[k + 1][0], ub[0]), (rows[k + 1][11], ub[12])]
                else:
                    q = [(rows[k][i], ua[i]), (rows[k][j], ua[i + 1]), (rows[k + 1][j], ub[i + 1]), (rows[k + 1][i], ub[i])]
                m.face(*(q if side < 0 else q[::-1]))
        lin = lambda v: [uvr('lining', 0.56 + 0.44 * i / 12, v, 1.0) for i in range(13)]
        m.strip(rows[3], lin(1.0), rows[4], lin(0.0), wrap=True, flip=side > 0); m.inner |= set(rows[4])
    return m


D_KNEE = unit(D_THIGH + D_SHIN)


def leg_mesh():
    """Thigh above the knee (the inner bulge a little lower than the outer), the knee cap, the hollow behind it; rings close together round the joint."""
    m = Mesh('legs'); g = lambda b: bw(b, 0.23, 0.14)
    K = [
        (on_thigh(0.600), D_THIGH, (0.0690, 0.0680, 0.0620, 0.0660), 0.00),
        (on_thigh(0.740), D_THIGH, (0.0670, 0.0650, 0.0605, 0.0645), 0.20),
        (on_thigh(0.850), D_THIGH, (0.0625, 0.0610, 0.0585, 0.0625), 0.34),
        (on_thigh(0.935), unit(D_THIGH * 2 + D_SHIN), (0.0560, 0.0550, 0.0530, 0.0545), 0.46),
        (on_shin(0.000), D_KNEE, (0.0590, 0.0490, 0.0530, 0.0525), 0.57),
        (on_shin(0.060), unit(D_THIGH + D_SHIN * 2), (0.0530, 0.0490, 0.0510, 0.0500), 0.67),
        (on_shin(0.135), D_SHIN, (0.0475, 0.0530, 0.0500, 0.0485), 0.80),
        (on_shin(0.230), D_SHIN, (0.0455, 0.0555, 0.0485, 0.0475), 1.00),
    ]
    st = [lambda b, c=c, d=d, r=r: (c, d, tuple(x * lerp(1.0, g(b), 1.0 if c[1] > 0.66 else 0.75) for x in r), 2.15, None) for c, d, r, v in K]
    rows, _ = tube(m, st, 10, math.pi, 'leg', [k[3] for k in K], leg_w, order=-1)
    # columns: 0 inner, 2-3 front, 5 outer, 7-8 back. In a sharp bend calf and thigh sink into each other and the outline copy showed as a dark sliver in the fold
    for k, (side, back) in enumerate(((1.0, 0.5), (0.85, 0.3), (0.6, 0.1), (0.35, 0.0), (0.2, 0.0), (0.2, 0.0), (0.25, 0.1), (0.45, 0.2))):
        for i in (0, 5, 6, 7, 8, 9):
            m.line[rows[k][i]] = side if i in (0, 5) else back
    return m


def sock_mesh():
    m = Mesh('socks'); g = lambda b: bw(b, 0.18, 0.13)
    K = [
        (0.215, (0.0480, 0.0530, 0.0490, 0.0480), 0.00),
        (0.190, (0.0570, 0.0620, 0.0580, 0.0570), 0.04),
        (0.262, (0.0560, 0.0660, 0.0590, 0.0580), 0.17),
        (0.275, (0.0505, 0.0640, 0.0555, 0.0545), 0.20),
        (0.390, (0.0490, 0.0745, 0.0605, 0.0600), 0.38),
        (0.500, (0.0465, 0.0685, 0.0560, 0.0565), 0.50),
        (0.620, (0.0440, 0.0545, 0.0480, 0.0475), 0.62),
        (0.810, (0.0385, 0.0410, 0.0380, 0.0372), 0.82),
        (1.000, (0.0380, 0.0440, 0.0350, 0.0350), 0.93),
        (1.200, (0.0400, 0.0460, 0.0330, 0.0330), 1.00),
    ]
    st = [lambda b, t=t, r=r: (on_shin(t) + np.array([0, 0, 0.018 * float(sstep(0.9, 1.2, t))]), D_SHIN if t < 0.95 else unit(D_SHIN + np.array([-0.06, -0.8, 0.16])), tuple(x * lerp(1.0, g(b), 1.0 - float(sstep(0.55, 0.95, t))) for x in r), 2.15, None) for t, r, v in K]
    rows, _ = tube(m, st, 10, math.pi, 'sock', [k[2] for k in K], leg_w, order=-1)
    for k in range(4):                                                 # the cuff presses into the thigh when the leg folds
        for i in range(10):
            m.line[rows[k][i]] = 0.0 if k == 0 else 0.25 if i in (6, 7, 8, 9) else 0.7
    m.inner |= set(rows[0])
    return m


def boot_mesh():
    """Loft from heel to toe: three points under, a sole edge, two up the side, one on top."""
    m = Mesh('boots')
    A = J['LeftFoot']; ax = unit([TOE_TIP[0] - A[0], 0, TOE_TIP[2] - A[2]]); lat = np.cross([0, 1, 0], ax); lat = lat if lat[0] > 0 else -lat
    o = np.array([A[0], 0, A[2]])
    #  along, half width out, in, height, sole lift, side fullness. A slim, low toe; the sole stands 9 mm up on its studs
    K = [
        (-0.0740, 0.0205, 0.0205, 0.0640, 0.0130, 0.92), (-0.0590, 0.0300, 0.0292, 0.1040, 0.0095, 0.98), (-0.0120, 0.0352, 0.0340, 0.1230, 0.0090, 1.0), (0.0400, 0.0352, 0.0338, 0.1080, 0.0120, 0.98),
        (0.0850, 0.0388, 0.0360, 0.0770, 0.0115, 0.97), (0.1320, 0.0428, 0.0375, 0.0565, 0.0090, 0.97), (0.1750, 0.0368, 0.0335, 0.0440, 0.0110, 0.97), (0.2010, 0.0215, 0.0225, 0.0350, 0.0165, 1.0),
    ]
    # around: (side -1 inner .. +1 outer, height part) ; first three lie under the sole
    AR = [(-0.86, 'b'), (0.0, 'b'), (0.86, 'b'), (1.0, 'e'), (0.97, 0.55), (0.60, 0.90), (0.0, 1.0), (-0.60, 0.90), (-0.97, 0.55), (-1.0, 'e')]
    toe = J['LeftToeBase']
    def wt(p, s):
        t = float(sstep(-0.028, 0.030, (p - toe) @ ax)); up = float(sstep(0.060, 0.115, p[1])) * 0.35 * float(1 - sstep(0.03, 0.09, s))
        return norm_w({'LeftToeBase': t, 'LeftFoot': (1 - t) * (1 - up), 'LeftLeg': (1 - t) * up})
    rows = []
    for s, wo, wi, h, lift, full in K:
        row = []
        for side, hh in AR:
            w = (wo if side >= 0 else wi)
            y = lift if hh == 'b' else lift + 0.0110 if hh == 'e' else lift + 0.0110 + (h - 0.0110 - lift) * hh
            narrow = full if isinstance(hh, float) else 1.0
            p3 = [o + ax * s + lat * side * w * narrow * bw(b, 0.05, 0.03) + np.array([0, y, 0]) for b in BUILDS]
            row.append(m.add(p3, wt(p3[0], s)))
        rows.append(row)
    s0, s1 = K[0][0], K[-1][0] + 0.012
    U = lambda k: 0.03 + 0.94 * (K[k][0] - s0) / (s1 - s0)
    upper = [2, 3, 4, 5, 6, 7, 8, 9, 0]; vv = [0.0, 0.10, 0.24, 0.38, 0.50, 0.62, 0.76, 0.90, 1.0]
    for k in range(len(K) - 1):
        m.strip([rows[k][i] for i in upper], [uvr('boot', U(k), v) for v in vv], [rows[k + 1][i] for i in upper], [uvr('boot', U(k + 1), v) for v in vv])
        su = lambda kk: [uvr('sole', U(kk), v) for v in (0.0, 0.5, 1.0)]
        m.strip(rows[k][:3], su(k), rows[k + 1][:3], su(k + 1))
    for k, s, h, flip in ((0, K[0][0] - 0.0085, 0.0300, True), (len(K) - 1, K[-1][0] + 0.0120, 0.0245, False)):
        c = m.add([o + ax * s + np.array([0, h, 0]) for b in BUILDS], wt(o + ax * s, s))
        uc = uvr('boot', 0.0 if flip else 1.0, 0.5)
        ring = [rows[k][i] for i in upper]
        m.fan(ring, [uvr('boot', U(k), v) for v in vv], c, uc, wrap=False, flip=flip)
        m.fan(rows[k][:3], [uvr('sole', U(k), v) for v in (0.0, 0.5, 1.0)], c, uvr('sole', 0.0 if flip else 1.0, 0.5), wrap=False, flip=flip)
    fix_winding(m)
    # studs: four under the ball of the foot, two under the heel. Four sides each, thinner towards the ground
    for s, side in ((0.142, 1), (0.142, -1), (0.086, 1), (0.086, -1), (-0.040, 1), (-0.040, -1)):
        k = next(i for i in range(len(K) - 1) if K[i + 1][0] > s); f = (s - K[k][0]) / (K[k + 1][0] - K[k][0]); half = lerp(K[k][1 if side > 0 else 2], K[k + 1][1 if side > 0 else 2], f); lift = lerp(K[k][4], K[k + 1][4], f)
        c = o + ax * s + lat * side * half * 0.60; q = lambda r, y: [m.add([c + ax * u * r + lat * v * r + np.array([0, y, 0]) for b in BUILDS], wt(c, s)) for u, v in ((1, 1), (1, -1), (-1, -1), (-1, 1))]
        a, b = q(0.0078, lift + 0.0015), q(0.0046, 0.0006); uv = [uvr('sole', 0.5, 0.1)] * 5; turn = float(np.cross(ax, lat)[1]) < 0
        m.strip(a, uv, b, uv, wrap=True, flip=turn); m.face(*[(v, uv[0]) for v in (b[::-1] if turn else b)])
        for v in a + b:
            m.line[v] = 0.0
    return m


def fix_winding(m):
    """Turn a whole piece if it faces inwards (signed volume of its faces about its own middle)."""
    P = np.array(m.pos)[:, 0]; c = P.mean(0); vol = 0.0
    whole = Mesh(m.name); whole.pos = m.pos; whole.faces = m.faces + getattr(m, 'under', [])   # an open crown has no volume
    for t in whole.tris():
        a, b, d = (P[v[0]] - c for v in t); vol += float(np.dot(a, np.cross(b, d)))
    if vol < 0:
        m.faces = [f[::-1] for f in m.faces]
    return m


def body_parts():
    """All body meshes by name. Left-only pieces are mirrored here."""
    head = fix_winding(head_mesh()); ear = fix_winding(ear_mesh()); ear.mirror(); head.merge(ear)
    out = {'head': head, 'shirt': shirt_mesh(), 'shorts': shorts_mesh()}
    for fn, key in ((arm_mesh, 'arms'), (hand_mesh, 'hands'), (leg_mesh, 'legs'), (sock_mesh, 'socks'), (boot_mesh, 'boots'), (long_sleeve_mesh, 'gk_sleeves')):
        m = fix_winding(fn()); m.mirror(); m.name = key; out[key] = m
    g = fix_winding(hand_mesh('gk_gloves', 'glove', fat=0.0060, cuff=True)); g.mirror(); out['gk_gloves'] = g
    return out
