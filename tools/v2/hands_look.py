#!/usr/bin/env python3
"""HANDS: looks at the hands of a body without a browser: a small software renderer, the joints bent as src/v2/char3d/hands.js bends them.
  python3 tools/v2/hands_look.py out.png file.glb [--side Right|Left|both] [--size 300] [--states open,relaxed,loose,fist,grip] [--handle x,y,z,rx,ry,rz,r]   rows = states, columns = six sides (back, palm, thumb's side, little finger's side, from the fingers, half from above)
  --handle: a rod in the hand bone (cm and degrees, as GRIPS in game/cast.js), drawn with the state grip
"""
import io, json, os, re, struct, sys
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hands_bake as hb
def table():
    s = open(os.path.join(hb.HERE, 'src/v2/char3d/hands.js')).read(); s = s[s.index('export const HAND = {') + 20:]; s = s[:s.index('};') + 1]; return json.loads(re.sub(r',(\s*[}\]])', r'\1', re.sub(r'(\w+):', r'"\1":', re.sub(r'//.*', '', s))))
def rv(v, m=1):
    v = np.radians(np.array(v, float)) * np.array([1, m, m]); a = np.linalg.norm(v); K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]) / (a + 1e-12); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
def m4(R): M = np.eye(4); M[:3, :3] = R; return M
def posed(b, side, st):
    T = table(); m = 1 if side == 'Right' else -1; names = b.names; g = T['grip'] if st == 'grip' else None; i = {'open': 0, 'relaxed': 1, 'loose': 2, 'fist': 3}.get(st, 0); f1, f2, t = (g['F1'], g['F2'], g['T']) if g else (T['F1'][i], T['F2'][i], T['T'][i])
    W = {n: np.linalg.inv(b.ibm[names.index(side + n)]) for n in ('Hand', 'HandFingers1', 'HandFingers2', 'HandThumb')}; A = W['HandFingers1'] @ m4(rv([0, 0, f1], m)); B = A @ np.linalg.inv(W['HandFingers1']) @ W['HandFingers2'] @ m4(rv([0, 0, f2], m)); C = W['HandThumb'] @ m4(rv(t, m))
    J = [np.eye(4)] * len(names); J = np.array(J); J[names.index(side + 'HandFingers1')] = A @ np.linalg.inv(W['HandFingers1']); J[names.index(side + 'HandFingers2')] = B @ np.linalg.inv(W['HandFingers2']); J[names.index(side + 'HandThumb')] = C @ np.linalg.inv(W['HandThumb'])
    M = (J[b.j] * b.w[..., None, None]).sum(1); return (M[:, :3, :3] @ b.pos[..., None])[..., 0] + M[:, :3, 3], (M[:, :3, :3] @ b.nrm[..., None])[..., 0], W['Hand']
def draw(V, N, U, tri, tex, size, box=None, bg=(74, 78, 92), extra=None):
    """V in view space (x right, y up, z to the eye); extra = (V, N, colours, tri) without a picture"""
    q = V[np.unique(tri)]; lo, hi = (q.min(0), q.max(0)) if box is None else box; s = 0.9 * size / max(hi[0] - lo[0], hi[1] - lo[1]); c = (lo + hi) / 2; img = np.zeros((size, size, 3)) + np.array(bg); zb = np.full((size, size), -1e9); La, Lb = hb.unit(np.array([0.45, 0.65, 0.62])), hb.unit(np.array([-0.7, 0.1, 0.5]))
    for V_, N_, src, tri_ in [(V, N, None, tri)] + ([extra] if extra else []):
        X = (V_[:, 0] - c[0]) * s + size / 2; Y = size / 2 - (V_[:, 1] - c[1]) * s; Z = V_[:, 2]
        for t in tri_:
            x, y = X[t], Y[t]; x0, x1, y0, y1 = int(max(0, x.min())), int(min(size - 1, x.max() + 1)), int(max(0, y.min())), int(min(size - 1, y.max() + 1)); d = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
            if x1 < x0 or y1 < y0 or d <= -1e-9 * 0 and d >= 0: continue
            if (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0]) >= 0: continue   # (y goes down in the picture: a front face turns the other way) back faces are not drawn, as in the game
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5); a = ((y[1] - y[2]) * (gx - x[2]) + (x[2] - x[1]) * (gy - y[2])) / d; e = ((y[2] - y[0]) * (gx - x[2]) + (x[0] - x[2]) * (gy - y[2])) / d; g = 1 - a - e; z = a * Z[t[0]] + e * Z[t[1]] + g * Z[t[2]]; zz = zb[y0:y1 + 1, x0:x1 + 1]; m = (a >= -1e-6) & (e >= -1e-6) & (g >= -1e-6) & (z > zz)
            if not m.any(): continue
            n = a[..., None] * N_[t[0]] + e[..., None] * N_[t[1]] + g[..., None] * N_[t[2]]; n /= np.linalg.norm(n, axis=2, keepdims=True) + 1e-9; sh = 0.42 + 0.62 * np.clip(n @ La, 0, 1) + 0.16 * np.clip(n @ Lb, 0, 1)
            if src is None: uv = a[..., None] * U[t[0]] + e[..., None] * U[t[1]] + g[..., None] * U[t[2]]; h, w = tex.shape[:2]; col = tex[np.clip((uv[..., 1] * h).astype(int), 0, h - 1), np.clip((uv[..., 0] * w).astype(int), 0, w - 1)]
            else: col = np.ones(n.shape) * src
            zz[m] = z[m]; img[y0:y1 + 1, x0:x1 + 1][m] = np.clip(col * sh[..., None], 0, 255)[m]
    return Image.fromarray(img.astype(np.uint8))
def rod(h, prof=None):
    x, y, z, rx, ry, rz, r = h; a, c, e = np.radians([rx, ry, rz]); Rx = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]]); Ry = np.array([[np.cos(c), 0, np.sin(c)], [0, 1, 0], [-np.sin(c), 0, np.cos(c)]]); Rz = np.array([[np.cos(e), -np.sin(e), 0], [np.sin(e), np.cos(e), 0], [0, 0, 1]]); R = Ry @ Rx @ Rz; P = []; N = []; T = []
    prof = prof or [(-17.4, 3.0), (-13.4, 3.6), (-12.2, r * 1.0), (0, r * 1.05), (9.3, r), (9.6, 3.2), (12, 4.6), (13.4, 3.2), (19, 2.4)]
    for s, q in prof:
        for k in range(12): t = k / 12 * 2 * np.pi; n = R @ np.array([np.cos(t), 0, np.sin(t)]); P.append(R @ np.array([np.cos(t) * q, s, np.sin(t) * q]) + [x, y, z]); N.append(n)
    for i in range(len(prof) - 1):
        for k in range(12): a, c = i * 12 + k, i * 12 + (k + 1) % 12; T += [(a, c, a + 12), (c, c + 12, a + 12)]
    return np.array(P), np.array(N), np.array(T)
def view(name):
    ax = lambda x, y: np.stack([hb.unit(np.array(x, float)), hb.unit(np.cross(np.cross(x, y), x) if False else np.array(y, float)), hb.unit(np.cross(x, y).astype(float))])   # rows: right, up, to the eye - in the canonical axes
    return dict(back=ax([0, 0, -1], [0, 1, 0]), palm=ax([0, 0, 1], [0, 1, 0]), thumb=ax([1, 0, 0], [0, 1, 0]), little=ax([-1, 0, 0], [0, 1, 0]), fingers=ax([0, 0, 1], [1, 0, 0]), half=ax([0.62, 0, 0.78], [-0.45, 0.82, 0.36]))[name]
def thing(raw):
    b = object.__new__(hb.Body); n = hb.struct.unpack('<I', raw[12:16])[0]; b.J = J = json.loads(raw[20:20 + n]); b.B = raw[28 + n:]; b.view = [b.B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in J['bufferViews']]; q = J['meshes'][0]['primitives'][0]
    return b.acc(q['attributes']['POSITION']).astype(float), b.acc(q['attributes']['NORMAL']).astype(float), b.acc(q['indices']).astype(int).reshape(-1, 3)
def posefile(av):
    """--pose out.json out.png: whole people as hands_pose.mjs left them"""
    o = dict(size='420', views='front,side', crop='full', cols='1')
    for k in list(o):
        if '--' + k in av: i = av.index('--' + k); o[k] = av[i + 1]; del av[i:i + 2]
    src, out = av; S = int(o['size']); vs = o['views'].split(','); rows = json.load(open(src)); ang = dict(front=0, side=90, half=40, left=-40, back=180); nc = int(o['cols']); im = Image.new('RGB', (S * len(vs) * nc, S * -(-len(rows) // nc))); B = {}
    for r, q in enumerate(rows):
        b = B.get(q['file']) or B.setdefault(q['file'], hb.Body(open(q['file'], 'rb').read())); J = np.array(q['jm'], float).reshape(-1, 3, 4); J = np.concatenate([J, np.tile(np.array([[[0, 0, 0, 1.0]]]), (len(J), 1, 1))], 1)
        if len(J) < len(b.names): raise SystemExit('joints')
        M = (J[b.j] * b.w[..., None, None]).sum(1); P = (M[:, :3, :3] @ b.pos[..., None])[..., 0] + M[:, :3, 3]; N = (M[:, :3, :3] @ b.nrm[..., None])[..., 0]; ex = None
        if 'W' in q:
            W = np.array(q['W'], float).reshape(4, 4).T
            if q['wf'] == 'whip':
                m = open(os.path.join(hb.HERE, 'src/v2/whip/mesh.js')).read(); m = m[m.index('const HANDLE = ['):]; pr = [[float(x) for x in t] for t in re.findall(r'\[(-?[\d.]+), ([\d.]+), \d\]', m[:m.index('];')])]; p, n, t = rod([0, 0, 0, 0, 0, 0, 1], [(a / 0.58, c / 0.58) for a, c in pr])
            else:
                p, n, t = thing(open(q['wf'], 'rb').read())
            ex = (p @ W[:3, :3].T + W[:3, 3], n @ (W[:3, :3] / np.linalg.norm(W[:3, 1])).T, np.array([150., 96, 60]), t)
        if 'table' in q:
            y, z = q['table']; p = np.array([[a, c, e] for a in (-0.6, 0.6) for c in (y - 0.04, y) for e in (z, z + 0.6)]); t = np.array([[2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4]]); t = np.concatenate([t, t[:, ::-1]]); ex = (p[t].reshape(-1, 3), np.repeat([[0, 1, 0], [0, 1, 0], [0, 0, -1], [0, 0, -1]] * 2, 3, 0).astype(float), np.array([110., 82, 58]), np.arange(24).reshape(8, 3))
        hd = [J[b.names.index(s + 'Hand')] @ np.linalg.inv(b.ibm[b.names.index(s + 'Hand')]) for s in ('Right', 'Left')]
        for k, v in enumerate(vs):
            a = np.radians(ang[v]); A = np.array([[np.cos(a), 0, -np.sin(a)], [0, 1, 0], [np.sin(a), 0, np.cos(a)]])   # rows: right, up, to the eye
            if o['crop'] == 'full': c, h = np.array([0, 0.9, 0.1]) @ A.T, 0.95
            elif o['crop'] == 'up': c, h = np.array([0, 1.12, 0.12]) @ A.T, 0.52
            else: x = hd[0 if o['crop'] == 'right' else 1]; c, h = (x[:3, 3] + x[:3, 1] / np.linalg.norm(x[:3, 1]) * 0.08) @ A.T, 0.17
            pic = draw(P @ A.T, N @ A.T, b.uv, b.idx.reshape(-1, 3), b.tex, S, (c - h, c + h), extra=None if ex is None else (ex[0] @ A.T, ex[1] @ A.T, ex[2], ex[3])); x, y = (r % nc) * len(vs) * S + k * S, r // nc * S; im.paste(pic, (x, y))
            if k == 0: ImageDraw.Draw(im).text((x + 5, y + 4), f"{q['id']} {q['clip']} {q['t']} {q['hold']} {q['hands'] or 'old'}", fill=(255, 255, 0))
    im.save(out); print(out, im.size)
if __name__ == '__main__':
    if '--pose' in sys.argv: posefile([a for a in sys.argv[1:] if a != '--pose']); sys.exit()
    av = sys.argv[1:]; o = dict(side='Right', size='300', states='open,relaxed,loose,fist,grip', handle='', views='back,palm,thumb,little,fingers,half')
    for k in list(o):
        if '--' + k in av: i = av.index('--' + k); o[k] = av[i + 1]; del av[i:i + 2]
    out, f = av; b = hb.Body(open(f, 'rb').read()); S = int(o['size']); sts = o['states'].split(','); vs = o['views'].split(','); sides = ['Right', 'Left'] if o['side'] == 'both' else [o['side']]; im = Image.new('RGB', (S * len(vs) * len(sides), S * len(sts))); dr = ImageDraw.Draw(im)
    for q, side in enumerate(sides):
        o_, R, Wh = b.frame(side, 0.15); m = 1 if side == 'Right' else -1; fl = np.array([m, 1, 1]); jh = {i for i, n in enumerate(b.names) if n.startswith(side + 'Hand')} | {b.names.index(side + 'ForeArm')}; mine = np.isin(b.j, list(jh)) * b.w; mine = mine.sum(1) > 0.5; c0 = (b.pos - o_) @ R; tri = b.idx[(mine[b.idx]).all(1) & (c0[b.idx, 1].min(1) > -0.05)]
        for r, st in enumerate(sts):
            P, N, Wh = posed(b, side, st); Q = (P - o_) @ R * fl; Nq = N @ R * fl; ex = None
            if o['handle'] and st == 'grip' and side == 'Right':
                hp, hn, ht = rod([float(v) for v in o['handle'].split(',')]); hp = (hp @ Wh[:3, :3].T + Wh[:3, 3] - o_) @ R * fl; hn = hn @ (Wh[:3, :3] * 100).T @ R * fl; ex = (hp, hn, np.array([120., 48, 34]), ht)
            for k, v in enumerate(vs):
                A = view(v); t = tri if m > 0 else tri[:, ::-1]; e = None if ex is None else (ex[0] @ A.T, ex[1] @ A.T, ex[2], ex[3]); cx = np.array([-0.02, 0.09, 0.02]) @ A.T; box = (cx - 0.13, cx + 0.13)
                pic = draw(Q @ A.T, Nq @ A.T, b.uv, t, b.tex, S, box, extra=e); im.paste(pic, ((q * len(vs) + k) * S, r * S)); dr.text(((q * len(vs) + k) * S + 5, r * S + 4), f'{side} {st} · {v}'.replace('·', '-'), fill=(255, 255, 0))
    im.save(out)
