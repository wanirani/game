// MARKS: the places to which a talk moves the hunter (src/v2/game/films*.js d.mark): does he stand free there, and can he walk on from there?   (node, no browser, ~10 s)
//   node tools/v2/marks_check.mjs            last line: `MARKS OK · n places in m states` or `FAIL ...` (exit 1)
// He is put there in the real rules (all boxes of the area, nobody awake), stands still for half a second and then walks for a second and a half in eight directions.
// Good = he is not pushed away from the mark (more than 6 px), does not fall, and gets at least 120 px away in two directions or more.
import { loadPropsNode } from './world_node.mjs';
loadPropsNode();
const { AREAS, AREA_FLAGS, stateName } = await import('../../src/v2/world/index.js'), { compileEnv } = await import('../../src/v2/env/build.js'), { Sim } = await import('../../src/v2/play/index.js');
// [area, x, z, what, only these flags]
const MARKS = [
  ['eshville_now', 3526, 126, 'rook.now'], ['eshville_now', 4199, 1390, 'p2.temper_home', { whip_left: true }, 84], ['eshville_now', 4218, 756, 'sera.square.first'],
  ['inn_now', 502, 160, 'p2.inn_night_1'], ['rosehill_past', 720, 1012, 'bridge_gap left'], ['rosehill_past', 840, 1012, 'bridge_gap right'], ['rosehill_now', 592, 934, 'the sign'],
  ['graveyard_now', 860, 1404, 'bell_post'], ['rosehill_past', 612, 1890, 'agnes_gate'],
  ['convent_past', 8150, 1006, 'the supper'], ['convent_past', 6594, 1196, 'glass_case'], ['convent_past', 6720, 1180, 'glass_case, the lantern alone'], ['convent_past', 10712, 1196, 'the maid runs'],
  ['convent_now', 6594, 1100, 'flame_waited'], ['convent_now', 6640, 1090, 'rose_wakes'], ['convent_now', 6618, 1172, 'at the case'], ['convent_now', 10652, 1304, 'at the anchor'], ['convent_past', 10652, 1304, 'at the anchor'], ['convent_now', 10606, 1028, 'the last marks'],
];
const D8 = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]), bad = [], W = new Map(); let n = 0, states = 0;
for (const [area, x, z, what, only, y0] of MARKS) {
  const F = AREA_FLAGS[area] ?? [], S = only ? [only] : [{}, Object.fromEntries(F.filter((f) => f !== 'wedge_wood' && f !== 'prop_wood').map((f) => [f, true]))]; n++;
  for (const f of S) {
    const key = area + stateName(f); let w = W.get(key); if (!w) { const A = await AREAS[area](f), C = compileEnv(A.stage); w = { boxes: C.boxes, sections: C.sections, sprites: [], spawns: [], start: A.stage.start ?? { x, z, y: 0 }, hookPoints: [], breakables: [] }; W.set(key, w); states++; }
    let g = -1e9; for (const b of w.boxes) if (b.walk && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.y1 > g && b.y1 < (y0 ?? 60) + 60) g = b.y1;
    const at = () => { const s = new Sim({ ...w, start: { x, z, y: g } }, { event() {} }); s.hero.x = x; s.hero.z = z; s.hero.y = g; return s; }, still = at(); for (let i = 0; i < 30; i++) still.update(1 / 60, {});
    const h = still.hero, off = Math.hypot(h.x - x, h.z - z), fell = Math.abs(h.y - g) > 24, far = [];
    for (const [dx, dz] of D8) { const s = at(), inp = {}; for (let i = 0; i < 90; i++) { inp.mx = dx; inp.mz = dz; s.update(1 / 60, inp); } far.push(Math.round(Math.hypot(s.hero.x - x, s.hero.z - z))); }
    const free = far.filter((v) => v >= 120).length, ok = g > -1e8 && off <= 6 && !fell && free >= 2; if (!ok) bad.push(what);
    console.log(`${ok ? 'ok  ' : 'BAD '} ${what.padEnd(30)} ${area} [${stateName(f)}] floor ${g.toFixed(0)} pushed ${off.toFixed(1)}${fell ? ' FELL to ' + h.y.toFixed(0) : ''} · away in 1.5 s: ${far.join(' ')}`);
  }
}
console.log(bad.length ? 'FAIL ' + bad.join(' · ') : `MARKS OK · ${n} places in ${states} states`); process.exit(bad.length ? 1 : 0);
