"""smesh.py — 소환물 부품 메시 도우미 (numpy 만). 좌표는 게임 그대로: x 왼쪽 · y 위 · z 앞, m.
Part = 노드 하나(이름 · 피벗 · 부모 · 메시). write_glb() 가 float 정점의 GLB 를 쓰고 pack_static.py 가 게임 크기로 싼다."""
import json, struct
import numpy as np

class Part:
    def __init__(s, name, pivot=(0, 0, 0), parent=None, share=None):
        s.share = share                              # 다른 Part 의 이름: 그 메시를 같이 쓴다 (자리만 다르다)
        s.name, s.pivot, s.parent = name, np.array(pivot, float), parent
        s.P, s.UV, s.M, s.S = [], [], [], []       # 삼각형마다: 세 점(월드) · 세 uv · 재질 · 부드럽게 할 각(도)
        s.N = []                                    # 삼각형마다: 미리 정한 법선 세 개 또는 None
        s.C = []                                    # 삼각형마다: 꼭짓점 투명도 세 개 (0..1) 또는 None → COLOR_0 (흰색 + 투명도)
    def tri(s, a, b, c, ua=(0, 0), ub=(0, 0), uc=(0, 0), mat='body', smooth=30, n=None, al=None):
        s.P.append((np.asarray(a, float), np.asarray(b, float), np.asarray(c, float))); s.UV.append((ua, ub, uc)); s.M.append(mat); s.S.append(smooth); s.N.append(n); s.C.append(al)
    def quad(s, a, b, c, d, ua=(0, 0), ub=(0, 0), uc=(0, 0), ud=(0, 0), **k):
        al = k.pop('al', None)                       # 네 꼭짓점의 투명도
        s.tri(a, b, c, ua, ub, uc, al=al and (al[0], al[1], al[2]), **k); s.tri(a, c, d, ua, uc, ud, al=al and (al[0], al[2], al[3]), **k)
    def box(s, lo, hi, uv, skip='', **k):
        """uv = (u0, v0, u1, v1) 조각을 여섯 면에 같이 바른다. skip 예: '-y+x'"""
        x0, y0, z0 = lo; x1, y1, z1 = hi; u0, v0, u1, v1 = uv; q = ((u0, v1), (u1, v1), (u1, v0), (u0, v0))
        F = {'+z': [(x1, y0, z1), (x0, y0, z1), (x0, y1, z1), (x1, y1, z1)][::-1], '-z': [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)][::-1],
             '+x': [(x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)], '-x': [(x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)],
             '+y': [(x1, y1, z1), (x1, y1, z0), (x0, y1, z0), (x0, y1, z1)], '-y': [(x1, y0, z0), (x1, y0, z1), (x0, y0, z1), (x0, y0, z0)]}
        for key, f in F.items():
            if key in skip: continue
            f = [np.array(p, float) for p in f]; n = np.cross(f[1] - f[0], f[2] - f[0]); want = {'x': 0, 'y': 1, 'z': 2}[key[1]]; sg = 1 if key[0] == '+' else -1
            if n[want] * sg < 0: f = f[::-1]
            s.quad(*f, *q, **k)
    def ntri(s): return len(s.P)

def corner_normals(P, S):
    """P (n,3,3) → 모서리 법선: 같은 자리의 면들 중 각이 S 도 안인 것만 넓이로 평균"""
    fn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); ln = np.linalg.norm(fn, axis=1, keepdims=True); un = fn / np.maximum(ln, 1e-12)
    key = np.round(P.reshape(-1, 3) * 2e4).astype(np.int64); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel()
    order = np.argsort(inv, kind='stable'); st = np.searchsorted(inv[order], np.arange(inv.max() + 2)); out = np.zeros((len(P) * 3, 3))
    for g in range(inv.max() + 1):
        c = order[st[g]:st[g + 1]]; f = c // 3
        D = un[f] @ un[f].T; C = np.cos(np.radians(np.minimum.outer(S[f], S[f]))); W = (D >= C - 1e-6)
        out[c] = W.astype(float) @ fn[f]
    out /= np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-12)
    return out.reshape(-1, 3, 3)

def write_glb(path, parts, mats, image=None, root='root'):
    """mats: {이름: {'tex': bool, 'color': [r,g,b,1], 'emissive': [r,g,b], 'rough': .9, 'double': bool}}  parts 의 첫 자리는 뿌리 바로 아래. empty = 삼각형 없는 Part"""
    names = {p.name: i + 1 for i, p in enumerate(parts)}; bn = b''; V, A, M, N = [], [], [], [{'name': root, 'children': []}]
    def add(arr, comp, typ, target=None, mm=False):
        nonlocal bn
        bn += b'\0' * ((4 - len(bn) % 4) % 4); V.append({'buffer': 0, 'byteOffset': len(bn), 'byteLength': arr.nbytes, **({'target': target} if target else {})}); bn += arr.tobytes()
        A.append({'bufferView': len(V) - 1, 'componentType': comp, 'count': len(arr), 'type': typ, **({'min': arr.min(0).tolist(), 'max': arr.max(0).tolist()} if mm else {})}); return len(A) - 1
    order = list(mats)
    for p in parts:
        par = next((q for q in parts if q.name == p.parent), None); t = p.pivot - (par.pivot if par is not None else 0)
        nd = {'name': p.name}
        if np.abs(t).max() > 1e-9: nd['translation'] = [round(float(x), 5) for x in t]
        N.append(nd); (N[names[p.parent]] if par is not None else N[0]).setdefault('children', []).append(names[p.name])
        if p.share: nd['mesh'] = ('share', p.share); continue
        if not p.P: continue
        P = np.array(p.P); UV = np.array(p.UV, float); S = np.array(p.S, float); nr = corner_normals(P, S)
        for i, n in enumerate(p.N):
            if n is not None: nr[i] = n
        prims = []
        for m in order:
            sel = np.array([x == m for x in p.M])
            sel &= np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1) > 1e-8      # 넓이 없는 조각은 버린다
            if not sel.any(): continue
            pos = (P[sel].reshape(-1, 3) - p.pivot); uv = UV[sel].reshape(-1, 2); n = nr[sel].reshape(-1, 3)
            al = np.array([c if c is not None else (1, 1, 1) for c, q in zip(p.C, sel) if q], float).reshape(-1, 1)
            key = np.concatenate([np.round(pos * 1e5), np.round(uv * 16384), np.round(n * 40), np.round(al * 255)], 1).astype(np.int64)
            _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
            at = {'POSITION': add(pos[first].astype('<f4'), 5126, 'VEC3', 34962, True), 'NORMAL': add(n[first].astype('<f4'), 5126, 'VEC3', 34962)}
            if mats[m].get('tex'): at['TEXCOORD_0'] = add(uv[first].astype('<f4'), 5126, 'VEC2', 34962)
            if any(c is not None for c, q in zip(p.C, sel) if q): at['COLOR_0'] = add(np.concatenate([np.ones((len(first), 3)), al[first]], 1).astype('<f4'), 5126, 'VEC4', 34962)
            prims.append({'attributes': at, 'indices': add(inv.astype('<u4').reshape(-1), 5125, 'SCALAR', 34963), 'material': order.index(m)})
        M.append({'name': p.name, 'primitives': prims}); nd['mesh'] = len(M) - 1
    for n in N:
        if isinstance(n.get('mesh'), tuple): n['mesh'] = N[names[n['mesh'][1]]]['mesh']
    mat = []
    for k in order:
        o = mats[k]; q = {'metallicFactor': 0, 'roughnessFactor': o.get('rough', .85)}
        if o.get('tex'): q['baseColorTexture'] = {'index': 0}
        if o.get('color'): q['baseColorFactor'] = list(o['color'])
        d = {'name': k, 'pbrMetallicRoughness': q}
        if o.get('emissive'): d['emissiveFactor'] = list(o['emissive'])
        if o.get('double'): d['doubleSided'] = True
        if o.get('blend'): d['alphaMode'] = 'BLEND'
        mat.append(d)
    J = {'asset': {'version': '2.0', 'generator': 'smesh'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': N, 'meshes': M, 'materials': mat}
    if image:
        im = open(image, 'rb').read(); bn += b'\0' * ((4 - len(bn) % 4) % 4); V.append({'buffer': 0, 'byteOffset': len(bn), 'byteLength': len(im)}); bn += im
        J['images'] = [{'bufferView': len(V) - 1, 'mimeType': 'image/png'}]; J['textures'] = [{'source': 0}]
    bn += b'\0' * ((4 - len(bn) % 4) % 4); J['accessors'] = A; J['bufferViews'] = V; J['buffers'] = [{'byteLength': len(bn)}]
    jb = json.dumps(J).encode(); jb += b' ' * ((4 - len(jb) % 4) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(jb) + len(bn)) + struct.pack('<II', len(jb), 0x4E4F534A) + jb + struct.pack('<II', len(bn), 0x004E4942) + bn)
    return sum(p.ntri() for p in parts)
