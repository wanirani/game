# alphafix.py: 턱 밑 · 귀 · 코의 외곽선 굵기를 고른다. 부풀린 겉면이 턱 밑 골을 뚫고 나와 검은 가시로 보이는 칸을 세면서 점마다의 굵기를 낮춘다 → src/common.npz (alpha0 = 처음 값)
import numpy as np, fast, face2 as F
p = F.B + 'src/common.npz'; c = dict(np.load(p)); T = c['T'][:1537].astype(int); n = F.n0; al = c.get('alpha0', c['alpha']).copy(); c['alpha0'] = al.copy(); TH, S, W, H = .0088, 760, 210, 290; FS = ['f00', 'f03', 'f08', 'f12', 'f17', 'f21']; M = c['mean'][:n]
VIEW = [(y, a) for y in (0, .35, -.35, .8, -.8) for a in (0, -.3)] + [(1.5, 0), (-1.5, 0), (3.14, 0), (3.14, -.3), (2.3, 0), (-2.3, 0), (2.7, -.4), (-2.7, -.4)]; surf = []
near = M[:, 1] > 1.49; TT = T[near[T].any(1)]
for f in FS:
    z = np.load(F.B + 'src/face_%s.npz' % f); P, N = z['P'][:n], z['N'][:n]
    for y, a in VIEW:
        cy, sy, ca, sa = np.cos(y), np.sin(y), np.cos(a), np.sin(a); R = np.array([[1, 0, 0], [0, ca, -sa], [0, sa, ca]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]); q = lambda X: ((X - [0, 1.655, 0]) @ R.T) * [S, -S, S] + [W / 2, H / 2, 0]
        A = q(P); i, _, d = fast.raster(A, TT, W, H, cull=False); surf.append((A, (N @ R.T) * [S * TH, -S * TH, S * TH], i >= 0, np.where(i >= 0, d, 0)))
sg = 1
def cost(al, tt):
    s = 0
    for A, D, on, d in surf:
        i, _, e = fast.raster(A + D * al[:n, None], tt[:, ::-1] if sg > 0 else tt, W, H); h = i >= 0; s += (h & on & (e > d + .3)).sum() * 3.0 - .22 * (h & ~on).sum()
    return s
if __name__ == '__main__':
    ear = (np.abs(M[:, 0]) > .066) & (M[:, 1] > 1.595) & (M[:, 1] < 1.70) & (M[:, 2] < .03); ear |= ((M[:, 2] < -.015) | (np.abs(M[:, 0]) > .05) & (M[:, 2] < .02) & (M[:, 1] < 1.575)) & (M[:, 1] < 1.60)      # 귀와 목 뒤의 테두리는 고르게 둔다
    k = np.nonzero((M[:, 1] > 1.51) & (al[:n] > 0) & ~ear)[0]; print(len(k), '점', '처음', cost(al, TT), '선 없음', cost(al * 0, TT))
    for r in range(2):
        for v in k:
            tt = TT[(TT == v).any(1)]; tt = TT[np.isin(TT, tt).any(1)]; b = [(cost(np.r_[al[:v], x, al[v + 1:]], tt), -x, x) for x in (al[v], 0, .25, .5, .75, 1)]; al[v] = min(b)[2]
        print('바퀴', r, cost(al, TT), flush=True)
    c['alpha'] = al; np.savez(p, **c)
