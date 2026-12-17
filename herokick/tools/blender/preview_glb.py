#!/usr/bin/env python3
"""GLB 를 Blender(bpy)로 열어 여러 방향에서 찍은 판 한 장을 만든다 (에셋 검수용).

    /opt/hk-venv/bin/python herokick/tools/blender/preview_glb.py <in.glb> <out.png> [--views 4] [--size 420] [--frame N]

- Cycles CPU 로 그린다 (헤드리스에서 EEVEE 는 GPU 가 없어 못 쓴다). 샘플 수는 낮게.
- 모델의 경계 상자를 재서 카메라를 맞춘다. 표준 출력에 삼각형 수·크기·뼈 수·클립 이름을 적는다.
"""
import sys, math, argparse, os
import bpy
from mathutils import Vector

ap = argparse.ArgumentParser()
ap.add_argument('inp'); ap.add_argument('out')
ap.add_argument('--views', type=int, default=4)
ap.add_argument('--size', type=int, default=420)
ap.add_argument('--frame', type=int, default=None)
ap.add_argument('--samples', type=int, default=12)
a = ap.parse_args(sys.argv[1:])

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a.inp)
sc = bpy.context.scene
if a.frame is not None:
    sc.frame_set(a.frame)

meshes = [o for o in sc.objects if o.type == 'MESH']
arms = [o for o in sc.objects if o.type == 'ARMATURE']
tris = 0
lo = Vector((1e9, 1e9, 1e9)); hi = Vector((-1e9, -1e9, -1e9))
dg = bpy.context.evaluated_depsgraph_get()
for o in meshes:
    ev = o.evaluated_get(dg); me = ev.to_mesh()
    me.calc_loop_triangles(); tris += len(me.loop_triangles)
    for v in me.vertices:
        w = ev.matrix_world @ v.co
        for k in range(3):
            lo[k] = min(lo[k], w[k]); hi[k] = max(hi[k], w[k])
    ev.to_mesh_clear()
size = hi - lo; ctr = (lo + hi) / 2
print('TRIS', tris, 'SIZE(x,y,z-up)', [round(c, 3) for c in size], 'MIN', [round(c, 3) for c in lo], 'MAX', [round(c, 3) for c in hi])
for arm in arms:
    print('ARMATURE', arm.name, 'bones', len(arm.data.bones))
print('ACTIONS', [ac.name for ac in bpy.data.actions])

# 빛
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
bg = world.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.55, 0.58, 0.62, 1); bg.inputs[1].default_value = 1.0
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.0
so = bpy.data.objects.new('sun', sun); sc.collection.objects.link(so); so.rotation_euler = (math.radians(50), 0, math.radians(30))

cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
cam.lens = 60
R = max(size.x, size.y, size.z) * 2.6 + 0.01

sc.render.engine = 'CYCLES'; sc.cycles.samples = a.samples; sc.cycles.device = 'CPU'
try:
    sc.cycles.use_denoising = False
except Exception:
    pass
sc.render.resolution_x = a.size; sc.render.resolution_y = int(a.size * 1.25); sc.render.film_transparent = False
sc.render.image_settings.file_format = 'PNG'

tmp = []
for i in range(a.views):
    ang = 2 * math.pi * i / a.views
    # Blender 는 Z 가 위. glTF 의 +Z(앞)은 Blender 의 −Y. 0번은 정면에서 본다.
    pos = Vector((ctr.x + R * math.sin(ang), ctr.y - R * math.cos(ang), ctr.z + size.z * 0.15))
    co.location = pos
    d = (ctr - pos); co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    p = f'{a.out}.v{i}.png'; sc.render.filepath = p
    bpy.ops.render.render(write_still=True); tmp.append(p)

from PIL import Image
ims = [Image.open(p).convert('RGB') for p in tmp]
W = sum(im.width for im in ims); H = max(im.height for im in ims)
sheet = Image.new('RGB', (W, H), (40, 40, 44)); x = 0
for im in ims:
    sheet.paste(im, (x, 0)); x += im.width
sheet.save(a.out)
for p in tmp:
    os.remove(p)
print('WROTE', a.out)
