// Does anybody in the world sit on nothing, float over the ground or stand in it? Every person of every area in the states that place people (lib_ground.mjs says how it is measured).
//   node tools/v2/people_ground.mjs [--areas eshville_now,inn_now] [--all 1 (also print the good ones)]        one browser, a page per area and state; exit code 1 when somebody hangs
import { chromium } from 'playwright-core';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
import { ground, hangs } from './lib_ground.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => { if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]); return a; }, []));
// the states: the flags that change who stands where (the `when` / `until` of a person need no state: everybody of the list is measured, here or not)
const STATES = {
  eshville_now: ['', 'promise', 'promise,elise_home', 'sera_joined,p2_open'], eshville_past: ['', 'elise_found', 'elise_found,keepers_promised', 'p2_open'], graveyard_now: ['', 'p2_open'], graveyard_past: ['', 'p2_open'], belltower_now: ['', 'fell'],
  ossuary_now: ['', 'queen_sent'], ossuary_past: ['', 'elise_found'], rosehill_now: ['', 'bridge_bell,sera_convent'], rosehill_past: ['', 'bridge_bell,gate_held', 'anchor_rung'],
  convent_now: ['', 'thorn_court,sera_convent,lantern_found,candles_lit,stilled_freed,elsebeth_sent'], convent_past: ['', 'anchor_past', 'anchor_rung'], inn_now: [''],
};
const LIST = args.areas ? String(args.areas).split(',') : Object.keys(STATES), port = 9800 + Math.floor(Math.random() * 150), srv = await start(port); let bad = 0, n = 0; const seen = new Set();
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
try {
  for (const area of LIST) {
    const ctx = await browser.newContext(contextOptions('phone2')), page = await ctx.newPage(), errs = []; page.on('pageerror', (e) => errs.push(String(e.message).slice(0, 200)));
    await page.goto(`http://localhost:${port}/index.html?scene=v2g&area=${area}&v2auto=0&v2story=0&piece=2`);
    const ready = () => page.waitForFunction(() => window.__v2 && ((window.__v2.ready && window.__v2.scene?.sim) || window.__v2.error), null, { timeout: 120000 }); await ready(); await ground(page);
    for (const st of STATES[area] ?? ['']) {
      if (st) { await page.evaluate((flags) => { const sc = window.__v2.scene, o = { ...(sc.worldFlags || {}) }; for (const f of flags) o[f] = true; sc.setWorldFlags(o); }, st.split(',')); await page.waitForTimeout(1200); await ready(); }
      const rows = await page.evaluate(() => {
        window.__game._pageHidden = true; const { sc, one, out } = window.__ground();
        for (const p of sc.people.list) for (const t of [0, 1.9, 2.3]) { p.a3.anim.update(t); p.a3.place(p.def.x, p.y, p.def.z); one(p.id, p.a3, { model: p.def.model, pose: p.pose }); }
        return out;
      });
      const by = new Map(); for (const r of rows) { const k = r.id, o = by.get(k); if (!o || (hangs(r) && !hangs(o)) || Math.abs(r.low) > Math.abs(o.low)) by.set(k, r); }
      for (const r of by.values()) { const key = [area, r.id, r.x, r.z, r.clip].join(' '); if (seen.has(key)) continue; seen.add(key); n++; const h = hangs(r); if (h) bad++; if (h || args.all) console.log(h ? 'HANGS' : 'ok   ', area.padEnd(14), (st || 'base').slice(0, 26).padEnd(26), JSON.stringify(r)); }
    }
    if (errs.length) { bad++; console.log('PAGE ERROR', area, errs.slice(0, 3).join(' | ')); } await ctx.close();
  }
} finally { await browser.close(); srv.close(); }
console.log(`${n} people measured, ${bad} wrong: ${bad ? 'FAIL' : 'ALL OK'}`); process.exit(bad ? 1 : 0);
