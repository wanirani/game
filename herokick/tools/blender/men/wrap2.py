# wrap2.py <이름>: 공통 두상을 받은 겉면(raw_<이름>.npz)에 감싼다. 표지점은 얼굴 그물 468개 + 귀 → tmp/wf_<이름>.npz
import sys; sys.dont_write_bytecode = True
import bpy, numpy as np, time
import mh, base, fast
from mathutils.bvhtree import BVHTree
from mathutils import Vector
z = np.load('../tmp/base.npz'); DD, nd = z['DD'], int(z['nd']); FA = DD[nd:]; use = np.unique(FA); G0 = base.game(base.P0, base.P0); inv = -np.ones(len(G0), int); inv[use] = np.arange(len(use)); FU = inv[FA]; g0 = G0[use]; GR = fast.graph(FU, len(use)); CN = np.load('../tmp/canon.npz')
sm = lambda a, c, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (c - a), 0, 1))
def tdisp(n): i, v = mh.target(n); D = np.zeros((len(mh.POS), 3)); D[i] = v; j = D[mh.JOINTS['head____head']].mean(0); return ((D - [0, j[1], j[2]]) * base.S)[use]
EARM = np.maximum(np.abs(tdisp('ears/l-ear-wing-incr')).max(1), np.abs(tdisp('ears/r-ear-wing-incr')).max(1)); EARM = sm(.0004, .0030, EARM)          # 귀의 점 (0…1)
def vnorm(G):
    N = np.zeros_like(G); f = np.cross(G[FU[:, 1]] - G[FU[:, 0]], G[FU[:, 2]] - G[FU[:, 0]])
    for k in range(3): np.add.at(N, FU[:, k], f)
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-15)
def basis():
    pre = ('head/', 'forehead/', 'eyebrows/', 'eyes/', 'nose/', 'mouth/', 'chin/', 'cheek/', 'ears/', 'neck/'); cols, keep = [], []
    for n in mh.NAMES:
        if n.startswith(pre) and 'scale-horiz' not in n[:5]:
            c = tdisp(n)
            if np.abs(c).max() > 1e-4: cols.append(c); keep.append(n)
    for r in ('caucasian', 'asian', 'african'): P = mh.macro({r: 1}, muscle=.8, weight=.42, prop=.8); cols.append(base.game(P, P)[use] - g0); keep.append('race ' + r)
    return np.stack(cols, -1), keep
def ears(V, T, C, tone):
    """옆모습에서 귀를 찾는다: 볼 · 목보다 5 mm 넘게 솟은 살 덩이 → [꼭대기, 아래, 뒤, 앞] (z, y) 와 x. 머리카락에 가리면 None"""
    out = []
    for s in (1, -1):
        W = V * [s, 1, 1]; t = T if s == 1 else T[:, ::-1]; im, dep, i, b = fast.shot(W, t, yaw=-np.pi / 2, box=(-.075, .045, 1.565, 1.725), ppm=1000, col=C); on = i >= 0; H, Wd = dep.shape; d = np.where(on, dep, -.1); A = np.asarray(im).astype(float)
        lum = A @ [.3, .59, .11]; skin = lum > tone @ [.3, .59, .11] * .42
        q = d.copy()
        for ax, n in ((0, 45), (1, 45)): q = np.lib.stride_tricks.sliding_window_view(np.pad(q, [(n // 2, n // 2) if a == ax else (0, 0) for a in (0, 1)], mode='edge'), n, ax); q = np.percentile(q, 22, axis=-1)
        m = (d - q > .005) & skin & on; y, x = np.mgrid[0:H, 0:Wd]; seed = m & (np.abs(x - 55) < 22) & (np.abs(y - (1.725 - 1.645) * 1000) < 28); r = seed.copy()
        for _ in range(80):
            e = r.copy(); e[1:] |= r[:-1]; e[:-1] |= r[1:]; e[:, 1:] |= r[:, :-1]; e[:, :-1] |= r[:, 1:]; e &= m
            if (e == r).all(): break
            r = e
        if r.sum() < 400: out.append(None); continue
        ys, xs = np.nonzero(r); h = ys.max() - ys.min(); w = xs.max() - xs.min(); to = lambda px, py: (px / 1000 - .075, 1.725 - py / 1000)
        # shot 의 가로는 yaw -90° 에서 앞(+z)이 오른쪽
        f = lambda k: np.array([d[ys[k], xs[k]] * s, to(xs[k], ys[k])[1], to(xs[k], ys[k])[0]]); out.append((h, w, f(ys.argmin()), f(ys.argmax()), f(xs.argmin()), f(xs.argmax())))
    return out
def run(man, quiet=False):
    t0 = time.time(); rw = np.load('../tmp/raw_%s.npz' % man); RV, RT, RU, IM, X, ok = rw['V'], rw['T'], rw['U'], rw['im'], rw['X'], rw['ok']; tc = fast.tex(IM, RU.mean(1)); cnt = np.bincount(RT.ravel(), minlength=len(RV)); VC = np.stack([np.bincount(RT.ravel(), np.repeat(tc[:, k], 3), len(RV)) for k in range(3)], 1) / np.maximum(cnt, 1)[:, None]
    cheek = X[[50, 280, 205, 425, 101, 330, 187, 411]]; k, d = fast.nearest(RV, cheek); tone = np.median(VC[k], 0); LUM = np.array([.3, .59, .11]); skinv = (VC @ LUM) / (tone @ LUM)
    rb = BVHTree.FromPolygons([tuple(x) for x in RV], [tuple(int(k) for k in t) for t in RT]); RN = np.cross(RV[RT[:, 1]] - RV[RT[:, 0]], RV[RT[:, 2]] - RV[RT[:, 0]]); RN /= np.linalg.norm(RN, axis=1, keepdims=True) + 1e-15
    Bm, keep = basis(); K = Bm.shape[-1]
    # 표지점: 세모와 무게중심으로 묶는다
    w = CN['w'] * ok; w = np.where(w > .04, w, 0); s = np.nonzero(w)[0]; lt = FU[CN['F'][s]]; lb = CN['B'][s]; tg = X[s]; lw = 1.1 * np.sqrt(w[s]); L0 = (g0[lt] * lb[..., None]).sum(1); LB = (Bm[lt] * lb[:, :, None, None]).sum(1)
    FEAT = set([33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246, 263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466, 61, 291, 0, 17, 13, 14, 37, 267, 84, 314, 78, 308, 2, 98, 327, 4, 1, 152]); lw = lw * np.array([2.0 if i in FEAT else 1.0 for i in s])
    # 귀
    E = eb = [None, None]; er = []            # 귀는 모두 같은 귀를 쓰므로 표지점에서 뺀다 (땋은 머리를 귀로 잘못 보던 것)
    
    for si, (a, b_) in enumerate(zip(E, eb)):
        if a is None or not (38 <= a[0] <= 80 and 18 <= a[1] <= 48): er.append(None); continue
        for u, v in zip(a[2:5], b_[2:5]): k, d = fast.nearest(g0, v[None]); L0 = np.vstack([L0, g0[k]]); LB = np.concatenate([LB, Bm[k]]); lt = np.vstack([lt, [k[0]] * 3]); lb = np.vstack([lb, [1, 0, 0]]); tg = np.vstack([tg, u]); lw = np.append(lw, 2.0)
        er.append((int(a[0]), int(a[1])))
    if not quiet: print(man, '살빛', tone.round(), '표지점', len(tg), '귀(세로 · 가로 mm)', er, '바탕 귀', [e and e[:2] for e in eb])
    wv = np.zeros(K); reg = np.full(K, 2e-3); reg[-3:] = 1e-3; reg[[i for i, n in enumerate(keep) if n.startswith('ears/')]] = 4e-3
    def closest(G, N, cap):
        C = np.full_like(G, np.nan); M = np.zeros_like(G); S = np.zeros(len(G))
        for i in range(len(G)):
            if EARM[i] > .3: continue
            h = rb.find_nearest(Vector(G[i]), cap)
            if h[0] is None: continue
            n = RN[h[2]]
            if n @ N[i] < .35: continue
            C[i] = h[0]; M[i] = n; S[i] = skinv[RT[h[2]]].mean()
        return C, M, S
    def maskw(G, S):
        """살이 드러난 얼굴만: 머리선 위 · 옷깃 · 뒤통수 · 어두운(머리카락) 자리는 뺀다"""
        up = G[:, 1] > 1.688; hair = np.where(up | (G[:, 2] < .045), sm(.55, .74, S), 1.0); return hair * sm(1.752, 1.735, G[:, 1]) * sm(1.535, 1.552, G[:, 1]) * sm(-.030, .015, G[:, 2] + .15 * (1.65 - G[:, 1]).clip(0)) * (1 - EARM)
    for it in range(12):
        G = g0 + Bm @ wv; N = vnorm(G); C, M, S = closest(G, N, .02 if it < 4 else .012); ok_ = S > 0; mw = maskw(G, S) * ok_
        if it > 2: mw *= np.exp(-(np.linalg.norm(np.nan_to_num(C - G), axis=1) / .006) ** 2 * .5)
        g = np.nonzero(mw > .02)[0]; W1 = np.sqrt(mw[g]); W2 = W1 * .15; A1 = np.einsum('ik,ikj->ij', M[g], Bm[g]) * W1[:, None]; r1 = ((C[g] - g0[g]) * M[g]).sum(1) * W1; A2 = (Bm[g] * W2[:, None, None]).reshape(-1, K); r2 = ((C[g] - g0[g]) * W2[:, None]).ravel(); A3 = (LB * lw[:, None, None]).reshape(-1, K); r3 = ((tg - L0) * lw[:, None]).ravel()
        H = A1.T @ A1 + A2.T @ A2 + A3.T @ A3; wv = np.clip(np.linalg.solve(H + np.diag(reg ** 2 * 60), A1.T @ r1 + A2.T @ r2 + A3.T @ r3), -1.2, 1.2)
        if it in (0, 11) and not quiet: G = g0 + Bm @ wv; e = np.linalg.norm((G[lt] * lb[..., None]).sum(1) - tg, axis=1) * 1000; print(it, '표지점 mm %.2f 95%% %.2f' % (e.mean(), np.percentile(e, 95)), '면 mm %.2f' % (1000 * np.abs(((C[g] - G[g]) * M[g]).sum(1)).mean()), flush=True)
    G = g0 + Bm @ wv; Gp = G.copy()
    def pull(G, rad, k=1.0):
        e = tg - (G[lt] * lb[..., None]).sum(1); P = (G[lt] * lb[..., None]).sum(1); D = np.linalg.norm(G[:, None] - P[None], axis=2); kf = np.exp(-(D / rad) ** 2) * np.minimum(lw, 1.5)[None]; return G + (kf[..., None] * e[None]).sum(1) / np.maximum(kf.sum(1), .6)[:, None] * k
    G = pull(G, .009); G = pull(G, .006)
    adj = [None]
    for it, rounds in enumerate((40, 25, 14, 8, 5, 3, 2, 1, 1)):
        N = vnorm(G); C, M, S = closest(G, N, .008); v = np.nan_to_num(C - G); v = (v * N).sum(1)[:, None] * N * .7 + v * .3; mw = maskw(G, S) * (S > 0) * (np.linalg.norm(v, axis=1) < .0075); u = v * mw[:, None]; ww = mw.copy(); z0 = np.zeros(len(G), bool)
        for _ in range(rounds): u = .5 * u + .5 * fast.relax(u, u, z0, GR, 1); ww = .5 * ww + .5 * fast.relax(ww, ww, z0, GR, 1)
        G = G + u / np.maximum(ww, .15)[:, None] * np.clip(ww / .5, 0, 1)[:, None]
        if it in (2, 5): G = pull(G, .005, .8)
    G = pull(G, .003, .7); N = vnorm(G); C, M, S = closest(G, N, .008); mw = maskw(G, S)
    e = np.linalg.norm((G[lt] * lb[..., None]).sum(1) - tg, axis=1) * 1000; print(man, '끝: 표지점 mm %.2f' % e.mean(), round(time.time() - t0, 1), 's', flush=True)
    np.savez('../tmp/wf_%s.npz' % man, G=G, N=N, Gp=Gp, w=wv, names=np.array(keep), mw=mw, S=S, tone=tone, ear=np.array([e is not None for e in er]))
if __name__ == '__main__':
    for m in sys.argv[1:]: run(m)
