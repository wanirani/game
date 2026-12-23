#!/usr/bin/env python3
"""CAST: the child's stockings go on up under her skirt, so that nothing but stocking can ever be seen between shoe and hem, from any height of the camera (VERIFY-LOOK of mend 2, 2026-12-23).
python3 tools/v2/cast_child_stocking.py [--check]      paints the picture inside assets/v2/char3d/elise.glb in place; run again it changes nothing (--check: only says what it finds)
Which places are painted is worked out from the points alone: triangles that lie round the axis of a leg (hip, knee, ankle of the skeleton), from just under the end of the stocking up to the hips."""
import sys, json, struct, io
import numpy as np
from PIL import Image
F = 'assets/v2/char3d/elise.glb'; b = open(F, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); o = 20 + n; m = struct.unpack('<I', b[o:o + 4])[0]; B = b[o + 8:o + 8 + m]
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; p = v.get('byteOffset', 0) + a.get('byteOffset', 0); T = {5126: 'f4', 5123: 'u2', 5121: 'u1', 5125: 'u4', 5122: 'i2', 5120: 'i1'}[a['componentType']]; C = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    st = v.get('byteStride', 0); z = np.dtype(T).itemsize * C
    r = np.stack([np.frombuffer(B, T, C, p + k * st) for k in range(a['count'])]) if st and st != z else np.frombuffer(B, T, a['count'] * C, p).reshape(-1, C)
    return r.astype('f4') / {'u2': 65535, 'u1': 255, 'i2': 32767, 'i1': 127}.get(T, 1) if a.get('normalized') else r
Q = J['meshes'][0]['primitives'][0]; A = Q['attributes']; pos, uv, idx = acc(A['POSITION']), acc(A['TEXCOORD_0']), acc(Q['indices']).reshape(-1, 3).astype(int)
sk = J['skins'][0]; ibm = acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); at = {J['nodes'][k]['name']: np.linalg.inv(ibm[i])[:3, 3] for i, k in enumerate(sk['joints'])}
def axis(y, s): U, K, D = at[s + 'UpLeg'], at[s + 'Leg'], at[s + 'Foot']; a, c = (K, U) if y > K[1] else (D, K); return a + (c - a) * (y - a[1]) / (c[1] - a[1])
c = pos[idx].mean(1); r = np.array([min(np.hypot(*(p - axis(p[1], s))[[0, 2]]) for s in ('Left', 'Right')) for p in c])
bv = J['images'][0]['bufferView']; v = J['bufferViews'][bv]; T = np.asarray(Image.open(io.BytesIO(B[v['byteOffset']:v['byteOffset'] + v['byteLength']])).convert('RGB')).astype('f4'); S = T.shape[0]
at_ = lambda t: T[np.clip((t[:, 1] * S).astype(int), 0, S - 1), np.clip((t[:, 0] * S).astype(int), 0, S - 1)]
END = 0.474; low = (c[:, 1] > 0.36) & (c[:, 1] < 0.45) & (r < 0.085); cloth = np.median(at_(uv[idx[low]].mean(1)), 0)   # the stocking's own colour, just below its end
leg = (c[:, 1] > END - 0.012) & (c[:, 1] < 0.66) & (r < np.where(c[:, 1] < 0.505, 0.09, 0.074)); q_ = at_(uv[idx].mean(1)); bare = leg & (q_[:, 2] / np.maximum(q_[:, 0], 1) < 0.87 * cloth[2] / cloth[0])   # by its hue: skin and brown are far redder than the stocking, in shade too
print(f'stocking colour {cloth.astype(int)}, {leg.sum()} triangles of the legs above its end, {bare.sum()} of them not in its colour')
if '--check' in sys.argv: sys.exit(1 if bare.sum() > leg.sum() * 0.06 else 0)
W, H = np.zeros((S, S), 'f4'), np.zeros((S, S), 'f4')
for t in idx[leg]:   # each triangle in the picture, a pixel and a half wider than it is
    p = uv[t] * S - 0.5; q = p.mean(0); d = p - q; p = q + d * (1 + 1.6 / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1.6)); x0, y0 = np.floor(p.min(0)).astype(int).clip(0, S - 1); x1, y1 = np.ceil(p.max(0)).astype(int).clip(0, S - 1); X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
    e1, e2 = p[1] - p[0], p[2] - p[0]; D = e1[0] * e2[1] - e1[1] * e2[0]
    if abs(D) < 1e-6: continue
    dx, dy = X - p[0][0], Y - p[0][1]; u, w = (dx * e2[1] - dy * e2[0]) / D, (e1[0] * dy - e1[1] * dx) / D; k = (u >= 0) & (w >= 0) & (u + w <= 1); h = pos[t[0], 1] * (1 - u - w) + pos[t[1], 1] * u + pos[t[2], 1] * w
    W[y0:y1 + 1, x0:x1 + 1][k] = 1; H[y0:y1 + 1, x0:x1 + 1][k] = h[k]
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); k = (W * ss(END - 0.012, END + 0.004, H))[..., None]; shade = (1 - 0.34 * ss(0.50, 0.60, H))[..., None]   # darker where the skirt covers it
rib = (1 + 0.018 * np.sin(np.arange(S) * 1.9))[None, :, None]; T = T * (1 - k) + cloth * shade * rib * k
out = io.BytesIO(); Image.fromarray(np.clip(T, 0, 255).astype('u1')).save(out, 'WEBP', quality=90, method=6); img = out.getvalue(); N = b''
for i, w in enumerate(J['bufferViews']):
    d = img if i == bv else B[w.get('byteOffset', 0):w.get('byteOffset', 0) + w['byteLength']]; w['byteOffset'] = len(N); w['byteLength'] = len(d); N += d + b'\0' * (-len(d) % 4)
J['buffers'][0]['byteLength'] = len(N); js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(F, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(N)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(N), 0x004E4942) + N); print('written', F, len(img), 'bytes of picture')
