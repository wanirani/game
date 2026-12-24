#!/usr/bin/env python3
"""pack_static.py — 여러 노드로 된 정지 GLB(소환물)를 lib/pack.mjs 와 같은 꼴로 싼다. (lib/pack.mjs 는 뼈 있는 프림 하나만 싼다)

    python3 -I pack_static.py <in.glb> <out.glb> [--tex 1024] [--q 82]

- 노드 이름 · 부모 · 자리 · 돌림은 그대로. 위치 float32 · 법선 int8(정규화) · uv uint16(정규화, 0..1 밖이면 float32) · 색인 uint16/uint32
- 그림은 WebP. 쓰는 확장은 KHR_mesh_quantization · EXT_texture_webp 뿐 (src/gfx/gltf.js 의 SUPPORTED_REQUIRED 안)
- 재질은 이름 · 바탕색 · 바탕 그림 · 발광 · 거칠기 · 양면만 남긴다
"""
import argparse, io, json, struct
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('inp'); ap.add_argument('out')
ap.add_argument('--q16', action='store_true', help='위치를 int16 으로: 메시는 이름 없는 잎 노드(자리 + 고른 배율)에 달린다')
ap.add_argument('--tex', type=int, default=1024); ap.add_argument('--q', type=int, default=82)
a = ap.parse_args()

b = open(a.inp, 'rb').read()
off, js, bn = 12, None, b''
while off + 8 <= len(b):
    ln, ty = struct.unpack_from('<II', b, off); c = b[off + 8:off + 8 + ln]
    if ty == 0x4E4F534A: js = json.loads(c)
    elif ty == 0x004E4942: bn = c
    off += 8 + ln
COMP = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NUM = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def acc(i):
    A = js['accessors'][i]; V = js['bufferViews'][A['bufferView']]; dt = np.dtype(COMP[A['componentType']]); n = NUM[A['type']]
    base = V.get('byteOffset', 0) + A.get('byteOffset', 0); st = V.get('byteStride') or dt.itemsize * n
    return np.ndarray((A['count'], n), dt, bn, base, (st, dt.itemsize)).copy()

chunks, views, accs, size = [], [], [], 0
def view(by, **o):
    global size
    pad = (4 - size % 4) % 4
    if pad: chunks.append(b'\0' * pad); size += pad
    views.append({'buffer': 0, 'byteOffset': size, 'byteLength': len(by), **o}); chunks.append(by); size += len(by)
    return len(views) - 1
def add(**o): accs.append(o); return len(accs) - 1

meshes, leaf, stat = [], [], {'tris': 0, 'verts': 0, 'prims': 0, 'geo': 0}
g0 = size
for m in js['meshes']:
    prims = []; lo = np.min([js['accessors'][p['attributes']['POSITION']]['min'] for p in m['primitives']], 0); hi = np.max([js['accessors'][p['attributes']['POSITION']]['max'] for p in m['primitives']], 0) if m['primitives'] else 0; mid = (lo + hi) / 2; sc = max(float(np.max(hi - lo)) / 2, 1e-6) / 32767; leaf.append((mid, sc))
    for p in m['primitives']:
        at = p['attributes']; pos = acc(at['POSITION']).astype('<f4'); nv = len(pos)
        nr = acc(at['NORMAL']).astype(np.float64); nr /= np.maximum(np.linalg.norm(nr, axis=1, keepdims=True), 1e-9)
        n8 = np.zeros((nv, 4), np.int8); n8[:, :3] = np.round(nr * 127)
        if a.q16:
            p16 = np.zeros((nv, 4), np.int16); p16[:, :3] = np.clip(np.round((pos - mid) / sc), -32767, 32767); pa = add(bufferView=view(p16.astype('<i2').tobytes(), target=34962, byteStride=8), componentType=5122, count=nv, type='VEC3', min=p16[:, :3].min(0).tolist(), max=p16[:, :3].max(0).tolist())
        else: pa = add(bufferView=view(pos.tobytes(), target=34962), componentType=5126, count=nv, type='VEC3', min=pos.min(0).tolist(), max=pos.max(0).tolist())
        out = {'POSITION': pa,
               'NORMAL': add(bufferView=view(n8.tobytes(), target=34962, byteStride=4), componentType=5120, normalized=True, count=nv, type='VEC3')}
        mat = js['materials'][p['material']]
        if 'TEXCOORD_0' in at and 'baseColorTexture' in mat.get('pbrMetallicRoughness', {}):
            uv = acc(at['TEXCOORD_0']).astype(np.float64)
            if uv.min() >= 0 and uv.max() <= 1:
                out['TEXCOORD_0'] = add(bufferView=view(np.round(uv * 65535).astype('<u2').tobytes(), target=34962), componentType=5123, normalized=True, count=nv, type='VEC2')
            else:
                out['TEXCOORD_0'] = add(bufferView=view(uv.astype('<f4').tobytes(), target=34962), componentType=5126, count=nv, type='VEC2')
        if 'COLOR_0' in at:                                             # 꼭짓점 색 · 투명도 (물보라 띠의 바깥 가장자리)
            out['COLOR_0'] = add(bufferView=view(np.round(np.clip(acc(at['COLOR_0']).astype(float), 0, 1) * 255).astype('u1').tobytes(), target=34962), componentType=5121, normalized=True, count=nv, type='VEC4')
        ix = acc(p['indices']).ravel(); big = nv > 65535
        idx = add(bufferView=view(ix.astype('<u4' if big else '<u2').tobytes(), target=34963), componentType=5125 if big else 5123, count=len(ix), type='SCALAR')
        prims.append({'attributes': out, 'indices': idx, 'material': p['material']})
        stat['tris'] += len(ix) // 3; stat['verts'] += nv; stat['prims'] += 1
    meshes.append({'name': m.get('name', ''), 'primitives': prims})
stat['geo'] = size - g0

imgs, texs, used, tmap = [], [], ['KHR_mesh_quantization'], {}
def tex(i):
    if i in tmap: return tmap[i]
    im = js['images'][js['textures'][i].get('source', 0)]; V = js['bufferViews'][im['bufferView']]
    P = Image.open(io.BytesIO(bn[V.get('byteOffset', 0):V.get('byteOffset', 0) + V['byteLength']])).convert('RGB')
    if max(P.size) > a.tex: s = a.tex / max(P.size); P = P.resize((round(P.width * s), round(P.height * s)), Image.LANCZOS)
    o = io.BytesIO(); P.save(o, 'WEBP', quality=a.q, method=6)
    imgs.append({'bufferView': view(o.getvalue()), 'mimeType': 'image/webp'}); texs.append({'extensions': {'EXT_texture_webp': {'source': len(imgs) - 1}}})
    if 'EXT_texture_webp' not in used: used.append('EXT_texture_webp')
    stat['tex'] = stat.get('tex', 0) + len(o.getvalue()); stat['texSize'] = P.size
    tmap[i] = len(texs) - 1
    return tmap[i]
mats = []
for m in js['materials']:
    P = m.get('pbrMetallicRoughness', {}); q = {'metallicFactor': 0, 'roughnessFactor': round(P.get('roughnessFactor', .9), 3)}
    if 'baseColorTexture' in P: q['baseColorTexture'] = {'index': tex(P['baseColorTexture']['index'])}
    if 'baseColorFactor' in P: q['baseColorFactor'] = [round(x, 4) for x in P['baseColorFactor']]
    o = {'name': m['name'], 'pbrMetallicRoughness': q}
    if m.get('emissiveFactor') and max(m['emissiveFactor']) > 0: o['emissiveFactor'] = [round(x, 4) for x in m['emissiveFactor']]
    if m.get('doubleSided'): o['doubleSided'] = True
    if m.get('alphaMode'): o['alphaMode'] = m['alphaMode']
    mats.append(o)
nodes = []
for n in js['nodes']:
    o = {'name': n.get('name', '')}
    for k in ('children', 'translation', 'rotation', 'scale', 'mesh'):
        if k in n: o[k] = n[k]
    nodes.append(o)
if a.q16:
    for o in list(nodes):
        if 'mesh' in o: c, sc = leaf[o['mesh']]; nodes.append({'mesh': o.pop('mesh'), 'translation': [round(float(x), 6) for x in c], 'scale': [sc] * 3}); o['children'] = o.get('children', []) + [len(nodes) - 1]
J = {'asset': {'version': '2.0', 'generator': 'herokick stage2b pack_static.py'}, 'extensionsUsed': used, 'extensionsRequired': used, 'scene': 0,
     'scenes': [{'nodes': js['scenes'][js.get('scene', 0)]['nodes']}], 'nodes': nodes, 'meshes': meshes, 'materials': mats, 'accessors': accs, 'bufferViews': views}
if texs: J['textures'] = texs; J['images'] = imgs
pad = (4 - size % 4) % 4; chunks.append(b'\0' * pad); size += pad
J['buffers'] = [{'byteLength': size}]
jb = json.dumps(J, separators=(',', ':'), ensure_ascii=False).encode(); jb += b' ' * ((4 - len(jb) % 4) % 4)
tot = 28 + len(jb) + size
with open(a.out, 'wb') as f:
    f.write(struct.pack('<III', 0x46546C67, 2, tot)); f.write(struct.pack('<II', len(jb), 0x4E4F534A)); f.write(jb)
    f.write(struct.pack('<II', size, 0x004E4942)); [f.write(c) for c in chunks]
print('PACK', json.dumps({'file': a.out, 'bytes': tot, 'KB': round(tot / 1024, 1), **stat, 'nodes': [n['name'] for n in nodes if 'name' in n], 'materials': [m['name'] for m in mats]}, ensure_ascii=False))
