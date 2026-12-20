// Read-only measurement: AI vs AI matches of the CURRENT game (heroes), goals per match and per-role record averages.
// Used to ground CAREER_SPEC 5.3 (quick-result goal rate G) and 6.1/6.2 (position contribution terms).
// Draft kept next to the spec; moves to tools/career/measure_matches.mjs in stage CA1. Imports the game read-only, writes nothing.
// Run from the repo: node herokick/docs/career/measure_matches.draft.mjs <absolute path to herokick> [N matches per setting, default 24]
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
const root = process.argv[2]; const N = Number(process.argv[3] || 24);
const data = await import(pathToFileURL(join(root, 'src/data/index.js')).href);
const sim = await import(pathToFileURL(join(root, 'src/sim/index.js')).href);
if (data.loadData) await data.loadData();
const teams = data.listTeams().map((t) => t.id || t);
const ROLES = ['GK', 'DF', 'MF', 'FW', 'FW'];
function run(half, diff) {
  const agg = { GK: {}, DF: {}, MF: {}, FW: {} }, cnt = { GK: 0, DF: 0, MF: 0, FW: 0 };
  let goals = 0, draws = 0, n = 0, cs = 0, sides = 0, concededSum = 0;
  for (let i = 0; i < N; i++) {
    const home = teams[i % teams.length]; let away = teams[(3 * i + 1) % teams.length]; if (away === home) away = teams[(3 * i + 2) % teams.length];
    const m = sim.createMatch({ home, away, pitch: 'grass', seed: 1000 + i, difficulty: diff, halfSeconds: half, headless: true, humans: [], options: { hazards: false, golden: false } });
    let guard = 0; while (m.phase !== 'ended' && guard++ < 400000) sim.step(m, []);
    const s = sim.summarize(m); n++;
    // regulation score only matters; golden may add one
    goals += s.score[0] + s.score[1]; if (s.score[0] === s.score[1]) draws++;
    for (const side of [0, 1]) { sides++; const conc = s.score[1 - side]; concededSum += conc; if (conc === 0) cs++; }
    for (const p of s.players) { const role = ROLES[p.id % 5]; cnt[role]++; for (const k of Object.keys(p.rec)) agg[role][k] = (agg[role][k] || 0) + (typeof p.rec[k] === 'number' ? p.rec[k] : 0); }
  }
  const out = { half, diff, matches: n, goalsPerMatch: +(goals / n).toFixed(2), drawPct: Math.round(100 * draws / n), cleanSheetPct: Math.round(100 * cs / sides), concededPerSide: +(concededSum / sides).toFixed(2), roles: {} };
  for (const r of Object.keys(agg)) { out.roles[r] = {}; for (const k of Object.keys(agg[r])) out.roles[r][k] = +(agg[r][k] / cnt[r]).toFixed(2); }
  return out;
}
for (const [half, diff] of [[60, 'normal'], [90, 'normal'], [120, 'normal'], [60, 'easy'], [120, 'hard']]) {
  try { console.log(JSON.stringify(run(half, diff))); } catch (e) { console.log('ERR', half, diff, String(e && e.message || e).slice(0, 300)); }
}
