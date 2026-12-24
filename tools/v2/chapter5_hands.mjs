// AUDIT lane (piece 4, round 5): ODD HANDS in the REAL page: real pointer events on the pad's own buttons, the game's own clock.
//   node tools/v2/chapter5_hands.mjs --out <dir> [--saves <out of chapter5_beats.mjs --bran 1>/saves] [--only pairs,held,oath,moon,left] [--device fold_open] [--res 0.4]
//   pairs   as the hunter and as Bran: every two buttons in the same tick, then all of them at once; two seconds later he is free, nothing is charging, the stick moves him
//   held    a thumb lies on a button while the scene changes (the door into another place, the veil under which Bran takes over, back to the hunter): afterwards the button is up or it does what it shows, and a lifted thumb leaves nothing behind
//   oath    Bran's great blow, at six moments of it: the screen turned off and on, the pause opened and closed, the app closed and opened again (the rays are his again as long as nothing was struck)
//   moon    the hunter's great blow, the same three
//   left    the pad for the left hand and very large letters: every button inside the screen, none over another, the great blow and the call answer there; a picture of each
// Exit 1 on any fault or page error.
import fs from 'node:fs';
import { open5, argsOf } from './chapter5_page.mjs';

const A = argsOf(process.argv.slice(2)); if (!A.out || A.out === true) { console.error('usage: node tools/v2/chapter5_hands.mjs --out <dir> [--only pairs,held,oath,moon,left]'); process.exit(2); }
const OUT = String(A.out); fs.mkdirSync(OUT, { recursive: true }); const only = A.only && A.only !== true ? String(A.only).split(',') : null, want = (k) => !only || only.includes(k), J = JSON.stringify;
const fix = (f) => fs.readFileSync(new URL('./fixtures/' + f, import.meta.url), 'utf8'); let bad = 0, n = 0; const lines = [], ok = (c, m) => { n++; if (!c) bad++; const t = `${c ? 'ok  ' : 'FAIL'} ${m}`; lines.push(t); console.log(t); fs.writeFileSync(`${OUT}/hands.txt`, lines.join('\n') + '\n'); return c; };
const G = await open5({ res: A.res ?? 0.4, device: A.device, extra: '&v2play=1&branplay=1' });

/** in the page: thumbs by button name, a stick, the clock (pages of a talk are turned, he cannot die) */
function hands() {
  const g = window.__game, sc = window.__v2.scene, C = window.__c4, T = (window.__t = { id: {}, n: 100 }), ev = (type, id, x, y) => window.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: false, clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, width: 14, height: 14 }));
  T.pad = () => sc.hud.metrics().pad; T.names = () => T.pad().buttons.filter((b) => b.id !== 'pause').map((b) => b.id);
  T.down = (k) => { const b = T.pad().buttons.find((q) => q.id === k); if (!b || T.id[k]) return false; const p = (T.id[k] = { id: ++T.n, x: b.cx, y: b.cy }); ev('pointerdown', p.id, p.x, p.y); return true; };
  T.up = (k) => { const p = T.id[k]; if (!p) return false; delete T.id[k]; ev('pointerup', p.id, p.x, p.y); return true; }; T.upAll = () => { for (const k in T.id) T.up(k); };
  T.stick = (dx, dy) => { const s = T.pad().stick; if (T.st === undefined) { T.st = ++T.n; ev('pointerdown', T.st, s.cx, s.cy); } ev('pointermove', T.st, s.cx + dx * s.r, s.cy + dy * s.r); }; T.unstick = () => { if (T.st === undefined) return; const s = T.pad().stick; ev('pointerup', T.st, s.cx, s.cy); T.st = undefined; };
  T.run = (k) => { g._pageHidden = true; for (let i = 0; i < k; i++) { if (sc.sim && !sc.sim.hero.dead) sc.sim.hero.hp = sc.sim.hero.hpMax; if (sc.hud.modal === 'dialog' && i % 8 === 0) sc.hud.advanceDialog(); g.tick(1 / 60); } return T.s(); };
  T.s = () => { const s = sc.sim, h = s?.hero; if (!h) return { ready: false }; return { ready: !!window.__v2.ready, area: window.__v2.area, who: sc.heroId, x: Math.round(h.x), z: Math.round(h.z), act: h.act ?? null, move: h.move?.id ?? null, charging: !!h.charging, guard: !!h.guard, dead: !!h.dead, freeze: !!s.U.freeze, uon: !!s.U.on, rays: s.bran ? +s.bran.rays.toFixed(2) : null, moon: +(+h.reso).toFixed(2), modal: sc.hud.modal ?? null, run: sc.host.st.running ?? null, slow: s.stop ?? 0, chooser: s.chooser?.on ?? null, idle: C.idle(), held: Object.fromEntries(['attack', 'jump', 'dash', 'skill1', 'skill2', 'ult', 'guard'].filter((k) => g.input.down(k)).map((k) => [k, 1])), pads: T.pad().buttons.filter((b) => b.down).map((b) => b.id) }; };
  /** nobody near: the foes of this place sleep far from him */
  T.quiet = () => { for (const e of sc.sim.enemies) if (!e.dead) { e.active = false; e.wakeBy = 'trigger'; } };
  T.off = () => { const d = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden'); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('blur')); void d; return localStorage.getItem('bn.v2.save'); };
  T.onAgain = () => { delete document.visibilityState; delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); return sc.hud.modal ?? null; };
}
const T = (f, ...a) => G.ev(([k, x]) => window.__t[k](...x), [f, a]), S = () => T('s');
const boot = async (save) => { const s = await G.boot(save); await G.ev(hands); return s; };
const errs = (what, e0) => { const E = G.errors.slice(e0); if (E.length) ok(false, `${what}: ${E.length} page error(s): ${E[0].text}`); };
/** Bran at the mouth of the corridor, the hunter in the hub's rail room */
const asBran = async () => { await boot(fix('bran_loan_save.json')); await G.ev(() => window.__c4.put(2300, 1000, 0, 80)); for (let i = 0; i < 60; i++) { const s = await T('run', 60); if (s.who === 'bran' && s.idle) break; } await T('run', 90); return S(); };
const asKael = async () => { await boot(fix('bran_loan_save.json')); await T('run', 60); return S(); };
/** he is free again: no act, no charge, no button left down, the stick moves him */
const free = async (what) => {
  let s = null; for (let i = 0; i < 20; i++) { s = await T('run', 30); if (!s.act && !s.move && !s.charging && s.idle) break; } const a = s; await T('stick', -0.9, 0); s = await T('run', 14); await T('unstick'); const b = s; let d = Math.hypot(b.x - a.x, b.z - a.z); if (d < 12) { await T('stick', 0.9, 0); s = await T('run', 20); await T('unstick'); d = Math.max(d, Math.hypot(s.x - a.x, s.z - a.z)); } await T('run', 12);
  const F = [a.act ? 'act ' + a.act : '', a.move ? 'move ' + a.move : '', a.charging ? 'charging' : '', a.freeze ? 'the foes stand frozen' : '', a.idle ? '' : `not free ${J([a.run, a.modal, a.dead])}`, Object.keys(a.held).length ? 'keys down ' + Object.keys(a.held) : '', a.pads.length ? 'buttons down ' + a.pads : '', d < 12 ? 'the stick does not move him' : ''].filter(Boolean); return F.join(' · ');
};

try {
  if (want('pairs')) for (const [who, start] of [['bran', asBran], ['kael', asKael]]) {
    const e0 = G.errors.length, s0 = await start(); if (!ok(s0.who === who && s0.idle, `pairs: he is ${who}: ${J([s0.area, s0.x, s0.z, s0.rays, s0.moon])}`)) continue; const N = await T('names'), at = [s0.x, s0.z]; let m = 0; const L = [];
    for (let i = 0; i < N.length; i++) for (let j = i + 1; j <= N.length; j++) {
      const keys = j === N.length ? (i === 0 ? N : null) : [N[i], N[j]]; if (keys === null) continue; await T('quiet'); await G.ev(([x, z]) => { window.__c4.put(x, z, 0, 60); const q = window.__v2.scene.sim; if (q.bran) q.bran.rays = 5; q.hero.reso = q.hero.resoMax ?? 3; q.hero.callCd = q.hero.bellCd = 0; }, at);
      await G.ev((k) => { for (const q of k) window.__t.down(q); }, keys); await T('run', 26); await T('upAll'); const f = await free(''); m++; if (f) L.push(`${keys.join('+')}: ${f}`);
    }
    ok(!L.length, `pairs as ${who}: ${m} chords of ${N.join(' ')}${L.length ? ' · ' + L.slice(0, 6).join(' | ') : ''}`); errs('pairs ' + who, e0);
  }
  if (want('held')) {
    for (const key of ['attack', 'skill', 'bell', 'roll', 'burst']) {
      const e0 = G.errors.length; await asKael(); await G.ev(() => window.__c4.put(2200, 1000, 0, 60)); await T('run', 6); await T('down', key); await G.ev(() => window.__c4.put(2300, 1000, 0, 80)); let s = null; for (let i = 0; i < 60; i++) { s = await T('run', 30); if (s.who === 'bran' && s.idle) break; } const a = await T('run', 60); await T('up', key); const b = await T('run', 20), f = await free('');
      ok(b.who === 'bran' && !f, `held ${key} while the veil gives him over: ${a.act ?? '-'} ${a.move ?? '-'} · lifted: ${b.act ?? '-'} ${b.move ?? '-'}${f ? ' · ' + f : ''}`); errs('held ' + key, e0);
    }
    for (const key of ['attack', 'roll']) {   // the door out of the place
      const e0 = G.errors.length; await boot(fs.readFileSync('tools/v2/fixtures/saves_p2/e_card_r2_open.json', 'utf8').startsWith('{"save"') ? J(JSON.parse(fs.readFileSync('tools/v2/fixtures/saves_p2/e_card_r2_open.json', 'utf8')).save) : J(JSON.parse(fs.readFileSync('tools/v2/fixtures/saves_p2/e_card_r2_open.json', 'utf8')).save ?? JSON.parse(fs.readFileSync('tools/v2/fixtures/saves_p2/e_card_r2_open.json', 'utf8'))));
      await G.ev(() => { window.__c4.tapCard = true; }); await G.settle(); await G.run(60); await G.settle(); await G.ev(hands); const q = await G.ev(() => window.__c4.exit('to_eshville')); await T('down', key); await G.ev(([x, z]) => window.__c4.put(x, z, 0, 40, true), [q.x, q.z]); await G.run(20); let s = null; for (let i = 0; i < 40; i++) { s = await G.settle(); if (s.area === 'eshville_now' && s.idle) break; await G.run(30); } const a = await S(); await T('up', key); const f = await free('');
      ok(a.area === 'eshville_now' && !f, `held ${key} through a door: ${a.area} ${a.x},${a.z}${f ? ' · ' + f : ''}`); errs('door ' + key, e0);
    }
  }
  for (const [part, who] of [['oath', 'bran'], ['moon', 'kael']]) if (want(part)) {
    const full = who === 'bran' ? 5 : 3, val = (s) => (who === 'bran' ? s.rays : s.moon);
    const begin = async () => { await (who === 'bran' ? asBran() : asKael()); await G.ev(([w]) => { const q = window.__v2.scene.sim; if (w === 'bran') q.bran.rays = 5; q.hero.reso = q.hero.resoMax ?? 3; }, [who]); await T('run', 4); await T('down', 'burst'); await T('run', 3); await T('up', 'burst'); return S(); };
    for (const at of (A.at && A.at !== true ? String(A.at).split(',').map(Number) : [2, 60, 120])) for (const how of ['off', 'pause', 'closed']) {
      const e0 = G.errors.length, s0 = await begin(); await T('run', at); const s1 = await S(); let extra = '';
      if (how === 'off') { await T('off'); const m = await T('onAgain'); extra = 'came back to ' + (m ?? 'the game'); await G.ev(() => { if (window.__v2.scene.hud.modal === 'pause') window.__v2.scene.hud.closePause(); }); }
      if (how === 'pause') { await G.ev(() => { window.__v2.scene._pause(); window.__t.run(30); window.__v2.scene.hud.closePause(); }); }
      if (how === 'closed') { const sv = await T('off'); await boot(sv); const s2 = await S(), o = JSON.parse(sv), struck = await Promise.resolve(false); void struck; extra = `saved ${o.reso}${o.moon !== undefined ? ' moon ' + o.moon : ''}`; const back = val(s2); ok(s2.who === who && back >= full - 0.01, `${part} at tick ${at}, the app closed (${s1.act ?? 'over'}): ${extra} · opened: ${s2.who} with ${back} of ${full}`); }
      const f = await free(''); ok(!f && !!s0.act, `${part} at tick ${at} ${how} (${s0.act} -> ${s1.act ?? 'over'}) ${extra}${f ? ' · ' + f : ''}`); errs(`${part} ${at} ${how}`, e0);
    }
  }
  if (want('left')) for (const [who, start] of [['bran', asBran], ['kael', asKael]]) for (const size of ['normal', 'xlarge']) {
    const e0 = G.errors.length; await start(); await G.ev((z) => { const g = window.__game; g.settings.touchLeftHanded = true; g.settings.textSize = z; g.resize(); g.dirty = true; }, size); await T('run', 30); const p = await T('pad'), B = p.buttons, V = await G.ev(() => [innerWidth, innerHeight]), F = [];
    for (const b of B) if (b.cx - b.d / 2 < 0 || b.cy - b.d / 2 < 0 || b.cx + b.d / 2 > V[0] || b.cy + b.d / 2 > V[1]) F.push(b.id + ' leaves the screen'); for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) if (Math.hypot(B[i].cx - B[j].cx, B[i].cy - B[j].cy) < (B[i].d + B[j].d) / 2 - 1) F.push(`${B[i].id} lies over ${B[j].id}`);
    const at = B.find((b) => b.id === 'attack'); if (at.cx > V[0] / 2) F.push('the attack button is still on the right'); await G.page.screenshot({ path: `${OUT}/left_${who}_${size}.jpg`, type: 'jpeg', quality: 75 });
    await G.ev(() => { const q = window.__v2.scene.sim; if (q.bran) q.bran.rays = 5; q.hero.reso = q.hero.resoMax ?? 3; }); await T('run', 4); await T('down', 'burst'); const s = await T('run', 6); await T('up', 'burst'); if (!s.act) F.push('the great blow does not answer'); const f = await free(''); if (f) F.push(f);
    ok(!F.length, `left hand, letters ${size}, ${who}: ${B.length} buttons, letters ${p.labelPx}${F.length ? ' · ' + F.join(' · ') : ''}`); errs('left ' + who, e0);
  }
} catch (e) { ok(false, 'STOPPED ' + String(e?.stack ?? e).slice(0, 600)); }
await G.close(); console.log(bad ? `FAIL ${bad} of ${n}` : `ALL OK (${n})`); process.exit(bad ? 1 : 0);
