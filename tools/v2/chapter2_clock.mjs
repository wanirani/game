// ROAD (piece 2, round 3): the hand clock of the minute table (docs/v2/PIECE2.md 2) out of a run of the honest bot: reckoned seconds beside measured ones, and the longest walks.
//   node tools/v2/chapter2_clock.mjs <out dir of chapter2_play.mjs>
// measured: w = walking and looking (this bot knows the way: a person takes more), F = a fight (an enemy awake within 700 px), t = pages x 4 s (the sheet's rule; the bot itself taps after 0.15 s), x = crossings and loads in game time
import fs from 'node:fs';
const dir = process.argv[2]; if (!dir) { console.error('usage: node tools/v2/chapter2_clock.mjs <out dir>'); process.exit(2); }
const T = JSON.parse(fs.readFileSync(dir + '/table.json', 'utf8')), md = fs.readFileSync(new URL('../../docs/v2/PIECE2.md', import.meta.url), 'utf8');
const ROWS = [['120–122', 'open bell_1'], ['122–127', 'st_deep forge bell_2'], ['127–135', 'street_home side_gate exit_to_rosehill_rosehill_now hill_enter hill_ghosts hill_bend gorge_edge sign hill_rest'], ['135–140', 'hill_bell sister_watch bridge_mid hill_corpses hang'],
  ['140–146', 'gate_press gate_corpses agnes exit_to_convent_convent_past court_past exit_to_rosehill_rosehill_past bell_home'], ['146–153', 'wall_bones sera exit_to_convent_convent_now hedge hedge_light court_well well_fight court_rest'], ['153–160', 'cloister cloister_fight gap'],
  ['160–165', 'bell_cloister ward_burst ward_fight grille grille_look'], ['165–172', 'bell_mirrors corridor_east m3 maids chapel chapel_rest case_empty blown'], ['172–179', 'bell_chapel bats_n bats_s shutter_n shutter_s case_past table_past prop maid_past'],
  ['179–188', 'bell_back case_now candle_c1 candle_c2 candle_c3 candle_c4 candle_c5 candle_c6 candle_c7 candle_round candles door_fight'], ['188–194.5', 'stilled free_s1 free_s2 free_s3 free_s4 free_s5 free_s6 free_s7 stilled_free door_guard guard_fight door_rest door_wood wood_out prop_again wood_home last_door'],
  ['194.5–205', 'bride_door bride bride_sent'], ['205–208', 'anchor_1 anchor_past anchor_2'], ['208–210', 'home exit_to_inn_inn_now inn_door inn_table']];
const S = { rw: 0, rF: 0, rt: 0, w: 0, F: 0, t: 0, x: 0 }, used = new Set(), n = (q) => Math.round(q);
console.log('| min | reckoned w / F / t = sum | measured w / F / t / x = sum | px walked | pages | falls so far |\n|---|---|---|---|---|---|');
for (const [min, ids] of ROWS) {
  const line = md.split('\n').find((l) => l.startsWith('| ' + min + ' |')) ?? '', hand = line.split('|').slice(-2)[0].trim(), sum = (k) => [...hand.matchAll(new RegExp('\\b' + k + '(\\d+)', 'g'))].reduce((a, m) => a + +m[1], 0), R = { w: sum('w'), F: sum('F'), t: sum('t') };
  const B = T.beats.filter((b) => ids.split(' ').includes(b.id)), M = { w: 0, F: 0, t: 0, x: 0, px: 0, l: 0 }; for (const b of B) { used.add(b.id); if (!b.clk) continue; M.w += b.clk.w / 60; M.F += b.clk.f / 60; M.x += b.clk.x / 60; M.t += b.clk.lines * 4; M.px += b.clk.px; M.l += b.clk.lines; }
  S.rw += R.w; S.rF += R.F; S.rt += R.t; S.w += M.w; S.F += M.F; S.t += M.t; S.x += M.x;
  console.log(`| ${min} | ${R.w} / ${R.F} / ${R.t} = ${R.w + R.F + R.t} | ${B.length ? `${n(M.w)} / ${n(M.F)} / ${M.t} / ${n(M.x)} = ${n(M.w + M.F + M.t + M.x)}` : '-'} | ${M.px} | ${M.l} | ${B.length ? B[B.length - 1].deaths : ''} |`);
}
console.log(`| all | ${S.rw} / ${S.rF} / ${S.rt} = ${S.rw + S.rF + S.rt} (${((S.rw + S.rF + S.rt) / 60).toFixed(1)} min) | ${n(S.w)} / ${n(S.F)} / ${n(S.t)} / ${n(S.x)} = ${n(S.w + S.F + S.t + S.x)} (${((S.w + S.F + S.t + S.x) / 60).toFixed(1)} min) | | | |`);
const rest = T.beats.filter((b) => !used.has(b.id)).map((b) => b.id); if (rest.length) console.log('beats in no row: ' + rest.join(' '));
console.log('\nlongest walks with nothing on the way (no talk, no fight, no crossing):'); for (const w of [...(T.walks ?? [])].sort((a, b) => b.s - a.s).slice(0, 10)) console.log(`  ${w.s} s, ${w.px} px  ${w.from[0]} ${w.from[1]},${w.from[2]} -> ${w.to.join()}  (beat ${w.beat}, then a ${w.then})`);
