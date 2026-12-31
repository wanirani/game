#!/usr/bin/env python3
"""img_finish.py — 받은 그림을 게임이 읽는 WebP 로 다듬는다 (FABLE_PLAN 5.1-13, ARCHITECTURE 13.1 · 17.4).

쓰는 법 (herokick/ 에서):
  python3 tools/pipeline/img_finish.py key <in.png|jpg|webp> --key portraits/yi_sunsin.webp [--assets DIR] [--fit cover|contain] [--gravity north] [--allow-over] [--json]
  python3 tools/pipeline/img_finish.py check [--assets DIR] [--json]          assets/ 아래 그림을 규격표와 맞춰 본다 (크기 · 예산 · 알파)
  python3 tools/pipeline/img_finish.py flipbook <in.gif|프레임폴더> --name fire_burst [--grid 4x4] [--frames 16] [--fps 24] [--frame 256] [--no-additive] [--loop|--no-loop] [--any-name] [--assets DIR]
  python3 tools/pipeline/img_finish.py nineslice <in.png> --name panel --corner 96 [--edge 64] [--out-corner 48] [--center clear|keep] [--assets DIR] [--preview out.png]
  python3 tools/pipeline/img_finish.py split <sheet.png> --out DIR [--views 4] [--prefix yi_sunsin_]  턴어라운드 시트 → 앞 · 왼 · 뒤 · 오른 PNG (다면 3D 입력)
  python3 tools/pipeline/img_finish.py specs                                 규격표(asset_specs.json) 를 표로

- key: 규격표(tools/pipeline/asset_specs.json)에서 그 열쇠의 줄을 찾아 크기 맞춤(cover/contain), 알파 보존(미리 곱한 알파로 줄여 가장자리 번짐 없음),
  WebP q80 → q75 로 내려가며 예산(budgetKB) 안에 넣는다. q75 에서도 넘으면 종료 코드 1 (--allow-over 면 경고만).
- key 의 규격 줄: 맞는 줄을 위에서부터 보고 자리 값이 데이터에 있는 첫 줄 (cutins/<heroId> 가 아니면 cutins/<specialId>). trim:alpha 줄은 알파 상자로 먼저 자른다(발 아래 맞춤).
  못 읽는 입력은 파일 이름이 든 한 줄 오류 (--json 이면 {"ok": false, "error": ...}), 끝 코드 1.
- flipbook: GIF(또는 PNG 프레임 폴더, 이름 속 수 순서)를 N×M 한 장 아틀라스로. 검은 바탕 + 더하기 섞기(additive)가 기본이라 투명은 검정으로 채운다(밝은 바탕이면 경고).
  --name 은 src/gfx/fx/flipbook.js 가 읽는 이름만 (오타면 가까운 이름을 알려 주고 멈춤, --any-name 이면 경고만).
  tex/fx/<name>_sheet.webp 를 쓰고 tex/fx/flipbooks.json 에 항목을 넣거나 고친다(다른 항목은 그대로, 같은 항목의 손으로 맞춘 값 size · orient · tint · alpha · life · grow · psize · occlude 도 그대로).
- nineslice: AI 가 그린 틀 그림에서 네 모서리와 네 변의 가운데 띠만 잘라(FABLE 2.2: 9조각 비율이 안 맞으므로) 깨끗한 3×3 판으로 다시 붙인다.
  ui/frame_<name>.webp 를 쓰고 CSS border-image 한 줄을 알려 준다. 판 바탕은 기본으로 비운다(CSS 그러데이션이 채운다).
- --assets 의 기본은 herokick/assets. 시험할 때는 tools/pipeline/.work/_stage/assets 같은 곳을 준다.
"""
import argparse, difflib, glob, io, json, math, os, re, shutil, subprocess, sys, tempfile

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
HK = os.path.abspath(os.path.join(HERE, '..', '..'))
SPECS = json.load(open(os.path.join(HERE, 'asset_specs.json'), encoding='utf-8'))
KB = 1024

# ───────────────────────── 규격표 ─────────────────────────

def _pattern(key):
    out, i = '', 0
    for m in re.finditer(r'\{(\w+)\}', key):
        out += re.escape(key[i:m.start()]) + '(?P<%s>[a-z0-9_]+?)' % m.group(1)
        i = m.end()
    return re.compile('^' + out + re.escape(key[i:]) + '$')

_COMPILED = [(_pattern(s['key']), s) for s in SPECS['images']]

def spec_matches(key):
    """열쇠 → 맞는 규격 줄 모두 [(줄, 자리 값들)] (위에서부터)"""
    out = []
    for rx, s in _COMPILED:
        m = rx.match(key)
        if m:
            out.append((s, m.groupdict()))
    return out

def spec_resolve(key, validate=True):
    """열쇠 → (규격 줄, 자리 값들, 문제 목록). 맞는 줄을 위에서부터 보고 자리 값이 데이터에 있는 첫 줄을 쓴다
    (cutins/<heroId>.webp 가 아니면 cutins/<specialId>.webp). 어느 줄도 맞지 않으면 첫 줄과 그 문제를 돌려준다."""
    ms = spec_matches(key)
    if not ms:
        return None, None, []
    if not validate:
        return ms[0][0], ms[0][1], []
    first = None
    for s, vals in ms:
        probs = validate_ids(vals)
        if not probs:
            return s, vals, []
        if first is None:
            first = (s, vals, probs)
    if len(ms) > 1:   # 여러 줄이 맞았으면 모든 해석의 문제를 보여 준다
        first = (first[0], first[1], ['; '.join(validate_ids(v)) + ' (%s)' % s['key'] for s, v in ms])
    return first

def spec_for(key):
    """열쇠 → (규격 줄, 자리 값들) | (None, None)"""
    s, vals, _ = spec_resolve(key)
    return s, vals

_NAMES = None
def game_names():
    global _NAMES
    if _NAMES is None:
        try:
            out = subprocess.run(['node', os.path.join(HERE, 'lib', 'names.mjs')], capture_output=True, text=True, check=True, cwd=HK).stdout
            _NAMES = json.loads(out)
        except Exception as e:  # node 가 없거나 데이터가 깨졌으면 검사를 건너뛴다
            sys.stderr.write('img_finish: 이름 목록을 읽지 못해 id 검사를 건너뜀 (%s)\n' % e)
            _NAMES = {}
    return _NAMES

def validate_ids(vals):
    """자리 값이 데이터에 있는 id 인가 → 문제 목록"""
    n = game_names()
    if not n:
        return []
    probs = []
    table = {
        'heroId': set(n.get('heroes', {})), 'teamId': {t['id'] for t in n.get('teams', [])},
        'specialId': {s['id'] for s in n.get('specials', [])}, 'pitchId': {p['id'] for p in n.get('pitches', [])},
        'element': set(n.get('elements', {})), 'mode': set(n.get('modes', [])), 'flipbook': set(n.get('flipbooks', [])),
        'fxTex': set(n.get('fxTex', [])), 'crowdN': set(n.get('crowdCards', [])), 'strokeN': set(n.get('brushStrokes', [])),
    }
    for k, v in vals.items():
        if k in table and table[k] and v not in table[k]:
            near = difflib.get_close_matches(v, sorted(table[k]), n=2, cutoff=0.6)
            hint = (' — 혹시 %s ?' % ' / '.join(near)) if near else (' — 있는 것: %s' % ', '.join(sorted(table[k]))) if len(table[k]) <= 16 else ''
            probs.append('%s "%s" 가 데이터에 없음%s' % (k, v, hint))
    return probs

# ───────────────────────── 그림 다루기 ─────────────────────────

def has_real_alpha(im):
    if im.mode not in ('RGBA', 'LA', 'PA') and not (im.mode == 'P' and 'transparency' in im.info):
        return False
    a = im.convert('RGBA').getchannel('A')
    lo, hi = a.getextrema()
    return lo < 250

def hex_rgb(s):
    s = s.lstrip('#')
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))

def resize_premul(im, size):
    """알파가 있으면 미리 곱한 알파(RGBa)로 줄인다 — 투명 가장자리에 검은 · 흰 테가 생기지 않게"""
    if im.mode == 'RGBA':
        return im.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')
    return im.resize(size, Image.LANCZOS)

def gravity_offset(free_w, free_h, gravity):
    g = gravity or 'center'
    x = 0 if 'west' in g else free_w if 'east' in g else free_w // 2
    y = 0 if 'north' in g else free_h if 'south' in g else free_h // 2
    return x, y

def fit_image(im, w, h, fit, gravity, alpha, pad):
    sw, sh = im.size
    if fit == 'cover':
        s = max(w / sw, h / sh)
        nw, nh = max(w, round(sw * s)), max(h, round(sh * s))
        r = resize_premul(im, (nw, nh))
        x, y = gravity_offset(nw - w, nh - h, gravity)
        return r.crop((x, y, x + w, y + h))
    if fit == 'contain':
        s = min(w / sw, h / sh)
        nw, nh = max(1, round(sw * s)), max(1, round(sh * s))
        r = resize_premul(im, (nw, nh))
        canvas = Image.new('RGBA', (w, h), (0, 0, 0, 0) if alpha else pad + (255,))
        x, y = gravity_offset(w - nw, h - nh, gravity)
        canvas.alpha_composite(r.convert('RGBA'), (x, y))
        return canvas
    if fit == 'exact':
        if (sw, sh) != (w, h):
            raise SystemExit('크기가 %dx%d 여야 하는데 %dx%d' % (w, h, sw, sh))
        return im
    raise SystemExit('모르는 fit: %s' % fit)

def encode_webp(im, q, alpha, method):
    buf = io.BytesIO()
    kw = dict(quality=q, method=method)
    if alpha:
        kw['alpha_quality'] = 100 if q >= 78 else 90
        kw['exact'] = False
    try:
        im.save(buf, 'WEBP', **kw)
    except TypeError:
        kw.pop('alpha_quality', None)
        im.save(buf, 'WEBP', **kw)
    return buf.getvalue()

def write_budgeted(im, out_path, budget_kb, alpha, allow_over=False):
    """q80 → q75 로 내려가며 예산 안에 넣는다 → dict"""
    wq = SPECS['webp']
    best = None
    for q in range(wq['qMax'], wq['qMin'] - 1, -1):
        data = encode_webp(im, q, alpha, wq['method'])
        best = (q, data)
        if budget_kb is None or len(data) <= budget_kb * KB:
            break
    q, data = best
    over = budget_kb is not None and len(data) > budget_kb * KB
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    if over and not allow_over:
        return {'ok': False, 'q': q, 'bytes': len(data), 'written': False}
    with open(out_path, 'wb') as f:
        f.write(data)
    return {'ok': not over, 'q': q, 'bytes': len(data), 'written': True}

def load_image(path):
    """그림을 연다. 못 읽으면 (0 바이트 · 잘림 · 그림이 아닌 파일) 파일 이름이 든 깔끔한 오류로 멈춘다"""
    if not os.path.isfile(path):
        raise SystemExit('입력이 없음: %s' % path)
    if os.path.getsize(path) == 0:
        raise SystemExit('입력이 0 바이트: %s' % os.path.basename(path))
    try:
        im = Image.open(path)
        im.load()
    except Exception as e:
        raise SystemExit('그림을 읽을 수 없음 (깨짐/잘림/그림 아님): %s — %s' % (os.path.basename(path), str(e).split('\n')[0][:120]))
    if im.mode in ('P', 'LA', 'L', 'I;16', 'I', 'F', 'CMYK', 'YCbCr', 'PA'):
        im = im.convert('RGBA') if has_real_alpha(im) else im.convert('RGB')
    return im

def trim_alpha(im, thr=8):
    """알파 경계 상자로 자른다 (투명 여백을 없애 발이 gravity 쪽 끝에 닿게) → (그림, 자른 상자 | None)"""
    if im.mode != 'RGBA':
        return im, None
    box = im.getchannel('A').point(lambda v: 255 if v > thr else 0).getbbox()
    if not box:
        return im, None
    c = im.crop(box)
    # 위 4% · 양옆 2% 의 투명 여백만 다시 둔다 (머리끝이 틀에 닿지 않게). 아래는 0 — 발이 gravity(south) 끝에 닿는다
    t, sd = round(c.size[1] * 0.04), round(c.size[0] * 0.02)
    out = Image.new('RGBA', (c.size[0] + 2 * sd, c.size[1] + t), (0, 0, 0, 0))
    out.paste(c, (sd, t))
    return out, box

def finish_key(src, key, assets, fit=None, gravity=None, pad='#101218', allow_over=False, validate=True, out_path=None):
    spec, vals, probs = spec_resolve(key, validate)
    if not spec:
        raise SystemExit('규격표에 없는 열쇠: %s  (python3 tools/pipeline/img_finish.py specs 로 목록)' % key)
    if probs:   # 게임이 읽지 않을 열쇠(오타 id)에 쓰지 않는다
        raise SystemExit('열쇠의 id 가 게임 데이터에 없음: %s — %s  (그래도 쓰려면 --no-validate)' % (key, '; '.join(probs)))
    warns = []
    im = load_image(src)
    src_size = list(im.size)
    src_alpha = has_real_alpha(im)
    want_alpha = bool(spec.get('alpha'))
    if want_alpha and not src_alpha and not spec.get('alphaOptional'):
        warns.append('투명 배경이 아님 — 규격은 알파 그림 (그대로 불투명으로 씀)')
    trimmed = None
    if want_alpha and src_alpha:
        im = im.convert('RGBA')
        if spec.get('trim') == 'alpha':
            im, trimmed = trim_alpha(im)
    elif im.mode == 'RGBA':     # 알파가 필요 없는 열쇠: 패드 색 위에 눌러 붙인다
        bg = Image.new('RGBA', im.size, hex_rgb(pad) + (255,))
        bg.alpha_composite(im)
        im = bg.convert('RGB')
    f = fit or spec.get('fit', 'cover')
    if f == 'free':
        ms = spec.get('maxSide')
        if ms and max(im.size) > ms:
            s = ms / max(im.size)
            im = resize_premul(im, (max(1, round(im.size[0] * s)), max(1, round(im.size[1] * s))))
    else:
        im = fit_image(im, spec['w'], spec['h'], f, gravity or spec.get('gravity'), want_alpha and src_alpha, hex_rgb(pad))
        if not (want_alpha and src_alpha) and im.mode == 'RGBA':
            im = im.convert('RGB')
    alpha_out = im.mode == 'RGBA'
    out_path = out_path or os.path.join(assets, key)
    r = write_budgeted(im, out_path, spec.get('budgetKB'), alpha_out, allow_over)
    r.update({'key': key, 'path': out_path, 'w': im.size[0], 'h': im.size[1], 'alpha': alpha_out, 'budgetKB': spec.get('budgetKB'),
              'src': os.path.basename(src), 'srcSize': src_size, 'warnings': warns, 'spec': spec.get('src'), 'row': spec['key']})
    if trimmed:
        r['trim'] = list(trimmed)
    if spec.get('note'):
        r['note'] = spec['note']
    return r

def fmt_result(r):
    st = 'OK ' if r['ok'] else ('OVER' if r.get('written') else 'FAIL')
    b = r.get('budgetKB')
    return '%s %-34s %4dx%-4d %7.1f KB / %s KB  q%d%s%s%s%s' % (st, r['key'], r['w'], r['h'], r['bytes'] / KB, b if b is not None else '-', r['q'],
                                                         ' alpha' if r.get('alpha') else '', ''.join('\n     ! ' + w for w in r.get('warnings', [])),
                                                         ('\n     잘라 냄(알파 상자) %s' % r['trim']) if r.get('trim') else '',
                                                         ('\n     · ' + r['note']) if r.get('note') else '')

# ───────────────────────── check ─────────────────────────

def check_assets(assets):
    rows = []
    for root, _, files in os.walk(assets):
        for fn in sorted(files):
            if not fn.endswith('.webp'):
                continue
            p = os.path.join(root, fn)
            key = os.path.relpath(p, assets).replace(os.sep, '/')
            spec, vals, idprobs = spec_resolve(key)
            row = {'key': key, 'bytes': os.path.getsize(p), 'problems': []}
            try:
                im = Image.open(p)
                row['w'], row['h'] = im.size
                row['alpha'] = has_real_alpha(im)
            except Exception as e:
                row['problems'].append('열 수 없음: %s' % e)
                rows.append(row)
                continue
            if not spec:
                row['problems'].append('규격표에 없는 열쇠 (게임이 읽는 이름인지 확인)')
            else:
                row['budgetKB'] = spec.get('budgetKB')
                if spec.get('budgetKB') and row['bytes'] > spec['budgetKB'] * KB:
                    row['problems'].append('예산 %d KB 를 넘음' % spec['budgetKB'])
                if spec.get('w') and (row['w'], row['h']) != (spec['w'], spec['h']):
                    row['problems'].append('크기 %dx%d 가 규격 %dx%d 와 다름' % (row['w'], row['h'], spec['w'], spec['h']))
                if spec.get('maxSide') and max(row['w'], row['h']) > spec['maxSide']:
                    row['problems'].append('한 변이 %d 를 넘음' % spec['maxSide'])
                row['problems'] += idprobs
            rows.append(row)
    return rows

# ───────────────────────── flipbook ─────────────────────────

def natural_key(path):
    """f2 가 f10 보다 앞에 오도록 숫자는 수로 견준다"""
    return [int(t) if t.isdigit() else t.lower() for t in re.split(r'(\d+)', os.path.basename(path))]

def gif_frames(src, tmp):
    """GIF → (프레임 PNG 경로들, 프레임 길이 ms 들). 프레임 폴더면 이름의 수 순서대로 (f2 < f10)"""
    if os.path.isdir(src):
        fs = sorted(glob.glob(os.path.join(src, '*.png')) + glob.glob(os.path.join(src, '*.webp')), key=natural_key)
        return fs, [None] * len(fs)
    if not os.path.isfile(src) or os.path.getsize(src) == 0:
        raise SystemExit('입력이 없거나 0 바이트: %s' % src)
    durs = []
    try:
        with Image.open(src) as g:
            n = getattr(g, 'n_frames', 1)
            for i in range(n):
                g.seek(i)
                durs.append(g.info.get('duration'))
    except Exception as e:
        raise SystemExit('GIF 를 읽을 수 없음 (깨짐/잘림): %s — %s' % (os.path.basename(src), str(e).split('\n')[0][:120]))
    # ImageMagick 의 -coalesce 가 GIF 의 덮어쓰기 규칙(disposal)을 정확히 풀어 온전한 프레임을 준다
    subprocess.run(['convert', src, '-coalesce', os.path.join(tmp, 'f_%04d.png')], check=True)
    fs = sorted(glob.glob(os.path.join(tmp, 'f_*.png')))
    return fs, durs[:len(fs)]

# 손으로 맞춘 값 — 다시 묶어도 (Sunday 재포장) 그대로 둔다. flipbook.js 가 읽는 칸 (size · orient · tint · alpha · life · grow · psize · occlude)
TUNE_KEYS = ('size', 'orient', 'tint', 'alpha', 'life', 'grow', 'psize', 'occlude')
PACK_KEYS = ('file', 'cols', 'rows', 'frames', 'fps', 'frame', 'additive', 'loop', 'blend', 'src', 'srcFrames', 'srcFps', 'bytes')

def check_flipbook_name(name, any_name=False):
    """플립북 이름 검사 → 경고 목록. 모양이 틀리면 멈추고, flipbook.js 가 읽지 않는 이름이면 (오타) 가까운 이름을 알려 주고 멈춘다"""
    if not re.fullmatch(r'[a-z0-9_]{1,40}', name or ''):
        raise SystemExit('플립북 이름 "%s" 이 틀림 — 영문 소문자 · 숫자 · _ 만 (예: fire_burst, imp_shock, dust)' % name)
    known = game_names().get('flipbooks') or []
    if not known or name in known:
        return []
    near = difflib.get_close_matches(name, known, n=3, cutoff=0.5)
    hint = (' 혹시 %s ?' % ' / '.join(near)) if near else ''
    msg = '플립북 이름 "%s" 은 게임이 읽지 않음 (src/gfx/fx/flipbook.js 의 이름: 원소 <el>_burst · imp_* · 입자 갈래 dust/smoke/…).%s' % (name, hint)
    if not any_name:
        raise SystemExit(msg + '  (새 읽는 곳을 만들 참이면 --any-name, 시험이면 --assets 를 작업 폴더로)')
    return [msg + ' — --any-name 으로 그래도 씀']

def light_background(atlas, cols, rows, frame, n):
    """더하기 섞기 아틀라스의 칸 가장자리 밝기 (0~255 중앙값). 밝으면 검은 바탕이 아니라 네모가 보인다"""
    import numpy as np
    arr = np.asarray(atlas.convert('L')).astype(np.float32)
    b = max(2, frame // 32)
    vals = []
    for i in range(n):
        x, y = (i % cols) * frame, (i // cols) * frame
        c = arr[y:y + frame, x:x + frame]
        ring = np.concatenate([c[:b].ravel(), c[-b:].ravel(), c[:, :b].ravel(), c[:, -b:].ravel()])
        vals.append(float(np.median(ring)))
    return float(np.median(vals)) if vals else 0.0

def build_flipbook(a):
    fb = SPECS['flipbook']
    warns = check_flipbook_name(a.name, a.any_name)
    with tempfile.TemporaryDirectory(prefix='hkfb-') as tmp:
        files, durs = gif_frames(a.inp, tmp)
        if not files:
            raise SystemExit('프레임이 없습니다: %s' % a.inp)
        total = len(files)
        n = min(a.frames or fb['frames'] or total, total)
        if a.grid:
            cols, rows = [int(v) for v in a.grid.lower().split('x')]
            n = min(n, cols * rows) if a.frames else min(total, cols * rows)
        else:
            cols = math.ceil(math.sqrt(n))
            rows = math.ceil(n / cols)
        pick = [round(i * (total - 1) / max(1, n - 1)) for i in range(n)] if n < total else list(range(total))
        frame = a.frame or fb['frame']
        while cols * frame > fb['maxAtlas'] or rows * frame > fb['maxAtlas']:
            frame //= 2
        additive = not a.no_additive
        atlas = Image.new('RGB' if additive else 'RGBA', (cols * frame, rows * frame), (0, 0, 0) if additive else (0, 0, 0, 0))
        for i, fi in enumerate(pick):
            im = Image.open(files[fi]).convert('RGBA')
            s = min(frame / im.size[0], frame / im.size[1])
            im = resize_premul(im, (max(1, round(im.size[0] * s)), max(1, round(im.size[1] * s))))
            cell = Image.new('RGBA', (frame, frame), (0, 0, 0, 255 if additive else 0))
            cell.alpha_composite(im, ((frame - im.size[0]) // 2, (frame - im.size[1]) // 2))
            x, y = (i % cols) * frame, (i // cols) * frame
            atlas.paste(cell.convert('RGB') if additive else cell, (x, y))
        known = [d for d in durs if d]
        src_fps = round(1000 / (sum(known) / len(known)), 2) if known else None
        # 프레임을 솎아 냈으면 같은 길이로 돌도록 fps 를 줄인다
        fps = a.fps or (round(src_fps * n / total, 2) if src_fps else 24)
        if additive:
            lum = light_background(atlas, cols, rows, frame, n)
            if lum > 48:
                warns.append('바탕이 밝음 (칸 가장자리 밝기 %d/255) — 더하기 섞기는 검은 바탕이어야 함, 흰 바탕은 네모로 보임 (검은 바탕으로 다시 받거나 투명 GIF, 알파가 있는 그림이면 --no-additive)' % lum)
    key = 'tex/fx/%s_sheet.webp' % a.name
    spec, _, _ = spec_resolve(key, validate=False)
    out_path = os.path.join(a.assets, key)
    r = write_budgeted(atlas, out_path, spec['budgetKB'], not additive, a.allow_over)
    entry = {'file': key, 'cols': cols, 'rows': rows, 'frames': n, 'fps': fps, 'frame': [frame, frame], 'additive': additive,
             'loop': bool(a.loop), 'blend': 'additive' if additive else 'normal', 'src': os.path.basename(a.inp.rstrip('/')),
             'srcFrames': total, 'srcFps': src_fps, 'bytes': r['bytes']}
    idx_path = os.path.join(a.assets, fb['index'])
    idx = {'v': 1, '_doc': 'tex/fx 의 플립북 목록 (tools/pipeline/img_finish.py flipbook 가 쓴다). 칸은 왼쪽 위부터 오른쪽 · 아래로 차례, uv = (col/cols, 1 - (row+1)/rows). additive = 검은 바탕을 더하기 섞기로 (검정 = 안 보임).', 'flipbooks': {}}
    if os.path.exists(idx_path):
        try:
            idx = json.load(open(idx_path, encoding='utf-8'))
            idx.setdefault('flipbooks', {})
        except Exception as e:
            raise SystemExit('%s 를 읽지 못했습니다 (%s) — 고친 뒤 다시' % (idx_path, e))
    kept = []
    old = idx['flipbooks'].get(a.name)
    if isinstance(old, dict):   # 손으로 맞춘 값(크기 · 방향 · 수명 · 가림 …)과 모르는 칸은 남긴다
        for k, v in old.items():
            if k not in PACK_KEYS:
                entry[k] = v
                kept.append(k)
        if a.loop is None and 'loop' in old:
            entry['loop'] = bool(old['loop'])
    if a.loop is not None:
        entry['loop'] = bool(a.loop)
    if r['written']:
        idx['flipbooks'][a.name] = entry
        idx['flipbooks'] = dict(sorted(idx['flipbooks'].items()))
        os.makedirs(os.path.dirname(idx_path), exist_ok=True)
        with open(idx_path, 'w', encoding='utf-8') as f:
            json.dump(idx, f, ensure_ascii=False, indent=1)
            f.write('\n')
    r.update({'key': key, 'w': atlas.size[0], 'h': atlas.size[1], 'alpha': not additive, 'budgetKB': spec['budgetKB'], 'warnings': warns, 'entry': entry,
              'kept': kept})
    return r

# ───────────────────────── nineslice ─────────────────────────

def nine_assemble(src, c, e, center):
    """src 의 네 모서리(c×c)와 네 변의 가운데 띠(길이 e)로 (2c+e)² 판을 만든다"""
    W, H = src.size
    if 2 * c + 1 > min(W, H):
        raise SystemExit('모서리 %d px 가 그림(%dx%d)에 비해 큽니다' % (c, W, H))
    e = min(e, W - 2 * c, H - 2 * c)
    S = 2 * c + e
    out = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    cx0, cy0 = W // 2 - e // 2, H // 2 - e // 2
    parts = [
        ((0, 0, c, c), (0, 0)), ((W - c, 0, W, c), (c + e, 0)), ((0, H - c, c, H), (0, c + e)), ((W - c, H - c, W, H), (c + e, c + e)),
        ((cx0, 0, cx0 + e, c), (c, 0)), ((cx0, H - c, cx0 + e, H), (c, c + e)), ((0, cy0, c, cy0 + e), (0, c)), ((W - c, cy0, W, cy0 + e), (c + e, c)),
    ]
    if center == 'keep':
        parts.append(((cx0, cy0, cx0 + e, cy0 + e), (c, c)))
    for box, at in parts:
        out.paste(src.crop(box), at)
    return out, e

def nine_preview(tile, c, w, h):
    """9조각 판으로 w×h 패널을 그려 본다 (CSS border-image: stretch 와 같은 셈)"""
    S = tile.size[0]
    e = S - 2 * c
    out = Image.new('RGBA', (w, h), (26, 28, 36, 255))
    def put(box, dst):
        piece = tile.crop(box)
        dw, dh = dst[2] - dst[0], dst[3] - dst[1]
        if dw > 0 and dh > 0:
            out.alpha_composite(piece.resize((dw, dh), Image.LANCZOS), (dst[0], dst[1]))
    put((0, 0, c, c), (0, 0, c, c)); put((c + e, 0, S, c), (w - c, 0, w, c))
    put((0, c + e, c, S), (0, h - c, c, h)); put((c + e, c + e, S, S), (w - c, h - c, w, h))
    put((c, 0, c + e, c), (c, 0, w - c, c)); put((c, c + e, c + e, S), (c, h - c, w - c, h))
    put((0, c, c, c + e), (0, c, c, h - c)); put((c + e, c, S, c + e), (w - c, c, w, h - c))
    put((c, c, c + e, c + e), (c, c, w - c, h - c))
    return out

def build_nineslice(a):
    src = load_image(a.inp).convert('RGBA')
    c = a.corner or round(min(src.size) * 0.18)
    tile, e = nine_assemble(src, c, a.edge or c, a.center)
    oc = a.out_corner or c
    if oc != c:
        s = oc / c
        tile = tile.resize((round(tile.size[0] * s), round(tile.size[1] * s)), Image.LANCZOS)
    key = 'ui/frame_%s.webp' % a.name
    spec, _ = spec_for(key)
    out_path = os.path.join(a.assets, key)
    r = write_budgeted(tile, out_path, spec['budgetKB'], True, a.allow_over)
    css = 'border-style: solid; border-width: %dpx; border-image: url("../assets/%s") %d %s/ %dpx round;' % (oc, key, oc, 'fill ' if a.center == 'keep' else '', oc)
    r.update({'key': key, 'w': tile.size[0], 'h': tile.size[1], 'alpha': True, 'budgetKB': spec['budgetKB'], 'warnings': [], 'css': css, 'slice': oc})
    if a.preview:
        nine_preview(tile, oc, a.preview_size[0], a.preview_size[1]).save(a.preview)
        r['preview'] = a.preview
    return r

# ───────────────────────── 턴어라운드 시트 나누기 ─────────────────────────

def split_sheet(a):
    """가로로 늘어선 N 면(앞 · 왼 · 뒤 · 오른) 시트 → 면마다 PNG. 바탕색(네 귀퉁이 평균)과 먼 픽셀의 세로 띠로 경계를 찾고,
    못 찾으면 N 등분. 면마다 바탕을 잘라 내고 같은 높이 · 3:4 캔버스 가운데 발 맞춤으로 놓는다 (tripo_h3_1_multiview_to_3d 입력)."""
    import numpy as np
    im = load_image(a.inp).convert('RGB')
    arr = np.asarray(im).astype(np.float32)
    h, w = arr.shape[:2]
    corners = np.concatenate([arr[:8, :8].reshape(-1, 3), arr[:8, -8:].reshape(-1, 3), arr[-8:, :8].reshape(-1, 3), arr[-8:, -8:].reshape(-1, 3)])
    bg = np.median(corners, axis=0)
    fg = (np.abs(arr - bg).max(axis=2) > a.tol)
    col = fg.sum(axis=0) > max(2, h * 0.004)
    runs, start = [], None
    for x in range(w + 1):
        on = x < w and col[x]
        if on and start is None: start = x
        if not on and start is not None:
            runs.append([start, x]); start = None
    # 아주 좁은 띠(먼지)는 버리고, 띠가 면 수보다 많으면 가장 좁은 틈부터 메운다(떨어진 손 · 장식).
    # 2026-12-20: 예전에는 틈이 너비의 2% 보다 좁으면 무조건 메워서, 2k 16:9 시트(인물 사이 틈 16~43 px = 0.6~1.6%)의
    # 네 인물이 한 띠가 되고 등분으로 떨어져 팔이 잘렸다. 이제 틈 너비가 아니라 '면 수가 될 때까지'만 메운다.
    merged = [list(r) for r in runs if r[1] - r[0] > w * 0.006]
    while len(merged) > a.views:
        gaps = [merged[i + 1][0] - merged[i][1] for i in range(len(merged) - 1)]
        i = gaps.index(min(gaps))
        merged[i][1] = merged[i + 1][1]; del merged[i + 1]
    how = '경계 찾음'; equal = False
    if len(merged) != a.views:
        step = w / a.views
        merged = [[round(i * step), round((i + 1) * step)] for i in range(a.views)]
        how = '면 사이 빈 틈을 못 찾아 %d 등분 — 인물이 잘렸을 수 있음(그림을 열어 볼 것, 시트를 다시 뽑거나 --tol 을 바꿀 것)' % a.views
        equal = True
    names = (a.names.split(',') if a.names else ['front', 'left', 'back', 'right'])[:a.views]
    os.makedirs(a.out, exist_ok=True)
    crops = []
    for (x0, x1) in merged:
        m = fg[:, x0:x1]
        ys = np.where(m.any(axis=1))[0]; xs = np.where(m.any(axis=0))[0]
        if len(ys) == 0: crops.append(None); continue
        crops.append(im.crop((x0 + xs[0], ys[0], x0 + xs[-1] + 1, ys[-1] + 1)))
    th = max(c.size[1] for c in crops if c)
    # --height 0 (기본) = 원본 해상도를 지킨다: 가장 큰 인물 높이가 캔버스의 90% 가 되게 (1024 ~ 2048 사이)
    H = a.height or int(min(2048, max(1024, round(th / 0.9)))); W = round(H * 3 / 4); margin = round(H * 0.05)
    outs = []
    for name, c in zip(names, crops):
        if c is None: continue
        sc = (H - 2 * margin) / th
        cw, ch = max(1, round(c.size[0] * sc)), max(1, round(c.size[1] * sc))
        c2 = c.resize((cw, ch), Image.LANCZOS)
        canvas = Image.new('RGB', (max(W, cw + 2 * margin), H), tuple(int(v) for v in bg))
        canvas.paste(c2, ((canvas.size[0] - cw) // 2, H - margin - ch))
        path = os.path.join(a.out, '%s%s.png' % (a.prefix, name))
        canvas.save(path)
        outs.append({'view': name, 'path': path, 'w': canvas.size[0], 'h': H, 'figure': [cw, ch]})
    return {'ok': len(outs) == a.views and not equal, 'equalSplit': equal, 'how': how, 'bands': merged, 'views': outs, 'src': a.inp, 'srcSize': [w, h]}

# ───────────────────────── 명령 ─────────────────────────

def main(argv):
    ap = argparse.ArgumentParser(prog='img_finish.py', description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='cmd')
    def common(p):
        p.add_argument('--assets', default=os.path.join(HK, 'assets'), help='에셋 뿌리 (기본 herokick/assets)')
        p.add_argument('--allow-over', action='store_true', help='예산을 넘어도 쓴다 (경고)')
        p.add_argument('--json', action='store_true', help='결과를 JSON 으로')
    p = sub.add_parser('key', help='그림 하나 → 열쇠 하나'); common(p)
    p.add_argument('inp'); p.add_argument('--key', required=True)
    p.add_argument('--fit', choices=['cover', 'contain', 'exact']); p.add_argument('--gravity')
    p.add_argument('--pad', default='#101218', help='알파가 없는 열쇠에 투명 그림을 넣을 때 바탕 색')
    p.add_argument('--no-validate', action='store_true', help='id 가 데이터에 있는지 보지 않음')
    p.add_argument('--out', help='열쇠 자리 대신 이 파일로 쓴다 (run_team 이 작업 폴더에 먼저 만들 때)')
    p = sub.add_parser('check', help='에셋 폴더의 그림 검사'); common(p)
    p = sub.add_parser('flipbook', help='GIF → 아틀라스 + flipbooks.json'); common(p)
    p.add_argument('inp'); p.add_argument('--name', required=True)
    p.add_argument('--grid', help='예: 4x4 (가로 x 세로)'); p.add_argument('--frames', type=int); p.add_argument('--fps', type=float)
    p.add_argument('--frame', type=int, help='칸 한 변 px (기본 256)'); p.add_argument('--no-additive', action='store_true', help='알파를 살린다 (검은 바탕 아님)')
    p.add_argument('--loop', dest='loop', action='store_true', default=None, help='되풀이 (안 주면 전 항목의 값 또는 한 번)')
    p.add_argument('--no-loop', dest='loop', action='store_false')
    p.add_argument('--any-name', action='store_true', help='flipbook.js 가 읽지 않는 이름도 쓴다 (경고)')
    p = sub.add_parser('nineslice', help='틀 그림 → 9조각 판'); common(p)
    p.add_argument('inp'); p.add_argument('--name', required=True)
    p.add_argument('--corner', type=int, help='원본에서 자를 모서리 px (기본: 짧은 변의 18%%)'); p.add_argument('--edge', type=int, help='변 띠의 길이 px (기본 = 모서리)')
    p.add_argument('--out-corner', type=int, help='결과 판의 모서리 px (= CSS border-image-slice)'); p.add_argument('--center', choices=['clear', 'keep'], default='clear')
    p.add_argument('--preview', help='늘인 패널 미리보기 PNG'); p.add_argument('--preview-size', type=lambda s: [int(v) for v in s.split('x')], default=[640, 280])
    p = sub.add_parser('split', help='턴어라운드 시트 → 면마다 PNG (다면 3D 입력)')
    p.add_argument('inp'); p.add_argument('--out', required=True, help='쓸 폴더'); p.add_argument('--views', type=int, default=4)
    p.add_argument('--names', help='면 이름 (기본 front,left,back,right)'); p.add_argument('--prefix', default='')
    p.add_argument('--height', type=int, default=0, help='캔버스 높이 px (0 = 원본 해상도에 맞춤, 1024~2048)'); p.add_argument('--tol', type=float, default=28, help='바탕색과 다르다고 볼 차이 (0~255)')
    p.add_argument('--json', action='store_true')
    sub.add_parser('specs', help='규격표 보기')
    a = ap.parse_args(argv)
    if not a.cmd:
        ap.print_help(); return 0
    try:
        return run(a)
    except SystemExit as e:   # 깔끔한 오류 (파일 이름이 든 한 줄) — --json 이면 {"ok": false, "error": …}
        if isinstance(e.code, str):
            if getattr(a, 'json', False):
                print(json.dumps({'ok': False, 'error': e.code, 'cmd': a.cmd, 'src': getattr(a, 'inp', None)}, ensure_ascii=False))
            else:
                sys.stderr.write('FAIL %s\n' % e.code)
            return 1
        raise

def run(a):
    if a.cmd == 'specs':
        for s in SPECS['images']:
            size = '%dx%d' % (s['w'], s['h']) if s.get('w') else 'max %d' % s.get('maxSide', 0)
            print('%-34s %-10s %-7s %-6s %4s KB  %s' % (s['key'], size, s['fit'], 'alpha' if s.get('alpha') else '', s.get('budgetKB', '-'), s.get('src', '')))
        return 0
    if a.cmd == 'check':
        rows = check_assets(a.assets)
        if a.json:
            print(json.dumps(rows, ensure_ascii=False, indent=1))
        else:
            for r in rows:
                print('%s %-40s %5s %7.1f KB%s' % ('OK ' if not r['problems'] else 'BAD', r['key'], '%dx%d' % (r.get('w', 0), r.get('h', 0)), r['bytes'] / KB,
                                                   ''.join('\n     ! ' + p for p in r['problems'])))
            print('그림 %d개 · 문제 %d개' % (len(rows), sum(1 for r in rows if r['problems'])))
        return 1 if any(r['problems'] for r in rows) else 0
    if a.cmd == 'split':
        r = split_sheet(a)
        if a.json:
            print(json.dumps(r, ensure_ascii=False))
        else:
            print('%s · 띠 %s' % (r['how'], r['bands']))
            for v in r['views']:
                print('  %-6s %s %dx%d (인물 %dx%d)' % (v['view'], v['path'], v['w'], v['h'], v['figure'][0], v['figure'][1]))
        return 0 if r['ok'] else 1
    if a.cmd == 'key':
        r = finish_key(a.inp, a.key, a.assets, a.fit, a.gravity, a.pad, a.allow_over, not a.no_validate, a.out)
    elif a.cmd == 'flipbook':
        r = build_flipbook(a)
    else:
        r = build_nineslice(a)
    if a.json:
        print(json.dumps(r, ensure_ascii=False))
    else:
        print(fmt_result(r))
        if r.get('entry'):
            e = r['entry']
            print('     플립북 %s: %dx%d 칸 %d장 · %s fps · 칸 %dpx · %s · %s' % (a.name, e['cols'], e['rows'], e['frames'], e['fps'], e['frame'][0], e['blend'], os.path.join(a.assets, SPECS['flipbook']['index'])))
            if r.get('kept'):
                print('     맞춘 값 그대로 둠: ' + ', '.join(r['kept']))
        if r.get('css'):
            print('     CSS: ' + r['css'])
        if r.get('preview'):
            print('     미리보기: ' + r['preview'])
    return 0 if r['ok'] else 1

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
