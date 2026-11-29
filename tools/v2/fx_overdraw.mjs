// FX3 — AN OVERDRAW NUMBER THAT CAN BE TRUSTED (docs/v2/FX.md 17.7; plan_whip3 X5 part 1: the meter, no levers).
//   node tools/v2/fx_overdraw.mjs [--devices fold_open,phone2] [--tiers mid,low] [--areas ossuary_now,graveyard_now] [--ticks 600] [--every 4] [--res 0.5]
//                                 [--saves <dir of bot saves>] [--out /tmp/claude-0/v2/fx3/overdraw]
// The fight of six of magic_cost.mjs (two skeleton soldiers, two hidden ghosts, a skeleton mage, a keeper's armour set round the hero, awake; the hero does not fight
// back and his health is kept) in two places, 600 ticks WITHOUT magic and 600 ticks WITH it (the echo every 1.2 s, Sera's lantern at tick 200). Every 4th tick is drawn
// and measured ON SCREEN:
//   effects   fx.measureView(scene.vp, w, h): every live particle, quad and mesh projected with the frame's own matrix, its screen rectangle clipped to the view, by source
//             (ambient = anchor fires, candles, mist · hits = hits, moves, deaths · warnings = the floor marks of attacks to come · magic · shots · other)
//   scene     the scene's own blended quads of the same frame, counted the same way here: ground (stains, light pools, shadows, the old warning discs) and lamp halos
//   ring pass 1 screen more in a frame that goes through the world-ring pass
// "screens" = blended area on screen / the screen's area (1 = every pixel drawn once more). Printed per device / tier / area / run: worst and mean, by source, and beside it
// the old number fx.measure() gave for the same frames (world sizes, wherever the things were). The aim of the lane briefs is 1.8 screens: printed, not enforced (no levers yet).
// One browser, one page per device and tier and area. Exit 1 on a page error.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
import { Touch, ensureTouchMode } from '../qa/lib/touch.mjs';
import { install as installW, argsOf } from './whip_lib.mjs';

const args = argsOf(process.argv), DEVS = String(args.devices || 'fold_open,phone2').split(','), TIERS = String(args.tiers || 'mid,low').split(','), AREAS = String(args.areas || 'ossuary_now,graveyard_now').split(',');
const OUT = String(args.out || '/tmp/claude-0/v2/fx3/overdraw'), RES = String(args.res || '0.5'), TICKS = Number(args.ticks || 600), EVERY = Number(args.every || 4);
const SAVES = String(args.saves || '/tmp/claude-0/v2/pre15/chapter/saves'), FIX = new URL('./fixtures/saves_apk15/', import.meta.url).pathname, SAVE_OF = { ossuary_now: 'ev_oss_arena', graveyard_now: 'ev_echo_first' };
const T0 = Date.now(), log = (m) => console.log(`[${((Date.now() - T0) / 1000).toFixed(0)}s] ${m}`);
const saveOf = (id) => { for (const d of [SAVES, FIX]) { if (!fs.existsSync(d)) continue; const f = fs.readdirSync(d).filter((x) => x.replace(/^\d+_/, '').replace(/\.json$/, '') === id).pop(); if (f) { const o = JSON.parse(fs.readFileSync(`${d}/${f}`, 'utf8')); return JSON.stringify(o.save ?? o); } } throw new Error('no save for ' + id); };

/** in the page: the fight of six (as magic_cost.mjs sets it) and the measuring run (window.__O) */
function setup() {
  const v = window.__v2, g = window.__game, W = window.__W, sc = v.scene, sim = sc.sim, h = sim.hero, fx = sc.fx, O = (window.__O = {});
  W.drawEvery = 0; W.keepHp = true;
  for (let i = 0; i < 1500; i++) { if (sc.hud?.modal === 'dialog' && i % 6 === 5) sc.hud.advanceDialog(); g.tick(1 / 60); if (i > 30 && !sc.hud.modal && !(sc.host && (sc.host.st.busy || sc.host.locks())) && sc.fadeA <= 0.01) break; }
  for (const e of sim.enemies) { e.wakeBy = 'trigger'; e.active = false; e.state = 'idle'; e.atk = null; e.x = e.homeX = -99999; e.z = e.homeZ = -99999; e._px = e.x; e._pz = e.z; }
  const K = ['skeleton_soldier', 'skeleton_soldier', 'grave_ghost', 'grave_ghost', 'skeleton_mage', 'gravekeeper_armor'];
  O.E = K.map((k, i) => { const a = i * 1.047 + 0.3, e = W.enemy(k, h.x + Math.cos(a) * (k === 'skeleton_mage' ? 260 : 150), h.z + Math.sin(a) * 130, { awake: true, fresh: true }); if (e.def.fade != null) { e.revealT = 0; e.solidT = 0; } return e; });
  if (!sim.caller) sim.setCaller('sera');
  /** the scene's own blended quads of the frame just drawn: [ground px2, halo px2] on screen (the batch is filled again in the frame's order: sky | ground | halos) */
  O.sceneQuads = (w, hh) => {
    const b = sc.batch, vp = sc.vp, f = sc.glr.dyn.f; b.reset(); sc._sky(b); const n0 = b.n; sc._decals(b, 1); const n1 = b.n; sc._glows(b); sc.brk.glows(b, 1); const n2 = b.n, out = [0, 0], X = [0, 0, 0, 0], Y = [0, 0, 0, 0], C = [0, 1, 2, 5];
    for (let q = n0 / 6; q < n2 / 6; q++) {
      let ok = true, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let c = 0; c < 4; c++) { const o = (q * 6 + C[c]) * 7, x = f[o], y = f[o + 1], z = f[o + 2], cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15]; if (cw < 1) { ok = false; break; }
        X[c] = ((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / cw * 0.5 + 0.5) * w; Y[c] = ((vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / cw * 0.5 + 0.5) * hh; x0 = Math.min(x0, X[c]); x1 = Math.max(x1, X[c]); y0 = Math.min(y0, Y[c]); y1 = Math.max(y1, Y[c]); }
      if (!ok) continue;
      const area = Math.abs((X[0] * Y[1] - X[1] * Y[0]) + (X[1] * Y[2] - X[2] * Y[1]) + (X[2] * Y[3] - X[3] * Y[2]) + (X[3] * Y[0] - X[0] * Y[3])) * 0.5, bw = x1 - x0, bh = y1 - y0; if (bw <= 0 || bh <= 0) continue;
      const cx0 = Math.max(0, x0), cx1 = Math.min(w, x1), cy0 = Math.max(0, y0), cy1 = Math.min(hh, y1); if (cx1 <= cx0 || cy1 <= cy0) continue;
      out[q * 6 < n1 ? 0 : 1] += area * ((cx1 - cx0) * (cy1 - cy0)) / (bw * bh);
    }
    return out;
  };
  /** n ticks; magic = the echo every 72 ticks and a lantern at tick 200; every `every`-th tick drawn and measured */
  O.run = (n, magic, every) => {
    const KEYS = ['screens', 'ambient', 'hit', 'warn', 'magic', 'shot', 'other', 'ground', 'halo', 'ringPass', 'total', 'old'], sum = {}, worst = {}; for (const k of KEYS) { sum[k] = 0; worst[k] = 0; }
    let frames = 0, up = -1, upS = -1, worstTick = 0, onScreen = 0, live = 0; const e0 = sc.mg.stats.echoes;
    for (let i = 0; i < n; i++) {
      if (magic && i % 72 === 2) { h.bellCd = 0; h.act = null; h.hurtT = 0; W.down('bell'); up = i + 4; }
      if (i === up) W.up('bell');
      if (magic && i === 200) { h.reso = h.resoMax; h.callCd = 0; h.act = null; W.down('skill'); upS = i + 4; }
      if (i === upS) W.up('skill');
      h.hp = h.hpMax ?? h.hp; g.tick(1 / 60);
      if (i % every) continue;
      g.alpha = 1; g.render();
      const cv = sc.glr.canvas, w = cv.width, hh = cv.height, m = fx.measureView(sc.vp, w, hh), s = O.sceneQuads(w, hh), old = fx.measure();
      const r = { screens: m.screens, ambient: m.ambient, hit: m.hit, warn: m.warn, magic: m.magic, shot: m.shot, other: m.other, ground: s[0] / (w * hh), halo: s[1] / (w * hh), ringPass: m.ringPass, old: old.overdraw };
      r.total = r.screens + r.ground + r.halo + r.ringPass;
      if (r.total > worst.total) worstTick = i;
      for (const k of KEYS) { sum[k] += r[k]; if (r[k] > worst[k]) worst[k] = r[k]; }
      frames++; onScreen = Math.max(onScreen, m.onScreen); live = Math.max(live, old.particles + old.quads + old.meshes);
    }
    const mean = {}; for (const k of KEYS) { mean[k] = +(sum[k] / Math.max(1, frames)).toFixed(3); worst[k] = +worst[k].toFixed(3); }
    return { frames, worst, mean, worstTick, thingsOnScreenMax: onScreen, thingsLiveMax: live, echoes: sc.mg.stats.echoes - e0, area: v.area, size: [sc.glr.canvas.width, sc.glr.canvas.height] };
  };
}

fs.mkdirSync(OUT, { recursive: true });
const port = 9600 + Math.floor(Math.random() * 300), srv = await start(port);
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const errs = [], all = {}, rows = [];
for (const dev of DEVS) for (const tier of TIERS) for (const area of AREAS) {
  const id = `${dev}/${tier}/${area}`; let ctx = null;
  try {
    ctx = await browser.newContext({ ...contextOptions(dev) }); const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push(`[page, ${id}] ${String(e).slice(0, 300)}`));
    await page.addInitScript((s) => { try { if (window.top !== window) return; if (sessionStorage.getItem('__od_seeded')) return; sessionStorage.setItem('__od_seeded', '1'); localStorage.setItem('bn.v2.save', s); } catch { /* storage */ } }, saveOf(SAVE_OF[area] ?? area));
    await page.goto(`http://localhost:${port}/index.html?scene=v2g&v2auto=0&v2res=${RES}&v2tier=${tier}`);
    await page.waitForFunction(() => window.__v2?.id === 'g' && (window.__v2.ready || window.__v2.error), null, { timeout: 240000 });
    await page.waitForFunction(() => window.__v2?.stats?.hud === 'ui', null, { timeout: 30000 }).catch(() => {});
    try { const cdp = await ctx.newCDPSession(page), T = new Touch(cdp, page); await ensureTouchMode(T, page); await page.waitForTimeout(300); } catch (e) { log('touch mode: ' + String(e).slice(0, 100)); }
    await page.evaluate(installW); await page.evaluate(setup);
    const here = await page.evaluate(() => window.__v2.area);
    for (const [run, magic] of [['fight', false], ['fight+magic', true]]) {
      const r = await page.evaluate(([n, magic, every]) => window.__O.run(n, magic, every), [TICKS, magic, EVERY]);
      all[`${id}/${run}`] = r; rows.push([dev, tier, here, run, r]);
      const f = (o) => `total ${o.total.toFixed(2)} = effects ${o.screens.toFixed(2)} (ambient ${o.ambient.toFixed(2)} · hits ${o.hit.toFixed(2)} · warnings ${o.warn.toFixed(2)} · magic ${o.magic.toFixed(2)} · shots ${o.shot.toFixed(2)} · other ${o.other.toFixed(2)}) + ground ${o.ground.toFixed(2)} + halos ${o.halo.toFixed(2)} + ring pass ${o.ringPass.toFixed(2)} | old measure ${o.old.toFixed(2)}`;
      log(`${id} (${here}, ${r.size.join('x')}) ${run}: ${r.frames} frames${magic ? `, ${r.echoes} echoes` : ''}\n      worst  ${f(r.worst)}  (each column its own worst; the frame with the worst total: tick ${r.worstTick})\n      mean   ${f(r.mean)}`);
      fs.writeFileSync(`${OUT}/overdraw.json`, JSON.stringify(all, null, 1));
    }
  } catch (e) { errs.push(`[tool, ${id}] ` + String(e?.stack ?? e).slice(0, 400)); }
  if (ctx) await ctx.close();
}
await browser.close(); srv.close?.();
console.log('\ndevice / tier / area / run            | worst total | mean total | mean effects | ambient | hits | warnings | magic | shots | ground | halos | ring pass | old measure (mean)');
for (const [dev, tier, area, run, r] of rows) { const m = r.mean; console.log(`${(dev + ' / ' + tier + ' / ' + area + ' / ' + run).padEnd(52)} | ${r.worst.total.toFixed(2).padStart(5)} | ${m.total.toFixed(2).padStart(5)} | ${m.screens.toFixed(2)} | ${m.ambient.toFixed(2)} | ${m.hit.toFixed(2)} | ${m.warn.toFixed(2)} | ${m.magic.toFixed(2)} | ${m.shot.toFixed(2)} | ${m.ground.toFixed(2)} | ${m.halo.toFixed(2)} | ${m.ringPass.toFixed(2)} | ${m.old.toFixed(2)}`); }
const over = rows.filter(([, , , , r]) => r.worst.total > 1.8).length;
console.log(`\nrows whose worst frame is over 1.8 screens on screen: ${over} of ${rows.length} (the aim; not a gate in this round)`);
for (const e of errs) console.log('ERR ' + e);
console.log(errs.length ? `FAILED: ${errs.length} errors` : 'ALL OK');
process.exit(errs.length ? 1 : 0);
