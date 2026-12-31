#!/usr/bin/env python3
"""generic_player_sheet.py - turnaround pictures of the ordinary footballer in flat colours (Cycles, CPU).

Used by generic_player.py --sheet <dir>. Writes body.png (normal, slim, big from four sides), keeper.png and hair.png
(twelve hair pieces, two beards, headband). Pictures for people only: nothing in the game reads them.
"""
import math
import os

import bpy
import numpy as np
from mathutils import Vector

import generic_player_mesh as G

SKIN = (.78, .50, .36)
COL = {k: SKIN for k in ('face', 'scalp', 'neck', 'ear', 'arm', 'hand', 'leg')}
COL.update({'shirt_front': (.66, .05, .07), 'shirt_back': (.66, .05, .07), 'sleeve': (.66, .05, .07), 'sock': (.66, .05, .07), 'lining': (.22, .02, .03), 'collar': (.86, .62, .14), 'shorts': (.82, .82, .80),
            'boot': (.03, .03, .04), 'sole': (.75, .75, .70), 'glove': (.10, .45, .20), 'hair': (.10, .06, .04), 'lock': (.12, .075, .05), 'tie': (.66, .10, .10), 'beard': (.06, .04, .03), 'headband': (.86, .86, .86), 'spare': (1, 0, 1)})


def region(uv):
    for k, (x, y, w, h) in G.R.items():
        if x <= uv[0] <= x + w and y <= uv[1] <= y + h:
            return k
    return 'spare'


def scene(w, h, samples):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
    bg = world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.62, .68, .78, 1); bg.inputs[1].default_value = .75
    for e, rot, col in ((3.2, (50, 0, 35), (1, .95, .86)), (1.0, (60, 0, -140), (.8, .9, 1))):
        li = bpy.data.lights.new('s', 'SUN'); li.energy = e; li.color = col; li.angle = .15
        o = bpy.data.objects.new('s', li); o.rotation_euler = [math.radians(a) for a in rot]; sc.collection.objects.link(o)
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
    sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.seed = 0; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 3
    sc.render.threads_mode = 'FIXED'; sc.render.threads = 2; sc.render.resolution_x = w; sc.render.resolution_y = h; sc.view_settings.view_transform = 'Standard'
    return sc, co


def add(sc, m, b=0):
    N = m.normals()[:, b]; T = m.tris(); P = np.array(m.pos)[:, b]; me = bpy.data.meshes.new(m.name)
    me.from_pydata([(p[0], -p[2], p[1]) for p in P], [], [[c[0] for c in t] for t in T]); regs = []
    for i, t in enumerate(T):
        r = region(np.mean([c[1] for c in t], 0)); r = 'sleeve' if m.name == 'gk_sleeves' else r      # long sleeves are painted cloth
        if r not in regs:
            regs.append(r); mt = bpy.data.materials.get(r)
            if not mt:
                mt = bpy.data.materials.new(r); mt.use_nodes = True; bs = mt.node_tree.nodes['Principled BSDF']; bs.inputs['Base Color'].default_value = (*COL[r], 1); bs.inputs['Roughness'].default_value = .8
            me.materials.append(mt)
        me.polygons[i].material_index = regs.index(r); me.polygons[i].use_smooth = True
    me.normals_split_custom_set([(N[c[0]][0], -N[c[0]][2], N[c[0]][1]) for t in T for c in t])
    o = bpy.data.objects.new(m.name, me); sc.collection.objects.link(o)
    return o


def shoot(sc, co, yaw, pitch, c, span, tmp):
    y = math.radians(yaw); p = math.radians(pitch); d = Vector((math.sin(y) * math.cos(p), -math.cos(y) * math.cos(p), math.sin(p)))
    co.location = Vector((c[0], -c[2], c[1])) + d * 4; co.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); co.data.ortho_scale = span
    sc.render.filepath = tmp; bpy.ops.render.render(write_still=True)
    from PIL import Image
    with Image.open(tmp) as im:
        return np.array(im.convert('RGB'))


def sheets(parts, field, keeper, out):
    from PIL import Image
    os.makedirs(out, exist_ok=True); tmp = os.path.join(out, '_tmp.png'); four = ((0, 0), (40, 8), (90, 0), (180, 0))
    save = lambda rows, name: Image.fromarray(np.concatenate([np.concatenate(r, 1) for r in rows], 0)).save(os.path.join(out, name))
    rows = []
    for b in range(3):
        sc, co = scene(260, 480, 10); [add(sc, parts[k], b) for k in field + ['hair_00']]
        rows.append([shoot(sc, co, y, p, (0, .92, 0), 1.95, tmp) for y, p in four])
    save(rows, 'body.png')
    sc, co = scene(260, 480, 10); [add(sc, parts[k]) for k in keeper + ['hair_05']]
    save([[shoot(sc, co, y, p, (0, .92, 0), 1.95, tmp) for y, p in four]], 'keeper.png')
    sc, co = scene(200, 235, 8); add(sc, parts['head']); add(sc, parts['shirt']); shaved = None; cells = []
    for k in [f'hair_{i:02d}' for i in range(12)] + ['beard_1', 'beard_2', 'headband']:
        if k == 'beard_1':
            shaved = add(sc, parts['hair_01'])                         # beards and the headband need something on the head
        o = add(sc, parts[k]); cells.append([shoot(sc, co, y, p, (0, 1.66, -.01), .38, tmp) for y, p in ((0, 0), (40, 8), (90, 0), (150, 15))]); bpy.data.objects.remove(o)
    assert shaved
    save([cells[i] + cells[i + 5] + cells[i + 10] for i in range(5)], 'hair.png')
    os.remove(tmp)
