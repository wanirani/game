#!/usr/bin/env python3
"""CAST-A (piece 2): pictures painted anew for bodies that share a mesh, or that need a mask of one part. python3 tools/v2/cast2_tex.py [ghost_nun|mirror_maid|...]
Reads tools/v2/gen2/bodies/<body>.glb, lays the place of every point of the body out over its picture (so a rule may say "the face", "the hands", "under the veil"), paints, writes tools/v2/gen2/tex/<name>.webp. cast2_build.mjs puts it on."""
import sys, json, struct, io, os
import numpy as np
from PIL import Image, ImageFilter
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); OUT = os.path.join(ROOT, 'tools/v2/gen2/tex')
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def body(name):
    b = open(os.path.join(ROOT, 'tools/v2/gen2/bodies', name + '.glb'), 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bin = b[28 + n:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = np.dtype(CT[a['componentType']]); c = NC[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride') or t.itemsize * c
        r = np.ndarray((a['count'], c), t, bin, o, (st, t.itemsize)).astype(np.float64)
        return r / {5120: 127, 5121: 255, 5123: 65535}[a['componentType']] if a.get('normalized') else r
    P = j['meshes'][0]['primitives'][0]; A = P['attributes']; names = [j['nodes'][k]['name'] for k in j['skins'][0]['joints']]; im = j['bufferViews'][j['images'][0]['bufferView']]
    tex = np.asarray(Image.open(io.BytesIO(bin[im.get('byteOffset', 0):][:im['byteLength']])).convert('RGB')).astype(np.float64) / 255
    return dict(pos=acc(A['POSITION']), nrm=acc(A['NORMAL']), uv=acc(A['TEXCOORD_0']), j=acc(A['JOINTS_0']).astype(int), w=acc(A['WEIGHTS_0']), idx=acc(P['indices']).astype(int).reshape(-1, 3), names=names, tex=tex)
def lay(B, vals, size):
    """per-point values laid out over the picture (size x size x n), with a margin of a few pixels round every island"""
    n = vals.shape[1]; M = np.zeros((size, size, n)); C = np.zeros((size, size), bool); uv = B['uv'] * size - 0.5
    for t in B['idx']:
        a, b, c = uv[t]; x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int); x0 = max(0, x0); y0 = max(0, y0); x1 = min(size - 1, x1); y1 = min(size - 1, y1)
        if x1 < x0 or y1 < y0: continue
        d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(d) < 1e-9: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); l0 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / d; l1 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / d; l2 = 1 - l0 - l1; e = -0.06; q = (l0 >= e) & (l1 >= e) & (l2 >= e)
        if q.any(): V = vals[t]; M[Y[q], X[q]] = l0[q][:, None] * V[0] + l1[q][:, None] * V[1] + l2[q][:, None] * V[2]; C[Y[q], X[q]] = True
    for _ in range(6):   # the margin
        F = np.zeros_like(M); N = np.zeros((size, size))
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)): S = np.roll(C, (dy, dx), (0, 1)); F += np.roll(M, (dy, dx), (0, 1)) * S[..., None]; N += S
        g = ~C & (N > 0); M[g] = F[g] / N[g][:, None]; C |= g
    return M, C
def part(B, *keys): return sum(((B['w'] * np.isin(B['j'], [i for i, n in enumerate(B['names']) if any(k == n for k in keys)])).sum(1) for _ in (0,)), np.zeros(len(B['pos'])))
def save(name, T, size, q=84):
    im = Image.fromarray((np.clip(T, 0, 1) * 255 + 0.5).astype(np.uint8)); im = im.resize((size, size), Image.LANCZOS) if im.size[0] != size else im
    os.makedirs(OUT, exist_ok=True); p = os.path.join(OUT, name + '.webp'); im.save(p, 'WEBP', quality=q, method=6); print(name, size, os.path.getsize(p) // 1024, 'KB')
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def ghost_nun():
    """tonight's dead: habit and veil near black with cold folds, hands pale, cold light on the face and on what is near it under the veil"""
    B = body('nun'); T = B['tex']; S = T.shape[0]; hand = part(B, 'LeftHand', 'RightHand'); arm = part(B, 'LeftForeArm', 'RightForeArm'); head = part(B, 'Head', 'neck')
    M, C = lay(B, np.concatenate([B['pos'], B['nrm'], hand[:, None], arm[:, None], head[:, None]], 1), S); P = M[..., :3]; N = M[..., 3:6]
    L = T @ [0.3, 0.59, 0.11]; skin = ss(0.08, 0.2, T[..., 0] - T[..., 2]) * ss(0.3, 0.45, T[..., 0]); hands = ss(0.35, 0.6, M[..., 6] + M[..., 7] * 0.9) * skin
    f = np.array([0.0, 1.475, 0.10]); d = np.sqrt((((P - f) / [1, 1.15, 1]) ** 2).sum(-1)); face = skin * ss(0.17, 0.1, d) * ss(-0.02, 0.03, P[..., 2])
    linen = ss(0.36, 0.6, L); cloth = (np.array([0.115, 0.125, 0.165]) * (0.45 + 3.2 * L)[..., None]) * (1 - linen)[..., None] + (np.array([0.27, 0.3, 0.38]) * (L ** 1.5)[..., None]) * linen[..., None]
    under = np.exp(-(d / 0.13) ** 2) * ss(-0.2, 0.5, N[..., 2] + 0.55 * (P[..., 1] < 1.46)) * (P[..., 2] > 0.0); cloth = cloth * (1 + 1.2 * under)[..., None] + np.array([0.2, 0.42, 0.5]) * (under * (0.35 + 0.65 * L))[..., None]
    fl = np.clip(L / 0.62, 0, 1.25)[..., None]; lit = np.array([0.7, 0.96, 1.0]) * (0.28 + 0.74 * fl ** 1.35); pale = np.array([0.72, 0.84, 0.9]) * (0.12 + 0.95 * fl)
    O = cloth * (1 - face)[..., None] + lit * face[..., None]; O = O * (1 - hands)[..., None] + pale * hands[..., None]
    save('ghost_nun', O, 512, 88)
def mirror_maid():
    """the bride's maid: nothing on her is alive. Skin becomes tarnished silver, the livery cold and darker, the face one clean mirror with a horizon in it"""
    B = body('mirror_maid'); T = B['tex']; S = T.shape[0]; head = part(B, 'Head', 'headfront', 'head_end'); hand = part(B, 'LeftHand', 'RightHand')
    M, C = lay(B, np.concatenate([B['pos'], B['nrm'], head[:, None], hand[:, None]], 1), S); P = M[..., :3]; N = M[..., 3:6]; L = T @ [0.3, 0.59, 0.11]; H = ss(0.4, 0.7, M[..., 6])
    warm = ss(0.03, 0.12, T[..., 0] - T[..., 2]) * ss(0.3, 0.5, L); blue = np.clip(T[..., 2] - T[..., 0], 0, 0.2)
    c = np.clip((L - 0.42) * 1.25 + 0.27, 0.02, 0.6); O = c[..., None] * np.array([0.88, 0.97, 1.1]) + blue[..., None] * np.array([-0.3, 0.1, 0.9])
    O = O * (1 - 0.42 * ss(0.62, 0.45, P[..., 1]) - 0.18 * warm)[..., None]                       # (stockings and shoes sink into the dark: the apron and the face carry her)
    hair = H * ss(0.02, -0.02, P[..., 2] - 0.035) * (P[..., 1] < 1.555); O = O * (1 - 0.35 * hair)[..., None]
    x = P[..., 0] / 0.05; y = (P[..., 1] - 1.478) / 0.082; w = np.where(y < 0, 1 + 0.45 * y, 1 - 0.12 * y); d = np.sqrt((x / np.maximum(w, 0.3)) ** 2 + y ** 2); on = H * ss(0.15, 0.4, N[..., 2]) * (P[..., 2] > 0.03)
    q = y + 0.10 * x + 0.05 * np.sin(x * 5); sky = 0.66 + 0.3 * ss(0.0, 0.9, q); low = 0.4 + 0.24 * ss(-0.05, -0.9, q); v = np.where(q > 0, sky, low) + 0.3 * np.exp(-((x - 0.45 + 0.5 * y) / 0.16) ** 2) * (q > 0.05)
    glass = np.clip(v, 0, 0.98)[..., None] * np.array([0.9, 0.99, 1.08]); g = on * ss(1.0, 0.9, d); seam = on * ss(0.86, 0.98, d) * ss(1.22, 1.06, d)
    O = O * (1 - g)[..., None] + glass * g[..., None]; O = O * (1 - 0.75 * seam)[..., None] + np.array([0.2, 0.2, 0.22]) * (0.2 * seam)[..., None]
    save('mirror_maid', O, 1024, 84)
def camilla():
    """her hair is one dark fall (the service painted its back grey: in this story only the drained have white hair)"""
    B = body('camilla'); T = B['tex']; S = T.shape[0]; M, C = lay(B, np.concatenate([B['pos'], B['nrm']], 1), S); P = M[..., :3]; L = T @ [0.3, 0.59, 0.11]; sat = T.max(-1) - T.min(-1)
    back = ss(0.02, -0.02, P[..., 2]) * ss(1.02, 1.06, P[..., 1]) * ss(0.2, 0.16, np.abs(P[..., 0])); up = ss(1.45, 1.5, P[..., 1]) * ss(0.12, 0.07, sat) ; h = np.clip(back * ss(0.16, 0.08, sat) + up * ss(0.55, 0.45, L), 0, 1)
    dark = (np.array([0.085, 0.07, 0.078]) * (0.5 + 2.4 * L)[..., None]); O = T * (1 - h)[..., None] + dark * h[..., None]; save('camilla', O, 1024, 84)
def elsebeth_old():
    """the borrowed years: the gown is dried blood and dust, not pink (the night's light lifts it by half); her hair is ash, a step under Sera's white; the face, already cracked like porcelain, keeps its lightness and gets deeper cracks"""
    B = body('elsebeth_old'); T = B['tex']; S = T.shape[0]; M, C = lay(B, np.concatenate([B['pos'], B['nrm']], 1), S); P = M[..., :3]; L = T @ [0.3, 0.59, 0.11]; sat = T.max(-1) - T.min(-1); red = T[..., 0] - T[..., 1:].max(-1)
    top = ss(1.42, 1.48, P[..., 1]); skirt = ss(1.12, 1.04, P[..., 1]); face = top * ss(0.02, 0.05, P[..., 2]) * ss(0.075, 0.06, np.abs(P[..., 0])); hair = np.clip(ss(1.0, 1.06, P[..., 1]) * ss(0.13, 0.07, sat) * ss(0.38, 0.5, L) * (1 - face), 0, 1)
    g = L[..., None] + (T - L[..., None]) * 1.25; cloth = np.clip(g, 0, 1) * np.array([0.6, 0.5, 0.52]); O = T * (1 - skirt)[..., None] + cloth * skirt[..., None]
    mid = (1 - skirt) * (1 - top) * (1 - hair); O = O * (1 - 0.2 * mid)[..., None]; O = O * (1 - hair)[..., None] + (L * 0.8)[..., None] * np.array([0.96, 0.98, 1.02]) * hair[..., None]
    f = face * ss(0.62, 0.42, L); O = O * (1 - 0.45 * f)[..., None]; save('elsebeth_old', O, 1024, 84)
if __name__ == '__main__':
    for n in sys.argv[1:] or ['ghost_nun', 'mirror_maid', 'camilla', 'elsebeth_old']: globals()[n]()
