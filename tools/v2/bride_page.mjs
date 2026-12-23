// BRIDE (PIECE 2): Elsebeth in the real page: fought once from start to end through the pad's own pointer handlers by brideBot (play_bot.mjs), with pictures of each of her blows.
//   node tools/v2/bride_page.mjs [--out dir] [--where lab2|convent_now] [--look]
//   --where lab2 (default): the flat test hall, its things taken out on the way to the page and the bride with her four mirrors put in · convent_now: her own room as it stands in the tree
//   (Opened without the story the scene does not tick chapter.js, which draws the circles: the tool ticks that one thing itself.)
//   --look: no fight - one picture at half of each blow's wind-up and one at its burst, the whole picture and an 80 px cut of a circle beside it
// Exit 1: a page error, or she is not sent within 240 s.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
const argv = process.argv.slice(2), arg = (n, d) => { const i = argv.indexOf(n); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; }, OUT = arg('--out', '/tmp/claude-0/v3d/p2/bride/page'), AREA = arg('--where', 'lab2'), LOOK = argv.includes('--look'); fs.mkdirSync(OUT, { recursive: true });
const srv = await start(9100 + Math.floor(Math.random() * 90)), port = srv.address().port, errs = [];
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ ...contextOptions('fold_open'), serviceWorkers: 'block' }), page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text().slice(0, 200)); });
if (AREA === 'lab2') await page.route('**/src/v2/world/lab2.js*', async (r) => {   // the tool puts her in: the hall keeps its floor, walls and lights
  const body = (await (await r.fetch()).text()).replace('export function lab2(', 'function lab2_(') + `
export function lab2(flags = {}) { const A = lab2_(flags), M = [360, 530, 870, 1040];
  A.stage.parts = A.stage.parts.filter((p) => !['tallmirror', 'prayercandle', 'lanternstand', 'roadbell'].includes(p.mesh) && !(p.t === 'wall' && p.x > 1000 && p.x < 1300)); for (const x of M) A.stage.parts.push({ ...A.stage.parts.find((p) => p.t === 'deco'), t: 'prop', mesh: 'tallmirror', x, z: 792, w: 96, h: 168, light: undefined });
  A.lightables = M.map((x, i) => ({ id: 'b' + (i + 1), kind: 'mirror', x, z: 780, y: 100, r: 60, group: 'bride', lit: false })); A.mirrors = M.map((x, i) => ({ id: 'b' + (i + 1), x, z: 789, y: 16, w: 96, h: 168, shows: 'face' }));
  A.enemies = [{ kind: 'elsebeth', x: 700, z: 520, group: 'bride', wake: 'trigger', face: [0, -1] }]; A.stands = []; A.wind = []; A.stilled = []; A.changing = []; A.interact = []; A.breakables = []; A.triggers = []; A.spawns.default = { x: 700, z: 150, face: [0, 1], section: 'lab' }; return A; }`;
  await r.fulfill({ contentType: 'text/javascript; charset=utf-8', body }); });
await page.goto(`http://localhost:${port}/index.html?scene=v2g&v2story=0&v2auto=0&v2res=0.5&piece=2&area=${AREA}`);
try { await page.waitForFunction(() => window.__v2?.id === 'g' && (window.__v2.error || (window.__v2.ready && window.__v2.stats?.hud === 'ui')), null, { timeout: 110000 }); } catch (e) { console.log('FAIL the page did not come up: ' + e.message.slice(0, 120) + ' ' + errs.slice(0, 3).join(' | ')); await browser.close(); srv.close(); process.exit(1); }
await page.evaluate((src) => { window.__bb = new Function(src.replace(/export /g, '') + '; return brideBot;')(); }, fs.readFileSync(new URL('./play_bot.mjs', import.meta.url), 'utf8'));
const up = await page.evaluate((area) => {
  const v = window.__v2, sc = v.scene, g = window.__game, sim = sc.sim, m = sc.hud.metrics(), btn = {}; for (const b of m.pad.buttons) btn[b.id] = b; const X0 = m.pad.stick?.cx ?? 180, Y0 = m.pad.stick?.cy ?? innerHeight * 0.68;
  const e = sim.enemies.find((q) => q.def.boss); if (!e) return 'no boss in ' + area + ' (' + v.area + '): ' + sim.enemies.map((q) => q.kind).join() + ' lits ' + sim.lits.map((q) => q.id).join(); sim.setCaller('sera', 2); sim.setGrowth({ temper: 1.15, resoMax: 3.8 }); const h = sim.hero; h.hpMax = h.hp = 167; h.x = e.x; h.z = e.z - 260; h.dirX = 0; h.dirZ = 1; sc.cam.snap = true; sim.wake(e); sim.respawnAt(h.x, h.z);
  const fire = (type, id, x, y) => window.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: id === 21, clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, width: 12, height: 12, pressure: type === 'pointerup' ? 0 : 0.5 }));
  const P = (window.__p = { tm: {}, inp: {}, st: {}, n: 0, down: {}, press: {}, uses: {}, seen: {}, falls: 0, ev: {} }), F = { attack: 11, roll: 12, skill: 14, bell: 15 };
  const ho = sim.hooks.event; sim.hooks.event = function (n, a, b, ...r) { P.ev[n] = (P.ev[n] ?? 0) + 1; if (n === 'tell' && a.def.boss) P.uses[b.id] = (P.uses[b.id] ?? 0) + 1; if (n === 'heroDie') P.falls++; return ho.call(this, n, a, b, ...r); };
  const set = (k, on) => { if (!btn[k] || !!P.down[k] === on) return; P.down[k] = on; if (on) P.press[k] = (P.press[k] ?? 0) + 1; fire(on ? 'pointerdown' : 'pointerup', F[k], btn[k].cx, btn[k].cy); };
  /** n ticks: the bot thinks, the fingers do it. Stops early when what() is true */
  P.play = (n, what) => { g._pageHidden = true; const until = what ? new Function('sim', 'e', 'P', 'return ' + what) : null; if (P.fresh !== false) { fire('pointerup', 21, X0, Y0); fire('pointerdown', 21, X0, Y0); P.fresh = false; }   // (a picture takes the fingers off the glass: the stick is put down again)
    for (let i = 0; i < n; i++) { const s = v.scene.sim, b = s.enemies.find((q) => q.def.boss), I = P.inp; window.__bb(s, I, P.st); fire('pointermove', 21, X0 + I.mx * 60, Y0 - I.mz * 60);
      // a tap is three ticks of the finger, then a rest; what is held stays down (as game_bot.mjs)
      const tap = (k, want, hold, rest) => { let q = P.tm[k] ?? 0; if (hold) { set(k, true); q = -1; } else if (q === -1) { set(k, false); q = -rest - 1; } else if (q > 0) { if (--q === 0) { set(k, false); q = -rest - 1; } } else if (q < -1) { if (++q === -1) q = 0; } else if (want) { set(k, true); q = 3; } P.tm[k] = q; };
      tap('roll', I.dash, I.guard, 6); tap('attack', I.attack, I.attackHeld, 4); tap('skill', I.skill, false, 8); tap('bell', I.bell, I.bellHeld, 8);
      if (v.scene.host === null) v.scene.ch.marks.tick(); g.tick(1 / 60); P.n++; if (P.n % 30 === 0) { g.alpha = 1; g.render(); } if (!b || b.dead || b.state === 'dead') return 'sent'; if (until && until(s, b, P)) return 'stop'; } return 'more'; };
  P.idle = (n, what) => { g._pageHidden = true; const until = new Function('sim', 'e', 'P', 'return ' + what); for (let i = 0; i < n; i++) { const s = v.scene.sim, b = s.enemies.find((q) => q.def.boss); s.hero.hp = s.hero.hpMax; if (v.scene.host === null) v.scene.ch.marks.tick(); g.tick(1 / 60); if (until(s, b, P)) return 'stop'; } return 'more'; };
  P.state = () => { const s = v.scene.sim, b = s.enemies.find((q) => q.def.boss), q = s.bossState(), M = s.marks.filter((k) => k.on).map((k) => [Math.round(k.x), Math.round(k.z), k.r, k.phase]); const H = s.hero; return { t: +(P.n / 60).toFixed(1), he: [Math.round(H.x), Math.round(H.z), H.act, H.anim, H.guard ? 'guard' : '', H.charging ? 'charging' : '', +H.reso.toFixed(2), +H.callCd.toFixed(1), H.skillMode], tm: P.tm, wish: Object.keys(P.inp).filter((k) => P.inp[k]).join(), hp: s.hero.hp, she: Math.round(b?.hp ?? 0), look: q?.look, mirrors: q?.mirrors, sub: q?.sub, state: b?.state, alpha: b?.alpha, at: b && [Math.round(b.x), Math.round(b.z)], marks: M, live: v.scene.fx?.quads.live }; };
  /** where a floor point is on the page */
  P.at = (x, y, z) => { const c = v.scene.cam ?? {}, V = c.vp ?? v.scene.R?.cam?.vp ?? null; if (!V) return null; const w = V[3] * x + V[7] * y + V[11] * z + V[15]; const r = g.canvas.getBoundingClientRect(); return [r.x + r.width * (0.5 + 0.5 * (V[0] * x + V[4] * y + V[8] * z + V[12]) / w), r.y + r.height * (0.5 - 0.5 * (V[1] * x + V[5] * y + V[9] * z + V[13]) / w)]; };
  return 1; }, AREA);
if (up !== 1) { console.log('FAIL ' + up); await browser.close(); srv.close(); process.exit(1); }
let n = 0, bad = 0; const pic = async (name) => { await page.evaluate(() => { window.__game.alpha = 1; window.__game.render(); }); await page.evaluate(() => { window.__p.fresh = true; }); await page.screenshot({ path: `${OUT}/${String(++n).padStart(2, '0')}_${name}.jpg`, type: 'jpeg', quality: 70 }); };
if (LOOK) {
  const shot = async (id, when, name) => { const r = await page.evaluate(([i, w]) => window.__p.idle(60 * 90, `(()=>{ if (e.state === 'attack' && e.atk.id !== '${i}') { sim._cancelAttack(e, 0.2); e.lastAtk = null; } return e.state === 'attack' && e.atk.id === '${i}' && ${w}; })()`), [id, when]); await pic(name); const s = await page.evaluate(() => window.__p.state()); console.log(`${name}: ${r} ${JSON.stringify(s)}`); if (r !== 'stop') bad++; };
  await shot('lash', 'e.stateT > 0.5', 'lash_lane'); await shot('lash', "e.phase === 'strike'", 'lash_strike'); await shot('bloom', 'e.stateT > 0.7', 'bloom_fill'); await shot('waltz', 'e.stateT > 0.35', 'waltz_drawn'); await shot('waltz', 'e.stateT > e.atk.windup + 0.42', 'waltz_second');
  await page.evaluate(() => { window.__v2.scene.sim.br.step = 0; }); await page.evaluate(() => window.__p.idle(1200, "e.state === 'attack' && e.atk.id === 'step' && e.stateT > 0.4 || (e.state==='attack' && e.atk.id !== 'step' && (sim._cancelAttack(e, 0.1), false))")); await pic('step_out');
  await page.evaluate(() => { const v = window.__v2, s = v.scene.sim, h = s.hero; for (const q of s.lits) { for (let i = 0; i < 700 && h.callCd > 0; i++) { h.hp = h.hpMax; window.__game.tick(1 / 60); } h.x = q.x; h.z = q.z - 150; h.dirX = 0; h.dirZ = 1; h.reso = 3; h.act = null; s._call?.(q); } });
  console.log('lit ' + await page.evaluate(() => window.__v2.scene.sim.lits.map((q) => q.lit).join())); await page.evaluate(async () => { const s = window.__v2.scene.sim, { lightUp } = await import('/src/v2/play/index.js'); for (const q of s.lits) if (!q.lit) lightUp(s, q); s.hero.x = 700; s.hero.z = 300; }); await page.evaluate(() => window.__p.idle(40, 'false')); await pic('years');
  await shot('drain', 'e.stateT > 1.1', 'drain'); await shot('lastwaltz', 'e.stateT > 0.4', 'last_waltz'); await shot('lastwaltz', 'e.stateT > e.atk.windup + 0.86', 'last_waltz_third');
} else {
  const want = { lash: 1, bloom: 1, waltz: 1, step: 1, drain: 1, lastwaltz: 1 }; let r = 'more';
  for (let i = 0; i < 240 && r !== 'sent'; i++) { r = await page.evaluate(() => window.__p.play(60, "e.state === 'attack' && !P.seen[e.atk.id] && e.stateT > e.atk.windup * 0.75 && (P.seen[e.atk.id] = 1)")); if (r === 'stop') { const s = await page.evaluate(() => window.__p.state()); await pic('fight_' + (s.sub ? Object.keys(want)[n] ?? 'x' : 'x')); console.log(`  ${s.t} s ${JSON.stringify(s)}`); } if (i % 20 === 0) console.log('  ' + JSON.stringify(await page.evaluate(() => window.__p.state()))); if (await page.evaluate(() => window.__p.falls) > 2) break; }
  await pic('end'); const e = await page.evaluate(() => ({ t: window.__p.n / 60, press: window.__p.press, uses: window.__p.uses, falls: window.__p.falls, ev: Object.fromEntries(Object.entries(window.__p.ev).filter(([k]) => /tie|boss|light|kneel|refused|glass|mark|parry|respawn/.test(k))) }));
  console.log(`${r === 'sent' ? 'SENT' : 'NOT SENT'} ${JSON.stringify(e)}`); if (r !== 'sent') bad++;
}
for (const e of [...new Set(errs)].slice(0, 8)) { bad++; console.log('FAIL page error: ' + e); }
console.log(`page errors ${errs.length}`); await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
