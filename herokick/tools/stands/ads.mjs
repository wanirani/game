#!/usr/bin/env node
// tools/stands/ads.mjs — sponsor boards of the pitch-side ribbon (boards.js), drawn as SVG with the game's own OFL fonts.
//   node tools/stands/ads.mjs [outDir=assets/tex/stands]      needs the pre-installed Playwright Chromium and python3 + PIL
// Two sheets of 1024 x 256 = 2 columns x 4 rows of 512 x 64 boards (6 x 0.76 m on the pitch):
//   ads_led.webp    national and world sponsors (grass · ice · beach · moon, and the ink of volcano · desert)
//   ads_cloth.webp  neighbourhood shops on cloth and wood (dirt · palace)
// Alpha = ink mask: 0.5 on the ground, 1.0 on letters and marks (0.5 so that a premultiplying decoder keeps the ground colour);
// boards.js uses it to carve the same boards into basalt and sandstone. Every company is invented (CAREER_SPEC chapter 11);
// three boards carry the game's own names, because the invented English names turned out to be registered marks.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'assets/tex/stands'));
const { chromium } = createRequire(path.join(ROOT, 'tools/shot.mjs'))('playwright');

const T = (x, y, s, size, o = {}) => `<text x="${x}" y="${y}" font-family="${o.f || 'BHS'}" font-size="${size}" fill="${o.c || '#fff'}" text-anchor="${o.a || 'start'}" letter-spacing="${o.ls || 0}" ${o.skew ? `transform="translate(${x} ${y}) skewX(${o.skew}) translate(${-x} ${-y})"` : ''} ${o.w ? `font-weight="${o.w}"` : ''}>${s}</text>`;
const R = (x, y, w, h, c, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" ${extra}/>`;
const Pth = (d, c, extra = '') => `<path d="${d}" fill="${c}" ${extra}/>`;
const star = (x, y, r, c) => Pth(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; return (i ? 'L' : 'M') + (x + Math.cos(a) * q).toFixed(1) + ' ' + (y + Math.sin(a) * q).toFixed(1); }).join('') + 'Z', c);

// [ground, ink]
const LED = [
  [R(0, 0, 512, 64, '#0B2E8A') + Pth('M0 0H120L88 64H0Z', '#F2701D') + Pth('M128 0H150L118 64H96Z', '#F9A23B'),
    Pth('M22 14L46 32L22 50V38L32 32L22 26Z M46 14L70 32L46 50V38L56 32L46 26Z', '#fff') + T(172, 49, 'HERO KICK', 45, { f: 'Inter Display', w: 900, ls: 1, skew: -12 })],
  [R(0, 0, 512, 64, '#10131C') + R(0, 58, 512, 6, '#27D3B5'),
    star(44, 24, 15, '#27D3B5') + Pth('M12 50Q44 34 76 50L76 56Q44 41 12 56Z', '#fff') + T(96, 48, '별마루 전자', 43) + T(500, 45, '더 밝은 내일', 25, { f: 'DH', a: 'end', c: '#27D3B5' })],
  [R(0, 0, 512, 64, '#C6192B') + Pth('M392 0H512V64H360Z', '#8E0F1E'),
    T(24, 50, '풍운축구', 50, { ls: 2 }) + Pth('M452 6L418 38H440L430 58L472 26H448L466 6Z', '#fff')],
  [R(0, 0, 512, 64, '#F4F6F2') + R(0, 0, 14, 64, '#1C9A54'),
    Pth('M52 52C28 46 26 22 50 12C54 28 56 40 52 52Z', '#1C9A54') + Pth('M58 52C58 34 68 22 88 22C88 40 76 52 58 52Z', '#7BC043') + T(106, 48, '누리봄 통신', 43, { c: '#123A2A' }) + T(500, 45, '어디서나 봄', 25, { f: 'DH', a: 'end', c: '#1C9A54' })],
  [R(0, 0, 512, 64, '#F6C21C') + Array.from({ length: 9 }, (_, i) => Pth(`M${i * 14 - 6} 0h7l12 32l-12 32h-7l12 -32Z`, '#1B1B1E')).join('') + R(128, 0, 6, 64, '#1B1B1E'),
    T(150, 50, '미르 타이어', 47, { c: '#1B1B1E' }) + T(500, 46, '끝까지 버틴다', 25, { f: 'DH', a: 'end', c: '#B3261E' })],
  ['<defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#3A1C8F"/><stop offset=".55" stop-color="#7A2BD0"/><stop offset="1" stop-color="#1FA9E0"/></linearGradient></defs>' + R(0, 0, 512, 64, 'url(#g)'),
    `<circle cx="48" cy="32" r="19" fill="none" stroke="#fff" stroke-width="6" class="ln"/><circle cx="48" cy="32" r="7" fill="#fff"/>` + T(92, 48, '영웅 격투 리그', 44, { ls: 1 }) + R(420, 20, 70, 6, '#fff') + R(438, 34, 52, 6, '#fff')],
  [R(0, 0, 512, 64, '#0C8F9C') + Pth('M0 64V44Q64 24 128 44T256 44T384 44T512 44V64Z', '#0A6F80') + '<circle cx="300" cy="18" r="8" fill="#5CD0D6"/><circle cx="322" cy="34" r="6" fill="#5CD0D6"/><circle cx="284" cy="38" r="5" fill="#5CD0D6"/>',
    Pth('M30 12H66L60 54H36Z', '#fff') + Pth('M35 26H61L58 48H38Z', '#F2A33A') + R(50, 2, 5, 14, '#fff') + T(86, 49, '솔찬 음료', 46) + T(500, 46, '한 모금 시원하게', 24, { f: 'DH', a: 'end', c: '#FFE9A8' })],
  [R(0, 0, 512, 64, '#DDE3EA') + Pth('M330 0H512V64H290Z', '#12233F'),
    Pth('M16 42Q22 24 46 22L62 12H92L108 24Q122 26 124 42Z', '#12233F') + '<circle cx="42" cy="44" r="9" fill="#12233F"/><circle cx="100" cy="44" r="9" fill="#12233F"/>' + T(138, 49, '다온 자동차', 34, { c: '#12233F' }) + T(500, 45, '모두의 첫 차', 27, { f: 'DH', a: 'end' })],
];
const cloth = (c, d) => R(0, 0, 512, 64, c) + R(0, 0, 512, 5, d) + R(0, 59, 512, 5, d);
const CLOTH = [
  [cloth('#F1E4C6', '#A32E22'), Pth('M20 26H76Q74 52 56 54H40Q22 52 20 26Z', '#A32E22') + Pth('M34 20q-5 -6 0 -12M48 20q-5 -6 0 -12M62 20q-5 -6 0 -12', 'none', 'stroke="#A32E22" stroke-width="4" class="ln"') + T(98, 49, '새벽 국밥', 46, { c: '#2A1B12' }) + T(496, 45, '든든한 한 그릇', 25, { f: 'DH', a: 'end', c: '#A32E22' })],
  [cloth('#23355E', '#E8D9B4'), Pth('M18 40Q30 18 52 22L74 14L60 28Q58 48 34 48L14 54Z', '#F3EAD2') + T(92, 49, '까치 방앗간', 45, { c: '#F3EAD2' }) + T(496, 45, '갓 짠 참기름', 25, { f: 'DH', a: 'end', c: '#F2C35A' })],
  [cloth('#2B2550', '#C9B8F0'), Pth('M58 10A24 24 0 1 0 72 46A20 20 0 1 1 58 10Z', '#FFE08A') + star(70, 22, 7, '#FFE08A') + T(98, 49, '달빛 세탁소', 45, { c: '#F6F0FF' }) + T(496, 45, '밤새 뽀송하게', 25, { f: 'DH', a: 'end', c: '#FFE08A' })],
  [cloth('#2F7A45', '#F1E4C6'), Array.from({ length: 5 }, (_, i) => `<ellipse cx="${30 + i * 9}" cy="${44 - i * 7}" rx="9" ry="4.4" transform="rotate(-62 ${30 + i * 9} ${44 - i * 7})" fill="#FFE9A0"/>`).join('') + Pth('M18 58Q40 36 76 8', 'none', 'stroke="#FFE9A0" stroke-width="3" class="ln"') + T(98, 49, '푸른들 쌀', 46, { c: '#FFF8E4' }) + T(496, 45, '윤기 도는 햅쌀', 25, { f: 'DH', a: 'end', c: '#FFE9A0' })],
  [cloth('#1C5C8C', '#F1E4C6') + Pth('M0 59V48Q32 36 64 48T128 48T192 48T256 48T320 48T384 48T448 48T512 48V59Z', '#154A73'), Pth('M14 32Q38 10 64 32L82 18V46L64 32Q38 54 14 32Z', '#F6F0E0') + '<circle cx="30" cy="30" r="3.4" fill="#1C5C8C"/>' + T(98, 49, '동해 수산', 46, { c: '#fff' }) + T(496, 45, '오늘 잡은 그대로', 24, { f: 'DH', a: 'end', c: '#FFE08A' })],
  [cloth('#E9DDBE', '#2A2A2E'), Pth('M44 8L68 22V42L44 56L20 42V22Z', '#2A2A2E') + T(44, 43, '보', 28, { a: 'middle', c: '#E9DDBE' }) + T(92, 49, '보람 태권도장', 42, { c: '#1E1E22' }) + T(496, 45, '기합부터 다르다', 24, { f: 'DH', a: 'end', c: '#A32E22' })],
  [cloth('#F3EBD6', '#3F7C4A'), R(42, 34, 10, 22, '#7A5230') + '<circle cx="34" cy="26" r="14" fill="#3F7C4A"/><circle cx="58" cy="24" r="15" fill="#4F9358"/><circle cx="46" cy="16" r="12" fill="#62A868"/>' + T(92, 49, '느티나무 약국', 42, { c: '#23402B' }) + T(496, 45, '밤늦게도 열어요', 24, { f: 'DH', a: 'end', c: '#A3522E' })],
  [cloth('#B8392B', '#F6D27A'), Pth('M16 30H80Q76 54 48 54Q20 54 16 30Z', '#F6E8C8') + Pth('M22 26Q30 10 40 24Q48 6 58 24Q68 12 76 26Z', '#F2A33A') + T(98, 49, '두레 분식', 46, { c: '#FFF3D6' }) + T(496, 45, '떡볶이 한 접시', 25, { f: 'DH', a: 'end', c: '#FFE08A' })],
];

const font = (name, file) => `@font-face{font-family:'${name}';src:url(data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, 'tools/stands/fonts', file)).toString('base64')}) format('woff2');`;
const page0 = (set, mask) => `<!doctype html><meta charset="utf-8"><style>
${font('BHS', 'black-han-sans-korean-400-normal.woff2')}}
${font('DH', 'do-hyeon-korean-400-normal.woff2')}}
*{margin:0}body{width:1024px;height:256px;background:#000;display:grid;grid-template-columns:512px 512px;grid-auto-rows:64px}svg{display:block}
${mask ? '.bg{display:none}.fg *{fill:#fff}.fg .ln{fill:none;stroke:#fff}' : ''}</style>
${set.map(([bg, fg]) => `<svg width="512" height="64" viewBox="0 0 512 64"><g class="bg">${bg}</g><g class="fg">${fg}</g></svg>`).join('')}`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ads-'));
const br = await chromium.launch({ headless: true });
const pg = await br.newPage({ viewport: { width: 1024, height: 256 }, deviceScaleFactor: 2 });
for (const [name, set] of [['ads_led', LED], ['ads_cloth', CLOTH]]) {
  for (const mask of [0, 1]) {
    await pg.setContent(page0(set, mask));
    await pg.evaluate(async () => { await Promise.all(['BHS', 'DH'].map((f) => document.fonts.load('40px ' + f, '가나다'))); await document.fonts.ready; });
    await pg.screenshot({ path: path.join(tmp, name + mask + '.png') });
  }
}
await br.close();
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(tmp, 'pack.py'), `
import sys, os
import numpy as np
from PIL import Image
tmp, out = sys.argv[1:3]
r = np.random.default_rng(7)
for n in ('ads_led', 'ads_cloth'):
    c = Image.open(os.path.join(tmp, n + '0.png')).convert('RGB').resize((1024, 256), Image.LANCZOS)
    m = Image.open(os.path.join(tmp, n + '1.png')).convert('L').resize((1024, 256), Image.LANCZOS)
    a = np.asarray(c, np.float32)
    if n == 'ads_cloth':
        yy, xx = np.mgrid[0:256, 0:1024]
        k = r.standard_normal((256, 1024)).astype(np.float32)
        F = np.fft.fft2(k); fx = np.fft.fftfreq(1024)[None]; fy = np.fft.fftfreq(256)[:, None]
        b = np.fft.ifft2(F * np.exp(-2 * np.pi ** 2 * 81 * (fx ** 2 + fy ** 2))).real; b /= b.std()
        a = a * (1 + 0.045 * b + 0.03 * np.sin(xx * np.pi / 2) * np.sin(yy * np.pi / 2))[..., None]
    al = 127.5 + 0.5 * np.asarray(m, np.float32)
    im = Image.fromarray(np.dstack([np.clip(a, 0, 255), al]).astype(np.uint8), 'RGBA')
    p = os.path.join(out, n + '.webp'); im.save(p, quality=88, alpha_quality=90, method=6, exact=True); print(n, os.path.getsize(p))
    im.convert('RGB').save(os.path.join(tmp, n + '_view.png')); print(os.path.join(tmp, n + '_view.png'))
`);
const py = fs.existsSync('/opt/hk-venv/bin/python') ? '/opt/hk-venv/bin/python' : 'python3';
process.stdout.write(execFileSync(py, ['-I', path.join(tmp, 'pack.py'), tmp, OUT]));
