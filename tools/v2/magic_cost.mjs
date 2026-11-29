// MAGIC lane — what the chapter's magic costs, in a fight of six (scene v2g, the game advanced by ticks, one browser, one page per device and tier).
//   node tools/v2/magic_cost.mjs [--devices fold_open,phone2] [--tiers mid,low] [--out /tmp/claude-0/v2/magic/cost] [--res 0.5] [--minute 3600]
// The place: the ossuary's arena (the bot's save after ev_oss_arena); every enemy of the area is put away and six are set round the hero, awake:
// two skeleton soldiers, two hidden ghosts, a skeleton mage, a keeper's armour. The hero does not fight back (his health is kept), so the six stay.
//   base     120 ticks of the fight alone, every 2nd drawn: live particles, fill of the particle ring (count / cap), quads, overdraw (fx.measure), draw calls
//   minute   the echo rung every 1.2 s for a minute (the tool resets the bell's rest), no frame drawn: worst fill / quads / world rings / sequences;
//            JS heap after a forced collection before and after, pools after against pools before ("nothing grows")
//   drawn    six echoes and one lantern with every 2nd tick drawn: worst overdraw and fill, frames that went through the world-ring pass, draw calls of
//            such a frame against a frame without (the pass is one draw), flash peak
//   garbage  CDP sampling heap profiler (128 bytes) over 600 ticks with echoes and a lantern, every 3rd drawn: bytes sampled inside src/v2/fx/worldrings.js,
//            src/v2/game/magic.js and the magic presets of src/v2/fx/presets.js, per tick
//   flurry   six hits and an echo asked for in ONE tick: which voices the audio engine was asked for and which it started (the echo must be among them)
// Writes <out>/cost.json. Exit 1 on a page error or a failed line.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
import { Touch, ensureTouchMode } from '../qa/lib/touch.mjs';
import { install as installW, argsOf } from './whip_lib.mjs';

const args = argsOf(process.argv), DEVS = String(args.devices || 'fold_open,phone2').split(','), TIERS = String(args.tiers || 'mid,low').split(','), OUT = String(args.out || '/tmp/claude-0/v2/magic/cost'), RES = String(args.res || '0.5');
const MINUTE = Number(args.minute || 3600), SAVES = String(args.saves || '/tmp/claude-0/v2/pre14/chapter/saves'), FIX = new URL('./fixtures/saves_apk14/', import.meta.url).pathname;
const T0 = Date.now(), log = (m) => console.log(`[${((Date.now() - T0) / 1000).toFixed(0)}s] ${m}`);
let fails = 0; const ok = (name, cond, note = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${note ? '  (' + note + ')' : ''}`); if (!cond) fails++; };
const saveOf = (id) => { for (const d of [SAVES, FIX]) { if (!fs.existsSync(d)) continue; const f = fs.readdirSync(d).filter((x) => x.replace(/^\d+_/, '').replace(/\.json$/, '') === id).pop(); if (f) { const o = JSON.parse(fs.readFileSync(`${d}/${f}`, 'utf8')); return JSON.stringify(o.save ?? o); } } throw new Error('no save for ' + id); };

/** in the page: the fight of six and the measuring helpers (window.__C) */
function setup() {
  const v = window.__v2, g = window.__game, W = window.__W, sc = v.scene, sim = sc.sim, h = sim.hero, fx = sc.fx, C = (window.__C = {});
  W.drawEvery = 0; W.keepHp = true;
  for (let i = 0; i < 1500; i++) { if (sc.hud?.modal === 'dialog' && i % 6 === 5) sc.hud.advanceDialog(); g.tick(1 / 60); if (i > 30 && !sc.hud.modal && !(sc.host && (sc.host.st.busy || sc.host.locks())) && sc.fadeA <= 0.01) break; }
  for (const e of sim.enemies) { e.wakeBy = 'trigger'; e.active = false; e.state = 'idle'; e.atk = null; e.x = e.homeX = -99999; e.z = e.homeZ = -99999; e._px = e.x; e._pz = e.z; }
  const K = ['skeleton_soldier', 'skeleton_soldier', 'grave_ghost', 'grave_ghost', 'skeleton_mage', 'gravekeeper_armor'];
  C.E = K.map((k, i) => { const a = i * 1.047 + 0.3, e = W.enemy(k, h.x + Math.cos(a) * (k === 'skeleton_mage' ? 260 : 150), h.z + Math.sin(a) * 130, { awake: true, fresh: true }); if (e.def.fade != null) { e.revealT = 0; e.solidT = 0; } return e; });
  if (!sim.caller) sim.setCaller('sera');
  C.max = () => ({ p: 0, fill: 0, quads: 0, rings: 0, seqs: 0, lights: 0, over: 0, flash: 0, draws: 0, ringDraws: 0, ringFrames: 0, frames: 0 });
  C.pools = () => ({ particles: fx.particles.count, quads: fx.quads.live, rings: fx.rings.live, seqs: fx.seqs.live, lights: fx.lights.count, ribbons: fx.ribbons.live, meshes: fx.meshes.live });
  /** n ticks: echo every `every` ticks (0 = never), a lantern at tick `lant` (-1 = never), a frame drawn every `draw` ticks (0 = none) */
  C.run = (n, every, lant, draw) => {
    const M = C.max(), e0 = sc.mg.stats.echoes, f0 = sc.mg.stats.found; let up = -1, upS = -1;
    for (let i = 0; i < n; i++) {
      if (every && i % every === 2) { h.bellCd = 0; h.act = null; h.hurtT = 0; W.down('bell'); up = i + 4; }
      if (i === up) W.up('bell');
      if (i === lant) { h.reso = h.resoMax; h.callCd = 0; h.act = null; W.down('skill'); upS = i + 4; }
      if (i === upS) W.up('skill');
      h.hp = h.hpMax ?? h.hp; g.tick(1 / 60);
      const P = fx.particles; M.p = Math.max(M.p, P.count); M.fill = Math.max(M.fill, P.count / P.cap); M.quads = Math.max(M.quads, fx.quads.live); M.rings = Math.max(M.rings, fx.rings.live); M.seqs = Math.max(M.seqs, fx.seqs.live); M.lights = Math.max(M.lights, fx.lights.count);
      M.flash = Math.max(M.flash, fx.feel.screen.flash[3]);
      if (draw && i % draw === 0) {
        const p0 = fx.rings.passes; g.alpha = 1; g.render(); const ring = fx.rings.passes > p0, d = (sc.glr.stats.draws | 0) + (ring ? 1 : 0), m = fx.measure();
        M.frames++; if (ring) { M.ringFrames++; M.ringDraws = Math.max(M.ringDraws, d); } else M.draws = Math.max(M.draws, d); M.over = Math.max(M.over, m.overdraw);
      }
    }
    M.fill = +M.fill.toFixed(3); M.over = +M.over.toFixed(3); M.flash = +M.flash.toFixed(3); M.echoes = sc.mg.stats.echoes - e0; M.found = sc.mg.stats.found - f0; M.cap = fx.particles.cap; M.alive = C.E.filter((e) => !e.dead && e.state !== 'dead').length;
    return M;
  };
  C.heap = () => { try { window.gc(); window.gc(); } catch { /* no gc */ } return performance.memory ? performance.memory.usedJSHeapSize : 0; };
  return { area: v.area, tier: sc.perf?.tier ?? '?', size: [sc.glr.canvas.width, sc.glr.canvas.height], ringBytes: fx.rings.bytes, enemies: C.E.length };
}

fs.mkdirSync(OUT, { recursive: true });
const port = 8950 + Math.floor(Math.random() * 600), srv = await start(port);
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
const errs = [], all = {};
try {
  for (const dev of DEVS) for (const tier of TIERS) {
    const ctx = await browser.newContext({ ...contextOptions(dev) }), page = await ctx.newPage(), id = `${dev}/${tier}`;
    page.on('pageerror', (e) => errs.push(`[${id}] ${String(e).slice(0, 300)}`));
    await page.addInitScript((s) => { try { if (window.top !== window) return; if (sessionStorage.getItem('__mc_seeded')) return; sessionStorage.setItem('__mc_seeded', '1'); localStorage.setItem('bn.v2.save', s); } catch { /* storage */ } }, saveOf('ev_oss_arena'));
    await page.goto(`http://localhost:${port}/index.html?scene=v2g&v2auto=0&v2res=${RES}&v2tier=${tier}`);
    await page.waitForFunction(() => window.__v2?.id === 'g' && (window.__v2.ready || window.__v2.error), null, { timeout: 180000 });
    await page.waitForFunction(() => window.__v2?.stats?.hud === 'ui', null, { timeout: 30000 }).catch(() => {});
    const cdp = await ctx.newCDPSession(page);
    try { const T = new Touch(cdp, page); await ensureTouchMode(T, page); await page.waitForTimeout(300); } catch (e) { log('touch mode: ' + String(e).slice(0, 100)); }
    await page.evaluate(installW);
    const info = await page.evaluate(setup), R = (all[id] = { ...info });
    R.base = await page.evaluate(() => window.__C.run(120, 0, -1, 2));
    const m = await page.evaluate((n) => { const C = window.__C; C.run(240, 72, -1, 0); const p0 = C.pools(), h0 = C.heap(); const M = C.run(n, 72, -1, 0); for (let i = 0; i < 300; i++) window.__game.tick(1 / 60); const h1 = C.heap(), p1 = C.pools(); return { M, p0, p1, h0, h1 }; }, MINUTE);
    R.minute = m.M; R.poolsBefore = m.p0; R.poolsAfter = m.p1; R.heapGrowth = m.h1 - m.h0;
    R.drawn = await page.evaluate(() => window.__C.run(432, 72, 150, 2));
    await page.evaluate(() => window.__C.heap());
    await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.startSampling', { samplingInterval: 128, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    R.sampled = await page.evaluate(() => window.__C.run(600, 72, 150, 3));
    const prof = (await cdp.send('HeapProfiler.stopSampling')).profile, by = {}; let total = 0;
    const walk = (n) => { const u = n.callFrame.url || ''; if (n.selfSize) { total += n.selfSize; const mine = /\/src\/v2\/(fx\/worldrings\.js|game\/magic\.js)/.test(u) || (/\/src\/v2\/fx\/presets\.js/.test(u) && /^(bell|sera|queen|mark)[A-Z]|^STEP\./.test(n.callFrame.functionName || '')); if (mine) { const k = u.replace(/^.*\/src\/v2\//, '') + ' ' + (n.callFrame.functionName || '(anon)') + ':' + n.callFrame.lineNumber; by[k] = (by[k] || 0) + n.selfSize; } } for (const c of n.children || []) walk(c); };
    walk(prof.head);
    R.garbage = { ticks: 600, sampledTotal: total, mine: Object.values(by).reduce((a, b) => a + b, 0), by };
    R.flurry = await page.evaluate(async () => {
      const { feel } = await import('/src/v2/feel/index.js'), C = window.__C, sc = window.__v2.scene, sim = sc.sim, h = sim.hero, rec = [];
      const fire0 = feel.sound.fire.bind(feel.sound); feel.sound.fire = (r, bus, pos, vol, pitch, delay) => { const st = fire0(r, bus, pos, vol, pitch, delay); rec.push({ bus, started: st !== false && st != null, vol: +(+vol).toFixed(2) }); return st; };
      for (let i = 0; i < 40; i++) window.__game.tick(1 / 60);
      await new Promise((r) => setTimeout(r, 2500));   // (real time: the voices of the stretches before have ended - the tool's ticks run faster than the audio clock)
      rec.length = 0;
      for (const e of C.E) { if (e.dead) continue; try { sim.hooks.hit?.(e, 12, { id: 'sw3', strength: 'H' }, e.x, e.y + 60, e.z, {}); } catch { /* hook */ } }
      try { sim._echo(h); } catch (e) { rec.push({ bus: 'ERR ' + e, started: false }); }
      window.__game.tick(1 / 60);
      feel.sound.fire = fire0;
      return { asked: rec.length, started: rec.filter((q) => q.started).length, hit: rec.filter((q) => /hit|big/.test(q.bus)).length, bell: rec.filter((q) => q.bus === 'f3_bell'), q: feel.sound.quality ?? null };
    });
    const D = R.drawn, Mi = R.minute, eq = JSON.stringify(R.poolsBefore) === JSON.stringify(R.poolsAfter);
    log(`${id} (${R.area}, 3D ${R.size.join('x')}, ring copy ${(R.ringBytes / 1048576).toFixed(1)} MB): base ${R.base.p} particles (fill ${R.base.fill}), overdraw ${R.base.over}, ${R.base.draws} draws · minute of echoes (${Mi.echoes} rung, ${Mi.found} finds): worst ${Mi.p} particles, fill ${Mi.fill} of ${Mi.cap}, ${Mi.quads} quads, ${Mi.rings} rings, ${Mi.seqs} seqs · heap ${R.heapGrowth >= 0 ? '+' : ''}${R.heapGrowth} bytes after gc · pools ${eq ? 'equal' : JSON.stringify(R.poolsBefore) + ' -> ' + JSON.stringify(R.poolsAfter)}`);
    log(`   drawn (${D.echoes} echoes + a lantern): worst overdraw ${D.over} screens, fill ${D.fill}, ${D.rings} rings, flash ${D.flash}; ${D.ringFrames} of ${D.frames} frames through the ring pass; draws ${D.ringDraws} with the pass / ${D.draws} without · garbage of the magic code: ${R.garbage.mine} bytes sampled in 600 ticks (${(R.garbage.mine / 600).toFixed(1)} per tick; all code ${R.garbage.sampledTotal}) ${JSON.stringify(R.garbage.by)}`);
    log(`   flurry: ${R.flurry.asked} voices asked in one tick, ${R.flurry.started} started; bell bus ${JSON.stringify(R.flurry.bell)}`);
    ok(`${id}: the six are still there and the echo rang`, Mi.alive === 6 && Mi.echoes >= Math.floor(MINUTE / 72) * 0.6, `${Mi.alive} alive, ${Mi.echoes} echoes in ${MINUTE} ticks`);
    ok(`${id}: a minute of echoes leaves the pools where they were (no ring, no sequence left; quads and particles within the fight's own swing)`, eq || (R.poolsAfter.rings === 0 && R.poolsAfter.seqs <= R.poolsBefore.seqs && R.poolsAfter.quads <= R.poolsBefore.quads + 6 && R.poolsAfter.particles <= R.poolsBefore.particles + 120), JSON.stringify(R.poolsAfter));
    ok(`${id}: the particle ring stays under 85 % (worst ${Math.max(Mi.fill, D.fill)})`, Math.max(Mi.fill, D.fill) <= 0.85);
    ok(`${id}: no flash above the cap (0.7)`, D.flash <= 0.7, `peak ${D.flash}`);
    ok(`${id}: the echo is heard in a flurry of six hits`, R.flurry.bell.some((q) => q.started), JSON.stringify(R.flurry.bell));
    await ctx.close();
    fs.writeFileSync(`${OUT}/cost.json`, JSON.stringify(all, null, 1));
  }
} catch (e) { errs.push('[tool] ' + (e?.stack ?? e)); }
await browser.close(); srv.close?.();
for (const e of errs) console.log('ERR ' + e);
console.log(errs.length || fails ? `FAILED: ${errs.length} errors, ${fails} lines` : 'ALL OK');
process.exit(errs.length || fails ? 1 : 0);
