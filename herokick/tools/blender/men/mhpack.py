# mhpack.py: 받은 CC0 몸 자료(.pack)를 읽는다. 실행하는 코드는 없다: 머리글(JSON) + 배열
import gzip, json, struct, os
import numpy as np
D = '../base/body'
def pack(name):
    b = gzip.decompress(open(os.path.join(D, name), 'rb').read())
    assert b[:4] == b'MHP1'
    n = struct.unpack('<I', b[4:8])[0]
    h = json.loads(b[8:8 + n].decode())
    o = 8 + n
    T = {'Uint32Array': '<u4', 'Float32Array': '<f4', 'Uint8Array': 'u1', 'Uint16Array': '<u2', 'Int16Array': '<i2', 'Int32Array': '<i4', 'Int8Array': 'i1'}
    return h['meta'], {a['name']: np.frombuffer(b, T[a['type']], a['length'], o + a['offset']) for a in h['arrays']}, h
