# rawin.py <이름> <raw.glb>: 받은 겉면 → 얼굴 그물 점으로 방향·크기·자리를 공통 두상에 맞춤 → tmp/raw_<이름>.npz (V 게임 자리 · T · U · im · X468 · ok468)
import sys, os; sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))      # -I 는 제 폴더를 빼 버린다
import io, numpy as np, glb, lm468
from PIL import Image
def sim3(X, Y, w):
    w = w / w.sum(); mx, my = w @ X, w @ Y; A, B = X - mx, Y - my; U, S, Vt = np.linalg.svd((B * w[:, None]).T @ A); D = np.diag([1, 1, np.sign(np.linalg.det(U @ Vt))]); R = U @ D @ Vt; s = np.trace(np.diag(S) @ D) / (w[:, None] * A ** 2).sum(); return s, R, my - s * R @ mx
if __name__ == '__main__':
    man, path = sys.argv[1:3]; j, acc = glb.load(path); V, T, U = [], [], []; n0 = 0
    for me in j['meshes']:
        for p in me['primitives']: v = acc(p['attributes']['POSITION']).astype(float); t = acc(p['indices']).reshape(-1, 3).astype(int); u = acc(p['attributes']['TEXCOORD_0']).astype(float); u[:, 1] = 1 - u[:, 1]; U.append(u[t]); T.append(t + n0); V.append(v); n0 += len(v)
    V, T, U = np.concatenate(V), np.concatenate(T), np.concatenate(U); b = open(path, 'rb').read(); import struct; bo = 20 + struct.unpack('<I', b[12:16])[0] + 8; bv = j['bufferViews'][j['images'][0]['bufferView']]; o = bo + bv.get('byteOffset', 0); im = np.asarray(Image.open(io.BytesIO(b[o:o + bv['byteLength']])).convert('RGB'))
    # 같은 자리의 점은 하나로
    k, inv = np.unique(np.round(V, 6), axis=0, return_inverse=True); V, T = k, inv.reshape(-1)[T]; f = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T, U = T[f], U[f]
    C = np.load('../tmp/canon.npz') ; Y, ok0 = C['C'], C['ok']; V = V * .30 + [0, 1.655, 0]; best = None
    for q in (3, 0, 1, 2):
        c, s = [(1, 0), (0, 1), (-1, 0), (0, -1)][q]; W = np.stack([V[:, 0] * c + V[:, 2] * s, V[:, 1], -V[:, 0] * s + V[:, 2] * c], 1); X, ok, sc, P = lm468.find(W, T, U, im, box=(-.16, .16, 1.48, 1.83))
        if best is None or sc[0] > best[1]: best = (W, sc[0], X, ok, q)
        if best[1] > 15: break
    V, sc, X, ok, q = best; print(man, '방향', q, '점수 %.1f' % sc, ok.sum())
    for it in range(3):
        w = (ok & ok0).astype(float) * C['w']; s, R, t = sim3(X, Y, w); a = np.degrees([np.arctan2(R[2, 1], R[2, 2]), np.arcsin(-R[2, 0]), np.arctan2(R[1, 0], R[0, 0])]); V = V @ R.T * s + t; e = np.linalg.norm(X @ R.T * s + t - Y, axis=1)[w > 0] * 1000; print('  크기 %.3f 돌림 %s 남은 mm %.1f' % (s, np.round(a, 1), np.sqrt((e ** 2).mean())))
        X, ok, sc, P = lm468.find(V, T, U, im, save='../tmp/lm_%s.png' % man)
    np.savez('../tmp/raw_%s.npz' % man, V=V, T=T, U=U, im=im, X=X, ok=ok); print('  높이', V.min(0).round(3), V.max(0).round(3), len(T), im.shape, sc)
