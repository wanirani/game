#!/usr/bin/env node
// tools/pipeline/proof_shot.mjs — 검수 페이지(tools/pipeline/proof/*.html)를 Playwright 로 찍는다. 0 크레딧, 로컬만.
//   node tools/pipeline/proof_shot.mjs --page weapons.html --q 'mode=team&team=kor' --out /tmp/kor.png [--size 1280x720]
//   node tools/pipeline/proof_shot.mjs --page brush.html --out /tmp/brush.png --size 1280x900
//   --help
// 페이지가 window.__proofReady = true 를 세우면 찍는다. window.__proofInfo 를 표준 출력에 JSON 한 줄로 적는다.
// 콘솔 오류 · 페이지 오류가 있으면 끝 코드 1. deviceScaleFactor 1.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startServer } from '../serve.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const LAUNCH_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

const HELP = `proof_shot.mjs — tools/pipeline/proof/<page> 를 찍는다
  --page <이름.html>     proof 폴더의 페이지 (기본 weapons.html)
  --q '<주소의 ?뒤>'     페이지 인자 (여러 번 주면 여러 장: --out 의 이름 뒤에 _1 _2 …)
  --out <png>            저장할 파일 (기본 tools/pipeline/.work/proof/<page>.png)
  --size WxH             창 크기 (기본 1280x720). 페이지에도 w=, h= 로 넘긴다
  --timeout <ms>         기다릴 최대 시간 (기본 60000)
  --map <주소>=<파일>    그 주소(서버 뿌리 기준, 예 /cand/a.woff2)의 요청에 로컬 파일을 내준다 (프로젝트 밖 후보 글꼴 · 그림 견주기). 여러 번 줄 수 있다`;

function parse(argv) {
  const o = { page: 'weapons.html', q: [], out: null, size: '1280x720', timeout: 60000, map: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') o.help = true;
    else if (a === '--page') o.page = argv[++i];
    else if (a === '--q') o.q.push(argv[++i]);
    else if (a === '--out') o.out = argv[++i];
    else if (a === '--size') o.size = argv[++i];
    else if (a === '--timeout') o.timeout = +argv[++i];
    else if (a === '--map') {
      const m = /^(\/[^=]+)=(.+)$/.exec(argv[++i] || '');
      if (!m) throw new Error('--map 은 /주소=파일');
      o.map.push([m[1], path.resolve(m[2])]);
    }
    else throw new Error('모르는 인자: ' + a);
  }
  return o;
}

async function main() {
  const o = parse(process.argv.slice(2));
  if (o.help) { process.stdout.write(HELP + '\n'); return 0; }
  const [w, h] = o.size.split('x').map(Number);
  let playwright;
  try { playwright = createRequire(import.meta.url)('playwright'); } catch { process.stderr.write('playwright 를 찾을 수 없음\n'); return 2; }
  const srv = await startServer({ port: 0, quiet: true });
  const browser = await playwright.chromium.launch({ headless: true, args: LAUNCH_ARGS });
  let bad = 0;
  try {
    const qs = o.q.length ? o.q : [''];
    for (let i = 0; i < qs.length; i++) {
      const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(String(e)));
      for (const [u, file] of o.map) {
        if (!fs.existsSync(file)) throw new Error('--map 파일 없음: ' + file);
        await page.route(srv.url + u.replace(/^\//, ''), (route) => route.fulfill({ path: file }));
      }
      const q = qs[i] ? qs[i] + '&' : '';
      const url = `${srv.url}tools/pipeline/proof/${o.page}?${q}w=${w}&h=${h}`;
      await page.goto(url);
      await page.waitForFunction(() => window.__proofReady === true, null, { timeout: o.timeout });
      await page.waitForTimeout(150);
      let out = o.out || path.join(HERE, '.work', 'proof', o.page.replace(/\.html$/, '') + '.png');
      if (qs.length > 1) out = out.replace(/\.png$/, `_${i + 1}.png`);
      fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
      await page.screenshot({ path: out });
      const info = await page.evaluate(() => window.__proofInfo || null);
      process.stdout.write(JSON.stringify({ url: url.replace(srv.url, '/'), out, errors, info }) + '\n');
      if (errors.length) bad++;
      await page.close();
    }
  } finally {
    await browser.close();
    await srv.close();
  }
  return bad ? 1 : 0;
}

main().then((c) => { process.exitCode = c; }, (e) => { process.stderr.write('proof_shot: ' + (e.stack || e.message) + '\n'); process.exitCode = 2; });
