#!/usr/bin/env python3
"""UI lane: turn the generated emblem images (bright engraved silver / crystal on pure black) into one small atlas.

    python3 tools/v2/ui_atlas.py [--raw /tmp/claude-0/v2/ui/gen/raw] [--preview /tmp/claude-0/v2/ui/atlas_preview.png]

Sources: the raw 1024 px PNGs from the generation jobs (tools/higgsfield/manifest_ui.json) if --raw has them,
otherwise the compact copies kept in tools/v2/ui_src/*.webp (written by this script the first time it sees the raws).
Output: assets/v2/ui/gem/atlas.webp + atlas.json  ({size:[W,H], sprites:{name:[x,y,w,h]}}).

Per image: luminance -> alpha (so the scene shows through the dark parts), colour un-premultiplied, then a baked
dark shade under it (inside the silhouette + a soft halo) so the emblem still reads over a bright lamp.
"""
import argparse, json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC_KEEP = os.path.join(ROOT, 'tools', 'v2', 'ui_src')
OUT_DIR = os.path.join(ROOT, 'assets', 'v2', 'ui', 'gem')
SHADE_RGB = np.array([7, 9, 20], dtype=np.float32)

# name: (source file stem, box w, box h, mode)   mode: solid = shade inside the silhouette + halo, line = halo only
SPRITES = [
    ('attack', 'attack_b', 144, 144, 'solid'), ('jump', 'jump', 144, 144, 'solid'), ('roll', 'roll', 144, 144, 'solid'),
    ('guard', 'guard', 144, 144, 'solid'), ('hook', 'skill_hook_b', 144, 144, 'solid'), ('call', 'skill_call', 144, 144, 'solid'),
    ('bell', 'bell_short', 144, 144, 'solid'), ('bell_long', 'bell_long', 144, 144, 'solid'), ('next', 'next_target', 128, 128, 'solid'),
    ('pause', 'pause', 112, 112, 'solid'), ('interact', 'interact', 128, 128, 'solid'),
    ('pouch', 'pouch', 96, 96, 'solid'), ('resume', 'menu_resume', 96, 96, 'solid'), ('settings', 'menu_settings', 96, 96, 'solid'), ('leave', 'menu_leave', 96, 96, 'solid'),
    ('cell', 'res_cell', 52, 108, 'solid'), ('moon', 'moon_full', 96, 96, 'solid'),
    ('night_now', 'night_now', 128, 128, 'solid'), ('night_past', 'night_past', 128, 128, 'solid'),
    ('lock', 'lock_ring', 200, 200, 'line'), ('orn_div', 'orn_divider', 480, 64, 'line'),
    ('orn_boss', 'orn_boss', 420, 120, 'solid'), ('orn_corner', 'orn_corner', 128, 128, 'line'),
]
SPRITES += [('burst', 'burst', 144, 144, 'thing')]   # 2026-12-23: the button of the hunter's great blow 「만월의 종」 (the moon, the bell, the lash)
# 2026-12-23: the second half of the family. Until then these were small pictures drawn in code (src/v2/ui/icons.js: flat colours, a thick white line) beside the engraved ones, and
# the interface looked like two games. Their names in the atlas are i_<name of icons.js>; icons.js draws the painted one when the atlas is there and its own drawing when it is not.
# mode thing: a story item in the colours of its own material - its body is filled, so that dark iron, rust and feathers stay dark things and do not let the panel through.
# The box is as large as the picture is ever shown (the cards of a choice show theirs near 190 px).
SPRITES += [('i_' + n, 'i_' + n, b, b, 'solid') for n, b in (('lantern', 144), ('staff', 144), ('again', 96), ('draught', 128), ('coin', 96))]
# 2026-12-24: book, map and bag stand side by side as small round buttons and were all the same silver blue. What is made of paper, leather or cloth has the colour of paper, leather
# or cloth now (`material` below); metal stays silver.
SPRITES += [('i_' + n, 'i_' + n, b, b, 'thing') for n, b in (('book', 128), ('map', 128), ('bag', 112), ('letter', 128), ('pack', 112))]
SPRITES += [('i_' + n, 'i_' + n, b, b, 'thing') for n, b in (
    ('key_silver', 192), ('key_iron', 192), ('statue', 192), ('crate', 192), ('stone_block', 192), ('wood_block', 192),
    ('shard', 128), ('knot', 128), ('notice', 128), ('slip', 128), ('key_rust', 128), ('bread', 128), ('chisel', 128), ('handbell', 128), ('knell', 128), ('feather', 128), ('oil', 128), ('guide', 128))]

# 2026-12-24, piece 4: the hammer, the shield with the half sun, the fire-pot, drawn from the game's own things (tools/v2/ui_render3d.py). They have a sheet of
# their own (atlas4.webp + src/v2/ui/atlas_map4.js), loaded only in a game of piece 4: the first sheet stays the same file to the byte
NEW4 = [('i_hammer', 192), ('i_shield_sun', 144), ('i_firepot', 192)]


def load(stem, raw_dir):
    p = os.path.join(raw_dir, stem + '.png') if raw_dir else None
    keep = os.path.join(SRC_KEEP, stem + '.webp')
    if p and os.path.exists(p):
        im = Image.open(p).convert('RGB')
        if not os.path.exists(keep):
            os.makedirs(SRC_KEEP, exist_ok=True)
            k = im.copy(); k.thumbnail((640, 640), Image.LANCZOS); k.save(keep, 'WEBP', quality=93, method=6)
        return im
    if os.path.exists(keep):
        im = Image.open(keep).convert('RGB')
        return im.resize((im.width * 1024 // max(im.size), im.height * 1024 // max(im.size)), Image.LANCZOS)
    sys.exit('missing source image: ' + stem)


PAPER = [(0.0, (30, 20, 12)), (0.22, (104, 72, 40)), (0.5, (190, 150, 96)), (0.75, (236, 208, 156)), (1.0, (255, 246, 222))]
IVORY = [(0.0, (34, 28, 22)), (0.25, (116, 98, 76)), (0.5, (204, 186, 152)), (0.75, (244, 232, 204)), (1.0, (255, 252, 240))]
LEATHER = [(0.0, (22, 11, 6)), (0.25, (92, 46, 22)), (0.55, (166, 92, 44)), (0.8, (222, 150, 84)), (1.0, (255, 226, 176))]
CANVAS = [(0.0, (16, 18, 10)), (0.25, (66, 68, 36)), (0.55, (128, 128, 74)), (0.8, (190, 184, 122)), (1.0, (244, 236, 190))]
CRIMSON = [(0.0, (30, 4, 6)), (0.25, (116, 14, 20)), (0.55, (196, 36, 36)), (0.8, (244, 104, 84)), (1.0, (255, 214, 196))]
GOLD = [(0.0, (60, 32, 4)), (0.3, (176, 112, 26)), (0.6, (244, 190, 70)), (0.85, (255, 232, 150)), (1.0, (255, 252, 228))]


def tone(rgb, stops, gain=1.0, soft=0.0):
    """the light and dark of a picture in the colours of another material; soft: how much of the glitter of the cut glass is smoothed away (leather and paper have none)"""
    L = (rgb @ np.array([0.30, 0.59, 0.11], dtype=np.float32)) / 255.0
    if soft:
        w = (L > 0.03).astype(np.float32); s = max(rgb.shape[:2]) / 1024.0; B = ndi.gaussian_filter(L * w, 26 * s) / np.maximum(ndi.gaussian_filter(w, 26 * s), 0.05); L = L * (1 - soft) + B * soft
    L = np.clip(L * gain, 0, 1)
    xs = [q[0] for q in stops]
    return np.dstack([np.interp(L, xs, [q[1][k] for q in stops]) for k in range(3)]).astype(np.float32)


def material(name, rgb):
    mx, mn = rgb.max(axis=2), rgb.min(axis=2); sat = (mx - mn) / np.maximum(mx, 1.0)
    red = np.clip((rgb[..., 0] - rgb[..., 2] * 1.15) / 30.0, 0, 1)[..., None]                    # rubies and sealing wax keep their own colour
    blue = ndi.gaussian_filter(np.clip((sat - (0.36 if name == 'i_book' else 0.24)) / 0.12, 0, 1).astype(np.float32), 1.6)[..., None]   # crystal: what was cut from blue glass
    if name in ('i_bag', 'i_pack', 'i_letter'):   # the white glints on the cut faces belong to the crystal too: bright and close to blue
        near = ndi.gaussian_filter(blue[..., 0], 13.0 * max(rgb.shape[:2]) / 1024.0); blue = np.maximum(blue[..., 0], np.clip((mx - 178.0) / 30.0, 0, 1) * np.clip((near - 0.34) / 0.16, 0, 1))
        blue = ndi.gaussian_filter(blue.astype(np.float32), 1.4)[..., None]
        rgb = rgb * np.clip((ndi.gaussian_filter(mx, 1.0) - 34.0) / 40.0, 0.0, 1)[..., None]   # leather and paper do not glow: the blue haze round the glass goes
        mx = rgb.max(axis=2)
    lit = np.clip(mx / 26.0, 0, 1)[..., None]
    if name == 'i_map': out = tone(rgb, PAPER, 1.12)
    elif name == 'i_book': out = tone(rgb, IVORY, 1.22) * (1 - blue) + tone(rgb, CRIMSON, 1.15) * blue
    elif name == 'i_letter': out = rgb * 1.08 * (1 - blue) + tone(rgb, IVORY, 1.1, 0.72) * blue
    elif name == 'i_bag': out = rgb * 1.12 * (1 - blue) + tone(rgb, LEATHER, 0.94, 0.8) * blue
    elif name == 'i_pack': out = rgb * 1.12 * (1 - blue) + tone(rgb, CANVAS, 0.95, 0.78) * blue
    elif name == 'interact':   # the hand of the prompts: brighter, under a golden star
        star = np.zeros_like(lit); h = rgb.shape[0]; star[:int(h * 0.385)] = 1.0; x = np.arange(rgb.shape[1])[None, :, None] / rgb.shape[1]; star = star * (x > 0.375) * (x < 0.645)
        k = np.clip(rgb * 1.24 + 5.0, 0, 255); out = k * (1 - star) + tone(rgb, GOLD, 1.3) * star; return out * lit + rgb * (1 - lit)
    else: return rgb
    return np.clip((out * (1 - red) + rgb * 1.1 * red) * lit + rgb * (1 - lit), 0, 255).astype(np.float32)


def to_rgba(rgb, mode, shade=1.0):
    """rgb: float32 HxWx3 0..255 on black -> straight-alpha RGBA float (0..255, alpha 0..1) with the baked shade."""
    m = rgb.max(axis=2)
    a = np.clip((m - 14.0) / (112.0 - 14.0), 0, 1) ** 0.85
    col = np.clip(rgb / np.maximum(a, 0.22)[..., None], 0, 255)
    s = max(rgb.shape[0], rgb.shape[1]) / 1024.0
    body = a > 0.22
    halo = ndi.gaussian_filter(np.maximum(a, body).astype(np.float32), 11 * s)
    under = np.clip(halo * 1.25, 0, 1) * 0.42
    if mode == 'solid':
        sil = ndi.binary_closing(body, iterations=max(1, int(7 * s)))
        inside = ndi.gaussian_filter(sil.astype(np.float32), 2.2 * s)
        under = np.maximum(under, inside * 0.58)
    under *= shade
    if mode == 'thing':   # the whole body of the thing covers what is behind it (its own colour stays as it was painted)
        fill = ndi.gaussian_filter(ndi.binary_erosion(ndi.binary_closing(m > 26, iterations=max(1, int(4 * s))), iterations=1).astype(np.float32), 1.1 * s)
        L = float((rgb.mean(axis=2) * fill).sum() / max(1.0, fill.sum())); rgb = np.clip(rgb * min(1.65, max(1.0, 96.0 / max(1.0, L))), 0, 255)   # dark iron and feathers: bright enough for a dark panel
        a = np.maximum(a, fill * 0.97); col = np.clip(rgb / np.maximum(a, 0.22)[..., None], 0, 255)
    oa = a + under * (1 - a)
    oc = (col * a[..., None] + SHADE_RGB * (under * (1 - a))[..., None]) / np.maximum(oa, 1e-4)[..., None]
    return oc, oa


def trim_fit(col, alpha, bw, bh, pad=2):
    ys, xs = np.where(alpha > 0.035)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    rgba = np.dstack([col[y0:y1, x0:x1], alpha[y0:y1, x0:x1, None] * 255]).clip(0, 255).astype(np.uint8)
    im = Image.fromarray(rgba, 'RGBA')
    k = min((bw - 2 * pad) / im.width, (bh - 2 * pad) / im.height)
    w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
    # premultiplied resize keeps dark fringes away
    arr = np.asarray(im).astype(np.float32); arr[..., :3] *= arr[..., 3:4] / 255.0
    pm = Image.fromarray(arr.clip(0, 255).astype(np.uint8), 'RGBA').resize((w, h), Image.LANCZOS)
    arr = np.asarray(pm).astype(np.float32); al = np.maximum(arr[..., 3:4], 1.0)
    arr[..., :3] = np.clip(arr[..., :3] * 255.0 / al, 0, 255)
    return Image.fromarray(arr.astype(np.uint8), 'RGBA')


def candle_parts(raw_dir):
    """candle_lit -> body (holder + wax + wick), flame (with its glow), dead body (cold and dim)."""
    rgb = np.asarray(load('candle_lit', raw_dir)).astype(np.float32)
    m = rgb.max(axis=2)
    wid = (m > 40).sum(axis=1)
    top = int(np.argmax(wid > 0))
    peak = top + int(np.argmax(wid[top:top + 260]))             # widest flame row
    neck = peak + int(np.argmin(wid[peak:peak + 160]))          # narrowest row under the flame = the wick
    cut = neck + 2
    flame = rgb.copy(); flame[cut + 6:] = 0
    fade = np.clip((cut + 6 - np.arange(rgb.shape[0])) / 14.0, 0, 1)[:, None, None]
    flame *= fade
    body = rgb.copy(); body[:cut - 4] = 0
    # the flame's warm spill on the wax stays (lit body); the dead body is grey-blue and dim
    grey = body.mean(axis=2, keepdims=True)
    dead = (grey * np.array([0.50, 0.55, 0.68], dtype=np.float32)).astype(np.float32)
    out = {}
    c, a = to_rgba(body, 'solid'); out['candle'] = trim_fit(c, a, 72, 112)
    c, a = to_rgba(dead, 'solid', 0.9); out['candle_dead'] = trim_fit(c, a, 72, 112)
    mf = flame.max(axis=2); fa = np.clip((mf - 10.0) / 150.0, 0, 1) ** 0.8
    fc = np.clip(flame / np.maximum(fa, 0.2)[..., None], 0, 255)
    out['flame'] = trim_fit(fc, fa, 72, 96, pad=1)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--raw', default='/tmp/claude-0/v2/ui/gen/raw')
    ap.add_argument('--preview', default='')
    ap.add_argument('--quality', type=int, default=88)
    args = ap.parse_args()
    raw = args.raw if os.path.isdir(args.raw) else None
    imgs = {}
    for name, stem, bw, bh, mode in SPRITES:
        rgb = material(name, np.asarray(load(stem, raw)).astype(np.float32))
        c, a = to_rgba(rgb, mode)
        imgs[name] = trim_fit(c, a, bw, bh)
    imgs.update(candle_parts(raw))
    # an empty gauge cell: the same crystal, cold and dark
    rgb = np.asarray(load('res_cell', raw)).astype(np.float32)
    grey = rgb.mean(axis=2, keepdims=True) * np.array([0.42, 0.46, 0.60], dtype=np.float32)
    c, a = to_rgba(grey.astype(np.float32), 'solid', 0.9); imgs['cell_empty'] = trim_fit(c, a, 52, 108)

    # shelf packing, tallest first
    order = sorted(imgs, key=lambda n: (-imgs[n].height, n))
    W = 1024; x = y = 0; rowh = 0; pos = {}
    for n in order:
        im = imgs[n]
        if x + im.width + 2 > W: x = 0; y += rowh + 2; rowh = 0
        pos[n] = (x, y); x += im.width + 2; rowh = max(rowh, im.height)
    H = y + rowh
    H = (H + 3) // 4 * 4
    atlas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    meta = {'size': [W, H], 'sprites': {}}
    for n in order:
        atlas.paste(imgs[n], pos[n]); meta['sprites'][n] = [pos[n][0], pos[n][1], imgs[n].width, imgs[n].height]
    os.makedirs(OUT_DIR, exist_ok=True)
    ap_ = os.path.join(OUT_DIR, 'atlas.webp')
    atlas.save(ap_, 'WEBP', quality=args.quality, method=6, alpha_quality=92)
    with open(os.path.join(OUT_DIR, 'atlas.json'), 'w') as f:
        json.dump(meta, f, separators=(',', ':'), sort_keys=True)
    # the same table as a module, so the game needs one request (the image) and no JSON fetch
    js = ('// GENERATED by tools/v2/ui_atlas.py - do not edit. Sprite rectangles of assets/v2/ui/gem/atlas.webp: name -> [x, y, w, h].\n'
          'export const ATLAS_W = %d, ATLAS_H = %d;\nexport const SPRITES = %s;\n' % (W, H, json.dumps(meta['sprites'], separators=(',', ':'), sort_keys=True)))
    with open(os.path.join(ROOT, 'src', 'v2', 'ui', 'atlas_map.js'), 'w') as f:
        f.write(js)
    ims = {n: trim_fit(*to_rgba(np.asarray(load(n, None)).astype(np.float32), 'thing'), b, b) for n, b in NEW4}; W4 = sum(im.width + 2 for im in ims.values()); H4 = max(im.height for im in ims.values()); sheet = Image.new('RGBA', (W4, H4), (0, 0, 0, 0)); x4 = 0; rows = {}
    for n, im in ims.items(): sheet.paste(im, (x4, 0)); rows[n] = [x4, 0, im.width, im.height, 1]; x4 += im.width + 2
    p4 = os.path.join(OUT_DIR, 'atlas4.webp'); sheet.save(p4, 'WEBP', quality=args.quality, method=6, alpha_quality=92); print('atlas4', W4, 'x', H4, os.path.getsize(p4), 'bytes')
    with open(os.path.join(ROOT, 'src', 'v2', 'ui', 'atlas_map4.js'), 'w') as f:
        f.write('// GENERATED by tools/v2/ui_atlas.py - do not edit. Sprites of assets/v2/ui/gem/atlas4.webp (piece 4): name -> [x, y, w, h, 1].\nexport const SPRITES4 = %s;\n' % json.dumps(rows, separators=(',', ':')))
    print('atlas', W, 'x', H, len(imgs), 'sprites,', os.path.getsize(ap_), 'bytes')
    if args.preview:
        for i, bg in enumerate([(210, 170, 110), (40, 44, 70)]):
            pv = Image.new('RGBA', (W, H), bg + (255,)); pv.alpha_composite(atlas)
            pv.convert('RGB').save(args.preview.replace('.png', f'_{i}.png'))


if __name__ == '__main__':
    main()
