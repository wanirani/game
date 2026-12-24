// CAST (piece 2, round 3): stage_check.mjs with talks of chapter 2 in place of chapter 1's scenes: node tools/v2/cast2_talks.mjs --piece 2 [--faces] [--only watch,gate,...] --out dir
// A copy, because stage_check.mjs belongs to STAGE; STAGE may fold it back in. NOTE: '0 outside' only tests the middle of the head: look at the pictures too.
// The pictures of every dialogue, page by page (docs/v2/ENGINE_API.md 8, src/v2/game/stagecam.js): a story scene is played from a save of the chapter bot at a reader's
// pace, every page is drawn when it has been read and measured: how tall the speaker is, where his head stands, whether the dialogue box or a thing of the world covers it.
//   node tools/v2/stage_check.mjs --saves <dir of chapter_audit saves> --out <dir> [--devices fold_open,phone2] [--only church,table,…] [--res 0.5] [--strip 12] [--pace 1]
//   --piece 2 [--faces]: talks of chapter 2 (watch,gate,court,cart,cat,ward,young,case,supper), no --saves needed
//   --strip n: also a picture every n ticks (12 = 0.2 s) -> <out>/<device>/<scene>/f####.jpg   ·   --fast n: a press every n ticks instead of reading   ·   --skip n: each film is skipped n ticks after it began
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
import { askPiece, nothingYet } from './sheet_pieces.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => { if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]); return a; }, []));
if (askPiece(args.piece) === 4) { nothingYet('cast2_talks', 'no talk in its table', 'the block of --piece 2 in tools/v2/cast2_talks.mjs is the pattern for chapter 5'); process.exit(0); }
const DIR = String(args.saves ?? '/tmp/claude-0/v3d/verify1/chapter/saves'), OUT = String(args.out), DEVS = String(args.devices || 'fold_open').split(','), ONLY = args.only ? String(args.only).split(',') : null, RES = Number(args.res ?? 0.5), STRIP = Number(args.strip ?? 0), FAST = Number(args.fast ?? 0), SKIP = Number(args.skip ?? 0), PACE = Number(args.pace ?? 1);
fs.mkdirSync(OUT, { recursive: true });
const FILES = (fs.existsSync(DIR) ? fs.readdirSync(DIR) : []).filter((f) => /^\d+_.*\.json$/.test(f)).sort(), idOf = (f) => f.replace(/^\d+_/, '').replace(/\.json$/, '');
const read = (f) => { const o = JSON.parse(fs.readFileSync(`${DIR}/${f}`, 'utf8')); return JSON.stringify(o.save ?? o); };
const after = (id) => read(FILES.filter((x) => idOf(x) === id).pop()), before = (id) => read(FILES[FILES.findIndex((x) => idOf(x) === id) - 1]);
const port = 9100 + Math.floor(Math.random() * 600), srv = await start(port);
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });

function install(cfg) {
  const g = window.__game, v = window.__v2, P = (window.__st = { wait: 0, page: null, n: 0 });
  g._pageHidden = true;
  const S0 = () => v.scene;
  P.idle = () => { const sc = S0(), H = sc.host; return !!v.ready && !!sc.sim && !sc.hud.modal && !H.st.busy && !H.locks() && !sc._go && !sc.xing && sc.fadeA <= 0.01; };
  P.tick = (n) => { for (let i = 0; i < n; i++) g.tick(1 / 60); };
  P.draw = () => { try { g.alpha = 1; g.render(); } catch { /* between areas */ } };
  P.putY = (x, z, y) => { const sc = S0(); sc._enterAt(null, { x, z, y }); sc.cam.snap = true; P.tick(3); };
  P.trig = (event, yOf) => { const sc = S0(), t = (sc.area.triggers ?? []).find((q) => q.event === event), q = yOf ? sc.people.byId(yOf) : null; if (!t) return 'no trigger ' + event; P.putY((t.x0 + t.x1) / 2, (t.z0 + t.z1) / 2, q ? q.y : t.y ?? 0); return ''; };
  P.beside = (id, dz) => { const sc = S0(), p = sc.people.byId(id) ?? sc.people.spots.find((q) => q.id === id); if (!p) return 'nobody ' + id; for (const [ox, oz] of [[0, dz ?? -56], [0, -70], [-56, 0], [56, 0], [-44, -44], [44, -44], [0, 56]]) if (sc._spotOk({ x: p.x + ox, z: p.z + oz, y: p.y })) { P.putY(p.x + ox, p.z + oz, p.y); return ''; } return 'no room beside ' + id; };
  P.use = () => { const sc = S0(); for (let i = 0; i < 60 && !sc.people.target; i++) P.tick(1); const t = sc.people.target; if (!t) return 'no prompt'; sc._useTarget(); P.tick(1); return ''; };
  P.ring = (id) => { const sc = S0(), d = sc.area.interact.find((q) => q.id === id || (!id && q.kind === 'bell' && q.event === 'bell.ring')); if (!d) return 'no bell'; P.beside(d.id, -44); sc.emit('interact', { id: d.id, kind: d.kind, event: d.event ?? null, data: d.data ?? null, locked: d.locked ?? null, spot: d, ring: 'long' }); return ''; };
  P.fell = (group) => { const sim = S0().sim; let n = 0; for (const e of sim.enemies) if (e.group === group && !e.dead) { e.hp = 0; sim._kill(e); n++; } return n; };
  P.area = () => v.area; P.travel = (id, sp) => { S0().travelTo(id, sp); return ''; };
  P.emit = (n, d) => { S0().host.story(n, d); return ''; };
  /** run until: a page has been read ('page'), a frame of the strip is due ('strip'), the scene is over ('idle'), or the time is up */
  P.run = (max) => {
    if (P.adv) { P.adv = false; const sc = S0(), D = sc.hud.modal === 'dialog' ? sc.hud.metrics().dialog : null; if (D && D.choices) P.choose(); else if (D) sc.hud.advanceDialog(); g.tick(1 / 60); }
    for (let i = 0; i < max; i++) {
      const sc = S0(), H = sc.host; P.n++;
      if (!v.ready || !sc.sim) { g.tick(1 / 60); return { s: 'load' }; }
      const D = sc.hud.modal === 'dialog' ? sc.hud.metrics().dialog : null, key = D ? H.seen.length + '|' + D.page : null;
      if (D && key !== P.key) { P.key = key; P.wait = cfg.fast || Math.round((D.total / 38 + 1.3 * cfg.pace) * 60); }
      if (D && --P.wait <= 0) { P.draw(); const m = cfg.fast ? null : P.measure(); P.adv = true; return { s: 'page', m }; }
      if (cfg.skip && sc.host.dir.mode === 'film' && sc.host.shotLock) { P.ft = (P.ft ?? 0) + 1; if (P.ft === cfg.skip) { P.sk = (P.sk ?? 0) + 1; return { s: 'tap' }; } } else P.ft = 0;
      g.tick(1 / 60);
      if (sc.hud.modal === 'end') return { s: 'idle' };
      if (cfg.strip && P.n % cfg.strip === 0) { P.draw(); return { s: 'strip' }; }
      if (P.idle()) { if (++P.still > 50) return { s: 'idle' }; } else P.still = 0;
    }
    return { s: 'more' };
  };
  P.still = 0;
  P.choose = () => { const sc = S0(), g0 = sc.hud.metrics().dialog.cards, r = g0?.rects?.[0] ?? g0?.cards?.[0] ?? null; if (r) { sc.hud.tapDialog?.(r.x + 5, r.y + 5); } window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter' })); g.tick(1 / 60); g.tick(1 / 60); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Enter', key: 'Enter' })); g.tick(1 / 60); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter' })); g.tick(1 / 60); g.tick(1 / 60); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Enter', key: 'Enter' })); };
  P.measure = () => {
    const sc = S0(), gl = sc.glr.gl, Wv = g.viewW, Hv = g.viewH, sim = sc.sim, h = sim.hero, H = sc.host, L = H.seen.filter((q) => q[0] === 'line').pop() ?? ['', '', ''], d = H.dir?.d, box = sc.hud.metrics().dialog?.box ?? null, who = d?.who ?? P.who?.() ?? '';
    const c = sc.cam, o = { who: who || L[1], name: L[1], text: String(L[2]).replace(/\n/g, ' '), kind: H.dir ? (H.dir.mode === 'film' ? 'film' : H.dir.free ? H.dir.kind : 'play') : 'old', shot: !!H.shot, thought: /^\(/.test(L[2]), box: box ? +(box.y / Hv).toFixed(2) : 0, dist: 0, eye: [c.px, c.py, c.pz].map(Math.round), fwd: [c.fx, c.fy, c.fz].map((q) => +q.toFixed(2)) };
    const NM = { 카엘: 'kael' }, p = (who === 'kael' || L[1] === '카엘') ? { a3: sc.heroA, x: h.x, y: h.y, z: h.z } : sc.people.list.find((q) => q.on && (q.id === who || (!who && q.name === L[1]))) ?? (() => { const e = sim.enemies.find((q) => q.def?.boss && q._a3 && !q.dead); return e && /여왕/.test(L[1]) ? { a3: e._a3, x: e.x, y: e.y, z: e.z } : null; })();
    if (p) {
      const hgt = p.a3.height, w = p.a3.rig.boneWorld('head'), hy = p.y + (w ? w[13] * p.a3.scale + 7 : hgt * 0.9), pf = sc.project(p.x, p.y, p.z, {}), pt = sc.project(p.x, p.y + hgt, p.z, {}), ph = sc.project(p.x, hy, p.z, {});
      o.tall = Math.round(pf.y - pt.y); o.pct = +((pf.y - pt.y) / Hv).toFixed(2); o.head = [+(ph.x / Wv).toFixed(2), +(ph.y / Hv).toFixed(2)]; o.w = Math.round(ph.w); o.inside = ph.w > 0 && ph.x > 20 && ph.x < Wv - 20 && ph.y > Hv * 0.05 && ph.y < Hv; o.under = !!box && ph.y > box.y - 6;
      const grab = () => { sc._gl(Wv, Hv, 1, false); gl.bindFramebuffer(gl.FRAMEBUFFER, null); const W = gl.drawingBufferWidth, hh = gl.drawingBufferHeight, r = 15 * sc.focal / ph.w, x0 = Math.max(0, Math.floor((ph.x - r) * W / Wv)), x1 = Math.min(W, Math.ceil((ph.x + r) * W / Wv)), y0 = Math.max(0, Math.floor(hh - (ph.y + r) * hh / Hv)), y1 = Math.min(hh, Math.ceil(hh - (ph.y - r) * hh / Hv)), ww = x1 - x0, h2 = y1 - y0; if (ww < 2 || h2 < 2) return null; const px = new Uint8Array(ww * h2 * 4); gl.readPixels(x0, y0, ww, h2, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
      if (o.inside) {   // the head's own square: the picture, without him, with him before everything
        const hid = sc._heroHid; sc._heroHid = false; const A = grab(); p.a3.draw = () => {}; const B = grab(); p.a3.draw = function (cr, M) { gl.depthRange(0, 0.01); Object.getPrototypeOf(this).draw.call(this, cr, M); gl.depthRange(0, 1); }; const C = grab(); delete p.a3.draw; let full = 0, vis = 0, lum = 0;
        if (A && B && C) for (let i = 0; i < A.length; i += 4) if (Math.abs(C[i] - B[i]) + Math.abs(C[i + 1] - B[i + 1]) + Math.abs(C[i + 2] - B[i + 2]) > 30) { full++; lum += C[i] * 0.3 + C[i + 1] * 0.59 + C[i + 2] * 0.11; const dc = Math.abs(C[i] - B[i]) + Math.abs(C[i + 1] - B[i + 1]) + Math.abs(C[i + 2] - B[i + 2]), da = Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]); if (da > dc * 0.4) vis++;   /* (a lamp's glow over him is not a cover) */ }
        o.seen = full ? +(vis / full).toFixed(2) : 0; o.lum = full ? Math.round(lum / full) : 0; sc._heroHid = hid; sc._gl(Wv, Hv, 1, false);
      }
    }
    return o;
  };
}
const S = {   // scene -> [the save, what is pressed]
  opening: [() => null, async () => ''], firstbell: [() => after('ev_opening'), () => P('trig', 'bell.toll')],
  knock: [() => before('ev_street_knock'), () => P('emit', 'group.clear', { group: 'st_a' })], door: [() => after('ev_street_knock'), async () => (await P('beside', 'trapped_door', -40)) || P('use')],
  square: [() => before('ev_square_clear'), async () => { await P('beside', 'sera'); await P('fell', 'sq'); return ''; }],
  church: [() => before('ev_church_arrive'), () => P('trig', 'church.arrive')], marta: [() => after('ev_church_arrive'), async () => (await P('beside', 'marta')) || P('use')], alberto: [() => after('ev_church_arrive'), async () => (await P('beside', 'alberto')) || P('use')], sera: [() => after('ev_church_arrive'), async () => (await P('beside', 'sera')) || P('use')], wounded: [() => after('ev_church_arrive'), async () => (await P('beside', 'wounded')) || P('use')], rook: [() => after('ev_church_arrive'), async () => (await P('beside', 'rook')) || P('use')],
  sight: [() => after('ev_first_bell'), () => P('trig', 'tutorial.guard')], sight2: [() => before('ev_past_street'), () => P('trig', 'past.street')], sight3: [() => before('ev_keeper_greets'), async () => { if ((await P('area')) !== 'graveyard_now') await P('travel', 'graveyard_now', 'from_eshville'); return ''; }],
  towerin: [() => before('ev_tower_enter'), async () => ''],
  tower: [() => before('ev_tower_top'), () => P('trig', 'tower.top', 'elise')], crack: [() => after('ev_tower_top'), async () => { await P('beside', 'elise', -120); await P('fell', 'tower_bats'); return ''; }],
  wake: [() => before('ev_past_wake'), async () => ''], street: [() => before('ev_past_street'), () => P('trig', 'past.street')], stclear: [() => before('ev_past_street_clear'), () => P('emit', 'group.clear', { group: 'st_p' })],
  table: [() => before('ev_table'), async () => (await P('beside', 'edmund')) || P('use')], knot: [() => before('ev_knot'), async () => (await P('beside', 'edmund')) || P('use')], smithpast: [() => before('ev_smithy_past'), async () => (await P('beside', 'hadwin1')) || P('use')],
  stall: [() => after('ev_smithy_past'), async () => (await P('beside', 'stallkeeper')) || P('use')], lotte: [() => after('ev_smithy_past'), async () => (await P('beside', 'lotte')) || P('use')], farmer: [() => after('ev_smithy_past'), async () => (await P('beside', 'farmer')) || P('use')],
  bellfirst: [() => before('ev_bell_first'), () => P('ring', null)], smithnow: [() => before('ev_smithy_now'), async () => (await P('beside', 'smithy_door', -40)) || P('use')],
  keeper: [() => before('ev_keeper_greets'), async () => { if ((await P('area')) !== 'graveyard_past') { await P('travel', 'graveyard_past', 'from_eshville'); for (let i = 0; i < 80; i++) if ((await run(60)) === 'idle' && (await P('area')) === 'graveyard_past') break; } return P('trig', 'keeper.greets'); }], grave: [() => before('ev_edmund_grave'), () => P('trig', 'grave.edmund')], hang: [() => before('ev_hang_bell'), async () => (await P('beside', 'road_bell')) || P('use')],
  coffins: [() => before('ev_oss_coffins'), () => P('trig', 'oss.coffins')], lamp: [() => before('ev_oss_lamp'), () => P('trig', 'oss.lamp')], riddle: [() => before('ev_oss_riddle'), async () => (await P('beside', 'oss_riddle')) || P('use')],
  queen: [() => before('ev_boss_intro'), () => P('putY', 600, 3150, 0)], sent: [() => before('ev_boss_sent'), () => P('emit', 'boss.phase', { phase: 'sent' })],
  asleep: [() => after('ev_boss_sent'), async () => { await P('ring', 'bell_arena'); for (let i = 0; i < 60; i++) { const s = await run(60); if (s === 'idle') break; } await P('putY', 600, 3760, 0); return P('use'); }],
  keepers: [() => { const o = JSON.parse(after('ev_elise_wake')), q = o.story; delete q.flags.keepers_promised; q.done = q.done.filter((x) => x !== 'ev_keepers'); q.objective = 'to_lotte'; delete q.seen['keepers.found']; delete q.seen['keepers.promise']; return JSON.stringify(o); }, async () => ''], ending: [() => after('ev_keepers'), () => P('ring', null)],
};
// PIECE 2 (CAST, round 3): --piece 2 = these talks of chapter 2 instead, each from a save made here (chapter 1 done, the flags named, every other beat of chapter 2 told already); --faces = the busts of chapter 2 shown as the people table will name them
if (Number(args.piece ?? 1) === 2) {
  const { makeStory } = await import('../../src/v2/data/index.js'), EV = makeStory(2).EVENTS.filter((e) => /^ev4_/.test(e.id) && !JSON.stringify(e.steps ?? []).includes('["end"')).map((e) => e.id), BASE = JSON.parse(fs.readFileSync(new URL('./fixtures/saves_p2/_src_084_ev_ending_home.json', import.meta.url), 'utf8')).save;
  const at = (area, x, z, open = [], off = []) => () => { const o = JSON.parse(JSON.stringify(BASE)), q = o.story, era = area.endsWith('_past') ? 'past' : 'now'; for (const f of ['p2_open', 'crossed', 'bridge_bell', 'gate_held', 'met_agnes', 'sera_joined', 'ghosts_seen', 'shutter_n', 'shutter_s', 'lantern_left']) if (!off.includes(f)) q.flags[f] = true; for (const f of off) delete q.flags[f];
    q.done.push(...EV.filter((i) => !open.includes(i))); q.area = o.area = area; q.era = o.era = era; o.spawn = q.spawn = null; o.ch.card = true; o.pos = { x, z, y: 0, face: [0, 1] }; return JSON.stringify(o); };
  const talk = (id) => async () => (await P('beside', id)) || P('use');
  for (const k in S) delete S[k];
  Object.assign(S, {
    watch: [at('rosehill_past', 640, 900), talk('sister_watch')], gate: [at('rosehill_past', 650, 1880, ['ev4_gate_held'], ['met_agnes']), () => P('emit', 'group.clear', { group: 'gate_corpses' })], court: [at('convent_past', 620, 520), talk('agnes')], cart: [at('convent_past', 960, 560), talk('sister_cart')], cat: [at('convent_past', 1640, 960), talk('sister_cat')],
    ward: [at('convent_past', 3890, 1160), talk('sister_ward')], young: [at('convent_past', 8130, 1150), talk('sister_young')], case: [at('convent_past', 6400, 1180, ['ev4_case_past'], ['lantern_left']), async () => (await P('beside', 'case')) || P('use')], supper: [at('convent_past', 7700, 1100, ['ev4_table_past']), () => P('trig', 'table.past')],
  });
}
let page = null, errors = [], DEV = '';
const P = (n, ...a) => page.evaluate(([n, a]) => window.__st[n](...a), [n, a]);
const run = async (n) => { const r = await P('run', n); if (r.s === 'load') await page.waitForTimeout(200); return r.s; };
const rows = [], cuts = [];
for (DEV of DEVS) for (const id of Object.keys(S)) {
  if (ONLY && !ONLY.includes(id)) continue;
  const ctx = await browser.newContext({ ...contextOptions(DEV) }); page = await ctx.newPage(); page.on('pageerror', (e) => { errors.push(`${DEV}/${id}: ${String(e).slice(0, 200)}`); console.log('PAGE ERROR', String(e).slice(0, 300)); }); page.on('console', (m) => { if (m.type() === 'error' && /v2g|stage/.test(m.text())) { errors.push(`${DEV}/${id}: ${m.text().slice(0, 200)}`); console.log('ERR', m.text().slice(0, 400)); } });
  try {
    const save = S[id][0](); await page.addInitScript((s) => { try { if (sessionStorage.getItem('__s')) return; sessionStorage.setItem('__s', '1'); if (s) localStorage.setItem('bn.v2.save', s); else localStorage.removeItem('bn.v2.save'); } catch { /* */ } }, save);
    await page.goto(`http://localhost:${port}/index.html?scene=v2g&v2auto=0&v2res=${RES}${args.piece ? '&piece=' + args.piece : ''}`);
    await page.waitForFunction(() => window.__v2?.id === 'g' && (window.__v2.ready || window.__v2.error), null, { timeout: 120000 }); await page.waitForFunction(() => window.__v2?.stats?.hud === 'ui', null, { timeout: 30000 }).catch(() => {});
    if (args.faces) await page.evaluate(() => { const q = window.__v2.scene.host.STORY.PEOPLE, F = { agnes: 'agnes', sister_watch: 'nun', sister_ward: 'nun', sister_young: 'nun_young', elsebeth: 'elsebeth', camilla: 'camilla' }; for (const k in F) if (q[k]) q[k].portrait = F[k]; });
    await page.evaluate(install, { strip: STRIP, fast: FAST, pace: PACE, skip: SKIP });
    const auto = ['opening', 'towerin', 'wake', 'keepers'].includes(id);
    if (!auto) for (let i = 0; i < 40 && (await run(60)) !== 'idle'; i++); await page.evaluate(() => { window.__st.still = 0; window.__st.key = null; });
    if (args.debug) console.log(await page.evaluate(() => { const sc = window.__v2.scene; return JSON.stringify({ area: sc.area?.id, h: [sc.sim.hero.x, sc.sim.hero.z], calm: sc.people.calm, err: String(window.__v2.error ?? ''), L: sc.people.list.map((p) => [p.id, p.on, p.x, p.z]), t: sc.people.target?.id ?? null, modal: sc.hud.modal ?? null }); }));
    const err = await S[id][1](); if (err && typeof err === 'string') console.log(`     ${id}: ${err}`);
    let taps = 0; const dir = `${OUT}/${DEV}`; fs.mkdirSync(`${dir}/${id}`, { recursive: true }); let n = 0, f = 0, idle = 0;
    for (let i = 0; i < 1400; i++) {
      const r = await P('run', 90);
      if (r.s === 'load') { await page.waitForTimeout(150); continue; }
      if (r.s === 'strip') { await page.screenshot({ path: `${dir}/${id}/f${String(++f).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 80 }); continue; }
      if (r.s === 'page' && r.m) { const m = r.m; n++; rows.push({ dev: DEV, scene: id, n, ...m }); await page.screenshot({ path: `${dir}/${id}_${String(n).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 85 }); console.log(`${DEV === 'phone2' ? 'ph' : 'fo'} ${id.padEnd(9)} ${String(n).padStart(2)} ${m.kind.padEnd(5)} ${String(m.who).padEnd(13)} tall ${String(m.tall ?? '-').padStart(4)} ${String(m.pct ?? '-').padStart(4)} head ${(m.head ?? ['-']).join(',')} seen ${m.seen ?? '-'} lum ${m.lum ?? '-'}${m.inside === false ? ' OUTSIDE' : ''}${m.under ? ' UNDER-BOX' : ''}  ${m.text.slice(0, 34)}`); }
      if (r.s === 'tap') { const b = page.viewportSize(); taps++; await page.touchscreen.tap(b.width * 0.5, b.height * 0.35); continue; }   // (a real touch on the picture)
      if (r.s === 'idle' && ++idle > (n || auto ? 0 : 3)) break;
    }
    for (const l of await page.evaluate(() => window.__v2.scene.host.dir.log).catch(() => [])) cuts.push([DEV, id, ...l]);
    if (FAST || SKIP) { for (let i = 0; i < 8; i++) await run(60); const e = await page.evaluate(() => { const sc = window.__v2.scene, H = sc.host; return { mode: H.dir.mode, busy: !!H.st.busy, locks: !!H.locks(), shot: H.shot, modal: sc.hud.modal ?? null }; }).catch((x) => ({ err: String(x).slice(0, 160) })); console.log(`end ${id}: taps ${taps} ${JSON.stringify(e)}`); if (e.err || ((e.locks || e.busy) && e.modal !== 'end') || e.mode === 'talk' || e.mode === 'film') errors.push(`${DEV}/${id}: left in ${JSON.stringify(e)}`); }
  } catch (e) { errors.push(`${DEV}/${id}: ${String(e.message ?? e).slice(0, 200)}`); console.log('STOP', id, String(e.message ?? e).slice(0, 300)); }
  await ctx.close();
}
const file = `${OUT}/stage.json`; let old = [], oc = []; try { old = JSON.parse(fs.readFileSync(file, 'utf8')).rows.filter((r) => !rows.some((q) => q.scene === r.scene && q.dev === r.dev)); oc = (JSON.parse(fs.readFileSync(file, 'utf8')).cuts ?? []).filter((r) => !cuts.some((q) => q[0] === r[0] && q[1] === r[1])); } catch { /* first */ }
fs.writeFileSync(file, JSON.stringify({ rows: [...old, ...rows], cuts: [...oc, ...cuts], errors }, null, 1));
const sp = rows.filter((r) => r.tall !== undefined), cl = sp.filter((r) => ['over', 'close', 'near', 'side'].includes(r.kind));
console.log(`${rows.length} pages, ${sp.length} with a body: ${sp.filter((r) => r.pct >= 0.333).length} a third of the picture or taller, ${sp.filter((r) => !r.inside).length} heads outside, ${sp.filter((r) => r.under).length} under the box, ${sp.filter((r) => (r.seen ?? 1) < 0.75).length} covered, ${cl.length} near pictures, ${rows.filter((r) => r.kind === 'play').length} the play picture; page errors ${errors.length}`);
await browser.close(); srv.close?.(); process.exit(errors.length ? 1 : 0);
