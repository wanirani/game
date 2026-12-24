#!/usr/bin/env python3
"""BODY: gives hair and loose cloth of a character bones of their own (no new model: the same mesh, the same picture, new weights for a few hundred vertices).
  python3 tools/v2/cloth_bake.py [--look out.png] [ids...]      reads git's assets/v2/char3d/<id>.glb that has no cloth joints yet, writes it back with 24 + n joints
The strands (SPEC): name, the bone it hangs from, root and tip in the rest pose (metres, +Z = front, +X = his left, +Y = up), number of bones, and which vertices belong to it (a box and a colour).
Joint names cloth_<strand>_<i>; src/v2/char3d/cloth.js swings them. The renderer takes up to 32 joints a model. docs/v2/ANIM_LIBRARY.md 11.
"""
import io, json, os, struct, sys
import numpy as np
from PIL import Image
HERE = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); DIR = os.path.join(HERE, 'assets/v2/char3d')
hair = lambda r, g, b: (r > b + 6) & (r + g + b < 330) & (r < 165)
red = lambda r, g, b: (r > g * 1.75) & (r > b * 1.5) & (r > 60)
anyc = lambda r, g, b: r > -1
white = lambda r, g, b: (r > 120) & (g > 115) & (b > 105)
SPEC = {
    'kael': [
        dict(name='tail', bone='head', root=(-0.005, 1.63, -0.145), tip=(-0.03, 1.33, -0.17), n=2, box=((-0.13, 0.10), (1.25, 1.66), (-0.30, -0.098)), col=hair, hard=0.10),
        dict(name='sashR', bone='hips', root=(-0.075, 1.07, 0.145), tip=(-0.085, 0.80, 0.16), n=1, box=((-0.15, -0.02), (0.74, 1.03), (0.125, 0.30)), col=red, hard=0.06),
        dict(name='sashL', bone='hips', root=(0.085, 1.07, 0.14), tip=(0.105, 0.80, 0.16), n=1, box=((0.03, 0.17), (0.74, 1.03), (0.115, 0.30)), col=red, hard=0.06),
    ],
    'sera': [
        dict(name='veil', bone='head', root=(0.0, 1.50, -0.10), tip=(0.0, 1.03, -0.19), n=2, box=((-0.2, 0.2), (1.02, 1.52), (-0.40, -0.09)), col=white, hard=0.08),
    ],
}
# PIECE 4 (BODIES): the tabard of the Dawn Oath, before and behind, each in two halves (it is slit): kinds sashR, sashL, backR, backL of cloth.js
def tabard(yb, y0, zf, zt, zb, zbt, w, z1, z2): return [dict(name=n + s, bone='hips', root=(m * w * 0.5, yb, zf if n == 'sash' else zb), tip=(m * w * 0.55, y0, zt if n == 'sash' else zbt), n=1, box=((0.0, w) if m > 0 else (-w, 0.0), (y0 - 0.02, yb - 0.02), (z1, 0.3) if n == 'sash' else (-0.3, z2)), col=anyc, hard=0.08) for n in ('sash', 'back') for s, m in (('R', -1), ('L', 1))]
SPEC['bran'] = tabard(1.055, 0.75, 0.125, 0.145, -0.155, -0.175, 0.118, 0.092, -0.122)
SPEC['ember_knight'] = tabard(1.02, 0.71, 0.1, 0.105, -0.15, -0.155, 0.125, 0.074, -0.122)
# PIECE 4 (BODIES2): the smith's leather apron in two halves (the tongs hang on the left one and go with it as one stiff piece) · Greta's split skirt, a half round each leg, before and behind, two bones long, and her braid before the breast.
# pick(x, y, z) = a further choice of the points
def _apron(m): return dict(name='apron' + ('L' if m > 0 else 'R'), bone='hips', root=(m * 0.15, 1.24, 0.13), tip=(m * 0.185, 0.73, 0.185), n=1, box=((0.0, 0.4) if m > 0 else (-0.4, 0.0), (0.735, 1.23), (-0.07, 0.3)), col=lambda r, g, b: ~((r < 100) & (r - b < 15)), hard=0.08, pick=lambda x, y, z: (z > 0.1) | (np.abs(x) > 0.2 + (1.2 - y) * 0.2))
SPEC['chain_smith'] = [_apron(-1), _apron(1)]
# stiff = a part of the body that goes wholly with one bone: the smith's bucket, Greta's hat with the hair under it
STIFF = {'chain_smith': [('head', lambda x, y, z: y > 1.765)], 'greta': [('head', lambda x, y, z: y > 1.5)]}
def _skirt(m, f): return dict(name=('skirt' if f else 'train') + ('L' if m > 0 else 'R'), bone='hips', root=(m * 0.14, 0.965, 0.075 if f else -0.105), tip=(m * 0.225, 0.47, 0.115 if f else -0.13), n=2, box=((0.0, 0.4) if m > 0 else (-0.4, 0.0), (0.43, 0.955), (0.0, 0.3) if f else (-0.3, 0.0)), col=anyc, hard=0.10, pick=lambda x, y, z: np.abs(x) > (0.07 if f else 0.035) + (0.95 - y) * 0.2)
SPEC['greta'] = [_skirt(-1, 1), _skirt(1, 1), _skirt(-1, 0), _skirt(1, 0), dict(name='braid', bone='head', root=(-0.098, 1.445, 0.075), tip=(-0.09, 1.09, 0.13), n=2, box=((-0.2, -0.055), (1.05, 1.47), (0.02, 0.3)), col=lambda r, g, b: (r > 95) & (abs(r - g) < 26) & (abs(g - b) < 34), hard=0.06)]
NC = {5120: ('b', 1), 5121: ('B', 1), 5122: ('h', 2), 5123: ('H', 2), 5125: ('I', 4), 5126: ('f', 4)}; NT = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def read(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; return json.loads(b[20:20 + n]), bytearray(b[20 + n + 8:])
def acc(J, B, i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; t, s = NC[a['componentType']]; k = NT[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0) or s * k
    raw = np.frombuffer(bytes(B), np.uint8); idx = o + np.arange(a['count'])[:, None] * st + np.arange(s * k)[None, :]
    return raw[idx].copy().view(np.dtype(t).newbyteorder('<')).reshape(a['count'], k)
def key(n):   # the few bone names the specs use
    n = n.lower().replace('mixamorig', '').strip(':_'); return 'hips' if n in ('hips', 'pelvis') else 'head' if n == 'head' else n
def bake(cid, look=None):
    path = os.path.join(DIR, cid + '.glb'); J, B = read(path); sk = J['skins'][0]; nodes = J['nodes']
    if any(nodes[j].get('name', '').startswith('cloth_') for j in sk['joints']): print(cid, 'has cloth joints already: git show HEAD:' + path + ' first'); return
    P = J['meshes'][0]['primitives'][0]; A = P['attributes']; pos = acc(J, B, A['POSITION']).astype(np.float64); uv = acc(J, B, A['TEXCOORD_0']).astype(np.float64); ua = J['accessors'][A['TEXCOORD_0']]
    if ua.get('normalized'): uv /= {5121: 255., 5123: 65535.}[ua['componentType']]
    jn = acc(J, B, A['JOINTS_0']).astype(int); wt = acc(J, B, A['WEIGHTS_0']).astype(np.float64); wt /= np.maximum(wt.sum(1, keepdims=True), 1e-9); idx = acc(J, B, P['indices']).ravel()
    im = J['images'][0]; v = J['bufferViews'][im['bufferView']]; tex = np.asarray(Image.open(io.BytesIO(bytes(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]))).convert('RGB').resize((1024, 1024))).astype(np.float64)
    c = tex[np.clip((uv[:, 1] * 1024).astype(int), 0, 1023), np.clip((uv[:, 0] * 1024).astype(int), 0, 1023)]; r, g, b = c.T
    ibm = acc(J, B, sk['inverseBindMatrices']).reshape(-1, 4, 4); world = [np.linalg.inv(m.T) for m in ibm]; jk = {key(nodes[j]['name']): i for i, j in enumerate(sk['joints'])}
    # vertices at the same place are one (seams of the picture)
    q = np.round(pos * 2000).astype(np.int64); _, weld = np.unique(q, axis=0, return_inverse=True); weld = weld.ravel(); nw = weld.max() + 1
    e = np.concatenate([idx.reshape(-1, 3)[:, [0, 1]], idx.reshape(-1, 3)[:, [1, 2]], idx.reshape(-1, 3)[:, [2, 0]]]); e = np.unique(np.sort(weld[e], axis=1), axis=0); e = e[e[:, 0] != e[:, 1]]
    W = np.zeros((len(pos), len(sk['joints']) + sum(s['n'] for s in SPEC[cid]))); np.add.at(W, (np.arange(len(pos))[:, None].repeat(4, 1), jn), wt); nj = len(sk['joints']); newJ = []; mark = np.zeros(len(pos))
    for b_, pick in STIFF.get(cid, []): m_ = pick(pos[:, 0], pos[:, 1], pos[:, 2]); W[m_] = 0; W[m_, jk[b_]] = 1; print(cid, 'stiff', b_, int(m_.sum()))
    for s in SPEC[cid]:
        (x0, x1), (y0, y1), (z0, z1) = s['box']; sel = (pos[:, 0] > x0) & (pos[:, 0] < x1) & (pos[:, 1] > y0) & (pos[:, 1] < y1) & (pos[:, 2] > z0) & (pos[:, 2] < z1) & s['col'](r, g, b)
        if 'pick' in s: sel = sel & s['pick'](pos[:, 0], pos[:, 1], pos[:, 2])
        root, tip = np.array(s['root']), np.array(s['tip']); d = tip - root; t = ((pos - root) @ d) / (d @ d); h = s['hard']; f = np.where(sel, np.clip((t - h * 0.3) / (h * 1.7), 0, 1), 0.0); f = f * f * (3 - 2 * f)
        wf = np.zeros(nw); cn = np.zeros(nw); np.add.at(wf, weld, f); np.add.at(cn, weld, 1); wf /= cn
        for _ in range(3):   # a hole of another colour inside the strand joins it, a lone vertex of the strand's colour outside leaves it; the border becomes soft
            nb = np.zeros(nw); nn = np.zeros(nw); np.add.at(nb, e[:, 0], wf[e[:, 1]]); np.add.at(nb, e[:, 1], wf[e[:, 0]]); np.add.at(nn, e[:, 0], 1); np.add.at(nn, e[:, 1], 1); wf = wf * 0.5 + 0.5 * nb / np.maximum(nn, 1)
        f = wf[weld]; f = np.clip((f - 0.12) / 0.7, 0, 1); f = np.where((pos[:, 1] < y1 + 0.02), f, 0); mark = np.maximum(mark, f)
        W[:, :] *= (1 - f)[:, None]; u = np.clip(t, 0, 1) * s['n'] - 0.5; i0 = np.clip(np.floor(u), 0, s['n'] - 1).astype(int); i1 = np.minimum(i0 + 1, s['n'] - 1); k = np.clip(u - i0, 0, 1)
        W[np.arange(len(pos)), nj + len(newJ) + i0] += f * (1 - k); W[np.arange(len(pos)), nj + len(newJ) + i1] += f * k
        pj = jk[s['bone']]; prev = world[pj]; pnode = sk['joints'][pj]
        for i in range(s['n']):
            M = np.eye(4); M[:3, 3] = root + d * i / s['n']; L = np.linalg.inv(prev) @ M; sc = np.linalg.norm(L[:3, :3], axis=0); R = L[:3, :3] / sc; w4 = np.sqrt(max(0, 1 + np.trace(R))) / 2
            if w4 > 1e-3: quat = [(R[2, 1] - R[1, 2]) / (4 * w4), (R[0, 2] - R[2, 0]) / (4 * w4), (R[1, 0] - R[0, 1]) / (4 * w4), w4]
            else: ev, evec = np.linalg.eigh((R + R.T) / 2); ax = evec[:, np.argmax(ev)]; quat = [*ax, 0.0]
            node = dict(name=f"cloth_{s['name']}_{i}", translation=[float(x) for x in L[:3, 3]], rotation=[float(x) for x in quat], scale=[float(x) for x in sc])
            if i == s['n'] - 1: node['extras'] = dict(tip=[float(x) for x in d / s['n']])
            nodes.append(node); ni = len(nodes) - 1; nodes[pnode].setdefault('children', []).append(ni); newJ.append((ni, np.linalg.inv(M))); pnode = ni; prev = M
        print(cid, s['name'], 'vertices', int((f > 0.05).sum()), 'full', int((f > 0.95).sum()))
    if look:
        S = 700; o = Image.new('RGB', (S * 2, S), (30, 34, 46)); px = o.load()
        for i in np.argsort(pos[:, 2])[::-1]:
            for (a, off, ok) in ((-pos[i, 0], 0, True),):
                x, y = int(S / 2 - a * 700) , int((1.85 - pos[i, 1]) * 520)
                if 0 <= x < S and 0 <= y < S: col = tuple(int(q) for q in c[i]) if mark[i] < 0.05 else (40, 255, int(255 * mark[i])); [px.__setitem__((min(S - 1, x + dx), min(S - 1, y + dy)), col) for dx in (0, 1, 2) for dy in (0, 1, 2)]
        for i in np.argsort(pos[:, 0]):
            x, y = int(S * 1.5 + pos[i, 2] * 700), int((1.85 - pos[i, 1]) * 520)
            if S <= x < 2 * S and 0 <= y < S: col = tuple(int(q) for q in c[i]) if mark[i] < 0.05 else (40, 255, int(255 * mark[i])); [px.__setitem__((min(2 * S - 1, x + dx), min(S - 1, y + dy)), col) for dx in (0, 1, 2) for dy in (0, 1, 2)]
        o.save(look); return
    top = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, top, 1); w /= w.sum(1, keepdims=True); wi = np.round(w * 255).astype(int); wi[:, 0] += 255 - wi.sum(1)
    def put(i, data):
        a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0) or 4; assert a['componentType'] == 5121
        for r_, row in enumerate(data.astype(np.uint8)): B[o + r_ * st:o + r_ * st + 4] = row.tobytes()
    put(A['JOINTS_0'], top); put(A['WEIGHTS_0'], wi)
    sk['joints'] += [n for n, _ in newJ]; allm = np.concatenate([ibm.reshape(-1, 16), np.array([m.T.reshape(16) for _, m in newJ])]).astype('<f4'); 
    while len(B) % 4: B.append(0)
    J['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=allm.nbytes)); B += allm.tobytes(); J['accessors'].append(dict(bufferView=len(J['bufferViews']) - 1, componentType=5126, count=len(allm), type='MAT4')); sk['inverseBindMatrices'] = len(J['accessors']) - 1; J['buffers'][0]['byteLength'] = len(B)
    js = json.dumps(J, separators=(',', ':'), ensure_ascii=False).encode(); js += b' ' * (-len(js) % 4); out = struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(B)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(B), 0x004E4942) + bytes(B)
    open(path, 'wb').write(out); print('wrote', path, len(out))
if __name__ == '__main__':
    av = sys.argv[1:]; look = None
    if '--look' in av: i = av.index('--look'); look = av[i + 1]; del av[i:i + 2]
    for cid in av or SPEC: bake(cid, look and look.replace('.png', f'_{cid}.png'))
