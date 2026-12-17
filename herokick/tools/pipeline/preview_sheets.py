#!/usr/bin/env python3
"""Meshy 미리보기 GIF 여러 개를 한 장의 판(contact sheet)으로 만든다.

  python3 -I preview_sheets.py <out.png> [--n=8] [--cell=150] [--t0=0 --t1=1] <a.gif> <b.gif> ...

한 줄 = GIF 하나. 왼쪽에 "번호 이름 · 길이(초)", 오른쪽에 같은 간격으로 뽑은 프레임 n 장.
프레임 아래 숫자는 그 프레임의 시각(초)이다 — 자를 곳(cutHint)을 정할 때 쓴다.
--t0/--t1 은 0..1 비율로 구간을 좁혀 본다(한 GIF 를 자세히 볼 때).
GIF 는 남이 만든 자료이므로 반드시 -I 로 돌리고, 이 스크립트는 GIF 폴더 밖에 둔다.
"""
import sys, os
from PIL import Image, ImageDraw, ImageFont, ImageSequence


def font(size):
    for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
              '/usr/share/fonts/truetype/freefont/FreeSans.ttf'):
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def load(path):
    im = Image.open(path)
    frames, times, t = [], [], 0.0
    for fr in ImageSequence.Iterator(im):
        frames.append(fr.convert('RGB'))
        times.append(t)
        t += (fr.info.get('duration', 40) or 40) / 1000.0
    return frames, times, t


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    opts = dict(a[2:].split('=', 1) for a in sys.argv[1:] if a.startswith('--') and '=' in a)
    out, gifs = args[0], args[1:]
    n = int(opts.get('n', 8)); cell = int(opts.get('cell', 150))
    t0 = float(opts.get('t0', 0)); t1 = float(opts.get('t1', 1))
    labw = 170; f1 = font(13); f2 = font(11)
    W = labw + n * cell; H = len(gifs) * cell
    sheet = Image.new('RGB', (W, H), (24, 24, 28))
    d = ImageDraw.Draw(sheet)
    for r, g in enumerate(gifs):
        frames, times, dur = load(g)
        name = os.path.splitext(os.path.basename(g))[0]
        idn, _, nm = name.partition('_')
        y = r * cell
        d.text((6, y + 8), idn, fill=(255, 220, 90), font=font(22))
        # 이름은 길어서 줄을 나눈다
        words, line, yy = nm.split('_'), '', y + 38
        for w in words:
            if len(line) + len(w) > 20:
                d.text((6, yy), line, fill=(235, 235, 235), font=f1); yy += 16; line = ''
            line += (('_' if line else '') + w)
        d.text((6, yy), line, fill=(235, 235, 235), font=f1)
        d.text((6, y + cell - 22), '%.2fs · %df' % (dur, len(frames)), fill=(140, 200, 255), font=f1)
        last = len(frames) - 1
        for c in range(n):
            u = t0 + (t1 - t0) * (c / max(1, n - 1))
            i = min(last, max(0, round(u * last)))
            fr = frames[i].resize((cell, cell), Image.LANCZOS)
            sheet.paste(fr, (labw + c * cell, y))
            d.text((labw + c * cell + 4, y + cell - 14), '%.2f' % times[i], fill=(255, 255, 255), font=f2)
        d.line([(0, y), (W, y)], fill=(70, 70, 80))
    sheet.save(out)
    print(out, W, H, len(gifs))


if __name__ == '__main__':
    main()
