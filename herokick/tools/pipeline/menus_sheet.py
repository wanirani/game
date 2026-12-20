#!/usr/bin/env python3
# 메뉴 스킨 '스포츠풍' 주인 확인용 시트 (크레딧 0: 화면 캡처를 모아 붙일 뿐)
#
#   node tools/shot.mjs --preset menus --out <after>
#   node tools/shot.mjs --preset menus --no-assets --out <noart>
#   (경기 결과는 실험실에 아케이드 기록이 없어 기록 칸이 빠진다: 시트의 결과 그림은 기록을 넣어 따로 찍은 것)
#   python3 tools/pipeline/menus_sheet.py --before <전 캡처 폴더> --after <after> --noart <noart>
#
# <before> 는 스킨을 입히기 전의 `--preset ui` 캡처 폴더 (없으면 전/후 짝의 왼쪽이 빈 칸).
# 결과: docs/img/artdir/stage1/menus.jpg
import argparse, os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'docs/img/artdir/stage1/menus.jpg')
FONT = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
W, PAD, GAP = 2400, 40, 20
BG, TXT, DIM, HEAD = (11, 24, 56), (246, 249, 253), (160, 180, 220), (255, 210, 30)
TOKENS = [('밝은 파랑', '#1D5BFF'), ('짙은 파랑', '#0A2A8C'), ('하늘', '#49B6FF'), ('패널 흰색', '#F6F9FD'),
          ('먹 남색', '#0B1838'), ('선택 노랑', '#FFD21E'), ('잔디 초록', '#12B45A'), ('신호 빨강', '#E8323C')]
PAIRS = [('menu', '메인 메뉴'), ('teamselect', '팀 고르기'), ('vs', '대진 (VS)')]
REST = [('screen-pitchselect', '경기장 고르기'), ('screen-matchoptions', '경기 설정'), ('screen-loading', '불러오는 중'),
        ('screen-cup', '컵 대회 대진표'), ('item-cup.setup', '대회 설정'), ('item-cup.champion', '우승'),
        ('screen-dream', '드림팀 편성'), ('item-dream.pick', '드림팀 영웅 고르기'), ('screen-practice', '수련'),
        ('item-practice.result', '수련 결과'), ('screen-result', '경기 결과 (연출이 끝난 모습)'), ('screen-halftime', '하프타임'),
        ('screen-pause', '일시정지'), ('item-confirm', '확인 창'), ('screen-settings', '설정 (다른 흐름 화면, CSS 만)'),
        ('screen-help', '조작법 (다른 흐름 화면, CSS 만 · 길어서 굴림)')]
PHONE = [('screen-menu', '메인 메뉴: 2열'), ('screen-teamselect', '팀 고르기'), ('screen-pitchselect', '경기장 고르기'),
         ('screen-matchoptions', '경기 설정: 2열'), ('screen-vs', '대진'), ('screen-loading', '불러오는 중'),
         ('screen-cup', '대진표'), ('screen-dream', '드림팀'), ('screen-practice', '수련'),
         ('screen-settings', '설정: 아래로 굴림'), ('screen-help', '조작법: 아래로 굴림'), ('screen-result', '경기 결과: 기록 2열')]
NOART = [('screen-menu', '메인 메뉴'), ('screen-teamselect', '팀 고르기'), ('screen-vs', '대진'),
         ('screen-pitchselect', '경기장 고르기'), ('screen-cup', '대진표'), ('item-cup.champion', '우승')]
NOTES = [
    '패널은 스포츠, 영웅은 금박: 메뉴 패널 · 줄 · 버튼 · 막대 · 표는 모두 CSS (css/kit.css 토큰). 금박은 문장 · 영웅 카드 틀 · 붓글씨 이름에만.',
    '별점은 여덟 나라 모두 3.5 개: 지금 명단의 능력치 평균이 거의 같아서 그렇습니다 (6.83 ~ 6.93). 밸런스 쪽 결정.',
    '아직 웹 페이지처럼 보이는 화면: 조작법 (길어서 굴리는 표, 곧은 판), 설정 (긴 줄 목록), 수련 · 경기 결과 (자료 목록), 드림팀 편성 (입력 양식).',
    '경기 결과의 붉은 도장과 어두운 기록 칸은 다른 흐름(결과 연출)의 금박풍 조각입니다: 스포츠풍 패널 안에 둘지, 색을 맞출지 결정이 필요합니다.',
    '영웅 칸의 글자 초상 (강 · 세 · 광 ...) 은 영웅 그림이 들어오기 전의 임시 자리입니다.',
]


def F(n): return ImageFont.truetype(FONT, n)


def load(folder, name, size):
    p = os.path.join(folder, name) if folder else ''
    if p and os.path.exists(p):
        return Image.open(p).convert('RGB').resize(size, Image.LANCZOS)
    im = Image.new('RGB', size, (30, 44, 84))
    ImageDraw.Draw(im).text((size[0] // 2, size[1] // 2), '캡처 없음', font=F(28), fill=DIM, anchor='mm')
    return im


def grid(sheet, d, y, folder, items, cols, ratio, suffix=''):
    cw = (W - 2 * PAD - (cols - 1) * GAP) // cols
    ch = round(cw * ratio)
    for i, (key, cap) in enumerate(items):
        x = PAD + (i % cols) * (cw + GAP)
        yy = y + (i // cols) * (ch + 56)
        sheet.paste(load(folder, 'scene-uilab_%s%s.png' % (key, suffix), (cw, ch)), (x, yy))
        d.text((x, yy + ch + 8), cap, font=F(26), fill=TXT)
    return y + ((len(items) + cols - 1) // cols) * (ch + 56)


def section(d, y, title, sub=''):
    d.rectangle((PAD, y + 6, PAD + 10, y + 46), fill=HEAD)
    d.text((PAD + 24, y), title, font=F(40), fill=TXT)
    if sub: d.text((PAD + 24, y + 54), sub, font=F(24), fill=DIM)
    return y + (98 if sub else 66)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--before', default='')
    ap.add_argument('--after', required=True)
    ap.add_argument('--noart', default='')
    ap.add_argument('--out', default=OUT)
    a = ap.parse_args()

    sheet = Image.new('RGB', (W, 9000), BG)
    d = ImageDraw.Draw(sheet)
    y = PAD
    d.text((PAD, y), "페이블 1단계 · 메뉴 스킨 '스포츠풍'   (2026-12-20)", font=F(56), fill=HEAD); y += 78
    d.text((PAD, y), 'CSS 키트 (css/kit.css + css/ui.css) · 크레딧 0 · 글자는 모두 게임이 얹음 · 화면 캡처는 tools/shot.mjs --preset menus',
           font=F(26), fill=DIM); y += 56
    sw = (W - 2 * PAD - 7 * GAP) // 8
    for i, (name, hx) in enumerate(TOKENS):
        x = PAD + i * (sw + GAP)
        d.rectangle((x, y, x + sw, y + 70), fill=hx, outline=(73, 182, 255))
        d.text((x, y + 78), '%s  %s' % (name, hx), font=F(24), fill=TXT)
    y += 130

    y = section(d, y, '전 / 후', '왼쪽: 스킨을 입히기 전 (먹빛 카드형)   오른쪽: 스포츠풍 (데스크톱 1280x720)')
    pw = (W - 2 * PAD - GAP) // 2
    ph = round(pw * 9 / 16)
    for key, cap in PAIRS:
        sheet.paste(load(a.before, 'scene-uilab_screen-%s.png' % key, (pw, ph)), (PAD, y))
        sheet.paste(load(a.after, 'scene-uilab_screen-%s.png' % key, (pw, ph)), (PAD + pw + GAP, y))
        d.text((PAD, y + ph + 8), cap + ' · 전', font=F(28), fill=DIM)
        d.text((PAD + pw + GAP, y + ph + 8), cap + ' · 후', font=F(28), fill=TXT)
        y += ph + 62

    y = section(d, y + 10, '나머지 화면', '데스크톱 1280x720 · 맨 아래 띠는 키보드 / 패드 안내 (터치에서는 숨김)')
    y = grid(sheet, d, y, a.after, REST, 3, 9 / 16)
    y = section(d, y + 10, '폰 가로 844x390', '낮은 화면에서는 목록이 2열로 접히고, 팀 고르기는 깃발과 선수 이름을 숨깁니다')
    y = grid(sheet, d, y, a.after, PHONE, 3, 390 / 844, '_phone')
    y = section(d, y + 10, '그림을 막았을 때', '그림이 하나도 안 와도 CSS 바탕 · 패널 · 색 띠만으로 화면이 완성돼 보여야 함')
    y = grid(sheet, d, y, a.noart, NOART, 3, 9 / 16)
    y = section(d, y + 10, '알아 둘 점')
    for n in NOTES:
        d.text((PAD + 24, y), '· ' + n, font=F(26), fill=TXT); y += 44
    sheet = sheet.crop((0, 0, W, y + PAD))
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    sheet.save(a.out, quality=86, optimize=True)
    print(a.out, sheet.size, '%.0f KB' % (os.path.getsize(a.out) / 1024))


if __name__ == '__main__':
    main()
