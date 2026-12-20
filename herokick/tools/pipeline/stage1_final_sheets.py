#!/usr/bin/env python3
"""stage1_final_sheets.py — 아트 1단계 마지막 고름(redo 반영) 소유자 시트 3장.
  python3 tools/pipeline/stage1_final_sheets.py            → docs/img/artdir/stage1/{crests_flags,captains,menu_art}.jpg
게임에 들어간 파일(assets/ui · assets/portraits)과 주장 디자인(.work/inbox/*/design.png)만으로 그린다.
'바뀜' 노란 딱지 = 이번 redo 에서 바뀐 것. 메뉴 판은 스포츠풍(FABLE 2.2 '메뉴 스킨 결정: 스포츠풍') 모의로 보여 준다.
"""
import os
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
UI = os.path.join(ROOT, 'assets', 'ui'); OUT = os.path.join(ROOT, 'docs', 'img', 'artdir', 'stage1')
INBOX = os.path.join(HERE, '.work', 'inbox')
FONT = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
BLUE = (29, 91, 255); DEEP = (10, 42, 140); SKY = (73, 182, 255); WHITE = (246, 249, 253); NAVY = (11, 24, 56)
YEL = (255, 210, 30); GREEN = (18, 180, 90); RED = (232, 50, 60); GOLD = (232, 195, 106)

def F(n): return ImageFont.truetype(FONT, n)
def ui(n): return Image.open(os.path.join(UI, n)).convert('RGBA')

def field(w, h):
    """스포츠풍 바탕: 파랑 대각 그러데이션 + 가는 대각 줄무늬"""
    im = Image.new('RGB', (w, h), DEEP); px = im.load()
    for y in range(h):
        for x in range(0, w):
            t = min(1, max(0, (x + y * 0.6) / (w + h * 0.6)))
            c = [int(DEEP[i] + (BLUE[i] - DEEP[i]) * (1 - abs(t - 0.55) * 1.4)) for i in range(3)]
            if (x + y) % 14 < 2: c = [min(255, v + 10) for v in c]
            px[x, y] = tuple(c)
    return im

def badge(d, x, y, text='바뀜'):
    w = d.textlength(text, font=F(22)) + 20
    d.polygon([(x + 8, y), (x + w + 8, y), (x + w, y + 32), (x, y + 32)], fill=YEL)
    d.text((x + 12, y + 3), text, font=F(22), fill=NAVY)

def panel(img, x, y, w, h, title, rows=(), sel=0):
    """흰 평행사변형 판(12도) + 굵은 파란 머리띠 + 딱딱한 그림자 + 노란 고른 줄"""
    d = ImageDraw.Draw(img); k = int(h * 0.2126)  # tan 12°
    P = lambda dx, dy, ww, hh: [(x + dx + k * (h - dy) / h, y + dy), (x + dx + ww + k * (h - dy) / h, y + dy),
                                (x + dx + ww + k * (h - dy - hh) / h, y + dy + hh), (x + dx + k * (h - dy - hh) / h, y + dy + hh)]
    sh = [(px + 10, py + 10) for px, py in P(0, 0, w, h)]
    d.polygon(sh, fill=NAVY); d.polygon(P(0, 0, w, h), fill=WHITE); d.polygon(P(0, 0, w, 56), fill=BLUE)
    d.text((x + k + 22, y + 9), title, font=F(32), fill=WHITE)
    for i, r in enumerate(rows):
        ry = 76 + i * 50
        if i == sel: d.polygon(P(10, ry - 4, w - 20, 44), fill=YEL)
        d.text((x + k * (h - ry) / h + 34 + (12 if i == sel else 0), y + ry), ('▶ ' if i == sel else '   ') + r, font=F(28), fill=NAVY)

def sheet(w, h, title, sub):
    img = field(w, h); d = ImageDraw.Draw(img)
    d.rectangle((0, 0, w, 130), fill=DEEP); d.rectangle((0, 126, w, 132), fill=YEL)
    d.text((30, 18), title, font=F(46), fill=WHITE); d.text((30, 80), sub, font=F(22), fill=(200, 215, 255))
    return img, d

def label_box(img, x, y, w, h, fill=WHITE):
    ImageDraw.Draw(img).rectangle((x, y, x + w, y + h), fill=fill)

def thumb(im, w, h, bg=None):
    im = im.copy(); im.thumbnail((w, h), Image.LANCZOS)
    c = Image.new('RGBA', (w, h), bg or (0, 0, 0, 0)); c.alpha_composite(im, ((w - im.width) // 2, (h - im.height) // 2)); return c

def figcrop(im, pad=24):
    from PIL import ImageChops
    rgb = im.convert('RGB'); bgc = rgb.getpixel((5, 5))
    diff = ImageChops.difference(rgb, Image.new('RGB', rgb.size, bgc)).convert('L').point(lambda v: 255 if v > 30 else 0)
    b = diff.getbbox()
    if not b: return im
    return im.crop((max(0, b[0]-pad), max(0, b[1]-pad), min(im.width, b[2]+pad), min(im.height, b[3]+pad)))

TEAMS = [('kor', '대한민국'), ('jpn', '일본'), ('chn', '중국'), ('fra', '프랑스'), ('eng', '영국'), ('ita', '이탈리아(로마)'), ('gre', '그리스'), ('egy', '이집트')]

def crests_flags():
    W = 2000; img, d = sheet(W, 2345, '1단계 최종: 문장 8 · 깃발 8 (금 테 배지 = 영웅 쪽 금박 유지)',
                            '각 문장: 512 원본 | 32 px 실제 크기 (파랑 · 흰 판 · 남색 · 잔디) + 4배 확대.  R01 = 8개 모두 같은 원 상자(지름 472 / 512)로 다시 맞춤 · 중국 = 용머리로 새로 (R12) · 중국 깃발 = 평평하게 (R13)')
    y = 160
    for i, (t, name) in enumerate(TEAMS):
        x = 30 + (i % 2) * 985; yy = y + (i // 2) * 330
        label_box(img, x, yy, 950, 300)
        em = ui('emblem_%s.webp' % t); img.paste(em.resize((260, 260), Image.LANCZOS), (x + 20, yy + 20), em.resize((260, 260), Image.LANCZOS))
        s = em.resize((32, 32), Image.LANCZOS)
        for j, col in enumerate([BLUE, WHITE, NAVY, GREEN]):
            b = Image.new('RGBA', (140, 150), col + (255,)); b.alpha_composite(s, (10, 10)); b.alpha_composite(s.resize((96, 96), Image.NEAREST), (36, 48))
            img.paste(b.convert('RGB'), (x + 300 + j * 158, yy + 20))
        d.text((x + 300, yy + 190), '%s (%s)' % (name, t), font=F(34), fill=NAVY)
        cap = {'kor': '호랑이 B (승인됨) — 원 상자 기준', 'chn': '용머리 A (32 px 에서 머리가 읽힘, B 는 테가 두꺼워 가족이 깨짐)',
               'fra': '가운데로 다시 맞춤 (전에 10 px 위 · 왼쪽)', 'eng': '가운데로 다시 맞춤 (전에 10 px 위 · 왼쪽)', 'gre': '가운데로 다시 맞춤 (전에 10 px 위 · 왼쪽)'}.get(t, '크기 · 자리를 대한민국과 같게')
        d.text((x + 300, yy + 240), cap, font=F(20), fill=(60, 70, 100))
        if t != 'kor': badge(d, x + 830, yy + 192, '새로' if t == 'chn' else '맞춤')
    y2 = y + 4 * 330 + 20
    d.text((30, y2), '깃발 8 — 국기 색 바탕 + 경기복 색 테 + 가운데 문장 상징 (팀 선택 배경 · 깃대는 코드가 펄럭임)', font=F(28), fill=WHITE)
    for i, (t, name) in enumerate(TEAMS):
        x = 30 + (i % 4) * 490; yy = y2 + 50 + (i // 4) * 340
        label_box(img, x, yy, 470, 320)
        f = thumb(ui('flag_%s.webp' % t), 440, 275); img.paste(f, (x + 15, yy + 10), f)
        d.text((x + 15, yy + 285), name, font=F(24), fill=NAVY)
        if t == 'chn': badge(d, x + 370, yy + 284, '새로')
    y3 = y2 + 50 + 2 * 340 + 10
    d.multiline_text((30, y3), '소유자 확인: 프랑스 · 이탈리아 문장 안쪽은 세 색 띠 (승인된 대한민국 소용돌이와 같은 정도의 빌림) — 괜찮은지?\n이탈리아 금 독수리 + 초록 · 흰 · 빨강은 작게 보면 다른 나라 국기로 읽힐 수 있음 → 자주색 바탕안(R19)은 소유자 답을 받은 뒤에.', font=F(24), fill=YEL, spacing=10)
    img.save(os.path.join(OUT, 'crests_flags.jpg'), quality=86); return img.size

CAPS = [('kor', 'yi_sunsin', '이순신', 'A'), ('jpn', 'miyamoto_musashi', '미야모토 무사시', 'A'), ('chn', 'guan_yu', '관우', 'A'), ('fra', 'napoleon', '나폴레옹', 'B'),
        ('eng', 'king_arthur', '아서 왕', 'A'), ('ita', 'julius_caesar', '율리우스 카이사르', 'D'), ('gre', 'alexander', '알렉산드로스', 'A'), ('egy', 'ramesses_ii', '람세스 2세', 'A')]

def captains():
    W = 2600; img, d = sheet(W, 2330, '1단계 최종: 주장 8 디자인 (3D 입력) · 초상',
                            '생성기 추천을 모두 그대로 (아트 디렉터 뒤집기 없음). 이순신 밝은 색 후보 C · D (R17) 는 아래 — 검은 몫 기준(12%) 을 못 넘어 지금은 A 유지, 소유자가 고름')
    cw = 315
    for i, (t, hid, name, pick) in enumerate(CAPS):
        x = 20 + i * cw; label_box(img, x, 160, cw - 10, 900)
        dz = figcrop(Image.open(os.path.join(INBOX, t, hid, 'design.png')).convert('RGBA')); dz = thumb(dz, cw - 30, 780, (225, 228, 235, 255))
        img.paste(dz, (x + 10, 170))
        em = ui('emblem_%s_s.webp' % t); img.paste(em, (x + 10, 960), em)
        d.text((x + 82, 962), name, font=F(26), fill=NAVY); d.text((x + 82, 1000), '디자인 %s' % pick, font=F(20), fill=(60, 70, 100))
    d.text((30, 1080), '초상 (메뉴 · 팀 선택에 쓰는 512 px) — 이순신은 승인된 금박 초상, 나머지 7은 디자인 가슴 위 임시 자름 (R14: 주장 고름을 소유자가 승인한 뒤 금박 초상으로, 7 크레딧)', font=F(22), fill=WHITE)
    for i, (t, hid, name, pick) in enumerate(CAPS):
        x = 20 + i * cw; p = Image.open(os.path.join(ROOT, 'assets', 'portraits', hid + '.webp')).convert('RGBA')
        img.paste(p.resize((cw - 10, cw - 10), Image.LANCZOS).convert('RGB'), (x, 1120))
        d.text((x + 6, 1120 + cw - 44), '승인' if hid == 'yi_sunsin' else '임시', font=F(24), fill=YEL if hid == 'yi_sunsin' else WHITE)
    y = 1120 + cw + 20
    d.text((30, y), '이순신 밝은 색 다시 그리기 (R17, 3 크레딧): 코발트 겉옷 · 밝은 강철 · 진홍 띠와 안감. 그림 속 거의 검은(명도 < 0.12) 몫: A 23% → C 16% · D 13% (B 9%)', font=F(22), fill=YEL)
    for j, (f, cap) in enumerate([('design_A.png', 'A (지금 고름)'), ('design_C.png', 'C 새 후보'), ('design_D.png', 'D 새 후보 · 빨강 가장 많음')]):
        x = 30 + j * 560; label_box(img, x, y + 40, 540, 760)
        im = Image.open(os.path.join(INBOX, 'kor', 'yi_sunsin', 'design_candidates', f)).convert('RGBA'); im = thumb(im, 520, 690, (225, 228, 235, 255))
        img.paste(im, (x + 10, y + 50)); d.text((x + 14, y + 750), cap, font=F(24), fill=NAVY)
        if j: badge(d, x + 440, y + 748, '새로')
    d.multiline_text((1730, y + 60), '읽는 법\n- 손은 모두 비었고, 발은 잘리지 않았고,\n  무릎 아래로 늘어진 것 없음, 글자 · 피 없음\n- 머리 크기: 7.5~9 머리 (승인된 광개토와 같음)\n- 팀 색: 프 · 영 · 이 · 그 · 이집트 강함,\n  한 · 일 · 중 은 강조만. 이순신 · 무사시 ·\n  나폴레옹 셋이 파랑 위주\n- D 를 고르면 한국과 일본이 덜 헷갈림\n- 2단계 시트에서 장화 명도를 더 올림 (R20)', font=F(22), fill=WHITE, spacing=10)
    img.save(os.path.join(OUT, 'captains.jpg'), quality=86); return img.size

BGS = [('bg_title.webp', '타이틀 (승인, 금박 유지)', 0), ('bg_quick.webp', '빠른 대전', 1), ('bg_league.webp', '리그 (새)', 2), ('bg_cup.webp', '컵', 1),
       ('bg_worldcup.webp', '월드컵 (새)', 2), ('bg_career.webp', '도전 모드 (새)', 2), ('bg_dream.webp', '드림팀', 1), ('bg_practice.webp', '수련', 1),
       ('bg_edit.webp', '에디트 (새)', 2), ('bg_watch.webp', '관전 (새)', 2), ('bg_help.webp', '도움말 (새)', 2), ('bg_settings.webp', '설정', 1),
       ('bg_bracket.webp', '대진표 (판 전체 밑)', 1), ('bg_vs.webp', 'VS (유지, 팀 색 위에 겹쳐 씀)', 0),
       ('bg_hero_walkout.webp', '옛 빠른 대전 → 경기 전 입장 · 불러오기', 3), ('bg_hero_ceremony.webp', '옛 컵 → 우승 시상', 3)]

def menu_art():
    W = 2400; img, d = sheet(W, 3680, '1단계 최종: 메뉴 그림 — "판은 스포츠, 영웅은 금박"',
                            '메뉴 배경을 밝은 낮 경기장으로 다시 (R02~R11, R18). 위의 흰 판 · 파란 머리띠 · 노란 고른 줄은 CSS 로 만들 스포츠풍 모의(그림 아님, 글자는 게임이 얹음). 어두운 옛 배경은 .work/stage1/_dark/ 에 보관')
    # 큰 모의 한 장
    bg = ui('bg_quick.webp').convert('RGB').resize((1600, 900), Image.LANCZOS)
    mock = bg.copy(); m = Image.new('RGBA', (1600, 900), (10, 42, 140, 0)); md = ImageDraw.Draw(m)
    for x in range(-900, 1600, 18): md.line((x, 900, x + 900, 0), fill=(29, 91, 255, 60), width=2)
    md.polygon([(0, 0), (720, 0), (560, 900), (0, 900)], fill=(29, 91, 255, 150))
    mock = Image.alpha_composite(mock.convert('RGBA'), m).convert('RGB')
    panel(mock, 70, 140, 470, 520, '모드 고르기', ['대전', '리그', '컵', '월드컵', '도전 모드', '드림팀', '수련', '에디트'], sel=1)
    md2 = ImageDraw.Draw(mock); md2.rectangle((0, 846, 1600, 900), fill=DEEP); md2.text((30, 856), 'Ⓐ 고르기    Ⓑ 뒤로    ◀▶ 바꾸기', font=F(26), fill=WHITE)
    img.paste(mock, (30, 160)); badge(d, 1640, 170, '스포츠풍 모의')
    d.multiline_text((1660, 230), '판 색 토큰\n밝은 파랑 #1D5BFF\n짙은 파랑 #0A2A8C\n하늘 #49B6FF\n흰 판 #F6F9FD\n글자 남색 #0B1838\n고른 줄 노랑 #FFD21E\n잔디 초록 #12B45A\n뒤로 빨강 #E8323C\n\n금박 조각(frame_* · btn_*)은\n메뉴 판에 쓰지 않고\n컷인 · 영웅 카드 · 콤보 띠에만', font=F(26), fill=WHITE, spacing=10)
    for i, c in enumerate([BLUE, DEEP, SKY, WHITE, NAVY, YEL, GREEN, RED]):
        d.rectangle((2290, 268 + i * 36, 2340, 296 + i * 36), fill=c, outline=WHITE)
    y = 1090
    d.text((30, y), '모드 배경 (1920×1080, 280 KB 아래) — 노란 딱지 = 이번에 바뀜 / 새로', font=F(28), fill=WHITE); y += 46
    tw, th = 570, 321
    for i, (f, cap, kind) in enumerate(BGS):
        x = 30 + (i % 4) * (tw + 14); yy = y + (i // 4) * (th + 64)
        im = ui(f).convert('RGB').resize((tw, th), Image.LANCZOS); img.paste(im, (x, yy))
        label_box(img, x, yy + th, tw, 50, WHITE if kind != 3 else (220, 225, 235))
        d.text((x + 10, yy + th + 10), cap, font=F(24), fill=NAVY)
        if kind in (1, 2): badge(d, x + tw - 90, yy + 8, '바뀜' if kind == 1 else '새로')
        if kind == 3: badge(d, x + tw - 140, yy + 8, '영웅 순간')
    y = y + 4 * (th + 64) + 10
    d.text((30, y), '영웅 순간 조각 (금박 유지): 영웅 카드 · 콤보 띠 · 컷인 이름판 · 점수 틀 · 카드 틀(다시 자름, R16)', font=F(28), fill=WHITE); y += 50
    label_box(img, 30, y, 2340, 470, (40, 44, 60))
    hero = ui('frame_hero.webp'); img.paste(hero.resize((256, 384), Image.LANCZOS), (60, y + 40), hero.resize((256, 384), Image.LANCZOS))
    card = ui('frame_card.webp'); sl = 82
    import menu_art_sheet as mas
    c1 = mas.nine_draw(card, sl, 300, 420); c2 = mas.nine_draw(card, sl, 420, 300)
    img.paste(c1, (360, y + 25), c1); img.paste(c2, (700, y + 85), c2); badge(d, 360, y + 430, '다시 자름')
    combo = ui('frame_combo.webp'); cb = mas.x3_draw(combo, 43, 44, 760, 110); img.paste(cb, (1160, y + 40), cb)
    cut = ui('frame_cutin.webp'); ct = mas.x3_draw(cut, 41, 38, 620, 90); img.paste(ct, (1160, y + 190), ct)
    sc = ui('frame_score.webp'); sct = thumb(sc, 560, 140); img.paste(sct, (1160, y + 300), sct)
    for j, t in enumerate(['kor', 'chn']):
        e = ui('emblem_%s.webp' % t).resize((64, 64), Image.LANCZOS)
    tro = thumb(ui('trophy.webp'), 260, 340); img.paste(tro, (2060, y + 60), tro)
    y += 490
    d.text((30, y), '원소 아이콘 10 (32 px 에서도 읽힘, 흰 · 파랑 · 남색 판 위) · 경기장 카드 8 (달 · 흙마당은 글자 같은 무늬를 지움, 흙마당 종이 테두리 자름 — R15)', font=F(24), fill=WHITE); y += 44
    icons = ['fire', 'water', 'wind', 'earth', 'thunder', 'light', 'dark', 'ice', 'steel', 'spirit']
    for j, col in enumerate([WHITE, BLUE, NAVY]):
        label_box(img, 30, y + j * 80, 1100, 76, col)
        for i, n in enumerate(icons):
            ic = ui('icon_%s.webp' % n); s = ic.resize((64, 64), Image.LANCZOS); img.paste(s, (50 + i * 106, y + 6 + j * 80), s)
            s2 = ic.resize((32, 32), Image.LANCZOS); img.paste(s2, (50 + i * 106 + 66, y + 22 + j * 80), s2)
    pitches = ['grass', 'dirt', 'beach', 'moon', 'ice', 'volcano', 'palace', 'desert']
    for i, p in enumerate(pitches):
        x = 1160 + (i % 4) * 302; yy = y + (i // 4) * 180
        im = ui('pitch_%s.webp' % p).convert('RGB').resize((290, 163), Image.LANCZOS); img.paste(im, (x, yy))
        if p in ('dirt', 'moon'): badge(d, x + 200, yy + 4, '고침')
    img.save(os.path.join(OUT, 'menu_art.jpg'), quality=85); return img.size

if __name__ == '__main__':
    import sys; sys.path.insert(0, HERE)
    print('crests_flags', crests_flags()); print('captains', captains()); print('menu_art', menu_art())
