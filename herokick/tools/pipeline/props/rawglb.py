"""rawglb.py — 프림 하나짜리 GLB(Tripo)를 numpy 로: P (n,3) · UV · F (m,3) · 그림(PIL)"""
import io, json, struct, numpy as np
from PIL import Image
COMP = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NUM = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def load(path):
    b = open(path, 'rb').read(); off, js, bn = 12, None, b''
    while off + 8 <= len(b):
        ln, ty = struct.unpack_from('<II', b, off); c = b[off + 8:off + 8 + ln]
        if ty == 0x4E4F534A: js = json.loads(c)
        elif ty == 0x004E4942: bn = c
        off += 8 + ln
    def acc(i):
        A = js['accessors'][i]; V = js['bufferViews'][A['bufferView']]; dt = np.dtype(COMP[A['componentType']]); n = NUM[A['type']]
        return np.ndarray((A['count'], n), dt, bn, V.get('byteOffset', 0) + A.get('byteOffset', 0), (V.get('byteStride') or dt.itemsize * n, dt.itemsize)).copy()
    p = js['meshes'][0]['primitives'][0]; at = p['attributes']; im = js['images'][0]; V = js['bufferViews'][im['bufferView']]; o = V.get('byteOffset', 0)
    return dict(P=acc(at['POSITION']).astype(float), UV=acc(at['TEXCOORD_0']).astype(float), N=acc(at['NORMAL']).astype(float) if 'NORMAL' in at else None, F=acc(p['indices']).astype(np.int64).reshape(-1, 3), im=Image.open(io.BytesIO(bn[o:o + V['byteLength']])).convert('RGB'), js=js)
def components(P, F, tol=1e-5):
    """자리로 붙인 뒤 이어진 덩이 번호 (면마다)"""
    _, w = np.unique(np.round(P / tol).astype(np.int64), axis=0, return_inverse=True); w = w.ravel(); par = np.arange(w.max() + 1)
    def f(x):
        while par[x] != x: par[x] = par[par[x]]; x = par[x]
        return x
    for t in w[F]:
        a = f(t[0])
        for k in t[1:]:
            b = f(k)
            if a != b: par[b] = a
    r = np.array([f(x) for x in range(len(par))]); _, c = np.unique(r[w[F[:, 0]]], return_inverse=True); return c.ravel(), w
