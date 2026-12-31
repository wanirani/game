# facefix.py: 얼굴의 마무리 (putface.py 다음, men_pack.py 앞). 받은 얼굴은 모두 입꼬리가 처지고 눈이 무거웠다
#   1) 입꼬리를 올린다: 모두 조금, 웃는 얼굴(SMILE)은 뚜렷이. 볼과 아래 눈꺼풀이 따라 올라간다  2) 눈: 위 눈꺼풀을 살짝 뜨고 흰 빛점을 키운다
#   3) 살결: 콧방울 옆의 붉은 줄과 윗입술 둘레의 누런 얼룩을 볼의 색으로, 14 · 21 · 22 의 깊은 주름은 옅게
#   인자: 받은 폴더(손대지 않은 face_ · skin_ · eye_) [f## …]
import sys, os, json, numpy as np; sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
import tables as t, face2 as F
G, D = F.fblur, lambda m, iterations: F.dil(m, iterations)
S, IN = '../src/', sys.argv[1].rstrip('/') + '/'; want = sys.argv[2:]
SMILE = {0: .62, 3: .85, 5: .95, 6: .95, 9: .85, 11: .55, 12: .75, 16: .7, 19: .95, 20: .8, 24: .7, 25: .5}; OLD = {14: .55, 21: .45, 22: .55, 13: .3}
OPEN = {1: .5, 4: .35, 8: .4, 9: .8, 13: 1, 14: .8, 15: .8, 22: .9, 6: .5, 12: .6, 20: .5, 23: .4}
c = np.load(S + 'common.npz'); uv = c['uv'] * 512; YY, XX = np.mgrid[0:512, 0:512].astype(float); CX = 255.2
sm = lambda a, b, v: (lambda q: q * q * (3 - 2 * q))(np.clip((v - a) / (b - a), 0, 1)); lum = lambda a: a @ [.30, .59, .11]; dx = np.abs(XX - CX)
T = c['T']
def vn(P): n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); a = np.zeros_like(P); [np.add.at(a, T[:, k], n) for k in range(3)]; return a / (np.linalg.norm(a, axis=1, keepdims=True) + 1e-12)
# 입술 자리(그림의 칸): 입꼬리 (±51, 334), 위 317, 아래 360
lips = ((dx / 53) ** 2 + ((YY - np.where(YY < 334, 334, 334)) / np.where(YY < 334, 19, 27)) ** 2) < 1
for i in range(26):
    n = t.f(i)
    if want and n not in want: continue
    z = dict(np.load(IN + 'face_%s.npz' % n, allow_pickle=True)); P, N = z['P'].astype(float), z['N'].astype(float); n0 = len(P); k = SMILE.get(i, .0); amt = .46 + .54 * k
    # 1) 입꼬리: 가운데는 그대로, 옆으로 갈수록 올라간다. 얼굴 앞쪽의 점만
    q = np.nonzero((np.abs(uv[:, 1] - 333) < 1.5) & (np.abs(np.abs(uv[:, 0] - CX) - 51) < 3) & (P[:, 2] > .06))[0]; cor = np.abs(P[q, 0]).mean() if len(q) else .035; cy = P[q, 1].mean() if len(q) else 1.5845
    x, y = np.abs(P[:, 0]), P[:, 1]; front = sm(.035, .070, P[:, 2]); sg = np.sign(P[:, 0])
    A = np.clip(x / cor, 0, 1.0) ** 1.9 * np.exp(-(np.maximum(x - cor, 0) / .014) ** 2) * np.exp(-((y - cy) / np.where(y > cy, .021, .0135)) ** 2) * front
    cheek = np.exp(-((x - .041) / .017) ** 2 - ((y - 1.622) / .017) ** 2) * front; low = np.exp(-((x - .032) / .015) ** 2 - ((y - 1.6455) / .0055) ** 2) * front
    d = np.zeros_like(P); d[:, 1] = A * .0068 * amt + cheek * .0026 * k + low * .0009 * k; d[:, 0] = sg * (A * .0034 * k + cheek * .0008 * k); d[:, 2] = -A * .0016 * k + cheek * .0022 * k
    a = vn(P); P2 = P + d; N = N + (vn(P2) - a) * .9; N /= np.linalg.norm(N, axis=1, keepdims=True); z['P'], z['N'] = P2.astype(z['P'].dtype), N.astype(z['N'].dtype); np.savez(S + 'face_%s.npz' % n, **z)
    # 3) 살결
    im = np.asarray(Image.open(IN + 'skin_%s.png' % n).convert('RGB')).astype(float); b = im.copy()
    ck = (dx > 48) & (dx < 78) & (YY > 285) & (YY < 312); med = np.median(im[ck], 0); ml = lum(med)
    # 둘레의 고리: 색은 볼과 같게, 밝기는 볼보다 밝지 않게 (어두운 그늘은 남긴다)
    ring = G((D(lips, iterations=17) & (YY > 298) & (YY < 372)).astype(float), 4) * (1 - G(lips.astype(float), 1.5)); L = lum(b); tgt = med / ml * np.minimum(L, ml * (1.0 + .02 * 0) + np.maximum(L - ml, 0) * .25)[..., None]
    b = b * (1 - ring[..., None] * .85) + tgt * ring[..., None] * .85
    # 콧방울: 좌우 가운데 밝은 쪽을 따르고 보랏빛 붉은 기를 뺀다. 콧구멍의 어두운 덩이는 둔다
    m = G(((dx < 34) & (YY > 270) & (YY < 306)).astype(float), 3); L = lum(b); R = np.roll(L[:, ::-1], -1, 1); hole = G(((np.minimum(L, R) < ml * .52) & (dx < 25) & (YY > 285) & (YY < 303)).astype(float), 1.2)
    up = np.clip(G(np.maximum(L, R * .97), .8) / np.maximum(L, 1), 1, 2.2); w = np.clip(m * (1 - hole), 0, 1)[..., None]; e = b * (1 + (up[..., None] - 1) * w * .9); le = lum(e)[..., None]; warm = med / ml * np.array([1.03, .985, .985]); b = e * (1 - w * .75) + le * warm * w * .75
    # 깊은 주름: 눈 밑 · 입가 · 이마. 크게 흐린 밝기 쪽으로
    f = max(OLD.get(i, 0), .12); fr = G(((dx < 90) & (YY > 170) & (YY < 345) & ~D(lips, iterations=5)).astype(float), 6); eyes = G(((np.abs(dx - 40) < 26) & (YY > 212) & (YY < 262)).astype(float), 4); fr = fr * (1 - eyes) * (1 - m); wide = np.stack([G(b[..., q_], 9) for q_ in range(3)], -1); hi = np.stack([G(b[..., q_], 1.2) for q_ in range(3)], -1)
    b = b + (np.maximum(wide - hi, 0) * (fr * f)[..., None])
    Image.fromarray(np.clip(b, 0, 255).astype(np.uint8)).save(S + 'skin_%s.png' % n)
    # 2) 눈: 위 눈꺼풀 선을 올린다 (홍채 가운데 위를 늘이고 눈꺼풀 살을 좁힌다). 흰자는 조금 밝게, 빛점은 크게
    E = Image.open(IN + 'eye_%s.png' % n).convert('RGBA'); e = np.asarray(E).astype(float); H, W = e.shape[:2]; o = OPEN.get(i, .25); yy = np.arange(H).astype(float); mid = H * .55; lift = np.clip((mid - yy) / (mid - 2), 0, 1); src = yy + 2.6 * o * np.sin(np.pi * lift) ** 1 * (lift > 0); src = np.clip(src, 0, H - 1)
    lo = np.floor(src).astype(int); fr_ = (src - lo)[:, None, None]; e2 = e[lo] * (1 - fr_) + e[np.minimum(lo + 1, H - 1)] * fr_; e2[..., 3] = e[..., 3]; g = lum(e2[..., :3]); gray = e2[..., :3].max(-1) - e2[..., :3].min(-1)
    white = sm(70, 120, g) * sm(75, 40, gray); e2[..., :3] *= (1 + .16 * G(white, .7))[..., None]
    iris = (g < 70) & (np.abs(np.arange(W)[None] - W * .45) < W * .24); ys, xs = np.nonzero(iris)
    if len(xs) > 20:
        x0, y0 = xs.mean() + 3.6, ys.mean() - 3.0; X_, Y_ = np.meshgrid(np.arange(W), np.arange(H)); s = np.exp(-(((X_ - x0) / 2.1) ** 2 + ((Y_ - y0) / 1.9) ** 2) ** 1.6)[..., None]; e2[..., :3] = e2[..., :3] * (1 - s) + np.array([255, 253, 248]) * s; s = np.exp(-((X_ - x0 + 6.5) / 1.6) ** 2 - ((Y_ - y0 - 5.5) / 1.3) ** 2)[..., None] * .35; e2[..., :3] = e2[..., :3] * (1 - s) + np.array([235, 235, 235]) * s
    Image.fromarray(np.clip(e2, 0, 255).astype(np.uint8), 'RGBA').save(S + 'eye_%s.png' % n)
    print(n, round(cor * 1000, 1), round(cy, 4), round(amt, 2), end=' · ')
print()
