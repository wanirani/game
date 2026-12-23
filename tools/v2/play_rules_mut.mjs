// LANTERN (PIECE 2): does every "P2" line of play_rules_test.mjs really watch its rule? Each row takes ONE rule out of a copy of src/v2/play and runs the whole test on it: the named line must fail.
//   node tools/v2/play_rules_mut.mjs [--only <part of a line's name>] [--jobs 3]      the copy lives in a temporary folder and is deleted; src/ is only read
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFile } from 'node:child_process';
const A = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, L) => { if (v.startsWith('--')) a.push([v.slice(2), L[i + 1]]); return a; }, [])), ROOT = path.resolve(import.meta.dirname, '../..'), S = 'sim.js', L = 'lightables.js', E = 'enemies.js', T = 'tune.js';
const M = [   // [the line (its beginning after "P2 "), file, what stands there, what stands there without the rule]
  ['aim: locked on a boss', S, 'if (a !== null) { const b = a.area;', 'if (false) { const b = a.area;'],
  ['aim: only inside the 120', L, '< 0.5 * d) continue;', '< -9 * d) continue;'],
  ['callTarget: nothing without', S, "if (h.skillMode === 'hook' || h.callCd > 0 || (h.reso < 1 && this.stand === null)) return null;", ''],
  ['what the light covers', L, 'let best = null, bd = L.r;', 'let best = null, bd = 9999;'],
  ['events: light {', L, "S.emit('lightCount', { group: L.group, n });", "S.emit('lightCount', { group: L.group, n: 1 });"],
  ['lightClear { group } once', L, "S.emit('lightClear', { group: L.group });", "S.emit('lightClear', { group: L.group }); S.emit('lightClear', { group: L.group });"],
  ['stand: no cell', S, 'if (this.stand === null) h.reso -= 1;', 'h.reso -= 1;'],
  ['levels: 190', T, '[220, 6, 5.5]', '[210, 6, 5.5]'],
  ['a struck hedge flinches', L, 'q.flinch = TUNE.flinchT;', ''],
  ['a hedge is a solid box', L, 'if (L.boxes !== null) for (let i = 0; i < L.boxes.length; i++) L.boxes[i].solid = false;', ''],
  ['a hedge that comes lit', L, 'for (const k of o.boxes) k.solid = !o.lit;', ''],
  ['a hedge whose changing', L, 'return !!c && on(c.flag, W.flags);', 'return false;'],
  ['fog opens only', L, 'if (!un && L.under) {', 'if (false) {'],
  ['a hard gust', L, 'if (w.t >= w.period - w.gust + T.gustAt && !still) out = true;', ''],
  ['a wind with `when`', L, 'on(q.when, W.flags)', 'true'],
  ['the soft draught begins only', L, 'countLit(S, w.group) < w.from', 'false'],
  ['the soft draught: 15 s', T, 'burnT: 15,', 'burnT: 9,'],
  ['a flame that went out twice', L, '!tale && L.outs < 2', '!tale'],
  ['on the story difficulty', L, "difficulty().id === 'story'", 'false'],
  ['all of a group lit', L, 'calm(S, S.winds[i]);', '{}'],
  ['before the lantern is found', L, 'S.W.candlesHold !== false', 'true'],
  ['while the story holds', L, 'still = S.hold;', 'still = false;'],
  ['the circle of a burning candle', T, 'candleR: 130', 'candleR: 1'],
  ['a stopped figure is solid', L, 'for (const k of o.box) k.solid = !o.freed;', 'for (const k of o.box) k.solid = false;'],
  ['a short ring frees those', T, 'stillGap: 0.25', 'stillGap: 0.05'],
  ['stilledClear { group }', L, "if (left === 0) S.emit('stilledClear'", "if (false) S.emit('stilledClear'"],
  ['temper: a whip blow', S, 'dmg = Math.round(dmg * this.temper);', '{}'],
  ['resoMax may be a fraction', S, 'resoMax: this.resoTop, callCd', 'resoMax: T.resoCells, callCd'],
  ['nun: not seen', E, 'hover: 10, fade: 0.04', 'hover: 10, fade: 0.4'],
  ['nun: she lifts her veil', E, "range: 214, windup: 0.7", 'range: 214, windup: 0.4'],
  ['nun: a short ring breaks', E, "sim.staggerEnemy(e, e.def.veilT, true); sim.emit('veilBreak', e);", ''],
  ['nun: a roll through her', T, 'rollIfr: 0.34', 'rollIfr: 0.02'],
  ['nun: where candles burn', E, 'if (L && L.lit) putOut(sim, L);', ''],
  ['nun: struck or held', E, "sim.runAttack(e, dt);\n      if (a.snuff === true && e.atk === a && e.phase === 'strike'", "sim.runAttack(e, dt);\n      if (a.snuff === true"],
  ['nun: a candle that went out twice', L, '|| !L.lit || L.outs >= 2) continue;', '|| !L.lit) continue;'],
  ['nun: the last of a group', S, 'if (e.def.folds > 0 && e.group != null && this._lastOf(e))', 'if (false)'],
  ['maid: her face flashes', E, 'e.atk !== was) e.flash = FLASH;', 'e.atk !== was) {}'],
  ['maid: near she cuts', E, 'range: [104, 214]', 'range: [0, 90]'],
  ['maid: under half', E, "return refuse(sim, e, D, sim.lits[k]);\n  e.gl = k;", "return refuse(sim, e, D, sim.lits[k]);\n  return false; e.gl = k;"],
  ['maid: a mirror the lantern', E, 'if (k >= 0 && sim.lits[k].lit) return refuse(sim, e, D, sim.lits[k]);', ''],
  ['maid at the well', E, 'const w = e.sp.well,', 'const w = null,'],
  ['maid: with no glass', E, 'if (!w && k < 0) return false;', 'if (!w && k < 0) { e.stepN = 1; e.state = \'sink\'; e.stateT = 0; e.hid = true; e.gx = e.x; e.gz = e.z; e.gl = -1; return true; }'],
  ['the chapel: seven', T, 'callAim: 260', 'callAim: 90'],
  ['waves: a group of TUNE.waves', T, "hill_bend: { after: 'skeleton_mage' }", 'hill_bend: { left: 9 }'],
  ['elsebeth: a boss', E, 'elsebeth(sim, e, dt) { sim.faceHero(e, dt);', 'elsebeth(sim, e, dt) { sim.steerHero(e, 1, 0, 1, dt, false);'],
  ['waves: those of a later', S, 'if (e.wave > 0 && e.active)', 'if (false)'],
  ['the hand bell', T, 'gate_corpses: {', 'gate_xx: {', S, 'e.sp.daze ?? e.wr.daze', '0'],
  ['waves: `behind`', S, 'if (b > 0) { const s = k++', 'if (false) { const s = k++'],
];
const base = fs.mkdtempSync(path.join(fs.existsSync('/dev/shm') ? '/dev/shm' : os.tmpdir(), 'play_mut_')), rows = M.filter((m) => !A.only || m[0].includes(A.only)); let bad = 0, next = 0; const seen = new Set();
const one = (i) => new Promise((done) => {
  const m = rows[i], dir = path.join(base, String(i), 'src/v2'); fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(path.join(ROOT, 'src/v2'))) if (f !== 'play') fs.symlinkSync(path.join(ROOT, 'src/v2', f), path.join(dir, f)); fs.symlinkSync(path.join(ROOT, 'src/core'), path.join(base, String(i), 'src/core'));
  fs.cpSync(path.join(ROOT, 'src/v2/play'), path.join(dir, 'play'), { recursive: true }); fs.writeFileSync(path.join(base, String(i), 'package.json'), '{"type":"module"}');
  for (let k = 1; k < m.length; k += 3) { const f = path.join(dir, 'play', m[k]), s = fs.readFileSync(f, 'utf8'), n = s.split(m[k + 1]).length - 1; if (n !== 1) { bad++; console.log(`BAD   P2 ${m[0]}: the rule is found ${n} times in ${m[k]}`); return done(); } fs.writeFileSync(f, s.replace(m[k + 1], () => m[k + 2])); }
  execFile(process.execPath, [path.join(ROOT, 'tools/v2/play_rules_test.mjs')], { env: { ...process.env, PLAY_ENTRY: path.join(dir, 'play/index.js') }, maxBuffer: 1 << 26 }, (err, out) => {
    const F = out.split('\n').filter((l) => l.startsWith('FAIL ')), hit = F.find((l) => l.startsWith('FAIL P2 ' + m[0])); if (!hit) bad++; else seen.add(m[0]);
    console.log(`${hit ? 'seen  ' : 'MISSED'} P2 ${m[0]} · ${F.length} lines fail${!/passed/.test(out) ? ' · the test stopped: ' + String(err?.message).split('\n').find((l) => /Error/.test(l)) : ''}`); done(); }); });
await Promise.all(Array.from({ length: +(A.jobs ?? 3) }, async () => { while (next < rows.length) await one(next++); })); fs.rmSync(base, { recursive: true, force: true });
const lines = fs.readFileSync(path.join(ROOT, 'tools/v2/play_rules_test.mjs'), 'utf8').match(/ok\((['`])P2 [^\n]*?\1/g)?.map((s) => s.slice(7, -1)) ?? [], none = A.only ? [] : lines.filter((l) => !M.some((m) => l.startsWith(m[0])));
if (none.length) console.log('no row for: ' + none.join(' | '));
console.log(`${seen.size} of ${rows.length} rules taken out were seen by their line; ${none.length} lines without a row`); process.exit(bad ? 1 : 0);
