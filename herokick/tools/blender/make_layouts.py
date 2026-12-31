#!/usr/bin/env python3
"""make_layouts.py — 테마별 소품 배치안을 assets/props/layouts.json 으로 쓴다 (bpy 필요 없음).

    python3 herokick/tools/blender/make_layouts.py            # layouts.json 을 다시 쓴다
    python3 herokick/tools/blender/make_layouts.py --check    # 규칙 검사만 (쓰지 않는다)

layouts.json 은 게임의 경기장 모듈(src/gfx/stage/props.js)이 그대로 읽는 자료다.

    {
      "_meta": { ... 좌표·단위·필드 설명 ... },
      "grass": [ { "prop": "goal", "position": [-22, 0, 0], "rotationY": 1.5708, "scale": 1, "group": "kit" }, ... ],
      "dirt":  [ ... ], ...
    }

좌표는 게임 좌표다: +Y 위, 원점 = 센터 서클, 길이 X ±22, 폭 Z ±14, 카메라는 +Z 쪽에서 -Z 를 본다.
rotationY 는 라디안이고 three.js 의 object.rotation.y 에 그대로 넣는다(0 이면 소품의 앞이 +Z, +π/2 면 +X).
scale 은 늘 숫자 하나(고른 배율)다.

group (읽는 쪽이 걸러 쓸 수 있게 붙인 꼬리표)
    kit      골대·펜스·코너 깃발 — 모든 테마에 똑같이 있다 (구장 경계에 붙는다)
    stadium  관중석·조명탑·전광판·벤치 — 관중이 있는 테마에만 있다
    theme    테마 소품 (구장 밖: |x| > 25 또는 |z| > 16)
    backdrop 멀리 놓는 배경 (산·화산·피라미드·모래 언덕…) — 안개 속에 있어도 되는 것
    sky      하늘에 거는 것 (달 구장의 지구) — 원점이 소품 중심
    hazard   구장 안 바닥 표시·해저드 붙박이 (화산 분출구, 궁궐 석등). 자리는 src/data/pitches.js 의 해저드
             값과 같다. 해저드 모듈이 직접 그린다면 이 묶음은 건너뛴다(두 번 놓지 말 것).

배치 원칙 (검수하면서 정한 것)
    * 먼 쪽(-Z)이 무대 배경이다. 큰 것·높은 것은 전부 먼 쪽과 양 끝(|x| > 25)에 둔다.
    * 가까운 쪽(+Z, z > 16)은 카메라 앞이라 키 2.6 m 이하만 둔다(덤불·파라솔·항아리·낮은 바위).
    * 골대 뒤 3 m 안에는 아무것도 두지 않는다(그물이 출렁일 자리).
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'assets', 'props'))
PATH = os.path.join(OUT, 'layouts.json')

PI = math.pi
H = PI / 2

THEMES = ('grass', 'dirt', 'beach', 'moon', 'ice', 'volcano', 'palace', 'desert')


def it(prop, x, z, rot=0.0, s=1.0, y=0.0, group='theme'):
    return {'prop': prop, 'position': [round(x, 3), round(y, 3), round(z, 3)], 'rotationY': round(rot, 4),
            'scale': round(s, 4), 'group': group}


def face(x, z, tx=0.0, tz=0.0):
    """rotationY that turns a prop standing at (x, z) so its front (+Z) looks at (tx, tz)."""
    return math.atan2(tx - x, tz - z)


def kit():
    """골대 2 + 펜스 둘레(골문은 비운다) + 코너 깃발 4. 모든 테마 공통."""
    out = [it('goal', -22, 0, H, group='kit'), it('goal', 22, 0, -H, group='kit')]
    for i in range(11):                                   # 터치라인: 4 m × 11 = 44 m
        x = -20 + 4 * i
        out.append(it('fence', x, -14.45, 0.0, group='kit'))      # 먼 쪽: 광고판이 +Z(구장)를 본다
        out.append(it('fence', x, 14.45, PI, group='kit'))        # 가까운 쪽: 뒷면이 카메라를 본다
    s = 0.955                                             # 골라인: 골대 옆 3.0 … 14.46 m 를 3 토막으로
    for k in range(3):
        z = 3.0 + 4 * s * (k + 0.5)
        for sz in (-1, 1):
            out.append(it('fence', -22.3, sz * z, H, s, group='kit'))
            out.append(it('fence', 22.3, sz * z, -H, s, group='kit'))
    for sx in (-1, 1):
        for sz in (-1, 1):
            out.append(it('cornerflag', sx * 21.9, sz * 13.9, 0.0 if sx < 0 else PI, group='kit'))
    return out


def stadium_far(xs=(-12, 0, 12), z=-21.5, dugouts=True):
    out = [it('stand', x, z, 0.0, group='stadium') for x in xs]
    if dugouts:
        out += [it('dugout', -8.5, -17.1, 0.0, group='stadium'), it('dugout', 8.5, -17.1, 0.0, group='stadium')]
    return out


# ───────────────────────────────────────────── 1. 잔디 — 한빛 경기장 (정통 스타디움)
def grass():
    L = kit() + stadium_far()
    L += [it('floodlight', sx * 27.5, sz, face(sx * 27.5, sz, sx * 6, 0), group='stadium')
          for sx in (-1, 1) for sz in (-20.5, 18.5)]
    L += [it('scoreboard', 31.5, -26.0, face(31.5, -26.0, 4, 6), 1.15, group='stadium')]
    L += [it('grass_gate', -32.0, -25.5, face(-32.0, -25.5, -6, 4))]
    L += [it('grass_flagpole_row', -27.6, 0, H), it('grass_flagpole_row', 27.6, 0, -H)]
    trees = [  # (prop, x, z, rot, scale)
        ('grass_tree_a', -21.5, -30.5, 0.3, 1.1), ('grass_tree_b', -15.0, -31.5, 1.1, 1.0), ('grass_tree_a', -6.0, -32.0, 2.0, 1.2),
        ('grass_tree_b', 2.0, -31.0, 0.4, 0.9), ('grass_tree_a', 9.5, -32.5, 4.0, 1.15), ('grass_tree_b', 17.0, -30.5, 2.2, 1.05),
        ('grass_tree_a', 23.0, -32.0, 5.2, 1.0), ('grass_tree_b', -27.0, -33.0, 0.0, 1.2), ('grass_tree_a', 39.5, -22.0, 1.4, 1.2),
        ('grass_tree_b', -40.0, -20.0, 0.7, 1.1), ('grass_tree_a', -34.5, -8.5, 3.1, 1.05), ('grass_tree_b', -37.0, 1.0, 1.9, 1.0),
        ('grass_tree_a', -34.0, 9.5, 0.9, 0.95), ('grass_tree_b', 34.0, -9.5, 2.9, 1.1), ('grass_tree_a', 36.5, 0.5, 4.4, 1.1),
        ('grass_tree_b', 34.0, 10.0, 0.2, 0.95), ('grass_tree_a', -41.0, -9.0, 2.2, 1.25), ('grass_tree_a', 42.0, -9.0, 0.6, 1.2),
    ]
    L += [it(p, x, z, r, s) for (p, x, z, r, s) in trees]
    bushes = [(-29.0, -13.0, 0.4, 1.0), (29.5, -12.5, 2.4, 1.1), (-29.5, 12.5, 1.3, 0.9), (29.0, 13.5, 3.6, 1.0),
              (-19.0, 17.6, 0.2, 0.8), (-9.0, 18.2, 2.8, 0.9), (2.0, 17.8, 1.0, 0.75), (12.0, 18.4, 4.1, 0.9), (21.0, 17.7, 5.0, 0.8),
              (-25.0, -17.0, 3.0, 0.8), (24.5, -17.2, 1.7, 0.8)]
    L += [it('grass_bush', x, z, r, s) for (x, z, r, s) in bushes]
    L += [it('grass_hill', -42, -64, 0.08, 1.25, group='backdrop'), it('grass_hill', 20, -72, PI - 0.06, 1.6, group='backdrop'),
          it('grass_hill', 78, -55, 0.25, 1.1, group='backdrop'), it('grass_hill', -86, -40, -0.3, 1.0, group='backdrop')]
    return L


# ───────────────────────────────────────────── 2. 흙 — 장터 흙마당 (민속 마을)
def dirt():
    L = kit()
    L += [it('dirt_giwa_gate', 0, -21.2, 0.0)]
    L += [it('dirt_wall', sx * (4.575 + 3.0 + 6.0 * k), -21.4, 0.0) for sx in (-1, 1) for k in range(4)]
    L += [it('dirt_choga', -15.0, -29.5, 0.12), it('dirt_choga', 14.0, -30.0, -0.18, 1.05), it('dirt_choga', -33.5, -19.0, 0.75, 0.95),
          it('dirt_choga', 34.0, -21.0, -0.8)]
    L += [it('dirt_jangseung', -7.2, -17.4, 0.12), it('dirt_jangseung', 7.2, -17.4, -0.12),
          it('dirt_jangseung', -26.3, 12.5, face(-26.3, 12.5, 0, 0)), it('dirt_jangseung', 26.3, -12.5, face(26.3, -12.5, 0, 0))]
    L += [it('dirt_lantern_post', x, -16.5, 0.0) for x in (-19.5, -13.0, 13.0, 19.5)]
    L += [it('dirt_lantern_post', sx * 26.0, sz * 6.5, H) for sx in (-1, 1) for sz in (-1, 1)]
    L += [it('dirt_onggi', -18.0, -19.0, 0.2), it('dirt_onggi', 21.5, -19.2, -0.3, 1.1), it('dirt_onggi', -28.5, -11.0, 1.2),
          it('dirt_onggi', 28.0, 11.5, -1.9, 0.9), it('dirt_onggi', -12.0, 18.0, 2.9, 0.85), it('dirt_onggi', 15.0, 18.3, 3.4, 0.9)]
    trees = [(-24.5, -28.0, 0.4, 1.15), (25.0, -27.5, 2.1, 1.2), (-4.5, -30.5, 1.3, 1.0), (4.0, -33.0, 4.0, 1.25), (-34.0, -6.0, 0.8, 1.1),
             (-36.5, 6.0, 2.6, 1.0), (34.5, 5.0, 5.0, 1.1), (36.0, -8.0, 3.3, 1.2), (-42.0, -28.0, 1.0, 1.3), (43.0, -30.0, 0.2, 1.3)]
    L += [it('dirt_tree_autumn', x, z, r, s) for (x, z, r, s) in trees]
    L += [it('stand', -31.5, 0, H, group='stadium'), it('stand', 31.5, 0, -H, group='stadium')]
    return L


# ───────────────────────────────────────────── 3. 모래사장 — 해돋이 모래사장 (먼 쪽이 바다)
def beach():
    L = kit()
    L += [it('beach_lighthouse', 31.0, -37.0, 0.5, 1.25), it('beach_rock', 24.0, -33.0, 1.0, 1.5), it('beach_rock', 37.5, -32.5, 2.6, 1.2)]
    L += [it('beach_rock', -16.0, -22.5, 0.3, 1.2), it('beach_rock', 9.0, -20.5, 2.2, 0.8), it('beach_rock', -31.0, -24.0, 4.0, 1.6),
          it('beach_rock', -2.0, -30.0, 5.1, 1.0)]
    L += [it('beach_boat', -27.5, -11.5, 0.65), it('beach_boat', 3.5, -18.2, 0.08, 0.9)]
    L += [it('beach_hut', 28.0, -11.0, face(28.0, -11.0, 6, -2))]
    palms = [('beach_palm_a', -27.0, 9.5, 2.6, 1.0), ('beach_palm_b', -30.5, 3.0, 0.4, 1.1), ('beach_palm_a', -33.5, -4.0, 1.2, 1.15),
             ('beach_palm_b', -27.5, -17.5, 4.0, 1.0), ('beach_palm_a', 27.0, 9.0, 0.3, 1.05), ('beach_palm_b', 31.0, 2.0, 2.7, 1.1),
             ('beach_palm_a', 33.5, -4.5, 5.0, 1.1), ('beach_palm_a', -38.0, 6.0, 3.8, 1.25), ('beach_palm_b', 37.5, 8.0, 1.6, 1.2),
             ('beach_palm_a', 39.0, -13.0, 4.3, 1.2)]
    L += [it(p, x, z, r, s) for (p, x, z, r, s) in palms]
    L += [it('beach_parasol', x, z, r, s) for (x, z, r, s) in
          ((-17.0, 18.4, 0.3, 1.0), (-6.0, 19.0, 2.0, 0.95), (6.5, 18.2, 4.1, 1.0), (17.5, 19.2, 5.3, 0.95), (-27.0, 15.5, 1.1, 1.0),
           (27.5, 15.0, 3.2, 1.0))]
    L += [it('stand', -31.5, -1.0, H, group='stadium'), it('stand', 31.5, -1.0, -H, group='stadium')]
    return L


# ───────────────────────────────────────────── 4. 달 — 고요의 달 기지
def moon():
    L = kit()
    L += [it('moon_lander', -13.0, -24.5, 0.35), it('moon_dome', 13.5, -25.0, -0.15), it('moon_antenna', 28.0, -18.5, face(28.0, -18.5, 0, 0)),
          it('moon_antenna', -29.5, -13.0, face(-29.5, -13.0, -8, 10), 0.85)]
    rocks = [('moon_rock_a', -26.5, -20.5, 0.4, 1.0), ('moon_rock_b', 0.5, -19.0, 1.4, 0.8), ('moon_rock_b', 24.0, -27.0, 3.0, 1.3),
             ('moon_rock_a', 31.5, 6.5, 2.2, 1.1), ('moon_rock_b', -31.0, 8.5, 5.0, 1.0), ('moon_rock_a', -33.0, -3.0, 4.1, 0.8),
             ('moon_rock_b', 33.5, -6.0, 0.9, 0.9), ('moon_rock_a', 26.5, 17.8, 1.0, 0.55), ('moon_rock_a', -22.0, 18.2, 3.5, 0.5),
             ('moon_rock_b', -3.0, -33.0, 2.0, 1.5), ('moon_rock_a', 5.0, 18.6, 5.6, 0.45)]
    L += [it(p, x, z, r, s) for (p, x, z, r, s) in rocks]
    L += [it('moon_crater', x, z, r, s) for (x, z, r, s) in
          ((-38.0, -18.0, 0.0, 1.3), (38.5, -15.0, 1.0, 1.1), (1.0, -40.0, 2.0, 1.8), (-24.0, -38.0, 3.0, 1.2), (30.0, -42.0, 4.0, 1.4),
           (-12.0, 20.5, 0.5, 0.55), (15.0, 21.0, 2.5, 0.6), (-40.0, 10.0, 1.8, 1.0), (41.0, 12.0, 5.0, 0.9))]
    L += [it('moon_rock_a', -55, -78, 0.6, 7.0, group='backdrop'), it('moon_rock_b', 48, -86, 2.4, 6.0, group='backdrop'),
          it('moon_rock_a', 0, -98, 3.6, 8.0, group='backdrop'), it('moon_rock_a', 92, -60, 1.9, 6.0, group='backdrop'),
          it('moon_rock_b', -100, -50, 5.0, 5.0, group='backdrop')]
    L += [it('moon_earth', 38.0, -118.0, 0.6, 3.0, y=46.0, group='sky')]
    return L


# ───────────────────────────────────────────── 5. 빙판 — 얼음 호수
def ice():
    L = kit() + stadium_far(xs=(-6, 6), dugouts=False)
    L += [it('ice_mountain', -34, -78, 0.05, 1.35, group='backdrop'), it('ice_mountain', 42, -88, PI + 0.1, 1.7, group='backdrop'),
          it('ice_mountain', -110, -50, 0.5, 1.2, group='backdrop'), it('ice_mountain', 115, -45, -0.5, 1.2, group='backdrop')]
    L += [it('ice_igloo', -23.5, -21.0, 0.45), it('ice_igloo', 30.5, 9.5, face(30.5, 9.5, 0, 0), 0.9),
          it('ice_snowman', 20.5, -18.3, -0.35), it('ice_snowman', -27.0, 11.5, face(-27.0, 11.5, 0, 6), 0.85)]
    L += [it('ice_spikes', x, z, r, s) for (x, z, r, s) in
          ((27.5, -20.5, 0.4, 1.2), (-29.0, -9.0, 2.0, 1.1), (29.0, -4.5, 4.2, 1.0), (-33.0, -24.0, 1.1, 1.5), (36.0, -14.0, 3.3, 1.4))]
    pines = [('ice_pine_a', -16.5, -24.5, 0.2, 1.0), ('ice_pine_b', -29.5, -28.5, 1.4, 1.2), ('ice_pine_a', 16.0, -25.0, 2.2, 1.05),
             ('ice_pine_b', 24.0, -29.0, 3.0, 1.2), ('ice_pine_a', -9.0, -31.0, 4.4, 1.25), ('ice_pine_a', 2.0, -32.5, 0.9, 1.15),
             ('ice_pine_b', 11.0, -31.5, 5.2, 1.1), ('ice_pine_a', -34.5, 1.0, 1.7, 1.1), ('ice_pine_b', -32.0, -17.5, 2.6, 1.0),
             ('ice_pine_a', 34.5, 0.5, 3.9, 1.1), ('ice_pine_b', 33.5, -24.0, 0.6, 1.25), ('ice_pine_a', -40.0, -12.0, 5.5, 1.3),
             ('ice_pine_a', 41.0, -8.0, 2.9, 1.3), ('ice_pine_b', -38.0, 12.0, 4.7, 1.0), ('ice_pine_b', 38.5, 15.0, 1.2, 1.0)]
    L += [it(p, x, z, r, s) for (p, x, z, r, s) in pines]
    L += [it('ice_lamp', x, -16.4, 0.0) for x in (-21.0, -14.0, 14.0, 21.0)]
    L += [it('ice_lamp', sx * 25.6, sz * 8.0, H) for sx in (-1, 1) for sz in (-1, 1)]
    return L


# ───────────────────────────────────────────── 6. 화산 — 불의 산 분화구
def volcano():
    L = kit()
    L += [it('volcano_vent', x, z, r, 1.0, y=0.012, group='hazard') for (x, z, r) in ((-9, -6, 0.0), (9, 6, 1.3), (9, -6, 2.6), (-9, 6, 4.0))]
    L += [it('volcano_cone', 6, -84, 0.0, 1.5, group='backdrop')]
    L += [it('volcano_spire_a', -17.0, -20.5, 0.2, 1.1), it('volcano_spire_a', 17.5, -22.0, 2.9, 1.3), it('volcano_spire_a', -30.5, 5.0, 1.5, 1.0),
          it('volcano_spire_a', 31.0, -13.5, 4.4, 1.15), it('volcano_spire_a', -38.0, -24.0, 3.3, 1.6), it('volcano_spire_a', 40.0, -30.0, 0.8, 1.7)]
    L += [it('volcano_spire_b', 27.5, 6.0, PI, 1.0), it('volcano_spire_b', -27.5, -11.5, 0.3, 1.1), it('volcano_spire_b', 6.5, -19.5, 0.0, 0.85),
          it('volcano_spire_b', -4.0, -31.0, 2.8, 1.5), it('volcano_spire_b', 29.0, -24.0, 5.3, 1.3)]
    L += [it('volcano_lava_pool', x, z, r, s) for (x, z, r, s) in
          ((-5.5, -20.5, 0.0, 1.0), (27.0, -5.0, 1.6, 0.8), (-34.0, -6.0, 3.0, 1.2), (24.0, -31.0, 2.0, 1.5), (-22.0, -30.0, 4.5, 1.4),
           (-13.0, 19.5, 0.6, 0.75), (15.0, 20.0, 3.7, 0.8), (36.0, 12.0, 5.5, 1.1))]
    L += [it('volcano_deadtree', x, z, r, s) for (x, z, r, s) in
          ((-11.0, -18.0, 0.3, 1.0), (24.0, -18.0, 2.1, 1.1), (-30.5, 14.0, 4.0, 0.9), (33.0, 0.5, 1.2, 1.0), (-26.5, -21.0, 5.0, 1.15),
           (11.5, -27.0, 3.1, 1.2))]
    return L


# ───────────────────────────────────────────── 7. 궁궐 돌마당
def palace():
    L = kit()
    L += [it('palace_stone_lantern', x, z, 0.0, 0.75, group='hazard') for (x, z) in ((-11, -12.6), (11, -12.6), (-11, 12.6), (11, 12.6))]
    L += [it('palace_hall', 0, -32.0, 0.0)]
    L += [it('palace_corridor', sx * (13.3 + 4.0 + 8.0 * k), -24.5, 0.0) for sx in (-1, 1) for k in range(3)]
    L += [it('palace_haetae', -5.4, -18.3, 0.0), it('palace_haetae', 5.4, -18.3, 0.0)]
    L += [it('palace_drum', -11.5, -17.6, 0.15), it('palace_drum', 11.5, -17.6, -0.15)]
    L += [it('palace_banner', x, -16.6, 0.0) for x in (-21.0, -16.5, 16.5, 21.0)]
    L += [it('palace_banner', sx * 26.0, sz * 7.0, H if sx < 0 else -H) for sx in (-1, 1) for sz in (-1, 1)]
    L += [it('palace_stone_lantern', sx * 25.6, sz * 12.5, 0.0) for sx in (-1, 1) for sz in (-1, 1)]
    pines = [(-27.5, -18.0, 0.3, 1.0), (27.5, -18.0, PI - 0.3, 1.0), (-36.0, -9.0, 1.2, 1.15), (36.0, -9.0, 2.2, 1.15), (-37.0, 9.0, 4.0, 1.0),
             (37.0, 9.0, 5.2, 1.0), (-22.0, -42.0, 0.9, 1.4), (22.0, -42.0, 2.6, 1.4)]
    L += [it('palace_pine', x, z, r, s) for (x, z, r, s) in pines]
    L += [it('stand', -31.5, 0, H, group='stadium'), it('stand', 31.5, 0, -H, group='stadium')]
    return L


# ───────────────────────────────────────────── 8. 사막 — 모래바람 유적
def desert():
    L = kit()
    L += [it('desert_pyramid', -34, -100, 0.0, 1.0, group='backdrop'), it('desert_pyramid_small', 46, -64, -0.35, 1.0, group='backdrop'),
          it('desert_dune', 4, -52, 0.0, 1.0, group='backdrop'), it('desert_dune', -62, -28, 0.9, 0.9, group='backdrop'),
          it('desert_dune', 66, -22, -0.9, 0.9, group='backdrop')]
    L += [it('desert_statue', 0, -27.5, 0.0), it('desert_obelisk', -11.5, -19.5, 0.0), it('desert_obelisk', 11.5, -19.5, PI)]
    L += [it('desert_ruin_columns', -24.0, -22.5, 0.08), it('desert_ruin_columns', 25.0, -23.5, PI - 0.1)]
    palms = [(-28.5, -9.0, 0.5, 1.0), (-31.5, 4.5, 2.4, 1.1), (-27.5, 13.0, 4.0, 0.9), (29.0, 8.0, 3.4, 1.0), (32.0, -3.5, 5.3, 1.1),
             (28.0, -13.5, 1.5, 0.95), (-37.0, -16.0, 3.0, 1.2), (38.0, -17.0, 0.2, 1.2)]
    L += [it('desert_palm', x, z, r, s) for (x, z, r, s) in palms]
    return L


BUILD = dict(grass=grass, dirt=dirt, beach=beach, moon=moon, ice=ice, volcano=volcano, palace=palace, desert=desert)

META = {
    'version': 1,
    'generator': 'herokick/tools/blender/make_layouts.py',
    'preview': 'herokick/docs/img/theme_<id>.png (tools/blender/compose_theme.py)',
    'units': 'metres, radians',
    'coords': 'game space: +Y up, origin = centre circle, pitch X -22..22 (goal lines), Z -14..14 (touchlines), '
              'broadcast camera on +Z looking towards -Z',
    'fields': {
        'prop': 'id in assets/props/index.kit.json, index.backdrops.json, index.themes1.json or index.themes2.json (file assets/props/<id>.glb)',
        'position': '[x, y, z] of the prop origin (ground centre unless the prop anchor says otherwise)',
        'rotationY': 'radians, three.js object.rotation.y; 0 = prop front faces +Z, +PI/2 = front faces +X',
        'scale': 'uniform scale (number)',
        'group': 'kit | stadium | theme | backdrop | sky | hazard (see groups)',
    },
    'groups': {
        'kit': 'goals, perimeter fence (gap at the goal mouths), corner flags - identical in every theme',
        'stadium': 'stands, floodlights, scoreboard, dugouts - only in themes with a crowd (pitch.look.crowd)',
        'theme': 'theme props, all outside the pitch (|x| > 25 or |z| > 16)',
        'backdrop': 'far scenery (hills, mountains, volcano, pyramids, dunes); may sit in fog; no shadows needed',
        'sky': 'sky object, origin at the prop centre (moon_earth)',
        'hazard': 'in-pitch markers / fixed hazard looks (volcano vents, palace bumper lanterns); positions mirror '
                  'src/data/pitches.js - skip this group if the hazard module places them itself',
    },
    'rules': [
        'tall props only on the far side (-Z) and behind the goal lines; near side (z > 16) holds props <= 2.6 m high',
        'nothing within 3 m behind a goal (net space)',
        'the fence is the kit fence in every theme; stands appear only where pitch.look.crowd is true',
    ],
}


def load_index():
    p = os.path.join(OUT, 'index.json')
    ids = {}
    paths = [p] if os.path.exists(p) else [os.path.join(OUT, f) for f in sorted(os.listdir(OUT)) if f.startswith('index.') and f.endswith('.json')]
    for q in paths:
        with open(q, encoding='utf-8') as f:
            for e in json.load(f)['props']:
                ids[e['id']] = e
    return ids


def check(layouts):
    """규칙 검사: 소품 id 가 있는가, 테마 소품이 구장 밖인가, 가까운 쪽에 키 큰 것이 없는가."""
    ids = load_index()
    bad = []
    for th, items in layouts.items():
        for e in items:
            pid = e['prop']
            if pid not in ids:
                bad.append('%s: unknown prop %s' % (th, pid))
                continue
            x, y, z = e['position']
            s = e['scale']
            sx, sy, sz = ids[pid]['size']
            r = 0.5 * max(sx, sz) * s if e['group'] != 'kit' else 0.0
            if e['group'] in ('theme', 'stadium', 'backdrop'):
                # 발자국 중심이 구장 밖이어야 한다 (|x| > 25 또는 |z| > 16)
                if not (abs(x) > 25.0 or abs(z) > 16.0):
                    bad.append('%s: %s at (%.1f, %.1f) is inside the pitch surround' % (th, pid, x, z))
                if z > 15.0 and abs(x) < 25.0 and sy * s > 2.7:
                    bad.append('%s: %s at (%.1f, %.1f) is %.1f m tall on the camera side' % (th, pid, x, z, sy * s))
                # 골대 뒤 그물 자리
                if abs(z) < 3.5 and 22.0 < abs(x) < 25.0 + min(r, 1.0) and abs(x) - min(r, 3.0) < 25.0 and e['group'] != 'backdrop':
                    if abs(x) - 0.5 * min(sx, sz) * s < 25.0:
                        bad.append('%s: %s at (%.1f, %.1f) crowds the goal net' % (th, pid, x, z))
    return bad


def main():
    layouts = {th: BUILD[th]() for th in THEMES}
    bad = check(layouts)
    for b in bad:
        print('LAYOUT PROBLEM', b)
    for th in THEMES:
        groups = {}
        for e in layouts[th]:
            groups[e['group']] = groups.get(e['group'], 0) + 1
        print('%-8s %3d items  %s' % (th, len(layouts[th]), groups))
    if '--check' in sys.argv:
        return 1 if bad else 0
    doc = {'_meta': META}
    doc.update(layouts)
    with open(PATH, 'w', encoding='utf-8') as f:
        f.write('{\n "_meta": ' + json.dumps(META, ensure_ascii=False, indent=1).replace('\n', '\n ') + ',\n')
        for i, th in enumerate(THEMES):
            f.write(' "%s": [\n' % th)
            rows = ['  ' + json.dumps(e, ensure_ascii=False) for e in layouts[th]]
            f.write(',\n'.join(rows))
            f.write('\n ]' + (',' if i < len(THEMES) - 1 else '') + '\n')
        f.write('}\n')
    json.load(open(PATH, encoding='utf-8'))      # must parse
    print('WROTE', PATH)
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
