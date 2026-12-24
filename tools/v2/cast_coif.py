#!/usr/bin/env python3
"""CAST: the band over the brow of the youngest sister and of Agnes is of the same linen as the veil (it was dark brown, with Agnes navy, with torn pale patches in it: blots, as soon as a talk came near; their painted portraits have a plain white veil). 2026-12-24.
python3 tools/v2/cast_coif.py nun_young|agnes [--check]      paints the picture inside assets/v2/char3d/<body>.glb in place; run again it changes nothing (--check: only says what it finds)
What is painted: the points that hang on her head, above the line of the hair, where the picture is dark cloth or its torn edge. Hair is far redder than cloth (red over blue), skin is light and red."""
import sys, json, struct, io
import numpy as np
from PIL import Image
NAME = next(a for a in sys.argv[1:] if a[0] != '-')
# the lowest and the highest point of the band (m) · how red her dark cloth may be, and how light · how red and how light its torn edge
LINE, TOP, RED, DARK, EDGE, PALE = {'nun_young': (1.415, 1.52, 2.3, 120, 1.45, 200), 'agnes': (1.53, 1.66, 1.12, 125, 1.3, 196)}[NAME]
F = f'assets/v2/char3d/{NAME}.glb'; b = open(F, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); o = 20 + n; m = struct.unpack('<I', b[o:o + 4])[0]; B = b[o + 8:o + 8 + m]
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; p = v.get('byteOffset', 0) + a.get('byteOffset', 0); T = {5126: 'f4', 5123: 'u2', 5121: 'u1', 5125: 'u4', 5122: 'i2', 5120: 'i1'}[a['componentType']]; C = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    st = v.get('byteStride', 0); z = np.dtype(T).itemsize * C
    r = np.stack([np.frombuffer(B, T, C, p + k * st) for k in range(a['count'])]) if st and st != z else np.frombuffer(B, T, a['count'] * C, p).reshape(-1, C)
    return r.astype('f4') / {'u2': 65535, 'u1': 255, 'i2': 32767, 'i1': 127}.get(T, 1) if a.get('normalized') else r
Q = J['meshes'][0]['primitives'][0]; A = Q['attributes']; pos, uv, idx, jo, we = acc(A['POSITION']), acc(A['TEXCOORD_0']), acc(Q['indices']).reshape(-1, 3).astype(int), acc(A['JOINTS_0']).astype(int), acc(A['WEIGHTS_0'])
names = [J['nodes'][k]['name'] for k in J['skins'][0]['joints']]; head = (we * np.isin(jo, [i for i, q in enumerate(names) if q.lower().startswith('head')])).sum(1)
bv = J['images'][0]['bufferView']; v = J['bufferViews'][bv]; T = np.asarray(Image.open(io.BytesIO(B[v['byteOffset']:v['byteOffset'] + v['byteLength']])).convert('RGB')).astype('f4'); S = T.shape[0]
tri = idx[(pos[idx][:, :, 1].min(1) > LINE - 0.03) & (head[idx].min(1) > 0.4)]
Y, X_, K = np.zeros((S, S), 'f4'), np.zeros((S, S), 'f4'), np.zeros((S, S), bool)
for t in tri:   # their heights, and where round her head they lie, laid out over the picture, two pixels wider than each triangle
    p = uv[t] * S - 0.5; q = p.mean(0); d = p - q; p = q + d * (1 + 2.2 / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 2.2)); x0, y0 = np.floor(p.min(0)).astype(int).clip(0, S - 1); x1, y1 = np.ceil(p.max(0)).astype(int).clip(0, S - 1); X, Z = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
    e1, e2 = p[1] - p[0], p[2] - p[0]; D = e1[0] * e2[1] - e1[1] * e2[0]
    if abs(D) < 1e-6: continue
    dx, dy = X - p[0][0], Z - p[0][1]; u, w = (dx * e2[1] - dy * e2[0]) / D, (e1[0] * dy - e1[1] * dx) / D; k = (u >= 0) & (w >= 0) & (u + w <= 1); f = lambda c: c[t[0]] * (1 - u - w) + c[t[1]] * u + c[t[2]] * w
    Y[y0:y1 + 1, x0:x1 + 1][k] = f(pos[:, 1])[k]; X_[y0:y1 + 1, x0:x1 + 1][k] = np.arctan2(f(pos[:, 0]), f(pos[:, 2]))[k]; K[y0:y1 + 1, x0:x1 + 1][k] = True
lum = T @ np.array([0.3, 0.59, 0.11], 'f4'); red = T[..., 0] / np.maximum(T[..., 2], 1); K &= Y > LINE
veil = K & (lum > 170) & (red < 1.35); linen = np.median(T[veil], 0); dark = K & (lum < DARK) & (red < RED)
print(f'{NAME}: linen {linen.astype(int)}, {K.sum()} pixels of the head above the hair, {dark.sum()} of them dark cloth')
if '--check' in sys.argv: sys.exit(1 if dark.sum() > K.sum() * 0.05 else 0)
def blur(M, r):
    for ax in (0, 1):
        c = np.cumsum(np.concatenate([np.zeros_like(np.take(M, [0], ax)), np.pad(M, [(r, r) if a == ax else (0, 0) for a in range(2)], 'edge')], ax), ax); L = M.shape[ax]; M = (np.take(c, np.arange(2 * r + 1, L + 2 * r + 1), ax) - np.take(c, np.arange(0, L), ax)) / (2 * r + 1)
    return M
core = blur(dark.astype('f4'), 4) > 0.9; dark &= blur(core.astype('f4'), 9) > 0.004   # (a broad dark patch and what hangs together with it: the thin shadow of a lock on her forehead is not cloth)
near = blur(dark.astype('f4'), 3) > 0.03
for _ in range(5 if NAME == 'agnes' else 0): near |= (blur(near.astype('f4'), 2) > 0.05) & K & (red < EDGE) & (lum < PALE)   # Agnes: grey streaks run on along its edge
cloth = dark | (K & (lum > 150) & (red < 1.36)); most = blur(cloth.astype('f4'), 4) / np.maximum(blur(K.astype('f4'), 4), 0.05) > 0.72   # (a speck of another colour in the middle of cloth is cloth)
paint = (K & near & (lum < 200) & (dark | (red < EDGE) | most)).astype('f4'); k = np.clip(blur(paint, 1) * 1.3, 0, 1) * (dark | (red < EDGE + 0.1) | most)
rng = np.random.default_rng(7); grain = blur(rng.standard_normal((S, S)).astype('f4'), 1); crease = 0.03 * np.sin(X_ * 9 + Y * 60) + 0.02 * np.sin(X_ * 23 - Y * 34)
shade = 0.9 + 0.08 * np.clip((Y - LINE) / (TOP - LINE), 0, 1) + crease + 0.035 * grain; T = T * (1 - k[..., None]) + linen * shade[..., None] * k[..., None]
out = io.BytesIO(); Image.fromarray(np.clip(T, 0, 255).astype('u1')).save(out, 'WEBP', quality=90, method=6); img = out.getvalue(); N = b''
for i, w in enumerate(J['bufferViews']):
    d = img if i == bv else B[w.get('byteOffset', 0):w.get('byteOffset', 0) + w['byteLength']]; w['byteOffset'] = len(N); w['byteLength'] = len(d); N += d + b'\0' * (-len(d) % 4)
J['buffers'][0]['byteLength'] = len(N); js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(F, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(N)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(N), 0x004E4942) + N); print('written', F, len(img), 'bytes of picture')
