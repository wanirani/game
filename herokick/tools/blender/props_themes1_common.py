#!/usr/bin/env python3
"""props_themes1_common.py — themes1(잔디·흙·모래사장·달) 소품 스크립트가 같이 쓰는 것들.

- OUT: assets/props 폴더
- build()/main(): 소품 목록을 만들어 GLB 로 내보내고 검사한다
- 여러 테마가 같이 쓰는 작은 모델 조각(잎 덩어리, 바위, 팔면체, 축구공)
"""
import os, sys, math, random

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import hk_lowpoly as hk  # noqa: E402
import hk_parts as hp  # noqa: E402
from hk_parts import Part, V, col  # noqa: E402,F401

OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'assets', 'props'))


def build(theme, props, only=None):
    """props: [{id, fn, budget, desc, ao?, anchor?}] -> index entries."""
    entries = []
    for pr in props:
        if only and pr['id'] not in only:
            continue
        part = pr['fn']()
        info = hp.save_prop(pr['id'], part, OUT, budget=pr['budget'], ground_ao=pr.get('ao'),
                            emit_color=pr.get('emit_color'))
        entries.append({
            'id': pr['id'], 'file': pr['id'] + '.glb', 'tris': info['tris'],
            'size': [round(x, 2) for x in info['size']],
            'theme': theme, 'desc': pr['desc'], 'anchor': pr.get('anchor', 'ground-centre'),
            'emissive': bool(info['emissive']), 'budget': pr['budget'],
            'problems': info['problems'],
        })
    return entries


def main(theme, props):
    hk.reset_scene()
    only = set(a for a in sys.argv[1:] if not a.startswith('-')) or None
    ents = build(theme, props, only)
    bad = [e for e in ents if e['problems']]
    print('BUILT %d props (%s), %d with problems' % (len(ents), theme, len(bad)))
    return ents


# ───────────────────────────── shared model bits ─────────────────────────────

def foliage(rng, c, r, n, pal, flat=-0.5, jit=0.7):
    """One origami-like leaf clump: c=(x,y,z) centre, r=(rx,ry,rz), n hull points, pal dark..light."""
    b = hp.blob(rng, r[0], r[1], r[2], n=n, flat_bottom=flat)
    b.tones(pal, rng, jit)
    return b.move(*c)


def rock(rng, c, r, n, pal, flat=-0.55, jit=0.5, squash=None):
    """Chunky boulder: convex hull of jittered points with a flat base sitting at z = c.z."""
    b = hp.blob(rng, r[0], r[1], r[2], n=n, radial=(0.8, 1.12), jit=0.22, flat_bottom=flat)
    lo, _ = b.bounds()
    b.move(0, 0, -lo.z)
    b.tones(pal, rng, jit)
    b.drop(lambda i, ctr, nrm: nrm.z < -0.95 and ctr.z < 0.02)  # hidden base
    return b.move(*c)


def octa(r, h=None):
    """Octahedron (8 tris) centred on the origin."""
    h = r if h is None else h
    return hp.loft([[V(0, 0, -h)], hp.ring(4, r, 0.0), [V(0, 0, h)]])


def soccer_ball(r, c_pent, c_hex):
    """Truncated icosahedron (12 pentagons + 20 hexagons = 116 tris), centred on the origin."""
    ico = hp.icosphere(0, 1.0)
    Vs, Fs = ico.v, ico.f
    nbr = {i: set() for i in range(12)}
    for a, b, c in Fs:
        nbr[a] |= {b, c}
        nbr[b] |= {a, c}
        nbr[c] |= {a, b}

    def P(a, b):
        return ((Vs[a] * 2 + Vs[b]) / 3).normalized() * r

    p = Part()
    for i in range(12):
        ax = Vs[i].normalized()
        ref = V(1, 0, 0) if abs(ax.x) < 0.8 else V(0, 1, 0)
        u = (ref - ax * ref.dot(ax)).normalized()
        w = ax.cross(u)
        js = sorted(nbr[i], key=lambda j: math.atan2((Vs[j] - Vs[i]).dot(w), (Vs[j] - Vs[i]).dot(u)))
        p.add(hp.poly([P(i, j) for j in js]).paint(c_pent))
    for a, b, c in Fs:
        p.add(hp.poly([P(a, b), P(b, a), P(b, c), P(c, b), P(c, a), P(a, c)]).paint(c_hex))
    return p
