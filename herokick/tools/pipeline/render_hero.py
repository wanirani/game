#!/usr/bin/env python3
"""render_hero.py — 영웅 GLB 를 Blender(bpy, Cycles CPU)로 찍는다: 팀 확인 그림의 4방향 판과, 시험용 대역 2D 그림.

    /opt/hk-venv/bin/python tools/pipeline/render_hero.py <hero.glb> <out.png> --mode views4|portrait|cutin|full|design
        [--size 1024x1024] [--bg #RRGGBB|transparent] [--bg2 #RRGGBB] [--frame N] [--samples 16] [--yaw 0]

- views4   앞 · 왼 · 뒤 · 오른 (PIPELINE ⑦ 의 4방향과 같은 차례), 메시 상자에 꼭 맞춘 직교 카메라. 칸 360×480 → 1440×480. 회색 바탕.
- portrait 머리 · 어깨 가까이 (팀 색 대각선 바탕이 기본) — 초상 대역
- cutin    아래에서 올려 본 3/4 각도, 인물이 오른쪽 1/3, 투명 바탕 — 컷인 대역 (--frame 으로 덤 클립의 한 순간)
- full     전신 3:4, 투명 바탕 — 선택 화면 전신 그림 대역
- design   정면 A자세, 밝은 회색 바탕 3:4 — 디자인 그림 대역
메시만 재서(뼈 · 빈 노드 제외) 카메라를 맞춘다. 표준 출력 마지막 줄: RENDER <out> <w>x<h> tris=<n> height=<m>.
이 그림들은 Higgsfield 그림이 오기 전의 '대역'이다 — 파이프라인 시험과 확인 그림의 빈칸 메우기에만 쓴다.
"""
import sys, math, argparse, os
import bpy
from mathutils import Vector

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('inp'); ap.add_argument('out')
ap.add_argument('--mode', default='views4', choices=['views4', 'portrait', 'cutin', 'full', 'design'])
ap.add_argument('--size', default=None, help='WxH')
ap.add_argument('--bg', default=None, help='#RRGGBB 또는 transparent')
ap.add_argument('--bg2', default=None, help='portrait 대각선 바탕의 둘째 색')
ap.add_argument('--frame', type=int, default=None)
ap.add_argument('--samples', type=int, default=16)
ap.add_argument('--yaw', type=float, default=None, help='도 (0 = 정면)')
a = ap.parse_args(sys.argv[1:])

DEFAULTS = {
    'views4': ((360, 480), '#3A3D45'), 'portrait': ((1024, 1024), '#1C3F94'), 'cutin': ((1600, 900), 'transparent'),
    'full': ((960, 1280), 'transparent'), 'design': ((900, 1200), '#D9DBDF'),
}
size = tuple(int(v) for v in a.size.lower().split('x')) if a.size else DEFAULTS[a.mode][0]
bgc = a.bg or DEFAULTS[a.mode][1]

def hex_lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a.inp)
sc = bpy.context.scene
if a.frame is not None:
    sc.frame_set(a.frame)
else:
    # 덤 클립이 첫 프레임 자세를 입히지 않게 쉬는 자세로 (A자세)
    for o in sc.objects:
        if o.type == 'ARMATURE' and o.animation_data:
            o.animation_data.action = None
            for pb in o.pose.bones:
                pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0); pb.rotation_euler = (0, 0, 0); pb.scale = (1, 1, 1)
bpy.context.view_layer.update()

# 가져오기가 뼈 모양으로 만든 도형(Icosphere 등)은 빼고 진짜 메시만
shapes = {pb.custom_shape for o in sc.objects if o.type == 'ARMATURE' for pb in o.pose.bones if pb.custom_shape}
for o in shapes:
    o.hide_render = True
meshes = [o for o in sc.objects if o.type == 'MESH' and o not in shapes and not o.hide_render]
dg = bpy.context.evaluated_depsgraph_get()
lo = Vector((1e9, 1e9, 1e9)); hi = Vector((-1e9, -1e9, -1e9)); tris = 0
for o in meshes:
    ev = o.evaluated_get(dg); me = ev.to_mesh(); me.calc_loop_triangles(); tris += len(me.loop_triangles)
    for v in me.vertices:
        w = ev.matrix_world @ v.co
        for k in range(3):
            lo[k] = min(lo[k], w[k]); hi[k] = max(hi[k], w[k])
    ev.to_mesh_clear()
dim = hi - lo; ctr = (lo + hi) / 2; H = dim.z

# 빛: 따뜻한 주광 + 차가운 보조광 + 뒤 림라이트 (FABLE 2.1 게임 조명과 같은 짜임)
world = bpy.data.worlds.new('w'); sc.world = world
try:
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.42, 0.44, 0.48, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.55
except Exception:
    pass
def light(name, kind, energy, rot, color):
    L = bpy.data.lights.new(name, kind); L.energy = energy; L.color = color
    o = bpy.data.objects.new(name, L); sc.collection.objects.link(o); o.rotation_euler = [math.radians(v) for v in rot]
    return o
light('key', 'SUN', 3.2, (52, 0, 35), (1.0, 0.93, 0.84))
light('fill', 'SUN', 1.1, (65, 0, -60), (0.78, 0.86, 1.0))
light('rim', 'SUN', 3.5, (-60, 0, 180), (1.0, 0.95, 0.9))

cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.samples = a.samples; sc.cycles.device = 'CPU'
try:
    sc.cycles.use_denoising = False
except Exception:
    pass
sc.view_settings.view_transform = 'Standard'
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGBA'

def aim(pos, target):
    co.location = pos
    co.rotation_euler = (target - pos).to_track_quat('-Z', 'Y').to_euler()

def render(path, w, h, transparent):
    sc.render.resolution_x = w; sc.render.resolution_y = h; sc.render.film_transparent = transparent
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)

def front_dir(yaw_deg):
    # glTF 의 앞(+Z) = Blender 의 -Y. 카메라는 앞쪽(-Y)에서 본다. yaw 는 모델 기준 왼쪽(+X)으로 돈다
    t = math.radians(yaw_deg)
    return Vector((math.sin(t), -math.cos(t), 0))

from PIL import Image, ImageDraw
tmp = a.out + '.tmp.png'
transparent = bgc == 'transparent'

if a.mode == 'views4':
    cam.type = 'ORTHO'; w, h = size
    cam.ortho_scale = max(H * 1.08, dim.x * 1.08 * h / w, dim.y * 1.08 * h / w)
    tiles = []
    for i, yaw in enumerate([0, 90, 180, 270]):
        d = front_dir(yaw)
        aim(ctr + d * (max(dim) * 3 + 1) + Vector((0, 0, 0)), ctr)
        p = '%s.v%d.png' % (a.out, i); render(p, w, h, True); tiles.append(p)
    sheet = Image.new('RGBA', (w * 4, h), tuple(int(v * 255) for v in [0.227, 0.239, 0.271]) + (255,))
    for i, p in enumerate(tiles):
        sheet.alpha_composite(Image.open(p).convert('RGBA'), (i * w, 0)); os.remove(p)
    sheet.convert('RGB').save(a.out)
else:
    w, h = size
    cam.type = 'PERSP'
    if a.mode == 'portrait':
        cam.lens = 85
        yaw = 22 if a.yaw is None else a.yaw
        target = Vector((ctr.x, ctr.y, lo.z + H * 0.86))
        dist = H * 0.36 / (2 * math.tan(cam.angle / 2)) * 1.0
        aim(target + front_dir(yaw) * dist + Vector((0, 0, H * 0.02)), target)
    elif a.mode == 'cutin':
        cam.lens = 35
        yaw = 35 if a.yaw is None else a.yaw
        target = Vector((ctr.x, ctr.y, lo.z + H * 0.66))
        dist = H * 0.72 / (2 * math.tan(cam.angle / 2) * (h / w if w > h else 1))
        pos = target + front_dir(yaw) * dist + Vector((0, 0, -H * 0.18))
        aim(pos, target)
        co.data.shift_x = -0.17   # 인물이 오른쪽 1/3 에 오게
    elif a.mode == 'full':
        cam.lens = 70
        yaw = 15 if a.yaw is None else a.yaw
        target = Vector((ctr.x, ctr.y, lo.z + H * 0.5))
        dist = H * 1.12 / (2 * math.tan(cam.angle / 2)) / (h / max(w, h))
        aim(target + front_dir(yaw) * dist, target)
    else:  # design
        cam.type = 'ORTHO'; cam.ortho_scale = max(H, dim.x * h / w) * 1.12
        aim(ctr + front_dir(0) * (max(dim) * 3 + 1), ctr)
    render(tmp, w, h, True)
    im = Image.open(tmp).convert('RGBA'); os.remove(tmp)
    if transparent:
        im.save(a.out)
    else:
        c1 = tuple(int(v) for v in bytes.fromhex(bgc.lstrip('#')))
        c2 = tuple(int(v) for v in bytes.fromhex((a.bg2 or bgc).lstrip('#')))
        bg = Image.new('RGBA', (w, h), c1 + (255,))
        if a.bg2:   # 대각선 그러데이션 (src/ui/portrait.js 의 그려 낸 초상과 같은 방향)
            dr = ImageDraw.Draw(bg)
            for i in range(w + h):
                t = i / (w + h); col = tuple(round(c1[k] + (c2[k] - c1[k]) * t) for k in range(3)) + (255,)
                dr.line([(i, 0), (0, i)], fill=col, width=2)
        bg.alpha_composite(im)
        bg.convert('RGB').save(a.out)
print('RENDER %s %dx%d tris=%d height=%.3f' % (a.out, *Image.open(a.out).size, tris, H))
