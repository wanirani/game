#!/usr/bin/env python3
"""blender_clean.py — 리깅 전 정지 모델(Tripo 결과)을 Blender(bpy)로 다듬는다 (FABLE_PLAN 5.1-9, ARCHITECTURE 13.3).

    /opt/hk-venv/bin/python tools/pipeline/blender_clean.py <in.glb> <out.glb> [--max-tris 15000] [--target-tris 14000]
        [--min-island 0.002] [--merge 1e-5] [--report out.json]

하는 일 (차례대로):
  1. 메시를 모두 한 덩어리로 합치고 변환을 굽는다 (노드의 회전 · 크기를 정점에)
  2. 겹친 정점 합치기 (상자 대각선 × --merge), 떨어진 점 · 선 지우기
  3. 작은 섬 지우기: 면 수가 전체의 --min-island 보다 적은 떨어진 조각 (부유 파편)
  4. 삼각형으로 나누고, 삼각형이 --max-tris 를 넘으면 --target-tris 로 줄인다 (Decimate collapse, UV 경계 보존)
  5. 재질은 하나(첫 재질)로, 그림은 원래 형식 그대로 GLB 에 넣어 내보낸다 (+Y 위, 미터)
방향 맞추기(앞 = +Z, 발 = y 0)는 이 뒤에 tools/pipeline/lib/orient.mjs 가 한다. 텍스처 명도 검사 · 고치기는 albedo.py.
표준 출력 마지막 줄은 CLEAN {json} (run_team.mjs 가 읽는다).
"""
import sys, json, argparse, os
import bpy, bmesh

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('inp'); ap.add_argument('out')
ap.add_argument('--max-tris', type=int, default=15000)
ap.add_argument('--target-tris', type=int, default=14000)
ap.add_argument('--min-island', type=float, default=0.002)
ap.add_argument('--merge', type=float, default=1e-5)
ap.add_argument('--report')
a = ap.parse_args(sys.argv[1:])

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a.inp)
sc = bpy.context.scene
meshes = [o for o in sc.objects if o.type == 'MESH']
if not meshes:
    print('CLEAN ' + json.dumps({'ok': False, 'error': '메시가 없음'})); sys.exit(1)
rep = {'ok': True, 'meshesIn': len(meshes), 'armatures': sum(1 for o in sc.objects if o.type == 'ARMATURE')}
if rep['armatures']:
    rep['warning'] = '뼈대가 든 파일 — 이 도구는 리깅 전 정지 모델용 (뼈대는 버린다)'

bpy.ops.object.select_all(action='DESELECT')
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
for o in list(sc.objects):     # 부모 노드의 변환까지 메시에 굽는다
    if o.type == 'MESH' and o.parent:
        mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
if len(meshes) > 1:
    bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
for o in list(sc.objects):
    if o is not ob:
        bpy.data.objects.remove(o, do_unlink=True)
me = ob.data
while len(me.materials) > 1:
    me.materials.pop(index=len(me.materials) - 1)

bm = bmesh.new(); bm.from_mesh(me)
bmesh.ops.triangulate(bm, faces=bm.faces[:])
rep['trisIn'] = len(bm.faces)
xs = [v.co for v in bm.verts]
lo = [min(c[k] for c in xs) for k in range(3)]; hi = [max(c[k] for c in xs) for k in range(3)]
diag = sum((hi[k] - lo[k]) ** 2 for k in range(3)) ** 0.5
n0 = len(bm.verts)
bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=max(1e-7, diag * a.merge))
rep['mergedVerts'] = n0 - len(bm.verts)
loose_v = [v for v in bm.verts if not v.link_faces]
loose_e = [e for e in bm.edges if not e.link_faces]
bmesh.ops.delete(bm, geom=loose_e, context='EDGES'); bmesh.ops.delete(bm, geom=[v for v in loose_v if v.is_valid], context='VERTS')
rep['looseRemoved'] = len(loose_v) + len(loose_e)

# 섬 나누기 (면 이웃 따라가기)
bm.faces.ensure_lookup_table()
seen = set(); islands = []
for f in bm.faces:
    if f.index in seen:
        continue
    stack = [f]; comp = []; seen.add(f.index)
    while stack:
        g = stack.pop(); comp.append(g)
        for e in g.edges:
            for h in e.link_faces:
                if h.index not in seen:
                    seen.add(h.index); stack.append(h)
    islands.append(comp)
total = len(bm.faces)
small = [c for c in islands if len(c) < total * a.min_island]
rep['islands'] = len(islands); rep['islandsRemoved'] = len(small); rep['islandFacesRemoved'] = sum(len(c) for c in small)
if small:
    bmesh.ops.delete(bm, geom=[f for c in small for f in c], context='FACES')
bm.to_mesh(me); bm.free()

tris = len(me.polygons)
rep['trisAfterClean'] = tris
if tris > a.max_tris:
    m = ob.modifiers.new('dec', 'DECIMATE'); m.decimate_type = 'COLLAPSE'; m.ratio = a.target_tris / tris
    m.use_collapse_triangulate = True
    try:
        m.delimit = {'UV', 'SEAM'}
    except Exception:
        pass
    bpy.ops.object.modifier_apply(modifier=m.name)
    rep['decimated'] = True
me.calc_loop_triangles()
rep['trisOut'] = len(me.loop_triangles)
bb = [ob.matrix_world @ v.co for v in me.vertices]
rep['size'] = [round(max(v[k] for v in bb) - min(v[k] for v in bb), 4) for k in range(3)]   # Blender 축 (z 위)

os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
kw = dict(filepath=a.out, export_format='GLB', export_yup=True, export_apply=True, export_animations=False, export_skins=False,
          export_materials='EXPORT', export_image_format='AUTO', export_extras=False, export_cameras=False, export_lights=False, use_selection=False)
try:
    bpy.ops.export_scene.gltf(**kw)
except TypeError:
    for k in ['export_lights', 'export_cameras', 'export_extras']:
        kw.pop(k, None)
    bpy.ops.export_scene.gltf(**kw)
rep['bytes'] = os.path.getsize(a.out)
rep['ok'] = rep['trisOut'] <= a.max_tris
if a.report:
    json.dump(rep, open(a.report, 'w'), ensure_ascii=False, indent=1)
print('CLEAN ' + json.dumps(rep, ensure_ascii=False))
