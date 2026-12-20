#!/usr/bin/env python3
"""menu_art_sheet.py — 1단계 menu-art-kit 소유자 검수 시트 (docs/img/artdir/stage1/menu_art.jpg).
게임에 들어간 결과물(assets/ui/*)만으로 그린다: 키트 조각(어두운 · 중간 회색 바탕), 조각으로 조립한 모의 패널 · HUD,
모드 배경 5, VS(양쪽 팀 색 물들임 예), 대진표 + 트로피, 원소 아이콘 10(32 px 포함), 경기장 카드 8.
  python3 tools/pipeline/menu_art_sheet.py [--out docs/img/artdir/stage1/menu_art.jpg]
"""
import argparse, json, os
from PIL import Image, ImageDraw, ImageFont, ImageChops

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
UI = os.path.join(ROOT, 'assets', 'ui')
FONT = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
GOLD = (232, 195, 106); TXT = (225, 225, 230); DIM = (150, 150, 160); BG = (13, 14, 19)

def F(n): return ImageFont.truetype(FONT, n)
def ui(n): return Image.open(os.path.join(UI, n)).convert('RGBA')

def nine_draw(tile, sl, w, h):
    S = tile.width; e = S - 2*sl; out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    def put(b, d):
        dw, dh = d[2]-d[0], d[3]-d[1]
        if dw > 0 and dh > 0: out.alpha_composite(tile.crop(b).resize((dw, dh), Image.LANCZOS), (d[0], d[1]))
    c = sl
    put((0,0,c,c),(0,0,c,c)); put((c+e,0,S,c),(w-c,0,w,c)); put((0,c+e,c,S),(0,h-c,c,h)); put((c+e,c+e,S,S),(w-c,h-c,w,h))
    put((c,0,c+e,c),(c,0,w-c,c)); put((c,c+e,c+e,S),(c,h-c,w-c,h)); put((0,c,c,c+e),(0,c,c,h-c)); put((c+e,c,S,c+e),(w-c,c,w,h-c))
    return out

def x3_draw(im, L, R, w, h=None):
    """가로 3조각: 양 끝은 비율 유지, 가운데만 늘림 (CSS border-image stretch 와 같은 셈)"""
    s = (h or im.height) / im.height; H = round(im.height*s); l = round(L*s); r = round(R*s)
    out = Image.new('RGBA', (w, H), (0, 0, 0, 0))
    out.alpha_composite(im.crop((0, 0, L, im.height)).resize((l, H), Image.LANCZOS), (0, 0))
    out.alpha_composite(im.crop((im.width-R, 0, im.width, im.height)).resize((r, H), Image.LANCZOS), (w-r, 0))
    out.alpha_composite(im.crop((L, 0, im.width-R, im.height)).resize((max(1, w-l-r), H), Image.LANCZOS), (l, 0))
    return out

def grad(w, h, c0=(14, 15, 20), c1=(26, 28, 36)):
    g = Image.new('RGBA', (w, h)); d = ImageDraw.Draw(g)
    for y in range(h):
        t = y/(h-1); d.line([(0, y), (w, y)], fill=tuple(round(c0[i]+(c1[i]-c0[i])*t) for i in range(3))+(255,))
    return g

def text_c(d, xy, s, f, fill=TXT, anchor='mm'): d.text(xy, s, font=f, fill=fill, anchor=anchor)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--out', default=os.path.join(ROOT, 'docs/img/artdir/stage1/menu_art.jpg')); a = ap.parse_args()
    kit = json.load(open(os.path.join(UI, 'kit.json')))['pieces']
    W = 2400; sheet = Image.new('RGBA', (W, 5200), BG+(255,)); d = ImageDraw.Draw(sheet)
    y = 30
    d.text((40, y), '페이블 1단계 · 메뉴 그림과 UI 틀 키트   금박 붓 활극 (2026-12-20)', font=F(56), fill=GOLD); y += 80
    d.text((40, y), 'Higgsfield 46 크레딧 · 모두 assets/ui/ 에 들어감 (틀 조각 · 버튼 · 배경 · VS · 대진표 · 트로피 · 원소 아이콘 · 경기장 카드) · 글자는 모두 게임이 얹음', font=F(26), fill=DIM); y += 50
    def section(t):
        nonlocal y
        d.line([(40, y), (W-40, y)], fill=(169, 121, 43), width=2); y += 16
        d.text((40, y), t, font=F(36), fill=TXT); y += 60
    # ① 키트 조각
    section('① 틀 키트 16조각 — 위: 어두운 바탕, 아래: 중간 회색 바탕 (가장자리 번짐 · 흰 테두리 없는지 확인)')
    names = [('frame_panel.webp','패널 9조각'),('frame_card.webp','카드 9조각'),('btn_normal.webp','버튼 보통'),('btn_hover.webp','버튼 가리킴'),('btn_pressed.webp','버튼 누름'),
             ('frame_score.webp','점수판'),('frame_hero.webp','영웅 카드'),('frame_cutin.webp','컷인 띠'),('frame_corner.webp','모서리 장식'),('frame_divider.webp','구분선'),
             ('frame_cursor.webp','선택 표시'),('frame_combo.webp','콤보 띠'),('frame_popup.webp','먹물 판 팝업(덤)'),('ink_swash.webp','먹 획 (전환)'),('ink_splat.webp','먹물 튐')]
    T = 260; per = 8
    for row in range(2):
        for bgi, bgc in enumerate([(16, 17, 22), (110, 110, 115)]):
            for i, (n, lab) in enumerate(names[row*per:(row+1)*per]):
                x = 40 + i*(T+30); yy = y + bgi*(T+12)
                tile = Image.new('RGBA', (T, T), bgc+(255,)); im = ui(n); im.thumbnail((T-16, T-16)); tile.alpha_composite(im, ((T-im.width)//2, (T-im.height)//2))
                sheet.alpha_composite(tile, (x, yy))
                if bgi == 1: text_c(d, (x+T//2, yy+T+22), lab, F(24))
        y += 2*(T+12) + 50
    # ② 조립 모의
    section('② 조각으로 조립한 모의 화면 — 패널 = 9조각 틀 + CSS 그러데이션, 버튼 = 3조각으로 가로 늘림, 점수판 · 영웅 카드에 문장 · 초상을 얹음')
    mock = ui('bg_quick.webp').resize((1200, 675), Image.LANCZOS); md = ImageDraw.Draw(mock)
    pw, ph = 470, 560; px, py = 50, 60
    mock.alpha_composite(grad(pw-24, ph-24).putalpha(235) or grad(pw-24, ph-24), (px+12, py+12))
    mock.alpha_composite(nine_draw(ui('frame_panel.webp'), kit['panel']['slice']['left'], pw, ph), (px, py))
    cor = ui('frame_corner.webp'); cor.thumbnail((90, 90)); mock.alpha_composite(cor, (px-14, py-14))
    text_c(md, (px+pw//2, py+70), '경기 방식', F(40), GOLD)
    div = ui('frame_divider.webp'); div = div.resize((360, round(div.height*360/div.width)), Image.LANCZOS); mock.alpha_composite(div, (px+(pw-360)//2, py+100))
    bL, bR = kit['btn']['slice']['left'], kit['btn']['slice']['right']
    labels = [('btn_normal.webp','빠른 대전'),('btn_hover.webp','대회'),('btn_pressed.webp','드림팀'),('btn_normal.webp','수련'),('btn_normal.webp','설정')]
    for i, (bn, lab) in enumerate(labels):
        b = x3_draw(ui(bn), bL, bR, 380, 76); bx = px+(pw-380)//2+20; by = py+140+i*80
        mock.alpha_composite(b, (bx, by)); text_c(md, (bx+190, by+38), lab, F(32), GOLD if i == 1 else TXT)
        if i == 1:
            cu = ui('frame_cursor.webp'); cu.thumbnail((64, 64)); mock.alpha_composite(cu, (bx-62, by+6))
    sheet.alpha_composite(mock, (40, y))
    # HUD 모의 (오른쪽)
    hx = 1280; hud = Image.new('RGBA', (1080, 675), (40, 60, 40, 255))
    try:
        hud = ui('pitch_grass.webp').resize((1080, 608), Image.LANCZOS); hud = hud.crop((0, 0, 1080, 608)); hud2 = Image.new('RGBA', (1080, 675), BG+(255,)); hud2.alpha_composite(hud, (0, 0)); hud = hud2
    except Exception: pass
    hd = ImageDraw.Draw(hud)
    sc = ui('frame_score.webp'); s = 620/sc.width; scr = sc.resize((620, round(sc.height*s)), Image.LANCZOS)
    for k, em in zip(kit['score']['sockets'], ('emblem_kor.webp', 'emblem_jpn.webp')):
        e = ui(em); dia = round((k[2]-k[0])*s*1.02); e = e.resize((dia, dia), Image.LANCZOS)
        hud.alpha_composite(e, (230+round(k[0]*s)-1, 20+round(k[1]*s)-1))
    hud.alpha_composite(scr, (230, 20)); text_c(hd, (540, 20+scr.height//2-4), '2 : 1', F(54), GOLD)
    text_c(hd, (540, 20+scr.height+2), "61'", F(22), TXT)
    hc = ui('frame_hero.webp'); hs = 210/hc.width; hcr = hc.resize((210, round(hc.height*hs)), Image.LANCZOS)
    wx0, wy0, wx1, wy1 = [round(v*hs) for v in kit['hero']['window']]
    por = ui('../portraits/yi_sunsin.webp').resize((wx1-wx0, wy1-wy0), Image.LANCZOS) if os.path.exists(os.path.join(UI, '../portraits/yi_sunsin.webp')) else None
    if por: hud.alpha_composite(por, (30+wx0, 330+wy0))
    hud.alpha_composite(hcr, (30, 330))
    cut = x3_draw(ui('frame_cutin.webp'), kit['cutin']['slice']['left'], kit['cutin']['slice']['right'], 760, 90)
    cr = cut.rotate(4, expand=True, resample=Image.BICUBIC); hud.alpha_composite(cr, (280, 300)); text_c(hd, (280+cr.width//2+30, 300+cr.height//2), '울돌목 소용돌이', F(36), GOLD)
    cb = x3_draw(ui('frame_combo.webp'), kit['combo']['slice']['left'], kit['combo']['slice']['right'], 360, 90)
    sp = ui('ink_splat.webp'); sp.thumbnail((260, 260)); hud.alpha_composite(sp, (600, 420))
    hud.alpha_composite(cb, (560, 500)); text_c(hd, (740, 545), '3연타!', F(44), (255, 240, 200))
    sw = ui('ink_swash.webp'); sw = sw.resize((560, round(sw.height*560/sw.width)), Image.LANCZOS); hud.alpha_composite(sw, (260, 590))
    sheet.alpha_composite(hud, (hx, y))
    y += 675 + 14
    d.text((40, y), '왼쪽: 빠른 대전 배경 위 메뉴 패널 (가리킴 = 대회, 누름 = 드림팀)', font=F(24), fill=DIM)
    d.text((hx, y), '오른쪽: 점수판(한국 · 일본 문장) · 영웅 카드(이순신 초상) · 컷인 띠 · 콤보 띠 + 먹물 튐 · 먹 획', font=F(24), fill=DIM); y += 60
    # ③ 모드 배경
    section('③ 모드 배경 5 (1920×1080) — 왼쪽 45% 는 메뉴 자리라 어둡게 · 사람 없음 · 글자 없음')
    bgs = [('bg_quick.webp','빠른 대전 · 경기장 통로 (다시 뽑은 안)'),('bg_cup.webp','대회 · 우승컵 전당'),('bg_dream.webp','드림팀 · 작전 막사'),('bg_practice.webp','수련 · 새벽 수련장'),('bg_settings.webp','설정 · 무기 공방')]
    tw, th = 760, 428
    for i, (n, lab) in enumerate(bgs):
        x = 40 + (i % 3)*(tw+20); yy = y + (i//3)*(th+56)
        im = ui(n).resize((tw, th), Image.LANCZOS); sheet.alpha_composite(im, (x, yy))
        ImageDraw.Draw(sheet).line([(x+round(tw*0.45), yy), (x+round(tw*0.45), yy+th)], fill=(232, 195, 106), width=1)
        d.text((x, yy+th+10), lab, font=F(26), fill=TXT)
    # 트로피 자리에 대진표
    y += 2*(th+56) + 10
    section('④ VS 배경 (회색 그대로 · 양쪽을 팀 색으로 물들인 예) · 대진표 배경 + 트로피 (투명)')
    vs = ui('bg_vs.webp').resize((tw, th), Image.LANCZOS); sheet.alpha_composite(vs, (40, y))
    # 물들임 예: 사선 왼쪽 빨강, 오른쪽 보라 (곱하기 + 밝게)
    mask = Image.new('L', (tw, th), 0); ImageDraw.Draw(mask).polygon([(0, 0), (round(tw*0.62), 0), (round(tw*0.38), th), (0, th)], fill=255)
    red = ImageChops.multiply(vs, Image.new('RGBA', (tw, th), (255, 90, 80, 255))); vio = ImageChops.multiply(vs, Image.new('RGBA', (tw, th), (170, 110, 255, 255)))
    tint = Image.composite(red, vio, mask); tint = Image.blend(tint, vs, 0.25)
    sheet.alpha_composite(tint, (40+tw+20, y))
    br = ui('bg_bracket.webp').resize((tw, th), Image.LANCZOS); tr = ui('trophy.webp'); tr.thumbnail((240, 320)); br.alpha_composite(tr, ((tw-tr.width)//2, th-tr.height-20))
    sheet.alpha_composite(br, (40+2*(tw+20), y))
    d.text((40, y+th+10), 'VS 원본 (중립 회색)', font=F(26), fill=TXT); d.text((40+tw+20, y+th+10), 'CSS 로 물들인 예 (한국 빨강 · 일본 보라)', font=F(26), fill=TXT)
    d.text((40+2*(tw+20), y+th+10), '대진표 배경 + 트로피 576×768', font=F(26), fill=TXT)
    y += th + 70
    # ⑤ 아이콘
    section('⑤ 원소 아이콘 10 (128 px, 같은 금테 메달 한 벌) — 아래 줄은 실제 32 px')
    els = [('fire','불'),('water','물'),('wind','바람'),('earth','땅'),('thunder','번개'),('light','빛'),('dark','어둠'),('ice','얼음'),('steel','강철'),('spirit','혼')]
    for i, (e, lab) in enumerate(els):
        x = 40 + i*230; im = ui('icon_%s.webp' % e)
        sheet.alpha_composite(im.resize((180, 180), Image.LANCZOS), (x, y))
        sheet.alpha_composite(im.resize((32, 32), Image.LANCZOS), (x+74, y+196))
        text_c(d, (x+90, y+258), lab, F(28))
    y += 300
    # ⑥ 경기장 카드
    section('⑥ 경기장 카드 8 (1280×720, 경기장 고르기 · 불러오는 화면)')
    pit = [('grass','한빛 경기장'),('dirt','장터 흙마당'),('beach','해돋이 모래사장'),('moon','고요의 달 기지'),('ice','얼음 호수'),('volcano','불의 산 분화구'),('palace','궁궐 돌마당'),('desert','모래바람 유적')]
    cw, ch = 560, 315
    for i, (p, lab) in enumerate(pit):
        x = 40 + (i % 4)*(cw+20); yy = y + (i//4)*(ch+56)
        sheet.alpha_composite(ui('pitch_%s.webp' % p).resize((cw, ch), Image.LANCZOS), (x, yy)); d.text((x, yy+ch+10), lab, font=F(26), fill=TXT)
    y += 2*(ch+56) + 20
    sheet = sheet.crop((0, 0, W, y)).convert('RGB')
    os.makedirs(os.path.dirname(a.out), exist_ok=True); sheet.save(a.out, quality=86)
    print(a.out, sheet.size, os.path.getsize(a.out)//1024, 'KB')

if __name__ == '__main__': main()
