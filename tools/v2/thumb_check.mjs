// THUMB (12-24): a thumb that stays on the glass while the pad is away (a talk, a panel, a camera cut) - in the real page, by pointer events on the pad's own handlers.
//   node tools/v2/thumb_check.mjs --saves <chapter 1 bot saves> [--save 010] [--devices fold_open,phone2] [--root <tree>]
// What must hold: the finger that held the stick goes on after the talk (he walks on); one lifted meanwhile is forgotten (he stands); one that came down meanwhile does nothing until it moves,
// then it is the stick; a finger that only got the stick back gives way to a new one; after a blur nothing is remembered. Exit code 1 when one of them fails.
import fs from 'node:fs';
import { openGame, argsOf } from './chapter4_page.mjs';

const args = argsOf(process.argv.slice(2)), ROOT = String(args.root ?? new URL('../..', import.meta.url).pathname), SAVES = String(args.saves ?? '/tmp/claude-0/v3d/chain_rel4/chapter1/saves');
const DEVS = String(args.devices ?? 'fold_open,phone2').split(','), NEED = String(args.save ?? '014');
let bad = 0, good = 0; const ok = (n, c, d = '') => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${d ? '  (' + d + ')' : ''}`); if (c) good++; else bad++; };
const f = fs.readdirSync(SAVES).find((x) => x.startsWith(NEED + '_')); if (!f) throw new Error('no save ' + NEED + ' in ' + SAVES);
const raw = JSON.parse(fs.readFileSync(SAVES + '/' + f, 'utf8')), sv = raw.save ?? raw, SAVE = typeof sv === 'string' ? sv : JSON.stringify(sv);

for (const dev of DEVS) {
  const G = await openGame({ root: ROOT.replace(/\/$/, ''), res: 0.35, device: dev });
  try {
    await G.boot(SAVE);
    const vp = await G.ev(() => [innerWidth, innerHeight]); await G.settle(); await G.page.touchscreen.tap(vp[0] * 0.5, vp[1] * 0.3); await G.run(90, 'never'); await G.settle();   // (what the save opens with - a talk, a lesson, a cut - is over first)
    const r = await G.ev(() => {
      const v = __v2, g = __game, sc = v.scene, h = sc.sim.hero, out = {}; g._pageHidden = true;
      for (const e of sc.sim.enemies) { e.hp = 0; if (!e.dead && e.state !== 'dead') sc.sim._kill(e); }
      for (let i = 0; i < 600 && (sc.host.st.busy || sc.hud.modal || sc.host.locks() || sc.locked); i++) g.tick(1 / 60); for (let i = 0; i < 90; i++) g.tick(1 / 60);   // (felling them may end a fight of the story: its talk and its cut run first)
      const pad = () => sc.hud.metrics().pad, M = pad(), Z = M.stick, R = Z.r, cx = Math.round(Z.cx), cy = Math.round(Z.cy);
      const fire = (t, id, x, y) => window.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: 'touch', isPrimary: id === 21, clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: t === 'pointerup' ? 0 : 1, width: 12, height: 12, pressure: t === 'pointerup' ? 0 : 0.5 }));
      const tick = (n) => { const x0 = h.x, z0 = h.z; for (let i = 0; i < n; i++) g.tick(1 / 60); return Math.round(Math.hypot(h.x - x0, h.z - z0)); };
      const home = [h.x, h.z], back = () => { h.x = home[0]; h.z = home[1]; h.vx = h.vz = 0; tick(8); };
      const talk = (during) => { sc.hud.showDialog({ speaker: '카엘', text: '…' }); tick(8); during?.(); tick(20); const y = Math.round(innerHeight * 0.3), x = Math.round(innerWidth * 0.75); let n = 0; while (sc.hud.modal === 'dialog' && n++ < 20) { fire('pointerdown', 31, x, y); fire('pointerup', 31, x, y); tick(6); } return sc.hud.modal ?? '-'; };
      const hold = (id, dx) => { fire('pointerdown', id, cx, cy); fire('pointermove', id, cx + dx, cy); };
      // which way is open: right or left
      hold(21, R); let D = 1; if (tick(24) < 40) { fire('pointerup', 21, cx, cy); back(); hold(21, -R); D = -1; tick(24); } fire('pointerup', 21, cx, cy); tick(10); back(); out.mode = g.input.mode; out.dir = D;
      { hold(21, D * R); out.walk = tick(24); const m = talk(); out.talkLeft = m; out.on = tick(24); out.live = pad().stick.live; fire('pointerup', 21, cx, cy); tick(12); out.stop = tick(20); back(); }
      { hold(21, D * R); tick(12); talk(() => fire('pointerup', 21, cx, cy)); tick(4); out.lifted = tick(24); back(); }
      { talk(() => fire('pointerdown', 41, cx + 10, cy - 10)); tick(4); out.fresh = tick(20); out.freshLive = pad().stick.live; fire('pointermove', 41, cx + 10 + D * R, cy - 10); out.moved = tick(24); fire('pointerup', 41, cx, cy); tick(12); out.stop2 = tick(20); back(); }
      { hold(21, D * R); tick(12); sc.hud.openPause(); tick(8); out.panel = sc.hud.modal; sc.hud.closePause(); tick(2); out.panelOn = tick(24); fire('pointerup', 21, cx, cy); tick(10); back(); }
      { const H = sc.host, keep = H.locks; hold(21, D * R); tick(12); H.locks = () => true; tick(20); out.cut = pad().cut; out.cutStill = tick(10); H.locks = keep; tick(2); out.cutOn = tick(24); fire('pointerup', 21, cx, cy); tick(10); back(); }
      { hold(21, D * R); tick(6); talk(); fire('pointerdown', 22, cx, cy); fire('pointermove', 22, cx, cy); tick(12); out.newer = tick(16); fire('pointermove', 22, cx + D * R, cy); out.newerWalk = tick(24); fire('pointerup', 22, cx, cy); fire('pointerup', 21, cx, cy); tick(12); out.stop3 = tick(16); back(); }
      { hold(21, D * R); tick(6); sc.hud.openPause(); tick(6); window.dispatchEvent(new Event('blur')); tick(4); sc.hud.closePause(); tick(4); out.blur = tick(24); fire('pointerup', 21, cx, cy); tick(4); }
      return out;
    });
    const T = JSON.stringify(r);
    ok(`${dev}: the stick works to begin with`, r.mode === 'touch' && r.walk > 40, `${r.walk} px in 0.4 s`);
    ok(`${dev}: a talk: the thumb that never left the stick walks on, and stops when it is lifted`, r.talkLeft === '-' && r.on > 40 && r.live && r.stop < 4, `on ${r.on}, after the lift ${r.stop}`);
    ok(`${dev}: a talk: a thumb lifted meanwhile is forgotten`, r.lifted < 4, r.lifted + ' px');
    ok(`${dev}: a talk: a thumb that came down meanwhile does nothing until it moves, then it is the stick`, r.fresh < 4 && !r.freshLive && r.moved > 40 && r.stop2 < 4, `still ${r.fresh}, moved ${r.moved}, after the lift ${r.stop2}`);
    ok(`${dev}: the pause panel: he walks on`, r.panel === 'pause' && r.panelOn > 40, `${r.panelOn} px`);
    ok(`${dev}: a camera cut: he stands while it runs and walks on after it`, r.cut === true && r.cutStill < 4 && r.cutOn > 40, `${r.cutStill} / ${r.cutOn} px`);
    ok(`${dev}: a new finger takes the stick from one that only got it back`, r.newer < 6 && r.newerWalk > 40 && r.stop3 < 4, `${r.newer} / ${r.newerWalk} / ${r.stop3} px`);
    ok(`${dev}: after a blur nothing is remembered`, r.blur < 4, r.blur + ' px');
    // FIRST USE (12-24, the owner: 「저 종 기술은 뭐야?」): the first short bell and the first call of the light are told in a line, once each; the skill button is named for what it does right now
    const u = await G.ev(() => {
      const v = __v2, g = __game, sc = v.scene, h = sc.sim.hero, out = {}, pad = () => sc.hud.metrics().pad, les = () => sc.hud.metrics().hud.lesson, M = sc.host.model;
      const tick = (n) => { for (let i = 0; i < n; i++) g.tick(1 / 60); };
      const tap = (id) => { const b = pad().buttons.find((q) => q.id === id), o = (t) => window.dispatchEvent(new PointerEvent(t, { pointerId: 61, pointerType: 'touch', isPrimary: true, clientX: b.cx, clientY: b.cy, bubbles: true, cancelable: true, button: 0, buttons: t === 'pointerup' ? 0 : 1, width: 12, height: 12 })); o('pointerdown'); tick(4); o('pointerup'); tick(24); };
      const name = () => pad().buttons.find((q) => q.id === 'skill').label, quiet = () => { sc.host.les.on = false; for (let i = 0; i < 1300 && les(); i++) tick(1); };
      M.first = {}; quiet(); tick(150); out.name = name();
      h.reso = h.resoMax; tap('bell'); out.bell = les()?.id ?? null; out.text = les()?.text ?? ''; quiet(); tick(150); tap('bell'); out.again = les()?.id ?? null; quiet();
      out.kept = JSON.stringify(sc.host.compose(sc.host.st.save()).scr.first ?? null);
      tick(200); h.reso = h.resoMax; h.callCd = 0; tap('skill'); out.call = les()?.id ?? null; out.act = h.act; out.text2 = les()?.text ?? ''; quiet(); tick(200);
      const P = { id: 'check', x: h.x + 60, y: h.y, z: h.z, h: 150, to: [h.x + 140, h.z] }; sc.sim.hookPoints.push(P); tick(3); out.ring = name(); sc.sim.hookPoints.pop(); tick(3); out.after = name();
      M.first = {}; const S = JSON.parse(JSON.stringify(sc.host.compose(sc.host.st.save()).scr)); out.none = 'first' in S;
      return out;
    });
    const U = JSON.stringify(u);
    ok(`${dev}: the first short bell of a game says what it did, once`, u.bell === 'first.echo' && u.text.includes('적을') && u.again === null && u.kept === '["echo"]', U);
    ok(`${dev}: the first call of the light says what it did`, u.call === 'first.call' && u.text2.includes('등불'), u.text2);
    ok(`${dev}: the skill button is named for what it does: the light, the whip at a ring, the light again`, u.name === '등불' && u.ring === '걸기' && u.after === '등불' && u.none === false, `${u.name} / ${u.ring} / ${u.after}`);
    ok(`${dev}: page errors`, G.errors.length === 0, G.errors.slice(0, 2).join(' | '));
    if (bad) console.log('     ' + T);
  } finally { await G.close?.(); }
}
console.log(bad ? `FAILED: ${good} passed, ${bad} failed` : `OK: ${good} passed, 0 failed`); process.exit(bad ? 1 : 0);
