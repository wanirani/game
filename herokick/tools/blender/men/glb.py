# glb.py: glTF 바이너리의 접근자를 numpy 로 (압축 없는 것, 정규화 정수 포함)
import json, struct, numpy as np
CT = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def load(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bo = 20 + n + 8
    def acc(i, raw=False):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; dt = np.dtype(CT[a['componentType']]); k = NC[a['type']]; o = bo + v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', dt.itemsize * k)
        x = np.ndarray((a['count'], k), dt, b, o, (st, dt.itemsize)).copy()
        if a.get('normalized') and not raw: x = np.maximum(x.astype(np.float64) / np.iinfo(dt).max, -1)
        return x
    return j, acc
