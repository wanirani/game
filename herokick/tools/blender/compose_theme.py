#!/usr/bin/env python3
"""compose_theme.py — 테마별 경기장 합성 미리보기 (소품 배치 검수용).

    /opt/hk-venv/bin/python herokick/tools/blender/compose_theme.py                 # 8 테마 전부
    /opt/hk-venv/bin/python herokick/tools/blender/compose_theme.py moon ice         # 일부만
        [--view overview|cam|both]   overview = 높은 3/4 조감 (docs/img/theme_<id>.png)
                                     cam      = 게임 중계 카메라 흉내 (docs/img/theme_<id>_cam.png)
        [--size 1600x900] [--samples 40] [--out <dir>] [--no-heroes] [--no-crowd]

하는 일
    1. assets/props/layouts.json 의 그 테마 목록을 읽어 GLB 를 한 번씩만 불러와 복제해 놓는다
       (게임 좌표 → Blender: (x, y, z) → (x, -z, y), rotationY 는 Blender Z 회전과 같다).
    2. 44 × 28 m 구장 바닥(테마 색·줄무늬·선)과 바깥 땅, 하늘 색, 해를 src/data/pitches.js 의 look 값으로 만든다.
       모래사장은 먼 쪽에 바다를, 화산은 둘레에 용암 띠를 깐다(그림을 읽기 위한 것. 게임에서는 stage 모듈이 한다).
    3. 키 1.8 m 인 선수 대역 10 명과(크기 비교용) 관중석의 관중(crowd_a/b/c 를 좌석 줄에 채움)을 세운다.
    4. Cycles(CPU)로 그린다. 'hk_emit' 은 버텍스 컬러 그대로 빛나게, 'hk_vc' 는 버텍스 컬러 확산면으로.

숫자가 아니라 **그림을 보고** 배치·크기 문제를 고친다. 배치는 make_layouts.py 를 고치고 다시 돌린다.
"""
import argparse
import json
import math
import os
import random
import re
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
PROPS = os.path.join(ROOT, 'assets', 'props')
IMG = os.path.join(ROOT, 'docs', 'img')

THEMES = ('grass', 'dirt', 'beach', 'moon', 'ice', 'volcano', 'palace', 'desert')

# pitches.js 를 못 읽을 때 쓰는 값 (2026-12-17 의 pitches.js 와 같다)
FALLBACK = {
    'grass': dict(colors=['#3FA34D', '#2F8F45'], stripes=10, outer='#2A7A3C', line='#FFFFFF', top='#2B6FD6', horizon='#FFC98A',
                  sun=[-0.45, 0.62, -0.64], suncol='#FFE2B0', sunint=2.6, crowd=True, amb=0.75),
    'dirt': dict(colors=['#B98852', '#A6763F'], stripes=0, outer='#8E6A3A', line='#F3EBD8', top='#5AA6E8', horizon='#F6D9A6',
                 sun=[0.35, 0.8, -0.48], suncol='#FFF0C8', sunint=2.9, crowd=True, amb=0.8),
    'beach': dict(colors=['#F0D9A2', '#E4C987'], stripes=0, outer='#D9BC78', line='#FFFFFF', top='#3D7BD9', horizon='#FFB27A',
                  sun=[0.1, 0.28, -0.95], suncol='#FFC58A', sunint=2.4, crowd=True, amb=0.85),
    'moon': dict(colors=['#9A9CA6', '#7F828D'], stripes=0, outer='#62656F', line='#7DF9FF', top='#02030A', horizon='#0B1030',
                 sun=[-0.7, 0.5, 0.5], suncol='#FFFFFF', sunint=3.2, crowd=False, amb=0.55),
    'ice': dict(colors=['#BFE9F7', '#9AD4EC'], stripes=0, outer='#E8F6FF', line='#1C4FA8', top='#0E1B4D', horizon='#6FB7E8',
                sun=[0.5, 0.35, -0.79], suncol='#DDF1FF', sunint=2.2, crowd=True, amb=0.9),
    'volcano': dict(colors=['#3A3238', '#2B2529'], stripes=0, outer='#1E1A1D', line='#FFB347', top='#1A0B12', horizon='#C4421A',
                    sun=[0.2, 0.55, -0.81], suncol='#FF9A5A', sunint=2.0, crowd=False, amb=0.7),
    'palace': dict(colors=['#B9B2A4', '#A39C8E'], stripes=0, outer='#8C8576', line='#FDF6E3', top='#24408F', horizon='#F2A66B',
                   sun=[-0.6, 0.38, -0.7], suncol='#FFD09A', sunint=2.5, crowd=True, amb=0.8),
    'desert': dict(colors=['#E6C27A', '#D4AC60'], stripes=0, outer='#C2994E', line='#26C6B8', top='#3F8FE0', horizon='#F7D38A',
                   sun=[0.15, 0.9, -0.41], suncol='#FFF2C2', sunint=3.1, crowd=False, amb=0.9),
}


def read_pitches():
    """src/data/pitches.js 에서 테마별 look 값을 긁어 온다 (정규식. 못 찾은 값은 FALLBACK)."""
    out = {k: dict(v) for k, v in FALLBACK.items()}
    p = os.path.join(ROOT, 'src', 'data', 'pitches.js')
    try:
        txt = open(p, encoding='utf-8').read()
    except OSError:
        return out
    blocks = re.split(r"\n  \{\n    id: '", txt)[1:]
    for b in blocks:
        tid = b.split("'", 1)[0]
        if tid not in out:
            continue
        d = out[tid]

        def grab(rx, conv=lambda m: m.group(1)):
            m = re.search(rx, b)
            return conv(m) if m else None
        v = grab(r"ground:\s*\{[^}]*colors:\s*\['(#\w+)',\s*'(#\w+)'\]", lambda m: [m.group(1), m.group(2)])
        if v:
            d['colors'] = v
        for key, rx in (('outer', r"outer:\s*'(#\w+)'"), ('line', r"lineColor:\s*'(#\w+)'"), ('top', r"top:\s*'(#\w+)'"),
                        ('horizon', r"horizon:\s*'(#\w+)'"), ('suncol', r"sun:\s*\{[^}]*color:\s*'(#\w+)'")):
            v = grab(rx)
            if v:
                d[key] = v
        v = grab(r"stripes:\s*(\d+)", lambda m: int(m.group(1)))
        if v is not None:
            d['stripes'] = v
        v = grab(r"sun:\s*\{\s*dir:\s*\[([^\]]+)\]", lambda m: [float(x) for x in m.group(1).split(',')])
        if v:
            d['sun'] = v
        v = grab(r"sun:\s*\{[^}]*intensity:\s*([\d.]+)", lambda m: float(m.group(1)))
        if v:
            d['sunint'] = v
        v = grab(r"crowd:\s*(true|false)", lambda m: m.group(1) == 'true')
        if v is not None:
            d['crowd'] = v
        v = grab(r"ambient:\s*\{[^}]*intensity:\s*([\d.]+)", lambda m: float(m.group(1)))
        if v:
            d['amb'] = v
    return out


# ───────────────────────────── small helpers ─────────────────────────────
def s2l(u):
    return u / 12.92 if u <= 0.04045 else ((u + 0.055) / 1.055) ** 2.4


def rgb(h, a=1.0):
    h = h.lstrip('#')
    return (s2l(int(h[0:2], 16) / 255), s2l(int(h[2:4], 16) / 255), s2l(int(h[4:6], 16) / 255), a)


def g2b(p):
    """game (x, y, z) -> Blender (x, -z, y)"""
    return Vector((p[0], -p[2], p[1]))


def nodes_reset(mat):
    try:
        mat.use_nodes = True
    except Exception:
        pass
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    return nt


def mat_flat(name, col, emit=0.0, rough=0.9):
    m = bpy.data.materials.new(name)
    nt = nodes_reset(m)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    if emit > 0:
        e = nt.nodes.new('ShaderNodeEmission')
        e.inputs['Color'].default_value = col
        e.inputs['Strength'].default_value = emit
        nt.links.new(e.outputs[0], out.inputs['Surface'])
    else:
        d = nt.nodes.new('ShaderNodeBsdfDiffuse')
        d.inputs['Color'].default_value = col
        nt.links.new(d.outputs[0], out.inputs['Surface'])
    return m


def mat_vc(name, attr, emit=False):
    """버텍스 컬러 머티리얼. emit=True 면 색 그대로 빛난다. 물체 색(Object Color)을 곱해 관중 옷을 물들인다."""
    m = bpy.data.materials.new(name)
    nt = nodes_reset(m)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    a = nt.nodes.new('ShaderNodeAttribute')
    a.attribute_name = attr
    oi = nt.nodes.new('ShaderNodeObjectInfo')
    mx = nt.nodes.new('ShaderNodeMix')
    mx.data_type = 'RGBA'
    mx.blend_type = 'MULTIPLY'
    mx.inputs['Factor'].default_value = 1.0
    nt.links.new(a.outputs['Color'], mx.inputs['A'])
    nt.links.new(oi.outputs['Color'], mx.inputs['B'])
    if emit:
        e = nt.nodes.new('ShaderNodeEmission')
        e.inputs['Strength'].default_value = 1.8
        nt.links.new(mx.outputs['Result'], e.inputs['Color'])
        nt.links.new(e.outputs[0], out.inputs['Surface'])
    else:
        d = nt.nodes.new('ShaderNodeBsdfDiffuse')
        nt.links.new(mx.outputs['Result'], d.inputs['Color'])
        nt.links.new(d.outputs[0], out.inputs['Surface'])
    return m


def add_mesh(name, verts, faces, mats, face_mats=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    for m in mats:
        me.materials.append(m)
    if face_mats:
        me.polygons.foreach_set('material_index', face_mats)
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def quad_xy(x0, y0, x1, y1, z):
    return [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)]


class Scene:
    def __init__(self, theme, look, heroes=True, crowd=True):
        self.theme = theme
        self.look = look
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.sc = bpy.context.scene
        self.protos = {}
        self.vc = None
        self.em = None
        self.meta = {}
        self.rng = random.Random(hash(theme) & 0xffff)
        self._index()
        self._ground()
        self._world()
        self._place()
        if crowd and look['crowd']:
            self._crowd()
        if heroes:
            self._heroes()

    # ---- data ----
    def _index(self):
        for f in sorted(os.listdir(PROPS)):
            if f.startswith('index') and f.endswith('.json'):
                for e in json.load(open(os.path.join(PROPS, f), encoding='utf-8')).get('props', []):
                    self.meta[e['id']] = e

    def proto(self, pid):
        if pid in self.protos:
            return self.protos[pid]
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(PROPS, pid + '.glb'))
        new = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']
        assert len(new) == 1, (pid, new)
        ob = new[0]
        attr = ob.data.color_attributes[0].name
        if self.vc is None:
            self.vc = mat_vc('cmp_vc', attr)
            self.em = mat_vc('cmp_emit', attr, emit=True)
        for i, m in enumerate(ob.data.materials):
            ob.data.materials[i] = self.em if m.name.startswith('hk_emit') else self.vc
        for c in ob.users_collection:
            c.objects.unlink(ob)
        self.protos[pid] = ob
        return ob

    def inst(self, pid, pos, rot=0.0, scale=1.0, color=(1, 1, 1, 1)):
        src = self.proto(pid)
        ob = bpy.data.objects.new(pid, src.data)
        ob.rotation_mode = 'XYZ'
        ob.location = g2b(pos)
        ob.rotation_euler = (0, 0, rot)
        ob.scale = (scale, scale, scale)
        ob.color = color
        self.sc.collection.objects.link(ob)
        return ob

    # ---- ground / sky ----
    def _ground(self):
        lk = self.look
        c0, c1 = rgb(lk['colors'][0]), rgb(lk['colors'][1])
        m0, m1 = mat_flat('pitch0', c0), mat_flat('pitch1', c1)
        verts, faces, fm = [], [], []
        n = lk['stripes'] or 1
        if lk['stripes']:
            for i in range(n):
                x0 = -22 + 44.0 * i / n
                x1 = -22 + 44.0 * (i + 1) / n
                k = len(verts)
                verts += quad_xy(x0, -14, x1, 14, 0.0)
                faces.append((k, k + 1, k + 2, k + 3))
                fm.append(i % 2)
        else:  # 줄무늬가 없는 바닥: 큰 판 무늬를 살짝 (두 색을 바둑판처럼)
            nx, ny = 11, 7
            for i in range(nx):
                for j in range(ny):
                    k = len(verts)
                    verts += quad_xy(-22 + 4 * i, -14 + 4 * j, -18 + 4 * i, -10 + 4 * j, 0.0)
                    faces.append((k, k + 1, k + 2, k + 3))
                    fm.append(0 if self.rng.random() < 0.62 else 1)
        add_mesh('pitch', verts, faces, [m0, m1], fm)
        # 바깥 땅
        mo = mat_flat('outer', rgb(lk['outer']))
        add_mesh('outer', quad_xy(-500, -500, 500, 500, -0.03), [(0, 1, 2, 3)], [mo])
        # 구장 둘레 띠 (펜스까지): 바깥 색과 구장 색 사이
        mid = tuple((a + b) / 2 for a, b in zip(rgb(lk['outer']), c1))
        mm = mat_flat('apron', mid)
        add_mesh('apron', quad_xy(-25, -16, 25, 16, -0.015), [(0, 1, 2, 3)], [mm])
        # 선
        ml = mat_flat('line', rgb(lk['line']), emit=(1.2 if self.theme in ('moon', 'volcano') else 0.0))
        w = 0.12
        lv, lf = [], []

        def rect(x0, y0, x1, y1):
            k = len(lv)
            lv.extend(quad_xy(min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1), 0.012))
            lf.append((k, k + 1, k + 2, k + 3))
        rect(-22, -14, 22, -14 + w); rect(-22, 14 - w, 22, 14); rect(-22, -14, -22 + w, 14); rect(22 - w, -14, 22, 14)
        rect(-w / 2, -14, w / 2, 14)
        for sx in (-1, 1):                       # 페널티 구역 6 × 14, 골 구역 2.5 × 8
            for (d, hw) in ((6.0, 7.0), (2.5, 4.0)):
                xa = sx * 22; xb = sx * (22 - d)
                rect(xa, -hw, xb, -hw + w); rect(xa, hw - w, xb, hw); rect(xb - w / 2, -hw, xb + w / 2, hw)
        seg = 40
        for i in range(seg):                     # 센터 서클 r = 4
            a0 = 2 * math.pi * i / seg; a1 = 2 * math.pi * (i + 1) / seg
            k = len(lv)
            for (a, r) in ((a0, 4.0), (a1, 4.0), (a1, 4.0 - w), (a0, 4.0 - w)):
                lv.append((math.cos(a) * r, math.sin(a) * r, 0.012))
            lf.append((k, k + 1, k + 2, k + 3))
        add_mesh('lines', lv, lf, [ml])
        # 테마 전용 바탕 (그림을 읽기 위한 것)
        if self.theme == 'beach':        # 먼 쪽(-Z = Blender +Y)이 바다. 젖은 모래 띠 + 얕은 물 + 깊은 물
            wet = mat_flat('wet', rgb('#C9A96E'))
            add_mesh('wet', quad_xy(-500, 16.4, 500, 18.2, -0.01), [(0, 1, 2, 3)], [wet])
            foam = mat_flat('foam', rgb('#F4FBFF'))
            add_mesh('foam', quad_xy(-500, 18.0, 500, 18.5, -0.006), [(0, 1, 2, 3)], [foam])
            sh = mat_flat('shallow', rgb('#4CC6D8'))
            add_mesh('shallow', quad_xy(-500, 18.5, 500, 30, -0.004), [(0, 1, 2, 3)], [sh])
            dp = mat_flat('deep', rgb('#2B86C9'))
            add_mesh('deep', quad_xy(-500, 30, 500, 500, -0.002), [(0, 1, 2, 3)], [dp])
        if self.theme == 'volcano':      # 둘레의 용암 강 (먼 쪽과 양 끝)
            lava = mat_flat('lava', rgb('#FF6A1F'), emit=2.2)
            v, f = [], []
            for (x0, y0, x1, y1) in ((-60, 38, 60, 44), (-47, 8, -43, 44), (43, 2, 47, 44)):
                k = len(v); v += quad_xy(x0, y0, x1, y1, -0.012); f.append((k, k + 1, k + 2, k + 3))
            add_mesh('lava', v, f, [lava])
        if self.theme == 'ice':          # 얼음 호수: 구장 둘레는 눈, 호수 얼음이 조금 더 넓다
            icem = mat_flat('lake', rgb('#A9DCF0'))
            add_mesh('lake', quad_xy(-34, -22, 34, 24, -0.02), [(0, 1, 2, 3)], [icem])

    def _world(self):
        lk = self.look
        world = bpy.data.worlds.new('w')
        self.sc.world = world
        try:
            world.use_nodes = True
        except Exception:
            pass
        nt = world.node_tree
        for n in list(nt.nodes):
            nt.nodes.remove(n)
        out = nt.nodes.new('ShaderNodeOutputWorld')
        bg = nt.nodes.new('ShaderNodeBackground')
        tc = nt.nodes.new('ShaderNodeTexCoord')
        sep = nt.nodes.new('ShaderNodeSeparateXYZ')
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position = 0.0
        ramp.color_ramp.elements[0].color = rgb(lk['horizon'])
        ramp.color_ramp.elements[1].position = 0.45
        ramp.color_ramp.elements[1].color = rgb(lk['top'])
        nt.links.new(tc.outputs['Generated'], sep.inputs[0])
        nt.links.new(sep.outputs['Z'], ramp.inputs['Fac'])
        nt.links.new(ramp.outputs['Color'], bg.inputs['Color'])
        dark = self.theme in ('moon', 'volcano')
        bg.inputs['Strength'].default_value = lk['amb'] * (1.6 if dark else 0.85)
        nt.links.new(bg.outputs[0], out.inputs['Surface'])
        sun = bpy.data.lights.new('sun', 'SUN')
        sun.energy = lk['sunint'] * 1.25
        sun.color = rgb(lk['suncol'])[:3]
        sun.angle = math.radians(2.0)
        so = bpy.data.objects.new('sun', sun)
        self.sc.collection.objects.link(so)
        d = g2b(lk['sun']).normalized()          # 빛이 오는 쪽
        so.rotation_mode = 'QUATERNION'
        so.rotation_quaternion = d.to_track_quat('Z', 'Y')
        if dark:                                 # 어두운 테마: 카메라 쪽에서 약한 채움빛
            fill = bpy.data.lights.new('fill', 'SUN')
            fill.energy = 0.9
            fill.color = (0.75, 0.8, 1.0) if self.theme == 'moon' else (1.0, 0.6, 0.4)
            fo = bpy.data.objects.new('fill', fill)
            self.sc.collection.objects.link(fo)
            fo.rotation_mode = 'QUATERNION'
            fo.rotation_quaternion = Vector((0.3, -0.7, 0.65)).normalized().to_track_quat('Z', 'Y')

    # ---- props ----
    def _place(self):
        doc = json.load(open(os.path.join(PROPS, 'layouts.json'), encoding='utf-8'))
        self.items = doc[self.theme]
        for e in self.items:
            self.inst(e['prop'], e['position'], e.get('rotationY', 0.0), e.get('scale', 1.0))

    def _crowd(self):
        """관중석마다 좌석 줄에 관중을 채운다 (index.kit.json 의 stand meta). 옷 색은 물체 색으로 물들인다."""
        meta = self.meta.get('stand', {}).get('meta')
        if not meta:
            return
        home = [rgb('#E23B2E'), rgb('#F7F4EC'), rgb('#FFB627')]
        away = [rgb('#2456C8'), rgb('#F7F4EC'), rgb('#35B6E8')]
        for e in self.items:
            if e['prop'] != 'stand':
                continue
            x0, _, z0 = e['position']
            rot = e.get('rotationY', 0.0)
            pal = home if (x0 < -1 or (abs(x0) <= 1 and self.rng.random() < 0.5)) else away
            for row in meta['seatRows']:
                for (xa, xb) in meta['seatBlocksX']:
                    x = xa + 0.45
                    while x < xb - 0.3:
                        if self.rng.random() < 0.86:
                            lx, ly, lz = x, row['y'], row['z']
                            wx = x0 + lx * math.cos(rot) + lz * math.sin(rot)
                            wz = z0 - lx * math.sin(rot) + lz * math.cos(rot)
                            pid = self.rng.choice(('crowd_a', 'crowd_b', 'crowd_c', 'crowd_a'))
                            self.inst(pid, (wx, ly, wz), rot + self.rng.uniform(-0.25, 0.25), self.rng.uniform(0.92, 1.05),
                                      color=self.rng.choice(pal))
                        x += 0.82

    def _heroes(self):
        """키 1.8 m 대역 선수 5 대 5 (크기 비교용)."""
        def figure(col):
            skin = mat_flat('skin', rgb('#E8B48A'))
            kit = mat_flat('kit', col)
            dark = mat_flat('dark', rgb('#22242E'))
            verts, faces, fm = [], [], []

            def box(x0, y0, z0, x1, y1, z1, mi):
                k = len(verts)
                verts.extend([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)])
                for f in ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (3, 2, 1, 0)):
                    faces.append(tuple(k + i for i in f)); fm.append(mi)
            box(-0.20, -0.11, 0.0, -0.04, 0.11, 0.86, 2); box(0.04, -0.11, 0.0, 0.20, 0.11, 0.86, 2)       # legs
            box(-0.25, -0.14, 0.82, 0.25, 0.14, 1.46, 1)                                                      # torso
            box(-0.36, -0.09, 0.90, -0.25, 0.09, 1.44, 1); box(0.25, -0.09, 0.90, 0.36, 0.09, 1.44, 1)       # arms
            box(-0.13, -0.13, 1.50, 0.13, 0.13, 1.80, 0)                                                      # head
            return add_mesh('hero', verts, faces, [skin, kit, dark], fm)
        spots = [(-20.5, 0.0), (-12.0, -6.5), (-10.0, 5.0), (-3.0, -2.0), (-1.5, 8.5)]
        for team, col in ((0, rgb('#E23B2E')), (1, rgb('#2456C8'))):
            src = figure(col)
            for i, (x, z) in enumerate(spots):
                ob = src if i == 0 else bpy.data.objects.new('hero', src.data)
                if i:
                    self.sc.collection.objects.link(ob)
                sx = 1 if team == 0 else -1
                ob.location = g2b((x * sx, 0.0, z * sx))
                ob.rotation_mode = 'XYZ'
                ob.rotation_euler = (0, 0, math.pi / 2 * sx)
        ball = bpy.data.meshes.new('ball')
        import bmesh
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.11)
        bm.to_mesh(ball); bm.free()
        ball.materials.append(mat_flat('ball', rgb('#FFFFFF')))
        bo = bpy.data.objects.new('ball', ball)
        self.sc.collection.objects.link(bo)
        bo.location = g2b((1.2, 0.11, 0.6))

    # ---- render ----
    def render(self, path, view, size=(1600, 900), samples=40):
        sc = self.sc
        cam = bpy.data.cameras.new('cam')
        co = bpy.data.objects.new('cam', cam)
        sc.collection.objects.link(co)
        sc.camera = co
        if view == 'overview':                 # 높은 3/4 조감: 먼 쪽 배경과 양 끝이 한눈에
            pos, tgt, lens = (36.0, 40.0, 60.0), (-1.0, 0.0, -9.0), 30.0
        else:                                   # 게임 중계 카메라 흉내 (+Z 높은 곳에서 -Z 를 본다)
            pos, tgt, lens = (0.0, 21.0, 36.0), (0.0, 1.0, -3.0), 26.0
        cam.lens = lens
        cam.clip_end = 2000
        p = g2b(pos); t = g2b(tgt)
        co.location = p
        co.rotation_mode = 'QUATERNION'
        co.rotation_quaternion = (t - p).to_track_quat('-Z', 'Y')
        sc.render.engine = 'CYCLES'
        sc.cycles.device = 'CPU'
        sc.cycles.samples = samples
        sc.cycles.max_bounces = 3
        try:
            sc.cycles.use_denoising = True
            sc.cycles.denoiser = 'OPENIMAGEDENOISE'
        except Exception:
            sc.cycles.use_denoising = False
        sc.view_settings.view_transform = 'Standard'
        sc.render.resolution_x, sc.render.resolution_y = size
        sc.render.resolution_percentage = 100
        sc.render.image_settings.file_format = 'PNG'
        sc.render.filepath = path
        bpy.ops.render.render(write_still=True)
        bpy.data.objects.remove(co)
        tris = 0
        for o in sc.objects:
            if o.type == 'MESH' and o.name not in ('outer', 'pitch', 'apron', 'lines'):
                me = o.data
                tris += sum(len(pg.vertices) - 2 for pg in me.polygons)
        print('WROTE %s  (%d objects, %d tris in scene)' % (path, len(sc.objects), tris))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('themes', nargs='*')
    ap.add_argument('--view', default='both', choices=('overview', 'cam', 'both'))
    ap.add_argument('--size', default='1600x900')
    ap.add_argument('--samples', type=int, default=40)
    ap.add_argument('--out', default=IMG)
    ap.add_argument('--no-heroes', action='store_true')
    ap.add_argument('--no-crowd', action='store_true')
    a = ap.parse_args()
    themes = a.themes or list(THEMES)
    size = tuple(int(v) for v in a.size.lower().split('x'))
    looks = read_pitches()
    os.makedirs(a.out, exist_ok=True)
    for th in themes:
        if th not in looks:
            print('unknown theme', th)
            continue
        s = Scene(th, looks[th], heroes=not a.no_heroes, crowd=not a.no_crowd)
        if a.view in ('overview', 'both'):
            s.render(os.path.join(a.out, 'theme_%s.png' % th), 'overview', size, a.samples)
        if a.view in ('cam', 'both'):
            s.render(os.path.join(a.out, 'theme_%s_cam.png' % th), 'cam', size, a.samples)


if __name__ == '__main__':
    main()
