# beards.py: 수염 가림판을 새 입술에 맞춘다 (입술 위로 넘어온 털을 걷고, 콧수염은 윗입술 선까지), 긴 수염(b08)은 턱 밑으로 길게 → src/beard_b##.png · thick_b##.npy
#   밑그림은 tmp/beard0/ 에 한 번 떠 둔 것 (form 의 가림판). 여러 번 돌려도 같다
import os, numpy as np, face2 as F, tables as t
from PIL import Image
S = F.B + 'src/'; D = F.B + 'tmp/beard0/'; YY, XX = np.mgrid[0:512, 0:512].astype(float); sm = F.sm
if not os.path.isdir(D):
    os.makedirs(D)
    for i in range(1, 9): Image.open(S + 'beard_b%02d.png' % i).save(D + 'b%02d.png' % i)
LZ = np.zeros((512, 512)); names = [l.split()[1].split('/')[0].split('*')[0] for l in open(S + 'faces.txt')]
for m in names: q = np.load(F.OUT + m + '.npz')['uv'][F.LIPS]; a = F.inpoly(q, XX, YY).astype(float); LZ += np.maximum(a, a[:, ::-1])
LZ /= len(names); T_ = np.clip((XX - 255.2) / 43, -1, 1); low = sm(355.5 - 20 * np.abs(T_) ** 2.3, 353 - 20 * np.abs(T_) ** 2.3, YY) * (YY > 331) * (np.abs(T_) < 1); lip = np.maximum(sm(.35, .75, F.fblur(LZ, 1.0)) * (YY < 336), low); lip = F.fblur(lip, .8)
P = F.common['mean']; UV = F.common['uv'][:F.n0] * 512; THICK = {1: 3.2, 2: 1.6, 4: 1.2, 5: 2.2, 6: 2.4, 7: .7, 8: 4.2}                # mm
rd = lambda i: np.asarray(Image.open(D + 'b%02d.png' % i).convert('L')).astype(float) / 255
XA = np.abs(XX - 255.2); full = F.fblur(rd(1), 2) > .45; full[:356][:, (XA[0] < 60)] = True; gy, gx = np.nonzero(full & ~(np.roll(full, -1, 0) & np.roll(full, 1, 1) & np.roll(full, -1, 1)) & ((YY > 356) | (XA > 90))); ey = np.array([[y, x] for y, x in zip(gy, gx) if not full[y:, x][1:].any() or not full[y, x:][1:].any() or not full[y, :x].any()])
DE = np.sqrt(((np.stack([YY, XX], 2).reshape(-1, 1, 2)[::1] - ey[None, ::3]) ** 2).sum(2).min(1)).reshape(512, 512) if len(ey) else None      # 턱선(수염의 바깥 끝)까지의 칸
NZ = F.fblur(np.random.default_rng(5).normal(0, 1, (512, 512)), 1.1); NZ *= 1.1 / NZ.std()
def shape(i):
    """밑그림에서 모양을 다듬는다: b05 = 콧수염 없이 턱만, b07 = 턱선을 따라 가늘게 이은 수염"""
    d = rd(i)
    if i == 5: w = 9 + 29 * sm(356, 374, YY) - 10 * sm(394, 420, YY); d = np.maximum(rd(6), rd(4)) * sm(5, -4, XA - w + NZ) * sm(349, 353, YY)
    if i == 7: w = 25 + 9 * sm(60, 20, XA); d = np.maximum(rd(4) * sm(5, -5, DE - w + NZ), rd(6) * sm(5, -4, XA - 11 - 14 * sm(358, 382, YY) + NZ) * sm(350, 354, YY)); d = np.maximum(d, rd(2) * .95)
    return d
for i in range(1, 9):
    d = shape(i); T = np.zeros(len(P)); d = d * (1 - lip * .96); b = F.fblur(d, 5); iu = np.clip(UV.round().astype(int), 0, 511); T[:F.n0] = sm(.25, .85, b[iu[:, 1], iu[:, 0]]) * (P[:F.n0, 1] < 1.625) * THICK.get(i, 0) / 1000
    if i == 8:
        w = np.exp(-(P[:len(T), 0] / .040) ** 2) * sm(1.590, 1.563, P[:len(T), 1]) * sm(.035, .075, P[:len(T), 2]); T = np.maximum(T, w * .0100)
    print('b%02d' % i, '짙기', round(d.max(), 2), '두께 mm', round(T.max() * 1000, 1), end=' · '); Image.fromarray((np.clip(d, 0, 1) * 255).astype(np.uint8)).save(S + 'beard_b%02d.png' % i); np.save(S + 'thick_b%02d.npy' % i, T)
