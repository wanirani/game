#!/usr/bin/env python3
"""소품 GLB 검수 판 — 게임 카메라처럼 위에서 내려다본 그림 + 뒤집힌 면 검사.

    /opt/hk-venv/bin/python herokick/tools/blender/hk_check_props.py out.png a.glb b.glb ... [--views 3] [--size 360]
                                                                    [--elev 28] [--ground r,g,b]

preview_glb.py 와 다른 점 (그 파일을 대신하지 않는다, 보조 도구다):
- 카메라가 위에서 내려다본다(--elev 도). 0번은 정면(glTF +Z 쪽)에서 본 것.
- three.js 는 뒷면을 그리지 않는다. 여기서는 **뒷면이 보이면 자홍색**으로 칠해 뒤집힌 면을 눈과 숫자(BACKFACE px)로 잡는다.
- 'hk_emit' 머티리얼은 빛나게 그린다. 색 변환은 Standard(게임과 비슷한 생색).
- 여러 GLB 를 한 장에 줄줄이 붙인다(줄마다 이름·삼각형 수).
"""
import sys, math, argparse, os
import bpy
from mathutils import Vector

ap = argparse.ArgumentParser()
ap.add_argument('out')
ap.add_argument('glbs', nargs='+')
ap.add_argument('--views', type=int, default=3)
ap.add_argument('--size', type=int, default=360)
ap.add_argument('--elev', type=float, default=28.0)
ap.add_argument('--samples', type=int, default=10)
ap.add_argument('--ground', default='0.42,0.44,0.40')
ap.add_argument('--angles', default='')  # e.g. "20,150,270" degrees around; overrides --views
a = ap.parse_args(sys.argv[1:])
ground = tuple(float(x) for x in a.ground.split(','))

from PIL import Image, ImageDraw

rows = []
for path in a.glbs:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    sc = bpy.context.scene
    meshes = [o for o in sc.objects if o.type == 'MESH']
    tris = 0
    lo = Vector((1e9, 1e9, 1e9)); hi = Vector((-1e9, -1e9, -1e9))
    for o in meshes:
        me = o.data
        me.calc_loop_triangles(); tris += len(me.loop_triangles)
        for v in me.vertices:
            w = o.matrix_world @ v.co
            for k in range(3):
                lo[k] = min(lo[k], w[k]); hi[k] = max(hi[k], w[k])
    size = hi - lo; ctr = (lo + hi) / 2

    # 머티리얼 덮어쓰기: 버텍스 컬러 + 뒷면 자홍 / hk_emit 은 발광
    for mat in bpy.data.materials:
        try:
            mat.use_nodes = True
        except Exception:
            pass
        nt = mat.node_tree
        for nd in list(nt.nodes):
            nt.nodes.remove(nd)
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        attr = nt.nodes.new('ShaderNodeVertexColor')
        # 가져온 메시의 색 속성 이름을 찾는다
        nm = 'Color'
        for o in meshes:
            if o.data.color_attributes:
                nm = o.data.color_attributes[0].name
        attr.layer_name = nm
        geo = nt.nodes.new('ShaderNodeNewGeometry')
        mixs = nt.nodes.new('ShaderNodeMixShader')
        bad = nt.nodes.new('ShaderNodeEmission')
        bad.inputs['Color'].default_value = (1, 0, 1, 1); bad.inputs['Strength'].default_value = 1.0
        if mat.name.startswith('hk_emit'):
            front = nt.nodes.new('ShaderNodeEmission')
            front.inputs['Strength'].default_value = 1.6
            nt.links.new(attr.outputs['Color'], front.inputs['Color'])
            nt.links.new(front.outputs[0], mixs.inputs[1])
        else:
            front = nt.nodes.new('ShaderNodeBsdfDiffuse')
            nt.links.new(attr.outputs['Color'], front.inputs['Color'])
            nt.links.new(front.outputs[0], mixs.inputs[1])
        lpn = nt.nodes.new('ShaderNodeLightPath')   # 카메라가 직접 볼 때만 자홍 (주변을 물들이지 않게)
        mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'
        nt.links.new(geo.outputs['Backfacing'], mul.inputs[0])
        nt.links.new(lpn.outputs['Is Camera Ray'], mul.inputs[1])
        nt.links.new(mul.outputs[0], mixs.inputs[0])
        nt.links.new(bad.outputs[0], mixs.inputs[2])
        nt.links.new(mixs.outputs[0], out.inputs['Surface'])

    # 바닥
    R0 = max(size.x, size.y, size.z)
    gm = bpy.data.meshes.new('ground')
    g = R0 * 6
    gm.from_pydata([(-g, -g, -0.004), (g, -g, -0.004), (g, g, -0.004), (-g, g, -0.004)], [], [(0, 1, 2, 3)])
    go = bpy.data.objects.new('ground', gm); sc.collection.objects.link(go)
    gmat = bpy.data.materials.new('ground')
    try:
        gmat.use_nodes = True
    except Exception:
        pass
    nt = gmat.node_tree
    for nd in list(nt.nodes):
        nt.nodes.remove(nd)
    o_ = nt.nodes.new('ShaderNodeOutputMaterial'); d_ = nt.nodes.new('ShaderNodeBsdfDiffuse')
    d_.inputs['Color'].default_value = (*ground, 1)
    nt.links.new(d_.outputs[0], o_.inputs['Surface'])
    gm.materials.append(gmat)
    if lo.z < -0.5:  # 하늘에 거는 소품(원점이 중심)은 바닥을 치운다
        go.location.z = lo.z - R0

    world = bpy.data.worlds.new('w'); sc.world = world
    try:
        world.use_nodes = True
    except Exception:
        pass
    bg = world.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.62, 0.70, 0.82, 1); bg.inputs[1].default_value = 0.42
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 2.5; sun.angle = math.radians(3)
    so = bpy.data.objects.new('sun', sun); sc.collection.objects.link(so)
    so.rotation_euler = (math.radians(48), 0, math.radians(35))

    cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
    cam.lens = 60
    R = R0 * 2.5 + 0.01
    sc.render.engine = 'CYCLES'; sc.cycles.samples = a.samples; sc.cycles.device = 'CPU'
    try:
        sc.cycles.use_denoising = False
    except Exception:
        pass
    sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x = a.size; sc.render.resolution_y = int(a.size * 1.1)
    sc.render.image_settings.file_format = 'PNG'

    el = math.radians(a.elev)
    if a.angles:
        angs = [math.radians(float(x)) for x in a.angles.split(',')]
    else:
        angs = [math.radians(25) + 2 * math.pi * i / a.views for i in range(a.views)]
    ims = []
    bad_px = 0
    for i, ang in enumerate(angs):
        pos = Vector((ctr.x + R * math.cos(el) * math.sin(ang), ctr.y - R * math.cos(el) * math.cos(ang), ctr.z + R * math.sin(el)))
        co.location = pos
        co.rotation_euler = (ctr - pos).to_track_quat('-Z', 'Y').to_euler()
        p = f'{a.out}.tmp{i}.png'; sc.render.filepath = p
        bpy.ops.render.render(write_still=True)
        im = Image.open(p).convert('RGB'); os.remove(p)
        px = im.load()
        for y in range(0, im.height):
            for x in range(0, im.width):
                r, g_, b = px[x, y]
                if r > 215 and b > 215 and g_ < 70:
                    bad_px += 1
        ims.append(im)
    W = sum(im.width for im in ims); H = ims[0].height
    row = Image.new('RGB', (W, H + 18), (30, 30, 34)); x = 0
    for im in ims:
        row.paste(im, (x, 18)); x += im.width
    name = os.path.basename(path)
    label = '%s   tris %d   size(x,y,z-up) %.2f %.2f %.2f   BACKFACE px %d' % (name, tris, size.x, size.y, size.z, bad_px)
    ImageDraw.Draw(row).text((6, 3), label, fill=(255, 90, 255) if bad_px else (235, 235, 235))
    rows.append(row)
    print('CHECK', label)

W = max(r.width for r in rows); H = sum(r.height for r in rows)
sheet = Image.new('RGB', (W, H), (30, 30, 34)); y = 0
for r in rows:
    sheet.paste(r, (0, y)); y += r.height
sheet.save(a.out)
print('WROTE', a.out)
