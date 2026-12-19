#!/usr/bin/env node
// tools/simtest/difficulty.mjs — 난이도 순서 확인: 각 난이도(easy · normal · hard · legend)가 normal 을 상대로 얼마나 이기는가.
//
//   node tools/simtest/difficulty.mjs [--matches 24] [--seed 1] [--half 120]
//
// 난이도마다 --matches 판 (팀 · 경기장을 돌려 가며, 절반은 홈 · 절반은 원정). 승점 = 이김 1 · 비김 0.5.
// 기대: easy < normal(≈0.5) < hard < legend. 순서가 어긋나면 종료 코드 1. 시뮬레이션을 바꾸지 않는다.

import { loadData, listTeams, listPitches } from '../../src/data/index.js';
import * as sim from '../../src/sim/index.js';

const argv = process.argv.slice(2);
const o = { matches: 24, seed: 1, half: 120 };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--matches') o.matches = Number(argv[++i]);
  else if (a === '--seed') o.seed = Number(argv[++i]);
  else if (a === '--half') o.half = Number(argv[++i]);
  else { process.stderr.write(`difficulty: 모르는 인자 ${a}\n`); process.exit(2); }
}

await loadData();
const teams = listTeams().map((t) => t.id);
const pitches = listPitches().map((p) => p.id);
const DIFFS = ['easy', 'normal', 'hard', 'legend'];
const rows = [];
const t0 = Date.now();
for (const d of DIFFS) {
  let pts = 0; let gf = 0; let ga = 0; let w = 0; let dr = 0; let l = 0;
  for (let i = 0; i < o.matches; i++) {
    const n = teams.length;
    const a = teams[i % n];
    let b = teams[(3 * i + 1) % n];
    if (b === a) b = teams[(3 * i + 2) % n];
    const side = i % 2;                       // 0: 시험 난이도가 홈 · 1: 원정
    const difficulty = side === 0 ? [d, 'normal'] : ['normal', d];
    const m = sim.createMatch({ home: a, away: b, pitch: pitches[(5 * i + 2) % pitches.length], seed: o.seed + i, difficulty, halfSeconds: o.half, headless: true, humans: [], debug: false });
    while (m.phase !== 'ended') sim.step(m, []);
    const my = m.score[side]; const th = m.score[1 - side];
    gf += my; ga += th;
    if (my > th) { pts += 1; w++; } else if (my === th) { pts += 0.5; dr++; } else l++;
  }
  rows.push({ d, rate: pts / o.matches, w, dr, l, gd: (gf - ga) / o.matches });
}
let ok = true;
for (let i = 1; i < rows.length; i++) if (!(rows[i].rate > rows[i - 1].rate)) ok = false;
for (const r of rows) process.stdout.write(`  ${r.d.padEnd(7)} vs normal: 승점률 ${(r.rate * 100).toFixed(1)}% (승 ${r.w} 무 ${r.dr} 패 ${r.l}) · 경기당 득실 ${r.gd >= 0 ? '+' : ''}${r.gd.toFixed(2)}\n`);
process.stdout.write(`difficulty ${ok ? 'PASS' : 'FAIL'} (easy < normal < hard < legend) matches ${o.matches}×${DIFFS.length} ${((Date.now() - t0) / 1000).toFixed(1)}s\n`);
process.exitCode = ok ? 0 : 1;
