#!/usr/bin/env python3
"""generic_player.py - the ordinary footballer of the challenge mode, made by script (docs/CAREER_SPEC.md chapter 8).

    /opt/hk-venv/bin/python tools/blender/generic_player.py                 writes assets/chars/generic.glb and generic_uv.json
    ... --out <dir>            write somewhere else
    ... --sheet <png dir>      also render turnarounds (flat colours, Cycles, about a minute)

Same input, same bytes: no clock, no random numbers. The shapes live in three helper modules:
  generic_player_sculpt.py  the head as a distance field     generic_player_mesh.py  body topology, UV, weights
  generic_player_hair.py    12 hair pieces, 2 beards, headband
What is in the GLB: one skeleton of 24 bones (the first 22: names, order, places = src/gfx/chars/placeholder.js, rest
rotations identity; then the half joint of each shoulder, src/gfx/chars/shoulder.js) and one
skinned mesh per part. All parts carry the same attributes, so the game picks the parts of one player, mixes the build
('slim' or 'big' shape key), and merges them into ONE geometry: one draw call, one 512 x 256 texture.
COLOR_0.rgb is baked shade (ambient occlusion); the kit painter only paints flat colours and patterns. COLOR_0.a scales the
outline copy: 0 inside the face, along the hairline and on the moustache, 1 on the outer line of the body.
"""
import argparse
import hashlib
import json
import math
import os
import struct
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import generic_player_hair as Q       # noqa: E402
import generic_player_mesh as G       # noqa: E402

MAX_BYTES = 440 * 1024
MAX_TRIS = 4400
FIELD = ['head', 'shirt', 'shorts', 'arms', 'hands', 'legs', 'socks', 'boots']
KEEPER = ['head', 'shirt', 'shorts', 'gk_sleeves', 'gk_gloves', 'legs', 'socks', 'boots']
MIRRORED = {'sleeve', 'arm', 'hand', 'glove', 'shorts', 'leg', 'sock', 'boot', 'sole', 'ear'}
SKIN_PARTS = {'head', 'arms', 'hands', 'legs'}
HAIR_NAMES = ['짧은 머리', '빡빡머리', '스포츠 머리', '가운데 솟은 머리', '뾰족 세운 머리', '바가지 머리', '묶은 머리', '올림 머리', '긴 머리', '곱슬 둥근 머리', '땋은 머리', '옆 밀고 위 긴 머리']


# ---------------------------------------------------------------- baked shade
def sphere_dirs(n=96):
    """Even directions (golden spiral)."""
    i = np.arange(n) + 0.5; y = 1 - 2 * i / n; r = np.sqrt(1 - y * y); a = math.pi * (1 + 5 ** 0.5) * i
    return np.stack([np.cos(a) * r, y, np.sin(a) * r], 1)


def bake_shade(parts):
    """name -> (n,) openness 0..1 of each vertex, normal build, cosine weighted, reach 0.35 m."""
    import bpy                                                          # noqa: F401  brings mathutils
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    D = sphere_dirs(); out = {}
    def tree(names):
        V = []; F = []
        for k in names:
            m = parts[k]; n0 = len(V); V += [Vector(p[0]) for p in m.pos]; F += [[c[0] + n0 for c in t] for t in m.tris()]
        return BVHTree.FromPolygons(V, F, all_triangles=True)
    trees = {'field': tree(FIELD), 'keeper': tree(KEEPER)}
    for name, m in parts.items():
        if name in ('gk_sleeves', 'gk_gloves'):
            t = trees['keeper']
        elif name in FIELD:
            t = trees['field']
        else:
            t = tree(['head', 'shirt', name])
        N = m.normals()[:, 0]; P = np.array(m.pos)[:, 0]; a = np.ones(len(P))
        for i in sorted({c[0] for f in m.faces for c in f}):
            c = D @ N[i]; hit = 0.0; tot = 0.0
            for k in np.where(c > 0.08)[0]:
                w = float(c[k]); tot += w
                _, _, _, dist = t.ray_cast(Vector(P[i] + N[i] * 0.0025), Vector(D[k]), 0.35)
                if dist is not None:
                    hit += w * (1 - (dist / 0.35) ** 0.5 * 0.6)
            a[i] = 1 - hit / tot
        for i, j in m.like.items():
            a[i] = a[j]
        out[name] = a
    return out


def shade_rgb(name, a):
    """Openness -> linear vertex colour. Skin keeps some red in its shadows, cloth and hair stay neutral."""
    k = np.clip(a, 0, 1) ** 1.15; lo = np.array([0.50, 0.40, 0.38]) if name in SKIN_PARTS else np.array([0.36, 0.36, 0.39])
    return lo + (1 - lo) * k[:, None]


# ---------------------------------------------------------------- GLB
def pack(m, shade):
    """Split at uv seams and quantise. -> dict of arrays."""
    P = np.array(m.pos); N = m.normals(); T = m.tris(); idx = {}; order = []; tri = []
    for t in T:
        row = []
        for v, uv in t:
            key = (v, round(uv[0] * 128), round(uv[1] * 256))
            if key not in idx:
                idx[key] = len(order); order.append((v, uv))
            row.append(idx[key])
        tri.append(row)
    vi = np.array([o[0] for o in order]); uv = np.array([o[1] for o in order]) / np.array(G.ATLAS)
    J = np.zeros((len(vi), 4), np.uint8); W = np.zeros((len(vi), 4), np.uint8)
    for i, v in enumerate(vi):
        items = sorted(m.w[v].items(), key=lambda t: (-t[1], G.BONE_INDEX[t[0]]))[:4]
        s = sum(x for _, x in items); q = [int(round(255 * x / s)) for _, x in items]; q[0] += 255 - sum(q)
        for k, (b, _) in enumerate(items):
            J[i, k] = G.BONE_INDEX[b]; W[i, k] = q[k]
        J[i][W[i] == 0] = 0
    rgb = shade_rgb(m.name, shade)[vi]
    i8 = lambda a: np.clip(np.round(a * 127), -127, 127).astype(np.int8)
    pad = lambda a: np.concatenate([a, np.zeros((len(a), 1), a.dtype)], 1)
    out = {'pos': P[vi, 0].astype('<f4'), 'nor': pad(i8(N[vi, 0])), 'uv': np.clip(np.round(uv * 65535), 0, 65535).astype('<u2'),
           'col': np.concatenate([np.round(rgb * 255).astype(np.uint8), np.array([[round(255 * m.line.get(int(v), 1.0))] for v in vi], np.uint8)], 1), 'joints': J, 'weights': W, 'idx': np.array(tri, '<u2')}
    if np.abs(P[:, 1:] - P[:, :1]).max() > 1e-6:
        out['morph'] = [(pad(np.round((P[vi, b] - P[vi, 0]) * 32767).astype('<i2')), pad(i8(N[vi, b] - N[vi, 0]))) for b in (1, 2)]
    return out


def write_glb(path, packs, extras):
    blob = bytearray(); views = []; acc = []
    def add(a, ctype, typ, target, norm=False, minmax=False, count=None, stride=None):
        while len(blob) % 4:
            blob.append(0)
        v = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': a.nbytes}
        if target:
            v['target'] = target
        if stride:
            v['byteStride'] = stride
        blob.extend(a.tobytes()); views.append(v)
        e = {'bufferView': len(views) - 1, 'componentType': ctype, 'count': count if count is not None else len(a), 'type': typ}
        if norm:
            e['normalized'] = True
        if minmax:
            q = a[:, :3]; e['min'] = [float(x) for x in q.min(0)]; e['max'] = [float(x) for x in q.max(0)]
        acc.append(e)
        return len(acc) - 1
    nodes = []; meshes = []
    children = {n: [] for n, _, _ in G.BONES}
    for i, (n, par, _) in enumerate(G.BONES):
        if par:
            children[par].append(i)
    for n, par, xyz in G.BONES:
        q = np.array(xyz) - (G.J[par] if par else 0)
        e = {'name': n, 'translation': [round(float(x), 6) for x in q]}
        if children[n]:
            e['children'] = children[n]
        nodes.append(e)
    ibm = np.zeros((len(G.BONES), 16), '<f4')
    for i, (n, _, xyz) in enumerate(G.BONES):
        ibm[i] = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -xyz[0], -xyz[1], -xyz[2], 1]
    ibm_acc = add(ibm, 5126, 'MAT4', None)
    for name, p in packs.items():
        prim = {'attributes': {
            'POSITION': add(p['pos'], 5126, 'VEC3', 34962, minmax=True), 'NORMAL': add(p['nor'], 5120, 'VEC3', 34962, norm=True, stride=4),
            'TEXCOORD_0': add(p['uv'], 5123, 'VEC2', 34962, norm=True), 'COLOR_0': add(p['col'], 5121, 'VEC4', 34962, norm=True),
            'JOINTS_0': add(p['joints'], 5121, 'VEC4', 34962), 'WEIGHTS_0': add(p['weights'], 5121, 'VEC4', 34962, norm=True)},
            'indices': add(p['idx'].reshape(-1), 5123, 'SCALAR', 34963, count=p['idx'].size), 'material': 0}
        me = {'name': name, 'primitives': [prim]}
        if 'morph' in p:
            prim['targets'] = []
            for dp, dn in p['morph']:
                a = add(dp, 5122, 'VEC3', 34962, norm=True, stride=8); q = dp[:, :3] / 32767.0
                acc[a]['min'] = [int(x) for x in dp[:, :3].min(0)]; acc[a]['max'] = [int(x) for x in dp[:, :3].max(0)]
                prim['targets'].append({'POSITION': a, 'NORMAL': add(dn, 5120, 'VEC3', 34962, norm=True, stride=4)})
            me['weights'] = [0, 0]; me['extras'] = {'targetNames': ['slim', 'big']}
        meshes.append(me); nodes.append({'name': name, 'mesh': len(meshes) - 1, 'skin': 0})
    first = len(G.BONES)
    doc = {'asset': {'version': '2.0', 'generator': 'herokick generic_player.py'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
           'scene': 0, 'scenes': [{'name': 'generic', 'nodes': [0] + list(range(first, len(nodes))), 'extras': extras}], 'nodes': nodes, 'meshes': meshes,
           'materials': [{'name': 'atlas', 'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0, 'roughnessFactor': 0.85}}],
           'skins': [{'joints': list(range(first)), 'inverseBindMatrices': ibm_acc, 'skeleton': 0}], 'accessors': acc, 'bufferViews': views}
    while len(blob) % 4:
        blob.append(0)
    doc['buffers'] = [{'byteLength': len(blob)}]
    js = json.dumps(doc, ensure_ascii=False, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(blob)))
        f.write(struct.pack('<I4s', len(js), b'JSON')); f.write(js); f.write(struct.pack('<I4s', len(blob), b'BIN\0')); f.write(blob)


# ---------------------------------------------------------------- the atlas description
def uv_doc(parts, packs):
    px = lambda x, y: [round(v, 1) for v in G.face_px(x, y)]
    def shirt(region, x0, x1, y0, y1):
        """Rectangle on the shirt: metres from the middle line (as seen by someone who reads it), heights in the rest pose."""
        X, Y, w, h = G.R[region]; back = region == 'shirt_back'
        half = sum(np.linalg.norm(G.torso_pt(3, 2 * math.pi * (k + 1) / G.TC + (math.pi if back else 0), 0.0) - G.torso_pt(3, 2 * math.pi * k / G.TC + (math.pi if back else 0), 0.0)) for k in range(5))
        u = lambda m: X + G.PAD + (0.5 + 0.5 * m / half) * (w - 2 * G.PAD); v = lambda y: Y + G.PAD + (1.51 - y) / (1.51 - 0.908) * (h - 2 * G.PAD)
        a, b, c, d = u(x0), u(x1), v(y1), v(y0)
        return [round(a), round(c), round(b - a), round(d - c)]
    tris = {k: len(p['idx']) for k, p in packs.items()}
    R = {k: list(v) for k, v in G.R.items()}
    note = {
        'face': '얼굴 앞. x = 사람의 왼쪽이 그림의 오른쪽. 눈 · 눈썹 · 입술은 landmarks 의 자리에 그린다',
        'scalp': '귀 뒤와 뒤통수의 살 (머리 조각 아래)', 'neck': '목. 위가 턱, 아래가 옷깃', 'ear': '귀 (좌우가 같은 칸)',
        'arm': '팔 살. 골키퍼 몸에서는 긴 소매 (윗옷 색을 칠한다). 위가 어깨, 아래가 손목', 'hand': '맨손. 왼쪽 절반이 손등, 오른쪽 절반이 손바닥',
        'glove': '골키퍼 장갑. 왼쪽 절반이 손등, 오른쪽 절반이 손바닥, 맨 위 1/5 이 손목 띠',
        'shirt_front': '윗옷 앞. 왼쪽 가장자리가 사람의 오른쪽 옆구리', 'shirt_back': '윗옷 뒤. 뒤에서 본 그대로라 글자를 뒤집지 않는다',
        'sleeve': '짧은 소매 (좌우가 같은 칸). 위가 어깨, 아래가 소매 끝. x = 겨드랑이 → 앞 → 위 → 뒤 → 겨드랑이', 'collar': '옷깃 띠', 'lining': '옷 안쪽 (밑단 · 소매 · 바지통 속): 윗옷 색을 어둡게',
        'shorts': '바지 반쪽 (좌우가 같은 칸). x = 앞 가운데 → 옆 → 뒤 가운데, 위가 허리', 'leg': '무릎과 허벅지 살. 위가 허벅지', 'sock': '양말. 위가 접은 단, 아래가 발목',
        'boot': '축구화 갑피. x = 뒤꿈치 → 앞코, y = 가운데가 발등(끈), 위 · 아래 가장자리가 밑창 쪽', 'sole': '밑창', 'hair': '머리카락 바탕. 위가 정수리, 아래가 머리선', 'lock': '머리카락 가닥. 위가 뿌리, 아래가 끝',
        'tie': '머리끈', 'beard': '수염. 머리카락 색을 조금 어둡게', 'headband': '머리띠', 'spare': '빈칸',
    }
    fixed = lambda names: sum(tris[n] for n in names)
    return {
        'v': 1, 'glb': 'chars/generic.glb', 'size': list(G.ATLAS), 'origin': 'top-left, flipY=false', 'pad': G.PAD,
        'regions': {k: {'rect': v, 'mirrored': k in MIRRORED, 'note': note.get(k, '')} for k, v in R.items()},
        'mirrored_note': 'mirrored = 좌우 몸이 같은 칸을 나눠 쓴다. 글자 · 숫자를 그리면 한쪽에서 뒤집힌다',
        'areas': {
            'number_back': shirt('shirt_back', -0.105, 0.105, 1.130, 1.330), 'name_back': shirt('shirt_back', -0.120, 0.120, 1.352, 1.398),
            'number_front': shirt('shirt_front', -0.045, 0.045, 1.190, 1.270), 'sponsor_front': shirt('shirt_front', -0.105, 0.105, 1.180, 1.275),
            'crest_front': shirt('shirt_front', 0.050, 0.095, 1.315, 1.365),
        },
        'landmarks': {
            'note': '얼굴 칸의 자리(px). left = 사람의 왼쪽(+x)', 'px_per_m': G.FACE_K, 'eye_left': px(0.0325, 1.6605), 'eye_right': px(-0.0325, 1.6605), 'eye_width': 22, 'eye_height': 10.5,
            'brow_left': px(0.0335, 1.6835), 'brow_right': px(-0.0335, 1.6835), 'nose_tip': px(0, 1.6200), 'nostril_left': px(0.0075, 1.6090), 'nostril_right': px(-0.0075, 1.6090),
            'mouth': px(0, 1.5846), 'mouth_width': 32, 'chin': px(0, 1.5420), 'hairline': px(0, 1.7560),
        },
        'skeleton': {'bones': [b[0] for b in G.BONES], 'root': 'Hips', 'rest_height_m': 1.8, 'rest': 'A-pose, every rest rotation is identity'},
        'build': {'targets': ['slim', 'big'], 'range': [0.86, 1.22], 'slim': '(1 - build) / 0.14 for build < 1', 'big': '(build - 1) / 0.22 for build > 1', 'relative': True},
        'parts': {
            'field': FIELD, 'keeper': KEEPER, 'hair': [f'hair_{i:02d}' for i in range(12)], 'hair_names': HAIR_NAMES, 'beard': [None, 'beard_1', 'beard_2'], 'headband': 'headband',
            'tris': tris, 'tris_field': fixed(FIELD), 'tris_keeper': fixed(KEEPER),
            'note': '머리 조각은 꼭 하나 (1 = 빡빡머리). 정수리의 살은 잘려 있다. 머리띠는 짧은 머리 위에 겹쳐 쓴다',
        },
        'vertex_color': 'COLOR_0 의 rgb = 구운 그늘 (선형). 재질의 vertexColors 를 켠다. 질감에는 그늘을 다시 칠하지 않는다. a = 외곽선 껍데기의 두께 배율 (얼굴 안쪽 · 머리선 · 콧수염은 0). 불투명 재질은 a 를 읽지 않는다',
    }


# ---------------------------------------------------------------- checks
def verify(parts, packs):
    err = []
    for name, m in parts.items():
        P = np.array(m.pos); N = m.normals(); edges = set()
        for t in m.tris():
            for i in range(3):
                e = (t[i][0], t[(i + 1) % 3][0])
                if e in edges:
                    err.append(f'{name}: edge {e} used twice in one direction')
                edges.add(e)
        for b in range(3):
            bad = 0
            for t in m.tris():
                if any(v[0] in m.inner or v[0] in m.lean for v in t):  # linings and locks: their normals look outwards on purpose
                    continue
                a, c, d = (P[v[0], b] for v in t); n = np.cross(c - a, d - a); area = np.linalg.norm(n)
                if area > 2e-7 and n @ (N[t[0][0], b] + N[t[1][0], b] + N[t[2][0], b]) / (3 * area) < -0.2:
                    bad += 1
            if bad:
                err.append(f'{name} build {b}: {bad} faces against their normals')
        used = sorted({c[0] for f in m.faces for c in f})
        if not np.isfinite(P).all() or np.abs(np.linalg.norm(N[used], axis=2) - 1).max() > 1e-3:
            err.append(f'{name}: bad numbers')
        if np.abs(N[used, 1:] - N[used, :1]).max() > 1:
            err.append(f'{name}: a build turns a normal by more than the int8 range')
        for v, uv in (c for f in m.faces for c in f):
            if not (0 <= uv[0] <= 512 and 0 <= uv[1] <= 256):
                err.append(f'{name}: uv outside'); break
        if (packs[name]['weights'].astype(int).sum(1) != 255).any():
            err.append(f'{name}: weights')
    n = lambda k: len(packs[k]['idx'])
    worst = max(sum(n(k) for k in s) for s in (FIELD, KEEPER)) + max(n(f'hair_{i:02d}') for i in range(12)) + max(n('beard_1'), n('beard_2')) + n('headband')
    if worst > MAX_TRIS:
        err.append(f'worst player has {worst} triangles')
    return err, worst


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.join(HERE, '..', '..', 'assets', 'chars')); ap.add_argument('--sheet')
    a = ap.parse_args(); out = os.path.abspath(a.out); os.makedirs(out, exist_ok=True)
    parts = G.body_parts(); parts.update(Q.hair_parts(parts['head']))
    shade = bake_shade(parts); packs = {k: pack(m, shade[k]) for k, m in parts.items()}
    err, worst = verify(parts, packs)
    glb = os.path.join(out, 'generic.glb'); write_glb(glb, packs, {'atlas': 'chars/generic_uv.json'})
    doc = uv_doc(parts, packs)
    with open(os.path.join(out, 'generic_uv.json'), 'w', encoding='utf-8') as f:
        f.write(json.dumps(doc, ensure_ascii=False, indent=1) + '\n')
    size = os.path.getsize(glb)
    if size > MAX_BYTES:
        err.append(f'{size} bytes')
    for k, p in packs.items():
        print(f"{k:11s} {len(p['idx']):5d} tris {len(p['pos']):5d} verts")
    print(f"field {doc['parts']['tris_field']}, keeper {doc['parts']['tris_keeper']}, heaviest player {worst} tris; {size} bytes; sha {hashlib.sha256(open(glb, 'rb').read()).hexdigest()[:16]}")
    if a.sheet:
        import generic_player_sheet as V
        V.sheets(parts, FIELD, KEEPER, os.path.abspath(a.sheet))
    for e in err:
        print('FAIL', e)
    print('PASS' if not err else f'{len(err)} problems')
    return 1 if err else 0


if __name__ == '__main__':
    sys.exit(main())
