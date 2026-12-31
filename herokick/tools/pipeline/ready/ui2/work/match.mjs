// match.mjs <root> <tag> <query> <tick,tick…> [goal ticks] : HUD 를 숨긴 경기 그림 (견본의 배경)
import { createRequire } from 'node:module'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const [root, tag, qs, ticks, goals=''] = process.argv.slice(2);
const { chromium } = createRequire('/home/user/game/herokick/tools/shot.mjs')('playwright');
const { startServer } = await import(pathToFileURL(path.resolve(root, 'tools/serve.mjs')).href);
const srv = await startServer({ port: 0, root: path.resolve(root), quiet: true });
const br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await br.newPage({ bypassCSP: true, viewport: { width: 1000, height: 609 }, deviceScaleFactor: 2 });
page.on('pageerror', (e) => console.log('PAGEERR', String(e).slice(0, 300)));
await page.goto(`http://127.0.0.1:${srv.port}/index.html?auto=match&quality=mid&mute=1&${qs}`, { timeout: 120000 });
await page.waitForFunction(() => document.documentElement.dataset.hk !== 'loading' && window.__hk && window.__hk.match, null, { timeout: 240000 });
await page.evaluate(() => window.__hk.ready); await page.evaluate(() => window.__hk.step(1));
await page.addStyleTag({ content: '.hud-root,.nt-root,[class^="nt-"],[class^="tp-"],[class^="hh-"]{display:none!important}' });
const out = '/tmp/claude-0/s/784790624879/scratchpad/look/final/work/raw/m_' + tag + '_';
for (const t of ticks.split(',').map(Number)) {
  const at = await page.evaluate((t) => { const hk = window.__hk; let g = 0; while (hk.match && hk.match.tick < t && g++ < 600) hk.stepUntil(() => false, Math.min(10, t - hk.match.tick)); return [hk.match.tick, hk.match.phase]; }, t);
  console.log(t, JSON.stringify(at)); await page.screenshot({ path: out + t + '.png', timeout: 200000 });
}
if (goals) { await page.evaluate(() => window.__hk.scenario({ type: 'goal', team: 0 })); let at = 0; for (const n of goals.split(',').map(Number)) { await page.evaluate((k) => window.__hk.stepUntil(() => false, k), n - at); at = n; await page.screenshot({ path: out + 'goal' + n + '.png' }); } }
await br.close(); await srv.close(); process.exit(0);
