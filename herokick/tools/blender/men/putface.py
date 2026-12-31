# putface.py [f## …]: src/faces.txt 대로 tmp/face/ 의 재료를 src/ 의 번호로 — 사람마다의 차이를 조금 키우고(닮은 얼굴이 없게) 모양 값을 얹는다
#   한 줄: 번호 사람[*무게+사람*무게][/살/눈썹/눈] 나이 모양=값,…
import sys, json, shutil, numpy as np, face2 as F, tables as t
from PIL import Image
D, S = F.OUT, F.B + 'src/'; GRP = [['n00', 'n01', 'a1', 'n03', 'n04', 'n05', 'n06', 'n07', 'n08', 'n09', 'n10'], ['n12', 'b2', 'n14', 'n15', 'n20', 'd4', 'n22', 'n23', 'n24'], ['n16', 'n17', 'c1', 'n19']]
GF = {m: np.load(D + m + '.npz')['GF'] for L in GRP for m in L}; MEAN = [np.mean([GF[m] for m in L], 0) for L in GRP]; SL = np.load(S + 'common.npz')['slide']; n0 = F.n0
def vn(P): N = np.zeros_like(P); T = np.asarray(F.common['T']); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); [np.add.at(N, T[:, k], f) for k in range(3)]; return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)
DEG = np.maximum(np.bincount(F.FU.ravel(), minlength=len(MEAN[0])) * 2., 1)
YY, XX = np.mgrid[0:512, 0:512].astype(float); U_ = np.arange(512.)
def mouth(im, tone, uv):
    """입: 좌우를 고르고, 다문 틈은 한 줄로, 아랫입술은 고운 덩이로 (받은 그림의 안입술은 늘어나 톱니가 진다)"""
    q = uv[F.LIPS]; LZ = F.inpoly(q, XX, YY).astype(float); LZ = F.fblur(np.maximum(LZ, LZ[:, ::-1]) * .5 + (LZ + LZ[:, ::-1]) * .25, .9); 
    a = np.asarray(im).astype(float); m = np.maximum(a, 1); sy = (m + m[:, ::-1]) / 2; w = F.fblur(F.dil(LZ > .3, 7).astype(float), 4)[..., None]; a = a * (1 - w * .8) + sy * w * .8; t = np.clip((XX - 255.2) / 41., -1, 1); q = np.sqrt(np.clip(1 - t * t, 0, 1)); top, bot = 333 - 4.2 * q ** 1.3, 333 + 3.8 * q ** 1.2; on = (np.abs(XX - 255.2) < 43).astype(float)
    col = F.fblur(F.lum(a), 1.0)[:, 246:266].mean(1); dv = col[345:363] - col[347:365]; yc = float(np.clip(346 + np.argmax(dv), 348, 358)); y0 = 334 + (yc - 334) * (1 - np.abs(t) ** 2.3)
    dark = tone >= 4; lip = np.array([.90, .70, .70]) if dark else np.array([.95, .765, .775]); near = F.fblur(((LZ < .02) & F.dil(LZ > .3, 9)).astype(float), 1)[..., None]; sk = np.median(a[near[..., 0] > .6], 0); lc = lip * sk * (.98 if dark else 1.0)
    up = F.sm(.4, 1.8, top - YY) * LZ; ul = a / np.maximum(F.lum(a), 1)[..., None]; lum_ = F.lum(a); b = F.fblur(lum_ * (LZ * (YY < top)), 3) / np.maximum(F.fblur(LZ * (YY < top), 3), .02); g = np.clip(.5 * b + .5 * F.lum(lc) * .82, F.lum(lc) * .60, F.lum(lc) * .95); a = a * (1 - up[..., None] * .8) + (lc / F.lum(lc)) * g[..., None] * up[..., None] * .8
    bad = (YY > bot - 2) & (YY < yc + 1.5 - 9 * np.abs(t) ** 2) & (np.abs(XX - 255.2) < 46); far = F.mblur(a, ~F.dil(bad | (LZ > .1) | (YY < bot), 1), 5)[0]; rg = F.fblur(bad.astype(float), 1.8) * F.sm(-3, 0, YY - bot); a = a * (1 - rg[..., None]) + np.minimum(far, sk * .97) * rg[..., None]
    k = np.clip((YY - bot) / np.maximum(y0 - bot, 2), 0, 1); sh = .74 + .34 * np.sin(np.clip(k * 1.15, 0, 1) * np.pi) ** .8 * (1 - .35 * np.abs(t)) - .10 * k; lo = np.maximum(F.sm(-1.2, 1.2, YY - bot), 0) * F.sm(.9, -1.2, YY - y0) * on; lo = F.fblur(lo, .7); a = a * (1 - lo[..., None]) + (lc * 1.04)[None, None] * sh[..., None] * lo[..., None]
    ln = F.sm(-1.4, .5, YY - top) * F.sm(1.4, -.6, YY - bot) * F.sm(43.5, 40, np.abs(XX - 255.2)); ln = F.fblur(ln, .8); a = a * (1 - ln[..., None]) + (lc * [.46, .34, .35]) * ln[..., None]
    # 입꼬리의 검은 얼룩은 둘레의 살로 누그러뜨린다
    cx = np.abs(XX - 255.2); cr = (cx > 34) & (cx < 53) & (YY < y0 - .5) & (YY > 318) & (LZ < .5); s_ = F.mblur(a, F.dil(LZ > .3, 9) & (LZ < .02) & ~((cx > 30) & (cx < 56) & (YY > 322) & (YY < 338)), 5)[0]; k = F.fblur(cr.astype(float), 1.5) * .72; a = a * (1 - k[..., None]) + np.maximum(a, s_ * .93) * k[..., None]
    # 콧구멍: 받은 그림은 빛 고리와 잿빛 점이 섞여 있다. 어두운 덩이 하나로
    for sd in (-1, 1):
        bx = ((XX - 255.2) * sd > 5) & ((XX - 255.2) * sd < 24) & (YY > 287) & (YY < 301); L_ = F.lum(a); q = bx & (L_ < min(118, np.percentile(L_[bx], 24)))
        if q.sum() < 6: continue
        wq = q.astype(float); mx, my = (XX * wq).sum() / wq.sum(), (YY * wq).sum() / wq.sum(); rx, ry = np.clip(1.75 * np.sqrt(((XX - mx) ** 2 * wq).sum() / wq.sum()), 3.6, 6), np.clip(1.75 * np.sqrt(((YY - my) ** 2 * wq).sum() / wq.sum()), 2.0, 3.0); k = F.sm(1.75, .65, np.hypot((XX - mx) / rx, (YY - my) / ry))[..., None]; nb = np.median(a[bx & (L_ > 120)], 0) if (bx & (L_ > 120)).sum() > 20 else np.array([190, 140, 130]); a = a * (1 - k) + nb * [.36, .28, .27] * k
    print('아랫입술', yc, end=' ')
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
LU = np.asarray(F.common['uv'])[:n0] * 512
def gap(P):
    """다문 입술 사이의 점들을 윗입술 끝과 아랫입술 끝을 잇는 매끈한 면에 놓는다 (제멋대로 접혀 이 빠진 자국이 났다)"""
    dx, v = np.abs(LU[:, 0] - 255.2), LU[:, 1]; A = lambda x: np.stack([np.ones(len(x)), x * 40, (x * 40) ** 2], 1); fit = lambda q: np.linalg.lstsq(A(P[:n0][q, 0]), P[:n0][q, 1:], rcond=None)[0]
    up, lo = fit((dx < 34) & (v > 323) & (v < 329.9)), fit((dx < 34) & (v > 338.4) & (v < 341.2)); i = np.nonzero((dx < 36) & (v > 326) & (v < 341.2))[0]; B_ = A(P[i, 0]); yu, yl = B_ @ up, B_ @ lo; s = np.clip((v[i] - 327) / 12.5, 0, 1)[:, None]
    g = yu + (yl - yu) * s; g[:, 1] -= .0011 * (4 * s * (1 - s))[:, 0]; w = (F.sm(36, 27, dx[i]))[:, None]; P[i, 1:] += (g - P[i, 1:]) * w
want = sys.argv[1:]
for l in open(S + 'faces.txt'):
    n, who, age, sh = l.split()
    if want and n not in want: continue
    g, *o = who.split('/'); mix = [(q.split('*')[0], float((q.split('*') + ['1'])[1])) for q in g.split('+')]; m = mix[0][0]; sk, br, ey = o if o else (m, m, m); k = next(i for i, L in enumerate(GRP) if m in L); M = MEAN[k]; G = sum(GF[a] * w for a, w in mix)
    f = (M[:, 2] > .02) & (M[:, 1] < 1.70) & (M[:, 1] > 1.555); d = np.linalg.norm(G - M, axis=1)[f].mean() * 1000; e = float(np.clip(2.1 / d, 1.12, 1.75)); dv = (G - M) * (e - 1); r = np.linalg.norm(dv, axis=1, keepdims=True); dv *= np.minimum(1, .0035 / np.maximum(r, 1e-9)); lid = np.exp(-((np.abs(G[:, 0]) - .032) / .017) ** 2 - ((G[:, 1] - 1.655) / .009) ** 2)[:, None]; G = G + dv * (1 - .6 * lid)
    # 입 둘레: 사람마다의 차이를 이웃끼리 고르게 (안입술의 접힌 톱니를 편다)
    wm = np.clip(1.5 - np.hypot(M[:, 0] / .030, (M[:, 1] - 1.6) / .016) , 0, 1) * (M[:, 2] > .04) * 1.; q = G - M
    for _ in range(12 if m == 'n09' else 3): b = np.zeros_like(q); [np.add.at(b, F.FU[:, i], q[F.FU[:, j]]) for i in range(3) for j in range(3) if i != j]; q = q + (b / DEG[:, None] - q) * wm[:, None] * .7
    G = M + q
    P, N, ec = F.low_of(G); a = vn(P)
    if sh != '-':
        for q in sh.split(','): x, v = q.split('='); P = P + SL[t.SLIDERS.index(x)] * float(v)
        N = N + vn(P) - a; N /= np.linalg.norm(N, axis=1, keepdims=True)
        # 눈알 조각은 눈꺼풀을 따라간다
    gap(P)
    ec = P[[n0, n0 + 37], :2]; r3 = P[F.RIMI[0]]; rm = np.stack([(r3[:, 0] - ec[0][0]) * 100, -(r3[:, 1] - ec[0][1]) * 100], 1)
    im = np.asarray(Image.open(D + ey + '_eye.png').convert('RGBA')).astype(float); on = im[..., 3] > 200; b = im[..., :3].max(2); q = on & (b > 38) & (b < 110); iris = np.median(im[..., :3][q], 0) if q.sum() > 10 else np.array([60, 38, 24]); hx = '#%02x%02x%02x' % tuple(int(v) for v in iris)
    np.savez(S + 'face_%s.npz' % n, P=P, N=N, ec=ec, rim=rm, meta=json.dumps(dict(iris=hx, age=[int(v) for v in age.split('-')], lip=None, q=80, src=m)))
    mouth(Image.open(D + sk + '_skin.png').convert('RGB'), t.TONE[int(n[1:])], np.load(D + sk + '.npz')['uv']).save(S + 'skin_%s.png' % n)
    for x, z in (('brow', br), ('eye', ey)): shutil.copyfile(D + z + '_%s.png' % x, S + '%s_%s.png' % (x, n))
    print(n, who, '차이 %.2f mm × %.2f' % (d, e), hx, 'ec', ec.round(4).tolist())
