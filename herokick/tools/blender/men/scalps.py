# scalps.py: 그림만 있는 머리(h01 빡빡 · h25 민머리)의 두피 가림판, 다발 · 상투의 구간 (블렌더 파이썬)
import numpy as np, hairx as H, face2 as F
from PIL import Image
S = F.B + 'src/'; A = lambda n: np.asarray(Image.open(S + 'scalp_%s.png' % n)).astype(float) / 255; fr = np.mean([A(n) for n in ('h02', 'h11', 'h15', 'h21')], 0); fr = (fr + fr[:, ::-1]) / 2; line = F.sm(.25, .8, F.fblur(fr, 4)) * (H._y > 1); HLX = H.HL * H.BACK + line * (1 - H.BACK); mp = H._y > 1
g = np.random.default_rng(3).normal(0, 1, (512, 512)); g = F.fblur(g, .7); g /= g.std()
for n, k, a in (('h01', .74, .16), ('h25', .13, .03)):
    s0 = 2.2 if n == 'h01' else 4.0; d = F.fblur(HLX * mp, s0) / np.maximum(F.fblur(mp.astype(float), s0), .02) * mp; q, w = d.copy(), mp.copy()
    for s_ in (2, 5, 12, 30): b = F.fblur(d * mp, s_) / np.maximum(F.fblur(mp.astype(float), s_), 1e-4); t = ~w & (F.fblur(mp.astype(float), s_) > .02); q = np.where(t, b, q); w |= t
    Image.fromarray((np.clip(q * (k + a * g), 0, .97) * 255).astype(np.uint8)).save(S + 'scalp_%s.png' % n)
# 모히칸(h03): 옆은 바짝 밀어 고르게 옅고, 가운데 띠의 밑동만 짙다
m = A('h03'); z = np.load(S + 'hair_h03.npz'); tb = H.bvh(z['P'], z['T']); hit = np.zeros((512, 512)); ys, xs = np.nonzero(mp & (H.MEANPOS[..., 1] > 1.60))
for y, x in zip(ys[::2], xs[::2]):
    if tb.ray_cast(H.Vector(H.MEANPOS[y, x] - H.TN[y, x] * .002), H.Vector(H.TN[y, x]), .06)[0] is not None: hit[y, x] = 1
strip = F.sm(.10, .34, F.fblur(hit, 3.5)); d = F.fblur(HLX * mp, 5) / np.maximum(F.fblur(mp.astype(float), 5), .02) * mp; q, w = d.copy(), mp.copy()
for s_ in (2, 5, 12, 30): b = F.fblur(d * mp, s_) / np.maximum(F.fblur(mp.astype(float), s_), 1e-4); t = ~w & (F.fblur(mp.astype(float), s_) > .02); q = np.where(t, b, q); w |= t
Image.fromarray((np.clip(np.maximum(q * (.30 + .07 * g), strip * (.96 + .03 * g)), 0, .97) * 255).astype(np.uint8)).save(S + 'scalp_h03.png')
for n in ('h07', 'h18'):
    z = dict(np.load(S + 'hair_%s.npz' % n)); P, T = z['P'], z['T']; o = (np.abs(P[:, 0]) > .094) & (P[:, 1] < 1.735); P[o, 0] = np.sign(P[o, 0]) * (.094 + (np.abs(P[o, 0]) - .094) * .15); d, _, _ = H.signed(H.mt if hasattr(H, 'mt') else H.bvh(H.MEAN[:H.n0], H.T0), P); on = (d > .021) & (P[:, 1] > 1.70) & (P[:, 2] < .02); t = on[T].sum(1) >= 2; T = np.vstack([T[~t], T[t]]); z['T'] = T; z['bun'] = np.array([int((~t).sum()), int(t.sum())]); np.savez(S + 'hair_%s.npz' % n, **z); print(n, '다발', z['bun'], P[on].min(0).round(3), P[on].max(0).round(3))
