#!/usr/bin/env python3
"""BODY: the owner's two pictures from the sheets of body3d_shot.mjs --frames / --out (older tree above, this tree below).
  python3 tools/v2/body3d_owner.py gif <frames dir> <out.gif> <cell w> <cell h> <ms>      python3 tools/v2/body3d_owner.py png <out.png>"""
import glob, sys
from PIL import Image, ImageDraw, ImageFont
F = lambda n: ImageFont.truetype('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', n)
def tag(im, x, y, t, col): d = ImageDraw.Draw(im); w = d.textlength(t, font=F(26)); d.rectangle([x, y, x + w + 18, y + 36], fill=(12, 14, 20)); d.text((x + 9, y + 3), t, font=F(26), fill=col)
if sys.argv[1] == 'gif':
    d, out, cw, ch, ms = sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]), int(sys.argv[6]); fr = []
    for f in sorted(glob.glob(d + '/s*.png')):
        a = Image.open(f).convert('RGB')
        for i in range(a.size[0] // cw):
            c = a.crop((i * cw, 0, (i + 1) * cw, 2 * ch));
            if c.getpixel((cw // 2, 5)) == (12, 14, 20): continue
            tag(c, 0, 0, '이전', (255, 190, 170)); tag(c, 0, ch, '지금', (190, 255, 200)); ImageDraw.Draw(c).line([(0, ch), (cw, ch)], fill=(12, 14, 20), width=3); fr.append(c)
    pal = Image.new('RGB', (cw, 2 * ch * 4)); [pal.paste(fr[int(k * (len(fr) - 1) / 3)], (0, k * 2 * ch)) for k in range(4)]; pal = pal.quantize(96, dither=0); q = [f.quantize(palette=pal, dither=0) for f in fr]
    q[0].save(out, save_all=True, append_images=q[1:], duration=ms, loop=0, optimize=True, disposal=1); print(out, len(q), 'frames')
if sys.argv[1] == 'png':   # <dir with s0000.png of nine rows, two trees each> <out.png> <cell w> <cell h>
    d, out, cw, ch = sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]); a = Image.open(d + '/s0000.png').convert('RGB')
    T = ['카엘: 서 있기', '카엘: 적 앞에서', '카엘: 달리다 멈춤', '카엘: 달려 나감', '해골 병사: 다가옴', '해골 술사: 걷기', '무덤지기 갑주: 찌르기', '마을 사람: 서 있기', '엘리제: 걷기']
    n, cols = len(T), 3; o = Image.new('RGB', (cols * (cw * 2 + 14), (n // cols) * (ch + 50)), (12, 14, 20)); D = ImageDraw.Draw(o)
    for k, t in enumerate(T):
        x, y = (k % cols) * (cw * 2 + 14), (k // cols) * (ch + 50); D.text((x + 10, y + 10), t, font=F(28), fill=(255, 232, 192))
        for j in (0, 1): o.paste(a.crop((0, (2 * k + j) * ch, cw, (2 * k + j + 1) * ch)), (x + j * cw, y + 46)); tag(o, x + j * cw, y + 46, ['이전', '지금'][j], [(255, 190, 170), (190, 255, 200)][j])
    o.save(out); print(out, o.size)
