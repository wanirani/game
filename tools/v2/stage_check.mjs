// The pictures of every dialogue, page by page (docs/v2/ENGINE_API.md 8, src/v2/game/stagecam.js): a story scene is played from a save of the chapter bot at a reader's
// pace, every page is drawn when it has been read and measured: how tall the speaker is, where his head stands, whether the dialogue box or a thing of the world covers it.
//   node tools/v2/stage_check.mjs --saves <dir of chapter_audit saves> --out <dir> [--devices fold_open,phone2] [--only church,table,…] [--res 0.5] [--strip 12] [--pace 1]
//   --strip n: also a picture every n ticks (12 = 0.2 s) -> <out>/<device>/<scene>/f####.jpg   ·   --live n: draws every n ticks without a picture (bodies nobody draws do not move: without it a page is measured on the pose it began with)   ·   --fast n: a press every n ticks instead of reading   ·   --skip n: each film is skipped n ticks after it began
//   --cams <file.json>: { "hang_01": [[eye x, y, z, look x, y, z, near], …] }: the same page drawn from other places as well -> <scene>_<nn>_c<k>.jpg, and where everybody stands
//   --ground 1: on every page also: what carries each body that is seen (lib_ground.mjs); somebody who hangs in the air or stands in the ground is named, and the run fails
//   --talks 1: every variant of every line of the story (signs, doors, villagers, thoughts, the words after a fall), see further down
//   --piece 2: every talk and film of chapter 2, one scene a row of p2_events.js (named without ev4_), from the saves of chapter4_beats / of VERIFY3's walk
//   --piece 4: the same for chapter 5 (p4_events.js, named without ev6_); says so when there is no row yet
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
import { ground, hangs } from './lib_ground.mjs';
import { askPiece, nothingYet } from './sheet_pieces.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => { if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]); return a; }, []));
if (args.help || typeof args.out !== 'string') { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter((l, i, L) => l.startsWith('//') && i < L.findIndex((q) => q.startsWith('import'))).map((l) => l.slice(3)).join('\n')); process.exit(args.help ? 0 : 2); }
const PIECE = askPiece(args.piece), PIECE2 = PIECE >= 2;
if (PIECE === 4 && !args.talks && !(await import('../../src/v2/data/p4_events.js')).P4_EVENTS.length) { nothingYet('stage_check', 'no sequence', 'src/v2/data/p4_events.js'); process.exit(0); }
const DIR = String(args.saves ?? '/tmp/claude-0/v3d/verify1/chapter/saves').split(',')[0], OUT = String(args.out), DEVS = String(args.devices || 'fold_open').split(','), ONLY = args.only ? String(args.only).split(',') : null, RES = Number(args.res ?? 0.5), STRIP = Number(args.strip ?? 0), FAST = Number(args.fast ?? 0), SKIP = Number(args.skip ?? 0), PACE = Number(args.pace ?? 1);
fs.mkdirSync(OUT, { recursive: true });
const CAMS = args.cams ? JSON.parse(fs.readFileSync(String(args.cams), 'utf8')) : {};
// two makers of saves: the chapter bot counts them in the name (087_ev_opening.json); the row runner of chapter 5 (chapter5_beats.mjs) names them by the row and keeps the count inside
const LIST = fs.readdirSync(DIR), NUM = /^\d+_.*\.json$/, ROWS = LIST.some((f) => NUM.test(f)) ? null : new Map(LIST.filter((f) => /^ev\d*_.*\.json$/.test(f)).map((f) => [f, JSON.parse(fs.readFileSync(`${DIR}/${f}`, 'utf8')).n ?? 0]));
const FILES = ROWS ? [...ROWS.keys()].sort((p, q) => ROWS.get(p) - ROWS.get(q)) : LIST.filter((f) => NUM.test(f)).sort(), idOf = (f) => f.replace(/^\d+_/, '').replace(/\.json$/, '');
const saveIn = (p) => { const o = JSON.parse(fs.readFileSync(p, 'utf8')); const q = o.save ?? o; return typeof q === 'string' ? q : JSON.stringify(q); }, read = (f) => saveIn(`${DIR}/${f}`);
const after = (id) => read(FILES.filter((x) => idOf(x) === id).pop()), before = (id) => { const i = FILES.findIndex((x) => idOf(x) === id); return i < 1 && ROWS ? saveIn('tools/v2/fixtures/saves_p2/e_card_r2_open.json') : read(FILES[i - 1]); };   // (before the first row of chapter 5: the end of chapter 2)
const port = 9100 + Math.floor(Math.random() * 600), srv = await start(port);
const HANG = []; let WEIGHED = 0;
async function weigh(page, id, n) {
  if (!(await page.evaluate(() => !!window.__ground))) await ground(page);
  const R = await page.evaluate(() => {
    const { sc, one, out } = window.__ground(), D = sc.host?.dir;
    for (const p of sc.people.list) if (p.on && p.vis) one(p.id, p.a3); for (const o of sc.still?.list ?? []) if (o.on) one(o.id, o.a3); if (sc.heroA && !(D && D.hideHero)) one('hero', sc.heroA); return out;
  }).catch((e) => { console.log('     ground: ' + String(e.message).slice(0, 160)); return []; });
  for (const r of R) { WEIGHED++; if (hangs(r)) { HANG.push([id, n, r.id]); console.log(`     HANGS ${id}_${String(n).padStart(2, '0')} ${JSON.stringify(r)}`); } }
}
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
  P.go2 = (on, m) => {   // chapter 2: put him there and let it happen
    const sc = S0(); let r = '';
    if (on === 'trigger') return P.trig(m.event);
    if (on === 'talk') { const p = sc.people.list.find((q) => q.def?.talk === m.talk); if (!p) return 'nobody says ' + m.talk; return P.beside(p.id) || P.use(); }
    if (on === 'interact') { const d = sc.area.interact.find((q) => q.event === m.event && (!m.id || q.id === m.id)); if (!d) return 'no spot ' + m.event; r = P.beside(d.id, -44); sc.emit('interact', { id: d.id, kind: d.kind, event: d.event ?? null, data: d.data ?? null, locked: d.locked ?? null, spot: d, ring: 'long' }); return r; }
    if (on === 'group.clear') { const e = sc.sim.enemies.find((q) => q.group === m.group); if (e) { P.putY(e.x + 60, e.z - 40, e.y); P.fell(m.group); } P.tick(4); if (!sc.host.st.busy) P.emit(on, m); return ''; }
    if (on === 'section.enter') { const s = sc.area.stage.sections.find((q) => q.id === m.id); if (s && sc._secId !== m.id) { for (let x = s.x0 + 110; x < s.x1; x += 60) for (const f of [0.5, 0.35, 0.65]) { const z = s.z0 + (s.z1 - s.z0) * f; if (sc._spotOk({ x, z, y: 0 })) { P.putY(x, z, 0); P.tick(4); if (!sc.host.st.busy) P.emit(on, m); return ''; } } } P.emit(on, m); return ''; }
    P.emit(on, m ?? {}); return '';
  };
  /** --talks: he stands where this line is said */
  let W0 = false;   // a step of the story says it (not only a person)
  P.stand = (id, W) => { let r = ''; W0 = W.length > 1 || W[0][2] === 1; for (const [on, m] of W) { r = P.stand1(id, on, m); if (r === '') return ''; } return r; };
  P.stand1 = (id, on, m) => {
    const sc = S0(), A = sc.area; let p = sc.people.list.find((q) => q.def?.talk === id && q.on !== false); if (p) { const r = P.beside(p.id); P.who1 = p.id; return r; }
    if (on === 'talk') { p = sc.people.list.find((q) => q.def?.talk === m.talk); if (p) { P.who1 = p.id; return P.beside(p.id); } }
    const d = A.interact.find((q) => q.event === m?.event && (!m.id || q.id === m.id) && (m['data.grave'] === undefined || q.data?.grave === m['data.grave'])); if (d) return P.beside(d.id, -44);
    if ((A.triggers ?? []).some((q) => q.event === m?.event)) return P.trig(m.event);
    const x = (A.exits ?? []).find((q) => q.id === m?.id);
    if (x) {   // before the shut gate (lockAt) or the way out, on the side he comes from: the nearest of its four sides to where one enters this area
      const q = x.lockAt ?? x, w = A.spawns?.default ?? { x: 0, z: 0 }, L = []; for (const d of [40, 56, 80, 110]) L.push([(q.x0 + q.x1) / 2, q.z0 - d], [(q.x0 + q.x1) / 2, q.z1 + d], [q.x0 - d, (q.z0 + q.z1) / 2], [q.x1 + d, (q.z0 + q.z1) / 2]);
      const ok = L.filter(([a, b]) => sc._spotOk({ x: a, z: b, y: x.y ?? 0 })).sort((a, b) => Math.hypot(a[0] - w.x, a[1] - w.z) - Math.hypot(b[0] - w.x, b[1] - w.z)); if (!ok.length) return 'no place at the exit'; P.putY(ok[0][0], ok[0][1], x.y ?? 0); return '';
    }
    if (on === 'section.enter' || on === 'group.clear' || on === 'bell.echo') return P.go2(on, m ?? {});
    if (on === null && !W0) return 'nobody says it here';
    return ['area.enter', 'hero.respawn', 'boss.phase', 'bell.held', 'play.bossBind'].includes(on) || on === null ? '' : 'no place for ' + on;
  };
  P.speak = (id) => { const sc = S0(); if (sc.hud.modal === 'dialog' || sc.host.st.busy) return ''; if (P.who1) { const w = P.who1; P.who1 = null; if (P.use() === '' && (sc.hud.modal === 'dialog' || sc.host.st.busy)) return ''; } sc.host.st.talk(id); P.tick(1); return ''; };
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
      if (cfg.strip && P.n % cfg.strip === 0) { P.draw(); return { s: 'strip' }; } if (cfg.live && P.n % cfg.live === 0) P.draw();
      if (P.idle()) { if (++P.still > 50) return { s: 'idle' }; } else P.still = 0;
    }
    return { s: 'more' };
  };
  P.still = 0;
  P.choose = () => { const sc = S0(), g0 = sc.hud.metrics().dialog.cards, r = g0?.rects?.[0] ?? g0?.cards?.[0] ?? null; if (r) { sc.hud.tapDialog?.(r.x + 5, r.y + 5); } window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter' })); g.tick(1 / 60); g.tick(1 / 60); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Enter', key: 'Enter' })); g.tick(1 / 60); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter' })); g.tick(1 / 60); g.tick(1 / 60); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Enter', key: 'Enter' })); };
  P.measure = () => {
    const sc = S0(), gl = sc.glr.gl, Wv = g.viewW, Hv = g.viewH, sim = sc.sim, h = sim.hero, H = sc.host, L = H.seen.filter((q) => q[0] === 'line').pop() ?? ['', '', ''], d = H.dir?.d, box = sc.hud.metrics().dialog?.box ?? null, who = d?.who ?? P.who?.() ?? '';
    const c = sc.cam, o = { who: who || L[1], name: L[1], text: String(L[2]).replace(/\n/g, ' '), kind: H.dir ? (H.dir.mode === 'film' ? 'film' : H.dir.free ? H.dir.kind : 'play') : 'old', shot: !!H.shot, thought: /^\(/.test(L[2]), box: box ? +(box.y / Hv).toFixed(2) : 0, dist: 0, eye: [c.px, c.py, c.pz].map(Math.round), fwd: [c.fx, c.fy, c.fz].map((q) => +q.toFixed(2)) };
    const NM = { 카엘: 'kael' }, p = (who === 'kael' || L[1] === '카엘') ? (H.dir?.seat?.on ? { a3: sc.heroA, x: H.dir.seat.x, y: H.dir.seat.y, z: H.dir.seat.z } : { a3: sc.heroA, x: h.x, y: h.y, z: h.z }) : sc.people.list.find((q) => q.on && (q.id === who || (!who && q.name === L[1]))) ?? (() => { const e = sim.enemies.find((q) => q.def?.boss && q._a3 && !q.dead); return e && (/여왕/.test(L[1]) || e.kid === who) ? { a3: e._a3, x: e.x, y: e.y, z: e.z } : null; })();
    if (p) {
      const hgt = p.a3.height, w = p.a3.rig.boneWorld('head'), hy = p.y + (w ? w[13] * p.a3.scale + 7 : hgt * 0.9), pf = sc.project(p.x, p.y, p.z, {}), pt = sc.project(p.x, p.y + hgt, p.z, {}), ph = sc.project(p.x, hy, p.z, {});
      o.tall = Math.round(pf.y - pt.y); o.pct = +((pf.y - pt.y) / Hv).toFixed(2); o.head = [+(ph.x / Wv).toFixed(2), +(ph.y / Hv).toFixed(2)]; o.w = Math.round(ph.w); o.inside = ph.w > 0 && ph.x > 20 && ph.x < Wv - 20 && ph.y > Hv * 0.05 && ph.y < Hv; o.under = !!box && ph.y > box.y - 6;
      const grab = () => { sc._gl(Wv, Hv, 1, false); gl.bindFramebuffer(gl.FRAMEBUFFER, null); const W = gl.drawingBufferWidth, hh = gl.drawingBufferHeight, r = 15 * sc.focal / ph.w, x0 = Math.max(0, Math.floor((ph.x - r) * W / Wv)), x1 = Math.min(W, Math.ceil((ph.x + r) * W / Wv)), y0 = Math.max(0, Math.floor(hh - (ph.y + r) * hh / Hv)), y1 = Math.min(hh, Math.ceil(hh - (ph.y - r) * hh / Hv)), ww = x1 - x0, h2 = y1 - y0; if (ww < 2 || h2 < 2) return null; const px = new Uint8Array(ww * h2 * 4); gl.readPixels(x0, y0, ww, h2, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
      if (o.inside) {   // the head's own square: the picture, without him, with him before everything
        const hid = sc._heroHid; sc._heroHid = false; const own = Object.prototype.hasOwnProperty.call(p.a3, 'draw') ? p.a3.draw : null, A = grab(); p.a3.draw = () => {}; const B = grab(); p.a3.draw = function (cr, M) { gl.depthRange(0, 0.01); Object.getPrototypeOf(this).draw.call(this, cr, M); gl.depthRange(0, 1); }; const C = grab(); delete p.a3.draw; if (own !== null) p.a3.draw = own; let full = 0, vis = 0, lum = 0;
        if (A && B && C) for (let i = 0; i < A.length; i += 4) if (Math.abs(C[i] - B[i]) + Math.abs(C[i + 1] - B[i + 1]) + Math.abs(C[i + 2] - B[i + 2]) > 30) { full++; lum += C[i] * 0.3 + C[i + 1] * 0.59 + C[i + 2] * 0.11; const dc = Math.abs(C[i] - B[i]) + Math.abs(C[i + 1] - B[i + 1]) + Math.abs(C[i + 2] - B[i + 2]), da = Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]); if (da > dc * 0.4) vis++;   /* (a lamp's glow over him is not a cover) */ }
        o.seen = full ? +(vis / full).toFixed(2) : 0; o.lum = full ? Math.round(lum / full) : 0; sc._heroHid = hid; sc._gl(Wv, Hv, 1, false);
      }
    }
    try { o.free = H.dir?.seen?.() ?? null; } catch (e) { o.free = String(e); }   // MEND 2: what of him is behind bars, beams, wall tops: [head, breast, hips, legs] in %, clut = near things in the picture
    // everyone who takes part: how tall in the picture, is the whole head in it, are both hands (S2: a head cut at the picture's edge or a hand under it is not "inside")
    o.cast = (H.dir?.cast ?? []).map((b) => {
      const k = b.a3.scale, q = b.a3, at = (n) => { const w = q.rig.boneWorld(n); if (!w) return null; const X = w[12] * k, Y = w[13] * k, Z = w[14] * k; return sc.project(b.x - q.dz * X + q.dx * Z, b.y + Y, b.z + q.dx * X + q.dz * Z, {}); };
      const top = (box ? box.y : Hv * 0.93), inn = (p, r) => !!p && p.w > 0 && p.x > r && p.x < Wv - r && p.y > Hv * 0.06 + r * 0.6 && p.y < Hv - r, hd = at('head'), l = at('handL'), R = at('handR'), r0 = hd && hd.w > 0 ? 13 * sc.focal / hd.w : 0, f = sc.project(b.x, b.y, b.z, {}), t = sc.project(b.x, b.y + q.height, b.z, {});
      return { id: b.id, pct: +((f.y - t.y) / Hv).toFixed(2), head: inn(hd, r0), low: !!hd && hd.y > top, hands: inn(l, 3) && inn(R, 3) };
    });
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
if (PIECE2) {   // chapter 2: every row of its table that shows a picture or says a line; the save before it, and he is put where he would stand
  for (const k of Object.keys(S)) delete S[k];
  const E = PIECE === 4 ? (await import('../../src/v2/data/p4_events.js')).P4_EVENTS : (await import('../../src/v2/data/p2_events.js')).P2_EVENTS, says = (L) => (L ?? []).some((s) => s[0] === 'say' || s[0] === 'camera' || (s[0] === 'if' && (says(s[2]) || says(s[3]))));
  const ALT = { ev4_ward_names: 'ev4_maids_clear', ev4_door_wood: 'ev4_stilled_free', ev4_talk_elise: 'ev4_open', ev4_talk_hadwin: 'ev4_temper_home', ev4_talk_alberto: 'ev4_open', ev4_talk_edmund: 'ev4_open', ev4_ring_line: 'ev4_bridge_mid', ev4_court_past: 'ev4_gate_held', ev4_prop: 'ev4_table_past', ev4_maid_past_clear: 'ev4_table_past', ev4_ward_clear: 'ev4_ward_burst', ev4_bride_face: 'ev4_bride_intro' }, have = (id) => FILES.some((x) => idOf(x) === id);
  for (const e of E) {
    if (!says(e.steps) || !e.on) continue; const id = e.id.replace(/^ev[46]_/, ''), base = ALT[e.id] && have(ALT[e.id]) ? () => after(ALT[e.id]) : e.id === 'ev4_open' ? () => { const o = JSON.parse(fs.readFileSync('tools/v2/fixtures/saves_p2/b_dismissed.json', 'utf8')), s = o.save ?? o; return typeof s === 'string' ? s : JSON.stringify(s); } : have(e.id) ? () => before(e.id) : null; if (!base) { console.log('     no save for ' + e.id); continue; }
    const era = [...(e.if ?? [])].find((c) => c.startsWith('era:'))?.slice(4);
    S[id] = [base, async () => { if (e.on === 'area.enter') { await P('travel', e.match.area, null); return ''; } if (era) { const a = await P('area'); if (!a.endsWith('_' + era)) { await P('travel', a.replace(/_(now|past)$/, '_' + era), null); for (let i = 0; i < 80; i++) if ((await run(60)) === 'idle' && (await P('area')).endsWith('_' + era)) break; } } if (e.on === 'section.enter' && have(e.id)) { const o = JSON.parse(after(e.id)), to = o.area ?? o.areaId; if (to && to !== (await P('area')) && !e.steps.some((s) => s[0] === 'gotoArea')) { await P('travel', to, null); for (let i = 0; i < 80; i++) if ((await run(60)) === 'idle' && (await P('area')) === to) break; } } if (PIECE === 4 && have(e.id)) {   // chapter 5: where the walk stood when it saved this row (a save wakes at its last bell, which may be another area)
        const o = JSON.parse(after(e.id)), at = o.pos; if (o.area && o.area !== (await P('area'))) { await P('travel', o.area, null); for (let i = 0; i < 80; i++) if ((await run(60)) === 'idle' && (await P('area')) === o.area) break; } if (at && e.on !== 'group.clear' && !(e.on === 'section.enter')) await P('putY', at.x, at.z, at.y ?? 0);
        if (e.on === 'trigger') { const r = await P('go2', e.on, e.match); if (r) await P('emit', 'trigger', e.match); return ''; }
      } return P('go2', e.on, e.match ?? null); }];
  }
}
// ───────── --talks: every variant of every line of the story, said at its place (signs, doors, villagers, thoughts at a gate, the words after a fall): the scenes above show the great scenes only ─────────
//   node tools/v2/stage_check.mjs --talks 1 --saves <ch1>/saves,<ch2>/saves --out <dir> [--seen a.log,b.log = lines already printed there are left out] [--part 1/3] [--only id,id] --ground 1
const WANT = {};   // scene -> the texts it must show
if (args.talks) {
  for (const k of Object.keys(S)) delete S[k];
  const { STORY: STORY0, makeStory } = await import('../../src/v2/data/index.js'), STORY = PIECE === 4 ? makeStory(4) : STORY0, WS = ['eshville', 'graveyard', 'belltower', 'ossuary', 'rosehill', 'convent', 'convent_back', 'inn', ...(PIECE === 4 ? ['west', 'forge'].filter((n) => fs.existsSync(new URL(`../../src/v2/world/${n}.js`, import.meta.url))) : [])].map((n) => [n, fs.readFileSync(new URL(`../../src/v2/world/${n}.js`, import.meta.url), 'utf8')]);
  const norm = (t) => String(t).replace(/[\s·…]/g, '').replace(/\{[^}]*\}/g, ''), SEEN = args.seen ? norm(String(args.seen).split(',').map((f) => fs.readFileSync(f, 'utf8')).join('\n')) : '';
  const says = {}, walk = (e, L) => { for (const q of L ?? []) { if (q[0] === 'say' && typeof q[1] === 'string') (says[q[1]] ??= []).push(e); if (q[0] === 'if') { walk(e, q[2]); walk(e, q[3]); } } }; for (const e of STORY.EVENTS) walk(e, e.steps);
  const base = (w) => { for (const [n, t] of WS) if (t.includes(`'${w}'`)) return n.replace('_back', ''); return null; }, eraOf = (L) => { for (const c of L) { if (c === 'era:past' || c === '!era:now') return 'past'; if (c === 'era:now' || c === '!era:past') return 'now'; const m = /^area:(.*)_(now|past)$/.exec(c); if (m) return m[2]; } return null; }, areaOf = (L) => { for (const c of L) { const m = /^area:(.*)_(now|past)$/.exec(c); if (m) return m[1]; } return null; };
  const SV = String(args.saves).split(',').flatMap((d) => fs.readdirSync(d).filter((f) => /^\d+_.*\.json$/.test(f)).sort().map((f) => { const o = JSON.parse(fs.readFileSync(`${d}/${f}`, 'utf8')), q = o.save ?? o; return { f, id: f.replace(/^\d+_/, '').replace(/\.json$/, ''), s: typeof q === 'string' ? JSON.parse(q) : q }; }));
  const T = (c) => { const n = c[0] === '!', q = n ? c.slice(1) : c, i = q.indexOf(':'); return { n, t: i < 0 ? 'flag' : q.slice(0, i), k: i < 0 ? q : q.slice(i + 1) }; };
  const on = (s, c) => { const q = T(c), st = s.story; let v = true; if (q.t === 'flag') v = !!st.flags[q.k]; else if (q.t === 'has') v = (st.items[q.k] | 0) > 0; else if (q.t === 'done') v = st.done.includes(q.k); else if (q.t === 'seen') v = !!st.seen[q.k]; else return true; return q.n ? !v : v; };
  const set = (s, c, want = true) => { const q = T(c), st = s.story, v = q.n ? !want : want; if (q.t === 'flag') { if (v) st.flags[q.k] = true; else delete st.flags[q.k]; } else if (q.t === 'has') { if (v) st.items[q.k] = 1; else delete st.items[q.k]; } else if (q.t === 'done') { st.done = st.done.filter((x) => x !== q.k); if (v) st.done.push(q.k); } else if (q.t === 'seen') { if (v) st.seen[q.k] = 1; else delete st.seen[q.k]; } };
  for (const id of Object.keys(STORY.DIALOGS)) STORY.DIALOGS[id].forEach((V, i) => {
    const pages = (V.pages ?? []).map((q) => String(Array.isArray(q) ? q[1] : q.text ?? '')).filter(Boolean); if (!pages.length || (SEEN && pages.every((t) => SEEN.includes(norm(t).slice(0, 14))))) return;
    const E = (says[id] ?? []).find((e) => !e.if || !V.if || eraOf(e.if) === null || eraOf(V.if) === null || eraOf(e.if) === eraOf(V.if)) ?? null, C = [...(V.if ?? []), ...(E?.if ?? [])], w = E?.match?.event ?? E?.match?.id ?? E?.match?.group ?? null, ar = E?.match?.area ? /^(.*)_(now|past)$/.exec(E.match.area) : null;
    let era = eraOf(C) ?? ar?.[2] ?? (/\.past|1\.|_past/.test(id) ? 'past' : /\.now/.test(id) ? 'now' : null), b = areaOf(C) ?? ar?.[1] ?? (w ? base(w) : null) ?? base(id) ?? (/^oss|^boss|^bell\.(held|sealed)/.test(id) ? 'ossuary' : null);
    const cand = SV.map((v, n) => { let q = 0; for (const c of C) if (!on(v.s, c)) q += 10; for (let j = 0; j < i; j++) { const O = STORY.DIALOGS[id][j]; if (!O.once && (O.if ?? []).every((c) => on(v.s, c)) && eraOf(O.if ?? []) !== (era === 'past' ? 'now' : 'past')) q += 10; } const m = /^(.*)_(now|past)$/.exec(v.s.area); if (b && m?.[1] !== b) q += 4; if (era && m?.[2] !== era) q += 2; if (E && SV[n + 1]?.id === E.id) q -= 3; return { q, n }; }).sort((x, y) => x.q - y.q || y.n - x.n);
    const pick = () => { const s = JSON.parse(JSON.stringify(SV[cand[0].n].s)); for (const c of C) if (!on(s, c)) set(s, c); STORY.DIALOGS[id].forEach((O, j) => { const tag = `${id}#${j}`; if (j < i) { if (O.once) s.story.seen[tag] = 1; else if ((O.if ?? []).every((c) => on(s, c))) { const c = (O.if ?? []).find((q) => !C.includes(q) && !/^!?(era|area):/.test(q)); if (c) set(s, c, false); } } else if (j === i) delete s.story.seen[tag]; }); const neg = C.filter((c) => c.startsWith('!done:')).map((c) => c.slice(6)); s.story.done = [...new Set([...s.story.done, ...STORY.EVENTS.filter((e) => e.once !== false).map((e) => e.id)])].filter((x) => !neg.includes(x)); s.ch = { ...(s.ch ?? {}), card: true, cards: { r1: true, r2: true, ...(PIECE === 4 ? { r4: true } : {}) } }; return JSON.stringify(s); };
    const name = `${id}~${i}`; WANT[name] = pages; S[name] = [pick, async () => {
      const inA = async (a) => { if ((await P('area')) === a) return true; await P('travel', a, null); for (let k = 0; k < 80; k++) if ((await run(60)) === 'idle' && (await P('area')) === a) return true; return (await P('area')) === a; };
      let a0 = await P('area'); const m0 = /^(.*)_(now|past)$/.exec(a0); const b0 = b ?? (era ? m0?.[1] : null); if (b0 && (m0?.[1] !== b0 || (era && m0?.[2] !== era))) { const to = `${b0}_${era ?? m0?.[2] ?? 'now'}`; if (!(await inA(to))) await inA(`${b0}_now`); }
      const W = [E, ...(says[id] ?? []).filter((e) => e !== E)].map((e) => [e?.on ?? null, e?.match ?? null, e ? 1 : 0]); let r = await P('stand', id, W); if (r && b && !era) { const c = await P('area'), o = c.endsWith('_now') ? c.replace(/_now$/, '_past') : c.replace(/_past$/, '_now'); if (await inA(o).catch(() => false)) r = await P('stand', id, W); }
      await P('speak', id); return r ? `${r} (${SV[cand[0].n].f}, ${await P('area')})` : '';
    }];
  });
  if (args.part) { const [k, n] = String(args.part).split('/').map(Number); Object.keys(S).forEach((q, i) => { if (i % n !== k - 1) delete S[q]; }); }
  console.log(`--talks: ${Object.keys(S).length} variants`);
  if (args.dry) { console.log(Object.keys(S).join(' ')); process.exit(0); }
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
    await page.goto(`http://localhost:${port}/index.html?scene=v2g&v2auto=0&v2res=${RES}${PIECE2 ? '&piece=' + PIECE : ''}`);
    await page.waitForFunction(() => window.__v2?.id === 'g' && (window.__v2.ready || window.__v2.error), null, { timeout: 120000 }); await page.waitForFunction(() => window.__v2?.stats?.hud === 'ui', null, { timeout: 30000 }).catch(() => {});
    await page.evaluate(install, { strip: STRIP, live: Number(args.live ?? 0), fast: FAST, pace: PACE, skip: SKIP });
    const auto = ['opening', 'towerin', 'wake', 'keepers', PIECE2 ? 'open' : ''].includes(id);
    if (!auto) for (let i = 0; i < 40 && (await run(60)) !== 'idle'; i++); await page.evaluate(() => { window.__st.still = 0; window.__st.key = null; });
    const err = await S[id][1](); if (err && typeof err === 'string') console.log(`     ${id}: ${err}`);
    let taps = 0; const dir = `${OUT}/${DEV}`; fs.mkdirSync(`${dir}/${id}`, { recursive: true }); let n = 0, f = 0, idle = 0;
    for (let i = 0; i < 1400; i++) {
      const r = await P('run', 90);
      if (r.s === 'load') { await page.waitForTimeout(150); continue; }
      if (r.s === 'strip') { await page.screenshot({ path: `${dir}/${id}/f${String(++f).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 80 }); continue; }
      if (r.s === 'page' && r.m) { const m = r.m; n++; rows.push({ dev: DEV, scene: id, n, ...m }); if (args.ground) await weigh(page, id, n); await page.screenshot({ path: `${dir}/${id}_${String(n).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 85 }); if (m.kind === 'play') console.log('     no place: ' + await page.evaluate(() => { const D = window.__v2.scene.host.dir, B = D._blocked, o = {}; for (const k of ['side', 'close', 'near', 'far']) { let n = 0, bad = 0; D._blocked = function (...a) { const c = B.apply(this, a); n++; if (c > 900) bad++; return c; }; const r = D._search(k); o[k] = [n, bad, r, Math.round(D.pen)]; } delete D._blocked; const h = window.__v2.scene.sim.hero; return JSON.stringify(o) + ' hero ' + [h.x, h.y, h.z, h.dirX, h.dirZ].map((v) => Math.round(v * 10) / 10) + ' kindOf ' + D.kindOf + ' S ' + (D.S?.id ?? '-'); }).catch((e) => String(e))); const CK = CAMS[`${id}_${String(n).padStart(2, '0')}`]; if (CK) for (let k = -1; k < CK.length; k++) { const w = await page.evaluate((q) => { const sc = window.__v2.scene, D = sc.host.dir, c = sc.cam, p = sc.camP, K = ['px', 'py', 'pz', 'fx', 'fy', 'fz']; if (!q) return D.cast.map((b) => b.id + ' ' + [b.x, b.y, b.z, b.hy, b.a3.dx * 100, b.a3.dz * 100].map(Math.round)).join(' | ') + ' people ' + sc.people.list.filter((b) => b.on).map((b) => b.id + ' ' + Math.round(b.x) + ',' + Math.round(b.z)).join(' ') + ' hero ' + [sc.sim.hero.x, sc.sim.hero.y, sc.sim.hero.z].map(Math.round); const o = K.map((x) => c[x]), l = Math.hypot(q[3] - q[0], q[4] - q[1], q[5] - q[2]), v = [q[0], q[1], q[2], (q[3] - q[0]) / l, (q[4] - q[1]) / l, (q[5] - q[2]) / l]; K.forEach((x, i) => { c[x] = p[x] = v[i]; }); Object.defineProperty(D, 'near', { configurable: true, value: q[6] ?? 60 }); window.__st.draw(); const s = D.seen(); delete D.near; window.__cam = o; return JSON.stringify(s); }, k < 0 ? null : CK[k]); console.log(`     ${id} ${n} c${k} ${w}`); if (k >= 0) { await page.screenshot({ path: `${dir}/${id}_${String(n).padStart(2, '0')}_c${k}.jpg`, type: 'jpeg', quality: 85 }); await page.evaluate(() => { const sc = window.__v2.scene; ['px', 'py', 'pz', 'fx', 'fy', 'fz'].forEach((x, i) => { sc.cam[x] = sc.camP[x] = window.__cam[i]; }); }); } } console.log(`${DEV === 'phone2' ? 'ph' : 'fo'} ${id.padEnd(9)} ${String(n).padStart(2)} ${m.kind.padEnd(5)} ${String(m.who).padEnd(13)} tall ${String(m.tall ?? '-').padStart(4)} ${String(m.pct ?? '-').padStart(4)} head ${(m.head ?? ['-']).join(',')} seen ${m.seen ?? '-'} lum ${m.lum ?? '-'}${m.inside === false ? ' OUTSIDE' : ''}${m.under ? ' UNDER-BOX' : ''}${m.free && m.free.S ? ` behind ${m.free.S.join('/')}${m.free.L ? ' | ' + m.free.L.join('/') : ''} clut ${m.free.clut} near ${m.free.near}${Math.max(m.free.S[0], m.free.S[1]) > 12 ? ' COVERED' : ''}` : ''}  ${m.text.slice(0, 34)}`); }
      if (r.s === 'tap') { const b = page.viewportSize(); taps++; await page.touchscreen.tap(b.width * 0.5, b.height * 0.35); continue; }   // (a real touch on the picture)
      if (r.s === 'idle' && ++idle > (n || auto ? 0 : 3)) break;
    }
    console.log(`     ${id}: sight ${await page.evaluate(() => { const g = window.__v2.scene.host.dir.sight; return g ? `${g.looks} looks, ${(g.ms / Math.max(1, g.looks)).toFixed(2)} ms each, ${g.n} triangles gathered in ${g.gms.toFixed(1)} ms, dearest cut ${(window.__v2.scene.host.dir.cutMs ?? 0).toFixed(1)} ms · back to the play camera ${(window.__v2.scene.host.dir.backs ?? []).map((q) => q[1] || 'a flight').join(', ') || '-'}` : '-'; }).catch(() => '-')}`);
    for (const l of await page.evaluate(() => window.__v2.scene.host.dir.log).catch(() => [])) cuts.push([DEV, id, ...l]);
    if (WANT[id]) { const q = (t) => String(t).replace(/[\s·…]/g, '').replace(/\{[^}]*\}/g, '').slice(0, 14), got = rows.filter((r) => r.scene === id && r.dev === DEV).map((r) => q(r.text)), miss = WANT[id].filter((t) => !got.includes(q(t))); if (miss.length) console.log(`     ${id}: NOT SHOWN ${miss.length} of ${WANT[id].length}: ${String(miss[0]).replace(/\n/g, ' ').slice(0, 40)} | shown ${got.length}`); }
    if (FAST || SKIP) { for (let i = 0; i < 8; i++) await run(60); const e = await page.evaluate(() => { const sc = window.__v2.scene, H = sc.host; return { mode: H.dir.mode, busy: !!H.st.busy, locks: !!H.locks(), shot: H.shot, modal: sc.hud.modal ?? null }; }).catch((x) => ({ err: String(x).slice(0, 160) })); console.log(`end ${id}: taps ${taps} ${JSON.stringify(e)}`); if (e.err || ((e.locks || e.busy) && e.modal !== 'end') || e.mode === 'talk' || e.mode === 'film') errors.push(`${DEV}/${id}: left in ${JSON.stringify(e)}`); }
  } catch (e) { errors.push(`${DEV}/${id}: ${String(e.message ?? e).slice(0, 200)}`); console.log('STOP', id, String(e.message ?? e).slice(0, 300)); }
  await ctx.close();
}
const file = `${OUT}/stage.json`; let old = [], oc = []; try { old = JSON.parse(fs.readFileSync(file, 'utf8')).rows.filter((r) => !rows.some((q) => q.scene === r.scene && q.dev === r.dev)); oc = (JSON.parse(fs.readFileSync(file, 'utf8')).cuts ?? []).filter((r) => !cuts.some((q) => q[0] === r[0] && q[1] === r[1])); } catch { /* first */ }
fs.writeFileSync(file, JSON.stringify({ rows: [...old, ...rows], cuts: [...oc, ...cuts], errors }, null, 1));
const sp = rows.filter((r) => r.tall !== undefined), cl = sp.filter((r) => ['over', 'close', 'near', 'side'].includes(r.kind));
console.log(`${rows.length} pages, ${sp.length} with a body: ${sp.filter((r) => r.pct >= 0.333).length} a third of the picture or taller, ${sp.filter((r) => !r.inside).length} heads outside, ${sp.filter((r) => r.under).length} under the box, ${sp.filter((r) => (r.seen ?? 1) < 0.75).length} covered, ${cl.length} near pictures, ${rows.filter((r) => r.kind === 'play').length} the play picture; page errors ${errors.length}`);
if (args.ground) console.log(`${WEIGHED} bodies weighed on ${rows.length} pages, ${HANG.length} hang in the air or stand in the ground: ${HANG.length ? 'FAIL' : 'ALL OK'}`);
await browser.close(); srv.close?.(); if (!rows.length && !args.talks) console.log('NOTHING WAS SHOWN: no save fits, or no scene: FAIL');   // (a check that looked at nothing has not passed: chapter 5, 2026-12-24)
process.exit(errors.length || HANG.length || (!rows.length && !args.talks) ? 1 : 0);
