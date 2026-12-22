// 기술이 영웅을 옮기는 거리 (owner: FIX4-RULES) — 모든 영웅 기술과 비전서 기술을 빈 평지에서 한 번씩(서서 · 공중 · 앞을 누른 채 땅에 닿을 때까지) 쓰고 가로 거리·높이·시간을 잰다.
//   node tools/qa/skill_reach.mjs [--root TREE] [--old TREE] [--all] : --old 를 주면 두 나무를 견주어 5% 넘게 다른 것만 보인다 (Node 만, 몇 초)
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const ROOT = path.resolve(String(opt('root', path.resolve(import.meta.dirname, '../..')))), OLD = opt('old', null);
if (OLD) {
  const get = (r) => JSON.parse(execFileSync(process.execPath, [import.meta.filename, '--root', r, '--json'], { encoding: 'utf8', maxBuffer: 1e8 }).split('\n').filter((l) => l.startsWith('{')).pop());
  const a = get(path.resolve(OLD)), b = get(ROOT); let n = 0;
  for (const k of Object.keys(b)) { const o = a[k], v = b[k]; if (!o || o.err || v.err) { if (v?.err || o?.err) console.log(k.padEnd(34), 'ERR', o?.err ?? '', v?.err ?? ''); continue; } n++; if (argv.includes('--all') || Math.abs(v.dx - o.dx) > Math.max(5, Math.abs(o.dx) * 0.05)) console.log(k.padEnd(34), `가로 ${o.dx} → ${v.dx} px (${o.dx ? Math.round((v.dx / o.dx - 1) * 100) : '-'}%)  높이 ${o.up} → ${v.up}  시간 ${o.t} → ${v.t}`); }
  console.log(`${n}개를 견주었다`); process.exit(0);
}
const load = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
const A = await load('tools/qa/lib/asc_arena.mjs'), { Player } = await load('src/game/player.js'), SK = await load('src/game/skills.js'), { SKILLS } = await load('src/data/skills.js'), { DOCS } = await load('src/data/lore.js'), { IMPACT_DEBUG } = await load('src/game/impact.js'), { input } = await load('src/core/input.js'), { CHARACTERS } = await load('src/data/characters.js');
const DT = 1 / 60, out = {}, warn = console.error; console.error = () => {}; console.warn = () => {};
const cls = { kael: 'kael_templar', sera: 'sera_saint', victor: 'victor_phantom', bran: 'bran_warlord', lia: 'lia_bladedancer', azel: 'azel_nosferatu', isolde: 'isolde_stormlord' };
function run(char, cast, air, fwd) {
  Math.random = A.seeded(5); IMPACT_DEBUG.useHitfx(A.noop({}));
  const { state, hero } = A.buildHero(char, cls[char], null, 40, 1), w = A.makeWorld(state, 40); globalThis.__game = { world: w };
  const p = new Player(w, state, hero); w.player = p; w.entities.push(p); p.facing = 1; p.x = 6 * 48; p.y = A.FLOOR_Y - p.h - (air ? 150 : 0); p.onGround = !air; p.vy = 0; p.mp = 1e6; w.gainMp = () => {};
  for (const k in input.sources.key) input.sources.key[k] = false;
  input.sources.key.right = !!fwd; if (fwd) p.vx = 1; input.update(DT); const x0 = p.x, y0 = p.y; let up = 0, still = 0, t = 0;
  cast(p, w, hero);
  for (let f = 0; f < 240 && still < 12; f++) { input.sources.key.right = !!fwd; input.update(DT); w.hitstop = 0; w.time += DT; w.game.time += DT; p.mp = 1e6; p.update(DT, w); for (const e of [...w.entities]) if (e !== p && !e.dead) e.update(DT, w); w.entities = w.entities.filter((e) => !e.dead || e === p); up = Math.max(up, y0 - p.y); if (fwd && f > 3 && p.onGround) return { dx: Math.round(p.x - x0), up: Math.round(up), t: +((f + 1) / 60).toFixed(2) }; if (p.onGround && Math.abs(p.vx) < 1 && !p.move) still++; else { still = 0; t = f + 1; } }
  return { dx: Math.round(p.x - x0), up: Math.round(up), t: +(t / 60).toFixed(2) };
}
const go = (k, ...a) => { try { out[k] = run(...a); } catch (e) { out[k] = { err: String(e.message).slice(0, 80) }; } };
for (const [id, sk] of Object.entries(SKILLS)) {
  const char = sk.charId ?? sk.char ?? id.split('_')[0]; if (!CHARACTERS[char] || sk.passive || sk.type === 'passive') continue;
  for (const [air, fwd] of [[0, 0], [1, 0], [0, 1], [1, 1]]) go(id + (air ? ' (공중)' : '') + (fwd ? ' (앞 누름)' : ''), char, (p, w, h) => { h.skills[id] = 1; p.trySkill(w, id); }, air, fwd);
}
for (const d of Object.values(DOCS)) if (d.tech) for (const [air, fwd] of [[0, 0], [1, 0], [0, 1], [1, 1]]) go('tech ' + d.tech.id + (air ? ' (공중)' : '') + (fwd ? ' (앞 누름)' : ''), 'kael', (p, w) => SK.castTechnique(p, w, d.tech), air, fwd);
console.log(JSON.stringify(out)); process.exit(0);
