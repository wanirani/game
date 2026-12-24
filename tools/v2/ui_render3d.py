#!/usr/bin/env python3
"""UI lane, piece 4: small studio pictures of the game's own things for the painted icons (no generation, no 3D program): reads a .glb, draws it with a z-buffer on pure black.

    python3 tools/v2/ui_render3d.py [--out tools/v2/ui_src] [--only hammer]     -> i_hammer.webp, i_shield_sun.webp, i_firepot.webp (640 px), then tools/v2/ui_atlas.py
"""
import argparse, io, json, math, os, struct
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); CH = os.path.join(ROOT, 'assets', 'v2', 'char3d')
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}


def glb(name):
    b = open(os.path.join(CH, name + '.glb'), 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bn = b[20 + n + 8:]

    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = np.dtype(CT[a['componentType']]); c = NC[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride') or t.itemsize * c
        r = np.stack([np.frombuffer(bn, t, c, o + k * st) for k in range(a['count'])]).astype(np.float64)
        return r / np.iinfo(t).max if a.get('normalized') else r
    p = j['meshes'][0]['primitives'][0]; A = p['attributes']; m = j['images'][0]; v = j['bufferViews'][m['bufferView']]
    tex = np.asarray(Image.open(io.BytesIO(bn[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB')).astype(np.float64) / 255
    return acc(A['POSITION']), acc(A['NORMAL']), acc(A['TEXCOORD_0']), acc(p['indices']).astype(int).reshape(-1, 3), tex


def rot(rx, ry, rz):
    a, b, c = (math.radians(q) for q in (rx, ry, rz)); X = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]]); Y = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]]); Z = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]])
    return Z @ X @ Y


def nrm(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def draw(parts, R, S=1280, steel=0.6, tint=(0.86, 0.93, 1.08), gain=1.0):
    """parts: [(glb name, y shift)] seen along -z after the turn R. steel: how much of the colour gives way to cold metal light"""
    ps = [(glb(n), dy) for n, dy in parts]
    if parts[0][0] == 'w_forge_hammer': q = ps[0][0][0]; low = q[:, 1] < 26; q[low, 1] = 26 - (26 - q[low, 1]) * 0.52   # (a shorter handle: at the size of a button the head is what must be seen)
    if parts[0][0] == 'w_dawn_shield': ps[0][0][0][:, 1] *= 0.78   # (stouter, so that the sun on it is large enough)
    P = [(g[0] + [0, dy, 0]) @ R.T for g, dy in ps]; al = np.concatenate(P); lo, hi = al.min(0), al.max(0); k = S * 0.9 / max(hi[0] - lo[0], hi[1] - lo[1]); mid = (lo + hi) / 2
    Z = np.full((S, S), -1e9); C = np.zeros((S, S, 3)); N = np.zeros((S, S, 3))
    for (g, dy), V in zip(ps, P):
        _, n0, uv, I, tex = g; nn = nrm(n0 @ R.T); th, tw = tex.shape[:2]; X = (V[:, 0] - mid[0]) * k + S / 2; Y = S / 2 - (V[:, 1] - mid[1]) * k
        for t in I:
            x, y = X[t], Y[t]; x0, x1, y0, y1 = max(0, int(x.min())), min(S - 1, int(x.max()) + 1), max(0, int(y.min())), min(S - 1, int(y.max()) + 1); d = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
            if abs(d) < 1e-9 or x1 < x0 or y1 < y0: continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5); a = ((y[1] - y[2]) * (gx - x[2]) + (x[2] - x[1]) * (gy - y[2])) / d; b = ((y[2] - y[0]) * (gx - x[2]) + (x[0] - x[2]) * (gy - y[2])) / d; c = 1 - a - b
            z = a * V[t[0], 2] + b * V[t[1], 2] + c * V[t[2], 2]; w = (a >= -1e-6) & (b >= -1e-6) & (c >= -1e-6) & (z > Z[y0:y1 + 1, x0:x1 + 1])
            if not w.any(): continue
            a, b, c = a[w][:, None], b[w][:, None], c[w][:, None]; u = a * uv[t[0]] + b * uv[t[1]] + c * uv[t[2]]; Z[y0:y1 + 1, x0:x1 + 1][w] = z[w]
            C[y0:y1 + 1, x0:x1 + 1][w] = tex[(np.clip(u[:, 1], 0, 0.9999) * th).astype(int), (np.clip(u[:, 0], 0, 0.9999) * tw).astype(int)]; N[y0:y1 + 1, x0:x1 + 1][w] = nrm(a * nn[t[0]] + b * nn[t[1]] + c * nn[t[2]])
    on = Z > -1e8; N[N[..., 2] < 0] *= -1   # (both sides)
    L = C.mean(2, keepdims=True); bump = np.zeros_like(N); bump[..., 0] = -np.gradient(L[..., 0], axis=1); bump[..., 1] = np.gradient(L[..., 0], axis=0); N = nrm(N + bump * 2.2)   # the painted relief takes the light too
    sat = (C.max(2, keepdims=True) - C.min(2, keepdims=True)) / np.maximum(C.max(2, keepdims=True), 0.05); metal = np.clip(1 - sat * 1.7, 0, 1) * steel
    key, fill = nrm(np.array([-0.5, 0.75, 0.6])), nrm(np.array([0.8, -0.1, 0.5])); H = nrm(key + [0, 0, 1]); H2 = nrm(fill + [0, 0, 1])
    df = np.clip(N @ key, 0, 1)[..., None]; ff = np.clip(N @ fill, 0, 1)[..., None]; sp = (np.clip(N @ H, 0, 1) ** 38)[..., None]; s2 = (np.clip(N @ H2, 0, 1) ** 20)[..., None]; rim = ((1 - np.clip(N[..., 2], 0, 1)) ** 2.6)[..., None]
    base = C ** 0.8; cold = base * (1 - metal) + np.clip(L ** 0.62 * 1.15, 0, 1) * np.array(tint) * metal
    out = cold * (0.34 + 1.15 * df + 0.42 * ff) + (sp * 0.75 + s2 * 0.3) * np.array([0.92, 0.97, 1.0]) * (0.3 + metal) + rim * np.array([0.42, 0.55, 0.82]) * 0.7
    return np.clip(out * gain, 0, 1) * on[..., None], Z, on


def save(img, path, q=640):
    Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).resize((q, q), Image.LANCZOS).save(path, 'WEBP', quality=94, method=6); print(path)


def main():
    a = argparse.ArgumentParser(); a.add_argument('--out', default=os.path.join(ROOT, 'tools', 'v2', 'ui_src')); a.add_argument('--only', default=''); A = a.parse_args(); os.makedirs(A.out, exist_ok=True); go = lambda n: not A.only or n in A.only.split(',')
    if go('hammer'): save(draw([('w_forge_hammer', 0)], rot(12, 62, -40), steel=0.75, gain=1.25)[0], os.path.join(A.out, 'i_hammer.webp'))
    if go('shield_sun'): save(draw([('w_dawn_shield', 0)], rot(6, 20, -9), steel=0.6, gain=1.35)[0], os.path.join(A.out, 'i_shield_sun.webp'))
    if go('firepot'): save(draw([('p_ember_pot', 0), ('p_ember_lid', 0)], rot(18, 25, 0), steel=0.5, gain=1.5)[0], os.path.join(A.out, 'i_firepot.webp'))


main()
