#!/usr/bin/env python3
"""CAST (piece 2, round 3): the hand lantern of the sisters. python3 tools/v2/cast2_lantern.py -> assets/v2/char3d/w_hand_lantern.glb
Six panes of horn between iron posts, a pierced cap, a ring. Centimetres, +Y up; the origin is the place in the fist: the lantern hangs under it (Actor3D.offMatrix keeps it upright)."""
import os, io, json, struct
import numpy as np
from PIL import Image
OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../assets/v2/char3d/w_hand_lantern.glb'))
pos, nrm, uv, idx = [], [], [], []
IRON, GLASS, HOT = (0.12, 0.5), (0.5, 0.5), (0.85, 0.5)
def quad(a, b, c, d, u, flip=False):
    n = np.cross(np.subtract(b, a), np.subtract(d, a)); n = n / (np.linalg.norm(n) or 1); i = len(pos)
    for p, t in zip((a, b, c, d), ((0, 0), (1, 0), (1, 1), (0, 1))): pos.append(p); nrm.append(n); uv.append((u[0] + u[2] * t[0], u[1] + u[3] * t[1]) if len(u) == 4 else u)
    idx.extend((i, i + 1, i + 2, i, i + 2, i + 3))
def ring(y0, r0, y1, r1, u, k=6, a0=0.0):
    for i in range(k):
        a, b = [(j / k + a0) * 2 * np.pi for j in (i, i + 1)]; q = lambda t, r, y: (np.sin(t) * r, y, np.cos(t) * r)
        quad(q(a, r0, y0), q(b, r0, y0), q(b, r1, y1), q(a, r1, y1), u)
top = -7.5   # the ring hangs in the fist, the cap begins here
for i in range(10):   # the ring: a bent band
    a, b = [np.pi * (j / 10) for j in (i, i + 1)]; p = lambda t, w, r: (np.cos(t) * r, top + np.sin(t) * (-top + 0.6) * r / 4.2, w)
    quad(p(a, -.55, 4.2), p(a, .55, 4.2), p(b, .55, 4.2), p(b, -.55, 4.2), IRON); quad(p(b, -.55, 3.5), p(b, .55, 3.5), p(a, .55, 3.5), p(a, -.55, 3.5), IRON)
ring(top - 0.4, 2.4, top + 1.2, 1.4, IRON); ring(top - 3.4, 6.6, top - 0.4, 2.4, IRON); ring(top - 4.4, 6.9, top - 3.4, 6.6, IRON)     # the cap
g0, g1 = top - 17.2, top - 4.4; ring(g0, 5.0, g1, 5.4, (0.3, 0.98, 0.34, -0.96))      # the panes, lit from inside: hottest low in the middle
for i in range(6):   # posts
    t = i / 6 * 2 * np.pi; c = np.array([np.sin(t), 0, np.cos(t)]); s = np.array([np.cos(t), 0, -np.sin(t)]) * 0.62; o = c * 5.7; q = c * 6.1
    quad(tuple(o - s + [0, g0, 0]), tuple(o + s + [0, g0, 0]), tuple(q + s + [0, g1, 0]), tuple(q - s + [0, g1, 0]), IRON)
ring(g0 - 1.6, 6.6, g0, 6.2, IRON); ring(g0 - 2.2, 5.6, g0 - 1.6, 6.6, IRON); ring(g0 - 2.2, 0.01, g0 - 2.2, 5.6, IRON)
S = 64; T = np.zeros((S, S, 3)); X, Y = np.meshgrid((np.arange(S) + .5) / S, (np.arange(S) + .5) / S); T[:] = np.array([0.10, 0.092, 0.088]); T += (np.random.default_rng(3).standard_normal((S, S, 1)) * 0.012)
u, v = (X - 0.3) / 0.34, 1 - Y; g = np.exp(-(((u - 0.5) / 0.46) ** 2 + ((v - 0.36) / 0.4) ** 2)); pane = np.array([0.86, 0.46, 0.14]) * (0.55 + 0.45 * g)[..., None] + np.array([0.3, 0.5, 0.52]) * (g ** 2.2)[..., None]; m = (u > -0.12) & (u < 1.12); T[m] = pane[m]
b = io.BytesIO(); Image.fromarray((np.clip(T, 0, 1) * 255).astype(np.uint8)).save(b, 'WEBP', quality=90); img = b.getvalue()
P, N, U, I = np.array(pos, '<f4'), np.array(nrm, '<f4'), np.array(uv, '<f4'), np.array(idx, '<u2'); chunks, views, off = [], [], 0
for a, t in ((P.tobytes(), 34962), (N.tobytes(), 34962), (U.tobytes(), 34962), (I.tobytes(), 34963), (img, None)):
    views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(a), **({'target': t} if t else {})}); a += b'\0' * (-len(a) % 4); chunks.append(a); off += len(a)
J = {'asset': {'version': '2.0', 'generator': 'cast2_lantern.py'}, 'extensionsUsed': ['EXT_texture_webp'], 'extensionsRequired': ['EXT_texture_webp'], 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'name': 'lantern', 'mesh': 0}], 'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2}, 'indices': 3, 'material': 0}]}],
     'materials': [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0}}], 'textures': [{'extensions': {'EXT_texture_webp': {'source': 0}}}], 'images': [{'bufferView': 4, 'mimeType': 'image/webp'}], 'bufferViews': views, 'buffers': [{'byteLength': off}],
     'accessors': [{'bufferView': 0, 'componentType': 5126, 'count': len(P), 'type': 'VEC3', 'min': P.min(0).tolist(), 'max': P.max(0).tolist()}, {'bufferView': 1, 'componentType': 5126, 'count': len(P), 'type': 'VEC3'}, {'bufferView': 2, 'componentType': 5126, 'count': len(P), 'type': 'VEC2'}, {'bufferView': 3, 'componentType': 5123, 'count': len(I), 'type': 'SCALAR'}]}
j = json.dumps(J).encode(); j += b' ' * (-len(j) % 4); bin_ = b''.join(chunks)
open(OUT, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(bin_)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(bin_), 0x004E4942) + bin_); print(OUT, len(I) // 3, 'triangles', os.path.getsize(OUT) // 1024, 'KB')
