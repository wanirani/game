# base2.py: 머리 조각 + 목의 띠 + 다문 입 + 눈알 → tmp/base.npz (블렌더 파이썬으로 돌린다: BVH)
import sys
import bpy, numpy as np, math, mh, head
from base import *
from mathutils.bvhtree import BVHTree
from mathutils import Vector
z = np.load('../tmp/chart.npz'); uv, d, b, pid, T = z['uv'], z['d'], z['b'], z['pid'], z['T'].tolist()
near = (P0[mh.FV][:, :, 1].min(1) > top - 4.2) & (mh.FV.max(1) < mh.NB) & (np.abs(P0[mh.FV][:, :, 0]).max(1) < 1.9)
DA = tri(mh.FV[near]); GP = game(P0, P0)
nd = len(D); DD = np.concatenate([D, DA])                                # 앞의 nd = 머리 조각(uv 있음), 뒤 = 목까지 모두
bvh = BVHTree.FromPolygons([tuple(x) for x in GP], [tuple(int(k) for k in t) for t in DA])
def close(X):
    f, bb, Y = [], [], []
    for x in X:
        loc, n, i, dist = bvh.find_nearest(Vector(x)); t = GP[DA[i]]; e1, e2, q = t[1] - t[0], t[2] - t[0], np.array(loc) - t[0]
        a11, a12, a22, r1, r2 = e1 @ e1, e1 @ e2, e2 @ e2, e1 @ q, e2 @ q; dt = a11 * a22 - a12 * a12; v = (a22 * r1 - a12 * r2) / dt; w = (a11 * r2 - a12 * r1) / dt
        c = np.clip([1 - v - w, v, w], 0, None); f.append(nd + i); bb.append(c / c.sum()); Y.append(np.array(loc))
    return np.array(f), np.array(bb), np.array(Y)
pos = lambda dd, bb, P=GP: (P[DD[dd]] * bb[:, :, None]).sum(1)
X = pos(d, b)
from collections import Counter
ec = Counter(); de = {}
for t in T:
    for a, c in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])): ec[(min(a, c), max(a, c))] += 1; de[(min(a, c), max(a, c))] = (a, c)
B = [e for e, n in ec.items() if n == 1]
# 솔기(같은 자리)를 뺀 바깥 고리 = 턱 밑과 목덜미
pe = Counter((min(pid[a], pid[c]), max(pid[a], pid[c])) for a, c in B)
rest = [e for e in B if pe[(min(pid[e[0]], pid[e[1]]), max(pid[e[0]], pid[e[1]]))] == 1]
nb = {}
for a, c in rest: nb.setdefault(pid[a], []).append(pid[c]); nb.setdefault(pid[c], []).append(pid[a])
rep = {}
for i, q in enumerate(pid): rep.setdefault(q, i)
def walk(s):
    L = [s]
    while True:
        n = [x for x in nb[L[-1]] if x not in L]
        if not n: return L
        L.append(n[0])
seen = set(); loops = []
for s in nb:
    if s in seen: continue
    L = walk(s); seen |= set(L); loops.append(L)
loops.sort(key=len, reverse=True)
info = [(len(L), X[[rep[q] for q in L]].mean(0).round(3)) for L in loops]; print('고리', info)
neck = [L for L in loops if X[[rep[q] for q in L]][:, 1].mean() < 1.57][0]; mouth = [L for L in loops if abs(X[[rep[q] for q in L]][:, 0].mean()) < .005 and X[[rep[q] for q in L]][:, 2].mean() > .09][0]
# ── 목의 띠
N = [rep[q] for q in neck]; A = X[N]; ang = np.arctan2(A[:, 0], A[:, 2] - NZ); print('목 고리', len(N), '각', np.degrees(ang).round(0).astype(int).tolist())
if ((np.diff(np.unwrap(ang)) > 0).sum() < len(N) / 2): N = N[::-1]; A = X[N]; ang = np.arctan2(A[:, 0], A[:, 2] - NZ)
k0 = int(np.argmin(np.abs(np.abs(ang) - math.pi))); N = N[k0:] + N[:k0]; A = X[N]; n = len(N)                       # 뒤의 가운데에서 시작
seg = np.linalg.norm(np.diff(np.vstack([A, A[:1]]), axis=0), axis=1); fr = np.concatenate([[0], np.cumsum(seg)]) / seg.sum()
a0 = np.unwrap(np.concatenate([np.arctan2(A[:, 0], A[:, 2] - NZ), [0]])[:n]); a1 = a0[0] + 2 * math.pi
tgt = np.linspace(0, 1, n + 1)[:n]; th = np.interp(tgt, np.linspace(0, 1, n + 1), np.concatenate([a0, [a1]])); th = np.maximum.accumulate(th)
th = .5 * th + .5 * (a0[0] + fr[:n] * 2 * math.pi)
ring = lambda y, k=1.0: np.stack([RX * k * np.sin(th), np.full(n, y), NZ + RZ * k * np.cos(th)], 1)
yb = 1.512 + .012 * (1 - np.cos(th)) / 2                                          # 옷깃은 뒤가 높다
R1 = ring(1.5); R1[:, 1] = yb
rows = [A]; bind = []
for k in (1, 2):
    M = A + (R1 - A) * k / 3; M[:, 1] = A[:, 1] + (R1[:, 1] - A[:, 1]) * (k / 3)
    f, bb, Y = close(M); bind.append((f, bb)); rows.append(Y)
f1, b1, Y1 = close(R1); bind.append((f1, b1)); f2, b2, Y2 = close(ring(1.462)); bind.append((f2, b2)); rows += [R1, ring(1.458, .97)]
nv0 = len(uv); W = warp(uv); PX = [W]; add_d, add_b, add_pid, kind = [], [], [], [np.zeros(nv0, int)]
vfrac = [0, .27, .54, .78, 1]; col = np.concatenate([fr[:n], [1]]); idx = []
for r in range(5):
    row = []
    for c in range(n + 1):
        i = c % n; row.append(nv0 + len(add_d))
        if r == 0: add_d.append(d[N[i]]); add_b.append(b[N[i]]); add_pid.append(pid[N[i]])
        else: add_d.append(bind[r - 1][0][i]); add_b.append(bind[r - 1][1][i]); add_pid.append(100000 + r * 1000 + i)
    PX.append(np.stack([3 + col * (SZ - 6), np.full(n + 1, STRIP[0] + 2 + vfrac[r] * (STRIP[1] - STRIP[0] - 5))], 1)); idx.append(row); kind.append(np.full(n + 1, r + 1))
def out(t, XX):                                                                    # 바깥을 보게
    u, v, w = XX[t]; m = np.cross(v - u, w - u); ce = (u + v + w) / 3 - np.array([0, 1.5, NZ]); ce[1] = 0; return t if m @ ce > 0 else [t[0], t[2], t[1]]
XX = np.vstack([X] + [np.vstack([r, r[:1]]) for r in rows])
for r in range(4):
    for c in range(n):
        a, bb_, c_, d_ = idx[r][c], idx[r][c + 1], idx[r + 1][c + 1], idx[r + 1][c]
        q = [[a, bb_, c_], [a, c_, d_]] if np.linalg.norm(XX[a] - XX[c_]) <= np.linalg.norm(XX[bb_] - XX[d_]) else [[a, bb_, d_], [bb_, c_, d_]]
        T += [out(t, XX) if r > 0 else t for t in q]
# 첫 줄의 방향은 이웃한 머리 조각의 세모를 따른다
nt = len(T) - 8 * n
for t in range(nt, nt + 2 * n):
    f = T[t]; u, v, w = XX[f]; m = np.cross(v - u, w - u); 
    if m @ (((u + v + w) / 3) - np.array([0, 1.60, .0])) < 0: T[t] = [f[0], f[2], f[1]]
# ── 다문 입: 윗입술의 안쪽 줄과 아랫입술의 안쪽 줄을 잇는다
M = [rep[q] for q in mouth]; mx = X[M][:, 0]; i0, i1 = int(mx.argmin()), int(mx.argmax()); L = M[i0:] + M[:i0]; j = L.index(M[i1]); c1, c2 = L[:j + 1], [L[0]] + L[:j - 1:-1]
c2 = [L[0]] + list(reversed(L[j:]))
u1, u2 = c1, c2; i = j = 0; mt = []
while i < len(u1) - 1 or j < len(u2) - 1:
    if j == len(u2) - 1 or (i < len(u1) - 1 and X[u1[i + 1]][0] <= X[u2[j + 1]][0]): mt.append([u1[i], u1[i + 1], u2[j]]); i += 1
    else: mt.append([u1[i], u2[j + 1], u2[j]]); j += 1
mt = [t for t in mt if len(set(t)) == 3]
for t in mt:
    u, v, w = X[t]; m = np.cross(v - u, w - u); T.append(t if m[2] >= 0 else [t[0], t[2], t[1]])
print('입', len(M), '세모', len(mt))
d2 = np.concatenate([d, add_d]); bb2 = np.concatenate([b, add_b]); pid2 = np.concatenate([pid, add_pid]); px = np.concatenate(PX); kind = np.concatenate(kind)
# ── 칸의 점마다 촘촘한 머리의 자리: 머리 조각은 uv 그대로, 목의 띠는 낮은 도형을 거쳐 가장 가까운 자리
DW = warp(DU); idm, bm = raster(DW, SZ, SZ); idm[STRIP[0]:] = -1; ins = idm >= 0
LT = np.array(T); strip = [i for i in range(len(T)) if (kind[LT[i]] > 0).all()]; im2, bm2 = raster(px[LT[strip]], SZ, SZ); sel = im2 >= 0
GY2 = np.vstack([X] + [np.vstack([r, r[:1]]) for r in rows]); pt = (GY2[LT[strip][im2[sel]]] * bm2[sel][:, :, None]).sum(1); ff, fb, _ = close(pt)
idm[sel] = ff; bm[sel] = fb; ins |= sel
print('칸이 찬 몫 %.2f' % ins.mean()); idm, bm = grow(idm, bm, 8)
np.savez('../tmp/base.npz', d=d2, b=bb2, pid=pid2, px=px, T=LT, kind=kind, DD=DD, idm=idm, bm=bm, ins=ins, nd=nd)
print('세모 모두', len(T), '점', len(d2))
