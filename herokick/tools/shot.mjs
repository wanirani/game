#!/usr/bin/env node
// tools/shot.mjs — 스크린샷과 깨짐 거름망 (ARCHITECTURE 16.5절).
//   node tools/shot.mjs [--q '<주소의 ?뒤>']… [--preset <이름>] [--out .work/shots] [--name <파일 이름>]
//                       [--size 1280x720] [--dpr 1] [--mobile] [--timeout 30000]
//                       [--steps N] [--until '<식>'] [--max-ticks 1800] [--check-viewer] [--strict-warn]
//                       [--no-assets] [--port 0] [--url <주소>] [--headed] [--keep] [--perf] [--context-loss]
// 끝 코드: 0 모두 PASS · 1 FAIL 이 하나라도 · 2 준비 실패(Playwright 없음, 서버 · 브라우저를 못 띄움, 인자 틀림).
// PASS 는 "깨지지 않았다"는 뜻일 뿐이다 — 찍은 PNG 는 사람이 직접 연다.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const CANVAS_SCENES = ['match', 'viewer', 'fxlab', 'stagelab', 'camlab', 'simview'];
const LABS = ['viewer', 'fxlab', 'stagelab', 'camlab', 'uilab', 'audiolab', 'simview'];
const SMOKE = [
  'scene=title',
  'auto=match&human=none&seed=1&ffwd=12',
  'auto=match&human=none&home=kor&away=fra&pitch=moon&seed=1&ffwd=12',
];
const MOBILE_SIZE = { width: 812, height: 375 };
const LAUNCH_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];
// 계약과 다름: 16.5절의 식은 "첫" 컷인 · release 를 기다린다. 세이브(그리고 상대가 먼저 쏘는 다른 필살기)는 첫 것이 상대의
// 필살 슛이라 그 필살기 자신의 박자가 찍히지 않는다. 그래서 그 필살기의 주인 영웅의 컷인 · 그 id 의 release 를 기다린다.
const untilCutinOf = (hero) => `m.cine && m.cine.kind === "cutin" && m.players[m.cine.by] && m.players[m.cine.by].heroId === ${JSON.stringify(hero)} && m.cine.t >= m.cine.len / 2`;
// 같은 까닭으로 임팩트 박자는 release 틱 그 자체가 아니라 RELEASE_SETTLE 실제 틱 뒤에 찍는다 — 20.9절의 flash 는 release 에서
// 흰색 alpha 1.0 을 6프레임 깔아 그 틱의 장면이 하얀 판이 된다. 전체 히트스톱(12틱) 안이라 세계는 아직 접촉 틱에 멈춰 있다.
const RELEASE_SETTLE = 7;
const untilReleaseOf = (id) => `__hk.events.some(e => e.type === 'special' && e.phase === 'release' && e.id === ${JSON.stringify(id)} && m.tick - e.tick >= ${RELEASE_SETTLE})`;
const MAX_WARN_LINES = 20;

const HELP = `쓰는 법: node tools/shot.mjs [--q '<주소의 ?뒤>']… [--preset <이름>] [--out .work/shots] [--name <파일 이름>]
                    [--size 1280x720] [--dpr 1] [--mobile] [--timeout 30000]
                    [--steps N] [--until '<식>'] [--max-ticks 1800] [--check-viewer] [--strict-warn]
                    [--no-assets] [--port 0] [--url <주소>] [--headed] [--keep] [--perf] [--context-loss]
프리셋: smoke pitches specials specials-all viewer labs ui mobile zero
--out 의 상대 경로는 herokick/ 기준이다. --keep 은 다 찍은 뒤 서버와 브라우저를 Ctrl-C 까지 띄워 둔다.`;

// ── 인자 ─────────────────────────────────────────────────────────────────────

class ArgError extends Error {}

function parseSize(s) {
  const m = /^(\d+)x(\d+)$/.exec(String(s));
  if (!m) throw new ArgError('--size 는 1280x720 꼴이어야 함: ' + s);
  return { width: Number(m[1]), height: Number(m[2]) };
}

function parseIntArg(name, v) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0) throw new ArgError(name + ' 는 0 이상 정수여야 함: ' + v);
  return n;
}

export function parseArgs(argv) {
  const o = {
    q: [], preset: null, out: '.work/shots', name: null, size: { width: 1280, height: 720 }, dpr: 1, mobile: false,
    timeout: 30000, steps: null, until: null, maxTicks: 1800, checkViewer: false, strictWarn: false, noAssets: false,
    port: 0, url: null, headed: false, keep: false, perf: false, contextLoss: false, help: false,
  };
  const need = (i, name) => {
    if (i + 1 >= argv.length) throw new ArgError(name + ' 에 값이 없음');
    return argv[i + 1];
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    switch (a) {
      case '--q': o.q.push(need(i, a).replace(/^\?/, '')); i++; break;
      case '--preset': o.preset = need(i, a); i++; break;
      case '--out': o.out = need(i, a); i++; break;
      case '--name': o.name = need(i, a); i++; break;
      case '--size': o.size = parseSize(need(i, a)); i++; break;
      case '--dpr': o.dpr = Number(need(i, a)); i++; if (!(o.dpr > 0)) throw new ArgError('--dpr 는 양수'); break;
      case '--mobile': o.mobile = true; break;
      case '--timeout': o.timeout = parseIntArg(a, need(i, a)); i++; break;
      case '--steps': o.steps = parseIntArg(a, need(i, a)); i++; break;
      case '--until': o.until = need(i, a); i++; break;
      case '--max-ticks': o.maxTicks = parseIntArg(a, need(i, a)); i++; break;
      case '--check-viewer': o.checkViewer = true; break;
      case '--strict-warn': o.strictWarn = true; break;
      case '--no-assets': o.noAssets = true; break;
      case '--port': o.port = parseIntArg(a, need(i, a)); i++; break;
      case '--url': o.url = need(i, a); i++; break;
      case '--headed': o.headed = true; break;
      case '--keep': o.keep = true; break;
      case '--perf': o.perf = true; break;
      case '--context-loss': o.contextLoss = true; break;
      case '-h': case '--help': o.help = true; break;
      default: throw new ArgError('모르는 인자: ' + a);
    }
  }
  if (!o.q.length && !o.preset) o.preset = 'smoke';
  if (o.name && o.q.length + (o.preset ? 2 : 0) > 1) throw new ArgError('--name 은 --q 한 장일 때만 쓸 수 있음');
  return o;
}

// ── 주소 · 파일 이름 ──────────────────────────────────────────────────────────

function queryPairs(q) {
  return q.split('&').filter(Boolean).map((kv) => {
    const i = kv.indexOf('=');
    return i < 0 ? [kv, ''] : [kv.slice(0, i), kv.slice(i + 1)];
  });
}

function hasParam(q, name) { return queryPairs(q).some(([k]) => k === name); }

function paramValue(q, name) {
  const pair = queryPairs(q).find(([k]) => k === name);
  return pair ? pair[1] : undefined;
}

function isOn(v) { return v !== undefined && !['0', 'false', 'off', 'no'].includes(String(v).toLowerCase()); }

/** 'a=1&b=x' → 'a-1_b-x' (120자에서 자름) */
export function fileNameFor(q) {
  const raw = queryPairs(q).map(([k, v]) => (v === '' ? k : k + '-' + safeDecode(v))).join('_') || 'index';
  return raw.replace(/[^\w.\-가-힣]+/g, '-').slice(0, 120);
}

function safeDecode(v) { try { return decodeURIComponent(v); } catch { return v; } }

/** 주소에 mute 가 없으면 mute=1, human 이 없으면 human=none (16.5 · 16.1절) */
export function finalQuery(q) {
  const parts = [q];
  if (!hasParam(q, 'mute')) parts.push('mute=1');
  if (!hasParam(q, 'human')) parts.push('human=none');
  return parts.filter(Boolean).join('&');
}

// ── 프리셋 ───────────────────────────────────────────────────────────────────

async function dataModule() {
  const data = await import('../src/data/index.js');
  await data.loadData();
  return data;
}

function specialsInRosterOrder(data) {
  const src = data.rosterSource();
  return src && src.roster && Array.isArray(src.roster.specials) ? src.roster.specials : [];
}

/** 원형마다 roster 순서의 첫 필살기 + 첫 궁극기 */
function firstPerArchetype(data) {
  const seen = new Set();
  const out = [];
  for (const sp of specialsInRosterOrder(data)) {
    const key = sp.kind === 'ultimate' ? 'ultimate' : sp.kind + ':' + sp.archetype;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(sp);
  }
  return out;
}

function contactClips() {
  try {
    const idx = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/clips/index.json'), 'utf8').replace(/^\uFEFF/, ''));
    const clips = Array.isArray(idx.clips) ? idx.clips : Object.values(idx.clips || {});
    return clips
      .map((c) => ({ name: c.n, t: (c.ev || []).find((e) => e[1] === 'contact') }))
      .filter((c) => c.name && c.t)
      .map((c) => ({ name: c.name, t: c.t[0] }));
  } catch {
    return [{ name: 'shot', t: 0.363 }];
  }
}

/** → Job[]. Job = { q, name?, until?, steps?, mobile?, size?, checkViewer? } */
export async function presetJobs(name) {
  switch (name) {
    case 'smoke': return SMOKE.map((q) => ({ q }));
    case 'pitches': {
      const data = await dataModule();
      return data.listPitches().map((p) => ({ q: `auto=match&human=none&pitch=${p.id}&seed=1&ffwd=20&hud=0` }));
    }
    case 'specials': {
      const data = await dataModule();
      return firstPerArchetype(data).flatMap((sp) => {
        const q = `auto=match&human=none&cutin=full&special=${sp.id}`;
        return [
          { q, name: fileNameFor(q) + '_cutin', until: untilCutinOf(sp.hero) },
          { q, name: fileNameFor(q) + '_release', until: untilReleaseOf(sp.id) },
        ];
      });
    }
    case 'specials-all': {
      const data = await dataModule();
      return specialsInRosterOrder(data).map((sp) => ({ q: `scene=fxlab&special=${sp.id}`, until: untilReleaseOf(sp.id) }));
    }
    case 'viewer':
      return contactClips().flatMap((c) => {
        const q = `scene=viewer&hero=yi_sunsin&clip=${c.name}&t=${c.t}`;
        return [{ q, checkViewer: true }, { q: q + '&ph=1', checkViewer: true }];
      });
    case 'labs': return LABS.map((lab) => ({ q: `scene=${lab}` }));
    case 'ui': {
      const { PARAM_SPEC } = await import('../src/core/params.js');
      return PARAM_SPEC.screen.values.map((s) => ({ q: `scene=uilab&screen=${s}` }));
    }
    case 'mobile':
      return [
        ...SMOKE.slice(1).map((q) => ({ q: q + '&touch=1', mobile: true })),
        { q: SMOKE[1] + '&touch=1', name: fileNameFor(SMOKE[1]) + '_portrait', mobile: true, size: { width: 375, height: 812 } },
      ];
    case 'zero': return SMOKE.slice(1).map((q) => ({ q, name: fileNameFor(q) + '_zero' }));
    default: throw new ArgError('모르는 프리셋: ' + name);
  }
}

// ── 판정 (순수 함수) ─────────────────────────────────────────────────────────

/**
 * 모은 것 → { reasons, warnings }. 16.5절의 실패 규칙 1–11.
 * c = { query, base, readyState, console, pageErrors, network, hk: { errors, warnings, stubs, scene, assetsMode, colors },
 *       viewer, untilResult, strictWarn, noAssets }   noAssets = 이 실행의 서버가 --no-assets 로 떴다
 */
export function judge(c) {
  const reasons = [];
  const warnings = [];
  const dev = isOn(paramValue(c.query, 'dev'));
  const origin = new URL(c.base).origin;
  const hk = c.hk || {};

  for (const m of c.console) {
    if (m.type !== 'error') continue;
    if (m.text.startsWith('Failed to load resource:')) continue;   // 4번이 본다
    reasons.push('1 콘솔 오류: ' + m.text.slice(0, 200));
  }
  for (const e of c.pageErrors) reasons.push('2 잡히지 않은 예외: ' + e.slice(0, 200));
  if (hk.errors && hk.errors.length) reasons.push(`3 __hk.errors ${hk.errors.length}개: ` + hk.errors.slice(0, 3).map((e) => `[${e.tag}] ${e.msg}`).join(' / ').slice(0, 300));

  // 응답이 온 요청이 뒤이어 requestfailed(net::ERR_ABORTED)로도 오면 같은 일이다 — 응답의 상태로 한 번만 판정한다
  const answered = new Set(c.network.filter((n) => n.status !== null).map((n) => n.url));
  for (const n of c.network) {
    if (n.status === null && answered.has(n.url)) continue;
    let u;
    try { u = new URL(n.url); } catch { continue; }
    if (u.protocol === 'data:' || u.protocol === 'blob:') continue;
    if (u.origin !== origin) { reasons.push('5 다른 출처로 나간 요청: ' + n.url); continue; }
    const bad = n.failure || (n.status !== null && n.status >= 400);
    if (!bad) continue;
    const what = `${n.status ?? n.failure} ${u.pathname}`;
    if (hk.assetsMode === 'unknown' && n.status === 404 && u.pathname.startsWith('/assets/')) { warnings.push('4 목록 없는 서버의 없는 에셋: ' + what); continue; }
    // 계약과 다름: 16.5절 4번에는 예외가 없지만, dev=1 은 "없는 렌더 모듈을 빈 구현으로 대신하는" 실행(12.8절)이라 그 모듈 파일의 404 가 반드시 난다.
    // 그래서 dev=1 일 때 src/ 아래 .js 의 404 는 7번과 같이 경고로 내린다.
    if (dev && n.status === 404 && /^\/src\/.+\.js$/.test(u.pathname)) { warnings.push('4 dev=1 의 빈 구현 자리: ' + what); continue; }
    // 계약과 다름: 13장은 "assets/ 가 통째로 비어 있어도(글꼴 포함)" 돈다고 하지만 글꼴은 css/fonts.css(asset 담당)의 @font-face 가
    // 목록을 보지 않고 받는다. 그래서 에셋 0개 실행(목록이 비었음)에서 assets/fonts/ 의 404 만 경고로 내린다 — 글자는 시스템 글꼴로 나온다.
    if ((hk.assetsMode === 'empty' || c.noAssets) && n.status === 404 && /^\/assets\/fonts\/[^/]+$/.test(u.pathname)) { warnings.push('4 에셋 0개 실행의 글꼴: ' + what); continue; }
    reasons.push('4 요청 실패: ' + what);
  }

  if (c.readyState !== 'ready') reasons.push('6 data-hk 가 ready 가 아님: ' + c.readyState);
  if (hk.stubs && hk.stubs.length) {
    if (dev) warnings.push('7 빈 구현: ' + hk.stubs.join(','));
    else reasons.push('7 dev=1 없이 빈 구현: ' + hk.stubs.join(','));
  }
  if (typeof hk.colors === 'number' && hk.colors < 8) {
    if (CANVAS_SCENES.includes(hk.scene)) reasons.push(`8 빈 화면 (색 ${hk.colors}가지)`);
    else warnings.push(`8 색이 적음 (${hk.colors}가지, 장면 ${hk.scene})`);
  }
  if (c.viewer && c.viewer.ok === false) reasons.push('9 viewer.check 실패');
  if (c.untilResult === -1) reasons.push('10 --until 이 maxTicks 안에 참이 되지 않음');
  if (c.strictWarn && hk.warnings && hk.warnings.length) reasons.push(`11 --strict-warn: 경고 ${hk.warnings.length}개`);
  return { reasons, warnings };
}

function fmtCount(n) {
  if (!Number.isFinite(n)) return '0';
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return Math.round(n / 1e3) + 'k';
  return String(n);
}

// ── 한 장 ────────────────────────────────────────────────────────────────────

function withTimeout(promise, ms, what) {
  let t;
  return Promise.race([
    promise.finally(() => clearTimeout(t)),
    new Promise((_, rej) => { t = setTimeout(() => rej(new Error(what + ' 시간 초과 (' + ms + 'ms)')), ms); }),
  ]);
}

async function hkSnapshot(page) {
  return page.evaluate(() => {
    const hk = window.__hk;
    if (!hk) return null;
    let info = null;
    let stats = null;
    try { info = hk.info(); } catch { info = null; }
    try { stats = hk.shot.stats(); } catch { stats = null; }
    return {
      scene: hk.scene, stubs: hk.stubs.slice(), errors: hk.errors.slice(), warnings: hk.warnings.slice(),
      timings: { ...hk.timings }, info, colors: stats ? stats.colors : null, mean: stats ? stats.mean : null,
    };
  }).catch(() => null);
}

async function takeScreenshot(page, file, hideHud) {
  await page.evaluate((h) => window.__hk.shot.prepare({ hideHud: h }), hideHud);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  await page.screenshot({ path: file });
  await page.evaluate(() => window.__hk.shot.done());
}

async function measurePerf(page) {
  return page.evaluate(async () => {
    const hk = window.__hk;
    try { hk.resume(); } catch { /* 경기 장면이 아님 */ }
    hk.perf.start();
    await new Promise((r) => { let n = 0; const f = () => { n += 1; if (n >= 300) r(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
    return hk.perf.stop();
  });
}

async function shootOne(browser, base, job, opts, chromiumVersion) {
  const t0 = Date.now();
  const query = finalQuery(job.q);
  const mobile = job.mobile || opts.mobile;
  const size = job.size || (mobile ? MOBILE_SIZE : opts.size);
  const context = await browser.newContext({
    viewport: size,
    deviceScaleFactor: mobile ? 3 : opts.dpr,
    isMobile: !!mobile,
    hasTouch: !!mobile,
    locale: 'ko-KR',
    bypassCSP: false,
  });
  const page = await context.newPage();
  const consoleMsgs = [];
  const pageErrors = [];
  const network = [];
  page.on('console', (m) => consoleMsgs.push({ type: m.type(), text: m.text() }));
  page.on('pageerror', (e) => pageErrors.push(String(e && e.message ? e.message : e)));
  page.on('requestfailed', (r) => network.push({ url: r.url(), status: null, failure: (r.failure() && r.failure().errorText) || 'failed' }));
  page.on('response', (r) => network.push({ url: r.url(), status: r.status(), failure: null }));

  const file = path.join(opts.outDir, job.fileName + '.png');
  const shot = { name: job.fileName + '.png', query, file, ok: false, ms: 0, reasons: [], warnings: [], errors: [], console: consoleMsgs, network: [], info: null, timings: null, viewer: null, perf: null };
  let readyState = 'loading';
  let untilResult = null;
  const extra = [];
  try {
    await page.goto(base + 'index.html?' + query, { waitUntil: 'load', timeout: opts.timeout });
    await page.waitForFunction(() => document.documentElement.dataset.hk !== 'loading', null, { timeout: opts.timeout }).catch(() => {});
    readyState = await page.evaluate(() => document.documentElement.dataset.hk);
    if (readyState === 'ready') {
      await withTimeout(page.evaluate(() => window.__hk.ready), opts.timeout, '__hk.ready');
      const steps = job.steps ?? opts.steps;
      const until = job.until ?? opts.until;
      if (steps) await page.evaluate((n) => window.__hk.step(n), steps);
      if (until) untilResult = await page.evaluate('__hk.stepUntil((m, ev) => (' + until + '), ' + opts.maxTicks + ')');
      await takeScreenshot(page, file, !isOn(paramValue(query, 'hud') ?? '1'));
      if (job.checkViewer || opts.checkViewer) shot.viewer = await page.evaluate(() => window.__hk.viewer.check());
      if (opts.contextLoss) {
        await page.evaluate(() => window.__hk.loseContext(500));
        await page.waitForTimeout(1500);
        await page.evaluate(() => window.__hk.step(30)).catch(() => {});
        await takeScreenshot(page, path.join(opts.outDir, job.fileName + '_restored.png'), !isOn(paramValue(query, 'hud') ?? '1'));
      }
      if (opts.perf) shot.perf = await measurePerf(page);
    }
  } catch (err) {
    extra.push('찍는 중 예외: ' + String(err && err.message ? err.message : err).split('\n')[0]);
  }
  const snap = await hkSnapshot(page);
  if (snap) {
    shot.errors = snap.errors;
    shot.warnings = snap.warnings;
    shot.info = snap.info;
    shot.timings = snap.timings;
  }
  const verdict = judge({
    query, base, readyState, console: consoleMsgs, pageErrors, network,
    hk: snap ? { errors: snap.errors, warnings: snap.warnings, stubs: snap.stubs, scene: snap.scene, assetsMode: snap.info && snap.info.assets ? snap.info.assets.mode : null, colors: snap.colors } : {},
    viewer: shot.viewer, untilResult, strictWarn: opts.strictWarn, noAssets: !!opts.noAssetsRun,
  });
  shot.reasons = [...extra, ...verdict.reasons];
  shot.network = network.filter((n) => n.failure || (n.status !== null && n.status >= 400) || !n.url.startsWith(new URL(base).origin));
  shot.warningLines = verdict.warnings;
  shot.ok = shot.reasons.length === 0;
  shot.ms = Date.now() - t0;
  shot.chromium = chromiumVersion;
  if (!opts.keep) await context.close();
  return shot;
}

function shotLine(s) {
  const r = (s.info && s.info.renderer) || {};
  const head = `${s.ok ? 'PASS' : 'FAIL'}  ${s.name}  ${(s.ms / 1000).toFixed(1)}s`;
  if (!s.ok) return head + '  ' + s.reasons.join(' | ');
  return `${head}  dc=${r.drawCalls ?? 0} tri=${fmtCount(r.triangles ?? 0)} warn=${s.warnings.length}`;
}

function uniqueNames(jobs, forced) {
  const used = new Map();
  for (const job of jobs) {
    const baseName = forced || job.name || fileNameFor(job.q);
    const n = (used.get(baseName) || 0) + 1;
    used.set(baseName, n);
    job.fileName = n === 1 ? baseName : baseName + '-' + n;
  }
  return jobs;
}

// ── 실행 ─────────────────────────────────────────────────────────────────────

async function main() {
  let opts;
  try { opts = parseArgs(process.argv.slice(2)); } catch (err) {
    process.stderr.write(String(err.message) + '\n' + HELP + '\n');
    return 2;
  }
  if (opts.help) { process.stdout.write(HELP + '\n'); return 0; }

  let playwright;
  try { playwright = createRequire(import.meta.url)('playwright'); } catch {
    process.stderr.write('shot: playwright 를 찾을 수 없음\n');
    return 2;
  }

  let jobs;
  try {
    jobs = opts.q.map((q) => ({ q }));
    if (opts.preset) jobs = jobs.concat(await presetJobs(opts.preset));
  } catch (err) {
    process.stderr.write('shot: ' + err.message + '\n');
    return 2;
  }
  uniqueNames(jobs, opts.name);
  const noAssets = opts.noAssets || opts.preset === 'zero';
  opts.noAssetsRun = noAssets && !opts.url;

  opts.outDir = path.resolve(ROOT, opts.out);
  fs.mkdirSync(opts.outDir, { recursive: true });

  let server = null;
  let base = opts.url;
  try {
    if (!base) {
      const { startServer } = await import('./serve.mjs');
      server = await startServer({ port: opts.port, assets: !noAssets, quiet: true });
      base = server.url;
    }
    if (!base.endsWith('/')) base += '/';
  } catch (err) {
    process.stderr.write('shot: 서버를 띄우지 못함: ' + err.message + '\n');
    return 2;
  }

  let browser;
  try {
    browser = await playwright.chromium.launch({ headless: !opts.headed, args: LAUNCH_ARGS });
  } catch (err) {
    process.stderr.write('shot: 브라우저를 띄우지 못함: ' + err.message + '\n');
    if (server) await server.close();
    return 2;
  }
  const chromium = browser.version();
  const report = { v: 1, started: new Date().toISOString(), base, chromium, shots: [] };

  for (const job of jobs) {
    const s = await shootOne(browser, base, job, opts, chromium);
    const { warningLines, chromium: _c, ...stored } = s;
    report.shots.push(stored);
    process.stdout.write(shotLine(s) + '\n');
    const lines = [...warningLines, ...s.warnings.map((w) => `[${w.tag}] ${w.msg}${w.count > 1 ? ' x' + w.count : ''}`)];
    for (const w of lines.slice(0, MAX_WARN_LINES)) process.stdout.write('      warn ' + w.slice(0, 220) + '\n');
    if (lines.length > MAX_WARN_LINES) process.stdout.write(`      warn … ${lines.length - MAX_WARN_LINES}줄 더 (report.json)\n`);
  }

  fs.writeFileSync(path.join(opts.outDir, 'report.json'), JSON.stringify(report, null, 2));
  const pass = report.shots.filter((s) => s.ok).length;
  const fail = report.shots.length - pass;
  process.stdout.write(`shots ${report.shots.length} · pass ${pass} · fail ${fail}\n`);

  if (opts.keep) {
    process.stdout.write('shot: --keep — ' + base + ' 를 띄워 둔다 (Ctrl-C 로 끝)\n');
    await new Promise((r) => process.once('SIGINT', r));
  }
  await browser.close();
  if (server) await server.close();
  return fail ? 1 : 0;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().then((code) => { process.exitCode = code; }, (err) => {
    process.stderr.write('shot: ' + (err && err.stack ? err.stack : String(err)) + '\n');
    process.exitCode = 2;
  });
}
