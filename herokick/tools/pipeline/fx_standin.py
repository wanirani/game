#!/usr/bin/env python3
"""fx_standin.py — 플립북 대역(stand-in) 그림을 Blender(Cycles CPU)로 그린다 (FABLE_PLAN 3.3 · 5.1 의 5번).

페이블(일요일) 전까지 게임의 플립북 길(src/gfx/fx/flipbook.js)을 진짜 그림으로 시험하려고 쓴다. 검은 바탕 · 정사각 칸 · 16장.
결과는 프레임 PNG 폴더이고, --finish 면 img_finish.py flipbook 으로 tex/fx/<이름>_sheet.webp + flipbooks.json 항목까지 만든다.

쓰는 법 (herokick/ 에서):
  /opt/hk-venv/bin/python tools/pipeline/fx_standin.py --kind fire_burst --out tools/pipeline/.work/fx [--frames 16] [--size 288] [--samples 16]
  /opt/hk-venv/bin/python tools/pipeline/fx_standin.py --kind all --out tools/pipeline/.work/fx --finish [--assets DIR]
  /opt/hk-venv/bin/python tools/pipeline/fx_standin.py --list

종류 (이름 = flipbooks.json 의 이름 = flipbook.js 가 찾는 이름):
  fire_burst  불 원소 폭발 — 흰 핵 · 주황 불덩이 · 붉은 끝, 튀는 불티. 부피(Volume Emission). 그림판(카메라를 봄)
  dust        흙먼지 한 덩이 — 회색조, 밝기 = 짙기. 부피 산란 + 해. 먼지 풀의 입자 칸(점마다 수명으로 칸을 고름)
  imp_shock   충격파 땅 고리 — 위에서 본 흰 고리 + 안쪽 빛살. 면 발광. 그림판(땅에 눕힘)

- 그리는 크기(--size)는 칸(256)보다 크게 그리고 img_finish 가 줄인다(가장자리가 부드럽다). 프레임은 out/<이름>/f_00.png …
- 색은 'Standard' 보기 변환(필름 곡선 없음)이라 게임의 더하기 섞기에서 그대로 보인다.
- 일요일에 진짜 GIF 가 오면 이 대역은 같은 이름으로 덮어쓴다: python3 tools/pipeline/img_finish.py flipbook <받은.gif> --name fire_burst --grid 4x4
"""
import argparse, math, os, random, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
HK = os.path.abspath(os.path.join(HERE, '..', '..'))

KINDS = {
    'fire_burst': {'fps': 24, 'doc': '불 원소 폭발 (부피 발광 + 불티)'},
    'dust': {'fps': 16, 'doc': '흙먼지 한 덩이 (부피 산란, 회색조)'},
    'imp_shock': {'fps': 20, 'doc': '충격파 땅 고리 (위에서, 면 발광)'},
}


def parse(argv):
    ap = argparse.ArgumentParser(prog='fx_standin.py', description='플립북 대역 그림을 Blender 로 그린다 (검은 바탕, 정사각 칸).',
                                 formatter_class=argparse.RawDescriptionHelpFormatter, epilog='종류' + __doc__.split('종류', 1)[1])
    ap.add_argument('--kind', default='all', help='fire_burst | dust | imp_shock | all (쉼표로 여럿)')
    ap.add_argument('--out', default=os.path.join(HERE, '.work', 'fx'), help='프레임 폴더의 뿌리 (기본 tools/pipeline/.work/fx)')
    ap.add_argument('--frames', type=int, default=16)
    ap.add_argument('--size', type=int, default=288, help='그리는 한 변 px (칸 256 이상 — img_finish 가 줄인다)')
    ap.add_argument('--samples', type=int, default=16)
    ap.add_argument('--seed', type=int, default=7)
    ap.add_argument('--finish', action='store_true', help='그린 뒤 img_finish.py flipbook 으로 아틀라스 + flipbooks.json')
    ap.add_argument('--assets', default=os.path.join(HK, 'assets'), help='--finish 가 쓸 에셋 뿌리 (기본 herokick/assets)')
    ap.add_argument('--grid', default='4x4')
    ap.add_argument('--list', action='store_true', help='종류를 보이고 끝')
    return ap.parse_args(argv)


# ───────────────────────── Blender 공통 ─────────────────────────

def bpy_mod():
    import bpy  # noqa: E402 — --help · --list 는 Blender 없이 돈다
    return bpy


def reset_scene(bpy, size, samples, ortho, cam_loc, cam_rot, step_rate=3.0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    for k, v in (('use_denoising', False), ('use_adaptive_sampling', True), ('max_bounces', 2), ('volume_bounces', 0),
                 ('transparent_max_bounces', 2), ('volume_step_rate', step_rate), ('volume_max_steps', 192)):
        try:
            setattr(sc.cycles, k, v)
        except Exception:
            pass
    sc.render.resolution_x = sc.render.resolution_y = size
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = False
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGB'
    try:
        sc.view_settings.view_transform = 'Standard'
        sc.view_settings.look = 'None'
    except Exception:
        pass
    world = bpy.data.worlds.new('black')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    if bg:
        bg.inputs[0].default_value = (0, 0, 0, 1)
        bg.inputs[1].default_value = 0.0
    sc.world = world
    cam = bpy.data.cameras.new('cam')
    cam.type = 'ORTHO'
    cam.ortho_scale = ortho
    co = bpy.data.objects.new('cam', cam)
    sc.collection.objects.link(co)
    co.location = cam_loc
    co.rotation_euler = cam_rot
    sc.camera = co
    return sc


def node(nt, kind, **inputs):
    n = nt.nodes.new(kind)
    for k, v in inputs.items():
        if k.startswith('_'):
            setattr(n, k[1:], v)
        else:
            n.inputs[k].default_value = v
    return n


def math_node(nt, op, a=None, b=None, clamp=False):
    n = nt.nodes.new('ShaderNodeMath')
    n.operation = op
    n.use_clamp = clamp
    for i, v in enumerate((a, b)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            nt.links.new(v, n.inputs[i])
    return n


def link(nt, a, b):
    nt.links.new(a, b)


def ramp(nt, stops):
    r = nt.nodes.new('ShaderNodeValToRGB')
    el = r.color_ramp.elements
    while len(el) < len(stops):
        el.new(0.5)
    for e, (pos, col) in zip(el, stops):
        e.position = pos
        e.color = (*col, 1.0)
    return r


def new_material(bpy, name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    return m, nt, out


def sphere(bpy, sc, name, r, mat):
    import bmesh
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=12, radius=r)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    sc.collection.objects.link(o)
    o.data.materials.append(mat)
    return o


def smooth01(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def render_frames(bpy, sc, out_dir, frames, setter):
    os.makedirs(out_dir, exist_ok=True)
    for f in os.listdir(out_dir):
        if f.startswith('f_') and f.endswith('.png'):
            os.remove(os.path.join(out_dir, f))
    t0 = time.time()
    for i in range(frames):
        t = i / max(1, frames - 1)
        setter(t, i)
        sc.render.filepath = os.path.join(out_dir, 'f_%02d.png' % i)
        bpy.ops.render.render(write_still=True)
    print('  %d장 %.1f초 → %s' % (frames, time.time() - t0, out_dir))


# ───────────────────────── 종류 ─────────────────────────

def noise_field(nt, coord, scale, detail, rough, w_input=True):
    n = node(nt, 'ShaderNodeTexNoise', Scale=scale, Detail=detail, Roughness=rough)
    try:
        n.noise_dimensions = '4D'
    except Exception:
        pass
    link(nt, coord, n.inputs['Vector'])
    return n


def build_fire(bpy, a, out_dir):
    """부피 발광 불덩이: 밀도 = (R − 흔든 거리)/부드러움 × 침식, 색 = 열(가운데일수록 · 이를수록 뜨거움)"""
    sc = reset_scene(bpy, a.size, a.samples, 3.0, (0, -10, 0), (math.radians(90), 0, 0))
    m, nt, out = new_material(bpy, 'fire')
    tc = node(nt, 'ShaderNodeTexCoord')
    p = tc.outputs['Object']
    n1 = noise_field(nt, p, 1.25, 3.0, 0.62)
    n2 = noise_field(nt, p, 3.0, 2.0, 0.55)
    ln = node(nt, 'ShaderNodeVectorMath', _operation='LENGTH')
    link(nt, p, ln.inputs[0])
    wob = math_node(nt, 'SUBTRACT', n1.outputs['Fac'], 0.5)
    wob2 = math_node(nt, 'MULTIPLY', wob.outputs[0], 1.25)
    d = math_node(nt, 'ADD', ln.outputs['Value'], wob2.outputs[0])           # 흔든 거리
    rad = math_node(nt, 'SUBTRACT', 1.0, d.outputs[0])                       # R − d (R 은 inputs[0])
    soft = math_node(nt, 'DIVIDE', rad.outputs[0], 0.25, clamp=True)
    ero = math_node(nt, 'SUBTRACT', n2.outputs['Fac'], 0.3)                  # 침식 (inputs[1] 이 시간 따라 오른다)
    ero2 = math_node(nt, 'MULTIPLY', ero.outputs[0], 4.0, clamp=True)
    dens = math_node(nt, 'MULTIPLY', soft.outputs[0], ero2.outputs[0])
    heat0 = math_node(nt, 'DIVIDE', d.outputs[0], 1.0)                       # d / R
    heat1 = math_node(nt, 'SUBTRACT', 1.0, heat0.outputs[0], clamp=True)
    heat = math_node(nt, 'MULTIPLY', heat1.outputs[0], 1.0, clamp=True)      # × 식음
    cr = ramp(nt, [(0.0, (0.25, 0.015, 0.0)), (0.3, (1.0, 0.22, 0.01)), (0.62, (1.0, 0.62, 0.12)), (0.86, (1.0, 0.93, 0.62)), (1.0, (1.0, 1.0, 1.0))])
    link(nt, heat.outputs[0], cr.inputs['Fac'])
    em = node(nt, 'ShaderNodeEmission')
    link(nt, cr.outputs['Color'], em.inputs['Color'])
    st = math_node(nt, 'MULTIPLY', dens.outputs[0], 6.0)
    link(nt, st.outputs[0], em.inputs['Strength'])
    link(nt, em.outputs[0], out.inputs['Volume'])
    sphere(bpy, sc, 'fire', 1.45, m)

    # 불티: 길쭉한 발광 조각이 밖으로 난다
    rnd = random.Random(a.seed)
    sm, snt, sout = new_material(bpy, 'spark')
    sem = node(snt, 'ShaderNodeEmission', Strength=3.0)
    sem.inputs['Color'].default_value = (1.0, 0.82, 0.45, 1)
    link(snt, sem.outputs[0], sout.inputs['Surface'])
    sparks = []
    for k in range(30):
        th = rnd.uniform(0, math.pi * 2)
        ph = math.acos(rnd.uniform(-0.6, 1.0))
        dirv = (math.sin(ph) * math.cos(th), math.sin(ph) * math.sin(th) * 0.3, math.cos(ph))
        o = sphere(bpy, sc, 'sp%d' % k, 1.0, sm)
        sparks.append((o, dirv, rnd.uniform(0.65, 1.2), rnd.uniform(0.011, 0.02)))

    for nn in (n1, n2):
        nn.inputs['W'].default_value = 0.0

    def setter(t, i):
        e = smooth01(t / 0.55)
        R = 0.42 + 0.78 * e + 0.08 * t
        rad.inputs[0].default_value = R
        heat0.inputs[1].default_value = R
        n1.inputs['W'].default_value = t * 1.6
        n2.inputs['W'].default_value = t * 2.2
        ero.inputs[1].default_value = 0.22 + 0.6 * (t ** 1.2)
        heat.inputs[1].default_value = 1.35 - 0.85 * t
        st.inputs[1].default_value = 7.0 * (1.0 - 0.75 * t) + 6.0 * max(0.0, 1 - t / 0.15)
        for o, dv, sp, th in sparks:
            r = 0.35 + (1.65 * sp) * smooth01(t / 0.7)
            o.location = (dv[0] * r, dv[1] * r, dv[2] * r)
            ln_ = 0.1 + 0.26 * (1 - t)
            o.rotation_mode = 'QUATERNION'
            from mathutils import Vector
            o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector(dv))
            vis = 1.0 if t < 0.85 else max(0.0, (1 - t) / 0.15)
            o.scale = (th * vis, th * vis, ln_ * vis)
    render_frames(bpy, sc, out_dir, a.frames, setter)


def build_dust(bpy, a, out_dir):
    """흙먼지: 부피 산란을 해 하나로 비춘다. 밝기가 곧 짙기(먼지 풀은 밝기를 알파로 쓴다)"""
    sc = reset_scene(bpy, a.size, a.samples, 2.9, (0, -10, 0), (math.radians(90), 0, 0))
    m, nt, out = new_material(bpy, 'dust')
    tc = node(nt, 'ShaderNodeTexCoord')
    p = tc.outputs['Object']
    n1 = noise_field(nt, p, 1.1, 3.0, 0.6)
    n2 = noise_field(nt, p, 2.8, 3.0, 0.6)
    ln = node(nt, 'ShaderNodeVectorMath', _operation='LENGTH')
    link(nt, p, ln.inputs[0])
    wob = math_node(nt, 'SUBTRACT', n1.outputs['Fac'], 0.5)
    wob2 = math_node(nt, 'MULTIPLY', wob.outputs[0], 1.4)
    d = math_node(nt, 'ADD', ln.outputs['Value'], wob2.outputs[0])
    rad = math_node(nt, 'SUBTRACT', 1.0, d.outputs[0])
    soft = math_node(nt, 'DIVIDE', rad.outputs[0], 0.35, clamp=True)
    ero = math_node(nt, 'SUBTRACT', n2.outputs['Fac'], 0.3)
    ero2 = math_node(nt, 'MULTIPLY', ero.outputs[0], 3.0, clamp=True)
    dens = math_node(nt, 'MULTIPLY', soft.outputs[0], ero2.outputs[0])
    k = math_node(nt, 'MULTIPLY', dens.outputs[0], 6.0)
    vol = nt.nodes.new('ShaderNodeVolumePrincipled')
    vol.inputs['Color'].default_value = (0.92, 0.92, 0.92, 1)
    link(nt, k.outputs[0], vol.inputs['Density'])
    try:
        vol.inputs['Anisotropy'].default_value = 0.2
        vol.inputs['Emission Color'].default_value = (1, 1, 1, 1)
        fill = math_node(nt, 'MULTIPLY', dens.outputs[0], 0.12)
        link(nt, fill.outputs[0], vol.inputs['Emission Strength'])
    except Exception:
        fill = None
    link(nt, vol.outputs[0], out.inputs['Volume'])
    sphere(bpy, sc, 'dust', 1.45, m)
    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy = 6.5
    so = bpy.data.objects.new('sun', sun)
    sc.collection.objects.link(so)
    so.rotation_euler = (math.radians(35), math.radians(-35), 0)

    def setter(t, i):
        e = smooth01(t / 0.7)
        R = 0.5 + 0.62 * e
        rad.inputs[0].default_value = R
        n1.inputs['W'].default_value = t * 1.2
        n2.inputs['W'].default_value = t * 1.5
        ero.inputs[1].default_value = 0.22 + 0.4 * t
        k.inputs[1].default_value = 7.0 * (1 - 0.6 * t)
    render_frames(bpy, sc, out_dir, a.frames, setter)


def build_shock(bpy, a, out_dir):
    """충격파 땅 고리: 위에서 본 평면. 고리 = 반지름 R(t) 둘레의 띠(가장자리를 흔듦) + 안쪽 빛살 + 옅은 속"""
    sc = reset_scene(bpy, a.size, max(4, a.samples // 3), 2.0, (0, 0, 10), (0, 0, 0))
    m, nt, out = new_material(bpy, 'shock')
    tc = node(nt, 'ShaderNodeTexCoord')
    p = tc.outputs['Object']
    sep = node(nt, 'ShaderNodeSeparateXYZ')
    link(nt, p, sep.inputs[0])
    ln = node(nt, 'ShaderNodeVectorMath', _operation='LENGTH')
    link(nt, p, ln.inputs[0])
    nz = noise_field(nt, p, 5.0, 4.0, 0.6)
    wob = math_node(nt, 'SUBTRACT', nz.outputs['Fac'], 0.5)
    wob2 = math_node(nt, 'MULTIPLY', wob.outputs[0], 0.12)
    r = math_node(nt, 'ADD', ln.outputs['Value'], wob2.outputs[0])
    dr = math_node(nt, 'SUBTRACT', r.outputs[0], 0.5)                         # r − R
    adr = math_node(nt, 'ABSOLUTE', dr.outputs[0])
    band0 = math_node(nt, 'DIVIDE', adr.outputs[0], 0.05)                     # / 띠 너비
    band1 = math_node(nt, 'SUBTRACT', 1.0, band0.outputs[0], clamp=True)
    band = math_node(nt, 'POWER', band1.outputs[0], 1.6)
    # 안쪽 빛살: 각도로 늘인 잡음
    ang = math_node(nt, 'ARCTAN2', sep.outputs['Y'], sep.outputs['X'])
    cv = node(nt, 'ShaderNodeCombineXYZ')
    angs = math_node(nt, 'MULTIPLY', ang.outputs[0], 3.0)
    link(nt, angs.outputs[0], cv.inputs['X'])
    rs = math_node(nt, 'MULTIPLY', ln.outputs['Value'], 0.6)
    link(nt, rs.outputs[0], cv.inputs['Y'])
    nr = noise_field(nt, cv.outputs[0], 2.2, 3.0, 0.5)
    ray0 = math_node(nt, 'SUBTRACT', nr.outputs['Fac'], 0.52)
    ray1 = math_node(nt, 'MULTIPLY', ray0.outputs[0], 5.0, clamp=True)
    inside0 = math_node(nt, 'DIVIDE', r.outputs[0], 0.5)                     # r / R
    inside = math_node(nt, 'SUBTRACT', 1.0, inside0.outputs[0], clamp=True)
    insq = math_node(nt, 'POWER', inside.outputs[0], 0.6)
    rays = math_node(nt, 'MULTIPLY', ray1.outputs[0], insq.outputs[0])
    fillk = math_node(nt, 'MULTIPLY', inside.outputs[0], 0.25)
    sum1 = math_node(nt, 'MULTIPLY', rays.outputs[0], 0.3)
    sum2 = math_node(nt, 'ADD', band.outputs[0], sum1.outputs[0])
    sum3 = math_node(nt, 'ADD', sum2.outputs[0], fillk.outputs[0])
    strength = math_node(nt, 'MULTIPLY', sum3.outputs[0], 1.0)
    em = node(nt, 'ShaderNodeEmission')
    em.inputs['Color'].default_value = (1.0, 0.97, 0.9, 1)
    link(nt, strength.outputs[0], em.inputs['Strength'])
    link(nt, em.outputs[0], out.inputs['Surface'])
    me = bpy.data.meshes.new('plane')
    me.from_pydata([(-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0)], [], [(0, 1, 2, 3)])
    o = bpy.data.objects.new('plane', me)
    sc.collection.objects.link(o)
    me.materials.append(m)

    def setter(t, i):
        R = 0.08 + 0.78 * (1 - (1 - t) ** 2.2)
        dr.inputs[1].default_value = R
        inside0.inputs[1].default_value = max(0.05, R)
        band0.inputs[1].default_value = 0.035 + 0.06 * t
        nz.inputs['W'].default_value = t * 1.5
        nr.inputs['W'].default_value = t * 0.8
        fillk.inputs[1].default_value = 0.35 * (1 - t) ** 2
        strength.inputs[1].default_value = 2.2 * (1 - t) ** 1.1 + (0.8 if i == 0 else 0)
    render_frames(bpy, sc, out_dir, a.frames, setter)


BUILDERS = {'fire_burst': build_fire, 'dust': build_dust, 'imp_shock': build_shock}


def finish(a, name, frames_dir):
    cmd = ['python3', os.path.join(HERE, 'img_finish.py'), 'flipbook', frames_dir, '--name', name, '--grid', a.grid,
           '--frames', str(a.frames), '--fps', str(KINDS[name]['fps']), '--assets', a.assets]
    print('  $', ' '.join(cmd))
    r = subprocess.run(cmd)
    if r.returncode:
        raise SystemExit('img_finish 가 실패했습니다 (%s)' % name)


def main():
    a = parse(sys.argv[1:])
    if a.list:
        for k, v in KINDS.items():
            print('%-11s %2d fps  %s' % (k, v['fps'], v['doc']))
        return
    kinds = list(KINDS) if a.kind == 'all' else [k.strip() for k in a.kind.split(',') if k.strip()]
    bad = [k for k in kinds if k not in KINDS]
    if bad:
        raise SystemExit('모르는 종류: %s (있는 것: %s)' % (', '.join(bad), ', '.join(KINDS)))
    bpy = bpy_mod()
    for k in kinds:
        out_dir = os.path.join(os.path.abspath(a.out), k)
        print('[fx_standin] %s — %s' % (k, KINDS[k]['doc']))
        BUILDERS[k](bpy, a, out_dir)
        if a.finish:
            finish(a, k, out_dir)


if __name__ == '__main__':
    main()
