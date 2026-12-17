#!/usr/bin/env python3
"""props_backdrops.py — SET "backdrops": 먼 배경 소품 (아트 리뷰에서 추가).

    /opt/hk-venv/bin/python herokick/tools/blender/props_backdrops.py              # 전부
    /opt/hk-venv/bin/python herokick/tools/blender/props_backdrops.py dirt_ridge   # 일부만

합성 미리보기(compose_theme.py)에서 흙·궁궐·모래사장·달 구장은 지평선이 텅 비어 "장소"로 읽히지 않았다.
빙판(ice_mountain)·화산(volcano_cone)·사막(desert_pyramid)·잔디(grass_hill)처럼 테마마다 먼 배경을 하나씩 둔다.

  dirt_ridge       단풍 든 겹겹의 산등성이 (옛 마을 뒤 산)
  palace_mountain  화강암 봉우리와 솔숲 (궁궐 뒤 산)
  beach_island     야자수 선 바위섬 (먼 바다)
  moon_ridge       분화구 테두리 산줄기 (달 지평선)

Blender 좌표로 만든다: +Z 위, 앞 = -Y (내보내면 glTF +Z 가 앞). 모두 앞(경기장 쪽)에서 보는 배경이다.
구장 뒤 z = -60 … -95 m 에 scale 1.4 … 2 로 놓는다 (안개 far 가 125 … 260 m 라 그보다 멀면 색이 묻힌다).
색인은 assets/props/index.backdrops.json 에 쓴다.
"""
import json
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import props_themes2_common as cm          # noqa: E402  (bpy 를 먼저 올린다)
from props_themes2_common import hp, Part, V, col   # noqa: E402
import hk_lowpoly as hk                    # noqa: E402
from mathutils import noise as mnoise      # noqa: E402

INDEX = os.path.join(cm.OUT, 'index.backdrops.json')
KEYS = ('id', 'file', 'tris', 'size', 'theme', 'desc', 'anchor', 'emissive')


# ───────────────────────────── 공통: 산 덩어리 ─────────────────────────────

def massif(cx, cy, H, rx, ry, n, seed, levels=(0.3, 0.62), pw=1.0, spur=0.25, tip=(0.0, 0.0), zjit=0.12):
    """산 하나: 능선(짝수)과 골(홀수)이 번갈아 내려오는 고리들을 쌓아 꼭짓점으로 모은다.
    pw < 1 이면 둥근 봉우리, > 1 이면 뾰족한 봉우리. (Part, 그 산의 난수기) 를 돌려준다."""
    r2 = random.Random(seed)
    ph = r2.uniform(0, 6.28)
    is_spur = [(i % 2 == 0) for i in range(n)]
    amp = [r2.uniform(0.6, 1.0) * spur if is_spur[i] else -r2.uniform(0.5, 0.9) * spur * 0.7 for i in range(n)]
    ang = [ph + 2 * math.pi * (i + r2.uniform(-0.2, 0.2)) / n for i in range(n)]
    rings = []
    for k, lv in enumerate((0.0,) + tuple(levels)):
        f = (1 - lv) ** pw
        rg = []
        for i in range(n):
            s_ = 1.0 + amp[i] * (0.5 if k == 0 else 1.0)
            zz = H * lv * (1.0 + (zjit if is_spur[i] else -zjit) + r2.uniform(-0.04, 0.04)) if k else 0.0
            rg.append(V(cx + math.cos(ang[i]) * rx * f * s_ + tip[0] * lv, cy + math.sin(ang[i]) * ry * f * s_ + tip[1] * lv, zz))
        rings.append(rg)
    rings.append([V(cx + tip[0], cy + tip[1], H)])
    return hp.loft(rings), r2


def _back_cull(m, limit=0.55):
    """경기장에서 절대 안 보이는 뒷면(+Y 를 보는 면)은 뺀다."""
    return m.drop(lambda i, c, nrm: nrm.y > limit)


def _step(lit, hi, mid, lo, a=0.34, b=-0.08):
    return hi if lit > a else (mid if lit > b else lo)


# ───────────────────────────── 흙 운동장: 단풍 산등성이 ─────────────────────────────

def dirt_ridge():
    """겹겹이 선 둥근 산등성이: 앞 줄은 단풍(빨강·주황·노랑)과 솔빛 조각보, 가운데 줄은 바위 봉우리,
    맨 뒤는 안개에 잠긴 보랏빛 실루엣 (폭 약 95 m, 높이 약 26 m)."""
    p = Part()
    sun = V(0.5, -0.5, 0.7).normalized()
    aut = [(col('#e2502c'), col('#b23a26'), col('#84304a')),      # 빨강: 밝음, 중간, 그늘
           (col('#f2942c'), col('#c56d24'), col('#8b4a40')),      # 주황
           (col('#f6c740'), col('#c99a30'), col('#8c6a3e')),      # 노랑
           (col('#86a840'), col('#62863c'), col('#46623f')),      # 연두
           (col('#3f7f4a'), col('#2f6646'), col('#264d44'))]      # 솔빛
    granite = (col('#dccfba'), col('#b3a596'), col('#857b8c'))
    mist = col('#ecd3ac')                                           # 구장 안개 빛
    far_c = (col('#b39cb5'), col('#9a88ab'), col('#84779f'))

    def forest(m, r2, H, sx, rocky=0.0, fade=0.0):
        def paint(i, c, nrm):
            lit = nrm.dot(sun)
            if rocky and c.z > H * rocky and nrm.z < 0.82:
                cc = _step(lit, *granite)
            else:
                h = mnoise.noise(V(c.x * 0.085 + sx, c.y * 0.11, c.z * 0.13))
                k = 0 if h > 0.3 else (1 if h > 0.08 else (2 if h > -0.12 else (3 if h > -0.34 else 4)))
                if r2.random() < 0.16:
                    k = r2.randrange(5)
                cc = _step(lit, *aut[k])
            t = max(0.0, 0.5 - c.z / 8.0) * 0.4 + fade                 # 발치는 안개에 잠긴다 (게임 안개가 더 얹히므로 옅게)
            return hp.vary(hp.mix(cc, mist, min(0.8, t)), r2, 0.04, 0.006)
        m.paint_fn(paint).bake_strength(0.4)
        return m

    # 맨 뒤: 안개 낀 실루엣
    for (cx, cy, H, rx, ry, seed, tip) in ((-33.0, 13.0, 15.0, 15.0, 6.0, 31, 1.5), (-6.0, 14.0, 26.0, 20.0, 7.0, 32, -2.0),
                                            (19.0, 13.0, 20.0, 16.0, 6.0, 33, 1.0), (39.0, 12.0, 13.0, 12.0, 6.0, 34, -1.0)):
        m, r2 = massif(cx, cy, H, rx, ry, 8, seed, levels=(0.34, 0.7), pw=1.0, spur=0.2, tip=(tip, 0.0))
        m.paint_fn(lambda i, c, nrm, r2=r2, H=H: hp.vary(hp.mix(_step(nrm.dot(sun), *far_c), mist, max(0.0, 0.5 - c.z / H) * 0.7), r2, 0.025, 0.003))
        p.add(_back_cull(m.bake_strength(0.25)))
    # 가운데: 바위 봉우리가 드러난 큰 산
    for (cx, cy, H, rx, ry, seed, tip, rocky) in ((-17.0, 6.0, 17.5, 16.0, 7.5, 21, 2.0, 0.72), (7.0, 7.0, 21.5, 18.0, 8.0, 22, -1.5, 0.66),
                                                   (28.0, 6.0, 15.0, 14.0, 7.0, 23, 0.5, 0.78)):
        m, r2 = massif(cx, cy, H, rx, ry, 10, seed, levels=(0.26, 0.54, 0.8), pw=0.92, spur=0.24, tip=(tip, -0.5))
        p.add(_back_cull(forest(m, r2, H, seed * 1.7, rocky=rocky, fade=0.07)))
    # 앞: 단풍이 가장 고운 낮은 등성이
    for (cx, cy, H, rx, ry, seed) in ((-28.0, -1.0, 8.5, 13.0, 5.5, 11), (-8.0, -2.5, 11.0, 14.0, 6.0, 12), (13.0, -2.0, 9.5, 13.0, 5.5, 13),
                                      (32.0, -0.5, 7.0, 10.5, 5.0, 14), (-44.0, 2.0, 6.5, 8.0, 5.0, 15), (44.0, 2.0, 6.0, 7.0, 4.5, 16)):
        m, r2 = massif(cx, cy, H, rx, ry, 10, seed, levels=(0.34, 0.72), pw=0.8, spur=0.2)
        p.add(_back_cull(forest(m, r2, H, seed * 2.3)))
    return p.ground()


# ───────────────────────────── 궁궐: 화강암 봉우리와 솔숲 ─────────────────────────────

def palace_mountain():
    """궁궐 뒤에 솟은 세모꼴 화강암 봉우리(북악산 느낌): 위쪽은 밝은 바위, 아래는 짙은 솔숲,
    양옆으로 낮은 어깨 능선, 맨 뒤는 푸른 안개 속 먼 산 (폭 약 100 m, 높이 약 32 m)."""
    p = Part()
    sun = V(-0.6, -0.45, 0.66).normalized()
    pine = (col('#5aa862'), col('#3b8251'), col('#255c4b'))
    pine2 = (col('#7fbb5c'), col('#55964e'), col('#356b49'))
    granite = (col('#efe3cd'), col('#c9b9a6'), col('#958aa0'))
    mist = col('#f1cfa8')
    far_c = (col('#a7b6d8'), col('#8fa0cb'), col('#7b8cbd'))

    def paint_mtn(m, r2, H, rock_from, fade=0.0):
        def paint(i, c, nrm):
            lit = nrm.dot(sun)
            edge = H * rock_from + mnoise.noise(V(c.x * 0.12, c.y * 0.2, 1.3)) * H * 0.09
            if c.z > edge and nrm.z < 0.86:
                cc = _step(lit, *granite)
                if r2.random() < 0.13 and c.z < H * 0.8:
                    cc = _step(lit, *pine)                               # 바위 틈의 소나무
            else:
                cc = _step(lit, *(pine2 if r2.random() < 0.3 else pine))
            t = max(0.0, 0.5 - c.z / 9.0) * 0.36 + fade
            return hp.vary(hp.mix(cc, mist, min(0.8, t)), r2, 0.04, 0.006)
        m.paint_fn(paint).bake_strength(0.4)
        return m

    for (cx, cy, H, rx, ry, seed, tip) in ((-40.0, 13.0, 21.0, 18.0, 7.0, 41, 2.0), (37.0, 14.0, 24.0, 20.0, 7.0, 42, -2.5), (4.0, 15.0, 17.0, 16.0, 6.0, 43, 0.0)):
        m, r2 = massif(cx, cy, H, rx, ry, 8, seed, levels=(0.34, 0.7), pw=1.05, spur=0.2, tip=(tip, 0.0))
        m.paint_fn(lambda i, c, nrm, r2=r2, H=H: hp.vary(hp.mix(_step(nrm.dot(sun), *far_c), mist, max(0.0, 0.45 - c.z / H) * 0.6), r2, 0.025, 0.003))
        p.add(_back_cull(m.bake_strength(0.25)))
    # 주봉
    m, r2 = massif(0.0, 5.0, 32.0, 23.0, 10.0, 12, 5, levels=(0.2, 0.44, 0.68, 0.87), pw=1.12, spur=0.28, tip=(1.5, -1.0), zjit=0.1)
    p.add(_back_cull(paint_mtn(m, r2, 32.0, 0.42, fade=0.06)))
    # 어깨 능선
    for (cx, cy, H, rx, ry, seed, tip, rf) in ((-25.0, 4.0, 18.0, 16.0, 8.0, 6, 3.0, 0.66), (23.0, 4.5, 15.0, 15.0, 7.5, 7, -3.0, 0.72)):
        m, r2 = massif(cx, cy, H, rx, ry, 10, seed, levels=(0.28, 0.6, 0.84), pw=1.0, spur=0.24, tip=(tip, -0.5))
        p.add(_back_cull(paint_mtn(m, r2, H, rf, fade=0.06)))
    # 앞의 낮은 솔숲 언덕
    for (cx, cy, H, rx, ry, seed) in ((-11.0, -3.5, 8.0, 13.0, 5.5, 8), (13.0, -4.0, 7.0, 12.5, 5.0, 9), (-36.0, -1.0, 9.0, 12.0, 5.5, 10),
                                      (37.0, -1.0, 8.0, 11.5, 5.5, 11), (-49.0, 3.0, 6.0, 7.5, 5.0, 12), (49.0, 3.0, 6.0, 7.5, 5.0, 13)):
        m, r2 = massif(cx, cy, H, rx, ry, 10, seed, levels=(0.36, 0.74), pw=0.8, spur=0.18)
        p.add(_back_cull(paint_mtn(m, r2, H, 9.0)))
    return p.ground()


# ───────────────────────────── 모래사장: 야자수 선 바위섬 ─────────────────────────────

def _mini_palm(rng, x, y, z, H, lean, yaw, L=3.0):
    """멀리서 실루엣만 읽히면 되는 가벼운 야자수 (약 60 삼각형)."""
    q = Part()
    d = V(math.cos(yaw), math.sin(yaw), 0)
    top = V(x, y, z) + d * lean + V(0, 0, H)
    path = [V(x, y, z - 0.3), V(x, y, z) + d * lean * 0.2 + V(0, 0, H * 0.4), V(x, y, z) + d * lean * 0.62 + V(0, 0, H * 0.78), top]
    trunk = hp.tube(path, [0.3, 0.23, 0.18, 0.14], n=4, cap_end=False)
    trunk.tones(cm.pal('#7a5636', '#96704a', '#b38a5c'), rng, 0.5)
    q.add(trunk)
    fr_c = cm.pal('#1f7a3e', '#2f9a48', '#57b950', '#8fd45c')
    nf = 6
    for k in range(nf):
        a = 2 * math.pi * (k + rng.uniform(-0.2, 0.2)) / nf
        o = V(math.cos(a), math.sin(a), 0)
        s = V(-o.y, o.x, 0)
        w = L * 0.2
        mid = top + o * L * 0.5 + V(0, 0, L * 0.24)
        tipp = top + o * L + V(0, 0, -L * rng.uniform(0.22, 0.42))
        f = Part()
        f.add(hp.quad(top - s * w * 0.4, top + s * w * 0.4, mid + s * w, mid - s * w))
        f.add(hp.tri(mid - s * w, mid + s * w, tipp))
        f.orient((0, 0, 1))
        f.paint(fr_c[1 + (k % 3)])
        f.c[1] = fr_c[min(3, 2 + (k % 2))]
        q.add(hp.double_sided(f, 0.02, under=0.62))
    q.add(cm.octa(0.34, 0.3).move(top.x, top.y, top.z - 0.1).paint(col('#6b4a2c')))
    return q


def beach_island():
    """먼 바다에 뜬 바위섬 둘: 흰 모래 띠, 한쪽은 깎아지른 갯바위 벼랑, 위는 짙은 숲과 야자수 (폭 약 44 m, 높이 약 13 m)."""
    rng = random.Random(55)
    p = Part()
    sun = V(0.45, -0.55, 0.7).normalized()
    jungle = (col('#6cc45c'), col('#3fa652'), col('#277a4d'))
    cliff = (col('#d8c3a3'), col('#b09a86'), col('#7d6f7a'))
    sand = (col('#fbe9bb'), col('#efd79e'), col('#d9bc82'))
    wet = col('#8f8f8c')

    def isle(cx, cy, H, rx, ry, n, seed, levels, cliff_side):
        m, r2 = massif(cx, cy, H, rx, ry, n, seed, levels=levels, pw=0.62, spur=0.16, zjit=0.08)

        def paint(i, c, nrm):
            lit = nrm.dot(sun)
            if c.z < H * levels[0] * 0.62:
                return hp.vary(_step(lit, *sand), r2, 0.03, 0.004)
            steep = nrm.z < 0.5
            if steep and (nrm.x * cliff_side > 0.15 or c.z < H * 0.42):
                cc = _step(lit, *cliff)
                if c.z < H * 0.2:
                    cc = hp.mix(cc, wet, 0.4)
                return hp.vary(cc, r2, 0.05, 0.006)
            return hp.vary(_step(lit, *jungle), r2, 0.05, 0.006)
        m.paint_fn(paint).bake_strength(0.45)
        return m

    p.add(isle(-5.0, 0.0, 9.0, 15.0, 7.0, 12, 1, (0.1, 0.42, 0.78), -1))
    p.add(isle(15.5, 1.0, 4.6, 6.5, 4.2, 8, 2, (0.16, 0.6), 1))
    # 숲 덩이
    for (x, y, z, r) in ((-9.5, -1.0, 6.6, 2.6), (-3.0, -1.6, 7.6, 2.9), (1.5, 0.4, 6.2, 2.3), (-13.0, 0.5, 4.3, 2.1), (-6.0, 1.5, 8.2, 2.4), (15.0, 0.6, 3.6, 1.6)):
        p.add(cm.foliage(rng, (x, y, z), (r * 1.3, r, r * 0.8), 9, cm.pal('#1f6f47', '#2f8f4c', '#4cae52', '#7fcc5a'), flat=-0.4))
    # 야자수
    for (x, y, z, H, lean, yaw, L) in ((-11.5, -3.2, 3.4, 5.6, 1.6, 3.5, 3.0), (-0.5, -3.6, 5.0, 6.2, 1.5, -0.4, 3.2), (4.8, -2.0, 3.0, 5.0, 1.8, 0.3, 2.8),
                                        (16.5, -0.6, 3.2, 4.4, 1.2, 0.5, 2.5)):
        p.add(_mini_palm(rng, x, y, z, H, lean, yaw, L))
    # 물 위로 솟은 갯바위
    for (x, y, rx_, rz_) in ((-21.0, -1.5, 1.9, 2.4), (9.5, -4.0, 1.5, 1.5), (23.5, -0.5, 1.3, 1.9), (-17.5, -4.5, 1.1, 1.0)):
        p.add(cm.rock(rng, (x, y, 0), (rx_, rx_ * 0.8, rz_), 9, [cliff[2], cliff[1], cliff[1], cliff[0]]))
    return p.ground()


# ───────────────────────────── 달: 분화구 테두리 산줄기 ─────────────────────────────

def moon_ridge():
    """달 지평선의 둥근 산줄기(분화구 테두리): 공기가 없어 해 받는 면은 희고 그늘은 남빛으로 뚝 떨어진다.
    흩어진 얕은 분화구 자국 (폭 약 100 m, 높이 약 16 m)."""
    p = Part()
    sun = V(-0.7, -0.5, 0.5).normalized()
    hi, mid, lo, deep = col('#ebe9e2'), col('#b3b5c2'), col('#5a5e78'), col('#34384f')
    dust = col('#6a6d7b')

    def paint_m(m, r2, H, far=0.0):
        def paint(i, c, nrm):
            lit = nrm.dot(sun)
            cc = hi if lit > 0.5 else (mid if lit > 0.2 else (lo if lit > -0.2 else deep))
            if nrm.z > 0.9 and lit > 0.2:
                cc = hp.mix(cc, mid, 0.5)
            t = max(0.0, 0.3 - c.z / 6.0)                 # 발치는 구장 둘레 흙빛으로 이어진다
            cc = hp.mix(cc, dust, t)
            if far:
                cc = hp.mix(cc, col('#454a66'), far)
            return hp.vary(cc, r2, 0.035, 0.003)
        m.paint_fn(paint).bake_strength(0.3)
        return m

    for (cx, cy, H, rx, ry, seed, tip) in ((-40.0, 9.0, 11.0, 15.0, 7.0, 71, 2.0), (-13.0, 10.0, 15.0, 19.0, 8.0, 72, -1.0),
                                            (15.0, 11.0, 16.5, 20.0, 8.0, 73, 2.0), (41.0, 9.0, 12.0, 15.0, 7.0, 74, -2.0)):
        m, r2 = massif(cx, cy, H, rx, ry, 10, seed, levels=(0.3, 0.62, 0.86), pw=0.78, spur=0.2, tip=(tip, 0.0), zjit=0.08)
        p.add(_back_cull(paint_m(m, r2, H, far=0.22)))
    for (cx, cy, H, rx, ry, seed) in ((-28.0, 0.0, 7.0, 15.0, 6.0, 61), (-2.0, -1.5, 9.0, 16.0, 6.5, 62), (25.0, 0.0, 7.5, 15.0, 6.0, 63),
                                      (47.0, 3.0, 5.0, 8.0, 5.0, 64), (-48.0, 3.0, 5.5, 8.0, 5.0, 65)):
        m, r2 = massif(cx, cy, H, rx, ry, 10, seed, levels=(0.36, 0.74), pw=0.7, spur=0.16, zjit=0.07)
        p.add(_back_cull(paint_m(m, r2, H)))
    # 앞자락의 바위와 얕은 분화구 테
    rng = random.Random(9)
    for (x, y, r) in ((-14.0, -7.5, 1.6), (12.5, -8.0, 1.3), (33.0, -5.5, 1.5), (-37.0, -5.0, 1.2)):
        p.add(cm.rock(rng, (x, y, 0), (r * 1.2, r, r * 0.8), 9, [lo, mid, mid, hi]))
    for (x, y, r) in ((3.0, -9.0, 3.4), (-25.0, -7.5, 2.4)):
        rim_o = hp.ring(9, r, 0.0, phase=0.3, sy=0.7, cx=x, cy=y)
        rim_c = hp.ring(9, r * 0.78, r * 0.16, phase=0.3, sy=0.7, cx=x, cy=y)
        rim_i = hp.ring(9, r * 0.58, r * 0.03, phase=0.3, sy=0.7, cx=x, cy=y)
        ro = hp.loft([rim_o, rim_c]).orient(lambda c, x=x, y=y: V(c.x - x, c.y - y, 2.0))
        ri = hp.loft([rim_c, rim_i, [V(x, y, r * 0.02)]]).orient((0, 0, 1))
        ro.paint_fn(lambda i, c, nrm: hi if nrm.dot(sun) > 0.3 else mid)
        ri.paint_fn(lambda i, c, nrm: mid if nrm.dot(sun) > 0.45 else lo)
        p.add(ro.bake_strength(0.3), ri.bake_strength(0.3))
    return p.ground()


PROPS = [
    dict(id='dirt_ridge', theme='dirt', fn=dirt_ridge, budget=700,
         desc='먼 배경: 단풍 든 겹겹의 산등성이 — 앞은 빨강·주황·노랑 단풍과 솔빛 조각보, 가운데는 바위 봉우리, 뒤는 보랏빛 안개 실루엣. '
              '앞(+Z)에서만 본다(뒷면 없음). 구장 뒤 z -65…-90 m 에 scale 1.4…1.8 (폭 약 97 m, 높이 약 26 m)'),
    dict(id='palace_mountain', theme='palace', fn=palace_mountain, budget=700,
         desc='먼 배경: 궁궐 뒤 세모꼴 화강암 봉우리와 솔숲, 양옆 어깨 능선, 뒤는 푸른 안개 속 먼 산. '
              '앞(+Z)에서만 본다(뒷면 없음). 정전 뒤 z -75…-95 m 에 scale 1.3…1.7 (폭 약 105 m, 높이 약 32 m)'),
    dict(id='beach_island', theme='beach', fn=beach_island, budget=700,
         desc='먼 바다의 바위섬 둘: 흰 모래 띠, 갯바위 벼랑, 짙은 숲과 야자수 넷, 물 위 갯바위. '
              '바다(구장 뒤 z -50…-80 m)에 y 0 으로 놓는다 (폭 약 46 m, 높이 약 13 m)'),
    dict(id='moon_ridge', theme='moon', fn=moon_ridge, budget=700,
         desc='먼 배경: 달 지평선의 둥근 산줄기(분화구 테두리) — 해 받는 면은 희고 그늘은 남빛, 앞자락에 바위와 얕은 분화구. '
              '앞(+Z)에서만 본다(뒷면 없음). 구장 뒤 z -60…-90 m 에 scale 1.3…1.8 (폭 약 104 m, 높이 약 16 m)'),
]


def main():
    only = [a for a in sys.argv[1:] if not a.startswith('-')]
    unknown = set(only) - {pr['id'] for pr in PROPS}
    if unknown:
        raise SystemExit('unknown prop ids: %s' % sorted(unknown))
    entries, bad = [], []
    hk.reset_scene()
    for pr in PROPS:
        path = os.path.join(cm.OUT, pr['id'] + '.glb')
        if only and pr['id'] not in only and os.path.exists(path):
            info = hk.inspect_glb(path)
            info['problems'] = []
        else:
            info = hp.save_prop(pr['id'], pr['fn'](), cm.OUT, budget=pr['budget'], ground_ao=pr.get('ao'), emit_color=pr.get('emit_color'))
        if info.get('problems'):
            bad.append((pr['id'], info['problems']))
        e = dict(id=pr['id'], file=pr['id'] + '.glb', tris=info['tris'], size=[round(x, 2) for x in info['size']], theme=pr['theme'],
                 desc=pr['desc'], anchor=pr.get('anchor', 'ground-centre'), emissive=bool(info['emissive']))
        entries.append({k: e[k] for k in KEYS})
    with open(INDEX, 'w', encoding='utf-8') as f:
        json.dump({'set': 'backdrops', 'props': entries}, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print('INDEX %s  %d props  %d tris total' % (INDEX, len(entries), sum(e['tris'] for e in entries)))
    for b in bad:
        print('PROBLEM', b)
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
