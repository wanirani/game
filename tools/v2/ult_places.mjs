// THE GREAT BLOW AND THE BELL IN EVERY PLACE (node, no page): in each real area, beside every enemy that stands there, the hero gives the great blow (even seeds) and then the short bell (odd seeds: the bell alone), the enemies awake and coming at him.
//   node tools/v2/ult_places.mjs [--seeds 2]     exit 1 when: it does not end by itself, somebody dies before the slam, he is moved or hurt in it, a body rests in a solid or falls out of the world after it, a number is not finite
// Counted beside it: whom it reached, who stood within reach and was not (behind a wall: --verbose 1 names them).
import { loadPropsNode } from './world_node.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; }, SEEDS = +arg('seeds', 2), VERB = !!arg('verbose', 0), ONLY = arg('area', '');
loadPropsNode();
const { AREAS } = await import('../../src/v2/world/index.js'), { compileEnv } = await import('../../src/v2/env/build.js'), { Sim, TUNE } = await import('../../src/v2/play/index.js');
TUNE.ownHitstop = false; const DT = 1 / 60; let s0 = 1; Math.random = () => { s0 = (s0 * 1664525 + 1013904223) >>> 0; return s0 / 4294967296; };
const FL = [{}, { p2_open: true, whip_left: true, whip_tempered: true, gate_held: true, bridge_bell: true, thorn_court: true, met_agnes: true, sera_convent: true, shutter_n: true, shutter_s: true, lantern_left: true, prop_stone: true, lantern_found: true, candles_lit: true, stilled_freed: true }];
const bad = [], tot = { places: 0, reached: 0, fell: 0, kept: 0, near: 0, bell: 0, bellPx: 0 };
const inside = (W, o, r) => { for (const b of W.boxes) if (b.solid && !b.walk && o.x > b.x0 - r && o.x < b.x1 + r && o.z > b.z0 - r && o.z < b.z1 + r && o.y + 40 > b.y0 && o.y + 24 < b.y1) return b; return null; };
for (const id of Object.keys(AREAS)) { if (ONLY && id !== ONLY) continue; for (let f = 0; f < 2; f++) {
  let A; try { A = await AREAS[id](FL[f]); } catch (e) { if (f === 0) console.log(id, 'not built:', e.message); continue; } if (f && !/rosehill|convent|eshville|graveyard/.test(id)) continue; const W0 = compileEnv(A.stage), n0 = { ...tot }; if (!A.stage.spawns?.length) continue;
  const spots = A.stage.spawns; for (let k = 0; k < spots.length; k++) for (let sd = 0; sd < SEEDS; sd++) {
    s0 = 977 * (k + 1) + 31 * sd + 7; const log = [], q = spots[k]; let slam = false, early = 0;
    const W = { ...W0, boxes: W0.boxes.map((b) => ({ ...b })), start: { x: q.x, z: q.z, y: q.y ?? 0 }, spawns: spots, sprites: [], hookPoints: [], breakables: (A.breakables ?? []).map((b) => ({ ...b })) };
    const sim = new Sim(W, { event: (n, ...a) => { log.push([n, ...a]); if (n === 'ult' && a[1] === 'slam') slam = true; if (n === 'kill' && !slam && sim.U.on) early++; } }), h = sim.hero; let ok = false;
    for (let t = 0; t < 40 && !ok; t++) { const a = Math.random() * 6.283, r = 70 + Math.random() * 160; sim.qx = q.x + Math.cos(a) * r; sim.qz = q.z + Math.sin(a) * r; sim.qy = (q.y ?? 0) + 40; sim._gq(); if (sim.g > -100 && Math.abs(sim.g - (q.y ?? 0)) < 160 && !inside(W, { x: sim.qx, y: sim.g, z: sim.qz }, 16)) { h.x = sim.qx; h.z = sim.qz; h.y = sim.g; h.vy = 0; ok = true; } }
    if (!ok) continue; tot.places++; const where = `${id}/${q.group ?? q.kind}#${k}.${sd} at ${h.x.toFixed(0)},${h.z.toFixed(0)},y${h.y.toFixed(0)}`, say = (m) => bad.push(where + ': ' + m);
    for (const e of sim.enemies) if (Math.hypot(e.x - h.x, e.z - h.z) < 700 && !e.wave) sim.wake(e); for (let i = 0; i < 20 + sd * 40; i++) sim.update(DT, {}); if (h.dead) continue;
    if (sd % 2 === 0) {
    h.hp = h.hpMax; h.reso = h.resoMax; let i = 0; while (!sim.U.on && i++ < 90) { h.reso = h.resoMax; sim.update(DT, { ult: i % 12 === 1 }); } if (!sim.U.on) { say(`did not begin in 1.5 s (act ${h.act}, ground ${h.onGround}, dead ${h.dead})`); continue; }
    const p = [h.x, h.y, h.z], hp = h.hp, E = sim.U.E.slice(), was = sim.enemies.filter((e) => e.active && !e.dead && e.state !== 'dead' && !e.hid && !e.buried && Math.hypot(e.x - h.x, e.z - h.z) < 460 && Math.abs(e.y - h.y) < 120); tot.near += was.length; tot.reached += E.length; if (VERB) for (const e of was) if (!E.includes(e)) console.log('  not reached', where, e.kind, e.x.toFixed(0), e.z.toFixed(0), e.y.toFixed(0));
    let t = 0; while (sim.U.on && t < 4) { sim.update(DT, {}); t += DT; } if (sim.U.on || Math.abs(t - TUNE.ult.T) > 0.1) say(`ended after ${t.toFixed(2)} s`); if (early) say(early + ' died before the slam'); if (Math.hypot(h.x - p[0], h.z - p[2]) > 14 || Math.abs(h.y - p[1]) > 12) say(`moved ${Math.hypot(h.x - p[0], h.z - p[2]).toFixed(0)} px, y ${(h.y - p[1]).toFixed(0)}`); if (h.hp < hp) say('hurt in it');
    tot.fell += E.filter((e) => e.dead || e.state === 'dead').length; tot.kept += E.filter((e) => !e.dead && e.state !== 'dead').length;
    }
    h.ifr = 99; h.bellCd = 0; const n1 = log.length, at = new Map(); for (const e of sim.enemies) at.set(e, [e.x, e.z]); for (let j = 0; j < 90; j++) sim.update(DT, { bell: j === 0 }); for (const l of log.slice(n1)) if (l[0] === 'hit' && l[3].id === 'bell') { tot.bell++; }
    for (const e of sim.enemies) { if (![e.x, e.y, e.z].every(Number.isFinite)) say(e.kind + ' is nowhere'); if (e.dead || e.state === 'dead' || !e.active || e.def.fly || e.def.floats || e.hid) continue; if (e.y < h.y - 700) say(`${e.kind} fell out (y ${e.y.toFixed(0)})`); const b = inside(W, e, -6); if (b) say(`${e.kind} rests in a solid at ${e.x.toFixed(0)},${e.z.toFixed(0)}`); }
    if (![h.x, h.y, h.z].every(Number.isFinite)) say('he is nowhere');
  }
  console.log(`${id}${f ? ' (piece 2)' : ''}: ${tot.places - n0.places} places · in reach ${tot.near - n0.near}, struck ${tot.reached - n0.reached}, fell ${tot.fell - n0.fell}, stood ${tot.kept - n0.kept} · bell struck ${tot.bell - n0.bell}`);
} }
console.log(`${tot.places} places · in reach ${tot.near}, struck ${tot.reached} · fell ${tot.fell}, stood ${tot.kept} · bell struck ${tot.bell}`); for (const b of bad.slice(0, 40)) console.log('BAD ' + b); console.log(bad.length ? `FAIL ${bad.length}` : 'OK'); process.exit(bad.length ? 1 : 0);
