# head.py: 게임 머리의 도형. 낮은 머리 = male1591 의 목 위 (바탕 몸의 세 점에 묶여 있어 셰이프를 그대로 따른다)
import mh, mhpack, numpy as np
MEAN = mh.macro({'caucasian': .4, 'asian': .3, 'african': .3})
def proxy(name):
    m, a, _ = mhpack.pack(name); r = a['refs'].reshape(-1, 3).astype(int)
    return dict(meta=m, r=r, w=a['weights'].reshape(-1, 3).astype(float), o=a['offsets'].reshape(-1, 3).astype(float), F=a['faceVerts'].reshape(-1, 4).astype(int), uv=a['uvs'].reshape(-1, 2).astype(float), FU=a['faceUVs'].reshape(-1, 4).astype(int))
def fit(p, P):
    sc = np.array([abs(P[i, k] - P[j, k]) / d for k, (i, j, d) in enumerate(p['meta']['scale'])])
    return (P[p['r']] * p['w'][:, :, None]).sum(1) + p['o'] * sc
