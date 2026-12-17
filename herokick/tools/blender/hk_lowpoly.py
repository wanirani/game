#!/usr/bin/env python3
"""hk_lowpoly.py - shared low-poly prop helpers for 풍운축구 (Blender bpy, headless).

    import hk_lowpoly as hk            (run with /opt/hk-venv/bin/python)

Everything here is authored in GAME / glTF coordinates:
    +X right, +Y up, +Z = the prop's natural front, metres.
`LowPoly.to_object()` converts to Blender space (x, -z, y) so that the glTF
exporter (export_yup=True) writes the numbers back exactly as authored.

Colour: no textures. Every face corner carries a vertex colour (attribute
'Col', FLOAT_COLOR / CORNER, stored linear -> glTF COLOR_0). Colours are passed
to the builder as sRGB ('#rrggbb' or (r,g,b) 0..1) and converted on write.
Two materials at most: 'hk_vc' (lit, slot 0) and 'hk_emit' (glow, slot 1);
both drive Base Color from the colour attribute, so the exporter writes COLOR_0
and the Cycles preview is coloured.

RULE FOR CO-AUTHORS: add functions freely, never rename or change the
behaviour of existing ones (other builder scripts import this module).
"""
import json
import math
import os
import struct

import bpy
from mathutils import Matrix, Vector

VC, EMIT = 0, 1
MAT_NAMES = ('hk_vc', 'hk_emit')
ATTR = 'Col'


# ----------------------------------------------------------------------------
# colour helpers (all in sRGB 0..1 until the mesh is written)
# ----------------------------------------------------------------------------
def C(c):
    """'#rrggbb' | (r,g,b) -> sRGB float tuple."""
    if isinstance(c, str):
        s = c.lstrip('#')
        return tuple(int(s[i:i + 2], 16) / 255.0 for i in (0, 2, 4))
    return (float(c[0]), float(c[1]), float(c[2]))


def clamp01(v):
    return 0.0 if v < 0.0 else (1.0 if v > 1.0 else v)


def tone(c, f):
    """Scale brightness in sRGB space (f<1 darker, f>1 lighter, clamped)."""
    c = C(c)
    return tuple(clamp01(v * f) for v in c)


def mixc(a, b, t):
    a = C(a); b = C(b)
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def srgb_to_linear(v):
    v = clamp01(v)
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def linear_to_srgb(v):
    v = clamp01(v)
    return v * 12.92 if v <= 0.0031308 else 1.055 * (v ** (1 / 2.4)) - 0.055


def to_linear(c):
    c = C(c)
    return (srgb_to_linear(c[0]), srgb_to_linear(c[1]), srgb_to_linear(c[2]))


# ----------------------------------------------------------------------------
# small matrix helpers (game space)
# ----------------------------------------------------------------------------
def T(x=0.0, y=0.0, z=0.0):
    return Matrix.Translation((x, y, z))


def RX(deg):
    return Matrix.Rotation(math.radians(deg), 4, 'X')


def RY(deg):
    return Matrix.Rotation(math.radians(deg), 4, 'Y')


def RZ(deg):
    return Matrix.Rotation(math.radians(deg), 4, 'Z')


def S(x=1.0, y=None, z=None):
    if y is None:
        y = x
    if z is None:
        z = x
    return Matrix.Diagonal((x, y, z, 1.0))


def newell(pts):
    n = Vector((0.0, 0.0, 0.0))
    k = len(pts)
    for i in range(k):
        a = pts[i]; b = pts[(i + 1) % k]
        n.x += (a.y - b.y) * (a.z + b.z)
        n.y += (a.z - b.z) * (a.x + b.x)
        n.z += (a.x - b.x) * (a.y + b.y)
    return n


# fake key light used for the baked tone steps (front / top / right, matches the
# default broadcast camera that looks from +Z down onto the pitch)
BAKE_LIGHT = Vector((0.30, 0.85, 0.45)).normalized()


class LowPoly:
    """Accumulates faces (game space) and turns them into one Blender mesh.

    shade: strength of the baked directional tone step (0 = none). Each lit
           face is multiplied by 1 + shade * (n . BAKE_LIGHT) so that shapes
           keep reading even in flat ambient light. Emissive faces are never
           shaded.
    """

    def __init__(self, shade=0.12):
        self.shade = shade
        self.verts = []
        self._vkey = {}
        self.faces = []      # (idx tuple, [linear rgb per corner], mat, smooth)
        self._stack = [Matrix.Identity(4)]
        self.skipped = 0

    # ---- transform stack ---------------------------------------------------
    @property
    def M(self):
        return self._stack[-1]

    def push(self, m):
        self._stack.append(self._stack[-1] @ m)
        return self

    def pop(self):
        self._stack.pop()
        return self

    class _Ctx:
        def __init__(self, lp):
            self.lp = lp

        def __enter__(self):
            return self.lp

        def __exit__(self, *a):
            self.lp.pop()

    def at(self, *mats):
        """with lp.at(T(1,0,0), RY(30)): ...   (matrices are multiplied in order)"""
        m = Matrix.Identity(4)
        for k in mats:
            m = m @ k
        self.push(m)
        return LowPoly._Ctx(self)

    # ---- core --------------------------------------------------------------
    def _v(self, p, unique=False):
        if unique:                      # back side of a double face: never share vertices
            self.verts.append((p.x, p.y, p.z))
            return len(self.verts) - 1
        key = (round(p.x, 5), round(p.y, 5), round(p.z, 5))
        i = self._vkey.get(key)
        if i is None:
            i = len(self.verts)
            self.verts.append((p.x, p.y, p.z))
            self._vkey[key] = i
        return i

    def face(self, pts, col, mat=VC, smooth=False, double=False, shade=None, want=None, back_col=None, thick=0.006):
        """Add one polygon (3+ points, counter-clockwise seen from outside).

        col   : one colour, or a list with one colour per corner.
        double: also add the reversed face (thin sheets; materials are single sided). The back
                side is pushed `thick` metres behind the front so the two never coincide
                (coincident faces give black speckles in Cycles and shadow acne in game).
        want  : optional direction (local space, like pts); the face is flipped if its normal
                points away from it.
        shade : override the builder's baked tone strength for this face.
        """
        m = self.M
        w = [m @ Vector(p) for p in pts]
        if m.determinant() < 0:
            w.reverse()
            if isinstance(col, list):
                col = list(reversed(col))
        n = newell(w)
        if n.length < 1e-12:
            self.skipped += 1
            return
        n.normalize()
        if want is not None and n.dot(m.to_3x3() @ Vector(want)) < 0:   # `want` is given in local space
            w.reverse(); n = -n
            if isinstance(col, list):
                col = list(reversed(col))
        idx = [self._v(p) for p in w]
        if len(set(idx)) < 3:
            self.skipped += 1
            return
        k = self.shade if shade is None else shade
        if mat == EMIT:
            k = 0.0

        def bake(c, nn):
            c = C(c)
            f = 1.0 + k * nn.dot(BAKE_LIGHT)
            return to_linear((c[0] * f, c[1] * f, c[2] * f))

        cols_in = col if isinstance(col, list) else [col] * len(idx)
        self.faces.append((tuple(idx), [bake(c, n) for c in cols_in], mat, smooth))
        if double:
            bc = cols_in if back_col is None else ([back_col] * len(idx) if not isinstance(back_col, list) else back_col)
            # own vertices for the back side: two faces on the same vertex set make an invalid mesh
            bidx = [self._v(p - n * thick, unique=True) for p in reversed(w)]
            self.faces.append((tuple(bidx), [bake(c, -n) for c in reversed(bc)], mat, smooth))

    def tri(self, a, b, c, col, **kw):
        self.face([a, b, c], col, **kw)

    def quad(self, a, b, c, d, col, **kw):
        self.face([a, b, c, d], col, **kw)

    @property
    def tris(self):
        return sum(len(f[0]) - 2 for f in self.faces)

    # ---- primitives --------------------------------------------------------
    def box(self, lo, hi, col, mat=VC, skip='', cols=None, **kw):
        """Axis aligned box. skip: any of '+x -x +y -y +z -z' (space separated)
        faces to leave out. cols: dict face-name -> colour override."""
        x0, y0, z0 = lo; x1, y1, z1 = hi
        sk = set(skip.split()) if isinstance(skip, str) else set(skip)
        cols = cols or {}
        F = {
            '+x': [(x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)],
            '-x': [(x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)],
            '+y': [(x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)],
            '-y': [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)],
            '+z': [(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)],
            '-z': [(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)],
        }
        for name, pts in F.items():
            if name in sk:
                continue
            self.face(pts, cols.get(name, col), mat=mat, **kw)

    def cbox(self, c, size, col, **kw):
        """Box from centre + size."""
        self.box((c[0] - size[0] / 2, c[1] - size[1] / 2, c[2] - size[2] / 2),
                 (c[0] + size[0] / 2, c[1] + size[1] / 2, c[2] + size[2] / 2), col, **kw)

    def taper_box(self, y0, y1, half0, half1, col, c0=(0, 0), c1=None, mat=VC, skip='', cols=None, **kw):
        """Vertical frustum with rectangular sections: (hx,hz) half sizes at y0 and y1,
        centred on c0=(x,z) at the bottom and c1 at the top."""
        if c1 is None:
            c1 = c0
        sk = set(skip.split()); cols = cols or {}
        a = [(c0[0] - half0[0], y0, c0[1] + half0[1]), (c0[0] + half0[0], y0, c0[1] + half0[1]),
             (c0[0] + half0[0], y0, c0[1] - half0[1]), (c0[0] - half0[0], y0, c0[1] - half0[1])]
        b = [(c1[0] - half1[0], y1, c1[1] + half1[1]), (c1[0] + half1[0], y1, c1[1] + half1[1]),
             (c1[0] + half1[0], y1, c1[1] - half1[1]), (c1[0] - half1[0], y1, c1[1] - half1[1])]
        names = ['+z', '+x', '-z', '-x']
        for i in range(4):
            if names[i] in sk:
                continue
            j = (i + 1) % 4
            self.face([a[i], a[j], b[j], b[i]], cols.get(names[i], col), mat=mat, **kw)
        if '+y' not in sk:
            self.face(b, cols.get('+y', col), mat=mat, **kw)
        if '-y' not in sk:
            self.face(list(reversed(a)), cols.get('-y', col), mat=mat, **kw)

    @staticmethod
    def _frame(axis, ref=None):
        a = Vector(axis).normalized()
        r = Vector(ref) if ref is not None else Vector((0, 0, 1))
        if abs(a.dot(r.normalized())) > 0.98:
            r = Vector((1, 0, 0)) if abs(a.x) < 0.9 else Vector((0, 1, 0))
        u = (r - a * r.dot(a)).normalized()      # 'front' of the section
        v = a.cross(u).normalized()
        return a, u, v

    def ring(self, centre, axis, r, n, ref=None, flat=True, scale_uv=(1.0, 1.0)):
        """n points on a circle around `centre` (perpendicular to axis). flat=True puts a
        flat side towards `ref` (default +Z) instead of a corner."""
        a, u, v = self._frame(axis, ref)
        c = Vector(centre)
        ph = math.pi / n if flat else 0.0
        out = []
        for i in range(n):
            t = ph + 2 * math.pi * i / n
            out.append(c + u * (math.cos(t) * r * scale_uv[0]) + v * (math.sin(t) * r * scale_uv[1]))
        return out

    def prism(self, p0, p1, r0, r1=None, n=6, col='#ffffff', mat=VC, cap0=True, cap1=True, ref=None,
              flat=True, cols=None, cap_col=None, smooth=False, across_flats=False, **kw):
        """n-sided (tapered) prism from p0 to p1. cols: optional list/callable giving a
        colour per side. across_flats=True treats r as half the flat-to-flat width."""
        if r1 is None:
            r1 = r0
        if across_flats:
            k = 1.0 / math.cos(math.pi / n)
            r0 *= k; r1 *= k
        ax = Vector(p1) - Vector(p0)
        A = self.ring(p0, ax, r0, n, ref, flat) if r0 > 1e-9 else None
        B = self.ring(p1, ax, r1, n, ref, flat) if r1 > 1e-9 else None
        for i in range(n):
            j = (i + 1) % n
            c = col
            if cols is not None:
                c = cols(i) if callable(cols) else cols[i % len(cols)]
            if A and B:
                self.face([A[i], A[j], B[j], B[i]], c, mat=mat, smooth=smooth, **kw)
            elif A:
                self.face([A[i], A[j], Vector(p1)], c, mat=mat, smooth=smooth, **kw)
            elif B:
                self.face([Vector(p0), B[j], B[i]], c, mat=mat, smooth=smooth, **kw)
        cc = cap_col if cap_col is not None else col
        if cap0 and A:
            self.face(list(reversed(A)), cc, mat=mat, **kw)
        if cap1 and B:
            self.face(B, cc, mat=mat, **kw)

    def beam(self, p0, p1, w, h, col, up=None, mat=VC, cap0=True, cap1=True, cols=None, w1=None, h1=None, **kw):
        """Rectangular bar from p0 to p1: w across, h along `up` (default +Y, or +Z for
        vertical bars). cols: dict '+u -u +s -s cap' overrides. w1/h1 taper the far end."""
        p0 = Vector(p0); p1 = Vector(p1)
        a = (p1 - p0).normalized()
        upv = Vector(up) if up is not None else Vector((0, 1, 0))
        if abs(a.dot(upv.normalized())) > 0.98:
            upv = Vector((0, 0, 1))
        s = upv.cross(a).normalized()
        u = a.cross(s).normalized()
        w1 = w if w1 is None else w1
        h1 = h if h1 is None else h1
        cols = cols or {}

        def sec(p, ww, hh):
            return [p - s * ww / 2 - u * hh / 2, p + s * ww / 2 - u * hh / 2,
                    p + s * ww / 2 + u * hh / 2, p - s * ww / 2 + u * hh / 2]
        A = sec(p0, w, h); B = sec(p1, w1, h1)
        names = ['-u', '+s', '+u', '-s']
        for i in range(4):
            j = (i + 1) % 4
            if cols.get(names[i], 1) is None:
                continue
            self.face([A[i], A[j], B[j], B[i]], cols.get(names[i], col), mat=mat, want=(A[i] + A[j]) / 2 - p0, **kw)
        if cap0:
            self.face(A, cols.get('cap', col), mat=mat, want=-a, **kw)
        if cap1:
            self.face(B, cols.get('cap', col), mat=mat, want=a, **kw)

    def lathe(self, profile, n, col='#ffffff', mat=VC, cols=None, phase=0.0, smooth=False, cap0=False, cap1=False,
              side_tone=None, **kw):
        """Revolve profile [(r, y), ...] (bottom to top) around the Y axis.
        cols: per band colour list (len(profile)-1). side_tone: callable(i, n)->factor to
        vary brightness around the ring (faceted gem look)."""
        rings = []
        for (r, y) in profile:
            if r <= 1e-9:
                rings.append(None)
            else:
                rings.append([Vector((math.sin(phase + 2 * math.pi * i / n) * r, y, math.cos(phase + 2 * math.pi * i / n) * r))
                              for i in range(n)])
        for b in range(len(profile) - 1):
            A = rings[b]; B = rings[b + 1]
            c = col if cols is None else cols[b % len(cols)]
            for i in range(n):
                j = (i + 1) % n
                ci = tone(c, side_tone(i, n)) if side_tone else c
                if A and B:
                    self.face([A[i], A[j], B[j], B[i]], ci, mat=mat, smooth=smooth, **kw)
                elif A:
                    self.face([A[i], A[j], (0, profile[b + 1][1], 0)], ci, mat=mat, smooth=smooth, **kw)
                elif B:
                    self.face([(0, profile[b][1], 0), B[j], B[i]], ci, mat=mat, smooth=smooth, **kw)
        if cap0 and rings[0]:
            self.face(list(reversed(rings[0])), col if cols is None else cols[0], mat=mat, **kw)
        if cap1 and rings[-1]:
            self.face(rings[-1], col if cols is None else cols[-1], mat=mat, **kw)

    def extrude_x(self, profile, x0, x1, col='#ffffff', mat=VC, cols=None, cap0=True, cap1=True, cap_col=None,
                  closed=True, **kw):
        """Extrude a 2D profile [(z, y), ...] along X from x0 to x1.
        cols: per edge colour (None = leave that side open). Winding is fixed automatically
        for closed profiles (outward)."""
        k = len(profile)
        area = 0.0
        for i in range(k):
            z0, y0 = profile[i]; z1, y1 = profile[(i + 1) % k]
            area += z0 * y1 - z1 * y0
        ccw = area > 0
        edges = k if closed else k - 1
        for i in range(edges):
            c = col if cols is None else cols[i % len(cols)]
            if c is None:
                continue
            (za, ya) = profile[i]; (zb, yb) = profile[(i + 1) % k]
            q = [(x0, ya, za), (x1, ya, za), (x1, yb, zb), (x0, yb, zb)]
            if not ccw:
                q.reverse()
            self.face(q, c, mat=mat, **kw)
        cc = cap_col if cap_col is not None else col
        if closed and cap0:
            self.face([(x0, y, z) for (z, y) in profile], cc, mat=mat, want=(-1, 0, 0), **kw)
        if closed and cap1:
            self.face([(x1, y, z) for (z, y) in profile], cc, mat=mat, want=(1, 0, 0), **kw)

    def sweep(self, path, section, col='#ffffff', hint=(1, 0, 0), mat=VC, cap0=True, cap1=True, cols=None,
              seg_cols=None, scales=None, **kw):
        """Sweep a closed 2D section [(a, b), ...] along a polyline. `hint` is the plane
        normal of the path (section axis b follows it, axis a lies in the path plane).
        cols: per section-edge colours, seg_cols: per path-segment colours (callable(seg, edge) ok).
        scales: optional per path point scale of the section."""
        pts = [Vector(p) for p in path]
        hv = Vector(hint).normalized()
        rings = []
        for i, p in enumerate(pts):
            if i == 0:
                t = pts[1] - pts[0]
            elif i == len(pts) - 1:
                t = pts[-1] - pts[-2]
            else:
                t = (pts[i + 1] - pts[i]).normalized() + (pts[i] - pts[i - 1]).normalized()
            t.normalize()
            side = hv.cross(t).normalized()
            upv = t.cross(side).normalized()
            sc = 1.0 if scales is None else scales[i]
            rings.append([p + side * (a * sc) + upv * (b * sc) for (a, b) in section])
        m = len(section)
        for s in range(len(pts) - 1):
            A = rings[s]; B = rings[s + 1]
            mid = (pts[s] + pts[s + 1]) / 2
            for e in range(m):
                f = (e + 1) % m
                c = col
                if cols is not None:
                    c = cols[e % len(cols)]
                if seg_cols is not None:
                    c = seg_cols(s, e) if callable(seg_cols) else seg_cols[s % len(seg_cols)]
                if c is None:
                    continue
                self.face([A[e], A[f], B[f], B[e]], c, mat=mat, want=(A[e] + A[f] + B[e] + B[f]) / 4 - mid, **kw)
        if cap0:
            self.face(rings[0], col, mat=mat, want=pts[0] - pts[1], **kw)
        if cap1:
            self.face(rings[-1], col, mat=mat, want=pts[-1] - pts[-2], **kw)

    def merge(self, other, m=None):
        """Copy every face of another builder (already baked) through matrix m."""
        m = self.M @ (m if m is not None else Matrix.Identity(4))
        flip = m.determinant() < 0
        for (idx, cols, mat, smooth) in other.faces:
            w = [m @ Vector(other.verts[i]) for i in idx]
            cc = list(cols)
            if flip:
                w.reverse(); cc.reverse()
            self.faces.append((tuple(self._v(p) for p in w), cc, mat, smooth))

    # ---- Blender mesh ------------------------------------------------------
    def to_object(self, name, emit_color=None, roughness=0.85):
        """Create one mesh object named `name` (identity transform) and link it."""
        me = bpy.data.meshes.new(name)
        verts_b = [(x, -z, y) for (x, y, z) in self.verts]      # game -> Blender (Z up)
        me.from_pydata(verts_b, [], [f[0] for f in self.faces])
        me.update()
        attr = me.color_attributes.new(ATTR, 'FLOAT_COLOR', 'CORNER')
        flat = []
        for f in self.faces:
            for c in f[1]:
                flat.extend((c[0], c[1], c[2], 1.0))
        assert len(flat) == 4 * len(me.loops), (len(flat), len(me.loops))
        attr.data.foreach_set('color', flat)
        me.color_attributes.active_color = attr
        try:
            me.color_attributes.render_color_index = me.color_attributes.find(ATTR)
        except Exception:
            pass
        me.polygons.foreach_set('use_smooth', [bool(f[3]) for f in self.faces])
        used_emit = any(f[2] == EMIT for f in self.faces)
        me.materials.append(get_material('hk_vc', roughness=roughness))
        if used_emit:
            me.materials.append(get_material('hk_emit', emit_color=emit_color or '#ffd27a'))
        me.polygons.foreach_set('material_index', [f[2] for f in self.faces])
        me.update()
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob


# ----------------------------------------------------------------------------
# scene / material / export
# ----------------------------------------------------------------------------
def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def get_material(name, emit_color=None, roughness=0.85):
    """'hk_vc' / 'hk_emit' style material: Principled BSDF whose Base Color is the 'Col'
    colour attribute (this is what makes the glTF exporter write COLOR_0).
    emit_color (sRGB) adds a constant emission -> glTF emissiveFactor."""
    mat = bpy.data.materials.get(name)
    if mat is not None:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = None
    for n in nt.nodes:
        if n.type == 'BSDF_PRINCIPLED':
            bsdf = n
    if bsdf is None:
        bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    vc = nt.nodes.new('ShaderNodeVertexColor')
    vc.layer_name = ATTR
    nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = 0.0
    if emit_color is not None:
        lin = to_linear(emit_color)
        bsdf.inputs['Emission Color'].default_value = (lin[0], lin[1], lin[2], 1.0)
        bsdf.inputs['Emission Strength'].default_value = 1.0
    mat.use_backface_culling = True
    return mat


def export_glb(ob, path):
    """Export one object as GLB (+Y up, vertex colours, no UVs / animation)."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    for o in bpy.context.scene.objects:
        o.select_set(False)
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
        export_vertex_color='MATERIAL', export_all_vertex_colors=False,
        export_active_vertex_color_when_no_material=True,
        export_normals=True, export_texcoords=False, export_tangents=False, export_materials='EXPORT',
        export_animations=False, export_skins=False, export_morph=False,
        export_cameras=False, export_lights=False, export_extras=False)
    return path


# ----------------------------------------------------------------------------
# GLB inspection (pure python; proves what really got written)
# ----------------------------------------------------------------------------
_COMP = {5120: ('b', 1), 5121: ('B', 1), 5122: ('h', 2), 5123: ('H', 2), 5125: ('I', 4), 5126: ('f', 4)}
_NUM = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def read_glb(path):
    with open(path, 'rb') as fh:
        data = fh.read()
    magic, ver, total = struct.unpack_from('<4sII', data, 0)
    assert magic == b'glTF', 'not a GLB'
    off = 12; js = None; bin_ = b''
    while off < total:
        ln, typ = struct.unpack_from('<I4s', data, off)
        chunk = data[off + 8: off + 8 + ln]
        if typ == b'JSON':
            js = json.loads(chunk.decode('utf8'))
        elif typ[:3] == b'BIN':
            bin_ = chunk
        off += 8 + ln
    return js, bin_


def read_accessor(js, bin_, idx):
    acc = js['accessors'][idx]
    bv = js['bufferViews'][acc['bufferView']]
    fmt, size = _COMP[acc['componentType']]
    k = _NUM[acc['type']]
    stride = bv.get('byteStride') or size * k
    base = bv.get('byteOffset', 0) + acc.get('byteOffset', 0)
    out = []
    for i in range(acc['count']):
        vals = struct.unpack_from('<' + fmt * k, bin_, base + i * stride)
        if acc.get('normalized'):
            mx = {5121: 255.0, 5123: 65535.0, 5120: 127.0, 5122: 32767.0}[acc['componentType']]
            vals = tuple(v / mx for v in vals)
        out.append(vals)
    return out


def inspect_glb(path):
    """-> dict(tris, prims:[{material, attrs, tris, color_type}], min, max, size, nodes, has_color0, emissive)"""
    js, bin_ = read_glb(path)
    prims = []; tris = 0
    lo = [1e9] * 3; hi = [-1e9] * 3
    for mesh in js.get('meshes', []):
        for p in mesh['primitives']:
            a = p['attributes']
            cnt = js['accessors'][p['indices']]['count'] if 'indices' in p else js['accessors'][a['POSITION']]['count']
            pa = js['accessors'][a['POSITION']]
            for k in range(3):
                lo[k] = min(lo[k], pa['min'][k]); hi[k] = max(hi[k], pa['max'][k])
            mat = js['materials'][p['material']] if 'material' in p else {}
            ct = None
            if 'COLOR_0' in a:
                ca = js['accessors'][a['COLOR_0']]
                ct = '%s/%d%s' % (ca['type'], ca['componentType'], '/norm' if ca.get('normalized') else '')
            prims.append({'material': mat.get('name'), 'attrs': sorted(a.keys()), 'tris': cnt // 3, 'color_type': ct,
                          'emissiveFactor': mat.get('emissiveFactor'),
                          'baseColorFactor': mat.get('pbrMetallicRoughness', {}).get('baseColorFactor')})
            tris += cnt // 3
    nodes = [{k: n[k] for k in n if k in ('name', 'translation', 'rotation', 'scale', 'matrix')} for n in js.get('nodes', [])]
    return {'tris': tris, 'prims': prims, 'min': [round(v, 4) for v in lo], 'max': [round(v, 4) for v in hi],
            'size': [round(hi[k] - lo[k], 4) for k in range(3)], 'nodes': nodes,
            'has_color0': all('COLOR_0' in p['attrs'] for p in prims),
            'emissive': any(p['material'] == 'hk_emit' for p in prims),
            'bytes': os.path.getsize(path)}


def check_glb(path, max_tris=None):
    """Raise if the GLB breaks the prop contract; returns inspect_glb() info."""
    info = inspect_glb(path)
    assert 1 <= len(info['prims']) <= 2, 'needs 1..2 primitives, got %d' % len(info['prims'])
    for p in info['prims']:
        assert p['material'] in MAT_NAMES, 'unexpected material %r' % p['material']
        assert 'COLOR_0' in p['attrs'], 'primitive without COLOR_0'
    for n in info['nodes']:
        assert not any(k in n for k in ('translation', 'rotation', 'scale', 'matrix')), 'node transform not applied: %r' % n
    if max_tris is not None:
        assert info['tris'] <= max_tris, 'over budget: %d > %d' % (info['tris'], max_tris)
    return info


def glb_colors(path):
    """All (position, linear colour, material name) corners - for round-trip tests."""
    js, bin_ = read_glb(path)
    out = []
    for mesh in js.get('meshes', []):
        for p in mesh['primitives']:
            pos = read_accessor(js, bin_, p['attributes']['POSITION'])
            col = read_accessor(js, bin_, p['attributes']['COLOR_0'])
            name = js['materials'][p['material']]['name']
            out.extend((pos[i], col[i][:3], name) for i in range(len(pos)))
    return out
