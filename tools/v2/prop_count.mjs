// How many triangles each kind of thing costs in a place: node tools/v2/prop_count.mjs <area> [flag,flag] [rows]
import { loadPropsNode } from './world_node.mjs';
loadPropsNode();
const [, , id = 'eshville_now', flags = '', rows = '28'] = process.argv;
const { AREAS } = await import('../../src/v2/world/index.js'), { compileEnv } = await import('../../src/v2/env/build.js');
const a = await AREAS[id](Object.fromEntries(flags.split(',').filter(Boolean).map((f) => [f, 1]))), W = compileEnv(a.stage), P = W.env.stats.propTris ?? W.env.stats.props ?? {};
const L = Object.entries(P).sort((x, y) => y[1][1] - x[1][1]), sum = L.reduce((s, r) => s + r[1][1], 0);
console.log(`${id}: ${W.stats.tris} triangles, of them ${sum} in things`);
for (const [n, [c, t]] of L.slice(0, +rows)) console.log(`  ${n.padEnd(16)} ${String(c).padStart(3)} × ${String(Math.round(t / c)).padStart(5)} = ${String(t).padStart(6)}`);
