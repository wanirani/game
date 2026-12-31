# base.py: 게임 머리의 바탕을 만든다 → tmp/base.npz
#   낮은 머리의 점마다 (촘촘한 세모, 무게중심), 질감 칸의 점마다 같은 것. 사람을 만들 때는 이 표만 읽는다
import head, mh, numpy as np, sys, math
SZ = 512                                        # 머리 살 칸
STRIP = (440, 512)                              # 목의 띠 (칸의 아래)
S = .1113; MID_Y, MID_Z = 7.64, .48             # dm → m, 머리 뼈의 자리(바탕의 head joint)를 여기에
GY, GZ = 1.6202, -.0056                         # 그 자리가 게임 몸에서 놓이는 높이와 앞뒤
def tri(F): return np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
P0 = head.MEAN; top = P0[:mh.NB, 1].max()
U4 = mh.UV[mh.FU]
chart = (U4[:, :, 0].min(1) > .635) & (U4[:, :, 1].min(1) > .14) & (U4[:, :, 1].max(1) < .87) & (mh.FV.max(1) < mh.NB)
D = tri(mh.FV[chart]); DU = np.concatenate([U4[chart][:, [0, 1, 2]], U4[chart][:, [0, 2, 3]]])
def joint(P, n): return P[mh.JOINTS[n]].mean(0)
def game(P, X):
    """몸 P 의 자리 X(dm) → 게임의 자리(m). 머리 뼈를 맞춘다"""
    j = joint(P, 'head____head'); return (X - [0, j[1], j[2]]) * S + [0, GY, GZ]
# ── uv 펴기
YK = (STRIP[0] - 6) / (.9925 - .6405)
def warp(uv):
    x = (uv[..., 1] - .4834) / .3315; s = np.sign(x); t = np.abs(x)                     # 가운데 줄 = .4834
    k = 1.2; y = .985 * (1 + k) * t / (1 + k * t)                                       # 얼굴의 가운데는 크게, 두피는 눌러 담는다
    return np.stack([(.5 + s * y / 2) * SZ, (uv[..., 0] - .6405) * YK + 3], -1)
def bary2(p, T):
    """p (N,2), T (N,3,2) → 무게중심"""
    a, b, c = T[:, 0], T[:, 1], T[:, 2]; v0, v1, v2 = b - a, c - a, p - a
    d = v0[:, 0] * v1[:, 1] - v1[:, 0] * v0[:, 1]; d = np.where(np.abs(d) < 1e-14, 1e-14, d)
    v = (v2[:, 0] * v1[:, 1] - v1[:, 0] * v2[:, 1]) / d; w = (v0[:, 0] * v2[:, 1] - v2[:, 0] * v0[:, 1]) / d
    return np.stack([1 - v - w, v, w], 1)
def locate(q):
    """uv → (촘촘한 세모, 무게중심)"""
    out = np.zeros(len(q), int); ob = np.zeros((len(q), 3))
    for i, p in enumerate(q):
        B = bary2(np.repeat(p[None], len(DU), 0), DU); m = B.min(1); k = m.argmax(); b = np.clip(B[k], 0, None); out[i] = k; ob[i] = b / b.sum()
    return out, ob
def raster(T2, W, H, pad=0.0):
    """세모(픽셀 자리)를 칠한다 → id(-1 = 없음), bary"""
    idm = np.full((H, W), -1, int); bm = np.zeros((H, W, 3))
    for i, t in enumerate(T2):
        x0, y0 = np.floor(t.min(0) - pad - .5).astype(int); x1, y1 = np.ceil(t.max(0) + pad + .5).astype(int); x0, y0 = max(0, x0), max(0, y0); x1, y1 = min(W, x1), min(H, y1)
        if x1 <= x0 or y1 <= y0: continue
        gx, gy = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); q = np.stack([gx.ravel(), gy.ravel()], 1)
        b = bary2(q, np.repeat(t[None], len(q), 0)); ok = b.min(1) >= -1e-6
        if ok.any(): Y = (q[ok, 1] - .5).astype(int); X = (q[ok, 0] - .5).astype(int); idm[Y, X] = i; bm[Y, X] = b[ok]
    return idm, bm
def grow(idm, bm, n):
    """칸 밖으로 n 픽셀 번지게"""
    for _ in range(n):
        e = idm < 0
        if not e.any(): break
        I2, B2 = idm.copy(), bm.copy()
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            si = np.roll(idm, (dy, dx), (0, 1)); sb = np.roll(bm, (dy, dx), (0, 1)); f = (I2 < 0) & (si >= 0); I2[f] = si[f]; B2[f] = sb[f]
        idm, bm = I2, B2
    return idm, bm

def build(budget=1330):
    p = head.proxy('proxies/body_male1591.pack'); V = head.fit(p, P0); U = p['uv'][p['FU']]
    kk = (V[p['F']][:, :, 1].min(1) > top - 3.6) & (U[:, :, 0].min(1) > .63) & (U[:, :, 1].min(1) > .14); Q = p['F'][kk]; QU = p['FU'][kk]
    key = {}; ids = []; inv = np.zeros(Q.shape, int)
    for i, (f, g) in enumerate(zip(Q, QU)):
        for j, (v, t) in enumerate(zip(f, g)):
            for n in key.get(v, []):
                if np.abs(p['uv'][ids[n][1]] - p['uv'][t]).max() < .003: inv[i, j] = n; break
            else: key.setdefault(v, []).append(len(ids)); inv[i, j] = len(ids); ids.append((v, t))
    vid = np.array([x[0] for x in ids]); uv = p['uv'][[x[1] for x in ids]]
    d0, b0 = locate(uv)
    # 좌우를 꼭 맞춘다: 왼쪽의 묶임을 뒤집어 오른쪽에 (세모 가르기도 대칭)
    return p, V, Q, inv, vid, uv, d0, b0

def order_loop(edges):
    from collections import defaultdict
    nb = defaultdict(list)
    for a, b in edges: nb[a].append(b); nb[b].append(a)
    L = [min(nb)]
    while True:
        n = [x for x in nb[L[-1]] if x not in L[-2:]] if len(L) > 1 else nb[L[-1]][:1]
        if not n or n[0] == L[0]: return L
        L.append(n[0])
NZ = -.014; RX, RZ = .0635, .0585                # 옷깃 안의 목: 가운데의 앞뒤 자리와 두 반지름 (m)
def collar(G):
    """게임 자리에서 옷깃에 가까울수록 목을 둥근 고리로 모은다 (모든 사람에게 같은 고리)"""
    t = np.clip((1.545 - G[:, 1]) / .040, 0, 1); t = t * t * (3 - 2 * t)
    front = np.clip((G[:, 2] - .03) / .05, 0, 1) * np.clip((G[:, 1] - 1.515) / .012, 0, 1); t = t * (1 - front)      # 턱 밑은 건드리지 않는다
    a = np.arctan2(G[:, 0], G[:, 2] - NZ); q = np.stack([RX * np.sin(a), G[:, 1], NZ + RZ * np.cos(a)], 1); return G + (q - G) * t[:, None]
if __name__ == '__main__':
    BUD = int(sys.argv[1]) if len(sys.argv) > 1 else 1300
    p, V, Q, inv, vid, uv, d, b = build()
    T = []
    for f in inv.tolist():                       # 네모를 짧은 대각선으로
        f = list(dict.fromkeys(f)); 
        if len(f) == 3: T.append(f); continue
        A = V[vid[f]]; T += [[f[0], f[1], f[2]], [f[0], f[2], f[3]]] if np.linalg.norm(A[0] - A[2]) <= np.linalg.norm(A[1] - A[3]) else [[f[0], f[1], f[3]], [f[1], f[2], f[3]]]
    uv = list(map(tuple, uv)); d = list(d); b = [tuple(x) for x in b]; pid = list(vid)      # pid: 같은 자리의 점(솔기)끼리 같은 번호
    # 솔기의 점은 한쪽의 묶임을 같이 쓴다
    first = {}
    for i, v in enumerate(pid):
        if v in first: d[i], b[i] = d[first[v]], b[first[v]]
        else: first[v] = i
    MEN = [mh.macro({r: 1}, old=o) for r in ('caucasian', 'asian', 'african') for o in (0, .15)]
    for P in MEN[:3]:
        for t in ('nose/nose-hump-incr', 'chin/chin-width-incr', 'chin/chin-prominent-incr'): mh.add(P, t, .8)
    MEN = np.stack([game(P, P) for P in MEN])
    def pts(dd, bb): return (MEN[:, D[dd]] * np.asarray(bb)[None, :, :, None]).sum(2)
    X = [pts(np.array(d), np.array(b))]; X = X[0]
    from collections import defaultdict
    def edges():
        e = defaultdict(list)
        for i, t in enumerate(T):
            for a, c in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])): e[(min(a, c), max(a, c))].append(i)
        return e
    ERR = {}
    def weight(q): x, y = q; return 1.0
    while len(T) < BUD:
        E = edges(); new = [e for e in E if e not in ERR]
        if new:
            mid = np.array([(np.array(uv[a]) + np.array(uv[c])) / 2 for a, c in new]); dd, bb = locate(mid); Y = pts(dd, bb); M = (X[:, [a for a, c in new]] + X[:, [c for a, c in new]]) / 2
            er = np.linalg.norm(Y - M, axis=2).mean(0); L = np.linalg.norm(X[0][[a for a, c in new]] - X[0][[c for a, c in new]], axis=1)
            g = Y[0]; # 앞 얼굴과 옆모습의 선에 더 준다. 정수리와 뒤통수는 머리카락이 가린다
            w = np.where((g[:, 1] > 1.70) | (g[:, 2] < -.02), .30, 1.0) * np.where((np.abs(g[:, 0]) > .066) & (g[:, 2] < .03), .55, 1.0)
            w = w * np.array([4.0 if len(E[e]) == 1 and g[k, 1] > 1.64 and g[k, 2] > .07 else 1.0 for k, e in enumerate(new)])      # 눈꺼풀의 테는 매끄럽게
            rim = np.array([len(E[e]) == 1 and (g[k, 2] < .075 or g[k, 1] < 1.56) for k, e in enumerate(new)])       # 솔기와 목의 고리는 쪼개지 않는다
            for k, e in enumerate(new): ERR[e] = (er[k] * w[k] * (L[k] > (.0034 if len(E[e]) == 1 else .0045)) * (er[k] < (.45 if len(E[e]) == 1 else .22) * L[k]) * (not rim[k]), dd[k], bb[k])
        # 가장 큰 것과 그 거울 짝을 함께 쪼갠다
        best = sorted(E, key=lambda e: -ERR[e][0])[:max(6, (BUD - len(T)) // 10)]; done = set(); n0 = len(T)
        for e in best:
            if any(t in done for t in E[e]): continue
            a, c = e; twin = [x for x in E if x != e and {pid[x[0]], pid[x[1]]} == {pid[a], pid[c]}]
            grp = [e] + twin; npid = max(pid) + 1
            if any(t in done for g in grp for t in E[g]): continue
            for (a, c) in grp:
                if any(t in done for t in E[(a, c)]): continue
                n = len(uv); uv.append(tuple((np.array(uv[a]) + np.array(uv[c])) / 2)); d.append(ERR[(a, c)][1] if (a, c) == e else ERR[e][1]); b.append(tuple(ERR[(a, c)][2] if (a, c) == e else ERR[e][2])); pid.append(npid)
                for t in E[(a, c)]:
                    f = T[t]; o = [x for x in f if x not in (a, c)][0]; i = f.index(o); q = [f[i], f[(i + 1) % 3], f[(i + 2) % 3]]; T[t] = [q[0], q[1], n]; T.append([q[0], n, q[2]]); done.add(t)
            if len(T) >= BUD: break
        X = pts(np.array(d), np.array(b))
        if len(T) == n0: break
    # 짧은 대각선으로 뒤집기: 쪼갠 뒤의 길쭉한 세모를 고친다
    for _ in range(4):
        E = edges(); done = set(); fl = 0
        for e, t in E.items():
            if len(t) != 2 or t[0] in done or t[1] in done: continue
            f, g = T[t[0]], T[t[1]]; o1 = [x for x in f if x not in e][0]; o2 = [x for x in g if x not in e][0]
            if (min(o1, o2), max(o1, o2)) in E: continue
            A = X[0]; la, lb = np.linalg.norm(A[e[0]] - A[e[1]]), np.linalg.norm(A[o1] - A[o2])
            if lb > la * .82: continue
            i = f.index(o1); q = [f[i], f[(i + 1) % 3], f[(i + 2) % 3]]; n1, n2 = [q[0], q[1], o2], [q[0], o2, q[2]]
            def nr(t3): u, v, w = A[t3]; n = np.cross(v - u, w - u); return n / (np.linalg.norm(n) + 1e-12)
            if min(nr(n1) @ nr(f), nr(n2) @ nr(g), nr(n1) @ nr(n2)) < .55: continue
            uu = np.array(uv); c2 = lambda u, v: u[0] * v[1] - u[1] * v[0]; s = lambda t3: c2(uu[t3[1]] - uu[t3[0]], uu[t3[2]] - uu[t3[0]])
            if s(n1) * s(f) <= 0 or s(n2) * s(f) <= 0: continue
            T[t[0]], T[t[1]] = n1, n2; done |= set(t); fl += 1
        if not fl: break
    print('머리 조각의 세모', len(T), '점', len(uv))
    uv = np.array(uv); d = np.array(d); b = np.array(b); pid = np.array(pid)
    np.savez('../tmp/chart.npz', uv=uv, d=d, b=b, pid=pid, T=np.array(T))
