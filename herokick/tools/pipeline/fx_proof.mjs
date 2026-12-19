#!/usr/bin/env node
// tools/pipeline/fx_proof.mjs — 플립북(src/gfx/fx/flipbook.js)이 게임 안에서 도는지 찍어 본다. 0 크레딧, 로컬만.
//   node tools/pipeline/fx_proof.mjs --q 'scene=fxlab&fx=imp_burst&element=fire' --shots 2,8,16,30,60 [--name fire]
//   node tools/pipeline/fx_proof.mjs --q 'auto=match&human=none&cutin=full&special=toulon_cannonade' --release toulon_cannonade --shots 0,6,14,30,70
//   node tools/pipeline/fx_proof.mjs ... --no-flip          tex/fx 를 에셋 목록에서 지운 실행 (그림이 없을 때 = 지금까지와 같아야 한다)
//   --help
// 순서: 열기 → 준비 → 멈춤 → 목록의 그림을 모두 받아 둠(경기의 미리 받기와 같은 일) → 시작점까지 틱을 밟음 → --shots 의 틱마다 한 장.
//   시작점: --release <id> 면 그 필살기의 release 틱, 아니면(fxlab fx=) 플립북 그림판이 처음 뜬 틱(없으면 입자가 처음 난 틱).
// 표준 출력: 장마다 { tick, live(그림판 인스턴스), sheets, drawCalls, particles } JSON 한 줄, 끝에 요약(목록 · 입자 칸 · 오류 · 성능).
// 콘솔 오류 · 페이지 오류 · /assets/ 404 가 있으면 끝 코드 1. deviceScaleFactor 1.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startServer } from '../serve.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const LAUNCH_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];

const HELP = `fx_proof.mjs — 플립북이 게임 안에서 도는지 찍는다 (tools/pipeline/README.md "플립북")
  --q '<주소의 ?뒤>'    열 장면 (dev=1 은 저절로 붙음). 예: 'scene=fxlab&fx=imp_shock&element=steel'
  --release <id>        경기 · fxlab special= 에서 그 필살기의 release 틱을 시작점으로
  --shots a,b,c         시작점에서 몇 틱 뒤마다 찍을지 (기본 0,6,14,30,60)
  --name <이름>         파일 이름 앞 (기본 fx)
  --out <폴더>          기본 tools/pipeline/.work/fx_proof
  --no-flip             tex/fx/* 를 에셋 목록에서 뺀다 (파일이 없을 때와 같은 실행)
  --no-preload          그림을 미리 받지 않는다 (첫 재생이 받기만 걸고 건너뛰는지 볼 때)
  --perf <ms>           끝에 그만큼 실제로 돌려 __hk.perf 를 잰다 (프레임 ms · 모듈별 ms · 그리기 수)
  --bench <틱>          끝에 그만큼 한 틱씩 밟아(매 틱 그림) 틱당 ms · 그리기 수 최대 · 평균 · 그림판이 뜬 틱 수를 잰다 (켬/끔 견주기)
  --size WxH            창 크기 (기본 1280x720)
  --timeout <ms>        기본 60000`;

function parse(argv) {
  const o = { bench: 0, q: '', release: null, shots: [0, 6, 14, 30, 60], name: 'fx', out: path.join(HERE, '.work', 'fx_proof'), flip: true, preload: true, perf: 0, size: '1280x720', timeout: 60000 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const need = () => { if (i + 1 >= argv.length) throw new Error(a + ' 에 값이 필요합니다'); return argv[++i]; };
    if (a === '--help' || a === '-h') o.help = true;
    else if (a === '--q') o.q = need();
    else if (a === '--release') o.release = need();
    else if (a === '--shots') o.shots = need().split(',').map((v) => Math.max(0, parseInt(v, 10) || 0));
    else if (a === '--name') o.name = need();
    else if (a === '--out') o.out = path.resolve(need());
    else if (a === '--no-flip') o.flip = false;
    else if (a === '--no-preload') o.preload = false;
    else if (a === '--perf') o.perf = parseInt(need(), 10) || 0;
    else if (a === '--bench') o.bench = parseInt(need(), 10) || 0;
    else if (a === '--size') o.size = need();
    else if (a === '--timeout') o.timeout = parseInt(need(), 10) || 60000;
    else throw new Error('모르는 인자: ' + a);
  }
  return o;
}

function loadPlaywright() {
  try { return createRequire(import.meta.url)('playwright'); } catch { return null; }
}

async function main() {
  const o = parse(process.argv.slice(2));
  if (o.help) { console.log(HELP); return 0; }
  if (!o.q) { console.error('--q 가 필요합니다\n' + HELP); return 2; }
  const pw = loadPlaywright();
  if (!pw) { console.error('Playwright 를 찾지 못했습니다'); return 2; }
  const [w, h] = o.size.split('x').map((v) => parseInt(v, 10));
  fs.mkdirSync(o.out, { recursive: true });
  const server = await startServer({ port: 0, quiet: true });
  const browser = await pw.chromium.launch({ args: LAUNCH_ARGS });
  const errors = [];
  let code = 0;
  try {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    page.on('console', (m) => { if (m.type() === 'error' && !/^Failed to load resource:/.test(m.text())) errors.push('console: ' + m.text()); });
    page.on('pageerror', (e) => errors.push('page: ' + e.message));
    page.on('response', (r) => { if (r.status() === 404 && /\/assets\//.test(r.url())) errors.push('404: ' + r.url()); });
    if (!o.flip) {
      await page.route('**/assets/manifest.json', async (route) => {
        const res = await route.fetch();
        const m = await res.json();
        for (const k of Object.keys(m.files || {})) if (k.startsWith('tex/fx/')) delete m.files[k];
        await route.fulfill({ response: res, json: m });
      });
    }
    const q = /(^|&)dev=/.test(o.q) ? o.q : 'dev=1&' + o.q;
    await page.goto(server.url + 'index.html?' + q, { waitUntil: 'load', timeout: o.timeout });
    await page.waitForFunction(() => document.documentElement.dataset.hk === 'ready' && window.__hk && window.__hk.timings.firstFrame !== null && typeof window.__hk.step === 'function', null, { timeout: o.timeout });
    await page.evaluate(() => window.__hk.step(0));
    // 목록 받기를 기다리고 (미리 받기면) 목록의 그림을 모두 받는다
    const pre = await page.evaluate(async ({ preload }) => {
      const fx = window.__hk.ctx.fx;
      const p = fx && fx.glow && fx.glow.flipbooks;
      if (!p) return { player: false };
      await p.loading;
      if (preload && p.entries) for (const n of p.entries.keys()) p._sheet(n);
      const t0 = performance.now();
      while (preload && p.entries && [...p.entries.keys()].some((n) => p.sheets.get(n) === 'loading') && performance.now() - t0 < 8000) await new Promise((r) => setTimeout(r, 50));
      return { player: true, ...p.stats() };
    }, { preload: o.preload });
    console.log(JSON.stringify({ step: 'loaded', ...pre }));

    // 시작점까지
    let start;
    if (o.release) {
      const expr = `(m) => m.events.some(e => e.type === 'special' && e.phase === 'release' && e.id === ${JSON.stringify(o.release)})`;
      start = await page.evaluate(`__hk.stepUntil(${expr}, 2400)`);
      if (start < 0) { console.error('release 를 찾지 못했습니다: ' + o.release); code = 1; }
    } else {
      start = await page.evaluate(async () => {
        const fx = window.__hk.ctx.fx;
        const p = fx.glow.flipbooks;
        let prev = fx.count().particles;
        for (let i = 1; i <= 200; i++) {
          await window.__hk.step(1);
          const n = fx.count().particles;
          if (p && p.stats().live > 0) return i;
          if (n > prev) return i;                              // 그림판이 없는 프리셋 · 그림이 없는 실행: 입자가 늘어난 틱
          prev = n;
        }
        return -1;
      });
    }
    let at = 0;
    const shots = [];
    for (let k = 0; k < o.shots.length; k++) {
      const d = o.shots[k] - at;
      // step(n) 은 한 프레임에 n 틱을 몰아 그리므로(dt 상한) 한 틱씩 밟는다
      if (d > 0) await page.evaluate(async (n) => { for (let i = 0; i < n; i++) await window.__hk.step(1); }, d);
      at = o.shots[k];
      const info = await page.evaluate(() => {
        const hk = window.__hk, fx = hk.ctx.fx, p = fx.glow.flipbooks;
        const st = p ? p.stats() : null;
        const r = hk.info().renderer;
        return { live: st ? st.live : 0, sheets: st ? st.sheets : [], drawCalls: r.drawCalls, particles: fx.count().particles };
      });
      const file = path.join(o.out, `${o.name}_${String(k).padStart(2, '0')}_t${at}.png`);
      await page.screenshot({ path: file });
      shots.push(file);
      console.log(JSON.stringify({ tick: at, ...info, file: path.relative(process.cwd(), file) }));
    }
    let bench = null;
    if (o.bench > 0) {
      bench = await page.evaluate(async (n) => {
        const hk = window.__hk, p = hk.ctx.fx.glow.flipbooks;
        let ms = 0, maxDraw = 0, sumDraw = 0, liveTicks = 0;
        for (let i = 0; i < n; i++) {
          const t0 = performance.now();
          await hk.step(1);
          ms += performance.now() - t0;
          const d = hk.info().renderer.drawCalls;
          maxDraw = Math.max(maxDraw, d); sumDraw += d;
          if (p && p.stats().live > 0) liveTicks++;
        }
        return { ticks: n, msPerTick: Math.round((ms / n) * 100) / 100, maxDraw, avgDraw: Math.round((sumDraw / n) * 10) / 10, liveTicks };
      }, o.bench);
    }
    let perf = null;
    if (o.perf > 0) {
      perf = await page.evaluate(async (ms) => {
        const hk = window.__hk;
        hk.perf.start();
        hk.resume();
        await new Promise((r) => setTimeout(r, ms));
        const rep = hk.perf.stop();
        const r = hk.info().renderer;
        return { fps: rep.fps, frameMs: rep.frameMs, modules: rep.modules, drawCalls: r.drawCalls };
      }, o.perf);
    }
    const fin = await page.evaluate(() => {
      const hk = window.__hk, p = hk.ctx.fx.glow.flipbooks;
      return { quality: hk.ctx.settings && hk.ctx.settings.quality, stats: p ? p.stats() : null, hkErrors: hk.errors.map((e) => e.msg).slice(0, 5), assetsMissing: hk.ctx.assets.stats().missing };
    });
    for (const e of fin.hkErrors) errors.push('__hk: ' + e);
    console.log(JSON.stringify({ step: 'done', start, flip: o.flip, ...fin, bench, perf, errors }));
    if (errors.length) code = 1;
  } finally {
    await browser.close();
    await server.close();
  }
  return code;
}

main().then((c) => process.exit(c), (e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
