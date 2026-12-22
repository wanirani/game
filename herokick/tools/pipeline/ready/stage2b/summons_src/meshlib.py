"""meshlib.py — 삼각형 수프(numpy)를 평면으로 자르고, 이어진 덩이로 고르고, 자른 구멍을 둥근 마개로 막는다.
수프 = dict(P (m,3,3) 자리, U (m,3,2) uv, N (m,3,3) 법선, M (m,) 재질 이름). 게임 축(x 왼쪽, y 위, z 앞), m."""
import numpy as np
Q = 1e4                                                              # 자리 붙이기 눈금 0.1 mm
def soup(P, U, N, M): return dict(P=np.asarray(P, float).reshape(-1, 3, 3), U=np.asarray(U, float).reshape(-1, 3, 2), N=np.asarray(N, float).reshape(-1, 3, 3), M=np.asarray(M, object).reshape(-1))
def sub(s, k): return {a: s[a][k] for a in s}
def cat(*ss):
    ss = [s for s in ss if len(s['P'])]; return {a: np.concatenate([s[a] for s in ss]) for a in ss[0]}
def ids(P):
    _, i = np.unique(np.round(P.reshape(-1, 3) * Q).astype(np.int64), axis=0, return_inverse=True); return i.ravel().reshape(-1, 3)
def comps(P):
    w = ids(P); par = np.arange(w.max() + 1)
    def f(x):
        while par[x] != x: par[x] = par[par[x]]; x = par[x]
        return x
    for a, b, c in w:
        a = f(a); b = f(b)
        if a != b: par[b] = a
        c = f(c)
        if c != a: par[c] = a
    r = np.array([f(x) for x in w[:, 0]]); _, c = np.unique(r, return_inverse=True); return c.ravel()
def split_plane(s, n, d, eps=3e-4):
    """n·p = d 로 가른다. (안쪽 n·p<=d, 바깥쪽). 걸친 삼각형은 나눈다. 두 쪽이 새 점을 정확히 같이 쓴다."""
    n = np.asarray(n, float); D = s['P'] @ n - d; D[np.abs(D) < eps] = 0
    lo = (D <= 0).all(1); hi = (D >= 0).all(1) & ~lo; mix = ~(lo | hi); A = [sub(s, lo)]; B = [sub(s, hi)]; ra, rb = [], []
    for t in np.nonzero(mix)[0]:
        P, U, N, dd = s['P'][t], s['U'][t], s['N'][t], D[t]; pa, pb = [], []
        for i in range(3):
            j = (i + 1) % 3; v = (P[i], U[i], N[i])
            if dd[i] <= 0: pa.append(v)
            if dd[i] >= 0: pb.append(v)
            if dd[i] * dd[j] < 0:
                a, b = (i, j) if tuple(P[i]) < tuple(P[j]) else (j, i); k = dd[a] / (dd[a] - dd[b])      # 이웃과 같은 순서로 셈 → 같은 점
                w = tuple(x[a] + (x[b] - x[a]) * k for x in (P, U, N)); pa.append(w); pb.append(w)
        for poly, r in ((pa, ra), (pb, rb)):
            for i in range(1, len(poly) - 1):
                tri = (poly[0], poly[i], poly[i + 1])
                if np.linalg.norm(np.cross(tri[1][0] - tri[0][0], tri[2][0] - tri[0][0])) > 1e-10: r.append((tri, s['M'][t]))
    for r, L in ((ra, A), (rb, B)):
        if r: L.append(soup([[v[0] for v in t] for t, _ in r], [[v[1] for v in t] for t, _ in r], [[v[2] for v in t] for t, _ in r], [m for _, m in r]))
    return cat(*A), cat(*B)
def cut(s, n, d, pick, region=None):
    """평면 아래쪽(n·p<=d)의 이어진 덩이 중 pick(P) 가 참인 것만 떼어 낸다. 안 뗀 덩이는 자르기 전 모양 그대로 몸에 남는다."""
    reg = np.ones(len(s['P']), bool) if region is None else region(s['P'].mean(1)); R = sub(s, reg); keep = sub(s, ~reg)
    a, b = split_plane(R, n, d); c = comps(a['P']); ok = [k for k in range(c.max() + 1) if pick(a['P'][c == k])]
    sel = np.isin(c, ok); part = sub(a, sel); rest = sub(a, ~sel); return part, cat(keep, b, rest) if len(rest['P']) else cat(keep, b)
def loops(s, n, d, tol=6e-4):
    """평면 위의 열린 모서리 고리들. 돌려주는 것: [[(pA, uA, nA, pB, uB, nB), ...], ...] (이 덩이의 겉이 왼쪽인 순서)"""
    w = ids(s['P']); n = np.asarray(n, float); cnt = {}
    for t in w:
        for i in range(3): e = (t[i], t[(i + 1) % 3]); cnt[e] = cnt.get(e, 0) + 1
    nxt = {}
    for t in range(len(w)):
        for i in range(3):
            j = (i + 1) % 3; e = (w[t][i], w[t][j])
            if cnt.get((e[1], e[0]), 0) == 0 and abs(s['P'][t][i] @ n - d) < tol and abs(s['P'][t][j] @ n - d) < tol: nxt.setdefault(e[1], []).append((e[0], (s['P'][t][j], s['U'][t][j], s['N'][t][j], s['P'][t][i], s['U'][t][i], s['N'][t][i])))
    out = []
    while nxt:
        k0 = next(iter(nxt)); k = k0; L = []
        while k in nxt:
            to, seg = nxt[k].pop()
            if not nxt[k]: del nxt[k]
            L.append(seg); k = to
            if k == k0: break
        if len(L) > 2: out.append(L)
    return sorted(out, key=lambda L: -sum(np.linalg.norm(x[3] - x[0]) for x in L))
def plug(L, rings, mat, k=9):
    """고리 L 에서 시작해 rings = [(가운데(3), 크기배율), ...] 를 지나 마지막 점에서 닫히는 둥근 마개. 첫 고리는 가장자리 점을 그대로 쓰고(틈 없음)
    둘째부터는 k 점으로 줄인다. 색은 가장자리의 색이 그대로 이어진다. rings 의 마지막은 꼭지점."""
    m = len(L); V = np.array([x[0] for x in L]); c0 = V.mean(0); tip = np.asarray(rings[-1][0], float); k = min(k, m)
    ln = np.array([np.linalg.norm(x[3] - x[0]) for x in L]); at = np.concatenate([[0], np.cumsum(ln)]); g = np.minimum((at[:-1] / at[-1] * k).astype(int), k - 1); st = [int(np.nonzero(g == q)[0][0]) if (g == q).any() else None for q in range(k)]
    ok = [q for q in range(k) if st[q] is not None]; g = np.array([ok.index(q) for q in g]); st = [st[q] for q in ok]; k = len(st); R0 = V[st] - c0
    lay = [np.asarray(c, float) + R0 * f for c, f in rings[:-1]]; P, U = [], []
    for a in range(m):
        b = (a + 1) % m; ra, rb = g[a], g[b]; ua, ub = L[a][1], L[a][4]; ca, cb = (L[st[r]][1] for r in (ra, rb)); ca, cb = (ca if np.abs(ca - ua).max() < .05 else ua), (cb if np.abs(cb - ub).max() < .05 else ub); P.append((V[a], L[a][3], lay[0][ra])); U.append((ua, ub, ca))
        if ra != rb: P.append((L[a][3], lay[0][rb], lay[0][ra])); U.append((ub, cb, ca))
    for q in range(k):
        r = (q + 1) % k; ua, ub = L[st[q]][1], L[st[r]][1]
        if np.abs(ua - ub).max() > .035: ub = L[st[q]][4]                      # 그림 조각이 갈리는 자리만 따로
        for i in range(len(lay) - 1): P += [(lay[i][q], lay[i][r], lay[i + 1][r]), (lay[i][q], lay[i + 1][r], lay[i + 1][q])]; U += [(ua, ub, ub), (ua, ub, ua)]
        P.append((lay[-1][q], lay[-1][r], tip)); U.append((ua, ub, L[st[0]][1] if np.abs(ua - L[st[0]][1]).max() < .05 else ub))
    P = np.array(P); U = np.array(U); fn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); s = np.clip((P.mean(1) - c0) @ (tip - c0) / max((tip - c0) @ (tip - c0), 1e-9), 0, 1)[:, None]
    if np.sum(fn * (P.mean(1) - c0 - (tip - c0) * s * .8)) < 0: P = P[:, ::-1]; U = U[:, ::-1]; fn = -fn
    w = ids(P); acc = np.zeros((w.max() + 1, 3)); np.add.at(acc, w.ravel(), np.repeat(fn, 3, 0)); N = acc[w]; N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-12)
    return soup(P, U, N, [mat] * len(P))
def flat_cap(L, n, mat, uv=None):
    """몸 쪽 구멍을 막는 평평한 마개 (바깥 방향 n)"""
    c = np.mean([x[0] for x in L], 0); P = np.array([(x[0], x[3], c) for x in L]); U = np.array([(x[1], x[4], (x[1] + x[4]) / 2) if uv is None else (uv, uv, uv) for x in L]); fn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]).sum(0)
    if fn @ np.asarray(n, float) < 0: P = P[:, ::-1]; U = U[:, ::-1]
    nn = np.asarray(n, float) / np.linalg.norm(n); return soup(P, U, np.tile(nn, (len(P), 3, 1)), [mat] * len(P))
def color_split(s, cls, passes=3, mn=.012, samples=12):
    """cls(uv (k,2), p (k,3)) → 정수. 변을 따라 색 갈래가 바뀌는 자리에 점을 넣고 거기서 삼각형을 나눈다(이웃과 같은 점). 마지막에 삼각형 가운데의 갈래를 돌려준다."""
    for _ in range(passes):
        w = ids(s['P']); E = {}
        T = np.arange(1, samples) / samples; ea, eb, ek = [], [], []
        for t in range(len(w)):
            for i in range(3):
                j = (i + 1) % 3; k = (min(w[t][i], w[t][j]), max(w[t][i], w[t][j]))
                if k not in E: E[k] = None; ek.append(k); fl = w[t][i] > w[t][j]; a, b = (j, i) if fl else (i, j); ea.append((s['U'][t][a], s['P'][t][a])); eb.append((s['U'][t][b], s['P'][t][b]))
        ua = np.array([x[0] for x in ea]); ub = np.array([x[0] for x in eb]); pa = np.array([x[1] for x in ea]); pb = np.array([x[1] for x in eb])
        tt = np.arange(samples + 1) / samples; tt[0] = .02; tt[-1] = .98
        C = np.stack([cls(ua + (ub - ua) * t, pa + (pb - pa) * t) for t in tt], 1); ln = np.linalg.norm(pb - pa, axis=1)
        for e in range(len(ek)):
            ch = np.nonzero(C[e][1:] != C[e][:-1])[0]
            if len(ch) == 0 or ln[e] < mn * 1.5: continue
            k = (tt[ch[len(ch) // 2]] + tt[ch[len(ch) // 2] + 1]) / 2
            if k * ln[e] < mn or (1 - k) * ln[e] < mn: continue
            E[ek[e]] = k
        if not any(v is not None for v in E.values()): break
        P, U, N, M = [], [], [], []
        for t in range(len(w)):
            v = [(s['P'][t][i], s['U'][t][i], s['N'][t][i]) for i in range(3)]; mid = []
            for i in range(3):
                j = (i + 1) % 3; k = E[(min(w[t][i], w[t][j]), max(w[t][i], w[t][j]))]
                if k is None: mid.append(None); continue
                a, b = (j, i) if w[t][i] > w[t][j] else (i, j); mid.append(tuple(v[a][q] + (v[b][q] - v[a][q]) * k for q in range(3)))
            c = sum(x is not None for x in mid)
            if c == 0: tr = [v]
            elif c == 3: tr = [(v[0], mid[0], mid[2]), (mid[0], v[1], mid[1]), (mid[2], mid[1], v[2]), (mid[0], mid[1], mid[2])]
            elif c == 1: i = next(q for q in range(3) if mid[q] is not None); tr = [(v[i], mid[i], v[(i + 2) % 3]), (mid[i], v[(i + 1) % 3], v[(i + 2) % 3])]
            else:
                i = next(q for q in range(3) if mid[q] is None); a, b, c_ = v[i], v[(i + 1) % 3], v[(i + 2) % 3]; m1, m2 = mid[(i + 1) % 3], mid[(i + 2) % 3]; tr = [(c_, m2, m1), (a, b, m1), (a, m1, m2)]
            for x in tr: P.append([q[0] for q in x]); U.append([q[1] for q in x]); N.append([q[2] for q in x]); M.append(s['M'][t])
        s = soup(P, U, N, M)
    return s, cls(s['U'].mean(1), s['P'].mean(1))
def smooth_labels(P, lab, rounds=2):
    """작은 섬 지우기: 세 이웃이 모두 다른 같은 갈래면 따라간다"""
    w = ids(P)
    for _ in range(rounds):
        E = {}
        for t in range(len(w)):
            for i in range(3): E.setdefault((min(w[t][i], w[t][(i + 1) % 3]), max(w[t][i], w[t][(i + 1) % 3])), []).append(t)
        nb = [[] for _ in w]
        for L in E.values():
            for a in L: nb[a] += [b for b in L if b != a]
        new = lab.copy()
        for t in range(len(w)):
            L = [lab[b] for b in nb[t]]
            if L and all(x != lab[t] for x in L) and len(set(L)) == 1: new[t] = L[0]
        lab = new
    return lab
def drop_islands(P, lab, k, mn):
    """갈래 k 의 이어진 덩이 넓이가 mn(㎡)보다 작으면 둘레의 다수 갈래로"""
    a = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1) / 2; sel = np.nonzero(lab == k)[0]
    if len(sel) == 0: return lab
    c = comps(P[sel]); w = ids(P)
    for q in range(c.max() + 1):
        t = sel[c == q]
        if a[t].sum() < mn:
            v = set(w[t].ravel()); nb = [lab[i] for i in np.nonzero(np.isin(w, list(v)).any(1))[0] if lab[i] != k]
            if nb: lab[t] = max(set(nb), key=nb.count)
    return lab
def hidden(P, dirs=90, eps=.004):
    """밖이 보이는 몫 (0 = 어느 쪽에서 봐도 안 보인다) (Blender 의 BVH). P 만 가리개로 쓴다."""
    import bpy  # noqa: F401 (mathutils 를 쓰려면 먼저)
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    V = P.reshape(-1, 3); b = BVHTree.FromPolygons([tuple(v) for v in V], [(3 * i, 3 * i + 1, 3 * i + 2) for i in range(len(P))]); fn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)
    i = np.arange(dirs) + .5; ph = np.arccos(1 - 2 * i / dirs); th = np.pi * (1 + 5 ** .5) * i; D = np.stack([np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)], 1); W = np.array([[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4]], float); W /= W.sum(1, keepdims=True)
    out = np.zeros(len(P))                                              # 밖으로 빠져나간 빛줄기의 몫 0..1
    for t in range(len(P)):
        S = W @ P[t] + fn[t] * eps; dd = D[(D @ fn[t]) > .03]; out[t] = sum(b.ray_cast(Vector(q), Vector(d))[0] is None for q in S for d in dd) / (len(S) * len(dd))
    return out
def simplify(P, UV, F, ratio, keep=None, N0=None):
    """Blender 의 Decimate(collapse)로 삼각형을 줄인다. keep(p) → 0..1 (1 = 지킨다). 돌려주는 것: 수프(법선은 가까운 원래 점에서 옮긴다 → 점이 안 갈라진다)"""
    import bpy
    _, first, w = np.unique(np.round(P * Q).astype(np.int64), axis=0, return_index=True, return_inverse=True); w = w.ravel(); V = P[first]; T = w[F]; ok = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T = T[ok]; G = F[ok]
    bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('m'); me.from_pydata([tuple(v) for v in V], [], [tuple(int(x) for x in t) for t in T]); ul = me.uv_layers.new(name='uv'); ul.data.foreach_set('uv', UV[G].reshape(-1).astype(np.float32))
    ob = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(ob); m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True
    if keep is not None:
        g = ob.vertex_groups.new(name='w'); k = keep(V)
        for i in range(len(V)): g.add([i], float(1 - k[i]), 'REPLACE')
        m.vertex_group = 'w'; m.vertex_group_factor = 1.0
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); vt = np.array([v.co[:] for v in e.vertices]); lt = np.array([t.loops[:] for t in e.loop_triangles]); tv = np.array([t.vertices[:] for t in e.loop_triangles]); uv = np.zeros(len(e.loops) * 2, np.float32); e.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    p = vt[tv]; fn = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]); vn = np.zeros_like(vt); np.add.at(vn, tv.ravel(), np.repeat(fn, 3, 0)); vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-12)
    n = np.zeros_like(vt)
    for i in range(0, len(vt), 512):                                  # 가까운 원래 점 셋(같은 쪽을 보는 것만)의 법선을 거리로 섞는다
        dd = np.linalg.norm(vt[i:i + 512, None] - P[None], axis=2) + 1e-4 + 9 * (vn[i:i + 512] @ N0.T < .2); q = np.argpartition(dd, 3, axis=1)[:, :3]; w3 = 1 / np.take_along_axis(dd, q, 1) ** 2; n[i:i + 512] = np.einsum('ij,ijk->ik', w3, N0[q])
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); bad = (n * vn).sum(1) < .1; n[bad] = vn[bad]; return soup(p, uv[lt], n[tv], ['x'] * len(p))
