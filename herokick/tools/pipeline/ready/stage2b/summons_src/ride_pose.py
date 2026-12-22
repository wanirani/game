"""ride_pose.py — 말 탄 자세: 쉬는 자세(rest)에서 뼈마다 '게임 축(x 왼쪽·y 위·z 앞)으로 이만큼 돌린다' (부모부터 차례로, 도).
shot.py --extra 로 부른다. 환경값: HERO, SEATY(엉덩이 뼈 높이), SEATZ. 이 표를 코드로 옮기면 된다."""
import os
POSE = [('Hips', 'x', 8), ('Spine', 'x', 6), ('Spine01', 'x', 6), ('Spine02', 'x', 4), ('neck', 'x', -8), ('Head', 'x', -8),
        ('LeftUpLeg', 'x', -58), ('LeftUpLeg', 'z', 36), ('RightUpLeg', 'x', -58), ('RightUpLeg', 'z', -36), ('LeftLeg', 'x', 72), ('RightLeg', 'x', 72), ('LeftFoot', 'x', -16), ('RightFoot', 'x', -16)]
ARMS = [('LeftArm', 'y', -62), ('LeftArm', 'x', 34), ('LeftForeArm', 'x', -40), ('RightArm', 'y', 70), ('RightArm', 'x', -52), ('RightForeArm', 'x', -12)]
from mathutils import Matrix as Mx
before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath='/home/user/game/herokick/assets/heroes/' + os.environ['HERO'] + '.glb'); new = set(bpy.data.objects) - before
arm = [o for o in new if o.type == 'ARMATURE'][0]; arm.animation_data_clear(); pb = arm.pose.bones; low = {b.name.lower(): b.name for b in pb}
for b in pb: b.matrix_basis = Mx.Identity(4)
bpy.context.view_layer.update(); AX = {'x': Vector((1, 0, 0)), 'y': Vector((0, 0, 1)), 'z': Vector((0, -1, 0))}
def turn(n, ax, dg):
    n = low.get(n.lower())
    if not n: print('no bone', n); return
    b = pb[n]; M = arm.matrix_world @ b.matrix; h = M.to_translation(); b.matrix = arm.matrix_world.inverted() @ (Mx.Translation(h) @ Mx.Rotation(math.radians(dg), 4, AX[ax]) @ Mx.Translation(-h) @ M); bpy.context.view_layer.update()
for p in POSE + ARMS: turn(*p)
top = arm
while top.parent: top = top.parent
hp = (arm.matrix_world @ pb[low['hips']].matrix).to_translation(); d = Vector((0, -float(os.environ.get('SEATZ', '-.09')) - hp.y, float(os.environ.get('SEATY', '1.78')) - hp.z)); top.location += d; bpy.context.view_layer.update()
print('RIDER', os.environ['HERO'], 'moved up', round(d.z, 3), 'forward', round(-d.y, 3), 'bones', [b.name for b in pb][:26], {n: [round(x, 2) for x in (arm.matrix_world @ pb[low[n]].head)] for n in ('hips', 'leftfoot', 'rightfoot', 'lefthand', 'righthand')})
