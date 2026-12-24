// UI lane, piece 4: the held button, the relief, the captain's bar, the seven strokes, the lessons - made-up states on the test page (ui_view.html), looked at and checked.
//   node tools/v2/ui_piece4.mjs [--devices fold_open,phone2] [--only pot,bar] [--out /tmp/claude-0/v4/ui/p4] [--text large] [--left 1] [--dsf 1.6] [--checks 1] [--lessons 1]
// Pictures: <device>_<case>.jpg, a thumb drawn where one lies. --checks 1: the held button by real touch events (down before the scene, up, slipping off, hammering, never touched) and what is left of the pad.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
const A = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => { if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]); return a; }, []));
const DEV = String(A.devices || 'fold_open,phone2').split(','), ONLY = A.only ? String(A.only).split(',') : null, OUT = String(A.out || '/tmp/claude-0/v4/ui/p4'); fs.mkdirSync(OUT, { recursive: true });
const boss = (o) => ({ id: 'gareth', name: '진홍의 갑주군주 가레스', sub: '새벽 서약의 마지막 단장', hp: 4200, hpMax: 5200, phase: 1, part: 1, stagger: 0, clasp: 0, lock: { at: 0.6, cracks: 0 }, ...o }), F = { area: { id: 'forge_now', name: '지하 대장간', era: 'now' }, section: { id: 'arena', label: '용광로의 닻' }, objective: '가레스의 목가리개를 연다', candles: { lit: 5.4, max: 8 }, resonance: { value: 3, cells: 4 } };
const say = { speaker: '하드윈', portrait: 'hadwin1', text: '손을 놓으시오. 당신까지 갈 것 없소. 그 불은….' };
const L = ['fog_part', 'chain_hook', 'lean', 'iron_glow', 'still_fire', 'white_heat', 'bran_call', 'relief', 'sun_mark', 'wheel', 'let_go', 'bran_guard', 'bran_ram', 'clasp', 'bran_push', 'dawn_wall'];
/** name, page address, how far a touch is held: [button] */
const CASES = [
  ['shield', 'call=bran,sera&view=play', null], ['shield_free', 'call=bran,sera,free&view=play', null], ['relief', 'call=bran,sera,free&view=play', 'skill', { reliefNear: true, objective: '당번방의 롤프를 교대한다', strokes: 7 }], ['lantern', 'call=sera,bran,rest&view=play', null], ['wheel', 'call=sera,bran,open&view=play', 'skill'],
  ['hold_wait', 'view=empty', null, { hold: { k: 0, word: '' }, cut: true, dialog: say }], ['hold_half', 'view=empty', 'attack', { hold: { k: 0.55, word: '' }, cut: true, dialog: say }], ['hold_slip', 'view=empty', 'attack!', { hold: { k: 0.7, word: '' }, cut: true, dialog: say }], ['hold_pot', 'view=empty', 'attack', { hold: { k: 1, word: '불씨통' }, cut: true }, 'let_go'],
  ['bar_1', 'view=boss', null, { ...F, strokes: [0, 0, 0, 0, 0, 0, 1], boss: boss({}) }], ['bar_stop', 'view=boss', null, { ...F, strokes: 1, boss: boss({ hp: 3120, lock: { at: 0.6, cracks: 4 } }) }], ['bar_open', 'view=boss', null, { ...F, strokes: 1, boss: boss({ hp: 3120, part: 2, phase: 2, clasp: 0.62, lock: { at: 0.25, cracks: 0 } }) }, null, [3120, 2350, 0.62]], ['bar_won', 'view=boss', null, { ...F, strokes: 1, boss: boss({ hp: 3120, part: 2, phase: 2, lock: { at: 0.25, cracks: 1 } }) }, null, [3120, 2350, 0]],
  ...[['bran_0', 0], ['bran_3', 0.6], ['bran_5', 1]].map(([n, k]) => [n, 'view=play', k === 0.6 ? 'roll' : null, { ...F, boss: null, strokes: 1, reliefNear: k === 1, resonance: { value: k * 5, cells: 5 }, pad: { attack: { mode: 'hammer' }, skill: { mode: 'plant', cd: 0 }, roll: { mode: 'guard', cd: 0 }, bell: { mode: 'short', cd: 0 }, burst: { gone: false, k, full: k === 1 } } }]),
  ['strokes', 'view=play', null, { ...F, boss: null, section: { id: 'watch', label: '당번방' }, objective: '당번방의 롤프를 교대한다', strokes: 5, reliefNear: false }],
];
if (A.lessons) for (const id of L) CASES.push(['l_' + id, `view=empty&${id === 'fog_part' ? 'call=sera,bran' : 'call=bran,sera'}`, null, {}, id]);
const port = 8900 + Math.floor(Math.random() * 90), srv = await start(port), browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' }), errs = []; let bad = 0, good = 0;
const ok = (c, m) => { if (c) good++; else { bad++; console.log('  FAIL ' + m); } };
const open = async (page, q, st, dev, more = '') => { await page.goto(`http://localhost:${port}/tools/v2/ui_view.html?piece=4&${q}&dev=${dev}&bg=${A.bg || 'bright'}&freeze=1&burst=0.6&text=${A.text || 'normal'}${A.left ? '&left=1' : ''}${more}${st ? '&st=' + encodeURIComponent(JSON.stringify(st)) : ''}`); await page.waitForFunction(() => window.__ui?.ready && window.__ui.hud.ready, null, { timeout: 20000 }).catch(() => errs.push(dev + ' ' + q + ': not ready')); await page.waitForTimeout(450); };
const tch = (cl, type, pts) => cl.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1 })) }), at = (page, id) => page.evaluate((q) => window.__ui.hud.metrics().pad.buttons.find((b) => b.id === q), id);
const over = (a, b) => a && b && a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
try {
  for (const dev of DEV) {
    const ctx = await browser.newContext(contextOptions(dev, A.dsf ? { deviceScaleFactor: Number(A.dsf) } : {})), page = await ctx.newPage(), cl = await ctx.newCDPSession(page);
    page.on('pageerror', (e) => errs.push(dev + ': ' + String(e.message).slice(0, 200))); page.on('console', (m) => { if (m.type() === 'error') errs.push(dev + ' console: ' + m.text().slice(0, 200)); });
    for (const [name, q, touch, st, teach, won] of CASES) {
      if (ONLY && !ONLY.some((o) => name.startsWith(o))) continue; await open(page, q, st, dev, teach ? '&teach=' + teach : ''); let b = null;
      if (won) { await page.evaluate(([a, z, c]) => { const u = window.__ui, B = u.state.boss, S = u.state; S.lockT = 0; B.hp = a; B.clasp = 0.9; for (let i = 0; i < 60; i++) u.hud.update(1 / 60, S); B.hp = z; for (let i = 0; i < 90; i++) u.hud.update(1 / 60, S); B.clasp = c; for (let i = 0; i < 90; i++) u.hud.update(1 / 60, S); }, won); await page.waitForTimeout(150); }
      if (st?.dialog) await page.evaluate((d) => { window.__ui.state.dialog = d; }, st.dialog);   // (told anew: it turns by itself while a button is held)
      if (touch) { b = await at(page, touch.replace('!', '')); await tch(cl, 'touchStart', [[b.cx, b.cy + 6]]); await page.waitForTimeout(500); if (touch.endsWith('!')) { await tch(cl, 'touchEnd', []); await page.waitForTimeout(80); } else await page.evaluate(([x, y]) => { const d = document.createElement('div'); d.style.cssText = `position:fixed;left:${x - 31}px;top:${y - 30}px;width:62px;height:240px;border-radius:31px;background:rgba(214,160,130,.5);border:2px solid rgba(255,225,205,.8);transform:rotate(-24deg);transform-origin:50% 30px;z-index:99;pointer-events:none`; document.body.appendChild(d); }, [b.cx + 4, b.cy + 8]); }
      if (st?.dialog) await page.waitForTimeout(touch ? 350 : 850);
      await page.screenshot({ path: `${OUT}/${dev}_${name}${A.text ? '_' + A.text : ''}${A.left ? '_left' : ''}.jpg`, type: 'jpeg', quality: 90 });
      const m = await page.evaluate(() => { const u = window.__ui, m = u.hud.metrics(), r = u.game.viewW / innerWidth; m.btn = m.pad.buttons.map((b) => ({ id: b.id, x: (b.cx - b.d / 2) * r, y: (b.cy - b.d / 2) * r, w: b.d * r, h: b.d * r })); m.vw = u.game.viewW; m.vh = u.game.viewH; return m; }), LB = m.hud.lesson?.box;
      if (teach) { ok(!!LB && m.hud.lesson.shown, `${dev} ${name}: the lesson is not shown`); for (const k of m.btn) ok(!(m.pad.hold && k.id !== 'attack') ? !over(LB, k) : true, `${dev} ${name}: lies on the button ${k.id}`); }
      if (st?.dialog && m.pad.hold) { const D = m.dialog, k = m.btn[0]; ok(!!D && !over({ x: D.box?.x ?? D.x, y: D.box?.y ?? D.y, w: D.box?.w ?? D.w, h: D.box?.h ?? D.h }, k), `${dev} ${name}: the box of the talk lies under the held button`); }
      if (m.hud.strokes) ok(!m.hud.toastRects.some((t) => over(t, m.hud.strokes)), `${dev} ${name}: a notice on the strokes`);
      if (touch && !touch.endsWith('!')) await tch(cl, 'touchEnd', []);
    }
    if (A.checks) {
      const S = (o) => page.evaluate((o) => { const u = window.__ui; for (const k in o) u.state[k] = o[k]; }, o), P = () => page.evaluate(() => ({ h: window.__ui.hud.metrics().pad.hold, log: window.__ui.log.splice(0), dlg: window.__ui.hud.dialogOpen, vis: [...document.querySelectorAll('#v2pad canvas')].filter((c) => c.style.display !== 'none' && c.offsetParent !== null).map((c) => c.dataset.id ?? c.className) })), w = (ms) => page.waitForTimeout(ms);
      await open(page, 'view=empty', null, dev); const b = await at(page, 'attack'), H0 = { hold: { k: 0, word: '' }, cut: true, dialog: { ...say, text: say.text.repeat(12) } };
      await S({ cut: true }); await w(120); await tch(cl, 'touchStart', [[b.cx, b.cy]]); await w(120); let p = await P(); ok(!p.log.some((l) => l[1] === 'attack'), `${dev}: in a cut the attack button is deaf`);
      await S(H0); await w(250); p = await P(); ok(p.h?.down === true && p.log.some((l) => l[0] === 'down' && l[1] === 'attack'), `${dev}: a thumb that lay there before the scene has it (${JSON.stringify(p.h)})`); ok(p.vis.filter((v) => v !== 'v2wheel').sort().join() === 'attack,pause', `${dev}: only the held button and the pause are there: ${p.vis}`);
      await tch(cl, 'touchMove', [[b.cx - 90, b.cy - 80]]); await w(120); p = await P(); ok(p.h.down && !p.log.length, `${dev}: a thumb that slides off keeps it`);
      await tch(cl, 'touchEnd', []); await w(150); p = await P(); ok(!p.h.down && p.h.slip && p.h.ring === 'in' && p.log.some((l) => l[0] === 'up'), `${dev}: let go too early: it slips, the ring closes on it ${JSON.stringify(p.h)}`); ok(p.dlg, `${dev}: the talk is still open`);
      for (let i = 0; i < 6; i++) { await tch(cl, 'touchStart', [[b.cx, b.cy]]); await w(30); await tch(cl, 'touchEnd', []); await w(30); } p = await P(); ok(p.dlg, `${dev}: hammering turns no page`); await tch(cl, 'touchStart', [[400, 200]]); await w(40); await tch(cl, 'touchEnd', []); await w(40); p = await P(); ok(p.dlg && !p.log.length, `${dev}: a touch beside it does nothing ${JSON.stringify(p.log)}`);
      await S({ hold: { k: 1, word: '불씨통' } }); await tch(cl, 'touchStart', [[b.cx + 60, b.cy - 50]]); await w(200); p = await P(); ok(p.h.down && p.h.word === '불씨통' && p.h.ring === 'out', `${dev}: the pot, held: the ring opens ${JSON.stringify(p.h)}`); await tch(cl, 'touchEnd', []); await w(150); p = await P(); ok(p.log.some((l) => l[0] === 'up' && l[1] === 'attack'), `${dev}: letting go is told`);
      await S({ hold: null, cut: false, dialog: null }); await w(200); p = await P(); ok(p.h === null && p.vis.length >= 9, `${dev}: afterwards the whole pad is back (${p.vis.length})`);
    }
    await ctx.close();
  }
} finally { await browser.close(); srv.close(); }
for (const e of new Set(errs)) console.log('  PAGE ' + e); console.log(`${good} ok, ${bad} failed, page errors ${errs.length}`); process.exit(bad || errs.length ? 1 : 0);
