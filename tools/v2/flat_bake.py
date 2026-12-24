#!/usr/bin/env python3
"""FLAT_BAKE: a thing with a flat side (axe, hammer, shield) made solid from ONE picture of it (0.5 to 0.75 credits instead of 9 for a bought model; sharper paint, a fifth of the triangles).
  python3 tools/v2/flat_bake.py --from <folder with the pictures> [--out assets/v2/char3d] [names...]          -> w_<name>.glb
The pictures (plain light grey ground, seen exactly from the flat side) are jobs of tools/higgsfield/manifest_piece4.json: axe = gareth_axe/design, hammer = hammer/design, shield = bran_shield/design_b and design_b_back.
How: the ground is flooded away from the border -> how deep every point lies inside the outline (cm) -> a thickness for every point (round bars, blades, boxes) -> marching squares on a grid whose lines lie close where the outline
bends and far apart where it runs straight -> front and back sheet, and a wall where the edge is thick. The paint is the picture itself, its edge colours drawn out over the ground so that no grey shows at the rim.
Centimetres, +Y up (towards the head of a weapon), the origin lies in the fist. +Z = the front. Axe, hammer: the flat sides look to +Z and -Z. Shield: +Z = away from the man who holds it.
"""
import io, json, os, struct, sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

HERE = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))


def picture(path, tol=26):
    """-> rgb (float), mask of the thing: everything the ground's colour cannot reach from the border"""
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.float32); b = np.concatenate([a[:4].reshape(-1, 3), a[-4:].reshape(-1, 3), a[:, :4].reshape(-1, 3), a[:, -4:].reshape(-1, 3)])
    ground = np.median(b, 0); near = np.abs(a - ground).max(2) < tol
    lab, n = ndi.label(near); edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}; g = np.isin(lab, list(edge))
    m = ndi.binary_opening(~g, iterations=1); lab, n = ndi.label(m); size = ndi.sum(m, lab, range(1, n + 1)); m = lab == (1 + int(np.argmax(size)))
    far = np.abs(a - ground).max(2); holes, k = ndi.label(near & m); n = ndi.sum(near & m, holes, range(1, k + 1)); big = [i for i in range(1, k + 1) if n[i - 1] > 400 and far[holes == i].mean() < 5]; m &= ~np.isin(holes, big)      # the inside of a ring is ground too; bright steel is not (it is never as even as the ground)
    return a, m


def pad(a, m, inset=2.5):
    """the paint drawn out: a pixel that lies less than `inset` inside the outline, or outside, takes the colour of the nearest one that lies deeper"""
    deep = ndi.distance_transform_edt(m) > inset; i = ndi.distance_transform_edt(~deep, return_distances=False, return_indices=True); return a[i[0], i[1]]


class Field:
    """a picture's values asked for in centimetres"""
    def __init__(s, v, sc, x0, y0): s.v, s.sc, s.x0, s.y0 = v, sc, x0, y0      # x = (px - x0) * sc, y = (y0 - py) * sc
    def __call__(s, x, y):
        x, y = np.asarray(x, float), np.asarray(y, float); r = ndi.map_coordinates(s.v, [np.atleast_1d(s.y0 - y / s.sc), np.atleast_1d(x / s.sc + s.x0)], order=1, mode='nearest'); return r if x.ndim or y.ndim else float(r[0])


def march(sd, xs, ys):
    """marching squares over the lines xs, ys: points (inside, and on the outline itself), triangles (counter-clockwise from the front), the outline's edges"""
    X, Y = np.meshgrid(xs, ys); S = sd(X, Y); S[np.abs(S) < 1e-4] = 1e-4; pts, key, tri, rim = [], {}, [], []
    def corner(i, j):
        k = ('c', i, j)
        if k not in key: key[k] = len(pts); pts.append((xs[i], ys[j], False))
        return key[k]
    def cross(i, j, u, v):
        k = ('e',) + tuple(sorted(((i, j), (u, v))))
        if k not in key:
            a, b = np.array([xs[i], ys[j]], float), np.array([xs[u], ys[v]], float)
            if S[j, i] < 0: a, b = b, a
            for _ in range(18):
                c = (a + b) / 2
                if sd(c[0], c[1]) > 0: a = c
                else: b = c
            key[k] = len(pts); pts.append((a[0], a[1], True))
        return key[k]
    for j in range(len(ys) - 1):
        for i in range(len(xs) - 1):
            C = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; I = [S[c[1], c[0]] > 0 for c in C]
            if not any(I): continue
            poly = []
            for a in range(4):
                b = (a + 1) % 4
                if I[a]: poly.append((corner(*C[a]), False))
                if I[a] != I[b]: poly.append((cross(*C[a], *C[b]), True))
            n = len(poly)
            for a in range(1, n - 1): tri.append((poly[0][0], poly[a][0], poly[a + 1][0]))
            for a in range(n):
                if poly[a][1] and poly[(a + 1) % n][1] and not (I == [True, False, True, False] or I == [False, True, False, True]): rim.append((poly[a][0], poly[(a + 1) % n][0]))
    return np.array(pts, float), np.array(tri, int), rim


def lines(a, b, stops):
    """grid lines from a to b: stops = [(up to, step)...]"""
    out, p = [a], a
    for end, step in stops:
        end = min(end, b); n = max(1, int(round((end - p) / step)))
        if end > p + 1e-6: out += list(np.linspace(p, end, n + 1)[1:]); p = end
    return np.array(out)


LOOK = None                                                                     # --look <folder>: a second copy of every thing for tools/v2/cast_shot.mjs: 0.92 tall (the viewer takes a still model 1.8 times larger)


def glb(path, P, N, U, I, img, name, look=False):
    if LOOK and not look:
        k = 0.92 / float(np.ptp(P[:, 1])); Q = P * k; Q[:, 1] += 0.05 - Q[:, 1].min(); os.makedirs(LOOK, exist_ok=True); glb(os.path.join(LOOK, os.path.basename(path)), Q, N, U, I, img, name, True)
    N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); n8 = np.zeros((len(P), 4), np.int8); n8[:, :3] = np.round(np.clip(N, -1, 1) * 127); u16 = np.round(np.clip(U, 0, 1) * 65535).astype('<u2'); P = P.astype('<f4'); I = I.astype('<u2')
    chunks, views, off = [], [], 0
    for a, t, st in ((P.tobytes(), 34962, None), (n8.tobytes(), 34962, 4), (u16.tobytes(), 34962, None), (I.tobytes(), 34963, None), (img, None, None)):
        views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(a), **({'target': t} if t else {}), **({'byteStride': st} if st else {})}); a += b'\0' * (-len(a) % 4); chunks.append(a); off += len(a)
    J = {'asset': {'version': '2.0', 'generator': 'flat_bake.py'}, 'extensionsUsed': ['EXT_texture_webp', 'KHR_mesh_quantization'], 'extensionsRequired': ['EXT_texture_webp', 'KHR_mesh_quantization'], 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'name': name, 'mesh': 0}],
         'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2}, 'indices': 3, 'material': 0}]}], 'materials': [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0}}],
         'textures': [{'extensions': {'EXT_texture_webp': {'source': 0}}}], 'images': [{'bufferView': 4, 'mimeType': 'image/webp'}], 'bufferViews': views, 'buffers': [{'byteLength': off}],
         'accessors': [{'bufferView': 0, 'componentType': 5126, 'count': len(P), 'type': 'VEC3', 'min': P.min(0).tolist(), 'max': P.max(0).tolist()}, {'bufferView': 1, 'componentType': 5120, 'normalized': True, 'count': len(P), 'type': 'VEC3'},
                       {'bufferView': 2, 'componentType': 5123, 'normalized': True, 'count': len(P), 'type': 'VEC2'}, {'bufferView': 3, 'componentType': 5123, 'count': len(I), 'type': 'SCALAR'}]}
    j = json.dumps(J).encode(); j += b' ' * (-len(j) % 4); b = b''.join(chunks)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(b)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(b), 0x004E4942) + b)
    if look: return
    print(f'{os.path.relpath(path, HERE)}: {len(I) // 3} triangles, {len(P)} points, {os.path.getsize(path) // 1024} KB, y {P[:, 1].min():.1f}..{P[:, 1].max():.1f}, x {P[:, 0].min():.1f}..{P[:, 0].max():.1f}, z {P[:, 2].min():.1f}..{P[:, 2].max():.1f}')


def webp(a, size, q=88):
    b = io.BytesIO(); Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).resize(size, Image.LANCZOS).save(b, 'WEBP', quality=q, method=6); return b.getvalue()


def solid(src, name, S, outdir):
    """axe, hammer: the same on both sides"""
    a, m = picture(os.path.join(src, S['pic'])); yy, xx = np.where(m); top, bot, le, ri = yy.min(), yy.max(), xx.min(), xx.max(); sc = S['height'] / (bot - top + 1)
    gx = S.get('gx'); cx = le + (ri - le) * 0.5 if gx is None else gx * a.shape[1]; y0 = top + (bot - top) * (1 - S['grip'])       # the fist: `grip` = share of the height from below
    sd = ndi.distance_transform_edt(m) - ndi.distance_transform_edt(~m); F = Field(ndi.gaussian_filter(sd, 1.2) * sc, sc, cx, y0)
    H = np.vectorize(S['half'], otypes=[float]); X, Y = np.meshgrid((np.arange(a.shape[1]) - cx) * sc, (y0 - np.arange(a.shape[0])) * sc); h = np.where(m, H(X, Y, np.maximum(sd * sc, 0)), 0)
    hs = ndi.gaussian_filter(np.where(m, h, h[tuple(ndi.distance_transform_edt(~m, return_distances=False, return_indices=True))]), 2.0); Hf = Field(hs, sc, cx, y0)
    xs, ys = lines((le - 6 - cx) * sc, (ri + 6 - cx) * sc, S['xs']), lines((y0 - bot - 6) * sc, (y0 - top + 6) * sc, S['ys']); P2, T, rim = march(F, xs, ys)
    x, y, on = P2[:, 0], P2[:, 1], P2[:, 2] > 0; e = 0.18; ix, iy = x.copy(), y.copy()
    gxv, gyv = (F(x + e, y) - F(x - e, y)), (F(x, y + e) - F(x, y - e)); gl = np.maximum(np.hypot(gxv, gyv), 1e-6); gxv, gyv = gxv / gl, gyv / gl      # towards the inside
    z = np.where(on, np.vectorize(S['edge'], otypes=[float])(x, y), np.maximum(Hf(x, y), 0.02)); ix[on] += gxv[on] * 0.35; iy[on] += gyv[on] * 0.35
    nx, ny = -(Hf(ix + e, iy) - Hf(ix - e, iy)) / (2 * e), -(Hf(ix, iy + e) - Hf(ix, iy - e)) / (2 * e); N = np.stack([nx, ny, np.ones_like(nx)], 1)
    soft = on & (z < 0.3) & np.vectorize(S['round'], otypes=[bool])(x, y); N[soft] = np.stack([-gxv, -gyv, np.full_like(gxv, 0.25)], 1)[soft]; N /= np.linalg.norm(N, axis=1, keepdims=True)
    # the paint's window: the thing with a small border
    b = 8; x0, x1, ya, yb = le - b, ri + b + 1, top - b, bot + b + 1; img = webp(pad(a, m)[max(ya, 0):yb, max(x0, 0):x1], S['tex']); x0, ya = max(x0, 0), max(ya, 0); x1, yb = min(x1, a.shape[1]), min(yb, a.shape[0])
    U = np.stack([(x / sc + cx + .5 - x0) / (x1 - x0), (y0 - y / sc + .5 - ya) / (yb - ya)], 1); n = len(x)
    P = np.concatenate([np.stack([x, y, z], 1), np.stack([x, y, -z], 1)]); NN = np.concatenate([N, N * [1, 1, -1]]); UU = np.concatenate([U, U]); I = [T, T[:, ::-1] + n]; add = 2 * n; W = [(p, q) for p, q in rim if max(z[p], z[q]) > 0.3]
    if W:      # the wall where the edge is thick
        wp, wn, wu, wi = [], [], [], []
        for p, q in W:
            k = add + len(wp); d = np.array([-gxv[p] - gxv[q], -gyv[p] - gyv[q], 0]); s = (1.0, )
            for v, sg in ((p, 1), (q, 1), (q, -1), (p, -1)): wp.append((x[v], y[v], z[v] * sg)); wn.append(d); wu.append(U[v] + np.array([gxv[v], -gyv[v]]) * 0.6 / sc / np.array([x1 - x0, yb - ya]) * (1 if sg > 0 else 1))
            g = np.cross(np.subtract(wp[-3], wp[-4]), np.subtract(wp[-2], wp[-4])); f = [(k, k + 1, k + 2), (k, k + 2, k + 3)]; wi += f if np.dot(g, d) > 0 else [t[::-1] for t in f]
        P, NN, UU = np.concatenate([P, wp]), np.concatenate([NN, wn]), np.concatenate([UU, wu]); I.append(np.array(wi))
    I = np.concatenate(I)
    if 'slim' in S:      # the pictures draw thick shafts: the first `r0` cm to either side of the middle are drawn together to `r1`, what lies further out only moves in
        r0, r1 = S['slim']; ax = np.abs(P[:, 0]); P[:, 0] = np.sign(P[:, 0]) * np.where(ax <= r0, ax * r1 / r0, ax - r0 + r1)
    for low, deg in S.get('copies', []):      # ribs that stand round the shaft: everything above `low` once more, turned
        c, d = np.cos(np.radians(deg)), np.sin(np.radians(deg)); R = np.array([[c, 0, d], [0, 1, 0], [-d, 0, c]]); t = I[(P[I][:, :, 1] > low).all(1) & (np.abs(P[I][:, :, 0]).max(1) > S['ribs'])]; t = t[(t < 10 ** 9).all(1)]; u, k = np.unique(t, return_inverse=True)
        I = np.concatenate([I, k.reshape(-1, 3) + len(P)]); P, NN, UU = np.concatenate([P, P[u] @ R.T]), np.concatenate([NN, NN[u] @ R.T]), np.concatenate([UU, UU[u]])
    if 'warp' in S: P[:, 2] += np.vectorize(S['warp'], otypes=[float])(P[:, 0], P[:, 1])
    glb(os.path.join(outdir, f'w_{name}.glb'), P, NN, UU, I.reshape(-1), img, f'w_{name}')


def shield(src, name, S, outdir):
    """a curved board: its front and its back are two pictures; boss, strap and grip stand out"""
    a, m = picture(os.path.join(src, S['pic'])); yy, xx = np.where(m); top, bot, le, ri = yy.min(), yy.max(), xx.min(), xx.max(); sc = S['height'] / (bot - top + 1); cx = (le + ri) / 2; y0 = top + (bot - top) * (1 - S['grip'])
    sd = ndi.distance_transform_edt(m) - ndi.distance_transform_edt(~m); F = Field(ndi.gaussian_filter(sd, 1.2) * sc, sc, cx, y0); w = (ri - le) / 2 * sc
    bend = lambda x: S['bow'] * (1 - (np.asarray(x) / w) ** 2)      # the middle stands `bow` cm before the sides
    bx, by, br, bh = S['boss']; px, py = (bx * a.shape[1] - cx) * sc, (y0 - by * a.shape[0]) * sc; dome = lambda x, y: bh * np.sqrt(np.clip(1 - ((x - px) ** 2 + (y - py) ** 2) / br ** 2, 0, 1))
    frame = lambda x, y: S['rim'] * np.clip((S['band'] - np.maximum(F(x, y), 0)) / 1.2, 0, 1)
    front = lambda x, y: bend(x) + 1.1 + frame(x, y) + dome(x, y)
    xs = lines((le - 6 - cx) * sc, (ri + 6 - cx) * sc, S['xs']); ys = lines((y0 - bot - 6) * sc, (y0 - top + 6) * sc, S['ys'])
    # grid lines round the boss, so that it is round
    ring = [px + br * t for t in (-1, -.92, -.7, -.38, 0, .38, .7, .92, 1)]; xs = np.unique(np.round(np.concatenate([[v for v in xs if abs(v - px) > br * 1.12], ring]), 3)); ring = [py + br * t for t in (-1, -.92, -.7, -.38, 0, .38, .7, .92, 1)]; ys = np.unique(np.round(np.concatenate([[v for v in ys if abs(v - py) > br * 1.12], ring]), 3))
    P2, T, rim = march(F, xs, ys); x, y, on = P2[:, 0], P2[:, 1], P2[:, 2] > 0; e = 0.4; gxv, gyv = F(x + e, y) - F(x - e, y), F(x, y + e) - F(x, y - e); gl = np.maximum(np.hypot(gxv, gyv), 1e-6); gxv, gyv = gxv / gl, gyv / gl
    ix, iy = np.where(on, x + gxv * .5, x), np.where(on, y + gyv * .5, y); zf = front(ix, iy); N = np.stack([-(front(ix + e, iy) - front(ix - e, iy)) / (2 * e), -(front(ix, iy + e) - front(ix, iy - e)) / (2 * e), np.ones_like(ix)], 1)
    # paint: the front left, the back right (the back at half the size)
    A, B = pad(a, m), picture(os.path.join(src, S['back'])); Bp = pad(*B); by2, bx2 = np.where(B[1]); bt, bb, bl, brr = by2.min(), by2.max(), bx2.min(), bx2.max(); TW, TH = S['tex']; fw = int(TW * 0.6); pd = 6
    f = Image.fromarray(np.clip(A[top - pd:bot + pd + 1, le - pd:ri + pd + 1], 0, 255).astype(np.uint8)).resize((fw, TH), Image.LANCZOS); k = Image.fromarray(np.clip(Bp[bt - pd:bb + pd + 1, bl - pd:brr + pd + 1], 0, 255).astype(np.uint8)).resize((TW - fw, int((TW - fw) * TH / fw)), Image.LANCZOS)
    sheet = Image.new('RGB', (TW, TH), (70, 66, 62)); sheet.paste(f, (0, 0)); sheet.paste(k, (fw, 0)); io_ = io.BytesIO(); sheet.save(io_, 'WEBP', quality=88, method=6); kh = k.size[1]
    uf = lambda x, y: np.stack([((np.asarray(x) / sc + cx + .5 - (le - pd)) / (ri - le + 1 + 2 * pd)) * fw / TW, (y0 - np.asarray(y) / sc + .5 - (top - pd)) / (bot - top + 1 + 2 * pd)], 1)
    ub = lambda x, y: np.stack([(fw + (((ri - cx) * sc - np.asarray(x)) / ((ri - le) * sc) * (brr - bl) + pd + .5) / (brr - bl + 1 + 2 * pd) * (TW - fw)) / TW, ((((y0 - top) * sc - np.asarray(y)) / ((bot - top) * sc) * (bb - bt) + pd + .5) / (bb - bt + 1 + 2 * pd)) * kh / TH], 1)
    n = len(x); zb = bend(x) - 0.9; Nb = np.stack([(bend(x + e) - bend(x - e)) / (2 * e), np.zeros(n), -np.ones(n)], 1); P = [np.stack([x, y, zf], 1), np.stack([x, y, zb], 1)]; NN = [N / np.linalg.norm(N, axis=1, keepdims=True), Nb / np.linalg.norm(Nb, axis=1, keepdims=True)]; UU = [uf(x, y), ub(x, y)]; I = [T, T[:, ::-1] + n]; at = 2 * n
    wp, wn, wu, wi = [], [], [], []
    for p, q in rim:
        k0 = len(wp); d = np.array([-gxv[p] - gxv[q], -gyv[p] - gyv[q], 0]); pi, qi = (x[p] + gxv[p] * 1.2, y[p] + gyv[p] * 1.2), (x[q] + gxv[q] * 1.2, y[q] + gyv[q] * 1.2); tp, tq = uf([pi[0]], [pi[1]])[0], uf([qi[0]], [qi[1]])[0]
        for v, zz, t in ((p, zf[p], tp), (q, zf[q], tq), (q, zb[q], tq), (p, zb[p], tp)): wp.append((x[v], y[v], zz)); wn.append(d); wu.append(t)
        g = np.cross(np.subtract(wp[-3], wp[-4]), np.subtract(wp[-2], wp[-4])); fs = [(k0, k0 + 1, k0 + 2), (k0, k0 + 2, k0 + 3)]; wi += fs if np.dot(g, d) > 0 else [t[::-1] for t in fs]
    P.append(np.array(wp)); NN.append(np.array(wn)); UU.append(np.array(wu)); I.append(np.array(wi) + at); at += len(wp)
    # what one holds: tubes and bands that stand out behind, painted by the place in the back picture where they are drawn
    bm = lambda u, v: ((ri - cx) * sc - (u * a.shape[1] - bl) / (brr - bl) * (ri - le) * sc, (y0 - top) * sc - (v * a.shape[0] - bt) / (bb - bt) * (bot - top) * sc)
    for (u0, v0), (u1, v1), wide, out, flat, seg in S['holds']:
        (xa, ya_), (xb, yb_) = bm(u0, v0), bm(u1, v1); d = np.array([xb - xa, yb_ - ya_]); L = np.hypot(*d); d /= L; s = np.array([-d[1], d[0]]); k0 = 0; K = 6; vp, vn, vu, vi = [], [], [], []
        for i in range(seg + 1):
            t = i / seg; c = np.array([xa, ya_]) + d * L * t; rise = out * np.sin(np.pi * t) ** 0.55 if 0 < t < 1 else 0; base = float(bend(c[0])) - 0.9; slope = 0.0 if 0 < t < 1 else (1 if t == 0 else -1)
            for q in range(K):
                an = 2 * np.pi * q / K; o, h = np.cos(an) * wide / 2, np.sin(an) * flat / 2; pt = c + s * o; vp.append((pt[0], pt[1], base - rise - flat * .3 + h)); nn = np.array([s[0] * np.cos(an) * flat, s[1] * np.cos(an) * flat, np.sin(an) * wide]); vn.append(nn - np.array([d[0], d[1], 0]) * slope * wide * .3); vu.append(ub([pt[0]], [pt[1]])[0])
        for i in range(seg):
            for q in range(K): r0, r1 = i * K + q, i * K + (q + 1) % K; vi += [(r0, r1, r1 + K), (r0, r1 + K, r0 + K)]
        vp, vi = np.array(vp), np.array(vi); g = np.cross(vp[vi[:, 1]] - vp[vi[:, 0]], vp[vi[:, 2]] - vp[vi[:, 0]]); mid = np.repeat(np.array([vp[i * K:(i + 1) * K].mean(0) for i in range(seg)]), 2 * K, axis=0)[:len(vi)]; flip = np.einsum('ij,ij->i', g, vp[vi].mean(1) - mid) < 0; vi[flip] = vi[flip][:, ::-1]
        P.append(vp); NN.append(np.array(vn)); UU.append(np.array(vu)); I.append(vi + at); at += len(vp)
    P = np.concatenate(P); hold = np.array([0, 0, S['fist']]); glb(os.path.join(outdir, f'w_{name}.glb'), P - hold, np.concatenate(NN), np.concatenate(UU), np.concatenate(I).reshape(-1), io_.getvalue(), f'w_{name}')


def bar(r): return lambda d: r * np.sqrt(max(0.0, 1 - (1 - min(d / r, 1)) ** 2))


def axe_half(x, y, d):
    ax = abs(x)
    if y < 72: return max(bar(2.7)(d), 0)                                   # the shaft, a round bar
    if y > 132 and ax < 6: return bar(2.6)(d)                               # the spike at the top
    if ax < 13: k = max(0.0, 1 - max(0.0, ax - 9) / 4); return (4.0 * min(1, d / 1.4) ** .5) * k + min(2.0, 0.25 + d * .16) * (1 - k)      # the block between the blades
    return min(1.9, 0.14 + d * 0.13)                                        # the blades: a long wedge to the cutting edge


def hammer_half(x, y, d):
    if y > 29.5: return 4.3 * min(1, d / 0.9) ** .5 if x < 5.4 else max(0.9, 4.3 - max(0.0, x - 5.4) * 0.30) * min(1, d / 0.9) ** .5       # the head: a square block, the peen thinner
    if y < -14.6: return bar(0.95)(d)                                       # the ring
    return bar(2.05)(d) * 1.12                                              # the handle, a little oval


def rod(r0, r1): return lambda d: r1 * np.sqrt(max(0.0, 1 - (1 - min(d / r0, 1)) ** 2))      # a round shaft r1 thick that the picture draws r0 wide (see `slim`)


# The six brothers' things (piece 4, PIECE4.md 5.2). y = cm above the fist.
def halberd_half(x, y, d):
    if y > 98 and abs(x) < 5.2: return rod(4.6, 1.7)(d)                      # the point
    if x < -5.2 and y > 44: return min(1.5, 0.12 + d * 0.13)                # the axe blade
    if x > 5.2 and y > 71: return min(1.3, 0.25 + d * 0.5)                  # the hook
    if x > 4.7: return 0.4                                                  # the ribbon
    return rod(4.3, 2.5)(d) * (1.18 if y > 52 else 1)


def blade_half(x, y, d):
    if y < -9.3: return 1.35 * min(1, d / 0.8) ** .5                        # the pan-shaped pommel
    if y < 16.6: return rod(2.4, 1.7)(d)                                    # the grip
    if y < 21.0: return 1.5 * min(1, d / 0.7) ** .5                         # the cross guard
    return min(0.62, 0.07 + d * 0.24)                                       # the blade


def shovel_half(x, y, d):
    if y > 60: return min(0.8, 0.22 + d * 0.35) if abs(x) > 5 or y > 74 else max(0.8, rod(5.8, 2.2)(d) * (74 - y) / 14)
    if y < -50.5: return min(1.9, 1.9 * min(1, d / 1.9) ** .5)              # the cross handle
    return rod(4.1, 2.3)(d) * (1.15 if y > 44 else 1)


def spear_half(x, y, d):
    if y > 73.5: return min(1.7, 0.1 + d * 0.26)                            # the leaf
    if y > 65 and abs(x) > 3.6: return min(1.2, 1.2 * min(1, d / 1.0) ** .5)
    return rod(4.1, 2.15)(d)


def mace_half(x, y, d):
    if 39 < y < 59.5 and abs(x) > 1.9: return min(0.62, 0.2 + d * 0.4)      # the ribs
    if y < -10.2: return min(3.0, rod(3.05, 3.0)(d))                        # the ball at the end
    return rod(2.1, 2.0)(d)


def hook_half(x, y, d):
    if y > 6.0 and y < 10.4: return 1.75 * min(1, d / 0.5) ** .5             # the square block under the ring
    if y > 9.0: return rod(1.35, 1.3)(d)                                    # the ring
    if y > -4.0: return rod(1.75, 1.6)(d)                                   # the twisted shank
    return min(1.5, 0.15 + d * 0.8)                                         # the curve: a flat strong band, thin at its edges and at the point


def fork_half(x, y, d):
    if y > 41: return rod(1.0, 0.62)(d) if y > 47 or abs(x) > 3 else rod(2.6, 1.7)(d)      # the three tines
    return rod(2.75, 1.75)(d) * (1.12 if -21 < y < 9 or y > 28 else 1)


SPEC = {
    # the captain's great axe, 1.95 m; the fist lies where the leather begins
    'great_axe': dict(kind=solid, pic='axe.png', height=195.0, grip=0.36, half=axe_half, edge=lambda x, y: 0.12 if abs(x) > 13 and y > 60 else 0.0, round=lambda x, y: abs(x) < 6, tex=(512, 1024),
                      xs=[(-13, 1.9), (-3.4, 2.4), (3.4, 1.7), (13, 2.4), (99, 1.9)], ys=[(-60, 2.0), (-50, 5.0), (50, 10.0), (66, 3.0), (134, 2.4), (999, 1.6)]),
    # the smith's hammer, 0.62 m: the hammer of both nights
    'forge_hammer': dict(kind=solid, pic='hammer.png', height=62.0, grip=0.30, gx=None, half=hammer_half, edge=lambda x, y: 0.0, round=lambda x, y: y < 29.5, tex=(256, 512),
                         xs=[(-3.2, 1.4), (3.2, 0.9), (99, 1.4)], ys=[(-12, 0.8), (28, 4.5), (999, 1.25)]),
    'watch_halberd': dict(kind=solid, pic='halberd.png', height=190.0, grip=0.40, gx=0.4994, slim=(4.3, 2.5), half=halberd_half, edge=lambda x, y: 0.12 if x < -5.2 and y > 44 else 0.3 if x > 4.7 else 0.0, round=lambda x, y: abs(x) < 5.4, tex=(256, 1024),
                          xs=[(-5.2, 2.6), (-2.2, 1.5), (2.2, 2.2), (5.2, 1.5), (99, 2.2)], ys=[(-52, 2.6), (32, 10.0), (68, 3.4), (104, 2.2), (999, 2.0)]),
    'scale_blade': dict(kind=solid, pic='scale_blade.png', height=105.0, grip=0.17, gx=0.4994, half=blade_half, edge=lambda x, y: 0.07 if y > 21 else 0.0 if y < 16.6 else 0.5, round=lambda x, y: y < 16.6, tex=(256, 1024),
                        xs=[(-3.4, 1.8), (-0.9, 1.1), (0.9, 0.9), (3.4, 1.1), (99, 1.8)], ys=[(-9, 1.2), (16, 6.0), (22, 1.1), (78, 9.0), (999, 1.6)]),
    'coal_shovel': dict(kind=solid, pic='shovel.png', height=160.0, grip=0.36, gx=0.4994, slim=(4.1, 2.3), half=shovel_half, edge=lambda x, y: 0.18 if y > 58 else 0.0, round=lambda x, y: y < 58, warp=lambda x, y: 0.0 if y < 57 else ((abs(x) / 22.0) ** 2 * 4.0 + (y - 57) * 0.05) * min(1, (y - 57) / 8), tex=(320, 1024),
                        xs=[(-5.2, 4.4), (-2.1, 1.5), (2.1, 2.1), (5.2, 1.5), (99, 4.4)], ys=[(-46, 1.6), (44, 10.0), (72, 2.6), (90, 5.0), (999, 1.8)]),
    'long_spear': dict(kind=solid, pic='spear.png', height=210.0, grip=0.40, gx=0.4994, slim=(4.1, 2.15), half=spear_half, edge=lambda x, y: 0.1 if y > 73.5 else 0.0, round=lambda x, y: y < 73.5, tex=(192, 1024),
                       xs=[(-4.6, 1.7), (-2.1, 1.5), (2.1, 2.1), (4.6, 1.5), (99, 1.7)], ys=[(-62, 2.4), (62, 11.0), (80, 2.0), (112, 4.0), (999, 2.2)]),
    'flanged_mace': dict(kind=solid, pic='mace.png', height=80.0, grip=0.20, gx=0.4847, half=mace_half, edge=lambda x, y: 0.2 if 39 < y < 59.5 and abs(x) > 1.9 else 0.0, round=lambda x, y: not (39 < y < 59.5 and abs(x) > 1.9), copies=[(39.0, 60), (39.0, -60)], ribs=1.0, tex=(192, 1024),
                         xs=[(-2.4, 1.2), (-1.0, 0.7), (1.0, 1.0), (2.4, 0.7), (99, 1.2)], ys=[(-10, 1.2), (28, 5.0), (60, 1.6), (999, 1.4)]),
    # the chain smith's hook, 0.36 m: +Y = the ring the chain is tied to, the curve hangs below, its point looks to +x
    'chain_hook': dict(kind=solid, pic='hook.png', height=36.0, grip=0.58, half=hook_half, edge=lambda x, y: 0.1 if y < -4 else 0.0, round=lambda x, y: y > -4, tex=(384, 768),
                       xs=[(99, 0.95)], ys=[(999, 0.95)]),
    # Greta's hay fork, 1.72 m; the fist at the upper end of the leather; the tines bow to +z
    'hay_fork': dict(kind=solid, pic='fork.png', height=172.0, grip=0.53, slim=(2.75, 1.75), half=fork_half, edge=lambda x, y: 0.0, round=lambda x, y: True, warp=lambda x, y: 0.0 if y < 44 else ((y - 44) / 37.0) ** 2 * 5.0, tex=(256, 1024),
                     xs=[(-3.2, 0.9), (-0.9, 1.1), (0.9, 0.7), (3.2, 1.1), (99, 0.9)], ys=[(-84, 1.4), (26, 11.0), (46, 2.0), (76, 5.0), (999, 1.6)]),
    # 1.15 m high, curved a little round the arm; the torn corner is in the outline
    'scale_shield': dict(kind=shield, pic='scale_shield.png', back='scale_shield_back.png', height=115.0, grip=0.50, bow=5.0, boss=(0.4989, 0.355, 7.4, 1.6), rim=0.7, band=3.2, fist=2.6, tex=(640, 1024),
                         xs=[(-18, 2.0), (18, 4.5), (99, 2.0)], ys=[(-46, 2.2), (40, 8.0), (999, 2.0)], holds=[((0.5, 0.40), (0.5, 0.56), 3.6, 4.8, 2.8, 8), ((0.36, 0.33), (0.64, 0.33), 7.0, 4.6, 1.2, 8)]),
    # Bran's shield, 1.36 m (with the spikes), 0.6 m wide, curved round the man
    'dawn_shield': dict(kind=shield, pic='shield_b.png', back='shield_b_back.png', height=136.0, grip=0.545, bow=9.0, boss=(0.5005, 0.3815, 9.2, 5.0), rim=0.9, band=7.0, fist=2.6, tex=(768, 1024),
                        xs=[(-24, 2.6), (24, 5.2), (99, 2.6)], ys=[(-58, 2.0), (44, 8.0), (999, 2.4)], holds=[((0.5025, 0.3660), (0.5025, 0.5600), 4.0, 5.2, 3.2, 8), ((0.325, 0.3110), (0.685, 0.3040), 7.6, 4.8, 1.2, 8)]),
}

if __name__ == '__main__':
    av = sys.argv[1:]; opt = {}
    while av and av[0].startswith('--'): opt[av[0][2:]] = av[1]; av = av[2:]
    src, out = opt.get('from', '.'), opt.get('out', os.path.join(HERE, 'assets/v2/char3d')); os.makedirs(out, exist_ok=True)
    LOOK = opt.get('look')
    for k in av or SPEC: SPEC[k]['kind'](src, k, SPEC[k], out)
