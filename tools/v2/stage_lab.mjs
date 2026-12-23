// STAGE lane: one page that stays open while films and talks are tried (a load costs 20 s, a picture 0.3 s). A small server on 127.0.0.1: the body of a POST is the inside of an
// async function of (L) and runs HERE, not in the page. Answer = what it returns, as JSON.
//   node tools/v2/stage_lab.mjs --saves <dir of saves> --out <dir> [--port 8191] &     curl -s --data-binary @try.js localhost:8191
//   L.load('after', 'ev4_case_past', { dev, res, piece })  L.idle(max)  L.P(name, ...args) = the page's helpers of stage_check.mjs  L.js(text)  L.shot(name)
//   L.film(name, [seconds of the film, …], tag)  = the film of films.js by itself, a picture at each second   L.pages(tag, max) = every page of the talk that is up
//   L.films() = read src/v2/game/films2.js again (the page keeps running)
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import http from 'node:http';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => { if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]); return a; }, []));
const DIR = String(args.saves), OUT = String(args.out), src = fs.readFileSync(new URL('./stage_check.mjs', import.meta.url), 'utf8');
const install = (0, eval)('(' + src.slice(src.indexOf('function install(cfg)'), src.indexOf('\nconst S = {')) + ')');
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const port = 9700 + Math.floor(Math.random() * 280), srv = await start(port);
const files = () => fs.readdirSync(DIR).filter((f) => /^\d+_.*\.json$/.test(f)).sort(), idOf = (f) => f.replace(/^\d+_/, '').replace(/\.json$/, '');
const L = { page: null, errs: [], dev: 'fold_open' };
L.save = (how, id) => { const F = files(), i = how === 'after' ? F.findLastIndex((f) => idOf(f) === id) : F.findIndex((f) => idOf(f) === id) - 1, o = JSON.parse(fs.readFileSync(DIR + '/' + F[i], 'utf8')); return o.save ?? o; };
L.load = async (how, id, o = {}) => {
  if (L.ctx) await L.ctx.close(); L.errs.length = 0; L.dev = o.dev ?? 'fold_open'; const s = typeof how === 'object' ? how : L.save(how, id);
  L.ctx = await browser.newContext({ ...contextOptions(L.dev) }); const page = (L.page = await L.ctx.newPage());
  page.on('pageerror', (e) => L.errs.push(String(e).slice(0, 300))); page.on('console', (m) => { if (m.type() === 'error' || /film .* could not/.test(m.text())) L.errs.push(m.text().slice(0, 300)); });
  await page.addInitScript((t) => { try { if (sessionStorage.getItem('__s')) return; sessionStorage.setItem('__s', '1'); localStorage.setItem('bn.v2.save', t); } catch { /* */ } }, JSON.stringify(s));
  await page.goto(`http://localhost:${port}/index.html?scene=v2g&v2auto=0&v2res=${o.res ?? 0.5}&piece=${o.piece ?? 2}`);
  await page.waitForFunction(() => window.__v2?.id === 'g' && (window.__v2.ready || window.__v2.error), null, { timeout: 120000 }); await page.waitForFunction(() => window.__v2?.stats?.hud === 'ui', null, { timeout: 30000 }).catch(() => {});
  await page.evaluate(install, { strip: 0, fast: 0, pace: 1, skip: 0 }); if (!o.raw) await L.idle(40); return L.where();
};
L.P = (n, ...a) => L.page.evaluate(([n, a]) => window.__st[n](...a), [n, a]);
L.js = (t) => L.page.evaluate(t);
L.where = () => L.page.evaluate(() => { const sc = window.__v2.scene, h = sc.sim?.hero, H = sc.host; return { area: window.__v2.area, x: Math.round(h?.x), z: Math.round(h?.z), obj: H.objective, busy: !!H.st.busy, modal: sc.hud.modal ?? null, mode: H.dir.mode }; });
L.idle = async (max = 30) => { for (let i = 0; i < max; i++) { const r = await L.P('run', 60); if (r.s === 'load') await L.page.waitForTimeout(200); if (r.s === 'idle') return true; } return false; };
L.shot = async (name) => { await L.P('draw'); await L.page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 86 }); return name; };
L.films = () => L.page.evaluate(async () => { const m = await import('/src/v2/game/films2.js?t=' + Date.now()), f = await import('/src/v2/game/films.js'); Object.assign(f.FILMS, m.FILMS2); return Object.keys(m.FILMS2).length; });
L.film = async (name, at, tag = name) => {
  const n = await L.page.evaluate((name) => { const D = window.__v2.scene.host.dir; return import('/src/v2/game/films.js').then((f) => D.play(name, f.FILMS[name])); }, name); let t = 0;
  for (const q of at) { await L.P('tick', Math.max(1, Math.round((q - t) * 60))); t = q; await L.shot(`${tag}_${String(Math.round(q * 10)).padStart(3, '0')}`); }
  await L.page.evaluate(() => { const D = window.__v2.scene.host.dir; D.drop2(); window.__v2.scene.cam.snap = true; window.__st.tick(2); }); return { n, errs: L.errs.slice() };
};
L.pages = async (tag, max = 20) => { const out = []; let n = 0, still = 0; for (let i = 0; i < 400 && n < max; i++) { const r = await L.P('run', 90); if (r.s === 'load') { await L.page.waitForTimeout(150); continue; } if (r.s === 'page') { n++; const m = r.m ?? {}; await L.page.screenshot({ path: `${OUT}/${tag}_${String(n).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 86 }); out.push([n, m.kind, m.who, m.pct, m.head, m.seen, m.lum, m.inside === false ? 'OUT' : '', m.under ? 'BOX' : '', (m.text ?? '').slice(0, 22)].join(' ')); } if (r.s === 'idle' && ++still > 1) break; } return out; };
// everything that follows, to the end: a picture of every page, and every `every` seconds of a film. -> the pages' numbers
L.all = async (tag, o = {}) => {
  const out = [], every = o.every ?? 0.7; let k = 0, pg = 0, ft = 0, still = 0;
  for (let i = 0; i < 9000; i++) {
    const f = await L.page.evaluate(() => window.__v2.scene?.host?.dir.film?.name ?? ''); const r = await L.P('run', f ? 6 : 24); if (r.s === 'load') { await L.page.waitForTimeout(120); continue; }
    if (f) { ft += 0.1; if (ft >= every) { ft = 0; await L.shot(`${tag}_${String(++k).padStart(2, '0')}_${f.replace(/\W/g, '')}`); } } else ft = every - 0.3;
    if (r.s === 'page') { await L.shot(`${tag}_${String(++k).padStart(2, '0')}_p${++pg}`); const m = r.m; out.push(m ? `${pg} ${m.who} ${m.kind} ${m.pct ?? '-'} head ${m.head ?? '-'} seen ${m.seen ?? '-'} lum ${m.lum ?? '-'} | ${m.cast.map((c) => c.id + ' ' + c.pct + (c.head ? '' : ' HEAD OUT') + (c.low ? ' UNDER BOX' : '') + (c.hands ? '' : ' hands out')).join(', ')} | ${m.text.slice(0, 22)}` : `${pg}`); if (pg >= (o.max ?? 99)) break; }
    if (r.s === 'idle' && ++still > (o.still ?? 1)) break; if (r.s === 'page') still = 0;
  }
  return { out, errs: L.errs.slice(), where: await L.where() };
};
http.createServer((q, r) => { let b = ''; q.on('data', (d) => (b += d)); q.on('end', async () => { let o; try { o = await new (Object.getPrototypeOf(async () => {}).constructor)('L', b)(L); } catch (e) { o = 'STOP ' + String(e.stack ?? e).slice(0, 700); } r.end(JSON.stringify(o ?? null, null, 0) + (L.errs.length ? '\nERRS ' + JSON.stringify(L.errs.slice(0, 5)) : '') + '\n'); }); }).listen(Number(args.port ?? 8191), '127.0.0.1');
console.log('lab up, pid ' + process.pid);
