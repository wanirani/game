// CAST-A (piece 2): the people and the dead of the convent in the running game, cut out of the Fold's picture, frames side by side. One browser, one page.
//   node tools/v2/cast2_game.mjs --area rosehill_now --hero 500,560 --put "ghost_nun:560:600;mirror_maid:440:600" [--who agnes,sister_watch] [--frames 0,12,24] [--at 500,580 --w 420 --h 260] [--zoom 2] [--walk "agnes:700:1900"] [--js "code before the first frame"] [--out f.jpg]
//   --put kind:x:z = enemies set down awake (they do what the rules say; --still: they stand) · --who = these people are shown (story off) · --at = the point in the middle of the cut (default: the hero) · --alpha 1 = ghosts always seen
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : '1') : d; };
const area = opt('area', 'rosehill_now'), out = opt('out', '/tmp/claude-0/v3d/p2/cast_a/game.jpg'), port = 8200 + Math.floor(Math.random() * 700), srv = await start(port); let code = 0;
const br = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
try {
  const pg = await (await br.newContext(contextOptions(opt('device', 'fold_open')))).newPage(); pg.on('pageerror', (e) => { console.log('[pageerror]', e.message, (e.stack ?? '').split('\n').slice(1, 3).join(' | ')); code = 1; }); pg.on('console', (m) => { if (m.type() === 'warning' && /v2g|model/.test(m.text())) console.log('[warn]', m.text().slice(0, 200)); });
  await pg.goto(`http://localhost:${port}/index.html?scene=v2g&piece=2&area=${area}&v2auto=0&v2tier=mid&v2story=0${opt('q', '')}`); await pg.waitForFunction(() => window.__v2 && (window.__v2.ready || window.__v2.error), null, { timeout: 100000 });
  const [hx, hz, dx = 0, dz = 1] = opt('hero', '500,560').split(',').map(Number), put = opt('put', '').split(';').filter(Boolean).map((s) => { const [k, x, z, a] = s.split(':'); return { kind: k, x: +x, z: +z, atk: a }; });
  const js = opt('js', ''), folk = opt('folk', '').split(';').filter(Boolean).map((s) => { const [m, x, z, id, fx, fz, pose] = s.split(':'); return { id: id || m + '_x', model: m, x: +x, z: +z, face: [+(fx ?? 0), +(fz ?? -1)], pose: pose || 'idle' }; });
  // --folk "model:x:z:id:faceX:faceZ:pose;..." = people who are not in the area's rows · --old = the bride wears her true face
  if (folk.length || opt('old', '')) await pg.evaluate(async ([folk, old]) => {
    const sc = window.__v2.scene; if (old) { const K = (await import('/src/v2/play/enemies.js')).KINDS; K.elsebeth = { ...K.elsebeth, model: 'elsebeth_old' }; } if (!folk.length) return;
    const { sisterTint } = await import('/src/v2/char3d/standins.js'); await sc.cast.load(folk.map((f) => ({ model: f.model })), [], { texCap: 512 }); const g = (W, x, z) => { let y = 0; for (const b of W.boxes) if (b.walk && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y1 < 1500) y = Math.max(y, b.y1); return y; };
    const P = sc.people, L = P.list.slice(), S = P.spots.slice(); P.list.length = 0; P.build(sc, { W: sc.W, actors: folk, interact: [] }, g); for (const p of P.list) { const t = sisterTint(p.id); if (t) p.a3.tintK = t; } P.list.push(...L); P.spots.push(...S);
  }, [folk, !!opt('old', '')]);
  await pg.evaluate(async ([hx, hz, dx, dz, put, who, still, js, walk, alpha]) => {
    const sc = window.__v2.scene, g = window.__game, sim = sc.sim, h = sim.hero; g._pageHidden = true; let y = 0; for (const b of sc.W.boxes) if (b.walk && hx > b.x0 && hx < b.x1 && hz > b.z0 && hz < b.z1 && b.y1 < 1500) y = Math.max(y, b.y1);
    h.x = h._px = hx; h.z = h._pz = hz; h.y = h._py = sc.visY = sc.visYP = y; h.dirX = dx; h.dirZ = dz; sc.heroA.dx = dx; sc.heroA.dz = dz; sc.cam.snap = true;
    for (const e of sim.enemies) { e.active = false; e.hid = true; e.x += 9000; } const mine = []; for (const p of put) { const e = sim.addEnemy({ kind: p.kind, x: p.x, z: p.z, active: true }); if (e) { e.active = true; e.hid = false; e._want = p.atk; mine.push(e); } } window.__mine = mine;
    for (const id of who) { const p = sc.people.byId(id); if (p) { p.def = { ...p.def, when: null }; } }
    const F = (window.__T = (n) => { for (let i = 0; i < n; i++) { h.hp = h.hpMax; for (const e of mine) { e.hp = Math.max(e.hp, e.def.hp * 0.5); if (alpha) e.alpha = 1; if (still) { e.cd = 9; if (e.state === 'attack' && !e._want) e.state = 'chase'; e.dirX = 0; e.dirZ = -1; } } if (walk) for (const w of walk) { const p = sc.people.byId(w.id); if (p) { p.def = { ...p.def, when: null }; p.put = true; const dx = w.x - p.x, dz = w.z - p.z, l = Math.hypot(dx, dz); if (l > 3) { p.clip = 'walk'; p.x += dx / l * 130 / 60; p.z += dz / l * 130 / 60; p.face = { x: w.x, z: w.z }; } else p.clip = 'idle'; } } g.tick(1 / 60); if (i % 10 === 0) g.render(); } });
    for (let k = 0; k < 60 && mine.some((e) => !e._a3); k++) { F(1); await new Promise((r) => setTimeout(r, 120)); }
    if (js) { (0, eval)(js); await new Promise((r) => setTimeout(r, 300)); F(2); await new Promise((r) => setTimeout(r, 2500)); } F(+(window.__pre ?? 20));
  }, [hx, hz, dx, dz, put, opt('who', '').split(',').filter(Boolean), !!opt('still', ''), js, opt('walk', '') ? opt('walk', '').split(';').map((s) => { const [id, x, z] = s.split(':'); return { id, x: +x, z: +z }; }) : null, opt('alpha', '')]);
  if (opt('nocalm', '')) await pg.evaluate(async () => { (await import('/src/v2/game/cast.js')).CALM.on = false; });
  const at = opt('at', '') ? opt('at', '').split(',').map(Number) : null, w = +opt('w', 420), H = +opt('h', 260), frames = opt('frames', '0').split(',').map(Number), shots = []; let t = 0;
  for (const k of frames) {
    const c = await pg.evaluate(([n, at]) => { window.__T(n); const sc = window.__v2.scene, g = window.__game, h = sc.sim.hero; g.alpha = 1; g.render(); const q = at ? { x: at[0], y: at[2] ?? h.y, z: at[1] } : h, m = sc.vp, y = q.y + 52, w = m[3] * q.x + m[7] * y + m[11] * q.z + m[15]; return [(m[0] * q.x + m[4] * y + m[8] * q.z + m[12]) / w * 0.5 + 0.5, 0.5 - (m[1] * q.x + m[5] * y + m[9] * q.z + m[13]) / w * 0.5, window.__mine.map((e) => [e.kind, e.state, e.atk?.id ?? '', e.phase ?? '', +(e.stateT ?? 0).toFixed(2), +(e.alpha ?? 1).toFixed(2), e._a3?.anim.cur?.name, Math.round(e.x), Math.round(e.y), Math.round(e.z)].join(' '))]; }, [k - t, at]); t = k;
    const vs = pg.viewportSize(), clip = { x: Math.max(0, Math.min(vs.width - w, c[0] * vs.width - w / 2)), y: Math.max(0, Math.min(vs.height - H, c[1] * vs.height - H / 2)), width: Math.min(w, vs.width), height: Math.min(H, vs.height) }; shots.push((await pg.screenshot({ clip })).toString('base64')); console.log(k, c[2].join(' · '), opt('ask', '') ? JSON.stringify(await pg.evaluate((q) => (0, eval)(q), opt('ask', ''))) : '');
  }
  const cols = +opt('cols', Math.min(4, shots.length)), Z = +opt('zoom', 1);
  const url = await pg.evaluate(async ([S, cols, Z]) => { const im = await Promise.all(S.map((b) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + b; }))), c = document.createElement('canvas'), w = Math.round(im[0].width * Z), h = Math.round(im[0].height * Z); c.width = w * cols; c.height = h * Math.ceil(im.length / cols); const g = c.getContext('2d'); im.forEach((i, k) => g.drawImage(i, (k % cols) * w, Math.floor(k / cols) * h, w, h)); return c.toDataURL('image/jpeg', 0.9); }, [shots, cols, Z]);
  fs.mkdirSync(out.replace(/[^/]*$/, ''), { recursive: true }); fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); console.log('wrote', out);
} catch (e) { console.log('[tool]', e.message); code = 1; }
await br.close(); srv.close?.(); process.exit(code);
