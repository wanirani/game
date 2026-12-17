#!/usr/bin/env python3
"""props_themes2_common.py — themes2(빙판·화산·궁궐 돌마당·사막 유적) 소품 스크립트가 같이 쓰는 것들.

themes1 과 같은 도구(hk_parts.Part → hk_lowpoly → GLB)를 쓴다. 이 파일은 themes1 파일을 고치지 않고
themes2 에 필요한 조각만 따로 둔다.

- OUT: assets/props 폴더
- build()/main(): 소품 목록을 만들어 GLB 로 내보내고 검사한다
- 여러 테마가 같이 쓰는 모델 조각: 잎·눈 덩어리, 바위, 팔면체, 둔덕, 표면 위 띠(용암 금·균열), 모서리를 깎은 결정

좌표는 Blender 식: +Z 위, 앞 = -Y (내보내면 glTF +Y 위, +Z 앞).
"""
import os, sys, math, random

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import hk_lowpoly as hk  # noqa: E402
import hk_parts as hp  # noqa: E402
from hk_parts import Part, V, col  # noqa: E402,F401

OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'assets', 'props'))

NEUTRAL = col('#f3efe6')      # 게임이 팀 색으로 물들이는 밝은 중간색 (themes1 과 같은 값)
NEUTRAL_D = col('#d8d2c4')


def build(theme, props, only=None):
    """props: [{id, fn, budget, desc, ao?, anchor?, emit_color?}] -> index entries."""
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

def pal(*hexes):
    return [col(h) for h in hexes]


def foliage(rng, c, r, n, palette, flat=-0.5, jit=0.7):
    """종이접기 같은 덩어리 하나: c 중심, r=(rx,ry,rz), n 꼭짓점, palette 어두움→밝음."""
    b = hp.blob(rng, r[0], r[1], r[2], n=n, flat_bottom=flat)
    b.tones(palette, rng, jit)
    return b.move(*c)


def rock(rng, c, r, n, palette, flat=-0.55, jit=0.5):
    """각진 바위: 바닥이 평평하고 z = c.z 에 놓인다 (안 보이는 밑면은 뺀다)."""
    b = hp.blob(rng, r[0], r[1], r[2], n=n, radial=(0.8, 1.12), jit=0.22, flat_bottom=flat)
    lo, _ = b.bounds()
    b.move(0, 0, -lo.z)
    b.tones(palette, rng, jit)
    b.drop(lambda i, ctr, nrm: nrm.z < -0.95 and ctr.z < 0.02)
    return b.move(*c)


def octa(r, h=None):
    """팔면체 (8 삼각형), 원점 중심."""
    h = r if h is None else h
    return hp.loft([[V(0, 0, -h)], hp.ring(4, r, 0.0), [V(0, 0, h)]])


def mound(rng, rx, ry, h, n=9, palette=None, rings=(1.0, 0.62, 0.26), power=1.3, jit=0.08, cx=0.0, cy=0.0, z0=0.0,
          peak=(0.0, 0.0)):
    """낮은 둔덕(눈 더미·모래 더미): 바닥 고리 → 안쪽 고리들 → 꼭짓점. 밑면 없음."""
    rs = []
    ph = rng.uniform(0, 6.28)
    for k, rf in enumerate(rings):
        zz = h * (1 - rf * rf) ** power
        rg = []
        for i in range(n):
            a = ph + 2 * math.pi * i / n
            jr = 1.0 + (rng.uniform(-jit, jit) if k else rng.uniform(-jit, jit) * 1.5)
            rg.append(V(cx + math.cos(a) * rx * rf * jr + peak[0] * (1 - rf),
                        cy + math.sin(a) * ry * rf * jr + peak[1] * (1 - rf),
                        z0 + (zz * rng.uniform(0.88, 1.1) if k else 0.0)))
        rs.append(rg)
    rs.append([V(cx + peak[0], cy + peak[1], z0 + h)])
    m = hp.loft(rs)
    if palette:
        m.tones(palette, rng, 0.5)
    return m


def ribbon(points, normals, width, eps=0.02, taper=(0.35, 0.35), side_hint=None):
    """표면 위에 얹는 가는 띠 (용암 줄기·균열·무늬). points: 지나갈 점들, normals: 점마다 바깥 방향.
    띠는 바깥으로 eps 만큼 떠 있고 양 끝이 가늘어진다(taper = 끝 폭 비율). width 는 숫자 또는 점별 목록."""
    n = len(points)
    pts = [Vector3(p) for p in points]
    nrm = [Vector3(q).normalized() for q in normals]
    ws = width if isinstance(width, (list, tuple)) else [width] * n
    L, R = [], []
    for i in range(n):
        t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)])
        if t.length < 1e-9:
            t = V(0, 0, 1)
        t.normalize()
        s = t.cross(nrm[i])
        if s.length < 1e-6:
            s = Vector3(side_hint) if side_hint is not None else V(1, 0, 0)
        s.normalize()
        w = ws[i] * 0.5
        if i == 0:
            w *= taper[0]
        if i == n - 1:
            w *= taper[1]
        c = pts[i] + nrm[i] * eps
        L.append(c - s * w)
        R.append(c + s * w)
    p = Part()
    for i in range(n - 1):
        q = hp.quad(L[i], R[i], R[i + 1], L[i + 1])
        want = nrm[i] + nrm[i + 1]
        if q.normal(0).dot(want) < 0:
            q.flip()
        p.add(q)
    return p


def Vector3(p):
    return hp.Vector((p[0], p[1], p[2]))


def ring_point(rg, f):
    """고리(점 목록) 위의 소수 위치 f(0..len) 점 — 고리 변 위에 정확히 있다."""
    n = len(rg)
    f = f % n
    i = int(math.floor(f))
    t = f - i
    return rg[i] * (1 - t) + rg[(i + 1) % n] * t


def seam(rings, path, width, eps=0.03, centres=None, taper=(0.3, 0.3)):
    """loft 로 만든 면 위를 따라가는 띠. rings: loft 에 넣은 고리들, path: [(고리 번호, 고리 위 소수 위치)].
    띠의 가운데·왼쪽·오른쪽 점이 모두 고리 변 위에 있으므로 골(오목)이든 능선(볼록)이든 면에 붙어 간다.
    바깥 방향 = 고리 중심에서 멀어지는 쪽 (centres 로 고리마다 중심을 줄 수 있다)."""
    n = len(path)
    ws = width if isinstance(width, (list, tuple)) else [width] * n

    def outward(k, f, p):
        rg = rings[k]
        if centres is not None:
            c = Vector3(centres[k])
        else:
            c = V(0, 0, 0)
            for q in rg:
                c += q
            c /= len(rg)
        d = p - c
        k0, k1 = max(0, k - 1), min(len(rings) - 1, k + 1)
        if k1 != k0 and len(rings[k0]) > 1 and len(rings[k1]) > 1:     # 위·아래 고리로 기울기를 가늠해 면 법선에 가깝게
            up = ring_point(rings[k1], f * len(rings[k1]) / len(rg)) - ring_point(rings[k0], f * len(rings[k0]) / len(rg))
            if up.length > 1e-6:
                up.normalize()
                d = d - up * d.dot(up)
        if d.length < 1e-6:
            d = V(0, 0, 1)
        return d.normalized()

    L, C, R = [], [], []
    for i, (k, f) in enumerate(path):
        rg = rings[k]
        m = len(rg)
        j = int(math.floor(f % m))
        edge = (rg[(j + 1) % m] - rg[j]).length
        w = ws[i] * 0.5
        if i == 0:
            w *= taper[0]
        if i == n - 1:
            w *= taper[1]
        dw = w / max(edge, 1e-6)
        row = []
        for ff in (f - dw, f, f + dw):
            q = ring_point(rg, ff)
            row.append(q + outward(k, ff, q) * eps)
        L.append(row[0])
        C.append(row[1])
        R.append(row[2])
    p = Part()
    for i in range(n - 1):
        want = (C[i] - ring_point(rings[path[i][0]], path[i][1])) + (C[i + 1] - ring_point(rings[path[i + 1][0]], path[i + 1][1]))
        for (a0, a1, b1, b0) in ((L[i], C[i], C[i + 1], L[i + 1]), (C[i], R[i], R[i + 1], C[i + 1])):
            if (a0 - a1).length < 1e-7 and (b0 - b1).length < 1e-7:
                continue
            q = hp.quad(a0, a1, b1, b0) if (a0 - a1).length > 1e-7 else hp.tri(a0, b1, b0)
            if q.normal(0).dot(want) < 0:
                q.flip()
            p.add(q)
    return p


def crystal(h, r, main=4, chamfer=0.16, shoulder=0.7, r_top=0.8, sx=1.0, sy=1.0, tip=(0.0, 0.0), phase=0.0, base_z=0.0):
    """모서리를 깎은 결정 기둥: 넓은 면 `main` 개 사이에 좁은 모서리 면. 반환 (Part, face_kind 목록).
    face_kind: ('wide'|'edge', band)  band 0=아래 몸통, 1=위 뾰족한 부분."""
    def rg(rad, z):
        out = []
        for k in range(main):
            a0 = phase + 2 * math.pi * k / main
            half = math.pi / main * (1 - chamfer)
            for a in (a0 - half, a0 + half):
                out.append(V(math.cos(a) * rad * sx, math.sin(a) * rad * sy, z))
        return out
    A = rg(r, base_z)
    B = rg(r * r_top, base_z + h * shoulder)
    apex = V(tip[0], tip[1], base_z + h)
    p = hp.loft([A, B, [apex]])
    kinds = []
    m = 2 * main
    for i in range(len(p.f)):
        band = i // m
        j = i % m
        kinds.append(('wide' if j % 2 == 0 else 'edge', band))
    return p, kinds
