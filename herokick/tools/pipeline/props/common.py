"""common.py — 소환물 GLB 를 만드는 공통 도우미. 게임 축(x 왼쪽 · y 위 · z 앞), m.
raw(이름) = Tripo 가 준 GLB(live 의 .work/inbox/stage4/props/<이름>.glb, git 에 없음)를 게임 축으로 돌리고 키운 수프.
part(...) = 수프 하나를 노드 하나로. save(...) = 여러 노드 + 그림 한 장 → 싸기(pack_static.py) → assets/props/<이름>.glb (바꿔치기)."""
import os, subprocess, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import rawglb, meshlib as ml, smesh
SRC = os.environ.get('HK_PROPS_SRC', '/home/user/game/herokick/tools/pipeline/.work/inbox/stage4/props')
TMP = os.environ.get('HK_PROPS_TMP', '/tmp/claude-0/s/784790624879/scratchpad/p1/props/work/build'); os.makedirs(TMP, exist_ok=True)
OUT = os.environ.get('HK_PROPS_OUT') or os.path.normpath(os.path.join(HERE, '../../../assets/props'))
AX = {'x+': lambda P: np.stack([-P[:, 2], P[:, 1], P[:, 0]], 1), 'x-': lambda P: np.stack([P[:, 2], P[:, 1], -P[:, 0]], 1), 'z+': lambda P: P.copy(), 'z-': lambda P: P * [-1, 1, -1]}

def raw(name, front, height=None, scale=None, tris=4500, keep=None, drop=None, floor=True):
    """front = 원본에서 앞이 보는 쪽. height(m) 로 키를 맞추거나 scale. tris 로 줄인 수프와 원래 그림"""
    g = rawglb.load(f'{SRC}/{name}.glb'); P = AX[front](g['P']); N = AX[front](g['N']) if g['N'] is not None else None; F = g['F']
    k = scale or height / (P[:, 1].max() - P[:, 1].min()); P = P * k
    if drop is not None: F = F[~drop(P[F].mean(1))]
    if floor: P[:, 1] -= P[F].reshape(-1, 3)[:, 1].min()
    if N is None:
        fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); N = np.zeros_like(P); np.add.at(N, F.ravel(), np.repeat(fn, 3, 0)); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    s = ml.simplify(P, g['UV'], F, min(1, tris / len(F)), keep, N); s['M'][:] = 'body'
    return s, g['im']

def part(name, s, pivot=(0, 0, 0), parent=None, mat=None):
    p = smesh.Part(name, pivot, parent)
    for i in range(len(s['P'])): p.tri(*s['P'][i], *[tuple(u) for u in s['U'][i]], mat=mat or s['M'][i], n=s['N'][i])
    return p

def facet(s, deg=30):
    """법선을 새로 셈한다 (각이 deg 도 안인 면끼리만 부드럽게)"""
    s = dict(s); s['N'] = smesh.corner_normals(s['P'], np.full(len(s['P']), float(deg))); return s

def tri_soup(P, U, mat='body', deg=30):
    P = np.asarray(P, float).reshape(-1, 3, 3); U = np.asarray(U, float).reshape(-1, 3, 2); ok = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1) > 1e-9
    return facet(ml.soup(P[ok], U[ok], np.zeros_like(P[ok]), [mat] * int(ok.sum())), deg)

def uvmap(s, x0, y0, w, h):
    """0..1 의 uv 를 큰 그림의 조각 (x0, y0, w, h)(0..1)으로 옮긴다"""
    s = dict(s); s['U'] = s['U'] * [w, h] + [x0, y0]; return s

def move(s, R=None, t=(0, 0, 0)):
    s = dict(s)
    if R is not None: s['P'] = s['P'] @ np.asarray(R).T; s['N'] = s['N'] @ np.asarray(R).T
    s['P'] = s['P'] + np.asarray(t, float); return s

def rot(ax, deg):
    a = np.radians(deg); c, q = np.cos(a), np.sin(a); return {'x': np.array([[1, 0, 0], [0, c, -q], [0, q, c]]), 'y': np.array([[c, 0, q], [0, 1, 0], [-q, 0, c]]), 'z': np.array([[c, -q, 0], [q, c, 0], [0, 0, 1]])}[ax]

def lathe(prof, seg, uvf, mat='body', deg=40, arc=(0, 360), ell=(1, 1)):
    """prof = [(r, y), ...] 아래에서 위로. uvf(t 0..1 둘레, k 0..1 높이 순번, i) → uv"""
    A = np.radians(np.linspace(arc[0], arc[1], seg + 1)); P, U = [], []; n = len(prof)
    pt = lambda i, j: (prof[i][0] * np.sin(A[j]) * ell[0], prof[i][1], prof[i][0] * np.cos(A[j]) * ell[1])
    for i in range(n - 1):
        for j in range(seg):
            a, b, c, d = pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j); ua, ub, uc, ud = uvf(j / seg, i, 0), uvf((j + 1) / seg, i, 0), uvf((j + 1) / seg, i, 1), uvf(j / seg, i, 1)
            P += [(a, b, c), (a, c, d)]; U += [(ua, ub, uc), (ua, uc, ud)]
    return tri_soup(P, U, mat, deg)

def save(name, parts, mats, image, tex=768, q=80):
    if isinstance(image, Image.Image): f = f'{TMP}/{name}_tex.png'; image.save(f); image = f
    raw_ = f'{TMP}/{name}_raw.glb'; n = smesh.write_glb(raw_, parts, mats, image); new = f'{OUT}/.{name}.new.glb'
    r = subprocess.run([sys.executable, '-I', f'{HERE}/pack_static.py', raw_, new, '--tex', str(tex), '--q', str(q), '--q16'], capture_output=True, text=True); print(r.stdout.strip()[:400], r.stderr.strip()[-400:])
    os.replace(new, f'{OUT}/{name}.glb'); print(name, 'tris', n)
BODY = {'body': {'tex': True, 'rough': .85}}
GLOW = {'glow': {'color': [1, .8, .3, 1], 'emissive': [1, .8, .3], 'rough': 1}}
