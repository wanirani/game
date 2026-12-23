#!/usr/bin/env python3
"""WORLD lane surface textures (docs/v2/ENV_KIT.md 12). Tiling 512 px squares, webp <= 160 KB, written to assets/v2/env/.
   python3 tools/v2/world_tex.py [--only k_cobble,k_soil] [--sheet /tmp/claude-0/v2/world/tex_sheet.png]
   python3 tools/v2/world_tex.py --from painted.png --name k_cobble      # make a generated/painted square tile and store it
 Two kinds of source:
   * procedural (periodic noise, wrapped cell noise) - organic cobbles, setts, worn muddy cobbles, rubble wall, thatch
   * derived from the game's own painted v1 tiles (assets/tex/*.webp, already seamless): bones, bark, wet cellar stone, planks, grave soil
   * generated squares (tools/v2/world_src/tex/<name>.webp, 1024 px; docs/v2/ENV_KIT.md 16): made to tile (make_tile) and graded to the night palette
     (to_night). Today: k_ashlar k_plaster k_slate k_flag k_rubble k_thatch k_block. --proc k_rubble gives the procedural version back. --out <dir> writes elsewhere.
 The default run rewrites every texture it owns; the files in assets/v2/env/ are byte for byte what it writes.
"""
import sys, os, argparse
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from envkit_tex import fbm, sm, emboss, relax  # noqa: E402

N = 512
OUT = 'assets/v2/env'


def wworley(pts, wts, n=N):
    """wrapped cell noise with a weight per point (bigger weight = bigger stone) -> f1, f2, idx"""
    yy, xx = np.mgrid[0:n, 0:n] / n
    f1 = np.full((n, n), 9.0); f2 = np.full((n, n), 9.0); idx = np.zeros((n, n), np.int32)
    for i, ((px, py), w) in enumerate(zip(pts, wts)):
        dx = np.abs(xx - px); dx = np.minimum(dx, 1 - dx); dy = np.abs(yy - py); dy = np.minimum(dy, 1 - dy)
        d = np.sqrt(dx * dx + dy * dy) / w
        near = d < f1
        f2 = np.where(near, f1, np.minimum(f2, d)); idx = np.where(near, i, idx); f1 = np.where(near, d, f1)
    return f1, f2, idx


def per(idx, k, lo, hi, seed):
    return np.random.default_rng(seed).uniform(lo, hi, k)[idx]


def stones(npts, seed, relax_it=0, wlo=0.75, whi=1.3, gap0=1.2, gap1=6.0, dome_px=30, palette=None, mud=0.0, flat=0.0, earth=(58, 50, 40), mossk=0.6, edge=0.28):
    r = np.random.default_rng(seed)
    pts = r.uniform(0, 1, (npts, 2))
    if relax_it: pts = relax(pts, relax_it)
    wts = r.uniform(wlo, whi, npts)
    f1, f2, idx = wworley(pts, wts)
    n1 = fbm(beta=2.0, seed=seed + 1); n2 = fbm(beta=1.0, seed=seed + 2); n3 = fbm(beta=2.6, seed=seed + 3)
    gap = (f2 - f1) * N * 0.9
    stone = sm(gap0, gap1, gap + (n2 - 0.5) * 4)
    dome = np.clip(1 - f1 * N / dome_px, 0, 1)
    h = stone * ((0.45 + 0.55 * np.sqrt(dome)) * (1 - flat) + flat * 0.8) + n2 * 0.14
    lit = emboss(h, 3.4)
    k = npts
    shade = (0.46 + 0.8 * lit) * per(idx, k, 0.72, 1.16, seed + 4) * (0.82 + 0.36 * n1) * (edge + (1 - edge) * stone)
    shade *= 1 + 0.2 * sm(0.5, 0.95, dome) * stone
    pal = np.array(palette or [(126, 130, 142), (140, 132, 122), (104, 108, 118), (150, 146, 140), (118, 104, 96), (96, 104, 112)], np.float32)
    col = pal[r.integers(0, len(pal), k)][idx]
    c = col * shade[:, :, None]
    c *= (0.92 + 0.16 * n2)[:, :, None]
    # dark damp earth and moss in the joints
    joint = 1 - stone
    earth = np.array(earth, np.float32) * (0.7 + 0.6 * n3)[:, :, None]
    c = c * stone[:, :, None] + earth * joint[:, :, None] * 0.9 + c * joint[:, :, None] * 0.1
    moss = joint * sm(0.5, 0.75, fbm(beta=2.4, seed=seed + 5))
    c = c * (1 - mossk * moss[:, :, None]) + np.array([70, 92, 48], np.float32) * mossk * moss[:, :, None]
    if mud:
        m = sm(0.62 - mud * 0.2, 0.8 - mud * 0.2, fbm(beta=2.2, seed=seed + 6) + 0.3 * (1 - dome)) * 0.9
        mudc = np.array([76, 62, 46], np.float32) * (0.65 + 0.7 * fbm(beta=1.6, seed=seed + 7))[:, :, None]
        ruts = 0.5 + 0.5 * np.sin(np.mgrid[0:N, 0:N][0] / N * 2 * np.pi * 3 + n1 * 3)   # faint wheel ruts along x
        mudc *= (0.85 + 0.2 * ruts)[:, :, None]
        c = c * (1 - m[:, :, None]) + mudc * m[:, :, None]
    return np.clip(c, 0, 255).astype(np.uint8)


def strokes(img, count, seed, colors, lmin, lmax, ang0, ang_var, width=1, alpha=160):
    """short strokes (straw, dead grass) drawn with wrap-around"""
    r = np.random.default_rng(seed)
    big = Image.new('RGBA', (N * 3, N * 3), (0, 0, 0, 0)); d = ImageDraw.Draw(big)
    for _ in range(count):
        x, y = r.uniform(0, N), r.uniform(0, N); a = ang0 + r.normal(0, ang_var); L = r.uniform(lmin, lmax)
        col = tuple(int(v * r.uniform(0.75, 1.2)) for v in colors[r.integers(0, len(colors))]) + (int(alpha * r.uniform(0.6, 1)),)
        dx, dy = np.cos(a) * L, np.sin(a) * L
        for ox in (0, N, 2 * N):
            for oy in (0, N, 2 * N):
                d.line((x + ox, y + oy, x + ox + dx, y + oy + dy), fill=col, width=width)
    lay = big.crop((N, N, 2 * N, 2 * N))
    base = Image.fromarray(img).convert('RGBA'); base.alpha_composite(lay)
    return np.array(base.convert('RGB'))


def v1(name):
    return np.array(Image.open(f'assets/tex/{name}.webp').convert('RGB').resize((N, N), Image.LANCZOS)).astype(np.float32)


def grade(a, mul=(1, 1, 1), sat=1.0, gamma=1.0, add=0):
    g = a.mean(2, keepdims=True); a = g + (a - g) * sat
    a = 255 * np.clip(a / 255, 0, 1) ** gamma
    return np.clip(a * np.array(mul, np.float32)[None, None, :] + add, 0, 255)


def tex_cobble(): return stones(170, 141, relax_it=0, wlo=0.7, whi=1.35)
def tex_cobble2(): return stones(230, 151, relax_it=1, wlo=0.85, whi=1.15, gap0=1.0, gap1=4.5, dome_px=22, flat=0.35, palette=[(120, 122, 130), (132, 128, 124), (108, 110, 120), (140, 136, 132)])
def tex_cobworn(): return strokes(stones(150, 161, relax_it=0, wlo=0.7, whi=1.3, mud=0.6, flat=0.5), 260, 162, [(176, 150, 92), (150, 128, 80)], 8, 22, 0.2, 0.7, 1, 170)
def tex_rubble(): return stones(120, 171, relax_it=1, wlo=0.6, whi=1.5, gap0=2.2, gap1=6.5, dome_px=40, flat=0.25, earth=(150, 142, 128), mossk=0.3, edge=0.82, palette=[(128, 126, 126), (118, 118, 124), (136, 130, 122), (106, 104, 108), (124, 116, 108), (142, 138, 134)])


def tex_thatch():
    yy = np.mgrid[0:N, 0:N][0] / N
    n1 = fbm(beta=2.0, seed=181, aniso=(6.0, 0.6)); n2 = fbm(beta=1.2, seed=182, aniso=(8.0, 0.5)); n3 = fbm(beta=2.4, seed=183)
    course = (yy * 4 + (n3 - 0.5) * 0.22) % 1.0            # 4 overlapping courses, ragged lower edge
    edge = sm(0.0, 0.12, course) * (0.78 + 0.22 * sm(0.1, 0.9, course))
    shade = (0.5 + 0.5 * n1) * (0.7 + 0.45 * n2) * (0.55 + 0.45 * edge)
    c = np.stack([168 * shade, 146 * shade, 96 * shade], 2)
    damp = sm(0.55, 0.8, fbm(beta=2.6, seed=184)); c = c * (1 - 0.35 * damp[:, :, None]) + np.array([70, 76, 56], np.float32) * 0.35 * damp[:, :, None]
    c = strokes(np.clip(c, 0, 255).astype(np.uint8), 2600, 185, [(206, 184, 126), (150, 128, 84), (110, 96, 66)], 14, 46, np.pi / 2, 0.12, 1, 120)
    return c


def tex_soil():
    a = grade(v1('tex_dirt'), (0.92, 0.86, 0.8), 0.8, 1.0)
    n = fbm(beta=2.2, seed=191); a *= (0.8 + 0.4 * n)[:, :, None]
    a = strokes(np.clip(a, 0, 255).astype(np.uint8), 2200, 192, [(176, 156, 92), (140, 122, 70), (110, 100, 60)], 7, 22, -np.pi / 2, 0.9, 1, 220)
    # fallen leaves
    r = np.random.default_rng(193); big = Image.new('RGBA', (N * 3, N * 3), (0, 0, 0, 0)); d = ImageDraw.Draw(big)
    for _ in range(70):
        x, y, s = r.uniform(0, N), r.uniform(0, N), r.uniform(3, 6); col = [(140, 84, 40), (120, 96, 44), (96, 60, 36)][r.integers(0, 3)] + (220,)
        for ox in (0, N, 2 * N):
            for oy in (0, N, 2 * N): d.ellipse((x + ox - s, y + oy - s * 0.55, x + ox + s, y + oy + s * 0.55), fill=col)
    base = Image.fromarray(a).convert('RGBA'); base.alpha_composite(big.crop((N, N, 2 * N, 2 * N)))
    return np.array(base.convert('RGB'))


def tex_cellar():
    a = grade(v1('tex_wet_stone'), (0.8, 0.86, 0.84), 0.35, 1.05)
    streak = sm(0.5, 0.8, fbm(beta=2.2, seed=201, aniso=(5.0, 0.5))); a = a * (1 - 0.5 * streak[:, :, None]) + np.array([30, 46, 34], np.float32) * 0.5 * streak[:, :, None]
    salt = sm(0.72, 0.8, fbm(beta=1.4, seed=202)); a = a * (1 - 0.3 * salt[:, :, None]) + 190 * 0.3 * salt[:, :, None]
    return np.clip(a, 0, 255).astype(np.uint8)


def tex_planks():
    a = np.rot90(v1('tex_wood'), 1).copy(); a = grade(a, (1.25, 1.1, 0.98), 0.9, 0.9)
    n = fbm(beta=2.0, seed=211, aniso=(0.5, 5.0)); a *= (0.82 + 0.36 * n)[:, :, None]
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    r = np.random.default_rng(212)
    for bx in range(0, N, 64):
        for by in (40, 300):
            x, y = bx + 32 + r.integers(-10, 10), by + r.integers(-8, 8); d.ellipse((x - 3, y - 3, x + 3, y + 3), fill=(40, 34, 32)); d.ellipse((x - 2, y - 3, x + 1, y), fill=(120, 96, 80))
    return np.array(im)


def tex_bone(): return np.clip(grade(v1('tex_bone'), (0.86, 0.84, 0.8), 0.7, 1.15), 0, 255).astype(np.uint8)
def tex_bark(): return np.clip(grade(v1('tex_rotwood'), (1.5, 1.38, 1.3), 0.6, 0.85, 8), 0, 255).astype(np.uint8)


# ───────── PIECE 2 (docs/v2/ENV_KIT.md 27): the convent's house and its hill ─────────
def tex_sod():
    """dry hill grass over earth, seen from above: tufts of short blades in patches, the earth between them"""
    n1 = fbm(beta=2.2, seed=401); n2 = fbm(beta=1.2, seed=402)
    a = np.stack([96 * (0.6 + 0.6 * n1), 84 * (0.6 + 0.6 * n1), 60 * (0.62 + 0.55 * n1)], 2) * (0.8 + 0.4 * n2)[:, :, None]
    a = np.clip(a, 0, 255).astype(np.uint8)
    dark = [(66, 66, 42), (74, 64, 42), (56, 58, 40)]; mid = [(118, 112, 66), (134, 116, 70), (100, 100, 60)]; top = [(168, 152, 92), (150, 146, 86), (178, 156, 104)]
    a = strokes(a, 4200, 403, dark, 8, 20, -np.pi / 2, 0.8, 2, 200); a = strokes(a, 5200, 404, mid, 8, 22, -np.pi / 2, 0.75, 1, 220); a = strokes(a, 2600, 405, top, 6, 18, -np.pi / 2, 0.7, 1, 210)
    p = fbm(beta=2.6, seed=406); a = a.astype(np.float32) * (0.84 + 0.3 * sm(0.3, 0.7, p))[:, :, None]
    return np.clip(a, 0, 255).astype(np.uint8)


def tex_lime():
    """whitewash over brick: thick lime, the courses just felt through it, brushed; here and there it has scaled off to the brick"""
    yy, xx = np.mgrid[0:N, 0:N]; rows, bw = 16, 64; h = N // rows; r = yy // h; ox = (xx + (r % 2) * (bw // 2)) % N
    w1 = fbm(beta=1.8, seed=411); w2 = fbm(beta=2.4, seed=412); w3 = fbm(beta=1.1, seed=413)
    fx = np.minimum(ox % bw, bw - ox % bw) + (w3 - 0.5) * 3; fy = np.minimum(yy % h, h - yy % h) + (w3.T - 0.5) * 3; brick = sm(0.5, 4.5, np.minimum(fx, fy))
    idx = (r * 8 + ox // bw).astype(int); hgt = brick * (0.55 + 0.25 * per(idx, rows * 8, 0, 1, 414)) + 0.4 * w1 + 0.18 * w3
    lit = emboss(np.asarray(Image.fromarray((np.clip(hgt / 1.6, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.6))).astype(np.float32) / 255, 4.0)
    felt = 0.15 + 0.85 * sm(0.4, 0.62, fbm(beta=2.2, seed=419)); lit = 0.76 + (lit - lit.mean()) * felt      # the courses are felt only where the lime is thin
    brush = fbm(beta=1.6, seed=415, aniso=(0.5, 5.0))
    lime = np.stack([212 * np.ones((N, N)), 204 * np.ones((N, N)), 188 * np.ones((N, N))], 2) * ((0.6 + 0.52 * lit) * (0.78 + 0.34 * w2) * (0.93 + 0.12 * brush))[:, :, None]
    pal = np.array([(142, 84, 62), (126, 74, 58), (154, 98, 72), (112, 70, 58)], np.float32)[np.random.default_rng(416).integers(0, 4, rows * 8)][idx]
    bare = (pal * brick[:, :, None] + np.array([150, 140, 122], np.float32) * (1 - brick[:, :, None])) * (0.6 + 0.6 * lit)[:, :, None]
    m = fbm(beta=2.3, seed=417) + 0.12 * (w3 - 0.5); e = sm(0.735, 0.75, m); rim = sm(0.70, 0.735, m) * (1 - e)
    c = lime * (1 - e)[:, :, None] + bare * e[:, :, None] * 0.9; c *= (1 + 0.1 * rim)[:, :, None]
    c *= (1 - 0.35 * sm(0.75, 0.752, m) * (1 - sm(0.752, 0.775, m)))[:, :, None]          # the shadow under the lip of the lime
    grey = sm(0.5, 0.8, fbm(beta=2.4, seed=418, aniso=(5.0, 0.6))); c = c * (1 - 0.2 * grey[:, :, None]) + np.array([132, 134, 126], np.float32) * 0.2 * grey[:, :, None]
    return np.clip(c, 0, 255).astype(np.uint8)


def tex_tile():
    """a roof of hollow clay tiles: columns of round covers over channels, each course a lip of shadow"""
    yy, xx = np.mgrid[0:N, 0:N]; cols, rows = 8, 6; u = (xx / N * cols) % 1.0; w = fbm(beta=1.8, seed=421); w2 = fbm(beta=1.2, seed=422)
    cov = np.abs(u - 0.5) < 0.31; ci = (xx * cols // N).astype(int); jit = np.where(cov, per(ci, cols, -0.06, 0.06, 423), per(ci, cols, -0.05, 0.05, 424))
    v = (yy / N * rows + jit + np.where(cov, 0.0, 0.5) + 0.02 * (w2 - 0.5)) ; ri = np.floor(v).astype(int) % rows; f = v - np.floor(v)        # f: 0 = top of a tile, 1 = its lower lip
    idx = ri * cols * 2 + ci * 2 + cov
    prof = np.where(cov, np.sqrt(np.clip(1 - ((u - 0.5) / 0.31) ** 2, 0, 1)), 0.0); side = np.where(cov, 0.62 + 0.42 * prof + 0.12 * (0.5 - u), 0.34 + 0.2 * np.abs(((u + 0.5) % 1.0) - 0.5) * 2)
    lip = 1 - 0.55 * (1 - sm(0.0, 0.1, f)) + 0.22 * sm(0.86, 0.95, f)
    pal = np.array([(166, 100, 74), (152, 92, 70), (174, 114, 84), (142, 90, 74), (160, 108, 86), (134, 88, 74)], np.float32)[np.random.default_rng(425).integers(0, 6, rows * cols * 2)][idx]
    c = pal * (side * lip * (0.78 + 0.4 * w) * (0.9 + 0.2 * w2))[:, :, None]
    lich = sm(0.62, 0.74, fbm(beta=2.2, seed=426)) * 0.45; c = c * (1 - lich[:, :, None]) + np.array([112, 112, 92], np.float32) * lich[:, :, None] * (side * lip)[:, :, None]
    return np.clip(c, 0, 255).astype(np.uint8)


def _slabs(rows, cols, pal, seed, joint, grout, wear=0.35, chip=0.5):
    """square laid tiles: each its own colour, slightly tilted, worn edges, chipped corners (PIECE 2, CONVENT-A)"""
    yy, xx = np.mgrid[0:N, 0:N]; h = N / rows; w = N / cols; r = (yy / h).astype(int); c = (xx / w).astype(int); idx = r * cols + c; K = rows * cols
    w1 = fbm(beta=1.7, seed=seed); w2 = fbm(beta=2.3, seed=seed + 1); w3 = fbm(beta=1.0, seed=seed + 2); w4 = fbm(beta=2.1, seed=seed + 3)
    lx = xx - c * w; ly = yy - r * h; fx = np.minimum(lx, w - lx) + (w3 - 0.5) * 2.4; fy = np.minimum(ly, h - ly) + (w3.T - 0.5) * 2.4
    e = np.minimum(fx, fy) - chip * 9 * sm(0.62, 0.78, w4); face = sm(joint * 0.5, joint * 0.5 + 2.2, e); round_ = sm(0, 11, e)
    tx = per(idx, K, -0.1, 0.1, seed + 4); ty = per(idx, K, -0.1, 0.1, seed + 5); tilt = 1 + tx * (lx / w - 0.5) * 2 + ty * (ly / h - 0.5) * 2 + per(idx, K, -0.08, 0.08, seed + 6)
    base = pal(r, c, idx)
    k = (0.74 + 0.3 * round_) * tilt * (0.8 + 0.4 * w1) * (0.92 + 0.16 * w3); k *= 1 + wear * (sm(0.5, 0.7, w2) - 0.4) * 0.5
    crack = sm(0.012, 0.0, np.abs(fbm(beta=2.4, seed=seed + 7) - 0.5)) * (per(idx, K, 0, 1, seed + 8) > 0.8); k *= 1 - 0.45 * crack
    top = base * k[:, :, None]; g = np.array(grout, np.float32) * (0.7 + 0.5 * w1)[:, :, None]
    return np.clip(top * face[:, :, None] + g * (1 - face)[:, :, None], 0, 255).astype(np.uint8)


def tex_chess():
    """the convent's best floor: black slate and bone-white marble laid in squares, dulled by feet"""
    def pal(r, c, i):
        v = fbm(beta=1.9, seed=446, aniso=(1.0, 3.0)); vein = sm(0.03, 0.0, np.abs(v - 0.5)); odd = ((r + c) % 2)[:, :, None]
        a = np.array([186, 180, 166], np.float32) * (1 - 0.22 * vein)[:, :, None]; b = np.array([50, 50, 58], np.float32) * (1 + 0.5 * vein)[:, :, None]
        return a * odd + b * (1 - odd)
    return _slabs(6, 6, pal, 440, 1.6, (62, 58, 54), 0.5, 0.35)


def tex_quarry():
    """square floor tiles of burnt clay, uneven, pale with lime dust in the joints"""
    P = np.array([(146, 92, 66), (132, 84, 64), (158, 106, 78), (122, 80, 66), (150, 100, 80), (138, 98, 76)], np.float32); pick = np.random.default_rng(457).integers(0, 6, 64)
    return _slabs(8, 8, lambda r, c, i: P[pick[i]], 450, 3.4, (112, 100, 86), 0.4, 0.55)


def seam_ratio(a):
    """how visible would the wrap seam be: (difference across the seam) / (difference between neighbouring pixels inside), per axis (x, y)"""
    return (np.abs(a[:, 0] - a[:, -1]).mean() / max(1e-6, np.abs(a[:, 1:] - a[:, :-1]).mean()), np.abs(a[0] - a[-1]).mean() / max(1e-6, np.abs(a[1:] - a[:-1]).mean()))


def make_tile(path, n=N, cross=1.35):
    """a generated / painted square -> a tiling one, WITHOUT ghosting structured patterns (courses, slates, slabs):
       1. flatten the slow brightness drift (a tile with a bright corner shows its repeat at once)
       2. per axis: if the square already nearly tiles (seam ratio <= 1.35: the generator was asked for a tileable picture) only the small step across
          the seam is spread over a band (offset correction: no second copy is mixed in, so no double edges);
          else the edge band is cross-faded with the half-offset copy along a noisy line, then the same correction.
       cross = that limit: a picture that does tile but has its joint ON the edge (k_block: 2.08) must not be cross-faded (it got half joints of its own copy)."""
    a = np.array(Image.open(path).convert('RGB').resize((n, n), Image.LANCZOS)).astype(np.float32)
    low = np.array(Image.fromarray(a.astype(np.uint8)).filter(ImageFilter.GaussianBlur(n / 5))).astype(np.float32)
    a = a - low + low.mean((0, 1), keepdims=True)
    rx, ry = seam_ratio(a)
    yy, xx = np.mgrid[0:n, 0:n] / n; nz = (fbm(beta=2.0, seed=5) - 0.5) * 0.08
    if rx > cross:
        b = np.roll(a, n // 2, 1); w = sm(0.03, 0.16, np.minimum(xx, 1 - xx) + nz)[:, :, None]; a = a * w + b * (1 - w)
    if ry > cross:
        b = np.roll(a, n // 2, 0); w = sm(0.03, 0.16, np.minimum(yy, 1 - yy) + nz.T)[:, :, None]; a = a * w + b * (1 - w)
    m = n // 16; ramp = (1 - (np.arange(m) + 0.5) / m) ** 2 * 0.5   # 0.5 at the seam -> 0
    d = a[:, 0] - a[:, -1]; d = np.array(Image.fromarray(np.clip(d[:, None, :] + 128, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3))).astype(np.float32)[:, 0, :] - 128   # the step, smoothed along the seam (keeps grain)
    for i in range(m): a[:, i] -= d * ramp[i]; a[:, n - 1 - i] += d * ramp[i]
    d = a[0] - a[-1]; d = np.array(Image.fromarray(np.clip(d[None, :, :] + 128, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3))).astype(np.float32)[0] - 128
    for i in range(m): a[i] -= d * ramp[i]; a[n - 1 - i] += d * ramp[i]
    return np.clip(a, 0, 255).astype(np.uint8), (rx, ry), seam_ratio(a)


def to_night(a, ref, hue=0.75, contrast=1.0, sat=1.0, calm=0.0):
    """colour and brightness of a generated square matched to the texture it replaces (ref = that texture's mean r, g, b): the material tints and the
       baked night light were tuned for those means, so walls keep their brightness (pale plaster and ashlar would glow) and both eras keep their mood.
       hue = how far the mean colour moves to ref (1 = exactly), contrast / sat = local contrast and saturation kept, calm = limit on outliers."""
    a = a.astype(np.float32); mean = a.mean((0, 1)); g = a.mean(2, keepdims=True); a = g + (a - g) * sat
    ref = np.array(ref, np.float32); lum = lambda c: 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]
    own = mean * (lum(ref) / max(1.0, lum(mean)))                       # own hue at the reference brightness
    target = own + (ref - own) * hue
    k = lum(ref) / max(1.0, lum(mean))                                  # darker texture: its contrast shrinks with it
    d = (a - a.mean((0, 1))) * contrast * min(1.0, k * 1.15)
    if calm:   # one-off marks (a chipped patch, one pale slate) show the repeat as a grid of dots: squeeze what sticks out more than calm x sigma
        sg = d.std() * calm; d = np.tanh(d / (2 * sg)) * 2 * sg
    return np.clip(d + target, 0, 255).astype(np.uint8)


# generated squares (image model, 1024 px) kept as tools/v2/world_src/tex/<name>.webp -> tiled, graded to the night palette. ref = mean colour of the texture replaced.
SRC = 'tools/v2/world_src/tex'
GEN = {
    'k_ashlar': dict(ref=(110, 112, 120), hue=0.8, contrast=1.05, sat=0.8),
    'k_plaster': dict(ref=(186, 172, 145), hue=0.7, contrast=1.3, sat=0.9, calm=1.1),
    'k_slate': dict(ref=(76, 84, 105), hue=0.7, contrast=1.1, sat=0.9, calm=1.4),
    'k_flag': dict(ref=(118, 116, 116), hue=0.75, contrast=1.0, sat=0.75),
    'k_rubble': dict(ref=(112, 108, 104), hue=0.7, contrast=0.95, sat=0.7),
    'k_thatch': dict(ref=(112, 98, 64), hue=0.7, contrast=1.0, sat=0.9),
    'k_block': dict(ref=(98, 100, 100), hue=0.8, contrast=1.35, sat=0.9, calm=2.2, cross=9, joints=(127, 256, 385)),     # STONE (12-23): the large squared blocks of steps, low walls, plinths, buttresses and copings - in place of v1's flat painted tile (assets/tex/tex_castle_stone)
}
# tried in game and NOT taken (the procedural / v1-derived texture is as good): k_cobble k_cobworn k_soil. Not tried (no area uses them yet): k_cellar k_planks k_cobble2 (its fan pattern does not repeat vertically).


def edge_joint(t, rows, w=7):
    """a wall picture whose bed joint fell exactly on its edge loses it there (half a line above, half below): the joint is laid over the edge again - the middle one of
       the wall's other bed joints at every column (so the ends of upright joints do not come along), as a factor on what is there"""
    a = t.astype(np.float32); low = np.array(Image.fromarray(t).filter(ImageFilter.GaussianBlur(14))).astype(np.float32) + 1; g = a / low
    q = np.median(np.stack([np.take(g, np.arange(r - w, r + w + 1), axis=0) for r in rows]), 0); f = np.clip(1.4 - np.abs(np.arange(-w, w + 1)) / w * 1.4, 0, 1)[:, None, None]
    for i, y in enumerate(range(-w, w + 1)): a[y % N] = a[y % N] * (1 - f[i]) + low[y % N] * q[i] * f[i]
    return np.clip(a, 0, 255).astype(np.uint8)


def tex_gen(name):
    g = dict(GEN[name]); t, before, after = make_tile(os.path.join(SRC, name + '.webp'), cross=g.pop('cross', 1.35)); J = g.pop('joints', None)
    if J: t = edge_joint(t, J)
    print(f'  {name}: seam ratio x {before[0]:.2f} y {before[1]:.2f} -> {after[0]:.2f} {after[1]:.2f}')
    return to_night(t, **g)


TEX = {'k_cobble': tex_cobble, 'k_cobble2': tex_cobble2, 'k_cobworn': tex_cobworn, 'k_rubble': tex_rubble, 'k_thatch': tex_thatch, 'k_soil': tex_soil,
       'k_cellar': tex_cellar, 'k_planks': tex_planks, 'k_bone': tex_bone,
       'k_sod': tex_sod, 'k_lime': tex_lime, 'k_tile': tex_tile, 'k_chess': tex_chess, 'k_quarry': tex_quarry}
PROC = dict(TEX)                                                  # the procedural versions stay callable: --proc k_rubble
for _k in GEN: TEX[_k] = (lambda k: (lambda: tex_gen(k)))(_k)     # default: a generated square replaces the procedural texture of the same name


def save(name, arr):
    im = Image.fromarray(arr); q = 84; os.makedirs(OUT, exist_ok=True); p = os.path.join(OUT, name + '.webp')
    while True:
        im.save(p, 'WEBP', quality=q, method=6)
        if os.path.getsize(p) <= 160 * 1024 or q <= 40: break
        q -= 8
    print(f'{name}: {os.path.getsize(p) // 1024} KB (q{q})')
    return im


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--only'); ap.add_argument('--sheet'); ap.add_argument('--from', dest='src'); ap.add_argument('--name'); ap.add_argument('--out'); ap.add_argument('--proc', default='')
    A = ap.parse_args(); ims = {}
    if A.out: OUT = A.out
    for k in [x for x in A.proc.split(',') if x]: TEX[k] = PROC[k]
    if A.src:
        t = make_tile(A.src)[0]; ims[A.name] = save(A.name, to_night(t, **{k: v for k, v in GEN[A.name].items() if k not in ('cross', 'joints')}) if A.name in GEN else t)
    else:
        for k, f in TEX.items():
            if A.only and k not in A.only.split(','): continue
            ims[k] = save(k, f())
    if A.sheet:   # 3x3 repeats of each, to judge the tiling by eye
        names = list(ims); S = 384; sheet = Image.new('RGB', (S * min(5, len(names)), S * ((len(names) + 4) // 5)))
        for i, k in enumerate(names):
            t = ims[k].resize((S // 3, S // 3), Image.LANCZOS)
            for a in range(3):
                for b in range(3): sheet.paste(t, ((i % 5) * S + a * (S // 3), (i // 5) * S + b * (S // 3)))
        sheet.save(A.sheet); print('sheet', A.sheet)
