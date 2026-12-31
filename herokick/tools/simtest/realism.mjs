#!/usr/bin/env node
// tools/simtest/realism.mjs — 'realism' suite: 팀 AI 가 "축구답게" 뛰는가 (GAMEPLAY_SPEC §6.2).
//
//   node tools/simtest/realism.mjs [--matches 16] [--seed 1] [--half 120] [--sample 6] [--report]
//   (tools/simtest.mjs 의 'realism' suite 가 runRealismSync 를 그대로 부른다 — 'all' 에 들고 기본 묶음에는 없다)
//
// 화면 없는 AI 대 AI 경기를 realism_probe.mjs 의 모으개로 돌리고 (팀 × 경기장 × 난이도 여덟 쌍을 돌려 가며), 아래 기준을 잰다.
// R* 는 문(범위 밖이면 FAIL), W* 는 지켜보기(범위 밖이면 WARN). 시뮬레이션을 바꾸지 않는다 (읽기만 한다).
// PLAY3 명세 3.3 의 표에 있는 항목(FLOOR 와 D*)은 두 단이다: F 를 넘기면 FAIL, 다음 목표(W)만 넘기면 WARN. 목표를 지킨 항목 수가
// 41개 가운데 31개(PLAY3 전의 값) 아래로 줄어도 FAIL. 판정은 컴퓨터끼리 40경기(--matches 40)로 한다.

import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { loadData, listTeams, listPitches } from '../../src/data/index.js';
import { resetProbe, probeData, pairing, runMatch, report } from './realism_probe.mjs';

const pct = (v) => (Number.isFinite(v) ? `${(v * 100).toFixed(1)}%` : '-');
const num = (v, n = 2) => (Number.isFinite(v) ? v.toFixed(n) : '-');
const div = (a, b) => (b > 0 ? a / b : NaN);

/**
 * 기준 목록. kind: 'max' (값 ≤ hi) · 'min' (값 ≥ lo) · 'range' (lo ≤ 값 ≤ hi). fmt: '%' | 'n'.
 * get(G, nM) → 값.
 */
function gates() {
  const S = (G) => G.S;
  const C = (G) => G.C;
  return [
    ['R1', 'swarm6', 'samples with >=6 outfielders within 5 m of the ball', 'max', null, 0.06, '%', (G) => div(C(G).get('swarm6Samples'), C(G).get('samples'))],
    ['R2', 'defSwarm3', 'defending: >=3 of 4 outfielders within 5 m of the ball', 'max', null, 0.22, '%', (G) => S(G).def.mean('near5ge3')],
    ['R3', 'defWidth', 'defending width mean (m)', 'range', 9, 15, 'n', (G) => S(G).def.mean('width')],
    ['R4', 'attWidth', 'attacking width mean (m)', 'range', 15, 22, 'n', (G) => S(G).att.mean('width')],
    ['R5', 'supportDist', 'SUPPORT-role distance to carrier p50 (m)', 'range', 6, 11, 'n', (G) => S(G).att.pct('supportDist', 0.5)],
    ['R6', 'mateUnder3', 'possession time with a teammate within 3 m of the carrier', 'max', null, 0.25, '%', (G) => S(G).att.mean('carrierMateUnder3')],
    ['R7a', 'passOptions', 'open pass options 4-20 m (mean)', 'min', 1.3, null, 'n', (G) => S(G).att.mean('passOptions')],
    ['R7b', 'passOptions0', 'open pass options: share with none', 'max', null, 0.25, '%', (G) => S(G).att.mean('passOptions0')],
    ['R8a', 'restDef', 'rest defence: outfielders >5 m behind the ball (mean)', 'min', 1.0, null, 'n', (G) => S(G).att.mean('restDefenders')],
    ['R8b', 'restDef0', 'rest defence: share with none', 'max', null, 0.25, '%', (G) => S(G).att.mean('restDefenders0')],
    ['R9', 'dfAttThird', 'DF in the attacking third (possession time)', 'max', null, 0.08, '%', (G) => S(G).att.mean('dfInAttThird')],
    ['R10a', 'boxRunners', 'attackers in box with the ball wide in the attacking third (mean)', 'min', 1.2, null, 'n', (G) => S(G).att.mean('attackersInBoxBallWide')],
    ['R10b', 'boxEmptyAtt', 'ball wide in the attacking third: share with nobody in the box', 'max', null, 0.25, '%', (G) => S(G).att.mean('noAttackerInBoxBallWide')],
    ['R11', 'crosses', 'lofted crosses per match (both teams)', 'range', 3, 12, 'n', (G, nM) => C(G).get('loftedCrosses') / nM],
    ['R12', 'crossShots', 'shots within 90 ticks after a lofted cross / crosses', 'min', 0.15, null, '%', (G) => div(C(G).get('loftedCrossShots'), C(G).get('loftedCrosses'))],
    ['R13', 'aerialShots', 'header + volley + overhead shots per match', 'min', 3.0, null, 'n', (G, nM) => C(G).get('aerialShots') / nM],
    ['R14', 'ownBoxEmpty', 'opponent ball in our third, no outfielder in our box', 'max', null, 0.10, '%', (G) => S(G).def.mean('boxEmptyBallInOwnThird')],
    ['R15', 'noGoalSide', 'opponent ball in our half, no outfielder nearer our goal than the ball', 'max', null, 0.08, '%', (G) => S(G).def.mean('noGoalSideDInOwnHalf')],
    ['R16', 'unmarked', 'opponents in our half >4 m from every defender', 'max', null, 0.32, '%', (G) => S(G).def.mean('unmarkedOppOwnHalf')],
    ['R17', 'slideBehind', 'slides on the carrier from behind', 'max', null, 0.25, '%', (G) => div(C(G).get('slideFromBehind'), C(G).get('slideOnCarrier'))],
    ['R18', 'bargeBehind', 'barges on the carrier from behind', 'max', null, 0.20, '%', (G) => div(C(G).get('bargeFromBehind'), C(G).get('bargeOnCarrier'))],
    ['R19', 'sprint', 'sprinting share of player time', 'range', 0.12, 0.22, '%', (G) => S(G).all.mean('sprint')],
    ['R20a', 'ownGoals', 'own goals per match', 'max', null, 0.15, 'n', (G, nM) => C(G).get('ownGoals') / nM],
    ['R20b', 'parryBack', 'parries toward own goal line (fingertip deflections excluded)', 'max', null, 0.05, '%', (G) => div(C(G).get('parryTowardOwnGoal') - C(G).get('fingertipBack'), C(G).get('parries') - C(G).get('fingertipParries'))],
    ['R21', 'cornerStuck', 'carrier stuck in a corner 2 s, per match', 'max', null, 1.0, 'n', (G, nM) => C(G).get('stuckInCorner2s') / nM],
    ['R22', 'hog', 'one carrier holding >6 s, per match', 'max', null, 2.0, 'n', (G, nM) => C(G).get('hog6s') / nM],
    ['R23', 'outOfShape', 'player >12 m from his role target for 3 s (not press/chase/carry), per match', 'max', null, 12, 'n', (G, nM) => C(G).get('outOfShapeT3s') / nM],
    ['R24', 'idle', 'player standing 3 s far from role target and ball, per match', 'max', null, 1.0, 'n', (G, nM) => C(G).get('idleFarFromTarget3s') / nM],
    ['R25a', 'shotsOwnHalf', 'normal shots from own half, per match', 'max', null, 0, 'n', (G, nM) => C(G).get('normalShotsOwnHalf') / nM],
    ['R25b', 'passNobody', 'AI passes to nobody (not header clearances), per match', 'max', null, 0.1, 'n', (G, nM) => C(G).get('passToNobodyAI') / nM],
    ['R25c', 'kickOwnGoal', 'kicks from own third at own goal mouth, per match', 'max', null, 0.05, 'n', (G, nM) => C(G).get('kicksTowardOwnGoal') / nM],
    ['R26', 'farFights', 'strikes/barges/slides landing >6.5 m from the ball, per match', 'max', null, 1.5, 'n', (G, nM) => C(G).get('hitsAwayFromBall') / nM],
    ['R27a', 'legendChasers', 'defending ball-chasers at legend', 'max', null, 0.7, 'n', (G) => G.byDiff.legend.mean('def:chasers')],
    ['R27b', 'legendVsEasy', 'legend chasers minus easy chasers', 'max', null, 0.25, 'n', (G) => G.byDiff.legend.mean('def:chasers') - G.byDiff.easy.mean('def:chasers')],
    // 지켜보기 (WARN)
    ['W1', 'calmPasses', 'passes made with no opponent within 2.5 m', 'min', 0.22, null, '%', (G) => div(C(G).get('passBy:free'), C(G).get('passBy:free') + C(G).get('passBy:pressed'))],
    ['W2a', 'chainPasses', 'passes per possession chain', 'min', 1.4, null, 'n', (G) => G.E.mean('chainPasses')],
    ['W2b', 'chainZero', 'possession chains with no pass', 'max', null, 0.42, '%', (G) => div(C(G).get('chainPassBin:0'), C(G).get('chains'))],
    ['W3', 'shortPasses', 'passes under 6 m', 'max', null, 0.30, '%', (G) => div(C(G).get('passLen:<6'), C(G).get('passes'))],
    ['W4', 'longShots', 'normal shots from >=12 m', 'range', 0.12, 0.35, '%', (G) => div(C(G).get('normalShots12'), C(G).get('normalShots'))],
    ['W5', 'onTarget', 'normal shots on target', 'range', 0.55, 0.85, '%', (G) => div(C(G).get('normalShotsOnTarget'), C(G).get('normalShots'))],
    ['W6', 'gkAngle', 'GK angle error mean (deg)', 'max', null, 6, 'n', (G) => G.S.all.mean('gkAngleErrDeg')],
  ];
}

/**
 * PLAY3 명세 3.3 의 표: 항목 → F 판정선 { lo, hi }. gates() 의 범위가 W(다음 목표)다. W 가 없는 항목(R3 의 아래쪽 · R8 · R11b)은 F 와 목표가 같다.
 * extra 는 이 표에만 있는 새 항목이고 옛 41개의 수에 넣지 않는다.
 */
const FLOOR = {
  R4: { lo: 13.0 }, R7a: { lo: 1.20 }, R10a: { lo: 0.85 }, R10b: { hi: 0.41 }, R14: { hi: 0.126 }, R16: { hi: 0.476 }, R19: { hi: 0.23 }, R23: { hi: 15 },
  D3: { hi: Infinity }, D11: { lo: 0.28 },      // D3 은 값을 적고 목표만 본다. 자기 진영 슛(D4)은 R25a 와 같은 것이라 거기서 지금처럼 FAIL 로 판정한다
};
const KEEP_PASSED = 31;
function extraGates() {
  const C = (G) => G.C;
  return [
    ['R11b', 'crossBlocked', 'crosses blocked within 5 m (D11)', 'max', null, 0.25, '%', (G) => div(C(G).get('crossFirst:blocked'), C(G).get('crossFirst:n'))],
    ['D11', 'crossMate', 'crosses first touched by our outfielder', 'min', 0.35, null, '%', (G) => div(C(G).get('crossFirst:mate'), C(G).get('crossFirst:n'))],
    ['D3', 'standStill', 'standing still 3 s, >3 m from the role target, per team and match', 'max', null, 2, 'n', (G, nM) => C(G).get('standOffTarget3s') / nM / 2],
  ];
}

function judge(kind, lo, hi, v) {
  if (!Number.isFinite(v)) return false;
  if (kind === 'max') return v <= hi + 1e-12;
  if (kind === 'min') return v >= lo - 1e-12;
  return v >= lo - 1e-12 && v <= hi + 1e-12;
}

function bandText(kind, lo, hi, f) {
  const fm = (x) => (f === '%' ? pct(x) : num(x));
  if (kind === 'max') return `<= ${fm(hi)}`;
  if (kind === 'min') return `>= ${fm(lo)}`;
  return `${fm(lo)}-${fm(hi)}`;
}

/**
 * suite 를 돈다 (자료는 이미 loadData 되어 있어야 한다). o = { matches, seed, half, sample, onMatch }.
 * 돌려줌: { checks: [{ id, name, status, value, target, text }], fail, warn, seconds, matches, text(보고서 함수) }
 */
export function runRealismSync(o = {}) {
  const opt = { matches: o.matches ?? 16, seed: o.seed ?? 1, half: o.half ?? 120, sample: o.sample ?? 6 };
  const teams = listTeams().map((t) => t.id);
  const pitches = listPitches().map((p) => p.id);
  resetProbe();
  const t0 = Date.now();
  for (let i = 0; i < opt.matches; i++) {
    const cfg = pairing(i, opt, teams, pitches);
    const r = runMatch(cfg, opt, false);
    if (o.onMatch) o.onMatch(i, cfg, r.rec);
  }
  const G = probeData();
  const nM = G.matches.length;
  const checks = [];
  let fail = 0; let warn = 0; let passed = 0;
  const old = gates();
  for (const [id, name, label, kind, lo, hi, f, get] of [...old, ...extraGates()]) {
    const v = get(G, nM);
    const ok = judge(kind, lo, hi, v);
    const watch = id[0] === 'W';
    const fl = FLOOR[id];
    const held = !ok && fl && Number.isFinite(v) && v >= (fl.lo ?? -Infinity) - 1e-12 && v <= (fl.hi ?? Infinity) + 1e-12;
    const status = ok ? 'PASS' : watch || held ? 'WARN' : 'FAIL';
    if (status === 'FAIL') fail++;
    if (status === 'WARN') warn++;
    if (ok && old.some((g) => g[0] === id)) passed++;
    const shown = f === '%' ? pct(v) : num(v);
    const fm = (x) => (f === '%' ? pct(x) : num(x));
    const floor = fl && (Number.isFinite(fl.lo) || Number.isFinite(fl.hi)) ? ` · F ${fl.lo !== undefined ? `>= ${fm(fl.lo)}` : `<= ${fm(fl.hi)}`}` : '';
    checks.push({ id, name: `${id}.${name}`, status, value: Number.isFinite(v) ? Number(v.toFixed(4)) : null, target: bandText(kind, lo, hi, f) + floor, text: `${id} ${label}: ${shown} (${bandText(kind, lo, hi, f)}${floor})` });
  }
  {
    const n = old.length; const ok = passed >= KEEP_PASSED;
    if (!ok) fail++;
    checks.push({ id: 'SUM', name: 'SUM.passed', status: ok ? 'PASS' : 'FAIL', value: passed, target: `>= ${KEEP_PASSED}`, text: `SUM 목표를 지킨 항목: ${passed}/${n} (>= ${KEEP_PASSED})` });
  }
  return { checks, fail, warn, seconds: (Date.now() - t0) / 1000, matches: nM, report: () => report(opt) };
}

async function main() {
  const argv = process.argv.slice(2);
  const o = { matches: 16, seed: 1, half: 120, sample: 6 };
  let full = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--matches') o.matches = Number(argv[++i]);
    else if (a === '--seed') o.seed = Number(argv[++i]);
    else if (a === '--half') o.half = Number(argv[++i]);
    else if (a === '--sample') o.sample = Number(argv[++i]);
    else if (a === '--report') full = true;
    else { process.stderr.write(`realism: 모르는 인자 ${a}\n`); process.exit(2); }
  }
  await loadData();
  const R = runRealismSync(o);
  if (full) process.stdout.write(R.report() + '\n\n');
  for (const c of R.checks) process.stdout.write(`  ${c.status.padEnd(5)} ${c.text}\n`);
  process.stdout.write(`realism ${R.fail ? 'FAIL' : 'PASS'} (fail ${R.fail}, warn ${R.warn}) matches ${R.matches} ${R.seconds.toFixed(1)}s\n`);
  process.exitCode = R.fail ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
