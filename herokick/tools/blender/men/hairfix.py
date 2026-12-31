# hairfix.py [h## …]: scalpfix · scalps 다음의 마지막 손질 (블렌더 파이썬). 다시 돌리려면 scalpfix 부터
#   1 늘어진 홑겹 머리카락은 안쪽에서도 보이게 뒤집은 세모를 더한다 (안쪽에서 외곽선 껍데기의 조각이 비치던 것)   2 늘어진 가는 끝의 외곽선은 가늘게
#   3 그림: 결을 세우고 정수리 둘레에 부드러운 윤을 넣는다   4 두피 가림판: 이마 · 관자놀이 · 목덜미의 끝을 한 올씩 풀어 살에 잇는다
import sys, os, numpy as np, hairx as H, face2 as F, fast
from PIL import Image
from mathutils import Vector
S = F.B + 'src/'; sm = F.sm; bl = F.fblur; X = H.MEANPOS; on = X[..., 1] > 1; HT = H.bvh(H.MEAN[:H.n0], H.T0); EAR = F.dil(H._e2 & on, 1)
def sided(z):
    P, T = z['P'], z['T'].astype(int); a = P[T]; n = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12; c = a.mean(1); d, _, _ = H.signed(HT, c); tb = H.bvh(P, T); open_ = np.zeros(len(T), bool)
    for i in np.nonzero((d > .009) & (c[:, 1] < 1.70))[0]:
        o = Vector(c[i] - n[i] * .0006); r = Vector(-n[i]); h1 = tb.ray_cast(o, r, .030); h2 = HT.ray_cast(o, r, .030)
        solid = h1[0] is not None and n[h1[2]] @ -n[i] < 0      # 맞은편에 등을 보인 겉면이 있으면 속이 찬 가닥
        open_[i] = not solid and (h2[0] is None or h2[3] > .012)
    return open_, d
def plain(z, h):
    """늘어진 데의 결 없는 세모 (받은 두상에서 옷 · 어깨에 가려 색을 못 받은 판): 등 뒤에 민무늬 널빤지로 보였다"""
    im = np.asarray(Image.open(S + 'hair_%s.png' % h).convert('L')).astype(float) / 255; Hh, W = im.shape; u, T, P = z['uv'], z['T'].astype(int), z['P']; d = np.sqrt(bl((im - bl(im, 3)) ** 2, 2) + 1e-9)
    p = np.concatenate([u[T].mean(1)[None], (u[T] + np.roll(u[T], 1, 1)).transpose(1, 0, 2) / 2]); v = np.mean([d[np.clip((q[:, 1] * Hh).astype(int), 0, Hh - 1), np.clip((q[:, 0] * W).astype(int), 0, W - 1)] for q in p], 0)
    a = P[T]; area = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1) / 2; low = a[..., 1].mean(1) < 1.60; m = np.median(v); k = low & (v < .26 * m) & (area > 4e-5)
    if h == 'h08': k |= (a[..., 1].min(1) < 1.525) & (v < .5 * m)
    for _ in range(3): near = np.zeros(len(P), bool); near[T[k]] = True; k |= low & (v < (.52 if h in ('h06', 'h08') else .3) * m) & (near[T].sum(1) >= 1)      # 그 판에 잇닿은 반쯤 민무늬인 조각까지
    return k
def fuzz(sc, rng, y0=1.60):
    """가림판의 끝에서 아래로(그림의 아래 = 이마 쪽) 짧은 올이 풀려 나온다"""
    q = sc.copy(); m = on & (X[..., 1] > y0) & ~EAR; o = np.zeros_like(sc); n = 9
    for k in range(3):
        r = rng.normal(0, 1, (512, 512)); r = np.stack([bl(r, .8)]).squeeze(); r /= r.std(); L = rng.random((512, 512)); L = bl(L, .7); L = (L - L.min()) / (L.max() - L.min())
    col = np.convolve(rng.normal(0, 1, 560), [.25, .5, .25], 'same')[:512]; col = np.clip(.5 + .42 * col, 0, 1.25)      # 세로줄마다 올의 길이가 다르다
    for s_ in range(1, n + 1):
        lean = np.round((np.arange(512) - 255.5) / 255 * s_ * .5).astype(int); up = np.roll(sc, s_, 0); up = up[:, np.clip(np.arange(512) - lean, 0, 511)]; k = np.clip(col * n * 1.15 - s_ + .5, 0, 1) * (1 - s_ / (n + 3)); o = np.maximum(o, up * k[None, :])
    w = sm(.012, .035, X[..., 2]) * m; return np.maximum(q, o * w * .9)
def meet(sc, P, T, R=7.0):
    """이마 선을 머리카락의 앞 끝에 맞춘다: 머리카락보다 멀리 내려온 두피는 걷는다 (이마에 다른 색 띠가 둘린 것처럼 보였다). R = 머리카락 앞에 남기는 두피 (칸)"""
    tb = H.bvh(P, T); q = on & (X[..., 2] > .030) & (X[..., 1] > 1.66) & (sc > .02); ys, xs = np.nonzero(q); cov = np.zeros(sc.shape, bool)
    for y, x in zip(ys, xs):
        n = H.TN[y, x] * .5 + np.array([0, .12, .5]); n /= np.linalg.norm(n); cov[y, x] = tb.ray_cast(Vector(X[y, x] - H.TN[y, x] * .003), Vector(n), .07)[0] is not None
    cov = bl(cov.astype(float), 1.2) > .5; cov = cov | (on & (X[..., 2] <= .030)) | (X[..., 1] <= 1.66); dist = np.full(sc.shape, 40.0); c = cov.copy(); dist[c] = 0
    for k in range(1, 26): c2 = F.dil(c, 1); dist[c2 & ~c] = k; c = c2
    k = sm(R + 3.5, R - 1.5, bl(dist, 1.5)); w = sm(.032, .052, X[..., 2]) * on; return sc * (1 - w) + sc * k * w, float((sc * (1 - k) * w).sum())
names = sys.argv[1:] or [l.split()[0] for l in open(S + 'hairs.txt') if l.strip()] + ['h01']
for h in names:
    rng = np.random.default_rng(100 + int(h[1:])); sp = S + 'scalp_%s.png' % h; sc = np.asarray(Image.open(sp)).astype(float) / 255; f = S + 'hair_%s.npz' % h
    if os.path.exists(f) and h != 'h03': z0 = np.load(f); sc, cut = meet(sc, z0['P'], z0['T'].astype(int)); print('이마 선', int(cut), end=' ')
    Image.fromarray((np.clip(fuzz(sc, rng), 0, .99) * 255).astype(np.uint8)).save(sp)
    if not os.path.exists(f): continue
    z = dict(np.load(f))
    if 'done' in z: print(h, '이미 손질함'); continue
    dull = plain(z, h)
    if dull.any():
        if z.get('bun') is not None: k = int(z['bun'][0]); z['bun'] = np.array([k - int(dull[:k].sum()), int((~dull[k:]).sum())])
        z['T'] = z['T'][~dull]; print('민무늬', int(dull.sum()), end=' ')
    P, T = z['P'], z['T'].astype(int); op, d = sided(z); back = T[op][:, ::-1]; bun = z.get('bun')
    if bun is not None: k = int(bun[0]); T = np.vstack([T[:k], T[:k][op[:k]][:, ::-1], T[k:], T[k:][op[k:]][:, ::-1]]); z['bun'] = np.array([k + int(op[:k].sum()), len(T) - k - int(op[:k].sum())])
    else: T = np.vstack([T, back])
    dv, _, _ = H.signed(HT, P); loose = sm(.012, .022, dv) * sm(1.66, 1.62, P[:, 1]); z['alpha'] = z['alpha'] * (1 - .55 * loose)
    # 그림: 그 자리의 두상 위 자리와 바라보는 쪽
    im = np.asarray(Image.open(S + 'hair_%s.png' % h).convert('L')).astype(float) / 255; Hh, W = im.shape; u = z['uv']; t0 = z['T'].astype(int); I, B, _ = fast.raster(np.stack([u[:, 0] * W, u[:, 1] * Hh, np.zeros(len(u))], 1), t0, W, Hh, cull=False); hit = I >= 0
    ny, py = np.zeros((Hh, W)), np.zeros((Hh, W)); nn = z['N'] / (np.linalg.norm(z['N'], axis=1, keepdims=True) + 1e-9); ny[hit] = (nn[t0[I[hit]]][..., 1] * B[hit]).sum(1); py[hit] = (P[t0[I[hit]]][..., 1] * B[hit]).sum(1)
    for _ in range(4): nb = np.max([np.roll(np.where(hit, ny, -1), q, a_) for q in (-1, 1) for a_ in (0, 1)], 0); new = ~hit & (nb > -1); ny = np.where(new, nb, ny); pb = np.max([np.roll(py, q, a_) for q in (-1, 1) for a_ in (0, 1)], 0); py = np.where(new, pb, py); hit |= new
    lo = bl(im, 5); st = im - lo; g = np.clip(st / (np.abs(st[hit]).mean() * 2.2 + 1e-6), -1, 1); band = np.exp(-((ny - .60) / .20) ** 2) * sm(1.66, 1.70, py); im2 = lo + st * 1.35 + g * .035; im2 = im2 + band * (.10 + .16 * np.clip(g * .7 + .5, 0, 1)); im2 *= 1 - .18 * sm(.1, -.5, ny)
    Image.fromarray((np.clip(im2, .03, 1) * 255).astype(np.uint8)).save(S + 'hair_%s.png' % h); z['T'] = T; z['done'] = np.array(1); np.savez(f, **z); print(h, len(t0), '+', int(op.sum()), '=', len(T), '늘어진 점', int((loose > .5).sum()), end=' · ')
