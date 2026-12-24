// PIECE 2 (node, no browser): nobody crosses the gorge of the convent's hill on foot tonight, everybody comes back by the ring, and in 1697 the bridge carries him.
//   node tools/v2/world_gorge_test.mjs      exit 1 when a body lands on the far bank by any mix of run, jump and roll
// PIECE 4: the ditch of the fort (both nights, 360 wide) fails by 40 and more; the rail of the forge is never reached from the hub but by the ring; every door is shut until its flag stands; every stair is walked.
// The real Sim of src/v2/play runs with the area's own boxes: from 15 places along the near edge he runs at the gorge and jumps / rolls at every tick near the edge.
import { loadPropsNode } from './world_node.mjs';
loadPropsNode();
const { AREAS } = await import('../../src/v2/world/index.js');
const { compileEnv } = await import('../../src/v2/env/build.js');
const { Sim } = await import('../../src/v2/play/index.js');
const { HILL } = await import('../../src/v2/world/rosehill.js');
const DT = 1 / 60; let bad = 0; const say = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
async function sims(id, flags) { const a = await AREAS[id](flags), W = compileEnv(a.stage); W.spawns = []; W.hookPoints = a.stage.hookPoints ?? []; return (x, z, y) => { const s = new Sim(W, {}), h = s.hero; h.x = x; h.z = z; h.y = y; h.onGround = true; h.hp = h.hpMax = 1e6; h.safe.x = x; h.safe.z = z; h.safe.y = y; return s; }; }
for (const [id, flags] of [['rosehill_now', {}], ['rosehill_now', { bridge_bell: true }], ['rosehill_past', {}]]) {
  const mk = await sims(id, flags); let tries = 0, over = 0, best = -1e9, eg = null;
  for (let x = 210; x <= 990; x += 52) for (const dir of [1, -1]) for (let jz = -80; jz <= 10; jz += 10) for (const roll of [-1, 0, 8, 16, 24, 30]) for (const again of [0, 1]) {
    if (id === 'rosehill_past' && x > HILL.bridge[0] - 14 && x < HILL.bridge[1] + 14) continue;   // that night the bridge is there
    const z0 = dir > 0 ? HILL.near : HILL.far, y = dir > 0 && x < 560 ? HILL.bank : 0, s = mk(x, z0 - dir * 160, y), h = s.hero; let jt = -1; tries++;
    for (let t = 0; t < 130; t++) { const at = (h.z - z0) * dir, jump = jt < 0 && at >= jz; if (jump) jt = t; s.update(DT, { mx: 0, mz: dir, jumpHeld: jt >= 0, jump: jump || (again && jt >= 0 && t === jt + 12), dash: roll >= 0 && jt >= 0 && (t === jt + roll) }); if ((h.z - z0) * dir > best) best = (h.z - z0) * dir; const g = dir > 0 ? h.z > HILL.far - 14 : h.z < HILL.near + 14; if (g && h.y > -20) { over++; eg = eg ?? { x, dir, jz, roll, again, z: Math.round(h.z), y: Math.round(h.y) }; break; } }
  }
  say(over === 0 || id === 'rosehill_past', `${id} ${JSON.stringify(flags)}: ${tries} runs at the gorge, ${over} land on the other side${id === 'rosehill_past' ? ' (beside the bridge that stands there: no harm)' : ''}; furthest ${Math.round(best)} of 270${eg ? ' ' + JSON.stringify(eg) : ''}`);
}
{ const mk = await sims('rosehill_past', {}), s = mk(780, HILL.near - 60, 0); for (let t = 0; t < 120; t++) s.update(DT, { mx: 0, mz: 1 }); say(s.hero.z > HILL.far + 20 && Math.abs(s.hero.y) < 2, `1697: he walks over the bridge (z ${Math.round(s.hero.z)}, y ${Math.round(s.hero.y)})`); }

// ---------- PIECE 4: the ditch ----------
const { WEST } = await import('../../src/v2/world/west.js'), { FORGE, LIFT, corridorY } = await import('../../src/v2/world/forge.js'), { reachGrid, openFog } = await import('../../src/v2/world/reach.js');
const Y0 = LIFT, YR = LIFT + FORGE.up;
for (const [id, flags] of [['west_now', {}], ['west_past', {}], ['west_now', { p4_slab_over: true, p4_bran_joined: true }], ['west_past', { p4_slab_over: true }]]) {
  const mk = await sims(id, flags), S = WEST.slab, on = !!flags.p4_slab_over; let tries = 0, over = 0, over2 = 0, best = -1e9, eg = null; const shutNow = id === 'west_now' && !on;
  for (let x = 60; x <= 1440; x += 92) for (const dir of [1, -1]) for (let jz = -80; jz <= 10; jz += 10) for (const roll of [-1, 0, 8, 16, 24, 30]) for (const again of [0, 1]) for (const roll2 of roll < 0 ? [0] : [0, 14, 18, 24]) {
    if (on && x > S.x - 20 && x < S.x + S.w + 20) continue;
    const z0 = dir > 0 ? WEST.near : WEST.far, s = mk(x, z0 - dir * 160, WEST.up), h = s.hero; let jt = -1; tries++;
    for (let t = 0; t < 130; t++) { const at = (h.z - z0) * dir, jump = jt < 0 && at >= jz; if (jump) jt = t; const px = h.z; s.update(DT, { mx: 0, mz: dir, jumpHeld: jt >= 0, jump: jump || (again && jt >= 0 && t === jt + 12), dash: roll >= 0 && jt >= 0 && (t === jt + roll || (roll2 > 0 && t === jt + roll + roll2)) }); if (jt >= 0 && Math.abs(h.z - px) > 60) break; const f = (h.z - z0) * dir; if (h.y > WEST.up - 18 && f > best && !roll2) best = f; if (f > WEST.far - WEST.near - 14 && h.y > WEST.up - 20) { if (roll2) over2++; else over++; if (!roll2 || shutNow) eg = eg ?? { x, dir, jz, roll, again, roll2 }; break; } }
  }
  // a second roll in the air carries 365 of 360. Tonight, without the slab, the far lip is shut (he would find a forge that nobody has opened); in the other states nothing waits over there that the slab does not give him
  say(over === 0 && (!shutNow || over2 === 0) && best < WEST.far - WEST.near - 40, `${id} ${JSON.stringify(flags)}: ${tries} runs at the ditch, ${over} land beyond; at the height of the lip he gets ${Math.round(best)} of ${WEST.far - WEST.near} with one roll; with two rolls ${over2} land${eg ? ' ' + JSON.stringify(eg) : ''}`);
  if (on) { const s = mk(S.x + S.w / 2, WEST.near - 120, WEST.up); for (let t = 0; t < 200; t++) s.update(DT, { mx: 0, mz: 1 }); say(s.hero.z > WEST.far + 20 && Math.abs(s.hero.y - WEST.up) < 2, `${id}: he walks over the slab, no jump (z ${Math.round(s.hero.z)}, y ${Math.round(s.hero.y)})`); }
}
// ---------- PIECE 4: the forge ----------
const go = (s, dx, dz, n, until, more = null) => { for (let t = 0; t < n; t++) { s.update(DT, { mx: dx, mz: dz, ...(more ? more(t, s.hero) : {}) }); if (until?.(s.hero)) return t + 1; } return -1; };
for (const flags of [{}, { p4_hall_thaw: true, p4_seat_stone: true, p4_scale_open: true }]) {
  const mk = await sims('forge_now', flags); let tries = 0, over = 0, best = -1e9, eg = null;
  for (let z = 915; z <= 1390; z += 25) for (let jz = -60; jz <= 10; jz += 10) for (const roll of [-1, 0, 8, 16, 24, 30]) for (const again of [0, 1]) for (const mz of [0, 0.3, -0.3]) for (const roll2 of roll < 0 || mz ? [0] : [0, 18]) {
    const s = mk(1450, z, Y0), h = s.hero; let jt = -1; tries++;
    for (let t = 0; t < 120; t++) { const px = h.x, jump = jt < 0 && h.x - 1600 >= jz; if (jump) jt = t; s.update(DT, { mx: 1, mz, jumpHeld: jt >= 0, jump: jump || (again && jt >= 0 && t === jt + 12), dash: roll >= 0 && jt >= 0 && (t === jt + roll || (roll2 > 0 && t === jt + roll + roll2)) }); if (Math.abs(h.x - px) > 60) break; if (h.y > Y0 - 100 && h.x - 1600 > best) best = h.x - 1600; if (h.y >= YR - 14 && h.x > 1580) { over++; eg = eg ?? { z, jz, roll, again, mz, x: Math.round(h.x), y: Math.round(h.y) }; break; } }
  }
  say(over === 0, `forge_now ${JSON.stringify(flags)}: ${tries} runs from the hub at the hole, ${over} come up on the rail or its fallen plate; furthest ${Math.round(best)} of ${FORGE.hole[1] - FORGE.hole[0]}${eg ? ' ' + JSON.stringify(eg) : ''}`);
  { const s = mk(1950, 980, YR), n = go(s, -1, 0, 240, (h) => h.x < 1560 && h.onGround); say(n > 0 && Math.abs(s.hero.y - Y0) < 2 && s.hero.hp === s.hero.hpMax, `from the rail he walks out on the fallen plate and lands in the hub (${n > 0 ? (n / 60).toFixed(1) + ' s' : 'never'}, x ${Math.round(s.hero.x)}, y ${Math.round(s.hero.y)}, health ${s.hero.hp})`); }
}
{ const none = (await AREAS.forge_now({})).interact.some((i) => i.id === 'gap_ring'), mk = await sims('forge_now', { p4_chain_cut: true }); let bad2 = 0, all = 0;
  for (const [x, z] of [[1580, 1150], [1500, 1150], [1560, 1000], [1560, 1330]]) { all++; const s = mk(x, z, Y0); s.update(DT, {}); s.update(DT, { skill: true, skillHeld: true }); const n = go(s, 0, 0, 240, (h) => h.x > 1900 && h.onGround); if (!(n > 0 && Math.abs(s.hero.y - YR) < 2)) { bad2++; console.log('     from', x, z, '->', Math.round(s.hero.x), Math.round(s.hero.z), Math.round(s.hero.y), s.hero.skillMode); } }
  say(!none && bad2 === 0, `the ring is not there before the chain is cut; after it the whip lands him on the rail from ${all - bad2} of ${all} places`); }
// doors: what can be reached on foot from the yard's stair, flag by flag along the main road (nothing let go)
{ const at = { hub: [1200, 1250], sidegate: [1300, 260], gateway: [1450, 600], scale: [2000, 300], rail: [2200, 1100], corridor: [2900, 2360], cooling: [2420, 1900], furnace: [1500, 1760] }, road = [[null, ''], ['p4_hall_thaw', 'hub sidegate gateway'], ['p4_seat_stone', 'hub sidegate gateway'], ['p4_rolf_sent', 'hub sidegate gateway scale'], ['p4_scale_open', 'hub sidegate gateway scale rail'], ['p4_chain_cut', 'hub sidegate gateway scale rail corridor cooling furnace']], flags = {};
  for (const [f, want] of road) { if (f) flags[f] = true; const a = await AREAS.forge_now(flags), W = compileEnv(a.stage), G = reachGrid(W, a.spawns.stair.x, a.spawns.stair.z, 14, { hooks: a.stage.hookPoints }), got = Object.keys(at).filter((k) => G.reachable(...at[k])).join(' '); say(got === want, `tonight, ${f ?? 'nothing done'}: open is [${got || 'guard only'}]`); }
  { const mk = await sims('forge_now', {}), s = mk(2540, 1770, 0); go(s, 0, -1, 200, null); say(s.hero.z > 1690, `the fallen door shuts the short way from the cooling room to the rail until p4_cool_open (he stands at z ${Math.round(s.hero.z)})`); const b = await AREAS.forge_now({ p4_cool_open: true }), G2 = reachGrid(compileEnv(b.stage), 2540, 1650, 14); say(G2.reachable(2420, 1900) && G2.reachable(2200, 1100), 'after it the two flights carry him both ways'); }
  { const a = await AREAS.forge_past({}), G = reachGrid(compileEnv(a.stage), a.spawns.stair.x, a.spawns.stair.z, 14); say(['hub', 'sidegate', 'gateway', 'furnace'].every((k) => G.reachable(...at[k])), '1697: guard room, hub, side gate and the great hall are one walk'); } }
// stairs, by the real legs: nobody hangs, nobody falls
{ const now = await sims('forge_now', { p4_hall_thaw: true, p4_seat_stone: true, p4_rolf_sent: true, p4_scale_open: true, p4_chain_cut: true, p4_cool_open: true }), past = await sims('forge_past', {});
  const run = (mk, name, x, z, y, legs) => { const s = mk(x, z, y); let ok = true, t = 0; for (const [dx, dz, until] of legs) { const n = go(s, dx, dz, 700, until); if (n < 0) { ok = false; break; } t += n; } say(ok && s.hero.hp === s.hero.hpMax, `${name}: ${ok ? (t / 60).toFixed(1) + ' s' : 'HANGS'} (x ${Math.round(s.hero.x)}, z ${Math.round(s.hero.z)}, y ${Math.round(s.hero.y)}, health ${s.hero.hp})`); };
  run(now, 'guard -> hub through the thawed door', 460, 820, Y0, [[0, 1, (h) => h.z > 1150], [1, 0, (h) => h.x > 950]]);
  run(now, 'hub -> side gate -> behind the gate -> scale room', 1100, 940, Y0, [[0, -1, (h) => h.z < 440], [1, 0, (h) => h.x > 1295], [0, 1, (h) => h.z > 570], [1, 0, (h) => h.x > 1700]]);
  for (const x of [902, 908, 914, 920, 940, 1000]) run(now, `hub -> side gate straight south along the west wall from x ${x}`, x, 1000, Y0, [[0, -1, (h) => h.z < 480]]);
  run(now, 'scale room -> rail', 2010, 560, Y0, [[0, 1, (h) => h.z > 960 && Math.abs(h.y - YR) < 2]]);
  run(now, 'rail -> corridor -> cooling room', 2560, 1100, YR, [[0, -1, (h) => h.z < 810], [1, 0, (h) => h.x > 2880], [0, 1, (h) => h.z > 2345], [-1, 0, (h) => h.x < 2500 && h.y < 2]]);
  run(now, 'cooling room -> rail, the short way', 2540, 1760, 0, [[0, -1, (h) => h.z < 1640], [-1, 0, (h) => h.x < 2205], [0, -1, (h) => h.z < 1490], [1, 0, (h) => h.x > 2530], [0, -1, (h) => h.z < 1300 && Math.abs(h.y - YR) < 2]]);
  run(now, 'rail -> cooling room, the short way', 2540, 1300, YR, [[0, 1, (h) => h.z > 1480], [-1, 0, (h) => h.x < 2200], [0, 1, (h) => h.z > 1625], [1, 0, (h) => h.x > 2530], [0, 1, (h) => h.z > 1760 && h.y < 2]]);
  run(now, 'cooling room -> the hall', 2300, 2000, 0, [[-1, 0, (h) => h.x < 2000 && h.y < 2]]);
  run(past, '1697, hub -> the great hall', 965, 1300, Y0, [[0, 1, (h) => h.z > 1900 && h.y < 2]]); run(past, '1697, the great hall -> hub', 965, 1950, 0, [[0, -1, (h) => h.z < 1350 && Math.abs(h.y - Y0) < 2]]); }
process.exit(bad ? 1 : 0);
