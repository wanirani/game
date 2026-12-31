# marks.py: 흉터 둘 · 턱의 골 · 주름 · 뾰루지 가림판 → src/mark_*.png, marks.json (주근깨 · 점 · 눈밑은 그대로)
import json, numpy as np, face2 as F, fast
from PIL import Image, ImageDraw
S = F.B + 'src/'; c = F.common; MEAN = c['mean']; n0 = F.n0; uv = c['uv'][:n0]; bl = F.fblur
i_, b_, _ = fast.raster(np.stack([uv[:, 0] * 512, uv[:, 1] * 512, np.zeros(n0)], 1), F.T, 512, 512, cull=False); on = i_ >= 0; X = np.zeros((512, 512, 3)); X[on] = (MEAN[:n0][F.T[i_[on]]] * b_[on][..., None]).sum(1); ys, xs = np.nonzero(on & (X[..., 2] > .03))
def at(x, y): k = np.argmin((X[ys, xs, 0] - x) ** 2 + (X[ys, xs, 1] - y) ** 2 - X[ys, xs, 2] * 1e-5); return float(xs[k]), float(ys[k])
K = 4
def line(pts, w, a=1.0, soft=.5, taper=True):
    """얼굴 자리(m)의 꺾은선을 부드러운 줄로: 굵기 w 칸, 끝은 가늘게"""
    q = np.array([at(*p) for p in pts]); t = np.linspace(0, len(q) - 1, 40); L = np.stack([np.interp(t, range(len(q)), q[:, k]) for k in (0, 1)], 1); im = Image.new('L', (512 * K, 512 * K), 0); d = ImageDraw.Draw(im)
    for j, (u, v) in enumerate(L): r = w * K / 2 * (.35 + .65 * np.sin(np.pi * j / 39) if taper else 1); d.ellipse([(u + .5) * K - r, (v + .5) * K - r, (u + .5) * K + r, (v + .5) * K + r], fill=255)
    return bl(np.asarray(im.resize((512, 512), Image.BOX)).astype(float) / 255, soft) * a
def save(n, m, mul): Image.fromarray((np.clip(m, 0, 1) * 255).astype(np.uint8)).save(S + 'mark_%s.png' % n); J[n] = mul
J = json.load(open(S + 'marks.json'))
save('scar0', np.maximum(line([(-.0455, 1.6935), (-.0475, 1.684), (-.0520, 1.6755)], 2.6, .95), line([(-.0440, 1.689), (-.0458, 1.682)], 1.6, .5)), [1.10, .84, .80])
save('scar1', np.maximum(line([(.0430, 1.632), (.0500, 1.622), (.0555, 1.609)], 2.4, .95), line([(.0475, 1.6285), (.0520, 1.6275)], 1.4, .6)), [1.08, .80, .76])
save('dimple', np.maximum(line([(0, 1.5605), (.0002, 1.5545), (0, 1.5490)], 3.2, .85, 1.3), 0), [.66, .52, .47])
w = np.zeros((512, 512))
for y, h, a in ((1.7015, .040, .55), (1.7095, .043, .75), (1.7175, .036, .55)): w = np.maximum(w, line([(x * h, y + .0022 * np.cos(x * 5.2) - .003 * x * x) for x in np.linspace(-1, 1, 11)], 1.5, a, .8))
for s in (-1, 1):
    w = np.maximum(w, line([(s * .0205, 1.6165), (s * .0290, 1.6060), (s * .0335, 1.5940), (s * .0345, 1.5840)], 2.0, .85, 1.1))
    for y0, y1, a in ((1.6675, 1.6715, .55), (1.6635, 1.6630, .7), (1.6595, 1.6545, .55)): w = np.maximum(w, line([(s * .0555, y0), (s * .0635, y1)], 1.2, a, .6))
    w = np.maximum(w, line([(s * .0062, 1.6790), (s * .0070, 1.6905)], 1.5, .6, .8))
save('wrinkle', w, [.68, .54, .48])
m = np.zeros((512, 512)); g = np.random.default_rng(11)
for x, y, r in ((-.047, 1.622, 2.6), (-.040, 1.613, 1.8), (-.052, 1.611, 2.0), (.049, 1.618, 2.4), (.043, 1.607, 1.7), (.022, 1.711, 2.2), (-.010, 1.704, 1.7), (.014, 1.556, 2.0), (-.030, 1.560, 1.7)): m = np.maximum(m, line([(x, y), (x + .0004, y)], r, .55 + .3 * g.random(), .8, False))
save('blemish', m, [1.0, .66, .60]); json.dump(J, open(S + 'marks.json', 'w')); print(list(J))
