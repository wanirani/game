// tools/android/icons.mjs — 앱의 아이콘과 시작 그림을 게임의 그림으로 만든다 (docs/ANDROID.md). 그림을 바꿀 때만 돌린다: 만든 것은 res/ 에 함께 둔다.
//   NODE_PATH=$(npm root -g) node tools/android/icons.mjs [미리 볼 png]
// 앞 그림 = 메뉴의 공과 제목 글자, 뒤 그림 = 타이틀 그림의 불꽃. 홀로 색 = 공의 어두운 조각과 테두리(투명도만 쓴다). 432 = 108 dp 의 네 배이고 가운데 264 가 어느 모양으로 잘려도 남는 자리다.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const HERE = import.meta.dirname, UI = path.join(HERE, '../../assets/ui'), RES = path.join(HERE, 'res');
const src = (f) => 'data:image/webp;base64,' + fs.readFileSync(path.join(UI, f)).toString('base64');
const b = await chromium.launch();
const page = await b.newPage();
const out = await page.evaluate(async ({ ball, logo, title }) => {
  const img = async (u) => { const i = new Image(); i.src = u; await i.decode(); return i; };
  const [B, L, T] = await Promise.all([ball, logo, title].map(img)), S = 432, c = S / 2;
  const cv = (w, h = w) => { const e = document.createElement('canvas'); e.width = w; e.height = h; const g = e.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; return g; };
  const at = (g, i, w, x, y) => { const h = w * i.height / i.width; g.drawImage(i, x - w / 2, y - h / 2, w, h); };
  // 뒤: 타이틀 그림에서 공이 부딪치는 곳(960, 715)의 둘레를 흐리게, 그 위에 불빛
  const back = cv(S);
  back.filter = 'blur(3px) brightness(0.8) saturate(1.2)';
  back.drawImage(T, 960 - 240, 715 - 240, 480, 480, -8, -8, S + 16, S + 16);
  back.filter = 'none';
  const r = back.createRadialGradient(c, c * 0.92, 40, c, c, S * 0.6);
  r.addColorStop(0, 'rgba(255,196,84,.95)'); r.addColorStop(0.5, 'rgba(232,96,24,.72)'); r.addColorStop(1, 'rgba(58,10,16,.88)');
  back.fillStyle = r; back.fillRect(0, 0, S, S);
  const front = cv(S);
  at(front, B, 254, c * 0.975, c * 0.93);
  at(front, L, 258, c, c * 1.27);
  // 홀로 색: 어두운 조각 + 테두리
  const one = cv(B.width, B.height);
  one.drawImage(B, 0, 0);
  const d = one.getImageData(0, 0, B.width, B.height), p = d.data, A = new Uint8Array(B.width * B.height), W = B.width, H = B.height;
  for (let i = 0; i < A.length; i++) A[i] = p[i * 4 + 3];
  const solid = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : A[y * W + x]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, a = A[i] / 255, lum = (p[i * 4] + p[i * 4 + 1] + p[i * 4 + 2]) / 3;
    let low = 255; for (const [dx, dy] of [[12, 0], [-12, 0], [0, 12], [0, -12], [9, 9], [-9, 9], [9, -9], [-9, -9]]) low = Math.min(low, solid(x + dx, y + dy));
    const v = Math.max(Math.min(1, Math.max(0, (92 - lum) / 30)), 1 - low / 255) * a;
    p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = 255; p[i * 4 + 3] = Math.round(v * 255);
  }
  one.putImageData(d, 0, 0);
  const mono = cv(S);
  at(mono, one.canvas, 250, c * 0.975, c);
  // 미리 보기: 동그라미 · 둥근 네모, 192 · 96 · 48 px
  const look = cv(720, 420);
  look.fillStyle = '#e6e6ea'; look.fillRect(0, 0, 720, 420);
  const whole = cv(S); whole.drawImage(back.canvas, 0, 0); whole.drawImage(front.canvas, 0, 0);
  const tint = cv(S); tint.fillStyle = '#26397a'; tint.fillRect(0, 0, S, S); tint.globalCompositeOperation = 'destination-in'; tint.drawImage(mono.canvas, 0, 0);
  const theme = cv(S); theme.fillStyle = '#c9d5f2'; theme.fillRect(0, 0, S, S); theme.drawImage(tint.canvas, 0, 0);
  const show = (g, x, y, s, round) => { look.save(); look.beginPath(); look.roundRect(x, y, s, s, round ? s / 2 : s * 0.28); look.clip(); look.drawImage(g.canvas, 72, 72, 288, 288, x, y, s, s); look.restore(); };
  let x = 14;
  for (const s of [192, 96, 48]) { show(whole, x, 14, s, true); show(whole, x, 220, s, false); show(theme, x + 350, 14, s, true); x += s + 12; }
  const png = (g, type = 'image/webp') => g.canvas.toDataURL(type, 0.94).split(',')[1];
  return { icon_back: png(back), icon_front: png(front), icon_one: png(mono), look: png(look, 'image/png') };
}, { ball: src('menu/ball.webp'), logo: src('menu/logo.webp'), title: src('bg_title.webp') });
await b.close();

const put = (rel, data) => { const to = path.join(RES, rel); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, data); console.log(rel, data.length); };
for (const k of ['icon_back', 'icon_front', 'icon_one']) put(`mipmap-xxxhdpi/${k}.webp`, Buffer.from(out[k], 'base64'));
put('drawable-xhdpi/logo.webp', fs.readFileSync(path.join(UI, 'menu/logo.webp')));
put('mipmap-anydpi/icon.xml', `<?xml version="1.0" encoding="utf-8"?>
<!-- tools/android/icons.mjs 가 만든 것 -->
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/icon_back" />
    <foreground android:drawable="@mipmap/icon_front" />
    <monochrome android:drawable="@mipmap/icon_one" />
</adaptive-icon>
`);
if (process.argv[2]) fs.writeFileSync(process.argv[2], Buffer.from(out.look, 'base64'));
