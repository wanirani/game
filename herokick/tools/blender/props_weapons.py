#!/usr/bin/env python3
"""props_weapons.py - 무기·상징 소품 8종 (FABLE_PLAN 3.3 · 5.1 의 12번). 0 크레딧, Blender 절차 모델.

    /opt/hk-venv/bin/python herokick/tools/blender/props_weapons.py              # 8종 전부 -> assets/props/weapon_<kind>.glb
    /opt/hk-venv/bin/python herokick/tools/blender/props_weapons.py sword fan    # 일부만
    /opt/hk-venv/bin/python herokick/tools/blender/props_weapons.py --out /tmp/w # 다른 폴더로
    /opt/hk-venv/bin/python herokick/tools/blender/props_weapons.py --help

검수 그림: /opt/hk-venv/bin/python herokick/tools/blender/preview_glb.py assets/props/weapon_sword.glb /tmp/sword.png --views 4
영웅에 붙인 모습: tools/pipeline/README.md 의 weapons_proof (브라우저 + three, 경기 카메라 크기).

종류 (영웅 배정은 src/data/weapons.json, 검사는 node tools/pipeline/validate_weapons.mjs)
    sword   칼집에 든 곧은 칼 (십자 코등이, 손잡이 감개)          등 대각 / 허리
    spear   언월도·나기나타형 긴 날 창 + 깃발 끈                  등 대각
    bow     활 + 화살통 (깃이 팀 색)                              등
    fan     펼친 쥘부채 (깃털처럼 물결진 바깥 가장자리)            등 / 허리 / 손(대기)
    staff   고리와 구슬이 달린 지팡이 (석장·홀)                    등
    brush   큰 붓 (대나무 자루, 먹 묻은 붓털이 위)                 등
    axe     큰 도끼 (초승달 날, 뒤 가시)                           등
    shield  둥근 방패 (금속 테, 가운데 돋을새김, 면이 팀 색)        등

GLB 계약 (소품 좌표 = glTF/게임 좌표, 미터, 실제 크기 — 키 1.8 m 영웅 기준)
    * 긴 축 = +Y (칼자루 · 창날 · 붓털 · 도끼날 · 지팡이 머리가 위). 방패는 둥근 면의 축이 +Z.
    * 넓은 면(부채 면, 활의 평면, 도끼날 면, 방패 앞면)이 +Z 를 본다. 도끼날 · 깃발은 +X 쪽으로 뻗는다.
    * 원점 = 메는 점(끈이 지나는 점). 몸에 닿는 면이 z = 0 이고 소품은 z >= 0 쪽에만 있다
      (그래서 등에 붙일 때 원점을 '등 표면 - 틈' 에 두면 몸을 뚫지 않는다).
    * 노드 하나, 변환은 모두 적용(단위 행렬). 삼각형 800 이하. 꼭짓점 색(COLOR_0) + 재질 셋:
        wpn_base  나무 · 가죽 · 끈       roughness 0.78 metallic 0
        wpn_metal 쇠 · 금 · 청동         roughness 0.38 metallic 0.30 (게임에 환경맵이 없어 금속도를 낮게, 색은 밝게)
        wpn_tint  팀 색으로 물들이는 곳(감개, 깃, 부채 면, 방패 면). 꼭짓점 색이 밝은 중성색(약 #F0ECE4)이라
                  material.color = 팀 색을 곱하면 거의 그 팀 색이 된다. 물들이지 않으면 상아색으로 보인다.
    * 명도 20% 아래의 검정 금지(FABLE_PLAN 2.1): 모든 꼭짓점 색의 sRGB 최댓값 >= 0.25 를 스크립트가 검사한다.

붙이는 법(뼈, 오프셋, 회전, 크기, 색)은 src/data/weapons.json 의 머리말과 tools/pipeline/lib/weapon_attach.js.
"""
import argparse
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bpy                                  # noqa: E402
from mathutils import Vector                # noqa: E402

import hk_lowpoly as hk                     # noqa: E402  (shared helpers: LowPoly, matrices, export, GLB inspection)
from hk_lowpoly import LowPoly, T, RX, RY, RZ, tone   # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'props')
MAX_TRIS = 800
MIN_SRGB_MAX = 0.25          # 꼭짓점 색 하나의 sRGB 최댓값이 이보다 작으면 '검정 덩어리'로 본다

# 재질 칸. 1 은 hk_lowpoly 가 '빛남'(굽기 없음)으로 다루므로 쓰지 않는다.
BASE, METAL, TINT = 0, 2, 3
MATS = (
    (BASE, 'wpn_base', 0.78, 0.0),
    (METAL, 'wpn_metal', 0.38, 0.30),
    (TINT, 'wpn_tint', 0.82, 0.0),
)

# 색 (sRGB). 모두 명도 25% 이상.
WOOD = '#9A6A42'
WOOD_D = '#80573A'
WOOD_R = '#9C4E34'          # 붉은 옻칠 자루
LEATHER = '#8E5A38'
LACQUER = '#8C4632'         # 칼집 옻칠
STEEL = '#CDD3DC'
STEEL_D = '#A3ACB8'
GOLD = '#E4B856'
GOLD_D = '#BE8F3A'
BRONZE = '#C99055'
TINTC = '#F0ECE4'           # 물들이는 곳의 밝은 중성색
TINT_D = '#DAD4CA'
IVORY = '#EFE6D2'
BAMBOO = '#CBAA68'
BAMBOO_N = '#AC8B50'
INK = '#4A5470'             # 먹 (검정 대신 짙은 남회색)
CREAM = '#EEE4CC'
FEATHER = '#F4F1EA'


# ----------------------------------------------------------------------------
# 작은 도구
# ----------------------------------------------------------------------------
def flat_profile(lp, pts, z0, z1, col, mat, side_col=None):
    """XY 평면의 볼록·오목 다각형 pts 를 z0..z1 두께로 밀어 낸 판 (날, 깃발, 부채 조각)."""
    k = len(pts)
    area = 0.0
    for i in range(k):
        x0, y0 = pts[i]; x1, y1 = pts[(i + 1) % k]
        area += x0 * y1 - x1 * y0
    if area < 0:
        pts = list(reversed(pts))
    front = [(x, y, z1) for (x, y) in pts]
    back = [(x, y, z0) for (x, y) in reversed(pts)]
    lp.face(front, col, mat=mat, want=(0, 0, 1))
    lp.face(back, col, mat=mat, want=(0, 0, -1))
    sc = side_col or col
    for i in range(k):
        a = pts[i]; b = pts[(i + 1) % k]
        lp.face([(a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), (a[0], a[1], z1)], sc, mat=mat,
                want=(b[1] - a[1], -(b[0] - a[0]), 0))


def blade(lp, pts, zc, half_t, col, mat, edge_col=None):
    """가운데가 두껍고 가장자리가 얇은 날: 윤곽 pts(XY) 를 가운데 능선(zc ± half_t) 쪽으로 모은다.
    윤곽의 무게중심을 꼭짓점으로 하는 부채꼴 삼각형 두 겹(앞 · 뒤)."""
    cx = sum(p[0] for p in pts) / len(pts)
    cy = sum(p[1] for p in pts) / len(pts)
    k = len(pts)
    ec = edge_col or col
    for i in range(k):
        a = pts[i]; b = pts[(i + 1) % k]
        for s in (1, -1):
            lp.face([(cx, cy, zc + s * half_t), (a[0], a[1], zc), (b[0], b[1], zc)], [col, ec, ec], mat=mat,
                    want=(0, 0, s))


def ring_tube(lp, centre, R, r, n_major, n_minor, col, mat, plane='xy', smooth=True):
    """원환(토러스). plane='xy' 면 고리가 XY 평면에 놓인다(축 = Z)."""
    cx, cy, cz = centre
    rings = []
    for i in range(n_major):
        t = 2 * math.pi * i / n_major
        if plane == 'xy':
            c = Vector((cx + R * math.cos(t), cy + R * math.sin(t), cz))
            radial = Vector((math.cos(t), math.sin(t), 0))
            up = Vector((0, 0, 1))
        else:   # 'xz' (축 = Y)
            c = Vector((cx + R * math.cos(t), cy, cz + R * math.sin(t)))
            radial = Vector((math.cos(t), 0, math.sin(t)))
            up = Vector((0, 1, 0))
        pts = []
        for j in range(n_minor):
            u = 2 * math.pi * j / n_minor
            pts.append(c + radial * (r * math.cos(u)) + up * (r * math.sin(u)))
        rings.append((c, pts))
    for i in range(n_major):
        (ca, A) = rings[i]; (cb, B) = rings[(i + 1) % n_major]
        for j in range(n_minor):
            jj = (j + 1) % n_minor
            mid = (A[j] + A[jj] + B[j] + B[jj]) / 4
            lp.face([A[j], A[jj], B[jj], B[j]], col, mat=mat, smooth=smooth, want=mid - (ca + cb) / 2)


def band(lp, y0, y1, r, col, mat, zc, n=8, x=0.0):
    """자루를 감는 짧은 고리."""
    lp.prism((x, y0, zc), (x, y1, zc), r, r, n=n, col=col, mat=mat, smooth=False)


# ----------------------------------------------------------------------------
# 8종
# ----------------------------------------------------------------------------
def build_sword():
    lp = LowPoly(shade=0.10)
    d = 0.046; zc = d / 2
    # 칼집: 아래로 갈수록 조금 좁다
    lp.beam((0, -0.50, zc), (0, 0.205, zc), 0.068, d, LACQUER, w1=0.082, h1=d,
            cols={'-s': tone(LACQUER, 0.9), '+s': tone(LACQUER, 0.9)})
    # 칼집 끝 쇠(뾰족)
    lp.beam((0, -0.585, zc), (0, -0.50, zc), 0.034, d * 0.8, GOLD, mat=METAL, w1=0.072, h1=d + 0.004)
    # 칼집 입 쇠
    lp.beam((0, 0.205, zc), (0, 0.250, zc), 0.088, d + 0.006, GOLD, mat=METAL)
    # 끈 두 줄 (팀 색)
    for y in (0.08, -0.16):
        lp.beam((0, y, zc), (0, y + 0.034, zc), 0.082, d + 0.010, TINTC, mat=TINT, w1=0.080)
    # 끈 매듭에서 늘어진 술 (팀 색) — 실루엣에 색 점 하나
    lp.prism((0.040, 0.095, zc), (0.075, -0.02, zc + 0.01), 0.012, 0.024, n=5, col=TINT_D, mat=TINT)
    # 코등이: 넓은 십자 + 양 끝 구슬
    lp.beam((-0.125, 0.268, zc), (0.125, 0.268, zc), 0.056, 0.036, GOLD, mat=METAL)
    for sx in (-1, 1):
        lp.cbox((sx * 0.135, 0.268, zc), (0.03, 0.046, 0.06), GOLD_D, mat=METAL)
    lp.cbox((0, 0.268, zc), (0.07, 0.05, 0.066), GOLD, mat=METAL)
    # 손잡이 (팀 색 감개) — 마름모 감김을 두 색 띠로
    yy = [0.286, 0.336, 0.386, 0.436, 0.486]
    for i in range(len(yy) - 1):
        lp.prism((0, yy[i], zc), (0, yy[i + 1], zc), 0.025, 0.023 if i % 2 == 0 else 0.025, n=6,
                 col=TINTC if i % 2 == 0 else TINT_D, mat=TINT, cap0=False, cap1=False)
    # 자루 끝 쇠
    lp.prism((0, 0.486, zc), (0, 0.515, zc), 0.032, 0.036, n=6, col=GOLD, mat=METAL)
    lp.prism((0, 0.515, zc), (0, 0.560, zc), 0.036, 0.012, n=6, col=GOLD_D, mat=METAL)
    return lp


def build_spear():
    lp = LowPoly(shade=0.10)
    r = 0.030; zc = r + 0.002
    # 자루 (붉은 옻칠) + 고리들
    lp.prism((0, -0.98, zc), (0, 0.80, zc), r, r, n=6, col=WOOD_R, smooth=True, cap0=False, cap1=False)
    lp.prism((0, -1.08, zc), (0, -0.98, zc), 0.004, r + 0.006, n=6, col=STEEL_D, mat=METAL, cap1=False)
    for y in (-0.94, -0.30, 0.10):
        band(lp, y, y + 0.035, r + 0.007, GOLD, METAL, zc, n=6)
    # 날 밑 목(금) + 받침
    lp.prism((0, 0.78, zc), (0, 0.86, zc), 0.040, 0.034, n=8, col=GOLD, mat=METAL)
    lp.beam((-0.07, 0.875, zc), (0.07, 0.875, zc), 0.040, 0.030, GOLD_D, mat=METAL)
    # 언월도형 넓은 날 (+X 쪽이 날, 뒤쪽 작은 가시)
    pts = [(-0.040, 0.89), (0.050, 0.89), (0.092, 0.98), (0.106, 1.08), (0.090, 1.17), (0.050, 1.24),
           (0.004, 1.29), (-0.012, 1.20), (-0.030, 1.08), (-0.072, 1.03), (-0.036, 0.98)]
    blade(lp, pts, zc, 0.012, STEEL, METAL, edge_col=tone(STEEL, 1.05))
    # 깃발 끈 (팀 색, 제비꼬리)
    flag = [(0.026, 0.76), (0.36, 0.70), (0.24, 0.645), (0.34, 0.585), (0.026, 0.55)]
    flat_profile(lp, flag, zc - 0.004, zc + 0.004, TINTC, TINT, side_col=TINT_D)
    # 술 (팀 색) — 날 밑에 늘어진 뭉치
    lp.prism((-0.03, 0.84, zc), (-0.07, 0.62, zc), 0.016, 0.04, n=6, col=TINT_D, mat=TINT)
    return lp


def build_bow():
    lp = LowPoly(shade=0.10)
    # 활 (몸에 가까운 쪽, z ~ 0.012). 시위는 +X 쪽, 활 등은 -X 쪽으로 휜다.
    zb = 0.013
    half = [(0.025, 0.64), (-0.012, 0.60), (-0.070, 0.50), (-0.120, 0.33), (-0.140, 0.16), (-0.145, 0.0)]
    path = half + [(x, -y) for (x, y) in reversed(half[:-1])]
    path3 = [(x, y, zb) for (x, y) in path]
    sc = [0.55, 0.75, 0.95, 1.05, 1.15, 1.35, 1.15, 1.05, 0.95, 0.75, 0.55]
    sec = [(-0.020, -0.013), (0.020, -0.013), (0.020, 0.013), (-0.020, 0.013)]
    lp.sweep(path3, sec, col=WOOD_R, hint=(0, 0, 1), scales=sc)
    # 손잡이 감개 (팀 색) + 활 끝 (금)
    lp.beam((-0.145, -0.09, zb), (-0.145, 0.09, zb), 0.050, 0.034, TINTC, mat=TINT)
    for s in (1, -1):
        lp.cbox((0.026, 0.64 * s, zb), (0.03, 0.04, 0.026), GOLD, mat=METAL)
    # 시위
    lp.beam((0.03, -0.625, zb), (0.03, 0.625, zb), 0.007, 0.007, IVORY)
    # 화살통 (활 바깥쪽)
    zq = 0.030 + 0.062
    lp.prism((0.0, -0.30, zq), (0.0, 0.25, zq), 0.058, 0.066, n=8, col=LEATHER, cap1=False, smooth=True)
    band(lp, 0.22, 0.27, 0.072, GOLD, METAL, zq, n=8)
    band(lp, -0.30, -0.26, 0.062, GOLD_D, METAL, zq, n=8)
    lp.beam((0.0, -0.02, zq), (0.0, 0.03, zq), 0.15, 0.140, TINT_D, mat=TINT)    # 멜빵 고리 (팀 색)
    # 화살 넷 + 깃 (팀 색)
    arrows = [(-0.025, 0.012, 0.52), (0.022, -0.016, 0.56), (0.0, 0.028, 0.49), (0.030, 0.022, 0.53)]
    for (ax, az, top) in arrows:
        lp.prism((ax, 0.20, zq + az), (ax, top, zq + az), 0.007, 0.007, n=4, col=WOOD, cap0=False)
        for k in range(2):
            ang = math.radians(45 + 90 * k)
            dx = math.cos(ang) * 0.034; dz = math.sin(ang) * 0.034
            p0 = (ax - dx, top - 0.13, zq + az - dz); p1 = (ax + dx, top - 0.13, zq + az + dz)
            p2 = (ax + dx, top - 0.025, zq + az + dz); p3 = (ax - dx, top - 0.02, zq + az - dz)
            lp.face([p0, p1, p2, p3], TINTC if k == 0 else TINT_D, mat=TINT, double=True, thick=0.003)
    return lp


def build_fan():
    lp = LowPoly(shade=0.08)
    piv = Vector((0.0, -0.24, 0.016))
    R0, R = 0.13, 0.50
    n = 9                                   # 살 수 (조각 8)
    a0, a1 = -72.0, 72.0
    angs = [math.radians(a0 + (a1 - a0) * i / (n - 1)) for i in range(n)]
    dirs = [Vector((math.sin(a), math.cos(a), 0)) for a in angs]
    pleat = 0.010
    for i in range(n - 1):
        da, db = dirs[i], dirs[i + 1]
        dm = (da + db).normalized()
        za = piv.z + (pleat if i % 2 == 0 else -pleat)
        zb = piv.z + (-pleat if i % 2 == 0 else pleat)
        ia = piv + da * R0; ib = piv + db * R0
        oa = piv + da * R; ob = piv + db * R
        om = piv + dm * (R + 0.045)          # 바깥 가장자리 물결 (깃털처럼)
        ia.z = oa.z = za; ib.z = ob.z = zb; om.z = (za + zb) / 2
        # 주름 하나 건너 팀 색(wpn_tint) / 상아색(wpn_base) — 멀리서도 '부채'로 읽히는 줄무늬
        col, mat = (TINTC, TINT) if i % 2 == 0 else (IVORY, BASE)
        lp.face([ia, ib, ob, oa], col, mat=mat, double=True, thick=0.003)
        lp.face([oa, ob, om], col, mat=mat, double=True, thick=0.003)
    # 살 (안쪽은 드러난 대나무, 바깥 두 살은 굵은 겉살)
    for i, dv in enumerate(dirs):
        zz = piv.z + (pleat if i % 2 == 0 else -pleat)
        outer = i in (0, n - 1)
        end = R + 0.02 if outer else R0 + 0.01
        lp.beam((piv.x, piv.y, piv.z), (piv.x + dv.x * end, piv.y + dv.y * end, zz),
                0.034 if outer else 0.016, 0.012 if outer else 0.008, WOOD_D if outer else BAMBOO)
    # 사북 (금)
    lp.prism((piv.x, piv.y, -0.002), (piv.x, piv.y, piv.z * 2 + 0.006), 0.026, 0.026, n=8, col=GOLD, mat=METAL)
    # 술 (팀 색)
    lp.prism((piv.x, piv.y - 0.02, piv.z), (piv.x, piv.y - 0.11, piv.z), 0.006, 0.006, n=4, col=TINT_D, mat=TINT, cap0=False)
    lp.prism((piv.x, piv.y - 0.11, piv.z), (piv.x, piv.y - 0.20, piv.z), 0.010, 0.030, n=6, col=TINTC, mat=TINT)
    return lp


def build_staff():
    lp = LowPoly(shade=0.10)
    r = 0.028; zc = 0.030
    lp.prism((0, -0.96, zc), (0, 0.66, zc), r, r, n=6, col=WOOD_R, smooth=True, cap0=False, cap1=False)
    lp.prism((0, -1.02, zc), (0, -0.96, zc), 0.016, r + 0.006, n=6, col=BRONZE, mat=METAL)
    for y in (-0.40, 0.40, 0.50):
        band(lp, y, y + 0.03, r + 0.007, GOLD, METAL, zc, n=6)
    lp.prism((0, 0.62, zc), (0, 0.70, zc), 0.032, 0.042, n=8, col=GOLD, mat=METAL)
    # 머리: 고리 + 가운데 구슬 + 꼭대기 뾰족 + 작은 고리 둘
    ring_tube(lp, (0, 0.84, zc), 0.145, 0.020, 14, 5, GOLD, METAL, plane='xy')
    with lp.at(T(0, 0.84, zc), hk.S(1.0, 1.0, 0.62)):     # 구슬은 앞뒤로 납작하게 (등에서 뜨지 않게)
        lp.lathe([(0.0, -0.072), (0.050, -0.050), (0.072, 0.0), (0.050, 0.050), (0.0, 0.072)], 8,
                 col=TINTC, mat=TINT, smooth=True)
    lp.prism((0, 0.98, zc), (0, 1.10, zc), 0.030, 0.0, n=6, col=GOLD_D, mat=METAL, cap1=False)
    lp.beam((0, 0.70, zc), (0, 0.775, zc), 0.024, 0.024, GOLD_D, mat=METAL)        # 자루와 고리 잇기
    for sx in (-1, 1):
        ring_tube(lp, (sx * 0.150, 0.78, zc), 0.035, 0.008, 8, 3, BRONZE, METAL, plane='xy', smooth=False)
    return lp


def build_brush():
    lp = LowPoly(shade=0.10)
    r = 0.040; zc = r + 0.004
    # 대나무 자루: 마디마다 조금 굵게
    nodes = [-0.56, -0.24, 0.08, 0.36]
    lp.prism((0, -0.62, zc), (0, 0.46, zc), r, r, n=8, col=BAMBOO, smooth=True, cap0=False, cap1=False)
    for y in nodes:
        lp.prism((0, y, zc), (0, y + 0.022, zc), r + 0.005, r + 0.005, n=8, col=BAMBOO_N)
    # 아래 끝 마개 + 거는 고리 + 술 (팀 색)
    lp.prism((0, -0.66, zc), (0, -0.62, zc), r + 0.004, r + 0.004, n=8, col=GOLD_D, mat=METAL)
    ring_tube(lp, (0, -0.70, zc), 0.032, 0.007, 8, 3, TINT_D, TINT, plane='xy', smooth=False)
    lp.prism((0, -0.73, zc), (0, -0.86, zc), 0.010, 0.032, n=6, col=TINTC, mat=TINT)
    # 붓털을 무는 쇠테 (금)
    lp.prism((0, 0.46, zc), (0, 0.52, zc), r + 0.010, r + 0.016, n=8, col=GOLD, mat=METAL)
    # 붓털: 뿌리는 흰 털, 끝으로 갈수록 먹색 — 끝이 위로 뾰족
    prof = [(0.050, 0.0), (0.072, 0.05), (0.078, 0.10), (0.068, 0.17), (0.046, 0.24), (0.020, 0.30), (0.0, 0.35)]
    cols = [CREAM, CREAM, tone(CREAM, 0.92), '#8E8F98', INK, INK]
    with lp.at(T(0, 0.52, zc)):
        lp.lathe(prof, 10, cols=cols, smooth=True, cap0=True)
    return lp


def build_axe():
    lp = LowPoly(shade=0.10)
    r = 0.031; zc = r + 0.004
    lp.prism((0, -0.62, zc), (0, 0.40, zc), r, r * 0.9, n=6, col=WOOD, smooth=True, cap0=False, cap1=False)
    lp.prism((0, -0.68, zc), (0, -0.62, zc), r + 0.006, r + 0.008, n=6, col=STEEL_D, mat=METAL)
    lp.prism((0, -0.58, zc), (0, -0.30, zc), r + 0.005, r + 0.005, n=6, col=TINTC, mat=TINT)     # 손잡이 감개 (팀 색)
    for y in (-0.30, -0.585):
        band(lp, y, y + 0.02, r + 0.008, GOLD_D, METAL, zc, n=6)
    # 자루 끼우개 (쇠 상자) + 꼭대기 가시
    lp.beam((0, 0.36, zc), (0, 0.58, zc), 0.070, 0.058, STEEL_D, mat=METAL)
    lp.prism((0, 0.58, zc), (0, 0.70, zc), 0.024, 0.0, n=4, col=STEEL_D, mat=METAL, cap1=False)
    band(lp, 0.335, 0.36, 0.04, GOLD, METAL, zc, n=8)
    # 초승달 날 (+X) — 가운데가 두껍다
    pts = [(0.030, 0.39), (0.12, 0.35), (0.25, 0.235), (0.305, 0.30), (0.33, 0.44), (0.31, 0.58), (0.26, 0.69),
           (0.13, 0.585), (0.030, 0.55)]
    blade(lp, pts, zc, 0.018, STEEL, METAL, edge_col=tone(STEEL, 1.06))
    # 날 가장자리의 밝은 띠는 칼날 쪽 바깥 테두리 판으로 (실루엣이 또렷하게)
    edge = [(0.30, 0.25), (0.33, 0.30), (0.355, 0.44), (0.335, 0.59), (0.28, 0.69), (0.26, 0.67), (0.31, 0.58),
            (0.33, 0.44), (0.305, 0.30)]
    flat_profile(lp, edge, zc - 0.004, zc + 0.004, '#E9EDF2', METAL)
    # 뒤 가시 (-X)
    spike = [(-0.034, 0.42), (-0.20, 0.47), (-0.034, 0.52)]
    blade(lp, spike, zc, 0.014, STEEL_D, METAL)
    return lp


def lathe_wedges(lp, profile, n, pick, smooth=False):
    """Y 축 둘레 회전체의 띠를 조각마다 다른 (색, 재질)로: pick(i) -> (col, mat). 방패 면의 팔등분 무늬에 쓴다."""
    rings = []
    for (r, y) in profile:
        rings.append([Vector((math.sin(2 * math.pi * i / n) * r, y, math.cos(2 * math.pi * i / n) * r)) for i in range(n)])
    for b in range(len(profile) - 1):
        A = rings[b]; B = rings[b + 1]
        for i in range(n):
            j = (i + 1) % n
            col, mat = pick(i)
            lp.face([A[i], A[j], B[j], B[i]], col, mat=mat, smooth=smooth)


def build_shield():
    lp = LowPoly(shade=0.10)
    n = 16
    wedge = lambda i: (TINTC, TINT) if (i // 2) % 2 == 0 else (IVORY, BASE)    # 팔등분: 팀 색 / 상아색
    # 축 = +Z: lathe(축 Y) 를 RX(90) 으로 눕힌다 -> 단면의 높이 y 가 +Z 가 된다
    with lp.at(RX(90)):
        lp.lathe([(0.365, 0.0), (0.372, 0.020), (0.362, 0.046)], n, col=GOLD, mat=METAL, phase=0.0)
        lp.lathe([(0.362, 0.046), (0.330, 0.050)], n, col=GOLD_D, mat=METAL)
        lathe_wedges(lp, [(0.330, 0.050), (0.235, 0.072)], n, wedge)
        lp.lathe([(0.235, 0.072), (0.215, 0.080), (0.195, 0.082)], n, col=BRONZE, mat=METAL)   # 가운데 띠 테
        lathe_wedges(lp, [(0.195, 0.082), (0.100, 0.096)], n, lambda i: wedge(i + 2))
        lp.lathe([(0.100, 0.096), (0.088, 0.112), (0.066, 0.150), (0.030, 0.170), (0.0, 0.174)], 12, col=GOLD, mat=METAL,
                 smooth=True)
        # 뒷면 (나무)
        lp.lathe([(0.365, 0.0), (0.0, 0.006)], n, col=WOOD_D)
    # 테의 징 8개
    for i in range(8):
        a = 2 * math.pi * (i + 0.5) / 8
        x = math.cos(a) * 0.283; y = math.sin(a) * 0.283
        z = 0.063
        lp.prism((x, y, z - 0.004), (x, y, z + 0.016), 0.016, 0.009, n=4, col=GOLD, mat=METAL)
    return lp


BUILDERS = {
    'sword': (build_sword, '칼집에 든 곧은 칼'),
    'spear': (build_spear, '언월도형 긴 날 창과 깃발 끈'),
    'bow': (build_bow, '활과 화살통'),
    'fan': (build_fan, '펼친 쥘부채'),
    'staff': (build_staff, '고리와 구슬이 달린 지팡이'),
    'brush': (build_brush, '큰 붓'),
    'axe': (build_axe, '초승달 날 큰 도끼'),
    'shield': (build_shield, '둥근 방패'),
}


# ----------------------------------------------------------------------------
# 메시 · 재질 · 내보내기 · 검사
# ----------------------------------------------------------------------------
def make_material(name, roughness, metallic):
    mat = bpy.data.materials.get(name)
    if mat is not None:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next((nd for nd in nt.nodes if nd.type == 'BSDF_PRINCIPLED'), None)
    if bsdf is None:
        bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    vc = nt.nodes.new('ShaderNodeVertexColor')
    vc.layer_name = hk.ATTR
    nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    mat.use_backface_culling = True
    return mat


def to_object(lp, name):
    """LowPoly -> 메시 하나 (재질 칸 BASE/METAL/TINT 를 쓰인 것만 0.. 으로 다시 매긴다)."""
    me = bpy.data.meshes.new(name)
    verts_b = [(x, -z, y) for (x, y, z) in lp.verts]      # game -> Blender (Z up)
    me.from_pydata(verts_b, [], [f[0] for f in lp.faces])
    me.update()
    attr = me.color_attributes.new(hk.ATTR, 'FLOAT_COLOR', 'CORNER')
    flat = []
    for f in lp.faces:
        for c in f[1]:
            flat.extend((c[0], c[1], c[2], 1.0))
    assert len(flat) == 4 * len(me.loops), (len(flat), len(me.loops))
    attr.data.foreach_set('color', flat)
    me.color_attributes.active_color = attr
    try:
        me.color_attributes.render_color_index = me.color_attributes.find(hk.ATTR)
    except Exception:
        pass
    me.polygons.foreach_set('use_smooth', [bool(f[3]) for f in lp.faces])
    used = sorted({f[2] for f in lp.faces})
    remap = {}
    for slot, mname, rough, metal in MATS:
        if slot in used:
            remap[slot] = len(me.materials)
            me.materials.append(make_material(mname, rough, metal))
    me.polygons.foreach_set('material_index', [remap[f[2]] for f in lp.faces])
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def check(path):
    """GLB 를 다시 읽어 계약을 검사한다 -> (info, problems)."""
    info = hk.inspect_glb(path)
    problems = []
    if info['tris'] > MAX_TRIS:
        problems.append('삼각형 %d > %d' % (info['tris'], MAX_TRIS))
    names = [p['material'] for p in info['prims']]
    for nm in names:
        if nm not in ('wpn_base', 'wpn_metal', 'wpn_tint'):
            problems.append('모르는 재질 %r' % nm)
    if 'wpn_tint' not in names:
        problems.append('wpn_tint(팀 색 자리) 없음')
    for nd in info['nodes']:
        if any(k in nd for k in ('translation', 'rotation', 'scale', 'matrix')):
            problems.append('노드 변환이 적용되지 않음 %r' % nd)
    if info['min'][2] < -0.0015:
        problems.append('몸 쪽(z<0)으로 튀어나옴: min z %.4f' % info['min'][2])
    darkest = 9.0
    for (_pos, col, _m) in hk.glb_colors(path):
        mx = max(hk.linear_to_srgb(c) for c in col)
        darkest = min(darkest, mx)
    info['darkest_srgb_max'] = round(darkest, 3)
    if darkest < MIN_SRGB_MAX:
        problems.append('너무 어두운 꼭짓점 색 (sRGB 최댓값 %.3f < %.2f)' % (darkest, MIN_SRGB_MAX))
    return info, problems


def build_one(kind, out_dir):
    fn, desc = BUILDERS[kind]
    lp = fn()
    # 계약: 몸에 닿는 면이 z = 0, 소품은 z >= 0 쪽에만 (가장 낮은 z 를 0 으로 민다)
    zmin = min(v[2] for v in lp.verts)
    lp.verts = [(x, y, z - zmin) for (x, y, z) in lp.verts]
    for m in list(bpy.data.materials):
        bpy.data.materials.remove(m)
    name = 'weapon_' + kind
    ob = to_object(lp, name)
    path = os.path.join(out_dir, name + '.glb')
    hk.export_glb(ob, path)
    me = ob.data
    bpy.data.objects.remove(ob, do_unlink=True)
    bpy.data.meshes.remove(me)
    info, problems = check(path)
    print('WEAPON %-14s tris %3d/%d  size %s  min %s  max %s  mats %s  darkest %.2f  %d B  %s  (%s)' % (
        name, info['tris'], MAX_TRIS, info['size'], info['min'], info['max'],
        [(p['material'], p['tris']) for p in info['prims']], info['darkest_srgb_max'], info['bytes'],
        ('PROBLEMS: ' + '; '.join(problems)) if problems else 'ok', desc))
    return problems


def main(argv):
    ap = argparse.ArgumentParser(prog='props_weapons.py', description='무기·상징 소품 8종을 굽는다 (assets/props/weapon_<kind>.glb).')
    ap.add_argument('kinds', nargs='*', help='굽을 종류 (기본: 전부). ' + ' '.join(BUILDERS))
    ap.add_argument('--out', default=OUT, help='출력 폴더 (기본 herokick/assets/props)')
    ap.add_argument('--list', action='store_true', help='종류만 적고 끝낸다')
    a = ap.parse_args(argv)
    if a.list:
        for k, (_, d) in BUILDERS.items():
            print(k, d)
        return 0
    bad = [k for k in a.kinds if k not in BUILDERS]
    if bad:
        print('모르는 종류:', bad, '- 쓸 수 있는 것:', ' '.join(BUILDERS))
        return 2
    os.makedirs(a.out, exist_ok=True)
    hk.reset_scene()
    problems = 0
    for k in (a.kinds or list(BUILDERS)):
        problems += len(build_one(k, a.out))
    print('DONE %d kinds, problems %d' % (len(a.kinds or BUILDERS), problems))
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
