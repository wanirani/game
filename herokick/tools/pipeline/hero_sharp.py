#!/usr/bin/env python3
"""hero_sharp.py <원본 그림(2048) 폴더> <나온 glb 폴더> <영웅 glb ...> [--size 1536] [--q 88]

영웅 GLB 의 그림을 선명하게 바꾼다. 모양 · 뼈 · UV 는 그대로 두고 그림 한 장만 갈아 끼운다.
  1. 잔무늬는 리깅 작업(manifest 의 rig.job_id)이 돌려준 2048 원본에서 가져온다. 전에는 1024 로 줄여 넣었다.
  2. 게임에서 고친 색(명도 고치기, 겨드랑이 색 …)은 지킨다: (게임 그림 - 줄인 원본) 을 넓게 펴서 더한다.
  3. 명암과 채도를 또렷하게 굽는다. 살갗은 덜 한다 (얼굴이 늙어 보이지 않게).
원본은 저장소에 없다. 작업 번호로 다시 받는다 (크레딧 없음). 두 번 돌리지 않는다: 3 이 겹친다. 반드시 고치기 전의 glb 를 넣는다.
"""
import io, json, os, struct, sys
import numpy as np
from PIL import Image

LUM = np.array([0.299, 0.587, 0.114], np.float32)
SAT, BIG, SMALL, CURVE = 1.25, 0.36, 0.48, 0.25


def blur(a, r, n=2):
    for _ in range(n):
        for ax in (0, 1):
            L = a.shape[ax]
            q = np.cumsum(np.pad(a, [(r + 1, r) if x == ax else (0, 0) for x in range(a.ndim)], mode='edge'), ax, dtype=np.float64)
            a = ((np.take(q, np.arange(2 * r + 1, 2 * r + 1 + L), ax) - np.take(q, np.arange(0, L), ax)) / (2 * r + 1)).astype(np.float32)
    return a


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def merge(game, orig):
    lo = np.asarray(orig.resize(game.size, Image.LANCZOS), np.float32)
    d = blur(np.asarray(game, np.float32) - lo, 2)
    d *= np.clip((np.abs(d).max(2, keepdims=True) - 5) / 7, 0, 1)          # 5 아래는 압축의 잡음
    up = np.stack([np.asarray(Image.fromarray(d[..., k]).resize(orig.size, Image.BILINEAR)) for k in range(3)], 2)
    return Image.fromarray(np.clip(np.asarray(orig, np.float32) + up, 0, 255).round().astype(np.uint8))


def grade(im):
    a = np.asarray(im, np.float32) / 255
    y = a @ LUM
    on = (y > 0.012) | (a.max(2) > 0.03)                                     # 까만 빈칸은 재지 않는다
    m = on.astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx = np.maximum(r, 1e-3)
    ha, hb = (r - g) / mx, (g - b) / mx
    skin = step(0.08, 0.18, ha) * (1 - step(0.42, 0.52, ha)) * step(0.02, 0.08, hb) * (1 - step(0.24, 0.34, hb)) * step(0.25, 0.4, r)
    skin = np.clip(blur(skin, 3) * 1.3, 0, 1)
    wide = blur(y * m, 18) / np.maximum(blur(m, 18), 1e-3)
    near = blur(y * m, 1) / np.maximum(blur(m, 1), 1e-3)
    n = np.clip(y + BIG * (1 - 0.55 * skin) * (y - wide) + SMALL * (1 - 0.35 * skin) * (y - near), 0, 1)
    n = np.clip(n + CURVE * (1 - 0.5 * skin) * (n - 0.42) * np.clip(1 - np.abs(n - 0.5) * 1.4, 0, 1), 0, 1)
    c = a * (n / np.maximum(y, 0.02))[..., None]
    l = (c @ LUM)[..., None]
    c = l + (c - l) * (1 + (SAT - 1) * (1 - 0.6 * skin))[..., None]
    hi, lo = c.max(2, keepdims=True), c.min(2, keepdims=True)                # 넘치는 색은 밝기를 지키며 줄인다
    c = l + (c - l) * np.clip(np.minimum((1 - l) / np.maximum(hi - l, 1e-4), l / np.maximum(l - lo, 1e-4)), 0, 1)
    return Image.fromarray(np.clip(np.where(on[..., None], c, a) * 255, 0, 255).round().astype(np.uint8))


def main():
    av, opt = [], {'--size': 1536, '--q': 88}
    it = iter(sys.argv[1:])
    for x in it:
        if x in opt: opt[x] = int(next(it))
        else: av.append(x)
    src, out, files = av[0], av[1], av[2:]
    for p in files:
        b = open(p, 'rb').read()
        n = struct.unpack('<I', b[12:16])[0]
        j, d = json.loads(b[20:20 + n]), b[28 + n:]
        at = j['images'][0]['bufferView']
        cut = lambda v: d[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
        name = os.path.basename(p)
        game = Image.open(io.BytesIO(cut(j['bufferViews'][at]))).convert('RGB')
        orig = Image.open(os.path.join(src, name[:-4] + '.jpg')).convert('RGB')
        im = grade(merge(game, orig)).resize((opt['--size'],) * 2, Image.LANCZOS)
        f = io.BytesIO(); im.save(f, 'WEBP', quality=opt['--q'], method=6)
        parts, off = [], 0
        for k, v in enumerate(j['bufferViews']):
            t = f.getvalue() if k == at else cut(v)
            v['byteOffset'], v['byteLength'] = off, len(t)
            t += b'\0' * (-len(t) % 4); parts.append(t); off += len(t)
        B = b''.join(parts); j['buffers'][0]['byteLength'] = len(B)
        J = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); J += b' ' * (-len(J) % 4)
        to = os.path.join(out, name)
        with open(to + '.new', 'wb') as w:
            w.write(b'glTF' + struct.pack('<II', 2, 28 + len(J) + len(B)) + struct.pack('<I', len(J)) + b'JSON' + J + struct.pack('<I', len(B)) + b'BIN\0' + B)
        os.replace(to + '.new', to)
        print(f'{name:28s} {len(b) // 1024:4d} -> {os.path.getsize(to) // 1024:4d} KB')


if __name__ == '__main__': main()
