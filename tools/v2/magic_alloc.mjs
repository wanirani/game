// MAGIC lane — bytes allocated per tick by the scene's magic glue (src/v2/game/magic.js Magic.tick) and by the world-ring pool (src/v2/fx/worldrings.js
// update), in steady play, by the counting allocator of tools/v2/play_alloc.mjs: the young generation is made so large that no collection runs during a
// measured stretch, so the growth of the heap over the stretch is what the code allocated.
//   node tools/v2/magic_alloc.mjs [--ticks 200000]
// The scene and the effect engine are stand-ins that take the calls and keep nothing (their own cost is measured in the browser: tools/v2/magic_cost.mjs);
// the enemies are plain objects with the fields Magic.tick reads. Scenarios: quiet (six enemies, nothing marked) · marked (two ghosts revealed and one
// held by a lantern, all through the stretch) · echoes (an echo every 72 ticks with two finds) · rings (four rings alive in the pool at all times).
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = fileURLToPath(import.meta.url);
if (typeof globalThis.gc !== 'function') {
  const r = spawnSync(process.execPath, ['--expose-gc', '--trace-gc', '--min-semi-space-size=512', '--max-semi-space-size=512', '--max-old-space-size=4096', here, ...process.argv.slice(2)], { encoding: 'utf8', maxBuffer: 1 << 26 });
  let gcs = 0, inS = false; const out = [];
  for (const line of (r.stdout || '').split('\n')) { if (line.startsWith('#begin')) { inS = true; gcs = 0; continue; } if (line.startsWith('#end')) { inS = false; out.push(line.slice(5) + `  · collections inside the stretch: ${gcs}`); continue; } if (inS && /Scavenge|Mark-Compact|Mark-sweep/.test(line)) gcs++; else if (!/ ms: /.test(line) && line.trim()) out.push(line); }
  console.log(out.join('\n')); if (r.stderr) console.log(r.stderr.split('\n').slice(0, 12).join('\n'));
  process.exit(r.status ?? 1);
}
const N = Number((process.argv.find((a, i, A) => A[i - 1] === '--ticks')) || 200000);
globalThis.window = globalThis.window ?? globalThis;
const { Magic } = await import('../../src/v2/game/magic.js');
const { WorldRings, RG } = await import('../../src/v2/fx/worldrings.js');
const fr = new Float64Array([0, 1, 0.4, 1 / 60]);
const quads = { n: 0, ground() { return 1; }, billboard() { return 1; }, move() {}, kill() {}, _ok(h) { return h >= 0 ? 0 : -1; } };
const fx = { fr, tier: 'mid', last: 1, quads, get time() { return fr[0]; }, playAt() {}, lights: { move() {} } };
const mk = (kind, fade, x, z) => ({ kind, def: { fade, boss: false }, x, y: 0, z, gy: 0, dead: false, state: 'idle', active: true, revealT: 0, kneel: 0, fled: false, fleeHold: false, alpha: 1 });
const E = [mk('skeleton_soldier', null, 100, 0), mk('skeleton_soldier', null, -100, 0), mk('grave_ghost', 0.2, 120, 60), mk('grave_ghost', 0.2, -60, 150), mk('skeleton_mage', null, 240, 40), mk('gravekeeper_armor', null, 0, -140), mk('grave_ghost', 0.2, 40, -40)];
const sim = { enemies: E, lights: [], hero: { x: 0, y: 0, z: 0, knellId: null } };
const sc = { fx, sim, area: { id: 'bench', era: 'now', def: {} }, bridge: { bellPitch: 1 }, W: { env: { fx: { glows: [] } }, boxes: [] }, cam: { tx: 0, tz: 0 }, cx: { on: false, phase: '', shutNow() { return false; } }, people: { byId() { return null; } }, fadeA: 0 };
const mg = new Magic(sc), L = { x: 40, y: 0, z: -40, r: 190, t: 5, dur: 5 };
const gl = { createVertexArray() { return {}; }, createShader() { throw new Error('no gl in node'); } };   // (the pool's program is not made here: update() is plain arithmetic)
const rings = new WorldRings(gl); rings.fr = fr; const SPEC = RG({ r1: 260, dur: 0.35, hold: 0.2 });
const stretch = (name, n, each) => {
  for (let i = 0; i < 60000; i++) { fr[0] += 1 / 60; each(i); }          // warm-up: the code is optimised before it is measured
  globalThis.gc(); globalThis.gc();
  const h0 = process.memoryUsage().heapUsed; console.log('#begin ' + name);
  for (let i = 0; i < n; i++) { fr[0] += 1 / 60; each(i); }
  const h1 = process.memoryUsage().heapUsed; console.log(`#end ${name.padEnd(8)} ${((h1 - h0) / n).toFixed(2)} bytes per tick over ${n} ticks (heap ${h0} -> ${h1})`);
};
const _warn = console.warn; console.warn = () => {};
stretch('quiet', N, () => { mg.tick(1 / 60); });
stretch('marked', N, () => { E[2].revealT = 2; E[3].revealT = 0.3; sim.lights.length = 1; sim.lights[0] = L; L.t = 3; mg.tick(1 / 60); });
sim.lights.length = 0;
stretch('echoes', N, (i) => { if (i % 72 === 0) { E[2].revealT = 3.5; E[3].revealT = 3.5; mg.echo(0, 0, 0, 1, 0); } if (E[2].revealT > 0) { E[2].revealT -= 1 / 60; E[3].revealT -= 1 / 60; } mg.tick(1 / 60); });
stretch('rings', N, (i) => { if (i % 9 === 0) rings.play(SPEC, 0, 60, 0, 1, 1); rings.update(); });
console.warn = _warn;
