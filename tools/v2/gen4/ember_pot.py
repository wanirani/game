#!/usr/bin/env python3
"""The ember pot (불씨통) out of the bought model: the lid is cut off, the pot gets an inner wall and living coals, both go out as hand-held things.
  python3 tools/v2/gen4/ember_pot.py <firepot_raw.glb> <out folder> [--look <folder>]        (the raw model's address stands in gen4/README.md)
Out: p_ember_pot.glb (pot, handle, coals) and p_ember_lid.glb (the lid, in the SAME frame as the pot).  Centimetres, +Y up, +Z = the front, the origin = the middle of the wooden grip (the fist).
The pot is 24 cm high with its handle. The lid's hinge: a line along x through (0, HINGE_Y, HINGE_Z) below; it opens by turning about -x (the front edge goes up and back), 0 = shut, 100 degrees = wide open.
"""
import os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); import gen_thing as g

HEIGHT, CUT, FIST = 24.0, 13.55, 22.6
HINGE = np.array([0.0, CUT + 0.35, -6.9])


def coals(n=256):
    """living coals from above: a piece of tools/v2/gen4/tex/k_coals.jpg, its glow a little stronger and less ash"""
    im = Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tex/k_coals.jpg')).convert('RGB').crop((296, 200, 616, 520)).resize((n, n), Image.LANCZOS); a = np.asarray(im).astype(float); r, g_, b = a[..., 0], a[..., 1], a[..., 2]
    warm = np.clip((r - b) / 120, 0, 1)[..., None]; grey = np.clip(1 - (a.max(2) - a.min(2)) / 60, 0, 1)[..., None]; hot = a * [1.22, 1.16, 0.95] + [14, 6, 0]
    return Image.fromarray(np.clip((a * (1 - warm) + hot * warm) * (1 - 0.38 * grey), 0, 255).astype(np.uint8))


def clip(P, N, U, I, pick, cut):
    """the triangles named by `pick` cut along the plane y = cut -> (the ones above, the ones below) as loose triangle lists"""
    up, dn = [], []
    for t in I[pick]:
        v = [(P[k], N[k], U[k]) for k in t]; a, b = [], []
        for k in range(3):
            p, q = v[k], v[(k + 1) % 3]; h, l = p[0][1] - cut, q[0][1] - cut; (a if h >= 0 else b).append(p)
            if h * l < 0: f = h / (h - l); m = tuple(x + (y - x) * f for x, y in zip(p, q)); a.append(m); b.append(m)
        for poly, out in ((a, up), (b, dn)):
            for k in range(1, len(poly) - 1): out.append((poly[0], poly[k], poly[k + 1]))
    def flat(L): return tuple(np.array([[c[k] for c in t] for t in L]).reshape(-1, d) for k, d in ((0, 3), (1, 3), (2, 2))) if L else (np.zeros((0, 3)), np.zeros((0, 3)), np.zeros((0, 2)))
    return flat(up), flat(dn)


def lathe(prof, uv, n=28, flip=False):
    """a ring surface from a profile [(radius, y)...]; uv(radius, angle) -> place in the picture"""
    P, U, I = [], [], []; prof = np.array(prof, float)
    for r, y in prof:
        for k in range(n + 1): a = 2 * np.pi * k / n; P.append((r * np.sin(a), y, r * np.cos(a))); U.append(uv(r, a, y))
    w = n + 1
    for i in range(len(prof) - 1):
        for k in range(n): a, b, c, d = i * w + k, i * w + k + 1, (i + 1) * w + k + 1, (i + 1) * w + k; I += [(a, b, c), (a, c, d)]
    P, I = np.array(P), np.array(I); g_ = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); N = np.zeros_like(P)
    if flip: I = I[:, ::-1]; g_ = -g_
    for k in range(3): np.add.at(N, I[:, k], g_)
    for i in range(len(prof)): m = N[i * w] + N[i * w + n]; N[i * w] = N[i * w + n] = m
    return P, N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9), np.array(U), I


if __name__ == '__main__':
    raw, out = sys.argv[1:3]; look = sys.argv[4] if len(sys.argv) > 4 else None; P, N, U, I, img = g.read(raw); P, N = g.turn(P, N, '+x'); P = P * (HEIGHT / np.ptp(P[:, 1])); P[:, 1] -= P[:, 1].min(); P[:, 0] -= (P[:, 0].max() + P[:, 0].min()) / 2
    # which corners belong to the lid's column (the handle runs outside it)
    prof = np.interp(P[:, 1], [12.4, 13.5, 14.2, 15.0, 15.4, 16.0, 16.6, 18.7, 18.71], [7.95, 7.72, 7.62, 7.0, 6.5, 5.6, 5.0, 5.0, 0]); prof = np.where((np.abs(P[:, 2]) < 2.6) & (np.abs(P[:, 0]) > 5), np.minimum(prof, 7.36), prof); col = np.hypot(P[:, 0], P[:, 2]) < prof;      # beside the ears of the handle the lid's column is narrower
    tc = col[I].all(1); hi = P[I][:, :, 1]
    lid = tc & (hi.min(1) >= CUT); both = tc & (hi.min(1) < CUT) & (hi.max(1) >= CUT); (up, dn) = clip(P, N, U, I, both, CUT); body = ~lid & ~both; print('lid', lid.sum(), 'cut', both.sum(), 'body', body.sum())
    # the picture: the pot's own (512) and beside it coals and plain iron (256 each)
    tex = Image.new('RGB', (768, 512)); tex.paste(img.resize((512, 512), Image.LANCZOS), (0, 0)); tex.paste(coals(), (512, 0)); s = img.size[0] / 1024; iron = img.crop((int(430 * s), int(660 * s), int(590 * s), int(820 * s))).resize((256, 256), Image.LANCZOS); tex.paste(iron, (512, 256)); K = np.array([512 / 768, 1.0])
    def part(mask, extra, rings):
        p, n, u, i = g.used(P, N, U, I[mask]); L = [(p, n, u * K, i)]; e = extra; L.append((e[0], e[1], e[2] * K, np.arange(len(e[0])).reshape(-1, 3))); L += rings; Pa, Na, Ua, Ia, at = [], [], [], [], 0
        for a, b, c, d in L: Pa.append(a); Na.append(b); Ua.append(c); Ia.append(d + at); at += len(a)
        q = np.concatenate(Pa); q[:, 1] -= FIST; return q, np.concatenate(Na), np.concatenate(Ua), np.concatenate(Ia)
    R = 7.42; onIron = lambda r, a, y: ((512 + 14 + 228 * ((a / 6.2832 * 3) % 1 if r > 6.5 else (0.5 + r / 16 * np.sin(a)))) / 768, (256 + 14 + 228 * (np.clip((14 - y) / 4, 0, 1) if r > 6.5 else (0.5 + r / 16 * np.cos(a)))) / 512)
    onCoal = lambda r, a, y: ((512 + 128 + 122 * r / 7.2 * np.sin(a)) / 768, (128 + 122 * r / 7.2 * np.cos(a)) / 512)
    wall = lathe([(R, CUT + 0.02), (R - 0.35, CUT - 0.05), (R - 0.5, CUT - 1.0), (R - 0.55, CUT - 2.7)], onIron); bed = lathe([(7.0, CUT - 2.3), (6.0, CUT - 1.75), (4.4, CUT - 1.3), (2.4, CUT - 1.05), (0.01, CUT - 0.95)], onCoal)
    r = np.random.default_rng(3); lump = r.random(len(bed[0])) * 0.5; w = 29; bed[0][:, 1] += np.where(np.arange(len(bed[0])) % w == w - 1, lump[(np.arange(len(bed[0])) // w) * w], lump) * (np.hypot(bed[0][:, 0], bed[0][:, 2]) > 0.1)
    under = lathe([(R + 0.02, CUT + 0.02), (R - 0.4, CUT + 0.12), (6.2, CUT + 0.95), (4.2, CUT + 1.75), (0.01, CUT + 2.2)], onIron, flip=False)
    # both ring surfaces must be seen from inside / from below
    def face(q, want): p, n, u, i = q; m = (n * want(p)).sum(1).mean(); return q if m > 0 else (p, -n, u, i[:, ::-1])
    wall = face(wall, lambda p: np.stack([-p[:, 0], p[:, 1] * 0, -p[:, 2]], 1)); bed = face(bed, lambda p: np.tile([0, 1.0, 0], (len(p), 1))); under = face(under, lambda p: np.tile([0, -1.0, 0], (len(p), 1)))
    os.makedirs(out, exist_ok=True); pot, cap = part(body, dn, [wall, bed]), part(lid, up, [under]); lidtex = tex
    # the lid carries only the part of the picture it needs: the same sheet at half size
    for name, q, size in (('p_ember_pot', pot, 768), ('p_ember_lid', cap, 384)):
        f = os.path.join(out, name + '.glb'); im = tex if size == 768 else tex.resize((384, 256), Image.LANCZOS); write = g.write
        write(f, [(name, *q, np.zeros(3))], im, im.size, 88); print(f, os.path.getsize(f), 'B', len(q[3]), 'triangles')
    if look:
        import itertools; os.makedirs(look, exist_ok=True); h = HINGE - [0, FIST, 0]
        for name, deg in (('pot_shut', 0), ('pot_open', 70)):
            a = np.radians(-deg); M = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]]); c = ((cap[0] - h) @ M.T + h, cap[1] @ M.T, cap[2], cap[3] + len(pot[0])); q = [np.concatenate([x, y]) for x, y in zip(pot, c)]; k = 0.92 / HEIGHT; g.write(os.path.join(look, name + '.glb'), [(name, q[0] * k + [0, FIST * k, 0], q[1], q[2], q[3], np.zeros(3))], tex, tex.size, 88)
