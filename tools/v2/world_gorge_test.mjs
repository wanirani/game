// PIECE 2 (node, no browser): nobody crosses the gorge of the convent's hill on foot tonight, everybody comes back by the ring, and in 1697 the bridge carries him.
//   node tools/v2/world_gorge_test.mjs      exit 1 when a body lands on the far bank by any mix of run, jump and roll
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
process.exit(bad ? 1 : 0);
