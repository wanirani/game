# 메뉴 그림 굽기: 큰 영웅 · 두 색 초상 · 회색 초상 · 팀 밤 바탕 · 화면 바탕 · 경기장 그림. 쓰는 법은 README.md
#   art.py hero <id…>      새 영웅 한 사람 몫 (duo, 주 메뉴에 서면 gray 도, --big 이면 큰 그림도)
#   art.py team <id…>      새 팀 한 벌 (night + 다섯 명의 duo + 주장의 big)
#   art.py big|duo|gray|night|pitch|key|shirt [id…]   한 가지만. id 를 빼면 정해진 것 전부
import argparse, glob, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import numpy as np
from PIL import Image, ImageFilter, ImageOps

# 큰 그림을 싣는 열셋: 주장 여덟 + 주 메뉴 · 설정 · 조작법에 서는 다섯. 나머지 영웅은 assets/cutins 를 그대로 쓴다.
BIG_EXTRA = ['hua_mulan', 'elizabeth_i', 'leonardo_da_vinci', 'zhuge_liang', 'jeanne_darc']
MAIN = ['yi_sunsin', 'hua_mulan', 'julius_caesar', 'alexander', 'miyamoto_musashi', 'elizabeth_i']   # 회색 초상은 주 메뉴의 여섯만 쓴다 (src/ui/menupics.js 의 MAIN_HEROES)
BIG_W, BIG_Q = 2720, 80
BIG_BUDGET = 3000000                                                                  # 열셋 합의 상한 (바이트)
KEYS = ['night', 'dawn', 'town', 'desk', 'locker', 'training', 'tunnel']


def frame(im):
    """컷인과 같은 구도: 가운데를 16:9 로 자른다 (asset_specs.json 의 cutins 줄과 같은 규칙)."""
    w, h = im.size
    if w * 9 > h * 16:
        n = round(h * 16 / 9); x = (w - n) // 2; return im.crop((x, 0, x + n, h))
    n = round(w * 9 / 16); y = (h - n) // 2; return im.crop((0, y, w, y + n))


def source(h):
    f = sorted(glob.glob(os.path.join(INBOX, '*', h, 'cutin.png')))
    return f[0] if f else None


def big(ids, width=BIG_W, q=BIG_Q):
    for h in heroes(ids):
        f = source(h)
        if f:                                                                         # 원본이 있으면 그 화소를 그대로 쓴다. 키우지도 날 세우지도 않는다
            im = frame(Image.open(f).convert('RGBA'))
            if im.width > width:
                im = im.convert('RGBa').resize((width, round(width * 9 / 16)), Image.LANCZOS).convert('RGBA')
        else:                                                                         # 없으면 1280 컷인을 1.6 배로. 눈에 띄게 무르다
            print('주의: %s 의 큰 원본(cutin.png)이 %s 에 없어 1280 컷인을 키웁니다' % (h, INBOX))
            im = Image.open(os.path.join(ASSETS, 'cutins', h + '.webp')).convert('RGBA')
            im = im.resize((2048, 1152), Image.LANCZOS); a = im.getchannel('A')
            im = im.convert('RGB').filter(ImageFilter.UnsharpMask(radius=2.2, percent=70, threshold=2)); im.putalpha(a)
        save(im, 'big/%s.webp' % h, q, alpha_quality=60)
    fs = glob.glob(os.path.join(MENU, 'big', '*.webp')); n = sum(map(os.path.getsize, fs))
    print('big/ %d장 합 %.2f MB (상한 %.1f)' % (len(fs), n / 1e6, BIG_BUDGET / 1e6))
    if n > BIG_BUDGET:
        sys.exit('상한을 넘었습니다: --q 를 낮추거나 장수를 줄이세요')


def portrait(h, size):
    """초상. 512 보다 크게 구울 때는 1024 원본(portrait.png)을 쓴다"""
    f = sorted(glob.glob(os.path.join(INBOX, '*', h, 'portrait.png'))) if size > 512 else None
    if size > 512 and not f:
        print('주의: %s 의 초상 원본이 없어 512 초상을 키웁니다' % h)
    return Image.open(f[0] if f else os.path.join(ASSETS, 'portraits', h + '.webp')).convert('RGB')


def duo(ids, size=768):
    for h in heroes(ids):
        g = ImageOps.grayscale(portrait(h, size))
        v = np.asarray(ImageOps.autocontrast(g, cutoff=1).resize((size, size), Image.LANCZOS), float) / 255
        save(ladder(v ** 1.12, [0, .38, .74, 1], ramp_of(TEAM_OF[h], DUO)), 'duo/%s.webp' % h, 70)


def gray(ids, size=1024):
    for h in heroes(ids):
        im = ImageOps.autocontrast(ImageOps.grayscale(portrait(h, size)), cutoff=1)
        save(im if im.width == size else im.resize((size, size), Image.LANCZOS), 'gray/%s.webp' % h, 66, method=4)


def night(ids):
    f = raw('night.png')
    if f:
        im = Image.open(f).convert('RGB').crop((560, 0, 2048, 1152))
    else:                                                                             # 원본이 없으면 실린 1600 바탕에서 같은 자리를 자른다
        im = Image.open(os.path.join(MENU, 'key_night.webp')).convert('RGB').crop((438, 0, 1600, 900))
    im = ImageOps.autocontrast(ImageOps.grayscale(im), cutoff=.6).resize((930, 720), Image.LANCZOS)
    v = np.clip(np.asarray(im, float) / 255 * 1.15, 0, 1) ** .62
    for t in ids:
        save(ladder(v, [0, .42, .78, 1], ramp_of(t, NIGHT)), 'night_%s.webp' % t, 62)


def pitch(ids):
    for t in ids:
        f = os.path.join(ASSETS, 'ui', 'pitch_%s.webp' % t)
        if not os.path.exists(f):
            sys.exit('경기장 그림이 없습니다: ' + f)
        im = ImageOps.autocontrast(ImageOps.grayscale(Image.open(f).convert('RGB')), cutoff=3).resize((896, 504), Image.LANCZOS)
        save(im.point(lambda v: min(255, int(70 + v * .86))), 'pitch_%s.webp' % t, 60, method=4)   # 어두운 쪽을 들어 글자 뒤에서 죽지 않게


def key(ids):
    for k in ids:
        f = raw(k + '.png') or sys.exit('원본이 없습니다: %s/%s.png' % (RAW, k))
        save(Image.open(f).convert('RGB').resize((1600, 900), Image.LANCZOS), 'key_%s.webp' % k, 74)


def shirt(_=None):
    f = raw('shirt.png') or sys.exit('원본이 없습니다: %s/shirt.png' % RAW)
    s = Image.open(f).convert('RGBA'); s = s.crop(s.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())
    s.thumbnail((640, 760), Image.LANCZOS); save(s, 'shirt.webp', 84)


def hero(ids, with_big=False):
    duo(ids); gray([h for h in ids if h in MAIN])
    if with_big:
        big(ids)


def team(ids):
    for t in ids:
        if t not in TEAMS:
            sys.exit('모르는 팀: %s' % t)
        night([t]); duo(TEAMS[t]['lineup']); big([TEAMS[t]['captain']])


ALL = {
    'big': CAPTAINS + BIG_EXTRA, 'duo': list(TEAM_OF), 'gray': MAIN, 'night': list(TEAMS) + ['dream'], 'key': KEYS, 'shirt': [],
    'pitch': sorted(os.path.basename(f)[6:-5] for f in glob.glob(os.path.join(ASSETS, 'ui', 'pitch_*.webp')) if not f.endswith('_s.webp')),
}

if __name__ == '__main__':
    p = argparse.ArgumentParser(description='메뉴 그림 굽기 (README.md)')
    p.add_argument('what', choices=['hero', 'team'] + list(ALL)); p.add_argument('ids', nargs='*')
    p.add_argument('--big', action='store_true', help='hero: 큰 그림도'); p.add_argument('--q', type=int, default=BIG_Q, help='big 의 화질')
    p.add_argument('--size', type=int, help='duo(기본 768) · gray(기본 1024) 의 한 변. 512 보다 크면 1024 원본에서 굽는다')
    a = p.parse_args()
    if a.what == 'hero':
        hero(a.ids or p.error('영웅 id 를 적으세요'), a.big)
    elif a.what == 'team':
        team(a.ids or p.error('팀 id 를 적으세요'))
    elif a.what == 'big':
        big(a.ids or ALL['big'], q=a.q)
    elif a.size and a.what in ('duo', 'gray'):
        globals()[a.what](a.ids or ALL[a.what], a.size)
    else:
        globals()[a.what](a.ids or ALL[a.what])
