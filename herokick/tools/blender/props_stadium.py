#!/usr/bin/env python3
"""props_stadium.py - SET "stadium": crowd structures for the STADIUM_SPEC crowd (4.1).

    /opt/hk-venv/bin/python herokick/tools/blender/props_stadium.py                # build everything
    /opt/hk-venv/bin/python herokick/tools/blender/props_stadium.py stand_upper    # only these ids

Writes herokick/assets/props/<id>.glb and herokick/assets/props/index.stadium.json.
Placement is code-side (src/gfx/stage/crowd.js): stand_upper sits on every stand matrix (grass/ice/palace),
stand_corner at the two far corners of grass. Seat rows here must match crowd.js UPPER_ROWS / CORNER_ROWS:
  upper : seat top y 7.8 + 0.62 k, seat centre z -3.0 - 0.95 k (k = 0..5), blocks x [-5.5,-0.5] [0.5,5.5]
  corner: seat top y 1.2 + 0.5 k,  seat centre z 1.48 - 0.9 k (k = 0..3), trapezoid half width 2.35 -> 3.43
Same authoring rules as build_kit.py (game space, +Z front, vertex colour 'hk_vc', no textures).
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import hk_lowpoly as hk  # noqa: E402
from hk_lowpoly import LowPoly, tone  # noqa: E402

OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'assets', 'props'))
INDEX = os.path.join(OUT, 'index.stadium.json')

CREAM = '#ffe9c4'
SAND = '#ecd9b4'
RED = '#e23b2e'
RED_D = '#b3261f'
ORANGE = '#f5821f'
YELLOW = '#ffd84a'
NAVY = '#24365e'
NAVY_D = '#172443'
NAVY_L = '#35508a'
SKY = '#8fd3ee'
CONC = '#d2c5b0'
CONC_D = '#a9998a'
TEAL = '#1fa6a0'


def seats_row(lp, ty, zb, x0, x1, c, seat_h=0.30, back_h=0.64):
    """one seat strip: top, front and backrest front (the fans hide most of it)."""
    z_back, z_front = zb + 0.15, zb + 0.52
    ys, yt = ty + seat_h, ty + back_h
    lp.quad((x0, ys, z_front), (x1, ys, z_front), (x1, ys, z_back), (x0, ys, z_back), tone(c, 1.06))
    lp.quad((x0, ty, z_front), (x1, ty, z_front), (x1, ys, z_front), (x0, ys, z_front), tone(c, 0.8))
    lp.quad((x0, ys, z_back), (x1, ys, z_back), (x1, yt, z_back), (x0, yt, z_back), c)


# ---------------------------------------------------------------------------
# upper tier: sits on the stand matrix, behind/above the lower stand roof
# ---------------------------------------------------------------------------
def build_stand_upper():
    lp = LowPoly()
    HW = 6.0
    N, TY0, RISE, TREAD = 6, 7.5, 0.62, 0.95
    ZF = -2.0                                  # front face (just behind the lower back wall at -1.9)
    zb = [-3.33 - TREAD * i for i in range(N)]  # back edge of tread i
    zwall0, zwall1, ytop = zb[-1], zb[-1] - 0.32, TY0 + RISE * (N - 1) + 1.6
    prof = [(zwall1, 0.0), (ZF, 0.0), (ZF, TY0)]
    for i in range(N):
        ty = TY0 + RISE * i
        prof.append((zb[i], ty))
        if i < N - 1:
            prof.append((zb[i], ty + RISE))
    prof += [(zwall0, ytop), (zwall1, ytop)]
    # edges: bottom, front face, (tread, riser) * ..., last tread, back wall inner, top, back outer
    ranges = [(-HW, -5.5, 1), (-5.5, -0.5, 0), (-0.5, 0.5, 1), (0.5, 5.5, 0), (5.5, HW, 1)]
    for (x0, x1, aisle) in ranges:
        cols = [None, NAVY_D]
        for i in range(N):
            cols.append(CONC)
            if i < N - 1:
                cols.append(YELLOW if aisle else CONC_D)
        cols += [NAVY_L, CREAM, NAVY]
        lp.extrude_x(prof, x0, x1, CONC, cols=cols, cap0=(x0 == -HW), cap1=(x1 == HW), cap_col=tone(NAVY, 0.9))
    # seats (two-tone mosaic per block)
    for i in range(N):
        ty = TY0 + RISE * i
        for k, (x0, x1) in enumerate(((-5.5, -0.5), (0.5, 5.5))):
            seats_row(lp, ty, zb[i], x0, x1, RED if (i + k) % 3 else CREAM)
    # front face: dark base, cream stripe, hospitality windows, red parapet rail
    zf = ZF + 0.02
    lp.quad((-HW, 5.6, zf), (HW, 5.6, zf), (HW, 5.78, zf), (-HW, 5.78, zf), CREAM)
    for k in range(6):
        x0 = -HW + 0.3 + k * 2.0
        lp.quad((x0, 6.05, zf + 0.01), (x0 + 1.4, 6.05, zf + 0.01), (x0 + 1.4, 7.05, zf + 0.01), (x0, 7.05, zf + 0.01),
                [tone(SKY, 0.78), tone(SKY, 0.78), tone(SKY, 1.1), tone(SKY, 1.0)], shade=0)
    lp.box((-HW, TY0, ZF - 0.16), (HW, TY0 + 0.62, ZF + 0.02), RED, skip='-y', cols={'+y': ORANGE, '-z': RED_D, '+z': RED})
    # back wall crown: coloured fascia band on the inside face
    zi = zwall0 + 0.02
    lp.quad((HW, ytop - 0.55, zi), (-HW, ytop - 0.55, zi), (-HW, ytop - 0.2, zi), (HW, ytop - 0.2, zi), TEAL)
    lp.box((-HW, ytop, zwall1 - 0.04), (HW, ytop + 0.18, zwall0 + 0.06), RED, skip='-y', cols={'+y': ORANGE})
    meta = {'seatRows': [{'y': round(TY0 + 0.3 + RISE * i, 3), 'z': round(zb[i] + 0.33, 3)} for i in range(N)],
            'seatBlocksX': [[-5.5, -0.5], [0.5, 5.5]]}
    return lp, None, meta


# ---------------------------------------------------------------------------
# corner terrace: open trapezoid wedge, lower-stand tier profile, no roof
# ---------------------------------------------------------------------------
def build_stand_corner():
    lp = LowPoly()
    TIERS, TREAD, RISE, Y0, ZF = 4, 0.9, 0.5, 0.9, 2.05
    zback = ZF - TREAD * TIERS                 # -1.55

    def hw(z):
        return 2.35 + (ZF - z) * 0.3

    prof = [(ZF, 0.0), (ZF, Y0)]
    for i in range(TIERS):
        ty = Y0 + RISE * i
        z_i = ZF - TREAD * (i + 1)
        prof.append((z_i, ty))
        if i < TIERS - 1:
            prof.append((z_i, ty + RISE))
    for a in range(len(prof) - 1):
        (za, ya), (zb_, yb) = prof[a], prof[a + 1]
        flat = abs(ya - yb) < 1e-6
        if a == 0:
            col, want = CONC_D, (0, 0, 1)
        elif flat:
            col, want = CONC, (0, 1, 0)
        else:
            col, want = CONC_D, (0, 0, 1)
        lp.face([(-hw(za), ya, za), (hw(za), ya, za), (hw(zb_), yb, zb_), (-hw(zb_), yb, zb_)], col, want=want)
    # side walls (planar: x is linear in z)
    for sx in (-1, 1):
        pts = [(sx * hw(z), y, z) for (z, y) in prof] + [(sx * hw(zback), 0.0, zback)]
        lp.face(pts, tone(NAVY, 0.9), want=(sx, 0, 0))
    # seats
    for i in range(TIERS):
        ty = Y0 + RISE * i
        z_i = ZF - TREAD * (i + 1)
        w = hw(z_i + 0.33) - 0.08
        seats_row(lp, ty, z_i, -w, w, RED if i % 2 == 0 else tone(RED, 0.88))
    # back wall with a rail
    yt = Y0 + RISE * (TIERS - 1)
    wb, wt = hw(zback), hw(zback) + 0.1
    lp.box((-wb, 0.0, zback - 0.3), (wb, yt + 1.0, zback), NAVY, skip='-y', cols={'+y': CREAM, '+z': NAVY_L, '-z': NAVY_D})
    lp.box((-wt, yt + 1.0, zback - 0.34), (wt, yt + 1.16, zback + 0.04), RED, skip='-y', cols={'+y': ORANGE})
    # front parapet with a cap rail and a sponsor-less banner block
    hf = hw(ZF)
    lp.box((-hf, 0.0, ZF), (hf, 1.1, ZF + 0.15), CREAM, skip='-y -z', cols={'+y': CREAM})
    lp.box((-hf - 0.04, 1.1, ZF - 0.04), (hf + 0.04, 1.26, ZF + 0.19), RED, skip='-y', cols={'+y': ORANGE, '-z': RED_D})
    lp.quad((-hf + 0.3, 0.36, ZF + 0.16), (hf - 0.3, 0.36, ZF + 0.16), (hf - 0.3, 0.92, ZF + 0.16),
            (-hf + 0.3, 0.92, ZF + 0.16), NAVY)
    lp.quad((-hf + 0.6, 0.52, ZF + 0.17), (0.2, 0.52, ZF + 0.17), (0.6, 0.78, ZF + 0.17), (-hf + 0.9, 0.78, ZF + 0.17), YELLOW)
    meta = {'seatRows': [{'y': round(Y0 + 0.3 + RISE * i, 3), 'z': round(ZF - TREAD * (i + 1) + 0.33, 3),
                          'halfWidth': round(hw(ZF - TREAD * (i + 1) + 0.33) - 0.08, 3)} for i in range(TIERS)]}
    return lp, None, meta


PROPS = [
    ('stand_upper', build_stand_upper, 900,
     'Upper tier module 12 m wide that sits on a stand matrix behind and above the lower stand roof: front face with '
     'hospitality windows, 6 terrace rows (seat tops y 7.8..10.9) with red/cream seat strips, yellow aisles, back wall '
     'to 12.7 m with a teal crown band. Fans are drawn by code (crowd.js).', 'ground-centre'),
    ('stand_corner', build_stand_corner, 500,
     'Open corner terrace: trapezoid wedge (front half width 2.35 m, back 3.43 m) with the lower stand tier profile, '
     '4 seat rows, navy side walls, low back wall with a rail, cream parapet. Fans are drawn by code.', 'ground-centre'),
]


def build_one(pid, fn, budget, desc, anchor):
    hk.reset_scene()
    lp, emit, meta = fn()
    ob = lp.to_object(pid, emit_color=emit)
    path = os.path.join(OUT, pid + '.glb')
    hk.export_glb(ob, path)
    info = hk.check_glb(path, max_tris=budget)
    entry = {'id': pid, 'file': 'assets/props/%s.glb' % pid, 'tris': info['tris'], 'size': info['size'],
             'theme': 'any', 'desc': desc, 'anchor': anchor, 'emissive': info['emissive'],
             'budget': budget, 'bbox': {'min': info['min'], 'max': info['max']}, 'meta': meta}
    print('BUILT %-13s tris %4d / %4d  size %s' % (pid, info['tris'], budget, info['size']))
    return entry


def main(argv):
    want = set(argv)
    old = {}
    if os.path.exists(INDEX):
        try:
            old = {e['id']: e for e in json.load(open(INDEX))['props']}
        except Exception:
            old = {}
    props = []
    for (pid, fn, budget, desc, anchor) in PROPS:
        if want and pid not in want:
            if pid in old:
                props.append(old[pid])
            continue
        props.append(build_one(pid, fn, budget, desc, anchor))
    with open(INDEX, 'w') as fh:
        json.dump({'set': 'stadium', 'props': props}, fh, indent=1, ensure_ascii=False)
        fh.write('\n')
    print('WROTE', INDEX, len(props), 'props')


if __name__ == '__main__':
    main(sys.argv[1:])
