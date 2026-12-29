#!/usr/bin/env node
// tools/static_check.mjs — 정적 호스팅 흉내 검사 (ARCHITECTURE 17.4 · 18.4 M4, 호스팅 규칙: 주소 매개변수 없음 · 다른 주소 받기 없음).
//   node tools/static_check.mjs [--out .work/static] [--port 0] [--keep] [--no-match] [--no-manifest | --as-is]
// 하는 일:
//   1) index.html · css · src · vendor · assets 를 --out 폴더로 베끼고, 정적 호스팅에 올릴 때처럼 assets/manifest.json 을 써 넣는다
//      (tools/manifest.mjs 의 buildManifest — tools/serve.mjs 가 그때그때 만들어 주던 것을 파일로).
//   2) 그 폴더를 tools/serve.mjs 가 아닌 `python3 -m http.server` 로 띄운다 (압축 · 동적 목록 · 주소 고치기 없음).
//   3) Playwright 로 주소 매개변수 없이 첫 화면을 열고, 키보드와 마우스만으로 타이틀 → 메인 메뉴 → 모드마다 첫 화면에 들어갔다
//      돌아온다(빠른 대전 · 컵 대회 · 드림팀 · 수련 · 관전 · 설정 · 조작법). 빠른 대전은 경기까지 들어가 몇 초 돈 뒤 일시정지 →
//      메뉴로 나온다(--no-match 면 건너뜀). 화면마다 <out>/../static_shots/*.png 를 찍는다.
//   4) 콘솔 오류 · 잡히지 않은 예외 · 400 이상의 응답 · 끊긴 요청 · 다른 호스트로 가는 요청이 하나라도 있으면 FAIL.
//   5) 타이틀이 누름을 받기 전까지 브라우저가 정말 받은 src + css 를 자원 기록(Resource Timing)으로 재서 17.4절의 예산(1.2 MB)과,
//      tools/check.mjs 가 센 타이틀 묶음과 견준다. 예산을 넘거나 두 목록이 다르면 FAIL. css/*.css 가 끝까지 하나도 빠짐없이 받아졌는지도 본다.
//   --no-manifest: manifest.mjs 를 돌리지 않고 올린 경우를 흉내 낸다(assets/manifest.json 없음 → assets.js 의 "모름" 모드).
//      그 한 파일의 404 와 그에 따른 콘솔 줄 하나만 봐주고, 나머지는 같은 기준으로 본다.
//   --as-is: 폴더를 손대지 않고 그대로 올린 경우(저장소에 들어 있는 assets/manifest.json 을 그대로 쓴다). 그 목록이 assets 폴더와
//      다르면(새 파일이 목록에 없으면 정적 호스팅에서 쓰이지 않는다) 문제로 센다. 어느 모드든 시작할 때 목록이 낡았는지 알려 준다.
// 끝 코드: 0 PASS · 1 FAIL · 2 준비 실패 (python3 · Playwright 없음 등).

import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { buildManifest } from './manifest.mjs';
import { titleBudget } from './check.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');

/** 시작 파일에서 import · export … from · import() 로 닿는 모든 js 의 글자 */
function reachableText(entry) {
  const seen = new Set(); const todo = [path.join(ROOT, entry)]; let text = '';
  while (todo.length) {
    const f = todo.pop(); if (seen.has(f) || !fs.existsSync(f) || !fs.statSync(f).isFile()) continue;
    seen.add(f); const src = fs.readFileSync(f, 'utf8'); text += src;
    for (const m of src.matchAll(/(?:from\s*|import\s*\(\s*|import\s+)['"](\.{1,2}\/[^'"]+)['"]/g)) todo.push(path.resolve(path.dirname(f), m[1]));
  }
  return text;
}
const COPY = ['index.html', 'css', 'src', 'vendor', 'assets'];

function parseArgs(argv) {
  const o = { out: path.join(ROOT, '.work', 'static'), port: 0, keep: false, match: true, manifest: true, asIs: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out') o.out = path.resolve(argv[++i]);
    else if (a === '--port') o.port = Number(argv[++i]) || 0;
    else if (a === '--keep') o.keep = true;
    else if (a === '--no-match') o.match = false;
    else if (a === '--no-manifest') o.manifest = false;
    else if (a === '--as-is') o.asIs = true;
    else if (a === '--help' || a === '-h') { console.log('쓰는 법: node tools/static_check.mjs [--out .work/static] [--port 0] [--keep] [--no-match] [--no-manifest | --as-is]'); process.exit(0); }
    else { console.error('모르는 인자: ' + a); process.exit(2); }
  }
  return o;
}

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
  });
}

/** 저장소의 assets/manifest.json 이 assets 폴더와 같은가 → { exists, fresh, count } */
async function committedManifest() {
  const file = path.join(ROOT, 'assets', 'manifest.json');
  let saved = null;
  try { saved = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { saved = null; }
  const built = await buildManifest(path.join(ROOT, 'assets'));
  if (!saved || !saved.files) return { exists: false, fresh: false, count: Object.keys(built.files).length };
  return { exists: true, fresh: JSON.stringify(saved.files) === JSON.stringify(built.files), count: Object.keys(built.files).length };
}

/** 링크를 모두 푼 진짜 자리 (아직 없으면 있는 데까지 풀고 나머지를 붙인다) */
function realOf(p) {
  let dir = path.resolve(p); const rest = [];
  while (!fs.existsSync(dir)) { rest.unshift(path.basename(dir)); const up = path.dirname(dir); if (up === dir) break; dir = up; }
  return path.join(fs.realpathSync(dir), ...rest);
}
const inside = (child, parent) => child === parent || child.startsWith(parent + path.sep);

/**
 * 검사할 복사본을 out 에 만든다. **쓰는 곳은 out 안뿐이다**: 저장소의 assets 가 링크인 나무(시험용으로 떼어 놓은 사본)에서 돌리면
 * cpSync 가 링크째 베껴서, 여기서 쓰는 manifest.json 이 링크를 따라 진짜 assets/manifest.json 을 덮어썼다(--no-manifest 면 지웠다).
 * 그래서 링크를 풀어 내용만 베끼고(dereference), 쓰기 전에 그 자리가 정말 out 안인지 다시 본다.
 */
async function makeCopy(out, withManifest = true, asIs = false) {
  const home = realOf(out);
  for (const name of COPY) {
    const from = path.join(ROOT, name);
    if (!fs.existsSync(from)) continue;
    const real = fs.realpathSync(from);
    if (inside(real, home) || inside(home, real)) throw new Error(`--out ${out} 이 ${name} 과 겹침 — 다른 폴더를 고르세요`);
  }
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  for (const name of COPY) {
    const from = path.join(ROOT, name);
    if (!fs.existsSync(from)) continue;
    fs.cpSync(fs.realpathSync(from), path.join(out, name), { recursive: true, dereference: true, filter: (src) => !path.basename(src).startsWith('.') });
  }
  const file = path.join(out, 'assets', 'manifest.json');
  if (asIs) {
    try { return Object.keys(JSON.parse(fs.readFileSync(file, 'utf8')).files || {}).length; } catch { return 0; }
  }
  if (!inside(fs.realpathSync(path.join(out, 'assets')), fs.realpathSync(out))) throw new Error('복사본의 assets 가 --out 밖을 가리킴 — 아무것도 쓰지 않고 멈춤');
  const manifest = await buildManifest(path.join(out, 'assets'));
  fs.rmSync(file, { force: true });            // 파일이 링크로 베껴졌더라도 링크만 지우고 새 파일로 쓴다
  if (!withManifest) return 0;
  fs.writeFileSync(file, JSON.stringify(manifest), { flag: 'wx' });
  return Object.keys(manifest.files).length;
}

function startPython(dir, port) {
  return new Promise((resolve, reject) => {
    const proc = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', dir], { stdio: ['ignore', 'pipe', 'pipe'] });
    let done = false;
    const ok = () => { if (!done) { done = true; resolve(proc); } };
    proc.on('error', (e) => { if (!done) { done = true; reject(e); } });
    proc.on('exit', (code) => { if (!done) { done = true; reject(new Error('python3 http.server 가 끝남: ' + code)); } });
    // 듣기 시작할 때까지 문을 두드린다
    const t0 = Date.now();
    const knock = () => {
      const c = net.connect(port, '127.0.0.1');
      c.once('connect', () => { c.end(); ok(); });
      c.once('error', () => { if (Date.now() - t0 > 10000) { if (!done) { done = true; reject(new Error('python3 http.server 가 뜨지 않음')); } } else setTimeout(knock, 100); });
    };
    knock();
  });
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  let playwright;
  try { playwright = createRequire(import.meta.url)('playwright'); } catch { console.error('Playwright 를 찾지 못함'); process.exit(2); }
  const cm = await committedManifest();
  if (!cm.exists) console.log('주의: 저장소에 assets/manifest.json 이 없음 — 폴더를 그대로 올리면 "모름" 모드(없는 그림마다 404). node tools/manifest.mjs 로 쓰세요');
  else if (!cm.fresh) console.log('주의: assets/manifest.json 이 assets 폴더와 다름 — node tools/manifest.mjs 로 다시 쓰세요 (그대로 올리면 목록에 없는 파일은 쓰이지 않습니다)');
  const files = await makeCopy(opts.out, opts.manifest, opts.asIs);
  const port = opts.port || await freePort();
  let py;
  try { py = await startPython(opts.out, port); } catch (e) { console.error(String(e.message || e)); process.exit(2); }
  const base = `http://127.0.0.1:${port}/`;
  const shots = path.join(path.dirname(opts.out), 'static_shots');
  fs.mkdirSync(shots, { recursive: true });
  console.log(`복사본 ${opts.out} (에셋 목록 ${files}개) · ${base}`);

  const browser = await playwright.chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'ko-KR' });
  const page = await context.newPage();
  const problems = [];
  if (opts.asIs && !cm.exists) problems.push('assets/manifest.json 없음 (그대로 올리면 "모름" 모드)');
  else if (opts.asIs && !cm.fresh) problems.push('assets/manifest.json 이 낡음 (node tools/manifest.mjs)');
  const steps = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push('콘솔 오류: ' + m.text().slice(0, 300)); });
  page.on('pageerror', (e) => problems.push('잡히지 않은 예외: ' + String(e && e.message || e).slice(0, 300)));
  page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) problems.push('다른 호스트 요청: ' + r.url()); });
  page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url().replace(base, '/')}`); });
  page.on('requestfailed', (r) => { const f = r.failure(); if (f && !/ERR_ABORTED/.test(f.errorText)) problems.push('끊긴 요청: ' + r.url().replace(base, '/') + ' ' + f.errorText); });

  const top = () => page.evaluate(() => { const a = [...document.querySelectorAll('#hk-screens .ui-screen')]; const s = a[a.length - 1]; return s ? s.dataset.screen : null; });
  const waitTop = async (names, timeout = 60000) => {
    const list = [].concat(names);
    await page.waitForFunction((ns) => { const a = [...document.querySelectorAll('#hk-screens .ui-screen')]; const s = a[a.length - 1]; return !!s && ns.includes(s.dataset.screen); }, list, { timeout, polling: 100 });
    await page.waitForTimeout(150);
  };
  const press = async (k) => { await page.keyboard.press(k); await page.waitForTimeout(200); };
  const clickLabel = async (label) => {
    const at = await page.evaluate((txt) => {
      const a = [...document.querySelectorAll('#hk-screens .ui-screen')]; const s = a[a.length - 1];
      const e = s && [...s.querySelectorAll('button')].find((b) => (b.dataset.label || b.textContent.trim()) === txt && b.getBoundingClientRect().width > 0);
      if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, label);
    if (!at) throw new Error(`단추 "${label}" 없음 (화면 ${await top()})`);
    await page.mouse.click(at.x, at.y);
    await page.mouse.move(2, 2);
    await page.waitForTimeout(200);
  };
  const snap = async (name) => { await page.screenshot({ path: path.join(shots, name + '.png') }); steps.push(name); };

  let failed = null;
  await page.addInitScript(() => {
    performance.setResourceTimingBufferSize(5000);
    // 바쁜 기계에서는 타이틀이 붙은 바로 그 작업이 50 ms 를 넘는다: 같은 묶음에서 타이틀 '뒤에' 걸린 스타일시트를 적어 두고, 그 첫 요청부터는 타이틀 뒤로 센다
    const T = '.ui-screen[data-screen="title"]', isT = (n) => n.nodeType === 1 && (n.matches(T) || !!n.querySelector(T));
    const mo = new MutationObserver((recs) => {
      if (!document.querySelector(T)) return;
      window.__titleAt = performance.now(); mo.disconnect();
      const i = recs.findIndex((r) => (r.type === 'attributes' ? r.target.matches(T) : [...r.addedNodes].some(isT)));
      window.__after = i < 0 ? [] : recs.slice(i + 1).flatMap((r) => [...r.addedNodes]).filter((n) => n.nodeName === 'LINK').map((n) => new URL(n.href).pathname.slice(1));
    });
    mo.observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-screen'] });
  });
  const got = () => page.evaluate(() => ({ at: window.__titleAt, after: window.__after || [], list: performance.getEntriesByType('resource').map((e) => [new URL(e.name).pathname.slice(1), e.startTime]) }));
  try {
    await page.goto(base);
    await waitTop('title', 90000);
    {
      // 누름을 받는 순간의 같은 작업에서 메뉴 · 경기의 것을 미리 받기 시작한다(ui/flow.js 의 warmScreens) → 그 직전까지만 센다
      const g = await got();
      const budget = await titleBudget();
      const to = Math.min(g.at - 50, ...g.list.filter((x) => g.after.includes(x[0])).map((x) => x[1]));
      const have = new Set(g.list.filter((x) => x[1] < to && /^(src|css)\//.test(x[0]) && !budget.isData(x[0])).map((x) => x[0]));
      const bytes = [...have].reduce((n, f) => n + fs.statSync(path.join(ROOT, f)).size, 0);
      const kb = (n) => (n / 1024).toFixed(1) + ' KB';
      console.log(`타이틀까지 받은 src+css ${have.size}개 · ${bytes.toLocaleString('en')} 바이트 (예산 1.2 MB, 여유 ${kb(budget.limit - bytes)}) · check.mjs 의 셈 ${budget.bytes.toLocaleString('en')} 바이트`);
      if (bytes > budget.limit) problems.push(`타이틀까지 받은 src+css 가 예산을 넘음: ${bytes} 바이트`);
      const more = [...have].filter((f) => !budget.files.includes(f));
      const less = budget.files.filter((f) => !have.has(f));
      if (more.length) problems.push('check.mjs 의 타이틀 묶음에 없는데 브라우저는 타이틀 앞에서 받음: ' + more.join(' '));
      if (less.length) problems.push('check.mjs 의 타이틀 묶음에 있는데 브라우저는 받지 않음: ' + less.join(' '));
    }
    await snap('01_title');
    await press('Enter');
    await waitTop('menu');
    await snap('02_menu');
    const label = (k) => page.evaluate((key) => (window.__hk && window.__hk.ctx && window.__hk.ctx.ui ? window.__hk.ctx.ui.t(key) : key), k);
    const modes = [
      ['quick', 'menu.quick', 'teamselect'], ['cup', 'menu.cup', ['teamselect', 'cup']], ['dream', 'menu.dream', 'dream'],
      ['career', 'menu.career', 'career_slots'],
      ['practice', 'menu.practice', 'practice'], ['watch', 'menu.watch', 'teamselect'], ['settings', 'menu.settings', 'settings'], ['help', 'menu.help', 'help'],
    ];
    for (const [id, key, screen] of modes) {
      await clickLabel(await label(key));
      await waitTop(screen);
      await snap('10_' + id);
      for (let i = 0; i < 4 && (await top()) !== 'menu'; i++) { await press('Escape'); await page.waitForTimeout(250); }
      await waitTop('menu');
    }
    if (opts.match) {
      await clickLabel(await label('menu.quick'));
      await waitTop('teamselect'); await press('Enter');
      await waitTop('teamselect'); await press('Enter');
      await waitTop('pitchselect'); await press('Enter');
      await waitTop('matchoptions'); await press('Enter');
      await waitTop('vs'); await press('Enter');
      await page.waitForFunction(() => window.__hk && window.__hk.scene === 'match' && window.__hk.ctx.match && window.__hk.ctx.match.tick > 180, null, { timeout: 180000, polling: 200 });
      await snap('20_match');
      await press('Escape');
      await waitTop('pause');
      await snap('21_pause');
      await clickLabel(await label('pause.quit'));
      await waitTop('menu', 60000);
      await snap('22_menu_after');
    }
    const names = new Set((await got()).list.map((x) => x[0]));
    const lost = fs.readdirSync(path.join(ROOT, 'css')).filter((f) => f.endsWith('.css') && (!names.has('css/' + f) || !fs.existsSync(path.join(opts.out, 'css', f))));
    // main.js 에서 import 로 닿는 어떤 파일도 부르지 않는 스타일시트는 아직 이어지지 않은 화면의 것이다(도전 모드의 css/career.css).
    // 누가 그 화면을 이으면 닿는 파일이 생기므로 이 예외는 저절로 풀린다.
    const text = reachableText('src/main.js') + fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const idle = lost.filter((f) => fs.existsSync(path.join(opts.out, 'css', f)) && !text.includes(f.replace(/\.css$/, '') + '.css') && !new RegExp(`['"]${f.replace(/\.css$/, '')}['"]`).test(text));
    const bad = lost.filter((f) => !idle.includes(f));
    if (opts.match && idle.length) console.log('  아직 이어지지 않은 화면의 스타일시트(문제로 세지 않음): ' + idle.map((f) => 'css/' + f).join(' '));
    if (opts.match && bad.length) problems.push('경기까지 돌았는데 받지 않은 스타일시트: ' + bad.map((f) => 'css/' + f).join(' '));
  } catch (e) {
    failed = String(e && e.message || e);
    try { await snap('99_error'); } catch { /* 찍지 못해도 */ }
  }
  await browser.close();
  py.kill('SIGTERM');
  if (!opts.keep) fs.rmSync(opts.out, { recursive: true, force: true });
  if (!opts.manifest) {
    // 목록 없이 올린 경우: assets/manifest.json 의 404 와, 브라우저가 그 404 마다 남기는 "Failed to load resource" 한 줄만 봐준다
    let allowed = 0;
    for (let i = problems.length - 1; i >= 0; i--) if (/^404 \/assets\/manifest\.json$/.test(problems[i])) { problems.splice(i, 1); allowed += 1; }
    for (let i = problems.length - 1; i >= 0 && allowed > 0; i--) if (/^콘솔 오류: Failed to load resource: .*404/.test(problems[i])) { problems.splice(i, 1); allowed -= 1; }
    console.log('  목록 없음 모드: assets/manifest.json 404 는 봐줌');
  }
  const uniq = [...new Set(problems)];
  for (const p of uniq) console.log('  ' + p);
  if (failed) console.log('  흐름 실패: ' + failed);
  console.log(`화면 ${steps.length}장 (${shots}) · 문제 ${uniq.length}개`);
  const ok = !failed && uniq.length === 0;
  console.log(ok ? 'static_check PASS' : 'static_check FAIL');
  process.exit(ok ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(2); });
