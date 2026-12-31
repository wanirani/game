# human_ref.py: 사람의 어깨 본보기를 만든다 (shoulder_human.glb). MakeHuman 의 바탕 몸 · 뼈대 · 제 연결 값, 모두 CC0 1.0
#   /opt/hk-venv/bin/python human_ref.py <mh.py 가 있는 폴더> <base 폴더(body/ · targets.npz)> <낼 파일>
import sys, os, json, struct
import numpy as np
D, BASE, OUT = sys.argv[1:4]
work = os.path.join(BASE, '_'); sys.path.insert(0, os.path.abspath(D))
import mhpack; mhpack.D = os.path.join(BASE, 'body')
src = open(os.path.join(D, 'mh.py')).read().replace("'../base/targets.npz'", repr(os.path.join(BASE, 'targets.npz')))
mh = type(sys)('mh'); exec(compile(src, 'mh.py', 'exec'), mh.__dict__)
m, A, _ = mhpack.pack('base.pack')
P = mh.macro({'caucasian': .4, 'asian': .3, 'african': .3}, muscle=.75, weight=.5)
J0 = {b['name']: (P[m['joints'][b['head']]].mean(0), b['parent']) for b in m['bones']}
k = 1.8 / (P[:mh.NB, 1].max() - P[:mh.NB, 1].min()); lo = P[:mh.NB, 1].min(); mid = np.array([0, lo, 0])
G = lambda p: (p - mid) * k
par = {b['name']: b['parent'] for b in m['bones']}
def key(n):                                     # 우리 뼈의 이름으로 모은다
    while True:
        s = 'Left' if n.endswith('.L') else 'Right' if n.endswith('.R') else ''; b = n.split('.')[0]
        if s:
            if b.startswith('clavicle'): return s + 'Shoulder'
            if b.startswith('shoulder01'): return s + 'Scap'
            if b.startswith('upperarm'): return s + 'Arm'
            if b.startswith('lowerarm'): return s + 'ForeArm'
            if b.startswith('wrist'): return s + 'Hand'
            if b.startswith('upperleg') or b.startswith('pelvis'): return 'Hips'
        if b in ('neck01', 'neck02', 'neck03'): return 'neck'
        if b == 'head': return 'Head'
        if b in ('spine01', 'spine02'): return 'Spine'
        if b == 'spine03': return 'Spine01'
        if b == 'spine04': return 'Spine02'
        if b in ('spine05', 'root'): return 'Hips'
        n = par[n]
JO = [('Hips', None, 'spine05'), ('Spine02', 'Hips', 'spine04'), ('Spine01', 'Spine02', 'spine03'), ('Spine', 'Spine01', 'spine02'), ('neck', 'Spine', 'neck01'), ('Head', 'neck', 'head')]
for s, e in (('Left', '.L'), ('Right', '.R')): JO += [(s + 'Shoulder', 'Spine', 'clavicle' + e), (s + 'Scap', s + 'Shoulder', 'shoulder01' + e), (s + 'Arm', s + 'Scap', 'upperarm01' + e), (s + 'ForeArm', s + 'Arm', 'lowerarm01' + e), (s + 'Hand', s + 'ForeArm', 'wrist' + e)]
at = {n: G(J0[src][0]) for n, _, src in JO}; ix = {n: i for i, (n, _, _) in enumerate(JO)}
bone = [ix[key(b['name'])] for b in m['bones']]
F = A['faceVerts'].reshape(-1, 4).astype(int); F = F[(F < mh.NB).all(1)]
V = G(P); W = np.zeros((mh.NB, len(JO)))
for v in range(mh.NB):
    for i in range(A['wOff'][v], A['wOff'][v + 1]): W[v, bone[A['wBone'][i]]] += A['wVal'][i]
keep = (V[:mh.NB, 1] > .95) | (W[:, [ix[s + b] for s in ('Left', 'Right') for b in ('Arm', 'ForeArm', 'Hand')]].sum(1) > .5)
F = F[keep[F].all(1)]
c = V[F].mean(1); F = F[~((c[:, 1] > at['Head'][1] + .03) & (np.abs(c[:, 0]) < .055) & (c[:, 2] > .02))]            # 얼굴의 눈 · 입은 쓰지 않는다
use = np.unique(F); new = np.full(mh.NB, -1); new[use] = np.arange(len(use)); F = new[F]
T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
V = V[use].astype('<f4'); W = W[use]; o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w /= w.sum(1, keepdims=True)
q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1)
bins, views, acc = b'', [], []
def put(a, ct, ty, **x):
    global bins
    bins += b'\0' * (-len(bins) % 4); views.append({'buffer': 0, 'byteOffset': len(bins), 'byteLength': a.nbytes}); bins += a.tobytes(); acc.append({'bufferView': len(views) - 1, 'componentType': ct, 'count': len(a), 'type': ty, **x}); return len(acc) - 1
ibm = np.tile(np.eye(4), (len(JO), 1, 1)).astype('<f4')
for i, (n, _, _) in enumerate(JO): ibm[i, 3, :3] = -at[n]
a = {'POSITION': put(V, 5126, 'VEC3', min=V.min(0).tolist(), max=V.max(0).tolist()), 'JOINTS_0': put(o.astype('u1'), 5121, 'VEC4'), 'WEIGHTS_0': put(q.astype('u1'), 5121, 'VEC4', normalized=True)}
ii = put(T.astype('<u2').reshape(-1), 5123, 'SCALAR'); ib = put(ibm.reshape(-1, 16), 5126, 'MAT4')
nodes = [{'name': n, 'translation': [float(x) for x in at[n] - (at[p] if p else 0)], 'children': [ix[c] for c, q, _ in JO if q == n]} for n, p, _ in JO]
for n in nodes:
    if not n['children']: del n['children']
nodes += [{'name': 'human', 'mesh': 0, 'skin': 0}]
js = {'asset': {'version': '2.0', 'copyright': 'MakeHuman base mesh, skeleton and weights, CC0 1.0', 'generator': 'human_ref.py'}, 'scene': 0, 'scenes': [{'nodes': [0, len(JO)]}], 'nodes': nodes, 'meshes': [{'name': 'human', 'primitives': [{'attributes': a, 'indices': ii}]}],
      'skins': [{'joints': list(range(len(JO))), 'inverseBindMatrices': ib, 'skeleton': 0}], 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(bins)}]}
j = json.dumps(js, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); bins += b'\0' * (-len(bins) % 4)
open(OUT, 'wb').write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(j) + 8 + len(bins)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(bins), b'BIN\0') + bins)
print(OUT, 'points', len(V), 'triangles', len(T), os.path.getsize(OUT), {n: at[n].round(3).tolist() for n in ('neck', 'LeftShoulder', 'LeftScap', 'LeftArm', 'LeftForeArm', 'LeftHand')})
