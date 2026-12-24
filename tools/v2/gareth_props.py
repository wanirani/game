#!/usr/bin/env python3
"""BODIES (piece 4): Gareth's helm and the clasp at his collar, as they sit on him in his rest pose (metres, his model space: +Z front, +Y up), so that the game draws them with the head's and the neck's own joint.
  python3 -I tools/v2/gareth_props.py      reads tools/v2/gen4/bodies/helm_raw.glb (front = +X), writes assets/v2/char3d/p_gareth_helm.glb and p_gareth_clasp.glb
"""
import io, json, os, struct
import numpy as np
from PIL import Image
HERE = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); OUT = os.path.join(HERE, 'assets/v2/char3d')
SCALE, FOOT, MID, SIZE = 0.65, 1.952, (0.004, -0.018), 512      # the helm's size, its lower rim over the floor, its middle (x, z)
def read(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; return json.loads(b[20:20 + n]), b[20 + n + 8:]
def acc(J, B, i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; t = {5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = np.dtype(t).itemsize * k; st = v.get('byteStride', 0) or s
    return np.stack([np.frombuffer(B, t, k, o + r * st) for r in range(a['count'])])
def write(path, pos, nrm, uv, idx, image=None, color=(1, 1, 1)):
    B = bytearray(); J = dict(asset=dict(version='2.0'), scene=0, scenes=[dict(nodes=[0])], nodes=[dict(mesh=0)], bufferViews=[], accessors=[], materials=[dict(pbrMetallicRoughness=dict(baseColorFactor=[*color, 1], metallicFactor=0))])
    def put(a, typ, comp, t=None):
        while len(B) % 4: B.append(0)
        J['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=a.nbytes, **(dict(target=t) if t else {}))); B.extend(a.tobytes()); d = dict(bufferView=len(J['bufferViews']) - 1, componentType=comp, count=len(a), type=typ)
        if typ == 'VEC3' and t: d.update(min=[float(x) for x in a.min(0)], max=[float(x) for x in a.max(0)])
        J['accessors'].append(d); return len(J['accessors']) - 1
    A = dict(POSITION=put(pos.astype('<f4'), 'VEC3', 5126, 34962), NORMAL=put(nrm.astype('<f4'), 'VEC3', 5126, 34962))
    if uv is not None: A['TEXCOORD_0'] = put(uv.astype('<f4'), 'VEC2', 5126, 34962)
    J['meshes'] = [dict(primitives=[dict(attributes=A, indices=put(idx.astype('<u2').reshape(-1, 1), 'SCALAR', 5123, 34963), material=0)])]
    if image is not None:
        while len(B) % 4: B.append(0)
        J['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=len(image))); B.extend(image); J['images'] = [dict(bufferView=len(J['bufferViews']) - 1, mimeType='image/webp')]; J['textures'] = [dict(source=0)]; J['materials'][0]['pbrMetallicRoughness']['baseColorTexture'] = dict(index=0)
    while len(B) % 4: B.append(0)
    J['buffers'] = [dict(byteLength=len(B))]; js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(B)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(B), 0x004E4942) + bytes(B)); print(path, 28 + len(js) + len(B), 'bytes', len(idx) // 3 if idx.ndim == 1 else len(idx), 'triangles')
# ── the helm
J, B = read(os.path.join(HERE, 'tools/v2/gen4/bodies/helm_raw.glb')); P = J['meshes'][0]['primitives'][0]; A = P['attributes']; p, n, uv, idx = acc(J, B, A['POSITION']), acc(J, B, A['NORMAL']), acc(J, B, A['TEXCOORD_0']), acc(J, B, P['indices']).ravel()
turn = lambda v: np.stack([-v[:, 2], v[:, 1], v[:, 0]], 1)
q = turn(p) * SCALE; q[:, 1] += FOOT + 0.5 * SCALE; q[:, 0] += MID[0]; q[:, 2] += MID[1]
v = J['bufferViews'][J['images'][0]['bufferView']]; im = Image.open(io.BytesIO(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB').resize((SIZE, SIZE), Image.LANCZOS); f = io.BytesIO(); im.save(f, 'WEBP', quality=88, method=6)
write(os.path.join(OUT, 'p_gareth_helm.glb'), q, turn(n), uv, idx, f.getvalue())
# ── the clasp: a half ring over the front of his collar, a lock plate with a boss in the middle, two rivets
V, N, T, UV = [], [], [], []
def quad(a, b, c, d):
    m = np.cross(np.subtract(b, a), np.subtract(d, a)); m = m / np.linalg.norm(m); i = len(V); V.extend([a, b, c, d]); N.extend([m] * 4); T.extend([(i, i + 1, i + 2), (i, i + 2, i + 3)]); o = (i * 0.137) % 0.5; w = min(0.5, np.linalg.norm(np.subtract(b, a)) * 4); g = min(0.5, np.linalg.norm(np.subtract(d, a)) * 4); UV.extend([(o, o), (o + w, o), (o + w, o + g), (o, o + g)])
def block(c, s, r=0.0, bev=0.25):   # a plate that looks along (sin r, 0, cos r), its front edge bevelled
    X, Y, Z = np.array([np.cos(r), 0, -np.sin(r)]), np.array([0, 1.0, 0]), np.array([np.sin(r), 0, np.cos(r)]); g = min(s[0], s[1]) * bev; P = lambda x, y, z: np.array(c) + X * x + Y * y + Z * z; (a, b, d) = s
    k = [P(-a, -b, 0), P(a, -b, 0), P(a, b, 0), P(-a, b, 0)]; f = [P(-a + g, -b + g, d), P(a - g, -b + g, d), P(a - g, b - g, d), P(-a + g, b - g, d)]; quad(*f)
    for i in range(4): quad(k[i], k[(i + 1) % 4], f[(i + 1) % 4], f[i])
rx, rz, cy, cz, h, t = 0.157, 0.157, 2.042, -0.02, 0.016, 0.012; S = np.radians(np.linspace(-56, 56, 11)); at = lambda a, y, o: np.array([(rx + o) * np.sin(a), cy + y + 0.03 * (1 - np.cos(a)), cz + (rz + o) * np.cos(a)])
for a, b in zip(S[:-1], S[1:]):
    quad(at(a, -h, t), at(b, -h, t), at(b, h, t), at(a, h, t)); quad(at(a, h, t), at(b, h, t), at(b, h, 0), at(a, h, 0)); quad(at(b, -h, t), at(a, -h, t), at(a, -h, 0), at(b, -h, 0))
z0 = cz + rz + 0.004; block((0, cy - 0.004, z0), (0.042, 0.05, 0.022), 0, 0.3); block((0, cy + 0.012, z0 + 0.024), (0.02, 0.02, 0.016), 0, 0.4); block((0, cy - 0.03, z0 + 0.024), (0.007, 0.02, 0.008))
for s in (-1, 1): a = s * 0.62; c = at(a, 0, t * 0.7); block(tuple(c), (0.014, 0.027, 0.014), a, 0.35)
rg = np.random.default_rng(4); lay = sum(np.asarray(Image.fromarray((rg.random((k, k)) * 255).astype(np.uint8)).resize((128, 128), Image.BICUBIC)).astype(float) * w for k, w in ((6, 0.45), (18, 0.3), (60, 0.25))) / 255   # old iron: dark, blotched, a little rust in its hollows
iron = np.stack([30 + 52 * lay + 20 * (lay < 0.42), 25 + 44 * lay + 3 * (lay < 0.42), 23 + 41 * lay], -1); f = io.BytesIO(); Image.fromarray(np.clip(iron, 0, 255).astype(np.uint8)).save(f, 'WEBP', quality=85)
write(os.path.join(OUT, 'p_gareth_clasp.glb'), np.array(V), np.array(N), np.array(UV), np.array(T).ravel(), f.getvalue())
