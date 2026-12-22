// WHIP3 H1 (2026-12-22) - THE PUT-BACK IN THE AIR (node, the real rules in the real areas, no browser).  docs/v2/PLAY_API.md 14
// The carry of HOPFIX (a body never rests inside a solid) has a fallback: no place straight out -> the hero is put, in one tick, at his last safe place (event unstuck).
// In the air over a corner that reads as a jump undone. This tool flies hops at every low solid of every area and state and writes down every tick in which the
// fallback moved him: in the air or on the ground, from where to where, how far.
//   HOPS   per low solid (its top 18 ... 131 px over the ground beside it): starts on each of its four sides (5 places along the face) and at its four corners x SCRIPTS:
//          straight over, long and short · with a run-up · a roll in the air · an attack (the plunge) · a second jump on landing · steering left / right / back half way ·
//          released half way · a jump off the thing's far side. 50 px before the face. Then he is left alone for 90 ticks.
//   MIX    per low solid --mix (default 120) seeded flights from anywhere within 150 px of it: a jump on tick 0 and then a stick that turns every 5 ... 20 ticks, a second
//          jump, a roll, an attack, a blow, at any time - the flights a hand makes that no script thought of.
//   GOT UP = he rests more than a jump (113 px) over the ground he started from without a stair: printed (in the graveyard's base states - the stair broken - it must be 0).
//   Judged: at rest inside a solid 0 · not on the ground 0 · put back in the air 0 · the largest move of one tick outside the fallback, printed.
//   node tools/v2/play_putback.mjs [--areas a,b] [--tree <an older tree>] [--v] [--max 80]          exit 1 on any failure
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] ?? true : d; }, V = process.argv.includes('--v');
const HERE = path.resolve(new URL('../..', import.meta.url).pathname), ROOT = path.resolve(String(arg('tree', HERE))), imp = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const baked = await imp('src/v2/env/baked.js'); if (!baked.propPack()) baked.setPropPack(fs.readFileSync(path.join(HERE, 'assets/v2/props/props.bin')));
const { AREAS, areaStates, stateName } = await imp('src/v2/world/index.js'), { compileEnv } = await imp('src/v2/env/build.js'), { Sim } = await imp('src/v2/play/sim.js'), { groundAt } = await imp('src/v2/play/collide.js');
const DT = 1 / 60, HR = 14, HH = 92, UP = 18, EPS = 0.1;
const inSolid = (B, x, z, y, r = HR - EPS) => { for (const b of B) if (b.solid && b.y1 > y + UP && b.y0 < y + HH && x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1) return b; return null; };
const REC = { on: false, puts: [], tick: 0 };
class Rec extends Sim {
  _carry(o, dt, hero) {
    const x = o.x, y = o.y, z = o.z, g = o.onGround, c = super._carry(o, dt, hero);
    if (REC.on && hero === 1 && c === 2) REC.puts.push({ air: !g, x, y, z, tx: o.x, tz: o.z, d: Math.hypot(o.x - x, o.z - z), t: REC.tick });
    return c;
  }
}
// a script: t = the tick since the jump press -> the input, (dx, dz) = toward the thing, (px, pz) = across it
const SC = {
  long: (t, d) => ({ mx: d[0], mz: d[1], jumpHeld: true }), short: (t, d) => ({ mx: d[0], mz: d[1], jumpHeld: t < 8 }),
  letgo: (t, d) => (t < 14 ? { mx: d[0], mz: d[1], jumpHeld: true } : {}), back: (t, d) => ({ mx: t < 16 ? d[0] : -d[0], mz: t < 16 ? d[1] : -d[1], jumpHeld: true }),
  left: (t, d) => (t < 12 ? { mx: d[0], mz: d[1], jumpHeld: true } : { mx: d[1], mz: -d[0], jumpHeld: true }), right: (t, d) => (t < 12 ? { mx: d[0], mz: d[1], jumpHeld: true } : { mx: -d[1], mz: d[0], jumpHeld: true }),
  roll: (t, d) => ({ mx: d[0], mz: d[1], jumpHeld: true, dash: t === 14 }), roll2: (t, d) => ({ mx: d[0], mz: d[1], jumpHeld: true, dash: t === 26 }),
  plunge: (t, d) => ({ mx: d[0], mz: d[1], jumpHeld: true, attack: t === 16 }), again: (t, d) => ({ mx: d[0], mz: d[1], jumpHeld: true, jump: t > 0 && t % 34 === 0 }),
};
const MIX = Number(arg('mix', 120)), rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const LIST = String(arg('areas', Object.keys(AREAS).filter((a) => a !== 'slice0').join(','))).split(','); let bad = 0; const T0 = Date.now(), tot = { things: 0, hops: 0, inside: 0, air: 0, ground: 0, off: 0, up: 0 };
for (const id of LIST) {
  const seen = new Set(), geos = new Set(), A = { states: 0, things: 0, hops: 0, inside: 0, off: 0, air: 0, ground: 0, up: 0, upAt: {}, move: 0 }, rows = new Map();
  for (const flags of areaStates(id)) {
    const a = await AREAS[id](flags), W0 = compileEnv(a.stage), W = { ...W0, boxes: W0.boxes.map((b) => ({ ...b })), spawns: [], hookPoints: [], breakables: a.breakables ?? [] };
    const geo = W.boxes.map((b) => [b.x0, b.x1, b.z0, b.z1, b.y0, b.y1, +b.solid, +b.walk].join(',')).join('|') + JSON.stringify(a.breakables ?? []); if (geos.has(geo)) continue; geos.add(geo); A.states++;
    new Rec(W, {}); const B = W.boxes;
    for (const b of B) {
      if (!b.solid || b.walk) continue;
      const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, starts = [];
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const u of [-0.45, -0.2, 0, 0.2, 0.45]) starts.push([dx ? (dx > 0 ? b.x0 - 50 : b.x1 + 50) : cx + u * (b.x1 - b.x0), dz ? (dz > 0 ? b.z0 - 50 : b.z1 + 50) : cz + u * (b.z1 - b.z0), dx, dz]);
      for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) starts.push([sx > 0 ? b.x0 - 34 : b.x1 + 34, sz > 0 ? b.z0 - 34 : b.z1 + 34, sx * Math.SQRT1_2, sz * Math.SQRT1_2]);
      const near = [b.x0, b.x1, b.z0, b.z1, b.y0, b.y1].join(',') + '#' + B.filter((q) => q !== b && q.solid && q.x1 > b.x0 - 220 && q.x0 < b.x1 + 220 && q.z1 > b.z0 - 220 && q.z0 < b.z1 + 220).map((q) => [q.x0, q.x1, q.z0, q.z1, q.y0, q.y1].join(',')).sort().join('|');
      if (seen.has(near)) continue; seen.add(near); let used = false;
      const fly = (s, sx, sz, y0, dx, dz, pre, f, n) => {
        const sim = new Rec(W, {}), h = sim.hero; h.x = sx; h.z = sz; h.y = y0; h.vx = h.vy = h.vz = 0; h.onGround = true; h.hp = h.hpMax = 1e6; h.safe.x = sx; h.safe.z = sz; h.safe.y = y0; REC.on = true; REC.puts.length = 0;
        for (let t = 0; t < pre; t++) sim.update(DT, { mx: dx, mz: dz });
        for (let t = 0; t < n; t++) { REC.tick = t; const x = h.x, z = h.z, hp = h.hp, np = REC.puts.length; sim.update(DT, f(t, sim)); sim.stop = 0; const m = Math.hypot(h.x - x, h.z - z); if (np === REC.puts.length && h.hp >= hp - 2 && m > A.move) A.move = m; }
        REC.on = false; A.hops++;
        if (inSolid(B, h.x, h.z, h.y)) { A.inside++; console.log(`   INSIDE ${id} @${stateName(flags)} ${s} pre ${pre} from (${sx.toFixed(0)}, ${sz.toFixed(0)}) dir (${dx.toFixed(1)}, ${dz.toFixed(1)}) rest (${h.x.toFixed(1)}, ${h.z.toFixed(1)}, y ${h.y.toFixed(1)})`); } if (!h.onGround) A.off++;
        if (h.y > y0 + 113) { A.up++; A.upAt[stateName(flags)] = (A.upAt[stateName(flags)] ?? 0) + 1; if (V || A.up <= 3) console.log(`   GOT UP ${id} @${stateName(flags)} ${s} from (${sx.toFixed(0)}, ${sz.toFixed(0)}, y ${y0.toFixed(0)}) -> rest (${h.x.toFixed(0)}, ${h.z.toFixed(0)}, y ${h.y.toFixed(0)})`); }
        for (const p of REC.puts) { if (p.air) A.air++; else A.ground++; const k = `${p.air ? 'AIR   ' : 'ground'} at the thing x ${b.x0.toFixed(0)}..${b.x1.toFixed(0)} z ${b.z0.toFixed(0)}..${b.z1.toFixed(0)} top ${b.y1.toFixed(0)}${b.part ? ' ' + (b.part.mesh ?? b.part.t) : ''}`; const r = rows.get(k) ?? { n: 0, max: 0, eg: '' }; r.n++; if (p.d > r.max) { r.max = p.d; r.eg = `@${stateName(flags)} ${s} run ${pre} from (${sx.toFixed(0)}, ${sz.toFixed(0)}) dir (${dx.toFixed(1)}, ${dz.toFixed(1)}) t${p.t}: (${p.x.toFixed(0)}, ${p.z.toFixed(0)}, y ${p.y.toFixed(0)}) -> (${p.tx.toFixed(0)}, ${p.tz.toFixed(0)})`; } rows.set(k, r); }
      };
      for (const [sx, sz, dx, dz] of starts) {
        const y0 = groundAt(W, sx, sz, b.y1); if (!Number.isFinite(y0) || y0 < -200 || !(b.y1 > y0 + UP) || !(b.y1 - y0 < 131) || inSolid(B, sx, sz, y0)) continue;
        used = true;
        for (const s in SC) for (const pre of [0, 10]) fly(s, sx, sz, y0, dx, dz, pre, (t) => (t < 55 ? { ...SC[s](t, [dx, dz]), jump: t === 0 || !!SC[s](t, [dx, dz]).jump } : undefined), 145);
      }
      const R = rng((b.x0 * 73 + b.z0 * 179 + b.y1 * 7) | 0);
      for (let i = 0; used && i < MIX; i++) {
        const sx = b.x0 - 150 + R() * (b.x1 - b.x0 + 300), sz = b.z0 - 150 + R() * (b.z1 - b.z0 + 300), y0 = groundAt(W, sx, sz, b.y1); if (!Number.isFinite(y0) || y0 < -200 || !(b.y1 > y0 + UP) || !(b.y1 - y0 < 131) || inSolid(B, sx, sz, y0)) continue;
        const px = b.x0 + R() * (b.x1 - b.x0), pz = b.z0 + R() * (b.z1 - b.z0), L = Math.hypot(px - sx, pz - sz) || 1, T = [], hold = R() < 0.7 ? 60 : 4 + R() * 14; let mx = (px - sx) / L, mz = (pz - sz) / L, left = 8 + R() * 16;
        for (let t = 0; t < 70; t++) { if (left-- < 0) { left = 5 + R() * 15; if (R() < 0.15) mx = mz = 0; else { const q = R() < 0.5 ? Math.atan2(pz - sz, px - sx) + (R() - 0.5) * 2 : R() * 6.2832; mx = Math.cos(q); mz = Math.sin(q); } } T.push({ mx, mz, jumpHeld: t < hold, jump: t === 0 || (t > 20 && R() < 0.03), dash: t > 3 && R() < 0.02, attack: t > 3 && R() < 0.02, blow: t > 3 && R() < 0.006 ? R() * 6.2832 : 0 }); }
        fly('mix' + i, sx, sz, y0, T[0].mx, T[0].mz, 0, (t, sim) => { const q = T[t]; if (q && q.blow) sim.hurtHero(1, Math.cos(q.blow), Math.sin(q.blow), { atk: { knock: 380, str: 'H' } }); return q; }, 170);
      }
      if (used) A.things++;
    }
  }
  console.log(`[${id}] states ${A.states} · things ${A.things} · hops ${A.hops} · at rest inside ${A.inside} · not on the ground ${A.off} · got up ${A.up}${A.up ? ' (' + Object.entries(A.upAt).map(([k, v]) => `@${k} ${v}`).join(' · ') + ')' : ''} · put back in one tick: in the AIR ${A.air}, on the ground ${A.ground} · largest move of a tick outside it ${A.move.toFixed(1)} px`);
  for (const [k, r] of [...rows].sort((p, q) => q[1].n - p[1].n).slice(0, V ? 1e9 : 8)) console.log(`   ${k}: ${r.n} time(s), up to ${r.max.toFixed(0)} px, ${r.eg}`);
  for (const k in tot) tot[k] += A[k];
  bad += A.inside + A.off + A.air + (id.startsWith('graveyard') ? A.upAt.base ?? 0 : 0);
}
console.log(`TOTAL things ${tot.things} · hops ${tot.hops} · at rest inside ${tot.inside} · not on the ground ${tot.off} · got up ${tot.up} · put back in the air ${tot.air} · on the ground ${tot.ground}   [${((Date.now() - T0) / 1000).toFixed(0)} s]\nplay_putback: ${bad ? 'FAIL' : 'PASS'}`); process.exit(bad ? 1 : 0);
