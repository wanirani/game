#!/usr/bin/env python3
"""GEN_THING: a bought still model (one mesh, one jpeg) turned, set on the floor or into the fist, sized in centimetres, and cut into parts where a part has to move.
  python3 tools/v2/gen_thing.py <in.glb> <out.glb> [--front +x|-x|+z|-z] [--height cm] [--base floor|centre|<cm below the fist>] [--tex 512] [--lid <cut height cm>,<hinge z cm>] [--look <folder>]
--front: the side of the raw model that is its front (the services give +x); it is turned to +z.  --look: also writes a copy 0.92 tall into a folder for `cast_shot.mjs --extra=<folder>`.
Out: POSITION float32 (cm), NORMAL int8, TEXCOORD uint16, webp; one node per part (`body`, `lid`), the lid's origin on its hinge.
"""
import io, json, os, struct, sys
import numpy as np
from PIL import Image


def read(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bi = b[28 + n:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        ty = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8, 5120: np.int8, 5122: np.int16}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        st = v.get('byteStride') or 0; sz = np.dtype(ty).itemsize * k
        if st and st != sz: r = np.stack([np.frombuffer(bi, ty, k, o + st * q) for q in range(a['count'])])
        else: r = np.frombuffer(bi, ty, a['count'] * k, o).reshape(-1, k)
        return (r / np.iinfo(ty).max if a.get('normalized') else r).astype(np.float64 if ty != np.uint32 and ty != np.uint16 else r.dtype) if k > 1 else r.reshape(-1)
    p = j['meshes'][0]['primitives'][0]; at = p['attributes']; im = j['images'][0]; v = j['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0)
    P = acc(at['POSITION']).astype(float); N = acc(at['NORMAL']).astype(float) if 'NORMAL' in at else np.zeros_like(P); U = acc(at['TEXCOORD_0']).astype(float); I = acc(p['indices']).astype(np.int64).reshape(-1, 3)
    return P, N, U, I, Image.open(io.BytesIO(bi[o:o + v['byteLength']])).convert('RGB')


def write(path, parts, img, tex, q=88):
    """parts: [(name, P, N, U, I, origin)]"""
    bio = io.BytesIO(); img.resize(tex if isinstance(tex, tuple) else (tex, tex), Image.LANCZOS).save(bio, 'WEBP', quality=q, method=6); blob = b''; views, accs, meshes, nodes = [], [], [], []
    def put(a, target=None):
        nonlocal blob
        blob += b'\0' * (-len(blob) % 4); o = len(blob); d = a.tobytes(); blob += d; views.append({'buffer': 0, 'byteOffset': o, 'byteLength': len(d), **({'target': target} if target else {})}); return len(views) - 1
    for name, P, N, U, I, org in parts:
        P = (P - org).astype(np.float32); n8 = np.zeros((len(N), 4), np.int8); n8[:, :3] = np.round(np.clip(N, -1, 1) * 127); u16 = np.round(np.clip(U, 0, 1) * 65535).astype(np.uint16); ty = np.uint16 if len(P) < 65536 else np.uint32
        a0 = len(accs)
        v = put(P, 34962); accs.append({'bufferView': v, 'componentType': 5126, 'count': len(P), 'type': 'VEC3', 'min': P.min(0).tolist(), 'max': P.max(0).tolist()})
        v = put(n8, 34962); views[v]['byteStride'] = 4; accs.append({'bufferView': v, 'componentType': 5120, 'normalized': True, 'count': len(P), 'type': 'VEC3'})
        v = put(u16, 34962); accs.append({'bufferView': v, 'componentType': 5123, 'normalized': True, 'count': len(P), 'type': 'VEC2'})
        v = put(I.astype(ty).reshape(-1), 34963); accs.append({'bufferView': v, 'componentType': 5123 if ty == np.uint16 else 5125, 'count': I.size, 'type': 'SCALAR'})
        meshes.append({'name': name, 'primitives': [{'attributes': {'POSITION': a0, 'NORMAL': a0 + 1, 'TEXCOORD_0': a0 + 2}, 'indices': a0 + 3, 'material': 0}]}); nodes.append({'name': name, 'mesh': len(meshes) - 1, **({'translation': [float(x) for x in org]} if np.any(org) else {})})
    iv = put(np.frombuffer(bio.getvalue(), np.uint8))
    j = {'asset': {'version': '2.0', 'generator': 'gen_thing'}, 'extensionsUsed': ['EXT_texture_webp', 'KHR_mesh_quantization'], 'extensionsRequired': ['EXT_texture_webp', 'KHR_mesh_quantization'], 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes,
         'materials': [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 0.8}, 'doubleSided': True}], 'textures': [{'extensions': {'EXT_texture_webp': {'source': 0}}}], 'images': [{'mimeType': 'image/webp', 'bufferView': iv}], 'bufferViews': views, 'accessors': accs}
    blob += b'\0' * (-len(blob) % 4); j['buffers'] = [{'byteLength': len(blob)}]; js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + blob)


def islands(P, I, tol=1e-4):
    """which loose piece every triangle belongs to (corners that lie on each other count as one)"""
    key = np.round(P / tol).astype(np.int64); _, w = np.unique(key, axis=0, return_inverse=True); w = w.reshape(-1); par = np.arange(w.max() + 1)
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for t in w[I]:
        a = f(t[0])
        for b in t[1:]: par[f(b)] = a; a = f(a)
    r = np.array([f(a) for a in w[I[:, 0]]]); u, k = np.unique(r, return_inverse=True); return k.reshape(-1), len(u)


def turn(P, N, front):
    if front == '+x': r = lambda a: np.stack([-a[:, 2], a[:, 1], a[:, 0]], 1)
    elif front == '-x': r = lambda a: np.stack([a[:, 2], a[:, 1], -a[:, 0]], 1)
    elif front == '-z': r = lambda a: np.stack([-a[:, 0], a[:, 1], -a[:, 2]], 1)
    else: return P, N
    return r(P), r(N)


def used(P, N, U, I):
    u, k = np.unique(I, return_inverse=True); return P[u], N[u], U[u], k.reshape(-1, 3)


if __name__ == '__main__':
    av = sys.argv[1:]; pos = []; opt = {}
    while av:
        if av[0].startswith('--'): opt[av[0][2:]] = av[1]; av = av[2:]
        else: pos.append(av[0]); av = av[1:]
    P, N, U, I, img = read(pos[0]); P, N = turn(P, N, opt.get('front', '+x')); h = float(opt.get('height', 100)); s = h / (P[:, 1].max() - P[:, 1].min()); P = P * s
    P[:, 0] -= (P[:, 0].max() + P[:, 0].min()) / 2; base = opt.get('base', 'floor'); P[:, 1] -= P[:, 1].min() if base == 'floor' else (P[:, 1].max() + P[:, 1].min()) / 2 if base == 'centre' else P[:, 1].min() + float(base)
    tex = int(opt.get('tex', 1024)); zero = np.zeros(3); k, n = islands(P, I); print('size cm', (P.max(0) - P.min(0)).round(1), 'tris', len(I), 'loose pieces', n)
    if 'islands' in opt:
        for q in np.argsort(-np.bincount(k))[:int(opt['islands'])]: t = P[I[k == q]].reshape(-1, 3); print(' piece', q, 'tris', (k == q).sum(), 'min', t.min(0).round(1), 'max', t.max(0).round(1))
    parts = [('body', P, N, U, I, zero)]
    if 'lid' in opt:
        cut, hz = [float(x) for x in opt['lid'].split(',')]; c = P[I].mean(1); up = c[:, 1] > cut
        if 'keep' in opt:      # loose pieces that stay with the body although they lie above the cut (the handle)
            up &= ~np.isin(k, [int(x) for x in opt['keep'].split(',')])
        parts = [('body', *used(P, N, U, I[~up]), zero), ('lid', *used(P, N, U, I[up]), np.array([0, cut, hz]))]; print('body', (~up).sum(), 'lid', up.sum())
    write(pos[1], parts, img, min(tex, img.width)); print(pos[1], os.path.getsize(pos[1]), 'B, picture', img.size)
    if 'look' in opt:
        os.makedirs(opt['look'], exist_ok=True); q = 0.92 / h; lo = P[:, 1].min(); write(os.path.join(opt['look'], os.path.basename(pos[1])), [(a, b * q - np.array([0, lo * q, 0]), c, d, e, f * 0) for a, b, c, d, e, f in parts], img, min(1024, img.width))
