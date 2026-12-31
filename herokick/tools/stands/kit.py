#!/usr/bin/env python3
"""tools/stands/kit.py - the stands kit: small modules that stands.js lays out into a whole ground.

    /opt/hk-venv/bin/python tools/stands/kit.py [--preview out.png]     -> assets/props/stands_kit.glb + index.stands.json

Coordinates (glTF): +X along the front line, +Y up, +Z towards the pitch, metres. Every module starts at z = 0 on its front
line and grows to -Z, so the same part serves the straights and, bent by stands.js, the corners.
Material name = slot = tile of the painted trim sheet (tools/stands/trim.py): step riser seat para wall roof wood cap aisle glow
banA banB, and 'flat' (vertex colour only). COLOR_0 = baked occlusion x tint. UVs are in tiles.
Modules carry no text and no real marks.
"""
import json
import math
import os
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
PROPS = os.path.join(HERE, '..', '..', 'assets', 'props')
SCALE = dict(step=(2, 1.0), riser=(2, 0.5), seat=(2, 1), para=(2, 1), wall=(3, 1.5), roof=(3, 1.5), wood=(1.5, 1), cap=(2, 1), aisle=(1, 1), glow=(1, 0.5), banA=(4, 1), banB=(2, 1), flat=(1, 1))
STRIP = {'wood', 'cap'}
B, TREAD, RISE = 2.0, 0.80, 0.48                   # bay width, row depth, row height
FLOOR, PARA = 0.75, 1.28                           # floor of row 0 above the pitch, top of the parapet
KIT = {}


def srgb(c):
    if isinstance(c, str):
        s = c.lstrip('#')
        c = tuple(int(s[i:i + 2], 16) / 255 for i in (0, 2, 4))
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)


class Mod:
    def __init__(self, name, width=B, ao=True, tile=True, meta=None, ground=True):
        self.f, self.name, self.width, self.ao, self.tile, self.meta, self.ground = [], name, width, ao, tile, meta or {}, ground
        KIT[name] = self

    def face(self, pts, slot, uv=None, tint=(1, 1, 1), ao=True, double=False):
        """CCW polygon. uv: None auto, or a list of (u, v) in tiles"""
        pts = [Vector(p) for p in pts]
        n = Vector((0, 0, 0))
        for i in range(len(pts)):
            n += pts[i].cross(pts[(i + 1) % len(pts)])
        if n.length < 1e-9:
            return
        n.normalize()
        if isinstance(tint, str):
            tint = srgb(tint)
        tl = tint if isinstance(tint, list) else [tint] * len(pts)
        if uv is None:
            uv = self.auto(pts, n, slot)
        self.f.append((pts, n, slot, uv, tl, ao))
        if double:
            q = [p - n * 0.012 for p in reversed(pts)]
            self.f.append((q, -n, slot, list(reversed(uv)), list(reversed(tl)), ao))

    def auto(self, pts, n, slot):
        su, sv = SCALE[slot]
        if slot in STRIP and len(pts) == 4:
            a, b = (pts[1] - pts[0]).length, (pts[2] - pts[1]).length
            if a >= b:
                return [(0, 0), (a / su, 0), (a / su, 1), (0, 1)]
            return [(0, 1), (0, 0), (b / su, 0), (b / su, 1)]
        ax = max(range(3), key=lambda i: abs(n[i]))
        f = {1: lambda p: (p.x, -p.z), 2: lambda p: (p.x, p.y), 0: lambda p: (p.z, p.y)}[ax]
        return [(f(p)[0] / su, f(p)[1] / sv) for p in pts]

    def quad(self, a, b, c, d, slot, **k):
        self.face([a, b, c, d], slot, **k)

    def front(self, x0, x1, y0, y1, z, slot, v=None, **k):
        """quad facing +z; v = (v0, v1) explicit"""
        uv = None
        if v:
            su = SCALE[slot][0]
            uv = [(x0 / su, v[0]), (x1 / su, v[0]), (x1 / su, v[1]), (x0 / su, v[1])]
        self.quad((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z), slot, uv=uv, **k)

    def top(self, x0, x1, z0, z1, y, slot, v=None, **k):
        """quad facing up, z0 = front (larger)"""
        uv = None
        if v:
            su = SCALE[slot][0]
            uv = [(x0 / su, v[0]), (x1 / su, v[0]), (x1 / su, v[1]), (x0 / su, v[1])]
        self.quad((x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1), slot, uv=uv, **k)

    def box(self, x0, x1, y0, y1, z0, z1, slot, faces='FBLRTD', **k):
        """z0 back < z1 front"""
        P = {'F': [(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], 'B': [(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)],
             'R': [(x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)], 'L': [(x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)],
             'T': [(x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)], 'D': [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)]}
        for f in faces:
            self.face(P[f], slot, **k)

    def loft(self, rings, slot, close=True, caps=False, v_len=None, flip=False, **k):
        """rings: list of equally long point lists; quads between neighbours. u runs round the ring"""
        n = len(rings[0])
        for r in range(len(rings) - 1):
            a, b = rings[r], rings[r + 1]
            for i in range(n if close else n - 1):
                j = (i + 1) % n
                p = [a[i], a[j], b[j], b[i]]
                su = SCALE[slot][0]
                uv = None
                if v_len:
                    uv = [(i * v_len[0], r * v_len[1]), ((i + 1) * v_len[0], r * v_len[1]), ((i + 1) * v_len[0], (r + 1) * v_len[1]), (i * v_len[0], (r + 1) * v_len[1])]
                if flip:
                    p.reverse()
                    uv = uv and list(reversed(uv))
                if (Vector(p[0]) - Vector(p[1])).length < 1e-5:
                    p, uv = p[1:], uv and uv[1:]
                elif (Vector(p[2]) - Vector(p[3])).length < 1e-5:
                    p, uv = p[:3], uv and uv[:3]
                self.face(p, slot, uv=uv, **k)
        if caps:
            self.face(list(reversed(rings[0])) if not flip else rings[0], slot, **k)
            self.face(rings[-1] if not flip else list(reversed(rings[-1])), slot, **k)

    def pole(self, x, z, y0, y1, r0, r1, slot, n=6, caps=True, **k):
        ring = lambda y, r: [(x + r * math.sin(2 * math.pi * (i + 0.5) / n), y, z + r * math.cos(2 * math.pi * (i + 0.5) / n)) for i in range(n)]
        self.loft([ring(y0, r0), ring(y1, r1)], slot, **k)
        if caps:
            k.pop('v_len', None)
            self.face(ring(y1, r1), slot, **k)

    def beam(self, a, b, w, h, slot, **k):
        """square bar from a to b"""
        a, b = Vector(a), Vector(b)
        d = (b - a).normalized()
        up = Vector((0, 1, 0)) if abs(d.y) < 0.95 else Vector((0, 0, 1))
        s = d.cross(up).normalized() * (w / 2)
        t = s.cross(d).normalized() * (h / 2)
        ra = [a - s - t, a + s - t, a + s + t, a - s + t]
        rb = [p + (b - a) for p in ra]
        L = (b - a).length / SCALE[slot][0]
        for i in range(4):
            j = (i + 1) % 4
            self.face([ra[j], ra[i], rb[i], rb[j]], slot, uv=[(0, 0), (0, 1), (L, 1), (L, 0)], **k)
        self.face([ra[0], ra[1], ra[2], ra[3]], slot, **k)
        self.face([rb[3], rb[2], rb[1], rb[0]], slot, **k)


# == rows ===================================================================================================================

def rows():
    # chairs with a back rest
    m = Mod('row_chair', meta=dict(hip=[0.44, -0.50]), ground=False)
    m.top(0, B, 0, -TREAD, 0, 'step'); m.front(0, B, 0, RISE, -TREAD, 'riser', v=(0, 1))
    m.front(0, B, 0.28, 0.42, -0.27, 'seat', v=(0.02, 0.22)); m.top(0, B, -0.27, -0.60, 0.42, 'seat', v=(0.22, 0.62))
    m.quad((0, 0.42, -0.60), (B, 0.42, -0.60), (B, 0.80, -0.70), (0, 0.80, -0.70), 'seat', uv=[(0, 0.62), (1, 0.62), (1, 1), (0, 1)]); m.top(0, B, -0.70, -0.76, 0.80, 'seat', v=(0.9, 1.0))
    # solid bench: the terrace itself is the seat, a mat or rug on it
    m = Mod('row_bench', meta=dict(hip=[0.44, -0.50]), ground=False)
    m.top(0, B, 0, -0.30, 0, 'step'); m.front(0, B, 0.0, 0.30, -0.30, 'riser', v=(0, 0.6)); m.front(0, B, 0.30, 0.42, -0.26, 'seat', v=(0.02, 0.22))
    m.top(0, B, -0.26, -0.64, 0.42, 'seat', v=(0.22, 0.62)); m.top(0, B, -0.64, -TREAD, 0.42, 'step'); m.front(0, B, 0.42, RISE, -TREAD, 'riser', v=(0.8, 1.0))
    # stairs beside the blocks: two half steps per row
    m = Mod('aisle', width=1.0, ground=False)
    h = RISE / 2
    m.top(0, 1, 0, -0.4, 0, 'aisle', v=(0, 1)); m.front(0, 1, 0, h, -0.4, 'riser', v=(0, 0.5)); m.top(0, 1, -0.4, -0.8, h, 'aisle', v=(0, 1)); m.front(0, 1, h, RISE, -0.8, 'riser', v=(0, 0.5))
    m = Mod('handrail', width=0.1, tile=False, ground=False)                # one row of a stair rail
    m.pole(0.05, -0.1, 0.0, 0.92, 0.025, 0.025, 'cap', n=4, caps=False); m.beam((0.05, 0.92, -0.1), (0.05, 0.92 + RISE, -0.1 - TREAD), 0.06, 0.06, 'cap')
    # way out into the stand: three rows high, 2 m wide, origin at the tread of its first row
    m = Mod('tunnel', tile=False, ground=False, meta=dict(rows=4))
    D, HH = TREAD * 4, RISE * 4
    m.top(0, B, 0, -D, 0, 'step', tint=[(0.8,) * 3, (0.8,) * 3, (0.05,) * 3, (0.05,) * 3])
    m.box(0, 0.22, 0, HH + 0.10, -0.42, 0.02, 'cap', 'FLRT'); m.box(B - 0.22, B, 0, HH + 0.10, -0.42, 0.02, 'cap', 'FLRT')
    m.box(0.22, B - 0.22, HH - 0.28, HH + 0.10, -0.40, 0.0, 'cap', 'FDT')
    m.quad((0.22, 0, -0.4), (0.22, 0, -D), (0.22, HH, -D), (0.22, HH, -0.4), 'wall', tint=[(0.55,) * 3, (0.04,) * 3, (0.03,) * 3, (0.4,) * 3])
    m.quad((B - 0.22, 0, -D), (B - 0.22, 0, -0.4), (B - 0.22, HH, -0.4), (B - 0.22, HH, -D), 'wall', tint=[(0.04,) * 3, (0.55,) * 3, (0.4,) * 3, (0.03,) * 3])
    m.front(0.22, B - 0.22, 0, HH, -D, 'flat', tint=(0.004, 0.005, 0.008), ao=False)
    m.top(0, B, -0.40, -D, HH, 'step'); m.front(0.5, B - 0.5, HH - 0.20, HH - 0.02, 0.012, 'glow', ao=False)
    for x in (0.0, B):                                                      # cheeks that close the cut rows
        s = -1 if x == 0 else 1
        p = [(x, 0, 0), (x, HH, -D), (x, HH, 0)]
        m.face(p if s > 0 else list(reversed(p)), 'wall'); m.face(list(reversed(p)) if s > 0 else p, 'wall')


# == parapets ===============================================================================================================

def coping(m, x0, x1, y0, y1, z0, z1, slot='cap', snow=False):
    m.box(x0, x1, y0, y1, z0, z1, slot, 'FBTD')


def paras():
    H = PARA
    m = Mod('para_panel')                                                   # arena: panel wall, white coping, chrome rail
    m.front(0, B, 0, H - 0.10, 0, 'para', v=(0, 0.86)); coping(m, 0, B, H - 0.10, H, -0.24, 0.05); m.front(0, B, 0.35, H - 0.1, -0.23, 'step')
    m.quad((B, 0.35, -0.23), (0, 0.35, -0.23), (0, H - 0.1, -0.23), (B, H - 0.1, -0.23), 'riser')
    for x in (0.0,):
        m.box(x - 0.07, x + 0.07, 0, H - 0.10, 0.0, 0.05, 'cap', 'FLR')
    for x in (0.5, 1.5):
        m.pole(x, -0.10, H, H + 0.34, 0.02, 0.02, 'cap', n=4, caps=False)
    m.beam((0, H + 0.35, -0.10), (B, H + 0.35, -0.10), 0.045, 0.045, 'cap')

    m = Mod('para_timber')                                                  # ice: planks between posts, snow lying on the beam
    m.front(0, B, 0, H - 0.12, 0, 'para', v=(0, 0.97)); m.quad((B, 0.35, -0.2), (0, 0.35, -0.2), (0, H - 0.1, -0.2), (B, H - 0.1, -0.2), 'riser')
    xs = [0, 0.3, 0.62, 1.0, 1.36, 1.7, B]
    hs = [0.13, 0.20, 0.15, 0.22, 0.16, 0.21, 0.13]
    for i in range(6):
        a, b, ha, hb = xs[i], xs[i + 1], hs[i], hs[i + 1]
        y = H - 0.13
        prof = lambda x, h: [(x, y - 0.03, 0.10), (x, y + h * 0.65, 0.09), (x, y + h, -0.04), (x, y + h * 0.7, -0.24), (x, y - 0.03, -0.27)]
        m.loft([prof(a, ha), prof(b, hb)], 'cap', close=False, flip=True, v_len=(0.25, 0.15))
    for x in (0.0,):
        m.box(x - 0.09, x + 0.09, 0, H + 0.14, -0.10, 0.09, 'wood', 'FLRB'); s = 0.13
        m.loft([[(x - s, H + 0.12, 0.13), (x + s, H + 0.12, 0.13), (x + s, H + 0.12, -0.14), (x - s, H + 0.12, -0.14)], [(x - 0.08, H + 0.28, 0.07), (x + 0.08, H + 0.28, 0.07), (x + 0.08, H + 0.28, -0.08), (x - 0.08, H + 0.28, -0.08)]], 'cap')
        m.face([(x - 0.08, H + 0.28, 0.07), (x + 0.08, H + 0.28, 0.07), (x + 0.08, H + 0.28, -0.08), (x - 0.08, H + 0.28, -0.08)], 'cap')

    m = Mod('para_stone')                                                   # palace: stone balustrade with lotus posts
    m.front(0, B, 0, H - 0.22, 0, 'para', v=(0, 0.80)); m.box(0, B, H - 0.26, H - 0.12, -0.16, 0.05, 'para', 'FBTD', tint=(1.12, 1.1, 1.05)); m.quad((B, 0.3, -0.14), (0, 0.3, -0.14), (0, H - 0.2, -0.14), (B, H - 0.2, -0.14), 'riser')
    x = 0.0
    m.box(x - 0.11, x + 0.11, 0, H - 0.02, -0.14, 0.09, 'step', 'FLRB')
    r = lambda y, s: [(x - s, y, 0.09 - 0.115 + s), (x + s, y, 0.09 - 0.115 + s), (x + s, y, -0.025 - s), (x - s, y, -0.025 - s)]
    m.loft([r(H - 0.02, 0.15), r(H + 0.05, 0.15), r(H + 0.10, 0.08), r(H + 0.22, 0.14), r(H + 0.34, 0.09), r(H + 0.42, 0.0)], 'step')
    m.beam((0, H - 0.02, -0.03), (B, H - 0.02, -0.03), 0.10, 0.09, 'wood')

    m = Mod('para_clay')                                                    # village: field-stone wall with a tiled coping
    m.front(0, B, 0, H - 0.18, 0, 'para', v=(0, 1.0)); m.quad((B, 0.3, -0.24), (0, 0.3, -0.24), (0, H - 0.18, -0.24), (B, H - 0.18, -0.24), 'riser')
    n = 8
    for i in range(n):
        a, b = B * i / n, B * (i + 1) / n
        lift = 0.035 if i % 2 else 0.0
        m.quad((a, H - 0.21 + lift, 0.13), (b, H - 0.21 + lift, 0.13), (b, H + 0.02 + lift, -0.12), (a, H + 0.02 + lift, -0.12), 'cap', uv=[(i / n, 0), ((i + 1) / n, 0), ((i + 1) / n, 1), (i / n, 1)])
        m.quad((b, H - 0.21 + lift, -0.37), (a, H - 0.21 + lift, -0.37), (a, H + 0.02 + lift, -0.12), (b, H + 0.02 + lift, -0.12), 'cap', uv=[(i / n, 0), ((i + 1) / n, 0), ((i + 1) / n, 1), (i / n, 1)])
        if i % 2:
            m.front(a, b, H - 0.26, H - 0.21 + lift, 0.13, 'cap', v=(0, 0.2), tint=(1.25, 1.25, 1.25))
    m.quad((0, H - 0.21, 0.0), (B, H - 0.21, 0.0), (B, H - 0.21, 0.13), (0, H - 0.21, 0.13), 'riser', tint=(0.4, 0.4, 0.4)) if False else None
    m.beam((0, H + 0.06, -0.12), (B, H + 0.06, -0.12), 0.12, 0.11, 'cap', tint=(0.9, 0.9, 0.95))

    m = Mod('para_deck')                                                    # beach: painted boards, rope on driftwood posts
    ws = [0.0, 0.24, 0.45, 0.70, 0.92, 1.16, 1.36, 1.60, 1.80, B]
    hs = [0.02, -0.05, 0.05, -0.02, 0.03, -0.06, 0.04, 0.0, -0.04]
    for i in range(9):
        a, b, y = ws[i], ws[i + 1], H - 0.06 + hs[i]
        m.front(a + 0.008, b - 0.008, 0, y, 0.012 * (i % 2), 'para', v=(0, 0.98 * y / (H - 0.06)))
        m.top(a + 0.008, b - 0.008, 0.012 * (i % 2), -0.05, y, 'cap', v=(0.4, 0.6))
    m.quad((B, 0.3, -0.05), (0, 0.3, -0.05), (0, H - 0.12, -0.05), (B, H - 0.12, -0.05), 'riser')
    m.pole(0, -0.12, 0, H + 0.42, 0.075, 0.06, 'wood', n=6)
    P = [Vector((B * t, H + 0.34 - 0.20 * math.sin(math.pi * t), -0.12)) for t in (0, 0.25, 0.5, 0.75, 1)]
    for a, b in zip(P, P[1:]):
        m.beam(a, b, 0.05, 0.05, 'cap')

    m = Mod('para_hull')                                                    # moon: hull plates, a light line, rounded top
    prof = [(0.05, 0.0, 0.0), (0.05, 0.24, 0.20), (0.0, 0.30, 0.24), (0.0, 0.76, 0.58), (0.03, 0.80, 0.62), (0.03, 0.92, 0.70), (0.0, 0.96, 0.74), (0.0, H - 0.14, 0.92), (-0.05, H - 0.03, 0.97), (-0.12, H, 1.0), (-0.22, H, 1.0)]
    for (za, ya, va), (zb, yb, vb) in zip(prof, prof[1:]):
        lamp = abs(ya - 0.80) < 1e-6
        m.quad((0, ya, za), (B, ya, za), (B, yb, zb), (0, yb, zb), 'glow' if lamp else 'para', uv=[(0, 0.2 if lamp else va), (1, 0.2 if lamp else va), (1, 0.8 if lamp else vb), (0, 0.8 if lamp else vb)], ao=not lamp)
    m.quad((B, 0.3, -0.22), (0, 0.3, -0.22), (0, H, -0.22), (B, H, -0.22), 'riser')
    m.box(-0.06, 0.06, 0, H + 0.03, -0.18, 0.08, 'wood', 'FLRT')
    for x in (0.7, 1.4):
        m.pole(x, -0.12, H, H + 0.30, 0.02, 0.02, 'wood', n=4, caps=False)
    m.beam((0, H + 0.31, -0.12), (B, H + 0.31, -0.12), 0.05, 0.05, 'cap')

    m = Mod('para_basalt')                                                  # volcano: hexagonal columns, broken tops, embers
    n, s = 7, B / 7
    tops = [0.02, 0.22, -0.10, 0.12, -0.16, 0.30, -0.04]
    for i in range(n):
        x0, x1, y = i * s, (i + 1) * s, H - 0.06 + tops[i]
        a, b, zf = x0 + s * 0.27, x1 - s * 0.27, 0.10 + 0.04 * ((i * 3) % 4) / 3
        for (xa, za, xb, zb, t) in ((x0, 0.0, a, zf, 1.1), (a, zf, b, zf, 1.0), (b, zf, x1, 0.0, 0.62)):
            m.quad((xa, 0, za), (xb, 0, zb), (xb, y, zb), (xa, y, za), 'para', uv=[(xa / B, 0), (xb / B, 0), (xb / B, 1), (xa / B, 1)], tint=(t, t, t))
        m.face([(x0, y, 0), (a, y, zf), (b, y, zf), (x1, y, 0), (x1 - 0.05, y, -0.22), (x0 + 0.05, y, -0.22)], 'step', tint=(1.5, 1.45, 1.4))
        m.quad((x1, 0.3, -0.22), (x0, 0.3, -0.22), (x0, y, -0.22), (x1, y, -0.22), 'riser')

    m = Mod('para_pylon')                                                   # desert: leaning wall with a hollow cornice
    prof = [(0.10, 0.0, 0.0), (0.0, H - 0.26, 0.84)]
    m.quad((0, 0, 0.10), (B, 0, 0.10), (B, H - 0.26, 0.0), (0, H - 0.26, 0.0), 'para', uv=[(0, 0), (1, 0), (1, 0.84), (0, 0.84)])
    cv = [(0.03, H - 0.26, 0.0), (0.03, H - 0.21, 0.14), (0.0, H - 0.20, 0.14), (0.03, H - 0.08, 0.6), (0.11, H + 0.02, 1.0), (0.11, H + 0.10, 1.0), (-0.24, H + 0.10, 0.9)]
    for (za, ya, va), (zb, yb, vb) in zip(cv, cv[1:]):
        if abs(za - zb) < 1e-6 and ya > H:
            m.front(0, B, ya, yb, za, 'step')
        else:
            m.quad((0, ya, za), (B, ya, za), (B, yb, zb), (0, yb, zb), 'step' if yb > H + 0.05 else 'cap', uv=None if yb > H + 0.05 else [(0, va), (1, va), (1, vb), (0, vb)])
    m.quad((B, 0.3, -0.24), (0, 0.3, -0.24), (0, H + 0.1, -0.24), (B, H + 0.1, -0.24), 'riser')
    m.loft([[(-0.16, 0, 0.17), (0.16, 0, 0.17), (0.16, 0, -0.05), (-0.16, 0, -0.05)], [(-0.12, H + 0.06, 0.12), (0.12, H + 0.06, 0.12), (0.12, H + 0.06, -0.1), (-0.12, H + 0.06, -0.1)]], 'step')


# == backs, fascia, end walls ===============================================================================================

def backs():
    m = Mod('back_wall', ground=False)                                      # behind the last row, 2.3 m, with a window band and a rim
    m.front(0, B, 0, 1.05, 0, 'wall'); m.front(0, B, 1.05, 1.75, -0.04, 'glow', v=(0, 1.4), tint=(0.55, 0.55, 0.55), ao=False); m.front(0, B, 1.75, 2.3, 0, 'wall')
    m.box(-0.07, 0.07, 0, 2.3, -0.05, 0.09, 'wood', 'FLR'); m.box(0, B, 2.3, 2.46, -0.2, 0.12, 'cap', 'FBTD')
    m = Mod('back_low', ground=False)                                       # open sky: a waist-high back rail wall
    m.front(0, B, 0, 1.0, 0, 'wall'); m.box(0, B, 1.0, 1.12, -0.18, 0.06, 'cap', 'FBTD'); m.box(-0.07, 0.07, 0, 1.2, -0.12, 0.07, 'wood', 'FLRT')
    m = Mod('back_skin', ground=False)                                      # outside of a tier: unit quad, 1 m high, stretched by the layout
    m.quad((B, 0, 0), (0, 0, 0), (0, 1, 0), (B, 1, 0), 'wall', ao=False)
    m = Mod('fascia', ground=False)                                         # front of an upper tier: soffit, panel, LED slot, coping (origin = floor of its first row)
    m.front(0, B, -0.62, 0.40, 0.0, 'wall', tint=(0.9, 0.9, 0.95)); m.box(0, B, 0.40, 0.52, -0.2, 0.06, 'cap', 'FBTD'); m.box(0, B, -0.70, -0.62, -0.3, 0.05, 'cap', 'FD')
    m.quad((0, -0.70, -4.2), (B, -0.70, -4.2), (B, -0.70, -0.3), (0, -0.70, -0.3), 'step', tint=[(0.12,) * 3, (0.12,) * 3, (0.4,) * 3, (0.4,) * 3], ao=False)
    m.quad((B, 0.0, -0.2), (0, 0.0, -0.2), (0, 0.4, -0.2), (B, 0.4, -0.2), 'riser')
    for x in (0.5, 1.5):
        m.pole(x, -0.08, 0.52, 0.86, 0.02, 0.02, 'cap', n=4, caps=False)
    m.beam((0, 0.87, -0.08), (B, 0.87, -0.08), 0.045, 0.045, 'cap')
    m = Mod('end_row', width=0.2, tile=False, ground=False, meta=dict(note='one row of the closing wall at a free end, faces -x, x = 0'))
    y0 = -FLOOR
    m.quad((0, -1, -TREAD), (0, -1, 0), (0, 0.98, 0), (0, 0.98 + RISE, -TREAD), 'wall', uv=[(TREAD / 3, 0), (0, 0), (0, 1.3), (TREAD / 3, 1.62)])
    m.beam((-0.0, 1.02, 0.0), (-0.0, 1.02 + RISE, -TREAD), 0.18, 0.10, 'cap')
    m.quad((0.02, 0, 0), (0.02, 0, -TREAD), (0.02, 0.98 + RISE, -TREAD), (0.02, 0.98, 0), 'wall', tint=(0.8, 0.8, 0.8))


# == roofs (4 m bays, origin = floor of the last row at the back wall, growing +z over the crowd) ===============================

def roofs():
    W4 = 4.0
    m = Mod('roof_steel', width=W4, ground=False, meta=dict(front=5.6, y=5.0))   # white cantilever with a lamp strip
    yb, yf, zf = 3.5, 4.7, 5.6
    m.quad((0, yf + 0.16, zf), (W4, yf + 0.16, zf), (W4, yb + 0.2, -1.2), (0, yb + 0.2, -1.2), 'roof', uv=[(0, 0), (4 / 3, 0), (4 / 3, 4.6), (0, 4.6)])
    m.quad((0, yb, -1.2), (W4, yb, -1.2), (W4, yf - 0.10, zf), (0, yf - 0.10, zf), 'roof', uv=[(0, 4.6), (4 / 3, 4.6), (4 / 3, 0), (0, 0)], tint=(1.25, 0.95, 1.4))
    m.quad((0, yf - 0.34, zf + 0.06), (W4, yf - 0.34, zf + 0.06), (W4, yf + 0.24, zf + 0.14), (0, yf + 0.24, zf + 0.14), 'para', uv=[(0, 0.2), (2, 0.2), (2, 1), (0, 1)])
    m.quad((0, yf - 0.34, zf - 0.5), (W4, yf - 0.34, zf - 0.5), (W4, yf - 0.34, zf + 0.06), (0, yf - 0.34, zf + 0.06), 'glow', uv=[(0, 0), (4, 0), (4, 1), (0, 1)], ao=False, tint=(1.5, 1.5, 1.5))
    m.quad((W4, yb + 0.2, -1.2), (0, yb + 0.2, -1.2), (0, yb - 0.1, -1.2), (W4, yb - 0.1, -1.2), 'cap')
    for x in (0.0,):
        m.beam((x, 0, -0.55), (x, yb, -0.55), 0.26, 0.26, 'wood'); m.beam((x, yb - 0.25, -1.0), (x, yf - 0.32, zf - 0.55), 0.16, 0.34, 'wood')
        m.beam((x, 1.7, -0.5), (x, yb + 0.45, 2.6), 0.12, 0.14, 'wood'); m.beam((x, yb, -0.55), (x, yf + 1.1, 0.2), 0.14, 0.14, 'wood'); m.beam((x, yf + 1.1, 0.2), (x, yf + 0.1, 4.6), 0.07, 0.07, 'wood')

    m = Mod('roof_lodge', width=W4, ground=False, meta=dict(front=3.2, y=4.3))    # snow on a timber gable, carved beam, icicles, a lantern
    ridge, ey, zf, zb = 4.35, 2.95, 3.2, -1.1
    zr = 0.9
    m.quad((0, ey, zf), (W4, ey, zf), (W4, ridge, zr), (0, ridge, zr), 'roof', uv=[(0, 0), (4 / 3, 0), (4 / 3, 1.7), (0, 1.7)])
    m.quad((W4, ey, zb), (0, ey, zb), (0, ridge, zr), (W4, ridge, zr), 'roof', uv=[(4 / 3, 0), (0, 0), (0, 1.5), (4 / 3, 1.5)])
    xs = [0, 0.5, 1.1, 1.7, 2.3, 2.9, 3.4, W4]
    dr = [0.10, 0.20, 0.08, 0.17, 0.10, 0.22, 0.12, 0.10]
    for i in range(7):                                                      # the thick lip of the snow
        a, b = xs[i], xs[i + 1]
        m.quad((a, ey - dr[i], zf + 0.05), (b, ey - dr[i + 1], zf + 0.05), (b, ey + 0.16, zf - 0.02), (a, ey + 0.16, zf - 0.02), 'cap', uv=[(a / 2, 0.1), (b / 2, 0.1), (b / 2, 0.9), (a / 2, 0.9)])
        m.quad((a, ey + 0.16, zf - 0.02), (b, ey + 0.16, zf - 0.02), (b, ey + 0.27, zf - 0.55), (a, ey + 0.27, zf - 0.55), 'cap', uv=[(a / 2, 0.5), (b / 2, 0.5), (b / 2, 1), (a / 2, 1)])
    m.quad((W4, ey - 0.02, zf), (0, ey - 0.02, zf), (0, ridge - 0.06, zr), (W4, ridge - 0.06, zr), 'wood', tint=(0.35, 0.33, 0.33)); m.quad((0, ey - 0.02, zb), (W4, ey - 0.02, zb), (W4, ridge - 0.06, zr), (0, ridge - 0.06, zr), 'wood', tint=(0.28, 0.27, 0.27))
    m.box(0, W4, ey - 0.42, ey - 0.10, zf - 0.42, zf - 0.22, 'wood', 'FBD'); m.box(0, W4, ridge - 0.02, ridge + 0.20, zr - 0.25, zr + 0.25, 'cap', 'FBT')
    m.box(-0.13, 0.13, -1.5, ey - 0.1, zf - 0.45, zf - 0.19, 'wood', 'FBLR'); m.box(-0.13, 0.13, 0, ey, -0.5, -0.24, 'wood', 'FBLR')
    for s in (-1, 1):
        m.beam((0, ey - 1.0, zf - 0.32), (s * 0.8, ey - 0.30, zf - 0.32), 0.12, 0.12, 'wood')
    for x in (0.7, 1.35, 1.9, 2.6, 3.1, 3.6):
        L = 0.22 + 0.16 * ((x * 7) % 1); a = 0.05
        m.face([(x - a, ey - 0.12, zf + 0.04), (x, ey - 0.12 - L, zf + 0.04), (x + a, ey - 0.12, zf + 0.04)], 'cap', uv=[(0, 0.5), (0.05, 0.1), (0.1, 0.5)])
    m.box(1.82, 2.18, ey - 1.18, ey - 0.66, zf - 0.50, zf - 0.14, 'glow', 'FBLRD', ao=False, tint=(1.4, 1.4, 1.4)); m.box(1.76, 2.24, ey - 0.66, ey - 0.58, zf - 0.56, zf - 0.08, 'wood', 'FBLRTD'); m.beam((2.0, ey - 0.58, zf - 0.32), (2.0, ey - 0.3, zf - 0.32), 0.03, 0.03, 'wood')

    m = Mod('roof_giwa', width=W4, ground=False, meta=dict(front=3.4, y=4.6))     # tiled eaves on red columns, painted lintel
    P = [(3.45, 3.12), (2.75, 3.22), (1.95, 3.55), (1.2, 4.05), (0.65, 4.62)]
    Pb = [(-1.5, 3.12), (-0.8, 3.25), (0.0, 3.75), (0.65, 4.62)]
    vv = 0
    for (za, ya), (zb, yb) in zip(P, P[1:]):
        L = math.hypot(za - zb, ya - yb) / 1.5
        m.quad((0, ya, za), (W4, ya, za), (W4, yb, zb), (0, yb, zb), 'roof', uv=[(0, vv), (4 / 3, vv), (4 / 3, vv + L), (0, vv + L)]); vv += L
    vv = 0
    for (za, ya), (zb, yb) in zip(Pb, Pb[1:]):
        L = math.hypot(za - zb, ya - yb) / 1.5
        m.quad((W4, ya, za), (0, ya, za), (0, yb, zb), (W4, yb, zb), 'roof', uv=[(4 / 3, vv), (0, vv), (0, vv + L), (4 / 3, vv + L)]); vv += L
    for i in range(12):                                                     # round tile ends along the eaves
        x = (i + 0.31) * W4 / 12; r = 0.085
        m.face([(x + r * math.cos(t), 3.15 + r * math.sin(t), 3.47) for t in [k * math.pi / 3 for k in range(6)]], 'roof', uv=[(0.05, 0.1)] * 6, tint=(1.7, 1.7, 1.7))
    m.front(0, W4, 2.96, 3.10, 3.40, 'cap', v=(0.0, 0.3)); m.quad((0, 2.98, 3.4), (0, 2.90, 0.4), (W4, 2.90, 0.4), (W4, 2.98, 3.4), 'cap', tint=(0.45, 0.45, 0.5), uv=[(0, 0), (0, 2), (2, 2), (2, 0)])
    m.box(0, W4, 2.46, 2.92, 2.66, 2.86, 'cap', 'FBD'); m.box(0, W4, 4.58, 4.92, 0.48, 0.82, 'wall', 'FB', tint=(2.2, 2.3, 2.4)); m.box(0, W4, 4.92, 5.0, 0.42, 0.88, 'roof', 'FBTD', tint=(0.8, 0.8, 0.8))
    m.pole(0, 2.76, -1.5, 2.95, 0.15, 0.14, 'wood', n=8, caps=False); m.pole(0, -0.4, 0, 3.2, 0.14, 0.14, 'wood', n=6, caps=False); m.box(-0.2, 0.2, -1.5, -1.0, 2.56, 2.96, 'step', 'FBLRT')
    m.box(-0.10, 0.10, 2.60, 2.96, 2.86, 3.25, 'cap', 'FLRD'); m.box(-0.10, 0.10, 2.35, 2.55, 2.86, 3.02, 'cap', 'FLRD')
    m.pole(2.0, 3.05, 1.98, 2.36, 0.13, 0.13, 'glow', n=6, ao=False, tint=(1.4, 0.9, 0.7)); m.pole(2.0, 3.05, 2.36, 2.42, 0.15, 0.15, 'wood', n=6); m.beam((2.0, 2.42, 3.05), (2.0, 2.98, 3.05), 0.02, 0.02, 'wood'); m.pole(2.0, 3.05, 1.66, 1.98, 0.012, 0.03, 'flat', n=4, tint='#B8372A')

    m = Mod('roof_thatch', width=W4, ground=False, meta=dict(front=3.0, y=3.9))   # straw roof on rough poles, paper lanterns
    P = [(3.05, 2.55), (3.15, 2.80), (2.75, 3.10), (1.9, 3.52), (0.9, 3.78), (0.0, 3.62), (-0.9, 3.05), (-1.1, 2.7)]
    vv = 0
    n = 4
    for (za, ya), (zb, yb) in zip(P, P[1:]):
        L = math.hypot(za - zb, ya - yb) / 1.5
        for i in range(n):
            a, b = W4 * i / n, W4 * (i + 1) / n
            w = lambda x: 0.05 * math.sin(x * math.pi / 2 * 1.0 + 0.6) if za > 0 else 0
            m.quad((a, ya + w(a), za), (b, ya + w(b), za), (b, yb + w(b), zb), (a, yb + w(a), zb), 'roof', uv=[(a / 3, vv), (b / 3, vv), (b / 3, vv + L), (a / 3, vv + L)])
        vv += L
    m.quad((W4, 2.55, 3.05), (0, 2.55, 3.05), (0, 2.75, -1.1), (W4, 2.75, -1.1), 'riser', tint=(0.35, 0.33, 0.3), uv=[(2, 0), (0, 0), (0, 4), (2, 4)])
    m.beam((0, 2.42, 2.55), (W4, 2.42, 2.55), 0.16, 0.16, 'wood'); m.pole(0, 2.55, -1.5, 2.5, 0.10, 0.08, 'wood', n=6, caps=False); m.pole(0, -0.4, 0, 2.8, 0.10, 0.09, 'wood', n=5, caps=False)
    for s in (-1, 1):
        m.beam((0, 1.7, 2.55), (s * 0.65, 2.36, 2.55), 0.08, 0.08, 'wood')
    for x in (1.0, 3.0):
        m.pole(x, 2.75, 1.66, 2.16, 0.15, 0.15, 'glow', n=6, ao=False, tint=(1.3, 1.3, 1.3), v_len=(0.25, 1.0)); m.pole(x, 2.75, 2.16, 2.22, 0.10, 0.10, 'wood', n=6); m.beam((x, 2.22, 2.75), (x, 2.5, 2.6), 0.02, 0.02, 'wood')

    m = Mod('roof_awning', width=W4, ground=False, meta=dict(front=3.6, y=4.0))   # striped cloth on poles, scalloped edge
    nx, prof = 6, [(-0.7, 3.75), (0.7, 3.45), (2.2, 3.05), (3.6, 2.75)]
    sag = lambda x: -0.26 * math.sin(math.pi * x / W4)
    for j in range(3):
        (za, ya), (zb, yb) = prof[j + 1], prof[j]
        for i in range(nx):
            a, b = W4 * i / nx, W4 * (i + 1) / nx
            q = [(a, ya + sag(a), za), (b, yb * 0 + ya + sag(b), za), (b, yb + sag(b), zb), (a, yb + sag(a), zb)]
            uv = [(a / 3, (3 - j - 1) / 1.5), (b / 3, (3 - j - 1) / 1.5), (b / 3, (3 - j) / 1.5), (a / 3, (3 - j) / 1.5)]
            uv = [(a / 3, 0.30 + (2 - j) * 0.9), (b / 3, 0.30 + (2 - j) * 0.9), (b / 3, 0.30 + (3 - j) * 0.9), (a / 3, 0.30 + (3 - j) * 0.9)]
            m.face(q, 'roof', uv=uv); m.face([Vector(p) - Vector((0, 0.02, 0)) for p in reversed(q)], 'roof', uv=list(reversed(uv)), tint=(0.62, 0.6, 0.62))
    for i in range(nx * 2):
        a, b = W4 * i / (nx * 2), W4 * (i + 1) / (nx * 2); c = (a + b) / 2; y = prof[3][1]
        m.face([(a, y + sag(a), 3.6), (a + 0.05, y + sag(c) - 0.24, 3.63), (c, y + sag(c) - 0.34, 3.64), (b - 0.05, y + sag(c) - 0.24, 3.63), (b, y + sag(b), 3.6)], 'roof', uv=[(a / 3, 0.3), (a / 3, 0.12), (c / 3, 0.05), (b / 3, 0.12), (b / 3, 0.3)], double=True)
    m.pole(0, 3.6, -2.0, 3.05, 0.07, 0.05, 'wood', n=6); m.pole(0, 3.6, 3.05, 3.28, 0.10, 0.02, 'cap', n=6); m.pole(0, -0.7, 0, 3.95, 0.08, 0.06, 'wood', n=6)
    m.beam((0, 2.75, 3.6), (0, 3.75, -0.7), 0.05, 0.05, 'wood')

    m = Mod('roof_dome', width=W4, ground=False, meta=dict(front=4.4, y=6.0))     # quarter dome: ribs, glass cells, a light line
    R0 = 5.2
    arc = [(-0.9 + R0 - R0 * math.cos(t), R0 * math.sin(t) * 1.02 + 0.2) for t in [math.radians(a) for a in (0, 18, 36, 54, 72, 88)]]
    for k, ((za, ya), (zb, yb)) in enumerate(zip(arc, arc[1:])):
        for i in range(2):
            a, b = i * 2.0, (i + 1) * 2.0
            uv = [(i * 0.5, k * 0.5), ((i + 1) * 0.5, k * 0.5), ((i + 1) * 0.5, (k + 1) * 0.5), (i * 0.5, (k + 1) * 0.5)]
            m.quad((a, ya, za), (b, ya, za), (b, yb, zb), (a, yb, zb), 'roof', uv=uv, tint=(0.75, 0.8, 0.9)); m.quad((b, ya, za - 0.05), (a, ya, za - 0.05), (a, yb + 0.05, zb - 0.02), (b, yb + 0.05, zb - 0.02), 'roof', uv=[uv[1], uv[0], uv[3], uv[2]])
        m.beam((0, ya, za), (0, yb, zb), 0.20, 0.26, 'wood')
    ze, ye = arc[-1]
    m.box(0, W4, ye - 0.22, ye + 0.16, ze - 0.05, ze + 0.22, 'cap', 'FBTD'); m.front(0, W4, ye - 0.14, ye + 0.02, ze + 0.235, 'glow', v=(0.2, 0.8), ao=False, tint=(1.5, 1.5, 1.5)); m.box(-0.2, 0.2, -0.1, 0.9, -1.15, -0.55, 'wall', 'FLRT')

    m = Mod('roof_lintel', width=W4, ground=False, meta=dict(front=3.0, y=4.4))   # painted columns, architrave, hollow cornice
    for zc in (2.6,):
        ring = lambda y, r, n=8: [(r * math.sin(2 * math.pi * (i + 0.5) / n), y, zc + r * math.cos(2 * math.pi * (i + 0.5) / n)) for i in range(n)]
        m.loft([ring(-1.5, 0.30), ring(-0.95, 0.30), ring(-0.93, 0.22), ring(0.7, 0.26), ring(2.5, 0.20)], 'wood', v_len=(0.25, 0.55)); m.loft([ring(2.5, 0.20), ring(2.72, 0.30), ring(3.0, 0.40)], 'cap', v_len=(0.25, 0.5)); m.box(-0.26, 0.26, 3.0, 3.12, zc - 0.26, zc + 0.26, 'step', 'FBLRD')
    m.box(0, W4, 3.12, 3.56, 2.34, 2.86, 'para', 'FBD'); y = 3.56
    cv = [(2.86, y, 0.0), (2.89, y + 0.16, 0.5), (3.02, y + 0.30, 1.0)]
    for (za, ya, va), (zb, yb, vb) in zip(cv, cv[1:]):
        m.quad((0, ya, za), (W4, ya, za), (W4, yb, zb), (0, yb, zb), 'cap', uv=[(0, va), (2, va), (2, vb), (0, vb)])
    m.box(0, W4, y + 0.30, y + 0.40, -1.0, 3.04, 'step', 'FT'); m.quad((0, y + 0.0, -1.0), (W4, y + 0.0, -1.0), (W4, y, 2.86), (0, y, 2.86), 'riser', tint=(0.5, 0.48, 0.45)); m.box(-0.3, 0.3, 0, y, -1.0, -0.5, 'wall', 'FLR')


# == ground-level pieces ======================================================================================================

def loose():
    m = Mod('dugout', width=4.0, tile=False, meta=dict(rows=3))              # let into the front rows; origin on the front line
    D, H = 2.25, 1.98
    m.top(0, 4, 0.0, -D, 0.02, 'step', tint=(0.7, 0.7, 0.7)); m.front(0.1, 3.9, 0, H, -D, 'wall', tint=(0.5, 0.5, 0.55)); m.front(0.3, 3.7, 1.2, 1.5, -D + 0.02, 'cap', tint=(0.8, 0.8, 0.8))
    for x, f in ((0.0, 'FR'), (3.86, 'FL')):
        m.box(x, x + 0.14, 0, H, -D, 0.06, 'cap', 'F'); 
    m.quad((0.14, 0, 0.06), (0.14, 0, -D), (0.14, H, -D), (0.14, H, 0.06), 'wall', tint=(0.75, 0.75, 0.8)); m.quad((3.86, 0, -D), (3.86, 0, 0.06), (3.86, H, 0.06), (3.86, H, -D), 'wall', tint=(0.75, 0.75, 0.8))
    m.quad((0, 0, -D), (0, 0, 0.06), (0, H, 0.06), (0, H, -D), 'wall'); m.quad((4, 0, 0.06), (4, 0, -D), (4, H, -D), (4, H, 0.06), 'wall')
    m.quad((-0.06, H - 0.02, 0.36), (4.06, H - 0.02, 0.36), (4.06, H + 0.24, -D), (-0.06, H + 0.24, -D), 'roof'); m.quad((4.06, H - 0.12, 0.34), (-0.06, H - 0.12, 0.34), (-0.06, H + 0.1, -D), (4.06, H + 0.1, -D), 'roof', tint=(0.4, 0.4, 0.45)); m.front(-0.06, 4.06, H - 0.16, H + 0.02, 0.37, 'cap')
    m.front(0.3, 3.7, 0.24, 0.50, -1.25, 'seat', v=(0.0, 0.22)); m.quad((0.3, 0.50, -1.25), (3.7, 0.50, -1.25), (3.7, 0.50, -1.65), (0.3, 0.50, -1.65), 'seat', uv=[(0.15, 0.22), (1.85, 0.22), (1.85, 0.62), (0.15, 0.62)]); m.quad((0.3, 0.50, -1.65), (3.7, 0.50, -1.65), (3.7, 1.08, -1.78), (0.3, 1.08, -1.78), 'seat', uv=[(0.15, 0.62), (1.85, 0.62), (1.85, 1), (0.15, 1)])

    m = Mod('gate', width=4.0, tile=False)                                   # players' tunnel in the middle of a side or a corner
    H, D = 2.35, 3.0
    m.box(0, 0.5, 0, H + 0.2, -0.6, 0.12, 'wall', 'FLRT'); m.box(3.5, 4, 0, H + 0.2, -0.6, 0.12, 'wall', 'FLRT'); m.box(0.5, 3.5, H - 0.35, H + 0.2, -0.5, 0.08, 'para', 'FDT', tint=(1.1, 1.1, 1.1)); m.box(-0.08, 4.08, H + 0.2, H + 0.36, -0.7, 0.2, 'cap', 'FBLRTD')
    m.top(0.5, 3.5, 0.1, -D, 0.02, 'step', tint=[(0.8,) * 3, (0.8,) * 3, (0.03,) * 3, (0.03,) * 3]); m.quad((0.5, 0, 0), (0.5, 0, -D), (0.5, H, -D), (0.5, H, 0), 'wall', tint=[(0.6,) * 3, (0.03,) * 3, (0.02,) * 3, (0.5,) * 3]); m.quad((3.5, 0, -D), (3.5, 0, 0), (3.5, H, 0), (3.5, H, -D), 'wall', tint=[(0.03,) * 3, (0.6,) * 3, (0.5,) * 3, (0.02,) * 3]); m.front(0.5, 3.5, 0, H, -D, 'flat', tint=(0.004, 0.005, 0.008), ao=False)
    m.top(0, 4, -0.6, -3.2, H + 0.2, 'step'); m.quad((0, 0, -3.2), (0, 0, 0), (0, H + 0.2, 0), (0, H + 0.2, -3.2), 'wall'); m.quad((4, 0, 0), (4, 0, -3.2), (4, H + 0.2, -3.2), (4, H + 0.2, 0), 'wall')
    for x in (0.62, 3.14):
        m.box(x, x + 0.24, 1.4, 1.75, 0.12, 0.24, 'glow', 'FLRTD', ao=False, tint=(1.4, 1.4, 1.4)) if False else m.box(x - 0.24 if x < 1 else x + 0.48, (x - 0.24 if x < 1 else x + 0.48) + 0.22, 1.35, 1.72, 0.12, 0.26, 'glow', 'FLRTD', ao=False, tint=(1.4, 1.4, 1.4))

    m = Mod('screen', width=9.4, tile=False, meta=dict(screen=[0, 6.35, 0.31]))  # frame of the 8 x 4.5 m scoreboard canvas (scoreboard.js)
    m.box(-4.35, 4.35, 3.75, 4.10, -0.35, 0.36, 'cap', 'FBLRTD'); m.box(-4.35, 4.35, 8.60, 9.05, -0.35, 0.50, 'cap', 'FBLRTD'); m.box(-4.45, -4.0, 3.75, 9.05, -0.38, 0.40, 'wood', 'FBLR'); m.box(4.0, 4.45, 3.75, 9.05, -0.38, 0.40, 'wood', 'FBLR'); m.quad((4.0, 4.1, -0.3), (-4.0, 4.1, -0.3), (-4.0, 8.6, -0.3), (4.0, 8.6, -0.3), 'wall'); m.front(-4, 4, 4.1, 8.6, 0.0, 'flat', tint=(0.01, 0.012, 0.02), ao=False)
    for x in (-3.0, 3.0):
        m.beam((x, 0, -0.1), (x, 3.8, -0.1), 0.42, 0.42, 'wood'); m.beam((x, 0, -2.2), (x, 5.6, -0.35), 0.22, 0.22, 'wood')
    m.beam((-3.0, 1.2, -0.1), (3.0, 3.4, -0.1), 0.14, 0.14, 'wood'); m.beam((3.0, 1.2, -0.12), (-3.0, 3.4, -0.12), 0.14, 0.14, 'wood')
    for x in (-3.2, -1.6, 0, 1.6, 3.2):
        m.box(x - 0.35, x + 0.35, 9.05, 9.35, 0.05, 0.40, 'glow', 'FLRT', ao=False, tint=(1.3, 1.3, 1.3))

    m = Mod('mast', width=1, tile=False)                                     # light mast for grounds without the steel floodlight
    m.pole(0, 0, 0, 11.0, 0.26, 0.15, 'wood', n=6); m.beam((-1.5, 9.4, 0.12), (1.5, 9.4, 0.12), 0.16, 0.16, 'wood'); m.beam((-1.2, 10.4, 0.12), (1.2, 10.4, 0.12), 0.14, 0.14, 'wood'); m.box(-0.45, 0.45, 0, 0.5, -0.45, 0.45, 'step', 'FBLRT')
    for y, xs in ((9.4, (-1.3, -0.5, 0.5, 1.3)), (10.4, (-0.9, 0.0, 0.9))):
        for x in xs:
            m.box(x - 0.24, x + 0.24, y - 0.42, y + 0.02, 0.16, 0.46, 'glow', 'FBLRD', ao=False, tint=(1.6, 1.6, 1.6)); m.box(x - 0.28, x + 0.28, y + 0.02, y + 0.10, 0.10, 0.50, 'cap', 'FBLRT')

    m = Mod('brazier', width=1, tile=False)                                  # fire bowl on a tripod
    r = lambda y, q, n=8: [(q * math.sin(2 * math.pi * i / n), y, q * math.cos(2 * math.pi * i / n)) for i in range(n)]
    m.loft([r(0.95, 0.12), r(1.10, 0.34), r(1.32, 0.42)], 'cap', v_len=(0.125, 0.5)); m.loft([r(1.32, 0.42), r(1.24, 0.34)], 'cap', v_len=(0.125, 0.3))
    m.face(r(1.24, 0.34), 'glow', ao=False, tint=(1.6, 1.6, 1.6))
    for i in range(3):
        a = 2 * math.pi * i / 3 + 0.5
        m.beam((0.40 * math.sin(a), 0, 0.40 * math.cos(a)), (0.10 * math.sin(a), 1.05, 0.10 * math.cos(a)), 0.07, 0.07, 'cap')
    for i, (h, q, dx, dz) in enumerate(((0.95, 0.20, 0.0, 0.0), (0.62, 0.15, 0.15, 0.06), (0.55, 0.14, -0.14, -0.05), (0.45, 0.12, 0.02, 0.17))):
        base = [(dx + q * math.sin(2 * math.pi * k / 5 + i), 1.22, dz + q * math.cos(2 * math.pi * k / 5 + i)) for k in range(5)]; mid = [(dx + q * 0.8 * math.sin(2 * math.pi * k / 5 + i + 0.5), 1.22 + h * 0.45, dz + q * 0.8 * math.cos(2 * math.pi * k / 5 + i + 0.5)) for k in range(5)]; tip = [(dx * 1.3 + 0.04, 1.22 + h, dz * 1.3)] * 5
        m.loft([base, mid, tip], 'glow', v_len=(0.1, 0.4), ao=False, tint=(1.9, 1.7, 1.4))

    m = Mod('parasol', width=1, tile=False)                                  # beach umbrella, two cloth colours
    m.pole(0, 0, -0.5, 2.35, 0.03, 0.03, 'wood', n=5)
    for i in range(8):
        a, b = 2 * math.pi * i / 8, 2 * math.pi * (i + 1) / 8
        c = (1, 1, 1) if i % 2 else srgb('#F06A55')
        p = lambda t, q, y: (q * math.sin(t), y, q * math.cos(t)); slot = 'flat'
        c = srgb('#F7F0E0') if i % 2 else srgb('#E9573F')
        m.face([p(a, 0.75, 2.22), p(b, 0.75, 2.22), (0, 2.46, 0)], slot, tint=c); m.quad(p(a, 1.45, 1.86), p(b, 1.45, 1.86), p(b, 0.75, 2.22), p(a, 0.75, 2.22), slot, tint=tuple(v * 0.92 for v in c)); m.quad(p(a, 1.47, 1.70), p(b, 1.47, 1.70), p(b, 1.45, 1.86), p(a, 1.45, 1.86), slot, tint=tuple(v * 0.72 for v in c))
        m.face([(0, 2.42, 0), p(b, 1.45, 1.84), p(a, 1.45, 1.84)], slot, tint=tuple(v * 0.38 for v in c))

    m = Mod('snowbank', width=B)                                             # shovelled snow along a wall foot
    xs = [0, 0.4, 0.85, 1.3, 1.7, B]; hs = [0.22, 0.36, 0.26, 0.42, 0.28, 0.22]; ds = [0.42, 0.55, 0.46, 0.62, 0.5, 0.42]
    for i in range(5):
        P = lambda k: [(xs[k], 0.0, ds[k]), (xs[k], hs[k] * 0.55, ds[k] * 0.72), (xs[k], hs[k], ds[k] * 0.25), (xs[k], hs[k] * 1.05, 0.0)]
        m.loft([P(i), P(i + 1)], 'cap', close=False, flip=True, v_len=(0.33, 0.2))

    # cloth
    m = Mod('banner_l', width=4.0, tile=False, ground=False)                 # 3.8 x 0.86 m over a parapet, folds (origin = top edge on the front line)
    nx = 14
    zf = lambda x, t: 0.05 + 0.030 * math.sin(x * 4.1) * t + 0.018 * math.sin(x * 9.3 + 1) * t
    for i in range(nx):
        a, b = 0.1 + 3.8 * i / nx, 0.1 + 3.8 * (i + 1) / nx
        for (ta, tb) in ((1.0, 0.5), (0.5, 0.0)):
            ya, yb = -0.86 * ta + 0.02 * math.sin(a * 3) * ta, -0.86 * tb
            sh = lambda x, t: tuple([1.0 + 0.16 * math.cos(x * 4.1) * t] * 3)
            m.face([(a, -0.86 * ta, zf(a, ta)), (b, -0.86 * ta, zf(b, ta)), (b, yb, zf(b, tb)), (a, yb, zf(a, tb))], 'banA', uv=[((a - 0.1) / 3.8, 1 - ta), ((b - 0.1) / 3.8, 1 - ta), ((b - 0.1) / 3.8, 1 - tb), ((a - 0.1) / 3.8, 1 - tb)], tint=[sh(a, ta), sh(b, ta), sh(b, tb), sh(a, tb)], ao=False)
    m = Mod('banner_s', width=2.0, tile=False, ground=False)                 # 1.7 m wide, longer drop
    nx = 7
    for i in range(nx):
        a, b = 0.15 + 1.7 * i / nx, 0.15 + 1.7 * (i + 1) / nx
        for (ta, tb) in ((1.0, 0.5), (0.5, 0.0)):
            m.face([(a, -0.98 * ta, zf(a, ta)), (b, -0.98 * ta, zf(b, ta)), (b, -0.98 * tb, zf(b, tb)), (a, -0.98 * tb, zf(a, tb))], 'banB', uv=[((a - 0.15) / 1.7, 1 - ta), ((b - 0.15) / 1.7, 1 - ta), ((b - 0.15) / 1.7, 1 - tb), ((a - 0.15) / 1.7, 1 - tb)], ao=False)
    m = Mod('flag', width=1, tile=False, ground=False)                       # pole with a flying flag, 1.7 x 1.05 m
    m.pole(0, 0, 0, 3.6, 0.035, 0.025, 'cap', n=5); m.pole(0, 0, 3.6, 3.72, 0.06, 0.0, 'cap', n=5, caps=False)
    nx = 7
    for i in range(nx):
        a, b = 1.7 * i / nx, 1.7 * (i + 1) / nx
        z = lambda x: 0.17 * (x / 1.7) * math.sin(x * 4.4 - 0.5); dy = lambda x: -0.09 * (x / 1.7) ** 1.5 + 0.03 * math.sin(x * 5)
        q = [(a + 0.03, 2.45 + dy(a), z(a)), (b + 0.03, 2.45 + dy(b), z(b)), (b + 0.03, 3.5 + dy(b), z(b)), (a + 0.03, 3.5 + dy(a), z(a))]
        s = lambda x: tuple([1 + 0.22 * math.cos(x * 4.4 - 0.5)] * 3)
        m.face(q, 'banB', uv=[(a / 1.7, 0), (b / 1.7, 0), (b / 1.7, 1), (a / 1.7, 1)], tint=[s(a), s(b), s(b), s(a)], ao=False, double=True)
    m = Mod('streamer', width=0.9, tile=False)                               # tall narrow flag on a leaning pole (palace, village)
    m.pole(0, 0, 0, 5.2, 0.05, 0.03, 'wood', n=5); m.beam((-0.05, 5.05, 0.0), (0.95, 5.05, 0.0), 0.04, 0.04, 'wood'); m.pole(0, 0, 5.2, 5.45, 0.07, 0.0, 'glow', n=5, caps=False, ao=False)
    ny = 6
    for i in range(ny):
        ta, tb = i / ny, (i + 1) / ny; z = lambda t: 0.10 * math.sin(t * 7.0) * t; w = lambda t: 0.80 - 0.10 * t
        m.face([(0.08, 5.0 - 2.9 * tb, z(tb)), (0.08 + w(tb), 5.0 - 2.9 * tb, z(tb) * 1.4), (0.08 + w(ta), 5.0 - 2.9 * ta, z(ta) * 1.4), (0.08, 5.0 - 2.9 * ta, z(ta))], 'banB', uv=[(tb, 0), (tb, 1), (ta, 1), (ta, 0)], tint=[tuple([1 + 0.2 * math.cos(tb * 7)] * 3)] * 2 + [tuple([1 + 0.2 * math.cos(ta * 7)] * 3)] * 2, ao=False, double=True)
    m = Mod('bunting', width=4.0, tile=False, ground=False)                  # string of pennants, 4 m, hung from y = 0
    for i in range(10):
        a, b = 4 * i / 10, 4 * (i + 1) / 10; y = lambda x: -0.42 * math.sin(math.pi * x / 4)
        c = [srgb(x) for x in ('#E9573F', '#F7F0E0', '#2FA9A4', '#F2BE4A')][i % 4]
        m.face([(a + 0.04, y(a), 0), ((a + b) / 2, y((a + b) / 2) - 0.36, 0.02), (b - 0.04, y(b), 0)], 'flat', tint=c, ao=False, double=True)
        m.beam((a, y(a), 0), (b, y(b), 0), 0.015, 0.015, 'flat', tint='#F0E6D0', ao=False)


# == people at the boards =====================================================================================================

def person(name, pose, cols, cam=False, hat=None, extra=None):
    m = Mod(name, width=1, tile=False)
    skin, top, trs, shoe, hair = [srgb(c) for c in cols]

    def limb(a, b, ra, rb, c, n=5):
        a, b = Vector(a), Vector(b)
        d = (b - a).normalized(); s = d.orthogonal().normalized(); t = d.cross(s)
        ring = lambda p, r: [p + (s * math.cos(2 * math.pi * i / n) + t * math.sin(2 * math.pi * i / n)) * r for i in range(n)]
        m.loft([ring(a, ra), ring(b, rb)], 'flat', tint=c)

    def ball(c, r, col, n=6, sy=1.0, y0=-90, y1=90, st=3):
        c = Vector(c)
        rings = [[c + Vector((r * math.cos(math.radians(p)) * math.sin(2 * math.pi * i / n), r * sy * math.sin(math.radians(p)), r * math.cos(math.radians(p)) * math.cos(2 * math.pi * i / n))) for i in range(n)] for p in [y0 + (y1 - y0) * k / st for k in range(st + 1)]]
        m.loft(rings, 'flat', tint=col)

    def torso(a, b, w0, w1, d, c):
        a, b = Vector(a), Vector(b)
        ring = lambda p, w, q: [p + Vector((x * w, 0, z * q)) for x, z in ((-1, 0.45), (-0.55, 1), (0.55, 1), (1, 0.45), (1, -0.45), (0.55, -1), (-0.55, -1), (-1, -0.45))]
        m.loft([ring(a, w0, d), ring(b, w1, d * 0.9)], 'flat', caps=True, tint=c)
    if pose == 'kneel':                                                    # one knee down behind the boards, camera up
        hip, neck = (0, 0.52, -0.08), (0, 1.02, 0.02)
        limb((-0.11, 0.50, -0.06), (-0.13, 0.47, 0.36), 0.095, 0.075, trs); limb((-0.13, 0.47, 0.36), (-0.13, 0.05, 0.33), 0.07, 0.055, trs); limb((-0.13, 0.05, 0.28), (-0.13, 0.04, 0.50), 0.05, 0.04, shoe)
        limb((0.12, 0.48, -0.08), (0.15, 0.08, 0.14), 0.095, 0.075, trs); limb((0.15, 0.08, 0.14), (0.15, 0.07, -0.32), 0.07, 0.05, trs)
        hands = [(-0.10, 1.12, 0.40), (0.10, 1.10, 0.36)]
    elif pose == 'sit':
        hip, neck = (0, 0.46, -0.10), (0, 0.98, 0.0)
        for s in (-1, 1):
            limb((s * 0.11, 0.46, -0.08), (s * 0.16, 0.50, 0.34), 0.095, 0.075, trs); limb((s * 0.16, 0.50, 0.34), (s * 0.15, 0.05, 0.42), 0.07, 0.05, trs); limb((s * 0.15, 0.05, 0.38), (s * 0.15, 0.04, 0.58), 0.05, 0.04, shoe)
        m.box(-0.2, 0.2, 0, 0.36, -0.28, 0.08, 'flat', 'FBLRT', tint='#23262C')
        hands = [(-0.08, 1.02, 0.52), (0.09, 1.04, 0.26)]
    else:                                                                   # stand
        hip, neck = (0, 0.86, 0), (0, 1.40, 0.02)
        for s in (-1, 1):
            limb((s * 0.10, 0.88, 0), (s * 0.13, 0.46, 0.03), 0.095, 0.07, trs); limb((s * 0.13, 0.46, 0.03), (s * 0.14, 0.05, -0.02), 0.068, 0.048, trs); limb((s * 0.14, 0.05, -0.05), (s * 0.15, 0.04, 0.16), 0.05, 0.04, shoe)
        hands = [(-0.28, 0.84, 0.10), (0.28, 0.84, 0.10)] if pose == 'stand' else [(-0.14, 1.02, 0.30), (0.14, 1.02, 0.30)]
    torso(hip, neck, 0.17, 0.21, 0.125, top)
    for s, h in zip((-1, 1), hands):
        sh = Vector((s * 0.225, neck[1] - 0.05, neck[2])); e = (sh + Vector(h)) / 2 + Vector((s * 0.07, -0.10, -0.02))
        limb(sh, e, 0.062, 0.05, top); limb(e, h, 0.048, 0.038, skin); ball(h, 0.05, skin, 4, st=2)
    hc = Vector((0, neck[1] + 0.19, neck[2] + 0.03)); limb((0, neck[1] - 0.02, neck[2]), (0, neck[1] + 0.09, neck[2] + 0.01), 0.055, 0.05, skin, 5)
    ball(hc, 0.115, skin, 7, 1.15, st=4); ball(hc + Vector((0, 0.022, -0.018)), 0.124, hair, 7, 1.12, 2, 90, 2)
    ball(hc + Vector((0, 0.0, -0.03)), 0.118, hair, 7, 1.1, -30, 20, 1)
    if hat:
        c = srgb(hat); ball(hc + Vector((0, 0.045, 0)), 0.128, c, 7, 0.95, 0, 90, 2); m.box(-0.09, 0.09, hc.y + 0.045, hc.y + 0.06, hc.z + 0.08, hc.z + 0.22, 'flat', 'FLRTD', tint=c)
    if cam:
        c = Vector((0, hc.y - 0.03, hc.z + 0.22)); blk, lens = srgb('#15171B'), srgb('#D8DADF')
        m.box(-0.085, 0.085, c.y - 0.06, c.y + 0.07, c.z - 0.06, c.z + 0.03, 'flat', 'FBLRTD', tint=blk); L = 0.42 if cam == 'long' else 0.18
        limb((0, c.y, c.z + 0.02), (0, c.y - 0.01, c.z + 0.02 + L), 0.05, 0.072 if cam == 'long' else 0.055, lens if cam == 'long' else blk, 6)
        if cam == 'long':
            m.beam((0, c.y - 0.05, c.z + 0.2), (0, 0.0, c.z + 0.2), 0.03, 0.03, 'flat', tint=blk)
    if extra:
        extra(m)


def people():
    person('photo_kneel', 'kneel', ('#D9A47E', '#F0A322', '#2A3040', '#16181C', '#1B1512'), cam='short', hat='#22262E')
    person('photo_sit', 'sit', ('#E8B996', '#F0A322', '#3A3F4C', '#16181C', '#3A2416'), cam='long')
    ball = lambda m: [m.loft([[(0 + 0.115 * math.cos(math.radians(p)) * math.sin(2 * math.pi * i / 7), 1.0 + 0.115 * math.sin(math.radians(p)), 0.34 + 0.115 * math.cos(math.radians(p)) * math.cos(2 * math.pi * i / 7)) for i in range(7)] for p in (-90, -40, 0, 40, 90)], 'flat', tint=srgb('#F4F4F2'))]
    person('ballkid', 'hold', ('#EFC3A0', '#E8E23A', '#1D2A4A', '#F2F2F2', '#22170F'), extra=ball)
    person('steward', 'stand', ('#C98F68', '#FF6A2A', '#1C2028', '#121418', '#15110E'), hat='#1C2028')
    person('coach', 'stand', ('#E3B08C', '#1E2C4C', '#1E2430', '#0F1013', '#5A5A5A'))
    person('sub', 'sit', ('#D9A47E', '#D8DCE4', '#26304A', '#F0F0F0', '#1B1512'))
    m = Mod('tvcam', width=1.4, tile=False)                                  # broadcast camera on a low platform
    blk, gr = srgb('#1A1D22'), srgb('#4A515C')
    m.box(-0.7, 0.7, 0, 0.30, -0.75, 0.45, 'wood', 'FBLRT'); 
    for i in range(3):
        a = 2 * math.pi * i / 3 + 0.5; m.beam((0.36 * math.sin(a), 0.3, 0.36 * math.cos(a) + 0.1), (0, 1.25, 0.1), 0.05, 0.05, 'flat', tint=blk)
    m.box(-0.13, 0.13, 1.25, 1.55, -0.30, 0.34, 'flat', 'FBLRTD', tint=gr); m.box(-0.10, 0.10, 1.29, 1.50, 0.34, 0.62, 'flat', 'FLRTD', tint=blk); m.box(-0.16, 0.16, 1.55, 1.62, -0.1, 0.30, 'flat', 'FBLRT', tint=blk); m.face([(-0.08, 1.31, 0.622), (0.08, 1.31, 0.622), (0.08, 1.47, 0.622), (-0.08, 1.47, 0.622)], 'flat', tint='#5FA8D8', ao=False)


# == occlusion, mesh, export ====================================================================================================

def sphere(n=40):
    g = math.pi * (3 - math.sqrt(5))
    out = []
    for i in range(n):
        z = (i + 0.5) / n
        r = math.sqrt(1 - z * z)
        out.append((r * math.cos(g * i), r * math.sin(g * i), z, z))
    return out


DIRS = sphere(48)


def occlude(m):
    """cosine-weighted ray occlusion per corner; repeats the module (and stacks rows) so seams match"""
    V, F = [], []

    def add(dx, dy, dz):
        for pts, *_ in m.f:
            i = len(V)
            V.extend([p + Vector((dx, dy, dz)) for p in pts])
            F.append(list(range(i, i + len(pts))))
    stack = m.name.startswith('row') or m.name in ('aisle', 'handrail', 'end_row')
    for dx in ((-m.width, 0, m.width) if m.tile else (0,)):
        for k in ((-1, 0, 1, 2) if stack else (0,)):
            add(dx, k * RISE, -k * TREAD)
    if m.ground:
        i = len(V); V.extend([Vector((-9, 0, 9)), Vector((14, 0, 9)), Vector((14, 0, -9)), Vector((-9, 0, -9))]); F.append([i, i + 1, i + 2, i + 3])
    bvh = BVHTree.FromPolygons([tuple(v) for v in V], F, epsilon=0.0)
    far = 1.5
    out = []
    for pts, n, slot, uv, tl, ao in m.f:
        c = sum(pts, Vector()) / len(pts)
        t = n.orthogonal().normalized(); b = n.cross(t)
        vals = []
        for p in pts:
            if not ao:
                vals.append(1.0); continue
            q = p.lerp(c, 0.10) + n * 0.012
            occ = tot = 0.0
            for x, y, z, w in DIRS:
                d = t * x + b * y + n * z
                hit = bvh.ray_cast(q, d, far)
                tot += w
                if hit[0] is not None:
                    occ += w * (1 - hit[3] / far) ** 0.6
            vals.append(max(0.22, 1 - 0.92 * occ / tot))
        out.append(vals)
    return out


def build(m):
    aos = occlude(m) if m.ao else [[1.0] * len(f[0]) for f in m.f]
    me = bpy.data.meshes.new(m.name)
    V, F = [], []
    for pts, *_ in m.f:
        i = len(V); V.extend([(p.x, -p.z, p.y) for p in pts]); F.append(tuple(range(i, i + len(pts))))
    me.from_pydata(V, [], F)
    slots = []
    for f in m.f:
        if f[2] not in slots:
            slots.append(f[2])
    for s in slots:
        mat = bpy.data.materials.get(s) or bpy.data.materials.new(s)
        mat.use_nodes = True
        nt = mat.node_tree
        if not nt.nodes.get('vc'):
            a = nt.nodes.new('ShaderNodeVertexColor'); a.name = 'vc'; a.layer_name = 'Col'
            bsdf = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'); nt.links.new(a.outputs['Color'], bsdf.inputs['Base Color'])
        me.materials.append(mat)
    uvl = me.uv_layers.new(name='UVMap')
    col = me.attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    li = 0
    for pi, (pts, n, slot, uv, tl, _) in enumerate(m.f):
        me.polygons[pi].material_index = slots.index(slot)
        for k in range(len(pts)):
            uvl.data[li].uv = (uv[k][0], 1 - uv[k][1])                      # glTF flips v: store so that TEXCOORD_0.v = our v
            a = aos[pi][k]
            warm = (a ** 1.0, a ** 1.06, a ** 0.96)                         # shade leans violet, light stays warm
            col.data[li].color = (min(4, tl[k][0] * warm[0]) / 2, min(4, tl[k][1] * warm[1]) / 2, min(4, tl[k][2] * warm[2]) / 2, 1)   # stored at half range (0..2)
            li += 1
    me.color_attributes.active_color = me.color_attributes['Col']
    me.update()
    ob = bpy.data.objects.new(m.name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob, sum(len(f[0]) - 2 for f in m.f)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for fn in (rows, paras, backs, roofs, loose, people):
        fn()
    idx, total = [], 0
    for name, m in KIT.items():
        ob, t = build(m)
        total += t
        P = [p for f in m.f for p in f[0]]
        idx.append(dict(id=name, tris=t, width=m.width, size=[round(max(p[i] for p in P) - min(p[i] for p in P), 2) for i in range(3)], **({'meta': m.meta} if m.meta else {})))
    path = os.path.abspath(os.path.join(PROPS, 'stands_kit.glb'))
    for o in bpy.context.scene.objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_vertex_color='MATERIAL', export_all_vertex_colors=False, export_normals=True, export_texcoords=True,
                              export_tangents=False, export_materials='EXPORT', export_animations=False, export_skins=False, export_morph=False, export_cameras=False, export_lights=False, export_extras=False)
    info = dict(set='stands', file='assets/props/stands_kit.glb', bay=B, tread=TREAD, rise=RISE, floor=FLOOR, parapet=PARA, bytes=os.path.getsize(path), tris=total, modules=idx)
    json.dump(info, open(os.path.join(PROPS, 'index.stands.json'), 'w'), indent=1, ensure_ascii=False)
    for x in idx:
        print(x['id'], x['tris'], x['size'])
    print('total', total, 'bytes', info['bytes'])


if __name__ == '__main__':
    main()
