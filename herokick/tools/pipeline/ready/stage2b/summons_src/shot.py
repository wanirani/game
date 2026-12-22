#!/usr/bin/env python3
"""shot.py — 소환물 GLB 를 Blender(Cycles CPU)로 찍는 검수 판.
    /opt/hk-venv/bin/python shot.py <in.glb> <out.png> [--yaws 0,45,90,...] [--elev 12] [--size 420] [--samples 14]
        [--pose '{"leg_fl":[40,0,0]}'] [--move '{"barrel":[0,0,-.3]}'] [--tint '{"team":"#C8102E","coat":"#FFFFFF"}'] [--figure] [--ground] [--zoom 1] [--aim x,y,z] [--cols 4]
yaw 0 = 앞(+Z)에서 본 것, 90 = 왼쪽(+X)에서. 돌림은 게임 축(three, 도), 자리는 m. 여러 자세는 --poses '[{...},{...}]' (yaw 하나마다)."""
import sys, math, json, argparse
import bpy
from mathutils import Vector, Matrix, Euler, Quaternion
ap = argparse.ArgumentParser(); ap.add_argument('inp'); ap.add_argument('out')
for k, d in (('--yaws', '0,45,90,135,180,270'), ('--pose', '{}'), ('--move', '{}'), ('--tint', '{}'), ('--poses', ''), ('--moves', ''), ('--aim', ''), ('--extra', '')): ap.add_argument(k, default=d)
ap.add_argument('--elev', type=float, default=12); ap.add_argument('--size', type=int, default=420); ap.add_argument('--samples', type=int, default=14); ap.add_argument('--zoom', type=float, default=1); ap.add_argument('--cols', type=int, default=4)
ap.add_argument('--figure', action='store_true'); ap.add_argument('--ground', action='store_true'); ap.add_argument('--aspect', type=float, default=1); ap.add_argument('--sun', type=float, default=2.2); ap.add_argument('--persp', action='store_true'); ap.add_argument('--bg', default='.46,.48,.52')
a = ap.parse_args()
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=a.inp); sc = bpy.context.scene
C = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))                    # glTF (x,y,z) → Blender (x,-z,y)
def g2b(v): return Vector((v[0], -v[2], v[1]))
objs = {o.name: o for o in sc.objects}; rest = {n: (o.location.copy(), o.rotation_euler.copy()) for n, o in objs.items()}
for o in objs.values():
    if o.rotation_mode == 'QUATERNION': o.rotation_mode = 'XYZ'
def pose(p, mv):
    for n, o in objs.items():
        if n in rest: o.location = rest[n][0]
        o.rotation_euler = (0, 0, 0) if o.parent else o.rotation_euler
    for n, r in p.items():
        R = Euler([math.radians(x) for x in r], 'XYZ')             # three 의 XYZ = R_x·R_y·R_z (안쪽부터 z)
        M = Matrix.Rotation(R.x, 3, 'X') @ Matrix.Rotation(R.y, 3, 'Y') @ Matrix.Rotation(R.z, 3, 'Z')
        objs[n].rotation_euler = (C @ M @ C.inverted()).to_euler()
    for n, t in mv.items(): objs[n].location = rest[n][0] + g2b(t)
    bpy.context.view_layer.update()
def lin(h):
    c = [int(h.lstrip('#')[i:i + 2], 16) / 255 for i in (0, 2, 4)]; return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]
for mn, hx in json.loads(a.tint).items():
    m = bpy.data.materials.get(mn)
    if not m: continue
    nt = m.node_tree; bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); inp = bs.inputs['Base Color']
    if inp.is_linked:
        src = inp.links[0].from_socket; mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
        nt.links.new(src, mx.inputs[6]); mx.inputs[7].default_value = (*lin(hx), 1); nt.links.new(mx.outputs[2], inp)
    else: inp.default_value = (*lin(hx), 1)
for m in bpy.data.materials:
    if m.node_tree:
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                n.inputs['Specular IOR Level'].default_value = .15
                if m.name.startswith('glow'): n.inputs['Emission Strength'].default_value = 2.2
meshes = [o for o in sc.objects if o.type == 'MESH']
lo = Vector((1e9,) * 3); hi = -lo
for o in meshes:
    for v in o.data.vertices:
        w = o.matrix_world @ v.co
        for k in range(3): lo[k] = min(lo[k], w[k]); hi[k] = max(hi[k], w[k])
def mat(n, c):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = .9; return m
if a.figure:                                                         # 1.8 m 사람 꼴: 상자 · 공
    fx = hi.x + .55; g = mat('fig', (.75, .3, .22))
    for z, r, s in ((1.66, .14, (1, 1, 1)), (1.15, .25, (1, .6, 1.5)), (.45, .13, (1, .9, 3.4))):
        for dx in ((0,) if z > .6 else (-.13, .13)):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(fx + dx, 0, z), segments=16, ring_count=10); q = bpy.context.object; q.scale = s; q.data.materials.append(g)
if a.extra: exec(open(a.extra).read())
if a.ground:
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0)); bpy.context.object.data.materials.append(mat('gr', (.09, .28, .09)))
ctr = (lo + hi) / 2; R = (hi - lo).length / 2
if a.aim: ctr = g2b([float(x) for x in a.aim.split(',')])
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (*[float(x) for x in a.bg.split(',')], 1); w.node_tree.nodes['Background'].inputs[1].default_value = .8
su = bpy.data.lights.new('s', 'SUN'); su.energy = a.sun; su.angle = .1; so = bpy.data.objects.new('s', su); sc.collection.objects.link(so)
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
if not a.persp: cam.type = 'ORTHO'; cam.ortho_scale = R * 2.05 / a.zoom * max(1, a.aspect ** .5 if a.aspect > 1 else 1)
else: cam.lens = 50
sc.render.engine = 'CYCLES'; sc.cycles.samples = a.samples; sc.cycles.device = 'CPU'; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 2; sc.render.threads_mode = 'FIXED'; sc.render.threads = 2
sc.render.resolution_x = int(a.size * a.aspect); sc.render.resolution_y = a.size; sc.view_settings.view_transform = 'Standard'
yaws = [float(x) for x in a.yaws.split(',')]; poses = json.loads(a.poses) if a.poses else [json.loads(a.pose)] * len(yaws); moves = json.loads(a.moves) if a.moves else [json.loads(a.move)] * len(yaws)
if len(yaws) == 1: yaws = yaws * len(poses)
import os, tempfile
fs = []; td = tempfile.mkdtemp(dir=os.path.dirname(os.path.abspath(a.out)))
for i, y in enumerate(yaws):
    pose(poses[i % len(poses)], moves[i % len(moves)])
    t = math.radians(y); e = math.radians(a.elev); d = Vector((math.sin(t) * math.cos(e), -math.cos(t) * math.cos(e), math.sin(e)))
    co.location = ctr + d * (R * 3.2 / a.zoom if a.persp else R * 4); co.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    so.rotation_euler = (-(Vector((math.sin(t - .7) * .8, -math.cos(t - .7) * .8, .9)))).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'{td}/{i}.png'; bpy.ops.render.render(write_still=True); fs.append(sc.render.filepath)
from PIL import Image
ims = [Image.open(f).convert('RGB') for f in fs]; c = min(a.cols, len(ims)); r = -(-len(ims) // c); W, H = ims[0].size; O = Image.new('RGB', (W * c, H * r), (60, 60, 60))
for i, im in enumerate(ims): O.paste(im, (i % c * W, i // c * H))
O.save(a.out); [os.remove(f) for f in fs]; os.rmdir(td)
print('SHOT', a.out, 'tris', sum(len(o.data.polygons) for o in meshes), 'size(x,y,z)', round(hi.x - lo.x, 3), round(hi.z - lo.z, 3), round(hi.y - lo.y, 3), 'min', round(lo.x, 3), round(lo.z, 3), round(-hi.y, 3), 'nodes', list(objs))
