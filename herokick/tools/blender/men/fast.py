# fast.py: 세모 칠하기 · 이웃 평균 · 가까운 점을 C 로 (lib/fast.c), 반듯이 찍기 shot()
import ctypes, os, numpy as np
from PIL import Image
L = ctypes.CDLL(os.path.abspath('../lib/libfast.so')); p_ = lambda a: a.ctypes.data_as(ctypes.c_void_p)
def raster(P, T, W, H, cull=True):
    P = np.ascontiguousarray(P, np.float64); T = np.ascontiguousarray(T, np.int32); i = np.empty((H, W), np.int32); u = np.zeros((H, W), np.float32); v = np.zeros((H, W), np.float32); z = np.empty((H, W), np.float32)
    L.raster(p_(P), p_(T), ctypes.c_long(len(T)), W, H, int(cull), p_(i), p_(u), p_(v), p_(z)); return i, np.stack([1 - u - v, u, v], -1), z
def graph(T, n):
    e = np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); e = np.unique(np.vstack([e, e[:, ::-1]]), axis=0); return np.append(0, np.cumsum(np.bincount(e[:, 0], minlength=n))).astype(np.int32), e[:, 1].astype(np.int32)
def relax(X, D, fix, g, rounds, keep=1.0):
    X = np.array(X, np.float64, order='C'); d1 = X.ndim == 1; X = X.reshape(len(X), -1).copy(); D = np.ascontiguousarray(D, np.float64).reshape(len(X), -1); f = np.ascontiguousarray(fix).astype(np.uint8)
    L.relax(p_(X), p_(D), p_(f), p_(g[0]), p_(g[1]), ctypes.c_long(len(X)), X.shape[1], int(rounds), ctypes.c_double(keep)); return X[:, 0] if d1 else X
def nearest(V, Q, maxd=.05, cell=.004):
    V = np.ascontiguousarray(V, np.float64); Q = np.ascontiguousarray(Q, np.float64); o = np.empty(len(Q), np.int32); d = np.empty(len(Q)); L.nearest(p_(V), ctypes.c_long(len(V)), p_(Q), ctypes.c_long(len(Q)), ctypes.c_double(cell), ctypes.c_double(maxd), p_(o), p_(d)); return o, d
def tex(im, uv):
    """im (h,w,c), uv (..,2) 아래에서 위로 → 두 줄 섞기"""
    h, w = im.shape[:2]; x = np.clip((uv[..., 0] % 1) * w - .5, 0, w - 1.001); y = np.clip(((1 - uv[..., 1]) % 1) * h - .5, 0, h - 1.001); a, b = x.astype(int), y.astype(int); fx, fy = (x - a)[..., None], (y - b)[..., None]; f = im.astype(np.float32)
    return (f[b, a] * (1 - fx) + f[b, a + 1] * fx) * (1 - fy) + (f[b + 1, a] * (1 - fx) + f[b + 1, a + 1] * fx) * fy
def rot(V, yaw, pitch=0):
    c, s = np.cos(yaw), np.sin(yaw); R = np.stack([V[:, 0] * c - V[:, 2] * s, V[:, 1], V[:, 0] * s + V[:, 2] * c], 1)
    if pitch: m = 1.66; cp, sp = np.cos(pitch), np.sin(pitch); y, z = R[:, 1] - m, R[:, 2]; R = np.stack([R[:, 0], y * cp - z * sp + m, y * sp + z * cp], 1)
    return R
def shot(V, T, U=None, im=None, yaw=0., box=(-.12, .12, 1.53, 1.80), ppm=4000, light=False, pitch=0., col=None, cull=True, bg=120, N=None):
    """반듯이 찍는다 → (그림, 깊이, 세모 번호, 무게중심). U 는 (세모, 3, 2)"""
    R = rot(V, yaw, pitch); W, H = int(round((box[1] - box[0]) * ppm)), int(round((box[3] - box[2]) * ppm)); P = np.stack([(R[:, 0] - box[0]) * ppm, (box[3] - R[:, 1]) * ppm, R[:, 2]], 1); i, b, z = raster(P, T, W, H, cull); on = i >= 0; out = np.full((H, W, 3), float(bg)); k = i[on]; w = b[on]
    if U is not None: C = tex(im, (U[k] * w[..., None]).sum(1))
    elif col is not None: C = (col[T[k]] * w[..., None]).sum(1)
    else: C = np.full((len(k), 3), 205.)
    if light:
        if N is None: n = np.cross(R[T[:, 1]] - R[T[:, 0]], R[T[:, 2]] - R[T[:, 0]]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-15; n = n[k]
        else: n = (rot(N, yaw, pitch)[T[k]] * w[..., None]).sum(1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-15
        l = np.array([-.45, .5, .74]); l /= np.linalg.norm(l); C = C * (.35 + .75 * np.clip(n @ l, 0, 1))[:, None]
    out[on] = C; return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)), z, i, b
def row(ims, gap=0):
    im = Image.new('RGB', (sum(a.width for a in ims) + gap * (len(ims) - 1), max(a.height for a in ims)), (60, 60, 60)); x = 0
    for a in ims: im.paste(a, (x, 0)); x += a.width + gap
    return im
def col(ims):
    im = Image.new('RGB', (max(a.width for a in ims), sum(a.height for a in ims)), (60, 60, 60)); y = 0
    for a in ims: im.paste(a, (0, y)); y += a.height
    return im
