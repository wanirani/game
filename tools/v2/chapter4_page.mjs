// ENGINE lane (piece 2): the page part shared by chapter4_beats.mjs and chapter4_states.mjs - the actions of tools/v2/story_walk2.mjs ("go:chapel", "bell:bell_chapel", "light:c3" ..) done in the REAL page.
// NOT honest play: the hero is SET DOWN where each thing begins and enemies are felled by the rules' own _kill. Everything after that is the game's: the trigger box fires because he stands in it, a prompt is
// used because it is offered (scene._useTarget), a bell is rung by scene._ringLong, a light is called by the rules' own call, an exit is walked into, a fall is the rules' _die.
// Where the area has no such place yet, the engine event is raised BY HAND and the action says so ("hand"): the story goes on, and the list of what the world still owes writes itself.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';

const EXE = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', GL = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.m4a': 'audio/mp4', '.txt': 'text/plain; charset=utf-8' };
const serveRoot = (root, p) => new Promise((r) => { const s = http.createServer((q, res) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html'; const f = path.join(root, u); if (!f.startsWith(root)) { res.writeHead(403); res.end(); return; } fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); res.end('not found'); return; } res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); res.end(d); }); }); s.listen(p, () => r(s)); });
export const argsOf = (av) => Object.fromEntries(av.reduce((a, v, i, arr) => { if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]); return a; }, []));

function install(pick) {
  const g = window.__game, v = window.__v2, sc = v.scene, H = sc.host, C = (window.__c4 = { t: 0, d: 0, ev: [], rows: [], cur: null, pick, last: null, god: true });
  const emit = sc.emit; sc.emit = function (n, d) { C.ev.push({ n, k: d?.event ?? d?.id ?? d?.group ?? d?.area ?? '' }); return emit.apply(this, arguments); };
  const story = H.story; H.story = function (n, d) { if (n.startsWith('play.')) C.ev.push({ n, k: d?.id ?? d?.group ?? '' }); return story.apply(this, arguments); };
  const say = sc._say; sc._say = function (d) { C.last = d; return say.apply(this, arguments); };
  let done0 = H.st.state.done.length, F0 = Object.keys(H.st.state.flags).filter((k) => H.st.state.flags[k]);
  C.done0 = H.st.state.done.slice();
  const row = (id) => { const r = { id, t0: C.t, t1: null, f0: F0.slice(), area: v.area }; C.rows.push(r); return r; };
  const close = (r) => { r.t1 = C.t; const f = Object.keys(H.st.state.flags).filter((k) => H.st.state.flags[k]); r.set = f.filter((k) => !r.f0.includes(k)); r.cleared = r.f0.filter((k) => !f.includes(k)); delete r.f0; r.obj = H.st.state.objective ?? null; F0 = f; };
  const look = () => {   // which sequence runs, which have finished
    const D = H.st.state.done, run = H.st.running;
    if (D.length > done0) { for (let i = done0; i < D.length; i++) { const id = D[i]; let r = null; for (let k = C.rows.length - 1; k >= 0; k--) if (C.rows[k].id === id && C.rows[k].t1 === null) { r = C.rows[k]; break; } close(r ?? row(id)); if (C.cur && C.cur.id === id) C.cur = null; } done0 = D.length; }
    if (run && (!C.cur || C.cur.id !== run)) { if (C.cur && C.cur.t1 === null && C.cur.rep) close(C.cur); C.cur = row(run); C.cur.rep = true; }
    if (!run && C.cur) { if (C.cur.t1 === null) close(C.cur); C.cur = null; }
  };
  C.look = look;
  // (a sequence that begins and ends inside one tick; one that may come again leaves no mark in state.done: the prompt it gives while it runs tells of it - ev4_bride_kneel, 2026-12-24)
  const note = H.note; let flash = null; H.note = function () { if (H.st.running) flash = H.st.running; return note.apply(this, arguments); };
  const wrap = H.st.story; H.st.story = function () { const n0 = C.rows.length; flash = null; const r = wrap.apply(this, arguments); look(); if (flash !== null && !(C.cur && C.cur.id === flash) && !C.rows.slice(n0).some((q) => q.id === flash)) close(row(flash)); return r; };
  C.idle = () => !!v.ready && !!sc.sim && !sc.hud.modal && !H.st.busy && !sc._go && !sc.xing && sc.fadeA <= 0.01 && !sc.sim.hero.dead;
  C.state = () => { const s = sc.sim, h = s?.hero; return { ready: !!v.ready && !!s, idle: C.idle(), area: v.area, x: h ? Math.round(h.x) : 0, z: h ? Math.round(h.z) : 0, y: h ? Math.round(h.y) : 0, t: C.t, sec: sc._secId ?? null, obj: H.st.state.objective ?? null, modal: sc.hud.modal ?? null, run: H.st.running ?? null, dead: !!h?.dead, deaths: s?.deaths ?? 0, go: !!sc._go || !!sc.xing, ended: H.ended ?? null, left: !!g.top && g.top !== sc }; };
  C.run = (n, until) => {
    g._pageHidden = true;
    for (let i = 0; i < n; i++) {
      const m = sc.hud?.modal; if (C.onPage && m === 'dialog' && C.d === (C.pageT ?? 6) - 1 && C.onPage()) { try { g.alpha = 1; g.render(); } catch { /* - */ } return { ...C.state(), rest: n - i }; }   // (chapter5_beats --shots: a picture of every page)
      if (m === 'dialog' && ++C.d >= (C.pageT ?? 6)) { C.d = 0; const q = sc.hud.metrics?.().dialog, d = C.last; if (q?.choices && d?.choices && q.page >= q.pages - 1) { sc.hud.closeDialog(); C.picked = d.choices[C.pick]; d.onChoice(C.pick); } else sc.hud.advanceDialog(); }
      else if (C.tapCard && sc.ch?.card) { if (sc.ch.endT > 3 && ++C.d >= 6) { C.d = 0; C.card = true; sc.hud.tapEnd(); if (sc.hud.modal && sc.ch.endT > 6) sc.hud.closeScreen(); } }   // the card, then the book it opens
      else if (m === 'end' && ++C.d >= 60) { C.d = 0; C.card = true; if (C.tapCard) sc.hud.tapEnd(); else break; }
      else if (m === 'pause' && sc.hud.screen && ++C.d >= 12) { C.d = 0; (sc.hud.closeScreen ?? sc.hud.closePause)?.call(sc.hud); }
      if (C.god && sc.sim && !sc.sim.hero.dead) sc.sim.hero.hp = sc.sim.hero.hpMax;
      g.tick(1 / 60); C.t++; look();
      if (until === 'idle' && i > 6 && C.idle()) break; if (until && until !== 'idle' && C.ev.some((e) => (e.n + ':' + e.k).startsWith(until))) break;
    }
    try { g.alpha = 1; g.render(); } catch { /* between areas */ } return C.state();
  };
  C.evs = () => C.ev.splice(0).map((e) => e.n + ':' + e.k);
  C.free = (x, z, r0 = 0, r1 = 260, exits = false) => { for (let r = r0; r <= r1; r += 20) for (let a = 0; a < 12; a++) { const q = { x: x + Math.cos(a * 0.5236 - 1.5708) * r, z: z + Math.sin(a * 0.5236 - 1.5708) * r, y: undefined }; const W = sc.W; let gy = -1e9; for (const b of W.boxes) if (b.walk && q.x >= b.x0 && q.x <= b.x1 && q.z >= b.z0 && q.z <= b.z1 && b.y1 > gy && b.y1 < (C.top ?? 400)) gy = b.y1; if (gy < -900) continue; q.y = gy; if ((exits || !sc.area.exits.some((e) => !e.locked && q.x > e.x0 - 50 && q.x < e.x1 + 50 && q.z > e.z0 - 50 && q.z < e.z1 + 50)) && sc._spotOk(q)) return q; if (r === 0) break; } return null; };
  C.put = (x, z, r0, r1, exits) => { const q = C.free(x, z, r0, r1, exits); if (!q) return null; sc._enterAt(null, q); const h = sc.sim.hero; h.vx = h.vz = 0; return [Math.round(h.x), Math.round(h.z)]; };
  const trig = (id) => sc.area.triggers.find((q) => q.id === id || q.event === id), spot = (id) => sc.area.interact.find((q) => q.id === id || q.event === id), mid = (q) => (q ? [(q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2] : null), at = (q) => (q ? [q.x, q.z] : null), exit = (id) => sc.area.exits.find((q) => q.id === id), sec = (id) => sc.area.stage.sections.find((q) => q.id === id), sp = (n) => at(sc.area.spawns?.[n]);
  const NODE = { street: () => at(sc.area.actors.find((q) => q.id === 'hadwin1')) ?? mid(exit('to_graveyard')), church: () => at(spot('big_bell')), field: () => at(spot('grave_bell') ?? spot('road_bell')) ?? sp('gate'), gate: () => mid(exit('to_rosehill')), lane: () => sp('from_graveyard'), gorge: () => at(spot('hill_bell')), far: () => at(spot('bridge_bell')) ?? sp('far'),
    wall: () => { const m = mid(exit('to_convent')); return m && [m[0], m[1] - 190]; }, court: () => sp('gate'), garth: () => mid(trig('court.enter')), cloister: () => at(spot('bell_cloister')) ?? sp('cloister'), west: () => mid(trig('corridor.gap')) ?? sp('mirrors'), middle: () => at(spot('bell_mirrors')) ?? sp('mirrors'), ward: () => mid(sec('ward')) ?? mid(trig('ward.burst')), east: () => mid(trig('corridor.east')), chapel: () => at(spot('bell_chapel')) ?? sp('chapel'),
    hall: () => mid(trig('stilled.enter') ?? trig('table.past')) ?? mid(sec('stilled')), rest: () => sp('rest'), boss: () => sp('boss'), room: () => sp('default'), oss: () => sp('entry') };
  C.node = (n) => { const p = NODE[n]?.(); if (!p) return null; const s = sc.area.stage.sections.find((q) => p[0] >= q.x0 && p[0] <= q.x1 && p[1] >= q.z0 && p[1] <= q.z1); return { x: p[0], z: p[1], sec: s?.id ?? null }; };
  C.hasSec = (id) => !!sec(id);
  C.trig = (id) => { const q = trig(id); return q ? [...mid(q), q.id, Math.min(q.x1 - q.x0, q.z1 - q.z0)] : null; };
  C.target = (id) => { const P = sc.people; for (const p of P.list) if (p.id === id || p.def.talk === id) return { id: p.id, x: p.x, z: p.z, r: p.r ?? 90, on: !!p.on, person: true }; for (const s of P.spots) if (s.id === id || s.def.event === id) return { id: s.id, x: s.x, z: s.z, r: s.r ?? 60, on: !!s.on, kind: s.def.kind, person: false }; return null; };
  C.use = (id) => { const T = sc.people.target; if (!T || T.id !== id) return T ? T.id : null; sc._useTarget(); look(); return true; };
  C.ring = () => { sc._ringLong(false); look(); return true; };
  C.hand = (n, d) => { if (n.startsWith('play.')) H.story(n, d); else sc.emit(n, d); look(); return true; };
  C.exit = (id) => { const q = exit(id); return q ? { x: (q.x0 + q.x1) / 2, z: (q.z0 + q.z1) / 2, locked: q.locked ?? null, to: q.to } : null; };
  C.travel = (a, s) => sc.travelTo(a, s);
  C.group = (gr) => { let n = 0, hid = 0, act = 0, at0 = null; for (const e of sc.sim.enemies) { if (e.group !== gr) continue; if (e.dead || e.state === 'dead') continue; n++; if (e.hid) hid++; else at0 ??= [e.x, e.z]; if (e.active) act++; } return { n, hid, act, at: at0, all: sc.sim.enemies.filter((e) => e.group === gr).length }; };
  C.fell = (gr, all) => { let n = 0; for (const e of sc.sim.enemies) if (e.group === gr && !e.dead && e.state !== 'dead' && (all || (!e.hid && e.active))) { e.hp = 0; sc.sim._kill(e); n++; } return n; };
  C.light = (id) => { const L = sc.sim.lits.find((q) => q.id === id); return L ? { x: L.x, z: L.z, lit: L.lit, kind: L.kind, area: L.area } : null; };
  C.call = (x, z) => { const S = sc.sim, h = S.hero, dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz) || 1; h.dirX = dx / d; h.dirZ = dz / d; h.reso = Math.max(h.reso, 3); h.callCd = 0; const T = S.callTarget(); S._call(h); return T ? T.id : null; };
  C.stills = () => sc.sim.still.filter((q) => !q.freed && q.freeT < 0).map((q) => [q.x, q.z]);
  C.echo = () => { sc.sim._echo(sc.sim.hero); return true; };
  C.fall = () => { C.god = false; sc.sim._die(sc.sim.hero); return true; };
  /** the wind has its turn over a candle that does not hold: true once it was blown out */
  C.hold = () => sc.W.candlesHold !== false;
  /** he strikes: one press of the attack, toward x, z */
  C.strike = (x, z) => { const h = sc.sim.hero, d = Math.hypot(x - h.x, z - h.z) || 1; h.dirX = (x - h.x) / d; h.dirZ = (z - h.z) / d; (sc.inp ?? sc._inp ?? {}).attack = true; return !!(sc.inp ?? sc._inp); };
  /** the bride leaves the room without her fight (this tool does not play it): people speak again */
  C.gone = () => { for (const e of sc.sim.enemies) if (e.kind === 'elsebeth' && !e.dead) { e.dead = true; e.state = 'dead'; e.active = false; } };
  C.boss = () => { const e = sc.sim.enemies.find((q) => q.kind === 'elsebeth' && !q.dead); return e ? { hp: e.hp, active: !!e.active } : null; };
  C.save = () => { const o = H.compose(H.st.save()); o.why = 'probe'; return JSON.stringify(o); };
  C.saved = () => localStorage.getItem('bn.v2.save');
  C.lit = () => (sc.sim?.lits ?? []).filter((q) => q.lit).map((q) => q.id);
  C.info = () => ({ lit: C.lit(), freed: (sc.sim?.still ?? []).filter((q) => q.freed).map((q) => q.id), parts: sc.parts?.stat ?? null, still: sc.still?.stat ?? null, flags: Object.keys(H.st.state.flags).filter((k) => H.st.state.flags[k]), draws: sc.glr?.stats?.draws ?? 0, tris: Math.round(sc.glr?.stats?.tris ?? 0), warn: H.warnings.slice() });
}

/** a page with the game open on `save` (a string, null = new). o: { root, res, device, pick, extra, piece (2), install (a function for the page, after the common one), act (async (tools) => result | null, asked before the acts here) } */
export async function openGame(o = {}) {
  const port = 9100 + Math.floor(Math.random() * 700), srv = o.root ? await serveRoot(path.resolve(String(o.root)), port) : await start(port), browser = await chromium.launch({ executablePath: EXE, args: GL });
  const G = { errors: [], act: 'open', page: null, ctx: null, hands: [] };
  const ev = (f, a) => G.page.evaluate(f, a); G.ev = ev;
  G.boot = async (save, pick = o.pick ?? 0, at = {}) => {   // at { key, slot }: another of the three places
    if (G.ctx) await G.ctx.close();
    G.ctx = await browser.newContext({ ...contextOptions(String(o.device ?? 'fold_open')), deviceScaleFactor: Number(process.env.DPR ?? 1) }); G.page = await G.ctx.newPage();
    G.page.on('pageerror', (e) => G.errors.push({ act: G.act, text: String(e?.message ?? e).slice(0, 260) + ' ' + String(e?.stack ?? '').split('\n')[1]?.trim().slice(0, 140) }));
    G.page.on('console', (m) => { if (m.type() === 'error') G.errors.push({ act: G.act, text: '[console] ' + m.text().slice(0, 260) }); });
    await G.page.addInitScript(([s, key, slot]) => { try { if (window.top !== window || sessionStorage.getItem('__c4')) return; sessionStorage.setItem('__c4', '1'); if (s == null) localStorage.removeItem(key); else localStorage.setItem(key, s); if (slot != null) localStorage.setItem('bn.v2.slot', String(slot)); } catch { /* storage */ } }, [save, at.key ?? 'bn.v2.save', at.slot ?? null]);
    await G.page.goto(`http://localhost:${port}/index.html?scene=v2g&v2auto=0&piece=${o.piece ?? 2}&v2res=${o.res ?? 0.4}${o.extra ?? ''}`);
    await G.page.waitForFunction(() => window.__v2?.id === 'g' && (window.__v2.ready || window.__v2.error), null, { timeout: 180000 });
    await ev(install, pick); if (o.install) await ev(o.install); return G.settle();
  };
  G.run = async (n, u) => { for (;;) { const s = await ev(([a, b]) => window.__c4.run(a, b), [n, u ?? null]); if (!(s.rest > 0)) return s; n = s.rest; if (G.onPage) await G.onPage(); } };
  /** until the hero is free (pages turned, films run out, areas loaded) */
  G.settle = async (max = 14400) => { let s = await ev(() => window.__c4.state()), n = 0, w = 0; while (n < max) { s = await G.run(120, 'idle'); if (s.idle || (s.ended && !(await ev(() => window.__c4.tapCard))) || s.left || (s.modal === 'end' && !(await ev(() => window.__c4.tapCard)))) break; if (!s.ready) { await G.page.waitForTimeout(150); if (++w > 260 || await ev(() => !!window.__v2?.error)) { G.errors.push({ act: G.act, text: 'the area did not load: ' + (await ev(() => String(window.__v2?.error ?? 'too long')))  }); break; } } else n += 120; } return s; };
  const until = async (pred, max = 3600) => { let s = await G.run(6), n = 0, w = 0; while (n < max && !pred(s)) { s = await G.run(30); if (!s.ready) { await G.page.waitForTimeout(150); if (++w > 400) break; } else n += 30; } return s; };
  const hand = async (n, d, why) => { G.hands.push({ act: G.act, why }); await ev(([a, b]) => window.__c4.hand(a, b), [n, d]); return { how: 'hand', why }; };
  const SECT = { court: 'court', garth: 'court', cloister: 'cloister', west: 'mirrors', middle: 'mirrors', east: 'mirrors', ward: 'ward', chapel: 'chapel', hall: 'stilled', rest: 'rest', boss: 'boss', lane: 'lane', gorge: 'gorge', far: 'gorge', wall: 'wall', street: null, church: 'church', field: null, gate: null, oss: null, room: null };
  const TRIG = { hill_enter: 'hill.enter', gorge_edge: 'gorge.edge', ring_near: 'gorge.ring', bridge_mid: 'bridge.mid', gate_press: 'gate.press', hedge_near: 'hedge.near', court_enter: 'court.enter', cloister_enter: 'cloister.enter', corridor_gap: 'corridor.gap', corridor_east: 'corridor.east', chapel_enter: 'chapel.enter', stilled_enter: 'stilled.enter', door_guard: 'door.guard', bride_enter: 'bride.enter', ward_burst: 'ward.burst', grille_near: 'grille.near', table_past: 'table.past' };
  const HOT = { smithy: 'shop.smithy', bridge_sign: 'sign.bridge', bridge_bell: 'hill.hang', reliquary: 'chapel.case', mirror_door: 'door.mirror', ward_names: 'sign.ward', night_grille: 'door.grille', shutter_n: 'chapel.shutter', shutter_s: 'chapel.shutter', mirror_prop: 'mirror.prop', anchor_bell: 'anchor.ring', inn_table: 'inn.table' };
  const LIT = { court: ['hedge_court'], corridor: ['m3', 'm4'], chapel: ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7'], bride: ['b1', 'b2', 'b3', 'b4'] };
  const byHand = new Set();   // lights raised by hand
  const use = async (id, evn) => {
    const t = await ev((q) => window.__c4.target(q), id); if (!t) return { miss: `no "${id}" here` }; if (!t.on) return { miss: `"${id}" is here but not shown now` };
    for (const r0 of t.person ? [70, 50, 90] : [0, 30, 50, 70]) { const p = await ev(([x, z, r]) => window.__c4.put(x, z, r, r + 60), [t.x, t.z, r0]); if (!p) continue; await G.run(16); const k = await ev((q) => window.__c4.use(q), t.id); if (k === true) return { how: 'real' }; G.seenT = k; }
    return { miss: `the prompt of "${id}" was never offered (offered: ${G.seenT ?? 'nothing'})` };
  };
  /** one action of story_walk2.mjs. -> { how: 'real' | 'hand', why?, fail? } */
  G.doAct = async (name) => {
    G.act = name; const i = name.indexOf(':'), k = i < 0 ? name : name.slice(0, i), id = i < 0 ? '' : name.slice(i + 1); let r = { how: 'real' }, s = await ev(() => window.__c4.state()); await ev(() => { window.__c4.ev.length = 0; window.__c4.god = true; });
    for (let n = 0; s.ended && s.modal !== 'end' && n < 6; n++) { await G.run(60); s = await ev(() => window.__c4.state()); }   // (the ending card opens 1.6 s after the closing banner)
    if (s.modal === 'end') { await ev(() => { window.__c4.tapCard = true; }); await G.settle(); }
    if (k === 'reload') { const sv = await ev(() => window.__c4.save()); await G.boot(sv); return r; }
    if (o.act) { const q = await o.act({ G, ev, name, k, id, s, until, hand, use }); if (q) { q.s = await G.settle(); return q; } }   // (chapter5_page.mjs: the acts of another chapter)
    if (k === 'go') {
      const n = await ev((q) => window.__c4.node(q), id), want = SECT[id];
      if (n && (!want || n.sec === want)) { let p = await ev(([x, z]) => window.__c4.put(x, z, 40, 260), [n.x, n.z]); if (!p) p = await ev(([x, z]) => window.__c4.put(x, z, 60, 420), [n.x, n.z]); if (!p) r = { how: 'real', fail: 'no free floor at ' + id }; await G.run(12); }
      else if (want && s.sec !== want) r = await hand('section.enter', { id: want }, `no section "${want}"`); else r = { how: 'hand', why: `no place for "${id}"` };
    } else if (k === 'trigger') {
      const t = await ev((q) => window.__c4.trig(q), TRIG[id] ?? id); let hit = false;
      if (t) { await ev(([x, z]) => window.__c4.put(x, z, 0, 90), [t[0], t[1]]); await G.run(10); hit = (await ev(() => window.__c4.evs())).includes('trigger:' + (TRIG[id] ?? id)); r.why = hit ? undefined : 'its box did not fire (fired before in this visit?)'; if (!hit) { await ev(() => window.__c4.look()); } }
      if (!t) r = await hand('trigger', { id, event: TRIG[id] }, `no trigger "${id}"`); else if (!hit) r = { how: 'real', soft: r.why };
    } else if (k === 'do') { r = await use(id); if (r.miss) r = await hand('interact', { id, kind: 'x', event: HOT[id], data: null }, r.miss); }
    else if (k === 'talk') { r = await use(id); if (r.miss) { const t = await ev((q) => window.__c4.target(q), id); r = t?.on || !t ? await hand('talk', { id: null, talk: id }, r.miss) : { how: 'hand', why: r.miss }; } }
    else if (k === 'bell') {
      const t = await ev((q) => window.__c4.target(q), id), a0 = s.area;
      if (t) { await ev(([x, z]) => window.__c4.put(x, z, 40, 110), [t.x, t.z]); await G.run(12); await ev(() => window.__c4.ring()); } else r = await hand('interact', { id, kind: 'bell', event: 'bell.ring', data: null }, `no bell "${id}"`);
      s = await until((q) => q.ready && q.area !== a0 && !q.go, 2400); if (s.area === a0) r.fail = `the bell "${id}" did not carry him over (${a0})`;
    } else if (k === 'exit') {
      const x = await ev((q) => window.__c4.exit(q), id), a0 = s.area;
      if (!x) { const to = { to_inn: ['inn_now', 'door'], to_eshville: ['eshville_now', 'default'] }[id]; if (to) { G.hands.push({ act: name, why: 'no such exit' }); await ev(([a, b]) => window.__c4.travel(a, b), to); r = { how: 'hand', why: 'no such exit' }; } else r = { how: 'real', fail: 'no such exit' }; }
      else if (x.locked) r = { how: 'real', fail: `the exit is shut (${x.locked})` };
      else { await ev(([X, Z]) => { const sc = window.__v2.scene, h = sc.sim.hero; const p = window.__c4.put(X, Z, 0, 120, true); if (p) { h.x = X; h.z = Z; } }, [x.x, x.z]); }
      if (!r.fail) { s = await until((q) => q.ready && q.area !== a0 && !q.go, 2400); if (s.area === a0) r.fail = `the exit did not open the way (${s.area} ${s.x},${s.z})`; }
    } else if (k === 'fight') {
      let q = await ev((g) => window.__c4.group(g), id); if (!q.all) r = await hand('group.clear', { group: id }, `no group "${id}"`);
      else { if (q.at) { const near = await ev(([x, z]) => window.__c4.put(x, z, 120, 420), q.at); r.at = near; } r.waves = 0; let idle = 0;
        for (let n = 0; n < 60 && q.n; n++) { const f = await ev((g) => window.__c4.fell(g, false), id); if (f) { r.waves++; idle = 0; } else if (++idle > 14) { r.soft = `${q.n} of them never came (${q.hid} waiting, ${q.act} awake)`; await ev((g) => window.__c4.fell(g, true), id); } await G.run(40); q = await ev((g) => window.__c4.group(g), id); } }
    } else if (k === 'light') {
      const L = await ev((q) => window.__c4.light(q), id), grp = Object.keys(LIT).find((g) => LIT[g].includes(id)), kind = grp === 'chapel' ? 'candle' : grp === 'court' ? 'thorn' : 'mirror';
      if (L) { if (!L.lit) { let ok = false; for (let n = 0; n < 4 && !ok; n++) { const c = L.area ? [(L.area.x0 + L.area.x1) / 2, L.area.z0] : [L.x, L.z]; await ev(([x, z, r]) => window.__c4.put(x, z - r, 0, 120), [...c, 90 + n * 20]); await G.run(24); r.aim = await ev(([x, z]) => window.__c4.call(x, z), c); await G.run(150, 'play.light:' + id); ok = (await ev(() => window.__c4.evs())).some((e) => e === 'play.light:' + id); } if (ok && kind === 'candle' && !(await ev(() => window.__c4.hold()))) { await G.run(900, 'play.blown'); if (!(await ev(() => window.__c4.evs())).some((e) => e === 'play.blown:' + id)) r.soft = 'the wind did not take it in 15 s'; } if (!ok) r.fail = `her light did not reach "${id}" (aimed at ${r.aim})`; await G.run(90); } else r.soft = 'was lit already'; }
      else {
        const F = new Set((await ev(() => window.__c4.info())).flags); r = await hand('play.light', { id, kind, group: grp }, `no light "${id}"`); await G.settle();
        if (grp === 'chapel' && !F.has('lantern_found')) { if (!F.has('shutter_n') || !F.has('shutter_s')) await ev((q) => window.__c4.hand('play.blown', { id: q }), id); }
        else { byHand.add(id); const n = LIT[grp].filter((q) => byHand.has(q)).length; await ev((d) => window.__c4.hand('play.lightCount', d), { group: grp, n }); await G.settle(); if (n === LIT[grp].length) await ev((d) => window.__c4.hand('play.lightClear', d), { group: grp }); }
      }
    } else if (k === 'ring') {
      let S = await ev(() => window.__c4.stills());
      if (!S.length && !(await ev(() => window.__v2.scene.sim.still.length))) { r = await hand('play.stilledHit', { id: 's1' }, 'no stopped figures'); await G.settle(); await ev(() => window.__c4.hand('play.stilledClear', { group: 'hall' })); }
      else { await ev(([x, z]) => window.__c4.put(x, z, 70, 160), S[0]); await G.run(8); for (let n = 0; n < 4; n++) { r.inp = await ev(([x, z]) => window.__c4.strike(x, z), S[0]); await G.run(60, 'play.stilledHit'); if ((await ev(() => window.__c4.evs())).some((e) => e.startsWith('play.stilledHit'))) { r.hit = true; break; } } if (!r.hit) r.soft = 'the whip did not meet a stopped figure'; await G.settle(); }
      if (S.length) for (let n = 0; n < 12 && S.length; n++) { await ev(([x, z]) => window.__c4.put(x, z, 60, 160), S[0]); await G.run(8); await ev(() => window.__c4.echo()); await G.run(150); S = await ev(() => window.__c4.stills()); }
    } else if (k === 'fall') { const d0 = s.deaths; await ev(() => window.__c4.fall()); s = await until((q) => q.ready && !q.dead && q.deaths > d0 && !q.go, 2400); }
    else if (k === 'boss') {
      const N = { clamp: ['play.bossClamp', { id: 'elsebeth' }], tie: ['play.tie', { id: 'elsebeth' }], nobell: ['play.noBell', {}], bind: ['play.bossBind', { id: 'elsebeth' }], unbind: ['play.bossUnbind', { id: 'elsebeth' }], kneel: ['boss.phase', { boss: 'elsebeth', phase: 'kneel' }], knell: ['boss.phase', { boss: 'elsebeth', phase: 'sent' }] }[id];
      if (id === 'knell') await ev(() => window.__c4.gone());
      r = await hand(N[0], N[1], (await ev(() => window.__c4.boss())) ? 'the fight itself is not played by this tool' : 'the fight itself is not played by this tool (she is put away before the anchor bell)');
    }
    r.s = await G.settle(); return r;
  };
  G.close = async () => { await browser.close().catch(() => {}); srv.close?.(); };
  return G;
}
