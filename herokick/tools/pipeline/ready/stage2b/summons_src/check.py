"""check.py — 완성 GLB 검사: 확장 · 크기 · 원점 · 노드 · 재질 · 그림의 어두운/흰 텍셀 · 걸음 전체에서 발굽의 가장 낮은 자리 · 열린 모서리. python3 -I check.py <props 폴더>"""
import sys, os, io, json, struct; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageDraw
import motion, meshlib as ml
C = {5120: np.int8, 5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NU = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}
def rx(d):
    (x, y, z) = np.radians(d); X = np.array([[1, 0, 0], [0, np.cos(x), -np.sin(x)], [0, np.sin(x), np.cos(x)]]); Y = np.array([[np.cos(y), 0, np.sin(y)], [0, 1, 0], [-np.sin(y), 0, np.cos(y)]]); Z = np.array([[np.cos(z), -np.sin(z), 0], [np.sin(z), np.cos(z), 0], [0, 0, 1]]); return X @ Y @ Z
for f in ('turtle_ship', 'grand_cannon', 'war_horse'):
    b = open(f'{sys.argv[1]}/{f}.glb', 'rb').read(); n = struct.unpack_from('<I', b, 12)[0]; j = json.loads(b[20:20 + n]); bn = b[28 + n:]
    def acc(i): A = j['accessors'][i]; V = j['bufferViews'][A['bufferView']]; dt = np.dtype(C[A['componentType']]); k = NU[A['type']]; return np.ndarray((A['count'], k), dt, bn, V.get('byteOffset', 0) + A.get('byteOffset', 0), (V.get('byteStride') or dt.itemsize * k, dt.itemsize)).copy()
    par = {c: i for i, nd in enumerate(j['nodes']) for c in nd.get('children', [])}; name = [nd['name'] for nd in j['nodes']]
    def world(pose, move):
        out = {}
        for i, nd in enumerate(j['nodes']):
            if 'mesh' not in nd: continue
            P = np.concatenate([acc(p['attributes']['POSITION']).astype(float)[acc(p['indices']).ravel()] for p in j['meshes'][nd['mesh']]['primitives']]); k = i
            while k is not None: P = P @ rx(pose.get(name[k], (0, 0, 0))).T + np.array(j['nodes'][k].get('translation', [0, 0, 0])) + np.array(move.get(name[k], (0, 0, 0))); k = par.get(k)
            out[name[i]] = P
        return out
    W = world({}, {}); A = np.concatenate(list(W.values())); print(f, round(len(b) / 1024, 1), 'KB  tris', len(A) // 3, ' lo', A.min(0).round(3).tolist(), 'hi', A.max(0).round(3).tolist(), 'req', j.get('extensionsRequired'), 'used', j.get('extensionsUsed'))
    print('   nodes', {name[i]: [round(x, 3) for x in np.sum([j['nodes'][k].get('translation', [0, 0, 0]) for k in (lambda i: [i] + ([par[i]] if i in par else []) + ([par[par[i]]] if i in par and par[i] in par else []))(i)], 0)] for i in range(len(name))}); print('   prims', sum(len(j['meshes'][nd['mesh']]['primitives']) for nd in j['nodes'] if 'mesh' in nd), 'mats', [(m['name'], m['pbrMetallicRoughness'].get('baseColorFactor'), m.get('emissiveFactor')) for m in j['materials']])
    im = Image.open(io.BytesIO(bn[(V := j['bufferViews'][j['images'][0]['bufferView']])['byteOffset']:V['byteOffset'] + V['byteLength']])).convert('RGB'); m = Image.new('L', im.size, 0); D = ImageDraw.Draw(m); pr = {}
    for M in j['meshes']:
        for p in M['primitives']:
            if 'TEXCOORD_0' not in p['attributes']: continue
            uv = acc(p['attributes']['TEXCOORD_0']) / 65535 * im.size[0]; 
            for t in acc(p['indices']).reshape(-1, 3): D.polygon([tuple(x) for x in uv[t]], fill=p['material'] + 1)
    a = np.asarray(im).astype(float) / 255; mk = np.asarray(m); v = a.max(2); lum = a @ [.2126, .7152, .0722]
    for i, mt in enumerate(j['materials']):
        s = mk == i + 1
        if s.any(): print('   tex', mt['name'], 'V<0.20', round(float((v[s] < .2).mean()), 4), 'white', round(float((a[s].min(1) > .97).mean()), 4), 'V med', round(float(np.median(v[s])), 3), 'cover', round(float(s.mean()), 3))
    dg = np.linalg.norm(np.cross(A.reshape(-1, 3, 3)[:, 1] - A.reshape(-1, 3, 3)[:, 0], A.reshape(-1, 3, 3)[:, 2] - A.reshape(-1, 3, 3)[:, 0]), axis=1); print('   degenerate', int((dg < 1e-9).sum()))
    if f == 'war_horse':
        lo = [min(P[:, 1].min() for P in world(*motion.gallop(u / 24)).values()) for u in range(24)]; print('   gallop lowest y', round(min(lo), 3), 'highest low', round(max(lo), 3))
    if f == 'grand_cannon': print('   recoil lowest y', round(min(min(P[:, 1].min() for P in world(*motion.recoil(t / 40)).values()) for t in range(36)), 3))
