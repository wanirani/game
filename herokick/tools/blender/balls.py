#!/usr/bin/env python3
"""balls.py — 공 도감(src/data/balls.js)의 무늬를 절차로 굽는다. bpy 필요 없음 (numpy + Pillow).

    /opt/hk-venv/bin/python herokick/tools/blender/balls.py                     # 모두 굽기 → herokick/assets/balls/
    /opt/hk-venv/bin/python herokick/tools/blender/balls.py --only pixel_2018   # 하나만
    /opt/hk-venv/bin/python herokick/tools/blender/balls.py --sheet .work/balls/sheet.png [--no-write]

만드는 것 (공 하나마다, 모두 등장방형 = three.js SphereGeometry 의 UV 와 같은 방향, flipY = true 로 읽는다):
    <id>.webp        색 1024 × 512 (이음매의 어둠 · 낡음 · 무늬 포함). 색 + 높이가 40 KB 를 넘으면 768 × 384
    <id>_h.webp      높이 512 × 256 회색 (128 = 0, 어두우면 홈). 재질의 bumpMap
    <id>_icon.webp   128 × 128 투명 배경의 미리보기 (UI 의 공 고르기용)
    classic_icon.webp 기본 공(props/ball_classic.glb)의 미리보기 — 그 GLB 의 정점 색을 그대로 찍는다

저작권 · 상표: 실제 공인구의 이름 · 로고 · 무늬를 따라 그리지 않는다. 조각 배치(짓는 법)는 일반적인 기하(깎은 정이십면체,
정육면체 띠, 팔면체 …)이고 그 위의 무늬는 모두 여기서 새로 지은 것이다.

방법: 화소마다 구 위의 방향 p 를 구하고 (바람개비 비틀기를 거쳐) 조각 중심 점들 가운데 가장 가까운 두 점을 찾는다 (구면 보로노이).
이음매까지의 거리는 두 각거리 차의 절반 — 해석적으로 계산하므로 따로 앤티에일리어싱하지 않아도 가장자리가 부드럽다.
무늬는 조각 중심의 접평면(gnomonic) 좌표에서 부호 거리 함수로 그린다.
"""

import argparse
import io
import json
import math
import os
import struct
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'balls')
W, H = 1024, 512
BUMP_W, BUMP_H = 512, 256
ICON = 128
BUDGET = 40 * 1024          # 공 하나의 색 + 높이 파일 합의 목표
PHI = (1 + 5 ** 0.5) / 2
F32 = np.float32


# ── 자료 ─────────────────────────────────────────────────────────────────────

def catalogue():
    """src/data/balls.js 를 node 로 읽는다 (한 곳에만 적는다)."""
    url = 'file://' + os.path.join(ROOT, 'src', 'data', 'balls.js')
    js = 'const m = await import(process.argv[1]); process.stdout.write(JSON.stringify(m.listBalls()));'
    out = subprocess.run(['node', '--input-type=module', '-e', js, url], cwd=ROOT, capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


def hexrgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)], F32)


# ── 기하 ─────────────────────────────────────────────────────────────────────

def norm(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


def sphere_dirs(w, h):
    """등장방형 화소 → 방향. three.js SphereGeometry: x = -cos φ sin θ, y = cos θ, z = sin φ sin θ (u = φ/2π, 위 줄 = θ 0)."""
    u = (np.arange(w, dtype=F32) + 0.5) / w
    v = (np.arange(h, dtype=F32) + 0.5) / h
    phi = u[None, :] * (2 * np.pi)
    th = v[:, None] * np.pi
    st = np.sin(th)
    return np.stack([-np.cos(phi) * st, np.cos(th) * np.ones_like(phi), np.sin(phi) * st], -1).astype(F32)


def rot_matrix(ax, ay, az):
    cx, sx, cy, sy, cz, sz = math.cos(ax), math.sin(ax), math.cos(ay), math.sin(ay), math.cos(az), math.sin(az)
    rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return (rz @ ry @ rx).astype(F32)


def ico_verts():
    v = []
    for a in (-1, 1):
        for b in (-PHI, PHI):
            v += [(0, a, b), (a, b, 0), (b, 0, a)]
    return norm(np.array(v, F32))


def ico_faces(V):
    """정이십면체의 면 20개 (꼭짓점 번호 셋)."""
    d = V @ V.T
    near = d > 0.4                        # 이웃(63.4°) 은 cos 0.447
    np.fill_diagonal(near, False)
    faces = set()
    for i in range(12):
        for j in range(12):
            if not near[i, j]:
                continue
            for k in range(12):
                if near[i, k] and near[j, k]:
                    faces.add(tuple(sorted((i, j, k))))
    return sorted(faces)


def ico_edges(V):
    d = V @ V.T
    return [(i, j) for i in range(12) for j in range(i + 1, 12) if d[i, j] > 0.4]


def trunc32():
    """깎은 정이십면체: 오각 중심 12 + 육각 중심 20. 변의 길이가 같도록 오각 쪽에 각 오프셋을 준다."""
    P = ico_verts()
    F = ico_faces(P)
    Hx = norm(np.array([P[list(f)].sum(0) for f in F], F32))
    # 실제 깎은 정이십면체의 꼭짓점: 이십면체 변을 1/3 · 2/3 로 나눈 점. 오각 중심 → 변 중점(오각-육각 사이) 각을 잰다
    nb = [j for j in range(1, 12) if 0.4 < P[0] @ P[j] < 0.99]
    a, b = P[0], P[nb[0]]
    q1 = a + (b - a) / 3.0
    b2 = P[[j for j in nb[1:] if 0.4 < P[j] @ b < 0.99][0]]
    q2 = a + (b2 - a) / 3.0
    mid = norm((q1 + q2) / 2)
    r_pent = math.acos(float(np.clip(mid @ a, -1, 1)))
    hexc = [h for h in Hx if h @ a > 0.7 and h @ mid > 0.9]
    D = math.acos(float(np.clip(a @ hexc[0], -1, 1))) if hexc else 0.6524
    sites = np.concatenate([P, Hx], 0)
    offs = np.zeros(32, F32)
    offs[:12] = 2 * r_pent - D            # 오각 쪽 가중: 경계가 중심에서 r_pent 에 오도록
    kind = np.array([1] * 12 + [0] * 20)
    return sites, offs, kind


def cube6():
    s = np.array([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)], F32)
    return s, np.zeros(6, F32), np.zeros(6, int)


def octa8():
    s = norm(np.array([(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], F32))
    return s, np.zeros(8, F32), np.zeros(8, int)


def panel14():
    a, _, _ = cube6()
    b, _, _ = octa8()
    s = np.concatenate([a, b], 0)
    offs = np.zeros(14, F32)
    offs[6:] = -0.17                     # 작은 삼각 8조각
    kind = np.array([0] * 6 + [1] * 8)
    return s, offs, kind


def dodeca12():
    s = ico_verts()
    return s, np.zeros(12, F32), np.zeros(12, int)


LAYOUTS = {'trunc32': trunc32, 'cube6': cube6, 'octa8': octa8, 'panel14': panel14, 'dodeca12': dodeca12}


def twist(P, sites, amount, sigma=0.35, steps=8):
    """바람개비 비틀기: 조각 중심마다 소용돌이 흐름을 더해 이음매를 S 자로 휜다. 연속이라 조각이 찢어지지 않는다."""
    if amount <= 0:
        return P
    Q = P.copy()
    h = amount / steps
    for _ in range(steps):
        d = np.einsum('hwc,nc->hwn', Q, sites)
        g = np.exp(-(1.0 - d) / sigma).astype(F32)
        A = np.einsum('hwn,nc->hwc', g, sites)
        Q = norm(Q + h * np.cross(A, Q)).astype(F32)
    return Q


def voronoi(Q, sites, offs):
    """→ i1, i2 (가장 가까운 두 조각), dseam (이음매까지의 각거리, 라디안)."""
    d = np.einsum('hwc,nc->hwn', Q, sites)
    ang = np.arccos(np.clip(d, -1, 1)) - offs[None, None, :]
    idx = np.argsort(ang, axis=-1)[..., :2]
    a2 = np.take_along_axis(ang, idx, -1)
    return idx[..., 0], idx[..., 1], (a2[..., 1] - a2[..., 0]) * 0.5


def strips(Q, n):
    """띠 가죽: 정육면체 면 × 띠 n. 면마다 띠의 방향이 엇갈린다 (±X 면은 z 로 나누고, ±Y 는 x, ±Z 는 y).
    → panel id, 이웃 id(이음매 너머), 이음매까지의 각거리, 이음매를 따라가는 좌표 t, 면 번호, 띠 번호, 면 좌표 (a, b)."""
    ax = np.argmax(np.abs(Q), -1)
    sgn = np.sign(np.take_along_axis(Q, ax[..., None], -1)[..., 0])
    face = ax * 2 + (sgn < 0)
    # 면 좌표: 같은 각 간격(atan)으로 [-1, 1]
    k = np.take_along_axis(np.abs(Q), ax[..., None], -1)[..., 0]
    o1 = np.take_along_axis(Q, ((ax + 1) % 3)[..., None], -1)[..., 0] / k
    o2 = np.take_along_axis(Q, ((ax + 2) % 3)[..., None], -1)[..., 0] / k
    a = np.arctan(o1) / (np.pi / 4)
    b = np.arctan(o2) / (np.pi / 4)
    # 엇갈림: 축 ax 의 면은 다음 축 ((ax+1)%3 → 좌표 a) 을 띠의 가로로 쓴다
    c = a
    tcoord = b
    q = np.clip(((c + 1) * 0.5 * n).astype(int), 0, n - 1)
    pid = face * n + q
    # 이음매까지: 면의 끝 (|a| 또는 |b| = 1) 과 띠 경계
    dface = (1 - np.maximum(np.abs(a), np.abs(b))) * (np.pi / 4)
    edges = np.linspace(-1, 1, n + 1)[1:-1]
    if len(edges):
        dstrip = np.min(np.abs(c[..., None] - edges[None, None, :]), -1) * (np.pi / 4)
    else:
        dstrip = np.full_like(c, 9.0)
    use_face = dface < dstrip
    dseam = np.where(use_face, dface, dstrip)
    t = np.where(use_face, np.where(np.abs(a) > np.abs(b), b, a), tcoord) * (np.pi / 4)
    return pid, dseam, t, face, q, a, b


# ── 잡음 ─────────────────────────────────────────────────────────────────────

def _hash3(ix, iy, iz, seed):
    h = (ix * 73856093) ^ (iy * 19349663) ^ (iz * 83492791) ^ (seed * 2654435761)
    h = (h ^ (h >> 13)) * 1274126177
    h = h ^ (h >> 16)
    return (h & 0xFFFFFF).astype(F32) / F32(0xFFFFFF)


def vnoise(P, freq, seed):
    X = P * freq + 1000.0
    i = np.floor(X).astype(np.int64)
    f = (X - i).astype(F32)
    f = f * f * (3 - 2 * f)
    out = np.zeros(P.shape[:-1], F32)
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
                out += w * _hash3(i[..., 0] + dx, i[..., 1] + dy, i[..., 2] + dz, seed)
    return out


def fbm(P, freq, seed, octaves=4):
    s, amp, tot = np.zeros(P.shape[:-1], F32), 1.0, 0.0
    for o in range(octaves):
        s += amp * vnoise(P, freq * (2 ** o), seed + o * 17)
        tot += amp
        amp *= 0.5
    return s / tot


# ── 그리기 도우미 ─────────────────────────────────────────────────────────────

PA = np.pi / H                           # 화소 하나의 각 (세로)


def cover(sdf, w=PA):
    """부호 거리(안이 음수) → 덮임 0…1 (화소 폭으로 부드럽게)."""
    return np.clip(0.5 - sdf / w, 0, 1).astype(F32)


def over(img, color, a):
    a = a[..., None]
    img[:] = img * (1 - a) + color[None, None, :] * a


def local_frame(sites, ref=None):
    """조각마다 접평면 축 e1, e2. ref[n] 이 있으면 그 방향(이웃 쪽)을 e1 로."""
    E1 = []
    for n, s in enumerate(sites):
        r = ref[n] if ref is not None else (np.array([0, 1, 0], F32) if abs(s[1]) < 0.9 else np.array([1, 0, 0], F32))
        e = r - s * (r @ s)
        E1.append(e / np.linalg.norm(e))
    E1 = np.array(E1, F32)
    E2 = np.cross(sites, E1).astype(F32)
    return E1, E2


def gnomonic(Q, s, e1, e2):
    """Q 를 조각 중심 s 의 접평면에 투영. s · e1 · e2 는 화소별 배열 (H, W, 3)."""
    c = np.maximum(np.sum(Q * s, -1), 1e-3)
    return np.sum(Q * e1, -1) / c, np.sum(Q * e2, -1) / c


def seg_dist(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay
    t = np.clip(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy + 1e-12), 0, 1)
    return np.hypot(px - ax - t * vx, py - ay - t * vy)


def arc_dist(Q, a, b):
    """대원 호 a→b 까지의 각거리 (호 밖이면 끝점까지)."""
    n = np.cross(a, b)
    n = n / np.linalg.norm(n)
    d_plane = np.abs(np.arcsin(np.clip(Q @ n, -1, 1)))
    proj = Q - (Q @ n)[..., None] * n
    proj = proj / np.maximum(np.linalg.norm(proj, axis=-1, keepdims=True), 1e-6)
    ab = math.acos(float(np.clip(a @ b, -1, 1)))
    ta = np.arccos(np.clip(proj @ a, -1, 1))
    tb = np.arccos(np.clip(proj @ b, -1, 1))
    inside = (ta <= ab + 1e-4) & (tb <= ab + 1e-4)
    da = np.arccos(np.clip(Q @ a, -1, 1))
    db = np.arccos(np.clip(Q @ b, -1, 1))
    return np.where(inside, d_plane, np.minimum(da, db))


# ── 무늬 ─────────────────────────────────────────────────────────────────────
# 무늬 함수: m(S) — S 는 그리기 상태 (img 색, hgt 높이, Q 방향, 조각 정보, look). img · hgt 를 바로 고친다.

def m_none(S):
    pass


def m_lace(S):
    """끈 가죽: 한 면의 가운데 이음매를 따라 길게 째진 입구와 엇갈려 꿴 굵은 끈."""
    acc = S['acc']
    face, a, b = S['face'], S['fa'], S['fb']
    on = face == 2                         # +Y 면
    x, y = a * 0.62, b * 0.62              # 대략 라디안
    slit = np.maximum(np.abs(x) - 0.028, np.abs(y) - 0.36)
    lace_col, dark = acc[0], acc[1]
    slit_m = cover(slit) * on
    over(S['img'], dark, slit_m * 0.92)
    S['hgt'] -= 0.6 * slit_m
    # 끈: 가로 막대 9개 + 엇갈린 사선
    d = np.full(x.shape, 9.0, F32)
    ys = np.linspace(-0.32, 0.32, 9)
    for k, yy in enumerate(ys):
        d = np.minimum(d, seg_dist(x, y, -0.06, yy, 0.06, yy))
        if k + 1 < len(ys):
            d = np.minimum(d, seg_dist(x, y, -0.06, yy, 0.06, ys[k + 1]))
    lace = cover(d - 0.011) * on
    edge = cover(d - 0.016) * on
    over(S['img'], dark, edge * 0.8)
    over(S['img'], lace_col, lace)
    S['hgt'] += 0.9 * edge + 0.3 * lace
    # 끈 구멍
    holes = np.full(x.shape, 9.0, F32)
    for yy in ys:
        for xx in (-0.06, 0.06):
            holes = np.minimum(holes, np.hypot(x - xx, y - yy))
    hm = cover(holes - 0.009) * on * (1 - lace)
    over(S['img'], dark, hm)


def m_valve(S):
    """띠 가죽 18: 한 띠 가운데 작은 바람 구멍 고리와, 띠 끝마다 찍힌 얕은 줄무늬."""
    acc = S['acc']
    face, a, b, q = S['face'], S['fa'], S['fb'], S['strip']
    on = (face == 2) & (q == 1)
    x, y = a * 0.62, b * 0.62
    r = np.hypot(x, y)
    ring = cover(np.abs(r - 0.024) - 0.006) * on
    hole = cover(r - 0.011) * on
    over(S['img'], acc[0], ring * 0.85)
    over(S['img'], acc[0], hole)
    S['hgt'] += 0.5 * ring - 0.6 * hole
    # 반대쪽 면(-Y)에 얕게 눌린 타원 낙인 (글자 없는 둥근 테)
    on2 = (face == 3) & (q == 1)
    e = np.hypot(x / 1.6, y) - 0.07
    stamp = cover(np.abs(e) - 0.004) * on2
    over(S['img'], acc[0], stamp * 0.5)
    S['hgt'] -= 0.25 * stamp


def m_reuleaux(S):
    """1978: 흰 육각마다 굽은 변의 검은 삼각 (원 셋의 교집합) — 꼭짓점은 이웃 오각을 향한다. 가운데 작은 흰 점."""
    acc = S['acc']
    hexes = S['kind'][S['i1']] == 0
    x, y = S['lx'], S['ly']
    R = 0.46                               # 너비
    cr = R / math.sqrt(3)
    d = np.full(x.shape, -9.0, F32)
    for k in range(3):
        ang = k * 2 * math.pi / 3
        vx, vy = cr * math.cos(ang + math.pi), cr * math.sin(ang + math.pi)   # 맞은편 꼭짓점이 원의 중심
        d = np.maximum(d, np.hypot(x - vx, y - vy) - R)
    tri = cover(d) * hexes
    dot = cover(np.hypot(x, y) - 0.05) * hexes
    over(S['img'], acc[0], tri)
    over(S['img'], acc[1], dot)
    S['hgt'] += 0.12 * tri


def m_lattice(S):
    """1990: 이십면체의 변 30개를 따라 두 줄 검은 띠, 오각 자리에 검은 원판과 흰 고리, 육각 가운데 작은 삼각."""
    acc = S['acc']
    Q = S['Q']
    V = S['sites'][:12]
    d = np.full(Q.shape[:-1], 9.0, F32)
    for i, j in ico_edges(V):
        d = np.minimum(d, arc_dist(Q, V[i], V[j]))
    band = cover(d - 0.052)
    inner = cover(np.abs(d) - 0.009)
    over(S['img'], acc[0], band)
    over(S['img'], acc[1], inner * band)
    S['hgt'] += 0.1 * band
    dc = np.min(np.arccos(np.clip(np.einsum('hwc,nc->hwn', Q, V), -1, 1)), -1)
    disc = cover(dc - 0.15)
    ring = cover(np.abs(dc - 0.085) - 0.016)
    over(S['img'], acc[0], disc)
    over(S['img'], acc[1], ring)
    # 육각 가운데 작은 삼각 (회색 테)
    hexes = S['kind'][S['i1']] == 0
    x, y = S['lx'], S['ly']
    t = np.full(x.shape, -9.0, F32)
    for k in range(3):
        ang = k * 2 * math.pi / 3
        t = np.maximum(t, x * math.cos(ang) + y * math.sin(ang) - 0.05)
    tri = cover(t) * hexes
    over(S['img'], acc[2], cover(t - 0.012) * hexes)
    over(S['img'], acc[0], tri)


def star_sdf(x, y, ro, ri, n=5):
    """n 꼭지 별의 근사 부호 거리 (극좌표 보간)."""
    th = np.arctan2(y, x)
    r = np.hypot(x, y)
    seg = 2 * math.pi / n
    f = np.abs(((th % seg) / seg) * 2 - 1)            # 꼭지 1 … 골 0
    edge = ri + (ro - ri) * f
    return (r - edge) * 0.8


def m_rings3(S):
    """1998: 오각 자리마다 흰 원 안의 남색 별, 빨강 고리, 금빛 테. 육각 가운데 작은 금빛 점 셋."""
    acc = S['acc']
    pents = S['kind'][S['i1']] == 1
    x, y = S['lx'], S['ly']
    r = np.hypot(x, y)
    ring_red = cover(np.abs(r - 0.255) - 0.04) * pents
    ring_gold = cover(np.abs(r - 0.305) - 0.012) * pents
    star = cover(star_sdf(x, y, 0.19, 0.085)) * pents
    over(S['img'], acc[1], ring_red)
    over(S['img'], acc[2], ring_gold)
    over(S['img'], acc[0], star)
    S['hgt'] += 0.08 * (ring_red + star)
    hexes = ~pents
    d = np.full(x.shape, 9.0, F32)
    for k in range(3):
        ang = k * 2 * math.pi / 3 + math.pi / 3
        d = np.minimum(d, np.hypot(x - 0.17 * math.cos(ang), y - 0.17 * math.sin(ang)))
    dots = cover(d - 0.032) * hexes
    over(S['img'], acc[0], cover(d - 0.044) * hexes)
    over(S['img'], acc[2], dots)


def m_swirl5(S):
    """2002: 오각 자리마다 다섯 갈래 금빛 소용돌이(로그 나선 팔) + 붉은 테 + 가는 검은 윤곽."""
    acc = S['acc']
    pents = S['kind'][S['i1']] == 1
    x, y = S['lx'], S['ly']
    r = np.maximum(np.hypot(x, y), 1e-4)
    th = np.arctan2(y, x)
    k = 2.2
    best = np.full(x.shape, 9.0, F32)
    for j in range(5):
        a = th - k * np.log(r / 0.06) - j * 2 * math.pi / 5
        a = (a + math.pi) % (2 * math.pi) - math.pi
        best = np.minimum(best, np.abs(a))
    width = 0.55 * np.clip(1 - (r - 0.05) / 0.36, 0, 1) ** 0.8
    arm = (best - width) * r                            # 각 → 거리 근사
    arm = np.where((r > 0.04) & (r < 0.42), arm, 9.0)
    core = r - 0.07
    shape = np.minimum(arm, core)
    m_out = cover(shape - 0.022) * pents
    m_red = cover(shape - 0.012) * pents
    m_gold = cover(shape) * pents
    over(S['img'], acc[2], m_out)
    over(S['img'], acc[1], m_red)
    over(S['img'], acc[0], m_gold)
    dot = cover(r - 0.03) * pents
    over(S['img'], acc[1], dot)
    S['hgt'] += 0.1 * m_out


def m_wing(S):
    """2006: 큰 흰 조각 6, 작은 검은 조각 8. 검은 조각마다 조각 테두리 안쪽으로 굽은 청동 띠."""
    acc = S['acc']
    small = S['kind'][S['i1']] == 1
    d = S['dseam']
    band = cover(np.abs(d - 0.075) - 0.016) * small
    over(S['img'], acc[0], band)
    # 큰 흰 조각: 검은 조각과 맞닿는 이음매 쪽에만 가는 청동 선 (굽은 날개의 테)
    big = ~small
    nb_small = S['kind'][S['i2']] == 1
    line = cover(np.abs(d - 0.05) - 0.006) * big * nb_small
    over(S['img'], acc[0], line * 0.9)


def m_wave2(S):
    """2010: 비스듬한 두 대원 띠가 물결치며 공을 두른다 — 굵은 남색 띠와 그 옆을 따르는 산호색 띠, 띠가 만나는 곳에 초록 점."""
    acc = S['acc']
    Q = S['Q']
    def band(R, amp, freq):
        q = Q @ R.T
        lat = np.arcsin(np.clip(q[..., 1], -1, 1))
        lon = np.arctan2(q[..., 2], q[..., 0])
        return lat - amp * np.sin(freq * lon)
    b1 = band(rot_matrix(0.35, 0.2, 0.0), 0.32, 2)
    b2 = band(rot_matrix(-0.4, 1.3, 1.9), 0.3, 2)
    m1 = cover(np.abs(b1) - 0.085)
    m1e = cover(np.abs(np.abs(b1) - 0.135) - 0.022)
    m2 = cover(np.abs(b2) - 0.06)
    over(S['img'], acc[1], m1e)
    over(S['img'], acc[0], m1)
    over(S['img'], acc[2], m2 * (1 - m1))
    over(S['img'], np.array([0.98, 0.98, 0.97], F32), cover(np.abs(b1) - 0.012) * m1)
    S['hgt'] += 0.05 * m1


def m_arc3(S):
    """2014: 비튼 6조각마다 두 토막으로 끊긴 굵은 고리 — 토막마다 색이 다르고(셋 가운데 둘) 끝은 가늘어진다. 고리 가운데에 가는 검은 선.
    비틀기를 거친 좌표라 고리도 바람개비처럼 돈다. 겉면에 오돌토돌한 돌기(높이)."""
    acc = S['acc']
    x, y = S['lx'], S['ly']
    i1 = S['i1']
    r = np.hypot(x, y)
    th = np.arctan2(y, x)
    pal = np.array(acc[:3], F32)
    R0, half, gap = 0.6, 1.25, 0.32
    m_all = np.zeros(x.shape, F32)
    for k in range(2):
        th0 = (i1 * 1.05 + k * math.pi) % (2 * math.pi)
        a = (th - th0 + math.pi) % (2 * math.pi) - math.pi
        span = half - gap / 2
        hw = 0.12 * np.clip(1.0 - (np.abs(a) / span) ** 3, 0.25, 1)
        d = np.where(np.abs(a) <= span, np.abs(r - R0) - hw, np.hypot(np.abs(r - R0), (np.abs(a) - span) * R0) - 0.03)
        m = cover(d)
        col = pal[(i1 + k) % 3]
        a3 = m[..., None]
        S['img'][:] = S['img'] * (1 - a3) + col * a3
        m_all = np.maximum(m_all, m * (np.abs(a) <= span - 0.15))
    line = cover(np.abs(r - R0) - 0.006)
    over(S['img'], acc[3], line * m_all)
    Q = S['Q']
    nub = vnoise(Q, 140.0, 5)
    S['hgt'] += 0.12 * (nub > 0.62)


def m_pixels(S):
    """2018: 조각마다 네모 점 모자이크. 조각 가운데를 지나는 비스듬한 띠를 따라 남색 → 하늘색 → 옅은 파랑으로 성겨지고 금빛 점이 드물게."""
    acc = S['acc']
    x, y = S['lx'], S['ly']
    i1 = S['i1']
    cell = 0.095
    gx, gy = np.floor(x / cell), np.floor(y / cell)
    fx, fy = x / cell - gx, y / cell - gy
    sq = np.maximum(np.abs(fx - 0.5), np.abs(fy - 0.5)) - 0.42
    ang = (i1 * 1.13).astype(F32)
    cx, cy = gx + 0.5, gy + 0.5
    along = (cx * np.cos(ang) + cy * np.sin(ang)) * cell
    rnd = _hash3(gx.astype(np.int64), gy.astype(np.int64), i1.astype(np.int64), 7)
    dens = np.clip(1.0 - np.abs(along + 0.05) / 0.36, 0, 1) ** 1.5
    on = rnd < dens * 0.95
    shade = (rnd / np.maximum(dens, 1e-3))
    col = np.where((shade < 0.45)[..., None], acc[0][None, None, :], np.where((shade < 0.8)[..., None], acc[1][None, None, :], acc[2][None, None, :]))
    gold = (_hash3(gx.astype(np.int64), gy.astype(np.int64), i1.astype(np.int64), 99) < 0.06) & (dens > 0.05) & (dens < 0.5)
    col = np.where(gold[..., None], acc[3][None, None, :], col)
    m = cover(sq * cell) * (on | gold) * (S['dseam'] > 0.02)
    a3 = m[..., None]
    S['img'][:] = S['img'] * (1 - a3) + col * a3
    S['hgt'] += 0.04 * m


def m_streaks(S):
    """2022: 조각마다 혜성 하나 — 둥근 머리에서 가늘어지며 휘는 꼬리, 머리색에서 꼬리색으로 번지는 색, 꼬리 옆의 가는 속도선 둘.
    조각마다 방향과 색이 바뀐다. 잔홈(높이)."""
    acc = S['acc']
    x, y = S['lx'], S['ly']
    i1 = S['i1']
    ang = (i1 * 2.39996).astype(F32)
    u = x * np.cos(ang) + y * np.sin(ang)
    v = -x * np.sin(ang) + y * np.cos(ang)
    pal = np.array(acc[:4], F32)
    c1, c2 = pal[i1 % 4], pal[(i1 + 1) % 4]
    hx, hr, L = 0.24, 0.115, 0.72
    bend = 0.32 * (u - hx) ** 2
    d_head = np.hypot(u - hx, v) - hr
    tt = np.clip((hx - u) / L, 0, 1)
    w = hr * (1 - tt) ** 0.9
    d_tail = np.where((u <= hx) & (u >= hx - L), np.abs(v - bend) - w, 9.0)
    d = np.minimum(d_head, d_tail)
    live = S['dseam'] > 0.012
    m = cover(d) * live
    col = c1 * (1 - tt[..., None]) + c2 * tt[..., None]
    a3 = m[..., None]
    S['img'][:] = S['img'] * (1 - a3) + col * a3
    for off in (-1, 1):
        dl = np.where((u <= hx - 0.12) & (u >= hx - L * 0.85), np.abs(v - bend - off * (hr + 0.05) * (1 - 0.5 * tt)) - 0.012 * (1 - tt), 9.0)
        ml = cover(dl) * live * (1 - m)
        over(S['img'], c2, ml * 0.9)
    Q = S['Q']
    micro = np.sin(Q[..., 0] * 260 + Q[..., 1] * 190) * np.sin(Q[..., 2] * 230 - Q[..., 1] * 170)
    S['hgt'] += 0.05 * (micro > 0.55)


MOTIFS = {'none': m_none, 'lace': m_lace, 'valve': m_valve, 'reuleaux': m_reuleaux, 'lattice': m_lattice, 'rings3': m_rings3,
          'swirl5': m_swirl5, 'wing': m_wing, 'wave2': m_wave2, 'arc3': m_arc3, 'pixels': m_pixels, 'streaks': m_streaks}


# ── 공 하나 ───────────────────────────────────────────────────────────────────

def build(ball, w=W, h=H):
    look = ball['look']
    layout = look['layout']
    P = sphere_dirs(w, h)
    R = rot_matrix(0.31, 0.47, 0.13)         # 무늬를 UV 축에서 조금 돌려 극에 특징이 몰리지 않게
    P0 = P @ R.T
    base, panel2 = hexrgb(look['base']), hexrgb(look['panel2'])
    acc = [hexrgb(c) for c in look['accents']]
    S = {'acc': acc, 'look': look}
    img = np.zeros((h, w, 3), F32)
    hgt = np.zeros((h, w), F32)
    if layout.startswith('strips'):
        n = 2 if layout == 'strips12' else 3
        pid, dseam, t, face, q, a, b = strips(P0, n)
        alt = ((face + q) % 2).astype(bool)
        img[:] = np.where(alt[..., None], panel2, base)
        S.update(Q=P0, face=face, strip=q, fa=a, fb=b, dseam=dseam, tseam=t, i1=pid, kind=np.zeros(18 * 2, int), sites=None)
    else:
        sites, offs, kind = LAYOUTS[layout]()
        Q = twist(P0, sites, look.get('twist', 0) or 0)
        i1, i2, dseam = voronoi(Q, sites, offs)
        # 조각 접평면 축: 가장 가까운 이웃(다른 종류가 있으면 그쪽)을 e1 로
        ref = []
        for n_, s in enumerate(sites):
            d = sites @ s
            d[n_] = -9
            if kind.max() > 0:
                d = np.where(kind != kind[n_], d + 0.0, d - 0.5)
            ref.append(sites[int(np.argmax(d))])
        E1, E2 = local_frame(sites, np.array(ref, F32))
        lx, ly = gnomonic(Q, sites[i1], E1[i1], E2[i1])
        img[:] = np.where((kind[i1] == 1)[..., None], panel2, base)
        s1, s2 = sites[i1], sites[i2]
        nrm = norm(s1 - s2)
        cdir = norm(s1 + s2 + 1e-6)
        bdir = np.cross(nrm, cdir)
        tseam = np.arctan2(np.sum(Q * bdir, -1), np.sum(Q * cdir, -1))
        S.update(Q=Q, i1=i1, i2=i2, dseam=dseam, tseam=tseam, lx=lx, ly=ly, kind=kind, sites=sites)
    S['img'], S['hgt'] = img, hgt
    MOTIFS[look['motif']](S)
    # 겉면 결 · 낡음 (가죽은 얼룩과 긁힘, 현대 공은 아주 옅게)
    wear, grain = float(look.get('wear', 0)), float(look.get('grain', 0))
    seed = sum(ord(c) for c in ball['id'])
    if wear > 0:
        blot = fbm(P, 4.0, seed, 4)
        img *= (1 - 0.3 * wear * (blot - 0.5) * 2)[..., None].clip(0.6, 1.3)
        scuff = fbm(P * np.array([1.0, 3.0, 1.0], F32), 22.0, seed + 3, 3)
        sc = np.clip((scuff - 0.66) * 5, 0, 1) * wear
        img[:] = img * (1 - 0.14 * sc[..., None]) + 0.14 * sc[..., None] * np.array([0.9, 0.82, 0.7], F32)
    if grain > 0:
        g = vnoise(P, 260.0, seed + 9) - 0.5
        if wear > 0.4:
            img *= (1 + 0.06 * grain * g)[..., None]
        hgt += 0.12 * grain * g
    # 이음매: 홈 + 어둠 (가장자리에 때)
    sw = look['seamW'] / 1000.0
    dseam = S['dseam']
    groove = cover(dseam - sw)
    halo = cover(dseam - sw * 2.6) * (1 - groove)
    dark = float(look['seam'])
    seam_col = np.array([0.12, 0.1, 0.09], F32) if wear > 0.4 else np.array([0.2, 0.2, 0.22], F32)
    over(img, seam_col, groove * dark)
    img *= (1 - 0.18 * dark * halo)[..., None]
    hgt -= 1.0 * groove + 0.25 * halo
    if look.get('stitch'):
        t = S['tseam']
        period = 0.022
        dash = np.abs(((t / period) % 1.0) - 0.5) - 0.22
        off = np.abs(dseam - sw * 2.1) - sw * 0.5
        st = cover(np.maximum(off, dash * period * 0.9), PA * 0.8) * (dseam < sw * 4)
        if wear >= 0.2:                      # 가죽 시대만 색에도 바늘땀 (아니면 높이에만 — 파일이 가볍다)
            over(img, seam_col * 0.8, st * 0.7 * dark)
        hgt += 0.35 * st
    return np.clip(img, 0, 1), np.clip(hgt, -1, 1), P


# ── 미리보기 (구를 그린다) ─────────────────────────────────────────────────────

def sample_equirect(img, D):
    th = np.arccos(np.clip(D[..., 1], -1, 1))
    phi = np.arctan2(D[..., 2], -D[..., 0]) % (2 * np.pi)
    hh, ww = img.shape[:2]
    fx = phi / (2 * np.pi) * ww - 0.5
    fy = th / np.pi * hh - 0.5
    x0 = np.floor(fx).astype(int)
    y0 = np.floor(fy).astype(int)
    tx, ty = (fx - x0)[..., None], (fy - y0)[..., None]
    def at(x, y):
        return img[np.clip(y, 0, hh - 1), x % ww]
    return (at(x0, y0) * (1 - tx) * (1 - ty) + at(x0 + 1, y0) * tx * (1 - ty) + at(x0, y0 + 1) * (1 - tx) * ty + at(x0 + 1, y0 + 1) * tx * ty)


def render_sphere(img, size, rough=0.5, view=(0.35, 0.3, 0.0), hgt=None):
    """정사영 구 하나 (RGBA, 0…1). view = 돌림 (x, y, z 라디안)."""
    ss = size * 2
    g = (np.arange(ss) + 0.5) / ss * 2 - 1
    X, Y = np.meshgrid(g, -g)
    r2 = X * X + Y * Y
    Z = np.sqrt(np.clip(1 - r2, 0, 1))
    N = np.stack([X, Y, Z], -1).astype(F32)
    Rm = rot_matrix(*view)
    D = N @ Rm                               # 보는 쪽 → 공 좌표
    col = sample_equirect(img, D)
    L = norm(np.array([-0.45, 0.65, 0.62], F32))
    ndl = np.clip(N @ L, 0, 1)[..., None]
    Hh = norm(L + np.array([0, 0, 1], F32))
    spec = np.clip(N @ Hh, 0, 1) ** (6 + 60 * (1 - rough)) * (0.5 * (1 - rough) + 0.05)
    rim = (1 - Z)[..., None]
    rgb = col * (0.32 + 0.78 * ndl) + spec[..., None] - 0.12 * rim * col
    a = np.clip((1 - np.sqrt(r2)) * ss * 0.5, 0, 1)
    out = np.concatenate([np.clip(rgb, 0, 1), a[..., None]], -1)
    im = Image.fromarray((out * 255).astype(np.uint8), 'RGBA').resize((size, size), Image.LANCZOS)
    return im


# ── 기본 공(GLB) 의 미리보기 ──────────────────────────────────────────────────

def glb_equirect(path, w=512, h=256):
    """GLB 의 정점 색을 가장 가까운 정점으로 등장방형에 찍는다 (기본 공의 미리보기용)."""
    data = open(path, 'rb').read()
    jlen = struct.unpack('<I', data[12:16])[0]
    j = json.loads(data[20:20 + jlen])
    bin0 = 20 + jlen + 8
    prim = j['meshes'][0]['primitives'][0]
    def acc(i):
        a = j['accessors'][i]
        bv = j['bufferViews'][a['bufferView']]
        n = {'VEC3': 3, 'VEC4': 4, 'SCALAR': 1}[a['type']]
        dt = {5126: np.float32, 5123: np.uint16, 5121: np.uint8, 5125: np.uint32}[a['componentType']]
        off = bin0 + bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        arr = np.frombuffer(data, dt, a['count'] * n, off).reshape(a['count'], n).astype(F32)
        if a.get('normalized'):
            arr = arr / float(np.iinfo(dt).max)
        return arr
    pos = norm(acc(prim['attributes']['POSITION']))
    colr = acc(prim['attributes']['COLOR_0'])[:, :3]
    # 정점 색은 선형 → sRGB
    colr = np.where(colr <= 0.0031308, colr * 12.92, 1.055 * np.power(np.clip(colr, 0, 1), 1 / 2.4) - 0.055)
    if 'indices' in prim:
        tri = acc(prim['indices']).astype(np.int64).reshape(-1, 3)
    else:
        tri = np.arange(len(pos)).reshape(-1, 3)
    D = sphere_dirs(w, h).reshape(-1, 3)
    out = np.zeros((D.shape[0], 3), F32)
    done = np.zeros(D.shape[0], bool)
    for a, b, c in tri:
        A, B, C = pos[a], pos[b], pos[c]
        n = np.cross(B - A, C - A)
        if n @ A < 0:
            B, C, b, c = C, B, c, b
            n = -n
        e0, e1, e2 = np.cross(A, B), np.cross(B, C), np.cross(C, A)
        inside = (~done) & (D @ e0 >= -1e-6) & (D @ e1 >= -1e-6) & (D @ e2 >= -1e-6)
        if not inside.any():
            continue
        d = D[inside]
        t = (A @ n) / np.maximum(d @ n, 1e-9)
        q = d * t[:, None]                       # 삼각형 평면 위의 점 → 무게중심 좌표
        area = np.linalg.norm(n)
        wa = np.linalg.norm(np.cross(B - q, C - q), axis=1) / area
        wb = np.linalg.norm(np.cross(C - q, A - q), axis=1) / area
        wc = np.clip(1 - wa - wb, 0, 1)
        out[inside] = wa[:, None] * colr[a] + wb[:, None] * colr[b] + wc[:, None] * colr[c]
        done |= inside
    return out.reshape(h, w, 3)


# ── 쓰기 ─────────────────────────────────────────────────────────────────────

def webp_bytes(im, quality, lossless=False):
    buf = io.BytesIO()
    im.save(buf, 'WEBP', quality=quality, method=6, lossless=lossless)
    return buf.getvalue()


def encode(ball, img, hgt):
    """색 · 높이를 예산(합 40 KB) 안에 굽는다: 1024 × 512 를 품질 70 까지 낮춰 보고, 안 되면 768 × 384 (가까운 카메라에서도 공은
    300 화소를 넘지 않으므로 작은 판의 높은 품질이 큰 판의 낮은 품질보다 낫다), 그래도 안 되면 품질을 더 낮춘다."""
    alb_full = Image.fromarray((img * 255 + 0.5).astype(np.uint8), 'RGB')
    hb = Image.fromarray(((hgt * 0.5 + 0.5) * 255 + 0.5).astype(np.uint8), 'L').resize((BUMP_W, BUMP_H), Image.LANCZOS)
    tries = [((W, H), q, max(45, q - 10)) for q in (88, 84, 80, 76, 72)]
    tries += [((768, 384), q, max(45, q - 10)) for q in (88, 84, 80, 76, 72, 66, 60)]
    tries += [((768, 384), q, 45) for q in (54, 48, 42)]
    alb_cache = {}
    for size, q_a, q_h in tries:
        if size not in alb_cache:
            alb_cache[size] = alb_full if size == (W, H) else alb_full.resize(size, Image.LANCZOS)
        a = webp_bytes(alb_cache[size], q_a)
        hh = webp_bytes(hb, q_h)
        if len(a) + len(hh) <= BUDGET:
            return a, hh, q_a, q_h, size
    return a, hh, q_a, q_h, size


def label(im, text):
    d = ImageDraw.Draw(im)
    d.text((6, im.height - 16), text, fill=(235, 235, 235, 255))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', action='append', default=[])
    ap.add_argument('--sheet', default=None, help='미리보기 한 장 (herokick/ 기준 경로)')
    ap.add_argument('--no-write', action='store_true')
    args = ap.parse_args()
    balls = catalogue()
    if args.only:
        balls = [b for b in balls if b['id'] in args.only]
    os.makedirs(OUT, exist_ok=True)
    tiles = []
    for ball in balls:
        bid = ball['id']
        if ball['look']['layout'] == 'glb':
            glb = os.path.join(ROOT, 'assets', 'props', 'ball_classic.glb')
            if not os.path.exists(glb):
                continue
            img = glb_equirect(glb)
            hgt = None
            enc = None
        else:
            img, hgt, _ = build(ball)
            enc = encode(ball, img, hgt)
        rough = float(ball['look'].get('roughness', 0.5))
        icon = render_sphere(img, ICON, rough)
        icon_b = webp_bytes(icon, 90)
        if not args.no_write:
            if enc:
                open(os.path.join(OUT, bid + '.webp'), 'wb').write(enc[0])
                open(os.path.join(OUT, bid + '_h.webp'), 'wb').write(enc[1])
            open(os.path.join(OUT, bid + '_icon.webp'), 'wb').write(icon_b)
        size = (len(enc[0]) + len(enc[1])) if enc else 0
        print('%-16s %s  색+높이 %5.1f KB%s  미리보기 %4.1f KB' % (bid, ball['name'], size / 1024, (' (%dx%d q %d/%d)' % (enc[4][0], enc[4][1], enc[2], enc[3])) if enc else '', len(icon_b) / 1024))
        if args.sheet:
            views = [(0.35, 0.3, 0.0), (1.4, 2.2, 0.6), (-0.9, 4.0, 1.1)]
            row = Image.new('RGBA', (256 * 3 + 256, 256), (34, 38, 46, 255))
            for k, v in enumerate(views):
                row.alpha_composite(render_sphere(img, 256, rough, v), (256 * k, 0))
            small = render_sphere(img, 22, rough, views[0])
            row.alpha_composite(small, (256 * 3 + 20, 100))
            row.alpha_composite(render_sphere(img, 12, rough, views[1]), (256 * 3 + 60, 105))
            label(row, bid)
            tiles.append(row)
    if args.sheet and tiles:
        sheet = Image.new('RGBA', (tiles[0].width, 256 * len(tiles)), (20, 22, 28, 255))
        for i, t in enumerate(tiles):
            sheet.alpha_composite(t, (0, 256 * i))
        path = os.path.join(ROOT, args.sheet) if not os.path.isabs(args.sheet) else args.sheet
        os.makedirs(os.path.dirname(path), exist_ok=True)
        sheet.convert('RGB').save(path)
        print('sheet →', path)


if __name__ == '__main__':
    main()
