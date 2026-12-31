# face2.py <이름 …>: 감싼 두상 + 읽은 색 → 얼굴 재료 (tmp/face/<이름>_*.png · .npz): 낮은 머리 · 살 비율 · 눈썹 가림판 · 눈 그림 · 두피 가림판
import sys, json, os, numpy as np, fast
from PIL import Image
B = '../'; OUT = B + 'tmp/face/'; os.makedirs(OUT, exist_ok=True)
z = np.load(B + 'tmp/base.npz'); d_, b_, kind, DD, idm, bm, nd, T, px = z['d'], z['b'], z['kind'], z['DD'], z['idm'], z['bm'], int(z['nd']), z['T'], z['px']; n0 = len(px); FA = DD[nd:]; use = np.unique(FA); inv = -np.ones(int(DD.max()) + 1, int); inv[use] = np.arange(len(use)); FU = inv[FA]; TD = inv[DD[np.maximum(idm, 0)]]; on = idm >= 0; GR = fast.graph(FU, len(use)); CN = np.load(B + 'tmp/canon.npz'); g0 = np.load(B + 'tmp/g0.npz'); G0, EARM = g0['g0'], g0['EARM']; common = np.load(B + 'src/common.npz'); LUM = np.array([.3, .59, .11])
sm = lambda a, c, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (c - a), 0, 1))
def blur(a, s):
    r = max(1, int(s * 3)); k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * s * s)); k /= k.sum(); a = np.asarray(a, np.float64)
    for ax in (0, 1): p = [(r, r) if i == ax else (0, 0) for i in range(a.ndim)]; q = np.pad(a, p, mode='edge'); q = np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), ax, q); a = q
    return a
def fblur(a, s):
    """칸 너비의 흐림 (FFT)"""
    H, W = a.shape[:2]; r = int(s * 3) + 1; x = np.arange(-r, r + 1); k = np.exp(-x ** 2 / (2 * s * s)); k /= k.sum(); f = a.astype(float).reshape(H, W, -1)
    for ax, n in ((0, H), (1, W)): m = n + 2 * r; q = np.pad(f, [(r, r) if i == ax else (0, 0) for i in range(3)], mode='edge'); K = np.fft.rfft(np.roll(np.pad(k, (0, m - len(k))), -r)); sh = [1, 1, 1]; sh[ax] = -1; q = np.fft.irfft(np.fft.rfft(q, axis=ax) * K.reshape(sh), m, axis=ax); f = np.take(q, np.arange(r, r + n), axis=ax)
    return f.reshape(a.shape)
def mblur(a, m, s): w = fblur(m.astype(float), s); return fblur(a * (m[..., None] if a.ndim == 3 else m), s) / np.maximum(w[..., None] if a.ndim == 3 else w, 1e-4), w
def fill(a, ok, rounds=900):
    """ok 가 아닌 칸을 둘레의 살로 채운다: 굵은 것부터"""
    o = np.where(ok[..., None], a, 0.); done = ok.copy()
    for s in (3, 7, 15, 34, 80): f, w = mblur(a, ok & on, s); g = ~done & (w > .02); o[g] = f[g]; done |= g
    o[~done] = f[~done]; k = ~ok
    for _ in range(3): b = fblur(o, 2.2); o[k] = b[k]
    return o
def lum(c): return c @ LUM
def vnorm(G, F=FU):
    N = np.zeros_like(G); f = np.cross(G[F[:, 1]] - G[F[:, 0]], G[F[:, 2]] - G[F[:, 0]])
    for k in range(3): np.add.at(N, F[:, k], f)
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-15)
def dil(m, n):
    for _ in range(n): e = m.copy(); e[1:] |= m[:-1]; e[:-1] |= m[1:]; e[:, 1:] |= m[:, :-1]; e[:, :-1] |= m[:, 1:]; m = e
    return m
def flood(seed, m, n=700):
    r = seed & m
    for _ in range(n):
        e = dil(r, 1) & m
        if (e == r).all(): break
        r = e
    return r
from collections import Counter
def rims():
    c = Counter((min(a, b), max(a, b)) for t in T.tolist() for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0]))); e = [k for k, n in c.items() if n == 1 and (kind[list(k)] == 0).all()]; R = []
    for s in (1, -1):
        q = [k for k in e if all(30 < (px[i][0] - 255.75) * s < 70 and 238 < px[i][1] < 256 for i in k)]; nb = {}
        for a, b in q: nb.setdefault(a, []).append(b); nb.setdefault(b, []).append(a)
        L = [next(iter(nb))]
        while True:
            n = [x for x in nb[L[-1]] if x not in L]
            if not n: break
            L.append(n[0])
        R.append(np.array(L))
    return R
RIMI = rims(); LID = {-1: [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246], 1: [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466]}
BROW = {-1: [70, 63, 105, 66, 107, 55, 65, 52, 53, 46], 1: [300, 293, 334, 296, 336, 285, 295, 282, 283, 276]}
_m = np.load(B + 'tmp/b_mean.npz'); AON = np.where(on, .62 + .38 * np.clip(_m['ao'] / .8, 0, 1) ** .8, 1.0)
LIPS = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146]
NA, RINGS = 12, (.5, .94, 1.32); COL, RZ, RX, NZ = 1.545, .0585, .0635, -.014
def inpoly(P, X, Y):
    c = np.zeros(X.shape, bool); j = len(P) - 1
    for i in range(len(P)): (x1, y1), (x2, y2) = P[i], P[j]; c ^= ((y1 > Y) != (y2 > Y)) & (X < (x2 - x1) * (Y - y1) / (y2 - y1 + 1e-12) + x1); j = i
    return c
def eyepatch(low):
    out, nr, ec, R = [], [], [], .0118
    for q, s in zip(RIMI, (1, -1)):
        r3 = low[q]; m = (r3[:, :2].max(0) + r3[:, :2].min(0)) / 2; sc = np.array([.0115, .0045]); A = (r3[:, :2] - m) / sc; h = np.hypot(*(r3[:, :2] - m).T); cz = np.median(r3[:, 2] - np.sqrt(np.maximum(R * R - np.minimum(h, R * .95) ** 2, 0))) - .0009
        def ray(a):
            v = np.array([np.cos(a), np.sin(a)]); best = 0
            for i in range(len(A)):
                u, w = A[i], A[(i + 1) % len(A)]; e = w - u; D = v[0] * -e[1] + v[1] * e[0]
                if abs(D) < 1e-9: continue
                t = (u[0] * -e[1] + u[1] * e[0]) / D; g = (v[0] * u[1] - v[1] * u[0]) / D
                if t > 0 and -1e-6 <= g <= 1 + 1e-6: best = max(best, t)
            return v * best * sc
        an = np.arctan2(*((r3[:, :2] - m) / sc).T[::-1]); o = np.argsort(an); zr = lambda a: np.interp((a + np.pi) % (2 * np.pi) - np.pi, np.r_[an[o] - 2 * np.pi, an[o], an[o] + 2 * np.pi], np.tile(r3[o, 2], 3))
        P = [m] + [m + ray(2 * np.pi * k / NA) * g for g in RINGS for k in range(NA)]
        for i, (x, y) in enumerate(P):
            dx, dy = x - m[0], y - m[1]; hh = min(np.hypot(dx, dy), R * .93); zz = np.sqrt(R * R - hh * hh); zs = cz + zz; ring = 0 if i == 0 else (i - 1) // NA + 1; e_ = zr(2 * np.pi * ((i - 1) % NA) / NA) if i else 0
            zs = zs if ring == 0 else min(zs, e_ + .0035) if ring == 1 else np.clip(zs, e_ - .0010, e_ - .0002) if ring == 2 else e_ - .0030; out.append([x, y, zs]); n = np.array([dx, dy, zz]); nr.append(n / np.linalg.norm(n))
        ec.append(m)
    return np.array(out), np.array(nr), np.array(ec)
def low_of(G):
    """촘촘한 두상 → 낮은 머리 + 눈알"""
    N = vnorm(G); tri = inv[DD[d_]]; lp = lambda A: (A[tri] * b_[:, :, None]).sum(1); low, ln = lp(G), lp(N); a = np.arctan2(low[:, 0], low[:, 2] - NZ); k3 = kind >= 4
    low[kind == 4] = np.stack([RX * np.sin(a), 1.512 + .012 * (1 - np.cos(a)) / 2, NZ + RZ * np.cos(a)], 1)[kind == 4]; low[kind == 5] = np.stack([RX * .95 * np.sin(a), np.full(len(a), 1.458), NZ + RZ * .95 * np.cos(a)], 1)[kind == 5]; ln[k3] = np.stack([np.sin(a), np.zeros(len(a)), np.cos(a)], 1)[k3]; ln /= np.linalg.norm(ln, axis=1, keepdims=True)
    ep, en, ec = eyepatch(low); return np.vstack([low, ep]), np.vstack([ln, en]), ec
def collar(G):
    t = np.clip((1.545 - G[:, 1]) / .040, 0, 1); t = t * t * (3 - 2 * t); fr = np.clip((G[:, 2] - .03) / .05, 0, 1) * np.clip((G[:, 1] - 1.515) / .012, 0, 1); t = t * (1 - fr); a = np.arctan2(G[:, 0], G[:, 2] - NZ); q = np.stack([RX * np.sin(a), G[:, 1], NZ + RZ * np.cos(a)], 1); return G + (q - G) * t[:, None]
def skull(G, fix):
    """드러난 얼굴은 그 사람, 머리카락 밑 · 귀 · 뒤통수는 공통 두개골 + 이어진 옮김(멀수록 0)"""
    D = G - G0; U = fast.relax(np.where(fix[:, None], D, 0.), D, fix, GR, 1500, .9985); return G0 + U
def run(man, side=1, beard=False, lip=None):
    f = np.load(B + 'tmp/wf_%s.npz' % man); k = np.load(B + 'tmp/bk_%s.npz' % man); rw = np.load(B + 'tmp/raw_%s.npz' % man); G, mw, S = f['G'], f['mw'], f['S']; col = k['col'].astype(float); ds, g = k['ds'], k['g']; pos, tn = k['pos'], k['tn']; dx = np.arange(512) - 255.25
    X468 = (G[FU[CN['F']]] * CN['B'][..., None]).sum(1)
    # 표지점의 칸 자리
    ys, xs = np.nonzero(on & (tn[..., 2] > .1)); near, dd = fast.nearest(pos[ys, xs], X468, .02); uv = np.stack([xs[near], ys[near]], 1).astype(float)
    cheek = np.zeros((512, 512), bool)
    for i in (50, 280, 205, 425, 101, 330, 187, 411, 151, 108, 337): x, y = uv[i].astype(int); cheek[y - 5:y + 6, x - 5:x + 6] = True
    base_tone = np.median(col[cheek & g & (np.abs(ds) < .004)], 0); L = lum(col) / lum(base_tone); y3, z3 = pos[..., 1], pos[..., 2]
    # ── 머리카락: 두피에서 이어진 어두운 칸 (눈썹 · 수염 · 콧구멍은 이어지지 않는다)
    top = ~g | (y3 > 1.70) | ((z3 < .02) & (y3 > 1.60)); dark = (L < .62) | (np.abs(ds) > .0045) | ~g; upper = (y3 > 1.672) | (z3 < .035); seed = (y3 > 1.745) & on; hair = flood(seed, dark & upper & on & (y3 > 1.545)); hair |= on & (y3 > 1.752)
    YY, XX = np.mgrid[0:512, 0:512]; bz = np.zeros((512, 512), bool)
    for s in (1, -1): P = uv[BROW[s]]; c = P.mean(0); bz |= inpoly((P - c) * [1.12, 1.6] + c, XX, YY)
    cover = bool((np.abs(ds)[bz] > .0045).mean() > .25)
    if not cover: hair &= ~dil(bz, 3)
    hair_e = flood(dil(hair, 3), (L < .80) & on & upper & ~dil(bz, 3)) | dil(hair, 5); hair_e = dil(hair_e, 2) & on
    if not cover: hair_e &= ~dil(bz, 2)
    earw = (EARM[TD] * bm).sum(2); ear = (earw > .45) & on; ear3 = dil(ear, 2) & on
    bad = ~g | hair_e | (np.abs(ds) > .006) | ear3 | ((y3 < 1.53) & ((col.max(2) - col.min(2) < 26)))      # 옷깃의 흰 조각도
    bad |= (L < .5) & (y3 < 1.56)
    bad |= dil((L < .78) & (z3 < .058) & (y3 > 1.62) & on, 6) & (z3 < .066)                     # 관자놀이에 남은 머리카락 그림자
    bad |= (z3 < .030) & (y3 > 1.632) & on                                                    # 옆머리(귀 위 · 구레나룻)의 짧은 털
    if man in ('b2', 'd4'):                                                                  # 옆턱에 남은 수염은 둘레의 살로
        rel = lum(mblur(col, on & ~hair_e, 6)[0]) / lum(base_tone); bad |= dil(((rel < (.80 if man == 'b2' else .74)) | (L < .62)) & (y3 < 1.650) & (y3 > 1.548) & (z3 < .078) & on, 6) & (z3 < .083) & (y3 < 1.652)
    lab = {'hair': hair, 'bad': bad}
    # ── 좋은 쪽을 거울로
    R = col.copy()
    if side:
        m = col[:, ::-1]; mb = bad[:, ::-1]; up_ = sm(1.632, 1.645, y3); q_ = -dx * side; w = sm(34, 78, q_)[None, :] * (1 - up_) + sm(6, 20, q_)[None, :] * up_; R = col * (1 - w[..., None]) + m * w[..., None]; bad = np.where(w > .5, mb, bad) | (bad & mb)
    # ── 눈썹
    brow = np.zeros((512, 512)); zone = np.zeros((512, 512), bool)
    for s in (1, -1):
        P = uv[BROW[s]]; c = P.mean(0); z1 = inpoly((P - c) * ([1.13, 2.1] if os.path.exists(B + 'tmp/pic_%s.npz' % man) and man in ('n09', 'a1') else [1.10, 1.5]) + c + ([0, 1.5] if man in ('n09', 'a1') else 0), XX, YY); zone |= dil(z1, 3)
    around = dil(zone, 9) & ~zone & ~bad & on; sk, w = mblur(R, around, 9); l0 = lum(sk); lb = lum(R); inner = zone & on & ~bad; dk = np.percentile(lb[inner], 12) if inner.any() else 0; al = np.clip((l0 * .93 - lb) / np.maximum(l0 * .93 - dk, 8), 0, 1) * inner; soft = fblur(zone.astype(float), 2.0); brow = np.clip(al * 1.12, 0, 1) * sm(.35, .75, soft)
    lidb = np.zeros((512, 512), bool)
    for s in (1, -1): P = uv[LID[s]]; c = P.mean(0); lidb |= inpoly((P - c) * [1.12, 1.4 if man in ('n09', 'a1') else 1.9] + c, XX, YY)
    brow *= ~dil(lidb, 1)
    # ── 살: 눈썹 · 머리카락 밑을 채운다
    ok = ~bad & on & ~(zone & (brow > .02)); 
    if beard is True: ok &= ~((L < .8) & (y3 < 1.625))
    A = fill(R, ok); rt = A / base_tone
    # 짙은 살의 그림은 밝고 어두움이 세다: 비율을 눌러 다른 살빛에도 맞게
    dk_ = np.clip((95 - lum(base_tone)) / 40, 0, 1); rt = np.clip(rt, .05, 3) ** (1 - .22 * dk_)
    # 이마는 좌우를 고르게, 결만 남긴다
    w = (sm(1.688, 1.704, y3) * (z3 > .0))[..., None]; lo = fblur(rt, 9); lo2 = (lo + lo[:, ::-1]) / 2; lo2 = fblur(lo2, 10); rt = rt * (1 - w) + (lo2 * (1 + (rt / np.maximum(lo, .05) - 1) * .8 * np.clip(fblur((~dil(~ok, 7)).astype(float), 3), 0, 1)[..., None])) * w
    # 입술: 어느 살빛에서도 뜨지 않게 평균을 정해진 비율로
    lz = np.zeros((512, 512), bool); lz |= inpoly(uv[LIPS], XX, YY); lw = fblur(lz.astype(float), 1.3)[..., None]; mu = np.median(rt[lz], 0); tgt = np.clip(.5 * mu + .5 * np.array([.90, .70, .77]), [.80, .58, .64], [.95, .76, .84]) if not lip else np.array(lip); rl = np.clip(rt / mu, .35, 1.22) ** .85 * tgt; rt = rt * (1 - lw) + rl * lw
    # 입술 틈: 매끈한 어두운 줄 하나
    up = uv[[78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308]]; dn_ = uv[[78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308]]; ml = (up + dn_) / 2; lx = np.interp(np.linspace(0, 10, 200), range(11), ml[:, 0]); ly = np.interp(np.linspace(0, 10, 200), range(11), ml[:, 1]); half = np.abs(up - dn_)[:, 1].mean() / 2; dl = np.full((512, 512), 99.); bx_ = slice(int(ly.min()) - 12, int(ly.max()) + 13), slice(int(lx.min()) - 12, int(lx.max()) + 13); dl[bx_] = np.sqrt((XX[bx_][..., None] - lx) ** 2 + (YY[bx_][..., None] - ly) ** 2).min(-1); sl = np.exp(-(np.maximum(dl - half * .6, 0) / 1.15) ** 2)[..., None]; rt = rt * (1 - sl) + np.array([.42, .27, .28]) * sl
    # 낮은 빛을 고른다
    face = on & (y3 > 1.56); lowf, _ = mblur(rt, on & ~lidb, 26); l1 = lum(lowf); keep = np.full(l1.shape, .42 - .15 * dk_); flat = (np.clip(l1, .1, 3) ** (keep - 1)); rt = rt * flat[..., None]; ch = lowf / np.maximum(l1, .05)[..., None]; rt = rt / ch ** (.68 + .2 * dk_)
    mid = lum(mblur(rt, on & ~lidb, 7)[0]) / lum(mblur(rt, on & ~lidb, 26)[0]); rt = rt * (np.clip(np.nan_to_num(mid, nan=1.), .3, 3) ** -.28)[..., None]
    # 한쪽에서 온 빛: 굵은 명암을 좌우 같게, 밝은 쪽으로 조금
    c4 = mblur(rt, on & ~lidb, 4)[0]; l4 = lum(c4); lr = l4[:, ::-1]; tg = .62 * (l4 + lr) / 2 + .38 * np.maximum(l4, lr); k4 = np.clip(np.nan_to_num(tg / np.maximum(l4, .05), nan=1.), .75, 1.55) ** .9
    h4 = c4 / np.maximum(l4, .05)[..., None]; hm = (h4 + h4[:, ::-1]) / 2; hb = mblur(hm, on & ~lidb & ~dil(lz, 2), 12)[0]; ht = hm / np.clip(hb, .3, 3) ** .55 * np.median(hb[face], 0) ** .55; k4 = k4[..., None] * np.clip(np.nan_to_num(ht / np.maximum(h4, .05), nan=1.), .7, 1.4); fm_ = fblur((face & (z3 > .0) & ~lidb & ~dil(lz, 1)).astype(float), 2)[..., None]; k4 = 1 + (fblur(k4, 1.5) - 1) * fm_; rt = rt * k4
    # 높은 빛(번들거림)은 누른다
    l2 = lum(rt); hi = np.clip(l2 - 1.10, 0, None); rt = rt * ((l2 - hi * .65) / np.maximum(l2, .05))[..., None]
    # 귀 · 두피
    if os.path.exists(B + 'tmp/ear.npy'): e = np.load(B + 'tmp/ear.npy') * np.array([.955, 1.01, 1.035]); w = fblur(ear3.astype(float), 1.8)[..., None]; rt = rt * (1 - w) + e * w
    sc = (np.maximum(sm(1.735, 1.755, y3), sm(.0, -.025, z3) * sm(1.60, 1.63, y3)) * (1 - fblur(ear3.astype(float), 1.8)))[..., None]; rt = rt * (1 - sc) + np.array([.98, .97, .96]) * sc
    nk = AON[..., None] * np.array([.985, .955, .94]); w = np.maximum(sm(1.575, 1.548, y3 + .35 * np.clip(z3, 0, 1)), sm(.035, .0, z3) * sm(1.622, 1.585, y3))[..., None] * .92; nk = nk * (1 - .20 * sm(.1, .6, -tn[..., 1]) * sm(1.50, 1.53, y3))[..., None]; rt = rt * (1 - w) + nk * w      # 목은 모두 같은 가림(솔기가 이어진다)
    noise = np.random.default_rng(5).normal(0, .012, (512, 512)); fillk = fblur((~ok).astype(float), 1.5); rt = rt * (1 + (noise * fillk)[..., None])
    # 눈알 칸: 눈꺼풀 살
    rt[2:42, 224:288] = np.array([.80, .70, .66])
    rt = np.where(on[..., None], rt, np.array([.95, .93, .92])); dead = ~dil(on, 6); rt[dead] = 1.0; rt[2:42, 224:288] = np.array([.80, .70, .66])
    # ── 자리
    vis = (mw > .35) & (EARM < .05); fix = vis & (G[:, 1] > 1.55); GF = collar(skull(G, fix)); P, N, ec = low_of(GF)
    # ── 눈: 받은 겉면을 정면에서 (왼 · 오른 가운데 또렷한 쪽)
    V, RT, U, IM = rw['V'], rw['T'], rw['U'], rw['im']; best = None; s = 1 if side >= 0 else -1; e = 0 if s == 1 else 1; ppm = 2105 * 3; bx = (ec[e][0] - .0152, ec[e][0] + .0152, ec[e][1] - .0095, ec[e][1] + .0095); im, dep, i, bb = fast.shot(V, RT, U=U, im=IM, box=bx, ppm=ppm); a = np.asarray(im).astype(float)
    if os.path.exists(B + 'tmp/pic_%s.npz' % man):                       # 정면 그림이 있으면 눈도 그림에서 (더 또렷하다)
        import picfront; pc = np.load(B + 'tmp/pic_%s.npz' % man); pi = np.asarray(Image.open(str(pc['pic'])).convert('RGB')).astype(float); h_, w_ = a.shape[:2]; gx, gy = np.meshgrid(bx[0] + (np.arange(w_) + .5) / ppm, bx[3] - (np.arange(h_) + .5) / ppm); q = picfront.warp(np.stack([gx.ravel(), gy.ravel()], 1), pc['X'][:, :2], pc['P'], .006); pi = fblur(pi, .8); u, v = np.clip(q[:, 0], 0, pi.shape[1] - 1.01), np.clip(q[:, 1], 0, pi.shape[0] - 1.01); x0, y0 = u.astype(int), v.astype(int); fx, fy = (u - x0)[:, None], (v - y0)[:, None]; a = ((pi[y0, x0] * (1 - fx) + pi[y0, x0 + 1] * fx) * (1 - fy) + (pi[y0 + 1, x0] * (1 - fx) + pi[y0 + 1, x0 + 1] * fx) * fy).reshape(h_, w_, 3)
    if s == -1: a = a[:, ::-1]
    H, W = a.shape[:2]; lp = X468[LID[s]]; q = np.stack([(lp[:, 0] - ec[e][0]) * s / .0304 * W + W / 2, H / 2 - (lp[:, 1] - ec[e][1]) / .019 * H], 1); c = q.mean(0); yy, xx = np.mgrid[0:H, 0:W] + .5; m = inpoly((q - c) * [1.03, 1.10] + c, xx, yy).astype(float); lash = np.zeros((H, W))
    al = fblur(m, 2.2); al = np.clip(al * 1.35 - .1, 0, 1); im = Image.fromarray(np.dstack([np.clip(a, 0, 255), al * 255]).astype(np.uint8)).resize((64, 40), Image.LANCZOS)
    rm = []
    r3 = P[RIMI[0]] ; rm = np.stack([(r3[:, 0] - ec[0][0]) * 100, -(r3[:, 1] - ec[0][1]) * 100], 1)
    im.save(OUT + man + '_eye.png'); Image.fromarray(np.clip(rt / 1.18 * 255, 0, 255).astype(np.uint8)).save(OUT + man + '_skin.png'); Image.fromarray((np.clip(brow, 0, 1) * 255).astype(np.uint8)).save(OUT + man + '_brow.png')
    np.savez(OUT + man + '.npz', P=P, N=N, ec=ec, rim=rm, GF=GF, G=G, fix=fix, tone=base_tone, uv=uv, hair=hair, L=L.astype(np.float32), ds=ds, ear=ear, rt=rt.astype(np.float32), ok=ok); print(man, '살빛', base_tone.round(), '눈 너비 mm', round((rm[:, 0].max() - rm[:, 0].min()) * 10, 1), '높이', round((rm[:, 1].max() - rm[:, 1].min()) * 10, 1), '머리카락 칸', int(hair.sum()), '눈썹', round(float(brow.sum())))
def view(man, tone=(176, 124, 98)):
    """빠른 확인: 살 비율 × 살빛 × 1.0, 눈썹 · 눈을 얹어 네 쪽"""
    f = np.load(OUT + man + '.npz'); P, N = f['P'], f['N']; sk = np.asarray(Image.open(OUT + man + '_skin.png')).astype(float) / 255 * 1.18 * np.array(tone); br = np.asarray(Image.open(OUT + man + '_brow.png')).astype(float)[..., None] / 255 * .95; sk = sk * (1 - br) + np.array([24, 17, 15]) * br; T2 = np.asarray(common['T']); uv = common['uv'].copy(); ec = f['ec']; e = np.asarray(Image.open(OUT + man + '_eye.png')).astype(float); a = e[..., 3:] / 255; sk[2:42, 224:288] = sk[2:42, 224:288] * (1 - a) + e[..., :3] * a
    for s in range(2):
        for i in range(n0 + s * 37, n0 + s * 37 + 37): x = (P[i, 0] - ec[s][0]) * (-1 if s else 1); y = P[i, 1] - ec[s][1]; uv[i] = [(224 + np.clip((x / .0304 + .5) * 64, 1, 63)) / 512, (2 + np.clip((.5 - y / .019) * 40, 1, 39)) / 512]
    U = np.stack([uv[:, 0], 1 - uv[:, 1]], 1)[T2]; return fast.row([fast.shot(P, T2, U=U, im=sk, yaw=y, box=(-.105, .105, 1.52, 1.79), ppm=2000, light=y == -.71, N=N)[0] for y in (0, -.7, -np.pi / 2, .7)] + [fast.shot(P, T2, yaw=-.7, box=(-.105, .105, 1.52, 1.79), ppm=2000, light=True)[0]])
if __name__ == '__main__':
    R = []
    for a in sys.argv[1:]: m, *o = a.split(':'); run(m, side=int(o[0]) if o else 1); R.append(view(m))
    fast.col(R).save(B + 'tmp/face.jpg', quality=90)
