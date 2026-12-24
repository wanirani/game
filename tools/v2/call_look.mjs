// v2 lane CALL (piece 4): the call and the wheel in the real page, by a real thumb (CDP touches on the pad). Pictures into --out.
//   TMPDIR=/dev/shm node tools/v2/call_look.mjs [--plan strip|wheel|check] [--device fold_open|phone2] [--area eshville_now] [--callers sera,bran] [--out /tmp/claude-0/v4/call] [--at x,z] [--left] [--q extra]
//     strip   Bran is called before a foe: one picture every 0.04 s round the landing, then slower: the stand, a blow, his going (cut out round him)
//     wheel   held: the open wheel, the thumb (drawn in) in the middle, up, to the side, back in the middle; and the button before and after
//     alloc   bytes of garbage a frame (tick + draw) while nothing is called, while he stands, while the wheel is open; with --callers sera the old game to compare with
//     check   press lengths and slides by the thumb: who came, what the cell did. Exit 1 when one is wrong
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => { if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]); return a; }, []));
const DEV = String(args.device || 'fold_open'), OUT = String(args.out || '/tmp/claude-0/v4/call'), PLAN = String(args.plan || 'wheel'); fs.mkdirSync(OUT, { recursive: true });
const port = 8200 + Math.floor(Math.random() * 700), srv = await start(port);
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
let bad = 0; const errs = [];
try {
  const o = contextOptions(DEV), ctx = await browser.newContext({ ...o, deviceScaleFactor: Number(args.dpr || 1.5) }), page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text().slice(0, 300)); }); page.on('pageerror', (e) => errs.push('[pageerror] ' + e.message + (e.stack ?? '').split('\n').slice(0, 4).join('|')));
  await page.goto(`http://localhost:${port}/index.html?scene=v2g&area=${args.area || "eshville_now"}&v2auto=0&v2story=${args.story ? 1 : 0}&piece=4&callers=${args.callers || 'sera,bran'}${args.q ? '&' + args.q : ''}`);
  await page.waitForFunction(() => window.__v2 && (window.__v2.ready || window.__v2.error), null, { timeout: 90000 });
  await page.evaluate((left) => {
    const v = window.__v2, sc = v.scene, g = window.__game; g._pageHidden = true; const F = (window.__F = { sc, calm: true });
    F.tick = (n = 1) => { for (let i = 0; i < n; i++) { const h = sc.sim.hero; if (F.god !== false && h.hp < 60) h.hp = h.hpMax; if (F.calm) for (const e of sc.sim.enemies) { if (e.state === 'attack' || e.state === 'cast') continue; e.cd = 9; } g.tick(1 / 60); } };
    F.draw = () => { g.render(); };
    F.pad = () => sc.hud.pad?.metrics?.() ?? sc.hud.metrics?.().pad ?? null;
    if (left) { (g.settings ??= {}).touchLeftHanded = true; window.dispatchEvent(new Event('resize')); }
  }, !!args.left);
  const T = (n) => page.evaluate((k) => { window.__F.tick(k); }, n), draw = () => page.evaluate(() => window.__F.draw());
  await T(20); for (let i = 0; i < 80; i++) { const ok = await page.evaluate(() => { const F = window.__F; F.tick(1); return F.sc.ally.info().body !== null; }); if (ok || !String(args.callers || 'bran').includes('bran')) break; await page.waitForTimeout(150); }
  const st = () => page.evaluate(() => { const { sc } = window.__F, S = sc.sim, h = S.hero, A = S.ally; return { reso: +h.reso.toFixed(2), act: h.act, who: S.callWho, wheel: S.wheel ? { on: S.wheel.on, pick: S.wheel.pick, t: +S.wheel.t.toFixed(2) } : null, ally: A ? { on: A.on, st: A.state, t: +A.t.toFixed(2), x: Math.round(A.x), z: Math.round(A.z) } : null, h: [Math.round(h.x), Math.round(h.z)], show: sc.ally.info(), lights: S.lights.length, rest: S.chooser ? [...S.chooser.rest].slice(0, 2).map((v) => +v.toFixed(2)) : null, cd: +h.callCd.toFixed(2) }; });
  const button = () => page.evaluate(() => { const m = window.__F.pad(); const b = (m.buttons ?? []).find((q) => q.id === 'skill'); return { x: b.cx, y: b.cy, wheel: m.wheel, call: m.call, b }; });
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const thumb = (x, y) => page.evaluate(([x, y]) => { let d = document.getElementById('__th'); if (!d) { d = document.createElement('div'); d.id = '__th'; document.body.appendChild(d); } d.style.cssText = x === null ? 'display:none' : `position:fixed;z-index:99;pointer-events:none;left:${x - 24}px;top:${y - 30}px;width:48px;height:150px;border-radius:24px 24px 30px 30px;background:rgba(235,180,150,.42);border:1.5px solid rgba(255,225,205,.75);transform-origin:24px 30px;transform:rotate(-32deg)`; }, [x, y]);
  const shot = async (name, clip) => { await draw(); await page.waitForTimeout(140); await page.screenshot({ path: `${OUT}/${name}.png`, ...(clip ? { clip } : {}) }); };
  const reset = () => page.evaluate((at) => { const { sc } = window.__F, S = sc.sim, h = S.hero; h.reso = 3; h.callCd = 0; if (S.chooser) S.chooser.rest.fill(0); if (S.ally) { S.ally.on = false; S.ally.sign = false; S.ally.state = ''; if (S.ally.box) S.ally.box.solid = false; } S.lights.length = 0; h.act = null; h.move = null; if (at) { h.x = at[0]; h.z = at[1]; } }, args.at ? String(args.at).split(',').map(Number) : null);
  await reset(); await T(4);
  if (PLAN === 'wheel') {
    const D = args.left ? -1 : 1, tag = `wheel_${DEV}${args.left ? '_left' : ''}`; let b = await button(); console.log(JSON.stringify(b)); await shot(tag + '_0'); const W = o.viewport.width, H = o.viewport.height, clip = { x: args.left ? 0 : Math.max(0, W - 420), y: Math.max(0, H - 400), width: Math.min(420, W), height: Math.min(400, H) };
    await touch('touchStart', b.x, b.y); await T(22); await thumb(b.x, b.y); await shot(tag + '_1'); await shot(tag + '_1c', clip); console.log(JSON.stringify([await st(), (await button()).wheel]));
    await touch('touchMove', b.x + 4, b.y - 56); await T(2); await thumb(b.x + 4, b.y - 56); await shot(tag + '_2c', clip); console.log((await st()).wheel);
    await touch('touchMove', b.x - 58 * D, b.y + 4); await T(2); await thumb(b.x - 58 * D, b.y + 4); await shot(tag + '_3', undefined); await shot(tag + '_3c', clip); console.log((await st()).wheel);
    await touch('touchMove', b.x - 4 * D, b.y + 3); await T(2); await thumb(b.x - 4 * D, b.y + 3); await shot(tag + '_4c', clip); console.log((await st()).wheel);
    await touch('touchMove', b.x - 58 * D, b.y + 4); await T(1); await touch('touchEnd'); await thumb(null); await T(30); await shot(tag + '_5'); await shot(tag + '_5c', clip); console.log(JSON.stringify(await st()));
  } else if (PLAN === 'strip') {
    await page.evaluate(() => { const { sc } = window.__F, S = sc.sim, h = S.hero; let b = null, d = 1e9; for (const e of S.enemies) { if (e.dead || e.def.boss) continue; const q = Math.hypot(e.x - h.x, e.z - h.z); if (q < d) { d = q; b = e; } } window.__F.foe = b; if (b) { b.active = true; b.x = h.x + 150; b.z = h.z; b.y = h.y; b.hp = b.hpMax = 900; } h.dirX = 1; h.dirZ = 0; });
    await page.evaluate((k) => { window.__blow = k === true ? 'jolt' : k; }, args.blow ?? 'jolt'); const b = await button(); if (args.pick !== 'none') await page.evaluate(() => { const C = window.__F.sc.sim.chooser; C.pick = C.who = C.list.indexOf('bran'); }); await T(20); console.log(JSON.stringify(await st()));
    const frames = String(args.frames || '9,2,2,2,2,2,3,5,8,14,30,6,8,20,60,72,4,5,6,6,7').split(',').map(Number); let i = 0, t = 0; await touch('touchStart', b.x, b.y); await T(4); await touch('touchEnd');
    for (const n of frames) { if (args.blow && i === 10) await page.evaluate(() => { const { sc, foe } = window.__F, S = sc.sim, A = S.ally; if (foe) { foe.x = A.x + 46; foe.z = A.z; const E = foe.def.attacks?.[0] ?? {}; window.__F.calm = false; } S.ally.jolt = 1; S.emit('ally', A, window.__blow, foe); }); await T(n); t += n; await draw(); const p = await page.evaluate(() => { const { sc } = window.__F, A = sc.ally, h = sc.sim.hero, m = sc._vp ?? sc.vp; return { i: A.info(), hx: h.x, hz: h.z }; }); await shot(`strip_${DEV}_${String(i).padStart(2, '0')}`); console.log(i, (t / 60 + 4 / 60).toFixed(3), JSON.stringify(p)); i++; }
  } else if (PLAN === 'alloc') {
    const m = (n) => page.evaluate((n) => { const F = window.__F, S = F.sc.sim; F.calm = false; const go = (k) => { for (let i = 0; i < k; i++) { S.hero.hp = S.hero.hpMax; if (S.ally && S.ally.on) { S.ally.t = 1; } if (S.wheel && S.wheel.on) S.wheel.t = 0.2; window.__game.tick(1 / 60); window.__game.render(); } }; go(40); const L = []; for (let r = 0; r < 5; r++) { window.gc(); const a = performance.memory.usedJSHeapSize; go(n); L.push((performance.memory.usedJSHeapSize - a) / n / 1024); } L.sort((a, b) => a - b); return +L[2].toFixed(1); }, n), b = await button();
    await m(110); const two = String(args.callers || 'bran').includes('bran'); if (two) await page.evaluate(() => { const C = window.__F.sc.sim.chooser; C.pick = C.who = 1; });   // (warm first: the page's first seconds cost far more than a frame does later)
    for (let r = 0; r < 3; r++) {
      await reset(); await T(30); const a = await m(30); if (!two) { console.log(`KB a frame: nothing called ${a}`); continue; }
      await reset(); await touch('touchStart', b.x, b.y); await T(3); await touch('touchEnd'); await T(40); const c = await m(30), on = (await st()).ally.on;
      await reset(); await T(3); await touch('touchStart', b.x, b.y); await T(24); const d = await m(30), wo = (await st()).wheel.on; await touch('touchEnd'); await T(20);
      console.log(`KB a frame: nothing called ${a}, he stands ${c} (${on}), the wheel open ${d} (${wo})`);
    }
  } else {
    const say = (n, ok, x) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'BAD  ') + n, ok ? '' : JSON.stringify(x)); };
    const b = await button(), run = async (hold, path, after = 26) => { await reset(); await T(2); const r0 = (await st()).reso; await touch('touchStart', b.x, b.y); await T(hold); let s = null; for (const [dx, dy, n] of path) { await touch('touchMove', b.x + dx, b.y + dy); await T(n); } s = await st(); await touch('touchEnd'); await T(after); const e = await st(); return { r0, mid: s, end: e, cost: +(r0 - e.reso).toFixed(2) }; };
    await page.evaluate(() => { const C = window.__F.sc.sim.chooser; C.pick = 0; }); let r;
    r = await run(3, []); say('short press: Sera, one cell', r.end.lights === 2 && r.cost > 0.9 && !r.mid.wheel.on, r);
    r = await run(24, []); say('held, not moved, let go: Sera', r.mid.wheel.on && r.end.lights === 2, r);
    r = await run(24, [[-56, 2, 3]]); say('held, to the side: Bran', r.mid.wheel.on && r.mid.wheel.pick === 1 && r.end.ally.on && r.cost > 0.9 && r.cost < 1.1, r);
    r = await run(3, []); say('short press after it: Bran again', r.end.ally.on, r);
    r = await run(24, [[2, -56, 3]]); say('held, up: Sera', r.mid.wheel.pick === 0 && r.end.lights === 2, r);
    r = await run(24, [[-56, 2, 3], [0, 0, 3]]); say('back to the middle: nobody, the cell is back', r.mid.wheel.pick === -1 && !r.end.ally.on && r.end.lights <= 1 && r.cost <= 0, r);
    r = await run(24, [[40, 44, 3]]); say('down and away: nobody', r.end.lights <= 1 && r.cost <= 0, r);
    r = await run(8, [[-56, 2, 14]]); say('a quick slide before it opens: Bran', r.mid.wheel.on && r.end.ally.on, r);
    r = await run(24, [[-90, -4, 3], [-140, -10, 3]]); say('slid over another button: still the wheel', r.mid.wheel.pick === 1 && r.end.ally.on, r);
    const fast = await page.evaluate(() => { const F = window.__F; const f = F.sc.fx?.feel; return f ? [f.slowT, f.slowScale] : null; }); say('the world has its pace again', !fast || fast[0] === 0 || fast[1] === 1, fast);
    await reset(); await T(2); await touch('touchStart', b.x, b.y); await T(24); const s0 = await page.evaluate(() => { const S = window.__F.sc.sim, f = window.__F.sc.fx.feel; return [f.slowT > 0, f.slowScale]; }); say('the world goes on at 0.35', s0[0] && s0[1] === 0.35, s0); await T(98); const s1 = await st(); say('after 1.6 s it calls by itself', !s1.wheel.on && s1.reso < 2.3, s1); await touch('touchEnd');
  }
} finally { console.log(errs.length ? 'PAGE MESSAGES:\n' + [...new Set(errs)].join('\n') : 'no page messages'); await browser.close(); srv.close?.(); }
process.exit(bad ? 1 : 0);
