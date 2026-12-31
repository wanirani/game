# canon2.py: canon0 → 좌우를 맞추고 바탕 겉면의 (세모, 무게중심)으로 → tmp/canon.npz
import sys; sys.dont_write_bytecode = True
import bpy, numpy as np, base
from mathutils.bvhtree import BVHTree
from mathutils import Vector
z = np.load('../tmp/base.npz'); DD, nd = z['DD'], int(z['nd']); FA = DD[nd:]; G0 = base.game(base.P0, base.P0); c = np.load('../tmp/canon0.npz'); C, D, both = c['C'].copy(), c['D'], c['both']
q = np.stack([np.load('../tmp/q_%s.npy' % m) for m in ('a1', 'b2')]).mean(0)          # 두 그림의 평균(좌우 짝 찾기)
M = q * [-1, 1]; mir = np.argmin(np.linalg.norm(q[:, None] - M[None], axis=2), 1); print('서로 짝', (mir[mir] == np.arange(468)).sum())
w = np.where(both, 1 / (1 + (D / 3) ** 2), .15); R = C[mir] * [-1, 1, 1]; wr = w[mir]; C = (C * w[:, None] + R * wr[:, None]) / (w + wr)[:, None]; w = (w + wr) / 2
C[mir == np.arange(468), 0] = 0
bv = BVHTree.FromPolygons([tuple(x) for x in G0], [tuple(int(k) for k in t) for t in FA]); F = np.zeros(468, int); B = np.zeros((468, 3))
for i in range(468): p, n, k, d = bv.find_nearest(Vector(C[i])); t = G0[FA[k]]; F[i] = k; b = np.clip(np.linalg.lstsq(np.vstack([t.T * 100, np.ones(3)]), np.append(np.array(p) * 100, 1), rcond=None)[0], 0, 1); B[i] = b / b.sum(); C[i] = B[i] @ t
w = w * np.clip((1.706 - C[:, 1]) / .012, 0, 1) * np.clip((.066 - np.abs(C[:, 0])) / .006, .05, 1); print('무게', np.percentile(w, [5, 25, 50, 90]), (w > .1).sum())
np.savez('../tmp/canon.npz', C=C, F=F, B=B, w=w, ok=w > .02, mir=mir)
