#!/usr/bin/env python3
"""build_kit.py - SET "kit": theme-independent stadium kit for 풍운축구 (herokick).

    /opt/hk-venv/bin/python herokick/tools/blender/build_kit.py            # build everything
    /opt/hk-venv/bin/python herokick/tools/blender/build_kit.py goal fence # only these ids

Writes herokick/assets/props/<id>.glb and the section file
herokick/assets/props/index.kit.json (entries of ids that were not rebuilt are kept).

All geometry is authored in game / glTF space (+Y up, +Z = front, metres) with
hk_lowpoly.LowPoly; colour is per-corner vertex colour on 'hk_vc' (+ 'hk_emit'
for glowing parts). No textures, no UVs.
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import hk_lowpoly as hk  # noqa: E402  (imports bpy, which must come before mathutils)
from hk_lowpoly import EMIT, VC, LowPoly, RX, RY, RZ, S, T, mixc, tone  # noqa: E402,F401
from mathutils import Vector  # noqa: E402

OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'assets', 'props'))
INDEX = os.path.join(OUT, 'index.kit.json')

# ---------------------------------------------------------------------------
# palette (sRGB)
# ---------------------------------------------------------------------------
WHITE = '#f7f4ec'
CREAM = '#ffe9c4'
SAND = '#ecd9b4'
RED = '#e23b2e'
RED_D = '#b3261f'
ORANGE = '#f5821f'
AMBER = '#ffb627'
YELLOW = '#ffd84a'
TEAL = '#1fa6a0'
TEAL_D = '#15807f'
NAVY = '#24365e'
NAVY_D = '#172443'
NAVY_L = '#35508a'
SKY = '#8fd3ee'
STEEL = '#8794a6'
STEEL_L = '#b4bfcc'
STEEL_D = '#4b586b'
CONC = '#d2c5b0'
CONC_D = '#a9998a'
CONC_L = '#e6dccb'
CHAR = '#262a36'


def star_outline(cx, cy, r_out, r_in, n=5, rot=90.0):
    pts = []
    for i in range(n * 2):
        r = r_out if i % 2 == 0 else r_in
        a = math.radians(rot) + math.pi * i / n
        pts.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    return pts


# ---------------------------------------------------------------------------
# goal
# ---------------------------------------------------------------------------
def build_goal():
    lp = LowPoly()
    W, H, D, R = 5.5, 2.4, 2.0, 0.06
    px = W / 2 + R          # post centre x
    cy = H + R              # crossbar centre y
    side_cols = [WHITE, tone(WHITE, 0.965)]
    red_cols = [RED, tone(RED, 0.93)]

    def bar(p0, p1, col):
        cols = red_cols if col == RED else side_cols
        lp.prism(p0, p1, R, R, 8, col, cols=cols, cap0=False, cap1=False, across_flats=True)

    for sx in (-1, 1):
        x = sx * px
        # ground sleeve + post with two red bands
        lp.prism((x, 0, 0), (x, 0.16, 0), 0.095, R, 8, NAVY_D, cap0=False, cap1=False, across_flats=True,
                 cols=[NAVY_D, tone(NAVY_D, 1.25)])
        for (y0, y1, c) in ((0.16, 0.56, WHITE), (0.56, 0.68, RED), (0.68, 1.72, WHITE), (1.72, 1.84, RED),
                            (1.84, cy - 0.08, WHITE)):
            bar((x, y0, 0), (x, y1, 0), c)
        # corner joint
        lp.cbox((x, cy, 0), (0.16, 0.16, 0.16), RED, cols={'+y': tone(RED, 1.1)})
    # crossbar with four red bands
    xs = [-(px - 0.08), -2.12, -2.0, -0.97, -0.85, 0.85, 0.97, 2.0, 2.12, px - 0.08]
    for i in range(len(xs) - 1):
        bar((xs[i], cy, 0), (xs[i + 1], cy, 0), RED if i % 2 == 1 else WHITE)

    # back frame (thinner, steel) - a box so that any net inside 5.5 x 2.4 x 2.0 fits.
    # Bars end inside joint blocks so that no two faces are ever coplanar.
    t = 0.09
    zb = -(D + t / 2)
    fc = STEEL_L
    fd = tone(STEEL_L, 0.86)
    for sx in (-1, 1):
        x = sx * px
        lp.beam((x, cy, -0.07), (x, cy, zb), t, t, fc, cap0=False, cap1=False)                       # top side bar
        lp.beam((x, 0.05, zb), (x, cy, zb), t, t, fc, cap0=False, cap1=False)                        # rear upright
        lp.beam((x, t / 2, -0.05), (x, t / 2, zb), t, t, fd, cap0=False, cap1=False, cols={'-u': None})  # ground bar
        lp.beam((x, cy - 0.03, -1.36), (x, 1.78, zb + 0.03), 0.065, 0.065, fd, cap0=False, cap1=False)   # side gusset
        lp.beam((sx * (px - 0.68), cy - 0.03, zb), (x, 1.78, zb), 0.065, 0.065, fd, up=(0, 0, 1),
                cap0=False, cap1=False)                                                              # rear gusset
        lp.cbox((x, cy, zb), (0.14, 0.14, 0.14), STEEL, cols={'+y': STEEL_L})                        # rear top joint
        lp.cbox((x, 0.07, zb), (0.18, 0.14, 0.18), NAVY_D, skip='-y', cols={'+y': NAVY})             # rear foot
    lp.beam((-px, cy, zb), (px, cy, zb), t, t, fc, cap0=False, cap1=False)                           # rear top bar
    lp.beam((-px, t / 2, zb), (px, t / 2, zb), t, t, fd, cap0=False, cap1=False, cols={'-u': None})  # rear ground bar
    lp.beam((0, t, zb), (0, cy - t / 2, zb), t * 0.8, t * 0.8, fd, cap0=False, cap1=False)           # rear centre upright
    meta = {'mouth': {'width': W, 'height': H, 'depth': D}, 'postCentreX': px, 'crossbarCentreY': cy,
            'rearFrameZ': round(zb, 3), 'note': 'box frame: net volume x[-2.75,2.75] y[0,2.4] z[-2,0] is free'}
    return lp, None, meta


# ---------------------------------------------------------------------------
# fence (advertising board barrier)
# ---------------------------------------------------------------------------
def build_fence():
    lp = LowPoly()
    L = 2.0
    # plinth
    lp.box((-L, 0, -0.18), (L, 0.14, 0.18), NAVY_D, skip='-y', cols={'+y': tone(NAVY, 1.05), '+z': NAVY})
    # board: leaning back a little, front face made of 4 striped panels
    yb, yt = 0.14, 0.88
    zfb, zft = 0.13, 0.05      # front bottom / top z
    zbb, zbt = -0.10, -0.03    # back bottom / top z

    def fp(x, v):              # point on the front face, v 0..1 up the board
        return (x, yb + (yt - yb) * v, zfb + (zft - zfb) * v)

    schemes = [(NAVY, AMBER, CREAM), (CREAM, RED, TEAL)]
    slant = 0.26
    for i in range(4):
        x0 = -L + i * 1.0
        bg, s1, s2 = schemes[i % 2]
        cuts = [0.0, 0.26, 0.46, 0.54, 0.64, 1.0]          # bottom cut positions (m from panel start)
        colsq = [bg, s1, bg, s2, bg]
        for k in range(5):
            b0, b1 = cuts[k], cuts[k + 1]
            t0 = 0.0 if k == 0 else b0 + slant
            t1 = 1.0 if k == 4 else b1 + slant
            lp.face([fp(x0 + b0, 0), fp(x0 + b1, 0), fp(x0 + t1, 1), fp(x0 + t0, 1)], colsq[k])
    back = '#cfc8b8'
    lp.quad((L, yb, zbb), (-L, yb, zbb), (-L, yt, zbt), (L, yt, zbt), back)
    for sx in (-1, 1):
        lp.face([(sx * L, yb, zbb), (sx * L, yb, zfb), (sx * L, yt, zft), (sx * L, yt, zbt)], tone(back, 0.9),
                want=(sx, 0, 0))
    # chunky coloured top rail
    prof = [(0.13, 0.86), (0.13, 0.95), (0.08, 1.0), (-0.07, 1.0), (-0.12, 0.95), (-0.12, 0.86)]
    lp.extrude_x(prof, -L, L, RED, cols=[RED, tone(RED, 1.08), tone(ORANGE, 1.0), tone(RED, 0.95), RED_D, RED_D],
                 cap_col=RED_D)
    # two back supports
    for x in (-1.0, 1.0):
        w = 0.05
        a = (-0.10, 0.14); b = (-0.42, 0.14); c = (-0.05, 0.78)
        for sx in (-1, 1):
            lp.face([(x + sx * w, a[1], a[0]), (x + sx * w, b[1], b[0]), (x + sx * w, c[1], c[0])], STEEL_D,
                    want=(sx, 0, 0))
        lp.quad((x - w, b[1], b[0]), (x + w, b[1], b[0]), (x + w, c[1], c[0]), (x - w, c[1], c[0]), STEEL,
                want=(0, 0.4, -1))
        lp.box((x - 0.14, 0, -0.44), (x + 0.14, 0.14, -0.18), NAVY_D, skip='-y +z', cols={'+y': tone(NAVY, 1.05)})
    meta = {'length': 4.0, 'height': 1.0, 'tileAxis': 'x', 'pitchSide': '+z'}
    return lp, None, meta


# ---------------------------------------------------------------------------
# stand module
# ---------------------------------------------------------------------------
STAND_TIERS = 4
STAND_TREAD = 0.9
STAND_RISE = 0.5
STAND_Y0 = 0.9
STAND_ZF = 2.05      # front edge of tier 0 (behind the parapet)


def stand_rows():
    """Seat rows: (seatTopY, seatCentreZ) per tier - where the game puts crowd figures."""
    rows = []
    for i in range(STAND_TIERS):
        ty = STAND_Y0 + STAND_RISE * i
        zb = STAND_ZF - STAND_TREAD * (i + 1)
        rows.append((round(ty + 0.30, 3), round(zb + 0.33, 3)))
    return rows


def build_stand():
    lp = LowPoly()
    HW = 6.0
    zf = STAND_ZF
    zback = zf - STAND_TREAD * STAND_TIERS       # -1.55
    # --- stepped concrete, in 5 x-ranges so that aisles get their own colour ---
    prof = [(zback, 0.0), (zf, 0.0), (zf, STAND_Y0)]
    for i in range(STAND_TIERS):
        ty = STAND_Y0 + STAND_RISE * i
        zb_i = zf - STAND_TREAD * (i + 1)
        prof.append((zb_i, ty))
        if i < STAND_TIERS - 1:
            prof.append((zb_i, ty + STAND_RISE))
    # edges: 0 bottom, 1 front riser, then tread/riser pairs ..., last = back
    ranges = [(-HW, -3.5, 0), (-3.5, -2.5, 1), (-2.5, 2.5, 0), (2.5, 3.5, 1), (3.5, HW, 0)]
    for (x0, x1, aisle) in ranges:
        tread = CONC
        riser = YELLOW if aisle else CONC_D
        cols = [None, CONC_D]
        for i in range(STAND_TIERS):
            cols.append(tread)
            if i < STAND_TIERS - 1:
                cols.append(riser)
        cols.append(None)
        lp.extrude_x(prof, x0, x1, CONC, cols=cols, cap0=(x0 == -HW), cap1=(x1 == HW), cap_col=tone(CONC, 0.92))
    # --- aisle half steps ---
    for (x0, x1, aisle) in ranges:
        if not aisle:
            continue
        for i in range(STAND_TIERS - 1):
            ty = STAND_Y0 + STAND_RISE * i
            zb_i = zf - STAND_TREAD * (i + 1)
            lp.box((x0, ty, zb_i), (x1, ty + STAND_RISE / 2, zb_i + 0.45), CONC, skip='-y -z -x +x',
                   cols={'+z': YELLOW})
    # --- seats: L strips cut into 0.625 m chunks with a three tone mosaic ---
    seat_main = [RED, tone(RED, 0.88)]
    seat_acc = [CREAM, tone(CREAM, 0.92)]
    seg = 0.625
    blocks = [(-HW, -3.5, 0), (-2.5, 2.5, 4), (3.5, HW, 12)]
    for i in range(STAND_TIERS):
        ty = STAND_Y0 + STAND_RISE * i
        zb_i = zf - STAND_TREAD * (i + 1)
        z_back0, z_back1, z_front = zb_i, zb_i + 0.15, zb_i + 0.52      # backrest sits flush on the next riser
        y_seat, y_top = ty + 0.30, ty + 0.64
        for (bx0, bx1, g0) in blocks:
            n = int(round((bx1 - bx0) / seg))
            for k in range(n):
                g = g0 + k
                x0 = bx0 + k * seg; x1 = x0 + seg
                d = (g - i * 2) % 8
                if d in (0, 1):
                    c = seat_acc[0] if d == 0 else seat_acc[1]
                else:
                    c = seat_main[(g + i) % 2]
                lp.quad((x0, y_seat, z_front), (x1, y_seat, z_front), (x1, y_seat, z_back1), (x0, y_seat, z_back1),
                        tone(c, 1.06))                                                           # seat top
                lp.quad((x0, ty, z_front), (x1, ty, z_front), (x1, y_seat, z_front), (x0, y_seat, z_front),
                        tone(c, 0.8))                                                            # seat front
                lp.quad((x0, y_seat, z_back1), (x1, y_seat, z_back1), (x1, y_top, z_back1), (x0, y_top, z_back1),
                        c)                                                                       # backrest front
                lp.quad((x0, y_top, z_back1), (x1, y_top, z_back1), (x1, y_top, z_back0), (x0, y_top, z_back0),
                        tone(c, 1.1))                                                            # backrest top
            cs = tone(RED, 0.72)
            for (xe, sx) in ((bx0, -1), (bx1, 1)):
                lp.face([(xe, ty, z_back1), (xe, ty, z_front), (xe, y_seat, z_front), (xe, y_seat, z_back1)], cs,
                        want=(sx, 0, 0))
                lp.face([(xe, ty + 0.0, z_back0), (xe, ty + 0.0, z_back1), (xe, y_top, z_back1), (xe, y_top, z_back0)],
                        cs, want=(sx, 0, 0))
            if i < STAND_TIERS - 1:   # the bit of backrest that sticks out above the next tread
                lp.quad((bx1, ty + STAND_RISE, z_back0), (bx0, ty + STAND_RISE, z_back0), (bx0, y_top, z_back0),
                        (bx1, y_top, z_back0), tone(RED, 0.7))
    # --- front parapet wall with a coloured cap, a tunnel mouth and banners ---
    z0, z1 = zf, zf + 0.15
    lp.box((-HW, 0, z0), (HW, 0.22, z1 + 0.03), NAVY_D, skip='-y -z', cols={'+y': NAVY})
    for (xa, xb) in ((-HW, -0.9), (0.9, HW)):
        lp.box((xa, 0.22, z0), (xb, 1.1, z1), CREAM, skip='-y +y -z' + (' +x' if xb < HW else '') + (' -x' if xa > -HW else ''))
    # tunnel mouth (dark recess) with a lintel
    lp.box((-0.9, 1.0, z0), (0.9, 1.1, z1), CREAM, skip='+y -z -x +x')
    lp.quad((-0.9, 0.22, z0 + 0.02), (0.9, 0.22, z0 + 0.02), (0.9, 1.0, z0 + 0.02), (-0.9, 1.0, z0 + 0.02), '#141826',
            shade=0)
    for sx in (-1, 1):
        lp.face([(sx * 0.9, 0.22, z0), (sx * 0.9, 0.22, z1), (sx * 0.9, 1.0, z1), (sx * 0.9, 1.0, z0)], tone(SAND, 0.8),
                want=(-sx, 0, 0))
    # parapet back (seen from the seats) and cap rail
    lp.quad((HW, STAND_Y0, z0), (-HW, STAND_Y0, z0), (-HW, 1.1, z0), (HW, 1.1, z0), SAND)
    lp.box((-HW, 1.1, z0 - 0.04), (HW, 1.26, z1 + 0.04), RED, skip='-y', cols={'+y': tone(ORANGE, 1.0), '-z': RED_D})
    # banners
    bz = z1 + 0.02
    for (xc, w, c, c2) in ((-4.55, 2.3, TEAL, CREAM), (-2.15, 1.9, AMBER, NAVY), (2.15, 1.9, NAVY, AMBER),
                           (4.55, 2.3, RED, CREAM)):
        lp.quad((xc - w / 2, 0.36, bz), (xc + w / 2, 0.36, bz), (xc + w / 2, 0.96, bz), (xc - w / 2, 0.96, bz), c)
        lp.quad((xc - w / 2 + 0.15, 0.50, bz + 0.01), (xc - 0.05, 0.50, bz + 0.01), (xc + 0.25, 0.82, bz + 0.01),
                (xc - w / 2 + 0.45, 0.82, bz + 0.01), c2)
    # --- back wall with a window band ---
    wy = 5.35
    wz0, wz1 = zback - 0.35, zback
    lp.box((-HW, 0, wz0), (HW, wy, wz1), NAVY, skip='-y +y +z', cols={'-z': NAVY, '+x': NAVY_D, '-x': NAVY_D})
    ty3 = STAND_Y0 + STAND_RISE * (STAND_TIERS - 1)
    lp.quad((-HW, ty3, wz1), (HW, ty3, wz1), (HW, 3.45, wz1), (-HW, 3.45, wz1), NAVY)
    lp.quad((-HW, 3.45, wz1), (HW, 3.45, wz1), (HW, 3.62, wz1), (-HW, 3.62, wz1), CREAM)
    lp.quad((-HW, 3.62, wz1), (HW, 3.62, wz1), (HW, wy, wz1), (-HW, wy, wz1), NAVY_L)
    for k in range(6):              # press-box windows
        x0 = -HW + 0.35 + k * 2.0
        lp.quad((x0, 3.95, wz1 + 0.02), (x0 + 1.3, 3.95, wz1 + 0.02), (x0 + 1.3, 4.75, wz1 + 0.02),
                (x0, 4.75, wz1 + 0.02), [tone(SKY, 0.8), tone(SKY, 0.8), tone(SKY, 1.12), tone(SKY, 1.0)], shade=0)
    # outside face: cream stripe, dark base band and three buttresses
    lp.quad((HW, 3.45, wz0 - 0.02), (-HW, 3.45, wz0 - 0.02), (-HW, 3.9, wz0 - 0.02), (HW, 3.9, wz0 - 0.02), CREAM)
    lp.quad((HW, 0.0, wz0 - 0.02), (-HW, 0.0, wz0 - 0.02), (-HW, 0.55, wz0 - 0.02), (HW, 0.55, wz0 - 0.02), NAVY_D)
    for xc in (-4.0, 0.0, 4.0):
        lp.taper_box(0.0, 4.7, (0.3, 0.16), (0.22, 0.05), NAVY_L, c0=(xc, wz0 - 0.16), c1=(xc, wz0 - 0.05),
                     skip='-y +z', cols={'+y': CREAM, '-z': NAVY_L, '+x': NAVY, '-x': NAVY})
    # --- roof: wedge slab rising to the front, striped top, coloured fascia ---
    rz0, rz1 = -2.2, 1.45
    slope = 0.17                       # the underside passes through the top front edge of the back wall
    ry0, ry1 = wy + slope * (rz0 - wz1), wy + slope * (rz1 - wz1)
    th0, th1 = 0.26, 0.14
    n_pan = 6
    for k in range(n_pan):
        x0 = -HW + k * 2.0; x1 = x0 + 2.0
        c = CREAM if k % 2 == 0 else RED
        lp.quad((x0, ry1 + th1, rz1), (x1, ry1 + th1, rz1), (x1, ry0 + th0, rz0), (x0, ry0 + th0, rz0), c)       # top
        lp.quad((x0, ry1, rz1), (x1, ry1, rz1), (x1, ry1 + th1, rz1), (x0, ry1 + th1, rz1),
                RED if k % 2 == 0 else CREAM, shade=0.05)                                                           # fascia
    lp.quad((-HW, ry0, rz0), (HW, ry0, rz0), (HW, ry1, rz1), (-HW, ry1, rz1), '#8a7f76')                         # underside
    lp.quad((HW, ry0, rz0), (-HW, ry0, rz0), (-HW, ry0 + th0, rz0), (HW, ry0 + th0, rz0), RED_D)                 # back edge
    for sx in (-1, 1):
        lp.face([(sx * HW, ry0, rz0), (sx * HW, ry1, rz1), (sx * HW, ry1 + th1, rz1), (sx * HW, ry0 + th0, rz0)], RED_D,
                want=(sx, 0, 0))
    # --- roof supports: columns on the back wall + cantilever fins ---
    for xc in (-4.0, 0.0, 4.0):
        lp.box((xc - 0.17, ty3, wz1), (xc + 0.17, wy, wz1 + 0.3), STEEL_L, skip='-y +y -z',
               cols={'+x': STEEL, '-x': STEEL})
        w = 0.11
        za, zc = wz1 + 0.3, 1.05
        ya = 4.25
        yc = ry0 + (ry1 - ry0) * (zc - rz0) / (rz1 - rz0)
        yb = ry0 + (ry1 - ry0) * (za - rz0) / (rz1 - rz0)
        for sx in (-1, 1):
            lp.face([(xc + sx * w, ya, za), (xc + sx * w, yc, zc), (xc + sx * w, yb, za)], STEEL, want=(sx, 0, 0))
        lp.quad((xc - w, ya, za), (xc + w, ya, za), (xc + w, yc, zc), (xc - w, yc, zc), STEEL_D, want=(0, -1, 0.3))
    # --- two pennants on the roof edge ---
    for (xc, c) in ((-3.0, AMBER), (3.0, TEAL)):
        yb = ry1 + th1 - 0.05
        zc = rz1 - 0.25
        lp.prism((xc, yb, zc), (xc, yb + 1.25, zc), 0.035, 0.02, 3, WHITE, cap0=False, cap1=True)
        lp.tri((xc, yb + 1.22, zc), (xc, yb + 0.82, zc), (xc + 0.62, yb + 1.0, zc + 0.06), c, double=True)
    meta = {'width': 12.0, 'tileAxis': 'x', 'facing': '+z',
            'seatRows': [{'y': y, 'z': z} for (y, z) in stand_rows()],
            'seatBlocksX': [[-6.0, -3.5], [-2.5, 2.5], [3.5, 6.0]], 'aislesX': [[-3.5, -2.5], [2.5, 3.5]],
            'roofSupportsX': [-4.0, 0.0, 4.0]}
    return lp, None, meta


# ---------------------------------------------------------------------------
# floodlight tower
# ---------------------------------------------------------------------------
def build_floodlight():
    lp = LowPoly()
    # base
    lp.taper_box(0.0, 0.45, (0.95, 0.95), (0.8, 0.8), CONC, skip='-y', cols={'+y': CONC_L})
    y0, y1 = 0.45, 11.4
    h0, h1 = 0.62, 0.27          # half spread of the legs bottom / top
    n_sec = 5
    leg = 0.15

    def half(y):
        return h0 + (h1 - h0) * (y - y0) / (y1 - y0)

    for sx in (-1, 1):
        for sz in (-1, 1):
            lp.beam((sx * h0, y0, sz * h0), (sx * h1, y1, sz * h1), leg, leg, STEEL, up=(0, 0, 1), cap0=False,
                    cap1=False, cols={'+u': STEEL_L if sz > 0 else STEEL_D, '-u': STEEL_D if sz > 0 else STEEL_L})
    for k in range(n_sec):
        ya = y0 + (y1 - y0) * k / n_sec
        yb = y0 + (y1 - y0) * (k + 1) / n_sec
        ha, hb = half(ya), half(yb)
        # collar plate at the top of each section
        e = 0.11
        lp.box((-hb - e, yb - 0.09, -hb - e), (hb + e, yb + 0.09, hb + e), RED if k % 2 == 0 else WHITE,
               cols={'+y': tone(STEEL_D, 0.9), '-y': tone(STEEL_D, 0.7)})
        # zig-zag diagonals, one per face
        corners_a = [(-ha, ya + 0.1, ha), (ha, ya + 0.1, ha), (ha, ya + 0.1, -ha), (-ha, ya + 0.1, -ha)]
        corners_b = [(-hb, yb - 0.1, hb), (hb, yb - 0.1, hb), (hb, yb - 0.1, -hb), (-hb, yb - 0.1, -hb)]
        for f in range(4):
            i0, i1 = f, (f + 1) % 4
            if (k + f) % 2 == 0:
                p0, p1 = corners_a[i0], corners_b[i1]
            else:
                p0, p1 = corners_a[i1], corners_b[i0]
            lp.prism(p0, p1, 0.06, 0.06, 3, STEEL_L, cap0=False, cap1=False, cols=[STEEL_L, STEEL, STEEL_D])
    # head platform
    lp.box((-0.62, y1 + 0.09, -0.62), (0.62, y1 + 0.27, 0.62), STEEL_D, cols={'+y': STEEL})
    # lamp bank: tilted panel with 4 x 3 lamps, top edge at 14.0 m
    tilt = 22.0
    bw, bh, bd = 3.5, 2.5, 0.26
    tr = math.radians(tilt)
    hood = 0.42                                  # visor sticking out along the panel normal at the top edge
    # highest point = top front edge of the hood -> exactly 14.0 m
    cyb = 14.0 - ((bh / 2 + 0.06) * math.cos(tr) + (bd / 2) * math.sin(tr))
    czb = 0.34
    lamp_cols = ['#fff6d8', '#ffeeb8', '#fffbe9']
    with lp.at(T(0, cyb, czb), RX(tilt)):
        lp.box((-bw / 2, -bh / 2, -bd / 2), (bw / 2, bh / 2, bd / 2), NAVY_D,
               cols={'+z': NAVY, '+y': NAVY, '-z': STEEL_D})
        cols_n, rows_n = 4, 3
        sx_, sy_ = bw / cols_n, bh / rows_n
        for r in range(rows_n):
            for c in range(cols_n):
                cx = -bw / 2 + sx_ * (c + 0.5)
                cy_ = -bh / 2 + sy_ * (r + 0.5)
                a = 0.36; b = 0.30; d = 0.2
                z0 = bd / 2
                A = [(cx - a, cy_ - a, z0), (cx + a, cy_ - a, z0), (cx + a, cy_ + a, z0), (cx - a, cy_ + a, z0)]
                B = [(cx - b, cy_ - b, z0 + d), (cx + b, cy_ - b, z0 + d), (cx + b, cy_ + b, z0 + d),
                     (cx - b, cy_ + b, z0 + d)]
                hc = [STEEL_D, STEEL, STEEL_L, STEEL]
                for i in range(4):
                    j = (i + 1) % 4
                    lp.face([A[i], A[j], B[j], B[i]], hc[i])
                lc = lamp_cols[(r * 2 + c) % 3]
                lp.face(B, [tone(lc, 0.92), tone(lc, 0.92), lc, lc], mat=EMIT)
        # visor along the top edge and two stiffening ribs on the back
        lp.box((-bw / 2 - 0.06, bh / 2 - 0.06, -bd / 2), (bw / 2 + 0.06, bh / 2 + 0.06, bd / 2 + hood), RED,
               cols={'+y': tone(RED, 1.08), '-y': RED_D, '-z': RED_D})
        for ry in (-0.55, 0.55):
            lp.box((-bw / 2 + 0.15, ry - 0.09, -bd / 2 - 0.12), (bw / 2 - 0.15, ry + 0.09, -bd / 2), STEEL,
                   skip='+z', cols={'+y': STEEL_L, '-y': STEEL_D})
    # two struts from the platform to the back of the bank + a small spine
    for sx in (-1, 1):
        lp.beam((sx * 0.45, y1 + 0.2, -0.35), (sx * 1.25, 13.2, 0.44), 0.11, 0.11, STEEL, up=(0, 0, 1), cap0=False,
                cap1=False)
    lp.beam((0, y1 + 0.2, 0.0), (0, 12.6, 0.2), 0.3, 0.3, STEEL_D, up=(0, 0, 1), cap0=False, cap1=False)
    meta = {'height': 14.0, 'lampBankCentre': [0, cyb, czb], 'lampBankSize': [bw, bh], 'lampTiltDeg': tilt,
            'lampFacing': '+z, tilted down'}
    return lp, '#ffe9b0', meta


# ---------------------------------------------------------------------------
# corner flag
# ---------------------------------------------------------------------------
def build_cornerflag():
    lp = LowPoly()
    lp.prism((0, 0, 0), (0, 0.07, 0), 0.085, 0.03, 4, NAVY_D, cap0=False, cap1=False, flat=False)          # 8
    lp.prism((0, 0.05, 0), (0, 0.5, 0), 0.024, 0.021, 4, RED, cap0=False, cap1=False, flat=False)         # 8
    lp.prism((0, 0.5, 0), (0, 1.52, 0), 0.021, 0.016, 4, WHITE, cap0=False, cap1=False, flat=False)       # 8
    lp.prism((0, 1.52, 0), (0, 1.6, 0), 0.03, 0.0, 4, AMBER, cap0=False, cap1=False, flat=False)          # 4
    # bent pennant: quad near the pole + tip triangle (both sides)
    a0 = (0.012, 1.5, 0.0); a1 = (0.012, 1.1, 0.0)
    b0 = (0.30, 1.40, 0.07); b1 = (0.30, 1.19, 0.07)
    tip = (0.58, 1.28, -0.02)
    lp.quad(a1, b1, b0, a0, RED, double=True, back_col=tone(RED, 0.9), thick=0.004)                      # 4
    lp.tri(b1, tip, b0, ORANGE, double=True, back_col=tone(ORANGE, 0.9), thick=0.004)                    # 2
    return lp, None, {'height': 1.6, 'flagSide': '+x'}


# ---------------------------------------------------------------------------
# scoreboard
# ---------------------------------------------------------------------------
def build_scoreboard():
    lp = LowPoly()
    SW, SH = 8.0, 4.5
    by0 = 3.6
    bez = 0.5
    sy0 = by0 + bez; sy1 = sy0 + SH          # screen 4.1 .. 8.6
    by1 = sy1 + bez                          # 9.1
    hw = SW / 2 + bez                        # 4.5
    zf, zb = 0.4, -0.4
    zs = 0.30                                # screen plane
    ch = 0.38                                # corner chamfer
    oct_ = [(-hw + ch, by0), (hw - ch, by0), (hw, by0 + ch), (hw, by1 - ch), (hw - ch, by1), (-hw + ch, by1),
            (-hw, by1 - ch), (-hw, by0 + ch)]
    # body sides + back
    side_c = [NAVY_D, NAVY, NAVY, NAVY, NAVY_L, NAVY, NAVY, NAVY]
    for i in range(8):
        a = oct_[i]; b = oct_[(i + 1) % 8]
        lp.quad((a[0], a[1], zb), (b[0], b[1], zb), (b[0], b[1], zf), (a[0], a[1], zf), side_c[i],
                want=((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - (by0 + by1) / 2, 0))
    lp.face([(x, y, zb) for (x, y) in reversed(oct_)], NAVY_D, want=(0, 0, -1))
    # two cream stripes on the back
    lp.quad((hw - 0.5, by0 + 1.0, zb - 0.02), (-hw + 0.5, by0 + 1.0, zb - 0.02), (-hw + 0.5, by0 + 1.5, zb - 0.02),
            (hw - 0.5, by0 + 1.5, zb - 0.02), RED)
    # front bezel ring (flat) : octagon -> inner rect r1
    m = 0.36
    r1 = [(-hw + m, by0 + m), (hw - m, by0 + m), (hw - m, by1 - m), (-hw + m, by1 - m)]
    bz = NAVY_L
    lp.quad((oct_[0][0], oct_[0][1], zf), (oct_[1][0], oct_[1][1], zf), (r1[1][0], r1[1][1], zf),
            (r1[0][0], r1[0][1], zf), tone(bz, 0.9))                                         # bottom
    lp.quad((oct_[2][0], oct_[2][1], zf), (oct_[3][0], oct_[3][1], zf), (r1[2][0], r1[2][1], zf),
            (r1[1][0], r1[1][1], zf), bz)                                                    # right
    lp.quad((oct_[4][0], oct_[4][1], zf), (oct_[5][0], oct_[5][1], zf), (r1[3][0], r1[3][1], zf),
            (r1[2][0], r1[2][1], zf), tone(bz, 1.1))                                         # top
    lp.quad((oct_[6][0], oct_[6][1], zf), (oct_[7][0], oct_[7][1], zf), (r1[0][0], r1[0][1], zf),
            (r1[3][0], r1[3][1], zf), bz)                                                    # left
    for (i, j, k) in ((1, 2, 1), (3, 4, 2), (5, 6, 3), (7, 0, 0)):
        lp.tri((oct_[i][0], oct_[i][1], zf), (oct_[j][0], oct_[j][1], zf), (r1[k][0], r1[k][1], zf), tone(bz, 0.95))
    # emissive inner chamfer (the rim) down to the screen
    sr = [(-SW / 2, sy0), (SW / 2, sy0), (SW / 2, sy1), (-SW / 2, sy1)]
    rim = '#ffc23d'
    for i in range(4):
        j = (i + 1) % 4
        lp.quad((r1[i][0], r1[i][1], zf), (r1[j][0], r1[j][1], zf), (sr[j][0], sr[j][1], zs), (sr[i][0], sr[i][1], zs),
                [rim, rim, tone(rim, 0.8), tone(rim, 0.8)], mat=EMIT)
    # blank screen
    d0, d1 = '#0a0e1a', '#121a2e'
    lp.quad((sr[0][0], sr[0][1], zs), (sr[1][0], sr[1][1], zs), (sr[2][0], sr[2][1], zs), (sr[3][0], sr[3][1], zs),
            [d0, d0, d1, d1], shade=0)
    # marquee bulbs on the bezel (flat diamonds)
    bulb_c = ['#ffd866', '#fff3c4']
    zq = zf + 0.02

    def bulb(x, y, k, r=0.085):
        lp.quad((x - r, y, zq), (x, y - r, zq), (x + r, y, zq), (x, y + r, zq), bulb_c[k % 2], mat=EMIT)

    nb = 12
    for k in range(nb):
        x = -hw + 0.75 + (2 * hw - 1.5) * k / (nb - 1)
        bulb(x, by1 - 0.18, k)
        bulb(x, by0 + 0.18, k + 1)
    nv = 6
    for k in range(nv):
        y = by0 + 0.85 + (by1 - by0 - 1.7) * k / (nv - 1)
        bulb(-hw + 0.18, y, k)
        bulb(hw - 0.18, y, k + 1)
    # header crest with a star
    hy0, hy1 = by1, by1 + 1.05
    hb, ht = 2.3, 1.55
    hz0, hz1 = -0.28, 0.34
    F = [(-hb, hy0, hz1), (hb, hy0, hz1), (ht, hy1, hz1), (-ht, hy1, hz1)]
    Bk = [(-hb, hy0, hz0), (hb, hy0, hz0), (ht, hy1, hz0), (-ht, hy1, hz0)]
    lp.face(F, CREAM)
    lp.face(list(reversed(Bk)), tone(RED, 0.85))
    lp.face([F[1], Bk[1], Bk[2], F[2]], RED)
    lp.face([Bk[0], F[0], F[3], Bk[3]], RED)
    lp.face([F[3], F[2], Bk[2], Bk[3]], tone(RED, 1.1))
    lp.quad((-hb + 0.12, hy0 + 0.1, hz1 + 0.02), (hb - 0.12, hy0 + 0.1, hz1 + 0.02), (hb - 0.2, hy0 + 0.22, hz1 + 0.02),
            (-hb + 0.2, hy0 + 0.22, hz1 + 0.02), RED)
    st = star_outline(0, hy0 + 0.6, 0.42, 0.175)
    zc_ = hz1 + 0.02
    for i in range(10):
        a = st[i]; b = st[(i + 1) % 10]
        lp.tri((0, hy0 + 0.6, zc_ + 0.05), (a[0], a[1], zc_), (b[0], b[1], zc_), '#ffcf4d' if i % 2 == 0 else '#ffe9a3',
               mat=EMIT)
    # side accent fins
    for sx in (-1, 1):
        x0 = sx * hw; x1 = sx * (hw + 0.26)
        lp.box((min(x0, x1), by0 + 0.9, -0.22), (max(x0, x1), by1 - 0.9, 0.22), RED,
               skip='-x' if sx > 0 else '+x', cols={'+z': tone(ORANGE, 1.0), '+y': tone(RED, 1.1)})
    # retro horn speakers on the top corners (cream bells, red rims, dark mouths)
    for sx in (-1, 1):
        x = sx * (hw - 1.0)
        with lp.at(T(x, by1 + 0.52, 0.05), RY(sx * 24), RX(6)):
            lp.cbox((0, -0.36, -0.12), (0.2, 0.36, 0.2), STEEL_D, skip='-y +y')
            lp.prism((0, 0, -0.55), (0, 0, -0.05), 0.16, 0.2, 6, STEEL, cap0=True, cap1=False, cap_col=STEEL_D)
            lp.prism((0, 0, -0.05), (0, 0, 0.62), 0.2, 0.56, 6, CREAM, cap0=False, cap1=False,
                     cols=[CREAM, SAND, CREAM, SAND, CREAM, SAND])
            lp.prism((0, 0, 0.62), (0, 0, 0.72), 0.56, 0.6, 6, RED, cap0=False, cap1=False)
            ring = lp.ring((0, 0, 0.72), (0, 0, 1), 0.6, 6)
            for i in range(6):          # inside of the bell: fades to a dark throat
                lp.face([ring[i], ring[(i + 1) % 6], (0, 0, 0.12)],
                        [tone(SAND, 0.78 if i % 2 else 0.66)] * 2 + [NAVY_D], shade=0, want=(0, 0, 1))
    # legs, footings, bracing
    lx = 2.9
    for sx in (-1, 1):
        x = sx * lx
        lp.taper_box(0.0, 0.42, (0.85, 1.0), (0.7, 0.85), CONC, c0=(x, 0), skip='-y', cols={'+y': CONC_L})
        lp.taper_box(0.42, by0, (0.42, 0.46), (0.3, 0.3), STEEL, c0=(x, 0), skip='-y +y',
                     cols={'+z': STEEL_L, '-z': STEEL_D})
        lp.box((x - 0.36, by0 - 0.28, -0.36), (x + 0.36, by0, 0.36), RED, skip='+y -y')
    lp.beam((-lx + 0.25, 0.75, 0.09), (lx - 0.25, 3.15, 0.09), 0.16, 0.14, STEEL_D, up=(0, 0, 1), cap0=False,
            cap1=False, cols={'+u': STEEL})
    lp.beam((lx - 0.25, 0.75, -0.09), (-lx + 0.25, 3.15, -0.09), 0.16, 0.14, STEEL_D, up=(0, 0, 1), cap0=False,
            cap1=False, cols={'+u': STEEL})
    # back: two vertical ribs + a service box
    for x in (-2.9, 2.9):
        lp.box((x - 0.2, by0 + 0.3, zb - 0.22), (x + 0.2, by1 - 0.3, zb), NAVY, skip='+z',
               cols={'-z': NAVY_L, '+y': NAVY_L})
    lp.box((-0.9, by0 + 2.2, zb - 0.3), (0.9, by0 + 3.6, zb), STEEL, skip='+z', cols={'-z': STEEL_L, '+y': STEEL_L})
    meta = {'screen': {'centre': [0, (sy0 + sy1) / 2, zs], 'size': [SW, SH], 'normal': [0, 0, 1],
                       'recessFromBezel': round(zf - zs, 3)}}
    return lp, '#ffc23d', meta


# ---------------------------------------------------------------------------
# balls
# ---------------------------------------------------------------------------
BALL_R = 0.11
BALLS = {
    'ball_classic': dict(hex=['#f7f6f0', '#e9e8e0'], pent=['#1d2030'], seam='#9aa0ad', seam_emit=False, inset=0.085,
                         desc='classic white ball with dark pentagons'),
    'ball_fire': dict(hex=['#ff8a1c', '#f0531a'], pent=['#b81d12'], seam='#ffe45c', seam_emit=True, inset=0.15,
                      emit='#ffb52e', desc='fire ball: orange/red panels, glowing molten seams'),
    'ball_ice': dict(hex=['#e6f7ff', '#a9dcf5'], pent=['#3d8fd6'], seam='#9ff5ff', seam_emit=True, inset=0.15,
                     emit='#6fe6ff', desc='ice ball: pale blue crystal panels, glowing cyan seams'),
    'ball_thunder': dict(hex=['#ffd92e', '#f7b313'], pent=['#5b25c4'], seam='#c9a0ff', seam_emit=True, inset=0.15,
                         emit='#9455ff', desc='thunder ball: yellow panels, violet pentagons, glowing violet seams'),
    'ball_spirit': dict(hex=['#f4fbf6', '#bfeedd'], pent=['#17a884'], seam='#9dffd6', seam_emit=True, inset=0.15,
                        emit='#5cf2b8', desc='spirit ball: white/jade panels, glowing jade seams'),
}


def trunc_icosa():
    phi = (1 + 5 ** 0.5) / 2
    iv = [Vector(v).normalized() for v in
          [(-1, phi, 0), (1, phi, 0), (-1, -phi, 0), (1, -phi, 0), (0, -1, phi), (0, 1, phi), (0, -1, -phi),
           (0, 1, -phi), (phi, 0, -1), (phi, 0, 1), (-phi, 0, -1), (-phi, 0, 1)]]
    ifaces = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6),
              (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10),
              (8, 6, 7), (9, 8, 1)]
    nb = {i: set() for i in range(12)}
    for (a, b, c) in ifaces:
        nb[a] |= {b, c}; nb[b] |= {a, c}; nb[c] |= {a, b}

    def P(a, b):
        return iv[a] + (iv[b] - iv[a]) / 3.0

    pents = []
    for a in range(12):
        ax = iv[a]
        ref = (iv[next(iter(nb[a]))] - ax)
        ref = (ref - ax * ref.dot(ax)).normalized()
        bit = ax.cross(ref)
        order = sorted(nb[a], key=lambda b: math.atan2((iv[b] - ax).dot(bit), (iv[b] - ax).dot(ref)))
        pents.append([(a, b) for b in order])
    hexes = [[(a, b), (b, a), (b, c), (c, b), (c, a), (a, c)] for (a, b, c) in ifaces]
    return P, pents, hexes


def build_ball(variant):
    cfg = BALLS[variant]
    lp = LowPoly(shade=0.0)
    R = BALL_R
    P, pents, hexes = trunc_icosa()
    panels = [('p', k) for k in pents] + [('h', k) for k in hexes]
    s = cfg['inset']
    Q = []            # per panel: key -> inset corner on the sphere
    G = []
    owner = {}        # key -> list of panel ids that touch it
    for pid, (kind, keys) in enumerate(panels):
        pts = [P(a, b) for (a, b) in keys]
        g = sum(pts, Vector((0, 0, 0))) / len(pts)
        G.append(g)
        q = {}
        for key, p in zip(keys, pts):
            q[key] = (p + (g - p) * s).normalized() * R
            owner.setdefault(key, []).append(pid)
        Q.append(q)
    seam_mat = EMIT if cfg['seam_emit'] else VC
    sm = True
    for pid, (kind, keys) in enumerate(panels):
        g = G[pid]
        if kind == 'p':
            lp.face([Q[pid][k] for k in keys], cfg['pent'][0], want=g, smooth=sm)
        else:
            c = g.normalized() * R
            for i in range(6):
                k0 = keys[i]; k1 = keys[(i + 1) % 6]
                lp.face([c, Q[pid][k0], Q[pid][k1]], cfg['hex'][i % 2], want=g, smooth=sm)
    # seams: one quad per edge, one triangle per vertex
    done = set()
    for pid, (kind, keys) in enumerate(panels):
        n = len(keys)
        for i in range(n):
            k0 = keys[i]; k1 = keys[(i + 1) % n]
            other = [o for o in owner[k0] if o != pid and o in owner[k1]]
            assert len(other) == 1, (k0, k1, other)
            o = other[0]
            e = (min(pid, o), max(pid, o), tuple(sorted((k0, k1))))
            if e in done:
                continue
            done.add(e)
            mid = (P(*k0) + P(*k1)) / 2
            lp.face([Q[pid][k0], Q[pid][k1], Q[o][k1], Q[o][k0]], cfg['seam'], mat=seam_mat, want=mid, smooth=sm)
    for key, ps in owner.items():
        assert len(ps) == 3
        lp.face([Q[ps[0]][key], Q[ps[1]][key], Q[ps[2]][key]], cfg['seam'], mat=seam_mat, want=P(*key), smooth=sm)
    assert len(done) == 90
    meta = {'radius': R, 'panels': {'pentagons': 12, 'hexagons': 20}, 'seams': 'hk_emit' if cfg['seam_emit'] else 'hk_vc'}
    return lp, cfg.get('emit'), meta


# ---------------------------------------------------------------------------
# trophy
# ---------------------------------------------------------------------------
def build_trophy():
    lp = LowPoly(shade=0.10)
    G1, G2, G3, G4 = '#ffcf3a', '#f4aa1c', '#cc7f10', '#ffe98c'
    k = 0.9 / 1.0        # authored 1.0 m tall, scaled to 0.9
    with lp.at(S(k)):
        # dark base (octagonal, two steps) with a gold plaque
        base = [(0.185, 0.0), (0.185, 0.05), (0.16, 0.062), (0.16, 0.135), (0.135, 0.15)]
        lp.lathe(base, 8, CHAR, cols=['#2a2e3d', '#3a4056', '#1f2230', '#3a4056'], phase=math.pi / 8, cap1=True)
        lp.quad((-0.055, 0.075, 0.154), (0.055, 0.075, 0.154), (0.055, 0.122, 0.154), (-0.055, 0.122, 0.154), G1)
        # cup
        prof = [(0.125, 0.15), (0.125, 0.172), (0.075, 0.205), (0.036, 0.25), (0.028, 0.325), (0.058, 0.35),
                (0.058, 0.372), (0.032, 0.395), (0.062, 0.43), (0.128, 0.50), (0.166, 0.60), (0.176, 0.70),
                (0.196, 0.728), (0.196, 0.746), (0.168, 0.756), (0.122, 0.792), (0.06, 0.814), (0.03, 0.84),
                (0.024, 0.868)]
        cols = [G2, G1, G2, G3, G2, G4, G2, G3, G2, G1, RED, G1, G4, G2, G1, G2, G3, G2]
        lp.lathe(prof, 10, G1, cols=cols, side_tone=lambda i, n: 1.0 + 0.05 * ((i % 2) * 2 - 1), cap1=True)
        # handles
        path = [(0.135, 0.69, 0), (0.225, 0.742, 0), (0.29, 0.738, 0), (0.33, 0.69, 0), (0.335, 0.62, 0),
                (0.3, 0.55, 0), (0.235, 0.505, 0), (0.095, 0.5, 0)]
        sec = [(-0.021, -0.018), (0.021, -0.018), (0.021, 0.018), (-0.021, 0.018)]
        for sx in (1, -1):
            with lp.at(S(sx, 1, 1)):
                lp.sweep(path, sec, G2, hint=(0, 0, 1), cap0=False, cap1=False, cols=[G3, G2, G1, G2],
                         scales=[1.15, 1.0, 0.95, 0.95, 0.95, 0.95, 1.0, 1.2])
        # star finial
        sy = 0.935
        st = star_outline(0, sy, 0.092, 0.04)
        for i in range(10):
            a = st[i]; b = st[(i + 1) % 10]
            lp.tri((0, sy, 0.03), (a[0], a[1], 0), (b[0], b[1], 0), G4 if i % 2 == 0 else G2, want=(0, 0, 1))
            lp.tri((0, sy, -0.03), (a[0], a[1], 0), (b[0], b[1], 0), G1 if i % 2 == 0 else G3, want=(0, 0, -1))
    return lp, None, {'height': 0.9}


# ---------------------------------------------------------------------------
# dugout
# ---------------------------------------------------------------------------
def build_dugout():
    lp = LowPoly()
    HW = 2.5
    fl = 0.14
    # floor slab
    lp.box((-HW - 0.08, 0, -0.9), (HW + 0.08, fl, 0.88), CONC, skip='-y', cols={'+y': CONC_L, '+z': CONC_D})
    # quarter ellipse shell
    zc, a, yc, b = 0.78, 1.6, fl, 2.02
    nseg = 5
    arc = []
    for i in range(nseg + 1):
        th = math.radians(180 - 90 * i / nseg)
        arc.append((zc + a * math.cos(th), yc + b * math.sin(th)))
    sh_t = 0.03                         # shell thickness: outer layer is the same ellipse grown by sh_t
    arc_o = []
    for i in range(nseg + 1):
        th = math.radians(180 - 90 * i / nseg)
        arc_o.append((zc + (a + sh_t) * math.cos(th), yc + (b + sh_t) * math.sin(th)))
    glass = ['#c9ecf7', '#a5d9ee']
    xs = [-HW, -HW / 2, 0, HW / 2, HW]
    for p in range(4):
        x0, x1 = xs[p], xs[p + 1]
        for i in range(nseg):
            c = glass[(p + i) % 2]
            (z0, y0), (z1, y1) = arc[i], arc[i + 1]                      # inside (seen from the bench)
            lp.quad((x0, y0, z0), (x1, y0, z0), (x1, y1, z1), (x0, y1, z1), tone(c, 0.82))
            (z0, y0), (z1, y1) = arc_o[i], arc_o[i + 1]                  # outside
            lp.quad((x1, y0, z0), (x0, y0, z0), (x0, y1, z1), (x1, y1, z1), c)
    # ribs (ends + centre) and a front edge beam
    sec = [(-0.07, -0.06), (0.05, -0.06), (0.05, 0.06), (-0.07, 0.06)]
    path = lambda x: [(x, y, z) for (z, y) in arc]  # noqa: E731
    for x in (-HW, 0.0, HW):
        lp.sweep(path(x), sec, RED, hint=(1, 0, 0), cap0=False, cap1=True, cols=[RED, tone(RED, 0.85), RED_D, tone(RED, 0.85)])
    ze, ye = arc[-1]
    lp.beam((-HW - 0.085, ye - 0.01, ze), (HW + 0.085, ye - 0.01, ze), 0.13, 0.14, RED, cols={'+u': tone(ORANGE, 1.0)})
    # glass side walls + front posts
    for sx in (-1, 1):
        x = sx * (HW - 0.0)
        poly = [(x, y, z) for (z, y) in arc] + [(x, fl, ze)]
        lp.face(poly, glass[1], want=(sx, 0, 0), double=True, back_col=tone(glass[1], 0.85))
        lp.beam((x, fl, ze), (x, ye - 0.05, ze), 0.1, 0.1, RED, up=(0, 0, 1), cap0=False, cap1=False,
                cols={'+u': tone(RED, 1.05)})
    # bench: plank seat + back rest on three brackets, five seat pads
    sy0, sy1 = 0.56, 0.64
    lp.box((-2.25, sy0, -0.42), (2.25, sy1, 0.04), CREAM, cols={'-y': tone(SAND, 0.7), '+z': SAND})
    lp.box((-2.25, 0.82, -0.5), (2.25, 1.22, -0.41), CREAM, cols={'+y': tone(CREAM, 1.05), '-y': SAND, '-z': SAND})
    for x in (-1.8, 0.0, 1.8):
        lp.box((x - 0.06, fl, -0.52), (x + 0.06, sy0, -0.05), STEEL_D, skip='-y +y')
        lp.box((x - 0.05, sy1, -0.47), (x + 0.05, 0.82, -0.4), STEEL_D, skip='-y +y')
    pad_c = [NAVY, TEAL]
    for k in range(5):
        x = -1.8 + 0.9 * k
        c = pad_c[k % 2]
        lp.box((x - 0.36, sy1, -0.38), (x + 0.36, sy1 + 0.05, 0.02), c, skip='-y -z', cols={'+y': tone(c, 1.15)})
        lp.quad((x - 0.36, 0.86, -0.4), (x + 0.36, 0.86, -0.4), (x + 0.36, 1.18, -0.4), (x - 0.36, 1.18, -0.4), c)
    return lp, None, {'width': 5.0, 'opening': '+z', 'benchSeatY': sy1 + 0.05}


# ---------------------------------------------------------------------------
# crowd figures (neutral light clothing -> tintable, skin on the head)
# ---------------------------------------------------------------------------
CLOTH = '#e8e8e8'
CLOTH_2 = '#d2d3d9'
CLOTH_D = '#b4b6bf'


def _fan_body(lp, skin, hair, lean=0.0):
    """Chunky seated fan: lap block (knees forward), wedge torso, big head with a hair / cap block.
    36 tris. Origin = seat level under the hips, facing +Z."""
    # lap / thighs
    lp.box((-0.2, 0.0, -0.05), (0.2, 0.24, 0.3), CLOTH_D, skip='-y -z', cols={'+y': tone(CLOTH_D, 1.1)})         # 8
    # torso from the seat up (its back closes the lap block): hips -> broad shoulders
    lp.taper_box(0.0, 0.66, (0.2, 0.118), (0.235, 0.13), CLOTH, c0=(0, 0.0), c1=(0, lean), skip='-y',
                 cols={'+x': CLOTH_2, '-x': CLOTH_2, '+y': CLOTH_2})                                              # 10
    # head (narrow chin, wide crown); back of the head is hair
    lp.taper_box(0.65, 0.93, (0.102, 0.098), (0.14, 0.13), skin, c0=(0, lean + 0.015), c1=(0, lean + 0.02),
                 skip='-y +y', cols={'-z': hair, '+x': tone(skin, 0.93), '-x': tone(skin, 0.93)})                 # 8
    # hair / cap block sitting on the crown, a little proud of the face = fringe
    lp.box((-0.152, 0.87, lean - 0.125), (0.152, 1.02, lean + 0.165), hair, skip='-y',
           cols={'+y': tone(hair, 1.25) if hair != CLOTH else tone(hair, 1.04)})                                  # 10


def _arm(lp, p0, p1, skin, r=0.062, cap=True):
    # capped arms end in a skin coloured hand; uncapped ones taper to a wrist hidden in what they hold
    lp.prism(p0, p1, r, r * (0.8 if cap else 0.3), 3, CLOTH_2, cap0=False, cap1=cap, cap_col=skin, flat=False,
             ref=(0, 0, 1), cols=[CLOTH, CLOTH_2, CLOTH_2])


def build_crowd(kind):
    lp = LowPoly(shade=0.10)
    if kind == 'a':       # both arms up, neck scarf
        skin, hair = '#f3c9a3', '#4a2f22'
        _fan_body(lp, skin, hair)
        _arm(lp, (-0.19, 0.58, 0.0), (-0.4, 1.17, 0.07), skin)
        _arm(lp, (0.19, 0.58, 0.0), (0.4, 1.17, 0.07), skin)
        # neck scarf (darker neutral -> second tint tone)
        lp.taper_box(0.61, 0.71, (0.17, 0.15), (0.13, 0.13), CLOTH_D, c0=(0, 0.005), skip='-y',
                     cols={'+y': tone(CLOTH_D, 1.08)})                                                            # 10
        meta = {'pose': 'arms up'}
    elif kind == 'b':     # waving a flag, wears a cap
        skin, hair = '#cf9565', CLOTH
        _fan_body(lp, skin, hair)
        _arm(lp, (0.19, 0.58, 0.0), (0.42, 1.06, 0.1), skin)
        _arm(lp, (-0.19, 0.58, 0.0), (-0.33, 0.3, 0.2), skin)
        lp.prism((0.42, 0.96, 0.1), (0.47, 1.46, 0.1), 0.016, 0.016, 3, CLOTH_D, cap0=False, cap1=False, flat=False)
        # planar flag (a parallelogram hanging off the pole towards -X, drifting forward)
        f0, f1, dv = Vector((0.468, 1.44, 0.1)), Vector((0.436, 1.12, 0.1)), Vector((-0.5, 0.06, 0.07))
        lp.quad(f0, f1, f1 + dv, f0 + dv, '#f4f4f4', double=True, back_col='#e0e0e0', want=(0, 0, 1), thick=0.004)
        meta = {'pose': 'flag'}
    else:                 # scarf held overhead
        skin, hair = '#8a5a3c', '#17171b'
        _fan_body(lp, skin, hair)
        _arm(lp, (-0.19, 0.58, 0.0), (-0.42, 1.14, 0.05), skin, cap=False)
        _arm(lp, (0.19, 0.58, 0.0), (0.42, 1.14, 0.05), skin, cap=False)
        # The scarf is bowed in plan (centre forward, ends swept back) so that neighbours standing one
        # seat apart never put their scarves in the same plane (coplanar copies would z-fight).
        xs = [-0.5, -0.17, 0.17, 0.5]
        ys = [1.12, 1.2, 1.2, 1.12]
        zs = [-0.02, 0.14, 0.14, -0.02]
        cs = ['#f4f4f4', CLOTH_D, '#f4f4f4']
        for i in range(3):
            lp.quad((xs[i], ys[i] - 0.075, zs[i]), (xs[i + 1], ys[i + 1] - 0.075, zs[i + 1]),
                    (xs[i + 1], ys[i + 1] + 0.075, zs[i + 1]), (xs[i], ys[i] + 0.075, zs[i]), cs[i],
                    double=True, back_col=tone(cs[i], 0.93), thick=0.004)
        meta = {'pose': 'scarf'}
    meta['seatedOn'] = 'origin = seat / ground level, faces +z'
    return lp, None, meta


# ---------------------------------------------------------------------------
# registry
# ---------------------------------------------------------------------------
def _ball(v):
    return lambda: build_ball(v)


PROPS = [
    # id, builder, budget, desc, anchor
    ('goal', build_goal, 600, 'Goal frame for a 5.5 x 2.4 x 2.0 m mouth (no net - simulated in game). White posts/crossbar '
     '0.12 m with red bands, steel box back frame. Origin = centre of goal line on the ground, opening faces +Z.',
     'ground-centre'),
    ('fence', build_fence, 120, 'Pitch-side advertising-board barrier, 4 m long x 1.0 m high, tileable along X '
     '(x -2..2), striped boards face +Z (pitch side), red top rail, two back supports.', 'ground-centre'),
    ('stand', build_stand, 1500, 'Spectator stand module 12 m wide (x -6..6, tileable along X), facing +Z: parapet with '
     'tunnel mouth and banners, 4 tiers of mosaic seat strips, 2 amber aisles with steps, navy back wall with windows, '
     'striped cantilever roof on 3 supports, 2 pennants.', 'ground-centre'),
    ('floodlight', build_floodlight, 500, '14 m floodlight tower: concrete base, tapered lattice mast with red/white '
     'collars, tilted 4x3 lamp bank facing +Z (lamp faces in hk_emit).', 'ground-centre'),
    ('cornerflag', build_cornerflag, 40, 'Corner flag: 1.6 m red/white pole on a rubber base, bent red/orange pennant '
     'pointing +X.', 'ground-centre'),
    ('scoreboard', build_scoreboard, 400, 'Retro stadium scoreboard on two legs: blank dark 8 x 4.5 m screen facing +Z '
     '(the game draws on it), glowing amber rim and marquee bulbs + star crest in hk_emit, horn speakers.',
     'ground-centre'),
    ('ball_classic', _ball('ball_classic'), 400, None, 'centre'),
    ('ball_fire', _ball('ball_fire'), 400, None, 'centre'),
    ('ball_ice', _ball('ball_ice'), 400, None, 'centre'),
    ('ball_thunder', _ball('ball_thunder'), 400, None, 'centre'),
    ('ball_spirit', _ball('ball_spirit'), 400, None, 'centre'),
    ('trophy', build_trophy, 800, 'Heroic golden cup, 0.9 m tall: lidded faceted bowl with a red band, two handles, '
     'faceted star finial, dark octagonal base with a plaque. Front faces +Z.', 'ground-centre'),
    ('dugout', build_dugout, 400, 'Team shelter 5 m wide: curved glass roof on three red ribs, glass sides, cream bench '
     'with five seat pads, opening faces +Z.', 'ground-centre'),
    ('crowd_a', lambda: build_crowd('a'), 60, 'Seated fan, both arms up. Neutral white/grey clothing for per-team tint, '
     'skin tone head. Faces +Z, origin at seat level.', 'ground-centre'),
    ('crowd_b', lambda: build_crowd('b'), 60, 'Seated fan waving a white (tintable) flag, cap. Neutral clothing, skin '
     'tone head. Faces +Z, origin at seat level.', 'ground-centre'),
    ('crowd_c', lambda: build_crowd('c'), 60, 'Seated fan holding a striped scarf overhead. Neutral clothing, skin tone '
     'head. Faces +Z, origin at seat level.', 'ground-centre'),
]


def build_one(pid, fn, budget, desc, anchor):
    hk.reset_scene()
    lp, emit, meta = fn()
    ob = lp.to_object(pid, emit_color=emit)
    path = os.path.join(OUT, pid + '.glb')
    hk.export_glb(ob, path)
    info = hk.check_glb(path, max_tris=budget)
    if lp.skipped:
        print('  note: %d degenerate faces skipped' % lp.skipped)
    if desc is None:
        desc = 'Soccer ball, truncated-icosahedron panels, radius 0.11 m, origin at centre: ' + BALLS[pid]['desc'] + '.'
    entry = {'id': pid, 'file': 'assets/props/%s.glb' % pid, 'tris': info['tris'], 'size': info['size'],
             'theme': 'any', 'desc': desc, 'anchor': anchor, 'emissive': info['emissive'],
             'budget': budget, 'bbox': {'min': info['min'], 'max': info['max']}, 'meta': meta}
    print('BUILT %-13s tris %4d / %4d  size %s  prims %s' % (
        pid, info['tris'], budget, info['size'], [(p['material'], p['tris']) for p in info['prims']]))
    return entry


def main(argv):
    want = set(argv)
    unknown = want - {p[0] for p in PROPS}
    if unknown:
        raise SystemExit('unknown prop ids: %s' % sorted(unknown))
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
        json.dump({'set': 'kit', 'props': props}, fh, indent=1, ensure_ascii=False)
        fh.write('\n')
    print('WROTE', INDEX, len(props), 'props')


if __name__ == '__main__':
    main(sys.argv[1:])
