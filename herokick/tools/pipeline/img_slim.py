#!/usr/bin/env python3
"""tools/pipeline/img_slim.py — 받는 양을 줄이려고 그림을 다시 담는다 (보이는 모습은 그대로). 파일은 새로 써서 이름만 바꿔 놓는다.

    python3 tools/pipeline/img_slim.py [--check] [gray] [sheets] [alpha] [faces]

gray    ui/menu/gray/<영웅>.webp — 메인 메뉴의 흑백 조각에서만 쓰고, 그 조각은 60u 폭의 기울어진 띠다 (screens/menu.js). 어느 화면 크기에서도 띠 밖은
        보이지 않으므로 띠에 여유를 두고 그 밖을 뭉갠다. 크기와 구도는 그대로라 놓는 코드는 바뀌지 않는다.
sheets  tex/fx/*_sheet.webp — 0.6초 동안 도는 플립북. 색 q70, 알파 q60.
alpha   cutins/*.webp · ui/menu/ball.webp · logo.webp — 비치는 정도(알파)만 16단계로 다시 담는다. 색의 자료는 한 바이트도 바뀌지 않는다
        (메뉴의 큰 그림 ui/menu/big 은 처음부터 이렇게 담겨 있다).
faces   ui/menu/faces.webp — 드림팀 벽의 작은 얼굴: portraits/*.webp 를 이름 차례로 8칸씩, 한 칸 192 로 모은 한 장 (screens/dream.js). 초상을 바꾸면 다시 돌린다.
이미 줄인 그림(다시 담아도 14 % 넘게 줄지 않는 것)은 건너뛴다: 몇 번을 돌려도 화질이 더 떨어지지 않는다.
"""
import io, os, struct, sys
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets')
TAN = 0.3            # 띠의 기울기 (stagekit.js 의 TAN)
EYE = 0.34           # 얼굴 높이 = 돌리는 축 (screens/menu.js 의 gy)
HALF = 0.105         # 띠의 반폭 / 그림의 폭: 휴대폰 0.064, 태블릿 0.047 + 여유


def pack(im, **o):
    b = io.BytesIO()
    im.save(b, 'WEBP', method=6, **o)
    return b.getvalue()


def gray(im):
    n = im.size[0]
    x = lambda y: 0.5 + TAN * (EYE - y)
    m = Image.new('L', im.size, 0)
    ImageDraw.Draw(m).polygon([((x(0) - HALF) * n, 0), ((x(0) + HALF) * n, 0), ((x(1) + HALF) * n, n), ((x(1) - HALF) * n, n)], fill=255)
    m = m.filter(ImageFilter.GaussianBlur(n * 0.008))
    return pack(Image.composite(im, im.filter(ImageFilter.GaussianBlur(n * 0.08)), m), quality=84)


def chunks(b):
    i, out = 12, []
    while i + 8 <= len(b):
        n = struct.unpack('<I', b[i + 4:i + 8])[0]
        out.append((b[i:i + 4], b[i + 8:i + 8 + n]))
        i += 8 + n + (n & 1)
    return out


def alpha(im, old):
    """알파 조각만 갈아 끼운 파일. 알파가 없으면 그대로"""
    c = chunks(old)
    if not any(t == b'ALPH' for t, _ in c):
        return old
    new = next(d for t, d in chunks(pack(im, quality=50, alpha_quality=70)) if t == b'ALPH')
    body = b''.join(t + struct.pack('<I', len(d)) + d + b'\0' * (len(d) & 1) for t, d in ((t, new if t == b'ALPH' else d) for t, d in c))
    return b'RIFF' + struct.pack('<I', 4 + len(body)) + b'WEBP' + body


def faces():
    d, n = os.path.join(ROOT, 'portraits'), 192
    ids = sorted(f for f in os.listdir(d) if f.endswith('.webp'))
    s = Image.new('RGB', (8 * n, -(-len(ids) // 8) * n))
    for k, f in enumerate(ids):
        s.paste(Image.open(os.path.join(d, f)).convert('RGB').resize((n, n), Image.LANCZOS), (k % 8 * n, k // 8 * n))
    return pack(s, quality=78)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')] or ['gray', 'sheets', 'alpha', 'faces']
    check, left = '--check' in sys.argv, 0
    jobs = []
    if 'gray' in args:
        d = os.path.join(ROOT, 'ui/menu/gray')
        jobs += [(os.path.join(d, f), gray, 'RGB') for f in sorted(os.listdir(d)) if f.endswith('.webp')]
    if 'sheets' in args:
        d = os.path.join(ROOT, 'tex/fx')
        jobs += [(os.path.join(d, f), lambda im: pack(im, quality=70, alpha_quality=60), None) for f in sorted(os.listdir(d)) if f.endswith('_sheet.webp')]
    if 'alpha' in args:
        d = os.path.join(ROOT, 'cutins')
        for path in [os.path.join(d, f) for f in sorted(os.listdir(d)) if f.endswith('.webp')] + [os.path.join(ROOT, 'ui/menu', f) for f in ('ball.webp', 'logo.webp')]:
            jobs.append((path, lambda im, p=path: alpha(im, open(p, 'rb').read()), 'RGBA'))
    if 'faces' in args:
        path, new = os.path.join(ROOT, 'ui/menu/faces.webp'), faces()
        if not os.path.exists(path) or open(path, 'rb').read() != new:
            left += 1
            print('ui/menu/faces.webp', '->', len(new))
            if not check:
                with open(path + '.new', 'wb') as f:
                    f.write(new)
                os.replace(path + '.new', path)
    a = b = 0
    for path, fn, mode in jobs:
        im = Image.open(path)
        im = im.convert(mode or im.mode)
        old, new = os.path.getsize(path), fn(im)
        ok = len(new) < old * (0.96 if 'cutins' in path or 'ui/menu/' in path and 'gray' not in path else 0.86)
        a += old
        b += len(new) if ok else old
        if not ok:
            continue
        left += 1
        print(os.path.relpath(path, ROOT), old, '->', len(new))
        if not check:
            with open(path + '.new', 'wb') as f:
                f.write(new)
            os.replace(path + '.new', path)
    print(f'{len(jobs)}장: {a / 1e6:.2f} MB -> {b / 1e6:.2f} MB')
    if check and left:
        sys.exit(1)


main()
