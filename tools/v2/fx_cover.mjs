// FX lane (2026-12-22) — A HIT'S LIGHT MUST NOT HIDE WHO WAS STRUCK. How much of the struck body's own pixels the effect covers, frame by frame after the blow.
//   node tools/v2/fx_cover.mjs [--rows bat_c1,ghost_c3,...] [--device fold_open] [--res 0.5] [--tier mid] [--out /tmp/claude-0/v3d/fx/cover] [--limit 20] [--split] [--whipback]
// One browser, scene v2g without the story; the hero is put, the enemy stands asleep where it was put, the attack goes in through the pad's own pointer handlers
// (whip_lib). From the tick of the contact on, every tick (60 Hz; the world stands in the hit-stop) is drawn four times and read from the frame buffer:
//   A = the game's picture · B = the same tick with nothing of the effects (no particles, quads, meshes, rings, effect lights, white of the hit) · M = the body's own pixels
//   (two draws: the body left out / the body all white; the blended pixels of its outline are not counted). A body pixel counts as COVERED when its largest channel differs by more than 64 of 255 between A and B.
//   columns: all = covered by everything · fx = by the drawn effects alone (particles, quads, meshes, rings; no light, no white) · white = by the white of the hit alone ·
//   light = by the effect lights alone · blown = body pixels over 235 in every channel in A (B's own subtracted)
// The rule (docs/v2/FX.md 17.8): from the THIRD drawn frame of a blow on, `all` stays at or under --limit percent. The first two frames are the flash itself.
// Exit 1 on a row over the limit or a page error. Writes <out>/cover.json and a strip of crops per row (<row>.png: A over B, 3x).
import fs from 'node:fs';
import { launch, argsOf } from './whip_lib.mjs';
const args = argsOf(process.argv), DEV = String(args.device || 'fold_open'), OUT = String(args.out || '/tmp/claude-0/v3d/fx/cover'), LIMIT = Number(args.limit ?? 20), RES = String(args.res || '0.5'), TIER = String(args.tier || 'mid');
const C1 = [[2, 'down', 'attack'], [5, 'up', 'attack']], C3 = [...C1, [13, 'down', 'attack'], [16, 'up', 'attack'], [26, 'down', 'attack'], [29, 'up', 'attack']], CHG = [[2, 'down', 'attack'], [52, 'up', 'attack']];
const PL = [[2, 'down', 'jump'], [5, 'up', 'jump'], [14, 'down', 'attack'], [17, 'up', 'attack']];
const K = { bat: 'bat', ghost: 'grave_ghost', soldier: 'skeleton_soldier', mage: 'skeleton_mage', corpse: 'plague_corpse', armor: 'gravekeeper_armor' };
const ROWS = {};
for (const k of ['bat', 'ghost', 'soldier', 'mage', 'corpse', 'armor']) { ROWS[k + '_c1'] = { kind: K[k], ev: C1, d: 70, want: 'c1' }; ROWS[k + '_c3'] = { kind: K[k], ev: C3, d: 80, want: 'c3' }; ROWS[k + '_kill'] = { kind: K[k], ev: C1, d: 70, want: 'c1', kill: true }; ROWS[k + '_finish'] = { kind: K[k], ev: C1, d: 70, want: 'c1', kill: true, yard: true }; }
ROWS.soldier_whip = { kind: K.soldier, ev: CHG, d: 170, want: 'whip' }; ROWS.soldier_plunge = { kind: K.soldier, ev: PL, d: 46, want: 'plunge' }; ROWS.ghost_whip = { kind: K.ghost, ev: CHG, d: 170, want: 'whip' };
// the hero struck: by the mage's bolt, by a sword
ROWS.hero_shot = { kind: K.mage, d: 200, hero: true, awake: true, n: 260 }; ROWS.hero_sword = { kind: K.soldier, d: 70, hero: true, awake: true, n: 200 };
for (const [n, A] of [['sweep', 'Q_SWEEP'], ['scream', 'Q_SCREAM']]) { ROWS['hero_' + n] = { kind: 'banshee_queen', d: 130, hero: true, atk: A, n: 120 }; ROWS['queen_' + n] = { kind: 'banshee_queen', d: 130, self: true, hero: true, atk: A, n: 120 }; }   // (the hero in her voice · the queen herself in it)
const DEF = 'bat_c1,bat_c3,bat_kill,bat_finish,ghost_c1,ghost_c3,ghost_kill,soldier_c1,soldier_c3,soldier_finish,hero_shot,hero_sword,hero_sweep,queen_sweep';
const WANT = args.rows === 'all' ? Object.keys(ROWS) : String(args.rows || DEF).split(',');

function install2() {
  const v = window.__v2, sc = v.scene, g = window.__game, W = window.__W, C = (window.__C = {});
  W.clear(); W.drawEvery = 0; { const TR = sc.area?.triggers ?? []; for (const t of TR) if (t.wake) sc.fired.add(t.id); }
  C.ST = W.straight(sc.sim.hero.x, sc.sim.hero.z);
  const read = () => { const gl = sc.glr.gl, GC = sc.glr.canvas, w = GC.width, h = GC.height, a = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); return { w, h, a }; };
  /** one draw of the tick as it stands. o: fx (draw the effects), light (effect lights), white (the white of the hit), body: 'no' | 'white' */
  C.draw = (act, o) => {
    const fx = sc.fx, R = fx.rings, L = fx.lights, F = fx.feel.screen, n0 = R.live, g3 = R.g[3], col = L.col, zero = C.z || (C.z = new Float32Array(col.length)), dr = fx.draw, ad = act.draw, hero = act === sc.heroA, hf = act.opt.flash, ha = act.hitAge, wd = sc.wr ? sc.wr.draw : null, fl = F.flash ? F.flash[3] : 0;
    if (!o.fx) { fx.draw = () => {}; R.live = 0; R.g[3] = 0; if (F.flash) F.flash[3] = 0; }
    const pd = fx.particles.draw, qd = fx.quads.draw; if (o.fx === 'p') fx.quads.draw = () => {}; if (o.fx === 'q') fx.particles.draw = () => {};   // (--split: the particles alone, the quads alone)
    if (!o.light) L.col = zero;
    if (!o.white) { act.hitAge = 9; if (hero) act.opt.flash = 0; }
    if (o.body === 'no') act.draw = () => {};
    if (o.body === 'white') { if (hero) act.opt.flash = 1; else act.hitAge = 0; }
    if (o.body && sc.wr) sc.wr.draw = () => {};   // (the lash is not the body: M is taken without it, and it is in A and B alike)
    g.alpha = 1; g.render(); const f = read();
    fx.draw = dr; fx.particles.draw = pd; fx.quads.draw = qd; R.live = n0; R.g[3] = g3; if (F.flash) F.flash[3] = fl; L.col = col; act.draw = ad; act.hitAge = ha; act.opt.flash = hf; if (sc.wr) sc.wr.draw = wd;
    return f;
  };
  /** --whipback: what the numbers would be if the whip's own ring and flash of a hit (src/v2/whip/fxlink.js 'crack', the WHIP lane's file) stood behind the body as the hit presets' do */
  C.whipback = () => { const Lk = sc.whipLink, o = Lk.onEvent; Lk.onEvent = (n, e) => { if (n !== 'crack' || e.kind !== 'hit') return o(n, e); const F = sc.fx.cam.fwd, l = Math.hypot(F[0], F[2]) || 1, x = e.x, z = e.z; e.x += (F[0] / l) * 96; e.z += (F[2] / l) * 96; const r = o(n, e); e.x = x; e.z = z; return r; }; };
  const CROP = (F, x0, y0, w, h, Z, cx, X, Y) => { const id = cx.createImageData(w * Z, h * Z), D = id.data; for (let y = 0; y < h * Z; y++) for (let x = 0; x < w * Z; x++) { const yy = y0 + h - 1 - Math.floor(y / Z), xx = x0 + Math.floor(x / Z), o = (y * w * Z + x) * 4; if (yy < 0 || xx < 0 || yy >= F.h || xx >= F.w) { D[o + 3] = 255; continue; } const s = (yy * F.w + xx) * 4; D[o] = F.a[s]; D[o + 1] = F.a[s + 1]; D[o + 2] = F.a[s + 2]; D[o + 3] = 255; } cx.putImageData(id, X, Y); };
  C.run = async (P) => {
    const sim = sc.sim, h = sim.hero, S = C.ST, { ATTACKS } = await import('/src/v2/play/enemies.js');
    W.clear(); W.put(S.x, S.z, S.dx, S.dz); sc.fx.clear(); sc._makeFxHandles?.();
    const e = W.enemy(P.kind, S.x + S.dx * P.d, S.z + S.dz * P.d, { fresh: true, awake: !!P.awake, cd: 0.05, hp: P.kill ? 1 : 99999 }); if (P.yard) e.yard = true;
    for (let k = 0; k < 40 && !e._a3; k++) { W.tick(4); await new Promise((r) => setTimeout(r, 100)); if (!P.hero) { e.x = e.homeX = S.x + S.dx * P.d; e.z = e.homeZ = S.z + S.dz * P.d; } }
    if (P.kind === 'bat' && !P.hero) { e.y = (e.gy ?? 0) + 60; }
    if (!P.hero) W.tick(6);
    let hit = -1; const H = sim.hooks, k0 = H.hit, hh = H.heroHurt; H.hit = function (q, dmg, mv, ...r) { if (hit < 0 && q === e && (!P.want || mv.id === P.want)) hit = 1; return k0.call(this, q, dmg, mv, ...r); }; H.heroHurt = function (...r) { if (hit < 0 && P.hero) hit = 1; return hh.apply(this, r); };
    if (P.atk) { e.active = true; e.cd = 0; e.solid = true; e.dirX = -S.dx; e.dirZ = -S.dz; e.lastAtk = ATTACKS[P.atk].id; sim.startAttack(e, ATTACKS[P.atk]); }
    const rows = [], cells = []; let act = P.hero && !P.self ? sc.heroA : e._a3, n = 0;
    if (P.hero) W.keepHp = true;
    for (let i = 0; i < (P.n || 130) && n < P.frames; i++) {
      for (const [t, w, b] of P.ev || []) if (t === i) W[w](b);
      if (P.kind === 'bat' && !P.hero && hit < 0) { e.y = (e.gy ?? 0) + 60; e._py = e.y; }
      W.tick(1);
      if (hit < 0) continue; if (!P.hero) act = e._a3 ?? act; if (!act) break; n++;
      const A = C.draw(act, { fx: 1, light: 1, white: 1 }), B = C.draw(act, {}), Fx = C.draw(act, { fx: 1 }), Wh = C.draw(act, { white: 1 }), Li = C.draw(act, { light: 1 }), N = C.draw(act, { body: 'no' }), M = C.draw(act, { body: 'white' });
      const a = A.a, b = B.a, f = Fx.a, w = Wh.a, l = Li.a, no = N.a, m = M.a; let body = 0, all = 0, cf = 0, cw = 0, cl = 0, bl = 0, X0 = 1e9, X1 = 0, Y0 = 1e9, Y1 = 0;
      const D = (p, q, o) => Math.max(Math.abs(p[o] - q[o]), Math.abs(p[o + 1] - q[o + 1]), Math.abs(p[o + 2] - q[o + 2]));
      const IN = (o) => D(m, no, o) >= 40 && Math.min(m[o], m[o + 1], m[o + 2]) >= WT;   // (only pixels the body fills: at its outline a pixel is a blend with what stands behind, and light behind him is what we want)
      let WT = 0; { const v2 = []; for (let o = 0; o < a.length; o += 4) if (D(m, no, o) >= 40) v2.push(Math.min(m[o], m[o + 1], m[o + 2])); v2.sort((p, q) => p - q); WT = v2.length ? v2[Math.floor(v2.length * 0.75)] * 0.93 : 0; }
      for (let o = 0; o < a.length; o += 4) { if (!IN(o)) continue; body++; const q = o >> 2, x = q % A.w, y = (q / A.w) | 0; if (x < X0) X0 = x; if (x > X1) X1 = x; if (y < Y0) Y0 = y; if (y > Y1) Y1 = y;
        if (D(a, b, o) > 64) all++; if (D(f, b, o) > 64) cf++; if (D(w, b, o) > 64) cw++; if (D(l, b, o) > 64) cl++; if (Math.min(a[o], a[o + 1], a[o + 2]) > 235 && Math.min(b[o], b[o + 1], b[o + 2]) <= 235) bl++; }
      const pc = (k) => (body ? Math.round((100 * k) / body) : 0);
      rows.push({ f: n, stop: +(sc.fx.feel.stop || 0).toFixed(3), body, all: pc(all), fx: pc(cf), white: pc(cw), light: pc(cl), blown: pc(bl) });
      if (P.split) { const cnt = (F) => { let k = 0; for (let o = 0; o < a.length; o += 4) if (IN(o) && D(F.a, b, o) > 64) k++; return pc(k); }; const q = rows[rows.length - 1]; q.p = cnt(C.draw(act, { fx: 'p' })); q.q = cnt(C.draw(act, { fx: 'q' })); }
      if (n <= 10) { const cx = body ? (X0 + X1) >> 1 : A.w >> 1, cy = body ? (Y0 + Y1) >> 1 : A.h >> 1; cells.push([A, B, cx, cy]); }
    }
    H.hit = k0; H.heroHurt = hh; W.up('attack'); W.up('jump'); e.dead = true; e.state = 'dead'; W.tick(150);
    const w = P.self ? 140 : 90, hh2 = P.self ? 140 : 90, Z = 2, cv = document.createElement('canvas'); cv.width = cells.length * (w * Z + 4); cv.height = (hh2 * Z + 4) * 2; const cx = cv.getContext('2d'); cells.forEach(([A, B, x, y], i) => { CROP(A, x - w / 2, y - hh2 / 2, w, hh2, Z, cx, i * (w * Z + 4), 0); CROP(B, x - w / 2, y - hh2 / 2, w, hh2, Z, cx, i * (w * Z + 4), hh2 * Z + 4); });
    return { rows, png: cells.length ? cv.toDataURL('image/png') : null };
  };
}
const L = await launch(OUT), p = await L.page(DEV); let bad = 0; const all = {};
await L.open(p, String(args.area || 'ossuary_now'), `&v2res=${RES}&v2tier=${TIER}`); await p.evaluate(install2); if (args.whipback) await p.evaluate(() => window.__C.whipback());
for (const id of WANT) {
  const P = ROWS[id]; if (!P) { console.log('no row ' + id); bad++; continue; }
  let r = null; try { r = await p.evaluate((q) => window.__C.run(q), { ...P, frames: 14, split: !!args.split }); } catch (e) { console.log(`FAIL ${id}: ${String(e.message).slice(0, 300)}`); bad++; continue; }
  if (r.png) fs.writeFileSync(`${OUT}/${id}.png`, Buffer.from(r.png.split(',')[1], 'base64')); all[id] = r.rows;
  const late = r.rows.slice(2), worst = late.length ? Math.max(...late.map((q) => q.all)) : -1, ok = worst >= 0 && worst <= LIMIT; if (!ok) bad++;
  const S = (k) => r.rows.map((q) => q[k]).join(' ');
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${id.padEnd(15)} body ${r.rows[0]?.body ?? 0} px · from the 3rd frame at most ${worst} % · all ${S('all')} · fx ${S('fx')} · white ${S('white')} · light ${S('light')} · blown ${S('blown')}${args.split ? ` · particles ${S('p')} · quads ${S('q')}` : ''}`);
}
fs.writeFileSync(`${OUT}/cover.json`, JSON.stringify(all)); await L.close(); for (const e of L.errs) console.log('ERR ' + e); console.log(bad || L.errs.length ? `FAILED (${bad} rows, ${L.errs.length} page errors)` : 'ALL OK'); process.exit(bad || L.errs.length ? 1 : 0);
