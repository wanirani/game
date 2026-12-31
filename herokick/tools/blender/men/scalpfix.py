# scalpfix.py [h## …]: 두피 가림판의 이마 선을 매끈한 한 줄로 (받은 그림의 톱니 · 짝짝이 · 구멍을 없앤다) → src/scalp_h##.png
import sys, os, numpy as np, face2 as F, fast
from PIL import Image
S = F.B + 'src/'; sm = F.sm; bl = F.fblur; c = F.common; MEAN = c['mean']; n0 = F.n0; T0 = F.T; uv = c['uv'][:n0]
i_, b_, _ = fast.raster(np.stack([uv[:, 0] * 512, uv[:, 1] * 512, np.zeros(n0)], 1), T0, 512, 512, cull=False); on = i_ >= 0; X = np.zeros((512, 512, 3)); X[on] = (MEAN[:n0][T0[i_[on]]] * b_[on][..., None]).sum(1)
vv, uu = np.mgrid[0:512, 0:512].astype(float); fr = sm(.022, .036, X[..., 2]) * on; cols = np.nonzero((on & (X[..., 2] > .030) & (X[..., 1] > 1.66) & (X[..., 1] < 1.745)).any(0))[0]
TN = np.zeros((512, 512, 3)); N_ = F.vnorm(MEAN[:n0], T0); TN[on] = (N_[T0[i_[on]]] * b_[on][..., None]).sum(1); FY, FX = np.nonzero(on & (X[..., 1] > 1.60)); FX = FX[::2]; FY = FY[::2]
EAR = ((F.EARM[F.TD] * F.bm).sum(2) > .35) & on; FP = None
def trim(h, man, den, vol=1):
    """이마 쪽에서 두피에 붙은 얇은 겉면은 떼고(그 자리는 두피 그림이 맡는다) 남은 가장자리는 두피 밑으로 접는다"""
    z = dict(np.load(F.B + 'tmp/hair/%s.npz' % man)); P, T = z['P'].copy(), z['T']; ni, d = fast.nearest(X[FY, FX], P, .03, .004); q = X[FY[ni], FX[ni]]; nn = TN[FY[ni], FX[ni]]; sd = np.where(d < .029, ((P - q) * nn).sum(1), .05); dn = np.where(d < .029, den[FY[ni], FX[ni]], 1); near = (P[:, 2] > .022) & (P[:, 1] > 1.665); fringe = h in ('h05', 'h13', 'h22')
    global DM; DM = sd
    lim = .0024 if fringe else .0034; out = near & (sd < (.0010 if fringe else .0052)) & (dn < .35); inn = near & (sd < lim) & (h != 'h21'); tp = ~np.isin(h, ('h05', 'h13', 'h22', 'h09')) & near & (np.abs(P[:, 0]) > .036) & (P[:, 1] < 1.745); out |= tp & (sd < .015) & (dn < .35);      # 관자놀이에 떠 있는 조각은 멀어도 뗀다
    kill = (inn | out)[T].all(1) if fringe else ((inn | out)[T].all(1) | (out[T].sum(1) >= 2)); T = T[~kill]
    if h == 'h08': T = T[~((P[:, 2] > .018) & (P[:, 1] > 1.63) & (P[:, 1] < 1.70) & (dn < .12))[T].any(1)]      # 이마로 삐친 가는 끝
    key = np.unique(np.round(P * 1e5).astype(int), axis=0, return_inverse=True)[1].ravel(); e = np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); e = np.sort(key[e], 1); u, c_ = np.unique(e, axis=0, return_counts=True); bd = np.isin(key, u[c_ == 1].ravel()) & near & (sd < np.where(tp, .012, .0062)); P[bd] += nn[bd] * (-.0009 - sd[bd])[:, None]
    tb = np.isin(key, u[c_ == 1].ravel()) & (P[:, 2] > .018) & (P[:, 1] > 1.645) & (P[:, 1] < 1.75) & (np.abs(P[:, 0]) > np.where(h in ('h14', 'h07'), .016, .032)) & (sd < .025) & (not fringe) & ~bd; kb = np.isin(key, key[tb]); r1 = np.isin(key, np.unique(key[T[kb[T].any(1)]])) & ~kb & (np.abs(P[:, 0]) > .03) & (P[:, 2] > .01) & (sd < .025)      # 관자놀이에 뜬 끝은 살로 내려 붙이고 다음 줄은 반쯤
    P[kb & (sd < .025)] += (nn * (-.0009 - sd)[:, None])[kb & (sd < .025)]; P[r1] += (nn * (sd * -.4)[:, None])[r1]
    BC = np.array([[i, j, 7 - i - j] for i in range(8) for j in range(8 - i)]) / 7; SP = (P[T][:, None] * BC[None, :, :, None]).sum(2)      # 세모 안의 점 36개
    ni, d = fast.nearest(X[FY, FX], SP.reshape(-1, 3), .02, .004); sd2 = np.where(d < .019, ((SP.reshape(-1, 3) - X[FY[ni], FX[ni]]) * TN[FY[ni], FX[ni]]).sum(1), .05).reshape(len(T), -1); er = EAR[FY[ni], FX[ni]].reshape(len(T), -1) & (sd2 > -.0005) & (sd2 < .0075); ek = er.sum(1) >= 2; T = T[~ek]; sd2 = sd2[~ek]; ni = ni.reshape(len(er), -1)[~ek]
    global FP; FP = np.zeros((512, 512))
    if not fringe: q = (sd2 < .0068) & (SP[~ek][..., 2] > .002) & (SP[~ek][..., 1] > 1.632); FP[FY[ni[q]], FX[ni[q]]] = 1; FP = bl(FP, 1.3) > .12
    print('귀', int(ek.sum()), end=' ')
    used = np.unique(T); m = -np.ones(len(P), int); m[used] = np.arange(len(used)); z['P'] = P[used]; z['T'] = m[T]
    for k in ('N', 'uv', 'alpha', 'W'): z[k] = z[k][used]
    if vol != 1:                                    # 정수리의 숱을 세운다 (옆과 가장자리는 그대로)
        Q = z['P']; ni, d = fast.nearest(X[FY, FX], Q, .05, .004); nn = TN[FY[ni], FX[ni]]; sd = np.clip(((Q - X[FY[ni], FX[ni]]) * nn).sum(1), 0, .05) * (d < .049); w = sm(1.700, 1.735, Q[:, 1]) * sm(.002, .008, sd); up = nn * [1, 1, 1] + [0, .8, 0]; up /= np.linalg.norm(up, axis=1, keepdims=True); z['P'] = Q + up * (sd * (vol - 1) * w)[:, None]
    np.savez(S + 'hair_%s.npz' % h, **z); return int(kill.sum())
g1 = lambda a, s: np.convolve(np.pad(a, 60, mode='edge'), np.exp(-np.arange(-60, 61) ** 2 / (2 * s * s)) / np.exp(-np.arange(-60, 61) ** 2 / (2 * s * s)).sum(), 'valid')
for l in open(S + 'hairs.txt'):
    if not l.strip(): continue
    h, man, *_ = l.split(); man = h if os.path.exists(F.B + 'tmp/hair/%s.npz' % h) else man      # 한 사람에게서 두 머리를 떼기도 한다
    if sys.argv[1:] and h not in sys.argv[1:]: continue
    opt = lambda k, v: next((float(q.split('=')[1]) for q in ':'.join(_).split(':') if q.startswith(k + '=')), v)
    d = np.asarray(Image.open(F.B + 'tmp/hair/%s_scalp.png' % man)).astype(float) / 255; e = bl(d, 1.5); u0, u1 = cols.min(), cols.max(); ln = np.full(512, np.nan)
    for u in range(u0, u1 + 1):
        q = np.nonzero((e[:, u] > .38) & on[:, u] & (X[:, u, 1] > 1.655) & (X[:, u, 2] > .02))[0]
        if len(q): ln[u] = q.max()
    ok = ~np.isnan(ln); u = np.arange(512); ln = np.interp(u, u[ok], ln[ok]); ln = np.minimum(ln, 2000); m = (ln + np.interp(511.5 - u, u, ln)) / 2 if '-n' not in sys.argv else ln
    w = sm(60, 110, np.abs(u - 255.75)); s = g1(m, 9) * (1 - w) + g1(m, 5) * w; r = np.random.default_rng(int(h[1:])); j = g1(r.normal(0, 1, 512), 1.1); j /= j.std(); s = s + j * .9
    n = r.normal(0, 1, (512, 512)); n = bl(n, .8); n /= n.std(); a = sm(3.5, -4.5, vv - s[None, :]) * np.clip(.98 + .03 * n, 0, .99)
    top = on & (X[..., 1] > 1.70); d = d * (1 - fr) + a * fr; hole = top & (vv < s[None, :] - 3); d = np.where(on & (X[..., 1] > 1.742) & (vv < s[None, :] - 6), np.maximum(d, np.clip(.98 + .03 * n, 0, .99)), d); d = np.where(hole, np.maximum(d, np.clip(.98 + .03 * n, 0, .99) * sm(.02, .05, X[..., 2]) + d * (1 - sm(.02, .05, X[..., 2]))), d)
    kl = trim(h, man, np.where(on, d, 0), opt('vol', 1)); cl = ((d > .5) | (FP > 0)) & on; c2 = sm(.40, .66, bl(cl.astype(float), 5) + n * .035) * (X[..., 1] > 1.63) * (X[..., 2] > .0) * on * ~F.dil(EAR, 2)      # 머리 조각이 이마 선보다 나온 데까지 두피를 칠하고, 층진 데는 둥글게 메운다
    d = np.maximum(d, np.where(FP.any(), c2 * np.clip(.98 + .03 * n, 0, .99), 0))
    Image.fromarray((np.clip(d, 0, .99) * 255).astype(np.uint8)).save(S + 'scalp_%s.png' % h)
    tl = next((float(q[5:]) for q in _[0].split(':') if q.startswith('tail=')), 0)
    if tl:                                          # 땋은 끝을 목까지 늘인다
        z = dict(np.load(S + 'hair_%s.npz' % h)); P = z['P']; q = np.clip((1.640 - P[:, 1]) / .044, 0, 1); P[:, 1] -= tl * q ** 1.5; P[:, 2] -= .012 * q; W = z['W'].astype(float); W[:, 1] = np.maximum(W[:, 1], 58 * q); W[:, 2] = 255 - W[:, 0] - W[:, 1]; z['W'] = W.round().astype(np.uint8); np.savez(S + 'hair_%s.npz' % h, **z)
    im = np.asarray(Image.open(F.B + 'tmp/hair/%s.png' % man).convert('L')).astype(float) / 255; lo = np.clip(bl(im, 26), .12, .9); im = im * np.clip(.5 / lo, .75, 1.9) ** .75      # 갈래마다의 어둡고 밝음을 고른다 (두피 그림과 같은 색이 되게)
    z = np.load(F.B + 'tmp/hair/%s.npz' % man); u_ = z['uv']; I, W_, _ = fast.raster(np.stack([u_[:, 0] * 512, u_[:, 1] * 256, np.zeros(len(u_))], 1), z['T'], 512, 256, cull=False); hit = I >= 0; dm = np.full((256, 512), .05); dm[hit] = (DM[z['T'][I[hit]]] * W_[hit]).sum(1)
    for _ in range(3): nb = np.min([np.roll(dm, q, a_) for q in (-1, 1) for a_ in (0, 1)], 0); dm = np.where(hit, dm, nb); hit |= nb < .049
    w = bl(sm(.0085, .0035, dm), .8); im = im * (1 - w) + np.clip(.40 + (im - bl(im, 5)) * .8, .2, .55) * w; im = np.minimum(im, .56 + .5 * sm(.004, .016, dm));
    if h == 'h21': w = bl(sm(.0135, .0055, dm), 1.2); im = im * (1 - w) + np.clip(.075 + (im - bl(im, 5)) * .2, .05, .14) * w      # 탈색한 머리: 뿌리는 본디 머리색으로 어둡다
    Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8)).save(S + 'hair_%s.png' % h)      # 두피에 붙은 얇은 데는 살빛이 비쳐 밝다: 뿌리의 빛깔로
    print(h, round(float(s[255]), 1), '뗀 세모', kl, end=' · ')
