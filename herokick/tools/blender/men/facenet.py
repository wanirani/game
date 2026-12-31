# facenet.py: 정면 그림 → 얼굴 그물 점 468개. 내려받은 모델 파일은 자료로만 읽고(플랫버퍼), 셈은 여기서 numpy 로 한다
import struct, numpy as np
D = '../base/facegrid.data'; AT = (2495952, 3737848)
class FB:
    def __init__(s, b, p): s.b, s.p = b, p; v = p - struct.unpack_from('<i', b, p)[0]; s.v, s.n = v, struct.unpack_from('<H', b, v)[0]
    def off(s, i): o = 4 + 2 * i; return 0 if o >= s.n else struct.unpack_from('<H', s.b, s.v + o)[0]
    def num(s, i, f='<i', d=0): o = s.off(i); return struct.unpack_from(f, s.b, s.p + o)[0] if o else d
    def ref(s, i): o = s.off(i); return s.p + o + struct.unpack_from('<I', s.b, s.p + o)[0] if o else 0
    def tab(s, i): p = s.ref(i); return FB(s.b, p) if p else None
    def vec(s, i, t='i4'):
        p = s.ref(i)
        if not p: return np.zeros(0, t)
        n = struct.unpack_from('<I', s.b, p)[0]; return np.frombuffer(s.b, t, n, p + 4)
    def tabs(s, i):
        p = s.ref(i); n = struct.unpack_from('<I', s.b, p)[0] if p else 0; return [FB(s.b, p + 4 + 4 * k + struct.unpack_from('<I', s.b, p + 4 + 4 * k)[0]) for k in range(n)]
def load():
    b = open(D, 'rb').read()[AT[0]:AT[1]]; m = FB(b, struct.unpack_from('<I', b, 0)[0]); codes = [max(c.num(0, '<b'), c.num(3)) for c in m.tabs(1)]; g = m.tabs(2)[0]; bufs = m.tabs(4); T = []
    for t in g.tabs(0): sh = t.vec(0); ty = t.num(1, '<b'); d = bufs[t.num(2, '<I')].vec(0, 'u1'); T.append((sh, np.frombuffer(d.tobytes(), {0: '<f4', 1: '<f2', 2: '<i4'}[ty]).reshape(sh) if len(d) else None))
    ops = [(codes[o.num(0, '<I')], o.vec(1), o.vec(2), o.tab(4)) for o in g.tabs(3)]; return T, g.vec(1), g.vec(2), ops
def pad(x, k, s, same):
    if not same: return x
    q = []
    for i in (0, 1): n = x.shape[i]; o = -(-n // s[i]); t = max((o - 1) * s[i] + k[i] - n, 0); q.append((t // 2, t - t // 2))
    return np.pad(x, q + [(0, 0)])
def win(x, k, s): v = np.lib.stride_tricks.sliding_window_view(x, k, (0, 1)); return v[::s[0], ::s[1]]          # H W C kh kw
_net = None
def run(img):
    global _net
    if _net is None: _net = load()
    T, inp, outp, ops = _net; V = {i: (d.astype(np.float32) if d is not None and d.dtype != np.int32 else d) for i, (_, d) in enumerate(T) if d is not None}; V[int(inp[0])] = img[None].astype(np.float32); act = lambda x, a: np.maximum(x, 0) if a == 1 else np.clip(x, 0, 6) if a == 3 else x
    for c, i, o, op in ops:
        a = V[int(i[0])]
        if c == 6: r = a
        elif c == 3: w = V[int(i[1])]; s = (op.num(2), op.num(1)); y = win(pad(a[0], w.shape[1:3], s, op.num(0, '<b') == 0), w.shape[1:3], s); r = np.tensordot(y, w.transpose(0, 3, 1, 2), ([2, 3, 4], [1, 2, 3])); r = act(r + (V[int(i[2])] if len(i) > 2 and i[2] >= 0 else 0), op.num(3, '<b'))[None]
        elif c == 4: w = V[int(i[1])][0]; s = (op.num(2), op.num(1)); y = win(pad(a[0], w.shape[:2], s, op.num(0, '<b') == 0), w.shape[:2], s); r = np.einsum('hwckl,klc->hwc', y, w, optimize=True); r = act(r + V[int(i[2])], op.num(4, '<b'))[None]
        elif c == 0: r = a + V[int(i[1])]
        elif c == 54: al = V[int(i[1])]; r = np.where(a >= 0, a, a * al)
        elif c == 17: s = (op.num(2), op.num(1)); k = (op.num(4), op.num(3)); y = pad(a[0], k, s, op.num(0, '<b') == 0); r = win(y, k, s).max((3, 4))[None]
        elif c == 34: r = np.pad(a, V[int(i[1])].reshape(-1, 2))
        elif c == 22: r = a.reshape(V[int(i[1])] if len(i) > 1 else T[int(o[0])][0])
        elif c == 14: r = 1 / (1 + np.exp(-a))
        elif c == 9: r = a.reshape(a.shape[0], -1) @ V[int(i[1])].T + (V[int(i[2])] if len(i) > 2 else 0)
        else: raise SystemExit('모르는 셈 %d' % c)
        V[int(o[0])] = r
    return [V[int(k)] for k in outp]
def points(im, box=None, rounds=3):
    """im (H, W, 3) 0…255, 얼굴이 가운데. → (468, 3) 그림의 픽셀 자리"""
    a = np.asarray(im).astype(np.float32) / 255; H, W = a.shape[:2]; cx, cy, r = box or (W / 2, H * .55, H * .42)
    for _ in range(rounds):
        g = (np.arange(192) + .5) / 192 * 2 - 1; x = np.clip(cx + g * r - .5, 0, W - 1.01); y = np.clip(cy + g * r - .5, 0, H - 1.01); k = max(1, int(r * 2 / 192)); b = a
        if k > 1: c = np.cumsum(np.cumsum(np.pad(a, ((k, 0), (k, 0), (0, 0))), 0), 1); b = np.zeros_like(a); t = (c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]) / k / k; b[:t.shape[0], :t.shape[1]] = t; b = np.roll(b, (-(k // 2), -(k // 2)), (0, 1))
        i, j = x.astype(int), y.astype(int); fx, fy = (x - i)[None, :, None], (y - j)[:, None, None]; q = (b[j][:, i] * (1 - fx) + b[j][:, i + 1] * fx) * (1 - fy) + (b[j + 1][:, i] * (1 - fx) + b[j + 1][:, i + 1] * fx) * fy
        o = run(q); L = max(o, key=lambda v: v.size).reshape(-1, 3)[:468] / 192; P = np.stack([cx + (L[:, 0] * 2 - 1) * r, cy + (L[:, 1] * 2 - 1) * r, L[:, 2] * 2 * r], 1); mn, mx = P[:, :2].min(0), P[:, :2].max(0); cx, cy = (mn + mx) / 2; r = (mx - mn).max() / 2 * 1.5
    return P, [float(v.ravel()[0]) for v in o if v.size == 1]
if __name__ == '__main__':
    import sys, time; from PIL import Image, ImageDraw
    im = Image.open(sys.argv[1]).convert('RGB'); t = time.time(); P, s = points(im); print(round(time.time() - t, 1), 's', s); d = ImageDraw.Draw(im); [d.ellipse([x - 2, y - 2, x + 2, y + 2], fill=(0, 255, 0)) for x, y, _ in P]; im.save(sys.argv[2])
