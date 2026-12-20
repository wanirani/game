#!/usr/bin/env python3
"""ui_kit_slice.py — menu-art-kit (FABLE 2.2 · 3.1): 받은 UI 틀 그림을 게임이 바로 쓰는 조각으로 자르고 assets/ui/kit.json 을 쓴다.

쓰는 법 (herokick/ 에서):
  python3 tools/pipeline/ui_kit_slice.py --raw tools/pipeline/.work/stage1/menu_art [--assets assets] [--preview-dir DIR]

- 원본 이름은 아래 PIECES 표의 src (k00_panel.png …). 투명 여백을 알파 상자로 자르고 최대 변(maxSide)으로 줄인 뒤
  img_finish.py key 로 WebP 예산 안에 굽는다 (규격 줄 ui/frame_{name} · ui/btn_{name} · ui/ink_{name}).
- nine: 네 모서리 + 네 변 띠만 남긴 9조각 판 (img_finish nineslice 와 같은 셈, 판 바탕은 비움 → CSS 그러데이션).
- x3: 가로로만 늘리는 3조각 (양 끝 slice 값 = 알파로 잰 끝 모양 폭 + 여유).
- fixed: 늘리지 않는다 (비율 그대로 contain).
- kit.json 의 slice 는 결과 그림 px (CSS border-image-slice 에 그대로).
"""
import argparse, json, os, subprocess, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))

def bbox_crop(im, thr=10, pad=2):
    a = im.getchannel('A').point(lambda v: 255 if v > thr else 0)
    b = a.getbbox()
    if not b: raise SystemExit('빈 그림')
    b = (max(0, b[0]-pad), max(0, b[1]-pad), min(im.width, b[2]+pad), min(im.height, b[3]+pad))
    return im.crop(b)

def clean_rgb(im, thr=6):
    """거의 투명한 곳의 색을 0 으로 (WebP 가 보이지 않는 잡색에 바이트를 쓰지 않게)"""
    mask = im.getchannel('A').point(lambda v: 255 if v < thr else 0)
    im = im.copy(); im.paste(Image.new('RGBA', im.size, (0, 0, 0, 0)), (0, 0), mask)
    return im

def fit_max(im, m):
    s = min(1.0, m / max(im.size))
    if s < 1: im = im.resize((round(im.width*s), round(im.height*s)), Image.LANCZOS)
    return clean_rgb(im)

def row_extent(im, y, thr=100):
    a = im.getchannel('A'); w = im.width
    xs = [x for x in range(w) if a.getpixel((x, y)) > thr]
    return (xs[0], xs[-1]) if xs else None

def end_caps(im, margin=8):
    """가로 3조각: 위 · 가운데 · 아래 줄에서 양 끝의 알파 시작점 차이(사선 · 꼬리 폭) + 여유"""
    h = im.height; L = []; R = []
    for fy in (0.2, 0.35, 0.5, 0.65, 0.8):
        e = row_extent(im, int(h*fy))
        if e: L.append(e[0]); R.append(e[1])
    left = max(L) + margin; right = im.width - 1 - min(R) + margin
    return int(left), int(right)

def inner_window(im, thr=128):
    """가운데에서 사방으로 나가며 처음 불투명한 곳 → 투명 창 (x0, y0, x1, y1)"""
    a = im.getchannel('A'); cx, cy = im.width//2, int(im.height*0.4)
    x0 = cx
    while x0 > 0 and a.getpixel((x0, cy)) < thr: x0 -= 1
    x1 = cx
    while x1 < im.width-1 and a.getpixel((x1, cy)) < thr: x1 += 1
    y0 = cy
    while y0 > 0 and a.getpixel((cx, y0)) < thr: y0 -= 1
    y1 = cy
    while y1 < im.height-1 and a.getpixel((cx, y1)) < thr: y1 += 1
    return [x0+1, y0+1, x1, y1]

def holes_on_row(im, y, thr=128):
    """한 줄에서 테두리 안쪽의 투명 구간들 (점수판 문장 자리)"""
    a = im.getchannel('A'); runs = []; inside = False; start = 0; seen = False
    for x in range(im.width):
        op = a.getpixel((x, y)) >= thr
        if op: seen = True
        if seen and not op and not inside: inside = True; start = x
        if inside and op: inside = False; runs.append((start, x))
    return [r for r in runs if r[1]-r[0] > 8]

def split_rows(im, thr=10):
    a = im.getchannel('A'); rows = []
    on = [any(a.getpixel((x, y)) > thr for x in range(0, im.width, 2)) for y in range(im.height)]
    y = 0
    while y < im.height:
        if on[y]:
            s = y
            while y < im.height and on[y]: y += 1
            if y - s > 20: rows.append((s, y))
        y += 1
    return rows

def nine(src, c, e):
    W, H = src.size; e = min(e, W-2*c, H-2*c); S = 2*c+e
    out = Image.new('RGBA', (S, S), (0, 0, 0, 0)); cx0, cy0 = W//2-e//2, H//2-e//2
    for box, at in [((0,0,c,c),(0,0)), ((W-c,0,W,c),(c+e,0)), ((0,H-c,c,H),(0,c+e)), ((W-c,H-c,W,H),(c+e,c+e)),
                    ((cx0,0,cx0+e,c),(c,0)), ((cx0,H-c,cx0+e,H),(c,c+e)), ((0,cy0,c,cy0+e),(0,c)), ((W-c,cy0,W,cy0+e),(c+e,c))]:
        out.paste(src.crop(box), at)
    return out

def finish(png, key, assets):
    r = subprocess.run([sys.executable, os.path.join(HERE, 'img_finish.py'), 'key', png, '--key', key, '--assets', assets, '--json'], capture_output=True, text=True)
    try: j = json.loads(r.stdout.strip().splitlines()[-1])
    except Exception: j = {'ok': False, 'error': (r.stdout + r.stderr)[-400:]}
    return j

PIECES = [
    # name, src, kind, maxSide, extra
    ('panel',   'k00_panel.png',   'nine',  None, {'corner': 0.12, 'out': 48, 'use': '메뉴 · 팝업 패널 (판 바탕은 CSS 그러데이션 #0E0F14→#1A1C24)'}),
    ('card',    'k02_card.png',    'nine',  None, {'corner': 0.13, 'out': 44, 'use': '선택 카드 (팀 · 모드 · 영웅 카드)'}),
    ('btn',     'k01_btn.png',     'btn',   512,  {'use': '메뉴 버튼 3상태 normal · hover · pressed (같은 크기, 가로 3조각)'}),
    ('score',   'k03_score.png',   'score', 512,  {'use': '점수판 틀 (양쪽 투명 원 = 문장 자리, 가운데 = 점수, 아래 턱 = 시계)'}),
    ('hero',    'k04_hero.png',    'hero',  512,  {'use': 'HUD 영웅 카드 (위 투명 창 = 초상, 아래 마름모 3칸 = 기력)'}),
    ('cutin',   'k05_cutin.png',   'x3',    512,  {'use': '컷인 띠 (가로로 늘림, CSS 로 기울임)'}),
    ('corner',  'k06_corner.png',  'fixed', 256,  {'use': '모서리 장식 (왼쪽 위 기준, 나머지는 scale(-1,1) · scale(1,-1) 로 뒤집기)'}),
    ('divider', 'k07_divider.png', 'fixed', 512,  {'use': '구분선 (가운데 매듭이 있어 비율 그대로 줄이기만)'}),
    ('cursor',  'k08_cursor.png',  'fixed', 256,  {'use': '선택 표시 (오른쪽을 가리킴)'}),
    ('combo',   'k09_combo.png',   'x3',    512,  {'use': '콤보 띠 "3연타!" 바탕 (가로로 늘림)'}),
    ('popup',   'k11_splat.png',   'fixed', 352,  {'use': '먹물 판 팝업 (먹 튐 위 금박 판, 의성어 · 알림 바탕) — 먹 튐 첫 안에서 나온 덤'}),
    ('swash',   'k10_swash.png',   'ink',   704, {'use': '전환 먹 획 (사선 칼 쓸기 0.25 초, mask-image 로도 씀)'}),
    ('splat',   'b9_splat.png',    'ink',   352,  {'use': '먹물 튐 (전환 · 팝업 · 타격 글자 뒤, 늘리지 않음)', 'stretch': False}),
]

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--raw', required=True); ap.add_argument('--assets', default=os.path.join(ROOT, 'assets'))
    ap.add_argument('--tmp', default=os.path.join(HERE, '.work', 'stage1', 'menu_art', '_cut'))
    a = ap.parse_args(); os.makedirs(a.tmp, exist_ok=True)
    kit = {'v': 1, '_doc': [
        'menu-art-kit (FABLE 2.2 · 3.1) 조각표 — tools/pipeline/ui_kit_slice.py 가 쓴다. 값은 모두 그림 px.',
        'kind: nine = border-image 9조각 (slice 사방 같은 값, 가운데는 비어 있음 → 판 바탕은 CSS 그러데이션) · x3 = 가로로만 늘리는 3조각 (slice.left/right, 위아래 0) · fixed = 늘리지 않음 (contain).',
        'nine 예: border: <slice>px solid transparent; border-image: url(assets/ui/frame_panel.webp) <slice> fill? / <slice>px round; (fill 은 빼고, background 는 CSS 그러데이션).',
        'x3 예: border-width: 0 <right>px 0 <left>px; border-image: url(...) 0 <right> 0 <left> fill / 0 <right>px 0 <left>px stretch;',
        'window · sockets = 다른 그림(초상 · 문장)을 얹을 자리 [x0, y0, x1, y1].'], 'pieces': {}}
    report = []
    for name, src, kind, ms, ex in PIECES:
        p = os.path.join(a.raw, src)
        if not os.path.exists(p): report.append((name, 'SKIP 원본 없음 ' + src)); continue
        im = bbox_crop(Image.open(p).convert('RGBA'))
        ent = {'kind': kind, 'use': ex['use'], 'src': src}
        if kind == 'nine':
            c = round(min(im.size) * ex['corner'])
            tile = nine(im, c, c)
            s = ex['out'] / c
            tile = clean_rgb(tile.resize((round(tile.width*s), round(tile.height*s)), Image.LANCZOS))
            out = os.path.join(a.tmp, 'frame_%s.png' % name); tile.save(out)
            j = finish(out, 'ui/frame_%s.webp' % name, a.assets)
            sl = ex['out']
            ent.update({'file': 'ui/frame_%s.webp' % name, 'w': tile.width, 'h': tile.height, 'slice': {'top': sl, 'right': sl, 'bottom': sl, 'left': sl},
                        'css': 'border: %dpx solid transparent; border-image: url("../assets/ui/frame_%s.webp") %d / %dpx round;' % (sl, name, sl, sl)})
            report.append((name, j))
        elif kind == 'btn':
            rows = split_rows(im)
            if len(rows) != 3: report.append((name, 'FAIL 줄 %d 개 (3 이어야)' % len(rows))); continue
            parts = [bbox_crop(im.crop((0, y0, im.width, y1))) for y0, y1 in rows]
            W = max(p.width for p in parts); H = max(p.height for p in parts)
            files = {}
            for st, part in zip(('normal', 'hover', 'pressed'), parts):
                cv = Image.new('RGBA', (W, H), (0, 0, 0, 0)); cv.alpha_composite(part, ((W-part.width)//2, (H-part.height)//2))
                cv = fit_max(cv, ms); out = os.path.join(a.tmp, 'btn_%s.png' % st); cv.save(out)
                j = finish(out, 'ui/btn_%s.webp' % st, a.assets); report.append(('btn_' + st, j)); files[st] = 'ui/btn_%s.webp' % st
                if st == 'normal': L, R = end_caps(cv); bw, bh = cv.size
            ent.update({'files': files, 'w': bw, 'h': bh, 'slice': {'top': 0, 'right': R, 'bottom': 0, 'left': L},
                        'css': 'border-style: solid; border-width: 0 %dpx 0 %dpx; border-image: url("../assets/ui/btn_normal.webp") 0 %d 0 %d fill / 0 %dpx 0 %dpx stretch; (hover · pressed 는 url 만 바꿈)' % (R, L, R, L, R, L)})
        else:
            im = fit_max(im, ms)
            key = ('ui/ink_%s.webp' if kind == 'ink' else 'ui/frame_%s.webp') % name
            out = os.path.join(a.tmp, os.path.basename(key).replace('.webp', '.png')); im.save(out)
            j = finish(out, key, a.assets); report.append((name, j))
            ent.update({'file': key, 'w': im.width, 'h': im.height})
            if kind == 'x3' or (kind == 'ink' and ex.get('stretch', True)):
                L, R = end_caps(im); ent['slice'] = {'top': 0, 'right': R, 'bottom': 0, 'left': L}
                ent['css'] = 'border-style: solid; border-width: 0 %dpx 0 %dpx; border-image: url("../assets/%s") 0 %d 0 %d fill / 0 %dpx 0 %dpx stretch;' % (R, L, key, R, L, R, L)
            if kind == 'hero': ent['window'] = inner_window(im)
            if kind == 'score':
                hs = holes_on_row(im, im.height//2 - 2)
                ent['sockets'] = [[h[0], None, h[1], None] for h in (hs[0], hs[-1])] if len(hs) >= 2 else []
                for s in ent['sockets']:
                    d = s[2]-s[0]; cy = im.height//2 - 2
                    # 세로 폭 = 같은 원이라 가로 폭과 같다고 보고 가운데 줄에서 위아래로 잰다
                    aa = im.getchannel('A'); xm = (s[0]+s[2])//2; y0 = cy; y1 = cy
                    while y0 > 0 and aa.getpixel((xm, y0)) < 128: y0 -= 1
                    while y1 < im.height-1 and aa.getpixel((xm, y1)) < 128: y1 += 1
                    s[1], s[3] = y0+1, y1
                if len(hs) >= 2: ent['slice'] = {'top': 0, 'right': im.width - hs[-1][0] + 6, 'bottom': 0, 'left': hs[0][1] + 6}
        kit['pieces'][name] = ent
    kp = os.path.join(a.assets, 'ui', 'kit.json')
    with open(kp, 'w') as f: json.dump(kit, f, ensure_ascii=False, indent=1); f.write('\n')
    bad = 0
    for n, j in report:
        if isinstance(j, str): print(n, j); bad += 1; continue
        print('%-14s %s %s %.1f KB q%s %sx%s' % (n, 'ok ' if j.get('ok') else 'FAIL', j.get('key', ''), j.get('bytes', 0)/1024, j.get('q', '?'), j.get('w'), j.get('h')) + ('' if j.get('ok') else ' ' + str(j.get('error', j))[:200]))
        bad += 0 if j.get('ok') else 1
    print('kit.json →', kp)
    return 1 if bad else 0

if __name__ == '__main__':
    sys.exit(main())
