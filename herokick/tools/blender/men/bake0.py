# bake0.py <이름>: 감싼 두상의 칸(512)마다 받은 겉면의 색을 읽는다 → tmp/bk_<이름>.npz (col, dist, on, nor)
import sys; sys.dont_write_bytecode = True
import bpy, numpy as np, time, fast
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from PIL import Image
z = np.load('../tmp/base.npz'); DD, nd, idm, bm = z['DD'], int(z['nd']), z['idm'], z['bm']; FA = DD[nd:]; use = np.unique(FA); inv = -np.ones(int(DD.max()) + 1, int); inv[use] = np.arange(len(use)); on = idm >= 0; TD = inv[DD[np.maximum(idm, 0)]]
def run(man):
    t0 = time.time(); rw = np.load('../tmp/raw_%s.npz' % man); f = np.load('../tmp/wf_%s.npz' % man); RV, RT, RU, IM = rw['V'], rw['T'], rw['U'], rw['im']; G, N = f['G'], f['N']
    rb = BVHTree.FromPolygons([tuple(x) for x in RV], [tuple(int(k) for k in t) for t in RT]); RN = np.cross(RV[RT[:, 1]] - RV[RT[:, 0]], RV[RT[:, 2]] - RV[RT[:, 0]]); RN /= np.linalg.norm(RN, axis=1, keepdims=True) + 1e-15
    pos = (G[TD] * bm[..., None]).sum(2); tn = (N[TD] * bm[..., None]).sum(2); fi = np.full(idm.shape, -1); q = np.zeros(pos.shape); ds = np.full(idm.shape, 9.); nv = np.zeros(idm.shape)
    ys, xs = np.nonzero(on)
    for y, x in zip(ys, xs):
        p, n = pos[y, x], tn[y, x]; h = rb.ray_cast(Vector(p + n * .005), Vector(-n), .012); way = 1
        if h[0] is None or RN[h[2]] @ n < .15: h = rb.find_nearest(Vector(p), .012); way = 0
        if h[0] is None: continue
        d = (np.array(h[0]) - p) @ n; fi[y, x] = h[2]; q[y, x] = h[0]; ds[y, x] = d if way else d + np.sign(d) * .002; nv[y, x] = RN[h[2]] @ n
    g = fi >= 0; t = RV[RT[fi[g]]]; e1, e2, v = t[:, 1] - t[:, 0], t[:, 2] - t[:, 0], q[g] - t[:, 0]; a11, a12, a22, r1, r2 = (e1 * e1).sum(1), (e1 * e2).sum(1), (e2 * e2).sum(1), (e1 * v).sum(1), (e2 * v).sum(1); dt = a11 * a22 - a12 * a12 + 1e-20; bv = (a22 * r1 - a12 * r2) / dt; bw = (a11 * r2 - a12 * r1) / dt; B = np.clip(np.stack([1 - bv - bw, bv, bw], 1), 0, 1); B /= B.sum(1, keepdims=True)
    col = np.zeros(pos.shape); col[g] = fast.tex(IM, (RU[fi[g]] * B[..., None]).sum(1)); np.savez('../tmp/bk_%s.npz' % man, col=col.astype(np.uint8), ds=ds.astype(np.float32), g=g, nv=nv.astype(np.float32), pos=pos.astype(np.float32), tn=tn.astype(np.float32)); Image.fromarray(col.astype(np.uint8)).save('../tmp/bk_%s.png' % man); print(man, round(time.time() - t0, 1), 's 빈 칸', (on & ~g).sum())
if __name__ == '__main__':
    for m in sys.argv[1:]: run(m)
