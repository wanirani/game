#!/usr/bin/env python3
"""BODIES (piece 4): a beard goes with the jaw. The rig's own weights gave Bran's and Osvin's beards half to the chest: with the head turned the hair was drawn out like dough. Works in place on the shipped body
(positions, picture and triangles stay); doing it twice gives the same file.
  python3 -I tools/v2/beard_stiff.py [--look]
"""
import io, json, os, struct, sys
import numpy as np
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/v2/char3d/')
# hair: what of the picture is beard (r, g, b 0..1) · y0, y1 = its tip and the mouth (m) · tip = how much of the tip goes with the head
SPEC = {'bran': dict(hair=lambda r, g, b: (r - b > 0.13) & (r > 1.35 * g), y0=1.555, y1=1.65, tip=1.0, z=0.015, x=0.1, jaw=1.625), 'osvin': dict(hair=lambda r, g, b: (r > 0.42) & (np.abs(r - b) < 0.16) & (r >= b), y0=1.41, y1=1.55, tip=0.45, z=0.045, x=0.1)}
for name, S in SPEC.items():
    path = D + name + '.glb'; raw = bytearray(open(path, 'rb').read()); n = struct.unpack('<I', raw[12:16])[0]; J = json.loads(raw[20:20 + n]); base = 28 + n; A = J['meshes'][0]['primitives'][0]['attributes']
    def view(i):
        a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; t = {5121: 'u1', 5123: '<u2', 5126: '<f4', 5122: '<i2', 5120: 'i1'}[a['componentType']]; k = {'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; st = v.get('byteStride', 0) or np.dtype(t).itemsize * k
        return np.ndarray((a['count'], k), t, raw, base + v.get('byteOffset', 0) + a.get('byteOffset', 0), (st, np.dtype(t).itemsize)), a
    P, pa = view(A['POSITION']); p = P.astype(float); U, ua = view(A['TEXCOORD_0']); uv = U.astype(float) / ({5123: 65535, 5121: 255}[ua['componentType']] if ua.get('normalized') else 1); W, _ = view(A['WEIGHTS_0']); K, _ = view(A['JOINTS_0'])
    names = [J['nodes'][q].get('name') for q in J['skins'][0]['joints']]; head = names.index('Head'); v = J['bufferViews'][J['images'][0]['bufferView']]; o = base + v.get('byteOffset', 0); im = np.asarray(Image.open(io.BytesIO(bytes(raw[o:o + v['byteLength']]))).convert('RGB')).astype(float) / 255; H, X, _ = im.shape
    c = im[np.clip((uv[:, 1] * H).astype(int), 0, H - 1), np.clip((uv[:, 0] * X).astype(int), 0, X - 1)]; m = S['hair'](c[:, 0], c[:, 1], c[:, 2]) & (p[:, 1] > S['y0']) & (p[:, 1] < S['y1'] + 0.12) & (p[:, 2] > S['z']) & (np.abs(p[:, 0]) < S['x'])
    if 'jaw' in S: m |= S['hair'](c[:, 0], c[:, 1], c[:, 2]) & (p[:, 1] > S['jaw']) & (p[:, 1] < S['y1'] + 0.12) & (p[:, 2] > -0.06) & (p[:, 2] <= S['z'] + 0.02) & (np.abs(p[:, 0]) < 0.11)
    side = lambda i: min(1, (p[i, 1] - S['jaw']) / 0.05) if 'jaw' in S and p[i, 2] <= S['z'] else 1
    def has(i): return sum(int(W[i, q]) for q in range(4) if K[i, q] == head) / max(1, int(W[i].sum()))
    if '--look' in sys.argv:
        for y in np.arange(S['y0'], S['y1'] + 0.12, 0.03): s = m & (p[:, 1] >= y) & (p[:, 1] < y + 0.03); print(name, f'{y:.2f}', int(s.sum()), 'z', p[s, 2].round(2).min() if s.any() else '-', 'head now', round(float(np.mean([has(i) for i in np.where(s)[0]])), 2) if s.any() else '-')
        continue
    N = 0
    for i in np.where(m)[0]:
        want = S['tip'] + (1 - S['tip']) * min(1, max(0, (p[i, 1] - S['y0']) / (S['y1'] - S['y0']))); want *= max(0, side(i)); now = has(i)
        if now >= want - 0.004: continue
        rest = [(int(K[i, q]), int(W[i, q])) for q in range(4) if K[i, q] != head and W[i, q] > 0]; rest = sorted(rest, key=lambda r: -r[1])[:3]; tot = sum(r[1] for r in rest) or 1; h = round(want * 255); left = 255 - h; ws = [round(left * r[1] / tot) for r in rest]
        if ws: ws[0] += left - sum(ws)
        ks = [head] + [r[0] for r in rest]; ws = [h] + ws; K[i] = (ks + [0, 0, 0, 0])[:4]; W[i] = (ws + [0, 0, 0, 0])[:4]; N += 1
    open(path, 'wb').write(raw); print(name, 'beard', int(m.sum()), 'points, set anew', N, len(raw), 'bytes')
