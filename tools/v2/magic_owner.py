#!/usr/bin/env python3
# MAGIC lane - the owner picture: strips of five frames from the contact sheets of tools/v2/magic_look.mjs, BEFORE above AFTER, Korean captions.
#   python3 tools/v2/magic_owner.py [--look /tmp/claude-0/v2/magic/look] [--before before] [--after final] [--out /tmp/claude-0/v2/owner_magic.png] [--cost "one line"] [--weak "one line"]
# Every frame is a cell of a sheet as the tool wrote it (the game camera on fold_open, the HUD on it); nothing is retouched. The green line in the echo,
# lantern and queen frames is the tool's mark of the radius / shape the RULES use (it is not in the game).
import json, sys, os
from PIL import Image, ImageDraw, ImageFont

A = dict(zip(sys.argv[1::2], sys.argv[2::2]))
LOOK = A.get('--look', '/tmp/claude-0/v2/magic/look'); TB = A.get('--before', 'before'); TA = A.get('--after', 'final'); OUT = A.get('--out', '/tmp/claude-0/v2/owner_magic.png')
COST = A.get('--cost', ''); WEAK = A.get('--weak', '')
FONT = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
F = lambda s: ImageFont.truetype(FONT, s)
W, M, N = 2000, 24, 5
CW = (W - M * 2 - (N - 1) * 6) // N

ROWS = [
    ('echo', '메아리 — 은빛 고리가 손의 종 조각에서 나가 규칙이 찾는 260 px 까지 정확히 닿고, 닿는 순간 숨은 유령이 드러나 발밑 고리로 표시된다 (3.5초, 마지막 0.5초에 닫힌다)', [22, 28, 34, 44, 130]),
    ('knell_queen', '조종 — 여왕 위에 빛의 종, 세 번의 종소리가 금빛 고리로 방 전체(바닥 · 벽 · 기둥)를 지나가며 등불을 밝히고, 여왕은 위로 떠나 종으로 들어간다', [78, 108, 168, 228, 258]),
    ('lantern', '세라의 등불 — 호박빛 지붕이 규칙의 190 px 까지 정확히 부풀고, 안의 유령은 호박빛 테두리와 발밑 고리로 5초 붙들린다 (마지막 0.5초에 깨진다)', [24, 32, 44, 72, 250]),
    ('queen_sweep', '여왕 · 울음 물결 — 붉은 예고 뒤, 치는 순간에 차가운 고리들이 규칙의 부채꼴(210도 · 205 px) 안을 쓸고 나간다', [46, 58, 62, 66, 72]),
    ('queen_scream', '여왕 · 비명 — 입에서 터지는 고리, 고리마다 안쪽에 붉은 위험색(막을 수 없다). 예고: 바닥의 붉은 원 + 공중의 보랏빛 고리', [60, 74, 80, 86, 94]),
]
END = ('ending', '맺음 — 큰 종에서 금빛 고리 하나가 떠나 바닥 · 벽 · 지붕을 넘어 퍼진다 (조용한 종 한 번 + bell.widen)', [20, 40, 50, 60, 80])

def cells(tag, moment, ticks):
    p = f'{LOOK}/{tag}_{moment}.png'
    if not os.path.exists(p): return None
    im = Image.open(p).convert('RGB'); rows = [r for r in json.load(open(f'{LOOK}/{tag}.json'))[moment]['rows'] if 'lum' in r]
    n = len(rows); nr = -(-n // 8); ch = im.size[1] // nr; out = []
    for t in ticks:
        k = min(range(n), key=lambda i: abs(rows[i]['tick'] - t)); x, y = (k % 8) * 320, (k // 8) * ch
        out.append((im.crop((x, y, x + 320, y + ch)), rows[k]['ms']))
    return out

def strip(img, d, y, label, col, cs):
    d.text((M, y), label, font=F(19), fill=col); y += 26
    if cs is None: d.text((M + 8, y + 20), '(이 장면의 시트가 없다)', font=F(18), fill=(200, 120, 120)); return y + 70
    h = 0
    for i, (c, ms) in enumerate(cs):
        c2 = c.resize((CW, round(c.size[1] * CW / c.size[0])), Image.LANCZOS); h = c2.size[1]; img.paste(c2, (M + i * (CW + 6), y))
    return y + h + 8

def wrap(d, text, font, width):
    out, cur = [], ''
    for ch in text:
        if d.textlength(cur + ch, font=font) > width and cur: out.append(cur); cur = ch
        else: cur += ch
    if cur: out.append(cur)
    return out

img = Image.new('RGB', (W, 9000), (12, 12, 18)); d = ImageDraw.Draw(img); y = 20
d.text((M, y), '블러드 녹턴 3D · 마법 — 소리가 보이는 빛', font=F(40), fill=(255, 236, 200)); y += 54
for line in wrap(d, '종의 목소리는 눈으로 따라갈 수 있는 빛의 고리가 되어 세계 위를(바닥 · 벽 · 기둥 · 사람) 달린다. 은빛 = 찾는 메아리 · 금빛 = 답하는 종 · 차가운 푸른빛 = 죽은 이와 여왕의 목소리 · 호박빛 = 세라의 등불. 각 줄: 위 = 예전(APK 14), 아래 = 지금. 게임 카메라(폴드 펼침) 그대로, 손대지 않음. 초록 선은 규칙이 쓰는 반지름을 검사 도구가 그린 것(게임에는 없다).', F(20), W - M * 2):
    d.text((M, y), line, font=F(20), fill=(190, 196, 214)); y += 27
y += 8
for moment, cap, ticks in ROWS:
    for line in wrap(d, cap, F(24), W - M * 2): d.text((M, y), line, font=F(24), fill=(255, 224, 150)); y += 32
    y = strip(img, d, y, '예전', (170, 170, 180), cells(TB, moment, ticks))
    y = strip(img, d, y, '지금', (150, 230, 170), cells(TA, moment, ticks)); y += 14
moment, cap, ticks = END
for line in wrap(d, cap, F(24), W - M * 2): d.text((M, y), line, font=F(24), fill=(255, 224, 150)); y += 32
y = strip(img, d, y, '예전 (holy.bell 두 번: 영웅 머리 위의 종과 바닥 고리, 지붕에 닿지 않는다)', (170, 170, 180), cells(TB, moment, ticks))
y = strip(img, d, y, '지금', (150, 230, 170), cells(TA, moment, ticks)); y += 10
if COST:
    d.text((M, y), '값 (쉬운 말로)', font=F(26), fill=(255, 224, 150)); y += 36
    for para in COST.split('|'):
        for line in wrap(d, para.strip(), F(21), W - M * 2): d.text((M, y), line, font=F(21), fill=(214, 220, 236)); y += 29
    y += 8
if WEAK:
    d.text((M, y), '아직 약한 것', font=F(26), fill=(255, 170, 150)); y += 36
    for para in WEAK.split('|'):
        for line in wrap(d, para.strip(), F(21), W - M * 2): d.text((M, y), line, font=F(21), fill=(236, 206, 200)); y += 29
img.crop((0, 0, W, y + 24)).save(OUT); print(OUT, (W, y + 24))
