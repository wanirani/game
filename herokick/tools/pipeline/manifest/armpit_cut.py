#!/usr/bin/env python3
"""armpit_cut.py — 옆구리에 붙은 소매를 겨드랑이까지 갈라 주는 로컬 손질 (0 크레딧).

    python3 armpit_cut.py <rigged.glb> <out.glb> [--top 1.345] [--bottom 1.19] [--fade 0.07]

3D 생성기가 넓은 소매를 몸통과 한 껍질로 붙여 놓으면(겨드랑이가 허리 가까이에 생김) 팔을 들 때 소매가 찢어진 날개처럼 늘어난다.
좌우마다: 소매와 몸통 사이의 오목한 골을 따라 (앞 위 → 아래 → 뒤 위) 길을 찾고, 그 길로 메시를 가르고, 두 쪽의 구멍을 얇은 판으로 막은 뒤,
가른 높이 아래에서 팔 쪽은 팔 뼈만, 몸통 쪽은 몸통 뼈만 따르게 무게를 고친다. 텍스처 · 위쪽 어깨 · 다른 곳은 그대로.
"""
import argparse, json, struct, heapq, collections
import numpy as np
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('src'); ap.add_argument('dst'); ap.add_argument('--top', type=float, default=1.345); ap.add_argument('--bottom', type=float, default=1.19)
ap.add_argument('--fade', type=float, default=.07); ap.add_argument('--xmin', type=float, default=.17); ap.add_argument('--xmax', type=float, default=.30); ap.add_argument('--debug', default=None)
A = ap.parse_args()
b = open(A.src, 'rb').read(); L = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + L]); base = 20 + L + 8
CT = {5126: np.float32, 5121: np.uint8, 5123: np.uint16, 5125: np.uint32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def acc(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; n = NC[a['type']]; dt = CT[a['componentType']]
    assert not v.get('byteStride') or v['byteStride'] == np.dtype(dt).itemsize * n
    return np.frombuffer(b, dt, a['count'] * n, base + v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n).copy()
pr = j['meshes'][0]['primitives'][0]; at = pr['attributes']; V = {k: acc(i) for k, i in at.items()}; F = acc(pr['indices']).reshape(-1, 3).astype(np.int64)
names = [j['nodes'][k]['name'] for k in j['skins'][0]['joints']]; ix = {n: i for i, n in enumerate(names)}
def dense():
    D = np.zeros((len(V['POSITION']), len(names)))
    for k in range(4): np.add.at(D, (np.arange(len(D)), V['JOINTS_0'][:, k]), V['WEIGHTS_0'][:, k])
    return D
def weld():
    _, w = np.unique(np.round(V['POSITION'] / 2e-5).astype(np.int64), axis=0, return_inverse=True); return w.ravel()
import io; from PIL import Image
_im = j['images'][0]; _v = j['bufferViews'][_im['bufferView']]; TEX = np.asarray(Image.open(io.BytesIO(b[base + _v.get('byteOffset', 0):][:_v['byteLength']])).convert('RGB'))
report = {}
for side, S in ((1, 'Left'), (-1, 'Right')):
    P = V['POSITION'].astype(np.float64); W = weld(); rep = np.zeros(W.max() + 1, int); rep[W] = np.arange(len(W)); Q = P[rep]; G = W[F]
    # 모서리 → 두 면, 오목한 정도
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); ar = np.linalg.norm(fn, axis=1); fn /= np.maximum(ar, 1e-12)[:, None]
    E = collections.defaultdict(list)
    for f, (a_, b_, c_) in enumerate(G):
        for u, v in ((a_, b_), (b_, c_), (c_, a_)): E[(min(u, v), max(u, v))].append(f)
    adj = collections.defaultdict(list)
    for (u, v), fs in E.items():
        if u == v: continue
        m = (Q[u] + Q[v]) / 2; x = m[0] * side
        if not (A.xmin < x < A.xmax and A.bottom < m[1] < A.top + .03): continue
        ln = np.linalg.norm(Q[u] - Q[v]); con = 0.
        if len(fs) == 2:
            f, g = fs; cg = Q[G[g]].mean(0); cosang = np.clip(fn[f] @ fn[g], -1, 1); concave = (cg - m) @ fn[f] > 0
            con = np.arccos(cosang) if concave else -np.arccos(cosang)
        cost = ln * np.exp(-1.6 * con) + 1e-6; adj[u].append((v, cost, con)); adj[v].append((u, cost, con))
    # 골의 양 끝: 위 높이에서 가장 오목한 모서리의 점 (앞 z>, 뒤 z<)
    def end(front):
        best = None; zmid = np.median(Q[[u for u in adj if abs(Q[u][1] - 1.28) < .06]][:, 2])
        for u, l in adj.items():
            if abs(Q[u][1] - A.top) > .02 or (Q[u][2] > zmid) != front: continue
            s = sorted((c for _, _, c in l), reverse=True)[:2]
            if len(s) < 2: continue
            sc = sum(s) - abs(Q[u][1] - A.top) * 20
            if best is None or sc > best[0]: best = (sc, u)
        return best[1], zmid
    a0, zmid = end(True); b0, _ = end(False)
    # 아래를 지나게: 앞 끝 → 바닥 골 → 뒤 끝. 위로 돌아가지 못하게 두 끝보다 위 모서리는 막는다
    def dij(s, t):
        dist = {s: 0}; prev = {}; h = [(0, s)]
        while h:
            d, u = heapq.heappop(h)
            if u == t: break
            if d > dist[u]: continue
            for v, c, _ in adj[u]:
                if Q[v][1] > A.top + .022: continue
                nd = d + c
                if nd < dist.get(v, 1e9): dist[v] = nd; prev[v] = u; heapq.heappush(h, (nd, v))
        p = [t]
        while p[-1] != s: p.append(prev[p[-1]])
        return p[::-1]
    path = dij(a0, b0); pq = Q[path]
    report[S] = dict(n=len(path), front=[round(float(v), 3) for v in Q[a0]], back=[round(float(v), 3) for v in Q[b0]], low=round(float(pq[:, 1].min()), 3), xr=[round(float(v), 3) for v in (pq[:, 0].min(), pq[:, 0].max())])
    cut = {(min(u, v), max(u, v)) for u, v in zip(path, path[1:])}
    # 가른 높이 아래만 남긴 면들의 연결 덩이 → 팔 / 몸통
    ymax = np.maximum.reduce([Q[G[:, k]][:, 1] for k in range(3)]); par = np.arange(len(F))
    def find(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    ptop = {}
    inner = set(path[1:-1])
    # 면이 남는 조건: 앞 · 뒤 끝의 높이보다 아래에 무게중심이 있음
    cy = Q[G].mean(1)[:, 1]; keep = (cy < min(Q[a0][1], Q[b0][1]) + .004)
    for e, fs in E.items():
        if e in cut: continue
        k = [f for f in fs if keep[f]]
        for f in k[1:]: par[find(f)] = find(k[0])
    lab = np.array([find(f) if keep[f] else -1 for f in range(len(F))])
    cx = Q[G].mean(1); hand = np.argmax(np.where(keep, cx[:, 0] * side, -9)); body = np.argmin(np.where(keep & (cy > 1.0) & (cy < 1.15), np.abs(cx[:, 0]), 9))
    armL, bodL = lab[hand], lab[body]; report[S]['split'] = bool(armL != bodL)
    if armL == bodL:
        print(S, 'NOT separated', report[S]); 
        if A.debug: np.save(A.debug + S + '.npy', pq)
        raise SystemExit(1)
    # 길 안쪽 점을 둘로: 팔 쪽 면은 새 점. 길 끝 가까이의 keep 밖 면은 팔/몸통 가운데 이웃 다수로
    side_of = {f: ('arm' if lab[f] == armL else 'body' if lab[f] == bodL else None) for f in range(len(F))}
    vf = collections.defaultdict(list)
    for f in range(len(F)):
        for k in range(3): vf[G[f][k]].append(f)
    for v in inner:                       # 점 둘레의 면을 길 모서리로 나눈 부채꼴마다 한쪽으로
        fs = vf[v]; cl = {f: f for f in fs}
        def fd(i):
            while cl[i] != i: i = cl[i]
            return i
        for f in fs:
            for g in fs:
                if f < g:
                    sh = [u for u in set(G[f]) & set(G[g]) if u != v]
                    if any((min(u, v), max(u, v)) not in cut for u in sh): cl[fd(f)] = fd(g)
        grp = collections.defaultdict(list)
        for f in fs: grp[fd(f)].append(f)
        for g in grp.values():
            c = collections.Counter(side_of[f] for f in g if side_of[f]); s = c.most_common(1)[0][0] if c else 'body'
            for f in g:
                if side_of[f] is None: side_of[f] = s
    n0 = len(P); newidx = {}; add = []
    F2 = F.copy()
    for v in inner:
        for f in vf[v]:
            if side_of[f] == 'arm':
                for k in range(3):
                    if G[f][k] == v:
                        o = F[f][k]
                        # 몸통 쪽 면도 쓰는 실제 점이면 복제
                        if o not in newidx: newidx[o] = n0 + len(add); add.append(o)
                        F2[f][k] = newidx[o]
    for k in V: V[k] = np.concatenate([V[k], V[k][add]])
    # 두 판 (몸통 쪽 · 팔 쪽). 앞 줄 · 뒤 줄을 높이로 엮는 띠
    lowi = int(np.argmin(np.abs(pq[:, 2] - zmid) + 5 * (pq[:, 1] - pq[:, 1].min())));  poly = list(range(len(path)))
    def ear(pts2):
        idx = list(range(len(pts2))); area = sum(pts2[i][0] * pts2[(i + 1) % len(pts2)][1] - pts2[(i + 1) % len(pts2)][0] * pts2[i][1] for i in idx); s = 1 if area > 0 else -1; T = []; guard = 0
        cr = lambda o, a, c: (a[0] - o[0]) * (c[1] - o[1]) - (a[1] - o[1]) * (c[0] - o[0])
        while len(idx) > 3 and guard < 9999:
            guard += 1; best = None
            for i in range(len(idx)):
                a, c, d = idx[i - 1], idx[i], idx[(i + 1) % len(idx)]; A_, B_, C_ = pts2[a], pts2[c], pts2[d]; ar_ = cr(A_, B_, C_) * s
                if ar_ <= 1e-10: continue
                if any(cr(A_, B_, pts2[k]) * s > 0 and cr(B_, C_, pts2[k]) * s > 0 and cr(C_, A_, pts2[k]) * s > 0 for k in idx if k not in (a, c, d)): continue
                q = max(np.hypot(*np.subtract(A_, C_)), 1e-6)
                if best is None or q < best[0]: best = (q, i)
            if best is None: idx.pop(int(np.argmin([abs(cr(pts2[idx[i - 1]], pts2[idx[i]], pts2[idx[(i + 1) % len(idx)]])) for i in range(len(idx))]))); continue
            i = best[1]; T.append((idx[i - 1], idx[i], idx[(i + 1) % len(idx)])); idx.pop(i)
        if len(idx) == 3: T.append(tuple(idx))
        return T
    T = ear([(q[2], q[1]) for q in pq]); report[S]['cap'] = len(T)
    # 판의 색: 골 안쪽은 구운 그늘이라 어둡다 → 둘레 옆구리 점들의 가운데 밝기인 점 하나의 uv (한 색)
    c = np.where((np.abs(P[:, 0]) * 1 > .15) & (P[:, 0] * side > 0) & (P[:, 0] * side < .25) & (P[:, 1] > 1.08) & (P[:, 1] < 1.24) & (np.abs(P[:, 2] - zmid) < .16))[0]
    hh, ww, _ = TEX.shape; uvp = V['TEXCOORD_0'][c]; lum = TEX[np.clip((uvp[:, 1] % 1 * hh).astype(int), 0, hh - 1), np.clip((uvp[:, 0] % 1 * ww).astype(int), 0, ww - 1)].astype(float) @ [.3, .59, .11]
    ref = c[np.argsort(lum)[int(len(c) * .6)]]; uvc = V['TEXCOORD_0'][ref].copy(); Fnew = []
    D = dense(); caps = {}
    # 판의 색을 쪽마다 따로: 그쪽 면의 점 가운데 길에서 3~12 cm 인 것들의 가운데 색에 가장 가까운 점의 uv
    def refuv(which):
        vs = np.unique(np.concatenate([F2[f] for f in range(len(F)) if side_of.get(f) == which])); vs = vs[vs < n0]
        dd = np.min(np.linalg.norm(P[vs][:, None] - pq[None], axis=2), axis=1); vs = vs[(dd > (.07 if which == 'arm' else .03)) & (dd < (.20 if which == 'arm' else .12))]
        uv = V['TEXCOORD_0'][vs]; col = TEX[np.clip((uv[:, 1] % 1 * hh).astype(int), 0, hh - 1), np.clip((uv[:, 0] % 1 * ww).astype(int), 0, ww - 1)].astype(float); md = np.median(col, 0)
        ch = col / np.maximum(col.sum(1, keepdims=True), 1); near_ = np.argsort(np.abs(ch - np.median(ch, 0)).sum(1))[:max(3, len(col) // 2)]; lm = col[near_].sum(1); k = int(near_[np.argsort(lm)[int(len(lm) * .8)]]); report[S]['cap_' + which] = [int(x) for x in col[k]]; return V['TEXCOORD_0'][vs[k]].copy()
    UV = {w: refuv(w) for w in ('body', 'arm')}
    for who, sgn in (('body', 1), ('arm', -1)):
        n1 = len(V['POSITION'])
        for k in V: V[k] = np.concatenate([V[k], V[k][rep[path]]])
        V['TEXCOORD_0'][n1:] = UV[who]; V['NORMAL'][n1:] = [side * sgn * .6, 0, .8]      # 가장자리 빛은 (1-|N·V|)^3 이라 옆면 법선이면 판이 하얗게 뜬다 → 앞으로 기울인 한 방향
        if 'TANGENT' in V: V['TANGENT'][n1:] = [0, 0, 1, 1]
        caps[who] = (n1, n1 + len(path))
        for a_, b_, c_ in T:
            nx = np.cross(pq[b_] - pq[a_], pq[c_] - pq[a_])[0]
            tri = (a_, b_, c_) if nx * side * sgn > 0 else (a_, c_, b_); Fnew.append([n1 + t for t in tri])
    F = np.concatenate([F2, np.array(Fnew, int)])
    # ---- 무게
    D = dense(); P = V['POSITION']; ya = (Q[a0][1] + Q[b0][1]) / 2; n = len(P); isarm = np.zeros(n, bool); isbody = np.zeros(n, bool)
    for f in range(len(F2)):
        if side_of.get(f) == 'arm': isarm[F2[f]] = True
        elif side_of.get(f) == 'body': isbody[F2[f]] = True
    isarm[caps['arm'][0]:caps['arm'][1]] = True; isbody[caps['body'][0]:caps['body'][1]] = True
    ends = np.zeros(n, bool); wl = weld()
    for e in (a0, b0): ends |= np.linalg.norm(P - Q[e], axis=1) < 1e-4
    both = (isarm & isbody) | ends
    armj = [ix[S + 'Arm'], ix[S + 'ForeArm'], ix[S + 'Hand']]; bodj = [ix[k] for k in ('Hips', 'Spine', 'Spine01', 'Spine02')]; shj = ix[S + 'Shoulder']
    t = np.clip((ya - P[:, 1]) / A.fade, 0, 1); t = t * t * (3 - 2 * t)
    near = P[:, 0] * side > .06
    out = D.copy()
    m = isarm & ~both & near; mv = D[m][:, bodj + [shj]].sum(1) * t[m]; out[np.ix_(m, bodj + [shj])] *= (1 - t[m])[:, None]; out[m, ix[S + 'Arm']] += mv
    m = isbody & ~both & near; mv = D[m][:, armj + [shj]].sum(1) * t[m]; out[np.ix_(m, armj + [shj])] *= (1 - t[m])[:, None]
    bs = D[m][:, bodj]; tot = bs.sum(1, keepdims=True); fr = np.where(tot > 1e-4, bs / np.maximum(tot, 1e-6), np.eye(4)[1]); out[np.ix_(m, bodj)] += fr * mv[:, None]
    # 같은 자리 · 같은 쪽 점은 같은 무게 (이음매 벌어짐 막기)
    key = wl * 4 + isarm * 1 + isbody * 2; _, inv = np.unique(key, return_inverse=True); inv = inv.ravel(); s_ = np.zeros((inv.max() + 1, out.shape[1])); np.add.at(s_, inv, out); out2 = s_[inv] / np.bincount(inv)[inv][:, None]
    region = (isarm | isbody) & near & (P[:, 1] > .95); out[region] = out2[region]
    o = np.argsort(-out, 1)[:, :4]; w = np.take_along_axis(out, o, 1); w /= w.sum(1, keepdims=True); ch = np.abs(out - D).sum(1) > 1e-5
    V['JOINTS_0'][ch] = o[ch].astype(V['JOINTS_0'].dtype); V['WEIGHTS_0'][ch] = w[ch].astype(np.float32); report[S]['weights'] = int(ch.sum()); report[S]['newVerts'] = n - n0
# ---- 다시 쓰기
binc = bytearray(); newviews = {}
for bi, v in enumerate(j['bufferViews']):
    who = [k for k, i in at.items() if j['accessors'][i]['bufferView'] == bi]; isidx = j['accessors'][pr['indices']]['bufferView'] == bi
    if who: 
        assert len(who) == 1; k = who[0]; raw = V[k].tobytes(); a = j['accessors'][at[k]]; a['count'] = len(V[k]); a['byteOffset'] = 0
        if k == 'POSITION': a['min'] = [float(x) for x in V[k].min(0)]; a['max'] = [float(x) for x in V[k].max(0)]
    elif isidx:
        a = j['accessors'][pr['indices']]; assert V['POSITION'].shape[0] < 65535; a['count'] = F.size; a['byteOffset'] = 0; a.pop('min', None); a.pop('max', None); raw = F.astype(CT[a['componentType']]).tobytes()
    else: raw = b[base + v.get('byteOffset', 0):][:v['byteLength']]
    while len(binc) % 4: binc.append(0)
    v['byteOffset'] = len(binc); v['byteLength'] = len(raw); binc += raw
while len(binc) % 4: binc.append(0)
j['buffers'][0]['byteLength'] = len(binc); js = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); js += b' ' * (-len(js) % 4)
open(A.dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(binc)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(binc), 0x004E4942) + binc)
print(json.dumps(report, ensure_ascii=False), 'tris', len(F), 'verts', len(V['POSITION']))
