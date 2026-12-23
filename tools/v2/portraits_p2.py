#!/usr/bin/env python3
"""CAST (piece 2, round 3): the busts of chapter 2 in the shape of chapter 1's (880 x 1168, the crown 34 rows under the top, crown to chin 484 rows, transparent round the person).
   python3 tools/v2/portraits_p2.py <dir with the generated pictures>     then: python3 tools/v2/portraits_fit.py
Sources (tools/higgsfield/manifest_piece2.json holds their addresses): agnes_bust, agnes_bust_warm, elsebeth_bust, elsebeth_old_bust, camilla_bust, sera_bust_brave, nun_design, nun_young_design (.png).
The sisters have no bust of their own: they are cut out of their design sheets (head and shoulders; the sheet is larger than the portrait needs)."""
import os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, label, binary_dilation, binary_erosion, distance_transform_edt
D = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'portrait_src'); W, H = 880, 1168
rd = lambda n: np.asarray(Image.open(os.path.join(D, n + '.png')).convert('RGBA')).astype(float) / 255
ss = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
def spread(rgb, solid):   # the colour of the nearest solid point goes out over the edge: no light or green rim
    i = distance_transform_edt(~solid, return_distances=False, return_indices=True); return rgb[i[0], i[1]]
def green(p):   # chroma key
    r, g, b = p[..., 0], p[..., 1], p[..., 2]; k = g - np.maximum(r, b); a = 1 - ss(0.12, 0.62, k); rgb = p[..., :3].copy(); rgb[..., 1] = np.minimum(g, np.maximum(r, b) + 0.02); s = a > 0.97; e = spread(rgb, s); m = ss(0.97, 0.3, a)[..., None]; return np.dstack([rgb * (1 - m) + e * m, a])
def sheet(p):   # a flat grey ground: what hangs together with the border and has its colour
    c = p[..., :3]; b = np.median(c[:200, :200].reshape(-1, 3), 0); lum = c.mean(2); base = gaussian_filter(np.where(np.abs(c - b).max(2) < 0.06, lum, np.nan_to_num(b.mean())), 40)
    d = np.sqrt(((c - c.mean(2, keepdims=True) - (b - b.mean())) ** 2).sum(2)) * 5 + np.abs(lum - base) * 2.4; d = gaussian_filter(d, 0.8); near = d < 0.115; l, n = label(near); keep = np.unique(np.concatenate([l[0], l[-1], l[:, 0], l[:, -1]])); bg = np.isin(l, keep[keep > 0]); bg = binary_dilation(binary_erosion(bg, iterations=3), iterations=4); a = 1 - ss(0.2, 0.8, gaussian_filter(bg.astype(float), 1.3)); return np.dstack([spread(c, ~binary_dilation(bg, iterations=2)) * (1 - ss(0.4, 1, a))[..., None] + c * ss(0.4, 1, a)[..., None], a])
def put(name, p, crown, chin, xc, at=0.5):   # crown, chin: rows; xc: the column of the middle of the face; at: where it stands in the picture (0..1)
    s = 484 / (chin - crown); w, h = round(p.shape[1] * s), round(p.shape[0] * s); q = p.copy(); q[..., :3] *= q[..., 3:]; im = [Image.fromarray(q[..., k].astype(np.float32)).resize((w, h), Image.LANCZOS) for k in range(4)]; q = np.clip(np.stack([np.asarray(i) for i in im], 2), 0, 1); o = np.zeros((H, W, 4)); x, y = round(at * W - xc * s), round(34 - crown * s)
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h); o[y0:y1, x0:x1] = q[y0 - y:y1 - y, x0 - x:x1 - x]
    if y1 < H: o[y1:] = o[2 * y1 - H:y1][::-1]   # (below the bust the picture goes on mirrored: the box shows only its first row or two)
    o[..., :3] = np.where(o[..., 3:] > 0.004, o[..., :3] / np.maximum(o[..., 3:], 0.004), 0); Image.fromarray((np.clip(o, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA').save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=92, method=6); print(name, 'scale', round(s, 2), 'left', x)
if __name__ == '__main__':
    A = rd('agnes_bust'); put('agnes', A, 22, 510, 610, 0.62); B = rd('agnes_bust_warm'); B[..., 3] = A[..., 3]; m = ss(0.98, 0.6, A[..., 3])[..., None]; B[..., :3] = B[..., :3] * (1 - m) + A[..., :3] * m; put('agnes__warm', B, 22, 510, 610, 0.62)
    put('elsebeth', rd('elsebeth_bust'), 30, 515, 600, 0.55); put('elsebeth_old', rd('elsebeth_old_bust'), 12, 530, 670, 0.6); put('camilla', rd('camilla_bust'), 14, 462, 590, 0.58); put('sera__brave', green(rd('sera_bust_brave')), 14, 505, 615, 0.6)
    N = sheet(rd('nun_design')[:900]); put('nun', N, 50, 315, 868, 0.5); put('nun_young', sheet(rd('nun_young_design')[:900]), 54, 330, 870, 0.5)
