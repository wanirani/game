# unwrap.py: 겉면을 방향이 비슷한 조각으로 나눠 펴고 네모 안에 채운다 → (세모, 3, 2) 칸 단위 uv
import numpy as np
def unwrap(P, T, W=1024, H=512, pad=3, lim=.55, loose=.22):
    a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; n = np.cross(b - a, c - a); ar = np.linalg.norm(n, axis=1); n = n / (ar[:, None] + 1e-15); ed = {}
    for i, t in enumerate(T.tolist()):
        for u, v in ((0, 1), (1, 2), (2, 0)): ed.setdefault((min(t[u], t[v]), max(t[u], t[v])), []).append(i)
    nb = [[] for _ in T]
    for f in ed.values():
        for i in f: nb[i] += [j for j in f if j != i]
    ch = -np.ones(len(T), int); ax = []
    for s in np.argsort(-ar):
        if ch[s] >= 0: continue
        k = len(ax); m = n[s].copy()
        for _ in range(3):                                      # 축을 다시 잡으며 키운다
            seen = {int(s)}; st = [int(s)]
            while st:
                i = st.pop()
                for j in nb[i]:
                    if j not in seen and ch[j] < 0 and n[j] @ m > lim: seen.add(j); st.append(j)
            q = list(seen); m2 = (n[q] * ar[q, None]).sum(0); m2 /= np.linalg.norm(m2) + 1e-15
            if (n[q] @ m2).min() < .25: break
            m = m2
        ch[list(seen)] = k; ax.append(m)
    ax = np.array(ax)
    for _ in range(6):                                          # 작은 조각은 곁의 큰 조각으로
        cnt = np.bincount(ch, minlength=len(ax)); mv = 0
        for i in np.nonzero(cnt[ch] < 6)[0]:
            o = [ch[j] for j in nb[i] if ch[j] != ch[i] and cnt[ch[j]] >= cnt[ch[i]] and n[i] @ ax[ch[j]] > loose]
            if o: ch[i] = max(o, key=lambda k: (cnt[k], n[i] @ ax[k])); mv += 1
        if not mv: break
    isl = []; uv = np.zeros((len(T), 3, 2))
    for k in np.unique(ch):
        # 이어지지 않은 것은 따로
        left = set(np.nonzero(ch == k)[0].tolist())
        while left:
            s = left.pop(); g = [s]; st = [s]
            while st:
                for j in nb[st.pop()]:
                    if j in left: left.discard(j); g.append(j); st.append(j)
            m = ax[k]; u = np.cross([0, 1, 0] if abs(m[1]) < .9 else [0, 0, 1], m); u /= np.linalg.norm(u); v = np.cross(m, u); q = np.stack([P[T[g]] @ u, P[T[g]] @ v], -1); best = None
            for th in np.linspace(0, np.pi / 2, 10)[:-1]:
                co, si = np.cos(th), np.sin(th); r = np.stack([q[..., 0] * co - q[..., 1] * si, q[..., 0] * si + q[..., 1] * co], -1); e = r.reshape(-1, 2); d = e.max(0) - e.min(0)
                if best is None or d.prod() < best[0]: best = (d.prod(), r - e.min(0), d)
            r, d = best[1], best[2]
            if d[1] > d[0]: r = np.stack([r[..., 1], d[0] - r[..., 0]], -1); d = d[::-1]
            isl.append((g, r, d))
    isl.sort(key=lambda z: -z[2][1])
    def pack(sc):
        """하늘선 채우기"""
        sky = np.zeros(W, int); at = []
        for g, r, d in isl:
            w, h = int(np.ceil(d[0] * sc)) + 2 * pad, int(np.ceil(d[1] * sc)) + 2 * pad
            if w > W: return None
            x = np.arange(0, W - w + 1, 4); top = np.array([sky[i:i + w].max() for i in x]); i = int(np.argmin(top)); y = top[i]
            if y + h > H: return None
            sky[x[i]:x[i] + w] = y + h; at.append((x[i] + pad, y + pad))
        return at
    lo, hi = 100., 20000.
    for _ in range(18):
        mid = (lo * hi) ** .5; a_ = pack(mid)
        if a_ is None: hi = mid
        else: lo, ans = mid, a_
    for (g, r, d), (x, y) in zip(isl, ans): uv[g] = r * lo + [x, y]
    return uv, len(isl), lo
