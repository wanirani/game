#!/usr/bin/env python3
"""hk_parts.py — 'Part' 모델링 도구 (themes1 소품 스크립트가 쓴다). hk_lowpoly.py 를 보완한다.

hk_lowpoly.py (shared, owned jointly) builds meshes face-by-face in game space.  This module is a
second, complementary kit used by the `props_themes1_*.py` builders: a prop is assembled from
`Part` objects (plain lists of vertices / polygons / per-face colours) that can be transformed,
painted, jittered, hulled and merged freely, then funnelled through **hk_lowpoly** for the
actual mesh / material / export / GLB check, so every set ships the same contract
(attribute 'Col' -> COLOR_0, materials 'hk_vc' + optional 'hk_emit', one node, transforms applied).

Conventions
-----------
* Author in **Blender space**: metres, +Z up, the prop's FRONT faces **-Y**
  (`save_prop` converts to game space: +Y up, front +Z).
* Colours inside a Part are LINEAR rgb tuples (use `col('#rrggbb')`).
* One colour, one material flag (0 'hk_vc' / 1 'hk_emit') and one bake strength per face.
* `save_prop()` triangulates, bakes a gentle sun/sky tone step (+ optional ground AO gradient)
  into per-corner colours, exports `<id>.glb` and re-reads it with hk_lowpoly.check_glb().

    import hk_parts as hp
    p = hp.Part()
    p.add(hp.box(2, 2, 1).paint(hp.col('#c96')))
    p.add(hp.prism(6, .3, .3, .4).move(0, 0, 1).paint(hp.col('#ffd36b')).emit())
    info = hp.save_prop('my_prop', p, OUT_DIR, budget=400, ground_ao=(0.6, 0.25))
"""
import os, sys, math, random, colorsys

import bpy, bmesh
from mathutils import Vector, Matrix
from mathutils import geometry as _geom

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hk_lowpoly as hk  # noqa: E402  (shared: materials, export, GLB inspection)

# 구운 빛의 방향(Blender 좌표): 위 + 약간 앞(-Y) + 약간 오른쪽. 게임 카메라가 +Z(glTF)에서 보므로 앞면이 밝다.
BAKE_LIGHT = Vector((0.35, -0.45, 0.82)).normalized()


def V(x=0.0, y=0.0, z=0.0):
    return Vector((x, y, z))


# ───────────────────────────── colour (linear tuples) ─────────────────────────────

def s2l(u):
    return u / 12.92 if u <= 0.04045 else ((u + 0.055) / 1.055) ** 2.4


def l2s(u):
    u = max(0.0, u)
    return u * 12.92 if u <= 0.0031308 else 1.055 * u ** (1 / 2.4) - 0.055


def col(h):
    """'#rrggbb' / '#rgb' / (r,g,b 0..255 sRGB)  ->  linear (r,g,b) tuple."""
    if isinstance(h, str):
        h = h.lstrip('#')
        if len(h) == 3:
            h = ''.join(ch * 2 for ch in h)
        r, g, b = (int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))
    else:
        r, g, b = (c / 255.0 for c in h)
    return (s2l(r), s2l(g), s2l(b))


def mix(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def mul(c, f):
    """Scale brightness; f acts in perceptual (sRGB-ish) space, so 0.8 looks '20 % darker'."""
    g = f ** 2.2
    return tuple(min(1.0, max(0.0, x * g)) for x in c)


def hsv(c, dh=0.0, ds=1.0, dv=1.0):
    """Shift hue (turns), scale saturation / value of a linear colour."""
    r, g, b = (min(1.0, l2s(x)) for x in c)
    h, s, v = colorsys.rgb_to_hsv(r, g, b)
    h = (h + dh) % 1.0
    s = min(1.0, max(0.0, s * ds))
    v = min(1.0, max(0.0, v * dv))
    r, g, b = colorsys.hsv_to_rgb(h, s, v)
    return (s2l(r), s2l(g), s2l(b))


def vary(c, rng, amt=0.06, hue=0.008):
    """Small random tone step around a colour (value +-amt, hue +-hue turns)."""
    return hsv(c, rng.uniform(-hue, hue), 1.0, 1.0 + rng.uniform(-amt, amt))


def ramp(c, n=4, lo=0.72, hi=1.14):
    """n tone steps of a colour from dark to light (darks a touch cooler/more saturated)."""
    out = []
    for i in range(n):
        t = i / (n - 1) if n > 1 else 0.5
        f = lo + (hi - lo) * t
        cc = hsv(c, (0.5 - t) * 0.02, 1.0 + (0.5 - t) * 0.16, 1.0)
        out.append(mul(cc, f))
    return out


# ───────────────────────────── Part ─────────────────────────────

def _newell(pts):
    n = Vector((0.0, 0.0, 0.0))
    m = len(pts)
    for i in range(m):
        a = pts[i]
        b = pts[(i + 1) % m]
        n.x += (a.y - b.y) * (a.z + b.z)
        n.y += (a.z - b.z) * (a.x + b.x)
        n.z += (a.x - b.x) * (a.y + b.y)
    if n.length > 1e-12:
        n.normalize()
    return n


class Part:
    """A bag of polygons. v: [Vector], f: [index tuples], c: [linear rgb], m: [0|1], k: [bake strength]."""

    def __init__(self, v=None, f=None, color=(1.0, 1.0, 1.0)):
        self.v = [Vector(p) for p in (v or [])]
        self.f = [tuple(fc) for fc in (f or [])]
        self.c = [tuple(color)] * len(self.f)
        self.m = [0] * len(self.f)
        self.k = [1.0] * len(self.f)

    # ---- structure ----
    def copy(self):
        p = Part()
        p.v = [x.copy() for x in self.v]
        p.f = list(self.f)
        p.c = list(self.c)
        p.m = list(self.m)
        p.k = list(self.k)
        return p

    def add(self, *others):
        for o in others:
            if o is None:
                continue
            off = len(self.v)
            self.v.extend(x.copy() for x in o.v)
            self.f.extend(tuple(i + off for i in fc) for fc in o.f)
            self.c.extend(o.c)
            self.m.extend(o.m)
            self.k.extend(o.k)
        return self

    def flip(self):
        self.f = [tuple(reversed(fc)) for fc in self.f]
        return self

    def orient(self, d):
        """Re-wind single faces so every normal points along d (a vector, or fn(centre) -> vector).
        Handy for roofs (up), soffits (down) and decals."""
        for i in range(len(self.f)):
            want = Vector(d(self.center(i))) if callable(d) else Vector(d)
            if self.normal(i).dot(want) < 0:
                self.f[i] = tuple(reversed(self.f[i]))
        return self

    def drop(self, fn):
        """Remove faces for which fn(i, centre, normal) is true (e.g. hidden undersides)."""
        keep = [i for i in range(len(self.f)) if not fn(i, self.center(i), self.normal(i))]
        self.f = [self.f[i] for i in keep]
        self.c = [self.c[i] for i in keep]
        self.m = [self.m[i] for i in keep]
        self.k = [self.k[i] for i in keep]
        return self

    # ---- transforms (in place, chainable) ----
    def xf(self, M):
        self.v = [M @ x for x in self.v]
        if M.to_3x3().determinant() < 0:
            self.flip()
        return self

    def move(self, x=0.0, y=0.0, z=0.0):
        d = Vector((x, y, z))
        self.v = [p + d for p in self.v]
        return self

    def rot(self, axis, deg, pivot=None):
        R = Matrix.Rotation(math.radians(deg), 4, axis)
        if pivot is not None:
            pv = Vector(pivot)
            R = Matrix.Translation(pv) @ R @ Matrix.Translation(-pv)
        return self.xf(R)

    def scale(self, sx=1.0, sy=None, sz=None):
        if sy is None:
            sy = sx
        if sz is None:
            sz = sx
        return self.xf(Matrix.Diagonal((sx, sy, sz, 1.0)))

    def mirrored(self, axis='X'):
        """Return a mirrored COPY (faces re-wound so normals stay outward)."""
        s = {'X': (-1, 1, 1), 'Y': (1, -1, 1), 'Z': (1, 1, -1)}[axis]
        return self.copy().scale(*s)

    def jitter(self, rng, amt=0.05, axes=(1, 1, 1)):
        """Random displacement of every vertex (shared vertices stay shared)."""
        for p in self.v:
            p.x += rng.uniform(-amt, amt) * axes[0]
            p.y += rng.uniform(-amt, amt) * axes[1]
            p.z += rng.uniform(-amt, amt) * axes[2]
        return self

    def floor(self, z=0.0):
        """Clamp every vertex below z up to z (flat base that sits exactly on the ground)."""
        for p in self.v:
            if p.z < z:
                p.z = z
        return self

    def ground(self, center_xy=True):
        """Move so min z = 0 and (optionally) the XY bounding-box centre is at the origin."""
        lo, hi = self.bounds()
        dx = -(lo.x + hi.x) / 2 if center_xy else 0.0
        dy = -(lo.y + hi.y) / 2 if center_xy else 0.0
        return self.move(dx, dy, -lo.z)

    # ---- queries ----
    def bounds(self):
        lo = Vector((1e9, 1e9, 1e9))
        hi = Vector((-1e9, -1e9, -1e9))
        used = set(i for fc in self.f for i in fc)
        for i in used:
            p = self.v[i]
            for a in range(3):
                lo[a] = min(lo[a], p[a])
                hi[a] = max(hi[a], p[a])
        return lo, hi

    def center(self, i):
        fc = self.f[i]
        s = Vector((0.0, 0.0, 0.0))
        for j in fc:
            s += self.v[j]
        return s / len(fc)

    def normal(self, i):
        return _newell([self.v[j] for j in self.f[i]])

    def tri_count(self):
        return sum(len(fc) - 2 for fc in self.f)

    # ---- painting (chainable) ----
    def paint(self, c):
        self.c = [tuple(c)] * len(self.f)
        return self

    def paint_fn(self, fn):
        """fn(i, centre, normal) -> colour or None (None keeps the current colour)."""
        for i in range(len(self.f)):
            r = fn(i, self.center(i), self.normal(i))
            if r is not None:
                self.c[i] = tuple(r)
        return self

    def vary(self, rng, amt=0.06, hue=0.008):
        self.c = [vary(c, rng, amt, hue) for c in self.c]
        return self

    def tones(self, palette, rng=None, jit=0.6, axis=None):
        """Pick one of the palette tones (dark..light) per face from how much the face looks towards
        the light (or along `axis`), plus a random step: the origami / faceted tone-step look."""
        n = len(palette)
        ax = Vector(axis).normalized() if axis is not None else BAKE_LIGHT
        for i in range(len(self.f)):
            d = self.normal(i).dot(ax) * 0.5 + 0.5
            t = d * (n - 1) + (rng.uniform(-jit, jit) if rng else 0.0)
            self.c[i] = tuple(palette[max(0, min(n - 1, int(round(t))))])
        return self

    def grad(self, c0, c1, axis=2, lo=None, hi=None, steps=0):
        """Colour by face-centre position along an axis (c0 at lo .. c1 at hi)."""
        b0, b1 = self.bounds()
        lo = b0[axis] if lo is None else lo
        hi = b1[axis] if hi is None else hi
        for i in range(len(self.f)):
            t = (self.center(i)[axis] - lo) / max(1e-9, hi - lo)
            t = max(0.0, min(1.0, t))
            if steps:
                t = round(t * steps) / steps
            self.c[i] = mix(c0, c1, t)
        return self

    def stripes(self, colors, axis=2, width=1.0, offset=0.0):
        """Bands of colours by face-centre position along an axis."""
        n = len(colors)
        for i in range(len(self.f)):
            t = (self.center(i)[axis] - offset) / width
            self.c[i] = tuple(colors[int(math.floor(t)) % n])
        return self

    def emit(self, on=True):
        """Put every face into the glowing material 'hk_emit' (no baked shading)."""
        self.m = [1 if on else 0] * len(self.f)
        self.k = [0.0 if on else 1.0] * len(self.f)
        return self

    def bake_strength(self, k):
        self.k = [k] * len(self.f)
        return self

    # ---- triangulation ----
    def triangulated(self):
        """Return a copy whose faces are all triangles (quads split on the shorter diagonal)."""
        p = Part()
        p.v = [x.copy() for x in self.v]
        for i, fc in enumerate(self.f):
            n = len(fc)
            tris = []
            if n < 3:
                continue
            if n == 3:
                tris = [fc]
            elif n == 4:
                a, b, c, d = fc
                if (self.v[a] - self.v[c]).length <= (self.v[b] - self.v[d]).length:
                    tris = [(a, b, c), (a, c, d)]
                else:
                    tris = [(a, b, d), (b, c, d)]
            else:
                pts = [self.v[j] for j in fc]
                nrm = _newell(pts)
                for t in _geom.tessellate_polygon([pts]):
                    a, b, c = t
                    tn = (pts[b] - pts[a]).cross(pts[c] - pts[a])
                    if tn.dot(nrm) < 0:
                        a, c = c, a
                    tris.append((fc[a], fc[b], fc[c]))
            for t in tris:
                a, b, c = (self.v[j] for j in t)
                if (b - a).cross(c - a).length < 1e-10:
                    continue  # degenerate
                p.f.append(t)
                p.c.append(self.c[i])
                p.m.append(self.m[i])
                p.k.append(self.k[i])
        return p


# ───────────────────────────── primitives ─────────────────────────────

def tri(a, b, c):
    return Part([a, b, c], [(0, 1, 2)])


def quad(a, b, c, d):
    return Part([a, b, c, d], [(0, 1, 2, 3)])


def poly(points):
    """One polygon from an ordered list of points (CCW seen from the side it should face)."""
    return Part(points, [tuple(range(len(points)))])


def box(sx, sy, sz, top=(1.0, 1.0), bottom=False, top_cap=True):
    """Box centred on XY, base at z=0. `top` scales the top rectangle (taper)."""
    hx, hy = sx / 2, sy / 2
    tx, ty = hx * top[0], hy * top[1]
    v = [(-hx, -hy, 0), (hx, -hy, 0), (hx, hy, 0), (-hx, hy, 0),
         (-tx, -ty, sz), (tx, -ty, sz), (tx, ty, sz), (-tx, ty, sz)]
    f = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    if top_cap:
        f.append((4, 5, 6, 7))
    if bottom:
        f.append((3, 2, 1, 0))
    return Part(v, f)


def bar(p0, p1, w, h=None, cap0=True, cap1=True, up=(0, 0, 1)):
    """Rectangular bar from p0 to p1 (w across, h along `up`)."""
    p0 = Vector(p0)
    p1 = Vector(p1)
    h = w if h is None else h
    a = (p1 - p0).normalized()
    upv = Vector(up)
    if abs(a.dot(upv.normalized())) > 0.98:
        upv = Vector((0, -1, 0))
    s = upv.cross(a).normalized()
    u = a.cross(s).normalized()

    def sec(p):
        return [p - s * w / 2 - u * h / 2, p + s * w / 2 - u * h / 2, p + s * w / 2 + u * h / 2, p - s * w / 2 + u * h / 2]
    return loft([sec(p0), sec(p1)], True, cap0, cap1)


def loft(rings, closed=True, cap_start=False, cap_end=False):
    """Skin consecutive rings (lists of points, equal length; a 1-point ring makes a fan).
    Rings ordered CCW seen from the +direction of travel give outward normals."""
    p = Part()
    idx = []
    for r in rings:
        idx.append(list(range(len(p.v), len(p.v) + len(r))))
        p.v.extend(Vector(q) for q in r)
    faces = []
    for a, b in zip(idx[:-1], idx[1:]):
        if len(a) == 1 and len(b) == 1:
            continue
        n = max(len(a), len(b))
        m = n if closed else n - 1
        for j in range(m):
            j2 = (j + 1) % n
            if len(a) == 1:
                faces.append((a[0], b[j2], b[j]))
            elif len(b) == 1:
                faces.append((a[j], a[j2], b[0]))
            else:
                faces.append((a[j], a[j2], b[j2], b[j]))
    if cap_start and len(idx[0]) > 2:
        faces.append(tuple(reversed(idx[0])))
    if cap_end and len(idx[-1]) > 2:
        faces.append(tuple(idx[-1]))
    p.f = faces
    p.c = [(1.0, 1.0, 1.0)] * len(faces)
    p.m = [0] * len(faces)
    p.k = [1.0] * len(faces)
    return p


def superring(n, a, b, z=0.0, e=3.0, cx=0.0, cy=0.0, phase=0.0):
    """n points on a superellipse |x/a|^e + |y/b|^e = 1 (e=2 ellipse, larger = rounded rectangle)."""
    out = []
    for i in range(n):
        t = phase + 2 * math.pi * i / n
        c, s_ = math.cos(t), math.sin(t)
        out.append(Vector((cx + a * math.copysign(abs(c) ** (2.0 / e), c),
                           cy + b * math.copysign(abs(s_) ** (2.0 / e), s_), z)))
    return out


def ring(n, r, z=0.0, phase=0.0, sx=1.0, sy=1.0, cx=0.0, cy=0.0):
    """n points on a circle/ellipse in the XY plane at height z (CCW seen from +Z)."""
    if r <= 1e-9:
        return [Vector((cx, cy, z))]
    return [Vector((cx + math.cos(phase + 2 * math.pi * i / n) * r * sx,
                    cy + math.sin(phase + 2 * math.pi * i / n) * r * sy, z)) for i in range(n)]


def prism(n, r0, r1, h, cap_top=True, cap_bottom=False, phase=0.0):
    """n-gon frustum along +Z from z=0 (radius r0) to z=h (radius r1; 0 = cone)."""
    return loft([ring(n, r0, 0.0, phase), ring(n, r1, h, phase)], True, cap_bottom, cap_top)


def lathe(profile, n, phase=0.0, cap_top=True, cap_bottom=False, sx=1.0, sy=1.0):
    """Surface of revolution around Z. profile = [(radius, z), ...] bottom -> top."""
    return loft([ring(n, r, z, phase, sx, sy) for r, z in profile], True, cap_bottom, cap_top)


def tube(path, radii, n=6, cap_start=False, cap_end=True, phase=0.0):
    """Sweep an n-gon along a polyline (parallel-transport frames). radii: float or list."""
    path = [Vector(p) for p in path]
    if not isinstance(radii, (list, tuple)):
        radii = [radii] * len(path)
    rings = []
    nrm = None
    for i, p in enumerate(path):
        t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        if nrm is None:
            ref = Vector((1, 0, 0)) if abs(t.x) < 0.9 else Vector((0, 1, 0))
            nrm = (ref - t * ref.dot(t)).normalized()
        else:
            nrm = (nrm - t * nrm.dot(t)).normalized()
        bi = t.cross(nrm)
        r = radii[i]
        if r <= 1e-9:
            rings.append([p.copy()])
        else:
            rings.append([p + (nrm * math.cos(phase + 2 * math.pi * j / n) +
                               bi * math.sin(phase + 2 * math.pi * j / n)) * r for j in range(n)])
    return loft(rings, True, cap_start, cap_end)


def extrude(outline, depth, caps=True, y0=None):
    """Extrude a 2-D outline [(x, z), ...] (CCW seen from the front, i.e. from -Y) along Y.
    Centred on y=0 unless y0 (front y) is given. Concave outlines are fine."""
    n = len(outline)
    yf = -depth / 2 if y0 is None else y0
    yb = yf + depth
    v = [Vector((x, yf, z)) for x, z in outline] + [Vector((x, yb, z)) for x, z in outline]
    f = []
    for i in range(n):
        j = (i + 1) % n
        f.append((i, n + i, n + j, j))
    if caps:
        f.append(tuple(range(n)))
        f.append(tuple(reversed(range(n, 2 * n))))
    return Part(v, f)


def grid(nu, nv, fn, close_u=False):
    """Parametric quad surface: fn(u, v) -> point for u,v in 0..1 (nu x nv cells). Normal = d/du x d/dv."""
    p = Part()
    cu = nu if close_u else nu + 1
    for j in range(nv + 1):
        for i in range(cu):
            p.v.append(Vector(fn(i / nu, j / nv)))
    f = []
    for j in range(nv):
        for i in range(nu):
            a = j * cu + i
            b = j * cu + (i + 1) % cu
            c = (j + 1) * cu + (i + 1) % cu
            d = (j + 1) * cu + i
            f.append((a, b, c, d))
    p.f = f
    p.c = [(1.0, 1.0, 1.0)] * len(f)
    p.m = [0] * len(f)
    p.k = [1.0] * len(f)
    return p


def hull(points):
    """Convex hull of a point cloud -> faceted solid (outward normals). Great for rocks and foliage."""
    bm = bmesh.new()
    for q in points:
        bm.verts.new(Vector(q))
    res = bmesh.ops.convex_hull(bm, input=list(bm.verts))
    dead = list({g for g in list(res.get('geom_interior', [])) + list(res.get('geom_unused', []))
                 if isinstance(g, bmesh.types.BMVert)})
    dead += [v for v in bm.verts if not v.link_faces and v not in dead]
    if dead:
        bmesh.ops.delete(bm, geom=dead, context='VERTS')
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.verts.index_update()
    p = Part([v.co.copy() for v in bm.verts], [tuple(v.index for v in fc.verts) for fc in bm.faces])
    bm.free()
    lo, hi = p.bounds()
    ctr = (lo + hi) / 2
    vol = sum(p.normal(i).dot(p.center(i) - ctr) for i in range(len(p.f)))
    if vol < 0:
        p.flip()
    return p


def sphere_points(n, rng=None, radial=(1.0, 1.0), jit=0.0):
    """n roughly even points on the unit sphere (Fibonacci), optional radius range / jitter."""
    pts = []
    ga = math.pi * (3 - math.sqrt(5))
    for i in range(n):
        z = 1 - 2 * (i + 0.5) / n
        r = math.sqrt(max(0.0, 1 - z * z))
        a = ga * i
        q = Vector((math.cos(a) * r, math.sin(a) * r, z))
        if rng:
            q += Vector((rng.uniform(-jit, jit), rng.uniform(-jit, jit), rng.uniform(-jit, jit)))
            q *= rng.uniform(*radial)
        pts.append(q)
    return pts


def blob(rng, rx, ry=None, rz=None, n=14, radial=(0.85, 1.1), jit=0.18, flat_bottom=None):
    """Faceted irregular blob (convex hull of jittered sphere points), centred at the origin.
    flat_bottom = z in unit-sphere units (e.g. -0.35): points below are clamped -> flat base."""
    ry = rx if ry is None else ry
    rz = rx if rz is None else rz
    pts = sphere_points(n, rng, radial, jit)
    out = []
    for q in pts:
        if flat_bottom is not None and q.z < flat_bottom:
            q.z = flat_bottom
        out.append(Vector((q.x * rx, q.y * ry, q.z * rz)))
    return hull(out)


def icosphere(subdiv=1, r=1.0):
    """Icosphere: 20 * 4^subdiv triangles."""
    t = (1 + math.sqrt(5)) / 2
    vs = [Vector(p).normalized() for p in
          [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t),
           (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]]
    fs = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6),
          (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10),
          (8, 6, 7), (9, 8, 1)]
    for _ in range(subdiv):
        cache = {}

        def mid(a, b):
            key = (min(a, b), max(a, b))
            if key not in cache:
                vs.append(((vs[a] + vs[b]) / 2).normalized())
                cache[key] = len(vs) - 1
            return cache[key]

        nf = []
        for a, b, c in fs:
            ab, bc, ca = mid(a, b), mid(b, c), mid(c, a)
            nf += [(a, ab, ca), (b, bc, ab), (c, ca, bc), (ab, bc, ca)]
        fs = nf
    return Part([v * r for v in vs], fs)


def geodesic(freq=3, r=1.0):
    """Geodesic sphere: every icosahedron face split into freq^2 triangles (20*freq^2 tris)."""
    base = icosphere(0, 1.0)
    vs = []
    index = {}

    def vid(p):
        p = p.normalized()
        key = (round(p.x, 5), round(p.y, 5), round(p.z, 5))
        if key not in index:
            index[key] = len(vs)
            vs.append(p * r)
        return index[key]

    fs = []
    for a, b, c in base.f:
        A, B, C = base.v[a], base.v[b], base.v[c]
        rows = []
        for i in range(freq + 1):
            row = []
            for j in range(freq + 1 - i):
                k = freq - i - j
                row.append(vid((A * k + B * j + C * i) / freq))
            rows.append(row)
        for i in range(freq):
            for j in range(freq - i):
                fs.append((rows[i][j], rows[i][j + 1], rows[i + 1][j]))
                if j < freq - i - 1:
                    fs.append((rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]))
    return Part(vs, fs)


def double_sided(part, thickness=0.006, under=0.8):
    """Give a thin sheet a back side: the sheet + a flipped copy pushed `thickness` behind it
    (materials are single sided in the game; the few millimetres keep ray-traced previews and
    double-sided viewers free of z-fighting). `under`: brightness factor or a colour for the back."""
    back = part.copy()
    acc = [Vector((0.0, 0.0, 0.0)) for _ in back.v]
    for i, fc in enumerate(back.f):
        n = back.normal(i)
        for j in fc:
            acc[j] += n
    for j, n in enumerate(acc):
        if n.length > 1e-9:
            back.v[j] = back.v[j] - n.normalized() * thickness
    back.flip()
    if isinstance(under, (int, float)):
        back.c = [mul(c, under) for c in back.c]
    else:
        back.c = [tuple(under)] * len(back.f)
    out = part.copy()
    out.add(back)
    return out


# ───────────────────────────── bake + export (through hk_lowpoly) ─────────────────────────────

def to_lowpoly(part, bake=True, ground_ao=None, light=None, levels=6, lo=0.82, hi=1.06):
    """Part (Blender space, linear colours) -> hk_lowpoly.LowPoly (game space) with baked corner colours.

    bake      : multiply a gentle sun/sky tone step into the colours (per-face `k` scales it).
    ground_ao : (height, strength) darkens corners near z=0 so the prop sits on the ground.
    """
    tp = part.triangulated()
    L = Vector(light).normalized() if light is not None else BAKE_LIGHT
    lp = hk.LowPoly(shade=0.0)
    for i, fc in enumerate(tp.f):
        c = tp.c[i]
        k = tp.k[i]
        fac = 1.0
        tint = (1.0, 1.0, 1.0)
        if bake and k > 0:
            s = tp.normal(i).dot(L) * 0.5 + 0.5
            s = round(s * (levels - 1)) / (levels - 1)
            d0 = 1 - (1 - lo) * k
            d1 = 1 + (hi - 1) * k
            fac = (d0 + (d1 - d0) * s) ** 2.2
            w = (s - 0.5) * 2 * k  # -1 shadow .. +1 light: cool shadows, warm lights
            tint = (1.0 + 0.035 * w, 1.0 + 0.01 * w, 1.0 - 0.05 * w)
        pts = []
        cols = []
        for j in fc:
            p = tp.v[j]
            a = 1.0
            if ground_ao and k > 0:
                t = max(0.0, 1.0 - p.z / ground_ao[0])
                a = (1.0 - ground_ao[1] * t ** 1.5) ** 2.2
            pts.append((p.x, p.z, -p.y))  # Blender -> game
            cols.append(tuple(min(1.0, l2s(c[q] * fac * tint[q] * a)) for q in range(3)))
        lp.face(pts, cols, mat=hk.EMIT if tp.m[i] == 1 else hk.VC)
    return lp


def emit_average(part, gain=0.75):
    """Average colour (sRGB tuple) of the emissive faces -> a sensible glTF emissiveFactor.

    glTF/three.js add ONE constant emissive colour to the whole hk_emit primitive, so when the glowing
    faces have different hues (cyan window + red beacon) their average is a grey that would wash every
    face out.  The gain is therefore lowered when the hues cancel each other."""
    acc = [0.0, 0.0, 0.0]
    n = 0
    sat = 0.0
    for i in range(len(part.f)):
        if part.m[i] == 1:
            c = part.c[i]
            for q in range(3):
                acc[q] += c[q]
            sat += (max(c) - min(c)) / max(max(c), 1e-6)
            n += 1
    if not n:
        return None
    avg = [a / n for a in acc]
    asat = (max(avg) - min(avg)) / max(max(avg), 1e-6)
    u = min(1.0, asat / max(sat / n, 1e-3))
    g = gain * (0.55 + 0.45 * u)
    return tuple(round(min(1.0, l2s(avg[q]) * g), 4) for q in range(3))


def save_prop(name, part, out_dir, budget=None, bake=True, ground_ao=None, light=None, emit_color=None):
    """Build + export `<out_dir>/<name>.glb`, verify it, print a one-line report, return the info dict."""
    lp = to_lowpoly(part, bake=bake, ground_ao=ground_ao, light=light)
    for m in list(bpy.data.materials):  # per-prop emissive colour -> fresh materials
        if m.name in hk.MAT_NAMES:
            bpy.data.materials.remove(m)
    ec = emit_color if emit_color is not None else emit_average(part)
    ob = lp.to_object(name, emit_color=ec)
    path = os.path.join(out_dir, name + '.glb')
    hk.export_glb(ob, path)
    me = ob.data
    bpy.data.objects.remove(ob, do_unlink=True)
    bpy.data.meshes.remove(me)
    problems = []
    try:
        info = hk.check_glb(path, max_tris=budget)
    except AssertionError as e:
        problems.append(str(e))
        info = hk.inspect_glb(path)
    info['problems'] = problems
    info['file'] = name + '.glb'
    print('PROP %-22s tris %4d%s  size %s  min %s  prims %s  %d B  %s' % (
        name, info['tris'], ('/%d' % budget) if budget else '', info['size'], info['min'],
        [(pr['material'], pr['tris'], pr['color_type']) for pr in info['prims']], info['bytes'],
        ('PROBLEMS: ' + '; '.join(problems)) if problems else 'ok'))
    return info
