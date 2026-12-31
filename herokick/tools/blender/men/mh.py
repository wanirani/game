# mh.py: 바탕 몸 + 셰이프 → 꼭짓점 (단위 dm, y 위, z 앞). 바탕 = base.pack, 셰이프 = targets.npz (둘 다 CC0)
import io, zipfile
import numpy as np, mhpack
_m, B, _h = mhpack.pack('base.pack')
Z = zipfile.ZipFile('../base/targets.npz')
NAMES = sorted(n[8:-10] for n in Z.namelist() if n.endswith('.index.npy'))
POS = B['positions'].reshape(-1, 3).astype(np.float64)
FV = B['faceVerts'].reshape(-1, 4).astype(np.int64); FU = B['faceUVs'].reshape(-1, 4).astype(np.int64); UV = B['uvs'].reshape(-1, 2).astype(np.float64)
NB = 13380
JOINTS = _m['joints']
_c = {}
def target(name):
    if name not in _c:
        i = np.load(io.BytesIO(Z.read('targets/%s.index.npy' % name)), allow_pickle=False); v = np.load(io.BytesIO(Z.read('targets/%s.vector.npy' % name)), allow_pickle=False)
        _c[name] = (i.astype(np.int64), v.astype(np.float64) * 1e-3)
    return _c[name]
def add(P, name, w):
    if not w: return
    i, v = target(name); P[i] += v * w
def pair(P, stem, w, neg='decr', pos='incr'):
    """-1 … 1: 음수면 neg, 양수면 pos. 눈 · 볼 · 귀는 양쪽(l-, r-)에 함께"""
    n = stem + '-' + (pos if w > 0 else neg)
    if '/' in n and n.split('/')[1].startswith('*-'):
        a, b = n.split('/')
        for s in 'lr': add(P, a + '/' + s + b[1:], abs(w))
    else: add(P, n, abs(w))
def macro(race, muscle=.75, weight=.5, old=0.0, prop=.6):
    """race = {'african':, 'asian':, 'caucasian':} 합 1. old 0 … 1 (0 = 스물다섯, 1 = 아흔)"""
    P = POS.copy()
    ages = [('young', 1 - old), ('old', old)]
    for a, wa in ages:
        for r, wr in race.items(): add(P, 'macrodetails/%s-male-%s' % (r, a), wa * wr)
        mm = [('averagemuscle', 1 - (muscle - .5) * 2), ('maxmuscle', (muscle - .5) * 2)] if muscle >= .5 else [('minmuscle', 1 - muscle * 2), ('averagemuscle', muscle * 2)]
        ww = [('averageweight', 1 - (weight - .5) * 2), ('maxweight', (weight - .5) * 2)] if weight >= .5 else [('minweight', 1 - weight * 2), ('averageweight', weight * 2)]
        for m, a1 in mm:
            for w, a2 in ww:
                k = wa * a1 * a2
                add(P, 'macrodetails/universal-male-%s-%s-%s' % (a, m, w), k)
                add(P, 'macrodetails/proportions/male-%s-%s-%s-idealproportions' % (a, m, w), k * prop)
    return P
