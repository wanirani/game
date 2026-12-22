// BODY: strips of how the people stand and move (real renderer and drive functions, flat floor with a grid that stands still: a sliding foot shows against it).
//   node tools/v2/body3d_shot.mjs --out f.jpg [--old <older tree>] --rows "hero:runX:60-92/2:game;hero:stop:70-100/3:side;villager_f:walk:20-90/8:side" [--cw 200 --ch 260]
//   a row = who:scene:from-to/step:camera ( game · side · front · back · q ); with --old every row is drawn twice: the older tree above, this tree below. --frames <dir>: one picture per tick (for a gif)
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const old = opt('old', ''), out = opt('out', '/tmp/claude-0/v3d/body/strip.jpg'), cw = +opt('cw', 200), ch = +opt('ch', 260), MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png' };
const srv = http.createServer((q, s) => { let u = decodeURIComponent(q.url.split('?')[0]), f; if (old && u.startsWith('/old/')) f = path.join(old, u.slice(5)); else f = path.join(root, u); if (/keystore/i.test(f)) { s.writeHead(403); s.end(); return; } fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(d); }); });
await new Promise((r) => srv.listen(0, r)); const port = srv.address().port;
const br = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let code = 0; try {
  const pg = await br.newPage(); pg.on('pageerror', (e) => { console.log('[pageerror]', e.message); code = 1; }); pg.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/ReadPixels/.test(m.text()))) console.log('[' + m.type() + ']', m.text()); });
  await pg.goto(`http://localhost:${port}/tools/v2/body3d_view.html`); await pg.waitForFunction(() => window.__b?.ready, null, { timeout: 30000 });
  const rows = []; for (const r of opt('rows', 'hero:runX:60-92/2:game').split(';')) { const [who, scene, t, cam, fix, ppu] = r.split(':'), m = t.match(/(\d+)-(\d+)\/(\d+)/), ticks = []; if (m) for (let i = +m[1]; i <= +m[2]; i += +m[3]) ticks.push(i); else ticks.push(...t.split(',').map(Number)); const o = { who, scene, ticks, cam: cam || 'game', fix: fix ? +fix : undefined, ppu: ppu ? +ppu : undefined }; if (old) rows.push({ ...o, root: '/old', label: 'OLD ' + scene }); rows.push({ ...o, root: '', label: 'NEW ' + who + ' ' + scene }); }
  if (opt('frames', '')) {   // --frames <dir>: the rows' ticks in sheets of 12 columns (a gif is cut from them: body3d_owner.py)
    const dir = opt('frames'), n = Math.max(...rows.map((r) => r.ticks.length)); fs.mkdirSync(dir, { recursive: true });
    for (let i = 0; i < n; i += 12) { const u = await pg.evaluate(([rows, o]) => window.__b.sheet(rows, o), [rows.map((r) => ({ ...r, ticks: r.ticks.slice(i, i + 12) })), { cw, ch, ty: +opt('ty', 50), bare: true, type: 'image/png' }]); fs.writeFileSync(path.join(dir, `s${String(i).padStart(4, '0')}.png`), Buffer.from(u.split(',')[1], 'base64')); }
    console.log('wrote', dir, n); await br.close(); srv.close(); process.exit(code);
  }
  const url = await pg.evaluate(([rows, o]) => window.__b.sheet(rows, o), [rows, { cw, ch, ty: +opt('ty', 50), type: /png$/.test(out) ? 'image/png' : 'image/jpeg' }]);
  fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); console.log('wrote', out);
} catch (e) { console.log('[exception]', e.message); code = 1; } await br.close(); srv.close(); process.exit(code);
