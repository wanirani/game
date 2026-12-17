// 풍운축구 animlib: 클립 보기(view.html)를 헤드리스 Chromium 으로 띄워 판(contact sheet)을 찍는다. tools/animlib/README.md
//   node tools/animlib/shot.mjs clip <이름[,이름…] | new | all> [--n=8] [--w=230 --h=290] [--glb=영웅.glb] [--out=폴더] [--yaw=35]
//        클립마다 한 장: 윗줄 = 비스듬한 앞(3/4), 아랫줄 = 옆. 고른 간격의 n 순간. 접촉 순간과 가장 가까운 칸은 정확히 그 시각으로 옮겨 주황 테두리를 치고
//        접촉점 표시(주황 = index.json 의 자리, 하늘색 = 이 영웅의 뼈로 다시 잰 자리, 흰 공 = 공을 둘 자리)를 그린다.
//        → tools/pipeline/.work/_sheets/<클립>.png   (new = 새 묶음의 클립 가운데 진짜로 만든 것 — fallback 으로 대신하는 줄은 뺀다)
//   node tools/animlib/shot.mjs group <묶음[,묶음…] | all> [--n=4] [--w=170 --h=215] [--out=폴더] [--with-fallback]
//        묶음마다 한 장(문서용): 클립마다 n 순간, 한 줄에 클립 둘. → docs/img/anim_<묶음>.webp   (아직 사지 않아 대신 트는 줄은 --with-fallback 을 줄 때만 그린다)
//   node tools/animlib/shot.mjs info [out.json]        보기 화면이 읽은 클립 목록
//   공통 선택지: --lib=<herokick 안의 클립 폴더> (기본 assets/clips — rawsheet.mjs 가 원본 전체를 볼 때 쓴다) · --cols=<한 줄의 칸 수> (clip 판에서 n 이 클 때 줄을 나눈다)
// 서버는 빈 포트를 운영체제에서 받아 herokick/ 만 내주고, 끝나면 닫는다.
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import * as C from './core.mjs';
import { NEW_GROUPS } from './spec.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const { args, opt } = C.opts();
const [mode, what = mode === 'group' ? 'all' : 'new'] = args;
if (!['clip', 'group', 'info'].includes(mode)) { console.error('usage: shot.mjs clip <이름,…|new|all> | group <묶음,…|all> | info [out.json]   (--n --w --h --glb --out --yaw)'); process.exit(2); }

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp' };
const srv = http.createServer((req, res) => {
  const f = path.normalize(path.join(C.HK, decodeURIComponent(req.url.split('?')[0])));
  if (!f.startsWith(C.HK + path.sep)) { res.writeHead(403); res.end(); return; }
  fs.readFile(f, (err, data) => { if (err) { res.writeHead(404); res.end('not found'); return; } res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); res.end(data); });
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const port = srv.address().port;
const glb = opt.glb ? '/' + path.relative(C.HK, path.resolve(opt.glb)).split(path.sep).join('/') : '/assets/heroes/yi_sunsin.glb';
if (glb.startsWith('/..')) { console.error('--glb 는 herokick/ 안의 파일이어야 합니다'); srv.close(); process.exit(2); }

const libDir = opt.lib ? '/' + path.relative(C.HK, path.resolve(opt.lib)).split(path.sep).join('/') + '/' : '/assets/clips/';
if (libDir.startsWith('/..')) { console.error('--lib 는 herokick/ 안의 폴더여야 합니다'); srv.close(); process.exit(2); }
const browser = await chromium.launch();
const errs = [];
async function open() {
  const page = await (await browser.newContext({ viewport: { width: 640, height: 480 }, deviceScaleFactor: 1 })).newPage();
  page.on('console', (m) => { if (m.type() === 'error') errs.push(`[console] ${m.text()}`); });
  page.on('pageerror', (e) => errs.push('[pageerror] ' + e.message));
  await page.goto(`http://127.0.0.1:${port}/tools/animlib/view.html?glb=${encodeURIComponent(glb)}&lib=${encodeURIComponent(libDir)}`);
  try { await page.waitForFunction(() => window.__al?.ready || window.__al?.error, null, { timeout: 90000 }); } catch { errs.push('timeout: 보기 화면이 준비되지 않음'); }
  const meta = await page.evaluate(() => { window.__al.hold = true; document.getElementById('ui').style.display = 'none'; document.getElementById('info').style.display = 'none'; return { info: window.__al.info, error: window.__al.error, title: window.__al.title }; });
  if (meta.error) throw new Error('보기 화면 오류: ' + meta.error);
  return { page, meta };
}
const save = (file, url) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')); return fs.statSync(file).size; };

/** 클립 하나의 n 순간: 고른 간격, 접촉 순간은 가장 가까운 칸을 그 시각으로 옮긴다 → [{t, sub, hi}] */
function moments(c, n) {
  const d = c.dur, ts = Array.from({ length: n }, (_, i) => (c.loop ? (d * i) / n : n > 1 ? (d * i) / (n - 1) : d / 2)), hi = new Array(n).fill(null);
  for (const p of c.pts) { let best = 0; for (let i = 1; i < n; i++) if (Math.abs(ts[i] - p.t) < Math.abs(ts[best] - p.t)) best = i; if (hi[best] && hi[best].ev !== 'land' && p.ev === 'land') continue; ts[best] = p.t; hi[best] = p; }
  const half = (d / Math.max(1, n - 1)) / 2;
  return ts.map((t, i) => {
    const near = c.ev.filter((e) => Math.abs(e[0] - t) <= half && !(hi[i] && e[1] === hi[i].ev)).map((e) => e[1]);
    return { t, hi: !!hi[i], sub: (t + Number(opt.t0 ?? 0)).toFixed(2) + 's' + (hi[i] ? ` ${hi[i].ev.toUpperCase()} ${hi[i].limb}` : '') + (near.length ? ' ' + [...new Set(near)].join(' ') : '') };
  });
}
/** 화면 맞춤: 클립의 뼈 상자(view.js extent)가 칸에 들어오게 보는 높이·앞뒤 중심·거리 배율을 정한다. 보통 클립은 {ty:0.85, tz:0.25, k:1} 그대로 */
function frame(e) {
  const yLo = -0.35, yHi = Math.max(2.05, e.max[1] + 0.3), zc = (e.min[2] + e.max[2]) / 2, span = Math.max(e.max[2] - e.min[2], e.max[0] - e.min[0]);
  return { ty: (yLo + yHi) / 2, tz: Math.abs(zc - 0.25) > 0.35 ? zc : 0.25, k: Math.max(1, (yHi - yLo) / 2.4, (span + 0.8) / 2.6) };
}
const sideOf = (c) => { const p = c.pts.find((x) => /R$|L$/.test(x.limb)); return p && /R$/.test(p.limb) ? -1 : 1; };   // 타격 부위가 오른쪽이면 캐릭터의 오른쪽 앞에서 본다

let done = 0;
for (let attempt = 1; attempt <= 3; attempt++) {
  errs.length = 0; done = 0;
  const { page, meta } = await open();
  const all = meta.info.clips; let lost = false;
  if (mode === 'info') {
    const out = args[1] ?? path.join(C.DIRS.sheets, 'info.json'); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(meta, null, 1));
    console.log(`${meta.title}\n${out}`);
  } else if (mode === 'clip') {
    const n = Number(opt.n ?? 8), W = Number(opt.w ?? 230), H = Number(opt.h ?? 290), outDir = path.resolve(opt.out ?? C.DIRS.sheets), yaw0 = Number(opt.yaw ?? 35);
    const names = what === 'all' ? Object.keys(all) : what === 'new' ? Object.keys(all).filter((k) => NEW_GROUPS.includes(all[k].g) && !all[k].fallback) : what.split(',');
    for (const nm of names) {
      const c = all[nm]; if (!c) { errs.push('없는 클립 ' + nm); continue; }
      const ms = moments(c, n), s = sideOf(c), tiles = [], f = frame(await page.evaluate((x) => window.__al.extent(x), nm));
      const head = `${nm}${c.mirror ? ' (mirror of ' + c.mirror + ')' : c.alias ? ' (= ' + c.alias + ')' : ''}${c.fallback ? ' FALLBACK' : ''}  ${c.dur.toFixed(2)}s x${c.speed}${c.loop ? ' loop' : ''}`;
      const D = Number(opt.dist ?? 6), cols = Number(opt.cols ?? n), padRow = () => { while (tiles.length % cols) tiles.push({}); };   // --dist: 카메라 거리(작을수록 크게) · 줄을 나눌 때는 앞 보기와 옆 보기가 새 줄에서 시작하게 빈 칸을 채운다
      ms.forEach((m, i) => tiles.push({ clip: nm, t: m.t, yaw: s * yaw0, pitch: 14, dist: D * f.k, ty: f.ty, tz: f.tz, label: i === 0 ? head + '  [3/4]' + (f.k > 1.01 ? '  zoom-out x' + f.k.toFixed(2) : '') : '', sub: m.sub, hi: m.hi }));
      padRow();
      ms.forEach((m, i) => tiles.push({ clip: nm, t: m.t, yaw: s * 90, pitch: 3, dist: D * f.k, ty: f.ty - 0.05, tz: f.tz, label: i === 0 ? 'side (facing ' + (s < 0 ? 'right' : 'left') + ' of frame = +Z)' : '', sub: m.sub, hi: m.hi }));
      const r = await page.evaluate((o) => window.__al.sheet(o), { w: W, h: H, cols, tiles, type: 'image/png' });
      if (await page.evaluate(() => window.__al.lost())) { lost = true; break; }
      const file = path.join(outDir, nm + '.png'), bytes = save(file, r.url); done++;
      const note = r.notes.filter((x, i, a) => a.findIndex((y) => y.ev === x.ev && y.t === x.t) === i).map((x) => `${x.ev}@${x.t}s ${x.limb}: index (${x.recorded.join(', ')}) / hero (${x.exact.join(', ')}) Δ${x.deltaCm}cm`).join(' · ');
      console.log(`${path.relative(C.HK, file)}  ${r.w}×${r.h}  ${(bytes / 1024).toFixed(0)} KB${note ? '  ' + note : ''}`);
    }
  } else {
    const n = Number(opt.n ?? 4), W = Number(opt.w ?? 170), H = Number(opt.h ?? 215), outDir = path.resolve(opt.out ?? C.DIRS.docImg), per = 2;
    const gs = what === 'all' ? [...new Set(Object.values(all).map((c) => c.g))] : what.split(',');
    for (const g of gs) {
      if (!all || !Object.values(all).some((c) => c.g === g)) { errs.push('없는 묶음 ' + g); continue; }
      const names = Object.keys(all).filter((k) => all[k].g === g && (opt['with-fallback'] || !all[k].fallback)); if (!names.length) { console.log(`${g}: 진짜로 만든 클립이 아직 없어 건너뜀 (fallback 줄까지 그리려면 --with-fallback)`); continue; }
      const tiles = [];
      for (const nm of names) { const c = all[nm], s = sideOf(c), f = frame(await page.evaluate((x) => window.__al.extent(x), nm)); moments(c, n).forEach((m, i) => tiles.push({ clip: nm, t: m.t, yaw: s * Number(opt.yaw ?? 35), pitch: 14, dist: 6.3 * f.k, ty: f.ty, tz: f.tz, label: i === 0 ? `${nm}${c.mirror ? ' <mirror ' + c.mirror + '>' : c.alias ? ' =' + c.alias : ''}${c.fallback ? ' (fallback)' : ''} ${c.dur.toFixed(2)}s${c.loop ? ' loop' : ''}` : '', sub: m.sub, hi: m.hi })); }
      const r = await page.evaluate((o) => window.__al.sheet(o), { w: W, h: H, cols: n * per, tiles, type: 'image/webp', quality: 0.82 });
      if (await page.evaluate(() => window.__al.lost())) { lost = true; break; }
      const file = path.join(outDir, `anim_${g}.webp`), bytes = save(file, r.url); done++;
      console.log(`${path.relative(C.HK, file)}  ${r.w}×${r.h}  클립 ${names.length}개  ${(bytes / 1024).toFixed(0)} KB`);
    }
  }
  await page.context().close();
  if (!lost) break;
  console.log(`GL 컨텍스트를 잃었습니다 — 다시 찍습니다 (${attempt}/3)`);
}
await browser.close(); srv.close();
const real = errs.filter((e) => !/favicon/.test(e));
console.log(real.length ? real.slice(0, 10).join('\n') : `NO ERRORS${mode === 'info' ? '' : ' · ' + done + '장'}`);
process.exit(real.length ? 1 : 0);
