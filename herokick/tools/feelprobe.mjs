#!/usr/bin/env node
// tools/feelprobe.mjs — 느낌 검사 도구 (FEEL_SPEC 4장). 읽기만 한다.
//   node tools/feelprobe.mjs sim     [--matches 24] [--seed 1] [--half 120] [--cutin full] [--diff normal] [--jobs 4]
//   node tools/feelprobe.mjs browser [--cases shot_perfect,gk_catch,...] [--views diagonal,broadcast,close] [--port 8799] [--shots 0] [--bot 0]
//   node tools/feelprobe.mjs audio
//   node tools/feelprobe.mjs all     [--out .work/feelprobe/<날짜>]
// 결과: <out>/report.json (지표마다 값 · PASS 범위 · 경고 범위 · 상태) · <out>/report.txt (표). FAIL 이 하나라도 있으면 종료 코드 1.
// 기준값: tools/feelprobe/thresholds.json (1장 표와 같아야 한다). 아직 없는 사건·칸은 'n/a — needs <사건>' 으로 남긴다(FAIL 아님).
// 시간 예산: sim ≤4분(24경기), browser ≤8분, audio ≤1분.
import path from 'node:path';
import { ROOT, parseArgs, writeReport, counts } from './feelprobe/lib.mjs';

const args = parseArgs(process.argv.slice(2));
const mode = args._[0] || 'all';
if (!['sim', 'browser', 'audio', 'all'].includes(mode)) {
  console.log('사용법: node tools/feelprobe.mjs <sim|browser|audio|all> [옵션] — 파일 머리말을 보세요');
  process.exit(2);
}
const day = new Date().toISOString().slice(0, 10);
const out = path.resolve(ROOT, args.out || path.join('.work/feelprobe', day + (mode === 'all' ? '' : '-' + mode)));
const sections = [];
const budget = { sim: 240, browser: 480, audio: 60 };

async function doSim() {
  const { runSim } = await import('./feelprobe/sim.mjs');
  console.log('[sim] AI 대 AI ' + (args.matches || 24) + '경기…');
  const r = await runSim({
    matches: +(args.matches || 24), seed: +(args.seed || 1), half: +(args.half || 120), cutin: args.cutin || 'full', diff: args.diff || 'normal',
    ...(args.jobs ? { jobs: +args.jobs } : {}), quiet: !!args.quiet,
  });
  sections.push({ mode: 'sim', title: 'sim — AI 대 AI', metrics: r.metrics, detail: r.detail, notes: r.notes, seconds: r.seconds, options: r.options, budgetSec: budget.sim });
}
async function doBrowser() {
  const { runBrowser } = await import('./feelprobe/browser.mjs');
  console.log('[browser] 키보드 스크립트…');
  const r = await runBrowser({ cases: args.cases ? String(args.cases).split(',') : null, views: args.views ? String(args.views).split(',') : null, port: args.port ? +args.port : 0, out, shots: args.shots !== '0', bot: args.bot !== '0', botSec: +(args['bot-sec'] || 60) });
  sections.push({ mode: 'browser', title: 'browser — 키보드 스크립트', metrics: r.metrics, detail: r.detail, notes: r.notes, seconds: r.seconds, budgetSec: budget.browser });
}
async function doAudio() {
  const { runAudio } = await import('./feelprobe/audio.mjs');
  console.log('[audio] 오프라인 렌더…');
  const r = await runAudio({ port: args.port ? +args.port : 0 });
  sections.push({ mode: 'audio', title: 'audio — 오프라인 렌더', metrics: r.metrics, detail: r.detail, notes: r.notes, seconds: r.seconds, budgetSec: budget.audio });
}

const t0 = Date.now();
if (mode === 'sim' || mode === 'all') await doSim();
if (mode === 'browser' || mode === 'all') await doBrowser();
if (mode === 'audio' || mode === 'all') await doAudio();
for (const s of sections) if (s.seconds > s.budgetSec) (s.notes || (s.notes = [])).push(`시간 예산 넘음: ${s.seconds.toFixed(0)}초 > ${s.budgetSec}초`);
const fails = writeReport(out, sections, { mode, args, totalSec: (Date.now() - t0) / 1000 });
const c = counts(sections.flatMap((s) => s.metrics));
console.log(`\nfeelprobe ${mode}: PASS ${c.PASS} · WARN ${c.WARN} · FAIL ${c.FAIL} · n/a ${c.na}  (${((Date.now() - t0) / 1000).toFixed(0)}초)`);
console.log('보고서: ' + path.join(out, 'report.txt'));
process.exit(fails > 0 ? 1 : 0);
