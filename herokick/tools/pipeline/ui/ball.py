# 주 메뉴의 공: 우리 공 그림(원본 ball.png, 장부 L0596)을 영웅 그림의 손맛으로 다시 칠한다. 유료 호출 없음.
#   ball.py [--src 원본.png] [--out ball.webp]
# 순서: 결을 따라 붓으로 민다(비등방 구와하라) → 명암을 단으로 모은다 → 영웅 그림의 물감으로 바꾼다 → 물 · 풀 · 흙은 제 색 → 테두리 빛 → 먹선
import argparse, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import RAW, raw, save
import numpy as np
from PIL import Image

N = 1024
INK = np.array([10, 10, 17]) / 255
LUM = np.array([.3, .59, .11])
FY, FX = np.fft.fftfreq(N)[:, None], np.fft.rfftfreq(N)[None]


def ease(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def blur(a, s):
    return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (math.pi * s) ** 2 * (FX ** 2 + FY ** 2)), a.shape)


def paint(rgb, rad, sharp=8, ori=8):
    """결을 따라 누운 타원을 여덟 조각으로 나눠 가장 고른 조각의 색을 쓴다: 잔결은 사라지고 모서리는 산다"""
    gy, gx = np.gradient(blur(rgb @ LUM, 1.2)); E, F, H = (blur(a, 3.5) for a in (gx * gx, gx * gy, gy * gy))
    pick = np.round((np.arctan2(2 * F, E - H) / 2 + math.pi / 2) / (math.pi / ori)).astype(int) % ori
    y, x = np.mgrid[0:N, 0:N].astype(float); y = (y + N / 2) % N - N / 2; x = (x + N / 2) % N - N / 2
    Z = [np.fft.rfft2(rgb[..., c]) for c in range(3)]; Q = [np.fft.rfft2(rgb[..., c] ** 2) for c in range(3)]; out = np.zeros_like(rgb)
    for o in range(ori):
        sel = pick == o
        if not sel.any():
            continue
        a = o * math.pi / ori; u = (x * math.cos(a) + y * math.sin(a)) / (rad * 1.9); v = (y * math.cos(a) - x * math.sin(a)) / (rad * .75); r2 = u * u + v * v; ph = np.arctan2(v, u)
        num = np.zeros((sel.sum(), 3)); den = np.zeros(sel.sum())
        for k in range(8):
            d = (ph - k * math.pi / 4 + math.pi) % (2 * math.pi) - math.pi; w = np.exp(-r2 * 2 - (d / .42) ** 2) * (r2 < 1.6); w[0, 0] = 1; W = np.fft.rfft2(w / w.sum())
            m = np.stack([np.fft.irfft2(f * W, (N, N))[sel] for f in Z], -1); s = np.stack([np.fft.irfft2(f * W, (N, N))[sel] for f in Q], -1) - m * m
            g = 1 / (1 + (np.sqrt(np.maximum(s.sum(-1), 0)) * 26) ** sharp + 1e-9); num += m * g[:, None]; den += g
        out[sel] = num / np.maximum(den[:, None], 1e-12)
    return np.clip(out, 0, 1)


def ladder(v, stops, cols):
    c = np.array([[int(h[i:i + 2], 16) for i in (1, 3, 5)] for h in cols], float) / 255
    return np.stack([np.interp(v, stops, c[:, i]) for i in range(3)], -1)


def mix(a, b, t):
    return a * (1 - t[..., None]) + b * t[..., None]


def main(src, out):
    a = np.asarray(Image.open(src).convert('RGBA').resize((N, N), Image.LANCZOS), float) / 255; A = a[..., 3]; C = a[..., :3]
    w = A ** 2; fill = np.stack([blur(C[..., i] * w, 10) for i in range(3)], -1) / np.maximum(blur(w, 10), 1e-4)[..., None]; C = np.where(A[..., None] > .5, C, np.clip(fill, 0, 1))   # 투명한 곳을 둘레 색으로 메운다
    P = paint(paint(C, 9), 5.4); L = P @ LUM; ch = P - L[..., None]
    solid = (A > .5).astype(float); disc = ease(.29, .37, blur(solid, 22))                 # 공의 몸 (튀는 물 · 풀은 뺀다)
    # 명암을 다섯 단으로 모으고, 그늘은 푸른 회색 · 빛은 따뜻한 흰색으로
    v = np.clip((L - .03) / .80, 0, 1) ** .74
    st = .05 + .19 * ease(.16, .24, v) + .22 * ease(.36, .46, v) + .24 * ease(.56, .66, v) + .21 * ease(.76, .86, v) + .09 * ease(.93, .99, v); v = .5 * v + .5 * st
    O = ladder(v, [0, .14, .30, .48, .66, .84, 1], ['#080a13', '#161c30', '#3b4359', '#7d8290', '#c3bdb4', '#f2eadb', '#fffdf8'])
    # 풀과 흙
    warm = blur((C - (C @ LUM)[..., None]) @ np.array([.35, .65, -1.]), 1.5); green = ease(.02, .07, blur(C[..., 1] - C[..., 0], 1.5)) * ease(.05, .12, warm); soil = ease(.10, .17, warm) * (1 - green) * ease(.75, .45, L)
    O = mix(O, ladder(np.clip(L * 1.5, 0, 1), [0, .35, .7, 1], ['#1f3517', '#4d8a2c', '#8fc64a', '#d6ee9a']), green); O = mix(O, ladder(np.clip(L * 1.35, 0, 1), [0, .4, .8, 1], ['#2b1a12', '#7a5334', '#b58d62', '#dcc3a0']), soil * .85)
    # 뒤에서 오는 조명탑의 찬 빛: 원본에서 푸르고 밝은 곳
    cool = ease(.015, .06, blur((C - (C @ LUM)[..., None]) @ np.array([-1., .1, .9]), 2.5)) * ease(.30, .55, L) * disc; O = mix(O, ladder(L, [.2, .5, .8, 1], ['#4f8fb4', '#8fd0ea', '#dbf6ff', '#ffffff']), cool * .92)
    # 튀는 물방울: 영웅 그림의 물과 같은 하늘빛
    wet = (1 - disc) * (1 - green) * (1 - soil); O = mix(O, ladder(np.clip(L * 1.25, 0, 1), [0, .25, .55, .85, 1], ['#123247', '#2f86a6', '#7ccbe0', '#dcf6fb', '#ffffff']), wet)
    # 먹선: 두 흐림의 차이. 이음매 · 주름 · 물방울 밑에 앉는다
    d = blur(L, 1.5) - .98 * blur(L, 4.2); ink = (1 - ease(-.049, -.012, d)) * ease(.02, .10, blur(L, 7)) * (1 - .6 * green) * (1 - .75 * wet); O = mix(O, INK[None, None], ink * .94)
    # 바깥 윤곽: 그늘진 아래에서 굵고 빛 드는 위에서 가늘다
    b = blur(solid, 5.5); th = .60 + .10 * np.linspace(0, 1, N)[:, None] - .12 * cool; ed = (1 - ease(th, th + .12, b)) * solid * disc; O = mix(O, INK[None, None], ed); sm = 1 - ease(.60, .75, blur(solid, 1.6)); O = mix(O, np.array([14, 40, 58]) / 255 * np.ones(3), sm * solid * wet * .85)
    im = Image.fromarray((np.dstack([np.clip(O, 0, 1), A]) * 255 + .5).astype('uint8'), 'RGBA')
    im = im.crop(im.getchannel('A').point(lambda q: 255 if q > 8 else 0).getbbox()).convert('RGBa'); im.thumbnail((640, 640), Image.LANCZOS)
    save(im.convert('RGBA'), out, 86, alpha_quality=80)


if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('--src'); p.add_argument('--out', default='ball.webp'); a = p.parse_args()
    main(a.src or raw('ball.png') or sys.exit('원본이 없습니다: %s/ball.png' % RAW), a.out)
