#!/usr/bin/env python3
"""LOOK (piece 4): Captain Gareth's beard. His bust in the talks has a grey beard, his body was shaven: hair is painted into the picture of his body by the place on the head, so no seam of the picture shows,
and the jaw is let out by a few millimetres (straight away from the middle of the head: no crack where the picture is sewn). Points, triangles, weights and clips stay. Done twice it changes nothing (asset.extras.beard).
  python3 -I tools/v2/beard_paint.py [--from file.glb] [--to file.glb]
"""
import io, json, os, struct, sys
import numpy as np
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/v2/char3d/gareth.glb')
arg = lambda k, d: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
SRC, DST = arg('--from', D), arg('--to', D)
raw = bytearray(open(SRC, 'rb').read()); n = struct.unpack('<I', raw[12:16])[0]; J = json.loads(raw[20:20 + n]); base = 28 + n
if J['asset'].get('extras', {}).get('beard'): print('he has it already'); sys.exit(0)
def view(i):
    a = J['accessors'][i]; w = J['bufferViews'][a['bufferView']]; t = {5121: 'u1', 5123: '<u2', 5126: '<f4', 5120: 'i1'}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; st = w.get('byteStride', 0) or np.dtype(t).itemsize * k
    return np.ndarray((a['count'], k), t, raw, base + w.get('byteOffset', 0) + a.get('byteOffset', 0), (st, np.dtype(t).itemsize))
Pv = view(0); P = Pv.astype(float); U = view(2) / 65535.; I = view(5).reshape(-1, 3).astype(int)
sm = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
def beard(p):   # 0..1 : how much hair grows here (p in metres, he looks along +z)
    x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]
    top = 2.188 - 0.026 * sm((x - 0.02) / 0.03) + 0.06 * sm((x - 0.062) / 0.026)          # under the nose, down round the mouth, up to the ears
    m = sm((top - y) / 0.018) * sm((y - 2.092) / 0.012)
    lips = np.sqrt((x / 0.030) ** 2 + ((y - 2.1655) / 0.0085) ** 2); m = m * sm((lips - 0.8) / 0.5)
    return m * sm((z + 0.004 + 0.03 * sm((2.17 - y) / 0.04)) / 0.024) * (np.hypot(x / 0.1, z / 0.118) < 1.04)     # in front of the ears; the collar stands farther out
skin = (P[:, 1] > 2.085) & (P[:, 1] < 2.26) & (np.hypot(P[:, 0] / 0.1, P[:, 2] / 0.118) < 1.04) & (P[:, 2] > -0.05); ZM = 0.01   # (his weights do not know the head from the collar: the place does)
# the picture
w = J['bufferViews'][J['images'][0]['bufferView']]; o = base + w.get('byteOffset', 0); im = np.asarray(Image.open(io.BytesIO(bytes(raw[o:o + w['byteLength']]))).convert('RGB')).astype(float); H, W, _ = im.shape
out = im.copy(); rng = np.random.default_rng(4); G = rng.random((512, 512)); G2 = rng.random((128, 128))
def noise(g, a, b):
    s = g.shape[0]; a0, b0 = np.floor(a).astype(int), np.floor(b).astype(int); fa, fb = a - a0, b - b0; q = lambda i, j: g[i % s, j % s]
    return (q(a0, b0) * (1 - fa) + q(a0 + 1, b0) * fa) * (1 - fb) + (q(a0, b0 + 1) * (1 - fa) + q(a0 + 1, b0 + 1) * fa) * fb
done = np.zeros((H, W), bool); cnt = 0
for t in I[skin[I].all(1)]:
    if beard(P[t]).max() <= 0 and beard(P[t].mean(0)) <= 0: continue
    u = U[t] * [W, H]; x0, y0 = np.floor(u.min(0) - 2).astype(int); x1, y1 = np.ceil(u.max(0) + 2).astype(int); gx, gy = np.meshgrid(np.arange(max(0, x0), min(W, x1 + 1)), np.arange(max(0, y0), min(H, y1 + 1)))
    d = (u[1, 1] - u[2, 1]) * (u[0, 0] - u[2, 0]) + (u[2, 0] - u[1, 0]) * (u[0, 1] - u[2, 1])
    if abs(d) < 1e-9 or not gx.size: continue
    cx, cy = gx + 0.5, gy + 0.5; a = ((u[1, 1] - u[2, 1]) * (cx - u[2, 0]) + (u[2, 0] - u[1, 0]) * (cy - u[2, 1])) / d; b = ((u[2, 1] - u[0, 1]) * (cx - u[2, 0]) + (u[0, 0] - u[2, 0]) * (cy - u[2, 1])) / d; c = 1 - a - b
    inn = (a >= -1e-6) & (b >= -1e-6) & (c >= -1e-6); ed = np.maximum(np.maximum(-a, -b), -c) * np.sqrt(abs(d)); edge = ~inn & (ed < 1.6) & ~done[gy, gx]; m = inn | edge   # (and the seam's border, for the small pictures)
    if not m.any(): continue
    p = a[..., None] * P[t[0]] + b[..., None] * P[t[1]] + c[..., None] * P[t[2]]; k = beard(p)
    ang = np.arctan2(p[..., 0], p[..., 2] - (ZM)); hh = p[..., 1]; s = ang * 30 + np.sign(p[..., 0]) * (2.17 - hh) * 90                 # hairs run down and a little toward the chin
    h1 = noise(G, s, hh * 75); h2 = noise(G, s * 2.1 + 37, hh * 130 + 9); h3 = noise(G2, ang * 7, hh * 40); L = np.clip(0.5 + 1.5 * (0.5 * h1 + 0.3 * h2 + 0.2 * h3 - 0.5), 0, 1)
    white = sm((2.158 - hh) / 0.03) * sm((0.055 - np.abs(p[..., 0])) / 0.04)                                                                    # whiter at the chin, as in his bust
    old = im[gy, gx]; lum = np.clip(old.mean(-1) / 150, 0.55, 1.15); tone = ((52 + 98 * L + 40 * white * L) * (0.35 + 0.65 * lum))[..., None] * np.array([1.0, 0.95, 0.91]); thin = np.clip(k * 1.5 - 0.25 - (1 - k) * (1 - h1) * 0.9, 0, 1) * (0.62 + 0.26 * L)
    col = im[gy, gx] * (1 - thin[..., None]) + tone * thin[..., None]; out[gy[m], gx[m]] = col[m]; done[gy[inn], gx[inn]] = True; cnt += 1
# the jaw
mid = np.array([0, 0, ZM]); dv = P - mid; dv[:, 1] = np.minimum(0, P[:, 1] - 2.15) * 0.6; dv /= np.linalg.norm(dv, axis=1)[:, None] + 1e-9; Pv[skin] = (P + dv * (beard(P) * 0.005)[:, None])[skin].astype('<f4')
a = J['accessors'][0]; a['min'], a['max'] = [float(q) for q in Pv.min(0)], [float(q) for q in Pv.max(0)]
bio = io.BytesIO(); Image.fromarray(np.clip(out, 0, 255).round().astype('u1')).save(bio, 'WEBP', quality=int(arg('--q', 90)), method=6); pic = bio.getvalue()
last = max(J['bufferViews'], key=lambda q: q.get('byteOffset', 0)); assert last is w, 'the picture is not the last part of the file'
J['asset'].setdefault('extras', {})['beard'] = 1; w['byteLength'] = len(pic); pic += b'\0' * (-len(pic) % 4); body = bytes(raw[base:o]) + pic; J['buffers'][0]['byteLength'] = len(body)
js = json.dumps(J, separators=(',', ':'), ensure_ascii=False).encode(); js += b' ' * (-len(js) % 4)
res = struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(body)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(body), b'BIN\0') + body
open(DST + '.new', 'wb').write(res); os.replace(DST + '.new', DST); print('triangles painted', cnt, 'file', len(raw), '->', len(res), 'picture', w['byteLength'])
