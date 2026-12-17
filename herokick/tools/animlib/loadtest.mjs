// 풍운축구 animlib: 진짜 브라우저(헤드리스 Chromium)에서 게임의 로더(src/gfx/animlib.js)로 모든 묶음을 받아 모든 클립을 영웅에게 틀어 본다.
//   node tools/animlib/loadtest.mjs [영웅.glb …] [--json=파일] [--verbose]        종료 코드 0 = 통과, 1 = 문제 있음
// 단언: 콘솔 오류 · 페이지 오류 · 404 없음 / 모든 클립이 받아짐 / 표본(1/30초)마다 뼈 행렬 · 상자에 NaN 없음 /
//       스킨을 입힌 메시의 상자 높이 0.5–3.2 m (누운 자세 — 골반이 쉬는 높이의 45% 아래 — 는 높이 대신 너비 ≥ 0.5 m) · 너비 ≤ 3.2 m /
//       발 · 발볼 · 손목 · 골반 관절이 −0.08 m 아래로 내려가지 않음 / 한 번짜리 클립이 끝까지 감 / 순환 클립이 이음매에서 튀지 않음 / pointOn 이 유한함.
// 서버는 운영체제가 주는 빈 포트(127.0.0.1)로 herokick/ 만 내주고, 끝나면 닫는다.
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import * as C from './core.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const { args, opt } = C.opts();
const heroes = (args.length ? args : [C.DIRS.hero]).map((f) => '/' + path.relative(C.HK, path.resolve(f)).split(path.sep).join('/'));
if (heroes.some((h) => h.startsWith('/..'))) { console.error('영웅 GLB 는 herokick/ 안의 파일이어야 합니다'); process.exit(2); }

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp' };
const srv = http.createServer((req, res) => {
  const f = path.normalize(path.join(C.HK, decodeURIComponent(req.url.split('?')[0])));
  if (!f.startsWith(C.HK + path.sep)) { res.writeHead(403); res.end(); return; }
  fs.readFile(f, (err, data) => { if (err) { res.writeHead(404); res.end('not found'); return; } res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); res.end(data); });
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const port = srv.address().port;
const browser = await chromium.launch();
let failed = 0; const report = [];
try {
  for (const glb of heroes) {
    const errs = [];
    const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
    page.on('console', (m) => { if (m.type() === 'error') errs.push('[console] ' + m.text()); });
    page.on('pageerror', (e) => errs.push('[pageerror] ' + e.message));
    page.on('response', (r) => { if (r.status() >= 400 && !/favicon/.test(r.url())) errs.push(`[http ${r.status()}] ${r.url().replace(/^http:\/\/[^/]+/, '')}`); });
    await page.goto(`http://127.0.0.1:${port}/tools/animlib/loadtest.html?glb=${encodeURIComponent(glb)}`);
    try { await page.waitForFunction(() => window.__lt?.ready || window.__lt?.error, null, { timeout: 300000 }); } catch { errs.push('timeout: 시험이 끝나지 않음'); }
    const { result, error } = await page.evaluate(() => ({ result: window.__lt?.result ?? null, error: window.__lt?.error ?? null }));
    await page.context().close();
    const real = errs.filter((e) => !/favicon/.test(e));
    if (error) real.push('[page] ' + error);
    const clips = result?.clips ?? [], bad = clips.filter((c) => c.problems.length);
    if (result?.notLoaded?.length) real.push('받아지지 않은 클립: ' + result.notLoaded.join(', '));
    const total = clips.reduce((a, c) => a + c.samples, 0);
    console.log(`${glb}: 묶음 ${result?.groups?.length ?? 0}개 · 클립 ${clips.length}개 · 표본 ${total}개 · 문제 있는 클립 ${bad.length}개 · 콘솔/페이지 오류 ${real.length}건`);
    for (const c of bad) console.log(`  문제  ${c.n} (${c.g}): ${c.problems.slice(0, 4).join(' / ')}${c.problems.length > 4 ? ` … 외 ${c.problems.length - 4}건` : ''}`);
    for (const e of real.slice(0, 12)) console.log('  ' + e);
    if (opt.verbose) for (const c of clips) console.log(`  ${c.n.padEnd(20)} ${c.g.padEnd(10)} ${String(c.dur).padStart(6)}s ${c.loop ? 'loop' : 'once'} 표본 ${String(c.samples).padStart(3)} 상자 높이 ${c.hMin}–${c.hMax} 꼭대기 ${c.top} · 관절 최저 ${c.low} (${c.lowBone}@${c.lowT.toFixed(2)}) · 메시 최저 ${c.meshLow}${c.loop ? ` · 이음매 ${(c.wrapStep * 100).toFixed(1)} cm (안 ${(c.maxStep * 100).toFixed(1)})` : ''}`);
    if (clips.length) {
      const lo = [...clips].sort((a, b) => a.low - b.low).slice(0, 3).map((c) => `${c.n} ${c.low} m (${c.lowBone})`).join(' · ');
      const hi = [...clips].sort((a, b) => b.hMax - a.hMax).slice(0, 3).map((c) => `${c.n} ${c.hMax} m`).join(' · ');
      const ml = [...clips].sort((a, b) => a.meshLow - b.meshLow).slice(0, 3).map((c) => `${c.n} ${c.meshLow} m`).join(' · ');
      console.log(`  관절이 가장 낮은 클립: ${lo}\n  상자가 가장 높은 클립: ${hi}\n  메시가 가장 낮은 클립(참고): ${ml}`);
    }
    if (bad.length || real.length || !clips.length) failed++;
    report.push({ glb, errors: real, result });
  }
} finally { await browser.close(); srv.close(); }
if (opt.json) fs.writeFileSync(opt.json, JSON.stringify(report, null, 1));
console.log(failed ? `실패: 영웅 ${failed}명에서 문제` : `통과: 영웅 ${heroes.length}명 · 콘솔 오류 0 · NaN 0 · 상자 · 관절 높이 모두 범위 안`);
process.exit(failed ? 1 : 0);
