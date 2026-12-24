#!/usr/bin/env python3
"""BODIES2 (piece 4): the chain smith's bare skin came chalk white out of the model service: in the copper light he shone like a man of snow. This darkens only what is bright and skin-coloured in his picture (soot and heat), everything else stays.
  python3 -I tools/v2/body4_soot.py       once, on assets/v2/char3d/chain_smith.glb (asset.extras.soot says that it is done; after a new hands_bake run it again)"""
import io, json, os, struct, sys
import numpy as np
from PIL import Image, ImageFilter
F = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/v2/char3d/chain_smith.glb'); b = open(F, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); B = b[20 + n + 8:]
done = J['asset'].get('extras', {}).get('soot', 0)   # 1 = the skin; 2 = the whole man (CAST-FX, VERIFY1 L7: beside embers he was one flat salmon shape: skin and hide lose nearly half, the iron keeps its light, so bucket, collar and tools stand out)
if done >= 2: sys.exit('it is done already')
im = J['images'][0]; k = im['bufferView']; parts = []; 
for i, v in enumerate(J['bufferViews']): o = v.get('byteOffset', 0); parts.append(B[o:o + v['byteLength']])
P = Image.open(io.BytesIO(parts[k])).convert('RGB'); a = np.asarray(P).astype(float); L = a @ [.3, .59, .11]; mx, mn = a.max(-1), a.min(-1)
st = lambda x, y, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - x) / (y - x), 0, 1))
skin = st(105, 165, L) * st(0, 10, a[..., 0] - a[..., 2]); m = np.asarray(Image.fromarray((skin * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3))).astype(float) / 255
g = np.random.default_rng(9); lay = sum(np.asarray(Image.fromarray((g.random((s, s)) * 255).astype(np.uint8)).resize(P.size, Image.BICUBIC)).astype(float) * w for s, w in ((14, .5), (45, .3), (130, .2))) / 255   # soot in patches
f = 0.60 - 0.22 * st(.45, .72, lay); out = a * (1 - m[..., None]) + a * (f[..., None] * [1.04, .90, .80]) * m[..., None]
if done == 1: out = a
S_ = (out.max(-1) - out.min(-1)) / np.maximum(out.max(-1), 1); warm = st(.1, .24, S_) * st(0, 8, out[..., 0] - out[..., 2]); fire = st(.62, .8, S_) * st(120, 170, out[..., 0]); warm = np.asarray(Image.fromarray((warm * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))).astype(float) / 255
L2 = out @ [.3, .59, .11]; w = (warm * (1 - fire))[..., None]; k2 = (0.42 + 0.16 * st(40, 130, L2))[..., None] * [1.0, .98, 1.04]; out = out * (1 - w) + (out * .8 + L2[..., None] * .2) * k2 * w; out *= 1 - .12 * (1 - w) * (1 - fire[..., None])
q = io.BytesIO(); Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(q, 'WEBP', quality=86, method=6); parts[k] = q.getvalue(); assert im.get('mimeType') == 'image/webp', im
D = b''
for v, p in zip(J['bufferViews'], parts): D += b'\0' * (-len(D) % 4); v['byteOffset'] = len(D); v['byteLength'] = len(p); D += p
D += b'\0' * (-len(D) % 4); J['buffers'][0]['byteLength'] = len(D); J['asset'].setdefault('extras', {})['soot'] = 2; s = json.dumps(J, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4)
open(F, 'wb').write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(s) + 8 + len(D)) + struct.pack('<I4s', len(s), b'JSON') + s + struct.pack('<I4s', len(D), b'BIN\0') + D); print(len(b), '->', os.path.getsize(F), 'skin', round(float((m > .5).mean()), 3))
