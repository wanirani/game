// Nobody is shut out by an empty moon (VERIFY1 P10): before every bank of fog, on both sides, a free light stands in reach. The real Sim, no browser. node tools/v2/fog_free_test.mjs
import { loadPropsNode } from './world_node.mjs'; loadPropsNode();
const { AREAS } = await import('../../src/v2/world/index.js'), { compileEnv } = await import('../../src/v2/env/build.js'), { Sim } = await import('../../src/v2/play/index.js'); const DT = 1 / 60; let bad = 0, n = 0;
const base = { p4_open: true, p4_pot_given: true };
for (const [name, flags, callers] of [['on the way', base, ['sera']], ['on the way home', { ...base, p4_bran_free: true, p4_bran_joined: true }, ['sera', 'bran']]]) {
  const a = await AREAS.west_now(flags), fogs = a.lightables.filter((l) => l.kind === 'fog' && (!l.when || String(l.when).split(',').every((f) => flags[f.replace(/^!/, '')])));
  if (!fogs.length) { bad++; console.log('no fog', name); }
  for (const f of fogs) for (const side of [-1, 1]) for (const reso of [0, 0.9]) for (const wasted of [0, 2]) {
    const W = compileEnv(a.stage); W.spawns = []; W.hookPoints = []; for (const k of ['lightables', 'stands', 'stilled']) if (a[k]) W[k] = a[k];
    const s = new Sim(W, { event() {} }), h = s.hero; s.setGrowth?.({ temper: 3, resoMax: 4 }); s.setCallers?.(callers); h.hp = h.hpMax = 1e6; h.x = 740; h.y = 2; h.z = f.z + side * 78; h.reso = reso;
    const step = (i, k) => { for (let t = 0; t < k; t++) { s.update(DT, i); h.reso = Math.min(h.reso, reso); } }, go = -side;   // (the moon never fills by itself in this test)
    step({ mx: 0, mz: 0 }, 5); for (let i = 0; i < wasted; i++) { step({ mx: 0, mz: 0, skill: true, skillHeld: true }, 1); step({ mx: 0, mz: 0 }, 600); }
    step({ mx: 0, mz: go }, 60); const z0 = h.z, shut = (z0 - f.z) * side > 0; step({ mx: 0, mz: 0 }, 2); step({ mx: 0, mz: 0, skill: true, skillHeld: true }, 1); step({ mx: 0, mz: 0 }, 60); step({ mx: 0, mz: go }, 260);
    const through = (h.z - f.z) * side < -30; n++; if (!through) { bad++; console.log(`SHUT ${name} ${f.id} from z ${f.z + side * 78}: moon ${reso}, ${wasted} calls before, stands at z ${h.z | 0} (was ${z0 | 0}${shut ? '' : ', already through'})`); }
  }
}
// along the whole width of a bank: a paid call opens it, and it stays open (VERIFY3 P2: only the middle did, her light was measured from the middle of the bank and it closed on the next tick)
for (const flags of [base, { ...base, p4_bran_free: true, p4_bran_joined: true }]) { const a = await AREAS.west_now(flags), fogs = a.lightables.filter((l) => l.kind === 'fog' && (!l.when || String(l.when).split(',').every((f) => flags[f.replace(/^!/, '')]))); let least = 99, m = 0;
  for (const f of fogs) for (const side of [-1, 1]) for (let x = 370; x <= 1130; x += 76) {
    const W = compileEnv(a.stage); W.spawns = []; W.hookPoints = []; for (const k of ['lightables', 'stands', 'stilled']) if (a[k]) W[k] = a[k];
    const s = new Sim(W, { event() {} }), h = s.hero; s.setGrowth?.({ temper: 3, resoMax: 4 }); s.setCallers?.(['sera']); h.hp = h.hpMax = 1e6; h.x = x; h.y = 2; h.z = f.z + side * 78; h.reso = 3; const L = s.lits.find((l) => l.id === f.id); let open = 0;
    for (let i = 0; i < 5; i++) s.update(DT, { mx: 0, mz: 0 }); s.update(DT, { mx: 0, mz: 0, skill: true, skillHeld: true }); for (let i = 0; i < 420; i++) { s.update(DT, { mx: 0, mz: 0 }); if (L.lit) open += DT; }
    n++; m++; least = Math.min(least, open); if (open < 4) { bad++; console.log(`CLOSED ${f.id} from x ${x}, side ${side}: open ${open.toFixed(1)} s of a paid call`); }
  }
  console.log(`${m} paid calls along ${fogs.length} banks: open ${least.toFixed(1)} s at least`); }
console.log(bad ? `FAIL ${bad} of ${n}` : `OK: ${n} ways through the fog`); process.exit(bad ? 1 : 0);
