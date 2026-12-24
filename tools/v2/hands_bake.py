#!/usr/bin/env python3
"""HANDS: gives a person of the 3D edition real hands: one good hand made here by code (palm, four fingers, thumb, at most 420 triangles), sewn to the wrist of the body in place of the old lump,
painted into free places of the body's own picture, with three joints: <Side>HandFingers1 (the knuckles), <Side>HandFingers2 (the middle joints), <Side>HandThumb.
  python3 tools/v2/hands_bake.py [--ref 8ec2d3e] [--from dir] [--out dir] [ids...]     reads <id>.glb as git has it (at --ref) or from a folder, writes assets/v2/char3d/<id>.glb (or into --out). Can be run again after every change.
--ref is the last commit in which the bodies still had their old lumps (a body that already has its hands must never be the source: the default stays 8ec2d3e; in a shallow clone fetch it first). A body made anew: --from <folder with the new body>.
SPEC below: one line a body. src/v2/char3d/hands.js bends the joints. docs/v2/ANIM_LIBRARY.md, section HANDS. Look at a hand with tools/v2/hands_look.py.
Canonical hand (all lengths in L = wrist to the tip of the middle finger): x = out of the back of the hand, y = towards the fingers, z = towards the thumb. The left hand is its mirror image in x.
Joint frames: z = the joint's own axis (fingers), so a bend is a turn about z: + closes the right hand, - the left one. The thumb's frame is the canonical one.
"""
import io, json, os, struct, subprocess, sys
import numpy as np
from PIL import Image, ImageFilter
HERE = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); DIR = os.path.join(HERE, 'assets/v2/char3d')
# cut = where the old lump is taken off, metres from the hand joint along the hand [right, left] · kind: skin | glove | half (glove without finger ends) · broad, thick, finger = the hand's breadth, depth and the fingers' width
# against the plain hand · len = hand length as a share of the body's height · mix = how far the hand follows the old lump's direction (0 = straight on from the forearm)
D0 = dict(cut=[0.025, 0.025], kind='skin', broad=1.0, thick=1.0, finger=1.0, len=0.107, mix=0.3, nail=1.0, age=0.0, warm=1.0)
# keep their old hands: mirror_maid (an iron fist inside a wide cuff), the skeletons, the beasts, the queen
SPEC = {
    'kael': dict(cut=[0.028, 0.03], kind='half', broad=1.08, thick=1.12, finger=1.10, run=0.09),
    'sera': dict(cut=[0.036, 0.04], kind='glove', broad=0.95, thick=0.95, finger=0.94, len=0.105),
    'marta': dict(cut=[0.02, 0.02], broad=1.08, thick=1.15, finger=1.12),
    'hadwin': dict(cut=[0.012, 0.012], kind='glove', broad=1.12, thick=1.15, finger=1.14, tuck=0.6),
    'hadwin1': dict(cut=[0.012, 0.012], kind='glove', broad=1.12, thick=1.15, finger=1.14, tuck=0.6),
    'agnes': dict(cut=[0.034, 0.034], broad=0.94, thick=0.95, finger=0.92, len=0.105, run=0.10),
    'nun': dict(cut=[0.038, 0.038], broad=0.96, thick=0.98, finger=0.94, len=0.105),
    'nun_old': dict(cut=[0.038, 0.038], broad=0.93, thick=0.88, finger=0.88, len=0.105, age=1.0),
    'nun_young': dict(cut=[0.015, 0.015], broad=0.92, thick=0.95, finger=0.92, len=0.105),
    'alberto': dict(cut=[0.025, 0.035], broad=1.0, thick=0.95, finger=0.96, age=0.9),
    'elise': dict(cut=[0.03, 0.03], kind='half', broad=0.94, thick=0.98, finger=0.96, len=0.105),
    'edmund': dict(cut=[0.025, 0.025], kind='half', broad=1.04, thick=1.05, finger=1.04, age=0.6, run=0.10),
    'camilla': dict(cut=[0.037, 0.05], broad=0.92, thick=0.9, finger=0.9, len=0.107, left=dict(kind='glove')),
    'villager_m': dict(cut=[0.012, 0.012], broad=1.1, thick=1.12, finger=1.12),
    'villager_f': dict(cut=[0.02, 0.02], broad=0.98, thick=1.0, finger=0.98),
    'lotte': dict(cut=[0.03, 0.03], kind='half', broad=0.94, thick=0.98, finger=0.96, len=0.105),
    'rook': dict(cut=[0.025, 0.025], kind='glove', broad=1.0, thick=1.0, finger=1.0),
    'elsebeth': dict(skin=[218, 172, 162], cut=[0.045, 0.047], broad=0.92, thick=0.92, finger=0.9, run=0.08),
    'elsebeth_old': dict(skin=[126, 108, 110], cut=[0.045, 0.047], broad=0.92, thick=0.88, finger=0.88, run=0.08, age=0.6, warm=0.5),
    'ghost_nun': dict(cut=[0.036, 0.036], broad=0.95, thick=0.92, finger=0.92, warm=0.2),
    'chain_smith': dict(cut=[0.03, 0.03], broad=1.3, thick=1.35, finger=1.32, age=0.3),   # PIECE 4 (BODIES2): --from a folder with the body after cloth_bake.py
    'greta': dict(cut=[0.03, 0.03], broad=1.02, thick=1.04, finger=1.02, age=0.6, len=0.106),
    'osvin': dict(cut=[0.03, 0.03], broad=1.12, thick=1.12, finger=1.12, age=0.9),   # PIECE 4: --from tools/v2/gen4/bodies
}
NC = {5120: ('i1', 1), 5121: ('u1', 1), 5122: ('i2', 2), 5123: ('u2', 2), 5125: ('u4', 4), 5126: ('f4', 4)}; NT = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
unit = lambda v: v / (np.linalg.norm(v) + 1e-12)
ease = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

# ───────────────────────── the hand ─────────────────────────
KN = [(0.530, 0.168), (0.547, 0.056), (0.527, -0.056), (0.490, -0.160)]            # knuckles (y, z): index, middle, ring, little
FLEN = [0.423, 0.46, 0.432, 0.354]; FAN = [4.5, 1.0, -3.0, -8.0]; PHA = [(0.52, 0.27), (0.475, 0.30), (0.49, 0.29), (0.555, 0.24)]; BEND = [(15, 25, 18), (20, 30, 18), (26, 35, 18), (32, 40, 18)]
THUMB = [(-0.020, 0.15, 0.085), (-0.066, 0.350, 0.250), (-0.086, 0.485, 0.335), (-0.104, 0.625, 0.395)]   # the thumb's root, its two joints, its tip
TH_NAIL = unit(np.array([0.55, -0.45, 0.72]))                                       # which way the thumb's nail looks at rest
GRIP = (-0.165, 0.470, 0.0)                                                         # the middle of a handle in this hand (hands.js fistOf, GRIPS in game/cast.js)
def finger_line(i):
    y, z = KN[i]; a = np.radians(FAN[i]); f, (p1, p2) = FLEN[i], PHA[i]; ln = [f * p1, f * p2, f * (1 - p1 - p2)]; P = [np.array([0.004, y, z])]; dirs = []; b = 0.0
    for k in range(3):
        b += np.radians(BEND[i][k]); dirs.append(np.array([-np.sin(b), np.cos(b) * np.cos(a), np.cos(b) * np.sin(a)])); P.append(P[-1] + dirs[-1] * ln[k])
    return np.array(P), np.array(dirs), np.array([0, -np.sin(a), np.cos(a)])        # joints, directions, the finger's own axis (towards the thumb)
class Mesh:
    """parts: 0 palm, 1..4 fingers, 5 thumb. uv is (part, round 0..1, along 0..1)"""
    def __init__(s): s.p = []; s.w = []; s.uv = []; s.t = []; s.part = []; s.n = []
    def v(s, p, w, part, u, vv, n=None): s.p.append(np.asarray(p, float)); s.w.append(w); s.part.append(part); s.uv.append((u, vv)); s.n.append(n); return len(s.p) - 1
    def strip(s, A, B, ua, ub):
        """triangles between two open rows of vertices (first = last up to the seam), walked by their round-values"""
        i = j = 0
        while i < len(A) - 1 or j < len(B) - 1:
            if j == len(B) - 1 or (i < len(A) - 1 and ua[i + 1] <= ub[j + 1]): s.t.append((A[i], A[i + 1], B[j])); i += 1
            else: s.t.append((A[i], B[j + 1], B[j])); j += 1
H1, F1, F2, TH = 0, 1, 2, 3
def build(S, loop, L):
    """loop: the cut's edge in canonical coordinates / L (n x 3), its normals; returns the mesh. Rounds: 0 = little finger's side, 0.25 = back, 0.5 = thumb's side, 0.75 = palm"""
    M = Mesh(); br, th, fw = S['broad'], S['thick'], S['finger']; lp, ln = loop; ctr = np.array([(lp[:, 0].min() + lp[:, 0].max()) / 2, 0, (lp[:, 2].min() + lp[:, 2].max()) / 2]); rx, rz = np.ptp(lp[:, 0]) / 2, np.ptp(lp[:, 2]) / 2
    rnd = lambda p, a, b: (np.arctan2(p[0] / a, -p[2] / b) / (2 * np.pi)) % 1.0
    # the cut's own edge again, with the hand's picture
    ang = np.array([rnd(p - ctr, rx, rz) for p in lp]); o = np.argsort(ang); A = []; ua = []
    for k in o: A.append(M.v(lp[k], ('loop', k), 0, ang[k], 0.0, ln[k])); ua.append(ang[k])
    k = o[0]; A.append(M.v(lp[k], ('loop', k), 0, ang[k] + 1, 0.0, ln[k])); ua.append(ang[k] + 1)
    # wrist and palm: rings of twelve. (y, half breadth, half depth, middle in x and z, hollow of the palm)
    def ring(y, bz, bx, cx, cz, hollow, v, n=12):
        R = []; U = []
        for i in range(n + 1):
            a = i / n * 2 * np.pi; c, sn = -np.cos(a), np.sin(a); e = 0.80; z = np.sign(c) * abs(c) ** e * bz + cz; x = np.sign(sn) * abs(sn) ** e * bx + cx
            if sn < 0: x += hollow * bx * (abs(sn) ** 3)
            R.append(M.v((x, y, z), {H1: 1.0}, 0, i / n, v)); U.append(i / n)
        return R, U
    wz, wx = 0.160 * (0.5 + 0.5 * br), 0.110 * (0.4 + 0.6 * th); m = S.get('tuck', 0.35); W, uw = ring(0.075, wz * (1 - m) + rz * m, wx * (1 - m) + rx * m, ctr[0] * 0.6, ctr[2] * 0.6, 0.0, 0.16)
    P, up = ring(0.30, 0.208 * br, 0.092 * th, 0.0, 0.010, 0.36, 0.56)
    M.strip(A, W, ua, uw)
    M.strip(W, P, uw, up)
    # the knuckles: border points between the fingers, middle points on them; back row from the little finger to the index, palm row back again
    FL = [finger_line(i) for i in range(4)]; zb = [KN[0][1] + 0.052, (KN[0][1] + KN[1][1]) / 2, (KN[1][1] + KN[2][1]) / 2, (KN[2][1] + KN[3][1]) / 2, KN[3][1] - 0.050]; yb = [KN[0][0] + 0.015, 0.578, 0.578, 0.548, KN[3][0] + 0.012]
    X = 0.5 * 0.15 * th; back = {}; palm = {}
    for i in range(5): edge = i in (0, 4); back[i] = (X * (0.42 if edge else 0.52), yb[i], zb[i] * br); palm[i] = (-X * (0.50 if edge else 0.62), yb[i] + 0.012, zb[i] * br)
    Cb = [(X * 1.10, KN[i][0] + 0.004, KN[i][1] * br) for i in range(4)]; Cp = [(-X * 1.02, KN[i][0] + 0.052, KN[i][1] * br - 0.0) for i in range(4)]
    seq = [back[4], Cb[3], back[3], Cb[2], back[2], Cb[1], back[1], Cb[0], back[0], palm[0], Cp[0], palm[1], Cp[1], palm[2], Cp[2], palm[3], Cp[3], palm[4]]; wk = [0.5] * 9 + [0.4] * 9
    uk = [0.02 + 0.46 * i / 8 for i in range(9)] + [0.52 + 0.46 * i / 8 for i in range(9)] + [1.02]
    K = [M.v(p, {H1: 1 - w, F1: w}, 0, u, 1.0) for p, w, u in zip(seq + [seq[0]], wk + [wk[0]], uk)]
    M.strip(P, K, up, uk)
    # the fingers: six sides, round 0 = palm side, 0.25 = towards the thumb, 0.5 = back, 0.75 = towards the little finger
    def tube(part, rings, tip, base=None, wbase=None):
        rows = []
        if base is not None: rows.append([M.v(p, wbase[k], part, k / 6, 0.0) for k, p in enumerate(base + [base[0]])])
        for c, d, nb, sd, rw, rh, v, w in rings:
            r = []
            for k in range(7): a = k / 6 * 2 * np.pi; r.append(M.v(c - nb * np.cos(a) * rh + sd * np.sin(a) * rw, w, part, k / 6, v))
            rows.append(r)
        q = [k / 6 for k in range(7)]
        for a, b in zip(rows, rows[1:]): M.strip(a, b, q, q)
        T = M.v(tip[0], tip[1], part, 0.5, 1.0); e = rows[-1]
        for k in range(6): M.t.append((e[k], e[k + 1], T))
    for i in range(4):
        J, dr, sd = FL[i]; J = J.copy(); J[:, 2] += KN[i][1] * (br - 1); f = FLEN[i]; p1, p2 = PHA[i]; w0 = 0.0525 * fw * (0.93 if i == 3 else 1.0); w1 = 0.0410 * fw * (0.93 if i == 3 else 1.0); nb = lambda d: np.cross(sd, d) * -1   # nb = out of the finger's back
        g = 0.036; R = []
        def rg(c, d, k, v, w, up=1.0): R.append((c, d, nb(d), sd, (w0 + (w1 - w0) * k), (w0 + (w1 - w0) * k) * up, v, w))
        rg(J[0] + dr[0] * f * p1 * 0.42, dr[0], 0.15, p1 * 0.42, {F1: 1.0}); rg(J[1] - dr[0] * g, dr[0], 0.38, p1 - g / f, {F1: 1.0}, 1.04); rg(J[1] + dr[1] * g, dr[1], 0.42, p1 + g / f, {F2: 1.0}, 1.04)
        rg(J[2], unit(dr[1] + dr[2]), 0.72, p1 + p2, {F2: 1.0}, 0.97); rg(J[3] - dr[2] * 0.030, dr[2], 1.0, 1 - 0.03 / f, {F2: 1.0}, 0.86)
        b = [Cp[i], palm[i], back[i], Cb[i], back[i + 1], palm[i + 1]]; wb = [{H1: 0.6, F1: 0.4}] * 2 + [{H1: 0.5, F1: 0.5}] * 3 + [{H1: 0.6, F1: 0.4}] * 2
        tube(1 + i, R, (J[3] + nb(dr[2]) * -0.004, {F2: 1.0}), b, wb)
    # the thumb: its root sits inside the palm
    T = [np.array(p) * np.array([1, 1, br]) for p in THUMB]; d = [unit(T[k + 1] - T[k]) for k in range(3)]; R = []
    for c, dd, a, h, v, w in [(T[0] + d[0] * 0.02, d[0], 0.098, 0.070 * th, 0.0, {H1: 1.0}), (T[1], unit(d[0] + d[1]), 0.068, 0.058 * (0.4 + 0.6 * th), 0.40, {H1: 0.5, TH: 0.5}), (T[2], unit(d[1] + d[2]), 0.0500, 0.044, 0.68, {TH: 1.0}), (T[3] - d[2] * 0.034, d[2], 0.0425, 0.033, 0.94, {TH: 1.0})]:
        n = unit(TH_NAIL - dd * (TH_NAIL @ dd)); sd = np.cross(n, dd); R.append((c, dd, n, sd, a * fw, h * (fw if v else 1), v, w))
    tube(5, R, (T[3], {TH: 1.0}))
    J1 = np.mean([FL[i][0][0] * np.array([1, 1, br]) for i in range(4)], 0) + np.array([-0.004, 0.002, 0]); a1 = unit((np.array([0, KN[0][0], KN[0][1] * br]) - np.array([0, KN[3][0], KN[3][1] * br])))
    q = np.array([FL[i][0][1] + np.array([0, 0, KN[i][1] * (br - 1)]) for i in range(4)]); J2 = q.mean(0); a2 = unit(np.linalg.svd(q - J2)[2][0]); a2 = a2 if a2[2] > 0 else -a2
    # winding: every part looks outwards from its own middle line · normals: smooth over places, not over seams of the picture; the cut's edge keeps the body's own
    M.p = np.array(M.p); part = np.array(M.part); tri = np.array(M.t)
    for k in range(6):
        sel = (part[tri] == k).all(1) if k else (part[tri] == 0).all(1); a, b, c = (M.p[tri[sel, j]] for j in range(3)); mid = (a + b + c) / 3
        if k == 0: axis = np.stack([0 * mid[:, 0], mid[:, 1], 0 * mid[:, 2]], 1)
        else: line = FL[k - 1][0] + np.array([[0, 0, KN[k - 1][1] * (br - 1)]]) if k < 5 else np.array(T); fine = np.concatenate([line[q] + (line[q + 1] - line[q]) * np.linspace(0, 1, 9)[:, None] for q in range(len(line) - 1)]); axis = fine[((mid[:, None] - fine[None]) ** 2).sum(2).argmin(1)]
        if (np.cross(b - a, c - a) * (mid - axis)).sum() < 0: tri[sel] = tri[sel][:, ::-1]
    key = np.unique(np.round(M.p * 1e5).astype(int), axis=0, return_inverse=True)[1].ravel(); nn = np.zeros((key.max() + 1, 3)); a, b, c = (M.p[tri[:, j]] for j in range(3)); fn = np.cross(b - a, c - a)
    for j in range(3):   # weighted by the corner's angle
        p, q, r = (M.p[tri[:, (j + e) % 3]] for e in range(3)); u, w = q - p, r - p; an = np.arccos(np.clip((u * w).sum(1) / (np.linalg.norm(u, axis=1) * np.linalg.norm(w, axis=1) + 1e-12), -1, 1)); np.add.at(nn, key[tri[:, j]], fn / (np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12) * an[:, None])
    N = nn[key]; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
    for i, n in enumerate(M.n):
        if n is not None: N[i] = n
    return M.p, N, tri, part, np.array(M.uv), M.w, dict(F1=(J1, a1), F2=(J2, a2), TH=(np.array(THUMB[1]) * np.array([1, 1, br]), np.array([0, 0, 1.0])))

# ───────────────────────── the picture ─────────────────────────
def noise(h, w, cell, rng):
    g = rng.random((int(h / cell) + 3, int(w / cell) + 3)).astype(np.float32); return np.asarray(Image.fromarray(g).resize((int(g.shape[1] * cell), int(g.shape[0] * cell)), Image.BICUBIC))[:h, :w] * 2 - 1
SIZE = [(1.12, 0.60)] + [(0.29, 0.47)] * 3 + [(0.27, 0.40), (0.33, 0.56)]   # each part's place in the picture (round, along), in L
def paint(part, w, h, m, S, C, edge, rng):
    """one part, w x h texels (round x along) with m texels of margin on every side -> colours 0..255. C = { skin, glove }; edge = colours round the cut (n x 3, by round)"""
    X, Y = np.meshgrid((np.arange(w) + 0.5 - m) / (w - 2 * m), (np.arange(h) + 0.5 - m) / (h - 2 * m)); r = X % 1.0; v = np.clip(Y, 0, 1); px = 1.0 / (h - 2 * m)
    line = lambda x, c, wd: np.exp(-((x - c) / wd) ** 2); kind, age = S['kind'], S['age']
    n1, n2 = noise(h, w, max(4, w / 5), rng), noise(h, w, max(2, w / 14), rng); skin = np.ones((h, w, 1)) * C['skin']; dark = np.array([0.60, 0.44, 0.40]); red = np.array([1.03, 0.86, 0.83]); warm = S['warm']
    def mul(col, k, f): return col * (1 - k[..., None] * (1 - np.asarray(f)))
    back = 0.5 if part else 0.25; db = np.abs((r - back + 0.5) % 1 - 0.5); dp = 0.5 - db   # how far from the back's middle line, from the palm's
    f = FLEN[part - 1] if 0 < part < 5 else 0.5; j1, j2 = ((PHA[part - 1][0], sum(PHA[part - 1])) if 0 < part < 5 else (0.40, 0.68)); on_back, on_palm = ease(0.30, 0.14, db), ease(0.26, 0.10, dp)
    # skin
    s = skin * (1 + 0.035 * n1 + 0.02 * n2)[..., None]; s = mul(s, on_palm * 0.55, [1.06, 0.93, 0.92])
    if part:
        k = on_back * (line(v, j1, 0.055) + 0.6 * line(v, j2, 0.05)); s = mul(s, np.clip(k, 0, 1) * 0.55 * warm, red); s = mul(s, ease(0.80, 1.0, v) * 0.6 * warm, red)
        for c, a in ((j1, 1.0), (j2, 0.75)) if part < 5 else ((j2, 1.0),):
            for d in (-1.7, 0, 1.7): s = mul(s, on_back * line(v, c + d * 0.017, 0.0085) * (0.30 + 0.25 * age) * a, dark)
            s = mul(s, on_palm * line(v, c, 0.012) * 0.5, dark)
        s = mul(s, on_palm * line(v, 0.05, 0.02) * 0.4, dark); s = mul(s, line(db, 0.26, 0.06) * 0.16, dark)   # between the fingers
        if part < 5: s = mul(s, ease(0.34, 0.02, v) * ease(0.10, 0.24, db) * 0.42, dark)
        c, hw, lo, hi = 0.0, 0.112, 0.775 if part < 5 else 0.76, 0.975; q = np.maximum((db / hw) ** 2.6, 0) + (np.abs((v - (lo + hi) / 2) / ((hi - lo) / 2))) ** 3.2; nail = ease(1.12, 0.86, q)   # the nail: a pale shield with a darker bed round it
        s = mul(s, np.exp(-((q - 1.12) / 0.30) ** 2) * 0.42 * S['nail'], dark); nc = C['skin'] * np.array([1.06, 0.97, 0.97]) + np.array([12, 12, 13]); nc = nc + np.array([16, 18, 18]) * line(db, 0.02, 0.05)[..., None] + np.array([20, 24, 24]) * ease(0.925, 0.955, v)[..., None] - np.array([10, 14, 12]) * ease(0.86, 0.80, v)[..., None]
        s = s * (1 - (nail * S['nail'])[..., None]) + nc * (nail * S['nail'])[..., None]
    else:
        z = np.where(r < 0.5, (r - 0.02) / 0.46, (0.98 - r) / 0.46)   # 0 = little finger's side .. 1 = thumb's side, on the back and on the palm
        bk, pm = ease(0.0, 0.05, r) * ease(0.5, 0.45, r), ease(0.5, 0.56, r) * ease(1.0, 0.94, r)
        for i in range(4):
            c = (3 - i) * 0.25 + 0.125; s = mul(s, bk * line(z, c, 0.07) * line(v, 0.96, 0.07) * 0.5 * warm, red); s = mul(s, bk * line(z, c, 0.028) * ease(0.35, 0.6, v) * ease(1.0, 0.85, v) * (0.0 + 0.30 * age), [1.12, 1.1, 1.08])   # knuckles, sinews
            if i < 3: s = mul(s, bk * line(z, (3 - i) * 0.25, 0.045) * ease(0.55, 1.0, v) * 0.30, dark)
        if age: s = mul(s, bk * line(z, 0.45 + 0.18 * np.sin(v * 7), 0.03) * ease(0.1, 0.4, v) * 0.35 * age, [0.75, 0.80, 0.98])
        for a, b_, c, t in ((0.95, 0.74, 0.30, 0.020), (0.98, 0.62, 0.42, 0.020)): s = mul(s, pm * line(v, a - (a - b_) * (z if t else z) + 0.05 * np.sin(z * 3), t) * ease(0.02, 0.2, z) * 0.26, dark)   # the lines of the palm
        s = mul(s, pm * np.exp(-((np.sqrt(((z - 1.0) / 0.52) ** 2 + ((v - 0.42) / 0.42) ** 2) - 1) / 0.055) ** 2) * ease(0.98, 0.8, v) * 0.27, dark); s = mul(s, pm * line(z, 0.45, 0.22) * line(v, 0.66, 0.22) * 0.18, dark)
    out = s
    if kind != 'skin':
        g = np.ones((h, w, 1)) * C['glove']; pale = C['glove'].mean() > 110; dk = np.array([0.66, 0.66, 0.70]) if pale else np.array([0.45, 0.42, 0.42]); lt = [1.10, 1.10, 1.09] if pale else [1.75, 1.68, 1.62]; g = g * (1 + (0.035 if pale else 0.13) * n1 + (0.02 if pale else 0.08) * n2)[..., None]
        g = mul(g, on_palm * 0.6 if part else ease(0.5, 0.58, r) * ease(1.0, 0.92, r) * 0.6, [0.88] * 3)
        if part:
            for c, a in ((j1, 1.0), (j2, 0.7)) if part < 5 else ((j2, 0.8),):
                for d in (-2, 0, 2): g = mul(g, on_back * line(v + 0.012 * n2, c + d * 0.02, 0.011) * 0.42 * a, dk); g = mul(g, on_back * line(v + 0.012 * n2, c + (d + 1) * 0.02, 0.010) * 0.45 * a, lt)
                g = mul(g, on_palm * line(v, c, 0.018) * 0.55, dk)
            g = mul(g, line(db, 0.255, 0.018) * 0.65, dk); g = mul(g, line(db, 0.225, 0.016) * 0.35, lt); g = mul(g, ease(0.34, 0.02, v) * ease(0.10, 0.24, db) * 0.5, dk); g = mul(g, on_back * line(db, 0.03, 0.06) * line(v, 0.9, 0.14) * 0.4, lt)
        else:
            z = np.where(r < 0.5, (r - 0.02) / 0.46, (0.98 - r) / 0.46); bk, pm = ease(0.0, 0.05, r) * ease(0.5, 0.45, r), ease(0.5, 0.56, r) * ease(1.0, 0.94, r)
            for i in range(4):
                c = (3 - i) * 0.25 + 0.125; g = mul(g, bk * line(z, c, 0.06) * line(v, 0.95, 0.06) * 0.5, lt)
                if i < 3: g = mul(g, bk * line(z, (3 - i) * 0.25, 0.018) * ease(0.42, 0.52, v) * 0.6, dk); g = mul(g, bk * line(z, (3 - i) * 0.25 + 0.035, 0.016) * ease(0.42, 0.52, v) * 0.3, lt)   # three seams over the back
            for a in (0.12, 0.2, 0.30): g = mul(g, line(v + 0.03 * n1, a, 0.02) * 0.35, dk); g = mul(g, line(v + 0.03 * n1, a + 0.035, 0.02) * 0.3, lt)
            g = mul(g, pm * np.exp(-((np.sqrt(((z - 1.0) / 0.52) ** 2 + ((v - 0.42) / 0.42) ** 2) - 1) / 0.05) ** 2) * ease(0.98, 0.8, v) * 0.55, dk); g = mul(g, pm * line(v, 0.86 - 0.14 * z, 0.022) * 0.45, dk)
        if kind == 'half' and part:   # the glove ends before the middle joint; its hem is turned over
            e = (0.36 if part < 5 else 0.52) + 0.012 * n2; k = ease(e - 0.012, e + 0.012, v); g = mul(g, line(v, e - 0.045, 0.016) * 0.6, dk); g = mul(g, line(v, e - 0.018, 0.014) * 0.5, lt); s = mul(s, ease(e + 0.075, e, v) * 0.62, dark); out = g * (1 - k[..., None]) + s * k[..., None]
        else: out = g
    if part == 0 and edge is not None:   # the first third runs over from the colour of the cut
        n = len(edge); q = r * n; i0 = np.floor(q).astype(int) % n; i1 = (i0 + 1) % n; k = (q - np.floor(q))[..., None]; e = edge[i0] * (1 - k) + edge[i1] * k; t = ease(S.get('run', 0.34), 0.0, v)[..., None]; out = out * (1 - t) + e * t
    return np.clip(out, 0, 255)

# ───────────────────────── the body ─────────────────────────
class Body:
    def __init__(s, raw):
        n = struct.unpack('<I', raw[12:16])[0]; s.J = json.loads(raw[20:20 + n]); s.B = raw[20 + n + 8:]; J = s.J; s.view = [s.B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in J['bufferViews']]
        s.P = J['meshes'][0]['primitives'][0]; A = s.P['attributes']; s.pos = s.acc(A['POSITION']); s.nrm = s.acc(A['NORMAL']); s.uv = s.acc(A['TEXCOORD_0']); s.j = s.acc(A['JOINTS_0']).astype(int); s.w = s.acc(A['WEIGHTS_0']); s.w /= s.w.sum(1, keepdims=True); s.idx = s.acc(s.P['indices']).astype(int).reshape(-1, 3)
        s.sk = J['skins'][0]; s.names = [J['nodes'][j]['name'] for j in s.sk['joints']]; s.ibm = s.acc(s.sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); s.img = J['images'][0]['bufferView']; s.tex = np.asarray(Image.open(io.BytesIO(s.view[s.img])).convert('RGB')).astype(np.float64)
    def acc(s, i):
        a = s.J['accessors'][i]; v = s.J['bufferViews'][a['bufferView']]; t, sz = NC[a['componentType']]; k = NT[a['type']]; o = a.get('byteOffset', 0); st = v.get('byteStride', 0) or sz * k; raw = np.frombuffer(s.view[a['bufferView']], np.uint8); q = raw[o + np.arange(a['count'])[:, None] * st + np.arange(sz * k)[None]].copy().view('<' + t).reshape(a['count'], k).astype(np.float64)
        return q / {5120: 127, 5121: 255, 5122: 32767, 5123: 65535}[a['componentType']] if a.get('normalized') else q
    def colour(s, uv): h, w = s.tex.shape[:2]; return s.tex[np.clip((uv[:, 1] * h).astype(int), 0, h - 1), np.clip((uv[:, 0] * w).astype(int), 0, w - 1)]
    def frame(s, side, mix):
        w = np.linalg.inv(s.ibm[s.names.index(side + 'Hand')]); fa = np.linalg.inv(s.ibm[s.names.index(side + 'ForeArm')]); o = w[:3, 3]; F = unit((1 - mix) * unit(o - fa[:3, 3]) + mix * unit(w[:3, 1])); Z = unit(w[:3, 2]); Z = unit(Z - F * (Z @ F)); return o, np.stack([np.cross(F, Z), F, Z], 1), w
def cut(b, side, S):
    """takes the lump off: returns the edge (places, normals, weights, colours) and where the hand begins. b.idx loses the triangles, the split ones are closed at the plane"""
    o, R, Wh = b.frame(side, S['mix']); y0 = S['cut'][0 if side == 'Right' else 1]; Q = (b.pos - o) @ R; js = [b.names.index(side + 'Hand'), b.names.index(side + 'ForeArm')]; mine = sum((b.w * (b.j == j)).sum(1) for j in js) > 0.5
    d = Q[:, 1] - y0; near = (np.abs(Q[:, 0]) < 0.14) & (np.abs(Q[:, 2]) < 0.14); T = b.idx; act = (mine & near)[T].any(1); up = d[T] > 0; gone = act & up.all(1); mid = act & up.any(1) & ~up.all(1); removed = T[gone | mid]; keep = T[~(gone | mid)]
    pos, nrm, uv, j, w = [list(x) for x in (b.pos, b.nrm, b.uv, b.j, b.w)]; made = {}; new = []; edge = {}; weld = np.unique(np.round(b.pos * 20000).astype(int), axis=0, return_inverse=True)[1].ravel()
    def at(i, k):   # the point of the edge i-k on the plane
        a = (min(i, k), max(i, k))
        if a in made: return made[a]
        i, k = a; t = d[i] / (d[i] - d[k]); full = np.zeros(len(b.names)); np.add.at(full, b.j[i], b.w[i] * (1 - t)); np.add.at(full, b.j[k], b.w[k] * t); top = np.argsort(-full)[:4]
        pos.append(b.pos[i] * (1 - t) + b.pos[k] * t); nrm.append(unit(b.nrm[i] * (1 - t) + b.nrm[k] * t)); uv.append(b.uv[i] * (1 - t) + b.uv[k] * t); j.append(top); w.append(full[top] / full[top].sum()); made[a] = len(pos) - 1; edge.setdefault(tuple(sorted((weld[i], weld[k]))), len(pos) - 1); return made[a]
    for t in T[mid]:
        s = [d[q] > 0 for q in t]; n = sum(s); k = s.index(True) if n == 1 else s.index(False); a, c, e = t[k], t[(k + 1) % 3], t[(k + 2) % 3]; p, q = at(a, c), at(a, e)
        if n == 1: new += [(p, c, e), (p, e, q)]
        else: new.append((a, p, q))
    b.pos, b.nrm, b.uv, b.j, b.w = [np.array(x) for x in (pos, nrm, uv, j, w)]; b.idx = np.concatenate([keep, np.array(new).reshape(-1, 3)]).astype(int); ids = np.array(sorted(edge.values()))
    # one ring only: the largest piece of edge (a lining inside a sleeve is left alone)
    link = {}
    for t in T[mid]:
        c = [tuple(sorted((weld[t[i]], weld[t[(i + 1) % 3]]))) for i in range(3) if (d[t[i]] > 0) != (d[t[(i + 1) % 3]] > 0)]
        if len(c) == 2 and c[0] in edge and c[1] in edge: link.setdefault(edge[c[0]], []).append(edge[c[1]]); link.setdefault(edge[c[1]], []).append(edge[c[0]])
    left, best = set(link), []
    while left:
        st = [left.pop()]; comp = list(st)
        while st:
            for q in link[st.pop()]:
                if q in left: left.discard(q); st.append(q); comp.append(q)
        if len(comp) > len(best): best = comp
    ids = np.array(best); return dict(o=o, R=R, y0=y0, ids=ids, removed=removed, Wh=Wh, extra=len(edge) - len(best))
def occupied(uv, tri, N=1024):
    from PIL import ImageDraw
    im = Image.new('L', (N, N), 0); dr = ImageDraw.Draw(im)
    for t in tri: dr.polygon([(uv[v, 0] * N, uv[v, 1] * N) for v in t], fill=255, outline=255)
    return np.asarray(im.filter(ImageFilter.MaxFilter(3))) > 0
def places(occ, sizes, sets, lo=52, hi=108):
    """free rectangles for all parts at the largest common scale: [(x, y, w, h, turned)] in 1024ths"""
    N = occ.shape[0]
    for s in range(hi, lo - 1, -4):
        I = np.zeros((N + 1, N + 1), int); o = occ.copy(); out = []
        for _ in range(sets):
            for wu, hu in sizes:
                a, b = int(round(wu * s)) + 4, int(round(hu * s)) + 4; hit = None
                for w, h, turned in ((a, b, False), (b, a, True)):
                    I[1:, 1:] = o.cumsum(0).cumsum(1); f = I[h:, w:] - I[:-h, w:] - I[h:, :-w] + I[:-h, :-w]; q = np.argwhere(f == 0)
                    if len(q): hit = (int(q[0][1]), int(q[0][0]), w, h, turned); break
                if hit is None: break
                out.append(hit); x, y, w, h, _t = hit; o[y:y + h, x:x + w] = True
            if hit is None: break
        if len(out) == len(sizes) * sets: return s, out
    raise SystemExit('no room in the picture')
def bake(cid, raw, out):
    S = {**D0, **SPEC[cid]}; b = Body(raw); H = np.ptp(b.pos[:, 1]); L = S['len'] * H; n0 = len(b.idx)
    if any('HandFingers' in n for n in b.names): raise SystemExit(cid + ' has fingers already: give the old file (--ref)')
    sides = {}; lump = []
    for side in ('Right', 'Left'): sides[side] = cut(b, side, S); lump.append(sides[side]['removed'])
    # colours: of the lump that was taken off
    def tone(tr):
        c = np.concatenate([b.colour((b.uv[tr] * q[None, :, None]).sum(1)) for q in (np.array([1, 1, 1]) / 3, np.array([0.6, 0.2, 0.2]), np.array([0.2, 0.6, 0.2]), np.array([0.2, 0.2, 0.6]))]); isk = (c[:, 0] > c[:, 1] * S.get('skin_rg', 1.22)) & (c.sum(1) > S.get('skin_min', 330)); lum = c.sum(1)
        def pick(m): q = c[m]; l = lum[m]; a, e = np.percentile(l, [62, 92] if S['kind'] == 'skin' else [45, 85]); return q[(l >= a) & (l <= e)].mean(0)
        return dict(skin=np.array(S['skin'], float) if 'skin' in S else pick(isk if S['kind'] == 'half' and isk.sum() > 8 else lum > -1), glove=np.array(S['glove'], float) if 'glove' in S else pick(~isk if S['kind'] == 'half' else lum > -1))
    two = 'left' in S; tex = b.tex.copy(); N = tex.shape[0]; big = max(1, 1024 // N); tex = tex.repeat(big, 0).repeat(big, 1); k = N * big // 1024; occ = occupied(b.uv, b.idx); s, pl = places(occ, SIZE, 2 if two else 1); hands = []; rng = np.random.default_rng(7)
    for n, side in enumerate(('Right', 'Left')):
        c = sides[side]; m = 1 if side == 'Right' else -1; Q = (b.pos[c['ids']] - c['o']) @ c['R']; ctr = np.array([(Q[:, 0].min() + Q[:, 0].max()) / 2, c['y0'], (Q[:, 2].min() + Q[:, 2].max()) / 2]); fl = np.array([m, 1, 1]); c['org'] = c['o'] + c['R'] @ ctr; c['m'] = m
        c['mesh'] = build(S, ((Q - ctr) * fl / L, (b.nrm[c['ids']] @ c['R']) * fl), L); p, _, _, part, uv, w, _ = c['mesh']; c['edge'] = [(uv[i, 0] % 1, b.colour(b.uv[[c['ids'][w[i][1]]]])[0]) for i in range(len(p)) if isinstance(w[i], tuple)]; hands.append(c)
    def ring(e):   # colours round the cut at 24 even places, a little smoothed
        a = np.array([q[0] for q in e]); c = np.array([q[1] for q in e]); return np.array([(c * (g := np.exp(-((((a - t / 24 + 0.5) % 1 - 0.5) / 0.05) ** 2)) + 1e-6)[:, None]).sum(0) / g.sum() for t in range(24)])
    for n in range(2 if two else 1):
        SS = {**S, **S['left']} if two and n else S; C = tone(lump[n] if two else np.concatenate(lump)); C.update({q: np.array(SS[q], float) for q in ('skin', 'glove') if q in SS}); e = ring(hands[n]['edge'] if two else hands[0]['edge'] + hands[1]['edge'])
        for part in range(6):
            x, y, w, h, turned = pl[n * 6 + part]; a, d = (h, w) if turned else (w, h); im = paint(part, a * k, d * k, 2 * k, SS, C, e, rng); im = im.transpose(1, 0, 2) if turned else im; tex[y * k:(y + h) * k, x * k:(x + w) * k] = im
        print('  ', 'both' if not two else ('right', 'left')[n], 'colours', {q: C[q].round().astype(int).tolist() for q in C})
    # the new points
    nodes = b.J['nodes']; newj = []; ntri = []
    for n, c in enumerate(hands):
        side = ('Right', 'Left')[n]; p, nr, tri, part, uv, w, jt = c['mesh']; m = c['m']; fl = np.array([m, 1, 1]); R = c['R']; base = len(b.pos); jh = b.names.index(side + 'Hand'); jb = len(b.names) + len(newj); P = c['org'] + (p * fl * L) @ R.T; Nn = (nr * fl) @ R.T
        jj = np.zeros((len(p), 4), int); ww = np.zeros((len(p), 4))
        for i, q in enumerate(w):
            if isinstance(q, tuple): P[i] = b.pos[c['ids'][q[1]]]; jj[i] = b.j[c['ids'][q[1]]]; ww[i] = b.w[c['ids'][q[1]]]
            else:
                for e, (g, v) in enumerate(q.items()): jj[i, e] = jh if g == H1 else jb + g - 1; ww[i, e] = v
        off = 6 * n if two else 0; U = np.zeros((len(p), 2))   # (the last point of the cut lies past the end of the picture's round: held inside its margin, or it takes a dark speck from beside the patch)
        for i in range(len(p)):
            x, y, w_, h_, turned = pl[off + part[i]]; a, d = uv[i]; a = min(a, 1.015); a, d = (d, a) if turned else (a, d); U[i] = (x + 2 + a * (w_ - 4)) / 1024, (y + 2 + d * (h_ - 4)) / 1024
        b.idx = np.concatenate([b.idx, (tri if m > 0 else tri[:, ::-1]) + base]); b.pos = np.concatenate([b.pos, P]); b.nrm = np.concatenate([b.nrm, Nn]); b.uv = np.concatenate([b.uv, U]); b.j = np.concatenate([b.j, jj]); b.w = np.concatenate([b.w, ww]); ntri.append(len(tri))
        par = c['Wh']; pn = b.sk['joints'][jh]; W = {}
        for name, q, up in (('HandFingers1', 'F1', None), ('HandFingers2', 'F2', 'F1'), ('HandThumb', 'TH', None)):
            o, z = jt[q]; z = unit(z); y = unit(np.array([0, 1.0, 0]) - z * z[1]); A = np.stack([np.cross(y, z), y, z], 1)
            if m < 0: A = np.diag([-1., 1, 1]) @ A @ np.diag([-1., 1, 1])
            M4 = np.eye(4); M4[:3, :3] = R @ A * 0.01; M4[:3, 3] = c['org'] + R @ (o * fl * L); W[q] = M4; Lm = np.linalg.inv(W[up] if up else par) @ M4; sc = np.linalg.norm(Lm[:3, :3], axis=0); r = Lm[:3, :3] / sc; t = np.trace(r); w4 = np.sqrt(max(0, 1 + t)) / 2; quat = [(r[2, 1] - r[1, 2]) / (4 * w4), (r[0, 2] - r[2, 0]) / (4 * w4), (r[1, 0] - r[0, 1]) / (4 * w4), w4]
            node = dict(name=side + name, **(dict(extras=dict(grip=[float(v) for v in (np.linalg.inv(par) @ np.append(c['org'] + R @ (np.array(GRIP) * fl * L), 1))[:3].round(3)])) if q == 'F1' else {}), translation=[float(v) for v in Lm[:3, 3]], rotation=[float(v) for v in quat], scale=[float(v) for v in sc]); nodes.append(node); ni = len(nodes) - 1; nodes[W[(up or '') + 'n'] if up else pn].setdefault('children', []).append(ni); W[q + 'n'] = ni; newj.append((ni, np.linalg.inv(M4)))
        Mh = np.linalg.inv(par); gp = {}
        print('  ', side, 'cut at %.1f cm, ring %d%s' % (c['y0'] * 100, len(c['ids']), ' + %d left alone' % c['extra'] if c['extra'] else ''), 'new', len(tri), 'tris', len(p), 'verts, hand', round(L * 100, 1), 'cm; canonical -> hand bone (cm): origin', (Mh @ np.append(c['org'], 1))[:3].round(2).tolist(), 'axes', (Mh[:3, :3] @ R * 0.01 * 100 / 100).round(3).tolist())
    used = np.unique(b.idx); at = np.zeros(len(b.pos), int); at[used] = np.arange(len(used)); b.idx = at[b.idx]; pos, nrm, uv, j, w = b.pos[used], b.nrm[used], b.uv[used], b.j[used], b.w[used]
    wi = np.round(w * 255).astype(int); wi[np.arange(len(wi)), wi.argmax(1)] += 255 - wi.sum(1); j = np.where(wi > 0, j, 0)
    tex = tex.reshape(N, big, N, big, -1).mean((1, 3))   # (a small picture is painted at 1024 and made small again)
    buf = io.BytesIO(); Image.fromarray(np.round(tex).astype(np.uint8)).save(buf, 'WEBP', quality=S.get('q', 84), method=6); img = buf.getvalue()
    # write: the views that stay keep their bytes, the mesh and the picture get new ones
    J = b.J; A = b.P['attributes']; view = list(b.view); opt = lambda i: J['accessors'][i]['bufferView']
    def put(i, data, count): a = J['accessors'][i]; a['count'] = count; a.pop('byteOffset', None); view[a['bufferView']] = data
    n = len(pos); put(A['POSITION'], pos.astype('<f4').tobytes(), n); J['accessors'][A['POSITION']].update(min=[float(v) for v in pos.astype('<f4').min(0)], max=[float(v) for v in pos.astype('<f4').max(0)]); q = np.zeros((n, 4), 'i1'); q[:, :3] = np.round(nrm / np.linalg.norm(nrm, axis=1, keepdims=True) * 127); put(A['NORMAL'], q.tobytes(), n)
    put(A['TEXCOORD_0'], np.round(np.clip(uv, 0, 1) * 65535).astype('<u2').tobytes(), n); put(A['JOINTS_0'], j.astype('u1').tobytes(), n); put(A['WEIGHTS_0'], wi.astype('u1').tobytes(), n); assert n < 65536; J['accessors'][b.P['indices']]['componentType'] = 5123; put(b.P['indices'], b.idx.astype('<u2').tobytes(), b.idx.size)
    assert len({opt(i) for i in (*A.values(), b.P['indices'], b.sk['inverseBindMatrices'])}) == 7; view[b.img] = img; b.sk['joints'] += [q[0] for q in newj]; allm = np.concatenate([b.ibm.transpose(0, 2, 1).reshape(-1, 16), np.array([q[1].T.reshape(16) for q in newj])]).astype('<f4'); put(b.sk['inverseBindMatrices'], allm.tobytes(), len(allm))
    B = bytearray()
    for v, d in zip(J['bufferViews'], view):
        while len(B) % 4: B.append(0)
        v['byteOffset'] = len(B); v['byteLength'] = len(d); B += d
    while len(B) % 4: B.append(0)
    J['buffers'][0]['byteLength'] = len(B); js = json.dumps(J, separators=(',', ':'), ensure_ascii=False).encode(); js += b' ' * (-len(js) % 4); res = struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(B)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(B), 0x004E4942) + bytes(B)
    open(os.path.join(out, cid + '.glb'), 'wb').write(res); print(cid, 'tris', n0, '->', len(b.idx), 'joints', len(b.names), '->', len(allm), 'file', len(raw), '->', len(res), 'picture', len(b.view[b.img]), '->', len(img), N, 'px, patch scale', s, 'px a hand length')
if __name__ == '__main__':
    av = sys.argv[1:]
    if '-h' in av or '--help' in av: print(__doc__); sys.exit(0)
    opt = dict(ref='8ec2d3e', out=DIR); opt['from'] = None
    for k in list(opt):
        if '--' + k in av: i = av.index('--' + k); opt[k] = av[i + 1]; del av[i:i + 2]
    for cid in av or SPEC:
        raw = open(os.path.join(opt['from'], cid + '.glb'), 'rb').read() if opt['from'] else subprocess.run(['git', '-C', HERE, 'show', f"{opt['ref']}:assets/v2/char3d/{cid}.glb"], capture_output=True, check=True).stdout
        bake(cid, raw, opt['out'])
