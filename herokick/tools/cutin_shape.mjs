#!/usr/bin/env node
// tools/cutin_shape.mjs — assets/cutins/focus.json 의 줄마다 그림의 모양(오려 냄 · 오른쪽 잘림 · 아래 잘림)을 적어 넣는다.
//   node tools/cutin_shape.mjs [--check]     컷인 그림을 갈거나 더한 뒤에 한 번. --check = 적힌 값이 그림과 같은지만 본다 (다르면 1)
// 답은 게임의 alphaShape (src/ui/cutin_art.js) 를 브라우저에서 그대로 불러 얻는다. 적혀 있으면 경기를 열 때 그림을 한 번 더 풀지 않는다.

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), FILE = path.join(ROOT, 'assets/cutins/focus.json');
const { chromium } = createRequire(import.meta.url)('playwright');
const table = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const s = http.createServer((q, r) => {
  const f = path.join(ROOT, path.normalize(decodeURIComponent(q.url.split('?')[0])));
  if (q.url === '/') { r.setHeader('content-type', 'text/html'); r.end('<!doctype html>'); return; }
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.statusCode = 404; r.end(); return; }
  r.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : 'image/webp'); fs.createReadStream(f).pipe(r);
});
await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
const br = await chromium.launch(), p = await br.newPage();
await p.goto(`http://127.0.0.1:${s.address().port}/`);
const got = await p.evaluate(async (paths) => {
  const { alphaShape } = await import('/src/ui/cutin_art.js'), out = {};
  for (const x of paths) { const im = new Image(); im.src = '/assets/' + x; await im.decode(); const a = alphaShape(im); out[x] = [+a.pop, +a.bleedR, +a.bleedB]; }
  return out;
}, Object.keys(table));
await br.close(); s.close();
const off = Object.keys(table).filter((k) => got[k].some((v, i) => v !== table[k][2 + i]));
if (process.argv.includes('--check')) { console.log(off.length ? '다시 적어야 한다: ' + off.join(' ') : `모양 ${Object.keys(table).length}줄이 그림과 같다`); process.exit(off.length ? 1 : 0); }
for (const k of off) table[k] = [table[k][0], table[k][1], ...got[k]];
fs.writeFileSync(FILE + '.new', '{\n' + Object.entries(table).map(([k, v]) => `  ${JSON.stringify(k)}: [${v.join(', ')}]`).join(',\n') + '\n}\n');
fs.renameSync(FILE + '.new', FILE);
console.log(`고친 줄 ${off.length}개`);
