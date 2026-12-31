"""build_b.py — 석상 · 목마 · 전차 · 비행 기계. 쓰는 법: /opt/hk-venv/bin/python -I build_b.py [colossus|trojan|chariot|ornithopter ...]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

def front_z(s, x, y, r=.05, sg=1):
    """(x, y) 자리에서 가장 앞(+z)의 겉면"""
    P = s['P']; q = np.concatenate([P.reshape(-1, 3), P.mean(1), (P[:, 0] + P[:, 1]) / 2, (P[:, 1] + P[:, 2]) / 2]); m = np.hypot(q[:, 0] - x, q[:, 1] - y) < r; return (q[m, 2] * sg).max() * sg if m.any() else None

def blob(c, r, seg=8, rings=4, mat='glow', sc=(1, 1, 1)):
    P = []; c = np.array(c, float); A = np.linspace(0, 2 * np.pi, seg + 1); B = np.linspace(-np.pi / 2, np.pi / 2, rings + 1); p = lambda i, j: c + r * np.array([np.cos(B[i]) * np.sin(A[j]) * sc[0], np.sin(B[i]) * sc[1], np.cos(B[i]) * np.cos(A[j]) * sc[2]])
    for i in range(rings):
        for j in range(seg): P += [(p(i, j), p(i, j + 1), p(i + 1, j + 1)), (p(i, j), p(i + 1, j + 1), p(i + 1, j))]
    return tri_soup(P, np.zeros((len(P), 3, 2)), mat, 60)

def colossus():
    face = lambda V: np.where((V[:, 1] > 4.6) & (V[:, 1] < 7) & (V[:, 2] > -1.1) & (np.abs(V[:, 0]) < .9), .55, 0.)
    s, im = raw('colossus', 'x+', height=8, tris=3700, keep=face)
    eyes = [blob((x, 6.17, front_z(s, x, 6.17, .08) - .02), .085, 8, 4, sc=(1, .5, .5)) for x in (-.2, .2)]; ch = blob((0, 4.8, front_z(s, 0, 4.8, .08) - .03), .15, 10, 4, sc=(1, 1, .5))
    # 한쪽 다리(무릎 아래): 방어 기술 '거상의 한 걸음'. 위로 갈수록 빛에 스며든다 (꼭짓점 투명도)
    R = ml.sub(s, (s['P'][:, :, 0].mean(1) < .2)); _, a = ml.split_plane(R, (0, 0, 1), .84); _, a = ml.split_plane(a, (0, 1, 0), .79); a, _ = ml.split_plane(a, (0, 1, 0), 3.28); a, _ = ml.split_plane(a, (1, 0, 0), -.10); c = ml.comps(a['P']); a = ml.sub(a, c == np.bincount(c).argmax())
    q = a['P'].reshape(-1, 3); print('foot', q.min(0).round(2), q.max(0).round(2), len(a['P'])); o = np.array([(q[:, 0].min() + q[:, 0].max()) / 2, .79, 1.55])
    f = part('foot', move(a, t=-o), mat='fade'); f.C = [tuple(float(np.clip((2.5 - v[1]) / 1.5, 0, 1)) for v in t) for t in f.P]
    save('ramesses_colossus', [part('body', s), part('eyes', ml.cat(*eyes)), part('heart', ch), f], {**BODY, **GLOW, 'fade': {'tex': True, 'rough': .85, 'blend': True, 'double': True}}, im, 768, 68)

def trojan():
    s, im = raw('trojan', 'z+', height=4.2, tris=4300); W = []
    for nm, x, z, y in (('wheel_fl', 1, 1.08, .455), ('wheel_fr', -1, 1.08, .455), ('wheel_bl', 1, -1.22, .47), ('wheel_br', -1, -1.22, .47)):
        near = lambda c: np.hypot(c[:, 2] - z, c[:, 1] - y) < .56
        R = ml.sub(s, near(s['P'].mean(1)) & (s['P'][:, :, 0].mean(1) * x > .7)); K = ml.sub(s, ~(near(s['P'].mean(1)) & (s['P'][:, :, 0].mean(1) * x > .7)))
        a, b = ml.split_plane(R, (x, 0, 0), .985); ok = (np.hypot(b['P'][:, :, 2] - z, b['P'][:, :, 1] - y) < .50).all(1); a = ml.cat(a, ml.sub(b, ~ok)); b = ml.sub(b, ok); q = b['P'].reshape(-1, 3); q = q[np.abs(q[:, 0]) < 1.26]; cy, cz = (q[:, 1].min() + q[:, 1].max()) / 2, (q[:, 2].min() + q[:, 2].max()) / 2; print(nm, len(b['P']), q.min(0).round(2), q.max(0).round(2)); W.append(part(nm, b, (x * 1.1, cy, cz))); s = ml.cat(K, a)
    # 배의 문 (왼쪽 +x 와 오른쪽 -x 둘 다): 두 띠 사이의 널
    z0, z1, y0, y1 = -.46, .30, 1.98, 2.86; D = []
    for nm, x in (('hatch_l', 1), ('hatch_r', -1)):
        R = s['P'].mean(1)[:, 0] * x > .35; K = ml.sub(s, ~R); a = ml.sub(s, R); rest = []
        for n, d in (((0, 0, 1), z1), ((0, 0, -1), -z0), ((0, 1, 0), y1), ((0, -1, 0), -y0)): a, o = ml.split_plane(a, n, d); rest.append(o)
        q = a['P'].reshape(-1, 3); q = q[q[:, 0] * x > .5]; hx = np.percentile(np.abs(q[np.abs(q[:, 1] - y0) < .1, 0]), 60); ok = np.abs(a['P'][:, :, 0]).mean(1) > .55; rest.append(ml.sub(a, ~ok)); a = ml.sub(a, ok); s = ml.cat(K, *rest)
        b = dict(a); b['P'] = a['P'][:, ::-1] - np.array([x * .06, 0, 0]); b['U'] = a['U'][:, ::-1]; b['N'] = -a['N'][:, ::-1]                                 # 문의 안쪽 면
        D.append(part(nm, ml.cat(a, b), (x * hx, y0, 0))); print(nm, len(a['P']), 'hinge', round(float(hx), 2))
        xi = .52; g = [((x * xi, y0 - .02, z0), (x * xi, y0 - .02, z1), (x * xi, y1 + .02, z1)), ((x * xi, y0 - .02, z0), (x * xi, y1 + .02, z1), (x * xi, y1 + .02, z0))]; n = np.cross(np.subtract(g[0][1], g[0][0]), np.subtract(g[0][2], g[0][0]))
        if n[0] * x < 0: g = [t[::-1] for t in g]
        D.append(('g', tri_soup(g, np.zeros((2, 3, 2)), 'glow')))
        # 문틀: 구멍의 네 옆면 (어두운 나무 한 점)
        U = np.asarray(im, float); us = a['U'].reshape(-1, 2); cc = U[(us[:, 1] * 2047).astype(int), (us[:, 0] * 2047).astype(int)].sum(1); ud = us[np.argsort(cc)[int(len(cc) * .12)]]; xo = .86; F = []
        for A, B in (((y0, z0), (y0, z1)), ((y0, z1), (y1, z1)), ((y1, z1), (y1, z0)), ((y1, z0), (y0, z0))):
            xa = hx if A[0] == y0 and B[0] == y0 else .80
            p = [(x * xi, *A), (x * xi, *B), (x * (hx if B[0] == y0 else .80), *B), (x * (hx if A[0] == y0 else .80), *A)]; F += [(p[0], p[1], p[2]), (p[0], p[2], p[3]), (p[2], p[1], p[0]), (p[3], p[2], p[0])]
        D.append(('b', tri_soup(F, [[ud] * 3] * len(F))))
    gl = [q[1] for q in D if isinstance(q, tuple) and q[0] == 'g']; fr = [q[1] for q in D if isinstance(q, tuple) and q[0] == 'b']; D = [q for q in D if not isinstance(q, tuple)]
    eyes = []
    for x in (1, -1):
        c = s['P'].reshape(-1, 3); m = np.hypot(c[:, 1] - 3.47, c[:, 2] - 2.07) < .1; xe = (c[m, 0] * x).max(); eyes.append(blob((x * (xe - .035), 3.47, 2.07), .06, 8, 4))
    save('trojan_horse', [part('body', ml.cat(s, *fr)), part('eyes', ml.cat(*eyes)), part('inside', ml.cat(*gl)), *D, *W], {**BODY, **GLOW}, im, 704, 68)

def chariot():
    k = 1.2; s, im = raw('chariot', 'x+', height=1.2 * k, tris=3700); T = np.asarray(im, float); W = []
    for nm, x in (('wheel_l', 1), ('wheel_r', -1)):
        a, b = ml.split_plane(s, (x, 0, 0), .865 * k); q = b['P'].reshape(-1, 3); c = (q.min(0) + q.max(0)) / 2; W.append((nm, b, np.array([x * .95 * k, c[1], c[2]]))); s = a; print(nm, q.min(0).round(2), q.max(0).round(2), c.round(2))
    a, pole = ml.split_plane(s, (0, 0, 1), .185 * k); pole = ml.sub(pole, np.abs(pole['P'][:, :, 0]).max(1) < .62 * k); q = pole['P'].mean(1); quiver = (np.abs(q[:, 2]) < .30 * k) & (np.abs(q[:, 0]) > .2); pole = ml.sub(pole, ~quiver); za = -.32 * k
    car = dict(a); car['P'] = (a['P'] - [0, 0, za]) * [-1, 1, -1] + [0, 0, za]; car['N'] = a['N'] * [-1, 1, -1]                                              # 막힌 쪽이 앞(말 쪽)으로
    f = (pole['P'][:, :, 2] - .2 * k) / (.98 * k - .2 * k); pole['P'][:, :, 2] = 0.0 + f * 1.55                                                            # 채를 늘여 바닥 밑에서 말의 어깨까지
    yz = za
    W = [(n, move(b, t=(0, 0, yz - c[2])), np.array([c[0], c[1], yz])) for n, b, c in W]
    def cls(uv, p):
        c = T[np.clip((uv[:, 1] * 2047).astype(int), 0, 2047), np.clip((uv[:, 0] * 2047).astype(int), 0, 2047)]; mx, mn = c.max(1), c.min(1); return ((mx > 105) & ((mx - mn) / np.maximum(mx, 1) < .20) & (p[:, 1] > .53 * k)).astype(int)
    car, lab = ml.color_split(car, cls, 2, .03); lab = ml.smooth_labels(car['P'], lab); lab = ml.drop_islands(car['P'], lab, 1, .01); print('car', len(car['P']), 'team', int(lab.sum()))
    # 빛의 말 두 마리: war_horse.glb 의 겉모습을 900 삼각형 안팎으로 줄여 다리만 따로 돌린다
    H = horse(); parts = [part('car', ml.sub(car, lab == 0)), part('panels', ml.sub(car, lab == 1), mat='team'), part('pole', pole, (0, .42 * k, 0))] + [part(n, b, c) for n, b, c in W]
    for h, x in (('a', .62), ('b', -.62)):
        o = np.array([x, 0, 2.05])
        if h == 'b': parts.append(smesh.Part('horse_b', o + [0, 1.0, 0], None, 'horse_a')); parts += [smesh.Part('hb_' + l, H[l][0] + o, 'horse_b', 'ha_' + l) for l in ('fl', 'fr', 'bl', 'br')]; continue
        parts.append(part('horse_' + h, move(H['body'], t=o), o + [0, 1.0, 0]))
        for l in ('fl', 'fr', 'bl', 'br'): pv, q = H[l]; parts.append(part(f'h{h}_{l}', move(q, t=o), pv + o, 'horse_' + h))
    save('war_chariot', parts, {**BODY, 'team': {'tex': True, 'rough': .85}, 'spirit': {'color': [1, .85, .5, .55], 'emissive': [1, .85, .5], 'rough': 1, 'blend': True}}, im, 704, 68)

def horse():
    """war_horse.glb(여러 노드)를 쉰 자세로 펴서 몸 · 다리 넷으로 (안장 · 고삐는 뺀다). 돌려주는 것: {'body': 수프, 'fl': (피벗, 수프), ...}"""
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{HERE}/../../../assets/props/war_horse.glb'); bpy.context.view_layer.update(); TODO = []; pv = {}; k = .82
    def leg(o):
        while o:
            if o.name.startswith('leg_'): return o.name[4:]
            o = o.parent
        return 'body'
    for o in bpy.context.scene.objects:
        if o.name.startswith('leg_'): v = o.matrix_world.translation; pv[o.name[4:]] = np.array([v.x, v.z, -v.y]) * k
        if o.type != 'MESH': continue
        o.data.calc_loop_triangles(); M = o.matrix_world; V = np.array([(M @ v.co)[:] for v in o.data.vertices]); V = np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1) * k; T = np.array([t.vertices[:] for t in o.data.loop_triangles]); P = V[T]
        nm = leg(o); n = {'body': 520, 'head': 400, 'tail': 80}.get(o.name, 60); q = P.reshape(-1, 3); fn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12); TODO.append((nm, q, fn, n))
    out = {}
    for a, q, fn, n in TODO:
        s = ml.simplify(np.round(q, 3), np.zeros((len(q), 2)), np.arange(len(q)).reshape(-1, 3), min(1, n / len(fn)), None, np.repeat(fn, 3, 0)); s['M'][:] = 'spirit'; out[a] = ml.cat(out[a], s) if a in out else s
    for a in out: out[a] = facet(out[a], 180); out[a] = out[a] if a == 'body' else (pv[a], out[a])
    return out

def ornithopter():
    s, im = raw('ornithopter', 'z+', height=.84, tris=4200); up = 1.4 - .43; zb = -.35
    s = move(s, t=(0, up, zb)); parts = []; a = s
    L = {}
    for nm, x in (('l', 1), ('r', -1)):
        _, w = ml.split_plane(s, (x, 0, 0), .305); w = ml.sub(w, w['P'][:, :, 2].min(1) > zb - .9); w1, w2 = ml.split_plane(w, (x, 0, 0), 1.25); L[nm] = (w1, w2); m, o = ml.split_plane(a, (x, 0, 0), .345); o = ml.sub(o, o['P'][:, :, 2].min(1) <= zb - .9); a = ml.cat(m, o)
    hull, tail = None, None; tail, hull = ml.split_plane(a, (0, 0, 1), zb - .86)
    parts = [part('body', hull), part('tail', tail, (0, up + .57, zb - .86))]
    for nm, x in (('l', 1), ('r', -1)): parts += [part('wing_' + nm, L[nm][0], (x * .32, up + .60, zb + .7)), part(f'wing_{nm}2', L[nm][1], (x * 1.25, up + .72, zb + .5), 'wing_' + nm)]
    print({p.name: p.ntri() for p in parts}); save('ornithopter', parts, BODY, im, 704, 68)

J = dict(colossus=colossus, trojan=trojan, chariot=chariot, ornithopter=ornithopter)
for n in sys.argv[1:] or J: J[n]()
