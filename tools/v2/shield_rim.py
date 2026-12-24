# The rim of 브란's shield: a flat baked thing carries the picture of its front and of its back, so its edge shows the smeared border of the picture (stripes across the thickness).
# This gives the rim a band of hammered iron of its own, painted into the empty corner of the same picture, and leads the rim's triangles there. Run ONCE per file (it refuses a second time).
#   python3 -I tools/v2/shield_rim.py assets/v2/char3d/w_dawn_shield.glb <out.glb>
import sys, json, struct, io
import numpy as np
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
b = open(src, 'rb').read(); L = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + L]); B = b[20 + L + 8:]
if j['asset'].get('extras', {}).get('rim'): sys.exit('this file has its rim already')
def raw(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5123: '<u2', 5126: '<f4', 5120: 'i1'}[a['componentType']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; o = v.get('byteOffset', 0); st = v.get('byteStride', np.dtype(t).itemsize * n)
    return np.stack([np.frombuffer(B, t, n, o + k * st) for k in range(a['count'])])
p = j['meshes'][0]['primitives'][0]; P, N, U, I = raw(p['attributes']['POSITION']), raw(p['attributes']['NORMAL']), raw(p['attributes']['TEXCOORD_0']), raw(p['indices']).reshape(-1, 3)
im = j['images'][0]; v = j['bufferViews'][im['bufferView']]; T = Image.open(io.BytesIO(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB'); W, H = T.size
g = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]).astype(float); n = g / np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]; rim = np.abs(n[:, 2]) < 0.6
# only what lies on the outline: far from the middle for its direction (the boss, the bands and the handle stay as they are)
c = np.array([0.0, (P[:, 1].min() + P[:, 1].max()) / 2]); d = P[:, :2] - c; th = np.arctan2(d[:, 1], d[:, 0]); r = np.hypot(d[:, 0], d[:, 1]); K = 240; k = ((th + np.pi) / (2 * np.pi) * K).astype(int) % K
R = np.array([max([r[(k == ((i + e) % K))].max(initial=0) for e in (-1, 0, 1)]) for i in range(K)]); out = r > R[k] - 7.0; rim &= out[I].all(axis=1); print('rim triangles', int(rim.sum()), 'of', len(I))
# how far along the outline a point lies
x = np.cos((np.arange(K + 1) + 0.5) / K * 2 * np.pi - np.pi) * np.append(R, R[0]); y = np.sin((np.arange(K + 1) + 0.5) / K * 2 * np.pi - np.pi) * np.append(R, R[0]); S = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(y)))]); s = np.interp((th + np.pi) / (2 * np.pi) * K - 0.5, np.arange(K + 1), S)
rv = np.unique(I[rim]); lo, hi = np.full(K, 1e9), np.full(K, -1e9)
for i in rv:
    for e in range(-4, 5): q = (k[i] + e) % K; lo[q] = min(lo[q], P[i, 2]); hi[q] = max(hi[q], P[i, 2])
t = np.clip((P[:, 2] - lo[k]) / np.maximum(hi[k] - lo[k], 0.5), 0, 1)
# the band: hammered iron taken from the shield's own border, laid along; lighter where hands and blows wore its two edges
X0, Y0, BW, BH = 466, 700, 296, 48; a = np.asarray(T).astype(float); piece = np.rot90(a[560:680, 26:66]); tile = np.concatenate([piece, piece[:, ::-1], piece], axis=1)[:, :BW]; band = np.asarray(Image.fromarray(tile.astype('uint8')).resize((BW, BH), Image.LANCZOS)).astype(float)
q = np.abs(np.linspace(-1, 1, BH))[:, None, None]; band = band * (0.62 + 0.5 * q ** 3); band[:, :, 0] *= 1.04; a[Y0 - 6:Y0 + BH + 6, X0 - 3:X0 + BW + 3] = np.pad(band, ((6, 6), (3, 3), (0, 0)), mode='edge'); T2 = Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
per = BW / 8.0; NP, NN, NU, NI = [P], [N], [U], I.copy(); cnt = len(P); seen = {}
for f in np.nonzero(rim)[0]:
    ss = s[I[f]].copy()
    if ss.max() - ss.min() > S[-1] / 2: ss[ss < S[-1] / 2] += S[-1]
    m = np.floor(ss.min() / per) * per; ss -= m
    if ss.max() > per: ss -= ss.max() - per
    ss = np.clip(ss, 0, per)
    for e in range(3):
        o = int(I[f, e]); uv = (int(round((X0 + ss[e] * 8) / W * 65535)), int(round((Y0 + 1 + t[o] * (BH - 2)) / H * 65535))); key = (o, uv)
        if key not in seen: seen[key] = cnt; cnt += 1; NP.append(P[o:o + 1]); NN.append(N[o:o + 1]); NU.append(np.array([uv], '<u2'))
        NI[f, e] = seen[key]
P2, N2, U2 = np.concatenate(NP), np.concatenate(NN), np.concatenate(NU); used = np.unique(NI); M = np.full(cnt, -1); M[used] = np.arange(len(used)); P2, N2, U2, NI = P2[used], N2[used], U2[used], M[NI]; print('points', len(P), '->', len(P2)); assert len(P2) < 65535
f = io.BytesIO(); T2.save(f, 'WEBP', quality=90, method=6); chunks = [P2.astype('<f4').tobytes(), np.concatenate([N2.astype('i1'), np.zeros((len(N2), 1), 'i1')], axis=1).tobytes(), U2.astype('<u2').tobytes(), NI.astype('<u2').tobytes(), f.getvalue()]
D, off = b'', []
for ch in chunks: off.append(len(D)); D += ch + b'\0' * (-len(ch) % 4)
for i, ch in enumerate(chunks): j['bufferViews'][i]['byteOffset'] = off[i]; j['bufferViews'][i]['byteLength'] = len(ch)
for i in (0, 1, 2): j['accessors'][i]['count'] = len(P2)
j['accessors'][3]['count'] = NI.size; j['accessors'][0]['min'] = P2.min(0).astype(float).tolist(); j['accessors'][0]['max'] = P2.max(0).astype(float).tolist(); j['buffers'] = [{'byteLength': len(D)}]; j['asset'].setdefault('extras', {})['rim'] = 1
h = json.dumps(j, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(dst, 'wb').write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(h) + 8 + len(D)) + struct.pack('<I4s', len(h), b'JSON') + h + struct.pack('<I4s', len(D), b'BIN\0') + D); print(dst, len(open(dst, 'rb').read()))
T2.crop((460, 685, 768, 760)).save('/tmp/claude-0/v4/yard/rim_band.png')
