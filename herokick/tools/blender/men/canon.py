# canon.py: 얼굴 그물 점 468개가 공통 두상(촘촘한 바탕)의 어디인지 → tmp/canon.npz (세모, 무게중심). 이미 감싼 두 사람에서 읽어 고르고, 좌우를 맞춘다
import sys; sys.dont_write_bytecode = True
import bpy, numpy as np, base, lm468
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from PIL import Image
z = np.load('../tmp/base.npz'); DD, nd = z['DD'], int(z['nd']); FA = DD[nd:]; G0 = base.game(base.P0, base.P0); out = []; oks = []
for m in ('a1', 'b2'):
    r = np.load('../tmp/raw_%s.npz' % m); f = np.load('../tmp/wfit_%s.npz' % m); X, ok, sc, P = lm468.find(r['V'], r['T'], r['U'], r['im'], save='../tmp/cn_%s.png' % m); print(m, sc, ok.sum()); X = X * float(f['sR']) + f['tR']; G = f['G']
    bv = BVHTree.FromPolygons([tuple(x) for x in G], [tuple(int(k) for k in t) for t in FA]); Q = np.zeros((468, 3))
    for i in range(468):
        q, n, k, d = bv.find_nearest(Vector(X[i])); t = G[FA[k]]; b = base_b = np.linalg.lstsq(np.vstack([t.T, np.ones(3)]), np.append(np.array(q), 1), rcond=None)[0]; Q[i] = b @ G0[FA[k]]; ok[i] &= d < .004
    out.append(Q); oks.append(ok)
D = np.linalg.norm(out[0] - out[1], axis=1) * 1000; both = oks[0] & oks[1]; print('두 사람의 차이 mm', np.percentile(D[both], [10, 50, 80, 95]), '하나라도 없음', (~both).sum())
W = np.stack(oks, 1).astype(float) + 1e-3; C = (np.stack(out, 1) * W[..., None]).sum(1) / W.sum(1)[:, None]
np.savez('../tmp/canon0.npz', C=C, ok=oks[0] | oks[1], D=D, both=both)
