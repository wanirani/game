# lm468.py: 받은 겉면(게임 자리)의 정면을 반듯이 찍어 얼굴 그물 점 468개의 3차원 자리를 얻는다
import numpy as np, fast, facenet
from PIL import Image
PPM = 3600; BOX = (-.125, .125, 1.50, 1.80)
def find(V, T, U, im, box=BOX, rounds=3, save=None):
    a, z, _, _ = fast.shot(V, T, U=U, im=im, box=box, ppm=PPM); A = np.asarray(a); H, W = A.shape[:2]
    P, sc = facenet.points(A, box=(W / 2, H * .52, H * .36), rounds=rounds); x, y = P[:, 0], P[:, 1]
    k = 1; X = np.zeros((468, 3)); ok = np.zeros(468, bool)
    for i in range(468):
        a0, b0 = int(x[i]), int(y[i])
        if not (2 <= a0 < W - 2 and 2 <= b0 < H - 2): continue
        w = z[b0 - 2:b0 + 3, a0 - 2:a0 + 3]; w = w[w > -1e8]
        if len(w) < 8: continue
        X[i] = [box[0] + x[i] / PPM, box[3] - y[i] / PPM, np.median(w)]; ok[i] = w.max() - w.min() < .006
    if save:
        from PIL import ImageDraw
        d = ImageDraw.Draw(a); [d.ellipse([x[i] - 2, y[i] - 2, x[i] + 2, y[i] + 2], fill=(0, 255, 0) if ok[i] else (255, 0, 0)) for i in range(468)]; a.save(save)
    return X, ok, sc, P
