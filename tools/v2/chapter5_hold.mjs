// HOLD lane (piece 4): the scene of the smith's chain (docs/v2/PIECE4.md 10.4) in the REAL page, with every kind of thumb. The third stroke is made by the rules, from there on the touches are real pointer events on the button.
//   node tools/v2/chapter5_hold.mjs --save <a save of ev6_stroke_2, ev6_chain_talk or ev6_relief_bern> --out <dir> [--only down,up,slip,hammer,never,late,pause] [--shots 1] [--device fold_open] [--res 0.5] [--key 1: the key of the keyboard instead of a finger]
//   down    the thumb lies on the button before the scene and stays: 6 s after the bell it lets go by itself     up      he presses at the first word and lets go when the fire-pot is there
//   slip    he lets go in the second page, presses again, lets go at the pot                                      hammer  ten presses a second all the way
//   never   nobody touches anything                                                                             late    no touch until the pot, then a press and a release
//   pause   the pause is opened while he holds, closed again
// Exit 1: a page error, a page hurried by a press, the story not going on to ev6_let_go, the letting go at the wrong time.
import fs from 'node:fs';
import { open5, argsOf } from './chapter5_page.mjs';

const A = argsOf(process.argv.slice(2)); if (!A.save || !A.out) { console.error('usage: see the head of tools/v2/chapter5_hold.mjs'); process.exit(2); }
const OUT = String(A.out); fs.mkdirSync(OUT, { recursive: true }); const o = JSON.parse(fs.readFileSync(String(A.save), 'utf8')), SAVE = typeof (o.save ?? o) === 'string' ? o.save ?? o : JSON.stringify(o.save ?? o);
const want = String(A.only ?? 'down,up,slip,hammer,never,late,pause').split(','); let bad = 0; const G = await open5({ res: A.res ?? 0.4, device: A.device, extra: '&v2play=1' });
const lines = [], ok = (c, m) => { if (!c) bad++; const t = `${c ? 'ok  ' : 'FAIL'} ${m}`; lines.push(t); console.log(t); };

/** in the page: a thumb and a clock. T.step(n) runs n ticks; the thumb's plan is asked in every tick */
function hands(kind) {
  const g = window.__game, sc = window.__v2.scene, H = sc.host, T = (window.__th = { kind, t: 0, down: false, log: [], page: '', pot: -1, done: false, n: 0, t0: -1 }), fire = (type) => { const x = T.at[0], y = T.at[1]; window.dispatchEvent(new PointerEvent(type, { pointerId: 77, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, width: 14, height: 14 })); };
  T.press = (on) => { if (on === T.down) return; T.down = on; T.log.push([T.t, on ? 'press' : 'lift']); fire(on ? 'pointerdown' : 'pointerup'); };
  const plan = { down: () => T.press(true), never: () => {}, up: (s) => T.press(s.ph === 'lines' && s.n >= 1 || (s.ph === 'pot' && s.at < 40)), slip: (s) => T.press(s.ph === 'lines' ? !(s.n === 2 && s.in > 20 && s.in < 70) : s.ph === 'pot' && s.at < 60), hammer: () => T.press(T.t % 6 < 3), late: (s) => T.press(s.ph === 'pot' && s.at > 60 && s.at < 90), pause: (s) => T.press(s.ph === 'lines' || (s.ph === 'pot' && s.at < 60)) }[kind];
  let page = '', in0 = 0, n = 0, pot0 = -1;
  T.step = (k) => {
    for (let i = 0; i < k; i++) {
      const gr = H.grip, d = sc.hud.modal === 'dialog' ? sc.hud.metrics().dialog : null, key = d ? H.st.running + '|' + (H.dir.d?.text ?? '') : ''; if (key !== page) { if (page) T.log.push([T.t, `page read ${((T.t - in0) / 60).toFixed(2)} s: ` + page.slice(-14).replace(/\n/g, ' ')]); page = key; in0 = T.t; if (key) n++; }
      if (gr?.st && T.t0 < 0) { T.t0 = T.t; n = 1; T.log.push([T.t, 'the button is his']); } if (gr?.ph === 'pot' && pot0 < 0) { pot0 = T.t; T.log.push([T.t, 'the pot']); }
      if (T.ready !== false) plan({ ph: gr?.st ? gr.ph : '', n, in: T.t - in0, at: pot0 < 0 ? -1 : T.t - pot0 });
      sc.sim.hero.hp = sc.sim.hero.hpMax; g.tick(1 / 60); T.t++;
      if (H.st.isDone('ev6_let_go')) { T.done = true; break; }
      if (T.t0 >= 0 && !gr?.st && T.out === undefined) { T.out = T.t; T.log.push([T.t, 'over']); T.press(false); T.ready = false; }
      if (T.out !== undefined && sc.hud.modal === 'dialog' && T.t % 20 === 0) sc.hud.advanceDialog();
    }
    g.alpha = 1; g.render(); const L = H.dir.line3; return { t: T.t, done: T.done, run: H.st.running, ph: H.grip?.ph, st: H.grip?.st ? { ...H.grip.st } : null, slack: L?.slack, live: !!L?.live, way: H.grip?.way, modal: sc.hud.modal, text: H.dir.d?.text ?? '', mode: H.dir.mode, slips: H.grip?.slips, out: T.out ?? -1, music: H.musicId };
  };
  // where the button is drawn while it is held (the pad's own numbers)
  const el = sc.hud.metrics().pad; T.pad = JSON.parse(JSON.stringify(el ?? null)); return T.pad;
}

for (const kind of want) {
  const e0 = G.errors.length; let s = await G.boot(SAVE); if (s.area !== 'forge_past') { ok(false, `${kind}: the save stands in ${s.area}, not in forge_past`); continue; }
  // to the third stroke: the waves fall, the smith strikes
  if (!(await G.ev(() => window.__v2.scene.host.st.isDone('ev6_chain_talk')))) await G.doAct('go:furnace');
  let n = -1; for (let i = 0; i < 220; i++) { n = await G.ev(() => window.__v2.scene.sim.mv?.smith?.n ?? -1); if (await G.ev(() => window.__v2.scene.host.st.running === 'ev6_chain')) break; await G.ev(() => { window.__c4.fell('chain_waves', false); if (!window.__pt) { window.__pt = 1; window.__c4.put(1500, 1900, 0, 120); } }); await G.run(30, 'play.stroke:chain'); if (n >= 2 && (await G.ev(() => window.__v2.scene.host.st.running === 'ev6_chain'))) break; }
  if (!(await G.ev(() => window.__v2.scene.host.st.running === 'ev6_chain'))) { ok(false, `${kind}: the third stroke never came: ` + JSON.stringify(await G.ev(() => { const q = window.__v2.scene.sim.mv.smith; return { ...q, T: 0, gr: window.__c4.group('chain_waves'), run: window.__v2.scene.host.st.running, st: window.__c4.state() }; }))); continue; }
  const pad = await G.ev(hands, kind); await G.ev(() => { const T = window.__th, p = T.pad, b = (p?.buttons ?? []).find((q) => q.id === 'attack'); T.at = b ? [b.cx, b.cy] : [window.innerWidth - 110, window.innerHeight - 110]; });
  if (kind === want[0]) console.log('pad: ' + JSON.stringify(pad).slice(0, 700));
  const L = []; let shot = 0, paused = false, last = ''; for (let i = 0; i < 400; i++) {
    s = await G.ev((n) => window.__th.step(n), A.shots ? 6 : 30); const tag = `${s.ph}|${s.text.slice(0, 8)}|${s.out > 0 ? 1 : 0}`; if (!A.shots || i % 5 === 0) L.push([s.t, s.ph, s.st ? +s.st.k.toFixed(2) : '-', s.st?.word ?? '', +(s.slack ?? 0).toFixed(2), s.live ? 'line' : 'no line', s.mode, s.modal ?? '', +(s.way ?? 0).toFixed(1)].join(' '));
    if (A.shots && (tag !== last || i % 10 === 0) && shot < 40) { await G.page.screenshot({ path: `${OUT}/${kind}_${String(shot++).padStart(2, '0')}_t${s.t}.png` }).catch(() => {}); last = tag; }
    if (kind === 'pause' && s.ph === 'lines' && s.t > 0 && !paused && s.st?.k > 0.8) { paused = true; await G.ev(() => { const sc = window.__v2.scene; sc.hud.openPause({}); for (let k = 0; k < 40; k++) window.__game.tick(1 / 60); window.__th.press(false); for (let k = 0; k < 20; k++) window.__game.tick(1 / 60); sc.hud.closePause(); }); }
    if (s.done) break;
  }
  const log = await G.ev(() => ({ T: window.__th.log, G: window.__v2.scene.host.grip.log, slips: window.__v2.scene.host.grip.slips, flag: window.__v2.scene.host.st.flag('p4_chain_cut'), item: window.__v2.scene.host.st.state.items.old_hammer ?? 0, obj: window.__v2.scene.host.st.state.objective }));
  fs.writeFileSync(`${OUT}/${kind}.txt`, L.join('\n') + '\n' + JSON.stringify(log, null, 1)); const pages = log.T.filter((q) => String(q[1]).startsWith('page read') && !/let_go/.test(q[1])), pot = log.T.find((q) => q[1] === 'the pot')?.[0] ?? -1, over = log.T.find((q) => q[1] === 'over')?.[0] ?? -1, E = G.errors.slice(e0);
  const sec = (over - pot) / 60, w = { down: [5.8, 6.8], never: [5.8, 6.8], up: [0.6, 1.6], slip: [0.9, 1.9], hammer: [0, 1], late: [1.4, 2.6], pause: [0.9, 1.9] }[kind];
  ok(s.done && log.flag && log.item === 1 && pot > 0 && sec >= w[0] && sec <= w[1] && !E.length, `${kind}: done ${s.done} · flag ${log.flag} · hammer ${log.item} · goal ${log.obj} · let go ${sec.toFixed(2)} s after the pot (${w.join('..')}) · slips ${log.slips} · ${pages.map((q) => q[1].slice(10, 16)).join(' ')} · errors ${E.length}${E[0] ? ' ' + E[0].text : ''}`); console.log('     ' + JSON.stringify(log.G));
}
await G.close(); fs.writeFileSync(`${OUT}/hold.txt`, lines.join('\n') + '\n'); console.log(bad ? 'FAIL ' + bad : 'ALL OK'); process.exit(bad ? 1 : 0);
