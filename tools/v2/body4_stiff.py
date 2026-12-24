#!/usr/bin/env python3
"""BODIES2 (piece 4): shoulder plates stay plates. The weights of collar bone and upper arm are drawn together (each to the power P, then back to a sum of 1), so that a plate follows one bone and only a narrow seam bends.
   python3 tools/v2/body4_stiff.py in.glb out.glb [--power 3] [--from 0.0]   (the file keeps its layout: only the weights' bytes change; run ONCE on a body: it writes extras.stiff and refuses a second time)"""
import json, struct, sys
import numpy as np
a = sys.argv; src, dst = a[1], a[2]; P = float(a[a.index('--power') + 1]) if '--power' in a else 3.0
b = bytearray(open(src, 'rb').read()); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); base = 20 + n + 8
assert not J['asset'].get('extras', {}).get('stiff'), 'already done'
names = [J['nodes'][j]['name'].split(':')[-1].lower() for j in J['skins'][0]['joints']]
def key(s): s = s.replace('mixamorig', ''); return s
names = [key(s) for s in names]; print(names)
T = {5121: ('u1', 255), 5123: ('<u2', 65535), 5126: ('<f4', 1)}
def view(i):
    A = J['accessors'][i]; V = J['bufferViews'][A['bufferView']]; t, m = T[A['componentType']]; k = {'VEC3': 3, 'VEC4': 4}[A['type']]; o = base + V.get('byteOffset', 0) + A.get('byteOffset', 0); s = V.get('byteStride', 0) or np.dtype(t).itemsize * k
    return np.ndarray((A['count'], k), t, b, o, (s, np.dtype(t).itemsize)), m
tot = 0
for M in J['meshes']:
    for p in M['primitives']:
        at = p['attributes']; W, m = view(at['WEIGHTS_0']); G, _ = view(at['JOINTS_0'])
        for side in ('left', 'right'):
            S = [i for i, s in enumerate(names) if s in (side + 'shoulder', side + 'arm')]; arm = [i for i, s in enumerate(names) if s in (side + 'arm', side + 'shoulder')]
            w = W.astype(np.float64) / m; inS = np.isin(G, S); has = (np.isin(G, arm) & (w > 0.02)).any(1); part = (w * inS).sum(1); q = np.where(inS, w, 0) ** P; qs = q.sum(1); ok = has & (part > 0.6) & (qs > 0)
            new = w.copy(); new[ok] = np.where(inS[ok], q[ok] / qs[ok, None] * part[ok, None], w[ok]); new /= new.sum(1, keepdims=True)
            if m == 1: W[ok] = new[ok]
            else:
                r = np.floor(new[ok] * m + 1e-9); d = m - r.sum(1); r[np.arange(len(r)), r.argmax(1)] += d; W[ok] = r.astype(W.dtype)
            tot += int(ok.sum())
J['asset'].setdefault('extras', {})['stiff'] = P; js = json.dumps(J, separators=(',', ':'), ensure_ascii=False).encode(); js += b' ' * (-len(js) % 4); rest = bytes(b[20 + n:]); out = b'glTF' + struct.pack('<II', 2, 12 + 8 + len(js) + len(rest)) + struct.pack('<I', len(js)) + b'JSON' + js + rest; open(dst, 'wb').write(out); print(dst, tot, 'points', len(out))
