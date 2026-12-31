# picfront.py <이름> <정면 그림> [all|low|top]: 정면 그림의 살을 얼굴 그물 점으로 맞춰 bk_<이름>.npz 에 덮는다 (민 턱 · 드러난 이마 · 밋밋한 질감)
import sys, os, shutil, numpy as np, fast, facenet, face2 as F
from PIL import Image
sm = F.sm
def warp(A, X, P, s=.010):
    """게임 자리 (x, y) → 그림 자리: 고른 맞춤 + 남은 것을 둘레로 번지게"""
    M = np.c_[X, np.ones(len(X))]; K, *_ = np.linalg.lstsq(M, P, rcond=None); R = P - M @ K; o = np.empty((len(A), 2))
    for i in range(0, len(A), 4000): q = A[i:i + 4000]; r = ((q[:, None] - X[None]) ** 2).sum(2); g = np.exp(-(r - r.min(1, keepdims=True)) / s ** 2); o[i:i + 4000] = np.c_[q, np.ones(len(q))] @ K + (g @ R) / g.sum(1, keepdims=True)
    return o
def run(man, pic, zone='all'):
    bk = F.B + 'tmp/bk_%s.npz' % man; b0 = F.B + 'tmp/bk0_%s.npz' % man
    if not os.path.exists(b0): shutil.copy(bk, b0)
    k = dict(np.load(b0)); G = np.load(F.B + 'tmp/wf_%s.npz' % man)['G']; X = (G[F.FU[F.CN['F']]] * F.CN['B'][..., None]).sum(1); im = np.asarray(Image.open(pic).convert('RGB')).astype(float); H, W = im.shape[:2]; best = None
    core = np.array([33, 133, 263, 362, 61, 291, 13, 14, 0, 17, 1, 2, 4, 152, 168, 6, 55, 285, 105, 334, 98, 327])
    def res(P): M = np.c_[X[:, :2], np.ones(len(X))]; K, *_ = np.linalg.lstsq(M[core], P[core, :2], rcond=None); return np.linalg.norm((M @ K - P[:, :2])[core], axis=1).mean() / np.sqrt(abs(np.linalg.det(K[:2]))) * 1000
    Q = []
    for cy, h in ((.45, .2), (.5, .24), (.42, .16), (.48, .3), (.42, .11), (.38, .13)): P, sc = facenet.points(im, box=(W / 2, H * cy, H * h), rounds=3); Q.append((round(float(res(P)), 2), P, sc[0]))
    P = min(Q, key=lambda q: q[0])[1]; mn, mx = P[:, :2].min(0), P[:, :2].max(0); c_ = (mn + mx) / 2; r_ = (mx - mn).max() / 2; J = []                    # 테두리를 조금씩 옮겨 여러 번 읽고 가운데값
    for dx, dy, kk in ((0, 0, 1.35), (0, 0, 1.5), (0, 0, 1.7), (.06, 0, 1.5), (-.06, 0, 1.5), (0, .07, 1.5), (0, -.07, 1.5), (.04, .05, 1.42), (-.04, -.05, 1.6)): p_, s_ = facenet.points(im, box=(c_[0] + dx * r_, c_[1] + dy * r_, r_ * kk), rounds=1); J.append((round(float(res(p_)), 2), p_, s_[0]))
    lim = min(j[0] for j in J) * 1.25; J = [j for j in J if j[0] <= lim]; best = (np.median([j[1] for j in J], 0), np.median([j[2] for j in J])); print(man, '어긋남 mm', [q[0] for q in Q], [j[0] for j in J])
    P, sc = best; c = k['col'].astype(float); pos, tn = k['pos'], k['tn']; y3, z3 = pos[..., 1], pos[..., 2]; m = F.on & (tn[..., 2] > .12) & (y3 > 1.535) & (z3 > .0); ys, xs = np.nonzero(m); q = warp(pos[ys, xs][:, :2], X[:, :2], P[:, :2]); u = np.clip(q[:, 0], 0, W - 1.001); v = np.clip(q[:, 1], 0, H - 1.001); x0, y0 = u.astype(int), v.astype(int); fx, fy = (u - x0)[:, None], (v - y0)[:, None]; sr = max(1, int(round(W / 1024))); s = F.fblur(im, .7 * sr); t = (s[y0, x0] * (1 - fx) + s[y0, x0 + 1] * fx) * (1 - fy) + (s[y0 + 1, x0] * (1 - fx) + s[y0 + 1, x0 + 1] * fx) * fy
    n = np.zeros(c.shape); n[ys, xs] = t; ck = np.zeros((512, 512), bool); g1 = F.on & (tn[..., 2] > .1); yy, xx = np.nonzero(g1); near, _ = fast.nearest(pos[yy, xx], X, .02)
    for i in (50, 280, 205, 425, 101, 330, 187, 411, 151, 108, 337): ck[yy[near[i]] - 5:yy[near[i]] + 6, xx[near[i]] - 5:xx[near[i]] + 6] = True
    use = ck & m & k['g'] & (np.abs(k['ds']) < .004); n = n * (np.median(c[use], 0) / np.median(n[use], 0)) if zone != 'all' else n
    w = sm(.34, .62, F.fblur(tn[..., 2] * F.on, 4) / np.maximum(F.fblur(F.on.astype(float), 4), .05)) * m
    if zone == 'low': w = w * sm(1.640, 1.628, y3)
    if zone == 'top': w = w * sm(1.660, 1.668, y3)
    if zone == 'all': bt = np.median(n[use], 0) / np.median(c[use], 0); c = c * bt
    np.savez(F.B + 'tmp/pic_%s.npz' % man, X=X, P=P[:, :2], pic=os.path.abspath(pic), gain=(np.median(c[use], 0) / np.maximum(np.median(n[use], 0), 1)) if zone != 'all' else np.ones(3)); w = F.fblur(w, 1.5) * F.on; k['col'] = np.clip(c * (1 - w[..., None]) + n * w[..., None], 0, 255).astype(np.uint8); o = w > .5; k['g'] = k['g'] | o; k['ds'] = np.where(o, k['ds'] * .1, k['ds']).astype(np.float32); np.savez(bk, **k); Image.fromarray(k['col']).save(F.B + 'tmp/bk_%s.png' % man); print(man, zone, '점수 %.1f' % sc, '덮은 칸', int(o.sum()))
if __name__ == '__main__': run(*sys.argv[1:4])
