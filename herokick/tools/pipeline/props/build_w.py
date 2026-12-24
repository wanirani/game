#!/usr/bin/env python3
"""build_w.py — 영웅마다의 무기 · 상징 (assets/props/weapon_<heroId>.glb). 그린 시트 5장(wsheet1..5.png, git 에 없음)에서 물건 하나를 오려
relief.py 로 두께를 준다: 앞뒤 면에 그림이 그대로 붙는다. 팀 색 술 · 끈은 따로 만들어 wpn_tint 로 붙인다 (그림의 흰 띠를 가리킨다).

    /opt/hk-venv/bin/python -I build_w.py [영웅 id ...]

파일은 작게: 앞쪽 반(노드 half)만 넣고 뒤쪽은 게임이 거울로 만든다(src/gfx/chars/weapons.js merge, 두께는 BACK 배). 법선도 게임이 셈한다.
축(weapon_fit.js): 긴 축 +Y(자루 · 손잡이 쪽이 위인 것은 칼뿐), 넓은 면 +Z, 몸에 닿는 면 z = 0, 원점 = 가운데. 크기는 실제 m (weapons.json 의 scale 은 1).
상자와 점은 시트를 너비 1200 으로 줄인 좌표."""
import io, json, os, struct, sys
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as c, relief as rl, meshlib as ml
ROOT = os.path.normpath(os.path.join(c.HERE, '../../..')); WJ = json.load(open(f'{ROOT}/tools/pipeline/weapons.json'))['heroes']
BACK = .5                                                           # 뒤쪽(몸에 닿는 쪽)의 두께 ÷ 앞쪽의 두께. weapons.js 와 같은 수
K = 2352 / 1200; CUT = 620                                           # 오린 그림은 긴 변 620 px 로 줄여 테두리를 딴다 (잔 톱니가 사라진다)

# id: 시트, 상자(x0, y0, x1, y1), 길이 m, 반두께 m, 선택
#   cap 반두께 ÷ 반폭 상한 · tex 그림 긴 변 · tol 테두리 단순화 px · step 안쪽 점 간격 px · seeds 막힌 틈 · dome 방패의 배 m · pair 짧은 칼 하나 더 · cut 테두리를 딸 크기 · px 그림 넓이 상한 · fix 그림 손질 · dim 어둡게(골키퍼의 방패가 공으로 보이지 않게) · tie [(x, y, 'tassel'|'ribbon', 크기)]
W = {
 'yi_sunsin':     (1, (148, 55, 240, 842), 1.22, .026, dict(seeds=[(221, 84)], tie=[(196, 232, 'tassel', 1.1)])),
 'miyamoto_musashi': (1, (250, 66, 338, 838), 1.06, .024, dict(pair=(.68, -.085, .1), tie=[(292, 262, 'tassel', .8)])),
 'hua_mulan':     (1, (376, 62, 470, 840), .96, .026, dict(tie=[(421, 82, 'tassel', 1)])),
 'roland':        (1, (470, 62, 602, 840), 1.14, .026, dict(tie=[(536, 205, 'tassel', 1)])),
 'dartagnan':     (1, (592, 74, 703, 842), 1.08, .022, dict(tol=1.6, seeds=[(617, 175), (612, 140), (628, 205), (664, 205), (650, 222)], tie=[(648, 268, 'tassel', .8)])),
 'nelson':        (1, (702, 80, 818, 838), .95, .024, dict(seeds=[(726, 130), (722, 165)], tie=[(755, 262, 'tassel', .9)])),
 'king_arthur':   (1, (786, 56, 922, 842), 1.2, .028, dict(tie=[(854, 208, 'tassel', 1)])),
 'julius_caesar': (1, (916, 88, 1022, 630), .74, .034, dict(tex=448, tie=[(966, 212, 'tassel', .8)])),
 'guan_yu':       (2, (96, 38, 285, 868), 2.0, .034, dict(tex=896, px=100000, tol=1.5, cap=1, blade=.3, tie=[(206, 372, 'ribbon', 1.2)])),
 'tomoe_gozen':   (2, (308, 34, 402, 868), 1.9, .026, dict(tex=768, cap=1, tie=[(340, 306, 'ribbon', 1)])),
 'jeanne_darc':   (2, (410, 72, 464, 868), 1.92, .04, dict(tex=768, cap=1, tie=[(438, 456, 'ribbon', 1)])),
 'boudica':       (2, (498, 54, 584, 868), 1.86, .032, dict(tex=768, cap=1, tie=[(540, 330, 'ribbon', 1)])),
 'romulus':       (2, (608, 54, 698, 870), 1.82, .045, dict(tex=768, cap=1, tol=2.2, tie=[(655, 420, 'ribbon', .9)])),
 'achilles':      (2, (718, 54, 796, 870), 1.86, .032, dict(tex=768, cap=1, tie=[(758, 288, 'ribbon', 1)])),
 'seondeok':      (2, (814, 52, 946, 870), 1.62, .024, dict(tex=896, px=70000, cut=1100, step=90, cap=1, tol=2.3, minloop=24, holes=False, tie=[(889, 246, 'ribbon', .8)])),
 'marcus_aurelius': (2, (958, 70, 1044, 868), 1.42, .034, dict(tex=768, cap=1, seeds=[(1000, 98)], tie=[(1000, 268, 'ribbon', .8)])),
 'gwanggaeto':    (3, (54, 36, 268, 460), 1.3, .034, dict(cap=1, blade=.62, tie=[(174, 222, 'ribbon', .9)])),
 'kintaro':       (3, (332, 56, 562, 456), 1.08, .05, dict(cap=1, blade=.62, tie=[(471, 180, 'ribbon', .9)])),
 'xiang_yu':      (3, (618, 46, 858, 458), 1.36, .045, dict(cap=1, blade=.4, tie=[(738, 206, 'ribbon', 1)])),
 'khufu':         (3, (916, 60, 1142, 430), .66, .02, dict(dome=.05, dim=.74, fix='disc', tie=[(1028, 424, 'tassel', 1)])),
 'qin_shi_huang': (3, (56, 508, 276, 852), .66, .02, dict(dome=.05, tie=[(164, 846, 'tassel', 1)])),
 'charlemagne':   (3, (350, 500, 556, 866), .74, .02, dict(dome=.05, tie=[(452, 510, 'tassel', 1)])),
 'spartacus':     (3, (628, 506, 846, 850), .66, .02, dict(dome=.06, seeds=[(738, 531)], tie=[(700, 846, 'tassel', 1)])),
 'leonidas':      (3, (886, 530, 1174, 822), .6, .02, dict(dome=.07, tie=[(1030, 814, 'tassel', 1)])),
 'gang_gamchan':  (4, (20, 104, 348, 368), .5, .012, dict(fix='nosun', tie=[(182, 356, 'tassel', .9)])),
 'zhuge_liang':   (4, (380, 54, 566, 368), .56, .014, dict(tol=2, tie=[(474, 354, 'tassel', .9)])),
 'elizabeth_i':   (4, (598, 64, 890, 354), .5, .02, dict(tol=4.2, step=64, wide=110, minloop=60, holes=False, tie=[(768, 340, 'tassel', .8)])),
 'hatshepsut':    (4, (900, 48, 1172, 370), .64, .018, dict(tol=2.4, tie=[(1036, 312, 'tassel', .8)])),
 'minamoto_yoshitsune': (4, (20, 516, 384, 804), .42, .012, dict(fix='moon', tie=[(199, 792, 'tassel', .8)])),
 'alexander':     (4, (432, 404, 558, 856), .82, .032, dict(tie=[(495, 512, 'tassel', .9)])),
 'tutankhamun':   (4, (698, 408, 816, 852), .56, .026, dict(tex=448, tie=[(756, 545, 'tassel', .7)])),
 'cleopatra':     (4, (956, 382, 1092, 864), 1.3, .036, dict(tex=640, cap=1, tie=[(1022, 530, 'ribbon', .8)])),
 'sejong':        (5, (74, 58, 168, 842), 1.36, .05, dict(cap=1, tie=[(120, 800, 'tassel', 1.2)])),
 'katsushika_hokusai': (5, (216, 68, 296, 840), 1.3, .046, dict(cap=1, tie=[(254, 800, 'tassel', 1.2)])),
 'leonardo_da_vinci': (5, (346, 98, 436, 840), 1.28, .046, dict(cap=1, tie=[(390, 808, 'tassel', 1.2)])),
 'robin_hood':    (5, (470, 60, 718, 842), 1.32, .05, dict(cap=1, tol=1.6, minloop=16, seeds=[(560, 300), (560, 560), (560, 440), (612, 330)], tie=[(497, 398, 'ribbon', .8)])),
 'odysseus':      (5, (744, 52, 946, 852), 1.32, .046, dict(cap=1, tol=1.6, minloop=16, seeds=[(820, 330), (810, 500), (815, 600), (826, 440)], tie=[(768, 398, 'ribbon', .8)])),
 'ramesses_ii':   (5, (962, 50, 1180, 858), 1.36, .046, dict(cap=1, tol=1.6, minloop=16, seeds=[(1035, 330), (1030, 500), (1030, 620), (1040, 470)], tie=[(1000, 444, 'ribbon', .8)])),
}

def biggest(m):
    """가장 큰 덩이만 (옆 물건의 귀퉁이를 버린다)"""
    b = m > .5; H, Wd = b.shape; lab = np.zeros((H, Wd), int); par = [0]
    def f(x):
        while par[x] != x: par[x] = par[par[x]]; x = par[x]
        return x
    for y in range(H):
        r = np.concatenate([[False], b[y], [False]]); d = np.flatnonzero(r[1:] != r[:-1])
        for x0, x1 in zip(d[::2], d[1::2]):
            up = np.unique(lab[y - 1, x0:x1]) if y else []; up = [f(u) for u in up if u]
            if up: q = min(up); [par.__setitem__(u, q) for u in up]
            else: q = len(par); par.append(q)
            lab[y, x0:x1] = q
    r = np.array([f(i) for i in range(len(par))]); lab = r[lab]; n = np.bincount(lab.ravel()); n[0] = 0; return np.where(lab == n.argmax(), m, 0)

def bleed(im, m, n=26):
    """물건 바깥을 가장자리 색으로 채운다 (그림을 줄일 때 바탕의 회색이 스미지 않게)"""
    a = np.asarray(im.convert('RGB'), float); ok = m > .85; a = a * ok[..., None]; w = ok.astype(float)
    for _ in range(n):
        s = np.zeros_like(a); q = np.zeros_like(w)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)): s += np.roll(a, (dy, dx), (0, 1)); q += np.roll(w, (dy, dx), (0, 1))
        new = (w == 0) & (q > 0); a[new] = s[new] / q[new][:, None]; w[new] = 1
    a[w == 0] = a[ok].mean(0); return a

def lift(a):
    """검정에 가까운 색을 들어 올린다 (가장 큰 통로 0.2 이상: 먹색 외곽선과 갈라져 보이게)"""
    v = a / 255; m = v.max(2, keepdims=True); t = np.where(m < .4, .2 + .5 * m, m); return np.clip(np.where(m > .02, v * t / np.maximum(m, .02), t * np.array([.92, .95, 1.])), 0, 1) * 255

def fix(a, how):
    v = a / 255; r, g, b = v[..., 0], v[..., 1], v[..., 2]; H, Wd = r.shape; yy, xx = np.mgrid[0:H, 0:Wd] / np.array([H, Wd]).reshape(2, 1, 1)
    if how == 'nosun':                                               # 붉은 해를 지운다: 종이 색으로 (주름의 밝기는 남긴다)
        s = (r - g > .22) & (np.hypot((xx - .318) * Wd, (yy - .195) * H) < .075 * Wd); L = v.mean(2); v[s] = np.stack([.93 + 0 * L, .92 + 0 * L, .89 + 0 * L], 2)[s] * (.92 + .16 * (L[s] - L[s].mean()))[:, None]
    if how == 'moon':                                                # 주황빛 해처럼 보이던 원을 은빛 달로
        s = np.hypot((xx - .482) * Wd, (yy - .204) * H) < .108 * Wd; L = v.max(2); m = np.stack([.93 * L, .95 * L, 1.0 * L], 2); k = s & (r - b > .12); v[k] = np.clip(m[k] * 1.02, 0, 1)
    if how == 'disc':                                                # 방패의 뾰족한 햇살을 지운다: 둥근 금판만 남기고 가죽으로 메운 뒤 유리빛 테를 두른다
        rng = np.random.default_rng(7)
        def F(z, k, n=1):                                            # 네모 흐림 (k = 반너비 px, n 번)
            z = np.asarray(z, float)
            for ax in (0, 1) * n: c_ = np.cumsum(np.pad(z, [(k + 1, k) if i == ax else (0, 0) for i in (0, 1)], mode='edge'), ax); z = (np.take(c_, range(2 * k + 1, c_.shape[ax]), ax) - np.take(c_, range(0, c_.shape[ax] - 2 * k - 1), ax)) / (2 * k + 1)
            return z
        dy, dx = (yy - .477) * H, (xx - .4966) * Wd; d = np.hypot(dx, dy) / Wd; hole = (d > .2) & ((dx / (.37 * Wd)) ** 2 + (dy / (.53 * Wd)) ** 2 < 1); dark = 1 - .42 * np.clip((xx - .56) / .26, 0, 1)      # 오른쪽 가죽은 그늘에 있다
        bad = hole & ((v.min(2) < .5 * v.max(2)) | (v.max(2) < .42) | (xx > .56)); bad = (np.asarray(Image.fromarray((bad * 255).astype('u1')).filter(ImageFilter.MaxFilter(9))) > 0) & hole | (d < .24) & (d > .2)
        good = (hole & ~bad).astype(float); lo = np.zeros_like(v); lw = np.zeros((H, Wd))
        for k in (160, 60, 28, 12): lo += np.stack([F(v[..., i] / dark * good, k) for i in range(3)], 2) / k ** 2; lw += F(good, k) / k ** 2      # 가까운 가죽일수록 무겁게
        n1, n2 = F(rng.normal(0, 1, (H, Wd)), 2, 2) * 2, F(rng.normal(0, 1, (H, Wd)), 9, 2); soft = np.maximum(F(bad, 2, 2), bad)[..., None] * (d > .2)[..., None]
        v = v * (1 - soft) + lo / np.maximum(lw, 1e-12)[..., None] * (dark * (1 + .1 * n1 + .9 * n2))[..., None] * soft; lit = (.82 + .3 * np.clip(.4 - dy / (.6 * Wd), 0, 1)) * (1 + .12 * n1)
        def ring(v, r0, r1, col, e=.004): k = np.clip(np.minimum(d - r0, r1 - d) / e, 0, 1)[..., None]; return v * (1 - k) + np.array(col) * lit[..., None] * k
        gold = [.70, .50, .18]; v = ring(v, .2, .285, [.30, .19, .10], .012); v = ring(v, .208, .272, gold); v = ring(v, .218, .262, [.12, .42, .44])
        s = (np.abs((np.arctan2(dy, dx) / (2 * np.pi) * 24) % 1 - .5) > .455) & (d > .218) & (d < .262); v[s] = (np.array(gold) * lit[..., None])[s]
    return v * 255

def basis(d):
    d = np.asarray(d, float) / np.linalg.norm(d); a = np.cross(d, [0, 0, 1.]); a = a / np.linalg.norm(a) if np.linalg.norm(a) > .2 else np.array([1., 0, 0]); return d, a, np.cross(d, a)

def rings(P0, dirs, R, seg, white):
    """R = [(d 축 거리, 반지름 a, 반지름 b)]: 납작하거나 둥근 막대"""
    d, a, b = dirs; A = np.arange(seg) / seg * 2 * np.pi + np.pi / seg; T = []
    pt = lambda i, j: P0 + d * R[i][0] + a * R[i][1] * np.cos(A[j % seg]) + b * R[i][2] * np.sin(A[j % seg])
    for i in range(len(R) - 1):
        for j in range(seg): T += [(pt(i, j), pt(i, j + 1), pt(i + 1, j + 1)), (pt(i, j), pt(i + 1, j + 1), pt(i + 1, j))]
    for i, q in ((0, 1), (len(R) - 1, -1)): m = P0 + d * R[i][0]; T += [(m, pt(i, j + 1), pt(i, j))[::1] if q > 0 else (m, pt(i, j), pt(i, j + 1)) for j in range(seg)]
    T = np.array([t for t in T if np.linalg.norm(np.cross(t[1] - t[0], t[2] - t[0])) > 1e-9]); ctr = P0 + d * np.mean([r[0] for r in R])
    v = np.einsum('ij,ij->', T[:, 0] - ctr, np.cross(T[:, 1] - ctr, T[:, 2] - ctr))
    if v < 0: T = T[:, ::-1]
    return c.tri_soup(T, np.tile(np.array(white, float), (len(T), 3, 1)), 'wpn_tint', 40)

def tassel(p, down, k, white):
    d = basis(down); return ml.cat(rings(p, d, [(-.012 * k, .004 * k, .004 * k), (0, .017 * k, .017 * k), (.016 * k, .004 * k, .004 * k), (.052 * k, .005 * k, .005 * k), (.06 * k, .018 * k, .018 * k), (.17 * k, .028 * k, .028 * k)], 5, white))

def ribbon(p, down, k, white, half):
    """장대에 맨 끈: 감은 띠 하나와 늘어진 두 가닥"""
    out = [rings(p + np.array([0, 0, 0]), basis([0, 1, 0]), [(-.028 * k, half * 1.35, half * 1.35), (.028 * k, half * 1.35, half * 1.35)], 7, white)]
    for s, L in ((-1, .30), (1, .24)):
        d = np.asarray(down) + np.array([.16 * s, 0, .10]); d, a, b = basis(d); q = p + np.array([0, 0, half * 1.2]); out.append(rings(q, (d, a, b), [(0, .012 * k, .005), (.09 * k, .026 * k, .004), (.2 * k * L / .3, .02 * k, .004), (L * k, .032 * k, .004)], 4, white))
    return ml.cat(*out)

def pack(path, parts, im, q):
    """parts = [(노드 이름, 재질, 수프)]. 자리 int16 · uv uint16 · 색인 uint16 · WebP 한 장"""
    bn, V, A, N, M = b'', [], [], [], []
    def view(b, **k):
        nonlocal bn
        bn += b'\0' * (-len(bn) % 4); V.append({'buffer': 0, 'byteOffset': len(bn), 'byteLength': len(b), **k}); bn += b; return len(V) - 1
    for i, (name, mat, s) in enumerate(parts):
        P = s['P'].reshape(-1, 3); U = s['U'].reshape(-1, 2); key = np.concatenate([np.round(P * 2e4), np.round(U * 8192)], 1).astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        o = np.argsort(first); rank = np.empty_like(o); rank[o] = np.arange(len(o)); ix = rank[inv.ravel()]; F = ix.reshape(-1, 3); F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 2] != F[:, 0])]; P = P[first[o]]; U = U[first[o]]
        lo, hi = P.min(0), P.max(0); mid = (lo + hi) / 2; sc = float((hi - lo).max()) / 2 / 32767; Q = np.zeros((len(P), 4), '<i2'); Q[:, :3] = np.round((P - mid) / sc); at = {}
        A.append({'bufferView': view(Q.tobytes(), target=34962, byteStride=8), 'componentType': 5122, 'count': len(P), 'type': 'VEC3', 'min': Q[:, :3].min(0).tolist(), 'max': Q[:, :3].max(0).tolist()}); at['POSITION'] = len(A) - 1
        A.append({'bufferView': view(np.round(np.clip(U, 0, 1) * 65535).astype('<u2').tobytes(), target=34962), 'componentType': 5123, 'normalized': True, 'count': len(P), 'type': 'VEC2'}); at['TEXCOORD_0'] = len(A) - 1
        A.append({'bufferView': view(F.astype('<u2').tobytes(), target=34963), 'componentType': 5123, 'count': F.size, 'type': 'SCALAR'}); M.append({'primitives': [{'attributes': at, 'indices': len(A) - 1, 'material': i}]})
        N.append({'name': name, 'mesh': i, 'translation': [round(float(v), 6) for v in mid], 'scale': [sc] * 3}); s['tris'] = len(F)
    w = io.BytesIO(); im.save(w, 'WEBP', quality=q, method=6); X = ['KHR_mesh_quantization', 'EXT_texture_webp']
    J = {'asset': {'version': '2.0', 'generator': 'herokick build_w.py'}, 'extensionsUsed': X, 'extensionsRequired': X, 'scene': 0, 'scenes': [{'nodes': list(range(len(N)))}], 'nodes': N, 'meshes': M,
         'materials': [{'name': m, 'pbrMetallicRoughness': {'metallicFactor': 0, 'baseColorTexture': {'index': 0}}} for _, m, _ in parts], 'accessors': A, 'textures': [{'extensions': {'EXT_texture_webp': {'source': 0}}}], 'images': [{'bufferView': view(w.getvalue()), 'mimeType': 'image/webp'}]}
    bn += b'\0' * (-len(bn) % 4); J['bufferViews'] = V; J['buffers'] = [{'byteLength': len(bn)}]; jb = json.dumps(J, separators=(',', ':')).encode(); jb += b' ' * (-len(jb) % 4)
    b = struct.pack('<III', 0x46546C67, 2, 28 + len(jb) + len(bn)) + struct.pack('<II', len(jb), 0x4E4F534A) + jb + struct.pack('<II', len(bn), 0x004E4942) + bn; new = path + '.new'; open(new, 'wb').write(b); os.replace(new, path); return len(b), len(w.getvalue())

def build(id):
    sh, box, ln, th, o = W[id]; im = Image.open(f'{c.SRC}/wsheet{sh}.png').convert('RGB'); b = [int(round(v * K)) for v in box]; crop = im.crop(b)
    seeds = [(int(x * K - b[0]), int(y * K - b[1])) for x, y in o.get('seeds', [])]; tol = o.get('key', 24)
    m = biggest(rl.key(crop, tol=tol, seeds=seeds, blur=.8, pocket=o.get('pocket', 36))); a = np.asarray(crop, float).copy()
    if o.get('fix'): a = fix(a, o['fix'])
    a *= o.get('dim', 1)
    yy, xx = np.nonzero(m > .5); x0, x1, y0, y1 = max(0, xx.min() - 6), min(m.shape[1], xx.max() + 7), max(0, yy.min() - 6), min(m.shape[0], yy.max() + 7); m = m[y0:y1, x0:x1]; a = a[y0:y1, x0:x1]
    a = lift(bleed(Image.fromarray(np.clip(a, 0, 255).astype('u1')), m)); H, Wd = m.shape; s = o.get('cut', CUT) / max(H, Wd); w2, h2 = max(8, round(Wd * s)), max(8, round(H * s))
    f = np.pad(np.asarray(Image.fromarray((m * 255).astype('u1')).resize((w2, h2), Image.BOX), float) / 255, 2); FH, FW = f.shape
    yn = np.nonzero(f.max(1) > .5)[0]; k = ln / (yn.max() - yn.min() + 1); org = (FW / 2, FH / 2)
    # 그림: 아래에 흰 띠 8줄
    ts = min(o.get('tex', 512) / max(H, Wd), (o.get('px', 52000) / (H * Wd)) ** .5); tw, thh = max(16, 4 * round(Wd * ts / 4)), max(16, 4 * round(H * ts / 4)); T = Image.new('RGB', (tw, thh + 8), (255, 255, 255)); T.paste(Image.fromarray(np.clip(a, 0, 255).astype('u1')).resize((tw, thh), Image.LANCZOS), (0, 0)); T.paste((255, 255, 255), (0, thh, tw, thh + 8)); VH = thh / (thh + 8); white = (.5, (thh + 5) / (thh + 8))
    uv = lambda X: np.stack([np.clip((X[:, 0] - 2 + .5) / w2, 0, 1), np.clip((X[:, 1] - 2 + .5) / h2, 0, 1) * VH], 1)
    kw = dict(tol=o.get('tol', 1.2), origin=org, uv=uv, minloop=o.get('minloop', 24), deg=38, cap=o.get('cap'), thin=.8, holes=o.get('holes', True))
    if o.get('dome'):
        R = [ln * FW / FH / 2, ln / 2]; dome = o['dome']; s_ = rl.relief(f, k, lambda x, y: th + dome * np.maximum(0, 1 - (x / R[0]) ** 2 * .7 - (y / R[1]) ** 2 * .7), 78, prof=lambda t: np.minimum(1, t * 3 + .2), wide=110, **kw)
    else:
        bl = o.get('blade'); ax = ((o['tie'][0][0] * K - b[0] - x0) * s + 2 - org[0]) * k
        thf = th if not bl else (lambda x, y: np.where((y > ln * (.5 - bl)) & (np.abs(x - ax) > .05), th * .42, th)); s_ = rl.relief(f, k, thf, o.get('step', 40), prof='round', wide=o.get('wide', 70), **kw)
    # 앞쪽 반만: 뒤쪽은 게임이 거울로 (두께 BACK 배). 몸에 닿는 면이 z = 0 이 되게 올린다
    P = s_['P']; s_ = ml.sub(s_, np.arange(len(P)) < len(P) // 2); P = s_['P']; top = P[:, :, 2].max(); P[:, :, 2] += top * BACK; zr = top * BACK
    if o.get('pair'):                                                # 긴 칼 옆의 짧은 칼 (배율, 옮김 x · y)
        q, dx, dy = o['pair']; s2 = {a: s_[a].copy() for a in s_}; s2['P'] = (P - [0, 0, zr]) * q + [dx, dy, zr]; s_ = ml.cat(s_, s2); P = s_['P']
    # 술 · 끈: 메고 섰을 때 아래로 늘어지는 쪽 (weapons.json 의 돌림을 거꾸로)
    e = WJ[id]['rotation']; R3 = c.rot('x', e[0]) @ c.rot('y', e[1]) @ c.rot('z', e[2]); down = R3.T @ np.array([0, -1., 0]); ties = []; V3 = P.reshape(-1, 3)
    for x, y, kind, kk in o['tie']:
        px, py = ((x * K - b[0] - x0) * s + 2 - org[0]) * k, (org[1] - ((y * K - b[1] - y0) * s + 2)) * k; near = np.linalg.norm(V3[:, :2] - [px, py], axis=1); zt = V3[near < .06, 2].max() if (near < .06).any() else zr
        if kind == 'tassel': ties.append(tassel(np.array([px, py, zt + .006]), down + [0, 0, .12], kk, white)); continue
        row = f[int(np.clip(org[1] - py / k, 0, FH - 1))]; L = r_ = int(px / k + org[0])
        while L > 0 and row[L] > .5: L -= 1
        while r_ < FW - 1 and row[r_] > .5: r_ += 1
        ties.append(ribbon(np.array([((L + r_) / 2 - org[0]) * k, py, zr]), down, kk, white, max(.012, (r_ - L) * k / 2)))
    t = ml.cat(*ties); t['P'][:, :, 2] = np.maximum(t['P'][:, :, 2], 0)
    n, nt = pack(f'{c.OUT}/weapon_{id}.glb', [('half', 'wpn_base', s_), ('tie', 'wpn_tint', t)], T, o.get('q', 66)); A3 = np.concatenate([s_['P'].reshape(-1, 3), t['P'].reshape(-1, 3)])
    print(f'{id:20} {n/1024:5.1f} KB (tex {nt/1024:4.1f}) {T.size} tris {2 * s_["tris"] + t["tris"]} box {np.round(A3.min(0), 2)} {np.round(A3.max(0), 2)}'); return n

print('sum KB', round(sum(build(id) for id in (sys.argv[1:] or W)) / 1024, 1))
