#!/usr/bin/env python3
"""CAST (piece 2, round 3): the living women of the convent get a habit. python3 tools/v2/cast2_habit.py [nun|nun_young|agnes ...]   then: node tools/v2/cast2_build.mjs --only nun,nun_young,agnes
The service had to make them with a knee-long coat over trousers (a rig needs two free legs). Here: coat below the belt and trousers go, a robe is sewn on under the belt down to the ankle (closed, folds, hem), the shins under it become dark stockings, the shoes stay;
the veil is painted as smooth linen with a dark band over the brow and a woven border along its whole edge; a scapular (a panel before and behind) runs from the shoulders to the shins; the picture is packed anew: what is no longer there makes room for the robe and for larger faces.
Reads tools/v2/gen2/bodies/<id>.glb, writes tools/v2/gen2/tex/<id>.webp (the picture) and tools/v2/gen2/tex/<id>.geo (points and triangles, read by cast2_build.mjs `geo`)."""
import sys, os, json
import numpy as np
from PIL import Image
from scipy.signal import fftconvolve
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(__file__)); from cast2_tex import body, lay, ss, save, OUT
S = 1024
C = {   # cut = the height under the belt where the robe begins · k = how far the robe goes with the legs · rows: [height, half width, half depth, middle (z)]
  'nun': dict(coif=1.586, cut=1.045, cloth=(0.205, 0.150, 0.122), scap=(0.40, 0.365, 0.325), scapw=0.098, band=(0.13, 0.095, 0.08), veil=(0.80, 0.765, 0.70), edge=(0.30, 0.215, 0.17), belt=1.045, rope=True, neck=1.36, rows=[[0.93, 0.182, 0.146, 0.012], [0.8, 0.212, 0.17, 0.004], [0.62, 0.236, 0.192, -0.004], [0.42, 0.254, 0.21, -0.012], [0.24, 0.268, 0.224, -0.02], [0.13, 0.275, 0.23, -0.024], [0.075, 0.28, 0.234, -0.026]]),
  'nun_young': dict(cut=0.955, cloth=(0.225, 0.155, 0.125), scap=(0.50, 0.46, 0.405), scapw=0.09, band=(0.15, 0.10, 0.085), veil=(0.82, 0.785, 0.72), edge=(0.34, 0.235, 0.18), belt=0.955, rope=True, neck=1.235, rows=[[0.85, 0.17, 0.142, 0.012], [0.73, 0.196, 0.16, 0.004], [0.57, 0.22, 0.18, -0.004], [0.39, 0.236, 0.196, -0.012], [0.22, 0.249, 0.21, -0.02], [0.12, 0.256, 0.216, -0.024], [0.07, 0.26, 0.219, -0.026]]),
  'agnes': dict(cut=0.985, cloth=(0.135, 0.158, 0.205), scap=None, scapw=0.1, band=(0.10, 0.125, 0.18), veil=(0.86, 0.855, 0.84), edge=(0.155, 0.195, 0.28), belt=0.985, rope=False, neck=1.38, trim=(0.60, 0.61, 0.62), rows=[[0.88, 0.188, 0.15, 0.006], [0.76, 0.216, 0.175, 0.0], [0.6, 0.24, 0.198, -0.006], [0.41, 0.26, 0.216, -0.014], [0.24, 0.274, 0.23, -0.022], [0.13, 0.282, 0.237, -0.026], [0.078, 0.287, 0.241, -0.028]]),
}
# the elder of the two sister bodies: the same figure, another woman - a broader jaw, a heavier nose, age in the skin, grey brows
C['nun_old'] = dict(C['nun'], src='nun', old=True)
def elder_shape(P, sk):
    x, y, z = P[:, 0].copy(), P[:, 1].copy(), P[:, 2].copy(); xc = 0.004; b = lambda c, s: np.exp(-((P[:, 1] - c) / s) ** 2)
    x = xc + (x - xc) * (1 + 0.13 * b(1.456, 0.024) * sk + 0.05 * b(1.505, 0.02) * sk)   # jaw and cheeks
    n = np.exp(-((P[:, 0] - xc) / 0.017) ** 2) * b(1.497, 0.014) * ss(0.06, 0.09, P[:, 2]) * sk; y -= 0.0045 * n; z += 0.003 * n; x += (P[:, 0] - xc) * 0.22 * n   # the nose
    j = np.exp(-((np.abs(P[:, 0] - xc) - 0.036) / 0.014) ** 2) * b(1.45, 0.013) * sk; y -= 0.004 * j; z += 0.003 * j   # the cheeks hang a little
    return np.stack([x, y, z], 1)
def elder_skin(O, mp, mn, mv, Lt):
    xc = 0.004; x, y = mp[..., 0] - xc, mp[..., 1]; on = (mp[..., 2] > 0.02) * (1 - mv) * ss(1.43, 1.44, y) * ss(1.60, 1.59, y) * ss(0.066, 0.058, np.abs(x)) * ss(0.0, 0.2, mn[..., 2]); ax = np.abs(x); g = lambda d, w: np.exp(-(d / w) ** 2)
    def line(pts, w):   # distance to a line of points, the ends thin out
        d = np.full(x.shape, 9.0)
        for (a, b), (c, e) in zip(pts, pts[1:]): u = np.clip(((ax - a) * (c - a) + (y - b) * (e - b)) / ((c - a) ** 2 + (e - b) ** 2), 0, 1); d = np.minimum(d, np.hypot(ax - a - u * (c - a), y - b - u * (e - b)))
        return g(d, w)
    k = np.zeros(x.shape); skin = on * ss(0.10, 0.2, Lt)
    for yy, q in ((1.561, 0.8), (1.570, 1.0), (1.579, 0.7)): k += q * 0.30 * g(y - yy - 0.002 * np.cos(x * 90) + 0.0012 * np.sin(x * 210 + yy * 900), 0.0011) * ss(0.033, 0.018, ax)
    k += 0.42 * line([(0.006, 1.537), (0.0065, 1.552)], 0.0011) + 0.5 * line([(0.016, 1.497), (0.022, 1.486), (0.027, 1.470)], 0.0017) + 0.4 * line([(0.023, 1.466), (0.0265, 1.450)], 0.0015)
    k += 0.3 * line([(0.016, 1.518), (0.027, 1.5145), (0.039, 1.519)], 0.0016) + 0.22 * line([(0.016, 1.514), (0.026, 1.509), (0.036, 1.512)], 0.0016)
    for e in (1.536, 1.5275, 1.519): k += 0.26 * line([(0.042, 1.527), (0.053, e)], 0.0009)
    k += 0.22 * line([(0.034, 1.50), (0.038, 1.480), (0.036, 1.462)], 0.005)   # hollow cheeks
    lum = (O @ [0.3, 0.59, 0.11])[..., None]; O2 = (O * 0.68 + lum * np.array([1.04, 1.0, 0.95]) * 0.32) * (1 + 0.06 * ss(0.2, 0.5, lum)); O2 = O2 * (1 - np.clip(k * 0.68, 0, 0.5)[..., None] * np.array([0.82, 1.0, 1.08]))
    gb = on * ss(0.0325, 0.036, y - 1.50) * ss(0.050, 0.047, y - 1.50) * ss(0.008, 0.012, ax) * ss(0.046, 0.042, ax) * ss(0.30, 0.2, Lt); hair = np.maximum(gb, (1 - mv) * (mp[..., 2] > -0.03) * ss(1.44, 1.46, y) * ss(0.034, 0.045, ax) * ss(0.17, 0.10, Lt) * (y < 1.62)); grey = np.array([0.52, 0.50, 0.48]) * (0.55 + 2.4 * Lt[..., None])
    O = O * (1 - on)[..., None] + O2 * on[..., None]; return O * (1 - 0.72 * hair[..., None]) + np.clip(grey, 0, 0.8) * 0.72 * hair[..., None]
ARMS = ('LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand'); FEET = ('LeftFoot', 'LeftToeBase', 'RightFoot', 'RightToeBase', 'LeftLeg', 'RightLeg'); TRUNK = ('Hips', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'Spine02')
fold = lambda a: 0.5 * np.cos(9 * a) + 0.3 * np.cos(14 * a + 0.9 * np.cos(a)) + 0.2 * np.cos(5 * a)   # (the same left and right: the picture is mirrored, so the shade painted into a fold lies in it)
def smp(T, uv): return np.stack([map_coordinates(T[..., k], [uv[:, 1] * S - 0.5, uv[:, 0] * S - 0.5], order=1, mode='nearest') for k in range(T.shape[2])], 1)
def noise(h, w, s, seed): r = np.random.default_rng(seed); n = gaussian_filter(r.standard_normal((h, w)), s, mode='wrap'); return n / (n.std() + 1e-9)

def make(name):
    K = C[name]; B = body(K.get('src', name)); P, N, T = B['pos'], B['nrm'], B['tex']; nm = np.array(B['names'])[np.take_along_axis(B['j'], B['w'].argmax(1)[:, None], 1)[:, 0]]; col = smp(T, B['uv']); L = col @ [0.3, 0.59, 0.11]
    weld = {}; W = np.array([weld.setdefault(tuple(np.round(p, 4)), len(weld)) for p in P])
    # ── what stays ──
    arm = np.isin(nm, ARMS); shoe = (P[:, 1] < 0.21) & np.isin(nm, FEET); trunk = np.isin(nm, TRUNK); hang = np.zeros(len(P), bool)
    if name == 'agnes': hang = trunk & (P[:, 1] > 0.8) & (P[:, 1] < K['cut']) & (col[:, 0] > col[:, 2] * 1.25) & (L > 0.05) & (np.hypot(P[:, 0] / 0.2, (P[:, 2] - 0.01) / 0.15) > 0.93)   # pouch, scissors, bell on her belt
    ok = arm | shoe | (P[:, 1] > K['cut']) | hang; X = B['idx']; up_ = (P[:, 1] > K['cut']) & trunk; low_ = trunk & ~ok & (P[:, 1] > K['cut'] - 0.12); tri = X[ok[X].all(1) | ((up_ | low_)[X].all(1) & up_[X].any(1))]   # (the coat ends in a clean edge under the robe's upper ring, not in teeth)
    if hang.any():   # only whole things hang there: flecks of three or four triangles go
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
        h = hang[tri].any(1); e_ = W[tri[h]]; k_ = coo_matrix((np.ones(len(e_) * 2), (np.concatenate([e_[:, 0], e_[:, 1]]), np.concatenate([e_[:, 1], e_[:, 2]]))), shape=(len(weld),) * 2); lb = connected_components(k_, False)[1]; sz = np.bincount(lb[e_[:, 0]], minlength=lb.max() + 1); print(name, 'things on the belt', sorted(sz[sz > 0])[::-1][:12]); bad = np.where(h)[0][sz[lb[e_[:, 0]]] < K.get('least', 60)]; tri = np.delete(tri, bad, 0)
    # ── the ring under the belt: how wide the body is there, every way ──
    n = 48; seg = []
    for t in X:
        if not trunk[t].all(): continue
        y = P[t, 1] - K['belt']
        if y.min() > 0 or y.max() < 0: continue
        q = [P[t[a]] + (P[t[b]] - P[t[a]]) * (y[a] / (y[a] - y[b])) for a, b in ((0, 1), (1, 2), (2, 0)) if y[a] * y[b] < 0]; seg += q
    seg = np.array(seg); ang = np.arctan2(seg[:, 0], seg[:, 2] - 0.02); rad = np.hypot(seg[:, 0], seg[:, 2] - 0.02); A = np.linspace(-np.pi, np.pi, n + 1); top = np.array([np.quantile(rad[np.abs((ang - a + np.pi) % (2 * np.pi) - np.pi) < 0.16], 0.9) for a in A]); top = (top + top[::-1]) / 2; top = (np.roll(top[:-1], 1) + top[:-1] * 2 + np.roll(top[:-1], -1)) / 4; top = np.append(top, top[0])
    rows = K['rows']; rp, ru = [], []; y0 = K['belt'] + 0.03; H = y0 - rows[-1][0]
    for r in range(len(rows) + 1):
        if r == 0: x = np.sin(A) * (top + 0.002); z = 0.02 + np.cos(A) * (top + 0.002); y = y0
        else:
            y, rx, rz, cz = rows[r - 1]; u = r / len(rows); g = 1 + (0.02 + 0.085 * u) * fold(A) ; ex, ez = np.sin(A) * rx * g, cz + np.cos(A) * rz * g
            if r == 1: tx, tz = np.sin(A) * (top + 0.012), 0.02 + np.cos(A) * (top + 0.012); ex, ez = 0.5 * ex + 0.5 * tx, 0.5 * ez + 0.5 * tz
            x, z = ex, ez
        rp.append(np.stack([x, np.full(n + 1, y) + (0.006 * np.cos(7 * A) if r == len(rows) else 0), z], 1)); ru.append(np.stack([np.abs(A) / np.pi, np.full(n + 1, (y0 - y) / H)], 1))
    rp = np.array(rp); m = len(rp); e1 = np.roll(rp[:, :-1], -1, 1) - np.roll(rp[:, :-1], 1, 1); e1 = np.concatenate([e1, e1[:, :1]], 1); e2 = np.concatenate([rp[1:2] - rp[:1], rp[2:] - rp[:-2], rp[-1:] - rp[-2:-1]], 0); rn = np.cross(e1, e2); rn *= np.sign((rn[..., 0] * rp[..., 0] + rn[..., 2] * rp[..., 2]).sum()); rn /= np.linalg.norm(rn, axis=-1, keepdims=True)
    J = {k: B['names'].index(k) for k in ('Hips',)}; nb = len(B['names']); F1, F2, B1, B2 = nb, nb + 1, nb + 2, nb + 3; yk = 0.5 * P[:, 1].max() / 1.64; y1 = y0 - 0.05; at_ = lambda y, c: float(np.interp(y, [v[0] for v in rows][::-1], [c(v) for v in rows][::-1]))
    gown = dict(y1=y1, zf=0.10, zb=-0.075, yk=yk, zfk=at_(yk, lambda v: v[3] + v[2]), zbk=at_(yk, lambda v: v[3] - v[2]), yh=rows[-1][0], zfh=rows[-1][3] + rows[-1][2], zbh=rows[-1][3] - rows[-1][2])
    q = rp.reshape(-1, 3); fw = ss(-0.5, 0.5, np.cos(np.tile(A, m))); th = ss(y0 - 0.03, y0 - 0.17, q[:, 1]); kn = ss(yk + 0.13, yk - 0.13, q[:, 1])   # before / behind · waist / free · above / below the knee
    al = np.stack([1 - th, th * fw * (1 - kn), th * fw * kn, th * (1 - fw) * (1 - kn), th * (1 - fw) * kn], 1); jn_ = np.array([J['Hips'], F1, F2, B1, B2]); od = np.argsort(-al, 1)[:, :4]; rj = jn_[od]; rw = np.take_along_axis(al, od, 1); rw /= rw.sum(1, keepdims=True)
    rt = []
    for r in range(m - 1):
        for i in range(n): a = r * (n + 1) + i; b, c, d = a + 1, a + n + 1, a + n + 2; rt += [(a, c, b), (b, c, d)]; rt += [(a, b, c), (b, d, c)] if r == m - 2 else []   # (the last row is seen from inside when she lifts a foot)
    rt = np.array(rt); g = np.cross(q[rt[0, 1]] - q[rt[0, 0]], q[rt[0, 2]] - q[rt[0, 0]]); flip = (g * rn.reshape(-1, 3)[rt[0, 0]]).sum() < 0
    o = np.cross(P[X[:, 1]] - P[X[:, 0]], P[X[:, 2]] - P[X[:, 0]]); bodyout = ((o * N[X[:, 0]]).sum(1) > 0).mean() > 0.5
    if flip == bodyout: rt = rt[:, ::-1]
    sn = np.zeros(len(P), bool); sn[np.unique(tri)] = True; sn &= low_; P = P.copy(); P[sn, 1] = K['cut'] - 0.004; P[sn, 0] *= 0.88; P[sn, 2] = 0.02 + (P[sn, 2] - 0.02) * 0.86; B['pos'] = P
    # ── a rope's two ends and the little bell ──
    ex = dict(pos=[], nrm=[], w=[], tri=[], cid=[])
    def tube(path, rad, cid, k=6):
        b = len(ex['pos'])
        for i, (c, r) in enumerate(zip(path, rad)):
            for s_ in range(k): t = s_ / k * 2 * np.pi; ex['pos'].append([c[0] + np.sin(t) * r, c[1], c[2] + np.cos(t) * r]); ex['nrm'].append([np.sin(t), 0.25, np.cos(t)]); f = float(ss(K['cut'] - 0.0, K['cut'] - 0.16, c[1])) * 1.0; ex['w'].append([1 - f, f]); ex['cid'].append(cid)
        for i in range(len(path) - 1):
            for s_ in range(k): a, d = b + i * k + s_, b + i * k + (s_ + 1) % k; ex['tri'] += [(a, a + k, d), (d, a + k, d + k)]
    if K['rope']:
        def front(x, y): r = np.interp(y, [v[0] for v in rows][::-1] + [y0], [v[2] + v[3] for v in rows][::-1] + [0.02 + top[n // 2]]); rx = np.interp(y, [v[0] for v in rows][::-1] + [y0], [v[1] for v in rows][::-1] + [top[n // 4 * 3]]); return r * np.sqrt(max(0.1, 1 - (x / rx) ** 2)) + 0.016
        for x0, l in ((0.075, 0.36), (0.093, 0.27)): ys = np.linspace(y0 + 0.02, y0 - l, 6); tube([(x0 + 0.02 * i / 5, y, front(x0, y)) for i, y in enumerate(ys)], [0.0085] * 5 + [0.013], 0, 5)
        yb = y0 - 0.1; tube([(0.128, yb + d, front(0.128, yb) + 0.014) for d in (0.05, 0.012, 0.0, -0.03, -0.05)], [0.004, 0.006, 0.018, 0.022, 0.032], 1, 8)
    # ── the picture: islands of what stays, the face larger, everything packed anew ──
    par = np.arange(len(P))
    def fd(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for t in tri: a, b, c = fd(t[0]), fd(t[1]), fd(t[2]); par[b] = a; par[fd(c)] = a
    used = np.unique(tri); isl = np.array([fd(i) for i in used]); ids = np.unique(isl); uv = B['uv'].copy(); new = uv.copy(); G = 256; rh = 0.30; R0 = (0.0, 1 - rh, 0.62, 1.0)   # the robe's strip
    head = np.isin(nm, ('Head', 'headfront', 'neck')) & (P[:, 2] > 0.02) & (np.abs(P[:, 0]) < 0.08); info = []
    for i in ids:
        v = used[isl == i]; lo_, hi = uv[v].min(0), uv[v].max(0); sk = head[v].mean(); f = 1.5 if sk > 0.25 else 0.62 if shoe[v].mean() > 0.5 else 1.0 if P[v, 1].min() > K['cut'] - 0.02 else 0.85
        info.append([v, lo_, hi, f, tri[np.isin(tri[:, 0], v)]])
    import itertools
    def pack(sc):
        occ = np.zeros((G, G)); occ[int((1 - rh) * G) - 1:, :int(0.62 * G) + 2] = 1; occ[-3:, :] = 1; put = []   # (bottom left: the robe; bottom right corner strip: two small colours)
        occ[G - 12:, int(0.62 * G):] = 1
        for v, lo_, hi, f, t in sorted(info, key=lambda q: -((q[2] - q[1]) * q[3]).prod()):
            z = f * sc; w, h = np.ceil((hi - lo_) * z * G).astype(int) + 3; best = None
            for rot in (0, 1):
                a = (uv[t] - lo_) * z * G + 1.5
                if rot: a = a[..., ::-1]
                hh, ww = (h, w) if not rot else (w, h)
                if hh >= G or ww >= G: continue
                M = np.zeros((hh, ww)); b_ = np.linspace(0, 1, 7)
                for l0 in b_:
                    for l1 in b_:
                        if l0 + l1 <= 1.001: pt = (a[:, 0] * l0 + a[:, 1] * l1 + a[:, 2] * (1 - l0 - l1)).astype(int); M[np.clip(pt[:, 1], 0, hh - 1), np.clip(pt[:, 0], 0, ww - 1)] = 1
                big = (hi - lo_).max() * z * G / 7 > 1
                M = (gaussian_filter(M, 0.8 if not big else 1.2) > 0.04).astype(float); c = fftconvolve(occ, M[::-1, ::-1], mode='valid') < 0.5
                if c.any(): y, x = np.unravel_index(np.argmax(c), c.shape); best = min(best or (9e9,), (y + hh * 0.5, y, x, rot, M.tobytes(), M.shape)) if True else best
            if best is None: return None
            _, y, x, rot, mb, sh = best; occ[y:y + sh[0], x:x + sh[1]] += np.frombuffer(mb).reshape(sh); put.append((v, lo_, z, rot, x, y, t))
        return put
    lo_s, hi_s = 0.4, 1.4; put = None
    for _ in range(8):
        mid = (lo_s + hi_s) / 2; p_ = pack(mid)
        if p_: put, lo_s, sc = p_, mid, mid
        else: hi_s = mid
    print(name, 'islands', len(info), 'scale of the picture', round(sc, 2), 'faces', round(sc * 1.5, 2))
    # paint first in the old picture (places are known there), then carry it over
    head_ = np.isin(nm, ('Head', 'headfront', 'neck', 'LeftShoulder', 'RightShoulder', 'Spine01', 'LeftArm', 'RightArm')); arm2 = np.isin(nm, ('LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand'))
    chroma = (col[:, 0] - col[:, 2]) / np.maximum(col[:, 0], 0.02); hh = P[:, 1].max() / 1.64; top_ = P[:, 1].max(); NB = 40
    az = np.arctan2(P[:, 0], -(P[:, 2] - 0.0)); rr = np.hypot(P[:, 0], P[:, 2]); sure = head_ & (L > 0.5) & (np.abs(chroma) < 0.25) & (np.abs(P[:, 0]) < 0.25) & (P[:, 1] > K['neck'] - 0.34 * hh) & (np.abs(az) < 2.0) & ~arm2   # (az: 0 = straight behind her)
    bins = np.linspace(-2.0, 2.0, NB); yb = np.array([np.min(P[sure & (np.abs(az - a) < 0.09), 1], initial=9) for a in bins]); good = yb < 8; yb = np.interp(bins, bins[good], yb[good]); yb = np.convolve(np.pad(yb, 2, mode='edge'), np.ones(5) / 5, 'valid'); ybot = np.interp(az, bins, yb)
    out_ = np.zeros(len(P), bool)   # the outermost cloth at its place, whatever shade lies on it
    for a in np.linspace(-2.0, 2.0, 60):
        for y in np.arange(yb.min(), top_, 0.03):
            q_ = head_ & (np.abs(az - a) < 0.07) & (np.abs(P[:, 1] - y) < 0.025)
            if q_.any(): out_ |= q_ & (rr > rr[q_].max() - 0.022)
    back = (np.abs(az) < 1.95) & (P[:, 1] > ybot - 0.004) & head_; front = head_ & (P[:, 2] > -0.02) & (P[:, 1] > K['neck'] + 0.03) & ((P[:, 1] > top_ - 0.09 * hh) | (np.abs(P[:, 0]) > 0.066 * hh)) & (L > 0.42) & (np.abs(chroma) < 0.24)
    cloth_ = (np.abs(chroma) < 0.26) & (L > 0.16); veilv = (back & (cloth_ | (out_ & (P[:, 2] < -0.01) & ~((np.abs(P[:, 0]) > 0.13) & ~cloth_)))) | front
    wv = np.zeros(len(weld)); wc = np.zeros(len(weld)); np.add.at(wv, W, veilv); np.add.at(wc, W, 1); isv = wv / wc > 0.4
    for _ in range(4):   # small holes behind her are filled
        a = np.zeros(len(weld)); b = np.zeros(len(weld)); E = W[X]
        for i, k in itertools.permutations(range(3), 2): np.add.at(a, E[:, i], isv[E[:, k]]); np.add.at(b, E[:, i], 1)
        r_ = a / np.maximum(b, 1); be = np.zeros(len(weld), bool); be[W[(P[:, 2] < -0.02) & back]] = True; isv = np.where((r_ > 0.55) & be, True, np.where((r_ < 0.2), False, isv))
    # the light on the veil too: half of the relief of the folds goes, so that it lies like linen and not like strands
    vi = np.where(isv[W] & (P[:, 2] < 0.02))[0]; tr = cKDTree(P[vi]); sm_ = np.array([N[vi[q_]][(N[vi[q_]] @ N[vi[k_]]) > -0.2].mean(0) for k_, q_ in enumerate(tr.query_ball_point(P[vi], 0.055))]); sm_ /= np.linalg.norm(sm_, axis=1, keepdims=True) + 1e-9; N[vi] = N[vi] * 0.3 + sm_ * 0.7; N[vi] /= np.linalg.norm(N[vi], axis=1, keepdims=True)
    E = W[X]; mix = isv[E].any(1) & ~isv[E].all(1); pw = np.zeros((len(weld), 3)); pw[W] = P; ed = np.unique(E[mix][isv[E[mix]]]); ed = ed[pw[ed, 2] > 0.02]; d_face = cKDTree(pw[ed]).query(P)[0]; d_edge = P[:, 1] - ybot + 9 * ss(1.55, 1.9, np.abs(az))
    M, Cv = lay(B, np.concatenate([P, N, isv[W][:, None].astype(float), np.minimum(d_edge, 1)[:, None], arm[:, None].astype(float), shoe[:, None].astype(float), d_face[:, None]], 1), S); mf = M[..., 10]; mp, mn, mv, md, ma, ms = M[..., :3], M[..., 3:6], ss(0.4, 0.6, M[..., 6]), M[..., 7] / np.maximum(0.45, np.sqrt(np.clip(1 - (M[..., 4] / np.maximum(1e-6, np.linalg.norm(M[..., 3:6], axis=-1))) ** 2, 0, 1))), M[..., 8], ss(0.05, 0.3, M[..., 9])
    if K.get('coif'): mv = mv * (1 - ss(0.03, 0.045, mp[..., 2]) * ss(0.052, 0.046, np.abs(mp[..., 0] - 0.004)) * ss(0.0008, -0.0008, mp[..., 1] - K['coif'] + 9 * (mp[..., 0] - 0.004) ** 2))
    Lt = T @ [0.3, 0.59, 0.11]; O = T.copy(); K_ = lambda c: np.array(c)
    # the veil: smooth linen. The light folds the service painted are taken down to a third, a fine weave comes in; then the border: hem, woven band, and the dark band over the brow
    lm = Lt[mv > 0.5].mean(); sm = gaussian_filter(np.where(mv > 0.5, Lt, lm), 7); v = 1 + 0.26 * (sm - lm) / lm + 0.07 * (Lt - sm) / lm; wv_ = noise(S, S, 0.7, 3); linen = K_(K['veil']) * (v * (1 + 0.018 * wv_))[..., None]
    brow = ss(0.034, 0.028, mf) * ss(0.02, 0.04, mp[..., 2]) * ss(top_ - 0.17 * hh, top_ - 0.15 * hh, mp[..., 1]); face_side = 0
    linen = linen * (1 - 0.16 * ss(0.012, 0.0, md))[..., None]; stripe = ss(0.010, 0.013, md) * ss(0.036, 0.033, md) * (1 - face_side); st2 = ss(0.041, 0.043, md) * ss(0.049, 0.047, md) * (1 - face_side); sg = np.clip(stripe + 0.8 * st2, 0, 1) * 0.92
    linen = linen * (1 - sg)[..., None] + K_(K['edge']) * (0.75 + 0.3 * v)[..., None] * sg[..., None]; linen = linen * (1 - brow)[..., None] + K_(K['band']) * (0.7 + 0.5 * v)[..., None] * brow[..., None]
    if K.get('old'): O = elder_skin(O, mp, mn, mv, Lt)
    if K.get('coif'):   # a dark cap under the veil: its lower edge is one clean curve over the forehead (the service left a jagged parting there)
        e_ = K['coif'] - 9 * (mp[..., 0] - 0.004) ** 2; cf = (1 - mv) * ss(-0.0008, 0.0008, mp[..., 1] - e_) * ss(0.0, 0.015, mp[..., 2]) * ss(0.072, 0.066, np.abs(mp[..., 0])); lo = K_(K['band']) * (0.95 + 0.25 * ss(0.004, 0.0, mp[..., 1] - e_))[..., None]; O = O * (1 - cf)[..., None] + lo * cf[..., None]
    O = O * (1 - mv)[..., None] + linen * mv[..., None]
    # shins: dark stockings; shoes a little darker, so that nothing light shows under the hem
    leg = ms * ss(0.115, 0.135, mp[..., 1]); sh_ = ms * (1 - ss(0.115, 0.135, mp[..., 1])); stock = K_((0.085, 0.075, 0.078)) * (0.6 + 0.9 * Lt)[..., None]; O = O * (1 - leg)[..., None] + stock * leg[..., None]; O = O * (1 - 0.35 * sh_)[..., None]
    sc_ = None
    if K['scap'] is not None:   # the panel over the breast and the back, from the collar down to the belt
        x = np.abs(mp[..., 0]); dark = ss(0.42, 0.3, Lt) * (1 - mv) * (1 - ma) * ss(K['belt'] + 0.0, K['belt'] + 0.02, mp[..., 1]) * ss(K['neck'] + 0.005, K['neck'] - 0.015, mp[..., 1]); rope = ss(0.13, 0.2, T[..., 0] - T[..., 2]) * (np.abs(mp[..., 1] - K['belt'] - 0.05) < 0.07); p_ = dark * (1 - rope) * ss(K['scapw'], K['scapw'] - 0.005, x) * ss(0.12, 0.35, np.abs(mn[..., 2])); ds = Lt / 0.2
        pan = K_(K['scap']) * (0.62 + 0.4 * np.clip(ds, 0, 1.6))[..., None] * (1 + 0.03 * noise(S, S, 0.8, 5))[..., None]; pan = pan * (1 - 0.35 * ss(K['scapw'] - 0.016, K['scapw'] - 0.012, x))[..., None]; O = O * (1 - p_)[..., None] + pan * p_[..., None]
    Q = np.zeros((S, S, 3)) + K_(K['cloth']); cov = np.zeros((S, S), bool)
    for v_, lo_, z, rot, x, y, t in put:   # each island: every point of the new place looks up its old one
        fwd = lambda u: (((u - lo_) * z * G + 1.5)[..., ::-1] if rot else (u - lo_) * z * G + 1.5) / G + [x / G, y / G]
        new[v_] = fwd(uv[v_]); a, b = new[v_].min(0) - 5 / S, new[v_].max(0) + 5 / S; xs = np.arange(max(0, int(a[0] * S)), min(S, int(b[0] * S) + 1)); ys = np.arange(max(0, int(a[1] * S)), min(S, int(b[1] * S) + 1)); XX, YY = np.meshgrid(xs, ys); u = np.stack([(XX + 0.5) / S - x / G, (YY + 0.5) / S - y / G], -1) * G - 1.5; u = (u[..., ::-1] if rot else u) / (z * G) + lo_
        near = cKDTree(np.concatenate([new[t] @ np.eye(2) * 1.0 @ np.eye(2) if False else (new[t][:, 0] * l0 + new[t][:, 1] * l1 + new[t][:, 2] * (1 - l0 - l1)) for l0 in np.linspace(0, 1, 9) for l1 in np.linspace(0, 1, 9) if l0 + l1 <= 1.001])).query(np.stack([(XX + 0.5) / S, (YY + 0.5) / S], -1).reshape(-1, 2), distance_upper_bound=6 / S)[0].reshape(XX.shape); w = np.isfinite(near); px = smp(O, u.reshape(-1, 2)).reshape(*XX.shape, 3); own_ = near < 2.2 / S; w &= own_ | ~cov[YY, XX]; Q[YY[w], XX[w]] = px[w]; cov[YY[own_], XX[own_]] = True
    # the robe's strip: front in the middle of the body = left edge, back = right edge
    x0, y0_, x1, y1 = [int(round(k * S)) for k in R0]; w, h = x1 - x0 - 6, y1 - y0_ - 8; uu, vv = np.meshgrid(np.linspace(0, 1, w), np.linspace(0, 1, h)); f = fold(uu * np.pi); amp = 0.25 + 0.75 * ss(0, 0.5, vv); ymm = y0 - vv * H; weave = noise(h, w, 0.7, 7) * 0.035 + noise(h, w, (6, 1.2), 8) * 0.05 + noise(h, w, 14, 9) * 0.05
    sh = np.clip(0.98 + 0.26 * f * amp - 0.2 * ss(0.14, 0.0, vv) + weave, 0.3, 1.6); R = K_(K['cloth']) * sh[..., None]; ax = uu * np.pi; half = np.sin(ax) * np.interp(ymm, [r[0] for r in rows][::-1] + [y0], [r[1] for r in rows][::-1] + [top[n // 4 * 3]])   # half = how far from the middle line (m)
    stitch = ((np.arange(w) // 3) % 2)[None, :]
    if K['scap'] is not None:
        long = (ymm > 0.25) ; half2 = np.where(ax < np.pi / 2, half, np.sin(np.pi - ax) * half / np.maximum(np.sin(ax), 1e-6)); p_ = ss(K['scapw'] + 0.022 * vv + 0.002, K['scapw'] + 0.022 * vv - 0.003, half) * long; pan = K_(K['scap']) * (0.94 + 0.22 * f * amp - 0.14 * ss(0.14, 0.0, vv) + weave * 0.9)[..., None]; edge = np.maximum(ss(K['scapw'] + 0.022 * vv - 0.019, K['scapw'] + 0.022 * vv - 0.015, half), ss(0.285, 0.278, ymm)); pan = pan * (1 - 0.3 * edge)[..., None]
        shadow = ss(K['scapw'] + 0.022 * vv + 0.022, K['scapw'] + 0.022 * vv, half) * (ymm > 0.232); R = R * (1 - 0.42 * shadow * (1 - p_))[..., None]; R = R * (1 - p_)[..., None] + pan * p_[..., None]
    if K.get('trim'):   # a white band above the hem and down the middle of the front, as on her coat
        t_ = np.maximum(ss(0.150, 0.147, ymm) * ss(0.126, 0.129, ymm), ss(0.030, 0.027, half) * ss(0.017, 0.020, half) * (ax < 1.5) * (ymm > 0.14)); R = R * (1 - t_)[..., None] + K_(K['trim']) * (0.8 + 0.22 * f * amp + weave)[..., None] * t_[..., None]
    hem = ss(0.115, 0.108, ymm); R = R * (1 - 0.22 * hem)[..., None]; line = ss(0.004, 0.002, np.abs(ymm - 0.118)); R = R * (1 - 0.35 * line * stitch)[..., None]; dust = ss(0.30, 0.07, ymm + 0.02 * noise(h, w, 9, 11)); R = R * (1 - 0.3 * dust)[..., None] + K_((0.30, 0.255, 0.20)) * (0.3 * dust)[..., None]
    if name == 'agnes': R = R * 1.0
    Q[y0_ + 4:y0_ + 4 + h, x0 + 3:x0 + 3 + w] = R; Q[y0_:y0_ + 4, x0:x0 + 3 + w] = Q[y0_ + 4, x0:x0 + 3 + w]; Q[y0_ + 4 + h:, x0:x0 + 3 + w] = Q[y0_ + 3 + h, x0:x0 + 3 + w]; Q[y0_:, x0:x0 + 3] = Q[y0_:, x0 + 3:x0 + 4]; Q[y0_:, x0 + 3 + w:x1 + 2] = Q[y0_:, x0 + 2 + w:x0 + 3 + w]
    ruv = np.stack([(x0 + 3 + ru_[:, 0] * w) / S for ru_ in ru]).reshape(-1), np.stack([(y0_ + 4 + ru_[:, 1] * h) / S for ru_ in ru]).reshape(-1)
    c0, c1 = int(0.68 * S), int(0.84 * S); yb_ = S - 40; Q[yb_:, int(0.625 * S):int(0.75 * S)] = K_((0.47, 0.37, 0.25)) * (0.8 + 0.3 * ((np.add.outer(np.arange(S - yb_), np.arange(int(0.75 * S) - int(0.625 * S))) // 4) % 2))[..., None]; Q[yb_:, int(0.75 * S):] = K_((0.36, 0.36, 0.38))
    # ── together ──
    if K.get('old'): P = elder_shape(P, (np.isin(nm, ('Head', 'headfront')) & (P[:, 2] > -0.02)) * ss(-0.02, 0.02, P[:, 2]) * (1 - isv[W]) * ss(1.60, 1.57, P[:, 1]))
    used = np.unique(tri); mp_ = np.zeros(len(P), int); mp_[used] = np.arange(len(used)); b0, b1 = len(used), len(used) + len(q); kp = len(ex['pos']); hj = J['Hips']; exj = np.array([[hj, F1, 0, 0]] * kp).reshape(-1, 4); exw = np.array([list(v) + [0, 0] for v in ex['w']]).reshape(-1, 4); cid = np.array(ex['cid'], int); exu = np.stack([np.where(cid == 0, c0, c1) / S + 0.012 * (np.arange(kp) % 5) / 5, np.full(kp, (S - 20) / S)], 1).reshape(-1, 2)
    j_, w_ = B['j'][used], B['w'][used]
    pos = np.concatenate([P[used], q, np.array(ex['pos']).reshape(-1, 3)]); nrm = np.concatenate([N[used], rn.reshape(-1, 3), np.array(ex['nrm']).reshape(-1, 3)]); uv_ = np.concatenate([new[used], np.stack(ruv, 1), exu]); jj = np.concatenate([j_, rj, exj]); ww = np.concatenate([w_, rw, exw]); et = np.array(ex['tri'], int).reshape(-1, 3)
    if len(et): g = np.cross(np.array(ex['pos'])[et[0, 1]] - np.array(ex['pos'])[et[0, 0]], np.array(ex['pos'])[et[0, 2]] - np.array(ex['pos'])[et[0, 0]]); et = et[:, ::-1] if ((g * np.array(ex['nrm'])[et[0, 0]]).sum() > 0) != bodyout else et
    idx = np.concatenate([mp_[tri], rt + b0, et + b1]).astype(np.uint32); head_j = json.dumps(dict(n=len(pos), t=len(idx), gown={k: round(v, 4) for k, v in gown.items()})).encode(); head_j += b' ' * (256 - len(head_j)); os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name + '.geo'), 'wb') as fo: fo.write(head_j); [fo.write(a.tobytes()) for a in (pos.astype('<f4'), nrm.astype('<f4'), uv_.astype('<f4'), jj.astype('<u4'), ww.astype('<f4'), idx.astype('<u4'))]
    print(name, len(pos), 'points', len(idx), 'triangles (was', len(X), ')'); save(name, Q, S, 86)
if __name__ == '__main__':
    for n_ in sys.argv[1:] or list(C): make(n_)
