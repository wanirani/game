// MAGICFIX lane — why one row of tools/v2/whip_feel.mjs (the first hit on a bat, 60 Hz) reads differently from run to run.
//   node tools/v2/magic_whiprow.mjs [--area graveyard_now] [--kind bat] [--move c1] [--out /tmp/claude-0/v2/magicfix/whiprow]
// One page, the game advanced by ticks exactly as whip_feel does (same spot, same finger script, same placement). The row is repeated with 0..N
// extra ticks of waiting before it (the target's own clock - a bat's bob - is at another phase each time) and after the tool's own order of rows.
// Printed per repetition: the target's height above the floor at the hit, the hit point the rules report, the bearing of the hit point from the
// hand against the bearing of the lash (the whip's own `pin`: more than 0.35 rad = "a hit to the side", the DRAWN lash swings over to it in 0.07 s
// of real time while the hit-stop holds the world - src/v2/whip/sim.js, docs/v2/WHIP.md 3), and where the drawn tip is in the first four frames.
import fs from 'node:fs';
import { launch, argsOf } from './whip_lib.mjs';

const args = argsOf(process.argv), AREA = String(args.area || 'graveyard_now'), KIND = String(args.kind || 'bat'), MOVE = String(args.move || 'c1'), OUT = String(args.out || '/tmp/claude-0/v2/magicfix/whiprow'), REPS = +(args.reps || 12);

async function probe([KIND, MOVE, REPS]) {
  const v = window.__v2, sc = v.scene, W = window.__W, g = window.__game, sim = () => sc.sim, hero = () => sc.sim.hero, F = sc.fx.feel;
  W.clear(); W.drawEvery = 0;
  const ST = W.straight(hero().x, hero().z), X0 = ST.x, Z0 = ST.z, DX = ST.dx, DZ = ST.dz;
  const SCRIPT = { c1: { ev: [[2, 'down', 'attack'], [5, 'up', 'attack']], d: 70, n: 60 }, c2: { ev: [[2, 'down', 'attack'], [5, 'up', 'attack'], [13, 'down', 'attack'], [16, 'up', 'attack']], d: 74, n: 70 } };
  const DR = new Float32Array(sc.whip.n * 3), rows = [], trace = [];
  const one = async (wait, d) => {
    const S = SCRIPT[MOVE], h = hero();
    W.put(X0, Z0, DX, DZ); h.reso = 0; for (let i = 0; i < 20 + wait; i++) g.tick(1 / 60);
    const e = W.enemy(KIND, X0 + (d ?? S.d) * DX, Z0 + (d ?? S.d) * DZ, {});
    let hit = null; const H = sim().hooks, h0 = H.hit;
    H.hit = function (en, dmg, mv, x, y, z, info) { if (!hit && mv.id === MOVE) hit = { x, y, z, ex: en.x, ey: en.y, ez: en.z, gy: en.gy, hover: en.hover, et: en.t, tick: -1 }; return h0.call(this, en, dmg, mv, x, y, z, info); };
    const fr = [];
    for (let i = 0; i < S.n; i++) {
      for (const q of S.ev) if (q[0] === i) { if (q[1] === 'down') W.down(q[2]); else W.up(q[2]); }
      h.hp = h.hpMax; g.tick(1 / 60); if (!hit && trace.length < 40) trace.push([wait, i, e.active ? 1 : 0, e.state, +e.x.toFixed(1), +e.z.toFixed(1), +(e.hover ?? 0).toFixed(1), h.move ? h.move.id : '-', +h.x.toFixed(1), +h.z.toFixed(1)]);
      if (hit && hit.tick < 0) { hit.tick = i; const w = sc.whip, r = w.root; hit.pinAng = w.pin.ang; hit.pinE = w.pin.e; hit.pinE0 = w.pin.e0; hit.root = [r.x, r.y, r.z]; hit.hero = [hero().x, hero().y, hero().z, hero().dirX, hero().dirZ]; }
      if (hit && fr.length < 5) { const a = sc._hitSnap ? 1 : 0.5, N = sc.whip.drawn(a, DR), o = (sc.whip.n - 1) * 3; fr.push(+Math.hypot(N[o] - hit.x, N[o + 1] - hit.y, N[o + 2] - hit.z).toFixed(1)); }
      if (hit && i - hit.tick > 12) break;
    }
    H.hit = h0; W.up('attack');
    e._used = false; e.x = e.homeX = -99999; e.z = e.homeZ = -99999; e._px = e.x; e._pz = e.z; e.active = false; e.state = 'idle'; e.atk = null; e.wakeBy = 'trigger'; e.stun = 0; e.kx = e.kz = 0;
    F.stop = 0; F.slowT = 0; for (let i = 0; i < 50; i++) { hero().hp = hero().hpMax; g.tick(1 / 60); }
    if (!hit) return { wait, miss: true };
    const bx = hit.x - hit.root[0], bz = hit.z - hit.root[2];
    return { wait, tick: hit.tick, hover: +(hit.ey - hit.gy).toFixed(1), et: +(+hit.et).toFixed(3), hitY: +(hit.y - hit.gy).toFixed(1), side: +((hit.x - hit.hero[0]) * -hit.hero[4] + (hit.z - hit.hero[2]) * hit.hero[3]).toFixed(1), fwd: +((hit.x - hit.hero[0]) * hit.hero[3] + (hit.z - hit.hero[2]) * hit.hero[4]).toFixed(1),
      eSide: +((hit.ex - hit.hero[0]) * -hit.hero[4] + (hit.ez - hit.hero[2]) * hit.hero[3]).toFixed(1), fromHand: +Math.hypot(bx, bz).toFixed(1), pinned: hit.pinE0 < 1 || hit.pinE < 1, pinAng: +(+hit.pinAng).toFixed(3), tipOff: fr };
  };
  for (let k = 0; k < REPS; k++) rows.push(await one(k * 3));
  return { area: v.area, spot: [X0, Z0, DX, DZ], rows, trace };
}

// --jars: where does the hero end up when whip_feel puts him d px beside each breakable (20 ticks later)? A body the rules move off its spot is not the stage a row claims.
async function jars(D) {
  const sc = window.__v2.scene, W = window.__W, g = window.__game, h = () => sc.sim.hero, out = [];
  W.clear(); W.drawEvery = 0;
  for (const b of sc.sim.breakables.filter((q) => !q.broken).slice(0, 8)) for (const d of D) for (const s of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const x = b.x + s[0] * d, z = b.z + s[1] * d; W.put(x, z, -s[0], -s[1]); for (let i = 0; i < 20; i++) g.tick(1 / 60);
    out.push({ jar: [Math.round(b.x), Math.round(b.z)], kind: b.kind ?? b.kid ?? '', d, side: s.join(','), ground: Math.round(W.ground(x, z)), off: +Math.hypot(h().x - x, h().z - z).toFixed(1), dy: +(h().y - W.ground(x, z)).toFixed(1) });
  }
  return out;
}
const L = await launch(OUT); let res = null;
try {
  const page = await L.page('fold_open');
  await L.open(page, AREA, '&v2res=0.5');
  if (args.jars) { const J = await page.evaluate(jars, [70, 80, 170, 46]); for (const q of J) console.log(`jar ${q.jar.join(',')} ${q.kind} · hero put ${q.d} px on side ${q.side}: ground ${q.ground}, moved ${q.off} px, height ${q.dy}`); }
  else res = await page.evaluate(probe, [KIND, MOVE, REPS]);
  await page.context().close();
} catch (e) { L.errs.push('[tool] ' + (e?.stack ?? e)); }
await L.close();
if (res) {
  console.log(`${AREA}: ${MOVE} on ${KIND}, 60 Hz, ${res.rows.length} repetitions with 0, 3, 6 ... ticks of waiting before the row`);
  console.log('wait  hit tick  body above floor  hit point above floor  hit point: ahead / to the side of the hero  from the hand  pinned (angle)  drawn tip from the hit point, frames 0..4');
  for (const r of res.rows) console.log(r.miss ? `${String(r.wait).padStart(4)}  no hit` : `${String(r.wait).padStart(4)}  ${String(r.tick).padStart(4)}      ${String(r.hover).padStart(6)}            ${String(r.hitY).padStart(6)}                 ${String(r.fwd).padStart(6)} / ${String(r.side).padStart(6)} (body ${r.eSide})        ${String(r.fromHand).padStart(6)}   ${r.pinned ? 'PINNED' : 'no    '} ${String(r.pinAng).padStart(7)}   ${r.tipOff.join(' · ')}`);
  if (args.trace) for (const t of res.trace) console.log('  trace wait ' + t[0] + ' tick ' + t[1] + ': active ' + t[2] + ' ' + t[3] + ' at ' + t[4] + ', ' + t[5] + ' hover ' + t[6] + ' · hero move ' + t[7] + ' at ' + t[8] + ', ' + t[9]);
  fs.writeFileSync(`${OUT}/whiprow_${AREA}_${KIND}_${MOVE}.json`, JSON.stringify(res, null, 1));
}
for (const e of L.errs) console.log('ERR ' + e);
process.exit(L.errs.length ? 1 : 0);
