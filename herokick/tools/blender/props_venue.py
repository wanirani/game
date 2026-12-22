#!/usr/bin/env python3
"""props_venue.py - SET "venue": the neighbourhood grounds of the career mode (CAREER_SPEC 11, tiers V0 and V1).

    /opt/hk-venv/bin/python herokick/tools/blender/props_venue.py                    # everything
    /opt/hk-venv/bin/python herokick/tools/blender/props_venue.py venue_bench        # only these ids ('people' = the spectators)
    ... --out <dir>                                                                 # somewhere else

Writes herokick/assets/props/venue_*.glb, index.venue.json and venue_people.glb.
Read by src/gfx/stage/venue.js (placement: src/data/career/venues.js). Props follow the rules of build_kit.py: game space, +Z front,
metres, vertex colour 'hk_vc', no textures. Writing (banner, shop boards, score) is drawn by code on planes: 'meta.panel' says where.

venue_people.glb is not a normal prop. One node per figure; vertices carry
  COLOR_0.rgb  baked grey shade only (folds, under the chin, between the legs)
  COLOR_0.a    which part it is: (channel + 0.5) / 8, channel = 0 skin 1 hair 2 top 3 bottom 4 shoes 5 hat 6 eyes
  morph 0      'cheer' both arms up      morph 1 'clap' hands together in front of the chest
venue.js colours the parts, merges the figures into one mesh per side and moves them in the vertex shader.
Figures '*_lo' are the light versions, '*_xs' the ones for the back rows of a stand.
Every file is packed after the export (KHR_mesh_quantization, which the game's loader accepts): 16-bit places, 8-bit normals and colours.
"""
import json
import math
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bpy  # noqa: E402
import hk_lowpoly as hk  # noqa: E402
from hk_lowpoly import LowPoly, tone, mixc, T, RX, RY, RZ, S  # noqa: E402,F401
from mathutils import Vector  # noqa: E402

OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'assets', 'props'))

WOOD = '#a97c50'
WOOD_D = '#7d5836'
STEEL = '#c9ced2'
STEEL_D = '#8b9298'
CONC = '#cbc3b4'
CONC_D = '#a59d90'
WHITE = '#f1eee6'
RUST = '#9a5a38'
RUBBER = '#2b2a2c'


def pack_glb(path, part_uv=False):
    """rewrite a GLB with small numbers: POSITION int16 (node scale), NORMAL int8, COLOR_0 uint8, morphs int16 sparse, indices uint16"""
    js, bin_ = hk.read_glb(path)
    names = {i: n.get('name') for n in js['nodes'] for i in [n.get('mesh')] if i is not None}
    blob = bytearray(); views = []; accs = []; meshes = []; nodes = []

    def view(data, stride=0, target=0):
        while len(blob) % 4:
            blob.append(0)
        v = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data)}
        if stride:
            v['byteStride'] = stride
        if target:
            v['target'] = target
        blob.extend(data); views.append(v)
        return len(views) - 1

    def acc(**kw):
        accs.append(kw)
        return len(accs) - 1

    clip = lambda v, m: max(-m, min(m, int(round(v))))  # noqa: E731
    for mi, mesh in enumerate(js['meshes']):
        prims = []
        pos_all = [hk.read_accessor(js, bin_, p['attributes']['POSITION']) for p in mesh['primitives']]
        dlt_all = [[hk.read_accessor(js, bin_, t['POSITION']) for t in p.get('targets', [])] for p in mesh['primitives']]
        k = max([abs(c) for P in pos_all for q in P for c in q] + [abs(c) for D in dlt_all for P in D for q in P for c in q]) * 1.0001
        for p, P, D in zip(mesh['primitives'], pos_all, dlt_all):
            n = len(P)
            assert n < 65536
            q = [[clip(c / k * 32767, 32767) for c in v] for v in P]
            a = {'POSITION': acc(bufferView=view(b''.join(struct.pack('<hhhh', *v, 0) for v in q), 8, 34962), componentType=5122, normalized=True, count=n, type='VEC3',
                                 min=[min(v[i] for v in q) for i in range(3)], max=[max(v[i] for v in q) for i in range(3)])}
            N = hk.read_accessor(js, bin_, p['attributes']['NORMAL'])
            a['NORMAL'] = acc(bufferView=view(b''.join(struct.pack('<bbbb', *[clip(c * 127, 127) for c in v], 0) for v in N), 4, 34962), componentType=5120, normalized=True, count=n, type='VEC3')
            col = hk.read_accessor(js, bin_, p['attributes']['COLOR_0'])
            if part_uv:
                col = [list(c[:3]) + [t[0]] for c, t in zip(col, hk.read_accessor(js, bin_, p['attributes']['TEXCOORD_0']))]
            four = part_uv
            a['COLOR_0'] = acc(bufferView=view(b''.join(struct.pack('<BBBB', *[clip(max(0, c) * 255, 255) for c in (list(v[:3]) + [v[3] if four else 1.0])]) for v in col), 4, 34962),
                               componentType=5121, normalized=True, count=n, type='VEC4' if four else 'VEC3')
            idx = [v[0] for v in hk.read_accessor(js, bin_, p['indices'])]
            out = {'attributes': a, 'indices': acc(bufferView=view(struct.pack('<%dH' % len(idx), *idx), 0, 34963), componentType=5123, count=len(idx), type='SCALAR'), 'material': p['material']}
            targets = []
            for dl in D:
                dq = [[clip(c / k * 32767, 32767) for c in v] for v in dl]
                hit = [i for i, v in enumerate(dq) if any(v)]
                lo = [min([0] + [dq[i][c] for i in hit]) for c in range(3)]; hi = [max([0] + [dq[i][c] for i in hit]) for c in range(3)]
                t = dict(componentType=5122, normalized=True, count=n, type='VEC3', min=lo, max=hi)
                if hit:
                    t['sparse'] = {'count': len(hit), 'indices': {'bufferView': view(struct.pack('<%dH' % len(hit), *hit)), 'componentType': 5123},
                                   'values': {'bufferView': view(b''.join(struct.pack('<hhh', *dq[i]) for i in hit))}}
                targets.append({'POSITION': acc(**t)})
            if targets:
                out['targets'] = targets
            prims.append(out)
        m = {'name': mesh.get('name', names.get(mi)), 'primitives': prims}
        if mesh.get('extras'):
            m['extras'] = mesh['extras']
        if mesh.get('weights'):
            m['weights'] = mesh['weights']
        meshes.append(m)
        nodes.append({'name': names.get(mi, m['name']), 'mesh': mi, 'scale': [k, k, k]})
    while len(blob) % 4:
        blob.append(0)
    doc = {'asset': {'version': '2.0', 'generator': 'props_venue.py'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
           'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes, 'materials': js['materials'],
           'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
    used = set(doc['extensionsUsed']) | set(js.get('extensionsUsed', []))
    doc['extensionsUsed'] = sorted(used)
    text = json.dumps(doc, separators=(',', ':')).encode('utf8')
    text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as fh:
        fh.write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(text) + 8 + len(blob)))
        fh.write(struct.pack('<I4s', len(text), b'JSON')); fh.write(text)
        fh.write(struct.pack('<I4s', len(blob), b'BIN\0')); fh.write(blob)


def tube(lp, pts, r, n=5, col=STEEL, caps=True, **kw):
    """round bar through points."""
    for i in range(len(pts) - 1):
        lp.prism(pts[i], pts[i + 1], r, r, n=n, col=col, smooth=True,
                 cap0=caps and i == 0, cap1=caps and i == len(pts) - 2, **kw)


def torus(lp, c, axis, R, r, n, m, col, a0=0.0, a1=2 * math.pi):
    """ring (or arc) of radius R, tube r, around `axis` through c."""
    a, u, v = LowPoly._frame(axis)
    c = Vector(c)
    full = abs(a1 - a0) > 2 * math.pi - 1e-6
    k = n if full else n + 1
    rings = []
    for i in range(k):
        t = a0 + (a1 - a0) * i / n
        d = u * math.cos(t) + v * math.sin(t)
        rings.append([c + d * (R + r * math.cos(2 * math.pi * j / m)) + a * (r * math.sin(2 * math.pi * j / m)) for j in range(m)])
    for i in range(n):
        A = rings[i]; B = rings[(i + 1) % k]
        mid = c + (u * math.cos(a0 + (a1 - a0) * (i + 0.5) / n) + v * math.sin(a0 + (a1 - a0) * (i + 0.5) / n)) * R
        for j in range(m):
            q = [A[j], A[(j + 1) % m], B[(j + 1) % m], B[j]]
            ctr = (q[0] + q[1] + q[2] + q[3]) / 4
            lp.face(q, col, smooth=True, want=ctr - mid)


def loft(lp, rings, col, cap0=True, cap1=True, smooth=True):
    """skin a list of closed rings (same count). cols: one colour or one per band."""
    n = len(rings[0])
    ctrs = [sum((Vector(p) for p in r), Vector()) / n for r in rings]
    for b in range(len(rings) - 1):
        c = col[b] if isinstance(col, list) else col
        mid = (ctrs[b] + ctrs[b + 1]) / 2
        for i in range(n):
            j = (i + 1) % n
            q = [Vector(rings[b][i]), Vector(rings[b][j]), Vector(rings[b + 1][j]), Vector(rings[b + 1][i])]
            ctr = (q[0] + q[1] + q[2] + q[3]) / 4
            lp.face(q, c, smooth=smooth, want=ctr - mid)
    c0 = col[0] if isinstance(col, list) else col
    c1 = col[-1] if isinstance(col, list) else col
    if cap0:
        lp.face([Vector(p) for p in rings[0]], c0, want=ctrs[0] - ctrs[1])
    if cap1:
        lp.face([Vector(p) for p in rings[-1]], c1, want=ctrs[-1] - ctrs[-2])


def rrect(cx, cy, hx, hy, r, plane, w):
    """8-point rounded rectangle in a plane: 'xz' at y=w, 'xy' at z=w, 'zy' at x=w."""
    pts = [(hx - r, -hy), (hx, -hy + r), (hx, hy - r), (hx - r, hy), (-hx + r, hy), (-hx, hy - r), (-hx, -hy + r), (-hx + r, -hy)]
    out = []
    for (a, b) in pts:
        a += cx; b += cy
        out.append((a, w, b) if plane == 'xz' else (a, b, w) if plane == 'xy' else (w, b, a))
    return out


# ---------------------------------------------------------------------------
# small things on the line
# ---------------------------------------------------------------------------
def duffel(lp, col, trim):
    """sports bag lying along X, 0.56 m long"""
    rings = []
    for (x, k) in ((-0.29, 0.72), (-0.25, 0.95), (0.0, 1.0), (0.25, 0.95), (0.29, 0.72)):
        rings.append(rrect(0, 0.15 * k + 0.005, 0.145 * k, 0.15 * k, 0.07 * k, 'zy', x))
    loft(lp, rings, [trim, col, col, trim])
    lp.quad((-0.24, 0.318, 0.012), (0.24, 0.318, 0.012), (0.24, 0.318, -0.012), (-0.24, 0.318, -0.012), tone(trim, 0.7))
    for z in (-0.06, 0.06):
        tube(lp, [(-0.12, 0.29, z * 1.6), (-0.09, 0.40, z), (0.09, 0.40, z), (0.12, 0.29, z * 1.6)], 0.011, 4, tone(trim, 0.8), caps=False)


def backpack(lp, col, trim):
    """school bag standing, leaning back a little"""
    with lp.at(RX(-10)):
        rings = [rrect(0, 0, 0.13, 0.085, 0.04, 'xz', 0.0), rrect(0, 0, 0.155, 0.10, 0.05, 'xz', 0.05),
                 rrect(0, 0, 0.15, 0.095, 0.05, 'xz', 0.30), rrect(0, -0.01, 0.10, 0.06, 0.04, 'xz', 0.41)]
        loft(lp, rings, [trim, col, tone(col, 1.06)])
        lp.box((-0.105, 0.05, 0.09), (0.105, 0.21, 0.135), tone(col, 0.86), skip='-z', cols={'+y': trim})
        tube(lp, [(-0.035, 0.40, -0.02), (0, 0.46, -0.03), (0.035, 0.40, -0.02)], 0.009, 4, trim, caps=False)
        for s in (-1, 1):
            tube(lp, [(s * 0.07, 0.36, -0.085), (s * 0.10, 0.22, -0.14), (s * 0.08, 0.06, -0.09)], 0.013, 4, trim, caps=False)


def bottle(lp, x, z, col, h=0.21):
    with lp.at(T(x, 0, z)):
        lp.lathe([(0.032, 0), (0.034, h * 0.72), (0.014, h * 0.88), (0.015, h)], 6, cols=[col, col, WHITE], smooth=True, cap1=True)


def football(lp, c, r=0.11):
    """a plain worn ball: white with dark patches"""
    with lp.at(T(*c)):
        n, m = 10, 6
        for j in range(m):
            t0, t1 = math.pi * j / m, math.pi * (j + 1) / m
            for i in range(n):
                a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
                P = lambda t, a: (r * math.sin(t) * math.sin(a), r * math.cos(t), r * math.sin(t) * math.cos(a))  # noqa: E731
                q = [P(t0, a0), P(t1, a0), P(t1, a1), P(t0, a1)]
                if j == 0:
                    q = [q[0], q[1], q[2]]
                elif j == m - 1:
                    q = [q[0], q[1], q[3]]
                dark = j in (0, m - 1) or (i % 3 == 0 and j in (2, 3))
                ctr = sum((Vector(p) for p in q), Vector())
                lp.face(q, '#3a3836' if dark else '#e9e4d8', smooth=True, want=ctr)


def build_bags():
    """the kit heap of a Sunday team: two sports bags, a school bag, bottles, a ball"""
    lp = LowPoly()
    with lp.at(T(-0.42, 0, 0.02), RY(12)):
        duffel(lp, '#33507e', '#e6e0d2')
    with lp.at(T(0.30, 0, -0.10), RY(-24)):
        duffel(lp, '#a8433a', '#2f2c30')
    with lp.at(T(0.02, 0, -0.34), RY(8)):
        backpack(lp, '#4c7a5a', '#2c3b34')
    bottle(lp, 0.70, 0.12, '#8cc4e0')
    bottle(lp, 0.78, 0.02, '#8cc4e0', 0.19)
    football(lp, (-0.02, 0.11, 0.30))
    return lp, None, {}


def build_bag():
    lp = LowPoly()
    backpack(lp, '#d08a34', '#4a3a30')
    with lp.at(T(0.40, 0, 0.06), RY(-18)):
        duffel(lp, '#4a4e56', '#c8cdd2')
    return lp, None, {}


def bicycle(lp, frame, basket=True):
    """town bicycle leaning on its stand, nose to +X, 1.65 m long"""
    R, wb = 0.32, 0.52
    dark = '#33333a'
    with lp.at(RX(5)):
        for x in (-wb, wb):
            torus(lp, (x, R, 0), (0, 0, 1), R - 0.022, 0.022, 14, 4, RUBBER)
            for k in range(4):
                a = math.pi * k / 4 + 0.2
                d = (math.cos(a) * (R - 0.03), math.sin(a) * (R - 0.03))
                lp.beam((x - d[0], R - d[1], 0), (x + d[0], R + d[1], 0), 0.007, 0.007, STEEL, cap0=False, cap1=False)
        bb, seat, head, fork = (-0.06, 0.30, 0), (-0.20, 0.72, 0), (0.33, 0.78, 0), (wb, R, 0)
        tube(lp, [bb, seat], 0.018, 5, frame)
        tube(lp, [seat, (-0.225, 0.86, 0)], 0.012, 5, STEEL)
        tube(lp, [bb, (0.355, 0.66, 0)], 0.02, 5, frame)
        tube(lp, [(-0.15, 0.56, 0), head], 0.017, 5, frame)
        tube(lp, [head, (0.38, 0.60, 0), fork], 0.017, 5, frame)
        for z in (-0.045, 0.045):
            tube(lp, [bb, (-wb, R, z), (-0.17, 0.64, 0)], 0.011, 4, frame, caps=False)
        tube(lp, [head, (0.30, 0.93, 0)], 0.013, 5, STEEL)
        tube(lp, [(0.20, 0.97, -0.27), (0.31, 0.95, -0.12), (0.31, 0.95, 0.12), (0.20, 0.97, 0.27)], 0.012, 5, STEEL)
        for z in (-0.25, 0.25):
            lp.prism((0.215, 0.967, z * 0.86), (0.18, 0.973, z * 1.12), 0.018, n=5, col=dark)
        rings = [rrect(-0.24, 0, 0.10, 0.05, 0.03, 'xz', 0.86), rrect(-0.24, 0, 0.13, 0.08, 0.04, 'xz', 0.885), rrect(-0.24, 0, 0.115, 0.07, 0.04, 'xz', 0.925)]
        loft(lp, rings, dark)
        lp.prism((-0.06, 0.30, 0.03), (-0.06, 0.30, 0.055), 0.075, n=8, col=STEEL_D)
        lp.beam((-0.06, 0.30, 0.06), (0.04, 0.17, 0.06), 0.014, 0.02, STEEL_D)
        lp.cbox((0.045, 0.165, 0.10), (0.08, 0.02, 0.07), dark)
        lp.beam((-0.06, 0.30, -0.06), (-0.16, 0.43, -0.06), 0.014, 0.02, STEEL_D)
        lp.cbox((-0.165, 0.435, -0.10), (0.08, 0.02, 0.07), dark)
        # mud guards, stand, carrier
        for x, a0, a1 in ((-wb, 0.35, 2.7), (wb, 0.9, 2.6)):
            pts = [(x + math.cos(a0 + (a1 - a0) * i / 5) * (R + 0.022), R + math.sin(a0 + (a1 - a0) * i / 5) * (R + 0.022)) for i in range(6)]
            for i in range(5):
                (xa, ya), (xb, yb) = pts[i], pts[i + 1]
                lp.quad((xa, ya, 0.032), (xb, yb, 0.032), (xb, yb, -0.032), (xa, ya, -0.032), tone(frame, 0.92), double=True)
        lp.beam((-0.50, 0.30, 0.05), (-0.56, 0.0, 0.17), 0.018, 0.018, STEEL_D)
        for z in (-0.07, 0.0, 0.07):
            lp.beam((-0.33, 0.70, z), (-0.78, 0.70, z), 0.012, 0.012, STEEL_D)
        lp.beam((-0.76, 0.70, -0.08), (-0.76, 0.70, 0.08), 0.012, 0.012, STEEL_D)
        for z in (-0.06, 0.06):
            lp.beam((-0.70, 0.70, z), (-wb, R, z), 0.010, 0.010, STEEL_D)
        lp.cbox((-0.80, 0.62, 0), (0.02, 0.05, 0.05), '#c23a30')
        if basket:
            a = [(0.42, 0.70, 0.13), (0.62, 0.70, 0.13), (0.62, 0.70, -0.13), (0.42, 0.70, -0.13)]
            b = [(0.38, 0.92, 0.17), (0.70, 0.92, 0.17), (0.70, 0.92, -0.17), (0.38, 0.92, -0.17)]
            cw = '#b9b3a4'
            for i in range(4):
                j = (i + 1) % 4
                lp.quad(a[i], a[j], b[j], b[i], [tone(cw, 0.72), tone(cw, 0.72), cw, cw], double=True)
            lp.quad(a[3], a[2], a[1], a[0], tone(cw, 0.6), double=True)


def build_bicycle():
    lp = LowPoly()
    bicycle(lp, '#5fa79b', True)
    return lp, None, {}


def build_bicycle_b():
    lp = LowPoly()
    bicycle(lp, '#c4493c', False)
    return lp, None, {}


def kettle(lp, c):
    """the dented yellow aluminium kettle every Korean school pitch had"""
    G = '#d8b04a'
    with lp.at(T(*c)):
        lp.lathe([(0.105, 0.0), (0.125, 0.03), (0.12, 0.09), (0.085, 0.145), (0.05, 0.16)], 9, cols=[tone(G, 0.8), G, tone(G, 1.05), tone(G, 1.1)], smooth=True)
        lp.lathe([(0.052, 0.158), (0.045, 0.175), (0.012, 0.183), (0.014, 0.205)], 7, col=tone(G, 0.95), smooth=True, cap1=True)
        lp.prism((0.10, 0.07, 0), (0.20, 0.16, 0), 0.026, 0.014, n=5, col=G, smooth=True)
        tube(lp, [(-0.085, 0.14, 0), (-0.07, 0.25, 0), (0.05, 0.26, 0), (0.08, 0.14, 0)], 0.009, 4, tone(G, 0.7), caps=False)


def build_table():
    """folding table: cloth, water jug with a tap, paper cups, kettle, towels, a tray of orange quarters"""
    lp = LowPoly()
    top = '#e8e3d6'
    lp.cbox((0, 0.70, 0), (1.80, 0.035, 0.62), top, cols={'-y': '#8d867b'})
    for x in (-0.72, 0.72):
        for s in (-1, 1):
            lp.beam((x, 0.69, s * 0.24), (x + 0.02, 0.0, -s * 0.26), 0.028, 0.028, STEEL_D)
        lp.beam((x + 0.01, 0.36, -0.02), (x + 0.01, 0.36, 0.02), 0.05, 0.05, STEEL)
    lp.beam((-0.72, 0.36, 0), (0.72, 0.36, 0), 0.02, 0.02, STEEL_D)
    # jug: round cooler, blue body and white lid
    with lp.at(T(-0.56, 0.72, -0.02)):
        B = '#3d7fb8'
        lp.lathe([(0.15, 0.0), (0.165, 0.05), (0.165, 0.34)], 12, cols=[tone(B, 0.85), B], smooth=True)
        lp.lathe([(0.172, 0.335), (0.172, 0.375), (0.13, 0.41), (0.05, 0.42)], 12, cols=[WHITE, WHITE, tone(WHITE, 1.02)], smooth=True, cap1=True)
        lp.lathe([(0.1665, 0.13), (0.1665, 0.22)], 12, col=WHITE, smooth=True)
        lp.beam((0, 0.06, 0.15), (0, 0.06, 0.225), 0.035, 0.035, '#d9483b')
        lp.cbox((0, 0.095, 0.21), (0.07, 0.018, 0.02), '#d9483b')
        tube(lp, [(-0.17, 0.30, 0), (-0.20, 0.44, 0), (0.20, 0.44, 0), (0.17, 0.30, 0)], 0.010, 4, STEEL_D, caps=False)
    for (x, z, h) in ((-0.24, 0.10, 0.20), (-0.15, 0.14, 0.13), (-0.20, -0.06, 0.09), (-0.05, 0.16, 0.085), (0.02, 0.05, 0.085)):
        with lp.at(T(x, 0.718, z)):
            lp.lathe([(0.026, 0), (0.036, h)], 7, col=WHITE, smooth=True, cap1=True)
    kettle(lp, (0.26, 0.718, -0.05))
    # tray with orange quarters
    lp.cbox((0.60, 0.73, 0.04), (0.34, 0.022, 0.26), '#c9d2d6')
    for i, (x, z) in enumerate(((0.50, -0.03), (0.60, -0.04), (0.70, -0.02), (0.52, 0.09), (0.63, 0.10), (0.71, 0.08))):
        with lp.at(T(x, 0.742, z), RY(i * 47)):
            lp.lathe([(0.042, 0), (0.030, 0.032)], 6, col='#ef8f2b', smooth=True, cap1=True, cap0=False)
    # towels over the edge
    for (x, c) in ((0.02, '#7fb7c9'), (0.18, '#e7c25a')):
        lp.quad((x - 0.07, 0.50, 0.323), (x + 0.07, 0.49, 0.325), (x + 0.07, 0.722, 0.316), (x - 0.07, 0.722, 0.316), [tone(c, 0.85), tone(c, 0.85), c, c])
        lp.quad((x - 0.07, 0.722, 0.316), (x + 0.07, 0.722, 0.316), (x + 0.07, 0.722, 0.16), (x - 0.07, 0.722, 0.16), c)
    # crate of bottles under the table
    lp.box((0.28, 0.0, -0.18), (0.72, 0.24, 0.18), '#d6574a', cols={'+y': '#4a2a28'})
    for i in range(3):
        for j in range(2):
            bottle_at = (0.37 + i * 0.13, -0.08 + j * 0.16)
            with lp.at(T(bottle_at[0], 0.16, bottle_at[1])):
                lp.lathe([(0.032, 0), (0.032, 0.10), (0.013, 0.14), (0.013, 0.17)], 5, col='#7ab46a', smooth=True, cap1=True)
    return lp, None, {'height': 0.72}


def build_bench():
    lp = LowPoly()
    for z in (-0.13, 0.0, 0.13):
        lp.box((-0.95, 0.40, z - 0.055), (0.95, 0.445, z + 0.055), tone(WOOD, 1.0 + z * 0.4), cols={'+y': tone(WOOD, 1.12)})
    for y in (0.62, 0.78):
        with lp.at(T(0, 0, -0.22), RX(-8)):
            lp.box((-0.95, y - 0.05, -0.02), (0.95, y + 0.05, 0.02), WOOD, cols={'+y': tone(WOOD, 1.12)})
    for x in (-0.7, 0.7):
        lp.box((x - 0.05, 0, -0.2), (x + 0.05, 0.40, 0.18), CONC, skip='-y', cols={'+x': CONC_D, '-x': CONC_D})
        lp.beam((x, 0.38, -0.20), (x, 0.84, -0.33), 0.05, 0.05, STEEL_D)
    return lp, None, {'seatY': 0.445, 'seats': 3, 'length': 1.9}


def build_stool():
    lp = LowPoly()
    B = '#3f78b5'
    lp.lathe([(0.17, 0.0), (0.135, 0.40), (0.150, 0.40), (0.150, 0.44), (0.12, 0.45)], 9, cols=[B, tone(B, 0.8), tone(B, 1.08), tone(B, 1.15)], smooth=True, cap1=True)
    return lp, None, {'seatY': 0.45}


def build_tyres():
    """a 4 m row of old tyres dug in to half their height, painted long ago: the edge of a school pitch"""
    lp = LowPoly()
    cols = ['#d9d3c4', '#c98a3a', '#cfc8b8', '#5d86a6', '#d6cfbe', '#b9584a']
    for i, c in enumerate(cols):
        x = -4 / 2 + (i + 0.5) * 4 / 6
        with lp.at(T(x, 0.02 + 0.015 * ((i * 7) % 3), 0), RY(4 * ((i * 5) % 3 - 1)), RZ(3 * ((i * 3) % 3 - 1))):
            a0, a1 = -0.12, math.pi + 0.12
            n = 7
            prof = [(0.315, 0.085), (0.338, 0.0), (0.315, -0.085), (0.205, -0.075), (0.205, 0.075)]
            rings = []
            for k in range(n + 1):
                t = a0 + (a1 - a0) * k / n
                rings.append([(math.cos(t) * r, math.sin(t) * r, z) for (r, z) in prof])
            for k in range(n):
                t = a0 + (a1 - a0) * (k + 0.5) / n
                wear = 0.90 + 0.12 * (((k * 5 + i * 3) % 4) / 3)
                for j in range(5):
                    q = [rings[k][j], rings[k][(j + 1) % 5], rings[k + 1][(j + 1) % 5], rings[k + 1][j]]
                    mid = Vector((math.cos(t) * 0.27, math.sin(t) * 0.27, 0))
                    ctr = sum((Vector(p) for p in q), Vector()) / 4
                    col = tone(c, wear * (0.93 if j in (0, 1) and k % 2 else 1.0)) if j != 3 else '#3a3634'
                    if t < 0.15 or t > math.pi - 0.15:
                        col = mixc(col, '#8f6f48', 0.45)
                    lp.face(q, col, smooth=False, want=ctr - mid)
    return lp, None, {'length': 4.0, 'height': 0.355}


def build_rail():
    """4 m of white pipe railing: the edge of a public ground"""
    lp = LowPoly()
    W = '#e9e7df'
    for y, r in ((0.96, 0.032), (0.52, 0.024)):
        lp.prism((-2, y, 0), (2, y, 0), r, n=6, col=W, smooth=True, cap0=False, cap1=False)
    for x in (-1.98, 0.0):
        lp.prism((x, 0.0, 0), (x, 0.96, 0), 0.03, n=6, col=W, smooth=True, cap0=False)
        lp.box((x - 0.07, 0.0, -0.07), (x + 0.07, 0.035, 0.07), CONC_D, skip='-y')
        lp.prism((x, 0.02, 0), (x, 0.12, 0), 0.0325, n=6, col=RUST, smooth=True, cap0=False, cap1=False)
    return lp, None, {'length': 4.0, 'height': 1.0}


def build_hedge():
    """8 m of clipped privet hedge: closes the near side and the ends of both grounds. Low enough to look over."""
    lp = LowPoly()
    n, half = 8, 4.0
    G0, G1, G2 = '#4d7a3c', '#5f9147', '#86b45c'
    wob = lambda i, k: ((i * 37 + k * 53) % 11) / 10.0 - 0.5                      # noqa: E731
    rings = []
    for i in range(n + 1):
        x = -half + 2 * half * i / n
        end = 0.82 if i in (0, n) else 1.0
        h = (0.98 + 0.12 * wob(i, 1)) * end
        d = (0.42 + 0.06 * wob(i, 2)) * end
        s = 0.10 * wob(i, 3)
        rings.append([(x + s, 0.0, d * 0.92), (x + s * 0.5, h * 0.55, d * 1.08), (x, h, d * 0.62), (x, h * 0.99, -d * 0.62), (x - s * 0.5, h * 0.5, -d * 1.08), (x - s, 0.0, -d * 0.92)])
    for i in range(n):
        a, b = rings[i], rings[i + 1]
        t = 0.94 + 0.12 * ((i * 5) % 3) / 2
        for j, (lo, hi) in enumerate(((G0, G1), (G1, G2), (G2, G2), (G2, G1), (G1, G0))):
            c = (tone(lo, t), tone(lo, t), tone(hi, t), tone(hi, t))
            mid = Vector((-half + (i + 0.5) * 2 * half / n, 0.45, 0))
            q = [a[j], b[j], b[j + 1], a[j + 1]]
            lp.face(q, list(c), smooth=False, want=sum((Vector(p) for p in q), Vector()) / 4 - mid)
    for r, sx in ((rings[0], -1), (rings[-1], 1)):
        for tri in ((0, 1, 5), (1, 4, 5), (1, 2, 4), (2, 3, 4)):
            lp.face([r[k] for k in tri], tone(G1, 0.9), smooth=False, want=(sx, 0, 0))
    # clumps that break the straight top line
    for k, x in enumerate((-3.1, -1.6, 0.2, 1.7, 3.2)):
        r, h = 0.34 + 0.06 * (k % 3), 1.10 + 0.07 * ((k * 3) % 4)
        z = 0.08 * (k % 3 - 1)
        base = [(x + math.cos(t) * r, 0.86, z + math.sin(t) * r * 0.8) for t in (0.3, 1.55, 2.8, 4.05, 5.3)]
        for j in range(5):
            lp.face([base[j], base[(j + 1) % 5], (x, h, z)], [G2, G2, tone(G2, 1.10)], smooth=False, want=(base[j][0] + base[(j + 1) % 5][0] - 2 * x, 1.0, base[j][2] + base[(j + 1) % 5][2] - 2 * z))
    return lp, None, {'length': 8.0, 'height': 1.0}


def build_goal():
    """plain pipe goal, the same net volume as goal.glb: x[-2.75,2.75] y[0,2.4] z[-2,0]"""
    lp = LowPoly()
    px, bar, r = 2.81, 2.46, 0.055
    W = '#ece8dc'
    for s in (-1, 1):
        lp.prism((s * px, 0.0, 0), (s * px, 0.30, 0), r, n=8, col=mixc(W, RUST, 0.42), smooth=True, cap0=False, cap1=False)
        lp.prism((s * px, 0.30, 0), (s * px, bar, 0), r, n=8, col=W, smooth=True, cap0=False, cap1=False)
        tube(lp, [(s * px, bar, 0), (s * px, 1.95, -1.25), (s * px, 0.04, -2.045)], 0.026, 5, tone(W, 0.9))
        lp.prism((s * px, 0.035, 0), (s * px, 0.035, -2.045), 0.026, n=5, col=mixc(W, RUST, 0.5), smooth=True)
        with lp.at(T(s * (px + 0.02), 0, -1.75), RY(s * 12)):       # sand bag that holds it down
            loft(lp, [rrect(0, 0.07, 0.10, 0.06, 0.04, 'zy', -0.20), rrect(0, 0.09, 0.14, 0.085, 0.05, 'zy', 0.0), rrect(0, 0.07, 0.10, 0.06, 0.04, 'zy', 0.20)], '#9aa06e')
        lp.beam((s * px, bar - 0.03, 0), (s * (px - 0.32), bar, 0), 0.03, 0.03, tone(W, 0.8))
    lp.prism((-px - r, bar, 0), (px + r, bar, 0), r, n=8, col=W, smooth=True)
    lp.prism((-px, 0.035, -2.045), (px, 0.035, -2.045), 0.026, n=5, col=mixc(W, RUST, 0.5), smooth=True)
    return lp, None, {'mouth': {'width': 5.5, 'height': 2.4, 'depth': 2.0}, 'postCentreX': 2.81, 'crossbarCentreY': 2.46}


def build_poles():
    """two bamboo poles and ropes; the cloth itself is a plane made by code (panel)"""
    lp = LowPoly()
    B = '#b99a5e'
    for s in (-1, 1):
        lp.prism((s * 2.62, 0, 0), (s * 2.58, 2.75, 0.02), 0.035, 0.028, n=6, col=B, smooth=True)
        for y in (0.7, 1.4, 2.1):
            lp.prism((s * (2.62 - 0.015 * y), y - 0.012, 0), (s * (2.62 - 0.015 * y), y + 0.012, 0), 0.040, n=6, col=tone(B, 0.8), smooth=True)
        lp.beam((s * 2.58, 2.55, 0.0), (s * 3.55, 0.0, -0.9), 0.012, 0.012, '#d9d2c0')
        lp.beam((s * 2.58, 2.55, 0.0), (s * 3.25, 0.0, 0.8), 0.012, 0.012, '#d9d2c0')
        for (x, z) in ((3.55, -0.9), (3.25, 0.8)):
            lp.beam((s * x, 0.0, z), (s * (x + 0.05), 0.14, z), 0.03, 0.03, WOOD_D)
        for y in (1.72, 2.50):
            lp.beam((s * 2.59, y, 0.01), (s * 2.42, y - 0.02, 0.01), 0.012, 0.012, '#d9d2c0')
    return lp, None, {'panel': {'centre': [0, 2.1, 0.01], 'size': [4.84, 0.8]}}


def build_chinup():
    """three pull-up bars, low to high"""
    lp = LowPoly()
    xs = (-2.4, -0.8, 0.8, 2.4)
    hs = (1.35, 1.7, 2.1)
    for i, x in enumerate(xs):
        h = max(hs[max(0, i - 1)], hs[min(2, i)]) + 0.05
        c = ('#4f83b0', '#d8b23e', '#4f83b0', '#c6503f')[i]
        lp.prism((x, 0, 0), (x, h, 0), 0.045, n=7, col=c, smooth=True, cap0=False)
        lp.prism((x, 0, 0), (x, 0.10, 0), 0.12, 0.07, n=7, col=CONC_D, cap0=False)
    for i in range(3):
        lp.prism((xs[i], hs[i], 0), (xs[i + 1], hs[i], 0), 0.02, n=6, col=STEEL, smooth=True)
    return lp, None, {}


def build_platform():
    """the assembly platform in front of the school: concrete box, steps on both sides, light canopy"""
    lp = LowPoly()
    y = 1.05
    lp.box((-3.4, 0, -1.7), (3.4, y, 1.3), CONC, skip='-y', cols={'+y': tone(CONC, 1.08), '+z': tone(CONC, 0.96)})
    lp.box((-3.5, y - 0.12, -1.8), (3.5, y + 0.02, 1.4), tone(CONC, 1.06), skip='-y')
    lp.box((-2.6, 0.12, 1.3), (2.6, 0.80, 1.34), '#7f9f8d', skip='-z -y')
    for s in (-1, 1):
        for k in range(4):
            h = y * (4 - k) / 5
            x0, x1 = 3.4 + 0.32 * k, 3.4 + 0.32 * (k + 1)
            lp.box((min(s * x0, s * x1), 0, -0.9), (max(s * x0, s * x1), h, 0.6), CONC, skip='-y', cols={'+y': tone(CONC, 1.08), '+z': CONC_D})
        for z in (-0.95, 0.65):
            tube(lp, [(s * 4.6, 0.75, z), (s * 3.45, y + 0.85, z)], 0.024, 5, WHITE)
            for (x, yb, yt) in ((4.55, 0.0, 0.78), (3.5, y, y + 0.85)):
                lp.prism((s * x, yb, z), (s * x, yt, z), 0.022, n=5, col=WHITE, smooth=True, cap0=False)
    for x in (-3.1, 3.1):
        for z in (-1.5, 1.0):
            lp.prism((x, y, z), (x, 3.55, z + 0.05), 0.05, n=6, col=STEEL, smooth=True, cap0=False)
    lp.taper_box(3.55, 3.75, (3.7, 1.75), (3.6, 1.65), '#4f8a78', c0=(0, -0.22), cols={'-y': '#c9c2b2', '+y': '#5b9a87'})
    lp.cbox((0, y + 0.55, 0.75), (0.62, 1.10, 0.42), WOOD, cols={'+y': tone(WOOD, 1.15), '-x': WOOD_D, '+x': WOOD_D})
    lp.cbox((0, y + 1.12, 0.78), (0.72, 0.05, 0.5), WOOD_D)
    return lp, None, {}


def windows(lp, x0, x1, y0, y1, z, n, glass, frame, gap=0.30, sill=True, split=2):
    """a strip of school windows on a +Z wall"""
    w = (x1 - x0) / n
    for i in range(n):
        a, b = x0 + w * i + gap / 2, x0 + w * (i + 1) - gap / 2
        lp.quad((a, y0, z), (b, y0, z), (b, y1, z), (a, y1, z), frame, shade=0)
        k = (b - a - 0.08 * (split + 1)) / split
        for s in range(split):
            u = a + 0.08 + (k + 0.08) * s
            g = tone(glass, 0.86 + 0.24 * (((i * 7 + s * 3) % 5) / 4))
            lp.quad((u, y0 + 0.08, z + 0.012), (u + k, y0 + 0.08, z + 0.012), (u + k, y1 - 0.08, z + 0.012), (u, y1 - 0.08, z + 0.012),
                    [tone(g, 0.86), tone(g, 0.86), tone(g, 1.12), tone(g, 1.12)], shade=0)
    if sill:
        lp.box((x0, y0 - 0.12, z), (x1, y0 - 0.02, z + 0.10), '#e9e2d2', skip='-z -y')


def build_school():
    """a three storey school: ivory walls, brick ends, green-framed windows, clock over the door"""
    lp = LowPoly(shade=0.10)
    WALL, BRICK, G, F = '#e9dcc0', '#b4705a', '#7fa9ba', '#f2efe6'
    X, H, D = 21.0, 10.2, 9.0
    lp.box((-X, 0, -D), (X, H, 0), WALL, skip='-y -z', cols={'+y': '#b8b0a2', '+x': BRICK, '-x': BRICK})
    lp.box((-X - 0.2, H, -D), (X + 0.2, H + 0.55, 0.25), '#f3ead6', skip='-z')
    for s in (-1, 1):
        lp.box((min(s * (X - 3.2), s * X), 0, 0), (max(s * (X - 3.2), s * X), H, 0.18), BRICK, skip='-y -z')
    lp.box((-X, 0, 0), (X, 0.7, 0.14), '#a79c8c', skip='-z -y')
    for f in range(3):
        y = 1.45 + 3.2 * f
        for (a, b, n) in ((-X + 3.7, -3.4, 6), (3.4, X - 3.7, 6)):
            windows(lp, a, b, y, y + 1.75, 0.02, n, G, F)
        for s in (-1, 1):
            c = s * (X - 1.6)
            windows(lp, c - 0.9, c + 0.9, y + 0.2, y + 1.5, 0.20, 1, G, F, gap=0.0, sill=False)
        lp.box((-X + 3.2, 3.2 * f + 3.62, 0), (X - 3.2, 3.2 * f + 3.80, 0.12), '#f3ead6', skip='-z')
    # entrance tower with the clock
    lp.box((-3.0, 0, 0), (3.0, H + 1.7, 0.9), '#f1e6cc', skip='-y -z', cols={'+x': tone(WALL, 0.92), '-x': tone(WALL, 0.92)})
    windows(lp, -2.2, 2.2, 4.6, 6.2, 0.92, 2, G, F)
    windows(lp, -2.2, 2.2, 7.7, 9.2, 0.92, 2, G, F)
    lp.prism((0, H + 0.45, 0.9), (0, H + 0.45, 0.98), 0.78, n=14, col='#6b7f8a')
    lp.prism((0, H + 0.45, 0.98), (0, H + 0.45, 1.0), 0.68, n=14, col='#fbf8ef')
    lp.beam((0, H + 0.45, 1.02), (0.30, H + 0.70, 1.02), 0.05, 0.03, '#2b2b2e', up=(0, 0, 1))
    lp.beam((0, H + 0.45, 1.02), (-0.12, H + 0.98, 1.02), 0.04, 0.03, '#2b2b2e', up=(0, 0, 1))
    lp.quad((-1.5, 0, 0.92), (1.5, 0, 0.92), (1.5, 2.6, 0.92), (-1.5, 2.6, 0.92), '#5a7f86', shade=0)
    lp.quad((-0.05, 0, 0.93), (0.05, 0, 0.93), (0.05, 2.6, 0.93), (-0.05, 2.6, 0.93), F, shade=0)
    lp.box((-2.4, 2.75, 0.9), (2.4, 3.0, 2.6), '#dcd2bc', skip='-z')
    for x in (-2.1, 2.1):
        lp.box((x - 0.14, 0, 2.2), (x + 0.14, 2.75, 2.48), '#dcd2bc', skip='-y +y')
    lp.box((-3.0, 0, 0.9), (3.0, 0.22, 3.1), CONC, skip='-y -z')
    # roof: water tank and rail
    lp.prism((11.5, H + 0.55, -4.5), (11.5, H + 2.6, -4.5), 1.25, n=10, col='#e0c25a', smooth=True)
    lp.box((-13, H + 0.5, -6), (-9.5, H + 2.7, -3), '#d9cdb2', skip='-y -z')
    # shrubs along the wall
    for i in range(12):
        x = -X + 4.4 + i * (2 * X - 8.8) / 11
        if abs(x) < 3.6:
            continue
        c = ('#5f8a4a', '#6f9a52', '#557f45')[i % 3]
        with lp.at(T(x, 0, 0.95), S(1.3, 0.8, 0.7)):
            lp.lathe([(0.75, 0.0), (0.95, 0.4), (0.7, 0.9), (0.0, 1.12)], 7, cols=[tone(c, 0.78), c, tone(c, 1.12)], phase=i * 0.7)
    return lp, None, {}


def build_town():
    """what is behind the school fence: a hill with houses and a few apartment blocks. Seen from +Z only."""
    lp = LowPoly(shade=0.10)
    hz = '#cfd9dc'                                   # distance haze mixed into every colour
    H = lambda c, k=0.30: mixc(c, hz, k)             # noqa: E731
    # hill
    prof = [(-52, 3), (-44, 9), (-33, 14), (-20, 11.5), (-9, 16.5), (4, 19), (16, 15), (27, 17), (39, 10), (47, 6), (52, 2)]
    for i in range(len(prof) - 1):
        (xa, ha), (xb, hb) = prof[i], prof[i + 1]
        g0, g1 = H('#6d9358', 0.34), H('#8aa968', 0.40)
        lp.quad((xa, 0, -6), (xb, 0, -6), (xb, hb, -16), (xa, ha, -16), [H('#76945c', 0.3), H('#76945c', 0.3), g1, g1], shade=0.05)
        lp.quad((xa, 0, -7), (xb, 0, -7), (xb, hb * 0.55, -10.5), (xa, ha * 0.5, -10.5), [g0, g0, H('#7fa262', 0.34), H('#7fa262', 0.34)], shade=0.05)
    # apartment blocks
    for (x, z, w, h, c) in ((-37, -5.0, 11, 21, '#e8e2d6'), (-23.5, -8.0, 10, 25, '#e2dccf'), (33, -6.0, 12, 23, '#ebe4d6'), (45, -9.5, 9, 19, '#e4dccb')):
        c = H(c, 0.22)
        lp.box((x - w / 2, 0, z - 3), (x + w / 2, h, z), c, skip='-y -z', cols={'+x': tone(c, 0.86), '-x': tone(c, 0.90), '+y': tone(c, 0.95)})
        nf = int(h / 2.9)
        for f in range(nf):
            y = 1.3 + f * 2.9
            lp.quad((x - w / 2 + 0.5, y, z + 0.03), (x + w / 2 - 0.5, y, z + 0.03), (x + w / 2 - 0.5, y + 1.45, z + 0.03), (x - w / 2 + 0.5, y + 1.45, z + 0.03),
                    H(tone('#8fb0bf', 0.9 + 0.1 * (f % 2)), 0.25), shade=0)
        for k in range(1, 4):
            u = x - w / 2 + w * k / 4
            lp.quad((u - 0.22, 0.6, z + 0.05), (u + 0.22, 0.6, z + 0.05), (u + 0.22, h - 0.4, z + 0.05), (u - 0.22, h - 0.4, z + 0.05), tone(c, 0.97), shade=0)
        lp.quad((x - w / 2, h - 2.0, z + 0.06), (x + w / 2, h - 2.0, z + 0.06), (x + w / 2, h - 0.3, z + 0.06), (x - w / 2, h - 0.3, z + 0.06), H('#7f9fae', 0.3), shade=0)
        lp.box((x - 1.6, h, z - 2.4), (x + 1.6, h + 1.6, z - 0.8), tone(c, 0.92), skip='-y -z')
    # low houses and shops
    roofs = ['#5f7f9c', '#b0604c', '#6a8a70', '#8f6a58', '#c08a48']
    walls = ['#efe6d2', '#e6d8c0', '#d9cdb8', '#f0ead9']
    for i in range(13):
        x = -46 + i * 7.6 + ((i * 37) % 5 - 2) * 0.5
        w, h, z = 5.2 + (i * 13) % 3 * 0.7, 3.2 + ((i * 29) % 3) * 1.5, -2.6 - (i * 17) % 3
        c, r = H(walls[i % 4], 0.18), H(roofs[(i * 3) % 5], 0.2)
        lp.box((x - w / 2, 0, z - 4), (x + w / 2, h, z), c, skip='-y -z +y', cols={'+x': tone(c, 0.86), '-x': tone(c, 0.9)})
        if i % 3 == 1:                               # flat roof with a parapet
            lp.box((x - w / 2 - 0.1, h, z - 4), (x + w / 2 + 0.1, h + 0.5, z + 0.1), tone(c, 0.94), skip='-y -z')
        else:
            a, b = (x - w / 2 - 0.3, h, z + 0.35), (x + w / 2 + 0.3, h, z + 0.35)
            t0, t1 = (x - w / 2 + 0.5, h + 1.5, z - 1.9), (x + w / 2 - 0.5, h + 1.5, z - 1.9)
            lp.quad(a, b, t1, t0, r)
            lp.tri(b, (x + w / 2 + 0.3, h, z - 4), t1, tone(r, 0.8), want=(1, 0.5, 0))
            lp.tri((x - w / 2 - 0.3, h, z - 4), a, t0, tone(r, 0.86), want=(-1, 0.5, 0))
        for k in range(2):
            u = x - w / 4 + k * w / 2
            lp.quad((u - 0.7, h - 1.9, z + 0.03), (u + 0.7, h - 1.9, z + 0.03), (u + 0.7, h - 0.7, z + 0.03), (u - 0.7, h - 0.7, z + 0.03), H('#8fb4c4', 0.2), shade=0)
    return lp, None, {'seenFrom': '+z'}


# ---------------------------------------------------------------------------
# V1
# ---------------------------------------------------------------------------
STAND = {'rows': 4, 'y0': 0.55, 'rise': 0.42, 'tread': 0.82, 'z0': -0.40, 'half': 6.0, 'aisle': 0.55, 'seat': 0.40}


def build_stand():
    """12 m of low open terrace, four rows of painted planks, one aisle in the middle"""
    lp = LowPoly()
    s = STAND
    n, hw, y0, rise, tr, z0 = s['rows'], s['half'], s['y0'], s['rise'], s['tread'], s['z0']
    zb = [z0 - tr * (i + 1) for i in range(n)]
    prof = [(zb[-1] - 0.25, 0.0), (z0, 0.0), (z0, y0)]
    for i in range(n):
        prof.append((zb[i], y0 + rise * i))
        prof.append((zb[i], y0 + rise * (i + 1)))
    prof.append((zb[-1] - 0.25, y0 + rise * n))
    cols = [None, tone(CONC, 0.90)]
    for i in range(n):
        cols += [tone(CONC, 1.06), CONC_D]
    cols += [CONC, tone(CONC, 0.8)]
    cols = cols[:len(prof)]
    lp.extrude_x(prof, -hw, hw, CONC, cols=cols, cap_col=tone(CONC, 0.92))
    pal = ['#4f86ad', '#4f86ad', '#d3a63c', '#4f86ad']
    for i in range(n):
        ty = y0 + rise * i
        zc = z0 - tr * i - tr + 0.24
        for (a, b) in ((-hw + 0.15, -s['aisle']), (s['aisle'], hw - 0.15)):
            c = pal[(i + (a > 0)) % 4]
            lp.box((a, ty + s['seat'] - 0.05, zc - 0.17), (b, ty + s['seat'], zc + 0.17), c, cols={'+y': tone(c, 1.12), '-y': tone(c, 0.6)})
            for k in range(4):
                x = a + 0.4 + (b - a - 0.8) * k / 3
                lp.box((x - 0.04, ty, zc - 0.10), (x + 0.04, ty + s['seat'] - 0.05, zc + 0.10), STEEL_D, skip='-y +y')
    # back rail
    yt = y0 + rise * n
    zr = zb[-1] - 0.16
    for y in (0.95, 0.50):
        lp.prism((-hw, yt + y, zr), (hw, yt + y, zr), 0.025, n=5, col=WHITE, smooth=True, cap0=False, cap1=False)
    for k in range(5):
        x = -hw + 0.05 + (2 * hw - 0.1) * k / 4
        lp.prism((x, yt, zr), (x, yt + 0.95, zr), 0.025, n=5, col=WHITE, smooth=True, cap0=False)
    rows = [{'y': round(y0 + rise * i + s['seat'], 3), 'z': round(z0 - tr * i - tr + 0.24, 3), 'floor': round(y0 + rise * i, 3)} for i in range(n)]
    return lp, None, {'seatRows': rows, 'half': hw, 'aisle': s['aisle'], 'length': 12.0}


def build_shopboard():
    """a painted advertising board, 5 m, on short legs; the writing is a plane (panel)"""
    lp = LowPoly()
    lp.box((-2.5, 0.12, -0.05), (2.5, 1.12, 0.05), '#d8d2c4', cols={'-z': '#8d877b'})
    for x in (-2.52, 2.52):
        lp.box((x - 0.04, 0.0, -0.07), (x + 0.04, 1.18, 0.07), STEEL_D, skip='-y')
    lp.box((-2.56, 1.12, -0.07), (2.56, 1.18, 0.07), STEEL)
    for x in (-1.6, 0.0, 1.6):
        lp.beam((x, 0.95, -0.05), (x, 0.0, -0.75), 0.05, 0.05, STEEL_D)
    return lp, None, {'panel': {'centre': [0, 0.62, 0.056], 'size': [4.92, 0.94]}}


def build_postboard():
    """the score on a post: steel frame, little roof, number boards drawn by code (panel)"""
    lp = LowPoly()
    G = '#2f5a4c'
    for x in (-0.95, 0.95):
        lp.prism((x, 0, -0.08), (x, 4.35, -0.08), 0.07, n=7, col=STEEL, smooth=True, cap0=False)
        lp.box((x - 0.2, 0, -0.28), (x + 0.2, 0.16, 0.12), CONC, skip='-y')
        lp.beam((x, 1.6, -0.08), (x, 0.1, -1.0), 0.06, 0.06, STEEL_D)
    lp.box((-1.75, 2.45, -0.06), (1.75, 4.35, 0.06), G, cols={'-z': tone(G, 0.7)})
    for (a, b) in (((-1.82, 2.38, -0.08), (1.82, 2.47, 0.10)), ((-1.82, 4.33, -0.08), (1.82, 4.42, 0.10)), ((-1.82, 2.38, -0.08), (-1.73, 4.42, 0.10)), ((1.73, 2.38, -0.08), (1.82, 4.42, 0.10))):
        lp.box(a, b, WHITE)
    lp.taper_box(4.42, 4.62, (1.95, 0.32), (1.85, 0.10), '#4f8a78', c0=(0, 0.02), cols={'-y': '#3f6b5e'})
    lp.beam((0.0, 2.38, 0.02), (0.0, 1.95, 0.02), 0.03, 0.03, STEEL_D)
    lp.prism((0, 1.88, -0.04), (0, 1.88, 0.06), 0.13, n=8, col='#d8b23e')       # hand bell for half time
    return lp, None, {'panel': {'centre': [0, 3.40, 0.066], 'size': [3.44, 1.84]}}


def build_tent():
    """event canopy, 3 x 3 m, blue and white"""
    lp = LowPoly()
    B, W = '#3f77ad', '#f1eee6'
    for x in (-1.5, 1.5):
        for z in (-1.5, 1.5):
            lp.prism((x, 0, z), (x, 2.15, z), 0.035, n=6, col=STEEL, smooth=True, cap0=False)
            lp.box((x - 0.12, 0, z - 0.12), (x + 0.12, 0.16, z + 0.12), CONC_D, skip='-y')
    e = [(-1.62, 2.15, 1.62), (1.62, 2.15, 1.62), (1.62, 2.15, -1.62), (-1.62, 2.15, -1.62)]
    m = [(-0.75, 2.72, 0.75), (0.75, 2.72, 0.75), (0.75, 2.72, -0.75), (-0.75, 2.72, -0.75)]
    top = (0, 3.25, 0)
    for i in range(4):
        j = (i + 1) % 4
        c = B if i % 2 == 0 else W
        lp.quad(e[i], e[j], m[j], m[i], c, double=True, back_col=tone(c, 0.7))
        lp.tri(m[i], m[j], top, tone(c, 1.05), double=True, back_col=tone(c, 0.7))
        a, b = Vector(e[i]), Vector(e[j])
        for k in range(6):
            p, q = a.lerp(b, k / 6), a.lerp(b, (k + 1) / 6)
            mid = (p + q) / 2 - Vector((0, 0.30, 0))
            lp.face([p - Vector((0, 0.16, 0)), mid, q - Vector((0, 0.16, 0)), q, p], W if k % 2 else B, double=True)
    return lp, None, {}


def build_lamp():
    """one weak light pole of a public ground (not lit by day)"""
    lp = LowPoly()
    lp.prism((0, 0, 0), (0, 8.6, 0), 0.10, 0.06, n=8, col='#b9c0c2', smooth=True, cap0=False)
    lp.box((-0.3, 0, -0.3), (0.3, 0.3, 0.3), CONC, skip='-y')
    lp.beam((-0.75, 8.5, 0.05), (0.75, 8.5, 0.05), 0.08, 0.08, STEEL_D)
    for x in (-0.6, 0.6):
        with lp.at(T(x, 8.45, 0.16), RX(38)):
            lp.taper_box(-0.14, 0.14, (0.24, 0.20), (0.18, 0.14), '#6d757a', cols={'-y': '#eef0e6'})
    return lp, None, {}


def build_cones():
    """a stack and a row of training cones, a net bag of balls"""
    lp = LowPoly()
    O = '#e8702c'
    def cone(x, z, y=0.0):
        with lp.at(T(x, y, z)):
            lp.box((-0.13, 0, -0.13), (0.13, 0.025, 0.13), tone(O, 0.8), skip='-y')
            lp.lathe([(0.095, 0.025), (0.066, 0.13), (0.046, 0.20), (0.02, 0.30)], 7, cols=[O, WHITE, O], smooth=True, cap1=True)
    for k in range(4):
        cone(0, 0, 0.05 * k)
    cone(0.42, 0.10); cone(0.80, -0.06)
    for (x, z, y) in ((-0.55, 0.0, 0.11), (-0.78, 0.05, 0.11), (-0.66, -0.20, 0.11), (-0.66, -0.04, 0.29)):
        football(lp, (x, y, z))
    return lp, None, {}


# ---------------------------------------------------------------------------
# spectators
# ---------------------------------------------------------------------------
SKIN, HAIR, TOP, BOT, SHOE, HAT, EYE = range(7)


class Fig:
    """vertices with a channel and a grey shade; the same calls in every pose give the same topology."""

    def __init__(self):
        self.v = []; self.ch = []; self.sh = []; self.f = []

    def vert(self, p, ch, sh):
        self.v.append((p[0], p[1], p[2])); self.ch.append(ch); self.sh.append(sh)
        return len(self.v) - 1

    def rings(self, rings, ch, sh, cap0=False, cap1=False):
        """rings: list of point lists; sh: one shade per ring"""
        n = len(rings[0])
        idx = [[self.vert(p, ch, sh[k] if isinstance(sh, (list, tuple)) else sh) for p in r] for k, r in enumerate(rings)]
        for b in range(len(rings) - 1):
            for i in range(n):
                j = (i + 1) % n
                self.f.append((idx[b][i], idx[b][j], idx[b + 1][j], idx[b + 1][i]))
        if cap0:
            self.f.append(tuple(reversed(idx[0])))
        if cap1:
            self.f.append(tuple(idx[-1]))
        return idx


def oval(c, u, v, ru, rv, n, ph=0.0):
    c, u, v = Vector(c), Vector(u), Vector(v)
    return [c + u * (math.cos(ph + 2 * math.pi * i / n) * ru) + v * (math.sin(ph + 2 * math.pi * i / n) * rv) for i in range(n)]


def limb(fig, pts, rad, n, ch, sh, ref=(0, 0, 1), cap0=False, cap1=False, flat=1.0):
    """tube along pts; the frame is carried along so nothing twists between poses"""
    P = [Vector(p) for p in pts]
    rings = []
    ref = Vector(ref)
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)])
        d = d.normalized() if d.length > 1e-6 else Vector((0, -1, 0))
        r = ref if abs(d.dot(ref)) < 0.94 else Vector((1, 0, 0))
        u = (r - d * r.dot(d)).normalized()
        w = d.cross(u).normalized()
        ref = u
        rings.append(oval(p, u, w, rad[i], rad[i] * flat, n, math.pi / n))
    # rings run down the limb: reverse the ring order so faces look outward
    fig.rings(list(reversed(rings)), ch, list(reversed(sh)) if isinstance(sh, (list, tuple)) else sh, cap0=cap1, cap1=cap0)


ARMS = {
    # (elbow, wrist) for the +X arm, relative to the shoulder height 1.38
    'down': ((0.222, 1.11, -0.015), (0.228, 0.885, 0.045)),
    'fold': ((0.255, 1.12, 0.045), (0.015, 1.165, 0.175)),
    'hips': ((0.36, 1.135, -0.05), (0.185, 0.985, 0.075)),
    'front': ((0.235, 1.115, 0.02), (0.045, 0.955, 0.175)),
    'back': ((0.25, 1.12, -0.09), (0.055, 0.985, -0.165)),
    'pocket': ((0.255, 1.11, -0.035), (0.200, 0.915, 0.085)),
    'knees': ((0.245, 1.13, 0.10), (0.125, 0.985, 0.33)),
    'hug': ((0.24, 1.10, 0.17), (0.05, 1.03, 0.36)),
    'cheer': ((0.315, 1.55, 0.035), (0.255, 1.80, 0.075)),
    'clap': ((0.225, 1.13, 0.11), (0.030, 1.235, 0.265)),
}


def person(spec, pose, lo=0):
    """spec: dict(stance, arms, hair, kid, skirt, coat, hat). Returns a Fig; the feet are at y 0, or the seat for 'chair'. lo: 0 full, 1 light, 2 back rows"""
    f = Fig()
    kid = spec.get('kid', False)
    st = spec['stance']
    nT, nL, nA, nH = ((10, 7, 6, 10), (6, 5, 4, 6), (5, 3, 3, 5))[lo]
    xs = lo == 2
    drop = {'stand': 0.0, 'chair': 0.40, 'floor': 0.76, 'hug': 0.76}[st]        # how far the hips come down
    lean = {'stand': 0.0, 'chair': 0.05, 'floor': 0.05, 'hug': 0.09}[st]        # shoulders ahead of the hips
    Y = lambda y: y - drop                                                     # noqa: E731
    Z = lambda y: lean * max(0.0, (y - 0.90) / 0.5)                            # noqa: E731

    # legs
    hipx = 0.088
    for s in (-1, 1):
        if st == 'stand':
            a = (s * hipx, 0.90, 0.0); k = (s * (hipx + 0.012), 0.485, 0.015); an = (s * (hipx + 0.018), 0.085, -0.02)
            if spec.get('step') and s > 0:
                k = (s * (hipx + 0.03), 0.485, 0.05); an = (s * (hipx + 0.055), 0.085, 0.05)
        elif st == 'chair':
            a = (s * hipx, 0.53, -0.02); k = (s * (hipx + 0.03), 0.505, 0.40); an = (s * (hipx + 0.02), 0.085, 0.42)
        elif st == 'floor':
            a = (s * hipx, 0.145, 0.0); k = (s * 0.315, 0.155, 0.265); an = (s * -0.02, 0.075, 0.33 + 0.05 * s)
        else:
            a = (s * hipx, 0.145, 0.0); k = (s * (hipx + 0.02), 0.455, 0.265); an = (s * (hipx + 0.01), 0.075, 0.385)
        a, k, an = Vector(a), Vector(k), Vector(an)
        ch = SKIN if spec.get('shorts') else BOT
        if not spec.get('skirt'):
            pts = [a, a.lerp(k, 0.5), k, k.lerp(an, 0.55), an]
            rad = [0.088, 0.083, 0.066, 0.060, 0.057]
            sh = [0.72, 0.92, 1.0, 1.0, 0.90]
            if lo:
                pts, rad, sh = [a, k, an], [0.090, 0.068, 0.057], [0.75, 1.0, 0.9]
            if ch == SKIN:
                limb(f, [a, a.lerp(k, 0.62)], [0.092, 0.090], nL, BOT, [0.75, 0.95], cap1=True)
                limb(f, [a.lerp(k, 0.55), k, an], [0.055, 0.047, 0.036], nL, SKIN, [0.8, 1.0, 1.0])
            else:
                limb(f, pts, rad, nL, ch, sh)
        else:
            limb(f, [k.lerp(an, 0.1), an], [0.046, 0.036], nL if not lo else 4, SKIN, [0.7, 0.95])
        if xs:                                   # back rows: the shoe is a flat wedge
            c = Vector((an.x, 0.0, an.z))
            f.rings([[c + Vector((0.05, 0, -0.06)), c + Vector((0, 0.09, -0.05)), c + Vector((-0.05, 0, -0.06))], [c + Vector((0.045, 0, 0.17)), c + Vector((0, 0.06, 0.14)), c + Vector((-0.045, 0, 0.17))]], SHOE, [0.9, 1.0], cap1=True)
            continue
        # shoe: heel to toe, three sections
        yaw = 0.16 * s if st != 'floor' else 0.9 * s
        fx, fz = math.sin(yaw), math.cos(yaw)
        side = Vector((fz, 0, -fx)); fwd = Vector((fx, 0, fz))
        rr = []
        for (t, hw, hh) in ((-0.075, 0.030, 0.075), (0.02, 0.044, 0.085), (0.125, 0.047, 0.055), (0.185, 0.028, 0.034)):
            c = Vector((an.x, 0, an.z)) + fwd * t + Vector((0, an.y - 0.085, 0))
            if lo:
                rr.append([c + side * hw + Vector((0, 0.004, 0)), c + side * hw * 0.8 + Vector((0, hh, 0)), c - side * hw * 0.8 + Vector((0, hh, 0)), c - side * hw + Vector((0, 0.004, 0))])
            else:
                rr.append([c + side * hw + Vector((0, 0.004, 0)), c + side * hw * 1.02 + Vector((0, hh * 0.55, 0)), c + side * hw * 0.55 + Vector((0, hh, 0)),
                           c - side * hw * 0.55 + Vector((0, hh, 0)), c - side * hw * 1.02 + Vector((0, hh * 0.55, 0)), c - side * hw + Vector((0, 0.004, 0))])
        if lo:
            rr = [rr[0], rr[2]]
        f.rings(rr, SHOE, [0.85, 1.0, 1.0, 0.95][:len(rr)] if not lo else [0.9, 1.0], cap0=True, cap1=True)

    # skirt: long, from the waist to the calf
    if spec.get('skirt'):
        if st == 'stand':
            secs = [(0.93, 0.140, 0.095, 0), (0.80, 0.176, 0.128, 0), (0.58, 0.188, 0.150, 0.01), (0.36, 0.205, 0.165, 0.01)]
            rr = [oval((0, y, z), (0, 0, 1), (1, 0, 0), rz, rx, nT) for (y, rx, rz, z) in reversed(secs)]
            f.rings(rr, BOT, [0.95, 1.0, 1.0, 0.86], cap0=True)
        else:
            secs = [((0, 0.60, 0.00), 0.15, 0.125), ((0, 0.545, 0.17), 0.185, 0.095), ((0, 0.50, 0.42), 0.19, 0.085), ((0, 0.30, 0.47), 0.185, 0.055)]
            rr = []
            for (c, rx, rz), d in zip(secs, ((0, 1, 0.3), (0, 0.25, -1), (0, 0.5, -0.8), (0, 1, 0))):
                d = Vector(d).normalized(); u = Vector((0, d.z, -d.y)).normalized()
                rr.append(oval(c, -u, (1, 0, 0), rz, rx, nT))
            f.rings(list(reversed(rr)), BOT, [0.9, 1.0, 1.0, 0.86], cap0=True)

    # body: hem of the top, waist, chest, shoulders, neck
    coat = spec.get('coat', 0.0)
    w = spec.get('width', 1.0)
    secs = [(0.835 - coat * 0.17, 0.190 + coat * 0.012, 0.132 + coat * 0.022, 0.80), (0.96, 0.170, 0.120, 0.90), (1.10, 0.160, 0.112, 0.97), (1.26, 0.180, 0.122, 1.0), (1.355, 0.190, 0.108, 1.03), (1.418, 0.140, 0.084, 1.05), (1.462, 0.064, 0.060, 0.95)]
    if st != 'stand' and coat:
        secs[0] = (0.835, 0.190, 0.140, 0.80)
    if lo:
        secs = [secs[0], secs[4], secs[6]] if xs else [secs[0], secs[2], secs[4], secs[6]]
    rr = [oval((0, Y(y), Z(y)), (0, 0, 1), (1, 0, 0), rz * (max(w, 1.0) if y < 0.9 else w), rx * (max(w, 1.0) + (1 - w if y < 0.75 and w < 1 else 0) if y < 0.98 else w), nT) for (y, rx, rz, _) in secs]
    f.rings(rr, TOP, [s4[3] for s4 in secs], cap0=True)
    # neck
    k = 1.0
    hy, hz = Y(1.462), Z(1.462)
    if not xs:
        f.rings([oval((0, hy - 0.02, hz + 0.004), (0, 0, 1), (1, 0, 0), 0.048, 0.050, 5 if lo else 7), oval((0, hy + 0.075, hz + 0.014), (0, 0, 1), (1, 0, 0), 0.046, 0.046, 5 if lo else 7)], SKIN, [0.80, 0.70])

    # head, chin at 1.485; kids get a bigger head for their size
    hs = 1.26 if kid else 1.07
    def H(y, x=0.0, z=0.0):  # noqa: E306
        return (x * hs, hy + 0.023 + (y - 1.485) * hs, hz + 0.016 + z * hs)
    face = [(1.487, 0.030, 0.034, 0.030), (1.510, 0.054, 0.058, 0.020), (1.545, 0.069, 0.076, 0.010), (1.590, 0.076, 0.087, 0.004), (1.635, 0.077, 0.090, 0.0), (1.685, 0.066, 0.078, -0.004), (1.722, 0.034, 0.042, -0.006)]
    if lo:
        face = [face[0], face[2], face[4]] if xs else [face[0], face[2], face[4], face[6]]
    rr = [oval(H(y, 0, z), (0, 0, 1), (1, 0, 0), rz * hs, rx * hs, nH) for (y, rx, rz, z) in face]
    f.rings(rr, SKIN, [0.82, 0.92, 1.0, 1.03, 1.03, 1.0, 1.0][:len(rr)], cap0=not xs, cap1=not xs)
    if not lo:
        # nose, ears, eyes with brows: small and the same for everybody
        nz = H(1.560, 0, 0.085)
        a = f.vert(H(1.592, 0, 0.0885), SKIN, 1.0); b = f.vert(H(1.553, 0.0125, 0.0865), SKIN, 0.95); c = f.vert(H(1.557, 0, 0.106), SKIN, 1.08); d = f.vert(H(1.553, -0.0125, 0.0865), SKIN, 0.95); e = f.vert(H(1.546, 0, 0.0865), SKIN, 0.78)
        f.f += [(a, c, b), (a, d, c), (b, c, e), (c, d, e)]
        for s in (-1, 1):
            q = [H(1.590, s * 0.0225, 0.0885), H(1.590, s * 0.0415, 0.0795), H(1.6035, s * 0.0400, 0.0805), H(1.6045, s * 0.0240, 0.0890)]
            idx = [f.vert(p, EYE, 1.0) for p in q]
            f.f.append(tuple(idx) if s > 0 else tuple(reversed(idx)))
            q = [H(1.617, s * 0.0185, 0.0905), H(1.616, s * 0.0460, 0.0785), H(1.622, s * 0.0450, 0.0790), H(1.6245, s * 0.0195, 0.0912)]
            idx = [f.vert(p, HAIR, 0.9) for p in q]
            f.f.append(tuple(idx) if s > 0 else tuple(reversed(idx)))
            q = [H(1.600, s * 0.0755, 0.010), H(1.560, s * 0.0740, 0.004), H(1.580, s * 0.0900, -0.012), H(1.605, s * 0.0890, -0.012)]
            idx = [f.vert(p, SKIN, 0.9) for p in q]
            f.f.append((idx[0], idx[1], idx[2], idx[3]) if s < 0 else (idx[3], idx[2], idx[1], idx[0]))
        q = [H(1.5285, -0.020, 0.0800), H(1.5265, 0.0, 0.0845), H(1.5285, 0.020, 0.0800), H(1.5325, 0.0, 0.0852)]
        f.f.append(tuple(f.vert(p, SKIN, 0.62) for p in q))

    # hair: a shell from the hairline to the crown
    style = spec['hair']
    m = nH if lo else 12
    def line(t):  # noqa: E306  t = angle from the front (0) to the back (pi): where the hair ends
        b = t / math.pi
        if style == 'bob':
            return 1.640 if b < 0.20 else 1.500 if b > 0.34 else 1.640 - 0.140 * (b - 0.20) / 0.14
        if style in ('long', 'pony', 'bun'):
            low = 1.42 if style == 'long' else 1.545
            return 1.648 if b < 0.22 else low if b > 0.42 else 1.648 - (1.648 - low) * (b - 0.22) / 0.20
        return 1.655 if b < 0.24 else 1.535 if b > 0.60 else 1.615 if b < 0.40 else 1.615 - 0.08 * (b - 0.40) / 0.20
    puff = {'short': 0.010, 'bob': 0.016, 'long': 0.014, 'pony': 0.008, 'bun': 0.008, 'crop': 0.005, 'curl': 0.024}[style]
    rows = 3 if lo else 4
    def head_r(y):  # noqa: E306  half axes of the skull at y (an ellipsoid round 1.622)
        g = math.sqrt(max(0.0, 1 - (max(0.0, y - 1.622) / 0.112) ** 2))
        return 0.079 * g, 0.092 * g
    grid = []
    for r in range(rows):
        ring = []
        for i in range(m):
            a = 2 * math.pi * i / m
            t = abs(math.atan2(math.sin(a), math.cos(a)))
            y0 = line(t)
            u = r / (rows - 1)
            top = 1.718
            y = y0 + (top - y0) * math.sin(u * math.pi / 2) ** (1.0 if y0 > 1.6 else 1.25)
            rx, rz = head_r(y)
            pf = puff
            if y < 1.60 and style in ('bob', 'long'):
                pf += 0.006
            cx = (math.sin(a) * (rx + pf), math.cos(a) * (rz + pf) - 0.004)
            y += puff * 0.55 * u
            ring.append(H(y, cx[0], cx[1]))
        grid.append(ring)
    hat = spec.get('hat')
    if hat:                                     # only the hair below the hat
        f.rings(grid[:rows - 1], HAIR, [0.80, 0.92, 1.0][:rows - 1])
    else:
        f.rings(grid, HAIR, [0.78, 0.92, 1.05, 1.12][:rows], cap1=True)
    if style == 'pony' and not lo:
        limb(f, [H(1.655, 0, -0.095), H(1.640, 0, -0.140), H(1.560, 0, -0.155), H(1.475, 0, -0.140)], [0.022 * hs, 0.030 * hs, 0.026 * hs, 0.008 * hs], 6, HAIR, [0.8, 1.0, 1.0, 0.9], ref=(1, 0, 0), cap1=True)
    if style == 'bun' and not lo:
        c = H(1.665, 0, -0.108)
        f.rings([oval((c[0], c[1] + dy * hs, c[2]), (0, 0, 1), (1, 0, 0), r * hs, r * hs, 6) for dy, r in ((-0.030, 0.012), (-0.012, 0.034), (0.014, 0.034), (0.032, 0.012))], HAIR, [0.8, 0.95, 1.05, 1.1], cap0=True, cap1=True)
    if hat:
        rings_h = [(1.640, 0.089, 0.103), (1.690, 0.086, 0.099), (1.732, 0.064, 0.074), (1.750, 0.030, 0.034)] if not lo else [(1.640, 0.090, 0.104), (1.705, 0.080, 0.092), (1.748, 0.036, 0.042)]
        f.rings([oval(H(y, 0, -0.004), (0, 0, 1), (1, 0, 0), rz * hs, rx * hs, nH) for (y, rx, rz) in rings_h], HAT, [0.86, 1.0, 1.06, 1.1][:len(rings_h)], cap1=True)
        if hat == 'cap':
            q0 = [H(1.645, x, z) for (x, z) in ((-0.066, 0.070), (-0.034, 0.096), (0.034, 0.096), (0.066, 0.070))]
            q1 = [H(1.634, x, z) for (x, z) in ((-0.060, 0.120), (-0.030, 0.160), (0.030, 0.160), (0.060, 0.120))]
            i0 = [f.vert(p, HAT, 0.92) for p in q0]; i1 = [f.vert(p, HAT, 1.0) for p in q1]
            j0 = [f.vert((p[0], p[1] - 0.006, p[2]), HAT, 0.5) for p in q0]; j1 = [f.vert((p[0], p[1] - 0.006, p[2]), HAT, 0.5) for p in q1]
            for i in range(3):
                f.f.append((i0[i], i1[i], i1[i + 1], i0[i + 1]))
                f.f.append((j0[i + 1], j1[i + 1], j1[i], j0[i]))
        else:                                   # sun hat: a brim all round
            nb = 8 if lo else 12
            f.rings([oval(H(1.648, 0, -0.004), (0, 0, 1), (1, 0, 0), 0.100 * hs, 0.086 * hs, nb), oval(H(1.628, 0, 0.0), (0, 0, 1), (1, 0, 0), 0.172 * hs, 0.160 * hs, nb)][::-1], HAT, [1.0, 0.86])
            f.rings([oval(H(1.644, 0, -0.004), (0, 0, 1), (1, 0, 0), 0.098 * hs, 0.084 * hs, nb), oval(H(1.623, 0, 0.0), (0, 0, 1), (1, 0, 0), 0.170 * hs, 0.158 * hs, nb)], HAT, [0.5, 0.55])

    # arms
    arms = pose if pose in ('cheer', 'clap') else spec['arms']
    for s in (-1, 1):
        el, wr = ARMS[arms]
        el, wr = Vector(el), Vector(wr)
        if arms == 'fold':
            wr.y += 0.030 * s; wr.z += 0.022 * s; wr.x -= 0.075
        if arms in ('front', 'back', 'hug') and s > 0:
            wr.y += 0.02; wr.x -= 0.012
        if arms == 'cheer' and spec.get('one') and s < 0:
            el, wr = Vector((0.27, 1.16, 0.09)), Vector((0.17, 1.33, 0.24))
        if arms == 'pocket':
            wr.z -= 0.01
        J = lambda p: Vector((s * p.x, Y(p.y), p.z + Z(p.y)))  # noqa: E731
        sh0 = J(Vector((0.140 * w, 1.372, 0.0))); sh1 = J(Vector((0.190 * w, 1.322, 0.0)))
        E, W = J(el), J(wr)
        sl = spec.get('sleeve', 1.0)
        if sl >= 1.0:
            pts = [sh0, sh1, sh1.lerp(E, 0.55), E, E.lerp(W, 0.5), W]
            rad = [0.046, 0.058, 0.052, 0.046, 0.042, 0.037]
            sh = [0.95, 1.02, 0.98, 0.96, 1.0, 0.92]
            if lo:
                pts, rad, sh = [sh0, E, W], [0.060, 0.048, 0.038], [1.0, 0.95, 0.95]
            limb(f, pts, rad, nA, TOP, sh, cap0=True)
        else:                                    # short sleeve and bare arm
            M = sh1.lerp(E, 0.68)
            limb(f, [sh0, sh1, M] if not lo else [sh0, M], [0.047, 0.060, 0.057] if not lo else [0.061, 0.057], nA, TOP, [0.95, 1.02, 0.90] if not lo else [1.0, 0.92], cap0=True, cap1=True)
            limb(f, [sh1.lerp(E, 0.6), E, W], [0.041, 0.038, 0.027], nA, SKIN, [0.78, 1.0, 1.0])
        # hand: a mitten with a thumb side, 3 sections
        d = (W - E).normalized()
        if arms == 'clap':
            d = Vector((-s * 0.10, 0.55, 0.75)).normalized()
        if arms == 'fold':
            d = Vector((-s * 1.0, 0.05, 0.05)).normalized()
        tip = W + d * 0.140
        ref = Vector((s * 1.0, 0, 0)) if abs(d.x) < 0.8 else Vector((0, 0, 1))
        u = (ref - d * ref.dot(d)).normalized(); v = d.cross(u).normalized()
        n = 4 if lo else 6
        rr = [oval(W - d * 0.01, u, v, 0.022, 0.026, n), oval(W.lerp(tip, 0.42), u, v, 0.022, 0.040, n), oval(W.lerp(tip, 0.80), u, v, 0.019, 0.035, n), oval(tip, u, v, 0.010, 0.019, n)]
        if xs:                                   # a three-sided spike is a hand at 30 m
            f.rings([oval(W, u, v, 0.030, 0.036, 3), oval(tip, u, v, 0.012, 0.022, 3)], SKIN, [0.95, 1.0], cap1=True)
            continue
        if lo:
            rr = [rr[0], rr[2]]
        f.rings(rr, SKIN, [0.92, 1.0, 1.02, 1.0][:len(rr)], cap1=True)
    if kid:
        g = 0.74
        f.v = [(x * g * 0.96, y * g, z * g) for (x, y, z) in f.v]
    return f


PEOPLE = [
    # id, spec
    ('man_fold', dict(stance='stand', arms='fold', hair='short', step=True)),
    ('woman_front', dict(stance='stand', arms='front', hair='bob', width=0.92, coat=0.8)),
    ('man_hips', dict(stance='stand', arms='hips', hair='crop', hat='cap', width=1.08)),
    ('girl_pony', dict(stance='stand', arms='pocket', hair='pony', width=0.92, step=True, one=True)),
    ('elder_back', dict(stance='stand', arms='back', hair='short', hat='sun', width=1.03, coat=0.5)),
    ('woman_skirt', dict(stance='stand', arms='down', hair='long', width=0.92, skirt=True, one=True)),
    ('man_tee', dict(stance='stand', arms='pocket', hair='curl', sleeve=0.5, step=True)),
    ('kid_stand', dict(stance='stand', arms='down', hair='short', kid=True, shorts=True, sleeve=0.5)),
    ('kid_girl', dict(stance='stand', arms='front', hair='bob', kid=True, width=0.95)),
    ('sit_man', dict(stance='chair', arms='knees', hair='short', width=1.03)),
    ('sit_granny', dict(stance='chair', arms='front', hair='bun', skirt=True, width=1.0, coat=0.4)),
    ('sit_cap', dict(stance='chair', arms='fold', hair='crop', hat='cap')),
    ('floor_man', dict(stance='floor', arms='knees', hair='short', sleeve=0.5)),
    ('floor_kid', dict(stance='hug', arms='hug', hair='short', kid=True)),
]
PEOPLE_XS = ['man_fold', 'woman_front', 'man_tee', 'sit_man', 'sit_granny', 'sit_cap']
PEOPLE_LO = ['man_fold', 'woman_front', 'man_hips', 'girl_pony', 'elder_back', 'man_tee', 'kid_stand', 'sit_man', 'sit_granny', 'sit_cap']


def fig_object(name, spec, lo):
    base, cheer, clap = person(spec, 'base', lo), person(spec, 'cheer', lo), person(spec, 'clap', lo)
    assert len(base.v) == len(cheer.v) == len(clap.v), name
    me = bpy.data.meshes.new(name)
    B = lambda p: (p[0], -p[2], p[1])  # noqa: E731
    me.from_pydata([B(p) for p in base.v], [], base.f)
    me.update()
    col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, s in enumerate(base.sh):
        g = min(1.0, hk.srgb_to_linear(min(1.0, 0.86 * s)))
        col.data[i].color = (g, g, g, 1.0)
    me.color_attributes.active_color = col
    me.color_attributes.render_color_index = 0
    uv = me.uv_layers.new(name='part')         # the exporter drops the alpha of a vertex colour: pack_glb moves u into it
    for lp in me.loops:
        uv.data[lp.index].uv = ((base.ch[lp.vertex_index] + 0.5) / 8.0, 0.5)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.materials.append(hk.get_material('hk_vc'))
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.shape_key_add(name='Basis')
    for nm, fig in (('cheer', cheer), ('clap', clap)):
        key = ob.shape_key_add(name=nm)
        for i, p in enumerate(fig.v):
            key.data[i].co = B(p)
        key.value = 0.0
    return ob, sum(len(p) - 2 for p in base.f)


def build_people(out):
    hk.reset_scene()
    obs, info = [], {}
    for (name, spec) in PEOPLE:
        ob, n = fig_object(name, spec, 0)
        obs.append(ob); info[name] = {'tris': n, 'stance': spec['stance'], 'kid': bool(spec.get('kid'))}
        for k, (tail, names) in enumerate((('_lo', PEOPLE_LO), ('_xs', PEOPLE_XS))):
            if name in names:
                ob, n = fig_object(name + tail, spec, k + 1)
                obs.append(ob); info[name + tail] = {'tris': n, 'stance': spec['stance'], 'kid': bool(spec.get('kid'))}
    path = os.path.join(out, 'venue_people.glb')
    for o in bpy.context.scene.objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=False,
        export_vertex_color='MATERIAL', export_normals=True, export_texcoords=True, export_tangents=False, export_materials='EXPORT',
        export_animations=False, export_skins=False, export_morph=True, export_morph_normal=False, export_morph_tangent=False,
        export_try_sparse_sk=False, export_cameras=False, export_lights=False, export_extras=False)
    raw = os.path.getsize(path)
    pack_glb(path, part_uv=True)
    print('BUILT venue_people  %d figures  %d bytes (from %d)' % (len(obs), os.path.getsize(path), raw))
    print('   ', ' '.join('%s:%d' % (k, v['tris']) for k, v in info.items()))
    return {'id': 'venue_people', 'file': 'assets/props/venue_people.glb', 'tris': sum(v['tris'] for v in info.values()), 'size': [0, 0, 0],
            'theme': 'venue', 'desc': 'spectators: one node per figure, morphs cheer / clap, COLOR_0.a = part', 'anchor': 'ground-centre',
            'emissive': False, 'meta': {'figures': info, 'channels': ['skin', 'hair', 'top', 'bottom', 'shoes', 'hat', 'eyes'], 'chairSeatY': 0.45}}


PROPS = [
    ('venue_bags', build_bags, 640, 'team heap: two sports bags, school bag, bottles, ball'),
    ('venue_bag', build_bag, 300, 'school bag and a sports bag'),
    ('venue_bicycle', build_bicycle, 800, 'town bicycle with a basket, on its stand'),
    ('venue_bicycle_b', build_bicycle_b, 780, 'red bicycle without a basket'),
    ('venue_table', build_table, 900, 'folding table: water jug, cups, kettle, orange quarters, towels'),
    ('venue_bench', build_bench, 140, 'park bench, three seats'),
    ('venue_stool', build_stool, 100, 'blue plastic stool'),
    ('venue_tyres', build_tyres, 460, 'row of half buried painted tyres, 4 m: the edge of the V0 pitch'),
    ('venue_rail', build_rail, 140, 'white pipe railing, 4 m: the edge of the V1 pitch'),
    ('venue_hedge', build_hedge, 140, 'clipped hedge, 8 m: the near side and the ends of both grounds'),
    ('venue_goal', build_goal, 420, 'plain pipe goal, same net volume as goal.glb'),
    ('venue_poles', build_poles, 320, 'bamboo poles and ropes for the cloth banner'),
    ('venue_chinup', build_chinup, 240, 'three pull-up bars'),
    ('venue_platform', build_platform, 460, 'school assembly platform with a canopy'),
    ('venue_school', build_school, 1500, 'three storey school building (backdrop)'),
    ('venue_town', build_town, 1000, 'hill, houses and apartment blocks (backdrop)'),
    ('venue_stand', build_stand, 640, 'low open stand, four rows, 12 m'),
    ('venue_shopboard', build_shopboard, 120, 'advertising board frame, 5 m'),
    ('venue_postboard', build_postboard, 300, 'scoreboard on two posts'),
    ('venue_tent', build_tent, 320, 'event canopy 3 x 3 m'),
    ('venue_lamp', build_lamp, 160, 'light pole'),
    ('venue_cones', build_cones, 900, 'cones and balls'),
]


def build_one(pid, fn, budget, desc, out):
    hk.reset_scene()
    lp, emit, meta = fn()
    ob = lp.to_object(pid, emit_color=emit)
    path = os.path.join(out, pid + '.glb')
    hk.export_glb(ob, path)
    info = hk.check_glb(path, max_tris=budget)
    pack_glb(path)
    print('BUILT %-16s tris %4d / %4d  size %s  %d B (from %d)' % (pid, info['tris'], budget, info['size'], os.path.getsize(path), info['bytes']))
    return {'id': pid, 'file': 'assets/props/%s.glb' % pid, 'tris': info['tris'], 'size': info['size'], 'theme': 'venue', 'desc': desc,
            'anchor': 'ground-centre', 'emissive': info['emissive'], 'budget': budget, 'bbox': {'min': info['min'], 'max': info['max']}, 'meta': meta}


def main(argv):
    out = OUT
    if '--out' in argv:
        i = argv.index('--out')
        out = os.path.abspath(argv[i + 1])
        argv = argv[:i] + argv[i + 2:]
        os.makedirs(out, exist_ok=True)
    index = os.path.join(out, 'index.venue.json')
    want = set(argv)
    old = {}
    if os.path.exists(index):
        with open(index) as fh:
            old = {e['id']: e for e in json.load(fh)['props']}
    props = []
    for (pid, fn, budget, desc) in PROPS:
        if want and pid not in want:
            if pid in old:
                props.append(old[pid])
            continue
        props.append(build_one(pid, fn, budget, desc, out))
    if not want or 'people' in want:
        props.append(build_people(out))
    elif 'venue_people' in old:
        props.append(old['venue_people'])
    with open(index, 'w') as fh:
        json.dump({'set': 'venue', 'props': props}, fh, indent=1, ensure_ascii=False)
        fh.write('\n')
    print('WROTE', index, len(props))


if __name__ == '__main__':
    main(sys.argv[1:])
