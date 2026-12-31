#!/usr/bin/env python3
"""albedo.py — GLB 의 바탕색(albedo) 그림이 FABLE_PLAN 2.1 의 텍스처 규칙(명도 20% 아래 검정 · 순백 금지)을 지키는지 재고 고친다.

    python3 tools/pipeline/albedo.py check <in.glb> [--json] [--mask out.png]
    python3 tools/pipeline/albedo.py fix <in.glb> <out.glb> [--json] [--preview before_after.png] [--jpeg 92]

- 재는 곳: 메시의 UV 가 실제로 덮는 텍셀만 (UV 삼각형을 그려 만든 가림판). 아틀라스의 빈 바탕은 세지 않는다.
- 어두움: HSV 명도 V < darkV(0.20) 인 텍셀의 몫이 maxDarkFrac(3%) 를 넘으면 실패. 순백: V > 0.98 이고 채도 < 0.05 인 몫이 1% 를 넘으면 실패.
  (값은 tools/pipeline/asset_specs.json 의 hero.albedo)
- 고치기: 색상 · 채도는 그대로 두고 명도만 들어 올린다 — V < knee(0.35) 구간을 [0.20, 0.35] 로 부드럽게 눌러 담는다 (V=0 → 0.20, V=knee 는 그대로, 단조 증가).
  순백은 V 0.94 로 낮춘다. 고친 그림은 PNG(또는 --jpeg Q 이면 JPEG)로 GLB 에 다시 넣는다 (나머지 데이터는 손대지 않는다 — 뼈 · 클립 · 스킨 그대로).
  게임용 압축(WebP 1024)은 그 뒤 pack.mjs 가 한다.
표준 출력 마지막 줄: ALBEDO {json}.
"""
import argparse, io, json, os, struct, sys

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
RULE = json.load(open(os.path.join(HERE, 'asset_specs.json'), encoding='utf-8'))['hero']['albedo']
COMP = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NUM = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
NORM = {5120: 127.0, 5121: 255.0, 5122: 32767.0, 5123: 65535.0}

def read_glb(path):
    b = open(path, 'rb').read()
    if b[:4] != b'glTF':
        raise SystemExit('GLB 가 아닙니다: ' + path)
    off, js, bin_ = 12, None, b''
    while off + 8 <= len(b):
        ln, ty = struct.unpack_from('<II', b, off)
        chunk = b[off + 8: off + 8 + ln]
        if ty == 0x4E4F534A:
            js = json.loads(chunk.decode('utf-8'))
        elif ty == 0x004E4942 and not bin_:
            bin_ = chunk
        off += 8 + ln
    return js, bytearray(bin_)

def write_glb(path, js, bin_):
    jb = json.dumps(js, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
    jb += b' ' * ((4 - len(jb) % 4) % 4)
    bb = bytes(bin_) + b'\0' * ((4 - len(bin_) % 4) % 4)
    total = 12 + 8 + len(jb) + 8 + len(bb)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total))
        f.write(struct.pack('<II', len(jb), 0x4E4F534A)); f.write(jb)
        f.write(struct.pack('<II', len(bb), 0x004E4942)); f.write(bb)
    return total

def accessor(js, bin_, i):
    a = js['accessors'][i]; bv = js['bufferViews'][a['bufferView']]
    dt = np.dtype(COMP[a['componentType']]); n = NUM[a['type']]
    base = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = bv.get('byteStride') or dt.itemsize * n
    raw = np.frombuffer(bytes(bin_), dtype=np.uint8, count=stride * (a['count'] - 1) + dt.itemsize * n, offset=base)
    rows = np.lib.stride_tricks.as_strided(raw, shape=(a['count'], dt.itemsize * n), strides=(stride, 1)).copy()
    out = rows.view(dt).reshape(a['count'], n).astype(np.float64)
    if a.get('normalized') and a['componentType'] in NORM:
        out = np.maximum(out / NORM[a['componentType']], -1.0)
    return out

def find_texture(js):
    """첫 프림의 baseColorTexture → (image 번호, uv 접근자, 색인 접근자)"""
    for m in js.get('meshes', []):
        for p in m['primitives']:
            mat = js['materials'][p['material']] if p.get('material') is not None else {}
            t = mat.get('pbrMetallicRoughness', {}).get('baseColorTexture')
            if t is None:
                continue
            tex = js['textures'][t['index']]
            src = tex.get('source', tex.get('extensions', {}).get('EXT_texture_webp', {}).get('source'))
            return src, p['attributes'].get('TEXCOORD_0'), p.get('indices')
    return None, None, None

def image_bytes(js, bin_, idx):
    im = js['images'][idx]
    bv = js['bufferViews'][im['bufferView']]
    o = bv.get('byteOffset', 0)
    return bytes(bin_[o:o + bv['byteLength']]), im.get('mimeType', '')

def uv_mask(js, bin_, uv_i, idx_i, size):
    W, H = size
    s = 1024 / max(W, H)
    mw, mh = max(1, round(W * s)), max(1, round(H * s))
    mask = Image.new('L', (mw, mh), 0)
    if uv_i is None:
        return np.ones((H, W), bool)
    uv = accessor(js, bin_, uv_i)
    tri = accessor(js, bin_, idx_i).astype(np.int64).reshape(-1, 3) if idx_i is not None else np.arange(len(uv)).reshape(-1, 3)
    d = ImageDraw.Draw(mask)
    px = np.stack([(uv[:, 0] % 1.0) * mw, (uv[:, 1] % 1.0) * mh], axis=1)   # glTF 의 UV 원점은 그림의 왼쪽 위
    for t in tri:
        d.polygon([tuple(px[t[0]]), tuple(px[t[1]]), tuple(px[t[2]])], fill=255)
    return np.asarray(mask.resize((W, H), Image.NEAREST)) > 0

def hsv_v_s(rgb):
    mx = rgb.max(axis=-1); mn = rgb.min(axis=-1)
    s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    return mx, s

def measure(rgb, mask):
    v, s = hsv_v_s(rgb)
    cov = mask.sum()
    dark = ((v < RULE['darkV']) & mask).sum() / max(1, cov)
    white = ((v > RULE['whiteV']) & (s < RULE['whiteS']) & mask).sum() / max(1, cov)
    vm = v[mask]
    return {
        'coverage': round(float(cov) / mask.size, 4), 'darkFrac': round(float(dark), 4), 'whiteFrac': round(float(white), 4),
        'vP05': round(float(np.percentile(vm, 5)), 3) if vm.size else None, 'vMedian': round(float(np.median(vm)), 3) if vm.size else None,
        'ok': bool(dark <= RULE['maxDarkFrac'] and white <= RULE['maxWhiteFrac']),
    }

def lift(rgb):
    v, s = hsv_v_s(rgb)
    lo, knee = RULE['darkV'], RULE['liftKnee']
    t = np.clip(v / knee, 0, 1)
    v2 = np.where(v < knee, lo + (knee - lo) * t, v)                 # V=0 → lo, V=knee → knee (곧은 선: 어두운 곳 안의 대비를 지킨다)
    scale = np.where(v > 1e-4, v2 / np.maximum(v, 1e-4), 0)
    out = rgb * scale[..., None]
    zero = v <= 1e-4
    out[zero] = lo                                                    # 완전 검정은 중성 회색 lo
    hot = (v > RULE['whiteV']) & (s < RULE['whiteS'])
    out[hot] = out[hot] * (0.94 / np.maximum(v[hot], 1e-4))[..., None]
    return np.clip(out, 0, 1)

def run(a):
    js, bin_ = read_glb(a.inp)
    img_i, uv_i, idx_i = find_texture(js)
    if img_i is None:
        rep = {'ok': True, 'skipped': '바탕색 그림 없음 (꼭짓점 색 · 단색 재질)'}
        print('ALBEDO ' + json.dumps(rep, ensure_ascii=False)); return rep
    data, mime = image_bytes(js, bin_, img_i)
    im = Image.open(io.BytesIO(data)); im.load()
    has_alpha = im.mode in ('RGBA', 'LA')
    rgba = np.asarray(im.convert('RGBA')).astype(np.float64) / 255.0
    rgb = rgba[..., :3]
    mask = uv_mask(js, bin_, uv_i, idx_i, im.size)
    before = measure(rgb, mask)
    rep = {'image': '%dx%d %s' % (im.size[0], im.size[1], mime), 'before': before, 'ok': before['ok'], 'rule': 'V<%.2f ≤ %d%% · 순백 ≤ %d%%' % (RULE['darkV'], RULE['maxDarkFrac'] * 100, RULE['maxWhiteFrac'] * 100)}
    if a.mask:
        Image.fromarray((mask * 255).astype(np.uint8)).save(a.mask)
    if a.cmd == 'fix':
        if before['ok'] and not a.force:
            rep['fixed'] = False
            if os.path.abspath(a.inp) != os.path.abspath(a.out):
                open(a.out, 'wb').write(open(a.inp, 'rb').read())
        else:
            rgb2 = lift(rgb)
            after = measure(rgb2, mask)
            out = np.concatenate([rgb2, rgba[..., 3:4]], axis=-1) if has_alpha else rgb2
            pim = Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGBA' if has_alpha else 'RGB')
            buf = io.BytesIO()
            if a.jpeg and not has_alpha:
                pim.save(buf, 'JPEG', quality=a.jpeg, subsampling=0); mime_out = 'image/jpeg'
            else:
                pim.save(buf, 'PNG', optimize=False); mime_out = 'image/png'
            png = buf.getvalue()
            pad = (4 - len(bin_) % 4) % 4
            bin_ += b'\0' * pad
            off = len(bin_); bin_ += png
            js['bufferViews'].append({'buffer': 0, 'byteOffset': off, 'byteLength': len(png)})
            js['images'][img_i] = {'bufferView': len(js['bufferViews']) - 1, 'mimeType': mime_out, 'name': js['images'][img_i].get('name', 'albedo') }
            # PNG 로 바꿨으므로 WebP 확장으로만 가리키던 텍스처는 보통 source 로 되돌린다
            for t in js.get('textures', []):
                ext = t.get('extensions', {}).get('EXT_texture_webp')
                if ext and ext.get('source') == img_i:
                    t['source'] = img_i; t['extensions'].pop('EXT_texture_webp')
                    if not t['extensions']:
                        t.pop('extensions')
            js['buffers'] = [{'byteLength': len(bin_) + (4 - len(bin_) % 4) % 4}]
            rep['bytes'] = write_glb(a.out, js, bin_)
            rep['fixed'] = True; rep['after'] = after; rep['ok'] = after['ok']
            if a.preview:
                w = 512; h = round(im.size[1] * w / im.size[0])
                b = Image.fromarray((rgb * 255).astype(np.uint8)).resize((w, h)); c = pim.convert('RGB').resize((w, h))
                sheet = Image.new('RGB', (w * 2 + 8, h), (40, 40, 44)); sheet.paste(b, (0, 0)); sheet.paste(c, (w + 8, 0)); sheet.save(a.preview)
                rep['preview'] = a.preview
    print('ALBEDO ' + json.dumps(rep, ensure_ascii=False))
    return rep

def main(argv):
    ap = argparse.ArgumentParser(prog='albedo.py', description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='cmd')
    p = sub.add_parser('check'); p.add_argument('inp'); p.add_argument('--mask'); p.add_argument('--json', action='store_true')
    p = sub.add_parser('fix'); p.add_argument('inp'); p.add_argument('out'); p.add_argument('--preview'); p.add_argument('--force', action='store_true'); p.add_argument('--mask'); p.add_argument('--json', action='store_true')
    p.add_argument('--jpeg', type=int, metavar='Q', help='알파 없는 그림은 PNG 대신 JPEG(품질 Q)로 넣는다 — 올리기용 중간 파일을 작게')
    a = ap.parse_args(argv)
    if not a.cmd:
        ap.print_help(); return 0
    rep = run(a)
    return 0 if rep.get('ok') else 1

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
