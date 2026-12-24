// GARETH (PIECE 4): what is kept of the captain across everything that makes a new rules object or stands the hunter up again: a fall, a save and a load in each of his three parts, in the middle of a charge and at the kneel. In his own hall, with the story on:
//   node tools/v2/gareth_states.mjs [--out dir] [--save file]      After bride_states.mjs. Not honest play: the tool sets the hunter down, takes his health away by hand and lets the shield meet a charge by the captain's own hook; he falls by the rules' own _die.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d), OUT = arg('--out', '/tmp/claude-0/v4/gareth/states'); fs.mkdirSync(OUT, { recursive: true });
const save = fs.readFileSync(arg('--save', new URL('./fixtures/gareth_save.json', import.meta.url)), 'utf8'), errs = []; let bad = 0, n = 0;
const srv = await start(9300 + Math.floor(Math.random() * 90)), port = srv.address().port, ok = (c, t, x = '') => { n++; if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${t}${x ? '  (' + x + ')' : ''}`); };
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ ...contextOptions('fold_open'), serviceWorkers: 'block' }), page = await ctx.newPage(); page.setDefaultTimeout(180000); page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text().slice(0, 200)); });
if (argv.includes('--patch')) await page.route('**/game/chapter.js*', async (r) => { const q = await r.fetch(), a = 'if (!fresh && e.bphase === 2) B.cur', x = await q.text(); await r.fulfill({ response: q, body: x.replace(a, 'if (!fresh && (e.bphase === 2 || D.locks !== undefined)) B.cur') }); });   // --patch: with the line asked of ENGINE (logs/gareth.md), until it is in
await page.addInitScript((s) => { if (!localStorage.getItem('bn.v2.save')) localStorage.setItem('bn.v2.save', s); }, save);
const boot = async () => {
  await page.goto(`http://localhost:${port}/index.html?scene=v2g&v2auto=0&v2res=0.4&piece=4`); await page.waitForFunction(() => window.__v2?.id === 'g' && (window.__v2.ready || window.__v2.error), null, { timeout: 170000 }); await page.waitForFunction(() => window.__v2?.stats?.hud === 'ui', null, { timeout: 40000 });
  await page.evaluate(() => {
    const g = window.__game, sc = () => window.__v2.scene, S = (window.__b = { evs: [] }), boss = () => sc().sim?.enemies.find((e) => e.kind === 'gareth') ?? null, W = sc(), em = W.emit;
    W.emit = function (k, d) { if (k === 'boss.phase') S.evs.push(`${d?.boss}:${d?.phase}`); return em.apply(this, arguments); };
    S.idle = () => window.__v2.ready && !sc().hud.modal && !sc().host.st.busy && !sc()._go && !sc().xing && sc().fadeA <= 0.01;
    S.run = (t, what) => { const f = what ? new Function('sc', 'e', 'c', 'S', 'return ' + what) : null; let i = 0; for (; i < t * 60; i++) { g._pageHidden = true; if (window.__v2.ready && sc().hud.modal === 'dialog' && i % 6 === 0) sc().hud.advanceDialog(); const h = sc().sim?.hero; if (h && S.keep !== false && !h.dead) h.hp = h.hpMax; g.tick(1 / 60); if (f && window.__v2.ready && f(sc(), boss(), sc().sim?.cap, S)) return i / 60; } return -1; };
    S.st = () => { const s = sc(), e = boss(), h = s.sim?.hero, c = s.sim?.cap; return { area: s.area?.id, sec: window.__v2.section, x: Math.round(h?.x ?? 0), z: Math.round(h?.z ?? 0), dead: !!h?.dead, free: s.sim?.callFree === true, meet: s.sim?.meet != null, he: e ? { k: +(e.hp / e.def.hp).toFixed(3), look: e.bphase, active: !!e.active, state: e.state, atk: e.atk?.id ?? null, kneel: e.kneel > 0, gone: !!(e.dead || e.fled) } : null, cap: c ? { part: c.part, met: c.met, open: +c.open.toFixed(2), broken: c.broken, first: c.first, rim: c.rim.state, rings: c.rings.filter((r) => r.on).length, fires: c.fires.filter((r) => r.on).length } : null, mem: { ...s.ch.boss }, flags: ['p4_gareth_knelt', 'p4_gareth_sent'].filter((f) => s._flagFn(f)) }; };
    S.put = (x, z) => { const h = sc().sim.hero; h.x = x; h.z = z; h.vx = h.vz = 0; h.safe.x = x; h.safe.z = z; sc().cam.snap = true; };
    S.fall = () => { const s = sc().sim, h = s.hero; S.keep = false; h.draughts = 0; h.ifr = 0; h.hp = 0; s._die(h); }; S.boss = boss; S.save = () => { sc().host.saveNow('leave'); return JSON.parse(localStorage.getItem('bn.v2.save')).ch; };
    S.hp = (k) => { const e = boss(); e.hp = Math.round(e.def.hp * k); }; S.opened = () => { sc().sim.cap.opened = true; }; S.meet = () => { const q = sc().sim, e = boss(); if (e.state === 'attack') q._cancelAttack(e, 0.1); e.def.onGuard(q, e, { charge: true }, 'ally', 'block'); };
    S.charge = () => { const q = sc().sim, e = boss(); q.cap.open = 0; e.stagger = 0; if (e.state === 'attack') q._cancelAttack(e, 0); e.state = 'chase'; e.cd = 0; q.cap.first = 'charge'; q.cap.follow = ''; };
  });
};
const run = (t, w) => page.evaluate(([a, b]) => window.__b.run(a, b), [t, w ?? null]), st = () => page.evaluate(() => window.__b.st()), J = JSON.stringify, do_ = (f, a) => page.evaluate(([k, x]) => window.__b[k](...x), [f, a ?? []]);
const pic = async (name) => { await page.evaluate(() => { window.__game.alpha = 1; window.__game.render(); }); await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 60 }); };
const long = async (t, w) => { let r = -1; for (let i = 0; i < t && r < 0; i += 4) { const q = await run(4, w); if (q >= 0) r = i + q; } return r; };
/** he falls, stands up, walks back into the hall: the captain wakes */
const fall = async () => { await do_('fall'); await long(20, '!sc.sim.hero.dead'); await run(0.2); const s = await st(); return s; };
const back = async () => { await page.evaluate(() => { window.__b.keep = true; window.__b.put(1500, 2300); }); const t = await long(24, 'e && e.active && S.idle()'); await run(0.1); return { t, s: await st() }; };
const load = async () => { await do_('save'); await boot(); await long(16, 'S.idle()'); return st(); };
const near = (a, b, d = 0.012) => Math.abs(a - b) <= d;

await boot(); await long(20, 'S.idle()'); let s = await st(); ok(s.he && !s.he.active && s.he.k === 1, 'he stands at his anvil, whole, and does not see the hunter yet', J(s.he) + ' ' + s.sec);
await do_('put', [1500, 2300]); let t = await long(40, 'e && e.active && S.idle()'); s = await st(); ok(s.he.active && s.cap.part === 1, 'the story lets him go: part I', `after ${t.toFixed(1)} s ${J(s.cap)}`);
// part I
await do_('hp', [0.8]); await run(0.3); await do_('charge'); t = await long(12, "e.atk && e.atk.charge && e.phase === 'strike'"); ok(t >= 0, 'he charges'); s = await fall(); ok(near(s.he.k, 0.8 + 0.2 * 0.33) && s.he.look === 1 && s.he.state === 'idle' && s.he.atk === null && !s.free, 'a fall in the middle of his charge, part I: two thirds of what was taken stay taken, no blow is left over', J(s.he));
const k1 = s.he.k; s = await load(); ok(near(s.he.k, k1), 'the app closed after the fall, before he is awake again: the same health', `${s.he.k} of ${k1} · ${J(s.mem)}`);
let b = await back(); ok(b.t >= 0 && b.s.cap.part === 1, 'he wakes again', `${b.t.toFixed(1)} s ${J(b.s.he)}`);
await do_('hp', [0.72]); await run(0.3); s = await load(); ok(near(s.he.k, 0.72), 'loaded in the fight, part I', J(s.he)); b = await back(); ok(b.s.cap.part === 1 && near(b.s.he.k, 0.72), 'and it goes on there', J(b.s.cap));
// part II
await do_('opened'); await do_('hp', [0.6]); await run(0.2); await long(12, 'S.idle()'); s = await st(); ok(s.cap.part === 2 && s.he.look === 2, 'down to the first lock after an opening: part II', J(s.cap)); t = await long(14, 'c.rings[0].on'); ok(t >= 0, 'the anvil comes first', `${t.toFixed(1)} s`);
await page.evaluate(() => { window.__b.keep = true; }); await do_('hp', [0.45]); await run(0.2); s = await fall(); ok(s.cap.rings === 0 && s.cap.rim === 0 && s.cap.fires === 0 && near(s.he.k, 0.45 + 0.27 * 0.33), 'a fall in part II, the ring still running: nothing burns on, two thirds stay', `${J(s.he)} ${J(s.cap)}`);
const k2 = s.he.k; s = await load(); ok(near(s.he.k, k2), 'the app closed after that fall: the same health', `${s.he.k} of ${k2}`); b = await back(); ok(b.s.cap.part === 2 && b.s.he.look === 2, 'he wakes in part II', J(b.s.cap));
await do_('hp', [0.4]); await run(0.3); s = await load(); b = await back(); ok(b.s.cap.part === 2 && near(b.s.he.k, 0.4), 'loaded in part II: it goes on there', J(b.s.he));
// part III
await do_('opened'); await do_('hp', [0.25]); await run(0.2); await long(16, 'S.idle()'); s = await st(); ok(s.cap.part === 3 && s.free && near(s.he.k, 0.25), 'the second lock: part III, and Bran comes for nothing', `${J(s.cap)} free ${s.free}`);
t = await long(16, "e.atk && e.atk.charge && e.phase === 'strike'"); ok(t >= 0, 'a charge comes first', `${t.toFixed(1)} s`); await do_('meet'); await run(0.2); s = await st(); ok(s.cap.met === 1 && s.cap.open > 3, 'met by the shield: one of three', J(s.cap)); await pic('met');
s = await fall(); ok(!s.free && s.he.state === 'idle', 'a fall with his collar open: he stands shut at his anvil, nothing is free while he sleeps', J(s.cap)); b = await back(); ok(b.s.cap.part === 3 && b.s.cap.met === 1 && b.s.free && near(b.s.he.k, 0.25), 'part III from its top, the charge that was met stays met', J(b.s.cap));
s = await load(); b = await back(); ok(b.s.cap.part === 3 && b.s.free && near(b.s.he.k, 0.25), 'loaded in part III: from its top', J(b.s.cap));
for (let i = b.s.cap.met; i < 3; i++) { await do_('meet'); await run(0.3); } await run(0.5); await pic('wall'); s = await st(); ok(s.cap.met === 3 && s.cap.broken, 'the third one: his collar does not shut any more', J(s.cap));
await do_('hp', [0.04]); await run(1); s = await st(); ok(s.he.kneel && !s.free, 'he kneels', J(s.he)); await long(60, "S.idle() && sc._flagFn('p4_gareth_knelt')"); s = await st(); ok(s.flags.includes('p4_gareth_knelt') && s.he.kneel, 'the story has told it, he kneels on', J(s.flags)); await run(14); s = await st(); ok(s.he.kneel, 'and does not rise again after 14 s', J(s.he)); await pic('kneel');
s = await load(); b = await back(); await run(1); s = await st(); ok(s.he.kneel && s.he.active && !s.free, 'loaded at the kneel: he kneels', J(s.he)); await pic('kneel_loaded');
s = await fall(); b = await back(); await run(1); s = await st(); ok(s.he.kneel, 'even a fall beside him leaves him on his knee', J(s.he));
await page.evaluate(() => { const q = window.__v2.scene.sim, e = window.__b.boss(); q.hero.x = e.x - 60; q.hero.z = e.z + 30; q.knell(e); }); await long(60, "S.idle() && sc._flagFn('p4_gareth_sent')"); s = await st(); ok(s.flags.includes('p4_gareth_sent'), 'the long ring sends him', `${J(s.flags)} ${await page.evaluate(() => window.__b.evs.join(' '))}`); await pic('sent');
s = await load(); ok(!s.he || s.he.gone || !s.he.active, 'loaded after it: nobody waits in the hall', J(s.he));
for (const e of [...new Set(errs)].slice(0, 6)) { bad++; console.log('FAIL page error: ' + e); }
console.log(bad ? `FAIL ${bad} of ${n}` : `ALL OK (${n})`); await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
