#!/usr/bin/env python3
# GROUND (3D edition, round 2): the outlines of the stones PAINTED in the paving textures -> src/v2/env/stones.js.
# The kit lays whole stones over the edge of a paved strip (kit.js dressFloor), cut along these outlines, so a pavement ends where its stones end.
#   python3 tools/v2/world_stones.py            writes src/v2/env/stones.js (same bytes every time)
#   python3 tools/v2/world_stones.py --look d   also draws the outlines over each texture into folder d
# numpy + PIL only. A stone = a connected patch of "not mortar" after an erosion (the tile wraps), grown back, its convex hull thinned to a few corners.
import sys, numpy as np
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
R = Path(__file__).resolve().parents[2]
# texture name in the kit -> file, mortar test, erosion, least area (px of a 512 tile), corners, share of extra growth
T = {
    'k_flag': ('assets/v2/env/k_flag.webp', 'flag', 4, 1500, 8, 5),
    'k_cobble': ('assets/v2/env/k_cobble.webp', 'cob', 2, 420, 6, 2),
    'k_cobble2': ('assets/v2/env/k_cobble2.webp', 'cob', 2, 420, 6, 2),
}
def blur(a, r): return np.asarray(Image.fromarray(np.clip(np.pad(a, 16, mode='wrap'), 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), dtype=float)[16:-16, 16:-16]
def roll_and(m, r):
    o = m.copy()
    for dx in range(-r, r + 1):
        for dy in range(-r, r + 1):
            if dx * dx + dy * dy <= r * r: o &= np.roll(m, (dy, dx), (0, 1))
    return o
def comps(m):
    h, w = m.shape; lab = np.zeros((h, w), int); out = []
    for sy, sx in zip(*np.nonzero(m)):
        if lab[sy, sx]: continue
        k = len(out) + 1; st = [(sy, sx)]; lab[sy, sx] = k; pts = []       # flood fill in unwrapped coordinates
        while st:
            y, x = st.pop(); pts.append((x, y))
            for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
                q, p = y + dy, x + dx
                if m[q % h, p % w] and not lab[q % h, p % w]: lab[q % h, p % w] = k; st.append((q, p))
        out.append(np.array(pts, float))
    return out
def hull(P):
    P = sorted(map(tuple, np.unique(P, axis=0))); cr = lambda o, a, b: (a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]); L = []; U = []
    for p in P:
        while len(L) > 1 and cr(L[-2], L[-1], p) <= 0: L.pop()
        L.append(p)
    for p in reversed(P):
        while len(U) > 1 and cr(U[-2], U[-1], p) <= 0: U.pop()
        U.append(p)
    return [np.array(p) for p in L[:-1] + U[:-1]]
X2 = lambda a, b: a[0]*b[1]-a[1]*b[0]
def thin(H, n):
    H = list(H)
    while len(H) > n:   # drop the corner that costs the least area
        a = [abs(X2(H[i-1]-H[i], H[(i+1) % len(H)]-H[i])) for i in range(len(H))]; H.pop(int(np.argmin(a)))
    return H
# the mossy slabs (tex_mossy_stone) are cracked and overgrown: read by eye, in px of the 512 tile
HAND = {'flag': [[(5, 275), (75, 222), (205, 124), (268, 168), (276, 244), (240, 298), (140, 344), (108, 356), (58, 438), (14, 380)], [(250, 24), (276, -6), (394, -8), (402, 70), (426, 188), (398, 246), (338, 230), (290, 194), (274, 150), (290, 100)],
    [(244, 300), (280, 254), (380, 250), (404, 290), (400, 370), (432, 440), (398, 500), (332, 482), (286, 430), (268, 368)], [(150, 350), (215, 322), (262, 364), (276, 450), (262, 536), (178, 578), (126, 552), (70, 502), (104, 440)],
    [(406, 278), (440, 206), (508, 190), (528, 226), (516, 276), (450, 318)], [(24, 148), (100, 128), (142, 134), (74, 222), (42, 210)], [(410, 330), (450, 322), (512, 300), (524, 360), (512, 392), (448, 446), (414, 384)]]}
out, look = {k: [[[round(x / 512, 3), round(y / 512, 3)] for x, y in q] for q in v] for k, v in HAND.items()}, sys.argv[sys.argv.index('--look') + 1] if '--look' in sys.argv else None
for name, (f, kind, er, amin, nc, grow) in T.items():
    im = Image.open(R / f).convert('RGB').resize((512, 512)); a = np.asarray(im, float); r, g, b = (blur(a[..., i], 1.2) for i in range(3)); L = (r + g + b) / 3
    if kind == 'flag': m = (L > 74) & (g - b < 12)
    elif kind == 'moss': m = (L > 62)
    else: m = (L > 62) & (np.minimum(r, b) - g > -9) & (b - r > -34)
    st = []
    for P in comps(roll_and(m, er)):
        if len(P) < amin * 0.6: continue
        H = thin(hull(P), nc); c = np.mean(H, axis=0); A = 0.5 * abs(sum(H[i-1][0]*H[i][1]-H[i][0]*H[i-1][1] for i in range(len(H))))
        if A < amin or len(P) / A < 0.72 or A > 60000: continue       # not a stone but several, run together
        H = [p + (p - c) / (np.linalg.norm(p - c) + 1e-6) * (er + grow) * 0.8 for p in H]
        s = np.floor(c / 512) * 512; st.append([[round(float(v) / 512, 3) for v in (p - s)] for p in H])
    st.sort(key=lambda q: (round(sum(p[1] for p in q) / len(q), 2), q[0][0])); out[name] = st; print(name, len(st), 'stones, mean corners', round(sum(map(len, st)) / max(1, len(st)), 1))
    if look:
        d = ImageDraw.Draw(im)
        for q in st:
            for ox in (-1, 0, 1):
                for oy in (-1, 0, 1): d.polygon([((x + ox) * 512, (y + oy) * 512) for x, y in q], outline=(255, 40, 40))
        im.save(f'{look}/stones_{name}.png')
if look:
    im = Image.open(R / 'assets/tex/tex_mossy_stone.webp').convert('RGB').resize((512, 512)); d = ImageDraw.Draw(im)
    for q in out['flag']:
        for ox in (-1, 0, 1):
            for oy in (-1, 0, 1): d.polygon([((x + ox) * 512, (y + oy) * 512) for x, y in q], outline=(255, 40, 40))
    im.save(f'{look}/stones_flag.png')
js = '// WRITTEN BY tools/v2/world_stones.py - do not edit. The outlines of the stones painted in the paving textures, in tile units (u right, v down; may pass 0..1: the tile repeats).\nexport const STONES = {\n' + ''.join(f"  {k}: [" + ', '.join('[' + ', '.join(f'{x:g}, {y:g}' for x, y in q) + ']' for q in v) + '],\n' for k, v in out.items()) + '};\n'
(R / 'src/v2/env/stones.js').write_text(js); print('stones.js', len(js), 'bytes')
