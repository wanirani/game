#!/usr/bin/env node
// STORY (PIECE 2): chapter 2 in the page as far as its areas stand: the bot goes where the walk of story_walk2.mjs goes (areas by the scene's own travel and bells, hot spots pressed, groups felled,
// triggers by standing in their box), reads every page, takes a picture of each scene.     node tools/v2/piece2_walk_page.mjs [--steps "…"] [--out dir] [--device fold_open] [--from fixture] [--shots all]
//   --route      after the steps: the rest of the main way of story_walk2.mjs (from the first time in convent_now), every event told to the scene one by one - it runs while the convent and the inn are
//                still stubs (their hot spots are not needed), and ends at the card of the second ending.  --play: with Sera played (cans.playAs)
//   steps: js:<expression without spaces> (printed) · emit:<event>:<json> · go:<area>[/spawn] · bell:<id> · at:<x>,<z> · trigger:<id> · do:<interact id> · talk:<key> · fell:<group> · play:<name>:<json> · wait:<s> · save · shot:<name>
// It proves that the sequences run, not that the way can be walked or the fights won (chapter_reach, the bots).
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
const argv = process.argv.slice(2), arg = (n, d) => { const i = argv.indexOf(n); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const OUT = arg('--out', '/tmp/claude-0/v3d/p2/story/walk'), SHOTS = argv.includes('--shots'); fs.mkdirSync(OUT, { recursive: true });
const HILL = 'bell:big_bell fell:st_deep talk:hadwin1.smithy bell:big_bell go:graveyard_now/from_rosehill fell:side_gate go:rosehill_now/from_graveyard trigger:hill_enter fell:hill_ghosts trigger:gorge_edge do:bridge_sign bell:hill_bell trigger:bridge_mid fell:hill_corpses do:bridge_bell trigger:gate_press fell:gate_corpses go:convent_past/gate go:rosehill_past/from_convent bell:bridge_bell fell:wall_bones go:convent_now/gate';
const STEPS = arg('--steps', HILL).split(/\s+/), save = JSON.parse(fs.readFileSync(`tools/v2/fixtures/saves_p2/${arg('--from', 'b_dismissed')}.json`, 'utf8')).save;
const srv = await start(9000 + Math.floor(Math.random() * 90)), port = srv.address().port, errs = []; let bad = 0;
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext(contextOptions(arg('--device', 'fold_open'))), page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text().slice(0, 200)); });
await page.addInitScript((s) => { localStorage.setItem('bn.v2.save', s); }, JSON.stringify(save));
await page.goto(`http://localhost:${port}/index.html?scene=v2g&v2auto=0&v2res=0.5&piece=2`); await page.waitForFunction(() => window.__v2?.id === 'g' && (window.__v2.ready || window.__v2.error), null, { timeout: 90000 }); await page.waitForFunction(() => window.__v2?.stats?.hud === 'ui', null, { timeout: 15000 });
await page.evaluate(() => {
  const g = window.__game, sc = () => window.__v2.scene; const S = (window.__w = { t: 0, page: '' });
  const tap = () => { const q = g.canvasRect, d = sc().hud.metrics?.().dialog, r = d?.choiceRects?.[0], hit = r && d.shown >= d.total, x = hit ? r.x + r.w / 2 : sc().state.viewW / 2, y = hit ? r.y + r.h / 2 : sc().state.viewH * 0.3; for (const t of ['pointerdown', 'pointerup']) window.dispatchEvent(new PointerEvent(t, { pointerId: 31, pointerType: 'touch', clientX: q.x + x / sc().state.viewW * q.w, clientY: q.y + y / sc().state.viewH * q.h, bubbles: true, cancelable: true })); };
  S.idle = () => window.__v2.ready && !sc().hud.modal && !sc().host.st.busy && !sc()._go && !sc().xing && sc().fadeA <= 0.01;
  // n ticks; stops at a finished page of a dialogue (so that it can be pictured), or when idle
  S.run = (n, stop) => { for (let i = 0; i < n; i++) { g._pageHidden = true; const h = sc().sim?.hero; if (h) { h.hp = h.hpMax; h.inv = Math.max(h.inv ?? 0, 0.2); } g.tick(1 / 60); if (!window.__v2.ready) continue; if (sc().hud.modal === 'dialog') { const d = sc().hud.metrics?.().dialog; S.t++; if (d && d.shown >= d.total && S.t > 24) { const L = sc().host.seen, key = L.filter((q) => q[0] === 'line').length + ':' + d.page; if (stop && key !== S.page) { S.page = key; g.alpha = 1; g.render(); return 'page'; } tap(); S.t = 0; } else if (S.t > 90) { tap(); S.t = 0; } } else if (S.idle() && i > 20) { g.alpha = 1; g.render(); return 'idle'; } } g.alpha = 1; g.render(); return 'more'; };
  S.put = (x, z) => { const h = sc().sim.hero; h.x = x; h.z = z; h.y = 400; h.vx = h.vz = h.vy = 0; sc().cam.snap = true; const W = sc().W; let y = 0; for (const b of W.boxes) if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.walk !== false && b.solid && b.y1 < 260 && b.y1 > y) y = b.y1; h.y = y; };
  S.do = (k, a) => {
    const s = sc(), A = s.area, spot = (id) => s.people.spots.find((q) => q.def.id === id);
    if (k === 'go') { const [ar, sp] = a.split('/'); return s.travelTo(ar, sp ?? null) ? 1 : 'travel refused'; }
    if (k === 'bell' || k === 'do') { const q = spot(a); if (!q) return `no hot spot ${a} in ${A.id}`; S.put(q.x, q.z + 60); s.emit('interact', { ...q.def, spot: q.def }); return 1; }
    if (k === 'at') { const [x, z] = a.split(',').map(Number); S.put(x, z); return 1; }
    if (k === 'trigger') { const t = A.triggers.find((q) => q.id === a); if (!t) return `no trigger ${a} in ${A.id}`; S.put((t.x0 + t.x1) / 2, (t.z0 + t.z1) / 2); return 1; }
    if (k === 'talk') { const p = A.actors.find((q) => q.talk === a); if (p) S.put(p.x + 70, p.z + 30); s.emit('talk', { id: p?.id ?? null, talk: a }); return p ? 1 : `nobody with the talk key ${a}`; }
    if (k === 'fell') { let n = 0; for (const e of s.sim.enemies) if (e.group === a && !e.dead) { if (!e.active) { S.asleep = (S.asleep ?? 0) + 1; } n++; } if (!n) return `no group ${a}`; const as = S.asleep ?? 0; S.asleep = 0; for (let r = 0; r < 4; r++) for (const e of s.sim.enemies) if (e.group === a && !e.dead && e.state !== 'dead') { e.hp = 0; s.sim._kill(e); } return as === n ? `group ${a} was never woken` : 1; }
    if (k === 'play') { const i = a.indexOf(':'); s.sim.hooks.event(a.slice(0, i), JSON.parse(a.slice(i + 1))); return 1; }
    if (k === 'emit') { const i = a.indexOf(':'), n = a.slice(0, i), d = JSON.parse(a.slice(i + 1)); if (n.startsWith('play.')) s.sim.hooks.event(n.slice(5), d); else s.emit(n, d); return 1; }
    if (k === 'save') { s.host.saveNow('leave'); return 1; } return 1;
  };
  S.st = () => { const s = sc(), h = s.sim?.hero, st = s.host.st.state; return { area: s.area?.id, sec: window.__v2.section, x: Math.round(h?.x ?? 0), z: Math.round(h?.z ?? 0), obj: s.host.objective, ev: (st.done ?? []).length, last: s.host.st.save().done.slice(-3).join(' '), warn: s.host.warnings.splice(0) }; };
});
let n = 0; const pic = async (name) => { await page.evaluate(() => { window.__game.alpha = 1; window.__game.render(); }); await page.screenshot({ path: `${OUT}/${String(++n).padStart(3, '0')}_${name.replace(/[^\w]+/g, '_')}.jpg`, type: 'jpeg', quality: 60 }); };
let seen = 0; const settle = async (name) => { let idle = 0, first = true; for (let i = 0; i < 260; i++) { const r = await page.evaluate(() => (window.__v2.ready ? window.__w.run(60, true) : (window.__game.tick(1 / 60), 'more'))); if (r === 'page' && (SHOTS || first)) { first = false; await pic(name); } if (r === 'idle') { if (++idle > 2) break; } else idle = 0; await page.waitForTimeout(12); } const L = await page.evaluate((f) => window.__v2.scene.host.seen.slice(f), seen); seen += L.length; for (const q of L) if (!['hero', 'travel'].includes(q[0])) console.log(`      ${q[0]}: ${q[1]}${q[2] ? ' / ' + String(q[2]).replace(/\n/g, ' ') : ''}`); };
await settle('start');
for (const s of STEPS) {
  const i = s.indexOf(':'), k = i < 0 ? s : s.slice(0, i), a = i < 0 ? '' : s.slice(i + 1); if (k === 'shot') { await pic(a); continue; } if (k === 'js') { console.log(`  ${a.slice(0, 90)} = ` + JSON.stringify(await page.evaluate(a))); continue; }
  const r = await page.evaluate(([x, y]) => window.__w.do(x, y), [k, a]); if (r !== 1) { bad++; console.log(`  FAIL ${s}: ${r}`); } await settle(s);
  const q = await page.evaluate(() => window.__w.st()); console.log(`  ${s} -> ${q.area}/${q.sec} ${q.x},${q.z} · 「${q.obj}」 · ${q.ev} done, last ${q.last}`); for (const w of q.warn) { bad++; console.log('  FAIL warning: ' + w); }
}
if (argv.includes('--route')) {
  const { makeStory } = await import('../../src/v2/data/index.js'), { createStory } = await import('../../src/v2/data/run.js'), { Walk, routes } = await import('./story_walk2.mjs');
  const can = { playAs: argv.includes('--play') }, log = [], w = new Walk(makeStory(2), createStory, save.story, 'eshville_now', 'church', { can }), tell = w.tell.bind(w);
  w.tell = (name, d) => { log.push({ name, d, area: w.area }); tell(name, d); }; w.run(Object.values(routes(can))[0].steps);
  let i = log.findIndex((q) => q.name === 'area.enter' && q.area === 'convent_now'); console.log(`  the walk: ${log.length} events, from no. ${i} on in the page`); await page.evaluate((p) => { window.__v2.scene.host.cans.playAs = p; }, can.playAs);
  for (; i < log.length; i++) {
    const q = log[i], here = await page.evaluate(() => [window.__v2.area, window.__v2.section]); if (q.area !== here[0]) { await page.evaluate((a) => window.__v2.scene.travelTo(a, null), q.area); await settle('to_' + q.area); }
    if (q.name === 'area.enter' || q.name === 'section.enter' && here[1] === q.d?.id && q.area === here[0]) continue;
    const n0 = await page.evaluate(() => window.__v2.scene.host.st.save().done.length); await page.evaluate(([n, d]) => window.__w.do('emit', n + ':' + JSON.stringify(d ?? {})), [q.name, q.d]); await settle(`${q.name}_${q.d?.id ?? q.d?.group ?? q.d?.event ?? q.d?.phase ?? ''}`);
    const s = await page.evaluate((n) => { const H = window.__v2.scene.host; return { d: H.st.save().done.slice(n), o: H.objective, w: H.warnings.splice(0), e: H.ended, c: window.__v2.scene.ch.card }; }, n0); if (s.d.length) console.log(`  ${q.name} ${JSON.stringify(q.d)} -> ${s.d.join(' ')} · 「${s.o}」`); for (const x of s.w) { bad++; console.log('  FAIL warning: ' + x); }
    if (s.e === 'r2' || s.c) break;
  }
  let c = null; for (let k = 0; k < 40 && !c?.card; k++) c = await page.evaluate(() => { for (let j = 0; j < 60; j++) { window.__game._pageHidden = true; window.__game.tick(1 / 60); } const s = window.__v2.scene; return { card: s.ch.card, id: s.ch.endId, t: s.ch.endT, modal: s.hud.modal ?? null, music: s.host.musicId, growth: s.host.growth(), held: s.host.held?.length ?? null }; });
  await page.evaluate(() => { for (let j = 0; j < 400; j++) { window.__game._pageHidden = true; window.__game.tick(1 / 60); } }); await pic('end_card'); console.log('  the end: ' + JSON.stringify(c)); if (!c?.card || c.id !== 'r2') { bad++; console.log('  FAIL no card of r2'); }
  const D = w.st.save().done, miss = D.slice(D.indexOf('ev4_court_now')), got = await page.evaluate(() => window.__v2.scene.host.st.save().done), gone = miss.filter((x) => !got.includes(x)); if (gone.length) { bad++; console.log('  FAIL in the walk but not in the page: ' + gone.join(' ')); }
  fs.writeFileSync(`${OUT}/end_open.json`, await page.evaluate(() => localStorage.getItem('bn.v2.save')));   // the card is up: the app closed here
  const e = await page.evaluate(() => { const g = window.__game, s = () => window.__v2.scene; s().hud.tapEnd(); for (let j = 0; j < 900; j++) { g._pageHidden = true; if (s().hud.modal && s().ch.card && j > 300) s().hud.closeScreen(); g.tick(1 / 60); if (!s().ch.card && !s().hud.modal && j > 120) break; } const w = JSON.parse(localStorage.getItem('bn.v2.save')); return { card: s().ch.card, modal: s().hud.modal ?? null, cards: w.ch.cards, held: s().host.held, area: w.area, done: w.story.done.slice(-3) }; }); await pic('after_card'); console.log('  after the card: ' + JSON.stringify(e)); if (e.card || !e.cards?.r2 || !e.cards?.r1) { bad++; console.log('  FAIL the card was not put away for good'); }
}
for (const e of [...new Set(errs)].slice(0, 8)) { bad++; console.log('  FAIL page error: ' + e); }
await browser.close(); srv.close(); console.log(bad ? `FAIL ${bad}` : 'PASS'); process.exit(bad ? 1 : 0);
