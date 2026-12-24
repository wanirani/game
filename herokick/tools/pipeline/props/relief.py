"""relief.py — 그림 한 장(앞에서 본 물건, 단색 바탕)의 테두리를 따서 두께가 있는 입체로. 그림이 앞뒤 면에 그대로 붙는다.
key(그림, 상자) → 가리개, relief(가리개, …) → 수프(meshlib). 축: 그림의 오른쪽 = +x, 위 = +y, 두께 = z. 단위는 k(m/픽셀)."""
import numpy as np
from PIL import Image, ImageFilter

def key(im, bg=None, tol=26, grow=0, blur=1.2, seeds=(), pocket=0):
    """바탕색과 다른 곳 = 물건. 가장자리(와 seeds 의 점: 활과 시위 사이처럼 막힌 틈)에서 이어진 바탕만 뺀다(물건 안의 회색은 지킨다).
    pocket > 0: 바탕과 거의 같은 색(차이 7 미만)이 그 픽셀 수보다 넓게 뭉친 곳도 막힌 틈으로 보고 뺀다"""
    a = np.asarray(im.convert('RGB'), float); H, W = a.shape[:2]
    if bg is None: bg = np.median(np.concatenate([a[:4].reshape(-1, 3), a[-4:].reshape(-1, 3), a[:, :4].reshape(-1, 3), a[:, -4:].reshape(-1, 3)]), 0)
    near = np.abs(a - bg).max(2) < tol; out = np.zeros((H, W), bool); out[0], out[-1], out[:, 0], out[:, -1] = near[0], near[-1], near[:, 0], near[:, -1]
    for x, y in seeds: out[max(0, y - 2):y + 3, max(0, x - 2):x + 3] = near[max(0, y - 2):y + 3, max(0, x - 2):x + 3]
    if pocket:                                                        # 둘레가 모두 바탕색인 자리만 씨앗으로 (그늘진 회색 물건은 고르지 않다)
        q = np.abs(a - bg).max(2) < 7; n = np.zeros((H, W)); r = int(pocket ** .5) // 2
        g = np.pad(q.astype(float).cumsum(0).cumsum(1), ((1, 0), (1, 0))); y0, y1 = np.clip(np.arange(H) - r, 0, H), np.clip(np.arange(H) + r + 1, 0, H); x0, x1 = np.clip(np.arange(W) - r, 0, W), np.clip(np.arange(W) + r + 1, 0, W)
        n = g[y1][:, x1] - g[y0][:, x1] - g[y1][:, x0] + g[y0][:, x0]; out |= n >= .97 * (2 * r + 1) ** 2
    while True:                                                       # 가장자리에서 바탕 채우기 (줄 단위로 번진다)
        n0 = out.sum()
        for ax in (0, 1):
            for rev in (False, True):
                o = out if ax == 0 else out.T; q = near if ax == 0 else near.T
                if rev: o = o[::-1]; q = q[::-1]
                for i in range(1, len(o)): o[i] |= q[i] & o[i - 1]
        if out.sum() == n0: break
    m = Image.fromarray(((~out) * 255).astype('u1'))
    if grow > 0: m = m.filter(ImageFilter.MaxFilter(2 * grow + 1))
    if grow < 0: m = m.filter(ImageFilter.MinFilter(-2 * grow + 1))
    return np.asarray(m.filter(ImageFilter.GaussianBlur(blur)), float) / 255

def contours(f, lv=.5):
    """marching squares: 닫힌 고리들 (물건이 왼쪽). 픽셀 좌표 (x 오른쪽, y 아래)"""
    f = np.pad(f, 1); H, W = f.shape; seg = {}
    b = f > lv; c = b[:-1, :-1] * 1 + b[:-1, 1:] * 2 + b[1:, 1:] * 4 + b[1:, :-1] * 8
    T = {1: [(3, 0)], 2: [(0, 1)], 3: [(3, 1)], 4: [(1, 2)], 5: [(3, 0), (1, 2)], 6: [(0, 2)], 7: [(3, 2)], 8: [(2, 3)], 9: [(2, 0)], 10: [(0, 1), (2, 3)], 11: [(2, 1)], 12: [(1, 3)], 13: [(1, 0)], 14: [(0, 3)]}
    def pt(y, x, e):
        if e == 0: p, q, a, d = (x, y), (x + 1, y), f[y, x], f[y, x + 1]
        elif e == 1: p, q, a, d = (x + 1, y), (x + 1, y + 1), f[y, x + 1], f[y + 1, x + 1]
        elif e == 2: p, q, a, d = (x, y + 1), (x + 1, y + 1), f[y + 1, x], f[y + 1, x + 1]
        else: p, q, a, d = (x, y), (x, y + 1), f[y, x], f[y + 1, x]
        k = (lv - a) / (d - a); return (p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k)
    ek = lambda y, x, e: ('h', y, x) if e == 0 else ('v', y, x + 1) if e == 1 else ('h', y + 1, x) if e == 2 else ('v', y, x)
    pos = {}
    for y, x in zip(*np.nonzero((c > 0) & (c < 15))):
        for a, d in T[int(c[y, x])]: ka, kd = ek(y, x, a), ek(y, x, d); pos[ka] = pt(y, x, a); pos[kd] = pt(y, x, d); seg[ka] = kd
    out = []
    while seg:
        k0 = next(iter(seg)); k = k0; L = []
        while k in seg: L.append(pos[k]); k = seg.pop(k)
        if len(L) > 8: out.append(np.array(L) - .5)
    return sorted(out, key=lambda L: -len(L))

def simplify_loop(L, tol):
    """더글러스-포이커 (닫힌 고리)"""
    n = len(L); i0 = int(np.argmax(np.linalg.norm(L - L.mean(0), axis=1))); L = np.roll(L, -i0, 0); j = int(np.argmax(np.linalg.norm(L - L[0], axis=1))); keep = {0, j}
    def rec(a, b):
        if b - a < 2: return
        p, q = L[a], L[b % n]; d = q - p; ln = np.hypot(*d); r = L[a + 1:b] - p; t = np.clip((r @ d) / max(ln * ln, 1e-9), 0, 1)[:, None]; e = np.linalg.norm(r - t * d, axis=1); i = int(np.argmax(e))
        if e[i] > tol: k = a + 1 + i; keep.add(k); rec(a, k); rec(k, b)
    rec(0, j); rec(j, n); return L[sorted(keep)]

def seg_dist(P, A, B):
    d = B - A; r = P[:, None] - A[None]; t = np.clip((r * d).sum(2) / np.maximum((d * d).sum(1), 1e-12), 0, 1); return np.linalg.norm(r - t[..., None] * d, axis=2)

def relief(f, k, thick, step, tol=1.5, origin=(0, 0), prof='round', wide=None, edge=0., holes=True, along='y', minloop=30, uv=None, deg=50, cap=None, thin=None):
    """f 가리개(0..1) · k m/픽셀 · thick 반두께(m) 또는 fn(x_m, y_m)→m · step 안쪽 점 간격(픽셀) · origin 그림에서 (0,0) 이 될 픽셀
    prof: 'round' 둥근 배 · 'blade' 가장자리에서 곧게 · fn(d/반폭)→0..1.  edge = 가장자리 반두께(m) → 옆면이 생긴다.  cap = 반두께 ÷ 반폭의 상한.  thin = 안쪽 점을 둘 가장 좁은 반폭(픽셀)"""
    import bpy  # noqa: F401
    from mathutils import Vector
    from mathutils.geometry import delaunay_2d_cdt
    import meshlib as ml, smesh
    LL = [simplify_loop(L, tol) for i, L in enumerate(contours(f)) if len(L) > minloop]; LL = [L for L in LL if len(L) > 2]
    area = lambda L: .5 * np.sum(L[:, 0] * np.roll(L[:, 1], -1) - np.roll(L[:, 0], -1) * L[:, 1]); s0 = np.sign(area(LL[0]))
    LL = [L for i, L in enumerate(LL) if i == 0 or (holes and np.sign(area(L)) != s0) or np.sign(area(L)) == s0]
    V, E = [], []
    for L in LL:
        b = len(V); V += [tuple(p) for p in L]; E += [(b + i, b + (i + 1) % len(L)) for i in range(len(L))]
    C = np.array(V); A = np.array([V[a] for a, _ in E]); B = np.array([V[b] for _, b in E]); nc = len(V)
    H, W = f.shape; I = []; m = f > .5; m = m if along == 'y' else m.T; w2 = wide or step * 1.6                       # 안쪽 점: 줄마다 이어진 폭의 가운데(넓으면 더)
    for y in np.arange(step * .5, m.shape[0], step):
        r = np.concatenate([[False], m[int(y)], [False]]); d = np.flatnonzero(r[1:] != r[:-1])
        for a, b in zip(d[::2], d[1::2]):
            q = max(1, int(round((b - a) / w2)))
            for i in range(q): x = a + (b - a) * (i + .5) / q; I.append((x, y) if along == 'y' else (y, x))
    I = np.array(I, float).reshape(-1, 2)
    if len(I): D = seg_dist(I, A, B).min(1); I = I[D > (thin or max(1.2, tol))]
    G = np.concatenate([C, I]) if len(I) else C
    vo, _, fo, *_ = delaunay_2d_cdt([Vector(p) for p in G], E, [], 3 if holes else 1, 1e-4); X = np.array([v[:] for v in vo]); T = np.array([t[:] for t in fo if len(t) == 3])
    d = seg_dist(X, A, B).min(1); on = d < .02
    # 그 자리의 반폭: 안쪽 점 중 가까운 것들의 가장 큰 d
    hw = np.array([d[np.linalg.norm(X - p, axis=1) < max(step * 1.5, 2.2 * q)].max() if q > .02 else 1. for p, q in zip(X, d)])
    t = np.clip(d / np.maximum(hw, 1e-6), 0, 1); fp = {'round': lambda v: np.sqrt(np.maximum(0, 1 - (1 - v) ** 2)), 'blade': lambda v: v}.get(prof, prof); wx = (X[:, 0] - origin[0]) * k; wy = (origin[1] - X[:, 1]) * k
    th = thick(wx, wy) if callable(thick) else np.full(len(X), float(thick))
    if cap: th = np.minimum(th, hw * k * cap)                          # 가는 곳은 제 굵기만큼만 두껍다 (cap = 반두께 ÷ 반폭)
    z = np.where(on, edge, np.maximum(edge, th * fp(t)))
    P3 = np.stack([wx, wy, z], 1); U = uv(X) if uv else np.stack([X[:, 0] / W, X[:, 1] / H], 1)
    a2 = (wx[T[:, 1]] - wx[T[:, 0]]) * (wy[T[:, 2]] - wy[T[:, 0]]) - (wx[T[:, 2]] - wx[T[:, 0]]) * (wy[T[:, 1]] - wy[T[:, 0]]); T[a2 < 0] = T[a2 < 0][:, ::-1]
    PP = [P3[T], (P3 * [1, 1, -1])[T[:, ::-1]]]; UU = [U[T], U[T[:, ::-1]]]
    if edge > 0:
        q = {}
        for t_ in T:
            for i in range(3): q[(t_[i], t_[(i + 1) % 3])] = 1
        S = [(a, b) for a, b in q if (b, a) not in q]; bk = P3 * [1, 1, -1]
        PP += [np.array([(P3[b], P3[a], bk[a]) for a, b in S] + [(P3[b], bk[a], bk[b]) for a, b in S])]; UU += [np.array([(U[b], U[a], U[a]) for a, b in S] + [(U[b], U[a], U[b]) for a, b in S])]
    PP = np.concatenate(PP); UU = np.concatenate(UU); s = ml.soup(PP, UU, np.zeros_like(PP), ['body'] * len(PP)); s['N'] = smesh.corner_normals(PP, np.full(len(PP), float(deg))); return s
