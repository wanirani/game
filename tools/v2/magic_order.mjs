// MAGIC-VERIFY lane — THE ORDER OF THE TICK, measured by this tool alone: a frame table (two drawn samples per rule tick = 120 samples a second) of
// a first hit, a third hit, a broken jar and a mage's shot, once with the scene's order as it is (fx.begin -> rules -> fx.advance) and once with the
// OLD order put back in the page (fx.begin = fx.update, fx.advance = nothing: the effect pools move before the rules, as before MAGIC 1b).
//   node tools/v2/magic_order.mjs [--area graveyard_now] [--out /tmp/claude-0/v2/magicverify]
// Per sample: is anything of the PARTICLES drawn (the frame is drawn with and without the particle pool: sum of the difference), ribbons / quads /
// lights alive, the hit-stop. Events of the rules (hit, break, shot) are taken on the tick they are raised. Reported per case and order:
//   contact tick -> the first sample whose picture has particles of it (in samples after the first sample of the contact tick), and when the ribbons,
//   quads and lights that tick asked for are first alive. Exit 1 on a page error.
import fs from 'node:fs';
import { launch, argsOf } from './whip_lib.mjs';

const args = argsOf(process.argv), AREA = String(args.area || 'graveyard_now'), OUT = String(args.out || '/tmp/claude-0/v2/magicverify');
const L = await launch(OUT), page = await L.page('fold_open'), log = (m) => console.log(m);
let out = {};
try {
  await L.open(page, AREA, '&v2res=0.5');
  out = await page.evaluate(async () => {
    const v = window.__v2, sc = v.scene, g = window.__game, W = window.__W, fx = sc.fx, sim = sc.sim; W.drawEvery = 0;
    const pc = document.createElement('canvas'), px = pc.getContext('2d', { willReadFrequently: true });
    const grab = () => { const GC = sc.glr.canvas; pc.width = 222; pc.height = 168; px.drawImage(GC, 0, 0, 222, 168); return px.getImageData(0, 0, 222, 168).data; };
    const P = fx.particles, pdraw = P.draw;
    /** how much of the picture is particles: the frame with and without the particle pool */
    const partSum = (al) => { g.alpha = al; g.render(); const A = grab(); P.draw = () => {}; g.render(); const B = grab(); P.draw = pdraw; let s = 0; for (let i = 0; i < A.length; i += 4) s += Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]); return s; };
    const begin0 = fx.begin.bind(fx), adv0 = fx.advance.bind(fx), upd0 = fx.update.bind(fx);
    const setOrder = (o) => { if (o === 'old') { fx.begin = (dt) => upd0(dt); fx.advance = () => {}; } else { fx.begin = begin0; fx.advance = adv0; } };
    const ev = { tick: 0, hit: [], brk: [], shot: [], play: [] };
    const H = sim.hooks, h0 = H.hit, b0 = H.break, e0 = H.event, pa = fx.playAt.bind(fx), names = (await import('/src/v2/fx/presets.js')).PRESET_LIST.map((p) => p.name);
    H.hit = function (e, dmg, mv, ...r) { ev.hit.push([ev.tick, mv && mv.id]); return h0.call(this, e, dmg, mv, ...r); };
    if (b0) H.break = function (...a) { ev.brk.push([ev.tick]); return b0.apply(this, a); };
    H.event = function (n, ...a) { if (n === 'shot') ev.shot.push([ev.tick]); if (n === 'break' || n === 'broke') ev.brk.push([ev.tick, n]); return e0.apply(this, [n, ...a]); };
    fx.playAt = (id, ...r) => { ev.play.push([ev.tick, names[id]]); return pa(id, ...r); };
    const hero = () => sc.sim.hero, ST = W.straight(hero().x, hero().z);
    const reset = () => { fx.clear(); sc._makeFxHandles(); W.clear(); W.put(ST.x, ST.z, ST.dx, ST.dz); for (const e of sim.enemies) if (e._used) { e._used = false; e.x = e.homeX = -99999; e.z = e.homeZ = -99999; } W.tick(40); ev.hit.length = 0; ev.brk.length = 0; ev.shot.length = 0; ev.play.length = 0; };
    const run = (n, steps, noPic = false) => { const rows = []; for (let i = 0; i < n; i++) { ev.tick = i; if (steps[i]) steps[i](); const hh = hero(); hh.hp = hh.hpMax ?? hh.hp; g.tick(1 / 60);
      const lastEv = Math.max(ev.hit.length ? ev.hit[ev.hit.length - 1][0] : -99, ev.brk.length ? ev.brk[ev.brk.length - 1][0] : -99), near = !noPic && i - lastEv <= 3;   // (the picture is only drawn and compared on the contact tick and the three after it: the headless page is slow)
      for (const al of [0.5, 1]) rows.push({ t: i, al, part: near ? partSum(al) : -1, pn: P.count, rb: fx.ribbons.live, q: fx.quads.live ?? 0, li: fx.lights.count, stop: +fx.feel.stop.toFixed(3) }); }
      return rows; };
    const first = (rows, t0, f) => { const i0 = rows.findIndex((r) => r.t >= t0), k = rows.findIndex((r, i) => i >= i0 && f(r)); return k < 0 ? null : k - i0; };
    const res = {};
    for (const order of ['new', 'old']) {
      setOrder(order); const R = (res[order] = {});
      // a first hit and a third hit on a soldier 70 px ahead
      for (const [name, taps] of [['c1', [4]], ['c3', [4, 22, 40]]]) {
        reset(); const e = W.enemy('skeleton_soldier', ST.x + ST.dx * 72, ST.z + ST.dz * 72, { fresh: true }); e._used = true; W.tick(10);
        const steps = {}; for (const t of taps) { steps[t] = () => W.down('attack'); steps[t + 2] = () => W.up('attack'); }
        const base = partSum(1), rows = run(taps[taps.length - 1] + 40, steps), hit = ev.hit[name === 'c1' ? 0 : 2] ?? ev.hit[ev.hit.length - 1];
        R[name] = hit ? { contactTick: hit[0], move: hit[1], hits: ev.hit.map((q) => q.join(':')).join(' '), base, sparkDrawnAfterSamples: first(rows, hit[0], (r) => r.part > base + 600), presets: ev.play.filter((q) => q[0] === hit[0]).map((q) => q[1]).join('+'), row: rows.filter((r) => r.t >= hit[0] - 1 && r.t <= hit[0] + 2).map((r) => `t${r.t}@${r.al}: part ${r.part} n ${r.pn} rb ${r.rb} q ${r.q} li ${r.li} stop ${r.stop}`) } : { err: 'no hit', hits: ev.hit.length };
        // the whip's streak: the first sample with a ribbon alive after the first swing's tap
        R[name].ribbonFirstSample = first(rows, taps[0], (r) => r.rb > 0);
      }
      // a jar
      { reset(); const B = sim.breakables ?? sim.breaks ?? []; let jar = null, bd = 1e9; for (const b of B) { if (b.broken || b.dead || b.gone) continue; const d = Math.hypot(b.x - ST.x, b.z - ST.z); if (d < bd) { bd = d; jar = b; } }
        if (jar) { const gy = W.ground(jar.x - 62, jar.z); W.put(jar.x - 62, jar.z, 1, 0); W.tick(20); const base = partSum(1), n0 = B.filter((b) => b.broken || b.dead || b.gone).length; let bt = -1;
          const rows = []; for (let i = 0; i < 50; i++) { ev.tick = i; if (i === 4) W.down('attack'); if (i === 6) W.up('attack'); g.tick(1 / 60); if (bt < 0 && B.filter((b) => b.broken || b.dead || b.gone).length > n0) bt = i; const near = bt >= 0 && i - bt <= 3; for (const al of [0.5, 1]) rows.push({ t: i, al, part: near ? partSum(al) : -1, pn: P.count, rb: fx.ribbons.live, li: fx.lights.count }); }
          R.jar = bt >= 0 ? { breakTick: bt, kind: jar.kind ?? jar.kid ?? '?', dist: Math.round(bd), base, sparkDrawnAfterSamples: first(rows, bt, (r) => r.part > base + 600), presets: ev.play.filter((q) => q[0] === bt).map((q) => q[1]).join('+'), presetsNext: ev.play.filter((q) => q[0] === bt + 1).map((q) => q[1]).join('+'), row: rows.filter((r) => r.t >= bt - 1 && r.t <= bt + 2).map((r) => `t${r.t}@${r.al}: part ${r.part} n ${r.pn} li ${r.li}`) } : { err: 'the jar did not break', dist: Math.round(bd), y: gy };
        } else R.jar = { err: 'no breakable in ' + v.area + ' (fields: ' + Object.keys(sim).filter((k) => /break/i.test(k)).join(',') + ')' }; }
      // a mage's shot: the tick the rules raise 'shot' -> the first sample with its ribbon (tail), its light
      { reset(); const e = W.enemy('skeleton_mage', ST.x + ST.dx * 300, ST.z + ST.dz * 300, { fresh: true, awake: true, cd: 0.05 }); e._used = true; const rb0 = fx.ribbons.live, li0 = fx.lights.count;
        const rows = run(120, {}, true), s = ev.shot[0];
        R.shot = s ? { shotTick: s[0], tailFirstSample: first(rows, s[0], (r) => r.rb > rb0), lightFirstSample: first(rows, s[0], (r) => r.li > li0), row: rows.filter((r) => r.t >= s[0] - 1 && r.t <= s[0] + 2).map((r) => `t${r.t}@${r.al}: part ${r.part} rb ${r.rb} li ${r.li}`) } : { err: 'no shot in 120 ticks' }; }
    }
    setOrder('new');
    return res;
  });
} catch (e) { L.errs.push('[tool] ' + (e?.stack ?? e)); }
await L.close();
fs.writeFileSync(`${OUT}/order_${AREA}.json`, JSON.stringify(out, null, 1));
for (const o of ['new', 'old']) { log(`── order: ${o === 'new' ? 'as the scene is now (begin -> rules -> advance)' : 'the OLD order put back (effect pools before the rules)'}`); for (const [k, r] of Object.entries(out[o] ?? {})) log(`  ${k}: ${JSON.stringify(r)}`); }
for (const e of L.errs) log('ERR ' + e);
log(L.errs.length ? `FAILED: ${L.errs.length} errors` : 'ALL OK');
process.exit(L.errs.length ? 1 : 0);
